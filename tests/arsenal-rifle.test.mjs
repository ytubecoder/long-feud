import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlayer } from '../public/physics.js';
import { armEdge, consumeEdge } from '../public/input.js';
import { equipLoadout, validateLoadout } from '../public/loadouts.js';
import { WEAPONS } from '../public/weapons.js';
import { fresh, loft, play, poseActorOnAim, simulate } from './fixtures/arsenal.mjs';

const YAW = -Math.PI / 2;

function aim(extra = {}) {
  return { fire: false, firePressed: false, jet: false, yaw: YAW, pitch: 0, forward: 0, right: 0, ski: false, ...extra };
}

function near(actual, expected, epsilon = 1e-9) {
  assert.ok(Math.abs(actual - expected) <= epsilon, `${actual} vs ${expected}`);
}

test('rifle legal only on light with energy pack', () => {
  assert.equal(WEAPONS.laserRifle.released, false);
  const preset = { slots: ['laserRifle', 'disc', 'chaingun'], pack: 'energy', medkits: 1 };
  assert.equal(validateLoadout('light', preset).ok, true);
  assert.equal(validateLoadout('medium', { slots: ['laserRifle'], pack: 'energy' }).reason, 'item_requires_light');
  assert.equal(validateLoadout('heavy', { slots: ['laserRifle'], pack: 'energy' }).reason, 'item_requires_light');
  for (const pack of ['shield', 'battery', 'plasma']) {
    const result = validateLoadout('light', { slots: ['laserRifle'], pack });
    assert.equal(result.ok, false, pack);
    assert.equal(result.reason, 'item_requires_energy_pack');
  }
  const player = createPlayer('light');
  const before = {
    slots: [...player.slots],
    pack: player.pack,
    selected: player.selected,
    ammo: { ...player.ammo },
  };
  const rejected = equipLoadout(player, { slots: ['laserRifle', 'disc', 'grenade'], pack: 'shield' });
  assert.equal(rejected.reason, 'item_requires_energy_pack');
  assert.deepEqual(player.slots, before.slots);
  assert.equal(player.pack, before.pack);
  assert.equal(player.selected, before.selected);
  assert.deepEqual(player.ammo, before.ammo);
});

test('rifle full charge spends 0.60 and deals 75', () => {
  const { game, player } = fresh('light', 'laserRifle');
  loft(player);
  player.energy = 1;
  const hostile = poseActorOnAim(player, 20, { yaw: YAW, id: 'foe' });
  game.actors = [hostile];
  const events = play(game, player, aim({ firePressed: true }), 1);
  near(player.energy, 0.4);
  assert.equal(hostile.hp, 25);
  assert.equal(events.filter((event) => event.type === 'weapon_fired').length, 1);
  assert.equal(events.find((event) => event.type === 'ray_fired').rawDamage, 75);
});

test('rifle partial charge is linear', () => {
  const { game, player } = fresh('light', 'laserRifle');
  loft(player);
  player.energy = 0.45;
  const hostile = poseActorOnAim(player, 20, { yaw: YAW, id: 'foe' });
  game.actors = [hostile];
  play(game, player, aim({ firePressed: true }), 1);
  near(player.energy, 0);
  near(100 - hostile.hp, 56.25);
});

test('rifle refuses below 0.20', () => {
  const { game, player } = fresh('light', 'laserRifle');
  loft(player);
  player.energy = 0.1999;
  const events = play(game, player, aim({ firePressed: true }), 1);
  near(player.energy, 0.1999);
  assert.equal(events.filter((event) => event.type === 'ray_fired').length, 0);
  assert.equal(events.filter((event) => event.type === 'shot_rejected' && event.reason === 'insufficient_energy').length, 1);
});

test('rifle stops at the first solid', () => {
  const { game, player } = fresh('light', 'laserRifle');
  loft(player);
  player.energy = 1;
  game.solids = [{
    id: 'wall',
    min: { x: player.position.x + 8, y: player.position.y - 2, z: player.position.z - 3 },
    max: { x: player.position.x + 8.2, y: player.position.y + 4, z: player.position.z + 3 },
  }];
  const hostile = poseActorOnAim(player, 20, { yaw: YAW, id: 'foe' });
  game.actors = [hostile];
  const events = play(game, player, aim({ firePressed: true }), 1);
  const ray = events.find((event) => event.type === 'ray_fired');
  assert.equal(ray.hitKind, 'solid');
  assert.equal(hostile.hp, 100);
  near(player.energy, 0.4);
});

