/**
 * Mission-boundary honeycomb.
 * One strip mesh lies in the vertical plane of the square boundary, with its
 * foot on the terrain. A shader draws thin hex outlines; the cells stay open
 * so the ground and sky beyond remain visible. Nothing here is solid.
 *
 * hexEdgeDistance is the reference for the shader. The fragment shader is a
 * direct port of that function and of gridStrength.
 */
import * as THREE from './vendor/three.module.js';
import { mission, presentation, distanceToMissionBoundary } from './levels/relay-valley.js';

const SQRT3 = Math.sqrt(3);
const HEX_K = [-SQRT3 / 2, 0.5, 1 / SQRT3];

const NUMBER_FIELDS = [
  'cellAcrossMetres',
  'outlineMetres',
  'outlineOpacity',
  'interiorOpacity',
  'fadeFarMetres',
  'fadeNearMetres',
  'lateralBrightness',
  'heightMetres',
  'heightFadeStart',
  'footClearanceMetres',
  'endPadMetres',
  'sampleMetres',
];

export function smoothstep(edge0, edge1, value) {
  const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function roundHalf(value) {
  return Math.floor(value + 0.5);
}

export function resolveBoundaryGrid(source) {
  if (source == null || typeof source.color !== 'string' || source.color.length < 4) {
    throw new Error('boundary grid needs a color');
  }
  const resolved = { color: source.color };
  for (const key of NUMBER_FIELDS) {
    const value = source[key];
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw new Error(`boundary grid needs a finite ${key}`);
    }
    resolved[key] = value;
  }
  if (!(resolved.cellAcrossMetres > 0)) throw new Error('boundary grid cell must be wider than 0');
  if (!(resolved.outlineMetres > 0) || !(resolved.outlineMetres < resolved.cellAcrossMetres * 0.5)) {
    throw new Error('boundary grid outline must stay a thin fraction of the cell');
  }
  if (!(resolved.interiorOpacity >= 0) || !(resolved.interiorOpacity <= 0.05)) {
    throw new Error('boundary grid interiors must stay almost clear');
  }
  if (!(resolved.outlineOpacity > resolved.interiorOpacity) || resolved.outlineOpacity > 1) {
    throw new Error('boundary grid outlines must be stronger than the interiors and at most opaque');
  }
  if (!(resolved.fadeNearMetres >= 0) || !(resolved.fadeNearMetres < resolved.fadeFarMetres)) {
    throw new Error('boundary grid fade must approach from the far distance');
  }
  if (resolved.lateralBrightness < 0 || resolved.lateralBrightness > 1) {
    throw new Error('boundary grid lateral brightness must be between 0 and 1');
  }
  if (!(resolved.heightMetres >= 80)) throw new Error('boundary grid must stay too tall to look over');
  if (!(resolved.heightFadeStart > 0) || !(resolved.heightFadeStart < 1)) {
    throw new Error('boundary grid height fade must begin inside the curtain');
  }
  if (resolved.footClearanceMetres < 0) throw new Error('boundary grid foot clearance cannot be negative');
  if (!(resolved.sampleMetres > 0) || resolved.endPadMetres < 0) {
    throw new Error('boundary grid sampling must be positive');
  }
  return Object.freeze(resolved);
}

/** Flat-to-flat width is the cell size. Pointy-top vertex radius follows from that. */
export function hexVertexRadius(cellAcross) {
  return cellAcross / SQRT3;
}

function axialRound(q, r) {
  const s = -q - r;
  let rq = roundHalf(q);
  let rr = roundHalf(r);
  const rs = roundHalf(s);
  const dq = Math.abs(rq - q);
  const dr = Math.abs(rr - r);
  const ds = Math.abs(rs - s);
  if (dq > dr && dq > ds) rq = -rr - rs;
  else if (dr > ds) rr = -rq - rs;
  return [rq, rr];
}

function hexCenter(x, y, radius) {
  const q = ((SQRT3 / 3) * x - (1 / 3) * y) / radius;
  const r = ((2 / 3) * y) / radius;
  const [rq, rr] = axialRound(q, r);
  return [
    radius * (SQRT3 * rq + (SQRT3 / 2) * rr),
    radius * 1.5 * rr,
  ];
}

