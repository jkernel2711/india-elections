/* Loading, numbers and small shared pieces. The site starts in 1975: anything older in packs/ is dropped as it loads. */
const SINCE = 1975;
const IE = {
  packs: {}, wait: {}, before: {},
  add(p) {
    if (p.elections) p.elections = p.elections.filter(e => e.y >= SINCE);
    if (p.states) { this.before = Object.fromEntries(p.states.map(s => [s.id, s.e.filter(e => e[0] < SINCE).at(-1)])); for (const s of p.states) s.e = s.e.filter(e => e[0] >= SINCE); p.states = p.states.filter(s => s.e.length); p.ls = p.ls.filter(e => e[0] >= SINCE); }
    this.packs[p.id] = p;
  }
};
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const num = n => Number(n).toLocaleString('en-IN'), pct = (n, d = 1) => n == null ? '' : n.toFixed(d) + '%';
const plural = (n, w, many) => `${num(n)} ${n === 1 ? w : many || w + 's'}`;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const styles = getComputedStyle(document.documentElement), css = v => styles.getPropertyValue(v).trim();
const person = n => String(n ?? '').replace(/^\d+\s+/, ''); // some reports print the serial number inside the name
function load(id) {
  if (IE.packs[id]) return Promise.resolve(IE.packs[id]);
  return IE.wait[id] ||= new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = `packs/${id}.js`;
    s.onload = () => IE.packs[id] ? ok(IE.packs[id]) : no(new Error(id)); s.onerror = () => { delete IE.wait[id]; no(new Error(id)); }; document.head.append(s);
  });
}
const S = { no: 0, name: 1, res: 2, el: 3, vo: 4, valid: 5, w: 6, c: 7, n: 8, nota: 9, free: 10, shape: 11, extra: 12, reg: 13 }; // columns of a seat row
const GREY = '#8d8799';
const partyName = (c, e) => PARTY_NAME[c] && (!e?.N?.[c] || e.N[c] === 'Social Action Party') ? PARTY_NAME[c] : e?.N?.[c] || IE.packs.index?.names[c] || c;
const swatch = c => `<i class="sw" style="--c:${colorOf(c)}"></i>`;
const winner = (e, s) => e.P[s[S.c][0]?.[1]] || 'IND';
const same = (a, b) => a === b || [['TRS', 'BRS'], ['INC', 'INC(I)'], ['SAD', 'AKAP']].some(g => g.includes(a) && g.includes(b));
function margin(s) { // votes, share of valid votes; null where there was no contest or no count
  const c = s[S.c]; if (s[S.w] !== 1 || s[S.free] || c.length < 2 || !c[0][2]) return null;
  return [c[0][2] - c[1][2], 100 * (c[0][2] - c[1][2]) / s[S.valid]];
}
const lift = s => { const m = margin(s); return m ? Math.min(1, m[1] / 50) : 0; }; // height of a seat: a 50 point win or more stands at full height
const turnoutOf = s => s[S.el] && s[S.vo] && s[S.w] === 1 && s[S.vo] <= s[S.el] ? 100 * s[S.vo] / s[S.el] : null;
const place = (h, e, s) => h === 'ls' ? e.st[s[S.extra]] : String(s[S.extra] || '').replace(/\s*\*$/, '');
const frontsOf = (h, y) => FRONTS[`${h}:${y}`]?.map(f => [f[0], f[1], colorOf(f[1][0]), f[3]]) || null; // a front wears its leading party's colour
const nameOf = h => h === 'ls' ? 'Lok Sabha' : IE.packs.index.states.find(s => s.id === h)?.name || h;
const majority = n => Math.floor(n / 2) + 1;
/* the part of an undivided Andhra Pradesh election that lies in one of today's two states */
function portion(e, r) { const R = e.R?.[r]; if (!R) return e; return { ...e, seats: R.seats, parties: R.parties, rest: R.rest, s: e.s.filter(s => s[S.reg] === r), region: r, full: 0 }; }
function previous(p, e, region) {
  const i = p.elections.findIndex(x => x.y === e.y), q = p.elections[i - 1]; if (!q) return null;
  if (p.id === 'ap' && e.y === 2019) return portion(q, 'a');
  if (region) return q.R ? portion(q, region) : null;
  return Math.abs(q.seats - e.seats) <= Math.max(3, e.seats * .05) ? q : null;
}
/* headline and sentence for any election */
function headline(p, e) {
  const h = p.id, [a, b] = e.parties, N = NOTES[`${h}:${e.y}`]; if (h === 'ls') return [HOUSES[e.y][3], HOUSES[e.y][4]]; if (h === 'ap') return [ANDHRA[e.y][2], ANDHRA[e.y][3]];
  const score = `${the(a[0], e)} won ${a[1]} of ${e.seats} seats${a[2] ? ` with ${pct(a[2])} of the vote` : ''}.${b?.[1] ? ` ${the(b[0], e)} came second with ${b[1]}.` : ''}`;
  return N ? [N[0], `${N[1]} ${score}`] : [a[0] === 'IND' ? 'Independents win the most seats' : a[1] >= majority(e.seats) ? `${partyName(a[0], e)} wins a majority` : `No majority, with ${partyName(a[0], e)} in front`, score];
}
const the = (c, e, mid) => { const n = cap(partyName(c, e)); return /(Party|Congress|Front|Conference|Movement)\b/.test(n) ? `${mid ? 'the' : 'The'} ${n}` : n; }; // reads as a sentence
const cap = s => s === 'Independent' ? 'Independents' : s;
const tip = {
  show(html, x, y) { const t = $('#tip'); t.innerHTML = html; t.hidden = false; const b = t.getBoundingClientRect(); t.style.left = Math.max(8, Math.min(innerWidth - b.width - 8, x + 16)) + 'px'; t.style.top = (y + b.height + 24 > innerHeight ? Math.max(8, y - b.height - 14) : y + 16) + 'px'; },
  hide() { $('#tip').hidden = true; }
};
document.addEventListener('pointermove', ev => { const el = ev.target.closest?.('[data-tip]'); if (el) tip.show(el.dataset.tip, ev.clientX, ev.clientY); else if (ev.target.tagName !== 'CANVAS') tip.hide(); });
document.addEventListener('focusin', ev => { const el = ev.target.closest?.('[data-tip]'); if (el && el.matches(':focus-visible')) { const b = el.getBoundingClientRect(); tip.show(el.dataset.tip, b.left, b.bottom); } });
document.addEventListener('focusout', () => tip.hide());
/* slices too thin to draw are pooled, so the wide ones keep their true width */
function fold(L, seats, min) { const big = L.filter(r => r[1] >= seats * min), n = L.reduce((a, r) => a + r[1], 0) - big.reduce((a, r) => a + r[1], 0); return n > 0 ? [...big, ['Smaller parties', n, GREY]] : big; }
const seatRows = P => P.filter(r => r[1]).map(r => [r[0], r[1], colorOf(r[0])]);
/* one bar, whole House, with the majority line */
function chamberBar(e, rows) {
  const L = fold(rows || seatRows(e.parties), e.seats, .012);
  return `<div class="cbar" role="img" aria-label="${esc(L.slice(0, 5).map(r => `${r[0]} ${r[1]}`).join(', '))}"><div>${L.map(([n, k, c]) => `<span style="flex:${k};--c:${c}" data-tip="<b>${esc(n)}</b> ${plural(k, 'seat')}"></span>`).join('')}</div><i></i></div>`;
}
/* every election as one stacked column: both the chart and the way to move between years */
function columns(list, cur, href) {
  return `<ol class="cols" style="--n:${list.length}">${list.map(([y, seats, , P]) => {
    let left = seats; const seg = seatRows(P); seg.forEach(r => left -= r[1]); if (left > 0) seg.push(['Others', left, GREY]);
    const t = `<b>${y}</b><br>${seg.slice(0, 5).map(r => `${esc(r[0])} ${r[1]}`).join('<br>')}${seg.length > 5 ? '<br>and others' : ''}`;
    return `<li><a href="${href(y)}" ${y === cur ? 'aria-current="page"' : ''} data-tip="${t.replace(/"/g, '&quot;')}" aria-label="${y}: ${esc(seg.slice(0, 3).map(r => r[0] + ' ' + r[1]).join(', '))}"><span class="stack">${fold(seg, seats, .025).map(r => `<i style="flex:${r[1]};--c:${r[2]}"></i>`).join('')}</span><em>${y}</em></a></li>`;
  }).join('')}</ol>`;
}
const nice = d => { const [y, m, q] = d.split('-').map(Number); return `${q} ${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m - 1]} ${y}`; };
const native = (h, cls = '') => NATIVE[h] ? `<span class="native ${cls}" lang="${NATIVE[h][1]}" ${NATIVE[h][1] === 'ur' ? 'dir="rtl"' : ''}>${NATIVE[h][0]}</span>` : '';
const ordinal = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const delta = d => d ? `<span class="${d > 0 ? 'up' : 'down'}">${d > 0 ? '+' : '−'}${Math.abs(d)}</span>` : '0';
