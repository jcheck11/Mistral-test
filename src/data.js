// Old School RuneScape Clone — Core Game Data
// Authentic XP curves, items, Barrows gear, spells, prayers, and monsters

export const TICK_MS = 600;

// Authentic OSRS XP table (levels 1 to 99)
export const XP_TABLE = (() => {
  const table = [0, 0];
  let points = 0;
  for (let lvl = 1; lvl <= 99; lvl++) {
    points += Math.floor(lvl + 300 * Math.pow(2, lvl / 7));
    table[lvl + 1] = Math.floor(points / 4);
  }
  return table;
})();

export function levelForXp(xp) {
  for (let lvl = 99; lvl >= 1; lvl--) {
    if (xp >= XP_TABLE[lvl]) return lvl;
  }
  return 1;
}

export function xpForLevel(lvl) {
  return XP_TABLE[Math.max(1, Math.min(99, lvl))] || 0;
}

export const SKILLS = [
  { id: 'attack', name: 'Attack', icon: '⚔' },
  { id: 'hitpoints', name: 'Hitpoints', icon: '❤' },
  { id: 'strength', name: 'Strength', icon: '💪' },
  { id: 'ranged', name: 'Ranged', icon: '➶' },
  { id: 'defence', name: 'Defence', icon: '🛡' },
  { id: 'prayer', name: 'Prayer', icon: '✦' },
  { id: 'magic', name: 'Magic', icon: '✧' },
  { id: 'slayer', name: 'Slayer', icon: '💀' },
  { id: 'mining', name: 'Mining', icon: '⛏' },
  { id: 'smithing', name: 'Smithing', icon: '🔨' },
  { id: 'woodcutting', name: 'Woodcut', icon: '🪓' },
  { id: 'fishing', name: 'Fishing', icon: '🐟' },
  { id: 'cooking', name: 'Cooking', icon: '🔥' },
];

export const SKILL_IDS = SKILLS.map(s => s.id);

export const EQUIPMENT_SLOTS = [
  'head', 'cape', 'neck', 'ammo', 'weapon',
  'body', 'shield', 'legs', 'hands', 'feet', 'ring'
];

