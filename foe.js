'use strict';
/* ---------- the enemy shoots back: self-propelled guns, a spotter drone, and our answer: move, or shoot the drone down ----------
   Only in stages with `gap` in ST (seconds between two enemy salvos) and at least one such gun.
   fix   how well they know where we are, 0 to 1. The sound of our shots (WP.loud, CAL.loud) gives them a rough idea, never more than FO.ear; only their drone really sees us. Under FO.see they hold
         their fire; the better they know it, the closer the shells fall. Moving the battery sets it back to 0. The place at FO.back is cover among trees: shots sound half as loud, and the drone sees us only from right above
   bx    where the battery stands: 0, or FO.back after a move. Every weapon stands at WP.x + bx */
const FO = {see: .3, back: -42, move: 2.3, rest: 4, wide: 70, ear: .5, hush: .5, eye: 20, eyeIn: 6, mid: 16, half: 14, first: 2.6, drone: .075, hit: .5, load: .8, again: 18};
/* turn: 'us' our turn, 'fly' our shot is in the air, 'foe' theirs, '' = no turns (hard, or a stage where nobody shoots back) */
let turn = '', clock = 0, wait = 0;
const turns = () => arty() && !!DIFF[own.diff].turns, ourTurn = () => !turns() || turn === 'us' || !spgs().length;
const fired = () => { if (turns()) turn = 'fly'; };
function give() { turn = 'us'; clock = DIFF[own.diff].clock; hud(); }
const spotted = () => hid() ? !!dr.over : dr.saw > .8;            // in turns: among the trees only a drone right above us at the end of our turn counts
function theirs() {                                              // their turn: the drone reports, then one gun answers if they know enough
  turn = 'foe'; wait = 1; if (dr && !dr.dead && spotted()) fix = Math.min(1, fix + .5); if (dr) dr.saw = 0; const l = spgs(); if (!l.length) return; if (fix >= FO.see) salvoAt(l[turnG++ % l.length]); else if (!told.pass) { told.pass = 1; tip('العدو بعدو ما عرف مكاننا', 2); } hud();
}
function turnStep(dt) {
  if (!turns() || endT || !spgs().length) { turn = turns() ? 'us' : ''; clock = 0; return; }
  if (turn === 'us') { if (!mv && clock > 0 && (clock -= dt) <= 0) { clock = 0; tip('خلص وقتك!', 1.6); theirs(); } }
  else if (turn === 'fly') { if (!shots.length && !sal && !booms.length) theirs(); }
  else if (turn === 'foe' && !inc.length && (wait -= dt) <= 0) give();
}
let bx = 0, mv = null, rest = 0, hp = 100, fix = 0, tok = 0, inc = [], dr = null, drLeft = 0, drT = 0, mg = {cd: 0, a: 1.2, fl: 0}, turnG = 0, told = {};
const hid = () => bx === FO.back;
const spgs = () => tgs.filter(e => e.spg && !e.dead), arty = () => !!M.gap;
function foeBuild() { bx = 0; mv = null; rest = fix = tok = turnG = 0; hp = 100; inc = []; dr = null; drLeft = M.dr || 0; drT = 7; mg = {cd: 0, a: 1.2, fl: 0}; told = {}; turn = turns() ? 'us' : ''; clock = DIFF[own.diff].clock; }
function heard(n) { if (!arty() || !spgs().length) return; const was = fix; fix = Math.max(fix, Math.min(FO.ear, fix + n * (hid() ? FO.hush : 1))); if (was < FO.see && fix >= FO.see) tok = Math.max(tok, FO.first); }
function move() {                                                // the whole battery drives to its other place; the aim is corrected so that shots still land where they did
  if (state === 'intro') skipIntro(); if (state !== 'play' || !arty() || mv || rest > 0 || sal || endT || !ourTurn()) return false;
  const l = {}; for (const k of ['mortar', 'rocket']) if (has(k)) { const G = goals[k], A = aim[k]; l[k] = G && G.a === A.a && G.v === A.v ? G.x : fly(k, A.a, A.v).x; }
  mv = {from: bx, to: bx ? 0 : FO.back, t: 0, l}; lookX = null; hiss(1.6, 300, .3, 'lowpass', 160); hud(); return true;
}
function arrive() {
  bx = mv.to; if (dr) dr.saw = 0; let far = false; const l = mv.l; mv = null; rest = turns() ? 0 : FO.rest; fix = 0; trail = {}; preKey = '';
  for (const k in l) { let [lo, hi] = WP[k].v; const A = aim[k]; if (fly(k, A.a, hi).x <= l[k]) lo = hi; for (let i = 0; i < 15 && hi > lo; i++) { const m = (lo + hi) / 2; fly(k, aim[k].a, m).x < l[k] ? lo = m : hi = m; } A.want = Math.round(hi * 1000) / 1000; A.v = A.set = Math.min(A.want, topV(k)); goals[k] = {x: l[k], a: A.a, v: A.v}; if (k === sel && fly(k, A.a, A.v).x < l[k] - 3) far = true; }
  if (far) tip(sel === 'mortar' && cal < 3 ? 'من هون الهاون ما بيوصل. كبّر الحجم أو غيّر الزاوية' : 'من هون ما بيوصل. غيّر الزاوية', 3.5);
  if (turns() && spgs().length) theirs();
}
function foeStep(dt) {
  if (mv) { mv.t += dt; const u = Math.min(1, mv.t / FO.move); bx = lerp(mv.from, mv.to, u * u * (3 - 2 * u)); if (Math.random() < .5) P('dust', bx + rr(0, 28), .4, rr(-1, 1), 1, 1, .7); if (u >= 1) arrive(); } else rest -= dt;
  mg.cd -= dt; mg.fl -= dt; if (!arty()) return; tok -= dt;
  for (const e of tgs) if (e.spg) { e.cd2 -= dt; e.kick = Math.max(0, (e.kick || 0) - dt * 2); }
  const l = spgs().filter(e => e.cd2 <= 0 && !e.go); if (!turns() && l.length && !endT && !mv && fix >= FO.see && tok <= 0) salvoAt(l[turnG++ % l.length]);
  for (const q of [...inc]) {
    if ((q.w -= dt) > 0) continue; if (!q.on) { q.on = 1; const e = q.e; e.kick = 1; P('flash', q.x0, q.y0, 0, 0, .1, 2); for (let i = 0; i < 6; i++) P('smoke', q.x0, q.y0, rr(-4, 1), rr(0, 2), 1.2, .8); hiss(.4, 500, .25); }
    q.t += dt; if (!q.cry && q.T - q.t < 1.3) { q.cry = 1; tone(1500, 380, 1.3, .12); } if (q.t >= q.T) { inc.splice(inc.indexOf(q), 1); land(q); }
  }
  droneStep(dt); turnStep(dt);
}
function salvoAt(e) {
  lookX = null; const g = e.spg, x = bx + FO.mid + rr(-1, 1) * (1 - fix) * FO.wide, y0 = e.y + 3.4, x0 = e.x - 3.5, T = cl(Math.sqrt(8 * (topOf(0, x0) + 14 - y0 / 2) / GR), 5.2, 8);
  for (let i = 0; i < (g.burst || 1); i++) inc.push({e, w: .3 + i * .55, t: 0, T, x0, y0, x1: x + (i ? rr(-6, 6) : 0), dmg: g.dmg * DIFF[own.diff].dmg, rad: g.rad});
  e.cd2 = g.cd; tok = M.gap * .85 * rr(.9, 1.2); stat.foe = (stat.foe || 0) + 1; if (e.x1 !== undefined) e.go = 1, e.wait = 2.5;
  if (!told.inc) { told.inc = 1; tip(turns() ? 'كشفوك! بدورك فيك تضرب أو «تنقل» لمكان تاني' : 'كشفوك! كبوس «انقل» قبل ما توصل القذيفة', 4.5); }
}
const incAt = q => { const u = q.t, vx = (q.x1 - q.x0) / q.T, vy = (gyAt(q.x1) - q.y0 + GR * q.T * q.T / 2) / q.T; return {x: q.x0 + vx * u, y: q.y0 + vy * u - GR * u * u / 2, vx, vy: vy - GR * u}; };
function land(q) {
  blast(q.x1, gyAt(q.x1) + .3, q.rad, 60, 0); const d = Math.abs(q.x1 - bx - FO.mid), f = cl(1.15 - Math.max(0, d - FO.half) / q.rad, 0, 1); if (endT || !f) { stat.miss = (stat.miss || 0) + 1; return; }
  hp = Math.max(0, hp - q.dmg * Math.min(1, f)); stat.hurt = (stat.hurt || 0) + 1; pop(q.x1, 9, 'صابونا!', '#ff8f6b', 1.3); hud(); if (hp <= 0) lose();
}
const nextInc = () => inc.length ? Math.min(...inc.map(q => q.T - q.t + Math.max(0, q.w))) : 0;

