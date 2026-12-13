// main.js — game controller: screens, turn flow, player interaction
// state machine, enemy activation, relic drafting, telegraphed-intent
// refresh, animation timing and the render loop.

import { ABILITIES, DIFFICULTIES } from "./data.js";
import { CHAPTERS } from "./chapters.js";
import {
  advanceTurn, checkSeize, commitChapterResults, createBattle,
  createCampaign, currentUnit, livingTeam, logEvent,
  manhattan, tickActivationStart, unitAt,
} from "./state.js";
import { canAttackFrom, computeMoveRange, computeThreatTiles, pathTo, tileKey, tilesInRange } from "./pathfinding.js";
import {
  abilityReady, forecastAttack, isStunned, resolveAttack, resolveBulwark,
  resolveDunewall, resolveHeal, startCooldown,
} from "./combat.js";
import { executePlan, planActivation } from "./ai.js";
import { computeIntents } from "./intents.js";
import { draftOffers } from "./relics.js";
import { LAYOUT, drawBoard, drawFloaters } from "./render.js";
import {
  drawBanner, drawBottomStrip, drawEndScreen, drawHelpOverlay,
  drawPauseOverlay, drawRosterScreen, drawSidePanel, drawTitleScreen, drawTopBar,
} from "./hud.js";
import { attachInput } from "./input.js";
import { applyShot } from "./shots.js";
import { sfx, toggleMute } from "./audio.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const ui = {
  screen: "title",
  campaign: createCampaign("caravan", Date.now() % 100000),
  selectedChapter: 0,
  battle: null,
  phase: "move",
  currentId: -1, selectedId: -1, currentUnit: null, displayUnit: null,
  moveRange: null, attackTiles: null, healTiles: null, threatTiles: null,
  showDanger: false, showIntents: true, intents: [],
  hoverTile: null, cursorTile: { x: 0, y: 0 }, pathPreview: null,
  forecast: null, forecastTarget: null, pendingAbility: null,
  canUndo: false, undoPos: null, hasMoved: false,
  relicDraft: [], relicChosen: null,
  buttons: [], mouse: { x: 0, y: 0 },
  floaters: [], lunges: new Map(), deaths: new Map(), anim: null,
  banner: null, help: false, paused: false, busy: false, shotMode: false,
};

function banner(title, sub) {
  ui.banner = { title, sub, until: performance.now() + 1500 };
}

function addFloaters(events) {
  const now = performance.now();
  for (const e of events) {
    if (!e.unit) continue;
    let text = null, color = "#ffffff", big = false;
    if (e.type === "hit") { text = "-" + e.amount; color = e.unit.team === "player" ? "#ff9a8a" : "#ffd23e"; }
    if (e.type === "crit") { text = "CRIT -" + e.amount; color = "#ff7a3c"; big = true; }
    if (e.type === "miss") { text = "MISS"; color = "#cfd8ff"; }
    if (e.type === "heal" && e.amount) { text = "+" + e.amount + " HP"; color = "#3ecf6e"; }
    if (e.type === "status" && e.amount) { text = "-" + e.amount; color = "#b8f0a8"; }
    if (e.type === "status" && e.text && !e.amount) { text = e.text; color = "#ffb84d"; }
    if (e.type === "buff") { text = "SHIELDED"; color = "#6ec3ff"; }
    if (e.type === "enrage") { text = "ENRAGED!"; color = "#ff7a3c"; big = true; }
    if (e.type === "death") { text = "FALLEN"; color = "#e5484d"; big = true; ui.deaths.set(e.unit.id, now); }
    if (text) ui.floaters.push({ x: e.unit.x, y: e.unit.y, text, color, big, start: now });
    if (e.from && (e.type === "hit" || e.type === "crit" || e.type === "miss")) {
      ui.lunges.set(e.from.id, {
        dx: Math.sign(e.unit.x - e.from.x), dy: Math.sign(e.unit.y - e.from.y), start: now,
      });
    }
  }
  if (events.some((e) => e.type === "crit")) sfx.crit();
  else if (events.some((e) => e.type === "hit")) sfx.hit();
  else if (events.some((e) => e.type === "miss")) sfx.miss();
  if (events.some((e) => e.type === "heal")) sfx.heal();
  if (events.some((e) => e.type === "death")) sfx.death();
}

