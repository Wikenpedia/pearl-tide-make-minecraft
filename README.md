# PEARL TIDE

[![make.fun · make-minecraft-01](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![rank](https://make.fun/badge/make-minecraft-01/Wikenpedia/pearl-tide-make-minecraft/rank.svg)](https://make.fun/bounty/make-minecraft-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![reward](https://make.fun/badge/make-minecraft-01/Wikenpedia/pearl-tide-make-minecraft/reward.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)

An entry in make.fun's [Make Minecraft (with a twist!)](https://make.fun/bounty/make-minecraft-01) bounty.

A bright first-person voxel island where the sea rises on a timer. The twist: the tide changes where you can go and what you can mine.

At **low tide** the seabed is exposed and six black-pearl oyster beds open. At **high tide** the low ground floods to 13 blocks, so bridges and towers to high ground are the way to get around. Carry the pearls to the **Tide Shrine** on the summit and offer all six before the **Great Tide** arrives to win; drown in the deep water or let the Great Tide catch you and you lose.

- 112 × 42 × 112 voxel island: palm forest, rocky highland, cliffs, a green valley, coral shallows, tide pools, beach terraces and two offshore islets
- six oyster beds spread across every zone of the island's shallow ring
- full tide cycle (42s low · 9s rise · 32s high · 9s fall) plus a 7:00 Great Tide deadline
- first-person movement, swimming, mining and building, four-slot hotbar, pickaxe hand
- dense HUD: shrine pearls 0/6, carried pearls, tide clock and bar, Great Tide countdown, hearts, score, time, mined/placed, hotbar
- title, win and lose screens with stat cards, and a teaching tip on the lose screen
- all art and sound generated in code (16×16 texture atlas, procedural WebAudio), no network requests at runtime

## Play

```
node serve.ts          # http://localhost:8080
```

`WASD` walk · mouse look (click to capture) · `Space` jump/swim · left click break/mine · right click place · `1`–`4` hotbar · `E` offer pearls at the shrine · `R` restart · `M` mute.

## Build the entry

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes `dossier.json`.

## Screenshots

| | |
|---|---|
| ![title](screenshots/1-title.png) | ![play](screenshots/2-play.png) |
| ![tide](screenshots/3-tide.png) | ![win](screenshots/4-win.png) |

`?shot=title|play|tide|win` stages each screenshot pose.
