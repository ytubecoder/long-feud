import test from 'node:test';
import assert from 'node:assert/strict';
import { SURFACE_BIAS, THROWABLES } from '../public/weapons.js';
import { getTeamTargetPoints } from '../public/throwables.js';
import { refitHandPools } from '../public/loadouts.js';
import { createGame, spawnPlayer, stepSimulation } from '../public/game.js';
import { heightAt } from '../public/terrain.js';
import { servicePositions } from '../public/world-layout.js';
import { DT, Y, place, step } from './fixtures/mines.mjs';

const EYE = 1.7;
const AIM_2M = Math.atan2(-EYE, 2);

function flat() {
  const game = createGame();
  const player = spawnPlayer('light');
  place(player, 0, Y, 0);
  game.solids = [{ id: 'floor', y: Y }];
  return { game, player };
}

function rejected(game, reason) {
  const found = game.events.filter((event) => event.type === 'placement_rejected');
  assert.equal(found.length, 1);
  assert.equal(found[0].item, 'beacon');
  assert.equal(found[0].reason, reason);
}

function lookAt(eye, point) {
  const dx = point.x - eye.x;
  const dy = point.y - eye.y;
  const dz = point.z - eye.z;
  return {
    yaw: Math.atan2(-dx, -dz),
    pitch: Math.atan2(dy, Math.hypot(dx, dz)),
  };
}

test('beacon places on flat ground within 3 m', () => {
  const { game, player } = flat();
  player.hp = 50;
  player.medkit = { delivered: 0, elapsed: 0 };
  const lock = player.throwReadyTick || 0;
  step(game, player, { beaconPressed: true, pitch: AIM_2M });
  assert.equal(game.beacons.length, 1);
  assert.equal(player.hand.beacon, THROWABLES.pools.beacon.light - 1);
  const beacon = game.beacons[0];
  assert.ok(Math.abs(beacon.position.x - 2) <= 1e-6);
  assert.ok(Math.abs(beacon.position.y - (Y + SURFACE_BIAS)) <= 1e-6);
  assert.equal(beacon.expireTick, game.tick + THROWABLES.beacon.expiryTicks);
  const points = getTeamTargetPoints(game, 'home');
  assert.equal(points.length, 1);
  assert.equal(points[0].kind, 'beacon');
  assert.equal(points[0].id, beacon.id);
  assert.ok(Math.abs(points[0].point.x - beacon.position.x) <= 1e-9);
  assert.ok(Math.abs(points[0].point.y - (beacon.position.y + 0.3)) <= 1e-9);
  // position is already 0.02 m off the surface, so the published point is 0.32 m up.
  assert.ok(Math.abs(points[0].point.y - (Y + 0.32)) <= 1e-6);
  assert.ok(player.medkit);
  assert.equal(player.throwReadyTick || 0, lock);
  assert.equal(game.events.filter((event) => event.type === 'beacon_placed').length, 1);

  // A light eye 2.5 m over flat ground is 3.02 m of ray, past the 3.0 m cast.
  const miss = flat();
  const pool = miss.player.hand.beacon;
  step(miss.game, miss.player, { beaconPressed: true, pitch: Math.atan2(-EYE, 2.5) });
  rejected(miss.game, 'no_surface');
  assert.equal(miss.player.hand.beacon, pool);
  assert.equal(miss.game.beacons.length, 0);
});

