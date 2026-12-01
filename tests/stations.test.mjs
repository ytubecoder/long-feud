import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlayer, FIXED_DT, ARMOURS } from '../public/physics.js';
import { createGame, queueDamage, stepSimulation } from '../public/game.js';
import { capsuleObstructed } from '../public/collision.js';
import { defaultPresetRecord } from '../public/loadouts.js';
import {
  applyStationDamage, applyStationRepair, getStationEligibility, pauseStations, queuePreset,
  restartExercise, resumeStations, startRepairDrill,
} from '../public/stations.js';
import { layoutById, servicePositions } from '../public/world-layout.js';
import { ENEMY, HOME, HOME_APRON, HOME_FLAG, heightAt } from '../public/terrain.js';

const DT = FIXED_DT;
const still = {
  fire: false, ski: false, jet: false, jumpPressed: false, forward: 0, right: 0,
  yaw: 0, pitch: 0, shieldPressed: false,
};

function near(actual, expected, epsilon = 1e-8) {
  assert.ok(Math.abs(actual - expected) <= epsilon, `${actual} vs ${expected}`);
}

function feetY(x, z) {
  return heightAt(x, z) + 0.035;
}

function stand(player, base = 'home') {
  const spot = servicePositions(base)[4];
  player.position = { x: spot.x, y: feetY(spot.x, spot.z), z: spot.z };
  player.velocity = { x: 0, y: 0, z: 0 };
  player.grounded = true;
}

function homeStation(game) {
  return game.stations.find((station) => station.id === 'home');
}

function step(game, player, input = {}, times = 1) {
  for (let i = 0; i < times; i++) stepSimulation(game, player, { ...still, ...input }, DT);
}

function denied(game, reason) {
  return game.events.some((event) => event.type === 'station_denied' && event.reason === reason);
}

test('terminal LOS: inside the service volume with a clear view is eligible; a solid between eye and terminal face denies with the LOS reason', () => {
  const open = createGame();
  const player = createPlayer('medium');
  stand(player);
  open.player = player;
  const clear = getStationEligibility(homeStation(open), player, open, still);
  assert.equal(clear.ok, true, clear.reason);
  step(open, player);
  assert.equal(player.denial, '');
  assert.equal(denied(open, 'los'), false);
  assert.equal(player.hp, ARMOURS.medium.maxHp);

  const blocked = createGame();
  const hidden = createPlayer('medium');
  stand(hidden);
  const spot = servicePositions('home')[4];
  const face = layoutById('home').terminalFace;
  const midZ = (spot.z + face.z) / 2;
  blocked.solids.push({
    id: 'los-screen',
    min: { x: spot.x - 1, y: heightAt(spot.x, spot.z), z: midZ - 0.2 },
    max: { x: spot.x + 1, y: heightAt(spot.x, spot.z) + 4, z: midZ + 0.2 },
  });
  blocked.player = hidden;
  const report = getStationEligibility(homeStation(blocked), hidden, blocked, still);
  assert.equal(report.ok, false);
  assert.equal(report.reason, 'los');
  const before = hidden.hp;
  step(blocked, hidden);
  assert.equal(hidden.denial, 'los');
  assert.equal(denied(blocked, 'los'), true);
  assert.equal(hidden.hp, before);
  assert.equal(hidden.serviceTicks || 0, 0);
});

test('denial reasons: overflight, over speed limit, enemy-owned, within 3 s of damage, and busy each deny with their own reason code and grant nothing', () => {
  function visit(suit = 'medium') {
    const game = createGame();
    const player = createPlayer(suit);
    stand(player);
    player.hp = 40;
    player.ammo = { ...player.ammo, disc: 1 };
    player.medkits = 0;
    return { game, player };
  }

  const flight = visit();
  flight.player.position.y = heightAt(flight.player.position.x, flight.player.position.z) + 1;
  step(flight.game, flight.player);
  assert.equal(flight.player.denial, 'overflight');
  assert.equal(denied(flight.game, 'overflight'), true);
  assert.equal(flight.player.hp, 40);
  assert.equal(flight.player.ammo.disc, 1);
  assert.equal(flight.player.medkits, 0);

  const fast = visit();
  fast.player.position.y = heightAt(fast.player.position.x, fast.player.position.z) + 0.2;
  fast.player.velocity = { x: 3, y: 0, z: 0 };
  step(fast.game, fast.player);
  assert.equal(fast.player.denial, 'speed');
  assert.equal(denied(fast.game, 'speed'), true);
  assert.equal(fast.player.hp, 40);
  assert.equal(fast.player.ammo.disc, 1);

  const enemy = visit();
  stand(enemy.player, 'enemy');
  step(enemy.game, enemy.player);
  assert.equal(enemy.player.denial, 'enemy_station');
  assert.equal(denied(enemy.game, 'enemy_station'), true);
  assert.equal(enemy.player.hp, 40);
  assert.equal(enemy.game.stations.find((station) => station.id === 'enemy').hp, 600);

  const hurt = visit();
  hurt.player.lastDamageAt = 0;
  step(hurt.game, hurt.player);
  assert.equal(hurt.player.denial, 'damage_recovery');
  assert.equal(denied(hurt.game, 'damage_recovery'), true);
  assert.equal(hurt.player.hp, 40);
  step(hurt.game, hurt.player, {}, 358);
  assert.equal(hurt.player.denial, 'damage_recovery');
  assert.equal(hurt.player.hp, 40);
  step(hurt.game, hurt.player);
  assert.equal(hurt.player.denial, '');
  assert.equal(hurt.player.serviceTicks, 1);

  const crowded = visit();
  const spot = servicePositions('home')[4];
  crowded.game.actors = [{
    id: 'ally', teamId: 'home', armourId: 'medium', alive: true, hp: 50, maxHp: 150,
    position: { x: spot.x, y: feetY(spot.x, spot.z), z: spot.z },
    velocity: { x: 0, y: 0, z: 0 }, pack: 'energy', medkit: null, slots: [], ammo: {},
    autoRefit: false, autoArmed: false, refit: null,
  }];
  step(crowded.game, crowded.player);
  assert.equal(homeStation(crowded.game).claimantId, 'ally');
  assert.equal(crowded.player.denial, 'busy');
  assert.equal(denied(crowded.game, 'busy'), true);
  assert.equal(crowded.player.hp, 40);
  assert.equal(crowded.player.ammo.disc, 1);

  const contested = visit();
  contested.game.actors = [{
    id: 'raider', teamId: 'enemy', armourId: 'light', alive: true, hp: 100, maxHp: 100,
    position: { ...contested.player.position }, velocity: { x: 0, y: 0, z: 0 },
    pack: 'energy', medkit: null, autoRefit: false, refit: null,
  }];
  step(contested.game, contested.player);
  assert.equal(contested.player.denial, 'contested');
  assert.equal(contested.player.hp, 40);
});

