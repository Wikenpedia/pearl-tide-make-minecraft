// Non-voxel scenery: palm crowns, shells, coral, crystals, the pearl oyster and
// the pearl it gives up. These are built from simple geometry so everything
// stays crisp at close range and needs no asset files.

import * as THREE from '../vendor/three.module.min.js';

const green = new THREE.MeshLambertMaterial({ color: 0x49c653, flatShading: true, side: THREE.DoubleSide });
const greenDark = new THREE.MeshLambertMaterial({ color: 0x2f9e42, flatShading: true, side: THREE.DoubleSide });
const wood = new THREE.MeshLambertMaterial({ color: 0x8a5b2c, flatShading: true });
const shellMat = new THREE.MeshStandardMaterial({ color: 0x42597d, roughness: 0.55, metalness: 0.22, flatShading: true });
const shellInner = new THREE.MeshStandardMaterial({ color: 0xf0d6cc, roughness: 0.65, flatShading: true });
const pearlMat = new THREE.MeshStandardMaterial({
  color: 0xfff8e8, emissive: 0xffdf9a, emissiveIntensity: 0.55, roughness: 0.22, metalness: 0.1,
});
const crystalMat = new THREE.MeshStandardMaterial({
  color: 0x6cf2f4, emissive: 0x2ad4e0, emissiveIntensity: 0.75, roughness: 0.2, flatShading: true,
});

function frondTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 64, 128);
  // midrib
  ctx.strokeStyle = '#2c8f3c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(32, 126);
  ctx.quadraticCurveTo(30, 70, 32, 6);
  ctx.stroke();
  // leaflets, longest near the middle of the frond
  for (let i = 0; i < 22; i++) {
    const t = i / 21;
    const y = 122 - t * 114;
    const len = 31 * Math.sin(Math.PI * Math.min(1, t * 1.05)) + 5;
    const lift = 10 + 4 * Math.sin(t * 3.4);
    for (const side of [-1, 1]) {
      ctx.fillStyle = i % 3 === 0 ? '#3fb84c' : '#50cd58';
      ctx.beginPath();
      ctx.moveTo(32, y + 7);
      ctx.lineTo(32 + side * len, y - lift);
      ctx.lineTo(32, y - 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#74e475';
      ctx.beginPath();
      ctx.moveTo(32, y + 3);
      ctx.lineTo(32 + side * len * 0.6, y - lift * 0.45);
      ctx.lineTo(32, y - 1);
      ctx.closePath();
      ctx.fill();
    }
  }
  // denser core so the frond reads as a leaf, not a comb
  ctx.fillStyle = '#4cc356';
  ctx.beginPath();
  ctx.moveTo(32, 124);
  ctx.quadraticCurveTo(20, 60, 31, 4);
  ctx.quadraticCurveTo(44, 60, 32, 124);
  ctx.fill();
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const frondTex = frondTexture();

function frondGeometry() {
  const segs = 5;
  const pos = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const z = t * 2.7;
    const y = -1.0 * t * t;
    const w = 0.62 * (1 - t * 0.7);
    pos.push(-w, y, z, w, y, z);
    uv.push(0, t, 1, t);
    if (i < segs) {
      const a = i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const frondGeo = frondGeometry();
const frondMat = new THREE.MeshLambertMaterial({
  map: frondTex, side: THREE.DoubleSide, alphaTest: 0.45, transparent: false,
});
const frondMatLight = new THREE.MeshLambertMaterial({
  map: frondTex, side: THREE.DoubleSide, alphaTest: 0.45, color: 0xb9ffb0,
});

export function createPalm(tree) {
  const group = new THREE.Group();
  group.position.set(tree.x + 0.5, tree.y - 0.2, tree.z);

  const crown = new THREE.Group();
  group.add(crown);

  const count = 9;
  for (let i = 0; i < count; i++) {
    const pivot = new THREE.Group();
    pivot.rotation.y = (i / count) * Math.PI * 2 + tree.seed * 0.001;
    const frond = new THREE.Mesh(frondGeo, frondMat);
    frond.rotation.x = (i % 3) * 0.12 - 0.06;
    frond.position.y = 0.12;
    frond.scale.setScalar(0.88 + (i % 4) * 0.07);
    pivot.add(frond);
    crown.add(pivot);
  }
  // a second, smaller upper ring of fronds
  for (let i = 0; i < 5; i++) {
    const pivot = new THREE.Group();
    pivot.rotation.y = (i / 5) * Math.PI * 2 + 0.5;
    const frond = new THREE.Mesh(frondGeo, frondMatLight);
    frond.scale.setScalar(0.56);
    frond.rotation.x = 0.55;
    pivot.add(frond);
    crown.add(pivot);
  }

  // coconuts
  const nutGeo = new THREE.SphereGeometry(0.13, 6, 5);
  for (let i = 0; i < 3; i++) {
    const nut = new THREE.Mesh(nutGeo, wood);
    nut.position.set(Math.cos(i * 2.1) * 0.2, -0.06, Math.sin(i * 2.1) * 0.2);
    crown.add(nut);
  }
  crown.rotation.y = tree.seed % 6;
  return group;
}

const shellGeo = new THREE.CircleGeometry(0.19, 9, 0, Math.PI);
const shellColors = [0xffe3d8, 0xffc9c2, 0xfff0dc, 0xf7b9b0];
const shellMats = shellColors.map((c) => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide }));

export function createShell(shell) {
  const mesh = new THREE.Mesh(shellGeo, shellMats[Math.floor(shell.hue * shellMats.length) % shellMats.length]);
  mesh.position.set(shell.x, shell.y, shell.z);
  mesh.rotation.x = -Math.PI / 2 + 0.06;
  mesh.rotation.z = shell.rot;
  mesh.scale.set(shell.scale / 0.19, shell.scale / 0.19, 1);
  return mesh;
}

const coralMats = [0xff7f76, 0xffb35c, 0xc98bff, 0x4fe0c8, 0xff8fbe].map(
  (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true }),
);

