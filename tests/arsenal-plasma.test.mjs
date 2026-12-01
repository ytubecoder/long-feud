import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlayer } from '../public/physics.js';
import { createGame, stepSimulation } from '../public/game.js';
import { rechargeRate } from '../public/resources.js';
import { defaultPresetRecord, editorHeldItems, validateLoadout } from '../public/loadouts.js';
import { restartExercise } from '../public/stations.js';
import { LIMITS, SUITS, WEAPONS } from '../public/weapons.js';
import { heightAt } from '../public/terrain.js';
import { servicePositions } from '../public/world-layout.js';
import { aimFromAngles } from '../public/combat.js';
import { DT, eyeHeightOf, fresh, loft, makeActor, simulate } from './fixtures/arsenal.mjs';

const PLASMA = WEAPONS.plasma;
const WAIT_TICKS = 42;

function held(extra = {}) {
  return { fire: true, jet: false, yaw: 0, pitch: Math.PI / 2, forward: 0, right: 0, ski: false, ...extra };
}

function still(extra = {}) {
  return { fire: false, jet: false, ski: false, forward: 0, right: 0, yaw: 0, pitch: 0, ...extra };
}

function muzzlePoint(player, yaw = 0, pitch = 0) {
  const aim = aimFromAngles(yaw, pitch);
  const right = { x: Math.cos(yaw), y: 0, z: -Math.sin(yaw) };
  const eye = player.position.y + eyeHeightOf(player);
  return {
    x: player.position.x + aim.x * 0.45 + right.x * 0.16,
    y: eye + aim.y * 0.45 - 0.15,
    z: player.position.z + aim.z * 0.45 + right.z * 0.16,
  };
}

function stand(player, base = 'home') {
  const spot = servicePositions(base)[4];
  player.position = { x: spot.x, y: heightAt(spot.x, spot.z) + 0.035, z: spot.z };
  player.velocity = { x: 0, y: 0, z: 0 };
  player.grounded = true;
}

function stepBay(game, player, input = {}, times = 1) {
  const events = [];
  for (let i = 0; i < times; i++) {
    stepSimulation(game, player, still(input), DT);
    events.push(...game.events);
  }
  return events;
}

test('plasma spawns full 30/40/50 per suit', () => {
  assert.equal(PLASMA.released, false);
  assert.equal(PLASMA.kind, 'ammoProjectile');
  assert.equal(PLASMA.shotInterval, 0.6);
  assert.equal(PLASMA.launchSpeed, 55);
  assert.equal(PLASMA.inheritance, 0.3);
  assert.equal(PLASMA.ownerGrace, 0.25);
  assert.equal(PLASMA.lifetime, 3);
  assert.equal(PLASMA.ammoPerShot, 1);
  assert.equal(PLASMA.energyPerShot, 0);
  assert.equal(PLASMA.maxDamage, 55);
  assert.equal(PLASMA.blastRadius, 4);
  assert.equal(PLASMA.maxImpulse, 0);
  assert.equal(editorHeldItems('medium').includes('plasma'), false);
  for (const [suit, count] of [['light', 30], ['medium', 40], ['heavy', 50]]) {
    const game = createGame();
    const player = createPlayer(suit);
    const preset = defaultPresetRecord(suit);
    preset.items[0] = 'plasma';
    const legal = validateLoadout(suit, { items: preset.items, pack: preset.packId });
    assert.equal(legal.ok, true, legal.reason);
    restartExercise(player, game, preset);
    assert.equal(player.ammo.plasma, count, suit);
  }
});

