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

test('a mine that never rests never expires (Tribes 1: no lifetime)', () => {
  // Superseded: an unsettled mine used to fizzle 10 s after the throw.
  const { game, player } = world();
  game.solids = [];
  const mine = plantMine(game, {
    state: 'thrown',
    settleTicks: 0,
    spawnTick: 0,
    velocity: { x: 0, y: 0, z: 0 },
    position: { x: 0, y: 8000, z: 0 },
    supportNormal: null,
  });
  for (let i = 0; i < 1800; i++) {
    step(game, player);
    assert.equal(game.events.some((event) => event.type === 'mine_fizzled'), false);
  }
  assert.equal(game.throwables.includes(mine), true);
  assert.notEqual(mine.state, 'armed');
});
test('an armed mine within 1 m of another mine sets both off (Tribes 1)', () => {
  // Superseded: the newer mine used to fizzle quietly when it armed near another.
  const { game, player } = world();
  const first = plantMine(game, {
    state: 'armed',
    position: { x: 0, y: Y + 0.15, z: 0 },
  });
  const second = plantMine(game, {
    state: 'settling',
    settleTicks: 60,
    position: { x: 0.8, y: Y + 0.15, z: 0 },
  });
  step(game, player);
  assert.equal(game.throwables.includes(first), false);
  assert.equal(game.throwables.includes(second), false);
  const blasts = game.events.filter((event) => event.type === 'throwable_detonated' && event.kind === 'mine');
  assert.equal(blasts.length, 2);
  assert.equal(blasts[0].id, first.id);
  assert.equal(blasts[1].causeExplosionId, blasts[0].explosionId);
  assert.equal(game.events.some((event) => event.type === 'mine_fizzled'), false);
});
test('any player within 2.5 m triggers an armed mine: hostile, friend and owner (Tribes 1)', () => {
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

  // Superseded: the owner and same-team players used to be ignored.
  const owner = world();
  place(owner.player, 2.7, Y, 0);
  const ownMine = armedMine(owner.game);
  assert.ok(surfaceGap(owner.player, ownMine.position) <= THROWABLES.mine.triggerRadius);
  const hpBefore = owner.player.hp;
  step(owner.game, owner.player);
  const own = owner.game.events.filter((event) => event.type === 'mine_triggered');
  assert.equal(own.length, 1);
  assert.equal(own[0].actorId, 'player');
  assert.ok(owner.player.hp < hpBefore, 'your own mine hurts you');

  const friend = world();
  const friendMine = armedMine(friend.game);
  const ally = actor({
    id: 'friend',
    teamId: 'home',
    position: { x: 0, y: Y, z: 0 },
  });
  friend.game.actors = [ally];
  step(friend.game, friend.player);
  const allied = friend.game.events.filter((event) => event.type === 'mine_triggered');
  assert.equal(allied.length, 1);
  assert.equal(allied[0].actorId, 'friend');
  assert.equal(friend.game.throwables.includes(friendMine), false);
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
  const tap = { minePressed: true, mineReleased: true };

  const blocked = world();
  place(blocked.player, 0, Y, 0);
  blocked.game.solids = [faceWall(blocked.player, 1.7, -Math.PI / 2, 0, 0.05)];
  step(blocked.game, blocked.player, tap);
  reject(blocked.game, 'blocked');
  assert.equal(blocked.player.hand.mine, pool);
  assert.equal(blocked.game.throwables.length, 0);

  const locked = world();
  locked.player.throwReadyTick = 50;
  step(locked.game, locked.player, tap);
  reject(locked.game, 'not_ready');
  assert.equal(locked.player.hand.mine, pool);
  assert.equal(locked.game.throwables.length, 0);

  const empty = world();
  empty.player.hand.mine = 0;
  step(empty.game, empty.player, tap);
  reject(empty.game, 'none_carried');
  assert.equal(empty.player.hand.mine, 0);
  assert.equal(empty.game.throwables.length, 0);
});

test('a fourth live mine removes the owner\'s oldest quietly', () => {
  // Superseded: the fourth throw used to be refused with owner_cap.
  const capped = world();
  const planted = [];
  for (let i = 0; i < 3; i++) {
    planted.push(plantMine(capped.game, {
      ownerId: 'player',
      position: { x: 10 + 3 * i, y: Y + 1, z: 8 },
    }));
  }
  step(capped.game, capped.player, { minePressed: true, mineReleased: true });
  assert.equal(capped.game.events.some((event) => event.type === 'throw_rejected'), false);
  assert.equal(capped.player.hand.mine, THROWABLES.pools.mine.light - 1);
  const mines = capped.game.throwables.filter((item) => item.kind === 'mine');
  assert.equal(mines.length, 3);
  assert.equal(mines.includes(planted[0]), false);
  const removed = capped.game.events.filter((event) => event.type === 'mine_fizzled');
  assert.equal(removed.length, 1);
  assert.equal(removed[0].reason, 'replaced');
  assert.equal(capped.game.events.some((event) => event.type === 'throwable_detonated'), false);
});
test('direct hits from anyone wear a mine down and 25 HP of hits sets it off', () => {
  // Superseded: friendly shots used to do nothing to a teammate's mine (durability 30).
  function shot(ownerId, teamId, hp = THROWABLES.mine.durability) {
    const { game, player } = world();
    const mine = plantMine(game, {
      ownerId,
      teamId,
      hp,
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
  assert.equal(hostile.mine.hp, 15);
  assert.equal(hostile.game.throwables.includes(hostile.mine), true);
  assert.equal(hostile.game.projectiles.length, 0);

  const friend = shot('ally', 'home');
  assert.equal(friend.mine.hp, 15);
  assert.equal(friend.game.throwables.includes(friend.mine), true);

  const worn = shot('player', 'home', 5);
  assert.equal(worn.game.throwables.includes(worn.mine), false);
  assert.equal(worn.game.events.filter((event) => event.type === 'throwable_detonated' && event.kind === 'mine').length, 1);
});
