import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlayer, FIXED_DT } from '../public/physics.js';
import { createGame, clearAttempt, stepSimulation } from '../public/game.js';
import { HOME, ENEMY, heightAt } from '../public/terrain.js';
import { SUITS } from '../public/weapons.js';
import {
  DEFAULT_PICKUP_LAYOUT, PICKUP_TYPES, createPickups, stepPickups,
} from '../public/pickups.js';

const DT = FIXED_DT;
const still = {
  fire: false, ski: false, jet: false, jumpPressed: false, forward: 0, right: 0,
  yaw: -Math.PI / 2, pitch: 0,
};

function step(game, player, input = {}, count = 1) {
  for (let i = 0; i < count; i++) stepSimulation(game, player, { ...still, ...input }, DT);
}

function centreY(player) {
  const suit = SUITS[player.armourId] || SUITS.light;
  return player.position.y + suit.capsuleHeight / 2;
}

/** Put one pickup on the actor's capsule centre so contact is exact. */
function placePickup(game, player, type, id = 'test-pickup') {
  game.pickups = createPickups([{
    id,
    type,
    position: { x: player.position.x, y: centreY(player), z: player.position.z },
  }]);
  return game.pickups[0];
}

test('pickups: patch heals 25 over one second', () => {
  const game = createGame();
  const player = createPlayer('light');
  player.hp = 50;
  const pickup = placePickup(game, player, 'med_patch');
  step(game, player);
  assert.equal(player.hp, 50);
  assert.equal(pickup.available, false);
  assert.deepEqual(player.patchHeal, { remaining: 25, rate: 25 });
  const collected = game.events.find((event) => event.type === 'pickup_collected');
  assert.equal(collected.pickupId, 'test-pickup');
  assert.equal(collected.pickupType, 'med_patch');
  assert.equal(collected.actorId, 'player');
  assert.deepEqual(collected.amounts, { heal: 25 });
  for (let healed = 1; healed < 120; healed++) {
    step(game, player);
    assert.ok(player.hp < 75, `heal tick ${healed} reached ${player.hp}`);
    assert.ok(player.patchHeal);
  }
  step(game, player);
  assert.ok(Math.abs(player.hp - 75) <= 1e-9, `hp ${player.hp}`);
  assert.equal(player.patchHeal, null);

  player.hp = 60;
  player.patchHeal = { remaining: 25, rate: 25 };
  const beforeFire = player.hp;
  step(game, player, { fire: true, pitch: 1.1 });
  assert.ok(player.patchHeal, 'firing does not cancel a patch');
  assert.ok(player.hp > beforeFire);
  assert.equal(game.events.some((event) => event.type === 'patch_heal_interrupted'), false);
});

test('pickups: full health does not collect', () => {
  const game = createGame();
  const player = createPlayer('light');
  assert.equal(player.hp, player.maxHp);
  const pickup = placePickup(game, player, 'med_patch');
  step(game, player);
  assert.equal(pickup.available, true);
  assert.equal(pickup.respawnAtTick, null);
  assert.equal(player.patchHeal ?? null, null);
  assert.equal(game.events.some((event) => event.type === 'pickup_collected'), false);
});

test('pickups: damage cancels patch heal', () => {
  const game = createGame();
  const player = createPlayer('light');
  player.hp = 50;
  placePickup(game, player, 'med_patch');
  step(game, player);
  assert.equal(player.hp, 50);
  assert.ok(player.patchHeal);
  while (game.tick < 59) step(game, player);
  assert.equal(game.tick, 59);
  assert.ok(player.hp > 50);
  assert.ok(player.patchHeal.remaining > 0);
  const remaining = player.patchHeal.remaining;
  // A contact disc is about 75 HP. Lift HP so the self hit cancels the patch
  // without killing the light suit.
  player.hp = 95;
  game.projectiles.push({
    id: 11, age: 1, weaponId: 'disc',
    position: { x: player.position.x + 0.2, y: player.position.y + 0.9, z: player.position.z },
    aim: { x: -1, y: 0, z: 0 }, shooterVelocity: { x: 0, y: 0, z: 0 },
  });
  step(game, player);
  assert.equal(game.tick, 60);
  const interrupts = game.events.filter((event) => event.type === 'patch_heal_interrupted');
  assert.equal(interrupts.length, 1);
  assert.equal(interrupts[0].actorId, 'player');
  assert.equal(interrupts[0].remaining, remaining);
  assert.equal(player.patchHeal, null);
  assert.equal(player.alive, true);
  assert.equal(game.events.some((event) => event.type === 'healing_applied' && event.source === 'med_patch'), false);
  const settled = player.hp;
  assert.ok(settled < 95);
  step(game, player, {}, 30);
  assert.equal(player.hp, settled);
  assert.equal(player.patchHeal, null);
});

