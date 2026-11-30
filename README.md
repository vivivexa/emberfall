# Emberfall — Survive the Ashfall Night

[![make.fun bounty](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/vivivexa/emberfall/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/vivivexa/emberfall/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

A complete top-down 2D survival game that plays offline in a desktop browser.
Built for the [make.fun best survival game bounty](https://make.fun/bounty/best-survival-game-20261130-2200).

## The game

You are the last ember-keeper of a valley after the ashfall. Gather by day,
craft by dusk — the wolves come at night.

- **Gather:** chop trees for wood, mine rocks for stone, pick berries to eat.
- **Craft:** campfires (warmth, light, healing), wooden fences (wolves cannot
  cross), torches (carry light into the dark).
- **Survive:** a full day/night cycle with dusk rain, hunger that drains,
  wolves that stalk you after dark and flee from firelight.
- **Feel:** responsive axe swings, floating pickup text, particles, firelight
  that pushes back the dark, and synthesised WebAudio sound (chop, crackle,
  howls) — no audio files, no network.

## Controls

| Key | Action |
| --- | --- |
| WASD / Arrows | Move |
| E or Click | Chop / mine / pick (aims at the nearest resource) |
| Space | Swing the axe (also fights wolves) |
| C | Open / close the craft panel (1 / 2 / 3 to craft) |
| Q | Eat a berry (+24 hunger) |
| 1–5 | Hotbar |
| Esc | Pause |
| R | Try again after game over |

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Screenshots are staged deterministically: open
`http://localhost:8080/?shot=day-gather&seed=1` (also `night-wolves`,
`crafting`, `dusk-storm`) — the same seed always renders the same frame.

## Layout

```
main.ts            entrypoint: copies game/ + screenshots/ to /output, writes dossier.json
serve.ts           tiny static server for local play
game/index.html    the page
game/src/          one file per job: config, random, world, player, gather,
                   craft, threat, daynight, render, hud, input, audio, shots, main
screenshots/       4 staged renders of the game's own code (cover first)
vendor/makefun-game.ts   the kit's dossier library, unchanged
```

Vanilla JavaScript, no libraries, no build step. MIT licensed.
