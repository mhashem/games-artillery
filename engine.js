'use strict';
/* Engine, taken from the drone game (games-drone/game.js): sound, block physics, blasts, particles, sky, drawing helpers.
   New here: ground with hills (gyAt), a camera with height and zoom (view), a queue for delayed blasts (booms). */
const pl = planck, V = (x, y) => new pl.Vec2(x, y), $ = i => document.getElementById(i);
const cv = $('cv'), g = cv.getContext('2d');
const R = () => rand(), rr = (a, b) => a + R() * (b - a), cl = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
let rand = Math.random;                                          // the tests put a seeded one here
const pick = a => a[R() * a.length | 0], calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const S = 1.15, GR = 10;                                         // metres of drawing: size of a house block; gravity
const GROUND = 1, CELL = 2, DEBRIS = 4;

const TH = [
  {sky: ['#3d3a78', '#f2845c', '#ffd08a'], h: ['#c9707a', '#8f4c70', '#5b3260'], gr: ['#b0683f', '#6d3a35'], sun: '#fff0b8', sx: .74, sy: .5, lt: 0},
  {sky: ['#1f8fc4', '#7fd0dc', '#fff0c9'], h: ['#8fc0b8', '#5b9a86', '#3c7461'], gr: ['#d6a860', '#93643b'], sun: '#fffbe0', sx: .3, sy: .3, lt: 0},
  {sky: ['#5a1f5c', '#d63f5e', '#ffa552'], h: ['#a33a62', '#6e2757', '#421a45'], gr: ['#8f4544', '#4f2238'], sun: '#ffe08a', sx: .6, sy: .6, lt: 0},
  {sky: ['#0d1640', '#26407c', '#6d7bb4'], h: ['#40548f', '#2b3a70', '#1a2550'], gr: ['#3e4470', '#1e2246'], sun: '#eef2ff', sx: .7, sy: .35, lt: 1},
  {sky: ['#7e9cc0', '#c6d7e6', '#fbf1ea'], h: ['#b3c4d8', '#8aa0bd', '#5e7698'], gr: ['#f1f3f7', '#a4b3c9'], sun: '#ffffff', sx: .35, sy: .35, lt: 0, snow: 1}];

/* ---------- state of the engine ---------- */
let W, H, dpr, s, band, theme = TH[0], sky, shake = 0, slow = 0, now = 0, muted = false;
let world, cells = [], houses = [], parts = [], scars = [], trees = [], clouds = [], pops = [], booms = [], hillsP = [[-30, 0], [200, 0]], LEN = 150;
const cam = {x: 10, y: 5, z: 1};                                 // middle of the screen in metres, zoom

/* ---------- sound: everything synthesised ---------- */
let ac, noise, master;
function audio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  try {
    ac = new (self.AudioContext || self.webkitAudioContext)(); master = ac.createGain(); master.gain.value = muted ? 0 : .5; master.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  } catch { ac = null; }
}
function hiss(dur, freq, vol, type = 'lowpass', end = 60) {
  if (!ac || muted) return;
  const t = ac.currentTime, b = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain();
  b.buffer = noise; b.loop = true; f.type = type; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(end, t + dur);
  v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + dur); b.connect(f); f.connect(v); v.connect(master); b.start(t, Math.random()); b.stop(t + dur);
}
function tone(a, b, dur, vol, type = 'sine') {
  if (!ac || muted) return;
  const t = ac.currentTime, o = ac.createOscillator(), v = ac.createGain(); o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + dur);
  v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(v); v.connect(master); o.start(t); o.stop(t + dur);
}
const sfx = {
  boom(r) { hiss(.5 + r * .13, 2600, .9); tone(150, 32, .3 + r * .08, .9); }, thump() { hiss(.3, 900, .9); tone(190, 45, .28, .9); },
  rocket() { hiss(.7, 600, .45, 'bandpass', 2600); }, hit() { tone(900, 260, .09, .3, 'square'); }, tick() { tone(520, 480, .03, .06, 'square'); }, flak() { hiss(.09, 3800, .3, 'bandpass', 900); },
  coin() { tone(880, 1320, .16, .2, 'triangle'); }, lose() { tone(330, 110, .7, .3, 'triangle'); },
  win() { [1, 1.26, 1.5].forEach((k, i) => setTimeout(() => tone(440 * k, 440 * k, .35, .3, 'triangle'), i * 130)); }};

