/**
 * Hand grenade and mine behaviour against the Tribes 1 values
 * (owner decision, 4 December 2026: emulate Tribes 1).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { THROWABLES } from '../public/weapons.js';
import { createGame, spawnPlayer } from '../public/game.js';
import { throwStrength, throwVelocity } from '../public/throwables.js';
import { Y, actor, place, step } from './fixtures/mines.mjs';

const tap = (item) => ({ [`${item}Pressed`]: true, [`${item}Released`]: true, [`${item}Held`]: false });

function world() {
  const game = createGame();
  const player = spawnPlayer('light');
  place(player, 0, Y, 0);
  game.solids = [{ id: 'floor', y: Y }];
  game.targets = [];
  return { game, player };
}

/** Hold `hold` ticks after the press, then release. Returns the thrown event. */
function charged(item, hold, extra = {}) {
  const { game, player } = world();
  const type = item === 'mine' ? 'mine_thrown' : 'hand_grenade_thrown';
  if (hold === 0) {
    step(game, player, { ...tap(item), ...extra });
  } else {
    step(game, player, { [`${item}Pressed`]: true, [`${item}Held`]: true, ...extra });
    if (hold > 1) step(game, player, { [`${item}Held`]: true, ...extra }, hold - 1);
    step(game, player, { [`${item}Released`]: true, ...extra });
  }
  const thrown = game.events.find((event) => event.type === type);
  assert.ok(thrown, type);
  return { game, player, thrown };
}

const speed = (v) => Math.hypot(v.x, v.y, v.z);
const elevation = (v) => Math.atan2(v.y, Math.hypot(v.x, v.z));

test('charge maps a 0–1 s hold onto strength 0.3–1: grenade 9–30 m/s, mine 4.5–15 m/s', () => {
  assert.equal(throwStrength(0), 0.3);
  assert.ok(Math.abs(throwStrength(60) - 0.65) < 1e-12);
  assert.equal(throwStrength(120), 1);
  assert.equal(throwStrength(500), 1);
  for (const [hold, grenade, mine] of [[0, 9, 4.5], [60, 19.5, 9.75], [120, 30, 15], [240, 30, 15]]) {
    const g = charged('grenade', hold).thrown;
    const m = charged('mine', hold).thrown;
    assert.ok(Math.abs(speed(g.velocity) - grenade) < 1e-9, `grenade ${hold}: ${speed(g.velocity)}`);
    assert.ok(Math.abs(speed(m.velocity) - mine) < 1e-9, `mine ${hold}: ${speed(m.velocity)}`);
    assert.ok(Math.abs(m.strength - throwStrength(hold)) < 1e-12);
  }
});

test('the throw lofts the view pitch upward by 0.5·cos(pitch) radians and adds the full carrier velocity', () => {
  for (const pitch of [0, -0.6, 0.8, 1.45]) {
    const { thrown } = charged('grenade', 0, { pitch });
    const expected = Math.min(Math.PI / 2, pitch + 0.5 * Math.cos(pitch));
    assert.ok(Math.abs(elevation(thrown.velocity) - expected) < 1e-9, `pitch ${pitch}`);
  }
  const moving = throwVelocity(THROWABLES.mine, 1, 0, 0, { x: 3, y: 4, z: -5 });
  const still = throwVelocity(THROWABLES.mine, 1, 0, 0, null);
  assert.ok(Math.abs(moving.x - still.x - 3) < 1e-9);
  assert.ok(Math.abs(moving.y - still.y - 4) < 1e-9);
  assert.ok(Math.abs(moving.z - still.z + 5) < 1e-9);
});

test('grenade and mine share the 0.5 s throw cooldown', () => {
  const { game, player } = world();
  step(game, player, tap('grenade'));
  const thrownAt = game.tick;
  assert.equal(player.throwReadyTick, thrownAt + 60);
  step(game, player, {}, 58);
  step(game, player, tap('mine'));
  assert.equal(game.tick, thrownAt + 59);
  const refused = game.events.filter((event) => event.type === 'throw_rejected');
  assert.equal(refused.length, 1);
  assert.equal(refused[0].reason, 'not_ready');
  assert.equal(player.hand.mine, THROWABLES.pools.mine.light);
  step(game, player, tap('mine'));
  assert.equal(game.tick, thrownAt + 60);
  assert.ok(game.events.some((event) => event.type === 'mine_thrown'));
  assert.equal(player.hand.mine, THROWABLES.pools.mine.light - 1);
  const grenades = player.hand.handGrenade;
  step(game, player, tap('grenade'));
  assert.equal(game.events.some((event) => event.type === 'hand_grenade_thrown'), false);
  assert.equal(player.hand.handGrenade, grenades);
});

