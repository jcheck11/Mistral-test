// Low-poly models for the player, humanoid NPCs and every monster.
// See mesh.js for the axes: +x forward, +y right, +z up, one tile per unit.

import { shade } from './mesh.js';
import { ITEMS } from './data.js';

const SKIN = '#d9a77e';
const STEEL = '#b9bec4';
export const WOOD = '#7a5230';
const DARK = '#1c1a1a';
export const GOLD = '#d9ae3c';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (t) => t * t * (3 - 2 * t);

// Smoothly follows [time, value] keys
function keyed(t, keys) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1] = keys[i];
    const [t0, v0] = keys[i - 1];
    if (t <= t1) return v0 + (v1 - v0) * smooth((t - t0) / (t1 - t0));
  }
  return keys[keys.length - 1][1];
}

// === LOOKS: which model each item uses ===
const HEAD_STYLES = {
  helm_of_neitiznot: 'neitiznot', dragon_med_helm: 'med', slayer_helm: 'slayer',
  dharoks_helm: 'dharok', guthans_helm: 'guthan', torags_helm: 'torag', veracs_helm: 'verac',
  ahrims_hood: 'hood', karils_coif: 'coif',
};
const BODY_STYLES = {
  black_dhide_body: 'leather', karils_leathertop: 'leather', mystic_robe_top: 'robe',
  ahrims_robetop: 'robe', veracs_brassard: 'brassard',
};
const LEG_STYLES = {
  ahrims_robeskirt: 'robe', karils_leatherskirt: 'skirt', guthans_chainskirt: 'skirt', veracs_plateskirt: 'skirt',
};

function gearLook(eq) {
  const piece = (slot, styles, fallback) => {
    const it = ITEMS[eq[slot]];
    return it ? { id: it.id, color: it.color, style: styles[it.id] || fallback } : null;
  };
  const held = (slot) => {
    const it = ITEMS[eq[slot]];
    return it ? { id: it.id, color: it.color, kind: it.icon } : null;
  };
  return {
    head: piece('head', HEAD_STYLES, 'full'),
    body: piece('body', BODY_STYLES, 'plate'),
    legs: piece('legs', LEG_STYLES, 'plate'),
    cape: piece('cape', {}, eq.cape === 'fire_cape' ? 'fire' : 'plain'),
    neck: piece('neck', {}, 'amulet'),
    gloves: ITEMS[eq.hands]?.color,
    boots: ITEMS[eq.feet]?.color,
    weapon: held('weapon'),
    shield: held('shield'),
    quiver: eq.ammo && eq.ammoCount > 0 ? ITEMS[eq.ammo].color : null,
  };
}

const PLAYER_BASE = { skin: SKIN, hair: '#5a3a1e', beard: '#5a3a1e', shirt: '#5f7a4a', pants: '#5b4a38', bootColor: '#4a3524' };

export function playerLook(eq, tool = null) {
  const look = { ...PLAYER_BASE, ...gearLook(eq) };
  if (tool) {
    look.weapon = tool;
    look.shield = null;
  }
  return look;
}

// === HEADS ===
function face(m, look) {
  const skin = look.skin;
  if (!skin) return; // drawn as an empty helmet for its icon
  m.loft([[0.006, 0, -0.1, 0.05, 0.045], [0.006, 0, -0.06, 0.08, 0.07], [0, 0, 0, 0.09, 0.083], [0, 0, 0.055, 0.086, 0.08], [0, 0, 0.1, 0.05, 0.05]], skin, { sides: 8 });
  m.box(0.093, 0, -0.012, 0.03, 0.022, 0.042, shade(skin, -0.08), { bias: 0.02 });
  for (const y of [-0.036, 0.036]) {
    m.face([[0.09, y - 0.015, 0.008], [0.09, y + 0.015, 0.008], [0.09, y + 0.015, 0.03], [0.09, y - 0.015, 0.03]], '#f4efe6', { inside: [0, y, 0.02], bias: 0.03 });
    m.face([[0.092, y - 0.007, 0.008], [0.092, y + 0.008, 0.008], [0.092, y + 0.008, 0.03], [0.092, y - 0.007, 0.03]], look.eyes || '#22303a', { inside: [0, y, 0.02], bias: 0.035, glow: !!look.eyes });
    m.box(0.088, y, 0.042, 0.016, 0.04, 0.012, look.hair || shade(skin, -0.4), { bias: 0.03 });
  }
  if (look.beard) {
    m.loft([[0.055, 0, look.longBeard ? -0.25 : -0.13, 0.022, 0.025], [0.05, 0, -0.08, 0.05, 0.055], [0.052, 0, -0.045, 0.048, 0.062]], look.beard, { sides: 6, bias: 0.015 });
  }
}

function hair(m, color) {
  m.loft([[-0.014, 0, 0.045, 0.1, 0.094], [-0.012, 0, 0.09, 0.088, 0.084], [-0.01, 0, 0.125, 0.045, 0.045]], color, { sides: 8, bias: 0.01 });
  m.loft([[-0.045, 0, -0.07, 0.05, 0.07], [-0.04, 0, 0.05, 0.065, 0.09]], shade(color, -0.12), { sides: 7 });
}

const slit = (m, color, x, z0, z1, w, glow = false) =>
  m.face([[x, -w, z0], [x, w, z0], [x, w, z1], [x, -w, z1]], color, { inside: [0, 0, (z0 + z1) / 2], bias: 0.04, glow });

function horn(m, side, color, points) {
  m.chain(points.map(([x, y, z]) => [x, y * side, z]), points.map((_, i) => 0.026 * (1 - i / points.length) + 0.004), color, { sides: 5 });
}

