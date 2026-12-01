import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLD_SIZE, HOME, heightAt, normalAt, terrainTrianglesInCellRange } from '../public/terrain.js';
import { ARMOURS, FIXED_DT, createPlayer, stepPlayer } from '../public/physics.js';

const simulate = (p, input, seconds) => {
  for (let i = 0; i < Math.round(seconds / FIXED_DT); i++) stepPlayer(p, typeof input === 'function' ? input(i) : input);
  return p;
};
const speed = p => Math.hypot(p.velocity.x, p.velocity.y, p.velocity.z);
const finite = p => Object.values(p.position).concat(Object.values(p.velocity), p.energy).every(Number.isFinite);

test('cell-range triangles and collision samples agree at barycentric interior points', () => {
  const triangles = terrainTrianglesInCellRange(400, 420, 406, 424);
  assert.equal(triangles.length, 7 * 5 * 2);
  for (let t = 0; t < triangles.length; t += 5) {
    const [a, b, c] = triangles[t].verts;
    const x = a.x * 0.2 + b.x * 0.3 + c.x * 0.5;
    const z = a.z * 0.2 + b.z * 0.3 + c.z * 0.5;
    const expected = a.y * 0.2 + b.y * 0.3 + c.y * 0.5;
    assert.ok(Math.abs(heightAt(x, z) - expected) < 1e-6);
    const n = normalAt(x, z);
    assert.ok(Math.abs(Math.hypot(n.x, n.y, n.z) - 1) < 1e-12);
    assert.ok(n.y > 0);
  }
});

test('flat skiing creates no motion without input and dissipates existing motion slowly', () => {
  const p = createPlayer();
  simulate(p, { ski: true }, 3);
  assert.ok(speed(p) < 1e-10);
  p.velocity.x = 8;
  simulate(p, { ski: true }, 1);
  assert.ok(p.velocity.x < 8 && p.velocity.x > 7.5);
});

test('downhill skiing accelerates with jets off, without a ski-button boost', () => {
  const p = createPlayer('light', { x: -800, z: 0 });
  const initialY = p.position.y;
  simulate(p, { ski: true }, 3);
  assert.ok(p.position.x > -800 + 5);
  assert.ok(p.position.y < initialY - 3);
  assert.ok(speed(p) > 8);
  assert.equal(p.energy, 1);
});

test('releasing ski while grounded stops high-speed travel immediately without input', () => {
  for (const id of Object.keys(ARMOURS)) {
    const p = createPlayer(id);
    p.velocity.x = 90;
    p.velocity.z = 20;
    stepPlayer(p, { ski: true });
    assert.ok(speed(p) > 90, id);
    const stoppedAt = { ...p.position };
    stepPlayer(p, { ski: false });
    assert.ok(speed(p) < 1e-10, id);
    assert.ok(Math.hypot(p.position.x - stoppedAt.x, p.position.z - stoppedAt.z) < 1e-10, id);
    simulate(p, {}, 1);
    assert.ok(Math.hypot(p.position.x - stoppedAt.x, p.position.z - stoppedAt.z) < 1e-10, id);
  }
});

test('grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift', () => {
  for (const id of Object.keys(ARMOURS)) {
    const p = createPlayer(id);
    p.velocity.x = 90;
    p.velocity.z = 20;
    stepPlayer(p, { ski: true });
    const start = { ...p.position };
    stepPlayer(p, { forward: 1, yaw: 0, ski: false });
    assert.ok(Math.abs(p.velocity.x) < 1e-10, id);
    assert.ok(Math.abs(p.velocity.z + ARMOURS[id].walkSpeed) < 1e-10, id);
    assert.ok(Math.abs(p.position.x - start.x) < 1e-10, id);
    assert.ok(p.position.z < start.z, id);
    stepPlayer(p, { forward: -1, yaw: 0 });
    assert.ok(Math.abs(p.velocity.z - ARMOURS[id].walkSpeed) < 1e-10, id);
  }
});

test('grounded walking preserves analog magnitude and has no diagonal speed bonus', () => {
  for (const id of Object.keys(ARMOURS)) {
    const axial = createPlayer(id), diagonal = createPlayer(id), half = createPlayer(id);
    stepPlayer(axial, { forward: 1 });
    stepPlayer(diagonal, { forward: 1, right: 1 });
    stepPlayer(half, { forward: .5 });
    assert.ok(Math.abs(speed(axial) - ARMOURS[id].walkSpeed) < 1e-10, id);
    assert.ok(Math.abs(speed(diagonal) - speed(axial)) < 1e-10, id);
    assert.ok(Math.abs(speed(half) - ARMOURS[id].walkSpeed / 2) < 1e-10, id);
  }
});

