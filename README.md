[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200) [![rank](https://make.fun/badge/best-fishing-game-20261213-1200/syarifuddin14okt-svg/make-fun-fishing-game-20261213/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard) [![reward](https://make.fun/badge/best-fishing-game-20261213-1200/syarifuddin14okt-svg/make-fun-fishing-game-20261213/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)

# Lanternmere — Dusk Fishing

A complete, original fishing game that plays offline in a desktop browser from static files.
You are the keeper of a lantern-lit dock on a stillwater lake at dusk. Cast into the light,
hook what bites, fight it to the dock without snapping the line, and fill a logbook that
weighs and prices every catch — then spend the day's earnings in the tackle shop before dark.

## How to play

- **Aim:** move the mouse over the water (or use arrow keys / WASD). Fish shadows cruise
  below the surface; rare species betray themselves with a golden shimmer.
- **Cast:** hold mouse or **Space** to charge cast power, release to cast. Releasing near
  the gold mark lands the bobber where you aimed; full power overshoots.
- **Hook:** nibbles ripple around the bobber, then it dunks and a **!** flashes — click or
  press **Space** inside the shrinking ring to set the hook.
- **Fight:** hold to reel, release to rest. Keep the tension needle in the green sweet spot
  while the fish surges and leaps: the red zone strains and snaps the line, too much slack
  lets it shake free. The meter shows the fish's distance from the dock.
- **Count and sell:** every landed fish gets a catch card (species, rarity stars, weight,
  value) and is counted in the logbook (**L**), which totals what the day was worth.
- **Upgrade:** the tackle shop (**B**) sells a Willow Rod (faster reel, wider green zone),
  Firefly Bait (rarer bites), Silk Line (forgiving tension) and a Bright Lantern (fish
  gather sooner) — three levels each, kept across days.
- **The day:** four minutes until dark, with a 400-coin goal. Day-end summary, next day,
  pause (**P**), help (**H**), mute (**M**). Eight original species from Ember Minnow to
  the legendary Gilded Sunfish.

## Features

- Full loop: aim → charge cast → bobber physics → nibbles → bite window → tension fight
  with surges, leaps, strain and snap/escape outcomes → catch card → logbook → shop
- Hand-painted canvas scene: dusk gradient, sun and moon glitter paths, pine shore, far
  lanterns, reflective water, lily pads, reeds, fireflies, dock and angler with a bending rod
- Eight species drawn as vector fish (patterns, fins, whiskers, glow), each with rarity,
  weight range, fight strength and value; trophy rolls for near-maximum weights
- Deterministic seeded days (`?seed=`), synthesized WebAudio (cast whoosh, splashes, bite
  chirp, reel clicks, catch chime, ambient pad) — no audio files
- Pure static files, no network requests, no libraries — HTML, CSS and ES modules only

## Run it

```sh
node serve.ts          # then open http://localhost:8080
```

Or serve `game/` with any static HTTP server and open `game/index.html` in desktop Chrome.
Screenshot staging modes: `?shot=fight|catch|log|shop|title&seed=20261213`.
Hand-in check: `MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts` writes the dossier.
