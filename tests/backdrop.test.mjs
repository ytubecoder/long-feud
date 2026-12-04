import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../public/vendor/three.module.js';
import { presentation } from '../public/levels/relay-valley.js';
import { heightAt, WORLD_SIZE } from '../public/terrain.js';
import { BACKDROP_BUDGET, addBackdrop, buildBackdrop } from '../public/backdrop.js';
import { addWorldArt } from '../public/world-art.js';

function build() {
  return buildBackdrop({
    worldSize: WORLD_SIZE,
    heightAt,
    recipe: presentation.backdrop,
    sunPosition: presentation.sun.position,
  });
}

function sameArray(left, right, label) {
  assert.equal(left.length, right.length, label);
  for (let i = 0; i < left.length; i++) {
    if (left[i] !== right[i]) assert.fail(`${label} differs at ${i}: ${left[i]} vs ${right[i]}`);
  }
}

function eachTriangle(geometry, visit) {
  const position = geometry.attributes.position.array;
  const index = geometry.index ? geometry.index.array : null;
  const count = index ? index.length : position.length / 3;
  for (let triangle = 0; triangle < count; triangle += 3) {
    const a = index ? index[triangle] : triangle;
    const b = index ? index[triangle + 1] : triangle + 1;
    const c = index ? index[triangle + 2] : triangle + 2;
    visit(position, a, b, c);
  }
}

/** A triangle is outside the square when it lies in one outer half-plane. */
function triangleOutside(position, a, b, c, half) {
  const eps = 1e-3;
  const ax = position[a * 3];
  const az = position[a * 3 + 2];
  const bx = position[b * 3];
  const bz = position[b * 3 + 2];
  const cx = position[c * 3];
  const cz = position[c * 3 + 2];
  const east = ax >= half - eps && bx >= half - eps && cx >= half - eps;
  const west = ax <= -half + eps && bx <= -half + eps && cx <= -half + eps;
  const north = az >= half - eps && bz >= half - eps && cz >= half - eps;
  const south = az <= -half + eps && bz <= -half + eps && cz <= -half + eps;
  return east || west || north || south;
}

test('backdrop recipe builds the same geometry twice and stays in budget', () => {
  const first = build();
  const second = build();
  assert.equal(first.stats.triangles, second.stats.triangles);
  assert.equal(first.stats.drawCalls, 5);
  assert.ok(first.stats.triangles <= BACKDROP_BUDGET);
  assert.ok(first.stats.triangles <= presentation.backdrop.budget);
  assert.ok(first.stats.triangles > 20000);
  sameArray(first.ridges.attributes.position.array, second.ridges.attributes.position.array, 'ridges');
  sameArray(first.shell.attributes.position.array, second.shell.attributes.position.array, 'shell');
  sameArray(first.structure.attributes.position.array, second.structure.attributes.position.array, 'structure');
  sameArray(first.lights.attributes.position.array, second.lights.attributes.position.array, 'lights');
  for (const geometry of [first.ridges, first.shell, first.structure, first.lights]) {
    const position = geometry.attributes.position.array;
    const normal = geometry.attributes.normal.array;
    for (let i = 0; i < position.length; i++) assert.ok(Number.isFinite(position[i]));
    for (let i = 0; i < normal.length; i++) assert.ok(Number.isFinite(normal[i]));
  }
  console.log(`backdrop-stats ${JSON.stringify(first.stats)}`);
});

test('ridge, shell, structure and lights stay outside the terrain square', () => {
  const built = build();
  const half = WORLD_SIZE / 2;
  for (const [label, geometry] of [
    ['ridge', built.ridges],
    ['shell', built.shell],
    ['structure', built.structure],
    ['lights', built.lights],
  ]) {
    let triangles = 0;
    eachTriangle(geometry, (position, a, b, c) => {
      triangles += 1;
      assert.ok(triangleOutside(position, a, b, c, half), `${label} triangle enters the terrain square`);
    });
    assert.ok(triangles > 0, label);
  }
  // The sky is a camera-centred dome. It covers the square on purpose.
  assert.equal(built.sky.userData.role, 'sky');
  assert.equal(built.sky.userData.solid, false);
  assert.ok(built.stats.worksClearanceMetres > 100);
  assert.ok(built.stats.perimeterClearanceMetres < 1e-3);
  assert.ok(built.bounds.quiet.minX > half);
  assert.ok(built.bounds.minor.maxX < -half);
  assert.ok(built.stats.quietWorksTriangles > built.stats.minorWorksTriangles);
});

