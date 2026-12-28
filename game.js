'use strict';
/* ---------- state ---------- */
let state = 'menu', level = 1, M = ST[0], tgs = [], shots = [], tracers = [], sal = null, sel = 'mortar', ammo = {}, full = {}, cool = {}, kick = {}, endT = 0, idle = 0, lock = null, sum = 0, intro = 0;
let away = false;                                                // the player went back to aiming: only a guided missile takes the view again
let hello = null;                                                // the new size of the mortar, told when nothing else is being said
let goals = {};                                                  // where the aim of a weapon should land after a move, {x, a, v}: holds until the player changes a or v
let cal = 1;                                                     // size of the mortar, an index of CAL
let follow = null, hold = 0, holdAt = [0, 0], lookX = null, trail = {}, aim = {}, stat = {}, ptr = {on: false}, tipT = 0, bigT = 0, rep = 0, preview = null, preKey = '';
const fresh = () => ({mortar: 1, rocket: 1, guided: 1, gps: 1, diff: 0, eye: 0, gold: 0, max: 1, stars: {}, mute: false}); let own = fresh();
const store = {get() { try { return JSON.parse(localStorage.getItem('rajimat') || 'null'); } catch { return null; } }, set() { try { localStorage.setItem('rajimat', JSON.stringify(own)); } catch {} }};
function load(sv) {                                              // anything missing or broken in an old save falls back to its default
  own = fresh(); if (!sv || typeof sv !== 'object') return; const int = (v, a, b, d) => Number.isFinite(v) ? cl(Math.floor(v), a, b) : d;
  for (const k of WK) own[k] = int(sv[k], 1, LVMAX, 1); own.eye = int(sv.eye, 0, EYEMAX, 0); own.gold = int(sv.gold, 0, 1e6, 0); own.max = int(sv.max, 1, ST.length, 1); own.mute = !!sv.mute; own.diff = int(sv.diff, 0, 2, 0); muted = own.mute;
  if (sv.stars && typeof sv.stars === 'object') for (let i = 1; i <= ST.length; i++) if (sv.stars[i]) own.stars[i] = int(sv.stars[i], 1, 3, 1);
}
const has = k => (full[k] || 0) > 0, left = () => tgs.filter(e => !e.dead);
const canCal = i => level >= CAL[i].lv, cost = k => k === 'mortar' ? CAL[cal].cost : 1, topV = k => k === 'mortar' ? CAL[cal].top : WP[k].v[1];
const usable = k => k === 'mortar' ? has(k) && CAL.some((c, i) => canCal(i) && c.cost <= ammo.mortar) : ammo[k] > 0 && (k !== 'gps' || left().some(e => okT(k, e))), shotsOf = k => Math.floor((ammo[k] || 0) / cost(k));
function setCal(i) { if (!canCal(i) || !has('mortar')) return false; const A = aim.mortar, G = goals.mortar, ok = G && G.a === A.a && G.v === A.v; if (A.v !== A.set) A.want = A.v; cal = i; A.v = A.set = Math.min(A.want, CAL[i].top); if (ok) G.v = A.v; return true; }   // want = the power the player chose: a small size on the way does not lose it
const spec = k => { const l = own[k], w = k === 'mortar' ? {...WP.mortar, ...CAL[cal], n: 1} : WP[k]; return {...w, pow: w.pow * gain.pow(l), rad: w.rad * gain.rad(l), n: k === 'rocket' ? w.salvo + 2 * gain.more(l) : 1}; };
const see = () => Math.min(1, M.see + own.eye * .1), rad = a => a * Math.PI / 180;

