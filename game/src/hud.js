// hud.js — every panel and screen around the board: the big-portrait
// turn-order bar, unit card, combat forecast (flank/relic lines), action
// buttons, battle log, minimap, title / roster / relic-draft / victory /
// defeat / help screens.

import { ABILITIES, BOARD_H, BOARD_W, DIFFICULTIES, terrainAt } from "./data.js";
import { CHAPTERS } from "./chapters.js";
import { CLASSES, classOf, livingTeam, unitById } from "./state.js";
import { comboLabel } from "./combos.js";
import { RELICS, relicSummary } from "./relics.js";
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

// Top strip: title, chapter, and BIG initiative portraits (~56px) with
// NOW marker, speed badge, class icon and HP mini-bar on every unit.
export function drawTopBar(ctx, ui) {
  const battle = ui.battle;
  panel(ctx, 8, 6, LAYOUT.width - 16, 84);
  ctx.textAlign = "left";
  ctx.fillStyle = COLORS.gold;
  ctx.font = "bold 20px Georgia, serif";
  ctx.fillText("SALTROAD TACTICS II", 18, 32);
  ctx.fillStyle = COLORS.ink;
  ctx.font = "bold 13.5px Georgia, serif";
  ctx.fillText(battle.chapter.title.replace(/^Chapter \d+ — /, "Ch. " + (battle.chapterIndex + 1) + " · "), 18, 54);
  ctx.fillStyle = COLORS.dim;
  ctx.font = "12.5px Georgia, serif";
  ctx.fillText(`TURN ORDER · Round ${battle.round} · fastest first`, 18, 74);

  const order = battle.order.map((id) => unitById(battle, id)).filter(Boolean);
  const startX = 246;
  const step = Math.min(64, (LAYOUT.width - startX - 168) / Math.max(1, order.length));
  order.forEach((unit, i) => {
    const cx = startX + i * step + step / 2;
    const cy = 50;
    const isCurrent = ui.currentId === unit.id;
    if (isCurrent) {
      ctx.fillStyle = "rgba(255,210,62,0.28)";
      ctx.beginPath(); ctx.roundRect(cx - 30, 8, 60, 78, 9); ctx.fill();
      ctx.strokeStyle = "#ffd23e"; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = "#ffd23e";
      ctx.font = "bold 12px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText("▼ NOW", cx, 20);
    }
    ctx.save();
    if (!unit.alive || unit.acted) ctx.globalAlpha = 0.35;
    portrait(ctx, ui, unit, cx, cy, 1.14);
    ctx.restore();
    // Speed badge + class icon badge.
    ctx.fillStyle = "#1c1a3a";
    ctx.beginPath(); ctx.arc(cx + 21, cy + 20, 10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#ffd98a"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = "#ffd98a";
    ctx.font = "bold 10.5px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(String(unit.spd), cx + 21, cy + 23.5);
    ctx.fillStyle = classOf(unit).color;
    ctx.beginPath(); ctx.arc(cx - 21, cy + 20, 9.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#ffffff"; ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 10px Georgia, serif";
    ctx.fillText(classOf(unit).icon, cx - 21, cy + 23.5);
    // HP mini-bar.
    ctx.fillStyle = "rgba(0,0,0,0.65)";
    ctx.fillRect(cx - 22, 80, 44, 5);
    ctx.fillStyle = unit.hp / unit.maxHp > 0.35 ? COLORS.green : COLORS.red;
    ctx.fillRect(cx - 22, 80, 44 * Math.max(0, unit.hp / unit.maxHp), 5);
  });

  const heroes = livingTeam(battle, "player").filter((u) => !classOf(u).passive).length;
  const foes = livingTeam(battle, "enemy").length;
  ctx.textAlign = "right";
  ctx.font = "bold 18px Georgia, serif";
  ctx.fillStyle = "#7ad3e0";
  ctx.fillText(`Caravan ${heroes}`, LAYOUT.width - 20, 32);
  ctx.fillStyle = "#ff9a8a";
  ctx.fillText(`Raiders ${foes}`, LAYOUT.width - 20, 56);
  ctx.fillStyle = COLORS.dim;
  ctx.font = "12.5px Georgia, serif";
  ctx.fillText(ui.campaign.difficulty.name + " difficulty", LAYOUT.width - 20, 76);
}

// Right-hand panel: objective, relics, selected unit, forecast, terrain.
export function drawSidePanel(ctx, ui) {
  const battle = ui.battle;
  const { panelX: x, panelY: y, panelW: w, panelH: h } = LAYOUT;
  panel(ctx, x, y, w, h);
  let cy = y + 12;

  ctx.textAlign = "left";
  ctx.fillStyle = COLORS.gold;
  ctx.font = "bold 16px Georgia, serif";
  ctx.fillText("★ OBJECTIVE", x + 16, cy + 14);
  ctx.fillStyle = COLORS.ink;
  ctx.font = "15px Georgia, serif";
  cy += 20 + wrapText(ctx, battle.chapter.objective, x + 16, cy + 36, w - 32, 19) * 19;
  ctx.fillStyle = "#e8c87a";
  ctx.font = "bold 13px Georgia, serif";
  ctx.fillText("RELICS: " + relicSummary(ui.campaign), x + 16, cy + 16);
  cy += 24;

  const unit = ui.displayUnit;
  if (unit) cy = drawUnitCard(ctx, ui, unit, x + 12, cy + 4, w - 24);

  if (ui.forecast) {
    cy = drawForecast(ctx, ui, x + 12, cy + 8, w - 24);
  } else if (ui.hoverTile) {
    cy = drawTerrainInfo(ctx, ui, x + 12, cy + 8, w - 24);
    if (ui.showIntents && ui.intents && ui.intents.length) {
      cy = drawIntentSummary(ctx, ui, x + 12, cy + 8, w - 24);
    }
  }

  drawActionButtons(ctx, ui, x + 12, y + h - 112, w - 24);
}

function drawUnitCard(ctx, ui, unit, x, y, w) {
  const cls = classOf(unit);
  ctx.fillStyle = "rgba(255,255,255,0.06)";
  ctx.beginPath(); ctx.roundRect(x, y, w, 112, 8); ctx.fill();
  ctx.strokeStyle = unit.team === "player" ? "#0a7a8c" : "#b02a2a";
  ctx.lineWidth = 2; ctx.stroke();
  portrait(ctx, ui, unit, x + 44, y + 44, 1.3);
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 24px Georgia, serif";
  ctx.fillText(`${unit.name} · ${cls.name}`, x + 90, y + 32);
  ctx.fillStyle = COLORS.gold;
  ctx.font = "bold 14.5px Georgia, serif";
  ctx.fillText(`Lv ${unit.level}${unit.team === "player" && !cls.passive ? ` · XP ${unit.xp}` : ""} · ${cls.weapon}`, x + 90, y + 54);
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.fillRect(x + 90, y + 63, w - 116, 14);
  ctx.fillStyle = unit.hp / unit.maxHp > 0.35 ? COLORS.green : COLORS.red;
  ctx.fillRect(x + 90, y + 63, (w - 116) * Math.max(0, unit.hp / unit.maxHp), 14);
  ctx.fillStyle = "#fff";
  ctx.font = "bold 12.5px Georgia, serif";
  ctx.fillText(`HP ${unit.hp}/${unit.maxHp}`, x + 96, y + 74.5);
  ctx.fillStyle = COLORS.ink;
  ctx.font = "bold 16px Georgia, serif";
  const range = cls.range[0] === cls.range[1] ? cls.range[0] : `${cls.range[0]}–${cls.range[1]}`;
  ctx.fillText(`ATK ${unit.atk}   DEF ${unit.def}   SPD ${unit.spd}   MOVE ${unit.move}   RANGE ${range}`, x + 16, y + 100);
  const statusText = unit.statuses.map((s) => `${s.kind} ${s.turns}t`).join(" · ");
  if (statusText) {
    ctx.fillStyle = "#ffb84d";
    ctx.font = "bold 13.5px Georgia, serif";
    ctx.fillText(statusText, x + 360, y + 100);
  }
  return y + 112;
}

function drawForecast(ctx, ui, x, y, w) {
  const fc = ui.forecast;
  const atk = fc.attacker, def = fc.defender;
  ctx.fillStyle = "rgba(184,84,46,0.20)";
  ctx.beginPath(); ctx.roundRect(x, y, w, 168, 8); ctx.fill();
  ctx.strokeStyle = "#e08a5a"; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.textAlign = "left";
  ctx.fillStyle = COLORS.gold;
  ctx.font = "bold 15.5px Georgia, serif";
  const abilityName = fc.abilityId ? ABILITIES[fc.abilityId].name + " — " : "";
  ctx.fillText(`COMBAT FORECAST · ${abilityName}click foe again / Enter to strike`, x + 14, y + 23);

  portrait(ctx, ui, atk, x + 48, y + 66, 1.15);
  portrait(ctx, ui, def, x + w - 48, y + 66, 1.15);
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff";
  ctx.font = `bold ${atk.name.length > 10 ? 13.5 : 17}px Georgia, serif`;
  ctx.fillText(atk.name, x + 48, y + 112);
  ctx.font = `bold ${def.name.length > 12 ? 12 : def.name.length > 10 ? 13.5 : 17}px Georgia, serif`;
  ctx.fillText(def.name, x + w - 48, y + 112);
  ctx.font = "13.5px Georgia, serif";
  ctx.fillStyle = COLORS.dim;
  ctx.fillText(`HP ${atk.hp}/${atk.maxHp}`, x + 48, y + 130);
  ctx.fillText(`HP ${def.hp}/${def.maxHp}`, x + w - 48, y + 130);
  ctx.fillStyle = COLORS.gold;
  ctx.font = "bold 12.5px Georgia, serif";
  ctx.fillText(fc.defenderTerrain.name, x + w - 48, y + 148);

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 40px Georgia, serif";
  ctx.fillText(`${fc.damage} dmg`, x + w / 2, y + 62);
  ctx.font = "bold 18px Georgia, serif";
  ctx.fillStyle = fc.hitChance >= 80 ? COLORS.green : fc.hitChance >= 60 ? "#ffb84d" : COLORS.red;
  ctx.fillText(`${fc.hitChance}% hit · ${fc.critChance}% crit (×1.6)`, x + w / 2, y + 88);
  const combo = comboLabel(fc.combo);
  ctx.font = "bold 15.5px Georgia, serif";
  if (combo) {
    ctx.fillStyle = "#ffd23e";
    ctx.fillText("⇄ " + combo, x + w / 2, y + 112);
  }
  ctx.font = "bold 15.5px Georgia, serif";
  if (fc.kills) {
    ctx.fillStyle = "#ffd23e";
    ctx.fillText("★ LETHAL — this strike defeats " + def.name + " ★", x + w / 2, y + 136);
  } else if (fc.counter) {
    ctx.fillStyle = "#ff9a8a";
    ctx.fillText(`Counter: ${fc.counter.damage} dmg at ${fc.counter.hitChance}% hit`, x + w / 2, y + 136);
  } else {
    ctx.fillStyle = COLORS.green;
    ctx.fillText("No counterattack — safe strike", x + w / 2, y + 136);
  }
  ctx.fillStyle = COLORS.dim;
  ctx.font = "12.5px Georgia, serif";
  ctx.fillText("Forecast is exact: flank, pincer, relics, terrain and aura included.", x + w / 2, y + 157);
  return y + 168;
}

function drawTerrainInfo(ctx, ui, x, y, w) {
  const t = ui.hoverTile;
  const terrain = terrainAt(ui.battle.chapter, t.x, t.y);
  const occupant = ui.battle.units.find((u) => u.alive && u.x === t.x && u.y === t.y);
  ctx.fillStyle = "rgba(255,255,255,0.06)";
  ctx.beginPath(); ctx.roundRect(x, y, w, 80, 8); ctx.fill();
  ctx.textAlign = "left";
  ctx.fillStyle = COLORS.gold;
  ctx.font = "bold 16.5px Georgia, serif";
  ctx.fillText(`${terrain.name}  (${t.x + 1},${t.y + 1})`, x + 14, y + 25);
  ctx.fillStyle = COLORS.ink;
  ctx.font = "14.5px Georgia, serif";
  wrapText(ctx, terrain.blurb + (occupant ? `  Occupied by ${occupant.name} (${classOf(occupant).name}).` : ""), x + 14, y + 48, w - 28, 18);
  return y + 80;
}

// The three most dangerous telegraphed intents, spelled out.
function drawIntentSummary(ctx, ui, x, y, w) {
  const sorted = [...ui.intents].sort((a, b) => (b.lethal - a.lethal) || (b.damage - a.damage));
  ctx.fillStyle = "rgba(176,42,42,0.16)";
  ctx.beginPath(); ctx.roundRect(x, y, w, 92, 8); ctx.fill();
  ctx.strokeStyle = "#ff9a8a"; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.textAlign = "left";
  ctx.fillStyle = "#ff9a8a";
  ctx.font = "bold 15px Georgia, serif";
  ctx.fillText("ENEMY INTENT — what raiders plan next", x + 14, y + 23);
  ctx.fillStyle = COLORS.ink;
  ctx.font = "14.5px Georgia, serif";
  sorted.slice(0, 3).forEach((intent, i) => {
    const unit = unitById(ui.battle, intent.unitId);
    const line = intent.action === "attack" && intent.targetName
      ? `${unit.name} → ${intent.targetName} for ${intent.damage} (${intent.hitChance}%)${intent.lethal ? " — LETHAL!" : ""}`
      : `${unit.name} is advancing`;
    ctx.fillText(line, x + 14, y + 47 + i * 19);
  });
  return y + 92;
}

function drawActionButtons(ctx, ui, x, y, w) {
  const unit = ui.currentUnit;
  ctx.textAlign = "left";
  ctx.fillStyle = COLORS.dim;
  ctx.font = "bold 13.5px Georgia, serif";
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
      button(ctx, ui, "confirm-attack", restX, y, bw, 40, "STRIKE!", { primary: true });
    }
  }
  const by = y + 50;
  button(ctx, ui, "wait", x, by, bw, 40, "Wait / End Turn (Space)", { fontSize: 14 });
  button(ctx, ui, "undo", x + bw + 8, by, bw, 40, "Undo Move (U)", { disabled: !ui.canUndo, fontSize: 14 });
  button(ctx, ui, "danger", x + 2 * (bw + 8), by, bw, 40,
    `Danger Zone ${ui.showDanger ? "ON" : "OFF"} (D)`, { primary: ui.showDanger, fontSize: 14 });
}