export function createCoral(coral) {
  const group = new THREE.Group();
  group.position.set(coral.x, coral.y, coral.z);
  group.rotation.y = coral.rot;
  const mat = coralMats[Math.floor(coral.hue * coralMats.length) % coralMats.length];
  const h = coral.height;
  const branches = 4 + Math.floor(coral.hue * 3);
  for (let i = 0; i < branches; i++) {
    const a = (i / branches) * Math.PI * 2;
    const height = h * (0.6 + 0.6 * ((i * 37) % 10) / 10);
    const geo = new THREE.CylinderGeometry(0.035, 0.06, height, 5);
    const stem = new THREE.Mesh(geo, mat);
    stem.position.set(Math.cos(a) * 0.1, height / 2, Math.sin(a) * 0.1);
    stem.rotation.z = Math.cos(a) * 0.28;
    stem.rotation.x = -Math.sin(a) * 0.28;
    group.add(stem);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.055, 5, 4), mat);
    tip.position.set(Math.cos(a) * 0.16, height, Math.sin(a) * 0.16);
    group.add(tip);
  }
  return group;
}

const crystalViolet = new THREE.MeshStandardMaterial({
  color: 0xc08dff, emissive: 0x8a45d8, emissiveIntensity: 0.7, roughness: 0.2, flatShading: true,
});
const crystalGold = new THREE.MeshStandardMaterial({
  color: 0xffe08a, emissive: 0xffb52e, emissiveIntensity: 0.8, roughness: 0.18, flatShading: true,
});

// A cluster of glowing shards. Used for the rock pools, the crystal grotto, the
// boulder seams and the islet markers.
export function createCrystalCluster(cluster) {
  const group = new THREE.Group();
  const scale = cluster.scale ?? 1;
  const hue = cluster.hue ?? 0;
  group.position.set(cluster.x, (cluster.y ?? 0) - 0.28 * scale, cluster.z);
  const mat = hue > 0.78 ? crystalGold : hue > 0.5 ? crystalViolet : crystalMat;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.4 + hue * 2;
    const geo = new THREE.OctahedronGeometry((0.12 + (i % 2) * 0.05) * scale, 0);
    const shard = new THREE.Mesh(geo, mat);
    shard.scale.y = 1.9;
    shard.position.set(Math.cos(a) * 0.55 * scale, 0.1 * scale, Math.sin(a) * 0.55 * scale);
    shard.rotation.z = Math.cos(a) * 0.3;
    shard.rotation.y = a;
    group.add(shard);
  }
  return group;
}

const slotGold = new THREE.MeshStandardMaterial({
  color: 0xffd465, emissive: 0x7a4c00, emissiveIntensity: 0.55, metalness: 0.55, roughness: 0.32,
});

