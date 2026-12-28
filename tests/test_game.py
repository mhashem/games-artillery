"""All checks of the game. python3 tests/test_game.py [quick] [only=<word in the name of a group>]"""
import asyncio, sys, pathlib
from playwright.async_api import async_playwright
R = pathlib.Path(__file__).resolve().parent.parent; QUICK = 'quick' in sys.argv; ONLY = next((a[5:] for a in sys.argv if a.startswith('only=')), '')
URL = f'file://{R}/index.html'; fails = []; count = 0
SIZES = {'desktop': (1280, 720), 'wide': (1920, 1080), 'tablet': (820, 1100), 'phone': (390, 780), 'small phone': (360, 640), 'phone lying': (844, 390), 'small lying': (667, 375)}

def ok(name, cond, info=''):
    global count; count += 1
    if not cond: fails.append(name); print('  FAIL', name, info)

HELP = '''() => { window.__hold = 1; const G = __game; window.T = {
  go(L, own) { G.own = {...G.fresh(), ...own}; G.seed(7); G.start(L); G.skipIntro(); return G.s; }, run: BOT.run,
  only(kind) { G.s.tgs.filter(e => e.k !== kind).forEach(e => { e.dead = 1; }); return G.s.tgs.find(e => e.k === kind && !e.dead); },
  land(k, e, off = 0) { const x = typeof e === 'number' ? e : e.x, q = BOT.solve(k, {x: x + off}); Object.assign(G.s.aim[k], {a: q.a, v: q.v}); G.choose(k); return G.fire(); },
  quiet() { return BOT.run(4000, () => !G.s.shots.length && !G.s.sal && !G.s.booms.length); }, tick(sec) { for (let i = 0; i < sec * 60; i++) G.tick(1 / 60); }, vis(q) { const e = document.querySelector(q); return !!e && !e.closest('[hidden]') && e.getClientRects().length > 0; }}; }'''

async def fresh(b, size='desktop', save=None, touch=False):
    w, h = SIZES[size]; cx = await b.new_context(viewport={'width': w, 'height': h}, has_touch=touch); pg = await cx.new_page(); pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    await pg.route('**/fonts.googleapis.com/**', lambda r: r.abort())
    if save is not None: await pg.add_init_script(f"if(!sessionStorage.x){{sessionStorage.x=1;localStorage.setItem('rajimat',{save!r})}}")
    await pg.goto(URL); await pg.add_script_tag(path=str(R / 'tests/bot.js')); await pg.evaluate(HELP); return pg

async def checks(pg, name, js):                                  # js returns {name of a check: true, or false, or [bool, what was seen]}
    try: res = await pg.evaluate(js)
    except Exception as e: ok(name, False, str(e)[:400]); return
    for k, v in res.items(): ok(f'{name}: {k}', v[0] if isinstance(v, list) else v is True, v)

async def t_tables(b):
    pg = await fresh(b)
    await checks(pg, 'tables', '''() => { const G = __game, r = {};
      r['20 stages'] = G.ST.length === 20; r['names differ'] = new Set(G.ST.map(m => m.n)).size === 20;
      G.ST.forEach((m, i) => { G.build(i + 1); const L = i + 1, s = G.s;
        r[L + ' ground goes to the right'] = m.g.every((p, j) => p[0] > (j ? m.g[j - 1][0] : 32)); r[L + ' has ammunition'] = m.a.some(n => n > 0); r[L + ' aim line share'] = m.see > 0 && m.see <= 1;
        r[L + ' targets are 9 km away or more'] = [Math.min(...m.t.map(t => t[1])) >= 95, m.t]; r[L + ' targets inside the field'] = s.tgs.every(e => e.x + e.w / 2 < s.LEN && (e.x1 ?? 0) < s.LEN);
        r[L + ' targets stand on flat land'] = [s.tgs.every(e => Math.abs(G.gyAt(e.x - e.w / 2) - G.gyAt(e.x + e.w / 2)) < 1.2), s.tgs.map(e => G.gyAt(e.x - e.w / 2) - G.gyAt(e.x + e.w / 2))];
        const f = s.tgs.filter(e => e.x1 === undefined).sort((a, c) => a.x - c.x); r[L + ' targets do not overlap'] = [f.every((e, j) => !j || e.x - f[j - 1].x >= (e.w + f[j - 1].w) / 2 - .1), f.map(e => [e.k, e.x])]; r[L + ' known kinds'] = s.tgs.every(e => e.hq || G.TA[e.k]);
        r[L + ' last target within reach of the mortar'] = !!BOT.solve('mortar', {x: Math.max(...m.t.map(t => t[1]))}); });
      r['new weapons arrive in turn'] = G.ST[0].a[1] === 0 && G.ST[1].a[1] > 0 && G.ST[4].a[2] > 0 && G.ST.slice(0, 4).every(m => !m.a[2]);
      r['far enough: 10 km and up'] = Math.max(...G.ST.at(-1).t.map(t => t[1])) * G.UNIT >= 25000;
      const inc = G.ST.reduce((a, m, i) => a + 100 + (i + 1) * 15 + 120, 0), all = 3 * G.PRICE.gun.reduce((a, c) => a + c) + G.PRICE.eye.reduce((a, c) => a + c); r['the whole game pays for everything, half of it does not'] = [inc > all && inc / 2 < all, inc, all]; return r; }''')
    ok('tables: no error', not pg.errs, pg.errs); await pg.context.close()

