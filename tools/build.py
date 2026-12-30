#!/usr/bin/env python3
"""Turns the source databases and boundary files into the packs the site reads.

    python3 tools/build.py <folder of source files>      (README.md lists what goes in it)

Every correction made to the source data is listed in FIXES below and shown on the site's Sources page.
"""
import difflib, json, math, os, re, sqlite3, subprocess, sys
from collections import Counter, defaultdict

SRC = os.path.abspath(sys.argv[1]); HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.path.join(HERE, 'packs')
os.makedirs(OUT, exist_ok=True)
ae, ls = (sqlite3.connect(os.path.join(SRC, f)) for f in ('ae.db', 'ls.db'))
MAPSHAPER = os.path.join(SRC, 'ms/node_modules/.bin/mapshaper')

# ---------------------------------------------------------------- places
STATES = {  # id: (name, code in the pre-2008 map, code in the 2008 map)
 'ap': ('Andhra Pradesh', ['S01'], [28]), 'ar': ('Arunachal Pradesh', ['S02'], [12]), 'as': ('Assam', ['S03'], [18]), 'br': ('Bihar', ['S04', 'S27'], [10]),
 'ct': ('Chhattisgarh', ['S26'], [22]), 'dl': ('Delhi', ['U05'], [7]), 'ga': ('Goa', ['S05'], [30]), 'gj': ('Gujarat', ['S06'], [24]), 'hr': ('Haryana', ['S07'], [6]),
 'hp': ('Himachal Pradesh', ['S08'], [2]), 'jk': ('Jammu & Kashmir', ['S09'], [1]), 'jh': ('Jharkhand', ['S27'], [20]), 'ka': ('Karnataka', ['S10'], [29]),
 'kl': ('Kerala', ['S11'], [32]), 'mp': ('Madhya Pradesh', ['S12', 'S26'], [23]), 'mh': ('Maharashtra', ['S13'], [27]), 'mn': ('Manipur', ['S14'], [14]),
 'ml': ('Meghalaya', ['S15'], [17]), 'mz': ('Mizoram', ['S16'], [15]), 'nl': ('Nagaland', ['S17'], [13]), 'od': ('Odisha', ['S18'], [21]), 'py': ('Puducherry', ['U07'], [34]),
 'pb': ('Punjab', ['S19'], [3]), 'rj': ('Rajasthan', ['S20'], [8]), 'sk': ('Sikkim', ['S21'], [11]), 'tn': ('Tamil Nadu', ['S22'], [33]), 'tg': ('Telangana', [], [28]),
 'tr': ('Tripura', ['S23'], [16]), 'up': ('Uttar Pradesh', ['S24', 'S28'], [9]), 'uk': ('Uttarakhand', ['S28'], [5]), 'wb': ('West Bengal', ['S25'], [19]),
 'x-ajmer': ('Ajmer', [], []), 'x-bhopal': ('Bhopal', [], []), 'x-bombay': ('Bombay', [], []), 'x-coorg': ('Coorg', [], []), 'x-hyderabad': ('Hyderabad', [], []), 'x-madhya-bharat': ('Madhya Bharat', [], []),
 'x-madras': ('Madras', [], []), 'x-mysore': ('Mysore', [], []), 'x-pepsu': ('PEPSU', [], []), 'x-saurashtra': ('Saurashtra', [], []), 'x-travancore-cochin': ('Travancore-Cochin', [], []), 'x-vindhya-pradesh': ('Vindhya Pradesh', [], []),
}
IDOF = {v[0]: k for k, v in STATES.items()}
NO_MAP = {('as', 2026)}      # fought on the 2023 delimitation; no openly licensed outline exists

# ---------------------------------------------------------------- parties
CODE = {'ADMK': 'AIADMK', 'CPM': 'CPI(M)', 'JKN': 'JKNC', 'PRAP': 'PRP', 'MIM': 'AIMIM', 'SHSUBT': 'SS(UBT)', 'NCPSP': 'NCP(SP)', 'ADAL': 'AD(S)', 'BLSP': 'RLSP', 'MAG': 'MGP', 'BOPF': 'BPF',
        'CPI(ML)(L)': 'CPI(ML)', 'JKPDP': 'PDP', 'NCO': 'INC(O)', 'KEC(M)': 'KC(M)', 'JNP': 'JNP', 'ADK(JL)': 'AIADMK(JL)', 'NND': 'NDPP', 'UTC': 'UC', 'BHRS': 'BRS', 'LJNSP': 'LJP'}
