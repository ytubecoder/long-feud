import test from 'node:test';
import assert from 'node:assert/strict';
import { SUITS, SURFACE_BIAS, THROWABLES } from '../public/weapons.js';
import { capsuleOf } from '../public/combat.js';
import { createGame, spawnPlayer } from '../public/game.js';
import { layoutById } from '../public/world-layout.js';
import { faceWall, grenadeBounce, quiet, step } from './fixtures/hand-grenade.mjs';

function speed(v) {
  return Math.hypot(v.x, v.y, v.z);
}

function near(actual, expected, epsilon = 1e-9) {
  assert.ok(Math.abs(actual - expected) <= epsilon, `${actual} vs ${expected}`);
}

function nearVec(actual, expected, epsilon = 1e-9) {
  near(actual.x, expected.x, epsilon);
  near(actual.y, expected.y, epsilon);
  near(actual.z, expected.z, epsilon);
}

function thrownEvent(game) {
  const event = game.events.find((entry) => entry.type === 'hand_grenade_thrown');
  assert.ok(event, 'hand_grenade_thrown');
  return event;
}

/** Hold for `hold` ticks after the charge starts, then release. `0` is one sample. */
function releaseAfter(player, hold, extra = {}) {
  const game = createGame();
  if (hold === 0) {
    step(game, player, { grenadePressed: true, grenadeReleased: true, grenadeHeld: false, ...extra });
    return { game, thrown: thrownEvent(game) };
  }
  step(game, player, { grenadePressed: true, grenadeHeld: true, ...extra });
  if (hold > 1) step(game, player, { grenadeHeld: true, ...extra }, hold - 1);
  step(game, player, { grenadeReleased: true, grenadeHeld: false, ...extra });
  return { game, thrown: thrownEvent(game) };
}

function axisGap(player, point) {
  const capsule = capsuleOf(player);
  const ab = {
    x: capsule.b.x - capsule.a.x,
    y: capsule.b.y - capsule.a.y,
    z: capsule.b.z - capsule.a.z,
  };
  const len2 = ab.x * ab.x + ab.y * ab.y + ab.z * ab.z;
  const ap = { x: point.x - capsule.a.x, y: point.y - capsule.a.y, z: point.z - capsule.a.z };
  const t = len2 > 1e-12
    ? Math.max(0, Math.min(1, (ap.x * ab.x + ap.y * ab.y + ap.z * ab.z) / len2))
    : 0;
  const gap = Math.hypot(ap.x - ab.x * t, ap.y - ab.y * t, ap.z - ab.z * t);
  return Math.max(0, gap - capsule.radius);
}

test('charge strength maps 0 to 120 ticks onto 0.3 to 1.0', () => {
  const expected = [9, 19.5, 30, 30];
  for (const [index, hold] of [0, 60, 120, 200].entries()) {
    const player = spawnPlayer('light');
    const { thrown } = releaseAfter(player, hold);
    const component = 30 * (0.3 + 0.7 * Math.min(hold, 120) / 120);
    near(component, expected[index]);
    near(speed(thrown.velocity), expected[index]);
    near(speed(player.velocity), 0, 1e-6);
  }
});

test('fuse starts on release not on press', () => {
  for (const hold of [60, 120]) {
    const player = spawnPlayer('light');
    const { game, thrown } = releaseAfter(player, hold);
    const releaseTick = thrown.tick;
    const grenade = game.throwables.find((item) => item.id === thrown.id);
    assert.equal(grenade.fuseTick, releaseTick + 240);
    assert.equal(game.events.some((event) => event.type === 'throwable_detonated'), false);
    assert.equal(player.hp, 100);
    for (let i = 0; i < 239; i++) {
      step(game, player, {});
      assert.equal(game.tick, releaseTick + 1 + i);
      assert.equal(game.events.some((event) => event.type === 'throwable_detonated'), false);
      assert.equal(player.hp, 100);
    }
    step(game, player);
    const boom = game.events.find((event) => event.type === 'throwable_detonated');
    assert.ok(boom);
    assert.equal(boom.tick, releaseTick + 240);
    assert.equal(game.tick, releaseTick + 240);
  }
});

