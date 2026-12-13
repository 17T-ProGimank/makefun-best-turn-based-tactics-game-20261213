// shots.js — deterministic screenshot scenes (?shot=cover|roster|boss|victory).
// Each scene builds a real battle through the normal state code, then
// stages units mid-fight so the screenshots show the complete game:
// grid, move + attack ranges, turn order, forecast, log and objective.

import { addStatus, logEvent } from "./state.js";
import { computeMoveRange, computeThreatTiles, tilesInRange, pathTo } from "./pathfinding.js";
import { forecastAttack } from "./combat.js";

function place(unit, x, y, hp) {
  unit.x = x;
  unit.y = y;
  if (hp !== undefined) unit.hp = Math.min(unit.maxHp, hp);
  return unit;
}

function byName(battle, name) {
  return battle.units.find((u) => u.name === name);
}

// Apply campaign level-ups to a staged hero so HP/ATK match the level badge.
function stageLevel(unit, level, xp) {
  const gained = level - unit.level;
  unit.level = level;
  unit.xp = xp;
  unit.maxHp += gained * 3;
  unit.atk += gained;
  unit.def += Math.floor(gained / 2);
  unit.spd += Math.floor(gained / 2);
  return unit;
}

function stageTurn(ui, unit, forecastTarget, pathDest) {
  const battle = ui.battle;
  // Put the staged unit at the front of the initiative order.
  battle.order = [unit.id, ...battle.order.filter((id) => id !== unit.id)];
  battle.orderIndex = 0;
  ui.currentId = unit.id;
  ui.selectedId = unit.id;
  ui.displayUnit = unit;
  ui.currentUnit = unit;
  ui.phase = "move";
  ui.moveRange = computeMoveRange(battle, unit);
  ui.attackTiles = tilesInRange(battle, unit, unit.x, unit.y);
  ui.threatTiles = computeThreatTiles(battle, "enemy");
  ui.cursorTile = { x: unit.x, y: unit.y };
  if (pathDest) ui.pathPreview = pathTo(ui.moveRange, pathDest.x, pathDest.y);
  if (forecastTarget) {
    ui.forecastTarget = forecastTarget;
    ui.forecast = forecastAttack(battle, unit, forecastTarget, null);
    ui.hoverTile = { x: forecastTarget.x, y: forecastTarget.y };
  }
}

// Cover: chapter 2 mid-battle at the oasis fort. Yara the Archer is acting,
// teal move range + red attack range both painted, forecast vs the fort
// guard open, turn order, log, minimap and objective all on screen.
function shotCover(ui, startBattle) {
  startBattle(1, 7);
  const b = ui.battle;
  b.round = 3;
  place(stageLevel(byName(b, "Sef"), 3, 41), 6, 6, 27);
  const yara = place(stageLevel(byName(b, "Yara"), 3, 34), 8, 6, 23);
  place(stageLevel(byName(b, "Mina"), 2, 18), 5, 7, 24);
  const halla = place(stageLevel(byName(b, "Halla"), 2, 22), 7, 5, 36);
  addStatus(halla, "shield", 2, 4);
  place(stageLevel(byName(b, "Taz"), 3, 29), 7, 3, 25);
  const guard = place(b.units.find((u) => u.name === "Fort Guard" && u.x === 8), 10, 5, 17);
  place(b.units.find((u) => u.name === "Gate Brute"), 9, 7, 29);
  addStatus(b.units.find((u) => u.name === "Gate Brute"), "poison", 2, 3);
  const raider = b.units.find((u) => u.name === "Raider" && u.x === 5);
  place(raider, 9, 6, 14);
  b.log = [
    "Chapter 2 — Seize the Oasis Fort",
    "Objective: end a hero's turn on the fort, or rout the garrison.",
    "Sef hits Raider for 9. Raider counters for 4.",
    "Mina mends Halla for 12 HP.",
    "Halla raises Bulwark over 3 unit(s).",
    "Yara's turn — Volley ready. Fort Guard is in bow range!",
  ];
  ui.showDanger = false;
  stageTurn(ui, yara, guard, { x: 9, y: 5 });
}

