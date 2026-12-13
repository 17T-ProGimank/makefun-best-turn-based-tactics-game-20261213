// pathfinding.js — movement ranges (Dijkstra over terrain costs),
// path reconstruction for previews/animation, and threat overlays.

import { BOARD_W, BOARD_H, terrainAt } from "./data.js";
import { classOf, inBoard, manhattan, unitAt } from "./state.js";

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const tileKey = (x, y) => x + "," + y;

export function moveCostFor(battle, unit, x, y) {
  const terrain = terrainAt(battle.chapter, x, y);
  if (!terrain) return 99;
  const cls = classOf(unit);
  if (cls.flying) return 1;
  if (cls.burrow && terrain.moveCost < 99) return 1; // tunnels under slow ground
  return terrain.moveCost;
}

// All tiles the unit can end its move on, with the cheapest cost and the
// parent pointer used to rebuild the preview path. Occupied tiles block
// stopping; allies can be passed through, enemies cannot.
export function computeMoveRange(battle, unit) {
  const reach = new Map();
  const start = tileKey(unit.x, unit.y);
  reach.set(start, { x: unit.x, y: unit.y, cost: 0, parent: null, parentNode: null });
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const node = frontier.shift();
    const known = reach.get(tileKey(node.x, node.y));
    if (!known || node.cost > known.cost) continue;
    for (const [dx, dy] of DIRS) {
      const nx = node.x + dx, ny = node.y + dy;
      if (!inBoard(nx, ny)) continue;
      const step = moveCostFor(battle, unit, nx, ny);
      if (step >= 99) continue;
      const occupant = unitAt(battle, nx, ny);
      if (occupant && occupant.team !== unit.team) continue;
      const cost = node.cost + step;
      if (cost > unit.move) continue;
      const key = tileKey(nx, ny);
      const prev = reach.get(key);
      if (!prev || cost < prev.cost) {
        // parentNode keeps the chain intact even when the parent tile is
        // later removed from the stoppable set (passing through an ally).
        reach.set(key, { x: nx, y: ny, cost, parent: tileKey(node.x, node.y), parentNode: known });
        frontier.push({ x: nx, y: ny, cost });
      }
    }
  }
  // Cannot stop on another unit's tile.
  for (const [key, tile] of [...reach]) {
    const occupant = unitAt(battle, tile.x, tile.y);
    if (occupant && occupant.id !== unit.id) reach.delete(key);
  }
  return reach;
}

export function pathTo(reach, x, y) {
  const path = [];
  let node = reach.get(tileKey(x, y));
  if (!node) return null;
  while (node) {
    path.unshift({ x: node.x, y: node.y, cost: node.cost });
    node = node.parentNode;
  }
  return path;
}

// Effective attack range: lookout rock and the Far Lens relic each extend
// ranged units by one tile.
export function attackRangeAt(battle, unit, x, y) {
  const cls = classOf(unit);
  let [min, max] = cls.range;
  const terrain = terrainAt(battle.chapter, x, y);
  if (terrain && terrain.high && max >= 2) max += 1;
  if (max >= 2) max += unit.rangeBonus || 0;
  return [min, max];
}

export function tilesInRange(battle, unit, fromX, fromY) {
  const [min, max] = attackRangeAt(battle, unit, fromX, fromY);
  const tiles = [];
  for (let y = 0; y < BOARD_H; y++) {
    for (let x = 0; x < BOARD_W; x++) {
      const d = manhattan(fromX, fromY, x, y);
      if (d >= min && d <= max) tiles.push({ x, y });
    }
  }
  return tiles;
}

export function canAttackFrom(battle, unit, fromX, fromY, target) {
  const [min, max] = attackRangeAt(battle, unit, fromX, fromY);
  const d = manhattan(fromX, fromY, target.x, target.y);
  return d >= min && d <= max;
}

// Danger zone: every tile any living enemy could attack next activation
// (move range expanded by attack range). Powers the threat overlay.
export function computeThreatTiles(battle, team) {
  const threat = new Set();
  for (const unit of battle.units) {
    if (!unit.alive || unit.team !== team || classOf(unit).passive) continue;
    const reach = computeMoveRange(battle, unit);
    for (const tile of reach.values()) {
      for (const t of tilesInRange(battle, unit, tile.x, tile.y)) {
        threat.add(tileKey(t.x, t.y));
      }
    }
  }
  return threat;
}
