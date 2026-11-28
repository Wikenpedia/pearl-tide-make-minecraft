// Turns the voxel data into one lit, textured Three.js geometry. Faces that
// touch a solid block are skipped, and each face corner gets a small ambient
// occlusion value so the sand, stone and grass have soft, readable edges even
// in flat daylight.

import * as THREE from '../vendor/three.module.min.js';
import { BLOCKS } from './config.js';
import { ATLAS_COLS, ATLAS_PX, TILE_PX } from './textures.js';

const AO_LEVELS = [0.74, 0.84, 0.93, 1.0];

const FACES = [
  {
    key: 'side', normal: [1, 0, 0], shade: 0.90,
    corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]],
  },
  {
    key: 'side', normal: [-1, 0, 0], shade: 0.85,
    corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]],
  },
  {
    key: 'top', normal: [0, 1, 0], shade: 1.0,
    corners: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]],
  },
  {
    key: 'bottom', normal: [0, -1, 0], shade: 0.62,
    corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]],
  },
  {
    key: 'side', normal: [0, 0, 1], shade: 0.97,
    corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]],
  },
  {
    key: 'side', normal: [0, 0, -1], shade: 0.82,
    corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]],
  },
];

const PAD = 0.5 / ATLAS_PX;

function tileUV(tile) {
  const col = tile % ATLAS_COLS;
  const row = Math.floor(tile / ATLAS_COLS);
  const u0 = (col * TILE_PX) / ATLAS_PX + PAD;
  const u1 = ((col + 1) * TILE_PX) / ATLAS_PX - PAD;
  const v1 = 1 - (row * TILE_PX) / ATLAS_PX - PAD;
  const v0 = 1 - ((row + 1) * TILE_PX) / ATLAS_PX + PAD;
  return { u0, u1, v0, v1 };
}

function vertexAO(world, bx, by, bz, normal, corner) {
  const axis = normal[0] !== 0 ? 0 : normal[1] !== 0 ? 1 : 2;
  const t1 = (axis + 1) % 3;
  const t2 = (axis + 2) % 3;
  const base = [bx + normal[0], by + normal[1], bz + normal[2]];
  const s1 = corner[t1] ? 1 : -1;
  const s2 = corner[t2] ? 1 : -1;
  const p1 = base.slice();
  p1[t1] += s1;
  const p2 = base.slice();
  p2[t2] += s2;
  const p3 = base.slice();
  p3[t1] += s1;
  p3[t2] += s2;
  const a = world.solidAt(p1[0], p1[1], p1[2]) ? 1 : 0;
  const b = world.solidAt(p2[0], p2[1], p2[2]) ? 1 : 0;
  const c = world.solidAt(p3[0], p3[1], p3[2]) ? 1 : 0;
  const level = a && b ? 0 : 3 - (a + b + c);
  return AO_LEVELS[level];
}

export function buildWorldGeometry(world) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const colors = [];
  const indices = [];
  let vertex = 0;

  for (let y = 0; y < world.sy; y++) {
    for (let z = 0; z < world.sz; z++) {
      for (let x = 0; x < world.sx; x++) {
        const block = world.get(x, y, z);
        if (block === 0) continue;
        const def = BLOCKS[block];
        if (!def) continue;

        for (const face of FACES) {
          const n = face.normal;
          if (world.solidAt(x + n[0], y + n[1], z + n[2])) continue;
          const tile = def[face.key] ?? def.top;
          const uv = tileUV(tile);
          const base = vertex;
          for (let i = 0; i < 4; i++) {
            const c = face.corners[i];
            positions.push(x + c[0], y + c[1], z + c[2]);
            normals.push(n[0], n[1], n[2]);
            const u = i === 0 || i === 3 ? uv.u0 : uv.u1;
            const v = i === 0 || i === 1 ? uv.v0 : uv.v1;
            uvs.push(u, v);
            const ao = vertexAO(world, x, y, z, n, c);
            const light = face.shade * ao * (def.glow ? 1.18 : 1);
            colors.push(light, light, light);
            vertex++;
          }
          indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
        }
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}