export const ITEMS = {
  // Currency & Tools
  coins: {
    id: 'coins', name: 'Coins', stackable: true, value: 1,
    examine: 'Lovely money!', icon: 'coins', color: '#f5cc3b'
  },
  spade: {
    id: 'spade', name: 'Spade', stackable: false, value: 3,
    action: 'Dig', examine: 'A slightly muddy spade. Essential for digging at Barrows mounds.',
    icon: 'spade', color: '#9c7d56'
  },
  bronze_axe: {
    id: 'bronze_axe', name: 'Bronze axe', stackable: false, value: 16,
    slot: 'weapon', weaponType: 'melee', speed: 5,
    bonuses: { att: 4, str: 5 },
    examine: 'A woodcutter\'s axe.', icon: 'axe', color: '#a86b3a'
  },
  rune_axe: {
    id: 'rune_axe', name: 'Rune axe', stackable: false, value: 12000,
    slot: 'weapon', weaponType: 'melee', speed: 5,
    bonuses: { att: 38, str: 42 },
    examine: 'A powerful axe.', icon: 'axe', color: '#4fa8b8'
  },
  fishing_net: {
    id: 'fishing_net', name: 'Small fishing net', stackable: false, value: 5,
    examine: 'Useful for catching shrimp and trout along the River Lum.', icon: 'net', color: '#bfa67a'
  },

  bronze_pickaxe: {
    id: 'bronze_pickaxe', name: 'Bronze pickaxe', value: 16, slot: 'weapon', weaponType: 'melee', speed: 5,
    bonuses: { att: 4, str: 5 }, examine: 'Used for mining rocks.', icon: 'pickaxe', color: '#a86b3a'
  },
  rune_pickaxe: {
    id: 'rune_pickaxe', name: 'Rune pickaxe', value: 32000, slot: 'weapon', weaponType: 'melee', speed: 5,
    req: { attack: 40 }, bonuses: { att: 26, str: 29 }, examine: 'Mines rocks much faster than bronze.', icon: 'pickaxe', color: '#4fa8b8'
  },
  hammer: { id: 'hammer', name: 'Hammer', value: 5, examine: 'Good for hitting things. Needed at an anvil.', icon: 'hammer', color: '#8f959c' },

  // Runes & Ammo
  air_rune: { id: 'air_rune', name: 'Air rune', stackable: true, value: 5, examine: 'One of the 4 basic elemental runes.', icon: 'rune', color: '#d8e4ed', runeColor: '#ffffff' },
  water_rune: { id: 'water_rune', name: 'Water rune', stackable: true, value: 5, examine: 'One of the 4 basic elemental runes.', icon: 'rune', color: '#5fa4e6', runeColor: '#2d76c4' },
  fire_rune: { id: 'fire_rune', name: 'Fire rune', stackable: true, value: 5, examine: 'One of the 4 basic elemental runes.', icon: 'rune', color: '#e65a2e', runeColor: '#c93818' },
  mind_rune: { id: 'mind_rune', name: 'Mind rune', stackable: true, value: 4, examine: 'Used for low level missile spells.', icon: 'rune', color: '#e8a845', runeColor: '#d1801d' },
  chaos_rune: { id: 'chaos_rune', name: 'Chaos rune', stackable: true, value: 90, examine: 'Used for medium level missile spells.', icon: 'rune', color: '#d98a38', runeColor: '#8c3b14' },
  death_rune: { id: 'death_rune', name: 'Death rune', stackable: true, value: 210, examine: 'Used for high level missile spells like Iban Blast.', icon: 'rune', color: '#dedede', runeColor: '#2b2b2b' },
  blood_rune: { id: 'blood_rune', name: 'Blood rune', stackable: true, value: 380, examine: 'Used for ancient and high level magic.', icon: 'rune', color: '#c42727', runeColor: '#7a0f0f' },
  law_rune: { id: 'law_rune', name: 'Law rune', stackable: true, value: 180, examine: 'Used for teleport spells.', icon: 'rune', color: '#4576d1', runeColor: '#1d4499' },
  rune_arrow: {
    id: 'rune_arrow', name: 'Rune arrow', stackable: true, value: 150,
    slot: 'ammo', ammoType: 'arrow', bonuses: { rng: 12, rngStr: 49 },
    examine: 'Arrows with rune heads.', icon: 'arrow', color: '#4fa8b8'
  },
  bolt_rack: {
    id: 'bolt_rack', name: 'Bolt rack', stackable: true, value: 120,
    slot: 'ammo', ammoType: 'bolt', bonuses: { rng: 15, rngStr: 55 },
    examine: 'A rack of bolts for Karil\'s crossbow.', icon: 'bolts', color: '#5c4c47'
  },

  // Food & Potions
  raw_shrimps: { id: 'raw_shrimps', name: 'Raw shrimps', value: 5, raw: true, cookedId: 'shrimps', cookLvl: 1, cookXp: 30, examine: 'I should try cooking this.', icon: 'fish', color: '#d98f98' },
  shrimps: { id: 'shrimps', name: 'Shrimps', value: 8, heal: 3, action: 'Eat', examine: 'Some nicely cooked shrimps.', icon: 'fish', color: '#e66c4e' },
  raw_trout: { id: 'raw_trout', name: 'Raw trout', value: 25, raw: true, cookedId: 'trout', cookLvl: 15, cookXp: 70, examine: 'I should try cooking this.', icon: 'fish', color: '#8ca3b0' },
  trout: { id: 'trout', name: 'Trout', value: 40, heal: 7, action: 'Eat', examine: 'Some nicely cooked trout.', icon: 'fish', color: '#c47b47' },
  lobster: { id: 'lobster', name: 'Lobster', value: 160, heal: 12, action: 'Eat', examine: 'This looks tricky to eat.', icon: 'lobster', color: '#d4432a' },
  monkfish: { id: 'monkfish', name: 'Monkfish', value: 380, heal: 16, action: 'Eat', examine: 'Some nicely cooked monkfish.', icon: 'fish', color: '#9c7c5c' },
  shark: { id: 'shark', name: 'Shark', value: 820, heal: 20, action: 'Eat', examine: 'I\'d better be careful eating this.', icon: 'shark', color: '#6b7d8c' },
  karambwan: { id: 'karambwan', name: 'Cooked karambwan', value: 750, heal: 18, comboEat: true, action: 'Eat', examine: 'A delicious sea urchin. Can be combo-eaten!', icon: 'karambwan', color: '#53824d' },

  prayer_pot_4: { id: 'prayer_pot_4', name: 'Prayer potion(4)', value: 9000, action: 'Drink', prayerRestore: true, nextDose: 'prayer_pot_3', doses: 4, examine: '4 doses of prayer restore potion.', icon: 'potion', color: '#45d4a0' },
  prayer_pot_3: { id: 'prayer_pot_3', name: 'Prayer potion(3)', value: 6750, action: 'Drink', prayerRestore: true, nextDose: 'prayer_pot_2', doses: 3, examine: '3 doses of prayer restore potion.', icon: 'potion', color: '#45d4a0' },
  prayer_pot_2: { id: 'prayer_pot_2', name: 'Prayer potion(2)', value: 4500, action: 'Drink', prayerRestore: true, nextDose: 'prayer_pot_1', doses: 2, examine: '2 doses of prayer restore potion.', icon: 'potion', color: '#45d4a0' },
  prayer_pot_1: { id: 'prayer_pot_1', name: 'Prayer potion(1)', value: 2250, action: 'Drink', prayerRestore: true, nextDose: null, doses: 1, examine: '1 dose of prayer restore potion.', icon: 'potion', color: '#45d4a0' },

  super_combat_4: { id: 'super_combat_4', name: 'Super combat(4)', value: 12000, action: 'Drink', boostCombat: true, nextDose: 'super_combat_3', doses: 4, examine: 'Boosts Attack, Strength, and Defence.', icon: 'potion', color: '#3b9c43' },
  super_combat_3: { id: 'super_combat_3', name: 'Super combat(3)', value: 9000, action: 'Drink', boostCombat: true, nextDose: 'super_combat_2', doses: 3, examine: 'Boosts Attack, Strength, and Defence.', icon: 'potion', color: '#3b9c43' },
  super_combat_2: { id: 'super_combat_2', name: 'Super combat(2)', value: 6000, action: 'Drink', boostCombat: true, nextDose: 'super_combat_1', doses: 2, examine: 'Boosts Attack, Strength, and Defence.', icon: 'potion', color: '#3b9c43' },
  super_combat_1: { id: 'super_combat_1', name: 'Super combat(1)', value: 3000, action: 'Drink', boostCombat: true, nextDose: null, doses: 1, examine: 'Boosts Attack, Strength, and Defence.', icon: 'potion', color: '#3b9c43' },

  // Skilling & Drops
  logs: { id: 'logs', name: 'Logs', value: 12, examine: 'A number of wooden logs.', icon: 'logs', color: '#7a5230' },
  oak_logs: { id: 'oak_logs', name: 'Oak logs', value: 45, examine: 'Logs cut from an oak tree.', icon: 'logs', color: '#9c6e3b' },
  bones: { id: 'bones', name: 'Bones', value: 40, action: 'Bury', prayerXp: 15, examine: 'Bones are for burying!', icon: 'bones', color: '#e6e1d3' },
  big_bones: { id: 'big_bones', name: 'Big bones', value: 120, action: 'Bury', prayerXp: 45, examine: 'Ew, it\'s a pile of big bones.', icon: 'bones', color: '#d9d0b8' },
  dragon_bones: { id: 'dragon_bones', name: 'Dragon bones', value: 2000, action: 'Bury', prayerXp: 72, examine: 'These would feed a dog for months!', icon: 'bones', color: '#c9b98f' },
  black_dragonhide: { id: 'black_dragonhide', name: 'Black dragonhide', value: 2800, examine: 'The scaly rough hide of the King Black Dragon.', icon: 'hide', color: '#33333d' },
  cowhide: { id: 'cowhide', name: 'Cowhide', value: 110, examine: 'I should take this to a tanner or sell it.', icon: 'hide', color: '#9c8a72' },
  crystal_key_half: { id: 'crystal_key_half', name: 'Loop half of key', value: 16500, examine: 'A rare half of a crystal key.', icon: 'key', color: '#78d4e8' },

  // Weapons
  bronze_sword: {
    id: 'bronze_sword', name: 'Bronze sword', value: 26, slot: 'weapon', weaponType: 'melee', speed: 4,
    bonuses: { att: 4, str: 5 }, examine: 'A razor sharp bronze sword.', icon: 'sword', color: '#b3743b'
  },
  rune_scimitar: {
    id: 'rune_scimitar', name: 'Rune scimitar', value: 25600, slot: 'weapon', weaponType: 'melee', speed: 4,
    req: { attack: 40 }, bonuses: { att: 45, str: 44 },
    examine: 'A vicious, curved rune sword.', icon: 'scimitar', color: '#4fa8b8'
  },
  dragon_scimitar: {
    id: 'dragon_scimitar', name: 'Dragon scimitar', value: 100000, slot: 'weapon', weaponType: 'melee', speed: 4,
    req: { attack: 60 }, bonuses: { att: 67, str: 66 },
    spec: { name: 'Sever', cost: 55, accMult: 1.25, dmgMult: 1.15, hits: 1, desc: 'Slashes with increased accuracy and damage.' },
    examine: 'A vicious, curved dragon sword.', icon: 'scimitar', color: '#c42b2b'
  },
  dragon_dagger: {
    id: 'dragon_dagger', name: 'Dragon dagger(p++)', value: 30000, slot: 'weapon', weaponType: 'melee', speed: 4,
    req: { attack: 60 }, bonuses: { att: 40, str: 40 },
    spec: { name: 'Puncture', cost: 25, accMult: 1.15, dmgMult: 1.15, hits: 2, desc: 'Two rapid slashes with boosted accuracy & damage!' },
    examine: 'A powerful dagger coated in deadly poison.', icon: 'dagger', color: '#c42b2b'
  },
  abyssal_whip: {
    id: 'abyssal_whip', name: 'Abyssal whip', value: 1850000, slot: 'weapon', weaponType: 'melee', speed: 4,
    req: { attack: 70 }, bonuses: { att: 82, str: 82 },
    spec: { name: 'Energy Drain', cost: 50, accMult: 1.25, dmgMult: 1.1, hits: 1, desc: 'Strikes accurately and restores 10% run energy.' },
    examine: 'A weapon from the abyss.', icon: 'whip', color: '#7a2c38'
  },
  ibans_staff: {
    id: 'ibans_staff', name: 'Iban\'s staff', value: 120000, slot: 'weapon', weaponType: 'magic', speed: 5,
    autocast: 'iban_blast', req: { magic: 50 }, bonuses: { att: 10, str: 10, mag: 15 },
    examine: 'An ancient staff empowering the devastating Iban Blast spell.', icon: 'staff', color: '#8c2323'
  },
  magic_shortbow: {
    id: 'magic_shortbow', name: 'Magic shortbow', value: 2400, slot: 'weapon', weaponType: 'ranged', ammoType: 'arrow', speed: 3, twoHanded: true,
    req: { ranged: 50 }, bonuses: { rng: 69 },
    spec: { name: 'Snapshot', cost: 55, accMult: 1.0, dmgMult: 1.0, hits: 2, desc: 'Fires two rapid arrows at once!' },
    examine: 'A shortbow carved from magic logs.', icon: 'bow', color: '#6b4c8c'
  },

  // Standard Armour & Accessories
  helm_of_neitiznot: {
    id: 'helm_of_neitiznot', name: 'Helm of neitiznot', value: 50000, slot: 'head',
    bonuses: { def: 32, str: 3, pray: 3 }, examine: 'A regal fremennik helm.', icon: 'helm', color: '#d4c89a'
  },
  rune_platebody: {
    id: 'rune_platebody', name: 'Rune platebody', value: 65000, slot: 'body', req: { defence: 40 },
    bonuses: { def: 82, mag: -20 }, examine: 'Provides excellent protection.', icon: 'body', color: '#4fa8b8'
  },
  rune_platelegs: {
    id: 'rune_platelegs', name: 'Rune platelegs', value: 64000, slot: 'legs', req: { defence: 40 },
    bonuses: { def: 51, mag: -15 }, examine: 'These look pretty heavy.', icon: 'legs', color: '#4fa8b8'
  },
  rune_kiteshield: {
    id: 'rune_kiteshield', name: 'Rune kiteshield', value: 54400, slot: 'shield', req: { defence: 40 },
    bonuses: { def: 46, mag: -6 }, examine: 'A large metal shield.', icon: 'shield', color: '#4fa8b8'
  },
  black_dhide_body: {
    id: 'black_dhide_body', name: 'Black d\'hide body', value: 13480, slot: 'body',
    bonuses: { def: 52, rng: 30, mag: -10 }, examine: 'Made from 100% real black dragonhide.', icon: 'body', color: '#383840'
  },
  mystic_robe_top: {
    id: 'mystic_robe_top', name: 'Mystic robe top', value: 120000, slot: 'body',
    bonuses: { def: 18, mag: 20 }, examine: 'Magical blue enchanted robes.', icon: 'body', color: '#3566b8'
  },
  fire_cape: {
    id: 'fire_cape', name: 'Fire cape', value: 60000, slot: 'cape',
    bonuses: { def: 11, str: 4, att: 1, mag: 1, rng: 1, pray: 2 },
    examine: 'A cape forged in the Fight Caves.', icon: 'cape', color: '#e65a17'
  },
  amulet_of_fury: {
    id: 'amulet_of_fury', name: 'Amulet of fury', value: 2400000, slot: 'neck',
    bonuses: { att: 10, str: 8, def: 15, mag: 10, rng: 10, pray: 5 },
    examine: 'A very powerful onyx amulet.', icon: 'amulet', color: '#d97e26'
  },
  barrows_gloves: {
    id: 'barrows_gloves', name: 'Barrows gloves', value: 130000, slot: 'hands',
    bonuses: { att: 12, str: 12, def: 12, mag: 6, rng: 12 },
    examine: 'The finest Culinaromancer gloves.', icon: 'gloves', color: '#7d6b47'
  },
  dragon_boots: {
    id: 'dragon_boots', name: 'Dragon boots', value: 250000, slot: 'feet',
    bonuses: { def: 17, str: 4 }, examine: 'Some spiky dragon metal boots.', icon: 'boots', color: '#c42b2b'
  },
  berserker_ring: {
    id: 'berserker_ring', name: 'Berserker ring', value: 3200000, slot: 'ring',
    bonuses: { str: 4, def: 4 }, examine: 'A ring of Fremennik might.', icon: 'ring', color: '#9c7d4b'
  },

  // Slayer & King Black Dragon rewards
  slayer_helm: {
    id: 'slayer_helm', name: 'Slayer helmet', value: 90000, slot: 'head', req: { defence: 10 },
    bonuses: { def: 30, mag: 3, rng: 3 }, examine: '+15% accuracy and damage against your Slayer task.', icon: 'helm', color: '#2f3a33'
  },
  anti_dragon_shield: {
    id: 'anti_dragon_shield', name: 'Anti-dragon shield', value: 2000, slot: 'shield', dragonfireShield: true,
    bonuses: { def: 7 }, examine: 'Absorbs most of a dragon\'s breath.', icon: 'shield', color: '#7a4a35'
  },
  dragonfire_shield: {
    id: 'dragonfire_shield', name: 'Dragonfire shield', value: 3400000, slot: 'shield', dragonfireShield: true,
    req: { defence: 70 }, bonuses: { def: 75, str: 7 }, examine: 'A dragon\'s visage, forged into a shield. Absorbs dragon breath.', icon: 'shield', color: '#5a1f1f'
  },
  dragon_med_helm: {
    id: 'dragon_med_helm', name: 'Dragon med helm', value: 100000, slot: 'head', req: { defence: 60 },
    bonuses: { def: 38 }, examine: 'Makes the wearer pretty intimidating.', icon: 'helm', color: '#c42b2b'
  },
  dragon_platelegs: {
    id: 'dragon_platelegs', name: 'Dragon platelegs', value: 270000, slot: 'legs', req: { defence: 60 },
    bonuses: { def: 68, mag: -15 }, examine: 'These look pretty heavy.', icon: 'legs', color: '#c42b2b'
  },

  // === BARROWS UNIQUE EQUIPMENT (Authentic 24-piece Collection Log highlights!) ===
  // Dharok's Set
  dharoks_greataxe: {
    id: 'dharoks_greataxe', name: 'Dharok\'s greataxe', value: 1450000, slot: 'weapon', weaponType: 'melee', speed: 7, twoHanded: true, barrowsSet: 'dharok',
    req: { attack: 70, strength: 70 }, bonuses: { att: 95, str: 105 },
    examine: 'Dharok the Wretched\'s mighty greataxe. Massive damage at low HP with full set!', icon: 'greataxe', color: '#5c5952'
  },
  dharoks_helm: {
    id: 'dharoks_helm', name: 'Dharok\'s helm', value: 480000, slot: 'head', barrowsSet: 'dharok',
    req: { defence: 70 }, bonuses: { def: 58 }, examine: 'Dharok the Wretched\'s horned iron helm.', icon: 'helm', color: '#5c5952'
  },
  dharoks_platebody: {
    id: 'dharoks_platebody', name: 'Dharok\'s platebody', value: 620000, slot: 'body', barrowsSet: 'dharok',
    req: { defence: 70 }, bonuses: { def: 122, mag: -20 }, examine: 'Dharok the Wretched\'s heavy platebody.', icon: 'body', color: '#5c5952'
  },
  dharoks_platelegs: {
    id: 'dharoks_platelegs', name: 'Dharok\'s platelegs', value: 690000, slot: 'legs', barrowsSet: 'dharok',
    req: { defence: 70 }, bonuses: { def: 90, mag: -15 }, examine: 'Dharok the Wretched\'s heavy platelegs.', icon: 'legs', color: '#5c5952'
  },

  // Ahrim's Set
  ahrims_staff: {
    id: 'ahrims_staff', name: 'Ahrim\'s staff', value: 290000, slot: 'weapon', weaponType: 'magic', speed: 5, autocast: 'iban_blast', barrowsSet: 'ahrim',
    req: { magic: 70 }, bonuses: { mag: 20, str: 15 }, examine: 'Ahrim the Blighted\'s cursed staff (+5% Magic damage).', icon: 'staff', color: '#473c36'
  },
  ahrims_hood: {
    id: 'ahrims_hood', name: 'Ahrim\'s hood', value: 240000, slot: 'head', barrowsSet: 'ahrim',
    req: { magic: 70, defence: 70 }, bonuses: { def: 26, mag: 8 }, examine: 'Ahrim the Blighted\'s dark hood.', icon: 'hood', color: '#473c36'
  },
  ahrims_robetop: {
    id: 'ahrims_robetop', name: 'Ahrim\'s robetop', value: 3100000, slot: 'body', barrowsSet: 'ahrim',
    req: { magic: 70, defence: 70 }, bonuses: { def: 52, mag: 30 }, examine: 'Ahrim the Blighted\'s prized mage robetop.', icon: 'body', color: '#473c36'
  },
  ahrims_robeskirt: {
    id: 'ahrims_robeskirt', name: 'Ahrim\'s robeskirt', value: 2850000, slot: 'legs', barrowsSet: 'ahrim',
    req: { magic: 70, defence: 70 }, bonuses: { def: 42, mag: 22 }, examine: 'Ahrim the Blighted\'s prized mage robeskirt.', icon: 'legs', color: '#473c36'
  },

  // Karil's Set
  karils_crossbow: {
    id: 'karils_crossbow', name: 'Karil\'s crossbow', value: 420000, slot: 'weapon', weaponType: 'ranged', ammoType: 'bolt', speed: 3, twoHanded: true, barrowsSet: 'karil',
    req: { ranged: 70 }, bonuses: { rng: 84, rngStr: 55 }, examine: 'Karil the Tainted\'s rapid-fire repeating crossbow.', icon: 'crossbow', color: '#4d413b'
  },
  karils_coif: {
    id: 'karils_coif', name: 'Karil\'s coif', value: 180000, slot: 'head', barrowsSet: 'karil',
    req: { ranged: 70, defence: 70 }, bonuses: { def: 32, rng: 7 }, examine: 'Karil the Tainted\'s leather coif.', icon: 'hood', color: '#4d413b'
  },
  karils_leathertop: {
    id: 'karils_leathertop', name: 'Karil\'s leathertop', value: 2600000, slot: 'body', barrowsSet: 'karil',
    req: { ranged: 70, defence: 70 }, bonuses: { def: 75, rng: 34 }, examine: 'Karil the Tainted\'s spiked leather armour.', icon: 'body', color: '#4d413b'
  },
  karils_leatherskirt: {
    id: 'karils_leatherskirt', name: 'Karil\'s leatherskirt', value: 650000, slot: 'legs', barrowsSet: 'karil',
    req: { ranged: 70, defence: 70 }, bonuses: { def: 58, rng: 20 }, examine: 'Karil the Tainted\'s spiked leather skirt.', icon: 'legs', color: '#4d413b'
  },

  // Guthan's Set
  guthans_warspear: {
    id: 'guthans_warspear', name: 'Guthan\'s warspear', value: 780000, slot: 'weapon', weaponType: 'melee', speed: 5, twoHanded: true, barrowsSet: 'guthan',
    req: { attack: 70 }, bonuses: { att: 75, str: 75 }, examine: 'Guthan the Infested\'s healing warspear.', icon: 'spear', color: '#5c6654'
  },
  guthans_helm: {
    id: 'guthans_helm', name: 'Guthan\'s helm', value: 390000, slot: 'head', barrowsSet: 'guthan',
    req: { defence: 70 }, bonuses: { def: 58 }, examine: 'Guthan the Infested\'s plated helm.', icon: 'helm', color: '#5c6654'
  },
  guthans_platebody: {
    id: 'guthans_platebody', name: 'Guthan\'s platebody', value: 440000, slot: 'body', barrowsSet: 'guthan',
    req: { defence: 70 }, bonuses: { def: 120, mag: -20 }, examine: 'Guthan the Infested\'s curved platebody.', icon: 'body', color: '#5c6654'
  },
  guthans_chainskirt: {
    id: 'guthans_chainskirt', name: 'Guthan\'s chainskirt', value: 460000, slot: 'legs', barrowsSet: 'guthan',
    req: { defence: 70 }, bonuses: { def: 88, mag: -15 }, examine: 'Guthan the Infested\'s heavy chainskirt.', icon: 'legs', color: '#5c6654'
  },

  // Verac's Set
  veracs_flail: {
    id: 'veracs_flail', name: 'Verac\'s flail', value: 360000, slot: 'weapon', weaponType: 'melee', speed: 5, twoHanded: true, barrowsSet: 'verac',
    req: { attack: 70 }, bonuses: { att: 82, str: 72, pray: 6 }, examine: 'Verac the Defiled\'s prayer-blessed flail.', icon: 'flail', color: '#6b655c'
  },
  veracs_helm: {
    id: 'veracs_helm', name: 'Verac\'s helm', value: 410000, slot: 'head', barrowsSet: 'verac',
    req: { defence: 70 }, bonuses: { def: 55, pray: 3 }, examine: 'Verac the Defiled\'s horned helm.', icon: 'helm', color: '#6b655c'
  },
  veracs_brassard: {
    id: 'veracs_brassard', name: 'Verac\'s brassard', value: 330000, slot: 'body', barrowsSet: 'verac',
    req: { defence: 70 }, bonuses: { def: 96, pray: 5 }, examine: 'Verac the Defiled\'s bronze-strapped armour.', icon: 'body', color: '#6b655c'
  },
  veracs_plateskirt: {
    id: 'veracs_plateskirt', name: 'Verac\'s plateskirt', value: 890000, slot: 'legs', barrowsSet: 'verac',
    req: { defence: 70 }, bonuses: { def: 90, pray: 4 }, examine: 'Verac the Defiled\'s prized prayer plateskirt.', icon: 'legs', color: '#6b655c'
  },

  // Torag's Set
  torags_hammers: {
    id: 'torags_hammers', name: 'Torag\'s hammers', value: 190000, slot: 'weapon', weaponType: 'melee', speed: 5, twoHanded: true, barrowsSet: 'torag',
    req: { attack: 70, strength: 70 }, bonuses: { att: 85, str: 72 }, examine: 'Torag the Corrupted\'s twin warhammers.', icon: 'hammers', color: '#4b4e54'
  },
  torags_helm: {
    id: 'torags_helm', name: 'Torag\'s helm', value: 210000, slot: 'head', barrowsSet: 'torag',
    req: { defence: 70 }, bonuses: { def: 59 }, examine: 'Torag the Corrupted\'s grim iron helm.', icon: 'helm', color: '#4b4e54'
  },
  torags_platebody: {
    id: 'torags_platebody', name: 'Torag\'s platebody', value: 410000, slot: 'body', barrowsSet: 'torag',
    req: { defence: 70 }, bonuses: { def: 122, mag: -20 }, examine: 'Torag the Corrupted\'s sturdy platebody.', icon: 'body', color: '#4b4e54'
  },
  torags_platelegs: {
    id: 'torags_platelegs', name: 'Torag\'s platelegs', value: 430000, slot: 'legs', barrowsSet: 'torag',
    req: { defence: 70 }, bonuses: { def: 92, mag: -15 }, examine: 'Torag the Corrupted\'s sturdy platelegs.', icon: 'legs', color: '#4b4e54'
  },
};