/* ---------- flight ---------- */
const PIV = {mortar: [0, .45, 2], rocket: [-1.05, 1.43, 2], guided: [-1.28, 1.43, 1.2], gps: [-1.05, 1.43, 2]};
function muzzle(k, a) { const [x, y, l] = PIV[k]; return {x: WP[k].x + bx + x + Math.cos(rad(a)) * l, y: y + Math.sin(rad(a)) * l}; }
const DT = 1 / 60, push = () => M.wind || 0;
function drift(q, dt) { q.vx += push() * dt; q.vy -= GR * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.t += dt; }   // one step of a free flight, the same for shells and for the line drawn ahead
function fly(k, a, v) {                                          // where a shot would go, without scatter: [[x, y], ...], and where it lands
  const m = muzzle(k, a), q = {...m, vx: Math.cos(rad(a)) * v, vy: Math.sin(rad(a)) * v, t: 0}, pts = [[q.x, q.y]]; while (q.t < 30 && q.y > gyAt(q.x) - .01) { drift(q, DT); pts.push([q.x, q.y]); } return {pts, x: q.x, y: q.y, t: q.t};
}
function fire() {
  if (state === 'intro') skipIntro(); if (state !== 'play' || endT || cool[sel] > 0 || sal || mv || !ourTurn()) return false;
  if (sel === 'mortar') while (cost(sel) > ammo.mortar) { const i = CAL.findLastIndex((c, i) => canCal(i) && c.cost <= ammo.mortar); if (i < 0) break; setCal(i); tip('الذخيرة بتكفّي بس لـ' + CAL[i].the + '. زبّط واضرب', 3); hud(true); return false; }   // the bigger one is too expensive now
  if (!usable(sel)) { tip(ammo[sel] > 0 ? 'ما في هدف واقف للـGPS' : 'خلصت ذخيرة ' + WP[sel].n, 1.6); return false; }
  const k = sel, q = spec(k), A = {...aim[k]}, gr = {k, n: q.n, left: q.n, sum: 0, cnt: 0, hits: 0}; ammo[k] -= cost(k); cool[k] = q.load; heard(q.loud); fired(); lookX = null; ptr.on = false; away = false; sum += k === 'mortar' ? cost(k) / 2 : WP[k].w; stat.shots++; idle = 0; trail[k] = [];
  if (k === 'rocket') { sal = {left: q.n, w: 0, A, q, gr, T: fly(k, A.a, A.v).t}; if (!isG(follow?.k)) { hold = 0; follow = null; } }
  else shoot(k, A, q, gr, 0);
  if (k === 'mortar' && own.mortar > 2) kick.m2 = 1; hud(true); return true;
}
function shoot(k, A, q, gr, dx) {
  const m = muzzle(k, A.a), v = A.v * (1 + rr(-q.spr, q.spr)), o = {k, cal, x: m.x + dx, y: m.y, vx: Math.cos(rad(A.a)) * v, vy: Math.sin(rad(A.a)) * v, t: 0, q, gr, trail: [], best: -99};
  if (dx) o.vx -= dx / sal.T; if (isG(k)) { o.sp = 14; o.dir = rad(A.a); o.e = aimAt(); if (k === 'gps') o.at = mid(o.e); }
  if (trail[k] && !trail[k].own) trail[k].own = o; shots.push(o); kick[k] = 1; if (!follow) { follow = o; hold = 0; } P('flash', o.x, o.y, 0, 0, .08, k === 'mortar' ? 1.4 : 1); for (let i = 0; i < 5; i++) P('smoke', k === 'mortar' ? o.x : WP[k].x + bx + dx - 2.4 + rr(-.4, .4), k === 'mortar' ? o.y : .6, rr(-3, -.5), rr(.3, 1.6), rr(.6, 1.2), .6); k === 'mortar' ? sfx.thump() : sfx.rocket(); return o;
}
const mid = e => [e.x, e.y + e.h * (e.hq ? .35 : .5)], okT = (k, e) => k !== 'gps' || !e.move || !!e.spg && !e.go, aimAt = () => lock && !lock.dead && okT(sel, lock) ? lock : left().find(e => okT(sel, e)) || null;   // GPS cannot be sent at something that drives
const nearest = o => left().sort((a, b) => apart(o, a) - apart(o, b))[0] || null, apart = (o, e) => Math.abs(e.x - o.x) + ((e.x - o.x) * o.vx < 0 ? 120 : 0);   // its target is gone in flight: the closest one, rather ahead than behind
function guide(o, dt) {                                          // the guided missile: climbs over the hills, dives on its target, or goes where the finger is
  if (o.t > WP.guided.life) { drift(o, dt); return; }
  if (o.e?.dead && !o.at) o.e = nearest(o); let want = o.dir; o.hand = !o.at && ptr.on && follow === o;
  if (o.hand) want = Math.atan2(wY(ptr.y) - o.y, wX(ptr.x) - o.x);
  else if (o.e) { const [x, y] = o.at || mid(o.e), dx = x - o.x, dy = y - o.y, hi = topOf(o.x, cl(x, o.x - 45, o.x + 45)) + 17; if (o.t < .5) want = o.dir; else if (Math.abs(dx) < Math.max(12, -dy * .62 + 9) && o.y > y) o.dive = 1, want = Math.atan2(dy, dx); else o.dive = 0, want = Math.atan2(cl((hi - o.y) * .09, -1, 1.6), Math.sign(dx)); }
  let d = want - o.dir; d = Math.atan2(Math.sin(d), Math.cos(d)); o.dir += cl(d, -o.q.turn * dt, o.q.turn * dt); o.sp = Math.min(44, o.sp + 26 * dt); if (o.dive || o.hand) o.sp = Math.min(o.sp, 34);
  o.vx = Math.cos(o.dir) * o.sp; o.vy = Math.sin(o.dir) * o.sp; o.x += o.vx * dt; o.y += o.vy * dt; o.t += dt; if (Math.random() < .5) P('smoke', o.x, o.y, 0, 0, .7, .35);
}
function strike(x0, y0, x1, y1) {                                // what a shell meets on its way: a block, a target, the ground
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / .4)); let best = null; const r = houses.length ? ray(x0, y0, x1, y1) : null; if (r?.o) best = r.f;
  for (let i = 1; i <= n; i++) { const f = i / n; if (best !== null && f > best) break; const x = lerp(x0, x1, f), y = lerp(y0, y1, f); if (y <= gyAt(x) || tgs.some(e => !e.dead && !e.hq && Math.abs(x - e.x) < e.w * .46 && y > e.y - 1 && y < e.y + e.h * .9)) { best = f; break; } }
  return best === null ? null : [lerp(x0, x1, best), lerp(y0, y1, best)];
}
function stepShot(o, dt) {
  const x = o.x, y = o.y; isG(o.k) ? guide(o, dt) : drift(o, dt); if (o.y > gyAt(o.x)) { if (!o.trail.length || Math.hypot(o.x - o.trail[o.trail.length - 1][0], o.y - o.trail[o.trail.length - 1][1]) > 1.2) o.trail.push([o.x, o.y]); if (o.trail.length > 26) o.trail.shift(); }
  if (trail[o.k]?.own === o && (!trail[o.k].length || o.x - trail[o.k][trail[o.k].length - 1][0] > 1.5)) trail[o.k].push([o.x, o.y]);
  const p = strike(x, y, o.x, o.y); if (p) return burst(o, p[0], p[1]); if (o.x > LEN + 60 || o.x < -95 || o.t > 40) gone(o, true);
}
function burst(o, x, y) { const n = blast(x, y, o.q.rad, o.q.pow, o.q); o.gr.hits += n; o.gr.sum += x; o.gr.cnt++; gone(o); holdAt = [x, y]; }
function gone(o, lost) {
  o.dead = true; shots.splice(shots.indexOf(o), 1); if (follow === o) { follow = null; hold = o.k === 'rocket' ? 2.6 : 2; holdAt = [cl(o.x, -60, LEN + 40), Math.max(o.y, gyAt(o.x))]; }
  const G = o.gr; if (--G.left > 0) return; report(G, lost);
}
function report(G) {                                             // the spotter: short or long, and by how much
  if (!G.cnt) { rep = 0; if (!G.shot) tip('طلعت برّات الساحة', 2.2); return; } const x = G.sum / G.cnt; if (G.hits) { rep = 0; pop(x, gyAt(x) + 9, 'إصابة!', '#8ff5dc', 1.5); return; }
  const e = left().sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0]; if (!e) return; rep = Math.round((e.x - x) * UNIT / 10) * 10; stat.rep = {dx: e.x - x, e};
  const s = (rep > 0 ? 'قصيرة ' : 'طويلة ') + Math.abs(rep) + ' متر'; pop(x, gyAt(x) + 8, s, '#ffd166', 1.4); tip(s + (Math.abs(rep) < 700 ? '، قرّبت' : ''), 3.2);
}

