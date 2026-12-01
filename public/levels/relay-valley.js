/**
 * Relay Valley level definition.
 * Plain data and pure functions only: no renderer and no DOM.
 * Stage 1 owns the landform, bases and boundary. The presentation block is the
 * ground, sun, fill and haze for stage 2. The backdrop recipe is drawn by
 * public/backdrop.js. Solid pieces are recorded here and drawn by
 * public/building-view.js from this same list.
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
/**
 * Service bay anchor: centre of the bay's open front edge, on the flat apron
 * pad south of the flag lane and on the enemy side of the stand, clear of the
 * spawn-to-flag line. The bay extends 8 m behind it (away from the lane) and
 * opens toward the lane. Read by public/world-layout.js.
 */
const homeBay = Object.freeze({ x: -888, z: -14 });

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

function baseRecord(flag, spawn, building, apronRadius, bay, facing) {
  return Object.freeze({
    flag: Object.freeze({ x: flag.x, z: flag.z }),
    apron: Object.freeze({ x: flag.x, z: flag.z, radius: apronRadius }),
    spawn: Object.freeze({ x: spawn.x, z: spawn.z }),
    // Spawn faces its own door. The bay keeps lookYaw toward the flag so the
    // open edge and the service tests stay on the lane side.
    facing,
    building: Object.freeze({ ...building }),
    bay: Object.freeze({ x: bay.x, z: bay.z, facing: lookYaw(bay, flag) }),
  });
}

