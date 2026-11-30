# Saltwind Haven — Best Survival Game

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/zhumy0323-hue/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/zhumy0323-hue/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**Saltwind Haven** is an original survival game for desktop Chrome, built
for the make.fun bounty
[best-survival-game-20261130-2200](https://make.fun/bounty/best-survival-game-20261130-2200).
A castaway washes up on a tidal island with nothing. Seven days stand
between them and rescue — seven days of gathering, crafting, and holding
the wolves back by firelight.

## The game

- **A living island:** a 2560×1600 shore of sand, meadow, pine forest and
  a fishing pond, with drifting clouds, rain, fireflies and a full
  day–night cycle (72 s of daylight, 48 s of night).
- **Needs that matter:** health, hunger and warmth. Hunger always falls;
  warmth falls at night and in the rain, and comes back by the fire.
  An empty belly or a cold body costs health.
- **Gather and craft:** chop pines for wood, quarry stone, pick berries
  and herbs (they grow back at dawn), fish the pond. Craft a campfire
  (its light holds wolves back), a torch to carry, a spear to fight with,
  a shelter that restores health at dawn, and bandages.
- **The night is the test:** wolves spawn after dark and hunt you. Bare
  hands only shove them; a spear fells them in three hits, and a wolf
  driven off leaves meat. The firelight is the one safe place.
- **A clear goal:** survive 7 dawns. Score comes from gathering,
  crafting, wolves driven off and each dawn survived.

## Controls

| Action | Key / mouse |
|---|---|
| Move | WASD or arrow keys |
| Gather / fish | E, or click nearby |
| Strike | Space, or click |
| Craft campfire / torch / spear / shelter / bandage | 1 / 2 / 3 / 4 / 5 |
| Eat | Q |
| Pause | P or Esc |
| Start / restart | Enter or click |

## How to run

No build step, no network. Serve `game/` with any static server and open
`game/index.html` in desktop Chrome, for example:

```sh
python3 -m http.server 8080 --directory game
# open http://localhost:8080/
```

## Layout

- `game/index.html` — the page; `game/src/main.js` — game loop and wiring
- `game/src/config.js` — tuning, costs, palette
- `game/src/random.js` — seeded RNG for the island and the weather
- `game/src/world.js` — island generation, needs, crafting, wolves, days
- `game/src/input.js` — keyboard and mouse
- `game/src/render.js` — terrain, entities, night lighting, HUD, screens
- `game/src/audio.js` — synthesized sound effects (Web Audio, no files)
- `game/src/shots.js` — deterministic staged screenshots of the real game
- `main.ts` — hands the entry in (`MAKEFUN_OUTPUT_DIR=out node main.ts`)
- `screenshots/` — real renders of the game in a browser
