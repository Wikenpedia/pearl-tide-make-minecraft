// The voxel world: a large island of beach terraces around a palm forest, a
// rocky highland with the Tide Shrine, a cliff shoulder and a green valley
// cutting down to the sea, plus two offshore islets. Block data is a flat
// Uint8Array; the world also carries the positions of everything that is not a
// block (palms, shells, corals, crystals, the shrine, the oysters) so the
// renderer can build them.

import { BLOCK, SIZE, SEED, OYSTERS, SHRINE, ISLETS } from './config.js';
import { mulberry32, fbm } from './random.js';

export class World {
  constructor(seed = SEED) {
    this.sx = SIZE.x;
    this.sy = SIZE.y;
    this.sz = SIZE.z;
    this.data = new Uint8Array(this.sx * this.sy * this.sz);
    this.trees = [];
    this.shells = [];
    this.corals = [];
    this.rocks = [];
    this.crystals = [];
    this.pools = [];
    this.oysterSpots = [];
    this.islets = ISLETS.map((i) => ({ ...i }));
    this.rng = mulberry32(seed);
    this.generate(seed);
  }

  index(x, y, z) {
    return x + this.sx * (z + this.sz * y);
  }

  inside(x, y, z) {
    return x >= 0 && y >= 0 && z >= 0 && x < this.sx && y < this.sy && z < this.sz;
  }

  get(x, y, z) {
    if (y < 0) return BLOCK.STONE;
    if (!this.inside(x, y, z)) return BLOCK.AIR;
    return this.data[this.index(x, y, z)];
  }

  set(x, y, z, block) {
    if (!this.inside(x, y, z)) return;
    this.data[this.index(x, y, z)] = block;
  }

  solidAt(x, y, z) {
    const b = this.get(x, y, z);
    return b !== BLOCK.AIR;
  }

  // Top-most solid block's y at a column, or -1 for an empty column.
  topY(x, z) {
    for (let y = this.sy - 1; y >= 0; y--) {
      if (this.get(x, y, z) !== BLOCK.AIR) return y;
    }
    return -1;
  }

  surfaceY(x, z) {
    return this.topY(x, z) + 1;
  }

  heightField(x, z) {
    const cx = this.sx / 2;
    const cz = this.sz / 2;
    const dx = x - cx;
    const dz = z - cz;
    // A large wobble bends the radial bands into bays and headlands.
    const wobble = (fbm(x * 0.045, z * 0.045, 41, 3) - 0.5) * 9;
    const r = Math.hypot(dx, dz) + wobble;
    let h;
    if (r < 9) h = 22.6 + (9 - r) * 0.05;
    else if (r < 15) h = 22.6 - (r - 9) * 1.02;
    else if (r < 23) h = 16.5 - (r - 15) * 0.6;
    else if (r < 30) h = 11.7 - (r - 23) * 0.35;
    else if (r < 38) h = 9.25 - (r - 30) * 0.3;
    else if (r < 46) h = 6.85 - (r - 38) * 0.34;
    else h = 4.4;

    // rolling ground detail and sandy knolls, so nothing is a flat sheet
    h += (fbm(x * 0.12, z * 0.12, 7, 2) - 0.5) * 2.0;
    h += Math.max(0, fbm(x * 0.055, z * 0.055, 19, 2) - 0.58) * 9;

    // a rocky mesa shoulder north-west of the summit: a shelf with cliff edges
    const mesa = fbm(x * 0.05 + 11, z * 0.05 - 5, 77, 2);
    if (mesa > 0.55 && r > 11 && r < 27) h += 5.0 + (mesa - 0.55) * 12;

    // a green valley cutting north-east down to the sea
    const ang = Math.atan2(dz, dx);
    const wedge = Math.max(0, 1 - Math.abs(ang + 0.95) / 0.17);
    if (wedge > 0 && r > 13 && r < 44) h -= 6.5 * wedge * wedge;

    // offshore islets: sharp little islands with beaches of their own
    for (const islet of ISLETS) {
      const d = Math.hypot(x - islet.x, z - islet.z);
      if (d < islet.r + 4.5) {
        const lift = islet.h - (d / (islet.r + 4.5)) * 13;
        const ragged = lift + (fbm(x * 0.35, z * 0.35, 5, 2) - 0.5) * 1.4;
        h = Math.max(h, ragged);
      }
    }

    if (r > 46) h -= (r - 46) * 0.5;
    return Math.max(3, Math.min(30, Math.round(h)));
  }