// === MINING & SMITHING ===
export const ORES = {
  copper_ore: { name: 'Copper ore', level: 1, xp: 17.5, respawn: 4, value: 8, color: '#b8743c' },
  tin_ore: { name: 'Tin ore', level: 1, xp: 17.5, respawn: 4, value: 8, color: '#a9adb0' },
  iron_ore: { name: 'Iron ore', level: 15, xp: 35, respawn: 9, value: 35, color: '#8a4a35' },
  coal: { name: 'Coal', level: 30, xp: 50, respawn: 25, value: 60, color: '#26262b' },
  mithril_ore: { name: 'Mithril ore', level: 55, xp: 80, respawn: 50, value: 200, color: '#4a5a9c' },
  adamantite_ore: { name: 'Adamantite ore', level: 70, xp: 95, respawn: 90, value: 550, color: '#4d7a5c' },
  runite_ore: { name: 'Runite ore', level: 85, xp: 125, respawn: 180, value: 4000, color: '#4fa8b8' },
};
for (const [id, ore] of Object.entries(ORES)) {
  ITEMS[id] = { id, name: ore.name, value: ore.value, examine: 'Smelt this at a furnace.', icon: 'ore', color: ore.color };
}

// Each metal: smelting recipe, then the first Smithing level and stats of what the anvil makes from it
const METALS = [
  { id: 'bronze', name: 'Bronze', color: '#b3743b', ores: { copper_ore: 1, tin_ore: 1 }, smeltLvl: 1, smeltXp: 6.2, smithLvl: 1, smithXp: 12.5, barValue: 30, wearLvl: 1, scim: [7, 6], def: { full_helm: 4, platelegs: 8, kiteshield: 8, platebody: 15 } },
  { id: 'iron', name: 'Iron', color: '#7d7670', ores: { iron_ore: 1 }, smeltLvl: 15, smeltXp: 12.5, smithLvl: 15, smithXp: 25, barValue: 100, wearLvl: 1, scim: [10, 9], def: { full_helm: 6, platelegs: 11, kiteshield: 10, platebody: 21 } },
  { id: 'steel', name: 'Steel', color: '#a8adb3', ores: { iron_ore: 1, coal: 2 }, smeltLvl: 30, smeltXp: 17.5, smithLvl: 30, smithXp: 37.5, barValue: 350, wearLvl: 5, scim: [15, 14], def: { full_helm: 9, platelegs: 17, kiteshield: 15, platebody: 32 } },
  { id: 'mithril', name: 'Mithril', color: '#5a6bb0', ores: { mithril_ore: 1, coal: 4 }, smeltLvl: 50, smeltXp: 30, smithLvl: 50, smithXp: 50, barValue: 900, wearLvl: 20, scim: [21, 20], def: { full_helm: 13, platelegs: 24, kiteshield: 22, platebody: 46 } },
  { id: 'adamant', name: 'Adamant', color: '#5a8c6a', ores: { adamantite_ore: 1, coal: 6 }, smeltLvl: 70, smeltXp: 37.5, smithLvl: 70, smithXp: 62.5, barValue: 2400, wearLvl: 30, scim: [29, 28], def: { full_helm: 19, platelegs: 33, kiteshield: 31, platebody: 65 } },
  { id: 'rune', name: 'Rune', color: '#4fa8b8', ores: { runite_ore: 1, coal: 8 }, smeltLvl: 85, smeltXp: 50, smithLvl: 85, smithXp: 75, barValue: 10000, wearLvl: 40, scim: [45, 44], def: { full_helm: 30, platelegs: 51, kiteshield: 46, platebody: 82 } },
];

