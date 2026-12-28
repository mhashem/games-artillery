'use strict';
/* ---------- size of the screen ---------- */
let topH = 120;
const phone = () => innerWidth <= 560 || innerHeight <= 480;
function resize() {
  W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2); cv.width = W * dpr; cv.height = H * dpr; const hudOn = !$('hud').hidden, bh = hudOn ? $('bot').offsetHeight : 110; topH = hudOn ? $('map').getBoundingClientRect().bottom + 4 : 60;
  s = Math.max(6, Math.min(W / 40, (H - bh - topH) / 13)); band = bh + Math.max(14, s); document.documentElement.style.setProperty('--bh', bh + 'px'); makeSky();
}

/* ---------- words on the screen ---------- */
function tip(t, sec = 3) { const e = $('tip'); if (!t) { e.hidden = true; tipT = 0; return; } e.textContent = t; e.hidden = false; tipT = sec; }
function big(t) { $('big').textContent = t; $('big').style.opacity = 1; bigT = 1.9; }
const star = '<svg viewBox="0 0 20 20"><path d="M10 1.500l2.600 5.600 6.100.7-4.500 4.200 1.200 6L10 15l-5.400 3 1.200-6L1.300 7.800l6.100-.7z"/></svg>', stars = n => [1, 2, 3].map(i => star.replace('<svg', `<svg class="${i <= n ? 'f' : ''}"`)).join('');
const coin = '<svg class="cn" viewBox="0 0 20 20"><circle cx="10" cy="10" r="9"/><circle cx="10" cy="10" r="5.500"/></svg>';