test('invalid placement consumes nothing', () => {
  const pool = THROWABLES.pools.beacon.light;

  const sky = flat();
  sky.game.solids = [];
  step(sky.game, sky.player, { beaconPressed: true, pitch: 1 });
  rejected(sky.game, 'no_surface');
  assert.equal(sky.player.hand.beacon, pool);
  assert.equal(sky.game.beacons.length, 0);

  const distant = flat();
  distant.game.solids = [{
    id: 'far-wall',
    min: { x: 3.5, y: Y - 4, z: -8 },
    max: { x: 3.9, y: Y + 8, z: 8 },
  }];
  step(distant.game, distant.player, { beaconPressed: true, pitch: 0 });
  rejected(distant.game, 'no_surface');
  assert.equal(distant.player.hand.beacon, pool);
  assert.equal(distant.game.beacons.length, 0);

  const steep = flat();
  // A 70° slope is not an axis-aligned box. A vertical face has normal.y = 0,
  // which is still below the 0.5 support dot, so placement stays too_steep.
  steep.game.solids = [{
    id: 'slope',
    min: { x: 1, y: Y - 1, z: -4 },
    max: { x: 1.4, y: Y + 4, z: 4 },
  }];
  step(steep.game, steep.player, { beaconPressed: true, pitch: 0 });
  rejected(steep.game, 'too_steep');
  assert.equal(steep.player.hand.beacon, pool);
  assert.equal(steep.game.beacons.length, 0);

  const crowd = flat();
  crowd.game.beacons.push({
    id: crowd.game.nextId++,
    ownerId: 'other',
    teamId: 'raiders',
    position: { x: 2 + 0.8, y: Y + SURFACE_BIAS, z: 0 },
    normal: { x: 0, y: 1, z: 0 },
    hp: 10,
    placedTick: 0,
    expireTick: 1e9,
    destroyed: false,
  });
  step(crowd.game, crowd.player, { beaconPressed: true, pitch: AIM_2M });
  rejected(crowd.game, 'crowded');
  assert.equal(crowd.player.hand.beacon, pool);
  assert.equal(crowd.game.beacons.length, 1);
});

test('owner cap of three deployed', () => {
  const { game, player } = flat();
  for (let i = 0; i < 3; i++) {
    place(player, i * 4, Y, 0);
    step(game, player, { beaconPressed: true, pitch: AIM_2M });
    assert.equal(game.beacons.length, i + 1, `placement ${i + 1}`);
  }
  assert.equal(player.hand.beacon, 0);
  player.hand.beacon = THROWABLES.pools.beacon.light;
  place(player, 16, Y, 0);
  step(game, player, { beaconPressed: true, pitch: AIM_2M });
  rejected(game, 'owner_cap');
  assert.equal(player.hand.beacon, THROWABLES.pools.beacon.light);
  assert.equal(game.beacons.length, 3);
});

test('F prefers the station inside the service volume', () => {
  const game = createGame();
  const player = spawnPlayer('light');
  const spot = servicePositions('home')[4];
  player.position = { x: spot.x, y: heightAt(spot.x, spot.z) + 0.035, z: spot.z };
  player.velocity = { x: 0, y: 0, z: 0 };
  player.grounded = true;
  const eye = { x: player.position.x, y: player.position.y + EYE, z: player.position.z };
  const beacon = {
    id: game.nextId++,
    ownerId: player.id,
    teamId: player.teamId,
    position: { x: eye.x, y: eye.y, z: eye.z + 2 },
    normal: { x: 0, y: 1, z: 0 },
    hp: THROWABLES.beacon.durability,
    placedTick: 0,
    expireTick: 1e9,
    destroyed: false,
  };
  game.beacons.push(beacon);
  const pool = player.hand.beacon;
  const point = {
    x: beacon.position.x,
    y: beacon.position.y + THROWABLES.beacon.targetLift,
    z: beacon.position.z,
  };
  const aim = lookAt(eye, point);
  stepSimulation(game, player, {
    fire: false, ski: false, jet: false, jumpPressed: false, forward: 0, right: 0,
    shieldPressed: false, refitPressed: true, yaw: aim.yaw, pitch: aim.pitch,
  }, DT);
  assert.ok(player.refit);
  assert.equal(player.refit.started, true);
  assert.ok(player.refit.ticks >= 1);
  assert.equal(game.beacons.includes(beacon), true);
  assert.equal(game.events.some((event) => event.type === 'beacon_removed'), false);
  assert.equal(player.hand.beacon, pool);
});

test('F removes an aimed own beacon outside stations', () => {
  const { game, player } = flat();
  const pool = player.hand.beacon;
  step(game, player, { beaconPressed: true, pitch: AIM_2M });
  const beacon = game.beacons[0];
  const eye = { x: player.position.x, y: player.position.y + EYE, z: player.position.z };
  const point = {
    x: beacon.position.x,
    y: beacon.position.y + THROWABLES.beacon.targetLift,
    z: beacon.position.z,
  };
  const aim = lookAt(eye, point);
  step(game, player, { beaconRemovePressed: true, yaw: aim.yaw, pitch: aim.pitch });
  assert.equal(game.beacons.length, 0);
  assert.equal(player.hand.beacon, pool - 1);
  const removed = game.events.filter((event) => event.type === 'beacon_removed');
  assert.equal(removed.length, 1);
  assert.equal(removed[0].id, beacon.id);
});

