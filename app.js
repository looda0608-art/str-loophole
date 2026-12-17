/* US Short-Term Rental Tax Loophole Checker — UI layer */
(function () {
  'use strict';
  var E = window.STREngine;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  function fmt(n) {
    var neg = n < 0;
    var s = Math.round(Math.abs(n)).toLocaleString('en-US');
    return (neg ? '−$' : '$') + s;
  }
  function fmtSigned(n) {
    if (Math.abs(n) < 0.5) return '$0';
    return (n > 0 ? '+$' : '−$') + Math.round(Math.abs(n)).toLocaleString('en-US');
  }
  function pct(r) { return (Math.round(r * 1000) / 10) + '%'; }
  function num2(n) { return (Math.round(n * 100) / 100).toLocaleString('en-US'); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function num(id) { var v = Number($(id).value); return isFinite(v) ? v : 0; }
  function chk(id) { return !!$(id).checked; }

  /* ----------------------------------------------------------- input */
  function readInput() {
    return {
      year: Number($('#year').value),
      status: $('#status').value,
      wages: num('#wages'),
      otherBiz: num('#otherBiz'),
      price: num('#price'),
      landPct: num('#landPct'),
      costSegPct: num('#costSegPct'),
      bonus: $('#bonus').value,
      monthPlaced: num('#monthPlaced'),
      grossRent: num('#grossRent'),
      opex: num('#opex'),
      avgStay: num('#avgStay'),
      rentalDays: num('#rentalDays'),
      personalDays: num('#personalDays'),
      youHours: num('#youHours'),
      spouseHours: num('#spouseHours'),
      otherMaxHours: num('#otherMaxHours'),
      paidManager: chk('#paidManager'),
      otherSpaHours: num('#otherSpaHours'),
      prior5of10: chk('#prior5of10'),
      personalService: chk('#personalService')
    };
  }

  function applyInput(o) {
    $('#year').value = o.year;
    $('#status').value = o.status;
    $('#wages').value = o.wages;
    $('#otherBiz').value = o.otherBiz;
    $('#price').value = o.price;
    $('#landPct').value = o.landPct;
    $('#costSegPct').value = o.costSegPct;
    $('#bonus').value = o.bonus;
    $('#monthPlaced').value = o.monthPlaced;
    $('#grossRent').value = o.grossRent;
    $('#opex').value = o.opex;
    $('#avgStay').value = o.avgStay;
    $('#rentalDays').value = o.rentalDays;
    $('#personalDays').value = o.personalDays;
    $('#youHours').value = o.youHours;
    $('#spouseHours').value = o.spouseHours;
    $('#otherMaxHours').value = o.otherMaxHours;
    $('#paidManager').checked = !!o.paidManager;
    $('#otherSpaHours').value = o.otherSpaHours;
    $('#prior5of10').checked = !!o.prior5of10;
    $('#personalService').checked = !!o.personalService;
  }

  function toQuery(o) {
    var p = new URLSearchParams();
    p.set('y', o.year); p.set('st', o.status); p.set('w', o.wages); p.set('ob', o.otherBiz);
    p.set('p', o.price); p.set('land', o.landPct); p.set('cs', o.costSegPct); p.set('b', o.bonus); p.set('m', o.monthPlaced);
    p.set('gr', o.grossRent); p.set('op', o.opex);
    p.set('avg', o.avgStay); p.set('rd', o.rentalDays); p.set('pd', o.personalDays);
    p.set('yh', o.youHours); p.set('sh', o.spouseHours); p.set('om', o.otherMaxHours);
    p.set('pm', o.paidManager ? '1' : '0'); p.set('spa', o.otherSpaHours);
    p.set('p5', o.prior5of10 ? '1' : '0'); p.set('ps', o.personalService ? '1' : '0');
    return p.toString();
  }

  function fromQuery() {
    var q = new URLSearchParams(location.search);
    var o = E.defaults();
    if (!q.get('st')) return o;
    function n(k, d) { var v = q.get(k); return v === null || v === '' ? d : Number(v); }
    o.year = n('y', o.year); o.status = q.get('st');
    o.wages = n('w', o.wages); o.otherBiz = n('ob', o.otherBiz);
    o.price = n('p', o.price); o.landPct = n('land', o.landPct); o.costSegPct = n('cs', o.costSegPct);
    o.bonus = q.get('b') || o.bonus; o.monthPlaced = n('m', o.monthPlaced);
    o.grossRent = n('gr', o.grossRent); o.opex = n('op', o.opex);
    o.avgStay = n('avg', o.avgStay); o.rentalDays = n('rd', o.rentalDays); o.personalDays = n('pd', o.personalDays);
    o.youHours = n('yh', o.youHours); o.spouseHours = n('sh', o.spouseHours); o.otherMaxHours = n('om', o.otherMaxHours);
    o.paidManager = q.get('pm') === '1'; o.otherSpaHours = n('spa', o.otherSpaHours);
    o.prior5of10 = q.get('p5') === '1'; o.personalService = q.get('ps') === '1';
    return o;
  }

  function syncUrl(o) {
    try { history.replaceState(null, '', location.pathname + '?' + toQuery(o)); } catch (e) { /* ignore */ }
  }

  /* ----------------------------------------------------------- render */
  function pill(ok, yes, no) {
    return '<span class="pill ' + (ok ? 'ok' : 'bad') + '">' + (ok ? '✓ ' + yes : '✗ ' + no) + '</span>';
  }

  function render(r, inp) {
    var v = $('#verdict');
    v.classList.remove('bad', 'warn');
    var big, sub;

    if (r.qualified && r.pnl.loss > 0) {
      if (r.allowedLoss > 0) {
        big = 'STR loophole qualified — ' + fmt(r.allowedLoss) + ' loss offsets W-2 income, saving ' + fmt(r.tax.savings) + ' federal tax';
        sub = 'Year-1 rental loss ' + fmt(r.pnl.loss) + ' · fully non-passive · ' + fmt(r.depreciation.totalDep) +
          ' depreciation (' + fmt(r.depreciation.bonusDep) + ' bonus from cost segregation) · ' + inp.year + ' ' + E.FILING_LABEL[inp.status];
        if (r.disallowedEBL > 0) {
          v.classList.add('warn');
          sub += ' · §461(l) caps this year at ' + fmt(r.ebl.threshold) + ' — ' + fmt(r.disallowedEBL) + ' carries forward as an NOL.';
        }
      } else {
        big = 'STR loophole qualified — but your §461(l) excess-business-loss cap blocks the offset';
        sub = 'Year-1 loss ' + fmt(r.pnl.loss) + ' exceeds the ' + inp.year + ' §461(l) threshold of ' + fmt(r.ebl.threshold) +
          ' for ' + E.FILING_LABEL[inp.status] + '. ' + fmt(r.disallowedEBL) + ' carries forward as an NOL.';
        v.classList.add('warn');
      }
    } else if (r.qualified && r.pnl.loss <= 0) {
      big = 'STR loophole qualified — but this property shows ' + fmt(r.pnl.taxableIncome) + ' of taxable rental income';
      sub = 'All three gates are met, but with this rent, expenses and depreciation there is no Year-1 loss to offset W-2 pay. ' +
        'The rental profit of ' + fmt(r.pnl.taxableIncome) + ' is added to your other income and costs ' + fmt(r.tax.profitTax) +
        ' of federal income tax at your marginal bracket ' + pct(r.tax.marginalBefore) + ' (state, NIIT and SE tax not modeled).';
      v.classList.add('warn');
    } else {
      v.classList.add('bad');
      var blockers = [];
      if (!r.sevenDay.pass) blockers.push('average stay ' + num2(inp.avgStay) + ' days fails the 7-day rule');
      if (r.personalUse.residence) blockers.push('personal use makes it your residence');
      if (!r.materialParticipation.met && r.sevenDay.pass) blockers.push('you do not materially participate');
      big = 'Not qualified — ' + blockers.join(' and ');
      if (r.mode === 'minimal-rental') {
        sub = '§280A(g) 14-day rule applies: rental income is excluded and no rental deductions are allowed.';
      } else if (r.mode === 'passive-rental') {
        sub = 'The loss stays passive (suspended). ' + (r.allowedLoss > 0
          ? 'Only ' + fmt(r.allowedLoss) + ' of the ' + fmt(r.pnl.loss) + ' loss is deductible this year via the §469(i) $25,000 active-participation allowance (phased out above $100k–$150k MAGI).'
          : 'At ' + fmt(inp.wages + inp.otherBiz) + ' of MAGI the $25,000 active-participation allowance is fully phased out, so $0 offsets W-2 pay this year.') +
          ' You need real estate professional status, or an average stay of 7 days or less.';
      } else if (r.mode === 'residence') {
        sub = 'With ' + inp.personalDays + ' personal-use days (limit ' + num2(r.personalUse.threshold) + '), §280A caps rental deductions at rental income — the ' + fmt(r.pnl.loss) + ' loss cannot offset W-2 pay.';
      } else {
        sub = 'The 7-day rule is met, but none of the seven material-participation tests is satisfied. The ' + fmt(r.pnl.loss) +
          ' loss is suspended as a passive loss.';
      }
    }
    $('#verdictBig').textContent = big;
    $('#verdictSub').textContent = sub;

    /* one-line answer for the mobile sticky bar */
    var sv = $('#stickyText');
    if (sv) {
      if (r.qualified && r.pnl.loss > 0) {
        sv.textContent = 'Qualified — ' + fmt(r.allowedLoss) + ' loss offsets W-2, ' + fmt(r.tax.savings) + ' federal tax saved';
      } else if (r.qualified) {
        sv.textContent = 'Qualified — no Year-1 loss; ' + fmt(r.pnl.taxableIncome) + ' rental income costs ' + fmt(r.tax.profitTax);
      } else {
        var why = !r.sevenDay.pass ? 'stay ' + num2(inp.avgStay) + 'd > 7'
          : r.personalUse.residence ? 'personal use ' + inp.personalDays + 'd > ' + num2(r.personalUse.threshold)
            : 'no material participation (' + r.materialParticipation.combinedHours + 'h)';
        sv.textContent = 'Not qualified — ' + why + ' · ' + fmt(r.pnl.loss) + ' loss suspended';
      }
    }
    var th = $('#thresholdHint');
    if (th) th.textContent = Math.round(r.personalUse.threshold * 10) / 10;

    // stats
    var lossCls = r.allowedLoss > 0 ? 'pos' : '';
    $('#statGrid').innerHTML = [
      { k: 'Year-1 depreciation', v: fmt(r.depreciation.totalDep), s: fmt(r.depreciation.bonusDep) + ' bonus + ' + fmt(r.depreciation.regularDep) + ' building', c: '' },
      { k: 'Year-1 rental result', v: (r.pnl.taxableIncome < 0 ? '−' : '') + fmt(Math.abs(r.pnl.taxableIncome)), s: (r.pnl.taxableIncome < 0 ? 'Rental loss' : 'Taxable rental income') + ' · net before depreciation ' + fmt(r.pnl.netBeforeDep), c: r.pnl.taxableIncome < 0 ? 'pos' : '' },
      { k: 'Loss allowed vs. W-2', v: fmt(r.allowedLoss), s: r.suspendedLoss > 0 ? fmt(r.suspendedLoss) + ' suspended (passive)' : (r.disallowedEBL > 0 ? fmt(r.disallowedEBL) + ' carried forward (§461(l))' : 'Non-passive · §461(l) threshold ' + fmt(r.ebl.threshold)), c: lossCls },
      { k: 'Federal tax saved', v: fmt(r.tax.savings), s: r.pnl.loss > 0 ? 'Effective ' + pct(r.tax.effRate) + ' of the loss · marginal ' + pct(r.tax.marginalBefore) + ' → ' + pct(r.tax.marginalAfter) : '—', c: r.tax.savings > 0 ? 'pos' : '' }
    ].map(function (t) {
      return '<div class="stat ' + t.c + '"><div class="k">' + t.k + '</div><div class="v">' + t.v + '</div><div class="s">' + t.s + '</div></div>';
    }).join('');

    // gates
    var gates = [
      {
        n: '1', title: '7-day rule', ok: r.sevenDay.pass,
        big: num2(inp.avgStay) + ' days avg stay',
        detail: r.sevenDay.note,
        ref: 'Treas. Reg. §1.469-1T(e)(3)(ii)(A)'
      },
      {
        n: '2', title: 'Personal use (§280A)', ok: !r.personalUse.residence,
        big: inp.personalDays + ' personal days · limit ' + num2(r.personalUse.threshold),
        detail: r.personalUse.note,
        ref: 'IRC §280A(d)(1)'
      },
      {
        n: '3', title: 'Material participation', ok: r.materialParticipation.met,
        big: r.materialParticipation.combinedHours + ' combined hours' + (r.materialParticipation.passedIds.length ? ' · Test ' + r.materialParticipation.passedIds.join(', ') : ' · none of 7 tests'),
        detail: r.materialParticipation.met
          ? 'Passed Temp. Reg. §1.469-5T(a) test(s) ' + r.materialParticipation.passedIds.join(', ') + '. Your hours + spouse hours (IRC §469(h)(5)) = ' +
            r.materialParticipation.youHours + ' + ' + r.materialParticipation.spouseHours + ' = ' + r.materialParticipation.combinedHours +
            ' h vs. largest other individual ' + r.materialParticipation.otherMaxHours + ' h.'
          : 'None of the seven tests in Temp. Reg. §1.469-5T(a) is met with ' + r.materialParticipation.combinedHours +
            ' combined hours and ' + r.materialParticipation.otherMaxHours + ' h for the largest other individual.',
        ref: 'Temp. Reg. §1.469-5T(a) · §469(h)(5)'
      }
    ];
    $('#gateGrid').innerHTML = gates.map(function (g) {
      return '<div class="gate ' + (g.ok ? 'ok' : 'bad') + '">' +
        '<div class="gate-top"><span class="gate-n">' + g.n + '</span><span class="gate-t">' + g.title + '</span>' + pill(g.ok, 'PASS', 'FAIL') + '</div>' +
        '<div class="gate-big">' + esc(g.big) + '</div>' +
        '<div class="gate-d">' + esc(g.detail) + '</div>' +
        '<div class="gate-ref">' + g.ref + '</div></div>';
    }).join('');

    // 7 tests table
    $('#testBody').innerHTML = r.materialParticipation.tests.map(function (t) {
      return '<tr class="' + (t.pass ? 'win' : '') + '"><td>Test ' + t.id + ' · ' + esc(t.name) + '</td><td>' +
        (t.pass ? '<span class="pill ok">✓ PASS</span>' : '<span class="pill bad">✗ fail</span>') + '</td><td class="note">' + esc(t.note) + '</td></tr>';
    }).join('');

    // detail table
    var d = '';
    function row(label, val, cls) {
      d += '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td>' + label + '</td><td>' + val + '</td></tr>';
    }
    row('Gross short-term rental revenue', fmt(r.pnl.grossRent));
    row('Operating expenses (before depreciation)', '−' + fmt(r.pnl.opex));
    row('Net before depreciation', fmt(r.pnl.netBeforeDep), 'sub-row');
    row('Cost-segregated basis (5/7/15-year property)', fmt(r.depreciation.costSegBasis), 'sub-row');
    row('100% bonus depreciation — ' + (inp.bonus === '100' ? 'OBBBA §70301 / §168(k)' : 'elected out → 5-yr MACRS'), '−' + fmt(r.depreciation.bonusDep + r.depreciation.costSegRegular), 'hl');
    row('Building basis × (1 − cost seg %) ÷ 27.5 × mid-month ' + (Math.round(r.depreciation.midMonthFraction * 1000) / 1000), '−' + fmt(r.depreciation.regularDep), 'sub-row');
    row('Total Year-1 depreciation', '−' + fmt(r.depreciation.totalDep), 'hl');
    row('Taxable rental income (loss)', (r.pnl.taxableIncome < 0 ? '−' : '') + fmt(Math.abs(r.pnl.taxableIncome)), 'hl');
    row('§461(l) excess business loss threshold (' + inp.year + ', ' + E.FILING_LABEL[inp.status] + ')', fmt(r.ebl.threshold), 'sub-row');
    row('Excess business loss disallowed → NOL carryforward', fmt(r.disallowedEBL), r.disallowedEBL > 0 ? 'hl' : 'sub-row');
    row('NOL usable in the next year — 80% of taxable income (' + fmt(r.nol.nextYearIncomeCap) + ' at this income)', fmt(r.nol.usableNextYear), r.disallowedEBL > 0 ? 'sub-row' : 'sub-row');
    row('Loss allowed to offset W-2 / other income this year', fmt(r.allowedLoss), 'win');
    row('Suspended passive loss (Form 8582 carryforward)', fmt(r.suspendedLoss), r.suspendedLoss > 0 ? 'sub-row' : 'sub-row');
    row('W-2 wages + other business income', fmt(inp.wages + inp.otherBiz), 'sub-row');
    row('Standard deduction', fmt(r.tax.std), 'sub-row');
    row('Taxable income before STR loss', fmt(r.tax.baseTaxable));
    row('Taxable income after STR loss', fmt(r.tax.newTaxable));
    row('Federal income tax before', fmt(r.tax.taxBefore));
    row('Federal income tax after', fmt(r.tax.taxAfter), 'hl');
    row('Federal tax saved this year', fmt(r.tax.savings), 'win');
    row('Federal tax on a profitable rental year (same bracket table)', fmt(r.tax.profitTax), r.tax.profitTax > 0 ? 'hl' : 'sub-row');
    row('California proxy — Year-1 depreciation without the §168(k) bonus', fmt(r.stateView.caDep), 'sub-row');
    row('California proxy — Year-1 rental loss', fmt(r.stateView.caLoss), 'sub-row');
    row('Recapture on sale — §1245 ordinary (§168(k) + cost seg)', fmt(r.recapture.section1245), 'sub-row');
    row('Recapture on sale — unrecaptured §1250 gain (25% max)', fmt(r.recapture.section1250), 'sub-row');
    $('#detailBody').innerHTML = d;

    /* state conformity + exit-tax card */
    if ($('#stateBody')) {
      $('#stateBody').innerHTML = [
        ['Federal Year-1 depreciation (100% bonus on the cost-seg basis)', fmt(r.depreciation.totalDep)],
        ['California Year-1 depreciation (same lives, no bonus)', fmt(r.stateView.caDep)],
        ['Federal Year-1 loss / California Year-1 loss', fmt(r.pnl.loss) + ' / ' + fmt(r.stateView.caLoss)],
        ['California addition in the bonus year (difference)', fmt(r.stateView.extraFederalLoss)],
        ['§1245 recapture if sold at a gain (ordinary rates)', fmt(r.recapture.section1245)],
        ['Unrecaptured §1250 gain (up to 25%)', fmt(r.recapture.section1250)]
      ].map(function (row) {
        return '<tr><td>' + row[0] + '</td><td>' + row[1] + '</td></tr>';
      }).join('');
      $('#stateNote').textContent = r.stateView.note + ' Sale year: ' + r.recapture.note;
    }

    // why cards
    var cards = [];
    cards.push({
      t: 'All three gates, not just the 7-day rule',
      d: 'The average stay of ' + num2(inp.avgStay) + ' days decides whether the unit is a “rental activity” at all (Reg. §1.469-1T(e)(3)(ii)(A): 7 days or less). ' +
        'Getting past that gate only makes it an ordinary trade or business — it is still passive unless you materially participate under one of the seven tests, ' +
        'and §280A takes the loss away entirely if personal use exceeds the greater of 14 days or 10% of rented days.'
    });
    cards.push({
      t: r.materialParticipation.met
        ? 'Material participation: already met' + (r.whatIf.hoursToTest1 > 0 ? ' — ' + r.whatIf.hoursToTest1 + ' h short of Test 1' : '')
        : 'The cheapest fix: ' + r.whatIf.hoursToTest3 + ' more hours for Test 3, or ' + r.whatIf.hoursToTest1 + ' more for Test 1',
      d: 'Test 3 needs more than 100 hours and at least as much as any other individual (cleaner, co-host, manager). You have ' +
        r.materialParticipation.combinedHours + ' h (incl. spouse) vs. ' + r.materialParticipation.otherMaxHours + ' h. ' +
        (r.materialParticipation.met
          ? 'You already pass Test ' + r.materialParticipation.passedIds.join(', ') + '. ' + (r.whatIf.hoursToTest1 > 0
            ? 'Another ' + r.whatIf.hoursToTest1 + ' h would also clear the 500-hour Test 1, which is the easiest to document.'
            : 'You are also past 500 hours, the easiest test to document.')
          : 'You need ' + r.whatIf.hoursToTest3 + ' more hours to pass Test 3, or ' + r.whatIf.hoursToTest1 +
            ' more to just pass the 500-hour Test 1. Keep a contemporaneous log.')
    });
    cards.push({
      t: 'Personal-use headroom: ' + Math.max(0, r.whatIf.maxPersonalDays - inp.personalDays) + ' days',
      d: 'You can stay at the property up to ' + r.whatIf.maxPersonalDays + ' days this year (greater of 14 or 10% of ' + inp.rentalDays +
        ' rented days) and still keep the loss. One more day over that line makes it a residence and ' +
        (r.pnl.loss > 0 ? 'the ' + fmt(r.pnl.loss) + ' loss' : 'any rental loss') + ' becomes unusable this year.'
    });
    cards.push({
      t: 'What 100% bonus depreciation adds',
      d: 'Cost segregation moves ' + inp.costSegPct + '% of the ' + fmt(r.depreciation.buildingBasis) + ' building basis (' + fmt(r.depreciation.costSegBasis) +
        ') to 5/7/15-year property, deductible in full in Year 1 at 100% bonus (property acquired after Jan 19, 2025). Without it, Year-1 depreciation would be only ' +
        fmt(r.whatIf.depNoBonus) + ' and the loss ' + fmt(r.whatIf.lossNoBonus) + ' — versus ' + fmt(r.pnl.loss) + ' now.'
    });
    cards.push({
      t: 'Gate 1 and Gate 2 are separate rules, not one test',
      d: 'The 7-day rule (Reg. §1.469-1T(e)(3)(ii)(A)) decides only whether the unit counts as a “rental activity” for §469. The §280A limit is a different question asked by a different statute: whether your own personal use makes the unit a residence, capping deductions at rental income. Passing one does not satisfy the other — a 4-day average stay still loses the whole deduction at personal-use day 21, and 200 rental days with no personal use still stays passive when nobody materially participates.'
    });
    cards.push({
      t: '“At least as much as any other individual” is the sharp edge',
      d: (r.participation.atLeastAsMuchAsAnyone
        ? 'Your ' + r.participation.combined + ' combined hours (spouse included) are at least the ' + r.participation.largestOther + ' h of the largest other individual, so Test 3’s second prong is met by ' + r.participation.marginHours + ' h. One cleaner or co-host hour above your total flips it. '
        : 'Your ' + r.participation.combined + ' combined hours are ' + Math.abs(r.participation.marginHours) + ' h short of the largest other individual (' + r.participation.largestOther + ' h), so Test 3 fails even though you are over 100 hours. Test 1 (>500 h) or Test 5 (5 of the prior 10 years) is then the only realistic route.') +
        ' The regulation says “not less than”, so a tie passes; the hours of cleaners, co-hosts and managers all count as someone else’s participation, and keeping a contemporaneous log is what proves the split.'
    });
    $('#why').innerHTML = cards.slice(0, 6).map(function (c) {
      return '<div class="whycard"><div class="t">' + esc(c.t) + '</div><div class="d">' + esc(c.d) + '</div></div>';
    }).join('');

    // callout
    var msg;
    if (r.qualified && r.allowedLoss > 0) {
      msg = '<strong>Bottom line:</strong> every $1 of allowed rental loss saves about ' + (Math.round(r.tax.effRate * 1000) / 10) + '¢ at your marginal bracket (' +
        pct(r.tax.marginalBefore) + ' → ' + pct(r.tax.marginalAfter) + '). Your ' + fmt(r.allowedLoss) + ' non-passive loss cuts ' + inp.year +
        ' federal income tax by <strong>' + fmt(r.tax.savings) + '</strong>. State tax, NIIT and SE tax are not included.';
    } else if (r.personalUse.residence) {
      msg = '<strong>Fix first:</strong> cut personal-use days to ' + r.whatIf.maxPersonalDays + ' or fewer (you are at ' + inp.personalDays + '). ' +
        'Personal use above the §280A limit is the one gate that caps deductions even when the rental is short-term.';
    } else if (!r.sevenDay.pass) {
      msg = '<strong>Fix first:</strong> lower the average stay to 7 days or less (you are at ' + num2(inp.avgStay) + '). Raise the number of short bookings, ' +
        'or cut long winter stays. Only then do the material-participation tests matter.';
    } else {
      msg = '<strong>Fix first:</strong> log ' + r.whatIf.hoursToTest3 + ' more owner hours to clear Test 3 (' + (Math.round(r.materialParticipation.combinedHours) + r.whatIf.hoursToTest3) +
        ' h vs. ' + r.materialParticipation.otherMaxHours + ' h). If a paid manager outworks you, Test 3 fails — self-manage the guest turnover.';
    }
    $('#callout').innerHTML = msg;
  }

  /* ----------------------------------------------------------- outputs */
  function summaryText(r, inp) {
    var L = [];
    L.push('US Short-Term Rental Tax Loophole Checker (' + inp.year + ')');
    L.push('Filing: ' + E.FILING_LABEL[inp.status] + ' · W-2 ' + fmt(inp.wages) + ' · Property ' + fmt(inp.price) + ' (land ' + inp.landPct + '%, cost seg ' + inp.costSegPct + '%)');
    L.push('— Gate 1 · 7-day rule: ' + num2(inp.avgStay) + ' days avg stay → ' + (r.sevenDay.pass ? 'PASS' : 'FAIL'));
    L.push('— Gate 2 · Personal use: ' + inp.personalDays + ' days vs limit ' + num2(r.personalUse.threshold) + ' → ' + (r.personalUse.pass ? 'PASS' : 'FAIL'));
    L.push('— Gate 3 · Material participation: ' + r.materialParticipation.combinedHours + ' combined hours (incl. spouse) vs other max ' +
      r.materialParticipation.otherMaxHours + ' → ' + (r.materialParticipation.met ? 'PASS (Test ' + r.materialParticipation.passedIds.join(', ') + ')' : 'FAIL'));
    L.push('Year-1 depreciation: ' + fmt(r.depreciation.totalDep) + ' (bonus ' + fmt(r.depreciation.bonusDep) + ' + building ' + fmt(r.depreciation.regularDep) + ')');
    L.push('Year-1 rental ' + (r.pnl.taxableIncome < 0 ? 'loss' : 'income') + ': ' + fmt(Math.abs(r.pnl.taxableIncome)));
    L.push('Loss allowed vs. W-2: ' + fmt(r.allowedLoss) + ' · suspended ' + fmt(r.suspendedLoss) + ' · §461(l) carryforward ' + fmt(r.disallowedEBL));
    if (r.disallowedEBL > 0) {
      L.push('§461(l) NOL carryforward ' + fmt(r.nol.amount) + ' · usable next year up to 80% of taxable income (' + fmt(r.nol.usableNextYear) + ' at this income)');
    }
    if (r.pnl.taxableIncome > 0 && r.tax.profitTax > 0) {
      L.push('Federal tax on the profitable rental year: ' + fmt(r.tax.profitTax));
    }
    L.push('California proxy (no §168(k) bonus, R&TC §17250): Year-1 depreciation ' + fmt(r.stateView.caDep) + ' · loss ' + fmt(r.stateView.caLoss));
    L.push('Recapture on sale: §1245 ' + fmt(r.recapture.section1245) + ' at ordinary rates · unrecaptured §1250 ' + fmt(r.recapture.section1250) + ' at up to 25%');
    L.push('Federal tax saved: ' + fmt(r.tax.savings) + ' (' + pct(r.tax.effRate) + ' of the loss · marginal ' + pct(r.tax.marginalBefore) + ' → ' + pct(r.tax.marginalAfter) + ')');
    L.push('⇒ ' + (r.qualified ? 'STR LOOPHOLE QUALIFIED' : 'NOT QUALIFIED'));
    L.push('Estimate only, not tax advice · ' + location.origin + '/str-loophole/');
    return L.join('\n');
  }

  function copyText(text, msgEl, label) {
    function done() { if (msgEl) { msgEl.textContent = label || 'Copied!'; setTimeout(function () { msgEl.textContent = ''; }, 2200); } }
    function fallback() {
      var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { /* ignore */ }
      document.body.removeChild(ta);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(fallback);
    } else fallback();
  }

  /* ----------------------------------------------------------- canvas card */
  function fitText(ctx, text, maxWidth, size, weight) {
    var s = size;
    while (s > 12 && ctx.measureText(text).width > maxWidth) { s -= 1; ctx.font = (weight || 700) + ' ' + s + 'px Arial, sans-serif'; }
    return s;
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y + r, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function drawCard(r, inp) {
    var cv = document.createElement('canvas'); cv.width = 1200; cv.height = 675;
    var ctx = cv.getContext('2d');
    var g = ctx.createLinearGradient(0, 0, 1200, 675); g.addColorStop(0, '#071322'); g.addColorStop(1, '#0c2233');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 1200, 675);
    ctx.fillStyle = '#4fd1c5'; ctx.font = '700 22px Arial, sans-serif';
    ctx.fillText('US SHORT-TERM RENTAL LOOPHOLE CHECKER · ' + inp.year, 56, 64);
    ctx.fillStyle = '#e7eef8'; ctx.font = '800 44px Arial, sans-serif';
    var title = r.qualified
      ? (r.allowedLoss > 0 ? 'Qualified — ' + fmt(r.allowedLoss) + ' loss offsets W-2, saves ' + fmt(r.tax.savings) : 'Qualified — but §461(l) caps the offset')
      : 'Not qualified — ' + (!r.sevenDay.pass ? 'fails the 7-day rule' : (r.personalUse.residence ? 'personal-use residence' : 'no material participation'));
    fitText(ctx, title, 1088, 44, 800); ctx.fillText(title, 56, 122);

    // gate pills
    var gates = [['7-day rule ' + num2(inp.avgStay) + 'd', r.sevenDay.pass], ['Personal use ' + inp.personalDays + 'd', !r.personalUse.residence], ['Material participation ' + r.materialParticipation.combinedHours + 'h', r.materialParticipation.met]];
    var gx = 56;
    gates.forEach(function (gt) {
      var txt = (gt[1] ? '✓ ' : '✗ ') + gt[0];
      ctx.font = '700 19px Arial, sans-serif';
      var w = ctx.measureText(txt).width + 34;
      roundRect(ctx, gx, 158, w, 42, 21); ctx.fillStyle = gt[1] ? 'rgba(52,211,153,.14)' : 'rgba(248,113,113,.14)'; ctx.fill();
      ctx.strokeStyle = gt[1] ? '#1f6f57' : '#7f3030'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = gt[1] ? '#34d399' : '#f87171'; ctx.fillText(txt, gx + 17, 186);
      gx += w + 14;
    });

    // panels
    function panel(x, k, v, sub, accent) {
      roundRect(ctx, x, 226, 348, 240, 22); ctx.fillStyle = '#0f1c2f'; ctx.fill();
      ctx.strokeStyle = '#22344f'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = accent; ctx.font = '700 19px Arial, sans-serif'; ctx.fillText(k, x + 26, 270);
      ctx.fillStyle = '#e7eef8'; ctx.font = '800 42px Arial, sans-serif'; ctx.fillText(v, x + 26, 340);
      ctx.fillStyle = '#93a4bd'; ctx.font = '400 17px Arial, sans-serif';
      wrapLines(ctx, sub, x + 26, 378, 296, 25);
    }
    function wrapLines(ctx, text, x, y, maxW, lh) {
      var words = text.split(' '), line = '', yy = y;
      for (var i = 0; i < words.length; i++) {
        var t = line ? line + ' ' + words[i] : words[i];
        if (ctx.measureText(t).width > maxW && line) { ctx.fillText(line, x, yy); line = words[i]; yy += lh; }
        else line = t;
      }
      if (line) ctx.fillText(line, x, yy);
    }
    panel(56, 'YEAR-1 DEPRECIATION', fmt(r.depreciation.totalDep), fmt(r.depreciation.bonusDep) + ' 100% bonus (cost seg) + ' + fmt(r.depreciation.regularDep) + ' 27.5-yr building', '#4fd1c5');
    panel(426, 'RENTAL LOSS', fmt(r.pnl.loss), 'Rent ' + fmt(r.pnl.grossRent) + ' − expenses ' + fmt(r.pnl.opex) + ' − depreciation ' + fmt(r.depreciation.totalDep), '#60a5fa');
    panel(796, 'FEDERAL TAX SAVED', fmt(r.tax.savings), 'Loss allowed ' + fmt(r.allowedLoss) + ' · §461(l) cap ' + fmt(r.ebl.threshold) + ' · marginal ' + pct(r.tax.marginalBefore) + '→' + pct(r.tax.marginalAfter), '#34d399');

    ctx.fillStyle = '#93a4bd'; ctx.font = '400 19px Arial, sans-serif';
    ctx.fillText(E.FILING_LABEL[inp.status] + ' · W-2 ' + fmt(inp.wages) + ' · Property ' + fmt(inp.price) + ' · land ' + inp.landPct + '% · cost seg ' + inp.costSegPct + '% · avg stay ' + num2(inp.avgStay) + ' days', 56, 514);
    ctx.fillText('Gate 1 Reg. §1.469-1T(e)(3)(ii)(A) · Gate 2 §280A(d)(1) 14-day/10% · Gate 3 Temp. Reg. §1.469-5T(a) 7 tests (spouse hours count, §469(h)(5))', 56, 546);
    ctx.fillStyle = '#93a4bd'; ctx.font = '400 18px Arial, sans-serif';
    ctx.fillText('Year-1 federal income tax estimate only — not tax advice. State tax, NIIT, SE tax and at-risk rules not modeled.', 56, 588);
    ctx.fillStyle = '#4fd1c5'; ctx.font = '700 19px Arial, sans-serif';
    ctx.fillText('loodatools.com/str-loophole/', 56, 640);
    return cv;
  }

  function downloadUrl(url, revoke, name) {
    var a = document.createElement('a'); a.href = url; a.download = name || 'str-loophole-result.png';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    if (revoke) setTimeout(function () { URL.revokeObjectURL(url); }, 3000);
    if (window.gtag) { try { window.gtag('event', 'card_download', { source: 'str_loophole' }); } catch (e) { /* ignore */ } }
  }

  /* ----------------------------------------------------------- main */
  var current = null;

  function recalc(sync) {
    var raw = readInput();
    var inp = E.finalize(raw);
    var r = E.analyze(inp);
    current = { r: r, inp: inp, raw: raw };
    render(r, inp);
    if (sync !== false) syncUrl(raw);
  }

  /* ----------------------------------------------------------- mobile sticky verdict */
  function initSticky() {
    var bar = $('#stickyVerdict'), target = $('#verdict'), btn = $('#stickyBtn');
    if (!bar || !target) return;
    document.body.classList.add('has-sticky');
    function update() {
      if (!window.matchMedia('(max-width:760px)').matches) { bar.hidden = true; return; }
      var box = target.getBoundingClientRect();
      var visible = box.top < window.innerHeight - 90 && box.bottom > 80;
      bar.hidden = visible;
    }
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
    if (btn) btn.addEventListener('click', function () {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  function init() {
    applyInput(fromQuery());
    recalc(false);
    initSticky();
    $$('#calculator input, #calculator select').forEach(function (el) {
      el.addEventListener('input', function () { recalc(); });
      el.addEventListener('change', function () { recalc(); });
    });
    $('#resetBtn').addEventListener('click', function () { applyInput(E.defaults()); recalc(); });
    $('#copyBtn').addEventListener('click', function () {
      if (current) copyText(summaryText(current.r, current.inp), $('#copyMsg'), 'Summary copied!');
    });
    $('#linkBtn').addEventListener('click', function () {
      var url = location.origin + location.pathname + '?' + toQuery(current.raw);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(function () { $('#copyMsg').textContent = 'Link copied!'; setTimeout(function () { $('#copyMsg').textContent = ''; }, 2200); })
          .catch(function () { prompt('Copy this link', url); });
      } else prompt('Copy this link', url);
    });
    $('#pngBtn').addEventListener('click', function () {
      if (!current) return;
      var cv = drawCard(current.r, current.inp);
      if (cv.toBlob) {
        cv.toBlob(function (blob) { if (blob) downloadUrl(URL.createObjectURL(blob), true); else downloadUrl(cv.toDataURL('image/png'), false); }, 'image/png');
      } else downloadUrl(cv.toDataURL('image/png'), false);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
