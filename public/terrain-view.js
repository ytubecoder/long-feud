/**
 * Terrain drawing. Square chunks, one mesh per detail level.
 * The full-detail ring uses the collision triangulation. Coarser chunks
 * already carry full-resolution shading normals from the chunk builder.
 * Colour is the shared ground material, not vertex colours. The one extra
 * attribute, `shape`, is a crest/trough reading the material shades from.
 * The mission boundary is a separate non-solid honeycomb strip.
 */
import * as THREE from './vendor/three.module.js';
import { heightAt } from './terrain.js';
import { assignLods, buildVisibleTerrain } from './terrain-chunks.js';
import { createBoundaryGrid } from './boundary-grid.js';

function sameGrid(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

export function createTerrainView(scene, material) {
  if (!material || material.isMaterial !== true) throw new Error('createTerrainView requires the ground material');
  const group = new THREE.Group();
  group.name = 'Terrain chunks';
  scene.add(group);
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
      geometry.setAttribute('shape', new THREE.BufferAttribute(part.shapes, 1));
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
