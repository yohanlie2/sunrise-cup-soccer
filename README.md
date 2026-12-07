# Sunrise Cup

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/yohanlie2/soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/yohanlie2/soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Entry for the [Make the best soccer game bounty on make.fun](https://make.fun/bounty/best-soccer-game-20261207-1600): **Sunrise Cup**, an original top-down 5-a-side soccer game that runs offline in a desktop browser from static files.

Dawn kickoff under sunrise floodlights: **Surya Gold** vs **Samudra Teal**, 2:00 on the clock, most goals wins. Charged shots, through passes, sprint stamina, pressing opponent AI, diving goalkeepers, a reacting crowd, confetti and a GOAL! banner, and synthesized whistle/kick/cheer sounds (WebAudio, no audio files).

## Play

Open `game/index.html` in a desktop browser (or serve `game/` with any static server). Pick a difficulty — Rookie, Pro or Legend — and press **Kick Off** or Enter.

- **WASD / arrows** — move (control auto-switches to the teammate nearest the ball)
- **Space hold + release** — charge and shoot (shots rise with power)
- **X or click** — pass toward your facing / the cursor (through pass leads the receiver)
- **Shift** — sprint (drains stamina, shown under the controlled player)
- **P** — pause · **M** — mute · **R** — restart

## Layout

- `game/js/main.js` — boot, game loop, AI orchestration, staged scenes
- `game/js/pitch.js` — dawn sky, stands, crowd, marked pitch, goals
- `game/js/ball.js` — ball physics, shot rise, motion trail
- `game/js/players.js` — teams, stamina, control switching
- `game/js/ai.js` — passing, shooting and goalkeeper decisions
- `game/js/match.js` — match state machine, clock, score
- `game/js/input.js` — keyboard + mouse
- `game/js/audio.js` — WebAudio synth sounds
- `game/js/ui.js` — scoreboard, menus, banners, full-time screen
- `game/js/rng.js` — seeded RNG for reproducible staged scenes
- `tests/soccer.test.mjs` — Node tests for ball physics, passing, AI and the match clock (`node --test tests/`)

Staged screenshots are reproducible renders of the game's own code:
`game/index.html?shot=start|play|goal|end&seed=N`.

## Hand in

`main.ts` (Node 22) copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` via `buildDossier` from `vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
