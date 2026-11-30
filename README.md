# Tidefall — Survive the Ember Marsh

[![Bounty](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Rank](https://make.fun/badge/best-survival-game-20261130-2200/ehzugzvn/survival-tidefall/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Reward](https://make.fun/badge/best-survival-game-20261130-2200/ehzugzvn/survival-tidefall/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

A top-down 2D survival game in vanilla JavaScript and canvas. No engine, no libraries, no network.

## The game

Sela, a marsh-keeper, wakes on the mudflats of the Ember Marsh — a tidal marsh
where the water itself is the clock. At low tide the mudflats open up: gather
driftwood, reed fiber, stone, marsh plums and mud crabs. At high tide the water
rises, wading slows you, and the deep channels can drown you. At night the
ember herons come — tall wading birds with spear beaks and glowing red eyes —
and only firelight and a raised stilt shelter keep them back.

**The loop:** gather → craft → survive the night → survive to Day 3.

- **Gather** driftwood, reeds, boulders, plum bushes and crabs (E, or click).
- **Craft** (C panel, 1–6): Stilt Shelter, Ember Brazier, Marsh Spear, Reed
  Torch, Cooked Crab (needs a brazier), Fiber Bandage.
- **Eat** (F) to keep hunger up; starvation and deep water both hurt.
- **Fight or flee:** the spear thrusts, the torch and the brazier deter herons,
  the stilt shelter is safe ground.
- **Day/night:** ~150s day / ~90s night. **Tide:** a ~120s cycle — low tide
  exposes the flats, high tide floods them.

## Controls

| Key | Action |
| --- | --- |
| WASD / arrows | Move (wading is slower) |
| E / click | Gather nearest / attack |
| C | Craft panel (1–6 to craft) |
| 1–5 | Hotbar — select, press again to use |
| F | Eat the best food you carry |
| R | Restart after game over / victory |

## Structure

`game/src/` — one clear job per file, named for what it does:

- `main.js` — boot and main loop
- `config.js` — tuning numbers and palette
- `random.js` — seeded RNG
- `input.js` — keyboard + mouse
- `world.js` — terrain, tide and day/night
- `player.js` — Sela: movement, health, hunger
- `resources.js` — gatherables and drops
- `crafting.js` — recipes and structures
- `creatures.js` — ember heron AI
- `render.js` — canvas drawing and lighting
- `hud.js` — HUD, craft panel, end screens
- `shots.js` — staged screenshot states (`?shot=day|night|gather|build&seed=`)

## Screenshots

Staged states are deterministic: `?shot=day|night|gather|build` plus `&seed=`
renders the same frame on every load.

## License

MIT — see [LICENSE](LICENSE).