/* ---------- targets ---------- */
const boxD = (e, x, y) => Math.hypot(Math.max(0, Math.abs(e.x - x) - e.w / 2), Math.max(0, y - e.y - e.h, e.y - y));
function hitTargets(x, y, rad, pow, vm) {                        // vm = a number for all, or a weapon with its own shares for concrete and armour
  const q = typeof vm === 'number' ? {vm, am: vm} : vm; vm = e => e.bun ? q.vm : e.arm ? q.am : 1;                        // called by blast(); how many targets it hurt
  let n = 0; for (const e of [...tgs]) { if (e.dead) continue; const f = fall(boxD(e, x, y), rad); if (!f) continue; if (e.hq) { const p = hqHp(e); if (p < e.was - .01) { n++; e.flash = .14; } e.was = p; continue; } n++; hurt(e, pow * f * vm(e)); } return n;
}
function hqHp(e) {                                               // a building: how much of it stands, or how cracked it is, whichever is worse. It is lost at 45% standing or 30% of its strength
  let q = 0; for (const o of cells) if (o.h === e.hq && o.fixed) q += o.hp; return cl(Math.min((e.hq.left - .45) / .55, (q / e.hq.sum - .3) / .7), 0, 1);
}
function hurt(e, d) { if (e.dead || !(d > 0)) return; e.hp -= d; e.flash = .14; if (e.hp > 0) { sfx.hit(); return; } die(e); }
function die(e) {
  e.hp = 0; e.dead = now || .001; stat.kills++; pop(e.x, e.y + e.h + 3, '\u200e+' + e.pts, '#fff6e6', 1.1); stat.pts += e.pts; if (lock === e) lock = null; if (shots.length + (sal ? 1 : 0) < 1) idle = 0;
  if (!e.hq) for (let i = 0; i < 7; i++) debris(e.x + rr(-e.w, e.w) / 2.6, e.y + rr(.4, e.h), rr(.4, 1.3), rr(.25, .6), i % 3 ? '#66704a' : '#2c2926', rr(-7, 7), rr(5, 13));
  if (e.boom) later(.17, e.x, e.y + 1, e.boom[0], e.boom[1] * e.max / TG[e.k].hp); else later(.12, e.x, e.y + 1, 3.5, 30); if (!calm && (e.boom || e.hq)) slow = .4; hud(true);
}
function stepTarget(e, dt) {
  e.flash -= dt; if (e.dead) return;
  if (e.hq) { e.hp = hqHp(e); if (e.hp <= 0) { for (const k in e.hq.g) if (e.hq.g[k].r > 2) loosen(e.hq.g[k]); die(e); } return; }
  if (e.x1 !== undefined && (!e.spg || e.go)) { if (e.wait > 0) e.wait -= dt; else { e.x += e.dir * 3 * dt; if (e.x < e.x0 || e.x > e.x1) { e.x = cl(e.x, e.x0, e.x1); e.dir *= -1; e.wait = 2; e.go = 0; } } e.y = gyAt(e.x); e.sl = Math.atan((gyAt(e.x + 1.5) - gyAt(e.x - 1.5)) / 3); }
  if (e.k === 'aa') {                                            // shoots at rockets and missiles, one at a time; shells of the mortar are too small for it
    e.cd -= dt; e.fl -= dt; let o = null, d = e.r; for (const q of shots) if (q.k !== 'mortar') { const r = Math.hypot(q.x - e.x, q.y - e.y); if (r < d) { d = r; o = q; } } if (!o) return; e.aim = Math.atan2(o.y - e.y - 2, o.x - e.x); if (e.cd > 0) return;
    e.cd = e.load; e.fl = .12; sfx.flak(); const ok = R() < e.hit; tracers.push({x0: e.x + Math.cos(e.aim) * 2.4, y0: e.y + 2 + Math.sin(e.aim) * 2.4, x1: o.x + (ok ? 0 : rr(-3, 3)), y1: o.y + (ok ? 0 : rr(1, 4)), t: .16}); if (!ok) return;
    P('flash', o.x, o.y, 0, 0, .1, 1.4); for (let i = 0; i < 10; i++) P('fire', o.x, o.y, rr(-5, 5), rr(-4, 5), .5, .5); for (let i = 0; i < 4; i++) P('smoke', o.x, o.y, rr(-1, 1), rr(0, 1), 1.2, .7); stat.down++; o.gr.shot = 1; if (isG(o.k)) { pop(o.x, o.y + 2, 'وقّعوه!', '#ff8f6b', 1.2); tip('الدفاع الجوي وقّع الصاروخ. اضربو بالهاون', 3); } gone(o);
  }
}

