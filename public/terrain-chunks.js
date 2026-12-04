/**
 * Distance-chosen terrain meshes. Pure data: no renderer.
 * Full-detail chunks use the collision triangulation. Coarser chunks share
 * edge vertices with a finer neighbour so the seam has no T-junction.
 * Shading normals are the full-resolution grid normals at every vertex.
 * Each vertex also carries `shape`: a drawing-only landform reading (crest
 * positive, trough negative) from the full-resolution heights, so every
 * detail level shades the same crest the same way. It never feeds contact.
 */
import { WORLD_SIZE, GRID_CELLS, GRID_POINTS, sampleGrid } from './terrain.js';

export const CHUNK_METRES = 64;
export const CHUNK_CELLS = 16;
export const CHUNKS = GRID_CELLS / CHUNK_CELLS;
/** Drawn triangles inside this distance are the collision triangles. */
export const FULL_DETAIL_METRES = 240;
/**
 * Nearest-point distance at which each level still applies.
 * Stride in cells doubles each level: 4 m, 8 m, 16 m, 32 m, 64 m.
 */
export const LOD_DISTANCE = Object.freeze([240, 520, 1040, 2000]);

const HALF = WORLD_SIZE / 2;

/**
 * Landform scales, in grid cells, with the height difference that counts as a
 * full crest or trough at that scale. Read from the Relay Valley heights: the
 * 90th-percentile Laplacian is about 0.2 m at 32 m, 0.7 m at 64 m and 2.4 m
 * at 128 m.
 */
export const SHAPE_SCALES = Object.freeze([
  Object.freeze({ cells: 8, metres: 0.22, weight: 0.3 }),
  Object.freeze({ cells: 16, metres: 0.75, weight: 0.4 }),
  Object.freeze({ cells: 32, metres: 2.6, weight: 0.3 }),
]);

let shapeCache = null;

/**
 * Crest-to-trough reading for every grid point, -1..1. Positive is convex
 * (a crest or shoulder), negative is concave (a trough or bowl floor).
 * Eight-tap ring mean minus the centre, at three scales, soft-clipped.
 */
export function shapeField() {
  if (shapeCache) return shapeCache;
  const n = GRID_POINTS;
  const heights = new Float32Array(n * n);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) heights[j * n + i] = sampleGrid(i, j).y;
  }
  const at = (i, j) => {
    const ci = i < 0 ? 0 : i >= n ? n - 1 : i;
    const cj = j < 0 ? 0 : j >= n ? n - 1 : j;
    return heights[cj * n + ci];
  };
  const field = new Float32Array(n * n);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const centre = heights[j * n + i];
      let sum = 0;
      for (const scale of SHAPE_SCALES) {
        const r = scale.cells;
        const d = Math.round(r * Math.SQRT1_2);
        const ring = (
          at(i - r, j) + at(i + r, j) + at(i, j - r) + at(i, j + r)
          + at(i - d, j - d) + at(i + d, j - d) + at(i - d, j + d) + at(i + d, j + d)
        ) / 8;
        sum += scale.weight * (centre - ring) / scale.metres;
      }
      field[j * n + i] = Math.tanh(sum);
    }
  }
  shapeCache = field;
  return field;
}

function lodForDistance(distance) {
  for (let lod = 0; lod < LOD_DISTANCE.length; lod++) {
    if (distance <= LOD_DISTANCE[lod]) return lod;
  }
  return LOD_DISTANCE.length;
}

/** One byte per chunk, row-major. Lower is finer. Neighbours differ by at most 1. */
export function assignLods(playerX, playerZ) {
  const grid = new Uint8Array(CHUNKS * CHUNKS);
  for (let cz = 0; cz < CHUNKS; cz++) {
    for (let cx = 0; cx < CHUNKS; cx++) {
      const minX = cx * CHUNK_METRES - HALF;
      const minZ = cz * CHUNK_METRES - HALF;
      const maxX = minX + CHUNK_METRES;
      const maxZ = minZ + CHUNK_METRES;
      const dx = playerX < minX ? minX - playerX : playerX > maxX ? playerX - maxX : 0;
      const dz = playerZ < minZ ? minZ - playerZ : playerZ > maxZ ? playerZ - maxZ : 0;
      grid[cz * CHUNKS + cx] = lodForDistance(Math.hypot(dx, dz));
    }
  }
  for (let pass = 0; pass < 8; pass++) {
    let changed = false;
    for (let cz = 0; cz < CHUNKS; cz++) {
      for (let cx = 0; cx < CHUNKS; cx++) {
        const index = cz * CHUNKS + cx;
        let lod = grid[index];
        for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = cx + ox;
          const nz = cz + oz;
          if (nx < 0 || nz < 0 || nx >= CHUNKS || nz >= CHUNKS) continue;
          const neighbour = grid[nz * CHUNKS + nx];
          if (lod > neighbour + 1) lod = neighbour + 1;
        }
        if (lod !== grid[index]) {
          grid[index] = lod;
          changed = true;
        }
      }
    }
    if (!changed) break;
  }
  return grid;
}

function neighbourLod(grid, cx, cz, ox, oz) {
  const nx = cx + ox;
  const nz = cz + oz;
  if (nx < 0 || nz < 0 || nx >= CHUNKS || nz >= CHUNKS) return grid[cz * CHUNKS + cx];
  return grid[nz * CHUNKS + nx];
}

/**
 * One chunk. `lod` 0 emits a-c-b / b-c-d for every cell and nothing else.
 * A finer neighbour inserts the shared midpoint on that edge.
 */