async def t_flight(b):
    pg = await fresh(b)
    await checks(pg, 'flight', '''() => { const G = __game, r = {};
      for (const [L, k] of [[1, 'mortar'], [7, 'mortar'], [14, 'mortar']]) { const s = T.go(L); G.choose(k); Object.assign(s.aim[k], {a: 60, v: 34}); s.tgs.forEach(e => { e.x += 500; if (e.x0) { e.x0 += 500; e.x1 += 500; } }); const f = G.fly(k, 60, 34); G.fire(); T.quiet(); const c = G.s.stat.rep; const land = c.e.x - c.dx; r[`stage ${L}: a shell lands where the line ends`] = [Math.abs(land - f.x) < 1, land, f.x]; }
      T.go(1); const m = v => G.fly('mortar', 60, v).x; r['more power goes farther'] = m(40) > m(35) && m(35) > m(30); const far = a => G.fly('mortar', a, 40).x; r['steeper falls shorter'] = far(80) < far(60);
      T.go(7); const w = G.fly('mortar', 60, 40).x; G.s.M.wind = -1; const o = G.fly('mortar', 60, 40).x; G.s.M.wind = 1; r['wind pushes'] = [w > o + 20, w, o];
      let s = T.go(2); G.choose('rocket'); G.fire(); let most = 0; BOT.run(200, () => { most = Math.max(most, s.shots.length); return !G.s.sal; }); r['a salvo is 8 rockets'] = [most === 8, most]; r['a salvo costs one shot'] = G.s.ammo.rocket === 2;
      s = T.go(2, {rocket: 3}); G.choose('rocket'); G.fire(); r['level 3: 10 rockets'] = G.s.sal.left === 10; r['nothing else fires during a salvo'] = (G.choose('mortar'), G.fire() === false && G.s.ammo.mortar === 4);
      s = T.go(2, {rocket: 5}); G.choose('rocket'); G.fire(); r['level 5: 12 rockets'] = G.s.sal.left === 12;
      s = T.go(2, {rocket: 3}); T.land('rocket', 132); const xs = []; const seen = new Set(); BOT.run(3000, () => { for (const q of G.s.shots) if (q.y < 14 && q.vy < 0 && !seen.has(q)) { seen.add(q); xs.push(q.x); } return !G.s.sal && !G.s.shots.length; }); r['a salvo spreads around the aim, also from two trucks'] = [Math.abs(xs.reduce((a, c) => a + c, 0) / xs.length - 131) < 6 && Math.max(...xs) - Math.min(...xs) > 3, xs];
      T.go(1); Object.assign(G.s.aim.mortar, {a: 46, v: 60}); G.fire(); T.quiet(); r['a shot out of the field ends'] = G.s.shots.length === 0 && !document.getElementById('tip').hidden; r['and says so'] = [document.getElementById('tip').textContent.includes('برّات'), document.getElementById('tip').textContent];
      T.go(3); const e = G.s.tgs[0], q = BOT.solve('rocket', e); T.go(3); Object.assign(G.s.aim.mortar, {a: 46, v: 25}); const f = G.fly('mortar', 46, 25); r['a ridge stops a flat shell'] = [f.x < 82, f.x]; return r; }''')
    await checks(pg, 'guided', '''() => { const G = __game, r = {};
      for (let L = 5; L <= 20; L++) { if (!G.ST[L - 1].a[2]) continue; const n = G.ST[L - 1].t.length; for (let i = 0; i < n; i++) { T.go(L); G.s.tgs.forEach(e => { if (e.k === 'aa') e.r = 0; }); G.choose('guided'); const e = G.s.tgs[i], h = e.hp; G.lock = e; const left = e.hq?.left; G.fire(); BOT.run(1800, () => !G.s.shots.length); BOT.run(5); r[`stage ${L}: reaches ${e.k} ${i}`] = [e.dead > 0 || e.hp < h, e.hp, h]; } }
      let s = T.go(5); G.choose('guided'); r['takes the first living target without a choice'] = G.aimAt() === s.tgs[0]; G.nextLock(); r['next target'] = G.aimAt() === s.tgs[1]; G.nextLock(); r['goes round'] = G.aimAt() === s.tgs[0]; G.nextLock(-1); r['and back'] = G.aimAt() === s.tgs[1];
      s = T.go(10); G.choose('guided'); G.s.tgs.find(e => e.k === 'aa').r = 0; G.lock = s.tgs[0]; G.fire(); BOT.run(60); G.hurt(s.tgs[0], 1e6); G.choose('guided'); BOT.run(1800, () => !G.s.shots.length); BOT.run(5); r['target gone in flight: takes another one'] = [G.s.tgs.slice(1).some(e => e.dead || e.hp < e.max), G.s.tgs.map(e => e.hp / e.max)];
      T.go(5); G.choose('guided'); const a = {...G.s.aim.guided}; G.turn(5, 5); r['dials do nothing for it'] = JSON.stringify(a) === JSON.stringify(G.s.aim.guided); return r; }''')
    ok('flight: no error', not pg.errs, pg.errs); await pg.context.close()