const SMITH_SHAPES = [
  { id: 'scimitar', name: 'scimitar', slot: 'weapon', icon: 'scimitar', bars: 2, lvl: 5 },
  { id: 'full_helm', name: 'full helm', slot: 'head', icon: 'helm', bars: 2, lvl: 7 },
  { id: 'kiteshield', name: 'kiteshield', slot: 'shield', icon: 'shield', bars: 3, lvl: 12 },
  { id: 'platelegs', name: 'platelegs', slot: 'legs', icon: 'legs', bars: 3, lvl: 14 },
  { id: 'platebody', name: 'platebody', slot: 'body', icon: 'body', bars: 5, lvl: 18 },
];

export const SMELTING = [];
export const SMITHING = [];

for (const m of METALS) {
  const barId = `${m.id}_bar`;
  ITEMS[barId] = { id: barId, name: `${m.name} bar`, value: m.barValue, examine: `A bar of ${m.id}. Work it at an anvil.`, icon: 'bar', color: m.color };
  SMELTING.push({ item: barId, level: m.smeltLvl, xp: m.smeltXp, materials: m.ores });

  for (const shape of SMITH_SHAPES) {
    const itemId = `${m.id}_${shape.id}`;
    // Rune scimitar, legs, body and shield already exist above and keep their own stats
    if (!ITEMS[itemId]) {
      const isWeapon = shape.slot === 'weapon';
      ITEMS[itemId] = {
        id: itemId, name: `${m.name} ${shape.name}`, value: Math.round(m.barValue * shape.bars * 1.2), slot: shape.slot,
        ...(isWeapon ? { weaponType: 'melee', speed: 4 } : {}),
        req: { [isWeapon ? 'attack' : 'defence']: m.wearLvl },
        bonuses: isWeapon ? { att: m.scim[0], str: m.scim[1] } : { def: m.def[shape.id] },
        examine: `Forged from ${m.id} bars.`, icon: shape.icon, color: m.color
      };
    }
    SMITHING.push({
      item: itemId, level: Math.min(99, m.smithLvl + shape.lvl - 1), xp: m.smithXp * shape.bars,
      materials: { [barId]: shape.bars }
    });
  }
}

