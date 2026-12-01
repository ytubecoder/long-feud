import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlayer, stepPlayer, FIXED_DT, ARMOURS } from '../public/physics.js';
import { createGame } from '../public/game.js';
import { endCombatTick, explodeDisc, sweepProjectile } from '../public/combat.js';
import { capsuleObstructed } from '../public/collision.js';
import { allSolids, layoutById, servicePositions } from '../public/world-layout.js';
import { ENEMY, HOME, heightAt } from '../public/terrain.js';
import { WEAPONS } from '../public/weapons.js';

const DT = FIXED_DT;

function feetY(x, z) {
  return heightAt(x, z) + 0.035;
}

test('bay solid blocks walking: every suit stops at the side wall and never ends inside it', () => {
  const pier = layoutById('home').solids.find((solid) => solid.id === 'home-pier-west');
  for (const suit of ['light', 'medium', 'heavy']) {
    const radius = ARMOURS[suit].capsuleRadius;
    const player = createPlayer(suit);
    player.position = { x: pier.min.x - radius - 0.35, y: feetY(pier.min.x - 1, -18), z: -18 };
    player.velocity = { x: 0, y: 0, z: 0 };
    player.grounded = true;
    let penetrated = false;
    for (let i = 0; i < 180; i++) {
      stepPlayer(player, { forward: 1, right: 0, yaw: -Math.PI / 2, ski: false, jet: false }, DT);
      if (capsuleObstructed(player.position, suit)) penetrated = true;
    }
    assert.equal(penetrated, false, suit);
    assert.ok(player.position.x <= pier.min.x - radius + 0.02, `${suit} x ${player.position.x}`);
    assert.ok(player.position.x > pier.min.x - radius - 0.2, `${suit} never reached the wall`);
  }
});

test('bay roof supports a player: landing rests at roof height and walking off falls', () => {
  const roof = layoutById('home').solids.find((solid) => solid.role === 'roof');
  const player = createPlayer('medium');
  const x = (roof.min.x + roof.max.x) / 2;
  const z = (roof.min.z + roof.max.z) / 2;
  player.position = { x, y: roof.max.y + 4, z };
  player.velocity = { x: 0, y: 0, z: 0 };
  player.grounded = false;
  for (let i = 0; i < 360 && player.position.y > roof.max.y + 0.03; i++) {
    stepPlayer(player, { forward: 0, ski: false, jet: false }, DT);
  }
  assert.ok(Math.abs(player.position.y - roof.max.y) < 0.03, player.position.y);
  assert.equal(player.grounded, true);
  const rested = player.position.y;
  for (let i = 0; i < 240; i++) {
    stepPlayer(player, { forward: 1, yaw: -Math.PI / 2, ski: false, jet: false }, DT);
  }
  assert.ok(player.position.x > roof.max.x, 'walked off the east edge');
  assert.ok(player.position.y < rested - 1, player.position.y);
});

test('capsules fit the service volume at every corner and the centre of both bays', () => {
  for (const base of ['home', 'enemy']) {
    for (const suit of ['light', 'medium', 'heavy']) {
      for (const spot of servicePositions(base)) {
        const position = { x: spot.x, y: heightAt(spot.x, spot.z), z: spot.z };
        assert.equal(capsuleObstructed(position, suit), false, `${base} ${suit} ${spot.x},${spot.z}`);
      }
    }
  }
});

test('through lane clear: no solid intersects abs(z) <= 10 within 60 m of either base', () => {
  for (const base of [HOME, ENEMY]) {
    for (const solid of allSolids()) {
      const lane = solid.max.z > -10 && solid.min.z < 10
        && solid.max.x > base.x - 60 && solid.min.x < base.x + 60;
      assert.equal(lane, false, solid.id);
    }
  }
});

