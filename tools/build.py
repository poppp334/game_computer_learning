#!/usr/bin/env python3
"""รวมทุกไฟล์ของ Computer Adventure เป็น HTML ไฟล์เดียว

ใช้สำหรับ
  1. dist/index.html  — ไฟล์เดียวจบ เปิดจากเครื่องหรืออัปโหลดที่ไหนก็ได้
  2. gas/game.html    — ไฟล์ที่อัปโหลดเข้า Google Apps Script คู่กับ gas/Code.gs

สิ่งที่ทำ
  • ฝัง style.css ไว้ใน <style>
  • ฝังไฟล์ JS ทั้งหมดไว้ใน <script> ตามลำดับที่ถูกต้อง
  • ฝังฟอนต์ woff2 เป็น base64 data URI
  • ฝัง favicon เป็น data URI และตัดลิงก์ manifest ที่ใช้ไม่ได้ในไฟล์เดียว
  • ปิด Service Worker ในไฟล์เดียว เพราะไม่มีไฟล์ sw.js ให้ลงทะเบียน

รัน:  python3 tools/build.py
"""

from __future__ import annotations

import base64
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "dist"
GAS = ROOT / "gas"

JS_ORDER = [
    "questions.js",
    "js/core.js",
    "js/world.js",
    "js/game.js",
    "js/minigames.js",
    "js/certificate.js",
    "script.js",
]

FONT_FILES = [
    "assets/fonts/noto-sans-thai-thai.woff2",
    "assets/fonts/noto-sans-thai-latin.woff2",
    "assets/fonts/space-grotesk-latin.woff2",
]

MIME = {
    ".woff2": "font/woff2",
    ".png": "image/png",
    ".svg": "image/svg+xml",
}


def read(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def data_uri(path: Path) -> str:
    mime = MIME.get(path.suffix.lower(), "application/octet-stream")
    encoded = base64.b64encode(path.read_bytes()).decode("ascii")
    return f"data:{mime};base64,{encoded}"


def inline_fonts(css: str) -> str:
    """แทน url('assets/fonts/...') ด้วย data URI"""

    def replace(match: re.Match[str]) -> str:
        rel = match.group(2)
        target = ROOT / rel
        if not target.exists():
            raise SystemExit(f"ไม่พบไฟล์ฟอนต์: {target}")
        return f"url('{data_uri(target)}')"

    return re.sub(r"url\((['\"]?)(assets/fonts/[^'\")]+)\1\)", replace, css)


def inline_scripts(html: str) -> str:
    for rel in JS_ORDER:
        path = ROOT / rel
        if not path.exists():
            raise SystemExit(f"ไม่พบไฟล์สคริปต์: {path}")
        code = read(path)
        # ป้องกัน </script> ในสตริงของ JS ทำลายแท็ก HTML
        code = re.sub(r"</script", r"<\\/script", code, flags=re.IGNORECASE)
        tag = f'<script src="{rel}"></script>'
        if tag not in html:
            raise SystemExit(f"ไม่พบแท็กสคริปต์ใน index.html: {tag}")
        html = html.replace(tag, "<script>\n" + code + "\n</script>")
    return html


def build() -> str:
    html = read(ROOT / "index.html")
    css = inline_fonts(read(ROOT / "style.css"))

    style_tag = '<link rel="stylesheet" href="style.css">'
    if style_tag not in html:
        raise SystemExit("ไม่พบแท็ก style.css ใน index.html")
    html = html.replace(style_tag, "<style>\n" + css + "\n</style>")

    html = inline_scripts(html)

    favicon = data_uri(ROOT / "assets" / "icons" / "favicon.svg")
    html = re.sub(
        r'<link rel="icon" href="assets/icons/favicon\.svg"[^>]*>',
        f'<link rel="icon" href="{favicon}">',
        html,
    )

    # ไฟล์เดียวไม่มี manifest/sw/ไฟล์ฟอนต์ภายนอกให้โหลด
    html = re.sub(r'\s*<link rel="manifest"[^>]*>', "", html)
    html = re.sub(r'\s*<link rel="apple-touch-icon"[^>]*>', "", html)
    html = re.sub(r'\s*<link rel="preload"[^>]*assets/[^>]*>', "", html)

    # ป้ายกำกับไฟล์บิลด์
    html = html.replace(
        "<head>",
        "<head>\n  <!-- Computer Adventure — single-file build; สร้างด้วย tools/build.py -->",
        1,
    )

    # ใบอนุญาตฟอนต์ (SIL OFL 1.1) ต้องแนบไปกับไฟล์ที่ฝังฟอนต์
    licenses = "\n\n".join(
        read(ROOT / rel)
        for rel in (
            "assets/fonts/OFL-NotoSansThai.txt",
            "assets/fonts/OFL-SpaceGrotesk.txt",
        )
    )
    html = html.replace(
        "</head>",
        '<script type="text/plain" id="font-licenses">\n\n' + licenses + "\n</script>\n</head>",
        1,
    )

    checks = [
        (r'<script src="', "ยังมีแท็ก script ภายนอก"),
        (r'<link rel="stylesheet"', "ยังมีลิงก์ CSS ภายนอก"),
        (r"url\(['\"]?assets/", "ยังมี path assets/ ใน CSS"),
        (r'(?:href|src)="assets/', "ยังมี path assets/ ใน HTML"),
        (r'<link rel="manifest"', "ยังมีลิงก์ manifest"),
    ]
    for pattern, message in checks:
        if re.search(pattern, html):
            raise SystemExit(f"ตรวจไฟล์บิลด์ไม่ผ่าน: {message}")

    return html


def write_variant(html: str, target: Path, *, apps_script: bool) -> None:
    # ไฟล์เดียวไม่มี sw.js ให้ลงทะเบียน จึงปิด Service Worker ทุกกรณี
    if "window.CA_NO_SW" not in html:
        html = html.replace("<script>", "<script>window.CA_NO_SW = true;</script>\n<script>", 1)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(html, encoding="utf-8")
    size = target.stat().st_size
    print(f"  {target.relative_to(ROOT)}  {size / 1024:.1f} KB")
    if size > 1_500_000:
        print("  คำเตือน: ไฟล์ใหญ่กว่า 1.5 MB อาจอัปโหลด GAS ไม่สะดวก", file=sys.stderr)


def main() -> None:
    html = build()
    print("สร้างไฟล์ HTML แบบฝังทุกอย่างเสร็จแล้ว:")
    write_variant(html, DIST / "index.html", apps_script=False)
    write_variant(html, GAS / "game.html", apps_script=True)
    print("เสร็จสิ้น — อัปโหลด gas/Code.gs + gas/game.html ขึ้น Apps Script")


if __name__ == "__main__":
    main()
