#!/usr/bin/env python3
"""Independent Python re-computation of the STR loophole engine.

Rebuilt from the statute/form lines rather than from engine.js: Rev. Proc.
2025-32 / 2026-35 brackets, §168(k) and the 27.5-year mid-month building,
Reg. §1.469-1T(e)(3)(ii)(A), §280A(d)(1)/(c)(5)/(g), Temp. Reg. §1.469-5T(a),
§461(l), §172, R&TC §17250 and §1245 / §1250.

    python3 tests/crosscheck.py
"""
import json
import os
import sys

import quickjs

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)

BRACKETS = {
    2026: {
        "MFJ": [(24800, .10), (100800, .12), (211400, .22), (403550, .24), (512450, .32), (768700, .35), (float("inf"), .37)],
        "Single": [(12400, .10), (50400, .12), (105700, .22), (201775, .24), (256225, .32), (640600, .35), (float("inf"), .37)],
    },
    2027: {
        "MFJ": [(25600, .10), (104050, .12), (218250, .22), (416650, .24), (529100, .32), (793650, .35), (float("inf"), .37)],
        "Single": [(12800, .10), (52025, .12), (109125, .22), (208325, .24), (264550, .32), (661375, .35), (float("inf"), .37)],
    },
}
STD = {2026: {"MFJ": 32200, "Single": 16100}, 2027: {"MFJ": 33200, "Single": 16600}}
EBL = {2026: {"MFJ": 512000, "Single": 256000}, 2027: {"MFJ": 528000, "Single": 264000}}
LAND = 27.5


def tax(year, status, taxable):
    if taxable <= 0:
        return 0.0
    t = 0.0
    lo = 0.0
    for hi, rate in BRACKETS[year][status]:
        if taxable > lo:
            t += (min(taxable, hi) - lo) * rate
        if taxable <= hi:
            break
        lo = hi
    return t


def marginal(year, status, taxable):
    r = BRACKETS[year][status][0][1]
    for hi, rate in BRACKETS[year][status]:
        if taxable > hi:
            r = rate
    return r


def compute(i):
    year, status = i["year"], i["status"]
    # ---- depreciation -------------------------------------------------------
    land = i["price"] * i["landPct"] / 100
    building = i["price"] - land
    costseg = building * i["costSegPct"] / 100
    bonus = costseg if i["bonus"] == "100" else 0.0
    costseg_regular = 0.0 if i["bonus"] == "100" else costseg * 0.20
    remaining = building - costseg
    frac = (12 - i["monthPlaced"] + 0.5) / 12
    regular = remaining / LAND * frac
    dep = bonus + costseg_regular + regular
    dep_no_bonus = remaining / LAND * frac + costseg * 0.20

    net = i["grossRent"] - i["opex"]
    ti = net - dep
    loss = max(0.0, -ti)
    profit = max(0.0, ti)

    # ---- gates --------------------------------------------------------------
    seven = 0 < i["avgStay"] <= 7
    threshold = max(14, 0.10 * i["rentalDays"])
    residence = i["personalDays"] > threshold
    minimal = residence and i["rentalDays"] < 15

    combined = i["youHours"] + i["spouseHours"]
    other = i["otherMaxHours"]
    mp_passes = []
    if combined > 500:
        mp_passes.append(1)
    if combined > 0 and other <= 0.10 * combined:
        mp_passes.append(2)
    if combined > 100 and combined >= other:
        mp_passes.append(3)
    if combined > 100 and combined + i["otherSpaHours"] > 500:
        mp_passes.append(4)
    if i["prior5of10"]:
        mp_passes.append(5)
    if i["personalService"]:
        mp_passes.append(6)
    if combined > 100 and combined >= other and not i["paidManager"]:
        mp_passes.append(7)
    met = bool(mp_passes)

    # ---- loss allowance -----------------------------------------------------
    allowed = suspended = disallowed = allowance = 0.0
    if residence:
        mode = "minimal-rental" if minimal else "residence"
        allowed = 0.0
        suspended = 0.0 if minimal else loss
    elif seven and met:
        mode = "nonpassive"
        agg = i["otherBiz"] - loss
        disallowed = max(0.0, -agg - EBL[year][status])
        allowed = loss - disallowed
    elif not seven:
        mode = "passive-rental"
        magi = i["wages"] + i["otherBiz"]
        allowance = max(0.0, 25000 - 0.5 * max(0.0, magi - 100000))
        allowed = min(loss, allowance)
        suspended = loss - allowed
    else:
        mode = "passive-nonrental"
        allowed = 0.0
        suspended = loss

    # ---- tax ----------------------------------------------------------------
    std = STD[year][status]
    base_ti = max(0.0, i["wages"] + i["otherBiz"] - std)
    tax_before = tax(year, status, base_ti)
    new_ti = max(0.0, i["wages"] + i["otherBiz"] - allowed - std)
    savings = tax_before - tax(year, status, new_ti)
    profit_tax = 0.0
    if profit > 0 and mode == "nonpassive":
        profit_tax = tax(year, status, max(0.0, i["wages"] + i["otherBiz"] + profit - std)) - tax_before

    cap80 = 0.8 * base_ti
    return dict(
        dep=dep, dep_no_bonus=dep_no_bonus, loss=loss, profit=profit, mode=mode,
        allowed=allowed, suspended=suspended, disallowed=disallowed, allowance=allowance,
        mp=sorted(mp_passes), met=met, seven=seven, residence=residence,
        tax_before=tax_before, savings=savings, profit_tax=profit_tax,
        nol=dict(amount=disallowed, cap=cap80, usable=min(disallowed, cap80),
                 rest=max(0.0, disallowed - min(disallowed, cap80))),
        ca=dict(dep=dep_no_bonus, loss=max(0.0, -(net - dep_no_bonus))),
        recapture=dict(s1245=bonus + costseg_regular, s1250=regular),
        marginal=marginal(year, status, base_ti),
    )