test('a mine charge and a grenade charge cannot overlap', () => {
  const { game, player } = world();
  step(game, player, { minePressed: true, mineHeld: true });
  assert.equal(player.throwCharge.item, 'mine');
  step(game, player, { mineHeld: true, grenadePressed: true, grenadeHeld: true });
  assert.equal(player.throwCharge.item, 'mine');
  assert.equal(game.events.filter((event) => event.type === 'throw_rejected')[0].reason, 'busy_throwing');
  step(game, player, { mineHeld: false });
  assert.equal(player.throwCharge, null);
  assert.equal(player.hand.mine, THROWABLES.pools.mine.light);
  assert.equal(game.throwables.length, 0);
});

test('a thrown mine arms 1 s after it comes to rest, then its own owner sets it off', () => {
  const { game, player } = world();
  step(game, player, { ...tap('mine'), pitch: -0.6 });
  const mine = game.throwables.find((item) => item.kind === 'mine');
  assert.ok(mine);
  // Walk away so the owner is not standing on it when it arms.
  place(player, 40, Y, 0);
  let restedAt = null;
  let armedAt = null;
  for (let i = 0; i < 600 && armedAt == null; i++) {
    step(game, player);
    if (restedAt == null && mine.state === 'settling') restedAt = game.tick;
    if (game.events.some((event) => event.type === 'mine_armed')) armedAt = game.tick;
  }
  assert.ok(restedAt != null, 'mine came to rest');
  assert.equal(armedAt - restedAt, THROWABLES.mine.settleTicks - 1);
  assert.equal(mine.state, 'armed');
  // A long wait does not expire it.
  step(game, player, {}, 1500);
  assert.equal(game.throwables.includes(mine), true);
  // The owner walks onto it: Tribes had no owner or team check.
  place(player, mine.position.x + 1, Y, mine.position.z);
  step(game, player);
  const triggered = game.events.filter((event) => event.type === 'mine_triggered');
  assert.equal(triggered.length, 1);
  assert.equal(triggered[0].actorId, 'player');
  const hurt = game.events.find((event) => event.type === 'damage_applied' && event.self === true);
  assert.ok(hurt && hurt.hpDamage > 0, 'the owner takes the blast');
  assert.equal(game.throwables.includes(mine), false);
});

test('mine-disc: a disc shot into a thrown mine sets it off for a combined blast', () => {
  const { game, player } = world();
  step(game, player, { ...tap('mine'), pitch: -0.6 });
  const mine = game.throwables.find((item) => item.kind === 'mine');
  place(player, 40, Y, 0);
  for (let i = 0; i < 400 && mine.state !== 'armed'; i++) step(game, player);
  assert.equal(mine.state, 'armed');
  const victim = actor({
    id: 'raider', teamId: 'raiders', hp: 500,
    position: { x: mine.position.x, y: Y, z: mine.position.z + 3.2 },
  });
  game.actors = [victim];
  step(game, player);
  assert.equal(game.throwables.includes(mine), true, 'the victim stands outside the trigger radius');
  const from = { x: mine.position.x - 4, y: Y + 1, z: mine.position.z };
  const to = mine.position;
  const span = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
  game.projectiles.push({
    id: game.nextId++,
    age: 0,
    weaponId: 'disc',
    position: from,
    aim: { x: (to.x - from.x) / span, y: (to.y - from.y) / span, z: (to.z - from.z) / span },
    shooterVelocity: { x: 0, y: 0, z: 0 },
    ownerId: 'player',
    teamId: null,
  });
  for (let i = 0; i < 30 && game.throwables.includes(mine); i++) step(game, player);
  assert.equal(game.throwables.includes(mine), false);
  const blows = game.events.filter((event) => event.type === 'damage_applied' && event.targetId === 'raider');
  assert.equal(blows.length, 2, 'disc blast plus mine blast');
  assert.equal(blows[0].causeExplosionId, null);
  assert.equal(blows[1].causeExplosionId, blows[0].explosionId);
  assert.equal(blows[1].itemId, 'mine');
  assert.ok(500 - victim.hp > blows[0].hpDamage, 'the mine adds to the disc');
});