// Recompute overlays + telegraphed intents for the acting hero.
function refreshOverlays() {
  const unit = ui.currentUnit;
  if (!unit || !ui.battle) return;
  ui.threatTiles = computeThreatTiles(ui.battle, "enemy");
  ui.intents = ui.showIntents ? computeIntents(ui.battle) : [];
  if (ui.phase === "move") {
    ui.moveRange = computeMoveRange(ui.battle, unit);
    ui.attackTiles = tilesInRange(ui.battle, unit, unit.x, unit.y);
    ui.healTiles = null;
  } else if (ui.phase === "action") {
    ui.moveRange = null;
    ui.attackTiles = tilesInRange(ui.battle, unit, unit.x, unit.y);
    ui.healTiles = null;
  }
}

function startBattle(chapterIndex, seed) {
  ui.battle = createBattle(ui.campaign, chapterIndex, seed ?? (ui.campaign.seed + chapterIndex * 7919 + Date.now() % 997));
  ui.screen = "battle";
  ui.help = false;
  ui.paused = false;
  ui.floaters = [];
  ui.deaths.clear();
  ui.lunges.clear();
  ui.relicDraft = [];
  ui.relicChosen = null;
  if (!ui.shotMode) {
    banner(ui.battle.chapter.title, ui.battle.chapter.objective);
    beginActivation();
  }
}

function beginActivation() {
  const battle = ui.battle;
  if (battle.over) return finishBattle();
  const unit = currentUnit(battle);
  if (!unit) return finishBattle();
  ui.currentUnit = unit;
  ui.currentId = unit.id;
  ui.selectedId = unit.id;
  ui.displayUnit = unit;
  ui.forecast = null;
  ui.forecastTarget = null;
  ui.pendingAbility = null;
  ui.pathPreview = null;
  ui.canUndo = false;
  ui.hasMoved = false;
  ui.cursorTile = { x: unit.x, y: unit.y };

  const events = tickActivationStart(battle, unit);
  addFloaters(events);
  for (const e of events) if (e.text) logEvent(battle, e.text);
  if (!unit.alive || battle.over) {
    ui.busy = true;
    setTimeout(() => { ui.busy = false; endActivation(); }, 700);
    return;
  }
  if (isStunned(unit)) {
    logEvent(battle, `${unit.name} is stunned and loses the turn.`);
    banner(`${unit.name} is stunned!`, "The turn is lost.");
    ui.busy = true;
    setTimeout(() => { ui.busy = false; endActivation(); }, 900);
    return;
  }
  if (unit.team === "player") {
    ui.phase = "move";
    refreshOverlays();
    sfx.turn();
  } else {
    ui.phase = "enemy";
    ui.moveRange = null;
    ui.attackTiles = null;
    ui.healTiles = null;
    ui.threatTiles = computeThreatTiles(battle, "enemy");
    ui.busy = true;
    setTimeout(() => runEnemyTurn(unit), 650);
  }
}

function endActivation() {
  if (ui.battle.over) return finishBattle();
  advanceTurn(ui.battle);
  beginActivation();
}

function finishBattle() {
  const battle = ui.battle;
  const firstClear = battle.over === "victory" && !ui.campaign.cleared.includes(battle.chapterIndex);
  commitChapterResults(battle);
  ui.phase = "done";
  ui.moveRange = null;
  ui.attackTiles = null;
  // Draft a relic after a first clear (not after the final chapter).
  ui.relicDraft = firstClear && battle.chapterIndex < CHAPTERS.length - 1
    ? draftOffers(ui.campaign, battle.chapterIndex)
    : [];
  ui.relicChosen = null;
  if (battle.over === "victory") sfx.victory(); else sfx.defeat();
  setTimeout(() => { ui.screen = "end"; }, ui.shotMode ? 0 : 1100);
}

function animateMove(unit, path, done) {
  if (!path || path.length < 2) { done(); return; }
  ui.anim = { unitId: unit.id, path, t: 0, done };
  sfx.move();
}

