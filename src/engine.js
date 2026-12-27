// Old School RuneScape Clone — 600ms Tick Engine, Combat, Skilling & Barrows Minigame

import {
  TICK_MS, ITEMS, SPELLS, PRAYERS, MONSTERS, SKILL_IDS,
  BARROWS_BROTHERS_ORDER, BARROWS_UNIQUES_BY_BROTHER, ALL_BARROWS_UNIQUES,
  ORES, SMELTING, SMITHING, SLAYER_TASKS, SLAYER_REWARDS, monsterPlural,
  levelForXp, createAdventurerPreset, createFreshPreset
} from './data.js';
import {
  createWorldMaps, BARROWS_MOUNDS, findPath, getAdjacentWalkable, isTileBlocked
} from './world.js';
import { sfx } from './audio.js';

export const SAVE_KEY = 'osrs_barrows_clone_save_v1';
const NPC_LEASH = 12; // tiles a monster will chase from its spawn before giving up

// Older saves could hold broken stack counts; keep the item with at least one left
function cleanStacks(list) {
  return (list || [])
    .filter(s => s && ITEMS[s.id])
    .map(s => ({ id: s.id, count: Number.isFinite(s.count) && s.count > 0 ? s.count : 1 }));
}

export class GameEngine {
  constructor() {
    this.maps = createWorldMaps();
    this.currentMapId = 'lumbridge';
    this.tickCount = 0;
    this.lastTickTime = performance.now();
    this.tickProgress = 0;

    // Runtime entities per map
    this.npcs = [];
    this.groundItems = [];
    this.projectiles = [];
    this.splats = [];
    this.xpDrops = [];
    this.clickMarkers = [];
    this.particles = [];
    this.chatLog = [];

    // Visual effects
    this.screenShake = 0;
    this.barrowsFlash = { alpha: 0, brother: 'dharok' };
    this.levelUpBanner = null;
    this.pendingDialogue = null; // e.g. Hidden tunnel confirmation or Strange Old Man
    this.activeModal = null; // 'bank' | 'shop' | 'barrows_loot' | 'welcome' | null
    this.lastBarrowsLoot = null;

    // Callbacks for UI sync
    this.onStateChange = () => {};
    this.onChat = () => {};

    this.initNewGame('adventurer', false);
  }

  initNewGame(presetMode = 'adventurer', announce = true) {
    const preset = presetMode === 'fresh' ? createFreshPreset() : createAdventurerPreset();

    this.player = {
      name: 'Adventurer',
      x: 9, y: 14,
      prevX: 9, prevY: 14,
      facing: 0, // radians
      path: [],
      running: true,
      runEnergy: 100,
      hp: levelForXp(preset.skills.hitpoints),
      prayer: levelForXp(preset.skills.prayer),
      prayerDrainAcc: 0,
      specEnergy: 100,
      specActive: false,
      skills: { ...preset.skills },
      boosts: { attack: 0, strength: 0, defence: 0 },
      equipment: { ...preset.equipment },
      inventory: preset.inventory.map(it => ({ ...it })),
      bank: preset.bank.map(it => ({ ...it })),
      activePrayers: new Set(),
      quickPrayers: ['protect_melee'],
      attackStyle: 'aggressive', // accurate | aggressive | defensive | controlled
      autoRetaliate: true,
      autocastSpell: presetMode === 'adventurer' ? 'iban_blast' : null,
      targetNpcId: null,
      pendingAction: null,
      skilling: null,
      attackCooldown: 0,
      eatCooldown: 0,
      ateRegularThisTick: false,
      comboEatenThisTick: false,
      anim: null, // { type, timer }
      overheadText: null,
      overheadTimer: 0,
      inCombatTicks: 0,
    };

    this.barrows = {
      chestsLooted: 0,
      collectionLog: {},
      tunnelBrother: this.pickRandomBrother(),
      killed: this.emptyBrotherMap(),
      rewardPotential: 0,
      chestLootedThisRun: false,
      drainTimer: 26,
      lastMoundBrother: 'dharok',
    };

    this.slayer = { task: null, points: 0, completed: 0 };
    this.bossKills = {};

    this.chatLog = [];
    this.loadMap('lumbridge', 9, 14);
    if (announce) {
      this.addChat('Welcome to Old School RuneScape!', 'game');
      if (presetMode === 'adventurer') {
        this.addChat('You are geared for Barrows! Enter the purple Barrows Swamp Portal or cast Barrows Teleport in your Spellbook.', 'important');
      } else {
        this.addChat('Fresh Lv.3 Adventurer! Train on Goblins & Cows, chop trees, fish in the River Lum, and work up to Barrows!', 'important');
      }
    }
    this.onStateChange();
  }

  emptyBrotherMap() {
    return { dharok: false, ahrim: false, karil: false, guthan: false, torag: false, verac: false };
  }

  pickRandomBrother() {
    return BARROWS_BROTHERS_ORDER[Math.floor(Math.random() * BARROWS_BROTHERS_ORDER.length)];
  }

  get map() {
    return this.maps[this.currentMapId];
  }

  getSkillLevel(id) {
    const base = levelForXp(this.player.skills[id] || 0);
    const boost = this.player.boosts[id] || 0;
    return Math.max(1, base + boost);
  }

  getBaseLevel(id) {
    return levelForXp(this.player.skills[id] || 0);
  }

  getCombatLevel() {
    const att = this.getBaseLevel('attack');
    const str = this.getBaseLevel('strength');
    const def = this.getBaseLevel('defence');
    const hp = this.getBaseLevel('hitpoints');
    const pray = this.getBaseLevel('prayer');
    const rng = this.getBaseLevel('ranged');
    const mag = this.getBaseLevel('magic');
    const base = 0.25 * (def + hp + Math.floor(pray / 2));
    const melee = 0.325 * (att + str);
    const range = 0.325 * Math.floor(rng * 1.5);
    const mage = 0.325 * Math.floor(mag * 1.5);
    return Math.floor(base + Math.max(melee, range, mage));
  }

  getEquipmentBonuses() {
    const totals = { att: 0, str: 0, def: 0, mag: 0, rng: 0, rngStr: 0, pray: 0 };
    for (const [slot, itemId] of Object.entries(this.player.equipment)) {
      if (slot === 'ammoCount' || !itemId) continue;
      const item = ITEMS[itemId];
      if (!item || !item.bonuses) continue;
      for (const k of Object.keys(totals)) {
        if (item.bonuses[k]) totals[k] += item.bonuses[k];
      }
    }
    return totals;
  }

  getActiveBarrowsSet() {
    const eq = this.player.equipment;
    const slots = ['head', 'body', 'legs', 'weapon'];
    const sets = slots.map(s => eq[s] && ITEMS[eq[s]] ? ITEMS[eq[s]].barrowsSet : null);
    if (sets[0] && sets.every(s => s === sets[0])) return sets[0];
    return null;
  }

  getPlayerWeapon() {
    const wid = this.player.equipment.weapon;
    return wid ? ITEMS[wid] : null;
  }

  getPlayerCombatStyle() {
    const w = this.getPlayerWeapon();
    if (this.player.autocastSpell && (!w || w.weaponType === 'magic')) {
      return 'magic';
    }
    if (w && w.weaponType === 'magic') return 'magic';
    if (w && w.weaponType === 'ranged') return 'ranged';
    return 'melee';
  }

  addChat(text, category = 'game') {
    const now = new Date();
    const ts = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const entry = { text, category, ts };
    this.chatLog.push(entry);
    if (this.chatLog.length > 100) this.chatLog.shift();
    this.onChat(entry);
  }

  addXp(skillId, amount) {
    if (amount <= 0) return;
    const prevLvl = this.getBaseLevel(skillId);
    this.player.skills[skillId] = (this.player.skills[skillId] || 0) + amount;
    const newLvl = this.getBaseLevel(skillId);

    this.xpDrops.push({
      skill: skillId,
      amount: Math.round(amount),
      life: 1.0
    });

    if (newLvl > prevLvl) {
      sfx.levelUp();
      const niceName = skillId.charAt(0).toUpperCase() + skillId.slice(1);
      this.addChat(`Congratulations, you just advanced a ${niceName} level! Your ${niceName} level is now ${newLvl}.`, 'level');
      this.levelUpBanner = { skill: niceName, level: newLvl, timer: 4.5 };
      if (skillId === 'hitpoints') this.player.hp = Math.min(newLvl, this.player.hp + 1);
      if (skillId === 'prayer') this.player.prayer = Math.min(newLvl, this.player.prayer + 1);
      // Level up fireworks particles
      for (let i = 0; i < 18; i++) {
        const ang = (Math.PI * 2 * i) / 18;
        this.particles.push({
          x: this.player.x, y: this.player.y, z: 1.2,
          vx: Math.cos(ang) * (0.04 + Math.random() * 0.04),
          vy: Math.sin(ang) * (0.04 + Math.random() * 0.04),
          vz: 0.06 + Math.random() * 0.06,
          color: i % 2 === 0 ? '#ffe047' : '#ff5252',
          life: 1.0
        });
      }
    }
  }

  // === INVENTORY & BANK HELPERS ===
  countItem(itemId) {
    let total = 0;
    for (const slot of this.player.inventory) {
      if (slot.id === itemId) total += slot.count;
    }
    return total;
  }

  addItem(itemId, count = 1, overflowToBank = false) {
    const def = ITEMS[itemId];
    if (!def || count <= 0) return false;
    if (def.stackable) {
      const existing = this.player.inventory.find(s => s.id === itemId);
      if (existing) {
        existing.count += count;
        return true;
      }
      if (this.player.inventory.length < 28) {
        this.player.inventory.push({ id: itemId, count });
        return true;
      }
    } else {
      let added = 0;
      for (let i = 0; i < count; i++) {
        if (this.player.inventory.length < 28) {
          this.player.inventory.push({ id: itemId, count: 1 });
          added++;
        } else if (overflowToBank) {
          this.addToBank(itemId, 1);
          added++;
        }
      }
      return added === count;
    }
    if (overflowToBank) {
      this.addToBank(itemId, count);
      return true;
    }
    return false;
  }

  removeItem(itemId, count = 1) {
    const def = ITEMS[itemId];
    if (!def) return false;
    if (def.stackable) {
      const idx = this.player.inventory.findIndex(s => s.id === itemId);
      if (idx === -1 || this.player.inventory[idx].count < count) return false;
      this.player.inventory[idx].count -= count;
      if (this.player.inventory[idx].count <= 0) this.player.inventory.splice(idx, 1);
      return true;
    }
    if (this.countItem(itemId) < count) return false;
    let rem = count;
    for (let i = this.player.inventory.length - 1; i >= 0 && rem > 0; i--) {
      if (this.player.inventory[i].id === itemId) {
        this.player.inventory.splice(i, 1);
        rem--;
      }
    }
    return true;
  }

  addToBank(itemId, count = 1) {
    const existing = this.player.bank.find(b => b.id === itemId);
    if (existing) existing.count += count;
    else this.player.bank.push({ id: itemId, count });
  }

