import test from 'node:test';
import assert from 'node:assert/strict';
import { FINDER, THROWABLES } from '../public/weapons.js';
import { createPlayer } from '../public/physics.js';
import { handPoolsFor, refitHandPools } from '../public/loadouts.js';
import { clearAttempt, createGame, spawnPlayer, stepSimulation } from '../public/game.js';

test('throwables config holds every section 2.1 value', () => {
  assert.equal(THROWABLES.version, 'lf-throwables-1');
  assert.equal(FINDER.version, 'lf-throwables-1');
  assert.deepEqual(THROWABLES.pools.handGrenade, { light: 3, medium: 4, heavy: 5 });
  assert.deepEqual(THROWABLES.pools.mine, { light: 2, medium: 2, heavy: 3 });
  assert.deepEqual(THROWABLES.pools.beacon, { light: 3, medium: 3, heavy: 3 });

  const grenade = THROWABLES.handGrenade;
  assert.equal(grenade.chargeTicks, 120);
  assert.equal(grenade.strengthMin, 0.3);
  assert.equal(grenade.strengthMax, 1);
  assert.equal(grenade.maxLaunchSpeed, 30);
  assert.equal(grenade.inheritance, 1);
  assert.equal(grenade.upBias, 0.25);
  assert.equal(grenade.gravity, 20);
  assert.equal(grenade.radius, 0.12);
  assert.equal(grenade.restitution, 0.15);
  assert.equal(grenade.tangentRetention, 0.75);
  assert.equal(grenade.ownerGraceTicks, 30);
  assert.equal(grenade.fuseTicks, 240);
  assert.equal(grenade.maxDamage, 75);
  assert.equal(grenade.blastRadius, 10);
  assert.equal(grenade.maxImpulse, 18);
  assert.equal(grenade.damageable, false);
  assert.equal(grenade.livePerOwner, 5);
  assert.equal(grenade.liveWorld, 32);
  assert.equal(grenade.originForward, 0.45);
  assert.equal(grenade.originRight, 0.16);
  assert.equal(grenade.originDown, 0.15);
  assert.equal(grenade.blockedClearance, 0.13);

  const mine = THROWABLES.mine;
  assert.equal(mine.launchSpeed, 12);
  assert.equal(mine.inheritance, 1);
  assert.equal(mine.upBias, 0.25);
  assert.equal(mine.gravity, 20);
  assert.equal(mine.radius, 0.15);
  assert.equal(mine.restitution, 0.1);
  assert.equal(mine.tangentRetention, 0.6);
  assert.equal(mine.ownerGraceTicks, 30);
  assert.equal(mine.restSpeed, 0.5);
  assert.equal(mine.supportDot, 0.7);
  assert.equal(mine.settleTicks, 120);
  assert.equal(mine.unarmedTimeoutTicks, 1200);
  assert.equal(mine.crowdingRadius, 1);
  assert.equal(mine.triggerRadius, 2.5);
  assert.equal(mine.durability, 30);
  assert.equal(mine.mineDamageFactor, 0.25);
  assert.equal(mine.maxDamage, 110);
  assert.equal(mine.blastRadius, 10);
  assert.equal(mine.maxImpulse, 24);
  assert.equal(mine.livePerOwner, 3);
  assert.equal(mine.liveWorld, 24);

  const beacon = THROWABLES.beacon;
  assert.equal(beacon.rayLength, 3);
  assert.equal(beacon.supportDot, 0.5);
  assert.equal(beacon.clearanceBeacon, 1);
  assert.equal(beacon.clearanceCapsule, 0.3);
  assert.equal(beacon.targetLift, 0.3);
  assert.equal(beacon.durability, 10);
  assert.equal(beacon.expiryTicks, 14400);
  assert.equal(beacon.removalReach, 3);
  assert.equal(beacon.deployedPerOwner, 3);
  assert.equal(beacon.deployedWorld, 24);

  assert.equal(THROWABLES.shared.throwLockTicks, 60);
  assert.equal(THROWABLES.shared.rejectionIntervalTicks, 60);
  assert.equal(THROWABLES.shared.explosionsPerTick, 128);

  assert.equal(FINDER.id, 'finder');
  assert.equal(FINDER.slotCost, 1);
  assert.equal(FINDER.minEnergy, 0.05);
  assert.equal(FINDER.demandPerSecond, 0.15);
  assert.equal(FINDER.rayLength, 1000);
  assert.equal(FINDER.cueCooldownTicks, 1800);
  assert.equal(FINDER.helperIntervalTicks, 12);
  assert.equal(FINDER.helperRange, 1000);
});