SCENARIOS = [
    dict(year=2026, status="MFJ", wages=250000, otherBiz=0, price=450000, landPct=20, costSegPct=25,
         bonus="100", monthPlaced=6, grossRent=78000, opex=34000, avgStay=4.2, rentalDays=200,
         personalDays=10, youHours=180, spouseHours=90, otherMaxHours=60, paidManager=False,
         otherSpaHours=0, prior5of10=False, personalService=False),
    dict(year=2026, status="Single", wages=180000, otherBiz=0, price=600000, landPct=25, costSegPct=30,
         bonus="100", monthPlaced=9, grossRent=90000, opex=40000, avgStay=5.5, rentalDays=180,
         personalDays=12, youHours=520, spouseHours=0, otherMaxHours=80, paidManager=False,
         otherSpaHours=0, prior5of10=False, personalService=False),
    dict(year=2026, status="MFJ", wages=400000, otherBiz=0, price=2000000, landPct=10, costSegPct=40,
         bonus="100", monthPlaced=3, grossRent=150000, opex=60000, avgStay=3.9, rentalDays=220,
         personalDays=8, youHours=300, spouseHours=50, otherMaxHours=120, paidManager=False,
         otherSpaHours=0, prior5of10=False, personalService=False),
    dict(year=2027, status="MFJ", wages=300000, otherBiz=0, price=700000, landPct=20, costSegPct=28,
         bonus="100", monthPlaced=7, grossRent=96000, opex=38000, avgStay=4.8, rentalDays=210,
         personalDays=15, youHours=260, spouseHours=40, otherMaxHours=90, paidManager=False,
         otherSpaHours=0, prior5of10=False, personalService=False),
    dict(year=2027, status="Single", wages=220000, otherBiz=0, price=500000, landPct=20, costSegPct=25,
         bonus="out", monthPlaced=5, grossRent=80000, opex=30000, avgStay=6.5, rentalDays=190,
         personalDays=9, youHours=140, spouseHours=0, otherMaxHours=120, paidManager=False,
         otherSpaHours=0, prior5of10=False, personalService=False),
    dict(year=2026, status="MFJ", wages=150000, otherBiz=0, price=400000, landPct=15, costSegPct=20,
         bonus="100", monthPlaced=11, grossRent=110000, opex=50000, avgStay=8.5, rentalDays=200,
         personalDays=10, youHours=600, spouseHours=100, otherMaxHours=200, paidManager=False,
         otherSpaHours=0, prior5of10=False, personalService=False),
    dict(year=2026, status="Single", wages=120000, otherBiz=20000, price=380000, landPct=20, costSegPct=22,
         bonus="100", monthPlaced=6, grossRent=70000, opex=25000, avgStay=4, rentalDays=175,
         personalDays=30, youHours=400, spouseHours=0, otherMaxHours=50, paidManager=False,
         otherSpaHours=0, prior5of10=False, personalService=False),
    dict(year=2027, status="Single", wages=90000, otherBiz=0, price=300000, landPct=20, costSegPct=0,
         bonus="100", monthPlaced=2, grossRent=60000, opex=20000, avgStay=6, rentalDays=160,
         personalDays=16, youHours=120, spouseHours=0, otherMaxHours=120, paidManager=True,
         otherSpaHours=0, prior5of10=False, personalService=False),
    dict(year=2026, status="MFJ", wages=250000, otherBiz=0, price=450000, landPct=20, costSegPct=25,
         bonus="100", monthPlaced=6, grossRent=120000, opex=10000, avgStay=4.2, rentalDays=200,
         personalDays=10, youHours=180, spouseHours=90, otherMaxHours=60, paidManager=False,
         otherSpaHours=0, prior5of10=False, personalService=False),
    dict(year=2026, status="MFJ", wages=250000, otherBiz=0, price=900000, landPct=20, costSegPct=35,
         bonus="100", monthPlaced=4, grossRent=70000, opex=45000, avgStay=4.2, rentalDays=140,
         personalDays=5, youHours=700, spouseHours=30, otherMaxHours=40, paidManager=False,
         otherSpaHours=200, prior5of10=False, personalService=False),
    dict(year=2027, status="MFJ", wages=600000, otherBiz=0, price=1500000, landPct=25, costSegPct=30,
         bonus="100", monthPlaced=10, grossRent=120000, opex=70000, avgStay=6.9, rentalDays=230,
         personalDays=23, youHours=550, spouseHours=0, otherMaxHours=300, paidManager=False,
         otherSpaHours=0, prior5of10=True, personalService=False),
    dict(year=2026, status="Single", wages=200000, otherBiz=0, price=350000, landPct=20, costSegPct=18,
         bonus="100", monthPlaced=12, grossRent=65000, opex=22000, avgStay=3.5, rentalDays=150,
         personalDays=7, youHours=105, spouseHours=0, otherMaxHours=105, paidManager=False,
         otherSpaHours=0, prior5of10=False, personalService=False),
]