test('pickups: patch and medkit stack but never overheal', () => {
  const game = createGame();
  const player = createPlayer('light');
  player.hp = player.maxHp - 10;
  player.medkits = 0;
  player.medkit = { delivered: 0, elapsed: 0 };
  player.patchHeal = { remaining: 25, rate: 25 };
  let ticks = 0;
  while ((player.medkit || player.patchHeal) && ticks < 400) {
    step(game, player);
    assert.ok(player.hp <= player.maxHp);
    ticks += 1;
  }
  assert.ok(ticks < 400);
  assert.equal(player.hp, player.maxHp);
  assert.equal(player.medkit, null);
  assert.equal(player.patchHeal, null);
});

test('pickups: crate grants half capacity', () => {
  const plain = createGame();
  const light = createPlayer('light');
  light.ammo.disc = 3;
  const crate = placePickup(plain, light, 'supply_crate', 'test-crate');
  const hp = light.hp;
  const energy = light.energy;
  step(plain, light);
  assert.equal(light.ammo.disc, 10);
  assert.equal(light.ammo.bullet, 100);
  assert.equal(light.ammo.grenade, 10);
  assert.equal(light.hp, hp);
  assert.equal(light.energy, energy);
  assert.equal(light.medkits, 1);
  assert.equal(light.medkit, null);
  assert.equal(light.pack, 'energy');
  assert.equal(crate.available, false);
  assert.equal(crate.respawnAtTick, plain.tick + PICKUP_TYPES.supply_crate.respawnTicks);
  const collected = plain.events.find((event) => event.type === 'pickup_collected');
  assert.equal(collected.pickupType, 'supply_crate');
  assert.deepEqual(collected.amounts, { disc: 7, bullet: 0, grenade: 0 });

  const packed = createGame();
  const ammo = createPlayer('light');
  ammo.pack = 'ammo';
  ammo.ammo.disc = 3;
  placePickup(packed, ammo, 'supply_crate', 'ammo-crate');
  step(packed, ammo);
  assert.equal(ammo.ammo.disc, 15);
  assert.equal(ammo.ammo.bullet, 200);
  assert.equal(ammo.ammo.grenade, 15);
  assert.equal(ammo.medkits, 1);
});

test('pickups: crate ignored when full', () => {
  const game = createGame();
  const player = createPlayer('light');
  assert.equal(player.ammo.disc, 15);
  assert.equal(player.ammo.bullet, 100);
  assert.equal(player.ammo.grenade, 10);
  const crate = placePickup(game, player, 'supply_crate');
  const ammo = { ...player.ammo };
  step(game, player);
  assert.equal(crate.available, true);
  assert.equal(crate.respawnAtTick, null);
  assert.deepEqual(player.ammo, ammo);
  assert.equal(game.events.some((event) => event.type === 'pickup_collected'), false);
});

test('pickups: respawn timing', () => {
  const game = createGame();
  const player = createPlayer('light');
  player.hp = 50;
  const pickup = placePickup(game, player, 'med_patch');
  step(game, player);
  assert.equal(pickup.available, false);
  const collectedAt = game.tick;
  for (let waited = 1; waited < 2400; waited++) {
    step(game, player);
    assert.equal(pickup.available, false, `available after ${waited} ticks`);
  }
  assert.equal(game.tick, collectedAt + 2399);
  assert.equal(game.events.some((event) => event.type === 'pickup_respawned'), false);
  step(game, player);
  assert.equal(game.tick, collectedAt + 2400);
  assert.equal(pickup.available, true);
  assert.equal(pickup.respawnAtTick, null);
  const respawned = game.events.filter((event) => event.type === 'pickup_respawned');
  assert.equal(respawned.length, 1);
  assert.equal(respawned[0].pickupId, pickup.id);

  pickup.available = false;
  pickup.respawnAtTick = game.tick;
  game.phase = 'complete';
  const frozenTick = game.tick;
  step(game, player);
  assert.equal(game.tick, frozenTick);
  assert.equal(pickup.available, false);
  assert.equal(game.events.length, 0);
});

