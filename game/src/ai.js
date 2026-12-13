// ai.js — enemy decision-making: enumerate every reachable tile and
// target, score by expected damage (flank/pincer included via the shared
// forecast), kills, wagon-hunting, healing and terrain safety, then take
// the best plan. Also drives AI-vs-AI selftest battles and intents.js.

import { terrainAt } from "./data.js";
import { computeMoveRange, canAttackFrom } from "./pathfinding.js";
import {
  abilityReady, forecastAttack, resolveAttack, resolveBulwark,
  resolveDunewall, resolveHeal, startCooldown,
} from "./combat.js";
import { checkSeize, classOf, livingTeam, logEvent, manhattan } from "./state.js";

// Expected value of attacking `target` from tile (x,y), including the
// counterattack risk and bonuses for kills, healers, bosses and wagons.
export function scoreAttack(battle, unit, x, y, target, abilityId) {
  const ghost = { ...unit, x, y };
  const fc = forecastAttack(battle, ghost, target, abilityId);
  const expected = (fc.damage * fc.hitChance) / 100 +
    ((fc.critDamage - fc.damage) * fc.critChance * fc.hitChance) / 10000;
  let score = expected * 2;
  if (fc.damage >= target.hp) score += 40 + target.level * 4; // secure the kill
  if (target.classId === "alchemist") score += 9; // kill the healer first
  if (target.classId === "sandcaller") score += 6; // blind/storms hurt
  if (classOf(target).boss) score += 16; // focus the boss: ending him ends it
  if (target.classId === "wagon") score += 16; // chapter 4: smash the salt
  if (target.hp <= target.maxHp * 0.35) score += 6; // finish the wounded
  if (fc.combo.flank) score += 5; // positioning is worth taking
  if (fc.counter) score -= (fc.counter.damage * fc.counter.hitChance) / 100;
  if (abilityId === "flask" || abilityId === "ember") score += 7; // damage over time
  if (abilityId === "sandstorm" || abilityId === "shardstorm") score += 8; // splash + blind
  if (abilityId === "slam") score += 10; // stun is strong
  return score;
}

function tileSafety(battle, unit, x, y) {
  const terrain = terrainAt(battle.chapter, x, y);
  let score = terrain ? terrain.def * 1.6 + terrain.avoid * 0.08 : 0;
  if (terrain && terrain.heal && unit.hp < unit.maxHp) score += 4;
  // Prefer standing near allies (aura, focus, pincer) over wandering off.
  for (const ally of battle.units) {
    if (ally.alive && ally.team === unit.team && ally.id !== unit.id && manhattan(ally.x, ally.y, x, y) === 1) score += 1.2;
  }
  return score;
}

// Choose the best full activation: {moveTo, action, targetId, abilityId}.
// action is "attack" | "heal" | "bulwark" | "dunewall" | "wait".
export function planActivation(battle, unit) {
  const foes = livingTeam(battle, unit.team === "player" ? "enemy" : "player");
  const allies = livingTeam(battle, unit.team);
  const reach = computeMoveRange(battle, unit);
  let best = { moveTo: { x: unit.x, y: unit.y }, action: "wait", targetId: null, abilityId: null, score: -Infinity };

  for (const tile of reach.values()) {
    const safety = tileSafety(battle, unit, tile.x, tile.y);
    // Approach pressure: reward closing distance to the nearest foe so
    // battles always converge instead of stalling at range.
    const nearest = Math.min(...foes.map((f) => manhattan(tile.x, tile.y, f.x, f.y)), 99);
    const approach = -nearest * 1.1;
    const waitScore = safety + approach;
    if (waitScore > best.score) {
      best = { moveTo: { x: tile.x, y: tile.y }, action: "wait", targetId: null, abilityId: null, score: waitScore };
    }
    for (const foe of foes) {
      if (!canAttackFrom(battle, unit, tile.x, tile.y, foe)) continue;
      const basic = scoreAttack(battle, unit, tile.x, tile.y, foe, null) + safety * 0.5;
      if (basic > best.score) {
        best = { moveTo: { x: tile.x, y: tile.y }, action: "attack", targetId: foe.id, abilityId: null, score: basic };
      }
      for (const abilityId of classOf(unit).abilities) {
        if (!abilityReady(unit, abilityId)) continue;
        if (abilityId === "mend" || abilityId === "bulwark" || abilityId === "dunewall") continue;
        const scored = scoreAttack(battle, unit, tile.x, tile.y, foe, abilityId) + safety * 0.5 + 3;
        if (scored > best.score) {
          best = { moveTo: { x: tile.x, y: tile.y }, action: "attack", targetId: foe.id, abilityId, score: scored };
        }
      }
    }
    // Healing: a wounded ally (or self, or a wagon) within 3 tiles.
    if (classOf(unit).abilities.includes("mend") && abilityReady(unit, "mend")) {
      for (const ally of allies) {
        if (ally.hp >= ally.maxHp - 4) continue;
        if (manhattan(tile.x, tile.y, ally.x, ally.y) > 3) continue;
        const healed = Math.min(12, ally.maxHp - ally.hp);
        const score = healed * 2.2 + safety * 0.5 + (ally.hp < ally.maxHp * 0.4 ? 12 : 0);
        if (score > best.score) {
          best = { moveTo: { x: tile.x, y: tile.y }, action: "heal", targetId: ally.id, abilityId: "mend", score };
        }
      }
    }
    for (const buffId of ["bulwark", "dunewall"]) {
      if (!classOf(unit).abilities.includes(buffId) || !abilityReady(unit, buffId)) continue;
      const covered = allies.filter((a) => manhattan(tile.x, tile.y, a.x, a.y) <= 1).length;
      const score = covered * 7 + safety;
      if (covered >= 2 && score > best.score) {
        best = { moveTo: { x: tile.x, y: tile.y }, action: buffId, targetId: null, abilityId: buffId, score };
      }
    }
  }
  return best;
}

// Execute a plan immediately (no animation). Returns combat events.
export function executePlan(battle, unit, plan) {
  const events = [];
  if (plan.moveTo.x !== unit.x || plan.moveTo.y !== unit.y) {
    logEvent(battle, `${unit.name} moves to (${plan.moveTo.x + 1},${plan.moveTo.y + 1}).`);
    unit.x = plan.moveTo.x;
    unit.y = plan.moveTo.y;
  }
  const target = plan.targetId ? battle.units.find((u) => u.id === plan.targetId) : null;
  if (plan.action === "attack" && target && target.alive) {
    if (plan.abilityId) startCooldown(unit, plan.abilityId);
    events.push(...resolveAttack(battle, unit, target, plan.abilityId));
  } else if (plan.action === "heal" && target && target.alive) {
    startCooldown(unit, "mend");
    events.push(...resolveHeal(battle, unit, target));
  } else if (plan.action === "bulwark") {
    startCooldown(unit, "bulwark");
    events.push(...resolveBulwark(battle, unit));
  } else if (plan.action === "dunewall") {
    startCooldown(unit, "dunewall");
    events.push(...resolveDunewall(battle, unit));
  } else {
    logEvent(battle, `${unit.name} waits.`);
  }
  if (unit.alive) checkSeize(battle, unit);
  return events;
}

export function aiTakeTurn(battle, unit) {
  return executePlan(battle, unit, planActivation(battle, unit));
}