function sdFlatTop(x, y, inradius) {
  const [kx, ky, kz] = HEX_K;
  let px = Math.abs(x);
  let py = Math.abs(y);
  const dot = kx * px + ky * py;
  if (dot < 0) {
    px -= 2 * dot * kx;
    py -= 2 * dot * ky;
  }
  px -= Math.min(kz * inradius, Math.max(-kz * inradius, px));
  py -= inradius;
  return Math.hypot(px, py) * Math.sign(py);
}

/**
 * Metres from the nearest hex edge. Zero on an edge, positive inside a cell,
 * about cellAcross/2 at a centre. Pointy-top, so the vertical sides break
 * into a honeycomb rather than a run of stripes.
 */
export function hexEdgeDistance(along, y, cellAcross) {
  const radius = hexVertexRadius(cellAcross);
  const [cx, cy] = hexCenter(along, y, radius);
  const sd = sdFlatTop(y - cy, along - cx, cellAcross * 0.5);
  return -sd;
}

/** 0 at and beyond fadeFar, 1 at fadeNear. Facing is the travel alignment, -1..1. */
export function gridStrength(distance, facing, height01, params) {
  const distFade = 1 - smoothstep(params.fadeNearMetres, params.fadeFarMetres, distance);
  const aligned = Math.max(0, Math.min(1, facing));
  const heading = params.lateralBrightness + (1 - params.lateralBrightness) * aligned;
  const heightFade = 1 - smoothstep(params.heightFadeStart, 1, Math.max(0, Math.min(1, height01)));
  return distFade * heading * heightFade;
}

export function gridIsVisible(distanceAbs, params) {
  return distanceAbs < params.fadeFarMetres;
}

/** Camera yaw 0 looks down -Z, matching main.js rotation order YXZ. */
export function travelForward(yaw) {
  return Object.freeze([-Math.sin(yaw), -Math.cos(yaw)]);
}

const EDGES = Object.freeze([
  Object.freeze({ id: 'east', fixedAxis: 'x', sign: 1 }),
  Object.freeze({ id: 'west', fixedAxis: 'x', sign: -1 }),
  Object.freeze({ id: 'north', fixedAxis: 'z', sign: 1 }),
  Object.freeze({ id: 'south', fixedAxis: 'z', sign: -1 }),
]);

function edgeWindow(edge, playerX, playerZ, half, reach) {
  const fixed = edge.sign * half;
  const playerFixed = edge.fixedAxis === 'x' ? playerX : playerZ;
  const playerAlong = edge.fixedAxis === 'x' ? playerZ : playerX;
  const perp = Math.abs(playerFixed - fixed);
  if (perp > reach) return null;
  const alongReach = Math.sqrt(Math.max(0, reach * reach - perp * perp));
  const a0 = Math.max(-half, playerAlong - alongReach);
  const a1 = Math.min(half, playerAlong + alongReach);
  if (a1 - a0 < 1e-4) return null;
  return { fixed, a0, a1 };
}

/** Which boundary spans need a strip. No height samples, safe to call every frame. */
export function planBoundarySegments(playerX, playerZ, params, halfExtent) {
  const reach = params.fadeFarMetres + params.endPadMetres;
  const step = params.sampleMetres;
  const minIndex = Math.round(-halfExtent / step);
  const maxIndex = Math.round(halfExtent / step);
  const segments = [];
  for (const edge of EDGES) {
    const window = edgeWindow(edge, playerX, playerZ, halfExtent, reach);
    if (!window) continue;
    let i0 = Math.max(minIndex, Math.floor(window.a0 / step));
    let i1 = Math.min(maxIndex, Math.ceil(window.a1 / step));
    if (i1 < i0) continue;
    if (i1 === i0) {
      if (i1 < maxIndex) i1 += 1;
      else if (i0 > minIndex) i0 -= 1;
      else continue;
    }
    segments.push({
      id: edge.id,
      fixed: window.fixed,
      fixedAxis: edge.fixedAxis,
      i0,
      i1,
      columns: i1 - i0 + 1,
    });
  }
  return segments;
}

/**
 * Local strip in the boundary plane. Both windings are emitted so one draw
 * with front-face culling is visible from either side. Double-siding one
 * triangle would blend the coplanar back face on top and thicken the lines.
 */
