/**
 * Backdrop band for a level recipe. No collision and no simulation imports.
 *
 * The sky is a shader dome parented to the camera. Owner decision, 4 December
 * 2026: match the Relay Valley paintings. Pale lavender haze on the horizon
 * (the fog colour), apricot under the sun and rose away from it, a darker
 * dusty-lavender zenith, streaked peach cloud, a low sun glow, and two to four
 * far blue-violet ranges drawn in the dome so every direction has a skyline.
 * It is not a placed mesh, so the "nothing inside the terrain square" rule
 * does not apply to it.
 *
 * Ridge layers are one mesh. The near layer's inner ring sits on the terrain
 * perimeter at heightAt, with a flat tangent, so the square's rising edge
 * continues outward without a gap or a kink. Later layers are bluer and
 * hazier, and a layer with `jag` breaks its crest into peaks.
 *
 * The Quiet Works (east) and the west bastion are merged into three meshes:
 * ceramic shell, graphite/copper structure, and occupation lights. Paintings
 * are not used as textures. Every look number lives in the level recipe.
 */
import * as THREE from './vendor/three.module.js';
import { presentation } from './levels/relay-valley.js';
import { createGroundMaterial } from './ground-material.js';

export const BACKDROP_BUDGET = 60000;

const SKY_VERTEX = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <logdepthbuf_vertex>
}
`;

const SKY_FRAGMENT = /* glsl */ `
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uGlow;
uniform vec3 uAntiGlow;
uniform vec3 uNadir;
uniform vec3 uCloud;
uniform vec3 uCloudShade;
uniform vec3 uSunColor;
uniform vec3 uSunDirection;
uniform float uBandRise;
uniform float uBandFocus;
uniform float uCloudFrequency;
uniform float uCloudCoverage;
uniform float uCloudSoftness;
uniform float uCloudStrength;
uniform float uSunPower;
uniform float uSunStrength;
uniform float uHaloPower;
uniform float uHaloStrength;
uniform float uZenithReach;
uniform float uNadirReach;
uniform float uCloudFloor;
uniform float uCloudFloorFade;
uniform float uCloudCrown;
uniform float uCloudCrownFade;
uniform sampler2D uCloudMap;
uniform sampler2D uMountainMap;
uniform vec3 uMountainColor[MOUNTAIN_LAYERS];
uniform vec2 uMountainEdge[MOUNTAIN_LAYERS];
uniform float uMountainHaze[MOUNTAIN_LAYERS];
uniform vec3 uMountainLight;
uniform float uMountainLightStrength;
uniform float uMountainTop;
varying vec3 vDir;
#include <logdepthbuf_pars_fragment>

void main() {
  #include <logdepthbuf_fragment>
  vec3 dir = normalize(vDir);
  float height = dir.y;
  vec3 sunDir = normalize(uSunDirection);
  vec2 flatDir = normalize(dir.xz + vec2(1.0e-5, 0.0));
  vec2 sunFlat = normalize(sunDir.xz + vec2(1.0e-5, 0.0));
  float toward = clamp(dot(flatDir, sunFlat) * 0.5 + 0.5, 0.0, 1.0);
  float azimuth = atan(dir.z, dir.x);
  // Both maps are baked on the horizon circle, so u wraps with no seam.
  float u = azimuth * 0.15915494 + 0.5;

  // Horizon haze, then an apricot band under the sun and rose away from it,
  // then the darker dusty-lavender zenith.
  vec3 band = mix(uAntiGlow, uGlow, pow(toward, uBandFocus));
  vec3 color = mix(uHorizon, band, smoothstep(0.0, uBandRise, height));
  color = mix(color, uZenith, smoothstep(uBandRise, uZenithReach, height));
  color = mix(color, uNadir, smoothstep(0.0, -uNadirReach, height));

  // Streaked cloud lying along the horizon (baked density, uCloudFrequency
  // sets the bake), lit peach under the sun and lavender away from it.
  if (height > uCloudFloor) {
    float density = texture2D(uCloudMap, vec2(u, height)).r;
    float cloud = smoothstep(uCloudCoverage, uCloudCoverage + uCloudSoftness, density);
    cloud *= smoothstep(uCloudFloor, uCloudFloor + uCloudFloorFade, height);
    cloud *= 1.0 - smoothstep(uCloudCrown - uCloudCrownFade, uCloudCrown, height);
    float underside = smoothstep(uCloudCoverage + uCloudSoftness * 0.3, uCloudCoverage + uCloudSoftness * 1.6, density);
    vec3 cloudColor = mix(uCloudShade, uCloud, clamp(pow(toward, 1.3) * 0.9 + (1.0 - underside) * 0.25, 0.0, 1.0));
    color = mix(color, cloudColor, cloud * uCloudStrength);
  }

  float sunDot = max(dot(dir, sunDir), 0.0);
  color += uSunColor * pow(sunDot, uSunPower) * uSunStrength;
  color += uSunColor * pow(sunDot, uHaloPower) * uHaloStrength;

  // Far ranges, far first, from a baked skyline. Each foot dissolves into the
  // horizon haze; faces that fall toward the sun's side catch a warm rim.
  if (height < uMountainTop) {
    vec4 crest = texture2D(uMountainMap, vec2(u, 0.5));
    vec4 crestNext = texture2D(uMountainMap, vec2(u + 0.001, 0.5));
    float pixel = max(fwidth(height), 1.0e-4);
    float side = sin(atan(sunFlat.y, sunFlat.x) - azimuth);
    for (int i = 0; i < MOUNTAIN_LAYERS; i++) {
      vec2 edge = uMountainEdge[i];
      float ridge = mix(edge.x, edge.y, crest[i]);
      float cover = 1.0 - smoothstep(ridge - pixel, ridge + pixel, height);
      if (cover <= 0.0) continue;
      float up = clamp(height / max(ridge, 1.0e-3), 0.0, 1.0);
      vec3 rock = mix(uHorizon, uMountainColor[i], mix(1.0 - uMountainHaze[i], 1.0, up * up));
      float slope = (crestNext[i] - crest[i]) * (edge.y - edge.x) / 0.00628;
      float lit = smoothstep(0.0, 0.5, -slope * side) * smoothstep(0.62, 1.0, up);
      lit *= 0.35 + 0.65 * toward;
      rock = mix(rock, uMountainLight, lit * uMountainLightStrength);
      color = mix(color, rock, cover);
    }
  }

  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** Small deterministic lattice noise for the baked sky maps. Not shared with any shader. */
function latticeHash(x, y, z) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 2147483587);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function valueNoise3(x, y, z) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  let fx = x - ix;
  let fy = y - iy;
  let fz = z - iz;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  fz = fz * fz * (3 - 2 * fz);
  const lerp = (a, b, t) => a + (b - a) * t;
  const c = (dx, dy, dz) => latticeHash(ix + dx, iy + dy, iz + dz);
  return lerp(
    lerp(lerp(c(0, 0, 0), c(1, 0, 0), fx), lerp(c(0, 1, 0), c(1, 1, 0), fx), fy),
    lerp(lerp(c(0, 0, 1), c(1, 0, 1), fx), lerp(c(0, 1, 1), c(1, 1, 1), fx), fy),
    fz,
  );
}

