import test from 'node:test';
import assert from 'node:assert/strict';
import { THROWABLES } from '../public/weapons.js';
import { createGame, spawnPlayer } from '../public/game.js';
import { faceWall } from './fixtures/hand-grenade.mjs';
import { Y, actor, place, plantMine, step, surfaceGap } from './fixtures/mines.mjs';

function world() {
  const game = createGame();
  const player = spawnPlayer('light');
  place(player, 0, 520, -40);
  return { game, player };
}

function reject(game, reason) {
  const found = game.events.filter((event) => event.type === 'throw_rejected');
  assert.equal(found.length, 1);
  assert.equal(found[0].item, 'mine');
  assert.equal(found[0].reason, reason);
}

test('mine arms only after 120 continuous resting ticks', () => {
  const { game, player } = world();
  const mine = plantMine(game, {
    state: 'settling',
    settleTicks: 0,
    position: { x: 0, y: Y + THROWABLES.mine.radius, z: 0 },
  });
  step(game, player, {}, 119);
  assert.equal(game.tick, 119);
  assert.equal(mine.state, 'settling');
  assert.equal(mine.settleTicks, 119);
  assert.equal(game.events.some((event) => event.type === 'mine_armed'), false);
  step(game, player);
  assert.equal(mine.state, 'armed');
  assert.equal(mine.settleTicks, 120);
  assert.equal(game.events.filter((event) => event.type === 'mine_armed').length, 1);
});

test('a bump resets settling', () => {
  const { game, player } = world();
  game.solids = [{ id: 'floor', y: Y }];
  const mine = plantMine(game, {
    state: 'settling',
    settleTicks: 0,
    position: { x: 2, y: Y + THROWABLES.mine.radius, z: 0 },
  });
  step(game, player, {}, 100);
  assert.equal(mine.state, 'settling');
  assert.equal(mine.settleTicks, 100);
  mine.velocity = { x: 0, y: 3, z: 0 };
  step(game, player);
  assert.equal(mine.state, 'thrown');
  assert.equal(mine.settleTicks, 0);
  let hops = 0;
  while (mine.state === 'thrown') {
    assert.equal(mine.settleTicks, 0);
    step(game, player);
    hops += 1;
    assert.ok(hops < 200, 'mine did not land again');
  }
  assert.equal(mine.state, 'settling');
  assert.equal(mine.settleTicks, 1);
  assert.equal(game.events.some((event) => event.type === 'mine_armed'), false);
  step(game, player, {}, 118);
  assert.equal(mine.state, 'settling');
  assert.equal(mine.settleTicks, 119);
  step(game, player);
  assert.equal(mine.state, 'armed');
  assert.equal(mine.settleTicks, 120);
  assert.equal(game.events.filter((event) => event.type === 'mine_armed').length, 1);
});

test('unsettled mine fizzles at 10 s without blast', () => {
  const { game, player } = world();
  // A 60° face is not an axis-aligned box, so the mine never meets a walkable
  // support. Open air above the valley keeps the resting rule unmet for 10 s.
  game.solids = [];
  const mine = plantMine(game, {
    state: 'thrown',
    settleTicks: 0,
    spawnTick: 0,
    velocity: { x: 0, y: 0, z: 0 },
    position: { x: 0, y: 8000, z: 0 },
    supportNormal: null,
  });
  for (let i = 0; i < 1199; i++) {
    step(game, player);
    assert.equal(game.events.some((event) => (
      event.type === 'damage_applied'
      || event.type === 'throwable_detonated'
      || event.type === 'mine_fizzled'
    )), false);
  }
  assert.equal(game.tick, 1199);
  assert.equal(game.throwables.includes(mine), true);
  assert.notEqual(mine.state, 'armed');
  step(game, player);
  assert.equal(game.tick, 1200);
  const fizzle = game.events.filter((event) => event.type === 'mine_fizzled');
  assert.equal(fizzle.length, 1);
  assert.equal(fizzle[0].reason, 'unsettled');
  assert.equal(fizzle[0].id, mine.id);
  assert.equal(game.throwables.includes(mine), false);
  assert.equal(game.events.some((event) => (
    event.type === 'damage_applied' || event.type === 'throwable_detonated'
  )), false);
});

