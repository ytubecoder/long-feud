import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createPlayer, FIXED_DT } from '../public/physics.js';
import { clearAttempt, createGame, stepSimulation } from '../public/game.js';
import { rechargeRate } from '../public/resources.js';
import { SUITS } from '../public/weapons.js';
import { defaultPresetRecord, handCapacity, validateLoadout } from '../public/loadouts.js';
import { pauseStations, restartExercise, resumeStations } from '../public/stations.js';
import { HOME, heightAt } from '../public/terrain.js';
import { servicePositions } from '../public/world-layout.js';
import { aimFromAngles, applyHostileDamage, restartPackState } from '../public/combat.js';
import {
  PACKS, ammoCapacity, createPackRegistry, createPackState, isActorVeiledFrom,
  isPackAvailable, legalPacksFor, listVeilFields, onPackChanged,
  packGrantsEnergyBoost, packRechargeMultiplier, registerDeployer, requestPackUse,
} from '../public/packs.js';
import { createFakeDeployer } from './fixtures/fake-deployer.mjs';

const DT = FIXED_DT;
const PACK_IDS = [
  'energy', 'shield', 'ammo', 'veil', 'field_refit', 'supply_cache',
  'sentry', 'camera', 'pulse_sensor', 'motion_sensor', 'jammer_mast',
];

test('packs: catalogue lists eleven packs and excludes repair', () => {
  assert.deepEqual(Object.keys(PACKS), PACK_IDS);
  assert.equal(PACKS.repair, undefined);
  assert.equal(PACKS.energy.displayName, 'Energy Pack');
  assert.equal(PACKS.energy.kind, 'passive');
  assert.equal(PACKS.energy.rechargeMultiplier, 1.5);
  assert.equal(PACKS.shield.displayName, 'Shield Pack');
  assert.equal(PACKS.shield.kind, 'toggle');
  assert.equal(PACKS.shield.upkeepPerSecond, 0.06);
  assert.equal(PACKS.shield.minActivateEnergy, 0.05);
  assert.equal(PACKS.shield.lockoutSeconds, 1);
  assert.equal(PACKS.shield.absorbPerHp, 0.01);
  assert.deepEqual([...PACKS.shield.legalSuits], ['medium', 'heavy']);
  assert.equal(PACKS.ammo.displayName, 'Ammo Pack');
  assert.equal(PACKS.ammo.shipped, true);
  assert.equal(PACKS.ammo.kind, 'passive');
  assert.equal(PACKS.ammo.rechargeMultiplier, 1);
  assert.equal(PACKS.veil.displayName, 'Veil Pack');
  assert.equal(PACKS.veil.requires, 'sensors');
  assert.equal(PACKS.veil.upkeepPerSecond, 0.08);
  assert.deepEqual([...PACKS.veil.legalSuits], ['light', 'medium']);
  assert.equal(PACKS.field_refit.displayName, 'Field Refit Pack');
  assert.equal(PACKS.field_refit.kind, 'deploy');
  assert.equal(PACKS.field_refit.deployKind, 'field_refit');
  assert.equal(PACKS.supply_cache.displayName, 'Supply Cache Pack');
  assert.equal(PACKS.sentry.displayName, 'Sentry Pack');
  assert.equal(PACKS.camera.displayName, 'Camera Pack');
  assert.equal(PACKS.pulse_sensor.displayName, 'Pulse Sensor Pack');
  assert.equal(PACKS.motion_sensor.displayName, 'Motion Sensor Pack');
  assert.equal(PACKS.jammer_mast.displayName, 'Jammer Mast Pack');
  assert.equal(PACKS.jammer_mast.kind, 'deploy');
  for (const id of ['field_refit', 'supply_cache', 'sentry']) {
    assert.deepEqual([...PACKS[id].legalSuits], ['medium', 'heavy']);
  }
  assert.equal(ammoCapacity('disc', 'light', 'ammo'), 25);
  assert.equal(ammoCapacity('bullet', 'light', 'ammo'), 200);
  assert.equal(ammoCapacity('grenade', 'light', 'ammo'), 15);
  assert.equal(ammoCapacity('mortar', 'heavy', 'ammo'), 12);
  assert.equal(ammoCapacity('mortar', 'light', 'ammo'), 0);
  // Plasma exists since the arsenal merge: 30 base + 20 Ammo Pack bonus (plan section 3.3).
  assert.equal(ammoCapacity('plasma', 'light', 'ammo'), 50);
  assert.equal(ammoCapacity('disc', 'light', 'energy'), 15);
});

test('packs: legal packs per suit with empty registry', () => {
  const registry = createPackRegistry();
  assert.deepEqual(registry, { deployers: {}, sensorsAvailable: false });
  assert.deepEqual(legalPacksFor('light', registry), ['energy', 'ammo']);
  assert.deepEqual(legalPacksFor('medium', registry), ['energy', 'shield', 'ammo']);
  assert.deepEqual(legalPacksFor('heavy', registry), ['energy', 'shield', 'ammo']);
  assert.equal(isPackAvailable('energy', registry), true);
  assert.equal(isPackAvailable('shield', registry), true);
  assert.equal(isPackAvailable('ammo', registry), true);
  assert.equal(isPackAvailable('veil', registry), false);
  assert.equal(isPackAvailable('sentry', registry), false);
  assert.equal(isPackAvailable('repair', registry), false);
  assert.equal(isPackAvailable('none', registry), false);
});