test('projectile vs solid: disc, chaingun, grenade and mortar stop at a bay wall with no 425 m/s tunnel', () => {
  const game = createGame();
  const pier = layoutById('home').solids.find((solid) => solid.id === 'home-pier-west');
  const y = (pier.min.y + pier.max.y) / 2;
  const from = { x: pier.min.x - 0.02, y, z: -18 };
  const to = { x: from.x + 425 * DT, y, z: -18 };
  assert.ok(to.x > pier.max.x, 'an unstopped 425 m/s step would exit the far face');
  for (const weaponId of ['disc', 'chaingun', 'grenade', 'mortar']) {
    const hit = sweepProjectile(from, to, WEAPONS[weaponId].radius, { solids: game.solids, targets: [] });
    assert.ok(hit, weaponId);
    assert.ok(hit.point.x <= pier.min.x + 1e-4, `${weaponId} point ${hit.point.x}`);
    assert.ok(hit.point.x > pier.min.x - 0.05, weaponId);
    assert.ok(hit.point.x < pier.max.x, weaponId);
  }

  const player = createPlayer('light');
  player.position = { x: 0, y: 240, z: 0 };
  function launch(weaponId, age) {
    const shot = createGame();
    shot.projectiles.push({
      id: 1, weaponId, age, resting: false, armed: age >= WEAPONS[weaponId].armingDelay,
      position: { x: pier.min.x - 0.4, y, z: -18 },
      velocity: { x: 425, y: 0, z: 0 },
      aim: { x: 1, y: 0, z: 0 },
      shooterVelocity: { x: 0, y: 0, z: 0 },
      ownerId: 'player',
    });
    endCombatTick(shot, player, DT, { start: player.position, end: player.position });
    return shot;
  }

  const disc = launch('disc', 0);
  const discImpact = disc.events.find((event) => event.type === 'impact');
  assert.ok(discImpact);
  assert.ok(discImpact.position.x <= pier.min.x + 0.05);
  assert.equal(disc.projectiles.length, 0);

  const chain = launch('chaingun', 0);
  const chainImpact = chain.events.find((event) => event.type === 'impact');
  assert.ok(chainImpact);
  assert.ok(chainImpact.position.x <= pier.min.x + 1e-4);
  assert.equal(chain.projectiles.length, 0);

  const early = launch('grenade', 0.2);
  assert.equal(early.events.some((event) => event.type === 'projectile_detonated'), false);
  assert.ok(early.events.some((event) => event.type === 'projectile_bounced'));
  assert.equal(early.projectiles.length, 1);
  assert.ok(early.projectiles[0].position.x < pier.min.x);
  assert.ok(early.projectiles[0].velocity.x < 0);

  const late = launch('grenade', 1.2);
  assert.ok(late.events.some((event) => event.type === 'projectile_detonated'));
  assert.equal(late.projectiles.length, 0);
  const blast = late.events.find((event) => event.type === 'projectile_detonated');
  assert.ok(blast.position.x < pier.max.x);
  assert.ok(blast.position.x <= pier.min.x + 0.25);

  const shell = launch('mortar', 0.2);
  assert.equal(shell.projectiles.length, 1);
  assert.ok(shell.projectiles[0].position.x < pier.min.x);
  assert.equal(shell.events.some((event) => event.type === 'projectile_detonated'), false);
});

test('wall blocks blast: a bay wall stops damage and impulse that the same offset deals in the open', () => {
  const pier = layoutById('home').solids.find((solid) => solid.id === 'home-pier-west');
  const y = pier.min.y + 2;
  const covered = createPlayer('light');
  covered.position = { x: pier.min.x - 2, y, z: -18 };
  covered.velocity = { x: 0, y: 0, z: 0 };
  const origin = { x: pier.max.x + 1, y: y + 0.9, z: -18 };
  const blocked = createGame();
  blocked.targets = [];
  explodeDisc(blocked, covered, origin, { x: 0, y: 1, z: 0 });
  assert.equal(covered.hp, 100);
  assert.deepEqual(covered.velocity, { x: 0, y: 0, z: 0 });
  assert.equal(blocked.events.some((event) => event.type === 'damage_applied' && event.kind === 'player'), false);
  assert.equal(blocked.events.some((event) => event.type === 'impulse_applied'), false);

  const open = createPlayer('light');
  open.position = { x: 0, y: 90, z: 0 };
  open.velocity = { x: 0, y: 0, z: 0 };
  const shift = origin.x - covered.position.x;
  const openGame = createGame();
  openGame.targets = [];
  explodeDisc(openGame, open, { x: open.position.x + shift, y: 90.9, z: 0 }, { x: 0, y: 1, z: 0 });
  assert.ok(open.hp < 100);
  assert.ok(Math.hypot(open.velocity.x, open.velocity.y, open.velocity.z) > 0);
});