test('the near ridge sits on the terrain perimeter with a flat join', () => {
  const built = build();
  const half = WORLD_SIZE / 2;
  const position = built.ridges.attributes.position;
  const around = built.near.around;
  assert.equal(around, 4 * (built.near.sideSteps + presentation.backdrop.ridges[0].cornerSteps));
  let gap = 0;
  for (let i = 0; i < around; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const chebyshev = Math.max(Math.abs(x), Math.abs(z));
    assert.ok(Math.abs(chebyshev - half) < 1e-3, `seam vertex ${i} is ${chebyshev}`);
    gap = Math.max(gap, Math.abs(y - heightAt(x, z)));
  }
  assert.ok(gap < 1e-3, `seam gap ${gap}`);
  assert.ok(built.stats.nearJoinDegrees < 4);
});

test('the east slope faces the valley and solid parts keep outward normals', () => {
  const built = build();
  const half = WORLD_SIZE / 2;
  const position = built.ridges.attributes.position;
  const normal = built.ridges.attributes.normal;
  let rising = null;
  for (let i = 0; i < position.count; i++) {
    const outward = position.getX(i) - half;
    if (outward > 680 && outward < 780 && Math.abs(position.getZ(i)) < 40) {
      rising = { nx: normal.getX(i), ny: normal.getY(i) };
      break;
    }
  }
  assert.ok(rising, 'no sample on the east hump');
  assert.ok(rising.nx < -0.2, `east normal.x ${rising.nx}`);
  assert.ok(rising.ny > 0.5, `east normal.y ${rising.ny}`);

  const minor = presentation.backdrop.minorWorks;
  const center = {
    x: -half - (minor.outward + minor.depth - minor.mast.depth),
    y: built.stats.minorBounds.maxY - minor.mast.height / 2,
    z: minor.along,
  };
  const shellPosition = built.shell.attributes.position.array;
  const shellNormal = built.shell.attributes.normal.array;
  let mastFaces = 0;
  for (let i = 0; i < shellPosition.length; i += 9) {
    const cx = (shellPosition[i] + shellPosition[i + 3] + shellPosition[i + 6]) / 3;
    const cy = (shellPosition[i + 1] + shellPosition[i + 4] + shellPosition[i + 7]) / 3;
    const cz = (shellPosition[i + 2] + shellPosition[i + 5] + shellPosition[i + 8]) / 3;
    if (Math.hypot(cx - center.x, cy - center.y, cz - center.z) > 50) continue;
    mastFaces += 1;
    const dot = shellNormal[i] * (cx - center.x)
      + shellNormal[i + 1] * (cy - center.y)
      + shellNormal[i + 2] * (cz - center.z);
    assert.ok(dot > 0.2, `west mast face points inward (${dot})`);
  }
  assert.equal(mastFaces, 12);
  let downward = 0;
  for (let i = 1; i < shellNormal.length; i += 3) {
    if (shellNormal[i] < -0.8) downward += 1;
  }
  assert.ok(downward > 20);
});

test('from the valley the far crest clears the middle crest, which clears the near crest', () => {
  const built = build();
  const half = WORLD_SIZE / 2;
  const position = built.ridges.attributes.position.array;
  const bands = [
    [0, 980, 'near'],
    [1080, 1840, 'mid'],
    [1960, 2860, 'far'],
  ];
  const peak = { near: -99, mid: -99, far: -99 };
  const eyeY = 40;
  const limit = Math.cos(35 * Math.PI / 180);
  for (let i = 0; i < position.length; i += 3) {
    const x = position[i];
    const y = position[i + 1];
    const z = position[i + 2];
    const horizontal = Math.hypot(x, z);
    if (horizontal < 1 || x / horizontal < limit) continue;
    const outward = Math.max(Math.abs(x), Math.abs(z)) - half;
    const band = bands.find((entry) => outward >= entry[0] && outward <= entry[1]);
    if (!band) continue;
    const elevation = Math.atan2(y - eyeY, horizontal) * 180 / Math.PI;
    if (elevation > peak[band[2]]) peak[band[2]] = elevation;
  }
  assert.ok(peak.mid > peak.near + 0.5, JSON.stringify(peak));
  assert.ok(peak.far > peak.mid + 0.5, JSON.stringify(peak));
});

