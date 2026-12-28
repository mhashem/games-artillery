# راجمات التلال: working rules

2D browser game (Lebanese Arabic UI, RTL): long-range artillery against targets on far hills. Plain files, no build step needed to play: open `index.html`. The engine, the look and the explosions come from the drone game (`mhashem/games-drone`), which has its own repository: never commit there from here.

## Rules from the owner

1. **Test everything, always, without being asked.** The whole gameplay, nothing left untested.
2. **No regressions.** Never delete, skip or loosen a test to get a pass. If a rule of the game changed, change the test and say why in the commit message.
3. **Clean context.** A separate agent for each issue or feature, another one for review, another one for testing afterwards, another one for issue comments.
4. **CI is a hard gate for `main`** (`.github/workflows/test.yml`).
5. No soldiers who attack: the enemy only stands (or drives) there. Keep the game simple and let it grow from stage to stage.

## Definition of done

- Checks in `tests/test_game.py` for what is new: that it works, that it does nothing when it should not, and its edges.
- `python3 tests/test_game.py quick` while working, `python3 tests/test_game.py` before a push. One group: `only=<name>`.
- Numbers changed? `python3 tests/sim.py 8` prints how often two test players win each stage. The `sharp` player must win every stage at level 1.
- Look at a screenshot at 1280x720, 390x780 and 844x390.

## Files (classic scripts, one shared global scope, in this order)

| file | what |
|---|---|
| `planck.min.js` | physics (Planck.js) |
| `engine.js` | from the drone game: sound, houses of blocks, `blast()`, particles, sky, ground (`gyAt`), camera maths (`cam`, `sX`, `wX`, `restY`) |
| `stages.js` | all numbers: `WP` weapons, `PRICE`, `gain` per level, `TG` targets, `ST` the 20 stages, `TOUGH` |
| `art.js` | drawings: `ART` weapons, `TA` targets |
| `game.js` | state, flight, guided missile, targets, air defence, win and lose, `step`, camera, `draw`, map |
| `ui.js` | size of the screen, bar, drags, keys, dialogs, shop, stages |
| `main.js` | starts it; `__game` for the tests |

`python3 build.py` writes the one-file versions to `dist/`.

## Game rules that must stay true

- 1 unit of the field = 100 m on the labels (`UNIT`). Targets start at about 10 km.
- The dotted line and the shell use the same `drift()`: where the line ends is where the shell lands (the launcher adds scatter `spr`).
- After a miss the spotter says «قصيرة» or «طويلة» and by how many metres. That is how a player corrects: never remove it.
- The mortar goes over hills and air defence never touches it; the launcher is for groups and weak on concrete; the guided missile is best on concrete, but air defence shoots it down.
- A stage is lost only when all ammunition is used and nothing is in the air or about to blow up.
- Every random number of the rules goes through `R()`, so that `seed()` makes a run repeatable. Looks may use `Math.random`.
- All stages stay open until the owner says otherwise. Old saves (`localStorage`, `rajimat`) must keep loading: `load()` gives every field a default.
