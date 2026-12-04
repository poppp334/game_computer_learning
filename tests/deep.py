#!/usr/bin/env python3
"""Computer Adventure — deep functional test

ตรวจลึกกว่าชุด e2e: ทั้ง 20 ด่าน, ความไม่ซ้ำของคำถาม, การสลับตัวเลือก,
หมดเวลา, พลังชีวิตหมด, แบดจ์ทั้ง 7, ไฟล์ GAS, PWA และการเข้าถึงด้วยคีย์บอร์ด

รันเซิร์ฟเวอร์ก่อน:
    python3 -m http.server 4173 --bind 127.0.0.1
แล้วรัน:
    python3 tests/deep.py
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

from playwright.sync_api import Page, sync_playwright

BASE = "http://127.0.0.1:4173"
URL = BASE + "/index.html?debug=1&nosw=1"

PASS = 0
FAIL = 0
FAILURES: list[str] = []


def check(name: str, condition: bool, detail: str = "") -> bool:
    global PASS, FAIL
    if condition:
        PASS += 1
        print(f"PASS  {name}")
    else:
        FAIL += 1
        FAILURES.append(name + (f" — {detail}" if detail else ""))
        print(f"FAIL  {name}" + (f" — {detail}" if detail else ""))
    return bool(condition)


def section(title: str) -> None:
    print(f"\n== {title} ==")


def open_page(browser, *, width: int = 1440, height: int = 900, mobile: bool = False):
    context = browser.new_context(
        viewport={"width": width, "height": height},
        is_mobile=mobile,
        has_touch=mobile,
        color_scheme="dark",
        locale="th-TH",
    )
    page = context.new_page()
    errors: list[str] = []
    page.on("console", lambda m: errors.append("console: " + m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
    page.goto(URL, wait_until="networkidle")
    page.wait_for_function("window.CA && CA.test && CA.test.ready")
    page.wait_for_timeout(200)
    return context, page, errors


def wait_quiz(page: Page) -> None:
    page.wait_for_function(
        "() => !document.querySelector('#quiz-modal').hidden", timeout=4000
    )
    page.wait_for_timeout(120)


def full_levels_suite(browser) -> None:
    context, page, errors = open_page(browser)
    levels = page.evaluate("CA.LEVELS.map(l => ({id:l.id, topic:l.topic, chests:l.chests||4, boss:!!l.boss, mixed:!!l.mixed}))")
    section("ครบ 20 ด่านและความถูกต้องของคำถาม")
    check("มี 20 ด่าน", len(levels) == 20, str(len(levels)))

    all_ids: set[str] = set()
    single_topic_chests = sum(l["chests"] for l in levels if not l["mixed"])
    for level in levels:
        lid = level["id"]
        expected_chests = level["chests"]
        started = page.evaluate(f"CA.test.startLevel({lid}, true)")
        check(f"เริ่มด่าน {lid} ได้", started is True)
        state = page.evaluate("CA.test.state()")
        check(f"ด่าน {lid} ระดับถูก", state and state["level"] == lid, str(state and state["level"]))
        check(f"ด่าน {lid} มีกล่อง {expected_chests}", len(state["chests"]) == expected_chests, str(len(state["chests"])))
        expected_lives = 4 if level["boss"] else 3
        check(f"ด่าน {lid} ชีวิต {expected_lives}", state["lives"] == expected_lives, str(state["lives"]))
        expected_time = 75 if level["boss"] else 60
        check(f"ด่าน {lid} เวลา {expected_time}", state["totalTime"] == expected_time, str(state["totalTime"]))

        ids: list[str] = []
        for q_index in range(expected_chests):
            opened = page.evaluate("CA.test.openNextChest()")
            check(f"ด่าน {lid} เปิดกล่อง {q_index + 1}", opened is True)
            wait_quiz(page)
            q = page.evaluate("CA.test.state()")
            ids.append(q["questionId"])
            if not level["mixed"]:
                all_ids.add(q["questionId"])
            check(f"ด่าน {lid} ข้อ {q_index + 1} มี 4 ตัวเลือก", len(q["currentChoices"]) == 4)
            check(f"ด่าน {lid} ข้อ {q_index + 1} ตัวเลือกไม่ซ้ำ", len(set(q["currentChoices"])) == 4)
            check(f"ด่าน {lid} ข้อ {q_index + 1} ตัวเลือกไม่ว่าง", all(t.strip() for t in q["currentChoices"]))
            check(f"ด่าน {lid} ข้อ {q_index + 1} มีคำตอบ", 0 <= q["currentAnswer"] < 4)
            if lid == 20:
                check(f"ด่าน 20 ข้อ {q_index + 1} มีหัวข้อ", bool(q["topic"]))
            else:
                check(f"ด่าน {lid} ข้อ {q_index + 1} ตรงหัวข้อ", q["topic"] == level["topic"], q["topic"])
            page.evaluate("CA.test.answerCorrect()")
            page.wait_for_timeout(70)
            page.evaluate("CA.test.next()")
            page.wait_for_timeout(70)
        check(f"ด่าน {lid} ไม่มีคำถามซ้ำในด่าน", len(ids) == len(set(ids)), str(ids))

        page.wait_for_timeout(350)
        check(f"ด่าน {lid} จบและแสดงผล", page.is_visible('[data-screen="result"]'))
        check(f"ด่าน {lid} ผ่าน", "ยินดีด้วย" in page.inner_text("#result-title") or "พิชิตครบ" in page.inner_text("#result-title"))
        check(f"ด่าน {lid} ได้ 3 ดาว", page.locator("#result-stars .ico.on").count() == 3)
        record = page.evaluate(f"CA.test.store().progress.levels['{lid}']")
        check(f"ด่าน {lid} บันทึกผ่าน", bool(record and record.get("cleared")), str(record))
        check(f"ด่าน {lid} ได้เกรด A+", page.inner_text("#result-grade .grade-letter").strip() == "A+")

    check("คำถามด่านเดี่ยวไม่ซ้ำกันข้ามด่าน", len(all_ids) == single_topic_chests, str(len(all_ids)))
    store = page.evaluate("CA.test.store()")
    check("ผ่านครบ 20 ด่าน", len(store["progress"]["levels"]) == 20)
    check("ปลดล็อกด่าน 20", store["progress"]["unlocked"] == 20)
    check("ได้แบดจ์ Perfect", "perfect" in store["badges"])
    check("ได้แบดจ์ Speed Master", "speed" in store["badges"])
    check("ได้แบดจ์ Champion", "champion" in store["badges"])
    check("ได้แบดจ์ครบ 7 หรือมากกว่า 4", len(store["badges"]) >= 4, str(list(store["badges"])))

    section("ใบประกาศหลังจบครบ")
    page.evaluate("CA.test.show('certificate')")
    page.wait_for_timeout(600)
    info = page.evaluate("CA.test.certInfo()")
    check("ใบประกาศปลดล็อก", info["unlocked"] is True)
    check("ปุ่มดาวน์โหลดพร้อม", page.is_enabled("#cert-download"))
    check("ป้ายสถานะปลดล็อก", "ปลดล็อก" in page.inner_text("#cert-state"))

    check("ไม่เกิด JavaScript error ตลอดการเล่น 20 ด่าน", not errors, "; ".join(errors[-4:]))
    context.close()


def shuffle_suite(browser) -> None:
    context, page, errors = open_page(browser)
    section("การสลับคำถามและตัวเลือก")
    runs = []
    for _ in range(16):
        page.evaluate("CA.test.startLevel(1, true)")
        page.wait_for_timeout(120)
        page.evaluate("CA.test.openNextChest()")
        wait_quiz(page)
        state = page.evaluate("CA.test.state()")
        runs.append((state["questionId"], tuple(state["currentChoices"]), state["currentAnswer"]))
        page.evaluate("CA.test.answerCorrect()")
        page.wait_for_timeout(60)

    check("ลำดับคำถามแรกเปลี่ยนอย่างน้อยหนึ่งครั้ง", len({r[0] for r in runs}) > 1, str({r[0] for r in runs}))
    check("ลำดับตัวเลือกเปลี่ยนอย่างน้อยหนึ่งครั้ง", len({r[1] for r in runs}) > 1, str(len({r[1] for r in runs})))
    check("ตำแหน่งคำตอบถูกเปลี่ยนอย่างน้อยหนึ่งครั้ง", len({r[2] for r in runs}) > 1, str({r[2] for r in runs}))
    check("ไม่เกิด error", not errors, "; ".join(errors[-3:]))
    context.close()


def failure_suite(browser) -> None:
    context, page, errors = open_page(browser)
    section("หมดพลังชีวิต")
    page.evaluate("CA.test.startLevel(2, true)")
    page.wait_for_timeout(150)
    for i in range(3):
        page.evaluate("CA.test.openNextChest()")
        wait_quiz(page)
        page.evaluate("CA.test.answerWrong()")
        page.wait_for_timeout(70)
        page.evaluate("CA.test.next()")
        page.wait_for_timeout(120)
    page.wait_for_timeout(300)
    check("จบเกมเมื่อชีวิตหมด", page.is_visible('[data-screen="result"]'))
    check("หัวข้อบอกพลังชีวิตหมด", "พลังชีวิตหมด" in page.inner_text("#result-title"), page.inner_text("#result-title"))
    check("ไม่ได้ดาวเมื่อล้มเหลว", page.locator("#result-stars .ico.on").count() == 0)
    check("ดาวบันทึกเป็นศูนย์", page.evaluate("CA.test.store().progress.levels['2'] || {}").get("cleared") is not True)

    section("หมดเวลา")
    page.evaluate("CA.test.startLevel(3, true)")
    page.wait_for_timeout(120)
    page.evaluate("CA.test.setTime(0.2)")
    page.wait_for_timeout(700)
    check("จบเกมเมื่อหมดเวลา", page.is_visible('[data-screen="result"]'))
    check("หัวข้อบอกหมดเวลา", "หมดเวลา" in page.inner_text("#result-title"), page.inner_text("#result-title"))

    section("ตัวช่วยและเพดานเวลา")
    page.evaluate("CA.test.startLevel(1, true)")
    page.wait_for_timeout(120)
    page.evaluate("CA.test.setCoins(40)")
    page.evaluate("CA.test.openNextChest()")
    wait_quiz(page)
    page.evaluate("CA.test.setTime(10)")
    page.click('[data-action="extra-time"]')
    page.wait_for_timeout(150)
    state = page.evaluate("CA.test.state()")
    check("เพิ่มเวลาแต่ไม่เกินเพดาน 60", 19.5 <= state["timeLeft"] <= 20.5, str(state["timeLeft"]))
    check("เหรียญเหลือ 32", page.evaluate("CA.test.store().stats.coins") == 32)

    page.evaluate("CA.test.answerCorrect()")
    page.wait_for_timeout(120)
    check("ตอบถูกได้เวลาโบนัส 5 วินาที", 24.5 <= page.evaluate("CA.test.state()")["timeLeft"] <= 25.5, str(page.evaluate("CA.test.state()")["timeLeft"]))
    page.evaluate("CA.test.next()")
    page.wait_for_timeout(120)
    page.evaluate("CA.test.openNextChest()")
    wait_quiz(page)
    page.evaluate("CA.test.setCoins(10)")
    page.click('[data-action="fifty"]')
    page.wait_for_timeout(120)
    hidden_disabled = page.locator("#quiz-options .option:disabled").count()
    check("50:50 ตัด 2 ตัวเลือก", hidden_disabled == 2, str(hidden_disabled))
    check("เหรียญเหลือ 5", page.evaluate("CA.test.store().stats.coins") == 5)
    answer = page.evaluate("CA.test.state()")["currentAnswer"]
    correct_button = page.locator(f'#quiz-options .option[data-index="{answer}"]')
    check("ตัวเลือกที่ถูกยังกดได้", correct_button.is_enabled() is True)
    page.evaluate("CA.test.setCoins(0)")
    page.evaluate("CA.test.next()")
    page.wait_for_timeout(100)

    check("ไม่เกิด error", not errors, "; ".join(errors[-3:]))
    context.close()


def badge_suite(browser) -> None:
    context, page, errors = open_page(browser)
    section("ตรวจแบดจ์ AI / Coding / Network / Genius")
    page.evaluate("""() => {
        const s = CA.Store.data;
        s.stats.topics.ai = 10;
        s.stats.topics.programming = 10;
        s.stats.topics.scratch = 10;
        s.stats.topics.network = 15;
        s.stats.correct = 60;
        s.stats.wrong = 6;
        CA.Store.save();
    }""")
    page.evaluate("CA.test.startLevel(1, true)")
    page.wait_for_timeout(120)
    page.evaluate("CA.test.openNextChest()")
    wait_quiz(page)
    page.evaluate("CA.test.answerCorrect()")
    page.wait_for_timeout(250)
    badges = page.evaluate("CA.test.store().badges")
    check("ได้ AI Expert จาก 10 ข้อ", "ai" in badges)
    check("ได้ Coding Master จาก 20 ข้อ", "coding" in badges)
    check("ได้ Network Hero จาก 15 ข้อ", "network" in badges)
    check("ได้ Computer Genius จาก 60 ข้อ แม่น 90%", "genius" in badges)
    check("ยังไม่ได้ Perfect ถ้ายังไม่จบด่าน", "perfect" not in badges)
    check("ไม่เกิด error", not errors, "; ".join(errors[-3:]))
    context.close()


def keyboard_suite(browser) -> None:
    context, page, errors = open_page(browser)
    section("คีย์บอร์ดและการเข้าถึง")
    page.focus('[data-action="continue"]')
    page.keyboard.press("Enter")
    page.wait_for_timeout(300)
    check("Enter เริ่มเกมได้", page.evaluate("CA.test.state()") is not None)

    page.evaluate("CA.test.openNextChest()")
    wait_quiz(page)
    page.wait_for_timeout(150)
    page.keyboard.press("2")
    page.wait_for_timeout(200)
    check("กดเลข 2 ตอบข้อ 2 ได้", page.evaluate("CA.test.state()")["answered"] is True)
    page.keyboard.press("Enter")
    page.wait_for_timeout(200)
    check("Enter ไปข้อถัดไปได้", page.is_hidden("#quiz-modal"))

    page.keyboard.press("Escape")
    page.wait_for_timeout(250)
    check("Escape เปิดหน้าหยุดพัก", page.is_visible("#pause-modal"))
    page.keyboard.press("Escape")
    page.wait_for_timeout(250)
    check("Escape กลับเข้าเล่น", page.is_hidden("#pause-modal"))

    page.evaluate("CA.test.openNextChest()")
    wait_quiz(page)
    page.wait_for_timeout(150)
    page.keyboard.press("Tab")
    page.keyboard.press("Tab")
    page.keyboard.press("Tab")
    page.keyboard.press("Tab")
    page.keyboard.press("Tab")
    page.keyboard.press("Tab")
    inside = page.evaluate("""() => {
        const modal = document.querySelector('#quiz-modal');
        return modal.contains(document.activeElement);
    }""")
    check("Tab ไม่หลุดออกจากหน้าต่างคำถาม", inside is True)

    page.evaluate("CA.test.answerCorrect()")
    page.wait_for_timeout(100)
    page.evaluate("CA.test.next()")
    page.wait_for_timeout(100)
    page.evaluate("CA.test.show('home')")
    page.wait_for_timeout(200)
    page.focus('[data-action="continue"]')
    page.keyboard.press("Tab")
    active = page.evaluate("document.activeElement.getAttribute('data-action') || document.activeElement.tagName")
    check("Tab ไปปุ่มถัดไปบนหน้าแรก", active not in (None, "BODY"), str(active))

    check("ไม่เกิด error", not errors, "; ".join(errors[-3:]))
    context.close()


def small_screen_suite(browser) -> None:
    section("จอเล็ก 320×568 และแนวนอน")
    context = browser.new_context(
        viewport={"width": 320, "height": 568},
        is_mobile=True,
        has_touch=True,
        color_scheme="dark",
        locale="th-TH",
    )
    page = context.new_page()
    errors: list[str] = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(URL, wait_until="networkidle")
    page.wait_for_function("window.CA && CA.test && CA.test.ready")
    page.wait_for_timeout(250)
    check("320px ไม่ล้นแนวนอน", page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"))
    page.evaluate("CA.test.startLevel(1, true)")
    page.wait_for_timeout(350)
    check("320px เริ่มเกมได้", page.evaluate("CA.test.state()") is not None)
    check("320px ไม่ล้นระหว่างเล่น", page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"))
    page.evaluate("CA.test.openNextChest()")
    page.wait_for_timeout(400)
    card = page.locator("#quiz-modal .quiz-card").bounding_box()
    check("320px หน้าต่างคำถามอยู่ในจอ", bool(card and card["x"] >= 0 and card["x"] + card["width"] <= 321))
    check("320px มีตัวเลือกครบ", page.locator("#quiz-options .option").count() == 4)
    check("320px ไม่มี error", not errors, "; ".join(errors[-3:]))
    context.close()

    context = browser.new_context(
        viewport={"width": 844, "height": 390},
        is_mobile=True,
        has_touch=True,
        color_scheme="dark",
        locale="th-TH",
    )
    page = context.new_page()
    page.goto(URL, wait_until="networkidle")
    page.wait_for_function("window.CA && CA.test && CA.test.ready")
    page.evaluate("CA.test.startLevel(1, true)")
    page.wait_for_timeout(400)
    check("แนวนอนไม่ล้น", page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"))
    check("แนวนอนเห็น HUD", page.is_visible(".hud"))
    check("แนวนอนเห็นจอยสติ๊ก", page.is_visible("#joystick"))
    context.close()


def gas_build_suite(browser) -> None:
    section("ไฟล์ GAS แบบฝังทุกอย่าง")
    context = browser.new_context(viewport={"width": 1280, "height": 800}, locale="th-TH", color_scheme="dark")
    page = context.new_page()
    errors: list[str] = []
    requests: list[str] = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append("console: " + m.text) if m.type == "error" else None)
    page.on("request", lambda r: requests.append(r.url))
    page.goto(BASE + "/gas/game.html?debug=1", wait_until="networkidle")
    page.wait_for_function("window.CA && CA.test && CA.test.ready")
    page.wait_for_timeout(250)
    check("GAS build โหลดได้", page.evaluate("CA.test.levels") == 20)
    check("GAS build ไม่มี error", not errors, "; ".join(errors[-3:]))
    external = [u for u in requests if not u.startswith(BASE + "/gas/game.html")]
    check("GAS build ไม่เรียกไฟล์ภายนอก", external == [], str(external[:3]))
    page.evaluate("CA.test.startLevel(1, true)")
    page.wait_for_timeout(300)
    page.evaluate("CA.test.openNextChest()")
    page.wait_for_timeout(400)
    check("GAS build เล่นได้", page.is_visible("#quiz-modal"))
    check("GAS build มี Service Worker opt-out", page.evaluate("window.CA_NO_SW === true"))
    context.close()


def pwa_asset_suite(browser) -> None:
    section("PWA และไฟล์ประกอบ")
    from PIL import Image

    manifest = json.loads(Path("manifest.webmanifest").read_text(encoding="utf-8"))
    check("manifest ภาษาไทย", manifest.get("lang") == "th")
    check("manifest start_url", manifest.get("start_url") in ("./", "./index.html"))
    check("manifest display standalone", manifest.get("display") == "standalone")
    sizes = []
    for icon in manifest["icons"]:
        path = Path(icon["src"])
        check(f"มีไฟล์ไอคอน {icon['src']}", path.exists())
        if path.exists():
            with Image.open(path) as img:
                sizes.append((img.width, img.height))
    check("ขนาดไอคอนตรงกับ manifest", (192, 512, 512) == tuple(s[0] for s in sizes), str(sizes))

    sw = Path("sw.js").read_text(encoding="utf-8")
    for asset in ["index.html", "style.css", "script.js", "questions.js", "manifest.webmanifest"]:
        check(f"Service Worker แคช {asset}", asset in sw)

    gas = Path("gas/game.html").read_text(encoding="utf-8")
    check("GAS ไม่มี script ภายนอก", "<script src=" not in gas)
    check("GAS ไม่มีลิงก์ CSS ภายนอก", '<link rel="stylesheet"' not in gas)
    check("GAS ไม่มี manifest", '<link rel="manifest"' not in gas)
    check("GAS ไม่มี path assets/", "assets/fonts" not in gas and 'href="assets/' not in gas)
    check("GAS มี CA_NO_SW", "window.CA_NO_SW = true" in gas)
    check("ดิสก์มี Code.gs", Path("gas/Code.gs").exists())
    check("Code.gs ใช้ HtmlService", "HtmlService.createHtmlOutputFromFile('game')" in Path("gas/Code.gs").read_text(encoding="utf-8"))
    check("Code.gs อนุญาต iframe", "XFrameOptionsMode.ALLOWALL" in Path("gas/Code.gs").read_text(encoding="utf-8"))


def main() -> int:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        full_levels_suite(browser)
        shuffle_suite(browser)
        failure_suite(browser)
        badge_suite(browser)
        keyboard_suite(browser)
        small_screen_suite(browser)
        gas_build_suite(browser)
        pwa_asset_suite(browser)
        browser.close()

    print(f"\n{'=' * 60}\nผลรวม: ผ่าน {PASS} / ล้มเหลว {FAIL}")
    if FAILURES:
        print("\nรายการที่ล้มเหลว:")
        for item in FAILURES:
            print(" -", item)
        return 1
    print("ทุกการตรวจสอบผ่าน")
    return 0


if __name__ == "__main__":
    sys.exit(main())
