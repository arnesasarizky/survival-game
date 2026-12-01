# survival-game

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/arnesasarizky/survival-game/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/arnesasarizky/survival-game/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**EMBERFALL — Survive the Ashen Vale.** A complete 2D top-down survival game, built for the
make.fun "Make the best survival game" bounty. You wake on a procedural ash-fall island with
nothing but a hood and a hunger. Gather wood, stone, berries and herbs; craft torches, spears
and bandages; raise campfires, log walls, spikes and a bedroll; fight wolves by day and shadow
stalkers — glowing eyes in the dark — by night. Eat, drink, keep the fire lit, and survive
5 days. Dawn of day 6 is victory.

## How it plays

- **Gather** — hold `E` beside trees, boulders, berry bushes and herb patches; hold `E` at the
  water to drink.
- **Craft** — `C` opens the craft menu: torch, spear, bandage, and cooked meat (needs a
  campfire nearby).
- **Build** — `B` opens the build bar: campfire, log wall, spikes, bedroll. Pick one, click
  the ground near you.
- **Fight** — mouse aim, click or `Space` to swing the spear (or punch bare-handed). Enemies
  telegraph with a red ring and a `!` before they lunge — dodge, then strike.
- **Survive** — health, hunger and thirst drain in real time; starving or parched drains
  health. Sleep in a bedroll to skip the night (+25 health).
- **Day / night** — 110-second days with dawn, dusk and a dark night lit only by torch and
  campfire; ashfall and rain drift on the wind.

## Controls

| Key | Action |
| --- | --- |
| WASD / arrows | Move |
| Mouse | Aim |
| Click / Space | Attack |
| E (hold) | Gather / drink |
| E (near bedroll) | Sleep till dawn |
| 1–6 | Select hotbar slot |
| F | Use selected item (eat, bandage, light torch) |
| C | Craft menu |
| B | Build mode |
| P / Esc | Pause |
| R | Restart (on end screens) |

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network: `game/` is plain static files (HTML + ES modules + canvas),
all sound is synthesized with WebAudio. Screenshots are real renders of the game
(`?shot=cover|night|craft|combat&seed=1` stages each scene deterministically).

## Structure

- `game/src/world.js` — procedural island, resources, structures
- `game/src/player.js` — movement, gathering, vitals, combat
- `game/src/enemies.js` — wolves, shadow stalkers, spawning, telegraphs
- `game/src/crafting.js` — recipes and costs
- `game/src/daynight.js` — clock, phases, weather
- `game/src/render.js` — canvas world, lighting, HUD
- `game/src/ui.js` — title / pause / end screens, craft & build menus
- `game/src/input.js`, `audio.js`, `items.js`, `random.js`, `shots.js`, `main.js`