def code(p, y, h):
    if p in ('TRS', 'BRS', 'BHRS') and h in ('tg', 'ls') and y >= 2023: return 'BRS'
    if p == 'BHRS' and h not in ('tg', 'ls'): return 'BHRS'
    if p == 'SP' and y < 1992: return 'SOC'      # the Socialist Party; Samajwadi Party dates from 1992
    if p == 'NND': return 'NND'
    if p == 'SAP' and h == 'ls' and y in (1996, 1998): return 'SAP'
    return CODE.get(p, p)

# ---------------------------------------------------------------- FIXES
IND_1983 = {74, 82, 95, 108, 117, 123, 145, 152, 168, 185, 213, 215, 216, 217, 218, 224, 242, 282, 289}   # the 19 real independents; every other "IND" winner stood for the new TDP
TWO_MEMBER = {  # reserved-seat member omitted by the source, which took the top two vote-getters
 (1955, 45): 'KAMAYYA', (1955, 50): 'BOJJA', (1955, 51): 'GANJI', (1955, 121): 'DORAIKANNU', (1957, 11): 'MAHENDRANATH', (1957, 30): 'ANTIAH|ANTHIAH|ANTAIAH', (1957, 71): 'DODDA'}
AP_TURNOUT = {1955: 60.14, 1957: 47.67, 1962: 64.0, 1967: 69.15, 1972: 59.71, 1978: 72.92, 1983: 67.70, 1985: 67.57, 1989: 70.44, 1994: 71.02, 1999: 69.15, 2004: 69.96, 2009: 72.72, 2014: 74.68, 2019: 80.39, 2024: 81.87}
LS_TURNOUT = {1951: 44.87, 1957: 45.44, 1962: 55.42, 1967: 61.04, 1971: 55.27, 1977: 60.49, 1980: 56.92, 1984: 63.56, 1989: 61.95, 1991: 56.73, 1996: 57.94, 1998: 61.97, 1999: 59.99, 2004: 58.07, 2009: 58.21, 2014: 66.44, 2019: 67.40, 2024: 66.10}
NOTES = {
 ('ap', 1983): 'The Election Commission had not yet recognised the Telugu Desam Party, so its report files TDP candidates as Independents. Winners here are relabelled TDP after checking three seat lists against the official total of 201. TDP candidates who lost are still shown as Independents.',
 ('ap', 1957): 'Only the 105 Telangana seats voted. Members elected from the Andhra districts in 1955 simply kept their seats in the merged House.',
 ('ap', 1955): 'This was the Andhra State assembly, before Telangana joined. 29 constituencies elected two members each.',
 ('ap', 2014): 'The last election of the undivided state. Seats 1 to 119 became Telangana’s first assembly and seats 120 to 294 became today’s Andhra Pradesh. The new states came into being on 2 June 2014.',
 ('as', 1985): 'The new Asom Gana Parishad won this election, but the Election Commission’s report files its candidates as Independents.',
 ('mz', 1987): 'The Mizo National Front won this election, but the Election Commission’s report files its candidates as Independents.',
}
AE_MISSING = {('ar', 2014), ('br', 2005)}

# ---------------------------------------------------------------- text
SMALL = {'of', 'and', 'the'}
def words(s): return re.findall('[a-z0-9]+', s.lower())
def cleanname(s):
    s = re.sub(r'\s*% VOTES.*$', '', s); s = re.sub(r'\s*\(UNCONTESTED\)\s*$', '', s, flags=re.I); s = re.sub(r'\s+', ' ', s).strip(' .,;*')
    s = re.sub(r'\.{2,}', '.', s); s = re.sub(r'\.(?=[A-Za-z]{3,})', '. ', s)
    out = []
    for w in s.split(' '):
        if re.fullmatch(r'(?:[A-Za-z]\.)+[A-Za-z]?', w) or (len(w) <= 2 and '.' not in w and w.upper() == w and w.upper() not in ('MD', 'SK', 'OF', 'UR')): out.append(w.upper())
        else: out.append(re.sub(r"[A-Za-z]+", lambda m: m[0][0].upper() + m[0][1:].lower(), w))
    return ' '.join(out)
