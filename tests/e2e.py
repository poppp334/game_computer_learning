#!/usr/bin/env python3
"""Computer Adventure — end-to-end test (Playwright + Chromium)

รันเซิร์ฟเวอร์ก่อน:
    python3 -m http.server 4173 --bind 127.0.0.1
แล้วรัน:
    python3 tests/e2e.py

ครอบคลุม: หน้าแรก, การเล่นด่าน, ตอบถูก/ผิด, ตัวช่วย, ผลลัพธ์, แผนที่,
แบดจ์, มินิเกมทั้ง 4, ใบประกาศ, ตั้งค่า, มือถือ, ไฟล์บิลด์เดียว และ PWA
"""

from __future__ import annotations

import json
import re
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


def eq(name: str, actual, expected) -> bool:
    return check(name, actual == expected, f"ได้ {actual!r} คาด {expected!r}")


def section(title: str) -> None:
    print(f"\n== {title} ==")


def new_page(browser, *, mobile: bool = False, color_scheme: str = "dark"):
    context = browser.new_context(
        viewport={"width": 390, "height": 844} if mobile else {"width": 1440, "height": 900},
        is_mobile=mobile,
        has_touch=mobile,
        color_scheme=color_scheme,
        locale="th-TH",
    )
    page = context.new_page()
    errors: list[str] = []
    page.on("console", lambda m: errors.append("console: " + m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
    page.add_init_script(
        "window.__printed = false; window.print = function () { window.__printed = true; };"
    )
    page.goto(URL, wait_until="networkidle")
    page.wait_for_function("window.CA && CA.test && CA.test.ready")
    page.wait_for_timeout(250)
    return context, page, errors


def desktop_suite(browser) -> None:
    context, page, errors = new_page(browser)

    section("หน้าแรกและโครงสร้าง")
    check("ไม่มี JavaScript error ตอนโหลด", not [e for e in errors if e.startswith("pageerror")], "; ".join(errors))
    eq("ชื่อเรื่องถูกต้อง", page.title(), "Computer Adventure — เกมเรียนรู้คอมพิวเตอร์")
    eq("จำนวนด่าน", page.evaluate("CA.test.levels"), 20)
    eq("จำนวนคำถาม", page.evaluate("CA.test.questions"), 200)
    check("หน้าแรกแสดง", page.is_visible('[data-screen="home"]'))
    check("หัวเรื่องหลักเป็นภาษาไทย/อังกฤษ", "Computer" in page.inner_text("h1"))
    eq("การ์ดเมนูหน้าแรก 5 ใบ", page.locator(".home-tiles .tile").count(), 5)
    eq("การ์ดด่าน 20 ใบ", page.locator("#level-grid .level-card").count(), 20)
    check("การ์ดด่านล็อกเฉพาะที่ยังไม่ผ่าน", page.locator("#level-grid .level-card.is-locked").count() >= 19)
    eq("ไอคอน SVG ครบ", page.locator("svg.sprite symbol").count() >= 44, True)
    eq("ไม่มี id ซ้ำ", page.evaluate("""() => {
        const seen = new Set(); const dup = [];
        document.querySelectorAll('[id]').forEach(el => {
            if (seen.has(el.id)) dup.push(el.id); else seen.add(el.id);
        });
        return dup;
    }"""), [])
    eq("ธีมเริ่มต้นเป็น dark", page.get_attribute("html", "data-theme"), "dark")
    check("ป้ายเริ่มผจญภัย", "เริ่มผจญภัย" in page.inner_text('[data-label="continue"]'))
    check("ข้อความฟุตเตอร์ภาษาไทย", "Chromebook" in page.inner_text(".home-foot"))

    section("เริ่มด่าน 1 และตอบคำถาม")
    page.click('[data-action="continue"]')
    page.wait_for_timeout(350)
    state = page.evaluate("CA.test.state()")
    eq("เข้าด่าน 1", state["level"], 1)
    eq("โหมดเล่น", state["mode"], "playing")
    eq("พลังชีวิตมาตรฐาน 3", state["lives"], 3)
    eq("จำนวนกล่องด่าน 1", len(state["chests"]), 4)
    eq("จุดความคืบหน้า 4 จุด", page.locator("#quest-strip .qdot").count(), 4)
    eq("หัวใจ 3 ดวง", page.locator("#hud-lives .ico").count(), 3)
    check("จอยสติ๊กซ่อนบนเดสก์ท็อป", page.is_hidden("#joystick"))

    check("เปิดกล่องได้", page.evaluate("CA.test.openNextChest()"))
    page.wait_for_timeout(250)
    check("หน้าต่างคำถามเปิด", page.is_visible("#quiz-modal"))
    eq("ตัวเลือก 4 ข้อ", page.locator("#quiz-options .option").count(), 4)
    check("โจทย์ไม่ว่าง", len(page.inner_text("#quiz-question")) > 5)
    check("แสดงหมวดหมู่", len(page.inner_text("#quiz-topic")) > 2)
    check("ตัวเลือกทุกข้อมีข้อความ", page.evaluate("""() => [...document.querySelectorAll('#quiz-options .option .txt')].every(el => el.textContent.trim().length > 0)"""))

    question_before = page.evaluate("CA.test.state()")
    page.evaluate("CA.test.answerWrong()")
    page.wait_for_timeout(250)
    eq("ตอบผิดเหลือ 2 ชีวิต", page.evaluate("CA.test.state()")["lives"], 2)
    eq("ทำเครื่องหมายข้อที่เลือกผิด", page.locator('#quiz-options .option[data-state="wrong"]').count(), 1)
    eq("ทำเครื่องหมายข้อที่ถูก", page.locator('#quiz-options .option[data-state="correct"]').count(), 1)
    check("แสดงคำอธิบายเฉลย", len(page.inner_text("#fb-why")) > 10)
    check("คอมโบรีเซ็ตเมื่อตอบผิด", page.evaluate("CA.test.state()")["combo"] == 0)
    page.click("#quiz-next")
    page.wait_for_timeout(200)
    check("ปิดหน้าต่างคำถามหลังไปข้อถัดไป", page.is_hidden("#quiz-modal"))
    eq("จุดคำถามกลายเป็น miss", page.locator("#quest-strip .qdot.miss").count(), 1)

    section("ตัวช่วยด้วยเหรียญ")
    page.evaluate("CA.test.setCoins(30)")
    page.evaluate("CA.test.openNextChest()")
    page.wait_for_timeout(200)
    page.click('[data-action="fifty"]')
    page.wait_for_timeout(200)
    eq("ตัดตัวเลือกเหลือ 2 ข้อ", page.locator("#quiz-options .option:disabled").count(), 2)
    eq("หักเหรียญ 5", page.evaluate("CA.test.store().stats.coins"), 25)
    check("ปุ่ม 50:50 ถูกปิดหลังใช้", page.get_attribute('[data-action="fifty"]', "disabled") is not None)

    page.evaluate("CA.test.setTime(30)")
    page.click('[data-action="extra-time"]')
    page.wait_for_timeout(250)
    eq("เพิ่มเวลา 10 วินาที", round(page.evaluate("CA.test.state()")["timeLeft"]), 40)
    eq("หักเหรียญ 8", page.evaluate("CA.test.store().stats.coins"), 17)
    check("ปุ่มเพิ่มเวลาถูกปิดหลังใช้", page.get_attribute('[data-action="extra-time"]', "disabled") is not None)

    score_before = page.evaluate("CA.test.state()")["score"]
    page.evaluate("CA.test.answerCorrect()")
    page.wait_for_timeout(250)
    check("ตอบถูกได้คะแนนเพิ่ม", page.evaluate("CA.test.state()")["score"] > score_before)
    check("ข้อความตอบถูก", "ถูกต้อง" in page.inner_text("#fb-title"))
    page.click("#quiz-next")
    page.wait_for_timeout(200)

    section("เล่นจนจบด่านและดูผลลัพธ์")
    for i in range(6):
        if page.evaluate("CA.test.state()") is None:
            break
        current = page.evaluate("CA.test.state()")
        if current and current.get("mode") == "ended":
            break
        if page.is_visible("#result-card"):
            break
        opened = page.evaluate("CA.test.openNextChest()")
        if not opened:
            break
        page.wait_for_timeout(340)
        page.evaluate("CA.test.answerCorrect()")
        page.wait_for_timeout(180)
        if not page.is_visible("#quiz-next"):
            break
        page.click("#quiz-next")
        page.wait_for_timeout(200)

    page.wait_for_timeout(350)
    check("หน้าผลลัพธ์แสดง", page.is_visible('[data-screen="result"]'))
    grade = page.inner_text("#result-grade .grade-letter").strip()
    check("เกรดอยู่ในชุดที่กำหนด", grade in {"A+", "A", "B", "C", "D"}, grade)
    eq("สรุปผลมี 6 แถว", page.locator("#result-stats > div").count(), 6)
    check("มีดาวอย่างน้อย 1 ดวง", page.locator("#result-stars .ico.on").count() >= 1)
    check("มีปุ่มอย่างน้อย 2 ปุ่ม", page.locator("#result-actions button").count() >= 2)
    record = page.evaluate("CA.test.store().progress.levels")["1"]
    check("บันทึกว่าผ่านด่าน 1", record.get("cleared") is True)
    eq("ปลดล็อกด่าน 2", page.evaluate("CA.test.store().progress.unlocked"), 2)

    section("หยุดพักและออกจากด่าน")
    result_actions = page.locator("#result-actions button")
    check("มีปุ่มแผนที่ในผลลัพธ์", result_actions.count() >= 2)
    next_button = page.locator('#result-actions [data-result="next"]')
    if next_button.count():
        next_button.click()
    else:
        page.evaluate("CA.test.startLevel(2)")
    page.wait_for_timeout(300)
    eq("เข้าด่าน 2", page.evaluate("CA.test.state()")["level"], 2)
    page.click('[data-action="pause"]')
    page.wait_for_timeout(250)
    check("หน้าต่างหยุดพักแสดง", page.is_visible("#pause-modal"))
    for _ in range(4):
        page.keyboard.press("Tab")
    check("Tab ไม่หลุดจากหน้าต่างหยุดพัก", page.evaluate(
        "document.querySelector('#pause-modal').contains(document.activeElement)"))
    time_a = page.inner_text("#hud-time")
    page.wait_for_timeout(700)
    time_b = page.inner_text("#hud-time")
    eq("เวลาไม่เดินขณะหยุดพัก", time_a, time_b)
    page.click('[data-action="resume"]')
    page.wait_for_timeout(250)
    check("กลับเข้าเล่นได้", page.is_hidden("#pause-modal"))
    page.click('[data-action="pause"]')
    page.wait_for_timeout(200)
    page.click('[data-action="quit-level"]')
    page.wait_for_timeout(200)
    check("กล่องยืนยันแสดง", page.is_visible("#confirm-modal"))
    for _ in range(3):
        page.keyboard.press("Tab")
    check("Tab ไม่หลุดจากกล่องยืนยัน", page.evaluate(
        "document.querySelector('#confirm-modal').contains(document.activeElement)"))
    page.click('[data-action="confirm-no"]')
    page.wait_for_timeout(200)
    check("ยกเลิกแล้วกลับไปหน้าหยุดพัก", page.is_visible("#pause-modal") and page.evaluate(
        "document.querySelector('#pause-modal').contains(document.activeElement)"))
    check("ยกเลิกแล้วโฟกัสกลับปุ่มเดิม", page.evaluate(
        "document.activeElement.getAttribute('data-action')") == "quit-level")
    page.click('[data-action="quit-level"]')
    page.wait_for_timeout(200)
    check("กล่องยืนยันแสดงอีกครั้ง", page.is_visible("#confirm-modal"))
    page.click('[data-action="confirm-yes"]')
    page.wait_for_timeout(300)
    check("กลับสู่แผนที่ด่าน", page.is_visible('[data-screen="levels"]'))
    check("ไม่มีเซสชันค้าง", page.evaluate("CA.test.state()") is None)

    section("แผนที่และแบดจ์")
    eq("ด่าน 1 ผ่านแล้ว", page.locator("#level-grid .level-card.is-done").count(), 1)
    check("ด่าน 2 ปลดล็อก", "is-locked" not in (page.locator('[data-level="2"]').get_attribute("class") or ""))
    check("ด่าน 3 ล็อก", "is-locked" in (page.locator('[data-level="3"]').get_attribute("class") or ""))
    page.evaluate("CA.test.show('badges')")
    page.wait_for_timeout(200)
    eq("แบดจ์ 7 รางวัล", page.locator("#badge-grid .badge-card").count(), 7)
    check("ตัวนับแบดจ์", "/ 7" in page.inner_text("#badge-count"))
    check("มีแถบความคืบหน้า", page.locator("#badge-grid .badge-bar").count() == 7)

    section("มินิเกมทั้ง 4")
    page.evaluate("CA.test.show('minigames')")
    page.wait_for_timeout(200)
    eq("การ์ดมินิเกม 4 เกม", page.locator("#mg-grid .mg-card").count(), 4)

    # 1) จับคู่
    page.click('[data-minigame="match"]')
    page.wait_for_timeout(250)
    check("หน้ามินิเกมแสดง", page.is_visible('[data-screen="minigame"]'))
    check("มีปุ่มเริ่มเล่น", page.is_visible('[data-mg="start"]'))
    page.click('[data-mg="start"]')
    page.wait_for_timeout(250)
    eq("การ์ดจับคู่ 16 ใบ", page.locator("#mg-stage .match-item").count(), 16)
    left = page.locator('#mg-stage .match-item[data-side="left"]').first
    key = left.get_attribute("data-key")
    left.click()
    page.locator(f'#mg-stage .match-item[data-side="right"][data-key="{key}"]').click()
    page.wait_for_timeout(250)
    check("จับคู่ถูกได้คะแนน", page.evaluate("CA.test.miniInfo()")["score"] >= 10)
    eq("ไฮไลต์คู่ที่จับแล้ว 2 ใบ", page.locator("#mg-stage .match-item.is-matched").count(), 2)
    page.click('[data-action="close-minigame"]')
    page.wait_for_timeout(200)

    # 2) พิมพ์คำ
    page.click('[data-minigame="type"]')
    page.wait_for_timeout(200)
    page.click('[data-mg="start"]')
    page.wait_for_timeout(300)
    info = page.evaluate("CA.test.miniInfo()")
    check("เกมพิมพ์มีคำเป้าหมาย", bool(info and info.get("term")), str(info))
    page.fill('[data-mg-input]', info["term"])
    page.press('[data-mg-input]', "Enter")
    page.wait_for_timeout(800)
    check("พิมพ์ถูกได้คะแนน", page.evaluate("CA.test.miniInfo()")["score"] >= 12)
    check("ข้อความตอบถูกในเกมพิมพ์", page.locator("#mg-stage .type-feedback.ok").count() == 1)
    page.click('[data-action="close-minigame"]')
    page.wait_for_timeout(200)

    # 3) ฟิชชิ่ง
    page.click('[data-minigame="phish"]')
    page.wait_for_timeout(200)
    page.click('[data-mg="start"]')
    page.wait_for_timeout(250)
    check("อีเมลตัวอย่างแสดง", page.locator("#mg-stage .phish-mail").count() == 1)
    for _ in range(6):
        if page.locator('[data-mg="phish-no"]').count():
            page.click('[data-mg="phish-no"]')
            page.wait_for_timeout(120)
        if page.locator('[data-mg="phish-next"]').count():
            page.click('[data-mg="phish-next"]')
            page.wait_for_timeout(160)
    check("จบเกมฟิชชิ่งและสรุปผล", page.locator("#mg-stage .mg-intro").count() == 1)
    page.click('[data-action="close-minigame"]')
    page.wait_for_timeout(200)

    # 4) ไวรัส
    page.click('[data-minigame="virus"]')
    page.wait_for_timeout(200)
    page.click('[data-mg="start"]')
    page.wait_for_timeout(1000)
    eq("เกมไวรัสใช้ canvas", page.locator("#mg-stage canvas.virus-canvas").count(), 1)
    check("แคนวาสวาดภาพแล้ว", page.evaluate("""() => {
        const c = document.querySelector('#mg-stage canvas.virus-canvas');
        return !!c && c.toDataURL('image/png').length > 5000;
    }"""))
    page.click('[data-action="close-minigame"]')
    page.wait_for_timeout(250)
    check("กลับหน้ามินิเกม", page.is_visible('[data-screen="minigames"]'))

    section("ใบประกาศนียบัตร")
    page.evaluate("CA.test.show('certificate')")
    page.wait_for_timeout(700)
    info = page.evaluate("CA.test.certInfo()")
    eq("ขนาดแคนวาสใบประกาศ", (info["width"], info["height"]), (1600, 1130))
    check("วาดใบประกาศแล้ว", info["bytes"] > 20000, str(info["bytes"]))
    check("ยังไม่ปลดล็อกตอนผ่านไม่ครบ", info["unlocked"] is False)
    check("ปุ่มดาวน์โหลดถูกปิดเมื่อยังล็อก", page.is_disabled("#cert-download"))
    page.fill("#cert-name", "เด็กชายทดสอบ ระบบดี")
    page.wait_for_timeout(300)
    eq("บันทึกชื่อผู้เรียน", page.evaluate("CA.test.store().studentName"), "เด็กชายทดสอบ ระบบดี")

    page.evaluate("CA.test.unlockAll()")
    page.evaluate("CA.test.show('certificate')")
    page.wait_for_timeout(700)
    info = page.evaluate("CA.test.certInfo()")
    check("ปลดล็อกใบประกาศหลังครบ 20 ด่าน", info["unlocked"] is True)
    check("ปุ่มดาวน์โหลดพร้อมใช้", page.is_enabled("#cert-download"))
    with page.expect_download() as download_info:
        page.click("#cert-download")
    download = download_info.value
    path = Path(download.path())
    check("ชื่อไฟล์ใบประกาศถูกต้อง", re.search(r"computer-adventure-.+\.png$", download.suggested_filename) is not None, download.suggested_filename)
    check("ไฟล์ PNG มีข้อมูล", path.stat().st_size > 20000, f"{path.stat().st_size} bytes")

    page.click('[data-action="cert-share"]')
    page.wait_for_timeout(400)
    check("แชร์คะแนนมีข้อความตอบกลับ", page.locator("#toasts .toast").count() >= 1)

    page.click('[data-action="cert-print"]')
    page.wait_for_timeout(500)
    check("สร้างแผ่นพิมพ์ใบประกาศ", page.locator("#print-sheet img").count() == 1)
    check("เรียกหน้าต่างพิมพ์", page.evaluate("window.__printed") is True)

    section("ตั้งค่าและบันทึกค่า")
    page.evaluate("CA.test.show('home')")
    page.wait_for_timeout(200)
    page.click('[data-action="toggle-theme"]')
    page.wait_for_timeout(200)
    eq("สลับเป็นโหมดสว่าง", page.get_attribute("html", "data-theme"), "light")
    eq("บันทึกธีมสว่าง", page.evaluate("CA.test.store().settings.theme"), "light")
    page.evaluate("CA.test.show('settings')")
    page.wait_for_timeout(200)
    page.click('[data-setting="accent"] [data-value="sakura"]')
    page.wait_for_timeout(150)
    eq("เปลี่ยนชุดสีเป็นซากุระ", page.get_attribute("html", "data-accent"), "sakura")
    page.click('[data-setting="difficulty"] [data-value="hard"]')
    page.wait_for_timeout(150)
    eq("เลือกโหมดท้าทาย", page.evaluate("CA.test.store().settings.difficulty"), "hard")
    page.check('input[data-setting="reducedMotion"]')
    page.wait_for_timeout(150)
    eq("เปิดลดการเคลื่อนไหว", page.get_attribute("html", "data-motion"), "reduced")

    page.evaluate("CA.test.startLevel(1, true)")
    page.wait_for_timeout(300)
    eq("โหมดท้าทายมี 2 ชีวิต", page.evaluate("CA.test.state()")["lives"], 2)
    eq("โหมดท้าทายมีเวลา 45 วินาที", page.evaluate("CA.test.state()")["totalTime"], 45)
    page.evaluate("CA.test.show('settings')")
    page.wait_for_timeout(200)

    with page.expect_download() as export_info:
        page.click('[data-action="export-data"]')
    export = export_info.value
    export_path = Path(export.path())
    data = json.loads(export_path.read_text(encoding="utf-8"))
    check("ส่งออกไฟล์คะแนนเป็น JSON", "progress" in data.get("data", {}) and "settings" in data.get("data", {}))
    check("ชื่อไฟล์ส่งออกถูกต้อง", export.suggested_filename.endswith(".json"), export.suggested_filename)

    section("รีโหลดและคงค่าไว้")
    page.reload(wait_until="networkidle")
    page.wait_for_function("window.CA && CA.test && CA.test.ready")
    page.wait_for_timeout(300)
    eq("ธีมยังเป็นสว่าง", page.get_attribute("html", "data-theme"), "light")
    eq("ชุดสียังเป็นซากุระ", page.get_attribute("html", "data-accent"), "sakura")
    eq("ความยายังเป็นท้าทาย", page.evaluate("CA.test.store().settings.difficulty"), "hard")
    eq("ชื่อผู้เรียนยังอยู่", page.evaluate("CA.test.store().studentName"), "เด็กชายทดสอบ ระบบดี")
    eq("ด่านที่ผ่านยังอยู่", page.evaluate("CA.test.store().progress.levels")["1"]["cleared"], True)

    section("รีเซ็ตความคืบหน้า")
    page.evaluate("CA.test.show('settings')")
    page.wait_for_timeout(200)
    page.click('[data-action="reset-progress"]')
    page.wait_for_timeout(200)
    page.click('[data-action="confirm-yes"]')
    page.wait_for_timeout(400)
    store = page.evaluate("CA.test.store()")
    eq("ล้างด่านที่ผ่าน", store["progress"]["levels"], {})
    eq("ล้างเหรียญและคะแนน", store["stats"]["coins"], 0)
    eq("ล้างแบดจ์", store["badges"], {})
    eq("ชื่อผู้เรียนยังอยู่หลังรีเซ็ต", store["studentName"], "เด็กชายทดสอบ ระบบดี")

    section("การเข้าถึง (a11y) เบื้องต้น")
    eq("ปุ่มทุกปุ่มมีชื่อสำหรับ screen reader", page.evaluate("""() => {
        return [...document.querySelectorAll('button')].filter(b => {
            const label = (b.getAttribute('aria-label') || b.textContent || '').trim();
            return !label && b.offsetParent !== null;
        }).map(b => b.outerHTML.slice(0, 80));
    }"""), [])
    eq("ลิงก์ข้ามเนื้อหาชี้ถูก", page.get_attribute(".skip-link", "href"), "#main-content")
    check("หน้าต่างคำถามมี role dialog", page.get_attribute("#quiz-modal .quiz-card", "role") == "dialog")
    check("หน้าต่างยืนยันเป็น alertdialog", page.get_attribute("#confirm-modal .modal-card", "role") == "alertdialog")
    check("แคนวาสเกมมี aria-label", bool(page.get_attribute("#game-canvas", "aria-label")))
    page.evaluate("CA.test.show('badges')")
    page.wait_for_timeout(300)
    active = page.evaluate("document.activeElement && document.activeElement.tagName")
    check("โฟกัสหัวเรื่องเมื่อเปลี่ยนหน้า", active in ("H2", "H1"), str(active))

    check("ไม่มี error จาก console/pageerror", not errors, "; ".join(errors[-4:]))
    context.close()


def mobile_suite(browser) -> None:
    context, page, errors = new_page(browser, mobile=True)
    section("มือถือ 390×844")

    eq("ไม่มีล้นแนวนอนหน้าแรก", page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), True)
    check("การ์ดเมนูหน้าแรกแสดง", page.locator(".home-tiles .tile").count() == 5)
    check("หัวเรื่องไม่ล้นจอ", page.evaluate("""() => {
        const h = document.querySelector('h1').getBoundingClientRect();
        return h.left >= 0 && h.right <= window.innerWidth + 1;
    }"""))
    page.evaluate("CA.test.startLevel(1)")
    page.wait_for_timeout(400)
    check("จอยสติ๊กแสดงบนมือถือ", page.is_visible("#joystick"))
    page.evaluate("CA.test.openNextChest()")
    page.wait_for_timeout(300)
    check("หน้าต่างคำถามพอดีจอ", page.evaluate("""() => {
        const card = document.querySelector('#quiz-modal .quiz-card').getBoundingClientRect();
        return card.left >= 0 && card.right <= window.innerWidth + 1;
    }"""))
    check("ตัวเลือกทั้ง 4 แสดง", page.locator("#quiz-options .option").count() == 4)
    page.evaluate("CA.test.answerCorrect()")
    page.wait_for_timeout(200)
    check("ตอบถูกบนมือถือ", page.is_visible("#quiz-feedback"))
    check("ไม่มีล้นแนวนอนระหว่างเล่น", page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), True)
    page.click("#quiz-next")
    page.wait_for_timeout(200)
    page.evaluate("CA.test.show('levels')")
    page.wait_for_timeout(300)
    check("ไม่มีล้นแนวนอนหน้าแผนที่", page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), True)
    eq("การ์ดด่าน 20 ใบ", page.locator("#level-grid .level-card").count(), 20)
    check("ไม่มี error บนมือถือ", not errors, "; ".join(errors[-4:]))
    context.close()


