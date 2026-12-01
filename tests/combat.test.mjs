import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlayer, stepPlayer, FIXED_DT, ARMOURS } from '../public/physics.js';
import { createGame, stepGame, stepSimulation, clearAttempt, flagPosition } from '../public/game.js';
import {
  aimFromAngles, blastPolicy, cameraRight, capsuleOf, discAxialDistance, discAxialSpeed,
  discEndPosition, discVelocity, explodeDisc,
} from '../public/combat.js';
import { HOME, HOME_FLAG, heightAt } from '../public/terrain.js';
import { SUITS } from '../public/weapons.js';

const DT = FIXED_DT;
const still = { fire: false, ski: false, jet: false, jumpPressed: false, forward: 0, right: 0, yaw: -Math.PI / 2, pitch: 0 };

function run(player, input, seconds) {
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    stepPlayer(player, typeof input === 'function' ? input(i) : input, DT);
  }
}

function exposure(surfaceDistance, suitId = 'light') {
  const player = createPlayer(suitId);
  player.position.y += 40;
  player.grounded = false;
  const capsule = capsuleOf(player);
  const centre = {
    x: (capsule.a.x + capsule.b.x) / 2,
    y: (capsule.a.y + capsule.b.y) / 2,
    z: (capsule.a.z + capsule.b.z) / 2,
  };
  const origin = { x: centre.x + capsule.radius + surfaceDistance, y: centre.y, z: centre.z };
  const game = createGame();
  game.targets = [];
  const result = explodeDisc(game, player, origin, { x: 1, y: 0, z: 0 });
  const self = result.results.find((row) => row.kind === 'player');
  return {
    player, self,
    speed: Math.hypot(player.velocity.x, player.velocity.y, player.velocity.z),
    raw: self.raw,
  };
}

test('disc jump spends one disc and health and leaves the ground without jump or jet', () => {
  function jump() {
    const game = createGame();
    const player = createPlayer('light');
    player.energy = 0;
    const aim = { ...still, pitch: -1.05 };
    let blast = null;
    let next = null;
    let landing = null;
    let leftGround = false;
    let opened = null;
    for (let i = 0; i < 120 * 4; i++) {
      const energyBefore = player.energy;
      stepSimulation(game, player, { ...aim, fire: i === 0 }, DT);
      if (i === 0) opened = { energyBefore, energyAfter: player.energy, ammo: player.ammo.disc };
      const damage = game.events.find((event) => event.type === 'damage_applied' && event.kind === 'player');
      const impulse = game.events.find((event) => event.type === 'impulse_applied');
      if (damage && !blast) {
        blast = {
          hp: player.hp,
          raw: damage.rawDamage,
          impulse: { ...impulse.impulse },
          velocity: { ...player.velocity },
          ammo: player.ammo.disc,
          grounded: player.grounded,
        };
      } else if (blast && !next) {
        next = { velocity: { ...player.velocity }, grounded: player.grounded };
      }
      if (blast && !player.grounded) leftGround = true;
      if (leftGround && player.grounded) {
        landing = { x: player.position.x, y: player.position.y, z: player.position.z, velocity: { ...player.velocity } };
        break;
      }
    }
    return { blast, next, landing, opened, leftGround };
  }

  const first = jump();
  const second = jump();
  assert.equal(first.opened.energyBefore, 0);
  assert.ok(Math.abs(first.opened.energyAfter - 0.21 * DT) < 1e-12);
  assert.equal(first.opened.ammo, 14);
  assert.ok(first.blast.hp < 100 && first.blast.hp > 0);
  assert.equal(first.blast.ammo, 14);
  assert.equal(first.blast.grounded, false);
  assert.ok(first.blast.velocity.y > 1);
  assert.ok(Math.hypot(first.blast.velocity.x, first.blast.velocity.y, first.blast.velocity.z) > 5);
  assert.equal(first.leftGround, true);
  assert.ok(Math.hypot(first.next.velocity.x, first.next.velocity.y, first.next.velocity.z) > 5);
  assert.equal(first.landing.velocity.x, 0);
  assert.equal(first.landing.velocity.y, 0);
  assert.equal(first.landing.velocity.z, 0);
  assert.deepEqual(second.blast, first.blast);
  assert.deepEqual(second.next, first.next);
  assert.deepEqual(second.landing, first.landing);
});