def seatname(s):
    s = re.sub(r'\s*%\s*VOTES.*$', '', s, flags=re.I)
    s = re.sub(r'\s*[\(\[]\s*(SC|ST|GEN|BL|SANGHA)\s*[\)\]]?\s*', ' ', s, flags=re.I); s = re.sub(r'[-–\s](SC|ST)\s*$', '', s.strip()); s = re.sub(r'\bI(?:\s*I)+\b', lambda m: m[0].replace(' ', ''), s)
    s = ' '.join((w if re.fullmatch('[IVX]+', w) else re.sub(r"[A-Za-z]+", lambda m: m[0][0].upper() + m[0][1:].lower(), w)) for w in re.sub(r'\s+', ' ', s).strip(' .*').split(' '))
    s = re.sub(r"'S\b", "'s", s); s = re.sub(r'-(I{1,3}|Iii|Ii)$', lambda m: '-' + m[1].upper(), s)
    return s
SEATFIX = {'Yerragcndipalem': 'Yerragondipalem', 'Allagahda': 'Allagadda', 'Wanakarthi': 'Wanaparthi', 'Vtzianagaram': 'Vizianagaram', 'Harishchandra': 'Harishchandrapuram', 'Dhamavaram': 'Dharmavaram', 'Buchireddipalem': 'Buchireddipalem', 'Deverkonda': 'Devarakonda', 'Gazwel': 'Gajwel', 'Sirsilla': 'Sircilla'}
def key(s):
    s = seatname(s or '').lower(); s = re.sub(r'\b(sc|st)\b', '', s); s = re.sub(r'[^a-z0-9]', '', s)
    for a, b in (('aa', 'a'), ('ee', 'i'), ('oo', 'u'), ('th', 't'), ('dh', 'd'), ('bh', 'b'), ('sh', 's'), ('gh', 'g'), ('kh', 'k'), ('ph', 'p'), ('ch', 'c'), ('w', 'v'), ('y', 'i'), ('z', 'j'), ('q', 'k')): s = s.replace(a, b)
    return re.sub(r'(.)\1', r'\1', s)
def sim(a, b): return 1.0 if a == b else difflib.SequenceMatcher(None, a, b).ratio()

# ---------------------------------------------------------------- maps
def shaper(*args, out):
    path = os.path.join(SRC, 'geo', 'tmp-' + out)
    if not os.path.exists(path): subprocess.run([MAPSHAPER, *args, '-o', 'format=geojson', 'precision=0.0001', path], check=True, capture_output=True)
    return json.load(open(path))['features']