export function buildBoundaryStrip(playerX, playerZ, params, halfExtent, heightAt) {
  const segments = planBoundarySegments(playerX, playerZ, params, halfExtent);
  const step = params.sampleMetres;
  const positions = [];
  const along = [];
  const foot = [];
  const indices = [];

  for (const segment of segments) {
    const base = positions.length / 3;
    for (let i = segment.i0; i <= segment.i1; i++) {
      const alongValue = i * step;
      const x = segment.fixedAxis === 'x' ? segment.fixed : alongValue;
      const z = segment.fixedAxis === 'z' ? segment.fixed : alongValue;
      const ground = heightAt(x, z);
      const bottom = ground + params.footClearanceMetres;
      const top = bottom + params.heightMetres;
      positions.push(x, bottom, z, x, top, z);
      along.push(alongValue, alongValue);
      foot.push(ground, ground);
    }
    for (let column = 0; column < segment.columns - 1; column++) {
      const b = base + column * 2;
      indices.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
      indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }

  return {
    positions: Float32Array.from(positions),
    along: Float32Array.from(along),
    foot: Float32Array.from(foot),
    indices: Uint32Array.from(indices),
    triangles: indices.length / 3,
    segments,
  };
}

export function boundaryStripSignature(segments) {
  return segments.map((segment) => `${segment.id}:${segment.i0}:${segment.i1}`).join('|');
}

const VERTEX_SHADER = `
attribute float aAlong;
attribute float aFoot;
varying float vAlong;
varying float vFoot;
varying vec3 vWorld;
#include <common>
#include <logdepthbuf_pars_vertex>
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vAlong = aAlong;
  vFoot = aFoot;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  #include <logdepthbuf_vertex>
}
`;

const FRAGMENT_SHADER = `
uniform vec3 uColor;
uniform vec2 uPlayer;
uniform vec2 uForward;
uniform float uCellAcross;
uniform float uOutline;
uniform float uOutlineOpacity;
uniform float uInteriorOpacity;
uniform float uFadeNear;
uniform float uFadeFar;
uniform float uLateral;
uniform float uHeight;
uniform float uHeightFadeStart;
uniform float uFootClearance;
varying float vAlong;
varying float vFoot;
varying vec3 vWorld;
#include <common>
#include <logdepthbuf_pars_fragment>

const float SQRT3 = 1.7320508075688772;
const vec3 HEX_K = vec3(-0.8660254037844386, 0.5, 0.5773502691896258);

float roundHalf(float value) {
  return floor(value + 0.5);
}

vec2 axialRound(float q, float r) {
  float s = -q - r;
  float rq = roundHalf(q);
  float rr = roundHalf(r);
  float rs = roundHalf(s);
  float dq = abs(rq - q);
  float dr = abs(rr - r);
  float ds = abs(rs - s);
  if (dq > dr && dq > ds) rq = -rr - rs;
  else if (dr > ds) rr = -rq - rs;
  return vec2(rq, rr);
}

float sdFlatTop(vec2 p, float inradius) {
  p = abs(p);
  float fold = dot(HEX_K.xy, p);
  if (fold < 0.0) p -= 2.0 * fold * HEX_K.xy;
  p.x -= clamp(p.x, -HEX_K.z * inradius, HEX_K.z * inradius);
  p.y -= inradius;
  return length(p) * sign(p.y);
}

float hexEdgeDistance(vec2 p, float across) {
  float radius = across / SQRT3;
  float q = ((SQRT3 / 3.0) * p.x - (1.0 / 3.0) * p.y) / radius;
  float r = ((2.0 / 3.0) * p.y) / radius;
  vec2 hex = axialRound(q, r);
  vec2 center = vec2(
    radius * (SQRT3 * hex.x + (SQRT3 * 0.5) * hex.y),
    radius * (1.5 * hex.y)
  );
  vec2 local = p - center;
  return -sdFlatTop(vec2(local.y, local.x), across * 0.5);
}

void main() {
  #include <logdepthbuf_fragment>
  float edge = hexEdgeDistance(vec2(vAlong, vWorld.y), uCellAcross);
  float halfWidth = uOutline * 0.5;
  float aa = max(fwidth(edge), 1e-4);
  float line = 1.0 - smoothstep(halfWidth - aa, halfWidth + aa, edge);
  float height01 = clamp((vWorld.y - vFoot - uFootClearance) / uHeight, 0.0, 1.0);
  float heightFade = 1.0 - smoothstep(uHeightFadeStart, 1.0, height01);
  vec2 toFragment = vWorld.xz - uPlayer;
  float distanceToPlayer = length(toFragment);
  float distFade = 1.0 - smoothstep(uFadeNear, uFadeFar, distanceToPlayer);
  float facing = clamp(dot(toFragment / max(distanceToPlayer, 1e-3), uForward), 0.0, 1.0);
  float heading = mix(uLateral, 1.0, facing);
  float strength = distFade * heading * heightFade;
  float alpha = (line * uOutlineOpacity + (1.0 - line) * uInteriorOpacity) * strength;
  if (alpha < (1.0 / 255.0)) discard;
  gl_FragColor = vec4(uColor, alpha);
  #include <colorspace_fragment>
}
`;

export const BOUNDARY_GRID_SHADER = Object.freeze({
  vertex: VERTEX_SHADER,
  fragment: FRAGMENT_SHADER,
});

function installStrip(mesh, built) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(built.positions, 3));
  geometry.setAttribute('aAlong', new THREE.Float32BufferAttribute(built.along, 1));
  geometry.setAttribute('aFoot', new THREE.Float32BufferAttribute(built.foot, 1));
  geometry.setIndex(new THREE.BufferAttribute(built.indices, 1));
  geometry.computeBoundingSphere();
  const previous = mesh.geometry;
  mesh.geometry = geometry;
  previous.dispose();
}

