// Item icons rendered from the same low-poly models the characters wear, with a dark outline.
// Each one is drawn once and cached.

import { Mesh, drawMesh, shade } from './mesh.js';
import { ITEMS } from './data.js';
import { buildGear, buildTool, GOLD, WOOD } from './characters.js';


function fish(m, c, { belly = '#e9e2d0', fat = 1, fin = false } = {}) {
  m.chain([[0.34, 0, 0], [0.2, 0, 0.01], [0, 0, 0.01], [-0.2, 0, 0]], [0.03, 0.095 * fat, 0.12 * fat, 0.035], [c, shade(c, 0.06)], { sides: 8 });
  m.chain([[0.28, 0.02, -0.05 * fat], [0, 0.03, -0.07 * fat], [-0.16, 0.01, -0.02]], [0.02, 0.08 * fat, 0.02], belly, { sides: 6 });
  m.plate([[-0.17, 0.0], [-0.36, 0.14], [-0.3, 0], [-0.36, -0.13]], 0.02, shade(c, -0.15));
  m.plate(fin ? [[0.1, 0.09], [-0.06, 0.29], [-0.08, 0.1]] : [[0.1, 0.09], [-0.02, 0.18], [-0.12, 0.09]], 0.02, shade(c, -0.15));
  m.box(0.24, 0.075 * fat, 0.03, 0.03, 0.02, 0.03, '#111111', { bias: 0.08 });
}

function boneModel(m, c) {
  m.limb([-0.26, 0, 0], [0.26, 0, 0], 0.045, 0.045, c, { sides: 6 });
  for (const x of [-0.29, 0.29]) for (const z of [-0.05, 0.05]) m.loft([[x, 0, z - 0.06, 0.03], [x, 0, z, 0.075], [x, 0, z + 0.06, 0.03]], shade(c, 0.1), { sides: 7 });
}