test('HP service rate: 20/30/40 HP/s by suit over 1 s, never above max, nothing granted on entry or exit ticks beyond the rate', () => {
  for (const [suit, rate] of [['light', 20], ['medium', 30], ['heavy', 40]]) {
    const game = createGame();
    const player = createPlayer(suit);
    stand(player);
    player.hp = 40;
    step(game, player);
    assert.equal(player.hp, 40, `${suit} entry`);
    assert.equal(player.serviceTicks, 1);
    step(game, player, {}, 41);
    assert.equal(player.serviceTicks, 42);
    assert.equal(player.hp, 40, `${suit} eligibility tick`);
    step(game, player, {}, 120);
    assert.equal(player.hp, 40 + rate, suit);
    const healed = player.hp;
    player.position = { x: HOME.x, y: feetY(HOME.x, HOME.z), z: HOME.z };
    player.velocity = { x: 0, y: 0, z: 0 };
    step(game, player);
    assert.equal(player.hp, healed, `${suit} exit`);
    assert.equal(player.serviceTicks, 0);
  }

  const capped = createGame();
  const light = createPlayer('light');
  stand(light);
  light.hp = 95;
  step(capped, light, {}, 300);
  assert.equal(light.hp, 100);
  assert.ok(light.hp <= light.maxHp);

  const paused = createGame();
  const waiter = createPlayer('light');
  stand(waiter);
  waiter.hp = 40;
  step(paused, waiter, {}, 50);
  const mid = waiter.hp;
  pauseStations(paused, [waiter]);
  assert.equal(homeStation(paused).claimantId, null);
  assert.equal(waiter.serviceTicks, 0);
  step(paused, waiter, {}, 25);
  assert.equal(waiter.hp, mid);
  assert.equal(waiter.serviceTicks, 0);
  near(paused.simTime, 50 * DT);
  resumeStations(paused);
  step(paused, waiter);
  assert.equal(waiter.hp, mid);
  assert.equal(waiter.serviceTicks, 1);

  const damaged = createGame();
  const patient = createPlayer('medium');
  stand(patient);
  patient.hp = 40;
  step(damaged, patient, {}, 41);
  assert.equal(patient.hp, 40);
  queueDamage(damaged, { target: 'player', raw: 5 });
  step(damaged, patient);
  assert.equal(patient.hp, 35);
  assert.equal(patient.denial, 'damage_recovery');
  assert.equal(patient.serviceTicks, 0);
});

test('ammo and medkit service: pools refill to capacity at the specified rate and stop; a used medkit is restored after 1 s of service', () => {
  const game = createGame();
  const player = createPlayer('medium');
  stand(player);
  player.hp = player.maxHp;
  player.medkits = 0;
  player.ammo = { disc: 0, bullet: 0, grenade: 0 };
  step(game, player, {}, 42);
  assert.deepEqual(player.ammo, { disc: 0, bullet: 0, grenade: 0 });
  assert.equal(player.medkits, 0);
  step(game, player, {}, 119);
  assert.equal(player.medkits, 0);
  assert.ok(player.ammo.disc < 15);
  assert.ok(player.ammo.bullet < 150);
  assert.ok(player.ammo.grenade < 10);
  step(game, player);
  assert.equal(player.medkits, 1);
  assert.equal(player.medkit, null);
  assert.deepEqual(player.ammo, { disc: 15, bullet: 150, grenade: 10 });
  step(game, player, {}, 120);
  assert.equal(player.medkits, 1);
  assert.deepEqual(player.ammo, { disc: 15, bullet: 150, grenade: 10 });

  const interrupted = createGame();
  const user = createPlayer('medium');
  stand(user);
  user.medkits = 0;
  user.ammo = { disc: 0, bullet: 0, grenade: 0 };
  step(interrupted, user, {}, 49);
  assert.equal(user.ammo.disc, 0);
  assert.ok((user.ammoFrac.disc || 0) > 0);
  user.position = { x: HOME.x, y: feetY(HOME.x, HOME.z), z: HOME.z };
  step(interrupted, user);
  assert.equal(user.medkitSupplyTicks, 0);
  assert.deepEqual(user.ammoFrac, {});
  stand(user);
  step(interrupted, user, {}, 49);
  assert.equal(user.ammo.disc, 0);
  assert.equal(user.medkits, 0);
});

