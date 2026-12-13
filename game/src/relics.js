// relics.js — caravan relics: after each chapter the guard drafts one of
// three relics, and every relic owned bends combat for the rest of the
// campaign. Nine relics in the pool; drafts are deterministic per chapter.

export const RELICS = {
  swiftboots: { id: "swiftboots", name: "Swift Boots", icon: "»", blurb: "+1 MOVE for every hero." },
  critcharm: { id: "critcharm", name: "Crit Charm", icon: "✦", blurb: "+10% crit chance for every hero." },
  bloodsalt: { id: "bloodsalt", name: "Bloodsalt", icon: "♥", blurb: "A hero who defeats a foe heals 4 HP." },
  farlens: { id: "farlens", name: "Far Lens", icon: "◎", blurb: "+1 max range for ranged heroes." },
  saltplate: { id: "saltplate", name: "Salt Plate", icon: "⛨", blurb: "+1 DEF for every hero." },
  emberheart: { id: "emberheart", name: "Ember Heart", icon: "♨", blurb: "+1 ATK for every hero." },
  moonwater: { id: "moonwater", name: "Moonwater", icon: "☾", blurb: "+6 max HP for every hero." },
  hawkeye: { id: "hawkeye", name: "Hawkeye", icon: "◉", blurb: "+8% hit chance for every hero." },
  wardensigil: { id: "wardensigil", name: "Warden Sigil", icon: "⬢", blurb: "Warden aura blocks 3 damage instead of 2." },
};

export const RELIC_POOL = Object.keys(RELICS);

// The three relics offered after clearing a chapter: a rotating window of
// the pool, skipping any already owned, so drafts never repeat a relic.
export function draftOffers(campaign, chapterIndex) {
  const owned = new Set(campaign.relics || []);
  const offers = [];
  let i = (chapterIndex * 3) % RELIC_POOL.length;
  while (offers.length < 3 && offers.length < RELIC_POOL.length - owned.size) {
    const id = RELIC_POOL[i % RELIC_POOL.length];
    if (!owned.has(id) && !offers.includes(id)) offers.push(id);
    i++;
  }
  return offers.map((id) => RELICS[id]);
}

export function hasRelic(campaign, relicId) {
  return Boolean(campaign && campaign.relics && campaign.relics.includes(relicId));
}

// Flat stat bonuses every hero carries into a battle from owned relics.
export function relicBonuses(campaign) {
  return {
    hp: hasRelic(campaign, "moonwater") ? 6 : 0,
    atk: hasRelic(campaign, "emberheart") ? 1 : 0,
    def: hasRelic(campaign, "saltplate") ? 1 : 0,
    move: hasRelic(campaign, "swiftboots") ? 1 : 0,
    crit: hasRelic(campaign, "critcharm") ? 10 : 0,
    hit: hasRelic(campaign, "hawkeye") ? 8 : 0,
    range: hasRelic(campaign, "farlens") ? 1 : 0,
  };
}

// Bloodsalt: heal the killer after a defeat. Called from killUnit.
export function applyKillRelics(battle, killer, events) {
  if (!killer || killer.team !== "player" || !killer.alive) return;
  if (!hasRelic(battle.campaign, "bloodsalt")) return;
  const healed = Math.min(4, killer.maxHp - killer.hp);
  if (healed <= 0) return;
  killer.hp += healed;
  if (events) events.push({ type: "heal", unit: killer, amount: healed, text: `Bloodsalt mends ${killer.name} for ${healed} HP.` });
}

export function relicSummary(campaign) {
  const owned = (campaign.relics || []).map((id) => RELICS[id]).filter(Boolean);
  return owned.length ? owned.map((r) => `${r.icon} ${r.name}`).join(" · ") : "No relics yet — clear a chapter to draft one.";
}