// kind -> [builder, view angle, pitch]
const ICON_MODELS = {
  coins: [(m, it) => {
    for (const [x, y, n] of [[-0.16, 0.02, 3], [0.14, -0.1, 5], [0.1, 0.2, 2]]) {
      for (let i = 0; i < n; i++) m.loft([[x + (i % 2) * 0.012, y, i * 0.05, 0.13], [x + (i % 2) * 0.012, y, i * 0.05 + 0.044, 0.13]], i % 2 ? it.color : shade(it.color, -0.12), { sides: 10 });
    }
  }, 0.4, 0.6],
  rune: [(m, it) => {
    m.loft([[0, 0, -0.07, 0.25, 0.3], [0, 0, 0, 0.29, 0.34], [0, 0, 0.07, 0.23, 0.28]], '#a39d92', { sides: 8 });
    m.loft([[0, 0, 0.07, 0.16, 0.19], [0, 0, 0.085, 0.15, 0.18]], it.runeColor === '#ffffff' ? '#e8eef2' : it.runeColor, { sides: 8, bias: 0.05 });
    m.box(0, 0, 0.1, 0.2, 0.05, 0.02, shade(it.color, 0.35), { bias: 0.09, glow: true });
    m.box(0.02, 0, 0.1, 0.05, 0.2, 0.02, shade(it.color, 0.35), { bias: 0.09, glow: true });
  }, 0.6, 1.1],
  arrow: [(m, it) => {
    [-0.09, 0, 0.09].forEach((y, i) => m.at(i * 0.03, 0, y, () => m.pitch(0.75 + (i - 1) * 0.08, () => {
      m.limb([-0.34, 0, 0], [0.28, 0, 0], 0.014, 0.014, '#a87d4c', { sides: 4 });
      m.plate([[0.26, 0.05], [0.4, 0], [0.26, -0.05]], 0.03, it.color, { rim: shade(it.color, 0.35) });
      m.plate([[-0.34, 0.05], [-0.2, 0.05], [-0.17, 0], [-0.2, -0.05], [-0.34, -0.05], [-0.3, 0]], 0.012, '#e8e4da');
    })));
  }, 0, 0.3],
  bolts: [(m, it) => {
    m.box(0, 0, -0.04, 0.44, 0.2, 0.1, WOOD);
    for (let i = 0; i < 5; i++) m.at(-0.17 + i * 0.085, 0, 0.02, () => {
      m.limb([0, 0, 0], [0, 0, 0.24], 0.016, 0.016, it.color, { sides: 4 });
      m.limb([0, 0, 0.23], [0, 0, 0.34], 0.032, 0.003, '#c3c8cc', { sides: 4 });
    });
  }, 0.4, 0.45],
  potion: [(m, it) => {
    const fill = -0.2 + 0.24 * (it.doses / 4);
    const r = (z) => (z < -0.08 ? 0.14 + (z + 0.24) * 0.38 : 0.2 - Math.max(0, z + 0.02) * 0.55);
    m.loft([[0, 0, -0.24, 0.13], [0, 0, -0.12, r(-0.12)], [0, 0, fill, r(fill)]], it.color, { sides: 9 });
    m.loft([[0, 0, fill - 0.004, r(fill)], [0, 0, fill + 0.004, r(fill) * 0.98]], shade(it.color, 0.4), { sides: 9, bias: 0.02 });
    if (fill < 0.02) m.loft([[0, 0, fill, r(fill)], [0, 0, 0.04, 0.17]], '#c9d6dc', { sides: 9 });
    m.loft([[0, 0, 0.03, 0.17], [0, 0, 0.1, 0.075], [0, 0, 0.22, 0.07]], '#d9e4e8', { sides: 9 });
    m.loft([[0, 0, 0.18, 0.085], [0, 0, 0.22, 0.085]], '#eef4f6', { sides: 9, bias: 0.02 });
    m.loft([[0, 0, 0.22, 0.06], [0, 0, 0.31, 0.055]], '#a9794a', { sides: 7 });
  }, 0.3, 0.3],
  fish: [(m, it) => {
    if (it.id.endsWith('shrimps')) {
      for (const [x, z] of [[-0.1, -0.12], [0.08, 0.1]]) m.at(x, 0, z, () => {
        m.chain([[0.2, 0, 0.04], [0.1, 0, 0.12], [-0.04, 0, 0.12], [-0.14, 0, 0.03], [-0.13, 0, -0.08]], [0.04, 0.07, 0.066, 0.05, 0.02], [it.color, shade(it.color, 0.2)], { sides: 6 });
        for (const k of [0.05, 0.1]) m.limb([0.2, 0, 0.05], [0.34, 0, k + 0.06], 0.008, 0.003, shade(it.color, -0.2), { sides: 3 });
        m.box(0.18, 0.045, 0.07, 0.025, 0.02, 0.025, '#111111', { bias: 0.08 });
      });
    } else fish(m, it.color, { fat: it.id === 'monkfish' ? 1.35 : 1 });
  }, 0, 0.3],
  shark: [(m, it) => fish(m, it.color, { belly: '#e6e9ea', fat: 1.1, fin: true }), 0, 0.3],
  lobster: [(m, it) => {
    const c = it.color;
    m.chain([[0.16, 0, 0.06], [0, 0, 0.08], [-0.16, 0, 0.06], [-0.3, 0, 0.03]], [0.08, 0.11, 0.085, 0.05], [c, shade(c, 0.12)], { sides: 7 });
    m.at(-0.32, 0, 0.03, () => m.box(-0.05, 0, 0, 0.12, 0.22, 0.03, shade(c, -0.1)));
    for (const s of [-1, 1]) {
      m.chain([[0.12, s * 0.07, 0.05], [0.24, s * 0.2, 0.05], [0.3, s * 0.18, 0.05]], [0.03, 0.03, 0.03], c, { sides: 5 });
      m.chain([[0.29, s * 0.18, 0.05], [0.38, s * 0.2, 0.06], [0.48, s * 0.12, 0.06]], [0.035, 0.075, 0.01], shade(c, 0.1), { sides: 6 });
      for (let i = 0; i < 3; i++) m.chain([[0.05 - i * 0.09, s * 0.08, 0.05], [0.03 - i * 0.1, s * 0.22, 0.04], [0.0 - i * 0.1, s * 0.27, 0]], [0.016, 0.014, 0.004], shade(c, -0.15), { sides: 4 });
      m.limb([0.2, s * 0.03, 0.1], [0.42, s * 0.05, 0.2], 0.008, 0.002, shade(c, -0.2), { sides: 3 });
    }
  }, -0.75, 1.0],
  karambwan: [(m, it) => {
    const c = it.color;
    m.loft([[0, 0, -0.02, 0.12], [0, 0, 0.1, 0.19], [0, 0, 0.24, 0.17], [0, 0, 0.33, 0.06]], c, { sides: 8 });
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      const at = (r, z) => [Math.cos(a) * r, Math.sin(a) * r, z];
      m.chain([at(0.08, 0.02), at(0.24, -0.04), at(0.34, 0.03), at(0.38, 0.12)], [0.045, 0.036, 0.022, 0.006], shade(c, i % 2 ? 0.15 : 0), { sides: 5 });
    }
    for (const y of [-0.06, 0.06]) m.box(0.17, y, 0.2, 0.03, 0.04, 0.05, '#f2f0c8', { bias: 0.05 });
  }, 1.4, 0.5],
  bones: [(m, it) => {
    const big = it.id !== 'bones';
    m.at(0, 0.04, 0, () => m.pitch(0.6, () => boneModel(m, it.color)));
    m.at(0, -0.04, 0, () => m.pitch(-0.5, () => boneModel(m, shade(it.color, -0.12))));
    if (big) m.at(0.02, 0.12, -0.02, () => m.pitch(0.05, () => boneModel(m, shade(it.color, 0.08))));
  }, 0, 0.3],
  logs: [(m, it) => {
    for (const [y, z] of [[-0.12, 0], [0.12, 0], [0, 0.2]]) {
      m.limb([-0.34, y, z], [0.34, y, z], 0.115, 0.115, it.color, { sides: 8 });
      m.limb([0.335, y, z], [0.35, y, z], 0.09, 0.088, '#d3ab72', { sides: 8, bias: 0.04 });
      m.limb([0.345, y, z], [0.356, y, z], 0.045, 0.043, '#b0854f', { sides: 8, bias: 0.07 });
    }
  }, 0.75, 0.5],
  hide: [(m, it) => {
    m.at(0, 0, 0, () => {
      m.with([1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0], () => m.plate([[-0.3, 0.26], [-0.16, 0.18], [0, 0.32], [0.16, 0.18], [0.3, 0.26], [0.22, 0.04], [0.3, -0.24], [0.14, -0.17], [0, -0.26], [-0.14, -0.17], [-0.3, -0.24], [-0.22, 0.04]], 0.04, it.color, { rim: shade(it.color, 0.4) }));
      const spot = it.id === 'cowhide' ? '#4a3b30' : shade(it.color, 0.2);
      for (const [x, y, r] of [[-0.12, 0.09, 0.08], [0.1, -0.08, 0.09], [0.05, 0.17, 0.04], [-0.12, -0.12, 0.04]]) m.loft([[x, y, 0.021, r], [x, y, 0.024, r]], spot, { sides: 7, bias: 0.05 });
    });
  }, 0, 1.6],
  key: [(m, it) => {
    m.pitch(-0.75, () => {
      for (let i = 0; i < 9; i++) {
        const a = i * 0.6 + 0.6, b = a + 0.62;
        m.limb([-0.2 + Math.cos(a) * 0.15, 0, Math.sin(a) * 0.15], [-0.2 + Math.cos(b) * 0.15, 0, Math.sin(b) * 0.15], 0.036, 0.036, it.color, { sides: 5 });
      }
      m.limb([-0.05, 0, 0], [0.26, 0, 0], 0.036, 0.036, shade(it.color, 0.15), { sides: 5 });
      m.limb([0.26, 0, 0], [0.33, 0, 0.05], 0.036, 0.004, shade(it.color, 0.3), { sides: 5 });
    });
  }, 0, 0.3],
  ore: [(m, it) => {
    const rock = it.id === 'coal' ? it.color : '#857b6f';
    const lump = (x, y, r, h, c) => m.loft([[x, y, 0, r], [x, y, h * 0.5, r * 1.05], [x, y, h, r * 0.45]], [c, shade(c, 0.1)], { sides: 6, turn: x * 7 });
    lump(-0.1, -0.06, 0.21, 0.32, rock);
    lump(0.16, 0.02, 0.17, 0.24, shade(rock, 0.06));
    lump(-0.02, 0.18, 0.14, 0.17, shade(rock, -0.06));
    if (it.id === 'coal') return;
    for (const [x, y, z] of [[-0.02, 0.08, 0.18], [-0.2, 0.1, 0.13], [0.2, 0.15, 0.13], [0.02, 0.29, 0.09], [-0.1, -0.02, 0.3], [0.26, 0.1, 0.2]]) m.limb([x, y - 0.03, z], [x, y + 0.03, z + 0.02], 0.07, 0.03, shade(it.color, 0.15), { sides: 5, bias: 0.12 });
  }, 0.3, 0.55],
  bar: [(m, it) => {
    m.box(0, 0, 0.07, 0.62, 0.26, 0.14, it.color, { topScale: 0.8 });
    m.box(0, 0, 0.142, 0.36, 0.1, 0.006, shade(it.color, 0.2), { bias: 0.03 });
  }, 0.5, 0.65],
  amulet: [(m, it) => {
    const pts = Array.from({ length: 11 }, (_, i) => { const a = Math.PI * (0.02 + 0.96 * i / 10); return [-Math.cos(a) * (0.24 - 0.1 * Math.abs(i - 5) / 5 + 0.0), 0, 0.3 - Math.sin(a) * 0.34]; });
    m.chain(pts, pts.map(() => 0.02), [GOLD, shade(GOLD, 0.25)], { sides: 4 });
    m.at(0, 0, -0.12, () => {
      m.loft([[0, 0, -0.16, 0.02, 0.02], [0, 0, 0, 0.14, 0.05], [0, 0, 0.12, 0.05, 0.03]], GOLD, { sides: 8 });
      m.at(0, 0.03, 0, () => m.loft([[0, 0, -0.1, 0.01, 0.01], [0, 0, 0, 0.09, 0.05], [0, 0, 0.07, 0.03, 0.02]], it.color, { sides: 6, bias: 0.05 }));
    });
  }, 0, 0.2],
  ring: [(m, it) => {
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6, b = a + Math.PI / 6 + 0.02;
      m.limb([Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2], [Math.cos(b) * 0.2, 0, Math.sin(b) * 0.2], 0.042, 0.042, i % 2 ? GOLD : shade(GOLD, 0.12), { sides: 5 });
    }
    m.loft([[0, 0, 0.2, 0.06], [0, 0, 0.29, 0.1], [0, 0, 0.36, 0.04]], '#d8433c', { sides: 6, bias: 0.05 });
  }, 0.5, 0.3],
  gloves: [(m, it) => {
    for (const s of [-1, 1]) m.at(0, s * 0.16, 0, () => {
      m.loft([[0, 0, 0.0, 0.085, 0.1], [0, 0, 0.18, 0.06, 0.075]], shade(it.color, 0.12), { sides: 7 });
      m.box(0, 0, -0.08, 0.1, 0.15, 0.16, it.color, { topScale: 0.95 });
      for (let i = 0; i < 4; i++) m.limb([0, -0.054 + i * 0.036, -0.15], [0.02, -0.054 + i * 0.036, -0.27], 0.022, 0.017, shade(it.color, -0.05), { sides: 5 });
      m.limb([0.02, s * -0.07, -0.06], [0.04, s * -0.13, -0.15], 0.026, 0.018, it.color, { sides: 5 });
    });
  }, 1.4, 0.3],
  boots: [(m, it) => {
    for (const s of [-1, 1]) m.at(0, s * 0.12, 0, () => {
      m.limb([0, 0, 0.05], [0, 0, 0.32], 0.075, 0.092, it.color, { sides: 7 });
      m.loft([[0, 0, 0.29, 0.1], [0, 0, 0.34, 0.1]], shade(it.color, 0.25), { sides: 7, bias: 0.02 });
      m.box(0.06, 0, 0.055, 0.27, 0.14, 0.1, shade(it.color, 0.06), { topScale: 0.8 });
      m.box(0.06, 0, 0.0, 0.29, 0.15, 0.03, '#2b2320');
      m.limb([0.1, 0, 0.1], [0.17, 0, 0.18], 0.03, 0.003, '#e0d6bc', { sides: 4 });
    });
  }, 0.75, 0.45],
};