test('packs: energy pack recharge equals current traversal', () => {
  const game = createGame();
  const player = createPlayer('light');
  assert.equal(player.pack, 'energy');
  assert.equal(packGrantsEnergyBoost(player), true);
  assert.equal(packRechargeMultiplier(player), 1.5);
  assert.equal(rechargeRate(SUITS.light, 'energy'), SUITS.light.recharge);
  assert.equal(rechargeRate(SUITS.light, 'shield'), SUITS.light.intrinsicRecharge);
  assert.equal(packRechargeMultiplier({ pack: 'none' }), 1);
  const start = 0.5;
  player.energy = start;
  for (let i = 0; i < 120; i++) stepSimulation(game, player, { jet: false, ski: false }, DT);
  const gain = player.energy - start;
  assert.ok(Math.abs(gain - 0.21) < 1e-9, `gain ${gain}`);
});

test('packs: shield behaviour unchanged after move', () => {
  const source = readFileSync(new URL('./weapons.test.mjs', import.meta.url), 'utf8');
  const required = [
    'shield diversion: hostile damage spends energy first and overflow reaches HP',
    'shield upkeep contention: shield and jets share one pool and do not oscillate at empty',
    'shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation',
    'shield legality: a light suit cannot toggle the shield',
    'render cadence: 30/60/144 Hz with all four weapons and shield match',
  ];
  for (const name of required) assert.ok(source.includes(name), name);
});

test('packs: Q on energy pack is a no-op', () => {
  const pendingRefit = { id: 'refit-1', packId: 'energy' };
  const actor = {
    armourId: 'light',
    energy: 0.42,
    alive: true,
    pack: createPackState('energy'),
    pendingRefit,
    stationService: { id: 'bay' },
  };
  const world = {
    pendingRefit: { id: 'world-refit' },
    stationService: { id: 'world-bay' },
  };
  const packBefore = { ...actor.pack };
  const result = requestPackUse(world, actor, 12);
  assert.equal(result.accepted, false);
  assert.deepEqual(result.events, []);
  assert.equal(actor.energy, 0.42);
  assert.deepEqual(actor.pack, packBefore);
  assert.equal(actor.pendingRefit, pendingRefit);
  assert.deepEqual(world.pendingRefit, { id: 'world-refit' });
  assert.deepEqual(actor.stationService, { id: 'bay' });
  assert.deepEqual(world.stationService, { id: 'world-bay' });
});

test('packs: pack change keeps lockout', () => {
  const T = 480;
  const actor = { pack: createPackState('shield') };
  actor.pack.lockoutUntilTick = T;
  actor.pack.active = true;
  const kept = onPackChanged(actor, 'shield', 10);
  assert.equal(kept, actor.pack);
  assert.equal(actor.pack.active, true);
  assert.equal(actor.pack.lockoutUntilTick, T);
  onPackChanged(actor, 'energy', 20);
  assert.equal(actor.pack.id, 'energy');
  assert.equal(actor.pack.active, false);
  assert.equal(actor.pack.lockoutUntilTick, T);
  assert.equal(actor.pack.consumedId, null);
  onPackChanged(actor, 'shield', 30);
  assert.equal(actor.pack.id, 'shield');
  assert.equal(actor.pack.active, false);
  assert.equal(actor.pack.lockoutUntilTick, T);
  assert.equal(actor.pack.consumedId, null);
});

test('packs: unavailable pack rejected by validateLoadout', () => {
  const registry = createPackRegistry();
  const result = validateLoadout('medium', {
    items: ['disc', 'chaingun', 'grenade', 'repair', 'medical'],
    packId: 'sentry',
    medkits: 1,
  }, registry);
  assert.equal(result.ok, false);
  assert.equal(result.packId, 'sentry');
  assert.match(result.reason, /sentry/);
});

test('packs: none is illegal in presets', () => {
  const result = validateLoadout('light', {
    items: ['disc', 'chaingun', 'grenade'],
    packId: 'none',
    medkits: 1,
  });
  assert.equal(result.ok, false);
  assert.equal(result.packId, 'none');
  assert.match(result.reason, /none/);
});

function lightPreset(packId) {
  return { items: ['disc', 'chaingun', 'grenade'], packId, medkits: 1 };
}

function sensorsOn() {
  const registry = createPackRegistry();
  registry.sensorsAvailable = true;
  return registry;
}

function veilActor(id, team, x, active = false) {
  const pack = createPackState(active ? 'veil' : 'energy');
  if (active) pack.active = true;
  return {
    id,
    team,
    teamId: team,
    armourId: 'light',
    alive: true,
    energy: 1,
    position: { x, y: 0, z: 0 },
    pack,
  };
}

test('veil: hidden until sensors exist', () => {
  const registry = createPackRegistry();
  assert.equal(registry.sensorsAvailable, false);
  assert.ok(!legalPacksFor('light', registry).includes('veil'));
  assert.ok(!legalPacksFor('medium', registry).includes('veil'));
  const hidden = validateLoadout('light', lightPreset('veil'), registry);
  assert.equal(hidden.ok, false);
  assert.equal(hidden.packId, 'veil');
  assert.match(hidden.reason, /veil/);
  const actor = {
    alive: true, energy: 1, armourId: 'light', pack: createPackState('veil'),
  };
  const denied = requestPackUse({ packRegistry: registry }, actor, 1);
  assert.equal(denied.accepted, false);
  assert.deepEqual(denied.events, []);
  assert.equal(actor.pack.active, false);

  registry.sensorsAvailable = true;
  assert.deepEqual(legalPacksFor('light', registry), ['energy', 'ammo', 'veil']);
  assert.deepEqual(legalPacksFor('medium', registry), ['energy', 'shield', 'ammo', 'veil']);
  const shown = validateLoadout('light', lightPreset('veil'), registry);
  assert.equal(shown.ok, true);
});

