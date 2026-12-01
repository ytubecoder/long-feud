import test from 'node:test';
import assert from 'node:assert/strict';
import { enqueueExplosion } from '../public/combat.js';
import { createGame, spawnPlayer } from '../public/game.js';
import { Y, actor, place, plantMine, step } from './fixtures/mines.mjs';

function world() {
  const game = createGame();
  const player = spawnPlayer('light');
  place(player, 0, 520, -40);
  for (const target of game.targets) target.hp = 0;
  return { game, player };
}

function disc(game, position, aim, ownerId = 'player', teamId = 'home') {
  const projectile = {
    id: game.nextId++,
    age: 0,
    weaponId: 'disc',
    position: { ...position },
    aim: { ...aim },
    shooterVelocity: { x: 0, y: 0, z: 0 },
    ownerId,
    teamId,
  };
  game.projectiles.push(projectile);
  return projectile;
}

function bullet(game, position, velocity) {
  game.projectiles.push({
    id: game.nextId++,
    age: 0,
    weaponId: 'chaingun',
    position: { ...position },
    velocity: { ...velocity },
    aim: { x: Math.sign(velocity.x) || 1, y: 0, z: 0 },
    shooterVelocity: { x: 0, y: 0, z: 0 },
    ownerId: 'player',
    teamId: 'home',
  });
}

test('disc on own mine gives two accounted blasts', () => {
  const { game, player } = world();
  place(player, 0, Y, 0);
  const before = player.hp;
  plantMine(game, {
    ownerId: 'player',
    teamId: 'home',
    hp: 30,
    position: { x: 3, y: Y + 0.9, z: 0 },
  });
  disc(game, { x: 3.5, y: Y + 0.9, z: 0 }, { x: -1, y: 0, z: 0 });
  step(game, player);
  const blows = game.events.filter((event) => event.type === 'damage_applied' && event.kind === 'player');
  assert.equal(blows.length, 2);
  assert.equal(blows[0].causeExplosionId, null);
  assert.equal(blows[1].causeExplosionId, blows[0].explosionId);
  assert.notEqual(blows[0].explosionId, blows[1].explosionId);
  assert.ok(Math.abs(blows[0].rawDamage - 75 * blows[0].falloff * blows[0].coverage) <= 1e-9);
  assert.ok(Math.abs(blows[1].rawDamage - 110 * blows[1].falloff * blows[1].coverage) <= 1e-9);
  assert.ok(blows[0].rawDamage > 0 && blows[1].rawDamage > 0);
  assert.ok(Math.abs((before - player.hp) - (blows[0].hpDamage + blows[1].hpDamage)) <= 1e-9);
  const detonated = game.events.filter((event) => event.type === 'throwable_detonated' && event.kind === 'mine');
  assert.equal(detonated.length, 1);
  assert.equal(detonated[0].causeExplosionId, blows[0].explosionId);
});

test('a mine detonates once under simultaneous blasts', () => {
  const { game, player } = world();
  const mine = plantMine(game, {
    hp: 30,
    position: { x: 0, y: Y + 0.9, z: 0 },
  });
  disc(game, { x: 0.4, y: Y + 0.9, z: 0 }, { x: -1, y: 0, z: 0 });
  disc(game, { x: 0.65, y: Y + 0.9, z: 0 }, { x: -1, y: 0, z: 0 });
  step(game, player);
  assert.equal(game.projectiles.length, 0);
  assert.equal(game.throwables.includes(mine), false);
  const detonated = game.events.filter((event) => event.type === 'throwable_detonated' && event.kind === 'mine');
  assert.equal(detonated.length, 1);
});

