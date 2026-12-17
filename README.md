# US Short-Term Rental Tax Loophole Checker (2026–2027)

Free 2026–2027 checker: does a short-term rental qualify for the §469 loophole so its Year-1 loss can offset W-2 income? Checks the 7-day average customer use rule (Treas. Reg. §1.469-1T(e)(3)(ii)(A)), the §280A 14-day / 10% personal-use limit, all seven material participation tests (Temp. Reg. §1.469-5T(a), spouse hours under §469(h)(5)), 100% bonus depreciation on cost-segregated 5/7/15-year property (OBBBA §70301), the 27.5-year building with mid-month convention, and the §461(l) excess business loss cap ($256K/$512K in 2026, $264K/$528K in 2027). No sign-up.

Live: https://loodatools.com/str-loophole/

- `index.html` — page, SEO meta, FAQ JSON-LD, GA4 (G-T49T0RE5WC)
- `engine.js` — pure calculation engine (browser + Node)
- `app.js` — UI, share URL, PNG result card
- `style.css` — styles
- `tests/test_engine.js` — 115 engine assertions (Node)
- `tests/crosscheck.py` — independent Python recomputation (12 scenarios, 144 checks)
- `tests/verify_browser.py` — headless Chromium desktop + mobile live verification
- `tests/make_og.py` — 1200×675 OG image render

Not tax advice.

---

## Live tool & hubs

**https://loodatools.com/str-loophole/** — free, no sign-up. Every calculation runs in your browser: property, income and participation figures are never uploaded or stored on a server.

Part of [LoodaTools](https://loodatools.com/) — free, browser-local calculators and file tools. [English hub](https://loodatools.com/en/) · [한국어 허브](https://loodatools.com/) · [About](https://loodatools.com/about.html) · [Privacy](https://loodatools.com/privacy.html)

## Related calculators

| Calculator | Live | What it pairs with |
|---|---|---|
| QBI × bonus depreciation | https://loodatools.com/qbi-bonus-depreciation/ | the depreciation side of the same Year-1 loss |
| Tax-loss harvesting | https://loodatools.com/tax-harvest/ | other ways to offset the same ordinary income |
| LLC vs S-Corp (SCorpSwitch) | https://loodatools.com/scorpswitch/ | how the rental profit is held |
| CliffMap — every 2026 federal tax cliff | https://loodatools.com/cliffmap/ | where the §461(l) cap and surtaxes sit |

## Keywords

**English:** short-term rental tax loophole, STR loophole 2026, 7-day rule section 469, material participation 7 tests, section 280A 14-day rule, cost segregation bonus depreciation, real estate professional status, Airbnb tax calculator, no sign-up tax calculator

**한국어:** 단기임대 세금 루프홀, 7일 룰 469조, 물적 참여 테스트, 에어비앤비 세금 계산, 코스트 세그리게이션, 보너스 감가상각, 무가입 계산기