/* ---------- the bar ---------- */
function cards() {
  $('cards').innerHTML = WK.filter(has).map(k => `<button class="card" data-w="${k}" style="--c:${WP[k].c}" aria-label="${WP[k].n}"><canvas width="184" height="100"></canvas><em></em><span>${WP[k].n}</span><i></i></button>`).join('');
  document.querySelectorAll('#cards .card').forEach(b => iconW(b.querySelector('canvas'), b.dataset.w, own[b.dataset.w]));
}
const put = (e, t) => { t = String(t); if (e.textContent !== t) e.textContent = t; };
function hud() {
  if ($('hud').hidden) return; put($('lv'), `${level}. ${M.n}`); put($('gold').querySelector('bdi'), own.gold); const w = push(); $('wind').hidden = !w; if (w) { put($('wind').querySelector('bdi'), Math.round(Math.abs(w) * 20)); $('wind').querySelector('svg').style.transform = w < 0 ? 'scaleX(-1)' : ''; $('wind').setAttribute('aria-label', `هوا ${Math.round(Math.abs(w) * 20)} نحو ${w < 0 ? 'الشمال' : 'اليمين'}`); }
  const n = left().length; put($('goal').querySelector('bdi'), `${tgs.length - n}/${tgs.length}`);
  document.querySelectorAll('#cards .card').forEach(b => { const k = b.dataset.w; b.classList.toggle('on', k === sel); b.setAttribute('aria-pressed', k === sel); b.classList.toggle('no', !usable(k)); put(b.querySelector('em'), shotsOf(k)); b.querySelector('i').style.width = cl(1 - cool[k] / (k === 'mortar' ? CAL[cal].load : WP[k].load), 0, 1) * 100 + '%'; });
  $('cal').hidden = sel !== 'mortar' || CAL.filter((c, i) => canCal(i)).length < 2; put($('cal').querySelector('b'), CAL[cal].n); $('cal').setAttribute('aria-label', 'حجم الهاون ' + CAL[cal].the);
  $('def').hidden = !arty(); if (arty()) { const t = Math.ceil(nextInc()), on = inc.length > 0 && !mv; put($('hpn'), Math.ceil(hp)); $('hpb').style.width = hp + '%'; $('hpb').style.background = hp < 40 ? '#ff4d3d' : ''; const T = turns() && spgs().length > 0; $('trn').hidden = !T; if (T) { put($('trn'), turn === 'us' ? 'دورك' + (clock > 0 ? ' ' + Math.ceil(clock) : '') : turn === 'foe' ? 'دور العدو' : 'ناطرين'); $('trn').className = turn === 'us' ? clock > 0 && clock < 6 ? 'us late' : 'us' : ''; } $('mv').className = !ourTurn() ? 'no' : on && rest <= 0 ? 'red' : rest > 0 || mv || sal ? 'no' : ''; put($('mv').querySelector('b'), mv ? 'ماشيين' : 'انقل'); put($('mv').querySelector('small'), on ? t + ' ثواني' : rest > 0 ? 'ناطر' : fix > FO.ear || turns() && dr && !dr.dead && spotted() ? 'شايفينا' : fix >= FO.see ? 'سمعونا' : 'مخفي'); $('hud').classList.toggle('inc', on); } else $('hud').classList.remove('inc');
  const gd = isG(sel), A = aim[sel]; $('dials').hidden = gd; $('aimT').hidden = !gd; if (gd) { const e = aimAt(); put($('aimT').querySelector('b'), e ? e.n : '-'); put($('aimT').querySelector('bdi'), e ? km(e.x - WP[sel].x - bx) : ''); } else { const q = WP[sel]; put($('angN'), A.a.toFixed(1) + '°'); put($('powN'), pct(sel, A.v).toFixed(1) + '%'); $('angN').parentNode.style.setProperty('--p', (A.a - q.ang[0]) / (q.ang[1] - q.ang[0])); $('powN').parentNode.style.setProperty('--p', pct(sel, A.v) / 100); }
  $('fire').classList.toggle('no', state === 'won' || state === 'lost' || !!endT || !!sal || !!mv || cool[sel] > 0 || !usable(sel) || !ourTurn()); const steer = follow?.k === 'guided'; $('steer').hidden = !steer || follow.hand || follow.t > 3 || tipT > 0 || state !== 'play';
}
const pct = (k, v) => (v - WP[k].v[0]) / (WP[k].v[1] - WP[k].v[0]) * 100;
function nextCal() { if (sel !== 'mortar' || state !== 'play') return; let i = cal; do i = (i + 1) % CAL.length; while (!canCal(i)); setCal(i); cards(); tip(`${CAL[i].the}: ${['خفيف وسريع', 'متوسط', 'تقيل وقوي', 'الأبعد مدى'][i]}`, 1.8); hud(); sfx.tick(); }
function choose(k) { if (!has(k)) return; sel = k; lookX = null; back(); hud(); sfx.tick(); }
function back() { if (!follow) { hold = 0; away = true; } }                       // the player wants to aim again: the camera comes home
function turnAim(da, dv) { if (isG(sel)) return; const A = aim[sel], q = WP[sel]; A.a = Math.round(cl(A.a + da, ...q.ang) * 100) / 100; if (dv > 0 && sel === 'mortar' && cal < 3 && A.v + dv > topV(sel) + .01) tip(`هيدا آخر مدى الـ${CAL[cal].the}`, 1.8); A.v = Math.round(cl(A.v + dv, q.v[0], topV(sel)) * 1000) / 1000; lookX = null; back(); hud(); }
function nextLock(d = 1) { const l = left().filter(e => okT(sel, e)); if (!l.length) return; lock = l[(l.indexOf(aimAt()) + d + l.length) % l.length]; lookX = lock.x; hud(); sfx.tick(); }