def rings(g): return [] if not g else g['coordinates'] if g['type'] == 'Polygon' else [r for p in g['coordinates'] for r in p] if g['type'] == 'MultiPolygon' else []
def area2(r): return sum(r[i - 1][0] * r[i][1] - r[i][0] * r[i - 1][1] for i in range(len(r)))
def draw(feats, W=1000, extra=()):
    """feats: list of dict(id, n, no, g). Projects to a W-wide box and returns {w,h,s:{id:[path,cx,cy]},x:[paths]}"""
    allr = [r for f in feats for r in rings(f['g'])] + [r for g in extra for r in rings(g)]
    xs = [p[0] for r in allr for p in r]; ys = [p[1] for r in allr for p in r]; x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    c = math.cos(math.radians((y0 + y1) / 2)); k = W / max((x1 - x0) * c, (y1 - y0) * .92); P = lambda p: (round((p[0] - x0) * c * k, 1), round((y1 - p[1]) * k, 1))
    def path(g, small):
        d = ''; best = (0, None)
        for r in rings(g):
            q = [P(p) for p in r]; a = abs(area2(q)) / 2
            if a > best[0]:
                A = area2(q); best = (a, (sum((q[i - 1][0] + q[i][0]) * (q[i - 1][0] * q[i][1] - q[i][0] * q[i - 1][1]) for i in range(len(q))) / (3 * A), sum((q[i - 1][1] + q[i][1]) * (q[i - 1][0] * q[i][1] - q[i][0] * q[i - 1][1]) for i in range(len(q))) / (3 * A)))
        for r in rings(g):
            q = [P(p) for p in r]
            if abs(area2(q)) / 2 < small and best[0] > small * 4: continue
            z = [q[0]]
            for p in q[1:]:
                if p != z[-1]: z.append(p)
            if len(z) < 4: continue
            px, py = z[0]; d += f'M{px:g} {py:g}'
            for x, y in z[1:-1]: d += f'l{round(x - px, 1):g} {round(y - py, 1):g}'; px, py = x, y
            d += 'z'
        return d, best[1]
    S = {}
    for f in feats:
        d, m = path(f['g'], .6)
        if d: S[f['id']] = [d, round(m[0], 1), round(m[1], 1)]
    return {'w': round((x1 - x0) * c * k), 'h': round((y1 - y0) * k), 's': S, 'x': [path(g, 2)[0] for g in extra]}

