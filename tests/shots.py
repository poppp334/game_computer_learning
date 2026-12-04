#!/usr/bin/env python3
"""เก็บภาพหน้าจอทุกหน้าจอเพื่อตรวจงานออกแบบ (desktop + mobile)"""

from __future__ import annotations

from pathlib import Path

from playwright.sync_api import sync_playwright

BASE = "http://127.0.0.1:4173"
URL = BASE + "/index.html?debug=1&nosw=1"
OUT = Path("/tmp/ca-shots")
OUT.mkdir(parents=True, exist_ok=True)


def shot(page, name: str) -> None:
    page.wait_for_timeout(450)
    page.screenshot(path=str(OUT / f"{name}.png"))
    print("saved", name)


def main() -> None:
    with sync_playwright() as p:
        browser = p.chromium.launch()

        ctx = browser.new_context(viewport={"width": 1440, "height": 900}, locale="th-TH", color_scheme="dark")
        page = ctx.new_page()
        page.goto(URL, wait_until="networkidle")
        page.wait_for_function("window.CA && CA.test && CA.test.ready")
        shot(page, "01-home-dark")

        page.evaluate("CA.test.show('levels')")
        shot(page, "02-levels-dark")

        page.evaluate("CA.test.startLevel(1)")
        page.wait_for_timeout(600)
        shot(page, "03-play-dark")

        page.evaluate("CA.test.openNextChest()")
        shot(page, "04-quiz-dark")
        page.evaluate("CA.test.answerWrong()")
        shot(page, "05-quiz-wrong")
        page.click("#quiz-next")
        page.wait_for_timeout(250)
        page.evaluate("CA.test.finish(true)")
        shot(page, "06-result-dark")

        page.evaluate("CA.test.show('badges')")
        shot(page, "07-badges-dark")

        page.evaluate("CA.test.show('minigames')")
        shot(page, "08-minigames-dark")

        page.click('[data-minigame="match"]')
        page.wait_for_timeout(250)
        page.click('[data-mg="start"]')
        shot(page, "09-match-dark")
        page.click('[data-action="close-minigame"]')
        page.wait_for_timeout(200)

        page.evaluate("CA.test.show('certificate')")
        page.wait_for_timeout(800)
        shot(page, "10-certificate-dark")

        page.evaluate("CA.test.show('help')")
        shot(page, "11-help-dark")

        page.evaluate("CA.test.show('settings')")
        shot(page, "12-settings-dark")

        page.evaluate("CA.test.unlockAll()")
        page.evaluate("CA.test.show('home')")
        shot(page, "13-home-unlocked")

        page.click('[data-action="toggle-theme"]')
        shot(page, "14-home-light")

        page.evaluate("CA.test.show('levels')")
        shot(page, "15-levels-light")

        page.evaluate("CA.test.startLevel(2)")
        page.wait_for_timeout(500)
        page.evaluate("CA.test.openNextChest()")
        shot(page, "16-quiz-light")

        page.evaluate("CA.test.show('certificate')")
        page.wait_for_timeout(800)
        shot(page, "17-certificate-light")
        ctx.close()

        # มือถือ
        ctx = browser.new_context(
            viewport={"width": 390, "height": 844},
            is_mobile=True,
            has_touch=True,
            locale="th-TH",
            color_scheme="dark",
        )
        page = ctx.new_page()
        page.goto(URL, wait_until="networkidle")
        page.wait_for_function("window.CA && CA.test && CA.test.ready")
        shot(page, "20-mobile-home")
        page.evaluate("CA.test.show('levels')")
        shot(page, "21-mobile-levels")
        page.evaluate("CA.test.startLevel(1)")
        page.wait_for_timeout(500)
        shot(page, "22-mobile-play")
        page.evaluate("CA.test.openNextChest()")
        shot(page, "23-mobile-quiz")
        page.evaluate("CA.test.finish(true)")
        shot(page, "24-mobile-result")
        page.evaluate("CA.test.show('minigames')")
        shot(page, "25-mobile-minigames")
        page.evaluate("CA.test.show('certificate')")
        page.wait_for_timeout(700)
        shot(page, "26-mobile-certificate")
        page.evaluate("CA.test.show('settings')")
        shot(page, "27-mobile-settings")
        ctx.close()

        browser.close()


if __name__ == "__main__":
    main()
