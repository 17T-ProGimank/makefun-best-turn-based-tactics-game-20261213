// hud.js — every panel and screen around the board: turn-order bar,
// unit card, combat forecast, action buttons, battle log, minimap,
// title / roster / victory / defeat / help screens.

import { ABILITIES, BOARD_H, BOARD_W, CHAPTERS, CLASSES, DIFFICULTIES, terrainAt } from "./data.js";
import { classOf, livingTeam, unitById } from "./state.js";
import { LAYOUT, drawClassSprite, drawUnit } from "./render.js";
import { isMuted } from "./audio.js";

export const COLORS = {
  panel: "#23204a", panelEdge: "#4a4488", parchment: "#f7ead0",
  ink: "#f5efdd", dim: "#b8b2d9", gold: "#ffd98a", teal: "#35b5ac",
  red: "#e5484d", green: "#3ecf6e",
};

export function panel(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill || COLORS.panel;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
}

export function button(ctx, ui, id, x, y, w, h, label, opts) {
  const o = opts || {};
  const hovered = ui.mouse.x >= x && ui.mouse.x <= x + w && ui.mouse.y >= y && ui.mouse.y <= y + h;
  ctx.fillStyle = o.disabled ? "#3a3766" : o.primary ? "#b8542e" : hovered ? "#4a4488" : "#322e63";
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill();
  ctx.strokeStyle = o.primary ? "#ffd98a" : COLORS.panelEdge;
  ctx.lineWidth = o.primary ? 2.5 : 1.5;
  ctx.stroke();
  ctx.fillStyle = o.disabled ? "#8a86b8" : "#ffffff";
  ctx.font = `bold ${o.fontSize || 16}px Georgia, serif`;
  ctx.textAlign = "center";
  ctx.fillText(label, x + w / 2, y + h / 2 + (o.fontSize || 16) * 0.36);
  if (!o.disabled) ui.buttons.push({ id, x, y, w, h });
}

export function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(" ");
  let line = "", lines = 0;
  for (const word of words) {
    const trial = line ? line + " " + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      line = word;
      lines++;
    } else line = trial;
  }
  if (line) { ctx.fillText(line, x, y + lines * lineHeight); lines++; }
  return lines;
}

function portrait(ctx, ui, unit, cx, cy, scale) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, 24 * scale, 0, Math.PI * 2);
  ctx.fillStyle = unit.team === "player" ? "#d9ecf2" : "#f2d9d0";
  ctx.fill();
  ctx.clip();
  ctx.translate(cx, cy + 12 * scale);
  ctx.scale(scale, scale);
  drawClassSprite(ctx, unit, classOf(unit));
  ctx.restore();
  ctx.strokeStyle = unit.team === "player" ? "#0a7a8c" : "#b02a2a";
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(cx, cy, 24 * scale, 0, Math.PI * 2); ctx.stroke();
}

// Top strip: title, round, and the initiative turn-order portraits.
export function drawTopBar(ctx, ui) {
  const battle = ui.battle;
  panel(ctx, 8, 6, LAYOUT.width - 16, 54);
  ctx.textAlign = "left";
  ctx.fillStyle = COLORS.gold;
  ctx.font = "bold 21px Georgia, serif";
  ctx.fillText("SALTROAD TACTICS", 20, 32);
  ctx.fillStyle = COLORS.dim;
  ctx.font = "13px Georgia, serif";
  ctx.fillText(battle.chapter.title.replace(/^Chapter \d+ — /, ""), 20, 50);

  ctx.fillStyle = COLORS.ink;
  ctx.font = "bold 15px Georgia, serif";
  ctx.fillText("TURN ORDER", 252, 26);
  ctx.fillStyle = COLORS.dim;
  ctx.font = "12px Georgia, serif";
  ctx.fillText(`Round ${battle.round} · fastest acts first`, 252, 46);

  const order = battle.order.map((id) => unitById(battle, id)).filter(Boolean);
  const startX = 420;
  const step = Math.min(58, (LAYOUT.width - startX - 250) / Math.max(1, order.length));
  order.forEach((unit, i) => {
    const cx = startX + i * step + 22;
    const isCurrent = ui.currentId === unit.id;
    if (isCurrent) {
      ctx.fillStyle = "rgba(255,210,62,0.25)";
      ctx.beginPath(); ctx.roundRect(cx - 26, 9, 52, 48, 8); ctx.fill();
      ctx.strokeStyle = "#ffd23e"; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = "#ffd23e";
      ctx.font = "bold 11px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText("▼ NOW", cx, 20);
    }
    ctx.save();
    if (!unit.alive || unit.acted) ctx.globalAlpha = 0.35;
    portrait(ctx, ui, unit, cx, 36, 0.62);
    ctx.restore();
    // mini HP
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(cx - 16, 52, 32, 4);
    ctx.fillStyle = unit.hp / unit.maxHp > 0.35 ? COLORS.green : COLORS.red;
    ctx.fillRect(cx - 16, 52, 32 * Math.max(0, unit.hp / unit.maxHp), 4);
  });

  const heroes = livingTeam(battle, "player").length;
  const foes = livingTeam(battle, "enemy").length;
  ctx.textAlign = "right";
  ctx.font = "bold 17px Georgia, serif";
  ctx.fillStyle = "#7ad3e0";
  ctx.fillText(`Caravan ${heroes}`, LAYOUT.width - 128, 30);
  ctx.fillStyle = "#ff9a8a";
  ctx.fillText(`Raiders ${foes}`, LAYOUT.width - 20, 30);
  ctx.fillStyle = COLORS.dim;
  ctx.font = "12.5px Georgia, serif";
  ctx.fillText(ui.campaign.difficulty.name + " difficulty", LAYOUT.width - 20, 49);
}