/* ---------- the ground: a list of [x, height] points; two equal heights in a row make flat land ---------- */
function gyAt(x) {
  const p = hillsP; if (x <= p[0][0]) return p[0][1]; const n = p.length - 1; if (x >= p[n][0]) return p[n][1];
  let i = 0; while (x > p[i + 1][0]) i++;
  const [a, h] = p[i], [b, k] = p[i + 1]; return lerp(h, k, .5 - .5 * Math.cos((x - a) / (b - a) * Math.PI));
}
const topOf = (a, b) => { let m = -99; for (let x = Math.min(a, b); x <= Math.max(a, b); x += 2) m = Math.max(m, gyAt(x)); return m; };

/* ---------- physics world ---------- */
function newWorld() {
  world = new pl.World({gravity: V(0, -GR)}); const b = world.createBody(), pts = []; for (let x = -100; x <= LEN + 60; x += 2) pts.push(V(x, gyAt(x)));
  b.createFixture({shape: new pl.Chain(pts), friction: .8, filterCategoryBits: GROUND, filterMaskBits: 0xffff}); b.k = {ground: 1};
}
function block(h, c, r, type, hp) {
  const b = world.createBody({position: V(h.x + (c + .5) * S, h.y + (r + .5) * S)});
  b.createFixture({shape: new pl.Box(S / 2 * .985, S / 2 * .985), density: 1.6, friction: .75, restitution: .05, filterCategoryBits: CELL});
  const o = {b, h, c, r, type, hp, max: hp, w: S, hh: S, fixed: true, t: 0, v: R()}; b.k = {cell: o}; cells.push(o); h.g[c + ',' + r] = o;
}
function house(x, floors, tough = 1) {                           // 7 blocks wide, stands on flat land
  const h = {x, y: gyAt(x + 4), floors, g: {}, back: [], col: pick(['#e9c79a', '#dfae86', '#e8d6b4', '#d99f86']), top: floors * 4, left: 1}; houses.push(h);
  for (let f = 0; f < floors; f++) {
    for (let r = f * 4; r < f * 4 + 3; r++) for (const c of [0, 6]) if (f === 0 ? r > 1 : r === f * 4) block(h, c, r, 'stone', 150 * tough);
    for (let c = 0; c < 7; c++) block(h, c, f * 4 + 3, 'slab', 170 * tough);
    for (let r = f * 4; r < f * 4 + 3; r++) for (let c = 1; c < 6; c++) h.back.push({c, r});
  }
  for (const k of [-1, 1]) {
    const b = world.createBody({position: V(x + 3.5 * S + k * .01, h.y + h.top * S + .01)}); b.createFixture({shape: new pl.Polygon(k > 0 ? [V(0, 0), V(4.4, 0), V(0, 2.1)] : [V(0, 0), V(0, 2.1), V(-4.4, 0)]), density: .8, friction: .7, filterCategoryBits: CELL});
    const o = {b, h, type: 'roof', k, hp: 140 * tough, max: 140 * tough, w: 4.4, hh: 2.1, fixed: true, t: 0}; b.k = {cell: o}; cells.push(o);
  }
  const own = cells.filter(c => c.h === h); h.count = own.length; h.sum = own.reduce((a, o) => a + o.max, 0); return h;
}
function loosen(o) { if (!o.fixed) return; o.fixed = false; o.t = rr(8, 13); o.b.setType('dynamic'); o.b.setAwake(true); if (o.h && o.c !== undefined) delete o.h.g[o.c + ',' + o.r]; }
function debris(x, y, w, h, col, vx, vy) {
  if (cells.length > 220) return;
  const b = world.createBody({type: 'dynamic', position: V(x, y), angle: R() * 3, linearVelocity: V(vx, vy), angularVelocity: rr(-9, 9)});
  b.createFixture({shape: new pl.Box(w / 2, h / 2), density: 1.2, friction: .7, restitution: .15, filterCategoryBits: DEBRIS, filterMaskBits: GROUND | CELL | DEBRIS});
  const o = {b, type: 'bit', col, w, hh: h, hp: 20, max: 20, fixed: false, t: rr(4, 8), v: R()}; b.k = {cell: o}; cells.push(o);
}
function settle(h) {                                             // blocks with no path to the ground lose support and fall
  const best = {}, q = []; for (const k in h.g) { const o = h.g[k]; if (o.r === 0 || (o.r === 2 && o.type === 'stone')) { best[k] = 0; q.push(o); } }
  while (q.length) {
    const o = q.shift(), sp = best[o.c + ',' + o.r];
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1], ...(o.r % 4 === 0 && o.type === 'stone' ? [[0, 3]] : [])]) { const k = (o.c + dc) + ',' + (o.r + dr), n = h.g[k], v = sp + (dc ? 1 : 0); if (n && v <= 4 && (best[k] === undefined || v < best[k])) { best[k] = v; q.push(n); } }
  }
  for (const k in h.g) if (best[k] === undefined) loosen(h.g[k]);
  for (const o of cells) if (o.h === h && o.type === 'roof' && o.fixed) { let n = 0; for (let c = 0; c < 4; c++) if (h.g[(o.k < 0 ? c : 6 - c) + ',' + (h.top - 1)]) n++; if (n < 2) loosen(o); }
  const up = new Set(); for (const k in h.g) up.add(h.g[k].r >> 2); h.back = h.back.filter(b => b.r < 4 || up.has(b.r >> 2));
  h.left = cells.filter(o => o.h === h && o.fixed).length / h.count;
}
const _hit = {f: 1, o: null};
function ray(x1, y1, x2, y2) {                                   // first block between two points; loose rubble does not stop a shell
  _hit.f = 1; _hit.o = null; if (Math.hypot(x2 - x1, y2 - y1) < .01) return _hit;
  world.rayCast(V(x1, y1), V(x2, y2), (fx, p, n, f) => { const o = fx.getBody().k?.cell; if (!o || !o.fixed) return -1; _hit.f = f; _hit.o = o; return f; }); return _hit;
}
const kill = o => { if (o.dead) return; o.dead = true; world.destroyBody(o.b); cells.splice(cells.indexOf(o), 1); };
function shatter(o, a, f) {
  const roof = o.type === 'roof', p = roof ? o.b.getWorldPoint(V(o.k * 1.5, .7)) : V(o.b.getPosition().x, o.b.getPosition().y), n = roof ? 7 : 3, col = roof ? '#c4492f' : o.h?.col || '#ccc'; loosen(o); kill(o);
  for (let i = 0; i < n; i++) { const z = rr(.25, .6), v = rr(3, 11) * f; debris(p.x + rr(-.4, .4) * (n > 3 ? 3 : 1), p.y + rr(-.3, .3), z, z * rr(.5, 1), col, Math.cos(a) * v + rr(-2, 2), Math.sin(a) * v + rr(1, 5)); }
  for (let i = 0; i < 3; i++) P('dust', p.x, p.y, rr(-1, 1), rr(0, 1.5), rr(.8, 1.6), .7);
}