export const BARROWS_UNIQUES_BY_BROTHER = {
  dharok: ['dharoks_greataxe', 'dharoks_helm', 'dharoks_platebody', 'dharoks_platelegs'],
  ahrim: ['ahrims_staff', 'ahrims_hood', 'ahrims_robetop', 'ahrims_robeskirt'],
  karil: ['karils_crossbow', 'karils_coif', 'karils_leathertop', 'karils_leatherskirt'],
  guthan: ['guthans_warspear', 'guthans_helm', 'guthans_platebody', 'guthans_chainskirt'],
  verac: ['veracs_flail', 'veracs_helm', 'veracs_brassard', 'veracs_plateskirt'],
  torag: ['torags_hammers', 'torags_helm', 'torags_platebody', 'torags_platelegs'],
};

export const ALL_BARROWS_UNIQUES = Object.values(BARROWS_UNIQUES_BY_BROTHER).flat();

export const SPELLS = {
  home_teleport: {
    id: 'home_teleport', name: 'Lumbridge Teleport', level: 1, type: 'teleport', dest: 'lumbridge',
    runes: {}, xp: 0, color: '#64b5f6', desc: 'Teleports you back to Lumbridge Courtyard.'
  },
  barrows_teleport: {
    id: 'barrows_teleport', name: 'Barrows Teleport', level: 1, type: 'teleport', dest: 'barrows',
    runes: {}, xp: 0, color: '#8e6bd6', desc: 'Teleports you straight to the Morytania Barrows mounds!'
  },
  wind_strike: {
    id: 'wind_strike', name: 'Wind Strike', level: 1, type: 'combat', maxHit: 8, xp: 11.5,
    runes: { air_rune: 1, mind_rune: 1 }, color: '#e6f2ff', projColor: '#d4f0ff',
    desc: 'A basic air missile spell.'
  },
  water_bolt: {
    id: 'water_bolt', name: 'Water Bolt', level: 23, type: 'combat', maxHit: 12, xp: 22.5,
    runes: { water_rune: 2, chaos_rune: 1 }, color: '#4da6ff', projColor: '#3897f0',
    desc: 'A medium water missile spell.'
  },
  fire_blast: {
    id: 'fire_blast', name: 'Fire Blast', level: 59, type: 'combat', maxHit: 18, xp: 34.5,
    runes: { fire_rune: 4, death_rune: 1 }, color: '#ff6b2b', projColor: '#ff5117',
    desc: 'A blazing fire spell effective against melee Barrows brothers.'
  },
  iban_blast: {
    id: 'iban_blast', name: 'Iban Blast', level: 50, type: 'combat', maxHit: 25, xp: 38,
    runes: { fire_rune: 5, death_rune: 1 }, color: '#e6392e', projColor: '#ff2424',
    desc: 'Iconic Barrows meta spell! Hits up to 25 through heavy melee armour.'
  },
  ice_burst: {
    id: 'ice_burst', name: 'Ice Burst', level: 70, type: 'combat', maxHit: 22, xp: 46, freezeTicks: 8,
    runes: { water_rune: 4, chaos_rune: 2, death_rune: 2 }, color: '#78e6ff', projColor: '#52d6ff',
    desc: 'Freezes your opponent in place for 8 ticks (4.8s)!'
  },
  high_alch: {
    id: 'high_alch', name: 'High Alchemy', level: 55, type: 'utility', xp: 65,
    runes: { fire_rune: 5 }, color: '#f5cc3b',
    desc: 'Converts the last non-equipped valuable item in inventory into coins.'
  }
};