test('closer exposed blast deals strictly more damage and impulse than a farther one', () => {
  const near = exposure(0);
  const mid = exposure(3.75);
  const far = exposure(4);
  const edge = exposure(7.5);
  const beyond = exposure(8);
  assert.ok(Math.abs(near.raw - 75) < 1e-9);
  assert.ok(Math.abs(near.speed - 16) < 1e-9);
  assert.equal(near.self.coverage, 1);
  assert.ok(Math.abs(mid.raw - 37.5) < 1e-9);
  assert.ok(Math.abs(mid.speed - 8) < 1e-9);
  assert.ok(near.raw > mid.raw && near.speed > mid.speed);
  assert.ok(mid.raw > far.raw && mid.speed > far.speed);
  assert.equal(edge.raw, 0);
  assert.equal(edge.speed, 0);
  assert.equal(edge.player.hp, 100);
  assert.equal(beyond.raw, 0);
  assert.equal(beyond.speed, 0);
  assert.equal(beyond.player.hp, 100);
});

test('medium and heavy blast impulse is the light impulse divided by suit mass', () => {
  const light = exposure(0, 'light');
  const medium = exposure(0, 'medium');
  const heavy = exposure(0, 'heavy');
  assert.ok(Math.abs(light.speed - 16) < 1e-9);
  assert.ok(Math.abs(medium.speed - 16 / 1.35) < 1e-9);
  assert.ok(Math.abs(heavy.speed - 16 / 1.8) < 1e-9);
  assert.equal(medium.self.coverage, 1);
  assert.equal(heavy.self.coverage, 1);
  assert.ok(Math.abs(medium.raw - 75) < 1e-9);
  assert.ok(Math.abs(heavy.raw - 75) < 1e-9);
  assert.equal(SUITS.medium.blastMass, 1.35);
  assert.equal(SUITS.heavy.blastMass, 1.8);
});

test('blast launch survives ski-off walking and landing still stops', () => {
  const launched = createPlayer('light');
  const game = createGame();
  game.targets = [];
  const origin = { x: launched.position.x + 1.1, y: launched.position.y + 0.02, z: launched.position.z };
  explodeDisc(game, launched, origin, { x: 0, y: 1, z: 0 });
  assert.ok(launched.velocity.y > 0.02);
  assert.equal(launched.grounded, false);
  const lifted = { ...launched.velocity };
  stepPlayer(launched, { ski: false, forward: 0, right: 0, yaw: 0 }, DT);
  assert.ok(Math.abs(launched.velocity.x - lifted.x) < 1e-9);
  assert.ok(Math.abs(launched.velocity.z - lifted.z) < 1e-9);
  assert.ok(launched.velocity.y > 0.02);
  assert.equal(launched.grounded, false);

  const flying = createPlayer('light');
  flying.position.y += 40;
  flying.grounded = false;
  flying.velocity = { x: 12, y: 4, z: -3 };
  stepPlayer(flying, { ski: true }, DT);
  const held = { ...flying.velocity };
  stepPlayer(flying, { ski: false, forward: 0, right: 0 }, DT);
  assert.equal(flying.velocity.x, held.x);
  assert.equal(flying.velocity.z, held.z);
  assert.ok(flying.velocity.y < held.y);
  assert.equal(flying.grounded, false);

  const landing = createPlayer('light');
  landing.position.y += 0.25;
  landing.grounded = false;
  landing.velocity = { x: 30, y: -20, z: 8 };
  for (let i = 0; i < 30 && !landing.grounded; i++) stepPlayer(landing, { ski: false, forward: 0, yaw: 0 }, DT);
  assert.equal(landing.grounded, true);
  assert.ok(Math.abs(landing.velocity.x) < 1e-8);
  assert.ok(Math.abs(landing.velocity.z) < 1e-8);
  assert.ok(Math.abs(landing.velocity.y) < 1e-8);
});

