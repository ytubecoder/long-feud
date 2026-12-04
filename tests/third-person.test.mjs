import test from 'node:test';
import assert from 'node:assert/strict';
import {
  THIRD_PERSON, boomPoint, clearDistance, nextView, stepBoom, thirdPersonCamera, viewDirection,
} from '../public/third-person.js';
import { aimFromAngles, sweepProjectile } from '../public/combat.js';
import { createBindingMap, controlGridText, desktopHintText } from '../public/ui/controller.js';
import { defaultPreferences, sanitizePreferences } from '../public/ui/preferences.js';
import { createSuitFigure } from '../public/suit-figure.js';
import { createPlayer } from '../public/physics.js';

const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, `${a} vs ${b}`);

test('Tribes 1 boom: 4 m behind the eye on the view ray, same pitch', () => {
  assert.equal(THIRD_PERSON.distance, 4);
  assert.equal(THIRD_PERSON.slideSpeed, 15);
  for (const [yaw, pitch] of [[0, 0], [-Math.PI / 2, 0.4], [2, -1.1]]) {
    const d = viewDirection(yaw, pitch);
    const a = aimFromAngles(yaw, pitch);
    near(d.x, a.x); near(d.y, a.y); near(d.z, a.z);
    const eye = { x: 10, y: 50, z: -3 };
    const cam = boomPoint(eye, yaw, pitch, 4);
    near(Math.hypot(cam.x - eye.x, cam.y - eye.y, cam.z - eye.z), 4);
    // The eye is straight ahead of the camera, so the crosshair still marks the aim.
    near((eye.x - cam.x) / 4, d.x); near((eye.y - cam.y) / 4, d.y); near((eye.z - cam.z) / 4, d.z);
  }
  assert.equal(nextView('first'), 'third');
  assert.equal(nextView('third'), 'first');
  assert.equal(nextView(undefined), 'third');
});

test('the boom slides out and in at 15 m/s', () => {
  let boom = 0;
  boom = stepBoom(boom, 'third', 4, 0.1);
  near(boom, 1.5);
  boom = stepBoom(boom, 'third', 4, 0.1);
  near(boom, 3);
  boom = stepBoom(boom, 'third', 4, 0.1);
  near(boom, 4);
  boom = stepBoom(boom, 'third', 4, 1);
  near(boom, 4);
  boom = stepBoom(boom, 'first', 4, 0.1);
  near(boom, 2.5);
  boom = stepBoom(boom, 'first', 4, 0.5);
  near(boom, 0);
  assert.equal(stepBoom(2, 'third', 4, 0), 2);
});

test('a ray hit pulls the boom in at once and keeps a 0.2 m margin', () => {
  near(clearDistance(null), 4);
  near(clearDistance(1), 4);
  near(clearDistance(0.5), 2 - 0.2);
  near(clearDistance(0.02), 0);
  near(clearDistance(0), 0);
  // Fully out, then a wall appears 1 m behind: the camera jumps in, no slide.
  near(stepBoom(4, 'third', clearDistance(0.25), 1 / 60), 0.8);
  // The wall goes away: it slides back out.
  near(stepBoom(0.8, 'third', 4, 0.1), 2.3);
  // Sliding in toward first person is clipped too.
  near(stepBoom(3, 'first', 1, 0.01), 1);
});

test('the camera never ends up behind a wall or under the ground', () => {
  const eye = { x: 0, y: 401.7, z: 0 };
  const yaw = 0; // looking toward −Z, so the boom goes toward +Z
  const wall = { id: 'wall', min: { x: -5, y: 390, z: 1.5 }, max: { x: 5, y: 420, z: 2 } };
  const cast = (a, b) => {
    const hit = sweepProjectile(a, b, 0, { solids: [wall] });
    return hit ? hit.t : null;
  };
  let boom = 0;
  let camera = null;
  for (let i = 0; i < 60; i++) ({ boom, position: camera } = thirdPersonCamera(eye, yaw, 0, 'third', boom, 1 / 60, cast));
  near(boom, 1.5 - 0.2, 1e-6);
  assert.ok(camera.z < wall.min.z - 0.19, `camera z ${camera.z}`);
  // Clear sky: full 4 m.
  const open = thirdPersonCamera(eye, yaw, 0, 'third', 4, 1 / 60, () => null);
  near(open.boom, 4);
  // Looking up steeply puts the boom into the terrain below; a terrain cast pulls it in.
  const ground = { x: 0, y: 0, z: 0 };
  const groundCast = (a, b) => (b.y < ground.y + 0.0 ? (a.y - ground.y) / (a.y - b.y) : null);
  const low = { x: 0, y: 1.7, z: 0 };
  const up = thirdPersonCamera(low, 0, 1.2, 'third', 4, 1 / 60, groundCast);
  assert.ok(up.position.y >= ground.y, `camera y ${up.position.y}`);
  assert.ok(up.boom < 4);
});

test('V switches the view and the choice is a saved preference', () => {
  const map = createBindingMap();
  assert.deepEqual(map.view.codes, ['KeyV']);
  const owners = Object.keys(map).filter((action) => (map[action].codes || []).includes('KeyV'));
  assert.deepEqual(owners, ['view']);
  assert.match(desktopHintText(map), /V View/);
  assert.match(controlGridText(map), /V Switch first \/ third person view/);
  assert.equal(defaultPreferences().cameraView, 'first');
  assert.equal(sanitizePreferences({ cameraView: 'third' }).cameraView, 'third');
  assert.equal(sanitizePreferences({ cameraView: 'sideways' }).cameraView, 'first');
});

test('the suit figure is cheap, scales per armour, shows jets and crouches to ski', () => {
  const figure = createSuitFigure();
  assert.ok(figure.meshCount() <= 48, `${figure.meshCount()} meshes`);
  const geometries = new Set();
  figure.group.traverse((node) => { if (node.isMesh) geometries.add(node.geometry); });
  assert.ok(geometries.size <= 8, `${geometries.size} geometries`);
  const feet = { x: 1, y: 2, z: 3 };
  const heights = {};
  for (const suit of ['light', 'medium', 'heavy']) {
    const player = createPlayer(suit);
    figure.update(player, { feet, yaw: 0.5, visible: true });
    assert.equal(figure.group.visible, true);
    heights[suit] = figure.group.children[0].scale.y;
    assert.equal(figure.group.rotation.y, 0.5);
    assert.deepEqual({ ...figure.group.position }, feet);
  }
  assert.ok(heights.light < heights.medium && heights.medium < heights.heavy);
  const player = createPlayer('medium');
  const glows = () => { const out = []; figure.group.traverse((n) => { if (n.name === 'Jet glow') out.push(n.visible); }); return out; };
  figure.update(player, { feet, visible: true });
  assert.deepEqual(glows(), [false, false]);
  player.jetting = true;
  figure.update(player, { feet, visible: true, time: 1 });
  assert.deepEqual(glows(), [true, true]);
  const hips = () => { let y = null; figure.group.traverse((n) => { if (n.name === 'Hips') y = n.position.y; }); return y; };
  player.jetting = false;
  player.grounded = true;
  figure.update(player, { feet, visible: true, ski: false });
  const standing = hips();
  figure.update(player, { feet, visible: true, ski: true });
  assert.ok(hips() < standing, 'ski pose crouches');
  figure.update(player, { feet, visible: false });
  assert.equal(figure.group.visible, false);
  player.alive = false;
  figure.update(player, { feet, visible: true });
  assert.equal(figure.group.visible, false);
});
