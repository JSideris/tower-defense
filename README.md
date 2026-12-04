# Crownwatch

Play it at https://tower-defense.jsideris.com (also https://jsideris.github.io/tower-defense/).

A medieval grid defence game for the browser, built with dothtml, PixiJS, Web Audio and Gearbox2D 1.0.0.

## Run locally

Use Node 22.12+ and npm. Run `npm ci`, then `npm run dev`. Run `npm test` to play through the campaign headlessly. Run `npm run build` for type checking and a static production build, then `npm run preview` to serve it. Opening the HTML directly from disk will prevent WebAssembly from loading.

## Publish on GitHub Pages

Use this directory as the repository root. Select **Settings → Pages → Source → GitHub Actions**. Push to main or run the Pages workflow manually. The workflow tests, builds and deploys `dist/`. Relative asset paths support a repository subdirectory. Single-threaded WASM works without cross-origin isolation headers. No server or external asset host is required.

## Defend the keep

Each of ten maps is a separate 20-wave siege. Start with 15 lives and a map-specific treasury. A champion arrives in wave 10 and costs six lives if it escapes. The king arrives in wave 20 and must be defeated.

- Build on grass or roads, including during combat. Rocks, gates and occupied cells are unavailable. Move buildings for free. Selling returns exactly 75% of construction and upgrade spending.
- Walls redirect traffic. Archers fire quickly, frost slows groups, mages pierce armour and mortars damage clusters. Upgrade attackers twice. Matching a weakness multiplies damage by 1.75.
- Kills pay bounties. Each wave offers 20 extra gold for one rotating objective. Prevent leaks, avoid moving or selling during combat, prevent breaches, or finish with at least 40 gold.
- A sealed path is legal. Impatient enemies can destroy structures, permanently losing their value. Keep an alternative open and watch how different enemies respond.

## Navigation and balance

The simulation in `src/game.ts` advances at 30 fixed ticks per second. Game agents follow paths computed by Gearbox2D's native navigation grid. Roads cost 1 per unit and grass costs 1.65. Construction edits batch new requests for the entrance and all active agents. New arrivals reuse the entrance plans until the board changes.

Each agent compares distance already travelled plus the proposed detour against its own multiple of the original road route length. Beyond that budget, or if cut off, it follows a second Gearbox2D route that ignores buildings but respects rocks and road costs. It spends 21 ticks breaking an obstructing structure. A breach prompts everyone to reconsider their route. Steering, abilities and combat are game logic. Agents can pass one another.

The tests load the same npm WASM binary as the browser. A Node adapter supplies the local file to the browser loader. Both strategies in `tests/play.ts` spend actual earnings, rank legal placements by route coverage and upgrade between waves. Neither changes game state directly. Tests also exercise live rerouting, tolerance differences, blocked paths, boss timing and refunds.

| Realm | Mixed defence, lives left | Archer-only defeat wave |
| --- | ---: | ---: |
| Briar Vale | 15 | 20 |
| Split Ridge | 15 | 20 |
| Fox Hollow | 15 | 20 |
| Thorn Gate | 15 | 20 |
| The Narrows | 9 | 16 |
| Crooked March | 15 | 12 |
| Witchwood | 15 | 17 |
| Ash Ramparts | 9 | 13 |
| Fallen Abbey | 15 | 18 |
| The Last Crown | 15 | 18 |

These deterministic runs establish that all 200 waves are winnable and tower choice matters. Human playtesting is still useful for judging pacing, difficulty and onboarding.