/* ---------- blast: walls and rubble here, targets in game.js (hitTargets) ---------- */
const fall = (d, rad) => cl(1.3 - d / rad, 0, 1);
function blast(x, y, rad, pow, vm = 1, far = false) {
  if (!far) { sfx.boom(rad); if (!calm) shake = Math.min(1, shake + rad * .11); }
  const hit = new Set();
  for (const o of [...cells]) {
    const p = o.type === 'roof' ? o.b.getWorldPoint(V(o.k * 1.4, .7)) : o.b.getPosition(), f = fall(Math.max(0, Math.hypot(p.x - x, p.y - y) - .3), rad); if (!f) continue;
    const a = Math.atan2(p.y - y, p.x - x);
    if (o.fixed) { o.hp -= pow * f; if (o.h) hit.add(o.h); if (o.hp > 0) continue; if (o.hp < -60 || o.type === 'roof') { shatter(o, a, f); continue; } loosen(o); }
    const m = o.b.getMass(), k = m * f * (3 + Math.min(pow, 220) * .055); o.b.applyLinearImpulse(V(Math.cos(a) * k, Math.sin(a) * k + m * 2 * f), o.b.getWorldCenter(), true); o.b.applyAngularImpulse(rr(-1, 1) * m, true);
  }
  for (const h of houses) h.back = h.back.filter(b => Math.hypot(h.x + (b.c + .5) * S - x, h.y + (b.r + .5) * S - y) > rad * .45);
  hit.forEach(settle);
  const n = hitTargets(x, y, rad, pow, vm);
  if (y < gyAt(x) + rad * .8) { scars.push({x, y: gyAt(x), a: Math.atan2(gyAt(x + 1) - gyAt(x - 1), 2), r: rad * .55}); if (scars.length > 40) scars.shift(); }
  P('flash', x, y, 0, 0, .1, rad * .8); P('ring', x, y, 0, 0, .35, rad * 1.3);
  for (let i = 0; i < 12 + rad * 4; i++) { const a = R() * 6.28, v = rr(2, 9) * (rad / 3); P('fire', x, y, Math.cos(a) * v, Math.sin(a) * v + 2, rr(.3, .7), rr(.35, .8) * rad / 3); }
  for (let i = 0; i < 9 + rad * 2; i++) { const a = R() * 6.28, v = rr(.6, 3); P('smoke', x + Math.cos(a), y + Math.sin(a) * .6, Math.cos(a) * v, Math.sin(a) * v + 1.6, rr(1, 2.4), rr(.6, 1.3) * rad / 3); }
  for (let i = 0; i < 14; i++) { const a = R() * 3.14, v = rr(6, 17); P('spark', x, y, Math.cos(a) * v, Math.sin(a) * v, rr(.3, .8), .07); }
  return n;
}
const later = (t, x, y, rad, pow) => booms.push({t, x, y, rad, pow});