async def t_targets(b):
    pg = await fresh(b)
    await checks(pg, 'targets', '''() => { const G = __game, r = {}, L = {tent: 1, depot: 1, gun: 3, fuel: 7, bunker: 4, radar: 4, aa: 9, truck: 8};
      for (const k in L) { T.go(L[k]); const e = T.only(k); G.hurt(e, 1); r[k + ' takes damage'] = e.hp < e.max && !e.dead; const c = G.s.cells.length; G.hurt(e, 1e6); r[k + ' dies once'] = !!e.dead && G.s.stat.kills === 1; G.hurt(e, 1e6); r[k + ' does not die twice'] = G.s.stat.kills === 1; r[k + ' leaves pieces'] = G.s.cells.length > c; r[k + ' blows up'] = G.s.booms.length === 1; T.run(60); r[k + ' its blast is over'] = G.s.booms.length === 0; }
      let s = T.go(1), e = s.tgs[0]; G.hurt(e, 0); G.hurt(e, -5); G.hurt(e, NaN); r['no damage from 0, less, or nonsense'] = e.hp === e.max;
      s = T.go(1); G.blast(s.tgs[0].x - 40, 5, 5, 500); r['a far blast hurts nobody'] = s.tgs.every(e => e.hp === e.max); G.blast(s.tgs[0].x - 4, G.gyAt(96), 5, 130); r['a near miss hurts less than a hit'] = (() => { const near = s.tgs[0].max - s.tgs[0].hp; T.go(1); const f = G.s.tgs[0]; f.max = f.hp = 1000; G.blast(f.x, f.y + 1, 5, 130); return [near > 0 && near < 1000 - f.hp, near, 1000 - f.hp]; })();
      const hit = (vm) => { T.go(4); const q = T.only('bunker'); G.blast(q.x, q.y + 1, 4, 60, vm); return q.max - q.hp; }; r['concrete: guided over mortar over rocket'] = hit(1.3) > hit(.8) && hit(.8) > hit(.25);
      s = T.go(12); const f = s.tgs.filter(e => e.k === 'fuel'); G.hurt(f[0], 1e6); f[1].x = f[0].x + 8; T.run(120); r['a fuel tank sets off its neighbour'] = !!f[1].dead;
      s = T.go(8); const t = s.tgs[0]; let lo = 1e9, hi = 0; T.run(3000, () => { lo = Math.min(lo, t.x); hi = Math.max(hi, t.x); return false; }); r['a truck drives its whole road, no farther'] = [Math.abs(lo - t.x0) < .1 && Math.abs(hi - t.x1) < .1, lo, hi]; r['and stays on the ground'] = Math.abs(t.y - G.gyAt(t.x)) < .01; const X = t.x; G.hurt(t, 1e6); T.run(120); r['a wreck does not drive'] = t.x === X;
      s = T.go(8); const u = s.tgs[1], q = BOT.solve('mortar', u); Object.assign(s.aim.mortar, {a: q.a, v: q.v}); G.choose('mortar'); G.fire(); T.quiet(); r['a truck can be hit by aiming ahead of it'] = u.hp < u.max;
      for (const n of [1, 2]) { s = T.go(n === 1 ? 6 : 10); const h = s.tgs.find(e => e.hq); T.run(300); r[`${n} floors: the house stands by itself`] = h.hq.left === 1 && s.cells.length === h.hq.count; let i = 0; while (!h.dead && i++ < 12) { G.blast(h.x + 3 - i % 3 * 3, h.y + 2 + i % 2 * 3, 5, 130); T.run(40); } r[`${n} floors: it falls`] = [!!h.dead && i > 1, i, h.hq.left]; T.run(1500); r[`${n} floors: rubble goes away`] = [G.s.cells.length <= h.hq.count * .55, G.s.cells.length]; }
      s = T.go(6); T.only('hq'); T.land('mortar', s.tgs[0].x); const y = G.s.shots[0]; let end = 0; T.run(3000, () => { if (!y.dead) end = y.y; return y.dead; }); r['a shell bursts on the roof, not inside'] = [end > s.tgs[0].y + 3, end - s.tgs[0].y];
      s = T.go(1); for (let i = 0; i < 40; i++) G.blast(105, 14, 6, 100); r['rubble is limited'] = G.s.cells.length <= 230; r['particles are limited'] = G.s.parts.length <= 420; return r; }''')
    await checks(pg, 'air defence', '''() => { const G = __game, r = {}; const shot = (k, seed) => { T.go(9); G.seed(seed); const e = T.only('aa'); e.max = e.hp = 1e5; if (k === 'guided') { G.choose(k); G.fire(); } else T.land(k, e); T.quiet(); return [G.s.stat.down, e]; };
      let d = 0; for (let i = 1; i <= 12; i++) d += shot('guided', i * 31)[0]; r['stops most lone missiles'] = [d >= 7, d]; r['but not every one'] = [(() => { let n = 0; for (let i = 1; i <= 12; i++) n += shot('guided', i * 31 + 5)[0]; return n + d < 24; })()]; let m = 0; for (let i = 1; i <= 5; i++) m += shot('mortar', i)[0]; r['never touches a mortar shell'] = m === 0; const [n, e] = shot('rocket', 3); r['a salvo gets through'] = [n > 0 && n < 8 && e.hp < e.max, n];
      T.go(9); const a = T.only('aa'); G.hurt(a, 1e6); G.s.tgs[1].dead = 0; G.lock = G.s.tgs[1]; G.choose('guided'); G.fire(); T.run(600, () => !G.s.shots.length); r['a broken one shoots at nothing'] = G.s.stat.down === 0; return r; }''')
    ok('targets: no error', not pg.errs, pg.errs); await pg.context.close()

