import test from 'node:test';
import assert from 'node:assert/strict';
import { rechargeRate } from '../public/resources.js';
import { SUITS, WEAPONS } from '../public/weapons.js';
import { DT, eyeHeightOf, fresh, loft, makeActor, play, simulate } from './fixtures/arsenal.mjs';

const BLASTER = WEAPONS.blaster;

function held(extra = {}) {
  return { fire: true, jet: false, yaw: 0, pitch: Math.PI / 2, forward: 0, right: 0, ski: false, ...extra };
}

test('blaster shot debits 0.08 energy and spawns one bolt', () => {
  assert.equal(BLASTER.released, false);
  assert.equal(BLASTER.energyPerShot, 0.08);
  const { game, player } = fresh('light', 'blaster');
  loft(player);
  player.energy = 1;
  const events = simulate(game, player, held(), 1);
  const recharge = rechargeRate(SUITS.light, player.pack) * DT;
  assert.ok(Math.abs(player.energy - (0.92 + recharge)) <= 1e-9, `energy ${player.energy}`);
  const bolts = game.projectiles.filter((projectile) => projectile.itemId === 'blaster');
  assert.equal(bolts.length, 1);
  assert.equal(events.filter((event) => event.type === 'weapon_fired').length, 1);
  assert.equal(events.find((event) => event.type === 'weapon_fired').energySpent, 0.08);
});

test('blaster refuses below 0.08 without debit', () => {
  const { game, player } = fresh('light', 'blaster');
  loft(player);
  player.energy = 0.0799;
  const first = simulate(game, player, held(), 1);
  const recharge = rechargeRate(SUITS.light, player.pack) * DT;
  assert.equal(game.projectiles.length, 0);
  assert.ok(Math.abs(player.energy - (0.0799 + recharge)) <= 1e-9, `energy ${player.energy}`);
  assert.equal(first.filter((event) => event.type === 'shot_rejected' && event.reason === 'insufficient_energy').length, 1);
  const rest = simulate(game, player, held(), 119);
  const rejected = [...first, ...rest].filter((event) => event.type === 'shot_rejected');
  assert.ok(rejected.length <= 2, `rejections ${rejected.length}`);
});

test('blaster at exactly 0.08 fires and leaves zero', () => {
  const { game, player } = fresh('light', 'blaster');
  loft(player);
  player.energy = 0.08;
  play(game, player, held(), 1);
  assert.ok(Math.abs(player.energy) <= 1e-9, `energy ${player.energy}`);
  assert.ok(player.energy >= 0);
  assert.equal(game.projectiles.filter((projectile) => projectile.itemId === 'blaster').length, 1);
});

test('held blaster repeats every 36 ticks', () => {
  const { game, player } = fresh('light', 'blaster');
  loft(player);
  player.energy = 1;
  const events = simulate(game, player, held(), 120);
  const shots = events.filter((event) => event.type === 'weapon_fired').map((event) => event.loop);
  assert.deepEqual(shots, [0, 36, 72, 108]);
});

test('blaster hit deals 20 HP to a hostile and 0 to a friendly', () => {
  function shoot(teamId) {
    const { game, player } = fresh('light', 'blaster');
    loft(player);
    const eye = eyeHeightOf(player);
    const actor = makeActor(teamId === 'home' ? 'friend' : 'foe', {
      teamId,
      position: {
        x: player.position.x + 0.16,
        y: player.position.y + eye - 0.15 - 0.9,
        z: player.position.z - 2,
      },
    });
    game.actors = [actor];
    const events = simulate(game, player, held({ yaw: 0, pitch: 0 }), 2);
    return { actor, events, left: game.projectiles.length };
  }
  const hostile = shoot('enemy');
  assert.equal(hostile.actor.hp, 80);
  assert.equal(hostile.left, 0);
  assert.ok(hostile.events.some((event) => event.type === 'damage_applied' && event.itemId === 'blaster' && event.hpDamage === 20));
  const friendly = shoot('home');
  assert.equal(friendly.actor.hp, 100);
  assert.equal(friendly.left, 0);
  assert.equal(friendly.events.filter((event) => event.type === 'damage_applied').length, 0);
  assert.ok(friendly.events.some((event) => event.type === 'impact' && event.damage === 0));
});