// Bottom strip: battle log, legend, minimap and system buttons.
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

  const lx = 690;
  ctx.font = "bold 13px Georgia, serif";
  ctx.fillStyle = COLORS.gold;
  ctx.fillText("LEGEND", lx, y + 22);
  const legend = [
    ["rgba(20,150,170,0.7)", "move range"],
    ["rgba(215,48,49,0.7)", "attack range"],
    ["rgba(140,40,160,0.7)", "danger zone (D)"],
    ["rgba(46,180,90,0.7)", "heal range"],
  ];
  legend.forEach(([color, label], i) => {
    const ly = y + 32 + i * 20;
    ctx.fillStyle = color;
    ctx.fillRect(lx, ly, 16, 13);
    ctx.strokeStyle = "rgba(255,255,255,0.5)"; ctx.strokeRect(lx, ly, 16, 13);
    ctx.fillStyle = COLORS.ink;
    ctx.font = "13px Georgia, serif";
    ctx.fillText(label, lx + 22, ly + 11);
  });
  ctx.fillStyle = COLORS.dim;
  ctx.font = "12.5px Georgia, serif";
  ctx.fillText(">Y 7 = enemy intent (I)", lx, y + 128);
  ctx.fillText("⇄ flank: ally opposite = +3 dmg", lx, y + 146);

  drawMinimap(ctx, ui, 880, y + 14);
  const bx = 1086;
  button(ctx, ui, "intents", bx, y + 16, 172, 38, `Enemy Intent ${ui.showIntents ? "ON" : "OFF"} (I)`, { primary: ui.showIntents, fontSize: 14 });
  button(ctx, ui, "help", bx, y + 62, 82, 38, "Help (H)", { fontSize: 14 });
  button(ctx, ui, "sound", bx + 90, y + 62, 82, 38, isMuted() ? "Sound Off" : "Sound On", { fontSize: 14 });
  button(ctx, ui, "pause", bx, y + 108, 82, 38, "Pause", { fontSize: 14 });
  button(ctx, ui, "title", bx + 90, y + 108, 82, 38, "Title", { fontSize: 14 });
}