async def t_rules(b):
    pg = await fresh(b)
    await checks(pg, 'rules', '''() => { const G = __game, r = {}, $ = i => document.getElementById(i);
      let s = T.go(1); r['starts with the ammunition of the table'] = s.ammo.mortar === 8 && s.ammo.rocket === 0; G.fire(); r['a shot costs one'] = s.ammo.mortar === 7; r['loading takes time'] = G.fire() === false && s.ammo.mortar === 7; T.run(62); r['then it fires again, with one still in the air'] = G.fire() === true && G.s.shots.length === 2;
      G.choose('rocket'); r['a weapon that is not there cannot be taken'] = G.s.sel === 'mortar';
      s = T.go(1); T.land('mortar', 60); T.quiet(); r['short is said'] = [$('tip').textContent.startsWith('قصيرة'), $('tip').textContent]; r['by how much'] = [Math.abs(G.s.rep - 4000) < 250 && $('tip').textContent.includes(G.s.rep), G.s.rep]; T.run(80); T.land('mortar', 122); T.quiet(); r['long is said'] = [$('tip').textContent.startsWith('طويلة') && G.s.rep < 0, $('tip').textContent];
      s = T.go(1); T.land('mortar', s.tgs[0]); T.quiet(); r['a hit is no miss'] = G.s.rep === 0; r['last path is kept'] = G.s.trail.mortar.length > 20;
      s = T.go(1); s.ammo.mortar = 1; T.land('mortar', 60); r['no loss while the last shell flies'] = !T.run(120, () => G.s.state !== 'play'); T.quiet(); T.run(200); r['no ammunition left: lost'] = G.s.state === 'lost' && T.vis('#dlg'); r['a loss pays nothing'] = G.s.own.gold === 0 && !G.s.own.stars[1]; r['the dialog says how many are left'] = [$('dp').textContent.includes('2 من 2'), $('dp').textContent]; r['firing after the end does nothing'] = G.fire() === false;
      s = T.go(1); s.ammo.mortar = 1; s.tgs.forEach(e => e.hp = 1); T.land('mortar', 105); T.quiet(); T.run(300); r['the last shell can still win'] = G.s.state === 'won';
      s = T.go(1); s.tgs.forEach(e => G.hurt(e, 1e6)); r['won only after the blasts'] = G.s.state === 'play'; T.run(400); r['all targets down: won'] = G.s.state === 'won' && T.vis('#dlg'); r['3 stars with all ammunition left'] = G.s.own.stars[1] === 3; r['pay'] = [G.s.own.gold === 235 && $('dp').textContent.includes('235'), G.s.own.gold]; r['the next stage is current'] = G.s.own.max === 2;
      const g = G.s.own.gold; G.start(1); G.skipIntro(); G.s.tgs.forEach(e => G.hurt(e, 1e6)); T.run(400); r['a second time pays a quarter, no stars again'] = [G.s.own.gold - g === 29, G.s.own.gold - g];
      s = T.go(1); for (let i = 0; i < 5; i++) { T.run(70); G.fire(); } T.quiet(); r['2 stars after 5 of 8'] = G.grade() === 2; T.run(70); G.fire(); T.run(70); G.fire(); r['1 star after 7 of 8'] = G.grade() === 1; T.quiet(); G.s.own.stars[1] = 3; G.s.tgs.forEach(e => G.hurt(e, 1e6)); T.run(400); r['fewer stars never replace more'] = G.s.own.stars[1] === 3;
      s = T.go(20); s.tgs.forEach(e => e.hq ? G.hurt(e, 1e6) : G.hurt(e, 1e6)); T.run(500); r['last stage: the way on leads to the stages'] = [G.s.state === 'won' && $('go').textContent === 'المراحل' && G.s.own.max === 1 || G.s.own.max === 20, G.s.own.max];
      G.start(1); r['intro shows first'] = G.s.state === 'intro'; T.run(270); r['and ends by itself'] = G.s.state === 'play'; G.start(3); G.fire(); r['a shot ends the intro'] = G.s.state === 'play' && G.s.shots.length === 1; G.start(1); r['a restart clears everything'] = !G.s.shots.length && G.s.ammo.mortar === 8 && G.s.sum === 0 && !G.s.trail.mortar && G.s.stat.shots === 0;
      T.go(2); G.choose('rocket'); G.fire(); T.run(20); G.start(2); G.skipIntro(); T.run(100); r['a salvo does not go on in the next stage'] = !G.s.shots.length && !G.s.sal;
      return r; }''')
    await checks(pg, 'aim', '''() => { const G = __game, r = {}; T.go(2); for (const k of ['mortar', 'rocket']) { G.choose(k); G.turn(999, 999); const A = G.s.aim[k], q = G.WP[k]; r[k + ' upper limits'] = A.a === q.ang[1] && A.v === q.v[1]; G.turn(-999, -999); r[k + ' lower limits'] = A.a === q.ang[0] && A.v === q.v[0]; }
      G.choose('mortar'); const a = G.s.aim.mortar.a; G.choose('rocket'); G.turn(3, 0); G.choose('mortar'); r['each weapon keeps its own aim'] = G.s.aim.mortar.a === a;
      T.go(1); G.draw(); r['stage 1 draws the whole line'] = [G.s.preview.whole, G.s.preview.pts.length]; T.go(16); G.draw(); const n = G.s.preview.pts.length; r['later only a part'] = !G.s.preview.whole; T.go(16, {eye: 3}); G.draw(); r['the spotter makes it longer'] = G.s.preview.pts.length > n * 1.6; r['never more than all'] = G.see() <= 1; return r; }''')
    await checks(pg, 'shop', '''() => { const G = __game, r = {}, $ = i => document.getElementById(i); T.go(5, {gold: 100}); G.pause(); r['too poor: nothing'] = G.buy('mortar') === false && G.s.own.mortar === 1 && G.s.own.gold === 100; r['says what is missing'] = [$('dp').textContent.includes('50'), $('dp').textContent];
      T.go(5, {gold: 1e5}); G.pause(); let last = 0; for (const k of ['mortar', 'rocket', 'guided', 'eye']) { const top = k === 'eye' ? 3 : 5; let c = G.s.own.gold, sum = 0; while (G.price(k) !== undefined) { sum += G.price(k); G.buy(k); } r[k + ' stops at the top'] = G.s.own[k] === top && G.buy(k) === false; r[k + ' costs what it says'] = c - G.s.own.gold === sum; } r['extra shells come at once'] = [G.s.ammo.mortar === 5 && G.s.ammo.guided === 5, G.s.ammo]; r['shown as full'] = document.querySelectorAll('#ups .full').length === 4; r['shop shows the gold'] = $('dg').textContent.trim() === String(G.s.own.gold);
      T.go(5, {mortar: 5, guided: 5}); r['and at the start of a stage'] = G.s.ammo.mortar === 5 && G.s.ammo.guided === 5; T.go(1, {guided: 5}); r['but not for a weapon the stage does not have'] = G.s.ammo.guided === 0;
      const p = l => { G.own = {...G.fresh(), mortar: l}; return G.spec('mortar'); }; r['each level is stronger and wider'] = [1, 2, 3, 4].every(l => p(l + 1).pow > p(l).pow && p(l + 1).rad > p(l).rad); return r; }''')
    await checks(pg, 'save', '''() => { const G = __game, r = {}; const d = JSON.stringify(G.fresh()); for (const x of [null, 5, 'x', [], {}, {gold: 'a', mortar: NaN, stars: 7}]) { G.load(x); r['bad save ' + JSON.stringify(x)] = JSON.stringify(G.s.own) === d; } G.load({mortar: 99, eye: 99, max: 99, gold: -5, stars: {1: 9, 50: 3}}); const o = G.s.own; r['limits'] = [o.mortar === 5 && o.eye === 3 && o.max === 20 && o.gold === 0 && o.stars[1] === 3 && !o.stars[50], o]; return r; }''')
    ok('rules: no error', not pg.errs, pg.errs); await pg.context.close()

async def t_all_stages(b):
    pg = await fresh(b); seeds = 1 if QUICK else 6
    for who, own, need in [('sharp', '{}', 1), ('human', '{mortar:l,rocket:l,guided:l,eye:Math.min(3,L/6|0)}', .8)]:
        res = await pg.evaluate('''([who, own, N]) => { const G = __game, f = new Function('L', 'l', 'return ' + own), out = []; for (let L = 1; L <= 20; L++) { let w = 0, bad = []; for (let i = 0; i < N; i++) { G.own = {...G.fresh(), ...f(L, Math.min(5, 1 + (L / 5 | 0)))}; const q = BOT.play(L, who, 500 + i * 91 + L); if (q.end === 'won') w++; else bad.push(q.end); } out.push([L, w / N, bad.join()]); } return out; }''', [who, '(' + own + ')', seeds])
        for L, share, bad in res: ok(f'stage {L} can be won by the {who} player', share >= need, (share, bad))
    res = await pg.evaluate('''() => { const G = __game, out = []; for (let L = 1; L <= 20; L++) { G.own = G.fresh(); G.start(L); G.skipIntro(); let n = 0; while (G.s.state === 'play' && n++ < 80) { for (const k of G.WK) if (G.s.ammo[k] > 0) { G.choose(k); if (k !== 'guided') G.s.aim[k].v = G.WP[k].v[0]; else break; } if (G.s.sel === 'guided') G.s.ammo.guided = 0; G.fire(); BOT.run(3000, () => G.s.state !== 'play' || !G.s.shots.length && !G.s.sal && G.s.cool[G.s.sel] <= 0); } BOT.run(400, () => G.s.state !== 'play'); out.push([L, G.s.state]); } return out; }''')
    for L, st in res: ok(f'stage {L}: who only misses loses', st == 'lost', st)
    ok('all stages: no error', not pg.errs, pg.errs); await pg.context.close()