function runEnemyTurn(unit) {
  const battle = ui.battle;
  if (!unit.alive || battle.over) { ui.busy = false; return endActivation(); }
  const plan = planActivation(battle, unit);
  const reach = computeMoveRange(battle, unit);
  const path = pathTo(reach, plan.moveTo.x, plan.moveTo.y);
  animateMove(unit, path, () => {
    unit.x = plan.moveTo.x;
    unit.y = plan.moveTo.y;
    const events = executePlan(battle, unit, { ...plan, moveTo: { x: unit.x, y: unit.y } });
    addFloaters(events);
    setTimeout(() => { ui.busy = false; endActivation(); }, 750);
  });
}

function playerAttack(target) {
  const unit = ui.currentUnit;
  const abilityId = ui.pendingAbility;
  if (abilityId) startCooldown(unit, abilityId);
  if (abilityId === "sandstorm") sfx.storm();
  ui.forecast = null;
  ui.forecastTarget = null;
  ui.pendingAbility = null;
  ui.phase = "enemy";
  ui.busy = true;
  const events = resolveAttack(ui.battle, unit, target, abilityId);
  addFloaters(events);
  setTimeout(() => { ui.busy = false; endActivation(); }, 800);
}

function playerHeal(target) {
  const unit = ui.currentUnit;
  startCooldown(unit, "mend");
  ui.pendingAbility = null;
  ui.healTiles = null;
  ui.busy = true;
  addFloaters(resolveHeal(ui.battle, unit, target));
  setTimeout(() => { ui.busy = false; endActivation(); }, 650);
}

function setForecast(target) {
  ui.forecastTarget = target;
  ui.forecast = forecastAttack(ui.battle, ui.currentUnit, target, ui.pendingAbility);
  ui.displayUnit = ui.currentUnit;
}