export const CLOUD_MAP_SIZE = Object.freeze({ width: 1024, height: 256 });
export const MOUNTAIN_MAP_WIDTH = 1024;
export const MOUNTAIN_LAYER_LIMIT = 4;

/**
 * Cloud density on the horizon circle (u, azimuth) by sky height (v, 0..1).
 * Sampled on the direction itself, squeezed vertically, so streaks lie along
 * the horizon in every direction. One byte per texel.
 */
export function bakeCloudMap(sky) {
  const { width, height } = CLOUD_MAP_SIZE;
  const data = new Uint8Array(width * height);
  const f = sky.cloudFrequency;
  const stretch = sky.cloudStretch ?? 3;
  const warp = sky.cloudWarp ?? 0;
  for (let j = 0; j < height; j++) {
    const y = (j + 0.5) / height;
    const flat = Math.sqrt(Math.max(0, 1 - y * y));
    for (let i = 0; i < width; i++) {
      const a = ((i + 0.5) / width - 0.5) * Math.PI * 2;
      const dx = Math.cos(a) * flat;
      const dz = Math.sin(a) * flat;
      let px = dx * f;
      let py = (y * stretch + Math.sin(dx * warp) * 0.35 + Math.sin(dz * warp * 0.8 + 1.7) * 0.35) * f;
      let pz = dz * f;
      let v = 0;
      let w = 0.5;
      for (let o = 0; o < 4; o++) {
        v += w * valueNoise3(px, py, pz);
        px = px * 2.03 + 17.3;
        py = py * 2.03 + 5.1;
        pz = pz * 2.03 + 11.9;
        w *= 0.5;
      }
      data[j * width + i] = Math.round(Math.min(1, v) * 255);
    }
  }
  return { data, width, height };
}

/**
 * Skyline heights, 0..1 between each range's base and peak, one channel per
 * range around the horizon circle. Ridged noise, so crests are sharp.
 */
export function bakeMountainMap(ranges) {
  const width = MOUNTAIN_MAP_WIDTH;
  const data = new Uint8Array(width * 4);
  ranges.slice(0, MOUNTAIN_LAYER_LIMIT).forEach((range, layer) => {
    for (let i = 0; i < width; i++) {
      const a = ((i + 0.5) / width - 0.5) * Math.PI * 2;
      let cx = Math.cos(a) * range.frequency + range.seed;
      let cy = Math.sin(a) * range.frequency + range.seed;
      let r = 0;
      let w = 0.55;
      for (let o = 0; o < 4; o++) {
        const n = valueNoise3(cx, cy, layer * 7.31);
        r += w * Math.pow(1 - Math.abs(n * 2 - 1), range.sharpness);
        cx = cx * 2.07 + 3.7;
        cy = cy * 2.07 + 9.1;
        w *= 0.45;
      }
      data[i * 4 + layer] = Math.round(Math.min(1, Math.max(0, r * 1.25)) * 255);
    }
  });
  return { data, width, height: 1 };
}

function skyMapTexture(baked, format, name) {
  const texture = new THREE.DataTexture(baked.data, baked.width, baked.height, format);
  texture.name = name;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.magFilter = THREE.LinearFilter;
  // No mipmaps: u jumps from 1 to 0 at the back of the circle, and a mip
  // chosen from that jump would draw a seam.
  texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.NoColorSpace;
  texture.needsUpdate = true;
  return texture;
}

const SIDES = Object.freeze([
  { x0: 1, z0: -1, x1: 1, z1: 1, nx: 1, nz: 0 },
  { x0: 1, z0: 1, x1: -1, z1: 1, nx: 0, nz: 1 },
  { x0: -1, z0: 1, x1: -1, z1: -1, nx: -1, nz: 0 },
  { x0: -1, z0: -1, x1: 1, z1: -1, nx: 0, nz: -1 },
]);

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function smooth01(t) {
  const x = t < 0 ? 0 : t > 1 ? 1 : t;
  return x * x * (3 - 2 * x);
}

function rgbOf(hex) {
  const color = new THREE.Color(hex);
  return [color.r, color.g, color.b];
}

