#!/usr/bin/env python3
"""Smoke test: โหลดเกม เริ่มด่าน เปิดกล่อง ตอบคำถาม และดูผลลัพธ์"""
import json
import sys
from playwright.sync_api import sync_playwright

URL = "http://127.0.0.1:4173/index.html?debug=1&nosw=1"
errors = []


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 1440, "height": 900})
        page.on("console", lambda m: errors.append("console:" + m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append("pageerror:" + str(e)))
        page.goto(URL, wait_until="networkidle")
        page.wait_for_function("window.CA && CA.test && CA.test.ready")
        print("screen:", page.evaluate("CA.test.screen()"))
        print("levels:", page.evaluate("CA.test.levels"))
        print("questions:", page.evaluate("CA.test.questions"))
        print("start:", page.evaluate("CA.test.startLevel(1)"))
        page.wait_for_timeout(300)
        print("state:", json.dumps(page.evaluate("CA.test.state()"), ensure_ascii=False)[:500])
        print("open chest:", page.evaluate("CA.test.openNextChest()"))
        page.wait_for_timeout(300)
        print("quiz visible:", page.is_visible("#quiz-modal"))
        print("question:", page.inner_text("#quiz-question"))
        print("options:", page.locator("#quiz-options .option").count())
        print("answer:", page.evaluate("CA.test.answerCorrect()") is not None)
        page.wait_for_timeout(300)
        print("feedback:", page.inner_text("#fb-title"))
        print("score:", page.inner_text("#hud-score"))
        page.click("#quiz-next")
        page.wait_for_timeout(200)
        print("quiz hidden:", page.is_hidden("#quiz-modal"))
        print("state2:", json.dumps(page.evaluate("CA.test.state()"), ensure_ascii=False)[:400])
        print("errors:", errors)
        page.screenshot(path="/tmp/ca-smoke.png", full_page=True)
        browser.close()


if __name__ == "__main__":
    main()