test('veil: heavy cannot equip', () => {
  const registry = sensorsOn();
  assert.ok(!legalPacksFor('heavy', registry).includes('veil'));
  assert.deepEqual(legalPacksFor('heavy', registry), ['energy', 'shield', 'ammo']);
  const result = validateLoadout('heavy', {
    items: ['disc', 'chaingun', 'grenade', 'mortar'],
    packId: 'veil',
    medkits: 1,
  }, registry);
  assert.equal(result.ok, false);
  assert.equal(result.packId, 'veil');
  assert.match(result.reason, /veil|illegal_pack/);
});

test('veil: activation needs energy', () => {
  const pending = { id: 'refit-1' };
  const worldPending = { id: 'world-refit' };
  const actor = {
    armourId: 'light',
    alive: true,
    energy: 0.04,
    pack: createPackState('veil'),
    pendingRefit: pending,
  };
  const world = { packRegistry: sensorsOn(), pendingRefit: worldPending };
  const rejected = requestPackUse(world, actor, 4);
  assert.equal(rejected.accepted, false);
  assert.deepEqual(rejected.events, []);
  assert.equal(actor.pack.active, false);
  assert.equal(actor.energy, 0.04);
  assert.equal(actor.pendingRefit, pending);
  assert.equal(world.pendingRefit, worldPending);

  actor.energy = 0.05;
  const accepted = requestPackUse(world, actor, 5);
  assert.equal(accepted.accepted, true);
  assert.equal(actor.pack.active, true);
  assert.equal(actor.energy, 0.05);
  assert.equal(actor.pendingRefit, null);
  assert.equal(world.pendingRefit, null);
  assert.equal(accepted.events.length, 1);
  assert.equal(accepted.events[0].type, 'veil_toggled');
  assert.equal(accepted.events[0].on, true);
  assert.equal(accepted.events[0].reason, 'manual');
});

test('veil: idle net recharge', () => {
  const game = createGame();
  const player = createPlayer('light');
  player.pack = createPackState('veil');
  player.pack.active = true;
  player.energy = 0.5;
  for (let i = 0; i < 120; i++) stepSimulation(game, player, { jet: false, ski: false }, DT);
  assert.equal(player.pack.id, 'veil');
  assert.equal(player.pack.active, true);
  assert.ok(Math.abs(player.energy - 0.56) < 1e-9, `energy ${player.energy}`);
});

test('veil: shares the ledger with jets', () => {
  const game = createGame();
  game.actors = [];
  const player = createPlayer('light');
  player.id = 'pilot';
  player.pack = createPackState('veil');
  player.pack.active = true;
  player.energy = 0.2;
  game.actors = [player];
  const request = (SUITS.light.drain + PACKS.veil.upkeepPerSecond) * DT;
  const input = { jet: true, ski: false };
  let depleted = 0;
  let fullTicks = 0;
  let offTick = -1;
  for (let i = 0; i < 200 && offTick < 0; i++) {
    const before = player.energy;
    const fieldsBefore = listVeilFields(game).length;
    stepSimulation(game, player, input, DT);
    assert.ok(player.energy >= 0, `energy ${player.energy}`);
    const events = game.events.filter((event) => event.type === 'veil_depleted');
    depleted += events.length;
    if (player.pack.active) {
      assert.equal(events.length, 0);
      assert.equal(fieldsBefore, 1);
      assert.equal(listVeilFields(game).length, 1);
      const drop = before - player.energy;
      assert.ok(Math.abs(drop - request) < 1e-12, `drop ${drop} request ${request}`);
      fullTicks += 1;
    } else {
      offTick = game.tick;
      assert.equal(events.length, 1);
      assert.equal(events[0].on, false);
      assert.equal(events[0].reason, 'depleted');
      assert.ok(before < request, `p from ${before} / ${request}`);
      assert.equal(fieldsBefore, 1);
      assert.equal(listVeilFields(game).length, 0);
      assert.equal(player.pack.lockoutUntilTick, game.tick + 120);
    }
  }
  assert.equal(offTick, 81);
  assert.equal(fullTicks, 80);
  assert.equal(depleted, 1);
  assert.equal(player.energy, 0);
  for (let i = 0; i < 30; i++) {
    stepSimulation(game, player, input, DT);
    assert.equal(player.energy, 0);
    assert.equal(player.pack.active, false);
    assert.equal(game.events.filter((event) => event.type === 'veil_depleted').length, 0);
    assert.equal(listVeilFields(game).length, 0);
  }
});

test('veil: no reactivation while locked', () => {
  const game = createGame();
  game.packRegistry = sensorsOn();
  const player = createPlayer('light');
  player.energy = 1;
  player.pack = createPackState('veil');
  stepSimulation(game, player, { shieldPressed: true }, DT);
  assert.equal(player.pack.active, true);
  assert.equal(game.tick, 1);
  stepSimulation(game, player, { shieldPressed: true }, DT);
  assert.equal(player.pack.active, false);
  const until = player.pack.lockoutUntilTick;
  assert.equal(until, game.tick + 120);
  assert.equal(game.events.some((event) => event.type === 'veil_toggled' && event.on === false && event.reason === 'manual'), true);
  while (game.tick + 1 < until) {
    stepSimulation(game, player, { shieldPressed: true }, DT);
    assert.equal(player.pack.active, false);
    assert.ok(game.tick < until);
    assert.equal(game.events.some((event) => event.type === 'veil_toggled' || event.type === 'veil_depleted'), false);
  }
  assert.equal(game.tick + 1, until);
  stepSimulation(game, player, { shieldPressed: true }, DT);
  assert.equal(game.tick, until);
  assert.equal(player.pack.active, true);
  assert.equal(game.events.some((event) => event.type === 'veil_toggled' && event.on === true), true);
});