test('moving thrower inherits full velocity', () => {
  const yaw = -Math.PI / 2;
  const pitch = 0.4;
  const still = spawnPlayer('light');
  still.position = { x: 0, y: 400, z: 0 };
  still.velocity = { x: 0, y: 0, z: 0 };
  still.grounded = false;
  const moving = spawnPlayer('light');
  moving.position = { x: 0, y: 400, z: 0 };
  moving.velocity = { x: 10, y: 0, z: 0 };
  moving.grounded = false;
  const quietThrow = { grenadePressed: true, grenadeReleased: true, grenadeHeld: false, yaw, pitch };
  const stillGame = createGame();
  const movingGame = createGame();
  step(stillGame, still, quietThrow);
  step(movingGame, moving, quietThrow);
  const a = thrownEvent(stillGame).velocity;
  const b = thrownEvent(movingGame).velocity;
  // (L + 10) - L is one ulp under 10. The added component is still exactly 10.
  near(b.x - a.x, 10);
  near(b.y - a.y, 0);
  near(b.z - a.z, 0);
  near(b.x, a.x + 10);
  near(b.y, a.y);
  near(b.z, a.z);
});

test('cancel on input clear throws nothing', () => {
  const game = createGame();
  const player = spawnPlayer('light');
  step(game, player, { grenadePressed: true, grenadeHeld: true });
  assert.equal(player.hand.handGrenade, THROWABLES.pools.handGrenade.light);
  assert.ok(player.throwCharge);
  assert.equal(game.throwables.length, 0);
  step(game, player, { grenadeHeld: false, grenadePressed: false, grenadeReleased: false });
  assert.equal(player.hand.handGrenade, THROWABLES.pools.handGrenade.light);
  assert.equal(player.throwCharge, null);
  assert.equal(game.throwables.length, 0);
  const canceled = game.events.filter((event) => event.type === 'hand_grenade_charge_canceled');
  assert.equal(canceled.length, 1);
});

test('throw lock blocks a second throw for 60 ticks', () => {
  const game = createGame();
  const player = spawnPlayer('light');
  step(game, player, { grenadePressed: true, grenadeReleased: true, grenadeHeld: false });
  const throwTick = game.tick;
  assert.equal(player.throwReadyTick, throwTick + 60);
  assert.equal(player.hand.handGrenade, THROWABLES.pools.handGrenade.light - 1);
  step(game, player, {}, 29);
  assert.equal(game.tick, throwTick + 29);
  step(game, player, { grenadePressed: true, grenadeHeld: true });
  assert.equal(game.tick, throwTick + 30);
  assert.equal(player.throwCharge, null);
  assert.equal(game.events.some((event) => event.type === 'hand_grenade_charge_started'), false);
  step(game, player, { grenadeHeld: true }, 29);
  assert.equal(game.tick, throwTick + 59);
  assert.equal(player.throwCharge, null);
  step(game, player, { grenadeHeld: true });
  assert.equal(game.tick, throwTick + 60);
  assert.equal(player.throwCharge.startTick, throwTick + 60);
  assert.equal(player.hand.handGrenade, THROWABLES.pools.handGrenade.light - 1);
  assert.equal(game.throwables.length, 1);
});

test('impact does not detonate before fuse', () => {
  const game = createGame();
  const player = spawnPlayer('light');
  player.position = { x: 12, y: 80, z: 3 };
  player.velocity = { x: 0, y: 0, z: 0 };
  player.grounded = false;
  game.targets = [];
  const yaw = quiet.yaw;
  const pitch = 0;
  game.solids = [faceWall(player, SUITS.light.eyeHeight, yaw, pitch, 1.2)];
  step(game, player, { grenadePressed: true, grenadeReleased: true, grenadeHeld: false, yaw, pitch });
  const thrown = thrownEvent(game);
  let bounced = null;
  for (let i = 0; i < 80 && !bounced; i++) {
    step(game, player, { yaw, pitch });
    bounced = game.events.find((event) => event.type === 'throwable_bounced');
    assert.equal(game.events.some((event) => event.type === 'throwable_detonated'), false);
    assert.equal(player.hp, 100);
  }
  assert.ok(bounced, 'grenade reached the wall');
  nearVec(bounced.velocity, grenadeBounce(bounced.incoming, bounced.normal));
  assert.ok(speed(bounced.velocity) < speed(bounced.incoming));
  const releaseTick = thrown.tick;
  while (game.tick < releaseTick + 240) {
    step(game, player, { yaw, pitch });
    if (game.tick < releaseTick + 240) {
      assert.equal(game.events.some((event) => event.type === 'throwable_detonated'), false);
    }
  }
  const boom = game.events.find((event) => event.type === 'throwable_detonated');
  assert.ok(boom);
  assert.equal(boom.tick, releaseTick + 240);
  assert.equal(game.throwables.length, 0);
});

