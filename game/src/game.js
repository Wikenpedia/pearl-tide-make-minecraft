// PEARL TIDE: the game rules and the glue. It owns the world, the player, the
// tide, the HUD, mining and building, the six oyster pearls, the Tide Shrine,
// and the title / win / lose loop.

import * as THREE from '../vendor/three.module.min.js';
import { Renderer } from './render.js';
import { World } from './world.js';
import { Player } from './player.js';
import { Input } from './input.js';
import { Tide } from './tide.js';
import { Hud } from './hud.js';
import { Audio } from './audio.js';
import { Debris, createPearlMesh } from './decor.js';
import { BLOCK, BLOCKS, HOTBAR, GOAL_PEARLS, PLAYER, TIDE } from './config.js';

const MAX_REACH = 6.2;
const SHRINE_REACH = 5.5;

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.world = new World();
    this.view = new Renderer(canvas, this.world);
    this.player = new Player(this.world);
    this.tide = new Tide();
    this.hud = new Hud();
    this.audio = new Audio();
    this.debris = new Debris(this.view.scene);

    this.state = 'title';
    this.delivered = 0;
    this.pearls = 0;
    this.score = 0;
    this.broken = 0;
    this.placed = 0;
    this.playTime = 0;
    this.hotbar = HOTBAR.map((entry) => ({ ...entry }));
    this.selected = 0;
    this.flights = [];
    this.fades = [];
    this.lastOysterHint = -10;
    this.raycaster = new THREE.Raycaster();
    this.raycaster.far = MAX_REACH;
    this.raycaster.camera = this.view.camera;
    this.tmpDir = new THREE.Vector3();
    this.stepTimer = 0;
    this.wasInWater = false;
    this.underwater = false;
    this.lastTidePhase = this.tide.phase;
    this.greatWarned = false;
    this.winTimer = 0;
    this.endShown = false;
    this.staged = false;
    this.best = this.loadBest();
    this.hud.setBest(this.best);

    this.oysters = this.view.oysters.map((group, i) => {
      const spot = this.world.oysterSpots[i];
      const record = { group, spot, mined: false };
      group.userData.record = record;
      return record;
    });

    this.input = new Input(canvas, {
      onLook: (dx, dy) => this.look(dx, dy),
      onBreak: () => this.tryBreak(),
      onPlace: () => this.tryPlace(),
      onSelect: (index) => this.selectSlot(index),
      onCycle: (dir) => this.selectSlot((this.selected + dir + 4) % 4),
      onOffer: () => this.offerPearl(),
      onRestart: () => this.restart(),
      onMute: () => this.toggleMute(),
      onLock: (locked) => this.onLock(locked),
    });
    this.hud.onAgain = () => this.playAgain();

    document.getElementById('play').addEventListener('click', () => this.start());
    window.addEventListener('keydown', (event) => {
      if (event.code === 'Enter' && this.state === 'title') this.start();
    });

    this.view.setWaterLevel(TIDE.lowLevel);
    this.view.setCinematic(true);
    this.view.setShrineFilled(0);
    this.view.setFocus(this.world.shrine.x, this.world.shrine.y, this.world.shrine.z);
    this.setTitleCamera(0);
    this.hud.setHotbar(this.hotbar, this.selected);
    this.hud.showTitle(true);
    this.hud.setPlaying(false);
    this.hud.setLockHint(false);
    this.hud.update(this.stats());

    this.elapsed = 0;
    window.__game = this;
  }

  // ------------------------------------------------------------------ state

  stats() {
    return {
      pearls: this.delivered,
      carried: this.pearls,
      health: this.player.health,
      score: this.score,
      broken: this.broken,
      placed: this.placed,
      time: this.playTime,
      tide: this.tide,
    };
  }

  loadBest() {
    try {
      return Number(window.localStorage.getItem('pearltide.best') || 0) || 0;
    } catch {
      return 0;
    }
  }

  saveBest() {
    if (this.score <= this.best) return;
    this.best = this.score;
    try {
      window.localStorage.setItem('pearltide.best', String(this.best));
    } catch {
      /* storage may be unavailable */
    }
    this.hud.setBest(this.best);
  }

  setTitleCamera(t) {
    const cam = this.view.camera;
    const drift = Math.sin(t * 0.13);
    cam.position.set(96 + drift * 2.2, 25 + Math.sin(t * 0.2) * 0.5, 106 + Math.cos(t * 0.11) * 2.0);
    cam.up.set(0, 1, 0);
    cam.lookAt(48, 13, 52);
    cam.rotation.z = 0;
  }

  start() {
    if (this.state === 'playing') return;
    this.playAgain();
  }

  playAgain() {
    this.staged = false;
    this.state = 'playing';
    this.delivered = 0;
    this.pearls = 0;
    this.score = 0;
    this.broken = 0;
    this.placed = 0;
    this.playTime = 0;
    this.winTimer = 0;
    this.endShown = false;
    this.greatWarned = false;
    this.flights.length = 0;
    this.fades.length = 0;
    this.selected = 0;
    this.hotbar = HOTBAR.map((entry) => ({ ...entry }));
    for (const record of this.oysters) {
      record.mined = false;
      const hinge = record.group.userData.hinge;
      if (hinge) hinge.rotation.x = -0.9;
      record.group.scale.setScalar(1.3);
      record.group.visible = true;
    }
    this.view.setShrineFilled(0);
    this.view.setGolden(false);
    document.body.classList.remove('golden');
    this.hud.hideEnd();
    this.hud.showTitle(false);
    this.hud.setPlaying(true);
    this.hud.setLockHint(true);
    this.hud.setBest(this.best);
    this.hud.setHotbar(this.hotbar, this.selected);
    this.hud.setTargetHint('');
    this.hud.setActionHint('');
    this.tide.reset();
    this.tide.start();
    this.lastTidePhase = this.tide.phase;
    this.player.respawn();
    this.player.health = PLAYER.maxHealth;
    const shrine = this.world.shrine;
    this.player.lookToward(shrine.x, shrine.y + 2, shrine.z);
    this.view.setWaterLevel(this.tide.level);
    this.view.setCinematic(false);
    this.view.setFocus(this.player.pos.x, this.player.pos.y + 2, this.player.pos.z);
    this.input.enabled = true;
    this.audio.unlock();
    this.input.requestLock();
    this.hud.update(this.stats());
    this.audio.tideTurn();
    this.hud.toast('LOW TIDE · six oyster beds are open · fill the shrine');
  }

  restart() {
    if (this.state === 'title') return;
    this.playAgain();
    this.hud.toast('The tide begins again');
  }

  toggleMute() {
    this.audio.unlock();
    const muted = this.audio.toggleMute();
    this.hud.toast(muted ? 'Sound off' : 'Sound on');
  }

  onLock(locked) {
    if (this.state !== 'playing') return;
    this.hud.setLockHint(!locked);
  }

  look(dx, dy) {
    if (this.state !== 'playing' || this.staged) return;
    this.player.yaw -= dx;
    this.player.pitch = Math.max(-1.45, Math.min(1.45, this.player.pitch - dy));
  }

  selectSlot(index) {
    if (this.state !== 'playing') return;
    this.selected = Math.max(0, Math.min(3, index));
    this.hud.setHotbar(this.hotbar, this.selected);
  }

  syncHotbar() {
    this.hud.setHotbar(this.hotbar, this.selected);
  }

  // ---------------------------------------------------------------- targeting

  voxelRay(origin, dir, maxDist) {
    let x = Math.floor(origin.x);
    let y = Math.floor(origin.y);
    let z = Math.floor(origin.z);
    const stepX = dir.x >= 0 ? 1 : -1;
    const stepY = dir.y >= 0 ? 1 : -1;
    const stepZ = dir.z >= 0 ? 1 : -1;
    const dX = Math.abs(dir.x) < 1e-8 ? Infinity : Math.abs(1 / dir.x);
    const dY = Math.abs(dir.y) < 1e-8 ? Infinity : Math.abs(1 / dir.y);
    const dZ = Math.abs(dir.z) < 1e-8 ? Infinity : Math.abs(1 / dir.z);
    let tX = Math.abs(dir.x) < 1e-8 ? Infinity : (stepX > 0 ? x + 1 - origin.x : origin.x - x) / Math.abs(dir.x);
    let tY = Math.abs(dir.y) < 1e-8 ? Infinity : (stepY > 0 ? y + 1 - origin.y : origin.y - y) / Math.abs(dir.y);
    let tZ = Math.abs(dir.z) < 1e-8 ? Infinity : (stepZ > 0 ? z + 1 - origin.z : origin.z - z) / Math.abs(dir.z);
    let face = [0, 0, 0];
    let dist = 0;

    for (let i = 0; i < 120; i++) {
      if (this.world.solidAt(x, y, z)) {
        return { type: 'block', x, y, z, face, dist };
      }
      if (tX < tY && tX < tZ) {
        dist = tX;
        x += stepX;
        tX += dX;
        face = [-stepX, 0, 0];
      } else if (tY < tZ) {
        dist = tY;
        y += stepY;
        tY += dY;
        face = [0, -stepY, 0];
      } else {
        dist = tZ;
        z += stepZ;
        tZ += dZ;
        face = [0, 0, -stepZ];
      }
      if (dist > maxDist) return null;
    }
    return null;
  }

  getTarget() {
    const camera = this.view.camera;
    camera.getWorldDirection(this.tmpDir);
    const origin = camera.position;
    const block = this.voxelRay(origin, this.tmpDir, MAX_REACH);

    this.raycaster.set(origin, this.tmpDir);
    const visible = this.oysters.filter((o) => !o.mined).map((o) => o.group);
    const hits = this.raycaster.intersectObjects(visible, true);
    if (hits.length > 0) {
      let node = hits[0].object;
      while (node && !node.userData.record) node = node.parent;
      if (node && node.userData.record && !node.userData.record.mined) {
        if (!block || hits[0].distance < block.dist) {
          return { type: 'oyster', record: node.userData.record, dist: hits[0].distance };
        }
      }
    }
    return block;
  }

  // ------------------------------------------------------------------ actions

  tryBreak() {
    if (this.state !== 'playing' || this.staged) return;
    const target = this.getTarget();
    if (!target) return;
    if (target.type === 'oyster') {
      this.mineOyster(target.record);
      return;
    }
    const id = this.world.get(target.x, target.y, target.z);
    if (id === BLOCK.AIR) return;
    const def = BLOCKS[id];
    this.world.set(target.x, target.y, target.z, BLOCK.AIR);
    this.view.rebuildIsland();
    this.view.swing();
    this.broken++;
    this.score += 2;
    this.debris.burst(
      new THREE.Vector3(target.x + 0.5, target.y + 0.5, target.z + 0.5),
      new THREE.Color(def?.dust ?? '#d9c08a'),
      10,
      3.2,
    );
    this.audio.breakBlock(id === BLOCK.STONE ? 'stone' : id === BLOCK.LOG ? 'wood' : 'sand');
    this.syncHotbar();
  }

  tryPlace() {
    if (this.state !== 'playing' || this.staged) return;
    const slot = this.hotbar[this.selected];
    if (!slot || slot.count <= 0) {
      this.hud.toast('No blocks left in this slot', 'warn');
      this.audio.deny();
      return;
    }
    const target = this.getTarget();
    if (!target || target.type !== 'block') return;
    const px = target.x + target.face[0];
    const py = target.y + target.face[1];
    const pz = target.z + target.face[2];
    if (!this.world.inside(px, py, pz)) return;
    if (this.world.get(px, py, pz) !== BLOCK.AIR) return;

    const p = this.player.pos;
    const r = PLAYER.radius;
    const overlaps =
      px + 1 > p.x - r && px < p.x + r &&
      py + 1 > p.y + 0.02 && py < p.y + PLAYER.height &&
      pz + 1 > p.z - r && pz < p.z + r;
    if (overlaps) {
      this.audio.deny();
      return;
    }

    this.world.set(px, py, pz, slot.block);
    slot.count--;
    this.placed++;
    this.score += 3;
    this.view.rebuildIsland();
    this.view.swing();
    this.audio.placeBlock();
    this.debris.burst(new THREE.Vector3(px + 0.5, py + 0.5, pz + 0.5), new THREE.Color(BLOCKS[slot.block].dust), 4, 1.6);
    this.syncHotbar();
  }

  mineOyster(record) {
    if (record.mined) return;
    const spot = record.spot;
    if (this.tide.level > spot.y + 0.9) {
      const now = this.elapsed;
      if (now - this.lastOysterHint > 2.2) {
        this.lastOysterHint = now;
        this.hud.toast('Too deep · wait for low tide', 'warn');
        this.audio.deny();
      }
      return;
    }

    record.mined = true;
    this.flights.push({
      mesh: this.spawnPearlFlight(spot),
      t: 0,
      from: new THREE.Vector3(spot.x, spot.y + 0.35, spot.z),
    });
    this.fades.push({ group: record.group, t: 0 });
    this.debris.burst(new THREE.Vector3(spot.x, spot.y + 0.2, spot.z), new THREE.Color('#3d4f6d'), 14, 2.6);

    this.pearls++;
    this.score += 250;
    this.hotbar[3].count = this.pearls;
    this.audio.pearl();
    this.view.swing();
    this.syncHotbar();
    this.hud.toast(`Black pearl <b>+1</b> · ${this.delivered + this.pearls}/6 found · carry it to the shrine`);
  }

  spawnPearlFlight(spot) {
    const pearl = createPearlMesh(1.25);
    pearl.position.set(spot.x, spot.y + 0.4, spot.z);
    this.view.scene.add(pearl);
    return pearl;
  }

  shrineDistance() {
    const s = this.world.shrine;
    return Math.hypot(this.player.pos.x - s.x, this.player.pos.z - s.z);
  }

  offerPearl() {
    if (this.state !== 'playing') return;
    const shrine = this.world.shrine;
    const near = this.shrineDistance() < SHRINE_REACH && Math.abs(this.player.pos.y - shrine.floorY) < 4.2;
    if (!near) {
      this.hud.toast('Offer pearls at the Tide Shrine on the summit', 'warn');
      this.audio.deny();
      return;
    }
    if (this.pearls <= 0) {
      this.hud.toast(this.delivered >= GOAL_PEARLS
        ? 'The shrine is full'
        : 'No pearls to offer · mine an oyster bed at low tide', 'warn');
      this.audio.deny();
      return;
    }
    const n = Math.min(GOAL_PEARLS - this.delivered, this.pearls);
    this.delivered += n;
    this.pearls -= n;
    this.hotbar[3].count = this.pearls;
    this.score += n * 150;
    this.view.setShrineFilled(this.delivered);
    this.debris.burst(new THREE.Vector3(shrine.x, shrine.altarY, shrine.z), new THREE.Color('#ffe0a0'), 26, 4.6);
    this.audio.shrine();
    this.syncHotbar();
    this.hud.toast(`${n === 1 ? 'Pearl' : `${n} pearls`} offered · <b>${this.delivered}/${GOAL_PEARLS}</b> on the shrine`);
    if (this.delivered >= GOAL_PEARLS) this.beginWin();
  }

  // -------------------------------------------------------------- win / lose

  beginWin() {
    if (this.state !== 'playing') return;
    this.state = 'won';
    this.winTimer = 1.4;
    this.endShown = false;
    this.input.enabled = false;
    this.input.exitLock();
    this.view.setShrineFilled(GOAL_PEARLS);
    this.view.setGolden(true);
    this.view.setCinematic(true);
    document.body.classList.add('golden');
    this.audio.win();
    this.score += 500;
    this.saveBest();
    this.hud.setBest(this.best);
    this.hud.toast('THE TIDE TURNS GOLD · the shrine is full');
    // real-time fallback, so a slow frame rate can never swallow the win screen
    window.setTimeout(() => this.showWinEnd(), 1600);
  }

  showWinEnd() {
    if (this.state !== 'won' || this.endShown) return;
    this.endShown = true;
    this.hud.showEnd('win', { ...this.stats(), best: this.best });
  }

  beginLose(reason) {
    if (this.state !== 'playing') return;
    this.state = 'lost';
    this.loseReason = reason;
    this.input.enabled = false;
    this.input.exitLock();
    this.audio.lose();
    this.saveBest();
    this.hud.setBest(this.best);
    this.hud.showEnd('lose', { ...this.stats(), best: this.best, reason });
    this.hud.setPlaying(true);
  }

  // -------------------------------------------------------------------- loop

  update(dt, elapsed) {
    this.elapsed = elapsed;

    if (this.state === 'title') {
      this.setTitleCamera(elapsed);
      this.view.setWaterLevel(TIDE.lowLevel);
      this.view.setFocus(this.world.shrine.x, this.world.shrine.y, this.world.shrine.z);
      this.view.update(dt, elapsed);
      this.view.render();
      return;
    }

    if (this.state === 'won') {
      this.winCamera(elapsed);
      this.winTimer -= dt;
      if (this.winTimer <= 0) this.showWinEnd();
      this.view.update(dt, elapsed);
      this.view.render();
      return;
    }

    if (this.state === 'lost') {
      this.view.update(dt, elapsed);
      this.view.render();
      return;
    }

    if (!this.staged) {
      this.tide.update(dt);
      this.playTime += dt;
      this.view.setWaterLevel(this.tide.level);
      this.player.update(dt, this.input, this.tide.level);
      this.updateUnderwater();
      this.updateHealth(dt);
      this.updateFootsteps(dt);
      this.audio.update(dt);
      this.audio.setTideIntensity(this.tide.levelNorm);
      this.updateHints();

      if (this.tide.phase !== this.lastTidePhase) {
        this.onTidePhase(this.lastTidePhase, this.tide.phase);
        this.lastTidePhase = this.tide.phase;
      }
      if (!this.greatWarned && this.tide.greatTimer <= 60 && this.tide.phase !== 'great') {
        this.greatWarned = true;
        this.hud.toast('THE GREAT TIDE IS ONE MINUTE AWAY', 'warn');
        this.audio.greatTide();
      }
      if (this.tide.swamped) {
        this.beginLose('great');
        return;
      }
    }

    this.updateFlights(dt);
    this.updateFades(dt);
    this.debris.update(dt);

    if (!this.staged) {
      const camera = this.view.camera;
      camera.position.set(this.player.pos.x, this.player.eyeY, this.player.pos.z);
      camera.rotation.order = 'YXZ';
      camera.rotation.set(this.player.pitch, this.player.yaw, 0);
      this.view.setFocus(this.player.pos.x, this.player.pos.y + 2, this.player.pos.z);
    }

    this.view.update(dt, elapsed);
    this.hud.update(this.stats());
    this.view.render();
  }

  winCamera(t) {
    // the same golden three-quarter view as the title, so the finished shrine
    // and the island sit to the right of the stat card
    const shrine = this.world.shrine;
    const cam = this.view.camera;
    const drift = Math.sin(t * 0.13);
    cam.position.set(94 + drift * 2.0, 23.5 + Math.sin(t * 0.2) * 0.4, 104 + Math.cos(t * 0.11) * 1.8);
    cam.lookAt(36, 11, 44);
    cam.rotation.z = 0;
    this.view.setFocus(shrine.x, shrine.y, shrine.z);
  }

  updateHints() {
    const shrine = this.world.shrine;
    const near = this.shrineDistance() < SHRINE_REACH && Math.abs(this.player.pos.y - shrine.floorY) < 4.2;
    if (near) {
      this.hud.setActionHint(this.pearls > 0 ? 'Offer pearls at the shrine' : 'Mine pearls for the shrine');
    } else {
      this.hud.setActionHint('');
    }

    const target = this.getTarget();
    if (target && target.type === 'oyster') {
      const deep = this.tide.level > target.record.spot.y + 0.9;
      this.hud.setTargetHint(deep ? 'Too deep · wait for low tide' : 'Mine oyster');
    } else {
      this.hud.setTargetHint('');
    }
  }

  onTidePhase(from, to) {
    if (to === 'rising') {
      this.hud.toast('THE TIDE IS TURNING · get to high ground');
      this.audio.tideTurn();
    } else if (to === 'high') {
      this.hud.toast('HIGH TIDE · the low ground is flooded', 'warn');
      this.audio.tideTurn();
    } else if (to === 'falling') {
      this.hud.toast('THE TIDE IS FALLING · the seabed returns');
      this.audio.tideTurn();
    } else if (to === 'low') {
      this.hud.toast('LOW TIDE · the oyster beds are open');
      this.audio.tideTurn();
    } else if (to === 'great') {
      this.hud.toast('THE GREAT TIDE · the island is drowning', 'warn');
      this.audio.greatTide();
    }
    void from;
  }

  updateUnderwater() {
    const under = this.player.headUnderwater;
    if (under !== this.underwater) {
      this.underwater = under;
      this.view.setUnderwater(under);
      document.body.classList.toggle('underwater', under);
      if (under) {
        this.audio.splash();
        this.hud.toast('Underwater · swim up', 'warn');
      }
    }
    const inWater = this.player.inWater;
    if (inWater && !this.wasInWater) this.audio.splash();
    this.wasInWater = inWater;
  }

  updateHealth(dt) {
    if (this.player.headUnderwater) {
      this.player.health -= dt * 1.1;
      if (this.player.health <= 0) {
        this.player.health = 0;
        this.beginLose(this.tide.isHigh ? 'swept' : 'drowned');
      }
    }
  }

  updateFlights(dt) {
    for (let i = this.flights.length - 1; i >= 0; i--) {
      const f = this.flights[i];
      f.t += dt;
      const rise = Math.min(1, f.t / 0.45);
      const homing = Math.max(0, Math.min(1, (f.t - 0.45) / 0.55));
      const target = new THREE.Vector3(this.player.pos.x, this.player.eyeY - 0.25, this.player.pos.z);
      const lifted = new THREE.Vector3(f.from.x, f.from.y + 0.9, f.from.z);
      const pos = lifted.clone().lerp(target, homing * homing);
      f.mesh.position.copy(pos);
      f.mesh.position.y += Math.sin(Math.min(1, f.t * 6) * Math.PI * 0.5) * (1 - rise) * 0.3;
      f.mesh.rotation.y += dt * 3.2;
      const scale = 1 - homing * 0.75;
      f.mesh.scale.setScalar(scale);
      if (homing >= 1) {
        this.view.scene.remove(f.mesh);
        this.flights.splice(i, 1);
        this.debris.burst(f.mesh.position, new THREE.Color('#ffe8b0'), 8, 1.8);
      }
    }
  }

  updateFades(dt) {
    for (let i = this.fades.length - 1; i >= 0; i--) {
      const f = this.fades[i];
      f.t += dt;
      const hinge = f.group.userData.hinge;
      if (hinge) hinge.rotation.x = -0.42 - Math.min(1, f.t / 0.3) * 0.7;
      if (f.t > 0.5) {
        const s = Math.max(0, 1 - (f.t - 0.5) / 0.45);
        f.group.scale.setScalar(1.3 * s);
      }
      if (f.t > 1) {
        f.group.visible = false;
        this.fades.splice(i, 1);
      }
    }
  }

  updateFootsteps(dt) {
    const speed = Math.hypot(this.player.vel.x, this.player.vel.z);
    if (this.player.onGround && speed > 1.4 && !this.player.inWater) {
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.stepTimer = 0.42;
        this.audio.step();
      }
    } else {
      this.stepTimer = 0;
    }
  }

  // ----------------------------------------------------------- screenshot mode

  stageShot(name) {
    this.staged = true;
    this.state = 'playing';
    this.tide.reset();
    this.tide.level = TIDE.lowLevel;
    this.tide.running = false;
    this.view.setWaterLevel(this.tide.level);
    this.view.setCinematic(false);
    this.hud.showTitle(false);
    this.hud.setPlaying(true);
    this.hud.hideLockHint();
    this.hud.hideEnd();
    this.input.enabled = false;
    this.view.setShrineFilled(this.delivered);

    if (name === 'play') this.stagePlay();
    else if (name === 'tide') this.stageTide();
    else if (name === 'win') this.stageWin();
    else if (name === 'title') this.stageTitle();

    this.hud.update(this.stats());
    this.view.setFocus(
      name === 'title' || name === 'win' ? this.world.shrine.x : this.player.pos.x,
      name === 'title' || name === 'win' ? this.world.shrine.y : this.player.pos.y + 2,
      name === 'title' || name === 'win' ? this.world.shrine.z : this.player.pos.z,
    );
  }

  placePlayerAt(x, z, lookAt) {
    const ground = this.world.surfaceY(Math.floor(x), Math.floor(z));
    this.player.pos.set(x, ground + 0.02, z);
    this.player.vel.set(0, 0, 0);
    this.player.health = PLAYER.maxHealth;
    this.player.lookToward(lookAt.x, lookAt.y, lookAt.z);
    this.view.camera.position.set(this.player.pos.x, this.player.eyeY, this.player.pos.z);
    this.view.camera.rotation.order = 'YXZ';
    this.view.camera.rotation.set(this.player.pitch, this.player.yaw, 0);
  }

  stagePlay() {
    // The south bed, seen from the low-tide seabed: the oyster in the
    // foreground, the beach terraces and the palm-covered hill behind it.
    const spot = this.world.oysterSpots.reduce((best, s) => (
      Math.abs(s.z - 92) < Math.abs(best.z - 92) ? s : best
    ), this.world.oysterSpots[0]);
    const cx = this.world.sx / 2;
    const cz = this.world.sz / 2;
    let dx = spot.x - cx;
    let dz = spot.z - cz;
    const len = Math.hypot(dx, dz) || 1;
    dx /= len;
    dz /= len;
    const dist = 6.2;
    const px = spot.x + dx * dist;
    const pz = spot.z + dz * dist;
    this.placePlayerAt(px, pz, { x: spot.x, y: spot.y + 0.15, z: spot.z });
    // a slightly raised camera: the bed fills the lower third, the painted
    // terraces and palm crowns sit above it, and the crosshair stays on the pearl
    const camY = this.player.eyeY + 1.15;
    this.player.yaw = Math.atan2(-(spot.x - px), -(spot.z - pz));
    this.player.pitch = Math.atan2((spot.y + 0.15) - camY, dist) + 0.10;
    this.view.camera.position.set(px, camY, pz);
    this.view.camera.rotation.order = 'YXZ';
    this.view.camera.rotation.set(this.player.pitch, this.player.yaw, 0);

    const record = this.oysters.find((o) => o.spot === spot);
    if (record) {
      record.group.userData.hinge.rotation.x = -1.32;
      record.group.userData.pearl.userData.glow.material.opacity = 1;
    }
    this.view.handSwing = 0.62;
    this.delivered = 2;
    this.pearls = 1;
    this.hotbar[3].count = 1;
    this.broken = 9;
    this.placed = 4;
    this.score = 1080;
    this.playTime = 96;
    this.view.setShrineFilled(2);
    this.hud.setTargetHint('Mine oyster');
    this.hud.setActionHint('');
    this.hud.setHotbar(this.hotbar, this.selected);
  }

  stageTide() {
    this.tide.phase = 'high';
    this.tide.timer = 24;
    this.tide.level = TIDE.highLevel;
    this.tide.running = false;
    this.view.setWaterLevel(this.tide.level);

    const tx = 56;
    const tz = 97;
    const base = this.world.surfaceY(tx, tz);
    const height = 11;
    for (let i = 0; i < height; i++) this.world.set(tx, base + i, tz, BLOCK.STONE);
    for (let i = 1; i <= 7; i++) this.world.set(tx, base + height - 1, tz - i, BLOCK.LOG);
    this.view.rebuildIsland();

    this.player.pos.set(tx + 0.5, base + height + 0.02, tz + 0.5);
    this.player.vel.set(0, 0, 0);
    this.player.health = PLAYER.maxHealth;
    this.player.lookToward(this.world.shrine.x, this.world.shrine.y + 1, this.world.shrine.z);
    this.player.pitch -= 0.30;
    this.view.camera.position.set(this.player.pos.x, this.player.eyeY, this.player.pos.z);
    this.view.camera.rotation.order = 'YXZ';
    this.view.camera.rotation.set(this.player.pitch, this.player.yaw, 0);

    this.delivered = 3;
    this.pearls = 0;
    this.broken = 12;
    this.placed = 13;
    this.score = 1420;
    this.playTime = 138;
    this.hotbar[3].count = 0;
    this.view.setShrineFilled(3);
    this.hud.setHotbar(this.hotbar, 2);
    this.view.handSwing = 0;
    this.placed = 18;
    this.score = 1490;
  }

  stageWin() {
    this.delivered = GOAL_PEARLS;
    this.pearls = 0;
    this.broken = 31;
    this.placed = 18;
    this.score = 3060;
    this.playTime = 228;
    this.best = Math.max(this.best, this.score);
    this.state = 'won';
    this.winTimer = 999;
    this.endShown = true;
    this.view.setGolden(true);
    this.view.setShrineFilled(GOAL_PEARLS);
    this.view.setCinematic(true);
    document.body.classList.add('golden');
    document.body.classList.add('playing');
    this.winCamera(0);
    this.hud.setBest(this.best);
    this.hud.setHotbar(this.hotbar, 0);
    this.hud.showEnd('win', { ...this.stats(), best: this.best });
  }

  stageTitle() {
    this.state = 'title';
    this.view.setCinematic(true);
    this.hud.showTitle(true);
    this.hud.setPlaying(false);
    this.view.setGolden(false);
    this.setTitleCamera(0);
  }
}