test('veil: field membership', () => {
  const wearer = veilActor('wearer', 'home', 0, true);
  const near = veilActor('near', 'home', 17.9);
  const edge = veilActor('edge', 'home', 18);
  const far = veilActor('far', 'home', 18.1);
  const foe = veilActor('foe', 'enemy', 5);
  const other = veilActor('b-wearer', 'home', 40, true);
  const world = { actors: [other, wearer, near, edge, far, foe] };
  const centreY = SUITS.light.capsuleHeight / 2;
  const fields = listVeilFields(world);
  assert.deepEqual(fields.map((field) => field.ownerId), ['b-wearer', 'wearer']);
  const home = fields.find((field) => field.ownerId === 'wearer');
  assert.equal(home.sourceId, 'veil:wearer');
  assert.equal(home.team, 'home');
  assert.equal(home.radius, 18);
  assert.equal(home.center.x, 0);
  assert.equal(home.center.y, centreY);
  assert.equal(home.center.z, 0);

  assert.equal(isActorVeiledFrom(world, near, 'enemy'), true);
  assert.equal(isActorVeiledFrom(world, edge, 'enemy'), true);
  assert.equal(isActorVeiledFrom(world, far, 'enemy'), false);
  assert.equal(isActorVeiledFrom(world, foe, 'home'), false);
  assert.equal(isActorVeiledFrom(world, foe, 'raiders'), false);
  assert.equal(isActorVeiledFrom(world, near, 'home'), false);
  assert.equal(isActorVeiledFrom(world, wearer, 'enemy'), true);
  assert.equal(isActorVeiledFrom(world, wearer, 'home'), false);
  assert.equal(isActorVeiledFrom(world, near, 'raiders'), true);
});

test('veil: field absent on depletion tick', () => {
  const game = createGame();
  const player = createPlayer('light');
  player.id = 'pilot';
  player.pack = createPackState('veil');
  player.pack.active = true;
  player.energy = 0.2;
  game.actors = [player];
  const request = (SUITS.light.drain + PACKS.veil.upkeepPerSecond) * DT;
  let offTick = -1;
  for (let i = 0; i < 200 && offTick < 0; i++) {
    const before = player.energy;
    const listed = listVeilFields(game).length;
    stepSimulation(game, player, { jet: true }, DT);
    const depleted = game.events.filter((event) => event.type === 'veil_depleted');
    if (depleted.length === 0) {
      assert.equal(player.pack.active, true);
      assert.equal(listed, 1);
      assert.equal(listVeilFields(game).length, 1);
      assert.ok(before + 1e-12 >= request);
    } else {
      offTick = game.tick;
      assert.equal(depleted.length, 1);
      assert.equal(listed, 1);
      assert.equal(player.pack.active, false);
      assert.deepEqual(listVeilFields(game), []);
      assert.ok(before < request);
    }
  }
  assert.equal(offTick, 81);
});

test('veil: refit and death', () => {
  const wearer = veilActor('pilot', 'home', 0, true);
  wearer.pack.lockoutUntilTick = 480;
  const world = { actors: [wearer] };
  assert.equal(listVeilFields(world).length, 1);
  onPackChanged(wearer, 'energy', 10);
  assert.equal(wearer.pack.id, 'energy');
  assert.equal(wearer.pack.active, false);
  assert.equal(wearer.pack.lockoutUntilTick, 480);
  assert.deepEqual(listVeilFields(world), []);

  const kept = veilActor('pilot', 'home', 0, true);
  kept.pack.lockoutUntilTick = 480;
  const same = onPackChanged(kept, 'veil', 11);
  assert.equal(same, kept.pack);
  assert.equal(kept.pack.id, 'veil');
  assert.equal(kept.pack.active, true);
  assert.equal(kept.pack.lockoutUntilTick, 480);
  assert.equal(listVeilFields({ actors: [kept] }).length, 1);

  const game = createGame();
  const player = createPlayer('light');
  player.id = 'pilot';
  player.pack = createPackState('veil');
  player.pack.active = true;
  player.pack.lockoutUntilTick = 480;
  player.hp = 30;
  game.actors = [player];
  assert.equal(listVeilFields(game).length, 1);
  applyHostileDamage(game, player, 100);
  assert.equal(player.alive, false);
  assert.equal(player.pack.id, 'veil');
  assert.equal(player.pack.active, false);
  assert.equal(player.pack.lockoutUntilTick, 480);
  assert.deepEqual(listVeilFields(game), []);
  const deaths = game.events.filter((event) => event.type === 'veil_toggled' && event.reason === 'death');
  assert.equal(deaths.length, 1);
  assert.equal(deaths[0].on, false);
  assert.equal(game.events.filter((event) => event.type === 'veil_depleted').length, 0);
  assert.equal(game.events.filter((event) => event.type === 'player_died').length, 1);

  restartPackState(player);
  assert.equal(player.pack.id, 'veil');
  assert.equal(player.pack.active, false);
  assert.equal(player.pack.lockoutUntilTick, 0);
  assert.equal(player.shieldLockout, 0);

  const live = createGame();
  const body = createPlayer('light');
  body.pack = createPackState('veil');
  body.pack.active = true;
  body.pack.lockoutUntilTick = 900;
  body.shieldLockout = 0.4;
  clearAttempt(body, live, 'light');
  assert.equal(body.alive, true);
  assert.equal(body.pack, 'energy');
  assert.equal(body.shieldLockout, 0);
  assert.equal(body.shieldActive, false);
  assert.equal(body.energy, 1);
});

