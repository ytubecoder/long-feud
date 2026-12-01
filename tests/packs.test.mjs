import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createPlayer, FIXED_DT } from '../public/physics.js';
import { createGame, stepSimulation } from '../public/game.js';
import { rechargeRate } from '../public/resources.js';
import { SUITS } from '../public/weapons.js';
import { validateLoadout } from '../public/loadouts.js';
import {
  PACKS, ammoCapacity, createPackRegistry, createPackState, isPackAvailable,
  legalPacksFor, onPackChanged, packGrantsEnergyBoost, packRechargeMultiplier,
  requestPackUse,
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
  assert.equal(PACKS.ammo.shipped, false);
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
  assert.deepEqual(legalPacksFor('light', registry), ['energy']);
  assert.deepEqual(legalPacksFor('medium', registry), ['energy', 'shield']);
  assert.deepEqual(legalPacksFor('heavy', registry), ['energy', 'shield']);
  assert.equal(isPackAvailable('energy', registry), true);
  assert.equal(isPackAvailable('shield', registry), true);
  assert.equal(isPackAvailable('ammo', registry), false);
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