test('refit commit timing: commits on exactly the 42nd consecutive valid tick at 30/60/144 Hz stepping; a render frame with zero ticks neither loses nor duplicates the request', () => {
  function run(hz) {
    const game = createGame();
    const player = createPlayer('medium');
    stand(player);
    player.hp = 78;
    queuePreset(player, defaultPresetRecord('heavy'));
    let held = true;
    stepSimulation(game, player, { ...still, refitPressed: true }, 0);
    assert.equal(player.refit, null);
    assert.equal(player.armourId, 'medium');
    let ticks = 0;
    let committedAt = null;
    let commits = 0;
    let accumulator = 0;
    for (let frame = 0; frame < hz * 2 && ticks < 42; frame++) {
      accumulator += 1 / hz;
      if (accumulator + 1e-12 < DT) {
        const pending = player.refit ? player.refit.ticks : 0;
        stepSimulation(game, player, { ...still, refitPressed: held }, 0);
        assert.equal(player.refit ? player.refit.ticks : 0, pending);
        if (ticks === 0) assert.equal(player.refit, null);
        continue;
      }
      while (accumulator + 1e-12 >= DT && ticks < 42) {
        const pending = player.refit ? player.refit.ticks : 0;
        stepSimulation(game, player, { ...still, refitPressed: held }, 0);
        assert.equal(player.refit ? player.refit.ticks : 0, pending);
        stepSimulation(game, player, { ...still, refitPressed: held }, DT);
        held = false;
        accumulator -= DT;
        ticks += 1;
        if (ticks < 42) assert.equal(player.armourId, 'medium', `tick ${ticks}`);
        if (player.refit && ticks < 42) assert.equal(player.refit.ticks, ticks);
        const committed = game.events.filter((event) => event.type === 'refit_committed');
        commits += committed.length;
        if (committed.length && committedAt == null) committedAt = ticks;
      }
    }
    assert.equal(committedAt, 42);
    assert.equal(commits, 1);
    assert.equal(player.armourId, 'heavy');
    assert.equal(player.hp, 78);
    assert.equal(player.maxHp, 200);
    const sequence = game.refitSeq;
    stepSimulation(game, player, { ...still, refitPressed: true }, 0);
    assert.equal(player.refit, null);
    assert.equal(game.refitSeq, sequence);
    return {
      hp: player.hp,
      maxHp: player.maxHp,
      armourId: player.armourId,
      slots: player.slots.join(','),
      disc: player.ammo.disc,
      grenade: player.ammo.grenade,
      mortar: player.ammo.mortar || 0,
    };
  }

  const at30 = run(30);
  const at60 = run(60);
  const at144 = run(144);
  assert.deepEqual(at60, at30);
  assert.deepEqual(at144, at30);
});