function head(m, look) {
  const h = look.head;
  if (!h) {
    face(m, look);
    if (look.hair) hair(m, look.hair);
    return;
  }
  const c = h.color;
  const light = shade(c, 0.18);
  const dark = shade(c, -0.35);
  const shell = (color = c, r = 1) => m.loft([
    [0.004, 0, -0.12, 0.092 * r, 0.088 * r], [0.004, 0, -0.04, 0.112 * r, 0.104 * r], [0, 0, 0.05, 0.112 * r, 0.104 * r], [-0.004, 0, 0.11, 0.075 * r, 0.07 * r], [-0.006, 0, 0.135, 0.02, 0.02],
  ], color, { sides: 8 });
  const dome = (z, color = c) => m.loft([[-0.004, 0, z, 0.108, 0.102], [-0.004, 0, 0.07, 0.102, 0.096], [-0.006, 0, 0.12, 0.06, 0.056], [-0.006, 0, 0.14, 0.015, 0.015]], color, { sides: 8, bias: 0.012 });

  switch (h.style) {
    case 'neitiznot':
      face(m, look);
      dome(0.045);
      m.loft([[-0.002, 0, 0.032, 0.113, 0.107], [-0.002, 0, 0.056, 0.113, 0.107]], GOLD, { sides: 8, bias: 0.02 });
      m.box(0.105, 0, 0.012, 0.016, 0.02, 0.06, GOLD, { bias: 0.05 });
      for (const s of [-1, 1]) {
        m.box(0.03, s * 0.094, -0.02, 0.09, 0.02, 0.12, c, { bias: 0.02 });
        horn(m, s, '#efe6cf', [[0, 0.095, 0.075], [0, 0.15, 0.1], [0.01, 0.17, 0.165]]);
      }
      m.loft([[-0.04, 0, -0.11, 0.06, 0.09], [-0.035, 0, 0.04, 0.075, 0.1]], shade(c, -0.15), { sides: 7 });
      break;
    case 'med':
      face(m, look);
      dome(0.035);
      m.loft([[-0.035, 0, -0.09, 0.075, 0.1], [-0.03, 0, 0.04, 0.08, 0.1]], c, { sides: 7 });
      m.box(0.104, 0, 0.045, 0.02, 0.16, 0.024, light, { bias: 0.04 });
      m.plate([[0.08, 0.1], [0.0, 0.2], [-0.12, 0.13], [-0.09, 0.08], [0, 0.12]], 0.016, light, { bias: 0.02 });
      break;
    case 'hood':
    case 'coif':
      face(m, look);
      m.loft([[-0.034, 0, -0.13, 0.095, 0.12], [-0.03, 0, -0.03, 0.105, 0.112], [-0.024, 0, 0.06, 0.106, 0.106], [-0.03, 0, 0.12, 0.07, 0.066], [-0.055, 0, 0.15, 0.015, 0.015]], c, { sides: 8 });
      m.box(0.066, 0, 0.074, 0.05, 0.15, 0.028, light, { bias: 0.03 });
      if (h.style === 'coif') {
        for (const s of [-1, 1]) m.box(0.045, s * 0.092, -0.05, 0.075, 0.02, 0.1, dark, { bias: 0.02 });
      }
      break;
    case 'wizard':
      face(m, look);
      m.loft([[0, 0, 0.052, 0.19, 0.185], [0, 0, 0.07, 0.18, 0.175]], dark, { sides: 10, bias: 0.02 });
      m.loft([[0, 0, 0.07, 0.108, 0.102], [-0.012, 0, 0.19, 0.066, 0.064], [-0.05, 0, 0.3, 0.03, 0.03], [-0.1, 0, 0.36, 0.006, 0.006]], c, { sides: 7, bias: 0.025 });
      m.loft([[0, 0, 0.07, 0.112, 0.106], [0, 0, 0.095, 0.104, 0.098]], look.trim || GOLD, { sides: 7, bias: 0.03 });
      break;
    case 'goblin':
      face(m, look);
      m.limb([0.07, 0, 0.0], [0.17, 0, -0.03], 0.034, 0.014, light, { sides: 5, bias: 0.04 });
      m.box(0.075, 0, -0.062, 0.03, 0.09, 0.014, '#3a1a14', { bias: 0.04 });
      for (const s of [-1, 1]) {
        m.box(0.09, s * 0.03, -0.05, 0.012, 0.014, 0.03, '#efe6c4', { bias: 0.05 });
        m.face([[0.03, s * 0.075, 0.045], [0.02, s * 0.08, -0.04], [-0.06, s * 0.24, 0.07]], light);
        m.face([[-0.02, s * 0.075, 0.045], [0.02, s * 0.08, -0.04], [-0.06, s * 0.24, 0.07]], dark);
      }
      m.loft([[-0.03, 0, 0.05, 0.095, 0.09], [-0.03, 0, 0.105, 0.05, 0.045]], '#6e4a28', { sides: 7, bias: 0.01 });
      break;
    case 'demon':
      face(m, look);
      m.limb([0.06, 0, -0.03], [0.14, 0, -0.045], 0.06, 0.036, light, { sides: 6, bias: 0.02 });
      for (const s of [-1, 1]) {
        horn(m, s, '#e3d8b8', [[0.02, 0.06, 0.07], [0.03, 0.15, 0.12], [0.06, 0.18, 0.22], [0.1, 0.13, 0.3]]);
        m.face([[0.0, s * 0.08, 0.03], [0.0, s * 0.08, -0.03], [-0.07, s * 0.17, 0.05]], dark);
        m.limb([0.135, s * 0.022, -0.05], [0.14, s * 0.022, -0.095], 0.011, 0.002, '#f3ead2', { sides: 4, bias: 0.03 });
      }
      break;
    case 'slayer':
      shell();
      m.loft([[0.1, 0, -0.085, 0.045, 0.05], [0.09, 0, -0.02, 0.045, 0.055]], dark, { sides: 6, bias: 0.02 });
      for (const s of [-1, 1]) {
        m.box(0.108, s * 0.045, 0.022, 0.02, 0.05, 0.035, '#d8f24a', { bias: 0.04, glow: true });
        horn(m, s, '#d8d0b8', [[-0.02, 0.09, 0.08], [-0.03, 0.14, 0.13], [-0.02, 0.15, 0.2]]);
      }
      m.plate([[0.07, 0.1], [0.02, 0.17], [-0.1, 0.13], [-0.13, 0.02], [-0.08, 0.06]], 0.02, light, { bias: 0.01 });
      break;
    case 'dharok':
      shell();
      slit(m, look.eyes || DARK, 0.118, 0.008, 0.032, 0.066, !!look.eyes);
      m.box(0.112, 0, -0.045, 0.016, 0.022, 0.12, dark, { bias: 0.045 });
      for (const s of [-1, 1]) horn(m, s, '#d3c7a6', [[0, 0.09, 0.06], [0.0, 0.18, 0.07], [0.02, 0.24, 0.14], [0.04, 0.23, 0.23]]);
      break;
    case 'guthan':
      shell();
      slit(m, look.eyes || DARK, 0.118, 0.01, 0.03, 0.07, !!look.eyes);
      for (const y of [-0.04, 0, 0.04]) m.box(0.113, y, -0.06, 0.012, 0.014, 0.07, dark, { bias: 0.04 });
      for (const s of [-1, 0, 1]) m.limb([-0.02, s * 0.05, 0.1], [-0.05, s * 0.09, 0.24], 0.022, 0.004, light, { sides: 4 });
      break;
    case 'torag':
      shell(c, 1.05);
      slit(m, look.eyes || DARK, 0.124, 0.004, 0.034, 0.05, !!look.eyes);
      m.loft([[0, 0, 0.045, 0.124, 0.116], [0, 0, 0.07, 0.122, 0.114]], light, { sides: 8, bias: 0.02 });
      for (const s of [-1, 1]) m.box(0.02, s * 0.115, -0.03, 0.09, 0.02, 0.13, light, { bias: 0.02 });
      break;
    case 'verac':
      shell();
      slit(m, look.eyes || DARK, 0.118, 0.008, 0.032, 0.06, !!look.eyes);
      m.loft([[0, 0, 0.04, 0.12, 0.112], [0, 0, 0.062, 0.118, 0.11]], '#a58a4e', { sides: 8, bias: 0.02 });
      for (const s of [-1, 1]) horn(m, s, '#c9b98f', [[-0.02, 0.09, 0.05], [-0.09, 0.14, 0.1], [-0.18, 0.13, 0.17]]);
      break;
    default: // full helm
      shell();
      slit(m, look.eyes || DARK, 0.118, 0.006, 0.03, 0.07, !!look.eyes);
      m.box(0.114, 0, -0.05, 0.014, 0.018, 0.1, light, { bias: 0.045 });
      m.loft([[0, 0, 0.04, 0.12, 0.112], [0, 0, 0.056, 0.118, 0.11]], light, { sides: 8, bias: 0.015 });
      m.plate([[0.07, 0.1], [0.02, 0.155], [-0.08, 0.155], [-0.145, 0.05], [-0.1, 0.05], [0, 0.12]], 0.022, look.plume || light, { bias: 0.02 });
  }
}

// === HELD ITEMS. The grip is at the origin and the business end points along +x ===
function blade(m, outline, color, gripLen = 0.05) {
  m.limb([-gripLen - 0.02, 0, 0], [0.05, 0, 0], 0.016, 0.016, '#5a3a20', { sides: 4 });
  m.box(0.055, 0, 0, 0.022, 0.05, 0.11, GOLD);
  m.plate(outline, 0.02, shade(color, 0.12), { rim: shade(color, 0.45), bias: 0.01 });
}

const WEAPONS = {
  sword: (m, c) => blade(m, [[0.06, -0.03], [0.46, -0.026], [0.56, 0], [0.46, 0.026], [0.06, 0.03]], c),
  dagger: (m, c, w) => {
    blade(m, [[0.06, -0.028], [0.24, -0.022], [0.34, 0], [0.24, 0.022], [0.06, 0.028]], c, 0.04);
    if (w.id === 'dragon_dagger') m.box(0.29, 0, 0, 0.05, 0.026, 0.03, '#4be05a', { bias: 0.03, glow: true });
  },
  scimitar: (m, c) => blade(m, [[0.06, -0.034], [0.2, -0.046], [0.36, -0.024], [0.5, 0.05], [0.58, 0.15], [0.45, 0.085], [0.3, 0.04], [0.06, 0.03]], c),
  axe: (m, c) => {
    m.limb([-0.1, 0, 0], [0.42, 0, 0], 0.017, 0.019, WOOD, { sides: 4 });
    m.plate([[0.29, 0.02], [0.27, -0.13], [0.38, -0.17], [0.47, -0.12], [0.42, 0.03]], 0.036, c, { rim: shade(c, 0.35), bias: 0.01 });
  },
  pickaxe: (m, c) => {
    m.limb([-0.1, 0, 0], [0.42, 0, 0], 0.017, 0.019, WOOD, { sides: 4 });
    m.plate([[0.43, 0.03], [0.4, -0.12], [0.31, -0.22], [0.36, -0.1], [0.37, 0], [0.36, 0.1], [0.31, 0.22], [0.4, 0.12]], 0.034, c, { rim: shade(c, 0.35), bias: 0.01 });
  },
  hammer: (m, c) => {
    m.limb([-0.06, 0, 0], [0.24, 0, 0], 0.016, 0.016, WOOD, { sides: 4 });
    m.box(0.25, 0, 0, 0.08, 0.07, 0.17, c);
  },
  spade: (m) => {
    m.limb([-0.22, 0, 0], [0.3, 0, 0], 0.017, 0.017, WOOD, { sides: 4 });
    m.box(-0.23, 0, 0, 0.03, 0.12, 0.03, WOOD);
    m.with([1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0], () => m.plate([[0.28, -0.07], [0.46, -0.06], [0.52, 0], [0.46, 0.06], [0.28, 0.07]], 0.016, STEEL));
  },
  net: (m, c) => {
    m.limb([-0.05, 0, 0], [0.2, 0, 0], 0.014, 0.014, WOOD, { sides: 4 });
    m.rings([[[0.2, -0.14, 0], [0.42, -0.12, 0], [0.42, 0.12, 0], [0.2, 0.14, 0]], [[0.26, -0.05, -0.18], [0.36, -0.05, -0.18], [0.36, 0.05, -0.18], [0.26, 0.05, -0.18]]], c);
  },
  greataxe: (m, c) => {
    m.limb([-0.34, 0, 0], [0.62, 0, 0], 0.02, 0.022, '#4a3626', { sides: 5 });
    for (const s of [-1, 1]) {
      m.plate([[0.42, s * 0.02], [0.33, s * 0.16], [0.42, s * 0.235], [0.55, s * 0.24], [0.68, s * 0.15], [0.58, s * 0.02]], 0.036, shade(c, 0.12), { rim: '#c9ccc6', bias: 0.01 });
    }
    m.limb([0.62, 0, 0], [0.74, 0, 0], 0.022, 0.003, '#c9ccc6', { sides: 4 });
  },
  spear: (m, c) => {
    m.limb([-0.5, 0, 0], [0.55, 0, 0], 0.017, 0.017, '#5e452c', { sides: 5 });
    m.plate([[0.52, 0], [0.58, 0.07], [0.8, 0], [0.58, -0.07]], 0.03, shade(c, 0.25), { rim: '#cfd4c8', bias: 0.01 });
    m.plate([[-0.5, 0.05], [-0.5, -0.05], [-0.62, 0]], 0.024, c);
  },
  club: (m, c) => m.limb([-0.06, 0, 0], [0.5, 0, 0], 0.025, 0.075, c, { sides: 6 }),
};

