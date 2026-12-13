// data.js — board constants, the terrain table, every ability in the game
// and the difficulty settings. Unit classes live in heroes.js/enemies.js,
// the five campaign chapters in chapters.js.

export const BOARD_W = 13;
export const BOARD_H = 10;

// Terrain: moveCost is paid entering the tile (99 = impassable on foot),
// def is flat damage reduction, avoid lowers the attacker's hit chance.
export const TERRAIN = {
  ".": { key: "sand", name: "White Sand", moveCost: 1, def: 0, avoid: 0, blurb: "Open dune sand. No cover." },
  r: { key: "road", name: "Salt Road", moveCost: 1, def: 0, avoid: 0, blurb: "Packed salt road. Fast going, no cover." },
  d: { key: "dune", name: "High Dune", moveCost: 2, def: 1, avoid: 10, blurb: "Slow to climb. +1 DEF, +10 avoid." },
  p: { key: "palm", name: "Palm Grove", moveCost: 2, def: 2, avoid: 15, blurb: "Shade and cover. +2 DEF, +15 avoid." },
  w: { key: "water", name: "Oasis Water", moveCost: 99, def: 0, avoid: 0, blurb: "Deep oasis water. Only flyers cross." },
  f: { key: "fort", name: "Caravanserai", moveCost: 1, def: 3, avoid: 10, heal: 4, blurb: "Walled rest stop. +3 DEF, heals 4/turn." },
  u: { key: "ruins", name: "Sun Ruins", moveCost: 1, def: 2, avoid: 10, heal: 2, blurb: "Old stone shade. +2 DEF, heals 2/turn." },
  R: { key: "rock", name: "Lookout Rock", moveCost: 2, def: 1, avoid: 5, high: true, blurb: "High ground: ranged units +1 range, +1 DEF." },
  g: { key: "glass", name: "Glass Flats", moveCost: 2, def: 0, avoid: 20, blurb: "Fused night-glass. Treacherous footing, +20 avoid." },
};

// Twelve abilities: six hero signatures, the Sandcaller's pair, and the
// raider/boss kit. kind decides how the UI targets them.
export const ABILITIES = {
  pierce: { id: "pierce", name: "Pierce", cooldown: 3, kind: "attack", blurb: "Lance thrust that ignores terrain DEF and deals +4 damage." },
  volley: { id: "volley", name: "Volley", cooldown: 3, kind: "attack", blurb: "Rain of arrows: hits the target and enemies beside it for 60%." },
  mend: { id: "mend", name: "Mend", cooldown: 2, kind: "heal", blurb: "Restore 12 HP to an ally within 3 tiles (or self)." },
  flask: { id: "flask", name: "Venom Flask", cooldown: 3, kind: "attack", blurb: "Poison a foe for 3 turns (3 dmg/turn) and deal 5 damage." },
  bulwark: { id: "bulwark", name: "Bulwark", cooldown: 4, kind: "buff", blurb: "Shield self and adjacent allies: -4 damage taken for 2 turns." },
  dive: { id: "dive", name: "Dive", cooldown: 3, kind: "attack", blurb: "Swooping strike: +5 damage, +15 hit, target cannot counter." },
  sandstorm: { id: "sandstorm", name: "Sandstorm", cooldown: 3, kind: "attack", blurb: "Blinding storm: splashes neighbours and blinds the target (-20 hit)." },
  dunewall: { id: "dunewall", name: "Dune Wall", cooldown: 3, kind: "buff", blurb: "Raise a sand wall: shield self + adjacent allies (-3 dmg) and mend 3 HP." },
  glassshot: { id: "glassshot", name: "Glass Shot", cooldown: 3, kind: "attack", blurb: "A shard arrow that ignores terrain DEF and deals +3 damage." },
  slam: { id: "slam", name: "Dune Slam", cooldown: 3, kind: "attack", blurb: "Boss slam: heavy damage and stuns the target." },
  ember: { id: "ember", name: "Ember Pot", cooldown: 3, kind: "attack", blurb: "Burns the target for 2 turns (2 dmg/turn)." },
  shardstorm: { id: "shardstorm", name: "Shard Storm", cooldown: 3, kind: "attack", blurb: "The Glass King shatters the air: splashes neighbours, blinds the target." },
};

export const DIFFICULTIES = {
  story: { id: "story", name: "Story", enemyHp: -4, enemyAtk: -1, blurb: "Gentler raiders, same story." },
  caravan: { id: "caravan", name: "Caravan", enemyHp: 0, enemyAtk: 0, blurb: "The intended crossing." },
  mirage: { id: "mirage", name: "Mirage", enemyHp: 4, enemyAtk: 1, blurb: "Raiders hit harder and die slower." },
};

export function terrainAt(chapter, x, y) {
  if (x < 0 || y < 0 || x >= BOARD_W || y >= BOARD_H) return null;
  return TERRAIN[chapter.map[y][x]];
}