test('refit cancellation: damage, death, leaving the volume, or station destruction on the completion tick leaves suit, slots, ammo, HP and energy untouched', () => {
  function arm() {
    const game = createGame();
    const player = createPlayer('medium');
    stand(player);
    player.hp = 90;
    player.energy = 0.4;
    player.ammo = { disc: 4, bullet: 20, grenade: 3 };
    queuePreset(player, defaultPresetRecord('heavy'));
    step(game, player, { refitPressed: true });
    step(game, player, {}, 40);
    assert.equal(player.refit.ticks, 41);
    assert.equal(player.armourId, 'medium');
    return { game, player };
  }

  function equipment(player) {
    return {
      armourId: player.armourId,
      slots: [...player.slots],
      ammo: { ...player.ammo },
      medkits: player.medkits,
    };
  }

  const damage = arm();
  const damageGear = equipment(damage.player);
  const damageEnergy = damage.player.energy;
  queueDamage(damage.game, { target: 'player', raw: 12 });
  step(damage.game, damage.player);
  assert.equal(damage.player.refit, null);
  assert.equal(damage.game.events.some((event) => event.type === 'refit_committed'), false);
  assert.equal(damage.game.events.some((event) => event.type === 'refit_cancelled'), true);
  assert.deepEqual(equipment(damage.player), damageGear);
  assert.equal(damage.player.hp, 78);
  near(damage.player.energy, Math.min(1, damageEnergy + ARMOURS.medium.recharge * DT));

  const death = arm();
  const deathGear = equipment(death.player);
  const deathEnergy = death.player.energy;
  queueDamage(death.game, { target: 'player', raw: 500 });
  step(death.game, death.player);
  assert.equal(death.player.alive, false);
  assert.equal(death.player.hp, 0);
  assert.equal(death.game.phase, 'failed');
  assert.equal(death.player.refit, null);
  assert.deepEqual(equipment(death.player), deathGear);
  near(death.player.energy, deathEnergy);

  const left = arm();
  const leftGear = equipment(left.player);
  const leftHp = left.player.hp;
  const leftEnergy = left.player.energy;
  left.player.position = { x: HOME.x, y: feetY(HOME.x, HOME.z), z: HOME.z };
  left.player.velocity = { x: 0, y: 0, z: 0 };
  step(left.game, left.player);
  assert.equal(left.player.armourId, 'medium');
  assert.deepEqual(equipment(left.player), leftGear);
  assert.equal(left.player.hp, leftHp);
  near(left.player.energy, Math.min(1, leftEnergy + ARMOURS.medium.recharge * DT));
  assert.equal(left.game.events.some((event) => event.type === 'refit_cancelled'), true);

  const wrecked = arm();
  const wreckGear = equipment(wrecked.player);
  const wreckHp = wrecked.player.hp;
  queueDamage(wrecked.game, { target: 'station', stationId: 'home', raw: 600 });
  step(wrecked.game, wrecked.player);
  assert.equal(homeStation(wrecked.game).operational, false);
  assert.equal(wrecked.player.refit, null);
  assert.deepEqual(equipment(wrecked.player), wreckGear);
  assert.equal(wrecked.player.hp, wreckHp);
  assert.equal(wrecked.game.events.some((event) => event.type === 'refit_cancelled' && event.reason === 'destroyed'), true);
});

test('refit preserves the run: position, velocity, carried flag, elapsed time and score are identical before and after a successful mid-run refit; capture still happens exactly once afterwards', () => {
  const game = createGame();
  const player = createPlayer('medium');
  stand(player);
  player.hp = player.maxHp;
  game.phase = 'carrying';
  game.elapsed = 8;
  game.hits = 4;
  queuePreset(player, defaultPresetRecord('heavy'));
  step(game, player, { refitPressed: true });
  step(game, player, {}, 40);
  const pose = {
    position: { ...player.position },
    velocity: { ...player.velocity },
  };
  const elapsed = game.elapsed;
  step(game, player);
  assert.equal(player.armourId, 'heavy');
  assert.deepEqual(player.position, pose.position);
  assert.deepEqual(player.velocity, pose.velocity);
  assert.equal(game.phase, 'carrying');
  assert.equal(game.hits, 4);
  near(game.elapsed, elapsed + DT);
  assert.ok(game.elapsed > 8);

  player.position = { x: HOME_FLAG.x, y: feetY(HOME_FLAG.x, HOME_FLAG.z), z: HOME_FLAG.z };
  player.velocity = { x: 0, y: 0, z: 0 };
  step(game, player);
  assert.equal(game.phase, 'complete');
  assert.equal(game.events.filter((event) => event.type === 'complete').length, 1);
  assert.equal(game.hits, 4);
  step(game, player);
  assert.equal(game.events.some((event) => event.type === 'complete'), false);
  assert.equal(game.phase, 'complete');
});

test('refit creates nothing: repeated refits, re-applying the equipped preset, and swapping to and from a preset never increase HP, energy, ammunition or medkits and never clear a weapon cooldown', () => {
  const game = createGame();
  const player = createPlayer('medium');
  stand(player);
  player.hp = 78;
  player.energy = 1;
  player.medkits = 0;
  player.ammo = { disc: 4, bullet: 20, grenade: 3 };
  player.itemState.disc = { cooldown: 30, shotIndex: 7 };
  player.itemState.chaingun = { cooldown: 12, shotIndex: 3 };
  player.shieldLockout = 8;
  player.shieldActive = false;
  queuePreset(player, defaultPresetRecord('medium'));
  step(game, player, { refitPressed: true });
  step(game, player, {}, 41);
  assert.equal(game.events.some((event) => event.type === 'refit_unchanged'), true);
  assert.equal(player.armourId, 'medium');
  assert.equal(player.hp, 78);
  assert.equal(player.energy, 1);
  assert.equal(player.medkits, 0);
  assert.deepEqual(player.ammo, { disc: 4, bullet: 20, grenade: 3 });
  assert.equal(player.itemState.disc.shotIndex, 7);
  assert.equal(player.refitCooldownTicks, 0);
  near(player.itemState.disc.cooldown, 30 - 42 * DT);
  near(player.shieldLockout, 8 - 42 * DT);

  player.position = { x: HOME.x, y: feetY(HOME.x, HOME.z), z: HOME.z };
  player.velocity = { x: 0, y: 0, z: 0 };
  step(game, player);
  assert.equal(player.hp, 78);
  assert.deepEqual(player.ammo, { disc: 4, bullet: 20, grenade: 3 });
  stand(player);
  const cooldownBefore = player.itemState.disc.cooldown;
  queuePreset(player, defaultPresetRecord('heavy'));
  step(game, player, { refitPressed: true });
  step(game, player, {}, 40);
  assert.ok(player.itemState.disc.cooldown > 0);
  step(game, player);
  assert.equal(player.armourId, 'heavy');
  assert.equal(player.hp, 78);
  assert.equal(player.maxHp, 200);
  assert.equal(player.energy, 1);
  assert.equal(player.medkits, 0);
  assert.equal(player.ammo.disc, 4);
  assert.equal(player.ammo.grenade, 3);
  assert.equal(player.ammo.mortar || 0, 0);
  assert.equal(player.ammo.bullet, undefined);
  assert.equal(player.itemState.disc.shotIndex, 7);
  assert.equal(player.itemState.chaingun.shotIndex, 3);
  near(player.itemState.disc.cooldown, cooldownBefore - 42 * DT);
  assert.ok(player.itemState.chaingun.cooldown > 0);

  player.position = { x: HOME.x, y: feetY(HOME.x, HOME.z), z: HOME.z };
  player.velocity = { x: 0, y: 0, z: 0 };
  while (player.refitCooldownTicks > 0) {
    step(game, player);
    assert.ok(player.hp <= 78);
    assert.ok(player.energy <= 1);
    assert.equal(player.medkits, 0);
    assert.equal(player.ammo.disc, 4);
  }
  stand(player);
  queuePreset(player, defaultPresetRecord('medium'));
  step(game, player, { refitPressed: true });
  step(game, player, {}, 41);
  assert.equal(player.armourId, 'medium');
  assert.equal(player.hp, 78);
  assert.equal(player.maxHp, 150);
  assert.equal(player.energy, 1);
  assert.equal(player.medkits, 0);
  assert.equal(player.ammo.disc, 4);
  assert.equal(player.ammo.grenade, 3);
  assert.equal(player.ammo.bullet || 0, 0);
  assert.equal(player.itemState.disc.shotIndex, 7);
  assert.equal(player.itemState.chaingun.shotIndex, 3);
  assert.ok(player.itemState.disc.cooldown > 20);
  assert.ok(player.shieldLockout > 0);
});

