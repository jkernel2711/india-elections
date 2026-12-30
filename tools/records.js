// node tools/records.js : reads every pack and writes packs/extra.js, which holds the all-time records and the search index of current seats
const fs = require('fs'), vm = require('vm'), path = require('path'), dir = path.join(__dirname, '..', 'packs');
const SINCE = 1975, P = {}, c = vm.createContext({ IE: { add(p) { P[p.id] = p; } } });
for (const f of fs.readdirSync(dir)) if (f !== 'extra.js') vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), c);
for (const p of Object.values(P)) if (p.elections) { p.elections = p.elections.filter(e => e.y >= SINCE); if (!p.elections.length) delete P[p.id]; }
const contests = [], houses = [], turnout = [];
for (const [h, p] of Object.entries(P)) if (p.elections) for (const e of p.elections) {
  const code = x => e.P[x[1]];
  for (const s of e.s) {
    const L = s[7]; if (s[6] !== 1 || s[10] || L.length < 2 || !L[0][2] || !L[1][2]) continue;
    if (L[0][2] === L[1][2] || L[0][0].trim() === L[1][0].trim()) continue; // a dead heat or one name twice is a slip in the report
    const gap = L[0][2] - L[1][2], seat = (h === 'ls' ? s[12] + '-' : '') + s[0], place = h === 'ls' ? e.st[s[12]] : p.name;
    contests.push([h, e.y, seat, s[1], place, L[0][0], code(L[0]), L[1][0], code(L[1]), gap, +(100 * gap / s[5]).toFixed(2)]);
  }
  const [a, ...r] = e.parties, v = [...e.parties].filter(x => x[0] !== 'IND').sort((x, y) => y[2] - x[2])[0];
  if (e.seats >= 30 && a[2] && a[0] !== 'IND') houses.push([h, e.y, p.name, e.seats, a[0], a[1], a[2], +(100 * a[1] / e.seats - a[2]).toFixed(1), v[0], v[1], v[2]]);
  if (e.turnout && e.seats >= 30) turnout.push([h, e.y, p.name, e.turnout]);
}
const top = (L, f, n = 12) => [...L].sort((a, b) => f(a) - f(b)).slice(0, n);
const out = {
  id: 'extra',
  count: { contests: contests.length, elections: Object.values(P).reduce((n, p) => n + (p.elections?.length || 0), 0), seats: Object.values(P).reduce((n, p) => n + (p.elections || []).reduce((m, e) => m + e.seats, 0), 0) },
  closest: top(contests, r => r[9]), biggest: top(contests, r => -r[9]), sweeps: top(houses, r => -r[5] / r[3]), bonus: top(houses, r => -r[7]),
  robbed: top(houses.filter(r => r[8] !== r[4] && r[9] < r[5]), r => r[6] - r[10]), turnout: top(turnout, r => -r[3]), quiet: top(turnout, r => r[3]),
  find: Object.entries(P).filter(([h, p]) => p.elections && !h.startsWith('x-')).flatMap(([h, p]) => { const e = p.elections.at(-1); return e.s.map(s => [h, e.y, (h === 'ls' ? s[12] + '-' : '') + s[0], s[1], s[7][0]?.[0] || '', e.P[s[7][0]?.[1]] || 'IND']); })
};
fs.writeFileSync(path.join(dir, 'extra.js'), `IE.add(${JSON.stringify(out)});`);
if (require.main === module) for (const k of ['closest', 'biggest', 'sweeps', 'bonus', 'robbed', 'turnout', 'quiet']) { console.log('\n' + k); for (const r of out[k]) console.log(' ', r.join(' | ')); }
console.log(out.count, out.find.length);