test('the sky shader follows the recipe and does not use scene fog', () => {
  const built = build();
  const material = built.sky.material;
  assert.equal(material.fog, false);
  assert.equal(material.depthWrite, false);
  assert.equal(material.side, THREE.BackSide);
  assert.match(material.fragmentShader, /uCloudFrequency/);
  assert.match(material.fragmentShader, /uSunPower/);
  assert.match(material.fragmentShader, /tonemapping_fragment/);
  assert.match(material.vertexShader, /logdepthbuf_vertex/);
  const sun = new THREE.Vector3(
    presentation.sun.position.x,
    presentation.sun.position.y,
    presentation.sun.position.z,
  ).normalize();
  const direction = material.uniforms.uSunDirection.value;
  assert.ok(Math.abs(direction.x - sun.x) < 1e-6);
  assert.ok(Math.abs(direction.y - sun.y) < 1e-6);
  assert.ok(Math.abs(direction.z - sun.z) < 1e-6);
  const horizon = new THREE.Color(presentation.haze.color);
  assert.equal(material.uniforms.uHorizon.value.getHexString(), horizon.getHexString());
  const scene = new THREE.Scene();
  const added = addBackdrop(scene, { worldSize: WORLD_SIZE, heightAt });
  added.sky.position.set(3, 4, 5);
  assert.equal(added.sky.position.y, 4);
  assert.equal(added.group.children.length, 4);
  assert.equal(added.group.userData.solid, false);
  assert.equal(added.stats().drawCalls, 5);
});

test('world art keeps the lights and fog and no longer builds the placeholder ridge', () => {
  const scene = new THREE.Scene();
  const world = addWorldArt(scene, { worldSize: WORLD_SIZE, heightAt });
  // Stage 2 made the haze linear so the nearest 600 m stays clear.
  assert.equal(scene.fog.isFog, true);
  assert.equal(scene.fog.near, presentation.haze.near);
  assert.equal(scene.fog.far, presentation.haze.far);
  const haze = new THREE.Color(presentation.haze.color);
  assert.equal(scene.fog.color.getHexString(), haze.getHexString());
  assert.equal(scene.background.getHexString(), haze.getHexString());
  const lights = scene.children.filter((child) => child.isLight);
  assert.equal(lights.length, 2);
  assert.equal(world.sky.userData.role, 'sky');
  assert.equal(world.backdrop.stats().drawCalls, 5);
  const names = [];
  scene.traverse((object) => names.push(object.name));
  assert.equal(names.some((name) => /placeholder|remote relay/i.test(name)), false);
  assert.ok(names.some((name) => name.startsWith('Backdrop ridges')));
  assert.ok(names.some((name) => name.startsWith('Low warm frontier sun')));
});

test('the sky bakes small seamless maps for cloud and far ranges, and the horizon is the fog colour', async () => {
  const { bakeCloudMap, bakeMountainMap, CLOUD_MAP_SIZE, MOUNTAIN_MAP_WIDTH } = await import('../public/backdrop.js');
  const sky = presentation.backdrop.sky;
  // Owner decision, 4 December 2026: two to four far ranges drawn in the dome.
  assert.ok(sky.mountains.length >= 2 && sky.mountains.length <= 4);
  for (const range of sky.mountains) {
    assert.ok(range.peak > range.base && range.base >= 0 && range.peak < 0.25);
  }
  assert.ok(CLOUD_MAP_SIZE.width <= 1024 && CLOUD_MAP_SIZE.height <= 1024);
  assert.ok(MOUNTAIN_MAP_WIDTH <= 1024);
  const clouds = bakeCloudMap(sky);
  assert.deepEqual(bakeCloudMap(sky).data, clouds.data);
  const ranges = bakeMountainMap(sky.mountains);
  // The first and last texel are neighbours on the horizon circle: no seam.
  for (let layer = 0; layer < sky.mountains.length; layer++) {
    const first = ranges.data[layer];
    const last = ranges.data[(ranges.width - 1) * 4 + layer];
    assert.ok(Math.abs(first - last) < 40, `range ${layer} seam ${first} vs ${last}`);
  }
  const built = build();
  const material = built.sky.material;
  assert.equal(material.uniforms.uCloudMap.value.image.width, CLOUD_MAP_SIZE.width);
  assert.equal(material.uniforms.uMountainMap.value.generateMipmaps, false);
  assert.equal(material.defines.MOUNTAIN_LAYERS, sky.mountains.length);
  assert.equal(sky.horizon, presentation.haze.color);
  assert.equal(presentation.backdrop.haze, presentation.haze.color);
});
