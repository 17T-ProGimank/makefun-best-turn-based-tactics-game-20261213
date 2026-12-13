// combat.js — damage forecasts, attack/ability resolution, healing.
// The forecast panel and the resolver share forecastAttack(), so the
// numbers the player sees are exactly the numbers that resolve.

import { ABILITIES, terrainAt } from "./data.js";
import { addStatus, classOf, gainXp, hasStatus, killUnit, logEvent, manhattan } from "./state.js";
import { canAttackFrom } from "./pathfinding.js";

export function shieldReduction(unit) {
  const s = unit.statuses.find((st) => st.kind === "shield");
  return s ? s.amount : 0;
}

export function terrainDefense(battle, unit) {
  if (classOf(unit).flying) return 0;
  const terrain = terrainAt(battle.chapter, unit.x, unit.y);
  return terrain ? terrain.def : 0;
}

export function terrainAvoid(battle, unit) {
  if (classOf(unit).flying) return 0;
  const terrain = terrainAt(battle.chapter, unit.x, unit.y);
  return terrain ? terrain.avoid : 0;
}

// Warden aura: allies beside a living Warden take 2 less damage.
export function auraDefense(battle, unit) {
  if (unit.classId === "warden") return 0;
  const warden = battle.units.find(
    (u) => u.alive && u.team === unit.team && u.classId === "warden" && manhattan(u.x, u.y, unit.x, unit.y) === 1
  );
  return warden ? 2 : 0;
}

// One strike's numbers. abilityId may modify damage/hit or ignore cover.
export function strikeNumbers(battle, attacker, defender, abilityId) {
  const cls = classOf(attacker);
  let power = attacker.atk;
  let hit = cls.hit;
  let ignoreTerrain = false;
  if (abilityId === "pierce") { power += 4; ignoreTerrain = true; }
  if (abilityId === "dive") { power += 5; hit += 15; }
  if (abilityId === "slam") { power += 6; hit -= 5; }
  if (abilityId === "volley") { power = Math.ceil(power * 0.85); }
  const cover = ignoreTerrain ? 0 : terrainDefense(battle, defender);
  const reduction = defender.def + cover + auraDefense(battle, defender) + shieldReduction(defender);
  const damage = Math.max(1, power - reduction);
  const hitChance = Math.max(35, Math.min(100, hit - terrainAvoid(battle, defender) - Math.max(0, defender.spd - attacker.spd)));
  return { damage, hitChance, critChance: cls.crit, critDamage: Math.ceil(damage * 1.6) };
}

// Full forecast: the strike, whether the defender can counter from where
// they stand, and the counter's numbers. Shown verbatim in the HUD.
export function forecastAttack(battle, attacker, defender, abilityId) {
  const strike = strikeNumbers(battle, attacker, defender, abilityId || null);
  const canCounter = abilityId !== "dive" && defender.alive &&
    canAttackFrom(battle, defender, defender.x, defender.y, attacker);
  const counter = canCounter ? strikeNumbers(battle, defender, attacker, null) : null;
  return {
    attacker, defender, abilityId: abilityId || null,
    damage: strike.damage, hitChance: strike.hitChance,
    critChance: strike.critChance, critDamage: strike.critDamage,
    kills: strike.damage >= defender.hp,
    counter,
    defenderTerrain: terrainAt(battle.chapter, defender.x, defender.y),
    attackerTerrain: terrainAt(battle.chapter, attacker.x, attacker.y),
  };
}

function applyStrike(battle, attacker, defender, abilityId, events) {
  const nums = strikeNumbers(battle, attacker, defender, abilityId);
  const roll = battle.rng.next() * 100;
  if (roll >= nums.hitChance) {
    const text = `${attacker.name} attacks ${defender.name} — MISS (needed ${nums.hitChance}%).`;
    logEvent(battle, text);
    events.push({ type: "miss", unit: defender, from: attacker, text });
    return 0;
  }
  const crit = battle.rng.chance(nums.critChance);
  const damage = Math.min(defender.hp, crit ? nums.critDamage : nums.damage);
  defender.hp -= damage;
  if (attacker.team === "player") battle.stats.damageDealt += damage;
  if (defender.team === "player") battle.stats.damageTaken += damage;
  const text = `${attacker.name} hits ${defender.name} for ${damage}${crit ? " CRIT!" : ""}.`;
  logEvent(battle, text);
  events.push({ type: crit ? "crit" : "hit", unit: defender, from: attacker, amount: damage, text });
  if (attacker.team === "player" && defender.team === "enemy") gainXp(battle, attacker, 8);
  checkBossEnrage(battle, defender, events);
  if (defender.hp <= 0) killUnit(battle, defender, attacker, events);
  return damage;
}

