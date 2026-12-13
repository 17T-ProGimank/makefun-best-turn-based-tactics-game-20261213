// selftest.mjs — headless verification of the pure game logic.
// Run: node tools/selftest.mjs
//  1. AI-vs-AI full battles on all 5 chapters x 3 difficulties x 3 seeds
//     terminate with a winner inside a round cap (no stalls).
//  2. Pathfinding invariants: reachable tiles respect movement points,
//     paths are contiguous and their step costs sum to the tile cost.
//  3. Forecast == resolution: forecast damage is applied damage on a hit.
//  4. Flanking/pincer, relic draft/bonuses, enemy intent and the defend
//     objective behave as the HUD promises.
//  5. State invariants after every activation.

import { DIFFICULTIES, terrainAt } from "../game/src/data.js";
import { CHAPTERS } from "../game/src/chapters.js";
import {
  advanceTurn, checkBattleEnd, createBattle, createCampaign, currentUnit,
  tickActivationStart,
} from "../game/src/state.js";
import { computeMoveRange, computeThreatTiles, moveCostFor, pathTo, tilesInRange } from "../game/src/pathfinding.js";
import { forecastAttack, isStunned, resolveAttack } from "../game/src/combat.js";
import { comboBonus } from "../game/src/combos.js";
import { RELIC_POOL, draftOffers, relicBonuses } from "../game/src/relics.js";
import { computeIntents } from "../game/src/intents.js";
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
    if (u.alive && u.classId !== "wagon") check(`${label} in-order`, orderIds.has(u.id), u.name);
  }
}

