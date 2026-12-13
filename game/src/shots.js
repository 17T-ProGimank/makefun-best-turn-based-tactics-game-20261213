// shots.js — deterministic screenshot scenes (?shot=cover|roster|boss|victory).
// Each scene builds a real battle through the normal state code, then
// stages units mid-fight so the screenshots show the complete game:
// grid, move + attack ranges, big turn-order portraits, flank forecast,
// telegraphed enemy intent, relics, log and objective.

import { addStatus, logEvent } from "./state.js";
import { computeMoveRange, computeThreatTiles, tilesInRange, pathTo } from "./pathfinding.js";
import { forecastAttack } from "./combat.js";
import { computeIntents } from "./intents.js";
import { draftOffers } from "./relics.js";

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
  ui.intents = computeIntents(battle);
  ui.cursorTile = { x: unit.x, y: unit.y };
  if (pathDest) ui.pathPreview = pathTo(ui.moveRange, pathDest.x, pathDest.y);
  if (forecastTarget) {
    ui.forecastTarget = forecastTarget;
    ui.forecast = forecastAttack(battle, unit, forecastTarget, null);
    ui.hoverTile = { x: forecastTarget.x, y: forecastTarget.y };
  }
}

// Cover: chapter 2 mid-battle at the oasis fort. Yara flanks the fort
// guard (Halla on the opposite side), teal move + red attack ranges,
// exact forecast with FLANK line, intent badges, relics, log, minimap.
function shotCover(ui, startBattle) {
  ui.campaign.relics = ["critcharm", "swiftboots"];
  ui.campaign.cleared = [0];
  startBattle(1, 7);
  const b = ui.battle;
  b.round = 3;
  place(stageLevel(byName(b, "Sef"), 3, 41), 6, 6, 27);
  const yara = place(stageLevel(byName(b, "Yara"), 3, 34), 8, 5, 23);
  place(stageLevel(byName(b, "Mina"), 2, 18), 5, 7, 24);
  const halla = place(stageLevel(byName(b, "Halla"), 2, 22), 11, 5, 36);
  addStatus(halla, "shield", 2, 4);
  place(stageLevel(byName(b, "Taz"), 3, 29), 7, 3, 25);
  place(stageLevel(byName(b, "Zafira"), 2, 20), 7, 6, 22);
  const guard = place(b.units.find((u) => u.name === "Fort Guard" && u.x === 8), 10, 5, 17);
  const brute = place(b.units.find((u) => u.name === "Gate Brute"), 9, 7, 29);
  addStatus(brute, "poison", 2, 3);
  place(b.units.find((u) => u.name === "Raider" && u.x === 8), 9, 6, 14);
  b.log = [
    "Chapter 2 — Seize the Oasis Fort",
    "Objective: end a hero's turn on the fort, or rout the garrison.",
    "Zafira's Sandstorm blinds the Gate Brute (-20 hit).",
    "Halla raises Bulwark over 3 unit(s). Intent badges show raider plans.",
    "Yara's turn — Halla flanks the Fort Guard: FLANK +3 damage!",
  ];
  ui.showDanger = false;
  ui.showIntents = true;
  stageTurn(ui, yara, guard, { x: 8, y: 4 });
}

function shotRoster(ui) {
  ui.screen = "roster";
  ui.selectedChapter = 2;
  ui.campaign.cleared = [0, 1];
  ui.campaign.relics = ["critcharm", "swiftboots"];
  const levels = [3, 3, 2, 2, 3, 2];
  ui.campaign.heroes.forEach((hero, i) => { hero.level = levels[i]; });
}

// Boss: chapter 5, the Glass King enraged on glass flats, danger zone and
// enemy intent on, Sef flanking with Pierce forecast open.
function shotBoss(ui, startBattle) {
  ui.campaign.relics = ["critcharm", "swiftboots", "bloodsalt"];
  ui.campaign.cleared = [0, 1, 2, 3];
  startBattle(4, 7);
  const b = ui.battle;
  b.round = 4;
  const sef = place(stageLevel(byName(b, "Sef"), 5, 52), 6, 5, 30);
  place(stageLevel(byName(b, "Yara"), 5, 44), 4, 7, 27);
  place(stageLevel(byName(b, "Mina"), 4, 31), 6, 8, 28);
  const halla = place(stageLevel(byName(b, "Halla"), 4, 36), 6, 3, 38);
  addStatus(halla, "shield", 1, 4);
  place(stageLevel(byName(b, "Taz"), 5, 47), 8, 5, 22);
  place(stageLevel(byName(b, "Zafira"), 4, 33), 5, 6, 25);
  const king = place(byName(b, "Qasr, Glass King"), 6, 4, 26);
  king.enraged = true;
  king.atk += 2; king.spd += 2;
  addStatus(king, "poison", 2, 3);
  addStatus(king, "blind", 1, 20);
  place(b.units.find((u) => u.name === "Glass Brute"), 4, 4, 30);
  place(b.units.find((u) => u.name === "Throne Guard" && u.x === 7), 8, 4, 24);
  b.log = [
    "Chapter 5 — Qasr, the Glass King",
    "Taz dives on Qasr for 13 CRIT! No counterattack.",
    "Qasr ENRAGES below 40% HP: +2 ATK, +2 SPD!",
    "Zafira's Sandstorm blinds the Glass King (-20 hit).",
    "Danger zone + intent ON — badges show who each raider hunts.",
    "Sef's turn — Pierce + FLANK through the glass. Shatter him!",
  ];
  ui.showDanger = true;
  ui.showIntents = true;
  stageTurn(ui, sef, king, { x: 5, y: 5 });
  ui.forecast = forecastAttack(b, sef, king, "pierce");
  ui.pendingAbility = "pierce";
}

// Victory: chapter-clear report for six heroes with the relic draft open.
function shotVictory(ui, startBattle) {
  ui.campaign.relics = ["critcharm"];
  ui.campaign.cleared = [0, 1];
  startBattle(1, 7);
  const b = ui.battle;
  b.round = 6;
  b.over = "victory";
  b.stats = { damageDealt: 186, damageTaken: 74, kills: 8, heals: 42 };
  const heroes = b.units.filter((u) => u.team === "player" && u.rosterIndex !== undefined);
  const staging = [
    { hp: 21, level: 3, xpGain: 74, levels: 1 },
    { hp: 24, level: 3, xpGain: 68, levels: 1 },
    { hp: 23, level: 2, xpGain: 44, levels: 0 },
    { hp: 33, level: 2, xpGain: 38, levels: 0 },
    { hp: 0, level: 3, xpGain: 57, levels: 0 },
    { hp: 19, level: 2, xpGain: 61, levels: 1 },
  ];
  heroes.forEach((hero, i) => {
    hero.level = staging[i].level;
    hero.maxHp += (hero.level - 1) * 3;
    hero.hp = staging[i].hp;
    hero.alive = staging[i].hp > 0;
    b.xpGains.push({ unitId: hero.id, name: hero.name, xp: staging[i].xpGain, levels: staging[i].levels });
  });
  logEvent(b, "Sef seizes the caravanserai! The oasis is ours.");
  ui.relicDraft = draftOffers(ui.campaign, 1);
  ui.relicChosen = null;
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
