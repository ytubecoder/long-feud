/**
 * Relay Valley level definition.
 * Plain data and pure functions only: no renderer and no DOM.
 * Stage 1 owns the landform, bases and boundary. Ground material, backdrop
 * art and solid pieces are recorded here for later stages and are not drawn yet.
 */

const PAD_HEIGHT = 55;
const FLAT_DISC = 52;
const DISC_BLEND = 155;

export const terrain = Object.freeze({ size: 4096, grid: 4 });

export const mission = Object.freeze({
  shape: 'square',
  size: 3072,
  halfExtent: 1536,
});

export const boundary = Object.freeze({
  countdownSeconds: 6,
  refillPerSecond: 1,
  /** A carried flag returns to its stand the moment the carrier leaves the mission area. */
  flagOnLeave: 'return-to-stand',
  terrainEdgeFailMetres: 20,
});

export const bands = Object.freeze({
  core: Object.freeze({ minX: -1100, maxX: 1100, minZ: -600, maxZ: 600 }),
  middle: Object.freeze({ missionHalf: mission.halfExtent }),
  backdrop: Object.freeze({ beginsOutsideTerrain: true }),
});

const homeFlag = Object.freeze({ x: -900, z: 0 });
const homeSpawn = Object.freeze({ x: -934, z: 20 });
const homeBuilding = Object.freeze({ minX: -978, maxX: -906, minZ: 6, maxZ: 40 });

function halfTurnPoint(point) {
  const z = -point.z;
  return Object.freeze({ x: -point.x, z: z === 0 ? 0 : z });
}

function halfTurnBox(box) {
  return Object.freeze({
    minX: -box.maxX,
    maxX: -box.minX,
    minZ: -box.maxZ,
    maxZ: -box.minZ,
  });
}

/** Yaw whose forward axis (physics convention) looks from `from` toward `to`. */
function lookYaw(from, to) {
  return Math.atan2(-(to.x - from.x), -(to.z - from.z));
}

function baseRecord(flag, spawn, building, apronRadius) {
  return Object.freeze({
    flag: Object.freeze({ x: flag.x, z: flag.z }),
    apron: Object.freeze({ x: flag.x, z: flag.z, radius: apronRadius }),
    spawn: Object.freeze({ x: spawn.x, z: spawn.z }),
    facing: lookYaw(spawn, flag),
    building: Object.freeze({ ...building }),
  });
}

export const bases = Object.freeze({
  home: baseRecord(homeFlag, homeSpawn, homeBuilding, 19),
  enemy: baseRecord(halfTurnPoint(homeFlag), halfTurnPoint(homeSpawn), halfTurnBox(homeBuilding), 19),
});

/** Contested ground between the bowls and the saddle. Heights come from the heightfield. */
export const practiceTargets = Object.freeze([
  Object.freeze({ x: -660, z: 36 }),
  Object.freeze({ x: -360, z: 280 }),
  Object.freeze({ x: 20, z: 70 }),
  Object.freeze({ x: 340, z: -250 }),
  Object.freeze({ x: 690, z: 24 }),
]);

/** Flush north-inner-flank cues. The direct saddle line is intentionally unmarked. */
export const routeMarkers = Object.freeze([
  Object.freeze({ x: -820, z: 70 }),
  Object.freeze({ x: -740, z: 150 }),
  Object.freeze({ x: -640, z: 240 }),
  Object.freeze({ x: -520, z: 330 }),
  Object.freeze({ x: -380, z: 410 }),
  Object.freeze({ x: -220, z: 470 }),
  Object.freeze({ x: -40, z: 500 }),
  Object.freeze({ x: 140, z: 490 }),
  Object.freeze({ x: 300, z: 450 }),
  Object.freeze({ x: 450, z: 370 }),
  Object.freeze({ x: 580, z: 270 }),
  Object.freeze({ x: 700, z: 160 }),
  Object.freeze({ x: 800, z: 70 }),
  Object.freeze({ x: 870, z: 24 }),
]);

/** Numbers for later stages. Stage 1 reads haze, sun, the pad height and the boundary grid. */
export const presentation = Object.freeze({
  padHeight: PAD_HEIGHT,
  sun: Object.freeze({
    color: '#ffe0b3',
    intensity: 2.25,
    elevationDegrees: 30,
    position: Object.freeze({ x: -900, y: 780, z: 420 }),
  }),
  fill: Object.freeze({ sky: '#eadbda', ground: '#5f536c', intensity: 1.7 }),
  haze: Object.freeze({ color: '#e4c3a6', density: 0.00028 }),
  ground: Object.freeze({
    low: '#777087',
    high: '#b3a3ad',
    rock: '#69677b',
    strataScale: 18,
    depositScale: 40,
  }),
  backdrop: Object.freeze({
    stage: 'placeholder-ridge',
    skyRadius: 16000,
  }),
  camera: Object.freeze({ near: 0.08, far: 40000, logarithmicDepth: true }),
  /**
   * Honeycomb drawn in the mission-boundary plane. Not solid.
   * Green stays off the cyan and amber objective colours.
   * cellAcrossMetres is the flat-to-flat width of one pointy-top cell.
   */
  boundaryGrid: Object.freeze({
    color: '#3ee08a',
    cellAcrossMetres: 6,
    outlineMetres: 0.34,
    outlineOpacity: 0.84,
    interiorOpacity: 0.016,
    fadeFarMetres: 150,
    fadeNearMetres: 64,
    lateralBrightness: 0.4,
    heightMetres: 420,
    heightFadeStart: 0.1,
    footClearanceMetres: 0.2,
    endPadMetres: 16,
    sampleMetres: 4,
  }),
});