async def t_story(b):
    """The whole game from the first press on, only through the page: play, win, upgrade, next, to stage 20, then reload."""
    pg = await fresh(b); await pg.click('#play')
    for L in range(1, 21):
        r = await pg.evaluate('''async L => { const G = __game; if (G.s.level !== L || G.s.state !== 'intro') return ['wrong stage', G.s.level, G.s.state]; const own = G.s.own; for (let i = 0; i < 4; i++) { const q = BOT.play(L, 'human', 40 + L + i * 7); if (q.end === 'won') return ['won', i]; } return ['lost']; }''', L)
        ok(f'story: stage {L} is won', r[0] == 'won', r)
        if r[0] != 'won': break
        await pg.wait_for_timeout(380)
        for _ in range(3):
            q = pg.locator('#ups button:not(.poor):not(.full)')
            if await q.count(): await q.first.click()
        if L < 20: await pg.click('#go')
    await checks(pg, 'story', '''() => ({'bought upgrades on the way': [__game.s.own.mortar > 2, __game.s.own], 'has stars everywhere': Object.keys(__game.s.own.stars).length === 20})''')
    await pg.click('#go'); ok('story: ends at the stages', await pg.evaluate("T.vis('#stg')")); own = await pg.evaluate('JSON.stringify(__game.s.own)')
    await pg.reload(); ok('story: all of it is still there after a reload', await pg.evaluate('JSON.stringify(__game.s.own)') == own); ok('story: no error', not pg.errs, pg.errs); await pg.context.close()

async def t_page(b):
    """Real clicks, keys and drags."""
    pg = await fresh(b); S = lambda js: pg.evaluate('() => { const s = __game.s; return ' + js + ' }')
    ok('menu is there', await pg.evaluate("T.vis('#menu') && !T.vis('#hud') && !T.vis('#dlg') && !T.vis('#stg')")); ok('menu: button', await pg.inner_text('#play') == 'يلّا نلعب')
    await pg.click('#shop'); ok('menu shop opens', await pg.inner_text('#dt') == 'المتجر' and not await pg.is_visible('#re')); await pg.wait_for_timeout(380); await pg.click('#go'); ok('and closes', await pg.is_visible('#menu'))
    await pg.click('#all'); ok('20 stages to pick, all open', await pg.locator('#grid button:enabled').count() == 20); await pg.click('#back'); ok('back to the menu', await pg.is_visible('#menu')); await pg.click('#all'); await pg.wait_for_timeout(380); await pg.click('#grid button:nth-child(5)'); ok('picked stage 5', await S("s.level === 5 && s.state === 'intro'")); ok('three cards', await pg.locator('#cards .card').count() == 3)
    await pg.mouse.click(640, 350); ok('a tap ends the intro', await S("s.state === 'play'")); ok('and does not fire', await S('s.stat.shots === 0')); ok('tip of the stage', 'الموجّه' in await pg.inner_text('#tip'))
    a = await S('({...s.aim.mortar})'); await pg.click('[data-a="1"]'); await pg.click('[data-v="-1"]'); c = await S('({...s.aim.mortar})'); ok('buttons turn a little', abs(c['a'] - a['a'] - .1) < .01 and 0 < a['v'] - c['v'] < .1, (a, c)); ok('number on the dial', await pg.inner_text('#angN') == f"{c['a']:.1f}°")
    bx = await pg.locator('[data-v="1"]').bounding_box(); await pg.mouse.move(bx['x'] + 20, bx['y'] + 30); await pg.mouse.down(); await pg.wait_for_timeout(900); await pg.mouse.up(); d = await S('s.aim.mortar.v'); ok('holding goes on', d > c['v'] + .3, d); await pg.wait_for_timeout(300); ok('letting go stops', await S('s.aim.mortar.v') == d)
    await pg.mouse.move(640, 350); await pg.mouse.down(); await pg.mouse.move(740, 350, steps=10); v = await S('s.aim.mortar.v'); await pg.mouse.move(740, 290, steps=8); ang = await S('s.aim.mortar.a'); await pg.mouse.up(); ok('drag right: more power', v > d + 1, (d, v)); ok('drag up: steeper', ang > c['a'] + 1, (c, ang)); ok('a drag does not fire', await S('s.stat.shots === 0'))
    await pg.mouse.move(100, 200); ok('moving without pressing does nothing', await S('s.aim.mortar.a') == ang)
    for k, f in [('ArrowUp', 'a'), ('ArrowRight', 'v')]: x = await S(f's.aim.mortar.{f}'); await pg.keyboard.press(k); ok('key ' + k, await S(f's.aim.mortar.{f}') > x)
    for k, f in [('ArrowDown', 'a'), ('ArrowLeft', 'v')]: x = await S(f's.aim.mortar.{f}'); await pg.keyboard.press(k); ok('key ' + k, await S(f's.aim.mortar.{f}') < x)
    await pg.click('#cards [data-w=rocket]'); ok('card takes the weapon', await S("s.sel === 'rocket'") and await pg.get_attribute('[data-w=rocket]', 'aria-pressed') == 'true'); await pg.keyboard.press('Digit3'); ok('key 3: guided, target instead of dials', await S("s.sel === 'guided'") and await pg.is_visible('#aimT') and not await pg.is_visible('#dials'))
    ok('names the target', 'دشمة' in await pg.inner_text('#aimT')); await pg.click('#aimT'); ok('next target', 'رادار' in await pg.inner_text('#aimT')); await pg.evaluate('T.tick(3)'); ok('and looks at it', await pg.evaluate('Math.abs(__game.cam.x - 160) < 3'))
    m = await pg.locator('#map').bounding_box(); await pg.mouse.click(m['x'] + await pg.evaluate("__game.mapX(122, document.getElementById('map').clientWidth)"), m['y'] + 60); ok('a press on the map locks the target there', await pg.evaluate("__game.aimAt().k === 'bunker'")); await pg.evaluate('T.tick(3)'); ok('and shows it', await pg.evaluate('Math.abs(__game.cam.x - 122) < 3'))
    await pg.keyboard.press('Digit1'); p = await pg.evaluate("(T.tick(2), __game.s.lock = null, document.dispatchEvent(new Event('x')), __game.nextLock, 0)"); await pg.mouse.click(m['x'] + await pg.evaluate("__game.mapX(160, document.getElementById('map').clientWidth)"), m['y'] + 60); await pg.evaluate('T.tick(3)'); xy = await pg.evaluate("[__game.sX(160), __game.sY(__game.gyAt(160) + 2)]"); await pg.mouse.click(*xy); ok('a tap on a target in the field locks it for the guided missile', await S("s.sel === 'guided' && s.lock.k === 'radar'"))
    await pg.evaluate('__game.tip()'); await pg.click('#fire'); ok('fire button', await S("s.shots.length === 1 && s.ammo.guided === 2")); await pg.evaluate('T.tick(1.5)'); ok('hint for steering', await pg.is_visible('#steer')); ok('camera goes along', await pg.evaluate('Math.abs(__game.cam.x - __game.s.shots[0].x) < 14'))
    y = await S('s.shots[0].dir'); await pg.mouse.move(1200, 600); await pg.mouse.down(); await pg.evaluate('T.tick(.7)'); y2 = await S('s.shots[0]?.dir ?? -9'); ok('holding steers it to the finger', y2 < y, (y, y2)); ok('hint goes', not await pg.is_visible('#steer')); await pg.mouse.up(); await pg.evaluate('T.quiet()')
    await pg.keyboard.press('Digit1'); n = await S('s.ammo.mortar'); await pg.keyboard.press('Space'); ok('space fires', await S('s.ammo.mortar') == n - 1)
    await pg.keyboard.press('Escape'); ok('escape pauses', await S("s.state === 'pause'") and await pg.is_visible('#dlg')); t = await S('s.shots[0].x'); await pg.evaluate('T.tick(1)'); ok('nothing moves in a pause', await S('s.shots[0].x') == t); ok('space does not fire in a pause', await S('s.ammo.mortar') == n - 1); await pg.keyboard.press('KeyP'); ok('and back', await S("s.state === 'play'") and not await pg.is_visible('#dlg'))
    await pg.click('#pz'); await pg.click('#go'); ok('a press in the first moment of a dialog is ignored', await S("s.state === 'pause'")); await pg.wait_for_timeout(380); await pg.click('#re'); ok('again: starts the stage anew', await S("s.state === 'intro' && s.ammo.mortar === 3")); await pg.click('#gold'); ok('gold opens the shop', await pg.is_visible('#ups')); await pg.wait_for_timeout(380); await pg.click('#go'); ok('a pause in the intro goes back to it', await S("s.state === 'intro'"))
    await pg.click('#snd'); ok('sound off', await S('s.muted && s.own.mute') and await pg.get_attribute('#snd', 'aria-pressed') == 'false'); await pg.click('#snd'); ok('sound on', not await S('s.muted'))
    await pg.click('#pz'); await pg.wait_for_timeout(380); await pg.click('#sg'); ok('to the stages', await pg.is_visible('#stg') and not await pg.is_visible('#hud')); await pg.evaluate("__game.own = {...__game.fresh(), gold: 50, max: 4, stars: {1: 2}}; __game.stages()"); await pg.wait_for_timeout(380); ok('stars shown', await pg.locator('#grid button:first-child svg.f').count() == 2 and await pg.locator('#grid .now b').inner_text() == '4')
    await pg.click('#new'); ok('erasing asks first', await S('s.own.gold === 50')); await pg.click('#new'); ok('a double tap does not erase', await S('s.own.gold === 50')); await pg.wait_for_timeout(700); await pg.click('#new'); ok('then erases', await S('s.own.gold === 0 && s.own.max === 1')); await pg.click('#back'); ok('menu again', await pg.is_visible('#menu')); ok('page: no error', not pg.errs, pg.errs)
    await pg.evaluate("__game.start(7)"); ok('wind is shown', await pg.is_visible('#wind') and await pg.inner_text('#wind bdi') == '20'); await pg.evaluate("__game.start(1)"); ok('no wind, no sign', not await pg.is_visible('#wind')); await pg.context.close()
    pg = await fresh(b, 'phone', touch=True); await pg.tap('#play'); await pg.touchscreen.tap(200, 400); await pg.tap('#fire'); ok('touch: fires once', await pg.evaluate('__game.s.stat.shots === 1')); ok('touch: no error', not pg.errs, pg.errs); await pg.context.close()
    pg = await fresh(b, save='{broken'); ok('a broken save does not stop the game', await pg.is_visible('#menu') and not pg.errs, pg.errs); await pg.context.close()
    pg = await fresh(b, save='{"max":6,"gold":300}'); ok('a save goes on where it was', '6' not in await pg.inner_text('#play') and 'مبنى القيادة' in await pg.inner_text('#play')); await pg.context.close()