test('terrain between a blast and the player blocks damage and impulse', () => {
  function strike(origin) {
    const player = createPlayer('light');
    const game = createGame();
    game.targets = [];
    explodeDisc(game, player, origin, { x: 0, y: 1, z: 0 });
    const self = game.events.find((event) => event.type === 'damage_applied' && event.kind === 'player');
    return {
      hp: player.hp,
      speed: Math.hypot(player.velocity.x, player.velocity.y, player.velocity.z),
      raw: self?.rawDamage || 0,
    };
  }
  const player = createPlayer('light');
  const ground = heightAt(player.position.x, player.position.z);
  const buried = strike({ x: player.position.x + 3, y: ground - 1.5, z: player.position.z });
  const open = strike({ x: player.position.x + 3, y: ground + 2.2, z: player.position.z });
  assert.equal(buried.hp, 100);
  assert.equal(buried.speed, 0);
  assert.equal(buried.raw, 0);
  assert.ok(open.raw > 0);
  assert.ok(open.speed > 0);
  assert.ok(open.hp < 100);
});

test('one explosion applies one damage event per target', () => {
  assert.equal(blastPolicy({ teamId: 'home' }, { teamId: 'home' }, true), 'self');
  assert.equal(blastPolicy({ teamId: 'home' }, { teamId: 'home' }, false), 'friendly');
  assert.equal(blastPolicy({ teamId: 'home' }, { teamId: null }, false), 'hostile');

  const game = createGame();
  const player = createPlayer();
  player.position = { x: 0, y: 250, z: 40 };
  const target = game.targets[0];
  target.position = { x: 0, y: 250, z: 0 };
  target.hp = 100;
  target.respawn = 0;
  game.projectiles.push({
    id: 4, age: 0, weaponId: 'disc', position: { x: -4, y: 250, z: 0 },
    aim: { x: 1, y: 0, z: 0 }, shooterVelocity: { x: 0, y: 0, z: 0 },
  });
  stepGame(game, player, still, player.position, 1.7, DT);
  const practice = game.events.filter((event) => event.type === 'damage_applied' && event.kind === 'practice');
  assert.equal(practice.length, 1);
  assert.equal(practice[0].targetId, target.id);
  assert.ok(practice[0].rawDamage <= 75);
  assert.equal(target.hp, 100 - practice[0].hpDamage);
  assert.ok(target.hp >= 25);

  const direct = createGame();
  const body = createPlayer();
  body.position.y += 80;
  direct.targets = [];
  direct.projectiles.push({
    id: 5, age: 1, weaponId: 'disc',
    position: { x: body.position.x - 0.55, y: body.position.y + 0.9, z: body.position.z },
    aim: { x: 1, y: 0, z: 0 }, shooterVelocity: { x: 0, y: 0, z: 0 },
  });
  const before = body.hp;
  stepGame(direct, body, still, body.position, 1.7, DT);
  const hits = direct.events.filter((event) => event.type === 'damage_applied' && event.kind === 'player');
  assert.equal(hits.length, 1);
  assert.ok(hits[0].rawDamage > 0 && hits[0].rawDamage <= 75);
  assert.equal(body.hp, before - hits[0].hpDamage);
  assert.equal(direct.events.filter((event) => event.explosionId === hits[0].explosionId && event.type === 'damage_applied').length, 1);

  const friendly = createGame();
  const bystander = createPlayer();
  bystander.position.y += 200;
  friendly.targets = [{
    id: 'friend', position: { x: 0, y: 80, z: 0 }, radius: 1.2, hp: 100, maxHp: 100,
    respawn: 0, teamId: 'home', kind: 'practice',
  }];
  explodeDisc(friendly, bystander, { x: 1.2, y: 80, z: 0 }, { x: 1, y: 0, z: 0 });
  assert.equal(friendly.targets[0].hp, 100);
  assert.equal(friendly.events.filter((event) => event.targetId === 'friend').length, 0);
});