const controller = {
  hover(pos, tile) {
    if (ui.screen !== "battle" || ui.busy || ui.help || ui.paused) return;
    ui.hoverTile = tile;
    if (!tile) { ui.pathPreview = null; return; }
    ui.cursorTile = tile;
    const occupant = unitAt(ui.battle, tile.x, tile.y);
    if (occupant && occupant.id !== ui.currentId && ui.phase !== "confirm") {
      ui.displayUnit = occupant;
    } else if (ui.currentUnit) {
      ui.displayUnit = ui.currentUnit;
    }
    if (ui.phase === "move" && ui.moveRange && ui.moveRange.has(tileKey(tile.x, tile.y))) {
      ui.pathPreview = pathTo(ui.moveRange, tile.x, tile.y);
    } else {
      ui.pathPreview = null;
    }
    if ((ui.phase === "move" || ui.phase === "action" || ui.phase === "target") &&
        occupant && occupant.team === "enemy" && ui.currentUnit &&
        canAttackFrom(ui.battle, ui.currentUnit, ui.currentUnit.x, ui.currentUnit.y, occupant) &&
        ui.pendingAbility !== "mend") {
      setForecast(occupant);
    } else if (ui.phase !== "confirm") {
      ui.forecast = null;
      ui.forecastTarget = null;
    }
  },

  clickTile(tile) {
    if (ui.screen !== "battle" || ui.busy || ui.help || ui.paused) return;
    const unit = ui.currentUnit;
    if (!unit || unit.team !== "player") return;
    ui.cursorTile = tile;
    const occupant = unitAt(ui.battle, tile.x, tile.y);
    sfx.select();

    if (ui.phase === "confirm") {
      if (occupant && ui.forecastTarget && occupant.id === ui.forecastTarget.id) {
        playerAttack(occupant);
      } else {
        ui.phase = ui.pendingAbility ? "target" : "action";
        ui.forecast = null;
        ui.forecastTarget = null;
      }
      return;
    }
    if (ui.phase === "target") {
      if (ui.pendingAbility === "mend") {
        if (occupant && occupant.team === "player" && manhattan(unit.x, unit.y, occupant.x, occupant.y) <= 3) {
          playerHeal(occupant);
        } else sfx.error();
        return;
      }
      if (occupant && occupant.team === "enemy" &&
          canAttackFrom(ui.battle, unit, unit.x, unit.y, occupant)) {
        setForecast(occupant);
        ui.phase = "confirm";
      } else sfx.error();
      return;
    }
    if (occupant && occupant.team === "enemy" &&
        canAttackFrom(ui.battle, unit, unit.x, unit.y, occupant)) {
      setForecast(occupant);
      ui.phase = "confirm";
      return;
    }
    if (ui.phase === "move" && ui.moveRange && ui.moveRange.has(tileKey(tile.x, tile.y))) {
      if (tile.x === unit.x && tile.y === unit.y) {
        ui.phase = "action";
        refreshOverlays();
        return;
      }
      const path = pathTo(ui.moveRange, tile.x, tile.y);
      ui.undoPos = { x: unit.x, y: unit.y };
      ui.busy = true;
      ui.pathPreview = null;
      animateMove(unit, path, () => {
        unit.x = tile.x;
        unit.y = tile.y;
        ui.hasMoved = true;
        ui.canUndo = true;
        ui.phase = "action";
        ui.busy = false;
        refreshOverlays();
      });
      return;
    }
    if (occupant) ui.displayUnit = occupant;
  },

  clickButton(id) {
    sfx.select();
    if (id === "help") { ui.help = true; return; }
    if (id === "close-help") { ui.help = false; return; }
    if (id === "sound") { toggleMute(); return; }
    if (id === "pause") { if (ui.screen === "battle") ui.paused = true; return; }
    if (id === "resume") { ui.paused = false; return; }
    if (id === "title") { ui.screen = "title"; ui.paused = false; ui.help = false; return; }
    if (id === "roster") { ui.screen = "roster"; return; }
    if (id === "start") {
      const next = Math.min(CHAPTERS.length - 1, ui.campaign.cleared.length);
      ui.selectedChapter = next;
      startBattle(next);
      return;
    }
    if (id === "begin") { startBattle(ui.selectedChapter); return; }
    if (id === "next-chapter") {
      ui.selectedChapter = Math.min(CHAPTERS.length - 1, ui.battle.chapterIndex + 1);
      startBattle(ui.selectedChapter);
      return;
    }
    if (id === "retry") { startBattle(ui.battle.chapterIndex); return; }
    if (id.startsWith("chapter:")) { ui.selectedChapter = Number(id.slice(8)); return; }
    if (id.startsWith("difficulty:")) {
      ui.campaign.difficulty = DIFFICULTIES[id.slice(11)];
      return;
    }
    if (id.startsWith("relic:")) {
      const relicId = id.slice(6);
      if (!ui.relicChosen && ui.relicDraft.some((r) => r.id === relicId)) {
        ui.campaign.relics.push(relicId);
        ui.relicChosen = relicId;
        sfx.relic();
      }
      return;
    }
    if (ui.screen !== "battle" || ui.busy) return;
    if (id === "danger") { ui.showDanger = !ui.showDanger; refreshOverlays(); return; }
    if (id === "intents") {
      ui.showIntents = !ui.showIntents;
      ui.intents = ui.showIntents ? computeIntents(ui.battle) : [];
      return;
    }
    const unit = ui.currentUnit;
    if (!unit || unit.team !== "player") return;
    if (id === "wait") {
      logEvent(ui.battle, `${unit.name} waits.`);
      checkSeize(ui.battle, unit);
      endActivation();
      return;
    }
    if (id === "undo" && ui.canUndo && ui.undoPos) {
      unit.x = ui.undoPos.x;
      unit.y = ui.undoPos.y;
      ui.canUndo = false;
      ui.hasMoved = false;
      ui.phase = "move";
      ui.forecast = null;
      ui.forecastTarget = null;
      refreshOverlays();
      return;
    }
    if (id === "confirm-attack" && ui.forecastTarget) {
      playerAttack(ui.forecastTarget);
      return;
    }
    if (id.startsWith("ability:")) {
      const abilityId = id.slice(8);
      if (!abilityReady(unit, abilityId)) { sfx.error(); return; }
      if (abilityId === "bulwark" || abilityId === "dunewall") {
        startCooldown(unit, abilityId);
        ui.busy = true;
        addFloaters(abilityId === "bulwark" ? resolveBulwark(ui.battle, unit) : resolveDunewall(ui.battle, unit));
        sfx.buff();
        setTimeout(() => { ui.busy = false; endActivation(); }, 650);
        return;
      }
      ui.pendingAbility = ui.pendingAbility === abilityId ? null : abilityId;
      ui.forecast = null;
      ui.forecastTarget = null;
      if (ui.pendingAbility === "mend") {
        ui.phase = "target";
        ui.moveRange = null;
        ui.attackTiles = null;
        ui.healTiles = livingTeam(ui.battle, "player")
          .filter((a) => manhattan(unit.x, unit.y, a.x, a.y) <= 3)
          .map((a) => ({ x: a.x, y: a.y }));
      } else if (ui.pendingAbility) {
        ui.phase = "target";
        ui.moveRange = null;
        ui.healTiles = null;
        ui.attackTiles = tilesInRange(ui.battle, unit, unit.x, unit.y);
      } else {
        ui.phase = ui.hasMoved ? "action" : "move";
        refreshOverlays();
      }
    }
  },

  keyAction(key) {
    if (key === "m") { toggleMute(); return true; }
    if (key === "h") { ui.help = !ui.help; return true; }
    if (ui.help) {
      if (key === "escape" || key === "enter") { ui.help = false; return true; }
      return false;
    }
    if (ui.screen !== "battle") {
      if (key === "enter" && ui.screen === "title") controller.clickButton("start");
      return key === "enter";
    }
    if (key === "escape") {
      if (ui.paused) ui.paused = false;
      else if (ui.phase === "confirm" || ui.phase === "target") {
        ui.phase = ui.hasMoved ? "action" : "move";
        ui.pendingAbility = null;
        ui.forecast = null;
        ui.forecastTarget = null;
        refreshOverlays();
      } else ui.paused = true;
      return true;
    }
    if (ui.paused || ui.busy) return false;
    if (key === "d") { controller.clickButton("danger"); return true; }
    if (key === "i") { controller.clickButton("intents"); return true; }
    const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0] };
    if (moves[key]) {
      const [dx, dy] = moves[key];
      ui.cursorTile = {
        x: Math.max(0, Math.min(12, ui.cursorTile.x + dx)),
        y: Math.max(0, Math.min(9, ui.cursorTile.y + dy)),
      };
      controller.hover(ui.mouse, ui.cursorTile);
      return true;
    }
    if (key === "enter") { controller.clickTile(ui.cursorTile); return true; }
    if (key === " ") { controller.clickButton("wait"); return true; }
    if (key === "u") { controller.clickButton("undo"); return true; }
    if (key === "tab") {
      const unit = ui.currentUnit;
      if (unit && unit.team === "player") {
        const targets = livingTeam(ui.battle, "enemy")
          .filter((f) => canAttackFrom(ui.battle, unit, unit.x, unit.y, f));
        if (targets.length) {
          const idx = targets.findIndex((t) => ui.forecastTarget && t.id === ui.forecastTarget.id);
          const next = targets[(idx + 1) % targets.length];
          setForecast(next);
          ui.phase = "confirm";
          ui.cursorTile = { x: next.x, y: next.y };
        }
      }
      return true;
    }
    return false;
  },
};

