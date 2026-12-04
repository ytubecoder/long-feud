/**
 * Equipped loadout: held slots, one pack, one medkit, and ammunition pools.
 * Pure data. `applyPreset` is the only equipment mutation used by refit and spawn.
 */
import {
  DEFAULT_PRESETS, EQUIP_DELAY, FINDER, SUITS, THROWABLES, WEAPONS,
} from './weapons.js';
import { PACKS, ammoCapacity, createPackRegistry, isPackAvailable, onPackChanged } from './packs.js';

const ALL_SUITS = Object.freeze(['light', 'medium', 'heavy']);

/**
 * Laser finder catalogue row. Universal, one slot, shared suit energy.
 * The preset editor skips it while `editorHidden` is set (increment 7 shows it).
 */
const FINDER_ITEM = Object.freeze({
  id: FINDER.id,
  name: 'Laser finder',
  suits: ALL_SUITS,
  slotCost: FINDER.slotCost,
  resource: 'shared suit energy',
  kind: 'tool',
  editorHidden: true,
});

/**
 * Held-item ids. Mortar is heavy-only. The laser rifle is light-only and needs
 * an Energy pack. Unreleased arsenal rows are legal in code-built presets.
 * The finder is universal and editor-hidden.
 */
export const HELD_ITEMS = Object.freeze([
  'disc', 'chaingun', 'grenade', 'repair', 'medical', 'mortar',
  'blaster', 'plasma', 'laserRifle', 'drainLance', 'finder',
]);

/** Weapon row or the finder catalogue entry. Unknown ids are null. */
export function heldItem(id) {
  if (id === FINDER.id) return FINDER_ITEM;
  return WEAPONS[id] || null;
}

/** Preset-editor list. Hidden and suit-illegal rows are omitted. */
export function editorHeldItems(suitId) {
  const items = [];
  for (const id of HELD_ITEMS) {
    const item = heldItem(id);
    if (!item || item.editorHidden || item.released === false) continue;
    if (suitId && item.suits && !item.suits.includes(suitId)) continue;
    items.push(id);
  }
  return items;
}

function filledItems(slots) {
  if (!Array.isArray(slots)) return [];
  return slots.filter((id) => id != null && id !== '');
}

/**
 * Reject illegal presets. Capacity is checked before duplicates so one extra
 * slot reports over-capacity even when the extra id would also be illegal.
 */
