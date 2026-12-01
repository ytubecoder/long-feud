/**
 * Relay Valley ground. One ShaderMaterial for every terrain chunk.
 *
 * Broad colour comes from height and slope. Contour bands and deposits come
 * from world position, so a chunk change cannot slide them. The sub-metre
 * crust is the generated grain texture, sampled in world metres and faded
 * before it can shimmer. Nothing here is a painting, and nothing scrolls
 * with the camera.
 *
 * Lighting is Lambert divided by pi, the same factor MeshStandard uses, so
 * the apron sits in the same exposure as the capture pad. The scene
 * directional light and hemisphere still light the other meshes. This shader
 * reads the same presentation numbers directly: terrain contrast is not left
 * to a material that the fill light can flatten.
 */
import * as THREE from './vendor/three.module.js';
import { presentation, bases } from './levels/relay-valley.js';
import { GRAIN_SIZE, GRAIN_METRES, GRAIN_SHA256, GRAIN_RGBA_BASE64 } from './textures/relay-valley-grain.js';

const COLOR_KEYS = ['basin', 'shoulder', 'crest', 'rust', 'seam', 'rock', 'ceramic', 'shadeCool', 'shadeWarm'];

function decodeGrain() {
  const binary = atob(GRAIN_RGBA_BASE64);
  const rgba = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) rgba[i] = binary.charCodeAt(i);
  return rgba;
}

function colorUniform(hex) {
  return { value: new THREE.Color(hex) };
}

/** Direction from the ground toward the sun. The scene light's target is the origin, so this is normalize(position). */
export function sunDirection() {
  const position = presentation.sun.position;
  const length = Math.hypot(position.x, position.y, position.z) || 1;
  return { x: position.x / length, y: position.y / length, z: position.z / length };
}

/** Same weight THREE.Fog uses: smoothstep(near, far, distance). */
export function hazeFactor(distance, haze = presentation.haze) {
  const span = haze.far - haze.near;
  const t = Math.max(0, Math.min(1, (distance - haze.near) / span));
  return t * t * (3 - 2 * t);
}

function declareGroundUniforms() {
  const lines = [
    'uniform sampler2D grainMap;',
    'uniform float grainTexels;',
  ];
  for (const [key, value] of Object.entries(presentation.ground)) {
    lines.push(typeof value === 'string' ? `uniform vec3 ${key};` : `uniform float ${key};`);
  }
  lines.push(
    'uniform vec3 sunDirection;',
    'uniform vec3 sunColor;',
    'uniform float sunIntensity;',
    'uniform float sunWrap;',
    'uniform float shadeGrade;',
    'uniform vec3 fillSky;',
    'uniform vec3 fillGround;',
    'uniform float fillIntensity;',
    'uniform vec2 apronHome;',
    'uniform vec2 apronEnemy;',
  );
  return lines.join('\n');
}

const vertexShader = /* glsl */ `
varying vec3 vWorld;
varying vec3 vNormal;
#include <common>
#include <logdepthbuf_pars_vertex>
#include <fog_pars_vertex>
void main() {
  vec4 worldPosition = modelMatrix * vec4(position, 1.0);
  vWorld = worldPosition.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  vec4 mvPosition = viewMatrix * worldPosition;
  gl_Position = projectionMatrix * mvPosition;
  #include <logdepthbuf_vertex>
  #include <fog_vertex>
}
`;

