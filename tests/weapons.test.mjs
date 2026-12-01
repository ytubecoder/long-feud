import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlayer, FIXED_DT } from '../public/physics.js';
import { createGame, stepGame, stepSimulation } from '../public/game.js';
import {
  aimFromAngles, ballisticChord, capsuleOf, detonateShell, explodeDisc, applyHostileDamage,
} from '../public/combat.js';
import { chaingunDirection, SHIELD, SUITS, WEAPONS } from '../public/weapons.js';
import { ammoPools } from '../public/loadouts.js';
import { HOME, heightAt } from '../public/terrain.js';

const DT = FIXED_DT;
const still = {
  fire: false, ski: true, jet: false, jumpPressed: false, forward: 0, right: 0,
  yaw: -Math.PI / 2, pitch: 0,
};

function step(game, player, input = {}, count = 1) {
  for (let i = 0; i < count; i++) stepSimulation(game, player, { ...still, ...input }, DT);
}

function near(actual, expected, epsilon = 1e-8) {
  assert.ok(Math.abs(actual - expected) <= epsilon, `${actual} vs ${expected}`);
}

function nearVec(actual, expected, epsilon = 1e-8) {
  near(actual.x, expected.x, epsilon);
  near(actual.y, expected.y, epsilon);
  near(actual.z, expected.z, epsilon);
}