function mixRgb(a, b, t) {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

/** Peaks along a crest: a sum of folded sines, 0 at the troughs. Deterministic. */
function jagged(layer, along) {
  if (!layer.jag) return 0;
  const f = layer.jagFrequency || 20;
  const turn = along * Math.PI * 2;
  const a = 1 - Math.abs(Math.sin(turn * f * 0.5 + 1.3));
  const b = 1 - Math.abs(Math.sin(turn * f * 1.13 + 4.1));
  const c = 1 - Math.abs(Math.sin(turn * f * 2.37 + 0.7));
  return layer.jag * (a * a * 0.55 + b * b * 0.3 + c * c * 0.15);
}

function profile(layer, t, along) {
  const shelfEnd = layer.shelfEnd > 0 ? layer.shelfEnd : 1;
  const shelf = (layer.shelf || 0) * smooth01(Math.min(1, t / shelfEnd));
  const humpStart = layer.humpStart || 0;
  const humpT = clamp((t - humpStart) / Math.max(1e-6, 1 - humpStart), 0, 1);
  const sine = Math.sin(Math.PI * humpT);
  const wave = Math.sin((along * layer.lobes + layer.phaseTurns) * Math.PI * 2);
  const crest = (layer.lift || 0) + wave * (layer.undulation || 0);
  const envelope = Math.pow(Math.max(0, sine), layer.power);
  const hump = envelope * crest;
  return shelf + hump + envelope * jagged(layer, along) + (layer.valley || 0) * smooth01(t);
}

function loopCount(layer) {
  return 4 * (layer.sideSteps + layer.cornerSteps);
}

function ringPoints(half, outward, layer) {
  const points = [];
  const { sideSteps, cornerSteps } = layer;
  for (let s = 0; s < 4; s++) {
    const side = SIDES[s];
    for (let i = 0; i < sideSteps; i++) {
      const t = i / sideSteps;
      const edgeX = (side.x0 + (side.x1 - side.x0) * t) * half;
      const edgeZ = (side.z0 + (side.z1 - side.z0) * t) * half;
      points.push({
        x: edgeX + side.nx * outward,
        z: edgeZ + side.nz * outward,
        edgeX,
        edgeZ,
      });
    }
    const a0 = Math.atan2(side.nz, side.nx);
    const cornerX = side.x1 * half;
    const cornerZ = side.z1 * half;
    for (let k = 0; k < cornerSteps; k++) {
      const u = (k + 1) / (cornerSteps + 1);
      const a = a0 + u * Math.PI / 2;
      points.push({
        x: cornerX + Math.cos(a) * outward,
        z: cornerZ + Math.sin(a) * outward,
        edgeX: cornerX,
        edgeZ: cornerZ,
      });
    }
  }
  return points;
}

function alongParameter(layer, half, side, z) {
  const span = half * 2;
  const around = loopCount(layer);
  if (side === 'east') {
    const t = clamp((z + half) / span, 0, 0.999999);
    return (t * layer.sideSteps) / around;
  }
  if (side === 'west') {
    const t = clamp((half - z) / span, 0, 0.999999);
    const start = 2 * (layer.sideSteps + layer.cornerSteps);
    return (start + t * layer.sideSteps) / around;
  }
  throw new Error(`Backdrop ridge height has no side '${side}'`);
}

function layerAt(layers, outward) {
  for (const layer of layers) {
    if (outward >= layer.outward && outward <= layer.outward + layer.reach) return layer;
  }
  return layers[layers.length - 1];
}

function makeHeight(layers, half, heightAt) {
  return (side, outward, z) => {
    const edgeX = side === 'east' ? half : -half;
    const layer = layerAt(layers, outward);
    const t = layer.reach === 0 ? 0 : clamp((outward - layer.outward) / layer.reach, 0, 1);
    const along = alongParameter(layer, half, side, z);
    return heightAt(edgeX, z) + profile(layer, t, along);
  };
}

function emptyBounds() {
  return {
    minX: Infinity, maxX: -Infinity,
    minY: Infinity, maxY: -Infinity,
    minZ: Infinity, maxZ: -Infinity,
  };
}

function addBounds(bounds, x, y, z) {
  if (x < bounds.minX) bounds.minX = x;
  if (x > bounds.maxX) bounds.maxX = x;
  if (y < bounds.minY) bounds.minY = y;
  if (y > bounds.maxY) bounds.maxY = y;
  if (z < bounds.minZ) bounds.minZ = z;
  if (z > bounds.maxZ) bounds.maxZ = z;
}

function createSink() {
  const positions = [];
  const normals = [];
  const colors = [];
  const parts = {};
  const partBounds = {};
  let triangles = 0;
  function touch(bucket, x, y, z) {
    let box = partBounds[bucket];
    if (!box) partBounds[bucket] = box = emptyBounds();
    addBounds(box, x, y, z);
  }
  function write(bucket, ax, ay, az, bx, by, bz, cx, cy, cz, rgb) {
    const abx = bx - ax;
    const aby = by - ay;
    const abz = bz - az;
    const acx = cx - ax;
    const acy = cy - ay;
    const acz = cz - az;
    let nx = aby * acz - abz * acy;
    let ny = abz * acx - abx * acz;
    let nz = abx * acy - aby * acx;
    const length = Math.hypot(nx, ny, nz);
    if (length < 1e-8) return;
    nx /= length;
    ny /= length;
    nz /= length;
    positions.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    normals.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    colors.push(rgb[0], rgb[1], rgb[2], rgb[0], rgb[1], rgb[2], rgb[0], rgb[1], rgb[2]);
    touch(bucket, ax, ay, az);
    touch(bucket, bx, by, bz);
    touch(bucket, cx, cy, cz);
    triangles += 1;
    parts[bucket] = (parts[bucket] || 0) + 1;
  }
  function quad(bucket, a, b, c, d, rgb, hint) {
    const abx = b[0] - a[0];
    const aby = b[1] - a[1];
    const abz = b[2] - a[2];
    const acx = c[0] - a[0];
    const acy = c[1] - a[1];
    const acz = c[2] - a[2];
    const ny = abz * acx - abx * acz;
    const nx = aby * acz - abz * acy;
    const nz = abx * acy - aby * acx;
    const dot = nx * hint[0] + ny * hint[1] + nz * hint[2];
    if (dot < 0) {
      write(bucket, a[0], a[1], a[2], c[0], c[1], c[2], b[0], b[1], b[2], rgb);
      write(bucket, a[0], a[1], a[2], d[0], d[1], d[2], c[0], c[1], c[2], rgb);
    } else {
      write(bucket, a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], rgb);
      write(bucket, a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2], rgb);
    }
  }
  return { positions, normals, colors, parts, partBounds, quad, write, get triangles() { return triangles; } };
}

function boundsOf(positions, into) {
  for (let i = 0; i < positions.length; i += 3) {
    addBounds(into, positions[i], positions[i + 1], positions[i + 2]);
  }
  return into;
}

function geometryFrom(positions, normals, colors, index) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  if (normals) geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  if (colors) geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  if (index) geometry.setIndex(index);
  return geometry;
}

