/**
 * Player copy for simulation reason codes.
 * Pure: no DOM, no simulation writes. Unknown codes become words.
 * Cooldown-type refusals stay silent here. Combat already coalesces them,
 * and a held trigger must not mint a new sentence on every frame.
 */

const REASON_TEXT = Object.freeze({
  absent: 'No development loadout',
  active: 'Already in use',
  activity: 'Finish the current action',
  already_equipped: 'Already equipped',
  ammo: 'No ammunition',
  blocked: 'Blocked',
  bounds: 'Left the field',
  busy: 'Station is busy',
  busy_throwing: 'Finish the throw first',
  cap: 'Too many shots in the air',
  cleared: 'Throw cleared',
  contact: 'Hit something',
  contested: 'Station is contested',
  cooldown: 'Cooling down',
  crowded: 'Too crowded',
  damage: 'Interrupted by damage',
  damage_recovery: 'Still recovering from damage',
  dead: 'Suit is down',
  death: 'Suit is down',
  depleted: 'Depleted',
  deployed: 'Deployed',
  destroyed: 'Station is destroyed',
  duplicate: 'Duplicate item',
  empty: 'None left',
  empty_slot: 'That slot is empty',
  enemy_station: 'That station is hostile',
  energy: 'Not enough energy',
  equipping: 'Still equipping',
  fire: 'Interrupted by fire',
  firing: 'Not while firing',
  frozen: 'Exercise is frozen',
  full: 'Already full',
  illegal_item: 'That item is not allowed',
  illegal_pack: 'That pack is not allowed',
  'illegal_pack:none': 'A pack is required',
  illegal_preset: 'That loadout is not allowed',
  illegal_slot: 'That slot is not available',
  insufficient_energy: 'Not enough suit energy',
  invalid: 'That choice is not allowed',
  item_requires_energy_pack: 'That item needs an energy pack',
  item_requires_light: 'That item needs the light suit',
  lifetime: 'Expired',
  los: 'No line of sight to the terminal',
  lost_target: 'Target lost',
  manual: 'Switched',
  medkit_limit: 'Illegal medkit count',
  mortar_requires_heavy: 'The mortar needs the heavy suit',
  no_ammo: 'No ammunition',
  no_surface: 'No surface in reach for a beacon',
  no_target: 'No target in sight',
  none_carried: 'None carried',
  not_implemented: 'That tool is not available yet',
  not_preparing: 'The loadout waits for the next station',
  not_ready: 'Not ready yet',
  obstructed: 'The bay is blocked',
  out_of_range: 'Out of range',
  outside: 'Too far from the station',
  over_capacity: 'Too many items for this suit',
  overflight: 'Too high above the bay',
  owner_cap: 'You are carrying the limit',
  pack_required: 'That weapon needs its pack',
  passive: 'That pack has no switch',
  passive_pack: 'That pack has no switch',
  pause: 'Paused',
  paused: 'Station is paused',
  preset_changed: 'Loadout changed',
  projectile_cap: 'Too many shots in the air',
  refit: 'Interrupted by a refit',
  refit_cooldown: 'Refit is cooling down',
  release: 'Released',
  released: 'Released',
  replaced: 'Your oldest mine was removed',
  reset: 'Stopped',
  self: 'Cannot target yourself',
  shield_energy: 'Not enough suit energy',
  shield_illegal: 'Shield needs a medium or heavy suit',
  shield_lockout: 'Shield is locked',
  shield_requires_medium_or_heavy: 'Shield needs a medium or heavy suit',
  speed: 'Moving too fast',
  switch: 'Switched away',
  switched: 'Switched away',
  target_dead: 'Target is down',
  too_steep: 'Surface too steep',
  unavailable: 'Not available',
  unknown_item: 'Unknown item',
  unknown_pack: 'Unknown pack',
  unknown_suit: 'Unknown suit',
  unsettled: 'Mine did not settle',
  veil_energy: 'Not enough suit energy',
  veil_lockout: 'Veil is locked',
  world_cap: 'The field is full',
  world_exit: 'Left the field',
  wrong_target: 'Not a valid target',
});

/** Held-frame refusals. Callers keep the simulation coalesce and do not toast these. */
export const SILENT_HELD_REASONS = Object.freeze(['cooldown', 'equipping']);

const PACK_PREFIX = 'unavailable_pack:';

function wordsFromCode(code) {
  return String(code)
    .replace(/[_:]+/g, ' ')
    .replace(/[^a-z0-9 ]+/gi, ' ')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function sentence(text) {
  if (!text) return 'Cannot do that';
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function packUnavailable(code) {
  const name = wordsFromCode(code.slice(PACK_PREFIX.length));
  if (!name) return 'That pack is not available';
  return `${sentence(name)} is not available`;
}

/** True when this code has an authored message, including pack-id suffixes. */
export function hasReasonMapping(code) {
  if (typeof code !== 'string' || code.length === 0) return false;
  if (Object.prototype.hasOwnProperty.call(REASON_TEXT, code)) return true;
  if (code.startsWith(PACK_PREFIX)) return true;
  return false;
}

/**
 * Plain-English sentence for a reason code. Sentence case.
 * An unknown code is split on underscores and colons.
 */
export function reasonText(code) {
  if (typeof code !== 'string' || code.length === 0) return '';
  if (Object.prototype.hasOwnProperty.call(REASON_TEXT, code)) return REASON_TEXT[code];
  if (code.startsWith(PACK_PREFIX)) return packUnavailable(code);
  return sentence(wordsFromCode(code));
}

/**
 * Shot refusal for the notice line. Empty for cooldown-type holds so a
 * trigger that rejects on every frame does not speak once per frame.
 */
export function shotRefusalText(reason) {
  if (SILENT_HELD_REASONS.includes(reason)) return '';
  const sentenceText = reasonText(reason);
  return sentenceText ? `${sentenceText}.` : '';
}

export { REASON_TEXT };
