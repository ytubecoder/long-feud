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
/** Back of the spawn room, on z = 0, facing the door and the flag (+X). */
const homeSpawn = Object.freeze({ x: -929.7, z: 0 });
/**
 * Terrain pad only. padWeight reads this box. It is not the start region and
 * it is not a solid. Shrinking it would tilt ground the reference routes use.
 */
const homeBuilding = Object.freeze({ minX: -978, maxX: -906, minZ: 6, maxZ: 40 });
/**
 * Service bay anchor: centre of the open front edge. The bay is the south-east
 * wing. It opens north (+Z) into the hall. Its east face is the building's
 * east face, so a walk off that roof still falls. Read by public/world-layout.js.
 */
const homeBay = Object.freeze({ x: -920, z: -11 });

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

/**
 * Med Patch and Supply Crate points (packs plan 4.4): 26 m from each flag
 * toward the map centre, 16 m either side of the base-to-base axis, on the
 * line from the apron into the bowl. Outside the apron, buildings and bay
 * approach. The enemy pair is the home pair after a half-turn. Heights come
 * from the heightfield (public/pickups.js adds 0.6 m).
 */
const homePickups = Object.freeze([
  Object.freeze({ id: 'home-med-patch', type: 'med_patch', x: homeFlag.x + 26, z: 16 }),
  Object.freeze({ id: 'home-supply-crate', type: 'supply_crate', x: homeFlag.x + 26, z: -16 }),
]);
export const pickups = Object.freeze([
  ...homePickups,
  ...homePickups.map((entry) => Object.freeze({
    ...entry, id: entry.id.replace(/^home-/, 'enemy-'), ...halfTurnPoint(entry),
  })),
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
    color: '#ffe2cc',
    intensity: 3,
    elevationDegrees: 26,
    azimuthDegrees: 245,
    wrap: 0.28,
    shadeGrade: 0.7,
    position: Object.freeze({ x: -1732.992, y: 2000, z: -3716.413 }),
  }),
  fill: Object.freeze({ sky: '#b4b6e2', ground: '#544c66', intensity: 0.62 }),
  haze: Object.freeze({ color: '#ccb6c6', near: 760, far: 5600 }),
  /**
   * Base and waystation look. Read by public/building-view.js only.
   * Trim offsets stay at or under proudMax metres. The bounce term is applied
   * in the building shader, so it does not light the terrain.
   */
  buildings: Object.freeze({
    exterior: '#e5dcd0',
    wall: '#c9bbaa',
    floor: '#8a8884',
    ceiling: '#e3dbd0',
    soffit: '#b7a898',
    graphite: '#3e3648',
    home: '#7ec8c3',
    enemy: '#e2a15a',
    warm: '#ffb067',
    stationHome: '#8fd0c8',
    stationEnemy: '#e2a15a',
    stationDamagedHome: '#d7a15a',
    stationDamagedEnemy: '#c47848',
    stationDown: '#6e625e',
    bounce: '#f3e6d4',
    shadow: '#1a1420',
    ambient: 0.72,
    shadeLift: 1.55,
    ceramicRoughness: 0.86,
    ceramicMetalness: 0.04,
    trimRoughness: 0.58,
    trimMetalness: 0.16,
    terminalRoughness: 0.55,
    terminalMetalness: 0.12,
    warmEmissive: 0.42,
    warmRoughness: 0.7,
    warmMetalness: 0.02,
    shadowOpacity: 0.28,
    shadowOffsetFactor: 2,
    shadowOffsetUnits: 2,
    proudMax: 0.1,
    plinthProud: 0.045,
    plinthHeight: 0.42,
    headProud: 0.06,
    doorHead: 3.5,
    headHeight: 0.12,
    frameProud: 0.08,
    frameWidth: 0.16,
    warmProud: 0.05,
    warmHeight: 0.18,
    warmDrop: 0.34,
    warmInset: 0.22,
    copingProud: 0.05,
    copingHeight: 0.16,
    copingLift: 0.025,
    copingWidth: 0.22,
    floorFinish: 0.02,
    beamSpacing: 4,
    beamWidth: 0.18,
    beamDrop: 0.04,
    beamInset: 0.28,
    rampWidth: 0.12,
    rampLift: 0.03,
    shadowPad: 0.35,
    shadowLift: 0.05,
    shadowSkip: 1.2,
  }),
  /**
   * Owner decision, 4 December 2026: match the Relay Valley paintings
   * (plates 01, 06, 07, 08). Colour comes from the landform, not from a noise
   * pattern: lavender body, pale wind-polished crests, plum troughs, warm key
   * light and cool shade. Steeper faces carry denser contour striations and
   * fall-line streaks, so steepness and downhill read at speed. Beyond the
   * mission boundary the same ground loses that teaching layer and greys into
   * the haze.
   */
  ground: Object.freeze({
    body: '#a5a1c2',
    basin: '#6a6390',
    crest: '#f6f2fb',
    mauve: '#c0aac4',
    seam: '#625a84',
    rock: '#8f88a8',
    ceramic: '#ddd6c8',
    shadeCool: '#c6caf2',
    shadeWarm: '#fff0e2',
    outside: '#9c97b0',
    air: '#bfb2d2',
    heightLow: 4,
    heightHigh: 64,
    heightLift: 0.22,
    crestStrength: 0.82,
    troughStrength: 0.8,
    shapeSoft: 0.12,
    windAzimuthDegrees: 200,
    windStrength: 0.3,
    reliefLight: 3.8,
    reliefCompress: 1.3,
    gradeStart: 0.03,
    gradeFull: 0.2,
    gradeDarken: 0.16,
    slopeRockStart: 0.2,
    slopeRockFull: 0.55,
    contourSpacing: 1.6,
    contourWidth: 0.14,
    contourContrast: 0.07,
    contourFadeStart: 220,
    contourFadeEnd: 760,
    contourWarpMetres: 0.7,
    contourWarpFrequency: 0.018,
    contourGradeStart: 0.025,
    contourGradeEnd: 0.09,
    contourAliasStart: 0.18,
    contourAliasEnd: 0.5,
    streakCellMetres: 18,
    streakAcross: 0.85,
    streakAlong: 0.06,
    streakContrast: 0.15,
    streakGradeStart: 0.012,
    streakGradeEnd: 0.06,
    streakFadeStart: 90,
    streakFadeEnd: 340,
    streakAliasStart: 0.35,
    streakAliasEnd: 1.1,
    patchFrequency: 0.0042,
    patchContrast: 0.42,
    polishFrequency: 0.021,
    polishContrast: 0.5,
    polishAliasStart: 0.25,
    polishAliasEnd: 0.9,
    grainMetres: 2.4,
    grainFadeStart: 8,
    grainFadeEnd: 38,
    grainAlbedo: 0.34,
    grainWarmth: 0.1,
    grainNormal: 0.35,
    grainSlopeScale: 0.45,
    grainAnisotropy: 4,
    grainAliasStart: 1.5,
    grainAliasEnd: 5,
    apronRadius: 22,
    apronSoftness: 18,
    apronStrength: 0.8,
    apronSlopeLimit: 0.2,
    apronSlopeSoft: 0.1,
    outsideStart: 0,
    outsideEnd: 320,
    outsideHaze: 0.08,
    outsideRelief: 1,
    airStart: 300,
    airEnd: 3200,
    airStrength: 0.32,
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
    haze: '#ccb6c6',
    /**
     * Owner decision, 4 December 2026: match the Relay Valley paintings.
     * Pale lavender haze on the horizon (the fog colour), an apricot band on
     * the sun side and rose away from it, a darker dusty-lavender zenith,
     * streaked peach cloud, and far blue-violet ranges drawn in the dome so
     * every direction has a skyline. The ranges are drawn far to near and fade
     * into the horizon haze at their feet.
     */
    sky: Object.freeze({
      radius: 16000,
      widthSegments: 48,
      heightSegments: 24,
      zenith: '#8e80ae',
      horizon: '#ccb6c6',
      glow: '#eaa67e',
      antiGlow: '#cfa0b2',
      nadir: '#6a6080',
      cloud: '#f8c6a2',
      cloudShade: '#b393b3',
      sun: '#ffd6b0',
      /** Height above the horizon where the apricot/rose band is fully in. */
      bandRise: 0.12,
      /** How tightly the apricot band gathers under the sun (higher is tighter). */
      bandFocus: 1.1,
      cloudFrequency: 2.6,
      cloudWarp: 5,
      cloudCoverage: 0.5,
      cloudSoftness: 0.16,
      cloudStrength: 0.7,
      cloudStretch: 9,
      sunPower: 900,
      sunStrength: 1.4,
      haloPower: 7,
      haloStrength: 0.34,
      /** Height above the horizon where the zenith colour is fully in. */
      zenithReach: 0.7,
      /** Depth below the horizon where the nadir colour is fully in. */
      nadirReach: 0.55,
      cloudFloor: 0.03,
      cloudFloorFade: 0.14,
      cloudCrown: 0.85,
      cloudCrownFade: 0.5,
      /**
       * Far ranges in the dome, far first. `base` and `peak` are the sine of
       * the elevation at the range's foot line and its tallest crest.
       * `frequency` is crests around the horizon, `sharpness` makes them
       * jagged, `haze` is how much of the horizon colour stays at the foot.
       */
      mountains: Object.freeze([
        Object.freeze({ color: '#7e719f', base: 0.035, peak: 0.15, frequency: 4.2, sharpness: 1.6, seed: 3.1, haze: 0.85 }),
        Object.freeze({ color: '#65598b', base: 0.025, peak: 0.105, frequency: 6.5, sharpness: 1.8, seed: 11.7, haze: 0.75 }),
        Object.freeze({ color: '#52477a', base: 0.015, peak: 0.07, frequency: 9, sharpness: 2, seed: 23.9, haze: 0.62 }),
      ]),
      /** Sun-side rim light on the far ranges. */
      mountainLight: '#f6c9b0',
      mountainLightStrength: 0.35,
    }),
    materials: Object.freeze({
      shell: Object.freeze({ color: '#c6beb0', roughness: 0.78, metalness: 0.1 }),
      structure: Object.freeze({ color: '#474653', roughness: 0.72, metalness: 0.26 }),
      copper: Object.freeze({ color: '#98694f' }),
      occupation: Object.freeze({ color: '#d7a16b' }),
    }),
    /**
     * Three rounded ranges. The near layer starts on the terrain perimeter
     * (`outward` 0, `seam`) so the edge has no gap. `shelf` rises first and
     * holds, which is the ground the works stand on. The hump crests behind them.
     * The far lift is tall enough that its crest clears the middle crest from
     * the valley, so the third range reads above the second.
     * `phaseTurns` is the along-ridge wave offset, in turns. `jag` (metres) breaks
     * a crest into peaks; the far layer uses it. The ridges share the ground light.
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
        lift: 100,
        valley: -28,
        power: 3.2,
        lobes: 5,
        undulation: 34,
        phaseTurns: 0.18,
        color: '#958fae',
        haze: 0.3,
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
        lift: 170,
        valley: -40,
        power: 2.2,
        lobes: 4,
        undulation: 48,
        phaseTurns: 0.62,
        color: '#8f88b4',
        haze: 0.45,
        seam: false,
      }),
      Object.freeze({
        name: 'far',
        outward: 1960,
        reach: 900,
        rings: 6,
        sideSteps: 160,
        cornerSteps: 4,
        shelf: 0,
        shelfEnd: 1,
        humpStart: 0,
        lift: 400,
        valley: -30,
        power: 2,
        lobes: 3,
        undulation: 40,
        phaseTurns: 0.33,
        color: '#8a84b2',
        haze: 0.55,
        jag: 70,
        jagFrequency: 17,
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
   * Owner decision, 4 December 2026: pale lilac, so it belongs to the
   * Relay Valley palette and stays off the cyan and amber objective colours.
   * cellAcrossMetres is the flat-to-flat width of one pointy-top cell.
   */
  boundaryGrid: Object.freeze({
    color: '#dcc2ff',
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
 * One building sits behind the flag: x -934..-914, z -19..+19, front face
 * 14 m west of the stand. The roof is one height (59.6..60.8). The bay roof
 * (role 'roof', generated with the bay) fills the south-east rectangle; these
 * deck slabs tile the rest. The east parapet stops at z = -11 so the accepted
 * bay-roof walk-off, at the roof centre z = -15, still falls.
 * Floors are flush with the pad. The heightfield is not cut.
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
    interiorFace: piece.interiorFace ? WARM_MIRROR[piece.interiorFace] : undefined,
    min: Object.freeze({ x: -piece.max.x, y: piece.min.y, z: -piece.max.z }),
    max: Object.freeze({ x: -piece.min.x, y: piece.max.y, z: -piece.min.z }),
  });
}

function homePieces() {
  const floor = 54.5;
  const pad = PAD_HEIGHT;
  const wallTop = pad + 4.6;
  const roofTop = pad + 5.8;
  const parapetTop = roofTop + 1.1;
  const band = { accent: 'band' };
  const frame = { accent: 'frame' };
  const pieces = [
    // Flush pad. Two slabs so both bases contribute four floors. Top is y = 55.
    boxPiece('home-floor-west', [-934, floor, -19], [-926, pad, 19], { role: 'floor' }),
    boxPiece('home-floor-east', [-926, floor, -19], [-914, pad, 19], { role: 'floor' }),
    // Shell. Walls stop at the roof underside so every roof edge bears on a wall
    // or on a lintel over an opening. East wall is split by the 8 m front opening.
    boxPiece('home-wall-west', [-934, pad, -19], [-933.2, wallTop, 19], { role: 'wall', warmFace: '+x', ...band }),
    boxPiece('home-wall-south', [-934, pad, -19], [-926, wallTop, -18.2], { role: 'wall', warmFace: '+z', ...band }),
    boxPiece('home-wall-north-west', [-934, pad, 18.2], [-922, wallTop, 19], { role: 'wall', warmFace: '+x', interiorFace: '-z', ...frame }),
    boxPiece('home-wall-north-east', [-918, pad, 18.2], [-914, wallTop, 19], { role: 'wall', warmFace: '-x', interiorFace: '-z', ...frame }),
    boxPiece('home-wall-east-south', [-914.8, pad, -11], [-914, wallTop, -4], { role: 'wall', warmFace: '+z', interiorFace: '-x', ...frame }),
    boxPiece('home-wall-east-north', [-914.8, pad, 4], [-914, wallTop, 19], { role: 'wall', warmFace: '-z', interiorFace: '-x', ...frame }),
    // Spawn room, interior 7 m × 12 m. The east side is a 12 m doorway, full height (4.6 m).
    // The extra width keeps the spawn-origin diagonal jet off the jambs.
    boxPiece('home-spawn-south', [-933.2, pad, -6.8], [-926.2, wallTop, -6], { role: 'wall', warmFace: '+x', shade: 'sides', ...frame }),
    boxPiece('home-spawn-north', [-933.2, pad, 6], [-926.2, wallTop, 6.8], { role: 'wall', warmFace: '+x', shade: 'sides', ...frame }),
    // North corridor, clear width 4.0 m, clear height 4.6 m, exit through the north wall.
    boxPiece('home-corridor-west', [-922.8, pad, 4], [-922, wallTop, 18.2], { role: 'wall', warmFace: '+x', shade: 'sides', ...band }),
    boxPiece('home-corridor-east', [-918, pad, 4], [-917.2, wallTop, 18.2], { role: 'wall', warmFace: '-x', shade: 'sides', ...band }),
    // Level roof. The bay roof occupies x -926..-914, z -19..-11 at this same height.
    boxPiece('home-roof-west', [-934, wallTop, -19], [-926, roofTop, 19], { role: 'deck' }),
    boxPiece('home-roof-east', [-926, wallTop, -11], [-914, roofTop, 19], { role: 'deck' }),
    // 1.1 m parapet on the outer edge, inside the footprint. Gaps: the ramp head,
    // and the bay roof's east edge (z -19..-11) so that roof's east walk still falls.
    boxPiece('home-parapet-north', [-934, roofTop, 18.2], [-914, parapetTop, 19], { role: 'parapet' }),
    boxPiece('home-parapet-south', [-934, roofTop, -19], [-914, parapetTop, -18.2], { role: 'parapet' }),
    boxPiece('home-parapet-east', [-914.8, roofTop, -11], [-914, parapetTop, 19], { role: 'parapet' }),
    boxPiece('home-parapet-west-south', [-934, roofTop, -19], [-933.2, parapetTop, 6.4], { role: 'parapet' }),
    boxPiece('home-parapet-west-north', [-934, roofTop, 13.6], [-933.2, parapetTop, 19], { role: 'parapet' }),
    boxPiece('home-mast', [-933.6, roofTop, -17.3], [-933, roofTop + 2.2, -16.7], { role: 'mast' }),
  ];
  // West ramp. Uphill is +X (yaw -π/2). Crest meets the roof at x = -934, y = 60.8.
  pieces.push(Object.freeze({
    id: 'home-ramp', base: 'home', kind: 'ramp', role: 'ramp',
    x: -950, y: pad, z: 10, length: 16, width: 6, rise: 5.8, yaw: -Math.PI / 2, thickness: 0.6,
    min: Object.freeze({ x: -950, y: pad - 0.6, z: 7 }),
    max: Object.freeze({ x: -934, y: roofTop, z: 13 }),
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
    minX: -933.2, maxX: -926.2, minZ: -6, maxZ: 6, floor: PAD_HEIGHT,
    door: Object.freeze({ x: -925, y: 56.7, z: 0 }),
  }),
  enemy: Object.freeze({
    minX: 926.2, maxX: 933.2, minZ: -6, maxZ: 6, floor: PAD_HEIGHT,
    door: Object.freeze({ x: 925, y: 56.7, z: 0 }),
  }),
});

export const anchors = Object.freeze({
  home: Object.freeze({
    // Spare, against the inner face of the east wall, south of the front opening.
    'station-a': Object.freeze({
      id: 'station-a', x: -915.2, y: PAD_HEIGHT, z: -7, yaw: Math.PI / 2,
      reserve: Object.freeze({ minX: -915.8, maxX: -914.8, minY: PAD_HEIGHT, maxY: PAD_HEIGHT + 2.5, minZ: -8, maxZ: -6 }),
      clear: Object.freeze({ minX: -917.8, maxX: -914.8, minZ: -9, maxZ: -5 }),
    }),
    // Live terminal face. The bay opens north, so the face looks +Z (yaw π).
    'station-b': Object.freeze({
      id: 'station-b', x: -920, y: PAD_HEIGHT + 1.2, z: -11, yaw: Math.PI,
    }),
  }),
  enemy: Object.freeze({
    'station-a': Object.freeze({
      id: 'station-a', x: 915.2, y: PAD_HEIGHT, z: 7, yaw: -Math.PI / 2,
      reserve: Object.freeze({ minX: 914.8, maxX: 915.8, minY: PAD_HEIGHT, maxY: PAD_HEIGHT + 2.5, minZ: 6, maxZ: 8 }),
      clear: Object.freeze({ minX: 914.8, maxX: 917.8, minZ: 5, maxZ: 9 }),
    }),
    'station-b': Object.freeze({
      id: 'station-b', x: 920, y: PAD_HEIGHT + 1.2, z: 11, yaw: 0,
    }),
  }),
});

/** Centreline endpoints. Tests step a capsule every 0.25 m with feet on y. */
export const passages = Object.freeze([
  Object.freeze({ id: 'home-spawn-door', base: 'home', y: PAD_HEIGHT, from: Object.freeze({ x: -932, z: 0 }), to: Object.freeze({ x: -924, z: 0 }) }),
  Object.freeze({ id: 'home-corridor', base: 'home', y: PAD_HEIGHT, from: Object.freeze({ x: -920, z: 2 }), to: Object.freeze({ x: -920, z: 20 }) }),
  Object.freeze({ id: 'home-bay-mouth', base: 'home', y: PAD_HEIGHT, from: Object.freeze({ x: -921.6, z: -8 }), to: Object.freeze({ x: -921.6, z: -16 }) }),
  Object.freeze({ id: 'enemy-spawn-door', base: 'enemy', y: PAD_HEIGHT, from: Object.freeze({ x: 932, z: 0 }), to: Object.freeze({ x: 924, z: 0 }) }),
  Object.freeze({ id: 'enemy-corridor', base: 'enemy', y: PAD_HEIGHT, from: Object.freeze({ x: 920, z: -2 }), to: Object.freeze({ x: 920, z: -20 }) }),
  Object.freeze({ id: 'enemy-bay-mouth', base: 'enemy', y: PAD_HEIGHT, from: Object.freeze({ x: 921.6, z: 8 }), to: Object.freeze({ x: 921.6, z: 16 }) }),
]);

/** Building footprint and the west ramp. The apron disc is separate. The terrain pad box is not a start region. */
const homeMass = Object.freeze({ minX: -934, maxX: -914, minZ: -19, maxZ: 19 });
const homeRampRect = Object.freeze({ minX: -950, maxX: -934, minZ: 6.4, maxZ: 13.6 });
const enemyMass = Object.freeze({
  minX: -homeMass.maxX, maxX: -homeMass.minX,
  minZ: -homeMass.maxZ, maxZ: -homeMass.minZ,
});
const enemyRampRect = Object.freeze({
  minX: -homeRampRect.maxX, maxX: -homeRampRect.minX,
  minZ: -homeRampRect.maxZ, maxZ: -homeRampRect.minZ,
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

function inRect(rect, x, z) {
  return x >= rect.minX && x <= rect.maxX && z >= rect.minZ && z <= rect.maxZ;
}

/** Apron disc, the building footprint behind the flag, and the ramp. */
export function inStartRegion(base, x, z) {
  const apron = base.apron;
  if (Math.hypot(x - apron.x, z - apron.z) <= apron.radius) return true;
  const mass = base.flag.x < 0 ? homeMass : enemyMass;
  const ramp = base.flag.x < 0 ? homeRampRect : enemyRampRect;
  return inRect(mass, x, z) || inRect(ramp, x, z);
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