function buildRidges(recipe, half, heightAt) {
  const haze = rgbOf(recipe.haze);
  const positions = [];
  const colors = [];
  const indices = [];
  const seam = [];
  let seamGap = 0;
  let joinDegrees = 0;
  const layers = recipe.ridges;
  const seamLayer = layers.find((layer) => layer.seam);
  if (!seamLayer || seamLayer.outward !== 0) {
    throw new Error('The near backdrop ridge must start on the terrain edge');
  }
  for (const layer of layers) {
    const around = loopCount(layer);
    const rings = [];
    for (let r = 0; r < layer.rings; r++) {
      const t = layer.rings === 1 ? 0 : r / (layer.rings - 1);
      rings.push(ringPoints(half, layer.outward + t * layer.reach, layer));
    }
    if (rings.some((ring) => ring.length !== around)) {
      throw new Error(`Ridge '${layer.name}' rings do not share a loop`);
    }
    const base = positions.length / 3;
    const layerColor = rgbOf(layer.color);
    for (let r = 0; r < layer.rings; r++) {
      const t = layer.rings === 1 ? 0 : r / (layer.rings - 1);
      const rgb = mixRgb(layerColor, haze, (layer.haze || 0) * t);
      for (let i = 0; i < around; i++) {
        const point = rings[r][i];
        const along = i / around;
        const lift = profile(layer, t, along);
        const y = heightAt(point.edgeX, point.edgeZ) + lift;
        positions.push(point.x, y, point.z);
        colors.push(rgb[0], rgb[1], rgb[2]);
        if (layer.seam && r === 0) {
          const gap = Math.abs(y - heightAt(point.x, point.z));
          if (gap > seamGap) seamGap = gap;
          seam.push(point.x, y, point.z);
        }
      }
    }
    if (layer.seam && layer.rings > 1) {
      for (let i = 0; i < around; i++) {
        const x0 = positions[(base + i) * 3];
        const y0 = positions[(base + i) * 3 + 1];
        const z0 = positions[(base + i) * 3 + 2];
        const x1 = positions[(base + around + i) * 3];
        const y1 = positions[(base + around + i) * 3 + 1];
        const z1 = positions[(base + around + i) * 3 + 2];
        const run = Math.hypot(x1 - x0, z1 - z0) || 1;
        const degrees = Math.atan2(Math.abs(y1 - y0), run) * 180 / Math.PI;
        if (degrees > joinDegrees) joinDegrees = degrees;
      }
    }
    const pushUp = (a, b, c) => {
      const ax = positions[a * 3];
      const ay = positions[a * 3 + 1];
      const az = positions[a * 3 + 2];
      const bx = positions[b * 3] - ax;
      const by = positions[b * 3 + 1] - ay;
      const bz = positions[b * 3 + 2] - az;
      const cx = positions[c * 3] - ax;
      const cy = positions[c * 3 + 1] - ay;
      const cz = positions[c * 3 + 2] - az;
      const ny = bz * cx - bx * cz;
      if (ny >= 0) indices.push(a, b, c);
      else indices.push(a, c, b);
    };
    for (let r = 0; r < layer.rings - 1; r++) {
      for (let i = 0; i < around; i++) {
        const next = (i + 1) % around;
        const a = base + r * around + i;
        const b = base + r * around + next;
        const c = base + (r + 1) * around + i;
        const d = base + (r + 1) * around + next;
        pushUp(a, b, c);
        pushUp(b, d, c);
      }
    }
  }
  const geometry = geometryFrom(positions, null, colors, indices);
  geometry.computeVertexNormals();
  return {
    geometry,
    seam,
    seamGap,
    joinDegrees,
    triangles: indices.length / 3,
    around: loopCount(seamLayer),
    sideSteps: seamLayer.sideSteps,
    rings: seamLayer.rings,
  };
}

function worldX(side, half, outward) {
  return side === 'east' ? half + outward : -half - outward;
}

function hintOutward(side) {
  return [side === 'east' ? 1 : -1, 0, 0];
}

const unitBox = new THREE.BoxGeometry(1, 1, 1);

function addBoxYaw(sink, bucket, cx, cy, cz, sx, sy, sz, yaw, rgb) {
  const geometry = unitBox.clone();
  geometry.scale(sx, sy, sz);
  // Local +x is the long axis. yaw = -angle sends it to (cos angle, 0, sin angle).
  if (yaw) geometry.rotateY(yaw);
  geometry.translate(cx, cy, cz);
  appendGeometry(sink, bucket, geometry, rgb);
  geometry.dispose();
}

function addBox(sink, bucket, cx, cy, cz, sx, sy, sz, rgb) {
  addBoxYaw(sink, bucket, cx, cy, cz, sx, sy, sz, 0, rgb);
}

function appendGeometry(sink, bucket, geometry, rgb) {
  // Three.js primitives are already wound counter-clockwise from the outside.
  // Copy that winding. An "upward" hint flips bottoms and vertical faces.
  const position = geometry.attributes.position;
  const index = geometry.index;
  const count = index ? index.count : position.count;
  const get = (i) => (index ? index.getX(i) : i);
  for (let i = 0; i < count; i += 3) {
    const a = get(i);
    const b = get(i + 1);
    const c = get(i + 2);
    sink.write(
      bucket,
      position.getX(a), position.getY(a), position.getZ(a),
      position.getX(b), position.getY(b), position.getZ(b),
      position.getX(c), position.getY(c), position.getZ(c),
      rgb,
    );
  }
}

function addFrustum(sink, bucket, cx, y0, cz, hx0, hz0, y1, hx1, hz1, rgb) {
  const v = [
    [cx - hx0, y0, cz - hz0],
    [cx + hx0, y0, cz - hz0],
    [cx + hx0, y0, cz + hz0],
    [cx - hx0, y0, cz + hz0],
    [cx - hx1, y1, cz - hz1],
    [cx + hx1, y1, cz - hz1],
    [cx + hx1, y1, cz + hz1],
    [cx - hx1, y1, cz + hz1],
  ];
  const center = [cx, (y0 + y1) * 0.5, cz];
  const face = (ids) => {
    const quad = ids.map((id) => v[id]);
    const mid = [0, 0, 0];
    for (const point of quad) {
      mid[0] += point[0];
      mid[1] += point[1];
      mid[2] += point[2];
    }
    sink.quad(bucket, quad[0], quad[1], quad[2], quad[3], rgb, [
      mid[0] / 4 - center[0],
      mid[1] / 4 - center[1],
      mid[2] / 4 - center[2],
    ]);
  };
  face([0, 1, 5, 4]);
  face([1, 2, 6, 5]);
  face([2, 3, 7, 6]);
  face([3, 0, 4, 7]);
  face([4, 5, 6, 7]);
  face([0, 3, 2, 1]);
}