export function createBoundaryGrid(scene, heightAt) {
  const params = resolveBoundaryGrid(presentation.boundaryGrid);
  const half = mission.halfExtent;
  const uniforms = {
    uColor: { value: new THREE.Color(params.color) },
    uPlayer: { value: new THREE.Vector2() },
    uForward: { value: new THREE.Vector2(0, -1) },
    uCellAcross: { value: params.cellAcrossMetres },
    uOutline: { value: params.outlineMetres },
    uOutlineOpacity: { value: params.outlineOpacity },
    uInteriorOpacity: { value: params.interiorOpacity },
    uFadeNear: { value: params.fadeNearMetres },
    uFadeFar: { value: params.fadeFarMetres },
    uLateral: { value: params.lateralBrightness },
    uHeight: { value: params.heightMetres },
    uHeightFadeStart: { value: params.heightFadeStart },
    uFootClearance: { value: params.footClearanceMetres },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.FrontSide,
    toneMapped: false,
    fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
  mesh.name = 'Mission boundary grid / non-solid';
  mesh.userData.role = 'boundary-grid';
  mesh.userData.solid = false;
  mesh.frustumCulled = true;
  mesh.visible = false;
  scene.add(mesh);

  let signature = '';
  let segmentIds = [];
  let builtTriangles = 0;
  let distanceMetres = Infinity;

  function update(x, z, yaw = 0) {
    distanceMetres = Math.abs(distanceToMissionBoundary(x, z));
    const forward = travelForward(yaw);
    uniforms.uPlayer.value.set(x, z);
    uniforms.uForward.value.set(forward[0], forward[1]);
    if (!gridIsVisible(distanceMetres, params)) {
      mesh.visible = false;
      return;
    }
    const planned = planBoundarySegments(x, z, params, half);
    const nextSignature = boundaryStripSignature(planned);
    if (nextSignature !== signature) {
      const built = buildBoundaryStrip(x, z, params, half, heightAt);
      installStrip(mesh, built);
      signature = nextSignature;
      segmentIds = planned.map((segment) => segment.id);
      builtTriangles = built.triangles;
    }
    mesh.visible = builtTriangles > 0;
  }

  function stats() {
    const visible = mesh.visible && builtTriangles > 0;
    const approach = gridStrength(distanceMetres, 1, 0, params);
    return {
      visible,
      drawCalls: visible ? 1 : 0,
      triangles: visible ? builtTriangles : 0,
      segments: visible ? [...segmentIds] : [],
      distanceMetres,
      approach,
      outlineAlphaAtPlayer: approach * params.outlineOpacity,
      interiorAlphaAtPlayer: approach * params.interiorOpacity,
      parameters: { ...params },
    };
  }

  return { update, stats };
}