// Right-hand panel: objective, selected unit, forecast, terrain, actions.
export function drawSidePanel(ctx, ui) {
  const battle = ui.battle;
  const { panelX: x, panelY: y, panelW: w, panelH: h } = LAYOUT;
  panel(ctx, x, y, w, h);
  let cy = y + 14;

  ctx.textAlign = "left";
  ctx.fillStyle = COLORS.gold;
  ctx.font = "bold 15px Georgia, serif";
  ctx.fillText("★ OBJECTIVE", x + 16, cy + 12);
  ctx.fillStyle = COLORS.ink;
  ctx.font = "14.5px Georgia, serif";
  cy += 22 + wrapText(ctx, battle.chapter.objective, x + 16, cy + 34, w - 32, 19) * 19;

  const unit = ui.displayUnit;
  if (unit) cy = drawUnitCard(ctx, ui, unit, x + 12, cy + 6, w - 24);

  if (ui.forecast) {
    cy = drawForecast(ctx, ui, x + 12, cy + 8, w - 24);
    if (ui.hoverTile) cy = drawTerrainInfo(ctx, ui, x + 12, cy + 8, w - 24);
  } else if (ui.hoverTile) cy = drawTerrainInfo(ctx, ui, x + 12, cy + 8, w - 24);

  drawActionButtons(ctx, ui, x + 12, y + h - 118, w - 24);
}

function drawUnitCard(ctx, ui, unit, x, y, w) {
  const cls = classOf(unit);
  ctx.fillStyle = "rgba(255,255,255,0.06)";
  ctx.beginPath(); ctx.roundRect(x, y, w, 118, 8); ctx.fill();
  ctx.strokeStyle = unit.team === "player" ? "#0a7a8c" : "#b02a2a";
  ctx.lineWidth = 2; ctx.stroke();
  portrait(ctx, ui, unit, x + 42, y + 44, 1.25);
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 23px Georgia, serif";
  ctx.fillText(`${unit.name} · ${cls.name}`, x + 84, y + 32);
  ctx.fillStyle = COLORS.gold;
  ctx.font = "bold 14px Georgia, serif";
  ctx.fillText(`Lv ${unit.level}${unit.team === "player" ? ` · XP ${unit.xp}` : ""} · ${cls.weapon}`, x + 84, y + 54);
  // HP bar
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.fillRect(x + 84, y + 63, w - 110, 13);
  ctx.fillStyle = unit.hp / unit.maxHp > 0.35 ? COLORS.green : COLORS.red;
  ctx.fillRect(x + 84, y + 63, (w - 110) * Math.max(0, unit.hp / unit.maxHp), 13);
  ctx.fillStyle = "#fff";
  ctx.font = "bold 12px Georgia, serif";
  ctx.fillText(`HP ${unit.hp}/${unit.maxHp}`, x + 90, y + 74);
  ctx.fillStyle = COLORS.ink;
  ctx.font = "bold 15px Georgia, serif";
  const range = cls.range[0] === cls.range[1] ? cls.range[0] : `${cls.range[0]}–${cls.range[1]}`;
  ctx.fillText(`ATK ${unit.atk}   DEF ${unit.def}   SPD ${unit.spd}   MOVE ${unit.move}   RANGE ${range}`, x + 16, y + 100);
  const statusText = unit.statuses.map((s) => `${s.kind} ${s.turns}t`).join(" · ");
  if (statusText) {
    ctx.fillStyle = "#ffb84d";
    ctx.font = "bold 13px Georgia, serif";
    ctx.fillText(statusText, x + 330, y + 100);
  }
  return y + 118;
}