function addWedge(sink, bucket, side, half, spec, footY, rgb) {
  const x0 = worldX(side, half, spec.outward);
  const x1 = worldX(side, half, spec.outward + spec.depth);
  const z0 = spec.along - spec.length / 2;
  const z1 = spec.along + spec.length / 2;
  const v = [
    [x0, footY, z0],
    [x0, footY, z1],
    [x0, footY + spec.faceHeight, z1],
    [x0, footY + spec.faceHeight, z0],
    [x1, footY, z0],
    [x1, footY, z1],
    [x1, footY + spec.backHeight, z1],
    [x1, footY + spec.backHeight, z0],
  ];
  const center = [0, 0, 0];
  for (const point of v) {
    center[0] += point[0];
    center[1] += point[1];
    center[2] += point[2];
  }
  center[0] /= 8;
  center[1] /= 8;
  center[2] /= 8;
  const face = (ids) => {
    const quad = ids.map((id) => v[id]);
    const mid = [0, 0, 0];
    for (const point of quad) {
      mid[0] += point[0];
      mid[1] += point[1];
      mid[2] += point[2];
    }
    sink.quad(bucket, quad[0], quad[1], quad[2], quad[3], rgb, [
      mid[0] / 4 - center[0],
      mid[1] / 4 - center[1],
      mid[2] / 4 - center[2],
    ]);
  };
  face([0, 1, 2, 3]);
  face([4, 7, 6, 5]);
  face([0, 4, 5, 1]);
  face([3, 2, 6, 7]);
  face([0, 3, 7, 4]);
  face([1, 5, 6, 2]);
}

function addArch(sink, bucket, side, half, outward, z0, z1, springY, depth, thickness, segments, rgb) {
  const radius = Math.abs(z1 - z0) / 2;
  const zc = (z0 + z1) / 2;
  const frames = [];
  for (let i = 0; i <= segments; i++) {
    const theta = Math.PI * (1 - i / segments);
    frames.push({
      y: springY + Math.sin(theta) * radius,
      z: zc + Math.cos(theta) * radius,
      ry: Math.sin(theta),
      rz: Math.cos(theta),
    });
  }
  const section = (frame) => {
    const corners = [];
    for (const depthSign of [-1, 1]) {
      for (const thickSign of [-1, 1]) {
        corners.push([
          worldX(side, half, outward + depthSign * depth / 2),
          frame.y + frame.ry * thickSign * thickness / 2,
          frame.z + frame.rz * thickSign * thickness / 2,
        ]);
      }
    }
    // depthSign/thickSign order above is (-d,-t), (-d,+t), (+d,-t), (+d,+t).
    // Reorder to a loop: (-d,-t), (+d,-t), (+d,+t), (-d,+t).
    return [corners[0], corners[2], corners[3], corners[1]];
  };
  const sections = frames.map(section);
  const radialHint = (frame, thickSign) => [0, frame.ry * thickSign, frame.rz * thickSign];
  const depthHint = (sign) => {
    const axis = hintOutward(side);
    return [axis[0] * sign, 0, 0];
  };
  for (let i = 0; i < segments; i++) {
    const a = sections[i];
    const b = sections[i + 1];
    const frame = frames[i];
    const pairs = [
      [0, 1, radialHint(frame, -1)],
      [1, 2, depthHint(1)],
      [2, 3, radialHint(frame, 1)],
      [3, 0, depthHint(-1)],
    ];
    for (const [i0, i1, hint] of pairs) {
      sink.quad(bucket, a[i0], b[i0], b[i1], a[i1], rgb, hint);
    }
  }
  const startHint = [
    sections[0][0][0] - sections[1][0][0],
    sections[0][0][1] - sections[1][0][1],
    sections[0][0][2] - sections[1][0][2],
  ];
  const last = sections.length - 1;
  const endHint = [
    sections[last][0][0] - sections[last - 1][0][0],
    sections[last][0][1] - sections[last - 1][0][1],
    sections[last][0][2] - sections[last - 1][0][2],
  ];
  const cap = (sectionCorners, hint) => {
    sink.quad(bucket, sectionCorners[0], sectionCorners[1], sectionCorners[2], sectionCorners[3], rgb, hint);
  };
  cap(sections[0], startHint);
  cap(sections[last], endHint);
  return radius;
}

function sampleGround(ground, outward0, outward1, z0, z1) {
  let min = Infinity;
  let max = -Infinity;
  const steps = 4;
  for (let i = 0; i <= steps; i++) {
    for (let j = 0; j <= steps; j++) {
      const outward = outward0 + (outward1 - outward0) * (i / steps);
      const z = z0 + (z1 - z0) * (j / steps);
      const y = ground(outward, z);
      if (y < min) min = y;
      if (y > max) max = y;
    }
  }
  return { min, max };
}

function towerRadius(tower, fraction) {
  return tower.bottom + (tower.top - tower.bottom) * fraction;
}