  depositFromInventory(invIndex, amount = 1) {
    const slot = this.player.inventory[invIndex];
    if (!slot) return;
    const def = ITEMS[slot.id];
    if (def.stackable) {
      const take = amount === 'all' ? slot.count : Math.min(slot.count, amount);
      this.addToBank(slot.id, take);
      slot.count -= take;
      if (slot.count <= 0) this.player.inventory.splice(invIndex, 1);
    } else {
      const toDeposit = amount === 'all' ? this.countItem(slot.id) : amount;
      let moved = 0;
      for (let i = this.player.inventory.length - 1; i >= 0 && moved < toDeposit; i--) {
        if (this.player.inventory[i].id === slot.id) {
          this.player.inventory.splice(i, 1);
          moved++;
        }
      }
      if (moved > 0) this.addToBank(slot.id, moved);
    }
    sfx.click();
    this.onStateChange();
  }

  depositAllInventory() {
    while (this.player.inventory.length > 0) {
      const slot = this.player.inventory.pop();
      this.addToBank(slot.id, slot.count);
    }
    sfx.click();
    this.addChat('Deposited your entire inventory into the bank.', 'game');
    this.onStateChange();
  }

  withdrawFromBank(bankIndex, amount = 1) {
    const entry = this.player.bank[bankIndex];
    if (!entry) return;
    const def = ITEMS[entry.id];
    const req = amount === 'all' ? entry.count : Math.min(entry.count, amount);
    let moved = 0;
    if (def.stackable) {
      if (this.addItem(entry.id, req)) moved = req;
    } else {
      for (let i = 0; i < req; i++) {
        if (this.player.inventory.length < 28) {
          this.player.inventory.push({ id: entry.id, count: 1 });
          moved++;
        } else break;
      }
    }
    if (moved === 0) {
      this.addChat('Not enough inventory space!', 'game');
      return;
    }
    entry.count -= moved;
    if (entry.count <= 0) this.player.bank.splice(bankIndex, 1);
    sfx.click();
    this.onStateChange();
  }

  buyFromShop(itemId, price, qty = 1) {
    const totalCost = price * qty;
    if (this.countItem('coins') < totalCost) {
      this.addChat('You don\'t have enough coins.', 'game');
      return;
    }
    const def = ITEMS[itemId];
    const slotsNeeded = def.stackable ? (this.countItem(itemId) > 0 ? 0 : 1) : qty;
    if (this.player.inventory.length + slotsNeeded > 28) {
      this.addChat('You don\'t have enough inventory space.', 'game');
      return;
    }
    this.removeItem('coins', totalCost);
    this.addItem(itemId, qty);
    sfx.click();
    this.addChat(`Bought ${qty}x ${def.name} for ${totalCost.toLocaleString()} coins.`, 'game');
    this.onStateChange();
  }

  sellToShop(invIndex) {
    const slot = this.player.inventory[invIndex];
    if (!slot || slot.id === 'coins') return;
    const def = ITEMS[slot.id];
    const sellPrice = Math.max(1, Math.floor((def.value || 1) * 0.6));
    if (def.stackable) {
      const qty = Math.min(slot.count, 10);
      slot.count -= qty;
      if (slot.count <= 0) this.player.inventory.splice(invIndex, 1);
      this.addItem('coins', sellPrice * qty, true);
      this.addChat(`Sold ${qty}x ${def.name} for ${(sellPrice * qty).toLocaleString()} coins.`, 'game');
    } else {
      this.player.inventory.splice(invIndex, 1);
      this.addItem('coins', sellPrice, true);
      this.addChat(`Sold ${def.name} for ${sellPrice.toLocaleString()} coins.`, 'game');
    }
    sfx.click();
    this.onStateChange();
  }

  // === WORLD & MAP LOADING ===
  loadMap(mapId, spawnX = null, spawnY = null) {
    this.currentMapId = mapId;
    const m = this.maps[mapId];
    const sx = spawnX !== null ? spawnX : m.spawnPoint.x;
    const sy = spawnY !== null ? spawnY : m.spawnPoint.y;

    this.player.x = sx;
    this.player.y = sy;
    this.player.prevX = sx;
    this.player.prevY = sy;
    this.player.path = [];
    this.player.targetNpcId = null;
    this.player.pendingAction = null;
    this.player.skilling = null;

    this.npcs = [];
    this.groundItems = [];
    this.projectiles = [];
    this.splats = [];
    this.pendingDialogue = null;

    // Spawn static map monsters
    let uid = 1;
    for (const sp of m.spawns) {
      this.spawnNpc(sp.monsterId, sp.x, sp.y, `${mapId}_${uid++}`);
    }

    // If entering Barrows surface after looting chest, reset the run cleanly
    if (mapId === 'barrows' && this.barrows.chestLootedThisRun) {
      this.resetBarrowsRun();
    }

    this.onStateChange();
  }

