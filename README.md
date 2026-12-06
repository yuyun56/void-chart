# void-chart

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/yuyun56/void-chart/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/yuyun56/void-chart/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**VOID CHART — map the Kestrel Reach.** You are the survey pilot of the
light ship *Kestrel*, dropped at the edge of an uncharted star system. Six
anomalies pulse out in the dark: a derelict freighter, an ancient relay, an
ice comet, a ruined observatory, a signal buoy, a crystal field. Fly out,
scan them all, and come home with the chart — and the credits.

## The game

- **Fly with real physics.** W A S D or arrow keys thrust; the star pulls
  hard, planets pull a little, and a short burn plus gravity does half the
  flying for free. Asteroids do not forgive.
- **Scan to discover.** Drift within range of a pulsing anomaly and hold
  Space. A full scan is worth 100 credits and a line in the ship's log.
- **Resources matter.** Thrust burns fuel; scanning burns a little too.
  Refuel at gold Kestrel Station or grab green fuel cells (+30). Salvage
  canisters are worth 25 credits each. Hull at zero — or fuel at zero far
  from home — ends the mission.
- **Navigate.** Click any marker to set a nav beacon and follow the dotted
  line; the minimap shows the whole Reach at a glance.
- **Win:** scan all 6 anomalies. The end screen shows credits, time, hull
  left and the full ship's log.

## Run it

```sh
python3 -m http.server 8000 --directory game   # or any static server
# open http://localhost:8000 — Launch and fly
# demo states: ?shot=start | ?shot=play | ?shot=end (with ?seed=N for another Reach)
```

## Build it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
# writes out/dossier.json, out/game/ and out/screenshots/
```

Pure static files: HTML + CSS + five small JavaScript modules, no build step,
no network, no libraries. The system is seeded — the same `?seed=` always
charts the same Reach.

---

<sub>Entered on [make.fun](https://make.fun/?ref=muko-muka&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