test('mine blast alone does not chain an intact mine', () => {
  function shot(secondHp) {
    const { game, player } = world();
    const first = plantMine(game, {
      hp: 10,
      position: { x: 0, y: Y + 0.15, z: 0 },
    });
    const second = plantMine(game, {
      hp: secondHp,
      position: { x: 0.5, y: Y + 0.15, z: 0 },
    });
    bullet(game, { x: -2, y: Y + 0.15, z: 0 }, { x: 425, y: 0, z: 0 });
    step(game, player);
    return { game, first, second };
  }

  const intact = shot(30);
  assert.equal(intact.game.throwables.includes(intact.first), false);
  assert.equal(intact.game.throwables.includes(intact.second), true);
  assert.equal(intact.second.state, 'armed');
  const expected = 30 - 110 * (1 - 0.35 / 10) * 0.25;
  assert.ok(Math.abs(intact.second.hp - expected) <= 1e-9, `${intact.second.hp} vs ${expected}`);
  const one = intact.game.events.filter((event) => event.type === 'throwable_detonated');
  assert.equal(one.length, 1);
  assert.equal(one[0].id, intact.first.id);
  assert.equal(one[0].causeExplosionId, null);

  const hurt = shot(20);
  assert.equal(hurt.game.throwables.includes(hurt.second), false);
  const chained = hurt.game.events.filter((event) => event.type === 'throwable_detonated');
  assert.equal(chained.length, 2);
  assert.equal(chained[0].causeExplosionId, null);
  assert.equal(chained[1].id, hurt.second.id);
  assert.equal(chained[1].causeExplosionId, chained[0].explosionId);
});

test('cover blocks mine damage', () => {
  const { game, player } = world();
  const target = {
    id: 'near',
    position: { x: 0, y: Y, z: 0 },
    radius: 0.4,
    respawn: 0,
    hp: 1e9,
    maxHp: 1e9,
    kind: 'practice',
    teamId: null,
  };
  game.targets = [target];
  game.solids = [{
    id: 'wall',
    min: { x: 1.5, y: Y - 2, z: -4 },
    max: { x: 2.5, y: Y + 2, z: 4 },
  }];
  const mine = plantMine(game, {
    hp: 30,
    position: { x: 4, y: Y, z: 0 },
  });
  disc(game, { x: -0.7, y: Y, z: 0 }, { x: 1, y: 0, z: 0 });
  step(game, player);
  assert.ok(target.hp < 1e9);
  assert.equal(mine.hp, 30);
  assert.equal(game.throwables.includes(mine), true);
  assert.equal(game.events.some((event) => event.type === 'throwable_detonated'), false);
});

test('friendly policy holds through chains', () => {
  const enemy = world();
  plantMine(enemy.game, {
    ownerId: 'raider',
    teamId: 'raiders',
    hp: 30,
    position: { x: 0, y: Y + 0.9, z: 0 },
  });
  const friend = actor({
    id: 'friend',
    teamId: 'home',
    hp: 500,
    position: { x: 1.2, y: Y, z: 0 },
  });
  enemy.game.actors = [friend];
  disc(enemy.game, { x: 0.45, y: Y + 0.9, z: 0 }, { x: -1, y: 0, z: 0 });
  const before = friend.hp;
  step(enemy.game, enemy.player);
  const hits = enemy.game.events.filter((event) => event.type === 'damage_applied' && event.targetId === 'friend');
  assert.equal(hits.length, 1);
  assert.ok(hits[0].rawDamage > 0);
  assert.notEqual(hits[0].causeExplosionId, null);
  const pushes = enemy.game.events.filter((event) => event.type === 'impulse_applied' && event.targetId === 'friend');
  assert.equal(pushes.length, 1);
  assert.notEqual(pushes[0].causeExplosionId, null);
  assert.ok(Math.hypot(friend.velocity.x, friend.velocity.y, friend.velocity.z) > 0);
  assert.ok(friend.hp < before);

  const owned = world();
  plantMine(owned.game, {
    ownerId: 'player',
    teamId: 'home',
    hp: 30,
    position: { x: 0, y: Y + 0.9, z: 0 },
  });
  const ally = actor({
    id: 'ally',
    teamId: 'home',
    hp: 500,
    position: { x: 1.2, y: Y, z: 0 },
  });
  owned.game.actors = [ally];
  disc(owned.game, { x: 0.45, y: Y + 0.9, z: 0 }, { x: -1, y: 0, z: 0 });
  step(owned.game, owned.player);
  assert.equal(owned.game.events.some((event) => event.type === 'throwable_detonated' && event.kind === 'mine'), true);
  assert.equal(ally.hp, 500);
  assert.equal(ally.velocity.x, 0);
  assert.equal(ally.velocity.y, 0);
  assert.equal(ally.velocity.z, 0);
  assert.equal(owned.game.events.some((event) => event.targetId === 'ally'), false);
});

