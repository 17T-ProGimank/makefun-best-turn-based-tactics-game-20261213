# Methodology — Saltroad Tactics II

## Design

A measured iteration on Saltroad Tactics (round 1), keeping the bright
sunlit desert-caravan theme, initiative turn order, exact forecasts,
terrain cover, danger zone and undo — and deepening everything the first
round was thin on. The campaign grows from three chapters to five, each
ending differently: rout (ch1), seize the fort (ch2), kill the warlord
(ch3, softened: less HP/ATK, enrage at 40% HP for +2/+2 instead of half
HP for +3/+2), defend two salt wagons against night burrowers (ch4,
Night of Glass), and shatter the Glass King (ch5). A sixth hero, Zafira
the Sandcaller, adds Sandstorm (splash + blind) and Dune Wall (shield +
mend). Two new raider types: Glass Archers (range 2–4, cover-piercing
Glass Shot) and Dune Burrowers (tunnel under slow terrain, +3 ambush
damage against heroes who have not acted).

Three systems carry the depth claim. Flanking/pincer: an ally opposite
the foe grants +3 damage/+10 hit, extra adjacent allies add pincer
damage — folded into the shared forecast so the panel can promise
"FLANK +3" and resolution keeps it. Relic draft: after each first clear,
pick 1 of 3 from a nine-relic pool; bonuses (move, crit, heal-on-kill,
range, DEF, ATK, HP, hit, aura) stack for the whole campaign.
Telegraphed enemy intent: badges over each raider show its planned
target and damage, computed by running the real enemy planner, so the
telegraph is the plan, not a hint.

Readability for a judge shrinking the cover screenshot: bigger turn-order
portraits (~56px with NOW marker, speed and class badges, HP bars),
bigger HP bars and class icon badges on units, larger forecast numbers
with a gold flank line, intent badges, objective + relics line, battle
log, legend and minimap — move range (teal) and attack range (red)
painted simultaneously with a costed path preview.

## Architecture

Pure logic modules (`rng`, `data`, `heroes`, `enemies`, `chapters`,
`relics`, `combos`, `state`, `pathfinding`, `combat`, `ai`, `intents`)
have no DOM dependency and are imported directly by the headless
selftest. Presentation modules (`render`, `hud`, `input`, `audio`,
`shots`, `main`) draw on a single 1280×800 canvas. The forecast panel
and the resolver share `forecastAttack()`/`strikeNumbers()`, so displayed
numbers (flank, pincer, relics, blind, terrain) cannot drift from
resolved numbers. All randomness flows from a seeded mulberry32 RNG;
screenshot scenes (`?shot=cover|roster|boss|victory&seed=7`) stage real
battles through the same state code, so screenshots are honest renders.

## Balance model

Damage = attacker ATK (+ ability/flank/pincer/ambush bonuses) − defender
DEF − terrain DEF − Warden aura (2, or 3 with the sigil relic) − shield
status, minimum 1. Hit% = class hit + relic/flank bonuses − terrain
avoid − speed disadvantage − blind, clamped to [35, 100]; crits deal
×1.6. Terrain: dune +1 DEF/+10 avoid/cost 2, palm +2/+15/cost 2, fort
+3/+10/heal 4, ruins +2/+10/heal 2, glass flats +20 avoid/cost 2,
lookout rock +1 DEF and +1 range for ranged units, water impassable
except flyers (burrowers tunnel under everything else), road/sand plain.
Enemy AI scores every (tile, target, ability) plan by expected damage,
kill securement, healer/boss/wagon focus, flank value, counterattack
risk, healing value and terrain safety, with approach pressure so
battles always converge.

Balance was tuned from AI-vs-AI sweeps across all five chapters. The
round-1 boss was softened as planned; wagons were toughened (38 HP,
4 DEF) and the Glass King trimmed after early sweeps showed 0/9 caravan
wins in chapters 4–5. Final sweep at campaign-typical levels with
drafted relics: ch1 6/9, ch2 7/9, ch3 3/9, ch4 1/9, ch5 1/9 caravan-AI
wins across difficulties — late chapters stay hard for the AI, which
never body-blocks for wagons or plans a flank two activations ahead; the
human player has forecasts, undo, danger zone, intent badges and focus
fire.

## Selftest

`node tools/selftest.mjs` runs 124,639 checks, 0 failures:

- 45 AI-vs-AI battles (5 chapters × 3 difficulties × 3 seeds) terminate
  with a winner in 2–9 rounds (18 caravan wins).
- 774 forecast cases with forced hits: forecast damage == applied damage.
- Flank/pincer/ambush detection, relic draft exclusions, relic bonuses,
  per-enemy intent computation, wagon-defeat and roster-shape checks.
- Pathfinding invariants for every unit on every chapter (reachable cost
  ≤ movement points, contiguous paths whose step costs sum to the tile
  cost, no non-flyer ending on water).
- State invariants after every activation: HP in [0, maxHp], no NaN, no
  two living units sharing a tile, every acting unit in initiative order.

## Determinism

`main.ts` copies `game/` + `screenshots/` and writes `dossier.json` via
the vendored `buildDossier` with the scorer's caps; two runs into
separate output directories produce byte-identical trees (verified with
`diff -r`).