test('plasma shot spends one round and no energy', () => {
  const { game, player } = fresh('light', 'plasma');
  loft(player);
  player.energy = 0.5;
  player.ammo = { ...player.ammo, plasma: 30 };
  const events = simulate(game, player, held(), 1);
  const recharge = rechargeRate(SUITS.light, player.pack) * DT;
  assert.equal(player.ammo.plasma, 29);
  assert.ok(Math.abs(player.energy - (0.5 + recharge)) <= 1e-9, `energy ${player.energy}`);
  const fired = events.find((event) => event.type === 'weapon_fired');
  assert.ok(fired);
  assert.equal(fired.itemId, 'plasma');
  assert.equal(fired.energySpent, 0);
  assert.equal(fired.ammoLeft, 29);
  assert.equal(fired.shooterId, 'player');
  assert.equal(game.projectiles.filter((projectile) => projectile.itemId === 'plasma').length, 1);
});

test('empty plasma rejects with no_ammo and spawns nothing', () => {
  const { game, player } = fresh('light', 'plasma');
  loft(player);
  player.energy = 0.5;
  player.ammo = { ...player.ammo, plasma: 0 };
  const events = simulate(game, player, held(), 1);
  const recharge = rechargeRate(SUITS.light, player.pack) * DT;
  assert.equal(player.ammo.plasma, 0);
  assert.equal(game.projectiles.length, 0);
  assert.ok(Math.abs(player.energy - (0.5 + recharge)) <= 1e-9, `energy ${player.energy}`);
  assert.equal(events.filter((event) => event.type === 'weapon_fired').length, 0);
  assert.equal(events.filter((event) => event.type === 'shot_rejected' && event.reason === 'no_ammo').length, 1);
});

test('plasma direct hit deals 55 to a hostile, no velocity change', () => {
  const { game, player } = fresh('light', 'plasma');
  loft(player);
  player.ammo = { ...player.ammo, plasma: 30 };
  const eye = eyeHeightOf(player);
  const velocity = { x: 4, y: -2, z: 1 };
  const hostile = makeActor('foe', {
    teamId: 'enemy',
    hp: 100,
    position: {
      x: player.position.x + 0.16,
      y: player.position.y + eye - 0.15 - 0.9,
      z: player.position.z - 2,
    },
  });
  hostile.velocity = { ...velocity };
  const control = makeActor('control', {
    teamId: 'enemy',
    hp: 100,
    position: { x: player.position.x + 30, y: player.position.y, z: player.position.z },
  });
  control.velocity = { ...velocity };
  game.actors = [hostile, control];
  const events = simulate(game, player, held({ yaw: 0, pitch: 0 }), 6);
  assert.equal(hostile.hp, 45);
  assert.deepEqual(hostile.velocity, control.velocity);
  assert.equal(game.projectiles.length, 0);
  const hit = events.find((event) => event.type === 'damage_applied' && event.targetId === 'foe');
  assert.ok(hit);
  assert.equal(hit.hpDamage, 55);
  assert.equal(hit.itemId, 'plasma');
  assert.equal(events.filter((event) => event.type === 'impulse_applied' && event.targetId === 'foe').length, 0);
  assert.ok(events.some((event) => event.type === 'projectile_detonated' && event.itemId === 'plasma'));
});

test('plasma falloff at 2 m deals 27.5', () => {
  const { game, player } = fresh('light', 'plasma');
  loft(player);
  player.ammo = { ...player.ammo, plasma: 30 };
  const muzzle = muzzlePoint(player, 0, 0);
  const faceZ = muzzle.z - 0.2;
  game.solids.push({
    id: 'falloff-wall',
    min: { x: muzzle.x - 4, y: muzzle.y - 4, z: faceZ - 0.4 },
    max: { x: muzzle.x + 4, y: muzzle.y + 4, z: faceZ },
  });
  const origin = { x: muzzle.x, y: muzzle.y, z: faceZ + 0.02 };
  const foe = makeActor('foe', {
    teamId: 'enemy',
    hp: 100,
    position: {
      x: origin.x + 2.35,
      y: origin.y - SUITS.light.capsuleHeight / 2,
      z: origin.z,
    },
  });
  game.actors = [foe];
  const events = simulate(game, player, held({ yaw: 0, pitch: 0 }), 2);
  const hit = events.find((event) => event.type === 'damage_applied' && event.targetId === 'foe');
  assert.ok(hit, 'expected falloff damage');
  assert.ok(Math.abs(hit.distance - 2) <= 1e-6, `distance ${hit.distance}`);
  assert.ok(Math.abs(hit.hpDamage - 27.5) <= 1e-6, `hp ${hit.hpDamage}`);
  assert.equal(hit.coverage, 1);
  assert.ok(Math.abs(foe.hp - 72.5) <= 1e-6, `hp ${foe.hp}`);
});