const fragmentShader = /* glsl */ `
varying vec3 vWorld;
varying vec3 vNormal;
${declareGroundUniforms()}
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>

float hash12(vec2 cell) {
  vec3 p = fract(vec3(cell.xyx) * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float valueNoise(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash12(cell);
  float b = hash12(cell + vec2(1.0, 0.0));
  float c = hash12(cell + vec2(0.0, 1.0));
  float d = hash12(cell + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

// Three octaves. Range is 0..0.875, mean 0.4375. No time input.
float fbm(vec2 p) {
  float value = 0.0;
  float weight = 0.5;
  value += weight * valueNoise(p);
  p = p * 2.02 + vec2(19.1, 7.7);
  weight *= 0.5;
  value += weight * valueNoise(p);
  p = p * 2.03 + vec2(3.2, 11.4);
  weight *= 0.5;
  value += weight * valueNoise(p);
  return value;
}

// Handles an inverted range (edge1 < edge0). GLSL smoothstep does not.
float fadeRange(float edge0, float edge1, float value) {
  float span = edge1 - edge0;
  float safe = abs(span) < 1.0e-5 ? (span < 0.0 ? -1.0e-5 : 1.0e-5) : span;
  float t = clamp((value - edge0) / safe, 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}

float aliasFade(float span, float start, float end) {
  return 1.0 - fadeRange(start, end, span);
}

float wrapDelta(float a, float b) {
  float d = abs(a - b);
  return min(d, 1.0 - d);
}

float band(float phase, float center, float width, float edge) {
  float d = wrapDelta(phase, center);
  float w = max(width, edge);
  return 1.0 - fadeRange(w * 0.2, w, d);
}

float pixelSpan(vec2 p) {
  return length(fwidth(p));
}

void main() {
  #include <logdepthbuf_fragment>

  vec3 N0 = normalize(vNormal);
  // Slope from the geometric normal. Grain must not turn a flat into rock.
  float slope = clamp(1.0 - N0.y, 0.0, 1.0);
  // View distance only. Not added to any texture coordinate.
  float viewDistance = length(vWorld - cameraPosition);

  float heightT = fadeRange(heightLow, heightHigh, vWorld.y);
  vec3 albedo = mix(basin, shoulder, heightT);
  float cap = fadeRange(capStart, capEnd, heightT);
  cap *= 1.0 - fadeRange(capSlopeStart, capSlopeEnd, slope);
  albedo = mix(albedo, crest, cap * capStrength);

  float warp = (fbm(vWorld.xz * strataWarpFrequency) - 0.4375) * 2.0 * strataWarpMetres;
  float elevation = vWorld.y + warp;
  float spacing = max(strataSpacing, 1.0e-3);
  float phase = fract(elevation / spacing);
  float phaseWidth = fwidth(elevation / spacing);
  float strataKeep = aliasFade(phaseWidth, strataAliasStart, strataAliasEnd) * strataContrast;
  albedo = mix(albedo, crest, band(phase, strataCreamCenter, strataCreamWidth, phaseWidth) * strataKeep);
  albedo = mix(albedo, rust, band(phase, strataRustCenter, strataRustWidth, phaseWidth) * strataKeep);
  albedo = mix(albedo, seam, band(phase, 0.0, strataSeamWidth, phaseWidth) * strataKeep);

  vec2 depositP = vWorld.xz * depositFrequency;
  float depositNoise = fbm(depositP);
  float depositKeep = aliasFade(pixelSpan(depositP), depositAliasStart, depositAliasEnd) * depositContrast;
  float slopeGate = fadeRange(depositSlopeStart, depositSlopeEnd, slope);
  float pale = fadeRange(depositPaleStart, depositPaleEnd, depositNoise) * (1.0 - slopeGate);
  float dark = fadeRange(depositDarkStart, depositDarkEnd, depositNoise) * slopeGate;
  albedo = mix(albedo, crest, pale * depositKeep);
  albedo = mix(albedo, seam, dark * depositKeep);

  vec2 metreP = vWorld.xz * metreFrequency;
  float metreNoise = fbm(metreP);
  float metreKeep = aliasFade(pixelSpan(metreP), metreAliasStart, metreAliasEnd);
  metreKeep *= 1.0 - fadeRange(metreFadeStart, metreFadeEnd, viewDistance);
  albedo = mix(albedo, shoulder, (metreNoise - metreCenter) * metreContrast * metreKeep);
  vec2 streakP = vWorld.xz * metreStreakFrequency + vec2(40.0, 17.0);
  float streak = fadeRange(metreStreakStart, metreStreakEnd, fbm(streakP));
  float streakKeep = aliasFade(pixelSpan(streakP), metreAliasStart, metreAliasEnd) * metreKeep;
  albedo = mix(albedo, rust, streak * streakKeep);

  float rockWeight = fadeRange(slopeRockStart, slopeRockFull, slope);
  albedo = mix(albedo, rock, rockWeight);

  vec2 grainUv = vWorld.xz / grainMetres;
  vec4 grain = texture2D(grainMap, grainUv);
  float grainKeep = 1.0 - fadeRange(grainFadeStart, grainFadeEnd, viewDistance);
  grainKeep *= aliasFade(pixelSpan(grainUv), grainAliasStart, grainAliasEnd);
  float breaker = mix(0.7, 1.25, clamp(metreNoise, 0.0, 1.0));
  float albedoDelta = (grain.r - 0.5) * grainAlbedo * breaker * grainKeep;
  albedo *= 1.0 + albedoDelta;
  float warmth = (grain.g - 0.5) * grainWarmth * grainKeep;
  albedo = mix(albedo, albedo * shadeWarm, clamp(warmth, 0.0, 1.0));
  albedo = mix(albedo, albedo * shadeCool, clamp(-warmth, 0.0, 1.0));

  // Byte 128 is a flat texel. Slope is recovered with the authored scale.
  float nx = (grain.b * 255.0 - 128.0) / 127.0 * grainSlopeScale * grainNormal * grainKeep;
  float nz = (grain.a * 255.0 - 128.0) / 127.0 * grainSlopeScale * grainNormal * grainKeep;
  // World +X projected onto the geometric normal. cross(up, +X) is −Z, and the
  // grain's A channel is world +Z, so nz is applied against that bitangent.
  vec3 axisX = vec3(1.0, 0.0, 0.0);
  vec3 T = axisX - N0 * dot(N0, axisX);
  if (dot(T, T) < 1.0e-8) T = vec3(0.0, 0.0, 1.0);
  T = normalize(T);
  vec3 B = normalize(cross(N0, T));
  vec3 N = normalize(N0 + T * nx - B * nz);

  float apronAt = max(
    1.0 - fadeRange(apronRadius, apronRadius + apronSoftness, distance(vWorld.xz, apronHome)),
    1.0 - fadeRange(apronRadius, apronRadius + apronSoftness, distance(vWorld.xz, apronEnemy))
  );
  float apronFlat = 1.0 - fadeRange(apronSlopeLimit, apronSlopeLimit + apronSlopeSoft, slope);
  albedo = mix(albedo, ceramic, apronAt * apronFlat * apronStrength);

  float wrapNdL = clamp((dot(N, sunDirection) + sunWrap) / (1.0 + sunWrap), 0.0, 1.0);
  vec3 graded = albedo * mix(shadeCool, shadeWarm, wrapNdL);
  albedo = mix(albedo, graded, shadeGrade);

  float hemiWeight = clamp(N.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 hemiIrradiance = mix(fillGround, fillSky, hemiWeight) * fillIntensity;
  vec3 sunIrradiance = sunColor * sunIntensity * wrapNdL;
  vec3 lit = albedo * (sunIrradiance + hemiIrradiance) * RECIPROCAL_PI;

  gl_FragColor = vec4(lit, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`;

