/**
 * Equipped loadout: held slots, one pack, one medkit, and ammunition pools.
 * Pure data. `applyPreset` is the only equipment mutation used by refit and spawn.
 */
import {
  AMMO_CAPACITY, DEFAULT_PRESETS, EQUIP_DELAY, SUITS, WEAPONS,
} from './weapons.js';

export const PACKS = Object.freeze({
  energy: Object.freeze({ id: 'energy', name: 'Energy pack', suits: Object.freeze(['light', 'medium', 'heavy']) }),
  shield: Object.freeze({ id: 'shield', name: 'Shield pack', suits: Object.freeze(['medium', 'heavy']) }),
});

/** Six held-item ids. Mortar is heavy-only; the other five are universal. */
export const HELD_ITEMS = Object.freeze(['disc', 'chaingun', 'grenade', 'repair', 'medical', 'mortar']);

function filledItems(slots) {
  if (!Array.isArray(slots)) return [];
  return slots.filter((id) => id != null && id !== '');
}

/**
 * Reject illegal presets. Capacity is checked before duplicates so one extra
 * slot reports over-capacity even when the extra id would also be illegal.
 */
export function validateLoadout(suitId, loadout = {}) {
  const suit = SUITS[suitId];
  if (!suit) return { ok: false, reason: 'unknown_suit' };
  const items = filledItems(loadout.slots || loadout.items);
  if (items.length > suit.slots) {
    return { ok: false, reason: 'over_capacity', capacity: suit.slots, count: items.length };
  }
  const seen = new Set();
  for (const id of items) {
    if (seen.has(id)) return { ok: false, reason: 'duplicate', itemId: id };
    seen.add(id);
    const item = WEAPONS[id];
    if (!item) return { ok: false, reason: 'unknown_item', itemId: id };
    if (!item.suits.includes(suitId)) {
      if (id === 'mortar') return { ok: false, reason: 'mortar_requires_heavy', itemId: id };
      return { ok: false, reason: 'illegal_item', itemId: id };
    }
  }
  const pack = loadout.pack || loadout.packId || 'energy';
  if (pack === 'shield' && !PACKS.shield.suits.includes(suitId)) {
    return { ok: false, reason: 'shield_requires_medium_or_heavy' };
  }
  if (!PACKS[pack]) return { ok: false, reason: 'unknown_pack' };
  const medkits = loadout.medkits == null ? 1 : loadout.medkits;
  if (!(medkits === 0 || medkits === 1)) return { ok: false, reason: 'medkit_limit' };
  return { ok: true, reason: '', capacity: suit.slots, count: items.length };
}

/** Ammunition exists only for equipped items whose suit capacity is positive. */
export function ammoPools(suitId, slots) {
  const id = SUITS[suitId] ? suitId : 'light';
  const ammo = {};
  for (const itemId of filledItems(slots)) {
    const item = WEAPONS[itemId];
    if (!item || item.kind === 'tool' || !item.resource) continue;
    const table = AMMO_CAPACITY[item.resource];
    const capacity = table ? table[id] : 0;
    if (capacity > 0) ammo[item.resource] = capacity;
  }
  return ammo;
}

export function defaultPresetRecord(suitId) {
  const id = SUITS[suitId] ? suitId : 'light';
  const preset = DEFAULT_PRESETS[id];
  return {
    id,
    name: SUITS[id].name,
    armourId: id,
    items: [...preset.slots],
    packId: preset.pack,
    revision: 1,
    medkits: preset.medkits,
  };
}

export function normalisePreset(preset) {
  const suitId = SUITS[preset?.armourId] ? preset.armourId : 'light';
  const fallback = defaultPresetRecord(suitId);
  const items = Array.isArray(preset?.items) ? preset.items.filter((id) => id != null && id !== '') : fallback.items;
  return {
    id: preset?.id || suitId,
    name: String(preset?.name || fallback.name).slice(0, 32),
    armourId: suitId,
    items,
    packId: preset?.packId || preset?.pack || fallback.packId,
    revision: Number.isFinite(preset?.revision) ? preset.revision : 1,
  };
}

/** Same armour, ordered items and pack. Ammunition is not part of the preset. */
export function sameEquipment(player, preset) {
  const next = normalisePreset(preset);
  const packed = (player.slots || []).filter(Boolean);
  if (player.armourId !== next.armourId || player.pack !== next.packId) return false;
  if (packed.length !== next.items.length) return false;
  return packed.every((id, index) => id === next.items[index]);
}

/**
 * Replace armour, held items and pack.
 * `spawn` grants full HP, energy, ammunition and one medkit.
 * `refit` keeps HP clamped to the new maximum, keeps the energy fraction,
 * clamps pools the player already held and starts new pools empty.
 * Returns without writing when the catalogue rejects the preset.
 */
