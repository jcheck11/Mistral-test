// Tests for Mining, Smithing, Slayer, Lumbridge Dungeon and the King Black Dragon.
import test from 'node:test';
import assert from 'node:assert/strict';
import { GameEngine } from '../src/engine.js';
import { findPath, isTileBlocked, getAdjacentWalkable } from '../src/world.js';
import { ITEMS, MONSTERS, SHOP_STOCK, SMELTING, SMITHING, SLAYER_TASKS, SLAYER_REWARDS, xpForLevel } from '../src/data.js';
import { sfx } from '../src/audio.js';

sfx.enabled = false;

function newGame(preset = 'adventurer') {
  const e = new GameEngine();
  e.initNewGame(preset, false);
  return e;
}

const tick = (e, n) => { for (let i = 0; i < n; i++) e.stepTick(); };
const give = (e, items) => { e.player.inventory = items.flatMap(([id, n]) => Array.from({ length: n }, () => ({ id, count: 1 }))); };

test('every item referenced by drops, shops, recipes and rewards exists', () => {
  const ids = [
    ...Object.values(MONSTERS).flatMap(m => (m.drops || []).map(d => d.item)),
    ...SHOP_STOCK.map(s => s.item),
    ...[...SMELTING, ...SMITHING].flatMap(r => [r.item, ...Object.keys(r.materials)]),
    ...SLAYER_REWARDS.filter(r => r.item).map(r => r.item),
  ];
  assert.deepEqual(ids.filter(id => !ITEMS[id]), []);
});

test('every object and monster on every map can be reached from the entrance', () => {
  const e = newGame();
  for (const map of Object.values(e.maps)) {
    const { x: sx, y: sy } = map.spawnPoint;
    assert.ok(!isTileBlocked(map, sx, sy), `${map.id} spawn point`);
    for (const sp of map.spawns) {
      assert.ok(findPath(map, sx, sy, sp.x, sp.y, 500).length > 0, `${map.id} ${sp.monsterId} ${sp.x},${sp.y}`);
    }
    for (const o of map.objects) {
      const dest = isTileBlocked(map, o.x, o.y) ? getAdjacentWalkable(map, o.x, o.y, sx, sy) : o;
      const reachable = dest && ((dest.x === sx && dest.y === sy) || findPath(map, sx, sy, dest.x, dest.y, 500).length > 0);
      assert.ok(reachable, `${map.id} ${o.id}`);
      if (o.destX !== undefined) assert.ok(!isTileBlocked(e.maps[o.dest], o.destX, o.destY), `${o.id} exit`);
    }
  }
});

test('a fresh character can mine, smelt and smith a bronze scimitar', () => {
  const e = newGame('fresh');
  e.player.skills.smithing = xpForLevel(5);
  const mine = (oreId) => {
    for (let i = 0; i < 400 && e.countItem(oreId) < 2; i++) {
      if (!e.player.skilling) {
        const rock = e.map.objects.find(o => o.ore === oreId && o.respawnTick <= e.tickCount);
        if (rock) e.startMining(rock);
      }
      e.stepTick();
    }
    assert.equal(e.countItem(oreId), 2);
  };
  mine('copper_ore');
  mine('tin_ore');
  e.startCrafting('smelting', 'bronze_bar');
  tick(e, 12);
  assert.equal(e.countItem('bronze_bar'), 2);
  assert.equal(e.countItem('tin_ore'), 0);
  e.startCrafting('smithing', 'bronze_scimitar');
  tick(e, 6);
  assert.equal(e.countItem('bronze_scimitar'), 1);
  assert.equal(e.countItem('bronze_bar'), 0);
});

test('mining and smithing respect tools and levels', () => {
  const e = newGame('fresh');
  const copper = e.map.objects.find(o => o.ore === 'copper_ore');
  give(e, []);
  e.startMining(copper);
  assert.equal(e.player.skilling, null);
  give(e, [['bronze_pickaxe', 1]]);
  e.startMining(e.map.objects.find(o => o.ore === 'iron_ore'));
  assert.equal(e.player.skilling, null);
  give(e, [['bronze_bar', 5]]);
  e.startCrafting('smithing', 'bronze_scimitar');
  assert.equal(e.player.skilling, null);
});

test('slayer tasks always suit the player, count kills and pay points', () => {
  for (const preset of ['fresh', 'adventurer']) {
    const e = newGame(preset);
    for (let i = 0; i < 60; i++) {
      e.slayer.task = null;
      e.assignSlayerTask();
      const def = MONSTERS[e.slayer.task.monster];
      assert.ok(e.getBaseLevel('slayer') >= (def.slayerLevel || 1));
      assert.ok(e.getCombatLevel() >= SLAYER_TASKS.find(t => t.monster === def.id).minCombat);
    }
  }
  const e = newGame();
  e.slayer.task = { monster: 'goblin', total: 1, remaining: 1 };
  const xp = e.player.skills.slayer;
  e.handleNpcDeath(e.npcs.find(n => n.monsterId === 'cow'));
  assert.equal(e.slayer.task.remaining, 1);
  e.handleNpcDeath(e.npcs.find(n => n.monsterId === 'goblin'));
  assert.equal(e.slayer.task, null);
  assert.equal(e.slayer.points, 12);
  assert.equal(e.player.skills.slayer - xp, MONSTERS.goblin.maxHp);
});

test('slayer rewards cost points and cancelling needs a task', () => {
  const e = newGame();
  e.slayer.points = 65;
  e.buySlayerReward('skip');
  assert.equal(e.slayer.points, 65);
  e.buySlayerReward('helm');
  assert.equal(e.slayer.points, 5);
  assert.equal(e.countItem('slayer_helm'), 1);
  e.buySlayerReward('prayer');
  assert.equal(e.slayer.points, 5);
});

test('slayer monsters cannot be fought below their level', () => {
  const e = newGame('fresh');
  e.loadMap('dungeon');
  e.attackNpc(e.npcs.find(n => n.monsterId === 'cave_crawler').uid);
  assert.equal(e.player.targetNpcId, null);
});

test('an anti-dragon shield caps dragon breath, and dungeons outside Barrows do not drain prayer', () => {
  const e = newGame();
  e.loadMap('kbd_lair');
  const kbd = e.npcs[0];
  const worstHit = () => {
    let worst = 0;
    const original = e.applyDamageToPlayer;
    e.applyDamageToPlayer = (dmg) => { worst = Math.max(worst, dmg); };
    for (let i = 0; i < 400; i++) {
      e.breatheDragonfire(kbd);
      e.projectiles.pop().onImpact();
    }
    e.applyDamageToPlayer = original;
    return worst;
  };
  assert.ok(worstHit() > 30);
  e.player.equipment.shield = 'anti_dragon_shield';
  assert.ok(worstHit() <= 10);

  e.loadMap('dungeon');
  e.npcs = [];
  e.player.prayer = 60;
  tick(e, 60);
  assert.equal(e.player.prayer, 60);
});

test('slayer progress and boss kills survive a save and load', () => {
  const store = new Map();
  globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  try {
    const e = newGame();
    e.assignSlayerTask();
    e.slayer.points = 33;
    e.bossKills.king_black_dragon = 2;
    e.saveGame();
    const f = newGame();
    f.loadGame(true);
    assert.deepEqual(f.slayer, e.slayer);
    assert.equal(f.bossKills.king_black_dragon, 2);
  } finally {
    delete globalThis.localStorage;
  }
});