function staff(m, w) {
  const iban = w.id === 'ibans_staff';
  m.limb([0, 0, -0.5], [0, 0, 0.42], 0.018, 0.02, iban ? '#3a2620' : '#4f3b2c', { sides: 5 });
  if (iban) {
    m.loft([[0, 0, 0.4, 0.03, 0.03], [0, 0, 0.47, 0.07, 0.065], [0, 0, 0.55, 0.07, 0.065], [0, 0, 0.6, 0.03, 0.03]], '#cfc4a8', { sides: 6 });
    for (const y of [-0.028, 0.028]) m.box(0.062, y, 0.51, 0.02, 0.026, 0.03, '#ff3b2a', { bias: 0.03, glow: true });
    for (const s of [-1, 1]) m.chain([[0, s * 0.05, 0.54], [0, s * 0.11, 0.6], [0, s * 0.09, 0.7]], [0.02, 0.015, 0.003], '#8c2323', { sides: 4 });
  } else {
    for (const s of [-1, 1]) m.chain([[0, 0, 0.4], [0, s * 0.08, 0.48], [0, s * 0.05, 0.6]], [0.02, 0.016, 0.004], w.color, { sides: 4 });
    m.loft([[0, 0, 0.46, 0.01], [0, 0, 0.51, 0.036], [0, 0, 0.56, 0.01]], w.gem || '#8d6bff', { sides: 5, glow: true });
  }
}

function bow(m, w, draw) {
  const pts = [[-0.07, 0, -0.38], [0.02, 0, -0.26], [0.05, 0, -0.08], [0.05, 0, 0.08], [0.02, 0, 0.26], [-0.07, 0, 0.38]];
  m.chain(pts, [0.008, 0.017, 0.02, 0.02, 0.017, 0.008], w.color, { sides: 4 });
  const nock = [-0.07 - 0.24 * draw, 0, 0];
  m.limb(pts[0], nock, 0.004, 0.004, '#e8e2d0', { sides: 3 });
  m.limb(nock, pts[5], 0.004, 0.004, '#e8e2d0', { sides: 3 });
  if (draw > 0.1) {
    m.limb(nock, [nock[0] + 0.42, 0, 0], 0.007, 0.007, '#b58a55', { sides: 3 });
    m.limb([nock[0] + 0.42, 0, 0], [nock[0] + 0.49, 0, 0], 0.018, 0.002, '#7ec4d0', { sides: 4 });
  }
}

function crossbow(m, w) {
  m.box(0.14, 0, 0, 0.46, 0.05, 0.055, '#5e4128');
  m.box(-0.06, 0, -0.03, 0.1, 0.045, 0.1, '#4a3220');
  m.chain([[0.22, -0.24, 0.02], [0.33, -0.12, 0.02], [0.36, 0, 0.02], [0.33, 0.12, 0.02], [0.22, 0.24, 0.02]], [0.008, 0.018, 0.022, 0.018, 0.008], shade(w.color, 0.15), { sides: 4 });
  m.limb([0.22, -0.24, 0.02], [0.08, 0, 0.035], 0.004, 0.004, '#ddd5c0', { sides: 3 });
  m.limb([0.22, 0.24, 0.02], [0.08, 0, 0.035], 0.004, 0.004, '#ddd5c0', { sides: 3 });
  m.box(0.06, 0, 0.06, 0.12, 0.045, 0.06, shade(w.color, -0.2)); // bolt rack
}

function whip(m, w, lash, t) {
  m.limb([-0.05, 0, 0], [0.12, 0, 0.03], 0.02, 0.018, '#3a1f26', { sides: 5 });
  const pts = [];
  for (let i = 0; i <= 9; i++) {
    const k = i / 9;
    const hang = [0.12 + 0.2 * Math.sin(k * 2.6), Math.sin(k * 5 + t * 1.5) * 0.03 * k, 0.03 - 0.44 * k * k - 0.08 * k];
    const out = [0.12 + 1.0 * k, Math.sin(k * 6) * 0.06, 0.03 + Math.sin(k * 5) * 0.08 * (1 - k)];
    pts.push(hang.map((v, j) => v + (out[j] - v) * lash));
  }
  m.chain(pts, pts.map((_, i) => 0.022 - i * 0.0018), [w.color, shade(w.color, 0.25)], { sides: 4 });
}

function flail(m, w, t, act) {
  m.limb([-0.12, 0, 0], [0.34, 0, 0], 0.02, 0.022, '#5a4228', { sides: 5 });
  return (level) => {
    // The ball hangs from the tip, whatever angle the shaft is at
    m.at(0.34, 0, 0, () => level(() => {
      const s = Math.sin(t * 3) * 0.03 + act * 0.16;
      for (let i = 1; i <= 3; i++) m.box(s * i / 3, 0, -0.04 * i, 0.018, 0.018, 0.03, STEEL);
      m.at(s, 0, -0.2, () => {
        m.loft([[0, 0, -0.07, 0.03], [0, 0, 0, 0.075], [0, 0, 0.07, 0.03]], shade(w.color, 0.1), { sides: 6 });
        for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, -1]]) {
          m.limb([x * 0.06, y * 0.06, z * 0.06], [x * 0.125, y * 0.125, z * 0.125], 0.02, 0.002, STEEL, { sides: 4 });
        }
      });
    }));
  };
}

function shieldModel(m, sh) {
  const c = sh.color;
  const outline = [[-0.13, 0.17], [0, 0.2], [0.13, 0.17], [0.145, 0.02], [0.09, -0.13], [0, -0.23], [-0.09, -0.13], [-0.145, 0.02]];
  m.plate(outline, 0.032, shade(c, -0.15), { rim: shade(c, 0.3) });
  m.at(0, -0.02, 0, () => {
    m.plate(outline.map(([x, z]) => [x * 0.78, z * 0.78]), 0.012, c, { bias: 0.02 });
    if (sh.id === 'dragonfire_shield' || sh.id === 'anti_dragon_shield') {
      const bone = sh.id === 'dragonfire_shield' ? '#b8442e' : '#c9b98f';
      m.at(0, -0.012, 0, () => {
        m.plate([[-0.05, 0.07], [0.05, 0.07], [0.03, -0.08], [0, -0.12], [-0.03, -0.08]], 0.04, bone, { bias: 0.035 });
        for (const s of [-1, 1]) {
          m.limb([s * 0.04, 0, 0.06], [s * 0.1, -0.02, 0.13], 0.018, 0.003, '#e6dcc0', { sides: 4, bias: 0.04 });
          m.box(s * 0.022, -0.024, 0.02, 0.02, 0.01, 0.02, '#ffb52e', { bias: 0.06, glow: true });
        }
      });
    } else {
      m.at(0, -0.008, 0, () => {
        m.plate([[-0.015, 0.13], [0.015, 0.13], [0.015, -0.15], [-0.015, -0.15]], 0.012, GOLD, { bias: 0.03 });
        m.plate([[-0.095, 0.045], [0.095, 0.045], [0.095, 0.015], [-0.095, 0.015]], 0.012, GOLD, { bias: 0.03 });
      });
    }
  });
}

// === HUMANOID RIG ===
const TWO_HANDED = new Set(['greataxe', 'spear']);
const STAB = new Set(['dagger', 'spear', 'sword']);