const WAIT_TICKS = 42;

function feetY(x, z) {
  return heightAt(x, z) + 0.035;
}

function stand(player, base = 'home') {
  const spot = servicePositions(base)[4];
  player.position = { x: spot.x, y: feetY(spot.x, spot.z), z: spot.z };
  player.velocity = { x: 0, y: 0, z: 0 };
  player.grounded = true;
}

function idleStep(game, player, input = {}, times = 1) {
  const still = { fire: false, jet: false, ski: false, forward: 0, right: 0, yaw: 0, pitch: 0 };
  for (let i = 0; i < times; i++) stepSimulation(game, player, { ...still, ...input }, DT);
}

test('ammo pack: extended capacities', () => {
  assert.equal(ammoCapacity('disc', 'light', 'ammo'), 25);
  assert.equal(ammoCapacity('bullet', 'light', 'ammo'), 200);
  assert.equal(ammoCapacity('grenade', 'light', 'ammo'), 15);
  assert.equal(ammoCapacity('mortar', 'heavy', 'ammo'), 12);
  assert.equal(ammoCapacity('mortar', 'light', 'ammo'), 0);
  assert.equal(ammoCapacity('plasma', 'light', 'ammo'), 50);
  assert.equal(ammoCapacity('disc', 'light', 'energy'), 15);
  // Hand items: Tribes 1 counts and Ammo Pack bonus (+10 grenades, +5 mines).
  assert.deepEqual(handCapacity('light', 'ammo'), { handGrenade: 15, mine: 8, beacon: 4 });
  assert.deepEqual(handCapacity('heavy', 'ammo'), { handGrenade: 18, mine: 8, beacon: 4 });
  assert.deepEqual(handCapacity('light', 'energy'), { handGrenade: 5, mine: 3, beacon: 3 });
});

test('ammo pack: slower recharge', () => {
  const game = createGame();
  const player = createPlayer('light');
  player.pack = 'ammo';
  player.energy = 0.5;
  idleStep(game, player, {}, 120);
  assert.ok(Math.abs(player.energy - 0.64) <= 1e-9, `energy ${player.energy}`);
});

test('ammo pack: refit off clamps', () => {
  const game = createGame();
  const player = createPlayer('heavy');
  const worn = {
    ...defaultPresetRecord('heavy'),
    items: ['disc', 'chaingun', 'grenade', 'mortar'],
    packId: 'ammo',
  };
  restartExercise(player, game, worn);
  idleStep(game, player);
  assert.equal(player.ammo.bullet, 300);
  player.ammo.disc = 15;
  player.ammo.grenade = 15;
  player.ammo.mortar = 8;
  player.hand.handGrenade = 15;
  player.hand.mine = 1;
  player.hand.beacon = 3;
  stand(player);
  const energy = { ...worn, packId: 'energy' };
  idleStep(game, player, { pendingPreset: energy, refitPressed: true });
  idleStep(game, player, {}, 41);
  assert.equal(player.pack, 'energy');
  assert.equal(player.ammo.bullet, 200);
  assert.equal(player.ammo.disc, 15);
  assert.equal(player.ammo.grenade, 15);
  assert.equal(player.ammo.mortar, 8);
  assert.equal(player.hand.handGrenade, 8);
  assert.equal(player.hand.mine, 3);
  assert.equal(player.hand.beacon, 3);
});

test('ammo pack: refit on does not grant rounds', () => {
  const game = createGame();
  const player = createPlayer('light');
  idleStep(game, player);
  player.ammo.disc = 15;
  player.ammo.bullet = 100;
  player.ammo.grenade = 10;
  player.hand.handGrenade = 1;
  stand(player);
  const ammo = { ...defaultPresetRecord('light'), packId: 'ammo' };
  idleStep(game, player, { pendingPreset: ammo, refitPressed: true });
  idleStep(game, player, {}, 41);
  assert.equal(player.pack, 'ammo');
  assert.equal(player.ammo.disc, 15);
  assert.equal(player.ammo.bullet, 100);
  assert.equal(player.ammo.grenade, 10);
  assert.equal(player.hand.handGrenade, 1);
  assert.equal(player.hand.mine, 8); // A refit restocks mines (Tribes 1); supply never does.
  assert.equal(player.hand.beacon, 3);
});

test('ammo pack: station fills extended pool in one second', () => {
  const game = createGame();
  const player = createPlayer('light');
  const worn = { ...defaultPresetRecord('light'), packId: 'ammo' };
  restartExercise(player, game, worn);
  idleStep(game, player);
  player.ammo.disc = 0;
  player.hand.handGrenade = 0;
  player.handSupply.handGrenade = 0;
  stand(player);
  idleStep(game, player, {}, WAIT_TICKS);
  assert.equal(player.ammo.disc, 0);
  assert.equal(player.hand.handGrenade, 0);
  idleStep(game, player, {}, 119);
  assert.equal(player.ammo.disc, 24);
  assert.equal(player.hand.handGrenade, 14);
  idleStep(game, player);
  assert.equal(player.ammo.disc, 25);
  assert.equal(player.hand.handGrenade, 15);
  idleStep(game, player, {}, 30);
  assert.equal(player.ammo.disc, 25);
  assert.equal(player.hand.handGrenade, 15);
});

