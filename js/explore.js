/* One election, explored: the stage with its controls, then votes against seats, close contests and every seat */
const view = { shape: 'map', mode: 'winner', raise: true, region: '', party: null };
let stage = null, cur = null, playing = 0, counting = 0;
const VIEWS = { map: ['Map', 'Every seat where it is'], equal: ['Equal seats', 'One disc per seat, so big empty seats stop shouting'], house: ['House', 'One place on the benches per seat'] };
const MODES = { winner: 'Winner', front: 'Alliance', flip: 'Seats that changed hands', margin: 'Winning margin', turnout: 'Turnout' };
const RAMP = () => [1, 2, 3, 4, 5].map(i => css('--r' + i)), bin = (v, cuts) => { const i = cuts.findIndex(c => v < c); return i < 0 ? cuts.length : i; };
const MCUT = [2, 5, 10, 20], TCUT = [50, 60, 70, 80];
const theStage = () => stage ||= new Scene();
const bare = id => String(id).replace(/^[pq]/, '');
function paint(p, e, prev, mode, won) { // colour of every seat for the chosen reading
  const fr = frontsOf(p.id, e.y), R = RAMP(), none = css('--hollow2'), was = {};
  if (mode === 'flip' && prev) for (const s of prev.s) if (s[S.shape]) was[bare(s[S.shape])] = winner(prev, s);
  return e.s.map((s, i) => { const w = won ? won[i] : winner(e, s);
    if (mode === 'front' && fr) return fr.find(f => f[1].includes(w))?.[2] || GREY;
    if (mode === 'margin') { const m = margin(s); return m ? R[bin(m[1], MCUT)] : none; }
    if (mode === 'turnout') { const t = turnoutOf(s); return t ? R[bin(t, TCUT)] : none; }
    if (mode === 'flip') { const o = was[bare(s[S.shape])]; return !o || same(o, w) ? none : colorOf(w); }
    return colorOf(w); });
}
function modesFor(p, e, prev) {
  const m = ['winner']; if (frontsOf(p.id, e.y) && !e.region) m.push('front'); if (prev && e.map && prev.map === e.map) m.push('flip'); if (e.s.some(s => margin(s))) m.push('margin'); if (e.s.filter(s => turnoutOf(s)).length > e.s.length * .8) m.push('turnout'); return m;
}
/* everything the stage needs to draw election e. Two-member seats become two places in the House */
function compose(p, e, o = {}) {
  const mode = o.mode || 'winner', col = paint(p, e, o.prev, mode, o.won), fr = mode === 'front' && frontsOf(p.id, e.y), rank = Object.fromEntries(e.parties.map((r, i) => [r[0], i])), hollow = css('--hollow'), key = c => (fr ? (f => f < 0 ? 5e5 : f * 1e4)(fr.findIndex(f => f[1].includes(c))) : 0) + (rank[c] ?? 9e3);
  const seats = [], own = []; e.s.forEach((s, i) => { for (let k = 0; k < Math.max(1, s[S.w]); k++) { const w = o.won && !k ? o.won[i] : e.P[s[S.c][k]?.[1]] || 'IND', off = o.party && w !== o.party; seats.push({ color: off ? hollow : k && mode === 'winner' ? colorOf(w) : col[i], shape: k ? 0 : s[S.shape] || 0, name: s[S.name], h: off ? 0 : mode === 'turnout' ? Math.max(0, (turnoutOf(s) || 0) / 100) : o.raise === false ? 0 : lift(s) }); own.push([i, w]); } });
  const order = own.map((_, k) => k).sort((a, b) => key(own[a][1]) - key(own[b][1]) || own[a][0] - own[b][0]), groups = p.id === 'ls' ? Object.fromEntries(e.s.map(s => [s[S.shape], s[S.extra]])) : null;
  const lead = fr ? [fr[0][0], fr[0][3]] : o.tally || [e.parties[0][0], e.parties[0][1]];
  return { map: e.map ? p.maps[e.map] : null, seats, order, groups, own, count: `<b>${lead[1]}</b><span>${esc(lead[0])}</span><small>${majority(e.seats)} needed for a majority</small>` };
}
function put(p, e, o) { const c = compose(p, e, o), st = theStage(); st.own = c.own; st.show({ ...c, view: o.view, animate: o.animate }); st.cv.setAttribute('aria-label', `${nameOf(p.id)} ${e.y}. ${e.parties.slice(0, 4).map(r => `${r[0]} ${r[1]} seats`).join(', ')}.`); return c; }
const legend = (mode, e, prev, fr) => { const R = RAMP(), k = (c, t) => `<span><i class="sw" style="--c:${c}"></i>${t}</span>`; return mode === 'margin' ? '<b>Winning margin</b>' + ['under 2%', '2 to 5%', '5 to 10%', '10 to 20%', 'over 20%'].map((t, i) => k(R[i], t)).join('') : mode === 'turnout' ? '<b>Turnout</b>' + ['under 50%', '50 to 60%', '60 to 70%', '70 to 80%', 'over 80%'].map((t, i) => k(R[i], t)).join('') : mode === 'flip' ? `<b>New winner since ${prev.y}</b>` + k(css('--hollow2'), 'Same party as before') : mode === 'front' && fr ? fr.map(f => k(f[2], esc(f[0]))).join('') + k(GREY, 'Everyone else') : e.parties.filter(r => r[1]).slice(0, 7).map(r => k(colorOf(r[0]), esc(r[0]))).join(''); };