// How worn gear is turned for its portrait: [view angle, pitch, tilt]
const GEAR_VIEW = {
  head: [1.0, 0.3, 0], body: [1.35, 0.25, 0], legs: [1.35, 0.25, 0], shield: [Math.PI - 0.35, 0.2, 0], cape: [1.35, 0.2, 0],
};
const WEAPON_VIEW = {
  staff: [1.1, 0.25, 0], bow: [0.25, 0.2, 0], crossbow: [0.7, 0.8, 0.0], whip: [0, 0.3, 0.7], flail: [0.2, 0.3, 0.8], hammers: [0.3, 0.3, 0.9],
};

export function buildItem(it) {
  const mesh = new Mesh();
  if (ICON_MODELS[it.icon]) {
    const [build, angle, pitch] = ICON_MODELS[it.icon];
    build(mesh, it);
    return { mesh, angle, pitch };
  }
  if (it.slot) {
    const [angle, pitch, tilt] = it.slot === 'weapon' ? (WEAPON_VIEW[it.icon] || [0.2, 0.25, 0.8]) : GEAR_VIEW[it.slot];
    const lean = it.icon === 'staff' ? 0.6 : 0;
    mesh.roll(lean, () => mesh.pitch(tilt, () => buildGear(mesh, it)));
    return { mesh, angle, pitch };
  }
  // Tools that are carried but not wielded: spade, hammer, net
  mesh.pitch(0.8, () => mesh.roll(it.icon === 'spade' ? Math.PI / 2 : 0, () => buildTool(mesh, it.icon, it.color)));
  return { mesh, angle: 0.3, pitch: 0.35 };
}