test('releasing ski holds the boots still on an inclined surface', () => {
  for (const id of Object.keys(ARMOURS)) {
    const p = createPlayer(id, { x: -800, z: 0 });
    simulate(p, { ski: true }, .5);
    assert.ok(speed(p) > 1, id);
    assert.ok(p.grounded, id);
    const stoppedAt = { ...p.position };
    simulate(p, {}, 2);
    assert.ok(speed(p) < 1e-10, id);
    assert.ok(Math.hypot(p.position.x - stoppedAt.x, p.position.y - stoppedAt.y, p.position.z - stoppedAt.z) < 1e-8, id);
  }
});

test('high-speed landing applies walking control on the contact substep', () => {
  for (const id of Object.keys(ARMOURS)) {
    for (const forward of [0, 1]) {
      const p = createPlayer(id);
      p.position.y += .25;
      p.grounded = false;
      p.velocity = { x: 90, y: -20, z: 15 };
      let contact = false;
      for (let i = 0; i < 30; i++) {
        stepPlayer(p, { forward, yaw: 0, ski: false });
        if (p.grounded) { contact = true; break; }
      }
      assert.ok(contact, id);
      assert.ok(Math.abs(p.velocity.x) < 1e-10, id);
      assert.ok(Math.abs(p.velocity.z + forward * ARMOURS[id].walkSpeed) < 1e-10, id);
      assert.ok(Math.abs(p.velocity.y) < 1e-10, id);
    }
  }
});

test('releasing ski in flight preserves momentum until genuine ground contact', () => {
  for (const id of Object.keys(ARMOURS)) {
    const p = createPlayer(id);
    p.position.y += 100;
    p.grounded = false;
    p.velocity = { x: 70, y: 3, z: 25 };
    simulate(p, { ski: true }, .25);
    simulate(p, { ski: false, forward: -1, right: -1, yaw: 0 }, .5);
    assert.equal(p.velocity.x, 70, id);
    assert.equal(p.velocity.z, 25, id);
    assert.equal(p.grounded, false, id);
  }
});

test('walking can jump with ski released and keeps its takeoff momentum', () => {
  for (const id of Object.keys(ARMOURS)) {
    const p = createPlayer(id);
    stepPlayer(p, { forward: 1, yaw: -Math.PI / 2 });
    const horizontalAtTakeoff = p.velocity.x;
    const floor = p.position.y;
    stepPlayer(p, { jumpPressed: true, ski: false });
    assert.equal(p.grounded, false, id);
    assert.ok(p.velocity.y > 0, id);
    assert.ok(p.position.y > floor, id);
    assert.equal(p.velocity.x, horizontalAtTakeoff, id);
  }
});

test('all armour presets can lift off and exhibit distinct lateral thrust', () => {
  const results = [];
  for (const id of Object.keys(ARMOURS)) {
    const p = createPlayer(id);
    simulate(p, { jet: true, forward: 1, yaw: -Math.PI / 2 }, 1);
    assert.ok(p.position.y > 56, id);
    assert.ok(!p.grounded, id);
    assert.ok(p.energy > 0 && p.energy < 1);
    results.push(p.velocity.x);
  }
  assert.ok(results[0] > results[1] && results[1] > results[2]);
});

test('empty held jets stay empty; releasing allows bounded recharge', () => {
  const p = createPlayer();
  p.energy = 0;
  simulate(p, { jet: true }, 2);
  assert.equal(p.energy, 0);
  assert.equal(p.jetting, false);
  simulate(p, {}, 1);
  assert.ok(Math.abs(p.energy - ARMOURS.light.recharge) < 1e-9);
  simulate(p, {}, 10);
  assert.equal(p.energy, 1);
});

test('jump separates from ground and is not snapped down during ascent', () => {
  const p = createPlayer();
  stepPlayer(p, { jumpPressed: true, ski: true });
  assert.ok(p.velocity.y > 8);
  const y = p.position.y;
  simulate(p, { ski: true }, 0.2);
  assert.ok(p.position.y > y + 1);
  assert.equal(p.grounded, false);
});

test('airborne momentum persists, and axes have correct camera yaw and no diagonal bonus', () => {
  const p = createPlayer();
  p.position.y += 100;
  p.grounded = false;
  p.velocity.x = 40;
  simulate(p, {}, 1);
  assert.equal(p.velocity.x, 40);
  const axial = createPlayer(), diagonal = createPlayer();
  simulate(axial, { jet: true, forward: 1, yaw: -Math.PI / 2 }, .5);
  simulate(diagonal, { jet: true, forward: 1, right: 1, yaw: -Math.PI / 2 }, .5);
  assert.ok(axial.velocity.x > 0 && Math.abs(axial.velocity.z) < 1e-8);
  assert.ok(diagonal.velocity.x > 0 && diagonal.velocity.z > 0);
  assert.ok(Math.abs(Math.hypot(axial.velocity.x, axial.velocity.z) - Math.hypot(diagonal.velocity.x, diagonal.velocity.z)) < .001);
});

