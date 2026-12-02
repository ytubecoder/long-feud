import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultPresetRecord } from '../public/loadouts.js';
import { MIN_PRESETS, PRESET_KEY, PRESET_VERSION, createPresetBook } from '../public/presets.js';

function memory() {
  const map = new Map();
  return {
    getItem(key) { return map.has(key) ? map.get(key) : null; },
    setItem(key, value) { map.set(key, String(value)); },
    raw(key) { return map.get(key); },
  };
}

function storedPreset(preset) {
  return {
    id: preset.id,
    name: preset.name,
    armourId: preset.armourId,
    items: preset.items,
    packId: preset.packId,
    revision: preset.revision,
  };
}

test('presets round-trip through versioned storage', () => {
  const storage = memory();
  const book = createPresetBook(storage);
  assert.equal(book.notices().length, 0);
  assert.equal(book.record().version, PRESET_VERSION);
  assert.equal(book.autoRefit(), false);
  assert.equal(book.selectedId(), 'light');
  assert.equal(book.list().length, MIN_PRESETS);
  const created = book.create('Raid');
  assert.equal(created.ok, true);
  const edited = book.edit(created.preset.id, { items: ['disc', 'grenade'], packId: 'energy', armourId: 'light' });
  assert.equal(edited.saved, true);
  book.rename(created.preset.id, 'Raid kit');
  book.select('medium');
  book.setAutoRefit(true);
  const again = createPresetBook(storage);
  assert.equal(again.notices().length, 0);
  assert.equal(again.record().version, PRESET_VERSION);
  assert.equal(again.selectedId(), 'medium');
  assert.equal(again.autoRefit(), true);
  const raid = again.list().find((preset) => preset.id === created.preset.id);
  assert.equal(raid.name, 'Raid kit');
  assert.deepEqual(raid.items, ['disc', 'grenade']);
  assert.deepEqual(again.list().map((preset) => preset.id).slice(0, 3), ['light', 'medium', 'heavy']);
});

test('the stored record carries the version field and omits live resources', () => {
  const storage = memory();
  const book = createPresetBook(storage);
  book.edit('light', {
    items: ['disc', 'chaingun'],
    hp: 12,
    energy: 0.2,
    ammo: { disc: 1 },
    medkits: 0,
    cooldown: 4,
    flag: true,
    position: { x: 1, y: 2, z: 3 },
  });
  const parsed = JSON.parse(storage.raw(PRESET_KEY));
  assert.equal(parsed.version, PRESET_VERSION);
  assert.equal(Object.hasOwn(parsed, 'hp'), false);
  assert.equal(Object.hasOwn(parsed, 'energy'), false);
  assert.equal(Object.hasOwn(parsed, 'ammo'), false);
  const light = parsed.presets.find((preset) => preset.id === 'light');
  assert.deepEqual(Object.keys(light).sort(), ['armourId', 'id', 'items', 'name', 'packId', 'revision']);
  assert.equal(light.hp, undefined);
  assert.equal(light.energy, undefined);
  assert.equal(light.ammo, undefined);
  assert.equal(light.medkits, undefined);
  const reloaded = createPresetBook(storage);
  assert.equal(reloaded.notices().length, 0);
  assert.deepEqual(storedPreset(reloaded.list()[0]), storedPreset(book.list()[0]));
});

test('malformed JSON recovers to defaults with exactly one notice', () => {
  const storage = memory();
  storage.setItem(PRESET_KEY, '{');
  const book = createPresetBook(storage);
  assert.equal(book.notices().length, 1);
  assert.equal(book.notices()[0].reason, 'malformed');
  assert.equal(book.list().length, MIN_PRESETS);
  assert.deepEqual(book.list()[0].items, defaultPresetRecord('light').items);
  assert.equal(book.selected().armourId, 'light');
  assert.equal(book.autoRefit(), false);
  const parsed = JSON.parse(storage.raw(PRESET_KEY));
  assert.equal(parsed.version, PRESET_VERSION);
});