/* ---------- fingers, mouse, keys ---------- */
const onDrone = e => dr && !dr.dead && Math.hypot(e.clientX - sX(dr.x), e.clientY - sY(dr.y)) < Math.max(38, 3.6 * K());
cv.addEventListener('pointerdown', e => {
  if (ptr.on || e.button) return; audio(); if (state === 'intro') { skipIntro(); return; } if (state !== 'play') return; try { cv.setPointerCapture(e.pointerId); } catch {} ptr = {on: true, id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, drag: false, moved: 0, fly: !!follow, dr: follow?.k !== 'guided' && onDrone(e)};
});
cv.addEventListener('pointermove', e => {
  if (!ptr.on || e.pointerId !== ptr.id) return; const dx = e.clientX - ptr.x, dy = e.clientY - ptr.y; ptr.x = e.clientX; ptr.y = e.clientY; ptr.moved += Math.hypot(dx, dy); if (follow || ptr.fly) return;
  if (!ptr.drag && ptr.moved > 8) ptr.drag = true; if (!ptr.drag) return; const f = d => d * (.35 + Math.min(1.5, Math.abs(d) / 8)), q = WP[sel]; turnAim(-f(dy) * .11, f(dx) * .055);   // slow finger = fine, fast finger = far
});
function lift(e) { if (!ptr.on || e.pointerId !== ptr.id) return; const p = ptr; ptr = {on: false}; if (p.dr && p.moved <= 8 && e.type === 'pointerup') { flak(); return; } if (p.drag || p.fly || p.moved > 8 || follow || e.type === 'pointercancel') return; const x = wX(e.clientX), y = wY(e.clientY), t = left().find(t => Math.abs(t.x - x) < t.w / 2 + 1.5 && y > t.y - 2 && y < t.y + t.h + 2); const k = t && [sel, 'guided', 'gps'].find(k => isG(k) && ammo[k] > 0 && okT(k, t)); if (k) { lock = t; sel = k; hud(); sfx.tick(); } }
cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);
$('map').addEventListener('pointerdown', e => { audio(); if (state === 'intro') skipIntro(); if (state !== 'play' || follow) return; const r = $('map').getBoundingClientRect(), x = mapW(e.clientX - r.left); hold = 0; if (x < 32) { lookX = null; return; } lookX = x; const t = left().sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0]; if (t && Math.abs(t.x - x) < LEN * .03) { lookX = t.x; if (isG(sel) && okT(sel, t)) lock = t; } hud(); });
const rep1 = {t: 0};
function press(b) { const go = n => { const f = n > 12 ? 5 : n > 4 ? 2 : 1; turnAim(+b.dataset.a * .1 * f, +b.dataset.v * (WP[sel].v[1] - WP[sel].v[0]) * .001 * f); sfx.tick(); }; clearInterval(rep1.t); let n = 0; go(0); rep1.t = setInterval(() => { if (++n > 3) go(n - 3); }, 90); }
const unpress = () => clearInterval(rep1.t);
$('dials').addEventListener('pointerdown', e => { const b = e.target.closest('[data-a]'); if (b) { audio(); if (state === 'intro') skipIntro(); if (state === 'play') press(b); } }); for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, unpress);
$('dials').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && e.detail === 0 && state === 'play') { press(b); unpress(); } });   // Enter or a screen reader
/* on touch-down, not on click: a browser sends no click for a second finger, and one hand aims while the other fires. Keys and screen readers still send a click with detail 0 */
const onPress = (i, f) => { $(i).addEventListener('pointerdown', e => { if (!e.button) f(e); }); $(i).addEventListener('click', e => { if (!e.detail) f(e); }); };
onPress('cards', e => { const b = e.target.closest('[data-w]'); if (b) { audio(); if (state === 'intro') skipIntro(); if (state === 'play') choose(b.dataset.w); } });
onPress('aimT', () => { if (state === 'play' && !follow) { hold = 0; nextLock(); } }); onPress('fire', () => { audio(); fire(); }); onPress('mv', () => { audio(); move(); }); onPress('cal', () => { audio(); if (state === 'intro') skipIntro(); nextCal(); });
$('pz').onclick = () => pause(); $('gold').onclick = () => pause();
$('snd').onclick = $('snd2').onclick = () => { muted = own.mute = !muted; if (master) master.gain.value = muted ? 0 : .5; store.set(); sound(); };
function sound() { $('wav').style.display = muted ? 'none' : ''; $('snd').setAttribute('aria-pressed', !muted); put($('snd2'), muted ? 'شغّل الصوت' : 'طفّي الصوت'); }
addEventListener('keydown', e => {
  const k = e.code; if (k === 'Escape' || k === 'KeyP') { if (e.repeat) return; if (state === 'pause') resume(); else pause(); return; } if (state !== 'play' && state !== 'intro') return; const D = {ArrowUp: [.1, 0], ArrowDown: [-.1, 0], ArrowRight: [0, .001], ArrowLeft: [0, -.001]}[k];
  if (D) { e.preventDefault(); if (state === 'intro') skipIntro(); const f = e.shiftKey ? 10 : e.repeat ? 3 : 1; if (isG(sel)) { if (!e.repeat) nextLock(D[0] + D[1] > 0 ? 1 : -1); } else turnAim(D[0] * f, D[1] * f * (WP[sel].v[1] - WP[sel].v[0])); }
  else if (k === 'Space') { e.preventDefault(); if (!e.repeat) { audio(); fire(); } } else if (k === 'KeyM') { if (!e.repeat) { audio(); move(); } } else if (k === 'KeyG') flak(); else if (k === 'KeyC') { if (!e.repeat) nextCal(); } else if (/^Digit[1234]$/.test(k)) choose(WK[+k[5] - 1]);
});
addEventListener('resize', () => { if (world) resize(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && (state === 'play' || state === 'intro')) pause(); });

