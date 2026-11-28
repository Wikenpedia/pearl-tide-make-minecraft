// First-person movement and swimming. The player is a small box that collides
// with the voxel grid; when the sea is over their head their air runs out.

import * as THREE from '../vendor/three.module.min.js';
import { PLAYER, TIDE } from './config.js';

const EPS = 0.0001;

export class Player {
  constructor(world) {
    this.world = world;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.yaw = Math.PI;
    this.pitch = 0;
    this.onGround = false;
    this.health = PLAYER.maxHealth;
    this.bob = 0;
    this.inWater = false;
    this.headUnder = false;
    this.sprinting = false;
    this.respawn();
  }

  respawn() {
    const spawn = this.world.spawn;
    this.pos.set(spawn.x + 0.5, spawn.y + 0.02, spawn.z + 0.5);
    this.vel.set(0, 0, 0);
    this.health = PLAYER.maxHealth;
    this.onGround = false;
  }

  lookToward(x, y, z) {
    const dx = x - this.pos.x;
    const dz = z - this.pos.z;
    this.yaw = Math.atan2(-dx, -dz);
    const dist = Math.hypot(dx, dz);
    this.pitch = Math.max(-1.35, Math.min(1.35, Math.atan2(y - (this.pos.y + PLAYER.eye), dist)));
  }

  collideAt(px, py, pz) {
    const r = PLAYER.radius;
    const minX = Math.floor(px - r);
    const maxX = Math.floor(px + r - EPS);
    const minY = Math.floor(py + EPS);
    const maxY = Math.floor(py + PLAYER.height - EPS);
    const minZ = Math.floor(pz - r);
    const maxZ = Math.floor(pz + r - EPS);
    for (let y = minY; y <= maxY; y++) {
      for (let z = minZ; z <= maxZ; z++) {
        for (let x = minX; x <= maxX; x++) {
          if (this.world.solidAt(x, y, z)) return true;
        }
      }
    }
    return false;
  }

  // World-space point checked for water depth; the sea has no per-block volume.
  waterDepthAt(x, y, z, level) {
    if (level <= y) return 0;
    const groundY = this.world.topY(Math.floor(x), Math.floor(z));
    const floor = Math.max(groundY + 1, 0);
    return Math.max(0, level - Math.max(y, floor));
  }

  update(dt, input, level) {
    const forward = (input.forward ? 1 : 0) - (input.back ? 1 : 0);
    const strafe = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    this.sprinting = input.sprint;

    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    let dx = -sin * forward + cos * strafe;
    let dz = -cos * forward - sin * strafe;
    const len = Math.hypot(dx, dz);
    if (len > 0) {
      dx /= len;
      dz /= len;
    }

    this.inWater = level > this.pos.y + 0.25;
    this.headUnder = level > this.pos.y + PLAYER.eye;

    let speed = input.sprint ? PLAYER.sprint : PLAYER.walk;
    if (this.inWater) speed *= 0.66;
    const targetX = dx * speed;
    const targetZ = dz * speed;
    const accel = this.onGround ? 16 : this.inWater ? 6 : 5.5;
    this.vel.x += (targetX - this.vel.x) * Math.min(1, accel * dt);
    this.vel.z += (targetZ - this.vel.z) * Math.min(1, accel * dt);

    if (this.inWater) {
      this.vel.y -= PLAYER.gravity * 0.22 * dt;
      this.vel.y *= Math.pow(0.12, dt);
      if (input.jump) this.vel.y = Math.max(this.vel.y, 3.5);
      if (input.jump && this.headUnder) this.vel.y = Math.max(this.vel.y, 4.4);
      this.vel.y = Math.max(this.vel.y, -3.2);
    } else {
      this.vel.y -= PLAYER.gravity * dt;
      if (input.jump && this.onGround) {
        this.vel.y = PLAYER.jump;
        this.onGround = false;
      }
    }

    // Horizontal collision, resolved on one axis at a time.
    const nextX = this.pos.x + this.vel.x * dt;
    if (!this.collideAt(nextX, this.pos.y, this.pos.z)) this.pos.x = nextX;
    else this.vel.x = 0;

    const nextZ = this.pos.z + this.vel.z * dt;
    if (!this.collideAt(this.pos.x, this.pos.y, nextZ)) this.pos.z = nextZ;
    else this.vel.z = 0;

    const nextY = this.pos.y + this.vel.y * dt;
    if (!this.collideAt(this.pos.x, nextY, this.pos.z)) {
      this.pos.y = nextY;
      this.onGround = false;
    } else {
      if (this.vel.y < 0) this.onGround = true;
      this.vel.y = 0;
    }

    if (this.pos.y < -6) {
      this.respawn();
    }

    const moving = len > 0 && this.onGround;
    if (moving) this.bob += dt * (input.sprint ? 13 : 9.5);
    else this.bob += dt * 1.2;

    // gentle health recovery on dry, safe ground
    if (!this.inWater && this.health < PLAYER.maxHealth) {
      this.health = Math.min(PLAYER.maxHealth, this.health + dt * 0.42);
    }
  }

  get eyeY() {
    return this.pos.y + PLAYER.eye + (this.onGround ? Math.sin(this.bob) * 0.028 : 0);
  }

  get headUnderwater() {
    return this.headUnder;
  }

  cameraHeight() {
    return this.eyeY;
  }
}

export const TIDE_LOW = TIDE.lowLevel;
