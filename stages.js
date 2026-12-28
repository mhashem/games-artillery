'use strict';
/* ---------- numbers of the game: weapons, targets, stages. 1 unit of the field = 100 metres on the labels ---------- */
const UNIT = 100, km = d => (Math.abs(d) * UNIT / 1000).toFixed(1).replace('.0', '') + ' كم';
/* ang = angles in degrees, v = lowest and highest speed, rad, pow = blast, vm, am = share that gets through concrete, through armour, x = where it stands, load = seconds between two shots,
   spr = scatter of the speed (share), n = rockets in a salvo, w = what one shot counts for the stars */
const WP = {
  mortar: {n: 'هاون', c: '#ffc933', x: 5, ang: [46, 84], v: [16, 64], a0: 62, v0: 30, rad: 5, pow: 130, vm: .8, am: .7, load: 1, spr: 0, w: 1, loud: .2, info: 'بينزل من فوق، حتى ورا التلال'},
  rocket: {n: 'راجمة', c: '#ff8fb0', x: 12, ang: [12, 62], v: [30, 72], a0: 42, v0: 40, rad: 4, pow: 62, vm: .25, am: .3, load: 2.5, spr: .016, salvo: 8, w: 2, loud: .4, info: 'رشقة صواريخ على مساحة واسعة'},
  guided: {n: 'كاميرا', c: '#5ce0c0', x: 27.4, ang: [70, 70], v: [44, 44], a0: 70, v0: 44, rad: 5.5, pow: 300, vm: .8, am: 2.2, load: 2, spr: 0, w: 2, loud: .3, turn: 2.6, life: 24, info: 'ضد المدرعات. بيلحق الهدف وبتسوقو بإيدك'},
  gps: {n: 'GPS', c: '#7fb8ff', x: 22.4, ang: [70, 70], v: [44, 44], a0: 70, v0: 44, rad: 5.5, pow: 340, vm: 1.3, am: .8, load: 2, spr: 0, w: 2, loud: .3, turn: 2.6, life: 24, info: 'للأهداف الواقفة. أقوى شي عالباطون'}};
const isG = k => k === 'guided' || k === 'gps';                    // flies by itself: `guided` has a camera (after the Spike NLOS), follows what moves and can be steered; `gps` (after the GMLRS) goes to the place the target had at launch
/* sizes of the mortar. pow, rad = blast, top = highest speed (reach), cost = ammunition (the medium one costs 2), load = seconds, loud = how much a shot gives us away, lv = first stage, sz = size of the drawing */
const CAL = [
  {n: '60', the: '60 ملم', pow: 65, rad: 3.8, top: 38, cost: 1, load: .5, loud: .1, lv: 3, sz: .8, hello: 'هاون 60 ملم: خفيف وسريع وما بيفضح مكانك، بس مداه قصير'},
  {n: '81', the: '81 ملم', pow: 130, rad: 5, top: 49, cost: 2, load: 1, loud: .2, lv: 1, sz: 1},
  {n: '120', the: '120 ملم', pow: 210, rad: 6, top: 56, cost: 3, load: 1.7, loud: .35, lv: 4, am: .95, sz: 1.2, hello: 'هاون 120 ملم: تقيل وقوي عالباطون، بس بياكل ذخيرة أكتر'},
  {n: '120+', the: '120 ملم بصاروخ', pow: 190, rad: 5.6, top: 64, cost: 4, load: 2.2, loud: .35, lv: 12, am: .95, sz: 1.3, hello: 'قذيفة 120 بصاروخ مساعد: بتوصل لأبعد مكان'}];