test('crowded mine fizzles', () => {
  const { game, player } = world();
  const first = plantMine(game, {
    state: 'armed',
    position: { x: 0, y: Y + 0.15, z: 0 },
  });
  const second = plantMine(game, {
    state: 'settling',
    settleTicks: 119,
    position: { x: 0.8, y: Y + 0.15, z: 0 },
  });
  step(game, player);
  assert.equal(first.state, 'armed');
  assert.equal(game.throwables.includes(first), true);
  assert.equal(game.throwables.includes(second), false);
  const fizzle = game.events.filter((event) => event.type === 'mine_fizzled');
  assert.equal(fizzle.length, 1);
  assert.equal(fizzle[0].id, second.id);
  assert.equal(fizzle[0].reason, 'crowded');
  assert.equal(game.events.some((event) => event.type === 'throwable_detonated'), false);
  assert.equal(player.hand.mine, THROWABLES.pools.mine.light);
});

test('hostile within 2.5 m triggers; owner and friend do not', () => {
  function armedMine(game) {
    return plantMine(game, {
      ownerId: 'player',
      teamId: 'home',
      position: { x: 0, y: Y + 0.9, z: 0 },
    });
  }

  const near = world();
  const nearMine = armedMine(near.game);
  const hostile = actor({
    id: 'raider',
    teamId: 'raiders',
    position: { x: 2.75, y: Y, z: 0 },
  });
  near.game.actors = [hostile];
  assert.equal(surfaceGap(hostile, nearMine.position), 2.4);
  step(near.game, near.player);
  const triggered = near.game.events.filter((event) => event.type === 'mine_triggered');
  assert.equal(triggered.length, 1);
  assert.equal(triggered[0].mineId, nearMine.id);
  assert.equal(triggered[0].actorId, 'raider');
  assert.equal(near.game.throwables.includes(nearMine), false);

  const far = world();
  const farMine = armedMine(far.game);
  const distant = actor({
    id: 'raider',
    teamId: 'raiders',
    position: { x: 2.95, y: Y, z: 0 },
  });
  far.game.actors = [distant];
  assert.equal(surfaceGap(distant, farMine.position), 2.6);
  step(far.game, far.player);
  assert.equal(far.game.events.some((event) => event.type === 'mine_triggered'), false);
  assert.equal(farMine.state, 'armed');
  assert.equal(far.game.throwables.includes(farMine), true);

  const owner = world();
  place(owner.player, 0, Y, 0);
  const ownMine = armedMine(owner.game);
  assert.equal(surfaceGap(owner.player, ownMine.position), 0);
  step(owner.game, owner.player);
  assert.equal(owner.game.events.some((event) => event.type === 'mine_triggered'), false);
  assert.equal(ownMine.state, 'armed');

  const friend = world();
  const friendMine = armedMine(friend.game);
  const ally = actor({
    id: 'friend',
    teamId: 'home',
    position: { x: 0, y: Y, z: 0 },
  });
  friend.game.actors = [ally];
  assert.equal(surfaceGap(ally, friendMine.position), 0);
  step(friend.game, friend.player);
  assert.equal(friend.game.events.some((event) => event.type === 'mine_triggered'), false);
  assert.equal(friendMine.state, 'armed');
});

test('trigger needs line of sight', () => {
  const { game, player } = world();
  const mine = plantMine(game, {
    ownerId: 'player',
    teamId: 'home',
    position: { x: 0, y: Y + 0.9, z: 0 },
  });
  const hostile = actor({
    id: 'raider',
    teamId: 'raiders',
    position: { x: 2.35, y: Y, z: 0 },
  });
  game.actors = [hostile];
  game.solids = [{
    id: 'wall',
    min: { x: 0.8, y: Y - 1, z: -3 },
    max: { x: 1.2, y: Y + 3, z: 3 },
  }];
  assert.equal(surfaceGap(hostile, mine.position), 2);
  step(game, player);
  assert.equal(game.events.some((event) => event.type === 'mine_triggered'), false);
  assert.equal(mine.state, 'armed');
  game.solids = [];
  step(game, player);
  const triggered = game.events.filter((event) => event.type === 'mine_triggered');
  assert.equal(triggered.length, 1);
  assert.equal(triggered[0].actorId, 'raider');
});