test('queue bound carries over in order', () => {
  const { game, player } = world();
  const target = {
    id: 'post',
    position: { x: 0, y: 450, z: 0 },
    radius: 0.5,
    respawn: 0,
    hp: 1e9,
    maxHp: 1e9,
    kind: 'practice',
    teamId: null,
  };
  game.targets = [target];
  place(player, 0, 450, 40);
  const ids = [];
  for (let i = 0; i < 130; i++) {
    const entry = enqueueExplosion(game, {
      sourceId: i,
      sourceKind: 'disc',
      ownerId: 'player',
      teamId: 'home',
      origin: { ...target.position },
      normal: { x: 0, y: 1, z: 0 },
      maxDamage: 1,
      radius: 1,
      maxImpulse: 0,
      causeExplosionId: null,
      timeOfImpact: 1,
    });
    ids.push(entry.id);
  }
  step(game, player);
  const first = game.events.filter((event) => event.type === 'damage_applied').map((event) => event.explosionId);
  assert.equal(first.length, 128);
  assert.deepEqual(first, ids.slice(0, 128));
  assert.deepEqual(game.explosionQueue.map((entry) => entry.id), ids.slice(128));
  const late = enqueueExplosion(game, {
    sourceId: 0,
    sourceKind: 'disc',
    ownerId: 'player',
    teamId: 'home',
    origin: { ...target.position },
    normal: { x: 0, y: 1, z: 0 },
    maxDamage: 1,
    radius: 1,
    maxImpulse: 0,
    causeExplosionId: null,
    timeOfImpact: 0,
  });
  step(game, player);
  const second = game.events.filter((event) => event.type === 'damage_applied').map((event) => event.explosionId);
  assert.deepEqual(second, [ids[128], ids[129], late.id]);
  assert.equal(late.timeOfImpact, 0);
  assert.equal(game.explosionQueue.length, 0);
});

test('light mine self-blast at zero distance is lethal', () => {
  const { game, player } = world();
  place(player, 0, Y, 0);
  const mine = plantMine(game, {
    ownerId: 'player',
    teamId: 'home',
    hp: 10,
    position: { x: 0, y: Y + 0.9, z: 0 },
  });
  bullet(game, { x: -2, y: Y + 0.9, z: 0 }, { x: 425, y: 0, z: 0 });
  step(game, player);
  const blows = game.events.filter((event) => event.type === 'damage_applied' && event.kind === 'player');
  assert.equal(blows.length, 1);
  assert.equal(blows[0].rawDamage, 110);
  assert.equal(blows[0].causeExplosionId, null);
  const deaths = game.events.filter((event) => event.type === 'player_died');
  assert.equal(deaths.length, 1);
  assert.equal(player.hp, 0);
  assert.equal(player.alive, false);
  assert.equal(game.phase, 'failed');
  assert.equal(game.throwables.includes(mine), false);
});

test('one explosion evaluates each actor once', () => {
  const { game, player } = world();
  place(player, 0, Y, 0);
  const hostile = actor({ id: 'raider', teamId: 'raiders', position: { x: 1.5, y: Y, z: 0 } });
  game.actors = [player, hostile];
  const entry = enqueueExplosion(game, {
    sourceId: 1,
    sourceKind: 'disc',
    ownerId: 'raider',
    teamId: 'raiders',
    origin: { x: 0.75, y: Y + 0.9, z: 0 },
    normal: { x: 0, y: 1, z: 0 },
    maxDamage: 1,
    radius: 6,
    maxImpulse: 0,
    causeExplosionId: null,
    timeOfImpact: 1,
  });
  step(game, player);
  const hits = game.events.filter((event) => event.type === 'damage_applied' && event.explosionId === entry.id);
  assert.equal(hits.filter((event) => event.targetId === 'player').length, 1);
  assert.equal(hits.filter((event) => event.targetId === 'raider').length, 1);
  assert.equal(hits.length, 2);
});
