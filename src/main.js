// Old School RuneScape Clone — Bootstrap, Touch/Mouse Input & Session Persistence

import { GameEngine } from './engine.js';
import { GameRenderer } from './renderer.js';
import { GameUI } from './ui.js';
import { ITEMS } from './data.js';

const canvas = document.getElementById('game-canvas');
const minimapCanvas = document.getElementById('minimap-canvas');

const engine = new GameEngine();
const renderer = new GameRenderer(canvas, minimapCanvas, engine);
const ui = new GameUI(engine, renderer);

let saveDebounce = null;
function saveNow() {
  if (engine.activeModal !== 'welcome') {
    engine.saveGame({
      cameraAngle: renderer.cameraAngle,
      cameraZoom: renderer.cameraZoom,
    });
  }
}

function scheduleSave() {
  if (engine.activeModal === 'welcome') return;
  if (saveDebounce) clearTimeout(saveDebounce);
  saveDebounce = setTimeout(saveNow, 400);
}

// Wire state & chat callbacks
engine.onStateChange = () => {
  ui.renderAll();
  scheduleSave();
};
engine.onChat = () => ui.renderChat();

// Seamless session recovery across mobile rotation / webview reloads!
if (engine.hasActiveSession()) {
  const restored = engine.loadGame(true);
  if (restored) {
    if (typeof restored.cameraAngle === 'number') renderer.cameraAngle = restored.cameraAngle;
    if (typeof restored.cameraZoom === 'number') renderer.cameraZoom = restored.cameraZoom;
    engine.activeModal = null;
  } else {
    engine.activeModal = 'welcome';
  }
} else {
  engine.activeModal = 'welcome';
}
ui.syncResponsiveLayout();
ui.renderAll();

// Persist synchronously on orientation change, backgrounding, or unload
window.addEventListener('orientationchange', () => {
  saveNow();
  // Re-measure viewport cleanly after orientation settles
  setTimeout(() => {
    renderer.resize();
    ui.syncResponsiveLayout();
  }, 60);
  setTimeout(() => {
    renderer.resize();
    ui.syncResponsiveLayout();
  }, 260);
});

window.addEventListener('resize', () => {
  saveNow();
  renderer.resize();
  ui.syncResponsiveLayout();
});

if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', () => {
    renderer.resize();
    ui.syncResponsiveLayout();
  });
}

window.addEventListener('pagehide', saveNow);
window.addEventListener('beforeunload', saveNow);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') saveNow();
});

// === CAMERA & CANVAS INPUT ===
const keys = new Set();
let isDraggingCam = false;
let dragStartX = 0;
let dragMoved = false;

window.addEventListener('keydown', (e) => {
  keys.add(e.key.toLowerCase());
  if (e.key === 'Escape' && engine.activeModal && engine.activeModal !== 'welcome') {
    engine.activeModal = null;
    ui.renderModal();
    return;
  }
  if (engine.activeModal) return;

  if (e.key === '1' || e.key === 'F1') { e.preventDefault(); ui.setTab('combat'); }
  if (e.key === '2' || e.key === 'F2') { e.preventDefault(); ui.setTab('inventory'); }
  if (e.key === '3' || e.key === 'F3') { e.preventDefault(); ui.setTab('equipment'); }
  if (e.key === '4' || e.key === 'F4') { e.preventDefault(); ui.setTab('prayer'); }
  if (e.key === '5' || e.key === 'F5') { e.preventDefault(); ui.setTab('spellbook'); }
  if (e.key === '6' || e.key === 'F6') { e.preventDefault(); ui.setTab('barrows'); }
  if (e.key === ' ') {
    e.preventDefault();
    engine.toggleQuickPrayers();
  }
});

window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
// Keys released while the window is unfocused never fire keyup, which left the camera spinning
window.addEventListener('blur', () => keys.clear());

function getCanvasCoords(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return { x: clientX - rect.left, y: clientY - rect.top };
}

