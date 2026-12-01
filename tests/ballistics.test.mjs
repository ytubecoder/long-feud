import test from 'node:test';
import assert from 'node:assert/strict';
import { aimFromAngles, traceProjectilePath } from '../public/combat.js';
import { createGame, stepSimulation } from '../public/game.js';
import { createPlayer, FIXED_DT } from '../public/physics.js';
import {
  HELPER_RECOMPUTE_TICKS, HELPER_TEXT, TARGET_LOST_TEXT, TARGET_SEARCH_RANGE,
  createHelperState, evaluateBallistics, muzzleFromAim, selectPrimaryTarget,
  solveBallistic, stepHelper,
} from '../public/targeting.js';
import { MUZZLE, WEAPONS } from '../public/weapons.js';
import { levelShot, roofedShot, walledShot } from './fixtures/ballistics.mjs';

const G = { x: 0, y: -20, z: 0 };
const W0 = { x: 0, y: 0, z: 0 };

function degrees(radians) {
  return radians * 180 / Math.PI;
}

function landing(muzzle, direction, speed, inherited, t) {
  return {
    x: muzzle.x + (speed * direction.x + inherited.x) * t,
    y: muzzle.y + (speed * direction.y + inherited.y) * t + 0.5 * G.y * t * t,
    z: muzzle.z + (speed * direction.z + inherited.z) * t,
  };
}