// ---- 1. AI-vs-AI battles: 5 chapters x 3 difficulties x 3 seeds ----
const battleResults = [];
for (let chapter = 0; chapter < CHAPTERS.length; chapter++) {
  for (const difficulty of Object.keys(DIFFICULTIES)) {
    for (const seed of [7, 42, 1234]) {
      const campaign = createCampaign(difficulty, seed);
      // Simulate campaign progression: later chapters start levelled and
      // carry the relics a real run would have drafted by then.
      campaign.heroes.forEach((h) => { h.level = 1 + chapter; });
      campaign.relics = RELIC_POOL.slice(0, chapter);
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
for (let chapter = 1; chapter <= CHAPTERS.length; chapter++) {
  const cell = battleResults.filter((r) => r.chapter === chapter);
  console.log(`  ch${chapter}: ${cell.filter((r) => r.result === "victory").length}/${cell.length} caravan wins`);
}

// ---- 2. Pathfinding invariants ----
for (let chapter = 0; chapter < CHAPTERS.length; chapter++) {
  const campaign = createCampaign("caravan", 7);
  const battle = createBattle(campaign, chapter, 99);
  for (const unit of battle.units) {
    if (unit.classId === "wagon") continue;
    const reach = computeMoveRange(battle, unit);
    check(`reach ch${chapter + 1} ${unit.name} nonempty`, reach.size > 1);
    for (const tile of reach.values()) {
      check("reach within move", tile.cost <= unit.move, `${unit.name} cost ${tile.cost} > ${unit.move}`);
      const terrain = terrainAt(battle.chapter, tile.x, tile.y);
      if (unit.classId !== "skyrider") {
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
    campaign.relics = ["critcharm", "hawkeye", "emberheart"];
    const battle = createBattle(campaign, chapter, seed);
    battle.rng = {
      next: () => 0.0,
      chance: () => false,
      int: (a) => a,
      pick: (list) => list[0],
    };
    const heroes = battle.units.filter((u) => u.team === "player" && u.rosterIndex !== undefined);
    const foes = battle.units.filter((u) => u.team === "enemy");
    for (const hero of heroes) {
      for (const foe of foes) {
        const saved = { x: foe.x, y: foe.y, hp: foe.hp, alive: foe.alive };
        foe.x = Math.min(12, hero.x + 1); foe.y = hero.y;
        foe.hp = foe.maxHp; foe.alive = true;
        const fc = forecastAttack(battle, hero, foe, null);
        const events = resolveAttack(battle, hero, foe, null);
        const hit = events.find((e) => (e.type === "hit" || e.type === "crit") && e.unit === foe && !e.counter);
        check("forecast strike lands", !!hit, `${hero.name} vs ${foe.name}`);
        if (hit) {
          check("forecast damage == applied", hit.amount === Math.min(fc.damage, foe.maxHp),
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

// ---- 4. Flank / pincer / ambush, relics, intents, defend objective ----
{
  const campaign = createCampaign("caravan", 7);
  const battle = createBattle(campaign, 1, 7);
  const yara = battle.units.find((u) => u.name === "Yara");
  const halla = battle.units.find((u) => u.name === "Halla");
  const guard = battle.units.find((u) => u.name === "Fort Guard");
  yara.x = 8; yara.y = 5; guard.x = 10; guard.y = 5; halla.x = 11; halla.y = 5;
  const combo = comboBonus(battle, yara, guard);
  check("flank detected", combo.flank === true);
  check("flank damage +3", combo.damage >= 3, `damage=${combo.damage}`);
  check("flank hit +10", combo.hit === 10);
  const fc = forecastAttack(battle, yara, guard, null);
  check("forecast carries flank", fc.combo.flank === true);
  halla.x = 0; halla.y = 0;
  const noFlank = comboBonus(battle, yara, guard);
  check("no flank without opposite ally", noFlank.flank === false && noFlank.damage === 0);

  // Relic draft: three distinct offers, never an owned relic.
  const draftCampaign = createCampaign("caravan", 7);
  draftCampaign.relics = ["critcharm"];
  const offers = draftOffers(draftCampaign, 1);
  check("draft offers 3", offers.length === 3, `offers=${offers.length}`);
  check("draft excludes owned", !offers.some((r) => r.id === "critcharm"));
  check("draft distinct", new Set(offers.map((r) => r.id)).size === 3);
  const bonuses = relicBonuses({ relics: ["swiftboots", "moonwater", "farlens"] });
  check("relic bonuses", bonuses.move === 1 && bonuses.hp === 6 && bonuses.range === 1);

  // Intents: one per unacted enemy, attack intents carry forecast numbers.
  const intents = computeIntents(battle);
  const enemies = battle.units.filter((u) => u.team === "enemy" && u.alive && !u.acted);
  check("intent per enemy", intents.length === enemies.length, `${intents.length} vs ${enemies.length}`);
  check("intent labels", intents.every((i) => typeof i.label === "string" && i.label.length > 0));
  check("attack intents have damage", intents.filter((i) => i.action === "attack").every((i) => i.damage > 0 && i.targetName));

  // Defend: losing a wagon in chapter 4 is defeat; wagons never act.
  const defend = createBattle(createCampaign("caravan", 7), 3, 7);
  const wagons = defend.units.filter((u) => u.classId === "wagon");
  check("two wagons fielded", wagons.length === 2);
  check("wagons not in order", wagons.every((w) => !defend.order.includes(w.id)));
  wagons[0].alive = false; wagons[0].hp = 0;
  check("wagon down is defeat", checkBattleEnd(defend) === "defeat");

  // Roster shape: six heroes, bosses in ch3/ch5.
  check("six heroes", battle.units.filter((u) => u.rosterIndex !== undefined).length === 6);
  const ch3 = createBattle(createCampaign("caravan", 7), 2, 7);
  check("warlord present ch3", ch3.units.some((u) => u.classId === "warlord"));
  const ch5 = createBattle(createCampaign("caravan", 7), 4, 7);
  check("glass king present ch5", ch5.units.some((u) => u.classId === "glassking"));
  check("glass archers + burrowers exist",
    [...ch3.units, ...ch5.units].some((u) => u.classId === "glassarcher") &&
    [...ch3.units, ...ch5.units].some((u) => u.classId === "burrower"));
}

console.log(`\n${checks} checks, ${failures} failures`);
if (failures > 0) process.exit(1);
console.log("SELFTEST PASS");