test('plasma blast behind a wall deals 0', () => {
  const { game, player } = fresh('light', 'plasma');
  loft(player);
  player.ammo = { ...player.ammo, plasma: 30 };
  const muzzle = muzzlePoint(player, 0, 0);
  const faceZ = muzzle.z - 0.2;
  game.solids.push({
    id: 'cover-wall',
    min: { x: muzzle.x - 4, y: muzzle.y - 4, z: faceZ - 0.4 },
    max: { x: muzzle.x + 4, y: muzzle.y + 4, z: faceZ },
  });
  const originZ = faceZ + 0.02;
  const behind = makeActor('behind', {
    teamId: 'enemy',
    hp: 100,
    position: {
      x: muzzle.x,
      y: muzzle.y - SUITS.light.capsuleHeight / 2,
      z: originZ - 1.2,
    },
  });
  game.actors = [behind];
  const events = simulate(game, player, held({ yaw: 0, pitch: 0 }), 2);
  assert.equal(behind.hp, 100);
  assert.equal(events.filter((event) => event.type === 'damage_applied' && event.targetId === 'behind').length, 0);
  assert.ok(events.some((event) => event.type === 'projectile_detonated' && event.itemId === 'plasma'));
});

test('plasma at the shooter\'s feet costs HP but adds no impulse', () => {
  function run(fire) {
    const { game, player } = fresh('medium', 'plasma');
    loft(player);
    player.hp = 100;
    player.pack = 'shield';
    player.shieldActive = true;
    player.energy = 1;
    player.ammo = { ...player.ammo, plasma: 40 };
    const centreY = player.position.y + SUITS.medium.capsuleHeight / 2;
    game.solids.push({ id: 'self-deck', y: centreY });
    const events = simulate(game, player, held({ pitch: fire ? -Math.PI / 2 : Math.PI / 2, fire }), 1);
    return { player, events };
  }
  const fired = run(true);
  const idle = run(false);
  assert.equal(fired.player.hp, 45);
  assert.equal(idle.player.hp, 100);
  assert.deepEqual(fired.player.velocity, idle.player.velocity);
  assert.ok(Math.abs(fired.player.energy - idle.player.energy) <= 1e-9, `energy ${fired.player.energy} vs ${idle.player.energy}`);
  assert.equal(fired.player.shieldActive, true);
  assert.equal(fired.events.filter((event) => event.type === 'impulse_applied').length, 0);
  const self = fired.events.find((event) => event.type === 'damage_applied' && event.targetId === 'player' && event.self === true);
  assert.ok(self);
  assert.equal(self.hpDamage, 55);
  assert.equal(self.itemId, 'plasma');
});

test('plasma bolt expires after 360 ticks with no blast', () => {
  const { game, player } = fresh('light', 'plasma');
  loft(player);
  player.ammo = { ...player.ammo, plasma: 30 };
  const events = [];
  for (let i = 0; i < 360; i++) {
    events.push(...simulate(game, player, held({ fire: i === 0 }), 1));
  }
  const expired = events.filter((event) => event.type === 'projectile_expired');
  assert.equal(expired.length, 1);
  assert.equal(expired[0].tick, 360);
  assert.equal(events.filter((event) => event.type === 'damage_applied').length, 0);
  assert.equal(events.filter((event) => event.type === 'projectile_detonated').length, 0);
  assert.equal(game.projectiles.length, 0);
});