test('light grenade jump costs 75 HP and launches', () => {
  const blastRadius = THROWABLES.handGrenade.blastRadius;
  const maxDamage = THROWABLES.handGrenade.maxDamage;

  function jump(suit) {
    const game = createGame();
    const player = spawnPlayer(suit);
    game.targets = [];
    const before = player.velocity.y;
    step(game, player, { pitch: -1.45, grenadePressed: true, grenadeReleased: true, grenadeHeld: false });
    const thrown = thrownEvent(game);
    assert.ok(Math.abs(thrown.strength - 0.3) <= 1e-9);
    let rested = null;
    for (let i = 0; i < 239; i++) {
      step(game, player, { pitch: -1.45 });
      assert.equal(player.hp, player.maxHp);
      assert.equal(game.events.some((event) => event.type === 'throwable_detonated'), false);
      const grenade = game.throwables[0];
      if (grenade && grenade.state === 'resting') {
        rested = {
          position: { ...grenade.position },
          normal: { ...grenade.supportNormal },
        };
      }
    }
    assert.ok(rested, `${suit} grenade rested`);
    // Detonation origin is the rest point lifted 0.02 m along the support normal.
    const origin = {
      x: rested.position.x + rested.normal.x * SURFACE_BIAS,
      y: rested.position.y + rested.normal.y * SURFACE_BIAS,
      z: rested.position.z + rested.normal.z * SURFACE_BIAS,
    };
    const surface = axisGap(player, origin);
    const f = Math.max(0, Math.min(1, 1 - surface / blastRadius));
    step(game, player, { pitch: -1.45 });
    const damage = game.events.find((event) => event.type === 'damage_applied' && event.self === true);
    const impulse = game.events.find((event) => event.type === 'impulse_applied');
    assert.ok(damage);
    assert.ok(impulse);
    const coverage = damage.coverage;
    return {
      hp: player.hp,
      expectedHp: player.maxHp - maxDamage * f * coverage,
      f,
      coverage,
      grounded: player.grounded,
      velocity: { ...player.velocity },
      impulse: impulse.impulse,
      before,
      position: { ...player.position },
    };
  }

  const light = jump('light');
  assert.ok(light.hp >= 25 && light.hp <= 27, `hp ${light.hp}`);
  near(light.hp, light.expectedHp, 1e-6);
  // Tribes 1 kickback 100 against the disc's 150: about 10.7 m/s at the centre.
  const up = light.velocity.y - light.before;
  const most = THROWABLES.handGrenade.maxImpulse;
  assert.ok(up >= 0.8 * most && up <= most, `up ${up}`);
  assert.equal(light.grounded, false);
  assert.equal(light.before, 0);

  const heavy = jump('heavy');
  // The suits rest at different offsets, so the impulse directions differ.
  // Per unit of falloff, heavy magnitude is the light magnitude divided by 1.8.
  const lightFalloff = light.f * light.coverage;
  const heavyFalloff = heavy.f * heavy.coverage;
  near(speed(heavy.impulse) / heavyFalloff, speed(light.impulse) / lightFalloff / 1.8, 1e-6);

  function land() {
    const game = createGame();
    const player = spawnPlayer('light');
    game.targets = [];
    step(game, player, { pitch: -1.45, grenadePressed: true, grenadeReleased: true, grenadeHeld: false });
    step(game, player, { pitch: -1.45 }, 240 + 500);
    return { hp: player.hp, position: { ...player.position } };
  }
  const first = land();
  const second = land();
  assert.equal(first.hp, second.hp);
  assert.ok(first.hp >= 25 && first.hp <= 27);
  assert.deepEqual(first.position, second.position);
});

