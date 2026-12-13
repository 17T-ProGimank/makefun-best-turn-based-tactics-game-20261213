// data.js — static game data: terrain table, unit classes, abilities,
// the three hand-built campaign chapters and difficulty settings.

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
};

export const ABILITIES = {
  pierce: { id: "pierce", name: "Pierce", cooldown: 3, kind: "attack", blurb: "Lance thrust that ignores terrain DEF and deals +4 damage." },
  volley: { id: "volley", name: "Volley", cooldown: 3, kind: "attack", blurb: "Rain of arrows: hits the target and enemies beside it for 60%." },
  mend: { id: "mend", name: "Mend", cooldown: 2, kind: "heal", blurb: "Restore 12 HP to an ally within 3 tiles (or self)." },
  flask: { id: "flask", name: "Venom Flask", cooldown: 3, kind: "attack", blurb: "Poison a foe for 3 turns (3 dmg/turn) and deal 5 damage." },
  bulwark: { id: "bulwark", name: "Bulwark", cooldown: 4, kind: "buff", blurb: "Shield self and adjacent allies: -4 damage taken for 2 turns." },
  dive: { id: "dive", name: "Dive", cooldown: 3, kind: "attack", blurb: "Swooping strike: +5 damage, +15 hit, target cannot counter." },
  slam: { id: "slam", name: "Dune Slam", cooldown: 3, kind: "attack", blurb: "Boss slam: heavy damage and stuns the target." },
  ember: { id: "ember", name: "Ember Pot", cooldown: 3, kind: "attack", blurb: "Burns the target for 2 turns (2 dmg/turn)." },
};

// Class table. range = [min, max] Manhattan distance for a basic attack.
export const CLASSES = {
  lancer: {
    id: "lancer", name: "Lancer", weapon: "Salt Lance", hp: 33, atk: 12, def: 4, spd: 9,
    move: 6, range: [1, 1], hit: 88, crit: 10, abilities: ["pierce"],
    color: "#c8502e", accent: "#ffd98a", mount: true,
    blurb: "Mounted caravan guard. Fast, long reach on the charge.",
  },
  archer: {
    id: "archer", name: "Archer", weapon: "Dune Bow", hp: 26, atk: 11, def: 2, spd: 11,
    move: 5, range: [2, 3], hit: 90, crit: 15, abilities: ["volley"],
    color: "#2a9d8f", accent: "#ffe9b0", mount: false,
    blurb: "Shoots over the front line. Deadly from lookout rock.",
  },
  alchemist: {
    id: "alchemist", name: "Alchemist", weapon: "Glass Flasks", hp: 25, atk: 9, def: 2, spd: 10,
    move: 5, range: [1, 2], hit: 85, crit: 5, abilities: ["mend", "flask"],
    color: "#7a4fa3", accent: "#b8f0d8", mount: false,
    blurb: "Healer and poisoner. Keeps the caravan standing.",
  },
  warden: {
    id: "warden", name: "Warden", weapon: "Tower Shield", hp: 41, atk: 10, def: 7, spd: 6,
    move: 4, range: [1, 1], hit: 84, crit: 5, abilities: ["bulwark"],
    color: "#2e4a8a", accent: "#ffd98a", mount: false,
    blurb: "Walking wall. Shields everyone standing beside her.",
  },
  skyrider: {
    id: "skyrider", name: "Skyrider", weapon: "Falcon Spear", hp: 28, atk: 11, def: 3, spd: 13,
    move: 7, range: [1, 1], hit: 88, crit: 12, abilities: ["dive"], flying: true,
    color: "#d98a1f", accent: "#fff3d0", mount: true,
    blurb: "Rides a giant dune falcon. Flies over water and dunes.",
  },
  raider: {
    id: "raider", name: "Raider", weapon: "Curved Saber", hp: 23, atk: 9, def: 3, spd: 9,
    move: 5, range: [1, 1], hit: 86, crit: 8, abilities: [],
    color: "#8a3324", accent: "#f2c14e", mount: false,
    blurb: "Dune raider out for the caravan's salt and silver.",
  },
  slinger: {
    id: "slinger", name: "Slinger", weapon: "Stone Sling", hp: 19, atk: 8, def: 1, spd: 10,
    move: 5, range: [2, 3], hit: 84, crit: 10, abilities: [],
    color: "#6b4a2f", accent: "#f2c14e", mount: false,
    blurb: "Hurls stones from behind the raider line.",
  },
  brute: {
    id: "brute", name: "Brute", weapon: "Maul", hp: 36, atk: 11, def: 5, spd: 5,
    move: 4, range: [1, 1], hit: 80, crit: 5, abilities: ["ember"],
    color: "#5d2e4a", accent: "#f2c14e", mount: false,
    blurb: "Slow, huge, and very hard to move.",
  },
  hexer: {
    id: "hexer", name: "Hexer", weapon: "Ash Staff", hp: 20, atk: 9, def: 2, spd: 10,
    move: 5, range: [1, 2], hit: 86, crit: 8, abilities: ["flask"],
    color: "#3f5d3a", accent: "#d8f0b8", mount: false,
    blurb: "Poisons wells and people with equal enthusiasm.",
  },
  warlord: {
    id: "warlord", name: "Dune Warlord", weapon: "Warlord's Glaive", hp: 48, atk: 12, def: 5, spd: 8,
    move: 5, range: [1, 2], hit: 88, crit: 12, abilities: ["slam", "ember"], boss: true,
    color: "#4a1020", accent: "#ffb84d", mount: true,
    blurb: "Qasr the Salt-Taker. Below half HP he enrages: +3 ATK, +2 SPD.",
  },
};