/* ---------- particles and labels ---------- */
function P(k, x, y, vx, vy, t, r) { if (parts.length >= 420) parts.shift(); parts.push({k, x, y, vx, vy, t, T: t, r}); }
function pop(x, y, txt, c = '#fff6e6', z = 1) { pops.push({x, y, s: txt, c, z, t: 2.2}); if (pops.length > 4) pops.shift(); }
function stepFx(dt) {
  for (const p of parts) { p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.k === 'fire' || p.k === 'smoke') { p.vx *= 1 - 2 * dt; p.vy *= 1 - 1.5 * dt; } if (p.k === 'spark') p.vy -= 14 * dt; }
  parts = parts.filter(p => p.t > 0);
  for (const o of [...cells]) if (!o.fixed && (o.t -= dt) <= 0) kill(o);
}

/* ---------- drawing helpers ---------- */
const poly = (c, f, ...p) => { c.fillStyle = f; c.beginPath(); for (let i = 0; i < p.length; i += 2) i ? c.lineTo(p[i], p[i + 1]) : c.moveTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
const line = (c, f, w, ...p) => { c.strokeStyle = f; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) i ? c.lineTo(p[i], p[i + 1]) : c.moveTo(p[i], p[i + 1]); c.stroke(); };
const disc = (c, f, x, y, rx, ry = rx) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 6.29); c.fill(); };
const rect = (c, f, x, y, w, h) => { c.fillStyle = f; c.fillRect(x, y, w, h); };
const rnd = (c, f, x, y, w, h, r) => { c.fillStyle = f; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };

/* ---------- camera: metres to pixels and back ---------- */
const K = () => s * cam.z, sX = x => (x - cam.x) * K() + W / 2, sY = y => H / 2 - (y - cam.y) * K(), wX = X => (X - W / 2) / K() + cam.x, wY = Y => (H / 2 - Y) / K() + cam.y;
const restY = z => (H / 2 - band) / (s * z);                      // camera height that puts flat ground just above the buttons
const onS = (x, m = 4) => Math.abs(x - cam.x) < W / 2 / K() + m;