function drawForecast(ctx, ui, x, y, w) {
  const fc = ui.forecast;
  const atk = fc.attacker, def = fc.defender;
  ctx.fillStyle = "rgba(184,84,46,0.18)";
  ctx.beginPath(); ctx.roundRect(x, y, w, 150, 8); ctx.fill();
  ctx.strokeStyle = "#e08a5a"; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = "left";
  ctx.fillStyle = COLORS.gold;
  ctx.font = "bold 15px Georgia, serif";
  const abilityName = fc.abilityId ? ABILITIES[fc.abilityId].name + " — " : "";
  ctx.fillText(`⚔ COMBAT FORECAST · ${abilityName}click foe again / Enter to strike`, x + 14, y + 22);

  portrait(ctx, ui, atk, x + 44, y + 62, 1.05);
  portrait(ctx, ui, def, x + w - 44, y + 62, 1.05);
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff";
  ctx.font = "bold 16px Georgia, serif";
  ctx.fillText(atk.name, x + 44, y + 104);
  ctx.fillText(def.name, x + w - 44, y + 104);
  ctx.font = "13px Georgia, serif";
  ctx.fillStyle = COLORS.dim;
  ctx.fillText(`HP ${atk.hp}/${atk.maxHp}`, x + 44, y + 122);
  ctx.fillText(`HP ${def.hp}/${def.maxHp}`, x + w - 44, y + 122);
  ctx.fillStyle = COLORS.gold;
  ctx.font = "bold 12px Georgia, serif";
  ctx.fillText(fc.defenderTerrain.name, x + w - 44, y + 138);

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 30px Georgia, serif";
  ctx.fillText(`${fc.damage} dmg`, x + w / 2, y + 58);
  ctx.font = "bold 16px Georgia, serif";
  ctx.fillStyle = fc.hitChance >= 80 ? COLORS.green : fc.hitChance >= 60 ? "#ffb84d" : COLORS.red;
  ctx.fillText(`${fc.hitChance}% hit · ${fc.critChance}% crit (×1.6)`, x + w / 2, y + 82);
  ctx.font = "bold 14.5px Georgia, serif";
  if (fc.kills) {
    ctx.fillStyle = "#ffd23e";
    ctx.fillText("★ LETHAL — this strike defeats " + def.name + " ★", x + w / 2, y + 106);
  } else if (fc.counter) {
    ctx.fillStyle = "#ff9a8a";
    ctx.fillText(`Counter: ${fc.counter.damage} dmg at ${fc.counter.hitChance}% hit`, x + w / 2, y + 106);
  } else {
    ctx.fillStyle = COLORS.green;
    ctx.fillText("No counterattack — safe strike", x + w / 2, y + 106);
  }
  ctx.fillStyle = COLORS.dim;
  ctx.font = "12.5px Georgia, serif";
  ctx.fillText("Forecast is exact: terrain DEF/avoid and Warden aura included.", x + w / 2, y + 130);
  return y + 150;
}

function drawTerrainInfo(ctx, ui, x, y, w) {
  const t = ui.hoverTile;
  const terrain = terrainAt(ui.battle.chapter, t.x, t.y);
  const occupant = ui.battle.units.find((u) => u.alive && u.x === t.x && u.y === t.y);
  ctx.fillStyle = "rgba(255,255,255,0.06)";
  ctx.beginPath(); ctx.roundRect(x, y, w, 84, 8); ctx.fill();
  ctx.textAlign = "left";
  ctx.fillStyle = COLORS.gold;
  ctx.font = "bold 16px Georgia, serif";
  ctx.fillText(`${terrain.name}  (${t.x + 1},${t.y + 1})`, x + 14, y + 24);
  ctx.fillStyle = COLORS.ink;
  ctx.font = "14px Georgia, serif";
  wrapText(ctx, terrain.blurb + (occupant ? `  Occupied by ${occupant.name} (${classOf(occupant).name}).` : ""), x + 14, y + 46, w - 28, 18);
  return y + 84;
}

