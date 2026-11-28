// Every texture in the game is drawn here, in code, on one 16x16-pixel grid.
// A single 64x64 atlas feeds the voxel mesher; the hotbar icons are the same
// tiles blown up with nearest-neighbour scaling. No image files, no downloads.

import { mulberry32 } from './random.js';

export const TILE_PX = 16;
export const ATLAS_COLS = 5;
export const ATLAS_PX = TILE_PX * ATLAS_COLS;

export const TILE = {
  SAND: 0,
  GRASS_TOP: 1,
  GRASS_SIDE: 2,
  DIRT: 3,
  STONE: 4,
  BARK: 5,
  LOG_TOP: 6,
  LEAF: 7,
  PEARL: 8,
  WET_SAND: 9,
  SHELL: 10,
  DARK_STONE: 11,
  OYSTER: 12,
  CRYSTAL: 13,
  PLANKS: 14,
  CORAL: 15,
  GOLD: 16,
};

function px(ctx, x, y, color, w = 1, h = 1) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function speckle(ctx, ox, oy, rng, colors, count, size = 1) {
  for (let i = 0; i < count; i++) {
    const x = ox + Math.floor(rng() * (TILE_PX - size + 1));
    const y = oy + Math.floor(rng() * (TILE_PX - size + 1));
    px(ctx, x, y, colors[Math.floor(rng() * colors.length)], size, size);
  }
}

const painters = [];
painter(TILE.SAND, (ctx, ox, oy, rng) => {
  px(ctx, ox, oy, '#f6db96', 16, 16);
  speckle(ctx, ox, oy, rng, ['#efd08a', '#ffe8ac', '#e7c47c', '#fbe3a0'], 54);
  speckle(ctx, ox, oy, rng, ['#cda96d', '#d8b477'], 8);
  // a few tiny shell crumbs
  px(ctx, ox + 4, oy + 11, '#fff6d8');
  px(ctx, ox + 12, oy + 4, '#fff6d8');
});

painter(TILE.GRASS_TOP, (ctx, ox, oy, rng) => {
  px(ctx, ox, oy, '#5fcf46', 16, 16);
  speckle(ctx, ox, oy, rng, ['#4fbd3b', '#74e055', '#3fae35', '#8bea67'], 58);
  speckle(ctx, ox, oy, rng, ['#a4f07c'], 6);
  // small sunny flowers
  for (let i = 0; i < 2; i++) {
    const x = ox + 3 + Math.floor(rng() * 10);
    const y = oy + 3 + Math.floor(rng() * 10);
    px(ctx, x, y, '#fff2a5');
    px(ctx, x + 1, y, '#ffe06b');
    px(ctx, x, y + 1, '#ffe06b');
  }
});

painter(TILE.GRASS_SIDE, (ctx, ox, oy, rng) => {
  px(ctx, ox, oy, '#b9803f', 16, 16);
  speckle(ctx, ox, oy, rng, ['#a26c31', '#cb9550', '#8f612d', '#d3a260'], 46);
  // grass cap with a ragged edge
  px(ctx, ox, oy, '#5fcf46', 16, 4);
  for (let x = 0; x < 16; x++) {
    const drip = 1 + Math.floor(rng() * 3);
    px(ctx, ox + x, oy + 4, '#4fbd3b', 1, drip);
    if (rng() > 0.55) px(ctx, ox + x, oy + 4 + drip, '#3fae35', 1, 1);
  }
  speckle(ctx, ox, oy + 4, rng, ['#74e055', '#8bea67'], 10);
  // a couple of soil pebbles
  px(ctx, ox + 3, oy + 11, '#8b7a5a');
  px(ctx, ox + 11, oy + 13, '#8b7a5a');
});

painter(TILE.DIRT, (ctx, ox, oy, rng) => {
  px(ctx, ox, oy, '#b9803f', 16, 16);
  speckle(ctx, ox, oy, rng, ['#a26c31', '#cb9550', '#8f612d', '#d3a260'], 58);
  speckle(ctx, ox, oy, rng, ['#7d5c34'], 5);
});

painter(TILE.STONE, (ctx, ox, oy, rng) => {
  px(ctx, ox, oy, '#aab4bf', 16, 16);
  speckle(ctx, ox, oy, rng, ['#98a3ae', '#bcc6cf', '#8c98a4', '#c8d2d9'], 50);
  // cracks
  px(ctx, ox + 3, oy + 2, '#7e8a97', 1, 4);
  px(ctx, ox + 4, oy + 6, '#7e8a97', 1, 3);
  px(ctx, ox + 11, oy + 9, '#8794a0', 1, 5);
  px(ctx, ox + 6, oy + 12, '#7e8a97', 4, 1);
  px(ctx, ox + 9, oy + 4, '#c3ccd4', 2, 1);
});

