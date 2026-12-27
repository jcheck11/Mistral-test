// Low-poly models for trees, rocks, crafting stations, chests and dungeon fittings.
// Models face +x; the renderer turns them to face the default camera.

import { shade } from './mesh.js';
import { ORES } from './data.js';
import { npcFigure, GOLD, WOOD } from './characters.js';

const STONE = '#8b877e';
const IRON = '#565b62';
const IDLE = { walk: null, run: false, act: null };

// Repeatable "random" number from 0 to 1 for a tile
const noise = (x, y, n = 0) => {
  const v = Math.sin(x * 127.1 + y * 311.7 + n * 74.7) * 43758.5453;
  return v - Math.floor(v);
};

function flame(m, x, y, z, size, time, [outer, inner]) {
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1;
    const h = size * (1.5 + Math.sin(time * 9 + i * 2) * 0.35);
    m.limb([x + Math.cos(a) * size * 0.35, y + Math.sin(a) * size * 0.35, z], [x + Math.sin(time * 6 + i) * size * 0.2, y, z + h], size * 0.5, 0.004, outer, { sides: 5, glow: true });
  }
  m.limb([x, y, z + size * 0.1], [x, y, z + size * (0.95 + Math.sin(time * 11) * 0.2)], size * 0.32, 0.004, inner, { sides: 5, glow: true, bias: size });
}
const FIRE = ['#f2701c', '#ffdf5c'];
const GHOSTFIRE = ['#2fbf78', '#c8ffdf'];

function chest(m, { wood, trim, size = 1, open = false }) {
  m.size(size, () => {
    m.box(0, 0, 0.13, 0.36, 0.56, 0.26, wood);
    for (const y of [-0.2, 0.2]) m.box(0, y, 0.13, 0.38, 0.055, 0.275, trim, { bias: 0.01 });
    for (const s of [-1, 1]) m.box(0.17, s * 0.265, 0.13, 0.05, 0.05, 0.28, trim, { bias: 0.02 });
    m.at(-0.18, 0, 0.26, () => m.pitch(open ? 1.25 : 0, () => {
      const arc = (y, r) => Array.from({ length: 7 }, (_, i) => { const a = (Math.PI * i) / 6; return [0.18 - Math.cos(a) * r, y, Math.sin(a) * r * 0.72]; });
      m.rings([arc(-0.28, 0.185), arc(0.28, 0.185)], shade(wood, 0.1));
      for (const y of [-0.2, 0.2]) m.rings([arc(y - 0.028, 0.198), arc(y + 0.028, 0.198)], trim, { bias: 0.015 });
      if (!open) m.box(0.375, 0, -0.01, 0.035, 0.085, 0.1, shade(trim, 0.25), { bias: 0.05 });
    }));
    if (open) m.box(0, 0, 0.255, 0.31, 0.5, 0.02, '#1d140d', { bias: 0.02 });
  });
}

