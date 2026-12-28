'use strict';
/* ---------- drawing of weapons and targets. c = any canvas, origin on the ground, y up; t = look 1 to 3 (comes from the level) ---------- */
const INK = '#241a2c', look3 = lv => Math.min(3, 1 + (lv >> 1)), SC = 1.5;
const wheelA = (c, x, r) => { disc(c, INK, x, r, r); disc(c, '#93a3b5', x, r, r * .5); };
function cab(c, K, C, t) {                                       // front of a truck, looks to the right
  rnd(c, INK, -1.5, .3, 3, .34, .08); rnd(c, '#7a6a86', -1.45, .42, 2.9, .16, .05);
  poly(c, INK, .55, .5, 1.52, .5, 1.52, 1.02, 1.28, 1.56, .55, 1.56); poly(c, K, .62, .56, 1.45, .56, 1.45, 1, 1.23, 1.49, .62, 1.49); poly(c, '#bfe6ff', .95, 1.02, 1.36, 1.02, 1.18, 1.4, .95, 1.4); rect(c, C, .62, .7, .83, .1); disc(c, '#ffe08a', 1.44, .66, .07, .1);
  if (t > 1) { poly(c, INK, .8, .98, 1.48, .98, 1.4, 1.14, .8, 1.14); poly(c, '#8494ab', 1.4, .4, 1.62, .4, 1.62, .78, 1.4, .92); }
  if (t > 2) { line(c, INK, .05, .68, 1.5, .6, 2.3); poly(c, '#ffd166', .6, 2.3, .6, 2, .2, 2.15); }
  for (const x of [-1.05, -.4, 1]) wheelA(c, x, .28);
}
const ART = {
  mortar(c, a, kick, t, full, z = 1) {                           // z = size, from CAL
    c.save(); c.scale(Math.sqrt(z), Math.sqrt(z));
    disc(c, '#00000040', 0, 0, 1.4, .12); const x = -1; line(c, '#3d5a63', .2, x - .1, .08, x, .55, x + .12, .08); rnd(c, '#5b8a90', x - .17, .5, .36, .5, .1); disc(c, '#e0a57e', x, 1.14, .15); c.fillStyle = '#dff5ef'; c.beginPath(); c.arc(x, 1.17, .2, 0, 3.14); c.fill();
    rnd(c, INK, -.6, 0, 1, .16, .06); line(c, INK, .1, .15, 1.2, .75, .05); line(c, INK, .1, .15, 1.2, .5, .05);
    const w = (.26 + t * .05) * Math.sqrt(z), l = 1.35; c.save(); c.translate(0, .3); c.rotate(a); c.translate(-kick * .35, 0); rnd(c, INK, -.1, -w / 2 - .06, l + .16, w + .12, .08); rnd(c, '#dfe6ec', -.05, -w / 2, l + .06, w, .06); rect(c, '#93a3b5', -.05, -w / 2, l + .06, w * .35); rect(c, WP.mortar.c, l * .55, -w / 2, .2, w);
    if (t > 1) rect(c, '#8494ab', l * .85, -w / 2 - .06, .16, w + .12); if (t > 2) { rect(c, '#ffd166', l * .3, -w / 2 - .06, .14, w + .12); rect(c, '#ffd166', l * .85, -w / 2 - .06, .16, w + .12); } c.restore(); disc(c, INK, 0, .3, .17); c.restore();
  },
  rocket(c, a, kick, t, full = true) {
    const K = ['', '#5b8a90', '#5f7f7a', '#5d6b80'][t], C = WP.rocket.c; disc(c, '#00000040', 0, 0, 1.6, .12); cab(c, K, C, t);
    poly(c, INK, -1, .6, -.3, .6, -.5, 1.05, -.85, 1.05); c.save(); c.translate(-.7, .95); c.rotate(a); c.translate(-kick * .2, 0); const n = 3 + t, h = .22, y0 = -n * h / 2; rnd(c, INK, -.72, y0 - .1, 2.05, n * h + .2, .08); rnd(c, K, -.66, y0 - .04, 1.93, n * h + .08, .06);
    for (let i = 0; i < n; i++) { const y = y0 + i * h; rnd(c, i % 2 ? '#dfe6ec' : '#c3cfdb', -.6, y + .025, 1.88, h - .05, .04); disc(c, INK, 1.28, y + h / 2, .05, h * .38); if (full) poly(c, '#d8344a', 1.24, y + .04, 1.5, y + h / 2, 1.24, y + h - .04); }
    rect(c, C, -.1, y0 - .04, .16, n * h + .08); if (t > 1) rect(c, t > 2 ? '#ffd166' : '#8494ab', .75, y0 - .08, .12, n * h + .16); c.restore();
  },
  guided(c, a, kick, t, full = true) {
    const K = ['', '#4f7f78', '#4a6f7c', '#4d5a78'][t], C = WP.guided.c; disc(c, '#00000040', 0, 0, 1.6, .12); cab(c, K, C, t);
    poly(c, INK, -1.1, .6, -.3, .6, -.6, 1.1, -1, 1.1); c.save(); c.translate(-.85, .95); c.rotate(a); c.translate(-kick * .2, 0); line(c, INK, .2, -.5, -.2, 1.5, -.2); line(c, '#8494ab', .09, -.45, -.2, 1.45, -.2); if (full) { c.translate(.55, .06); missile(c, t); } c.restore();
    line(c, INK, .08, .15, .6, .15, 1.9); c.save(); c.translate(.15, 1.95); c.rotate(.5); poly(c, INK, -.05, -.4, .3, 0, -.05, .4); disc(c, C, .22, 0, .08); c.restore();
  },
  gps(c, a, kick, t, full = true) {                              // a truck with two big tubes and a satellite dish
    const K = ['', '#56708f', '#4f6786', '#46597a'][t], C = WP.gps.c; disc(c, '#00000040', 0, 0, 1.6, .12); cab(c, K, C, t); poly(c, INK, -1, .6, -.3, .6, -.5, 1.05, -.85, 1.05); c.save(); c.translate(-.7, .95); c.rotate(a); c.translate(-kick * .2, 0); rnd(c, INK, -.72, -.5, 2.15, 1, .1); rnd(c, K, -.66, -.44, 2.03, .88, .08);
    for (const y of [-.4, .03]) { rnd(c, '#dfe6ec', -.58, y, 1.95, .37, .06); disc(c, INK, 1.38, y + .185, .06, .16); if (full) poly(c, C, 1.34, y + .06, 1.66, y + .185, 1.34, y + .31); } rect(c, C, -.1, -.44, .18, .88); if (t > 1) rect(c, t > 2 ? '#ffd166' : '#8494ab', .8, -.48, .13, .96); c.restore();
    line(c, INK, .07, .42, 1.4, .42, 1.95); c.fillStyle = INK; c.beginPath(); c.arc(.42, 2.15, .3, 3.3, 6.1); c.fill(); disc(c, C, .42, 2.2, .07);
  }};