function drawActionButtons(ctx, ui, x, y, w) {
  const unit = ui.currentUnit;
  ctx.textAlign = "left";
  ctx.fillStyle = COLORS.dim;
  ctx.font = "bold 13px Georgia, serif";
  const phaseText = ui.phase === "move"
    ? "1 · Click a teal tile to move (red = attack range) — or act from here"
    : ui.phase === "target"
      ? "2 · Pick a highlighted target"
      : ui.phase === "confirm"
        ? "2 · Confirm the strike, or Esc to reconsider"
        : ui.phase === "enemy"
          ? "Enemy turn — raiders are moving…"
          : "";
  ctx.fillText(phaseText, x + 2, y - 6);

  const bw = (w - 16) / 3;
  if (unit && unit.team === "player" && (ui.phase === "move" || ui.phase === "action" || ui.phase === "target" || ui.phase === "confirm")) {
    classOf(unit).abilities.forEach((abilityId, i) => {
      const ability = ABILITIES[abilityId];
      const cd = unit.cooldowns[abilityId] || 0;
      const active = ui.pendingAbility === abilityId;
      button(ctx, ui, "ability:" + abilityId, x + i * (bw + 8), y, bw, 40,
        `${active ? "▶ " : ""}${ability.name}${cd > 0 ? ` (${cd})` : ""}`,
        { disabled: cd > 0, primary: active, fontSize: 15 });
    });
    const restX = x + classOf(unit).abilities.length * (bw + 8);
    if (ui.phase === "confirm") {
      button(ctx, ui, "confirm-attack", restX, y, bw, 40, "⚔ STRIKE!", { primary: true });
    }
  }
  const by = y + 50;
  button(ctx, ui, "wait", x, by, bw, 40, "Wait / End Turn (Space)", { fontSize: 14 });
  button(ctx, ui, "undo", x + bw + 8, by, bw, 40, "Undo Move (U)", { disabled: !ui.canUndo, fontSize: 14 });
  button(ctx, ui, "danger", x + 2 * (bw + 8), by, bw, 40,
    `Danger Zone ${ui.showDanger ? "ON" : "OFF"} (D)`, { primary: ui.showDanger, fontSize: 14 });
}

// Bottom strip: battle log, minimap, legend and system buttons.
export function drawBottomStrip(ctx, ui) {
  const y = LAYOUT.bottomY;
  panel(ctx, 8, y, LAYOUT.width - 16, LAYOUT.height - y - 8);
  ctx.textAlign = "left";
  ctx.fillStyle = COLORS.gold;
  ctx.font = "bold 14px Georgia, serif";
  ctx.fillText("BATTLE LOG", 20, y + 22);
  ctx.fillStyle = COLORS.ink;
  ctx.font = "13.5px Georgia, serif";
  const lines = ui.battle.log.slice(-6);
  lines.forEach((line, i) => {
    ctx.globalAlpha = 0.55 + (0.45 * (i + 1)) / lines.length;
    ctx.fillText(line.length > 92 ? line.slice(0, 92) + "…" : line, 20, y + 44 + i * 19);
  });
  ctx.globalAlpha = 1;

  // Legend.
  const lx = 690;
  ctx.font = "bold 13px Georgia, serif";
  ctx.fillStyle = COLORS.gold;
  ctx.fillText("LEGEND", lx, y + 22);
  const legend = [
    ["rgba(20,150,170,0.7)", "move range"],
    ["rgba(215,48,49,0.7)", "attack range"],
    ["rgba(140,40,160,0.7)", "danger zone"],
    ["rgba(46,180,90,0.7)", "heal range"],
  ];
  legend.forEach(([color, label], i) => {
    const ly = y + 34 + i * 20;
    ctx.fillStyle = color;
    ctx.fillRect(lx, ly, 16, 13);
    ctx.strokeStyle = "rgba(255,255,255,0.5)"; ctx.strokeRect(lx, ly, 16, 13);
    ctx.fillStyle = COLORS.ink;
    ctx.font = "13px Georgia, serif";
    ctx.fillText(label, lx + 22, ly + 11);
  });
  ctx.fillStyle = COLORS.dim;
  ctx.font = "12.5px Georgia, serif";
  ctx.fillText("Fallen heroes return next chapter", lx, y + 128);
  ctx.fillText("at half HP — no permadeath.", lx, y + 146);

  drawMinimap(ctx, ui, 880, y + 14);
  const bx = 1086;
  button(ctx, ui, "help", bx, y + 16, 82, 38, "Help (H)", { fontSize: 14 });
  button(ctx, ui, "sound", bx + 90, y + 16, 82, 38, isMuted() ? "Sound Off" : "Sound On", { fontSize: 14 });
  button(ctx, ui, "pause", bx, y + 62, 82, 38, "Pause", { fontSize: 14 });
  button(ctx, ui, "title", bx + 90, y + 62, 82, 38, "Title", { fontSize: 14 });
  ctx.fillStyle = COLORS.dim;
  ctx.font = "12.5px Georgia, serif";
  ctx.textAlign = "left";
  ctx.fillText("WASD/arrows + Enter", bx, y + 128);
  ctx.fillText("Esc cancel · Tab target", bx, y + 146);
}

