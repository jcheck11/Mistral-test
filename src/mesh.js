// Tiny low-poly mesh builder and painter for the 2.5D canvas view.
//
// Local axes, in tile units: +x is forward, +y is the model's right-hand side, +z is up.
// Meshes are lists of flat-shaded convex parts. Hidden faces are culled and the rest are painted
// back to front, which is enough for the small, chunky models used here.

const rgbCache = new Map();
function toRgb(hex) {
  let rgb = rgbCache.get(hex);
  if (!rgb) {
    const n = parseInt(hex.slice(1), 16);
    rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    rgbCache.set(hex, rgb);
  }
  return rgb;
}

const toHex = (rgb) => '#' + rgb.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');

// Lighter (amount > 0) or darker (amount < 0) version of a colour, amount from -1 to 1
const tintCache = new Map();
export function shade(hex, amount) {
  const key = `${hex}${amount}`;
  let out = tintCache.get(key);
  if (!out) {
    out = toHex(toRgb(hex).map(v => (amount >= 0 ? v + (255 - v) * amount : v * (1 + amount))));
    tintCache.set(key, out);
  }
  return out;
}

export function mix(hexA, hexB, t) {
  const key = `${hexA}${hexB}${t}`;
  let out = tintCache.get(key);
  if (!out) {
    const a = toRgb(hexA);
    const b = toRgb(hexB);
    out = toHex(a.map((v, i) => v + (b[i] - v) * t));
    tintCache.set(key, out);
  }
  return out;
}

const LIGHT_STEPS = 24;
const litCache = new Map();
function litColor(hex, light) {
  const step = Math.round(light * LIGHT_STEPS);
  let steps = litCache.get(hex);
  if (!steps) litCache.set(hex, steps = []);
  if (!steps[step]) steps[step] = toHex(toRgb(hex).map(v => v * (0.5 + 0.72 * step / LIGHT_STEPS)));
  return steps[step];
}

