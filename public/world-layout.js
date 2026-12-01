/**
 * Shared bay blockout for both outposts. Collision, line of sight and the
 * untextured bay meshes all read these boxes. No renderer and no DOM.
 *
 * Footprint x = base.x ± 6, z = -22…-14, open toward +Z. The roof, piers,
 * back wall and terminal are solid. The service rectangle is in front of the
 * terminal face and is not a solid.
 */
import { HOME, ENEMY, heightAt } from './terrain.js';

export const BAY_HEIGHT = 5.8;
export const ROOF_CLEARANCE = 4.6;
export const SERVICE_FEET_BAND = 0.3;
export const TERMINAL_LOS = 4;
export const STATION_MAX_HP = 600;
export const STATION_REENABLE_HP = 150;

const BASES = Object.freeze({
  home: Object.freeze({ id: 'home', teamId: 'home', x: HOME.x, z: HOME.z }),
  enemy: Object.freeze({ id: 'enemy', teamId: 'enemy', x: ENEMY.x, z: ENEMY.z }),
});

function box(id, min, max, extra) {
  return {
    id,
    min: { x: min.x, y: min.y, z: min.z },
    max: { x: max.x, y: max.y, z: max.z },
    ...extra,
  };
}

function supportOf(baseX) {
  let support = Infinity;
  for (const x of [baseX - 6, baseX, baseX + 6]) {
    for (const z of [-22, -18, -14]) support = Math.min(support, heightAt(x, z));
  }
  return support;
}

/** One base's measured blockout. `heightAt` anchors the support; the roof is flat. */
export function layoutFor(baseId) {
  const base = BASES[baseId] || BASES.home;
  const support = supportOf(base.x);
  const roof = support + BAY_HEIGHT;
  const faceY = heightAt(base.x, -14) + 1.2;
  const terminalFace = { x: base.x, y: faceY, z: -14 };
  const solids = [
    // Inner faces sit 0.5 m outside the service rectangle so a heavy capsule
    // centred on a service corner does not intersect a pier. The opening stays
    // wider than the required 4 m.
    box(`${base.id}-pier-west`,
      { x: base.x - 6, y: support, z: -22 },
      { x: base.x - 2.5, y: roof, z: -14 },
      { stationId: base.id, role: 'pier' }),
    box(`${base.id}-pier-east`,
      { x: base.x + 2.5, y: support, z: -22 },
      { x: base.x + 6, y: roof, z: -14 },
      { stationId: base.id, role: 'pier' }),
    box(`${base.id}-back`,
      { x: base.x - 6, y: support, z: -22 },
      { x: base.x + 6, y: roof, z: -21.2 },
      { stationId: base.id, role: 'back' }),
    box(`${base.id}-roof`,
      { x: base.x - 6, y: support + ROOF_CLEARANCE, z: -22 },
      { x: base.x + 6, y: roof, z: -14 },
      { stationId: base.id, role: 'roof' }),
    box(`${base.id}-terminal`,
      { x: base.x - 0.7, y: faceY - 1.2, z: -14.8 },
      { x: base.x + 0.7, y: faceY + 1.2, z: -14 },
      { stationId: base.id, role: 'terminal', damageable: true }),
  ];
  return {
    id: base.id,
    teamId: base.teamId,
    baseX: base.x,
    baseZ: base.z,
    support,
    roof,
    terminalFace,
    terminalId: `${base.id}-terminal`,
    service: {
      minX: base.x - 2,
      maxX: base.x + 2,
      minZ: -13,
      maxZ: -11,
    },
    approach: {
      minX: base.x - 2,
      maxX: base.x + 2,
      minZ: -13,
      maxZ: -5,
    },
    visitMargin: {
      minX: base.x - 3,
      maxX: base.x + 3,
      minZ: -14,
      maxZ: -10,
    },
    solids,
    damageBox: solids[4],
  };
}

let cachedLayouts;
let cachedSolids;

export function allLayouts() {
  if (!cachedLayouts) cachedLayouts = [layoutFor('home'), layoutFor('enemy')];
  return cachedLayouts;
}

/** Shallow copy so a game can append a test solid without mutating the cache. */
export function allSolids() {
  if (!cachedSolids) cachedSolids = allLayouts().flatMap((layout) => layout.solids);
  return cachedSolids.slice();
}

export function layoutById(baseId) {
  return allLayouts().find((layout) => layout.id === baseId) || allLayouts()[0];
}

/** Four corners and the centre of the feet service rectangle. */
export function servicePositions(baseId) {
  const { service } = layoutById(baseId);
  const midX = (service.minX + service.maxX) / 2;
  const midZ = (service.minZ + service.maxZ) / 2;
  return [
    { x: service.minX, z: service.minZ },
    { x: service.maxX, z: service.minZ },
    { x: service.minX, z: service.maxZ },
    { x: service.maxX, z: service.maxZ },
    { x: midX, z: midZ },
  ];
}

export function inHorizontalRect(x, z, rect) {
  return x >= rect.minX && x <= rect.maxX && z >= rect.minZ && z <= rect.maxZ;
}