test('ammo pack: spawn grants extended capacity', () => {
  const game = createGame();
  const player = createPlayer('light');
  const worn = { ...defaultPresetRecord('light'), packId: 'ammo' };
  restartExercise(player, game, worn);
  assert.equal(player.pack, 'ammo');
  assert.equal(player.ammo.disc, 25);
  assert.equal(player.ammo.bullet, 200);
  assert.equal(player.ammo.grenade, 15);
  idleStep(game, player);
  assert.deepEqual(player.hand, handCapacity('light', 'ammo'));
});

test('ammo pack: medkit cap unchanged', () => {
  const game = createGame();
  const player = createPlayer('light');
  player.pack = 'ammo';
  player.medkits = 1;
  stand(player);
  idleStep(game, player, {}, WAIT_TICKS + 200);
  assert.equal(player.medkits, 1);
  player.medkits = 0;
  idleStep(game, player, {}, 119);
  assert.equal(player.medkits, 0);
  idleStep(game, player);
  assert.equal(player.medkits, 1);
  idleStep(game, player, {}, 120);
  assert.equal(player.medkits, 1);
});

test('ammo pack: Q does nothing', () => {
  const actor = {
    armourId: 'medium',
    energy: 0.5,
    alive: true,
    pack: 'ammo',
    ammo: { disc: 15 },
    medkits: 1,
  };
  const result = requestPackUse({}, actor, 4);
  assert.equal(result.accepted, false);
  assert.deepEqual(result.events, []);
  assert.equal(actor.pack, 'ammo');
  assert.equal(actor.ammo.disc, 15);
  assert.equal(actor.energy, 0.5);
  assert.equal(actor.medkits, 1);
});

function packId(actor) {
  return typeof actor.pack === 'string' ? actor.pack : actor.pack?.id;
}

function sentryCarrier(extra = {}) {
  return {
    id: 'pilot',
    armourId: 'medium',
    suitId: 'medium',
    team: 'home',
    teamId: 'home',
    alive: true,
    hp: 150,
    energy: 0,
    grounded: true,
    position: { x: 4, y: 5, z: 6 },
    velocity: { x: 1, y: 0, z: -2 },
    slots: ['disc', 'chaingun', 'repair'],
    selected: 'disc',
    itemState: {
      disc: { cooldown: 0, shotIndex: 0, readyTick: 5 },
      chaingun: { cooldown: 0, shotIndex: 0, readyTick: 1000 },
    },
    medkit: { delivered: 1, elapsed: 0.2 },
    pack: createPackState('sentry'),
    ...extra,
  };
}

test('deploy: row appears only after registration', () => {
  const registry = createPackRegistry();
  const fake = createFakeDeployer();
  assert.deepEqual(legalPacksFor('medium', registry), ['energy', 'shield', 'ammo']);
  assert.ok(!legalPacksFor('light', registry).includes('sentry'));
  assert.equal(isPackAvailable('sentry', registry), false);
  registerDeployer(registry, 'sentry', fake);
  assert.deepEqual(legalPacksFor('medium', registry), ['energy', 'shield', 'ammo', 'sentry']);
  assert.deepEqual(legalPacksFor('heavy', registry), ['energy', 'shield', 'ammo', 'sentry']);
  assert.deepEqual(legalPacksFor('light', registry), ['energy', 'ammo']);
  assert.equal(isPackAvailable('sentry', registry), true);
  assert.equal(isPackAvailable('camera', registry), false);
});

test('deploy: validate failure consumes nothing', () => {
  const pending = { id: 'refit-1' };
  const worldPending = { id: 'world-refit' };
  const service = { id: 'bay' };
  const actor = sentryCarrier({
    pendingRefit: pending,
    stationService: service,
    refit: { id: 9, ticks: 4 },
  });
  const world = {
    packRegistry: createPackRegistry(),
    pendingRefit: worldPending,
    stationService: { id: 'world-bay' },
    phase: 'outbound',
  };
  const fake = createFakeDeployer({
    validate: { ok: false, reason: 'Surface too steep' },
    commit: { ok: true, objectId: 'should-not-exist' },
  });
  registerDeployer(world.packRegistry, 'sentry', fake);
  const result = requestPackUse(world, actor, 12);
  assert.equal(result.accepted, false);
  assert.equal(result.reason, 'Surface too steep');
  assert.equal(result.events.length, 1);
  assert.equal(result.events[0].type, 'pack_deploy_rejected');
  assert.equal(result.events[0].packId, 'sentry');
  assert.equal(result.events[0].reason, 'Surface too steep');
  assert.equal(fake.calls.filter((call) => call.op === 'validate').length, 1);
  assert.equal(fake.calls.filter((call) => call.op === 'commit').length, 0);
  assert.equal(actor.pack.id, 'sentry');
  assert.equal(actor.pack.consumedId, null);
  assert.equal(actor.pendingRefit, pending);
  assert.equal(world.pendingRefit, worldPending);
  assert.equal(actor.stationService, service);
  assert.equal(actor.refit.id, 9);
  assert.equal(actor.energy, 0);
  assert.equal(actor.medkit.delivered, 1);
});