G = os.path.join(SRC, 'geo')
def load_ac():
    pre = shaper(f'{G}/pre_ac/AC_All_Final.shp', 'encoding=latin1', '-clean', '-simplify', 'visvalingam', 'weighted', 'interval=450', 'keep-shapes', '-filter-fields', 'ST_CODE,AC_NAME,AC_NO,DIST_NAME', out='pre.json')
    post = shaper(f'{G}/dm_ac/India_AC.shp', 'encoding=latin1', '-clean', '-dissolve2', 'ST_CODE,AC_NO,AC_NAME', 'copy-fields=DIST_NAME', '-simplify', 'visvalingam', 'weighted', 'interval=450', 'keep-shapes', out='post.json')
    jk = shaper(f'{G}/jk22.geojson', '-simplify', 'visvalingam', 'weighted', 'interval=500', 'keep-shapes', out='jk.json')
    A = defaultdict(list); B = defaultdict(list)
    for i, f in enumerate(pre):
        p = f['properties']; A[p['ST_CODE']].append(dict(id=f"{p['ST_CODE']}-{p['AC_NO']}", n=p['AC_NAME'], no=p['AC_NO'], g=f['geometry'], d=p['DIST_NAME']))
    for f in post:
        p = f['properties']
        if not p['AC_NO']: continue
        B[p['ST_CODE']].append(dict(id=f"n{p['AC_NO']}", n=p['AC_NAME'] or '', no=p['AC_NO'], g=f['geometry'], d=p.get('DIST_NAME')))
    for k, L in B.items():     # a few seats appear twice in the source; keep the larger piece's identity and merge the shapes
        seen = {}
        for f in L:
            if f['id'] in seen and f['g']:
                o = seen[f['id']]; o['g'] = {'type': 'MultiPolygon', 'coordinates': [p for g in (o['g'], f['g']) for p in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates'])]}; o['n'] = o['n'] or f['n']
            elif f['g']: seen[f['id']] = f
        B[k] = list(seen.values())
    J = [dict(id=f"j{f['properties']['seat_id']}", n=f['properties']['seat_name_en'], no=f['properties']['seat_id'], g=f['geometry'], d=f['properties']['seat_district_en']) for f in jk if f['properties'].get('is_constituency')]
    return A, B, J
def match(seats, shapes):
    """seats: [(no,name)], returns {index: shape id}. A shape is accepted only if the names agree; the number merely breaks ties."""
    K = [key(n) for _, n in seats]; H = [key(f['n']) for f in shapes]; pairs = []
    for i, (no, _) in enumerate(seats):
        for j, f in enumerate(shapes):
            same = no == f['no']; r = sim(K[i], H[j]) if (same or K[i][:1] == H[j][:1]) else 0
            if r >= (.5 if same else .8): pairs.append((r + (.25 if same else 0), i, j))
    got, used = {}, set()
    for r, i, j in sorted(pairs, reverse=True):
        if i not in got and j not in used: got[i] = shapes[j]['id']; used.add(j)
    if len(seats) == len(shapes) and len(got) >= .9 * len(seats):    # same roster: a renamed seat keeps its number
        left = {f['no']: f['id'] for j, f in enumerate(shapes) if j not in used}
        for i, (no, _) in enumerate(seats):
            if i not in got and no in left: got[i] = left[no]
    return got

# ---------------------------------------------------------------- results
def res(s): return {'SC': 1, 'ST': 2}.get((s or '').upper(), 0)
def build(h, con_rows, cand_rows, year, top):
    """con_rows: (no,name,reserved,seats,electors,voters,valid,state) ; cand_rows grouped by (state,no,name): [name,party,votes,won,uncontested]"""
    P = []; seats = []; tot = Counter(); won = Counter(); cont = Counter(); nota = 0
    def pi(c):
        if c not in P: P.append(c)
        return P.index(c)
    for no, name, rs, n, el, vo, va, st in con_rows:
        C = [c for c in cand_rows[(st, no, name)]]; nv = sum(c[2] for c in C if c[1] == 'NOTA'); C = [c for c in C if c[1] != 'NOTA']; nota += nv
        C.sort(key=lambda c: (-c[3], -c[2]))
        for c in C: tot[c[1]] += c[2]; won[c[1]] += c[3]; cont[c[1]] += 1
        w = sum(c[3] for c in C); keep = max(top, w + 1); valid = sum(c[2] for c in C) + nv
        flag = 1 if any(c[4] for c in C) else 0
        seats.append([no, SEATFIX.get(seatname(name), seatname(name)), res(rs) or (1 if re.search(r'\(\s*SC', name) else 2 if re.search(r'\(\s*ST', name) else 0), el or 0, vo or 0, valid, w, [[cleanname(c[0]), pi(c[1]), c[2]] for c in C[:keep]], len(C), nv, flag])
    V = sum(tot.values()) + nota
    parties = sorted(((c, won[c], round(100 * tot[c] / V, 2) if V else 0, cont[c], tot[c]) for c in tot), key=lambda r: (-r[1], -r[4]))
    head = [r for r in parties if r[1] or r[2] >= .5]; rest = [r for r in parties if r not in head]
    return dict(y=year, seats=sum(won.values()), P=P, parties=[list(r) for r in head], rest=[len(rest), round(sum(r[2] for r in rest), 2)], nota=round(100 * nota / V, 2) if nota else 0, s=seats)

# party names as the Commission printed them for that very election (codes were reused over the decades)
fixn = lambda n: re.sub(r'\bOf\b', 'of', re.sub(r"'S\b", "'s", cleanname(n)))
NM = defaultdict(Counter); NY = {}
for st, y, p, n in ae.execute("select state,year,party,name from ae_parties where name<>''"): h0 = IDOF.get(st, st); c = code(p, y, h0); NM[c][fixn(n)] += 1; NY[(h0, y, c)] = fixn(n)
for y, p, n in ls.execute("select year,party,name from parties where name<>''"): c = code(p, y, 'ls'); NM[c][fixn(n)] += 1; NY[('ls', y, c)] = fixn(n)
GN = {c: v.most_common(1)[0][0] for c, v in NM.items()}
def localnames(h, y, P): return {c: NY[(h, y, c)] for c in P if (h, y, c) in NY and sim(NY[(h, y, c)].lower(), GN[c].lower()) < .75}
report = []
A, B, J = load_ac()
index = {'states': [], 'ls': []}; PSET = Counter()
def write(name, obj):
    s = 'IE.add(' + json.dumps(obj, ensure_ascii=False, separators=(',', ':')) + ');'
    open(os.path.join(OUT, name + '.js'), 'w', encoding='utf-8').write(s); return len(s)

for h, (name, precodes, postcodes) in STATES.items():
    src = 'Andhra Pradesh' if h == 'ap' else name
    years = [y for y, in ae.execute('select distinct year from ae_constituencies where state=? order by year', (src,))]
    if h == 'tg': years = [2014] + years
    if h == 'ap': pass
    maps = {}; E = []
    for y in years:
        split = h == 'tg' and y == 2014; st = 'Andhra Pradesh' if split else src
        cons = [r + (st,) for r in ae.execute('select ac_no,ac_name,reserved,seats,electors,voters,valid_votes from ae_constituencies where state=? and year=? order by ac_no', (st, y)) if not split or r[0] <= 119]
        nos = Counter(r[0] for r in cons); ghost = {r[1] for r in cons if nos[r[0]] > 1 and not r[6]}   # a contested seat listed a second time as 'unopposed'
        cons = [r for r in cons if r[1] not in ghost]
        cd = defaultdict(list)
        for no, an, c, p, v, w, u in ae.execute('select ac_no,ac_name,candidate,party,votes,won,uncontested from ae_candidates where state=? and year=? order by rank', (st, y)):
            q = code(p, y, h)
            if h == 'ap' and y == 1983 and w and q == 'IND' and no not in IND_1983: q = 'TDP'
            cd[(st, no, an)].append([c, q, v, w, u])
        if h == 'ap':
            for (yy, no), pat in TWO_MEMBER.items():
                if yy != y: continue
                for kk, C in cd.items():
                    if kk[1] != no: continue
                    hit = [c for c in C if re.search(pat, c[0]) and not c[3]]
                    if len(hit) != 1: report.append(f'TWO-MEMBER {y} {no}: {[(c[0], c[1], c[2], c[3]) for c in C[:6]]}'); continue
                    low = min((c for c in C if c[3]), key=lambda c: c[2]); low[3] = 0; hit[0][3] = 1
        cut = {1955: 999, 1957: 0, 1962: 195, 1967: 187, 1972: 187}.get(y, 188)      # first Telangana seat number on that year's list
        region = lambda no: 'a' if y >= 2019 else ('a' if no >= 120 else 't') if y in (2009, 2014) else 'a' if no < cut else 't'
        e = build(h, cons, cd, y, 8 if h in ('ap', 'tg') else 5)
        if h in STATES and y >= 1977 and cons[-1][0] > len(cons): e['full'] = cons[-1][0]
        multi = any(r[3] > 1 for r in cons)
        el, vo = sum(r[4] or 0 for r in cons if r[4] and r[5]), sum(r[5] or 0 for r in cons if r[4] and r[5])
        e['electors'] = sum(r[4] or 0 for r in cons); e['turnout'] = AP_TURNOUT[y] if h == 'ap' else None if multi or not el or sum(1 for r in cons if r[5]) < .9 * len(cons) else round(100 * vo / el, 2)
        if (h, y) in NOTES: e['note'] = NOTES[(h, y)]
        # map
        S = [(s[0], s[1]) for s in e['s']]; best = None
        if (h, y) not in NO_MAP and not h.startswith('x-') and y >= 1977:
            opts = []
            if y <= 2007 or h in ('jk', 'jh', 'as', 'ar', 'mn', 'nl'): opts.append(('pre', [f for c in precodes for f in A[c]]))
            if y >= 2008 and postcodes: opts.append(('post', [f for f in B[postcodes[0]] if h != 'tg' or f['no'] <= 119]))
            if h == 'jk' and y >= 2022: opts = [('jk22', J)]
            if h == 'ap' and y >= 2019: opts = [('now', [dict(f, no=f['no'] - 119) for f in B[28] if f['no'] >= 120])]
            for m, F in opts:
                if not F: continue
                g = match(S, F)
                if best is None or len(g) > len(best[1]): best = (m, g, F)
            frac = len(best[1]) / len(S) if best else 0
            if best and frac >= .85:
                e['map'] = best[0]; ids = {f['id']: f for f in best[2]}
                if best[0] not in maps: maps[best[0]] = best[2]
                for i, s in enumerate(e['s']):
                    s.append(best[1].get(i, 0)); f = ids.get(best[1].get(i)); s.append((f.get('d') or '').title() if f else '')
            if best and frac < 1: report.append(f"MAP {h} {y} {best[0]} {len(best[1])}/{len(S)} " + ('' if frac >= .85 else 'NO MAP ') + ', '.join(S[i][1] for i in range(len(S)) if i not in best[1])[:260])
        if h == 'ap':
            for s in e['s']: s += [0, ''][len(s) - 11:] if len(s) < 13 else []; s.append(region(s[0]))
            if 1962 <= y <= 2014:
                e['R'] = {}
                for q in 'at':
                    sub = build(h, [r for r in cons if region(r[0]) == q], cd, y, 1); sub['parties'] = [[*r[:2], None, *r[3:]] if y == 1983 and r[0] in ('TDP', 'IND') else r for r in sub['parties']]; e['R'][q] = dict(seats=sub['seats'], parties=sub['parties'], rest=sub['rest'])
            if y == 1983:     # published share; losing TDP candidates cannot be told apart from Independents in the report
                for q in e['parties']: q[2] = {'TDP': 46.3, 'IND': 9.9}.get(q[0], q[2])
        ln = localnames('ap' if split else h, y, e['P'])
        if ln: e['N'] = ln
        for c in e['P']: PSET[c] += 1
        E.append(e)
    M = {m: draw(F) for m, F in maps.items()}
    size = write(h, dict(id=h, name=name, maps=M, elections=E))
    index['states'].append(dict(id=h, name=name, old=h.startswith('x-'), e=[[e['y'], e['seats'], e['turnout'], [r[:3] for i, r in enumerate(e['parties']) if r[1] or i < 4], 1 if e.get('map') else 0] for e in E]))
    print(f'{h:20}{size // 1024:6} KB  {len(E):3} elections  maps {[(m, len(v["s"])) for m, v in M.items()]}')

# ---------------------------------------------------------------- Lok Sabha
def gj(f): return json.load(open(f'{G}/{f}'))['features']
def simp(f, iv, *more): return shaper(f'{G}/{f}', *more, '-clean', '-simplify', 'visvalingam', 'weighted', f'interval={iv}', 'keep-shapes', out='ls-' + f)
N = lambda s: re.sub('[^a-z]', '', s.lower().replace('&', 'and'))
SN = {N(v[0]): v[0] for v in STATES.values()} | {'orissa': 'Odisha', 'uttaranchal': 'Uttarakhand', 'pondicherry': 'Puducherry', 'nctofdelhi': 'Delhi', 'andamanandnicobarislands': 'Andaman & Nicobar Islands', 'andamanandnicobar': 'Andaman & Nicobar Islands', 'jammuandkashmir': 'Jammu & Kashmir', 'dadraandnagarhaveli': 'Dadra & Nagar Haveli', 'damananddiu': 'Daman & Diu', 'chandigarh': 'Chandigarh', 'lakshadweep': 'Lakshadweep', 'ladakh': 'Ladakh', 'dadraandnagarhavelianddamananddiu': 'Dadra & Nagar Haveli & Daman & Diu', 'dadraandnagarhavelianddamananddiu': 'Dadra & Nagar Haveli and Daman & Diu', 'dadraandnagarhavelidamananddiu': 'Dadra & Nagar Haveli and Daman & Diu'}
SCODE = {c: v[0] for v in STATES.values() for c in v[1][:1]}
def sname(s): return SN.get(N(s), s)
L19 = [dict(id=f"p{f['properties']['pc_id']}", st=sname(f['properties']['st_name']), n=f['properties']['pc_name'], no=f['properties']['pc_no'], g=f['geometry']) for f in simp('pc2019.geojson', 2600)]
L24 = [dict(id='q' + f['properties']['unique_id'], st=sname(f['properties']['state_ut_name']), n=f['properties']['ls_seat_name'], no=int(re.sub(r'\D', '', str(f['properties']['ls_seat_code'])) or 0), g=f['geometry']) for f in simp('pc2024.geojson', 2600) if f['properties'].get('is_constituency')]
def old(files):
    L = []
    for f in files:
        for x in simp(f, 2600):
            p = x['properties']; st = p.get('state') or SCODE.get(p.get('historical_state_code')) or p.get('state_name'); L.append(dict(id=f"{f[3:7]}{N(sname(st))[:6]}{p.get('pc') or p.get('historical_pc_no') or p.get('pc_no')}", st=sname(st), n=p.get('pc_name') or p.get('historical_pc_name'), no=int(p.get('pc') or p.get('historical_pc_no') or p.get('pc_no')), g=x['geometry']))
    return L
Lpre = old(['pre_pc.geojson', 'pc_pre2000.geojson', 'pc_ret.geojson', 'pc_jk.geojson', 'pc_delhi.geojson']); L04 = old(['pre_pc.geojson', 'pc_post2000.geojson', 'pc_ret.geojson', 'pc_jk.geojson', 'pc_delhi.geojson'])
stbox = shaper(f'{G}/pc2019.geojson', '-clean', '-dissolve2', 'st_name', '-simplify', 'visvalingam', 'weighted', 'interval=2600', 'keep-shapes', out='stbox.json')
outline = [f['geometry'] for f in stbox]
SETS = {'pre': Lpre, 'y2004': L04, 'y2009': L19, 'y2024': L24}
E = []; lsn = dict(ls.execute('select cycle,min(lok_sabha) from elections group by cycle'))
for y in sorted(lsn):
    cons = ls.execute("select pc_no,pc_name,reserved,seats,electors,voters,valid_votes,state from pcs where cycle=? order by state,pc_no", (y,)).fetchall()
    cd = defaultdict(list)
    for st, no, an, c, p, v, w, u in ls.execute('select state,pc_no,pc_name,candidate,party,votes,won,uncontested from cand where cycle=? order by rank', (y,)): cd[(st, no, an)].append([c, code(p, y, 'ls'), v, w, u])
    e = build('ls', cons, cd, y, 4); e['no'] = lsn[y]; e['turnout'] = LS_TURNOUT[y]; e['electors'] = sum(r[4] or 0 for r in cons)
    stl = sorted({r[7] for r in cons}); e['st'] = stl
    m = None if y < 1977 else 'pre' if y < 2004 else 'y2004' if y == 2004 else 'y2009' if y < 2024 else 'y2024'
    if m: e['map'] = m
    by = defaultdict(list)
    for i, r in enumerate(cons): by[r[7]].append(i)
    miss = []
    for st, I in by.items():
        g = {}
        if m:
            g = match([(cons[i][0], cons[i][1]) for i in I], [f for f in SETS[m] if f['st'] == st or (st == 'Andhra Pradesh' and y in (2009, 2014) and f['st'] == 'Telangana')])
        for q, i in enumerate(I):
            e['s'][i] += [g.get(q, 0), stl.index(st)]
            if m and q not in g: miss.append(f'{st}:{cons[i][1]}')
    if miss: report.append(f'LSMAP {y} {m} missing {len(miss)}: ' + ', '.join(miss)[:900])
    ln = localnames('ls', y, e['P'])
    if ln: e['N'] = ln
    for c in e['P']: PSET[c] += 1
    E.append(e); index['ls'].append([y, e['seats'], e['turnout'], [r[:3] for r in e['parties'] if r[1]], 1 if m else 0])
size = write('ls', dict(id='ls', name='Lok Sabha', maps={k: draw(v, 1000, outline) for k, v in SETS.items()}, elections=E)); print('ls', size // 1024, 'KB')

# state outline map for the home page
# Ladakh has been a separate territory, without an assembly, since 2019
stbox = shaper(f'{G}/pc2019.geojson', '-each', 'if (/ladakh/i.test(pc_name)) st_name = "Ladakh"', '-clean', '-dissolve2', 'st_name', '-simplify', 'visvalingam', 'weighted', 'interval=2600', 'keep-shapes', out='stnow.json')
sb = [dict(id=IDOF.get(sname(f['properties']['st_name']), N(f['properties']['st_name'])), n=f['properties']['st_name'], no=0, g=f['geometry']) for f in stbox]
index['india'] = draw(sb, 700)
index['names'] = {c: GN[c] for c in PSET if c in GN}
index['built'] = '2026-12-24'
write('index', dict(id='index', **index))
open(os.path.join(HERE, 'tools', 'build-report.txt'), 'w').write('\n'.join(report))
print('\n'.join(r[:420] for r in report))