export class Mesh {
  constructor() {
    this.faces = [];
    this.m = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]; // 3x4 row-major transform
  }

  // Runs fn with an extra transform applied to everything it draws
  with(t, fn) {
    const a = this.m;
    const out = new Array(12);
    for (let r = 0; r < 3; r++) {
      const o = r * 4;
      for (let c = 0; c < 4; c++) {
        out[o + c] = a[o] * t[c] + a[o + 1] * t[4 + c] + a[o + 2] * t[8 + c] + (c === 3 ? a[o + 3] : 0);
      }
    }
    this.m = out;
    fn();
    this.m = a;
  }

  at(x, y, z, fn) { this.with([1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z], fn); }

  size(s, fn) { this.with([s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0], fn); }

  // Positive swings a hanging limb forward and tips a forward-pointing blade up
  pitch(a, fn) {
    const c = Math.cos(a), s = Math.sin(a);
    this.with([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0], fn);
  }

  // Positive swings a hanging limb towards the right-hand side
  roll(a, fn) {
    const c = Math.cos(a), s = Math.sin(a);
    this.with([1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0], fn);
  }

  yaw(a, fn) {
    const c = Math.cos(a), s = Math.sin(a);
    this.with([c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0], fn);
  }

  point(p) {
    const m = this.m;
    return [
      m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3],
      m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7],
      m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11],
    ];
  }

  // Adds one polygon. `inside` is a point behind the face, used to work out which way it looks;
  // without it the face is visible from both sides. `bias` nudges it forward in the paint order.
  face(points, color, { inside = null, bias = 0, glow = false } = {}) {
    this.push(points.map(p => this.point(p)), color, inside && this.point(inside), bias, glow);
  }

  push(p, color, inside, bias, glow) {
    // Newell's method copes with slightly bent quads
    let nx = 0, ny = 0, nz = 0, cx = 0, cy = 0, cz = 0;
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length];
      nx += (a[1] - b[1]) * (a[2] + b[2]);
      ny += (a[2] - b[2]) * (a[0] + b[0]);
      nz += (a[0] - b[0]) * (a[1] + b[1]);
      cx += a[0]; cy += a[1]; cz += a[2];
    }
    const len = Math.hypot(nx, ny, nz);
    if (len < 1e-9) return;
    cx /= p.length; cy /= p.length; cz /= p.length;
    let k = 1 / len;
    if (inside && nx * (cx - inside[0]) + ny * (cy - inside[1]) + nz * (cz - inside[2]) < 0) k = -k;
    this.faces.push({ p, n: [nx * k, ny * k, nz * k], c: [cx, cy, cz], color, twoSided: !inside, bias, glow });
  }

  // Convex solid from a list of rings (arrays of equal length), capped at both ends
  rings(rings, colors, opts = {}) {
    const all = rings.map(r => r.map(p => this.point(p)));
    const { bias = 0, glow = false } = opts;
    for (let i = 0; i < all.length - 1; i++) {
      const a = all[i], b = all[i + 1], n = a.length;
      const inside = [0, 1, 2].map(k => {
        let sum = 0;
        for (let j = 0; j < n; j++) sum += a[j][k] + b[j][k];
        return sum / (2 * n);
      });
      const color = Array.isArray(colors) ? colors[Math.min(i, colors.length - 1)] : colors;
      for (let j = 0; j < n; j++) {
        const j2 = (j + 1) % n;
        this.push([a[j], a[j2], b[j2], b[j]], color, inside, bias, glow);
      }
      if (i === 0) this.push(a, color, inside, bias, glow);
      if (i === all.length - 2) this.push(b, color, inside, bias, glow);
    }
  }

  // Upright lathe shape. Each ring is [x, y, z, radiusX, radiusY]
  loft(profile, colors, opts = {}) {
    const n = opts.sides || 6;
    const turn = opts.turn ?? Math.PI / n;
    this.rings(profile.map(([x, y, z, rx, ry = rx]) => Array.from({ length: n }, (_, i) => {
      const a = turn + (Math.PI * 2 * i) / n;
      return [x + Math.cos(a) * rx, y + Math.sin(a) * ry, z];
    })), colors, opts);
  }

  // Tapered bar between two points
  limb(a, b, ra, rb, color, opts = {}) {
    const n = opts.sides || 5;
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const len = Math.hypot(...d) || 1;
    const w = d.map(v => v / len);
    const ref = Math.abs(w[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const u = [w[1] * ref[2] - w[2] * ref[1], w[2] * ref[0] - w[0] * ref[2], w[0] * ref[1] - w[1] * ref[0]];
    const ul = Math.hypot(...u);
    u.forEach((v, i) => { u[i] = v / ul; });
    const v = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
    const ring = (c, r) => Array.from({ length: n }, (_, i) => {
      const t = (Math.PI * 2 * (i + 0.5)) / n;
      const x = Math.cos(t) * r, y = Math.sin(t) * r;
      return [c[0] + u[0] * x + v[0] * y, c[1] + u[1] * x + v[1] * y, c[2] + u[2] * x + v[2] * y];
    });
    this.rings([ring(a, ra), ring(b, rb)], color, opts);
  }

  // Bar through several points
  chain(points, radii, color, opts = {}) {
    for (let i = 0; i < points.length - 1; i++) {
      this.limb(points[i], points[i + 1], radii[i], radii[i + 1], Array.isArray(color) ? color[i % color.length] : color, opts);
    }
  }

  // Box centred on x/y/z; topScale tapers the top face
  box(x, y, z, sx, sy, sz, color, opts = {}) {
    const t = opts.topScale ?? 1;
    const ring = (h, k) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [x + i * sx * 0.5 * k, y + j * sy * 0.5 * k, z + h]);
    this.rings([ring(-sz / 2, 1), ring(sz / 2, t)], color, opts);
  }

  // Flat outline in the x/z plane given a thickness along y. Suits blades, shields and wings.
  // The outline may be concave: only its two broad sides and its rim are painted.
  plate(outline, thickness, color, opts = {}) {
    const h = thickness / 2;
    const { rim = shade(color, -0.25), bias = 0, glow = false } = opts;
    const left = outline.map(([x, z]) => this.point([x, -h, z]));
    const right = outline.map(([x, z]) => this.point([x, h, z]));
    const cx = outline.reduce((s, p) => s + p[0], 0) / outline.length;
    const cz = outline.reduce((s, p) => s + p[1], 0) / outline.length;
    this.push(left, color, this.point([cx, 0, cz]), bias, glow);
    this.push(right, color, this.point([cx, 0, cz]), bias, glow);
    let area = 0;
    outline.forEach(([x, z], i) => { const [x2, z2] = outline[(i + 1) % outline.length]; area += x * z2 - x2 * z; });
    const dir = Math.sign(area) * 0.01;
    for (let i = 0; i < outline.length; i++) {
      const j = (i + 1) % outline.length;
      const [ax, az] = outline[i], [bx, bz] = outline[j];
      const inside = this.point([(ax + bx) / 2 - (bz - az) * dir, 0, (az + bz) / 2 + (bx - ax) * dir]);
      this.push([left[i], left[j], right[j], right[i]], rim, inside, bias, glow);
    }
  }
}

// Paints a mesh with its origin at screen point `sc`. `angle` is facing plus camera angle.
export function drawMesh(ctx, mesh, sc, scale, pitch, angle, { tint = null, tintAmount = 0 } = {}) {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const visible = [];
  for (const f of mesh.faces) {
    // The viewer sits along (0, 1, pitch) in view space
    let nx = f.n[0] * cos - f.n[1] * sin;
    let ny = f.n[0] * sin + f.n[1] * cos;
    let nz = f.n[2];
    const facing = ny + nz * pitch;
    if (facing <= 0) {
      if (!f.twoSided) continue;
      nx = -nx; ny = -ny; nz = -nz;
    }
    const depth = f.c[0] * sin + f.c[1] * cos + f.c[2] * pitch + f.bias;
    // Light from the upper left, slightly in front
    const light = f.glow ? 0.8 : Math.max(0, Math.min(1, 0.34 + 0.72 * (nx * -0.42 + ny * 0.36 + nz * 0.83)));
    visible.push({ f, depth, light });
  }
  visible.sort((a, b) => a.depth - b.depth);

  ctx.lineWidth = 0.7;
  ctx.lineJoin = 'round';
  for (const { f, light } of visible) {
    const base = tint && !f.glow ? mix(f.color, tint, tintAmount) : f.color;
    const color = f.glow ? base : litColor(base, light);
    ctx.beginPath();
    for (let i = 0; i < f.p.length; i++) {
      const p = f.p[i];
      const x = sc.x + (p[0] * cos - p[1] * sin) * scale;
      const y = sc.y + ((p[0] * sin + p[1] * cos) * pitch - p[2]) * scale;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = color; // hides hairline gaps between neighbouring faces
    ctx.stroke();
  }
}