function unit(v) {
  const len = Math.hypot(v.x, v.y, v.z);
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

function cross(a, b) {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

/** Section 6 spread, written out here so the test is not a mirror of the helper. */
function spreadFormula(aim, shotIndex) {
  const samples = 16;
  const i = ((shotIndex % samples) + samples) % samples;
  const forward = unit(aim);
  let right = cross(forward, { x: 0, y: 1, z: 0 });
  if (Math.hypot(right.x, right.y, right.z) < 1e-8) right = cross(forward, { x: 1, y: 0, z: 0 });
  right = unit(right);
  const up = unit(cross(right, forward));
  const radius = Math.sqrt((i + 0.5) / samples) * Math.tan(Math.PI / 180);
  const angle = i * 2.399963229728653;
  return unit({
    x: forward.x + right.x * Math.cos(angle) * radius + up.x * Math.sin(angle) * radius,
    y: forward.y + right.y * Math.cos(angle) * radius + up.y * Math.sin(angle) * radius,
    z: forward.z + right.z * Math.cos(angle) * radius + up.z * Math.sin(angle) * radius,
  });
}

function section6Bounce(velocity, normal, restitution, tangentRetention) {
  const vn = velocity.x * normal.x + velocity.y * normal.y + velocity.z * normal.z;
  const tangent = {
    x: velocity.x - vn * normal.x,
    y: velocity.y - vn * normal.y,
    z: velocity.z - vn * normal.z,
  };
  return {
    x: tangentRetention * tangent.x - restitution * vn * normal.x,
    y: tangentRetention * tangent.y - restitution * vn * normal.y,
    z: tangentRetention * tangent.z - restitution * vn * normal.z,
  };
}

function loft(player, y = 4000) {
  player.position = { x: 0, y, z: 0 };
  player.velocity = { x: 0, y: 0, z: 0 };
  player.grounded = false;
}

function hold(player, itemId) {
  const index = player.slots.indexOf(itemId);
  assert.ok(index >= 0, itemId);
  player.selected = itemId;
  player.selectedIndex = index;
  player.equipDelay = 0;
  player.spin = 0;
}

test('slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo', () => {
  const game = createGame();
  const player = createPlayer('light');
  const controlGame = createGame();
  const control = createPlayer('light');
  const before = {
    armourId: player.armourId,
    hp: player.hp,
    energy: player.energy,
    ammo: { ...player.ammo },
    position: { ...player.position },
  };
  step(game, player, { slotPressed: 2 });
  step(controlGame, control);
  assert.equal(player.selected, 'chaingun');
  assert.equal(player.selectedIndex, 1);
  assert.equal(player.armourId, before.armourId);
  assert.equal(player.hp, before.hp);
  assert.equal(player.energy, before.energy);
  assert.deepEqual(player.ammo, before.ammo);
  assert.deepEqual(player.position, control.position);
  assert.deepEqual(player.position, before.position);
  assert.deepEqual(player.velocity, control.velocity);

  step(game, player, { slotPressed: 1 });
  step(game, player, { slotPressed: 3 });
  assert.equal(player.selected, 'grenade');
  assert.equal(player.armourId, 'light');
  assert.equal(player.hp, before.hp);
  assert.equal(player.energy, before.energy);
  assert.deepEqual(player.ammo, before.ammo);

  const placed = { ...player.position };
  step(game, player, { slotPressed: 5 });
  assert.equal(player.selected, 'grenade');
  assert.equal(player.armourId, 'light');
  assert.ok(game.events.some((event) => event.type === 'selection_rejected' && event.reason === 'empty_slot'));
  assert.equal(player.hp, before.hp);
  assert.equal(player.energy, before.energy);
  assert.deepEqual(player.ammo, before.ammo);
  const quiet = createGame();
  const quietPlayer = createPlayer('light');
  quietPlayer.position = { ...placed };
  quietPlayer.selected = 'grenade';
  quietPlayer.selectedIndex = 2;
  quietPlayer.equipDelay = player.equipDelay;
  step(quiet, quietPlayer);
  assert.deepEqual(player.position, quietPlayer.position);
});

test('switching cannot bypass cadence: cooldown and shot index persist across holster', () => {
  const game = createGame();
  const player = createPlayer('light');
  loft(player, 500);
  const fires = [];
  for (let i = 0; i < 160; i++) {
    const input = { fire: true, pitch: 1.2 };
    if (i === 5) input.slotPressed = 2;
    if (i === 6) input.slotPressed = 1;
    step(game, player, input);
    if (game.events.some((event) => event.type === 'fire' && event.itemId === 'disc')) fires.push(i);
  }
  assert.deepEqual(fires, [0, 150]);
  assert.equal(player.ammo.disc, 13);
  assert.equal(player.armourId, 'light');

  const chain = createGame();
  const gunner = createPlayer('light');
  loft(gunner, 500);
  hold(gunner, 'chaingun');
  const shots = [];
  for (let i = 0; i < 140; i++) {
    const input = { fire: true, pitch: 1.2 };
    if (i === 60) input.slotPressed = 1;
    if (i === 61) input.slotPressed = 2;
    step(chain, gunner, input);
    const fired = chain.events.find((event) => event.type === 'fire' && event.itemId === 'chaingun');
    if (fired) shots.push({ i, shotIndex: fired.shotIndex, aim: fired.aim });
  }
  assert.ok(shots.length >= 4);
  for (let n = 1; n < shots.length; n++) assert.ok(shots[n].i - shots[n - 1].i >= 12);
  assert.deepEqual(shots.map((shot) => shot.shotIndex), shots.map((_, index) => index));
  const switched = shots.find((shot) => shot.i > 61);
  assert.ok(switched);
  assert.ok(switched.shotIndex >= 3);
  const aim = aimFromAngles(-Math.PI / 2, 1.2);
  nearVec(switched.aim, spreadFormula(aim, switched.shotIndex), 1e-9);
  assert.equal(gunner.itemState.chaingun.shotIndex, shots.length);
});

test('chaingun spin-up: no round before 0.30 s and then one round every 12 ticks', () => {
  const game = createGame();
  const player = createPlayer('light');
  loft(player, 500);
  hold(player, 'chaingun');
  const fired = [];
  for (let i = 0; i < 36; i++) {
    step(game, player, { fire: true, pitch: 1.2 });
    if (game.events.some((event) => event.type === 'fire')) fired.push(i);
    assert.equal(game.events.some((event) => event.type === 'shot_rejected'), false);
  }
  assert.deepEqual(fired, [35]);
  assert.equal(player.ammo.bullet, 99);

  const released = createGame();
  const shooter = createPlayer('light');
  loft(shooter, 500);
  hold(shooter, 'chaingun');
  step(released, shooter, { fire: true, pitch: 1.2 }, 30);
  assert.equal(released.projectiles.length, 0);
  step(released, shooter, { fire: false, pitch: 1.2 });
  assert.equal(shooter.spin, 0);
  const afterRelease = [];
  for (let i = 0; i < 70; i++) {
    step(released, shooter, { fire: true, pitch: 1.2 });
    if (released.events.some((event) => event.type === 'fire')) afterRelease.push(i);
  }
  assert.deepEqual(afterRelease.slice(0, 3), [35, 47, 59]);
});

test('chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16', () => {
  const aims = [
    aimFromAngles(-Math.PI / 2, 0),
    aimFromAngles(0.4, -0.8),
    { x: 0, y: 1, z: 0 },
  ];
  for (const aim of aims) {
    for (let shotIndex = 0; shotIndex < 32; shotIndex++) {
      nearVec(chaingunDirection(aim, shotIndex), spreadFormula(aim, shotIndex), 1e-12);
      nearVec(chaingunDirection(aim, shotIndex), chaingunDirection(aim, shotIndex + 16), 1e-12);
      nearVec(spreadFormula(aim, shotIndex), spreadFormula(aim, shotIndex + 16), 1e-12);
    }
  }
  const level = spreadFormula(aims[0], 0);
  assert.ok(Math.abs(Math.hypot(level.x, level.y, level.z) - 1) < 1e-12);
  assert.ok(Math.hypot(level.y, level.z) > 1e-6);
});

test('chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain', () => {
  const terrain = createGame();
  const witness = createPlayer('light');
  witness.position.y += 300;
  const x = HOME.x + 24;
  const z = HOME.z + 6;
  const ground = heightAt(x, z);
  const startY = ground + 0.04;
  const endY = startY - 425 * DT;
  assert.ok(endY < ground);
  terrain.projectiles.push({
    id: 1, weaponId: 'chaingun', age: 0,
    position: { x, y: startY, z },
    velocity: { x: 0, y: -425, z: 0 },
    aim: { x: 0, y: -1, z: 0 },
    shooterVelocity: { x: 0, y: 0, z: 0 },
    ownerId: 'player',
  });
  stepGame(terrain, witness, still, witness.position, 1.7, DT);
  assert.equal(terrain.projectiles.length, 0);
  assert.equal(witness.hp, 100);
  assert.equal(terrain.events.filter((event) => event.type === 'impact').length, 1);
  assert.equal(terrain.events.filter((event) => event.type === 'damage_applied').length, 0);
  stepGame(terrain, witness, still, witness.position, 1.7, DT);
  assert.equal(terrain.events.filter((event) => event.type === 'impact').length, 0);

  const game = createGame();
  const player = createPlayer('light');
  player.position = { x: 0, y: 500, z: 40 };
  const target = game.targets[0];
  target.position = { x: 0, y: 500, z: 0 };
  target.radius = 0.2;
  target.hp = 100;
  target.respawn = 0;
  const startX = -2;
  assert.ok(startX + 425 * DT > target.position.x + target.radius);
  game.projectiles.push({
    id: 2, weaponId: 'chaingun', age: 0,
    position: { x: startX, y: 500, z: 0 },
    velocity: { x: 425, y: 0, z: 0 },
    aim: { x: 1, y: 0, z: 0 },
    shooterVelocity: { x: 0, y: 0, z: 0 },
    ownerId: 'player',
  });
  stepGame(game, player, still, player.position, 1.7, DT);
  assert.equal(target.hp, 90);
  const hits = game.events.filter((event) => event.type === 'damage_applied' && event.kind === 'practice');
  assert.equal(hits.length, 1);
  assert.equal(hits[0].rawDamage, 10);
  assert.equal(hits[0].hpDamage, 10);
  assert.equal(game.projectiles.length, 0);
  stepGame(game, player, still, player.position, 1.7, DT);
  assert.equal(target.hp, 90);
  assert.equal(game.events.filter((event) => event.type === 'damage_applied').length, 0);
});

test('chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity', () => {
  const game = createGame();
  const player = createPlayer('light');
  loft(player, 800);
  hold(player, 'chaingun');
  player.spin = WEAPONS.chaingun.spinUp;
  const shooterVelocity = { x: 3, y: -4, z: 5 };
  player.velocity = { ...shooterVelocity };
  const yaw = -Math.PI / 2;
  const pitch = 1.2;
  step(game, player, { fire: true, yaw, pitch });
  const round = game.projectiles.find((projectile) => projectile.weaponId === 'chaingun');
  assert.ok(round);
  const direction = spreadFormula(aimFromAngles(yaw, pitch), 0);
  nearVec(round.velocity, {
    x: direction.x * 425 + shooterVelocity.x,
    y: direction.y * 425 + shooterVelocity.y,
    z: direction.z * 425 + shooterVelocity.z,
  }, 1e-9);
  nearVec(round.aim, direction, 1e-9);
  assert.equal(round.shooterVelocity.x, shooterVelocity.x);
  assert.equal(player.ammo.bullet, 99);
});

test('grenade pre-arm bounce uses the section 6 velocity and deals no damage', () => {
  const game = createGame();
  const player = createPlayer('light');
  player.position.y += 20;
  game.targets = [];
  const velocity = { x: 4, y: -25, z: -2 };
  const position = { x: 12, y: 4000, z: 3 };
  const planeY = 4000 - WEAPONS.grenade.radius - 0.2;
  game.solids = [{ id: 'floor', y: planeY }];
  game.projectiles.push({
    id: 1, weaponId: 'grenade', age: 0, resting: false, armed: false,
    position: { ...position }, velocity: { ...velocity },
    aim: { x: 0, y: -1, z: 0 }, shooterVelocity: { x: 0, y: 0, z: 0 }, ownerId: 'player',
  });
  const chord = ballisticChord(position, velocity, DT, WEAPONS.grenade.gravity);
  const limit = planeY + WEAPONS.grenade.radius;
  const t = (position.y - limit) / (position.y - chord.position.y);
  assert.ok(t > 0 && t < 1);
  const incoming = {
    x: velocity.x + (chord.velocity.x - velocity.x) * t,
    y: velocity.y + (chord.velocity.y - velocity.y) * t,
    z: velocity.z + (chord.velocity.z - velocity.z) * t,
  };
  const expected = section6Bounce(incoming, { x: 0, y: 1, z: 0 }, 0.45, 0.85);
  stepGame(game, player, still, player.position, 1.7, DT);
  const bounce = game.events.find((event) => event.type === 'projectile_bounced');
  assert.ok(bounce);
  nearVec(bounce.velocity, expected, 1e-9);
  assert.equal(game.events.filter((event) => event.type === 'damage_applied' || event.type === 'projectile_detonated').length, 0);
  assert.equal(game.projectiles.length, 1);
  assert.ok(game.projectiles[0].age < 1);
  assert.equal(player.hp, 100);
});

test('grenade post-arm detonation: the first collision at or after 1.0 s detonates once', () => {
  const game = createGame();
  const player = createPlayer('light');
  player.position = { x: 80, y: 20, z: 80 };
  game.targets = [];
  game.solids = [{ id: 'floor', y: 4000 - WEAPONS.grenade.radius - 0.2 }];
  game.projectiles.push({
    id: 1, weaponId: 'grenade', age: 1, resting: false, armed: true,
    position: { x: 12, y: 4000, z: 3 }, velocity: { x: 4, y: -25, z: -2 },
    aim: { x: 0, y: -1, z: 0 }, shooterVelocity: { x: 0, y: 0, z: 0 }, ownerId: 'player',
  });
  stepGame(game, player, still, player.position, 1.7, DT);
  assert.equal(game.events.filter((event) => event.type === 'projectile_detonated').length, 1);
  assert.equal(game.events.filter((event) => event.type === 'projectile_bounced').length, 0);
  assert.equal(game.projectiles.length, 0);
  stepGame(game, player, still, player.position, 1.7, DT);
  assert.equal(game.events.filter((event) => event.type === 'projectile_detonated').length, 0);
});

test('mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast', () => {
  function drop(age) {
    const game = createGame();
    const player = createPlayer('heavy');
    player.position = { x: 100, y: 30, z: 100 };
    game.targets = [];
    game.solids = [{ id: 'floor', y: 3500 - WEAPONS.mortar.radius - 0.25 }];
    game.projectiles.push({
      id: 1, weaponId: 'mortar', age, resting: false, armed: age >= 2,
      position: { x: 0, y: 3500, z: 0 }, velocity: { x: 2, y: -30, z: 1 },
      aim: { x: 0, y: -1, z: 0 }, shooterVelocity: { x: 0, y: 0, z: 0 }, ownerId: 'player',
    });
    stepGame(game, player, still, player.position, SUITS.heavy.eyeHeight, DT);
    return game;
  }
  const early = drop(1);
  assert.equal(early.events.filter((event) => event.type === 'projectile_detonated').length, 0);
  assert.equal(early.events.filter((event) => event.type === 'projectile_bounced').length, 1);
  assert.equal(early.projectiles.length, 1);
  const armed = drop(2);
  assert.equal(armed.events.filter((event) => event.type === 'projectile_detonated').length, 1);
  assert.equal(armed.events.filter((event) => event.type === 'projectile_bounced').length, 0);
  assert.equal(armed.projectiles.length, 0);

  const game = createGame();
  const player = createPlayer('heavy');
  player.position = { x: 80, y: 4000, z: 0 };
  const centre = { id: 0, position: { x: 0, y: 4000, z: 0 }, radius: 1, hp: 1000, maxHp: 1000, respawn: 0, kind: 'practice', teamId: null };
  const edge = { id: 1, position: { x: 20 + 1 + 0.05, y: 4000, z: 0 }, radius: 1, hp: 400, maxHp: 400, respawn: 0, kind: 'practice', teamId: null };
  game.targets = [centre, edge];
  explodeDisc(game, player, { ...centre.position }, { x: 0, y: 1, z: 0 }, null, WEAPONS.mortar, { self: false, attackerTeam: 'hostile' });
  assert.equal(centre.hp, 840);
  assert.equal(edge.hp, 400);
  const direct = game.events.find((event) => event.type === 'damage_applied' && event.targetId === 0);
  assert.equal(direct.rawDamage, 160);
  assert.equal(direct.hpDamage, 160);
  assert.equal(WEAPONS.mortar.blastRadius, 20);
});

test('resting arm: a shell at rest detonates on the tick its arming time arrives', () => {
  const game = createGame();
  const player = createPlayer('light');
  player.position = { x: 40, y: 10, z: 40 };
  game.targets = [];
  const shell = {
    id: 1, weaponId: 'grenade', age: 1 - 2 * DT, resting: true, armed: false,
    restNormal: { x: 0, y: 1, z: 0 },
    position: { x: 0, y: 4000, z: 0 }, velocity: { x: 0, y: 0, z: 0 },
    aim: { x: 1, y: 0, z: 0 }, shooterVelocity: { x: 0, y: 0, z: 0 }, ownerId: 'player',
  };
  game.projectiles.push(shell);
  stepGame(game, player, still, player.position, 1.7, DT);
  assert.equal(game.events.filter((event) => event.type === 'projectile_detonated').length, 0);
  assert.equal(game.projectiles.length, 1);
  near(game.projectiles[0].age, 1 - DT, 1e-12);
  stepGame(game, player, still, player.position, 1.7, DT);
  assert.equal(game.events.filter((event) => event.type === 'projectile_detonated').length, 1);
  assert.equal(game.events.find((event) => event.type === 'projectile_detonated').kind, 'rest');
  assert.equal(game.projectiles.length, 0);
  stepGame(game, player, still, player.position, 1.7, DT);
  assert.equal(game.events.filter((event) => event.type === 'projectile_detonated').length, 0);
});

test('lifetime detonation: an airborne shell detonates once at 10 s', () => {
  const game = createGame();
  const player = createPlayer('light');
  player.position = { x: 30, y: 12, z: -20 };
  game.targets = [];
  game.projectiles.push({
    id: 1, weaponId: 'grenade', age: 10 - DT / 2, resting: false, armed: true,
    position: { x: 0, y: 4200, z: 0 }, velocity: { x: 3, y: 2, z: -1 },
    aim: { x: 1, y: 0, z: 0 }, shooterVelocity: { x: 0, y: 0, z: 0 }, ownerId: 'player',
  });
  stepGame(game, player, still, player.position, 1.7, DT);
  const booms = game.events.filter((event) => event.type === 'projectile_detonated');
  assert.equal(booms.length, 1);
  assert.equal(booms[0].kind, 'lifetime');
  assert.equal(game.projectiles.length, 0);
  stepGame(game, player, still, player.position, 1.7, DT);
  assert.equal(game.events.filter((event) => event.type === 'projectile_detonated').length, 0);
});

function pointBlank(suitId, weapon, hp) {
  const player = createPlayer(suitId);
  player.hp = hp;
  player.position.y += 80;
  player.grounded = false;
  player.velocity = { x: 0, y: 0, z: 0 };
  const capsule = capsuleOf(player);
  const centre = {
    x: (capsule.a.x + capsule.b.x) / 2,
    y: (capsule.a.y + capsule.b.y) / 2,
    z: (capsule.a.z + capsule.b.z) / 2,
  };
  const origin = { x: centre.x + capsule.radius, y: centre.y, z: centre.z };
  const game = createGame();
  game.targets = [];
  const result = explodeDisc(game, player, origin, { x: 1, y: 0, z: 0 }, null, weapon);
  return { player, game, result, centre, origin };
}

test('grenade jump and mortar jump: self-blast damage and impulse follow suit mass', () => {
  const grenade = pointBlank('light', WEAPONS.grenade, 100);
  const grenadeSelf = grenade.result.results.find((row) => row.kind === 'player');
  near(grenadeSelf.raw, 90, 1e-9);
  near(grenade.player.hp, 10, 1e-9);
  assert.equal(grenade.player.alive, true);
  near(Math.hypot(grenade.player.velocity.x, grenade.player.velocity.y, grenade.player.velocity.z), 22, 1e-9);
  const away = {
    x: grenade.centre.x - grenade.origin.x,
    y: grenade.centre.y - grenade.origin.y,
    z: grenade.centre.z - grenade.origin.z,
  };
  assert.ok(grenade.player.velocity.x * away.x + grenade.player.velocity.y * away.y + grenade.player.velocity.z * away.z > 0);

  const survived = pointBlank('heavy', WEAPONS.mortar, 200);
  near(survived.player.hp, 40, 1e-9);
  assert.equal(survived.player.alive, true);
  near(Math.hypot(survived.player.velocity.x, survived.player.velocity.y, survived.player.velocity.z), 32 / 1.8, 1e-9);
  const killed = pointBlank('heavy', WEAPONS.mortar, 30);
  assert.equal(killed.player.hp, 0);
  assert.equal(killed.player.alive, false);
  assert.equal(killed.game.phase, 'failed');
});

test('owner grace: a young shell misses its owner but its blast still hurts', () => {
  const game = createGame();
  const player = createPlayer('light');
  player.position = { x: 0, y: 3000, z: 0 };
  player.velocity = { x: 0, y: 0, z: 0 };
  game.targets = [];
  const startX = player.position.x + SUITS.light.capsuleRadius + WEAPONS.grenade.radius + 0.15;
  game.projectiles.push({
    id: 1, weaponId: 'grenade', age: 0.05, resting: false, armed: false,
    position: { x: startX, y: player.position.y + 0.9, z: 0 },
    velocity: { x: -90, y: 0, z: 0 },
    aim: { x: -1, y: 0, z: 0 }, shooterVelocity: { x: 0, y: 0, z: 0 }, ownerId: 'player',
  });
  assert.ok(startX - 90 * DT < player.position.x);
  stepGame(game, player, still, player.position, 1.7, DT);
  assert.equal(player.hp, 100);
  assert.equal(game.events.filter((event) => event.type === 'damage_applied' || event.type === 'projectile_bounced').length, 0);
  assert.equal(game.projectiles.length, 1);

  const late = createGame();
  const body = createPlayer('light');
  body.position = { x: 0, y: 3000, z: 0 };
  late.targets = [];
  late.projectiles.push({
    id: 1, weaponId: 'grenade', age: 0.3, resting: false, armed: false,
    position: { x: startX, y: body.position.y + 0.9, z: 0 },
    velocity: { x: -90, y: 0, z: 0 },
    aim: { x: -1, y: 0, z: 0 }, shooterVelocity: { x: 0, y: 0, z: 0 }, ownerId: 'player',
  });
  stepGame(late, body, still, body.position, 1.7, DT);
  assert.equal(body.hp, 100);
  assert.equal(late.events.filter((event) => event.type === 'projectile_bounced').length, 1);
  assert.equal(late.events.filter((event) => event.type === 'damage_applied').length, 0);

  const blast = createGame();
  const victim = createPlayer('light');
  victim.position = { x: 0, y: 3000, z: 0 };
  blast.targets = [];
  const young = {
    id: 2, weaponId: 'grenade', age: 0.1, resting: false,
    position: { x: victim.position.x + SUITS.light.capsuleRadius, y: victim.position.y + 0.9, z: victim.position.z },
    velocity: { x: 0, y: 0, z: 0 }, aim: { x: 1, y: 0, z: 0 },
    shooterVelocity: { x: 0, y: 0, z: 0 }, ownerId: 'player',
  };
  detonateShell(blast, victim, young, null, null, WEAPONS.grenade);
  assert.ok(victim.hp < 100);
  assert.ok(blast.events.some((event) => event.type === 'damage_applied' && event.self === true && event.rawDamage > 0));
  assert.ok(young.age < WEAPONS.grenade.ownerGrace);
});

test('nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures', () => {
  function rangeOf(suitId, itemId, nominal) {
    const game = createGame();
    const player = createPlayer(suitId);
    loft(player, 4000);
    hold(player, itemId);
    game.targets = [];
    game.solids = [{ id: 'floor', y: 4000 }];
    let start = null;
    let landing = null;
    for (let i = 0; i < 120 * 8 && !landing; i++) {
      step(game, player, { fire: i === 0, pitch: Math.PI / 4, yaw: -Math.PI / 2 });
      const fired = game.events.find((event) => event.type === 'fire');
      if (fired) start = fired.position;
      const boom = game.events.find((event) => event.type === 'projectile_detonated');
      if (boom) landing = boom.position;
    }
    assert.ok(start && landing, itemId);
    const range = Math.hypot(landing.x - start.x, landing.z - start.z);
    assert.ok(Math.abs(range - nominal) / nominal < 0.02, `${itemId} ${range} vs ${nominal}`);
    return range;
  }
  rangeOf('light', 'grenade', 151.25);
  rangeOf('heavy', 'mortar', 273.8);
});

test('shield diversion: hostile damage spends energy first and overflow reaches HP', () => {
  const game = createGame();
  const player = createPlayer('medium');
  player.pack = 'shield';
  player.shieldActive = true;
  player.energy = 1;
  const raw = 10;
  const absorbed = Math.min(raw, player.energy / SHIELD.absorbPerHp);
  const energyAfter = player.energy - SHIELD.absorbPerHp * absorbed;
  const full = applyHostileDamage(game, player, raw);
  assert.equal(full.absorbed, absorbed);
  assert.equal(full.hpDamage, 0);
  assert.equal(player.hp, 150);
  assert.equal(player.energy, energyAfter);
  assert.equal(player.shieldActive, true);
  near(player.energy, 0.9, 1e-12);

  player.energy = 0.25;
  player.hp = 150;
  const overflow = 40;
  const spent = Math.min(overflow, 0.25 / SHIELD.absorbPerHp);
  let left = 0.25 - SHIELD.absorbPerHp * spent;
  if (left <= 1e-12) left = 0;
  const result = applyHostileDamage(game, player, overflow);
  assert.equal(result.absorbed, spent);
  assert.equal(result.hpDamage, overflow - spent);
  assert.equal(player.hp, 150 - (overflow - spent));
  assert.equal(player.energy, left);
  assert.equal(player.shieldActive, false);
  assert.ok(player.hp < 150);
  assert.ok(player.hp > 0);
});

test('shield upkeep contention: shield and jets share one pool and do not oscillate at empty', () => {
  const input = { jet: true, ski: true, forward: 1, yaw: -Math.PI / 2 };
  const shared = createPlayer('medium');
  shared.pack = 'shield';
  shared.shieldActive = true;
  const jets = createPlayer('medium');
  const shielded = createGame();
  const plain = createGame();
  step(shielded, shared, input);
  step(plain, jets, input);
  assert.equal(shared.jetting, true);
  assert.equal(jets.jetting, true);
  assert.deepEqual(shared.position, jets.position);
  near(jets.energy - shared.energy, SHIELD.upkeepPerSecond * DT, 1e-12);
  assert.ok(shared.energy < jets.energy);

  shared.energy = 0.05;
  let previous = shared.energy;
  let emptied = false;
  for (let i = 0; i < 400; i++) {
    step(shielded, shared, input);
    assert.ok(shared.energy >= 0);
    assert.ok(shared.energy <= previous + 1e-12);
    previous = shared.energy;
    if (shared.energy === 0) emptied = true;
  }
  assert.equal(emptied, true);
  assert.equal(shared.energy, 0);
  assert.equal(shared.shieldActive, false);
  assert.equal(shared.jetting, false);
  for (let i = 0; i < 90; i++) {
    step(shielded, shared, input);
    assert.equal(shared.energy, 0);
    assert.equal(shared.jetting, false);
    assert.equal(shared.shieldActive, false);
  }
  step(shielded, shared, { jet: false, ski: true });
  assert.ok(shared.energy > 0);
});

test('shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation', () => {
  const blown = pointBlank('medium', WEAPONS.grenade, 150);
  blown.player.pack = 'shield';
  blown.player.shieldActive = true;
  blown.player.energy = 0.9;
  blown.player.hp = 150;
  blown.player.alive = true;
  blown.game.phase = 'ready';
  const again = explodeDisc(
    blown.game, blown.player, blown.origin, { x: 1, y: 0, z: 0 }, null, WEAPONS.grenade,
  );
  const self = again.results.find((row) => row.kind === 'player');
  near(self.raw, 90, 1e-9);
  near(blown.player.hp, 60, 1e-9);
  assert.equal(blown.player.energy, 0.9);
  assert.equal(blown.player.shieldActive, true);
  const damage = blown.game.events.find((event) => event.type === 'damage_applied' && event.kind === 'player');
  assert.equal(damage.absorbed, 0);
  near(damage.hpDamage, 90, 1e-9);

  const game = createGame();
  const player = createPlayer('medium');
  player.pack = 'shield';
  player.shieldActive = true;
  player.energy = 0.25;
  player.hp = 150;
  applyHostileDamage(game, player, 40);
  assert.equal(player.shieldActive, false);
  assert.equal(player.shieldLockout, SHIELD.lockout);
  assert.equal(player.energy, 0);
  let accepted = -1;
  let locked = 0;
  for (let i = 0; i < 140; i++) {
    step(game, player, { shieldPressed: accepted < 0 });
    if (game.events.some((event) => event.type === 'shot_rejected' && event.reason === 'shield_lockout')) locked += 1;
    if (player.shieldActive && accepted < 0) accepted = i;
    if (i < 119) assert.equal(player.shieldActive, false);
  }
  assert.equal(accepted, 119);
  assert.equal(player.shieldActive, true);
  assert.ok(locked >= 100);
});

test('shield legality: a light suit cannot toggle the shield', () => {
  const game = createGame();
  const player = createPlayer('light');
  player.pack = 'shield';
  const before = { hp: player.hp, energy: player.energy, ammo: { ...player.ammo } };
  step(game, player, { shieldPressed: true });
  assert.equal(player.shieldActive, false);
  assert.equal(player.armourId, 'light');
  assert.equal(player.hp, before.hp);
  assert.equal(player.energy, before.energy);
  assert.deepEqual(player.ammo, before.ammo);
  assert.ok(game.events.some((event) => event.type === 'shot_rejected' && event.reason === 'shield_illegal'));

  const medium = createGame();
  const body = createPlayer('medium');
  step(medium, body, { shieldPressed: true });
  assert.equal(body.shieldActive, false);
  assert.equal(body.energy, 1);
  assert.ok(medium.events.some((event) => event.type === 'shot_rejected' && event.reason === 'passive_pack'));
});

test('repair and medical fire is rejected as not implemented and spends nothing', () => {
  for (const itemId of ['repair', 'medical']) {
    const game = createGame();
    const player = createPlayer('medium');
    loft(player, 200);
    const slot = player.slots.indexOf(itemId) + 1;
    step(game, player, { slotPressed: slot });
    assert.equal(player.selected, itemId);
    step(game, player, {}, 30);
    assert.equal(player.equipDelay, 0);
    const before = { hp: player.hp, energy: player.energy, ammo: { ...player.ammo } };
    step(game, player, { fire: true, pitch: 0.2 });
    assert.ok(game.events.some((event) => event.type === 'shot_rejected' && event.reason === 'not_implemented'));
    assert.equal(player.hp, before.hp);
    assert.equal(player.energy, before.energy);
    assert.deepEqual(player.ammo, before.ammo);
    assert.equal(game.projectiles.length, 0);
    assert.equal(player.itemState[itemId].shotIndex, 0);
  }
});

test('render cadence: 30/60/144 Hz with all four weapons and shield match', () => {
  function snapshot(game, player) {
    return {
      position: player.position,
      velocity: player.velocity,
      energy: player.energy,
      hp: player.hp,
      ammo: player.ammo,
      shieldActive: player.shieldActive,
      shieldLockout: player.shieldLockout,
      selected: player.selected,
      spin: player.spin,
      shotIndex: player.itemState.chaingun.shotIndex,
      projectiles: game.projectiles.map((projectile) => ({
        weaponId: projectile.weaponId,
        age: projectile.age,
        position: projectile.position,
        velocity: projectile.velocity || null,
        aim: projectile.aim,
      })),
    };
  }
  const outcomes = [30, 60, 144].map((hz) => {
    const game = createGame();
    const player = createPlayer('heavy');
    player.slots = ['disc', 'chaingun', 'grenade', 'mortar'];
    player.itemState = {};
    for (const itemId of player.slots) player.itemState[itemId] = { cooldown: 0, shotIndex: 0 };
    player.selected = 'disc';
    player.selectedIndex = 0;
    player.pack = 'shield';
    player.ammo = ammoPools('heavy', player.slots);
    player.position.y += 30;
    let accumulator = 0;
    let tick = 0;
    for (let frame = 0; frame < hz * 2; frame++) {
      accumulator += 1 / hz;
      while (accumulator + 1e-12 >= DT) {
        stepSimulation(game, player, {
          jet: tick >= 180 && tick < 220,
          ski: true,
          forward: 1,
          yaw: -Math.PI / 2,
          pitch: 1.15,
          fire: tick < 90 || (tick >= 110 && tick < 140) || tick >= 160,
          slotPressed: tick === 20 ? 2 : tick === 100 ? 3 : tick === 150 ? 4 : 0,
          shieldPressed: tick === 170 || tick === 230,
        }, DT);
        accumulator -= DT;
        tick += 1;
      }
    }
    return snapshot(game, player);
  });
  assert.ok(outcomes[0].ammo.disc < 15);
  assert.ok(outcomes[0].ammo.bullet < 200);
  assert.ok(outcomes[0].ammo.grenade < 15);
  assert.ok(outcomes[0].ammo.mortar < 8);
  assert.equal(outcomes[0].shieldActive, false);
  assert.ok(outcomes[0].shieldLockout > 0);
  assert.deepEqual(outcomes[0], outcomes[1]);
  assert.deepEqual(outcomes[1], outcomes[2]);
});
