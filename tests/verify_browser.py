#!/usr/bin/env python3
"""Headless Chromium verification of the STR loophole page (desktop 1280x800, mobile 390x844).

    LD_LIBRARY_PATH=/workspace/.libs/usr/lib/x86_64-linux-gnu:/workspace/.libs/gl \
        python3 tests/verify_browser.py
"""
import http.server
import json
import os
import socketserver
import sys
import threading

import quickjs
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
SHOTS = os.path.join(HERE, "shots")
PORT = 8784
BASE = f"http://127.0.0.1:{PORT}"

os.makedirs(SHOTS, exist_ok=True)
results = []


def check(name, cond, detail=""):
    results.append({"name": name, "ok": bool(cond), "detail": str(detail)[:400]})
    print(("  ok   " if cond else "  FAIL ") + name + ((" — " + str(detail)[:240]) if (detail and not cond) else ""))


def fmt(n):
    neg = n < 0
    return ("−$" if neg else "$") + f"{abs(round(n)):,}"


def engine():
    ctx = quickjs.Context()
    ctx.eval("var window = globalThis; var self = globalThis; var console = { log: function(){} };")
    with open(os.path.join(REPO, "engine.js"), encoding="utf-8") as f:
        ctx.eval(f.read())
    return ctx


def scen(ctx, over=None):
    js = ("(function(o){var d=STREngine.defaults();for(var k in (o||{}))d[k]=o[k];"
          "return JSON.stringify(STREngine.analyze(d));})(" + json.dumps(over or {}) + ")")
    return json.loads(ctx.eval(js))


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=REPO, **kw)

    def log_message(self, *a):
        pass


def overflow_js():
    return """() => {
        const vw = window.innerWidth, bad = [];
        document.querySelectorAll('body *').forEach(el => {
            const r = el.getBoundingClientRect();
            if (r.width > 0 && (r.right > vw + 1.5 || r.left < -1.5)) {
                const st = getComputedStyle(el);
                if (st.position === 'absolute' || st.position === 'fixed') return;
                let a = el.parentElement;
                while (a && a !== document.body) {
                    const s2 = getComputedStyle(a);
                    if (s2.overflowX === 'auto' || s2.overflowX === 'scroll') return;
                    a = a.parentElement;
                }
                bad.push(el.tagName + (el.id ? '#' + el.id : '') + ' ' + Math.round(r.left) + '..' + Math.round(r.right));
            }
        });
        return bad.slice(0, 5);
    }"""