function triggerPrimaryActionAt(clientX, clientY) {
  ui.hideContextMenu();
  // On compact mobile screens, tapping the world closes any open drawer/chat sheet for unobstructed play
  if (ui.isMobileLayout()) {
    ui.closeMobileOverlays();
  }
  const pos = getCanvasCoords(clientX, clientY);
  const pick = renderer.pickAt(pos.x, pos.y);
  if (!pick) return;
  ui.setHoverText(pick);

  if (pick.kind === 'npc') {
    engine.attackNpc(pick.npc.uid);
  } else if (pick.kind === 'object') {
    engine.interactObject(pick.obj.id);
  } else if (pick.kind === 'ground_item') {
    engine.pickupGroundItem(pick.gi.uid);
  } else if (pick.kind === 'tile') {
    engine.walkTo(pick.x, pick.y, true);
  }
}

function openContextMenuAt(clientX, clientY) {
  const pos = getCanvasCoords(clientX, clientY);
  const pick = renderer.pickAt(pos.x, pos.y);
  if (!pick) return;

  const opts = [];
  if (pick.kind === 'npc') {
    const d = pick.npc.def;
    opts.push({
      html: `<strong>Attack</strong> <span style="color:#ffe659">${d.name}</span> (lvl-${d.combatLevel})`,
      onClick: () => engine.attackNpc(pick.npc.uid)
    });
    opts.push({
      html: `Examine <span style="color:#ffe659">${d.name}</span>`,
      onClick: () => engine.addChat(d.examine, 'game')
    });
  } else if (pick.kind === 'object') {
    opts.push({
      html: `<strong>${pick.obj.action}</strong> <span style="color:#6ce8ff">${pick.obj.name}</span>`,
      onClick: () => engine.interactObject(pick.obj.id)
    });
    opts.push({
      html: `Examine <span style="color:#6ce8ff">${pick.obj.name}</span>`,
      onClick: () => engine.addChat(pick.obj.examine || 'Nothing unusual.', 'game')
    });
  } else if (pick.kind === 'ground_item') {
    const def = ITEMS[pick.gi.itemId];
    opts.push({
      html: `<strong>Take</strong> <span style="color:#ffaa4d">${def?.name || pick.gi.itemId}</span>`,
      onClick: () => engine.pickupGroundItem(pick.gi.uid)
    });
  }

  const tile = renderer.screenToWorld(pos.x, pos.y);
  opts.push({ html: 'Walk here', onClick: () => engine.walkTo(tile.x, tile.y, true) });
  opts.push({ html: 'Cancel', onClick: () => {} });
  ui.showContextMenu(clientX, clientY, opts);
}

// Mouse Input
canvas.addEventListener('mousedown', (e) => {
  dragMoved = false; // a middle-button drag ends without a click event to clear this
  if (e.button === 1 || (e.button === 0 && e.altKey)) {
    isDraggingCam = true;
    dragStartX = e.clientX;
    e.preventDefault();
  }
});

window.addEventListener('mousemove', (e) => {
  if (isDraggingCam) {
    const dx = e.clientX - dragStartX;
    if (Math.abs(dx) > 3) dragMoved = true;
    renderer.cameraAngle += dx * 0.008;
    dragStartX = e.clientX;
    return;
  }
  const rect = canvas.getBoundingClientRect();
  if (e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom) {
    const pos = getCanvasCoords(e.clientX, e.clientY);
    const pick = renderer.pickAt(pos.x, pos.y);
    ui.setHoverText(pick);
  }
});

window.addEventListener('mouseup', () => {
  isDraggingCam = false;
});

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  renderer.cameraZoom = Math.max(0.65, Math.min(1.65, renderer.cameraZoom - e.deltaY * 0.001));
}, { passive: false });

canvas.addEventListener('click', (e) => {
  if (dragMoved) { dragMoved = false; return; }
  triggerPrimaryActionAt(e.clientX, e.clientY);
});

canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  openContextMenuAt(e.clientX, e.clientY);
});

// === MOBILE TOUCH CONTROLS (Tap, One-Finger Rotate, Pinch Zoom, Long-Press Menu) ===
let touchStart = null;
let touchDragged = false;
let longPressTimer = null;
let longPressFired = false;
let pinchStartDist = 0;
let pinchStartZoom = 1;