test('disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher', () => {
  const forward = aimFromAngles(-Math.PI / 2, 0);
  const ahead = aimFromAngles(0, 0);
  assert.ok(Math.abs(forward.x - 1) < 1e-12 && Math.abs(forward.z) < 1e-12);
  assert.ok(Math.abs(ahead.z + 1) < 1e-12 && Math.abs(ahead.x) < 1e-12);
  assert.ok(Math.abs(cameraRight(-Math.PI / 2).z - 1) < 1e-12);
  assert.ok(Math.abs(cameraRight(0).x - 1) < 1e-12);
  assert.equal(discAxialSpeed(0), 65);
  assert.equal(discAxialSpeed(2), 75);
  assert.equal(discAxialSpeed(4), 80);
  const sample = discVelocity({ age: 2, aim: { x: 1, y: 0, z: 0 }, shooterVelocity: { x: 4, y: -2, z: 8 } });
  assert.equal(sample.x, 77);
  assert.equal(sample.y, -1);
  assert.equal(sample.z, 4);

  const game = createGame();
  const player = createPlayer();
  player.position.y = 420;
  player.velocity = { x: 6, y: -2, z: 4 };
  const shooter = { ...player.velocity };
  const aim = { x: 0, y: 0, z: -1 };
  game.projectiles.push({
    id: 1, age: 0, weaponId: 'disc', position: { x: 0, y: 420, z: 0 },
    aim: { ...aim }, shooterVelocity: { ...shooter },
  });
  for (let i = 0; i < 120 * 4; i++) stepGame(game, player, still, player.position, 1.7, DT);
  const flown = game.projectiles[0];
  player.velocity = { x: 0, y: 0, z: 0 };
  assert.deepEqual(flown.shooterVelocity, shooter);
  const age = flown.age;
  const travelled = discAxialDistance(0, age);
  assert.ok(Math.abs(flown.position.x - shooter.x * 0.5 * age) < 1e-6);
  assert.ok(Math.abs(flown.position.y - (420 + shooter.y * 0.5 * age)) < 1e-6);
  assert.ok(Math.abs(flown.position.z - (aim.z * travelled + shooter.z * 0.5 * age)) < 1e-6);
  const velocity = discVelocity(flown);
  const axial = Math.min(65 + 5 * age, 80);
  assert.ok(Math.abs(velocity.x - shooter.x * 0.5) < 1e-9);
  assert.ok(Math.abs(velocity.y - shooter.y * 0.5) < 1e-9);
  assert.ok(Math.abs(velocity.z - (aim.z * axial + shooter.z * 0.5)) < 1e-9);
  assert.equal(axial, 80);

  const expiry = createGame();
  const aloft = createPlayer();
  expiry.projectiles.push({
    id: 2, age: 6.5 - DT / 2, weaponId: 'disc', position: { x: 0, y: 400, z: 0 },
    aim: { x: 1, y: 0, z: 0 }, shooterVelocity: { x: 0, y: 0, z: 0 },
  });
  stepGame(expiry, aloft, still, aloft.position, 1.7, DT);
  assert.equal(expiry.projectiles.length, 0);
  assert.equal(expiry.events.filter((event) => event.type === 'damage_applied' || event.type === 'impact').length, 0);
  assert.equal(expiry.events.filter((event) => event.type === 'projectile_expired').length, 1);

  const armed = createGame();
  const shooterBody = createPlayer();
  shooterBody.position.y += 300;
  const fires = [];
  for (let i = 0; i < 151; i++) {
    stepSimulation(armed, shooterBody, { ...still, pitch: 1.1, fire: true, ski: true }, DT);
    if (armed.events.some((event) => event.type === 'fire')) fires.push(i);
  }
  assert.deepEqual(fires, [0, 150]);
  assert.equal(shooterBody.ammo.disc, 13);
  assert.equal(armed.projectiles.length, 2);
  assert.equal(armed.events.filter((event) => event.type === 'damage_applied').length, 0);

  const empty = createGame();
  const dry = createPlayer();
  dry.ammo.disc = 0;
  dry.position.y += 300;
  let rejects = 0;
  for (let i = 0; i < 120; i++) {
    stepSimulation(empty, dry, { ...still, pitch: 1.1, fire: true, ski: true }, DT);
    rejects += empty.events.filter((event) => event.type === 'shot_rejected').length;
  }
  assert.equal(dry.ammo.disc, 0);
  assert.equal(empty.cooldown, 0);
  assert.equal(empty.projectiles.length, 0);
  assert.equal(empty.events.filter((event) => event.type === 'damage_applied').length, 0);
  assert.ok(rejects >= 1 && rejects <= 2);
});

