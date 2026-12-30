#!/usr/bin/env python3
"""Checks the finished packs against published totals.  python3 tools/test.py"""
import json, os
D = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'packs')
def load(n): return json.loads(open(f'{D}/{n}.js', encoding='utf-8').read()[7:-2])
bad = []; n = 0
def ok(what, got, want):
    global n; n += 1
    if got != want: bad.append(f'{what}: got {got}, expected {want}')
def el(p, y): return next(e for e in p['elections'] if e['y'] == y)
def seats(e, *c): return sum(r[1] for r in e['parties'] if r[0] in c)
AP = {1955: (196, dict(INC=119, KLP=22, IND=22, CPI=15, PSP=13, PP=5)), 1957: (105, dict(INC=68, PDF=22, IND=12, PSP=1, PP=1, SCF=1)), 1962: (300, dict(INC=177, CPI=51, IND=51, SWA=19, SOC=2)),
 1967: (287, {'INC': 165, 'IND': 68, 'SWA': 29, 'CPI': 11, 'CPI(M)': 9, 'BJS': 3, 'SSP': 1, 'RPI': 1}), 1972: (287, {'INC': 219, 'IND': 57, 'CPI': 7, 'SWA': 2, 'STS': 1, 'CPI(M)': 1}),
 1978: (294, {'INC(I)': 175, 'JNP': 60, 'INC': 30, 'IND': 15, 'CPI(M)': 8, 'CPI': 6}), 1983: (294, {'TDP': 201, 'INC': 60, 'IND': 19, 'CPI(M)': 5, 'CPI': 4, 'BJP': 3, 'JNP': 1, 'ICJ': 1}),
 1985: (294, {'TDP': 202, 'INC': 50, 'CPI': 11, 'CPI(M)': 11, 'IND': 9, 'BJP': 8, 'JNP': 3}), 1989: (294, {'INC': 181, 'TDP': 74, 'IND': 15, 'CPI': 8, 'CPI(M)': 6, 'BJP': 5, 'AIMIM': 4, 'JD': 1}),
 1994: (294, {'TDP': 216, 'INC': 26, 'CPI': 19, 'CPI(M)': 15, 'IND': 12, 'BJP': 3, 'MBT': 2, 'AIMIM': 1}), 1999: (294, {'TDP': 180, 'INC': 91, 'BJP': 12, 'IND': 5, 'AIMIM': 4, 'CPI(M)': 2}),
 2004: (294, {'INC': 185, 'TDP': 47, 'TRS': 26, 'IND': 11, 'CPI(M)': 9, 'CPI': 6, 'AIMIM': 4, 'BJP': 2, 'JP': 2, 'BSP': 1, 'SP': 1}), 2009: (294, {'INC': 156, 'TDP': 92, 'PRP': 18, 'TRS': 10, 'AIMIM': 7, 'CPI': 4, 'IND': 3, 'BJP': 2, 'LSP': 1, 'CPI(M)': 1}),
 2014: (294, {'TDP': 117, 'YSRCP': 70, 'TRS': 63, 'INC': 21, 'BJP': 9, 'AIMIM': 7, 'IND': 2, 'BSP': 2, 'CPI(M)': 1, 'CPI': 1, 'NPT': 1}), 2019: (175, dict(YSRCP=151, TDP=23, JSP=1)), 2024: (175, dict(TDP=135, JSP=21, YSRCP=11, BJP=8))}
ap = load('ap')
for y, (t, w) in AP.items():
    e = el(ap, y); ok(f'AP {y} seats', e['seats'], t); ok(f'AP {y}', {r[0]: r[1] for r in e['parties'] if r[1]}, w)
a = {r[0]: r[1] for r in el(ap, 2014)['R']['a']['parties'] if r[1]}; ok('AP 2014, 175 seats', a, dict(TDP=102, YSRCP=67, BJP=4, NPT=1, IND=1))
for y, p, v in ((2024, 'TDP', 45.6), (2024, 'YSRCP', 39.38), (2024, 'JSP', 6.87), (2024, 'BJP', 2.83), (2019, 'YSRCP', 49.95), (2019, 'TDP', 39.17)): ok(f'AP {y} {p} share', next(r[2] for r in el(ap, y)['parties'] if r[0] == p), v)
L = load('ls')
for y, w in {1951: 364, 1957: 371, 1962: 361, 1967: 283, 1971: 352, 1984: 414, 1989: 197, 1991: 244, 1996: 140, 1998: 141, 1999: 114, 2004: 145, 2009: 206, 2014: 44, 2019: 52, 2024: 99}.items(): ok(f'LS {y} INC', seats(el(L, y), 'INC'), w)
for y, w in {1984: 2, 1989: 85, 1991: 120, 1996: 161, 1998: 182, 1999: 182, 2004: 138, 2009: 116, 2014: 282, 2019: 303, 2024: 240}.items(): ok(f'LS {y} BJP', seats(el(L, y), 'BJP'), w)
for s, y, p, w in (('up', 2017, 'BJP', 312), ('up', 2022, 'BJP', 255), ('up', 2007, 'BSP', 206), ('wb', 2011, 'AITC', 184), ('wb', 2021, 'AITC', 215), ('tn', 1967, 'DMK', 137), ('tn', 2021, 'DMK', 133), ('tn', 2026, 'TVK', 108), ('kl', 1957, 'CPI', 60), ('ka', 2023, 'INC', 135),
                   ('mh', 2019, 'BJP', 105), ('mh', 2024, 'BJP', 132), ('dl', 2015, 'AAP', 67), ('dl', 2025, 'BJP', 48), ('gj', 2017, 'BJP', 99), ('gj', 2022, 'BJP', 156), ('br', 2020, 'RJD', 75), ('br', 2025, 'BJP', 89), ('tg', 2014, 'TRS', 63), ('tg', 2018, 'TRS', 88), ('tg', 2023, 'INC', 64), ('pb', 2022, 'AAP', 92), ('od', 2024, 'BJP', 78), ('hp', 2022, 'INC', 40), ('rj', 2023, 'BJP', 115), ('mp', 2023, 'BJP', 163), ('ct', 2023, 'BJP', 54)):
    ok(f'{s} {y} {p}', seats(el(load(s), y), p), w)
for f in sorted(os.listdir(D)):
    p = load(f[:-3])
    if p['id'] in ('index', 'extra'): continue
    for e in p['elections']:
        t = f"{p['id']} {e['y']}"; ok(f'{t} seats add up', sum(s[6] for s in e['s']), e['seats'])
        ok(f'{t} party seats add up', sum(r[1] for r in e['parties']), e['seats'])
        share = sum(r[2] for r in e['parties']) + e['rest'][1] + e['nota']; ok(f'{t} vote shares near 100', abs(share - 100) < .6, True)
        for s in e['s']:
            c = s[7]
            if s[6] == 1 and len(c) > 1 and not s[10]: ok(f'{t} {s[1]} winner leads', c[0][2] >= c[1][2], True)
            if any(len(x[0]) > 90 or 'Votes' in x[0] for x in c) or not s[1] or '%' in s[1]: bad.append(f'{t} {s[1]} bad text')
        if e.get('map'):
            ids = [s[11] for s in e['s'] if s[11]]; ok(f'{t} shapes used once', len(ids), len(set(ids))); ok(f'{t} shapes exist', all(i in p['maps'][e['map']]['s'] for i in ids), True)
print(f'{n - len(bad)} of {n} checks pass'); print('\n'.join(bad[:60])); raise SystemExit(bool(bad))
