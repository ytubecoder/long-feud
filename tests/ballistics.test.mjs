import test from 'node:test';
import assert from 'node:assert/strict';
import { aimFromAngles, beginCombatTick, cameraRight, endCombatTick, traceProjectilePath } from '../public/combat.js';
import { createGame, stepSimulation } from '../public/game.js';
import { ARMOURS, createPlayer, FIXED_DT } from '../public/physics.js';
import {
  HELPER_RECOMPUTE_TICKS, HELPER_TEXT, TARGET_LOST_TEXT, TARGET_SEARCH_RANGE,
  createHelperState, evaluateBallistics, muzzleFromAim, selectPrimaryTarget,
  solveBallistic, stepHelper,
} from '../public/targeting.js';
import { MUZZLE, WEAPONS } from '../public/weapons.js';
import { FIXTURE_FLOOR_Y, levelShot, roofedShot, walledShot } from './fixtures/ballistics.mjs';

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

/** Shooter velocity for the live-launch checks. Inheritance is read from the weapon. */
const SHOOTER_VELOCITY = { x: 12, y: 0, z: -7 };

/**
 * Flat floor, eye pose, and a low solution. The helper call gets eye, yaw,
 * pitch, and shooter velocity. It does not get a muzzle or an inherited velocity.
 * The yaw and pitch fired later are the low solution, which is the flight it previewed.
 */
function previewLow(weaponId, range) {
  const weapon = WEAPONS[weaponId];
  const armourId = weapon.suits.includes('light') ? 'light' : weapon.suits[0];
  const eyeHeight = ARMOURS[armourId].eyeHeight;
  const eye = { x: 0, y: FIXTURE_FLOOR_Y + eyeHeight, z: 0 };
  const target = { x: range, y: FIXTURE_FLOOR_Y + weapon.radius, z: 0 };
  const world = { solids: [{ id: 'floor', y: FIXTURE_FLOOR_Y }], boxes: [] };
  const passed = {
    weaponId,
    eye,
    yaw: -Math.PI / 2,
    pitch: 0,
    shooterVelocity: { x: SHOOTER_VELOCITY.x, y: SHOOTER_VELOCITY.y, z: SHOOTER_VELOCITY.z },
    target,
    world,
  };
  const preview = evaluateBallistics(passed);
  return { weapon, armourId, eyeHeight, eye, target, world, passed, preview };
}

/** Real tryFire plus flyExplosive on the flat fixture. The player is not integrated: y above 1400 makes stepPlayer recover and skip the shell step. */
function fireUntilGround(launch, yaw, pitch) {
  const game = createGame();
  game.targets = [];
  game.solids = launch.world.solids;
  const player = createPlayer(launch.armourId);
  player.position = {
    x: launch.eye.x,
    y: launch.eye.y - launch.eyeHeight,
    z: launch.eye.z,
  };
  player.velocity = { x: SHOOTER_VELOCITY.x, y: SHOOTER_VELOCITY.y, z: SHOOTER_VELOCITY.z };
  player.selected = launch.weapon.id;
  player.equipDelay = 0;
  const resource = launch.weapon.resource;
  player.ammo[resource] = (player.ammo[resource] || 0) + launch.weapon.ammoPerShot;
  const held = { yaw, pitch, ski: true, jet: false, forward: 0, right: 0, jumpPressed: false };
  let shell = null;
  let spawn = null;
  for (let i = 0; i < 120 * 12; i++) {
    beginCombatTick(game, player, { ...held, fire: i === 0 }, FIXED_DT, launch.eyeHeight);
    if (i === 0) {
      shell = game.projectiles.find((projectile) => projectile.weaponId === launch.weapon.id);
      if (shell) {
        spawn = {
          position: { x: shell.position.x, y: shell.position.y, z: shell.position.z },
          velocity: { x: shell.velocity.x, y: shell.velocity.y, z: shell.velocity.z },
          armed: shell.armed,
        };
      }
    }
    if (!shell || player.alive === false || game.phase === 'failed') break;
    const pose = { x: player.position.x, y: player.position.y, z: player.position.z };
    endCombatTick(game, player, FIXED_DT, { start: pose, end: pose });
    const ground = game.events.find((event) => event.projectileId === shell.id && (
      event.type === 'projectile_bounced' || event.type === 'projectile_detonated'
    ));
    if (ground) return { shell, spawn, ground, armed: shell.armed };
  }
  return { shell, spawn, ground: null, armed: shell ? shell.armed : null };
}

