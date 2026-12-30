# Web Games

A static site of small browser games, built with Next.js (App Router), React and TypeScript. The first game is **Neon Dodge**, a top-down survival arena.

Everything runs in the browser. There is no backend, account, analytics or external request, and no asset is loaded from another site.

## Setup

Requires Node.js 20.9 or newer.

```bash
npm install
npm run dev        # http://localhost:3000
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm test` | Game-rule, engine and save-data tests |
| `npm run typecheck` | TypeScript check |
| `npm run build` | Static export to `out/` |
| `npm run preview` | Serves `out/` at http://localhost:4173 (set `PORT` to change it) |

To deploy, upload `out/` to any static host. The site expects to be served from the root of a domain. For a subpath, set `basePath` in `next.config.ts`.

## Routes

- `/`: landing page with links to every game
- `/games/neon-dodge/`: Neon Dodge
- `/games/ghost-race/`: Ghost Race
- `/games/laser-lab/`: Laser Lab

To add a game, create `src/app/games/<slug>/page.tsx` and add an entry to `src/games/registry.ts`.

## Laser Lab

Click, tap or press Enter on a mirror to rotate it between its two diagonal orientations. The laser recomputes immediately after every move. Fixed mirrors (◆, orange) cannot be turned. Reach the target to solve the puzzle. Three stars go to a solve in the minimum number of rotations, two for up to two extras, one for any valid solve.

Twenty hand-authored puzzles progress through four tiers of five. The first teach reflection with one to three movable mirrors; the next add walls that stop beams and force detours; the third add fixed anchors and misleading decoy paths; the last combine every element.

Controls: arrow keys move a cell selection, Enter or Space rotates the focused mirror, `Z` undoes the last rotation, `R` resets the level, `H` highlights the next useful mirror via BFS from the current state (and offers a reset if the current path has gone far off par), and `Esc` returns to level select.

`laser-lab:save:v1` in localStorage holds the furthest unlocked level, per-level best move count and star count, sound and reduced-motion settings, and each unfinished puzzle's mirror orientations plus move count so you can resume mid-solve. Saves are validated field-by-field — invalid entries fall back to defaults, and corrupt data starts a fresh save with a notice. Progress stays in this browser only.

## Ghost Race

Run right, jump over spikes and gaps, and reach the checkered flag. Finish the ten handcrafted levels in order to unlock Infinite mode. Use A/D or the left/right arrows to move, Space/W/Up to jump, R to restart and Escape to pause. Touch controls support holding a direction while jumping. After a fall or restart, the timer waits for fresh input.

Run onto green spring pads for an automatic launch. Jump into pink rings and press jump again inside the ring to cross wider gaps. Each course has three optional stars. Your best single-run star count on each handcrafted level counts toward new colors in the Runner menu, independently of your fastest ghost.

From level 11 onward, each finish unlocks another course. Its number seeds the layout, scenery and weather, so retries are consistent. Before offering a layout, the game simulates a full-speed three-star run with the actual physics. Difficulty increases every five levels up to tier six. Every fifth Infinite course is a Lunar Trial: jump from the blue strips for a low-gravity arc. Completing each group of ten levels unlocks a Prism runner color, starting at level 10.

The game simulates at 120 Hz. It records a pose every four ticks plus the finish, and interpolates the best run against the same clock. Pauses and countdowns do not advance either runner. Ghosts never interact with the world.

`ghost-race:v1` in localStorage holds unlocks, star records, runner color, personal bests, ghost visibility, sound and compatible best-run trajectories. All ten campaign records are retained. Infinite mode keeps the highest unlocked level and offers the five most recently unlocked completed courses for replay. A run over two minutes can still set a best time but won't store a replay. Saves are capped at 1,200,000 characters; if storage is tight the game retries without ghosts. Unfinished attempts aren't restored.

## Neon Dodge

### Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move | WASD or arrow keys | Drag anywhere on the arena |
| Pause / resume | Escape or P | Pause button |
| Pick an upgrade | 1, 2, 3, or arrows and Enter | Tap a card |

The game pauses itself when the tab is hidden or the window loses focus.

### Rules

- Survive three minutes to win. You start with three health points.
- Touching an enemy costs one point, then you are invulnerable for 1.6 seconds. A white ring around the ship drains as that runs out.
- Orbs are worth 10 points. Each orb collected within 3.2 seconds of the last raises the chain, up to ×5.
- Winning adds 150 points per remaining health point and unlocks endless mode.
- Every 20 seconds play stops for a choice of three upgrades.

| Enemy | Joins at | Behavior |
| --- | --- | --- |
| Chaser (red arrow) | 0:00 | Follows you slowly, burns out after 16 seconds |
| Drifter (violet hexagon) | 0:18 | Straight lines, bounces off walls, burns out after 20 seconds |
| Charger (amber diamond) | 0:42 | Marks a lane, then dashes down it. Leaves after three dashes |

Enemies enter at the edges. A marker shows the spot for 1.1 seconds first, at least 200 units from the ship. If you are standing next to a marker when it runs out, it moves and starts again. Spawns speed up over time, and the number of enemies is capped (19 at three minutes, 26 at most in endless).

| Upgrade | Per level | Max level |
| --- | --- | --- |
| Thrusters | 8% faster | 4 |
| Magnet | 40% more pickup range | 4 |
| Shield | Blocks a hit, recharges in 24 / 19 / 14 s | 3 |
| Pulse | Automatic knockback and stun, every 12 / 10 / 8 s | 3 |
| Plating | One more health point | 2 |
| Phase | 0.4 s more invulnerability | 3 |
| Amplifier | 25% more points per orb | 4 |
| Compact | 12% smaller ship | 2 |

Repair appears only when you are missing health. Score cache, Sweep and Ghost fill in when fewer than three other choices are left, which only happens deep into endless.

## Storage

Progress is saved in `localStorage` under `neon-dodge:save:v1`: best score and longest survival per mode, total runs, wins, endless unlock, tutorial completion and settings.

- It lives in this browser on this device. It does not sync, and clearing browser data may erase it.
- It is written when a run ends, when the tutorial is completed, and when a setting changes.
- Each field is validated on load. Invalid fields fall back to defaults, and unreadable data starts a fresh save with a notice.
- If storage is blocked or full, the game still works and shows a message.
- **Settings > Reset progress** erases progress after a confirmation and keeps your settings.
- Runs in progress are not saved. Ending or restarting from the pause menu counts the run; closing the tab does not.

## Code layout

```
src/app/                     Routes, landing page, layout
src/components/              Shared landing-page pieces
src/games/registry.ts        Games listed on the landing page
src/games/neon-dodge/
  core/                      Rules with no DOM access: simulation, enemies, upgrades, saves
  engine/                    Loop, input, audio, canvas renderer, controller
  ui/                        React screens, HUD and dialogs
tests/                       Vitest suites
```

The simulation runs at a fixed 60 ticks per second and drawing interpolates between ticks, so play is the same at any refresh rate. React updates only when a displayed value changes, never per frame. Tuning values are in `core/config.ts` and `core/director.ts`.