test('plasma interval is 72 ticks', () => {
  function energyAfter(fire) {
    const { game, player } = fresh('light', 'plasma');
    loft(player);
    player.energy = 0.5;
    player.ammo = { ...player.ammo, plasma: 30 };
    const events = simulate(game, player, held({ fire }), 144);
    return { energy: player.energy, ammo: player.ammo.plasma, events };
  }
  const firing = energyAfter(true);
  const idle = energyAfter(false);
  const shots = firing.events.filter((event) => event.type === 'weapon_fired').map((event) => event.loop);
  assert.deepEqual(shots, [0, 72]);
  assert.equal(firing.ammo, 28);
  assert.ok(Math.abs(firing.energy - idle.energy) <= 1e-9, `firing ${firing.energy} idle ${idle.energy}`);
});

test('station refills empty plasma in 1 s of supply', () => {
  const game = createGame();
  const player = createPlayer('medium');
  player.slots = ['plasma', 'chaingun', 'grenade', 'repair', 'medical'];
  player.selected = 'plasma';
  player.selectedIndex = 0;
  player.ammo = { ...player.ammo, plasma: 0 };
  stand(player);
  stepBay(game, player, {}, WAIT_TICKS);
  assert.equal(player.ammo.plasma, 0);
  stepBay(game, player, {}, 119);
  assert.equal(player.ammo.plasma, 39);
  stepBay(game, player, {}, 1);
  assert.equal(player.ammo.plasma, 40);
  stepBay(game, player, {}, 30);
  assert.equal(player.ammo.plasma, 40);
});

test('refit adding plasma starts empty', () => {
  const game = createGame();
  const player = createPlayer('medium');
  stand(player);
  const preset = defaultPresetRecord('medium');
  preset.items = ['disc', 'chaingun', 'plasma', 'repair', 'medical'];
  assert.equal(player.ammo.disc, 15);
  assert.equal(player.ammo.bullet, 150);
  stepBay(game, player, { pendingPreset: preset, refitPressed: true }, 1);
  stepBay(game, player, {}, 40);
  const committed = stepBay(game, player, {}, 1);
  assert.ok(committed.some((event) => event.type === 'refit_committed'));
  assert.equal(player.ammo.plasma, 0);
  assert.equal(player.ammo.disc, 15);
  assert.equal(player.ammo.bullet, 150);
  assert.equal(player.ammo.grenade, undefined);
  assert.equal(player.slots[2], 'plasma');
});

test('plasma cap rejects without spending', () => {
  const { game, player } = fresh('light', 'plasma');
  loft(player);
  player.ammo = { ...player.ammo, plasma: 10 };
  for (let i = 0; i < LIMITS.maxProjectilesPerActor; i++) {
    game.projectiles.push({
      id: i + 1, weaponId: 'plasma', itemId: 'plasma', ownerId: 'player', age: 0,
      position: { x: 5000, y: 0, z: 5000 }, velocity: { x: 0, y: 0, z: 0 },
    });
  }
  const events = simulate(game, player, held(), 1);
  assert.equal(player.ammo.plasma, 10);
  assert.equal(events.filter((event) => event.type === 'weapon_fired').length, 0);
  assert.equal(events.filter((event) => event.type === 'shot_rejected' && event.reason === 'projectile_cap').length, 1);
});

test('plasma friendly block deals 0 and the blast still reaches the shooter', () => {
  const { game, player } = fresh('light', 'plasma');
  loft(player);
  player.ammo = { ...player.ammo, plasma: 30 };
  const eye = eyeHeightOf(player);
  const friend = makeActor('friend', {
    teamId: 'home',
    hp: 100,
    position: {
      x: player.position.x + 0.16,
      y: player.position.y + eye - 0.15 - 0.9,
      z: player.position.z - 2,
    },
  });
  game.actors = [friend];
  const events = simulate(game, player, held({ yaw: 0, pitch: 0 }), 6);
  assert.equal(friend.hp, 100);
  assert.ok(player.hp < 100);
  assert.equal(game.projectiles.length, 0);
  assert.equal(events.filter((event) => event.type === 'damage_applied' && event.targetId === 'friend').length, 0);
  assert.ok(events.some((event) => event.type === 'projectile_detonated' && event.itemId === 'plasma'));
});

