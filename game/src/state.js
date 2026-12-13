// state.js — battle state construction, initiative order, XP/levels,
// status-effect bookkeeping and win/lose evaluation. Pure logic, no DOM.

import { BOARD_W, BOARD_H, DIFFICULTIES, terrainAt } from "./data.js";
import { CARAVAN_WAGON, HEROES, HERO_CLASSES } from "./heroes.js";
import { ENEMY_CLASSES } from "./enemies.js";
import { CHAPTERS } from "./chapters.js";
import { applyKillRelics, relicBonuses } from "./relics.js";
import { createRng } from "./rng.js";

export const CLASSES = { ...HERO_CLASSES, ...ENEMY_CLASSES, wagon: CARAVAN_WAGON };

let nextUnitId = 1;

export function makeUnit(classId, name, team, x, y, level, bonus) {
  const c = CLASSES[classId];
  const lv = level || 1;
  const b = bonus || {};
  const maxHp = c.hp + (lv - 1) * 3 + (b.hp || 0);
  return {
    id: nextUnitId++,
    classId, name, team, x, y,
    level: lv, xp: 0,
    maxHp, hp: maxHp,
    atk: c.atk + (lv - 1) + (b.atk || 0),
    def: c.def + Math.floor((lv - 1) / 2) + (b.def || 0),
    spd: c.spd + Math.floor((lv - 1) / 2),
    move: c.move + (b.move || 0),
    critBonus: b.crit || 0,
    hitBonus: b.hit || 0,
    rangeBonus: b.range || 0,
    cooldowns: {},
    statuses: [], // {kind: poison|burn|stun|shield|blind, turns, amount}
    alive: true,
    acted: false,
    enraged: false,
  };
}

export function classOf(unit) {
  return CLASSES[unit.classId];
}

export function createCampaign(difficultyId, seed) {
  return {
    difficulty: DIFFICULTIES[difficultyId] || DIFFICULTIES.caravan,
    seed: seed >>> 0,
    chapterIndex: 0,
    heroes: HEROES.map((h) => ({ classId: h.classId, name: h.name, level: 1, xp: 0, fallen: false })),
    cleared: [],
    relics: [],
  };
}

// Build one chapter battle. Hero levels/XP come from the campaign roster,
// relic bonuses are baked into hero stats, a hero who fell last chapter
// returns at half HP (permadeath-lite), and chapter 4 fields its wagons.
export function createBattle(campaign, chapterIndex, seed) {
  const chapter = CHAPTERS[chapterIndex];
  const diff = campaign.difficulty;
  const bonuses = relicBonuses(campaign);
  const units = [];
  chapter.heroes.forEach(([x, y], i) => {
    const roster = campaign.heroes[i];
    const u = makeUnit(roster.classId, roster.name, "player", x, y, roster.level, bonuses);
    u.xp = roster.xp;
    u.rosterIndex = i;
    if (roster.fallen) u.hp = Math.ceil(u.maxHp / 2);
    units.push(u);
  });
  for (const [x, y] of chapter.wagons || []) {
    units.push(makeUnit("wagon", "Salt Wagon", "player", x, y, 1));
  }
  for (const e of chapter.enemies) {
    const lv = 1 + chapterIndex + (CLASSES[e.classId].boss ? 1 : 0);
    const u = makeUnit(e.classId, e.name, "enemy", e.x, e.y, lv, { hp: diff.enemyHp, atk: diff.enemyAtk });
    units.push(u);
  }
  const battle = {
    campaign, chapter, chapterIndex,
    units,
    rng: createRng(seed),
    round: 1,
    order: [],
    orderIndex: 0,
    log: [],
    over: null, // "victory" | "defeat"
    stats: { damageDealt: 0, damageTaken: 0, kills: 0, heals: 0 },
    xpGains: [],
  };
  beginRound(battle);
  logEvent(battle, chapter.title);
  logEvent(battle, "Objective: " + chapter.objective);
  return battle;
}

// Initiative: every living, non-passive unit acts once per round, fastest
// first. Ties break player-first, then by id, so the order is deterministic.
export function computeOrder(battle) {
  return battle.units
    .filter((u) => u.alive && !classOf(u).passive)
    .sort((a, b) => b.spd - a.spd || (a.team === b.team ? a.id - b.id : a.team === "player" ? -1 : 1))
    .map((u) => u.id);
}

export function beginRound(battle) {
  battle.order = computeOrder(battle);
  battle.orderIndex = 0;
  for (const u of battle.units) u.acted = false;
}

export function unitById(battle, id) {
  return battle.units.find((u) => u.id === id) || null;
}

export function currentUnit(battle) {
  while (battle.orderIndex < battle.order.length) {
    const u = unitById(battle, battle.order[battle.orderIndex]);
    if (u && u.alive) return u;
    battle.orderIndex++;
  }
  return null;
}