FIT = '''() => { const r = {}, box = q => { const e = document.querySelector(q); return e && e.getClientRects().length ? e.getBoundingClientRect() : null; }, W = innerWidth, H = innerHeight, hit = (a, c) => a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1;
  const L = ['#lv', '#goal', '#wind', '#gold', '#pz', '#snd', '#map', '#fire', '#aimT', ...[...document.querySelectorAll('#cards .card')].map((_, i) => `#cards .card:nth-child(${i + 1})`), '.dial:nth-child(1)', '.dial:nth-child(2)'].map(q => [q, box(q)]).filter(q => q[1]);
  r['inside the screen'] = [L.every(([, c]) => c.left >= 0 && c.right <= W + .5 && c.top >= 0 && c.bottom <= H + .5), L.filter(([, c]) => c.left < 0 || c.right > W + .5 || c.bottom > H + .5).map(q => q[0])]; const o = []; L.forEach(([a, c], i) => L.slice(i + 1).forEach(([d, e]) => hit(c, e) && o.push(a + ' ' + d))); r['nothing overlaps'] = [!o.length, o];
  const sm = [...document.querySelectorAll('#hud button')].filter(e => e.getClientRects().length).map(e => [e.id || e.className || e.getAttribute('aria-label'), e.getBoundingClientRect()]).filter(q => q[1].width < 34 || q[1].height < 33); r['big enough for a finger'] = [!sm.length, sm.map(q => q[0])];
  const cut = [...document.querySelectorAll('#hud .card, #hud .dial div, #aimT, #fire, #goal, #gold')].filter(e => e.getClientRects().length && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)); r['no text is cut'] = [!cut.length, cut.map(e => e.id || e.className)]; r['no sideways scroll'] = document.documentElement.scrollWidth <= W; return r; }'''
