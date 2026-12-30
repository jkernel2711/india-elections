// node tools/test-site.js : alliances add up to their published totals, every election has its words, stories only quote real results, and the recount starts from the real result
const fs = require('fs'), vm = require('vm'), path = require('path'), root = path.join(__dirname, '..');
const node = { addEventListener() {}, style: {}, getContext: () => ({}) }, c = { document: { addEventListener() {}, documentElement: { dataset: {} }, createElement: () => node }, getComputedStyle: () => ({ getPropertyValue: () => '' }), matchMedia: () => ({}), console }; vm.createContext(c);
vm.runInContext(['parties', 'content', 'core', 'scene', 'explore', 'story', 'pages'].map(f => fs.readFileSync(`${root}/js/${f}.js`, 'utf8')).join('\n') + ';Object.assign(this,{IE,FRONTS,HOUSES,ANDHRA,CMS,TERMS,NOTES,NATIVE,SINCE,recount,moments,headline,rings,areaOf,asOf,lineage})', c);
for (const f of fs.readdirSync(`${root}/packs`)) vm.runInContext(fs.readFileSync(`${root}/packs/${f}`, 'utf8'), c);
let ok = 0, bad = 0; const t = (x, m) => { x ? ok++ : (bad++, console.log('FAIL', m)); }, P = c.IE.packs, X = P.extra, earcut = require(`${root}/js/vendor/earcut.min.js`).default;
for (const [k, fr] of Object.entries(c.FRONTS)) { const [h, y] = k.split(':'), e = P[h].elections.find(e => e.y == y); for (const [n, L, , w] of fr) t(e.parties.filter(r => L.includes(r[0])).reduce((a, r) => a + r[1], 0) === w, `${k} ${n}`); }
for (const k of Object.keys(c.NOTES)) { const [h, y] = k.split(':'); t(P[h].elections.some(e => e.y == y), `note ${k}`); }
for (const s of P.index.states) { t(P[s.id], `pack ${s.id}`); t(c.CMS[s.id], `cm ${s.id}`); t(s.e.map(e => e[0]).join() === P[s.id].elections.map(e => e.y).join(), `index ${s.id}`); }
for (let i = 1; i < c.TERMS.length; i++) t(c.TERMS[i][2] >= c.TERMS[i - 1][3], `term ${c.TERMS[i][0]}`);
for (const h of ['ls', ...P.index.states.map(s => s.id)]) { const p = P[h];
  for (const e of p.elections) { t(e.y >= c.SINCE, `${h} ${e.y} too old`); const w = c.headline(p, e); t(w[0] && w[1] && !/undefined|null|NaN/.test(w.join()), `words ${h} ${e.y}`); const [L, moved] = c.recount(e, e.parties[0][0], e.parties[1]?.[0], 0), n = Object.fromEntries(L); t(!moved, `recount moves ${h} ${e.y}`); for (const r of e.parties) t((n[r[0]] || 0) === r[1], `recount ${h} ${e.y} ${r[0]}`); }
  if (h !== 'ls') { const M = c.moments(p); t(M.length && M.length <= 8, `${h} moments`); t(M[0].e.y === p.elections[0].y || M.length > 3, `${h} start`); t(M.at(-1).e.y === p.elections.at(-1).y, `${h} ends at the latest`); for (const m of M) t(!/undefined|null|NaN/.test(m.title + m.text), `${h} ${m.e.y} story`); }
  for (const [k, m] of Object.entries(p.maps || {})) { let raw = 0, cut = 0; for (const s of Object.values(m.s)) { const R = c.rings(s[0]).sort((a, b) => Math.abs(c.areaOf(b)) - Math.abs(c.areaOf(a))); const r = R[0]; if (!r) continue; const f = r.flat(), T = earcut(f); raw += Math.abs(c.areaOf(r)); for (let i = 0; i < T.length; i += 3) cut += Math.abs(c.areaOf([0, 1, 2].map(j => [f[T[i + j] * 2], f[T[i + j] * 2 + 1]]))); } t(Math.abs(cut / raw - 1) < .01, `${h} ${k} triangles cover ${(100 * cut / raw).toFixed(1)}%`); }
}
for (const r of [...X.closest, ...X.biggest]) { const e = P[r[0]].elections.find(e => e.y === r[1]); t(e.s.some(s => s[1] === r[3] && s[7][0][2] - s[7][1][2] === r[9]), `record ${r[3]}`); }
for (const f of X.find) { const e = P[f[0]].elections.at(-1); t(e.y === f[1], `search ${f[3]}`); }
for (const id of Object.keys(c.CMS)) for (let y = 1980; y <= 2026; y++) t(c.asOf(id, y), `${id} has no result by ${y}`);
console.log(`${ok} of ${ok + bad} checks pass`); process.exit(bad ? 1 : 0);
