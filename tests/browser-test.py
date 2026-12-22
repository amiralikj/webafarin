#!/usr/bin/env python3
"""Browser regression test (Playwright + Chromium).

Why this exists: the API test suite (tests/api-test.mjs) uses plain HTTP
clients that do NOT send browser-style headers (Origin on subresource
fetches). A CORS whitelist bug therefore passed every API test while
real browsers got HTTP 500 for the JS/CSS bundles -> blank white page.
This script loads the site in a real Chromium engine, both directly
and embedded in a cross-origin <iframe> (like the Arena live preview),
and asserts that React actually renders and login works inside the frame.

Prerequisites (one time):
    pip install playwright
    python3 -m playwright install chromium-headless-shell

Run (server must be up on BASE_URL):
    python3 tests/browser-test.py
Exit code 0 = all checks passed.
"""
import os
import sys
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer

from playwright.sync_api import sync_playwright

BASE = os.environ.get("BASE_URL", "http://127.0.0.1:3000")
ADMIN_EMAIL = os.environ.get("SEED_ADMIN_EMAIL", "admin@example.com")
ADMIN_PASSWORD = os.environ.get("SEED_ADMIN_PASSWORD", "Admin@2026Secure!")

passed = 0
failed = 0


def check(name, cond, extra=""):
    global passed, failed
    if cond:
        passed += 1
        print(f"  ✓ {name}")
    else:
        failed += 1
        print(f"  ✗ FAIL: {name} {extra}")


PARENT_HTML = f"""<!doctype html><html><body style="margin:0">
<iframe id="site" src="{BASE}/" style="width:1280px;height:900px;border:0"></iframe>
</body></html>"""


class ParentHandler(BaseHTTPRequestHandler):
    def do_GET(self):
        body = PARENT_HTML.encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/html")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        pass


def main():
    server = HTTPServer(("127.0.0.1", 4000), ParentHandler)
    threading.Thread(target=server.serve_forever, daemon=True).start()

    errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch()

        # --- 1) Direct load -------------------------------------------------
        print("== Direct browser load ==")
        page = browser.new_page(viewport={"width": 1280, "height": 900})
        page.on("pageerror", lambda e: errors.append(f"PAGEERROR: {e}"))
        page.on("console", lambda m: errors.append(f"CONSOLE {m.type}: {m.text}") if m.type == "error" else None)
        resp = page.goto(BASE + "/", wait_until="networkidle", timeout=30000)
        page.wait_for_timeout(1500)
        check("home returns 200", resp is not None and resp.status == 200)

        root_len = page.eval_on_selector("#root", "el => el.innerHTML.length")
        check("React mounted (#root not empty)", root_len > 1000, f"(length={root_len})")

        body_text = page.inner_text("body")
        check("hero text rendered", "وب‌سایت حرفه‌ای" in body_text)
        check("template catalog rendered (API ok)", "پرفروش‌ترین قالب‌ها" in body_text and "قالب" in body_text)

        # Templates page renders client-side routing correctly.
        page.goto(BASE + "/templates", wait_until="networkidle", timeout=30000)
        page.wait_for_timeout(1200)
        check("SPA /templates route renders", "قالب‌های آماده" in page.inner_text("body"))

        page.close()

        # --- 2) Embedded in cross-origin iframe (live-preview simulation) --
        print("== Iframe embed (cross-origin, like Arena preview) ==")
        page = browser.new_page(viewport={"width": 1280, "height": 900})
        page.on("pageerror", lambda e: errors.append(f"IFRAME PAGEERROR: {e}"))
        page.goto("http://localhost:4000/", wait_until="networkidle", timeout=30000)
        page.wait_for_timeout(2000)
        frame = page.frame_locator("#site")
        frame_body = frame.locator("body").inner_text(timeout=5000)
        check("iframe renders the app (not blank)", "وب‌آفرین" in frame_body and "وب‌سایت حرفه‌ای" in frame_body)

        # Login inside the frame (exercises CORS + cookies + CSRF checks).
        frame.get_by_text("ورود", exact=True).first.click(timeout=5000)
        page.wait_for_timeout(1000)
        frame.locator("#email").fill(ADMIN_EMAIL)
        frame.locator("#password").fill(ADMIN_PASSWORD)
        frame.get_by_role("button", name="ورود به حساب").click()
        page.wait_for_timeout(2500)
        after = frame.locator("body").inner_text(timeout=5000)
        check(
            "login inside iframe works and lands on panel",
            "مدیر سیستم" in after or "نمای کلی" in after,
        )
        page.close()
        browser.close()

    server.shutdown()

    # The only expected console error is the anonymous /auth/me 401.
    unexpected = [e for e in errors if "401" not in e]
    check("no unexpected console/page errors", len(unexpected) == 0, "; ".join(unexpected[:3]))

    print(f"\n=== BROWSER TEST RESULT: {passed} passed, {failed} failed ===")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