// Joint angles for this instant. act is { type, p } with p running from 0 to 1 through the action.
function pose(look, { walk = null, run = false, time = 0, act = null }) {
  const kind = look.weapon?.kind;
  const breathe = Math.sin(time * 2);
  const j = {
    lean: 0.03, twist: 0, bob: breathe * 0.004,
    legs: [0, 0], knees: [0.04, 0.04],
    armL: 0.08 + breathe * 0.02, elbowL: 0.35, outL: 0.13,
    armR: 0.05 - breathe * 0.02, elbowR: kind ? 0.85 : 0.35, outR: 0.13,
    wrist: 0, swing: 0, draw: 0,
  };
  if (look.shield) { j.armL = 0.25; j.elbowL = 1.05; }
  if (TWO_HANDED.has(kind)) {
    Object.assign(j, { armR: -0.1, elbowR: 1.25, wrist: -0.45, armL: 0.55, elbowL: 0.75, outL: -0.35 });
  } else if (kind === 'hammers') {
    j.elbowL = 0.85;
  } else if (kind === 'staff') {
    j.armR = 0.05; j.elbowR = 1.05; j.outR = 0.42;
  } else if (kind === 'crossbow') {
    Object.assign(j, { armR: 0.1, elbowR: 1.1, armL: 0.6, elbowL: 0.75, outL: -0.4 });
  }

  if (walk !== null) {
    const amp = run ? 0.85 : 0.5;
    const s = Math.sin(walk);
    const c = Math.cos(walk);
    j.legs = [s * amp, -s * amp];
    j.knees = [0.12 + Math.max(0, c) * amp * 1.3, 0.12 + Math.max(0, -c) * amp * 1.3];
    j.bob = Math.abs(c) * (run ? 0.045 : 0.02) - 0.02;
    j.lean = run ? 0.2 : 0.07;
    j.twist = s * 0.12;
    const loose = TWO_HANDED.has(kind) || kind === 'crossbow' ? 0.15 : 0.75;
    j.armL -= s * amp * (look.shield ? 0.35 : loose);
    j.armR += s * amp * (kind ? loose * 0.6 : loose);
    if (run) { j.elbowL = Math.max(j.elbowL, 1.1); j.elbowR = Math.max(j.elbowR, 1.1); }
  }

  if (act) {
    const p = act.p;
    const step = keyed(p, [[0, 0], [0.45, 1], [0.7, 1], [1, 0]]);
    if (walk === null) {
      j.legs = [0.3 * step, -0.3 * step];
      j.knees = [0.2 * step, 0.1];
      j.bob = -0.02 * step;
    }
    if (act.type === 'magic') {
      const raise = keyed(p, [[0, 0], [0.35, 1], [0.7, 1], [1, 0]]);
      j.armR += 1.0 * raise;
      j.elbowR -= 0.5 * raise;
      j.armL += 1.35 * raise;
      j.elbowL += (0.15 - j.elbowL) * raise;
      j.swing = raise;
      j.lean += 0.08 * raise;
    } else if (act.type === 'ranged' && kind === 'bow') {
      const hold = keyed(p, [[0, 0.4], [0.25, 1], [0.75, 1], [1, 0]]);
      j.armL += (1.5 - j.armL) * hold;
      j.elbowL += (0.08 - j.elbowL) * hold;
      j.armR += (1.45 - j.armR) * hold;
      j.elbowR += (1.6 - j.elbowR) * hold;
      j.outR += 0.5 * hold;
      j.twist = -0.35 * hold;
      j.draw = p < 0.55 ? keyed(p, [[0, 0.2], [0.45, 1]]) : 0;
    } else if (act.type === 'ranged') {
      const hold = keyed(p, [[0, 0.3], [0.2, 1], [0.8, 1], [1, 0]]);
      const kick = keyed(p, [[0.3, 0], [0.4, 1], [0.7, 0]]);
      j.armR += (0.75 - j.armR + kick * 0.15) * hold;
      j.elbowR += (0.85 - j.elbowR) * hold;
      j.armL += (1.15 - j.armL) * hold;
      j.elbowL += (0.4 - j.elbowL) * hold;
    } else if (act.type === 'dig') {
      const push = keyed(p, [[0, 0], [0.4, 1], [0.8, 0.3], [1, 0]]);
      j.lean += 0.45 * push;
      j.armR = 0.45 + 0.35 * push;
      j.elbowR = 0.55;
      j.armL = 0.7 + 0.35 * push;
      j.elbowL = 0.4;
      j.outL = -0.3;
      j.wrist = -1.75 - 0.2 * push;
      j.knees = [0.4 * push, 0.3 * push];
      j.bob = -0.05 * push;
    } else if (STAB.has(kind)) {
      const back = keyed(p, [[0, 0], [0.3, 1], [0.5, 0], [1, 0]]);
      const thrust = keyed(p, [[0.3, 0], [0.5, 1], [0.65, 1], [1, 0]]);
      j.armR += -0.8 * back + (1.35 - j.armR) * thrust;
      j.elbowR += 0.7 * back + (0.12 - j.elbowR) * thrust;
      j.wrist += (-1.4 - j.wrist) * thrust - 0.4 * back;
      j.twist = 0.35 * thrust - 0.3 * back;
      j.lean += 0.18 * thrust;
      if (kind === 'spear') j.armL += 0.6 * thrust;
    } else {
      // Overhead chop, also used for whips, axes, pickaxes and bare fists
      const up = keyed(p, [[0, 0], [0.35, 1], [0.55, 0], [1, 0]]);
      const down = keyed(p, [[0.35, 0], [0.55, 1], [0.7, 1], [1, 0]]);
      if (kind) {
        j.armR += (2.5 - j.armR) * up + (0.75 - j.armR) * down;
        j.elbowR += (1.1 - j.elbowR) * up + (0.2 - j.elbowR) * down;
        j.wrist += -0.95 * down;
      } else {
        j.armR += -0.7 * up + (1.5 - j.armR) * down;
        j.elbowR += 1.3 * up + (0.05 - j.elbowR) * down;
      }
      if (kind === 'greataxe') {
        j.armL += (2.3 - j.armL) * up + (0.95 - j.armL) * down;
        j.elbowL += (0.9 - j.elbowL) * up;
      }
      if (kind === 'hammers') {
        const late = keyed(p, [[0.2, 0], [0.5, 1], [0.7, 0]]);
        j.armL += 2.1 * late;
      }
      j.swing = down;
      j.twist = 0.3 * down - 0.25 * up;
      j.lean += 0.2 * down - 0.08 * up;
    }
  }
  return j;
}

export function humanoid(m, look, state) {
  const j = pose(look, state);
  const time = state.time;
  const body = look.body;
  const legs = look.legs;
  const armored = body && (body.style === 'plate' || body.style === 'brassard');
  const top = body && body.style !== 'fur' ? body.color : look.shirt;
  const hip = 0.5;

  m.at(0, 0, j.bob, () => {
    // Legs: 0 is left, 1 is right
    [-1, 1].forEach((side, i) => {
      m.at(0, side * 0.07, hip, () => m.pitch(j.legs[i], () => {
        const cloth = legs && legs.style !== 'skirt' ? legs.color : look.pants;
        const plated = legs?.style === 'plate';
        m.limb([0, 0, 0.02], [0, 0, -0.24], plated ? 0.076 : 0.068, plated ? 0.062 : 0.052, cloth, { sides: 6 });
        m.at(0, 0, -0.24, () => m.pitch(-j.knees[i], () => {
          m.limb([0, 0, 0.01], [0, 0, -0.2], plated ? 0.062 : 0.052, 0.045, plated ? shade(cloth, 0.08) : cloth, { sides: 6 });
          if (plated) m.box(0.045, 0, 0.005, 0.05, 0.08, 0.09, shade(cloth, 0.25), { topScale: 0.7, bias: 0.02 });
          const boot = look.boots || look.bootColor;
          m.limb([0, 0, -0.11], [0, 0, -0.21], 0.06, 0.056, boot, { sides: 6, bias: 0.01 });
          m.box(0.035, 0, -0.232, 0.17, 0.09, 0.055, shade(boot, -0.1), { topScale: 0.8 });
        }));
      }));
    });

    // Robes and skirts hang from the waist and sway with the stride
    if (legs && legs.style !== 'plate') {
      const long = legs.style === 'robe';
      const spread = Math.abs(j.legs[0]) * 0.16;
      const hem = long ? 0.07 : 0.2;
      const c = legs.color;
      m.loft([[0, 0, hem, 0.13 + spread, 0.165], [0, 0, 0.36, 0.105 + spread * 0.4, 0.145], [0, 0, 0.53, 0.085, 0.115]], [shade(c, -0.06), c], { sides: 8, bias: 0.02 });
      m.loft([[0, 0, hem - 0.002, 0.134 + spread, 0.169], [0, 0, hem + 0.03, 0.13 + spread, 0.165]], shade(c, long ? 0.3 : -0.35), { sides: 8, bias: 0.025 });
      if (!long) m.box(0.11, 0, 0.38, 0.03, 0.08, 0.26, shade(c, 0.2), { bias: 0.04 });
    }

    m.at(0, 0, hip, () => m.pitch(-j.lean, () => m.yaw(j.twist, () => {
      torso(m, look, top, armored);
      if (look.cape) cape(m, look.cape, state, j);

      [-1, 1].forEach((side) => {
        const right = side === 1;
        const arm = right ? j.armR : j.armL;
        const elbow = right ? j.elbowR : j.elbowL;
        const out = right ? j.outR : j.outL;
        m.at(0, side * 0.175, 0.355, () => {
          if (armored) {
            m.loft([[0, side * 0.012, -0.07, 0.078, 0.066], [0, side * 0.01, 0, 0.09, 0.076], [0, 0, 0.05, 0.05, 0.045]], shade(top, 0.14), { sides: 7, bias: 0.03 });
          } else if (body?.id === 'karils_leathertop') {
            for (const x of [-0.04, 0.04]) m.limb([x, side * 0.01, 0.02], [x, side * 0.08, 0.11], 0.022, 0.002, '#d3c7a6', { sides: 4 });
          }
          m.roll(side * out, () => m.pitch(arm, () => {
            const sleeve = body && body.style !== 'fur' ? (armored ? shade(top, 0.04) : top) : look.sleeves === false ? look.skin : top;
            const robe = body?.style === 'robe';
            m.limb([0, 0, 0.02], [0, 0, -0.17], 0.054, robe ? 0.055 : 0.044, sleeve, { sides: 6 });
            m.at(0, 0, -0.17, () => m.pitch(elbow, () => {
              const fore = armored || robe || body?.style === 'leather' ? shade(sleeve, 0.06) : look.skin;
              m.limb([0, 0, 0.01], [0, 0, -0.14], robe ? 0.056 : 0.042, robe ? 0.072 : 0.036, fore, { sides: 6 });
              if (look.gloves) m.limb([0, 0, -0.07], [0, 0, -0.145], 0.05, 0.042, look.gloves, { sides: 6, bias: 0.01 });
              m.box(0, 0, -0.17, 0.062, 0.05, 0.075, look.gloves || look.skin);
              m.at(0, 0, -0.17, () => {
                const tilt = arm + elbow - j.lean;
                const level = (fn) => m.pitch(-tilt, () => m.roll(-side * out, fn));
                if (right) heldRight(m, look.weapon, j, level, time);
                else heldLeft(m, look, j, level);
              });
            }));
          }));
        });
      });

      m.at(0.012, 0, 0.54, () => m.pitch(j.lean * 0.7, () => m.yaw(-j.twist * 0.7, () => m.size(1.12, () => head(m, look)))));
    })));
  });
}