const WK = Object.keys(WP), LVMAX = 5, EYEMAX = 3;
/* easy and medium: we shoot, then they shoot. clock = seconds for our turn, 0 = no limit. Hard: everybody at once. dmg = harm to our battery, pay = gold */
const DIFF = [{n: 'سهل', turns: 1, clock: 0, dmg: .7, pay: 1, info: 'دور بدور، وخود وقتك'}, {n: 'وسط', turns: 1, clock: 20, dmg: .85, pay: 1.15, info: 'دور بدور، ومعك 20 ثانية لكل دور'}, {n: 'صعب', turns: 0, clock: 0, dmg: .9, pay: 1.3, info: 'بلا أدوار: مين أسرع بالرصد والتصويب'}];
const PRICE = {gun: [150, 250, 400, 600], eye: [150, 250, 400]}; // price of level 2, 3, 4, 5; the spotter starts at 0
const gain = {pow: l => 1 + (l - 1) * .18, rad: l => 1 + (l - 1) * .05, more: l => l > 4 ? 2 : l > 2 ? 1 : 0};   // more: extra shells (mortar, guided), 2 more rockets a step (launcher)
/* w, h = size, boom = [radius, power] of what blows up inside it, bun = concrete */
const TG = {
  tent: {n: 'خيمة', w: 5, h: 2.8, hp: 60, pts: 20}, depot: {n: 'مخزن ذخيرة', w: 5.4, h: 2.6, hp: 100, pts: 40, boom: [8, 150]}, fuel: {n: 'خزّان وقود', w: 4.4, h: 3.8, hp: 90, pts: 40, boom: [9, 170]},
  gun: {n: 'مدفع', w: 5, h: 2.6, hp: 165, pts: 50}, radar: {n: 'رادار', w: 3.6, h: 5.4, hp: 120, pts: 50}, truck: {n: 'شاحنة', w: 5.4, h: 2.7, hp: 120, pts: 60, move: 1},
  aa: {n: 'دفاع جوي', w: 4.6, h: 3, hp: 140, pts: 70, r: 42, load: 1.5, hit: .8}, 
  /* self-propelled guns, after real ones. spg: dmg = harm to our battery of 100, rad, burst = shells, cd = seconds to load */
  m109: {n: 'M109 بالادين', w: 7, h: 3.6, hp: 190, pts: 80, arm: 1, spg: {dmg: 24, rad: 6, cd: 10}}, pzh: {n: 'PzH 2000', w: 7.8, h: 3.9, hp: 280, pts: 110, arm: 1, spg: {dmg: 12, rad: 5, burst: 3, cd: 15}},
  caesar: {n: 'قيصر CAESAR', w: 7.4, h: 3, hp: 120, pts: 90, arm: 1, spg: {dmg: 20, rad: 5.5, cd: 9}, move: 1}, pion: {n: 'بيون 203 ملم', w: 8.6, h: 3.2, hp: 230, pts: 130, arm: 1, spg: {dmg: 42, rad: 8, cd: 20}},
  bunker: {n: 'دشمة', w: 7, h: 3, hp: 330, pts: 80, bun: 1}, hq: {n: 'مبنى القيادة', w: 8.05, h: 6.6, hp: 1, pts: 120, house: 1}};
/* g = ground points [x, height] after the flat land of the battery (up to x = 30), t = targets [kind, x, option]: trucks drive from x to option, hq: floors,
   a = shots of the medium mortar, launcher, camera, GPS; gap = seconds between two salvos of their guns (foe.js), dr = how many drones they send; see = share of the path that is drawn ahead; wind = sideways push, > 0 to the right */
