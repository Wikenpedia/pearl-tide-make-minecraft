// The clock that drives the sea. One full cycle: a long low tide (seabed
// exposed), a short rise, a high tide that floods the beach, and a fall. On top
// of the cycle runs the Great Tide: a countdown after which the sea rises for
// good and the island is lost.

import { TIDE } from './config.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (t) => t * t * (3 - 2 * t);

export class Tide {
  constructor() {
    this.reset();
  }

  reset() {
    this.level = TIDE.lowLevel;
    this.phase = 'low';
    this.timer = TIDE.lowFor;
    this.running = false;
    this.cycles = 0;
    this.total = 0;
    this.greatTimer = TIDE.greatTide;
    this.greatWarned = false;
    this.swamped = false;
    this.greatFrom = TIDE.lowLevel;
  }

  start() {
    this.running = true;
  }

  update(dt) {
    if (!this.running) return;
    this.total += dt;

    if (this.phase === 'great') {
      this.timer -= dt;
      const t = clamp01(1 - this.timer / TIDE.finalRise);
      this.level = this.greatFrom + (TIDE.floodLevel - this.greatFrom) * smooth(t);
      if (this.timer <= 0) {
        this.timer = 0;
        this.level = TIDE.floodLevel;
        this.swamped = true;
      }
      return;
    }

    this.timer -= dt;
    this.greatTimer = Math.max(0, this.greatTimer - dt);
    if (this.greatTimer <= 0) {
      this.phase = 'great';
      this.timer = TIDE.finalRise;
      this.greatFrom = this.level;
      return;
    }

    if (this.phase === 'low') {
      this.level = TIDE.lowLevel;
      if (this.timer <= 0) {
        this.phase = 'rising';
        this.timer = TIDE.riseFor;
      }
    } else if (this.phase === 'rising') {
      const t = clamp01(1 - this.timer / TIDE.riseFor);
      this.level = TIDE.lowLevel + (TIDE.highLevel - TIDE.lowLevel) * smooth(t);
      if (this.timer <= 0) {
        this.phase = 'high';
        this.timer = TIDE.highFor;
        this.level = TIDE.highLevel;
      }
    } else if (this.phase === 'high') {
      this.level = TIDE.highLevel;
      if (this.timer <= 0) {
        this.phase = 'falling';
        this.timer = TIDE.fallFor;
      }
    } else if (this.phase === 'falling') {
      const t = clamp01(1 - this.timer / TIDE.fallFor);
      this.level = TIDE.highLevel - (TIDE.highLevel - TIDE.lowLevel) * smooth(t);
      if (this.timer <= 0) {
        this.phase = 'low';
        this.timer = TIDE.lowFor;
        this.level = TIDE.lowLevel;
        this.cycles++;
      }
    }
  }

  get levelNorm() {
    return clamp01((this.level - TIDE.lowLevel) / (TIDE.highLevel - TIDE.lowLevel));
  }

  get label() {
    if (this.phase === 'low') return 'LOW TIDE';
    if (this.phase === 'rising') return 'TIDE RISING';
    if (this.phase === 'high') return 'HIGH TIDE';
    if (this.phase === 'great') return 'THE GREAT TIDE';
    return 'TIDE FALLING';
  }

  get sub() {
    if (this.phase === 'low') return 'seabed exposed · mine the oyster beds';
    if (this.phase === 'rising') return 'get to high ground';
    if (this.phase === 'high') return 'low ground flooded';
    if (this.phase === 'great') return 'the sea is swallowing the island';
    return 'the seabed returns';
  }

  get clock() {
    const s = Math.max(0, Math.ceil(this.timer));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  get greatClock() {
    const s = Math.max(0, Math.ceil(this.greatTimer));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  get isRising() {
    return this.phase === 'rising' || this.phase === 'great';
  }

  get isHigh() {
    return this.phase === 'high' || this.phase === 'rising' || this.phase === 'great';
  }
}
