/** Relay Valley: one authoritative triangulated heightfield for visuals and collision. */
export const WORLD_SIZE = 1024;
export const GRID_SPACING = 4;
export const HOME = Object.freeze({ x: -340, z: 0 });
export const ENEMY = Object.freeze({ x: 340, z: 0 });
const HALF = WORLD_SIZE / 2;
const CELLS = WORLD_SIZE / GRID_SPACING;
const ROW = CELLS + 1;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smoothstep = (lo, hi, v) => {
  const t = clamp((v - lo) / (hi - lo), 0, 1);
  return t * t * (3 - 2 * t);
};
const gaussian = (v, radius) => Math.exp(-(v * v) / (radius * radius));

function landscape(x, z) {
  const endRidges = 39 * (gaussian(x + 360, 105) + gaussian(x - 360, 105));
  const centreRidge = 44 * gaussian(x, 100) * gaussian(z, 102);
  const rollers = 8 * Math.sin((x + 80) / 80) * Math.sin(z / 94)
    + 5 * Math.cos(x / 48) * (0.3 + 0.7 * Math.sin(z / 110) ** 2);
  const sideRise = 29 * smoothstep(230, 490, Math.abs(z));
  const rim = 37 * smoothstep(430, HALF, Math.max(Math.abs(x), Math.abs(z)));
  let y = 14 + endRidges + centreRidge + rollers + sideRise + rim;
  for (const point of [HOME, ENEMY]) {
    const radius = Math.hypot(x - point.x, z - point.z);
    // Both clearings are level; this broad blend creates a useful downhill departure.
    const blend = 1 - smoothstep(24, 62, radius);
    y = y * (1 - blend) + 55 * blend;
  }
  return y;
}

const heights = new Float32Array(ROW * ROW);
for (let j = 0; j < ROW; j++) {
  for (let i = 0; i < ROW; i++) {
    heights[j * ROW + i] = landscape(i * GRID_SPACING - HALF, j * GRID_SPACING - HALF);
  }
}

function cellAt(x, z) {
  // Clamp sampling independently from player bounds so projectiles can test the rim safely.
  const gx = (clamp(Number.isFinite(x) ? x : 0, -HALF, HALF) + HALF) / GRID_SPACING;
  const gz = (clamp(Number.isFinite(z) ? z : 0, -HALF, HALF) + HALF) / GRID_SPACING;
  const i = Math.min(CELLS - 1, Math.floor(gx));
  const j = Math.min(CELLS - 1, Math.floor(gz));
  const a = j * ROW + i;
  return { a: heights[a], b: heights[a + 1], c: heights[a + ROW], d: heights[a + ROW + 1], u: gx - i, v: gz - j };
}

/** Exact barycentric height on the same a-c-b / b-c-d triangles used by the mesh. */
export function heightAt(x, z) {
  const { a, b, c, d, u, v } = cellAt(x, z);
  return u + v <= 1
    ? a + (b - a) * u + (c - a) * v
    : d + (c - d) * (1 - u) + (b - d) * (1 - v);
}

/** Geometric contact normal, distinct from smooth presentation normals. */
export function normalAt(x, z) {
  const { a, b, c, d, u, v } = cellAt(x, z);
  const dx = (u + v <= 1 ? b - a : d - c) / GRID_SPACING;
  const dz = (u + v <= 1 ? c - a : d - b) / GRID_SPACING;
  const inv = 1 / Math.hypot(dx, 1, dz);
  return { x: -dx * inv, y: inv, z: -dz * inv };
}

let meshData;
export function getTerrainMeshData() {
  if (meshData) return meshData;
  const positions = new Float32Array(ROW * ROW * 3);
  const normals = new Float32Array(positions.length);
  const indices = new Uint32Array(CELLS * CELLS * 6);
  for (let j = 0; j < ROW; j++) {
    for (let i = 0; i < ROW; i++) {
      const p = j * ROW + i;
      positions[p * 3] = i * GRID_SPACING - HALF;
      positions[p * 3 + 1] = heights[p];
      positions[p * 3 + 2] = j * GRID_SPACING - HALF;
    }
  }
  let k = 0;
  for (let j = 0; j < CELLS; j++) {
    for (let i = 0; i < CELLS; i++) {
      const a = j * ROW + i, b = a + 1, c = a + ROW, d = c + 1;
      indices[k++] = a; indices[k++] = c; indices[k++] = b;
      indices[k++] = b; indices[k++] = c; indices[k++] = d;
    }
  }
  // Area-weighted vertex normals shade smoothly while collision retains exact face normals.
  for (let q = 0; q < indices.length; q += 3) {
    const a = indices[q] * 3, b = indices[q + 1] * 3, c = indices[q + 2] * 3;
    const ux = positions[b] - positions[a], uy = positions[b + 1] - positions[a + 1], uz = positions[b + 2] - positions[a + 2];
    const vx = positions[c] - positions[a], vy = positions[c + 1] - positions[a + 1], vz = positions[c + 2] - positions[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const n of [a, b, c]) { normals[n] += nx; normals[n + 1] += ny; normals[n + 2] += nz; }
  }
  for (let i = 0; i < normals.length; i += 3) {
    const length = Math.hypot(normals[i], normals[i + 1], normals[i + 2]);
    normals[i] /= length; normals[i + 1] /= length; normals[i + 2] /= length;
  }
  meshData = { positions, normals, indices };
  return meshData;
}
