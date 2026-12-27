// Old School RuneScape Clone — 2.5D Rotatable Canvas Renderer & Minimap

import { TILE } from './world.js';
import { ITEMS, ORES, PRAYERS } from './data.js';
import { Mesh, drawMesh } from './mesh.js';
import { buildNpc, humanoid, playerLook } from './characters.js';
import { buildFence, buildScenery, isAnimated } from './scenery.js';
import { itemCanvas } from './icons.js';

const CHARACTER_SCALE = 1.15; // characters stand a little larger than the tile grid, as in the real game
const PLAYER_HEIGHT = 1.25; // tiles, before scaling
const SOUTH = Math.PI / 2; // facing that shows an object's front to the default camera

// Floating name tags: text and colour
const OBJECT_TAGS = {
  bank: ['Bank', '#ffd94a'],
  altar: ['Altar', '#7ce8ff'],
  range: ['Range', '#ffa64d'],
  shop: ['Shop', '#ffd94a'],
  furnace: ['Furnace', '#ffa64d'],
  anvil: ['Anvil', '#d0d6de'],
  lair_gate: ["Dragon's Lair", '#ff8a5c'],
  slayer_master: ['Vannaka (Slayer)', '#ffe047'],
  guide: ['Strange Old Man', '#ffe047'],
  sarcophagus: ['Sarcophagus', '#7ef5b8'],
  stairs_up: ['Stairs Up', '#a8d8ff'],
  rope_up: ['Escape Rope', '#a8d8ff'],
};

// What the player holds and does for each skill. `seconds` is one swing.
const SKILL_ACTIONS = {
  woodcutting: { type: 'slash', tools: ['rune_axe', 'bronze_axe'], seconds: 0.9 },
  mining: { type: 'slash', tools: ['rune_pickaxe', 'bronze_pickaxe'], seconds: 0.9 },
  smithing: { type: 'slash', tools: ['hammer'], seconds: 0.7, station: 'anvil' },
  smelting: { type: 'dig', tools: [], seconds: 1.4, station: 'furnace' },
  cooking: { type: 'dig', tools: [], seconds: 1.4, station: 'range' },
  fishing: { type: 'dig', tools: ['fishing_net'], seconds: 1.8 },
};
const ATTACK_SECONDS = 0.6;

export class GameRenderer {
  constructor(canvas, minimapCanvas, engine) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.miniCanvas = minimapCanvas;
    this.mctx = minimapCanvas.getContext('2d');
    this.engine = engine;
    this.hudTopRight = document.querySelector('.hud-top-right');

    this.cameraAngle = 0.52; // classic slight diagonal OSRS angle
    this.cameraZoom = 1.35;
    this.tileSize = 44;
    this.pitch = 0.62; // vertical foreshortening for 2.5D look

    this.camX = engine.player.x;
    this.camY = engine.player.y;
    this.time = 0;

    // Hitboxes populated each frame for exact hover/click picking
    this.entityHitboxes = [];