test('a disc cannot pass through terrain or a practice target between ticks', () => {
  const game = createGame();
  const player = createPlayer();
  const x = HOME.x + 20;
  const ground = heightAt(x, HOME.z);
  const dropped = {
    id: 8, age: 0.4, weaponId: 'disc', position: { x, y: ground + 0.25, z: HOME.z },
    aim: { x: 0, y: -1, z: 0 }, shooterVelocity: { x: 0, y: 0, z: 0 },
  };
  const underground = discEndPosition(dropped, DT);
  assert.ok(underground.y < ground);
  game.projectiles.push(dropped);
  stepGame(game, player, still, player.position, 1.7, DT);
  assert.equal(game.projectiles.length, 0);
  assert.ok(game.events.some((event) => event.type === 'impact'));
  assert.equal(player.hp, 100);

  const graze = createGame();
  const witness = createPlayer();
  witness.position.y += 500;
  const travel = discAxialDistance(0, DT);
  const half = travel / 2;
  const lateral = 3.815;
  const reach = 3.7 + 0.12;
  assert.ok(Math.hypot(half, lateral) > reach);
  assert.ok(lateral < reach);
  const target = graze.targets[0];
  target.position = { x: 0, y: 500, z: 0 };
  target.hp = 100;
  target.respawn = 0;
  graze.projectiles.push({
    id: 9, age: 0, weaponId: 'disc', position: { x: -half, y: 500, z: lateral },
    aim: { x: 1, y: 0, z: 0 }, shooterVelocity: { x: 0, y: 0, z: 0 },
  });
  stepGame(graze, witness, still, witness.position, 1.7, DT);
  const damage = graze.events.filter((event) => event.type === 'damage_applied' && event.kind === 'practice');
  assert.equal(graze.projectiles.length, 0);
  assert.equal(damage.length, 1);
  assert.ok(target.hp < 100);
  assert.equal(graze.hits, 0);
});

test('default jet drain, recharge and trajectory match the normalised energy pool', () => {
  const expected = {
    light: { dy: 6.554166666666653, vx: 25, vy: 13, energy: 0.78 },
    medium: { dy: 5.041666666666664, vx: 20, vy: 10, energy: 0.75 },
    heavy: { dy: 3.5291666666666615, vx: 15, vy: 7, energy: 0.71 },
  };
  for (const id of Object.keys(expected)) {
    const player = createPlayer(id);
    const start = player.position.y;
    run(player, { jet: true, forward: 1, yaw: -Math.PI / 2, ski: false }, 1);
    const gold = expected[id];
    assert.ok(Math.abs(player.position.y - start - gold.dy) < 1e-9, id);
    assert.ok(Math.abs(player.velocity.x - gold.vx) < 1e-9, id);
    assert.ok(Math.abs(player.velocity.y - gold.vy) < 1e-9, id);
    assert.ok(Math.abs(player.energy - gold.energy) < 1e-9, id);
  }

  const resting = createPlayer('light');
  resting.energy = 0;
  run(resting, {}, 1);
  assert.ok(Math.abs(resting.energy - 0.21) < 1e-9);
  assert.ok(Math.abs(resting.energy - ARMOURS.light.recharge) < 1e-9);

  const physics = createPlayer('medium');
  const combat = createPlayer('medium');
  const game = createGame();
  for (let i = 0; i < 240; i++) {
    const input = { jet: i < 80, ski: true, forward: 1, yaw: -Math.PI / 2 };
    stepPlayer(physics, input, DT);
    stepSimulation(game, combat, input, DT);
  }
  assert.deepEqual(combat.position, physics.position);
  assert.deepEqual(combat.velocity, physics.velocity);
  assert.equal(combat.energy, physics.energy);
  assert.equal(combat.grounded, physics.grounded);
  assert.equal(combat.jetting, physics.jetting);
});

