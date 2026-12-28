'use strict';
load(store.get()); $('hud').hidden = true; build(own.max); state = 'menu'; menu(); sound(); moveCam(9);
function frame(t) { requestAnimationFrame(frame); const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; if (!self.__hold) tick(dt); draw(); }
requestAnimationFrame(frame);
/* for the tests */
self.__game = {ST, WP, TG, WK, PRICE, gain, cam, UNIT, LVMAX, EYEMAX, TA, start, build, fire, fly, tick, step, draw, turn: turnAim, choose, tip, CAL, FO, setCal, nextCal, topV, usable, shotsOf, cost, move, flak, incAt, nextInc, spgs, heard, nextLock, buy, price, load, fresh, store, blast, hurt, spec, gyAt, sX, sY, wX, wY, resize, pause, resume, menu, stages, skipIntro, see, grade, aimAt, km, mapX, km,
  seed(n) { rand = () => (n = (n * 16807) % 2147483647) / 2147483647; }, get s() { return {state, level, M, tgs, shots, sal, sel, ammo, full, cool, aim, own, stat, houses, cells, parts, booms, follow, hold, lookX, lock, endT, sum, trail, preview, rep, ptr, W, H, s, band, topH, LEN, muted, shake, now, tracers, cal, bx, mv, rest, hp, fix, tok, inc, dr, drLeft, mg, turn, clock}; }, DIFF, isG, okT, turns, ourTurn, set clock(v) { clock = v; }, look(x) { lookX = x; }, set fix(v) { fix = v; }, set tok(v) { tok = v; }, set hp(v) { hp = v; }, set dr(v) { dr = v; }, set drT(v) { drT = v; }, foeStep, land, set own(v) { own = v; }, set lock(v) { lock = v; }};