/** Stage 4 fills this. Empty so nothing solid exists in the valley yet. */
export const solids = Object.freeze([]);

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smoothstep = (lo, hi, v) => {
  const t = clamp((v - lo) / (hi - lo), 0, 1);
  return t * t * (3 - 2 * t);
};
const gaussian = (v, radius) => Math.exp(-(v * v) / (radius * radius));

/**
 * Valley before the level pads and the half-turn average.
 * Along z = 0: shoulder, bowl, saddle, bowl, shoulder.
 * The central ridge runs north-south, highest off the centre line, with a
 * lower saddle on the base-to-base axis so the direct route still crests.
 * Wide gaussians keep descents long. The outer basins are the north and
 * south loops. Ground rises only past the mission boundary.
 */
function shaped(x, z) {
  const shoulders = gaussian(x - 900, 280) + gaussian(x + 900, 280);
  const bowls = gaussian(x - 480, 250) + gaussian(x + 480, 250);
  const saddle = gaussian(x, 230);
  let y = 26 + shoulders * 24 - bowls * 16 + saddle * 12;

  const across = gaussian(x, 200);
  const crest = Math.exp(-(z * z) / (300 * 300));
  const notch = Math.exp(-(z * z) / (125 * 125));
  y += across * (36 * crest - 24 * notch);

  const outer = gaussian(z - 980, 380) + gaussian(z + 980, 380);
  y -= 10 * gaussian(x, 860) * outer;

  y += 2.1 * Math.sin(x / 175) * Math.sin(z / 220);

  const chebyshev = Math.max(Math.abs(x), Math.abs(z));
  y += 125 * smoothstep(1620, 2048, chebyshev);
  return y;
}

function discWeight(x, z) {
  const home = Math.hypot(x - homeFlag.x, z - homeFlag.z);
  const enemy = Math.hypot(x + homeFlag.x, z - homeFlag.z);
  const weight = (d) => 1 - smoothstep(FLAT_DISC, DISC_BLEND, d);
  return Math.max(weight(home), weight(enemy));
}

function boxWeight(box, x, z) {
  const dx = Math.max(box.minX - x, 0, x - box.maxX);
  const dz = Math.max(box.minZ - z, 0, z - box.maxZ);
  return 1 - smoothstep(0, 64, Math.hypot(dx, dz));
}

function padWeight(x, z) {
  const homeBox = bases.home.building;
  const enemyBox = bases.enemy.building;
  return Math.max(discWeight(x, z), boxWeight(homeBox, x, z), boxWeight(enemyBox, x, z));
}

/**
 * Height in metres. Unchanged by a half-turn about the map centre:
 * terrainHeight(x, z) === terrainHeight(-x, -z).
 * Each apron, and the building footprint behind it, is exactly PAD_HEIGHT.
 */
export function terrainHeight(x, z) {
  const blended = (shaped(x, z) + shaped(-x, -z)) * 0.5;
  const weight = padWeight(x, z);
  return blended * (1 - weight) + PAD_HEIGHT * weight;
}

export function outsideMission(x, z) {
  const half = mission.halfExtent;
  return Math.abs(x) > half || Math.abs(z) > half;
}

/** True in the outer band that fails an attempt immediately. */
export function inTerrainEdgeBand(x, z) {
  const limit = terrain.size / 2 - boundary.terrainEdgeFailMetres;
  return Math.abs(x) > limit || Math.abs(z) > limit;
}

/** Horizontal footprint of one base: its apron disc plus its building box. */
export function inStartRegion(base, x, z) {
  const apron = base.apron;
  if (Math.hypot(x - apron.x, z - apron.z) <= apron.radius) return true;
  const box = base.building;
  return x >= box.minX && x <= box.maxX && z >= box.minZ && z <= box.maxZ;
}

export function distanceToMissionBoundary(x, z) {
  const half = mission.halfExtent;
  const ax = Math.abs(x);
  const az = Math.abs(z);
  if (ax <= half && az <= half) return Math.min(half - ax, half - az);
  const dx = Math.max(ax - half, 0);
  const dz = Math.max(az - half, 0);
  return -Math.hypot(dx, dz);
}