/* ---------- a stage ---------- */
function build(L) {
  level = L; M = ST[L - 1]; theme = TH[(L - 1) % TH.length]; hillsP = [[-100, 0], [32, 0], ...M.g]; LEN = M.g[M.g.length - 1][0] + 15;
  cells = []; houses = []; parts = []; scars = []; pops = []; booms = []; shots = []; tracers = []; tgs = []; sal = follow = lock = lookX = preview = null; preKey = ''; hold = endT = idle = shake = slow = sum = rep = 0; trail = {}; stat = {shots: 0, kills: 0, pts: 0, down: 0}; newWorld();
  const T = 1 + (L - 1) * TOUGH; for (const [k, x, o] of M.t) { const d = TG[k], e = {k, ...d, x, y: gyAt(x), hp: d.hp * T, max: d.hp * T, flash: 0, cd: 1, fl: 0}; if (d.house) { e.hq = house(x - 3.5 * S, o || 1, T); e.y = e.hq.y; e.h = (o || 1) * 4 * S + 2; e.hp = e.max = 1; e.was = 1; } if (d.move) Object.assign(e, {x0: Math.min(x, o), x1: Math.max(x, o), dir: o > x ? 1 : -1, wait: 1}); if (d.spg) e.cd2 = 0; tgs.push(e); }
  WK.forEach((k, i) => { full[k] = M.a[i] ? (M.a[i] + (k === 'rocket' ? 0 : gain.more(own[k]))) * (i ? 1 : 2) : 0; ammo[k] = full[k]; cool[k] = kick[k] = 0; aim[k] = {a: WP[k].a0, v: WP[k].v0}; }); if (!has(sel)) sel = WK.find(has); cal = 1; goals = {}; hello = null; foeBuild(); MX0 = arty() ? 56 : 12;
  trees = []; clouds = []; for (let i = 0, x = 36; x < LEN + 40; i++, x += 4 + (i * 7 % 9)) if (!M.t.some(([k, a, b]) => x > a - 7 && x < (TG[k].move ? b : a) + 7 || TG[k].move && b < a && x > b - 7 && x < a + 7)) trees.push({x, h: 2.4 + (i * 5 % 7) * .4, k: i % 3}); for (let i = 0; i < LEN / 9; i++) clouds.push({x: rr(-30, LEN + 40), y: rr(34, 130), r: rr(3, 7)});
  resize();
}
function start(L) { hideAll(); build(cl(L, 1, ST.length)); state = 'intro'; intro = 0; $('hud').hidden = false; cards(); resize(); const e = tgs[tgs.length >> 1]; cam.x = e.x; cam.y = e.y + 7; cam.z = .75; big('مرحلة ' + L + '\n' + M.n); tip(null); hud(true); }
function skipIntro() { if (state !== 'intro') return; state = 'play'; const c = CAL.find(c => c.lv === level && c.hello); if (M.tip) tip(M.tip, 8); hello = c || null; hud(true); }
const grade = () => { const t = WK.reduce((a, k) => a + full[k] * (k === 'mortar' ? .5 : WP[k].w), 0), r = 1 - sum / t; return r >= .45 && hp >= 50 ? 3 : r >= .2 ? 2 : 1; };   // stars: share of the ammunition that is left; 3 only with half of the battery whole
function win() {
  const st = grade(), was = own.stars[level] || 0, pay = Math.round((100 + level * 15) * (was ? .25 : 1) * DIFF[own.diff].pay) + Math.max(0, st - was) * 40; own.gold += pay; own.stars[level] = Math.max(st, was); own.max = Math.max(own.max, Math.min(ST.length, level + 1)); stat.pay = pay; state = 'won'; store.set(); sfx.win(); dialog('won', st);
}
function lose() { if (state !== 'play') return; state = 'lost'; sfx.lose(); dialog('lost'); }

