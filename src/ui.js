// Old School RuneScape Clone — Classic Stone UI, Item Icons & Modals

import {
  ITEMS, SPELLS, PRAYERS, SHOP_STOCK, SKILLS,
  SMELTING, SMITHING, SLAYER_REWARDS,
  BARROWS_BROTHERS_ORDER, ALL_BARROWS_UNIQUES,
  xpForLevel
} from './data.js';
import { SAVE_KEY } from './engine.js';
import { sfx } from './audio.js';
import { itemIcon } from './icons.js';

// The engine re-renders every 600ms tick. Rebuilding identical markup would swallow clicks that
// straddle a tick and reset scrolling, so only touch the DOM when something actually changed.
// Returns true when the markup was replaced and event handlers need to be attached.
const SCROLL_AREAS = '.bank-grid, .bank-inv-grid, .shop-grid';
function setHtml(el, html) {
  if (el._html === html) return false;
  el._html = html;
  const scroll = [...el.querySelectorAll(SCROLL_AREAS)].map(a => a.scrollTop);
  const ownScroll = el.scrollTop;
  el.innerHTML = html;
  [...el.querySelectorAll(SCROLL_AREAS)].forEach((a, i) => { a.scrollTop = scroll[i] || 0; });
  el.scrollTop = ownScroll;
  return true;
}

export function formatStack(n) {
  if (n >= 10_000_000) return { text: `${Math.floor(n / 1_000_000)}M`, cls: 'stack-green' };
  if (n >= 100_000) return { text: `${Math.floor(n / 1_000)}K`, cls: 'stack-white' };
  return { text: String(n), cls: 'stack-yellow' };
}

export class GameUI {
  constructor(engine, renderer) {
    this.engine = engine;
    this.renderer = renderer;
    this.activeTab = 'inventory';
    this.chatFilter = 'all';
    this.chatCollapsed = false;

    this.el = {
      hoverText: document.getElementById('hover-action'),
      regionBadge: document.getElementById('region-badge'),
      barrowsHud: document.getElementById('barrows-hud'),
      compass: document.getElementById('compass-needle'),
      orbHpVal: document.getElementById('orb-hp-val'),
      orbHpFill: document.getElementById('orb-hp-fill'),
      orbPrayVal: document.getElementById('orb-pray-val'),
      orbPrayFill: document.getElementById('orb-pray-fill'),
      orbPrayBtn: document.getElementById('orb-pray'),
      orbRunVal: document.getElementById('orb-run-val'),
      orbRunFill: document.getElementById('orb-run-fill'),
      orbRunBtn: document.getElementById('orb-run'),
      orbSpecVal: document.getElementById('orb-spec-val'),
      orbSpecFill: document.getElementById('orb-spec-fill'),
      orbSpecBtn: document.getElementById('orb-spec'),
      panelTitle: document.getElementById('panel-title'),
      panelBody: document.getElementById('panel-body'),
      chatMessages: document.getElementById('chat-messages'),
      dialogueBox: document.getElementById('dialogue-box'),
      modalBackdrop: document.getElementById('modal-backdrop'),
      modalContent: document.getElementById('modal-content'),
      contextMenu: document.getElementById('context-menu'),
      chatbox: document.getElementById('chatbox'),
      gameShell: document.getElementById('game-shell'),
      sideHud: document.getElementById('side-hud'),
      minimapWrap: document.getElementById('minimap-wrap'),
      mobileChatFab: document.getElementById('mobile-chat-fab'),
      mobileChatPreview: document.getElementById('mobile-chat-preview'),
    };

    this.mobilePanelOpen = false;
    this.mobileChatOpen = false;
    this.mobileBarrowsExpanded = false;
    this.minimapCollapsed = false;
    this._wasMobile = null;

    this.bindStaticControls();
    this.syncResponsiveLayout();
    this.renderAll();
  }

  isMobileLayout() {
    const w = window.visualViewport ? window.visualViewport.width : window.innerWidth;
    const h = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    return w <= 920 || h <= 540;
  }

  syncResponsiveLayout() {
    const w = window.visualViewport ? window.visualViewport.width : window.innerWidth;
    const h = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    const mobile = this.isMobileLayout();
    const landscape = mobile && w > h;
    const portrait = mobile && h >= w;

    const sh = this.el.gameShell;
    sh.classList.toggle('layout-desktop', !mobile);
    sh.classList.toggle('layout-mobile', mobile);
    sh.classList.toggle('layout-mobile-landscape', landscape);
    sh.classList.toggle('layout-mobile-portrait', portrait);

    // Entering mobile mode defaults drawers closed so the viewport stays unobstructed
    if (this._wasMobile !== mobile) {
      this._wasMobile = mobile;
      if (mobile) {
        this.mobilePanelOpen = false;
        this.mobileChatOpen = false;
        this.mobileBarrowsExpanded = false;
      }
    }

    this.applyMobileOverlayClasses();
    this.renderBarrowsHud();
  }

  applyMobileOverlayClasses() {
    const mobile = this.isMobileLayout();
    this.el.sideHud.classList.toggle('drawer-open', !mobile || this.mobilePanelOpen);
    this.el.chatbox.classList.toggle('mobile-open', !mobile || this.mobileChatOpen);
    this.el.mobileChatFab.classList.toggle('chat-is-open', this.mobileChatOpen);
    this.el.minimapWrap.classList.toggle('minimap-collapsed', this.minimapCollapsed);
    document.querySelectorAll('.osrs-tab-btn').forEach(b => {
      const isSelected = b.dataset.tab === this.activeTab && (!mobile || this.mobilePanelOpen);
      b.classList.toggle('active', isSelected);
    });
  }

  closeMobileOverlays() {
    if (!this.isMobileLayout()) return;
    let changed = false;
    if (this.mobilePanelOpen) { this.mobilePanelOpen = false; changed = true; }
    if (this.mobileChatOpen) { this.mobileChatOpen = false; changed = true; }
    if (this.mobileBarrowsExpanded) { this.mobileBarrowsExpanded = false; changed = true; }
    if (changed) {
      this.applyMobileOverlayClasses();
      this.renderBarrowsHud();
    }
  }