test('blocked origin rejects without consuming', () => {
  const game = createGame();
  const player = spawnPlayer('light');
  player.position = { x: 20, y: 80, z: -10 };
  player.velocity = { x: 0, y: 0, z: 0 };
  const yaw = quiet.yaw;
  const pitch = 0;
  game.solids = [faceWall(player, SUITS.light.eyeHeight, yaw, pitch, 0.05)];
  game.targets = [];
  step(game, player, { grenadePressed: true, grenadeReleased: true, grenadeHeld: false, yaw, pitch });
  const rejected = game.events.filter((event) => event.type === 'throw_rejected');
  assert.equal(rejected.length, 1);
  assert.equal(rejected[0].reason, 'blocked');
  assert.equal(rejected[0].item, 'handGrenade');
  assert.equal(player.hand.handGrenade, THROWABLES.pools.handGrenade.light);
  assert.equal(game.throwables.length, 0);
});

test('owner cap of five live grenades', () => {
  const game = createGame();
  const player = spawnPlayer('light');
  player.position = { x: 0, y: 300, z: 0 };
  player.velocity = { x: 0, y: 0, z: 0 };
  player.grounded = false;
  player.hand.handGrenade = 6;
  game.targets = [];
  for (let n = 0; n < 5; n++) {
    player.throwReadyTick = 0;
    step(game, player, { grenadePressed: true, grenadeReleased: true, grenadeHeld: false, pitch: 0.2 });
    assert.equal(game.events.some((event) => event.type === 'hand_grenade_thrown'), true, `throw ${n}`);
    assert.equal(game.events.some((event) => event.type === 'throw_rejected'), false, `throw ${n}`);
  }
  assert.equal(game.throwables.length, 5);
  assert.equal(player.hand.handGrenade, 1);
  player.throwReadyTick = 0;
  step(game, player, { grenadePressed: true, grenadeReleased: true, grenadeHeld: false, pitch: 0.2 });
  const rejected = game.events.filter((event) => event.type === 'throw_rejected');
  assert.equal(rejected.length, 1);
  assert.equal(rejected[0].reason, 'owner_cap');
  assert.equal(player.hand.handGrenade, 1);
  assert.equal(game.throwables.length, 5);
});

test('hand grenade bounces off a station wall and does not blast through it', () => {
  const game = createGame();
  const player = spawnPlayer('light');
  const pier = layoutById('home').solids.find((solid) => solid.id === 'home-pier-west');
  const midY = (pier.min.y + pier.max.y) / 2;
  const yaw = quiet.yaw;
  const pitch = 0;
  player.position = { x: pier.min.x - 1.2, y: midY - SUITS.light.eyeHeight, z: -18 };
  player.velocity = { x: 0, y: 0, z: 0 };
  player.grounded = false;
  game.targets = [];
  const victim = {
    id: 'raider',
    armourId: 'light',
    alive: true,
    hp: 100,
    maxHp: 100,
    teamId: 'raiders',
    velocity: { x: 0, y: 0, z: 0 },
    position: { x: pier.max.x + 0.8, y: player.position.y, z: -18 },
  };
  game.actors = [victim];
  const before = victim.hp;
  step(game, player, { grenadePressed: true, grenadeReleased: true, grenadeHeld: false, yaw, pitch });
  const thrown = thrownEvent(game);
  let bounced = null;
  let seen = false;
  const watch = () => {
    const grenade = game.throwables.find((item) => item.kind === 'handGrenade' && !item.destroyed);
    if (!grenade) return;
    seen = true;
    assert.ok(
      grenade.position.x < pier.min.x + 1e-4,
      `centre ${grenade.position.x} crossed the near face ${pier.min.x}`,
    );
  };
  watch();
  while (game.tick < thrown.tick + THROWABLES.handGrenade.fuseTicks) {
    step(game, player, { yaw, pitch });
    watch();
    if (!bounced) bounced = game.events.find((event) => event.type === 'throwable_bounced');
  }
  assert.equal(seen, true);
  assert.ok(bounced, 'grenade reached the wall');
  assert.ok(bounced.normal.x < 0, `normal ${bounced.normal.x}`);
  const boom = game.events.find((event) => event.type === 'throwable_detonated');
  assert.ok(boom);
  assert.equal(boom.tick, thrown.tick + THROWABLES.handGrenade.fuseTicks);
  assert.equal(victim.hp, before);
  assert.equal(game.events.some((event) => event.type === 'damage_applied' && event.targetId === 'raider'), false);
});
