"""Sunrise Cup — full Playwright playtest (webapp-testing skill).
Menu -> kickoff -> play -> move/pass/shoot -> scripted goal -> full-time
-> restart -> pause/resume. Fails on any console error or page error.
Usage: python3 tests/playtest.py
"""
import sys
from playwright.sync_api import sync_playwright

CHROME = "/home/hatch/.cache/ms-playwright/chromium-1148/chrome-linux/chrome"

URL = "http://localhost:8123/index.html"
errors = []
failed = []


def check(name, cond, detail=""):
    print(("PASS " if cond else "FAIL ") + name + (f" — {detail}" if detail and not cond else ""))
    if not cond:
        failed.append(name)


def state(page):
    return page.evaluate("() => ({phase: window.__sunrise.phase, score: window.__sunrise.score, t: window.__sunrise.timeLeft})")


with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, executable_path=CHROME)
    page = browser.new_page(viewport={"width": 1280, "height": 800})
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(URL)
    page.wait_for_timeout(1200)

    check("menu shows on load", state(page)["phase"] == "menu")
    page.screenshot(path="/tmp/shot-menu.png")

    # Start the match with the Kick Off button (canvas coords = page coords at 1280x800).
    page.mouse.click(640, 483)
    page.wait_for_timeout(300)
    check("clicking Kick Off leaves the menu", state(page)["phase"] in ("kickoff", "play"),
          str(state(page)))
    page.wait_for_timeout(1500)
    check("match reaches play phase", state(page)["phase"] == "play", str(state(page)))

    # Move around with keys.
    before = page.evaluate("() => ({x: window.__sunrise.game.controlled.x, y: window.__sunrise.game.controlled.y})")
    page.keyboard.down("d")
    page.keyboard.down("w")
    page.wait_for_timeout(600)
    page.keyboard.up("d")
    page.keyboard.up("w")
    after = page.evaluate("() => ({x: window.__sunrise.game.controlled.x, y: window.__sunrise.game.controlled.y})")
    check("WASD moves the controlled player",
          abs(after["x"] - before["x"]) > 20 or abs(after["y"] - before["y"]) > 20,
          f"{before} -> {after}")
    page.screenshot(path="/tmp/shot-play.png")

    # Pass with X (need the ball: teleport it to the controlled player first).
    page.evaluate("""() => {
      const g = window.__sunrise.game;
      const c = g.controlled;
      g.ball.x = c.x + 10; g.ball.y = c.y; g.ball.vx = 0; g.ball.vy = 0;
      g.carrier = c;
    }""")
    page.keyboard.press("x")
    page.wait_for_timeout(400)
    check("pass kicks the ball away from the passer",
          page.evaluate("() => window.__sunrise.game.ball.vx !== 0 || window.__sunrise.game.carrier === null"))
    # Charged shot: give the ball back, hold Space, release.
    page.evaluate("""() => {
      const g = window.__sunrise.game;
      const c = g.controlled;
      g.ball.x = c.x + 10; g.ball.y = c.y; g.ball.vx = 0; g.ball.vy = 0;
      g.carrier = c;
    }""")
    page.keyboard.down(" ")
    page.wait_for_timeout(700)
    charge = page.evaluate("() => window.__sunrise.game.match.shotPower")
    check("holding Space charges the shot", charge > 0.5, f"charge={charge}")
    page.keyboard.up(" ")
    page.wait_for_timeout(200)
    check("releasing Space shoots (ball moving fast)",
          page.evaluate("() => Math.hypot(window.__sunrise.game.ball.vx, window.__sunrise.game.ball.vy) > 300"))

    # Scripted goal: put the ball on a run into the right goal.
    page.evaluate("""() => {
      const g = window.__sunrise.game;
      g.carrier = null;
      g.ball.x = 1000; g.ball.y = 408; g.ball.vx = 700; g.ball.vy = 0; g.ball.rise = 0.5;
    }""")
    page.wait_for_timeout(1200)
    st = state(page)
    check("goal registers and shows the celebration", st["phase"] == "goal" and st["score"]["gold"] == 1,
          str(st))
    page.screenshot(path="/tmp/shot-goal.png")
    page.wait_for_timeout(3000)
    check("after the goal, kickoff resumes", state(page)["phase"] in ("kickoff", "play"),
          str(state(page)))
    page.wait_for_timeout(1500)

    # Pause / resume.
    page.keyboard.press("p")
    page.wait_for_timeout(200)
    check("P pauses", state(page)["phase"] == "paused", str(state(page)))
    page.keyboard.press("p")
    page.wait_for_timeout(200)
    check("P resumes", state(page)["phase"] == "play", str(state(page)))

    # Fast-forward to full time.
    page.evaluate("() => { window.__sunrise.game.match.timeLeft = 1.2; }")
    page.wait_for_timeout(2000)
    st = state(page)
    check("clock ends the match (full-time)", st["phase"] == "fulltime", str(st))
    page.screenshot(path="/tmp/shot-end.png")

    # Restart with R.
    page.keyboard.press("r")
    page.wait_for_timeout(300)
    check("R restarts the match", state(page)["phase"] in ("kickoff", "play"), str(state(page)))
    st = state(page)
    check("restart resets the score", st["score"] == {"gold": 0, "teal": 0}, str(st))

    print(f"\nConsole/page errors: {len(errors)}")
    for e in errors:
        print("  ERROR:", e)
    browser.close()

if errors:
    print("FAIL: console/page errors present")
    sys.exit(1)
if failed:
    print(f"FAIL: {len(failed)} checks failed: {failed}")
    sys.exit(1)
print("ALL PLAYTEST CHECKS PASSED")