export function checkBossEnrage(battle, unit, events) {
  if (classOf(unit).boss && unit.alive && !unit.enraged && unit.hp <= unit.maxHp / 2) {
    unit.enraged = true;
    unit.atk += 3;
    unit.spd += 2;
    const text = `${unit.name} ENRAGES below half HP: +3 ATK, +2 SPD!`;
    logEvent(battle, text);
    if (events) events.push({ type: "enrage", unit, text });
  }
}

// Resolve a basic attack or an attack ability, then the counterattack.
// Returns animation/log events. Caller handles cooldowns and turn advance.
export function resolveAttack(battle, attacker, defender, abilityId) {
  const events = [];
  const dealt = applyStrike(battle, attacker, defender, abilityId || null, events);

  if (abilityId === "volley") {
    const splash = battle.units.filter(
      (u) => u.alive && u.team === defender.team && u.id !== defender.id && manhattan(u.x, u.y, defender.x, defender.y) === 1
    );
    for (const extra of splash) {
      const dmg = Math.max(1, Math.ceil(strikeNumbers(battle, attacker, extra, "volley").damage * 0.6));
      const applied = Math.min(extra.hp, dmg);
      extra.hp -= applied;
      const text = `Volley splashes ${extra.name} for ${applied}.`;
      logEvent(battle, text);
      events.push({ type: "hit", unit: extra, from: attacker, amount: applied, text });
      checkBossEnrage(battle, extra, events);
      if (extra.hp <= 0) killUnit(battle, extra, attacker, events);
    }
  }
  if (defender.alive && dealt > 0) {
    if (abilityId === "flask") {
      addStatus(defender, "poison", 3, 3);
      logEvent(battle, `${defender.name} is poisoned (3 dmg/turn, 3 turns).`);
      events.push({ type: "status", unit: defender, kind: "poison", text: "Poisoned!" });
    }
    if (abilityId === "ember") {
      addStatus(defender, "burn", 2, 2);
      logEvent(battle, `${defender.name} is burning (2 dmg/turn, 2 turns).`);
      events.push({ type: "status", unit: defender, kind: "burn", text: "Burning!" });
    }
    if (abilityId === "slam") {
      addStatus(defender, "stun", 1, 0);
      logEvent(battle, `${defender.name} is stunned and will lose its next turn.`);
      events.push({ type: "status", unit: defender, kind: "stun", text: "Stunned!" });
    }
  }

  // Counterattack if the defender survived and can reach the attacker.
  if (defender.alive && attacker.alive && abilityId !== "dive" &&
      canAttackFrom(battle, defender, defender.x, defender.y, attacker)) {
    const counterEvents = [];
    applyStrike(battle, defender, attacker, null, counterEvents);
    for (const e of counterEvents) { e.counter = true; events.push(e); }
  }
  return events;
}

export function resolveHeal(battle, healer, target) {
  const amount = Math.min(12, target.maxHp - target.hp);
  target.hp += amount;
  if (healer.team === "player") {
    battle.stats.heals += amount;
    gainXp(battle, healer, 10);
  }
  const text = `${healer.name} mends ${target.name} for ${amount} HP.`;
  logEvent(battle, text);
  return [{ type: "heal", unit: target, from: healer, amount, text }];
}

export function resolveBulwark(battle, warden) {
  const events = [];
  const shielded = battle.units.filter(
    (u) => u.alive && u.team === warden.team && manhattan(u.x, u.y, warden.x, warden.y) <= 1
  );
  for (const u of shielded) {
    addStatus(u, "shield", 2, 4);
    events.push({ type: "buff", unit: u, text: `${u.name} shielded (-4 dmg, 2 turns).` });
  }
  logEvent(battle, `${warden.name} raises Bulwark over ${shielded.length} unit(s).`);
  if (warden.team === "player") gainXp(battle, warden, 8);
  return events;
}

export function abilityReady(unit, abilityId) {
  return (unit.cooldowns[abilityId] || 0) <= 0;
}

export function startCooldown(unit, abilityId) {
  unit.cooldowns[abilityId] = ABILITIES[abilityId].cooldown;
}

export function isStunned(unit) {
  return unit.stunnedThisTurn === true || hasStatus(unit, "stun");
}