function buildUniforms(grainMap) {
  const uniforms = {
    grainMap: { value: grainMap },
    grainTexels: { value: GRAIN_SIZE },
    // Declared by fog_pars_fragment. The renderer writes the scene fog in here.
    fogColor: { value: new THREE.Color() },
    fogNear: { value: 1 },
    fogFar: { value: 2000 },
    sunDirection: { value: new THREE.Vector3(sunDirection().x, sunDirection().y, sunDirection().z) },
    sunColor: colorUniform(presentation.sun.color),
    sunIntensity: { value: presentation.sun.intensity },
    sunWrap: { value: presentation.sun.wrap },
    shadeGrade: { value: presentation.sun.shadeGrade },
    fillSky: colorUniform(presentation.fill.sky),
    fillGround: colorUniform(presentation.fill.ground),
    fillIntensity: { value: presentation.fill.intensity },
    apronHome: { value: new THREE.Vector2(bases.home.apron.x, bases.home.apron.z) },
    apronEnemy: { value: new THREE.Vector2(bases.enemy.apron.x, bases.enemy.apron.z) },
  };
  for (const [key, value] of Object.entries(presentation.ground)) {
    uniforms[key] = typeof value === 'string' ? colorUniform(value) : { value };
  }
  return uniforms;
}

function createGrainTexture() {
  const rgba = decodeGrain();
  const texture = new THREE.DataTexture(rgba, GRAIN_SIZE, GRAIN_SIZE, THREE.RGBAFormat);
  texture.name = 'Relay Valley grain';
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = presentation.ground.grainAnisotropy;
  texture.colorSpace = THREE.NoColorSpace;
  texture.flipY = false;
  texture.needsUpdate = true;
  return texture;
}

export function createGroundMaterial() {
  const material = new THREE.ShaderMaterial({
    name: 'Relay Valley ground',
    uniforms: buildUniforms(createGrainTexture()),
    vertexShader,
    fragmentShader,
    lights: false,
    fog: true,
  });
  // World XZ near ±2048. mediump ulps are metres wide and would crawl the grain.
  material.precision = 'highp';
  material.userData.role = 'ground';
  material.userData.grainSha256 = GRAIN_SHA256;
  material.userData.grainMetres = GRAIN_METRES;
  return material;
}

/** JSON-safe look readout. No grain pixels. */
export function groundDiagnostics() {
  const direction = sunDirection();
  const haze = presentation.haze;
  return {
    drawCallsAdded: 0,
    trianglesAdded: 0,
    grain: {
      size: GRAIN_SIZE,
      metres: presentation.ground.grainMetres,
      bytes: GRAIN_SIZE * GRAIN_SIZE * 4,
      anisotropy: presentation.ground.grainAnisotropy,
      sha256: GRAIN_SHA256,
    },
    haze: {
      color: haze.color,
      near: haze.near,
      far: haze.far,
      at600: hazeFactor(600),
      at1800: hazeFactor(1800),
      at3000: hazeFactor(3000),
      at4500: hazeFactor(4500),
    },
    sun: {
      color: presentation.sun.color,
      intensity: presentation.sun.intensity,
      elevationDegrees: presentation.sun.elevationDegrees,
      azimuthDegrees: presentation.sun.azimuthDegrees,
      wrap: presentation.sun.wrap,
      shadeGrade: presentation.sun.shadeGrade,
      direction,
    },
    fill: {
      sky: presentation.fill.sky,
      ground: presentation.fill.ground,
      intensity: presentation.fill.intensity,
    },
    ground: { ...presentation.ground },
  };
}

export { COLOR_KEYS, GRAIN_METRES };