  spawnNpc(monsterId, x, y, customId = null) {
    const def = MONSTERS[monsterId];
    if (!def) return null;
    const npc = {
      uid: customId || `npc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      monsterId,
      def,
      x, y,
      prevX: x, prevY: y,
      homeX: x, homeY: y,
      hp: def.maxHp,
      maxHp: def.maxHp,
      alive: true,
      respawnTimer: 0,
      attackCooldown: 2,
      freezeTicks: 0,
      targetPlayer: !!def.isBrother,
      facing: 0,
      anim: null,
      overheadText: def.cry || null,
      overheadTimer: def.cry ? 5 : 0,
      inCombatTicks: 0,
    };
    this.npcs.push(npc);
    return npc;
  }

  resetBarrowsRun() {
    this.barrows.killed = this.emptyBrotherMap();
    this.barrows.tunnelBrother = this.pickRandomBrother();
    this.barrows.rewardPotential = 0;
    this.barrows.chestLootedThisRun = false;
    this.addChat('The Barrows crypts fall silent once more. A fresh run is ready!', 'important');
  }

  // === PLAYER COMMANDS ===
  walkTo(tx, ty, addMarker = true) {
    this.player.targetNpcId = null;
    this.player.pendingAction = null;
    this.player.skilling = null;
    this.pendingDialogue = null;
    this.activeModal = null;

    const path = findPath(this.map, this.player.x, this.player.y, tx, ty);
    this.player.path = path;
    if (addMarker) {
      this.clickMarkers.push({ x: tx, y: ty, color: '#ffea3b', life: 1.0 });
    }
    this.onStateChange();
  }

  canAttack(npc) {
    return this.getBaseLevel('slayer') >= (npc.def.slayerLevel || 1);
  }

  attackNpc(npcUid) {
    const npc = this.npcs.find(n => n.uid === npcUid && n.alive);
    if (!npc) return;
    if (!this.canAttack(npc)) {
      this.addChat(`You need Slayer level ${npc.def.slayerLevel} to fight ${npc.def.name}.`, 'game');
      return;
    }
    this.player.skilling = null;
    this.player.pendingAction = null;
    this.pendingDialogue = null;
    this.activeModal = null;
    this.player.targetNpcId = npc.uid;
    this.clickMarkers.push({ x: npc.x, y: npc.y, color: '#ff3b3b', life: 1.0 });
    this.onStateChange();
  }

  interactObject(objId) {
    const obj = this.map.objects.find(o => o.id === objId);
    if (!obj) return;
    this.player.targetNpcId = null;
    this.player.skilling = null;
    this.pendingDialogue = null;
    this.activeModal = null;
    this.player.path = [];
    this.player.pendingAction = null;
    this.clickMarkers.push({ x: obj.x, y: obj.y, color: '#ff3b3b', life: 1.0 });

    const dist = Math.max(Math.abs(this.player.x - obj.x), Math.abs(this.player.y - obj.y));
    if (dist <= 1) {
      this.executeObjectAction(obj);
    } else {
      const dest = obj.solid
        ? getAdjacentWalkable(this.map, obj.x, obj.y, this.player.x, this.player.y)
        : { x: obj.x, y: obj.y };
      if (dest) {
        const path = findPath(this.map, this.player.x, this.player.y, dest.x, dest.y);
        if (path.length > 0) {
          // Remember the tile we arrive from so doors know which way to lead
          const from = path[path.length - 2] || { x: this.player.x, y: this.player.y };
          this.player.path = path;
          this.player.pendingAction = { type: 'object', objId: obj.id, from };
        } else {
          this.addChat('I can\'t reach that!', 'game');
        }
      }
    }
    this.onStateChange();
  }

  pickupGroundItem(gid) {
    const item = this.groundItems.find(g => g.uid === gid);
    if (!item) return;
    this.player.targetNpcId = null;
    this.player.skilling = null;
    this.player.path = [];
    this.player.pendingAction = null;
    this.clickMarkers.push({ x: item.x, y: item.y, color: '#ff3b3b', life: 1.0 });

    if (Math.hypot(this.player.x - item.x, this.player.y - item.y) <= 1.5) {
      this.collectGroundItem(item);
    } else {
      this.player.path = findPath(this.map, this.player.x, this.player.y, item.x, item.y);
      this.player.pendingAction = { type: 'pickup', gid };
    }
  }

  collectGroundItem(gItem) {
    const idx = this.groundItems.findIndex(g => g.uid === gItem.uid);
    if (idx === -1) return;
    if (this.addItem(gItem.itemId, gItem.count)) {
      this.groundItems.splice(idx, 1);
      sfx.click();
      this.onStateChange();
    } else {
      this.addChat('Your inventory is too full to pick that up.', 'game');
    }
  }

  // === INVENTORY ITEM USAGE ===
  useInventoryItem(invIndex) {
    const slot = this.player.inventory[invIndex];
    if (!slot) return;
    const def = ITEMS[slot.id];
    if (!def) return;

    // 1. Spade -> Dig!
    if (slot.id === 'spade') {
      this.digWithSpade();
      return;
    }

    // 2. Equipable gear
    if (def.slot) {
      this.equipItem(invIndex);
      return;
    }

    // 3. Eat food (with authentic Karambwan combo-eat support!)
    if (def.heal) {
      const canCombo = def.comboEat && this.player.ateRegularThisTick && !this.player.comboEatenThisTick;
      if (this.player.eatCooldown > 0 && !canCombo) return;
      const maxHp = this.getBaseLevel('hitpoints');
      this.player.inventory.splice(invIndex, 1);
      this.player.hp = Math.min(maxHp, this.player.hp + def.heal);
      if (def.comboEat) {
        this.player.comboEatenThisTick = true;
      }
      if (!canCombo) {
        this.player.eatCooldown = 2;
        this.player.ateRegularThisTick = true;
        this.player.attackCooldown = Math.max(this.player.attackCooldown, 2);
      }
      sfx.eat();
      this.addChat(`You eat the ${def.name.toLowerCase()}. It heals ${def.heal} Hitpoints.`, 'game');
      this.onStateChange();
      return;
    }

    // 4. Drink Prayer Potion
    if (def.prayerRestore) {
      const maxPray = this.getBaseLevel('prayer');
      const restore = Math.floor(7 + maxPray * 0.25);
      this.player.prayer = Math.min(maxPray, this.player.prayer + restore);
      if (def.nextDose) {
        this.player.inventory[invIndex] = { id: def.nextDose, count: 1 };
      } else {
        this.player.inventory.splice(invIndex, 1);
      }
      sfx.drink();
      this.addChat(`You drink a dose of prayer potion (+${restore} Prayer).`, 'game');
      this.onStateChange();
      return;
    }

    // 5. Drink Super Combat Potion
    if (def.boostCombat) {
      for (const s of ['attack', 'strength', 'defence']) {
        const lvl = this.getBaseLevel(s);
        this.player.boosts[s] = Math.max(this.player.boosts[s], Math.floor(5 + lvl * 0.15));
      }
      if (def.nextDose) {
        this.player.inventory[invIndex] = { id: def.nextDose, count: 1 };
      } else {
        this.player.inventory.splice(invIndex, 1);
      }
      sfx.drink();
      this.addChat('You drink a dose of super combat potion. Your melee stats surge!', 'game');
      this.onStateChange();
      return;
    }

    // 6. Bury Bones
    if (def.prayerXp) {
      this.player.inventory.splice(invIndex, 1);
      this.addXp('prayer', def.prayerXp);
      sfx.dig();
      this.addChat('You bury the bones in the ground.', 'game');
      this.onStateChange();
      return;
    }

    this.addChat(def.examine, 'game');
  }

  equipItem(invIndex) {
    const slot = this.player.inventory[invIndex];
    if (!slot) return;
    const def = ITEMS[slot.id];
    if (!def || !def.slot) return;

    // Check skill requirements
    if (def.req) {
      for (const [skill, reqLvl] of Object.entries(def.req)) {
        if (this.getBaseLevel(skill) < reqLvl) {
          this.addChat(`You need level ${reqLvl} ${skill} to equip ${def.name}.`, 'game');
          return;
        }
      }
    }

    const eq = this.player.equipment;
    if (def.slot === 'ammo') {
      const prevAmmo = eq.ammo;
      const prevCount = eq.ammoCount || 0;
      if (prevAmmo === slot.id) {
        eq.ammoCount += slot.count;
        this.player.inventory.splice(invIndex, 1);
      } else {
        eq.ammo = slot.id;
        eq.ammoCount = slot.count;
        this.player.inventory.splice(invIndex, 1);
        if (prevAmmo && prevCount > 0) this.addItem(prevAmmo, prevCount);
      }
    } else {
      // Two-handed weapons and shields push each other back into the bag
      const displaced = [];
      if (def.twoHanded && eq.shield) displaced.push('shield');
      if (def.slot === 'shield' && ITEMS[eq.weapon]?.twoHanded) displaced.push('weapon');

      const prev = eq[def.slot];
      const slotsAfter = this.player.inventory.length - 1 + (prev ? 1 : 0) + displaced.length;
      if (slotsAfter > 28) {
        this.addChat(`Not enough inventory space to unequip your ${displaced[0]}.`, 'game');
        return;
      }

      eq[def.slot] = slot.id;
      this.player.inventory.splice(invIndex, 1);
      if (prev) {
        this.player.inventory.splice(invIndex, 0, { id: prev, count: 1 });
      }
      for (const displacedSlot of displaced) {
        this.addItem(eq[displacedSlot], 1);
        eq[displacedSlot] = null;
        if (displacedSlot === 'weapon') this.player.specActive = false;
      }

      // Auto-select weapon autocast spell if applicable
      if (def.slot === 'weapon') {
        this.player.specActive = false;
        if (def.autocast) {
          this.player.autocastSpell = def.autocast;
        } else if (def.weaponType !== 'magic') {
          this.player.autocastSpell = null;
        }
      }
    }

    sfx.click();
    this.onStateChange();
  }

  unequipSlot(slotName) {
    const eq = this.player.equipment;
    if (!eq[slotName]) return;
    if (slotName === 'ammo') {
      if (this.addItem(eq.ammo, eq.ammoCount || 1)) {
        eq.ammo = null;
        eq.ammoCount = 0;
      } else {
        this.addChat('Your inventory is full.', 'game');
        return;
      }
    } else {
      if (this.player.inventory.length >= 28) {
        this.addChat('Your inventory is full.', 'game');
        return;
      }
      this.player.inventory.push({ id: eq[slotName], count: 1 });
      eq[slotName] = null;
    }
    sfx.click();
    this.onStateChange();
  }

  dropInventoryItem(invIndex) {
    const slot = this.player.inventory[invIndex];
    if (!slot) return;
    this.player.inventory.splice(invIndex, 1);
    this.spawnGroundItem(slot.id, slot.count, this.player.x, this.player.y);
    sfx.click();
    this.onStateChange();
  }

  spawnGroundItem(itemId, count, x, y) {
    this.groundItems.push({
      uid: `gi_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      itemId,
      count,
      x,
      y,
      ttl: 200,
    });
  }

  // === PRAYERS & SPELLS ===
  togglePrayer(prayerId) {
    const def = PRAYERS.find(p => p.id === prayerId);
    if (!def) return;
    if (this.getBaseLevel('prayer') < def.level) {
      this.addChat(`You need Prayer level ${def.level} to use ${def.name}.`, 'game');
      return;
    }
    if (this.player.prayer <= 0) {
      this.addChat('You have run out of prayer points! Drink a Prayer potion or visit an Altar.', 'game');
      return;
    }

    if (this.player.activePrayers.has(prayerId)) {
      this.player.activePrayers.delete(prayerId);
      sfx.prayerOff();
    } else {
      // Turn off mutually exclusive prayers in same group
      for (const activeId of [...this.player.activePrayers]) {
        const aDef = PRAYERS.find(p => p.id === activeId);
        if (aDef && aDef.group === def.group) {
          this.player.activePrayers.delete(activeId);
        }
      }
      this.player.activePrayers.add(prayerId);
      sfx.prayerOn();
    }
    this.onStateChange();
  }

  toggleQuickPrayers() {
    if (this.player.activePrayers.size > 0) {
      this.player.activePrayers.clear();
      sfx.prayerOff();
    } else {
      if (this.player.prayer <= 0) {
        this.addChat('You have no prayer points left!', 'game');
        return;
      }
      // Smart quick-prayer: pick appropriate overhead if fighting a brother!
      let overhead = 'protect_melee';
      if (this.player.targetNpcId) {
        const t = this.npcs.find(n => n.uid === this.player.targetNpcId);
        if (t && t.def.style === 'magic') overhead = 'protect_magic';
        else if (t && t.def.style === 'ranged') overhead = 'protect_missiles';
      } else if (this.currentMapId === 'crypt_ahrim') overhead = 'protect_magic';
      else if (this.currentMapId === 'crypt_karil') overhead = 'protect_missiles';

      const pDef = PRAYERS.find(p => p.id === overhead);
      if (pDef && this.getBaseLevel('prayer') >= pDef.level) {
        this.player.activePrayers.add(overhead);
        sfx.prayerOn();
      } else {
        this.togglePrayer('thick_skin');
      }
    }
    this.onStateChange();
  }

  castSpell(spellId) {
    const sp = SPELLS[spellId];
    if (!sp) return;
    if (this.getBaseLevel('magic') < sp.level) {
      this.addChat(`You need Magic level ${sp.level} to cast ${sp.name}.`, 'game');
      return;
    }

    if (sp.type === 'teleport') {
      sfx.teleport();
      for (let i = 0; i < 14; i++) {
        this.particles.push({
          x: this.player.x, y: this.player.y, z: 0.6,
          vx: (Math.random() - 0.5) * 0.08,
          vy: (Math.random() - 0.5) * 0.08,
          vz: 0.08 + Math.random() * 0.05,
          color: sp.color,
          life: 1.0
        });
      }
      if (sp.xp) this.addXp('magic', sp.xp);
      this.addChat(`You teleport to ${sp.dest === 'barrows' ? 'the Barrows mounds in Morytania' : 'Lumbridge Courtyard'}!`, 'important');
      this.loadMap(sp.dest);
      return;
    }

    if (sp.type === 'combat') {
      this.player.autocastSpell = this.player.autocastSpell === spellId ? null : spellId;
      sfx.click();
      if (this.player.autocastSpell) {
        this.addChat(`Autocast set to ${sp.name}.`, 'game');
        if (this.getPlayerCombatStyle() !== 'magic') {
          this.addChat('Wield a staff or unequip your weapon to cast it.', 'game');
        }
      } else {
        this.addChat('Autocast cleared.', 'game');
      }
      this.onStateChange();
      return;
    }

    if (sp.id === 'high_alch') {
      if (!this.hasRunes(sp.runes)) {
        this.addChat('You do not have enough runes to cast High Alchemy.', 'game');
        return;
      }
      // Find first non-coin, non-spade, non-rune item from the back of inventory
      let targetIdx = -1;
      for (let i = this.player.inventory.length - 1; i >= 0; i--) {
        const it = ITEMS[this.player.inventory[i].id];
        if (it && it.id !== 'coins' && it.id !== 'spade' && it.icon !== 'rune' && !it.heal && !it.prayerRestore && !it.boostCombat) {
          targetIdx = i;
          break;
        }
      }
      if (targetIdx === -1) {
        this.addChat('No eligible item found in inventory to alchemize.', 'game');
        return;
      }
      const slot = this.player.inventory[targetIdx];
      const def = ITEMS[slot.id];
      const gp = Math.max(1, Math.floor((def.value || 10) * 0.6));
      this.consumeRunes(sp.runes);
      if (def.stackable && slot.count > 1) slot.count--;
      else this.player.inventory.splice(targetIdx, 1);
      this.addItem('coins', gp);
      this.addXp('magic', sp.xp);
      sfx.magic();
      this.addChat(`High Alchemy converted ${def.name} into ${gp.toLocaleString()} coins!`, 'loot');
      this.onStateChange();
    }
  }

  hasRunes(runes) {
    for (const [rId, amt] of Object.entries(runes || {})) {
      if (this.countItem(rId) < amt) return false;
    }
    return true;
  }

  consumeRunes(runes) {
    for (const [rId, amt] of Object.entries(runes || {})) {
      this.removeItem(rId, amt);
    }
  }

  // === OBJECT INTERACTIONS & BARROWS MECHANICS ===
  digWithSpade() {
    if (this.countItem('spade') <= 0) {
      this.addChat('You need a spade in your inventory to dig!', 'game');
      return;
    }
    sfx.dig();
    this.player.anim = { type: 'dig', timer: 0.45 };

    if (this.currentMapId === 'barrows') {
      for (const m of BARROWS_MOUNDS) {
        if (Math.abs(this.player.x - m.cx) <= 2 && Math.abs(this.player.y - m.cy) <= 2) {
          this.barrows.lastMoundBrother = m.brother;
          this.addChat(`You dig into ${m.name} and fall into a shadowy crypt!`, 'important');
          this.loadMap(`crypt_${m.brother}`);
          return;
        }
      }
    }
    this.addChat('Nothing interesting happens. Stand on one of the 6 Barrows mounds to dig into a crypt!', 'game');
  }

  executeObjectAction(obj, from = { x: this.player.x, y: this.player.y }) {
    switch (obj.type) {
      case 'bank':
        this.activeModal = 'bank';
        sfx.click();
        this.onStateChange();
        break;

      case 'shop':
        this.activeModal = 'shop';
        sfx.click();
        this.onStateChange();
        break;

      case 'altar': {
        const maxPray = this.getBaseLevel('prayer');
        const maxHp = this.getBaseLevel('hitpoints');
        this.player.prayer = maxPray;
        this.player.hp = maxHp;
        this.player.runEnergy = 100;
        this.player.specEnergy = 100;
        sfx.prayerOn();
        this.addChat('You pray at the altar. Your Prayer, Hitpoints, Run, and Special Energy are fully restored!', 'important');
        this.onStateChange();
        break;
      }

      case 'portal':
        sfx.teleport();
        this.addChat(`You step through the ${obj.name}...`, 'important');
        this.loadMap(obj.dest);
        break;

      case 'guide':
        this.pendingDialogue = {
          speaker: 'Strange Old Man',
          text: 'Welcome to the Barrows! Dig on all 6 mounds with your Spade. Five sarcophagi awaken a spectral Barrows Brother — defeat them using Protection Prayers! The 6th holds a hidden tunnel to the Catacombs Treasure Chest. Slay crypt monsters to boost your Reward Potential!',
          options: [
            { label: 'Thanks! Let me hunt the brothers.', action: 'close' },
            { label: 'Reset my current Barrows run', action: 'reset_barrows' }
          ]
        };
        sfx.click();
        this.onStateChange();
        break;

      case 'mound':
        if (this.countItem('spade') <= 0) {
          this.addChat('You need a Spade to dig into this mound! Grab one from the Bank or General Store.', 'game');
          return;
        }
        this.digWithSpade();
        break;

      case 'stairs_up': {
        sfx.click();
        const m = BARROWS_MOUNDS.find(b => b.brother === obj.brother) || BARROWS_MOUNDS[0];
        this.loadMap('barrows', m.cx, m.cy + 2);
        this.addChat('You climb back up to the surface of Morytania.', 'game');
        break;
      }

      case 'rope_up': {
        sfx.click();
        this.loadMap('barrows', 17, 4);
        this.addChat('You climb the escape rope back out to the Barrows surface.', 'game');
        break;
      }

      case 'sarcophagus':
        this.searchSarcophagus(obj.brother);
        break;

      case 'crypt_door':
        this.useCryptDoor(obj, from);
        break;

      case 'barrows_chest':
        this.searchBarrowsChest();
        break;

      case 'tree':
      case 'oak_tree':
        this.startWoodcutting(obj);
        break;

      case 'fishing_spot':
        this.startFishing(obj);
        break;

      case 'rock':
        this.startMining(obj);
        break;

      case 'furnace':
      case 'anvil':
        this.activeModal = obj.type;
        sfx.click();
        this.onStateChange();
        break;

      case 'slayer_master':
        sfx.click();
        this.talkToSlayerMaster();
        break;

      case 'ladder':
        sfx.click();
        this.loadMap(obj.dest, obj.destX ?? null, obj.destY ?? null);
        this.addChat(`You enter ${this.map.name}.`, 'game');
        break;

      case 'lair_gate': {
        const shield = ITEMS[this.player.equipment.shield];
        this.pendingDialogue = {
          speaker: 'Dragon\'s Lair',
          text: shield?.dragonfireShield
            ? 'The heat is fierce, but your shield should absorb most of the dragon\'s breath. Enter?'
            : 'You have no anti-dragon shield equipped! Dragon breath can hit for 50. The General Store sells shields. Enter anyway?',
          options: [
            { label: 'Enter the lair', action: 'enter_lair' },
            { label: 'Not yet', action: 'close' }
          ]
        };
        sfx.click();
        this.onStateChange();
        break;
      }

      case 'range':
        this.startCooking();
        break;

      default:
        this.addChat(obj.examine || 'Nothing interesting happens.', 'game');
        break;
    }
  }

  searchSarcophagus(brotherId) {
    sfx.sarcophagus();
    if (brotherId === this.barrows.tunnelBrother) {
      this.pendingDialogue = {
        speaker: 'Hidden Tunnel Discovered!',
        text: 'You\'ve found a hidden tunnel leading deep beneath the mounds to the Barrows Catacombs! Do you want to enter?',
        options: [
          { label: 'Yeah I\'m fearless! (Enter Catacombs)', action: 'enter_catacombs' },
          { label: 'No, I\'ll kill the other brothers first.', action: 'close' }
        ]
      };
      this.onStateChange();
      return;
    }

    if (this.barrows.killed[brotherId]) {
      this.addChat('You search the sarcophagus, but find nothing. This brother has already been defeated.', 'game');
      return;
    }

    // Check if already spawned in this crypt
    const existing = this.npcs.find(n => n.def.brotherId === brotherId && n.alive);
    if (existing) {
      this.attackNpc(existing.uid);
      return;
    }

    // Spawn the Barrows Brother right beside the sarcophagus!
    const brotherNpc = this.spawnNpc(brotherId, 7, 8, `brother_${brotherId}`);
    if (brotherNpc) {
      this.addChat(`${brotherNpc.def.name} rises from the sarcophagus!`, 'combat');
      this.addChat(`Tip: ${brotherNpc.def.tip}`, 'important');
      this.player.targetNpcId = brotherNpc.uid;
      this.onStateChange();
    }
  }

  useCryptDoor(doorObj, from) {
    sfx.click();
    // Each doorway is two tiles deep: walk out on the opposite side from the one we came in
    let destX = doorObj.x;
    let destY = doorObj.y;
    if (doorObj.axis === 'x') {
      destX = from.x <= doorObj.x ? doorObj.x + 2 : doorObj.x - 1;
    } else {
      destY = from.y <= doorObj.y ? doorObj.y + 2 : doorObj.y - 1;
    }
    if (!isTileBlocked(this.map, destX, destY)) {
      this.player.path = findPath(this.map, this.player.x, this.player.y, destX, destY);
    }

    // Chance to ambush with the tunnel brother if not yet defeated!
    const tb = this.barrows.tunnelBrother;
    if (!this.barrows.killed[tb] && !this.npcs.some(n => n.def.brotherId === tb && n.alive)) {
      if (Math.random() < 0.35) {
        const spawnTile = getAdjacentWalkable(this.map, this.player.x, this.player.y, this.player.x, this.player.y);
        if (spawnTile) {
          const bNpc = this.spawnNpc(tb, spawnTile.x, spawnTile.y, `brother_${tb}`);
          if (bNpc) {
            this.addChat(`Ambush! ${bNpc.def.name} appears from the shadows!`, 'combat');
            this.addChat(`Tip: ${bNpc.def.tip}`, 'important');
            this.player.targetNpcId = bNpc.uid;
          }
        }
      }
    }
  }

  searchBarrowsChest() {
    if (this.barrows.chestLootedThisRun) {
      this.addChat('The chest is already empty! Climb the rope or teleport out to reset the Barrows.', 'game');
      return;
    }

    // If tunnel brother is still alive & not spawned yet, he ambushes at the chest!
    const tb = this.barrows.tunnelBrother;
    const spawned = this.npcs.find(n => n.def.brotherId === tb && n.alive);
    if (!this.barrows.killed[tb] && !spawned) {
      const bNpc = this.spawnNpc(tb, 13, 14, `brother_${tb}`);
      if (bNpc) {
        sfx.sarcophagus();
        this.addChat(`${bNpc.def.name} bursts forth to guard the chest! Defeat him first for maximum loot chance!`, 'combat');
        this.addChat(`Tip: ${bNpc.def.tip}`, 'important');
        this.player.targetNpcId = bNpc.uid;
        this.onStateChange();
        return;
      }
    }

    // Roll the Barrows Chest Loot!
    this.barrows.chestLootedThisRun = true;
    this.barrows.chestsLooted++;
    this.screenShake = 2.8;

    const killedBrothers = BARROWS_BROTHERS_ORDER.filter(b => this.barrows.killed[b]);
    const killCount = killedBrothers.length;
    const pot = Math.min(100, this.barrows.rewardPotential);
    const rolls = 1 + killCount;

    // Eligible unique pool: pieces from killed brothers (authentic OSRS!)
    const eligibleUniques = [];
    for (const b of killedBrothers) {
      eligibleUniques.push(...BARROWS_UNIQUES_BY_BROTHER[b]);
    }

    const rewardsMap = new Map();
    const addReward = (id, count) => {
      rewardsMap.set(id, (rewardsMap.get(id) || 0) + count);
    };

    let gotUnique = false;
    let newLogItems = [];
    // 6 kills = 7 rolls at 2.8% each, about an 18% unique chance per full chest
    const perRollUniqueProb = killCount === 0 ? 0 : (0.004 + killCount * 0.004);

    for (let r = 0; r < rolls; r++) {
      if (eligibleUniques.length > 0 && Math.random() < perRollUniqueProb) {
        const chosen = eligibleUniques[Math.floor(Math.random() * eligibleUniques.length)];
        addReward(chosen, 1);
        gotUnique = true;
        if (!this.barrows.collectionLog[chosen]) {
          newLogItems.push(chosen);
        }
        this.barrows.collectionLog[chosen] = (this.barrows.collectionLog[chosen] || 0) + 1;
        // Remove so we don't roll exact same unique twice in one chest
        const idx = eligibleUniques.indexOf(chosen);
        if (idx >= 0) eligibleUniques.splice(idx, 1);
      } else {
        // Roll standard Barrows runes / coins / bolt racks based on Reward Potential
        const roll = Math.random() * 100;
        const scale = 0.65 + (pot / 100) * 0.85;
        if (roll < 26) {
          addReward('mind_rune', Math.floor((140 + Math.random() * 200) * scale));
        } else if (roll < 52) {
          addReward('chaos_rune', Math.floor((60 + Math.random() * 95) * scale));
        } else if (roll < 74) {
          addReward('death_rune', Math.floor((35 + Math.random() * 55) * scale));
        } else if (roll < 88) {
          addReward('blood_rune', Math.floor((20 + Math.random() * 35) * scale));
        } else if (roll < 95 && pot >= 80) {
          addReward('bolt_rack', Math.floor((30 + Math.random() * 60) * scale));
        } else if (roll < 98) {
          addReward('coins', Math.floor((1500 + Math.random() * 3500) * scale));
        } else {
          addReward('crystal_key_half', 1);
        }
      }
    }

    const rewards = [];
    let totalValue = 0;
    for (const [id, count] of rewardsMap.entries()) {
      const def = ITEMS[id];
      const val = (def?.value || 0) * count;
      totalValue += val;
      rewards.push({ id, count, isUnique: ALL_BARROWS_UNIQUES.includes(id), isNewLog: newLogItems.includes(id) });
      this.addItem(id, count, true); // overflow cleanly to Bank
    }

    this.lastBarrowsLoot = {
      kc: this.barrows.chestsLooted,
      brothersKilled: killCount,
      rewardPotential: Math.round(pot),
      rewards,
      totalValue,
      gotUnique,
    };

    sfx.lootChest(gotUnique);
    this.activeModal = 'barrows_loot';
    this.addChat(`Barrows Chest #${this.barrows.chestsLooted} looted! Value: ${totalValue.toLocaleString()} gp (${killCount}/6 brothers, ${Math.round(pot)}% potential).`, 'loot');
    if (gotUnique) {
      const names = rewards.filter(r => r.isUnique).map(r => ITEMS[r.id].name).join(', ');
      this.addChat(`RARE BARROWS DROP: ${names}!`, 'important');
    }
    this.saveGame();
    this.onStateChange();
  }

  handleDialogueOption(action) {
    this.pendingDialogue = null;
    if (action === 'enter_catacombs') {
      sfx.teleport();
      this.addChat('You descend into the dark Barrows Catacombs! Find the center room to loot the chest.', 'important');
      this.loadMap('catacombs');
    } else if (action === 'reset_barrows') {
      this.resetBarrowsRun();
    } else if (action === 'enter_lair') {
      sfx.teleport();
      this.loadMap('kbd_lair');
      this.addChat('Three heads turn towards you...', 'important');
    } else if (action === 'slayer_task') {
      this.assignSlayerTask();
    } else if (action === 'slayer_rewards') {
      this.activeModal = 'slayer';
    }
    this.onStateChange();
  }

  // === SLAYER ===
  describeSlayerTask() {
    const t = this.slayer.task;
    if (!t) return null;
    const where = SLAYER_TASKS.find(s => s.monster === t.monster)?.where;
    return `${t.remaining} ${monsterPlural(t.monster)} left to slay. Find them in ${where}.`;
  }

  talkToSlayerMaster() {
    const task = this.describeSlayerTask();
    this.pendingDialogue = {
      speaker: 'Vannaka, Slayer Master',
      text: task
        ? `You still have work to do: ${task}`
        : 'Hunt what I tell you to and you\'ll earn Slayer XP and points for my rewards. Every fifth task pays a bonus. Ready?',
      options: [
        ...(task ? [] : [{ label: 'Give me an assignment', action: 'slayer_task' }]),
        { label: `Show me the rewards (${this.slayer.points} points)`, action: 'slayer_rewards' },
        { label: 'Goodbye', action: 'close' }
      ]
    };
    this.onStateChange();
  }

  assignSlayerTask() {
    if (this.slayer.task) return;
    const combat = this.getCombatLevel();
    const slayerLvl = this.getBaseLevel('slayer');
    const suitable = SLAYER_TASKS.filter(t =>
      combat >= t.minCombat && combat <= t.maxCombat && slayerLvl >= (MONSTERS[t.monster].slayerLevel || 1));
    // Avoid handing out the same monster twice in a row when there is a choice
    const fresh = suitable.filter(t => t.monster !== this.slayer.lastMonster);
    const pool = fresh.length > 0 ? fresh : suitable;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    const total = pick.min + Math.floor(Math.random() * (pick.max - pick.min + 1));
    this.slayer.task = { monster: pick.monster, total, remaining: total };
    this.slayer.lastMonster = pick.monster;
    this.addChat(`New Slayer task: ${this.describeSlayerTask()}`, 'important');
  }

  creditSlayerKill(npc) {
    const task = this.slayer.task;
    if (!task || task.monster !== npc.monsterId) return;
    task.remaining--;
    this.addXp('slayer', npc.maxHp);
    if (task.remaining > 0) return;
    this.slayer.task = null;
    this.slayer.completed++;
    const points = this.slayer.completed % 5 === 0 ? 30 : 12;
    this.slayer.points += points;
    this.addChat(`Slayer task complete! You earn ${points} points (${this.slayer.points} total). Return to Vannaka for another.`, 'important');
  }

  buySlayerReward(rewardId) {
    const reward = SLAYER_REWARDS.find(r => r.id === rewardId);
    if (!reward) return;
    if (this.slayer.points < reward.cost) {
      this.addChat(`You need ${reward.cost} Slayer points for that.`, 'game');
      return;
    }
    if (reward.id === 'skip') {
      if (!this.slayer.task) {
        this.addChat('You have no Slayer task to cancel.', 'game');
        return;
      }
      this.slayer.task = null;
      this.addChat('Your Slayer task has been cancelled.', 'game');
    } else {
      this.addItem(reward.item, reward.count, true);
      this.addChat(`You receive: ${reward.name}.`, 'loot');
    }
    this.slayer.points -= reward.cost;
    sfx.click();
    this.onStateChange();
  }

  // Slayer helmet bonus against the current task
  getSlayerMultiplier(npc) {
    const onTask = this.slayer.task?.monster === npc.monsterId;
    return onTask && this.player.equipment.head === 'slayer_helm' ? 1.15 : 1;
  }

  // === MINING & SMITHING ===
  startMining(rockObj) {
    const ore = ORES[rockObj.ore];
    if (rockObj.respawnTick > this.tickCount) {
      this.addChat('There is no ore left in this rock right now.', 'game');
      return;
    }
    if (this.getBaseLevel('mining') < ore.level) {
      this.addChat(`You need Mining level ${ore.level} to mine ${ore.name.toLowerCase()}.`, 'game');
      return;
    }
    if (!this.hasTool(['rune_pickaxe', 'bronze_pickaxe'])) {
      this.addChat('You need a pickaxe to mine this rock. The General Store sells them.', 'game');
      return;
    }
    if (this.player.inventory.length >= 28) {
      this.addChat('Your inventory is too full to hold any more ore.', 'game');
      return;
    }
    this.player.skilling = { type: 'mining', objId: rockObj.id, timer: 2 };
    this.addChat('You swing your pickaxe at the rock...', 'game');
  }

  hasMaterials(recipe) {
    return Object.entries(recipe.materials).every(([id, n]) => this.countItem(id) >= n);
  }

  // kind is 'smelting' (furnace) or 'smithing' (anvil). Keeps going until materials run out.
  startCrafting(kind, itemId) {
    const recipe = (kind === 'smelting' ? SMELTING : SMITHING).find(r => r.item === itemId);
    if (!recipe) return;
    const name = ITEMS[itemId].name;
    if (this.getBaseLevel('smithing') < recipe.level) {
      this.addChat(`You need Smithing level ${recipe.level} to make a ${name}.`, 'game');
      return;
    }
    if (kind === 'smithing' && !this.hasTool(['hammer'])) {
      this.addChat('You need a hammer to work the metal. The General Store sells them.', 'game');
      return;
    }
    if (!this.hasMaterials(recipe)) {
      this.addChat(`You don't have the materials for a ${name}.`, 'game');
      return;
    }
    this.activeModal = null;
    this.player.skilling = { type: kind, recipe, timer: 2 };
    this.addChat(kind === 'smelting' ? 'You load the furnace...' : 'You hammer the hot metal...', 'game');
    this.onStateChange();
  }

  // === SKILLING ===
  // Returns the first tool in the list that is carried or wielded (list best tools first)
  hasTool(toolIds) {
    return toolIds.find(id => this.player.equipment.weapon === id || this.countItem(id) > 0) || null;
  }

  // First raw food in the bag that the player has the Cooking level for
  findCookableIndex() {
    const lvl = this.getBaseLevel('cooking');
    return this.player.inventory.findIndex(s => ITEMS[s.id]?.raw && lvl >= ITEMS[s.id].cookLvl);
  }

  startWoodcutting(treeObj) {
    if (treeObj.respawnTick > this.tickCount) {
      this.addChat('This tree has already been chopped down.', 'game');
      return;
    }
    const reqLvl = treeObj.treeKind === 'oak' ? 15 : 1;
    if (this.getBaseLevel('woodcutting') < reqLvl) {
      this.addChat(`You need Woodcutting level ${reqLvl} to chop an oak tree.`, 'game');
      return;
    }
    if (this.player.inventory.length >= 28) {
      this.addChat('Your inventory is too full to hold any more logs.', 'game');
      return;
    }
    if (!this.hasTool(['rune_axe', 'bronze_axe'])) {
      this.addChat('You need an axe to chop down this tree. The General Store sells them.', 'game');
      return;
    }
    this.player.skilling = { type: 'woodcutting', objId: treeObj.id, timer: 2 };
    this.addChat('You swing your axe at the tree...', 'game');
  }

  startFishing(spotObj) {
    const reqLvl = spotObj.fishType === 'trout' ? 15 : 1;
    if (this.getBaseLevel('fishing') < reqLvl) {
      this.addChat(`You need Fishing level ${reqLvl} to catch trout.`, 'game');
      return;
    }
    if (this.player.inventory.length >= 28) {
      this.addChat('Your inventory is too full to hold any more fish.', 'game');
      return;
    }
    if (!this.hasTool(['fishing_net'])) {
      this.addChat('You need a small fishing net to fish here. The General Store sells them.', 'game');
      return;
    }
    this.player.skilling = { type: 'fishing', objId: spotObj.id, fishType: spotObj.fishType, timer: 3 };
    this.addChat(`You cast your net for ${spotObj.fishType}...`, 'game');
  }

  startCooking() {
    const rawSlot = this.player.inventory.find(s => ITEMS[s.id]?.raw);
    if (!rawSlot) {
      this.addChat('You have no raw fish to cook! Catch shrimps or trout in the River Lum.', 'game');
      return;
    }
    if (this.findCookableIndex() === -1) {
      const def = ITEMS[rawSlot.id];
      this.addChat(`You need Cooking level ${def.cookLvl} to cook ${def.name.toLowerCase()}.`, 'game');
      return;
    }
    this.player.skilling = { type: 'cooking', timer: 2 };
    this.addChat('You begin cooking your raw fish on the range...', 'game');
  }

  processSkillingTick() {
    const sk = this.player.skilling;
    if (!sk) return;
    sk.timer--;
    if (sk.timer > 0) return;

    if (sk.type === 'woodcutting') {
      const obj = this.map.objects.find(o => o.id === sk.objId);
      if (!obj || obj.respawnTick > this.tickCount || this.player.inventory.length >= 28) {
        this.player.skilling = null;
        return;
      }
      sfx.chop();
      this.player.anim = { type: 'slash', timer: 0.4 };
      const lvl = this.getBaseLevel('woodcutting');
      const isOak = obj.treeKind === 'oak';
      const chance = Math.min(0.85, (isOak ? 0.35 : 0.5) + lvl * 0.01 + (this.hasTool(['rune_axe']) ? 0.15 : 0));
      if (Math.random() < chance) {
        this.addItem(isOak ? 'oak_logs' : 'logs', 1);
        this.addXp('woodcutting', isOak ? 37.5 : 25);
        this.addChat(`You get some ${isOak ? 'oak logs' : 'logs'}.`, 'game');
        if (Math.random() < (isOak ? 0.25 : 0.45)) {
          obj.respawnTick = this.tickCount + 16;
          this.player.skilling = null;
        }
      }
      sk.timer = 3;
      this.onStateChange();
    } else if (sk.type === 'fishing') {
      if (this.player.inventory.length >= 28) {
        this.addChat('Your inventory is full.', 'game');
        this.player.skilling = null;
        return;
      }
      sfx.splash();
      this.player.anim = { type: 'dig', timer: 0.4 };
      const isTrout = sk.fishType === 'trout';
      const lvl = this.getBaseLevel('fishing');
      if (Math.random() < Math.min(0.85, 0.4 + lvl * 0.01)) {
        this.addItem(isTrout ? 'raw_trout' : 'raw_shrimps', 1);
        this.addXp('fishing', isTrout ? 50 : 18);
        this.addChat(`You catch some raw ${sk.fishType}.`, 'game');
      }
      sk.timer = 3;
      this.onStateChange();
    } else if (sk.type === 'mining') {
      const obj = this.map.objects.find(o => o.id === sk.objId);
      if (!obj || obj.respawnTick > this.tickCount) {
        this.player.skilling = null;
        return;
      }
      const ore = ORES[obj.ore];
      const hasRune = this.hasTool(['rune_pickaxe']) !== null;
      sfx.chop();
      this.player.anim = { type: 'slash', timer: 0.4 };
      const chance = Math.min(0.9, 0.35 + (this.getBaseLevel('mining') - ore.level) * 0.012 + (hasRune ? 0.15 : 0));
      if (Math.random() < chance) {
        this.addItem(obj.ore, 1);
        this.addXp('mining', ore.xp);
        this.addChat(`You manage to mine some ${ore.name.toLowerCase()}.`, 'game');
        obj.respawnTick = this.tickCount + ore.respawn;
        this.player.skilling = null;
      }
      sk.timer = hasRune ? 2 : 3;
      this.onStateChange();
    } else if (sk.type === 'smelting' || sk.type === 'smithing') {
      const { recipe } = sk;
      if (!this.hasMaterials(recipe)) {
        this.addChat('You have run out of materials.', 'game');
        this.player.skilling = null;
        return;
      }
      for (const [id, n] of Object.entries(recipe.materials)) this.removeItem(id, n);
      this.addItem(recipe.item, 1);
      this.addXp('smithing', recipe.xp);
      sfx.block();
      this.player.anim = { type: 'slash', timer: 0.4 };
      this.addChat(`You make a ${ITEMS[recipe.item].name}.`, 'game');
      sk.timer = sk.type === 'smelting' ? 3 : 4;
      this.onStateChange();
    } else if (sk.type === 'cooking') {
      const idx = this.findCookableIndex();
      if (idx === -1) {
        this.addChat('You have finished cooking all your fish.', 'game');
        this.player.skilling = null;
        return;
      }
      const def = ITEMS[this.player.inventory[idx].id];
      this.player.inventory[idx] = { id: def.cookedId, count: 1 };
      this.addXp('cooking', def.cookXp);
      sfx.click();
      this.addChat(`You successfully cook the ${ITEMS[def.cookedId].name.toLowerCase()}.`, 'game');
      sk.timer = 2;
      this.onStateChange();
    }
  }

  // === COMBAT FORMULAS ===
  hasAmmoFor(weapon) {
    const { ammo, ammoCount } = this.player.equipment;
    return !!ammo && ammoCount > 0 && ITEMS[ammo].ammoType === weapon.ammoType;
  }

  computePlayerAttack(npc) {
    const bonuses = this.getEquipmentBonuses();
    const style = this.getPlayerCombatStyle();
    const w = this.getPlayerWeapon();
    const barrowsSet = this.getActiveBarrowsSet();
    let useSpec = false;

    if (style === 'ranged' && !this.hasAmmoFor(w)) {
      this.addChat(`You have no ${w.ammoType === 'bolt' ? 'bolt racks' : 'arrows'} equipped for your ${w.name}!`, 'combat');
      this.player.targetNpcId = null;
      return;
    }

    if (this.player.specActive && w && w.spec && this.player.specEnergy >= w.spec.cost) {
      useSpec = true;
      this.player.specEnergy -= w.spec.cost;
      this.player.specActive = false;
      this.addChat(`Special Attack: ${w.spec.name}!`, 'combat');
    }

    // Prayer multipliers
    let attMult = 1, strMult = 1, magMult = 1, rngMult = 1;
    for (const pId of this.player.activePrayers) {
      const p = PRAYERS.find(pr => pr.id === pId);
      if (!p) continue;
      if (p.attMult) attMult = Math.max(attMult, p.attMult);
      if (p.strMult) strMult = Math.max(strMult, p.strMult);
      if (p.magMult) magMult = Math.max(magMult, p.magMult);
      if (p.rngMult) rngMult = Math.max(rngMult, p.rngMult);
    }

    const slayerMult = this.getSlayerMultiplier(npc);
    let hitsCount = useSpec && w.spec.hits ? w.spec.hits : 1;

    if (style === 'magic') {
      const spellId = this.player.autocastSpell || (w && w.autocast) || 'wind_strike';
      const sp = SPELLS[spellId] || SPELLS.wind_strike;
      if (!this.hasRunes(sp.runes)) {
        this.addChat(`Out of runes for ${sp.name}! Switch weapons or restock.`, 'combat');
        this.player.targetNpcId = null;
        return;
      }
      this.consumeRunes(sp.runes);
      sfx.magic();
      this.player.anim = { type: 'magic', timer: 0.45 };
      this.player.attackCooldown = 5;

      const effMag = this.getSkillLevel('magic') * magMult + 8;
      const attRoll = effMag * (bonuses.mag + 64) * slayerMult;
      const defRoll = (npc.def.def + 9) * ((npc.def.magDef ?? 0) + 64);
      const hitChance = attRoll > defRoll
        ? 1 - (defRoll + 2) / (2 * (attRoll + 1))
        : attRoll / (2 * (defRoll + 1));

      let maxHit = Math.floor(sp.maxHit * slayerMult);
      if (w && w.id === 'ahrims_staff') maxHit = Math.floor(maxHit * 1.08);
      if (barrowsSet === 'ahrim') maxHit = Math.floor(maxHit * 1.15);

      const dmg = Math.random() < Math.max(0.1, hitChance)
        ? Math.min(npc.hp, Math.floor(Math.random() * (maxHit + 1)))
        : 0;

      this.projectiles.push({
        fromX: this.player.x, fromY: this.player.y,
        toX: npc.x, toY: npc.y,
        color: sp.projColor || '#ff4724',
        progress: 0,
        onImpact: () => {
          this.applyDamageToNpc(npc, dmg, 'magic');
          if (dmg > 0 && sp.freezeTicks) {
            npc.freezeTicks = sp.freezeTicks;
            this.addChat(`${npc.def.name} is frozen solid!`, 'combat');
          }
        }
      });
      this.addXp('magic', sp.xp + dmg * 2);
      if (dmg > 0) this.addXp('hitpoints', dmg * 1.33);
      return;
    }

    if (style === 'ranged') {
      const eq = this.player.equipment;
      hitsCount = Math.min(hitsCount, eq.ammoCount);
      eq.ammoCount -= hitsCount;
      if (eq.ammoCount === 0) eq.ammo = null;
      sfx.bow();
      this.player.anim = { type: 'ranged', timer: 0.4 };
      this.player.attackCooldown = w ? w.speed : 4;

      const effRng = this.getSkillLevel('ranged') * rngMult + 8;
      const attRoll = effRng * (bonuses.rng + 64) * (useSpec ? w.spec.accMult : 1) * slayerMult;
      const defRoll = (npc.def.def + 9) * ((npc.def.rngDef ?? npc.def.def) + 64);
      const hitChance = attRoll > defRoll
        ? 1 - (defRoll + 2) / (2 * (attRoll + 1))
        : attRoll / (2 * (defRoll + 1));
      const rngStr = bonuses.rngStr || 40;
      const maxHit = Math.floor((0.5 + effRng * (rngStr + 64) / 640) * (useSpec ? w.spec.dmgMult : 1) * slayerMult);

      let hpLeft = npc.hp;
      for (let h = 0; h < hitsCount; h++) {
        const dmg = Math.random() < Math.max(0.1, hitChance)
          ? Math.min(hpLeft, Math.floor(Math.random() * (maxHit + 1)))
          : 0;
        hpLeft -= dmg;
        this.projectiles.push({
          fromX: this.player.x, fromY: this.player.y,
          toX: npc.x, toY: npc.y,
          color: '#e8d8a0',
          isArrow: true,
          progress: -h * 0.25,
          onImpact: () => this.applyDamageToNpc(npc, dmg, 'ranged')
        });
        if (dmg > 0) {
          this.addXp('ranged', dmg * 4);
          this.addXp('hitpoints', dmg * 1.33);
        }
      }
      return;
    }

    // MELEE
    sfx.slash();
    this.player.anim = { type: 'slash', timer: 0.4 };
    this.player.attackCooldown = w ? w.speed : 4;

    const styleAtt = this.player.attackStyle === 'accurate' ? 3 : this.player.attackStyle === 'controlled' ? 1 : 0;
    const styleStr = this.player.attackStyle === 'aggressive' ? 3 : this.player.attackStyle === 'controlled' ? 1 : 0;

    const effAtt = this.getSkillLevel('attack') * attMult + styleAtt + 8;
    const effStr = this.getSkillLevel('strength') * strMult + styleStr + 8;
    const attRoll = effAtt * (bonuses.att + 64) * (useSpec ? w.spec.accMult : 1) * slayerMult;
    const defRoll = (npc.def.def + 9) * (npc.def.def + 64);
    let hitChance = attRoll > defRoll
      ? 1 - (defRoll + 2) / (2 * (attRoll + 1))
      : attRoll / (2 * (defRoll + 1));

    let maxHit = Math.floor((0.5 + effStr * (bonuses.str + 64) / 640) * (useSpec ? w.spec.dmgMult : 1) * slayerMult);

    // Dharok's full set bonus: massive damage boost at low HP!
    if (barrowsSet === 'dharok') {
      const maxHp = this.getBaseLevel('hitpoints');
      const missingRatio = Math.max(0, (maxHp - this.player.hp) / maxHp);
      maxHit = Math.floor(maxHit * (1 + missingRatio * 0.95));
    }

    // Verac's set: 25% chance to pierce defence!
    const veracProc = barrowsSet === 'verac' && Math.random() < 0.25;
    if (veracProc) hitChance = 1.0;

    for (let h = 0; h < hitsCount; h++) {
      let dmg = Math.random() < Math.max(0.12, hitChance)
        ? Math.floor(Math.random() * (maxHit + 1))
        : 0;
      if (veracProc) dmg += 1;
      dmg = Math.min(dmg, npc.hp); // no XP for overkill

      this.applyDamageToNpc(npc, dmg, 'melee', h * 0.25);

      if (dmg > 0) {
        // Guthan's set heal proc!
        if (barrowsSet === 'guthan' && Math.random() < 0.25) {
          this.player.hp = Math.min(this.getBaseLevel('hitpoints'), this.player.hp + dmg);
          this.addSplat(this.player.x, this.player.y, `+${dmg}`, '#3fd462');
          this.addChat('Guthan\'s set drains life and heals you!', 'combat');
        }
        if (useSpec && w.id === 'abyssal_whip') {
          this.player.runEnergy = Math.min(100, this.player.runEnergy + 10);
        }
        // Combat XP by attack style
        if (this.player.attackStyle === 'accurate') this.addXp('attack', dmg * 4);
        else if (this.player.attackStyle === 'aggressive') this.addXp('strength', dmg * 4);
        else if (this.player.attackStyle === 'defensive') this.addXp('defence', dmg * 4);
        else {
          this.addXp('attack', dmg * 1.33);
          this.addXp('strength', dmg * 1.33);
          this.addXp('defence', dmg * 1.33);
        }
        this.addXp('hitpoints', dmg * 1.33);
      }
    }
  }

  applyDamageToNpc(npc, dmg, style, yOffset = 0) {
    if (!npc.alive) return;
    npc.hp = Math.max(0, npc.hp - dmg);
    npc.targetPlayer = true;
    npc.returningHome = false;
    npc.inCombatTicks = 12;
    this.addSplat(npc.x, npc.y, dmg, dmg > 0 ? '#d92626' : '#2b6bd9', yOffset);
    if (dmg > 0) sfx.hit();
    else sfx.block();

    if (npc.hp <= 0) {
      this.handleNpcDeath(npc);
    }
  }

  handleNpcDeath(npc) {
    npc.alive = false;
    npc.targetPlayer = false;
    npc.respawnTimer = npc.def.respawnTicks || 0;
    if (this.player.targetNpcId === npc.uid) {
      this.player.targetNpcId = null;
    }

    this.creditSlayerKill(npc);

    // Barrows Brother slain!
    if (npc.def.isBrother) {
      const bId = npc.def.brotherId;
      this.barrows.killed[bId] = true;
      this.barrows.rewardPotential = Math.min(100, this.barrows.rewardPotential + 11);
      const count = BARROWS_BROTHERS_ORDER.filter(b => this.barrows.killed[b]).length;
      sfx.lootChest(false);
      this.addChat(`You have defeated ${npc.def.name}! (${count}/6 brothers slain)`, 'important');
      if (count === 5) {
        const remaining = BARROWS_BROTHERS_ORDER.find(b => !this.barrows.killed[b]);
        const rName = remaining.charAt(0).toUpperCase() + remaining.slice(1);
        this.addChat(remaining === this.barrows.tunnelBrother
          ? `5/6 brothers slain! Head to ${rName}'s crypt to enter the hidden Catacombs tunnel!`
          : `5/6 brothers slain! Only ${rName} remains.`, 'important');
      }
      this.onStateChange();
      return;
    }

    // Catacomb monster adds Barrows Reward Potential %
    if (npc.def.rewardPotential && this.currentMapId === 'catacombs') {
      this.barrows.rewardPotential = Math.min(100, this.barrows.rewardPotential + npc.def.rewardPotential);
      this.addChat(`Reward Potential increased to ${Math.round(this.barrows.rewardPotential)}%.`, 'game');
    }

    if (npc.def.isBoss) {
      this.bossKills[npc.monsterId] = (this.bossKills[npc.monsterId] || 0) + 1;
      sfx.lootChest(false);
      this.addChat(`You have defeated the ${npc.def.name}! Kill count: ${this.bossKills[npc.monsterId]}.`, 'important');
    }

    // Roll monster drops
    if (npc.def.drops) {
      for (const d of npc.def.drops) {
        if (Math.random() <= d.chance) {
          const qty = d.min + Math.floor(Math.random() * (d.max - d.min + 1));
          this.spawnGroundItem(d.item, qty, npc.x, npc.y);
          if (d.rare) this.addChat(`Rare drop: ${ITEMS[d.item].name}!`, 'loot');
        }
      }
    }
    this.onStateChange();
  }

  computeNpcAttack(npc) {
    const def = npc.def;
    npc.attackCooldown = def.speed || 4;
    npc.anim = { type: 'slash', timer: 0.4 };
    this.player.inCombatTicks = 12;

    // Auto-retaliate!
    if (this.player.autoRetaliate && this.canAttack(npc) && !this.player.targetNpcId && this.player.path.length === 0) {
      this.player.targetNpcId = npc.uid;
      this.player.skilling = null;
    }

    // Dragons bite up close half the time and otherwise breathe
    if (def.isDragon) {
      const dist = Math.hypot(npc.x - this.player.x, npc.y - this.player.y);
      if (dist > 1.5 + def.radius || Math.random() < 0.5) {
        this.breatheDragonfire(npc);
        return;
      }
    }

    // Check Protection Prayers
    let prayerBlocked = false;
    if (def.style === 'melee' && this.player.activePrayers.has('protect_melee')) prayerBlocked = true;
    if (def.style === 'magic' && this.player.activePrayers.has('protect_magic')) prayerBlocked = true;
    if (def.style === 'ranged' && this.player.activePrayers.has('protect_missiles')) prayerBlocked = true;

    // Verac the Defiled special mechanic: 25% chance to pierce Protect from Melee!
    let veracPierced = false;
    if (def.brotherId === 'verac' && Math.random() < 0.25) {
      prayerBlocked = false;
      veracPierced = true;
    }

    let maxHit = def.maxHit;
    // Dharok the Wretched special mechanic: terrifying low-HP scaling!
    if (def.brotherId === 'dharok') {
      const missingRatio = (npc.maxHp - npc.hp) / npc.maxHp;
      maxHit = Math.floor(def.maxHit * (1 + missingRatio * 1.1));
    }

    const bonuses = this.getEquipmentBonuses();
    let defMult = 1;
    for (const pId of this.player.activePrayers) {
      const p = PRAYERS.find(pr => pr.id === pId);
      if (p && p.defMult) defMult = Math.max(defMult, p.defMult);
    }
    const playerDefRoll = (this.getSkillLevel('defence') * defMult + 8) * (bonuses.def + 64);
    const npcAttRoll = (def.att + 9) * 80;
    let hitChance = veracPierced ? 0.85 : (
      npcAttRoll > playerDefRoll
        ? 1 - (playerDefRoll + 2) / (2 * (npcAttRoll + 1))
        : npcAttRoll / (2 * (playerDefRoll + 1))
    );

    const dmg = prayerBlocked ? 0 : (
      Math.random() < Math.max(0.08, hitChance)
        ? Math.floor(Math.random() * (maxHit + 1))
        : 0
    );

    const deliverHit = () => {
      this.applyDamageToPlayer(dmg, npc, veracPierced);
    };

    if (def.style === 'magic') {
      sfx.magic();
      this.projectiles.push({
        fromX: npc.x, fromY: npc.y,
        toX: this.player.x, toY: this.player.y,
        color: '#ff5217',
        progress: 0,
        onImpact: deliverHit
      });
    } else if (def.style === 'ranged') {
      sfx.bow();
      this.projectiles.push({
        fromX: npc.x, fromY: npc.y,
        toX: this.player.x, toY: this.player.y,
        color: '#c4b092',
        isArrow: true,
        progress: 0,
        onImpact: deliverHit
      });
    } else {
      sfx.slash();
      deliverHit();
    }
  }

  // Dragon breath never misses. An anti-dragon shield and Protect from Magic each soften it.
  breatheDragonfire(npc) {
    const shielded = !!ITEMS[this.player.equipment.shield]?.dragonfireShield;
    const prayed = this.player.activePrayers.has('protect_magic');
    const maxHit = Math.floor((shielded ? 10 : 50) * (prayed ? 0.5 : 1));
    const dmg = Math.floor(Math.random() * (maxHit + 1));
    const breath = [
      { color: '#ff7a1a' },
      { color: '#7de0ff', effect: () => {
        this.player.attackCooldown += 2;
        this.addChat('The icy breath slows your next attack!', 'combat');
      } },
      { color: '#e6e05a', effect: () => {
        this.player.prayer = Math.max(0, this.player.prayer - 4);
        this.addChat('The shocking breath drains your Prayer!', 'combat');
      } },
    ][Math.floor(Math.random() * 3)];

    sfx.magic();
    this.projectiles.push({
      fromX: npc.x, fromY: npc.y,
      toX: this.player.x, toY: this.player.y,
      color: breath.color,
      progress: 0,
      onImpact: () => {
        if (breath.effect && dmg > 0) breath.effect();
        this.applyDamageToPlayer(dmg, npc);
      }
    });
  }

  applyDamageToPlayer(dmg, npc, veracPierced = false) {
    this.player.hp = Math.max(0, this.player.hp - dmg);
    this.addSplat(this.player.x, this.player.y, dmg, dmg > 0 ? '#d92626' : '#2b6bd9');
    if (dmg > 0) {
      sfx.hit();
      if (veracPierced) {
        this.addChat('Verac\'s flail smashes straight through your prayer and armour!', 'combat');
      }
      // Guthan heals himself!
      if (npc.def.brotherId === 'guthan' && Math.random() < 0.25) {
        npc.hp = Math.min(npc.maxHp, npc.hp + dmg);
        this.addSplat(npc.x, npc.y, `+${dmg}`, '#3fd462', 0.28);
        this.addChat('Guthan drains your vitality and heals himself!', 'combat');
      }
      // Torag drains Run Energy!
      if (npc.def.brotherId === 'torag' && Math.random() < 0.35) {
        this.player.runEnergy = Math.max(0, this.player.runEnergy - 20);
        this.addChat('Torag\'s hammers sap your run energy!', 'combat');
      }
      // Ahrim weakens Strength!
      if (npc.def.brotherId === 'ahrim' && Math.random() < 0.25) {
        this.player.boosts.strength = Math.max(-5, this.player.boosts.strength - 2);
      }
    } else {
      sfx.block();
    }

    if (this.player.hp <= 0) {
      sfx.death();
      this.player.activePrayers.clear();
      this.player.hp = this.getBaseLevel('hitpoints');
      this.player.prayer = this.getBaseLevel('prayer');
      this.player.runEnergy = 100;
      this.player.boosts = { attack: 0, strength: 0, defence: 0 };
      this.activeModal = null;
      this.addChat('Oh dear, you are dead! You awaken safely in Lumbridge Courtyard with your items intact.', 'important');
      this.loadMap('lumbridge');
    }
    this.onStateChange();
  }

  addSplat(x, y, val, color, yOffset = 0) {
    this.splats.push({ x, y, val: String(val), color, yOffset, life: 1.0 });
  }

  // === MAIN 600ms GAME TICK ===
  stepTick() {
    this.tickCount++;
    const p = this.player;
    p.prevX = p.x;
    p.prevY = p.y;
    p.ateRegularThisTick = false;
    p.comboEatenThisTick = false;

    if (p.attackCooldown > 0) p.attackCooldown--;
    if (p.eatCooldown > 0) p.eatCooldown--;
    if (p.inCombatTicks > 0) p.inCombatTicks--;
    if (p.overheadTimer > 0) {
      p.overheadTimer--;
      if (p.overheadTimer <= 0) p.overheadText = null;
    }

    // Regenerate HP (+1 every 60 ticks), Spec (+10 every 25 ticks), Boost decay (every 50 ticks)
    if (this.tickCount % 60 === 0 && p.hp < this.getBaseLevel('hitpoints')) {
      p.hp++;
    }
    if (this.tickCount % 25 === 0 && p.specEnergy < 100) {
      p.specEnergy = Math.min(100, p.specEnergy + 10);
    }
    if (this.tickCount % 50 === 0) {
      for (const s of ['attack', 'strength', 'defence']) {
        if (p.boosts[s] > 0) p.boosts[s]--;
        else if (p.boosts[s] < 0) p.boosts[s]++;
      }
    }

    // Active Prayer Drain (OSRS formula scaled by Prayer bonus)
    if (p.activePrayers.size > 0) {
      let drainRate = 0;
      for (const pId of p.activePrayers) {
        const pr = PRAYERS.find(x => x.id === pId);
        if (pr) drainRate += pr.drain;
      }
      const prayBonus = this.getEquipmentBonuses().pray || 0;
      const resistance = 60 + 2 * prayBonus;
      p.prayerDrainAcc += drainRate;
      while (p.prayerDrainAcc >= resistance / 4) {
        p.prayerDrainAcc -= resistance / 4;
        p.prayer = Math.max(0, p.prayer - 1);
      }
      if (p.prayer <= 0) {
        p.activePrayers.clear();
        sfx.prayerOff();
        this.addChat('You have run out of prayer points!', 'combat');
      }
    }

    // Barrows Underground Spectral Prayer Drain!
    if (this.map.spectralDrain) {
      this.barrows.drainTimer--;
      if (this.barrows.drainTimer <= 0) {
        this.barrows.drainTimer = 28; // every ~16.8 seconds
        const kills = BARROWS_BROTHERS_ORDER.filter(b => this.barrows.killed[b]).length;
        const drainAmt = 6 + kills;
        p.prayer = Math.max(0, p.prayer - drainAmt);
        this.barrowsFlash = {
          alpha: 1.0,
          brother: BARROWS_BROTHERS_ORDER[Math.floor(Math.random() * 6)]
        };
        sfx.prayerDrain();
        this.addChat(`An eerie spectral face flashes in the darkness and drains ${drainAmt} Prayer points!`, 'combat');
      }
    }

    // Combat targeting & chasing
    let targetNpc = p.targetNpcId ? this.npcs.find(n => n.uid === p.targetNpcId && n.alive) : null;
    if (p.targetNpcId && !targetNpc) p.targetNpcId = null;

    if (targetNpc) {
      const style = this.getPlayerCombatStyle();
      const range = style === 'melee' ? 1.5 + (targetNpc.def.radius || 0) : 7.0;
      const dist = Math.hypot(targetNpc.x - p.x, targetNpc.y - p.y);
      p.facing = Math.atan2(targetNpc.y - p.y, targetNpc.x - p.x);

      if (dist <= range) {
        p.path = [];
        if (p.attackCooldown <= 0) {
          this.computePlayerAttack(targetNpc);
        }
      } else {
        const dest = style === 'melee'
          ? getAdjacentWalkable(this.map, targetNpc.x, targetNpc.y, p.x, p.y)
          : { x: targetNpc.x, y: targetNpc.y };
        if (dest) {
          p.path = findPath(this.map, p.x, p.y, dest.x, dest.y, 40);
        }
      }
    }

    // Player Movement (Walk 1 tile / Run 2 tiles per tick)
    let ran = false;
    if (p.path.length > 0) {
      const steps = (p.running && p.runEnergy >= 1) ? 2 : 1;
      for (let s = 0; s < steps && p.path.length > 0; s++) {
        const next = p.path.shift();
        p.facing = Math.atan2(next.y - p.y, next.x - p.x);
        p.x = next.x;
        p.y = next.y;
        if (steps === 2) {
          p.runEnergy = Math.max(0, p.runEnergy - 0.65);
          ran = true;
        }
      }
      if (p.runEnergy < 1) p.running = false;
    }
    if (!ran) {
      // Regenerate Run Energy when walking or standing still
      p.runEnergy = Math.min(100, p.runEnergy + 0.45);
    }

    // Check pending object/pickup action upon arrival
    if (p.pendingAction && p.path.length === 0) {
      const act = p.pendingAction;
      p.pendingAction = null;
      if (act.type === 'object') {
        const obj = this.map.objects.find(o => o.id === act.objId);
        if (obj && Math.hypot(obj.x - p.x, obj.y - p.y) <= 1.8) {
          this.executeObjectAction(obj, act.from);
        }
      } else if (act.type === 'pickup') {
        const gi = this.groundItems.find(g => g.uid === act.gid);
        if (gi && Math.hypot(gi.x - p.x, gi.y - p.y) <= 1.8) {
          this.collectGroundItem(gi);
        }
      }
    }

    // Skilling tick
    this.processSkillingTick();

    // Update NPCs
    const mapNpcs = this.npcs;
    for (const npc of mapNpcs) {
      if (this.npcs !== mapNpcs) break; // the player died and left this map
      npc.prevX = npc.x;
      npc.prevY = npc.y;

      if (!npc.alive) {
        if (npc.respawnTimer > 0) {
          npc.respawnTimer--;
          if (npc.respawnTimer <= 0 && !npc.def.isBrother) {
            npc.alive = true;
            npc.hp = npc.maxHp;
            npc.x = npc.homeX;
            npc.y = npc.homeY;
            npc.prevX = npc.x;
            npc.prevY = npc.y;
            npc.targetPlayer = false;
            npc.returningHome = false;
            npc.freezeTicks = 0;
          }
        }
        continue;
      }

      if (npc.attackCooldown > 0) npc.attackCooldown--;
      if (npc.freezeTicks > 0) npc.freezeTicks--;
      if (npc.inCombatTicks > 0) npc.inCombatTicks--;
      if (npc.overheadTimer > 0) {
        npc.overheadTimer--;
        if (npc.overheadTimer <= 0) npc.overheadText = null;
      }

      // Aggressive monsters attack on sight
      const aggroRange = this.currentMapId === 'catacombs' ? 3.2 : npc.def.aggroRange;
      if (!npc.targetPlayer && !npc.returningHome && aggroRange) {
        if (Math.hypot(p.x - npc.x, p.y - npc.y) <= aggroRange) {
          npc.targetPlayer = true;
        }
      }

      // Overworld monsters give up when dragged too far from home
      const homeDist = Math.hypot(npc.x - npc.homeX, npc.y - npc.homeY);
      if (npc.targetPlayer && homeDist > NPC_LEASH && !npc.def.isBrother && this.currentMapId !== 'catacombs') {
        npc.targetPlayer = false;
        npc.returningHome = true;
      }

      if (npc.targetPlayer) {
        const range = npc.def.attackRange || (npc.def.style === 'melee' ? 1.5 : 6.0);
        const dist = Math.hypot(p.x - npc.x, p.y - npc.y);
        npc.facing = Math.atan2(p.y - npc.y, p.x - npc.x);

        if (dist <= range) {
          if (npc.attackCooldown <= 0) {
            this.computeNpcAttack(npc);
          }
        } else if (npc.freezeTicks <= 0) {
          // Step 1 tile toward player
          const stepPath = findPath(this.map, npc.x, npc.y, p.x, p.y, 24);
          if (stepPath.length > 0) {
            const nxt = stepPath[0];
            // Avoid stacking directly on player tile
            if (!(nxt.x === p.x && nxt.y === p.y)) {
              npc.x = nxt.x;
              npc.y = nxt.y;
            }
          }
        }
      } else if (npc.returningHome) {
        const step = npc.freezeTicks <= 0 && findPath(this.map, npc.x, npc.y, npc.homeX, npc.homeY)[0];
        if (step) {
          npc.x = step.x;
          npc.y = step.y;
        }
        if (homeDist <= 1.5) npc.returningHome = false;
      } else if (Math.random() < 0.08 && npc.freezeTicks <= 0) {
        // Gentle idle wander near home tile
        const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        const d = dirs[Math.floor(Math.random() * 4)];
        const nx = npc.x + d[0];
        const ny = npc.y + d[1];
        if (Math.hypot(nx - npc.homeX, ny - npc.homeY) <= 3 && !isTileBlocked(this.map, nx, ny)) {
          npc.facing = Math.atan2(d[1], d[0]);
          npc.x = nx;
          npc.y = ny;
        }
      }
    }

    // Expire old ground items
    for (let i = this.groundItems.length - 1; i >= 0; i--) {
      this.groundItems[i].ttl--;
      if (this.groundItems[i].ttl <= 0) this.groundItems.splice(i, 1);
    }

    this.onStateChange();
  }

  // Called every requestAnimationFrame (60fps visual interpolation & timers)
  updateFrame(now, dt) {
    if (this.activeModal === 'welcome') this.lastTickTime = now; // paused behind the title screen
    const elapsed = now - this.lastTickTime;
    if (elapsed >= TICK_MS) {
      this.lastTickTime = now - (elapsed % TICK_MS);
      this.stepTick();
    }
    this.tickProgress = Math.min(1, (now - this.lastTickTime) / TICK_MS);

    // Update projectiles
    const inFlight = this.projectiles;
    for (let i = inFlight.length - 1; i >= 0; i--) {
      const pr = inFlight[i];
      pr.progress += dt * 3.1;
      if (pr.progress >= 1) {
        inFlight.splice(i, 1);
        if (pr.onImpact) pr.onImpact();
        if (this.projectiles !== inFlight) break; // the hit killed the player and changed map
      }
    }

    // Update splats, XP drops, click markers, particles
    for (let i = this.splats.length - 1; i >= 0; i--) {
      this.splats[i].life -= dt * 0.85;
      if (this.splats[i].life <= 0) this.splats.splice(i, 1);
    }
    for (let i = this.xpDrops.length - 1; i >= 0; i--) {
      this.xpDrops[i].life -= dt * 0.55;
      if (this.xpDrops[i].life <= 0) this.xpDrops.splice(i, 1);
    }
    for (let i = this.clickMarkers.length - 1; i >= 0; i--) {
      this.clickMarkers[i].life -= dt * 2.2;
      if (this.clickMarkers[i].life <= 0) this.clickMarkers.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.z += pt.vz;
      pt.vz -= 0.004;
      pt.life -= dt * 1.1;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }

    // Animations
    if (this.player.anim) {
      this.player.anim.timer -= dt;
      if (this.player.anim.timer <= 0) this.player.anim = null;
    }
    for (const n of this.npcs) {
      if (n.anim) {
        n.anim.timer -= dt;
        if (n.anim.timer <= 0) n.anim = null;
      }
    }

    // Screen shake & Barrows flash decay
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 1.4);
    if (this.barrowsFlash.alpha > 0) this.barrowsFlash.alpha = Math.max(0, this.barrowsFlash.alpha - dt * 0.65);
    if (this.levelUpBanner) {
      this.levelUpBanner.timer -= dt;
      if (this.levelUpBanner.timer <= 0) this.levelUpBanner = null;
    }
  }

  // === SAVE / LOAD ===
  markSessionActive(active = true) {
    try {
      if (active) sessionStorage.setItem('osrs_session_active', '1');
      else sessionStorage.removeItem('osrs_session_active');
    } catch {}
    this.sessionActive = active;
  }

  hasActiveSession() {
    try {
      if (sessionStorage.getItem('osrs_session_active') === '1') return true;
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      // Resume seamlessly if mobile webview reloaded the frame during an active play session
      if (data && data.sessionActive && data.savedAt && (Date.now() - data.savedAt) < 1000 * 60 * 60 * 6) {
        return true;
      }
    } catch {}
    return false;
  }

  saveGame(extra = {}) {
    try {
      const data = {
        currentMapId: this.currentMapId,
        sessionActive: this.activeModal !== 'welcome',
        savedAt: Date.now(),
        cameraAngle: extra.cameraAngle,
        cameraZoom: extra.cameraZoom,
        chatLog: this.chatLog.slice(-30),
        player: {
          ...this.player,
          activePrayers: [...this.player.activePrayers],
          path: [],
          targetNpcId: null,
          pendingAction: null,
          skilling: null,
        },
        barrows: this.barrows,
        slayer: this.slayer,
        bossKills: this.bossKills,
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
      return true;
    } catch {
      return false;
    }
  }

  loadGame(silent = false) {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (!data.player || !data.barrows) return null;
      this.player = {
        ...this.player,
        ...data.player,
        skills: { ...Object.fromEntries(SKILL_IDS.map(id => [id, 0])), ...data.player.skills },
        inventory: cleanStacks(data.player.inventory),
        bank: cleanStacks(data.player.bank),
        activePrayers: new Set(data.player.activePrayers || []),
        path: [],
        targetNpcId: null,
        pendingAction: null,
        skilling: null,
      };
      this.barrows = { ...this.barrows, ...data.barrows };
      this.slayer = { task: null, points: 0, completed: 0, ...data.slayer };
      this.bossKills = { ...data.bossKills };
      if (Array.isArray(data.chatLog) && data.chatLog.length > 0) {
        this.chatLog = data.chatLog;
      }
      this.loadMap(data.currentMapId || 'lumbridge', this.player.x, this.player.y);
      this.markSessionActive(true);
      if (!silent) {
        this.addChat('Loaded your saved Old School RuneScape adventure!', 'important');
      }
      return data;
    } catch {
      return null;
    }
  }
}