test('rifle range is 500 m', () => {
  function shot(distance) {
    const { game, player } = fresh('light', 'laserRifle');
    loft(player);
    player.energy = 1;
    const hostile = poseActorOnAim(player, distance, { yaw: YAW, id: 'foe' });
    game.actors = [hostile];
    const events = play(game, player, aim({ firePressed: true }), 1);
    return { hostile, events, energy: player.energy };
  }
  const nearTarget = shot(499);
  assert.equal(nearTarget.hostile.hp, 25);
  assert.equal(nearTarget.events.find((event) => event.type === 'ray_fired').hitKind, 'actor');
  const far = shot(501);
  assert.equal(far.hostile.hp, 100);
  assert.equal(far.events.find((event) => event.type === 'ray_fired').hitKind, 'none');
  near(far.energy, 0.4);
});

test('rifle is semi-automatic', () => {
  const { game, player } = fresh('light', 'laserRifle');
  loft(player);
  player.energy = 1;
  const shots = [];
  for (let i = 0; i < 300; i++) {
    const events = simulate(game, player, aim({ fire: true, firePressed: i === 0 }), 1);
    if (events.some((event) => event.type === 'ray_fired')) shots.push(i);
  }
  assert.deepEqual(shots, [0]);
  const released = simulate(game, player, aim({ fire: false, firePressed: false }), 1);
  assert.equal(released.filter((event) => event.type === 'ray_fired').length, 0);
  const second = simulate(game, player, aim({ fire: true, firePressed: true }), 1);
  assert.equal(second.filter((event) => event.type === 'ray_fired').length, 1);
});

test('rifle press inside the interval does nothing and is not queued', () => {
  const { game, player } = fresh('light', 'laserRifle');
  loft(player);
  player.energy = 1;
  const shots = [];
  for (let i = 0; i <= 120; i++) {
    const pressed = i === 0 || i === 60;
    const events = simulate(game, player, aim({ fire: pressed, firePressed: pressed }), 1);
    if (events.some((event) => event.type === 'ray_fired')) shots.push(i);
  }
  assert.deepEqual(shots, [0]);
});

test('friendly blocks rifle and takes 0', () => {
  const { game, player } = fresh('light', 'laserRifle');
  loft(player);
  const friend = poseActorOnAim(player, 10, { yaw: YAW, id: 'friend', teamId: 'home' });
  const foe = poseActorOnAim(player, 20, { yaw: YAW, id: 'foe', teamId: 'enemy' });
  game.actors = [friend, foe];
  const events = play(game, player, aim({ firePressed: true }), 1);
  assert.equal(friend.hp, 100);
  assert.equal(foe.hp, 100);
  const ray = events.find((event) => event.type === 'ray_fired');
  assert.equal(ray.hitKind, 'actor');
  assert.equal(ray.hitId, 'friend');
  assert.equal(ray.rawDamage, 0);
});

test('shield absorbs rifle damage', () => {
  const { game, player } = fresh('light', 'laserRifle');
  loft(player);
  player.energy = 1;
  const hostile = poseActorOnAim(player, 15, { yaw: YAW, id: 'foe', suit: 'medium', energy: 1 });
  hostile.pack = 'shield';
  hostile.shieldActive = true;
  const hp = hostile.hp;
  game.actors = [hostile];
  play(game, player, aim({ firePressed: true }), 1);
  assert.equal(hostile.hp, hp);
  near(hostile.energy, 0.25);
});

test('firePressed survives a zero-tick frame and is consumed once', () => {
  const latch = { pending: false };
  armEdge(latch);
  assert.equal(latch.pending, true);
  assert.equal(consumeEdge(latch), true);
  assert.equal(consumeEdge(latch), false);
});
