// Old School RuneScape Clone — World Maps, Barrows Crypts & Pathfinding

import { ORES } from './data.js';

export const TILE = {
  GRASS: 0,
  PATH: 1,
  STONE: 2,
  WATER: 3,
  WALL: 4,
  BRIDGE: 5,
  SWAMP: 6,
  MOUND: 7,
  CRYPT_FLOOR: 8,
  CRYPT_WALL: 9,
  FENCE: 10,
  DARK_FLOOR: 11,
};

export function isWalkableTile(tile) {
  return tile !== TILE.WATER && tile !== TILE.WALL && tile !== TILE.CRYPT_WALL && tile !== TILE.FENCE;
}

// Canonical OSRS Barrows surface layout (34x34):
// NW: Verac, NE: Dharok, Center: Ahrim, SW: Torag, S: Karil, SE: Guthan
export const BARROWS_MOUNDS = [
  { brother: 'verac',  name: 'Verac\'s Mound',  cx: 9,  cy: 9  },
  { brother: 'dharok', name: 'Dharok\'s Mound', cx: 24, cy: 9  },
  { brother: 'ahrim',  name: 'Ahrim\'s Mound',  cx: 17, cy: 16 },
  { brother: 'torag',  name: 'Torag\'s Mound',  cx: 9,  cy: 23 },
  { brother: 'karil',  name: 'Karil\'s Mound',  cx: 17, cy: 25 },
  { brother: 'guthan', name: 'Guthan\'s Mound', cx: 24, cy: 23 },
];

function createGrid(w, h, fill) {
  return Array.from({ length: h }, () => new Uint8Array(w).fill(fill));
}

function fillRect(grid, x0, y0, x1, y1, val) {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (y >= 0 && y < grid.length && x >= 0 && x < grid[0].length) {
        grid[y][x] = val;
      }
    }
  }
}

function strokeRect(grid, x0, y0, x1, y1, val) {
  for (let x = x0; x <= x1; x++) {
    grid[y0][x] = val;
    grid[y1][x] = val;
  }
  for (let y = y0; y <= y1; y++) {
    grid[y][x0] = val;
    grid[y][x1] = val;
  }
}

function rock(id, ore, x, y) {
  const { name, level } = ORES[ore];
  const label = name.replace(' ore', '');
  return {
    id, type: 'rock', ore, name: `${label} rock`, action: 'Mine', x, y, solid: true, respawnTick: 0,
    examine: `A rocky outcrop holding ${label.toLowerCase()} (Lvl ${level} Mining).`
  };
}