/* ---------- one tick ---------- */
function step(dt) {
  now += dt; if (state === 'pause') return; world.step(dt, 6, 2); stepFx(dt); for (const k in kick) kick[k] = Math.max(0, kick[k] - dt * 4); for (const t of tracers) t.t -= dt; tracers = tracers.filter(t => t.t > 0); for (const p of pops) { p.t -= dt; p.y += dt * .8; } pops = pops.filter(p => p.t > 0);
  if (state === 'intro') { intro += dt; if (intro > 4.2) skipIntro(); }
  for (const e of tgs) stepTarget(e, dt); for (const k of WK) cool[k] -= dt;
  if (sal && (sal.w -= dt) <= 0) { sal.w = .13; const two = own.rocket > 2 && sal.left % 2; shoot('rocket', sal.A, sal.q, sal.gr, two ? TWIN.rocket : 0); if (--sal.left <= 0) sal = null; }
  if (state === 'play') foeStep(dt); for (const o of [...shots]) if (!o.dead) stepShot(o, dt);
  for (const b of [...booms]) if ((b.t -= dt) <= 0) { booms.splice(booms.indexOf(b), 1); blast(b.x, b.y, b.rad, b.pow, .5); }
  if (state !== 'play') return; if (hello && tipT <= 0 && !shots.length && !sal && !inc.length) { tip(hello.hello + '. الزر حدّ القوة', 7); hello = null; }
  if (!left().length) { if (!endT) endT = now + 1.7; if (now > endT && !booms.length) win(); return; }
  if (shots.length || sal || booms.length || WK.some(usable) || ammo.gps > 0 && left().some(e => e.spg)) idle = 0; else if ((idle += dt) > 2.2) lose();
}
const speedUp = () => state === 'play' && shots.length && !inc.length && !dr && !ptr.on && follow && follow.t > .8 && !left().some(e => Math.abs(e.x - follow.x) < 32) ? 1.8 : 1;   // the long middle of a flight runs faster
let acc = 0, hudT = 0, last = 0;
function tick(dt) {
  if (state !== 'pause') { slow -= dt; acc += dt * (slow > 0 ? .4 : speedUp()); while (acc >= DT) { acc -= DT; step(DT); } }
  if ((hudT -= dt) < 0) { hudT = .1; hud(); } if (state === 'pause') return;   // the words of the spotter and the view wait too
  shake = Math.max(0, shake - dt * 2.2); hold -= dt; if (!follow && shots.length && state === 'play' && lookX === null && (hold <= 0 || shots.some(o => isG(o.k))) && !(ptr.on && ptr.drag)) follow = shots.find(o => isG(o.k)) || (away ? null : shots[0]); moveCam(dt); if (tipT > 0 && (tipT -= dt) <= 0) $('tip').hidden = true; if (bigT > 0 && (bigT -= dt) <= 0) $('big').style.opacity = 0;
}
function moveCam(dt) {
  let x, y, z = 1, sp = 3.5; const rest = () => { z = 1; x = -9 + W / s / 2; y = restY(1); if (W / s > 60) x = 18; x += bx; };
  const spot = (tx, ty, tz) => { z = tz; x = tx; y = Math.max(ty, gyAt(tx) + restY(tz)); };
  if (state === 'menu') { spot(60 + Math.sin(now * .07) * 55, 0, .8); sp = 1; }
  else if (state === 'intro') { const e = tgs[tgs.length >> 1]; if (intro < 1.7) { spot(e.x, e.y + 5, .8); } else { rest(); sp = 2.2; } }
  else if (follow) { const f = follow; spot(f.x + cl(f.vx * .12, -6, 6), f.y + (f.vy < 0 ? -3 : 1), f.hand ? .75 : .62); sp = 7; }
  else if (hold > 0 || endT || state === 'won' || state === 'lost') { spot(holdAt[0], holdAt[1] + 3, .82); sp = 4; }
  else if (lookX !== null) spot(lookX, gyAt(lookX) + 4, .72); else { rest(); if (ptr.on && ptr.drag) z = .8, x = bx - 9 + W / s / z / 2, y = restY(.8); }
  const k = 1 - Math.exp(-sp * dt); cam.x = lerp(cam.x, x, k); cam.y = lerp(cam.y, y, k); cam.z = lerp(cam.z, z, k);
}