test('render cadence does not alter a fixed-step simulation', () => {
  const outcomes = [30, 60, 144].map(hz => {
    const p = createPlayer();
    let accumulator = 0;
    for (let f = 0; f < hz * 3; f++) {
      accumulator += 1 / hz;
      while (accumulator + 1e-12 >= FIXED_DT) {
        stepPlayer(p, { jet: true, ski: true, forward: 1, yaw: -Math.PI / 2 });
        accumulator -= FIXED_DT;
      }
    }
    return p;
  });
  assert.deepEqual(outcomes[0], outcomes[1]);
  assert.deepEqual(outcomes[1], outcomes[2]);
});

test('high-speed and varied-input trajectories stay finite and above terrain', () => {
  const p = createPlayer('heavy', { x: -430, z: 130 });
  p.velocity.x = 180;
  for (let i = 0; i < 2400; i++) {
    stepPlayer(p, { ski: true, jet: i % 600 < 200, forward: 1, right: Math.sin(i / 200), yaw: -Math.PI / 2 });
    assert.ok(finite(p));
    assert.ok(p.position.y >= heightAt(p.position.x, p.position.z));
    assert.ok(Math.abs(p.position.x) < WORLD_SIZE / 2);
    assert.ok(p.energy >= 0 && p.energy <= 1);
  }
});

test('blast-free movement is numerically identical to the pre-combat controller', () => {
  const walkOnly = (i) => ({ ski: false, forward: 1, right: (i % 240) < 120 ? 1 : -1, yaw: -Math.PI / 2 + i / 500 });
  const walkJump = (i) => ({ ski: false, forward: 1, yaw: -Math.PI / 2, jumpPressed: i % 240 === 0 });
  const mixed = (i) => ({
    jet: (i % 400) < 170, ski: (i % 900) < 600, forward: 1, right: (i % 300) < 100 ? 0.5 : 0,
    yaw: -Math.PI / 2 + Math.sin(i / 200) * 0.4, jumpPressed: i % 700 === 5,
  });
  const jetToEmpty = () => ({ jet: true, ski: true, forward: 1, yaw: -Math.PI / 2 });
  const golden = {
    'walkOnly.light': [-962.3768288681507, 54.83081171651111, -6.0163988561780615, 1],
    'walkOnly.medium': [-957.2115972765426, 54.98253263512685, -1.2983929973387545, 1],
    'walkOnly.heavy': [-952.0514446767711, 55.03473036725525, 3.431897652886689, 1],
    'walkJump.light': [-724.8955454878508, 36.28607156116633, 19.781228923770893, 1],
    'walkJump.medium': [-762.2331897076763, 41.4918191431663, 19.756622526720964, 1],
    'walkJump.heavy': [-799.1967795192437, 49.72502611952065, 19.88450516486019, 1],
    'mixed.light': [-374.96257947184637, 14.104857212175396, 66.6532782450078, 1],
    'mixed.medium': [-459.77858578397087, 12.11010018007669, 72.20967314990176, 1],
    'mixed.heavy': [-569.9377996302672, 18.02519598719609, 52.003445128003506, 0.7200000000000935],
    'jetToEmpty.light': [18.858280123533596, 49.28130482311528, 15.659446620671783, 0],
    'jetToEmpty.medium': [-148.1888522855642, 38.23547080736044, 20.85189728862109, 0],
    'jetToEmpty.heavy': [-248.4143539811694, 25.549621116460962, 26.407473596913285, 0],
  };
  for (const [name, input] of Object.entries({ walkOnly, walkJump, mixed, jetToEmpty })) {
    for (const suit of ['light', 'medium', 'heavy']) {
      const player = createPlayer(suit);
      for (let i = 0; i < 2400; i++) stepPlayer(player, input(i), FIXED_DT);
      const expected = golden[`${name}.${suit}`];
      const actual = [player.position.x, player.position.y, player.position.z, player.energy];
      for (let k = 0; k < 4; k++) {
        assert.ok(Math.abs(actual[k] - expected[k]) <= 1e-9, `${name}.${suit}[${k}] ${actual[k]} vs ${expected[k]}`);
      }
    }
  }
});

test('invalid state recovers to a safe spawn without throwing', () => {
  const p = createPlayer();
  p.velocity.x = NaN;
  stepPlayer(p, {});
  assert.ok(finite(p));
  assert.equal(p.position.x, HOME.x);
  assert.equal(p.energy, 1);
  assert.equal(p.resetCount, 1);
  assert.equal(p.recovering, true);
});