test('refit rejection: an illegal preset and an obstructed new capsule both reject and preserve all live equipment', () => {
  const illegal = createGame();
  const scout = createPlayer('light');
  stand(scout);
  scout.hp = 64;
  scout.energy = 1;
  scout.medkits = 0;
  scout.ammo = { disc: 2, bullet: 9, grenade: 1 };
  scout.itemState.disc.cooldown = 4;
  scout.itemState.disc.shotIndex = 5;
  queuePreset(scout, {
    id: 'bad', name: 'Bad', armourId: 'light', items: ['disc', 'mortar'], packId: 'energy', revision: 1,
  });
  step(illegal, scout, { refitPressed: true });
  step(illegal, scout, {}, 41);
  assert.equal(illegal.events.some((event) => event.type === 'refit_rejected' && event.reason === 'mortar_requires_heavy'), true);
  assert.equal(illegal.events.some((event) => event.type === 'refit_committed'), false);
  assert.equal(scout.armourId, 'light');
  assert.deepEqual(scout.slots, ['disc', 'chaingun', 'grenade']);
  assert.equal(scout.hp, 64);
  assert.equal(scout.energy, 1);
  assert.equal(scout.medkits, 0);
  assert.deepEqual(scout.ammo, { disc: 2, bullet: 9, grenade: 1 });
  assert.equal(scout.itemState.disc.shotIndex, 5);
  assert.ok(scout.itemState.disc.cooldown > 0);

  const tight = createGame();
  const pilot = createPlayer('medium');
  stand(pilot);
  pilot.hp = 111;
  pilot.energy = 1;
  pilot.ammo = { ...pilot.ammo };
  const gear = { slots: [...pilot.slots], ammo: { ...pilot.ammo }, pack: pilot.pack };
  tight.solids.push({
    id: 'capsule-block',
    min: { x: pilot.position.x + 0.39, y: pilot.position.y, z: pilot.position.z - 0.2 },
    max: { x: pilot.position.x + 1, y: pilot.position.y + 1.2, z: pilot.position.z + 0.2 },
  });
  assert.equal(capsuleObstructed(pilot.position, 'medium', tight.solids), false);
  assert.equal(capsuleObstructed(pilot.position, 'heavy', tight.solids), true);
  queuePreset(pilot, defaultPresetRecord('heavy'));
  step(tight, pilot, { refitPressed: true });
  step(tight, pilot, {}, 41);
  assert.equal(tight.events.some((event) => event.type === 'refit_rejected' && event.reason === 'obstructed'), true);
  assert.equal(pilot.armourId, 'medium');
  assert.equal(pilot.hp, 111);
  assert.equal(pilot.maxHp, 150);
  assert.deepEqual(pilot.slots, gear.slots);
  assert.deepEqual(pilot.ammo, gear.ammo);
  assert.equal(pilot.pack, gear.pack);
});