function heldRight(m, w, j, level, time) {
  if (!w) return;
  if (w.kind === 'staff') level(() => m.pitch(-0.35 * j.swing, () => staff(m, w)));
  else if (w.kind === 'crossbow') level(() => crossbow(m, w));
  else if (w.kind === 'whip') level(() => whip(m, w, j.swing, time));
  else if (w.kind === 'flail') m.pitch(j.wrist, () => flail(m, w, time, j.swing)((fn) => m.pitch(-j.wrist, () => level(fn))));
  else if (w.kind === 'hammers') m.pitch(j.wrist, () => WEAPONS.hammer(m, w.color));
  else if (WEAPONS[w.kind]) m.pitch(j.wrist, () => WEAPONS[w.kind](m, w.color, w));
}

function heldLeft(m, look, j, level) {
  const w = look.weapon;
  if (w?.kind === 'bow') level(() => bow(m, w, j.draw));
  else if (w?.kind === 'hammers') WEAPONS.hammer(m, w.color);
  else if (look.shield) level(() => m.at(0.03, -0.055, 0.03, () => shieldModel(m, look.shield)));
}

function torso(m, look, c, armored) {
  const body = look.body;
  const wide = armored ? 1.1 : 1;
  m.loft([
    [0, 0, -0.04, 0.085 * wide, 0.115 * wide], [0, 0, 0.06, 0.076 * wide, 0.102 * wide], [0.008, 0, 0.22, 0.103 * wide, 0.148 * wide],
    [0, 0, 0.35, 0.088 * wide, 0.16 * wide], [0, 0, 0.415, 0.05, 0.075],
  ], [shade(c, -0.12), c, c, c], { sides: 8 });
  if (look.skin) m.limb([0, 0, 0.39], [0.008, 0, 0.47], 0.045, 0.045, look.skin, { sides: 6 });

  const buckle = (color) => {
    m.loft([[0, 0, 0.005, 0.09 * wide, 0.118 * wide], [0, 0, 0.045, 0.086 * wide, 0.113 * wide]], color, { sides: 8, bias: 0.02 });
    m.box(0.088 * wide, 0, 0.025, 0.02, 0.045, 0.045, GOLD, { bias: 0.04 });
  };
  if (body?.style === 'plate') {
    // Breastplate with a raised centre line, and tassets over the hips
    m.box(0.082, 0, 0.25, 0.09, 0.22, 0.2, shade(c, 0.12), { topScale: 0.82, bias: 0.015 });
    m.box(0.128, 0, 0.24, 0.018, 0.022, 0.2, shade(c, 0.4), { bias: 0.03 });
    m.box(0.02, 0, 0.395, 0.13, 0.15, 0.04, shade(c, 0.25), { bias: 0.01 });
    for (const y of [-0.075, 0.075]) m.box(0.075, y, -0.045, 0.05, 0.095, 0.11, shade(c, 0.06), { bias: 0.02 });
    buckle('#3a2a1c');
  } else if (body?.style === 'brassard') {
    m.box(0.082, 0, 0.27, 0.09, 0.2, 0.13, shade(c, 0.15), { topScale: 0.85, bias: 0.015 });
    for (const z of [0.09, 0.15]) m.loft([[0, 0, z, 0.098, 0.13], [0, 0, z + 0.03, 0.102, 0.138]], '#a58a4e', { sides: 8, bias: 0.02 });
    buckle('#3a2a1c');
  } else if (body?.style === 'leather') {
    for (const z of [0.1, 0.17, 0.24]) m.box(0.095, 0, z, 0.03, 0.19, 0.045, shade(c, 0.18), { bias: 0.02 });
    m.box(0.02, 0, 0.395, 0.12, 0.13, 0.035, shade(c, -0.3), { bias: 0.01 });
    buckle('#2a2018');
  } else if (body?.style === 'robe') {
    m.box(0.09, 0, 0.18, 0.05, 0.055, 0.42, look.trim || shade(c, 0.35), { bias: 0.02 });
    m.loft([[0, 0, 0.33, 0.115, 0.185], [0, 0, 0.42, 0.065, 0.09]], shade(c, 0.12), { sides: 8, bias: 0.02 });
    buckle(shade(c, -0.35));
  } else if (body?.style === 'fur') {
    for (let i = 0; i < 4; i++) m.box(0.09, -0.09 + i * 0.06, 0.32 - i * 0.075, 0.045, 0.085, 0.1, shade(body.color, i % 2 ? 0.1 : 0), { bias: 0.02 });
    m.box(-0.085, 0, 0.2, 0.04, 0.2, 0.3, body.color);
    buckle('#4a3220');
  } else {
    m.box(0.088, 0, 0.36, 0.04, 0.06, 0.07, look.skin, { bias: 0.02 });
    buckle('#3a2718');
  }

  if (look.neck) {
    const nc = look.neck.color;
    for (const s of [-1, 1]) m.limb([0.045, s * 0.06, 0.4], [0.13, 0, 0.3], 0.008, 0.008, GOLD, { sides: 3, bias: 0.05 });
    m.box(0.136, 0, 0.285, 0.024, 0.04, 0.045, nc, { bias: 0.07, glow: true });
  }
  if (look.quiver) {
    m.at(-0.02, 0.15 * wide, 0.0, () => m.pitch(-0.3, () => {
      m.limb([0, 0, -0.12], [0, 0, 0.1], 0.036, 0.042, '#5a3a20', { sides: 6 });
      for (const [x, y] of [[-0.015, -0.012], [0.015, 0.01], [0, 0.018]]) m.box(x, y, 0.13, 0.016, 0.016, 0.07, look.quiver);
    }));
  }
}

function cape(m, cp, { time, walk, run }, j) {
  const fire = cp.style === 'fire';
  const lift = walk !== null ? (run ? 0.75 : 0.35) : 0.1;
  const rows = 8, cols = 4;
  const at = (r, c) => {
    const v = r / rows, u = c / cols - 0.5;
    const wave = Math.sin(time * (walk !== null ? 9 : 2.2) - v * 4 + u * 2) * 0.03 * v;
    const w = 0.28 + 0.12 * v;
    return [-0.125 - lift * 0.42 * v * v - 0.05 * v + wave + u * u * 0.12, u * w - j.twist * 0.08 * v, 0.4 - 0.74 * v * (1 - lift * 0.16)];
  };
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let color = shade(cp.color, (r + c) % 2 ? 0 : -0.07);
      if (fire) {
        // Lava bands drift down the cape like the real thing
        const band = Math.sin(r * 1.25 + c * 0.25 - time * 2.4);
        color = band > 0.45 ? '#ffd23c' : band > -0.15 ? '#f2821c' : band > -0.7 ? '#c23a10' : '#5e1408';
      }
      m.face([at(r, c), at(r, c + 1), at(r + 1, c + 1), at(r + 1, c)], color, { glow: fire });
    }
  }
}

// === MONSTERS ===
const brotherGear = (id, weapon, headPiece, bodyPiece, legPiece) => gearLook({ weapon, head: headPiece, body: bodyPiece, legs: legPiece });
const GHOST = { skin: '#6f8f80', eyes: '#8dffc4', hair: null, bootColor: '#2c3330', gloves: '#39423e', shirt: '#4a5550', pants: '#3a4440' };

const NPC_LOOKS = {
  dharok: { ...GHOST, ...brotherGear('dharok', 'dharoks_greataxe', 'dharoks_helm', 'dharoks_platebody', 'dharoks_platelegs'), gloves: '#39423e' },
  ahrim: { ...GHOST, ...brotherGear('ahrim', 'ahrims_staff', 'ahrims_hood', 'ahrims_robetop', 'ahrims_robeskirt'), gloves: '#39423e', trim: '#8a3a2a' },
  karil: { ...GHOST, ...brotherGear('karil', 'karils_crossbow', 'karils_coif', 'karils_leathertop', 'karils_leatherskirt'), gloves: '#39423e' },
  guthan: { ...GHOST, ...brotherGear('guthan', 'guthans_warspear', 'guthans_helm', 'guthans_platebody', 'guthans_chainskirt'), gloves: '#39423e' },
  torag: { ...GHOST, ...brotherGear('torag', 'torags_hammers', 'torags_helm', 'torags_platebody', 'torags_platelegs'), gloves: '#39423e' },
  verac: { ...GHOST, ...brotherGear('verac', 'veracs_flail', 'veracs_helm', 'veracs_brassard', 'veracs_plateskirt'), gloves: '#39423e' },
  dark_wizard: {
    skin: '#c9a184', hair: '#2a2a2e', beard: '#3a3a40', longBeard: true, trim: '#9c2c2c', bootColor: '#1f1b24', pants: '#2b2633',
    head: { style: 'wizard', color: '#2f2a3a' }, body: { style: 'robe', color: '#332c42' }, legs: { style: 'robe', color: '#332c42' },
    weapon: { kind: 'staff', id: 'wizard_staff', color: '#6b5236', gem: '#ff5a3c' },
  },
  slayer_master: {
    skin: '#b98a63', hair: '#2b2019', beard: '#2b2019', pants: '#3a3128', bootColor: '#2d241c', gloves: '#5a4630',
    body: { style: 'plate', color: '#6d737c' }, cape: { style: 'plain', color: '#7c2320' }, weapon: { kind: 'scimitar', color: '#c42b2b' },
  },
  guide: {
    skin: '#d1ab8c', hair: '#d8d8d4', beard: '#e4e4e0', longBeard: true, shirt: '#6b5a41', pants: '#4c3e2e', bootColor: '#3a2d20',
    weapon: { kind: 'spade', color: STEEL },
  },
};

export function npcFigure(m, id, state) {
  humanoid(m, NPC_LOOKS[id], state);
}

