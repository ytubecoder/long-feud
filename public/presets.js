/**
 * Saved preset book. Pure: no DOM. Storage is injected so tests can use a fake.
 * The record is versioned local key longFeud.loadouts.v1.
 * Live health, energy, ammunition, cooldowns, flags and station state are never stored.
 */
import { defaultPresetRecord, validateLoadout } from './loadouts.js';

export const PRESET_KEY = 'longFeud.loadouts.v1';
export const PRESET_VERSION = 1;
export const MIN_PRESETS = 3;

const SUIT_IDS = Object.freeze(['light', 'medium', 'heavy']);
const LIVE_FIELDS = new Set([
  'hp', 'maxHp', 'energy', 'ammo', 'medkits', 'cooldown', 'cooldowns', 'flag',
  'carried', 'carriedFlag', 'station', 'stations', 'position', 'velocity',
  'shieldActive', 'serviceTicks', 'refit',
]);

function memoryStorage() {
  const map = new Map();
  return {
    getItem(key) { return map.has(key) ? map.get(key) : null; },
    setItem(key, value) { map.set(key, String(value)); },
  };
}

function resolveStorage(storage) {
  if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function') {
    return { storage: memoryStorage(), missing: true };
  }
  return { storage, missing: false };
}

function copyPreset(preset) {
  const next = {
    id: preset.id,
    name: preset.name,
    armourId: preset.armourId,
    items: preset.items.slice(),
    packId: preset.packId,
    revision: preset.revision,
  };
  for (const key of LIVE_FIELDS) delete next[key];
  return next;
}

function strippedDefault(suitId) {
  const source = defaultPresetRecord(SUIT_IDS.includes(suitId) ? suitId : 'light');
  return {
    id: source.id,
    name: source.name,
    armourId: source.armourId,
    items: source.items.slice(),
    packId: source.packId,
    revision: source.revision,
  };
}

function freshRecord() {
  return {
    version: PRESET_VERSION,
    selectedId: 'light',
    autoRefit: false,
    presets: SUIT_IDS.map((id) => strippedDefault(id)),
  };
}

function filledItems(items) {
  if (!Array.isArray(items)) return [];
  return items.filter((id) => id != null && id !== '');
}

/** Keep only the preset fields the spec stores. Name length is bounded, not a recovery. */
function cleanPreset(entry, fallbackId) {
  const armourId = SUIT_IDS.includes(entry?.armourId) ? entry.armourId : null;
  const items = filledItems(entry?.items);
  const packId = entry?.packId || entry?.pack || 'energy';
  const name = String(entry?.name || '').slice(0, 32);
  const revision = Number.isFinite(entry?.revision) ? entry.revision : 1;
  const id = entry?.id ? String(entry.id).slice(0, 64) : fallbackId;
  return { id, name, armourId, items, packId, revision };
}

function uniqueId(presets, base) {
  const taken = new Set(presets.map((preset) => preset.id));
  if (!taken.has(base)) return base;
  let index = presets.length + 1;
  while (taken.has(`preset-${index}`)) index += 1;
  return `preset-${index}`;
}

function nextPresetId(presets) {
  return uniqueId(presets, `preset-${presets.length + 1}`);
}

/**
 * One recovery reason: malformed, outdated, or illegal.
 * A missing record is not a recovery. Live fields on a legal preset are dropped quietly.
 */