test('absolute HP on refit: a medium at 78 HP refitting to heavy has 78 HP of 200; a heavy at 180 refitting to light has 100', () => {
  const up = createGame();
  const medium = createPlayer('medium');
  stand(medium);
  medium.hp = 78;
  queuePreset(medium, defaultPresetRecord('heavy'));
  step(up, medium, { refitPressed: true });
  step(up, medium, {}, 41);
  assert.equal(medium.armourId, 'heavy');
  assert.equal(medium.hp, 78);
  assert.equal(medium.maxHp, 200);

  const down = createGame();
  const heavy = createPlayer('heavy');
  stand(heavy);
  heavy.hp = 180;
  queuePreset(heavy, defaultPresetRecord('light'));
  step(down, heavy, { refitPressed: true });
  step(down, heavy, {}, 41);
  assert.equal(heavy.armourId, 'light');
  assert.equal(heavy.hp, 100);
  assert.equal(heavy.maxHp, 100);
});

test('automatic mode: off by default; when on, one attempt per visit, waits for validity, uses the same validation', () => {
  const quiet = createPlayer('medium');
  assert.equal(quiet.autoRefit, false);
  const off = createGame();
  stand(quiet);
  queuePreset(quiet, defaultPresetRecord('heavy'));
  step(off, quiet, {}, 50);
  assert.equal(quiet.armourId, 'medium');
  assert.equal(quiet.refit, null);

  const waiting = createGame();
  const pilot = createPlayer('medium');
  stand(pilot);
  pilot.autoRefit = true;
  pilot.autoArmed = true;
  pilot.position.y = heightAt(pilot.position.x, pilot.position.z) + 1;
  queuePreset(pilot, defaultPresetRecord('heavy'));
  step(waiting, pilot, {}, 10);
  assert.equal(pilot.armourId, 'medium');
  assert.equal(pilot.autoArmed, true);
  assert.equal(pilot.refit, null);
  assert.equal(pilot.denial, 'overflight');
  stand(pilot);
  let validTicks = 0;
  for (let i = 0; i < 50; i++) {
    step(waiting, pilot);
    validTicks += 1;
    if (pilot.armourId === 'heavy') break;
  }
  assert.equal(validTicks, 42);
  assert.equal(pilot.armourId, 'heavy');
  assert.equal(pilot.autoArmed, false);
  queuePreset(pilot, defaultPresetRecord('light'));
  step(waiting, pilot, {}, 40);
  assert.equal(pilot.armourId, 'heavy');
  assert.equal(pilot.refit, null);

  pilot.position = { x: HOME.x, y: feetY(HOME.x, HOME.z), z: HOME.z };
  pilot.velocity = { x: 0, y: 0, z: 0 };
  step(waiting, pilot, {}, 60);
  assert.equal(pilot.autoArmed, true);
  assert.ok(pilot.refitCooldownTicks > 0);
  stand(pilot);
  let waited = false;
  for (let i = 0; i < 200 && pilot.armourId === 'heavy'; i++) {
    step(waiting, pilot);
    if ((pilot.refitCooldownTicks || 0) > 0 && !pilot.refit) waited = true;
  }
  assert.equal(waited, true);
  assert.equal(pilot.armourId, 'light');

  const illegal = createGame();
  const scout = createPlayer('light');
  stand(scout);
  scout.autoRefit = true;
  scout.autoArmed = true;
  const slots = [...scout.slots];
  queuePreset(scout, {
    id: 'bad', name: 'Bad', armourId: 'light', items: ['disc', 'mortar'], packId: 'energy', revision: 1,
  });
  step(illegal, scout, {}, 42);
  assert.equal(scout.armourId, 'light');
  assert.deepEqual(scout.slots, slots);
  assert.equal(scout.autoArmed, false);
  assert.equal(illegal.events.some((event) => event.type === 'refit_rejected'), true);
  step(illegal, scout, {}, 50);
  assert.deepEqual(scout.slots, slots);
  assert.equal(scout.refit, null);

  const supply = createGame();
  const medic = createPlayer('medium');
  stand(medic);
  medic.hp = 100;
  medic.medkits = 0;
  medic.ammo = { disc: 0, bullet: 0, grenade: 0 };
  medic.autoRefit = true;
  medic.resupplyOnly = true;
  medic.autoArmed = true;
  queuePreset(medic, defaultPresetRecord('heavy'));
  let committed = false;
  for (let i = 0; i < 162; i++) {
    step(supply, medic);
    if (supply.events.some((event) => event.type === 'refit_committed')) committed = true;
  }
  assert.equal(committed, false);
  assert.equal(medic.armourId, 'medium');
  assert.equal(medic.hp, 130);
  assert.equal(medic.medkits, 1);
  assert.deepEqual(medic.ammo, { disc: 15, bullet: 150, grenade: 10 });
});

test('station destruction and wreck: hostile damage to 0 emits exactly one destruction event; the wreck stays solid and gives no service', () => {
  const game = createGame();
  const player = createPlayer('medium');
  stand(player);
  player.hp = 40;
  const station = homeStation(game);
  queueDamage(game, { target: 'station', stationId: 'home', raw: 40 });
  step(game, player);
  assert.equal(station.hp, 560);
  assert.equal(station.operational, true);
  assert.equal(game.events.filter((event) => event.type === 'station_destroyed').length, 0);
  queueDamage(game, { target: 'station', stationId: 'home', raw: 1000 });
  step(game, player);
  assert.equal(station.hp, 0);
  assert.equal(station.operational, false);
  assert.equal(game.events.filter((event) => event.type === 'station_destroyed').length, 1);
  queueDamage(game, { target: 'station', stationId: 'home', raw: 100 });
  step(game, player);
  assert.equal(game.events.filter((event) => event.type === 'station_destroyed').length, 0);
  assert.equal(station.hp, 0);
  const pier = layoutById('home').solids.find((solid) => solid.id === 'home-pier-west');
  const inside = {
    x: (pier.min.x + pier.max.x) / 2,
    y: pier.min.y,
    z: (pier.min.z + pier.max.z) / 2,
  };
  assert.equal(capsuleObstructed(inside, 'medium', game.solids), true);
  stand(player);
  step(game, player, {}, 80);
  assert.equal(player.hp, 40);
  assert.equal(player.denial, 'destroyed');
  assert.equal(station.operational, false);
});