export function buildLumbridgeMap() {
  const width = 36;
  const height = 36;
  const tiles = createGrid(width, height, TILE.GRASS);

  // Outer perimeter walls/trees boundary
  strokeRect(tiles, 0, 0, width - 1, height - 1, TILE.WALL);

  // River Lum running North-South around x=20..22
  for (let y = 1; y < height - 1; y++) {
    const shift = Math.round(Math.sin(y * 0.25) * 0.7);
    tiles[y][20 + shift] = TILE.WATER;
    tiles[y][21 + shift] = TILE.WATER;
    tiles[y][22 + shift] = TILE.WATER;
  }

  // Lumbridge Castle Courtyard (West side x=2..14, y=9..23)
  fillRect(tiles, 3, 10, 14, 22, TILE.STONE);
  strokeRect(tiles, 2, 9, 15, 23, TILE.WALL);
  // Castle Eastern Gate opening
  tiles[15][15] = TILE.PATH;
  tiles[16][15] = TILE.PATH;
  tiles[17][15] = TILE.PATH;
  // South courtyard exit
  tiles[23][8] = TILE.PATH;
  tiles[23][9] = TILE.PATH;
  // North courtyard exit
  tiles[9][8] = TILE.PATH;
  tiles[9][9] = TILE.PATH;

  // Cobblestone road from castle gate across bridge to Goblin/Cow fields
  fillRect(tiles, 15, 15, 31, 17, TILE.PATH);
  // Wooden bridge over River Lum
  fillRect(tiles, 19, 15, 23, 17, TILE.BRIDGE);
  // North-South paths
  fillRect(tiles, 8, 4, 9, 9, TILE.PATH);
  fillRect(tiles, 8, 23, 9, 31, TILE.PATH);
  fillRect(tiles, 27, 7, 28, 27, TILE.PATH);

  // Cow Pasture fence (North-East x=24..34, y=2..12)
  strokeRect(tiles, 24, 3, 33, 12, TILE.FENCE);
  tiles[12][27] = TILE.PATH;
  tiles[12][28] = TILE.PATH;

  // Dark Wizard stone circle (South-West)
  fillRect(tiles, 4, 27, 11, 32, TILE.DARK_FLOOR);

  // Objects
  const objects = [
    // Lumbridge Courtyard interactive stations
    { id: 'lumb_bank', type: 'bank', name: 'Bank chest', action: 'Bank', x: 5, y: 12, solid: true, examine: 'Safely store your Barrows loot and supplies.' },
    { id: 'lumb_altar', type: 'altar', name: 'Altar', action: 'Pray-at', x: 5, y: 16, solid: true, examine: 'Restores your Prayer points and Hitpoints to full.' },
    { id: 'lumb_range', type: 'range', name: 'Cooking range', action: 'Cook', x: 5, y: 20, solid: true, examine: 'Cook raw fish here for food and Cooking XP.' },
    { id: 'lumb_fountain', type: 'fountain', name: 'Courtyard fountain', action: 'Examine', x: 9, y: 16, solid: true, examine: 'Clear cool water bubbles in Lumbridge Courtyard.' },
    { id: 'lumb_shop', type: 'shop', name: 'Lumbridge General Store', action: 'Trade', x: 12, y: 12, solid: true, examine: 'Buy food, runes, prayer potions, and combat gear.' },
    { id: 'lumb_portal', type: 'portal', name: 'Barrows Swamp Portal', action: 'Enter', dest: 'barrows', x: 12, y: 20, solid: true, examine: 'A swirling Morytania rift leading directly to the Barrows mounds!' },

    { id: 'lumb_furnace', type: 'furnace', name: 'Furnace', action: 'Smelt', x: 8, y: 20, solid: true, examine: 'Smelt ore into bars here.' },
    { id: 'lumb_anvil', type: 'anvil', name: 'Anvil', action: 'Smith', x: 10, y: 21, solid: true, examine: 'Hammer bars into weapons and armour here.' },
    { id: 'slayer_master', type: 'slayer_master', name: 'Vannaka', action: 'Talk-to', x: 12, y: 15, solid: true, examine: 'A Slayer Master. He hands out monster-hunting assignments.' },
    { id: 'dungeon_down', type: 'ladder', name: 'Dungeon trapdoor', label: 'Dungeon', action: 'Climb-down', dest: 'dungeon', x: 11, y: 6, solid: true, examine: 'A ladder leads down into Lumbridge Dungeon.' },

    // Surface mine (south-east)
    rock('rock_cu_1', 'copper_ore', 28, 31),
    rock('rock_cu_2', 'copper_ore', 30, 32),
    rock('rock_sn_1', 'tin_ore', 31, 30),
    rock('rock_sn_2', 'tin_ore', 33, 31),
    rock('rock_fe_1', 'iron_ore', 33, 28),

    // Fishing spots along River Lum
    { id: 'fish_1', type: 'fishing_spot', name: 'Net Fishing spot', action: 'Net', fishType: 'shrimps', x: 19, y: 11, solid: false, examine: 'Ripples of shrimp near the river bank.' },
    { id: 'fish_2', type: 'fishing_spot', name: 'Trout Fishing spot', action: 'Lure', fishType: 'trout', x: 19, y: 21, solid: false, examine: 'Fast-moving trout swim in the River Lum.' },

    // Trees & Oak Trees
    { id: 'tree_1', type: 'tree', name: 'Tree', action: 'Chop down', treeKind: 'normal', x: 4, y: 5, solid: true, respawnTick: 0, examine: 'One of the most common trees in Gielinor.' },
    { id: 'tree_2', type: 'tree', name: 'Tree', action: 'Chop down', treeKind: 'normal', x: 13, y: 5, solid: true, respawnTick: 0, examine: 'One of the most common trees in Gielinor.' },
    { id: 'tree_3', type: 'tree', name: 'Tree', action: 'Chop down', treeKind: 'normal', x: 16, y: 7, solid: true, respawnTick: 0, examine: 'One of the most common trees in Gielinor.' },
    { id: 'oak_1', type: 'oak_tree', name: 'Oak tree', action: 'Chop down', treeKind: 'oak', x: 15, y: 26, solid: true, respawnTick: 0, examine: 'A sturdy, ancient oak tree (Lvl 15 Woodcutting).' },
    { id: 'oak_2', type: 'oak_tree', name: 'Oak tree', action: 'Chop down', treeKind: 'oak', x: 13, y: 29, solid: true, respawnTick: 0, examine: 'A sturdy, ancient oak tree (Lvl 15 Woodcutting).' },
    { id: 'tree_4', type: 'tree', name: 'Tree', action: 'Chop down', treeKind: 'normal', x: 25, y: 29, solid: true, respawnTick: 0, examine: 'One of the most common trees in Gielinor.' },
    { id: 'tree_5', type: 'tree', name: 'Tree', action: 'Chop down', treeKind: 'normal', x: 32, y: 23, solid: true, respawnTick: 0, examine: 'One of the most common trees in Gielinor.' },
  ];

  const spawns = [
    // Cows in pasture
    { monsterId: 'cow', x: 26, y: 6 },
    { monsterId: 'cow', x: 29, y: 5 },
    { monsterId: 'cow', x: 31, y: 8 },
    { monsterId: 'cow', x: 27, y: 9 },
    // Goblins East of bridge
    { monsterId: 'goblin', x: 26, y: 20 },
    { monsterId: 'goblin', x: 30, y: 21 },
    { monsterId: 'goblin', x: 29, y: 25 },
    { monsterId: 'goblin', x: 32, y: 19 },
    // Dark Wizards South-West
    { monsterId: 'dark_wizard', x: 6, y: 29 },
    { monsterId: 'dark_wizard', x: 9, y: 30 },
  ];

  return {
    id: 'lumbridge',
    name: 'Lumbridge Courtyard',
    width,
    height,
    tiles,
    objects,
    spawns,
    spawnPoint: { x: 9, y: 14 },
    ambient: 'day',
    isUnderground: false,
  };
}

