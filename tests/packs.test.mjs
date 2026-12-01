import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createPlayer, FIXED_DT } from '../public/physics.js';
import { clearAttempt, createGame, stepSimulation } from '../public/game.js';
import { rechargeRate } from '../public/resources.js';
import { SUITS } from '../public/weapons.js';
import { defaultPresetRecord, handCapacity, validateLoadout } from '../public/loadouts.js';
import { restartExercise } from '../public/stations.js';
import { heightAt } from '../public/terrain.js';
import { servicePositions } from '../public/world-layout.js';
import { applyHostileDamage, restartPackState } from '../public/combat.js';
import {
  PACKS, ammoCapacity, createPackRegistry, createPackState, isActorVeiledFrom,
  isPackAvailable, legalPacksFor, listVeilFields, onPackChanged,
  packGrantsEnergyBoost, packRechargeMultiplier, requestPackUse,
} from '../public/packs.js';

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
  assert.deepEqual(handCapacity('light', 'ammo'), { handGrenade: 5, mine: 3, beacon: 4 });
  assert.deepEqual(handCapacity('heavy', 'ammo'), { handGrenade: 7, mine: 4, beacon: 4 });
  assert.deepEqual(handCapacity('light', 'energy'), { handGrenade: 3, mine: 2, beacon: 3 });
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
  player.hand.handGrenade = 7;
  player.hand.mine = 3;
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
  assert.equal(player.hand.handGrenade, 5);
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
  assert.equal(player.hand.mine, 2);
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
  assert.equal(player.hand.handGrenade, 4);
  idleStep(game, player);
  assert.equal(player.ammo.disc, 25);
  assert.equal(player.hand.handGrenade, 5);
  idleStep(game, player, {}, 30);
  assert.equal(player.ammo.disc, 25);
  assert.equal(player.hand.handGrenade, 5);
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