function recover(parsed) {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { record: freshRecord(), reason: 'malformed' };
  }
  if (parsed.version !== PRESET_VERSION) {
    return { record: freshRecord(), reason: 'outdated' };
  }
  if (!Array.isArray(parsed.presets)) return { record: freshRecord(), reason: 'illegal' };
  let illegal = false;
  const presets = [];
  for (const entry of parsed.presets) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      illegal = true;
      continue;
    }
    const cleaned = cleanPreset(entry, '');
    if (!cleaned.armourId || !cleaned.id) {
      illegal = true;
      const replacement = strippedDefault('light');
      replacement.id = uniqueId(presets, nextPresetId(presets));
      presets.push(replacement);
      continue;
    }
    const check = validateLoadout(cleaned.armourId, { items: cleaned.items, pack: cleaned.packId, medkits: 1 });
    if (!check.ok) {
      illegal = true;
      const replacement = strippedDefault(cleaned.armourId);
      replacement.id = uniqueId(presets, cleaned.id);
      presets.push(replacement);
      continue;
    }
    if (!cleaned.name) cleaned.name = strippedDefault(cleaned.armourId).name;
    if (presets.some((preset) => preset.id === cleaned.id)) {
      illegal = true;
      cleaned.id = uniqueId(presets, nextPresetId(presets));
    }
    presets.push(cleaned);
  }
  if (presets.length < MIN_PRESETS) {
    illegal = true;
    for (const suitId of SUIT_IDS) {
      if (presets.length >= MIN_PRESETS) break;
      if (presets.some((preset) => preset.id === suitId)) continue;
      presets.push(strippedDefault(suitId));
    }
    while (presets.length < MIN_PRESETS) {
      const replacement = strippedDefault('light');
      replacement.id = uniqueId(presets, nextPresetId(presets));
      presets.push(replacement);
    }
  }
  let selectedId = typeof parsed.selectedId === 'string' ? parsed.selectedId : '';
  if (!presets.some((preset) => preset.id === selectedId)) {
    if (selectedId) illegal = true;
    selectedId = presets.find((preset) => preset.id === 'light')?.id || presets[0].id;
  }
  let autoRefit = false;
  if (parsed.autoRefit === true || parsed.autoRefit === false) autoRefit = parsed.autoRefit;
  else if (parsed.autoRefit != null) illegal = true;
  return {
    record: {
      version: PRESET_VERSION,
      selectedId,
      autoRefit,
      presets,
    },
    reason: illegal ? 'illegal' : '',
  };
}

function loadFrom(storage) {
  let raw;
  try {
    raw = storage.getItem(PRESET_KEY);
  } catch {
    return { record: freshRecord(), reason: 'storage' };
  }
  if (raw == null || raw === '') return { record: freshRecord(), reason: '' };
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { record: freshRecord(), reason: 'malformed' };
  }
  return recover(parsed);
}