def main():
    ctx = engine()
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(("127.0.0.1", PORT), Handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(args=["--no-sandbox"])
            page = browser.new_context(viewport={"width": 1280, "height": 800},
                                       accept_downloads=True).new_page()
            errors, console = [], []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on("console", lambda m: console.append((m.type, m.text)) if m.type == "error" else None)
            page.goto(BASE + "/", wait_until="load")
            page.wait_for_timeout(600)

            base = scen(ctx)
            check("no page errors", not errors, errors[:3])
            check("no console errors", not console, console[:3])
            check("GA4 present", page.evaluate("!!document.querySelector('script[src*=\"googletagmanager\"]')"))
            title = page.title()
            check("title within 35-60 chars", 35 <= len(title) <= 60, (len(title), title))
            check("canonical intact",
                  page.get_attribute("link[rel=canonical]", "href") == "https://loodatools.com/str-loophole/")
            check("E-E-A-T bar intact", page.locator("aside.eat").count() == 1)
            check("feedback banner intact", page.locator("aside.idb").count() == 1)
            check("ad slots kept hidden", page.eval_on_selector_all(".ad-slot", "e => e.every(x => x.hidden)"))
            check("no Kmong CTA", "kmong" not in page.content().lower())

            check("verdict shows the allowed loss", fmt(base["allowedLoss"]) in page.inner_text("#verdictBig"),
                  page.inner_text("#verdictBig"))
            check("three gate cards", page.locator("#gateGrid .gate").count() == 3)
            check("seven material participation tests listed",
                  page.locator("#testBody tr").count() == 7, page.locator("#testBody tr").count())
            check("depreciation in the stats", fmt(base["depreciation"]["totalDep"]) in page.inner_text("#statGrid"))
            check("v2 badge in the hero", "v2" in page.inner_text(".hero-meta"))
            check("update log present", page.locator(".updatelog").count() == 1)
            check("dateModified is 2026-12-17",
                  "2026-12-17" in (page.evaluate("document.querySelector('script[type=\"application/ld+json\"]').textContent") or ""))

            state = page.inner_text("#stateBody")
            check("state table shows the California proxy", fmt(base["stateView"]["caDep"]) in state, state[:200])
            check("state table shows §1245 recapture", fmt(base["recapture"]["section1245"]) in state, state[-200:])
            check("state note cites R&TC 17250", "17250" in page.inner_text("#stateNote"), page.inner_text("#stateNote")[:160])
            check("why cards mention the two statutes", "different statute" in page.inner_text("#why").lower() or
                  "separate rules" in page.inner_text("#why").lower(), page.inner_text("#why")[:200])

            # --- §461(l) and the NOL
            page.fill("#price", "2000000")
            page.fill("#landPct", "10")
            page.fill("#costSegPct", "40")
            page.wait_for_timeout(500)
            big = scen(ctx, {"price": 2000000, "landPct": 10, "costSegPct": 40})
            detail = page.inner_text("#detailBody")
            check("§461(l) excess shown", fmt(big["disallowedEBL"]) in detail, detail[:200])
            check("NOL 80% cap shown", fmt(big["nol"]["usableNextYear"]) in detail, detail[-400:])
            check("verdict warns about the cap", "461" in page.inner_text("#verdictSub"), page.inner_text("#verdictSub")[:200])

            # --- profitable rental year
            page.fill("#price", "450000")
            page.fill("#landPct", "20")
            page.fill("#costSegPct", "25")
            page.fill("#grossRent", "120000")
            page.fill("#opex", "10000")
            page.wait_for_timeout(400)
            prof = scen(ctx, {"grossRent": 120000, "opex": 10000})
            check("profitable year is priced", fmt(prof["tax"]["profitTax"]) in page.inner_text("#verdictSub"),
                  page.inner_text("#verdictSub")[:240])
            check("profit tax row in the detail table", fmt(prof["tax"]["profitTax"]) in page.inner_text("#detailBody"))

            # --- gate failures
            page.fill("#grossRent", "78000")
            page.fill("#opex", "34000")
            page.fill("#avgStay", "9")
            page.wait_for_timeout(400)
            check("9-day average fails the 7-day gate", "Not qualified" in page.inner_text("#verdictBig"),
                  page.inner_text("#verdictBig"))
            check("loss reported as suspended", "suspended" in page.inner_text("#verdictSub").lower(),
                  page.inner_text("#verdictSub")[:200])
            page.fill("#avgStay", "4.2")
            page.fill("#personalDays", "40")
            page.wait_for_timeout(400)
            check("personal-use day 40 turns it into a residence",
                  "personal use" in page.inner_text("#verdictBig").lower(), page.inner_text("#verdictBig"))
            page.fill("#personalDays", "10")
            page.fill("#otherMaxHours", "500")
            page.wait_for_timeout(400)
            short = scen(ctx, {"otherMaxHours": 500})
            check("out-worked by the cleaner fails Test 3",
                  "do not materially participate" in page.inner_text("#verdictBig"),
                  page.inner_text("#verdictBig"))
            check("Test 3 row shows the fail", "125" in page.inner_text("#verdictSub") or
                  page.inner_text("#testBody").count("✗") >= 5, page.inner_text("#verdictSub")[:160])
            check("participation margin negative", short["participation"]["marginHours"] < 0)
            page.fill("#otherMaxHours", "60")
            page.wait_for_timeout(400)
            check("back to the base case", "qualified" in page.inner_text("#verdictBig").lower(),
                  page.inner_text("#verdictBig"))

            with page.expect_download(timeout=15000) as dl:
                page.click("#pngBtn")
            dl.value.save_as(os.path.join(SHOTS, "card.png"))
            from PIL import Image
            check("PNG card is 1200x675", Image.open(os.path.join(SHOTS, "card.png")).size == (1200, 675))

            page.screenshot(path=os.path.join(SHOTS, "desktop.png"), full_page=True)
            check("no overflow at 1280", page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"),
                  page.evaluate("[document.documentElement.scrollWidth, window.innerWidth]"))
            check("sticky bar hidden on desktop", page.locator("#stickyVerdict").is_hidden())

            # --- mobile
            page.set_viewport_size({"width": 390, "height": 844})
            page.goto(BASE + "/", wait_until="load")
            page.wait_for_timeout(600)
            page.screenshot(path=os.path.join(SHOTS, "mobile.png"), full_page=True)
            over = page.evaluate(overflow_js())
            check("no element overflows at 390", not over, over)
            check("no sideways scroll at 390",
                  page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"),
                  page.evaluate("[document.documentElement.scrollWidth, window.innerWidth]"))
            page.evaluate("window.scrollTo(0, 0)")
            page.wait_for_timeout(400)
            check("sticky verdict visible on mobile", page.is_visible("#stickyVerdict"))
            check("sticky text mirrors the verdict", page.inner_text("#stickyText").strip() not in ("", "—"),
                  page.inner_text("#stickyText"))
            page.screenshot(path=os.path.join(SHOTS, "mobile-sticky.png"))
            page.click("#stickyBtn")
            page.wait_for_timeout(1500)
            check("sticky bar scrolls to the result",
                  page.evaluate("document.querySelector('#verdict').getBoundingClientRect().top < window.innerHeight * 0.6"))
            check("sticky bar hides once the verdict is on screen", page.locator("#stickyVerdict").is_hidden())
            page.evaluate("window.scrollTo(0, 0)")
            page.wait_for_timeout(300)
            page.fill("#avgStay", "9")
            page.wait_for_timeout(400)
            check("sticky text follows a changed input", "stay" in page.inner_text("#stickyText"),
                  page.inner_text("#stickyText"))
            page.screenshot(path=os.path.join(SHOTS, "mobile-fail.png"), full_page=True)
            browser.close()
    finally:
        httpd.shutdown()

    failed = [r for r in results if not r["ok"]]
    print(f"\n{len(results) - len(failed)}/{len(results)} browser checks passed")
    with open(os.path.join(HERE, "browser-report.json"), "w") as f:
        json.dump(results, f, indent=1)
    if failed:
        sys.exit(1)


if __name__ == "__main__":
    main()
