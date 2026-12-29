"""Generate test cases in a new audit directory. Never touch the source workbook."""
from copy import deepcopy
from io import BytesIO
from pathlib import Path
from xml.etree import ElementTree as ET
from zipfile import ZipFile, ZIP_DEFLATED
import sys

ROOT = Path(__file__).resolve().parents[1]
FILE = "3D打印耗材整理表.xlsx"
source = (ROOT / "examples" / FILE).read_bytes()
target = Path(sys.argv[1]).resolve()
if not target.is_relative_to((ROOT / "audit").resolve()) or not target.is_dir():
    raise SystemExit("Expected a new scratch directory below audit/.")
ns = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"


def update(sheet, coord, value):
    c = sheet.find(f".//{ns}c[@r='{coord}']")
    if c is None and coord.startswith("R"):
        row = sheet.find(f".//{ns}row[@r='{coord[1:]}']")
        c = ET.SubElement(row, ns + "c")
    if c is None:
        raise ValueError(coord)
    c.clear()
    c.set("r", coord)
    if isinstance(value, str):
        c.set("t", "inlineStr")
        ET.SubElement(ET.SubElement(c, ns+"is"), ns+"t").text = value
    elif value is not None:
        ET.SubElement(c, ns+"v").text = str(value)


def switch_rows(sheet):
    a, b = (sheet.find(f".//{ns}row[@r='{i}']") for i in (6, 7))
    for left, right in zip(a, b):
        original = deepcopy(left)
        for dst, src in [(left, right), (right, original)]:
            addr = dst.get("r")
            dst.clear()
            dst.attrib.update(src.attrib)
            dst.set("r", addr)
            dst.extend(deepcopy(list(src)))


def generate(name, catalog=None, prices=None, swap=False, no_swatches=False):
    # These fixed part names apply to the bundled synthetic template only.
    with ZipFile(BytesIO(source)) as book, ZipFile(target / (name + ".xlsx"), "x", ZIP_DEFLATED) as out:
        for member in book.namelist():
            raw = book.read(member)
            if member in ("xl/worksheets/sheet1.xml", "xl/worksheets/sheet2.xml"):
                offers = member.endswith("sheet2.xml")
                doc = ET.fromstring(raw)
                for coord, value in ((prices if offers else catalog) or {}).items():
                    update(doc, coord, value)
                if swap and offers:
                    switch_rows(doc)
                raw = ET.tostring(doc, encoding="utf-8", xml_declaration=True)
            elif no_swatches and member == "xl/workbook.xml":
                doc = ET.fromstring(raw)
                doc.find(f".//{ns}sheet[@name='品牌色卡']").set("name", "未设置")
                raw = ET.tostring(doc, encoding="utf-8", xml_declaration=True)
            out.writestr(member, raw)


generate("changed", prices={"H6": 52, "H7": 62}, swap=True)
generate("emptyprice", prices={"H6": None})
generate("zero", prices={"H6": 0})
generate("weight", prices={"I6": None})
generate("duplicate", prices={"G7": "无盘", "L7": "珊瑚红 无盘 1000 g", "H7": 33})
generate("invalid", catalog={"V6": 110})
generate("missing-sheet", no_swatches=True)
generate("custom", catalog={
    "J6": "工程材料打印板：涂胶　光面PEI打印板 / 高温打印板：免胶\n纹理PEI打印板 免胶　增稳低温打印板：涂胶",
    "K6": "<b>plain text</b>", "T6": "https://example.com/series", "U6": "file:///example.txt"
}, prices={"N6": "https://example.com/series", "N7": "javascript:void(0)"})
generate("conflict", catalog={"T6": "https://example.com/missing?skuId=example", "K6": "链接有冲突"},
         prices={"N6": "https://example.com/first", "N7": "https://example.com/second"}, swap=True)
generate("unpriced", catalog={"T6": "https://example.com/wrong-color"},
         prices={"F6": "OTHER", "F7": "OTHER", "E6": "别的颜色", "E7": "别的颜色"})
generate("spools", prices={"H7": 999})
generate("same-link", catalog={"T6": "https://example.com/store", "G6": "珊瑚红 含盘 1000 g"},
         prices={"N6": "https://example.com/store", "N7": "https://example.com/store"})
generate("same-link-revised", catalog={"T6": "https://example.com/store"},
         prices={"N6": "https://example.com/store", "N7": "https://example.com/store"})

# v1.1.0. The same shade has different packs, prices and weights.
same_spec={"G7": "无盘", "L7": "珊瑚红 无盘 1000 g", "H7":33, "J7":33}
generate("same-day", prices=same_spec)
generate("same-day-swap", prices=same_spec, swap=True)
generate("most-recent", prices={**same_spec, "M7":46024})
generate("verified", prices={**same_spec, "M7":46024, "D6":"淘宝实选"})
generate("bad-date", prices={**same_spec, "M7":"2026-02-30"})
generate("promo-review", prices={"L6":"珊瑚红 无盘 1000 g 优惠条件不明"},
         catalog={"G6":"珊瑚红 无盘 1000 g 优惠条件不明"})
generate("discount", prices={"J6":60, "K6":12, "R5":"复购价(元)", "R6":60})
generate("first-only", prices={"J6":80, "K6":12})
generate("locked", prices={"I8":500, "L8":"向日葵黄 无盘 500 g"})
generate("weight-options", prices={"E10":"珊瑚红","F10":"SC01","G10":"无盘",
         "H10":30,"I10":500,"J10":30,"K10":None,"L10":"珊瑚红 无盘 500 g"})
generate("new-brand", catalog={"B6":"新测品牌"},prices={f"B{i}":"新测品牌" for i in range(6,18)})
generate("missing-price", catalog={"G6":"珊瑚红 无盘 1000 g"},prices={"H6":None})
generate("lost-weight", prices={"I6":750})
generate("unknown-lock", prices={"G6":"盘型未明", "G8":"盘型未明", "I6":None, "I8":None})