async def t_fit(b):
    for size, (w, h) in SIZES.items():
        pg = await fresh(b, size)
        for sel in ['mortar', 'guided']:
            await pg.evaluate("k => { T.go(10, {gold: 12345, mortar: 3, rocket: 3}); __game.choose(k); T.tick(4); __game.draw(); }", sel); await checks(pg, f'fit {size}, {sel}', FIT)
        await checks(pg, f'view {size}', '''() => { const G = __game, r = {}, bot = document.getElementById('bot').getBoundingClientRect().top; G.choose('mortar'); T.tick(4); r['our weapons are on the screen'] = [G.sX(2) > 0 && G.sX(27.5) < innerWidth, G.sX(2), G.sX(27.5)]; r['the ground is above the buttons'] = [G.sY(0) <= bot + 1 && G.sY(0) > bot - innerHeight * .3, G.sY(0), bot]; r['the mast is under the top bar'] = G.sY(7) > G.s.topH - 20;
          for (const L of [1, 5, 9, 10, 20]) { T.go(L); for (const e of G.s.tgs) { G.lock = e; G.nextLock(0); T.tick(4); const y = G.sY(e.y), y1 = G.sY(e.y + e.h); r[`stage ${L}: ${e.k} ${e.x | 0} is seen in full`] = [y <= bot + 1 && y1 > G.s.topH && G.sX(e.x - e.w / 2) > 0 && G.sX(e.x + e.w / 2) < innerWidth, y, bot, y1, G.s.topH]; } }
          T.go(10); T.land('mortar', G.s.tgs[0]); let out = 0; T.run; for (let i = 0; i < 1200 && G.s.shots.length; i++) { G.tick(1 / 60); const q = G.s.shots[0]; if (q && q.t > 1 && (G.sX(q.x) < 0 || G.sX(q.x) > innerWidth || G.sY(q.y) < 0 || G.sY(q.y) > innerHeight)) out++; } r['the shell stays in the picture'] = [out === 0, out]; const x = G.s.tgs[0].x; T.tick(.8); r['the impact is in the middle'] = Math.abs(G.cam.x - x) < 6; T.tick(6); r['the camera comes home'] = G.sX(5) > 0 && G.sX(5) < innerWidth; return r; }''')
        for what, js in [('pause', '__game.start(5);__game.pause()'), ('won', "T.go(1);__game.s.tgs.forEach(e=>__game.hurt(e,1e6));T.run(400)"), ('stages', '__game.stages()'), ('menu', '__game.menu()')]:
            await pg.evaluate('() => {' + js + '}'); r = await pg.evaluate('''() => { const o = [...document.querySelectorAll('.ov')].filter(e => !e.hidden); if (o.length !== 1) return 'pages: ' + o.length; const e = o[0], bad = [...e.querySelectorAll('button,h1,h2,p')].filter(b => b.getClientRects().length).filter(b => { const r = b.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth + .5 || b.scrollWidth > b.clientWidth + 1; }); return bad.length ? bad.map(b => b.id || b.textContent).join() : e.scrollWidth > e.clientWidth ? 'scroll' : ''; }'''); ok(f'{what} fits {size}', r == '', r)
        await pg.evaluate("__game.pause; __game.start(5); __game.pause()"); await pg.wait_for_timeout(380); await pg.locator('#go').scroll_into_view_if_needed(); await pg.click('#go'); ok(f'{size}: the dialog can be left', await pg.evaluate("__game.s.state === 'intro'"))
        ok(f'fit {size}: no error', not pg.errs, pg.errs); await pg.context.close()
    pg = await fresh(b, 'phone'); await pg.evaluate('T.go(5)'); await pg.set_viewport_size({'width': 780, 'height': 390}); await pg.wait_for_timeout(100); await pg.evaluate('T.tick(4)'); await checks(pg, 'phone turned in the middle of a stage', FIT); await pg.context.close()

async def t_draw(b):
    """Every stage and every look of a weapon is drawn, in all moments, without an error; frames are fast enough."""
    pg = await fresh(b)
    r = await pg.evaluate('''() => { const G = __game; for (let L = 1; L <= 20; L++) { T.go(L, {mortar: 1 + L % 5, rocket: 1 + L % 5, guided: 1 + L % 5, eye: L % 4}); for (const k of G.WK) if (G.s.ammo[k]) { G.choose(k); G.draw(); G.fire(); for (let i = 0; i < 40; i++) { for (let j = 0; j < 6; j++) G.tick(1 / 60); G.draw(); } T.quiet(); } for (const e of G.s.tgs) { G.nextLock(1); G.tick(1); G.draw(); } G.s.tgs.forEach(e => G.hurt(e, 1e6)); for (let i = 0; i < 20; i++) { G.tick(.05); G.draw(); } } T.go(20); G.blast(262, 18, 9, 300); const t = performance.now(); for (let i = 0; i < 60; i++) { G.tick(1 / 60); G.draw(); } return (performance.now() - t) / 60; }''')
    ok('a frame takes less than 16 ms', r < 16, r); ok('draw: no error', not pg.errs, pg.errs)
    await pg.evaluate('() => { __game.menu(); __hold = 0; }'); await pg.wait_for_timeout(500); ok('the loop runs by itself', await pg.evaluate('__game.s.now > 0')); await pg.context.close()

