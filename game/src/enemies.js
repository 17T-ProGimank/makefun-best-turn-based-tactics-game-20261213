// enemies.js — eight raider types, from the common saber-man to the two
// bosses. Glass Archers shoot through cover; Dune Burrowers tunnel under
// slow terrain and ambush heroes who have not acted yet.

export const ENEMY_CLASSES = {
  raider: {
    id: "raider", name: "Raider", weapon: "Curved Saber", icon: "R", hp: 23, atk: 9, def: 3, spd: 9,
    move: 5, range: [1, 1], hit: 86, crit: 8, abilities: [],
    color: "#8a3324", accent: "#f2c14e", mount: false,
    blurb: "Dune raider out for the caravan's salt and silver.",
  },
  slinger: {
    id: "slinger", name: "Slinger", weapon: "Stone Sling", icon: "G", hp: 19, atk: 8, def: 1, spd: 10,
    move: 5, range: [2, 3], hit: 84, crit: 10, abilities: [],
    color: "#6b4a2f", accent: "#f2c14e", mount: false,
    blurb: "Hurls stones from behind the raider line.",
  },
  brute: {
    id: "brute", name: "Brute", weapon: "Maul", icon: "B", hp: 36, atk: 11, def: 5, spd: 5,
    move: 4, range: [1, 1], hit: 80, crit: 5, abilities: ["ember"],
    color: "#5d2e4a", accent: "#f2c14e", mount: false,
    blurb: "Slow, huge, and very hard to move.",
  },
  hexer: {
    id: "hexer", name: "Hexer", weapon: "Ash Staff", icon: "H", hp: 20, atk: 9, def: 2, spd: 10,
    move: 5, range: [1, 2], hit: 86, crit: 8, abilities: ["flask"],
    color: "#3f5d3a", accent: "#d8f0b8", mount: false,
    blurb: "Poisons wells and people with equal enthusiasm.",
  },
  glassarcher: {
    id: "glassarcher", name: "Glass Archer", weapon: "Shard Bow", icon: "◆", hp: 20, atk: 10, def: 1, spd: 11,
    move: 5, range: [2, 4], hit: 88, crit: 14, abilities: ["glassshot"],
    color: "#3a6ea8", accent: "#cfeeff", mount: false,
    blurb: "Fused-glass arrows that punch through palm and fort cover.",
  },
  burrower: {
    id: "burrower", name: "Dune Burrower", weapon: "Burrow Claws", icon: "▼", hp: 24, atk: 10, def: 3, spd: 12,
    move: 6, range: [1, 1], hit: 87, crit: 12, abilities: [], burrow: true,
    color: "#7a5a1f", accent: "#ffe9b0", mount: false,
    blurb: "Tunnels under dunes and glass. +3 damage ambushing the unacted.",
  },
  warlord: {
    id: "warlord", name: "Dune Warlord", weapon: "Warlord's Glaive", icon: "★", hp: 44, atk: 11, def: 5, spd: 8,
    move: 5, range: [1, 2], hit: 88, crit: 12, abilities: ["slam", "ember"], boss: true,
    color: "#4a1020", accent: "#ffb84d", mount: true,
    blurb: "Qasr the Salt-Taker. Below 40% HP he enrages: +2 ATK, +2 SPD.",
  },
  glassking: {
    id: "glassking", name: "Glass King", weapon: "Shatter Scepter", icon: "♛", hp: 48, atk: 11, def: 6, spd: 9,
    move: 5, range: [1, 2], hit: 89, crit: 14, abilities: ["shardstorm", "slam"], boss: true,
    color: "#1f3a5f", accent: "#aee6ff", mount: true,
    blurb: "Qasr reborn in fused glass. Enrages below 40% HP: +2 ATK, +2 SPD.",
  },
};
