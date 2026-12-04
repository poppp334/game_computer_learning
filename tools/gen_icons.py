#!/usr/bin/env python3
"""สร้างไอคอน PWA สำหรับ Computer Adventure

วาดด้วย PIL ขนาดใหญ่แล้วย่อลงเพื่อให้ขอบเรียบ ใช้ชุดสีเดียวกับเกม
    python3 tools/gen_icons.py
ผลลัพธ์: assets/icons/icon-192.png, icon-512.png, icon-maskable-512.png
"""

from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "icons"
SCALE = 4

NAVY_TOP = (18, 52, 86)
NAVY_BOTTOM = (7, 22, 38)
GOLD = (214, 176, 74)
GOLD_LIGHT = (240, 210, 128)
CYAN = (125, 211, 252)
WHITE = (248, 251, 255)


def rounded_rect(draw, box, radius, fill):
    draw.rounded_rectangle(box, radius=radius, fill=fill)


def make_icon(size, maskable=False):
    s = size * SCALE
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # พื้นหลังไล่สีทีละแถว
    for y in range(s):
        t = y / max(1, s - 1)
        color = tuple(round(NAVY_TOP[i] * (1 - t) + NAVY_BOTTOM[i] * t) for i in range(3))
        draw.line([(0, y), (s, y)], fill=color)

    # มุมโค้ง (ยกเว้นไอคอน maskable ที่ต้องเต็มกรอบ)
    if maskable:
        pass
    else:
        mask = Image.new("L", (s, s), 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, s - 1, s - 1), radius=int(s * 0.22), fill=255)
        img.putalpha(mask)

    # วงแหวนทอง
    ring = int(s * 0.62)
    cx = cy = s // 2
    draw.ellipse(
        (cx - ring, cy - ring, cx + ring, cy + ring),
        outline=GOLD,
        width=int(s * 0.028),
    )
    inner = int(s * 0.56)
    draw.ellipse(
        (cx - inner, cy - inner, cx + inner, cy + inner),
        outline=(GOLD_LIGHT[0], GOLD_LIGHT[1], GOLD_LIGHT[2], 90),
        width=max(1, int(s * 0.008)),
    )

    # จอคอมพิวเตอร์
    mon_w = int(s * 0.42)
    mon_h = int(s * 0.29)
    mon_x = cx - mon_w // 2
    mon_y = int(s * 0.36)
    rounded_rect(draw, (mon_x, mon_y, mon_x + mon_w, mon_y + mon_h), int(s * 0.035), WHITE)

    # หน้าจอด้านใน
    screen_pad = int(s * 0.025)
    screen_box = (mon_x + screen_pad, mon_y + screen_pad, mon_x + mon_w - screen_pad, mon_y + mon_h - screen_pad)
    rounded_rect(draw, screen_box, int(s * 0.022), (9, 24, 40))

    # ตาหุ่นยนต์
    eye_r = int(s * 0.028)
    eye_y = mon_y + int(mon_h * 0.42)
    draw.ellipse((cx - int(s * 0.075) - eye_r, eye_y - eye_r, cx - int(s * 0.075) + eye_r, eye_y + eye_r), fill=CYAN)
    draw.ellipse((cx + int(s * 0.075) - eye_r, eye_y - eye_r, cx + int(s * 0.075) + eye_r, eye_y + eye_r), fill=CYAN)

    # รอยยิ้ม
    smile_w = int(s * 0.09)
    draw.arc(
        (cx - smile_w, eye_y + int(s * 0.018), cx + smile_w, eye_y + int(s * 0.078)),
        start=15,
        end=165,
        fill=CYAN,
        width=max(2, int(s * 0.012)),
    )

    # ขาตั้งจอ
    stand_w = int(s * 0.026)
    stand_h = int(s * 0.09)
    draw.rectangle(
        (cx - stand_w // 2, mon_y + mon_h, cx + stand_w // 2, mon_y + mon_h + stand_h),
        fill=WHITE,
    )
    base_w = int(s * 0.18)
    rounded_rect(
        draw,
        (cx - base_w // 2, mon_y + mon_h + stand_h - int(s * 0.012), cx + base_w // 2, mon_y + mon_h + stand_h + int(s * 0.022)),
        int(s * 0.012),
        WHITE,
    )

    # ประกายทอง
    for dx, dy, r in ((-0.29, -0.27, 0.018), (0.3, 0.26, 0.013), (0.28, -0.3, 0.01)):
        px, py = int(cx + s * dx), int(cy + s * dy)
        rr = int(s * r)
        draw.ellipse((px - rr, py - rr, px + rr, py + rr), fill=GOLD_LIGHT)

    return img.resize((size, size), Image.LANCZOS)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    make_icon(192).save(OUT / "icon-192.png", optimize=True)
    make_icon(512).save(OUT / "icon-512.png", optimize=True)
    make_icon(512, maskable=True).save(OUT / "icon-maskable-512.png", optimize=True)
    print("wrote icons to", OUT)


if __name__ == "__main__":
    main()
