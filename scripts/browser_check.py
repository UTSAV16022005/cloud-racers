"""End-to-end browser checks with independent operator and farmer storage."""
import argparse
from pathlib import Path
import os
from playwright.sync_api import expect, sync_playwright


def check(browser, base, shots, mobile=False):
    desk=browser.new_context(viewport={"width":360 if mobile else 1366,"height":900})
    phone=browser.new_context(viewport={"width":360,"height":820})
    desk.set_default_timeout(15000)
    phone.set_default_timeout(15000)
    op=desk.new_page()
    farmer=phone.new_page()
    errors=[]
    for p in [op,farmer]:
        p.on("pageerror",lambda exc: errors.append(str(exc)))

    def shot(p,name):
        assert not errors,errors
        assert p.evaluate("document.documentElement.scrollWidth <= innerWidth"),name
        if shots:
            prefix="phone-" if p is farmer else "mobile-" if mobile else "desktop-"
            p.evaluate("document.fonts.ready")
            p.wait_for_timeout(280)
            p.screenshot(path=str(shots/(prefix+name+".png")),full_page=p is farmer)

    def click(p,name):
        p.get_by_role("button",name=name,exact=True).first.click()

    def version(p,v):
        p.get_by_text("· v"+str(v),exact=False).first.wait_for()

    def share():
        click(op,"Share turn")
        link=op.get_by_role("link",name="Open turn").get_attribute("href")
        assert link.startswith(base.rstrip("/")+"/#turn=")
        click(op,"Close")
        farmer.goto(link)
        farmer.locator(".pass").wait_for()
        assert not farmer.locator(".rp-intro, .rp-moonrise-track").count()

    op.goto(base)
    op.get_by_text("Field A goes first").wait_for()
    op.locator(".rp-intro").wait_for(state="detached")
    op.locator(".rp-hero__actions").wait_for()
    expect(op.locator(".rp-hero__actions")).to_have_css("opacity", "1")
    shot(op,"plan")
    if mobile:
        click(op,"Try outage")
    else:
        click(op,"Approve plan")
        version(op,2)
        click(op,"Finish A · 45 min")
        version(op,3)
        shot(op,"before")
        click(op,"Skip to dashboard")
        expect(op.locator(".rp-turn-bar")).to_be_in_viewport(ratio=0.9)
        share()
        farmer.get_by_text("20:45 – 21:15").wait_for()
        op.locator("main").get_by_role("button",name="Power off",exact=True).click()
    version(op,4)
    op.reload()
    op.get_by_text("Pump timeline").wait_for()
    op.get_by_text("Next · C → D").wait_for()
    assert not op.locator(".rp-intro").count()
    op.locator("main").get_by_text("45 confirmed minutes preserved").wait_for()
    expect(op.locator(".outlook")).to_be_in_viewport(ratio=0.8)
    shot(op,"paused")
    click(op,"21:45")
    op.get_by_text("Next · C → D").wait_for()
    shot(op,"edge")
    click(op,"21:46")
    op.get_by_text("Next · D",exact=True).wait_for()
    shot(op,"late")
    if not mobile:
        click(farmer,"Refresh")
        farmer.get_by_text("Power is off",exact=True).wait_for()
        assert not farmer.get_by_text("20:45 – 21:15").count()
        shot(farmer,"hold")
    click(op,"90m")
    assert op.get_by_text("Next · D",exact=True).count()==1
    shot(op,"delay")
    click(op,"45m")
    click(op,"Restore power at 21:30")
    version(op,5)
    op.get_by_text("Field B waits.",exact=True).wait_for()
    shot(op,"restored")
    if not mobile:
        click(farmer,"Refresh")
        farmer.get_by_text("Wait for approval",exact=True).wait_for()
        assert not farmer.get_by_text("Confirm my turn",exact=True).count()
    click(op,"Approve revision")
    version(op,6)
    if mobile:
        share()
    else:
        click(farmer,"Refresh")
    farmer.get_by_text("21:30 – 22:00",exact=True).wait_for()
    shot(farmer,"farmer")
    click(farmer,"हिन्दी")
    shot(farmer,"hindi")
    click(farmer,"English")
    click(farmer,"Confirm my turn")
    farmer.get_by_text("Turn confirmed",exact=True).wait_for()
    shot(farmer,"receipt")
    click(op,"Refresh plan")
    version(op,7)
    shot(op,"comparison")
    click(op,"Finish C · 30 min")
    version(op,8)
    click(op,"Finish D · 30 min")
    version(op,9)
    op.locator("main").get_by_text("3 of 4 complete").wait_for()
    shot(op,"complete")
    click(op,"Activity")
    shot(op,"activity")
    print("PASS", "360px" if mobile else "desktop", "and separate 360px farmer through v9",flush=True)
    desk.close()
    phone.close()


def custom(browser,base):
    p=browser.new_page(viewport=dict(width=390,height=844),reduced_motion="reduce")
    p.set_default_timeout(12000)
    p.goto(base)
    def click(name):p.get_by_role("button",name=name,exact=True).first.click()
    p.locator(".rp-hero__title").wait_for()
    assert not p.locator(".rp-intro").count()
    click("Edit requests")
    p.get_by_label("Minutes A").fill("35")
    p.get_by_label("Priority B").select_option("3")
    click("Create new plan")
    p.locator("main").get_by_text("35 min remaining",exact=False).first.wait_for()
    p.locator("main").get_by_role("button",name="Approve plan",exact=True).click()
    click("Partial work")
    click("Save through 20:15")
    p.locator("main").get_by_role("button",name="Power off",exact=True).click()
    p.locator("main").get_by_text("15 confirmed minutes preserved").wait_for()
    click("Restore power at 21:00")
    p.get_by_text("Field A waits.",exact=True).wait_for()
    print("PASS custom requests, priorities and partial progress",flush=True)
    p.close()


if __name__ == "__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("base",default="http://127.0.0.1:8765/",nargs="?")
    parser.add_argument("--shots",type=Path)
    args=parser.parse_args()
    if args.shots:args.shots.mkdir(exist_ok=True,parents=True)
    with sync_playwright() as driver:
        browser=driver.chromium.launch(executable_path=os.getenv("CHROME_PATH"))
        for mobile in [False,True]:
            check(browser,args.base,args.shots,mobile)
        custom(browser,args.base)
        browser.close()