function drawMinimap(ctx, ui, x, y) {
  const cell = 12;
  ctx.fillStyle = COLORS.gold;
  ctx.font = "bold 13px Georgia, serif";
  ctx.textAlign = "left";
  ctx.fillText("MAP", x, y + 10);
  const my = y + 16;
  const colors = { sand: "#e8cf92", road: "#e8e2d0", dune: "#dfb96a", palm: "#5da86e", water: "#2a9db0", fort: "#c96f4a", ruins: "#cbb98f", rock: "#9a7b5f", glass: "#7fb8d8" };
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
  const sun = ctx.createRadialGradient(1080, 130, 10, 1080, 130, 150);
  sun.addColorStop(0, "rgba(255,250,220,1)");
  sun.addColorStop(0.35, "rgba(255,225,150,0.9)");
  sun.addColorStop(1, "rgba(255,210,120,0)");
  ctx.fillStyle = sun;
  ctx.fillRect(880, 0, 400, 340);
  ctx.fillStyle = "#fff6d8";
  ctx.beginPath(); ctx.arc(1080, 130, 52, 0, Math.PI * 2); ctx.fill();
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
  ctx.lineWidth = 5;
  ctx.strokeStyle = ctx.fillStyle;
  for (const [lx, bend] of [[-26, -4], [-16, 3], [18, 3], [28, -4]]) {
    ctx.beginPath();
    ctx.moveTo(lx, 8);
    ctx.lineTo(lx + bend, 24);
    ctx.lineTo(lx + bend - 2, 42);
    ctx.stroke();
  }
  ctx.beginPath(); ctx.ellipse(0, 0, 36, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(-14, -13, 13, 10, 0, Math.PI, 0); ctx.fill();
  ctx.beginPath(); ctx.ellipse(12, -13, 12, 10, 0, Math.PI, 0); ctx.fill();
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
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-35, -4);
  ctx.quadraticCurveTo(-44, 8, -41, 22);
  ctx.stroke();
  ctx.fillRect(-4, -26, 16, 13);
  ctx.restore();
}