test('deploy: commit failure consumes nothing', () => {
  const pending = { id: 'refit-2' };
  const transform = { position: { x: 8, y: 1, z: 2 } };
  const actor = sentryCarrier({ pendingRefit: pending, refit: { id: 3, ticks: 1 } });
  const world = { packRegistry: createPackRegistry(), pendingRefit: pending, phase: 'ready' };
  const fake = createFakeDeployer({
    validate: { ok: true, transform },
    commit: { ok: false, reason: 'Team limit reached' },
  });
  registerDeployer(world.packRegistry, 'sentry', fake);
  const result = requestPackUse(world, actor, 20);
  assert.equal(result.accepted, false);
  assert.equal(result.reason, 'Team limit reached');
  assert.equal(result.events.length, 1);
  assert.equal(result.events[0].type, 'pack_deploy_rejected');
  assert.equal(result.events[0].packId, 'sentry');
  assert.equal(result.events[0].reason, 'Team limit reached');
  assert.equal(fake.calls.filter((call) => call.op === 'validate').length, 1);
  assert.equal(fake.calls.filter((call) => call.op === 'commit').length, 1);
  assert.equal(fake.calls[1].transform, transform);
  assert.equal(actor.pack.id, 'sentry');
  assert.equal(actor.pack.consumedId, null);
  assert.equal(actor.pendingRefit, pending);
  assert.equal(world.pendingRefit, pending);
  assert.equal(actor.refit.id, 3);
  assert.equal(actor.medkit.delivered, 1);
});

test('deploy: success consumes the pack', () => {
  const pending = { id: 'refit-3' };
  const transform = { position: { x: 12, y: 34, z: 56 } };
  const actor = sentryCarrier({
    pendingRefit: pending,
    stationService: { id: 'bay' },
    refit: { id: 4, ticks: 2 },
  });
  const world = {
    packRegistry: createPackRegistry(),
    pendingRefit: { id: 'world-refit' },
    stationService: { id: 'world-bay' },
    phase: 'outbound',
  };
  const fake = createFakeDeployer({
    validate: { ok: true, transform },
    commit: { ok: true, objectId: 'sentry-object' },
  });
  registerDeployer(world.packRegistry, 'sentry', fake);
  const tick = 40;
  const result = requestPackUse(world, actor, tick);
  assert.equal(result.accepted, true);
  assert.equal(actor.pack.id, 'none');
  assert.equal(actor.pack.consumedId, 'sentry');
  assert.equal(result.events.length, 1);
  assert.equal(result.events[0].type, 'pack_deployed');
  assert.equal(result.events[0].packId, 'sentry');
  assert.equal(result.events[0].deployKind, 'sentry');
  assert.equal(result.events[0].objectId, 'sentry-object');
  assert.deepEqual(result.events[0].position, { x: 12, y: 34, z: 56 });
  assert.ok(actor.itemState.disc.readyTick >= tick + 30);
  assert.equal(actor.itemState.chaingun.readyTick, 1000);
  assert.ok(actor.itemState.repair.readyTick >= tick + 30);
  assert.equal(actor.pendingRefit, null);
  assert.equal(world.pendingRefit, null);
  assert.equal(actor.stationService, null);
  assert.equal(world.stationService, null);
  assert.equal(actor.refit, null);
  assert.equal(actor.medkit.delivered, 1);
  assert.equal(actor.energy, 0);
  assert.equal(fake.calls.filter((call) => call.op === 'commit').length, 1);
});

test('deploy: request carries authoritative pose', () => {
  const game = createGame();
  const fake = createFakeDeployer({
    validate: { ok: true, transform: { position: { x: 1, y: 2, z: 3 } } },
    commit: { ok: true, objectId: 'pose-sentry' },
  });
  registerDeployer(game.packRegistry, 'sentry', fake);
  const player = createPlayer('medium');
  player.pack = 'sentry';
  player.energy = 0;
  const start = { x: player.position.x, y: player.position.y, z: player.position.z };
  const yaw = 0.4;
  const pitch = -0.25;
  const discs = player.ammo.disc;
  stepSimulation(game, player, { shieldPressed: true, fire: true, yaw, pitch, forward: 1 }, DT);
  assert.equal(fake.calls.length, 2);
  const request = fake.calls[0].request;
  assert.equal(fake.calls[1].request, request);
  assert.deepEqual(request.feet, start);
  assert.deepEqual(request.eye, {
    x: start.x,
    y: start.y + SUITS.medium.eyeHeight,
    z: start.z,
  });
  assert.deepEqual(request.aimDir, aimFromAngles(yaw, pitch));
  assert.equal(request.team, 'home');
  assert.equal(request.suitId, 'medium');
  assert.notDeepEqual(player.position, start);
  assert.equal(player.ammo.disc, discs);
  assert.ok(player.itemState.disc.readyTick >= game.tick + 30);
  assert.ok(player.itemState.chaingun.readyTick >= game.tick + 30);
  assert.equal(packId(player), 'none');
  assert.equal(player.pack.consumedId, 'sentry');
  assert.equal(game.packPose, undefined);
});

test('deploy: dead or frozen actor cannot deploy', () => {
  const registry = createPackRegistry();
  const fake = createFakeDeployer();
  registerDeployer(registry, 'sentry', fake);
  const actor = sentryCarrier();
  const world = { packRegistry: registry, phase: 'outbound' };
  actor.alive = false;
  const dead = requestPackUse(world, actor, 3);
  assert.equal(dead.accepted, false);
  assert.equal(dead.reason, 'Cannot deploy now');
  assert.deepEqual(dead.events, []);
  actor.alive = true;
  actor.hp = 0;
  const drained = requestPackUse(world, actor, 4);
  assert.equal(drained.accepted, false);
  assert.equal(fake.calls.length, 0);
  actor.hp = 150;
  world.phase = 'complete';
  const finished = requestPackUse(world, actor, 5);
  assert.equal(finished.accepted, false);
  assert.equal(finished.reason, 'Cannot deploy now');
  world.phase = 'failed';
  requestPackUse(world, actor, 6);
  assert.equal(fake.calls.length, 0);
  assert.equal(actor.pack.id, 'sentry');

  const game = createGame();
  registerDeployer(game.packRegistry, 'sentry', fake);
  const player = createPlayer('medium');
  player.pack = 'sentry';
  player.alive = false;
  stepSimulation(game, player, { shieldPressed: true }, DT);
  player.alive = true;
  player.hp = 150;
  game.phase = 'complete';
  stepSimulation(game, player, { shieldPressed: true }, DT);
  game.phase = 'failed';
  stepSimulation(game, player, { shieldPressed: true }, DT);
  assert.equal(fake.calls.length, 0);
});

