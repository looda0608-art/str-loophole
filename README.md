# US Short-Term Rental Tax Loophole Checker (2026–2027)

Free 2026–2027 checker: does a short-term rental qualify for the §469 loophole so its Year-1 loss can offset W-2 income? Checks the 7-day average customer use rule (Treas. Reg. §1.469-1T(e)(3)(ii)(A)), the §280A 14-day / 10% personal-use limit, all seven material participation tests (Temp. Reg. §1.469-5T(a), spouse hours under §469(h)(5)), 100% bonus depreciation on cost-segregated 5/7/15-year property (OBBBA §70301), the 27.5-year building with mid-month convention, and the §461(l) excess business loss cap ($256K/$512K in 2026, $264K/$528K in 2027). No sign-up.

Live: https://looda0608-art.github.io/str-loophole/

- `index.html` — page, SEO meta, FAQ JSON-LD, GA4 (G-T49T0RE5WC)
- `engine.js` — pure calculation engine (browser + Node)
- `app.js` — UI, share URL, PNG result card
- `style.css` — styles
- `tests/test_engine.js` — 115 engine assertions (Node)
- `tests/crosscheck.py` — independent Python recomputation (12 scenarios, 144 checks)
- `tests/verify_browser.py` — headless Chromium desktop + mobile live verification
- `tests/make_og.py` — 1200×675 OG image render

Not tax advice.