test('plasma muzzle obstruction detonates at the near face', () => {
  const { game, player } = fresh('light', 'plasma');
  loft(player);
  player.ammo = { ...player.ammo, plasma: 30 };
  const eyeZ = player.position.z;
  const faceZ = eyeZ - 0.2;
  game.solids.push({
    id: 'muzzle-block',
    min: { x: player.position.x - 1, y: player.position.y, z: faceZ - 0.15 },
    max: { x: player.position.x + 1, y: player.position.y + 3, z: faceZ },
  });
  const events = simulate(game, player, held({ yaw: 0, pitch: 0 }), 1);
  const fired = events.find((event) => event.type === 'weapon_fired');
  assert.ok(fired);
  assert.equal(fired.projectileId, null);
  assert.equal(fired.ammoLeft, 29);
  assert.equal(player.ammo.plasma, 29);
  assert.equal(game.projectiles.length, 0);
  const boom = events.find((event) => event.type === 'projectile_detonated' && event.itemId === 'plasma');
  assert.ok(boom);
  assert.ok(Math.abs(boom.position.z - (faceZ + 0.02)) <= 1e-6, `z ${boom.position.z}`);
});

test('plasma inherits 0.3 of shooter velocity', () => {
  const { game, player } = fresh('light', 'plasma');
  loft(player);
  player.ammo = { ...player.ammo, plasma: 30 };
  player.velocity = { x: 10, y: 0, z: 0 };
  simulate(game, player, held({ pitch: 0, yaw: 0 }), 1);
  const bolt = game.projectiles.find((projectile) => projectile.itemId === 'plasma');
  assert.ok(bolt);
  assert.ok(Math.abs(bolt.velocity.x - 3) <= 1e-9, `vx ${bolt.velocity.x}`);
  assert.ok(Math.abs(bolt.velocity.y - 0) <= 1e-9, `vy ${bolt.velocity.y}`);
  assert.ok(Math.abs(bolt.velocity.z - (-55)) <= 1e-9, `vz ${bolt.velocity.z}`);
});

test('plasma and disc blasts each damage a hostile actor exactly once', () => {
  for (const itemId of ['plasma', 'disc']) {
    const { game, player } = fresh('light', itemId);
    loft(player);
    player.ammo = { ...player.ammo, [itemId]: 10 };
    const muzzle = muzzlePoint(player, 0, 0);
    const faceZ = muzzle.z - 1;
    game.solids.push({
      id: 'once-wall',
      min: { x: muzzle.x - 4, y: muzzle.y - 4, z: faceZ - 0.4 },
      max: { x: muzzle.x + 4, y: muzzle.y + 4, z: faceZ },
    });
    const foe = makeActor('foe', {
      teamId: 'enemy',
      hp: 200,
      position: { x: muzzle.x + 1.5, y: muzzle.y - SUITS.light.capsuleHeight / 2, z: faceZ + 0.5 },
    });
    game.actors = [foe];
    const events = simulate(game, player, held({ yaw: 0, pitch: 0, firePressed: true }), 1);
    events.push(...simulate(game, player, held({ yaw: 0, pitch: 0, fire: false }), 30));
    const hits = events.filter((event) => event.type === 'damage_applied' && event.targetId === 'foe');
    assert.equal(hits.length, 1, `${itemId} hits ${hits.length}`);
    assert.equal(hits[0].itemId, itemId);
    assert.ok(hits[0].hpDamage > 0, `${itemId} hp damage ${hits[0].hpDamage}`);
    assert.ok(Math.abs(foe.hp - (200 - hits[0].hpDamage)) <= 1e-9, `${itemId} hp ${foe.hp}`);
  }
});