attachInput(canvas, ui, controller);

const params = new URLSearchParams(location.search);
const shot = params.get("shot");
if (shot) {
  ui.campaign = createCampaign("caravan", 7);
  applyShot(ui, shot, (idx, seed) => startBattle(idx, seed));
}

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(50, now - lastTime);
  lastTime = now;
  if (ui.anim) {
    ui.anim.t += dt / 150;
    if (ui.anim.t >= ui.anim.path.length - 1) {
      const done = ui.anim.done;
      ui.anim = null;
      if (done) done();
    }
  }
  ui.floaters = ui.floaters.filter((f) => now - f.start < 1150);
  ui.buttons = [];
  ctx.clearRect(0, 0, LAYOUT.width, LAYOUT.height);
  if (ui.screen === "title") {
    drawTitleScreen(ctx, ui, now);
  } else if (ui.screen === "roster") {
    drawRosterScreen(ctx, ui, now);
  } else if (ui.screen === "end") {
    drawEndScreen(ctx, ui, now);
  } else if (ui.battle) {
    ctx.fillStyle = ui.battle.chapter.night ? "#23204a" : "#f2d492";
    ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.height);
    drawTopBar(ctx, ui);
    drawBoard(ctx, ui, now);
    drawSidePanel(ctx, ui);
    drawBottomStrip(ctx, ui);
    drawFloaters(ctx, ui, now);
    drawBanner(ctx, ui, now);
  }
  if (ui.paused) drawPauseOverlay(ctx, ui);
  if (ui.help) drawHelpOverlay(ctx, ui);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
