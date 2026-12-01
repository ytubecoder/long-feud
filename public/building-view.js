/**
 * Draws every solid from the list collision resolves. Boxes and yaw-only
 * ramps share rampBasis with the collider. Trim is decorative and stays
 * within presentation.buildings.proudMax of that solid. It is not a collider.
 *
 * Merged meshes: ceramic body (vertex colours), graphite and team trim,
 * warm occupation strips, contact shadow. Each station terminal is its own
 * mesh so its colour can follow HP.
 *
 * A bounce term in the building shader lifts faces the sun misses. No light
 * is added to the scene, so the terrain is unchanged.
 */
import * as THREE from './vendor/three.module.js';
import { heightAt } from './terrain.js';
import { rampBasis } from './collision.js';
import { presentation } from './levels/relay-valley.js';

const PROUD_KEYS = Object.freeze([
  'plinthProud', 'headProud', 'frameProud', 'warmProud',
  'copingProud', 'copingLift', 'floorFinish', 'beamDrop', 'rampLift',
]);
const WALL_ROLES = new Set(['wall', 'pier', 'back', 'parapet', 'post', 'mast']);
const ROOF_ROLES = new Set(['roof', 'deck', 'ceiling']);
const AXIS = Object.freeze({ '+x': 'east', '-x': 'west', '+z': 'south', '-z': 'north' });
/** u = 1 is the end of faceRect toward the opening. Pairs are interior face, jamb face. */
const OPENING_END = Object.freeze({
  '+z': Object.freeze({ '+x': 1, '-x': 0 }),
  '-z': Object.freeze({ '+x': 0, '-x': 1 }),
  '+x': Object.freeze({ '+z': 1, '-z': 0 }),
  '-x': Object.freeze({ '+z': 0, '-z': 1 }),
});

const OUT = Object.freeze({
  up: { x: 0, y: 1, z: 0 },
  down: { x: 0, y: -1, z: 0 },
  east: { x: 1, y: 0, z: 0 },
  west: { x: -1, y: 0, z: 0 },
  south: { x: 0, y: 0, z: 1 },
  north: { x: 0, y: 0, z: -1 },
});

function assertLook(look) {
  if (!look || !(look.proudMax > 0)) throw new Error('presentation.buildings is missing');
  for (const key of PROUD_KEYS) {
    const value = look[key];
    if (!(value >= 0) || value > look.proudMax) {
      throw new Error(`buildings.${key} must sit between 0 and proudMax (${look.proudMax})`);
    }
  }
}

function sunDirectionOf(position) {
  const length = Math.hypot(position.x, position.y, position.z) || 1;
  return new THREE.Vector3(position.x / length, position.y / length, position.z / length);
}

/**
 * Adds irradiance on faces the sun misses. The uniforms live on this material,
 * so the terrain shader is left alone.
 */
function installBounce(material, bounceColor, ambient, shadeLift, sunDirection) {
  material.onBeforeCompile = (shader) => {
    if (!shader.fragmentShader.includes('#include <common>')
      || !shader.fragmentShader.includes('#include <lights_fragment_end>')) {
      throw new Error('building bounce: shader chunks missing');
    }
    shader.uniforms.buildingBounceColor = { value: bounceColor };
    shader.uniforms.buildingAmbient = { value: ambient };
    shader.uniforms.buildingShadeLift = { value: shadeLift };
    shader.uniforms.buildingSunDirection = { value: sunDirection };
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform vec3 buildingBounceColor;
uniform float buildingAmbient;
uniform float buildingShadeLift;
uniform vec3 buildingSunDirection;
`,
      )
      .replace(
        '#include <lights_fragment_end>',
        `#if defined( RE_IndirectDiffuse )
	vec3 buildingWorldNormal = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
	float buildingShade = 1.0 - saturate( dot( buildingWorldNormal, buildingSunDirection ) );
	irradiance += buildingBounceColor * ( buildingAmbient + buildingShade * buildingShadeLift );
#endif
#include <lights_fragment_end>`,
      );
  };
  material.customProgramCacheKey = () => 'long-feud-building-bounce';
}