export function buildBarrowsSurfaceMap() {
  const width = 34;
  const height = 34;
  const tiles = createGrid(width, height, TILE.SWAMP);

  strokeRect(tiles, 0, 0, width - 1, height - 1, TILE.WALL);

  // Decorative swamp water pools on outer edges
  fillRect(tiles, 2, 2, 4, 4, TILE.WATER);
  fillRect(tiles, 29, 2, 31, 4, TILE.WATER);
  fillRect(tiles, 2, 29, 5, 31, TILE.WATER);
  fillRect(tiles, 28, 29, 31, 31, TILE.WATER);

  // Low stone wall enclosure around the 6 Barrows mounds
  strokeRect(tiles, 4, 5, 29, 29, TILE.FENCE);
  // North entrance gate (near Strange Old Man camp)
  tiles[5][16] = TILE.PATH;
  tiles[5][17] = TILE.PATH;
  tiles[5][18] = TILE.PATH;

  // Dirt/gravel paths connecting the 6 mounds
  fillRect(tiles, 16, 2, 18, 26, TILE.PATH);
  fillRect(tiles, 8, 9, 25, 10, TILE.PATH);
  fillRect(tiles, 8, 22, 25, 23, TILE.PATH);

  // Paint the 6 raised earthen mounds (3x3 tiles each)
  const objects = [
    // Camp just North of Barrows fence for fast runs
    { id: 'barrows_return', type: 'portal', name: 'Lumbridge Portal', action: 'Enter', dest: 'lumbridge', x: 13, y: 3, solid: true, examine: 'Return to Lumbridge Courtyard.' },
    { id: 'barrows_bank', type: 'bank', name: 'Barrows Supply Chest', action: 'Bank', x: 20, y: 3, solid: true, examine: 'Restock Sharks, Prayer Potions, and Runes between Barrows runs.' },
    { id: 'barrows_altar', type: 'altar', name: 'Morytania Shrine', action: 'Pray-at', x: 22, y: 3, solid: true, examine: 'Restore your Prayer and Hitpoints before descending into the crypts.' },
    { id: 'strange_old_man', type: 'guide', name: 'Strange Old Man', action: 'Talk-to', x: 15, y: 6, solid: true, examine: 'He has been digging around these mounds for years.' },
    // Gnarled swamp trees
    { id: 'dead_tree_1', type: 'dead_tree', name: 'Dead tree', action: 'Examine', x: 6, y: 15, solid: true, examine: 'Twisted by the blight of Morytania.' },
    { id: 'dead_tree_2', type: 'dead_tree', name: 'Dead tree', action: 'Examine', x: 27, y: 16, solid: true, examine: 'Twisted by the blight of Morytania.' },
    { id: 'dead_tree_3', type: 'dead_tree', name: 'Dead tree', action: 'Examine', x: 13, y: 27, solid: true, examine: 'Twisted by the blight of Morytania.' },
    { id: 'dead_tree_4', type: 'dead_tree', name: 'Dead tree', action: 'Examine', x: 22, y: 27, solid: true, examine: 'Twisted by the blight of Morytania.' },
  ];

  for (const m of BARROWS_MOUNDS) {
    fillRect(tiles, m.cx - 1, m.cy - 1, m.cx + 1, m.cy + 1, TILE.MOUND);
    objects.push({
      id: `mound_${m.brother}`,
      type: 'mound',
      brother: m.brother,
      name: m.name,
      action: 'Dig',
      x: m.cx,
      y: m.cy,
      solid: false,
      examine: `An ancient earthen burial mound. Stand on it and dig with a spade to enter ${m.name.split("'")[0]}'s crypt.`
    });
  }

  return {
    id: 'barrows',
    name: 'Barrows (Morytania)',
    width,
    height,
    tiles,
    objects,
    spawns: [],
    spawnPoint: { x: 17, y: 4 },
    ambient: 'swamp',
    isUnderground: false,
  };
}