/* ---------- their drone ---------- */
function droneStep(dt) {
  if (!dr) { if (drLeft > 0 && spgs().length && !endT && (drT -= dt) <= 0) { drLeft--; dr = {x: bx + 75, y: 13, vx: -14, vy: 0, t: 0, hp: 2, fl: 0}; if (!told.dr) { told.dr = 1; tip('درون عدو! كبوس عليها لتوقّعها قبل ما تكشف مكانك', 5); } } return; }
  const o = dr; o.t += dt; o.fl -= dt;
  if (o.dead) { o.vy -= 12 * dt; o.x += o.vx * dt; o.y += o.vy * dt; P('smoke', o.x, o.y, 0, .5, .8, .4); if (o.y <= gyAt(o.x)) { blast(o.x, gyAt(o.x) + .3, 2, 10, 0); dr = null; drT = FO.again; } return; }
  const tx = bx + FO.mid + Math.sin(o.t * .55) * 10, ty = 9 + Math.sin(o.t * 1.3) * .5; o.vx += cl(cl((tx - o.x) * 1.5, -15, 15) - o.vx, -20 * dt, 20 * dt); o.x += o.vx * dt; o.y += (ty - o.y) * Math.min(1, dt * 1.2);
  o.over = !mv && Math.abs(o.x - bx - FO.mid) < (hid() ? FO.eyeIn : FO.eye); if (o.over) o.saw = (o.saw || 0) + dt; if (o.over && !mv && !turns() && spgs().length) { const was = fix; fix = Math.min(1, fix + FO.drone * dt); if (was < FO.see && fix >= FO.see) tok = Math.max(tok, FO.first); }
}
const gunAt = () => [bx + 1.7, 1.9];                              // the soldier with the anti-drone gun walks with the battery
function flak() {                                                // one beam: the drone loses its signal, the second time it falls
  if (state !== 'play' || !dr || dr.dead || mg.cd > 0 || mv || Math.abs(dr.x - bx) > 62) return false; const GUN = gunAt(); mg.cd = FO.load; mg.fl = .3; mg.a = Math.atan2(dr.y - GUN[1], dr.x - GUN[0]); const ok = R() < FO.hit;
  mg.to = [dr.x + (ok ? 0 : rr(-3, 3)), dr.y + (ok ? 0 : rr(1, 3))]; tone(900, 1500, .28, .16, 'sawtooth');
  if (ok) { dr.fl = .15; for (let i = 0; i < 6; i++) P('spark', dr.x, dr.y, rr(-6, 6), rr(-3, 6), .4, .06); if (--dr.hp <= 0) { dr.dead = 1; dr.vy = 2; stat.dr = (stat.dr || 0) + 1; pop(dr.x, dr.y + 2, 'ضاعت إشارتها!', '#8ff5dc', 1.3); sfx.boom(1.5); P('flash', dr.x, dr.y, 0, 0, .1, 1.6); } } return true;
}