export function drawTitleScreen(ctx, ui, now) {
  drawDesertBackdrop(ctx, now);
  ctx.textAlign = "center";
  ctx.fillStyle = "#4a2a12";
  ctx.font = "bold 88px Georgia, serif";
  ctx.fillText("SALTROAD", LAYOUT.width / 2, 158);
  ctx.fillText("TACTICS II", LAYOUT.width / 2, 250);
  ctx.fillStyle = "#8a4a1f";
  ctx.font = "italic bold 27px Georgia, serif";
  ctx.fillText("— Five Roads of the White Dunes —", LAYOUT.width / 2, 296);
  ctx.fillStyle = "#5d3a1a";
  ctx.font = "18px Georgia, serif";
  ctx.fillText("Six caravan guards, five chapters: rout, seize, slay the warlord, defend the wagons,", LAYOUT.width / 2, 336);
  ctx.fillText("and shatter the Glass King. Flanking, relic drafts, telegraphed enemy intent.", LAYOUT.width / 2, 362);

  const cleared = ui.campaign.cleared.length;
  button(ctx, ui, "start", LAYOUT.width / 2 - 190, 392, 380, 58,
    cleared > 0 ? `▶ Continue — Chapter ${Math.min(5, cleared + 1)}` : "▶ Begin the Crossing", { primary: true, fontSize: 22 });
  button(ctx, ui, "roster", LAYOUT.width / 2 - 190, 462, 184, 50, "Heroes & Chapters", { fontSize: 16 });
  button(ctx, ui, "help", LAYOUT.width / 2 + 6, 462, 184, 50, "How to Play (H)", { fontSize: 16 });

  ctx.fillStyle = "#5d3a1a";
  ctx.font = "15px Georgia, serif";
  ctx.fillText("Difficulty:", LAYOUT.width / 2 - 210, 554);
  Object.values(DIFFICULTIES).forEach((d, i) => {
    button(ctx, ui, "difficulty:" + d.id, LAYOUT.width / 2 - 140 + i * 140, 528, 128, 42, d.name,
      { primary: ui.campaign.difficulty.id === d.id, fontSize: 15 });
  });
  ctx.fillText(ui.campaign.difficulty.blurb, LAYOUT.width / 2, 598);
  ctx.font = "13.5px Georgia, serif";
  ctx.fillStyle = "rgba(90,50,25,0.8)";
  ctx.fillText("Keyboard + mouse · no downloads · sound on first click (M to mute)", LAYOUT.width / 2, 770);
}

