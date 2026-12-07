"""Take the 4 staged Sunrise Cup screenshots (real renders of the game).
Usage: python3 tests/shots.py
Writes screenshots/1-cover.jpg (action), 2-kickoff.jpg, 3-goal.jpg, 4-fulltime.jpg
at 1280x800, JPEG quality 86 (must stay <= 256 KiB each).
"""
import os
from playwright.sync_api import sync_playwright

CHROME = "/home/hatch/.cache/ms-playwright/chromium-1148/chrome-linux/chrome"
BASE = "http://localhost:8123/index.html"
OUT = os.path.join(os.path.dirname(__file__), "..", "screenshots")

SHOTS = [
    ("play", "1-cover.jpg", 380),   # charged shot flying at the teal goal
    ("start", "2-kickoff.jpg", 700),  # kickoff formation
    ("goal", "3-goal.jpg", 700),    # GOAL! banner + confetti
    ("end", "4-fulltime.jpg", 700),  # full-time screen
]

os.makedirs(OUT, exist_ok=True)
errors = []
with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, executable_path=CHROME)
    page = browser.new_page(viewport={"width": 1280, "height": 800})
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(str(e)))
    for shot, name, wait_ms in SHOTS:
        page.goto(f"{BASE}?shot={shot}&seed=7")
        page.wait_for_timeout(wait_ms)
        page.screenshot(path=os.path.join(OUT, name), type="jpeg", quality=86)
        size = os.path.getsize(os.path.join(OUT, name))
        print(f"{name}: {shot} shot, {size} bytes")
        assert size <= 262144, f"{name} over the 256 KiB cap"
    browser.close()

print("console errors:", errors if errors else "none")
assert not errors, "console errors during staged shots"
print("ALL SHOTS OK")