function tree(m, obj, chopped) {
  const oak = obj.treeKind === 'oak';
  const n = (i) => noise(obj.x, obj.y, i);
  const bark = oak ? '#66482c' : '#75522f';
  const r = oak ? 0.17 : 0.115;
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26 + n(1);
    m.limb([Math.cos(a) * r * 2, Math.sin(a) * r * 2, 0], [0, 0, 0.18], 0.035, r * 0.6, shade(bark, -0.1), { sides: 4 });
  }
  if (chopped) {
    m.limb([0, 0, 0], [0, 0, 0.22], r * 1.15, r, bark, { sides: 8 });
    m.loft([[0, 0, 0.215, r * 0.86], [0, 0, 0.228, r * 0.82]], '#cfa46a', { sides: 8, bias: 0.03 });
    m.loft([[0, 0, 0.226, r * 0.45], [0, 0, 0.234, r * 0.42]], '#a97f4b', { sides: 8, bias: 0.05 });
    return;
  }
  const h = (oak ? 0.75 : 0.72) + n(2) * 0.16;
  m.chain([[0, 0, 0], [0.02, 0.02, h * 0.5], [0, 0, h]], [r * 1.15, r * 0.85, r * 0.6], bark, { sides: 7 });
  const leaf = oak ? '#3f6b28' : ['#4d8433', '#578b30', '#467a37'][Math.floor(n(3) * 3)];
  const blob = (x, y, z, s, c) => m.loft([[x, y, z - s * 0.62, s * 0.5], [x, y, z - s * 0.2, s], [x, y, z + s * 0.3, s * 0.84], [x, y, z + s * 0.72, s * 0.3]], [shade(c, -0.14), c, shade(c, 0.1)], { sides: 7, turn: n(4) * 3 + x * 5 });
  if (oak) {
    for (const [x, y] of [[0.26, 0.2], [-0.24, 0.24], [0.04, -0.3]]) m.limb([0, 0, h * 0.7], [x, y, h + 0.12], 0.07, 0.035, bark);
    blob(0.3, 0.2, h + 0.22, 0.34, leaf);
    blob(-0.28, 0.24, h + 0.2, 0.34, shade(leaf, 0.05));
    blob(0.04, -0.32, h + 0.24, 0.35, shade(leaf, -0.05));
    blob(0, 0.02, h + 0.5, 0.38, shade(leaf, 0.08));
  } else {
    blob(0.13, 0.06, h + 0.1, 0.3, leaf);
    blob(-0.14, 0.1, h + 0.16, 0.29, shade(leaf, 0.05));
    blob(0.0, -0.14, h + 0.2, 0.29, shade(leaf, -0.04));
    blob(0.0, 0.02, h + 0.4, 0.26, shade(leaf, 0.1));
  }
}

function arch(m, width, height, depth, color) {
  for (const s of [-1, 1]) {
    m.box(0, s * width / 2, height * 0.46, depth, 0.13, height * 0.92, color, { topScale: 0.95 });
    m.box(0, s * width / 2, 0.04, depth * 1.25, 0.18, 0.08, shade(color, -0.15), { bias: 0.01 });
  }
  m.box(0, 0, height, depth * 1.1, width + 0.24, 0.13, shade(color, 0.08), { bias: 0.02 });
  m.box(depth * 0.55, 0, height + 0.005, 0.03, 0.12, 0.17, shade(color, 0.25), { bias: 0.04 });
}

function ladder(m, height) {
  for (const s of [-1, 1]) m.limb([0.02, s * 0.12, -0.02], [-0.1, s * 0.12, height], 0.022, 0.02, WOOD, { sides: 4 });
  for (let i = 1; i < height / 0.13; i++) {
    const k = (i * 0.13) / height;
    m.limb([0.02 - 0.12 * k, -0.12, i * 0.13], [0.02 - 0.12 * k, 0.12, i * 0.13], 0.016, 0.016, shade(WOOD, 0.2), { sides: 4 });
  }
}