export const bases = Object.freeze({
  home: baseRecord(homeFlag, homeSpawn, homeBuilding, 19, homeBay, -Math.PI / 2),
  enemy: baseRecord(
    halfTurnPoint(homeFlag), halfTurnPoint(homeSpawn), halfTurnBox(homeBuilding), 19,
    halfTurnPoint(homeBay), Math.PI / 2,
  ),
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

/**
 * Look parameters for the ground shader and the scene lights.
 * Sun azimuth is degrees from +X toward +Z (0 east, 90 north, 180 west).
 * `position` is the same direction, used by the scene directional light.
 * Haze is linear: nothing at or before `near`, full horizon colour at `far`.
 * `near` stays past 600 m so the ground under the player is not washed out.
 */
export const presentation = Object.freeze({
  padHeight: PAD_HEIGHT,
  sun: Object.freeze({
    color: '#ffd0a6',
    intensity: 2.7,
    elevationDegrees: 30,
    azimuthDegrees: 208,
    wrap: 0.18,
    shadeGrade: 0.55,
    position: Object.freeze({ x: -3058.62, y: 2000, z: -1626.297 }),
  }),
  fill: Object.freeze({ sky: '#d5c3cf', ground: '#3c3348', intensity: 0.62 }),
  haze: Object.freeze({ color: '#e8c4a8', near: 760, far: 5600 }),
  ground: Object.freeze({
    basin: '#6a5d78',
    shoulder: '#c9a08e',
    crest: '#f3e6d0',
    rust: '#c2654e',
    seam: '#3e3648',
    rock: '#7a564c',
    ceramic: '#ddd6c8',
    shadeCool: '#b7c0d6',
    shadeWarm: '#ffd2b4',
    heightLow: 16,
    heightHigh: 82,
    slopeRockStart: 0.16,
    slopeRockFull: 0.48,
    capStart: 0.55,
    capEnd: 0.9,
    capSlopeStart: 0.08,
    capSlopeEnd: 0.36,
    capStrength: 0.82,
    strataSpacing: 11.5,
    strataWarpMetres: 8,
    strataWarpFrequency: 0.0105,
    strataContrast: 0.72,
    strataCreamCenter: 0.08,
    strataCreamWidth: 0.15,
    strataRustCenter: 0.36,
    strataRustWidth: 0.13,
    strataSeamWidth: 0.03,
    strataAliasStart: 0.2,
    strataAliasEnd: 0.62,
    depositFrequency: 0.042,
    depositContrast: 0.38,
    depositPaleStart: 0.52,
    depositPaleEnd: 0.72,
    depositDarkStart: 0.4,
    depositDarkEnd: 0.22,
    depositSlopeStart: 0.06,
    depositSlopeEnd: 0.34,
    depositAliasStart: 0.22,
    depositAliasEnd: 0.8,
    metreFrequency: 0.21,
    metreContrast: 0.2,
    metreCenter: 0.44,
    metreFadeStart: 22,
    metreFadeEnd: 88,
    metreAliasStart: 0.28,
    metreAliasEnd: 0.95,
    metreStreakFrequency: 0.47,
    metreStreakStart: 0.74,
    metreStreakEnd: 0.9,
    grainMetres: 2.4,
    grainFadeStart: 8,
    grainFadeEnd: 38,
    grainAlbedo: 0.72,
    grainWarmth: 0.16,
    grainNormal: 1,
    grainSlopeScale: 0.45,
    grainAnisotropy: 4,
    grainAliasStart: 1.5,
    grainAliasEnd: 5,
    apronRadius: 22,
    apronSoftness: 18,
    apronStrength: 0.8,
    apronSlopeLimit: 0.2,
    apronSlopeSoft: 0.1,
  }),
  /**
   * Backdrop recipe. Distances are metres. Ridge `outward` is measured from the
   * terrain-square edge, not from the map centre. The sky glow direction is the
   * sun position above, so the halo stays on the light.
   * Colours: peach horizon and lilac zenith (plates 06 and 08); pale ceramic,
   * graphite and warm occupation light (plates 01 and 08).
   */
  backdrop: Object.freeze({
    stage: 'shader-sky-ridges-works',
    budget: 60000,
    /** Ridge vertex colours fade toward this. Matches presentation.haze.color. */
    haze: '#e8c4a8',
    sky: Object.freeze({
      radius: 16000,
      widthSegments: 48,
      heightSegments: 24,
      zenith: '#b7a4c6',
      horizon: '#e8c4a8',
      nadir: '#5e566c',
      cloud: '#f6dccb',
      sun: '#ffd3aa',
      cloudFrequency: 9.5,
      cloudWarp: 6.5,
      cloudCoverage: 0.42,
      cloudSoftness: 0.38,
      cloudStrength: 0.55,
      sunPower: 48,
      sunStrength: 1.15,
      haloPower: 6,
      haloStrength: 0.28,
      /** Height above the horizon where the zenith colour is fully in. */
      zenithReach: 0.62,
      /** Depth below the horizon where the nadir colour is fully in. */
      nadirReach: 0.55,
      cloudFloor: 0.02,
      cloudFloorFade: 0.18,
      cloudCrown: 0.92,
      cloudCrownFade: 0.47,
    }),
    materials: Object.freeze({
      shell: Object.freeze({ color: '#c6beb0', roughness: 0.78, metalness: 0.1 }),
      structure: Object.freeze({ color: '#474653', roughness: 0.72, metalness: 0.26 }),
      copper: Object.freeze({ color: '#98694f' }),
      occupation: Object.freeze({ color: '#d7a16b' }),
      ridge: Object.freeze({ roughness: 1, metalness: 0 }),
    }),
    /**
     * Three rounded ranges. The near layer starts on the terrain perimeter
     * (`outward` 0, `seam`) so the edge has no gap. `shelf` rises first and
     * holds, which is the ground the works stand on. The hump crests behind them.
     * The far lift is tall enough that its crest clears the middle crest from
     * the valley, so the third range reads above the second.
     * `phaseTurns` is the along-ridge wave offset, in turns.
     */
    ridges: Object.freeze([
      Object.freeze({
        name: 'near',
        outward: 0,
        reach: 980,
        rings: 14,
        sideSteps: 256,
        cornerSteps: 8,
        shelf: 18,
        shelfEnd: 0.35,
        humpStart: 0.62,
        lift: 120,
        valley: -28,
        power: 3.2,
        lobes: 5,
        undulation: 34,
        phaseTurns: 0.18,
        color: '#b3a3ad',
        haze: 0.2,
        seam: true,
      }),
      Object.freeze({
        name: 'middle',
        outward: 1080,
        reach: 760,
        rings: 8,
        sideSteps: 128,
        cornerSteps: 6,
        shelf: 0,
        shelfEnd: 1,
        humpStart: 0,
        lift: 250,
        valley: -40,
        power: 2.2,
        lobes: 4,
        undulation: 48,
        phaseTurns: 0.62,
        color: '#cbbec6',
        haze: 0.46,
        seam: false,
      }),
      Object.freeze({
        name: 'far',
        outward: 1960,
        reach: 900,
        rings: 6,
        sideSteps: 80,
        cornerSteps: 4,
        shelf: 0,
        shelfEnd: 1,
        humpStart: 0,
        lift: 520,
        valley: -30,
        power: 2,
        lobes: 3,
        undulation: 40,
        phaseTurns: 0.33,
        color: '#e3d4d2',
        haze: 0.7,
        seam: false,
      }),
    ]),
    /** Quiet Works, east of the terrain square. Plates 01, 06 and 08. */
    quietWorks: Object.freeze({
      name: 'Quiet Works',
      side: 'east',
      viaduct: Object.freeze({
        outward: 370,
        depth: 200,
        length: 1500,
        thickness: 24,
        deckLift: 78,
        cap: 6,
        capInsetDepth: 10,
        capInsetLength: 20,
      }),
      piers: Object.freeze({
        along: Object.freeze([-680, -500, -60, 540, 740]),
        baseX: 52,
        baseZ: 38,
        topX: 26,
        topZ: 20,
        bury: 10,
      }),
      conduits: Object.freeze({ radius: 9, belowDeck: 16, spacing: 24, segments: 10, endInset: 48 }),
      reservoirs: Object.freeze({
        along: Object.freeze([-640, 40, 680]),
        radius: 36,
        height: 46,
        segments: 16,
        embed: 1,
      }),
      towers: Object.freeze({
        main: Object.freeze({
          along: -320, outward: 600, bottom: 76, top: 22, height: 700, segments: 8,
        }),
        pair: Object.freeze({
          along: 360, outward: 600, bottom: 62, top: 18, height: 660, segments: 8,
        }),
      }),
      footing: Object.freeze({ extra: 16, bury: 14, rise: 8, topScale: 0.4 }),
      arch: Object.freeze({
        depth: 50,
        thickness: 34,
        segments: 40,
        springLift: 300,
        embed: 0.45,
        lights: Object.freeze({
          fractions: Object.freeze([0.28, 0.5, 0.72]),
          width: 14,
          height: 5,
          depth: 1.2,
          standoff: 0.8,
          drop: 0.35,
        }),
      }),
      ring: Object.freeze({
        radius: 200,
        tube: 12,
        radialSegments: 8,
        tubularSegments: 64,
        heightFraction: 0.74,
        nodes: Object.freeze({ width: 6, height: 3.5, depth: 6, lift: 1.2 }),
      }),
      collar: Object.freeze({ extra: 14, height: 20 }),
      spokes: Object.freeze({ thickness: 8, count: 4 }),
      gallery: Object.freeze({ height: 7, depth: 1.6, margin: 70, standoff: 0.4 }),
      towerLights: Object.freeze({
        width: 16, height: 11, depth: 1.4, standoff: 0.3, fractions: Object.freeze([0.34, 0.5, 0.64]),
      }),
      copper: Object.freeze({
        width: 12, height: 52, depth: 1.1, offset: 22, fraction: 0.42, standoff: 0.3,
      }),
    }),
    /** Minor works, west. A bastion and mast, not a second Quiet Works. */
    minorWorks: Object.freeze({
      name: 'West bastion',
      side: 'west',
      along: -240,
      outward: 390,
      length: 360,
      depth: 210,
      faceHeight: 36,
      backHeight: 118,
      deckReach: 52,
      deckThickness: 9,
      bury: 6,
      mast: Object.freeze({ width: 16, depth: 16, height: 84 }),
      gallery: Object.freeze({ height: 6, width: 128, depth: 1.4, standoff: 0.4 }),
    }),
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

/**
 * Home base pieces. The enemy set is this list after a half-turn.
 * The spawn stays at (-934, 20): the room is built around that point so the
 * stored physics trajectories, which start there, are unchanged. The room is
 * shallow in x because those trajectories fan out east of x = -932.
 * Both masses sit on the existing pad, so the heightfield is not cut.
 */
function boxPiece(id, min, max, extra = {}) {
  return Object.freeze({
    id, base: 'home', kind: 'box', yaw: 0,
    min: Object.freeze({ x: min[0], y: min[1], z: min[2] }),
    max: Object.freeze({ x: max[0], y: max[1], z: max[2] }),
    ...extra,
  });
}

function wrapYaw(yaw) {
  const wrapped = Math.atan2(Math.sin(yaw), Math.cos(yaw));
  return Object.is(wrapped, -0) ? 0 : wrapped;
}

const WARM_MIRROR = Object.freeze({ '+x': '-x', '-x': '+x', '+z': '-z', '-z': '+z' });

function mirrorPiece(piece) {
  const id = piece.id.replace(/^home-/, 'enemy-');
  if (piece.kind === 'ramp') {
    return Object.freeze({
      ...piece,
      id, base: 'enemy',
      x: -piece.x, z: -piece.z,
      yaw: wrapYaw(piece.yaw + Math.PI),
      min: Object.freeze({ x: -piece.max.x, y: piece.min.y, z: -piece.max.z }),
      max: Object.freeze({ x: -piece.min.x, y: piece.max.y, z: -piece.min.z }),
    });
  }
  return Object.freeze({
    ...piece,
    id, base: 'enemy',
    yaw: wrapYaw((piece.yaw || 0) + Math.PI),
    warmFace: piece.warmFace ? WARM_MIRROR[piece.warmFace] : undefined,
    min: Object.freeze({ x: -piece.max.x, y: piece.min.y, z: -piece.max.z }),
    max: Object.freeze({ x: -piece.min.x, y: piece.max.y, z: -piece.min.z }),
  });
}

function homePieces() {
  const floor = 54.5;
  const pad = PAD_HEIGHT;
  const hallRoof = 60.8;
  const pieces = [
    // Spawn room. East face is the door: 4.9 m wide, full height (no lintel).
    boxPiece('home-spawn-floor', [-936.3, floor, 18.6], [-932, pad, 23.5], { role: 'floor' }),
    boxPiece('home-spawn-west', [-936.3, floor, 18.6], [-935.5, 61.2, 23.5], { role: 'wall', warmFace: '+x' }),
    boxPiece('home-spawn-south', [-935.5, floor, 17.8], [-932, 61.2, 18.6], { role: 'wall', warmFace: '+z' }),
    boxPiece('home-spawn-north', [-935.5, floor, 23.5], [-932, 61.2, 24.3], { role: 'wall', warmFace: '-z' }),
    boxPiece('home-spawn-roof', [-936.3, 61.2, 18.6], [-932, 62, 23.5], { role: 'ceiling' }),
    // Hall chamber behind the service bay. 18 m wide, 6 m added to the bay's 8 m.
    boxPiece('home-hall-floor', [-900, floor, -28], [-882, pad, -22], { role: 'floor' }),
    boxPiece('home-hall-south', [-900, pad, -28], [-882, hallRoof, -27.2], { role: 'wall', warmFace: '+z' }),
    boxPiece('home-hall-west', [-900, pad, -27.2], [-899.2, hallRoof, -22], { role: 'wall', warmFace: '+x' }),
    boxPiece('home-hall-east', [-882.8, pad, -27.2], [-882, hallRoof, -26], { role: 'wall', warmFace: '-x' }),
    boxPiece('home-hall-roof', [-900, 60, -28], [-882, hallRoof, -22], { role: 'deck' }),
    // 1.1 m parapet. The bay roof's east edge stays open so a walk off it still falls.
    boxPiece('home-parapet-north', [-894, hallRoof, -14], [-882, hallRoof + 1.1, -13.2], { role: 'parapet' }),
    boxPiece('home-parapet-west', [-894.8, hallRoof, -22], [-894, hallRoof + 1.1, -14], { role: 'parapet' }),
    boxPiece('home-parapet-hall-west', [-900.8, hallRoof, -28], [-900, hallRoof + 1.1, -22], { role: 'parapet' }),
    boxPiece('home-parapet-south-west', [-900, hallRoof, -28.8], [-894.4, hallRoof + 1.1, -28], { role: 'parapet' }),
    boxPiece('home-parapet-south-east', [-887.6, hallRoof, -28.8], [-882, hallRoof + 1.1, -28], { role: 'parapet' }),
    boxPiece('home-mast', [-897.2, hallRoof, -25.3], [-896.6, hallRoof + 2.2, -24.7], { role: 'mast' }),
    // Side corridor, 4 m wide, east flank, open at the outer end.
    boxPiece('home-corridor-floor', [-882, floor, -26], [-874, pad, -22], { role: 'floor' }),
    boxPiece('home-corridor-north', [-882, pad, -22], [-874, 60, -21.2], { role: 'wall', warmFace: '-z' }),
    boxPiece('home-corridor-south', [-882, pad, -26.8], [-874, 60, -26], { role: 'wall', warmFace: '+z' }),
    boxPiece('home-corridor-roof', [-882, 59.2, -26], [-874, 60, -22], { role: 'deck' }),
  ];
  pieces.push(Object.freeze({
    id: 'home-ramp', base: 'home', kind: 'ramp', role: 'ramp',
    x: -891, y: pad, z: -44, length: 16, width: 6, rise: 5.8, yaw: Math.PI, thickness: 0.6,
    min: Object.freeze({ x: -894, y: pad - 0.6, z: -44 }),
    max: Object.freeze({ x: -888, y: pad + 5.8, z: -28 }),
  }));
  return pieces;
}

function waystationPieces() {
  let peak = -Infinity;
  for (let x = -8; x <= 8; x += 1) {
    for (let z = -5; z <= 5; z += 1) peak = Math.max(peak, terrainHeight(x, z));
  }
  const bottom = peak + 5;
  const posts = [
    [7.2, 4.6], [7.2, -4.6], [-7.2, 4.6], [-7.2, -4.6],
  ];
  const pieces = posts.map(([x, z], index) => {
    const names = ['ne', 'se', 'nw', 'sw'];
    const ground = terrainHeight(x, z);
    return Object.freeze({
      id: `waystation-post-${names[index]}`, base: 'waystation', kind: 'box', yaw: 0, role: 'post',
      min: Object.freeze({ x: x - 0.4, y: ground - 0.5, z: z - 0.4 }),
      max: Object.freeze({ x: x + 0.4, y: bottom, z: z + 0.4 }),
    });
  });
  pieces.push(Object.freeze({
    id: 'waystation-roof', base: 'waystation', kind: 'box', yaw: 0, role: 'deck',
    min: Object.freeze({ x: -8, y: bottom, z: -5 }),
    max: Object.freeze({ x: 8, y: bottom + 0.6, z: 5 }),
  }));
  return pieces;
}

const homeBuilt = homePieces();
export const solids = Object.freeze([
  ...homeBuilt,
  ...homeBuilt.map(mirrorPiece),
  ...waystationPieces(),
]);

export const spawnRooms = Object.freeze({
  home: Object.freeze({
    minX: -935.5, maxX: -932, minZ: 18.6, maxZ: 23.5, floor: PAD_HEIGHT,
    door: Object.freeze({ x: -931.2, y: 56.7, z: 21.05 }),
  }),
  enemy: Object.freeze({
    minX: 932, maxX: 935.5, minZ: -23.5, maxZ: -18.6, floor: PAD_HEIGHT,
    door: Object.freeze({ x: 931.2, y: 56.7, z: -21.05 }),
  }),
});

export const anchors = Object.freeze({
  home: Object.freeze({
    'station-a': Object.freeze({
      id: 'station-a', x: -889.2, y: PAD_HEIGHT, z: -26.7, yaw: Math.PI,
      reserve: Object.freeze({ minX: -890.2, maxX: -888.2, minY: PAD_HEIGHT, maxY: PAD_HEIGHT + 2.5, minZ: -27.2, maxZ: -26.2 }),
      clear: Object.freeze({ minX: -891.2, maxX: -887.2, minZ: -26.2, maxZ: -23.2 }),
    }),
    'station-b': Object.freeze({
      id: 'station-b', x: -888, y: PAD_HEIGHT + 1.2, z: -14, yaw: Math.PI,
    }),
  }),
  enemy: Object.freeze({
    'station-a': Object.freeze({
      id: 'station-a', x: 889.2, y: PAD_HEIGHT, z: 26.7, yaw: 0,
      reserve: Object.freeze({ minX: 888.2, maxX: 890.2, minY: PAD_HEIGHT, maxY: PAD_HEIGHT + 2.5, minZ: 26.2, maxZ: 27.2 }),
      clear: Object.freeze({ minX: 887.2, maxX: 891.2, minZ: 23.2, maxZ: 26.2 }),
    }),
    'station-b': Object.freeze({
      id: 'station-b', x: 888, y: PAD_HEIGHT + 1.2, z: 14, yaw: 0,
    }),
  }),
});

/** Centreline endpoints. Tests step a capsule every 0.25 m with feet on y. */
export const passages = Object.freeze([
  Object.freeze({ id: 'home-spawn-door', base: 'home', y: PAD_HEIGHT, from: Object.freeze({ x: -934.6, z: 21.05 }), to: Object.freeze({ x: -929, z: 21.05 }) }),
  Object.freeze({ id: 'home-corridor', base: 'home', y: PAD_HEIGHT, from: Object.freeze({ x: -886, z: -24 }), to: Object.freeze({ x: -870, z: -24 }) }),
  Object.freeze({ id: 'home-bay-mouth', base: 'home', y: PAD_HEIGHT, from: Object.freeze({ x: -889.55, z: -24 }), to: Object.freeze({ x: -889.55, z: -8 }) }),
  Object.freeze({ id: 'enemy-spawn-door', base: 'enemy', y: PAD_HEIGHT, from: Object.freeze({ x: 934.6, z: -21.05 }), to: Object.freeze({ x: 929, z: -21.05 }) }),
  Object.freeze({ id: 'enemy-corridor', base: 'enemy', y: PAD_HEIGHT, from: Object.freeze({ x: 886, z: 24 }), to: Object.freeze({ x: 870, z: 24 }) }),
  Object.freeze({ id: 'enemy-bay-mouth', base: 'enemy', y: PAD_HEIGHT, from: Object.freeze({ x: 889.55, z: 24 }), to: Object.freeze({ x: 889.55, z: 8 }) }),
]);

/** Hall, corridor, ramp and parapet. The apron disc and the spawn box are separate. */
const homeFootprint = Object.freeze({ minX: -901.2, maxX: -873.2, minZ: -44.6, maxZ: -13.0 });
const enemyFootprint = Object.freeze({
  minX: -homeFootprint.maxX, maxX: -homeFootprint.minX,
  minZ: -homeFootprint.maxZ, maxZ: -homeFootprint.minZ,
});

export function outsideMission(x, z) {
  const half = mission.halfExtent;
  return Math.abs(x) > half || Math.abs(z) > half;
}

/** True in the outer band that fails an attempt immediately. */
export function inTerrainEdgeBand(x, z) {
  const limit = terrain.size / 2 - boundary.terrainEdgeFailMetres;
  return Math.abs(x) > limit || Math.abs(z) > limit;
}

/** Apron disc, spawn building box, and the hall mass beside the lane. */
export function inStartRegion(base, x, z) {
  const apron = base.apron;
  if (Math.hypot(x - apron.x, z - apron.z) <= apron.radius) return true;
  const box = base.building;
  if (x >= box.minX && x <= box.maxX && z >= box.minZ && z <= box.maxZ) return true;
  const extra = base.flag.x < 0 ? homeFootprint : enemyFootprint;
  return x >= extra.minX && x <= extra.maxX && z >= extra.minZ && z <= extra.maxZ;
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