// Hoofed or clawed leg that swings with the stride
function leg(m, x, y, hipZ, r, color, foot, swing) {
  m.at(x, y, hipZ, () => m.pitch(swing, () => {
    m.limb([0, 0, 0], [0, 0, -hipZ + 0.04], r, r * 0.72, color, { sides: 5 });
    m.box(r * 0.2, 0, -hipZ + 0.025, r * 1.9, r * 1.6, 0.05, foot);
  }));
}

// Swing for each of four legs, diagonal pairs together
const gait = (walk, amp = 0.45) => (walk === null ? [0, 0, 0, 0] : [1, -1, -1, 1].map(s => Math.sin(walk) * amp * s));
const lunge = (act) => (act ? keyed(act.p, [[0, 0], [0.25, -0.35], [0.5, 1], [1, 0]]) : 0);

const MODELS = {
  cow(m, { walk, time, act }) {
    const w = '#ebe5da', b = '#3a2f28', pink = '#d99a8f';
    const g = gait(walk);
    const spots = shade(b, 0.05);
    m.at(lunge(act) * 0.12, 0, 0, () => {
      [[0.2, -0.1], [0.2, 0.1], [-0.24, -0.1], [-0.24, 0.1]].forEach(([x, y], i) => leg(m, x, y, 0.3, 0.05, w, b, g[i]));
      // Barrel, laid along x
      const ring = (x, ry, rz, z) => Array.from({ length: 8 }, (_, i) => { const a = (Math.PI * 2 * (i + 0.5)) / 8; return [x, Math.cos(a) * ry, z + Math.sin(a) * rz]; });
      const hull = [ring(-0.38, 0.09, 0.1, 0.47), ring(-0.3, 0.165, 0.165, 0.44), ring(-0.05, 0.18, 0.185, 0.42), ring(0.18, 0.165, 0.17, 0.44), ring(0.3, 0.1, 0.12, 0.49)];
      m.rings(hull, [w, spots, w, spots]);
      m.loft([[-0.13, 0, 0.2, 0.05, 0.06], [-0.13, 0, 0.27, 0.075, 0.08]], pink, { sides: 6 });
      m.chain([[-0.38, 0, 0.52], [-0.44, Math.sin(time * 2) * 0.04, 0.38], [-0.44, Math.sin(time * 2) * 0.08, 0.24]], [0.014, 0.012, 0.024], w, { sides: 4 });
      m.at(0.3, 0, 0.53, () => m.pitch(-0.25 + Math.sin(time * 0.9) * 0.08 - lunge(act) * 0.4, () => {
        m.limb([-0.06, 0, -0.02], [0.08, 0, 0.05], 0.1, 0.08, w, { sides: 6 });
        m.limb([0.05, 0, 0.06], [0.24, 0, 0.0], 0.088, 0.06, w, { sides: 6 });
        m.limb([0.21, 0, 0.0], [0.28, 0, -0.015], 0.064, 0.052, pink, { sides: 6, bias: 0.01 });
        for (const s of [-1, 1]) {
          m.limb([0.07, s * 0.07, 0.1], [0.05, s * 0.16, 0.08], 0.03, 0.012, b, { sides: 4 });
          m.limb([0.07, s * 0.045, 0.13], [0.09, s * 0.09, 0.2], 0.016, 0.004, '#d8cfb4', { sides: 4 });
          m.box(0.13, s * 0.068, 0.07, 0.03, 0.016, 0.03, DARK, { bias: 0.03 });
          m.box(0.283, s * 0.022, 0, 0.01, 0.014, 0.014, '#8a5048', { bias: 0.03 });
        }
        m.box(0.1, 0, 0.125, 0.1, 0.07, 0.02, b, { bias: 0.02 });
      }));
    });
  },

  goblin(m, state) {
    const g = '#6b9a3e';
    m.size(0.82, () => {
      humanoid(m, {
        skin: g, shirt: '#7a5a34', pants: '#5a4026', bootColor: shade(g, -0.15), hair: null, eyes: '#ffe14a', sleeves: false,
        weapon: { kind: 'spear', color: '#8a7a68' }, head: { style: 'goblin', color: g },
      }, state);
    });
  },

  hill_giant(m, state) {
    humanoid(m, {
      skin: '#c08d64', shirt: '#c08d64', pants: '#b5835b', hair: '#5a3218', beard: '#6b3a1c', longBeard: true, bootColor: '#4a3524',
      body: { style: 'fur', color: '#8a6238' }, legs: { style: 'skirt', color: '#7a5733' }, weapon: { kind: 'club', color: '#6b4a2b' },
    }, state);
  },

  skeleton(m, state) {
    const bone = '#ddd6c4';
    const j = pose({ weapon: { kind: 'scimitar' }, shield: {} }, state);
    m.at(0, 0, j.bob, () => {
      [-1, 1].forEach((side, i) => m.at(0, side * 0.065, 0.5, () => m.pitch(j.legs[i], () => {
        m.limb([0, 0, 0], [0, 0, -0.24], 0.03, 0.022, bone);
        m.at(0, 0, -0.24, () => m.pitch(-j.knees[i], () => {
          m.box(0, 0, 0, 0.055, 0.055, 0.05, shade(bone, 0.1));
          m.limb([0, 0, 0], [0, 0, -0.21], 0.024, 0.02, bone);
          m.box(0.035, 0, -0.235, 0.15, 0.065, 0.035, bone);
        }));
      })));
      m.at(0, 0, 0.5, () => m.pitch(-j.lean, () => m.yaw(j.twist, () => {
        m.loft([[0, 0, -0.04, 0.05, 0.06], [0, 0, 0.03, 0.065, 0.11]], bone, { sides: 6 });
        m.chain([[-0.02, 0, 0.02], [-0.03, 0, 0.2], [-0.02, 0, 0.48]], [0.026, 0.024, 0.022], shade(bone, -0.15));
        for (let i = 0; i < 4; i++) {
          const z = 0.17 + i * 0.058, r = 0.085 + i * 0.012;
          for (const s of [-1, 1]) m.chain([[-0.03, 0, z + 0.02], [0, s * (r + 0.03), z], [0.075, s * 0.05, z - 0.02], [0.085, 0, z - 0.015]], [0.014, 0.016, 0.014, 0.012], bone, { sides: 4 });
        }
        m.limb([0, -0.17, 0.38], [0, 0.17, 0.38], 0.022, 0.022, bone);
        [-1, 1].forEach(side => m.at(0, side * 0.17, 0.37, () => m.roll(side * 0.12, () => m.pitch(side === 1 ? j.armR : j.armL, () => {
          const elbow = side === 1 ? j.elbowR : j.elbowL;
          m.limb([0, 0, 0], [0, 0, -0.17], 0.024, 0.018, bone);
          m.at(0, 0, -0.17, () => m.pitch(elbow, () => {
            m.limb([0, 0, 0], [0, 0, -0.15], 0.02, 0.018, bone);
            m.box(0, 0, -0.17, 0.045, 0.04, 0.05, bone);
            m.at(0, 0, -0.17, () => {
              if (side === 1) m.pitch(j.wrist, () => WEAPONS.scimitar(m, '#8a7f70', {}));
              else m.pitch(-(j.armL + j.elbowL - j.lean), () => m.at(0.02, -0.04, 0, () => {
                m.with([1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0], () => m.loft([[0, 0, -0.03, 0.15], [0, 0, 0.01, 0.16]], '#7a5634', { sides: 9 }));
                m.with([1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0], () => m.loft([[0, 0, -0.055, 0.03], [0, 0, -0.02, 0.05]], '#8b9096', { sides: 6, bias: 0.03 }));
              }));
            });
          }));
        }))));
        // Skull and jaw
        m.at(0.01, 0, 0.54, () => {
          m.loft([[-0.004, 0, -0.03, 0.075, 0.06], [-0.004, 0, 0.03, 0.095, 0.082], [-0.008, 0, 0.08, 0.08, 0.07], [-0.01, 0, 0.11, 0.035, 0.035]], shade(bone, 0.12), { sides: 8 });
          m.box(0.035, 0, -0.065 + (state.act ? -0.02 : 0), 0.085, 0.075, 0.04, bone);
          for (const y of [-0.034, 0.034]) {
            m.face([[0.088, y - 0.02, 0], [0.088, y + 0.02, 0], [0.088, y + 0.018, 0.04], [0.088, y - 0.018, 0.04]], '#17120f', { inside: [0, y, 0.02], bias: 0.04 });
            m.box(0.093, y, 0.018, 0.006, 0.012, 0.012, '#ff5a3c', { bias: 0.05, glow: true });
          }
          m.face([[0.09, -0.01, -0.02], [0.09, 0.01, -0.02], [0.09, 0, 0.005]], '#17120f', { inside: [0, 0, 0], bias: 0.04 });
          for (const y of [-0.022, 0, 0.022]) m.box(0.08, y, -0.044, 0.01, 0.005, 0.03, '#4a4238', { bias: 0.04 });
        });
      })));
    });
  },

  crypt_rat(m, { walk, time, act }) {
    const c = '#75675a', pink = '#c99287';
    const g = gait(walk, 0.6);
    m.at(lunge(act) * 0.15, 0, 0, () => {
      [[0.16, -0.1], [0.16, 0.1], [-0.2, -0.12], [-0.2, 0.12]].forEach(([x, y], i) => leg(m, x, y, 0.15, 0.04, shade(c, -0.15), pink, g[i]));
      m.chain([[-0.34, 0, 0.2], [-0.2, 0, 0.27], [0.02, 0, 0.26], [0.2, 0, 0.22]], [0.07, 0.16, 0.14, 0.09], c, { sides: 7 });
      m.limb([0.16, 0, 0.23], [0.4, 0, 0.17], 0.1, 0.025, shade(c, 0.08), { sides: 6 });
      m.box(0.41, 0, 0.175, 0.03, 0.03, 0.03, pink, { bias: 0.02 });
      m.box(0.36, 0, 0.125, 0.02, 0.03, 0.04, '#f0e6c8', { bias: 0.01 });
      for (const s of [-1, 1]) {
        m.at(0.2, s * 0.075, 0.31, () => m.yaw(s * 0.5, () => m.with([0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0], () => m.plate([[-0.04, -0.03], [0.04, -0.03], [0.055, 0.03], [0, 0.075], [-0.055, 0.03]], 0.016, pink))));
        m.box(0.28, s * 0.058, 0.23, 0.026, 0.016, 0.024, '#ff4a3a', { bias: 0.03, glow: true });
      }
      const w = Math.sin(time * 3) * 0.07;
      m.chain([[-0.34, 0, 0.19], [-0.48, w, 0.13], [-0.6, -w, 0.09], [-0.74, w, 0.07]], [0.03, 0.022, 0.015, 0.006], pink, { sides: 5 });
    });
  },

  bloodworm(m, { walk, time, act }) {
    const c = '#a83240', belly = '#e08a8a';
    const speed = walk !== null ? 9 : 3;
    const rear = 0.16 + lunge(act) * 0.12;
    const pts = [];
    for (let i = 0; i <= 8; i++) {
      const k = i / 8;
      const lift = Math.max(0, k - 0.62) / 0.38;
      pts.push([-0.45 + 0.8 * k + lunge(act) * 0.12 * k, Math.sin(time * speed - k * 7) * 0.09 * (1 - lift), 0.1 + lift * rear + Math.max(0, Math.sin(time * speed * 0.7 - k * 6)) * 0.03]);
    }
    m.chain(pts, [0.02, 0.06, 0.085, 0.1, 0.105, 0.105, 0.1, 0.1, 0.105], [c, shade(c, 0.16)], { sides: 7 });
    const tip = pts[8];
    m.at(tip[0], tip[1], tip[2], () => {
      m.limb([-0.01, 0, 0], [0.05, 0, 0.005], 0.108, 0.085, belly, { sides: 8 });
      m.face(Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4; return [0.055, Math.cos(a) * 0.064, Math.sin(a) * 0.064]; }), '#3a0a10', { inside: [0, 0, 0], bias: 0.03 });
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3;
        m.limb([0.05, Math.cos(a) * 0.07, Math.sin(a) * 0.07], [0.1, Math.cos(a) * 0.035, Math.sin(a) * 0.035], 0.016, 0.002, '#f3ead2', { sides: 4, bias: 0.04 });
      }
    });
  },

  cave_crawler(m, { walk, time, act }) {
    const c = '#5f8a46', dark = shade(c, -0.35), light = '#a7c46a';
    m.at(lunge(act) * 0.14, 0, 0, () => {
      for (let i = 0; i < 4; i++) {
        for (const s of [-1, 1]) {
          const step = walk === null ? 0 : Math.sin(walk * 1.4 + i * 1.6 + (s > 0 ? Math.PI : 0)) * 0.06;
          const x = 0.2 - i * 0.13;
          m.chain([[x, s * 0.1, 0.16], [x + step * 0.5, s * 0.23, 0.22], [x + step, s * 0.31, 0.01]], [0.03, 0.022, 0.008], dark, { sides: 4 });
        }
      }
      m.chain([[-0.42, 0, 0.1], [-0.26, 0, 0.17], [-0.05, 0, 0.2], [0.18, 0, 0.18]], [0.03, 0.11, 0.14, 0.1], [c, shade(c, 0.1)], { sides: 7 });
      for (let i = 0; i < 5; i++) m.limb([-0.26 + i * 0.1, 0, 0.28 + Math.sin(i * 0.8) * 0.04], [-0.31 + i * 0.1, 0, 0.4 + Math.sin(i * 0.8) * 0.04], 0.028, 0.003, light, { sides: 4 });
      const jaw = 0.12 + Math.max(0, lunge(act)) * 0.4 + Math.sin(time * 2) * 0.03;
      m.at(0.2, 0, 0.18, () => {
        m.pitch(jaw * 0.6, () => m.limb([-0.03, 0, 0.02], [0.2, 0, 0.02], 0.1, 0.045, shade(c, 0.06), { sides: 6 }));
        m.pitch(-jaw, () => m.limb([0, 0, -0.03], [0.17, 0, -0.03], 0.07, 0.035, light, { sides: 6 }));
        for (const s of [-1, 1]) {
          m.box(0.07, s * 0.075, 0.085, 0.045, 0.04, 0.045, '#ffd84a', { bias: 0.03, glow: true });
          m.limb([0.16, s * 0.035, 0.02], [0.18, s * 0.035, -0.045], 0.014, 0.002, '#f3ead2', { sides: 4, bias: 0.02 });
        }
      });
    });
  },

  bloodveld(m, { walk, time, act }) {
    const c = '#a8544e', light = '#d98a80';
    const g = walk === null ? 0 : Math.sin(walk) * 0.5;
    const bob = Math.sin(time * 2) * 0.012;
    [-1, 1].forEach(s => {
      m.at(-0.06, s * 0.14, 0.34, () => m.pitch(g * s, () => {
        m.limb([0, 0, 0.04], [0.06, 0, -0.16], 0.1, 0.06, shade(c, -0.1), { sides: 6 });
        m.limb([0.06, 0, -0.16], [0, 0, -0.3], 0.055, 0.045, shade(c, -0.15), { sides: 5 });
        m.box(0.06, 0, -0.31, 0.2, 0.12, 0.05, shade(c, -0.25));
        for (const y of [-0.04, 0, 0.04]) m.limb([0.14, y, -0.31], [0.21, y, -0.325], 0.016, 0.003, '#e8dcc0', { sides: 4 });
      }));
    });
    m.at(0, 0, bob, () => {
      m.chain([[-0.38, 0, 0.4], [-0.2, 0, 0.47], [0.04, 0, 0.56], [0.2, 0, 0.62]], [0.05, 0.19, 0.24, 0.19], [c, shade(c, 0.06)], { sides: 8 });
      for (let i = 0; i < 4; i++) m.limb([-0.24 + i * 0.12, 0, 0.62 + i * 0.05], [-0.31 + i * 0.12, 0, 0.75 + i * 0.05], 0.035, 0.003, '#e8dcc0', { sides: 4 });
      m.at(0.18, 0, 0.62, () => {
        const open = 0.35 + Math.max(0, lunge(act)) * 0.4;
        m.pitch(open * 0.55, () => m.limb([-0.05, 0, 0.05], [0.24, 0, 0.05], 0.19, 0.1, light, { sides: 7 }));
        m.pitch(-open, () => m.limb([-0.05, 0, -0.06], [0.2, 0, -0.05], 0.15, 0.08, c, { sides: 7 }));
        m.limb([0.05, 0, -0.01], [0.14, 0, -0.01], 0.13, 0.08, '#4a1418', { sides: 6 });
        const reach = 0.24 + Math.max(0, lunge(act)) * 0.4;
        const sway = Math.sin(time * 2.6) * 0.05;
        m.chain([[0.08, 0, -0.02], [0.08 + reach * 0.5, sway, -0.05], [0.08 + reach * 0.9, -sway, -0.16], [0.08 + reach, sway, -0.24]], [0.05, 0.042, 0.034, 0.012], '#e66a78', { sides: 5, bias: 0.03 });
        for (const s of [-1, 1]) {
          m.box(0.1, s * 0.13, 0.17, 0.05, 0.045, 0.05, '#fff0a0', { bias: 0.03, glow: true });
          m.box(0.126, s * 0.135, 0.17, 0.012, 0.016, 0.03, DARK, { bias: 0.05 });
          for (const x of [0.12, 0.19]) m.limb([x, s * 0.085, 0.0], [x + 0.01, s * 0.08, -0.07], 0.018, 0.002, '#f3ead2', { sides: 4, bias: 0.02 });
        }
      });
    });
  },

  lesser_demon(m, state) {
    const { time } = state;
    const c = '#a83a26', dark = shade(c, -0.35);
    const flap = Math.sin(time * 2.4) * 0.12;
    m.at(-0.1, 0, 0.82, () => {
      for (const s of [-1, 1]) wing(m, s, 0.72, dark, '#6b2016', 0.5 + flap);
    });
    const w = Math.sin(time * 2) * 0.08;
    m.chain([[-0.08, 0, 0.48], [-0.25, w * 0.5, 0.3], [-0.4, w, 0.2], [-0.52, w * 1.6, 0.28]], [0.045, 0.034, 0.024, 0.012], c, { sides: 5 });
    m.at(-0.52, w * 1.6, 0.28, () => m.plate([[0, -0.03], [-0.11, 0.07], [0.03, 0.05]], 0.03, dark));
    humanoid(m, { skin: c, shirt: c, pants: dark, hair: null, eyes: '#ffe14a', bootColor: '#2a1712', head: { style: 'demon', color: c }, sleeves: false }, state);
  },

  king_black_dragon(m, { time, act }) {
    const c = '#33333f', belly = '#6a5560', horn1 = '#d8cdb0', membrane = '#6e2c40';
    const breath = Math.sin(time * 1.6);
    // Tail
    const tail = [];
    for (let i = 0; i <= 6; i++) tail.push([-0.35 - i * 0.14, Math.sin(time * 1.4 - i * 0.7) * 0.05 * i, 0.32 - i * 0.045 + (i === 6 ? 0.05 : 0)]);
    m.chain(tail, [0.17, 0.14, 0.11, 0.085, 0.06, 0.04, 0.015], [c, shade(c, 0.08)], { sides: 6 });
    m.at(...tail[6], () => m.plate([[0.05, 0.0], [-0.14, 0.09], [-0.1, 0], [-0.14, -0.06]], 0.03, membrane));
    // Legs with claws
    for (const [x, y] of [[0.26, 0.2], [0.26, -0.2], [-0.26, 0.23], [-0.26, -0.23]]) {
      const s = Math.sign(y);
      m.limb([x, y * 0.7, 0.36], [x + 0.04, y + s * 0.06, 0.18], 0.13, 0.075, shade(c, -0.08), { sides: 6 });
      m.limb([x + 0.04, y + s * 0.06, 0.18], [x, y + s * 0.07, 0.05], 0.07, 0.055, shade(c, -0.15), { sides: 5 });
      m.box(x + 0.05, y + s * 0.07, 0.03, 0.2, 0.15, 0.06, shade(c, -0.2));
      for (const d of [-0.05, 0, 0.05]) m.limb([x + 0.13, y + s * 0.07 + d, 0.035], [x + 0.21, y + s * 0.07 + d, 0.01], 0.02, 0.003, horn1, { sides: 4 });
    }
    // Body
    const ring = (x, ry, rz, z) => Array.from({ length: 9 }, (_, i) => { const a = (Math.PI * 2 * (i + 0.5)) / 9; return [x, Math.cos(a) * ry, z + Math.sin(a) * rz]; });
    const b = breath * 0.008;
    m.rings([ring(-0.42, 0.12, 0.13, 0.36), ring(-0.25, 0.23 + b, 0.22 + b, 0.38), ring(0.05, 0.25 + b, 0.25 + b, 0.42), ring(0.3, 0.21, 0.22, 0.47), ring(0.42, 0.13, 0.15, 0.52)], [c, shade(c, 0.05), c, shade(c, 0.05)]);
    m.box(0.36, 0, 0.42, 0.14, 0.24, 0.26, belly, { topScale: 0.8, bias: 0.02 });
    for (let i = 0; i < 6; i++) m.limb([-0.4 + i * 0.13, 0, 0.5 + i * 0.028 + (i > 0 ? 0.07 : 0)], [-0.46 + i * 0.13, 0, 0.66 + i * 0.03 + (i > 0 ? 0.07 : 0)], 0.045, 0.004, horn1, { sides: 4 });
    // Wings
    m.at(-0.02, 0, 0.62, () => {
      for (const s of [-1, 1]) wing(m, s, 1.0, shade(c, 0.1), membrane, 0.42 + Math.sin(time * 2.2) * 0.14);
    });
    // Three necks and heads; the middle one leads the attack
    const strike = lunge(act);
    [-1, 0, 1].forEach((s) => {
      const sway = Math.sin(time * 1.7 + s * 2) * 0.035;
      const reach = strike * (s === 0 ? 0.2 : 0.1);
      const hx = 0.66 + (s === 0 ? 0.08 : 0) + reach;
      const hy = s * 0.36 + sway;
      const hz = 0.98 + (s === 0 ? 0.14 : 0) + sway * 0.6 - Math.max(0, strike) * 0.1;
      m.chain([[0.34, s * 0.08, 0.54], [0.5, s * 0.2, 0.7], [0.5 + reach * 0.4, s * 0.31, 0.88], [hx - 0.08, hy, hz]], [0.13, 0.095, 0.08, 0.07], [c, shade(c, 0.1)], { sides: 6 });
      m.at(hx - 0.06, hy, hz, () => m.yaw(s * 0.16, () => {
        const open = 0.14 + Math.max(0, strike) * 0.45;
        m.limb([-0.06, 0, 0.01], [0.08, 0, 0.02], 0.085, 0.09, shade(c, 0.06), { sides: 6 });
        m.pitch(open * 0.3, () => m.limb([0.05, 0, 0.03], [0.27, 0, 0.0], 0.08, 0.042, shade(c, 0.12), { sides: 6 }));
        m.pitch(-open, () => m.limb([0.03, 0, -0.035], [0.23, 0, -0.03], 0.055, 0.03, belly, { sides: 5 }));
        if (strike > 0.1) m.limb([0.06, 0, -0.01], [0.17, 0, -0.02], 0.045, 0.025, '#ff8a2a', { sides: 5, glow: true });
        for (const e of [-1, 1]) {
          m.box(0.1, e * 0.066, 0.07, 0.045, 0.022, 0.03, '#ffb52e', { bias: 0.04, glow: true });
          m.chain([[-0.02, e * 0.05, 0.07], [-0.13, e * 0.08, 0.13], [-0.21, e * 0.07, 0.22]], [0.026, 0.018, 0.003], horn1, { sides: 4 });
          for (const x of [0.17, 0.23]) m.limb([x, e * 0.035, 0.0], [x + 0.005, e * 0.035, -0.045], 0.011, 0.002, '#f3ead2', { sides: 4, bias: 0.02 });
        }
      }));
    });
  },
};

