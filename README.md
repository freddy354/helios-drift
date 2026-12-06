# HELIOS DRIFT

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/freddy354/helios-drift/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/freddy354/helios-drift/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

A 2D space exploration game in pure Canvas 2D — no libraries, no bundler, no build step, no external assets. Everything is drawn procedurally; every sound is synthesized with WebAudio. Zero network requests while playing.

## The story

You are the pilot of the HELIOS-9, stranded in an unclaimed sector of space. Find **4 Signal Cores** to wake the **Ancient Jump Gate**, then fly into it and warp home — before your Fuel runs out or your Hull fails.

## How to play

| Key | Action |
| --- | --- |
| WASD / Arrow keys | Thrust (inertia — the ship drifts) |
| Shift / Space | Boost (fast, burns Fuel quickly) |
| E (or click a target) | Pulse scan a nearby planet, derelict wreck or anomaly |
| R | Emergency repair — 10 Scrap buys +25 Hull (or +30 Fuel when Hull is full) |
| P | Pause |
| Enter / click | Launch from the title screen, fly again from the summary |

- **Gravity slingshot:** skim the edge of a planet's orbit ring for a free speed boost and save Fuel.
- **Pulse scan:** lock on, let the sonar ring expand, and reveal what a site hides — a Signal Core, a Fuel Cell, or Scrap. Scanned sites become CHARTED on the radar, and every find is written to the Discovery Log.
- **Hazards:** drifting asteroids damage the Hull on impact; the pulsar VEX-7 radiates the ship and shoves it away.
- **Win:** collect 4 Signal Cores, then fly into the glowing Jump Gate. **Lose:** Fuel hits 0 (stranded) or Hull hits 0 (destroyed).

## The sector

Every seed generates the same sector deterministically (mulberry32 PRNG): 4 planets (one ringed), an orbiting asteroid belt, 3 derelict wrecks, 3 anomalies, 1 Ancient Jump Gate and 1 pulsar, over a layered deep-space backdrop of nebulae and three parallax starfields. A new seed is a new sector.

## Screenshots

Deterministic scenes, staged by the game itself with no user input:

- `?shot=title&seed=1` — title screen over the living sector
- `?shot=explore&seed=1` — flying past the ringed planet, radar and HUD live
- `?shot=scan&seed=1` — sonar pulse mid-expansion at a derelict wreck
- `?shot=summary&seed=1` — mission-complete summary after the warp

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Hand it in (writes `game/`, `screenshots/` and `dossier.json` to the output dir):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Files

- `game/index.html`, `game/style.css` — page shell and responsive canvas layout
- `game/src/config.js` — physics, balance numbers and palette
- `game/src/world.js` — deterministic sector generator
- `game/src/player.js` — ship movement, slingshot gravity, fuel, hull, repair
- `game/src/scanner.js` — pulse scan, lock-on, rewards
- `game/src/input.js` — keyboard and pointer input
- `game/src/render.js` — background, planets, ship, HUD, radar, discovery log, overlays
- `game/src/fx.js` — particles and procedural WebAudio SFX
- `game/src/shots.js` — deterministic screenshot scenes
- `game/src/main.js` — boot, state machine, 60 Hz loop
- `main.ts` — hand-in program (copies the game and writes `dossier.json`)
- `serve.ts` — local static server on port 8080

## License

MIT — see `LICENSE`.
