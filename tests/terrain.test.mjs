import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WORLD_SIZE, GRID_SPACING, heightAt, sampleGrid, terrainTrianglesInCellRange,
  HOME_FLAG, ENEMY_FLAG, HOME_APRON, ENEMY_APRON,
} from '../public/terrain.js';
import {
  CHUNK_CELLS, FULL_DETAIL_METRES, assignLods, buildChunkGeometry, buildVisibleTerrain, CHUNKS,
} from '../public/terrain-chunks.js';

test('full-map sampling stays finite at the corners, the centre and both flags', () => {
  assert.equal(WORLD_SIZE, 4096);
  assert.equal(GRID_SPACING, 4);
  const half = WORLD_SIZE / 2;
  const points = [
    [-half, -half], [-half, half], [half, -half], [half, half],
    [0, 0], [HOME_FLAG.x, HOME_FLAG.z], [ENEMY_FLAG.x, ENEMY_FLAG.z],
  ];
  for (const [x, z] of points) assert.ok(Number.isFinite(heightAt(x, z)), `${x},${z}`);
});

test('heightAt is unchanged by a half-turn about the map centre', () => {
  let seed = 1;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const half = WORLD_SIZE / 2;
  for (let n = 0; n < 200; n++) {
    const x = (rand() * 2 - 1) * half;
    const z = (rand() * 2 - 1) * half;
    assert.ok(Math.abs(heightAt(x, z) - heightAt(-x, -z)) <= 1e-9, `${x},${z}`);
  }
});

test('each apron is level across its radius', () => {
  const span = (apron) => {
    let min = Infinity;
    let max = -Infinity;
    for (let z = -apron.radius; z <= apron.radius; z += 1) {
      for (let x = -apron.radius; x <= apron.radius; x += 1) {
        if (x * x + z * z > apron.radius * apron.radius) continue;
        const y = heightAt(apron.x + x, apron.z + z);
        min = Math.min(min, y);
        max = Math.max(max, y);
      }
    }
    return max - min;
  };
  assert.ok(span(HOME_APRON) < 0.05, span(HOME_APRON));
  assert.ok(span(ENEMY_APRON) < 0.05, span(ENEMY_APRON));
});

test('cell-range triangles use a-c-b / b-c-d and lie on the stored height plane', () => {
  const cells = [[120, 80], [400, 510], [700, 260], [10, 1000]];
  for (const [i, j] of cells) {
    const triangles = terrainTrianglesInCellRange(i, j, i, j);
    assert.equal(triangles.length, 2);
    assert.equal(triangles[0].id, `terrain:${j}:${i}:0`);
    assert.equal(triangles[1].id, `terrain:${j}:${i}:1`);
    const a = sampleGrid(i, j);
    const b = sampleGrid(i + 1, j);
    const c = sampleGrid(i, j + 1);
    const d = sampleGrid(i + 1, j + 1);
    const xyz = (sample) => ({ x: sample.x, y: sample.y, z: sample.z });
    assert.deepEqual(triangles[0].verts, [xyz(a), xyz(c), xyz(b)]);
    assert.deepEqual(triangles[1].verts, [xyz(b), xyz(c), xyz(d)]);
    for (const tri of triangles) {
      const [p, q, r] = tri.verts;
      const x = p.x * 0.2 + q.x * 0.5 + r.x * 0.3;
      const z = p.z * 0.2 + q.z * 0.5 + r.z * 0.3;
      const y = p.y * 0.2 + q.y * 0.5 + r.y * 0.3;
      assert.ok(Math.abs(heightAt(x, z) - y) <= 1e-6, tri.id);
    }
  }
});

test('full-detail chunks are the collision triangles, and the view stays inside budget', () => {
  assert.ok(FULL_DETAIL_METRES >= 240);
  const cx = 18;
  const cz = 22;
  const chunk = buildChunkGeometry(cx, cz, 0, 0, 0, 0, 0);
  const i0 = cx * CHUNK_CELLS;
  const j0 = cz * CHUNK_CELLS;
  const collision = terrainTrianglesInCellRange(i0, j0, i0 + CHUNK_CELLS - 1, j0 + CHUNK_CELLS - 1);
  assert.equal(chunk.indices.length / 3, collision.length);
  for (let t = 0; t < collision.length; t++) {
    for (let k = 0; k < 3; k++) {
      const index = chunk.indices[t * 3 + k];
      const vert = collision[t].verts[k];
      assert.equal(chunk.positions[index * 3], vert.x);
      assert.equal(chunk.positions[index * 3 + 1], vert.y);
      assert.equal(chunk.positions[index * 3 + 2], vert.z);
    }
  }
  const grid = assignLods(0, 0);
  let fullDetail = 0;
  for (let cz = 0; cz < CHUNKS; cz++) {
    for (let cx = 0; cx < CHUNKS; cx++) {
      const minX = cx * 64 - WORLD_SIZE / 2;
      const minZ = cz * 64 - WORLD_SIZE / 2;
      const dx = 0 < minX ? minX : 0 > minX + 64 ? minX + 64 : 0;
      const dz = 0 < minZ ? minZ : 0 > minZ + 64 ? minZ + 64 : 0;
      if (Math.hypot(dx, dz) <= FULL_DETAIL_METRES) {
        assert.equal(grid[cz * CHUNKS + cx], 0);
        fullDetail += 1;
      }
    }
  }
  assert.ok(fullDetail > 0);
  for (const [x, z] of [[0, 0], [-934, 20], [-900, 0], [400, 400], [1900, 0], [-2000, -2000]]) {
    const view = buildVisibleTerrain(x, z);
    assert.ok(view.triangles <= 350000, `${x},${z} ${view.triangles}`);
    assert.ok(view.drawCalls <= 5, `${x},${z} ${view.drawCalls}`);
    assert.ok(view.drawCalls >= 1);
  }
});

test('a coarser chunk shares the finer neighbour edge, including the midpoint', () => {
  const west = buildChunkGeometry(4, 6, 0, 0, 0, 0, 0);
  const east = buildChunkGeometry(5, 6, 1, 1, 1, 0, 1);
  const edgeX = (5 * CHUNK_CELLS) * GRID_SPACING - WORLD_SIZE / 2;
  const key = (x, y, z) => `${x},${y},${z}`;
  const eastKeys = new Set();
  for (let i = 0; i < east.positions.length; i += 3) {
    eastKeys.add(key(east.positions[i], east.positions[i + 1], east.positions[i + 2]));
  }
  let shared = 0;
  for (let i = 0; i < west.positions.length; i += 3) {
    if (west.positions[i] !== edgeX) continue;
    shared += 1;
    assert.ok(eastKeys.has(key(west.positions[i], west.positions[i + 1], west.positions[i + 2])));
  }
  assert.equal(shared, CHUNK_CELLS + 1);
});