export function validateLoadout(suitId, loadout = {}, registry = null) {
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
    const item = heldItem(id);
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
  const packRegistry = registry || createPackRegistry();
  if (pack === 'none') return { ok: false, reason: 'illegal_pack:none', packId: 'none' };
  const spec = PACKS[pack];
  if (!spec) return { ok: false, reason: 'unknown_pack' };
  if (pack === 'shield' && !spec.legalSuits.includes(suitId)) {
    return { ok: false, reason: 'shield_requires_medium_or_heavy' };
  }
  if (!spec.legalSuits.includes(suitId)) {
    return { ok: false, reason: 'illegal_pack', packId: pack };
  }
  if (!isPackAvailable(pack, packRegistry)) {
    return { ok: false, reason: `unavailable_pack:${pack}`, packId: pack };
  }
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
  player.ammo = ammoPools(suitId, slots, player.pack);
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

/**
 * Ammunition exists only for equipped items whose suit capacity is positive.
 * The default pack is Energy, so existing callers keep the base tables.
 */
export function ammoPools(suitId, slots, packId = 'energy') {
  const id = SUITS[suitId] ? suitId : 'light';
  const ammo = {};
  for (const itemId of filledItems(slots)) {
    const item = heldItem(itemId);
    if (!item || item.kind === 'tool' || !item.resource) continue;
    const capacity = ammoCapacity(item.resource, id, packId);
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

/** String packs stay strings. A consumed deployer is an object whose id is compared. */
function wornPackId(player) {
  const pack = player?.pack;
  if (typeof pack === 'string') return pack;
  if (pack && typeof pack === 'object' && typeof pack.id === 'string') return pack.id;
  return undefined;
}

/** Same armour, ordered items and pack. Ammunition is not part of the preset. */
export function sameEquipment(player, preset) {
  const next = normalisePreset(preset);
  const packed = (player.slots || []).filter(Boolean);
  if (player.armourId !== next.armourId || wornPackId(player) !== next.packId) return false;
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
export function applyPreset(player, preset, mode = 'refit', registry = null) {
  const next = normalisePreset(preset);
  const check = validateLoadout(next.armourId, { items: next.items, pack: next.packId, medkits: 0 }, registry);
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
    const capacity = ammoCapacity(item.resource, next.armourId, next.packId);
    if (!(capacity > 0)) continue;
    if (mode === 'spawn') ammo[item.resource] = capacity;
    else if (heldResources.has(item.resource)) ammo[item.resource] = Math.min(capacity, Math.max(0, oldAmmo[item.resource] || 0));
    else ammo[item.resource] = 0;
  }
  const packChanged = wornPackId(player) !== next.packId;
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
  // A worn object keeps lockout across a refit. Spawn and string packs replace the record.
  // Refit from `none` lands on the preset pack, which is never `none`.
  if (mode === 'refit' && player.pack && typeof player.pack === 'object') onPackChanged(player, next.packId, 0);
  else player.pack = next.packId;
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
  const item = heldItem(itemId);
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

const HAND_KEYS = ['handGrenade', 'mine', 'beacon'];

/** Full carried counts for one suit. Missing or unknown suits use light. */
export function handPoolsFor(suitId) {
  const id = SUITS[suitId] ? suitId : 'light';
  const pools = {};
  for (const key of HAND_KEYS) pools[key] = THROWABLES.pools[key][id];
  return pools;
}

/**
 * Suit base plus the Ammo Pack bonus. A zero base stays zero, so a suit that
 * cannot carry the pool does not gain the bonus. Other packs add nothing.
 */
export function handCapacity(suitId, packId = 'energy') {
  const base = handPoolsFor(suitId);
  const bonus = PACKS[packId]?.ammoBonus || {};
  const pools = {};
  for (const key of HAND_KEYS) {
    const count = base[key];
    pools[key] = count > 0 ? count + (bonus[key] || 0) : 0;
  }
  return pools;
}

function packIdOfPlayer(player) {
  const pack = player?.pack;
  if (typeof pack === 'string') return pack;
  if (pack && typeof pack.id === 'string') return pack.id;
  return 'energy';
}

/** Serialisable throwable fields from section 2.2. Pools start full for the worn pack. */
export function freshThrowableActor(suitId, packId = 'energy') {
  const hand = handCapacity(suitId, packId);
  return {
    hand,
    handSupply: { handGrenade: 0, mine: 0, beacon: 0 },
    throwReadyTick: 0,
    throwCharge: null,
    throwLatch: false,
    mineLatch: false,
    finder: {
      active: false,
      startTick: null,
      needsRelease: false,
      point: null,
      normal: null,
      hitKind: null,
      range: null,
    },
    finderCueReadyTick: 0,
    rejectNoticeTick: {},
  };
}

/** Spawn and Restart grant. Replaces any previous throwable actor fields. */
export function grantSpawnHand(player) {
  Object.assign(player, freshThrowableActor(player?.armourId || 'light', packIdOfPlayer(player)));
  return player;
}

/**
 * First tick of an actor that physics created without hand fields.
 * Does nothing once `hand` exists, so a spent pool is not refilled.
 */
export function ensureHandState(player) {
  if (!player || player.hand) return player;
  return grantSpawnHand(player);
}

/**
 * Refit clamp. Counts fall to the new suit's capacity. Nothing is granted.
 * Throw lock and the finder cue cooldown stay. A charge is canceled because
 * a throw would already have stopped service. Supply fractions are dropped.
 */
export function refitHandPools(player, suitId, game = null) {
  if (player.throwCharge) {
    player.throwCharge = null;
    player.throwLatch = false;
    player.mineLatch = false;
    if (game) {
      game.events = game.events || [];
      game.events.push({
        type: 'hand_grenade_charge_canceled', tick: game.tick || 0, reason: 'refit',
      });
    }
  }
  const cap = handCapacity(suitId, packIdOfPlayer(player));
  if (!player.hand) player.hand = { handGrenade: 0, mine: 0, beacon: 0 };
  for (const key of HAND_KEYS) {
    const carried = Number.isFinite(player.hand[key]) ? player.hand[key] : 0;
    player.hand[key] = Math.min(carried, cap[key]);
  }
  player.handSupply = { handGrenade: 0, mine: 0, beacon: 0 };
  return player;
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

/**
 * Development URL registry. Sensors are on so a Veil pack can be worn.
 * Deployer packs stay unavailable. This object is not the live world registry.
 */
export const DEV_LOADOUT_REGISTRY = Object.freeze({
  deployers: Object.freeze({}),
  sensorsAvailable: true,
});

const DEV_REASON_TEXT = Object.freeze({
  unknown_suit: 'unknown suit',
  over_capacity: 'too many items for this suit',
  duplicate: 'a duplicate item',
  unknown_item: 'an unknown item',
  item_requires_light: 'that item needs the light suit',
  item_requires_energy_pack: 'that item needs an Energy pack',
  mortar_requires_heavy: 'the mortar needs the heavy suit',
  illegal_item: 'an illegal item for this suit',
  'illegal_pack:none': 'a pack is required',
  unknown_pack: 'an unknown pack',
  shield_requires_medium_or_heavy: 'the shield needs a medium or heavy suit',
  illegal_pack: 'an illegal pack for this suit',
  medkit_limit: 'an illegal medkit count',
  empty: 'an empty list',
});

function queryFromSearch(search) {
  if (typeof search !== 'string') return null;
  const hash = search.indexOf('#');
  const bare = hash >= 0 ? search.slice(0, hash) : search;
  const mark = bare.indexOf('?');
  if (mark >= 0) return bare.slice(mark + 1);
  if (bare.includes('=')) return bare;
  return '';
}

function devReasonText(result) {
  const reason = result?.reason || 'invalid';
  if (reason.startsWith('unavailable_pack:')) {
    return `${result.packId || 'that pack'} is not available`;
  }
  return DEV_REASON_TEXT[reason] || reason;
}

/**
 * Read `?slots=blaster,plasma&pack=ammo` for a spawn preset.
 * Absent parameters leave the suit default untouched and produce no notice.
 * An invalid combination does not return a preset. Item ids are case-sensitive.
 * This function does not write the player or the default presets.
 */
export function parseDevLoadout(search, suitId = 'light') {
  const absent = { active: false, ok: false, reason: 'absent', preset: null, notice: '' };
  const query = queryFromSearch(search);
  if (query == null) return absent;
  const params = new URLSearchParams(query);
  const hasSlots = params.has('slots');
  const hasPack = params.has('pack');
  if (!hasSlots && !hasPack) return absent;
  let items;
  if (!hasSlots) {
    items = [...defaultPresetRecord(suitId).items];
  } else {
    items = String(params.get('slots') ?? '').split(',').map((id) => id.trim()).filter(Boolean);
    if (items.length === 0) {
      return {
        active: false, ok: false, reason: 'empty', preset: null,
        notice: 'Development loadout ignored (an empty list). Using the default preset.',
      };
    }
  }
  const pack = hasPack ? String(params.get('pack') ?? '').trim() : 'energy';
  if (hasPack && pack === '') {
    return {
      active: false, ok: false, reason: 'empty', preset: null,
      notice: 'Development loadout ignored (an empty list). Using the default preset.',
    };
  }
  const check = validateLoadout(suitId, { slots: items, pack }, DEV_LOADOUT_REGISTRY);
  if (!check.ok) {
    return {
      active: false, ok: false, reason: check.reason, preset: null,
      notice: `Development loadout ignored (${devReasonText(check)}). Using the default preset.`,
    };
  }
  const armourId = SUITS[suitId] ? suitId : 'light';
  const preset = {
    id: 'development',
    name: 'Development',
    armourId,
    items,
    packId: pack,
  };
  const names = items.map((id) => heldItem(id)?.name || id).join(', ');
  const packName = PACKS[pack]?.displayName || pack;
  return {
    active: true,
    ok: true,
    reason: '',
    preset,
    notice: `Development loadout: ${names} · ${packName}.`,
  };
}