export function drawRosterScreen(ctx, ui, now) {
  drawDesertBackdrop(ctx, now);
  panel(ctx, 24, 24, LAYOUT.width - 48, LAYOUT.height - 48, "rgba(35,32,74,0.96)");
  ctx.textAlign = "center";
  ctx.fillStyle = COLORS.gold;
  ctx.font = "bold 36px Georgia, serif";
  ctx.fillText("THE CARAVAN GUARD — 6 HEROES · 5 CHAPTERS", LAYOUT.width / 2, 74);
  ctx.fillStyle = COLORS.dim;
  ctx.font = "15.5px Georgia, serif";
  ctx.fillText("Six heroes, six jobs, twelve abilities. XP, levels and drafted relics carry between chapters.", LAYOUT.width / 2, 100);

  const cardW = 196, gap = 10, startX = (LAYOUT.width - (cardW * 6 + gap * 5)) / 2;
  ui.campaign.heroes.forEach((roster, i) => {
    const cls = CLASSES[roster.classId];
    const x = startX + i * (cardW + gap), y = 118;
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    ctx.beginPath(); ctx.roundRect(x, y, cardW, 318, 10); ctx.fill();
    ctx.strokeStyle = cls.color; ctx.lineWidth = 3; ctx.stroke();
    const ghost = { classId: roster.classId, team: "player", level: roster.level, hp: cls.hp, maxHp: cls.hp, statuses: [], acted: false };
    drawUnit(ctx, { currentId: -1, selectedId: -1, anim: null, lunges: new Map(), deaths: new Map() },
      ghost, now, { at: { px: x + cardW / 2, py: y + 74 }, scale: 1.65, portrait: true });
    ctx.textAlign = "center";
    ctx.fillStyle = "#fff";
    ctx.font = "bold 23px Georgia, serif";
    ctx.fillText(roster.name, x + cardW / 2, y + 144);
    ctx.fillStyle = COLORS.gold;
    ctx.font = "bold 15.5px Georgia, serif";
    ctx.fillText(`${cls.icon} ${cls.name} · Lv ${roster.level}${roster.fallen ? " · recovering" : ""}`, x + cardW / 2, y + 168);
    ctx.fillStyle = COLORS.ink;
    ctx.font = "bold 14px Georgia, serif";
    const range = cls.range[0] === cls.range[1] ? cls.range[0] : `${cls.range[0]}–${cls.range[1]}`;
    ctx.fillText(`HP ${cls.hp} · ATK ${cls.atk} · DEF ${cls.def}`, x + cardW / 2, y + 194);
    ctx.fillText(`SPD ${cls.spd} · MOVE ${cls.move} · RNG ${range}`, x + cardW / 2, y + 216);
    ctx.fillStyle = COLORS.teal;
    ctx.font = "bold 14px Georgia, serif";
    wrapText(ctx, cls.abilities.map((a) => ABILITIES[a].name).join(" + "), x + cardW / 2, y + 242, cardW - 16, 18);
    ctx.fillStyle = COLORS.dim;
    ctx.font = "13px Georgia, serif";
    wrapText(ctx, cls.blurb, x + cardW / 2, y + 272, cardW - 22, 17);
  });

  ctx.fillStyle = "#e8c87a";
  ctx.font = "bold 15.5px Georgia, serif";
  ctx.fillText("CARAVAN RELICS: " + relicSummary(ui.campaign), LAYOUT.width / 2, 466);

  ctx.fillStyle = COLORS.gold;
  ctx.font = "bold 19px Georgia, serif";
  ctx.fillText("CHAPTERS", LAYOUT.width / 2, 500);
  const chW = 236, chGap = 10, chStart = (LAYOUT.width - (chW * 5 + chGap * 4)) / 2;
  CHAPTERS.forEach((chapter, i) => {
    const x = chStart + i * (chW + chGap);
    const done = ui.campaign.cleared.includes(i);
    button(ctx, ui, "chapter:" + i, x, 512, chW, 52,
      `${done ? "✓ " : ""}${chapter.title.replace("Chapter ", "Ch. ")}`,
      { primary: ui.selectedChapter === i, fontSize: 13.5 });
    ctx.fillStyle = COLORS.dim;
    ctx.font = "12px Georgia, serif";
    wrapText(ctx, chapter.objective, x + chW / 2, 584, chW - 12, 15);
  });
  button(ctx, ui, "begin", LAYOUT.width / 2 - 190, 656, 240, 54, "▶ Deploy to Battle", { primary: true, fontSize: 19 });
  button(ctx, ui, "title", LAYOUT.width / 2 + 66, 656, 124, 54, "Back", { fontSize: 17 });
}

