/* US Short-Term Rental Tax Loophole Checker — calculation engine (2026–2027)
 * Pure calculation, no DOM. Runs in the browser (window.STREngine) and in Node (module.exports).
 *
 * Verified facts (2026-12-16):
 *  - IRC §469(c)(2): rental activity is passive per se. Reg. §1.469-1T(e)(3)(ii)(A): NOT a rental activity if the
 *    average period of customer use is 7 days or less (total rental days ÷ number of rentals).
 *  - Temp. Reg. §1.469-5T(a): seven material participation tests; §469(h)(5): a spouse's participation counts.
 *  - IRC §280A(d)(1): dwelling unit used as a residence if personal use > the greater of 14 days or 10% of the
 *    days rented at a fair rental price → §280A(c)(5) expenses limited to rental income (no loss).
 *    §280A(g): if rented fewer than 15 days and used as a residence, income is excluded and no rental deductions.
 *  - IRC §168(k) as amended by OBBBA §70301: 100% bonus depreciation for qualified property (recovery period
 *    ≤ 20 years: 5/7/15-year cost-segregated components) acquired after Jan 19, 2025 (IRS Notice 2026-11).
 *    Building (27.5-year residential rental) does not qualify for bonus; cost segregation reclassifies part
 *    of the building basis to 5/7/15-year property.
 *  - IRC §461(l) excess business loss: 2026 $256,000 single / $512,000 MFJ (Rev. Proc. 2025-32 §4.31);
 *    2027 $264,000 / $528,000 (Rev. Proc. 2026-35 §3.33). OBBBA made §461(l) permanent. Excess is an NOL
 *    carryforward (IRC §172, 80% taxable-income limit). Wages are not business income.
 *  - Brackets & standard deduction: Rev. Proc. 2025-32 (2026); Rev. Proc. 2026-35 (2027).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.STREngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var INF = Infinity;

  function br(upper, rate, base, start) { return { upper: upper, rate: rate, base: base, start: start }; }

  var CFG = {
    2026: {
      std: { Single: 16100, MFJ: 32200 },
      brackets: {
        MFJ: [br(24800, 0.10, 0, 0), br(100800, 0.12, 2480, 24800), br(211400, 0.22, 11600, 100800), br(403550, 0.24, 35932, 211400),
              br(512450, 0.32, 82048, 403550), br(768700, 0.35, 116896, 512450), br(INF, 0.37, 206583.5, 768700)],
        Single: [br(12400, 0.10, 0, 0), br(50400, 0.12, 1240, 12400), br(105700, 0.22, 5800, 50400), br(201775, 0.24, 17966, 105700),
                 br(256225, 0.32, 41024, 201775), br(640600, 0.35, 58448, 256225), br(INF, 0.37, 192979.25, 640600)]
      },
      ebl: { Single: 256000, MFJ: 512000 },
      year: 2026
    },
    2027: {
      std: { Single: 16600, MFJ: 33200 },
      brackets: {
        MFJ: [br(25600, 0.10, 0, 0), br(104050, 0.12, 2560, 25600), br(218250, 0.22, 11974, 104050), br(416650, 0.24, 37098, 218250),
              br(529100, 0.32, 84714, 416650), br(793650, 0.35, 120698, 529100), br(INF, 0.37, 213290.5, 793650)],
        Single: [br(12800, 0.10, 0, 0), br(52025, 0.12, 1280, 12800), br(109125, 0.22, 5987, 52025), br(208325, 0.24, 18549, 109125),
                 br(264550, 0.32, 42357, 208325), br(661375, 0.35, 60349, 264550), br(INF, 0.37, 199237.75, 661375)]
      },
      ebl: { Single: 264000, MFJ: 528000 },
      year: 2027
    }
  };

  var FILING_LABEL = { MFJ: 'Married filing jointly', Single: 'Single' };
  var DEP_LIFE = 27.5; // residential rental building, straight line, mid-month convention

  function bracketTax(year, status, taxable) {
    if (taxable <= 0) return 0;
    var t = CFG[year].brackets[status];
    for (var i = 0; i < t.length; i++) {
      if (taxable <= t[i].upper) return t[i].base + (taxable - t[i].start) * t[i].rate;
    }
    return 0;
  }

  function marginalRate(year, status, taxable) {
    if (taxable <= 0) return 0;
    var t = CFG[year].brackets[status];
    for (var i = 0; i < t.length; i++) {
      if (taxable <= t[i].upper) return t[i].rate;
    }
    return t[t.length - 1].rate;
  }

  function defaults() {
    return {
      year: 2026,
      status: 'MFJ',
      wages: 250000,
      otherBiz: 0,
      price: 450000,
      landPct: 20,
      costSegPct: 25,
      bonus: '100',          // '100' = 100% bonus; 'out' = elect out (5-year MACRS 20% Y1, illustrative)
      monthPlaced: 6,        // mid-month convention for the 27.5-year building
      grossRent: 78000,
      opex: 34000,
      avgStay: 4.2,
      rentalDays: 200,
      personalDays: 10,
      youHours: 180,
      spouseHours: 90,
      otherMaxHours: 60,
      paidManager: false,
      otherSpaHours: 0,
      prior5of10: false,
      personalService: false
    };
  }

  function num(v, d) { v = Number(v); return isFinite(v) ? v : (d === undefined ? 0 : d); }

  function finalize(raw) {
    var o = {};
    for (var k in defaults()) o[k] = defaults()[k];
    for (var k2 in raw) if (raw[k2] !== undefined && raw[k2] !== null) o[k2] = raw[k2];
    o.year = Number(o.year) === 2027 ? 2027 : 2026;
    o.status = o.status === 'Single' ? 'Single' : 'MFJ';
    o.wages = Math.max(0, num(o.wages));
    o.otherBiz = Math.max(0, num(o.otherBiz));
    o.price = Math.max(0, num(o.price));
    o.landPct = Math.min(95, Math.max(0, num(o.landPct)));
    o.costSegPct = Math.min(100, Math.max(0, num(o.costSegPct)));
    o.bonus = o.bonus === 'out' ? 'out' : '100';
    o.monthPlaced = Math.min(12, Math.max(1, Math.round(num(o.monthPlaced, 6))));
    o.grossRent = Math.max(0, num(o.grossRent));
    o.opex = Math.max(0, num(o.opex));
    o.avgStay = Math.max(0, num(o.avgStay));
    o.rentalDays = Math.min(366, Math.max(0, Math.round(num(o.rentalDays))));
    o.personalDays = Math.max(0, Math.round(num(o.personalDays)));
    o.youHours = Math.max(0, num(o.youHours));
    o.spouseHours = Math.max(0, num(o.spouseHours));
    o.otherMaxHours = Math.max(0, num(o.otherMaxHours));
    o.otherSpaHours = Math.max(0, num(o.otherSpaHours));
    o.paidManager = !!o.paidManager;
    o.prior5of10 = !!o.prior5of10;
    o.personalService = !!o.personalService;
    return o;
  }

  /* ------------------------------------------------ Gate 1: 7-day rule */
  function checkSevenDay(avgStay) {
    var pass = avgStay > 0 && avgStay <= 7;
    return {
      avgStay: avgStay,
      pass: pass,
      limit: 7,
      note: pass
        ? 'Average customer use ' + (Math.round(avgStay * 100) / 100) + ' days ≤ 7 → not a “rental activity” under Treas. Reg. §1.469-1T(e)(3)(ii)(A).'
        : 'Average customer use ' + (Math.round(avgStay * 100) / 100) + ' days > 7 → still a rental activity under §469(c)(2) (passive per se).'
    };
  }

  /* ------------------------------------------------ Gate 2: §280A personal use */
  function checkPersonalUse(personalDays, rentalDays) {
    var threshold = Math.max(14, 0.10 * rentalDays);
    var residence = personalDays > threshold;
    var minimalRental = residence && rentalDays < 15; // §280A(g) 14-day rule
    return {
      personalDays: personalDays,
      rentalDays: rentalDays,
      threshold: threshold,
      residence: residence,
      minimalRental: minimalRental,
      pass: !residence,
      note: !residence
        ? 'Personal use ' + personalDays + ' days ≤ limit ' + (Math.round(threshold * 100) / 100) +
          ' (greater of 14 days or 10% of ' + rentalDays + ' rented days) → not treated as a residence; a rental loss can survive.'
        : (minimalRental
          ? 'Used as a residence and rented fewer than 15 days → §280A(g) “14-day rule”: rental income is excluded and no rental deductions are allowed.'
          : 'Personal use ' + personalDays + ' days > limit ' + (Math.round(threshold * 100) / 100) +
            ' → treated as a residence under §280A(d)(1): rental deductions are capped at rental income, so no loss can offset W-2 pay.')
    };
  }

  /* ------------------------------------------------ Gate 3: material participation (7 tests) */
  function checkMaterialParticipation(o) {
    var combined = o.youHours + o.spouseHours; // §469(h)(5): spouse's participation counts
    var tests = [];
    // Test 1
    tests.push({
      id: 1, name: 'More than 500 hours',
      pass: combined > 500,
      note: combined + ' combined hours (you + spouse) vs. > 500.'
    });
    // Test 2 — substantially all (heuristic: you did ≥ 90% of all participation)
    var test2 = combined > 0 && o.otherMaxHours <= 0.10 * combined;
    tests.push({
      id: 2, name: 'Substantially all participation',
      pass: test2,
      note: test2
        ? 'Your ' + combined + ' h is estimated ≥ 90% of everyone’s participation (largest other individual: ' + o.otherMaxHours + ' h). Facts-and-circumstances test — keep a log.'
        : 'Largest other individual (' + o.otherMaxHours + ' h) is more than 10% of your ' + combined + ' h, so “substantially all” is not assumed.'
    });
    // Test 3 — >100 hours and at least as much as any other individual
    var test3 = combined > 100 && combined >= o.otherMaxHours;
    tests.push({
      id: 3, name: 'More than 100 hours and not less than anyone else',
      pass: test3,
      note: combined > 100
        ? (combined >= o.otherMaxHours
          ? combined + ' h > 100 and ≥ the largest other participant (' + o.otherMaxHours + ' h). The usual STR path.'
          : combined + ' h > 100 but the largest other individual worked ' + o.otherMaxHours + ' h — more than you.')
        : combined + ' h is not more than 100.'
    });
    // Test 4 — significant participation activities aggregating > 500 hours
    var spaTotal = combined + o.otherSpaHours;
    var test4 = combined > 100 && spaTotal > 500;
    tests.push({
      id: 4, name: 'Significant participation activities total > 500 h',
      pass: test4,
      note: combined > 100
        ? 'This activity (' + combined + ' h) + other significant participation activities (' + o.otherSpaHours + ' h) = ' + spaTotal + ' h.'
        : 'Needs more than 100 h in this activity first.'
    });
    // Test 5 — 5 of prior 10 years
    tests.push({
      id: 5, name: 'Materially participated in 5 of the prior 10 years',
      pass: !!o.prior5of10,
      note: o.prior5of10 ? 'Checked by you — prior-year material participation carries the year.' : 'Not checked.'
    });
    // Test 6 — personal service activity, 3 prior years
    tests.push({
      id: 6, name: 'Personal service activity (3 prior years)',
      pass: !!o.personalService,
      note: o.personalService ? 'Checked by you.' : 'Rarely applies to rental real estate.'
    });
    // Test 7 — facts & circumstances, regular continuous substantial, >100 h, no paid manager / no one with more management hours
    var test7 = combined > 100 && combined >= o.otherMaxHours && !o.paidManager;
    tests.push({
      id: 7, name: 'Regular, continuous and substantial (facts & circumstances)',
      pass: test7,
      note: test7
        ? 'More than 100 h, no paid manager, and no individual worked more hours than you. Weakest test — rely on Tests 1, 3 or 5 when possible.'
        : (o.paidManager
          ? 'A paid property manager manages the activity, so your management time does not count under this test.'
          : (combined <= 100 ? 'You need more than 100 hours.' : 'Another individual worked more hours than you.'))
    });
    var passed = tests.filter(function (t) { return t.pass; });
    return {
      combinedHours: combined,
      youHours: o.youHours,
      spouseHours: o.spouseHours,
      otherMaxHours: o.otherMaxHours,
      tests: tests,
      passedIds: passed.map(function (t) { return t.id; }),
      met: passed.length > 0
    };
  }

  /* ------------------------------------------------ Depreciation (Year 1) */
  function depreciation(o) {
    var landValue = o.price * o.landPct / 100;
    var buildingBasis = o.price - landValue;
    var costSegBasis = buildingBasis * o.costSegPct / 100;
    var totalDep = 0;
    var bonusDep = 0;
    var costSegRegular = 0;
    if (o.bonus === '100') {
      bonusDep = costSegBasis; // 100% bonus on 5/7/15-year components, OBBBA §70301
    } else {
      costSegRegular = costSegBasis * 0.20; // illustrative 5-year 200% DB, half-year convention, Year 1
    }
    var remainingBasis = buildingBasis - costSegBasis;
    var midMonthFraction = (12 - o.monthPlaced + 0.5) / 12; // mid-month convention, Pub. 946
    var regularDep = remainingBasis / DEP_LIFE * midMonthFraction;
    totalDep = bonusDep + costSegRegular + regularDep;
    return {
      landValue: landValue,
      buildingBasis: buildingBasis,
      costSegBasis: costSegBasis,
      bonusDep: bonusDep,
      costSegRegular: costSegRegular,
      remainingBasis: remainingBasis,
      midMonthFraction: midMonthFraction,
      regularDep: regularDep,
      annualBuildingDep: remainingBasis / DEP_LIFE,
      totalDep: totalDep
    };
  }

  /* ------------------------------------------------ Main analysis */
  function analyze(raw) {
    var inp = finalize(raw);
    var c = CFG[inp.year];
    var sd = checkSevenDay(inp.avgStay);
    var pu = checkPersonalUse(inp.personalDays, inp.rentalDays);
    var mp = checkMaterialParticipation(inp);
    var dep = depreciation(inp);

    var netBeforeDep = inp.grossRent - inp.opex;
    var taxableIncome = netBeforeDep - dep.totalDep;     // negative = rental loss
    var loss = Math.max(0, -taxableIncome);

    var qualified = sd.pass && !pu.residence && mp.met;

    // How much of the loss can offset non-passive income this year?
    var allowedLoss = 0;
    var suspendedLoss = 0;
    var disallowedEBL = 0;
    var specialAllowance = 0;
    var basisLimited = false;
    var mode = '';

    if (pu.residence) {
      if (pu.minimalRental) {
        mode = 'minimal-rental';
        // §280A(g): income excluded, no rental deductions → nothing offsets W-2
        allowedLoss = 0;
      } else {
        mode = 'residence';
        // §280A(c)(5): deductions limited to rental income → no loss allowed
        allowedLoss = 0;
        suspendedLoss = loss; // excess expenses (not depreciation) carry over, simplified as suspended
      }
    } else if (sd.pass && mp.met) {
      mode = 'nonpassive';
      // §461(l): aggregate net business loss capped at the threshold (wages are not business income)
      var agg = inp.otherBiz - loss; // negative → aggregate business loss
      var excess = Math.max(0, -agg - c.ebl[inp.status]);
      disallowedEBL = excess;
      allowedLoss = loss - excess;
      // Tax basis cannot go below zero
      if (allowedLoss > inp.price) {
        basisLimited = true;
        allowedLoss = inp.price;
        disallowedEBL = Math.max(disallowedEBL, loss - allowedLoss);
      }
    } else if (!sd.pass) {
      mode = 'passive-rental';
      // Rental activity → passive per se. §469(i) active-participation allowance up to $25,000,
      // phased out 50% of MAGI over $100,000 (gone at $150,000).
      var magi = inp.wages + inp.otherBiz;
      specialAllowance = Math.max(0, 25000 - 0.5 * Math.max(0, magi - 100000));
      allowedLoss = Math.min(loss, specialAllowance);
      suspendedLoss = loss - allowedLoss;
    } else {
      mode = 'passive-nonrental';
      // 7-day rule passed but no material participation → passive trade or business
      allowedLoss = 0;
      suspendedLoss = loss;
    }

    // Federal income tax before vs. after the allowed STR loss
    var std = c.std[inp.status];
    var baseTaxable = Math.max(0, inp.wages + inp.otherBiz - std);
    var taxBefore = bracketTax(inp.year, inp.status, baseTaxable);
    var newTaxable = Math.max(0, inp.wages + inp.otherBiz - allowedLoss - std);
    var taxAfter = bracketTax(inp.year, inp.status, newTaxable);
    var savings = taxBefore - taxAfter;

    /* A year whose rental is profitable is taxed too — the loss side and the
       profit side of the same activity must use the same bracket table. */
    var profit = Math.max(0, taxableIncome);
    var profitTax = 0;
    if (profit > 0 && mode === 'nonpassive') {
      profitTax = bracketTax(inp.year, inp.status, Math.max(0, inp.wages + inp.otherBiz + profit - std)) - taxBefore;
    }

    // Excluded §280A(g) income case: rental result is ignored for tax
    if (mode === 'minimal-rental') {
      taxAfter = taxBefore;
      savings = 0;
    }

    var effRate = loss > 0 ? savings / loss : 0;

    // "What-if" figures
    var hoursToTest1 = mp.combinedHours > 500 ? 0 : Math.max(0, Math.ceil(501 - mp.combinedHours));
    var hoursToTest3 = mp.combinedHours > 100
      ? (mp.combinedHours >= mp.otherMaxHours ? 0 : Math.max(0, Math.ceil(mp.otherMaxHours - mp.combinedHours)))
      : Math.max(0, Math.ceil(Math.max(101 - mp.combinedHours, mp.otherMaxHours - mp.combinedHours)));
    var maxPersonalDays = Math.floor(pu.threshold); // > threshold becomes a residence
    var depNoBonus = dep.buildingBasis * (1 - inp.costSegPct / 100) / DEP_LIFE * dep.midMonthFraction + dep.costSegBasis * 0.20;
    var taxableNoBonus = netBeforeDep - depNoBonus;
    var lossNoBonus = Math.max(0, -taxableNoBonus);

    return {
      inp: inp,
      cfg: c,
      sevenDay: sd,
      personalUse: pu,
      materialParticipation: mp,
      depreciation: dep,
      qualified: qualified,
      mode: mode,
      pnl: {
        grossRent: inp.grossRent,
        opex: inp.opex,
        netBeforeDep: netBeforeDep,
        depreciation: dep.totalDep,
        taxableIncome: taxableIncome,
        loss: loss
      },
      ebl: {
        threshold: c.ebl[inp.status],
        disallowed: disallowedEBL,
        applied: mode === 'nonpassive'
      },
      allowedLoss: allowedLoss,
      suspendedLoss: suspendedLoss,
      disallowedEBL: disallowedEBL,
      specialAllowance: specialAllowance,
      basisLimited: basisLimited,
      tax: {
        std: std,
        baseTaxable: baseTaxable,
        taxBefore: taxBefore,
        newTaxable: newTaxable,
        taxAfter: taxAfter,
        savings: savings,
        profitTax: profitTax,
        effRate: effRate,
        marginalBefore: marginalRate(inp.year, inp.status, baseTaxable),
        marginalAfter: marginalRate(inp.year, inp.status, newTaxable)
      },
      /* §461(l) disallowance is not lost: it becomes an NOL carryforward, and
         §172 limits an NOL deduction to 80% of taxable income in the later year. */
      nol: {
        amount: disallowedEBL,
        nextYearIncomeCap: 0.8 * baseTaxable,
        usableNextYear: Math.min(disallowedEBL, 0.8 * baseTaxable),
        carriedFurther: Math.max(0, disallowedEBL - Math.min(disallowedEBL, 0.8 * baseTaxable))
      },
      /* California (and the other non-conforming states) do not follow §168(k):
         the cost-seg components are depreciated on their own MACRS lives without
         the first-year bonus. The proxy here is the same as electing out of bonus. */
      stateView: {
        caBonusConforms: false,
        caDep: depNoBonus,
        caLoss: lossNoBonus,
        extraFederalLoss: Math.max(0, loss - lossNoBonus),
        note: 'California reads the IRC as of January 1, 2025 and R&TC §17250 provides that §168(k) “shall not apply” (FTB, Summary of Federal Income Tax Changes, P.L. 119-21 §70301: no conformity). The same cost-seg components are still 5/7/15-year property on the California return, just without the first-year bonus.'
      },
      recapture: {
        section1245: dep.bonusDep + dep.costSegRegular,
        section1250: dep.regularDep,
        rate1250: 0.25,
        note: 'On a sale, the bonus and cost-seg depreciation comes back first as ordinary §1245 recapture, and the building depreciation as unrecaptured §1250 gain taxed at up to 25%. The write-off moves depreciation forward; it does not delete it.'
      },
      participation: {
        combined: mp.combinedHours,
        largestOther: inp.otherMaxHours,
        atLeastAsMuchAsAnyone: mp.combinedHours >= inp.otherMaxHours,
        marginHours: mp.combinedHours - inp.otherMaxHours
      },
      whatIf: {
        hoursToTest1: hoursToTest1,
        hoursToTest3: hoursToTest3,
        maxPersonalDays: maxPersonalDays,
        depNoBonus: depNoBonus,
        lossNoBonus: lossNoBonus
      }
    };
  }

  return {
    CFG: CFG,
    FILING_LABEL: FILING_LABEL,
    DEP_LIFE: DEP_LIFE,
    defaults: defaults,
    finalize: finalize,
    bracketTax: bracketTax,
    marginalRate: marginalRate,
    checkSevenDay: checkSevenDay,
    checkPersonalUse: checkPersonalUse,
    checkMaterialParticipation: checkMaterialParticipation,
    depreciation: depreciation,
    analyze: analyze
  };
});