export function buildCryptMap(brotherId) {
  const width = 15;
  const height = 15;
  const tiles = createGrid(width, height, TILE.CRYPT_WALL);
  fillRect(tiles, 2, 2, 12, 12, TILE.CRYPT_FLOOR);

  // Decorative stone pillars in corners
  tiles[3][3] = TILE.CRYPT_WALL;
  tiles[3][11] = TILE.CRYPT_WALL;
  tiles[11][3] = TILE.CRYPT_WALL;
  tiles[11][11] = TILE.CRYPT_WALL;

  const niceName = brotherId.charAt(0).toUpperCase() + brotherId.slice(1);
  const objects = [
    {
      id: `sarcophagus_${brotherId}`,
      type: 'sarcophagus',
      brother: brotherId,
      name: 'Sarcophagus',
      action: 'Search',
      x: 7,
      y: 6,
      solid: true,
      examine: `The heavy stone tomb of ${niceName}. Search it to awaken the brother or uncover the hidden tunnel.`
    },
    {
      id: `stairs_${brotherId}`,
      type: 'stairs_up',
      brother: brotherId,
      name: 'Staircase',
      action: 'Climb-up',
      x: 7,
      y: 11,
      solid: false,
      examine: 'Stone stairs leading back up to the Barrows mounds.'
    },
    { id: `brazier_1_${brotherId}`, type: 'brazier', name: 'Crypt brazier', action: 'Examine', x: 4, y: 6, solid: true, examine: 'An eerie green flame burns without fuel.' },
    { id: `brazier_2_${brotherId}`, type: 'brazier', name: 'Crypt brazier', action: 'Examine', x: 10, y: 6, solid: true, examine: 'An eerie green flame burns without fuel.' },
  ];

  return {
    id: `crypt_${brotherId}`,
    brotherId,
    name: `${niceName}'s Crypt`,
    width,
    height,
    tiles,
    objects,
    spawns: [],
    spawnPoint: { x: 7, y: 10 },
    ambient: 'crypt',
    spectralDrain: true,
    isUnderground: true,
  };
}

