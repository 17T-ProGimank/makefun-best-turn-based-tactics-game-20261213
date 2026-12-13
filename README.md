# makefun-best-turn-based-tactics-game-20261213

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/17T-ProGimank/makefun-best-turn-based-tactics-game-20261213/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/17T-ProGimank/makefun-best-turn-based-tactics-game-20261213/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

# SALTROAD TACTICS II — Five Roads of the White Dunes

A complete turn-based tactics campaign in the browser: lead six caravan
guards across five hand-built chapters — rout the raiders on the salt road,
seize the oasis fort, face Qasr the Salt-Taker, defend the salt wagons
through the Night of Glass, and shatter Qasr reborn as the Glass King.
Bright parchment-and-teal desert art, every sprite drawn in canvas, every
sound synthesized with WebAudio. No libraries, no network, no build step.

## How to play

Run `node serve.ts` and open http://localhost:8080 (or serve `game/` with any
static server). Mouse + keyboard.

- **Turn order**: every unit acts once per round, fastest first — the big
  initiative portraits across the top show who is next, with speed badges
  and HP bars.
- **Move**: click a teal tile; the white path previews the route and its
  movement cost. Red tiles are your attack range, painted at the same time.
- **Attack**: click a foe to see the exact combat forecast (damage, hit%,
  crit%, counterattack, terrain, flank), click again or press Enter to
  strike. The forecast is the resolution — same code path.
- **Flanking & pincer**: an ally on the foe's opposite side grants
  FLANK +3 damage / +10 hit; extra allies beside the foe add pincer damage.
  Burrowers ambush heroes who have not acted yet for +3.
- **Enemy intent** (I): badges over every raider show its planned target
  and damage, with a dashed arrow to where it means to stand — computed by
  running the real enemy planner. **Danger zone** (D) paints every tile
  enemies can hit next turn. **Undo** (U) takes back a move before you act.
- **Abilities** on cooldowns, twelve in all: Pierce, Volley, Mend,
  Venom Flask, Bulwark, Dive, Sandstorm (splash + blind), Dune Wall,
  Glass Shot, Dune Slam, Ember Pot, Shard Storm.
- **Relic draft**: clear a chapter and pick 1 of 3 caravan relics from a
  pool of nine (Swift Boots, Crit Charm, Bloodsalt, Far Lens, Salt Plate,
  Ember Heart, Moonwater, Hawkeye, Warden Sigil). Relics stack all campaign.
- **Terrain matters**: palm groves and forts give cover and healing, dunes
  slow you, glass flats grant +20 avoid, oasis water blocks everyone except
  the flying Skyrider, and lookout rock extends ranged attacks. Hover any
  tile to inspect it. Space waits, Tab cycles targets, Esc cancels/pauses,
  H is help, M mutes.
- **Campaign**: XP, levels and relics carry between chapters; fallen heroes
  return next chapter at half HP (no permadeath). Three difficulties:
  Story, Caravan, Mirage. Bosses enrage below 40% HP.

## What's inside

- 5 chapters with five different endings (rout, seize, boss, defend the
  wagons, final boss), 6 hero classes (Lancer, Archer, Alchemist, Warden,
  Skyrider, Sandcaller), 8 enemy types (Raider, Slinger, Brute, Hexer,
  Glass Archer, Dune Burrower, Dune Warlord, Glass King), 12 abilities,
  9 relics, 9 terrain types — each class with a distinct canvas-drawn
  silhouette, class icon badge, team ring, HP bar, level badge and status
  icons.
- Status effects (poison, burn, stun, shield, blind), Warden aura,
  counterattacks, crits, battle log, minimap, objective tracker,
  roster/deploy screen, title screen with difficulty select, pause/help
  overlays, animations (path movement, attack lunges, floating damage,
  death fades) and a procedural desert music loop with sound effects.
- Enemy AI enumerates every reachable tile and target, scoring expected
  damage (flank included), kills, healer-sniping, wagon-hunting,
  counterattack risk, healing and terrain safety. The intent badges run
  that same planner, so telegraphs never lie about the plan.

## Verified numbers

`node tools/selftest.mjs` — **124,639 checks, 0 failures**:

- 45 AI-vs-AI full battles (5 chapters × 3 difficulties × 3 seeds) all
  terminate with a winner in 2–9 rounds; the caravan AI won 18/45
  (ch1 6/9, ch2 7/9, ch3 3/9, ch4 1/9, ch5 1/9 — the late chapters are
  hard boss/defend fights, and a human with forecasts, undo, intent
  badges and focus fire plays far better than the AI).
- 774 forecast cases: forecast damage equals applied damage exactly.
- Flank/pincer/ambush, relic draft (3 distinct offers, never an owned
  relic), relic bonuses, per-enemy intent computation and the
  wagon-defeat rule are unit-checked.
- Pathfinding invariants (cost ≤ movement points, contiguous paths, step
  costs sum to tile cost) and state invariants (HP bounds, no NaN, no
  shared tiles, complete initiative order) checked after every activation.

Screenshots are real renders of the game's deterministic `?shot=` scenes
(`cover`, `roster`, `boss`, `victory`, seed 7) at 1280×800 — see
`shots.json`.

Built for make.fun — join with referral code m4psg5rh: https://make.fun/r/m4psg5rh
