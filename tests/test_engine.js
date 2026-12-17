/* LoodaTools · str-loophole · engine tests (v2: NOL, California proxy, recapture)
 * Run with:  python3 run_tests_quickjs.py
 */
(function () {
  "use strict";
  var E = (typeof STREngine !== "undefined") ? STREngine
    : (typeof window !== "undefined" ? window.STREngine : require("../engine.js"));
  var tests = [];
  function ok(name, actual, expected, tol) {
    tol = tol === undefined ? 0.02 : tol;
    var pass = (typeof expected === "string") ? String(actual) === expected : Math.abs(actual - expected) <= tol;
    tests.push({ name: name, pass: !!pass, actual: actual, expected: expected });
  }
  function run(over) {
    var o = E.defaults();
    for (var k in (over || {})) o[k] = over[k];
    return E.analyze(o);
  }

  /* ------------------------------------------------------------ base case */
  var a = run({});
  ok("building basis = price − land", a.depreciation.buildingBasis, 360000);
  ok("cost-seg basis = 25% of the building", a.depreciation.costSegBasis, 90000);
  ok("100% bonus on the cost-seg basis", a.depreciation.bonusDep, 90000);
  ok("27.5-year building, mid-month June", a.depreciation.regularDep, 5318.18);
  ok("total Year-1 depreciation", a.depreciation.totalDep, 95318.18);
  ok("Year-1 rental loss", a.pnl.loss, 51318.18);
  ok("non-passive with 270 combined hours", a.mode, "nonpassive");
  ok("Test 3 met", a.materialParticipation.passedIds.indexOf(3) >= 0, true);
  ok("§461(l) is not binding at $512,000 MFJ", a.disallowedEBL, 0);
  ok("loss allowed in full", a.allowedLoss, 51318.18);
  ok("federal tax saved at 24%/22% stack", a.tax.savings, 11418, 1);
  ok("no NOL when nothing is disallowed", a.nol.amount, 0);
  ok("participation margin over the largest other individual", a.participation.marginHours, 210);
  ok("at least as much as anyone is true", a.participation.atLeastAsMuchAsAnyone, true);

  /* ------------------------------------------- California proxy and recapture */
  ok("California does not follow §168(k)", a.stateView.caBonusConforms, false);
  ok("California Year-1 depreciation matches the elect-out figure", a.stateView.caDep, 23318.18);
  ok("federal loss exceeds the California loss by the bonus", a.stateView.extraFederalLoss, 51318.18);
  ok("§1245 recapture = bonus + cost-seg regular", a.recapture.section1245, 90000);
  ok("unrecaptured §1250 = building depreciation", a.recapture.section1250, 5318.18);
  ok("§1250 recapture rate ceiling", a.recapture.rate1250, 0.25);

  /* ------------------------------------------------------- electing out of bonus */
  var out = run({ bonus: "out" });
  ok("elect-out: 20% first-year on the cost-seg basis", out.depreciation.costSegRegular, 18000);
  ok("elect-out: total depreciation", out.depreciation.totalDep, 23318.18);
  ok("elect-out: federal and California proxy agree", out.depreciation.totalDep, out.stateView.caDep);
  ok("elect-out: no bonus to recapture beyond the regular allowance", out.recapture.section1245, 18000);

  /* ------------------------------------------------------- §461(l) and the NOL */
  var big = run({ price: 2000000, landPct: 10, costSegPct: 40 });
  ok("big loss is capped at $512,000", big.allowedLoss, 512000);
  ok("excess business loss disallowed", big.disallowedEBL, 185272.73, 1);
  ok("disallowed excess becomes an NOL", big.nol.amount, 185272.73, 1);
  ok("NOL next-year cap = 80% of taxable income", big.nol.nextYearIncomeCap, 174240);
  ok("NOL usable next year is capped", big.nol.usableNextYear, 174240);
  ok("NOL remainder carries further", big.nol.carriedFurther, 11032.73, 1);
  ok("saving is the tax on the allowed loss only", big.tax.savings, 37468, 1);

  var single = E.defaults();
  single.status = "Single";
  var s1 = E.analyze(single);
  ok("single filer threshold is $256,000", s1.ebl.threshold, 256000);
  var s2027 = E.analyze(Object.assign({}, single, { year: 2027 }));
  ok("2027 single threshold is $264,000", s2027.ebl.threshold, 264000);
  var mfj27 = E.analyze(Object.assign(E.defaults(), { year: 2027 }));
  ok("2027 MFJ threshold is $528,000", mfj27.ebl.threshold, 528000);

  /* --------------------------------------------------------- profitable rental */
  var profit = run({ opex: 10000, grossRent: 120000 });
  ok("profitable year shows taxable rental income", profit.pnl.taxableIncome, 14681.82);
  ok("profitable year is taxed, not just noted", profit.tax.profitTax, 3523.64, 1);
  ok("profit tax uses the same bracket table", profit.tax.profitTax > 0, true);

  /* ------------------------------------------------------------- gate failures */
  var stayLong = run({ avgStay: 9 });
  ok("9-day average stay fails Gate 1", stayLong.sevenDay.pass, false);
  ok("failed Gate 1 leaves the loss passive", stayLong.mode, "passive-rental");
  ok("passive loss suspended", stayLong.suspendedLoss, 51318.18);
  ok("no §469(i) allowance at $250k MAGI", stayLong.allowedLoss, 0);
  ok("7.0 days passes", run({ avgStay: 7 }).sevenDay.pass, true);
  ok("7.01 days fails", run({ avgStay: 7.01 }).sevenDay.pass, false);

  var residence = run({ personalDays: 40 });
  ok("40 personal days makes it a residence", residence.mode, "residence");
  ok("residence keeps W-2 untouched", residence.allowedLoss, 0);
  ok("20 personal days is still inside the §280A limit", run({ personalDays: 20 }).personalUse.residence, false);
  ok("21 personal days crosses it", run({ personalDays: 21 }).personalUse.residence, true);

  var idle = run({ youHours: 50, spouseHours: 0 });
  ok("50 hours passes no test", idle.materialParticipation.met, false);
  ok("7-day rule passed but no participation is passive", idle.mode, "passive-nonrental");
  ok("unused loss suspended", idle.suspendedLoss, 51318.18);

  var tie = run({ youHours: 120, spouseHours: 0, otherMaxHours: 120 });
  ok("a tie with the largest other individual passes Test 3", tie.materialParticipation.passedIds.indexOf(3) >= 0, true);
  var short = run({ youHours: 120, spouseHours: 0, otherMaxHours: 125 });
  ok("one hour short fails Test 3", short.materialParticipation.passedIds.indexOf(3) < 0, true);
  ok("short by five hours is reported as such", short.participation.marginHours, -5);

  var sparse = run({ price: 100000, costSegPct: 0, monthPlaced: 1 });
  ok("no cost segregation: building only", sparse.depreciation.costSegBasis, 0);
  ok("mid-month January fraction", sparse.depreciation.midMonthFraction, 11.5 / 12);

  var pass = 0, fails = [];
  tests.forEach(function (t) { if (t.pass) pass++; else fails.push(t); });
  (typeof window !== "undefined" ? window : globalThis).__loodaSTRTests = {
    total: tests.length, pass: pass, fail: fails.length,
    failures: fails.map(function (t) { return t.name + " → got " + t.actual + ", expected " + t.expected; })
  };
  if (typeof console !== "undefined" && console.log) {
    console.log("STR engine tests: " + pass + " passed, " + fails.length + " failed of " + tests.length);
    fails.forEach(function (t) { console.log("  x " + t.name + " → got " + t.actual + ", expected " + t.expected); });
  }
})();