export function buildCatacombsMap() {
  // 3x3 grid of 7x7 rooms separated by 2-tile corridors/walls => 27x27 total
  const width = 27;
  const height = 27;
  const tiles = createGrid(width, height, TILE.CRYPT_WALL);

  // Room centers: 4, 13, 22 (each room spans center-3..center+3 => 1..7, 10..16, 19..25)
  const centers = [4, 13, 22];
  for (const ry of centers) {
    for (const rx of centers) {
      fillRect(tiles, rx - 3, ry - 3, rx + 3, ry + 3, TILE.CRYPT_FLOOR);
    }
  }

  const objects = [];

  // Open doorways connecting all adjacent rooms (authentic navigable catacombs!)
  // Horizontal corridors between rooms
  for (const ry of centers) {
    for (const cx of [8, 17]) {
      tiles[ry][cx] = TILE.CRYPT_FLOOR;
      tiles[ry][cx + 1] = TILE.CRYPT_FLOOR;
      objects.push({
        id: `door_h_${cx}_${ry}`,
        type: 'crypt_door',
        axis: 'x',
        name: 'Crypt door',
        action: 'Open',
        x: cx,
        y: ry,
        solid: false,
        examine: 'A heavy stone door linking the Barrows catacombs.'
      });
    }
  }
  // Vertical corridors between rooms
  for (const rx of centers) {
    for (const cy of [8, 17]) {
      tiles[cy][rx] = TILE.CRYPT_FLOOR;
      tiles[cy + 1][rx] = TILE.CRYPT_FLOOR;
      objects.push({
        id: `door_v_${rx}_${cy}`,
        type: 'crypt_door',
        axis: 'y',
        name: 'Crypt door',
        action: 'Open',
        x: rx,
        y: cy,
        solid: false,
        examine: 'A heavy stone door linking the Barrows catacombs.'
      });
    }
  }

  // Center room (13,13): The Barrows Reward Chest!
  objects.push({
    id: 'barrows_chest',
    type: 'barrows_chest',
    name: 'Chest',
    action: 'Search',
    x: 13,
    y: 13,
    solid: true,
    examine: 'An ancient treasure chest holding the spoils of the Barrows Brothers!'
  });
  objects.push({ id: 'cat_brazier_1', type: 'brazier', name: 'Crypt brazier', action: 'Examine', x: 11, y: 11, solid: true, examine: 'Casts flickering green shadows across the treasure room.' });
  objects.push({ id: 'cat_brazier_2', type: 'brazier', name: 'Crypt brazier', action: 'Examine', x: 15, y: 11, solid: true, examine: 'Casts flickering green shadows across the treasure room.' });
  objects.push({ id: 'cat_brazier_3', type: 'brazier', name: 'Crypt brazier', action: 'Examine', x: 11, y: 15, solid: true, examine: 'Casts flickering green shadows across the treasure room.' });
  objects.push({ id: 'cat_brazier_4', type: 'brazier', name: 'Crypt brazier', action: 'Examine', x: 15, y: 15, solid: true, examine: 'Casts flickering green shadows across the treasure room.' });

  // Rope in NW entry room (4,4) to climb back out to surface
  objects.push({
    id: 'catacombs_rope',
    type: 'rope_up',
    name: 'Escape rope',
    action: 'Climb-up',
    x: 2,
    y: 2,
    solid: false,
    examine: 'Climb back up to the Barrows surface.'
  });

  // Tunnel monsters for building Reward Potential %
  const spawns = [
    { monsterId: 'skeleton', x: 13, y: 4 },
    { monsterId: 'bloodworm', x: 22, y: 4 },
    { monsterId: 'crypt_rat', x: 4, y: 13 },
    { monsterId: 'skeleton', x: 22, y: 13 },
    { monsterId: 'bloodworm', x: 4, y: 22 },
    { monsterId: 'skeleton', x: 13, y: 22 },
    { monsterId: 'crypt_rat', x: 22, y: 22 },
  ];

  return {
    id: 'catacombs',
    name: 'Barrows Catacombs',
    width,
    height,
    tiles,
    objects,
    spawns,
    spawnPoint: { x: 4, y: 4 },
    ambient: 'catacombs',
    spectralDrain: true,
    isUnderground: true,
  };
}

