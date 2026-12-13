// heroes.js — the six caravan guard classes and the named roster.
// range = [min, max] Manhattan distance for a basic attack; icon is the
// one-letter class badge drawn on every sprite and portrait.

export const HERO_CLASSES = {
  lancer: {
    id: "lancer", name: "Lancer", weapon: "Salt Lance", icon: "L", hp: 33, atk: 12, def: 4, spd: 9,
    move: 6, range: [1, 1], hit: 88, crit: 10, abilities: ["pierce"],
    color: "#c8502e", accent: "#ffd98a", mount: true,
    blurb: "Mounted caravan guard. Fast, long reach on the charge.",
  },
  archer: {
    id: "archer", name: "Archer", weapon: "Dune Bow", icon: "A", hp: 26, atk: 11, def: 2, spd: 11,
    move: 5, range: [2, 3], hit: 90, crit: 15, abilities: ["volley"],
    color: "#2a9d8f", accent: "#ffe9b0", mount: false,
    blurb: "Shoots over the front line. Deadly from lookout rock.",
  },
  alchemist: {
    id: "alchemist", name: "Alchemist", weapon: "Glass Flasks", icon: "M", hp: 25, atk: 9, def: 2, spd: 10,
    move: 5, range: [1, 2], hit: 85, crit: 5, abilities: ["mend", "flask"],
    color: "#7a4fa3", accent: "#b8f0d8", mount: false,
    blurb: "Healer and poisoner. Keeps the caravan standing.",
  },
  warden: {
    id: "warden", name: "Warden", weapon: "Tower Shield", icon: "W", hp: 41, atk: 10, def: 7, spd: 6,
    move: 4, range: [1, 1], hit: 84, crit: 5, abilities: ["bulwark"],
    color: "#2e4a8a", accent: "#ffd98a", mount: false,
    blurb: "Walking wall. Shields everyone standing beside her.",
  },
  skyrider: {
    id: "skyrider", name: "Skyrider", weapon: "Falcon Spear", icon: "S", hp: 28, atk: 11, def: 3, spd: 13,
    move: 7, range: [1, 1], hit: 88, crit: 12, abilities: ["dive"], flying: true,
    color: "#d98a1f", accent: "#fff3d0", mount: true,
    blurb: "Rides a giant dune falcon. Flies over water and dunes.",
  },
  sandcaller: {
    id: "sandcaller", name: "Sandcaller", weapon: "Storm Staff", icon: "C", hp: 24, atk: 10, def: 2, spd: 10,
    move: 5, range: [1, 2], hit: 87, crit: 8, abilities: ["sandstorm", "dunewall"],
    color: "#b8860b", accent: "#fff0b8", mount: false,
    blurb: "Zafira calls the dune itself: blinding storms, walls of sand.",
  },
};

// The caravan's salt wagons: passive allies the raiders hunt in chapter 4.
// They never act and cannot counterattack; lose one and the chapter falls.
export const CARAVAN_WAGON = {
  id: "wagon", name: "Salt Wagon", weapon: "—", icon: "▦", hp: 38, atk: 0, def: 4, spd: 0,
  move: 0, range: [0, 0], hit: 0, crit: 0, abilities: [], passive: true,
  color: "#8a5a33", accent: "#f2d492", mount: false,
  blurb: "A season of salt and silver. Raiders want it; keep it standing.",
};

export const HEROES = [
  { classId: "lancer", name: "Sef" },
  { classId: "archer", name: "Yara" },
  { classId: "alchemist", name: "Mina" },
  { classId: "warden", name: "Halla" },
  { classId: "skyrider", name: "Taz" },
  { classId: "sandcaller", name: "Zafira" },
];
