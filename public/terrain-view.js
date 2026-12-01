/**
 * Terrain drawing. Square chunks, one mesh per detail level.
 * The full-detail ring uses the collision triangulation. Coarser chunks
 * already carry full-resolution shading normals from the chunk builder.
 * The mission curtain is a local, non-solid hex fence.
 */
import * as THREE from './vendor/three.module.js';
import { heightAt } from './terrain.js';
import { assignLods, buildVisibleTerrain } from './terrain-chunks.js';
import { mission, distanceToMissionBoundary } from './levels/relay-valley.js';
import { WORLD_ART } from './world-art.js';

const CURTAIN_REACH = 170;
const CURTAIN_HEIGHT = 240;
const HEX_RADIUS = 5.5;
const HEX_INSET = 0.86;
const FADE_FAR = 150;
const FADE_NEAR = 20;
const MOVE_REBUILD = 16;
const YAW_REBUILD = 0.15;

const smoothstep = (edge0, edge1, value) => {
  const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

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

function curtainOpacity(x, z) {
  const distance = Math.abs(distanceToMissionBoundary(x, z));
  if (distance >= FADE_FAR) return 0;
  return smoothstep(FADE_FAR, FADE_NEAR, distance);
}

function hexesNear(playerX, playerZ) {
  const half = mission.halfExtent;
  const step = HEX_RADIUS * Math.sqrt(3);
  const hexes = [];
  const edges = [
    { x: half, z0: -half, z1: half, ox: 1, oz: 0 },
    { x: -half, z0: -half, z1: half, ox: -1, oz: 0 },
    { z: half, x0: -half, x1: half, ox: 0, oz: 1 },
    { z: -half, x0: -half, x1: half, ox: 0, oz: -1 },
  ];
  for (const edge of edges) {
    if (edge.x != null) {
      for (let z = edge.z0; z <= edge.z1; z += step) {
        if (Math.hypot(edge.x - playerX, z - playerZ) <= CURTAIN_REACH) {
          hexes.push({ x: edge.x, z, ox: edge.ox, oz: edge.oz });
        }
      }
    } else {
      for (let x = edge.x0; x <= edge.x1; x += step) {
        if (Math.hypot(x - playerX, edge.z - playerZ) <= CURTAIN_REACH) {
          hexes.push({ x, z: edge.z, ox: edge.ox, oz: edge.oz });
        }
      }
    }
  }
  return hexes;
}

function buildCurtainGeometry(playerX, playerZ, yaw) {
  const hexes = hexesNear(playerX, playerZ);
  const positions = [];
  const colors = [];
  const indices = [];
  const fwdX = -Math.sin(yaw);
  const fwdZ = -Math.cos(yaw);
  const baseColor = new THREE.Color('#b7f0c8');
  const radius = HEX_RADIUS * HEX_INSET;
  for (const hex of hexes) {
    const dx = hex.x - playerX;
    const dz = hex.z - playerZ;
    const len = Math.hypot(dx, dz) || 1;
    const facing = Math.max(0, (dx / len) * fwdX + (dz / len) * fwdZ);
    const brightness = 0.35 + 0.65 * facing;
    const r = baseColor.r * brightness;
    const g = baseColor.g * brightness;
    const b = baseColor.b * brightness;
    const facingAngle = Math.atan2(hex.oz, hex.ox) - Math.PI / 6;
    const ring = [];
    for (let k = 0; k < 6; k++) {
      const angle = facingAngle + k * Math.PI / 3;
      const x = hex.x + Math.cos(angle) * radius;
      const z = hex.z + Math.sin(angle) * radius;
      const y = heightAt(x, z) + 0.2;
      ring.push({ x, y, z });
    }
    const base = positions.length / 3;
    for (let k = 0; k < 6; k++) {
      const next = (k + 1) % 6;
      const bottomA = ring[k];
      const bottomB = ring[next];
      positions.push(bottomA.x, bottomA.y, bottomA.z, bottomB.x, bottomB.y, bottomB.z);
      positions.push(bottomA.x, bottomA.y + CURTAIN_HEIGHT, bottomA.z, bottomB.x, bottomB.y + CURTAIN_HEIGHT, bottomB.z);
      colors.push(r, g, b, r, g, b, r, g, b, r, g, b);
      const v = base + k * 4;
      // Outward-or-up is unnecessary: the curtain is double sided.
      indices.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  return geometry;
}

export function createTerrainView(scene) {
  const group = new THREE.Group();
  group.name = 'Terrain chunks';
  scene.add(group);
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  const curtainMaterial = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const curtain = new THREE.Mesh(new THREE.BufferGeometry(), curtainMaterial);
  curtain.name = 'Mission boundary curtain / non-solid';
  curtain.userData.role = 'boundary-curtain';
  curtain.frustumCulled = false;
  curtain.visible = false;
  scene.add(curtain);

  let lastGrid = null;
  let curtainX = Infinity;
  let curtainZ = Infinity;
  let curtainYaw = Infinity;
  const stats = { triangles: 0, drawCalls: 0, curtain: false };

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

  function rebuildCurtain(x, z, yaw) {
    curtain.geometry.dispose();
    curtain.geometry = buildCurtainGeometry(x, z, yaw);
    curtainX = x;
    curtainZ = z;
    curtainYaw = yaw;
  }

  function update(x, z, yaw = 0) {
    const grid = assignLods(x, z);
    if (!sameGrid(grid, lastGrid)) {
      lastGrid = grid;
      rebuildTerrain(x, z);
    }
    const opacity = curtainOpacity(x, z);
    const show = opacity > 0.01 && Math.abs(distanceToMissionBoundary(x, z)) < CURTAIN_REACH + 5;
    curtain.visible = show;
    curtainMaterial.opacity = opacity;
    stats.curtain = show;
    if (show) {
      const moved = Math.hypot(x - curtainX, z - curtainZ) > MOVE_REBUILD;
      const turned = Math.abs(yaw - curtainYaw) > YAW_REBUILD;
      if (moved || turned || curtain.geometry.getAttribute('position') == null) rebuildCurtain(x, z, yaw);
    }
  }

  return {
    update,
    stats: () => ({ ...stats, terrainDrawCalls: group.children.length }),
  };
}