export function buildChunkGeometry(cx, cz, lod, north, south, west, east) {
  const stride = 1 << lod;
  const i0 = cx * CHUNK_CELLS;
  const j0 = cz * CHUNK_CELLS;
  const i1 = i0 + CHUNK_CELLS;
  const j1 = j0 + CHUNK_CELLS;
  const edge = {
    n: north < lod ? stride >> 1 : stride,
    s: south < lod ? stride >> 1 : stride,
    w: west < lod ? stride >> 1 : stride,
    e: east < lod ? stride >> 1 : stride,
  };
  const positions = [];
  const normals = [];
  const shapes = [];
  const field = shapeField();
  const indexOf = new Map();
  const vert = (i, j) => {
    const key = i + j * (GRID_CELLS + 1);
    let id = indexOf.get(key);
    if (id == null) {
      const sample = sampleGrid(i, j);
      id = positions.length / 3;
      positions.push(sample.x, sample.y, sample.z);
      normals.push(sample.nx, sample.ny, sample.nz);
      shapes.push(field[key]);
      indexOf.set(key, id);
    }
    return id;
  };
  const indices = [];
  const emitUp = (ia, ib, ic) => {
    const ax = positions[ia * 3];
    const az = positions[ia * 3 + 2];
    const bx = positions[ib * 3];
    const bz = positions[ib * 3 + 2];
    const cxp = positions[ic * 3];
    const czp = positions[ic * 3 + 2];
    const y = (bz - az) * (cxp - ax) - (bx - ax) * (czp - az);
    if (y > 1e-8) indices.push(ia, ib, ic);
    else if (y < -1e-8) indices.push(ia, ic, ib);
  };
  const link = (chain, mid) => {
    for (let k = 0; k < chain.length - 1; k++) emitUp(chain[k], chain[k + 1], mid);
  };

  for (let j = j0; j < j1; j += stride) {
    for (let i = i0; i < i1; i += stride) {
      const splitS = j === j0 && edge.s < stride;
      const splitN = j + stride === j1 && edge.n < stride;
      const splitW = i === i0 && edge.w < stride;
      const splitE = i + stride === i1 && edge.e < stride;
      if (!splitS && !splitN && !splitW && !splitE) {
        const a = vert(i, j);
        const b = vert(i + stride, j);
        const c = vert(i, j + stride);
        const d = vert(i + stride, j + stride);
        indices.push(a, c, b, b, c, d);
        continue;
      }
      const mid = vert(i + stride / 2, j + stride / 2);
      const southChain = [vert(i, j)];
      if (splitS) southChain.push(vert(i + stride / 2, j));
      southChain.push(vert(i + stride, j));
      link(southChain, mid);
      const eastChain = [vert(i + stride, j)];
      if (splitE) eastChain.push(vert(i + stride, j + stride / 2));
      eastChain.push(vert(i + stride, j + stride));
      link(eastChain, mid);
      const northChain = [vert(i + stride, j + stride)];
      if (splitN) northChain.push(vert(i + stride / 2, j + stride));
      northChain.push(vert(i, j + stride));
      link(northChain, mid);
      const westChain = [vert(i, j + stride)];
      if (splitW) westChain.push(vert(i, j + stride / 2));
      westChain.push(vert(i, j));
      link(westChain, mid);
    }
  }
  return {
    lod,
    positions: Float32Array.from(positions),
    normals: Float32Array.from(normals),
    shapes: Float32Array.from(shapes),
    indices: Uint32Array.from(indices),
  };
}

/**
 * Chunks of one detail level are concatenated into one mesh.
 * Returns at most one mesh per level, which is the terrain draw-call count.
 */
export function buildVisibleTerrain(playerX, playerZ) {
  const grid = assignLods(playerX, playerZ);
  const buckets = new Map();
  let triangles = 0;
  for (let cz = 0; cz < CHUNKS; cz++) {
    for (let cx = 0; cx < CHUNKS; cx++) {
      const lod = grid[cz * CHUNKS + cx];
      const chunk = buildChunkGeometry(
        cx, cz, lod,
        neighbourLod(grid, cx, cz, 0, 1),
        neighbourLod(grid, cx, cz, 0, -1),
        neighbourLod(grid, cx, cz, -1, 0),
        neighbourLod(grid, cx, cz, 1, 0),
      );
      triangles += chunk.indices.length / 3;
      let bucket = buckets.get(lod);
      if (!bucket) {
        bucket = { lod, parts: [] };
        buckets.set(lod, bucket);
      }
      bucket.parts.push(chunk);
    }
  }
  const meshes = [...buckets.values()].sort((a, b) => a.lod - b.lod).map((bucket) => {
    let vertexCount = 0;
    let indexCount = 0;
    for (const part of bucket.parts) {
      vertexCount += part.positions.length;
      indexCount += part.indices.length;
    }
    const positions = new Float32Array(vertexCount);
    const normals = new Float32Array(vertexCount);
    const shapes = new Float32Array(vertexCount / 3);
    const indices = new Uint32Array(indexCount);
    let vertex = 0;
    let index = 0;
    let base = 0;
    for (const part of bucket.parts) {
      positions.set(part.positions, vertex);
      normals.set(part.normals, vertex);
      shapes.set(part.shapes, vertex / 3);
      for (let k = 0; k < part.indices.length; k++) indices[index + k] = part.indices[k] + base;
      vertex += part.positions.length;
      index += part.indices.length;
      base += part.positions.length / 3;
    }
    return {
      lod: bucket.lod,
      positions,
      normals,
      shapes,
      indices,
      triangles: indexCount / 3,
    };
  });
  return { meshes, triangles, drawCalls: meshes.length, grid };
}
