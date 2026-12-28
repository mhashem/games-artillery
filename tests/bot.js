/* players for the tests: `sharp` always aims right, `human` starts with an error and corrects with what the spotter says */
window.BOT = (() => {
  const G = window.__game, st = () => G.s, run = (n, until) => { for (let i = 0; i < n; i++) { if (until && until()) return true; care(); G.step(1 / 60); } return until ? !!until() : true; };
  /* what a player does besides aiming: shoots the drone, and moves when shells come. dodge = share of the salvos it reacts to in time */
  let dodge = -1, late = 0, seen = null;
  const care = () => { const s = st(); if (s.state !== 'play' || !s.M.gap || dodge < 0) return; if (s.dr && !s.dr.dead && s.mg.cd <= -.35) G.move && G.flak(); if (!G.turns() && s.inc.length && !s.mv) { if (seen !== s.inc[0]) { seen = s.inc[0]; late = (s.now * 997 % 1) < dodge ? .5 + (s.now * 577 % 1) * 1.2 : 99; } if ((late -= 1 / 60) <= 0) G.move(); } };
  const at = (e, t) => { if (e.x1 === undefined || e.spg && !e.go) return e.x; let x = e.x, d = e.dir, w = Math.max(0, e.wait); for (let i = 0; i < t * 60; i++) { if (w > 0) w -= 1 / 60; else { x += d * .05; if (x < e.x0 || x > e.x1) { x = Math.max(e.x0, Math.min(e.x1, x)); d = -d; w = 2; if (e.spg) return x; } } } return x; };
  function solve(k, e) {                                         // angle and speed that land on e
    const [a0, a1] = G.WP[k].ang, v0 = G.WP[k].v[0], v1 = G.topV(k); let best = null;
    for (let a = a0; a <= a1; a += 3) {
      let lo = v0, hi = v1, f; const miss = v => { f = G.fly(k, a, v); return f.x - at(e, f.t); }; if (miss(hi) < 0 || miss(lo) > 0) continue;
      for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; miss(m) < 0 ? lo = m : hi = m; }
      const d = Math.abs(miss(hi)); if (d < 1.5 && (!best || (k === 'mortar' ? a > best.a && a < 74 : Math.abs(a - 42) < Math.abs(best.a - 42)))) best = {a, v: hi, d};
    } return best;
  }
  function size(e) { const l = e.bun || e.arm ? [2, 3, 1, 0] : [1, 0, 2, 3]; for (const i of l) { if (G.CAL[i].cost > st().ammo.mortar || !G.setCal(i)) continue; const q = solve('mortar', e); if (q) return q; } return null; }   // sizes of the mortar to try, best first
  function plan() {                                              // which weapon at which target
    const s = st(), l = s.tgs.filter(e => !e.dead), aa = l.find(e => e.k === 'aa'), am = s.ammo; if (!l.length) return null;
    const near = e => l.filter(q => q !== e && Math.abs(q.x - e.x) < 9 && !q.bun).length, order = [];
    if (aa && am.mortar) order.push(['mortar', aa]); if (am.guided && (!aa || !am.mortar)) for (const e of l) if (e.arm || e.x1 !== undefined) order.push(['guided', e]);
    if (am.gps && (!aa || !am.mortar)) for (const e of l) if ((e.bun || e.hq) && G.okT('gps', e)) order.push(['gps', e]);
    if (am.rocket && !aa) for (const e of l) if (!e.bun && near(e)) order.push(['rocket', e]); if (am.mortar) for (const e of l) if (e.x1 === undefined) order.push(['mortar', e]);
    for (const k of ['guided', 'gps', 'rocket', 'mortar']) if (am[k]) for (const e of l) if (G.okT(k, e)) order.push([k, e]); return order;
  }
  function play(L, kind = 'sharp', seed = 1) {                    // still = aims like human, never moves, never shoots at the drone
    dodge = kind === 'sharp' ? 1 : kind === 'still' ? -1 : .75;
    G.seed(seed); G.start(L); G.skipIntro(); let r = seed; const rnd = () => (r = (r * 48271) % 2147483647) / 2147483647, err = {}, cap = 60; let n = 0;
    while (st().state === 'play' && n++ < cap) {
      let shot = null; for (const [k, e] of plan() || []) { if (G.isG(k)) { shot = {k, e}; break; } const q = k === 'mortar' ? size(e) : solve(k, e); if (q) { shot = {k, e, q}; break; } }
      if (!shot) { if (!run(200, () => st().state !== 'play')) if (!G.WK.some(G.usable)) continue; else { dodge = -1; return {L, end: 'stuck', n}; } continue; }
      G.choose(shot.k); if (G.isG(shot.k)) G.lock = shot.e;
      else {
        let v = shot.q.v; const key = shot.k + shot.e.k + shot.e.x0 + (shot.e.x1 === undefined ? shot.e.x : ''); if (kind !== 'sharp') { if (err[key] === undefined) err[key] = (rnd() - .5) * .16 * (1.15 - Math.min(1, G.see())); else err[key] *= rnd() * .45; v *= 1 + err[key] + (rnd() - .5) * .006; }
        Object.assign(st().aim[shot.k], {a: shot.q.a, v: Math.max(G.WP[shot.k].v[0], Math.min(G.topV(shot.k), v))});
      }
      const b0 = st().bx; run(2000, () => st().state !== 'play' || st().cool[shot.k] <= 0 && !st().mv && G.ourTurn()); if (st().state !== 'play') break; if (st().bx !== b0) continue; if (G.turns() && kind !== 'still' && G.spgs().length && st().fix >= .3 && G.move()) { run(300, () => !st().mv); continue; } G.fire(); run(3000, () => st().state !== 'play' || !st().shots.length && !st().sal && !st().booms.length); run(30);
    }
    run(400, () => st().state !== 'play'); dodge = -1; return {L, end: st().state, n: st().stat.shots, stars: st().state === 'won' ? G.grade() : 0, left: st().tgs.filter(e => !e.dead).map(e => e.k).join(), ammo: Object.values(st().ammo).join('/'), gold: st().own.gold, pay: st().stat.pay};
  }
  return {run, solve, play, at, size};
})();
