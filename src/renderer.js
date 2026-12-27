// Old School RuneScape Clone — 2.5D Rotatable Canvas Renderer & Minimap

import { TILE } from './world.js';
import { ITEMS, ORES, PRAYERS } from './data.js';

export class GameRenderer {
  constructor(canvas, minimapCanvas, engine) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.miniCanvas = minimapCanvas;
    this.mctx = minimapCanvas.getContext('2d');
    this.engine = engine;
    this.hudTopRight = document.querySelector('.hud-top-right');

    this.cameraAngle = 0.52; // classic slight diagonal OSRS angle
    this.cameraZoom = 1.05;
    this.tileSize = 44;
    this.pitch = 0.62; // vertical foreshortening for 2.5D look

    this.camX = engine.player.x;
    this.camY = engine.player.y;
    this.time = 0;

    // Hitboxes populated each frame for exact hover/click picking
    this.entityHitboxes = [];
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
    this.resize();

    const eng = this.engine;
    const map = eng.map;
    const pPos = this.getInterpPos(eng.player);

    // Snap camera immediately on map changes, smoothly track otherwise
    if (this.lastMapId !== eng.currentMapId) {
      this.lastMapId = eng.currentMapId;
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
    const h = isFence ? 0.38 : (tile === TILE.CRYPT_WALL ? 1.15 : 1.05);
    const bot = this.getTileCorners(x, y, 0);
    const top = this.getTileCorners(x, y, h);

    const topCol = isFence
      ? (ambient === 'swamp' ? '#636863' : '#8c6239')
      : (tile === TILE.CRYPT_WALL ? '#3a3d3c' : '#85827c');
    const side1Col = isFence
      ? (ambient === 'swamp' ? '#464a46' : '#694624')
      : (tile === TILE.CRYPT_WALL ? '#262928' : '#63605b');
    const side2Col = isFence
      ? (ambient === 'swamp' ? '#363a36' : '#523418')
      : (tile === TILE.CRYPT_WALL ? '#1d201f' : '#4f4c48');

    // Draw visible side faces (any face pointing downward on screen)
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      // Edge cross-product check for front-facing sides
      const cross = (bot[j].x - bot[i].x) * (top[i].y - bot[i].y) - (bot[j].y - bot[i].y) * (top[i].x - bot[i].x);
      if (cross > 0) {
        this.drawPoly(ctx, [bot[i], bot[j], top[j], top[i]], i % 2 === 0 ? side1Col : side2Col, 'rgba(0,0,0,0.35)', 0.8);
      }
    }
    this.drawPoly(ctx, top, topCol, 'rgba(0,0,0,0.4)', 0.8);
  }

  drawObject(ctx, obj, sc) {
    const z = this.cameraZoom;
    const registerHit = (w, h) => {
      this.entityHitboxes.push({
        kind: 'object',
        obj,
        x: sc.x,
        y: sc.y,
        w: w * z,
        h: h * z,
        label: `${obj.action} ${obj.name}`
      });
    };

    switch (obj.type) {
      case 'tree':
      case 'oak_tree': {
        const chopped = obj.respawnTick > this.engine.tickCount;
        // Trunk / Stump
        ctx.fillStyle = '#5c3c22';
        ctx.fillRect(sc.x - 6 * z, sc.y - (chopped ? 10 : 34) * z, 12 * z, (chopped ? 12 : 34) * z);
        if (!chopped) {
          const isOak = obj.type === 'oak_tree';
          const r = (isOak ? 26 : 21) * z;
          ctx.fillStyle = isOak ? '#2a5c22' : '#347028';
          ctx.beginPath();
          ctx.arc(sc.x, sc.y - 42 * z, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = isOak ? '#3c7a2e' : '#4a8c38';
          ctx.beginPath();
          ctx.arc(sc.x - 5 * z, sc.y - 47 * z, r * 0.72, 0, Math.PI * 2);
          ctx.fill();
        }
        registerHit(36, chopped ? 16 : 64);
        break;
      }

      case 'dead_tree': {
        ctx.strokeStyle = '#3b332c';
        ctx.lineWidth = 4 * z;
        ctx.beginPath();
        ctx.moveTo(sc.x, sc.y);
        ctx.lineTo(sc.x - 2 * z, sc.y - 34 * z);
        ctx.moveTo(sc.x - 2 * z, sc.y - 22 * z);
        ctx.lineTo(sc.x - 16 * z, sc.y - 36 * z);
        ctx.moveTo(sc.x - 2 * z, sc.y - 26 * z);
        ctx.lineTo(sc.x + 14 * z, sc.y - 40 * z);
        ctx.stroke();
        registerHit(26, 44);
        break;
      }

      case 'bank': {
        // Ornate OSRS Bank Chest
        ctx.fillStyle = '#6b4222';
        ctx.fillRect(sc.x - 16 * z, sc.y - 22 * z, 32 * z, 22 * z);
        ctx.strokeStyle = '#d4af37';
        ctx.lineWidth = 2.5 * z;
        ctx.strokeRect(sc.x - 16 * z, sc.y - 22 * z, 32 * z, 22 * z);
        ctx.fillStyle = '#ffd84a';
        ctx.fillRect(sc.x - 3 * z, sc.y - 14 * z, 6 * z, 7 * z);
        this.drawFloatingTag(ctx, sc.x, sc.y - 30 * z, 'Bank', '#ffd94a');
        registerHit(38, 34);
        break;
      }

      case 'altar': {
        ctx.fillStyle = '#cfcac0';
        ctx.fillRect(sc.x - 18 * z, sc.y - 24 * z, 36 * z, 24 * z);
        ctx.fillStyle = '#999286';
        ctx.fillRect(sc.x - 15 * z, sc.y - 16 * z, 30 * z, 16 * z);
        // Golden glowing star symbol
        ctx.fillStyle = '#ffdf4d';
        ctx.beginPath();
        ctx.arc(sc.x, sc.y - 24 * z, 7 * z, 0, Math.PI * 2);
        ctx.fill();
        this.drawFloatingTag(ctx, sc.x, sc.y - 34 * z, 'Altar', '#7ce8ff');
        registerHit(40, 36);
        break;
      }

      case 'range': {
        ctx.fillStyle = '#474340';
        ctx.fillRect(sc.x - 16 * z, sc.y - 22 * z, 32 * z, 22 * z);
        const flicker = Math.sin(this.time * 12) * 2;
        ctx.fillStyle = '#ff6a1a';
        ctx.fillRect(sc.x - 10 * z, sc.y - 12 * z, 20 * z, (8 + flicker * 0.4) * z);
        ctx.fillStyle = '#ffe047';
        ctx.fillRect(sc.x - 6 * z, sc.y - 10 * z, 12 * z, 5 * z);
        this.drawFloatingTag(ctx, sc.x, sc.y - 30 * z, 'Range', '#ffa64d');
        registerHit(36, 30);
        break;
      }

      case 'shop': {
        // Wooden stall with striped canopy
        ctx.fillStyle = '#6e4928';
        ctx.fillRect(sc.x - 17 * z, sc.y - 18 * z, 34 * z, 18 * z);
        ctx.fillStyle = '#b52b2b';
        ctx.fillRect(sc.x - 19 * z, sc.y - 36 * z, 38 * z, 12 * z);
        ctx.fillStyle = '#f0e6cc';
        ctx.fillRect(sc.x - 10 * z, sc.y - 36 * z, 8 * z, 12 * z);
        ctx.fillRect(sc.x + 6 * z, sc.y - 36 * z, 8 * z, 12 * z);
        this.drawFloatingTag(ctx, sc.x, sc.y - 44 * z, 'Shop', '#ffd94a');
        registerHit(40, 44);
        break;
      }

      case 'fountain': {
        ctx.fillStyle = '#9e9b94';
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y - 4 * z, 22 * z, 13 * z, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#4ba3d9';
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y - 6 * z, 16 * z, 9 * z, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#b8e8ff';
        const jet = Math.sin(this.time * 6) * 3;
        ctx.beginPath();
        ctx.arc(sc.x, sc.y - (16 + jet) * z, 4 * z, 0, Math.PI * 2);
        ctx.fill();
        registerHit(44, 24);
        break;
      }

      case 'portal': {
        const pulse = 1 + Math.sin(this.time * 4) * 0.08;
        const isBarrows = obj.dest === 'barrows';
        const col1 = isBarrows ? '#a24dff' : '#4da6ff';
        const col2 = isBarrows ? '#34d98c' : '#c7ecff';
        ctx.save();
        ctx.translate(sc.x, sc.y - 24 * z);
        ctx.scale(pulse, pulse);
        const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, 22 * z);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.45, col2);
        grad.addColorStop(0.85, col1);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(0, 0, 18 * z, 26 * z, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        this.drawFloatingTag(ctx, sc.x, sc.y - 54 * z, isBarrows ? 'Barrows Portal' : 'Lumbridge Portal', isBarrows ? '#d8a6ff' : '#8cd4ff');
        registerHit(38, 52);
        break;
      }

      case 'fishing_spot': {
        const r = (9 + Math.sin(this.time * 4 + obj.x) * 3) * z;
        ctx.strokeStyle = 'rgba(200, 240, 255, 0.8)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y, r, r * 0.55, 0, 0, Math.PI * 2);
        ctx.stroke();
        this.drawFloatingTag(ctx, sc.x, sc.y - 16 * z, obj.fishType === 'trout' ? 'Trout' : 'Shrimp', '#8ad6ff');
        registerHit(30, 22);
        break;
      }

      case 'mound': {
        // Raised burial mound top with stone headstone & brother status badge!
        const killed = this.engine.barrows.killed[obj.brother];
        ctx.fillStyle = '#4a3d2e';
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y - 4 * z, 28 * z, 16 * z, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = killed ? '#4cd964' : '#8a7a62';
        ctx.lineWidth = 2;
        ctx.stroke();
        // Gravestone marker
        ctx.fillStyle = '#6c706b';
        ctx.fillRect(sc.x - 7 * z, sc.y - 24 * z, 14 * z, 18 * z);
        const label = obj.name.replace("'s Mound", '') + (killed ? ' ✓' : '');
        this.drawFloatingTag(ctx, sc.x, sc.y - 32 * z, label, killed ? '#6eff8a' : '#ffe27a');
        registerHit(56, 36);
        break;
      }

      case 'rock': {
        const mined = obj.respawnTick > this.engine.tickCount;
        ctx.fillStyle = '#6b645b';
        ctx.beginPath();
        ctx.moveTo(sc.x - 18 * z, sc.y + 4 * z);
        ctx.lineTo(sc.x - 13 * z, sc.y - 14 * z);
        ctx.lineTo(sc.x - 1 * z, sc.y - 22 * z);
        ctx.lineTo(sc.x + 13 * z, sc.y - 13 * z);
        ctx.lineTo(sc.x + 18 * z, sc.y + 4 * z);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#2b2824';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        if (!mined) {
          ctx.fillStyle = ORES[obj.ore].color;
          for (const [ox, oy, r] of [[-7, -7, 4], [4, -13, 3.5], [8, -4, 4.5], [-2, -1, 3]]) {
            ctx.beginPath();
            ctx.arc(sc.x + ox * z, sc.y + oy * z, r * z, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        }
        registerHit(38, 28);
        break;
      }

      case 'furnace': {
        ctx.fillStyle = '#6e5a4e';
        ctx.fillRect(sc.x - 18 * z, sc.y - 32 * z, 36 * z, 32 * z);
        ctx.fillStyle = '#54443b';
        ctx.fillRect(sc.x - 8 * z, sc.y - 46 * z, 16 * z, 16 * z);
        ctx.fillStyle = '#ff7a1f';
        ctx.beginPath();
        ctx.arc(sc.x, sc.y - 9 * z, (9 + Math.sin(this.time * 9)) * z, Math.PI, 0);
        ctx.fill();
        this.drawFloatingTag(ctx, sc.x, sc.y - 52 * z, 'Furnace', '#ffa64d');
        registerHit(40, 48);
        break;
      }

      case 'anvil': {
        ctx.fillStyle = '#4a4e54';
        ctx.fillRect(sc.x - 6 * z, sc.y - 10 * z, 12 * z, 10 * z);
        ctx.fillStyle = '#6d737b';
        ctx.beginPath();
        ctx.moveTo(sc.x - 20 * z, sc.y - 17 * z);
        ctx.lineTo(sc.x + 14 * z, sc.y - 18 * z);
        ctx.lineTo(sc.x + 12 * z, sc.y - 9 * z);
        ctx.lineTo(sc.x - 8 * z, sc.y - 9 * z);
        ctx.closePath();
        ctx.fill();
        this.drawFloatingTag(ctx, sc.x, sc.y - 25 * z, 'Anvil', '#d0d6de');
        registerHit(38, 26);
        break;
      }

      case 'ladder': {
        ctx.fillStyle = '#1a1512';
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y, 17 * z, 9 * z, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#9c7446';
        ctx.lineWidth = 3 * z;
        ctx.beginPath();
        for (const side of [-7, 7]) {
          ctx.moveTo(sc.x + side * z, sc.y);
          ctx.lineTo(sc.x + side * z, sc.y - 30 * z);
        }
        for (let i = 1; i <= 4; i++) {
          ctx.moveTo(sc.x - 7 * z, sc.y - i * 6.5 * z);
          ctx.lineTo(sc.x + 7 * z, sc.y - i * 6.5 * z);
        }
        ctx.stroke();
        this.drawFloatingTag(ctx, sc.x, sc.y - 38 * z, obj.label, '#a8d8ff');
        registerHit(34, 36);
        break;
      }

      case 'lair_gate': {
        ctx.fillStyle = '#2b1512';
        ctx.fillRect(sc.x - 20 * z, sc.y - 40 * z, 40 * z, 40 * z);
        ctx.fillStyle = `rgba(255, 90, 30, ${0.35 + Math.sin(this.time * 3) * 0.12})`;
        ctx.fillRect(sc.x - 15 * z, sc.y - 34 * z, 30 * z, 34 * z);
        ctx.strokeStyle = '#8a8078';
        ctx.lineWidth = 2.5 * z;
        ctx.beginPath();
        for (let i = -2; i <= 2; i++) {
          ctx.moveTo(sc.x + i * 7 * z, sc.y);
          ctx.lineTo(sc.x + i * 7 * z, sc.y - 36 * z);
        }
        ctx.stroke();
        this.drawFloatingTag(ctx, sc.x, sc.y - 48 * z, 'Dragon\'s Lair', '#ff8a5c');
        registerHit(44, 44);
        break;
      }

      case 'slayer_master': {
        ctx.fillStyle = '#3a3f4a';
        ctx.fillRect(sc.x - 9 * z, sc.y - 26 * z, 18 * z, 26 * z);
        ctx.fillStyle = '#8c2f22';
        ctx.fillRect(sc.x - 9 * z, sc.y - 14 * z, 18 * z, 4 * z);
        ctx.fillStyle = '#c99a72';
        ctx.beginPath();
        ctx.arc(sc.x, sc.y - 33 * z, 7 * z, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#c0c6cc';
        ctx.lineWidth = 3 * z;
        ctx.beginPath();
        ctx.moveTo(sc.x + 11 * z, sc.y - 8 * z);
        ctx.lineTo(sc.x + 15 * z, sc.y - 38 * z);
        ctx.stroke();
        this.drawFloatingTag(ctx, sc.x, sc.y - 46 * z, 'Vannaka (Slayer)', '#ffe047');
        registerHit(28, 42);
        break;
      }

      case 'guide': {
        // Strange Old Man NPC with shovel!
        ctx.fillStyle = '#4c3e2e';
        ctx.fillRect(sc.x - 7 * z, sc.y - 24 * z, 14 * z, 22 * z);
        ctx.fillStyle = '#d9b596';
        ctx.beginPath();
        ctx.arc(sc.x, sc.y - 30 * z, 6.5 * z, 0, Math.PI * 2);
        ctx.fill();
        // Beard
        ctx.fillStyle = '#e0e0e0';
        ctx.fillRect(sc.x - 4 * z, sc.y - 28 * z, 8 * z, 5 * z);
        this.drawFloatingTag(ctx, sc.x, sc.y - 42 * z, 'Strange Old Man', '#ffe047');
        registerHit(24, 40);
        break;
      }

      case 'sarcophagus': {
        const scTop = this.worldToScreen(obj.x, obj.y, 0.45);
        ctx.fillStyle = '#5d615c';
        ctx.fillRect(sc.x - 22 * z, sc.y - 26 * z, 44 * z, 26 * z);
        ctx.fillStyle = '#7c827a';
        ctx.fillRect(sc.x - 19 * z, sc.y - 30 * z, 38 * z, 10 * z);
        ctx.strokeStyle = '#38d989';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(sc.x - 14 * z, sc.y - 28 * z, 28 * z, 6 * z);
        this.drawFloatingTag(ctx, scTop.x, scTop.y - 22 * z, 'Sarcophagus', '#7ef5b8');
        registerHit(48, 36);
        break;
      }

      case 'stairs_up':
      case 'rope_up': {
        ctx.fillStyle = '#736c62';
        for (let i = 0; i < 4; i++) {
          ctx.fillRect(sc.x - 14 * z, sc.y - (4 + i * 6) * z, 28 * z, 5 * z);
        }
        this.drawFloatingTag(ctx, sc.x, sc.y - 32 * z, obj.type === 'rope_up' ? 'Escape Rope' : 'Stairs Up', '#a8d8ff');
        registerHit(34, 34);
        break;
      }

      case 'brazier': {
        ctx.fillStyle = '#383838';
        ctx.fillRect(sc.x - 7 * z, sc.y - 18 * z, 14 * z, 18 * z);
        const f = Math.sin(this.time * 10 + obj.x) * 2.5;
        const grad = ctx.createRadialGradient(sc.x, sc.y - 22 * z, 1, sc.x, sc.y - 22 * z, 24 * z);
        grad.addColorStop(0, 'rgba(130, 255, 175, 0.95)');
        grad.addColorStop(0.4, 'rgba(45, 200, 110, 0.4)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(sc.x, sc.y - (22 + f * 0.4) * z, 24 * z, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'crypt_door': {
        ctx.fillStyle = '#474c48';
        ctx.fillRect(sc.x - 12 * z, sc.y - 28 * z, 24 * z, 28 * z);
        ctx.strokeStyle = '#7b8a7d';
        ctx.lineWidth = 2;
        ctx.strokeRect(sc.x - 12 * z, sc.y - 28 * z, 24 * z, 28 * z);
        registerHit(28, 32);
        break;
      }

      case 'barrows_chest': {
        // Golden glowing Barrows Reward Chest!
        const looted = this.engine.barrows.chestLootedThisRun;
        if (!looted) {
          const glow = ctx.createRadialGradient(sc.x, sc.y - 16 * z, 4, sc.x, sc.y - 16 * z, 40 * z);
          glow.addColorStop(0, 'rgba(255, 224, 92, 0.55)');
          glow.addColorStop(1, 'rgba(255, 200, 50, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(sc.x, sc.y - 16 * z, 40 * z, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#5c4129';
        ctx.fillRect(sc.x - 20 * z, sc.y - 26 * z, 40 * z, 26 * z);
        ctx.strokeStyle = looted ? '#777' : '#ffd84d';
        ctx.lineWidth = 3 * z;
        ctx.strokeRect(sc.x - 20 * z, sc.y - 26 * z, 40 * z, 26 * z);
        ctx.fillStyle = looted ? '#555' : '#ffea75';
        ctx.fillRect(sc.x - 4 * z, sc.y - 17 * z, 8 * z, 9 * z);
        this.drawFloatingTag(ctx, sc.x, sc.y - 36 * z, looted ? 'Chest (Looted)' : 'Barrows Chest', '#ffe152');
        registerHit(46, 36);
        break;
      }
    }
  }

  drawGroundItem(ctx, gi, sc) {
    const def = ITEMS[gi.itemId];
    const z = this.cameraZoom;
    ctx.fillStyle = def?.color || '#ffd94a';
    ctx.beginPath();
    ctx.ellipse(sc.x, sc.y, 7 * z, 4.5 * z, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    this.entityHitboxes.push({
      kind: 'ground_item',
      gi,
      x: sc.x,
      y: sc.y + 2,
      w: 22 * z,
      h: 18 * z,
      label: `Take ${def?.name || gi.itemId}${gi.count > 1 ? ` (${gi.count})` : ''}`
    });
  }

  drawNpc(ctx, npc, sc) {
    const def = npc.def;
    const z = this.cameraZoom * (def.size || 1);
    const swing = npc.anim ? Math.sin(npc.anim.timer * 18) * 7 * z : 0;

    ctx.save();
    // Spectral translucent aura for Barrows Brothers!
    if (def.isBrother) {
      const aura = ctx.createRadialGradient(sc.x, sc.y - 20 * z, 4, sc.x, sc.y - 20 * z, 30 * z);
      aura.addColorStop(0, 'rgba(98, 255, 190, 0.34)');
      aura.addColorStop(1, 'rgba(40, 120, 90, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(sc.x, sc.y - 20 * z, 30 * z, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.84;
    }

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(sc.x, sc.y, 12 * z, 6 * z, 0, 0, Math.PI * 2);
    ctx.fill();

    if (def.isDragon) {
      this.drawDragon(ctx, def, sc, z, swing);
    } else if (def.isQuadruped) {
      // Cow / Rat / Bloodworm
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.ellipse(sc.x, sc.y - 10 * z, 14 * z, 9 * z, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = def.accent;
      ctx.beginPath();
      ctx.arc(sc.x + 10 * z, sc.y - 14 * z, 6 * z, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Humanoid NPC / Barrows Brother
      // Legs
      ctx.fillStyle = '#242424';
      ctx.fillRect(sc.x - 6 * z, sc.y - 14 * z, 5 * z, 14 * z);
      ctx.fillRect(sc.x + 1 * z, sc.y - 14 * z, 5 * z, 14 * z);
      // Torso
      ctx.fillStyle = def.color;
      ctx.fillRect(sc.x - 9 * z, sc.y - 30 * z, 18 * z, 18 * z);
      // Shoulders/Accent
      ctx.fillStyle = def.accent;
      ctx.fillRect(sc.x - 10 * z, sc.y - 31 * z, 20 * z, 5 * z);
      // Head / Helm
      ctx.fillStyle = def.isBrother ? def.color : (def.headColor || '#8eb366');
      ctx.beginPath();
      ctx.arc(sc.x, sc.y - 37 * z, 7 * z, 0, Math.PI * 2);
      ctx.fill();
      // Glowing eyes for Barrows Brothers
      if (def.isBrother) {
        ctx.fillStyle = '#78ffb8';
        ctx.fillRect(sc.x - 3 * z, sc.y - 38 * z, 2.5 * z, 2 * z);
        ctx.fillRect(sc.x + 1 * z, sc.y - 38 * z, 2.5 * z, 2 * z);
      }
      // Iconic brother weapon visual
      if (def.weaponVisual) {
        ctx.strokeStyle = def.accent;
        ctx.lineWidth = 3 * z;
        ctx.beginPath();
        ctx.moveTo(sc.x + 9 * z, sc.y - 22 * z);
        ctx.lineTo(sc.x + (20 + swing) * z, sc.y - (38 - swing * 0.4) * z);
        ctx.stroke();
        if (def.weaponVisual === 'greataxe') {
          ctx.fillStyle = '#9aa89b';
          ctx.beginPath();
          ctx.arc(sc.x + (20 + swing) * z, sc.y - 38 * z, 8 * z, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Ice Burst Freeze Block!
    if (npc.freezeTicks > 0) {
      ctx.fillStyle = 'rgba(110, 225, 255, 0.42)';
      ctx.fillRect(sc.x - 13 * z, sc.y - 40 * z, 26 * z, 40 * z);
      ctx.strokeStyle = '#c4f6ff';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(sc.x - 13 * z, sc.y - 40 * z, 26 * z, 40 * z);
    }

    ctx.restore();

    // HP Bar (when in combat or damaged)
    if (npc.hp < npc.maxHp || npc.inCombatTicks > 0 || def.isBrother) {
      this.drawHpBar(ctx, sc.x, sc.y - 50 * z, npc.hp, npc.maxHp);
    }

    // Overhead battle cry
    if (npc.overheadText) {
      this.drawFloatingTag(ctx, sc.x, sc.y - 62 * z, npc.overheadText, '#ffea3b');
    }

    // Hitbox
    this.entityHitboxes.push({
      kind: 'npc',
      npc,
      x: sc.x,
      y: sc.y,
      w: 32 * z,
      h: 48 * z,
      label: `Attack ${def.name} (level-${def.combatLevel})`
    });
  }

  // Three-headed dragon: wings, body and tail, then one neck per head
  drawDragon(ctx, def, sc, z, swing) {
    const flap = Math.sin(this.time * 2.2) * 4 * z;
    const at = (x, y) => [sc.x + x * z, sc.y + y * z];

    ctx.fillStyle = def.accent;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(...at(side * 5, -18));
      ctx.lineTo(sc.x + side * 34 * z, sc.y - 36 * z - flap);
      ctx.lineTo(sc.x + side * 28 * z, sc.y - 20 * z - flap * 0.5);
      ctx.lineTo(...at(side * 21, -12));
      ctx.lineTo(...at(side * 8, -9));
      ctx.closePath();
      ctx.fill();
    }

    ctx.strokeStyle = def.color;
    ctx.lineCap = 'round';
    ctx.lineWidth = 5 * z;
    ctx.beginPath();
    ctx.moveTo(...at(-8, -6));
    ctx.quadraticCurveTo(...at(-24, 2), ...at(-29, -8));
    ctx.stroke();

    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.ellipse(...at(0, -11), 14 * z, 11 * z, 0, 0, Math.PI * 2);
    ctx.fill();

    for (const [x, y] of [[-14, -33], [14, -33], [0, -40]]) {
      const hx = sc.x + x * z;
      const hy = sc.y + y * z + swing * 0.4;
      ctx.strokeStyle = def.color;
      ctx.lineWidth = 5.5 * z;
      ctx.beginPath();
      ctx.moveTo(...at(x * 0.35, -16));
      ctx.quadraticCurveTo(...at(x * 1.15, -22), hx, hy);
      ctx.stroke();
      ctx.fillStyle = '#34343f';
      ctx.beginPath();
      ctx.ellipse(hx, hy, 5.5 * z, 4.5 * z, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffb52e';
      ctx.fillRect(hx - 3 * z, hy - 1.5 * z, 1.8 * z, 1.8 * z);
      ctx.fillRect(hx + 1.2 * z, hy - 1.5 * z, 1.8 * z, 1.8 * z);
    }
  }

  drawPlayer(ctx, sc) {
    const p = this.engine.player;
    const eq = p.equipment;
    const z = this.cameraZoom;
    const swing = p.anim ? Math.sin(p.anim.timer * 20) * 9 * z : 0;

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.beginPath();
    ctx.ellipse(sc.x, sc.y, 11 * z, 5.5 * z, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cape
    if (eq.cape && ITEMS[eq.cape]) {
      ctx.fillStyle = ITEMS[eq.cape].color;
      ctx.fillRect(sc.x - 8 * z, sc.y - 30 * z, 16 * z, 22 * z);
    }

    // Legs
    ctx.fillStyle = (eq.legs && ITEMS[eq.legs]) ? ITEMS[eq.legs].color : '#473d33';
    ctx.fillRect(sc.x - 6 * z, sc.y - 14 * z, 5 * z, 14 * z);
    ctx.fillRect(sc.x + 1 * z, sc.y - 14 * z, 5 * z, 14 * z);

    // Boots
    if (eq.feet && ITEMS[eq.feet]) {
      ctx.fillStyle = ITEMS[eq.feet].color;
      ctx.fillRect(sc.x - 6.5 * z, sc.y - 4 * z, 5.5 * z, 4 * z);
      ctx.fillRect(sc.x + 1 * z, sc.y - 4 * z, 5.5 * z, 4 * z);
    }

    // Body Armour
    ctx.fillStyle = (eq.body && ITEMS[eq.body]) ? ITEMS[eq.body].color : '#6e583b';
    ctx.fillRect(sc.x - 8.5 * z, sc.y - 30 * z, 17 * z, 17 * z);

    // Shield (left side)
    if (eq.shield && ITEMS[eq.shield]) {
      ctx.fillStyle = ITEMS[eq.shield].color;
      ctx.beginPath();
      ctx.moveTo(sc.x - 14 * z, sc.y - 26 * z);
      ctx.lineTo(sc.x - 6 * z, sc.y - 26 * z);
      ctx.lineTo(sc.x - 6 * z, sc.y - 14 * z);
      ctx.lineTo(sc.x - 10 * z, sc.y - 10 * z);
      ctx.lineTo(sc.x - 14 * z, sc.y - 14 * z);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#1d1d1d';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Head / Helm
    ctx.fillStyle = '#e6c29f';
    ctx.beginPath();
    ctx.arc(sc.x, sc.y - 36 * z, 6.5 * z, 0, Math.PI * 2);
    ctx.fill();
    if (eq.head && ITEMS[eq.head]) {
      ctx.fillStyle = ITEMS[eq.head].color;
      ctx.beginPath();
      ctx.arc(sc.x, sc.y - 37.5 * z, 7.2 * z, Math.PI, 0);
      ctx.fill();
    }

    // Equipped Weapon (right side)
    const w = eq.weapon ? ITEMS[eq.weapon] : null;
    if (w) {
      ctx.save();
      ctx.strokeStyle = w.color;
      ctx.lineWidth = (w.icon === 'greataxe' ? 4 : 3) * z;
      ctx.beginPath();
      ctx.moveTo(sc.x + 8 * z, sc.y - 22 * z);
      ctx.lineTo(sc.x + (18 + swing) * z, sc.y - (36 - swing * 0.5) * z);
      ctx.stroke();
      if (w.weaponType === 'magic') {
        ctx.fillStyle = '#ff3838';
        ctx.beginPath();
        ctx.arc(sc.x + (18 + swing) * z, sc.y - (36 - swing * 0.5) * z, 4.5 * z, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Player HP bar when in combat or damaged
    const maxHp = this.engine.getBaseLevel('hitpoints');
    if (p.hp < maxHp || p.inCombatTicks > 0) {
      this.drawHpBar(ctx, sc.x, sc.y - 49 * z, p.hp, maxHp);
    }

    // Overhead Protection Prayer Icon!
    let overhead = null;
    for (const pId of p.activePrayers) {
      const pr = PRAYERS.find(x => x.id === pId);
      if (pr && pr.overhead) overhead = pr.overhead;
    }
    if (overhead) {
      const oy = sc.y - 64 * z;
      ctx.save();
      ctx.fillStyle = 'rgba(20, 22, 26, 0.85)';
      ctx.beginPath();
      ctx.arc(sc.x, oy, 11 * z, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffd84d';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = overhead === 'melee' ? '#e8e8e8' : overhead === 'magic' ? '#63b8ff' : '#78e678';
      ctx.font = `bold ${Math.round(12 * z)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(overhead === 'melee' ? '⚔' : overhead === 'magic' ? '✦' : '➶', sc.x, oy + 0.5);
      ctx.restore();
    }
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

    // Ghostly helmeted skull visage
    const grad = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
    grad.addColorStop(0, 'rgba(130, 255, 190, 0.75)');
    grad.addColorStop(0.55, 'rgba(42, 110, 78, 0.45)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    // Glowing hollow eyes & helm visor
    ctx.fillStyle = '#08120c';
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.24, cy - r * 0.1, r * 0.13, r * 0.08, -0.15, 0, Math.PI * 2);
    ctx.ellipse(cx + r * 0.24, cy - r * 0.1, r * 0.13, r * 0.08, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#9cffc4';
    ctx.beginPath();
    ctx.arc(cx - r * 0.24, cy - r * 0.1, r * 0.04, 0, Math.PI * 2);
    ctx.arc(cx + r * 0.24, cy - r * 0.1, r * 0.04, 0, Math.PI * 2);
    ctx.fill();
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