/* ---------- drawing ---------- */
function plane(c, t, flash) {                                    // from the drone game: long wings, bulb nose, twin tail, pusher propeller. Looks to the right
  const A = flash ? '#fff' : '#4a4452', B = '#2c2733', D = '#17121c'; line(c, B, .1, -.7, .02, -2, .1); poly(c, B, -2.15, .08, -1.8, .08, -1.95, .85, -2.3, .85); poly(c, A, -2, .06, -1.62, .06, -1.8, .78, -2.12, .78);
  poly(c, B, -.55, .2, .5, .24, -1.5, 1.35, -1.85, 1.3); poly(c, B, -.4, -.02, .45, 0, 1.15, -1.05, .75, -1.1); rnd(c, B, -1.05, -.26, 2.5, .5, .22); rnd(c, A, -1.05, -.12, 2.55, .42, .2); disc(c, A, 1.2, .08, .46, .32); rect(c, '#ff4d3d', -.5, .05, .8, .08);
  poly(c, A, -.5, .22, .5, .26, -1.4, 1.22, -1.7, 1.18); disc(c, D, .85, -.32, .2); disc(c, '#ff4d3d', .92, -.36, .09); line(c, D, .06, -1.16, .06 - Math.cos(t * 50) * .5, -1.16, .06 + Math.cos(t * 50) * .5);
}
function drawFoes() {
  if (dr) { const o = dr; if (o.over && !o.dead) { g.globalAlpha = .16; poly(g, '#ff4d3d', o.x, o.y - .4, o.x - 7, gyAt(o.x), o.x + 7, gyAt(o.x)); g.globalAlpha = 1; } g.save(); g.translate(o.x, o.y); g.rotate(o.dead ? Math.sin(o.t * 9) : 0); g.scale(o.vx < 0 ? -1.15 : 1.15, 1.15); plane(g, o.t, o.fl > 0); g.restore(); if (!o.dead) mark(o.x, o.y, 2.9, '#ff4d3d'); }
  for (const q of inc) if (q.on) {
    const p = incAt(q), n = Math.hypot(p.vx, p.vy), u = p.vx / n, w = p.vy / n, b = 1 + .4 / cam.z; for (let i = 1; i < 9; i++) { g.globalAlpha = .55 * (1 - i / 9); line(g, i < 3 ? '#ff8a5c' : '#e8d4cb', .3 * b, p.x - p.vx * i * .03, p.y - p.vy * i * .03, p.x - p.vx * (i - 1) * .03, p.y - p.vy * (i - 1) * .03); } g.globalAlpha = 1; line(g, INK, .5 * b, p.x - u * b * .7, p.y - w * b * .7, p.x + u * b * .5, p.y + w * b * .5); line(g, '#ff4d3d', .26 * b, p.x - u * b * .4, p.y - w * b * .4, p.x + u * b * .4, p.y + w * b * .4);
    const y = gyAt(q.x1) + .1, k = q.t / q.T; g.globalAlpha = calm ? .7 : .45 + .4 * Math.abs(Math.sin(now * 7)); g.strokeStyle = '#ff4d3d'; g.lineWidth = .22; for (const r of [q.rad, q.rad * (2.4 - 1.4 * k)]) { g.beginPath(); g.ellipse(q.x1, y, r, r * .14, 0, 0, 6.29); g.stroke(); } g.globalAlpha = 1;
  }
}
function drawGun() {                                             // a soldier with an anti-drone rifle on his shoulder
  const [x, y] = gunAt(); g.save(); g.translate(x, 0); g.scale(1.5, 1.5); line(g, '#3d5a63', .2, -.12, .08, 0, .55, .14, .08); rnd(g, '#5b8a90', -.18, .5, .36, .55, .1); disc(g, '#e0a57e', 0, 1.2, .15); g.fillStyle = '#dff5ef'; g.beginPath(); g.arc(0, 1.23, .2, 0, 3.14); g.fill(); g.restore();
  g.save(); g.translate(x, y - .35); g.rotate(mg.a); rnd(g, INK, -.6, -.17, 2.3, .34, .08); rnd(g, '#b79bff', .5, -.11, 1.1, .22, .05); rect(g, INK, 1.5, -.34, .14, .68); g.restore();
  if (mg.fl > 0 && mg.to) { g.globalAlpha = Math.min(1, mg.fl * 4) * .8; line(g, '#b79bff', .5, x + Math.cos(mg.a) * 1.7, y + Math.sin(mg.a) * 1.7, ...mg.to); line(g, '#fff6e6', .16, x + Math.cos(mg.a) * 1.7, y + Math.sin(mg.a) * 1.7, ...mg.to); g.globalAlpha = 1; }
}
const GROVE = [[-46, 7, 0], [-41.5, 6, 1], [-35, 7.6, 2], [-28.5, 6.4, 0], [-23, 7.4, 1], [-15.5, 6.8, 2], [-49, 5.6, 1]], BUSH = [-44, -33, -25.5, -19.5, -13.4];
function grove() { for (const [x, h, k] of GROVE) if (onS(x)) tree({x, h, k}); }
function bushes() { const a = theme.lt ? '#1b2650' : theme.snow ? '#8ea3bd' : '#4c4a3a', b = theme.lt ? '#2b3a70' : theme.snow ? '#e3ebf3' : '#6a6a48'; for (const x of BUSH) if (onS(x)) { disc(g, a, x, .55, 1.7, .95); disc(g, a, x + 1.2, .4, 1.1, .7); disc(g, b, x + .3, .85, 1, .5); } }   // in front of the weapons
/* hull = tracks and body, about 7 wide, guns to the left */
function tracks(c, w, col, n) { disc(c, '#00000030', 0, 0, w * .55, .16); rnd(c, INK, -w / 2, 0, w, 1.15, .5); const s = (w - 1.1) / (n - 1); for (let i = 0; i < n; i++) wheelA(c, -w / 2 + .55 + i * s, .38); poly(c, INK, -w / 2 - .25, 1.05, -w / 2 + .5, 1.95, w / 2 - .1, 1.95, w / 2, 1); poly(c, col, -w / 2 - .02, 1.12, -w / 2 + .58, 1.85, w / 2 - .22, 1.85, w / 2 - .12, 1.12); rect(c, '#00000030', -w / 2 + .1, 1.12, w - .3, .2); }
function tube(c, e, x, y, len, w, brake) { c.save(); c.translate(x, y); c.rotate(Math.PI - .82); c.translate(-(e.kick || 0) * .7, 0); rnd(c, INK, -.3, -w / 2 - .07, len + .3, w + .14, .08); rnd(c, '#7f8a5e', -.25, -w / 2, len + .2, w, .06); rect(c, '#00000033', -.25, w * .1, len + .2, w * .4); if (brake) { rnd(c, INK, len - .5, -w / 2 - .17, .65, w + .34, .08); rect(c, '#5c6640', len - .3, -w / 2 - .08, .12, w + .16); } c.restore(); }
Object.assign(TA, {
  m109(c, e) { tube(c, e, -.3, 2.6, 4, .34, true); tracks(c, 6.6, '#6b7550', 6); poly(c, INK, -1.4, 1.9, -1, 3.45, 2.9, 3.45, 3.15, 1.9); poly(c, '#7b865c', -1.22, 1.98, -.88, 3.33, 2.8, 3.33, 3, 1.98); poly(c, '#949f70', -.93, 3.12, -.88, 3.33, 2.8, 3.33, 2.83, 3.12); rect(c, INK, 1.2, 3.4, .9, .28); rect(c, '#d8344a', 1.5, 2.3, .7, .5); },
  pzh(c, e) { tube(c, e, -.6, 2.8, 5.4, .36, true); tracks(c, 7.6, '#5d6b52', 7); poly(c, INK, -2, 1.9, -1.5, 3.2, -.6, 3.75, 3.4, 3.75, 3.6, 1.9); poly(c, '#6f7e60', -1.8, 1.98, -1.35, 3.12, -.5, 3.62, 3.28, 3.62, 3.45, 1.98); poly(c, '#8a9978', -.75, 3.45, -.5, 3.62, 3.28, 3.62, 3.3, 3.42); for (let i = 0; i < 4; i++) rect(c, '#4c5943', .3 + i * .7, 2.3, .45, .7); rect(c, INK, 2, 3.7, .8, .35); rect(c, '#ffd166', -1.2, 2.3, .5, .22); },
  caesar(c, e) { const m = e.go && e.wait <= 0; c.save(); if (m && e.dir > 0) c.scale(-1, 1); if (m) { c.save(); c.translate(1.2, 2.2); c.rotate(-.12); rnd(c, INK, -4.2, -.2, 4.8, .42, .08); rnd(c, '#8d8157', -4.1, -.12, 4.6, .26, .06); c.restore(); } else tube(c, e, 1.7, 1.9, 4.6, .32, true); disc(c, '#00000030', 0, 0, 3.8, .16); rnd(c, INK, -3.6, .62, 7.2, .5, .1); rnd(c, '#7a6f4d', -3.5, .7, 7, .3, .06); poly(c, INK, -3.7, .9, -3.6, 2, -3.1, 2.9, -1.4, 2.9, -1.4, .9); poly(c, '#a89a6a', -3.55, 1, -3.46, 1.95, -3, 2.75, -1.53, 2.75, -1.53, 1); poly(c, '#bfe6ff', -3.35, 1.95, -2.95, 2.6, -2.2, 2.6, -2.2, 1.95); rnd(c, INK, .8, 1, 2.2, 1.1, .15); rnd(c, '#8d8157', .9, 1.08, 2, .9, .1); for (const x of [-2.6, 1.2, 2.6]) { wheelA(c, x, .55); } if (!m) line(c, INK, .3, 3.3, .9, 4, .05); c.restore(); },
  pion(c, e) { tube(c, e, 1.2, 2.5, 7.2, .52, false); tracks(c, 8.4, '#56613f', 7); poly(c, INK, -4.3, 1.9, -3.9, 2.75, -1.7, 2.75, -1.5, 1.9); poly(c, '#687450', -4.1, 1.98, -3.77, 2.63, -1.8, 2.63, -1.65, 1.98); rect(c, '#bfe6ff', -3.7, 2.2, .7, .28); poly(c, INK, .4, 1.8, .9, 3, 2.1, 3, 2.6, 1.8); poly(c, '#7b865c', .58, 1.88, 1, 2.86, 2, 2.86, 2.4, 1.88); line(c, INK, .34, 3.9, 1.5, 5, .2); poly(c, INK, 4.6, 0, 5.3, 0, 5.2, .9, 4.7, .8); man(c, 3, 1.9); }
});