test('helper matches live launch', () => {
  for (const [weaponId, range] of [['grenade', 20], ['mortar', 40]]) {
    const launch = previewLow(weaponId, range);
    assert.equal(launch.passed.muzzle, undefined);
    assert.equal(launch.passed.inherited, undefined);
    assert.equal(launch.passed.speed, undefined);
    const low = launch.preview.low;
    assert.ok(low.contactPoint, weaponId);
    assert.notEqual(low.state, 'out_of_range', weaponId);
    assert.notEqual(low.state, 'blocked', weaponId);
    const live = fireUntilGround(launch, low.yaw, low.pitch);
    assert.ok(live.ground, `${weaponId} fired`);
    const gap = miss(live.ground.position, low.contactPoint);
    const ticks = Math.abs(live.ground.tick - low.contactTick);
    assert.ok(gap <= 0.25, `${weaponId} impact is ${gap} m from the prediction`);
    assert.ok(ticks <= 2, `${weaponId} contact is ${ticks} ticks from ${low.contactTick}`);
  }
});

test('helper arming state matches live shell', () => {
  const short = previewLow('grenade', 20);
  assert.equal(short.preview.low.state, 'unarmed');
  const bounced = fireUntilGround(short, short.preview.low.yaw, short.preview.low.pitch);
  assert.equal(bounced.ground.type, 'projectile_bounced');
  assert.equal(bounced.armed, false);
  assert.equal(bounced.armed, short.preview.low.state === 'clear');

  const far = previewLow('grenade', 80);
  assert.equal(far.preview.low.state, 'clear');
  const detonated = fireUntilGround(far, far.preview.low.yaw, far.preview.low.pitch);
  assert.equal(detonated.ground.type, 'projectile_detonated');
  assert.equal(detonated.armed, true);
  assert.equal(detonated.armed, far.preview.low.state === 'clear');
});

test('helper reads speed, gravity, inheritance, muzzle and arming from the live config', () => {
  for (const [weaponId, range] of [['grenade', 20], ['mortar', 40]]) {
    const weapon = WEAPONS[weaponId];
    const launch = previewLow(weaponId, range);
    const low = launch.preview.low;
    assert.equal(launch.passed.muzzle, undefined);
    assert.equal(launch.passed.inherited, undefined);
    assert.equal(launch.passed.speed, undefined);
    assert.equal(launch.passed.gravity, undefined);
    assert.equal(launch.passed.armingDelay, undefined);
    assert.equal(launch.passed.radius, undefined);
    assert.equal(launch.passed.lifetime, undefined);

    const aim = aimFromAngles(low.yaw, low.pitch);
    const right = cameraRight(low.yaw);
    const fromConfig = {
      x: launch.eye.x + aim.x * MUZZLE.forward + right.x * MUZZLE.right,
      y: launch.eye.y + aim.y * MUZZLE.forward + right.y * MUZZLE.right - MUZZLE.down,
      z: launch.eye.z + aim.z * MUZZLE.forward + right.z * MUZZLE.right,
    };
    assert.deepEqual(muzzleFromAim(launch.eye, low.yaw, low.pitch), fromConfig);
    const live = fireUntilGround(launch, low.yaw, low.pitch);
    assert.ok(live.spawn, weaponId);
    assert.deepEqual(live.spawn.position, fromConfig);
    assert.deepEqual(live.spawn.velocity, {
      x: aim.x * weapon.launchSpeed + SHOOTER_VELOCITY.x * weapon.inheritance,
      y: aim.y * weapon.launchSpeed + SHOOTER_VELOCITY.y * weapon.inheritance,
      z: aim.z * weapon.launchSpeed + SHOOTER_VELOCITY.z * weapon.inheritance,
    });
    assert.equal(live.spawn.armed, weapon.armingDelay <= 0);

    const inherited = {
      x: SHOOTER_VELOCITY.x * weapon.inheritance,
      y: SHOOTER_VELOCITY.y * weapon.inheritance,
      z: SHOOTER_VELOCITY.z * weapon.inheritance,
    };
    const flight = {
      speed: weapon.launchSpeed,
      inherited,
      gravity: weapon.gravity,
      lifetime: weapon.lifetime,
    };
    const seedMuzzle = muzzleFromAim(launch.eye, launch.passed.yaw, launch.passed.pitch);
    const first = solveBallistic({ muzzle: seedMuzzle, target: launch.target, ...flight });
    const refinedMuzzle = muzzleFromAim(launch.eye, first.low.yaw, first.low.pitch);
    const second = solveBallistic({ muzzle: refinedMuzzle, target: launch.target, ...flight });
    const traced = traceProjectilePath({
      position: refinedMuzzle,
      velocity: {
        x: second.low.direction.x * weapon.launchSpeed + inherited.x,
        y: second.low.direction.y * weapon.launchSpeed + inherited.y,
        z: second.low.direction.z * weapon.launchSpeed + inherited.z,
      },
      radius: weapon.radius,
      gravity: weapon.gravity,
      lifetime: weapon.lifetime,
    }, launch.world);
    assert.ok(traced.contact, weaponId);
    assert.deepEqual(low.direction, second.low.direction);
    assert.deepEqual(low.contactPoint, traced.contact.point);
    assert.equal(low.state === 'unarmed', traced.contact.age < weapon.armingDelay);
    assert.equal(low.state === 'clear', traced.contact.age >= weapon.armingDelay);
  }
});