def build_suite(browser) -> None:
    section("ไฟล์บิลด์เดียวและ PWA")
    context = browser.new_context(viewport={"width": 1280, "height": 800})
    page = context.new_page()
    errors: list[str] = []
    requests: list[str] = []
    page.on("console", lambda m: errors.append("console: " + m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
    page.on("request", lambda r: requests.append(r.url))
    page.goto(BASE + "/dist/index.html?debug=1&nosw=1", wait_until="networkidle")
    page.wait_for_function("window.CA && CA.test && CA.test.ready")
    page.wait_for_timeout(300)
    eq("ไฟล์เดียวโหลดได้", page.evaluate("CA.test.levels"), 20)
    check("ไม่มี error ในไฟล์เดียว", not errors, "; ".join(errors[-4:]))
    external = [u for u in requests if not u.startswith(BASE + "/dist/index.html")]
    eq("ไม่มีการเรียกไฟล์ภายนอก", external, [])
    check("ฟอนต์โหลดจาก data URI", page.evaluate("document.fonts.check('16px \"Noto Sans Thai\"')"))

    gas = Path("gas/game.html").read_text(encoding="utf-8")
    check("ไฟล์ GAS ฝังทุกอย่าง", '<script src=' not in gas and '<link rel="stylesheet"' not in gas)
    check("ไฟล์ GAS ปิด Service Worker", "window.CA_NO_SW" in gas)
    check("ไฟล์ GAS มีคำถามครบ 200 ข้อ", gas.count("topic: '") >= 200, str(gas.count("topic: '")))
    check("ไฟล์ GAS ไม่มี manifest ภายนอก", '<link rel="manifest"' not in gas)

    manifest = json.loads(Path("manifest.webmanifest").read_text(encoding="utf-8"))
    eq("manifest มีไอคอน 3 ขนาด", len(manifest["icons"]), 3)
    check("manifest ภาษาไทย", manifest["lang"] == "th")
    check("มี service worker", Path("sw.js").exists() and "CORE_ASSETS" in Path("sw.js").read_text(encoding="utf-8"))
    check("ไอคอนครบ", all(Path(p).exists() for p in [
        "assets/icons/icon-192.png", "assets/icons/icon-512.png",
        "assets/icons/icon-maskable-512.png", "assets/icons/favicon.svg",
    ]))
    context.close()


def offline_suite(browser) -> None:
    section("Service Worker / ออฟไลน์")
    context = browser.new_context(viewport={"width": 1200, "height": 800})
    page = context.new_page()
    try:
        page.goto(BASE + "/index.html?debug=1", wait_until="networkidle")
        page.wait_for_function("window.CA && CA.test && CA.test.ready")
        page.evaluate("navigator.serviceWorker.ready.then(r => r.active ? true : false)")
        page.wait_for_timeout(1500)
        ready = page.evaluate("navigator.serviceWorker.controller !== null || navigator.serviceWorker.ready.then(() => true)")
        check("Service Worker พร้อมทำงาน", bool(ready))
        context.set_offline(True)
        page.reload(wait_until="domcontentloaded")
        page.wait_for_function("window.CA && CA.test && CA.test.ready", timeout=8000)
        check("เล่นได้ขณะออฟไลน์", page.evaluate("CA.test.levels") == 20)
    except Exception as error:  # noqa: BLE001
        check("Service Worker / ออฟไลน์", False, str(error)[:200])
    finally:
        context.close()


def main() -> int:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        desktop_suite(browser)
        mobile_suite(browser)
        build_suite(browser)
        offline_suite(browser)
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