  surfaceBlock(h) {
    if (h >= 21) return BLOCK.STONE;
    if (h >= 10) return BLOCK.GRASS;
    if (h >= 8) return BLOCK.SAND;
    return BLOCK.WET_SAND;
  }

  generate(seed) {
    const rng = this.rng;

    for (let z = 0; z < this.sz; z++) {
      for (let x = 0; x < this.sx; x++) {
        const h = this.heightField(x, z);
        const surface = this.surfaceBlock(h);
        for (let y = 0; y <= h; y++) {
          let block;
          if (y === h) block = surface;
          else if (y >= h - 3 && h >= 9) block = surface === BLOCK.GRASS ? BLOCK.DIRT : BLOCK.STONE;
          else block = BLOCK.STONE;
          this.set(x, y, z, block);
        }
      }
    }

    // Rock pools holding clear water above the tide line.
    this.carvePool(43, 45, 2.7);
    this.carvePool(71, 45, 2.2);
    this.carvePool(47, 73, 2.4);

    // Boulders: seabed, beach and rocky highland.
    for (let i = 0; i < 46; i++) {
      const a = rng() * Math.PI * 2;
      const rr = 12 + rng() * 29;
      const bx = Math.round(this.sx / 2 + Math.cos(a) * rr);
      const bz = Math.round(this.sz / 2 + Math.sin(a) * rr);
      if (bx < 3 || bz < 3 || bx >= this.sx - 3 || bz >= this.sz - 3) continue;
      if (this.isShrinePad(bx, bz, 5)) continue;
      const base = this.topY(bx, bz);
      if (base < 4) continue;
      const tall = 1 + Math.floor(rng() * 3);
      for (let y = 1; y <= tall; y++) this.set(bx, base + y, bz, BLOCK.STONE);
      if (rng() > 0.4) this.set(bx + 1, base + 1, bz, BLOCK.STONE);
      if (rng() > 0.55) this.set(bx - 1, base + 1, bz + 1, BLOCK.STONE);
      if (rng() > 0.7) this.set(bx, base + 1, bz + 1, BLOCK.STONE);
      if (rng() > 0.8) this.set(bx + 1, base + tall, bz, BLOCK.STONE);
      this.rocks.push({ x: bx, y: base + tall + 1, z: bz });
      if (tall >= 2 && rng() > 0.4) {
        this.crystals.push({ x: bx + 0.65, y: base + tall + 1, z: bz + 0.5, scale: 0.65 + rng() * 0.5, hue: rng() });
      }
    }

    // The crystal grotto hollowed out of the north-west shoulder.
    this.carveGrotto(44, 40);

    // The shrine plaza, cut into the summit, with a stair down the south slope.
    this.buildShrine(SHRINE.x, SHRINE.z);

    // Palm forest: groves and clearings across the grass belt and both islets.
    this.plantForest(rng);

    // Shell litter along the terraces and the seabed.
    for (let i = 0; i < 120; i++) {
      const a = rng() * Math.PI * 2;
      const r = 12 + rng() * 28;
      const sx = Math.round(this.sx / 2 + Math.cos(a) * r);
      const sz = Math.round(this.sz / 2 + Math.sin(a) * r);
      if (sx < 1 || sz < 1 || sx >= this.sx - 1 || sz >= this.sz - 1) continue;
      const top = this.topY(sx, sz);
      if (top < 1 || top > 16) continue;
      if (this.isShrinePad(sx, sz)) continue;
      this.shells.push({
        x: sx + 0.2 + rng() * 0.6,
        y: top + 1.01,
        z: sz + 0.2 + rng() * 0.6,
        rot: rng() * Math.PI * 2,
        scale: 0.13 + rng() * 0.14,
        hue: rng(),
      });
    }

    // Coral gardens on the shallow seabed.
    for (let i = 0; i < 80; i++) {
      const a = rng() * Math.PI * 2;
      const r = 19 + rng() * 23;
      const cx = Math.round(this.sx / 2 + Math.cos(a) * r);
      const cz = Math.round(this.sz / 2 + Math.sin(a) * r);
      if (cx < 2 || cz < 2 || cx >= this.sx - 2 || cz >= this.sz - 2) continue;
      const top = this.topY(cx, cz);
      if (top < 4 || top > 8) continue;
      this.corals.push({
        x: cx + 0.5,
        y: top + 1,
        z: cz + 0.5,
        height: 0.28 + rng() * 0.6,
        hue: rng(),
        rot: rng() * Math.PI * 2,
      });
    }

    // Crystal shards catching the light on the high ground and around the pools.
    for (let i = 0; i < 10; i++) {
      const a = rng() * Math.PI * 2;
      const r = 8 + rng() * 13;
      const cx = Math.round(this.sx / 2 + Math.cos(a) * r);
      const cz = Math.round(this.sz / 2 + Math.sin(a) * r);
      const top = this.topY(cx, cz);
      if (top < 15) continue;
      if (this.isShrinePad(cx, cz)) continue;
      this.crystals.push({ x: cx + 0.5, y: top + 1, z: cz + 0.5, scale: 0.55 + rng() * 0.55, hue: rng() });
    }

    // The six oyster beds, spread across every zone of the shallow ring.
    this.oysterSpots = [];
    for (const bed of OYSTERS) {
      const spot = this.findBed(bed.x, bed.z);
      if (!spot) continue;
      // a low wet-sand mound, so the bed reads as a landmark and never sits
      // buried in the terrace behind it
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          const top = this.topY(spot.x + dx, spot.z + dz);
          if (top < 0) continue;
          this.set(spot.x + dx, top, spot.z + dz, BLOCK.WET_SAND);
          if (Math.abs(dx) + Math.abs(dz) <= 1) this.set(spot.x + dx, top + 1, spot.z + dz, BLOCK.WET_SAND);
        }
      }
      const oy = this.topY(spot.x, spot.z);
      this.oysterSpots.push({ x: spot.x + 0.5, y: oy + 1, z: spot.z + 0.5 });
      // shell litter rings the bed, so it reads from a distance
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + rng();
        const rx = spot.x + 0.5 + Math.cos(a) * (1.3 + rng() * 0.8);
        const rz = spot.z + 0.5 + Math.sin(a) * (1.3 + rng() * 0.8);
        const top = this.topY(Math.floor(rx), Math.floor(rz));
        this.shells.push({
          x: rx, y: top + 1.01, z: rz, rot: rng() * 6.28, scale: 0.12 + rng() * 0.1, hue: rng(),
        });
      }
    }

    // Keep the spawn point clear, dry and facing the shrine.
    this.spawn = { x: 56, z: 88 };
    this.spawn.y = this.surfaceY(Math.floor(this.spawn.x), this.spawn.z);
    void seed;
  }

  isShrinePad(x, z, pad = 4) {
    return Math.abs(x - SHRINE.x) <= pad && Math.abs(z - SHRINE.z) <= pad;
  }

  // A bed sits on wet sand that the low tide uncovers; nearby requested
  // coordinates are searched in a widening spiral.
  findBed(x, z) {
    for (let ring = 0; ring <= 9; ring++) {
      for (let dz = -ring; dz <= ring; dz++) {
        for (let dx = -ring; dx <= ring; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== ring) continue;
          const cx = x + dx;
          const cz = z + dz;
          const top = this.topY(cx, cz);
          if (top < 6 || top > 9) continue;
          const near = this.oysterSpots.some((s) => Math.hypot(s.x - cx - 0.5, s.z - cz - 0.5) < 8);
          if (near) continue;
          return { x: cx, z: cz };
        }
      }
    }
    return null;
  }

  carvePool(px, pz, radius) {
    const base = this.topY(px, pz);
    const rim = Math.round(base + 0.4);
    const r = Math.ceil(radius);
    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        const d = Math.hypot(dx, dz);
        const x = px + dx;
        const z = pz + dz;
        if (d > radius) continue;
        if (d > radius - 1.2) {
          this.set(x, rim, z, BLOCK.STONE);
          this.set(x, rim - 1, z, BLOCK.STONE);
          continue;
        }
        this.set(x, rim, z, BLOCK.AIR);
        this.set(x, rim - 1, z, BLOCK.AIR);
        this.set(x, rim - 2, z, BLOCK.WET_SAND);
      }
    }
    this.pools.push({ x: px + 0.5, y: rim, z: pz + 0.5, r: radius });
    this.crystals.push({ x: px + 0.5 + radius * 0.48, y: rim, z: pz + 0.5 - radius * 0.48, scale: 0.9, hue: 0.2 });
  }

  buildShrine(cx, cz) {
    const ground = this.topY(cx, cz);
    const fy = ground + 1; // the plaza's floor blocks sit here
    for (let dz = -4; dz <= 4; dz++) {
      for (let dx = -4; dx <= 4; dx++) {
        for (let y = fy; y < fy + 9; y++) this.set(cx + dx, y, cz + dz, BLOCK.AIR);
      }
    }
    // 7x7 stone plaza with a gold-inlaid border
    for (let dz = -3; dz <= 3; dz++) {
      for (let dx = -3; dx <= 3; dx++) {
        const edge = Math.max(Math.abs(dx), Math.abs(dz)) === 3;
        const corner = Math.abs(dx) === 3 && Math.abs(dz) === 3;
        this.set(cx + dx, fy, cz + dz, edge && !corner ? BLOCK.GOLD : BLOCK.STONE);
      }
    }
    // four stone pillars with gold caps
    for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) {
      for (let i = 1; i <= 3; i++) this.set(cx + dx, fy + i, cz + dz, BLOCK.STONE);
      this.set(cx + dx, fy + 4, cz + dz, BLOCK.GOLD);
    }
    // central altar
    this.set(cx, fy + 1, cz, BLOCK.GOLD);

    // a stone stair from the plaza down the south slope, with gold gate posts
    for (let dz = 4; dz <= 24; dz++) {
      const z = cz + dz;
      for (let dx = -1; dx <= 1; dx++) {
        const x = cx + dx;
        const t = this.topY(x, z);
        this.set(x, t, z, BLOCK.STONE);
        for (let y = t + 1; y <= t + 3; y++) this.set(x, y, z, BLOCK.AIR);
      }
    }
    for (const dx of [-2, 2]) {
      const z = cz + 24;
      const t = this.topY(cx + dx, z);
      this.set(cx + dx, t + 1, z, BLOCK.STONE);
      this.set(cx + dx, t + 2, z, BLOCK.GOLD);
    }

    this.shrine = {
      x: cx + 0.5,
      y: fy + 1,
      z: cz + 0.5,
      altarY: fy + 2,
      floorY: fy + 1,
    };
  }

  carveGrotto(cx, cz) {
    const base = this.surfaceY(cx, cz);
    const w = 2;
    const d = 2;
    const roof = 3;
    for (let dy = 0; dy <= roof; dy++) {
      for (let dz = -d; dz <= d; dz++) {
        for (let dx = -w; dx <= w; dx++) {
          const shell = Math.abs(dx) === w || Math.abs(dz) === d || dy === roof || dy === 0;
          const opening = dz === d && Math.abs(dx) <= 1 && dy >= 1 && dy <= 2;
          if (shell && !opening) this.set(cx + dx, base + dy, cz + dz, BLOCK.STONE);
          else if (!shell) this.set(cx + dx, base + dy, cz + dz, BLOCK.AIR);
        }
      }
    }
    for (let dz = -d; dz < d; dz++) {
      for (let dx = -w + 1; dx < w; dx++) this.set(cx + dx, base - 1, cz + dz, BLOCK.STONE);
    }
    this.crystals.push({ x: cx + 0.5, y: base - 1, z: cz - 0.6, scale: 1.1, hue: 0.55 });
    this.crystals.push({ x: cx - 0.9, y: base - 1, z: cz - 0.2, scale: 0.72, hue: 0.85 });
    this.grotto = { x: cx + 0.5, y: base, z: cz + 0.5 };
  }

  plantForest(rng) {
    const cx = this.sx / 2;
    const cz = this.sz / 2;
    let placed = 0;
    for (let tries = 0; tries < 6000 && placed < 52; tries++) {
      const a = rng() * Math.PI * 2;
      const rr = 11 + rng() * 18;
      const x = Math.round(cx + Math.cos(a) * rr);
      const z = Math.round(cz + Math.sin(a) * rr);
      if (x < 3 || z < 3 || x >= this.sx - 3 || z >= this.sz - 3) continue;
      if (this.isShrinePad(x, z, 5)) continue;
      const top = this.topY(x, z);
      if (top < 11) continue;
      if (this.get(x, top, z) !== BLOCK.GRASS) continue;
      if (this.nearPalm(x, z, 3.4)) continue;
      if (this.nearPool(x, z, 3.2)) continue;
      if (this.grotto && Math.hypot(x - this.grotto.x, z - this.grotto.z) < 4.5) continue;
      const grove = fbm(x * 0.05, z * 0.05, 33, 2);
      if (grove < 0.42 && rng() > 0.12) continue;
      this.plantPalm(x, z);
      placed++;
    }
    // a few palms leaning out over the beach
    for (let tries = 0; tries < 1200 && placed < 66; tries++) {
      const a = rng() * Math.PI * 2;
      const rr = 26 + rng() * 5;
      const x = Math.round(cx + Math.cos(a) * rr);
      const z = Math.round(cz + Math.sin(a) * rr);
      const top = this.topY(x, z);
      if (top < 9 || top > 12) continue;
      if (this.nearPalm(x, z, 3.6) || this.nearPool(x, z, 3.2)) continue;
      this.plantPalm(x, z);
      placed++;
    }
    // palms on the two islets
    for (const islet of this.islets) {
      let n = 0;
      for (let tries = 0; tries < 400 && n < 3; tries++) {
        const a = rng() * Math.PI * 2;
        const rr = rng() * 4.2;
        const x = Math.round(islet.x + Math.cos(a) * rr);
        const z = Math.round(islet.z + Math.sin(a) * rr);
        const top = this.topY(x, z);
        if (top < 12) continue;
        if (this.get(x, top, z) !== BLOCK.GRASS) continue;
        if (this.nearPalm(x, z, 3.2)) continue;
        this.plantPalm(x, z);
        n++;
      }
      this.crystals.push({ x: islet.x + 0.5, y: this.surfaceY(islet.x, islet.z), z: islet.z + 0.5, scale: 1.0, hue: 0.4 });
    }
  }

  nearPalm(x, z, dist) {
    for (const tree of this.trees) {
      if (Math.hypot(tree.x + 0.5 - x, tree.z - z) < dist) return true;
    }
    return false;
  }

  nearPool(x, z, dist) {
    for (const pool of this.pools) {
      if (Math.hypot(pool.x - x, pool.z - z) < dist + pool.r) return true;
    }
    return false;
  }

  plantPalm(x, z) {
    const base = this.topY(x, z);
    if (base < 10) return;
    const height = 4 + (this.rng() > 0.4 ? 1 : 0) + (this.rng() > 0.82 ? 1 : 0);
    const lean = this.rng() > 0.5 ? 1 : -1;
    let topX = x;
    for (let i = 1; i <= height; i++) {
      if (i > height - 2) topX += lean;
      this.set(topX, base + i, z, BLOCK.LOG);
    }
    this.trees.push({
      x: topX,
      y: base + height + 1,
      z: z + 0.5,
      lean,
      seed: Math.floor(this.rng() * 1e6),
      size: 0.86 + this.rng() * 0.3,
    });
  }

  isLowGround(x, z) {
    return this.surfaceY(x, z) < 12.6;
  }
}
