// Regression tests for bugs found in the original engine. Run with `npm test`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { GameEngine } from '../src/engine.js';
import { findPath } from '../src/world.js';
import { sfx } from '../src/audio.js';

sfx.enabled = false;

function newGame(preset = 'adventurer') {
  const e = new GameEngine();
  e.initNewGame(preset, false);
  return e;
}

function withRandom(value, fn) {
  const original = Math.random;
  Math.random = () => value;
  try { return fn(); } finally { Math.random = original; }
}

function fillInventory(e, total = 28) {
  while (e.player.inventory.length < total) e.player.inventory.push({ id: 'logs', count: 1 });
}

const slotOf = (e, id) => e.player.inventory.findIndex(s => s.id === id);

test('depositing a whole stack keeps its count', () => {
  const e = newGame();
  const before = e.player.bank.find(b => b.id === 'coins').count;
  e.depositFromInventory(slotOf(e, 'coins'), 'all');
  assert.equal(e.player.bank.find(b => b.id === 'coins').count, before + 150000);
  assert.equal(slotOf(e, 'coins'), -1);
});

test('dying to one projectile while others are in flight does not crash the frame', () => {
  const e = newGame();
  const wizard = e.npcs.find(n => n.monsterId === 'dark_wizard');
  e.player.hp = 1;
  const shot = (progress, onImpact) => ({ fromX: 0, fromY: 0, toX: 0, toY: 0, color: '#fff', progress, onImpact });
  e.projectiles.push(shot(0, () => {}), shot(0, () => {}), shot(0.99, () => e.applyDamageToPlayer(5, wizard)));
  assert.doesNotThrow(() => e.updateFrame(e.lastTickTime + 16, 0.016));
  assert.equal(e.player.hp, e.getBaseLevel('hitpoints'));
});

test('a long path cut short still starts next to the walker', () => {
  const e = newGame();
  const path = findPath(e.map, 6, 30, 31, 6, 24);
  assert.ok(path.length > 0 && path.length <= 24);
  assert.ok(Math.abs(path[0].x - 6) <= 1 && Math.abs(path[0].y - 30) <= 1);
});

test('equipping a shield over a two-handed weapon with a full bag never deletes the weapon', () => {
  const e = newGame();
  e.player.equipment.shield = null;
  e.player.equipment.weapon = 'dharoks_greataxe';
  e.player.inventory = [{ id: 'rune_kiteshield', count: 1 }];
  fillInventory(e);
  e.equipItem(0);
  assert.ok(e.player.equipment.weapon === 'dharoks_greataxe' || e.countItem('dharoks_greataxe') === 1);
  assert.ok(e.player.inventory.length <= 28);
});

test('buying a stackable item with a full bag does not take the coins', () => {
  const e = newGame();
  e.player.inventory = [{ id: 'coins', count: 5000 }];
  fillInventory(e);
  e.buyFromShop('mind_rune', 5, 50);
  assert.equal(e.countItem('coins'), 5000);
});

test('selling part of a stack with a full bag still pays out', () => {
  const e = newGame();
  e.player.bank = [];
  e.player.inventory = [{ id: 'death_rune', count: 100 }];
  fillInventory(e);
  e.sellToShop(0);
  const banked = e.player.bank.find(b => b.id === 'coins')?.count || 0;
  assert.equal(e.countItem('coins') + banked, 1260);
});

test('only one karambwan can be combo-eaten per tick', () => {
  const e = newGame();
  e.player.hp = 1;
  for (let i = 0; i < 3; i++) e.useInventoryItem(slotOf(e, 'karambwan'));
  assert.equal(e.countItem('karambwan'), 2);

  const combo = newGame();
  combo.player.hp = 1;
  combo.useInventoryItem(slotOf(combo, 'shark'));
  combo.useInventoryItem(slotOf(combo, 'karambwan'));
  combo.useInventoryItem(slotOf(combo, 'karambwan'));
  assert.equal(combo.player.hp, 39);
  assert.equal(combo.countItem('karambwan'), 2);
});

test('a bow cannot fire without arrows', () => {
  const e = newGame();
  Object.assign(e.player.equipment, { weapon: 'magic_shortbow', shield: null, ammo: null, ammoCount: 0 });
  e.player.autocastSpell = null;
  e.computePlayerAttack(e.npcs[0]);
  assert.equal(e.projectiles.length, 0);
});

