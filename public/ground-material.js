/**
 * Relay Valley ground. One ShaderMaterial for every terrain chunk.
 *
 * Owner decision, 4 December 2026: match the Relay Valley paintings. Colour
 * comes from the landform, not from a noise pattern. The per-vertex `shape`
 * attribute (crest positive, trough negative, from the full-resolution
 * heights) whitens crests and sinks troughs into plum. Slope direction reads
 * from a warm key and cool shade lit through a relief-exaggerated normal; the
 * exaggeration is lighting only and never touches contact. Steeper faces
 * carry denser contour striations and fall-line streaks, so "downhill is that
 * way, this face is fast" reads at speed. All patterns are anchored to world
 * position and nothing scrolls with the camera.
 *
 * Beyond the mission boundary the teaching layer fades, the colour greys and
 * the haze thickens, so the ground there reads as the same world but not
 * for you.
 *
 * Lighting is Lambert divided by pi, the same factor MeshStandard uses, so
 * the apron sits in the same exposure as the capture pad. Aerial perspective
 * toward a cool lavender runs before the scene fog, which then takes the far
 * valley to the horizon colour.
 */
import * as THREE from './vendor/three.module.js';
import { presentation, bases, mission } from './levels/relay-valley.js';
import { GRAIN_SIZE, GRAIN_METRES, GRAIN_SHA256, GRAIN_RGBA_BASE64 } from './textures/relay-valley-grain.js';

const COLOR_KEYS = ['body', 'basin', 'crest', 'mauve', 'seam', 'rock', 'ceramic', 'shadeCool', 'shadeWarm', 'outside', 'air'];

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

/** Unit XZ vector the wind blows from, read from windAzimuthDegrees (0 east, 90 north). */
export function windDirection(ground = presentation.ground) {
  const radians = ground.windAzimuthDegrees * Math.PI / 180;
  return { x: Math.cos(radians), z: Math.sin(radians) };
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
    'uniform vec2 windFrom;',
    'uniform float missionHalf;',
  );
  return lines.join('\n');
}

const vertexShader = /* glsl */ `
#ifndef BACKDROP
attribute float shape;
#endif
varying vec3 vWorld;
varying vec3 vNormal;
varying float vShape;
varying vec3 vTint;
#include <common>
#include <logdepthbuf_pars_vertex>
#include <fog_pars_vertex>
void main() {
  vec4 worldPosition = modelMatrix * vec4(position, 1.0);
  vWorld = worldPosition.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
#ifdef BACKDROP
  vShape = 0.0;
  vTint = color;
#else
  vShape = shape;
  vTint = vec3(1.0);
#endif
  vec4 mvPosition = viewMatrix * worldPosition;
  gl_Position = projectionMatrix * mvPosition;
  #include <logdepthbuf_vertex>
  #include <fog_vertex>
}
`;

