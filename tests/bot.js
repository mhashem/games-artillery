/* players for the tests: `sharp` always aims right, `human` starts with an error and corrects with what the spotter says */
window.BOT = (() => {
  const G = window.__game, st = () => G.s, run = (n, until) => { for (let i = 0; i < n; i++) { if (until && until()) return true; G.step(1 / 60); } return until ? !!until() : true; };
  const at = (e, t) => { if (e.x1 === undefined) return e.x; let x = e.x, d = e.dir, w = Math.max(0, e.wait); for (let i = 0; i < t * 60; i++) { if (w > 0) w -= 1 / 60; else { x += d * .05; if (x < e.x0 || x > e.x1) { x = Math.max(e.x0, Math.min(e.x1, x)); d = -d; w = 2; } } } return x; };
  function solve(k, e) {                                         // angle and speed that land on e
    const [a0, a1] = G.WP[k].ang, [v0, v1] = G.WP[k].v; let best = null;
    for (let a = a0; a <= a1; a += 3) {
      let lo = v0, hi = v1, f; const miss = v => { f = G.fly(k, a, v); return f.x - at(e, f.t); }; if (miss(hi) < 0 || miss(lo) > 0) continue;
      for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; miss(m) < 0 ? lo = m : hi = m; }
      const d = Math.abs(miss(hi)); if (d < 1.5 && (!best || (k === 'mortar' ? a > best.a && a < 72 : Math.abs(a - 42) < Math.abs(best.a - 42)))) best = {a, v: hi, d};
    } return best;
  }
  function plan() {                                              // which weapon at which target
    const s = st(), l = s.tgs.filter(e => !e.dead), aa = l.find(e => e.k === 'aa'), am = s.ammo; if (!l.length) return null;
    const near = e => l.filter(q => q !== e && Math.abs(q.x - e.x) < 9 && !q.bun).length, order = [];
    if (aa && am.mortar) order.push(['mortar', aa]); if (am.guided && (!aa || !am.mortar)) for (const e of l) if (e.bun || e.x1 !== undefined || e.hq) order.push(['guided', e]);
    if (am.rocket && !aa) for (const e of l) if (!e.bun && near(e)) order.push(['rocket', e]); if (am.mortar) for (const e of l) if (e.x1 === undefined) order.push(['mortar', e]);
    for (const k of ['guided', 'rocket', 'mortar']) if (am[k]) for (const e of l) order.push([k, e]); return order;
  }
  function play(L, kind = 'sharp', seed = 1) {
    G.seed(seed); G.start(L); G.skipIntro(); let r = seed; const rnd = () => (r = (r * 48271) % 2147483647) / 2147483647, err = {}, cap = 60; let n = 0;
    while (st().state === 'play' && n++ < cap) {
      let shot = null; for (const [k, e] of plan() || []) { if (k === 'guided') { shot = {k, e}; break; } const q = solve(k, e); if (q) { shot = {k, e, q}; break; } }
      if (!shot) { if (!run(200, () => st().state !== 'play')) if (!(st().ammo.mortar + st().ammo.rocket + st().ammo.guided)) continue; else return {L, end: 'stuck', n}; continue; }
      G.choose(shot.k); if (shot.k === 'guided') G.lock = shot.e;
      else {
        let v = shot.q.v; const key = shot.k + shot.e.k + shot.e.x0 + (shot.e.x1 === undefined ? shot.e.x : ''); if (kind === 'human') { if (err[key] === undefined) err[key] = (rnd() - .5) * .16 * (1.15 - Math.min(1, G.see())); else err[key] *= rnd() * .45; v *= 1 + err[key] + (rnd() - .5) * .006; }
        Object.assign(st().aim[shot.k], {a: shot.q.a, v: Math.max(G.WP[shot.k].v[0], Math.min(G.WP[shot.k].v[1], v))});
      }
      run(400, () => st().cool[shot.k] <= 0); G.fire(); run(3000, () => st().state !== 'play' || !st().shots.length && !st().sal && !st().booms.length); run(30);
    }
    run(400, () => st().state !== 'play'); return {L, end: st().state, n: st().stat.shots, stars: st().state === 'won' ? G.grade() : 0, left: st().tgs.filter(e => !e.dead).map(e => e.k).join(), ammo: Object.values(st().ammo).join('/'), gold: st().own.gold, pay: st().stat.pay};
  }
  return {run, solve, play, at};
})();
