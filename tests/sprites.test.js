// Every monster, scenery object and item needs a model; a missing one would break the renderer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS, MONSTERS } from '../src/data.js';
import { createWorldMaps } from '../src/world.js';
import { Mesh } from '../src/mesh.js';
import { buildNpc, humanoid, playerLook } from '../src/characters.js';
import { buildScenery } from '../src/scenery.js';
import { buildItem } from '../src/icons.js';

const ACTS = [null, 'slash', 'magic', 'ranged', 'dig'];
const state = (type, walk = null) => ({ walk, run: false, time: 1.3, act: type && { type, p: 0.5 } });

function assertModel(mesh, name) {
  assert.ok(mesh.faces.length > 0, `${name} has no model`);
  assert.ok(mesh.faces.every(f => f.p.flat().every(Number.isFinite)), `${name} has a broken corner`);
}

test('every monster has a model in every pose', () => {
  for (const id of Object.keys(MONSTERS)) {
    for (const act of ACTS) {
      for (const walk of [null, 1]) {
        const mesh = new Mesh();
        buildNpc(mesh, id, state(act, walk));
        assertModel(mesh, `${id} (${act})`);
      }
    }
  }
});

test('the player can wear and swing every piece of gear', () => {
  for (const item of Object.values(ITEMS).filter(it => it.slot)) {
    for (const act of ACTS) {
      const mesh = new Mesh();
      humanoid(mesh, playerLook({ [item.slot]: item.id }), state(act, 2));
      assertModel(mesh, `${item.id} (${act})`);
    }
  }
});

test('every item has an icon model', () => {
  for (const item of Object.values(ITEMS)) assertModel(buildItem(item).mesh, item.id);
});

test('every object on every map has a model', () => {
  for (const map of Object.values(createWorldMaps())) {
    for (const obj of map.objects) {
      if (obj.type === 'fishing_spot') continue; // the fish is out of sight between leaps
      for (const spent of [false, true]) {
        const mesh = new Mesh();
        buildScenery(mesh, obj, { time: 1, chopped: spent, mined: spent, killed: spent, looted: spent });
        assertModel(mesh, `${map.id} ${obj.id}`);
      }
    }
  }
});