// Bat-like wing: arm bone, three fingers and membrane panels between them
function wing(m, s, size, bone, membrane, lift) {
  const p = (x, y, z) => [x * size, s * y * size, z * size];
  const root = p(0, 0.08, 0);
  const elbow = p(-0.05, 0.42, 0.25 + lift * 0.5);
  const tips = [p(0.0, 1.0, 0.1 + lift), p(-0.28, 0.86, -0.12 + lift * 0.7), p(-0.42, 0.52, -0.2 + lift * 0.4)];
  const inner = p(-0.34, 0.12, -0.12);
  m.limb(root, elbow, 0.045 * size, 0.032 * size, bone, { sides: 5 });
  for (const t of tips) m.limb(elbow, t, 0.026 * size, 0.006 * size, bone, { sides: 4, bias: 0.01 });
  m.face([elbow, tips[0], tips[1]], membrane);
  m.face([elbow, tips[1], tips[2]], shade(membrane, -0.12));
  m.face([elbow, tips[2], inner], membrane);
  m.face([elbow, inner, root], shade(membrane, -0.12));
}

// === GEAR ON ITS OWN, for item icons ===
export function buildGear(m, item) {
  const look = gearLook({ [item.slot]: item.id });
  switch (item.slot) {
    case 'head':
      head(m, look);
      return true;
    case 'body': {
      const armored = look.body.style === 'plate' || look.body.style === 'brassard';
      torso(m, look, item.color, armored);
      for (const s of [-1, 1]) {
        if (armored) m.loft([[0, s * 0.18, 0.28, 0.078, 0.066], [0, s * 0.18, 0.35, 0.09, 0.076], [0, s * 0.17, 0.4, 0.05, 0.045]], shade(item.color, 0.14), { sides: 7, bias: 0.03 });
        m.limb([0, s * 0.17, 0.36], [0, s * 0.24, 0.17], 0.055, 0.05, shade(item.color, 0.04), { sides: 6 });
      }
      return true;
    }
    case 'legs': {
      const { style, color } = look.legs;
      if (style === 'plate') {
        for (const s of [-1, 1]) {
          m.limb([0, s * 0.07, 0.5], [0.01, s * 0.08, 0.26], 0.08, 0.064, color, { sides: 6 });
          m.limb([0.01, s * 0.08, 0.27], [0, s * 0.085, 0.04], 0.062, 0.048, shade(color, 0.08), { sides: 6 });
          m.box(0.055, s * 0.08, 0.27, 0.05, 0.08, 0.09, shade(color, 0.25), { topScale: 0.7, bias: 0.02 });
        }
        m.loft([[0, 0, 0.44, 0.09, 0.15], [0, 0, 0.54, 0.08, 0.12]], shade(color, -0.1), { sides: 8, bias: 0.01 });
      } else {
        const hem = style === 'robe' ? 0.04 : 0.17;
        m.loft([[0, 0, hem, 0.14, 0.2], [0, 0, 0.36, 0.11, 0.155], [0, 0, 0.53, 0.085, 0.115]], [shade(color, -0.06), color], { sides: 8 });
        m.loft([[0, 0, hem - 0.002, 0.144, 0.205], [0, 0, hem + 0.035, 0.14, 0.198]], shade(color, 0.3), { sides: 8, bias: 0.02 });
        m.box(0.11, 0, 0.36, 0.03, 0.08, 0.28, shade(color, 0.2), { bias: 0.04 });
      }
      return true;
    }
    case 'shield':
      shieldModel(m, look.shield);
      return true;
    case 'cape':
      m.yaw(Math.PI, () => cape(m, look.cape, { time: 1, walk: null }, { twist: 0 }));
      return true;
    case 'weapon': {
      const w = look.weapon;
      if (w.kind === 'staff') staff(m, w);
      else if (w.kind === 'bow') bow(m, w, 0);
      else if (w.kind === 'crossbow') crossbow(m, w);
      else if (w.kind === 'whip') whip(m, w, 0.35, 0);
      else if (w.kind === 'flail') flail(m, w, 0, 0)((fn) => m.pitch(-0.8, fn));
      else if (w.kind === 'hammers') {
        WEAPONS.hammer(m, w.color);
        m.at(-0.06, 0.05, -0.2, () => WEAPONS.hammer(m, w.color));
      } else WEAPONS[w.kind](m, w.color, w);
      return true;
    }
    default:
      return false;
  }
}

export const buildTool = (m, kind, color) => WEAPONS[kind](m, color, {});

export function buildNpc(m, monsterId, state) {
  if (MODELS[monsterId]) MODELS[monsterId](m, state);
  else humanoid(m, NPC_LOOKS[monsterId], state);
}