const ST = [
  {n: 'أول قذيفة', g: [[60, 4], [88, 14], [120, 14], [138, 3]], t: [['tent', 100], ['depot', 110]], a: [8, 0, 0], see: 1, tip: 'اسحب عالشاشة: فوق وتحت للزاوية، يمين وشمال للقوة. وبعدين «نار»'},
  {n: 'الراجمة وصلت', g: [[55, 6], [80, 2], [112, 10], [152, 10], [170, 4]], t: [['tent', 122], ['tent', 129], ['gun', 136], ['depot', 143]], a: [4, 3, 0], see: .85, tip: 'الراجمة بترشّ 8 صواريخ. ممتازة عالأهداف القريبة من بعضها'},
  {n: 'ورا التلة', g: [[68, 30], [82, 30], [104, 5], [140, 5], [156, 10]], t: [['gun', 112], ['depot', 122], ['tent', 132]], a: [8, 1, 0], see: .7, tip: 'الأهداف ورا تلة عالية. الهاون بينزل عليها من فوق'},
  {n: 'الدشمة', g: [[80, 8], [108, 24], [142, 24], [162, 8]], t: [['bunker', 118], ['radar', 132]], a: [8, 2, 0], see: .6, tip: 'الدشمة باطون: الهاون أحسن من الراجمة عليها'},
  {n: 'صاروخ GPS', g: [[80, 32], [92, 32], [110, 4], [134, 4], [152, 36], [166, 36], [184, 10]], t: [['bunker', 122], ['radar', 160]], a: [3, 1, 0, 3], see: .5, tip: 'صاروخ GPS: نقّي هدف واقف وبيروح عليه لحالو. أقوى شي عالباطون'},
  {n: 'مبنى القيادة', g: [[70, 10], [100, 6], [130, 18], [176, 18], [196, 6]], t: [['hq', 142, 1], ['tent', 156], ['m109', 167]], gap: 10, a: [8, 2, 0, 1], see: .5, tip: 'دبابة مدفعية! بتسمع ضربنا وبتردّ. زر «انقل» بيخبّينا بين الشجر أو بيرجّعنا'},
  {n: 'هوا قوي', wind: 1, g: [[60, 12], [90, 4], [134, 14], [176, 14], [194, 2]], t: [['fuel', 144], ['depot', 154], ['gun', 166]], a: [8, 2, 0], see: .5, tip: 'في هوا بيحرّك القذايف. شوف السهم فوق وعدّل'},
  {n: 'القافلة', g: [[75, 16], [100, 6], [196, 6], [214, 12]], t: [['truck', 138, 176], ['truck', 150, 188], ['fuel', 118]], a: [5, 3, 2], see: .5, tip: 'صاروخ الكاميرا بيلحق الشاحنات، وضد المدرعات كمان. ضلّك كابس لتسوقو بإيدك'},
  {n: 'سما مقفولة', g: [[80, 20], [104, 8], [140, 22], [186, 22], [204, 8]], t: [['aa', 150], ['bunker', 162], ['radar', 176]], a: [6, 2, 0, 2], see: .45, tip: 'الدفاع الجوي بيوقّع الصواريخ، بس الهاون بيمرق. خلّص عليه أول شي'},
  {n: 'القلعة', wind: -.6, g: [[70, 8], [110, 30], [124, 30], [140, 24], [208, 24], [226, 6]], t: [['bunker', 150], ['hq', 162, 2], ['aa', 182], ['depot', 192], ['caesar', 202, 178]], gap: 10, a: [8, 3, 1, 2], see: .45, tip: 'قلعة عالتلة: كل أسلحتك لازمة'},
  {n: 'بين جبلين', g: [[90, 40], [104, 40], [128, 6], [168, 6], [190, 42], [206, 42], [226, 12]], t: [['m109', 136], ['fuel', 146], ['bunker', 158], ['radar', 198]], gap: 9, dr: 2, a: [7, 2, 1, 2], see: .42, tip: 'صار عندهم درون بتشوفنا! كبوس عليها والجندي بيقطع إشارتها. وبين الشجر ما بتشوفنا إلا إذا صارت فوقنا'},
  {n: 'خط الوقود', wind: 1.2, g: [[80, 10], [120, 18], [150, 10], [236, 10], [250, 18]], t: [['fuel', 164], ['fuel', 178], ['fuel', 192], ['truck', 204, 230]], a: [6, 3, 1, 1], see: .42},
  {n: 'عيون العدو', g: [[90, 26], [120, 14], [150, 34], [180, 34], [200, 16], [236, 16], [252, 6]], t: [['radar', 158], ['radar', 172], ['aa', 206], ['hq', 216, 1], ['pzh', 229]], gap: 9, dr: 1, a: [8, 3, 1, 2], see: .4},
  {n: 'عاصفة', wind: -1.6, g: [[70, 14], [120, 6], [170, 20], [226, 20], [246, 4]], t: [['tent', 180], ['depot', 190], ['pzh', 202], ['bunker', 216]], gap: 8.5, dr: 2, a: [8, 3, 1, 2], see: .4},
  {n: 'رتل بعيد', g: [[90, 18], [130, 8], [260, 8], [280, 20]], t: [['truck', 160, 200], ['caesar', 215, 250], ['caesar', 180, 208], ['aa', 146]], gap: 8, dr: 2, a: [7, 3, 3, 1], see: .4},
  {n: 'تلات تلال', wind: .8, g: [[80, 6], [104, 24], [122, 24], [140, 6], [160, 32], [180, 32], [200, 8], [226, 40], [250, 40], [270, 10]], t: [['m109', 113], ['aa', 170], ['bunker', 232], ['pion', 244]], gap: 8, dr: 2, a: [9, 2, 2, 2], see: .38},
  {n: 'مدينة العسكر', g: [[90, 16], [140, 8], [180, 18], [262, 18], [280, 8]], t: [['hq', 188, 1], ['tent', 207], ['depot', 216], ['hq', 226, 2], ['aa', 242], ['pzh', 254], ['m109', 198.5]], gap: 7.5, dr: 2, a: [12, 5, 2, 3], see: .38},
  {n: 'ورا الجبل', wind: -1, g: [[120, 60], [140, 60], [180, 8], [256, 8], [280, 30]], t: [['bunker', 194], ['pion', 210], ['fuel', 222], ['caesar', 232, 252]], gap: 7.5, dr: 2, a: [10, 2, 2, 3], see: .36},
  {n: 'شبكة الصواريخ', wind: 1.4, g: [[100, 20], [150, 10], [190, 28], [224, 28], [244, 14], [300, 14], [318, 4]], t: [['aa', 198], ['m109', 212], ['aa', 254], ['bunker', 266], ['pion', 279], ['pzh', 292]], gap: 8.5, dr: 3, a: [13, 4, 3, 3], see: .36},
  {n: 'المعركة الأخيرة', wind: -1.2, g: [[90, 30], [130, 10], [180, 44], [204, 44], [230, 16], [330, 16], [350, 30]], t: [['m109', 192], ['aa', 236], ['bunker', 247], ['hq', 260, 2], ['pion', 274], ['pzh', 286], ['caesar', 298, 324]], gap: 8, dr: 3, a: [19, 5, 4, 4], see: .35}];
const TOUGH = .055;                                              // health of the targets grows by this share each stage
