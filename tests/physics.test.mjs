import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLD_SIZE, HOME, heightAt, normalAt, getTerrainMeshData } from '../public/terrain.js';
import { ARMOURS, FIXED_DT, createPlayer, stepPlayer } from '../public/physics.js';

const simulate = (p, input, seconds) => {
  for (let i = 0; i < Math.round(seconds / FIXED_DT); i++) stepPlayer(p, typeof input === 'function' ? input(i) : input);
  return p;
};
const speed = p => Math.hypot(p.velocity.x, p.velocity.y, p.velocity.z);
const finite = p => Object.values(p.position).concat(Object.values(p.velocity), p.energy).every(Number.isFinite);

test('mesh triangles and collision samples agree at barycentric interior points', () => {
  const { positions: p, normals, indices } = getTerrainMeshData();
  assert.equal(p.length, 257 * 257 * 3);
  assert.equal(indices.length, 256 * 256 * 6);
  for (let t = 0; t < indices.length; t += 997 * 3) {
    const ids = [indices[t], indices[t + 1], indices[t + 2]];
    const [a, b, c] = ids.map(i => ({ x: p[3 * i], y: p[3 * i + 1], z: p[3 * i + 2] }));
    const x = a.x * .2 + b.x * .3 + c.x * .5;
    const z = a.z * .2 + b.z * .3 + c.z * .5;
    const expected = a.y * .2 + b.y * .3 + c.y * .5;
    assert.ok(Math.abs(heightAt(x, z) - expected) < 1e-8);
    const n = normalAt(x, z);
    assert.ok(Math.abs(Math.hypot(n.x, n.y, n.z) - 1) < 1e-12);
    assert.ok(n.y > 0);
    for (const i of ids) assert.ok(normals[3 * i + 1] > 0);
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
  const p = createPlayer('light', { x: -280, z: 0 });
  const initialY = p.position.y;
  simulate(p, { ski: true }, 3);
  assert.ok(p.position.x > -280 + 5);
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
    const p = createPlayer(id, { x: -280, z: 0 });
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
    'walkOnly.light': [-369.2669041443138, 53.95361775646137, -26.313578674143947, 1],
    'walkOnly.medium': [-363.72063652873663, 54.77872186866301, -21.56285379386174, 1],
    'walkOnly.heavy': [-358.1878198956998, 55.043863775592776, -16.623435155773343, 1],
    'walkJump.light': [-136.5319705523213, 19.929070662117592, -1.5968517051047988, 1],
    'walkJump.medium': [-174.16378152924875, 16.68764650840577, -1.7978322851109303, 1],
    'walkJump.heavy': [-211.9556009475801, 19.56169554767192, -1.5458160352066035, 1],
    'mixed.light': [397.76782108014913, 51.5839558036042, 233.82949908315118, 1],
    'mixed.medium': [65.44167197196884, 60.53558505188737, 75.52701280581464, 1],
    'mixed.heavy': [-48.93263421167192, 44.78586323259038, 46.07502756733027, 0.720000000000012],
    'jetToEmpty.light': [372.7969809554585, 54.6569175517563, 2.8299369026266414, 0],
    'jetToEmpty.medium': [371.4782683698109, 54.738178232913526, -36.95791941899525, 0],
    'jetToEmpty.heavy': [-67.32312920447305, 30.420539026527674, 80.95619202978166, 0],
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