test('repair and hysteresis: repairing a wreck to 150 HP re-enables it; damage to 149 keeps it functional; repair never exceeds 600', () => {
  const game = createGame();
  const station = homeStation(game);
  station.hp = 0;
  station.operational = false;
  assert.equal(applyStationRepair(game, station, 149), 149);
  assert.equal(station.hp, 149);
  assert.equal(station.operational, false);
  assert.equal(game.events.some((event) => event.type === 'station_enabled'), false);
  assert.equal(applyStationRepair(game, station, 1), 1);
  assert.equal(station.hp, 150);
  assert.equal(station.operational, true);
  assert.equal(game.events.filter((event) => event.type === 'station_enabled').length, 1);
  applyStationDamage(game, station, 1);
  assert.equal(station.hp, 149);
  assert.equal(station.operational, true);
  assert.equal(game.events.filter((event) => event.type === 'station_destroyed').length, 0);
  const player = createPlayer('medium');
  stand(player);
  game.player = player;
  assert.equal(getStationEligibility(station, player, game, still).ok, true);
  applyStationRepair(game, station, 10000);
  assert.equal(station.hp, 600);
  assert.equal(applyStationRepair(game, station, 50), 0);
  assert.equal(station.hp, 600);
  applyStationRepair(game, station, 1);
  assert.equal(game.events.filter((event) => event.type === 'station_enabled').length, 1);
});

test('same-tick claim: two actors entering on the same tick yield one deterministic claimant and one busy; cancelling releases the claim', () => {
  function enter(actorId) {
    const game = createGame();
    const player = createPlayer('medium');
    stand(player);
    player.hp = 50;
    const spot = servicePositions('home')[4];
    game.actors = [{
      id: actorId, teamId: 'home', armourId: 'medium', alive: true, hp: 50, maxHp: 150,
      position: { x: spot.x, y: feetY(spot.x, spot.z), z: spot.z },
      velocity: { x: 0, y: 0, z: 0 }, pack: 'energy', medkit: null, slots: ['disc'], ammo: { disc: 15 },
      autoRefit: false, autoArmed: false, refit: null,
    }];
    step(game, player);
    return { game, player, station: homeStation(game) };
  }

  const first = enter('ally');
  const second = enter('ally');
  assert.equal(first.station.claimantId, 'ally');
  assert.equal(second.station.claimantId, 'ally');
  assert.equal(first.player.denial, 'busy');
  assert.equal(first.player.hp, 50);
  const later = enter('zed');
  assert.equal(later.station.claimantId, 'player');
  assert.equal(later.game.actors[0].denial, 'busy');

  const ally = first.game.actors[0];
  ally.position = { x: ally.position.x, y: ally.position.y, z: 0 };
  step(first.game, first.player);
  assert.equal(first.station.claimantId, null);
  assert.equal(first.player.hp, 50);
  step(first.game, first.player);
  assert.equal(first.station.claimantId, 'player');
  assert.equal(first.player.serviceTicks, 1);
});

test('repair drill: starts medium beside a disabled station, records no flag time, and completes when the station is re-enabled', () => {
  const game = createGame();
  const player = createPlayer('light');
  startRepairDrill(player, game);
  const spot = servicePositions('home')[4];
  assert.equal(player.armourId, 'medium');
  assert.equal(player.hp, 150);
  assert.equal(player.energy, 1);
  assert.equal(player.selected, 'repair');
  assert.equal(player.position.x, spot.x);
  assert.equal(player.position.z, spot.z);
  assert.equal(homeStation(game).hp, 0);
  assert.equal(homeStation(game).operational, false);
  assert.equal(game.stations.find((station) => station.id === 'enemy').hp, 600);
  assert.equal(game.mode, 'repair-drill');
  assert.equal(game.phase, 'ready');
  assert.equal(game.elapsed, 0);
  assert.equal(game.hits, 0);

  player.position = { x: ENEMY.x, y: feetY(ENEMY.x, ENEMY.z), z: ENEMY.z };
  player.velocity = { x: 0, y: 0, z: 0 };
  step(game, player, {}, 30);
  assert.equal(game.phase, 'ready');
  assert.equal(game.elapsed, 0);
  assert.equal(game.hits, 0);
  assert.equal(game.events.some((event) => event.type === 'complete' || event.type === 'depart'), false);

  stand(player);
  let completes = 0;
  let released = false;
  let previousEnergy = player.energy;
  for (let i = 0; i < 4000 && !homeStation(game).operational; i++) {
    const fire = player.energy > 0.25;
    step(game, player, { fire, yaw: 0, pitch: 0 });
    if (!fire && player.energy > previousEnergy) released = true;
    previousEnergy = player.energy;
    completes += game.events.filter((event) => event.type === 'repair_drill_complete').length;
  }
  assert.equal(homeStation(game).operational, true);
  assert.ok(homeStation(game).hp >= 150);
  assert.ok(homeStation(game).hp <= 600);
  assert.equal(completes, 1);
  assert.equal(game.drillComplete, true);
  assert.equal(released, true);
  assert.equal(game.elapsed, 0);
  assert.equal(game.phase, 'ready');
  step(game, player, { fire: true, yaw: 0, pitch: 0 });
  assert.equal(game.events.some((event) => event.type === 'repair_drill_complete'), false);
});