// Relic draft cards on the chapter-clear screen: pick one of three.
function drawRelicDraft(ctx, ui, y) {
  ctx.textAlign = "center";
  ctx.fillStyle = COLORS.gold;
  ctx.font = "bold 20px Georgia, serif";
  ctx.fillText(ui.relicChosen ? `★ RELIC CLAIMED: ${RELICS[ui.relicChosen].name} ★` : "★ DRAFT A CARAVAN RELIC — pick 1 of 3 ★", LAYOUT.width / 2, y);
  const cardW = 240, gap = 16, startX = (LAYOUT.width - (cardW * 3 + gap * 2)) / 2;
  ui.relicDraft.forEach((relic, i) => {
    const x = startX + i * (cardW + gap), cy = y + 14;
    const chosen = ui.relicChosen === relic.id;
    const hovered = ui.mouse.x >= x && ui.mouse.x <= x + cardW && ui.mouse.y >= cy && ui.mouse.y <= cy + 84;
    ctx.fillStyle = chosen ? "rgba(184,134,11,0.45)" : hovered && !ui.relicChosen ? "rgba(255,255,255,0.14)" : "rgba(255,255,255,0.07)";
    ctx.beginPath(); ctx.roundRect(x, cy, cardW, 84, 10); ctx.fill();
    ctx.strokeStyle = chosen ? "#ffd23e" : "#e8c87a";
    ctx.lineWidth = chosen ? 3.5 : 2;
    ctx.stroke();
    ctx.fillStyle = "#ffd98a";
    ctx.font = "bold 30px Georgia, serif";
    ctx.fillText(relic.icon, x + cardW / 2, cy + 36);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 17px Georgia, serif";
    ctx.fillText(relic.name, x + cardW / 2, cy + 58);
    ctx.fillStyle = COLORS.dim;
    ctx.font = "13px Georgia, serif";
    ctx.fillText(relic.blurb, x + cardW / 2, cy + 76);
    if (!ui.relicChosen) ui.buttons.push({ id: "relic:" + relic.id, x, y: cy, w: cardW, h: 84 });
  });
}

