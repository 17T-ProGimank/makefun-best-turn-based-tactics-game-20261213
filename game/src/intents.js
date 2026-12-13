// intents.js — telegraphed enemy intent: run the real enemy planner for
// every raider who has not acted yet and publish what it would do, so the
// board can badge each foe with its target before it moves. Toggle with I.

import { planActivation } from "./ai.js";
import { forecastAttack } from "./combat.js";
import { classOf, unitById } from "./state.js";

// One intent per living, unacted enemy: {unitId, action, targetId,
// targetName, moveTo, abilityId, damage, hitChance, lethal, label}.
export function computeIntents(battle) {
  const intents = [];
  for (const unit of battle.units) {
    if (!unit.alive || unit.team !== "enemy" || unit.acted || classOf(unit).passive) continue;
    const plan = planActivation(battle, unit);
    const intent = {
      unitId: unit.id,
      action: plan.action,
      targetId: plan.targetId,
      moveTo: plan.moveTo,
      abilityId: plan.abilityId,
      damage: 0,
      hitChance: 0,
      lethal: false,
      label: "→",
    };
    if (plan.action === "attack" && plan.targetId) {
      const target = unitById(battle, plan.targetId);
      if (target) {
        const ghost = { ...unit, x: plan.moveTo.x, y: plan.moveTo.y };
        const fc = forecastAttack(battle, ghost, target, plan.abilityId);
        intent.targetName = target.name;
        intent.damage = fc.damage;
        intent.hitChance = fc.hitChance;
        intent.lethal = fc.kills;
        intent.label = `>${target.name[0]} ${fc.damage}`;
      }
    } else if (plan.action === "heal") {
      intent.label = "✚";
    } else if (plan.moveTo.x !== unit.x || plan.moveTo.y !== unit.y) {
      intent.label = "→";
    } else {
      intent.label = "·";
    }
    intents.push(intent);
  }
  return intents;
}

export function intentFor(intents, unitId) {
  return (intents || []).find((i) => i.unitId === unitId) || null;
}

// Short human line for the side panel / battle log, e.g.
// "Glass Archer → Yara for 7 (88%)".
export function describeIntent(battle, intent) {
  const unit = unitById(battle, intent.unitId);
  if (!unit) return "";
  if (intent.action === "attack" && intent.targetName) {
    return `${unit.name} → ${intent.targetName} for ${intent.damage} (${intent.hitChance}%)${intent.lethal ? " LETHAL" : ""}`;
  }
  if (intent.action === "heal") return `${unit.name} will mend an ally`;
  return `${unit.name} is advancing`;
}