const SCENERY = {
  tree: (m, obj, s) => m.size(1.4, () => tree(m, obj, s.chopped)),
  oak_tree: (m, obj, s) => m.size(1.4, () => tree(m, obj, s.chopped)),

  dead_tree(m, obj) {
    const c = '#574a3f';
    m.size(1.3, () => m.yaw(noise(obj.x, obj.y) * 6, () => {
      m.chain([[0, 0, 0], [0.05, 0.03, 0.35], [-0.04, 0, 0.7], [0.03, 0.02, 1.0]], [0.13, 0.09, 0.065, 0.015], c, { sides: 6 });
      m.chain([[0.03, 0.02, 0.42], [0.26, 0.1, 0.62], [0.3, 0.2, 0.86]], [0.05, 0.03, 0.006], c);
      m.chain([[0.26, 0.1, 0.62], [0.42, 0.05, 0.72]], [0.024, 0.004], c, { sides: 4 });
      m.chain([[-0.03, 0, 0.6], [-0.25, -0.12, 0.76], [-0.27, -0.2, 1.0]], [0.045, 0.026, 0.004], c);
      m.chain([[0, 0, 0.72], [0.05, -0.2, 0.92]], [0.03, 0.004], c, { sides: 4 });
      for (let i = 0; i < 4; i++) m.limb([Math.cos(i * 1.6) * 0.27, Math.sin(i * 1.6) * 0.27, 0], [0, 0, 0.16], 0.02, 0.07, shade(c, -0.12), { sides: 4 });
    }));
  },

  bank: (m) => chest(m, { wood: '#7d5128', trim: GOLD }),

  altar(m, obj, { time }) {
    m.box(0, 0, 0.05, 0.56, 0.84, 0.1, shade(STONE, -0.1));
    m.box(0, 0, 0.25, 0.32, 0.6, 0.3, STONE, { topScale: 0.9 });
    m.box(0, 0, 0.43, 0.46, 0.8, 0.08, '#c9c4b8');
    m.box(0.01, 0, 0.475, 0.48, 0.26, 0.012, '#8c2f3a', { bias: 0.02 });
    m.box(0.235, 0, 0.36, 0.012, 0.26, 0.2, '#8c2f3a', { bias: 0.02 });
    m.box(0.244, 0, 0.36, 0.01, 0.09, 0.09, GOLD, { bias: 0.04 });
    m.limb([-0.08, 0, 0.47], [-0.08, 0, 0.7], 0.02, 0.02, GOLD, { sides: 4 });
    m.box(-0.08, 0, 0.62, 0.03, 0.17, 0.035, GOLD);
    for (const y of [-0.32, 0.32]) {
      m.limb([0, y, 0.47], [0, y, 0.58], 0.026, 0.026, '#efe8d2', { sides: 6 });
      flame(m, 0, y, 0.58, 0.04, time + y, FIRE);
    }
  },

  range(m, obj, { time }) {
    m.box(0, 0, 0.23, 0.44, 0.66, 0.46, '#5e5752');
    m.box(0, 0, 0.48, 0.5, 0.72, 0.06, '#7b746c');
    m.box(-0.14, 0, 0.72, 0.18, 0.2, 0.46, '#6b625b', { topScale: 0.85 });
    m.box(0.223, 0, 0.21, 0.012, 0.36, 0.26, '#1b1210', { bias: 0.02 });
    flame(m, 0.21, -0.08, 0.1, 0.09, time, FIRE);
    flame(m, 0.21, 0.09, 0.1, 0.08, time + 2, FIRE);
    m.loft([[0.08, 0.2, 0.51, 0.07], [0.08, 0.2, 0.6, 0.085]], IRON, { sides: 8 });
    m.loft([[0.08, 0.2, 0.595, 0.07], [0.08, 0.2, 0.605, 0.068]], '#b5712e', { sides: 8, bias: 0.03 });
    m.box(0.08, -0.2, 0.52, 0.13, 0.13, 0.02, '#2c2927', { bias: 0.02 });
  },

  shop(m) {
    for (const [x, y] of [[0.26, -0.42], [0.26, 0.42], [-0.26, -0.42], [-0.26, 0.42]]) m.limb([x, y, 0], [x, y, x > 0 ? 0.92 : 1.08], 0.026, 0.024, WOOD, { sides: 4 });
    m.box(0.1, 0, 0.2, 0.32, 0.86, 0.4, '#8a5f38');
    for (let i = -2; i <= 2; i++) m.box(0.262, i * 0.17, 0.2, 0.01, 0.012, 0.38, shade(WOOD, -0.35), { bias: 0.02 });
    m.box(0.1, 0, 0.42, 0.4, 0.94, 0.045, '#a87a4a');
    m.loft([[0.12, -0.28, 0.445, 0.05], [0.12, -0.28, 0.55, 0.055], [0.12, -0.28, 0.6, 0.02]], '#3fa67c', { sides: 7 });
    m.loft([[0.16, -0.12, 0.445, 0.04], [0.16, -0.12, 0.53, 0.045], [0.16, -0.12, 0.57, 0.018]], '#c23b3b', { sides: 7 });
    for (const [x, y] of [[0.08, 0.1], [0.17, 0.15], [0.12, 0.2]]) m.loft([[x, y, 0.445, 0.03], [x, y, 0.48, 0.045], [x, y, 0.515, 0.02]], '#d8953a', { sides: 6 });
    m.box(0.12, 0.33, 0.47, 0.14, 0.12, 0.06, '#6f7f9c');
    for (let i = 0; i < 7; i++) {
      const y0 = -0.49 + i * 0.14, y1 = y0 + 0.14;
      const c = i % 2 ? '#efe6cc' : '#b83230';
      m.face([[0.42, y0, 0.86], [0.42, y1, 0.86], [-0.34, y1, 1.14], [-0.34, y0, 1.14]], c, { bias: 0.12 });
      m.face([[0.42, y0, 0.86], [0.42, y1, 0.86], [0.42, (y0 + y1) / 2 + 0.05, 0.77], [0.42, (y0 + y1) / 2 - 0.05, 0.77]], shade(c, -0.12), { bias: 0.14 });
    }
  },

  fountain(m, obj, { time }) {
    m.loft([[0, 0, 0, 0.52], [0, 0, 0.2, 0.5]], '#a5a197', { sides: 10 });
    m.loft([[0, 0, 0.17, 0.53], [0, 0, 0.24, 0.53]], '#bdb8ac', { sides: 10, bias: 0.01 });
    m.loft([[0, 0, 0.2, 0.43], [0, 0, 0.243, 0.43]], '#3f93c9', { sides: 10, bias: 0.03 });
    m.loft([[0, 0, 0.2, 0.1], [0, 0, 0.3, 0.06], [0, 0, 0.52, 0.055]], '#b4afa3', { sides: 8, bias: 0.06 });
    m.loft([[0, 0, 0.5, 0.07], [0, 0, 0.58, 0.22]], '#bdb8ac', { sides: 8, bias: 0.08 });
    m.loft([[0, 0, 0.56, 0.18], [0, 0, 0.585, 0.18]], '#59b0e0', { sides: 8, bias: 0.12 });
    m.limb([0, 0, 0.58], [0, 0, 0.76 + Math.sin(time * 7) * 0.025], 0.028, 0.012, '#c9ecff', { sides: 5, bias: 0.14, glow: true });
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3 + 0.3;
      for (let k = 0; k < 2; k++) {
        const t = (time * 1.4 + k * 0.5 + i * 0.17) % 1;
        const r = 0.21 + t * 0.12;
        m.box(Math.cos(a) * r, Math.sin(a) * r, 0.57 - t * t * 0.32, 0.024, 0.024, 0.05, '#c9ecff', { bias: 0.1, glow: true });
      }
    }
  },

  portal(m, obj, { time }) {
    const barrows = obj.dest === 'barrows';
    const colors = barrows ? ['#7b2fd6', '#a45cf2', '#3fd693', '#d6ffe9'] : ['#2560b8', '#4b9df0', '#9fd6ff', '#ffffff'];
    m.loft([[0, 0, 0, 0.42], [0, 0, 0.07, 0.38]], shade(STONE, -0.15), { sides: 9 });
    // Standing ring of stone blocks with a swirl inside
    const ring = 14;
    for (let i = 0; i < ring; i++) {
      const a = (Math.PI * 2 * i) / ring;
      m.at(0, Math.cos(a) * 0.36, 0.52 + Math.sin(a) * 0.45, () => m.roll(a, () => m.box(0, 0, 0, 0.13, 0.1, 0.19, i % 2 ? STONE : shade(STONE, -0.12))));
    }
    for (let k = 0; k < 4; k++) {
      const pts = Array.from({ length: 12 }, (_, i) => {
        const a = (Math.PI * i) / 6 - time * (1 + k * 0.5);
        const r = (1 - k * 0.24) * (0.94 + 0.1 * Math.sin(i * (k + 2) + time * 3));
        return [0, Math.cos(a) * 0.32 * r, 0.52 + Math.sin(a) * 0.41 * r];
      });
      m.face(pts, colors[k], { bias: 0.01 * k - 0.02, glow: true });
    }
  },

  fishing_spot(m, obj, { time }) {
    // A fish leaps out every few seconds
    const t = (time * 0.45 + obj.y * 0.3) % 1;
    if (t > 0.45) return;
    const k = t / 0.45;
    const c = obj.fishType === 'trout' ? '#9c8a6a' : '#e08f86';
    m.at(-0.25 + k * 0.5, 0, Math.sin(k * Math.PI) * 0.42 - 0.03, () => m.pitch(1 - k * 2, () => {
      m.chain([[0.13, 0, 0], [0.04, 0, 0.005], [-0.07, 0, 0]], [0.012, 0.045, 0.02], c, { sides: 6 });
      m.plate([[-0.06, 0], [-0.15, 0.06], [-0.12, 0], [-0.15, -0.06]], 0.012, shade(c, -0.2));
    }));
  },

  mound(m, obj, { killed }) {
    const dirt = '#5b4933';
    m.loft([[0, 0, 0.1, 0.62, 0.62], [0, 0, 0.17, 0.5, 0.5], [0, 0, 0.21, 0.2, 0.2]], [dirt, shade(dirt, 0.08)], { sides: 9 });
    // Headstone stands behind the spot where the player digs
    m.at(-0.52, 0, 0.12, () => {
      m.box(0, 0, 0.03, 0.17, 0.42, 0.08, shade(STONE, -0.25));
      const front = [[-0.16, 0], [0.16, 0], [0.16, 0.34], [0.1, 0.45], [0, 0.49], [-0.1, 0.45], [-0.16, 0.34]];
      m.rings([-0.05, 0.05].map(x => front.map(([y, z]) => [x, y, z])), shade(STONE, -0.12));
      const mark = killed ? '#5cff8a' : '#4a4843';
      m.box(0.055, 0, 0.28, 0.01, 0.035, 0.2, mark, { bias: 0.03, glow: killed });
      m.box(0.055, 0, 0.32, 0.01, 0.13, 0.035, mark, { bias: 0.03, glow: killed });
    });
  },

  sarcophagus(m, obj, { time }) {
    const c = '#7a8078';
    const pulse = 0.5 + Math.sin(time * 2) * 0.5;
    m.box(0, 0, 0.05, 0.62, 0.98, 0.1, shade(c, -0.25));
    m.box(0, 0, 0.24, 0.48, 0.84, 0.3, c);
    m.box(0, 0, 0.42, 0.54, 0.92, 0.08, shade(c, 0.12));
    // Carved figure on the lid
    m.box(0, 0.08, 0.48, 0.2, 0.44, 0.07, shade(c, 0.2), { topScale: 0.75, bias: 0.02 });
    m.loft([[0, -0.25, 0.46, 0.08], [0, -0.25, 0.53, 0.075], [0, -0.25, 0.56, 0.03]], shade(c, 0.26), { sides: 7, bias: 0.03 });
    m.box(0, 0.06, 0.525, 0.03, 0.34, 0.02, '#a9afa6', { bias: 0.05 });
    m.box(0, -0.06, 0.525, 0.13, 0.03, 0.02, '#a9afa6', { bias: 0.05 });
    const rune = shade('#39d98c', -0.45 + pulse * 0.45);
    for (let i = -2; i <= 2; i++) {
      m.box(0.244, i * 0.155, 0.24, 0.01, 0.04, 0.13, rune, { bias: 0.03, glow: true });
      m.box(0.244, i * 0.155 + 0.03, 0.24 + (i % 2 ? 0.04 : -0.03), 0.01, 0.05, 0.025, rune, { bias: 0.03, glow: true });
    }
  },

  stairs_up(m) {
    for (let i = 0; i < 6; i++) m.box(0.3 - i * 0.12, 0, 0.05 + i * 0.05, 0.13, 0.62, 0.1 + i * 0.1, i % 2 ? '#7d776d' : '#878177');
    for (const s of [-1, 1]) m.limb([0.34, s * 0.34, 0.2], [-0.32, s * 0.34, 0.8], 0.04, 0.04, '#69645b', { sides: 4 });
  },

  rope_up(m, obj, { time }) {
    const sway = Math.sin(time * 1.3) * 0.04;
    const pts = Array.from({ length: 8 }, (_, i) => [sway * (1 - i / 7), 0, 0.04 + i * 0.2]);
    m.chain(pts, pts.map(() => 0.024), ['#b8965c', '#a08048'], { sides: 5 });
    for (const i of [1, 3, 5]) m.loft([[pts[i][0], 0, pts[i][2] - 0.03, 0.03], [pts[i][0], 0, pts[i][2], 0.045], [pts[i][0], 0, pts[i][2] + 0.03, 0.03]], '#c7a76c', { sides: 6, bias: 0.02 });
    m.loft([[0, 0, 0, 0.17], [0, 0, 0.035, 0.15]], '#a08048', { sides: 9 });
  },

  brazier(m, obj, { time }) {
    for (let i = 0; i < 3; i++) {
      const a = i * 2.094 + 0.5;
      m.limb([Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0], [Math.cos(a) * 0.06, Math.sin(a) * 0.06, 0.4], 0.022, 0.022, '#3c3f42', { sides: 4 });
    }
    m.loft([[0, 0, 0.34, 0.09], [0, 0, 0.42, 0.18], [0, 0, 0.5, 0.21]], '#4b4f53', { sides: 8 });
    m.loft([[0, 0, 0.49, 0.18], [0, 0, 0.505, 0.18]], '#14301f', { sides: 8, bias: 0.03 });
    flame(m, 0, 0, 0.5, 0.17, time + obj.x, GHOSTFIRE);
  },

  crypt_door: (m) => arch(m, 0.8, 0.98, 0.2, '#6d746d'),

  barrows_chest(m, obj, { looted }) {
    m.box(0, 0, 0.04, 0.74, 1.0, 0.08, '#5d615c');
    m.at(0, 0, 0.08, () => chest(m, { wood: looted ? '#4f4238' : '#6a4527', trim: looted ? '#8a8676' : '#ecc04a', size: 1.3, open: looted }));
    if (!looted) {
      for (const s of [-1, 1]) m.box(0.245, s * 0.12, 0.27, 0.02, 0.07, 0.07, '#3fe08f', { bias: 0.06, glow: true });
    }
  },

  rock(m, obj, { mined }) {
    const c = '#7b7267';
    const n = (i) => noise(obj.x, obj.y, i);
    m.yaw(n(0) * 6, () => {
      const lump = (x, y, r, h, col) => m.loft([[x, y, 0, r * 1.1, r], [x, y, h * 0.55, r * 0.9, r * 0.85], [x + 0.02, y, h, r * 0.4, r * 0.35]], [col, shade(col, 0.08)], { sides: 6, turn: x * 9 + n(1) });
      lump(0.02, 0, 0.3, 0.42 + n(2) * 0.1, c);
      lump(-0.2, 0.2, 0.2, 0.26, shade(c, -0.08));
      lump(0.2, -0.2, 0.19, 0.22, shade(c, 0.06));
      if (mined) return;
      const ore = ORES[obj.ore].color;
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4 + n(3), z = 0.07 + (i % 4) * 0.105;
        const r = 0.3 - z * 0.32;
        const x = 0.02 + Math.cos(a) * r, y = Math.sin(a) * r;
        m.limb([x * 0.8, y * 0.8, z], [x * 1.13, y * 1.13, z + 0.03], 0.07, 0.028, shade(ore, 0.12), { sides: 5, bias: 0.05 });
      }
    });
  },

  furnace(m, obj, { time }) {
    const brick = '#8a5f4c';
    m.loft([[0, 0, 0, 0.42, 0.44], [0, 0, 0.5, 0.38, 0.4], [0, 0, 0.72, 0.24, 0.24]], [brick, shade(brick, 0.06)], { sides: 8 });
    for (const z of [0.16, 0.34]) m.loft([[0, 0, z, 0.424 - z * 0.08, 0.444 - z * 0.08], [0, 0, z + 0.02, 0.42 - z * 0.08, 0.44 - z * 0.08]], shade(brick, -0.25), { sides: 8, bias: 0.01 });
    m.loft([[-0.03, 0, 0.68, 0.17], [-0.03, 0, 1.08, 0.13]], shade(brick, -0.12), { sides: 7 });
    m.loft([[-0.03, 0, 1.06, 0.16], [-0.03, 0, 1.13, 0.16]], '#6b6660', { sides: 7, bias: 0.02 });
    m.box(0.37, 0, 0.21, 0.08, 0.38, 0.38, '#5c5650', { bias: 0.02 });
    m.box(0.415, 0, 0.19, 0.01, 0.27, 0.27, '#2a0e06', { bias: 0.05 });
    m.box(0.42, 0, 0.1, 0.01, 0.25, 0.08, '#ff9a2c', { bias: 0.07, glow: true });
    m.at(0.05, 0, 0, () => {
      flame(m, 0.38, -0.05, 0.09, 0.1, time, FIRE);
      flame(m, 0.38, 0.07, 0.09, 0.09, time + 1, FIRE);
    });
  },

  anvil(m) {
    m.loft([[0, 0, 0, 0.2], [0, 0, 0.24, 0.18]], '#7a5632', { sides: 8 });
    m.loft([[0, 0, 0.23, 0.165], [0, 0, 0.245, 0.16]], '#b98d56', { sides: 8, bias: 0.01 });
    m.yaw(Math.PI / 2, () => {
      m.box(0, 0, 0.27, 0.26, 0.16, 0.06, IRON);
      m.box(0, 0, 0.34, 0.14, 0.1, 0.1, shade(IRON, -0.1));
      m.box(-0.02, 0, 0.43, 0.38, 0.17, 0.11, shade(IRON, 0.16), { bias: 0.02 });
      m.limb([0.16, 0, 0.44], [0.37, 0, 0.465], 0.075, 0.008, shade(IRON, 0.12), { sides: 6 });
      m.box(-0.06, 0, 0.495, 0.16, 0.06, 0.025, '#ff8b33', { bias: 0.05, glow: true });
    });
  },

  ladder(m, obj) {
    const up = obj.action !== 'Climb-down';
    m.box(0, 0, 0.02, 0.62, 0.62, 0.04, up ? '#4d4743' : '#8d8579');
    if (!up) {
      m.box(0, 0, 0.042, 0.46, 0.46, 0.006, '#14100d', { bias: 0.02 });
      m.at(-0.27, 0, 0.04, () => m.pitch(1.9, () => {
        m.box(0.24, 0, 0, 0.48, 0.5, 0.045, WOOD);
        for (const x of [0.08, 0.4]) m.box(x, 0, 0.028, 0.05, 0.5, 0.012, IRON, { bias: 0.02 });
      }));
    }
    ladder(m, up ? 1.15 : 0.55);
  },

  lair_gate(m, obj, { time }) {
    m.box(-0.12, 0, 0.5, 0.04, 0.8, 1.0, shade('#ff6a1f', -0.45 + Math.sin(time * 3) * 0.1), { glow: true });
    m.size(1.12, () => arch(m, 0.84, 1.0, 0.24, '#6b5a52'));
    for (let i = -3; i <= 3; i++) {
      m.limb([0.03, i * 0.115, 0], [0.03, i * 0.115, 1.0], 0.022, 0.022, '#3b3f45', { sides: 4, bias: 0.02 });
    }
    for (const z of [0.25, 0.72]) m.box(0.03, 0, z, 0.04, 0.82, 0.045, '#4a4f56', { bias: 0.03 });
    // Dragon skull over the lintel
    m.at(0.16, 0, 1.18, () => {
      m.limb([-0.08, 0, 0.03], [0.17, 0, -0.03], 0.1, 0.05, '#d8cdb0', { sides: 6, bias: 0.05 });
      for (const s of [-1, 1]) {
        m.chain([[-0.05, s * 0.07, 0.08], [-0.12, s * 0.2, 0.17], [-0.06, s * 0.28, 0.32]], [0.035, 0.026, 0.004], '#c9bd9c', { sides: 5, bias: 0.05 });
        m.box(0.06, s * 0.062, 0.06, 0.05, 0.035, 0.04, '#ff7a2a', { bias: 0.1, glow: true });
      }
    });
  },

  slayer_master: (m, obj, { time }) => npcFigure(m, 'slayer_master', { ...IDLE, time }),
  guide: (m, obj, { time }) => npcFigure(m, 'guide', { ...IDLE, time }),
};

const ANIMATED = new Set(['altar', 'range', 'fountain', 'portal', 'fishing_spot', 'sarcophagus', 'rope_up', 'brazier', 'furnace', 'lair_gate', 'slayer_master', 'guide']);

export const isAnimated = (type) => ANIMATED.has(type);

export function buildScenery(m, obj, state) {
  SCENERY[obj.type](m, obj, state);
}

// Post and rail fence. `links` says which of the +x, -x, +y, -y neighbours are also fence.
export function buildFence(m, links) {
  m.box(0, 0, 0.21, 0.1, 0.1, 0.42, WOOD);
  m.box(0, 0, 0.43, 0.13, 0.13, 0.04, shade(WOOD, 0.2), { topScale: 0.6 });
  [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy], i) => {
    if (!links[i]) return;
    for (const z of [0.16, 0.32]) m.limb([dx * 0.04, dy * 0.04, z], [dx * 0.5, dy * 0.5, z], 0.03, 0.03, '#94683d', { sides: 4 });
  });
}