export function unitAt(battle, x, y) {
  return battle.units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

export function livingTeam(battle, team) {
  return battle.units.filter((u) => u.alive && u.team === team);
}

export function logEvent(battle, text) {
  battle.log.push(text);
  if (battle.log.length > 60) battle.log.shift();
}

export function hasStatus(unit, kind) {
  return unit.statuses.some((s) => s.kind === kind);
}

export function addStatus(unit, kind, turns, amount) {
  const old = unit.statuses.find((s) => s.kind === kind);
  if (old) {
    old.turns = Math.max(old.turns, turns);
    old.amount = Math.max(old.amount || 0, amount || 0);
  } else {
    unit.statuses.push({ kind, turns, amount: amount || 0 });
  }
}

// Start-of-activation upkeep: poison/burn damage, fort healing, cooldowns.
// Returns event strings for the battle log and floating text.
export function tickActivationStart(battle, unit) {
  const events = [];
  for (const s of unit.statuses) {
    if (s.kind === "poison" || s.kind === "burn") {
      const dmg = Math.min(unit.hp, s.amount);
      unit.hp -= dmg;
      events.push({ type: "status", unit, amount: dmg, kind: s.kind, text: `${unit.name} takes ${dmg} ${s.kind} damage.` });
    }
  }
  // Stun is consumed here and reported via stunnedThisTurn, so the caller
  // can skip this activation exactly once.
  unit.stunnedThisTurn = hasStatus(unit, "stun");
  unit.statuses = unit.statuses.filter((s) => s.kind !== "stun" && --s.turns > 0);
  for (const k of Object.keys(unit.cooldowns)) {
    if (unit.cooldowns[k] > 0) unit.cooldowns[k]--;
  }
  const terrain = terrainAt(battle.chapter, unit.x, unit.y);
  if (unit.hp > 0 && terrain && terrain.heal && unit.hp < unit.maxHp) {
    const healed = Math.min(terrain.heal, unit.maxHp - unit.hp);
    unit.hp += healed;
    events.push({ type: "heal", unit, amount: healed, text: `${unit.name} rests on the ${terrain.name}: +${healed} HP.` });
  }
  if (unit.hp <= 0) killUnit(battle, unit, null, events);
  return events;
}

export function killUnit(battle, unit, killer, events) {
  unit.hp = 0;
  unit.alive = false;
  unit.statuses = [];
  const text = unit.classId === "wagon"
    ? "A salt wagon is smashed open! The caravan is ruined."
    : unit.team === "player"
      ? `${unit.name} has fallen! (returns next chapter at half HP)`
      : `${unit.name} is defeated!`;
  logEvent(battle, text);
  if (events) events.push({ type: "death", unit, text });
  if (killer && killer.team === "player" && unit.team === "enemy") {
    battle.stats.kills++;
    gainXp(battle, killer, CLASSES[unit.classId].boss ? 60 : 26);
    applyKillRelics(battle, killer, events);
  }
  checkBattleEnd(battle);
}

export function xpForLevel(level) {
  return 40 + level * 20;
}

export function gainXp(battle, unit, amount) {
  if (unit.team !== "player" || classOf(unit).passive) return;
  unit.xp += amount;
  let gained = battle.xpGains.find((g) => g.unitId === unit.id);
  if (!gained) {
    gained = { unitId: unit.id, name: unit.name, xp: 0, levels: 0 };
    battle.xpGains.push(gained);
  }
  gained.xp += amount;
  while (unit.xp >= xpForLevel(unit.level)) {
    unit.xp -= xpForLevel(unit.level);
    unit.level++;
    unit.maxHp += 3;
    unit.hp = Math.min(unit.maxHp, unit.hp + 3);
    unit.atk += 1;
    if (unit.level % 2 === 0) { unit.def += 1; unit.spd += 1; }
    gained.levels++;
    logEvent(battle, `${unit.name} reached level ${unit.level}! +3 HP, +1 ATK.`);
  }
}

export function checkBattleEnd(battle) {
  if (battle.over) return battle.over;
  const heroes = livingTeam(battle, "player").filter((u) => !classOf(u).passive);
  const foes = livingTeam(battle, "enemy");
  const wagonDown = battle.units.some((u) => u.classId === "wagon" && !u.alive);
  if (heroes.length === 0) battle.over = "defeat";
  else if (battle.chapter.kind === "defend" && wagonDown) battle.over = "defeat";
  else if (battle.chapter.kind === "boss") {
    if (!foes.some((u) => CLASSES[u.classId].boss)) battle.over = "victory";
  } else if (foes.length === 0) battle.over = "victory";
  if (battle.over === "victory") logEvent(battle, "Victory! The caravan rolls on.");
  if (battle.over === "defeat") logEvent(battle, "The caravan guard has fallen...");
  return battle.over;
}

// Seize objective: a hero ending their activation on a fort tile wins ch2.
export function checkSeize(battle, unit) {
  if (battle.over || battle.chapter.kind !== "seize" || unit.team !== "player") return false;
  const terrain = terrainAt(battle.chapter, unit.x, unit.y);
  if (terrain && terrain.key === "fort") {
    battle.over = "victory";
    logEvent(battle, `${unit.name} seizes the caravanserai! The oasis is ours.`);
    return true;
  }
  return false;
}

// Advance to the next activation; rolls into a new round when exhausted.
export function advanceTurn(battle) {
  const cur = currentUnit(battle);
  if (cur) cur.acted = true;
  battle.orderIndex++;
  if (!currentUnit(battle) && !battle.over) {
    battle.round++;
    beginRound(battle);
    logEvent(battle, `— Round ${battle.round} —`);
  }
  return currentUnit(battle);
}

// Persist hero progress back into the campaign roster after a chapter.
export function commitChapterResults(battle) {
  for (const u of battle.units) {
    if (u.team !== "player" || u.rosterIndex === undefined) continue;
    const roster = battle.campaign.heroes[u.rosterIndex];
    roster.level = u.level;
    roster.xp = u.xp;
    roster.fallen = !u.alive;
  }
  if (battle.over === "victory" && !battle.campaign.cleared.includes(battle.chapterIndex)) {
    battle.campaign.cleared.push(battle.chapterIndex);
  }
}

export function inBoard(x, y) {
  return x >= 0 && y >= 0 && x < BOARD_W && y < BOARD_H;
}

export function manhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}
