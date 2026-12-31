"""Confine all picker and persistence checks to temporary synthetic workbooks."""
from contextlib import contextmanager
from http.client import HTTPConnection
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit
import os
import ctypes
import gzip
import time
import subprocess

ROOT = Path(__file__).resolve().parents[1]
AUDIT = ROOT / "audit"
EXE = Path(os.environ.get("QA_EXE", AUDIT / "desktop-build" / "FilamentManager.exe")).resolve()
BOOK = "3D打印耗材整理表.xlsx"
SAMPLE = (ROOT / 'examples' / BOOK).read_bytes()


@contextmanager
def session(folder, mode='--audit'):
    child = subprocess.Popen([str(EXE), mode, str(folder)], cwd=folder,
        stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,
        creationflags=subprocess.CREATE_NO_WINDOW)
    try:
        url = urlsplit(child.stdout.readline().decode("ascii").strip())
        assert url.hostname == "127.0.0.1" and len(url.path)>48
        def request(action, expected=200, method="GET", extra=None, body=None):
            conn = HTTPConnection(url.hostname,url.port,timeout=5)
            headers = {"Sec-Fetch-Site":"same-origin","X-Workbook-Action":action if method=="POST" else "read"}
            if method=="POST":
                headers["Origin"]="http://"+url.netloc
            headers.update(extra or {})
            try:
                conn.request(method,url.path+action,body=body,headers=headers)
                res=conn.getresponse()
                data=res.read()
                assert res.status==expected,(action,res.status,expected)
                assert res.getheader("Access-Control-Allow-Origin") is None
                assert res.getheader("Cross-Origin-Resource-Policy")=="same-origin"
                return res,data
            finally:
                conn.close()
        yield request
    finally:
        child.communicate(b"exit\n",timeout=5)
        assert child.returncode==0


if __name__=="__main__":
    AUDIT.mkdir(exist_ok=True)
    with TemporaryDirectory(dir=AUDIT,prefix="自选工作簿 试验-") as base:
        folder=Path(base)
        config=folder/"workbook.local.txt"
        chosen=folder/"选中 样例.xlsx"
        book=folder/BOOK
        chosen.write_bytes(SAMPLE)
        with session(folder) as get:
            page_header,raw=get("")
            assert page_header.getheader("Content-Encoding") is None
            coded,compressed=get("",extra={"Accept-Encoding":"gzip, deflate"})
            assert coded.getheader("Content-Encoding")=="gzip"
            assert len(compressed)<len(raw) and gzip.decompress(compressed)==raw
            assert not get("",extra={"Accept-Encoding":"gzip;q=0"})[0].getheader("Content-Encoding")
            asset=get("spool-surface.png")
            assert asset[0].getheader("Content-Type")=="image/png"
            assert asset[1]==(ROOT/"assets"/"spool-surface.png").read_bytes()
            assert len(compressed)<100*1024
            print("PASS full uncompressed and gzip pages, immutable embedded spool bytes",len(raw),len(compressed))
            assert get("state")[1]==b"missing"
            get("book",503)
            get("choose",404)
            get("choose",404,"POST",{"Origin":"https://example.invalid"})
            get("choose",404,"POST",{"Sec-Fetch-Site":"cross-site"})
            get("default",404,"POST",{"X-Workbook-Action":"read"})
            try:
                get("choose",404,"POST",body=b"path=other.xlsx")
            except ConnectionResetError:
                pass  # A rejected body may still be in the sender's socket buffer.
            get("book?path=other.xlsx",404)
            get("book",404,extra={"X-Workbook-Action":""})
            get("book",404,extra={"Origin":"https://example.invalid"})
            assert not config.exists()
            res,data=get("choose",200,"POST")
            assert data==SAMPLE
            revision=res.getheader("X-Workbook-Revision")
            get("accept",409,"POST",{"X-Workbook-Revision":"expired"})
            assert not config.exists()
            get("accept",200,"POST",{"X-Workbook-Revision":revision})
            assert config.read_text(encoding="utf-8")==str(chosen)
            assert get("book")[1]==SAMPLE
        print("PASS same-origin controls, path isolation and two-phase pickup")
        with session(folder) as get:
            assert get("state")[0].getheader("X-Workbook-Mode")=="custom"
            assert get("book")[1]==SAMPLE
            book.write_bytes(SAMPLE)
            get("default",200,"POST")
            assert not config.exists()
            assert get("book")[0].getheader("X-Workbook-Mode")=="desktop"
        config.write_bytes(b"\xff\xfeData\x00")
        with session(folder) as get:
            res,data=get("book")
            assert data==SAMPLE and res.getheader("X-Workbook-Mode")=="fallback"
            get("default",200,"POST")
            assert not config.exists()
        config.mkdir()
        with session(folder) as get:
            res,_=get("choose",200,"POST")
            rev=res.getheader("X-Workbook-Revision")
            get("accept",409,"POST",{"X-Workbook-Revision":rev})
            assert get("book")[0].getheader("X-Workbook-Mode")=="desktop"
        assert chosen.read_bytes()==SAMPLE and book.read_bytes()==SAMPLE
        print("PASS persisted source restart, reset, malformed configuration, blocked settings write and unchanged workbooks")

        with session(folder, "--audit-shared") as get:
            start=get("state")[1]
            second=subprocess.run([str(EXE), "--audit-shared", str(folder)],cwd=folder,
                input=b"exit\n",capture_output=True,creationflags=subprocess.CREATE_NO_WINDOW,timeout=6)
            assert second.returncode==0 and not second.stdout
            for _ in range(20):
                if get("state")[1]!=start:
                    break
                time.sleep(0.05)
            else:
                raise AssertionError("A repeated launch did not signal the active process")
            kernel=ctypes.WinDLL("kernel32",use_last_error=True)
            kernel.CreateFileW.argtypes=[ctypes.c_wchar_p,ctypes.c_uint32,ctypes.c_uint32,
                ctypes.c_void_p,ctypes.c_uint32,ctypes.c_uint32,ctypes.c_void_p]
            kernel.CreateFileW.restype=ctypes.c_void_p
            kernel.CloseHandle.argtypes=[ctypes.c_void_p]
            handle=kernel.CreateFileW(str(book),0x80000000,0,None,3,0,None)
            if handle==ctypes.c_void_p(-1).value:
                raise ctypes.WinError(ctypes.get_last_error())
            try:
                assert get("book",503)[1]==b"busy"
            finally:
                kernel.CloseHandle(handle)
            assert get("book")[1]==SAMPLE
        print("PASS repeat launch signal and exclusive workbook lock with recovery")
