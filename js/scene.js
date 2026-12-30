/* The stage. One WebGL scene draws an election three ways: a relief map, one equal disc per seat, and the House itself.
   Every seat keeps its identity between them, so changing the view or the year moves seats instead of cutting to a new picture. */
const GLSL_HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DShadow;
`;
const VS_OUT = `out vec3 vN; out vec3 vC; out vec3 vW; out float vH; flat out float vI; uniform mat4 uVP; uniform sampler2D uT;
void item(float i, out vec4 a, out vec4 b) { a = texelFetch(uT, ivec2(int(i), 0), 0); b = texelFetch(uT, ivec2(int(i), 1), 0); }
`;
const SHADERS = {
  top: `in vec2 p; in float i;
void main() { vec4 a, b; item(i, a, b); vec3 w = vec3(b.xy + (p - b.xy) * b.z, a.w); vN = vec3(0, 0, 1); vC = a.rgb; vW = w; vH = 2.; vI = b.w; gl_Position = b.z < .002 ? vec4(2, 2, 2, 1) : uVP * vec4(w, 1); }`,
  wall: `in vec2 q; in vec4 e; in float i;
void main() { vec4 a, b; item(i, a, b); vec2 p = mix(e.xy, e.zw, q.x), d = normalize(e.zw - e.xy + 1e-7); vec3 w = vec3(b.xy + (p - b.xy) * b.z, a.w * q.y); vN = vec3(d.y, -d.x, 0); vC = a.rgb; vW = w; vH = q.y; vI = b.w; gl_Position = b.z < .002 ? vec4(2, 2, 2, 1) : uVP * vec4(w, 1); }`,
  line: `in vec2 q; in vec4 e; in float i; in float k; uniform vec2 uPx; uniform vec3 uInk; uniform vec2 uWide;
void main() { vec4 a, b; item(i, a, b); vec4 A = uVP * vec4(b.xy + (e.xy - b.xy) * b.z, a.w, 1), B = uVP * vec4(b.xy + (e.zw - b.xy) * b.z, a.w, 1);
  vec2 s = (B.xy / B.w - A.xy / A.w) * uPx; vec2 d = length(s) < 1e-5 ? vec2(1, 0) : normalize(s); vec4 c = mix(A, B, q.x); c.xy += (vec2(-d.y, d.x) * (q.y - .5) + d * (q.x - .5) * .7) * (uWide.x + uWide.y * k) / uPx * 2. * c.w; c.z -= .0006 * c.w;
  vN = vec3(0); vC = uInk; vW = vec3(0); vH = 0.; vI = 0.; gl_Position = b.z < .05 ? vec4(2, 2, 2, 1) : c; }`,
  puck: `in vec3 p; in vec3 n; in vec4 a; in vec4 b; in float id;