function miss(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

test('level launcher solutions match the closed form', () => {
  assert.equal(WEAPONS.grenade.launchSpeed, 55);
  const muzzle = { x: 0, y: 0, z: 0 };
  const target = { x: 100, y: 0, z: 0 };
  const solved = solveBallistic({
    muzzle, target, speed: 55, inherited: W0, gravity: G, lifetime: 10,
  });
  assert.ok(solved.low && solved.high);
  assert.ok(solved.low.t < solved.high.t);
  assert.ok(Math.abs(degrees(solved.low.pitch) - 20.69) <= 0.05, degrees(solved.low.pitch));
  assert.ok(Math.abs(degrees(solved.high.pitch) - 69.31) <= 0.05, degrees(solved.high.pitch));
  for (const solution of [solved.low, solved.high]) {
    const aim = aimFromAngles(solution.yaw, solution.pitch);
    assert.ok(miss(aim, solution.direction) < 1e-6);
    assert.ok(Math.abs(solution.yaw + Math.PI / 2) < 1e-6);
  }
});

test('beyond nominal range is out_of_range', () => {
  const muzzle = { x: 0, y: 0, z: 0 };
  const target = { x: 160, y: 0, z: 0 };
  const result = evaluateBallistics({
    muzzle, target, weaponId: 'grenade', speed: 55, inherited: W0, gravity: G, lifetime: 10,
  });
  assert.equal(result.low.state, 'out_of_range');
  assert.equal(result.high.state, 'out_of_range');
  assert.equal(result.low.text, HELPER_TEXT.out_of_range);
  assert.equal(result.high.text, 'Out of range');
  assert.ok(Math.abs(result.range - 160) < 1e-9);
});

test('inherited velocity is honoured', () => {
  const inherited = { x: 5, y: 0, z: -3 };
  const muzzle = { x: 0, y: 0, z: 0 };
  const target = { x: 70, y: 6, z: -12 };
  const solved = solveBallistic({
    muzzle, target, speed: 55, inherited, gravity: G, lifetime: 10,
  });
  assert.ok(solved.low && solved.high);
  assert.ok(Math.abs(solved.high.t - solved.low.t) > 0.05);
  for (const solution of [solved.low, solved.high]) {
    const point = landing(muzzle, solution.direction, 55, inherited, solution.t);
    assert.ok(miss(point, target) < 1e-4, `${solution.t} miss ${miss(point, target)}`);
  }
});

test('same target gives unarmed low and clear high', () => {
  assert.equal(WEAPONS.grenade.armingDelay, 1);
  assert.equal(WEAPONS.grenade.gravity, 20);
  const shot = levelShot(20, 'grenade');
  const position = { ...shot.muzzle };
  const untouched = { ...position };
  traceProjectilePath({
    position, velocity: { x: 1, y: 1, z: 0 }, radius: WEAPONS.grenade.radius, gravity: 20, lifetime: 0.05,
  }, shot.world);
  assert.deepEqual(position, untouched);

  const result = evaluateBallistics({
    muzzle: shot.muzzle, target: shot.target, weaponId: 'grenade', world: shot.world, inherited: W0,
  });
  assert.equal(result.low.state, 'unarmed');
  assert.equal(result.high.state, 'clear');
  assert.equal(result.low.text, 'Unarmed — will bounce');
  assert.equal(result.high.text, HELPER_TEXT.clear);
  assert.ok(Math.abs(result.low.t - 0.364) < 0.01, result.low.t);
  assert.ok(Math.abs(result.high.t - 5.49) < 0.01, result.high.t);
  assert.ok(result.low.t < WEAPONS.grenade.armingDelay);
  assert.ok(result.high.t >= WEAPONS.grenade.armingDelay);
});

test('mortar arming boundary', () => {
  assert.equal(WEAPONS.mortar.launchSpeed, 74);
  assert.equal(WEAPONS.mortar.armingDelay, 2);
  const shot = levelShot(60, 'mortar');
  const result = evaluateBallistics({
    muzzle: shot.muzzle, target: shot.target, weaponId: 'mortar', world: shot.world, inherited: W0,
  });
  assert.equal(result.low.state, 'unarmed');
  assert.equal(result.high.state, 'clear');
  assert.ok(Math.abs(result.low.t - 0.82) < 0.02, result.low.t);
  assert.ok(result.low.t < 2);
  assert.ok(result.high.t >= 2);
});

test('wall gives blocked', () => {
  const shot = walledShot(40, 'grenade', 6);
  const result = evaluateBallistics({
    muzzle: shot.muzzle, target: shot.target, weaponId: 'grenade', world: shot.world, inherited: W0,
  });
  assert.equal(result.low.state, 'blocked');
  assert.equal(result.low.text, HELPER_TEXT.blocked);
  assert.equal(result.high.state, 'clear');
  assert.equal(result.high.text, HELPER_TEXT.clear);
});

test('low ceiling blocks the high arc', () => {
  const shot = roofedShot(20, 'grenade', 8);
  const result = evaluateBallistics({
    muzzle: shot.muzzle, target: shot.target, weaponId: 'grenade', world: shot.world, inherited: W0,
  });
  assert.equal(result.high.state, 'blocked');
  assert.equal(result.high.text, 'Blocked');
  assert.equal(result.low.state, 'unarmed');
});

test('target above and below', () => {
  const muzzle = { x: 0, y: 0, z: 0 };
  const speed = 55;
  for (const height of [15, -15]) {
    const target = { x: 60, y: height, z: 0 };
    const solved = solveBallistic({
      muzzle, target, speed, inherited: W0, gravity: G, lifetime: 10,
    });
    assert.ok(solved.low && solved.high, `height ${height}`);
    assert.ok(Math.abs(solved.high.t - solved.low.t) > 0.05, `height ${height}`);
    for (const solution of [solved.low, solved.high]) {
      const point = landing(muzzle, solution.direction, speed, W0, solution.t);
      assert.ok(miss(point, target) < 1e-4, `height ${height} t ${solution.t} miss ${miss(point, target)}`);
    }
  }
});

test('solver is deterministic', () => {
  const shot = levelShot(20, 'grenade');
  const input = {
    muzzle: shot.muzzle, target: shot.target, weaponId: 'grenade', world: shot.world,
    inherited: W0, computedTick: 40,
  };
  assert.deepEqual(evaluateBallistics(input), evaluateBallistics(input));
  const closed = {
    muzzle: { x: 0, y: 0, z: 0 }, target: { x: 100, y: 0, z: 0 },
    speed: 55, inherited: W0, gravity: G, lifetime: 10,
  };
  assert.deepEqual(solveBallistic(closed), solveBallistic(closed));
});

test('second muzzle pass still reaches a flat target', () => {
  const shot = levelShot(20, 'grenade');
  const floorY = shot.world.solids[0].y;
  const eye = { x: 0, y: floorY + 1.7, z: 0 };
  const result = evaluateBallistics({
    eye, yaw: -Math.PI / 2, pitch: 0,
    target: shot.target, weaponId: 'grenade', world: shot.world, inherited: W0,
  });
  assert.equal(result.low.state, 'unarmed');
  assert.equal(result.high.state, 'clear');
  assert.ok(miss(result.low.contactPoint, { x: shot.target.x, y: floorY, z: shot.target.z }) < 0.05);
  assert.ok(miss(result.high.contactPoint, { x: shot.target.x, y: floorY, z: shot.target.z }) < 0.05);
});

test('path trace matches the live shell first contact', () => {
  const position = { x: 12, y: 4000, z: 3 };
  const velocity = { x: 4, y: -1, z: -2 };
  const floorY = 4000 - WEAPONS.grenade.radius - 0.5;
  const game = createGame();
  const player = createPlayer('light');
  player.position = { x: 80, y: 20, z: 80 };
  game.targets = [];
  game.solids = [{ id: 'floor', y: floorY }];
  game.projectiles.push({
    id: 1, weaponId: 'grenade', age: 0, resting: false, armed: false,
    position: { ...position }, velocity: { ...velocity },
    aim: { x: 1, y: 0, z: 0 }, shooterVelocity: { x: 0, y: 0, z: 0 }, ownerId: 'player',
  });
  const still = {
    fire: false, ski: true, jet: false, jumpPressed: false, forward: 0, right: 0,
    yaw: -Math.PI / 2, pitch: 0,
  };
  let bounce = null;
  for (let i = 0; i < 120 && !bounce; i++) {
    stepSimulation(game, player, still, FIXED_DT);
    bounce = game.events.find((event) => event.type === 'projectile_bounced');
  }
  const traced = traceProjectilePath({
    position, velocity, radius: WEAPONS.grenade.radius, gravity: WEAPONS.grenade.gravity, lifetime: 10,
  }, { solids: [{ id: 'floor', y: floorY }] });
  assert.ok(bounce);
  assert.deepEqual(traced.contact.point, bounce.position);
  assert.equal(game.events.filter((event) => event.type === 'projectile_bounced').length, 1);
});

test('muzzle offset matches the core eye offset', () => {
  const eye = { x: 0, y: 1.7, z: 0 };
  const yaw = -Math.PI / 2;
  const pitch = 0;
  const muzzle = muzzleFromAim(eye, yaw, pitch);
  assert.ok(Math.abs(muzzle.x - (eye.x + MUZZLE.forward)) < 1e-12);
  assert.ok(Math.abs(muzzle.y - (eye.y - MUZZLE.down)) < 1e-12);
  assert.ok(Math.abs(muzzle.z - MUZZLE.right) < 1e-12);
});

test('primary target prefers the smaller aim angle and the lower id', () => {
  const eye = { x: 0, y: 2, z: 0 };
  const aim = { x: 1, y: 0, z: 0 };
  const picked = selectPrimaryTarget({
    eye, aim,
    points: [
      { id: 3, point: { x: 10, y: 12, z: 0 } },
      { id: 2, point: { x: 30, y: 2, z: 0 } },
      { id: 8, point: { x: 0, y: 20, z: 0 } },
      { id: 1, kind: 'beacon', point: { x: eye.x + TARGET_SEARCH_RANGE + 5, y: 2, z: 0 } },
    ],
  });
  assert.equal(picked.primary.id, 2);
  assert.equal(picked.ranked.length, 3);
  assert.equal(picked.far.length, 1);
  assert.equal(picked.far[0].id, 1);

  const tied = selectPrimaryTarget({
    eye, aim,
    points: [
      { id: 5, point: { x: 10, y: 3, z: 0 } },
      { id: 4, point: { x: 10, y: 1, z: 0 } },
    ],
  });
  assert.equal(tied.primary.id, 4);
  assert.ok(Math.abs(tied.ranked[0].angle - tied.ranked[1].angle) < 1e-12);
});

test('helper recomputes every 12 ticks and at once when the target changes', () => {
  assert.equal(HELPER_RECOMPUTE_TICKS, 12);
  const shot = levelShot(20, 'grenade');
  const other = { x: shot.target.x + 10, y: shot.target.y, z: shot.target.z };
  const base = {
    itemId: 'grenade', targetId: 'beacon-1', target: shot.target,
    muzzle: shot.muzzle, world: shot.world, inherited: W0,
  };
  let state = stepHelper(createHelperState(), { ...base, tick: 0 });
  assert.equal(state.phase, 'ready');
  assert.equal(state.computedTick, 0);
  assert.equal(state.low.state, 'unarmed');
  const cached = stepHelper(state, { ...base, tick: 11 });
  assert.equal(cached, state);
  assert.equal(cached.computedTick, 0);
  const refreshed = stepHelper(state, { ...base, tick: 12 });
  assert.equal(refreshed.computedTick, 12);
  assert.notEqual(refreshed, state);
  const switched = stepHelper(refreshed, { ...base, tick: 13, targetId: 'beacon-2', target: other });
  assert.equal(switched.computedTick, 13);
  assert.equal(switched.targetId, 'beacon-2');
  const lost = stepHelper(switched, { ...base, tick: 14, target: null, targetId: null });
  assert.equal(lost.phase, 'lost');
  assert.equal(lost.text, TARGET_LOST_TEXT);
  assert.equal(lost.text, 'Target lost');
  assert.equal(lost.low, null);
  assert.equal(lost.high, null);
  const held = stepHelper(lost, { ...base, tick: 15, active: false, target: shot.target, targetId: 'beacon-1' });
  assert.equal(held, lost);
  const idle = stepHelper(held, { ...base, tick: 16, itemId: 'disc' });
  assert.equal(idle.phase, 'inactive');
  assert.equal(idle.low, null);
  const moving = stepHelper(createHelperState(), { ...base, tick: 0, targetId: 'actor-9', moving: true });
  assert.equal(moving.predicted, false);
  assert.equal(moving.low.state, 'unarmed');
});