    this.motions = new WeakMap(); // smoothed facing, stride and attack timing per character
    this.sprites = new Map(); // models that do not move, pre-drawn for the current camera
    this.heights = new Map(); // model heights in tiles, for tags, bars and hitboxes
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(320, Math.floor(rect.width));
    const h = Math.max(240, Math.floor(rect.height));
    if (this.canvas.width !== Math.floor(w * dpr) || this.canvas.height !== Math.floor(h * dpr)) {
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);
      this.canvas.style.width = `${w}px`;
      this.canvas.style.height = `${h}px`;
    }
    this.viewW = w;
    this.viewH = h;
    this.dpr = dpr;
  }

  worldToScreen(wx, wy, wz = 0) {
    const dx = wx - this.camX;
    const dy = wy - this.camY;
    const cos = Math.cos(this.cameraAngle);
    const sin = Math.sin(this.cameraAngle);
    const rx = dx * cos - dy * sin;
    const ry = dx * sin + dy * cos;

    const scale = this.tileSize * this.cameraZoom;
    const sx = this.viewW * 0.5 + rx * scale;
    const sy = this.viewH * 0.5 + ry * scale * this.pitch - wz * scale;
    return { x: sx, y: sy, depth: ry };
  }

  screenToWorld(sx, sy) {
    const scale = this.tileSize * this.cameraZoom;
    const rx = (sx - this.viewW * 0.5) / scale;
    const ry = (sy - this.viewH * 0.5) / (scale * this.pitch);
    const cos = Math.cos(-this.cameraAngle);
    const sin = Math.sin(-this.cameraAngle);
    const dx = rx * cos - ry * sin;
    const dy = rx * sin + ry * cos;
    return { x: Math.round(this.camX + dx), y: Math.round(this.camY + dy) };
  }

  pickAt(sx, sy) {
    // Check entities in reverse draw order (front-most first)
    for (let i = this.entityHitboxes.length - 1; i >= 0; i--) {
      const hb = this.entityHitboxes[i];
      if (sx >= hb.x - hb.w / 2 && sx <= hb.x + hb.w / 2 && sy >= hb.y - hb.h && sy <= hb.y + 8) {
        return hb;
      }
    }
    const tile = this.screenToWorld(sx, sy);
    const map = this.engine.map;
    if (tile.x >= 0 && tile.y >= 0 && tile.x < map.width && tile.y < map.height) {
      return { kind: 'tile', x: tile.x, y: tile.y, label: 'Walk here' };
    }
    return null;
  }

  getInterpPos(entity) {
    const t = this.engine.tickProgress;
    return {
      x: entity.prevX + (entity.x - entity.prevX) * t,
      y: entity.prevY + (entity.y - entity.prevY) * t,
    };
  }

  render(dt) {
    this.time += dt;
    this.dt = dt;
    this.resize();
    // While the camera turns or zooms, models are drawn directly instead of being pre-drawn every frame
    this.cameraMoving = this.cameraAngle !== this.lastAngle || this.cameraZoom !== this.lastZoom;
    this.lastAngle = this.cameraAngle;
    this.lastZoom = this.cameraZoom;

    const eng = this.engine;
    const map = eng.map;
    const pPos = this.getInterpPos(eng.player);

    // Snap camera immediately on map changes, smoothly track otherwise
    if (this.lastMapId !== eng.currentMapId) {
      this.lastMapId = eng.currentMapId;
      this.sprites.clear();
      this.camX = pPos.x;
      this.camY = pPos.y;
    } else {
      this.camX += (pPos.x - this.camX) * Math.min(1, dt * 12);
      this.camY += (pPos.y - this.camY) * Math.min(1, dt * 12);
    }

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Background sky / void color by zone ambient
    const bgColors = {
      day: '#2c3d23',
      swamp: '#1a211c',
      crypt: '#0b0c0e',
      catacombs: '#08090c',
      cavern: '#0d0a09',
    };
    ctx.fillStyle = bgColors[map.ambient] || '#121417';
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    // Apply Barrows chest collapse screen shake!
    if (eng.screenShake > 0) {
      const mag = eng.screenShake * 4.5;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    // 1. Draw visible terrain tiles
    const visibleRadius = Math.ceil(Math.max(this.viewW, this.viewH) / (this.tileSize * this.cameraZoom * 0.85)) + 3;
    const minX = Math.max(0, Math.floor(this.camX - visibleRadius));
    const maxX = Math.min(map.width - 1, Math.ceil(this.camX + visibleRadius));
    const minY = Math.max(0, Math.floor(this.camY - visibleRadius));
    const maxY = Math.min(map.height - 1, Math.ceil(this.camY + visibleRadius));

    // Sort tiles back-to-front by rotated depth
    const tileList = [];
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const sc = this.worldToScreen(x, y, 0);
        if (sc.x < -90 || sc.x > this.viewW + 90 || sc.y < -90 || sc.y > this.viewH + 110) continue;
        tileList.push({ x, y, tile: map.tiles[y][x], depth: sc.depth });
      }
    }
    tileList.sort((a, b) => a.depth - b.depth);

    for (const t of tileList) {
      this.drawTile(ctx, t.x, t.y, t.tile, map.ambient);
    }

    // Destination tile highlight (classic OSRS subtle yellow tile outline)
    if (eng.player.path.length > 0) {
      const dest = eng.player.path[eng.player.path.length - 1];
      this.drawTileOutline(ctx, dest.x, dest.y, 'rgba(255, 232, 74, 0.7)');
    }

    // 2. Collect all 3D drawables (walls, objects, ground items, NPCs, player) & depth-sort!
    const drawables = [];
    this.entityHitboxes = [];

    // 3D Wall blocks & Fences
    for (const t of tileList) {
      if (t.tile === TILE.WALL || t.tile === TILE.CRYPT_WALL || t.tile === TILE.FENCE) {
        drawables.push({
          depth: t.depth,
          draw: () => this.drawWallBlock(ctx, t.x, t.y, t.tile, map.ambient)
        });
      }
    }

    // World Objects
    for (const obj of map.objects) {
      const sc = this.worldToScreen(obj.x, obj.y, 0);
      if (sc.x < -100 || sc.x > this.viewW + 100 || sc.y < -100 || sc.y > this.viewH + 120) continue;
      drawables.push({
        depth: sc.depth + (obj.type === 'mound' ? -0.15 : 0.05),
        draw: () => this.drawObject(ctx, obj, sc)
      });
    }

    // Ground Items
    for (const gi of eng.groundItems) {
      const sc = this.worldToScreen(gi.x, gi.y, 0.06);
      drawables.push({
        depth: sc.depth + 0.02,
        draw: () => this.drawGroundItem(ctx, gi, sc)
      });
    }

    // NPCs
    for (const npc of eng.npcs) {
      if (!npc.alive) continue;
      const nPos = this.getInterpPos(npc);
      const sc = this.worldToScreen(nPos.x, nPos.y, 0);
      drawables.push({
        depth: sc.depth + 0.1,
        draw: () => this.drawNpc(ctx, npc, sc)
      });
    }

    // Player
    const pSc = this.worldToScreen(pPos.x, pPos.y, 0);
    drawables.push({
      depth: pSc.depth + 0.12,
      draw: () => this.drawPlayer(ctx, pSc)
    });

    drawables.sort((a, b) => a.depth - b.depth);
    for (const d of drawables) d.draw();

    // 3. Projectiles
    for (const pr of eng.projectiles) {
      if (pr.progress < 0) continue;
      const wx = pr.fromX + (pr.toX - pr.fromX) * pr.progress;
      const wy = pr.fromY + (pr.toY - pr.fromY) * pr.progress;
      const arcZ = 0.65 + Math.sin(pr.progress * Math.PI) * 0.35;
      const sc = this.worldToScreen(wx, wy, arcZ);
      ctx.save();
      if (pr.isArrow) {
        const scTo = this.worldToScreen(pr.toX, pr.toY, 0.6);
        const ang = Math.atan2(scTo.y - sc.y, scTo.x - sc.x);
        ctx.translate(sc.x, sc.y);
        ctx.rotate(ang);
        ctx.strokeStyle = pr.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-10, 0);
        ctx.lineTo(10, 0);
        ctx.stroke();
        ctx.fillStyle = '#d4f0ff';
        ctx.beginPath();
        ctx.moveTo(12, 0);
        ctx.lineTo(6, -3);
        ctx.lineTo(6, 3);
        ctx.closePath();
        ctx.fill();
      } else {
        const grad = ctx.createRadialGradient(sc.x, sc.y, 1, sc.x, sc.y, 12);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.45, pr.color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(sc.x, sc.y, 12, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 4. Particles (level-up fireworks, teleports, rubble)
    for (const pt of eng.particles) {
      const sc = this.worldToScreen(pt.x, pt.y, pt.z);
      ctx.globalAlpha = Math.max(0, pt.life);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(sc.x, sc.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 5. Atmospheric Crypt / Swamp Darkness Vignette
    if (map.isUnderground) {
      const pLight = this.worldToScreen(pPos.x, pPos.y, 0.5);
      const rad = Math.max(220, this.viewW * 0.34);
      const vig = ctx.createRadialGradient(pLight.x, pLight.y, rad * 0.32, pLight.x, pLight.y, rad * 1.45);
      vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vig.addColorStop(0.65, 'rgba(5, 8, 7, 0.42)');
      vig.addColorStop(1, 'rgba(2, 4, 4, 0.88)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    } else if (map.ambient === 'swamp') {
      const vig = ctx.createRadialGradient(this.viewW / 2, this.viewH / 2, this.viewW * 0.25, this.viewW / 2, this.viewH / 2, this.viewW * 0.72);
      vig.addColorStop(0, 'rgba(20, 38, 28, 0.04)');
      vig.addColorStop(1, 'rgba(8, 16, 12, 0.42)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    }

    // 6. Click Cross Markers (Yellow / Red X)
    for (const cm of eng.clickMarkers) {
      const sc = this.worldToScreen(cm.x, cm.y, 0.02);
      const sz = 6 + (1 - cm.life) * 8;
      ctx.save();
      ctx.globalAlpha = cm.life;
      ctx.strokeStyle = cm.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(sc.x - sz, sc.y - sz * 0.6);
      ctx.lineTo(sc.x + sz, sc.y + sz * 0.6);
      ctx.moveTo(sc.x + sz, sc.y - sz * 0.6);
      ctx.lineTo(sc.x - sz, sc.y + sz * 0.6);
      ctx.stroke();
      ctx.restore();
    }

    // 7. Classic OSRS Hit Splats
    for (const sp of eng.splats) {
      const sc = this.worldToScreen(sp.x, sp.y, 0.85 + sp.yOffset + (1 - sp.life) * 0.22);
      ctx.save();
      ctx.globalAlpha = Math.min(1, sp.life * 1.6);
      // Spiky splat shape
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      for (let i = 0; i < 12; i++) {
        const ang = (Math.PI * 2 * i) / 12;
        const r = i % 2 === 0 ? 15 : 10;
        const px = sc.x + Math.cos(ang) * r;
        const py = sc.y + Math.sin(ang) * r;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#000';
      ctx.fillText(sp.val, sc.x + 1, sc.y + 1);
      ctx.fillStyle = '#fff';
      ctx.fillText(sp.val, sc.x, sc.y);
      ctx.restore();
    }

    // 8. Floating XP Drops, just left of the orbs and minimap so they are not hidden under them
    let xpBaseY = 92;
    const xpRight = eng.xpDrops.length > 0 ? this.hudTopRight.getBoundingClientRect().left - 14 : 0;
    for (const xd of eng.xpDrops) {
      const y = xpBaseY - (1 - xd.life) * 58;
      ctx.save();
      ctx.globalAlpha = Math.min(1, xd.life * 1.8);
      ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'right';
      const label = `+${xd.amount} ${xd.skill.charAt(0).toUpperCase() + xd.skill.slice(1)} XP`;
      const x = xpRight;
      ctx.fillStyle = '#000';
      ctx.fillText(label, x + 1, y + 1);
      ctx.fillStyle = '#ffe566';
      ctx.fillText(label, x, y);
      ctx.restore();
      xpBaseY += 18;
    }

    // 9. Spooky Barrows Underground Face Flash (iconic OSRS prayer drain!)
    if (eng.barrowsFlash.alpha > 0) {
      this.drawBarrowsFaceFlash(ctx, eng.barrowsFlash.alpha, eng.barrowsFlash.brother);
    }

    // 10. Level-Up Celebratory Banner
    if (eng.levelUpBanner) {
      const b = eng.levelUpBanner;
      const bw = 340, bh = 58;
      const bx = (this.viewW - bw) / 2;
      const by = 46;
      ctx.save();
      ctx.globalAlpha = Math.min(1, b.timer);
      ctx.fillStyle = 'rgba(28, 22, 14, 0.92)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = '#d4af37';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(bx, by, bw, bh);
      ctx.textAlign = 'center';
      ctx.font = 'bold 16px Georgia, serif';
      ctx.fillStyle = '#ffd94a';
      ctx.fillText(`Congratulations! ${b.skill} Level ${b.level}!`, this.viewW / 2, by + 26);
      ctx.font = '12px "Trebuchet MS", sans-serif';
      ctx.fillStyle = '#e8dec8';
      ctx.fillText(`You have advanced a ${b.skill} level!`, this.viewW / 2, by + 45);
      ctx.restore();
    }

    ctx.restore();

    // Render rotating Minimap
    this.renderMinimap(pPos);
  }

  getTileCorners(x, y, z = 0) {
    return [
      this.worldToScreen(x - 0.5, y - 0.5, z),
      this.worldToScreen(x + 0.5, y - 0.5, z),
      this.worldToScreen(x + 0.5, y + 0.5, z),
      this.worldToScreen(x - 0.5, y + 0.5, z),
    ];
  }

  drawPoly(ctx, pts, fill, stroke = null, lineWidth = 1) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth; ctx.stroke(); }
  }

  drawTile(ctx, x, y, tile, ambient) {
    const hash = ((x * 73856093) ^ (y * 19349663)) & 255;
    const shade = (hash % 15) - 7;
    const z = tile === TILE.MOUND ? 0.14 : 0;
    const pts = this.getTileCorners(x, y, z);

    let fill = '#4c7a34';
    let stroke = 'rgba(0,0,0,0.08)';
    switch (tile) {
      case TILE.GRASS:
        fill = `rgb(${76 + shade}, ${118 + shade}, ${50 + Math.floor(shade / 2)})`;
        break;
      case TILE.PATH:
        fill = ambient === 'swamp'
          ? `rgb(${78 + shade}, ${72 + shade}, ${60 + shade})`
          : `rgb(${138 + shade}, ${124 + shade}, ${96 + shade})`;
        break;
      case TILE.STONE:
        fill = `rgb(${112 + shade}, ${110 + shade}, ${106 + shade})`;
        stroke = 'rgba(0,0,0,0.18)';
        break;
      case TILE.DARK_FLOOR:
        fill = `rgb(${64 + shade}, ${60 + shade}, ${66 + shade})`;
        stroke = 'rgba(0,0,0,0.22)';
        break;
      case TILE.BRIDGE:
        fill = `rgb(${122 + shade}, ${84 + shade}, ${48 + shade})`;
        stroke = 'rgba(40,22,8,0.35)';
        break;
      case TILE.WATER: {
        const wave = Math.round(Math.sin(this.time * 2.5 + x * 0.7 + y * 0.5) * 10);
        fill = ambient === 'swamp'
          ? `rgb(${30 + wave}, ${54 + wave}, ${42 + wave})`
          : `rgb(${38 + wave}, ${98 + wave}, ${152 + wave})`;
        stroke = 'rgba(255,255,255,0.06)';
        break;
      }
      case TILE.SWAMP:
        fill = `rgb(${44 + shade}, ${58 + shade}, ${42 + shade})`;
        break;
      case TILE.MOUND:
        fill = `rgb(${66 + shade}, ${56 + shade}, ${42 + shade})`;
        stroke = 'rgba(0,0,0,0.2)';
        break;
      case TILE.CRYPT_FLOOR:
        fill = `rgb(${54 + shade}, ${56 + shade}, ${54 + shade})`;
        stroke = 'rgba(0,0,0,0.32)';
        break;
      case TILE.WALL:
      case TILE.CRYPT_WALL:
        fill = '#2c2c2c';
        break;
      case TILE.FENCE:
        fill = ambient === 'swamp' ? '#2f3d2d' : '#4a7532';
        break;
    }

    this.drawPoly(ctx, pts, fill, stroke, 0.7);
  }

  drawTileOutline(ctx, x, y, color) {
    const pts = this.getTileCorners(x, y, 0.03);
    this.drawPoly(ctx, pts, null, color, 2);
  }

  drawWallBlock(ctx, x, y, tile, ambient) {
    const isFence = tile === TILE.FENCE;
    if (isFence && ambient !== 'swamp') {
      const { tiles } = this.engine.map;
      const links = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => tiles[y + dy]?.[x + dx] === TILE.FENCE);
      this.drawStill(ctx, `fence_${x}_${y}`, '', this.worldToScreen(x, y), 0, (m) => buildFence(m, links));
      return;
    }
    const h = isFence ? 0.38 : (tile === TILE.CRYPT_WALL ? 1.15 : 1.05);
    const bot = this.getTileCorners(x, y, 0);
    const top = this.getTileCorners(x, y, h);

    const topCol = isFence
      ? '#636863'
      : (tile === TILE.CRYPT_WALL ? '#3a3d3c' : '#85827c');
    const side1Col = isFence
      ? '#464a46'
      : (tile === TILE.CRYPT_WALL ? '#262928' : '#63605b');
    const side2Col = isFence
      ? '#363a36'
      : (tile === TILE.CRYPT_WALL ? '#1d201f' : '#4f4c48');

    // Draw visible side faces (any face pointing downward on screen)
    const { tiles } = this.engine.map;
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      const [dx, dy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][i];
      if (tiles[y + dy]?.[x + dx] === tile) continue; // covered by the next block
      // Edge cross-product check for front-facing sides
      const cross = (bot[j].x - bot[i].x) * (top[i].y - bot[i].y) - (bot[j].y - bot[i].y) * (top[i].x - bot[i].x);
      if (cross > 0) {
        this.drawPoly(ctx, [bot[i], bot[j], top[j], top[i]], i % 2 === 0 ? side1Col : side2Col, 'rgba(0,0,0,0.35)', 0.8);
        this.drawMasonry(ctx, bot[i], bot[j], top[i], top[j], isFence ? 2 : 4);
      }
    }
    this.drawPoly(ctx, top, topCol, 'rgba(0,0,0,0.4)', 0.8);
  }

  // Mortar lines for one wall face, given its bottom and top corners
  drawMasonry(ctx, botA, botB, topA, topB, courses) {
    const at = (u, v) => [
      botA.x + (botB.x - botA.x) * u + (topA.x - botA.x) * v,
      botA.y + (botB.y - botA.y) * u + (topA.y - botA.y) * v,
    ];
    ctx.beginPath();
    for (let row = 0; row < courses; row++) {
      if (row > 0) {
        ctx.moveTo(...at(0, row / courses));
        ctx.lineTo(...at(1, row / courses));
      }
      for (const u of row % 2 ? [0.25, 0.75] : [0.5]) {
        ctx.moveTo(...at(u, row / courses));
        ctx.lineTo(...at(u, (row + 1) / courses));
      }
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // === MODELS ===
  modelScale() {
    return this.tileSize * this.cameraZoom;
  }

  // First height seen for a model, so that tags and bars do not bob with its animation
  modelHeight(key, mesh) {
    if (!this.heights.has(key)) {
      let top = 0;
      for (const f of mesh.faces) for (const p of f.p) top = Math.max(top, p[2]);
      this.heights.set(key, top);
    }
    return this.heights.get(key);
  }

  // Draws a model that only changes with `state`. It is drawn once per camera view and then copied.
  // Returns its height in tiles.
  drawStill(ctx, id, state, sc, facing, build) {
    let sprite = this.sprites.get(id);
    if (!sprite || sprite.state !== state) {
      const mesh = new Mesh();
      build(mesh);
      sprite = { state, mesh, canvas: null };
      this.sprites.set(id, sprite);
    }
    const scale = this.modelScale();
    const angle = this.cameraAngle + facing;
    const height = this.modelHeight(`${id}|${state}`, sprite.mesh);
    if (this.cameraMoving) {
      sprite.canvas = null;
      drawMesh(ctx, sprite.mesh, sc, scale, this.pitch, angle);
      return height;
    }
    if (!sprite.canvas || sprite.dpr !== this.dpr) {
      const canvas = document.createElement('canvas');
      sprite.halfW = Math.ceil(scale * 1.1);
      sprite.up = Math.ceil(scale * (height + 0.7));
      canvas.width = sprite.halfW * 2 * this.dpr;
      canvas.height = (sprite.up + Math.ceil(scale * 0.7)) * this.dpr;
      const c = canvas.getContext('2d');
      c.scale(this.dpr, this.dpr);
      drawMesh(c, sprite.mesh, { x: sprite.halfW, y: sprite.up }, scale, this.pitch, angle);
      sprite.canvas = canvas;
      sprite.dpr = this.dpr;
    }
    const snap = (v) => Math.round(v * this.dpr) / this.dpr;
    ctx.drawImage(sprite.canvas, snap(sc.x - sprite.halfW), snap(sc.y - sprite.up), sprite.canvas.width / this.dpr, sprite.canvas.height / this.dpr);
    return height;
  }

  drawShadow(ctx, sc, radius) {
    const r = radius * this.modelScale();
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath();
    ctx.ellipse(sc.x, sc.y, r, r * this.pitch, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  drawGlow(ctx, x, y, radius, color) {
    const grad = ctx.createRadialGradient(x, y, radius * 0.1, x, y, radius);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Works out how a character is turned, where it is in its stride and how far through an attack
  trackMotion(entity, facing) {
    const pos = this.getInterpPos(entity);
    let mo = this.motions.get(entity);
    if (!mo) {
      mo = { facing, phase: 0, x: pos.x, y: pos.y, anim: null, animStart: 0 };
      this.motions.set(entity, mo);
    }
    const dx = entity.x - entity.prevX;
    const dy = entity.y - entity.prevY;
    const moving = dx !== 0 || dy !== 0;
    const run = Math.max(Math.abs(dx), Math.abs(dy)) > 1;

    const target = moving ? Math.atan2(dy, dx) : facing;
    const diff = Math.atan2(Math.sin(target - mo.facing), Math.cos(target - mo.facing));
    mo.facing += diff * Math.min(1, this.dt * 14);

    const step = Math.hypot(pos.x - mo.x, pos.y - mo.y);
    if (moving && step < 1) mo.phase += (step * Math.PI * 2) / (run ? 2.1 : 1.2);
    mo.x = pos.x;
    mo.y = pos.y;

    if (entity.anim && entity.anim !== mo.anim) mo.animStart = this.time;
    mo.anim = entity.anim || mo.anim;
    const p = (this.time - mo.animStart) / ATTACK_SECONDS;
    const act = mo.anim && p < 1 ? { type: mo.anim.type, p } : null;
    return { facing: mo.facing, walk: moving ? mo.phase : null, run, act, time: this.time };
  }

  objectState(obj) {
    const spent = obj.respawnTick > this.engine.tickCount;
    return {
      chopped: spent,
      mined: spent,
      killed: obj.type === 'mound' && this.engine.barrows.killed[obj.brother],
      looted: obj.type === 'barrows_chest' && this.engine.barrows.chestLootedThisRun,
    };
  }

  objectFacing(obj) {
    if (obj.type === 'crypt_door' && obj.axis === 'x') return 0;
    if (obj.type === 'guide' || obj.type === 'slayer_master') {
      const { x, y } = this.engine.player;
      if (Math.hypot(x - obj.x, y - obj.y) < 5) return Math.atan2(y - obj.y, x - obj.x);
    }
    return SOUTH;
  }

  objectTag(obj, state) {
    switch (obj.type) {
      case 'portal':
        return obj.dest === 'barrows' ? ['Barrows Portal', '#d8a6ff'] : ['Lumbridge Portal', '#8cd4ff'];
      case 'fishing_spot':
        return [obj.fishType === 'trout' ? 'Trout' : 'Shrimp', '#8ad6ff'];
      case 'mound':
        return [obj.name.replace("'s Mound", '') + (state.killed ? ' ✓' : ''), state.killed ? '#6eff8a' : '#ffe27a'];
      case 'ladder':
        return [obj.label, '#a8d8ff'];
      case 'barrows_chest':
        return [state.looted ? 'Chest (Looted)' : 'Barrows Chest', '#ffe152'];
      default:
        return OBJECT_TAGS[obj.type];
    }
  }

  drawObject(ctx, obj, sc) {
    const scale = this.modelScale();
    const state = this.objectState(obj);
    const facing = this.objectFacing(obj);

    if (obj.type === 'fishing_spot') {
      ctx.strokeStyle = 'rgba(200, 240, 255, 0.75)';
      ctx.lineWidth = 1.6;
      for (const offset of [0, 0.5]) {
        const t = (this.time * 0.6 + obj.x * 0.3 + offset) % 1;
        ctx.globalAlpha = 1 - t;
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y, scale * (0.1 + t * 0.32), scale * (0.1 + t * 0.32) * this.pitch, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else if (obj.type !== 'mound' && obj.type !== 'crypt_door') {
      const wide = obj.type.includes('tree') && !state.chopped ? 0.5 : 0.42;
      this.drawShadow(ctx, sc, obj.type === 'guide' || obj.type === 'slayer_master' ? 0.27 : wide);
    }
    if (obj.type === 'brazier') this.drawGlow(ctx, sc.x, sc.y - scale * 0.65, scale * (0.85 + Math.sin(this.time * 9 + obj.x) * 0.05), 'rgba(70, 230, 140, 0.5)');
    if (obj.type === 'furnace' || obj.type === 'range') this.drawGlow(ctx, sc.x, sc.y - scale * 0.1, scale * 0.95, 'rgba(255, 130, 40, 0.28)');
    if (obj.type === 'portal') this.drawGlow(ctx, sc.x, sc.y - scale * 0.55, scale * 1.05, obj.dest === 'barrows' ? 'rgba(160, 90, 255, 0.4)' : 'rgba(90, 170, 255, 0.4)');
    if (obj.type === 'barrows_chest' && !state.looted) this.drawGlow(ctx, sc.x, sc.y - scale * 0.35, scale * 1.2, 'rgba(255, 215, 80, 0.5)');

    let height;
    if (isAnimated(obj.type)) {
      const mesh = new Mesh();
      buildScenery(mesh, obj, { ...state, time: this.time });
      drawMesh(ctx, mesh, sc, scale, this.pitch, this.cameraAngle + facing);
      height = obj.type === 'fishing_spot' ? 0.4 : this.modelHeight(obj.type, mesh);
    } else {
      const key = Object.keys(state).filter(k => state[k]).join();
      height = this.drawStill(ctx, obj.id, key, sc, facing, (m) => buildScenery(m, obj, state));
    }

    const tag = this.objectTag(obj, state);
    if (tag) this.drawFloatingTag(ctx, sc.x, sc.y - height * scale - 10, tag[0], tag[1]);

    if (obj.type === 'brazier') return;
    const wide = ['shop', 'mound', 'fountain', 'sarcophagus', 'barrows_chest', 'lair_gate', 'altar'].includes(obj.type);
    this.entityHitboxes.push({
      kind: 'object',
      obj,
      x: sc.x,
      y: sc.y,
      w: scale * (wide ? 1.1 : 0.8),
      h: Math.max(scale * 0.4, height * scale),
      label: `${obj.action} ${obj.name}`
    });
  }

  drawGroundItem(ctx, gi, sc) {
    const def = ITEMS[gi.itemId];
    const size = this.modelScale() * 0.56;
    this.drawShadow(ctx, sc, 0.2);
    const icon = itemCanvas(gi.itemId);
    if (icon) ctx.drawImage(icon, sc.x - size / 2, sc.y - size * 0.72, size, size);

    this.entityHitboxes.push({
      kind: 'ground_item',
      gi,
      x: sc.x,
      y: sc.y + 2,
      w: size,
      h: size * 0.85,
      label: `Take ${def?.name || gi.itemId}${gi.count > 1 ? ` (${gi.count})` : ''}`
    });
  }

  drawNpc(ctx, npc, sc) {
    const def = npc.def;
    const scale = this.modelScale() * CHARACTER_SCALE * (def.size || 1);
    const motion = this.trackMotion(npc, npc.facing);
    if (motion.act && def.style !== 'melee') motion.act.type = def.style;

    const mesh = new Mesh();
    buildNpc(mesh, npc.monsterId, motion);
    const height = this.modelHeight(npc.monsterId, mesh) * scale;
    const width = def.isDragon ? 1.7 : def.isQuadruped ? 0.85 : 0.65;

    // Spectral aura for Barrows Brothers!
    if (def.isBrother) this.drawGlow(ctx, sc.x, sc.y - height * 0.5, height * 0.8, 'rgba(98, 255, 190, 0.4)');
    this.drawShadow(ctx, sc, (def.size || 1) * (def.isDragon ? 0.75 : def.isQuadruped ? 0.36 : 0.26));

    // Ice Burst: the body frosts over and ice grows around the feet
    const frozen = npc.freezeTicks > 0;
    if (frozen) {
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9;
        const r = width * 0.42;
        mesh.limb([Math.cos(a) * r, Math.sin(a) * r, 0], [Math.cos(a) * r * 1.25, Math.sin(a) * r * 1.25, 0.24 + (i % 3) * 0.12], 0.1, 0.004, i % 2 ? '#a9ecff' : '#d8f8ff', { sides: 5 });
      }
    }
    const tint = frozen ? { tint: '#8fe0ff', tintAmount: 0.55 } : def.isBrother ? { tint: '#5fd6a0', tintAmount: 0.14 } : {};
    drawMesh(ctx, mesh, sc, scale, this.pitch, this.cameraAngle + motion.facing, tint);

    // HP Bar (when in combat or damaged)
    if (npc.hp < npc.maxHp || npc.inCombatTicks > 0 || def.isBrother) {
      this.drawHpBar(ctx, sc.x, sc.y - height - 12, npc.hp, npc.maxHp);
    }

    // Overhead battle cry
    if (npc.overheadText) {
      this.drawFloatingTag(ctx, sc.x, sc.y - height - 20, npc.overheadText, '#ffea3b');
    }

    this.entityHitboxes.push({
      kind: 'npc',
      npc,
      x: sc.x,
      y: sc.y,
      w: width * scale,
      h: height,
      label: `Attack ${def.name} (level-${def.combatLevel})`
    });
  }

  // The tool, target and swing for whatever skill the player is training, or null
  skillAction() {
    const { player, map } = this.engine;
    const sk = player.skilling;
    const action = sk && SKILL_ACTIONS[sk.type];
    if (!action) return null;
    const toolId = this.engine.hasTool(action.tools);
    const distance = (o) => Math.hypot(o.x - player.x, o.y - player.y);
    const target = sk.objId
      ? map.objects.find(o => o.id === sk.objId)
      : map.objects.filter(o => o.type === action.station).sort((a, b) => distance(a) - distance(b))[0];
    return {
      tool: toolId ? this.toolLook(toolId) : null,
      facing: target ? Math.atan2(target.y - player.y, target.x - player.x) : player.facing,
      act: { type: action.type, p: (this.time / action.seconds) % 1 },
    };
  }

  toolLook(itemId) {
    const it = ITEMS[itemId];
    return { kind: it.icon, color: it.color, id: itemId };
  }

  drawPlayer(ctx, sc) {
    const p = this.engine.player;
    const scale = this.modelScale() * CHARACTER_SCALE;

    const skill = this.skillAction();
    const motion = this.trackMotion(p, skill ? skill.facing : p.facing);
    let tool = null;
    if (skill) {
      tool = skill.tool;
      if (motion.walk === null) motion.act = skill.act;
    } else if (motion.act?.type === 'dig') {
      tool = this.toolLook('spade');
    }

    this.drawShadow(ctx, sc, 0.27);
    const mesh = new Mesh();
    humanoid(mesh, playerLook(p.equipment, tool), motion);
    drawMesh(ctx, mesh, sc, scale, this.pitch, this.cameraAngle + motion.facing);

    // Player HP bar when in combat or damaged
    const top = sc.y - PLAYER_HEIGHT * scale;
    const maxHp = this.engine.getBaseLevel('hitpoints');
    if (p.hp < maxHp || p.inCombatTicks > 0) {
      this.drawHpBar(ctx, sc.x, top - 10, p.hp, maxHp);
    }

    // Overhead Protection Prayer Icon!
    const overhead = PRAYERS.find(pr => pr.overhead && p.activePrayers.has(pr.id))?.overhead;
    if (overhead) this.drawOverhead(ctx, sc.x, top - 26, overhead);
  }

  // White disc with a sword, a rune star or an arrow
  drawOverhead(ctx, x, y, style) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#f4f1e6';
    ctx.strokeStyle = '#2a2115';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.lineJoin = 'round';
    ctx.lineWidth = 1;
    const shape = (color, pts) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    };
    if (style === 'magic') {
      shape('#3f7be0', Array.from({ length: 10 }, (_, i) => {
        const r = i % 2 ? 3.6 : 8.5;
        return [Math.sin(i * Math.PI / 5) * r, -Math.cos(i * Math.PI / 5) * r];
      }));
    } else if (style === 'ranged') {
      ctx.rotate(Math.PI / 4);
      shape('#4aa53c', [[0, -9], [4, -3], [1.3, -3], [1.3, 5], [3.4, 8.5], [0, 6.5], [-3.4, 8.5], [-1.3, 5], [-1.3, -3], [-4, -3]]);
    } else {
      ctx.rotate(Math.PI / 4);
      shape('#b9c0c8', [[0, -9.5], [2, -7], [2, 3], [-2, 3], [-2, -7]]);
      shape('#d9ae3c', [[-4.6, 3], [4.6, 3], [4.6, 5], [-4.6, 5]]);
      shape('#7a5230', [[-1.2, 5], [1.2, 5], [1.2, 9], [-1.2, 9]]);
    }
    ctx.restore();
  }

  drawHpBar(ctx, cx, cy, hp, maxHp) {
    const w = 34, h = 5;
    const pct = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
    ctx.fillStyle = '#b81d1d';
    ctx.fillRect(cx - w / 2, cy, w, h);
    ctx.fillStyle = '#2bd44a';
    ctx.fillRect(cx - w / 2, cy, w * pct, h);
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 1;
    ctx.strokeRect(cx - w / 2, cy, w, h);
  }

  drawFloatingTag(ctx, x, y, text, color = '#fff') {
    ctx.save();
    ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.85)';
    ctx.fillText(text, x + 1, y + 1);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  drawBarrowsFaceFlash(ctx, alpha, brother) {
    ctx.save();
    ctx.globalAlpha = alpha * 0.62;
    const cx = this.viewW * 0.5;
    const cy = this.viewH * 0.45;
    const r = Math.min(this.viewW, this.viewH) * 0.28;

    this.drawGlow(ctx, cx, cy, r * 1.3, 'rgba(110, 255, 180, 0.7)');

    // The brother's own face, straight on and far too close
    const mesh = new Mesh();
    buildNpc(mesh, brother, { walk: null, run: false, act: null, time: this.time });
    const top = this.modelHeight(brother, mesh);
    mesh.faces = mesh.faces.filter(f => f.c[2] > top * 0.72 && Math.hypot(f.c[0], f.c[1]) < 0.3);
    const scale = r * 3.4;
    // Drawn solid on its own canvas first, so that fading it does not show the head inside the helm
    const face = document.createElement('canvas');
    face.width = face.height = Math.ceil(r * 4);
    drawMesh(face.getContext('2d'), mesh, { x: r * 2, y: r * 2 + top * 0.86 * scale }, scale, 0.12, SOUTH, { tint: '#5fe0a0', tintAmount: 0.4 });
    ctx.drawImage(face, cx - r * 2, cy - r * 2);
    ctx.restore();
  }

  renderMinimap(pPos) {
    const mctx = this.mctx;
    const w = this.miniCanvas.width;
    const h = this.miniCanvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const rad = w / 2 - 2;
    const map = this.engine.map;
    const scale = 4.6;

    mctx.clearRect(0, 0, w, h);
    mctx.save();
    mctx.beginPath();
    mctx.arc(cx, cy, rad, 0, Math.PI * 2);
    mctx.clip();

    mctx.fillStyle = map.isUnderground ? '#08090a' : '#1b2618';
    mctx.fillRect(0, 0, w, h);

    // Rotate minimap to match camera
    mctx.translate(cx, cy);
    mctx.rotate(this.cameraAngle);

    // Draw map tiles relative to player
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const dx = (x - pPos.x) * scale;
        const dy = (y - pPos.y) * scale;
        if (dx * dx + dy * dy > (rad + 10) * (rad + 10)) continue;
        const t = map.tiles[y][x];
        switch (t) {
          case TILE.GRASS: mctx.fillStyle = '#4f7a36'; break;
          case TILE.PATH: mctx.fillStyle = '#a3906a'; break;
          case TILE.STONE: mctx.fillStyle = '#8a8884'; break;
          case TILE.WATER: mctx.fillStyle = '#2d72ad'; break;
          case TILE.WALL:
          case TILE.CRYPT_WALL: mctx.fillStyle = '#202224'; break;
          case TILE.BRIDGE: mctx.fillStyle = '#8c5d32'; break;
          case TILE.SWAMP: mctx.fillStyle = '#334232'; break;
          case TILE.MOUND: mctx.fillStyle = '#756248'; break;
          case TILE.CRYPT_FLOOR: mctx.fillStyle = '#4c4f4d'; break;
          case TILE.DARK_FLOOR: mctx.fillStyle = '#4a4550'; break;
          case TILE.FENCE: mctx.fillStyle = '#57422a'; break;
          default: mctx.fillStyle = '#444';
        }
        mctx.fillRect(dx - scale / 2, dy - scale / 2, scale + 0.5, scale + 0.5);
      }
    }

    // Highlight key objects (bank, altar, portal, chest, mounds)
    for (const obj of map.objects) {
      const dx = (obj.x - pPos.x) * scale;
      const dy = (obj.y - pPos.y) * scale;
      if (obj.type === 'bank' || obj.type === 'barrows_chest') {
        mctx.fillStyle = '#ffd94a';
        mctx.fillRect(dx - 3, dy - 3, 6, 6);
      } else if (obj.type === 'rock') {
        mctx.fillStyle = ORES[obj.ore].color;
        mctx.fillRect(dx - 2, dy - 2, 4, 4);
      } else if (['portal', 'sarcophagus', 'ladder', 'lair_gate'].includes(obj.type)) {
        mctx.fillStyle = '#b966ff';
        mctx.fillRect(dx - 2.5, dy - 2.5, 5, 5);
      } else if (obj.type === 'altar') {
        mctx.fillStyle = '#66e0ff';
        mctx.fillRect(dx - 2.5, dy - 2.5, 5, 5);
      }
    }

    // Ground items (red dots)
    mctx.fillStyle = '#ff3b3b';
    for (const gi of this.engine.groundItems) {
      const dx = (gi.x - pPos.x) * scale;
      const dy = (gi.y - pPos.y) * scale;
      mctx.fillRect(dx - 1.5, dy - 1.5, 3, 3);
    }

    // NPCs (yellow dots)
    mctx.fillStyle = '#ffea3b';
    for (const npc of this.engine.npcs) {
      if (!npc.alive) continue;
      const dx = (npc.x - pPos.x) * scale;
      const dy = (npc.y - pPos.y) * scale;
      mctx.beginPath();
      mctx.arc(dx, dy, npc.def.isBrother ? 3.2 : 2.1, 0, Math.PI * 2);
      mctx.fill();
    }

    // Destination flag
    if (this.engine.player.path.length > 0) {
      const dest = this.engine.player.path[this.engine.player.path.length - 1];
      const dx = (dest.x - pPos.x) * scale;
      const dy = (dest.y - pPos.y) * scale;
      mctx.fillStyle = '#ff2b2b';
      mctx.beginPath();
      mctx.arc(dx, dy, 3, 0, Math.PI * 2);
      mctx.fill();
    }

    mctx.restore();

    // Center white player dot
    mctx.fillStyle = '#ffffff';
    mctx.beginPath();
    mctx.arc(cx, cy, 3, 0, Math.PI * 2);
    mctx.fill();
    mctx.strokeStyle = '#000';
    mctx.lineWidth = 1;
    mctx.stroke();
  }
}