export function drawEndScreen(ctx, ui, now) {
  const battle = ui.battle;
  const victory = battle.over === "victory";
  drawDesertBackdrop(ctx, now);
  panel(ctx, 230, 36, 820, 728, "rgba(35,32,74,0.97)");
  ctx.textAlign = "center";
  ctx.fillStyle = victory ? COLORS.gold : COLORS.red;
  ctx.font = "bold 50px Georgia, serif";
  ctx.fillText(victory ? "★ CHAPTER CLEAR ★" : "THE CARAVAN FALLS", LAYOUT.width / 2, 102);
  ctx.fillStyle = COLORS.ink;
  ctx.font = "18px Georgia, serif";
  ctx.fillText(battle.chapter.title, LAYOUT.width / 2, 134);
  ctx.fillStyle = COLORS.dim;
  ctx.font = "15.5px Georgia, serif";
  const isLast = battle.chapterIndex >= CHAPTERS.length - 1;
  ctx.fillText(victory
    ? (isLast ? "The Glass King shatters. The white dunes are open — the caravan crosses free!" : "The road ahead is clear. Draft a relic, then roll on.")
    : "The raiders take the salt this time. Regroup and try the crossing again.", LAYOUT.width / 2, 160);

  ctx.fillStyle = COLORS.ink;
  ctx.font = "bold 17px Georgia, serif";
  ctx.fillText(`Rounds: ${battle.round}    Enemies defeated: ${battle.stats.kills}    Damage dealt: ${battle.stats.damageDealt}    Healing: ${battle.stats.heals}`,
    LAYOUT.width / 2, 192);

  ctx.fillStyle = COLORS.gold;
  ctx.font = "bold 18px Georgia, serif";
  ctx.fillText("HERO REPORT — XP EARNED", LAYOUT.width / 2, 228);
  const heroes = battle.units.filter((u) => u.team === "player" && u.rosterIndex !== undefined);
  heroes.forEach((hero, i) => {
    const y = 256 + i * 42;
    const gain = battle.xpGains.find((g) => g.unitId === hero.id);
    portrait(ctx, ui, hero, 360, y, 0.78);
    ctx.textAlign = "left";
    ctx.fillStyle = "#fff";
    ctx.font = "bold 17px Georgia, serif";
    ctx.fillText(`${hero.name} · ${classOf(hero).name}`, 398, y);
    ctx.font = "14.5px Georgia, serif";
    ctx.fillStyle = hero.alive ? COLORS.dim : COLORS.red;
    ctx.fillText(hero.alive ? `HP ${hero.hp}/${hero.maxHp}` : "Fallen — returns next chapter at half HP", 398, y + 20);
    ctx.textAlign = "right";
    ctx.fillStyle = COLORS.teal;
    ctx.font = "bold 16.5px Georgia, serif";
    ctx.fillText(`+${gain ? gain.xp : 0} XP`, 880, y);
    ctx.fillStyle = gain && gain.levels ? "#ffd23e" : COLORS.dim;
    ctx.fillText(gain && gain.levels ? `LEVEL UP → ${hero.level}!` : `Lv ${hero.level}`, 880, y + 20);
  });

  let buttonY = 560;
  if (victory && !isLast && ui.relicDraft && ui.relicDraft.length) {
    drawRelicDraft(ctx, ui, 528);
    buttonY = 656;
  } else {
    ctx.textAlign = "center";
    ctx.fillStyle = "#e8c87a";
    ctx.font = "bold 15px Georgia, serif";
    ctx.fillText("CARAVAN RELICS: " + relicSummary(ui.campaign), LAYOUT.width / 2, 540);
  }

  if (victory && !isLast) {
    button(ctx, ui, "next-chapter", LAYOUT.width / 2 - 250, buttonY, 300, 56,
      ui.relicDraft && ui.relicDraft.length && !ui.relicChosen ? "Pick a relic first ↑" : "▶ Next Chapter",
      { primary: true, fontSize: 20, disabled: Boolean(ui.relicDraft && ui.relicDraft.length && !ui.relicChosen) });
    button(ctx, ui, "roster", LAYOUT.width / 2 + 66, buttonY, 184, 56, "Roster", { fontSize: 17 });
  } else if (victory && isLast) {
    button(ctx, ui, "roster", LAYOUT.width / 2 - 250, buttonY, 300, 56, "★ Campaign Complete — Roster", { primary: true, fontSize: 18 });
    button(ctx, ui, "title", LAYOUT.width / 2 + 66, buttonY, 184, 56, "Title", { fontSize: 17 });
  } else {
    button(ctx, ui, "retry", LAYOUT.width / 2 - 250, buttonY, 300, 56, "↻ Retry Chapter", { primary: true, fontSize: 20 });
    button(ctx, ui, "title", LAYOUT.width / 2 + 66, buttonY, 184, 56, "Title", { fontSize: 17 });
  }
}