function makeSky() {
  if (!W) return; sky = document.createElement('canvas'); sky.width = W; sky.height = H; const c = sky.getContext('2d'), t = theme, y0 = H - band, gd = c.createLinearGradient(0, 0, 0, y0), M = Math.random;
  t.sky.forEach((k, i) => gd.addColorStop(i / 2, k)); rect(c, gd, 0, 0, W, H);
  const x = W * t.sx, y = y0 * t.sy, r = Math.min(W, H) * .085, q = c.createRadialGradient(x, y, r * .6, x, y, r * 5); q.addColorStop(0, t.sun + 'aa'); q.addColorStop(1, t.sun + '00'); rect(c, q, 0, 0, W, H); disc(c, t.sun, x, y, r);
  if (t.lt) { disc(c, t.sky[1], x + r * .4, y - r * .2, r * .85); for (let i = 0; i < 90; i++) disc(c, '#ffffff' + ['55', '99', 'dd'][M() * 3 | 0], M() * W, M() * H * .6, .5 + M()); }
}
function backHills() {                                           // three far layers; they sink when the camera climbs after a shell
  theme.h.forEach((col, i) => {
    const par = [.1, .2, .34][i], y0 = H - band + (cam.y - restY(cam.z)) * K() * par, hg = [.5, .34, .2][i] * (H - band), off = cam.x * s * par + 900; g.fillStyle = col; g.beginPath(); g.moveTo(0, H);
    for (let x = 0; x <= W + 12; x += 12) { const u = (x + off) / (170 - i * 24) + i * 9; g.lineTo(x, y0 - hg * (.62 + .24 * Math.sin(u) + .14 * Math.sin(u * 2.3 + 1))); } g.lineTo(W, H); g.fill();
  });
}
function tree(t) {
  const dark = theme.lt ? '#141d42' : theme.snow ? '#48617f' : '#3a2a45', mid = theme.lt ? '#22305f' : theme.snow ? '#dfe8f1' : '#59405a'; g.save(); g.translate(t.x, gyAt(t.x) - .1); rect(g, dark, -.1, 0, .2, .9);
  if (t.k) { g.fillStyle = dark; g.beginPath(); g.moveTo(0, t.h); g.quadraticCurveTo(t.h * .24, t.h * .3, 0, .35); g.quadraticCurveTo(-t.h * .24, t.h * .3, 0, t.h); g.fill(); g.fillStyle = mid; g.beginPath(); g.moveTo(0, t.h); g.quadraticCurveTo(t.h * .24, t.h * .3, 0, .35); g.quadraticCurveTo(t.h * .07, t.h * .4, 0, t.h); g.fill(); }
  else { const r = t.h * .3; disc(g, dark, 0, t.h * .5, r * 1.25, r * .8); disc(g, dark, -r * .6, t.h * .42, r * .8, r * .55); disc(g, mid, r * .35, t.h * .56, r * .75, r * .42); } g.restore();
}
function ground() {
  const half = W / 2 / K() + 3, a = cam.x - half, b = cam.x + half, low = cam.y - H / 2 / K() - 2, st = cl(half / 60, .5, 2), path = d => { g.beginPath(); g.moveTo(a, low); for (let x = a; x <= b + st; x += st) g.lineTo(x, gyAt(x) - d); g.lineTo(b + st, low); g.closePath(); };
  const top = topOf(a, b), gd = g.createLinearGradient(0, top, 0, Math.min(low, top - 12)); gd.addColorStop(0, theme.gr[0]); gd.addColorStop(1, theme.gr[1]);
  path(0); g.fillStyle = gd; g.fill(); g.fillStyle = '#00000014'; path(1.5); g.fill(); path(4); g.fill();   // two darker layers under the grass
  g.strokeStyle = '#ffffff4a'; g.lineWidth = .16; g.lineJoin = 'round'; g.beginPath(); for (let x = a; x <= b + st; x += st) x === a ? g.moveTo(x, gyAt(x) - .05) : g.lineTo(x, gyAt(x) - .05); g.stroke();
  for (let k = Math.floor(a / 1.7); k < b / 1.7; k++) { const x = k * 1.7 + (k * 13 % 7) * .2, y = gyAt(x); if (k % 2) line(g, theme.gr[1], .06, x, y, x - .1, y + .28, x, y, x + .12, y + .24); }
  for (const q of scars) if (onS(q.x)) { g.save(); g.translate(q.x, q.y - .08); g.rotate(q.a); disc(g, '#1d101a77', 0, 0, q.r, .26); disc(g, '#1d101a99', 0, 0, q.r * .6, .15); g.restore(); }
}
function drawCell(o) {
  const p = o.b.getPosition(), h = o.hh / 2, w = o.w / 2; g.save(); g.translate(p.x, p.y); g.rotate(o.b.getAngle()); if (!o.fixed) g.globalAlpha = Math.min(1, o.t);
  if (o.type === 'roof') { const k = o.k; poly(g, '#c4492f', 0, 0, k * 4.4, 0, 0, 2.1); for (let i = 1; i < 5; i++) { const y = i * .42 - .3; line(g, '#97301f', .07, 0, y, k * 4.4 * (1 - y / 2.1) * .97, y); } line(g, '#e8745a', .16, k * 4.36, .06, 0, 2.08); }
  else if (o.type === 'bit') { rect(g, o.col, -w, -h, o.w, o.hh); rect(g, '#0000002e', -w, -h, o.w, h * .8); }
  else { rect(g, o.type === 'slab' ? '#b48f74' : o.h.col, -w, -h, o.w, o.hh); rect(g, '#00000026', -w, -h, o.w, .16); rect(g, '#ffffff40', -w, h - .1, o.w, .1); if (o.type === 'stone') { rect(g, '#0000001c', -w, -.04, o.w, .06); rect(g, '#0000001c', (o.v - .5) * .6, 0, .06, h); }
    if (o.hp < o.max * .75) line(g, '#3a2530', .06, -w * .8, h * .7, -.1, .15, .15, -.2, w * .6, -h * .9); if (o.hp < o.max * .4) line(g, '#3a2530', .06, .1, h, 0, .1, -w * .8, -.3); }
  g.restore();
}
function drawHouses() {
  for (const h of houses) if (onS(h.x + 4, 9)) for (const b of h.back) { const x = h.x + b.c * S, y = h.y + b.r * S; rect(g, '#4b3344', x - .01, y - .01, S + .02, S + .02); if (b.r % 4 === 1 && b.c === 3) { rect(g, '#6d4a55', x + .15, y + .1, .85, .95); rect(g, theme.lt ? '#ffd166' : '#93718a', x + .24, y + .2, .67, .75); } }
  for (const h of houses) if (onS(h.x + 4, 9)) for (const c of [0, 6]) if (h.g[c + ',2']) for (const q of [0, S - .14]) rect(g, '#7a5a4c', h.x + c * S + q, h.y, .14, 2 * S);
  for (const o of cells) if (onS(o.b.getPosition().x, 5)) drawCell(o);
}
function drawParts(back) {                                       // back: smoke and dust; then fire, sparks and flashes in front
  for (const p of parts) {
    if ((p.k === 'smoke' || p.k === 'dust') !== back || !onS(p.x, 6)) continue; const k = p.t / p.T;
    if (back) { g.globalAlpha = k * .8; disc(g, p.k === 'dust' ? '#d9bb98' : k > .8 ? '#8a5a4a' : '#4a3d48', p.x, p.y, p.r * (1.7 - k)); }
    else if (p.k === 'fire') { g.globalAlpha = Math.min(1, k * 1.6); disc(g, k > .65 ? '#fff0b0' : k > .35 ? '#ffb02e' : '#f2552c', p.x, p.y, p.r * (.35 + k * .8)); }
    else if (p.k === 'flash') { g.globalAlpha = .9; disc(g, '#fffbe6', p.x, p.y, p.r * (.6 + (1 - k) * .4)); }
    else if (p.k === 'ring') { g.globalAlpha = k * .7; g.strokeStyle = '#fff6e6'; g.lineWidth = .3 * k; g.beginPath(); g.arc(p.x, p.y, p.r * (1.15 - k * .9), 0, 6.29); g.stroke(); }
    else { g.globalAlpha = Math.min(1, k * 2); line(g, '#ffd166', p.r, p.x, p.y, p.x - p.vx * .03, p.y - p.vy * .03); }
  }
  g.globalAlpha = 1;
}