export const PRAYERS = [
  { id: 'thick_skin', name: 'Thick Skin', level: 1, drain: 1, group: 'def', defMult: 1.05, desc: '+5% Defence' },
  { id: 'burst_of_strength', name: 'Burst of Strength', level: 4, drain: 1, group: 'str', strMult: 1.05, desc: '+5% Strength' },
  { id: 'clarity_of_thought', name: 'Clarity of Thought', level: 7, drain: 1, group: 'att', attMult: 1.05, desc: '+5% Attack' },
  { id: 'eagle_eye', name: 'Eagle Eye', level: 44, drain: 4, group: 'off', rngMult: 1.15, desc: '+15% Ranged' },
  { id: 'mystic_might', name: 'Mystic Might', level: 45, drain: 4, group: 'off', magMult: 1.15, desc: '+15% Magic' },
  { id: 'protect_magic', name: 'Protect from Magic', level: 37, drain: 4, group: 'overhead', overhead: 'magic', desc: 'Blocks 100% of Magic damage from NPCs (Ahrim!)' },
  { id: 'protect_missiles', name: 'Protect from Missiles', level: 40, drain: 4, group: 'overhead', overhead: 'ranged', desc: 'Blocks 100% of Ranged damage from NPCs (Karil!)' },
  { id: 'protect_melee', name: 'Protect from Melee', level: 43, drain: 4, group: 'overhead', overhead: 'melee', desc: 'Blocks 100% of Melee damage from NPCs (Dharok, Guthan, Torag!)' },
  { id: 'piety', name: 'Piety', level: 70, drain: 8, group: 'off', attMult: 1.20, strMult: 1.23, defMult: 1.25, desc: '+20% Attack, +23% Strength, +25% Defence' },
];