// The Tide Shrine's six pearl slots, floating in a ring above the altar.
// Each slot has its own pearl material so it can darken or light up alone.
export function createShrine(spot) {
  const group = new THREE.Group();
  group.position.set(spot.x, spot.y, spot.z);
  const slots = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const px = Math.cos(a) * 1.55;
    const pz = Math.sin(a) * 1.55;

    const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.12, 8), slotGold);
    socket.position.set(px, 0.06, pz);
    socket.castShadow = false;
    group.add(socket);

    const mat = new THREE.MeshStandardMaterial({
      color: 0x22314a, emissive: 0x0a1422, emissiveIntensity: 0.7, roughness: 0.18, metalness: 0.25,
    });
    const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), mat);
    pearl.position.set(px, 0.55, pz);
    group.add(pearl);

    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color: 0xfff0bd, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    glow.scale.setScalar(1.15);
    glow.position.copy(pearl.position);
    group.add(glow);

    slots.push({ pearl, glow, mat, baseY: 0.55, phase: i * 0.9 });
  }

  const altarGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: 0xffdfa0, transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  altarGlow.scale.setScalar(2.6);
  altarGlow.position.set(0, 1.15, 0);
  group.add(altarGlow);

  // a slim gold finial above the altar, so the shrine reads from across the island
  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.8, 6), slotGold);
  spire.position.set(0, 2.5, 0);
  group.add(spire);
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 8), slotGold);
  orb.position.set(0, 2.98, 0);
  group.add(orb);

  group.userData = { slots, altarGlow, spire, orb };
  return group;
}

function glowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,240,1)');
  grad.addColorStop(0.25, 'rgba(255,226,150,0.75)');
  grad.addColorStop(0.6, 'rgba(255,201,96,0.18)');
  grad.addColorStop(1, 'rgba(255,190,70,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const glowTex = glowTexture();

export function createPearlMesh(scale = 1) {
  const group = new THREE.Group();
  const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.11 * scale, 14, 10), pearlMat);
  group.add(pearl);
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.9 }),
  );
  glow.scale.setScalar(1.15 * scale);
  group.add(glow);
  group.userData.pearl = pearl;
  group.userData.glow = glow;
  return group;
}

export function createOyster(spot) {
  const group = new THREE.Group();
  group.position.set(spot.x, spot.y + 0.02, spot.z);
  group.rotation.y = -0.7;
  group.rotation.z = 0.04;
  group.scale.setScalar(1.3);

  const base = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), shellMat);
  base.scale.set(1.25, 0.26, 1);
  group.add(base);

  const inner = new THREE.Mesh(new THREE.CircleGeometry(0.34, 16), shellInner);
  inner.rotation.x = -Math.PI / 2;
  inner.position.y = 0.02;
  inner.scale.set(1.18, 1, 1);
  group.add(inner);

  const hinge = new THREE.Group();
  hinge.position.set(0, 0.02, -0.3);
  group.add(hinge);
  const lid = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), shellMat);
  lid.scale.set(1.2, 0.24, 1);
  lid.position.set(0, 0, 0.3);
  hinge.add(lid);
  hinge.rotation.x = -0.9;

  // pale rim ribs, so the shell reads as an oyster and not a rock
  const ribMat = new THREE.MeshLambertMaterial({ color: 0x9fb4cf });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.26), ribMat);
    rib.position.set(Math.cos(a) * 0.32, 0.015, Math.sin(a) * 0.32);
    rib.rotation.y = -a;
    rib.rotation.x = 0.1;
    group.add(rib);
  }

  const pearl = createPearlMesh(1.15);
  pearl.position.set(0, 0.2, 0.02);
  group.add(pearl);

  const hit = new THREE.Mesh(
    new THREE.SphereGeometry(0.62, 8, 6),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
  );
  group.add(hit);

  group.userData = { kind: 'oyster', hinge, pearl, baseY: spot.y, mined: false };
  hit.userData.oyster = group;
  return group;
}

// A small block-coloured shard burst, reused for mining, placing and splashes.
export class Debris {
  constructor(scene) {
    this.scene = scene;
    this.items = [];
    this.geo = new THREE.BoxGeometry(0.12, 0.12, 0.12);
  }

  burst(position, color, count = 12, power = 3.4) {
    const mat = new THREE.MeshLambertMaterial({ color });
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.geo, mat);
      mesh.position.copy(position);
      mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      const life = 0.55 + Math.random() * 0.5;
      this.scene.add(mesh);
      this.items.push({
        mesh,
        life,
        maxLife: life,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * power,
          Math.random() * power * 0.9 + 0.8,
          (Math.random() - 0.5) * power,
        ),
        spin: new THREE.Vector3(Math.random() * 8, Math.random() * 8, Math.random() * 8),
      });
    }
  }

  update(dt) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const p = this.items[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        p.mesh.material.dispose();
        this.items.splice(i, 1);
        continue;
      }
      p.vel.y -= 18 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += p.spin.x * dt;
      p.mesh.rotation.y += p.spin.y * dt;
      p.mesh.rotation.z += p.spin.z * dt;
      const s = Math.min(1, (p.life / p.maxLife) * 2.2);
      p.mesh.scale.setScalar(s);
    }
  }
}
