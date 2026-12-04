import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import * as THREE from '../public/vendor/three.module.js';
import { presentation, bases } from '../public/levels/relay-valley.js';
import {
  createGroundMaterial, groundDiagnostics, hazeFactor, sunDirection,
} from '../public/ground-material.js';
import { createTerrainView } from '../public/terrain-view.js';
import { addWorldArt } from '../public/world-art.js';
import {
  GRAIN_SIZE, GRAIN_METRES, GRAIN_SHA256, GRAIN_RGBA_BASE64,
} from '../public/textures/relay-valley-grain.js';
import {
  generateGrain, sampleGrain, decodePNG, GRAIN_SIZE as GEN_SIZE, GRAIN_METRES as GEN_METRES,
  NORMAL_SLOPE_SCALE,
} from '../tools/generate-ground-grain.mjs';

const HEX = /^#[0-9a-fA-F]{6}$/;

// Owner decision, 4 December 2026: match the Relay Valley paintings. The old
// strata, deposit and rust-streak keys are gone; colour now follows the landform.
const GROUND_COLORS = ['body', 'basin', 'crest', 'mauve', 'seam', 'rock', 'ceramic', 'shadeCool', 'shadeWarm', 'outside', 'air'];
const GROUND_NUMBERS = [
  'heightLow', 'heightHigh', 'heightLift', 'crestStrength', 'troughStrength', 'shapeSoft',
  'windAzimuthDegrees', 'windStrength', 'reliefLight', 'reliefCompress',
  'gradeStart', 'gradeFull', 'gradeDarken', 'slopeRockStart', 'slopeRockFull',
  'contourSpacing', 'contourWidth', 'contourContrast', 'contourFadeStart', 'contourFadeEnd',
  'contourWarpMetres', 'contourWarpFrequency', 'contourGradeStart', 'contourGradeEnd',
  'contourAliasStart', 'contourAliasEnd',
  'streakCellMetres', 'streakAcross', 'streakAlong', 'streakContrast', 'streakGradeStart', 'streakGradeEnd',
  'streakFadeStart', 'streakFadeEnd', 'streakAliasStart', 'streakAliasEnd',
  'patchFrequency', 'patchContrast', 'polishFrequency', 'polishContrast', 'polishAliasStart', 'polishAliasEnd',
  'grainMetres', 'grainFadeStart', 'grainFadeEnd', 'grainAlbedo', 'grainWarmth', 'grainNormal',
  'grainSlopeScale', 'grainAnisotropy', 'grainAliasStart', 'grainAliasEnd',
  'apronRadius', 'apronSoftness', 'apronStrength', 'apronSlopeLimit', 'apronSlopeSoft',
  'outsideStart', 'outsideEnd', 'outsideHaze', 'outsideRelief', 'airStart', 'airEnd', 'airStrength',
];

function rgb(hex) {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function hue(hex) {
  const [r, g, b] = rgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max === min) return 0;
  const d = max - min;
  let h;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}