export function applyPreset(player, preset, mode = 'refit') {
  const next = normalisePreset(preset);
  const check = validateLoadout(next.armourId, { items: next.items, pack: next.packId, medkits: 0 });
  if (!check.ok) return { ok: false, ...check, preset: next };
  const suit = SUITS[next.armourId];
  const previous = new Set((player.slots || []).filter(Boolean));
  const heldResources = new Set();
  for (const itemId of previous) {
    const held = WEAPONS[itemId];
    if (held?.resource) heldResources.add(held.resource);
  }
  const oldAmmo = player.ammo || {};
  const slots = Array.from({ length: suit.slots }, (_, index) => next.items[index] || null);
  const ammo = {};
  for (const itemId of slots) {
    if (!itemId) continue;
    const item = WEAPONS[itemId];
    if (!item || item.kind === 'tool' || !item.resource) continue;
    const capacity = AMMO_CAPACITY[item.resource]?.[next.armourId] || 0;
    if (!(capacity > 0)) continue;
    if (mode === 'spawn') ammo[item.resource] = capacity;
    else if (heldResources.has(item.resource)) ammo[item.resource] = Math.min(capacity, Math.max(0, oldAmmo[item.resource] || 0));
    else ammo[item.resource] = 0;
  }
  const packChanged = player.pack !== next.packId;
  const keptSelected = slots.includes(player.selected) ? player.selected : (slots.find(Boolean) || null);
  player.armourId = next.armourId;
  player.maxHp = suit.maxHp;
  player.hp = mode === 'spawn' ? suit.maxHp : Math.min(Math.max(0, player.hp), suit.maxHp);
  if (mode === 'spawn') {
    player.energy = 1;
    player.medkits = 1;
    player.medkit = null;
    player.shieldActive = false;
    player.shieldLockout = 0;
    player.shieldDepleted = false;
    player.spin = 0;
    player.equipDelay = 0;
    player.itemState = {};
    player.alive = true;
    player.refit = null;
    player.refitCooldownTicks = 0;
    player.serviceTicks = 0;
    player.hpAcc = 0;
    player.ammoFrac = {};
    player.medkitSupplyTicks = 0;
  }
  player.slots = slots;
  player.pack = next.packId;
  player.ammo = ammo;
  player.selected = keptSelected;
  player.selectedIndex = keptSelected ? slots.indexOf(keptSelected) : -1;
  if (!player.itemState) player.itemState = {};
  for (const itemId of slots) {
    if (itemId && !player.itemState[itemId]) player.itemState[itemId] = { cooldown: 0, shotIndex: 0 };
  }
  if (packChanged) player.shieldActive = false;
  if (mode === 'refit') player.spin = 0;
  return { ok: true, reason: '', preset: next };
}

export function createEquippedLoadout(suitId) {
  const id = SUITS[suitId] ? suitId : 'light';
  const preset = DEFAULT_PRESETS[id];
  const slots = Array.from({ length: SUITS[id].slots }, (_, index) => preset.slots[index] || null);
  const itemState = {};
  for (const itemId of slots) {
    if (itemId) itemState[itemId] = { cooldown: 0, shotIndex: 0 };
  }
  return {
    slots,
    pack: preset.pack,
    medkits: preset.medkits,
    ammo: ammoPools(id, slots),
    selectedIndex: slots.findIndex(Boolean),
    selected: slots.find(Boolean) || null,
    itemState,
  };
}

function occupiedIndices(player) {
  const slots = player.slots || [];
  const indices = [];
  for (let i = 0; i < slots.length; i++) if (slots[i]) indices.push(i);
  return indices;
}

/**
 * Select a 1-based held slot. An empty or out-of-range slot does not change
 * equipment. Re-selecting the current slot does not restart the equip delay.
 */
export function selectSlot(player, slotNumber) {
  const index = slotNumber - 1;
  const capacity = (player.slots || []).length;
  if (!Number.isInteger(slotNumber) || index < 0 || index >= 5) {
    return { ok: false, reason: 'illegal_slot', slot: slotNumber };
  }
  if (index >= capacity || !player.slots[index]) {
    return { ok: false, reason: 'empty_slot', slot: slotNumber };
  }
  const itemId = player.slots[index];
  const item = WEAPONS[itemId];
  if (!item || !item.suits.includes(player.armourId)) {
    const reason = itemId === 'mortar' ? 'mortar_requires_heavy' : 'illegal_item';
    return { ok: false, reason, slot: slotNumber, itemId };
  }
  if (player.selectedIndex === index) return { ok: true, reason: '', changed: false, itemId };
  player.selectedIndex = index;
  player.selected = itemId;
  player.equipDelay = EQUIP_DELAY;
  player.spin = 0;
  if (!player.itemState) player.itemState = {};
  if (!player.itemState[itemId]) player.itemState[itemId] = { cooldown: 0, shotIndex: 0 };
  return { ok: true, reason: '', changed: true, itemId };
}

/** Move to the next occupied slot. Direction is +1 or -1. Empty loadouts reject. */
export function cycleSlot(player, direction = 1) {
  const occupied = occupiedIndices(player);
  if (occupied.length === 0) return { ok: false, reason: 'empty_slot' };
  const step = direction < 0 ? -1 : 1;
  const current = occupied.indexOf(player.selectedIndex);
  const origin = current === -1 ? 0 : current;
  const next = occupied[(origin + step + occupied.length) % occupied.length];
  return selectSlot(player, next + 1);
}