test('deploy: recharge after deploy is intrinsic', () => {
  assert.equal(packRechargeMultiplier({ pack: 'none' }), 1);
  assert.equal(packRechargeMultiplier({ pack: createPackState('none') }), 1);
  const game = createGame();
  const player = createPlayer('light');
  player.pack = createPackState('none');
  player.pack.consumedId = 'sentry';
  player.energy = 0.5;
  idleStep(game, player, {}, 120);
  assert.ok(Math.abs(player.energy - 0.64) <= 1e-9, `energy ${player.energy}`);
});

test('deploy: station restock after two seconds', () => {
  const game = createGame();
  const player = createPlayer('medium');
  player.pack = createPackState('none');
  player.pack.consumedId = 'sentry';
  stand(player);
  idleStep(game, player, {}, 42);
  assert.equal(packId(player), 'none');
  assert.equal(player.packRestockTicks || 0, 0);
  idleStep(game, player, {}, 239);
  assert.equal(packId(player), 'none');
  assert.equal(player.pack.consumedId, 'sentry');
  assert.equal(player.packRestockTicks, 239);
  idleStep(game, player);
  assert.equal(packId(player), 'sentry');
  assert.equal(player.pack.consumedId, null);
  const restocked = game.events.filter((event) => event.type === 'pack_restocked');
  assert.equal(restocked.length, 1);
  assert.equal(restocked[0].packId, 'sentry');

  const interrupted = createGame();
  const user = createPlayer('medium');
  user.pack = createPackState('none');
  user.pack.consumedId = 'sentry';
  stand(user);
  idleStep(interrupted, user, {}, 42 + 200);
  assert.equal(user.packRestockTicks, 200);
  assert.equal(packId(user), 'none');
  user.position = { x: HOME.x, y: feetY(HOME.x, HOME.z), z: HOME.z };
  user.velocity = { x: 0, y: 0, z: 0 };
  idleStep(interrupted, user);
  assert.equal(user.packRestockTicks, 0);
  stand(user);
  idleStep(interrupted, user, {}, 42 + 239);
  assert.equal(packId(user), 'none');
  idleStep(interrupted, user);
  assert.equal(packId(user), 'sentry');
  assert.equal(interrupted.events.filter((event) => event.type === 'pack_restocked').length, 1);
});

test('deploy: pause freezes restock progress', () => {
  const game = createGame();
  const player = createPlayer('medium');
  player.pack = createPackState('none');
  player.pack.consumedId = 'sentry';
  stand(player);
  idleStep(game, player, {}, 42 + 100);
  assert.equal(player.packRestockTicks, 100);
  pauseStations(game, [player]);
  assert.equal(player.packRestockTicks, 100);
  idleStep(game, player);
  assert.equal(player.packRestockTicks, 100);
  resumeStations(game);
  idleStep(game, player, {}, 42 + 139);
  assert.equal(packId(player), 'none');
  assert.equal(player.packRestockTicks, 239);
  idleStep(game, player);
  assert.equal(packId(player), 'sentry');
  assert.equal(game.events.filter((event) => event.type === 'pack_restocked').length, 1);
});

test('deploy: refit replaces none', () => {
  const game = createGame();
  const player = createPlayer('medium');
  stand(player);
  player.pack = createPackState('none');
  player.pack.consumedId = 'sentry';
  player.pack.lockoutUntilTick = 80;
  const energy = { ...defaultPresetRecord('medium'), packId: 'energy' };
  idleStep(game, player, { pendingPreset: energy, refitPressed: true });
  idleStep(game, player, {}, 41);
  assert.equal(packId(player), 'energy');
  assert.equal(player.pack.consumedId, null);
  assert.equal(player.pack.lockoutUntilTick, 80);

  player.refitCooldownTicks = 0;
  registerDeployer(game.packRegistry, 'sentry', createFakeDeployer());
  const sentry = { ...defaultPresetRecord('medium'), packId: 'sentry' };
  idleStep(game, player, { pendingPreset: sentry, refitPressed: true });
  idleStep(game, player, {}, 41);
  assert.equal(packId(player), 'sentry');
  assert.equal(player.pack.consumedId, null);
});

test('deploy: rejection notices coalesce', () => {
  const actor = sentryCarrier();
  const world = { packRegistry: createPackRegistry(), phase: 'ready' };
  const fake = createFakeDeployer({
    validate: { ok: false, reason: 'Surface too steep' },
  });
  registerDeployer(world.packRegistry, 'sentry', fake);
  let rejected = 0;
  let notices = 0;
  for (let i = 0; i < 10; i++) {
    const result = requestPackUse(world, actor, i * 6);
    assert.equal(result.accepted, false);
    rejected += 1;
    notices += result.events.filter((event) => event.type === 'pack_deploy_rejected').length;
  }
  assert.equal(rejected, 10);
  assert.equal(notices, 1);
  assert.equal(fake.calls.filter((call) => call.op === 'commit').length, 0);
  assert.equal(actor.pack.id, 'sentry');
  const again = requestPackUse(world, actor, 60);
  assert.equal(again.accepted, false);
  assert.equal(again.events.filter((event) => event.type === 'pack_deploy_rejected').length, 1);
});