function shotRoster(ui) {
  ui.screen = "roster";
  ui.selectedChapter = 1;
  ui.campaign.cleared = [0];
  ui.campaign.heroes[0].level = 3;
  ui.campaign.heroes[1].level = 3;
  ui.campaign.heroes[2].level = 2;
  ui.campaign.heroes[3].level = 2;
  ui.campaign.heroes[4].level = 3;
}

// Boss: chapter 3 in the sun ruins, Qasr enraged, danger zone painted,
// Sef the Lancer about to Pierce with the forecast open.
function shotBoss(ui, startBattle) {
  startBattle(2, 7);
  const b = ui.battle;
  b.round = 4;
  const sef = place(stageLevel(byName(b, "Sef"), 4, 52), 5, 5, 26);
  place(stageLevel(byName(b, "Yara"), 4, 44), 4, 7, 24);
  place(stageLevel(byName(b, "Mina"), 3, 31), 6, 8, 25);
  const halla = place(stageLevel(byName(b, "Halla"), 3, 36), 6, 6, 34);
  addStatus(halla, "shield", 1, 4);
  place(stageLevel(byName(b, "Taz"), 4, 47), 8, 5, 19);
  const qasr = place(byName(b, "Qasr"), 6, 4, 24);
  qasr.enraged = true;
  qasr.atk += 3; qasr.spd += 2;
  addStatus(qasr, "poison", 2, 3);
  place(b.units.find((u) => u.name === "Honor Brute" && u.x === 5), 4, 4, 26);
  place(b.units.find((u) => u.name === "Honor Guard"), 8, 4, 20);
  b.log = [
    "Chapter 3 — Qasr, the Salt-Taker",
    "Taz dives on Qasr for 13 CRIT! No counterattack.",
    "Qasr ENRAGES below half HP: +3 ATK, +2 SPD!",
    "Mina's Venom Flask poisons Qasr (3 dmg/turn).",
    "Danger zone ON — purple tiles are where raiders can strike.",
    "Sef's turn — Pierce ignores the ruins' cover. Finish him!",
  ];
  ui.showDanger = true;
  stageTurn(ui, sef, qasr, { x: 5, y: 4 });
  ui.forecast = forecastAttack(b, sef, qasr, "pierce");
  ui.pendingAbility = "pierce";
}

// Victory: chapter-clear report with XP gains and two level-ups.
function shotVictory(ui, startBattle) {
  startBattle(1, 7);
  const b = ui.battle;
  b.round = 6;
  b.over = "victory";
  b.stats = { damageDealt: 148, damageTaken: 61, kills: 6, heals: 36 };
  const heroes = b.units.filter((u) => u.team === "player");
  const staging = [
    { hp: 18, level: 3, xpGain: 74, levels: 1 },
    { hp: 21, level: 3, xpGain: 68, levels: 1 },
    { hp: 23, level: 2, xpGain: 44, levels: 0 },
    { hp: 29, level: 2, xpGain: 38, levels: 0 },
    { hp: 0, level: 3, xpGain: 57, levels: 0 },
  ];
  heroes.forEach((hero, i) => {
    hero.level = staging[i].level;
    hero.maxHp += (hero.level - 1) * 3;
    hero.hp = staging[i].hp;
    hero.alive = staging[i].hp > 0;
    b.xpGains.push({ unitId: hero.id, name: hero.name, xp: staging[i].xpGain, levels: staging[i].levels });
  });
  logEvent(b, "Sef seizes the caravanserai! The oasis is ours.");
  ui.screen = "end";
}

export function applyShot(ui, name, startBattle) {
  ui.shotMode = true;
  if (name === "cover") shotCover(ui, startBattle);
  else if (name === "roster") shotRoster(ui);
  else if (name === "boss") shotBoss(ui, startBattle);
  else if (name === "victory") shotVictory(ui, startBattle);
  else return false;
  return true;
}
