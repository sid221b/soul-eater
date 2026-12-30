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
- `/games/pocket-dungeon/`: Pocket Dungeon

To add a game, create `src/app/games/<slug>/page.tsx` and add an entry to `src/games/registry.ts`.

## Ghost Race

Run right, jump over spikes and gaps, and reach the checkered flag. Finish the ten handcrafted levels in order to unlock Infinite mode. Use A/D or the left/right arrows to move, Space/W/Up to jump, R to restart and Escape to pause. Touch controls support holding a direction while jumping. After a fall or restart, the timer waits for fresh input.

Run onto green spring pads for an automatic launch. Jump into pink rings and press jump again inside the ring to cross wider gaps. Each course has three optional stars. Your best single-run star count on each handcrafted level counts toward new colors in the Runner menu, independently of your fastest ghost.

From level 11 onward, each finish unlocks another course. Its number seeds the layout, scenery and weather, so retries are consistent. Before offering a layout, the game simulates a full-speed three-star run with the actual physics. Difficulty increases every five levels up to tier six. Every fifth Infinite course is a Lunar Trial: jump from the blue strips for a low-gravity arc. Completing each group of ten levels unlocks a Prism runner color, starting at level 10.

The game simulates at 120 Hz. It records a pose every four ticks plus the finish, and interpolates the best run against the same clock. Pauses and countdowns do not advance either runner. Ghosts never interact with the world.

`ghost-race:v1` in localStorage holds unlocks, star records, runner color, personal bests, ghost visibility, sound and compatible best-run trajectories. All ten campaign records are retained. Infinite mode keeps the highest unlocked level and offers the five most recently unlocked completed courses for replay. A run over two minutes can still set a best time but won't store a replay. Saves are capped at 1,200,000 characters; if storage is tight the game retries without ghosts. Unfinished attempts aren't restored.

## Pocket Dungeon

A turn-based crawl through five 9×9 floors. Take the key, then step through the gate. Move or attack with the arrow keys or WASD, wait with Space or `.`, drink a potion with Q, use a charm with E, and cycle through enemies with I. Everything except enemy cycling also has an on-screen button, and tapping the board inspects a tile.

Each valid action gives every enemy one turn, in a fixed order. Walls, the locked gate and unusable items cost no turn. The Mending Charm is deliberately free. Combat has no dice, so the damage shown on the board is exactly what will happen.

| Enemy | Health | Damage | Behavior |
| --- | --- | --- | --- |
| Slime | 3 | 1 | Acts every other turn |
| Skeleton | 5 | 3 | Follows the shortest path every turn |
| Sentinel | 6 | 4 | Never moves, strikes the four tiles beside it |

`floors.ts` holds eight authored rooms. A seed rotates or mirrors each one, toggles its optional walls and places everything in it. `problems()` rejects a layout unless all of its floor is connected, nothing overlaps, enemies start a fair distance away, and the key and gate can be reached without passing beside a sentinel. `rules.ts` is pure and has no DOM access. It also names the sound for each thing that happens in a turn, and `sound.ts` synthesizes them with Web Audio, so there are no audio files. Tuning values are in `model.ts`, `stats()` and the roster in `floors.ts`.

The board is a real 3D scene drawn with WebGL 2 and no libraries, in `scene/`. `sculpt.ts` builds every model from simple solids, `renderer.ts` draws them with a shadowed sun, point lights and glowing sprites, and `stage.ts` animates from one saved state to the next. The scene only watches the rules and never affects them, so input is never held up by an animation. Labels are HTML placed over the canvas. Browsers without WebGL 2, or that lose it mid-run, get the flat board in `Board.tsx`. With reduced motion on, the scene is drawn only when something changes. `diorama.webp` on the landing page is a screenshot of the title screen, so retake it if the models change.

`pocket-dungeon:v1` in localStorage is written after every action. It holds the full run plus wins, the best gem haul, the sound setting and whether the tutorial has been seen. A run that fails validation is dropped with a notice, and the records are kept. Finished runs are cleared.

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