export const HEROES = [
  { classId: "lancer", name: "Sef" },
  { classId: "archer", name: "Yara" },
  { classId: "alchemist", name: "Mina" },
  { classId: "warden", name: "Halla" },
  { classId: "skyrider", name: "Taz" },
];

export const DIFFICULTIES = {
  story: { id: "story", name: "Story", enemyHp: -4, enemyAtk: -1, blurb: "Gentler raiders, same story." },
  caravan: { id: "caravan", name: "Caravan", enemyHp: 0, enemyAtk: 0, blurb: "The intended crossing." },
  mirage: { id: "mirage", name: "Mirage", enemyHp: 4, enemyAtk: 1, blurb: "Raiders hit harder and die slower." },
};

// Each chapter: 10 rows of 13 terrain chars, hero start tiles, enemy roster.
export const CHAPTERS = [
  {
    id: "ch1",
    title: "Chapter 1 — Ambush on the Salt Road",
    objective: "Rout the raiders: defeat every enemy.",
    kind: "rout",
    map: [
      "....d...p....",
      "..p....d...R.",
      "....rr.......",
      ".d..rr..p..d.",
      "....rr.......",
      "..p.rr...d...",
      "....rr..u....",
      ".R..rr.......",
      "....rr..p..d.",
      "....d....p...",
    ],
    heroes: [[3, 8], [2, 9], [4, 9], [3, 7], [5, 8]],
    enemies: [
      { classId: "raider", name: "Raider", x: 8, y: 2 },
      { classId: "raider", name: "Raider", x: 9, y: 4 },
      { classId: "slinger", name: "Slinger", x: 10, y: 3 },
      { classId: "raider", name: "Raider", x: 7, y: 5 },
      { classId: "hexer", name: "Hexer", x: 10, y: 6 },
      { classId: "brute", name: "Brute", x: 9, y: 7 },
      { classId: "slinger", name: "Slinger", x: 11, y: 5 },
    ],
    intro: "Raiders have cut the salt road. Drive them off before the caravan's water runs out.",
  },
  {
    id: "ch2",
    title: "Chapter 2 — Seize the Oasis Fort",
    objective: "Seize the caravanserai: end a hero's turn on the fort, or rout the garrison.",
    kind: "seize",
    map: [
      "..p...ww...R.",
      "....d.ww..p..",
      ".R....ww.....",
      "....p.ww..d..",
      "..d...ww..ff.",
      "......rr..ff.",
      ".p....rr.....",
      "....d.rr..u..",
      "..R...rr..p..",
      "......rr.....",
    ],
    heroes: [[1, 8], [0, 9], [2, 9], [1, 7], [3, 8]],
    enemies: [
      { classId: "raider", name: "Fort Guard", x: 8, y: 4 },
      { classId: "slinger", name: "Fort Archer", x: 10, y: 3 },
      { classId: "brute", name: "Gate Brute", x: 9, y: 6 },
      { classId: "raider", name: "Fort Guard", x: 7, y: 7 },
      { classId: "hexer", name: "Hexer", x: 11, y: 6 },
      { classId: "slinger", name: "Fort Archer", x: 11, y: 2 },
      { classId: "raider", name: "Raider", x: 6, y: 2 },
      { classId: "raider", name: "Raider", x: 5, y: 6 },
    ],
    intro: "The oasis fort controls the only water for three days. Take it before dusk.",
  },
  {
    id: "ch3",
    title: "Chapter 3 — Qasr, the Salt-Taker",
    objective: "Defeat Qasr the Dune Warlord. His guard will not stop you first.",
    kind: "boss",
    map: [
      "..R...d...p..",
      "....p....R...",
      ".d....uu...d.",
      ".....uuuu....",
      "..p..u..u..p.",
      ".....u..u....",
      ".R...uuuu..R.",
      "....d....d...",
      "..p...rr...p.",
      "......rr.....",
    ],
    heroes: [[4, 9], [3, 9], [5, 9], [4, 8], [6, 9]],
    enemies: [
      { classId: "warlord", name: "Qasr", x: 6, y: 3 },
      { classId: "brute", name: "Honor Brute", x: 5, y: 4 },
      { classId: "raider", name: "Honor Guard", x: 7, y: 4 },
      { classId: "hexer", name: "Hexer", x: 4, y: 2 },
      { classId: "slinger", name: "Slinger", x: 8, y: 2 },
      { classId: "raider", name: "Raider", x: 3, y: 5 },
      { classId: "raider", name: "Raider", x: 9, y: 5 },
    ],
    intro: "Qasr holds the white dunes from the sun ruins. End his toll, forever.",
  },
];

export function terrainAt(chapter, x, y) {
  if (x < 0 || y < 0 || x >= BOARD_W || y >= BOARD_H) return null;
  return TERRAIN[chapter.map[y][x]];
}
