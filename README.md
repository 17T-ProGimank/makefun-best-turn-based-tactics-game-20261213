# makefun-best-turn-based-tactics-game-20261213

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/17T-ProGimank/makefun-best-turn-based-tactics-game-20261213/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/17T-ProGimank/makefun-best-turn-based-tactics-game-20261213/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

# SALTROAD TACTICS — Caravan of the White Dunes

A complete turn-based tactics campaign in the browser: lead five caravan
guards across three hand-built chapters — rout the raiders on the salt road,
seize the oasis fort, and face Qasr the Salt-Taker in the sun ruins. Bright
parchment-and-teal desert art, every sprite drawn in canvas, every sound
synthesized with WebAudio. No libraries, no network, no build step.

## How to play

Run `node serve.ts` and open http://localhost:8080 (or serve `game/` with any
static server). Mouse + keyboard.

- **Turn order**: every unit acts once per round, fastest first — the
  initiative portraits across the top show who is next.
- **Move**: click a teal tile; the white path previews the route and its
  movement cost. Red tiles are your attack range, painted at the same time.
- **Attack**: click a foe to see the exact combat forecast (damage, hit%,
  crit%, counterattack, terrain bonuses), click again or press Enter to
  strike. The forecast is the resolution — same code path.
- **Abilities** on cooldowns: Pierce (ignores cover), Volley (splash),
  Mend (heal), Venom Flask (poison), Bulwark (party shield), Dive
  (no counterattack).
- **Terrain matters**: palm groves and forts give cover and healing, dunes
  slow you, oasis water blocks everyone except the flying Skyrider, and
  lookout rock extends ranged attacks. Hover any tile to inspect it.
- **Danger zone** (D) paints every tile enemies can hit next turn.
  **Undo** (U) takes back a move before you act. Space waits, Tab cycles
  targets, Esc cancels/pauses, H is help, M mutes.
- **Campaign**: XP and levels carry between chapters; fallen heroes return
  next chapter at half HP (no permadeath). Three difficulties: Story,
  Caravan, Mirage. The boss enrages below half HP.

## What's inside

- 5 hero classes (Lancer, Archer, Alchemist, Warden, Skyrider) and 5 enemy
  types including the Dune Warlord boss, each with a distinct canvas-drawn
  silhouette, team ring, HP bar, level badge and status icons.
- Status effects (poison, burn, stun, shield), Warden aura, counterattacks,
  crits, battle log, minimap, objective tracker, roster/deploy screen,
  title screen with difficulty select, pause/help overlays, animations
  (path movement, attack lunges, floating damage, death fades) and a
  procedural desert music loop with sound effects.
- Enemy AI enumerates every reachable tile and target, scoring expected
  damage, kills, healer-sniping, counterattack risk, healing and terrain
  safety.

## Verified numbers

`node tools/selftest.mjs` — **73,918 checks, 0 failures**:

- 27 AI-vs-AI full battles (3 chapters × 3 difficulties × 3 seeds) all
  terminate with a winner in 3–14 rounds; the caravan AI won 16/27.
- 330 forecast cases: forecast damage equals applied damage exactly.
- Pathfinding invariants (cost ≤ movement points, contiguous paths, step
  costs sum to tile cost) and state invariants (HP bounds, no NaN, no
  shared tiles, complete initiative order) checked after every activation.
- Balance sweep (30 AI-vs-AI battles per cell): chapter 1 caravan 30/30
  caravan wins, chapter 2 caravan 27/30, chapter 3 is a hard boss fight
  (3/30 at level 3, 9/30 at level 4 — a human with forecasts, undo and the
  danger zone plays far better than the AI).

Screenshots are real renders of the game's deterministic `?shot=` scenes
(`cover`, `roster`, `boss`, `victory`, seed 7) at 1280×800 — see
`shots.json`.

Built for make.fun — join with referral code m4psg5rh: https://make.fun/r/m4psg5rh