// Four caves joined by tunnels: entrance (crawlers), giants' hall, mine, bloodvelds, demon hall
export function buildDungeonMap() {
  const width = 35;
  const height = 30;
  const tiles = createGrid(width, height, TILE.CRYPT_WALL);
  const dig = (x0, y0, x1, y1) => fillRect(tiles, x0, y0, x1, y1, TILE.DARK_FLOOR);

  dig(2, 2, 10, 9);     // entrance cave
  dig(11, 5, 13, 6);    // tunnel east
  dig(14, 2, 24, 11);   // giants' hall
  dig(25, 6, 26, 7);    // tunnel east
  dig(27, 3, 32, 13);   // bloodveld cave
  dig(5, 10, 6, 13);    // tunnel south
  dig(2, 14, 10, 23);   // mine
  dig(18, 12, 19, 14);  // tunnel south
  dig(13, 15, 26, 25);  // demon hall
  // Broken pillars
  for (const [x, y] of [[17, 5], [21, 8], [16, 19], [23, 19], [30, 8]]) tiles[y][x] = TILE.CRYPT_WALL;

  const objects = [
    { id: 'dungeon_up', type: 'ladder', name: 'Ladder', label: 'Exit', action: 'Climb-up', dest: 'lumbridge', destX: 11, destY: 7, x: 3, y: 3, solid: true, examine: 'Back up to Lumbridge.' },
    { id: 'lair_gate', type: 'lair_gate', name: 'Dragon\'s lair', action: 'Enter', dest: 'kbd_lair', x: 19, y: 25, solid: true, examine: 'Heat rolls out of the gate. The King Black Dragon waits inside. Bring an anti-dragon shield!' },
    rock('rock_d_fe_1', 'iron_ore', 2, 15),
    rock('rock_d_fe_2', 'iron_ore', 2, 17),
    rock('rock_d_coal_1', 'coal', 2, 20),
    rock('rock_d_coal_2', 'coal', 4, 23),
    rock('rock_d_coal_3', 'coal', 6, 23),
    rock('rock_d_coal_4', 'coal', 8, 23),
    rock('rock_d_mith_1', 'mithril_ore', 10, 21),
    rock('rock_d_mith_2', 'mithril_ore', 10, 19),
    rock('rock_d_addy_1', 'adamantite_ore', 10, 17),
    rock('rock_d_rune_1', 'runite_ore', 10, 15),
  ];

  const spawns = [
    { monsterId: 'cave_crawler', x: 8, y: 3 },
    { monsterId: 'cave_crawler', x: 9, y: 8 },
    { monsterId: 'cave_crawler', x: 4, y: 8 },
    { monsterId: 'hill_giant', x: 16, y: 9 },
    { monsterId: 'hill_giant', x: 19, y: 4 },
    { monsterId: 'hill_giant', x: 22, y: 10 },
    { monsterId: 'hill_giant', x: 23, y: 4 },
    { monsterId: 'bloodveld', x: 29, y: 5 },
    { monsterId: 'bloodveld', x: 31, y: 10 },
    { monsterId: 'bloodveld', x: 28, y: 12 },
    { monsterId: 'lesser_demon', x: 15, y: 22 },
    { monsterId: 'lesser_demon', x: 24, y: 22 },
    { monsterId: 'lesser_demon', x: 24, y: 16 },
  ];

  return {
    id: 'dungeon', name: 'Lumbridge Dungeon', width, height, tiles, objects, spawns,
    spawnPoint: { x: 4, y: 4 }, ambient: 'cavern', isUnderground: true,
  };
}

export function buildDragonLairMap() {
  const width = 21;
  const height = 21;
  const tiles = createGrid(width, height, TILE.CRYPT_WALL);
  fillRect(tiles, 2, 2, 18, 18, TILE.DARK_FLOOR);
  for (const [x, y] of [[2, 2], [18, 2], [2, 18], [18, 18], [5, 13], [15, 13]]) tiles[y][x] = TILE.CRYPT_WALL;

  return {
    id: 'kbd_lair', name: 'King Black Dragon Lair', width, height, tiles,
    objects: [
      { id: 'lair_exit', type: 'ladder', name: 'Lair exit', label: 'Exit', action: 'Leave', dest: 'dungeon', destX: 19, destY: 24, x: 10, y: 18, solid: true, examine: 'Back to Lumbridge Dungeon.' },
    ],
    spawns: [{ monsterId: 'king_black_dragon', x: 10, y: 7 }],
    spawnPoint: { x: 10, y: 17 }, ambient: 'cavern', isUnderground: true,
  };
}

