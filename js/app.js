/* Routes, search, keys, theme */
const PAGES = { states: 'States', parties: 'Parties', records: 'Records', sources: 'Sources' }; let token = 0;
async function route(keep) {
  keep = keep === true; const from = scrollY, my = ++token, [a = '', b, c] = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent), M = $('#main'), wait = t => { M.innerHTML = `<p class="loading">Loading ${esc(t)}…</p>`; }; tip.hide(); if ($('#seat').open) $('#seat').close();
  if (a === 'andhra') return location.replace('#/ap'); if (counting) stopCount(false);
  try {
    await load('index'); if (my !== token) return; const known = !a || PAGES[a] || a === 'ls' || IE.packs.index.states.some(s => s.id === a); if (!known) return location.replace('#/');
    const full = (a === 'ls' || !PAGES[a]) && a && (b || a === 'ls'); if (playing && !(full && cur?.h === a)) play(); if (!full) { cur = null; M.onclick = null; document.documentElement.classList.remove('show'); if (document.fullscreenElement) document.exitFullscreen(); }
    if (!a) { if (!IE.packs.ls) wait('the maps'); await Promise.all([load('ls'), load('extra')]); if (my !== token) return; document.documentElement.dataset.house = 'ls'; home(); }
    else if (PAGES[a]) { if (a === 'records') await load('extra'); if (my !== token) return; document.documentElement.dataset.house = 'ls'; ({ states, parties: () => parties(b), records, sources })[a](); }
    else { if (!IE.packs[a]) wait(nameOf(a)); const p = await load(a); if (my !== token) return; if (!full) { document.documentElement.dataset.house = 'as'; state(p); } else { const e = p.elections.find(x => x.y === +b) || p.elections.at(-1); if (cur?.h !== a) { view.party = null; view.region = ''; } const stay = cur?.h === a; election(p, e, c); if (stay && !c) keep = true; } }
    scrollTo(0, keep ? from : 0); const nav = !a ? '' : PAGES[a] ? a : a === 'ls' ? 'ls' : 'states'; $$('[data-nav]').forEach(n => n.dataset.nav === nav ? n.setAttribute('aria-current', 'page') : n.removeAttribute('aria-current')); document.title = (!a ? '' : (PAGES[a] || nameOf(a)) + (full ? ` ${cur.e0.y}` : '') + ' | ') + 'India Elections';
  } catch (err) { console.error(err); if (my === token) M.innerHTML = '<p class="loading">That page did not load. Check that the packs folder sits next to index.html, then reload.</p>'; }
}
addEventListener('hashchange', route);
/* search: every state, party and current seat */
const q = $('#q'), hits = $('#hits'); let found = [], at = -1;
function search() {
  const t = q.value.trim().toLowerCase(), I = IE.packs.index; at = -1; if (t.length < 2 || !I) { hits.hidden = true; q.setAttribute('aria-expanded', false); return; }
  const score = s => { s = s.toLowerCase(); return s === t ? -1 : s.startsWith(t) ? 0 : s.includes(' ' + t) ? 1 : s.includes(t) ? 2 : 9; }, out = [];
  for (const s of I.states) { const k = score(s.name); if (k < 9) out.push([k - 2, s.name, 'State', `#/${s.id}`]); }
  for (const c of Object.keys(PARTY_COLOR)) if (c !== 'NOTA' && c !== 'IND') { const k = Math.min(score(c), score(partyName(c))); if (k < 9) out.push([k, partyName(c), c, `#/parties/${encodeURIComponent(c)}`]); }
  for (const [h, y, no, n, who, party] of IE.packs.extra?.find || []) { const k = Math.min(score(n), score(person(who)) + .5); if (k < 9) out.push([k + .2, n, `${nameOf(h)}, ${person(who)} (${party})`, `#/${h}/${y}/${no}`]); }
  found = out.sort((a, b) => a[0] - b[0] || a[1].length - b[1].length).slice(0, 9); hits.innerHTML = found.length ? found.map((f, i) => `<li role="option" id="h${i}" data-i="${i}"><b>${esc(f[1])}</b><small>${esc(f[2])}</small></li>`).join('') : '<li class="none">Nothing found. Try a shorter spelling.</li>'; hits.hidden = false; q.setAttribute('aria-expanded', true);
}
const choose = i => { if (!found[i]) return; hits.hidden = true; q.value = ''; q.blur(); q.setAttribute('aria-expanded', false); location.hash = found[i][3]; };
q.addEventListener('focus', () => load('extra').then(search)); q.addEventListener('input', search); hits.addEventListener('pointerdown', ev => { const l = ev.target.closest('[data-i]'); if (l) { ev.preventDefault(); choose(+l.dataset.i); } }); q.addEventListener('blur', () => { hits.hidden = true; q.setAttribute('aria-expanded', false); });
q.addEventListener('keydown', ev => { if ((ev.key === 'ArrowDown' || ev.key === 'ArrowUp') && found.length) { ev.preventDefault(); at = (at + (ev.key === 'ArrowDown' ? 1 : -1) + found.length + (at < 0 && ev.key === 'ArrowUp' ? 1 : 0)) % found.length; $$('li', hits).forEach((l, i) => l.setAttribute('aria-selected', i === at)); q.setAttribute('aria-activedescendant', 'h' + at); } else if (ev.key === 'Enter') choose(Math.max(0, at)); else if (ev.key === 'Escape') q.blur(); });
addEventListener('keydown', ev => { if (ev.target.matches('input,select,textarea') || ev.metaKey || ev.ctrlKey || ev.altKey || $('#seat').open) return; if (ev.key === '/') { ev.preventDefault(); q.focus(); } else if (ev.key === 'Escape' && document.documentElement.classList.contains('show')) show(false); else if (cur && ev.key === 'f') show(); else if (cur && ev.key === 'r' && $('#count')) count(); else if (cur && ev.key === 'ArrowLeft') step(-1); else if (cur && ev.key === 'ArrowRight') step(1); });
$('#seat').addEventListener('click', ev => { if (ev.target === ev.currentTarget || ev.target.closest('a')) ev.currentTarget.close(); }); $('#seat').addEventListener('close', () => { if (stage) { stage.pick = -1; if (stage.rest != null) { stage.inset.r = stage.rest; stage.rest = null; } stage.wake(); } });
const themeBtn = $('#theme'), root = document.documentElement, dark = () => root.dataset.theme === 'dark', mark = () => { themeBtn.textContent = dark() ? 'Light' : 'Dark'; };
themeBtn.onclick = () => { root.dataset.theme = dark() ? 'light' : 'dark'; try { localStorage.setItem('ie-theme', root.dataset.theme); } catch {} mark(); route(true); }; mark(); document.fonts?.ready.then(() => stage?.wake()); route();
