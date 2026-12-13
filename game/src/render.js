// render.js — canvas drawing of the battlefield: terrain tiles, range
// overlays, path previews, intent badges and the hand-drawn unit sprites
// for all fourteen classes (6 heroes, 8 raiders, the salt wagon).

import { BOARD_W, BOARD_H, terrainAt } from "./data.js";
import { classOf } from "./state.js";
import { tileKey } from "./pathfinding.js";

export const LAYOUT = {
  width: 1280, height: 800,
  boardX: 12, boardY: 96, tile: 52,
  panelX: 696, panelY: 96, panelW: 572, panelH: 520,
  bottomY: 624,
};

export function tileCenter(x, y) {
  return {
    px: LAYOUT.boardX + x * LAYOUT.tile + LAYOUT.tile / 2,
    py: LAYOUT.boardY + y * LAYOUT.tile + LAYOUT.tile / 2,
  };
}

export function pixelToTile(px, py) {
  const x = Math.floor((px - LAYOUT.boardX) / LAYOUT.tile);
  const y = Math.floor((py - LAYOUT.boardY) / LAYOUT.tile);
  if (x < 0 || y < 0 || x >= BOARD_W || y >= BOARD_H) return null;
  return { x, y };
}

// Deterministic per-tile speckle so the sand does not shimmer between frames.
function tileHash(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const SAND = ["#f2d492", "#eecf8b", "#f5daa0", "#ecd086"];

function drawTerrainTile(ctx, battle, x, y) {
  const { boardX, boardY, tile } = LAYOUT;
  const px = boardX + x * tile, py = boardY + y * tile;
  const terrain = terrainAt(battle.chapter, x, y);
  ctx.fillStyle = SAND[Math.floor(tileHash(x, y, 1) * SAND.length)];
  ctx.fillRect(px, py, tile, tile);
  ctx.fillStyle = "rgba(180,130,60,0.35)";
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(px + 4 + tileHash(x, y, i + 2) * (tile - 8), py + 4 + tileHash(x, y, i + 9) * (tile - 8), 2.4, 2.4);
  }
  ctx.save();
  ctx.translate(px, py);
  switch (terrain.key) {
    case "road": {
      ctx.fillStyle = "#e8e2d0";
      ctx.fillRect(3, 3, tile - 6, tile - 6);
      ctx.fillStyle = "#cfc6ac";
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.ellipse(11 + i * 15, 13 + (i % 2) * 24, 7, 5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case "dune": {
      ctx.fillStyle = "#e3b96a";
      ctx.beginPath();
      ctx.moveTo(2, tile - 4);
      ctx.quadraticCurveTo(tile * 0.45, 6, tile - 2, tile - 10);
      ctx.lineTo(tile - 2, tile - 4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(160,105,40,0.7)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(6, tile - 14);
      ctx.quadraticCurveTo(tile * 0.45, 14, tile - 8, tile - 18);
      ctx.stroke();
      break;
    }
    case "palm": {
      ctx.fillStyle = "rgba(46,125,80,0.25)";
      ctx.beginPath(); ctx.arc(tile / 2, tile / 2, 23, 0, Math.PI * 2); ctx.fill();
      for (const [ox, oy, s] of [[17, 32, 1], [34, 28, 0.8]]) {
        ctx.strokeStyle = "#8a5a33";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(ox, oy + 14);
        ctx.quadraticCurveTo(ox + 3, oy, ox + 6, oy - 12 * s);
        ctx.stroke();
        ctx.strokeStyle = "#2e8b57";
        ctx.lineWidth = 3;
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(ox + 6, oy - 12 * s);
          ctx.quadraticCurveTo(ox + 6 + Math.cos(a) * 12 * s, oy - 12 * s + Math.sin(a) * 8 * s - 4,
            ox + 6 + Math.cos(a) * 17 * s, oy - 12 * s + Math.sin(a) * 12 * s + 3);
          ctx.stroke();
        }
      }
      break;
    }
    case "water": {
      const grad = ctx.createLinearGradient(0, 0, 0, tile);
      grad.addColorStop(0, "#35b5ac");
      grad.addColorStop(1, "#1e7a8a");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, tile, tile);
      ctx.strokeStyle = "rgba(255,255,255,0.65)";
      ctx.lineWidth = 2;
      for (let r = 0; r < 3; r++) {
        ctx.beginPath();
        for (let i = 0; i <= 4; i++) {
          const wx = 4 + i * 12, wy = 12 + r * 15 + Math.sin(i * 1.7 + r) * 2.5;
          if (i === 0) ctx.moveTo(wx, wy); else ctx.lineTo(wx, wy);
        }
        ctx.stroke();
      }
      break;
    }
    case "fort": {
      ctx.fillStyle = "#c96f4a";
      ctx.fillRect(4, 10, tile - 8, tile - 14);
      ctx.fillStyle = "#a8542f";
      for (let i = 0; i < 4; i++) ctx.fillRect(5 + i * 11, 4, 8, 9);
      ctx.fillStyle = "#5d3420";
      ctx.beginPath();
      ctx.moveTo(tile / 2 - 8, tile - 4);
      ctx.lineTo(tile / 2 - 8, 29);
      ctx.quadraticCurveTo(tile / 2, 19, tile / 2 + 8, 29);
      ctx.lineTo(tile / 2 + 8, tile - 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#ffd98a";
      ctx.fillRect(tile / 2 - 1.5, 8, 3, 12);
      ctx.beginPath();
      ctx.moveTo(tile / 2 + 1.5, 8); ctx.lineTo(tile / 2 + 13, 11.5); ctx.lineTo(tile / 2 + 1.5, 15);
      ctx.closePath(); ctx.fill();
      break;
    }
    case "ruins": {
      ctx.fillStyle = "#d9c9a8";
      ctx.fillRect(4, tile - 12, tile - 8, 8);
      for (const cx of [9, 23, 37]) {
        ctx.fillRect(cx, 14 + (cx === 23 ? -6 : 4), 7, tile - 24);
        ctx.fillStyle = "#bfa87e";
        ctx.fillRect(cx - 1.5, 12 + (cx === 23 ? -6 : 4), 10, 5);
        ctx.fillStyle = "#d9c9a8";
      }
      break;
    }
    case "rock": {
      ctx.fillStyle = "#9a7b5f";
      ctx.beginPath();
      ctx.moveTo(4, tile - 4); ctx.lineTo(14, 16); ctx.lineTo(27, 5);
      ctx.lineTo(42, 18); ctx.lineTo(tile - 4, tile - 4);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#b08d6a";
      ctx.beginPath();
      ctx.moveTo(14, 16); ctx.lineTo(27, 5); ctx.lineTo(33, 26); ctx.lineTo(20, 34);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#fff3d0";
      ctx.font = "bold 13px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText("▲", tile / 2, 24);
      break;
    }
    case "glass": {
      const grad = ctx.createLinearGradient(0, 0, tile, tile);
      grad.addColorStop(0, "#bfe6f2");
      grad.addColorStop(0.55, "#7fb8d8");
      grad.addColorStop(1, "#4a86b8");
      ctx.fillStyle = grad;
      ctx.fillRect(1, 1, tile - 2, tile - 2);
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.lineWidth = 1.6;
      for (const [x1, y1, x2, y2] of [[6, 40, 24, 18], [24, 18, 40, 30], [24, 18, 30, 6], [12, 12, 24, 18]]) {
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      }
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(38, 8); ctx.lineTo(40.5, 14); ctx.lineTo(46, 16); ctx.lineTo(40.5, 18); ctx.lineTo(38, 24); ctx.lineTo(35.5, 18); ctx.lineTo(30, 16); ctx.lineTo(35.5, 14);
      ctx.closePath(); ctx.fill();
      break;
    }
    default:
      break;
  }
  ctx.restore();
  if (battle.chapter.night) {
    ctx.fillStyle = "rgba(18,22,64,0.30)";
    ctx.fillRect(px, py, tile, tile);
  }
  ctx.strokeStyle = "rgba(120,80,40,0.28)";
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, tile - 1, tile - 1);
}

function fillTile(ctx, x, y, style) {
  const { boardX, boardY, tile } = LAYOUT;
  ctx.fillStyle = style;
  ctx.fillRect(boardX + x * tile + 1, boardY + y * tile + 1, tile - 2, tile - 2);
}

function strokeTile(ctx, x, y, style, width) {
  const { boardX, boardY, tile } = LAYOUT;
  ctx.strokeStyle = style;
  ctx.lineWidth = width || 2;
  ctx.strokeRect(boardX + x * tile + 2, boardY + y * tile + 2, tile - 4, tile - 4);
}

// Telegraphed intent badges: a pill over each enemy naming its planned
// target and damage, with a dashed arrow to where it means to stand.
function drawIntentBadges(ctx, ui) {
  if (!ui.showIntents || !ui.intents) return;
  const battle = ui.battle;
  for (const intent of ui.intents) {
    const unit = battle.units.find((u) => u.id === intent.unitId);
    if (!unit || !unit.alive) continue;
    const { px, py } = tileCenter(unit.x, unit.y);
    if (intent.moveTo.x !== unit.x || intent.moveTo.y !== unit.y) {
      const dest = tileCenter(intent.moveTo.x, intent.moveTo.y);
      ctx.strokeStyle = "rgba(215,48,49,0.65)";
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(dest.px, dest.py); ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = "rgba(215,48,49,0.9)";
      ctx.beginPath(); ctx.arc(dest.px, dest.py, 7, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.font = "bold 11.5px Georgia, serif";
    const tw = ctx.measureText(intent.label).width + 12;
    ctx.fillStyle = intent.lethal ? "#b02a2a" : "rgba(28,24,64,0.92)";
    ctx.strokeStyle = intent.lethal ? "#ffd23e" : "#ff9a8a";
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.roundRect(px - tw / 2, py - 52, tw, 17, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.fillText(intent.label, px, py - 39.5);
  }
}

// The whole board: terrain, overlays (danger / move / attack), path, units.
export function drawBoard(ctx, ui, now) {
  const battle = ui.battle;
  const { boardX, boardY, tile } = LAYOUT;
  ctx.fillStyle = battle.chapter.night ? "#2a2a5e" : "#8a5a33";
  ctx.fillRect(boardX - 5, boardY - 5, BOARD_W * tile + 10, BOARD_H * tile + 10);
  ctx.fillStyle = battle.chapter.night ? "#1c1c44" : "#6e4525";
  ctx.fillRect(boardX - 5, boardY - 5, BOARD_W * tile + 10, 4);

  for (let y = 0; y < BOARD_H; y++)
    for (let x = 0; x < BOARD_W; x++) drawTerrainTile(ctx, battle, x, y);

  if (ui.showDanger && ui.threatTiles) {
    for (const key of ui.threatTiles) {
      const [x, y] = key.split(",").map(Number);
      fillTile(ctx, x, y, "rgba(140,40,160,0.20)");
      const { px, py } = tileCenter(x, y);
      ctx.fillStyle = "rgba(140,40,160,0.55)";
      ctx.beginPath(); ctx.arc(px + 17, py - 17, 3, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Move range (teal) under attack range (red) so both read at once.
  if (ui.moveRange) {
    for (const t of ui.moveRange.values()) {
      fillTile(ctx, t.x, t.y, "rgba(20,150,170,0.34)");
      strokeTile(ctx, t.x, t.y, "rgba(10,110,140,0.55)", 1.5);
    }
  }
  if (ui.attackTiles) {
    for (const t of ui.attackTiles) {
      fillTile(ctx, t.x, t.y, "rgba(215,48,49,0.30)");
      strokeTile(ctx, t.x, t.y, "rgba(180,30,30,0.75)", 2);
    }
  }
  if (ui.healTiles) {
    for (const t of ui.healTiles) {
      fillTile(ctx, t.x, t.y, "rgba(46,180,90,0.30)");
      strokeTile(ctx, t.x, t.y, "rgba(30,140,70,0.8)", 2);
    }
  }

  // Path preview with per-step cost pips.
  if (ui.pathPreview && ui.pathPreview.length > 1) {
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 5;
    ctx.lineJoin = "round";
    ctx.beginPath();
    ui.pathPreview.forEach((p, i) => {
      const { px, py } = tileCenter(p.x, p.y);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.strokeStyle = "#0a6e8c";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    const end = ui.pathPreview[ui.pathPreview.length - 1];
    const { px, py } = tileCenter(end.x, end.y);
    ctx.fillStyle = "#0a6e8c";
    ctx.beginPath(); ctx.arc(px, py, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "bold 12px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(String(end.cost), px, py + 4);
  }

  const cursor = ui.hoverTile || ui.cursorTile;
  if (cursor) strokeTile(ctx, cursor.x, cursor.y, "#ffffff", 3);

  // Units, back row first so front units overlap naturally.
  const sorted = [...battle.units].filter((u) => u.alive).sort((a, b) => a.y - b.y);
  for (const unit of sorted) drawUnit(ctx, ui, unit, now);

  drawIntentBadges(ctx, ui);

  // Forecast target reticle, plus a FLANK tag when positioning pays off.
  if (ui.forecastTarget && ui.forecastTarget.alive) {
    const { px, py } = tileCenter(ui.forecastTarget.x, ui.forecastTarget.y);
    ctx.strokeStyle = "#d73031";
    ctx.lineWidth = 3;
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      ctx.beginPath();
      ctx.moveTo(px + dx * 23, py + dy * 13);
      ctx.lineTo(px + dx * 23, py + dy * 23);
      ctx.lineTo(px + dx * 13, py + dy * 23);
      ctx.stroke();
    }
    if (ui.forecast && ui.forecast.combo && (ui.forecast.combo.flank || ui.forecast.combo.ambush)) {
      const label = ui.forecast.combo.flank ? "⇄ FLANK +3" : "AMBUSH +3";
      ctx.font = "bold 12px Georgia, serif";
      const tw = ctx.measureText(label).width + 14;
      ctx.fillStyle = "#b8860b";
      ctx.strokeStyle = "#fff3d0";
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.roundRect(px - tw / 2, py + 25, tw, 18, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.fillText(label, px, py + 38);
    }
  }
}

function unitDrawPos(ui, unit, now) {
  let { px, py } = tileCenter(unit.x, unit.y);
  if (ui.anim && ui.anim.unitId === unit.id) {
    const a = ui.anim;
    const seg = Math.min(a.path.length - 2, Math.floor(a.t));
    const frac = Math.min(1, a.t - seg);
    const from = tileCenter(a.path[seg].x, a.path[seg].y);
    const to = tileCenter(a.path[seg + 1].x, a.path[seg + 1].y);
    px = from.px + (to.px - from.px) * frac;
    py = from.py + (to.py - from.py) * frac - Math.sin(frac * Math.PI) * 4;
  }
  const lunge = ui.lunges && ui.lunges.get(unit.id);
  if (lunge) {
    const k = Math.sin(Math.min(1, (now - lunge.start) / 260) * Math.PI);
    px += lunge.dx * 16 * k;
    py += lunge.dy * 16 * k;
  }
  const dying = ui.deaths && ui.deaths.get(unit.id);
  const alpha = dying ? Math.max(0, 1 - (now - dying) / 500) : 1;
  return { px, py, alpha };
}

// One unit sprite: team ring, class silhouette, class icon badge, big HP
// bar with numbers, level badge and status letters.
export function drawUnit(ctx, ui, unit, now, opts) {
  const o = opts || {};
  const cls = classOf(unit);
  const pos = o.at || unitDrawPos(ui, unit, now);
  const px = pos.px, py = pos.py;
  const s = o.scale || 1;
  ctx.save();
  ctx.globalAlpha = pos.alpha !== undefined ? pos.alpha : 1;
  if (unit.acted && !o.portrait) ctx.globalAlpha *= 0.62;

  ctx.fillStyle = "rgba(90,55,20,0.35)";
  ctx.beginPath(); ctx.ellipse(px, py + 19 * s, 18 * s, 6 * s, 0, 0, Math.PI * 2); ctx.fill();
  const isCurrent = ui.currentId === unit.id;
  const isSelected = ui.selectedId === unit.id;
  ctx.strokeStyle = unit.team === "player" ? "#0a7a8c" : "#b02a2a";
  ctx.lineWidth = 3.5 * s;
  ctx.beginPath(); ctx.ellipse(px, py + 18 * s, 19 * s, 7 * s, 0, 0, Math.PI * 2); ctx.stroke();
  if (isCurrent || isSelected) {
    const pulse = 1 + Math.sin(now / 220) * 0.08;
    ctx.strokeStyle = isCurrent ? "#ffd23e" : "#ffffff";
    ctx.lineWidth = 3 * s;
    ctx.beginPath(); ctx.ellipse(px, py + 18 * s, 23 * s * pulse, 9 * s * pulse, 0, 0, Math.PI * 2); ctx.stroke();
  }

  ctx.translate(px, py);
  ctx.scale(s, s);
  drawClassSprite(ctx, unit, cls);
  ctx.restore();

  if (o.portrait) return;
  // Big HP bar + level badge + class icon badge + status letters.
  const w = 46, bx = px - w / 2, by = py - 36;
  ctx.fillStyle = "rgba(20,16,40,0.88)";
  ctx.beginPath(); ctx.roundRect(bx - 2, by - 2, w + 4, 12, 4); ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? "#3ecf6e" : frac > 0.25 ? "#ffb84d" : "#e5484d";
  ctx.fillRect(bx, by, w * frac, 8);
  ctx.font = "bold 10.5px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff";
  ctx.strokeStyle = "rgba(20,16,40,0.9)";
  ctx.lineWidth = 3;
  const hpText = `${unit.hp}/${unit.maxHp}`;
  ctx.strokeText(hpText, px + 7, by + 7.5);
  ctx.fillText(hpText, px + 7, by + 7.5);
  // Level badge (left) and class icon badge (right).
  ctx.fillStyle = "#1c1a3a";
  ctx.beginPath(); ctx.arc(bx - 5, by + 4, 9.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#ffd98a"; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = "#ffd98a";
  ctx.font = "bold 10.5px Georgia, serif";
  ctx.fillText(String(unit.level), bx - 5, by + 7.5);
  ctx.fillStyle = cls.color;
  ctx.beginPath(); ctx.arc(px + 21, py - 24, 9, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 10px Georgia, serif";
  ctx.fillText(cls.icon, px + 21, py - 20.5);
  const marks = { poison: ["☠", "#7ac74f"], burn: ["♨", "#ff7a3c"], stun: ["✦", "#ffd23e"], shield: ["⛨", "#6ec3ff"], blind: ["◐", "#cfd8ff"] };
  unit.statuses.forEach((st, i) => {
    const mark = marks[st.kind];
    if (!mark) return;
    ctx.fillStyle = "rgba(20,16,40,0.88)";
    ctx.beginPath(); ctx.arc(px - 18 + i * 14, py - 24, 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = mark[1];
    ctx.font = "bold 10.5px Georgia, serif";
    ctx.fillText(mark[0], px - 18 + i * 14, py - 20.5);
  });
  if (cls.boss) {
    ctx.fillStyle = "#1f3a5f";
    ctx.strokeStyle = "#ffb84d";
    ctx.lineWidth = 1.5;
    const label = "★ BOSS ★";
    ctx.font = "bold 10px Georgia, serif";
    const tw = ctx.measureText(label).width + 10;
    ctx.beginPath(); ctx.roundRect(px - tw / 2, py + 23, tw, 14, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#ffb84d";
    ctx.fillText(label, px, py + 33.5);
  }
  if (unit.classId === "wagon") {
    ctx.font = "bold 10px Georgia, serif";
    const label = "DEFEND";
    const tw = ctx.measureText(label).width + 10;
    ctx.fillStyle = "#0a5a6e";
    ctx.strokeStyle = "#7ad3e0";
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(px - tw / 2, py + 23, tw, 14, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#d9f4fa";
    ctx.fillText(label, px, py + 33.5);
  }
}

// Class silhouettes drawn from primitives, centred on (0,0), feet at +20.
export function drawClassSprite(ctx, unit, cls) {
  const main = cls.color, accent = cls.accent;
  const skin = unit.team === "player" ? "#f2c49b" : "#d9a066";
  ctx.lineJoin = "round";
  const body = (w, h, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-w / 2, 20); ctx.lineTo(-w / 2 + 3, 20 - h);
    ctx.quadraticCurveTo(0, 16 - h, w / 2 - 3, 20 - h);
    ctx.lineTo(w / 2, 20); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(30,20,10,0.55)"; ctx.lineWidth = 1.6; ctx.stroke();
  };
  const head = (y, r) => {
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(0, y, r || 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(30,20,10,0.55)"; ctx.lineWidth = 1.4; ctx.stroke();
  };
  const horse = (color) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.ellipse(0, 10, 19, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(30,20,10,0.55)"; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(13, 6); ctx.lineTo(24, -6); ctx.lineTo(28, -2); ctx.lineTo(19, 10);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = color; ctx.lineWidth = 4;
    for (const lx of [-13, -6, 8, 15]) {
      ctx.beginPath(); ctx.moveTo(lx, 15); ctx.lineTo(lx + (lx > 0 ? 2 : -2), 23); ctx.stroke();
    }
    ctx.strokeStyle = "#5d3a1a"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-18, 6); ctx.quadraticCurveTo(-25, 14, -22, 22); ctx.stroke();
    ctx.fillStyle = accent;
    ctx.fillRect(-8, 0, 16, 7);
  };
  const bow = (color) => {
    ctx.strokeStyle = "#7a4a21"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(13, -4, 15, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = "#f5f0dc"; ctx.lineWidth = 1.2;
    const bx = 13 + Math.cos(1.25) * 15, by = -4 + Math.sin(1.25) * 15;
    const tx = 13 + Math.cos(-1.25) * 15, ty = -4 + Math.sin(-1.25) * 15;
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(bx, by); ctx.stroke();
    ctx.strokeStyle = color; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(24, -4); ctx.stroke();
    ctx.fillStyle = "#e8e8f0";
    ctx.beginPath(); ctx.moveTo(24, -7); ctx.lineTo(30, -4); ctx.lineTo(24, -1); ctx.closePath(); ctx.fill();
  };

  switch (unit.classId) {
    case "lancer": {
      horse("#a9744f");
      body(15, 22, main); head(-12);
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.moveTo(-7, -15); ctx.lineTo(7, -15); ctx.lineTo(0, -24); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#7a4a21"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-14, 8); ctx.lineTo(22, -18); ctx.stroke();
      ctx.fillStyle = "#e8e8f0";
      ctx.beginPath(); ctx.moveTo(22, -18); ctx.lineTo(29, -23); ctx.lineTo(25, -13); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#d73031";
      ctx.beginPath(); ctx.moveTo(18, -14); ctx.lineTo(10, -8); ctx.lineTo(17, -7); ctx.closePath(); ctx.fill();
      break;
    }
    case "archer": {
      body(17, 30, main); head(-16);
      ctx.fillStyle = "#14524f";
      ctx.beginPath(); ctx.arc(0, -17, 9, Math.PI, 0); ctx.lineTo(9, -10); ctx.lineTo(-9, -10); ctx.closePath(); ctx.fill();
      bow("#7a4a21");
      break;
    }
    case "alchemist": {
      body(19, 30, main); head(-16);
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.moveTo(-10, -19); ctx.lineTo(10, -19); ctx.lineTo(0, -30); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#3ecf6e";
      ctx.beginPath(); ctx.arc(13, -2, 6.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(30,20,10,0.6)"; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.fillStyle = "#b8f0d8";
      ctx.beginPath(); ctx.arc(11, -4.5, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#8a5a33"; ctx.fillRect(11, -12, 4, 5);
      ctx.fillStyle = "#e5484d";
      ctx.beginPath(); ctx.arc(-13, 2, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      break;
    }
    case "warden": {
      body(20, 30, main); head(-16);
      ctx.fillStyle = "#c8cede";
      ctx.beginPath(); ctx.arc(0, -17, 9, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.fillRect(-9, -18, 18, 3);
      ctx.fillStyle = accent;
      ctx.fillRect(-2, -27, 4, 8);
      ctx.fillStyle = "#2e4a8a";
      ctx.beginPath();
      ctx.moveTo(-13, -10); ctx.lineTo(13, -10); ctx.lineTo(13, 8);
      ctx.quadraticCurveTo(13, 19, 0, 23); ctx.quadraticCurveTo(-13, 19, -13, 8);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#ffd98a"; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = "#ffd98a";
      ctx.beginPath();
      ctx.moveTo(0, -6); ctx.lineTo(4, 3); ctx.lineTo(0, 14); ctx.lineTo(-4, 3);
      ctx.closePath(); ctx.fill();
      break;
    }
    case "skyrider": {
      ctx.fillStyle = "#b06a28";
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(0, 2);
        ctx.quadraticCurveTo(dir * 18, -16, dir * 30, -12);
        ctx.quadraticCurveTo(dir * 20, -2, dir * 26, 4);
        ctx.quadraticCurveTo(dir * 14, 4, 0, 10);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = "rgba(30,20,10,0.5)"; ctx.lineWidth = 1.4; ctx.stroke();
      }
      ctx.fillStyle = "#e8e2d0";
      ctx.beginPath(); ctx.ellipse(0, 9, 11, 8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#f5f0dc";
      ctx.beginPath(); ctx.arc(10, 1, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ffb84d";
      ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(21, 3); ctx.lineTo(15, 6); ctx.closePath(); ctx.fill();
      body(13, 20, main); head(-13, 6.5);
      ctx.strokeStyle = accent; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-6, -18); ctx.quadraticCurveTo(0, -24, 8, -17); ctx.stroke();
      ctx.strokeStyle = "#7a4a21"; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(-12, 4); ctx.lineTo(18, -14); ctx.stroke();
      break;
    }
    case "sandcaller": {
      // Wide golden robe, turban, and a storm staff with a sand orb.
      body(21, 31, main); head(-16);
      ctx.fillStyle = "#8a5a10";
      ctx.beginPath(); ctx.ellipse(0, -20, 10, 6, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = accent;
      ctx.fillRect(-10, -21, 20, 4);
      ctx.beginPath(); ctx.arc(0, -26, 3.4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#6e4525"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(14, 20); ctx.lineTo(14, -20); ctx.stroke();
      const orb = ctx.createRadialGradient(14, -26, 1, 14, -26, 9);
      orb.addColorStop(0, "#fff6d8");
      orb.addColorStop(1, "#d98a1f");
      ctx.fillStyle = orb;
      ctx.beginPath(); ctx.arc(14, -26, 8, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(30,20,10,0.55)"; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.strokeStyle = "rgba(255,240,184,0.9)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(14, -26, 12, 0.4, 2.4); ctx.stroke();
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.moveTo(-12, 2); ctx.lineTo(-19, 14); ctx.lineTo(-10, 16); ctx.closePath(); ctx.fill();
      break;
    }
    case "wagon": {
      // Covered salt wagon: canopy, cargo sacks, big spoked wheels.
      ctx.fillStyle = "#f2e4c4";
      ctx.beginPath();
      ctx.moveTo(-20, 6); ctx.quadraticCurveTo(-20, -14, 0, -16);
      ctx.quadraticCurveTo(20, -14, 20, 6); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "rgba(90,55,20,0.7)"; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.strokeStyle = "#c8502e"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-20, -2); ctx.quadraticCurveTo(0, -8, 20, -2); ctx.stroke();
      ctx.fillStyle = "#8a5a33";
      ctx.fillRect(-21, 6, 42, 8);
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.ellipse(-8, 2, 7, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(7, 2, 7, 5, 0, 0, Math.PI * 2); ctx.fill();
      for (const wx of [-14, 14]) {
        ctx.strokeStyle = "#5d3a1a"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(wx, 17, 7, 0, Math.PI * 2); ctx.stroke();
        ctx.lineWidth = 1.6;
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI;
          ctx.beginPath();
          ctx.moveTo(wx - Math.cos(a) * 7, 17 - Math.sin(a) * 7);
          ctx.lineTo(wx + Math.cos(a) * 7, 17 + Math.sin(a) * 7);
          ctx.stroke();
        }
      }
      break;
    }
    case "raider": {
      body(17, 30, main); head(-16);
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(0, -18, 8.5, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.fillRect(-8.5, -19, 17, 4);
      ctx.strokeStyle = "#e8e8f0"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(8, -2); ctx.quadraticCurveTo(20, -12, 17, -24); ctx.stroke();
      ctx.fillStyle = "#3a2a1a"; ctx.fillRect(-11, 2, 8, 12);
      break;
    }
    case "slinger": {
      body(16, 29, main); head(-15);
      ctx.fillStyle = accent;
      ctx.fillRect(-8, -20, 16, 5);
      ctx.strokeStyle = "#5d3a1a"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(7, -8); ctx.quadraticCurveTo(20, -20, 14, -30); ctx.stroke();
      ctx.fillStyle = "#8a8a92";
      ctx.beginPath(); ctx.arc(14, -30, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#6b4a2f";
      ctx.beginPath(); ctx.arc(-11, 6, 6, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case "brute": {
      body(27, 34, main); head(-19, 8);
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(0, -21, 9.5, Math.PI, 0); ctx.closePath(); ctx.fill();
      for (const dir of [-1, 1]) {
        ctx.fillStyle = "#e8e2d0";
        ctx.beginPath();
        ctx.moveTo(dir * 9, -22); ctx.lineTo(dir * 16, -28); ctx.lineTo(dir * 11, -16);
        ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = "#7a4a21"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(10, 4); ctx.lineTo(22, -14); ctx.stroke();
      ctx.fillStyle = "#5d4a3a";
      ctx.beginPath(); ctx.roundRect(15, -26, 14, 15, 3); ctx.fill();
      ctx.strokeStyle = "rgba(30,20,10,0.6)"; ctx.lineWidth = 1.6; ctx.stroke();
      break;
    }
    case "hexer": {
      body(18, 31, main); head(-16);
      ctx.fillStyle = "#2c4428";
      ctx.beginPath(); ctx.moveTo(-11, -18); ctx.lineTo(11, -18); ctx.lineTo(2, -32); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#5d3a1a"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(13, 20); ctx.lineTo(13, -22); ctx.stroke();
      ctx.fillStyle = "#b8f0a8";
      ctx.beginPath(); ctx.arc(13, -26, 6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(30,20,10,0.6)"; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.fillStyle = "#e8f8d8";
      ctx.beginPath(); ctx.arc(11, -28, 2, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case "glassarcher": {
      // Pale blue hood, translucent shard bow, crystal quiver.
      body(17, 30, main); head(-16);
      ctx.fillStyle = "#aee6ff";
      ctx.beginPath(); ctx.arc(0, -17, 9, Math.PI, 0); ctx.lineTo(9, -9); ctx.lineTo(-9, -9); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(4, -20); ctx.lineTo(-4, -20); ctx.closePath(); ctx.fill();
      bow("#7fb8d8");
      ctx.fillStyle = "#cfeeff";
      ctx.beginPath(); ctx.moveTo(-13, 14); ctx.lineTo(-9, -6); ctx.lineTo(-5, 14); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "rgba(30,60,90,0.6)"; ctx.lineWidth = 1.3; ctx.stroke();
      break;
    }
    case "burrower": {
      // Low, wide, half-sunk in a sand mound, claws up.
      ctx.fillStyle = "#e3b96a";
      ctx.beginPath(); ctx.ellipse(0, 18, 22, 8, 0, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = "rgba(160,105,40,0.8)"; ctx.lineWidth = 2; ctx.stroke();
      body(24, 24, main); head(-10, 7.5);
      ctx.fillStyle = "#5d3a1a";
      ctx.beginPath(); ctx.arc(0, -13, 9, Math.PI, 0); ctx.closePath(); ctx.fill();
      for (const dir of [-1, 1]) {
        ctx.strokeStyle = "#e8e2d0"; ctx.lineWidth = 3;
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.moveTo(dir * 11, -2 + i * 3);
          ctx.quadraticCurveTo(dir * 20, -8 + i * 4, dir * (22 - i * 3), -16 + i * 5);
          ctx.stroke();
        }
      }
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(-3, -10, 1.8, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(3, -10, 1.8, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case "warlord": {
      horse("#4a2e22");
      body(18, 26, main); head(-15, 7.5);
      ctx.fillStyle = "#ffb84d";
      ctx.beginPath(); ctx.arc(0, -17, 9, Math.PI, 0); ctx.closePath(); ctx.fill();
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(dir * 8, -20); ctx.quadraticCurveTo(dir * 18, -26, dir * 16, -34);
        ctx.quadraticCurveTo(dir * 11, -27, dir * 6, -24);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = "#e5484d";
      ctx.beginPath(); ctx.arc(0, -21, 3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#3a2a1a"; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(-16, 12); ctx.lineTo(20, -22); ctx.stroke();
      ctx.fillStyle = "#e8e8f0";
      ctx.beginPath();
      ctx.moveTo(20, -22); ctx.quadraticCurveTo(30, -26, 28, -34);
      ctx.quadraticCurveTo(22, -30, 17, -27);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#8a1020";
      ctx.beginPath(); ctx.moveTo(-9, -8); ctx.lineTo(-20, 14); ctx.lineTo(-8, 16); ctx.closePath(); ctx.fill();
      break;
    }
    case "glassking": {
      // Qasr reborn: crystal crown, glass cape, shatter scepter.
      horse("#2a3a55");
      ctx.fillStyle = "rgba(127,184,216,0.75)";
      ctx.beginPath(); ctx.moveTo(-8, -10); ctx.lineTo(-24, 16); ctx.lineTo(-6, 18); ctx.closePath(); ctx.fill();
      body(18, 26, main); head(-15, 7.5);
      ctx.fillStyle = "#aee6ff";
      for (const [cx, h] of [[-8, 14], [-3, 20], [3, 23], [8, 15]]) {
        ctx.beginPath();
        ctx.moveTo(cx - 3, -19); ctx.lineTo(cx, -19 - h); ctx.lineTo(cx + 3, -19);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = "rgba(30,60,90,0.6)"; ctx.lineWidth = 1.2; ctx.stroke();
      }
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(0, -20, 3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#3a2a1a"; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(-14, 12); ctx.lineTo(18, -20); ctx.stroke();
      ctx.fillStyle = "#cfeeff";
      ctx.beginPath();
      ctx.moveTo(18, -34); ctx.lineTo(26, -22); ctx.lineTo(18, -14); ctx.lineTo(11, -23);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#7fb8d8"; ctx.lineWidth = 1.6; ctx.stroke();
      break;
    }
    default: {
      body(17, 30, main); head(-16);
    }
  }
}

// Floating combat text (damage numbers, MISS, heals, level-ups).
export function drawFloaters(ctx, ui, now) {
  ctx.textAlign = "center";
  for (const f of ui.floaters) {
    const age = (now - f.start) / 1100;
    if (age > 1) continue;
    const { px, py } = tileCenter(f.x, f.y);
    ctx.globalAlpha = 1 - age * age;
    ctx.font = `bold ${f.big ? 26 : 19}px Georgia, serif`;
    ctx.strokeStyle = "rgba(20,16,40,0.9)";
    ctx.lineWidth = 4;
    const textY = py - 44 - age * 34;
    ctx.strokeText(f.text, px, textY);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, px, textY);
    ctx.globalAlpha = 1;
  }
}

export { tileKey };