export function createWorldMaps() {
  return {
    lumbridge: buildLumbridgeMap(),
    barrows: buildBarrowsSurfaceMap(),
    crypt_dharok: buildCryptMap('dharok'),
    crypt_ahrim: buildCryptMap('ahrim'),
    crypt_karil: buildCryptMap('karil'),
    crypt_guthan: buildCryptMap('guthan'),
    crypt_torag: buildCryptMap('torag'),
    crypt_verac: buildCryptMap('verac'),
    catacombs: buildCatacombsMap(),
    dungeon: buildDungeonMap(),
    kbd_lair: buildDragonLairMap(),
  };
}

export function isTileBlocked(map, x, y) {
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) return true;
  if (!isWalkableTile(map.tiles[y][x])) return true;
  for (const obj of map.objects) {
    if (obj.solid && obj.x === x && obj.y === y) return true;
  }
  return false;
}

// Fast BFS pathfinding with OSRS-style diagonal corner clipping prevention
export function findPath(map, sx, sy, tx, ty, maxSteps = 120) {
  sx = Math.round(sx); sy = Math.round(sy);
  tx = Math.round(tx); ty = Math.round(ty);
  if (sx === tx && sy === ty) return [];
  if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) return [];

  // If destination itself is blocked, target closest walkable neighbor
  let destX = tx, destY = ty;
  if (isTileBlocked(map, destX, destY)) {
    const adj = getAdjacentWalkable(map, tx, ty, sx, sy);
    if (!adj) return [];
    destX = adj.x;
    destY = adj.y;
    if (sx === destX && sy === destY) return [];
  }

  const w = map.width;
  const h = map.height;
  const visited = new Uint8Array(w * h);
  const parent = new Int32Array(w * h).fill(-1);
  const queue = [];
  const startIdx = sy * w + sx;
  const endIdx = destY * w + destX;
  visited[startIdx] = 1;
  queue.push(startIdx);

  // Cardinal first, then diagonals
  const dirs = [
    [0, -1], [0, 1], [-1, 0], [1, 0],
    [-1, -1], [1, -1], [-1, 1], [1, 1]
  ];

  let head = 0;
  let found = false;
  while (head < queue.length) {
    const cur = queue[head++];
    if (cur === endIdx) { found = true; break; }
    const cx = cur % w;
    const cy = (cur / w) | 0;

    for (let i = 0; i < 8; i++) {
      const dx = dirs[i][0];
      const dy = dirs[i][1];
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const nIdx = ny * w + nx;
      if (visited[nIdx]) continue;
      if (isTileBlocked(map, nx, ny)) continue;
      // Prevent diagonal corner cutting
      if (dx !== 0 && dy !== 0) {
        if (isTileBlocked(map, cx + dx, cy) || isTileBlocked(map, cx, cy + dy)) continue;
      }
      visited[nIdx] = 1;
      parent[nIdx] = cur;
      queue.push(nIdx);
    }
  }

  if (!found) return [];
  const path = [];
  let cur = endIdx;
  while (cur !== startIdx && cur !== -1) {
    path.push({ x: cur % w, y: (cur / w) | 0 });
    cur = parent[cur];
  }
  // The path is traced from the destination, so trim after reversing to keep the first steps
  path.reverse();
  return path.slice(0, maxSteps);
}

export function getAdjacentWalkable(map, tx, ty, fromX, fromY) {
  const candidates = [
    { x: tx, y: ty - 1 },
    { x: tx, y: ty + 1 },
    { x: tx - 1, y: ty },
    { x: tx + 1, y: ty },
    { x: tx - 1, y: ty - 1 },
    { x: tx + 1, y: ty - 1 },
    { x: tx - 1, y: ty + 1 },
    { x: tx + 1, y: ty + 1 },
  ].filter(p => !isTileBlocked(map, p.x, p.y));

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => {
    const da = Math.hypot(a.x - fromX, a.y - fromY);
    const db = Math.hypot(b.x - fromX, b.y - fromY);
    return da - db;
  });
  return candidates[0];
}
