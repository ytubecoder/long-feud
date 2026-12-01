/**
 * Relay Valley heightfield. One stored grid feeds contact and the near view.
 * Renderer-free: the level module owns the numbers, this module owns sampling.
 */
import {
  terrain as levelTerrain, bases, terrainHeight,
} from './levels/relay-valley.js';

export const WORLD_SIZE = levelTerrain.size;
export const GRID_SPACING = levelTerrain.grid;
/** Spawn positions. Flag and apron positions are exported separately. */
export const HOME = Object.freeze({ x: bases.home.spawn.x, z: bases.home.spawn.z });
export const ENEMY = Object.freeze({ x: bases.enemy.spawn.x, z: bases.enemy.spawn.z });
export const HOME_FLAG = Object.freeze({ x: bases.home.flag.x, z: bases.home.flag.z });
export const ENEMY_FLAG = Object.freeze({ x: bases.enemy.flag.x, z: bases.enemy.flag.z });
export const HOME_APRON = bases.home.apron;
export const ENEMY_APRON = bases.enemy.apron;
export const HOME_FACING = bases.home.facing;
export const ENEMY_FACING = bases.enemy.facing;

const HALF = WORLD_SIZE / 2;
const CELLS = WORLD_SIZE / GRID_SPACING;
const ROW = CELLS + 1;
export const GRID_CELLS = CELLS;
export const GRID_POINTS = ROW;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const heights = new Float32Array(ROW * ROW);
for (let j = 0; j < ROW; j++) {
  const z = j * GRID_SPACING - HALF;
  for (let i = 0; i < ROW; i++) {
    const x = i * GRID_SPACING - HALF;
    heights[j * ROW + i] = terrainHeight(x, z);
  }
}

const shade = new Float32Array(ROW * ROW * 3);
const addNormal = (index, nx, ny, nz) => {
  const o = index * 3;
  shade[o] += nx;
  shade[o + 1] += ny;
  shade[o + 2] += nz;
};
for (let j = 0; j < CELLS; j++) {
  for (let i = 0; i < CELLS; i++) {
    const a = j * ROW + i;
    const b = a + 1;
    const c = a + ROW;
    const d = c + 1;
    const s = GRID_SPACING;
    const ya = heights[a];
    const yb = heights[b];
    const yc = heights[c];
    const yd = heights[d];
    // a-c-b and b-c-d. The Y component is s*s, so both normals point up.
    const n1x = -s * (yb - ya);
    const n1y = s * s;
    const n1z = -s * (yc - ya);
    addNormal(a, n1x, n1y, n1z);
    addNormal(c, n1x, n1y, n1z);
    addNormal(b, n1x, n1y, n1z);
    const n2x = s * (yc - yd);
    const n2y = s * s;
    const n2z = -s * (yd - yb);
    addNormal(b, n2x, n2y, n2z);
    addNormal(c, n2x, n2y, n2z);
    addNormal(d, n2x, n2y, n2z);
  }
}
for (let i = 0; i < shade.length; i += 3) {
  const length = Math.hypot(shade[i], shade[i + 1], shade[i + 2]) || 1;
  shade[i] /= length;
  shade[i + 1] /= length;
  shade[i + 2] /= length;
}

function cellAt(x, z) {
  const gx = (clamp(Number.isFinite(x) ? x : 0, -HALF, HALF) + HALF) / GRID_SPACING;
  const gz = (clamp(Number.isFinite(z) ? z : 0, -HALF, HALF) + HALF) / GRID_SPACING;
  const i = Math.min(CELLS - 1, Math.floor(gx));
  const j = Math.min(CELLS - 1, Math.floor(gz));
  const a = j * ROW + i;
  return { a: heights[a], b: heights[a + 1], c: heights[a + ROW], d: heights[a + ROW + 1], u: gx - i, v: gz - j };
}

/** Exact barycentric height on the a-c-b / b-c-d triangles of the stored grid. */
export function heightAt(x, z) {
  const { a, b, c, d, u, v } = cellAt(x, z);
  return u + v <= 1
    ? a + (b - a) * u + (c - a) * v
    : d + (c - d) * (1 - u) + (b - d) * (1 - v);
}

/** Geometric contact normal, distinct from the smooth shading normals. */
export function normalAt(x, z) {
  const { a, b, c, d, u, v } = cellAt(x, z);
  const dx = (u + v <= 1 ? b - a : d - c) / GRID_SPACING;
  const dz = (u + v <= 1 ? c - a : d - b) / GRID_SPACING;
  const inv = 1 / Math.hypot(dx, 1, dz);
  return { x: -dx * inv, y: inv, z: -dz * inv };
}

/** Full-resolution grid sample. Shading normals come from the 4 m triangles. */
export function sampleGrid(i, j) {
  const p = j * ROW + i;
  return {
    x: i * GRID_SPACING - HALF,
    y: heights[p],
    z: j * GRID_SPACING - HALF,
    nx: shade[p * 3],
    ny: shade[p * 3 + 1],
    nz: shade[p * 3 + 2],
  };
}

function gridVertex(i, j) {
  return {
    x: i * GRID_SPACING - HALF,
    y: heights[j * ROW + i],
    z: j * GRID_SPACING - HALF,
  };
}

/**
 * Collision triangles for inclusive cell ranges.
 * Winding is a-c-b then b-c-d, the same order the old whole-map mesh used.
 */
export function terrainTrianglesInCellRange(i0, j0, i1, j1) {
  const loI = clamp(Math.floor(i0), 0, CELLS - 1);
  const hiI = clamp(Math.floor(i1), 0, CELLS - 1);
  const loJ = clamp(Math.floor(j0), 0, CELLS - 1);
  const hiJ = clamp(Math.floor(j1), 0, CELLS - 1);
  const triangles = [];
  for (let j = loJ; j <= hiJ; j++) {
    for (let i = loI; i <= hiI; i++) {
      const a = gridVertex(i, j);
      const b = gridVertex(i + 1, j);
      const c = gridVertex(i, j + 1);
      const d = gridVertex(i + 1, j + 1);
      triangles.push({ verts: [a, c, b], id: `terrain:${j}:${i}:0` });
      triangles.push({ verts: [b, c, d], id: `terrain:${j}:${i}:1` });
    }
  }
  return triangles;
}