void main() { vec3 w = vec3(a.xy + p.xy * a.w, a.z + (p.z > .5 ? b.w - (1. - p.z) * a.w * .9 : 0.)); vN = n; vC = b.rgb; vW = w; vH = p.z > .5 ? 2. : 0.; vI = id; gl_Position = a.w < .002 ? vec4(2, 2, 2, 1) : uVP * vec4(w, 1); }`,
  floor: `in vec2 p; void main() { vN = vec3(0, 0, 1); vC = vec3(0); vW = vec3(p * 30., 0); vH = 0.; vI = 0.; gl_Position = uVP * vec4(vW, 1); }`
};
const FS = `in vec3 vN; in vec3 vC; in vec3 vW; in float vH; flat in float vI; out vec4 o;
uniform int uPass; uniform highp sampler2DShadow uS; uniform mat4 uLP; uniform vec3 uL; uniform float uShade;
float lit() { vec4 q = uLP * vec4(vW + vN * .02, 1); vec3 s = q.xyz * .5 + .5; s.z -= .0012; float a = 0.; for (int x = -2; x <= 2; x++) for (int y = -2; y <= 2; y++) a += texture(uS, vec3(s.xy + vec2(x, y) * 1.1 / 2048., s.z)); return a / 25.; }
void main() {
  if (uPass == 1) { int i = int(vI + .5); o = vec4(float(i & 255) / 255., float((i >> 8) & 255) / 255., 0, 1); return; }
  if (uPass == 2) { o = vec4(1); return; }
  if (uPass == 3) { float f = smoothstep(16., 7., length(vW.xy)); o = vec4(0, 0, 0, (1. - lit()) * uShade * f); return; }
  if (uPass == 4) { o = vec4(vC, 1); return; }
  vec3 n = normalize(vN); float d = max(dot(n, uL), 0.), s = lit();
  float up = smoothstep(.2, .95, n.z), wall = (.6 + .3 * d * s) * mix(.74, 1., clamp(vH, 0., 1.)), roof = mix(.7, 1., s);
  o = vec4(vC * mix(wall, roof, up), 1);
}`;
const M4 = {
  mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; },
  move: (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]),
  rx(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); },
  rz(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); },
  persp(f, asp, n, r, ox, oy) { const t = 1 / Math.tan(f / 2); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, -ox, -oy, (r + n) / (n - r), -1, 0, 0, 2 * r * n / (n - r), 0]); },
  ortho: (s, n, f) => new Float32Array([1 / s, 0, 0, 0, 0, 1 / s, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1])
};
const ease = u => u <= 0 ? 0 : u >= 1 ? 1 : u < .5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2;
const SPAN = 10, BASE = .1; // the longer side of every map is SPAN units
const HOME = { map: { yaw: -.16, pitch: .62 }, equal: { yaw: -.16, pitch: .62 }, house: { yaw: 0, pitch: .7 } };

/* a map outline is a list of rings: "M x y l dx dy ... z" */
function rings(d) {
  return d.split('z').filter(x => x.length > 3).map(r => { const n = r.replace('M', '').split(/l| /).filter(Boolean).map(Number), out = [[n[0], n[1]]]; let x = n[0], y = n[1]; for (let i = 2; i < n.length; i += 2) { if (!n[i] && !n[i + 1]) continue; out.push([x += n[i], y += n[i + 1]]); } const a = out[0], b = out.at(-1); if (out.length > 3 && Math.hypot(a[0] - b[0], a[1] - b[1]) < .06) out.pop(); return out; }).filter(r => r.length > 2);
}
const areaOf = r => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return a / 2; };
const inside = (p, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
const RGB = {}, rgbBox = document.createElement('canvas').getContext('2d');
function rgb(c) { if (RGB[c]) return RGB[c]; rgbBox.fillStyle = '#000'; rgbBox.fillStyle = c; const h = rgbBox.fillStyle; return RGB[c] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255); }

class Scene {
  constructor() {
    this.el = document.createElement('div'); this.el.className = 'scene'; this.cv = document.createElement('canvas'); this.cv.setAttribute('role', 'img'); this.cv.tabIndex = 0; this.txt = document.createElement('canvas'); this.txt.className = 'names'; this.txt.setAttribute('aria-hidden', true); this.tag = document.createElement('div'); this.tag.className = 'count'; this.el.append(this.cv, this.txt, this.tag);
    this.g2 = this.txt.getContext('2d'); this.inset = { l: 0, r: 0, t: 0, b: 0 }; this.cam = { yaw: -.16, pitch: .62, zoom: 1, x: 0, y: 0, d: 30 }; this.to = { ...this.cam }; this.view = 'map'; this.items = []; this.pucks = []; this.hover = -1; this.pick = -1; this.meshes = new Map(); this.ptr = new Map(); this.sway = false; this.slab = 1; this.rise = 1; this.label = () => ''; this.onpick = () => {};
    const gl = this.gl = this.cv.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true }); if (gl) this.setup(); else this.g = this.cv.getContext('2d');
    this.cv.addEventListener('webglcontextlost', e => e.preventDefault()); this.cv.addEventListener('webglcontextrestored', () => { this.meshes.clear(); this.setup(); if (this.map) this.mesh = this.build(this.map, this.groups); this.wake(); });
    new ResizeObserver(() => this.size()).observe(this.el); this.bind(); this.tick = this.tick.bind(this);
  }
  setup() {
    const gl = this.gl, make = (t, s) => { const h = gl.createShader(t); gl.shaderSource(h, GLSL_HEAD + s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); return h; };
    this.prog = {}; for (const k in SHADERS) { const p = gl.createProgram(); gl.attachShader(p, make(gl.VERTEX_SHADER, VS_OUT + SHADERS[k])); gl.attachShader(p, make(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } this.prog[k] = { p, u, a: n => gl.getAttribLocation(p, n) }; }
    this.tex = gl.createTexture(); this.quad = this.buf(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]));
    // a disc with a softened rim, seen from above and from the side
    const V = [], N = 28, ring = [[0, 1, 0, 1], [.86, 1, 0, 1], [1, .86, .75, .66], [1, .84, 1, 0], [1, 0, 1, 0]]; for (let r = 0; r < ring.length - 1; r++) for (let i = 0; i < N; i++) { const c = [[r, i], [r + 1, i], [r + 1, i + 1], [r, i], [r + 1, i + 1], [r, i + 1]]; for (const [k, j] of c) { const [R, z, n, m] = ring[k], a = j / N * Math.PI * 2; V.push(Math.cos(a) * R, Math.sin(a) * R, z, Math.cos(a) * n, Math.sin(a) * n, m); } }
    this.disc = this.buf(new Float32Array(V)); this.discN = V.length / 6; this.inst = gl.createBuffer(); this.pvao = gl.createVertexArray(); gl.bindVertexArray(this.pvao); this.attr('puck', 'p', this.disc, 3, 24, 0); this.attr('puck', 'n', this.disc, 3, 24, 12); this.attr('puck', 'a', this.inst, 4, 36, 0, 1); this.attr('puck', 'b', this.inst, 4, 36, 16, 1); this.attr('puck', 'id', this.inst, 1, 36, 32, 1);
    this.fvao = gl.createVertexArray(); gl.bindVertexArray(this.fvao); this.attr('floor', 'p', this.buf(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])), 2, 8, 0);
    this.stex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.stex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, 2048, 2048, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.sfb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.sfb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.stex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    this.ifb = gl.createFramebuffer(); this.irb = gl.createRenderbuffer(); this.idb = gl.createRenderbuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.enable(gl.DEPTH_TEST);
    const L = [-.42, .3, .86], n = Math.hypot(...L); this.L = L.map(x => x / n); this.LP = M4.mul(M4.ortho(8.4, 1, 40), M4.mul(M4.move(0, 0, -20), M4.mul(M4.rx(-Math.acos(this.L[2])), M4.rz(-(Math.atan2(this.L[1], this.L[0]) + Math.PI / 2)))));
  }
  buf(d) { const gl = this.gl, b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); return b; }
  attr(prog, name, b, n, stride, off, div = 0) { const gl = this.gl, l = this.prog[prog].a(name); if (l < 0) return; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, stride, off); gl.vertexAttribDivisor(l, div); }
  /* geometry for one set of boundaries. groups says which state a seat is in, so state borders can be drawn heavier */
  build(map, groups) {
    if (this.meshes.has(map)) return this.meshes.get(map); const k = SPAN / Math.max(map.w, map.h), W = p => [(p[0] - map.w / 2) * k, (map.h / 2 - p[1]) * k];
    const keys = Object.keys(map.s), all = keys.map(id => map.s[id][0]), slab = map.x?.length ? map.x : all, n = keys.length, tri = [], idx = [], edge = [], range = [], seen = new Map(), at = {}; keys.forEach((id, i) => at[id] = i);
    const add = (d, i, raised) => {
      const start = edge.length / 6, R = rings(d).map(r => { const q = r.map(W); return { q, r, a: areaOf(q) }; }).sort((a, b) => Math.abs(b.a) - Math.abs(a.a)), outer = [];
      for (const r of R) { const o = outer.find(o => (o.a > 0) !== (r.a > 0) && inside(r.q[0], o.q)); if (o) o.h.push(r); else outer.push({ ...r, h: [] }); }
      for (const o of outer) {
        const parts = [o, ...o.h], flat = [], holes = []; parts.forEach((r, j) => { if ((r.a > 0) === (j > 0)) { r.q.reverse(); r.r = [...r.r].reverse(); } if (j) holes.push(flat.length / 2); for (const p of r.q) flat.push(p[0], p[1]); });
        const base = tri.length / 3; for (let j = 0; j < flat.length; j += 2) tri.push(flat[j], flat[j + 1], i); for (const t of earcut.default(flat, holes)) idx.push(base + t);
        for (const r of parts) r.q.forEach((a, j) => { const m = (j + 1) % r.q.length, b = r.q[m], w = edge.length; edge.push(a[0], a[1], b[0], b[1], i, 1); if (!raised) return; const A = r.r[j].map(v => Math.round(v * 10)).join(), B = r.r[m].map(v => Math.round(v * 10)).join(), id = A < B ? A + '|' + B : B + '|' + A, t = seen.get(id); if (t != null) { const j2 = edge[t + 4], sameGroup = !groups || groups[keys[j2]] === groups[keys[i]]; if (sameGroup) edge[w + 5] = edge[t + 5] = 0; } else seen.set(id, w); });
      }
      range[i] = [start, edge.length / 6 - start];
    };
    all.forEach((d, i) => add(d, i, true)); slab.forEach(d => add(d, n, false)); if (!groups) for (let j = 5; j < edge.length; j += 6) edge[j] = 0;
    const m = { keys, at, n, range, cx: keys.map(id => W([map.s[id][1], map.s[id][2]])), hw: map.w * k / 2, hh: map.h * k / 2, edges: edge.length / 6, count: idx.length, map };
    if (this.gl) { const gl = this.gl, tb = this.buf(new Float32Array(tri)); m.eb = this.buf(new Float32Array(edge)); m.tv = gl.createVertexArray(); gl.bindVertexArray(m.tv); this.attr('top', 'p', tb, 2, 12, 0); this.attr('top', 'i', tb, 1, 12, 8); const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), gl.STATIC_DRAW); m.wv = this.edgeVao('wall', m.eb, 0); m.lv = this.edgeVao('line', m.eb, 0); gl.bindVertexArray(null); }
    this.meshes.set(map, m); if (this.meshes.size > 14) { const [k0, old] = this.meshes.entries().next().value; if (old !== this.mesh) { if (this.gl) { this.gl.deleteBuffer(old.eb); for (const v of [old.tv, old.wv, old.lv]) this.gl.deleteVertexArray(v); } this.meshes.delete(k0); } } return m;
  }
  edgeVao(p, eb, off, v) { const gl = this.gl; v ||= gl.createVertexArray(); gl.bindVertexArray(v); this.attr(p, 'q', this.quad, 2, 8, 0); this.attr(p, 'e', eb, 4, 24, off, 1); this.attr(p, 'i', eb, 1, 24, off + 16, 1); if (p === 'line') this.attr(p, 'k', eb, 1, 24, off + 20, 1); return v; }
  mount(box, inset) { this.rest = null; box.prepend(this.el); this.inset = { l: 0, r: 0, t: 0, b: 0, ...inset }; this.size(); }
  size() { const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h) return; const d = Math.min(devicePixelRatio || 1, 2); this.W = w; this.H = h; this.d = d; for (const c of [this.cv, this.txt]) { c.width = w * d; c.height = h * d; } if (this.gl) { const gl = this.gl; for (const [r, f] of [[this.irb, gl.RGBA8], [this.idb, gl.DEPTH_COMPONENT16]]) { gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorage(gl.RENDERBUFFER, f, w * d, h * d); } gl.bindFramebuffer(gl.FRAMEBUFFER, this.ifb); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, this.irb); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.idb); gl.bindFramebuffer(gl.FRAMEBUFFER, null); } this.wake(); }
  /* seats: [{ shape, color, h (0 to 1), name }]; order: seat numbers from left to right across the House */
  show({ map, seats, order, view, groups, count, animate = true, stagger = 1 }) {
    const now = performance.now(), slow = animate && !calm() && this.W, D = slow ? 850 : 0, wait = slow ? 380 * stagger : 0, was = this.view, oldMesh = this.mesh, fresh = map !== this.map; this.groups = groups; if (!map && view !== 'house') view = 'house';
    this.rise = Math.max(.72, Math.min(1.35, 15 / Math.sqrt(seats.length))); /* many small seats stand lower, so the outline of the country stays readable */ this.seats = seats; this.order = order || seats.map((_, i) => i); this.view = view; this.tag.innerHTML = view === 'house' && count || ''; this.map = map; this.mesh = map ? this.build(map, groups) : null; const m = this.mesh, onMap = view === 'map';
    const none = rgb(css('--hollow')), shapeSeat = this.shapeSeat = new Int32Array(m ? m.n : 0).fill(-1); seats.forEach((s, i) => { if (m && s.shape && m.at[s.shape] != null) shapeSeat[m.at[s.shape]] = i; });
    if (m) { // prisms
      if (fresh || !this.items.length) this.items = m.cx.map(() => ({ cur: [...none, BASE, oldMesh || was === 'house' ? 0 : .001], from: null }));
      m.cx.forEach((c, i) => { const s = seats[shapeSeat[i]], k = s ? rgb(s.color) : none, x = (c[0] + m.hw) / (2 * m.hw); this.aim2(this.items[i], [k[0], k[1], k[2], s ? BASE + s.h * this.rise : BASE * .8, onMap && s ? 1 : 0], now + (onMap && was !== 'map' ? D * .75 : 0) + x * wait, onMap || !m ? D : D * .55); });
    } else this.items = [];
    // discs: in the House a disc is a place on the benches, elsewhere it is a seat
    const spots = this.arrange(view, seats.length), old = this.pucks, byShape = new Map(old.map(p => [p.key, p]));
    this.pucks = this.order.map((si, k) => {
      const s = seats[si], c = rgb(s.color), home = m && s.shape && m.at[s.shape] != null ? m.cx[m.at[s.shape]] : null, key = s.shape || 'k' + s.name + k, t = onMap ? [...(home || [0, 0]), 0] : view === 'house' ? spots[k] : spots[si], tall = onMap ? .02 : view === 'house' ? t[3] : BASE + s.h * this.rise;
      const goal = [t[0], t[1], onMap ? 0 : t[2], tall, ...c], prev = view === 'house' && was === 'house' ? old[k] : !fresh || view !== was ? byShape.get(key) : null;
      const p = { key, si, cur: prev && (prev.cur[2] > .001 || !home) ? [...prev.cur] : home && !onMap ? [home[0], home[1], 0, BASE + s.h * this.rise, ...c] : [goal[0], goal[1], 0, goal[3], ...c] }; this.aim2(p, goal, now + (view === 'map' ? 0 : was === 'map' ? D * .3 : 0) + k / seats.length * wait * 1.4, was !== view ? D * 1.15 : D); return p;
    });
    if (was !== view || !this.framed) { this.framed = true; Object.assign(this.to, HOME[view], { zoom: 1, x: 0, y: 0 }); this.pick = -1; if (!slow) this.snap(); } this.wake();
  }
  aim2(it, goal, start, dur) { if (it.goal && it.goal.every((v, i) => Math.abs(v - goal[i]) < 1e-4)) return; it.goal = goal; it.from = [...it.cur]; it.start = start; it.dur = dur; if (!dur) { it.cur = [...goal]; it.from = null; } }
  /* change colour or height of seats in place, without a wave */
  tint(list, dur = 420) { const now = performance.now(), m = this.mesh; if (calm()) dur = 0; for (const [i, color, h] of list) { const s = this.seats[i]; s.color = color; if (h != null) s.h = h; } const touched = new Set(list.map(x => x[0])); if (m) this.shapeSeat.forEach((si, k) => { if (!touched.has(si)) return; const s = this.seats[si], g = [...this.items[k].goal]; [g[0], g[1], g[2]] = rgb(s.color); g[3] = BASE + s.h * this.rise; this.aim2(this.items[k], g, now, dur); }); for (const p of this.pucks) if (touched.has(p.si)) { const s = this.seats[p.si], g = [...p.goal]; [g[4], g[5], g[6]] = rgb(s.color); if (this.view === 'equal') g[3] = BASE + s.h * this.rise; this.aim2(p, g, now, dur); } this.wake(); }
  arrange(view, N) {
    if (view === 'house') {
      const rows = Math.max(3, Math.round(Math.sqrt(N / 3.1))), R = 5.3, r0 = R * .34, gap = (R - r0) / rows, L = Array.from({ length: rows }, (_, i) => r0 + gap * (i + .5)), sum = L.reduce((a, b) => a + b, 0), n = L.map(r => Math.floor(N * r / sum)); let left = N - n.reduce((a, b) => a + b, 0); for (let i = rows - 1; left > 0; i = (i || rows) - 1, left--) n[i]++;
      const size = Math.min(gap * .43, Math.PI * L[0] / Math.max(1, n[0]) * .45, .34), out = []; L.forEach((r, i) => { for (let j = 0; j < n[i]; j++) { const a = n[i] === 1 ? Math.PI / 2 : Math.PI - Math.PI * j / (n[i] - 1); out.push([Math.cos(a) * r, Math.sin(a) * r - R * .42, size, .14 + i / Math.max(1, rows - 1) * .62, a, r]); } }); return out.sort((a, b) => b[4] - a[4] || a[5] - b[5]);
    }
    if (view !== 'equal') return []; const m = this.mesh; if (m.equal?.for === this.seats.length + ':' + this.seats[0]?.shape) return m.equal; const lost = []; // equal discs, pushed apart until none overlap
    const R = Math.sqrt(m.hw * m.hh * 4 * .3 / N / Math.PI), P = this.seats.map((s, i) => { const c = m.at[s.shape] != null ? m.cx[m.at[s.shape]] : null; if (!c) lost.push(i); return c ? [c[0], c[1], R] : null; }), Q = P.filter(Boolean), O = Q.map(p => [...p]), gap = 2 * R * 1.12;
    for (let it = 0; it < 160; it++) { const cell = new Map(), id = (x, y) => x * 4096 + y; Q.forEach((p, i) => { const k = id(Math.floor(p[0] / gap) + 2048, Math.floor(p[1] / gap) + 2048); (cell.get(k) || cell.set(k, []).get(k)).push(i); }); Q.forEach((p, i) => { const cx = Math.floor(p[0] / gap) + 2048, cy = Math.floor(p[1] / gap) + 2048; for (let x = cx - 1; x <= cx + 1; x++) for (let y = cy - 1; y <= cy + 1; y++) for (const j of cell.get(id(x, y)) || []) if (j > i) { const q = Q[j]; let dx = q[0] - p[0], dy = q[1] - p[1], d = Math.hypot(dx, dy); if (d >= gap) continue; if (d < 1e-5) { dx = .01; dy = .01 * (i % 3 - 1); d = .014; } const f = (gap - d) / d * .5; p[0] -= dx * f; p[1] -= dy * f; q[0] += dx * f; q[1] += dy * f; } if (it < 110) { p[0] += (O[i][0] - p[0]) * .02; p[1] += (O[i][1] - p[1]) * .02; } }); }
    lost.forEach((i, k) => P[i] = [-m.hw + (k % 8) * gap, -m.hh - gap * (1 + Math.floor(k / 8)), R]); P.for = this.seats.length + ':' + this.seats[0]?.shape; return m.equal = P;
  }
  /* camera */
  bounds() { const h = .9; if (this.view === 'house' || !this.mesh) return [5.45, 3.3, .7]; return [this.mesh.hw, this.mesh.hh, h]; }
  fit() { const [x, y, h] = this.bounds(), { yaw, pitch } = this.to, w = Math.max(60, this.W - this.inset.l - this.inset.r), t = Math.max(60, this.H - this.inset.t - this.inset.b), f = Math.tan(.24), cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch); let d = 1; for (const a of [-x, x]) for (const b of [-y, y]) for (const z of [0, h]) { const X = a * cy + b * sy, Y0 = -a * sy + b * cy, Y = Y0 * cp + z * sp, Z = -Y0 * sp + z * cp; d = Math.max(d, Math.abs(X) / (f * w / this.H) + Z, Math.abs(Y) / (f * t / this.H) + Z); } return d * .97; }
  matrix() { const c = this.cam; return M4.mul(M4.persp(.48, this.W / this.H, .5, 120, (this.inset.l - this.inset.r) / this.W, (this.inset.b - this.inset.t) / this.H), M4.mul(M4.move(0, 0, -c.d), M4.mul(M4.rx(-c.pitch), M4.mul(M4.rz(-c.yaw), M4.move(-c.x, -c.y, 0))))); }
  snap() { if (this.W) { this.to.d = this.fit() / this.to.zoom; this.cam = { ...this.to }; } }
  aim(o) { Object.assign(this.to, o); this.wake(); }
  reset() { this.pick = -1; this.aim({ ...HOME[this.view], zoom: 1, x: 0, y: 0 }); }
  zoom(f, px, py) { const a = this.to.zoom, b = Math.max(.7, Math.min(26, a * f)); if (px != null && this.VP) { const w = this.ground(px, py), k = 1 - a / b; if (w) { this.to.x += (w[0] - this.to.x) * k; this.to.y += (w[1] - this.to.y) * k; } } this.to.zoom = b; if (b <= 1) { this.to.x *= .5; this.to.y *= .5; } this.wake(); }
  ground(px, py) { const o = this.project(this.cam.x, this.cam.y, 0), ux = this.project(this.cam.x + .1, this.cam.y, 0), uy = this.project(this.cam.x, this.cam.y + .1, 0), a = (ux[0] - o[0]) * 10, b = (uy[0] - o[0]) * 10, c = (ux[1] - o[1]) * 10, d = (uy[1] - o[1]) * 10, D = a * d - b * c; if (Math.abs(D) < 1e-6) return null; const X = px - o[0], Y = py - o[1]; return [this.cam.x + (X * d - Y * b) / D, this.cam.y + (Y * a - X * c) / D]; }
  focus(i, zoom) { this.pick = i; const p = this.where(i); if (p && this.view !== 'house') this.aim({ x: p[0], y: p[1], zoom: Math.max(this.to.zoom, zoom || (this.seats.length > 250 ? 5 : this.seats.length > 90 ? 3.4 : 2.2)) }); this.wake(); }
  where(i) { const s = this.seats?.[i]; if (!s) return null; if (this.view === 'map') { const k = this.mesh?.at[s.shape]; return k == null ? null : [...this.mesh.cx[k], this.items[k].cur[3]]; } const p = this.pucks.find(p => p.si === i); return p && [p.cur[0], p.cur[1], p.cur[3]]; }
  project(x, y, z) { const m = this.VP, w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [((m[0] * x + m[4] * y + m[8] * z + m[12]) / w + 1) * this.W / 2, (1 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w) * this.H / 2]; }
  /* frames are drawn only while something is moving */
  wake() { if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(this.tick); } }
  tick(now) {
    this.raf = 0; if (!this.W || !this.seats || !this.el.isConnected) return; const dt = Math.min(.05, Math.max(.001, (now - this.last) / 1000)); this.last = now; let busy = false;
    for (const L of [this.items, this.pucks]) for (const it of L) if (it.from) { const u = (now - it.start) / it.dur; if (u >= 1) { it.cur = [...it.goal]; it.from = null; it.lift = 0; } else { busy = true; const e = ease(u); for (let i = 0; i < it.cur.length; i++) it.cur[i] = it.from[i] + (it.goal[i] - it.from[i]) * e; it.lift = L === this.pucks ? Math.sin(Math.PI * e) * Math.min(1.6, Math.hypot(it.goal[0] - it.from[0], it.goal[1] - it.from[1]) * .3) : 0; } }
    const sl = this.view === 'house' ? 0 : 1; this.slab += (sl - this.slab) * (calm() ? 1 : 1 - Math.exp(-dt * 7)); if (Math.abs(sl - this.slab) > .002) busy = true; else this.slab = sl;
    if (this.sway && !calm() && !this.ptr.size) { this.to.yaw = -.08 + Math.sin(now / 5200) * .2; busy = true; }
    this.to.d = this.fit() / this.to.zoom; const k = calm() ? 1 : 1 - Math.exp(-dt * 5.5); for (const a in this.to) { const e = this.to[a] - this.cam[a]; if (Math.abs(e) > 1e-4 * (a === 'd' ? 10 : 1)) { this.cam[a] += e * k; busy = true; } else this.cam[a] = this.to[a]; }
    this.VP = this.matrix(); this.gl ? this.render() : this.flat(); this.names(); if (busy) this.raf = requestAnimationFrame(this.tick);
  }
  fill() { // seat state to the graphics card
    const gl = this.gl, m = this.mesh; if (m) { const n = m.n + 1, T = new Float32Array(n * 8), none = rgb(css('--hollow')); this.items.forEach((it, i) => { const c = it.cur, si = this.shapeSeat[i]; T.set([c[0], c[1], c[2], c[3]], i * 4); T.set([m.cx[i][0], m.cx[i][1], c[4], si + 1], (n + i) * 4); }); T.set([...none, .05], m.n * 4); T.set([0, 0, this.slab, 0], (n + m.n) * 4); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, n, 2, 0, gl.RGBA, gl.FLOAT, T); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); }
    const P = new Float32Array(this.pucks.length * 9), white = [1, 1, 1], ink = rgb(css('--ink')); this.pucks.forEach((p, k) => { const c = p.cur, hot = p.si === this.hover || p.si === this.pick, big = hot ? 1.16 : 1; P.set([c[0], c[1], p.lift || 0, c[2] * big, ...(p.si === this.pick ? ink : hot ? [0, 1, 2].map(i => c[4 + i] * .7 + white[i] * .3) : [c[4], c[5], c[6]]), c[3] + (hot ? .12 : 0), p.si + 1], k * 9); }); gl.bindBuffer(gl.ARRAY_BUFFER, this.inst); gl.bufferData(gl.ARRAY_BUFFER, P, gl.DYNAMIC_DRAW);
  }
  use(k, pass, VP) { const gl = this.gl, { p, u } = this.prog[k]; gl.useProgram(p); gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform1i(u.uPass, pass); gl.uniform1i(u.uT, 0); gl.uniform1i(u.uS, 1); gl.uniformMatrix4fv(u.uLP, false, this.LP); gl.uniform3fv(u.uL, this.L); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, pass === 2 ? null : this.stex); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); return u; }
  solids(pass, VP) { const gl = this.gl, m = this.mesh; if (m) { this.use('top', pass, VP); gl.bindVertexArray(m.tv); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0); this.use('wall', pass, VP); gl.bindVertexArray(m.wv); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m.edges); } if (this.view !== 'map' || this.pucks.some(p => p.from)) { this.use('puck', pass, VP); gl.bindVertexArray(this.pvao); gl.drawArraysInstanced(gl.TRIANGLES, 0, this.discN, this.pucks.length); } }
  render() {
    const gl = this.gl, m = this.mesh, W = this.cv.width, H = this.cv.height; this.fill(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.sfb); gl.viewport(0, 0, 2048, 2048); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); this.solids(2, this.LP); gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); const u = this.use('floor', 3, this.VP); gl.uniform1f(u.uShade, +css('--shade')); gl.depthMask(false); gl.bindVertexArray(this.fvao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.depthMask(true); this.solids(0, this.VP);
    if (m && this.items.some(i => i.cur[4] > .05)) { const l = this.use('line', 4, this.VP); gl.uniform2f(l.uPx, W, H); gl.uniform3fv(l.uInk, rgb(css('--seam'))); const w = this.d * Math.min(1.5, .3 + this.cam.zoom * .12); gl.uniform2f(l.uWide, w, this.groups ? this.d * .7 : 0); gl.bindVertexArray(m.lv); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m.edges);
      gl.uniform3fv(l.uInk, rgb(css('--ink'))); for (const [i, t] of [[this.hover, 2.2], [this.pick, 3.6]]) { if (i === this.pick) gl.disable(gl.DEPTH_TEST); else gl.enable(gl.DEPTH_TEST); const k = i >= 0 ? m.at[this.seats[i]?.shape] : null; if (k == null) continue; gl.uniform2f(l.uWide, t * this.d, 0); m.hv = this.edgeVao('line', m.eb, m.range[k][0] * 24, m.hv); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m.range[k][1]); } gl.enable(gl.DEPTH_TEST); } gl.bindVertexArray(null);
  }
  hit(x, y) {
    if (!this.VP || x < 0 || y < 0 || x > this.W || y > this.H) return -1; if (!this.gl) return this.flatHit(x, y); const gl = this.gl, px = Math.floor(x * this.d), py = Math.floor(this.cv.height - y * this.d - 1), out = new Uint8Array(4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.ifb); gl.viewport(0, 0, this.cv.width, this.cv.height); gl.enable(gl.SCISSOR_TEST); gl.scissor(px, py, 1, 1); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); this.solids(1, this.VP); gl.readPixels(px, py, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, out); gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return out[0] + out[1] * 256 - 1;
  }
  names() { // seat names appear once there is room for them, biggest wins first
    const g = this.g2, d = this.d; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, this.W, this.H); if (this.tag.innerHTML) { const p = this.view === 'house' ? this.project(0, -2.2, 0) : [this.inset.l + (this.inset.l ? 110 : 90), this.inset.l ? 230 : 90]; this.tag.style.transform = `translate(${p[0]}px,${p[1]}px) translate(-50%,-72%)`; } if (this.view === 'house') return;
    const m = this.mesh; if (!m) return; const a = this.project(0, 0, 0), b = this.project(1, 0, 0), room = Math.hypot(a[0] - b[0], a[1] - b[1]) * Math.sqrt(m.hw * m.hh * 4 * .4 / this.seats.length); if (room < (this.nameRoom || 58)) return;
    g.font = '600 13px Anek, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 3.5; g.strokeStyle = css('--ground'); g.fillStyle = css('--ink'); const used = [];
    this.seats.forEach((s, i) => { const w = s.name && s.shape && this.where(i); if (!w) return; const [x, y] = this.project(...w); if (x < this.inset.l || y < 0 || x > this.W || y > this.H) return; const t = g.measureText(s.name).width / 2 + 4; if (used.some(u => Math.abs(u[0] - x) < u[2] + t && Math.abs(u[1] - y) < 16)) return; used.push([x, y, t]); g.strokeText(s.name, x, y); g.fillText(s.name, x, y); });
  }
  /* without WebGL the same seats are drawn flat */
  flat() { const g = this.g, d = this.d, m = this.mesh; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, this.W, this.H); this.cam.pitch = this.to.pitch = 0; this.cam.yaw = this.to.yaw = 0; const o = this.project(0, 0, 0), u = this.project(1, 0, 0)[0] - o[0]; this.fk = [o, u]; const c = p => `rgb(${p.map(v => Math.round(v * 255))})`; if (this.view === 'map' && m) { const k = SPAN / Math.max(m.map.w, m.map.h) * u; m.p2 ||= m.keys.map(id => new Path2D(m.map.s[id][0])); g.save(); g.translate(o[0] - m.map.w / 2 * k, o[1] - m.map.h / 2 * k); g.scale(k, k); g.lineWidth = .7 / k; g.strokeStyle = css('--ground'); m.p2.forEach((p, i) => { g.fillStyle = c(this.items[i].cur.slice(0, 3)); g.fill(p); g.stroke(p); }); g.restore(); } else for (const p of this.pucks) { g.fillStyle = c(p.cur.slice(4)); g.beginPath(); g.arc(o[0] + p.cur[0] * u, o[1] - p.cur[1] * u, Math.max(0, p.cur[2] * u), 0, 7); g.fill(); } }
  flatHit(x, y) { const [o, u] = this.fk || []; if (!o) return -1; const X = (x - o[0]) / u, Y = (o[1] - y) / u; if (this.view !== 'map') { const p = this.pucks.find(p => Math.hypot(p.cur[0] - X, p.cur[1] - Y) < p.cur[2]); return p ? p.si : -1; } const m = this.mesh, k = SPAN / Math.max(m.map.w, m.map.h); this.g.setTransform(1, 0, 0, 1, 0, 0); const i = m.p2.findIndex((p, i) => this.shapeSeat[i] >= 0 && this.g.isPointInPath(p, X / k + m.map.w / 2, m.map.h / 2 - Y / k)); return i < 0 ? -1 : this.shapeSeat[i]; }
  bind() {
    const c = this.cv, pos = e => { const b = c.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }; let moved = 0, ask = 0;
    c.addEventListener('pointerdown', e => { this.ptr.set(e.pointerId, pos(e)); if (this.ptr.size === 1) moved = 0; this.sway = false; try { c.setPointerCapture(e.pointerId); } catch {} });
    c.addEventListener('pointermove', e => {
      const p = pos(e), q = this.ptr.get(e.pointerId); if (q) {
        const dx = p[0] - q[0], dy = p[1] - q[1], pan = (x, y) => { const a = this.ground(p[0], p[1]), b = this.ground(p[0] - x, p[1] - y); if (a && b) { this.to.x += b[0] - a[0]; this.to.y += b[1] - a[1]; const [w, h] = this.bounds(); this.to.x = Math.max(-w, Math.min(w, this.to.x)); this.to.y = Math.max(-h, Math.min(h, this.to.y)); this.cam.x = this.to.x; this.cam.y = this.to.y; } };
        moved += Math.abs(dx) + Math.abs(dy); this.ptr.set(e.pointerId, p); if (this.ptr.size === 2) { const o = [...this.ptr].find(([k]) => k !== e.pointerId)[1], a = Math.hypot(q[0] - o[0], q[1] - o[1]), b = Math.hypot(p[0] - o[0], p[1] - o[1]); if (a > 0) this.zoom(b / a); pan(dx / 2, dy / 2); } else if (e.shiftKey || e.buttons === 2 || (this.to.zoom > 1.4 && e.pointerType === 'touch')) pan(dx, dy); else { this.to.yaw = Math.max(-1.3, Math.min(1.3, this.to.yaw - dx * .006)); this.to.pitch = Math.max(0, Math.min(1.25, this.to.pitch - dy * .005)); }
        if (moved > 5) { tip.hide(); this.wake(); return; }
      }
      if (e.pointerType === 'touch' || ask) return; ask = requestAnimationFrame(() => { ask = 0; const i = this.hit(...p); if (i !== this.hover) { this.hover = i; this.wake(); c.style.cursor = i >= 0 ? 'pointer' : 'grab'; } if (i >= 0) tip.show(this.label(i), e.clientX, e.clientY); else tip.hide(); });
    });
    const up = e => this.ptr.delete(e.pointerId); c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('pointerleave', () => { cancelAnimationFrame(ask); ask = 0; if (this.hover >= 0) { this.hover = -1; this.wake(); } tip.hide(); }); c.addEventListener('contextmenu', e => e.preventDefault());
    c.addEventListener('click', e => { if (moved > 5) return; const i = this.hit(...pos(e)); if (i >= 0) this.onpick(i); }); c.addEventListener('dblclick', e => this.zoom(1.8, ...pos(e)));
    c.addEventListener('wheel', e => { if (!(e.ctrlKey || e.metaKey || document.documentElement.classList.contains('show'))) return; e.preventDefault(); this.zoom(Math.exp(-e.deltaY * (e.ctrlKey ? .012 : .003)), ...pos(e)); }, { passive: false });
    c.addEventListener('keydown', e => { if (e.key === '+' || e.key === '=') this.zoom(1.5); else if (e.key === '-') this.zoom(.66); else if (e.key === '0') this.reset(); });
  }
}
/* a small still picture of one election */
function still(cv, p, e) {
  const g = cv.getContext('2d'), d = Math.min(devicePixelRatio || 1, 2), w = cv.clientWidth, h = cv.clientHeight; if (!w) return; cv.width = w * d; cv.height = h * d; const M = p.maps?.[e.map];
  if (M) { M.p2 ||= Object.fromEntries(Object.entries(M.s).map(([k, v]) => [k, new Path2D(v[0])])); const s = Math.min(w / M.w, h / M.h) * d; g.translate((cv.width - M.w * s) / 2, (cv.height - M.h * s) / 2); g.scale(s, s); g.lineWidth = .45 * d / s; g.strokeStyle = css('--ground'); const seen = new Set(); for (const q of e.s) { const P = M.p2[q[S.shape]]; if (P) { g.fillStyle = colorOf(winner(e, q)); g.fill(P); g.stroke(P); seen.add(q[S.shape]); } } g.fillStyle = css('--hollow'); for (const k in M.p2) if (!seen.has(k)) g.fill(M.p2[k]); return; }
  const L = Scene.prototype.arrange.call(null, 'house', e.seats), col = e.parties.filter(r => r[1]).flatMap(r => Array(r[1]).fill(colorOf(r[0]))), s = Math.min(w / 11, h / 6) * d; L.forEach((q, i) => { g.fillStyle = col[i] || '#8d8799'; g.beginPath(); g.arc(cv.width / 2 + q[0] * s, cv.height * .62 - q[1] * s, q[2] * s, 0, 7); g.fill(); });
}
