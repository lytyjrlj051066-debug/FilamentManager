"""Exercise two independent, invisible test sessions and the real idle timeout."""
import os
from pathlib import Path
import subprocess
import tempfile
import time
import urllib.request
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]
AUDIT = ROOT / "audit"
EXE = Path(os.environ.get("QA_EXE", AUDIT / "desktop-build" / "FilamentManager.exe")).resolve()
if __name__ == "__main__":
    AUDIT.mkdir(exist_ok=True)
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    sessions = []
    with tempfile.TemporaryDirectory(dir=AUDIT, prefix="会话 测试-") as tmp:
        try:
            for _ in range(2):
                child = subprocess.Popen([str(EXE), "--audit", tmp], cwd=tmp, stdin=subprocess.PIPE,
                                         stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                                         creationflags=subprocess.CREATE_NO_WINDOW)
                sessions.append(child)
            urls = [app.stdout.readline().decode("ascii").strip() for app in sessions]
            if urls[0] == urls[1]:
                raise AssertionError("Sessions should be independent")
            for address in urls:
                if urlparse(address).hostname != "127.0.0.1":
                    raise AssertionError("Expected local URL")
                with opener.open(address+"state", timeout=4) as response:
                    if response.read() != b"missing":
                        raise AssertionError("Audit accessed a different directory")
            sessions[0].communicate(b"exit\n", timeout=5)
            if sessions[0].returncode != 0:
                raise AssertionError("Explicit exit failed")
            start = time.monotonic()
            with opener.open(urls[1]+"state", timeout=4):
                pass
            if sessions[1].wait(timeout=78) != 0:
                raise AssertionError("Idle exit failed")
            elapsed = time.monotonic() - start
            if not 58 <= elapsed <= 78:
                raise AssertionError(f"Unexpected idle timeout {elapsed:.1f}")
            if list(Path(tmp).iterdir()):
                raise AssertionError("App unexpectedly wrote into the workbook folder")
            print(f"PASS independent audit sessions, explicit exit and idle shutdown in {elapsed:.1f}s")
        finally:
            for child in sessions:
                if child.poll() is None:
                    child.kill()
                    child.wait(timeout=4)
