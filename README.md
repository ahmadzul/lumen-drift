# Lumen Drift — Chart the Ashen Reach

[![Competition](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/ahmadzul/lumen-drift/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/ahmadzul/lumen-drift/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

An original space exploration game for the make.fun bounty
[Make the best space exploration game](https://make.fun/bounty/best-space-exploration-game-20261204-1200).

Pilot the survey ship **Mothlight** through the Ashen Reach, a star cluster
grown fresh from a seed for every voyage: fourteen uncharted worlds, three
ruins of the First Cartographers, and drifting asteroid fields around the
home star Lumen Prime. Scan each world to learn what it holds — every one
sleeps a discovery, and some change how the voyage plays: fuel algae that
refine fuel as you harvest, singing crystals, magma veins with double
yields. Fill your hold, sell at the Lumen Anchor, and spend the chits on
fuel, repairs and a better ship. Recover the three Waystones, finish the
chart, and fly north to light the Lumen Gate.

## Play it

```sh
node serve.ts
# then open http://localhost:8080 in a desktop browser
```

The game is plain static files under `game/` — no build step, no network
requests, everything drawn and sounded by its own code.

| Keys | Helm |
| --- | --- |
| W / ↑ | Thrust |
| A D / ← → | Steer |
| S / ↓ | Brake |
| Shift | Boost (thirsty) |
| Space | Scan · harvest · search · dock |
| P | Autopilot (it flies, scans and harvests; you keep the trading) |
| Enter / click | Start, undock menus, fly again |

## The voyage

- **Fuel and hull are the clock.** Thrust burns fuel; asteroids and hard
  landings cost hull. A gas giant's bands can be skimmed for fuel, and the
  Anchor sells both — if you can pay.
- **Discoveries change the next move.** A scanned world may double a yield,
  hide data cores, or grow fuel algae. The expedition log remembers all of
  it.
- **Two ways to end.** Light the Gate with a full chart and all three
  Waystones, or let the Reach have you: wrecked on the rocks, or adrift
  and dark between the stars.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` with the vendored library.
- `game/` — the game itself: `index.html` plus one module per job under
  `game/src/` (world generation, physics, actions, autopilot, sound,
  rendering, input, screenshot staging).
- `screenshots/` — four real renders of the game, staged reproducibly via
  the `?shot=` scenes listed in `shots.json`.
- `vendor/makefun-game.ts` — the kit's dossier library, copied unchanged.

Hand it in with:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed — see `LICENSE`.
