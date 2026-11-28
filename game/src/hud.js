// The dense in-play HUD: shrine pearls, carried pearls, the tide clock, the
// Great Tide countdown, hearts, score, time, mined/placed counters, the hotbar,
// the idle hints and the two end screens. Only values that change touch the DOM.

import { BLOCKS, GOAL_PEARLS } from './config.js';
import { tileIcon } from './textures.js';

const fmtTime = (seconds) => {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export class Hud {
  constructor() {
    this.el = {
      hud: document.getElementById('hud'),
      pearls: document.getElementById('pearls'),
      goal: document.getElementById('pearl-goal'),
      pips: document.getElementById('pearl-pips'),
      carried: document.getElementById('carried'),
      phase: document.getElementById('tide-phase'),
      clock: document.getElementById('tide-clock'),
      fill: document.getElementById('tide-fill'),
      sub: document.getElementById('tide-sub'),
      tidePanel: document.getElementById('tide-panel'),
      great: document.getElementById('great-tide'),
      greatClock: document.getElementById('great-clock'),
      hearts: document.getElementById('hearts'),
      score: document.getElementById('score'),
      timer: document.getElementById('timer'),
      broken: document.getElementById('broken'),
      placed: document.getElementById('placed'),
      hotbar: document.getElementById('hotbar'),
      lockHint: document.getElementById('lock-hint'),
      toasts: document.getElementById('toasts'),
      best: document.getElementById('best-score'),
      action: document.getElementById('action-hint'),
      actionLabel: document.getElementById('action-label'),
      target: document.getElementById('target-hint'),
      targetLabel: document.getElementById('target-label'),
      win: document.getElementById('win'),
      lose: document.getElementById('lose'),
      winStats: document.getElementById('win-stats'),
      loseStats: document.getElementById('lose-stats'),
      winBest: document.getElementById('win-best'),
      loseBest: document.getElementById('lose-best'),
      loseEyebrow: document.getElementById('lose-eyebrow'),
      loseTitle: document.getElementById('lose-title'),
      loseSub: document.getElementById('lose-sub'),
      loseTip: document.getElementById('lose-tip'),
    };
    this.cache = {};
    this.iconCache = new Map();
    this.buildHearts();
    this.buildPips();
    this.buildHotbar();
    document.getElementById('win-again').addEventListener('click', () => this.onAgain?.());
    document.getElementById('lose-retry').addEventListener('click', () => this.onAgain?.());
  }

  icon(tile) {
    if (!this.iconCache.has(tile)) this.iconCache.set(tile, tileIcon(tile));
    return this.iconCache.get(tile);
  }

  buildHearts() {
    this.el.hearts.innerHTML = '';
    this.heartEls = [];
    for (let i = 0; i < 5; i++) {
      const heart = document.createElement('span');
      heart.className = 'heart';
      heart.textContent = '♥';
      this.el.hearts.appendChild(heart);
      this.heartEls.push(heart);
    }
  }

  buildPips() {
    this.el.pips.innerHTML = '';
    this.pipEls = [];
    for (let i = 0; i < GOAL_PEARLS; i++) {
      const pip = document.createElement('span');
      pip.className = 'pip';
      this.el.pips.appendChild(pip);
      this.pipEls.push(pip);
    }
    this.el.goal.textContent = String(GOAL_PEARLS);
  }

  buildHotbar() {
    this.el.hotbar.innerHTML = '';
    this.slotEls = [];
    for (let i = 0; i < 4; i++) {
      const slot = document.createElement('div');
      slot.className = 'slot';
      slot.innerHTML = `
        <span class="num">${i + 1}</span>
        <span class="icon"></span>
        <span class="name"></span>
        <span class="count">0</span>`;
      this.el.hotbar.appendChild(slot);
      this.slotEls.push({
        root: slot,
        icon: slot.querySelector('.icon'),
        name: slot.querySelector('.name'),
        count: slot.querySelector('.count'),
      });
    }
  }

  setHotbar(hotbar, selected) {
    for (let i = 0; i < 4; i++) {
      const item = hotbar[i];
      const slot = this.slotEls[i];
      if (!item) continue;
      const def = BLOCKS[item.block];
      const tile = def ? def.top : 0;
      slot.icon.style.backgroundImage = `url(${this.icon(tile)})`;
      slot.name.textContent = item.name;
      slot.count.textContent = String(item.count);
      slot.root.classList.toggle('selected', i === selected);
      slot.root.classList.toggle('empty-slot', item.count <= 0);
    }
  }

  setPlaying(on) {
    document.body.classList.toggle('playing', on);
  }

  showTitle(on) {
    document.getElementById('title').classList.toggle('hidden', !on);
  }

  setLockHint(visible) {
    this.el.lockHint.classList.toggle('hide', !visible);
  }

  hideLockHint() {
    this.el.lockHint.classList.add('hide');
  }

  setTargetHint(text) {
    if (this.cache.target === text) return;
    this.cache.target = text;
    if (text) {
      this.el.targetLabel.textContent = text;
      this.el.target.classList.add('show');
    } else {
      this.el.target.classList.remove('show');
    }
  }

  setActionHint(text) {
    if (this.cache.action === text) return;
    this.cache.action = text;
    if (text) {
      this.el.actionLabel.textContent = text;
      this.el.action.classList.add('show');
    } else {
      this.el.action.classList.remove('show');
    }
  }

  toast(html, cls = '') {
    const toast = document.createElement('div');
    toast.className = `toast ${cls}`.trim();
    toast.innerHTML = html;
    this.el.toasts.appendChild(toast);
    window.setTimeout(() => toast.remove(), 3300);
  }

  setBest(value) {
    this.el.best.textContent = String(value);
    this.el.winBest.textContent = String(value);
    this.el.loseBest.textContent = String(value);
  }

  statCard(label, value, accent = false) {
    return `<div class="stat${accent ? ' accent' : ''}"><span class="stat-label">${label}</span><b class="stat-value">${value}</b></div>`;
  }

  showEnd(kind, data) {
    const isWin = kind === 'win';
    document.body.classList.add('ended');
    this.setTargetHint('');
    this.setActionHint('');
    this.el.lockHint.classList.add('hide');
    if (isWin) {
      this.el.winStats.innerHTML = [
        this.statCard('Pearls', `${data.pearls} / ${GOAL_PEARLS}`, true),
        this.statCard('Time', fmtTime(data.time)),
        this.statCard('Score', String(data.score), true),
        this.statCard('Mined', String(data.broken)),
        this.statCard('Placed', String(data.placed)),
        this.statCard('Best score', String(data.best)),
      ].join('');
      this.el.winBest.textContent = String(data.best);
      this.el.win.classList.add('show');
      this.el.win.setAttribute('aria-hidden', 'false');
    } else {
      const copy = {
        drowned: {
          eyebrow: 'THE WATER CLOSED OVER YOU',
          title: 'DROWNED',
          sub: 'Your air ran out in the deep water beyond the reef.',
          tip: 'Swim up with Space before your hearts empty. At low tide the seabed is walkable — that is when the oysters open.',
        },
        swept: {
          eyebrow: 'THE CURRENT TOOK YOU',
          title: 'SWEPT AWAY',
          sub: 'The high tide caught you in the shallows and pulled you off the island.',
          tip: 'When the tide turns, climb to the shrine or build a tower of stone. The low ground floods to 13 blocks.',
        },
        great: {
          eyebrow: 'THE GREAT TIDE ARRIVED',
          title: 'THE ISLAND IS LOST',
          sub: 'The sea rose over the shrine. Six pearls were still waiting in the seabed.',
          tip: 'The Great Tide has a clock. Mine one bed, offer the pearl at the shrine, then dive for the next — do not wait for the perfect run.',
        },
      }[data.reason] ?? {
        eyebrow: 'THE SEA TOOK YOU',
        title: 'SWEPT AWAY',
        sub: 'The water carried you out.',
        tip: 'Watch the tide clock. Low tide is the only time the oyster beds open.',
      };
      this.el.loseEyebrow.textContent = copy.eyebrow;
      this.el.loseTitle.textContent = copy.title;
      this.el.loseSub.textContent = copy.sub;
      this.el.loseTip.textContent = copy.tip;
      this.el.loseStats.innerHTML = [
        this.statCard('Pearls', `${data.pearls} / ${GOAL_PEARLS}`, true),
        this.statCard('Score', String(data.score), true),
        this.statCard('Time', fmtTime(data.time)),
        this.statCard('Mined', String(data.broken)),
        this.statCard('Placed', String(data.placed)),
        this.statCard('Best score', String(data.best)),
      ].join('');
      this.el.loseBest.textContent = String(data.best);
      this.el.lose.classList.add('show');
      this.el.lose.setAttribute('aria-hidden', 'false');
    }
  }

  hideEnd() {
    this.el.win.classList.remove('show');
    this.el.lose.classList.remove('show');
    this.el.win.setAttribute('aria-hidden', 'true');
    this.el.lose.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('ended');
  }

  update(state) {
    const c = this.cache;
    if (c.pearls !== state.pearls) {
      c.pearls = state.pearls;
      this.el.pearls.textContent = String(state.pearls);
      this.pipEls.forEach((pip, i) => pip.classList.toggle('on', i < state.pearls));
    }
    if (c.carried !== state.carried) {
      c.carried = state.carried;
      this.el.carried.textContent = String(state.carried);
      this.el.carried.classList.toggle('has', state.carried > 0);
    }
    if (c.phase !== state.tide.label) {
      c.phase = state.tide.label;
      this.el.phase.textContent = state.tide.label;
      this.el.sub.textContent = state.tide.sub;
      this.el.tidePanel.classList.toggle('rising', state.tide.isRising);
    }
    if (c.clock !== state.tide.clock) {
      c.clock = state.tide.clock;
      this.el.clock.textContent = state.tide.clock;
    }
    if (c.great !== state.tide.greatClock) {
      c.great = state.tide.greatClock;
      this.el.greatClock.textContent = state.tide.greatClock;
      this.el.great.classList.toggle('urgent', state.tide.greatTimer < 60 || state.tide.phase === 'great');
    }
    const width = `${(6 + state.tide.levelNorm * 94).toFixed(1)}%`;
    if (c.fill !== width) {
      c.fill = width;
      this.el.fill.style.width = width;
    }
    const health = Math.max(0, Math.ceil(state.health - 0.0001));
    if (c.health !== health) {
      c.health = health;
      this.heartEls.forEach((heart, i) => {
        heart.classList.toggle('empty', i >= health);
        heart.classList.toggle('lost', i === health);
      });
    }
    if (c.score !== state.score) {
      c.score = state.score;
      this.el.score.textContent = String(state.score);
    }
    if (c.timer !== state.time) {
      c.timer = state.time;
      this.el.timer.textContent = fmtTime(state.time);
    }
    if (c.broken !== state.broken) {
      c.broken = state.broken;
      this.el.broken.textContent = String(state.broken);
    }
    if (c.placed !== state.placed) {
      c.placed = state.placed;
      this.el.placed.textContent = String(state.placed);
    }
  }
}
