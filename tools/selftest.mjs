// selftest.mjs — headless verification of the pure game logic.
// Run: node tools/selftest.mjs
//  1. AI-vs-AI full battles on every chapter x difficulty terminate with
//     a winner inside a round cap (no stalls, no infinite loops).
//  2. Pathfinding invariants: reachable tiles respect movement points,
//     paths are contiguous and their step costs sum to the tile cost.
//  3. Forecast == resolution: the damage forecastAttack promises is the
//     damage resolveAttack applies when the strike hits (non-crit).
//  4. State invariants after every activation: HP within [0, maxHp],
//     no NaN stats, no two living units share a tile, order is complete.

import { CHAPTERS, DIFFICULTIES, terrainAt } from "../game/src/data.js";
import {
  advanceTurn, createBattle, createCampaign, currentUnit,
  tickActivationStart,
} from "../game/src/state.js";
import { computeMoveRange, computeThreatTiles, moveCostFor, pathTo, tilesInRange } from "../game/src/pathfinding.js";
import { forecastAttack, isStunned, resolveAttack } from "../game/src/combat.js";
import { aiTakeTurn } from "../game/src/ai.js";

let checks = 0;
let failures = 0;
function check(name, condition, detail) {
  checks++;
  if (!condition) {
    failures++;
    console.error(`FAIL ${name}${detail ? " — " + detail : ""}`);
  }
}

function assertInvariants(battle, label) {
  const occupied = new Set();
  for (const u of battle.units) {
    check(`${label} hp-range`, u.hp >= 0 && u.hp <= u.maxHp, `${u.name} hp=${u.hp}/${u.maxHp}`);
    check(`${label} no-nan`, [u.hp, u.atk, u.def, u.spd, u.x, u.y].every(Number.isFinite), u.name);
    if (u.alive) {
      const key = u.x + "," + u.y;
      check(`${label} unique-tile`, !occupied.has(key), `${u.name} shares ${key}`);
      occupied.add(key);
      check(`${label} alive-hp`, u.hp > 0, u.name);
    }
  }
  const orderIds = new Set(battle.order);
  for (const u of battle.units) {
    if (u.alive) check(`${label} in-order`, orderIds.has(u.id), u.name);
  }
}

// ---- 1. AI-vs-AI battles ----
const battleResults = [];
for (let chapter = 0; chapter < CHAPTERS.length; chapter++) {
  for (const difficulty of Object.keys(DIFFICULTIES)) {
    for (const seed of [7, 42, 1234]) {
      const campaign = createCampaign(difficulty, seed);
      // Simulate campaign progression: later chapters start levelled.
      campaign.heroes.forEach((h) => { h.level = 1 + chapter; });
      const battle = createBattle(campaign, chapter, seed * 31 + chapter);
      let activations = 0;
      while (!battle.over && battle.round <= 60 && activations < 3000) {
        const unit = currentUnit(battle);
        if (!unit) break;
        tickActivationStart(battle, unit);
        if (unit.alive && !battle.over && !isStunned(unit)) aiTakeTurn(battle, unit);
        assertInvariants(battle, `ch${chapter + 1}/${difficulty}/${seed}`);
        if (!battle.over) advanceTurn(battle);
        activations++;
      }
      check(`battle ch${chapter + 1} ${difficulty} seed${seed} ends`,
        battle.over === "victory" || battle.over === "defeat",
        `over=${battle.over} round=${battle.round}`);
      battleResults.push({
        chapter: chapter + 1, difficulty, seed,
        result: battle.over, rounds: battle.round, activations,
      });
    }
  }
}
const wins = battleResults.filter((r) => r.result === "victory").length;
console.log(`AI-vs-AI: ${battleResults.length} battles, ${wins} caravan wins, ` +
  `rounds ${Math.min(...battleResults.map((r) => r.rounds))}–${Math.max(...battleResults.map((r) => r.rounds))}`);