  bindStaticControls() {
    // Tab buttons (on mobile: tapping active tab toggles drawer closed!)
    document.querySelectorAll('.osrs-tab-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const tab = btn.dataset.tab;
        if (this.isMobileLayout()) {
          if (this.mobilePanelOpen && this.activeTab === tab) {
            this.mobilePanelOpen = false;
            sfx.click();
            this.applyMobileOverlayClasses();
            return;
          }
          this.mobilePanelOpen = true;
          this.mobileChatOpen = false;
        }
        this.setTab(tab);
      });
    });

    document.getElementById('panel-close-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      this.mobilePanelOpen = false;
      sfx.click();
      this.applyMobileOverlayClasses();
    });

    // Mobile Chat FAB toggle
    this.el.mobileChatFab.addEventListener('click', (e) => {
      e.stopPropagation();
      this.mobileChatOpen = !this.mobileChatOpen;
      if (this.mobileChatOpen) this.mobilePanelOpen = false;
      sfx.click();
      this.applyMobileOverlayClasses();
      this.renderChat();
    });

    // Minimap collapse toggle
    document.getElementById('minimap-toggle-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      this.minimapCollapsed = !this.minimapCollapsed;
      sfx.click();
      this.applyMobileOverlayClasses();
    });

    // Compass snap North
    document.getElementById('compass-btn').addEventListener('click', () => {
      this.renderer.cameraAngle = 0;
      sfx.click();
    });

    // Quick Teleport buttons
    document.getElementById('btn-tele-lumb').addEventListener('click', () => {
      this.engine.castSpell('home_teleport');
    });
    document.getElementById('btn-tele-barrows').addEventListener('click', () => {
      this.engine.castSpell('barrows_teleport');
    });

    // Orbs
    this.el.orbPrayBtn.addEventListener('click', () => this.engine.toggleQuickPrayers());
    this.el.orbRunBtn.addEventListener('click', () => {
      this.engine.player.running = !this.engine.player.running;
      sfx.click();
      this.renderOrbs();
    });
    this.el.orbSpecBtn.addEventListener('click', () => {
      const w = this.engine.getPlayerWeapon();
      if (!w || !w.spec) {
        this.engine.addChat('Your current weapon does not have a special attack. Try Dragon Dagger, Dragon Scimitar, Abyssal Whip, or Magic Shortbow!', 'game');
        return;
      }
      if (this.engine.player.specEnergy < w.spec.cost) {
        this.engine.addChat(`You need ${w.spec.cost}% special attack energy for ${w.spec.name}.`, 'game');
        return;
      }
      this.engine.player.specActive = !this.engine.player.specActive;
      sfx.click();
      this.renderOrbs();
    });

    // Chat filters
    document.querySelectorAll('.chat-filter-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.chatFilter = btn.dataset.filter;
        document.querySelectorAll('.chat-filter-btn').forEach(b => b.classList.toggle('active', b === btn));
        this.renderChat();
      });
    });

    document.getElementById('chat-toggle-btn').addEventListener('click', () => {
      if (this.isMobileLayout()) {
        this.mobileChatOpen = false;
        this.applyMobileOverlayClasses();
      } else {
        this.chatCollapsed = !this.chatCollapsed;
        this.el.chatbox.classList.toggle('collapsed', this.chatCollapsed);
      }
    });

    // Close context menu on outside click
    window.addEventListener('click', () => this.hideContextMenu());

    // Close modal on backdrop click
    this.el.modalBackdrop.addEventListener('click', (e) => {
      if (e.target === this.el.modalBackdrop && this.engine.activeModal !== 'welcome') {
        this.engine.activeModal = null;
        this.renderModal();
      }
    });
  }

  setTab(tabId) {
    this.resetArmed = null;
    if (this.activeTab !== tabId) this.el.panelBody.scrollTop = 0;
    this.activeTab = tabId;
    if (this.isMobileLayout()) this.mobilePanelOpen = true;
    sfx.click();
    this.applyMobileOverlayClasses();
    this.renderSidePanel();
  }

  setHoverText(pick) {
    if (!pick) {
      this.el.hoverText.innerHTML = '';
      return;
    }
    if (pick.kind === 'npc') {
      const d = pick.npc.def;
      const col = d.combatLevel > this.engine.getCombatLevel() ? '#ff5c5c' : '#ffe659';
      this.el.hoverText.innerHTML = `<span class="act-word">Attack</span> <span style="color:${col}">${d.name}</span> <span style="color:#b8ff85">(level-${d.combatLevel})</span>`;
    } else if (pick.kind === 'object') {
      this.el.hoverText.innerHTML = `<span class="act-word">${pick.obj.action}</span> <span style="color:#6ce8ff">${pick.obj.name}</span>`;
    } else if (pick.kind === 'ground_item') {
      const def = ITEMS[pick.gi.itemId];
      this.el.hoverText.innerHTML = `<span class="act-word">Take</span> <span style="color:#ffaa4d">${def?.name || pick.gi.itemId}${pick.gi.count > 1 ? ` (${pick.gi.count})` : ''}</span>`;
    } else {
      this.el.hoverText.innerHTML = `<span class="act-word">Walk here</span>`;
    }
  }

  showContextMenu(x, y, options) {
    const menu = this.el.contextMenu;
    menu.innerHTML = `<div class="ctx-header">Choose Option</div>` + options.map((opt, idx) =>
      `<button class="ctx-item" data-idx="${idx}">${opt.html}</button>`
    ).join('');
    menu.style.display = 'block';
    const mw = menu.offsetWidth || 180;
    const mh = menu.offsetHeight || 120;
    menu.style.left = `${Math.min(window.innerWidth - mw - 8, x)}px`;
    menu.style.top = `${Math.min(window.innerHeight - mh - 8, y)}px`;

    menu.querySelectorAll('.ctx-item').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const opt = options[Number(btn.dataset.idx)];
        this.hideContextMenu();
        if (opt && opt.onClick) opt.onClick();
      });
    });
  }

  // Starting over replaces the only save slot, so ask for a second click first
  confirmReset(key, start) {
    if (localStorage.getItem(SAVE_KEY) && this.resetArmed !== key) {
      this.resetArmed = key;
      clearTimeout(this.resetTimer);
      this.resetTimer = setTimeout(() => { this.resetArmed = null; this.renderAll(); }, 5000);
      sfx.click();
    } else {
      this.resetArmed = null;
      start();
    }
    this.renderAll();
  }

  resetLabel(key, label) {
    return this.resetArmed === key ? 'This erases your save. Click again to confirm' : label;
  }

  hideContextMenu() {
    this.el.contextMenu.style.display = 'none';
  }

  updateCompass() {
    const deg = (this.renderer.cameraAngle * 180) / Math.PI;
    this.el.compass.style.transform = `rotate(${deg}deg)`;
  }

  renderAll() {
    this.el.regionBadge.textContent = this.engine.map.name;
    this.renderOrbs();
    this.renderBarrowsHud();
    this.renderSidePanel();
    this.renderDialogue();
    this.renderModal();
    this.renderChat();
  }

  renderOrbs() {
    const p = this.engine.player;
    const maxHp = this.engine.getBaseLevel('hitpoints');
    const maxPray = this.engine.getBaseLevel('prayer');

    this.el.orbHpVal.textContent = p.hp;
    this.el.orbHpFill.style.height = `${Math.round((p.hp / maxHp) * 100)}%`;

    this.el.orbPrayVal.textContent = p.prayer;
    this.el.orbPrayFill.style.height = `${Math.round((p.prayer / maxPray) * 100)}%`;
    this.el.orbPrayBtn.classList.toggle('active-orb', p.activePrayers.size > 0);

    this.el.orbRunVal.textContent = Math.floor(p.runEnergy);
    this.el.orbRunFill.style.height = `${Math.round(p.runEnergy)}%`;
    this.el.orbRunBtn.classList.toggle('active-orb', p.running);

    this.el.orbSpecVal.textContent = p.specEnergy;
    this.el.orbSpecFill.style.height = `${p.specEnergy}%`;
    this.el.orbSpecBtn.classList.toggle('active-orb', p.specActive);
  }

  renderBarrowsHud() {
    const mId = this.engine.currentMapId;
    const inBarrows = mId === 'barrows' || mId.startsWith('crypt_') || mId === 'catacombs';
    this.el.barrowsHud.style.display = inBarrows ? 'block' : 'none';
    if (!inBarrows) return;

    const b = this.engine.barrows;
    const kills = BARROWS_BROTHERS_ORDER.filter(id => b.killed[id]).length;
    const pot = Math.round(b.rewardPotential);
    const compact = this.isMobileLayout() && !this.mobileBarrowsExpanded;
    this.el.barrowsHud.classList.toggle('compact-pill', compact);

    if (compact) {
      if (!setHtml(this.el.barrowsHud, `
        <button id="bh-expand-btn" class="bh-compact-btn" title="Tap to expand Barrows tracker">
          <span>☠ ${kills}/6</span>
          <span class="bh-compact-sep">·</span>
          <span>${pot}%</span>
          <span class="bh-compact-sep">·</span>
          <span>KC ${b.chestsLooted}</span>
          <span>▾</span>
        </button>
      `)) return;
      const btn = this.el.barrowsHud.querySelector('#bh-expand-btn');
      if (btn) {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.mobileBarrowsExpanded = true;
          sfx.click();
          this.renderBarrowsHud();
        });
      }
      return;
    }

    const rows = BARROWS_BROTHERS_ORDER.map(id => {
      const name = id.charAt(0).toUpperCase() + id.slice(1);
      const slain = b.killed[id];
      return `<div class="bh-row ${slain ? 'slain' : ''}"><span>${name}</span><span>${slain ? '✓' : '—'}</span></div>`;
    }).join('');

    if (!setHtml(this.el.barrowsHud, `
      <div class="bh-title-row">
        <div class="bh-title">Barrows Brothers (${kills}/6)</div>
        ${this.isMobileLayout() ? '<button id="bh-collapse-btn" class="bh-collapse-btn" title="Collapse">▴</button>' : ''}
      </div>
      <div class="bh-list">${rows}</div>
      <div class="bh-pot">
        <div class="bh-pot-label"><span>Reward Potential</span><span>${pot}%</span></div>
        <div class="bh-pot-bar"><div class="bh-pot-fill" style="width:${Math.min(100, b.rewardPotential)}%"></div></div>
      </div>
      <div class="bh-kc">Chests Looted: <strong>${b.chestsLooted}</strong></div>
    `)) return;
    const cBtn = this.el.barrowsHud.querySelector('#bh-collapse-btn');
    if (cBtn) {
      cBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.mobileBarrowsExpanded = false;
        sfx.click();
        this.renderBarrowsHud();
      });
    }
  }

  renderSidePanel() {
    const body = this.el.panelBody;
    const title = this.el.panelTitle;
    const p = this.engine.player;

    switch (this.activeTab) {
      case 'inventory': {
        title.textContent = `Inventory (${p.inventory.length}/28)`;
        let html = '<div class="inv-grid">';
        for (let i = 0; i < 28; i++) {
          const slot = p.inventory[i];
          if (!slot) {
            html += `<div class="inv-slot empty"></div>`;
          } else {
            const def = ITEMS[slot.id];
            const stackHtml = slot.count > 1
              ? `<span class="inv-stack ${formatStack(slot.count).cls}">${formatStack(slot.count).text}</span>`
              : '';
            html += `
              <button class="inv-slot" data-inv="${i}" title="${def?.name || slot.id}: ${def?.examine || ''}">
                ${itemIcon(slot.id)}
                ${stackHtml}
              </button>`;
          }
        }
        html += '</div>';
        if (!setHtml(body, html)) return;

        body.querySelectorAll('.inv-slot[data-inv]').forEach(btn => {
          const idx = Number(btn.dataset.inv);
          btn.addEventListener('click', () => this.engine.useInventoryItem(idx));
          btn.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const slot = this.engine.player.inventory[idx];
            if (!slot) return;
            const def = ITEMS[slot.id];
            const primary = def.slot ? 'Wield/Wear' : (def.action || 'Use');
            this.showContextMenu(e.clientX, e.clientY, [
              { html: `<strong>${primary}</strong> <span style="color:#ffaa4d">${def.name}</span>`, onClick: () => this.engine.useInventoryItem(idx) },
              { html: `Drop <span style="color:#ffaa4d">${def.name}</span>`, onClick: () => this.engine.dropInventoryItem(idx) },
              { html: `Examine <span style="color:#ffaa4d">${def.name}</span>`, onClick: () => this.engine.addChat(def.examine, 'game') },
              { html: `Cancel`, onClick: () => {} }
            ]);
          });
        });
        break;
      }

      case 'equipment': {
        title.textContent = 'Worn Equipment';
        const eq = p.equipment;
        const b = this.engine.getEquipmentBonuses();
        const activeSet = this.engine.getActiveBarrowsSet();
        const slotEl = (slot, label) => {
          const itemId = eq[slot];
          const countHtml = slot === 'ammo' && eq.ammoCount > 0
            ? `<span class="inv-stack stack-yellow">${formatStack(eq.ammoCount).text}</span>` : '';
          return `
            <button class="eq-slot ${itemId ? 'filled' : ''}" data-eq="${slot}" title="${itemId ? `${ITEMS[itemId]?.name} (Click to unequip)` : label}">
              ${itemId ? itemIcon(itemId) : `<span class="eq-placeholder">${label}</span>`}
              ${countHtml}
            </button>`;
        };
        if (!setHtml(body, `
          <div class="eq-layout">
            <div class="eq-row center">${slotEl('head', 'Head')}</div>
            <div class="eq-row">${slotEl('cape', 'Cape')}${slotEl('neck', 'Neck')}${slotEl('ammo', 'Ammo')}</div>
            <div class="eq-row">${slotEl('weapon', 'Wep')}${slotEl('body', 'Body')}${slotEl('shield', 'Shld')}</div>
            <div class="eq-row center">${slotEl('legs', 'Legs')}</div>
            <div class="eq-row">${slotEl('hands', 'Glove')}${slotEl('feet', 'Boots')}${slotEl('ring', 'Ring')}</div>
          </div>
          <div class="eq-stats">
            <div><span>Attack</span><strong>+${b.att}</strong></div>
            <div><span>Strength</span><strong>+${b.str}</strong></div>
            <div><span>Defence</span><strong>+${b.def}</strong></div>
            <div><span>Magic</span><strong>${b.mag >= 0 ? '+' : ''}${b.mag}</strong></div>
            <div><span>Ranged</span><strong>+${b.rng}</strong></div>
            <div><span>Prayer</span><strong>+${b.pray}</strong></div>
          </div>
          ${activeSet ? `<div class="set-bonus-badge">Active Barrows Set: <strong>${activeSet.toUpperCase()}</strong>!</div>` : ''}
        `)) return;
        body.querySelectorAll('.eq-slot[data-eq]').forEach(btn => {
          btn.addEventListener('click', () => this.engine.unequipSlot(btn.dataset.eq));
        });
        break;
      }

      case 'prayer': {
        const maxPray = this.engine.getBaseLevel('prayer');
        title.textContent = `Prayer (${p.prayer}/${maxPray})`;
        if (!setHtml(body, `
          <div class="prayer-grid">
            ${PRAYERS.map(pr => {
              const active = p.activePrayers.has(pr.id);
              const unlocked = maxPray >= pr.level;
              const badge = pr.overhead === 'melee' ? '⚔' : pr.overhead === 'magic' ? '✦' : pr.overhead === 'ranged' ? '➶' : '★';
              return `
                <button class="prayer-btn ${active ? 'active' : ''} ${!unlocked ? 'locked' : ''}" data-pray="${pr.id}" title="${pr.name} (Lvl ${pr.level}): ${pr.desc}">
                  <span class="pray-icon">${badge}</span>
                  <span class="pray-name">${pr.name.replace('Protect from ', 'Prot. ')}</span>
                  <span class="pray-lvl">Lv ${pr.level}</span>
                </button>`;
            }).join('')}
          </div>
          <div class="panel-hint">Tip: Use Protect from Melee vs Dharok/Guthan/Torag, Protect from Magic vs Ahrim, and Protect from Missiles vs Karil!</div>
        `)) return;
        body.querySelectorAll('.prayer-btn').forEach(btn => {
          btn.addEventListener('click', () => this.engine.togglePrayer(btn.dataset.pray));
        });
        break;
      }

      case 'spellbook': {
        title.textContent = 'Standard Spellbook';
        const magLvl = this.engine.getBaseLevel('magic');
        if (!setHtml(body, `
          <div class="spell-grid">
            ${Object.values(SPELLS).map(sp => {
              const unlocked = magLvl >= sp.level;
              const isAuto = p.autocastSpell === sp.id;
              const runeReq = Object.entries(sp.runes).map(([r, c]) => `${c} ${ITEMS[r]?.name.replace(' rune', '')}`).join(', ') || 'Free';
              return `
                <button class="spell-btn ${isAuto ? 'active' : ''} ${!unlocked ? 'locked' : ''}" data-spell="${sp.id}" title="${sp.name} (Lvl ${sp.level}) — ${sp.desc} | Cost: ${runeReq}">
                  <span class="spell-dot" style="background:${sp.color}"></span>
                  <span class="spell-name">${sp.name}</span>
                  <span class="spell-sub">${sp.type === 'combat' ? `Max ${sp.maxHit}` : sp.type === 'teleport' ? 'Tele' : 'Alch'}</span>
                </button>`;
            }).join('')}
          </div>
          <div class="panel-hint">Autocast: <strong>${p.autocastSpell ? SPELLS[p.autocastSpell].name : 'None (Melee/Ranged)'}</strong></div>
        `)) return;
        body.querySelectorAll('.spell-btn').forEach(btn => {
          btn.addEventListener('click', () => this.engine.castSpell(btn.dataset.spell));
        });
        break;
      }

      case 'skills': {
        const totalLvl = SKILLS.reduce((acc, { id }) => acc + this.engine.getBaseLevel(id), 0);
        title.textContent = `Skills (Total: ${totalLvl})`;
        if (!setHtml(body, `
          <div class="panel-hint">Combat Level: <strong>${this.engine.getCombatLevel()}</strong></div>
          <div class="panel-hint">Slayer (${this.engine.slayer.points} pts): ${this.engine.describeSlayerTask() || 'No task. Talk to Vannaka in Lumbridge.'}</div>
          <div class="skills-grid">
            ${SKILLS.map(({ id, name, icon }) => {
              const base = this.engine.getBaseLevel(id);
              const cur = id === 'hitpoints' ? p.hp : id === 'prayer' ? p.prayer : this.engine.getSkillLevel(id);
              const xp = Math.floor(p.skills[id] || 0);
              const nextXp = base < 99 ? xpForLevel(base + 1) : xp;
              const rem = Math.max(0, nextXp - xp);
              return `
                <div class="skill-cell" title="${name}: ${xp.toLocaleString()} XP (${rem.toLocaleString()} to next level)">
                  <span class="sk-icon">${icon}</span>
                  <div class="sk-info">
                    <span class="sk-name">${name}</span>
                    <span class="sk-lvl">${cur}/${base}</span>
                  </div>
                </div>`;
            }).join('')}
          </div>
        `)) return;
        break;
      }

      case 'combat': {
        const w = this.engine.getPlayerWeapon();
        title.textContent = `Combat (Lvl ${this.engine.getCombatLevel()})`;
        const styles = [
          { id: 'accurate', name: 'Accurate', sub: 'Attack XP' },
          { id: 'aggressive', name: 'Aggressive', sub: 'Strength XP' },
          { id: 'defensive', name: 'Defensive', sub: 'Defence XP' },
          { id: 'controlled', name: 'Controlled', sub: 'Shared XP' },
        ];
        if (!setHtml(body, `
          <div class="combat-wep">Weapon: <strong>${w ? w.name : 'Unarmed'}</strong> (${this.engine.getPlayerCombatStyle().toUpperCase()})</div>
          <div class="style-grid">
            ${styles.map(st => `
              <button class="style-btn ${p.attackStyle === st.id ? 'active' : ''}" data-style="${st.id}">
                <strong>${st.name}</strong>
                <span>${st.sub}</span>
              </button>
            `).join('')}
          </div>
          <button id="btn-autoret" class="wide-btn ${p.autoRetaliate ? 'active' : ''}">
            Auto Retaliate: ${p.autoRetaliate ? 'ON' : 'OFF'}
          </button>
          <div class="spec-box">
            <div class="spec-label">Special Attack: ${p.specEnergy}%</div>
            <div class="spec-bar-track"><div class="spec-bar-fill" style="width:${p.specEnergy}%"></div></div>
            ${w?.spec ? `<button id="btn-spec-panel" class="wide-btn ${p.specActive ? 'active' : ''}">${w.spec.name} (${w.spec.cost}%)</button>` : '<div class="panel-hint">Equip Dragon Dagger, Dragon Scimitar, Abyssal Whip, or Magic Shortbow for Spec.</div>'}
          </div>
        `)) return;
        body.querySelectorAll('.style-btn').forEach(btn => {
          btn.addEventListener('click', () => {
            this.engine.player.attackStyle = btn.dataset.style;
            sfx.click();
            this.renderSidePanel();
          });
        });
        body.querySelector('#btn-autoret').addEventListener('click', () => {
          this.engine.player.autoRetaliate = !this.engine.player.autoRetaliate;
          sfx.click();
          this.renderSidePanel();
        });
        const spBtn = body.querySelector('#btn-spec-panel');
        if (spBtn) {
          spBtn.addEventListener('click', () => {
            const pl = this.engine.player;
            if (pl.specEnergy >= w.spec.cost) {
              pl.specActive = !pl.specActive;
              sfx.click();
              this.renderOrbs();
              this.renderSidePanel();
            }
          });
        }
        break;
      }

      case 'barrows': {
        const log = this.engine.barrows.collectionLog;
        const obtained = ALL_BARROWS_UNIQUES.filter(id => (log[id] || 0) > 0).length;
        title.textContent = `Barrows Log (${obtained}/${ALL_BARROWS_UNIQUES.length})`;
        if (!setHtml(body, `
          <div class="barrows-summary">
            <div>Chests Looted: <strong>${this.engine.barrows.chestsLooted}</strong></div>
            <div>Uniques Found: <strong>${obtained} / ${ALL_BARROWS_UNIQUES.length}</strong></div>
          </div>
          <div class="clog-grid">
            ${ALL_BARROWS_UNIQUES.map(id => {
              const cnt = log[id] || 0;
              const def = ITEMS[id];
              return `
                <div class="clog-item ${cnt > 0 ? 'found' : 'missing'}" title="${def.name}${cnt > 0 ? ` (Obtained x${cnt})` : ' (Not yet obtained)'}">
                  ${itemIcon(id)}
                  ${cnt > 0 ? `<span class="clog-cnt">${cnt}</span>` : ''}
                </div>`;
            }).join('')}
          </div>
          <div class="panel-hint">Slay all 6 brothers & dig their mounds for max unique chance (~18% per full run)!</div>
        `)) return;
        break;
      }

      case 'settings': {
        title.textContent = 'Game Settings';
        if (!setHtml(body, `
          <div class="settings-stack">
            <button id="set-audio" class="wide-btn ${sfx.enabled ? 'active' : ''}">Sound Effects: ${sfx.enabled ? 'ON' : 'OFF'}</button>
            <button id="set-save" class="wide-btn">Save Game Now</button>
            <button id="set-adv" class="wide-btn">${this.resetLabel('set-adv', 'Load Barrows Adventurer (Lv.89)')}</button>
            <button id="set-fresh" class="wide-btn">${this.resetLabel('set-fresh', 'Start Fresh Lumbridge (Lv.3)')}</button>
            <button id="set-title" class="wide-btn">Return to Title Screen</button>
            <div class="controls-guide">
              <strong>Controls:</strong><br/>
              • Tap / Click: Walk, Attack, Interact<br/>
              • Drag / A-D / Arrows: Rotate Camera<br/>
              • Pinch / Wheel: Zoom In &amp; Out<br/>
              • Long-press / Right-click: Options Menu
            </div>
          </div>
        `)) return;
        body.querySelector('#set-audio').addEventListener('click', () => {
          sfx.enabled = !sfx.enabled;
          this.renderSidePanel();
        });
        body.querySelector('#set-save').addEventListener('click', () => {
          const ok = this.engine.saveGame({ cameraAngle: this.renderer.cameraAngle, cameraZoom: this.renderer.cameraZoom });
          this.engine.addChat(ok ? 'Game saved to browser storage!' : 'Could not save game.', 'important');
        });
        body.querySelector('#set-adv').addEventListener('click', () => this.confirmReset('set-adv', () => {
          this.engine.initNewGame('adventurer', true);
          this.engine.markSessionActive(true);
          this.engine.saveGame({ cameraAngle: this.renderer.cameraAngle, cameraZoom: this.renderer.cameraZoom });
          if (this.isMobileLayout()) this.closeMobileOverlays();
          else this.setTab('inventory');
        }));
        body.querySelector('#set-fresh').addEventListener('click', () => this.confirmReset('set-fresh', () => {
          this.engine.initNewGame('fresh', true);
          this.engine.markSessionActive(true);
          this.engine.saveGame({ cameraAngle: this.renderer.cameraAngle, cameraZoom: this.renderer.cameraZoom });
          if (this.isMobileLayout()) this.closeMobileOverlays();
          else this.setTab('inventory');
        }));
        body.querySelector('#set-title').addEventListener('click', () => {
          this.resetArmed = null;
          this.engine.activeModal = 'welcome';
          this.engine.markSessionActive(false);
          this.engine.saveGame({ cameraAngle: this.renderer.cameraAngle, cameraZoom: this.renderer.cameraZoom });
          this.renderAll();
        });
        break;
      }
    }
  }

  renderDialogue() {
    const dlg = this.engine.pendingDialogue;
    if (!dlg) {
      this.el.dialogueBox.style.display = 'none';
      return;
    }
    this.el.dialogueBox.style.display = 'block';
    if (!setHtml(this.el.dialogueBox, `
      <div class="dlg-speaker">${dlg.speaker}</div>
      <div class="dlg-text">${dlg.text}</div>
      <div class="dlg-options">
        ${dlg.options.map((opt, idx) => `<button class="dlg-btn" data-dopt="${idx}">${opt.label}</button>`).join('')}
      </div>
    `)) return;
    this.el.dialogueBox.querySelectorAll('.dlg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const opt = dlg.options[Number(btn.dataset.dopt)];
        this.engine.handleDialogueOption(opt.action);
      });
    });
  }

  renderModal() {
    const mode = this.engine.activeModal;
    if (!mode) {
      this.el.modalBackdrop.style.display = 'none';
      return;
    }
    this.el.modalBackdrop.style.display = 'flex';
    const box = this.el.modalContent;

    if (mode === 'welcome') {
      const hasSave = !!localStorage.getItem(SAVE_KEY);
      if (!setHtml(box, `
        <div class="welcome-modal">
          <div class="welcome-crest">⚔</div>
          <h1>Old School RuneScape</h1>
          <p class="welcome-sub">Featuring Lumbridge Courtyard &amp; the Complete <strong>Barrows Brothers</strong> Minigame</p>
          <div class="welcome-actions">
            ${hasSave ? `<button id="w-continue" class="osrs-gold-btn primary">Continue Saved Adventure</button>` : ''}
            <button id="w-adv" class="osrs-gold-btn primary">${this.resetLabel('w-adv', 'Play as Barrows Adventurer (Lv. 89)')}</button>
            <button id="w-fresh" class="osrs-gold-btn">${this.resetLabel('w-fresh', 'Start Fresh in Lumbridge (Lv. 3)')}</button>
          </div>
          <div class="welcome-features">
            <div><strong>Authentic 600ms Ticks</strong><span>Protection prayers, hit splats, combo-eating &amp; XP drops</span></div>
            <div><strong>6 Barrows Brothers</strong><span>Dharok, Ahrim, Karil, Guthan, Torag &amp; Verac with unique passives</span></div>
            <div><strong>Crypts &amp; Catacombs</strong><span>Dig mounds, hunt the hidden tunnel, loot 24 Barrows uniques!</span></div>
            <div><strong>Slayer</strong><span>Take tasks from Vannaka and spend points on rewards</span></div>
            <div><strong>Mining &amp; Smithing</strong><span>Mine ore, smelt bars and forge bronze to rune gear</span></div>
            <div><strong>King Black Dragon</strong><span>Brave Lumbridge Dungeon to reach the three-headed boss</span></div>
          </div>
        </div>
      `)) return;
      const cBtn = box.querySelector('#w-continue');
      if (cBtn) {
        cBtn.addEventListener('click', () => {
          this.engine.loadGame();
          this.engine.activeModal = null;
          this.engine.markSessionActive(true);
          this.engine.saveGame({ cameraAngle: this.renderer.cameraAngle, cameraZoom: this.renderer.cameraZoom });
          this.renderAll();
        });
      }
      box.querySelector('#w-adv').addEventListener('click', () => this.confirmReset('w-adv', () => {
        this.engine.initNewGame('adventurer', true);
        this.engine.activeModal = null;
        this.engine.markSessionActive(true);
        this.engine.saveGame({ cameraAngle: this.renderer.cameraAngle, cameraZoom: this.renderer.cameraZoom });
        sfx.teleport();
        this.renderAll();
      }));
      box.querySelector('#w-fresh').addEventListener('click', () => this.confirmReset('w-fresh', () => {
        this.engine.initNewGame('fresh', true);
        this.engine.activeModal = null;
        this.engine.markSessionActive(true);
        this.engine.saveGame({ cameraAngle: this.renderer.cameraAngle, cameraZoom: this.renderer.cameraZoom });
        sfx.click();
        this.renderAll();
      }));
      return;
    }

    if (mode === 'bank') {
      const bank = this.engine.player.bank;
      const inv = this.engine.player.inventory;
      if (!setHtml(box, `
        <div class="modal-header">
          <h2>Bank of Gielinor (${bank.length} items)</h2>
          <div class="modal-hdr-actions">
            <button id="bank-dep-all" class="small-osrs-btn">Deposit Inventory</button>
            <button id="modal-close" class="small-osrs-btn danger">✕</button>
          </div>
        </div>
        <div class="bank-split">
          <div>
            <div class="sub-label">Bank Vault (Click: Withdraw 1 | Shift-Click: Withdraw 5 | Right-Click: All)</div>
            <div class="bank-grid">
              ${bank.map((entry, idx) => {
                const def = ITEMS[entry.id];
                const st = formatStack(entry.count);
                return `
                  <button class="inv-slot" data-bidx="${idx}" title="${def?.name} (x${entry.count})">
                    ${itemIcon(entry.id)}
                    <span class="inv-stack ${st.cls}">${st.text}</span>
                  </button>`;
              }).join('')}
            </div>
          </div>
          <div>
            <div class="sub-label">Your Inventory (Click to Deposit)</div>
            <div class="bank-inv-grid">
              ${inv.map((slot, idx) => {
                const def = ITEMS[slot.id];
                return `
                  <button class="inv-slot" data-didx="${idx}" title="Deposit ${def?.name}">
                    ${itemIcon(slot.id)}
                    ${slot.count > 1 ? `<span class="inv-stack ${formatStack(slot.count).cls}">${formatStack(slot.count).text}</span>` : ''}
                  </button>`;
              }).join('')}
            </div>
          </div>
        </div>
      `)) return;
      box.querySelector('#modal-close').addEventListener('click', () => { this.engine.activeModal = null; this.renderModal(); });
      box.querySelector('#bank-dep-all').addEventListener('click', () => this.engine.depositAllInventory());
      box.querySelectorAll('[data-bidx]').forEach(btn => {
        const idx = Number(btn.dataset.bidx);
        btn.addEventListener('click', (e) => this.engine.withdrawFromBank(idx, e.shiftKey ? 5 : 1));
        btn.addEventListener('contextmenu', (e) => { e.preventDefault(); this.engine.withdrawFromBank(idx, 'all'); });
      });
      box.querySelectorAll('[data-didx]').forEach(btn => {
        const idx = Number(btn.dataset.didx);
        btn.addEventListener('click', () => this.engine.depositFromInventory(idx, 'all'));
      });
      return;
    }

    if (mode === 'shop') {
      const gp = this.engine.countItem('coins');
      if (!setHtml(box, `
        <div class="modal-header">
          <h2>Lumbridge General Store — Coins: <span style="color:#ffd94a">${gp.toLocaleString()} gp</span></h2>
          <button id="modal-close" class="small-osrs-btn danger">✕</button>
        </div>
        <div class="shop-grid">
          ${SHOP_STOCK.map(st => {
            const def = ITEMS[st.item];
            const bulk = def.stackable ? 50 : 1;
            return `
              <div class="shop-card">
                <div class="shop-icon">${itemIcon(st.item)}</div>
                <div class="shop-meta">
                  <div class="shop-name">${def.name}</div>
                  <div class="shop-price">${st.price.toLocaleString()} gp</div>
                </div>
                <div class="shop-btns">
                  <button class="small-osrs-btn" data-buy="${st.item}" data-price="${st.price}" data-qty="1">Buy 1</button>
                  ${bulk > 1 ? `<button class="small-osrs-btn" data-buy="${st.item}" data-price="${st.price}" data-qty="${bulk}">Buy ${bulk}</button>` : ''}
                </div>
              </div>`;
          }).join('')}
        </div>
        <div class="sub-label" style="margin-top:10px">Click an item in your inventory below to sell for 60% value:</div>
        <div class="shop-sell-row">
          ${this.engine.player.inventory.map((slot, idx) => slot.id === 'coins' ? '' : `
            <button class="inv-slot" data-sell="${idx}" title="Sell ${ITEMS[slot.id]?.name}">
              ${itemIcon(slot.id)}
              ${slot.count > 1 ? `<span class="inv-stack ${formatStack(slot.count).cls}">${formatStack(slot.count).text}</span>` : ''}
            </button>`).join('')}
        </div>
      `)) return;
      box.querySelector('#modal-close').addEventListener('click', () => { this.engine.activeModal = null; this.renderModal(); });
      box.querySelectorAll('[data-buy]').forEach(btn => {
        btn.addEventListener('click', () => {
          this.engine.buyFromShop(btn.dataset.buy, Number(btn.dataset.price), Number(btn.dataset.qty));
        });
      });
      box.querySelectorAll('[data-sell]').forEach(btn => {
        btn.addEventListener('click', () => this.engine.sellToShop(Number(btn.dataset.sell)));
      });
      return;
    }

    if (mode === 'furnace' || mode === 'anvil') {
      const kind = mode === 'furnace' ? 'smelting' : 'smithing';
      const lvl = this.engine.getBaseLevel('smithing');
      // The anvil lists only what can be made from the bars being carried
      const recipes = kind === 'smelting' ? SMELTING
        : SMITHING.filter(r => Object.keys(r.materials).some(id => this.engine.countItem(id) > 0));
      if (!setHtml(box, `
        <div class="modal-header">
          <h2>${kind === 'smelting' ? 'Furnace: smelt bars' : 'Anvil: smith equipment'} (Smithing ${lvl})</h2>
          <button id="modal-close" class="small-osrs-btn danger">✕</button>
        </div>
        ${recipes.length === 0 ? '<div class="sub-label">You need metal bars to use the anvil. Smelt ore at the furnace first.</div>' : ''}
        <div class="shop-grid">
          ${recipes.map(r => {
            const needs = Object.entries(r.materials)
              .map(([id, n]) => `${this.engine.countItem(id)}/${n} ${ITEMS[id].name.replace(' ore', '').toLowerCase()}`).join(', ');
            const ready = lvl >= r.level && this.engine.hasMaterials(r);
            return `
              <div class="shop-card ${ready ? '' : 'unavailable'}">
                <div class="shop-icon">${itemIcon(r.item)}</div>
                <div class="shop-meta">
                  <div class="shop-name">${ITEMS[r.item].name}</div>
                  <div class="shop-price">Lvl ${r.level}</div>
                  <div class="craft-needs">${needs}</div>
                </div>
                <button class="small-osrs-btn" data-craft="${r.item}" ${ready ? '' : 'disabled'}>Make</button>
              </div>`;
          }).join('')}
        </div>
      `)) return;
      box.querySelector('#modal-close').addEventListener('click', () => { this.engine.activeModal = null; this.renderModal(); });
      box.querySelectorAll('[data-craft]').forEach(btn => {
        btn.addEventListener('click', () => this.engine.startCrafting(kind, btn.dataset.craft));
      });
      return;
    }

    if (mode === 'slayer') {
      const { points, completed } = this.engine.slayer;
      if (!setHtml(box, `
        <div class="modal-header">
          <h2>Slayer Rewards: <span style="color:#ffd94a">${points} points</span></h2>
          <button id="modal-close" class="small-osrs-btn danger">✕</button>
        </div>
        <div class="sub-label">Tasks completed: ${completed}. Tasks pay 12 points, and every fifth pays 30.</div>
        <div class="shop-grid">
          ${SLAYER_REWARDS.map(r => `
            <div class="shop-card ${points >= r.cost ? '' : 'unavailable'}">
              <div class="shop-icon">${r.item ? itemIcon(r.item) : ''}</div>
              <div class="shop-meta">
                <div class="shop-name">${r.name}</div>
                <div class="shop-price">${r.cost} points</div>
                <div class="craft-needs">${r.desc}</div>
              </div>
              <button class="small-osrs-btn" data-reward="${r.id}" ${points >= r.cost ? '' : 'disabled'}>Buy</button>
            </div>`).join('')}
        </div>
      `)) return;
      box.querySelector('#modal-close').addEventListener('click', () => { this.engine.activeModal = null; this.renderModal(); });
      box.querySelectorAll('[data-reward]').forEach(btn => {
        btn.addEventListener('click', () => this.engine.buySlayerReward(btn.dataset.reward));
      });
      return;
    }

    if (mode === 'barrows_loot' && this.engine.lastBarrowsLoot) {
      const loot = this.engine.lastBarrowsLoot;
      if (!setHtml(box, `
        <div class="loot-modal">
          <div class="modal-header">
            <h2>Barrows Chest #${loot.kc} Rewards!</h2>
            <button id="modal-close" class="small-osrs-btn danger">✕</button>
          </div>
          ${loot.gotUnique ? `<div class="unique-banner">★ RARE BARROWS EQUIPMENT DROP! ★</div>` : ''}
          <div class="loot-meta">
            <span>Brothers Defeated: <strong>${loot.brothersKilled}/6</strong></span>
            <span>Reward Potential: <strong>${loot.rewardPotential}%</strong></span>
            <span>Est. Value: <strong style="color:#ffd94a">${loot.totalValue.toLocaleString()} gp</strong></span>
          </div>
          <div class="loot-items-grid">
            ${loot.rewards.map(r => {
              const def = ITEMS[r.id];
              return `
                <div class="loot-card ${r.isUnique ? 'unique' : ''}">
                  <div class="loot-icon">${itemIcon(r.id)}</div>
                  <div class="loot-name">${def?.name}</div>
                  <div class="loot-qty">x${r.count.toLocaleString()}</div>
                  ${r.isNewLog ? `<span class="new-log-tag">NEW LOG!</span>` : ''}
                </div>`;
            }).join('')}
          </div>
          <div class="loot-footer">
            <button id="loot-surface" class="osrs-gold-btn primary">Teleport to Barrows Surface (Next Run!)</button>
            <button id="loot-stay" class="osrs-gold-btn">Close &amp; Stay in Catacombs</button>
          </div>
        </div>
      `)) return;
      box.querySelector('#modal-close').addEventListener('click', () => { this.engine.activeModal = null; this.renderModal(); });
      box.querySelector('#loot-stay').addEventListener('click', () => { this.engine.activeModal = null; this.renderModal(); });
      box.querySelector('#loot-surface').addEventListener('click', () => {
        this.engine.activeModal = null;
        this.engine.castSpell('barrows_teleport');
        this.renderAll();
      });
    }
  }

  renderChat() {
    const filtered = this.engine.chatLog.filter(m => {
      if (this.chatFilter === 'all') return true;
      if (this.chatFilter === 'combat') return m.category === 'combat' || m.category === 'level';
      if (this.chatFilter === 'loot') return m.category === 'loot' || m.category === 'important';
      return m.category === 'game' || m.category === 'important' || m.category === 'level';
    });
    const box = this.el.chatMessages;
    const wasAtBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 24;
    const changed = setHtml(box, filtered.map(m =>
      `<div class="chat-line cat-${m.category}"><span class="chat-ts">[${m.ts}]</span> ${m.text}</div>`
    ).join(''));
    if (changed && wasAtBottom) box.scrollTop = box.scrollHeight; // leave it alone while reading back
    if (this.el.mobileChatPreview) {
      const latest = this.engine.chatLog[this.engine.chatLog.length - 1];
      this.el.mobileChatPreview.textContent = latest ? latest.text : 'Chat';
    }
  }
}
