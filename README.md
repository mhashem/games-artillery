# راجمات التلال

لعبة مدفعية 2D بالمتصفح. افتح `index.html`.

| شو | كيف |
|---|---|
| زاوية وقوة | اسحب عالشاشة (فوق وتحت، يمين وشمال)، أو كبسات + و −، أو الأسهم |
| نار | زر «نار» أو Space |
| سلاح | الكروت أو 1 و2 و3 |
| الموجّه | اختار الهدف من الزر أو الخريطة. وهو طاير: ضلّك كابس لتسوقو |
| الخريطة | كبوس على مكان لتشوفو |
| استراحة ومتجر | P أو Esc |

- Tests: `pip install playwright && playwright install chromium`, then `python3 tests/test_game.py` (`quick` for a short run)
- Balance table: `python3 tests/sim.py 8`
- One file to share: `python3 build.py` → `dist/index.html`
- All numbers are in `stages.js`. Rules for work on the code: `CLAUDE.md`