/* ---------- drawing ---------- */
function ahead() {                                               // the dotted line; computed again only when something changed
  if (isG(sel) || !aim[sel] || mv) return null; const A = aim[sel], key = [sel, A.a, A.v, level, own.eye, bx].join(); if (key !== preKey) { preKey = key; const f = fly(sel, A.a, A.v); preview = {pts: f.pts.slice(0, Math.max(2, f.pts.length * see() | 0)), x: f.x, y: f.y, whole: see() >= 1}; } return preview;
}
function draw() {
  const jx = (Math.random() * 2 - 1) * shake * 9, jy = (Math.random() * 2 - 1) * shake * 9; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.drawImage(sky, 0, 0, W, H); backHills();
  const k = K(); g.setTransform(k * dpr, 0, 0, -k * dpr, (W / 2 - cam.x * k + jx) * dpr, (H / 2 + cam.y * k + jy) * dpr);
  for (const c of clouds) if (onS(c.x, 12)) { g.globalAlpha = theme.lt ? .16 : .42; const col = theme.lt ? '#8fa0d6' : '#ffffff'; disc(g, col, c.x, c.y, c.r, c.r * .3); disc(g, col, c.x + c.r * .5, c.y + c.r * .22, c.r * .6, c.r * .27); disc(g, col, c.x - c.r * .55, c.y + c.r * .12, c.r * .5, c.r * .2); g.globalAlpha = 1; }
  for (const t of trees) if (onS(t.x)) tree(t); ground(); if (onS(-10, 70)) drawCamp(); for (const e of tgs) if (onS(e.x, 8)) drawTarget(e); drawHouses(); drawParts(true);
  if (state === 'play' && !shots.length && !sal) { const p = ahead(); if (p) for (let i = 0; i < p.pts.length; i += 6) { const [x, y] = p.pts[i]; if (onS(x)) { g.globalAlpha = .95 - .6 * i / p.pts.length; disc(g, WP[sel].c, x, y, .24 / cam.z); } } g.globalAlpha = 1; }
  for (const e of tgs) if (onS(e.x, 8) && !e.dead) { const y = e.y + e.h + 1.2, w = 4; if (e.hp < e.max) { rect(g, '#00000077', e.x - w / 2, y, w, .36); rect(g, '#ff6b35', e.x - w / 2, y, w * e.hp / e.max, .36); } if (isG(sel) && aimAt() === e) mark(e.x, mid(e)[1], e.w * .62, WP[sel].c); }
  for (const o of shots) drawShot(o); drawFoes(); for (const t of tracers) { g.globalAlpha = Math.min(1, t.t * 8); line(g, '#ffe9a3', .22, t.x0, t.y0, t.x1, t.y1); g.globalAlpha = 1; } drawParts(false);
  g.setTransform(dpr, 0, 0, dpr, 0, 0); if (theme.snow && !calm) { g.fillStyle = '#ffffffcc'; for (let i = 0; i < 70; i++) g.fillRect((((i * 97.3 - now * (20 + i % 5 * 9 - push() * 40) - cam.x * k * .4) % W) + W) % W, (i * 53.7 + now * (38 + i % 7 * 9)) % H, 2 + i % 2, 2 + i % 2); }
  g.textAlign = 'center'; for (const p of pops) { const z = Math.round(17 * p.z); g.font = `400 ${z}px Lalezar,Tajawal,sans-serif`; g.globalAlpha = Math.min(1, p.t * 2); const w = g.measureText(p.s).width / 2 + 8, X = cl(sX(p.x), w, W - w), Y = cl(sY(p.y), topH + z, H - band); g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = '#2a1633'; g.strokeText(p.s, X, Y); g.fillStyle = p.c; g.fillText(p.s, X, Y); g.globalAlpha = 1; } if (state !== 'menu') map();
}
function mark(x, y, r, c) { g.strokeStyle = c; g.lineWidth = .18; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(x, y, r, i * 1.571 + now * 1.2, i * 1.571 + now * 1.2 + .9); g.stroke(); } }
let MX0 = 12;                                                    // metres left of 0 on the map: more where the battery can move
const mapX = (x, w) => (x + MX0) / (LEN + MX0) * w, mapW = X => X / $('map').clientWidth * (LEN + MX0) - MX0;
function map() {                                                 // the whole field: hills, targets, the line ahead, the last shot, what is in the air
  const c = $('map'), w = c.clientWidth, h = c.clientHeight; if (!w) return; if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); } const m = c.getContext('2d'); m.setTransform(dpr, 0, 0, dpr, 0, 0); m.clearRect(0, 0, w, h);
  const k = (h - 10) / 135, X = x => mapX(x, w), Y = y => h - 8 - y * k; m.save(); m.fillStyle = theme.h[1]; m.beginPath(); m.moveTo(0, h); for (let i = 0; i <= w; i += 3) m.lineTo(i, Y(gyAt(i / w * (LEN + MX0) - MX0))); m.lineTo(w, h); m.fill();
  const a = X(cam.x - W / 2 / K()), b = X(cam.x + W / 2 / K()); m.fillStyle = '#ffffff1f'; m.fillRect(a, 0, b - a, h); const path = (p, col, n, dash) => { m.strokeStyle = col; m.lineWidth = n; m.setLineDash(dash); m.beginPath(); p.forEach(([x, y], i) => i ? m.lineTo(X(x), Y(y)) : m.moveTo(X(x), Y(y))); m.stroke(); m.setLineDash([]); };
  if (trail[sel]?.length > 1) path(trail[sel], '#ffffff6e', 1.5, []); if (!shots.length && !sal && state === 'play') { const p = ahead(); if (p) path(p.pts, WP[sel].c, 2.5, [4, 4]); }
  disc(m, '#5ce0c0', X(10 + bx), Y(0) - 3, 4); if (dr && !dr.dead) disc(m, '#ff8f6b', X(dr.x), Y(dr.y) - 8, 2.6); for (const q of inc) if (q.on) { const p = incAt(q); disc(m, '#ff4d3d', X(p.x), Math.max(4, Y(p.y)), 3.2); line(m, '#ff4d3d', 1.6, X(q.x1) - 3, h - 3, X(q.x1), h - 9, X(q.x1) + 3, h - 3); } for (const e of tgs) { const y = Y(gyAt(e.x)) - 4; if (e.dead) { line(m, '#ffffff66', 1.5, X(e.x) - 2.5, y - 2.5, X(e.x) + 2.5, y + 2.5); line(m, '#ffffff66', 1.5, X(e.x) - 2.5, y + 2.5, X(e.x) + 2.5, y - 2.5); } else { disc(m, INK, X(e.x), y, 5); disc(m, e.k === 'aa' ? '#ffd166' : e.spg ? '#ff9ec4' : '#ff4d3d', X(e.x), y, 3.6); if (isG(sel) && e === aimAt()) { m.strokeStyle = WP[sel].c; m.lineWidth = 2; m.beginPath(); m.arc(X(e.x), y, 7, 0, 6.29); m.stroke(); } } }
  for (const o of shots) disc(m, '#fff6e6', X(o.x), Math.max(4, Y(o.y)), 2.6); m.restore();
}