test('overkill damage does not award extra XP', () => {
  const e = newGame();
  Object.assign(e.player.equipment, { weapon: 'abyssal_whip' });
  e.player.autocastSpell = null;
  const goblin = e.npcs.find(n => n.monsterId === 'goblin');
  goblin.hp = 1;
  const before = e.player.skills.strength;
  let calls = 0;
  const original = Math.random;
  Math.random = () => (calls++ === 0 ? 0 : 0.99); // hit, then roll close to max damage
  try { e.computePlayerAttack(goblin); } finally { Math.random = original; }
  assert.equal(goblin.alive, false);
  assert.equal(e.player.skills.strength - before, 4);
});

test('trout needs Cooking level 15', () => {
  const e = newGame('fresh');
  e.player.inventory = [{ id: 'raw_trout', count: 1 }];
  e.startCooking();
  for (let i = 0; i < 5; i++) e.processSkillingTick();
  assert.equal(e.countItem('trout'), 0);
});

test('chopping needs an axe', () => {
  const e = newGame('fresh');
  e.player.inventory = [];
  e.startWoodcutting(e.map.objects.find(o => o.type === 'tree'));
  assert.equal(e.player.skilling, null);
});

test('catacomb doors clicked from the far side lead through, not back', () => {
  const e = newGame();
  for (const [doorId, from, to] of [
    ['door_h_8_4', { x: 11, y: 4 }, { x: 7, y: 4 }],
    ['door_h_8_4', { x: 5, y: 4 }, { x: 10, y: 4 }],
    ['door_v_4_8', { x: 4, y: 11 }, { x: 4, y: 7 }],
    ['door_v_4_8', { x: 4, y: 5 }, { x: 4, y: 10 }],
  ]) {
    e.loadMap('catacombs', from.x, from.y);
    e.npcs = [];
    withRandom(0.99, () => {
      e.interactObject(doorId);
      for (let i = 0; i < 12; i++) e.stepTick();
    });
    assert.deepEqual({ x: e.player.x, y: e.player.y }, to, `${doorId} from ${from.x},${from.y}`);
  }
});

test('monsters from the old map stop attacking once the player has died', () => {
  const e = newGame();
  e.loadMap('lumbridge', 9, 14);
  e.player.hp = 1;
  e.player.autoRetaliate = false;
  const attackers = e.npcs.filter(n => n.monsterId === 'cow').slice(0, 3);
  attackers.forEach((n, i) => {
    Object.assign(n, { x: 8 + i, y: 13, homeX: 8 + i, homeY: 13, targetPlayer: true, attackCooldown: 0 });
    n.def = { ...n.def, att: 500, maxHit: 9 };
  });
  let attack = 0;
  const original = e.computeNpcAttack.bind(e);
  e.computeNpcAttack = (n) => { attack++; e.applyDamageToPlayer(9, n); };
  e.stepTick();
  e.computeNpcAttack = original;
  assert.equal(attack, 1);
});

test('monsters give up a chase and walk home', () => {
  const e = newGame();
  const cow = e.npcs.find(n => n.monsterId === 'cow');
  e.npcs = [cow];
  e.player.autoRetaliate = false;
  cow.targetPlayer = true;
  for (let i = 0; i < 120; i++) e.stepTick();
  assert.equal(cow.targetPlayer, false);
  assert.ok(Math.hypot(cow.x - cow.homeX, cow.y - cow.homeY) <= 4);
});

test('the game is paused behind the title screen', () => {
  const e = newGame();
  e.activeModal = 'welcome';
  const before = e.tickCount;
  e.updateFrame(e.lastTickTime + 700, 0.1);
  assert.equal(e.tickCount, before);
});

test('teleports give no free Magic XP', () => {
  const e = newGame('fresh');
  e.castSpell('barrows_teleport');
  assert.equal(e.player.skills.magic, 0);
});

test('saves damaged by the old deposit bug load with usable counts', () => {
  const store = new Map();
  globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  try {
    const e = newGame();
    e.player.bank.find(b => b.id === 'coins').count = NaN;
    delete e.player.skills.cooking;
    e.saveGame();
    const f = newGame();
    assert.ok(f.loadGame(true));
    assert.ok(f.player.bank.every(b => Number.isFinite(b.count) && b.count > 0));
    assert.equal(f.getBaseLevel('cooking'), 1);
  } finally {
    delete globalThis.localStorage;
  }
});
