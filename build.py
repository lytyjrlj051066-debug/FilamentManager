"""Assemble the self-contained desktop UI. The build never opens a workbook."""
import hashlib
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
VERSION = (ROOT / "VERSION").read_text(encoding="utf-8").strip()
if not re.fullmatch(r"\d+\.\d+\.\d+", VERSION):
    raise ValueError("Expected a semantic release version")


SAMPLE = ROOT / "examples" / "3D打印耗材整理表.xlsx"
SAMPLE_SHA256 = "3096fe341176aaad6626a0dcfceb1ec7534a4cd903187032633fffbd67646a6c"


def example_bytes():
    """Only the reviewed template can enter an official build."""
    data = SAMPLE.read_bytes()
    if hashlib.sha256(data).hexdigest() != SAMPLE_SHA256:
        raise ValueError("The sample workbook differs from the reviewed fictional template.")
    return data


def source_digest():
    files = [ROOT / name for name in ("VERSION", "build.py", "desktop/compile.py", "desktop/Launcher.cs",
             "desktop/desktop.css", "desktop/desktop.js", "src/shell.html", "src/catalog.js", "src/pricing.js", "src/estimate.js", "src/quote.css",
             "src/interactions.js", "src/workbook.js", "src/catalog.css", "src/brand.css",
             "src/adaptive.css", "src/motion.css")]
    digest = hashlib.sha256()
    for file in files:
        digest.update(hashlib.sha256(file.read_bytes()).digest())
    return digest.hexdigest()


def read(name):
    return (ROOT / "src" / name).read_text(encoding="utf-8").strip()


def build(target):
    style = "\n".join(read(x + ".css") for x in ["catalog", "brand", "adaptive", "motion", "quote"])
    desk = ROOT / "desktop"
    style += "\n" + (desk / "desktop.css").read_text("utf-8")
    shell = read("shell.html")
    connector = (desk / "desktop.js").read_text("utf-8")
    code = read("catalog.js").replace("/* CONNECTION */", connector)
    code = code.replace("/* PRICING */", read("pricing.js")).replace("/* ESTIMATE */", read("estimate.js"))
    code = code.replace("/* INTERACTIONS */", read("interactions.js")).replace("@@VERSION@@", VERSION)
    parser = read("workbook.js")
    if "</script" in (code + parser).lower():
        raise ValueError("脚本嵌入检查失败")
    # Flowing strands of filament. More space around the status buttons keeps the text legible.
    wires = "\n".join(
        f'<path opacity="{0.30+(i%4)*.08:.2f}" d="M0 {116-i*2.1:.1f} C258 {139-i*5.2:.1f} 313 {-59+i*4.45:.1f} 535 {16+i*4.85:.1f} S766 {102-i*3.1:.1f} 880 {-60+i*4:.1f}"/>'
        for i in range(23))
    html = shell.replace("@@WIRES@@",wires).replace("@@STYLES@@",style).replace("@@PARSER@@", parser).replace("@@PROGRAM@@",code)
    if "@@" in html or target.suffix.lower() != ".html":
        raise ValueError("模板或输出路径有误")
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(html + "\n", encoding="utf-8", newline="\n")
    print(f"Desktop UI v{VERSION} ({target.stat().st_size:,} bytes)")


if __name__ == "__main__":
    build(ROOT / "audit" / "desktop-build" / "page.html")