test('pickups: swept contact', () => {
  const feetY = createPlayer('light').position.y;
  const centre = feetY + SUITS.light.capsuleHeight / 2;

  function sweep(offsetZ, fromX, toX) {
    const game = createGame();
    const player = createPlayer('light');
    player.hp = 40;
    player.id = 'skier';
    player.velocity = { x: 60, y: 0, z: 0 };
    player.position = { x: toX, y: feetY, z: offsetZ };
    game.pickups = createPickups([{
      id: 'sweep-patch',
      type: 'med_patch',
      position: { x: 0, y: centre, z: 0 },
    }]);
    stepPickups(game, [player], { skier: { x: fromX, y: feetY, z: offsetZ } }, 1);
    return game.pickups[0].available;
  }

  // 60 m/s is 0.5 m in one tick. The closest point sits between the samples.
  assert.equal(sweep(1.5, -0.25, 0.25), false);
  assert.equal(sweep(1.7, -0.25, 0.25), true);
  // Endpoints are 5 m off the pickup, outside the 1.6 m radius. Only the segment hits.
  assert.equal(sweep(1.5, -5, 5), false);
  assert.equal(sweep(1.7, -5, 5), true);

  const near = createGame();
  const skier = createPlayer('light');
  skier.hp = 40;
  skier.velocity = { x: 60, y: 0, z: 0 };
  skier.position = { x: HOME.x, y: feetY, z: 1.5 };
  near.pickups = createPickups([{
    id: 'pass-patch',
    type: 'med_patch',
    position: { x: HOME.x + 0.25, y: centreY(skier), z: 0 },
  }]);
  step(near, skier, { ski: true });
  assert.equal(near.pickups[0].available, false);
  assert.ok(skier.patchHeal);

  const wide = createGame();
  const miss = createPlayer('light');
  miss.hp = 40;
  miss.velocity = { x: 60, y: 0, z: 0 };
  miss.position = { x: HOME.x, y: feetY, z: 1.7 };
  wide.pickups = createPickups([{
    id: 'miss-patch',
    type: 'med_patch',
    position: { x: HOME.x + 0.25, y: centreY(miss), z: 0 },
  }]);
  step(wide, miss, { ski: true });
  assert.equal(wide.pickups[0].available, true);
  assert.equal(miss.patchHeal ?? null, null);

  const tied = createGame();
  const low = createPlayer('light');
  const high = createPlayer('light');
  low.id = 'a';
  high.id = 'b';
  low.hp = 40;
  high.hp = 40;
  low.position = { ...low.position };
  high.position = { x: low.position.x, y: low.position.y, z: low.position.z };
  tied.pickups = createPickups([{
    id: 'contended',
    type: 'med_patch',
    position: { x: low.position.x, y: centreY(low), z: low.position.z },
  }]);
  stepPickups(tied, [high, low], {
    a: { ...low.position },
    b: { ...high.position },
  }, 4);
  assert.equal(low.patchHeal.remaining, 25);
  assert.equal(high.patchHeal ?? null, null);
  assert.equal(tied.events.filter((event) => event.type === 'pickup_collected').length, 1);
  assert.equal(tied.events[0].actorId, 'a');
});

test('pickups: restart resets', () => {
  const game = createGame();
  const player = createPlayer('light');
  player.hp = 40;
  placePickup(game, player, 'med_patch');
  step(game, player);
  assert.ok(player.patchHeal);
  assert.equal(game.pickups[0].available, false);
  const identity = player;
  clearAttempt(player, game, 'light');
  assert.equal(player, identity);
  assert.equal(player.patchHeal ?? null, null);
  assert.equal(player.hp, 100);
  assert.equal(game.pickups.length, DEFAULT_PICKUP_LAYOUT.length);
  assert.ok(game.pickups.every((pickup) => pickup.available && pickup.respawnAtTick == null));
});

test('pickups: layout clear of solids and staging', () => {
  assert.equal(DEFAULT_PICKUP_LAYOUT.length, 4);
  assert.deepEqual(
    DEFAULT_PICKUP_LAYOUT.map((pickup) => pickup.type),
    ['med_patch', 'supply_crate', 'med_patch', 'supply_crate'],
  );
  const homeGround = heightAt(HOME.x, HOME.z);
  const game = createGame();
  const solids = game.solids || [];
  assert.equal(solids.length, 0);
  for (const pickup of DEFAULT_PICKUP_LAYOUT) {
    const point = pickup.position;
    const staging = Math.hypot(point.x - HOME.x, point.z - HOME.z, point.y - homeGround);
    assert.ok(staging > 12, `${pickup.id} staging ${staging}`);
    assert.ok(Math.abs(point.y - (heightAt(point.x, point.z) + 0.6)) <= 0.3);
    for (const base of [HOME, ENEMY]) {
      const footprint = point.x >= base.x - 6 && point.x <= base.x + 6 && point.z >= -22 && point.z <= -14;
      const corridor = point.x >= base.x - 2 && point.x <= base.x + 2 && point.z >= -13 && point.z <= -5;
      assert.equal(footprint, false, `${pickup.id} footprint`);
      assert.equal(corridor, false, `${pickup.id} corridor`);
      const pad = Math.hypot(point.x - base.x, point.z - base.z, point.y - heightAt(base.x, base.z));
      assert.ok(pad > 12, `${pickup.id} pad ${pad}`);
    }
    for (const solid of solids) {
      if (solid.minX == null) continue;
      const inside = point.x >= solid.minX && point.x <= solid.maxX
        && point.y >= solid.minY && point.y <= solid.maxY
        && point.z >= solid.minZ && point.z <= solid.maxZ;
      assert.equal(inside, false, pickup.id);
    }
  }
  assert.deepEqual(game.pickups.map((pickup) => pickup.id), DEFAULT_PICKUP_LAYOUT.map((pickup) => pickup.id));
});