function luminance(hex) {
  const [r, g, b] = rgb(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function rgbDistance(a, b) {
  const ca = rgb(a);
  const cb = rgb(b);
  return Math.hypot(ca[0] - cb[0], ca[1] - cb[1], ca[2] - cb[2]);
}

function angleDelta(a, b) {
  return ((a - b) % 360 + 540) % 360 - 180;
}

function assertLookTree(value, path) {
  if (typeof value === 'number') {
    assert.ok(Number.isFinite(value), path);
    return;
  }
  if (typeof value === 'string') {
    assert.match(value, HEX, path);
    return;
  }
  assert.equal(typeof value, 'object', path);
  assert.ok(value, path);
  for (const [key, child] of Object.entries(value)) assertLookTree(child, `${path}.${key}`);
}

test('grain generator is deterministic and tiles, including across zero', () => {
  const first = generateGrain();
  const second = generateGrain();
  assert.equal(first.length, GEN_SIZE * GEN_SIZE * 4);
  assert.deepEqual(first, second);
  const xs = [0, 1, 17, 64, 127, 200, -1, -3, -128];
  const ys = [0, 15, 64, 127, -1, 130, -64];
  for (const x of xs) {
    for (const y of ys) {
      assert.deepEqual(sampleGrain(x, y), sampleGrain(x + GEN_SIZE, y));
      assert.deepEqual(sampleGrain(x, y), sampleGrain(x - GEN_SIZE, y + GEN_SIZE));
      assert.deepEqual(sampleGrain(x, y), sampleGrain(x + GEN_SIZE * 3, y - GEN_SIZE * 2));
    }
  }
});

test('checked-in grain matches the generator, the png and the recorded hash', () => {
  const rgba = generateGrain();
  const sha256 = createHash('sha256').update(rgba).digest('hex');
  assert.equal(sha256, GRAIN_SHA256);
  assert.equal(GEN_SIZE, GRAIN_SIZE);
  assert.equal(GEN_METRES, GRAIN_METRES);
  const decoded = Uint8Array.from(atob(GRAIN_RGBA_BASE64), (char) => char.charCodeAt(0));
  assert.deepEqual(decoded, rgba);
  const png = readFileSync(new URL('../public/textures/relay-valley-grain.png', import.meta.url));
  const image = decodePNG(png);
  assert.equal(image.width, 128);
  assert.equal(image.height, 128);
  assert.deepEqual(image.rgba, rgba);
  const meta = JSON.parse(readFileSync(new URL('../public/textures/relay-valley-grain.json', import.meta.url), 'utf8'));
  assert.equal(meta.sha256, sha256);
  assert.equal(meta.size, 128);
  assert.equal(meta.metres, 2.4);
  assert.equal(meta.bytes, rgba.length);
});

test('grain has crust contrast and shallow normals, not cliffs', () => {
  const rgba = generateGrain();
  let rSum = 0;
  let rSumSq = 0;
  let bSum = 0;
  let aSum = 0;
  let rMin = 255;
  let rMax = 0;
  const count = rgba.length / 4;
  for (let i = 0; i < rgba.length; i += 4) {
    const r = rgba[i];
    const b = rgba[i + 2];
    const a = rgba[i + 3];
    rSum += r;
    rSumSq += r * r;
    bSum += b;
    aSum += a;
    rMin = Math.min(rMin, r);
    rMax = Math.max(rMax, r);
    assert.ok(b >= 80 && b <= 176, `normal x ${b}`);
    assert.ok(a >= 80 && a <= 176, `normal z ${a}`);
  }
  const rMean = rSum / count;
  const rStd = Math.sqrt(rSumSq / count - rMean * rMean);
  assert.ok(rMin < 100, `albedo min ${rMin}`);
  assert.ok(rMax > 145, `albedo max ${rMax}`);
  assert.ok(rMean > 110 && rMean < 130, `albedo mean ${rMean}`);
  assert.ok(rStd > 8 && rStd < 22, `albedo stddev ${rStd}`);
  assert.ok(bSum / count > 120 && bSum / count < 136);
  assert.ok(aSum / count > 120 && aSum / count < 136);
});

test('level presentation has a complete finite ground, sun, fill and linear haze', () => {
  for (const key of ['color', 'intensity', 'elevationDegrees', 'azimuthDegrees', 'wrap', 'shadeGrade', 'position']) {
    assert.ok(key in presentation.sun, key);
  }
  for (const key of ['x', 'y', 'z']) assert.ok(Number.isFinite(presentation.sun.position[key]));
  for (const key of ['sky', 'ground', 'intensity']) assert.ok(key in presentation.fill, key);
  for (const key of ['color', 'near', 'far']) assert.ok(key in presentation.haze, key);
  assert.equal(presentation.haze.density, undefined);
  assert.ok(presentation.haze.near >= 600);
  assert.ok(presentation.haze.far > presentation.haze.near);
  for (const key of GROUND_COLORS) {
    assert.equal(typeof presentation.ground[key], 'string', key);
    assert.match(presentation.ground[key], HEX);
  }
  for (const key of GROUND_NUMBERS) {
    assert.equal(typeof presentation.ground[key], 'number', key);
    assert.ok(Number.isFinite(presentation.ground[key]), key);
  }
  assert.deepEqual(
    Object.keys(presentation.ground).sort(),
    [...GROUND_COLORS, ...GROUND_NUMBERS].sort(),
  );
  assertLookTree(presentation.sun, 'sun');
  assertLookTree(presentation.fill, 'fill');
  assertLookTree(presentation.haze, 'haze');
  assertLookTree(presentation.ground, 'ground');
});

test('sun is low and raking across the valley, and the ground palette is violet, not red', () => {
  const position = presentation.sun.position;
  const distance = Math.hypot(position.x, position.y, position.z);
  const elevation = Math.asin(position.y / distance) * 180 / Math.PI;
  const azimuth = Math.atan2(position.z, position.x) * 180 / Math.PI;
  assert.ok(Math.abs(elevation - presentation.sun.elevationDegrees) < 0.05, elevation);
  assert.ok(Math.abs(angleDelta(azimuth, presentation.sun.azimuthDegrees)) < 0.05, azimuth);
  assert.ok(presentation.sun.elevationDegrees > 25 && presentation.sun.elevationDegrees < 36);
  // Across the base-to-base (X) axis, so both travel directions get side light.
  const across = Math.abs(Math.sin(presentation.sun.azimuthDegrees * Math.PI / 180));
  assert.ok(across > 0.5, `sun azimuth ${presentation.sun.azimuthDegrees} lights along the valley`);
  assert.ok(presentation.fill.intensity < presentation.sun.intensity * 0.35);
  const ground = presentation.ground;
  // Crests pale, troughs deep: the value range carries the landform.
  assert.ok(luminance(ground.crest) - luminance(ground.basin) > 120);
  assert.ok(luminance(ground.body) > luminance(ground.basin) + 40);
  assert.ok(rgbDistance(ground.basin, ground.crest) > 80);
  assert.ok(rgbDistance(ground.basin, presentation.haze.color) > 40);
  // Violet family from the paintings. No red or brick ground colour.
  for (const key of ['body', 'basin', 'mauve', 'seam', 'rock', 'outside']) {
    const h = hue(ground[key]);
    assert.ok(h > 230 && h < 330, `${key} hue ${h.toFixed(0)} is outside the violet family`);
  }
  // Out of bounds is greyer than the playable body.
  const sat = (hex) => { const c = rgb(hex); return Math.max(...c) - Math.min(...c); };
  assert.ok(sat(ground.outside) <= sat(ground.body), 'outside ground should be no more saturated than the body');
  assert.equal(ground.grainMetres, GRAIN_METRES);
  assert.equal(ground.grainSlopeScale, NORMAL_SLOPE_SCALE);
  assert.ok(ground.grainAnisotropy >= 1 && ground.grainAnisotropy <= 8);
  assert.ok(ground.grainNormal >= 0 && ground.grainNormal <= 1.5);
});

test('haze is clear through 600 m, light at the far base, and thick farther out', () => {
  assert.equal(hazeFactor(600), 0);
  assert.equal(hazeFactor(presentation.haze.near), 0);
  const atBase = hazeFactor(1800);
  assert.ok(atBase > 0.02 && atBase < 0.2, atBase);
  assert.ok(hazeFactor(3200) > 0.4);
  assert.ok(hazeFactor(presentation.haze.far) === 1);
});

test('ground material uploads every look parameter and does not scroll the grain', () => {
  const material = createGroundMaterial();
  assert.equal(material.precision, 'highp');
  assert.equal(material.lights, false);
  assert.equal(material.fog, true);
  assert.equal(material.name, 'Relay Valley ground');
  for (const [key, value] of Object.entries(presentation.ground)) {
    const uniform = material.uniforms[key];
    assert.ok(uniform, key);
    if (typeof value === 'string') {
      assert.equal(uniform.value.getHexString(), new THREE.Color(value).getHexString());
      assert.match(material.fragmentShader, new RegExp(`uniform vec3 ${key};`));
    } else {
      assert.equal(uniform.value, value);
      assert.match(material.fragmentShader, new RegExp(`uniform float ${key};`));
    }
  }
  for (const key of ['sunColor', 'fillSky', 'fillGround']) {
    assert.equal(material.uniforms[key].value.isColor, true);
  }
  assert.equal(material.uniforms.sunIntensity.value, presentation.sun.intensity);
  assert.equal(material.uniforms.sunWrap.value, presentation.sun.wrap);
  assert.equal(material.uniforms.shadeGrade.value, presentation.sun.shadeGrade);
  assert.equal(material.uniforms.fillIntensity.value, presentation.fill.intensity);
  const direction = material.uniforms.sunDirection.value;
  const expected = sunDirection();
  assert.ok(Math.abs(direction.x - expected.x) < 1e-6);
  assert.ok(Math.abs(direction.y - expected.y) < 1e-6);
  assert.ok(Math.abs(direction.z - expected.z) < 1e-6);
  assert.ok(Math.abs(direction.length() - 1) < 1e-6);
  assert.equal(material.uniforms.apronHome.value.x, bases.home.apron.x);
  assert.equal(material.uniforms.apronHome.value.y, bases.home.apron.z);
  assert.equal(material.uniforms.apronEnemy.value.x, bases.enemy.apron.x);
  assert.equal(material.uniforms.apronEnemy.value.y, bases.enemy.apron.z);
  assert.equal(bases.enemy.apron.x, -bases.home.apron.x);
  const grain = material.uniforms.grainMap.value;
  assert.equal(grain.image.width, 128);
  assert.equal(grain.image.height, 128);
  assert.equal(grain.image.data.length, 65536);
  assert.equal(grain.wrapS, THREE.RepeatWrapping);
  assert.equal(grain.wrapT, THREE.RepeatWrapping);
  assert.equal(grain.minFilter, THREE.LinearMipmapLinearFilter);
  assert.equal(grain.magFilter, THREE.LinearFilter);
  assert.equal(grain.generateMipmaps, true);
  assert.equal(grain.anisotropy, presentation.ground.grainAnisotropy);
  assert.equal(grain.colorSpace, THREE.NoColorSpace);
  assert.equal(grain.flipY, false);
  const fragment = material.fragmentShader;
  const vertex = material.vertexShader;
  assert.match(fragment, /vWorld\.xz \/ grainMetres/);
  assert.match(fragment, /length\(vWorld - cameraPosition\)/);
  assert.equal((fragment.match(/cameraPosition/g) || []).length, 1);
  assert.doesNotMatch(fragment, /uTime/);
  assert.doesNotMatch(vertex, /uTime/);
  assert.match(fragment, /RECIPROCAL_PI/);
  assert.match(fragment, /N0 \+ T \* nx - B \* nz/);
  // Colour follows the landform attribute, and out of bounds is keyed to the mission square.
  assert.match(vertex, /attribute float shape;/);
  assert.match(fragment, /vShape/);
  assert.match(fragment, /missionHalf/);
  assert.match(fragment, /fallStreaks\(vWorld\.xz, down\)/);
  assert.equal(material.uniforms.missionHalf.value, 1536);
  assert.doesNotMatch(fragment, /\brust\b/);
  assert.match(fragment, /#include <fog_fragment>/);
  assert.match(fragment, /#include <tonemapping_fragment>/);
  assert.match(fragment, /#include <colorspace_fragment>/);
  assert.match(fragment, /#include <logdepthbuf_fragment>/);
  assert.match(vertex, /vec4 mvPosition = viewMatrix \* worldPosition;/);
  assert.match(vertex, /#include <fog_vertex>/);
  const diagnostics = groundDiagnostics();
  assert.equal(diagnostics.drawCallsAdded, 0);
  assert.equal(diagnostics.trianglesAdded, 0);
  assert.equal(diagnostics.grain.bytes, 65536);
  assert.equal(diagnostics.grain.sha256, GRAIN_SHA256);
  assert.equal(diagnostics.haze.at600, 0);
  assert.ok(diagnostics.haze.at1800 > 0.02 && diagnostics.haze.at1800 < 0.2);
  assert.equal(JSON.stringify(diagnostics).includes('GRAIN_RGBA'), false);
});

test('an upward normal maps grain +Z to world +Z', () => {
  // Independent of the shader string: cross(up, +X) is −Z in this frame,
  // so the shader must apply nz against that bitangent.
  const N = { x: 0, y: 1, z: 0 };
  const T = { x: 1, y: 0, z: 0 };
  const B = {
    x: N.y * T.z - N.z * T.y,
    y: N.z * T.x - N.x * T.z,
    z: N.x * T.y - N.y * T.x,
  };
  assert.deepEqual(B, { x: 0, y: 0, z: -1 });
  const nz = 0.1;
  const worldZ = -B.z * nz;
  assert.ok(worldZ > 0);
});

test('terrain chunks share the ground material and carry no vertex colour', () => {
  assert.throws(() => createTerrainView(new THREE.Scene()), /ground material/);
  const scene = new THREE.Scene();
  const material = createGroundMaterial();
  const view = createTerrainView(scene, material);
  view.update(-900, 0, 0);
  const terrain = scene.getObjectByName('Terrain chunks');
  assert.ok(terrain.children.length > 0);
  assert.ok(terrain.children.length < 40);
  for (const mesh of terrain.children) {
    assert.equal(mesh.material, material);
    assert.equal(mesh.geometry.getAttribute('color'), undefined);
    const shape = mesh.geometry.getAttribute('shape');
    assert.ok(shape, 'terrain carries the landform attribute');
    assert.equal(shape.count, mesh.geometry.getAttribute('position').count);
    assert.ok(mesh.geometry.getAttribute('position'));
    assert.ok(mesh.geometry.getAttribute('normal'));
    assert.equal(mesh.frustumCulled, false);
  }
  const stats = view.stats();
  assert.ok(stats.triangles > 0);
  assert.ok(stats.triangles <= 350000);
  assert.equal(stats.drawCalls, terrain.children.length);
});

test('scene haze is linear fog taken from the level', () => {
  const scene = new THREE.Scene();
  addWorldArt(scene, { worldSize: 4096, heightAt: () => 55 });
  assert.equal(scene.fog.isFog, true);
  assert.notEqual(scene.fog.isFogExp2, true);
  assert.equal(scene.fog.near, presentation.haze.near);
  assert.equal(scene.fog.far, presentation.haze.far);
  assert.equal(scene.background.getHexString(), new THREE.Color(presentation.haze.color).getHexString());
  const sun = scene.children.find((child) => child.isDirectionalLight);
  const fill = scene.children.find((child) => child.isHemisphereLight);
  assert.equal(sun.intensity, presentation.sun.intensity);
  assert.equal(fill.intensity, presentation.fill.intensity);
  // HemisphereLight copies Object3D.DEFAULT_UP. World-art leaves that, so the sky colour stays on +Y.
  assert.equal(fill.position.x, 0);
  assert.equal(fill.position.y, 1);
  assert.equal(fill.position.z, 0);
});

test('the landform field marks crests positive and troughs negative, within -1..1', async () => {
  const { shapeField } = await import('../public/terrain-chunks.js');
  const { sampleGrid, GRID_POINTS } = await import('../public/terrain.js');
  const field = shapeField();
  assert.equal(field.length, GRID_POINTS * GRID_POINTS);
  let min = 1;
  let max = -1;
  for (let i = 0; i < field.length; i += 97) {
    assert.ok(Number.isFinite(field[i]));
    min = Math.min(min, field[i]);
    max = Math.max(max, field[i]);
  }
  assert.ok(min >= -1 && max <= 1);
  assert.ok(min < -0.5 && max > 0.5, `field spans ${min}..${max}`);
  // The home pad (a raised shelf above the bowl) reads as a crest, the bowl floor east of it as a trough.
  const index = (x, z) => {
    const i = Math.round((x + 2048) / 4);
    const j = Math.round((z + 2048) / 4);
    assert.ok(Math.abs(sampleGrid(i, j).x - x) < 4);
    return j * GRID_POINTS + i;
  };
  const rim = field[index(-800, 0)];
  const pad = field[index(-900, 0)];
  assert.ok(Math.max(rim, pad) > 0, `pad/rim ${pad} ${rim}`);
});

test('the backdrop ridges share the ground light and keep their own layer colour', () => {
  const material = createGroundMaterial({ backdrop: true });
  assert.equal(material.defines.BACKDROP, 1);
  assert.equal(material.vertexColors, true);
  assert.equal(material.fog, true);
  assert.match(material.vertexShader, /#ifndef BACKDROP\nattribute float shape;/);
  assert.equal(material.userData.role, 'backdrop');
});
