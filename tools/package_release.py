"""Package only the tested Windows executable, checked demo and user guide."""
from hashlib import sha256
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo
import argparse
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from build import VERSION, SAMPLE, example_bytes, source_digest

BUILD = ROOT / "audit" / "desktop-build"
EXE = "FilamentManager.exe"
PACKAGE = "FilamentManager-v" + VERSION + "-win-x64"
CHECKSUMS = "SHA256SUMS.txt"


def release(destination: Path):
    exe = (BUILD / EXE).read_bytes()
    expected = (BUILD / "build.sha256").read_text("ascii").split()
    if expected != [source_digest(), sha256(exe).hexdigest()]:
        raise SystemExit("Source or executable changed. Rebuild and rerun tests.")
    sample = example_bytes()
    if (BUILD / "examples" / SAMPLE.name).read_bytes() != sample:
        raise SystemExit("The tested example differs from the reviewed template.")
    guide = (ROOT / "docs" / "使用说明.md").read_text("utf-8")
    if "v" + VERSION not in guide:
        raise SystemExit("Update the user guide version before packaging.")
    files = {
        EXE: exe,
        "examples/" + SAMPLE.name: sample,
        "使用说明.txt": guide.replace("\n", "\r\n").encode("utf-8-sig"),
    }
    destination.mkdir(parents=True, exist_ok=True)
    archive = destination / (PACKAGE + ".zip")
    hashes = destination / CHECKSUMS
    if archive.exists() or hashes.exists():
        raise SystemExit("Choose a fresh output directory to keep previous releases intact.")
    with ZipFile(archive, "x") as package:
        for name, body in files.items():
            part = ZipInfo(PACKAGE + "/" + name, date_time=(2026, 1, 1, 0, 0, 0))
            part.create_system = 0
            part.external_attr = 0x20
            package.writestr(part, body, compress_type=ZIP_DEFLATED, compresslevel=9)
    with ZipFile(archive) as package:
        if package.testzip() or len(package.infolist()) != len(files):
            raise ValueError("ZIP integrity check failed")
        for name, body in files.items():
            if package.read(PACKAGE + "/" + name) != body:
                raise ValueError(name)
    checksum = sha256(archive.read_bytes()).hexdigest() + "  " + archive.name + "\n"
    with hashes.open("x", encoding="ascii", newline="\n") as stream:
        stream.write(checksum)
    print(checksum.strip())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=ROOT / "dist" / ("v" + VERSION))
    release(parser.parse_args().out.resolve())