const SIZE = 72;
const canvases = new Map();

export function itemCanvas(itemId) {
  if (canvases.has(itemId)) return canvases.get(itemId);
  const it = ITEMS[itemId];
  if (!it) return null;
  const { mesh, angle, pitch } = buildItem(it);

  // Fit the model to the canvas
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  for (const f of mesh.faces) {
    for (const [px, py, pz] of f.p) {
      const x = px * cos - py * sin;
      const y = (px * sin + py * cos) * pitch - pz;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
  }
  const scale = Math.min((SIZE - 10) / (x1 - x0), (SIZE - 10) / (y1 - y0), 170);
  const plain = document.createElement('canvas');
  plain.width = plain.height = SIZE;
  const origin = { x: SIZE / 2 - ((x0 + x1) / 2) * scale, y: SIZE / 2 - ((y0 + y1) / 2) * scale };
  drawMesh(plain.getContext('2d'), mesh, origin, scale, pitch, angle);

  // Dark outline: the silhouette stamped around the model
  const mask = document.createElement('canvas');
  mask.width = mask.height = SIZE;
  const mctx = mask.getContext('2d');
  mctx.drawImage(plain, 0, 0);
  mctx.globalCompositeOperation = 'source-in';
  mctx.fillStyle = '#0d0a07';
  mctx.fillRect(0, 0, SIZE, SIZE);

  const out = document.createElement('canvas');
  out.width = out.height = SIZE;
  const ctx = out.getContext('2d');
  for (let i = 0; i < 8; i++) ctx.drawImage(mask, Math.cos(i * Math.PI / 4) * 2, Math.sin(i * Math.PI / 4) * 2);
  ctx.drawImage(plain, 0, 0);
  canvases.set(itemId, out);
  return out;
}

const htmlCache = new Map();
export function itemIcon(itemId) {
  if (!htmlCache.has(itemId)) {
    const canvas = itemCanvas(itemId);
    htmlCache.set(itemId, canvas ? `<img class="item-icon" src="${canvas.toDataURL()}" alt="" draggable="false" />` : '');
  }
  return htmlCache.get(itemId);
}