test('an outdated version recovers to defaults with exactly one notice', () => {
  const storage = memory();
  storage.setItem(PRESET_KEY, JSON.stringify({
    version: 0,
    selectedId: 'heavy',
    autoRefit: true,
    presets: [defaultPresetRecord('heavy')],
  }));
  const book = createPresetBook(storage);
  assert.equal(book.notices().length, 1);
  assert.equal(book.notices()[0].reason, 'outdated');
  assert.equal(book.selectedId(), 'light');
  assert.equal(book.autoRefit(), false);
  assert.deepEqual(book.list().map((preset) => preset.id), ['light', 'medium', 'heavy']);
});

test('an illegal preset recovers that record with exactly one notice', () => {
  const storage = memory();
  const heavy = defaultPresetRecord('heavy');
  const medium = defaultPresetRecord('medium');
  storage.setItem(PRESET_KEY, JSON.stringify({
    version: PRESET_VERSION,
    selectedId: 'light',
    autoRefit: false,
    presets: [
      { id: 'light', name: 'Light', armourId: 'light', items: ['mortar'], packId: 'energy', revision: 4, hp: 50 },
      { id: 'medium', name: medium.name, armourId: 'medium', items: medium.items, packId: medium.packId, revision: 1 },
      { id: 'heavy', name: heavy.name, armourId: 'heavy', items: heavy.items, packId: heavy.packId, revision: 1 },
    ],
  }));
  const book = createPresetBook(storage);
  assert.equal(book.notices().length, 1);
  assert.equal(book.notices()[0].reason, 'illegal');
  assert.deepEqual(book.list().find((preset) => preset.id === 'light').items, defaultPresetRecord('light').items);
  assert.deepEqual(book.list().find((preset) => preset.id === 'heavy').items, heavy.items);
  const kept = JSON.parse(storage.raw(PRESET_KEY));
  assert.equal(kept.presets.find((preset) => preset.id === 'light').hp, undefined);
});

test('throwing storage recovers with exactly one notice and stays usable', () => {
  const book = createPresetBook({
    getItem() { throw new Error('denied'); },
    setItem() { throw new Error('denied'); },
  });
  assert.equal(book.notices().length, 1);
  assert.equal(book.notices()[0].reason, 'storage');
  assert.equal(book.list().length, MIN_PRESETS);
  const edited = book.edit('medium', { name: 'Still here' });
  assert.equal(edited.saved, true);
  assert.equal(book.selected().id, 'light');
  assert.doesNotThrow(() => book.setAutoRefit(true));
  assert.equal(book.autoRefit(), true);
});

test('missing storage is silent and does not throw', () => {
  assert.doesNotThrow(() => {
    const book = createPresetBook(null);
    assert.equal(book.notices().length, 0);
    assert.equal(book.list().length, MIN_PRESETS);
    book.create('Spare');
    assert.equal(book.list().length, MIN_PRESETS + 1);
  });
  const empty = createPresetBook(memory());
  assert.equal(empty.notices().length, 0);
});

test('delete cannot go below the minimum and reset restores defaults', () => {
  const book = createPresetBook(memory());
  const blocked = book.delete('heavy');
  assert.equal(blocked.ok, false);
  assert.equal(blocked.reason, 'minimum_presets');
  assert.equal(book.list().length, MIN_PRESETS);
  const extra = book.create('Fourth');
  assert.equal(book.delete(extra.preset.id).ok, true);
  assert.equal(book.list().length, MIN_PRESETS);
  assert.equal(book.delete('light').ok, false);
  book.edit('light', { name: 'Scout' });
  book.select('heavy');
  book.setAutoRefit(true);
  book.reset();
  assert.equal(book.autoRefit(), false);
  assert.equal(book.selectedId(), 'light');
  assert.deepEqual(book.list().map((preset) => preset.name), ['Light', 'Medium', 'Heavy']);
  assert.deepEqual(book.list()[2].items, defaultPresetRecord('heavy').items);
});

test('an illegal edit is rejected and does not replace the saved preset', () => {
  const storage = memory();
  const book = createPresetBook(storage);
  const before = book.list().find((preset) => preset.id === 'light');
  const rejected = book.edit('light', { items: ['mortar', 'disc'] });
  assert.equal(rejected.saved, false);
  assert.equal(rejected.reason, 'mortar_requires_heavy');
  assert.deepEqual(book.list().find((preset) => preset.id === 'light').items, before.items);
  const parsed = JSON.parse(storage.raw(PRESET_KEY));
  assert.deepEqual(parsed.presets.find((preset) => preset.id === 'light').items, before.items);
});
