/**
 * Terrain drawing. Square chunks, one mesh per detail level.
 * The full-detail ring uses the collision triangulation. Coarser chunks
 * already carry full-resolution shading normals from the chunk builder.
 * The mission boundary is a separate non-solid honeycomb strip.
 */
import * as THREE from './vendor/three.module.js';
import { heightAt } from './terrain.js';
import { assignLods, buildVisibleTerrain } from './terrain-chunks.js';
import { createBoundaryGrid } from './boundary-grid.js';
import { WORLD_ART } from './world-art.js';

function tintColors(positions, normals) {
  const colors = new Float32Array(positions.length);
  const low = new THREE.Color(WORLD_ART.terrainLow);
  const high = new THREE.Color(WORLD_ART.terrainHigh);
  const rock = new THREE.Color(WORLD_ART.terrainRock);
  const color = new THREE.Color();
  for (let i = 0; i < positions.length; i += 3) {
    const slope = 1 - normals[i + 1];
    const variation = 0.035 * Math.sin(positions[i] * 0.14) * Math.cos(positions[i + 2] * 0.12);
    const blend = THREE.MathUtils.clamp((positions[i + 1] + 12) / 110 + variation, 0, 1);
    color.copy(low).lerp(high, blend).lerp(rock, Math.min(1, slope * 2.7));
    colors[i] = color.r;
    colors[i + 1] = color.g;
    colors[i + 2] = color.b;
  }
  return colors;
}

function sameGrid(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

export function createTerrainView(scene) {
  const group = new THREE.Group();
  group.name = 'Terrain chunks';
  scene.add(group);
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  const boundaryGrid = createBoundaryGrid(scene, heightAt);

  let lastGrid = null;
  const stats = { triangles: 0, drawCalls: 0 };

  function clearMeshes() {
    for (const mesh of group.children) {
      mesh.geometry.dispose();
    }
    group.clear();
  }

  function rebuildTerrain(x, z) {
    const built = buildVisibleTerrain(x, z);
    clearMeshes();
    for (const part of built.meshes) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(part.positions, 3));
      geometry.setAttribute('normal', new THREE.BufferAttribute(part.normals, 3));
      geometry.setAttribute('color', new THREE.BufferAttribute(tintColors(part.positions, part.normals), 3));
      geometry.setIndex(new THREE.BufferAttribute(part.indices, 1));
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = `Terrain detail ${part.lod}`;
      mesh.frustumCulled = false;
      group.add(mesh);
    }
    stats.triangles = built.triangles;
    stats.drawCalls = built.drawCalls;
  }

  function update(x, z, yaw = 0) {
    const grid = assignLods(x, z);
    if (!sameGrid(grid, lastGrid)) {
      lastGrid = grid;
      rebuildTerrain(x, z);
    }
    boundaryGrid.update(x, z, yaw);
  }

  return {
    update,
    stats: () => {
      const boundary = boundaryGrid.stats();
      return {
        ...stats,
        terrainDrawCalls: group.children.length,
        curtain: boundary.visible,
        boundaryGrid: boundary,
      };
    },
  };
}