export function createPresetBook(storage) {
  const resolved = resolveStorage(storage);
  const active = resolved.storage;
  const loaded = resolved.missing ? { record: freshRecord(), reason: '' } : loadFrom(active);
  let record = loaded.record;
  const notices = [];
  if (loaded.reason) notices.push({ type: 'presets.recovered', reason: loaded.reason });

  function persist() {
    const body = {
      version: record.version,
      selectedId: record.selectedId,
      autoRefit: record.autoRefit === true,
      presets: record.presets.map((preset) => copyPreset(preset)),
    };
    try {
      active.setItem(PRESET_KEY, JSON.stringify(body));
      return true;
    } catch {
      if (!notices.length) notices.push({ type: 'presets.recovered', reason: 'storage' });
      return false;
    }
  }

  if (!resolved.missing) persist();

  function find(id) {
    return record.presets.find((preset) => preset.id === id) || null;
  }

  function replace(next) {
    record = {
      version: PRESET_VERSION,
      selectedId: next.selectedId,
      autoRefit: next.autoRefit === true,
      presets: next.presets.map((preset) => copyPreset(preset)),
    };
  }

  function list() {
    return record.presets.map((preset) => copyPreset(preset));
  }

  function selected() {
    return copyPreset(find(record.selectedId) || record.presets[0]);
  }

  function presetForSuit(suitId) {
    const exact = find(suitId);
    if (exact) return copyPreset(exact);
    const match = record.presets.find((preset) => preset.armourId === suitId);
    return match ? copyPreset(match) : null;
  }

  function select(id) {
    if (!find(id)) return { ok: false, reason: 'unknown_preset' };
    record.selectedId = id;
    persist();
    return { ok: true, preset: selected() };
  }

  function writePreset(next) {
    const index = record.presets.findIndex((preset) => preset.id === next.id);
    if (index < 0) record.presets.push(next);
    else record.presets[index] = next;
    persist();
  }

  function edit(id, patch = {}) {
    const current = find(id);
    if (!current) return { ok: false, saved: false, reason: 'unknown_preset' };
    const armourId = Object.prototype.hasOwnProperty.call(patch, 'armourId') ? patch.armourId : current.armourId;
    const items = Object.prototype.hasOwnProperty.call(patch, 'items') ? filledItems(patch.items) : current.items.slice();
    const packId = Object.prototype.hasOwnProperty.call(patch, 'packId') ? patch.packId : current.packId;
    const name = Object.prototype.hasOwnProperty.call(patch, 'name')
      ? String(patch.name || '').slice(0, 32)
      : current.name;
    const check = validateLoadout(armourId, { items, pack: packId, medkits: 1 });
    if (!check.ok) {
      return { ok: false, saved: false, reason: check.reason, itemId: check.itemId || null, capacity: check.capacity, count: check.count };
    }
    const next = {
      id: current.id,
      name: name || current.name,
      armourId,
      items,
      packId,
      revision: current.revision + 1,
    };
    writePreset(next);
    return { ok: true, saved: true, preset: copyPreset(next) };
  }

  function create(name) {
    const source = selected();
    const id = nextPresetId(record.presets);
    const next = {
      id,
      name: String(name || `Preset ${record.presets.length + 1}`).slice(0, 32),
      armourId: source.armourId,
      items: source.items.slice(),
      packId: source.packId,
      revision: 1,
    };
    const check = validateLoadout(next.armourId, { items: next.items, pack: next.packId, medkits: 1 });
    if (!check.ok) return { ok: false, saved: false, reason: check.reason };
    record.presets.push(next);
    record.selectedId = id;
    persist();
    return { ok: true, saved: true, preset: copyPreset(next) };
  }

  function duplicate(id) {
    const source = find(id) || find(record.selectedId);
    if (!source) return { ok: false, saved: false, reason: 'unknown_preset' };
    const nextId = nextPresetId(record.presets);
    const next = {
      id: nextId,
      name: `Copy of ${source.name}`.slice(0, 32),
      armourId: source.armourId,
      items: source.items.slice(),
      packId: source.packId,
      revision: 1,
    };
    record.presets.push(next);
    record.selectedId = nextId;
    persist();
    return { ok: true, saved: true, preset: copyPreset(next) };
  }

  function ensureSuit(suitId) {
    const id = SUIT_IDS.includes(suitId) ? suitId : 'light';
    const existing = presetForSuit(id);
    if (existing) return select(existing.id);
    const seeded = strippedDefault(id);
    seeded.id = uniqueId(record.presets, seeded.id);
    record.presets.push(seeded);
    record.selectedId = seeded.id;
    persist();
    return { ok: true, preset: copyPreset(seeded) };
  }

  function remove(id) {
    if (record.presets.length <= MIN_PRESETS) return { ok: false, reason: 'minimum_presets' };
    const current = find(id);
    if (!current) return { ok: false, reason: 'unknown_preset' };
    record.presets = record.presets.filter((preset) => preset.id !== id);
    if (record.selectedId === id) record.selectedId = record.presets[0].id;
    persist();
    return { ok: true, preset: selected() };
  }

  function reset() {
    replace(freshRecord());
    persist();
    return { ok: true, preset: selected() };
  }

  function setAutoRefit(value) {
    record.autoRefit = value === true;
    persist();
    return record.autoRefit;
  }

  return {
    list,
    selectedId() { return record.selectedId; },
    selected,
    autoRefit() { return record.autoRefit === true; },
    setAutoRefit,
    select,
    create,
    duplicate,
    edit,
    rename(id, name) { return edit(id, { name }); },
    delete: remove,
    reset,
    ensureSuit,
    presetForSuit,
    notices() { return notices.map((notice) => ({ ...notice })); },
    record() {
      return {
        version: record.version,
        selectedId: record.selectedId,
        autoRefit: record.autoRefit === true,
        presets: list(),
      };
    },
  };
}