function buildWorks(recipe, half, heightAt) {
  const shell = createSink();
  const structure = createSink();
  const lights = createSink();
  const shellRgb = rgbOf(recipe.materials.shell.color);
  const structureRgb = rgbOf(recipe.materials.structure.color);
  const copperRgb = rgbOf(recipe.materials.copper.color);
  const lightRgb = rgbOf(recipe.materials.occupation.color);
  const groundAt = makeHeight(recipe.ridges, half, heightAt);

  const quiet = recipe.quietWorks;
  const qGround = (outward, z) => groundAt(quiet.side, outward, z);
  const deck = quiet.viaduct;
  const deckZ0 = -deck.length / 2;
  const deckZ1 = deck.length / 2;
  const deckOut0 = deck.outward;
  const deckOut1 = deck.outward + deck.depth;
  const deckGround = sampleGround(qGround, deckOut0, deckOut1, deckZ0, deckZ1);
  const underside = deckGround.max + deck.deckLift;
  const deckX = worldX(quiet.side, half, deckOut0 + deck.depth / 2);
  addBox(shell, 'quiet', deckX, underside + deck.thickness / 2, 0, deck.depth, deck.thickness, deck.length, shellRgb);
  const cap = deck.cap;
  addBox(
    shell, 'quiet', deckX, underside + deck.thickness + cap / 2, 0,
    deck.depth - deck.capInsetDepth, cap, deck.length - deck.capInsetLength, shellRgb,
  );
  const gallery = quiet.gallery;
  const lightOut = deckOut0 - gallery.depth / 2 - gallery.standoff;
  addBox(
    lights, 'quiet',
    worldX(quiet.side, half, lightOut),
    underside + deck.thickness * 0.55,
    0,
    gallery.depth,
    gallery.height,
    deck.length - gallery.margin * 2,
    lightRgb,
  );
  for (const along of quiet.piers.along) {
    const y0 = qGround(deckOut0 + deck.depth / 2, along) - quiet.piers.bury;
    addFrustum(
      shell, 'quiet', deckX, y0, along,
      quiet.piers.baseX, quiet.piers.baseZ,
      underside, quiet.piers.topX, quiet.piers.topZ, shellRgb,
    );
  }
  const conduitLength = deck.length - quiet.conduits.endInset;
  for (const side of [-1, 1]) {
    const conduit = new THREE.CylinderGeometry(
      quiet.conduits.radius, quiet.conduits.radius, conduitLength, quiet.conduits.segments,
    );
    conduit.rotateX(Math.PI / 2);
    conduit.translate(
      worldX(quiet.side, half, deckOut0 + deck.depth / 2 + side * quiet.conduits.spacing),
      underside - quiet.conduits.belowDeck,
      0,
    );
    appendGeometry(structure, 'quiet', conduit, structureRgb);
    conduit.dispose();
  }
  for (const along of quiet.reservoirs.along) {
    const tank = new THREE.CylinderGeometry(
      quiet.reservoirs.radius, quiet.reservoirs.radius, quiet.reservoirs.height, quiet.reservoirs.segments,
    );
    tank.translate(
      deckX,
      underside + deck.thickness + cap + quiet.reservoirs.height / 2 - quiet.reservoirs.embed,
      along,
    );
    appendGeometry(shell, 'quiet', tank, shellRgb);
    tank.dispose();
  }

  const towerBase = {};
  for (const key of ['main', 'pair']) {
    const tower = quiet.towers[key];
    const footprint = sampleGround(
      qGround,
      tower.outward - tower.bottom,
      tower.outward + tower.bottom,
      tower.along - tower.bottom,
      tower.along + tower.bottom,
    );
    const baseY = footprint.max;
    towerBase[key] = baseY;
    const x = worldX(quiet.side, half, tower.outward);
    addFrustum(
      structure, 'quiet', x, footprint.min - quiet.footing.bury, tower.along,
      tower.bottom + quiet.footing.extra, tower.bottom + quiet.footing.extra,
      baseY + quiet.footing.rise,
      tower.bottom + quiet.footing.extra * quiet.footing.topScale,
      tower.bottom + quiet.footing.extra * quiet.footing.topScale,
      structureRgb,
    );
    const shaft = new THREE.CylinderGeometry(tower.top, tower.bottom, tower.height, tower.segments);
    shaft.translate(x, baseY + tower.height / 2, tower.along);
    appendGeometry(shell, 'quiet', shaft, shellRgb);
    shaft.dispose();
    for (const fraction of quiet.towerLights.fractions) {
      const radius = towerRadius(tower, fraction);
      const light = quiet.towerLights;
      addBox(
        lights, 'quiet',
        worldX(quiet.side, half, tower.outward - radius - light.depth / 2 - light.standoff),
        baseY + tower.height * fraction,
        tower.along,
        light.depth, light.height, light.width, lightRgb,
      );
    }
  }

  const main = quiet.towers.main;
  const pair = quiet.towers.pair;
  const arch = quiet.arch;
  const z0 = main.along + main.bottom * arch.embed;
  const z1 = pair.along - pair.bottom * arch.embed;
  const springY = Math.max(towerBase.main, towerBase.pair) + arch.springLift;
  addArch(
    shell, 'quiet', quiet.side, half, main.outward, z0, z1, springY,
    arch.depth, arch.thickness, arch.segments, shellRgb,
  );
  const soffit = arch.lights;
  for (const fraction of soffit.fractions) {
    const along = z0 + (z1 - z0) * fraction;
    const theta = Math.acos(clamp((along - (z0 + z1) / 2) / (Math.abs(z1 - z0) / 2), -1, 1));
    const y = springY + Math.sin(theta) * (Math.abs(z1 - z0) / 2) - arch.thickness * soffit.drop;
    addBox(
      lights, 'quiet',
      worldX(quiet.side, half, main.outward - arch.depth / 2 - soffit.standoff),
      y, along, soffit.depth, soffit.height, soffit.width, lightRgb,
    );
  }

  const ring = quiet.ring;
  const ringY = towerBase.main + main.height * ring.heightFraction;
  const ringX = worldX(quiet.side, half, main.outward);
  const torus = new THREE.TorusGeometry(ring.radius, ring.tube, ring.radialSegments, ring.tubularSegments);
  torus.rotateX(Math.PI / 2);
  torus.translate(ringX, ringY, main.along);
  appendGeometry(shell, 'quiet', torus, shellRgb);
  torus.dispose();
  const collarRadius = towerRadius(main, ring.heightFraction) + quiet.collar.extra;
  const collar = new THREE.CylinderGeometry(collarRadius, collarRadius, quiet.collar.height, main.segments);
  collar.translate(ringX, ringY, main.along);
  appendGeometry(shell, 'quiet', collar, shellRgb);
  collar.dispose();
  const spokeInner = collarRadius - ring.tube / 2;
  const spokeOuter = ring.radius + ring.tube / 2;
  const spokeLength = spokeOuter - spokeInner;
  const spokeMid = (spokeInner + spokeOuter) / 2;
  const spoke = quiet.spokes.thickness;
  const spokeCount = quiet.spokes.count;
  for (let i = 0; i < spokeCount; i++) {
    const angle = (i / spokeCount) * Math.PI * 2;
    addBoxYaw(
      shell, 'quiet',
      ringX + Math.cos(angle) * spokeMid,
      ringY,
      main.along + Math.sin(angle) * spokeMid,
      spokeLength, spoke, spoke,
      -angle,
      shellRgb,
    );
    const node = ring.nodes;
    addBox(
      lights, 'quiet',
      ringX + Math.cos(angle) * ring.radius,
      ringY + ring.tube + node.lift,
      main.along + Math.sin(angle) * ring.radius,
      node.depth, node.height, node.width, lightRgb,
    );
  }
  const copper = quiet.copper;
  for (const offset of [-copper.offset, copper.offset]) {
    addBox(
      structure, 'quiet',
      worldX(quiet.side, half, main.outward - towerRadius(main, copper.fraction) - copper.depth / 2 - copper.standoff),
      towerBase.main + main.height * copper.fraction,
      main.along + offset,
      copper.depth, copper.height, copper.width, copperRgb,
    );
  }

  const minor = recipe.minorWorks;
  const mGround = sampleGround(
    (outward, z) => groundAt(minor.side, outward, z),
    minor.outward,
    minor.outward + minor.depth,
    minor.along - minor.length / 2,
    minor.along + minor.length / 2,
  );
  const footY = mGround.min - minor.bury;
  addWedge(shell, 'minor', minor.side, half, minor, footY, shellRgb);
  const deckOut = minor.outward - minor.deckReach / 2;
  addBox(
    shell, 'minor',
    worldX(minor.side, half, deckOut),
    footY + minor.faceHeight + minor.deckThickness / 2,
    minor.along,
    minor.deckReach,
    minor.deckThickness,
    minor.length * 0.62,
    shellRgb,
  );
  addBox(
    shell, 'minor',
    worldX(minor.side, half, minor.outward + minor.depth - minor.mast.depth),
    footY + minor.backHeight + minor.mast.height / 2,
    minor.along,
    minor.mast.depth,
    minor.mast.height,
    minor.mast.width,
    shellRgb,
  );
  addBox(
    lights, 'minor',
    worldX(minor.side, half, minor.outward - minor.gallery.depth / 2 - minor.gallery.standoff),
    footY + minor.faceHeight * 0.62,
    minor.along,
    minor.gallery.depth,
    minor.gallery.height,
    minor.gallery.width,
    lightRgb,
  );

  return { shell, structure, lights };
}

