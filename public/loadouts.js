/**
 * Equipped loadout: held slots, one pack, one medkit, and ammunition pools.
 * Pure data. Stations, refit and the preset editor are a later milestone.
 */
import {
  AMMO_CAPACITY, DEFAULT_PRESETS, EQUIP_DELAY, SUITS, WEAPONS,
} from './weapons.js';

export const PACKS = Object.freeze({
  energy: Object.freeze({ id: 'energy', name: 'Energy pack', suits: Object.freeze(['light', 'medium', 'heavy']) }),
  shield: Object.freeze({ id: 'shield', name: 'Shield pack', suits: Object.freeze(['medium', 'heavy']) }),
});

/**
 * Held-item ids. Mortar is heavy-only. The laser rifle is light-only and needs
 * an Energy pack. Unreleased arsenal rows are legal in code-built presets.
 */
export const HELD_ITEMS = Object.freeze([
  'disc', 'chaingun', 'grenade', 'repair', 'medical', 'mortar',
  'blaster', 'plasma', 'laserRifle', 'drainLance',
]);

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
  const pack = loadout.pack || loadout.packId || 'energy';
  const seen = new Set();
  for (const id of items) {
    if (seen.has(id)) return { ok: false, reason: 'duplicate', itemId: id };
    seen.add(id);
    const item = WEAPONS[id];
    if (!item) return { ok: false, reason: 'unknown_item', itemId: id };
    if (item.requiresSuit && suitId !== item.requiresSuit) {
      return { ok: false, reason: 'item_requires_light', itemId: id };
    }
    if (item.requiresPack && pack !== item.requiresPack) {
      return { ok: false, reason: 'item_requires_energy_pack', itemId: id };
    }
    if (!item.suits.includes(suitId)) {
      if (id === 'mortar') return { ok: false, reason: 'mortar_requires_heavy', itemId: id };
      return { ok: false, reason: 'illegal_item', itemId: id };
    }
  }
  if (pack === 'shield' && !PACKS.shield.suits.includes(suitId)) {
    return { ok: false, reason: 'shield_requires_medium_or_heavy' };
  }
  if (!PACKS[pack]) return { ok: false, reason: 'unknown_pack' };
  const medkits = loadout.medkits == null ? 1 : loadout.medkits;
  if (!(medkits === 0 || medkits === 1)) return { ok: false, reason: 'medkit_limit' };
  return { ok: true, reason: '', capacity: suit.slots, count: items.length };
}

/**
 * Apply a preset only when it validates. A rejected preset leaves the live
 * loadout untouched.
 */
export function equipLoadout(player, loadout = {}) {
  const result = validateLoadout(player.armourId, loadout);
  if (!result.ok) return { ...result, changed: false };
  const suitId = player.armourId;
  const items = filledItems(loadout.slots || loadout.items);
  const slots = Array.from({ length: SUITS[suitId].slots }, (_, index) => items[index] || null);
  player.slots = slots;
  player.pack = loadout.pack || loadout.packId || 'energy';
  if (loadout.medkits != null) player.medkits = loadout.medkits;
  player.ammo = ammoPools(suitId, slots);
  if (!player.itemState) player.itemState = {};
  for (const itemId of slots) {
    if (itemId && !player.itemState[itemId]) player.itemState[itemId] = { cooldown: 0, shotIndex: 0 };
  }
  if (!slots.includes(player.selected)) {
    const index = slots.findIndex(Boolean);
    player.selectedIndex = index;
    player.selected = index >= 0 ? slots[index] : null;
    player.equipDelay = EQUIP_DELAY;
    player.spin = 0;
  }
  return { ...result, changed: true };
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
    let reason = 'illegal_item';
    if (item?.requiresSuit && player.armourId !== item.requiresSuit) reason = 'item_requires_light';
    else if (itemId === 'mortar') reason = 'mortar_requires_heavy';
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