export function drawHelpOverlay(ctx, ui) {
  ctx.fillStyle = "rgba(16,14,38,0.78)";
  ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.height);
  panel(ctx, 220, 44, 840, 712, "rgba(35,32,74,0.98)");
  ctx.textAlign = "center";
  ctx.fillStyle = COLORS.gold;
  ctx.font = "bold 36px Georgia, serif";
  ctx.fillText("HOW TO PLAY", LAYOUT.width / 2, 102);
  const rows = [
    ["Turn order", "Every unit acts once per round, fastest first — big portraits up top."],
    ["Move", "Click a teal tile. The white path shows the route and its movement cost."],
    ["Attack", "Red tiles are your attack range. Click a foe for the exact forecast, again to strike."],
    ["Flanking", "Ally on the foe's opposite side: +3 damage, +10 hit. Extra allies: pincer +1 each."],
    ["Enemy intent", "Press I: badges show each raider's planned target and damage. D = danger zone."],
    ["Abilities", "Pierce, Volley, Mend, Venom, Bulwark, Dive, Sandstorm, Dune Wall — on cooldowns."],
    ["Relics", "Clear a chapter, draft 1 of 3 caravan relics. They stack all campaign."],
    ["Terrain", "Palms/forts cover, dunes slow, glass +20 avoid, water blocks all but the Skyrider,"],
    ["", "lookout rock extends ranged attacks. Hover any tile to inspect it."],
    ["Undo", "Press U after moving (before acting) to take the move back."],
    ["Statuses", "Poison/burn tick, stun skips a turn, blind cuts hit, shield absorbs damage."],
    ["Campaign", "5 chapters: rout, seize, warlord, defend the wagons, Glass King."],
    ["", "XP/levels/relics carry over; fallen heroes return at half HP."],
    ["Keys", "WASD/arrows + Enter · Space wait · Tab target · Esc cancel/pause · M mute."],
  ];
  ctx.textAlign = "left";
  rows.forEach(([key, text], i) => {
    const y = 146 + i * 38;
    ctx.fillStyle = COLORS.teal;
    ctx.font = "bold 16.5px Georgia, serif";
    ctx.fillText(key, 272, y);
    ctx.fillStyle = COLORS.ink;
    ctx.font = "16px Georgia, serif";
    ctx.fillText(text, 430, y);
  });
  button(ctx, ui, "close-help", LAYOUT.width / 2 - 110, 682, 220, 52, "Back to Battle", { primary: true, fontSize: 18 });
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
  ctx.beginPath(); ctx.roundRect(240, 320, 800, 92, 14); ctx.fill();
  ctx.strokeStyle = COLORS.gold; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.textAlign = "center";
  ctx.fillStyle = COLORS.gold;
  ctx.font = "bold 34px Georgia, serif";
  ctx.fillText(ui.banner.title, LAYOUT.width / 2, 362);
  ctx.fillStyle = COLORS.ink;
  ctx.font = "17px Georgia, serif";
  ctx.fillText(ui.banner.sub || "", LAYOUT.width / 2, 392);
  ctx.globalAlpha = 1;
}