test('spawn start: initial home-bay preparation keeps phase \'ready\'; leaving the staging union starts the clock exactly once', () => {
  const game = createGame();
  const player = createPlayer('light');
  restartExercise(player, game, defaultPresetRecord('heavy'));
  assert.equal(player.armourId, 'heavy');
  assert.equal(player.hp, 200);
  assert.equal(player.energy, 1);
  assert.equal(player.medkits, 1);
  assert.equal(player.ammo.disc, 15);
  assert.equal(player.ammo.grenade, 15);
  assert.equal(player.ammo.mortar, 8);
  assert.equal(game.phase, 'ready');
  assert.equal(game.elapsed, 0);
  assert.equal(game.events.some((event) => event.type === 'spawn'), true);

  step(game, player, {}, 20);
  assert.equal(game.phase, 'ready');
  assert.equal(game.elapsed, 0);

  stand(player);
  assert.equal(player.position.z, servicePositions('home')[4].z);
  step(game, player, {}, 20);
  assert.equal(game.phase, 'ready');
  assert.equal(game.elapsed, 0);

  const approachX = layoutById('home').baseX;
  player.position = { x: approachX, y: feetY(approachX, -8), z: -8 };
  player.velocity = { x: 0, y: 0, z: 0 };
  step(game, player, {}, 5);
  assert.equal(game.phase, 'ready');
  assert.equal(game.elapsed, 0);

  const outsideX = HOME_APRON.x + HOME_APRON.radius + 1;
  player.position = { x: outsideX, y: feetY(outsideX, 0), z: 0 };
  player.velocity = { x: 0, y: 0, z: 0 };
  step(game, player);
  assert.equal(game.phase, 'outbound');
  assert.equal(game.events.filter((event) => event.type === 'depart').length, 1);
  near(game.elapsed, DT);
  step(game, player);
  assert.equal(game.events.some((event) => event.type === 'depart'), false);
  assert.equal(game.phase, 'outbound');
  near(game.elapsed, 2 * DT);
});

test('render cadence: 30/60/144 Hz with a scripted visit, refit, repair and service gives identical results', () => {
  function run(hz) {
    const game = createGame();
    const player = createPlayer('medium');
    stand(player);
    const repair = player.slots.indexOf('repair');
    player.selected = 'repair';
    player.selectedIndex = repair;
    player.equipDelay = 0;
    player.hp = 90;
    player.energy = 1;
    player.medkits = 0;
    player.ammo = { disc: 1, bullet: 10, grenade: 2 };
    homeStation(game).hp = 480;
    queuePreset(player, defaultPresetRecord('heavy'));
    const before = {
      hp: player.hp, station: homeStation(game).hp, armourId: player.armourId, refit: player.refit,
    };
    stepSimulation(game, player, { ...still, refitPressed: true, fire: true }, 0);
    assert.equal(player.hp, before.hp);
    assert.equal(homeStation(game).hp, before.station);
    assert.equal(player.refit, null);
    let tick = 0;
    let accumulator = 0;
    while (tick < 200) {
      accumulator += 1 / hz;
      while (accumulator + 1e-12 >= DT && tick < 200) {
        stepSimulation(game, player, {
          ...still,
          fire: tick < 20,
          refitPressed: tick === 50,
          yaw: 0,
          pitch: 0,
        }, DT);
        accumulator -= DT;
        tick += 1;
      }
    }
    return {
      tick,
      hp: player.hp,
      maxHp: player.maxHp,
      energy: player.energy,
      medkits: player.medkits,
      armourId: player.armourId,
      slots: player.slots.join(','),
      ammo: player.ammo,
      stationHp: homeStation(game).hp,
      operational: homeStation(game).operational,
      phase: game.phase,
      elapsed: game.elapsed,
      position: player.position,
      velocity: player.velocity,
      cooldown: player.refitCooldownTicks,
      discClock: player.itemState.disc.cooldown,
    };
  }

  const at30 = run(30);
  const at60 = run(60);
  const at144 = run(144);
  assert.equal(at30.armourId, 'heavy');
  assert.ok(at30.stationHp > 480);
  assert.ok(at30.hp > 90);
  assert.ok(at30.ammo.disc > 1);
  assert.equal(at30.phase, 'ready');
  assert.deepEqual(at60, at30);
  assert.deepEqual(at144, at30);
});
