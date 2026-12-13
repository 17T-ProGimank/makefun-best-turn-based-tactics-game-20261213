// combos.js — positioning payoffs: flanking, pincer support and the
// burrower ambush. strikeNumbers() folds these into every forecast, so
// the forecast panel can promise "FLANK +3" and resolution keeps it.

function manhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

// Allies of the attacker standing beside the defender (the attacker itself
// excluded). Two or more beside a foe is a pincer.
export function alliesBesideDefender(battle, attacker, defender) {
  return battle.units.filter(
    (u) => u.alive && u.team === attacker.team && u.id !== attacker.id &&
      u.id !== defender.id && manhattan(u.x, u.y, defender.x, defender.y) === 1
  );
}

// True flank: an ally stands on the exact opposite side of the defender
// from the attacker (melee adjacency, or a ranged shot down a row/column).
export function isFlanking(battle, attacker, defender) {
  const dx = Math.sign(defender.x - attacker.x);
  const dy = Math.sign(defender.y - attacker.y);
  if (dx === 0 && dy === 0) return false;
  if (dx !== 0 && dy !== 0) return false; // diagonal shots cannot flank
  const ox = defender.x + dx, oy = defender.y + dy;
  return battle.units.some(
    (u) => u.alive && u.team === attacker.team && u.id !== attacker.id &&
      u.x === ox && u.y === oy
  );
}

// The full positioning bonus for one strike: flank +3 dmg/+10 hit, each
// extra ally beside the foe +1 dmg (pincer, max +2), and a burrower's
// ambush +3 dmg against a target that has not acted this round.
export function comboBonus(battle, attacker, defender) {
  const flank = isFlanking(battle, attacker, defender);
  const support = Math.min(2, alliesBesideDefender(battle, attacker, defender).length);
  const ambush = attacker.classId === "burrower" && !defender.acted;
  return {
    flank,
    support,
    ambush,
    damage: (flank ? 3 : 0) + support + (ambush ? 3 : 0),
    hit: flank ? 10 : 0,
  };
}

// One-line label for the forecast panel, e.g. "FLANK +3 DMG · +10 HIT".
export function comboLabel(combo) {
  const parts = [];
  if (combo.flank) parts.push("FLANK +3 DMG · +10 HIT");
  if (combo.support > 0) parts.push(`PINCER +${combo.support} DMG`);
  if (combo.ambush) parts.push("AMBUSH +3 DMG");
  return parts.join(" · ");
}
