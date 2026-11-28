// World, tide and block tuning for PEARL TIDE. Everything that a designer would
// want to tweak lives here: the island size, the tide clock, the sky palette.

export const SEED = 20261128;

export const SIZE = { x: 112, y: 42, z: 112 };

export const TIDE = {
  lowLevel: 7.0,
  highLevel: 13.6,
  lowFor: 42,
  riseFor: 9,
  highFor: 32,
  fallFor: 9,
  greatTide: 420,
  finalRise: 14,
  floodLevel: 27,
};

export const BLOCK = {
  AIR: 0,
  SAND: 1,
  GRASS: 2,
  DIRT: 3,
  STONE: 4,
  LOG: 5,
  LEAF: 6,
  PEARL: 7,
  WET_SAND: 8,
  GOLD: 9,
};

// tile = the atlas cell for the top/side/bottom of the block.
export const BLOCKS = {
  [BLOCK.SAND]: { name: 'Sand', solid: true, top: 0, side: 0, bottom: 0, dust: '#f0d290' },
  [BLOCK.GRASS]: { name: 'Grass', solid: true, top: 1, side: 2, bottom: 3, dust: '#63cf4c' },
  [BLOCK.DIRT]: { name: 'Soil', solid: true, top: 3, side: 3, bottom: 3, dust: '#b9803f' },
  [BLOCK.STONE]: { name: 'Stone', solid: true, top: 4, side: 4, bottom: 4, dust: '#a8b1bb' },
  [BLOCK.LOG]: { name: 'Palm Wood', solid: true, top: 6, side: 5, bottom: 6, dust: '#a9743f' },
  [BLOCK.LEAF]: { name: 'Frond', solid: true, top: 7, side: 7, bottom: 7, dust: '#3fb84f' },
  [BLOCK.PEARL]: { name: 'Pearl', solid: true, top: 8, side: 8, bottom: 8, dust: '#fff4d2', glow: true },
  [BLOCK.WET_SAND]: { name: 'Wet Sand', solid: true, top: 9, side: 9, bottom: 9, dust: '#cbb076' },
  [BLOCK.GOLD]: { name: 'Gold', solid: true, top: 16, side: 16, bottom: 16, dust: '#ffd76a', glow: true },
};

export const HOTBAR = [
  { block: BLOCK.SAND, name: 'Sand', count: 32 },
  { block: BLOCK.LOG, name: 'Wood', count: 16 },
  { block: BLOCK.STONE, name: 'Stone', count: 20 },
  { block: BLOCK.PEARL, name: 'Pearl', count: 0 },
];

export const GOAL_PEARLS = 6;

export const SPAWN = { x: 56, z: 86 };

// Six oyster beds, one per zone of the island's shallow ring.
export const OYSTERS = [
  { x: 56, z: 92 },
  { x: 80, z: 80 },
  { x: 84, z: 33 },
  { x: 56, z: 22 },
  { x: 31, z: 37 },
  { x: 33, z: 80 },
];

export const SHRINE = { x: 56, z: 55 };

// Two small offshore islets, reachable by a bridge at high tide or on foot at low.
export const ISLETS = [
  { x: 94, z: 26, r: 7, h: 15.5 },
  { x: 22, z: 92, r: 8, h: 16.5 },
];

export const COLORS = {
  skyTop: '#57c6ef',
  skyHorizon: '#d9f4ff',
  sun: '#fff6d8',
  fog: 0xbfeaff,
  water: 0x2fd3d8,
  waterDeep: 0x0b86a8,
  sand: 0xf2d791,
  grass: 0x66cf4a,
};

export const PLAYER = {
  radius: 0.3,
  height: 1.72,
  eye: 1.6,
  walk: 4.6,
  sprint: 6.4,
  gravity: 27,
  jump: 8.6,
  maxHealth: 5,
};