test('fast hostile cannot skip the trigger', () => {
  // Actors are not integrated. The plan uses the end-of-tick pose and no swept test.
  const { game, player } = world();
  const mine = plantMine(game, {
    ownerId: 'player',
    teamId: 'home',
    position: { x: 0, y: Y + 0.9, z: 0 },
  });
  const hostile = actor({
    id: 'raider',
    teamId: 'raiders',
    position: { x: 0, y: mine.position.y + 1, z: 0 },
    velocity: { x: 200, y: 0, z: 0 },
  });
  game.actors = [hostile];
  assert.ok(Math.abs(surfaceGap(hostile, mine.position) - 1) <= 1e-9);
  assert.equal(hostile.velocity.x, 200);
  step(game, player);
  const triggered = game.events.filter((event) => event.type === 'mine_triggered');
  assert.equal(triggered.length, 1);
  assert.equal(triggered[0].actorId, 'raider');
  assert.equal(game.throwables.includes(mine), false);
});

test('invalid toss consumes nothing', () => {
  const pool = THROWABLES.pools.mine.light;

  const blocked = world();
  place(blocked.player, 0, Y, 0);
  blocked.game.solids = [faceWall(blocked.player, 1.7, -Math.PI / 2, 0, 0.05)];
  step(blocked.game, blocked.player, { minePressed: true });
  reject(blocked.game, 'blocked');
  assert.equal(blocked.player.hand.mine, pool);
  assert.equal(blocked.game.throwables.length, 0);

  const capped = world();
  for (let i = 0; i < 3; i++) {
    plantMine(capped.game, {
      ownerId: 'player',
      position: { x: 10 + i, y: Y + 1, z: 8 },
    });
  }
  step(capped.game, capped.player, { minePressed: true });
  reject(capped.game, 'owner_cap');
  assert.equal(capped.player.hand.mine, pool);
  assert.equal(capped.game.throwables.length, 3);

  const locked = world();
  locked.player.throwReadyTick = 50;
  step(locked.game, locked.player, { minePressed: true });
  reject(locked.game, 'not_ready');
  assert.equal(locked.player.hand.mine, pool);
  assert.equal(locked.game.throwables.length, 0);

  const empty = world();
  empty.player.hand.mine = 0;
  step(empty.game, empty.player, { minePressed: true });
  reject(empty.game, 'none_carried');
  assert.equal(empty.player.hand.mine, 0);
  assert.equal(empty.game.throwables.length, 0);
});

test('same-team non-owner cannot damage a teammate mine', () => {
  function shot(ownerId, teamId) {
    const { game, player } = world();
    const mine = plantMine(game, {
      ownerId,
      teamId,
      hp: 30,
      position: { x: 0, y: Y + 0.9, z: 0 },
    });
    game.projectiles.push({
      id: game.nextId++,
      age: 0,
      weaponId: 'chaingun',
      position: { x: -2, y: Y + 0.9, z: 0 },
      velocity: { x: 425, y: 0, z: 0 },
      aim: { x: 1, y: 0, z: 0 },
      shooterVelocity: { x: 0, y: 0, z: 0 },
      ownerId: 'player',
      teamId: 'home',
    });
    step(game, player);
    return { game, mine };
  }

  const hostile = shot('raider', 'raiders');
  assert.equal(hostile.mine.hp, 20);
  assert.equal(hostile.game.throwables.includes(hostile.mine), true);
  assert.equal(hostile.game.projectiles.length, 0);

  const friend = shot('ally', 'home');
  assert.equal(friend.mine.hp, 30);
  assert.equal(friend.game.throwables.includes(friend.mine), true);
  assert.equal(friend.game.projectiles.length, 0);
});