test('medkit heals once, stops on damage, and does not overheal', () => {
  const game = createGame();
  const player = createPlayer();
  player.hp = 40;
  stepSimulation(game, player, { ...still, medkitPressed: true, ski: true }, DT);
  assert.equal(player.medkits, 0);
  assert.ok(player.medkit);
  assert.ok(player.hp > 40 && player.hp < 41);
  for (let i = 0; i < 119; i++) stepSimulation(game, player, { ...still, ski: true }, DT);
  assert.ok(Math.abs(player.hp - 57.5) < 1e-6);
  for (let i = 0; i < 120; i++) stepSimulation(game, player, { ...still, ski: true }, DT);
  assert.ok(Math.abs(player.hp - 75) < 1e-6);
  assert.equal(player.medkit, null);
  assert.equal(player.medkits, 0);
  stepSimulation(game, player, { ...still, medkitPressed: true, ski: true }, DT);
  assert.equal(player.medkits, 0);
  assert.equal(player.medkit, null);

  const full = createGame();
  const healthy = createPlayer();
  stepSimulation(full, healthy, { ...still, medkitPressed: true }, DT);
  assert.equal(healthy.medkits, 1);
  assert.equal(healthy.hp, 100);
  assert.ok(full.events.some((event) => event.type === 'medkit_rejected' && event.reason === 'full'));

  const blocked = createGame();
  const firing = createPlayer();
  firing.hp = 50;
  stepSimulation(blocked, firing, { ...still, medkitPressed: true, fire: true, pitch: 1.1, ski: true }, DT);
  assert.equal(firing.medkits, 1);
  assert.equal(firing.medkit, null);

  const empty = createGame();
  const none = createPlayer();
  none.hp = 50;
  none.medkits = 0;
  stepSimulation(empty, none, { ...still, medkitPressed: true }, DT);
  assert.equal(none.medkits, 0);
  assert.equal(none.medkit, null);

  const dead = createGame();
  const corpse = createPlayer();
  corpse.alive = false;
  corpse.hp = 0;
  stepSimulation(dead, corpse, { ...still, medkitPressed: true }, DT);
  assert.equal(corpse.medkits, 1);

  const channel = createGame();
  const hurt = createPlayer();
  hurt.hp = 50;
  stepSimulation(channel, hurt, { ...still, medkitPressed: true, ski: true }, DT);
  stepSimulation(channel, hurt, { ...still, medkitPressed: true, ski: true }, DT);
  assert.equal(hurt.medkits, 0);
  assert.ok(hurt.medkit);
  channel.cooldown = 2;
  const hpBeforeFire = hurt.hp;
  const ammo = hurt.ammo.disc;
  stepSimulation(channel, hurt, { ...still, fire: true, ski: true }, DT);
  assert.equal(hurt.medkit, null);
  assert.equal(hurt.medkits, 0);
  assert.equal(hurt.hp, hpBeforeFire);
  assert.equal(hurt.ammo.disc, ammo);

  const interrupted = createGame();
  const patient = createPlayer();
  patient.hp = 40;
  stepSimulation(interrupted, patient, { ...still, medkitPressed: true, ski: true }, DT);
  for (let i = 0; i < 20; i++) stepSimulation(interrupted, patient, { ...still, ski: true }, DT);
  patient.hp = 90;
  interrupted.projectiles.push({
    id: 11, age: 1, weaponId: 'disc',
    position: { x: patient.position.x + 0.2, y: patient.position.y + 0.9, z: patient.position.z },
    aim: { x: -1, y: 0, z: 0 }, shooterVelocity: { x: 0, y: 0, z: 0 },
  });
  const before = patient.hp;
  stepSimulation(interrupted, patient, { ...still, ski: true }, DT);
  const damage = interrupted.events.find((event) => event.type === 'damage_applied' && event.kind === 'player');
  assert.ok(damage && damage.rawDamage > 0);
  assert.equal(patient.medkit, null);
  assert.equal(patient.medkits, 0);
  assert.ok(Math.abs(patient.hp - (before - damage.hpDamage)) < 1e-6);
  assert.ok(interrupted.events.some((event) => event.type === 'medkit_interrupted'));

  const capped = createGame();
  const nearly = createPlayer();
  nearly.hp = 90;
  stepSimulation(capped, nearly, { ...still, medkitPressed: true, ski: true }, DT);
  for (let i = 0; i < 239; i++) stepSimulation(capped, nearly, { ...still, ski: true }, DT);
  assert.equal(nearly.hp, 100);
  assert.equal(nearly.medkit, null);
  assert.equal(nearly.medkits, 0);
});