async def t_review(b):
    """What the first review found."""
    pg = await fresh(b)
    await checks(pg, 'review', '''() => { const G = __game, r = {}, $ = i => document.getElementById(i);
      T.go(5); G.choose('guided'); G.fire(); T.tick(2.3); G.fire(); const [a, c] = G.s.shots; for (let i = 0; i < 900 && !a.dead; i++) G.tick(1 / 60); T.tick(.1); r['the second guided missile can be steered'] = [G.s.follow === c && !c.dead, c.dead];
      T.go(4); T.land('mortar', 118); T.tick(1.2); T.land('mortar', 105); const m = G.s.shots; const last = m[1]; let near = 99; for (let i = 0; i < 1500 && !last.dead; i++) { G.tick(1 / 60); near = Math.abs(G.cam.x - last.x); } r['the second shell is seen landing'] = [near < 25, near];
      T.go(4); T.land('mortar', 118); T.tick(1.2); T.land('mortar', 60); G.turn(1, 0); for (let i = 0; i < 900 && G.s.shots.length; i++) G.tick(1 / 60); T.tick(3); r['who went on aiming keeps the view at home'] = G.cam.x < 40;
      T.go(5); G.choose('guided'); G.fire(); T.tick(1); const g1 = G.s.shots[0]; G.choose('rocket'); G.fire(); T.tick(.5); r['a salvo does not take the missile out of the hand'] = G.s.follow === g1;
      T.go(1); Object.assign(G.s.aim.mortar, {a: 60, v: 28}); G.fire(); T.tick(1.2); Object.assign(G.s.aim.mortar, {a: 60, v: 36}); G.fire(); const f = G.fly('mortar', 60, 36); T.quiet(); const t = G.s.trail.mortar; r['the line on the map is that of the last shot, whole'] = [t[0][0] < 10 && Math.abs(t.at(-1)[0] - f.x) < 5, t[0], t.at(-1), f.x];
      for (const [L, i] of [[19, 4], [20, 4]]) { T.go(L); G.s.tgs.forEach(e => { if (e.k === 'aa') e.r = 0; }); G.s.ammo.guided = 9; G.choose('guided'); const e = G.s.tgs[i]; G.lock = e; G.fire(); T.run(330); const o = G.s.shots[0], hp = G.s.tgs.map(q => q.hp); G.hurt(e, 1e6); const n = G.s.stat.kills; T.quiet(); T.run(5); r[`stage ${L}: a missile without its target hits another`] = [G.s.tgs.some((q, j) => q !== e && q.hp < hp[j]), o.x]; }
      T.go(1); T.land('mortar', 60); while (G.s.shots.length) G.tick(1 / 60); const x = G.cam.x, s = $('tip').textContent; G.pause(); T.tick(6); r['a pause keeps the words of the spotter and the view'] = [!$('tip').hidden && $('tip').textContent === s && G.cam.x === x, G.cam.x, x]; G.resume(); T.tick(6); r['then they go'] = $('tip').hidden; return r; }''')
    await pg.evaluate("T.go(5); __game.s.ammo.guided = 0; __game.choose('mortar'); __game.lock = __game.s.tgs[1]; __game.nextLock(0); T.tick(3)"); xy = await pg.evaluate("[__game.sX(160), __game.sY(__game.gyAt(160) + 2)]"); await pg.mouse.click(*xy); ok('review: no switch to an empty guided', await pg.evaluate("__game.s.sel === 'mortar'"))
    await pg.evaluate("T.go(1)"); v = await pg.evaluate('__game.s.aim.mortar.v'); await pg.mouse.move(600, 300); await pg.mouse.down(button='right'); await pg.mouse.move(700, 300, steps=5); await pg.mouse.up(button='right'); ok('review: the right button does not aim', await pg.evaluate('__game.s.aim.mortar.v') == v)
    await pg.evaluate("__game.fire()"); await pg.mouse.move(600, 300); await pg.mouse.down(); await pg.evaluate('T.quiet()'); await pg.evaluate('T.tick(.1)'); await pg.mouse.move(700, 250, steps=5); ok('review: a finger from the flight does not aim', await pg.evaluate('__game.s.aim.mortar.v') == v and await pg.evaluate('__game.s.hold > 1')); await pg.mouse.up()
    await pg.keyboard.down('KeyP'); await pg.keyboard.down('KeyP'); ok('review: holding P pauses once', await pg.evaluate("__game.s.state === 'pause'")); await pg.keyboard.up('KeyP'); ok('review: no error', not pg.errs, pg.errs); await pg.context.close()
    for size in ['phone', 'phone lying']:
        pg = await fresh(b, size, touch=True); c = await pg.context.new_cdp_session(pg); await pg.evaluate('T.go(2)'); w, h = SIZES[size]
        pt = lambda i, x, y: {'x': x, 'y': y, 'id': i}; cen = lambda q: pg.evaluate("q => { const r = document.querySelector(q).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }", q)
        send = lambda kind, pts: c.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': pts})
        for q, js in [('#cards [data-w=rocket]', "__game.s.sel === 'rocket'"), ('#fire', '__game.s.stat.shots === 1')]:   # one finger lies on the field, the other presses
            A = pt(1, w * .5, h * .45); await send('touchStart', [A]); await send('touchStart', [A, pt(2, *await cen(q))]); ok(f'review {size}: a second finger presses {q}', await pg.evaluate(js)); await send('touchEnd', [])
        await pg.evaluate('T.quiet()'); await pg.evaluate('__game.pause()'); await pg.tap('#snd2'); ok(f'review {size}: sound off in the pause', await pg.evaluate('__game.s.muted') and await pg.inner_text('#snd2') == 'شغّل الصوت'); await pg.tap('#snd2'); ok(f'review {size}: and on', not await pg.evaluate('__game.s.muted'))
        await pg.wait_for_timeout(380); x, y = await cen('#sg'); await pg.touchscreen.tap(x, y); await pg.touchscreen.tap(x, y); ok(f'review {size}: a double tap on the stages starts none', await pg.evaluate("__game.s.state === 'menu'"))
        await pg.evaluate("T.go(5), __game.choose('guided'), __game.tip(), __game.fire(), T.tick(1.5)"); r = await pg.evaluate("[document.getElementById('steer').getBoundingClientRect().top, document.getElementById('map').getBoundingClientRect().bottom, T.vis('#steer')]"); ok(f'review {size}: steering hint is under the map', r[2] and 0 <= r[0] - r[1] < 30, r); await pg.evaluate('T.tick(2)'); ok(f'review {size}: and goes', not await pg.is_visible('#steer')); ok(f'review {size}: no error', not pg.errs, pg.errs); await pg.context.close()

async def t_build(b):
    import subprocess; subprocess.run([sys.executable, str(R / 'build.py')], check=True, stdout=subprocess.DEVNULL); t = (R / 'dist/index.html').read_text(); ok('one file: nothing left to load', '<script src' not in t and t.count('<script>') == 7); cx = await b.new_context(); pg = await cx.new_page(); E = []; pg.on('pageerror', lambda e: E.append(str(e))); await pg.route('**/fonts.googleapis.com/**', lambda r: r.abort()); await pg.goto(f'file://{R}/dist/index.html'); await pg.click('#play'); ok('one file: plays', await pg.evaluate("__game.s.state === 'intro'") and not E, E); await cx.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for n, f in list(globals().items()):
            if n.startswith('t_') and ONLY in n: c = count; k = len(fails); await f(b); print(f'{n[2:]}: {count - c - (len(fails) - k)} of {count - c}', flush=True)
        await b.close()
    print(f'{count - len(fails)} of {count} checks passed'); sys.exit(bool(fails))
asyncio.run(main())