test('beacon expires at 120 s', () => {
  const { game, player } = flat();
  step(game, player, { beaconPressed: true, pitch: AIM_2M });
  const beacon = game.beacons[0];
  const placedTick = beacon.placedTick;
  assert.equal(beacon.expireTick - placedTick, 14400);
  step(game, player, {}, beacon.expireTick - 1 - game.tick);
  assert.equal(game.tick, placedTick + 14399);
  assert.equal(game.beacons.length, 1);
  assert.equal(game.events.some((event) => event.type === 'beacon_expired'), false);
  step(game, player);
  assert.equal(game.tick, placedTick + 14400);
  assert.equal(game.beacons.length, 0);
  const expired = game.events.filter((event) => event.type === 'beacon_expired');
  assert.equal(expired.length, 1);
  assert.equal(expired[0].id, beacon.id);
});

test('hostile blast destroys beacon; friendly does nothing', () => {
  function blast(ownerId, teamId) {
    const game = createGame();
    const player = spawnPlayer('light');
    place(player, 0, 520, -40);
    const beacon = {
      id: game.nextId++,
      ownerId: 'player',
      teamId: 'home',
      position: { x: 0, y: Y, z: 0 },
      normal: { x: 0, y: 1, z: 0 },
      hp: 10,
      placedTick: 0,
      expireTick: 1e9,
      destroyed: false,
    };
    game.beacons.push(beacon);
    const centreY = Y + 0.25;
    game.targets = [{
      id: 'post',
      position: { x: 0.78, y: centreY, z: 0 },
      radius: 0.2,
      respawn: 0,
      hp: 1e9,
      maxHp: 1e9,
      kind: 'practice',
      teamId: null,
    }];
    game.projectiles.push({
      id: game.nextId++,
      age: 0,
      weaponId: 'disc',
      position: { x: 1.3, y: centreY, z: 0 },
      aim: { x: -1, y: 0, z: 0 },
      shooterVelocity: { x: 0, y: 0, z: 0 },
      ownerId,
      teamId,
    });
    step(game, player);
    return { game, beacon };
  }

  const hostile = blast('raider', 'raiders');
  assert.equal(hostile.game.beacons.includes(hostile.beacon), false);
  const destroyed = hostile.game.events.filter((event) => event.type === 'beacon_destroyed');
  assert.equal(destroyed.length, 1);
  assert.equal(destroyed[0].id, hostile.beacon.id);
  assert.equal(hostile.game.events.some((event) => event.type === 'throwable_detonated'), false);

  const friendly = blast('ally', 'home');
  assert.equal(friendly.beacon.hp, 10);
  assert.equal(friendly.game.beacons.includes(friendly.beacon), true);
  assert.equal(friendly.game.events.some((event) => event.type === 'beacon_destroyed'), false);
});

test('refit does not duplicate deployed beacons', () => {
  const { game, player } = flat();
  for (let i = 0; i < 3; i++) {
    place(player, i * 4, Y, 0);
    step(game, player, { beaconPressed: true, pitch: AIM_2M });
  }
  assert.equal(player.hand.beacon, 0);
  assert.equal(game.beacons.length, 3);
  const ids = game.beacons.map((beacon) => beacon.id);
  refitHandPools(player, 'heavy', game);
  assert.equal(player.hand.beacon, 0);
  assert.deepEqual(game.beacons.map((beacon) => beacon.id), ids);
  player.hand.beacon = THROWABLES.pools.beacon.heavy;
  place(player, 16, Y, 0);
  step(game, player, { beaconPressed: true, pitch: AIM_2M });
  rejected(game, 'owner_cap');
  assert.equal(player.hand.beacon, THROWABLES.pools.beacon.heavy);
  assert.deepEqual(game.beacons.map((beacon) => beacon.id), ids);
});