export const MONSTERS = {
  // Lumbridge overworld
  goblin: {
    id: 'goblin', name: 'Goblin', combatLevel: 5, maxHp: 12, att: 5, str: 4, def: 4, magDef: 0,
    style: 'melee', maxHit: 2, speed: 4, respawnTicks: 15, xpMult: 1,
    color: '#4f7a38', accent: '#7a5230', size: 0.72,
    examine: 'An ugly green creature.',
    drops: [
      { item: 'bones', min: 1, max: 1, chance: 1.0 },
      { item: 'coins', min: 15, max: 65, chance: 0.8 },
      { item: 'mind_rune', min: 3, max: 8, chance: 0.35 },
      { item: 'bronze_sword', min: 1, max: 1, chance: 0.12 }
    ]
  },
  cow: {
    id: 'cow', name: 'Cow', combatLevel: 2, maxHp: 14, att: 2, str: 2, def: 2, magDef: 0,
    style: 'melee', maxHit: 1, speed: 5, respawnTicks: 18, xpMult: 1,
    color: '#e8e4dc', accent: '#3d332c', size: 0.95, isQuadruped: true,
    examine: 'Converts grass to beef.',
    drops: [
      { item: 'bones', min: 1, max: 1, chance: 1.0 },
      { item: 'cowhide', min: 1, max: 1, chance: 1.0 }
    ]
  },
  dark_wizard: {
    id: 'dark_wizard', name: 'Dark wizard', combatLevel: 20, maxHp: 28, att: 18, str: 14, def: 12, magDef: 25,
    style: 'magic', maxHit: 5, speed: 5, respawnTicks: 22, xpMult: 1.05,
    color: '#2b2633', accent: '#9c2c2c', size: 0.85,
    examine: 'He works with the dark arts.',
    drops: [
      { item: 'bones', min: 1, max: 1, chance: 1.0 },
      { item: 'fire_rune', min: 8, max: 20, chance: 0.7 },
      { item: 'chaos_rune', min: 3, max: 9, chance: 0.45 },
      { item: 'death_rune', min: 2, max: 5, chance: 0.25 },
      { item: 'coins', min: 80, max: 240, chance: 0.6 }
    ]
  },

  // Barrows Brothers (Authentic stats & iconic mechanics!)
  dharok: {
    id: 'dharok', brotherId: 'dharok', name: 'Dharok the Wretched', combatLevel: 115,
    maxHp: 100, att: 90, str: 95, def: 90, magDef: -20, rngDef: 85,
    style: 'melee', maxHit: 29, speed: 6, isBrother: true,
    color: '#4c524a', accent: '#82947f', weaponVisual: 'greataxe', size: 1.08,
    cry: 'You dare disturb my rest!',
    tip: 'Use Protect from Melee! Hits harder at low HP (up to 58!). Weak to Magic.',
    examine: 'A towering spectral warrior wielding a massive greataxe.'
  },
  ahrim: {
    id: 'ahrim', brotherId: 'ahrim', name: 'Ahrim the Blighted', combatLevel: 98,
    maxHp: 100, att: 95, str: 80, def: 65, magDef: 95, rngDef: 20,
    style: 'magic', maxHit: 22, speed: 5, isBrother: true,
    color: '#3c313b', accent: '#b8422b', weaponVisual: 'staff', size: 1.02,
    cry: 'You dare disturb my rest!',
    tip: 'Use Protect from Magic! Weak to Ranged & Melee.',
    examine: 'A spectral mage crackling with fire magic.'
  },
  karil: {
    id: 'karil', brotherId: 'karil', name: 'Karil the Tainted', combatLevel: 98,
    maxHp: 100, att: 95, str: 85, def: 75, magDef: 45, rngDef: 95,
    style: 'ranged', maxHit: 18, speed: 3, isBrother: true,
    color: '#4a3d36', accent: '#998270', weaponVisual: 'crossbow', size: 1.02,
    cry: 'You dare disturb my rest!',
    tip: 'Use Protect from Missiles! Fires rapid crossbow bolts. Weak to Melee.',
    examine: 'A spectral ranger aiming a repeating crossbow.'
  },
  guthan: {
    id: 'guthan', brotherId: 'guthan', name: 'Guthan the Infested', combatLevel: 115,
    maxHp: 100, att: 90, str: 90, def: 90, magDef: -20, rngDef: 85,
    style: 'melee', maxHit: 22, speed: 5, isBrother: true,
    color: '#485947', accent: '#8ab07d', weaponVisual: 'spear', size: 1.06,
    cry: 'You dare disturb my rest!',
    tip: 'Use Protect from Melee! Heals himself if he lands a hit. Weak to Magic.',
    examine: 'A spectral spearman draped in corrupted plate.'
  },
  torag: {
    id: 'torag', brotherId: 'torag', name: 'Torag the Corrupted', combatLevel: 115,
    maxHp: 100, att: 90, str: 90, def: 95, magDef: -20, rngDef: 88,
    style: 'melee', maxHit: 21, speed: 5, isBrother: true,
    color: '#444852', accent: '#848da1', weaponVisual: 'hammers', size: 1.06,
    cry: 'You dare disturb my rest!',
    tip: 'Use Protect from Melee! Drains Run Energy on hit. Weak to Magic.',
    examine: 'A spectral juggernaut dual-wielding warhammers.'
  },
  verac: {
    id: 'verac', brotherId: 'verac', name: 'Verac the Defiled', combatLevel: 115,
    maxHp: 100, att: 90, str: 90, def: 85, magDef: -20, rngDef: 80,
    style: 'melee', maxHit: 23, speed: 5, isBrother: true,
    color: '#595248', accent: '#baa579', weaponVisual: 'flail', size: 1.06,
    cry: 'You dare disturb my rest!',
    tip: 'Can hit THROUGH Protect from Melee (25% chance)! Keep HP topped up. Weak to Magic.',
    examine: 'A spectral warrior swinging a prayer-piercing flail.'
  },

  // Barrows Catacombs Monsters (Reward Potential)
  crypt_rat: {
    id: 'crypt_rat', name: 'Giant crypt rat', combatLevel: 76, maxHp: 45, att: 45, str: 38, def: 32, magDef: 0,
    style: 'melee', maxHit: 6, speed: 4, respawnTicks: 30, rewardPotential: 14,
    color: '#6e6257', accent: '#a8907e', size: 0.72, isQuadruped: true,
    examine: 'A bloated rat thriving in the barrows tunnels.',
    drops: [{ item: 'bones', min: 1, max: 1, chance: 1.0 }]
  },
  bloodworm: {
    id: 'bloodworm', name: 'Bloodworm', combatLevel: 52, maxHp: 35, att: 38, str: 32, def: 26, magDef: 0,
    style: 'melee', maxHit: 5, speed: 4, respawnTicks: 30, rewardPotential: 12,
    color: '#9c2d35', accent: '#d95763', size: 0.65, isQuadruped: true,
    examine: 'A wriggling crimson parasite of the crypts.',
    drops: []
  },
  skeleton: {
    id: 'skeleton', name: 'Skeleton', combatLevel: 77, maxHp: 52, att: 52, str: 46, def: 40, magDef: -5,
    style: 'melee', maxHit: 8, speed: 4, respawnTicks: 30, rewardPotential: 18,
    color: '#d9d3c5', accent: '#7a756c', size: 0.88,
    examine: 'The animated remains of an ancient warrior.',
    drops: [
      { item: 'bones', min: 1, max: 1, chance: 1.0 },
      { item: 'chaos_rune', min: 2, max: 6, chance: 0.35 }
    ]
  },

  // Lumbridge Dungeon
  cave_crawler: {
    id: 'cave_crawler', name: 'Cave crawler', plural: 'cave crawlers', combatLevel: 23, maxHp: 22, att: 18, str: 16, def: 12, magDef: 0,
    style: 'melee', maxHit: 3, speed: 4, respawnTicks: 20, slayerLevel: 10,
    color: '#5f7d4a', accent: '#8fb06a', size: 0.75, isQuadruped: true,
    examine: 'It has a nasty bite. Requires Slayer 10.',
    drops: [
      { item: 'coins', min: 40, max: 160, chance: 0.7 },
      { item: 'iron_ore', min: 1, max: 1, chance: 0.3 },
      { item: 'chaos_rune', min: 2, max: 6, chance: 0.3 }
    ]
  },
  hill_giant: {
    id: 'hill_giant', name: 'Hill Giant', plural: 'Hill Giants', combatLevel: 28, maxHp: 35, att: 22, str: 24, def: 26, magDef: 0,
    style: 'melee', maxHit: 4, speed: 6, respawnTicks: 25,
    color: '#8a6d4c', accent: '#5e4630', headColor: '#c99a72', size: 1.35,
    examine: 'A very large foe.',
    drops: [
      { item: 'big_bones', min: 1, max: 1, chance: 1.0 },
      { item: 'coins', min: 60, max: 300, chance: 0.75 },
      { item: 'iron_ore', min: 1, max: 1, chance: 0.2 },
      { item: 'steel_scimitar', min: 1, max: 1, chance: 0.05 },
      { item: 'death_rune', min: 2, max: 6, chance: 0.15 }
    ]
  },
  bloodveld: {
    id: 'bloodveld', name: 'Bloodveld', plural: 'bloodvelds', combatLevel: 76, maxHp: 80, att: 60, str: 45, def: 34, magDef: 0,
    style: 'melee', maxHit: 6, speed: 4, respawnTicks: 28, slayerLevel: 50,
    color: '#9c4a4a', accent: '#d98080', size: 1.15, isQuadruped: true,
    examine: 'The tongue of evil. Requires Slayer 50.',
    drops: [
      { item: 'bones', min: 1, max: 1, chance: 1.0 },
      { item: 'blood_rune', min: 4, max: 12, chance: 0.4 },
      { item: 'coins', min: 200, max: 900, chance: 0.6 },
      { item: 'mithril_ore', min: 1, max: 1, chance: 0.12 },
      { item: 'rune_scimitar', min: 1, max: 1, chance: 0.02, rare: true }
    ]
  },
  lesser_demon: {
    id: 'lesser_demon', name: 'Lesser demon', plural: 'lesser demons', combatLevel: 82, maxHp: 79, att: 68, str: 67, def: 71, magDef: -10,
    style: 'melee', maxHit: 8, speed: 4, respawnTicks: 30, aggroRange: 3,
    color: '#8c2f22', accent: '#c4553a', headColor: '#a63a2a', size: 1.3,
    examine: 'Lesser, but still pretty big.',
    drops: [
      { item: 'fire_rune', min: 20, max: 60, chance: 0.5 },
      { item: 'death_rune', min: 3, max: 9, chance: 0.35 },
      { item: 'coins', min: 200, max: 800, chance: 0.6 },
      { item: 'coal', min: 1, max: 2, chance: 0.3 },
      { item: 'rune_full_helm', min: 1, max: 1, chance: 0.03, rare: true }
    ]
  },
  king_black_dragon: {
    id: 'king_black_dragon', name: 'King Black Dragon', plural: 'King Black Dragon', combatLevel: 276, maxHp: 240,
    att: 150, str: 150, def: 100, magDef: 10, rngDef: 60,
    style: 'melee', maxHit: 22, speed: 5, respawnTicks: 40, aggroRange: 8, attackRange: 8, radius: 0.8,
    color: '#25252d', accent: '#5b2a3c', size: 2, isDragon: true, isBoss: true, cry: 'ROOOAR!',
    examine: 'The biggest, meanest dragon around. Bring an anti-dragon shield!',
    drops: [
      { item: 'dragon_bones', min: 1, max: 1, chance: 1.0 },
      { item: 'black_dragonhide', min: 1, max: 2, chance: 1.0 },
      { item: 'coins', min: 3000, max: 12000, chance: 0.8 },
      { item: 'blood_rune', min: 20, max: 60, chance: 0.4 },
      { item: 'rune_arrow', min: 20, max: 60, chance: 0.4 },
      { item: 'runite_ore', min: 1, max: 1, chance: 0.15 },
      { item: 'dragon_med_helm', min: 1, max: 1, chance: 0.1, rare: true },
      { item: 'dragon_platelegs', min: 1, max: 1, chance: 0.07, rare: true },
      { item: 'dragonfire_shield', min: 1, max: 1, chance: 0.03, rare: true }
    ]
  }
};