function swatch(hex) {
  return new THREE.Color(hex);
}

function add(a, b) {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

function scale(v, s) {
  return { x: v.x * s, y: v.y * s, z: v.z * s };
}

class MeshBuilder {
  constructor(colored) {
    this.colored = colored;
    this.positions = [];
    this.normals = [];
    this.colors = [];
    this.indices = [];
  }

  quad(a, b, c, d, color = null, outward = null) {
    const ux = b.x - a.x;
    const uy = b.y - a.y;
    const uz = b.z - a.z;
    const vx = c.x - a.x;
    const vy = c.y - a.y;
    const vz = c.z - a.z;
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    let corners = [a, b, c, d];
    if (outward && nx * outward.x + ny * outward.y + nz * outward.z < 0) {
      corners = [a, d, c, b];
      nx = -nx;
      ny = -ny;
      nz = -nz;
    }
    const length = Math.hypot(nx, ny, nz) || 1;
    nx /= length;
    ny /= length;
    nz /= length;
    const base = this.positions.length / 3;
    for (const corner of corners) {
      this.positions.push(corner.x, corner.y, corner.z);
      this.normals.push(nx, ny, nz);
      if (this.colored) this.colors.push(color.r, color.g, color.b);
    }
    this.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  geometry() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    if (this.colored) geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.setIndex(this.indices);
    return geometry;
  }
}

function boxCorners(min, max) {
  return {
    nxnynz: { x: min.x, y: min.y, z: min.z },
    xxnynz: { x: max.x, y: min.y, z: min.z },
    nxxynz: { x: min.x, y: max.y, z: min.z },
    xxxynz: { x: max.x, y: max.y, z: min.z },
    nxnyxz: { x: min.x, y: min.y, z: max.z },
    xxnyxz: { x: max.x, y: min.y, z: max.z },
    nxxyxz: { x: min.x, y: max.y, z: max.z },
    xxxyxz: { x: max.x, y: max.y, z: max.z },
  };
}

/** Each face is flipped if its winding does not match the outward axis. */
function addBox(body, c, color) {
  body.quad(c.nxxyxz, c.xxxyxz, c.xxxynz, c.nxxynz, color.up, OUT.up);
  body.quad(c.xxnynz, c.xxnyxz, c.nxnyxz, c.nxnynz, color.down, OUT.down);
  body.quad(c.xxnyxz, c.xxnynz, c.xxxynz, c.xxxyxz, color.east, OUT.east);
  body.quad(c.nxnynz, c.nxnyxz, c.nxxyxz, c.nxxynz, color.west, OUT.west);
  body.quad(c.nxnyxz, c.xxnyxz, c.xxxyxz, c.nxxyxz, color.south, OUT.south);
  body.quad(c.xxnynz, c.nxnynz, c.nxxynz, c.xxxynz, color.north, OUT.north);
}

function paintFaces(piece, colors) {
  const paint = {
    up: colors.exterior,
    down: colors.exterior,
    east: colors.exterior,
    west: colors.exterior,
    south: colors.exterior,
    north: colors.exterior,
  };
  const mark = (face, color) => {
    const key = AXIS[face];
    if (key) paint[key] = color;
  };
  if (piece.role === 'floor') {
    paint.up = colors.floor;
    paint.down = colors.floor;
    paint.east = colors.floor;
    paint.west = colors.floor;
    paint.south = colors.floor;
    paint.north = colors.floor;
  } else if (ROOF_ROLES.has(piece.role)) {
    paint.down = colors.ceiling;
  } else if (piece.shade === 'sides') {
    paint.east = colors.wall;
    paint.west = colors.wall;
    paint.south = colors.wall;
    paint.north = colors.wall;
  } else {
    mark(piece.interiorFace, colors.wall);
    mark(piece.warmFace, colors.wall);
  }
  return paint;
}

function rampPoint(ramp, u, v, lift) {
  const frame = rampBasis(ramp.yaw || 0, ramp.rise, ramp.length);
  const along = Math.max(ramp.length, 1e-6);
  const y = ramp.y + (u / along) * ramp.rise;
  return add(
    { x: ramp.x, y, z: ramp.z },
    add(add(scale(frame.forward, u), scale(frame.right, v)), scale(frame.normal, lift)),
  );
}

function addRamp(body, ramp, exterior, soffit) {
  const length = ramp.length;
  const half = ramp.width * 0.5;
  const thick = ramp.thickness || 0.6;
  const top = (u, v) => rampPoint(ramp, u, v, 0);
  const low = (u, v) => {
    const point = top(u, v);
    point.y -= thick;
    return point;
  };
  const t00 = top(0, -half);
  const t01 = top(0, half);
  const t10 = top(length, -half);
  const t11 = top(length, half);
  const b00 = low(0, -half);
  const b01 = low(0, half);
  const b10 = low(length, -half);
  const b11 = low(length, half);
  const frame = rampBasis(ramp.yaw || 0, ramp.rise, ramp.length);
  body.quad(t00, t10, t11, t01, exterior, frame.normal);
  body.quad(b00, b01, b11, b10, soffit, scale(frame.normal, -1));
  body.quad(t01, t11, b11, b01, exterior, frame.right);
  body.quad(t10, t00, b00, b10, exterior, scale(frame.right, -1));
  body.quad(t00, t01, b01, b00, exterior, scale(frame.forward, -1));
  body.quad(t11, t10, b10, b11, exterior, frame.forward);
}

function addRampEdges(trim, ramp, color, look) {
  const length = ramp.length;
  const half = ramp.width * 0.5;
  const w = Math.min(look.rampWidth, length * 0.08, half * 0.3);
  if (w < 0.02) return;
  const frame = rampBasis(ramp.yaw || 0, ramp.rise, ramp.length);
  const quad = (u0, v0, u1, v1) => {
    const p = (u, v) => rampPoint(ramp, u, v, look.rampLift);
    trim.quad(p(u0, v0), p(u1, v0), p(u1, v1), p(u0, v1), color, frame.normal);
  };
  quad(0, -half, length, -half + w);
  quad(0, half - w, length, half);
  quad(0, -half + w, w, half - w);
  quad(length - w, -half + w, length, half - w);
}

/** A face as origin + u*(0..1) + v*(0..1). v is world-up so a band stays horizontal. */
function faceRect(min, max, face, proud) {
  const dx = max.x - min.x;
  const dy = max.y - min.y;
  const dz = max.z - min.z;
  if (face === '+x') {
    return { origin: { x: max.x + proud, y: min.y, z: min.z }, u: { x: 0, y: 0, z: dz }, v: { x: 0, y: dy, z: 0 }, outward: OUT.east, width: dz, height: dy };
  }
  if (face === '-x') {
    return { origin: { x: min.x - proud, y: min.y, z: max.z }, u: { x: 0, y: 0, z: -dz }, v: { x: 0, y: dy, z: 0 }, outward: OUT.west, width: dz, height: dy };
  }
  if (face === '+z') {
    return { origin: { x: min.x, y: min.y, z: max.z + proud }, u: { x: dx, y: 0, z: 0 }, v: { x: 0, y: dy, z: 0 }, outward: OUT.south, width: dx, height: dy };
  }
  return { origin: { x: max.x, y: min.y, z: min.z - proud }, u: { x: -dx, y: 0, z: 0 }, v: { x: 0, y: dy, z: 0 }, outward: OUT.north, width: dx, height: dy };
}

function onFace(rect, u, v) {
  return {
    x: rect.origin.x + rect.u.x * u + rect.v.x * v,
    y: rect.origin.y + rect.u.y * u + rect.v.y * v,
    z: rect.origin.z + rect.u.z * u + rect.v.z * v,
  };
}

function addStrip(builder, rect, u0, u1, v0, v1, color) {
  if (u1 - u0 < 1e-4 || v1 - v0 < 1e-4) return;
  builder.quad(
    onFace(rect, u0, v0), onFace(rect, u1, v0), onFace(rect, u1, v1), onFace(rect, u0, v1),
    color, rect.outward,
  );
}

function addYBand(builder, min, max, y0, y1, proud, color) {
  if (!(y1 > y0) || max.y - min.y < 0.05) return;
  for (const face of ['+x', '-x', '+z', '-z']) {
    const rect = faceRect(min, max, face, proud);
    if (rect.width < 0.05 || rect.height < 0.05) continue;
    const v0 = (y0 - min.y) / rect.height;
    const v1 = (y1 - min.y) / rect.height;
    if (v1 <= 0 || v0 >= 1) continue;
    addStrip(builder, rect, 0, 1, Math.max(0, v0), Math.min(1, v1), color);
  }
}

function addFrame(builder, min, max, face, proud, width, color) {
  const rect = faceRect(min, max, face, proud);
  if (rect.width < width * 2 || rect.height < width * 2) return;
  const ut = width / rect.width;
  const vt = width / rect.height;
  addStrip(builder, rect, 0, 1, 0, vt, color);
  addStrip(builder, rect, 0, 1, 1 - vt, 1, color);
  addStrip(builder, rect, 0, ut, vt, 1 - vt, color);
  addStrip(builder, rect, 1 - ut, 1, vt, 1 - vt, color);
}

function openingEnd(interiorFace, warmFace) {
  const row = OPENING_END[interiorFace];
  if (!row || row[warmFace] === undefined) return null;
  return row[warmFace];
}

function addArchitrave(builder, min, max, face, end, proud, width, color) {
  const rect = faceRect(min, max, face, proud);
  if (rect.width < width * 1.5 || rect.height < 0.4) return;
  const ut = Math.min(0.45, width / rect.width);
  const u0 = end === 1 ? 1 - ut : 0;
  const u1 = end === 1 ? 1 : ut;
  addStrip(builder, rect, u0, u1, 0, 1, color);
}

function faceSpan(min, max, face) {
  return face === '+x' || face === '-x' ? max.z - min.z : max.x - min.x;
}

/** Occupation strips sit on interior faces. A door jamb keeps the team frame instead. */
function warmFaces(piece) {
  if (piece.accent === 'frame' && piece.shade === 'sides') {
    return ['+x', '-x', '+z', '-z']
      .filter((face) => face !== piece.warmFace)
      .sort((a, b) => faceSpan(piece.min, piece.max, b) - faceSpan(piece.min, piece.max, a))
      .slice(0, 2);
  }
  if (piece.accent === 'frame') return piece.interiorFace ? [piece.interiorFace] : [];
  return piece.warmFace ? [piece.warmFace] : [];
}

function addWarmBand(warm, min, max, face, look) {
  const rect = faceRect(min, max, face, look.warmProud);
  if (rect.width < 0.4 || rect.height < 1) return;
  const inset = Math.min(look.warmInset, rect.width * 0.15);
  const top = rect.height - look.warmDrop;
  const bottom = top - look.warmHeight;
  if (bottom < 0 || top > rect.height) return;
  const u0 = inset / rect.width;
  const u1 = 1 - u0;
  if (u1 <= u0) return;
  addStrip(warm, rect, u0, u1, bottom / rect.height, top / rect.height, null);
}

function visualBase(piece) {
  if (piece.role !== 'post') return piece.min.y;
  const ground = heightAt((piece.min.x + piece.max.x) * 0.5, (piece.min.z + piece.max.z) * 0.5);
  if (ground >= piece.max.y) return piece.min.y;
  return Math.max(piece.min.y, ground);
}

function addTopCap(trim, min, max, color, lift) {
  const y = max.y + lift;
  trim.quad(
    { x: min.x, y, z: max.z },
    { x: max.x, y, z: max.z },
    { x: max.x, y, z: min.z },
    { x: min.x, y, z: min.z },
    color,
    OUT.up,
  );
}

function addTopBorder(trim, min, max, color, look) {
  const spanX = max.x - min.x;
  const spanZ = max.z - min.z;
  const w = Math.min(look.copingWidth, spanX * 0.22, spanZ * 0.22);
  if (w < 0.04 || spanX - w * 2 < 0.04 || spanZ - w * 2 < 0.04) return;
  const y = max.y + look.copingLift;
  const strip = (ax, az, bx, bz) => {
    trim.quad(
      { x: ax, y, z: az },
      { x: bx, y, z: az },
      { x: bx, y, z: bz },
      { x: ax, y, z: bz },
      color,
      OUT.up,
    );
  };
  const x0 = min.x;
  const x1 = max.x;
  const z0 = min.z;
  const z1 = max.z;
  strip(x0, z0, x1, z0 + w);
  strip(x0, z1 - w, x1, z1);
  strip(x0, z0 + w, x0 + w, z1 - w);
  strip(x1 - w, z0 + w, x1, z1 - w);
}

function addCeiling(trim, min, max, color, look) {
  const spanX = max.x - min.x;
  const spanZ = max.z - min.z;
  if (spanX < 0.8 || spanZ < 0.8) return;
  const inset = Math.min(look.beamInset, spanX * 0.12, spanZ * 0.12);
  const w = Math.min(look.beamWidth, (spanX - inset * 2) * 0.2, (spanZ - inset * 2) * 0.2);
  if (w < 0.04) return;
  const y = min.y - look.beamDrop;
  const quad = (ax, az, bx, bz) => {
    if (bx - ax < 0.02 || bz - az < 0.02) return;
    trim.quad(
      { x: ax, y, z: az },
      { x: bx, y, z: az },
      { x: bx, y, z: bz },
      { x: ax, y, z: bz },
      color,
      OUT.down,
    );
  };
  const ix0 = min.x + inset;
  const ix1 = max.x - inset;
  const iz0 = min.z + inset;
  const iz1 = max.z - inset;
  quad(ix0, iz0, ix1, iz0 + w);
  quad(ix0, iz1 - w, ix1, iz1);
  quad(ix0, iz0 + w, ix0 + w, iz1 - w);
  quad(ix1 - w, iz0 + w, ix1, iz1 - w);
  const innerX0 = ix0 + w;
  const innerX1 = ix1 - w;
  const innerZ0 = iz0 + w;
  const innerZ1 = iz1 - w;
  if (innerX1 <= innerX0 || innerZ1 <= innerZ0) return;
  for (let z = innerZ0 + look.beamSpacing; z < innerZ1 - w * 0.5; z += look.beamSpacing) {
    quad(innerX0, z - w * 0.5, innerX1, z + w * 0.5);
  }
  for (let x = innerX0 + look.beamSpacing; x < innerX1 - w * 0.5; x += look.beamSpacing) {
    quad(x - w * 0.5, innerZ0, x + w * 0.5, innerZ1);
  }
}

function addFloorFinish(body, min, max, color, lift) {
  const y = max.y + lift;
  body.quad(
    { x: min.x, y, z: max.z },
    { x: max.x, y, z: max.z },
    { x: max.x, y, z: min.z },
    { x: min.x, y, z: min.z },
    color,
    OUT.up,
  );
}

function teamSwatch(piece, colors) {
  if (piece.base === 'home') return colors.home;
  if (piece.base === 'enemy') return colors.enemy;
  return colors.graphite;
}

function dressBox(piece, trim, warm, colors, look) {
  const { min, max } = piece;
  const graphite = colors.graphite;
  if (WALL_ROLES.has(piece.role)) {
    const base = visualBase(piece);
    addYBand(trim, min, max, base, base + look.plinthHeight, look.plinthProud, graphite);
    if (piece.role !== 'mast') {
      const head = base + look.doorHead;
      addYBand(trim, min, max, head - look.headHeight * 0.5, head + look.headHeight * 0.5, look.headProud, graphite);
    }
  }
  if (piece.accent === 'frame' && piece.warmFace) {
    const team = teamSwatch(piece, colors);
    addFrame(trim, min, max, piece.warmFace, look.frameProud, look.frameWidth, team);
    const end = piece.interiorFace ? openingEnd(piece.interiorFace, piece.warmFace) : null;
    if (end !== null) addArchitrave(trim, min, max, piece.interiorFace, end, look.frameProud, look.frameWidth, team);
  }
  if (piece.role === 'parapet' || piece.role === 'mast') {
    addTopCap(trim, min, max, graphite, look.copingLift);
    addYBand(trim, min, max, max.y - look.copingHeight, max.y, look.copingProud, graphite);
  }
  if (ROOF_ROLES.has(piece.role)) {
    addTopBorder(trim, min, max, graphite, look);
    addYBand(trim, min, max, max.y - look.copingHeight, max.y, look.copingProud, graphite);
    addCeiling(trim, min, max, graphite, look);
  }
  for (const face of warmFaces(piece)) addWarmBand(warm, min, max, face, look);
}

/** Full HP when the station list has not arrived yet. Otherwise the live state. */
function stationTint(station, teamId, look) {
  if (!station) return teamId === 'enemy' ? look.stationEnemy : look.stationHome;
  if (!station.operational || station.hp <= 0) return look.stationDown;
  const team = station.teamId || teamId;
  if (station.hp < station.maxHp) {
    return team === 'home' ? look.stationDamagedHome : look.stationDamagedEnemy;
  }
  return team === 'enemy' ? look.stationEnemy : look.stationHome;
}

function addShadow(shadow, piece, look) {
  const cx = (piece.min.x + piece.max.x) * 0.5;
  const cz = (piece.min.z + piece.max.z) * 0.5;
  const ground = heightAt(cx, cz);
  if (piece.min.y > ground + look.shadowSkip) return;
  const pad = look.shadowPad;
  const y = ground + look.shadowLift;
  shadow.quad(
    { x: piece.min.x - pad, y, z: piece.min.z - pad },
    { x: piece.max.x + pad, y, z: piece.min.z - pad },
    { x: piece.max.x + pad, y, z: piece.max.z + pad },
    { x: piece.min.x - pad, y, z: piece.max.z + pad },
    null,
    OUT.up,
  );
}

function triangleCount(mesh) {
  const index = mesh.geometry.index;
  return index ? index.count / 3 : mesh.geometry.attributes.position.count / 3;
}

/**
 * @param {THREE.Scene} scene
 * @param {Array} pieces the same records resolvePlayerSolids uses
 */
export function createBuildingView(scene, pieces) {
  const look = presentation.buildings;
  assertLook(look);
  const list = pieces || [];
  const body = new MeshBuilder(true);
  const trim = new MeshBuilder(true);
  const warm = new MeshBuilder(false);
  const shadow = new MeshBuilder(false);
  const colors = {
    exterior: swatch(look.exterior),
    wall: swatch(look.wall),
    floor: swatch(look.floor),
    ceiling: swatch(look.ceiling),
    soffit: swatch(look.soffit),
    graphite: swatch(look.graphite),
    home: swatch(look.home),
    enemy: swatch(look.enemy),
  };
  const terminals = [];

  for (const piece of list) {
    if (piece.role === 'terminal' && piece.min && piece.max) {
      const sx = piece.max.x - piece.min.x;
      const sy = piece.max.y - piece.min.y;
      const sz = piece.max.z - piece.min.z;
      const material = new THREE.MeshStandardMaterial({
        color: stationTint(null, piece.stationId, look),
        roughness: look.terminalRoughness,
        metalness: look.terminalMetalness,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), material);
      mesh.position.set(
        (piece.min.x + piece.max.x) * 0.5,
        (piece.min.y + piece.max.y) * 0.5,
        (piece.min.z + piece.max.z) * 0.5,
      );
      mesh.name = `Buildings / terminal ${piece.stationId}`;
      mesh.userData.stationId = piece.stationId;
      scene.add(mesh);
      terminals.push(mesh);
      addShadow(shadow, piece, look);
      continue;
    }
    if (piece.kind === 'ramp') {
      addRamp(body, piece, colors.exterior, colors.soffit);
      addRampEdges(trim, piece, colors.graphite, look);
    } else if (piece.min && piece.max) {
      addBox(body, boxCorners(piece.min, piece.max), paintFaces(piece, colors));
      if (piece.role === 'floor') addFloorFinish(body, piece.min, piece.max, colors.floor, look.floorFinish);
      dressBox(piece, trim, warm, colors, look);
    }
    if (piece.min && piece.max) addShadow(shadow, piece, look);
  }

  const bounceColor = swatch(look.bounce);
  const sunDirection = sunDirectionOf(presentation.sun.position);
  const ceramic = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: look.ceramicRoughness,
    metalness: look.ceramicMetalness,
    side: THREE.DoubleSide,
  });
  const graphite = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: look.trimRoughness,
    metalness: look.trimMetalness,
    side: THREE.DoubleSide,
  });
  const occupation = new THREE.MeshStandardMaterial({
    color: look.warm,
    emissive: look.warm,
    emissiveIntensity: look.warmEmissive,
    roughness: look.warmRoughness,
    metalness: look.warmMetalness,
    side: THREE.DoubleSide,
  });
  const shade = new THREE.MeshBasicMaterial({
    color: look.shadow,
    transparent: true,
    opacity: look.shadowOpacity,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: look.shadowOffsetFactor,
    polygonOffsetUnits: look.shadowOffsetUnits,
    side: THREE.DoubleSide,
  });
  installBounce(ceramic, bounceColor, look.ambient, look.shadeLift, sunDirection);
  installBounce(graphite, bounceColor, look.ambient, look.shadeLift, sunDirection);
  for (const mesh of terminals) {
    installBounce(mesh.material, bounceColor, look.ambient, look.shadeLift, sunDirection);
  }
  const probe = { uniforms: {}, vertexShader: '', fragmentShader: THREE.ShaderChunk.meshphysical_frag };
  ceramic.onBeforeCompile(probe);
  if (!probe.fragmentShader.includes('buildingShade') || !probe.uniforms.buildingBounceColor) {
    throw new Error('building bounce did not install');
  }

  const meshes = [];
  const addMesh = (builder, material, name) => {
    if (builder.indices.length === 0) return;
    const mesh = new THREE.Mesh(builder.geometry(), material);
    mesh.name = name;
    scene.add(mesh);
    meshes.push(mesh);
  };
  addMesh(body, ceramic, 'Buildings / ceramic');
  addMesh(trim, graphite, 'Buildings / trim');
  addMesh(warm, occupation, 'Buildings / warm');
  addMesh(shadow, shade, 'Buildings / contact shadow');
  meshes.push(...terminals);

  const triangles = meshes.reduce((sum, mesh) => sum + triangleCount(mesh), 0);
  const stats = Object.freeze({ pieces: list.length, drawCalls: meshes.length, triangles });

  return {
    stats() { return { pieces: stats.pieces, drawCalls: stats.drawCalls, triangles: stats.triangles }; },
    update(stations) {
      for (const mesh of terminals) {
        const station = (stations || []).find((item) => item.id === mesh.userData.stationId) || null;
        mesh.material.color.set(stationTint(station, mesh.userData.stationId, look));
      }
    },
    dispose() {
      for (const mesh of meshes) {
        scene.remove(mesh);
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
      meshes.length = 0;
      terminals.length = 0;
    },
  };
}