canvas.addEventListener('touchstart', (e) => {
  if (e.touches.length === 1) {
    const t = e.touches[0];
    touchStart = { x: t.clientX, y: t.clientY, lastX: t.clientX };
    touchDragged = false;
    longPressFired = false;
    clearTimeout(longPressTimer);
    longPressTimer = setTimeout(() => {
      if (!touchDragged && touchStart) {
        longPressFired = true;
        openContextMenuAt(touchStart.x, touchStart.y);
      }
    }, 450);
  } else if (e.touches.length === 2) {
    clearTimeout(longPressTimer);
    touchDragged = true;
    const dx = e.touches[0].clientX - e.touches[1].clientX;
    const dy = e.touches[0].clientY - e.touches[1].clientY;
    pinchStartDist = Math.hypot(dx, dy);
    pinchStartZoom = renderer.cameraZoom;
  }
}, { passive: true });

canvas.addEventListener('touchmove', (e) => {
  if (e.touches.length === 1 && touchStart) {
    const t = e.touches[0];
    const totalMove = Math.hypot(t.clientX - touchStart.x, t.clientY - touchStart.y);
    if (totalMove > 10) {
      touchDragged = true;
      clearTimeout(longPressTimer);
      const dx = t.clientX - touchStart.lastX;
      renderer.cameraAngle += dx * 0.0085;
      touchStart.lastX = t.clientX;
    }
    e.preventDefault();
  } else if (e.touches.length === 2 && pinchStartDist > 0) {
    const dx = e.touches[0].clientX - e.touches[1].clientX;
    const dy = e.touches[0].clientY - e.touches[1].clientY;
    const dist = Math.hypot(dx, dy);
    renderer.cameraZoom = Math.max(0.65, Math.min(1.65, pinchStartZoom * (dist / pinchStartDist)));
    e.preventDefault();
  }
}, { passive: false });

canvas.addEventListener('touchend', (e) => {
  clearTimeout(longPressTimer);
  if (e.touches.length === 0 && touchStart) {
    if (!touchDragged && !longPressFired) {
      e.preventDefault();
      triggerPrimaryActionAt(touchStart.x, touchStart.y);
    }
    touchStart = null;
    pinchStartDist = 0;
  }
}, { passive: false });

canvas.addEventListener('touchcancel', () => {
  clearTimeout(longPressTimer);
  touchStart = null;
  pinchStartDist = 0;
});

// Click / Tap minimap to walk!
function walkFromMinimap(clientX, clientY) {
  const rect = minimapCanvas.getBoundingClientRect();
  const mx = (clientX - rect.left) * (minimapCanvas.width / rect.width) - minimapCanvas.width / 2;
  const my = (clientY - rect.top) * (minimapCanvas.height / rect.height) - minimapCanvas.height / 2;
  const scale = 4.6;
  const cos = Math.cos(-renderer.cameraAngle);
  const sin = Math.sin(-renderer.cameraAngle);
  const dx = (mx * cos - my * sin) / scale;
  const dy = (mx * sin + my * cos) / scale;
  const tx = Math.round(engine.player.x + dx);
  const ty = Math.round(engine.player.y + dy);
  engine.walkTo(tx, ty, true);
}

minimapCanvas.addEventListener('click', (e) => walkFromMinimap(e.clientX, e.clientY));

// Periodic backup auto-save every 15 seconds
setInterval(saveNow, 15000);

// === MAIN 60FPS ANIMATION LOOP ===
let lastFrame = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;

  if (keys.has('arrowleft') || keys.has('a')) renderer.cameraAngle -= dt * 2.1;
  if (keys.has('arrowright') || keys.has('d')) renderer.cameraAngle += dt * 2.1;
  if (keys.has('arrowup') || keys.has('w')) renderer.cameraZoom = Math.min(1.65, renderer.cameraZoom + dt * 0.9);
  if (keys.has('arrowdown') || keys.has('s')) renderer.cameraZoom = Math.max(0.65, renderer.cameraZoom - dt * 0.9);

  engine.updateFrame(now, dt);
  renderer.render(dt);
  ui.updateCompass();
}
requestAnimationFrame(loop);

window.__OSRS__ = { engine, renderer, ui };
