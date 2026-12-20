"""Browser acceptance test. Requires Playwright and a running server."""
import argparse
import os
from pathlib import Path
from playwright.sync_api import sync_playwright


def check(browser, base, mobile, shots):
    page = browser.new_page(viewport=dict(width=360 if mobile else 1366, height=820 if mobile else 920))
    page.set_default_timeout(9000)
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))

    def shot(name):
        assert not errors, errors
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), name
        if shots:
            prefix = "phone-" if mobile else "desktop-"
            page.screenshot(path=str(shots / (prefix + name + ".png")), full_page=True)

    def step(label, version):
        page.get_by_role("button", name=label, exact=True).first.click()
        page.locator("footer").get_by_text("· v" + str(version)).wait_for()

    page.goto(base)
    page.get_by_text("Approve plan", exact=True).wait_for()
    page.evaluate("document.fonts.ready")
    shot("plan")
    step("Approve plan", 2)
    step("Record A · 45 min", 3)
    shot("before")
    step("Power off", 4)
    page.reload()
    page.get_by_text("Pump paused", exact=True).wait_for()
    shot("paused")
    step("Restore power", 5)
    page.get_by_text("Field B waits.", exact=True).wait_for()
    shot("restored")
    step("Approve revision", 6)
    step("Open farmer view", 6)
    page.get_by_text("Confirm my turn", exact=True).wait_for()
    shot("farmer")
    page.get_by_role("button",name="हिन्दी").click()
    shot("hindi")
    page.get_by_role("button",name="English").click()
    step("Confirm my turn", 7)
    page.get_by_text("Receipt confirmed", exact=False).wait_for()
    shot("receipt")
    step("Return to operator", 7)
    step("Compare plans", 7)
    shot("comparison")
    step("Record C · 30 min", 8)
    step("Record D · 30 min", 9)
    page.get_by_text("3 fields complete", exact=True).wait_for()
    shot("complete")
    print("PASS", "phone" if mobile else "desktop", page.locator("footer").inner_text().splitlines()[0])
    page.close()


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("base", default="http://127.0.0.1:8765/", nargs="?")
    p.add_argument("--shots", type=Path)
    args = p.parse_args()
    if args.shots:
        args.shots.mkdir(exist_ok=True, parents=True)
    with sync_playwright() as driver:
        browser = driver.chromium.launch(executable_path=os.getenv("CHROME_PATH"))
        for mobile in [False, True]:
            check(browser, args.base, mobile, args.shots)
        browser.close()