const fragmentShader = /* glsl */ `
varying vec3 vWorld;
varying vec3 vNormal;
varying float vShape;
varying vec3 vTint;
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

float pixelSpan(vec2 p) {
  return length(fwidth(p));
}

// Streaks that run down the fall line. Four world cells each lay the same
// stretched noise in the fragment's own downhill frame around the cell
// centre, then blend bilinearly. Offsets stay inside two cells, so the frame
// turning across a bowl bends the streaks instead of shearing them.
float fallStreaks(vec2 p, vec2 down) {
  vec2 across = vec2(-down.y, down.x);
  vec2 g = p / streakCellMetres - 0.5;
  vec2 base = floor(g);
  vec2 f = fract(g);
  f = f * f * (3.0 - 2.0 * f);
  float sum = 0.0;
  for (int k = 0; k < 4; k++) {
    vec2 o = vec2(float(k - (k / 2) * 2), float(k / 2));
    vec2 centre = (base + o + 0.5) * streakCellMetres;
    vec2 local = p - centre;
    vec2 q = vec2(dot(local, across) * streakAcross, dot(local, down) * streakAlong);
    q += hash12(base + o) * 37.0;
    float n = valueNoise(q);
    float w = (o.x > 0.5 ? f.x : 1.0 - f.x) * (o.y > 0.5 ? f.y : 1.0 - f.y);
    sum += n * w;
  }
  return sum;
}

void main() {
  #include <logdepthbuf_fragment>

  vec3 N0 = normalize(vNormal);
  float slope = clamp(1.0 - N0.y, 0.0, 1.0);
  // Tangent of the slope angle. The valley lies between 0 and 0.25.
  float grade = length(N0.xz) / max(N0.y, 0.05);
  vec2 down = grade > 1.0e-4 ? -normalize(N0.xz) : vec2(0.0, 1.0);
  // View distance only. Not added to any texture coordinate.
  float viewDistance = length(vWorld - cameraPosition);

  // Out of bounds: 0 inside the mission square, 1 well past the grid.
  float outsideBy = max(abs(vWorld.x), abs(vWorld.z)) - missionHalf;
  float outsideT = fadeRange(outsideStart, outsideEnd, outsideBy);
  float teach = 1.0 - outsideT;

#ifdef BACKDROP
  // Backdrop ridges carry their own hazed layer colour and skip the teaching
  // layer, the grain and the apron: none of it reaches that far.
  vec3 albedo = vTint;
  vec3 N = N0;
#else
  // Broad colour: lavender body, a little paler with height.
  float heightT = fadeRange(heightLow, heightHigh, vWorld.y);
  vec3 albedo = mix(body, crest, heightT * heightLift);
  // Very broad warm-mauve and cool-lavender regions, low contrast.
  float patchN = fbm(vWorld.xz * patchFrequency);
  albedo = mix(albedo, mauve, fadeRange(0.3, 0.6, patchN) * patchContrast);

  // Landform: crests pale and wind-polished, troughs deep plum.
  float crestW = fadeRange(shapeSoft, 1.0, vShape);
  float troughW = fadeRange(-shapeSoft, -1.0, vShape);
  // Windward shoulders polish paler; lee sides keep their colour.
  float windward = clamp(dot(-down, windFrom), 0.0, 1.0) * fadeRange(0.01, 0.08, grade);
  float pale = clamp(crestW * crestStrength + windward * windStrength, 0.0, 1.0) * teach;
  vec2 polishP = vWorld.xz * polishFrequency;
  float polishKeep = aliasFade(pixelSpan(polishP), polishAliasStart, polishAliasEnd);
  if (pale > 0.001) {
    float polishN = mix(0.5, fadeRange(0.25, 0.6, fbm(polishP)), polishKeep);
    albedo = mix(albedo, crest, pale * mix(1.0 - polishContrast, 1.0, polishN));
  }
  albedo = mix(albedo, basin, troughW * troughStrength * teach);

  // Steeper faces darken a touch: a fast face reads as a deeper tone.
  float steep = fadeRange(gradeStart, gradeFull, grade);
  albedo *= 1.0 - steep * gradeDarken * teach;

  // Contour striations: iso-height lines, faded on flats, denser on steeper faces.
  // fwidth runs outside the branch so every pixel of a quad agrees.
  float levelSpan = fwidth(vWorld.y / max(contourSpacing, 1.0e-3));
  float contourKeep = aliasFade(levelSpan, contourAliasStart, contourAliasEnd);
  contourKeep *= fadeRange(contourGradeStart, contourGradeEnd, grade) * teach;
  contourKeep *= 1.0 - fadeRange(contourFadeStart, contourFadeEnd, viewDistance);
  if (contourKeep > 0.001) {
    float contourNoise = fbm(vWorld.xz * contourWarpFrequency);
    float contourWarp = (contourNoise - 0.4375) * 2.0 * contourWarpMetres;
    float level = (vWorld.y + contourWarp) / max(contourSpacing, 1.0e-3);
    float lineD = abs(fract(level) - 0.5) * 2.0;
    float lineW = max(contourWidth, levelSpan);
    float line = 1.0 - fadeRange(lineW * 0.25, lineW, 1.0 - lineD);
    // Striations come and go in drifts, like wind-cut layers, not a survey map.
    contourKeep *= fadeRange(0.3, 0.52, contourNoise);
    albedo = mix(albedo, seam, line * contourContrast * contourKeep);
    albedo = mix(albedo, crest, (1.0 - line) * fadeRange(0.55, 1.0, fract(level)) * contourContrast * 0.6 * contourKeep);
  }

  // Fall-line streaks: speed cues that run with the slope.
  float streakKeep = fadeRange(streakGradeStart, streakGradeEnd, grade);
  streakKeep *= 1.0 - fadeRange(streakFadeStart, streakFadeEnd, viewDistance);
  streakKeep *= aliasFade(pixelSpan(vWorld.xz * streakAcross), streakAliasStart, streakAliasEnd) * teach;
  if (streakKeep > 0.001) {
    float s = (fallStreaks(vWorld.xz, down) - 0.5) * 2.0;
    albedo = mix(albedo, s > 0.0 ? crest : seam, abs(s) * streakContrast * streakKeep);
  }

  float rockWeight = fadeRange(slopeRockStart, slopeRockFull, slope);
  albedo = mix(albedo, rock, rockWeight);

  // Out of bounds: the same mineral, greyed and without the teaching layer.
  albedo = mix(albedo, outside, outsideT * 0.7);

  vec2 grainUv = vWorld.xz / grainMetres;
  vec4 grain = texture2D(grainMap, grainUv);
  float grainKeep = 1.0 - fadeRange(grainFadeStart, grainFadeEnd, viewDistance);
  grainKeep *= aliasFade(pixelSpan(grainUv), grainAliasStart, grainAliasEnd);
  float albedoDelta = (grain.r - 0.5) * grainAlbedo * grainKeep;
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
#endif
  // Lighting normal: the valley's gentle relief, exaggerated so slope
  // direction reads at a glance. Drawing only; it relaxes out of bounds.
  // Gentle slopes are exaggerated most; steep faces stay believable.
  float relief = max(1.0, reliefLight / (1.0 + grade * reliefLight * reliefCompress));
  relief = mix(relief, relief * outsideRelief, outsideT);
  vec3 NL = normalize(vec3(N.x * relief, N.y, N.z * relief));

  float wrapNdL = clamp((dot(NL, sunDirection) + sunWrap) / (1.0 + sunWrap), 0.0, 1.0);
  vec3 graded = albedo * mix(shadeCool, shadeWarm, wrapNdL);
  albedo = mix(albedo, graded, shadeGrade);

  float hemiWeight = clamp(NL.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 hemiIrradiance = mix(fillGround, fillSky, hemiWeight) * fillIntensity;
  vec3 sunIrradiance = sunColor * sunIntensity * wrapNdL;
  vec3 lit = albedo * (sunIrradiance + hemiIrradiance) * RECIPROCAL_PI;

  // Aerial perspective: distance cools and lifts toward lavender air, and
  // out-of-bounds ground takes extra haze.
  float airT = fadeRange(airStart, airEnd, viewDistance);
  float airAmount = clamp(airT * airStrength + outsideT * outsideHaze, 0.0, 1.0);
  lit = mix(lit, air * 0.62, airAmount);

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
    windFrom: { value: new THREE.Vector2(windDirection().x, windDirection().z) },
    missionHalf: { value: mission.halfExtent },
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

/**
 * `backdrop: true` is the same light for the unreachable ridges beyond the
 * terrain square: vertex colours are the albedo, there is no `shape`
 * attribute, and nothing teaches. Sharing the light hides the seam where the
 * terrain edge meets the first ridge.
 */
export function createGroundMaterial({ backdrop = false } = {}) {
  const material = new THREE.ShaderMaterial({
    name: backdrop ? 'Relay Valley backdrop ridges' : 'Relay Valley ground',
    uniforms: buildUniforms(createGrainTexture()),
    vertexShader,
    fragmentShader,
    lights: false,
    fog: true,
    vertexColors: backdrop,
  });
  if (backdrop) material.defines = { BACKDROP: 1 };
  // World XZ near ±2048. mediump ulps are metres wide and would crawl the grain.
  material.precision = 'highp';
  material.userData.role = backdrop ? 'backdrop' : 'ground';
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