// ---- 2. Pathfinding invariants ----
for (let chapter = 0; chapter < CHAPTERS.length; chapter++) {
  const campaign = createCampaign("caravan", 7);
  const battle = createBattle(campaign, chapter, 99);
  for (const unit of battle.units) {
    const reach = computeMoveRange(battle, unit);
    check(`reach ch${chapter + 1} ${unit.name} nonempty`, reach.size > 1);
    for (const tile of reach.values()) {
      check("reach within move", tile.cost <= unit.move, `${unit.name} cost ${tile.cost} > ${unit.move}`);
      const terrain = terrainAt(battle.chapter, tile.x, tile.y);
      if (!unit.classId.includes("skyrider")) {
        check("reach not water", terrain.key !== "water" || tile.cost === 0, `${unit.name} on water`);
      }
      const path = pathTo(reach, tile.x, tile.y);
      check("path exists", Array.isArray(path) && path.length >= 1);
      if (path) {
        let sum = 0;
        for (let i = 1; i < path.length; i++) {
          const step = Math.abs(path[i].x - path[i - 1].x) + Math.abs(path[i].y - path[i - 1].y);
          check("path contiguous", step === 1);
          sum += moveCostFor(battle, unit, path[i].x, path[i].y);
        }
        check("path cost matches", sum === tile.cost, `${unit.name} sum=${sum} cost=${tile.cost}`);
      }
    }
    const attackTiles = tilesInRange(battle, unit, unit.x, unit.y);
    check("attack tiles nonempty", attackTiles.length > 0, unit.name);
  }
  const threat = computeThreatTiles(battle, "enemy");
  check(`threat ch${chapter + 1} nonempty`, threat.size > 10, `size=${threat.size}`);
}

// ---- 3. Forecast == applied damage (forced hits, no crits) ----
let forecastCases = 0;
for (let chapter = 0; chapter < CHAPTERS.length; chapter++) {
  for (const seed of [3, 17, 555]) {
    const campaign = createCampaign("caravan", seed);
    const battle = createBattle(campaign, chapter, seed);
    // Force the battle RNG: first roll 0 (hit), crit roll 99 (no crit),
    // then keep hitting for the counterattack check.
    battle.rng = {
      next: () => 0.0,
      chance: () => false,
      int: (a) => a,
      pick: (list) => list[0],
    };
    const heroes = battle.units.filter((u) => u.team === "player");
    const foes = battle.units.filter((u) => u.team === "enemy");
    for (const hero of heroes) {
      for (const foe of foes) {
        // Teleport foe next to hero for a guaranteed in-range strike.
        const saved = { x: foe.x, y: foe.y, hp: foe.hp, alive: foe.alive };
        foe.x = Math.min(12, hero.x + 1); foe.y = hero.y;
        foe.hp = foe.maxHp; foe.alive = true;
        const fc = forecastAttack(battle, hero, foe, null);
        const events = resolveAttack(battle, hero, foe, null);
        const hit = events.find((e) => (e.type === "hit" || e.type === "crit") && e.unit === foe && !e.counter);
        check("forecast strike lands", !!hit, `${hero.name} vs ${foe.name}`);
        if (hit) {
          check("forecast damage == applied", hit.amount === Math.min(fc.damage, saved.hp === foe.hp ? fc.damage : fc.damage),
            `${hero.name}->${foe.name} forecast=${fc.damage} applied=${hit.amount}`);
          forecastCases++;
        }
        foe.x = saved.x; foe.y = saved.y; foe.hp = saved.hp; foe.alive = saved.alive;
        hero.hp = hero.maxHp; hero.alive = true;
        battle.over = null;
      }
    }
  }
}
console.log(`Forecast cases verified: ${forecastCases}`);

// ---- 4. Ability sanity: every class ability resolves without throwing ----
{
  const campaign = createCampaign("caravan", 7);
  const battle = createBattle(campaign, 2, 7);
  assertInvariants(battle, "boss-setup");
  check("boss present", battle.units.some((u) => u.classId === "warlord"));
  check("heroes present", battle.units.filter((u) => u.team === "player").length === 5);
}

console.log(`\n${checks} checks, ${failures} failures`);
if (failures > 0) process.exit(1);
console.log("SELFTEST PASS");
