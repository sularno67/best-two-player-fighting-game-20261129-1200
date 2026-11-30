# Ember Falls — a two-player fighting game

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/sularno67/best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/sularno67/best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

EMBER vs TIDE in the dusk arena of Ember Falls: a complete two-player fighting game that runs offline in a desktop browser from static files. Two fighters on one screen, health bars, a 60-second round timer, best-of-3 rounds, KO slow-motion, a winner screen and rematch. Jab is fast but short, Heavy reaches further and hits harder but recovers slowly, each fighter has a unique Special (Ember's Flame Lunge, Tide's travelling Wave Burst) on a 3-second cooldown, and holding block reads the attack at the cost of chip damage. Hits freeze the action for a frame, throw sparks and shake the screen; all sound is synthesised WebAudio, no files.

## Controls

| | Player 1 — EMBER | Player 2 — TIDE |
| --- | --- | --- |
| Move | A / D | Arrow Left / Right |
| Jump | W | Arrow Up |
| Block / crouch (hold) | S | Arrow Down |
| Dash | E | Numpad 0 |
| Jab (fast, short) | F | , (comma) |
| Heavy (slow, long) | G | . (period) |
| Special | H | / (slash) |

P2 attacks also work on Numpad 1 / 2 / 3. Mouse: click Start Fight, How to Play, Pause, Rematch. P or Esc pauses; Space confirms menus.

## How to run

```sh
node serve.ts
```

Then open the printed address in desktop Chrome. No build step, no network request — every file the game loads lives under `game/`.

## Files

- `game/index.html` — the page, one canvas
- `game/src/config.js` — tuning numbers, move table, fighters, palette
- `game/src/fighter.js` — fighter state machine and movement physics
- `game/src/combat.js` — the match: rounds, timer, hits, blocks, projectiles
- `game/src/input.js` — keyboard (two players, one keyboard) and mouse buttons
- `game/src/render.js` — the arena, fighters, HUD and every screen
- `game/src/audio.js` — synthesised WebAudio effects, no audio files
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=start|fight|ko`)
- `game/src/main.js` — boot, the fixed-step loop, screen flow
- `shots.json` — the three screenshot scenes and their URLs

## Screenshots

`?shot=start` shows the title screen, `?shot=fight` a mid-fight exchange with both health bars partly depleted, `?shot=ko` the K.O. banner with Ember standing over Tide.