test('blaster inherits half the shooter velocity', () => {
  const { game, player } = fresh('light', 'blaster');
  loft(player);
  player.velocity = { x: 10, y: 0, z: 0 };
  play(game, player, held({ pitch: 0, yaw: 0 }), 1);
  const bolt = game.projectiles.find((projectile) => projectile.itemId === 'blaster');
  assert.ok(bolt);
  assert.ok(Math.abs(bolt.velocity.x - 5) <= 1e-9);
  assert.ok(Math.abs(bolt.velocity.y - 0) <= 1e-9);
  assert.ok(Math.abs(bolt.velocity.z - (-200)) <= 1e-9);
});

test('blaster bolt cannot tunnel through a 0.2 m wall at 200 m/s', () => {
  const { game, player } = fresh('light', 'blaster');
  loft(player);
  const nearFace = player.position.z - 3;
  game.solids = [{
    id: 'wall',
    min: { x: player.position.x - 4, y: player.position.y - 5, z: nearFace - 0.2 },
    max: { x: player.position.x + 4, y: player.position.y + 5, z: nearFace },
  }];
  const behind = {
    id: 'behind',
    position: { x: player.position.x + 0.16, y: player.position.y + 1.55, z: player.position.z - 6 },
    radius: 0.5, hp: 100, maxHp: 100, respawn: 0, kind: 'practice', teamId: null,
  };
  game.targets = [behind];
  const events = simulate(game, player, held({ pitch: 0, yaw: 0 }), 5);
  const impact = events.find((event) => event.type === 'impact' && event.itemId === 'blaster');
  assert.ok(impact, 'expected an impact on the wall');
  assert.ok(Math.abs(impact.position.z - nearFace) <= 1e-4, `z ${impact.position.z}`);
  assert.ok(Math.abs(impact.position.x - (player.position.x + 0.16)) <= 0.05);
  assert.equal(behind.hp, 100);
  assert.equal(game.projectiles.length, 0);
});

test('blaster bolt expires after 240 ticks without damage', () => {
  const { game, player } = fresh('light', 'blaster');
  loft(player);
  const events = [];
  for (let i = 0; i < 240; i++) {
    events.push(...simulate(game, player, held({ fire: i === 0 }), 1));
  }
  const expired = events.filter((event) => event.type === 'projectile_expired');
  assert.equal(expired.length, 1);
  assert.equal(expired[0].tick, 240);
  assert.equal(events.filter((event) => event.type === 'damage_applied').length, 0);
  assert.equal(game.projectiles.length, 0);
});

test('atomic shot is paid before jets', () => {
  const { game, player } = fresh('light', 'blaster');
  loft(player);
  player.energy = 0.08;
  const events = simulate(game, player, held({ jet: true }), 1);
  assert.equal(events.filter((event) => event.type === 'weapon_fired').length, 1);
  assert.equal(game.jetFraction, 0);
  assert.equal(player.jetting, false);
  assert.ok(Math.abs(player.energy) <= 1e-9);
});

test('blaster firing does not block recharge', () => {
  function energyAfter(fire) {
    const { game, player } = fresh('light', 'blaster');
    loft(player);
    player.energy = 0.5;
    simulate(game, player, held({ fire, pitch: Math.PI / 2 }), 36);
    return player.energy;
  }
  const idle = energyAfter(false);
  const firing = energyAfter(true);
  assert.ok(Math.abs(idle - (firing + 0.08)) <= 1e-9, `idle ${idle} firing ${firing}`);
});