function election(p, e0, seatNo) {
  const h = p.id, isAP = h === 'ap', region = isAP && e0.R ? view.region : '', e = region ? portion(e0, region) : e0, prev = previous(p, e0, region), modes = modesFor(p, e, prev);
  if (!modes.includes(view.mode)) view.mode = 'winner'; if (view.party && !e.parties.some(r => r[0] === view.party && r[1])) view.party = null;
  const L = HOUSES[e.y], A = ANDHRA[e.y], [title, story] = headline(p, e), maj = majority(e.seats), missing = e.map ? e.s.filter(s => !s[S.shape]) : [], fr = region ? null : frontsOf(h, e.y), rest = fr ? e.seats - fr.reduce((a, f) => a + f[3], 0) : 0;
  const lead = h === 'ls' ? ['Prime minister', L[1]] : isAP ? [A[1].length > 1 ? 'Chief ministers' : 'Chief minister', [...new Set(A[1].map(c => c[0]))].join(', ')] : e.y === p.elections.at(-1).y && CMS[h] ? ['Chief minister today', CMS[h][0]] : null;
  const nav = h === 'ls' ? IE.packs.index.ls : IE.packs.index.states.find(s => s.id === h).e, idx = p.elections.findIndex(x => x.y === e.y);
  const facts = [['Seats', num(e.seats) + (e.full ? ` of ${e.full}` : '')], ['For a majority', maj], e0.turnout && !region ? ['Turnout', pct(e0.turnout)] : null, lead].filter(Boolean);
  const rows = e.parties, maxV = Math.max(...rows.map(r => Math.max(r[2] || 0, 100 * r[1] / e.seats))), pv = Object.fromEntries((prev?.parties || []).map(r => [r[0], r[1]]));
  const mg = e.s.map((s, i) => [i, margin(s)]).filter(x => x[1]), close = [...mg].sort((a, b) => a[1][0] - b[1][0]).slice(0, 8), big = [...mg].sort((a, b) => b[1][0] - a[1][0]).slice(0, 8);
  const contest = L => L.map(([i, m]) => { const s = e.s[i], c = s[S.c]; return `<li><button data-seat="${i}">${swatch(winner(e, s))}<span><b>${esc(s[S.name])}</b><small>${esc(person(c[0][0]))} beat ${esc(person(c[1][0]))}</small></span><span class="n">${num(m[0])}</span></button></li>`; }).join('');
  const opts = k => rows.filter(r => r[0] !== 'IND' && r[2]).slice().sort((a, b) => b[2] - a[2]).slice(0, 10).map((r, i) => `<option ${i === k ? 'selected' : ''}>${esc(r[0])}</option>`).join('');
  $('#main').innerHTML = `
  <section class="theatre" id="theatre">
    <div class="panel">
      <p class="where">${h === 'ls' ? `${ordinal(e0.no)} Lok Sabha` : `<a href="#/${h}">${esc(p.name)}</a> assembly`}</p>
      <h1><span class="year">${e.y}</span><span class="line">${esc(title)}</span></h1>
      <div id="bar">${chamberBar(e, fr ? [...fr.map(f => [f[0], f[3], f[2]]), ['Everyone else', rest, GREY]].filter(r => r[1]) : null)}</div>
      ${fr ? `<p class="fronts">${fr.map(f => `<span><i class="sw" style="--c:${f[2]}"></i>${esc(f[0])} <b>${f[3]}</b></span>`).join('')}${rest ? `<span><i class="sw" style="--c:${GREY}"></i>Everyone else <b>${rest}</b></span>` : ''}</p>` : ''}
      <ol class="lead" id="lead">${rows.filter(r => r[1]).slice(0, 5).map(r => `<li><button data-party="${esc(r[0])}" aria-pressed="${view.party === r[0]}" style="--c:${colorOf(r[0])};--w:${100 * r[1] / rows[0][1]}%"><b>${r[1]}</b><span>${esc(cap(partyName(r[0], e0)))}</span><small>${r[2] == null ? '' : pct(r[2]) + ' of votes'}</small></button></li>`).join('')}</ol>
      <p class="story">${esc(story)}</p>
      <dl class="facts">${facts.map(f => `<div><dt>${f[0]}</dt><dd>${esc(f[1])}</dd></div>`).join('')}</dl>
    </div>
    <div class="tools">
      <div class="seg" role="group" aria-label="View">${Object.entries(VIEWS).filter(([k]) => e.map || k === 'house').map(([k, v]) => `<button data-shape="${k}" title="${v[1]}">${v[0]}</button>`).join('')}</div>
      <label>Colour <select id="mode">${modes.map(m => `<option value="${m}" ${m === view.mode ? 'selected' : ''}>${MODES[m]}</option>`).join('')}</select></label>
      ${isAP && e0.R ? `<label>Area <select id="region"><option value="">Undivided state</option><option value="a" ${region === 'a' ? 'selected' : ''}>Today’s Andhra Pradesh</option><option value="t" ${region === 't' ? 'selected' : ''}>Today’s Telangana</option></select></label>` : ''}
      ${mg.length > e.s.length * .7 ? '<button id="count" class="go">Replay the count</button><button id="iff" aria-expanded="false">What if?</button>' : ''}<button id="full">Full screen</button>
    </div>
    <div class="iff" id="iffbox" hidden><h2>What if some voters had switched?</h2><p class="sentence">Move <output id="wo">5%</output> of <select id="wa" aria-label="From">${opts(1)}</select> votes to <select id="wb" aria-label="To">${opts(0)}</select></p><input type="range" id="wx" min="0" max="30" value="5" aria-label="Share of voters who switch"><div id="wr"></div><small>Arithmetic on the real result, not a forecast. Tall seats are the ones that change hands.</small></div>
    <p class="flash" id="flash" role="status"></p>
    <div class="cams"><button data-z="1.6" aria-label="Zoom in">+</button><button data-z=".62" aria-label="Zoom out">−</button><button data-top aria-pressed="false">From above</button><button data-raise aria-pressed="${view.raise}">Height</button><button data-z="0">Reset</button></div>
    <div class="legend"><div id="legend"></div><p id="hint"></p></div>
  </section>
  <section class="dock" aria-label="All elections"><button id="prev" ${idx ? '' : 'disabled'} aria-label="Previous election">←</button>${columns(nav, e.y, y => `#/${h}/${y}`)}<button id="next" ${idx < p.elections.length - 1 ? '' : 'disabled'} aria-label="Next election">→</button><button id="play">${playing ? 'Stop' : 'Play the years'}</button></section>
  <div class="below">
  ${!e.map ? '<p class="note">No open map matches this election’s seat list closely enough to draw a fair one, so it is shown as the House.</p>' : ''}${e0.note ? `<p class="note">${esc(e0.note)}</p>` : ''}${e.full ? `<p class="note">The Commission’s report covers ${e.seats} of ${e.full} seats. The rest were won unopposed, polled later or left out of the report.</p>` : ''}
  ${missing.length ? `<details class="note"><summary>${plural(missing.length, 'seat')} not on this map, but counted in every total</summary><p>${missing.map(s => `<button class="chip" data-seat="${e.s.indexOf(s)}">${swatch(winner(e, s))}${esc(s[S.name])}</button>`).join(' ')}</p></details>` : ''}
  <section class="block"><h2>Votes against seats</h2><p class="sub">The pale bar is the share of votes and the solid bar the share of seats. Choose a party to pick out its seats on the map.</p>
    <div class="scroll"><table class="ptable"><thead><tr><th>Party</th><th class="n">Seats</th>${prev ? `<th class="n">Since ${prev.y}</th>` : ''}<th class="n">Votes</th><th class="n opt">Contested</th><th class="wide">Share of votes and of seats</th></tr></thead><tbody>${rows.map((r, i) => { const nm = cap(partyName(r[0], e0)), in1 = `${swatch(r[0])}<b>${esc(r[0])}</b><small>${esc(nm === r[0] ? '' : nm)}</small>`; return `<tr ${i > 9 ? 'class="more" hidden' : ''}><td>${r[1] ? `<button data-party="${esc(r[0])}" aria-pressed="${view.party === r[0]}">${in1}</button>` : `<span class="pt">${in1}</span>`}</td><td class="n big">${r[1]}</td>${prev ? `<td class="n">${delta(r[1] - (pv[r[0]] || 0))}</td>` : ''}<td class="n">${r[2] == null ? 'n/a' : pct(r[2], 2)}</td><td class="n opt">${num(r[3])}</td><td class="wide"><span class="vs" style="--c:${colorOf(r[0])}"><i style="width:${100 * (r[2] || 0) / maxV}%"></i><i style="width:${1e4 * r[1] / e.seats / maxV}%"></i></span></td></tr>`; }).join('')}</tbody></table></div>
    <p class="sub">${rows.length > 10 ? '<button id="more">Show every listed party</button> ' : ''}${e.rest[0] ? `${plural(e.rest[0], 'smaller party', 'smaller parties')} shared ${pct(e.rest[1], 2)} and won nothing. ` : ''}${e0.nota && !region ? `None of the above: ${pct(e0.nota, 2)}.` : ''}</p></section>
  ${close.length ? `<section class="block pair"><div><h2>Closest contests</h2><p class="sub">Winning margin in votes.</p><ol class="contest">${contest(close)}</ol></div><div><h2>Biggest wins</h2><p class="sub">Winning margin in votes.</p><ol class="contest">${contest(big)}</ol></div></section>` : ''}
  <section class="block"><h2>Every seat</h2><div class="filter"><input id="sf" type="search" placeholder="Filter by seat, person, party or ${h === 'ls' ? 'state' : 'district'}" aria-label="Filter seats"><span id="sc"></span></div><div class="scroll tall"><table class="seats" id="seats"></table></div></section></div>`;
  document.documentElement.dataset.house = h === 'ls' ? 'ls' : 'as'; const stay = cur?.h === h; cur = { p, e, e0, prev, h, what: null };
  const st = theStage(), wide = innerWidth > 920; st.sway = false; st.nameRoom = 58; st.label = k => label(cur.p, cur.e, k); st.onpick = k => seatCard(cur.p, cur.e, st.own[k][0]); st.mount($('#theatre'), wide ? { l: Math.min(460, innerWidth * .36), t: 56, b: 40, r: 10 } : { t: 8, b: 8 }); if (!stay) st.reset(); repaint(); wire(); table();
  if (seatNo != null) { const i = e.s.findIndex(s => (h === 'ls' ? `${s[S.extra]}-${s[S.no]}` : String(s[S.no])) === seatNo); if (i >= 0) seatCard(p, e, i); }
}
function repaint(animate = true) {
  const { p, e, prev, what } = cur, shape = e.map ? view.shape : 'house'; let o = { mode: view.mode, prev, party: view.party, raise: view.raise, view: shape, animate };
  if (what) o = { ...o, mode: 'winner', won: what.won, tally: what.list[0], party: null }; const c = compose(p, e, o); if (what) c.own.forEach(([i], k) => { c.seats[k].h = what.won[i] !== winner(e, e.s[i]) ? 1 : 0; });
  stage.own = c.own; stage.show({ ...c, view: shape, animate }); stage.cv.setAttribute('aria-label', `${nameOf(p.id)} ${e.y}. ${e.parties.slice(0, 4).map(r => `${r[0]} ${r[1]} seats`).join(', ')}. Every seat is listed in the table below.`);
  $$('[data-shape]').forEach(b => b.setAttribute('aria-pressed', b.dataset.shape === shape)); $('#legend').innerHTML = legend(what ? 'winner' : view.mode, e, prev, frontsOf(p.id, e.y));
  $('#hint').textContent = shape === 'house' ? 'Seated left to right by party size' : what ? '' : view.mode === 'turnout' ? 'Taller means higher turnout' : view.raise ? 'Taller means a bigger winning margin' : ''; $('#theatre').classList.toggle('inhouse', shape === 'house');
}
/* the count, replayed: safest seats first, so the majority is decided late */
function count() {
  if (counting) return stopCount(true); if (playing) play(); const { p, e } = cur, st = stage, hollow = css('--hollow'), order = st.own.map((o, k) => [k, margin(e.s[o[0]])?.[1] ?? 100]).sort((a, b) => b[1] - a[1]).map(x => x[0]), full = compose(p, e, { mode: 'winner' }).seats, maj = majority(e.seats), fr = !e.region && frontsOf(p.id, e.y), n = {}, T = calm() ? 1 : Math.min(17000, 7000 + e.seats * 18), side = w => fr ? fr.find(f => f[1].includes(w))?.[0] || w : w, sum = {}; let done = 0, won = '';
  if (cur.what) iff(false); view.party = null; view.mode = 'winner'; $('#mode').value = 'winner'; repaint(false); $('#count').textContent = 'Stop the count'; $('#legend').innerHTML = legend('winner', e); $('#theatre').classList.add('counting'); st.tint(order.map(k => [k, hollow, 0]), 300); const t0 = performance.now() + 700;
  const names = $$('#lead [data-party]').map(b => b.dataset.party), show = () => { names.forEach((c, i) => { const b = $$('#lead [data-party]')[i]; b.firstElementChild.textContent = n[c] || 0; b.style.setProperty('--w', 100 * (n[c] || 0) / e.parties[0][1] + '%'); }); $('#bar').innerHTML = chamberBar(e, [...(fr ? fr.map(f => [f[0], sum[f[0]] || 0, f[2]]) : names.map(c => [c, n[c] || 0, colorOf(c)])), ['Others', done - (fr ? fr.reduce((a, f) => a + (sum[f[0]] || 0), 0) : names.reduce((a, c) => a + (n[c] || 0), 0)), GREY], ['Still counting', e.seats - done, hollow]].filter(r => r[1] > 0)); st.tag.innerHTML = `<b>${done}</b><span>of ${e.seats} declared</span><small>${maj} needed for a majority</small>`; };
  const f = now => { if (!counting || cur?.e !== e) return; const u = Math.min(1, Math.max(0, (now - t0) / T)), to = Math.round(order.length * (1 - (1 - u) ** 1.7)), list = []; for (; done < to; done++) { const k = order[done], w = st.own[k][1]; n[w] = (n[w] || 0) + 1; const s = side(w); sum[s] = (sum[s] || 0) + 1; if (!won && sum[s] >= maj && s !== 'IND') { won = s; flash(`${s} reaches ${maj}. That is a majority, with ${e.seats - done - 1} still to come.`); } list.push([k, full[k].color, view.raise ? full[k].h : 0]); }
    if (list.length) { st.tint(list, 520); show(); } if (u < 1) counting = requestAnimationFrame(f); else { if (!won) flash(`Every seat is in, and nobody has reached ${maj}.`); stopCount(false); } };
  if (innerWidth <= 920) st.el.scrollIntoView({ block: 'center' }); show(); flash('Safest seats first, closest last. The real order was not recorded.'); counting = requestAnimationFrame(f);
}
function stopCount(redraw) { cancelAnimationFrame(counting); counting = 0; if (!$('#count') || !cur) return; $('#count').textContent = 'Replay the count'; $('#theatre').classList.remove('counting'); if (redraw) { const { p, e0, h } = cur; election(p, e0); cur.h = h; } }
function flash(t) { const f = $('#flash'); if (!f) return; f.textContent = t; f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
function recount(e, a, b, x) { // seats by party after x% of a's votes go to b, using the listed candidates in each seat
  const n = {}, won = []; let moved = 0;
  for (const s of e.s) { const c = s[S.c], W = s[S.w], L = c.map(k => [e.P[k[1]], k[2]]), i = L.findIndex(k => k[0] === a), j = L.findIndex(k => k[0] === b);
    if (margin(s) && a !== b && i >= 0 && j >= 0) { const v = L[i][1] * x / 100; L[i][1] -= v; L[j][1] += v; const w = L.reduce((p, q) => q[1] > p[1] ? q : p); if (w[0] !== e.P[c[0][1]]) moved++; n[w[0]] = (n[w[0]] || 0) + 1; won.push(w[0]); }
    else { won.push(winner(e, s)); for (let k = 0; k < W; k++) { const q = e.P[c[k]?.[1]]; n[q] = (n[q] || 0) + 1; } } }
  return [Object.entries(n).sort((p, q) => q[1] - p[1]), moved, won];
}
function iff(on) { const B = $('#iffbox'); if (!B) return; B.hidden = !on; $('#iff').setAttribute('aria-expanded', on); if (on) { if (counting) stopCount(true); $('#iffbox').hidden = false; $('#iff').setAttribute('aria-expanded', true); whatif(); } else if (cur.what) { cur.what = null; repaint(); } }
function whatif() {
  const { e } = cur, x = +$('#wx').value, a = $('#wa').value, b = $('#wb').value, [L, moved, won] = recount(e, a, b, x), was = Object.fromEntries(e.parties.map(r => [r[0], r[1]])), maj = majority(e.seats); $('#wo').textContent = x + '%'; cur.what = { won, list: L };
  $('#wr').innerHTML = `${chamberBar(e, L.map(r => [r[0], r[1], colorOf(r[0])]))}<p class="fronts">${L.slice(0, 5).map(r => `<span>${swatch(r[0])}${esc(r[0])} <b>${r[1]}</b> ${delta(r[1] - (was[r[0]] || 0))}</span>`).join('')}</p><p>${a === b ? 'Choose two different parties.' : `<b>${plural(moved, 'seat')}</b> would change hands. ${L[0][1] >= maj ? `${esc(L[0][0])} would have a majority alone.` : 'No party would have a majority alone.'}`}</p>`; clearTimeout(whatif.t); whatif.t = setTimeout(() => cur?.what && repaint(), 60);
}
function label(p, e, k) {
  const [i, w] = stage.own[k] || []; if (i == null) return ''; const s = e.s[i], c = s[S.c], m = margin(s), top = c[0]?.[2] || 0, pl = place(p.id, e, s);
  return `<b class="tt">${esc(s[S.name])}</b>${pl && pl !== s[S.name] ? `<small>${esc(pl)}</small>` : ''}${top && s[S.w] === 1 && !s[S.free] ? `<ul>${c.slice(0, 3).map(x => `<li><span>${esc(person(x[0]))} <small>${esc(e.P[x[1]])}</small></span><em>${pct(100 * x[2] / s[S.valid])}</em><i style="width:${100 * x[2] / top}%;--c:${colorOf(e.P[x[1]])}"></i></li>`).join('')}</ul>` : `<p>${swatch(w)}${esc(w)} ${esc(c.slice(0, s[S.w]).map(x => person(x[0])).join(', '))}</p>`}${m ? `<small>Won by ${plural(m[0], 'vote')}</small>` : s[S.free] ? '<small>Elected unopposed</small>' : ''}`;
}
function table(q = '') {
  const { e, h } = cur, hit = []; q = q.trim().toLowerCase();
  e.s.forEach((s, i) => { const c = s[S.c], w = winner(e, s); if (view.party && !c.slice(0, s[S.w]).some(x => e.P[x[1]] === view.party)) return; if (q && ![s[S.name], place(h, e, s), w, c[0]?.[0], c[1]?.[0]].join(' ').toLowerCase().includes(q)) return; hit.push(i); });
  $('#sc').textContent = `${plural(hit.length, 'seat')}${view.party ? ` won by ${view.party}` : ''}`;
  $('#seats').innerHTML = `<thead><tr><th>Seat</th><th>Winner</th><th>Runner-up</th><th class="n">Margin</th><th class="n opt">Turnout</th></tr></thead><tbody>${hit.map(i => { const s = e.s[i], c = s[S.c], m = margin(s), t = turnoutOf(s), W = c.slice(0, s[S.w]), r = c[s[S.w]], pl = place(h, e, s); return `<tr><td><button data-seat="${i}">${esc(s[S.name])}</button><small>${esc(pl)}${s[S.res] ? (pl ? ', ' : '') + ['', 'SC', 'ST'][s[S.res]] : ''}</small></td><td>${W.map(x => `${swatch(e.P[x[1]])}${esc(person(x[0]))} <small>${esc(e.P[x[1]])}</small>`).join('<br>')}</td><td>${r ? `${swatch(e.P[r[1]])}${esc(person(r[0]))} <small>${esc(e.P[r[1]])}</small>` : ''}</td><td class="n">${m ? num(m[0]) : s[S.free] ? 'Unopposed' : ''}</td><td class="n opt">${t ? pct(t) : ''}</td></tr>`; }).join('')}</tbody>`;
}
/* elections fought on the same outlines, for one seat */
function history_(p, e, s) {
  if (!s[S.shape]) return []; if (p.id === 'ap' && e.y >= 2009 && s[S.reg] === 'a') { const no = e.y < 2019 ? s[S.no] - 119 : s[S.no]; return p.elections.filter(x => x.y >= 2009).map(x => [x, x.s.find(q => q[S.reg] === 'a' && q[S.no] === no + (x.y < 2019 ? 119 : 0))]).filter(x => x[1]); }
  return p.elections.filter(x => x.map === e.map).map(x => [x, x.s.find(q => q[S.shape] === s[S.shape])]).filter(x => x[1]);
}
function seatCard(p, e, i) {
  const h = p.id, s = e.s[i], c = s[S.c], max = Math.max(1, ...c.map(x => x[2])), rest = s[S.n] - c.length, others = s[S.valid] - c.reduce((a, x) => a + x[2], 0) - s[S.nota], t = turnoutOf(s), m = margin(s), hist = history_(p, e, s);
  $('#seat').innerHTML = `<form method="dialog"><button aria-label="Close">Close</button></form>
    <p class="where">${esc([place(h, e, s), h === 'ls' ? '' : p.name].filter(Boolean).join(', '))}, ${e.y}</p><h2>${esc(s[S.name])}</h2>
    ${s[S.free] ? '<p class="won">Elected unopposed, or the report gives no vote count.</p>' : m ? `<p class="won">Won by <b>${num(m[0])}</b> ${m[0] === 1 ? 'vote' : 'votes'}, ${pct(m[1], m[1] < .1 ? 3 : 1)} of those cast.</p>` : ''}
    <ol class="cands">${c.map((x, k) => `<li ${k < s[S.w] ? 'class="win"' : ''}><span>${swatch(e.P[x[1]])}<b>${esc(person(x[0]))}</b> <small title="${esc(partyName(e.P[x[1]], e))}">${esc(e.P[x[1]])}</small></span><span class="n">${x[2] ? num(x[2]) : ''} <small>${x[2] && s[S.valid] ? pct(100 * x[2] / s[S.valid]) : ''}</small></span><i style="width:${100 * x[2] / max}%;--c:${colorOf(e.P[x[1]])}"></i></li>`).join('')}</ol>
    <p class="sub">${rest > 0 ? `${plural(rest, 'other candidate')}: ${num(Math.max(0, others))} votes. ` : ''}${s[S.nota] ? `None of the above: ${num(s[S.nota])}.` : ''}</p>
    <dl class="facts">${[t ? ['Turnout', pct(t)] : 0, s[S.el] ? ['Voters on the roll', num(s[S.el])] : 0, s[S.res] ? ['Reserved for', ['', 'Scheduled Castes', 'Scheduled Tribes'][s[S.res]]] : 0].filter(Boolean).map(f => `<div><dt>${f[0]}</dt><dd>${f[1]}</dd></div>`).join('')}</dl>
    ${hist.length > 1 ? `<h3>This seat over time</h3><table class="hist"><tbody>${hist.map(([x, q]) => { const mm = margin(q); return `<tr ${x.y === e.y ? 'class="now"' : ''}><td><a href="#/${h}/${x.y}">${x.y}</a></td><td>${swatch(winner(x, q))}${esc(person(q[S.c][0][0]))} <small>${esc(winner(x, q))}</small></td><td class="n">${mm ? num(mm[0]) : ''}</td></tr>`; }).join('')}</tbody></table><p class="sub">Only elections on the same boundaries. The last column is the margin in votes.</p>` : ''}`;
  const k = stage?.own?.findIndex(o => o[0] === i); if (innerWidth > 920 && stage) { stage.rest ??= stage.inset.r; stage.inset.r = 490; } if (k >= 0) stage.focus(k); const D = $('#seat'); if (!D.open) D.showModal(); D.scrollTop = 0;
}
function wire() {
  $('#main').onclick = ev => {
    const b = ev.target.closest('button'); if (!b || !cur) return; const d = b.dataset;
    if (d.shape) { view.shape = d.shape; if (counting) stopCount(true); else repaint(); }
    else if (d.z) +d.z ? stage.zoom(+d.z) : (stage.reset(), $('[data-top]').setAttribute('aria-pressed', false));
    else if ('top' in d) { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); stage.aim(on ? { pitch: 0, yaw: 0 } : HOME[stage.view]); }
    else if ('raise' in d) { view.raise = !view.raise; b.setAttribute('aria-pressed', view.raise); if (!counting) repaint(); }
    else if (d.seat) seatCard(cur.p, cur.e, +d.seat);
    else if (d.party) { if (counting) return; if (cur.what) iff(false); view.party = view.party === d.party ? null : d.party; $$('[data-party]').forEach(x => x.setAttribute('aria-pressed', x.dataset.party === view.party)); repaint(); table($('#sf').value); }
    else if (b.id === 'more') { $$('tr.more').forEach(r => r.hidden = false); b.remove(); }
    else if (b.id === 'count') count(); else if (b.id === 'iff') iff($('#iffbox').hidden);
    else if (b.id === 'full') show(); else if (b.id === 'prev') step(-1); else if (b.id === 'next') step(1); else if (b.id === 'play') play();
  };
  $('#mode').onchange = ev => { view.mode = ev.target.value; if (counting) stopCount(false); if (cur.what) iff(false); repaint(); }; if ($('#region')) $('#region').onchange = ev => { view.region = ev.target.value; election(cur.p, cur.e0); };
  for (const k of ['wx', 'wa', 'wb']) if ($('#' + k)) $('#' + k).oninput = whatif;
  let w; $('#sf').oninput = ev => { clearTimeout(w); w = setTimeout(() => table(ev.target.value), 120); }; const o = $('.cols'), a = $('.cols [aria-current]'); if (a) o.scrollLeft = a.parentNode.offsetLeft - o.clientWidth / 2;
}
function show(on = !document.documentElement.classList.contains('show')) { // the picture and the years, nothing else
  document.documentElement.classList.toggle('show', on); if ($('#full')) $('#full').textContent = on ? 'Exit full screen' : 'Full screen'; scrollTo(0, 0);
  if (on) document.documentElement.requestFullscreen?.().catch(() => {}); else if (document.fullscreenElement) document.exitFullscreen();
}
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && document.documentElement.classList.contains('show')) show(false); });
function step(d) { const L = cur.p.elections, i = L.findIndex(x => x.y === cur.e0.y) + d; if (L[i]) location.replace(`#/${cur.h}/${L[i].y}`); return !!L[i + d]; }
function play() { if (playing) { clearInterval(playing); playing = 0; $('#play') && ($('#play').textContent = 'Play the years'); return; } if (counting) stopCount(false); const L = cur.p.elections; if (cur.e0.y === L.at(-1).y) location.replace(`#/${cur.h}/${L[0].y}`); playing = setInterval(() => { if (!cur || !step(1)) play(); }, 3000); $('#play').textContent = 'Stop'; }