/* ---------- dialogs: end of a stage, pause, shop ---------- */
let mode = '', dlgAt = 0, was = 'play', sure = false;
function hideAll() { for (const i of ['menu', 'dlg', 'stg']) $(i).hidden = true; }
function dialog(m, st) {
  mode = m; dlgAt = performance.now(); $('hud').classList.toggle('dim', true); const last = level === ST.length;
  put($('dt'), {won: last ? 'خلّصت كل المراحل!' : 'تدمّر الهدف!', lost: hp <= 0 ? 'تدمّرت مدفعيتنا' : 'خلصت الذخيرة', pause: 'استراحة', shop: 'المتجر'}[m]);
  put($('dp'), {won: `ربحت ${stat.pay} ذهب` + (st < 3 ? `. لـ3 نجوم وفّر ذخيرة${arty() ? ' وما تنصاب كتير' : ' أكتر'}` : ''), lost: `باقي ${left().length} من ${tgs.length} أهداف. ${hp <= 0 ? turns() ? 'بدورك، انقل المدفعية بس يكشفوك' : 'انقل المدفعية كل ما يحمرّ الزر' : 'قوّي سلاحك أو جرّب مرة تانية'}`, pause: `${level}. ${M.n}`, shop: 'كل ترقية بتبيّن عالسلاح'}[m]);
  $('ds').hidden = m !== 'won'; $('ds').innerHTML = m === 'won' ? stars(st) : ''; put($('go'), {won: last ? 'المراحل' : 'المرحلة الجاية', lost: 'من جديد', pause: 'كمّل', shop: 'رجوع'}[m]); $('re').hidden = m === 'lost' || m === 'shop'; $('sg').hidden = m === 'shop'; $('snd2').hidden = m !== 'pause' && m !== 'shop'; shop(); $('dlg').hidden = false; $('dlg').scrollTop = 0;
}
const price = k => k === 'eye' ? PRICE.eye[own.eye] : PRICE.gun[own[k] - 1], topLv = k => k === 'eye' ? EYEMAX : LVMAX;
function gives(k) {
  const l = own[k]; if (l >= topLv(k)) return 'وصل لآخر مستوى'; if (k === 'eye') return 'خطّ التصويب بيطول أكتر'; const more = gain.more(l + 1) > gain.more(l);
  return `قوة +${Math.round((gain.pow(l + 1) / gain.pow(l) - 1) * 100)}%` + (more ? k === 'rocket' ? ' وصاروخين زيادة' : ' وقذيفة زيادة' : ' وانفجار أوسع');
}
function shop() {
  $('dg').querySelector('bdi').textContent = own.gold; $('ups').innerHTML = [...WK, 'eye'].map(k => { const p = price(k), T = topLv(k), c = k === 'eye' ? '#b79bff' : WP[k].c; return `<button data-up="${k}" style="--c:${c}" class="${p === undefined ? 'full' : p > own.gold ? 'poor' : ''}"><canvas width="184" height="100"></canvas><b>${k === 'eye' ? 'الراصد' : WP[k].n}</b><u>${Array.from({length: T}, (_, i) => `<s class="${i < own[k] ? 'f' : ''}"></s>`).join('')}</u><span>${gives(k)}</span><strong>${p === undefined ? 'كامل' : coin + `<bdi>${p}</bdi>`}</strong></button>`; }).join('');
  document.querySelectorAll('#ups button').forEach(b => iconW(b.querySelector('canvas'), b.dataset.up, own[b.dataset.up]));
}
function buy(k) {
  const p = price(k); if (p === undefined || own.gold < p) { if (p) put($('dp'), `ناقصك ${p - own.gold} ذهب`); return false; } const m = k === 'eye' ? 0 : gain.more(own[k]); own.gold -= p; own[k]++; store.set(); sfx.coin();
  if (mode === 'pause' && k !== 'eye' && k !== 'rocket' && has(k)) { const d = gain.more(own[k]) - m; full[k] += d * (k === 'mortar' ? 2 : 1); ammo[k] += d * (k === 'mortar' ? 2 : 1); } preKey = ''; shop(); if (mode === 'pause') cards(); hud(); return true;   // bought in the middle of a stage: the extra shell comes at once
}
$('ups').onclick = e => { const b = e.target.closest('[data-up]'); if (b && early()) buy(b.dataset.up); };
const early = () => performance.now() - dlgAt > 350;             // the dialog comes up under a finger that is still playing
$('go').onclick = () => { if (!early()) return; audio(); if (mode === 'won') level < ST.length ? start(level + 1) : stages(); else if (mode === 'lost') start(level); else if (mode === 'pause') resume(); else menu(); };
$('re').onclick = () => { if (early()) start(level); }; $('sg').onclick = () => { if (early()) stages(); };
function pause() { if (state !== 'play' && state !== 'intro') return; was = state; state = 'pause'; ptr = {on: false}; unpress(); dialog('pause'); }
function resume() { if (state !== 'pause') return; $('dlg').hidden = true; state = was; hud(); }
function menu() { hideAll(); $('hud').hidden = true; if (state !== 'menu') build(own.max); state = 'menu'; $('menu').hidden = false; diffs(); put($('play'), own.max > 1 || own.stars[1] ? `كمّل: ${ST[own.max - 1].n}` : 'يلّا نلعب'); }
function stages() {
  hideAll(); $('hud').hidden = true; if (state !== 'menu') build(own.max); state = 'menu'; sure = false; dlgAt = performance.now(); put($('new'), 'ابدأ من الصفر'); $('stg').hidden = false; diffs();
  $('grid').innerHTML = ST.map((m, i) => `<button data-l="${i + 1}" class="${i + 1 === own.max ? 'now' : ''}"><b>${i + 1}</b><span>${m.n}</span><small>${km(Math.max(...m.t.map(t => t[1])) - 10)}</small><i aria-label="${own.stars[i + 1] || 0} نجوم">${stars(own.stars[i + 1] || 0)}</i></button>`).join('');
}
$('grid').onclick = e => { const b = e.target.closest('[data-l]'); if (b && early()) { audio(); start(+b.dataset.l); } };
$('play').onclick = () => { audio(); start(own.max); }; $('all').onclick = stages; $('back').onclick = menu; $('shop').onclick = () => { $('menu').hidden = true; dialog('shop'); };
function diffs() { document.querySelectorAll('.df').forEach(q => { q.innerHTML = DIFF.map((d, i) => `<button data-d="${i}" aria-pressed="${i === own.diff}">${d.n}</button>`).join(''); }); document.querySelectorAll('.dfi').forEach(q => put(q, DIFF[own.diff].info)); }
document.querySelectorAll('.df').forEach(q => q.onclick = e => { const b = e.target.closest('button'); if (b) { own.diff = +b.dataset.d; store.set(); diffs(); } });
$('new').onclick = () => { if (!early()) return; if (!sure) { sure = true; dlgAt = performance.now() + 300; put($('new'), 'أكيد؟ بيروح كل شي'); return; } const m = own.mute, d = own.diff; own = fresh(); own.mute = m; own.diff = d; store.set(); stages(); };
