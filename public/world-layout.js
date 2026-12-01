/**
 * Shared bay blockout for both outposts. Collision, line of sight and the
 * the building view reads these boxes. No renderer and no DOM.
 *
 * Each bay hangs off its base's bay anchor in the level definition: the
 * anchor is the centre of the open front edge. Footprint x = anchor.x ± 6,
 * 8 m deep behind the anchor, open toward the flag. The enemy bay is the home
 * bay turned half a turn about the map centre, so its depth runs along +Z.
 * The roof, piers, back wall and terminal are solid. The service rectangle is
 * in front of the terminal face and is not a solid.
 */
import { heightAt } from './terrain.js';
import { bases as levelBases, solids as levelSolids } from './levels/relay-valley.js';

export const BAY_HEIGHT = 5.8;
export const ROOF_CLEARANCE = 4.6;
export const SERVICE_FEET_BAND = 0.3;
export const TERMINAL_LOS = 4;
export const STATION_MAX_HP = 600;
export const STATION_REENABLE_HP = 150;

/** Bay anchor per base. `open` is +1 when the bay opens toward +Z, -1 toward -Z. */
function anchorOf(id) {
  const bay = levelBases[id].bay;
  return Object.freeze({ id, teamId: id, x: bay.x, z: bay.z, open: -Math.cos(bay.facing) >= 0 ? 1 : -1 });
}

const BASES = Object.freeze({
  home: anchorOf('home'),
  enemy: anchorOf('enemy'),
});

/** World z range for local depths a..b, measured outward from the open front. */
function depth(base, a, b) {
  const z1 = base.z + base.open * a;
  const z2 = base.z + base.open * b;
  return { minZ: Math.min(z1, z2), maxZ: Math.max(z1, z2) };
}

function box(id, min, max, extra) {
  return {
    id,
    kind: 'box',
    min: { x: min.x, y: min.y, z: min.z },
    max: { x: max.x, y: max.y, z: max.z },
    ...extra,
  };
}

function supportOf(base) {
  let support = Infinity;
  for (const x of [base.x - 6, base.x, base.x + 6]) {
    for (const d of [-8, -4, 0]) support = Math.min(support, heightAt(x, base.z + base.open * d));
  }
  return support;
}

/** One base's measured blockout. `heightAt` anchors the support; the roof is flat. */
export function layoutFor(baseId) {
  const base = BASES[baseId] || BASES.home;
  const support = supportOf(base);
  const roof = support + BAY_HEIGHT;
  const faceY = heightAt(base.x, base.z) + 1.2;
  const terminalFace = { x: base.x, y: faceY, z: base.z };
  const hall = depth(base, -8, 0);
  const back = depth(base, -8, -7.2);
  const terminal = depth(base, -0.8, 0);
  const service = depth(base, 1, 3);
  const approach = depth(base, 1, 9);
  const visit = depth(base, 0, 4);
  const yaw = base.id === 'enemy' ? Math.PI : 0;
  const intoLane = base.open > 0 ? '+z' : '-z';
  const mark = (extra) => ({ stationId: base.id, yaw, base: base.id, ...extra });
  const solids = [
    // Inner faces sit 0.5 m outside the service rectangle so a heavy capsule
    // centred on a service corner does not intersect a pier. The opening stays
    // wider than the required 4 m.
    box(`${base.id}-pier-west`,
      { x: base.x - 6, y: support, z: hall.minZ },
      { x: base.x - 2.5, y: roof, z: hall.maxZ },
      mark({ role: 'pier', warmFace: '+x', accent: 'band' })),
    box(`${base.id}-pier-east`,
      { x: base.x + 2.5, y: support, z: hall.minZ },
      { x: base.x + 6, y: roof, z: hall.maxZ },
      mark({ role: 'pier', warmFace: '-x', accent: 'band' })),
    // 4.2 m doorway through the back wall. The roof slab stays continuous,
    // so the head clearance is ROOF_CLEARANCE (4.6 m). The frame sits on the jamb.
    box(`${base.id}-back-west`,
      { x: base.x - 6, y: support, z: back.minZ },
      { x: base.x - 2.1, y: roof, z: back.maxZ },
      mark({ role: 'back', warmFace: '+x', interiorFace: intoLane, accent: 'frame' })),
    box(`${base.id}-back-east`,
      { x: base.x + 2.1, y: support, z: back.minZ },
      { x: base.x + 6, y: roof, z: back.maxZ },
      mark({ role: 'back', warmFace: '-x', interiorFace: intoLane, accent: 'frame' })),
    box(`${base.id}-roof`,
      { x: base.x - 6, y: support + ROOF_CLEARANCE, z: hall.minZ },
      { x: base.x + 6, y: roof, z: hall.maxZ },
      mark({ role: 'roof' })),
    box(`${base.id}-terminal`,
      { x: base.x - 0.7, y: faceY - 1.2, z: terminal.minZ },
      { x: base.x + 0.7, y: faceY + 1.2, z: terminal.maxZ },
      mark({ role: 'terminal', damageable: true })),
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
      ...service,
    },
    approach: {
      minX: base.x - 2,
      maxX: base.x + 2,
      ...approach,
    },
    visitMargin: {
      minX: base.x - 3,
      maxX: base.x + 3,
      ...visit,
    },
    solids,
    damageBox: solids.find((solid) => solid.role === 'terminal'),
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
  if (!cachedSolids) {
    cachedSolids = allLayouts().flatMap((layout) => layout.solids).concat(levelSolids);
  }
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