function drawMinimap(ctx, ui, x, y) {
  const cell = 13;
  ctx.fillStyle = COLORS.gold;
  ctx.font = "bold 13px Georgia, serif";
  ctx.textAlign = "left";
  ctx.fillText("MAP", x, y + 10);
  const my = y + 16;
  const colors = { sand: "#e8cf92", road: "#e8e2d0", dune: "#dfb96a", palm: "#5da86e", water: "#2a9db0", fort: "#c96f4a", ruins: "#cbb98f", rock: "#9a7b5f" };
  for (let ty = 0; ty < BOARD_H; ty++) {
    for (let tx = 0; tx < BOARD_W; tx++) {
      ctx.fillStyle = colors[terrainAt(ui.battle.chapter, tx, ty).key];
      ctx.fillRect(x + tx * cell, my + ty * cell, cell - 1, cell - 1);
    }
  }
  for (const unit of ui.battle.units) {
    if (!unit.alive) continue;
    ctx.fillStyle = unit.team === "player" ? "#0a7a8c" : "#d73031";
    ctx.beginPath();
    ctx.arc(x + unit.x * cell + cell / 2, my + unit.y * cell + cell / 2, ui.currentId === unit.id ? 5 : 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.2; ctx.stroke();
  }
}

// ---------- Full screens ----------

function drawDesertBackdrop(ctx, now) {
  const sky = ctx.createLinearGradient(0, 0, 0, LAYOUT.height);
  sky.addColorStop(0, "#ffe9b8");
  sky.addColorStop(0.45, "#f7cf8e");
  sky.addColorStop(1, "#e8a860");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.height);
  // Sun.
  const sun = ctx.createRadialGradient(1080, 130, 10, 1080, 130, 150);
  sun.addColorStop(0, "rgba(255,250,220,1)");
  sun.addColorStop(0.35, "rgba(255,225,150,0.9)");
  sun.addColorStop(1, "rgba(255,210,120,0)");
  ctx.fillStyle = sun;
  ctx.fillRect(880, 0, 400, 340);
  ctx.fillStyle = "#fff6d8";
  ctx.beginPath(); ctx.arc(1080, 130, 52, 0, Math.PI * 2); ctx.fill();
  // Dune layers.
  const layers = [["#f0cd8a", 470, 60], ["#e6b96e", 560, 80], ["#d99e52", 660, 90]];
  for (const [color, base, amp] of layers) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, LAYOUT.height);
    for (let x = 0; x <= LAYOUT.width; x += 40) {
      ctx.lineTo(x, base + Math.sin(x / 260 + base) * amp * 0.4);
    }
    ctx.lineTo(LAYOUT.width, LAYOUT.height);
    ctx.closePath(); ctx.fill();
  }
  // Caravan silhouettes crossing the middle dune.
  ctx.fillStyle = "rgba(90,50,25,0.85)";
  const bob = Math.sin(now / 500) * 2;
  for (let i = 0; i < 4; i++) drawCamel(ctx, 150 + i * 170, 640 + (i % 2) * 30 + bob, 1 - i * 0.08);
  drawCamel(ctx, 1010, 628 + bob, 1.05);
  drawCamel(ctx, 1160, 664 + bob, 0.9);
}