function triangleOutside(ax, az, bx, bz, cx, cz, half) {
  const eps = 1e-3;
  const east = ax >= half - eps && bx >= half - eps && cx >= half - eps;
  const west = ax <= -half + eps && bx <= -half + eps && cx <= -half + eps;
  const north = az >= half - eps && bz >= half - eps && cz >= half - eps;
  const south = az <= -half + eps && bz <= -half + eps && cz <= -half + eps;
  return east || west || north || south;
}

function assertOutsideGeometry(geometry, half, label) {
  const position = geometry.attributes.position.array;
  const index = geometry.index ? geometry.index.array : null;
  const count = index ? index.length : position.length / 3;
  for (let t = 0; t < count; t += 3) {
    const ia = index ? index[t] : t;
    const ib = index ? index[t + 1] : t + 1;
    const ic = index ? index[t + 2] : t + 2;
    const ax = position[ia * 3];
    const az = position[ia * 3 + 2];
    const bx = position[ib * 3];
    const bz = position[ib * 3 + 2];
    const cx = position[ic * 3];
    const cz = position[ic * 3 + 2];
    if (!Number.isFinite(ax + az + bx + bz + cx + cz + position[ia * 3 + 1])) {
      throw new Error(`${label} triangle ${t / 3} is not finite`);
    }
    if (!triangleOutside(ax, az, bx, bz, cx, cz, half)) {
      throw new Error(`${label} triangle ${t / 3} enters the terrain square`);
    }
  }
}

function mergePartBounds(sinks, bucket) {
  const merged = emptyBounds();
  for (const sink of sinks) {
    const box = sink.partBounds[bucket];
    if (!box) continue;
    addBounds(merged, box.minX, box.minY, box.minZ);
    addBounds(merged, box.maxX, box.maxY, box.maxZ);
  }
  return merged;
}

function clearanceOf(positions, half) {
  let works = Infinity;
  for (let i = 0; i < positions.length; i += 3) {
    const outside = Math.max(Math.abs(positions[i]), Math.abs(positions[i + 2])) - half;
    if (outside < works) works = outside;
  }
  return works;
}

function triangleCount(geometry) {
  if (geometry.index) return geometry.index.count / 3;
  return geometry.attributes.position.count / 3;
}

function createSky(recipe, sunPosition) {
  const sky = recipe.sky;
  const geometry = new THREE.SphereGeometry(sky.radius, sky.widthSegments, sky.heightSegments);
  const sun = new THREE.Vector3(sunPosition.x, sunPosition.y, sunPosition.z);
  if (sun.lengthSq() < 1e-8) sun.set(-0.75, 0.55, 0.35);
  sun.normalize();
  const ranges = (sky.mountains || []).slice(0, MOUNTAIN_LAYER_LIMIT);
  // A zero-height layer keeps the arrays valid when a recipe has no ranges.
  const layers = ranges.length ? ranges : [{ color: sky.horizon, base: -1, peak: -1, frequency: 1, sharpness: 1, seed: 0, haze: 1 }];
  const cloudMap = skyMapTexture(bakeCloudMap(sky), THREE.RedFormat, 'Relay Valley cloud map');
  const mountainMap = skyMapTexture(bakeMountainMap(layers), THREE.RGBAFormat, 'Relay Valley skyline map');
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    toneMapped: true,
    defines: { MOUNTAIN_LAYERS: layers.length },
    uniforms: {
      uZenith: { value: new THREE.Color(sky.zenith) },
      uHorizon: { value: new THREE.Color(sky.horizon) },
      uGlow: { value: new THREE.Color(sky.glow || sky.horizon) },
      uAntiGlow: { value: new THREE.Color(sky.antiGlow || sky.horizon) },
      uNadir: { value: new THREE.Color(sky.nadir) },
      uCloud: { value: new THREE.Color(sky.cloud) },
      uCloudShade: { value: new THREE.Color(sky.cloudShade || sky.cloud) },
      uSunColor: { value: new THREE.Color(sky.sun) },
      uSunDirection: { value: sun },
      uBandRise: { value: sky.bandRise ?? 0.08 },
      uBandFocus: { value: sky.bandFocus ?? 1.5 },
      uCloudFrequency: { value: sky.cloudFrequency },
      uCloudCoverage: { value: sky.cloudCoverage },
      uCloudSoftness: { value: sky.cloudSoftness },
      uHaloPower: { value: sky.haloPower },
      uHaloStrength: { value: sky.haloStrength },
      uSunPower: { value: sky.sunPower },
      uSunStrength: { value: sky.sunStrength },
      uCloudStrength: { value: sky.cloudStrength },
      uZenithReach: { value: sky.zenithReach },
      uNadirReach: { value: sky.nadirReach },
      uCloudFloor: { value: sky.cloudFloor },
      uCloudFloorFade: { value: sky.cloudFloorFade },
      uCloudCrown: { value: sky.cloudCrown },
      uCloudCrownFade: { value: sky.cloudCrownFade },
      uCloudMap: { value: cloudMap },
      uMountainMap: { value: mountainMap },
      uMountainColor: { value: layers.map((layer) => new THREE.Color(layer.color)) },
      uMountainEdge: { value: layers.map((layer) => new THREE.Vector2(layer.base, layer.peak)) },
      uMountainHaze: { value: layers.map((layer) => layer.haze) },
      uMountainLight: { value: new THREE.Color(sky.mountainLight || sky.sun) },
      uMountainLightStrength: { value: sky.mountainLightStrength ?? 0 },
      uMountainTop: { value: Math.max(...layers.map((layer) => layer.peak)) + 0.01 },
    },
    vertexShader: SKY_VERTEX,
    fragmentShader: SKY_FRAGMENT,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'Atmosphere / shader sky, follows the camera, non-solid';
  mesh.userData.role = 'sky';
  mesh.userData.solid = false;
  mesh.userData.ranges = ranges.length;
  mesh.frustumCulled = false;
  mesh.renderOrder = -1000;
  return mesh;
}