// === SLAYER ===
export const SLAYER_TASKS = [
  { monster: 'cow', min: 8, max: 14, minCombat: 1, maxCombat: 40, where: 'the pasture north-east of the bridge' },
  { monster: 'goblin', min: 8, max: 15, minCombat: 1, maxCombat: 50, where: 'the fields east of the River Lum' },
  { monster: 'dark_wizard', min: 8, max: 14, minCombat: 15, maxCombat: 80, where: 'the dark circle south-west of the castle' },
  { monster: 'cave_crawler', min: 10, max: 18, minCombat: 15, maxCombat: 126, where: 'the first cave of Lumbridge Dungeon' },
  { monster: 'hill_giant', min: 10, max: 18, minCombat: 25, maxCombat: 126, where: 'the giants\' hall in Lumbridge Dungeon' },
  { monster: 'skeleton', min: 6, max: 12, minCombat: 60, maxCombat: 126, where: 'the Barrows Catacombs' },
  { monster: 'bloodveld', min: 10, max: 18, minCombat: 60, maxCombat: 126, where: 'the east cave of Lumbridge Dungeon' },
  { monster: 'lesser_demon', min: 8, max: 16, minCombat: 60, maxCombat: 126, where: 'the demon hall deep in Lumbridge Dungeon' },
  { monster: 'king_black_dragon', min: 2, max: 3, minCombat: 85, maxCombat: 126, where: 'the lair beyond the demon hall' },
];

export const SLAYER_REWARDS = [
  { id: 'helm', name: 'Slayer helmet', cost: 60, item: 'slayer_helm', count: 1, desc: '+15% accuracy and damage on task' },
  { id: 'prayer', name: '5 Prayer potions', cost: 20, item: 'prayer_pot_4', count: 5, desc: 'Sent to your bank if your bag is full' },
  { id: 'runes', name: '150 Blood runes', cost: 15, item: 'blood_rune', count: 150, desc: 'Sell them or save them' },
  { id: 'skip', name: 'Cancel current task', cost: 10, desc: 'Get a different assignment' },
];

export function monsterPlural(monsterId) {
  const m = MONSTERS[monsterId];
  return m.plural || `${m.name.toLowerCase()}s`;
}

export const BARROWS_BROTHERS_ORDER = ['dharok', 'ahrim', 'karil', 'guthan', 'torag', 'verac'];

export const SHOP_STOCK = [
  { item: 'spade', price: 10 },
  { item: 'lobster', price: 180 },
  { item: 'shark', price: 850 },
  { item: 'karambwan', price: 780 },
  { item: 'prayer_pot_4', price: 9200 },
  { item: 'super_combat_4', price: 12500 },
  { item: 'air_rune', price: 6 },
  { item: 'water_rune', price: 6 },
  { item: 'fire_rune', price: 6 },
  { item: 'mind_rune', price: 5 },
  { item: 'chaos_rune', price: 95 },
  { item: 'death_rune', price: 220 },
  { item: 'blood_rune', price: 390 },
  { item: 'rune_arrow', price: 160 },
  { item: 'bolt_rack', price: 130 },
  { item: 'ibans_staff', price: 95000 },
  { item: 'dragon_scimitar', price: 100000 },
  { item: 'dragon_dagger', price: 32000 },
  { item: 'abyssal_whip', price: 1850000 },
  { item: 'magic_shortbow', price: 2800 },
  { item: 'rune_axe', price: 12500 },
  { item: 'bronze_axe', price: 20 },
  { item: 'fishing_net', price: 10 },
  { item: 'bronze_pickaxe', price: 20 },
  { item: 'rune_pickaxe', price: 33000 },
  { item: 'hammer', price: 10 },
  { item: 'anti_dragon_shield', price: 2500 },
];

export function createAdventurerPreset() {
  return {
    mode: 'adventurer',
    skills: {
      attack: xpForLevel(70),
      strength: xpForLevel(70),
      defence: xpForLevel(70),
      ranged: xpForLevel(70),
      prayer: xpForLevel(60),
      magic: xpForLevel(72),
      hitpoints: xpForLevel(75),
      woodcutting: xpForLevel(45),
      fishing: xpForLevel(45),
      cooking: xpForLevel(50),
      mining: xpForLevel(45),
      smithing: xpForLevel(45),
      slayer: xpForLevel(50),
    },
    equipment: {
      head: 'helm_of_neitiznot',
      cape: 'fire_cape',
      neck: 'amulet_of_fury',
      ammo: 'rune_arrow',
      ammoCount: 250,
      weapon: 'ibans_staff',
      body: 'mystic_robe_top',
      shield: 'rune_kiteshield',
      legs: 'rune_platelegs',
      hands: 'barrows_gloves',
      feet: 'dragon_boots',
      ring: 'berserker_ring',
    },
    inventory: [
      { id: 'spade', count: 1 },
      { id: 'dragon_scimitar', count: 1 },
      { id: 'magic_shortbow', count: 1 },
      { id: 'dragon_dagger', count: 1 },
      { id: 'black_dhide_body', count: 1 },
      { id: 'rune_platebody', count: 1 },
      { id: 'fire_rune', count: 1500 },
      { id: 'death_rune', count: 350 },
      { id: 'water_rune', count: 400 },
      { id: 'chaos_rune', count: 200 },
      { id: 'prayer_pot_4', count: 1 },
      { id: 'prayer_pot_4', count: 1 },
      { id: 'prayer_pot_4', count: 1 },
      { id: 'super_combat_4', count: 1 },
      { id: 'shark', count: 1 },
      { id: 'shark', count: 1 },
      { id: 'shark', count: 1 },
      { id: 'shark', count: 1 },
      { id: 'shark', count: 1 },
      { id: 'shark', count: 1 },
      { id: 'karambwan', count: 1 },
      { id: 'karambwan', count: 1 },
      { id: 'karambwan', count: 1 },
      { id: 'coins', count: 150000 },
    ],
    bank: [
      { id: 'coins', count: 250000 },
      { id: 'shark', count: 40 },
      { id: 'karambwan', count: 25 },
      { id: 'lobster', count: 30 },
      { id: 'prayer_pot_4', count: 15 },
      { id: 'super_combat_4', count: 8 },
      { id: 'fire_rune', count: 3000 },
      { id: 'death_rune', count: 600 },
      { id: 'water_rune', count: 1000 },
      { id: 'air_rune', count: 1000 },
      { id: 'chaos_rune', count: 500 },
      { id: 'blood_rune', count: 200 },
      { id: 'rune_arrow', count: 500 },
      { id: 'bolt_rack', count: 250 },
      { id: 'rune_axe', count: 1 },
      { id: 'rune_pickaxe', count: 1 },
      { id: 'hammer', count: 1 },
      { id: 'anti_dragon_shield', count: 1 },
      { id: 'fishing_net', count: 1 },
      { id: 'spade', count: 1 },
    ]
  };
}

export function createFreshPreset() {
  return {
    mode: 'fresh',
    skills: {
      attack: xpForLevel(1),
      strength: xpForLevel(1),
      defence: xpForLevel(1),
      ranged: xpForLevel(1),
      prayer: xpForLevel(1),
      magic: xpForLevel(1),
      hitpoints: xpForLevel(10),
      woodcutting: xpForLevel(1),
      fishing: xpForLevel(1),
      cooking: xpForLevel(1),
      mining: xpForLevel(1),
      smithing: xpForLevel(1),
      slayer: xpForLevel(1),
    },
    equipment: {
      head: null, cape: null, neck: null, ammo: null, ammoCount: 0,
      weapon: 'bronze_sword', body: null, shield: null,
      legs: null, hands: null, feet: null, ring: null
    },
    inventory: [
      { id: 'bronze_axe', count: 1 },
      { id: 'bronze_pickaxe', count: 1 },
      { id: 'hammer', count: 1 },
      { id: 'fishing_net', count: 1 },
      { id: 'spade', count: 1 },
      { id: 'shrimps', count: 1 },
      { id: 'shrimps', count: 1 },
      { id: 'shrimps', count: 1 },
      { id: 'air_rune', count: 50 },
      { id: 'mind_rune', count: 50 },
      { id: 'coins', count: 500 },
    ],
    bank: [
      { id: 'lobster', count: 10 },
      { id: 'rune_scimitar', count: 1 },
    ]
  };
}