test('spawn grants full hand pools per suit', () => {
  const expected = {
    light: { handGrenade: 3, mine: 2, beacon: 3 },
    medium: { handGrenade: 4, mine: 2, beacon: 3 },
    heavy: { handGrenade: 5, mine: 3, beacon: 3 },
  };
  for (const suit of ['light', 'medium', 'heavy']) {
    const player = spawnPlayer(suit);
    assert.deepEqual(player.hand, expected[suit], suit);
    assert.deepEqual(player.hand, handPoolsFor(suit));
    assert.deepEqual(player.handSupply, { handGrenade: 0, mine: 0, beacon: 0 });
    assert.equal(player.throwReadyTick, 0);
    assert.equal(player.throwCharge, null);
    assert.equal(player.throwLatch, false);
    assert.equal(player.finderCueReadyTick, 0);
    assert.deepEqual(player.rejectNoticeTick, {});
    assert.deepEqual(player.finder, {
      active: false, startTick: null, needsRelease: false,
      point: null, normal: null, hitKind: null, range: null,
    });
    const game = createGame();
    assert.deepEqual(game.throwables, []);
    assert.deepEqual(game.beacons, []);
  }
});

test('refit clamps hand pools and grants nothing', () => {
  const heavy = spawnPlayer('heavy');
  assert.equal(heavy.hand.handGrenade, 5);
  assert.equal(heavy.hand.mine, 3);
  heavy.throwReadyTick = 80;
  heavy.finderCueReadyTick = 400;
  heavy.handSupply.handGrenade = 0.4;
  refitHandPools(heavy, 'light');
  assert.equal(heavy.hand.handGrenade, 3);
  assert.equal(heavy.hand.mine, 2);
  assert.equal(heavy.hand.beacon, 3);
  assert.equal(heavy.throwReadyTick, 80);
  assert.equal(heavy.finderCueReadyTick, 400);
  assert.deepEqual(heavy.handSupply, { handGrenade: 0, mine: 0, beacon: 0 });

  const light = spawnPlayer('light');
  light.hand.handGrenade = 1;
  light.hand.mine = 2;
  refitHandPools(light, 'heavy');
  assert.equal(light.hand.handGrenade, 1);
  assert.equal(light.hand.mine, 2);
  assert.equal(light.hand.beacon, 3);
});

test('restart clears throwable state', () => {
  const game = createGame();
  const player = spawnPlayer('heavy');
  player.throwReadyTick = 55;
  player.finderCueReadyTick = 1800;
  player.throwCharge = { startTick: 4 };
  player.throwLatch = true;
  player.hand.handGrenade = 1;
  game.throwables.push({ id: 9, kind: 'handGrenade', ownerId: 'player' });
  game.beacons.push({ id: 4, ownerId: 'player' });
  clearAttempt(player, game, 'heavy');
  assert.equal(player.throwReadyTick, 0);
  assert.equal(player.finderCueReadyTick, 0);
  assert.equal(player.throwCharge, null);
  assert.equal(player.throwLatch, false);
  assert.deepEqual(game.throwables, []);
  assert.deepEqual(game.beacons, []);
  assert.deepEqual(player.hand, { handGrenade: 5, mine: 3, beacon: 3 });
});

test('createPlayer gains full hand pools on the first combat tick and a spent pool stays spent', () => {
  const idle = {
    yaw: -Math.PI / 2, pitch: 0, forward: 0, right: 0,
    ski: false, jet: false, fire: false,
  };
  for (const suit of ['light', 'medium', 'heavy']) {
    const player = createPlayer(suit);
    assert.equal(player.hand, undefined);
    const game = createGame();
    stepSimulation(game, player, idle);
    assert.equal(game.tick, 1);
    assert.deepEqual(player.hand, handPoolsFor(suit));
    player.hand.handGrenade = 0;
    player.hand.mine = 0;
    player.hand.beacon = 1;
    for (let i = 0; i < 10; i++) stepSimulation(game, player, idle);
    assert.equal(player.hand.handGrenade, 0);
    assert.equal(player.hand.mine, 0);
    assert.equal(player.hand.beacon, 1);
    assert.deepEqual(player.handSupply, { handGrenade: 0, mine: 0, beacon: 0 });
  }
});
