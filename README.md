[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/szh1113/best-physics-sandbox-game/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/szh1113/best-physics-sandbox-game/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

# Tumbleyard — Physics Sandbox

Build it, break it, build it better. **Tumbleyard** is an original 2D physics
sandbox that runs entirely offline in a desktop browser: plain static files,
zero network requests, keyboard + mouse, no libraries at all.

## The engine

A hand-written Verlet physics engine (`src/physics.js`): every part is built
from point particles joined by distance constraints, so the same few rules
make a wooden block hold its shape, a rope sag and swing, and a wheel roll.
It has gravity, particle-vs-particle and particle-vs-segment collisions,
rigid bars, slack-only ropes, axle joints for vehicles, and a mouse spring
for grabbing and dragging parts. Ropes under strain glow red-hot; hard
impacts kick up dust and play a synthesized thud (WebAudio, no sound files).

## How to play

Serve the `game/` folder with any static server and open `index.html`
(for example `python3 -m http.server` inside `game/`).

| Tool | Key | What it does |
| --- | --- | --- |
| Block | `1` | Wooden block — stack it |
| Beam | `2` | Long beam — bridge gaps |
| Wheel | `3` | Wheel — roll it, bolt it onto a chassis |
| Ball | `4` | Heavy ball — a wrecking ball |
| Ramp | `5` | Steel ramp — launch things |
| Rope | `6` | Click two parts to tie them together (or click empty space for an anchor) |
| Grab | `7` | Drag any part around with the mouse |
| Erase | `8` | Click a part to remove it |
| Trampoline | `9` | Bouncy pad — launch things sky-high |

- **Click** the toolbar (or press `1`–`8`), then **click the yard** to place a part.
- **R** rotates the next block / beam / ramp by 45°.
- **Space** pause / resume, **G** gravity on/off, **C** clear the yard,
  **T** demo tower, **V** demo car, **M** sound on/off.
- Build a car: place a block, then two wheels touching its lower corners —
  axle bars join them automatically and the car rolls as one.

## Challenges (goals beyond free play)

- **F1 — Reach the Star:** build a tower tall enough to touch the golden star.
- **F2 — Reach the Flag:** build a rolling vehicle and drive it to the flag.
- **F3 — Knock the Tower:** topple the red tower with wrecking balls.
- **F4 — Bridge the Gap:** span the pit so a wheel can roll across it.

Each challenge shows a live progress bar. Completing one scores 100 points
and plays a fanfare; **Enter** moves to the next challenge. Your best score
is kept in the browser.

## Screenshots

`?shot=start` stages the fresh yard, `?shot=play` a vehicle mid-flight over
the pit, `?shot=collapse` a tower mid-topple — deterministic scenes used for
the entry screenshots in `screenshots/`.

## Files

- `game/index.html` — the page, one canvas, no external references
- `game/src/config.js` — tuning numbers, palette, tools and challenges
- `game/src/physics.js` — the Verlet engine: gravity, collisions, joints
- `game/src/parts.js` — part spawners (block, beam, wheel, ball, ramp, rope)
- `game/src/audio.js` — synthesized sounds, no audio files
- `game/src/challenges.js` — the four challenges and their win checks
- `game/src/render.js` — all drawing: materials, dust, toolbar, HUD
- `game/src/input.js` — mouse + keyboard
- `game/src/shots.js` — deterministic screenshot staging
- `game/src/main.js` — boot, game loop, tool handling

## License

MIT — see `LICENSE`.