TOL = 0.02
FAILS = []
N = [0]


def cmp(tag, js_val, py_val):
    N[0] += 1
    if abs(float(js_val) - float(py_val)) > TOL:
        FAILS.append(f"{tag}: js={js_val} py={py_val}")


def main():
    ctx = quickjs.Context()
    ctx.eval("var window=globalThis; var self=globalThis; var console={log:function(){}};")
    with open(os.path.join(REPO, "engine.js"), encoding="utf-8") as fh:
        ctx.eval(fh.read())

    for idx, sc in enumerate(SCENARIOS, 1):
        py = compute(sc)
        js = json.loads(ctx.eval(
            "(function(sc){var d=STREngine.defaults();for(var k in sc)d[k]=sc[k];"
            "return JSON.stringify(STREngine.analyze(d));})(" + json.dumps(sc) + ")"))
        tag = f"#{idx} {sc['year']}/{sc['status']} stay{sc['avgStay']}"
        cmp(tag + " depreciation", js["depreciation"]["totalDep"], py["dep"])
        cmp(tag + " loss", js["pnl"]["loss"], py["loss"])
        cmp(tag + " allowed", js["allowedLoss"], py["allowed"])
        cmp(tag + " suspended", js["suspendedLoss"], py["suspended"])
        cmp(tag + " §461(l) disallowed", js["disallowedEBL"], py["disallowed"])
        cmp(tag + " tax before", js["tax"]["taxBefore"], py["tax_before"])
        cmp(tag + " savings", js["tax"]["savings"], py["savings"])
        cmp(tag + " profit tax", js["tax"]["profitTax"], py["profit_tax"])
        cmp(tag + " NOL cap", js["nol"]["nextYearIncomeCap"], py["nol"]["cap"])
        cmp(tag + " NOL usable", js["nol"]["usableNextYear"], py["nol"]["usable"])
        cmp(tag + " NOL rest", js["nol"]["carriedFurther"], py["nol"]["rest"])
        cmp(tag + " CA depreciation", js["stateView"]["caDep"], py["ca"]["dep"])
        cmp(tag + " CA loss", js["stateView"]["caLoss"], py["ca"]["loss"])
        cmp(tag + " §1245", js["recapture"]["section1245"], py["recapture"]["s1245"])
        cmp(tag + " §1250", js["recapture"]["section1250"], py["recapture"]["s1250"])
        N[0] += 1
        if js["mode"] != py["mode"]:
            FAILS.append(f"{tag} mode: js={js['mode']} py={py['mode']}")
        N[0] += 1
        js_ids = ";".join(str(x) for x in js["materialParticipation"]["passedIds"])
        if js_ids != ";".join(str(x) for x in py["mp"]):
            FAILS.append(f"{tag} tests: js=[{js_ids}] py={py['mp']}")

    print(f"STR cross-check: {N[0]} comparisons over {len(SCENARIOS)} scenarios, {len(FAILS)} mismatches")
    for f in FAILS[:40]:
        print("  x " + f)
    return 1 if FAILS else 0


if __name__ == "__main__":
    sys.exit(main())