function drawCamel(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  // Legs with knees.
  ctx.lineWidth = 5;
  ctx.strokeStyle = ctx.fillStyle;
  for (const [lx, bend] of [[-26, -4], [-16, 3], [18, 3], [28, -4]]) {
    ctx.beginPath();
    ctx.moveTo(lx, 8);
    ctx.lineTo(lx + bend, 24);
    ctx.lineTo(lx + bend - 2, 42);
    ctx.stroke();
  }
  // Body and two humps.
  ctx.beginPath(); ctx.ellipse(0, 0, 36, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(-14, -13, 13, 10, 0, Math.PI, 0); ctx.fill();
  ctx.beginPath(); ctx.ellipse(12, -13, 12, 10, 0, Math.PI, 0); ctx.fill();
  // Long neck up to a small head with snout and ear.
  ctx.beginPath();
  ctx.moveTo(26, -4);
  ctx.quadraticCurveTo(42, -24, 48, -38);
  ctx.lineTo(58, -40);
  ctx.quadraticCurveTo(54, -30, 50, -26);
  ctx.quadraticCurveTo(42, -12, 36, 6);
  ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.ellipse(56, -39, 9, 5.5, 0.35, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(48, -44); ctx.lineTo(44, -52); ctx.lineTo(52, -47);
  ctx.closePath(); ctx.fill();
  // Tail.
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-35, -4);
  ctx.quadraticCurveTo(-44, 8, -41, 22);
  ctx.stroke();
  // Cargo packs between the humps.
  ctx.fillRect(-4, -26, 16, 13);
  ctx.restore();
}

export function drawTitleScreen(ctx, ui, now) {
  drawDesertBackdrop(ctx, now);
  ctx.textAlign = "center";
  ctx.fillStyle = "#4a2a12";
  ctx.font = "bold 92px Georgia, serif";
  ctx.fillText("SALTROAD", LAYOUT.width / 2, 168);
  ctx.fillText("TACTICS", LAYOUT.width / 2, 262);
  ctx.fillStyle = "#8a4a1f";
  ctx.font = "italic bold 27px Georgia, serif";
  ctx.fillText("— Caravan of the White Dunes —", LAYOUT.width / 2, 308);
  ctx.fillStyle = "#5d3a1a";
  ctx.font = "18px Georgia, serif";
  ctx.fillText("Lead five caravan guards across three chapters: rout the raiders, seize the oasis fort,", LAYOUT.width / 2, 348);
  ctx.fillText("and face Qasr the Salt-Taker. Initiative order, terrain cover, exact combat forecasts.", LAYOUT.width / 2, 374);

  const cleared = ui.campaign.cleared.length;
  button(ctx, ui, "start", LAYOUT.width / 2 - 190, 404, 380, 58,
    cleared > 0 ? `▶ Continue — Chapter ${Math.min(3, cleared + 1)}` : "▶ Begin the Crossing", { primary: true, fontSize: 22 });
  button(ctx, ui, "roster", LAYOUT.width / 2 - 190, 474, 184, 50, "Heroes & Chapters", { fontSize: 16 });
  button(ctx, ui, "help", LAYOUT.width / 2 + 6, 474, 184, 50, "How to Play (H)", { fontSize: 16 });

  ctx.fillStyle = "#5d3a1a";
  ctx.font = "15px Georgia, serif";
  ctx.fillText("Difficulty:", LAYOUT.width / 2 - 210, 566);
  Object.values(DIFFICULTIES).forEach((d, i) => {
    button(ctx, ui, "difficulty:" + d.id, LAYOUT.width / 2 - 140 + i * 140, 540, 128, 42, d.name,
      { primary: ui.campaign.difficulty.id === d.id, fontSize: 15 });
  });
  ctx.fillText(ui.campaign.difficulty.blurb, LAYOUT.width / 2, 610);
  ctx.font = "13.5px Georgia, serif";
  ctx.fillStyle = "rgba(90,50,25,0.8)";
  ctx.fillText("Keyboard + mouse · no downloads · sound on first click (M to mute)", LAYOUT.width / 2, 770);
}

export function drawRosterScreen(ctx, ui, now) {
  drawDesertBackdrop(ctx, now);
  panel(ctx, 40, 30, LAYOUT.width - 80, LAYOUT.height - 60, "rgba(35,32,74,0.96)");
  ctx.textAlign = "center";
  ctx.fillStyle = COLORS.gold;
  ctx.font = "bold 38px Georgia, serif";
  ctx.fillText("THE CARAVAN GUARD", LAYOUT.width / 2, 84);
  ctx.fillStyle = COLORS.dim;
  ctx.font = "16px Georgia, serif";
  ctx.fillText("Five heroes, five jobs. XP and levels carry between chapters; the fallen return at half HP.", LAYOUT.width / 2, 112);

  const cardW = 224, gap = 14, startX = (LAYOUT.width - (cardW * 5 + gap * 4)) / 2;
  ui.campaign.heroes.forEach((roster, i) => {
    const cls = CLASSES[roster.classId];
    const x = startX + i * (cardW + gap), y = 132;
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    ctx.beginPath(); ctx.roundRect(x, y, cardW, 330, 10); ctx.fill();
    ctx.strokeStyle = cls.color; ctx.lineWidth = 3; ctx.stroke();
    const ghost = { classId: roster.classId, team: "player", level: roster.level, hp: cls.hp, maxHp: cls.hp, statuses: [], acted: false };
    drawUnit(ctx, { currentId: -1, selectedId: -1, anim: null, lunges: new Map(), deaths: new Map() },
      ghost, now, { at: { px: x + cardW / 2, py: y + 78 }, scale: 1.7, portrait: true });
    ctx.textAlign = "center";
    ctx.fillStyle = "#fff";
    ctx.font = "bold 24px Georgia, serif";
    ctx.fillText(roster.name, x + cardW / 2, y + 150);
    ctx.fillStyle = COLORS.gold;
    ctx.font = "bold 16px Georgia, serif";
    ctx.fillText(`${cls.name} · Lv ${roster.level}${roster.fallen ? " · recovering" : ""}`, x + cardW / 2, y + 174);
    ctx.fillStyle = COLORS.ink;
    ctx.font = "bold 14.5px Georgia, serif";
    const range = cls.range[0] === cls.range[1] ? cls.range[0] : `${cls.range[0]}–${cls.range[1]}`;
    ctx.fillText(`HP ${cls.hp} · ATK ${cls.atk} · DEF ${cls.def}`, x + cardW / 2, y + 200);
    ctx.fillText(`SPD ${cls.spd} · MOVE ${cls.move} · RNG ${range}`, x + cardW / 2, y + 222);
    ctx.fillStyle = COLORS.teal;
    ctx.font = "bold 14.5px Georgia, serif";
    ctx.fillText(cls.abilities.map((a) => ABILITIES[a].name).join(" + "), x + cardW / 2, y + 248);
    ctx.fillStyle = COLORS.dim;
    ctx.font = "13.5px Georgia, serif";
    wrapText(ctx, cls.blurb, x + cardW / 2, y + 274, cardW - 24, 18);
  });

  ctx.fillStyle = COLORS.gold;
  ctx.font = "bold 19px Georgia, serif";
  ctx.fillText("CHAPTERS", LAYOUT.width / 2, 502);
  CHAPTERS.forEach((chapter, i) => {
    const x = 150 + i * 340;
    const done = ui.campaign.cleared.includes(i);
    button(ctx, ui, "chapter:" + i, x, 518, 320, 54,
      `${done ? "✓ " : ""}${chapter.title.replace("Chapter ", "Ch. ")}`,
      { primary: ui.selectedChapter === i, fontSize: 15 });
    ctx.fillStyle = COLORS.dim;
    ctx.font = "13px Georgia, serif";
    wrapText(ctx, chapter.objective, x + 160, 596, 310, 17);
  });
  button(ctx, ui, "begin", LAYOUT.width / 2 - 190, 662, 240, 54, "▶ Deploy to Battle", { primary: true, fontSize: 19 });
  button(ctx, ui, "title", LAYOUT.width / 2 + 66, 662, 124, 54, "Back", { fontSize: 17 });
}

export function drawEndScreen(ctx, ui, now) {
  const battle = ui.battle;
  const victory = battle.over === "victory";
  drawDesertBackdrop(ctx, now);
  panel(ctx, 290, 70, 700, 640, "rgba(35,32,74,0.97)");
  ctx.textAlign = "center";
  ctx.fillStyle = victory ? COLORS.gold : COLORS.red;
  ctx.font = "bold 54px Georgia, serif";
  ctx.fillText(victory ? "★ CHAPTER CLEAR ★" : "THE CARAVAN FALLS", LAYOUT.width / 2, 150);
  ctx.fillStyle = COLORS.ink;
  ctx.font = "18px Georgia, serif";
  ctx.fillText(battle.chapter.title, LAYOUT.width / 2, 186);
  ctx.fillStyle = COLORS.dim;
  ctx.font = "15.5px Georgia, serif";
  ctx.fillText(victory
    ? (battle.chapterIndex >= 2 ? "Qasr is defeated. The white dunes are open — the caravan crosses free!" : "The road ahead is clear. Water, shade, and one more chapter.")
    : "The raiders take the salt this time. Regroup and try the crossing again.", LAYOUT.width / 2, 216);

  ctx.fillStyle = COLORS.ink;
  ctx.font = "bold 17px Georgia, serif";
  ctx.fillText(`Rounds: ${battle.round}    Enemies defeated: ${battle.stats.kills}    Damage dealt: ${battle.stats.damageDealt}    Healing: ${battle.stats.heals}`,
    LAYOUT.width / 2, 256);

  ctx.fillStyle = COLORS.gold;
  ctx.font = "bold 19px Georgia, serif";
  ctx.fillText("HERO REPORT — XP EARNED", LAYOUT.width / 2, 300);
  const heroes = battle.units.filter((u) => u.team === "player");
  heroes.forEach((hero, i) => {
    const y = 336 + i * 52;
    const gain = battle.xpGains.find((g) => g.unitId === hero.id);
    portrait(ctx, ui, hero, 400, y, 0.85);
    ctx.textAlign = "left";
    ctx.fillStyle = "#fff";
    ctx.font = "bold 18px Georgia, serif";
    ctx.fillText(`${hero.name} · ${classOf(hero).name}`, 440, y + 2);
    ctx.font = "15px Georgia, serif";
    ctx.fillStyle = hero.alive ? COLORS.dim : COLORS.red;
    ctx.fillText(hero.alive ? `HP ${hero.hp}/${hero.maxHp}` : "Fallen — returns next chapter at half HP", 440, y + 24);
    ctx.textAlign = "right";
    ctx.fillStyle = COLORS.teal;
    ctx.font = "bold 17px Georgia, serif";
    ctx.fillText(`+${gain ? gain.xp : 0} XP`, 820, y + 2);
    ctx.fillStyle = gain && gain.levels ? "#ffd23e" : COLORS.dim;
    ctx.fillText(gain && gain.levels ? `LEVEL UP → ${hero.level}!` : `Lv ${hero.level}`, 820, y + 24);
  });

  const isLast = battle.chapterIndex >= CHAPTERS.length - 1;
  if (victory && !isLast) {
    button(ctx, ui, "next-chapter", LAYOUT.width / 2 - 250, 616, 300, 56, "▶ Next Chapter", { primary: true, fontSize: 20 });
    button(ctx, ui, "roster", LAYOUT.width / 2 + 66, 616, 184, 56, "Roster", { fontSize: 17 });
  } else if (victory && isLast) {
    button(ctx, ui, "roster", LAYOUT.width / 2 - 250, 616, 300, 56, "★ Campaign Complete — Roster", { primary: true, fontSize: 18 });
    button(ctx, ui, "title", LAYOUT.width / 2 + 66, 616, 184, 56, "Title", { fontSize: 17 });
  } else {
    button(ctx, ui, "retry", LAYOUT.width / 2 - 250, 616, 300, 56, "↻ Retry Chapter", { primary: true, fontSize: 20 });
    button(ctx, ui, "title", LAYOUT.width / 2 + 66, 616, 184, 56, "Title", { fontSize: 17 });
  }
}

export function drawHelpOverlay(ctx, ui) {
  ctx.fillStyle = "rgba(16,14,38,0.78)";
  ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.height);
  panel(ctx, 240, 60, 800, 680, "rgba(35,32,74,0.98)");
  ctx.textAlign = "center";
  ctx.fillStyle = COLORS.gold;
  ctx.font = "bold 36px Georgia, serif";
  ctx.fillText("HOW TO PLAY", LAYOUT.width / 2, 118);
  const rows = [
    ["Turn order", "Every unit acts once per round, fastest first — see the portraits up top."],
    ["Move", "Click a teal tile. The white path shows the route and its movement cost."],
    ["Attack", "Red tiles are your attack range. Click a foe to see the exact forecast, click again to strike."],
    ["Abilities", "Pierce, Volley, Mend, Venom Flask, Bulwark, Dive — each on a cooldown."],
    ["Terrain", "Palms and forts give cover, dunes slow you, water blocks all but the Skyrider,"],
    ["", "lookout rock extends ranged attacks. Hover any tile to inspect it."],
    ["Danger zone", "Press D to paint every tile enemies can hit next turn in purple."],
    ["Undo", "Press U after moving (before acting) to take the move back."],
    ["Statuses", "Poison/burn tick each turn, stun skips a turn, shield absorbs damage."],
    ["Campaign", "3 chapters: rout, seize the fort, defeat Qasr. XP/levels carry over;"],
    ["", "fallen heroes return next chapter at half HP."],
    ["Keys", "WASD/arrows + Enter · Space wait · Tab next target · Esc cancel/pause · M mute."],
  ];
  ctx.textAlign = "left";
  rows.forEach(([key, text], i) => {
    const y = 162 + i * 40;
    ctx.fillStyle = COLORS.teal;
    ctx.font = "bold 17px Georgia, serif";
    ctx.fillText(key, 300, y);
    ctx.fillStyle = COLORS.ink;
    ctx.font = "16.5px Georgia, serif";
    ctx.fillText(text, 452, y);
  });
  button(ctx, ui, "close-help", LAYOUT.width / 2 - 110, 656, 220, 52, "Back to Battle", { primary: true, fontSize: 18 });
}