/**
 * Build backdrop geometry without a WebGL context.
 * `heightAt(x, z)` is the terrain sampler. The recipe is plain data.
 */
export function buildBackdrop({ worldSize, heightAt, recipe, sunPosition }) {
  if (!recipe?.ridges || !recipe.quietWorks || !recipe.minorWorks || !recipe.sky) {
    throw new Error('Backdrop recipe is missing ridges, works or sky');
  }
  if (recipe.quietWorks.side !== 'east' || recipe.minorWorks.side !== 'west') {
    throw new Error('Quiet Works belong on the east edge and the minor works on the west');
  }
  const half = worldSize / 2;
  const ridges = buildRidges(recipe, half, heightAt);
  const works = buildWorks(recipe, half, heightAt);
  const sky = createSky(recipe, sunPosition);
  const shellGeometry = geometryFrom(works.shell.positions, works.shell.normals, works.shell.colors);
  const structureGeometry = geometryFrom(works.structure.positions, works.structure.normals, works.structure.colors);
  const lightGeometry = geometryFrom(works.lights.positions, works.lights.normals, works.lights.colors);
  assertOutsideGeometry(ridges.geometry, half, 'ridge');
  assertOutsideGeometry(shellGeometry, half, 'shell');
  assertOutsideGeometry(structureGeometry, half, 'structure');
  assertOutsideGeometry(lightGeometry, half, 'lights');
  const skyTriangles = triangleCount(sky.geometry);
  const ridgeTriangles = ridges.triangles;
  const shellTriangles = works.shell.triangles;
  const structureTriangles = works.structure.triangles;
  const lightTriangles = works.lights.triangles;
  const triangles = skyTriangles + ridgeTriangles + shellTriangles + structureTriangles + lightTriangles;
  const budget = recipe.budget || BACKDROP_BUDGET;
  if (triangles > budget) {
    throw new Error(`Backdrop is ${triangles} triangles, budget is ${budget}`);
  }
  const ridgeBounds = boundsOf(ridges.geometry.attributes.position.array, emptyBounds());
  const shellBounds = boundsOf(shellGeometry.attributes.position.array, emptyBounds());
  const sinks = [works.shell, works.structure, works.lights];
  const quietBounds = mergePartBounds(sinks, 'quiet');
  const minorBounds = mergePartBounds(sinks, 'minor');
  const sun = new THREE.Vector3(sunPosition.x, sunPosition.y, sunPosition.z).normalize();
  const stats = {
    triangles,
    drawCalls: 5,
    budget,
    skyTriangles,
    ridgeTriangles,
    shellTriangles,
    structureTriangles,
    lightTriangles,
    quietWorksTriangles: (works.shell.parts.quiet || 0) + (works.structure.parts.quiet || 0) + (works.lights.parts.quiet || 0),
    minorWorksTriangles: (works.shell.parts.minor || 0) + (works.structure.parts.minor || 0) + (works.lights.parts.minor || 0),
    seamVertices: ridges.seam.length / 3,
    seamGapMetres: ridges.seamGap,
    nearJoinDegrees: ridges.joinDegrees,
    // The near ring is the terrain perimeter, so its clearance is zero by design.
    perimeterClearanceMetres: clearanceOf(ridges.geometry.attributes.position.array, half),
    worksClearanceMetres: Math.min(
      clearanceOf(shellGeometry.attributes.position.array, half),
      clearanceOf(structureGeometry.attributes.position.array, half),
      clearanceOf(lightGeometry.attributes.position.array, half),
    ),
    sunDirection: { x: sun.x, y: sun.y, z: sun.z },
    quietBounds,
    minorBounds,
  };
  return {
    sky,
    ridges: ridges.geometry,
    shell: shellGeometry,
    structure: structureGeometry,
    lights: lightGeometry,
    seam: ridges.seam,
    near: { around: ridges.around, sideSteps: ridges.sideSteps, rings: ridges.rings },
    bounds: { ridges: ridgeBounds, shell: shellBounds, quiet: quietBounds, minor: minorBounds },
    stats,
  };
}

function markMesh(mesh, name) {
  mesh.name = name;
  mesh.userData.role = 'backdrop';
  mesh.userData.solid = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return mesh;
}

/** Add the backdrop to a scene. The returned sky mesh follows the camera. */
export function addBackdrop(scene, { worldSize, heightAt, recipe = presentation.backdrop, sunPosition = presentation.sun.position } = {}) {
  const built = buildBackdrop({ worldSize, heightAt, recipe, sunPosition });
  const group = new THREE.Group();
  group.name = 'Backdrop / non-solid, outside the terrain square';
  group.userData.role = 'backdrop';
  group.userData.solid = false;
  group.userData.triangles = built.stats.triangles;
  group.userData.drawCalls = built.stats.drawCalls;
  // The ridges share the ground's light, so the terrain edge has no seam.
  const ridgeMaterial = createGroundMaterial({ backdrop: true });
  const shellMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: recipe.materials.shell.roughness,
    metalness: recipe.materials.shell.metalness,
  });
  const structureMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: recipe.materials.structure.roughness,
    metalness: recipe.materials.structure.metalness,
  });
  const lightMaterial = new THREE.MeshBasicMaterial({
    vertexColors: true,
    toneMapped: false,
    fog: true,
  });
  group.add(markMesh(new THREE.Mesh(built.ridges, ridgeMaterial), 'Backdrop ridges / non-solid'));
  group.add(markMesh(new THREE.Mesh(built.shell, shellMaterial), 'Backdrop shell / Quiet Works and west bastion, non-solid'));
  group.add(markMesh(new THREE.Mesh(built.structure, structureMaterial), 'Backdrop structure / graphite and copper, non-solid'));
  group.add(markMesh(new THREE.Mesh(built.lights, lightMaterial), 'Backdrop occupation lights / non-solid'));
  built.sky.userData.solid = false;
  scene.add(group, built.sky);
  return {
    sky: built.sky,
    group,
    stats: () => ({ ...built.stats }),
  };
}