test('a lethal self-blast fails the attempt once and reset clears combat state', () => {
  const game = createGame();
  const player = createPlayer();
  const flag = flagPosition(HOME_FLAG);
  const previous = { ...flag, x: flag.x - 20 };
  player.position = { ...flag };
  player.hp = 20;
  player.medkit = { delivered: 4, elapsed: 0.2 };
  game.phase = 'carrying';
  game.elapsed = 12;
  game.projectiles.push({
    id: 1, age: 1, weaponId: 'disc',
    position: { x: player.position.x + 0.15, y: player.position.y + 0.9, z: player.position.z },
    aim: { x: -1, y: 0, z: 0 }, shooterVelocity: { x: 0, y: 0, z: 0 },
  });
  game.projectiles.push({
    id: 2, age: 0.4, weaponId: 'disc', position: { x: 0, y: 360, z: 0 },
    aim: { x: 1, y: 0, z: 0 }, shooterVelocity: { x: 0, y: 0, z: 0 },
  });
  stepGame(game, player, still, previous, 1.7, DT);
  assert.equal(game.phase, 'failed');
  assert.equal(player.alive, false);
  assert.equal(player.hp, 0);
  assert.equal(game.elapsed, 12);
  assert.equal(game.events.filter((event) => event.type === 'player_died').length, 1);
  assert.equal(game.events.filter((event) => event.type === 'complete').length, 0);
  assert.equal(player.medkit, null);
  const frozenDisc = game.projectiles.find((projectile) => projectile.id === 2);
  assert.ok(frozenDisc);
  const frozenAge = frozenDisc.age;
  stepGame(game, player, { ...still, fire: true, medkitPressed: true }, previous, 1.7, DT);
  assert.equal(game.phase, 'failed');
  assert.equal(game.events.length, 0);
  assert.equal(game.projectiles.find((projectile) => projectile.id === 2).age, frozenAge);
  assert.equal(player.alive, false);

  const control = createGame();
  const runner = createPlayer();
  runner.position = { ...flag };
  control.phase = 'carrying';
  control.elapsed = 12;
  stepGame(control, runner, still, previous, 1.7, DT);
  assert.equal(control.phase, 'complete');

  game.targets[0].hp = 10;
  const identity = player;
  clearAttempt(player, game, 'light');
  assert.equal(player, identity);
  assert.equal(player.hp, 100);
  assert.equal(player.energy, 1);
  assert.equal(player.ammo.disc, 15);
  assert.equal(player.medkits, 1);
  assert.equal(player.medkit, null);
  assert.equal(player.alive, true);
  assert.equal(player.velocity.x, 0);
  assert.equal(player.velocity.y, 0);
  assert.equal(player.velocity.z, 0);
  assert.equal(player.position.x, HOME.x);
  assert.equal(game.phase, 'ready');
  assert.equal(game.projectiles.length, 0);
  assert.equal(game.cooldown, 0);
  assert.equal(game.elapsed, 0);
  assert.equal(game.hits, 0);
  assert.equal(game.targets[0].hp, 100);
});

test('render cadence does not change the combat simulation', () => {
  function snapshot(game, player) {
    return {
      position: player.position,
      velocity: player.velocity,
      energy: player.energy,
      hp: player.hp,
      ammo: player.ammo.disc,
      grounded: player.grounded,
      phase: game.phase,
      hits: game.hits,
      elapsed: game.elapsed,
      projectiles: game.projectiles.map((projectile) => ({
        age: projectile.age,
        position: projectile.position,
        aim: projectile.aim,
        shooterVelocity: projectile.shooterVelocity,
      })),
    };
  }
  const outcomes = [30, 60, 144].map((hz) => {
    const game = createGame();
    const player = createPlayer('light');
    let accumulator = 0;
    let tick = 0;
    for (let frame = 0; frame < hz * 2; frame++) {
      accumulator += 1 / hz;
      while (accumulator + 1e-12 >= DT) {
        stepSimulation(game, player, {
          jet: true, ski: true, forward: 1, yaw: -Math.PI / 2, pitch: 0.45,
          fire: tick === 0, jumpPressed: false,
        }, DT);
        accumulator -= DT;
        tick += 1;
      }
    }
    return snapshot(game, player);
  });
  assert.deepEqual(outcomes[0], outcomes[1]);
  assert.deepEqual(outcomes[1], outcomes[2]);
});
