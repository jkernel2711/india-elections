/* One election: result, stage, table, close contests, all seats */
const view = { shape: 'map', mode: 'winner', region: '', party: null }; let stage = null, cur = null, playing = 0;
const MODES = { winner: 'Winner', front: 'Alliance', flip: 'Changed hands', margin: 'Margin', turnout: 'Turnout' };
const RAMP = () => [1, 2, 3, 4, 5].map(i => css('--r' + i));
const bin = (v, cuts) => cuts.findIndex(c => v < c) < 0 ? cuts.length : cuts.findIndex(c => v < c);
const MCUT = [2, 5, 10, 20], TCUT = [50, 60, 70, 80];
function paint(p, e, prev, mode) { // colour of every seat for the chosen reading
  const fr = frontsOf(p.id, e.y), R = RAMP(), none = css('--hollow2'), was = {};
  if (mode === 'flip' && prev) for (const s of prev.s) if (s[S.shape]) was[s[S.shape].replace(/^p|^q/, '')] = winner(prev, s);
  return e.s.map(s => { const w = winner(e, s);
    if (mode === 'front' && fr) return fr.find(f => f[1].includes(w))?.[2] || '#8d8799';
    if (mode === 'margin') { const m = margin(s); return m ? R[bin(m[1], MCUT)] : none; }
    if (mode === 'turnout') { const t = turnoutOf(s); return t ? R[bin(t, TCUT)] : none; }
    if (mode === 'flip') { const o = was[String(s[S.shape]).replace(/^p|^q/, '')]; return !o ? none : same(o, w) ? none : colorOf(w); }
    return colorOf(w); });
}
const same = (a, b) => a === b || [a, b].every(c => ['TRS', 'BRS'].includes(c)) || [a, b].every(c => ['INC', 'INC(I)'].includes(c));
function modesFor(p, e, prev) {
  const m = ['winner']; if (frontsOf(p.id, e.y) && !e.region) m.push('front'); if (prev && e.map && prev.map === e.map) m.push('flip'); if (e.s.some(s => margin(s))) m.push('margin'); if (e.s.filter(s => turnoutOf(s)).length > e.s.length * .8) m.push('turnout'); return m;
}
function election(p, e0, seatNo) {
  const h = p.id, isAP = h === 'ap', region = isAP && e0.R ? view.region : '', e = region ? portion(e0, region) : e0, prev = previous(p, e0, region), modes = modesFor(p, e, prev);
  if (!modes.includes(view.mode)) view.mode = 'winner'; if (view.party && !e.parties.some(r => r[0] === view.party && r[1])) view.party = null;
  const L = HOUSES[e.y], A = ANDHRA[e.y], top = e.parties[0], maj = majority(e.seats), missing = e.map ? e.s.filter(s => !s[S.shape]) : [], fr = region ? null : frontsOf(h, e.y);
  const title = h === 'ls' ? L[3] : isAP ? A[2] : top[1] >= maj ? `${partyName(top[0], e)} wins a majority` : `No majority; ${top[0]} is the largest party`;
  const story = h === 'ls' ? L[4] : isAP ? A[3] : `${partyName(top[0], e)} won ${top[1]} of ${e.seats} seats${top[2] ? ` on ${pct(top[2])} of the vote` : ''}. ${e.parties[1]?.[1] ? `${partyName(e.parties[1][0], e)} came second with ${e.parties[1][1]}.` : ''}`;
  const lead = h === 'ls' ? ['Prime minister', L[1]] : isAP ? [A[1].length > 1 ? 'Chief ministers' : 'Chief minister', [...new Set(A[1].map(c => c[0]))].join(', ')] : e.y === p.elections.at(-1).y && CMS[h] ? ['Chief minister today', CMS[h][0]] : null;
  const idx = p.elections.findIndex(x => x.y === e.y), nav = (IE.packs.index.states.find(s => s.id === h)?.e) || IE.packs.index.ls;
  const facts = [['Seats', num(e.seats) + (e.full ? ` of ${e.full}` : '')], ['Majority', maj], e0.turnout && !region ? ['Turnout', pct(e0.turnout)] : null, lead, h === 'ls' ? ['Polling', L[0]] : isAP ? ['Polling', A[0]] : null].filter(Boolean);
  const rows = e.parties, maxV = Math.max(...rows.map(r => Math.max(r[2] || 0, 100 * r[1] / e.seats)));
  const pv = Object.fromEntries((prev?.parties || []).map(r => [r[0], r[1]]));
  const mg = e.s.map((s, i) => [i, margin(s)]).filter(x => x[1]), close = [...mg].sort((a, b) => a[1][0] - b[1][0]).slice(0, 8), big = [...mg].sort((a, b) => b[1][0] - a[1][0]).slice(0, 8);
  const contest = L => L.map(([i, m]) => { const s = e.s[i], c = s[S.c]; return `<li><button data-seat="${i}">${swatch(winner(e, s))}<span><b>${esc(s[S.name])}</b><small>${esc(c[0][0])} beat ${esc(c[1][0])}</small></span><span class="n">${num(m[0])}</span></button></li>`; }).join('');
  const opts = k => rows.filter(r => r[0] !== 'IND' && r[2]).slice().sort((a, b) => b[2] - a[2]).slice(0, 10).map((r, i) => `<option ${i === k ? 'selected' : ''}>${esc(r[0])}</option>`).join('');
  $('#main').innerHTML = `
  <section class="elec">
    <div class="head">
      <p class="where">${h === 'ls' ? `${ordinal(e0.no)} Lok Sabha` : `${esc(p.name)} assembly`}</p>
      <h1><span class="year">${e.y}</span><span class="line">${esc(title)}</span></h1>
      <p class="story">${esc(story)}</p>
      <dl class="facts">${facts.map(f => `<div><dt>${f[0]}</dt><dd>${esc(f[1])}</dd></div>`).join('')}</dl>
      ${chamberBar(e, fr ? [...fr.map(f => [f[0], f[3], f[2]]), ['Everyone else', e.seats - fr.reduce((a, f) => a + f[3], 0), '#8d8799']].filter(r => r[1]) : null)}
      ${fr ? `<p class="fronts">${fr.map(f => `<span><i class="sw" style="--c:${f[2]}"></i>${esc(f[0])} <b>${f[3]}</b></span>`).join('')}${e.seats > fr.reduce((a, f) => a + f[3], 0) ? `<span><i class="sw" style="--c:#8d8799"></i>Everyone else <b>${e.seats - fr.reduce((a, f) => a + f[3], 0)}</b></span>` : ''}</p>` : ''}
      <ol class="lead">${rows.filter(r => r[1]).slice(0, 5).map(r => `<li><button data-party="${esc(r[0])}" aria-pressed="${view.party === r[0]}"><i style="--c:${colorOf(r[0])}"></i><b>${r[1]}</b><span>${esc(partyName(r[0], e0))}</span><small>${r[2] == null ? '' : pct(r[2]) + ' of votes'}</small></button></li>`).join('')}</ol>
    </div>
    <div class="stagewrap">
      <div class="tools">
        ${e.map ? `<div class="seg" role="group" aria-label="Picture"><button data-shape="map" aria-pressed="${view.shape === 'map'}">Map</button><button data-shape="house" aria-pressed="${view.shape === 'house'}">Chamber</button></div>` : ''}
        <label>Colour by <select id="mode">${modes.map(m => `<option value="${m}" ${m === view.mode ? 'selected' : ''}>${MODES[m]}</option>`).join('')}</select></label>
        ${isAP && e0.R ? `<label>Area <select id="region"><option value="">Undivided state</option><option value="a" ${region === 'a' ? 'selected' : ''}>Today’s Andhra Pradesh</option><option value="t" ${region === 't' ? 'selected' : ''}>Today’s Telangana</option></select></label>` : ''}
        <button id="full">${document.documentElement.classList.contains('show') ? 'Exit full screen' : 'Full screen'}</button>
      </div>
      <div class="stage" id="stage">${e.map ? `<div class="zoom" ${view.shape === 'house' ? 'hidden' : ''}><button data-z="1.7" aria-label="Zoom in">+</button><button data-z=".59" aria-label="Zoom out">−</button><button data-z="0">Reset</button></div>` : ''}</div>
      <div class="legend" id="legend"></div>
      ${!e.map ? `<p class="aside">${e.y < 1977 ? 'No open map of these boundaries exists, so each seat is a dot in the chamber.' : 'The boundary files do not match this seat list closely enough to draw a fair map.'}</p>` : missing.length ? `<details class="aside"><summary>${plural(missing.length, 'seat')} not on this map</summary><p>${missing.map(s => `<button class="chip" data-seat="${e.s.indexOf(s)}">${swatch(winner(e, s))}${esc(s[S.name])}</button>`).join(' ')}</p></details>` : ''}
    </div>
  </section>
  ${e0.note ? `<p class="note">${esc(e0.note)}</p>` : ''}${e.full ? `<p class="note">The Commission’s report covers ${e.seats} of ${e.full} seats. The rest were won unopposed, polled later or left out of the report.</p>` : ''}
  <section class="block parties"><h2>Votes against seats</h2><p class="sub">The upper bar is the share of votes, the lower bar the share of seats. Choose a party to pick out its seats.</p>
    <table><thead><tr><th>Party</th><th class="n">Seats</th>${prev ? `<th class="n">Since ${prev.y}</th>` : ''}<th class="n">Votes</th><th class="n opt">Contested</th><th class="wide">Share of votes and of seats</th></tr></thead><tbody>${rows.map((r, i) => `<tr ${i > 9 ? 'class="more" hidden' : ''}><td>${r[1] ? `<button data-party="${esc(r[0])}" aria-pressed="${view.party === r[0]}">${swatch(r[0])}<b>${esc(r[0])}</b><small>${esc(partyName(r[0], e0) === r[0] ? '' : partyName(r[0], e0))}</small></button>` : `<span class="pt">${swatch(r[0])}<b>${esc(r[0])}</b><small>${esc(partyName(r[0], e0) === r[0] ? '' : partyName(r[0], e0))}</small></span>`}</td><td class="n"><b>${r[1]}</b></td>${prev ? `<td class="n">${delta(r[1] - (pv[r[0]] || 0))}</td>` : ''}<td class="n">${r[2] == null ? 'n/a' : pct(r[2], 2)}</td><td class="n opt">${num(r[3])}</td><td class="wide"><span class="vs" style="--c:${colorOf(r[0])}"><i style="width:${100 * (r[2] || 0) / maxV}%"></i><i style="width:${100 * 100 * r[1] / e.seats / maxV}%"></i></span></td></tr>`).join('')}</tbody></table>
    <p class="sub">${rows.length > 10 ? '<button id="more">Show every listed party</button> ' : ''}${e.rest[0] ? `${plural(e.rest[0], 'smaller party').replace('partys', 'parties')} shared ${pct(e.rest[1], 2)} and won nothing. ` : ''}${e0.nota && !region ? `None of the above: ${pct(e0.nota, 2)}.` : ''}</p>
  </section>
  ${mg.length > e.s.length * .7 ? `<section class="block whatif"><h2>What if some voters had switched?</h2><p class="sub">Move part of one party’s vote to another in every seat where both stood, then recount. This is arithmetic on the actual result, not a forecast.</p>
    <p class="sentence">Move <label><input type="range" id="wx" min="0" max="30" value="5" aria-label="Share of voters who switch"><output id="wo">5%</output></label> of <select id="wa" aria-label="From">${opts(1)}</select> votes to <select id="wb" aria-label="To">${opts(0)}</select></p><div id="wr"></div></section>` : ''}
  ${close.length ? `<section class="block pair"><div><h2>Closest contests</h2><ol class="contest">${contest(close)}</ol></div><div><h2>Biggest wins</h2><ol class="contest">${contest(big)}</ol></div></section>` : ''}
  <section class="block"><h2>Every seat</h2><div class="filter"><input id="sf" type="search" placeholder="Filter by seat, person, party or ${h === 'ls' ? 'state' : 'district'}" aria-label="Filter seats"><span id="sc"></span></div><div class="scroll"><table class="seats" id="seats"></table></div></section>
  <section class="dock" aria-label="All elections">
    <button id="prev" ${idx ? '' : 'disabled'} aria-label="Previous election">←</button>${columns(nav, e.y, y => `#/${h}/${y}`, 34)}<button id="next" ${idx < p.elections.length - 1 ? '' : 'disabled'} aria-label="Next election">→</button><button id="play">${playing ? 'Stop' : 'Play'}</button>
  </section>`;
  document.documentElement.dataset.house = h === 'ls' ? 'ls' : 'as'; cur = { p, e, e0, prev, h };
  const old = stage?.h === h ? stage : null, ghost = old?.cv; stage?.destroy(); stage = new Stage($('#stage')); stage.h = h; stage.label = i => label(i); stage.onpick = i => seatCard(i); repaint(false); if (old) { if (old.shapes && old.shapes === stage.shapes) { stage.z = old.z; stage.draw(); } if (ghost.width === stage.cv.width && ghost.height === stage.cv.height) stage.fadeFrom(ghost); } wire(); table();
  if (seatNo != null) { const i = e.s.findIndex(s => (h === 'ls' ? `${s[S.extra]}-${s[S.no]}` : String(s[S.no])) === seatNo); if (i >= 0) seatCard(i, true); }
}
function recount(e, a, b, x) { // seats by party after x% of a's votes go to b, using the listed candidates in each seat
  const n = {}; let moved = 0;
  for (const s of e.s) { const c = s[S.c], W = s[S.w]; let L = c.map(k => [e.P[k[1]], k[2]]); const i = L.findIndex(k => k[0] === a), j = L.findIndex(k => k[0] === b);
    if (margin(s) && a !== b && i >= 0 && j >= 0) { const v = L[i][1] * x / 100; L[i][1] -= v; L[j][1] += v; const w = L.reduce((p, q) => q[1] > p[1] ? q : p); if (w[0] !== e.P[c[0][1]]) moved++; n[w[0]] = (n[w[0]] || 0) + 1; }
    else for (let k = 0; k < W; k++) n[e.P[c[k]?.[1]]] = (n[e.P[c[k]?.[1]]] || 0) + 1; }
  return [Object.entries(n).sort((p, q) => q[1] - p[1]), moved];
}
function whatif() {
  if (!$('#wr')) return; const { e } = cur, x = +$('#wx').value, a = $('#wa').value, b = $('#wb').value, [L, moved] = recount(e, a, b, x), was = Object.fromEntries(e.parties.map(r => [r[0], r[1]])), maj = majority(e.seats); $('#wo').textContent = x + '%';
  $('#wr').innerHTML = `${chamberBar(e, L.map(r => [r[0], r[1], colorOf(r[0])]))}<p class="fronts">${L.slice(0, 6).map(r => `<span>${swatch(r[0])}${esc(r[0])} <b>${r[1]}</b> ${delta(r[1] - (was[r[0]] || 0))}</span>`).join('')}</p><p>${a === b ? 'Choose two different parties.' : `${plural(moved, 'seat')} would change hands. ${L[0][1] >= maj ? `${esc(L[0][0])} would have a majority alone.` : 'No party would have a majority alone.'}`}</p>`;
}
const ordinal = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const delta = d => d ? `<span class="${d > 0 ? 'up' : 'down'}">${d > 0 ? '+' : '−'}${Math.abs(d)}</span>` : '0';
function repaint(animate = true) {
  const { p, e, prev } = cur, col = paint(p, e, prev, view.mode), fr = view.mode === 'front' && frontsOf(p.id, e.y), rank = Object.fromEntries(e.parties.map((r, i) => [r[0], i]));
  const key = i => { const w = winner(e, e.s[i]); return fr ? (f => f < 0 ? 5e5 : f * 1e4)(fr.findIndex(f => f[1].includes(w))) + rank[w] : rank[w]; };
  const seats = [], own = []; e.s.forEach((s, i) => { const c = s[S.c]; for (let k = 0; k < Math.max(1, s[S.w]); k++) { seats.push({ color: k && view.mode === 'winner' ? colorOf(e.P[c[k][1]]) : col[i], shape: k ? 0 : s[S.shape] || 0, name: s[S.name] }); own.push([i, e.P[c[k]?.[1]]]); } });
  const order = own.map((_, k) => k).sort((a, b) => (fr ? key(own[a][0]) - key(own[b][0]) : rank[own[a][1]] - rank[own[b][1]]) || own[a][0] - own[b][0]);
  stage.own = own; stage.dim = view.party ? k => own[k][1] === view.party : null; const map = e.map ? cur.shapes = p.maps[e.map] : null;
  stage.set({ seats, order, shapes: map, view: view.shape, animate }); stage.cv.setAttribute('aria-label', `${p.name} ${e.y}. ${e.parties.slice(0, 4).map(r => `${r[0]} ${r[1]} seats`).join(', ')}. The full list is in the table below.`);
  const R = RAMP(), key2 = (c, t) => `<span><i class="sw" style="--c:${c}"></i>${t}</span>`;
  $('#legend').innerHTML = view.mode === 'margin' ? 'Winning margin, share of votes ' + ['under 2%', '2 to 5%', '5 to 10%', '10 to 20%', 'over 20%'].map((t, i) => key2(R[i], t)).join('') : view.mode === 'turnout' ? 'Turnout ' + ['under 50%', '50 to 60%', '60 to 70%', '70 to 80%', 'over 80%'].map((t, i) => key2(R[i], t)).join('')
    : view.mode === 'flip' ? `Seats won by a different party than in ${prev.y}, in the new winner’s colour ` + key2(css('--hollow2'), 'Held') : fr ? '' : e.parties.filter(r => r[1]).slice(0, 7).map(r => key2(colorOf(r[0]), esc(r[0]))).join('');
}
function label(k) {
  const { e, h } = cur, s = e.s[stage.own[k][0]], c = s[S.c], m = margin(s), top = c[0]?.[2] || 0, pl = place(h, e, s);
  return `<b class="tt">${esc(s[S.name])}</b>${pl && pl !== s[S.name] ? `<small>${esc(pl)}</small>` : ''}${top && s[S.w] === 1 && !s[S.free] ? `<ul>${c.slice(0, 3).map(x => `<li><span>${esc(x[0])} <small>${esc(e.P[x[1]])}</small></span><em>${pct(100 * x[2] / s[S.valid])}</em><i style="width:${100 * x[2] / top}%;--c:${colorOf(e.P[x[1]])}"></i></li>`).join('')}</ul>` : `<p>${swatch(stage.own[k][1])}${esc(stage.own[k][1])} ${esc(c.slice(0, s[S.w]).map(x => x[0]).join(', '))}</p>`}${m ? `<small>Won by ${num(m[0])} votes</small>` : s[S.free] ? '<small>Elected unopposed</small>' : ''}`;
}
function table(q = '') {
  const { e, h } = cur; q = q.trim().toLowerCase(); let n = 0; const hit = [];
  e.s.forEach((s, i) => { const c = s[S.c], w = winner(e, s); if (view.party && !c.slice(0, s[S.w]).some(x => e.P[x[1]] === view.party)) return; if (q && ![s[S.name], place(h, e, s), w, c[0]?.[0], c[1]?.[0]].join(' ').toLowerCase().includes(q)) return; n++; hit.push(i); });
  $('#sc').textContent = `${plural(n, 'constituency').replace('constituencys', 'constituencies')}${view.party ? ` won by ${view.party}` : ''}`;
  $('#seats').innerHTML = `<thead><tr><th>Seat</th><th>Winner</th><th>Runner-up</th><th class="n">Margin</th><th class="n opt">Turnout</th></tr></thead><tbody>${hit.map(i => { const s = e.s[i], c = s[S.c], m = margin(s), t = turnoutOf(s), W = c.slice(0, s[S.w]), r = c[s[S.w]]; return `<tr><td><button data-seat="${i}">${esc(s[S.name])}</button><small>${esc(place(h, e, s))}${s[S.res] ? (place(h, e, s) ? ' · ' : '') + ['', 'SC', 'ST'][s[S.res]] : ''}</small></td><td>${W.map(x => `${swatch(e.P[x[1]])}${esc(x[0])} <small>${esc(e.P[x[1]])}</small>`).join('<br>')}</td><td>${r ? `${swatch(e.P[r[1]])}${esc(r[0])} <small>${esc(e.P[r[1]])}</small>` : ''}</td><td class="n">${m ? num(m[0]) : s[S.free] ? 'Unopposed' : ''}</td><td class="n opt">${t ? pct(t) : ''}</td></tr>`; }).join('')}</tbody>`;
}
function seatCard(i, quiet) {
  const { p, e, h } = cur, idx = quiet || i >= e.s.length ? i : i, s = e.s[idx], c = s[S.c], max = Math.max(1, ...c.map(x => x[2])), rest = s[S.n] - c.length, shown = c.reduce((a, x) => a + x[2], 0), t = turnoutOf(s), m = margin(s);
  const past = s[S.shape] ? p.elections.filter(x => x.map === e.map || (h === 'ls' && x.map)).map(x => [x, x.s.find(q => q[S.shape] && String(q[S.shape]).replace(/^[pq]/, '') === String(s[S.shape]).replace(/^[pq]/, ''))]).filter(x => x[1]) : [];
  const ap = h === 'ap' && s[S.shape] ? p.elections.filter(x => x.y >= 2009).map(x => [x, x.s.find(q => q[S.reg] === 'a' && q[S.no] === (x.y < 2019 ? 119 : 0) + (e.y < 2019 ? s[S.no] - 119 : s[S.no]))]).filter(x => x[1]) : []; const hist = h === 'ap' && e.y >= 2009 && s[S.reg] === 'a' ? ap : past;
  const others = s[S.valid] - shown - s[S.nota];
  $('#seat').innerHTML = `<form method="dialog"><button aria-label="Close">Close</button></form>
    <p class="where">${esc([place(h, e, s), h === 'ls' ? '' : p.name].filter(Boolean).join(', '))} · ${e.y}</p><h2>${esc(s[S.name])}</h2>
    <p class="sub">${[`Seat ${s[S.no]}`, ['', 'Reserved for Scheduled Castes', 'Reserved for Scheduled Tribes'][s[S.res]], s[S.w] > 1 ? `Elected ${s[S.w]} members` : '', s[S.el] ? `${num(s[S.el])} electors` : '', t ? `${pct(t)} turnout` : ''].filter(Boolean).join(' · ')}</p>
    ${s[S.free] ? '<p>Elected unopposed, or the report gives no vote count.</p>' : m ? `<p class="won">Won by <b>${num(m[0])}</b> votes, ${pct(m[1])} of those cast.</p>` : ''}
    <ol class="cands">${c.map((x, k) => `<li ${k < s[S.w] ? 'class="win"' : ''}><span>${swatch(e.P[x[1]])}<b>${esc(x[0])}</b> <small title="${esc(partyName(e.P[x[1]], cur.e0))}">${esc(e.P[x[1]])}</small></span><span class="n">${x[2] ? num(x[2]) : ''} <small>${x[2] && s[S.valid] ? pct(100 * x[2] / s[S.valid]) : ''}</small></span><i style="width:${100 * x[2] / max}%;--c:${colorOf(e.P[x[1]])}"></i></li>`).join('')}</ol>
    <p class="sub">${rest > 0 ? `${plural(rest, 'other candidate')}: ${num(Math.max(0, others))} votes. ` : ''}${s[S.nota] ? `None of the above: ${num(s[S.nota])}.` : ''}</p>
    ${hist.length > 1 ? `<h3>This seat over time</h3><table class="hist"><tbody>${hist.map(([x, q]) => { const mm = margin(q); return `<tr ${x.y === e.y ? 'class="now"' : ''}><td>${x.y}</td><td>${swatch(winner(x, q))}${esc(q[S.c][0][0])} <small>${esc(winner(x, q))}</small></td><td class="n">${mm ? num(mm[0]) : ''}</td></tr>`; }).join('')}</tbody></table><p class="sub">Only elections fought on the same boundaries are listed. The last column is the margin.</p>` : ''}`;
  const k = stage.own.findIndex(o => o[0] === idx); stage.focus(k); const D = $('#seat'); if (!D.open) D.showModal(); D.scrollTop = 0;
}
function wire() {
  const M = $('#main'); M.onclick = ev => {
    const b = ev.target.closest('button'); if (!b || !cur) return; const d = b.dataset;
    if (d.shape) { view.shape = d.shape; $$('[data-shape]').forEach(x => x.setAttribute('aria-pressed', x === b)); if ($('.zoom')) $('.zoom').hidden = d.shape === 'house'; stage.goto(d.shape); }
    else if (d.z) { if (+d.z) stage.zoom(+d.z); else { stage.z = { k: 1, x: 0, y: 0 }; stage.draw(); } }
    else if (d.seat) seatCard(+d.seat);
    else if (d.party) { view.party = view.party === d.party ? null : d.party; $$('[data-party]').forEach(x => x.setAttribute('aria-pressed', x.dataset.party === view.party)); repaint(); table($('#sf').value); }
    else if (b.id === 'more') { $$('tr.more').forEach(r => r.hidden = false); b.remove(); }
    else if (b.id === 'full') show(); else if (b.id === 'prev') step(-1); else if (b.id === 'next') step(1); else if (b.id === 'play') play();
  };
  stage.onpick = k => seatCard(stage.own[k][0]);
  $('#mode').onchange = ev => { view.mode = ev.target.value; repaint(); }; if ($('#region')) $('#region').onchange = ev => { view.region = ev.target.value; election(cur.p, cur.e0); };
  for (const k of ['wx', 'wa', 'wb']) if ($('#' + k)) $('#' + k).oninput = whatif; whatif();
  let w; $('#sf').oninput = ev => { clearTimeout(w); w = setTimeout(() => table(ev.target.value), 120); };
  const a = $('.cols [aria-current]'); if (a) { const o = $('.cols'); o.scrollLeft = a.offsetLeft - o.clientWidth / 2; }
}
function show(on = !document.documentElement.classList.contains('show')) { // the picture and the years, nothing else
  document.documentElement.classList.toggle('show', on); if ($('#full')) $('#full').textContent = on ? 'Exit full screen' : 'Full screen'; scrollTo(0, 0);
  if (on) document.documentElement.requestFullscreen?.().catch(() => {}); else if (document.fullscreenElement) document.exitFullscreen();
}
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && document.documentElement.classList.contains('show')) show(false); });
function step(d) { const L = cur.p.elections, i = L.findIndex(x => x.y === cur.e0.y) + d; if (L[i]) location.replace(`#/${cur.h}/${L[i].y}`); return !!L[i + d]; }
function play() { if (playing) { clearInterval(playing); playing = 0; $('#play') && ($('#play').textContent = 'Play'); return; } const L = cur.p.elections; if (cur.e0.y === L.at(-1).y) location.replace(`#/${cur.h}/${L[0].y}`); playing = setInterval(() => { if (!cur || !step(1)) play(); }, 2400); $('#play').textContent = 'Stop'; }