function missile(c, t, C = WP.guided.c) {                                         // nose to the right, 2 m long
  poly(c, '#d8344a', -.95, .1, -.6, .1, -.95, .42); poly(c, '#d8344a', -.95, -.1, -.6, -.1, -.95, -.42); rnd(c, INK, -1, -.2, 1.75, .4, .1); rnd(c, '#fff6e6', -.95, -.14, 1.65, .28, .07); rect(c, '#c9bdb0', -.95, -.14, 1.65, .09); poly(c, INK, .68, .2, 1.18, 0, .68, -.2); poly(c, C, .7, .13, 1.05, 0, .7, -.13); if (t > 1) rect(c, '#ffd166', .1, -.14, .14, .28); if (t > 2) rect(c, '#ffd166', -.2, -.14, .14, .28);
}
function drawShot(q) {
  const n = Math.hypot(q.vx, q.vy) || 1, u = q.vx / n, w = q.vy / n, big = 1 + .5 / cam.z, L = q.trail; 
  for (let i = 1; i < L.length; i++) { g.globalAlpha = i / L.length * .6; line(g, i > L.length - 4 ? '#ffb347' : '#fff1e2', (q.k === 'rocket' ? .22 : .3) * big * (.4 + .6 * i / L.length), L[i - 1][0], L[i - 1][1], L[i][0], L[i][1]); } g.globalAlpha = 1;
  g.save(); g.translate(q.x, q.y); g.rotate(Math.atan2(w, u)); g.scale(big, big); if (isG(q.k)) { disc(g, '#ffb347', -1.15, 0, .4 + Math.random() * .2, .14); missile(g, look3(own[q.k]), WP[q.k].c); }
  else if (q.k === 'mortar') { poly(g, INK, -.75, .24, -.35, .05, -.35, -.05, -.75, -.24); if (CAL[q.cal]?.n === '120+' && q.t > .5 && q.t < 1.7) disc(g, '#ffb347', -1.2, 0, .7, .2); const z = CAL[q.cal ?? 1].sz; g.scale(z, z); disc(g, INK, .05, 0, .5, .24); disc(g, WP.mortar.c, .08, .02, .38, .15); }
  else { disc(g, '#ffb347', -.62, 0, .3, .1); line(g, INK, .24, -.45, 0, .35, 0); line(g, '#fff6e6', .13, -.4, 0, .1, 0); line(g, '#d8344a', .14, .18, 0, .35, 0); } g.restore();
}
function flag(c, x, y, h, col) { line(c, INK, .1, x, y, x, y + h); const k = Math.sin(now * 4 + x) * .08; poly(c, col, x, y + h, x - 1.1, y + h - .25 + k, x, y + h - .7); }
const man = (c, x, y = 0) => { line(c, '#454d35', .2, x - .1, y + .08, x, y + .55, x + .12, y + .08); rnd(c, '#66704a', x - .18, y + .5, .36, .5, .1); disc(c, '#e0a57e', x, y + 1.13, .15); c.fillStyle = '#454d35'; c.beginPath(); c.arc(x, y + 1.17, .2, 0, 3.14); c.fill(); };
const bags = (c, x0, n, y = 0) => { for (let r = 0; r < 2; r++) for (let i = 0; i < n - r; i++) { rnd(c, '#a8844f', x0 + i * .92 + r * .46, y + r * .44, .9, .45, .2); rnd(c, '#cfab74', x0 + .1 + i * .92 + r * .46, y + r * .44 + .24, .68, .13, .06); } };
/* targets, about w wide and h high, the middle of the foot at 0, 0. They look to the left, at us */
const TA = {
  tent(c) { poly(c, INK, -2.6, 0, 0, 2.95, 2.6, 0); poly(c, '#7b8456', -2.4, .06, 0, 2.75, 2.4, .06); poly(c, '#5c6640', 0, 2.75, 2.4, .06, .7, .06); poly(c, '#2c2536', -.9, .06, -.35, 1.7, .1, .06); poly(c, '#95a06b', -2.4, .06, -2.1, .06, 0, 2.45, 0, 2.75); flag(c, 0, 2.7, 1.5, '#d8344a'); },
  depot(c) {
    const box = (x, y, w, h, col) => { rect(c, INK, x - .06, y, w + .12, h + .06); rect(c, col, x, y + .05, w, h - .05); rect(c, '#0000002e', x, y + .05, w, h * .3); line(c, '#00000055', .07, x + .12, y + .15, x + w - .12, y + h - .12); rect(c, '#ffd166', x + w * .36, y + h * .55, w * .28, h * .22); };
    box(-2.6, 0, 1.6, 1.2, '#6f7b4d'); box(-.95, 0, 1.7, 1.25, '#7f6a43'); box(.8, 0, 1.8, 1.2, '#6f7b4d'); box(-1.8, 1.25, 1.6, 1.15, '#8a764b'); box(-.1, 1.25, 1.7, 1.15, '#66724a'); for (let i = 0; i < 3; i++) { line(c, INK, .3, 1.9 + i * .3, 1.35, 1.9 + i * .3, 1.9); poly(c, '#d8344a', 1.77 + i * .3, 1.9, 2.03 + i * .3, 1.9, 1.9 + i * .3, 2.3); }
  },
  fuel(c) {
    for (const x of [-1.7, 1.5]) line(c, INK, .24, x, 0, x, .8); rnd(c, INK, -2.25, .55, 4.5, 2.7, 1); rnd(c, '#c9d2da', -2.15, .65, 4.3, 2.5, .9); rnd(c, '#8c9aab', -2.15, .65, 4.3, 1, .5); rnd(c, '#ffffff8c', -1.7, 2.5, 3.3, .24, .1); rect(c, '#d8344a', -.55, .65, 1.1, 2.5); poly(c, '#ffd166', 0, 2.55, -.36, 1.75, .36, 1.75); poly(c, '#ff6b35', 0, 2.2, -.22, 1.65, .22, 1.65);
    rect(c, INK, -.35, 3.2, .7, .35); line(c, INK, .08, 1.75, 0, 1.75, 3.2, 2.1, 3.2, 2.1, 0); for (let y = .4; y < 3; y += .5) line(c, INK, .06, 1.75, y, 2.1, y);
  },
  gun(c, e) { bags(c, -2.5, 5); man(c, 1.55); line(c, INK, .24, 0, .8, 1.5, .12); c.save(); c.translate(0, 1.25); c.rotate(2.6 + Math.sin(now * .5 + e.x) * .05); rnd(c, INK, -.8, -.24, 3.6, .48, .1); rnd(c, '#6f7c52', -.7, -.16, 3.3, .32, .07); rnd(c, INK, 2.5, -.32, .5, .64, .08); c.restore(); poly(c, INK, -.35, .5, .25, .45, .1, 2.2, -.5, 2.05); poly(c, '#7b895b', -.26, .58, .15, .54, .03, 2.08, -.4, 1.96); wheelA(c, .1, .58); },
  radar(c) { rect(c, INK, -1.5, 0, 3, 1.35); rect(c, '#66704a', -1.4, .08, 2.8, 1.2); rect(c, '#7f8a5e', -1.4, 1, 2.8, .28); rect(c, '#2c2536', .35, .2, .6, .85); line(c, INK, .3, 0, 1.3, 0, 3.7); const k = Math.cos(now * 1.3); c.save(); c.translate(0, 4.1); c.scale(Math.abs(k) < .15 ? .15 : k, 1); c.fillStyle = INK; c.beginPath(); c.ellipse(0, 0, 1.75, 1.2, 0, 0, 6.29); c.fill(); c.fillStyle = '#dfe6ec'; c.beginPath(); c.ellipse(0, 0, 1.6, 1.05, 0, 0, 6.29); c.fill(); for (const r of [1.1, .55]) { c.strokeStyle = '#93a3b5'; c.lineWidth = .08; c.beginPath(); c.ellipse(0, 0, r, r * .65, 0, 0, 6.29); c.stroke(); } line(c, INK, .1, 0, 0, .9, 0); disc(c, '#ff4d3d', .9, 0, .17); c.restore(); },
  truck(c, e) { c.save(); c.scale((e.dir || -1) * SC * 1.05, SC * 1.05); const p = (e.x * 3) % 6.28; rnd(c, INK, -1.75, .3, 3.4, .3, .08); poly(c, INK, .55, .5, 1.62, .5, 1.62, 1, 1.35, 1.6, .55, 1.6); poly(c, '#66704a', .63, .56, 1.54, .56, 1.54, .98, 1.29, 1.52, .63, 1.52); poly(c, '#bfe6ff', .95, 1.02, 1.42, 1.02, 1.22, 1.4, .95, 1.4); rnd(c, INK, -1.75, .52, 2.2, 1.28, .3); rnd(c, '#7f8a5e', -1.68, .58, 2.06, 1.15, .26); for (const x of [-1.15, -.6, -.05]) line(c, '#5c6640', .07, x, .6, x, 1.7); for (const x of [-1.2, -.5, 1.05]) { wheelA(c, x, .3); line(c, INK, .05, x - Math.cos(p) * .15, .3 + Math.sin(p) * .15, x + Math.cos(p) * .15, .3 - Math.sin(p) * .15); } c.restore(); },
  aa(c, e) { rnd(c, INK, -2.2, 0, 4.4, .95, .42); for (let i = 0; i < 5; i++) wheelA(c, -1.65 + i * .82, .32); poly(c, INK, -2.3, .9, -1.8, 1.65, 1.9, 1.65, 2.2, .9); poly(c, '#5b6745', -2.1, .97, -1.7, 1.55, 1.82, 1.55, 2.05, .97); rnd(c, INK, -.9, 1.5, 1.9, 1.05, .25); rnd(c, '#7b895b', -.8, 1.58, 1.7, .88, .2); c.save(); c.translate(0, 2.1); c.rotate(e.aim ?? 2.4); for (const y of [-.32, .32]) { rnd(c, INK, 0, y - .13, 2.3, .26, .06); rnd(c, '#8494ab', .1, y - .06, 2.1, .12, .03); } if (e.fl > 0) disc(c, '#fff0b0', 2.6, 0, .55, .4); c.restore(); disc(c, '#ff4d3d', .5, 2.25, .14); },
  bunker(c) { poly(c, INK, -3.7, 0, -2.7, 2.7, -1.6, 3.15, 1.8, 3.15, 2.8, 2.7, 3.7, 0); poly(c, '#a8a29a', -3.55, .05, -2.6, 2.6, -1.55, 3, 1.75, 3, 2.7, 2.6, 3.55, .05); poly(c, '#857f7a', 1, .05, 1.2, 3, 1.75, 3, 2.7, 2.6, 3.55, .05); poly(c, '#cbc5ba', -2.6, 2.6, -1.55, 3, 1.75, 3, 1.72, 2.8, -1.5, 2.8); rect(c, INK, -2.2, 1.35, 2.7, .62); rect(c, '#ff8a2b66', -2.1, 1.42, 2.5, .2); line(c, INK, .2, -1.4, 1.65, -3.2, 1.8); line(c, '#857f7a', .07, -2.9, .9, 2.9, .9); poly(c, '#d8344a', 1.35, 1.2, 1.7, 1.9, 2.05, 1.2); }
};
function drawTarget(e) {
  if (!e.dead && !e.hq) { g.save(); g.translate(e.x, e.y); g.rotate(e.sl || 0); disc(g, '#00000038', 0, 0, e.w * .55, .16); TA[e.k](g, e); if (e.flash > 0) { g.globalAlpha = .5; rnd(g, '#fff', -e.w / 2, 0, e.w, e.h, .6); g.globalAlpha = 1; } if (e.hp < e.max * .55 && Math.random() < .12) P('smoke', e.x + rr(-1, 1), e.y + e.h * .8, 0, 1.6, 1.4, .6); g.restore(); }
  if (e.dead && !e.hq) { g.save(); g.translate(e.x, e.y); for (let i = 0; i < 7; i++) { const u = (i / 6 - .5) * e.w, h = .4 + (i * 37 % 5) * .16; poly(g, i % 2 ? '#2c2536' : '#4a3d48', u - .6, -.1, u - .2, h, u + .3, h * .7, u + .7, -.1); } disc(g, '#ff8a2b55', 0, .3, e.w * .3, .3); g.restore(); if (now - e.dead < 14 && Math.random() < .1) P('smoke', e.x + rr(-1, 1), e.y + .8, 0, 1.8, 2, .8); }
}
function drawCamp() {                                            // our side: bunker with a radio mast, sandbags, the weapons
  g.save(); g.translate(-5, 0); rnd(g, '#4a3a55', -8, 0, 11, 3, .4); poly(g, '#65516f', -8, 3, 3, 3, 3.4, 3.4, -8, 3.4); rect(g, '#2a1f33', -2.6, 1.2, 4.2, .6); rect(g, '#ffd166', -2.4, 1.36, 1.3, .24); line(g, '#2a1f33', .16, 0, 3.4, 0, 8); const a = now * 1.4; line(g, '#fff6e6', .1, -Math.cos(a) * .9, 8, Math.cos(a) * .9, 8); disc(g, Math.sin(now * 5) > 0 ? '#5ce0c0' : '#1d7f78', 0, 8.35, .15); g.restore(); bags(g, 30.6, 2); if (arty()) grove(); const mvg = mv ? Math.sin(now * 30) * .05 : 0;
  for (const k of WK) {
    if (!has(k)) continue; const l = own[k], t = look3(l), up = ammo[k] > 0 && !sal, two = l > 2 ? TWIN[k] : 0, A = aim[k].a * Math.PI / 180;
    for (const dx of two ? [two, 0] : [0]) { g.save(); g.translate(WP[k].x + dx + bx, mvg); if (mv && mv.to < mv.from && k !== 'mortar') { g.translate(0, 0); g.scale(-1, 1); } g.scale(SC, SC); ART[k](g, mv ? k === 'mortar' ? 1.2 : .12 : A, kick[k], t, up, CAL[cal].sz); g.restore(); }
    if (sel === k && !mv && (state === 'play' || state === 'intro')) { const y = 5.4 + (calm ? 0 : Math.sin(now * 4) * .2); const x = WP[k].x + bx; poly(g, WP[k].c, x - .6, y + .8, x + .6, y + .8, x, y); }
  }
  if (arty()) { drawGun(); bushes(); }
}
const TWIN = {mortar: 3, rocket: 5.4, guided: 0, gps: 0};                 // from level 3 on a second one stands behind (0 = no room)
function iconW(cv2, k, lv) { const c = cv2.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 184, 100); c.setTransform(k === 'mortar' ? 42 : 38, 0, 0, k === 'mortar' ? -42 : -38, 92, 92); k === 'eye' ? iconEye(c, lv) : ART[k](c, k === 'mortar' ? 1.1 : k === 'rocket' ? .5 : .55, 0, look3(lv), true, k === 'mortar' ? CAL[cv2.closest('#cards') ? cal : 1].sz : 1); }
function iconEye(c, lv) { for (const x of [-.62, .62]) { disc(c, INK, x, 1.05, .62, .66); disc(c, '#8c6f96', x, 1.05, .5, .54); disc(c, '#7fe9ff', x, 1.05, .34, .37); disc(c, '#ffffffb0', x - .1, 1.18, .1); } rect(c, INK, -.2, .85, .4, .35); for (let i = 0; i < lv; i++) disc(c, '#ffd166', -.4 + i * .4, .2, .12); }
