import test from 'node:test';
import assert from 'node:assert/strict';
import { AMMO_CAPACITY, SUITS } from '../public/weapons.js';
import {
  ammoPools, createEquippedLoadout, defaultPresetRecord, validateLoadout,
} from '../public/loadouts.js';

const UNIVERSAL = ['disc', 'chaingun', 'grenade', 'repair', 'medical'];

test('loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more', () => {
  assert.equal(SUITS.light.slots, 3);
  assert.equal(SUITS.medium.slots, 5);
  assert.equal(SUITS.heavy.slots, 4);
  const cases = [
    ['light', UNIVERSAL.slice(0, 3)],
    ['medium', UNIVERSAL.slice(0, 5)],
    ['heavy', ['disc', 'chaingun', 'grenade', 'repair']],
  ];
  for (const [suit, items] of cases) {
    const accepted = validateLoadout(suit, { items, pack: 'energy', medkits: 1 });
    assert.equal(accepted.ok, true, suit);
    assert.equal(accepted.count, items.length);
    assert.equal(accepted.capacity, SUITS[suit].slots);
    const rejected = validateLoadout(suit, { items: [...items, 'disc'], pack: 'energy', medkits: 1 });
    assert.equal(rejected.ok, false, suit);
    assert.equal(rejected.reason, 'over_capacity');
    assert.equal(rejected.capacity, SUITS[suit].slots);
    assert.equal(rejected.count, items.length + 1);
  }
});

test('loadout legality: mortar, shield, duplicates and the default presets', () => {
  const lightMortar = validateLoadout('light', { items: ['disc', 'mortar', 'grenade'] });
  assert.equal(lightMortar.ok, false);
  assert.equal(lightMortar.reason, 'mortar_requires_heavy');
  const mediumMortar = validateLoadout('medium', {
    items: ['mortar', 'chaingun', 'grenade', 'repair', 'medical'],
  });
  assert.equal(mediumMortar.ok, false);
  assert.equal(mediumMortar.reason, 'mortar_requires_heavy');
  const heavyMortar = validateLoadout('heavy', { items: ['disc', 'mortar', 'repair'] });
  assert.equal(heavyMortar.ok, true);

  const lightShield = validateLoadout('light', { items: ['disc', 'chaingun', 'grenade'], pack: 'shield' });
  assert.equal(lightShield.ok, false);
  assert.equal(lightShield.reason, 'shield_requires_medium_or_heavy');
  assert.equal(validateLoadout('medium', { items: ['disc'], pack: 'shield' }).ok, true);
  assert.equal(validateLoadout('heavy', { items: ['disc'], packId: 'shield' }).ok, true);

  const duplicate = validateLoadout('light', { items: ['disc', 'disc', 'grenade'] });
  assert.equal(duplicate.ok, false);
  assert.equal(duplicate.reason, 'duplicate');
  assert.equal(duplicate.itemId, 'disc');

  for (const suit of ['light', 'medium', 'heavy']) {
    const record = defaultPresetRecord(suit);
    const result = validateLoadout(record.armourId, record);
    assert.equal(result.ok, true, suit);
    assert.equal(record.packId, 'energy');
    assert.equal(record.medkits, 1);
    assert.equal(record.items.length, SUITS[suit].slots);
  }
});

test('ammo pools exist only for equipped items and match suit capacities', () => {
  const light = createEquippedLoadout('light');
  assert.deepEqual(light.ammo, { disc: 15, bullet: 100, grenade: 10 });
  assert.equal(light.ammo.mortar, undefined);
  assert.equal(Object.hasOwn(light.ammo, 'bullet'), true);

  const unequipped = ammoPools('light', ['disc', 'grenade']);
  assert.deepEqual(unequipped, { disc: 15, grenade: 10 });
  assert.equal(Object.hasOwn(unequipped, 'bullet'), false);
  assert.equal(Object.hasOwn(unequipped, 'mortar'), false);

  const medium = ammoPools('medium', ['disc', 'chaingun', 'grenade', 'repair', 'medical']);
  assert.deepEqual(medium, {
    disc: AMMO_CAPACITY.disc.medium,
    bullet: AMMO_CAPACITY.bullet.medium,
    grenade: AMMO_CAPACITY.grenade.medium,
  });
  assert.equal(Object.hasOwn(medium, 'mortar'), false);
  assert.equal(medium.bullet, 150);
  assert.equal(medium.disc, 15);
  assert.equal(medium.grenade, 10);

  const heavy = createEquippedLoadout('heavy');
  assert.deepEqual(heavy.ammo, { disc: 15, grenade: 15, mortar: 8 });
  assert.equal(Object.hasOwn(heavy.ammo, 'bullet'), false);
  assert.equal(heavy.ammo.mortar, AMMO_CAPACITY.mortar.heavy);
  assert.equal(heavy.ammo.grenade, AMMO_CAPACITY.grenade.heavy);
  assert.equal(ammoPools('heavy', ['repair']).mortar, undefined);
  assert.deepEqual(ammoPools('heavy', ['repair']), {});
});
