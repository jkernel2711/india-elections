/* The stage draws one election twice over: as a map, and as a chamber with one dot per seat. Switching flies every seat from its place on the map to its place in the House. */
class Stage {
  constructor(box) {
    this.box = box; this.cv = document.createElement('canvas'); this.cv.setAttribute('role', 'img'); box.append(this.cv); this.g = this.cv.getContext('2d');
    this.t = 1; this.z = { k: 1, x: 0, y: 0 }; this.hover = -1; this.pick = -1; this.dim = null; this.ptr = new Map();
    this.ro = new ResizeObserver(() => this.size()); this.ro.observe(box); this.bind();
  }
  /* the picture being replaced fades out over the new one, so a change of year reads as change, not as a cut */
  fadeFrom(cv) {
    if (calm() || !cv?.width) return; const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; c.getContext('2d').drawImage(cv, 0, 0); this.ghost = c; const t0 = performance.now();
    const f = n => { if (this.dead) return; this.ga = 1 - (n - t0) / 650; if (this.ga <= 0) this.ghost = null; this.draw(); if (this.ghost) requestAnimationFrame(f); }; this.ga = 1; requestAnimationFrame(f);
  }
  names(ink, ground) { // seat names, once there is room for them
    const { g, W, H, z, seats } = this, room = Math.sqrt(this.m.s * this.m.s * this.shapes.w * this.shapes.h * .4 / seats.length) * z.k; if (room < 62) return;
    g.font = '600 13px Anek, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 3.5; g.strokeStyle = ground; g.fillStyle = ink; const used = [];
    for (const s of seats) { const q = s.name && this.shapes.s[s.shape]; if (!q) continue; const x = z.x + (this.m.x + q[1] * this.m.s) * z.k, y = z.y + (this.m.y + q[2] * this.m.s) * z.k; if (x < 0 || y < 0 || x > W || y > H) continue;
      const w = g.measureText(s.name).width / 2 + 4; if (used.some(u => Math.abs(u[0] - x) < u[2] + w && Math.abs(u[1] - y) < 17)) continue; used.push([x, y, w]); g.strokeText(s.name, x, y); g.fillText(s.name, x, y); }
  }
  destroy() { this.ro.disconnect(); cancelAnimationFrame(this.raf); this.dead = true; }
  set({ seats, shapes, order, view, animate }) { // seats: [{i,color,shape}] in row order; order: indices left to right in the chamber
    const old = this.seats, sameMap = shapes === this.shapes; this.seats = seats; this.order = order;
    if (!sameMap) { this.shapes = shapes; this.paths = {}; if (shapes) for (const k in shapes.s) this.paths[k] = new Path2D(shapes.s[k][0]); this.back = shapes?.x?.map(d => new Path2D(d)) || []; this.z = { k: 1, x: 0, y: 0 }; }
    this.layout(); this.goto(shapes ? view : 'house', animate && !!old);
  }
  goto(view, animate = true) {
    const to = view === 'house' ? 1 : 0; this.view = view; if (this.to === to && this.t === to) return this.draw();
    this.to = to; cancelAnimationFrame(this.raf); if (!animate || calm()) { this.t = to; return this.draw(); }
    if (to) this.z = { k: 1, x: 0, y: 0 };
    const from = this.t, t0 = performance.now(), D = 950; const step = n => { if (this.dead) return; const u = Math.min(1, (n - t0) / D); this.t = from + (to - from) * u; this.draw(); if (u < 1) this.raf = requestAnimationFrame(step); }; this.raf = requestAnimationFrame(step);
  }
  size() {
    const w = this.box.clientWidth, h = this.box.clientHeight; if (!w || !h) return; const d = Math.min(devicePixelRatio || 1, 2.5);
    this.W = w; this.H = h; this.d = d; this.cv.width = w * d; this.cv.height = h * d; if (this.seats) { this.layout(); this.draw(); }
  }
  layout() {
    if (!this.W) return this.size(); const { W, H, seats } = this, N = seats.length, pad = 14;
    if (this.shapes) { const s = Math.min((W - pad * 2) / this.shapes.w, (H - pad * 2) / this.shapes.h); this.m = { s, x: (W - this.shapes.w * s) / 2, y: (H - this.shapes.h * s) / 2 }; }
    // chamber: concentric half rings; each ring holds seats in proportion to its length
    let rows = Math.max(3, Math.round(Math.sqrt(N / 3.1))); const R = Math.min(W / 2 - pad, H - pad * 2 - 6), r0 = R * .36, gap = (R - r0) / rows, L = [];
    for (let i = 0; i < rows; i++) L.push(r0 + gap * (i + .5));
    const sum = L.reduce((a, b) => a + b, 0), n = L.map(r => Math.floor(N * r / sum)); let left = N - n.reduce((a, b) => a + b, 0); for (let i = rows - 1; left > 0; i = (i || rows) - 1, left--) n[i]++;
    const spot = []; L.forEach((r, i) => { for (let j = 0; j < n[i]; j++) { const a = n[i] === 1 ? Math.PI / 2 : Math.PI - Math.PI * j / (n[i] - 1); spot.push([a, r]); } }); spot.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
    const cy = Math.min(H - pad - 8, (H + R) / 2); this.dot = Math.max(1.6, Math.min(gap * .43, Math.PI * L[0] / Math.max(1, n[0]) * .44));
    this.house = []; this.order.forEach((i, k) => { const [a, r] = spot[k]; this.house[i] = [W / 2 + Math.cos(a) * r, cy - Math.sin(a) * r]; });
    let lost = 0; this.land = seats.map(s => { const g = s.shape && this.shapes?.s[s.shape]; return g ? [this.m.x + g[1] * this.m.s, this.m.y + g[2] * this.m.s] : this.shapes ? [pad + 8 + lost++ * 9, H - 10] : null; });
  }
  draw() {
    const { g, W, H, d, t, seats, z } = this; if (!W || !seats) return; const ink = css('--ink'), ground = css('--ground'), hollow = css('--hollow');
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); const mapA = Math.max(0, 1 - t * 2.2);
    if (this.shapes && mapA > 0) {
      const s = this.m.s * z.k; g.save(); g.globalAlpha = mapA; g.translate(z.x + this.m.x * z.k, z.y + this.m.y * z.k); g.scale(s, s); g.lineJoin = 'round';
      g.fillStyle = hollow; for (const p of this.back) g.fill(p);
      if (!this.back.length) { const used = new Set(seats.map(x => x.shape)); for (const k in this.paths) if (!used.has(k)) g.fill(this.paths[k]); }
      g.lineWidth = Math.min(1.1, .55 + z.k * .08) / s; g.strokeStyle = ground;
      seats.forEach((x, i) => { const p = this.paths[x.shape]; if (!p) return; g.globalAlpha = mapA * (this.dim && !this.dim(i) ? .13 : 1); g.fillStyle = x.color; g.fill(p); g.stroke(p); });
      g.globalAlpha = mapA; if (this.back.length) { g.strokeStyle = ink; g.lineWidth = .5 / s; g.globalAlpha = mapA * .45; for (const p of this.back) g.stroke(p); g.globalAlpha = mapA; }
      for (const [i, w] of [[this.hover, 2], [this.pick, 3]]) { const p = i >= 0 && this.paths[seats[i]?.shape]; if (p) { g.strokeStyle = ink; g.lineWidth = w / s; g.stroke(p); } }
      g.restore(); if (t === 0) this.names(ink, ground);
    }
    if (t > 0) {
      const N = seats.length; for (let k = 0; k < N; k++) {
        const i = this.order[k], a = this.land[i], b = this.house[i]; if (!b) continue; const lag = this.shapes ? k / N * .35 : 0; let u = Math.max(0, Math.min(1, (t - lag) / .65)); u = u < .5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2;
        const x = a ? a[0] + (b[0] - a[0]) * u : b[0], y = a ? a[1] + (b[1] - a[1]) * u - Math.sin(u * Math.PI) * 26 : b[1], r = this.dot * (a ? .45 + .55 * u : 1);
        g.globalAlpha = Math.min(1, t * 5) * (this.dim && !this.dim(i) ? .15 : 1); g.fillStyle = seats[i].color; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
        if (i === this.hover || i === this.pick) { g.globalAlpha = 1; g.strokeStyle = ink; g.lineWidth = i === this.pick ? 2.5 : 1.5; g.beginPath(); g.arc(x, y, r + 2, 0, 7); g.stroke(); }
      }
      g.globalAlpha = 1;
    }
    if (this.ghost) { g.globalAlpha = Math.max(0, this.ga); g.drawImage(this.ghost, 0, 0, W, H); g.globalAlpha = 1; }
  }
  at(x, y) {
    if (this.t >= .99) { let best = -1, bd = (this.dot * 1.7) ** 2; this.house.forEach((p, i) => { const q = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (q < bd) { bd = q; best = i; } }); return best; }
    if (this.t > .01 || !this.shapes) return -1; const s = this.m.s * this.z.k, X = (x - this.z.x - this.m.x * this.z.k) / s, Y = (y - this.z.y - this.m.y * this.z.k) / s;
    this.g.setTransform(1, 0, 0, 1, 0, 0); for (let i = 0; i < this.seats.length; i++) { const p = this.paths[this.seats[i].shape]; if (p && this.g.isPointInPath(p, X, Y)) return i; }
    return -1;
  }
  zoom(f, x = this.W / 2, y = this.H / 2) { if (this.view === 'house') return; const z = this.z, k = Math.max(1, Math.min(24, z.k * f)); f = k / z.k; z.x = x - (x - z.x) * f; z.y = y - (y - z.y) * f; z.k = k; this.clamp(); this.draw(); }
  clamp() { const z = this.z, { W, H } = this; z.x = Math.min(0, Math.max(W - W * z.k, z.x)); z.y = Math.min(0, Math.max(H - H * z.k, z.y)); }
  focus(i) { const g = this.shapes?.s[this.seats[i]?.shape]; this.pick = i; if (g && this.view === 'map') { const k = Math.max(this.z.k, this.seats.length > 100 ? 4 : 2); this.z = { k, x: this.W * (innerWidth > 920 ? .25 : .5) - (this.m.x + g[1] * this.m.s) * k, y: this.H / 2 - (this.m.y + g[2] * this.m.s) * k }; this.clamp(); } this.draw(); }
  bind() {
    const c = this.cv, pos = e => { const b = c.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    c.addEventListener('pointerdown', e => { this.ptr.set(e.pointerId, pos(e)); this.moved = 0; if (this.view === 'map' && (this.z.k > 1 || this.ptr.size > 1)) c.setPointerCapture(e.pointerId); });
    c.addEventListener('pointermove', e => {
      const p = pos(e), q = this.ptr.get(e.pointerId);
      if (q && this.view === 'map') {
        const dx = p[0] - q[0], dy = p[1] - q[1]; this.moved += Math.abs(dx) + Math.abs(dy);
        if (this.ptr.size === 2) { const o = [...this.ptr].find(([k]) => k !== e.pointerId)[1], a = Math.hypot(q[0] - o[0], q[1] - o[1]), b = Math.hypot(p[0] - o[0], p[1] - o[1]); if (a > 0) this.zoom(b / a, (p[0] + o[0]) / 2, (p[1] + o[1]) / 2); }
        else if (this.z.k > 1) { this.z.x += dx; this.z.y += dy; this.clamp(); this.draw(); }
        this.ptr.set(e.pointerId, p); if (this.moved > 6) { tip.hide(); return; }
      }
      const i = this.at(...p); if (i !== this.hover) { this.hover = i; this.draw(); c.style.cursor = i >= 0 ? 'pointer' : this.z.k > 1 ? 'grab' : ''; }
      if (i >= 0 && e.pointerType !== 'touch') tip.show(this.label(i), e.clientX, e.clientY); else tip.hide();
    });
    const up = e => { this.ptr.delete(e.pointerId); };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('pointerleave', () => { if (this.hover >= 0) { this.hover = -1; this.draw(); } tip.hide(); });
    c.addEventListener('click', e => { if (this.moved > 6) return; const i = this.at(...pos(e)); if (i >= 0) this.onpick(i); });
    c.addEventListener('wheel', e => { if (this.view !== 'map' || !(e.ctrlKey || e.metaKey || this.z.k > 1)) return; e.preventDefault(); this.zoom(Math.exp(-e.deltaY * (e.ctrlKey ? .012 : .0022)), ...pos(e)); }, { passive: false });
    c.addEventListener('dblclick', e => this.zoom(2, ...pos(e)));
  }
}