painter(TILE.BARK, (ctx, ox, oy, rng) => {
  px(ctx, ox, oy, '#a9743f', 16, 16);
  for (let x = 0; x < 16; x += 2) {
    px(ctx, ox + x, oy, x % 4 === 0 ? '#8c5c2e' : '#c18a4e', 1, 16);
  }
  speckle(ctx, ox, oy, rng, ['#7a4f27', '#d29a5c'], 16);
  // notches
  px(ctx, ox + 5, oy + 5, '#6d4522', 2, 1);
  px(ctx, ox + 10, oy + 11, '#6d4522', 2, 1);
});

painter(TILE.LOG_TOP, (ctx, ox, oy, rng) => {
  px(ctx, ox, oy, '#c99758', 16, 16);
  const rings = ['#b8843f', '#d8ab6a', '#a9743f', '#e0b97c'];
  for (let r = 1; r <= 6; r += 2) {
    ctx.strokeStyle = rings[(r / 2) % rings.length];
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(ox + 8, oy + 8, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  px(ctx, ox, oy, '#8c5c2e', 16, 1);
  px(ctx, ox, oy + 15, '#8c5c2e', 16, 1);
  px(ctx, ox, oy, '#8c5c2e', 1, 16);
  px(ctx, ox + 15, oy, '#8c5c2e', 1, 16);
  speckle(ctx, ox, oy, rng, ['#a9743f', '#e8c58a'], 8);
});

painter(TILE.LEAF, (ctx, ox, oy, rng) => {
  px(ctx, ox, oy, '#3fb84f', 16, 16);
  for (let i = 0; i < 18; i++) {
    const x = ox + Math.floor(rng() * 14);
    const y = oy + Math.floor(rng() * 14);
    const c = ['#2f9d3f', '#63d96a', '#87e884', '#35ae48'][Math.floor(rng() * 4)];
    px(ctx, x, y, c, 2, 2);
  }
  // light cutting through the fronds
  px(ctx, ox + 2, oy + 3, '#a6f08d');
  px(ctx, ox + 11, oy + 8, '#a6f08d');
  px(ctx, ox + 6, oy + 12, '#2b8c38');
});

painter(TILE.PEARL, (ctx, ox, oy, rng) => {
  px(ctx, ox, oy, '#fff8e6', 16, 16);
  speckle(ctx, ox, oy, rng, ['#ffefc9', '#ffffff', '#f7e5bb', '#ffe9b8'], 34);
  // a soft round sheen
  px(ctx, ox + 4, oy + 4, '#fffdf4', 8, 8);
  px(ctx, ox + 3, oy + 5, '#ffefcf', 10, 6);
  px(ctx, ox + 5, oy + 3, '#ffefcf', 6, 10);
  px(ctx, ox + 5, oy + 5, '#ffffff', 3, 3);
  px(ctx, ox + 10, oy + 10, '#ecd7a8', 2, 2);
  px(ctx, ox + 2, oy + 12, '#f0dfb5', 2, 2);
});

painter(TILE.WET_SAND, (ctx, ox, oy, rng) => {
  px(ctx, ox, oy, '#d7ba7a', 16, 16);
  speckle(ctx, ox, oy, rng, ['#c3a465', '#e6cf92', '#b89a5c', '#f0dda6'], 52);
  // shallow water sheen
  px(ctx, ox + 2, oy + 4, 'rgba(255,255,255,0.45)', 4, 1);
  px(ctx, ox + 9, oy + 11, 'rgba(255,255,255,0.35)', 5, 1);
  px(ctx, ox + 11, oy + 2, 'rgba(255,255,255,0.30)', 3, 1);
});

painter(TILE.SHELL, (ctx, ox, oy, rng) => {
  px(ctx, ox, oy, '#f6cfc2', 16, 16);
  speckle(ctx, ox, oy, rng, ['#edb9ab', '#ffe4d8'], 26);
  for (let x = 2; x < 15; x += 4) {
    px(ctx, ox + x, oy + 2, '#dda294', 1, 12);
  }
  px(ctx, ox + 1, oy + 14, '#dda294', 14, 1);
  px(ctx, ox + 4, oy + 3, '#fff4ec', 2, 1);
});

painter(TILE.DARK_STONE, (ctx, ox, oy, rng) => {
  px(ctx, ox, oy, '#7d8895', 16, 16);
  speckle(ctx, ox, oy, rng, ['#6c7784', '#8e99a5', '#5f6a77', '#9da8b3'], 46);
  px(ctx, ox + 2, oy + 3, '#57616d', 4, 1);
  px(ctx, ox + 3, oy + 4, '#57616d', 1, 2);
  px(ctx, ox + 10, oy + 10, '#57616d', 4, 1);
});

painter(TILE.OYSTER, (ctx, ox, oy, rng) => {
  px(ctx, ox, oy, '#42536e', 16, 16);
  for (let x = 1; x < 16; x += 2) {
    px(ctx, ox + x, oy, '#556884', 1, 16);
  }
  speckle(ctx, ox, oy, rng, ['#34435b', '#62789a', '#2c3a50'], 30);
  px(ctx, ox + 3, oy + 2, '#8ea3bd', 1, 10);
  px(ctx, ox + 11, oy + 4, '#b9c9dc', 1, 7);
});

painter(TILE.CRYSTAL, (ctx, ox, oy, rng) => {
  px(ctx, ox, oy, '#7a8fa0', 16, 16);
  speckle(ctx, ox, oy, rng, ['#6c8090', '#8ba0b0'], 30);
  px(ctx, ox + 4, oy + 3, '#5fe0ec', 5, 9);
  px(ctx, ox + 5, oy + 2, '#b8fbff', 3, 6);
  px(ctx, ox + 9, oy + 6, '#38bfd0', 3, 7);
  px(ctx, ox + 6, oy + 4, '#ffffff', 1, 2);
});

painter(TILE.PLANKS, (ctx, ox, oy, rng) => {
  px(ctx, ox, oy, '#d8a967', 16, 16);
  for (let y = 0; y < 16; y += 5) {
    px(ctx, ox, oy + y, '#b98a4c', 16, 1);
  }
  speckle(ctx, ox, oy, rng, ['#c18f52', '#e7bb7c', '#a97a3f'], 28);
  px(ctx, ox + 6, oy + 7, '#9b7038', 1, 1);
  px(ctx, ox + 13, oy + 12, '#9b7038', 1, 1);
});

painter(TILE.CORAL, (ctx, ox, oy, rng) => {
  px(ctx, ox, oy, '#ff8f76', 16, 16);
  speckle(ctx, ox, oy, rng, ['#ff7a63', '#ffad96', '#f2a0a0'], 32);
  // branching coral
  px(ctx, ox + 4, oy + 12, '#ffd1c2', 1, 4);
  px(ctx, ox + 4, oy + 8, '#ffd1c2', 1, 4);
  px(ctx, ox + 7, oy + 9, '#ffd1c2', 1, 7);
  px(ctx, ox + 10, oy + 5, '#ffd1c2', 1, 11);
  px(ctx, ox + 5, oy + 5, '#fff0e6', 1, 1);
});

painter(TILE.GOLD, (ctx, ox, oy, rng) => {
  px(ctx, ox, oy, '#ffcf4a', 16, 16);
  speckle(ctx, ox, oy, rng, ['#ffdc72', '#f2b62f', '#ffe89a', '#e6a41f'], 48);
  // raised rim and a sun disc, so the shrine's capstones read as gold
  px(ctx, ox, oy, '#fff0b4', 16, 1);
  px(ctx, ox, oy, '#fff0b4', 1, 16);
  px(ctx, ox, oy + 15, '#c98d13', 16, 1);
  px(ctx, ox + 15, oy, '#c98d13', 1, 16);
  px(ctx, ox + 6, oy + 4, '#fff6cf', 1, 8);
  px(ctx, ox + 4, oy + 6, '#fff6cf', 8, 1);
  px(ctx, ox + 7, oy + 7, '#fffdf0', 2, 2);
  px(ctx, ox + 3, oy + 12, '#b57a0d', 3, 1);
  px(ctx, ox + 11, oy + 3, '#fff6cf', 2, 1);
});

function painter(index, fn) {
  painters[index] = fn;
}

export function buildAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_PX;
  canvas.height = ATLAS_PX;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  for (let i = 0; i < ATLAS_COLS * ATLAS_COLS; i++) {
    const ox = (i % ATLAS_COLS) * TILE_PX;
    const oy = Math.floor(i / ATLAS_COLS) * TILE_PX;
    const paint = painters[i];
    if (paint) paint(ctx, ox, oy, mulberry32(9137 + i * 131));
    else px(ctx, ox, oy, '#ff00ff', 16, 16);
  }
  return canvas;
}

// A nearest-neighbour blow-up of one atlas tile, as a data: URI for the HUD.
export function tileIcon(tileIndex, includeNeighbors = false) {
  const canvas = document.createElement('canvas');
  const scale = 4;
  canvas.width = TILE_PX * scale;
  canvas.height = TILE_PX * scale;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const src = buildAtlas();
  void includeNeighbors;
  ctx.drawImage(
    src,
    (tileIndex % ATLAS_COLS) * TILE_PX,
    Math.floor(tileIndex / ATLAS_COLS) * TILE_PX,
    TILE_PX,
    TILE_PX,
    0,
    0,
    canvas.width,
    canvas.height,
  );
  return canvas.toDataURL('image/png');
}