export function drawPauseOverlay(ctx, ui) {
  ctx.fillStyle = "rgba(16,14,38,0.72)";
  ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.height);
  panel(ctx, 440, 230, 400, 330, "rgba(35,32,74,0.98)");
  ctx.textAlign = "center";
  ctx.fillStyle = COLORS.gold;
  ctx.font = "bold 42px Georgia, serif";
  ctx.fillText("PAUSED", LAYOUT.width / 2, 306);
  button(ctx, ui, "resume", LAYOUT.width / 2 - 140, 340, 280, 52, "▶ Resume", { primary: true, fontSize: 19 });
  button(ctx, ui, "help", LAYOUT.width / 2 - 140, 404, 280, 52, "How to Play", { fontSize: 17 });
  button(ctx, ui, "title", LAYOUT.width / 2 - 140, 468, 280, 52, "Abandon to Title", { fontSize: 17 });
}

export function drawBanner(ctx, ui, now) {
  if (!ui.banner || now > ui.banner.until) return;
  const remain = ui.banner.until - now;
  ctx.globalAlpha = Math.min(1, remain / 300);
  ctx.fillStyle = "rgba(28,24,64,0.92)";
  ctx.beginPath(); ctx.roundRect(240, 300, 800, 92, 14); ctx.fill();
  ctx.strokeStyle = COLORS.gold; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.textAlign = "center";
  ctx.fillStyle = COLORS.gold;
  ctx.font = "bold 34px Georgia, serif";
  ctx.fillText(ui.banner.title, LAYOUT.width / 2, 342);
  ctx.fillStyle = COLORS.ink;
  ctx.font = "17px Georgia, serif";
  ctx.fillText(ui.banner.sub || "", LAYOUT.width / 2, 372);
  ctx.globalAlpha = 1;
}
