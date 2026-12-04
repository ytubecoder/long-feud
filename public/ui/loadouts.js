/**
 * Station prompt and loadout-editor view models. No DOM.
 * Eligibility text comes from getStationEligibility and player.denial.
 * This module does not keep a second eligibility rule list.
 *
 * WAIT_TICKS in stations.js is 42 and is not exported. REFIT_PREPARATION_TICKS
 * matches that preparation. A commit on the same tick clears player.refit,
 * so tick 42 is read from the refit_committed event.
 *
 * Spec section 7 has no sentence for overflight. Outside and overflight are
 * different simulation reasons, so overflight uses its own sentence.
 * dead, paused, preset_changed and obstructed are cancel reasons with the
 * same treatment: one line, the real reason.
 */
import { editorHeldItems, heldItem, sameEquipment, validateLoadout } from '../loadouts.js';
import { PACKS, isPackAvailable, packIdOf } from '../packs.js';
import { getStationEligibility, prepareSpawn, queuePreset } from '../stations.js';
import { SUITS } from '../weapons.js';
import {
  STATION_MAX_HP, STATION_REENABLE_HP, allLayouts, inHorizontalRect, layoutById,
} from '../world-layout.js';

export const REFIT_PREPARATION_TICKS = 42;

export const REFUSAL_SENTENCES = Object.freeze({
  destroyed: 'Station destroyed — Repair required',
  dead: 'Suit lost',
  enemy_station: 'Enemy station',
  contested: 'Station contested',
  busy: 'Station in use',
  outside: 'Move into service bay',
  overflight: 'Land in the service bay',
  los: 'Terminal blocked',
  speed: 'Slow down',
  activity: 'Stop equipment use',
  damage_recovery: 'Recovering from damage',
  refit_cooldown: 'Refit cooling down',
  paused: 'Exercise paused',
  preset_changed: 'Preset changed',
  obstructed: 'Armour does not fit',
});

/** Spec section 7 order, with simulation reasons the spec text does not name. */
export const REFUSAL_PRECEDENCE = Object.freeze([
  'destroyed',
  'dead',
  'enemy_station',
  'contested',
  'busy',
  'outside',
  'overflight',
  'los',
  'speed',
  'activity',
  'damage_recovery',
  'refit_cooldown',
  'illegal_preset',
  'paused',
  'preset_changed',
  'obstructed',
]);

const ISSUE_TEXT = Object.freeze({
  unknown_suit: 'Unknown suit.',
  over_capacity: 'Too many held items.',
  duplicate: 'Duplicate item.',
  unknown_item: 'Unknown item.',
  mortar_requires_heavy: 'Mortar requires Heavy.',
  illegal_item: 'Item is illegal on this suit.',
  shield_requires_medium_or_heavy: 'Shield requires Medium or Heavy.',
  unknown_pack: 'Unknown pack.',
  medkit_limit: 'Medkit limit is one.',
});

const DENIAL_OVERLAY = new Set([
  'busy', 'refit_cooldown', 'illegal_preset', 'already_equipped',
  'preset_changed', 'paused', 'dead', 'obstructed',
]);

export function issueMessage(check) {
  const reason = check?.reason || 'illegal_item';
  const text = ISSUE_TEXT[reason] || 'Loadout is illegal.';
  return `${reason}: ${text}`;
}

function issueControl(check) {
  if (!check) return 'slots';
  if (check.reason === 'unknown_suit') return 'suit';
  if (check.reason === 'unknown_pack' || check.reason === 'shield_requires_medium_or_heavy') return 'pack';
  if (check.itemId) return `slot:${check.itemId}`;
  return 'slots';
}

function suitName(armourId) {
  return SUITS[armourId] ? SUITS[armourId].name : String(armourId || '');
}

/**
 * Options the validator accepts on this suit, drawn from the released,
 * editor-visible catalogue. The current illegal value stays in the draft, not in the list.
 */
function legalHeldItems(suitId) {
  return editorHeldItems(suitId)
    .filter((id) => validateLoadout(suitId, { items: [id], pack: 'energy', medkits: 1 }).ok)
    .map((id) => ({ id, name: itemName(id) }));
}

/** Packs this suit may wear that are available without a world registry. */
function legalPacks(suitId) {
  return Object.keys(PACKS)
    .filter((id) => isPackAvailable(id, null) && validateLoadout(suitId, { items: [], pack: id, medkits: 1 }).ok)
    .map((id) => ({ id, name: packName(id) }));
}

function itemName(id) {
  if (!id) return 'Empty';
  const item = heldItem(id);
  return item ? item.name : String(id);
}

function packName(id) {
  const pack = PACKS[id];
  if (!pack) return id;
  return pack.displayName || pack.name || id;
}

function nearLayout(player) {
  if (!player?.position) return null;
  const { x, z } = player.position;
  let margin = null;
  for (const layout of allLayouts()) {
    if (inHorizontalRect(x, z, layout.service)) return layout;
    if (inHorizontalRect(x, z, layout.visitMargin)) margin = layout;
  }
  return margin;
}

function stationRecord(game, id) {
  return (game?.stations || []).find((station) => station.id === id) || null;
}

function resultEvent(game) {
  const events = game?.events || [];
  for (let index = events.length - 1; index >= 0; index -= 1) {
    const event = events[index];
    if (event.type === 'refit_cancelled' || event.type === 'refit_committed' || event.type === 'refit_unchanged') {
      return event;
    }
  }
  return null;
}

function resultCount(game, type) {
  return (game?.events || []).filter((event) => event.type === type).length;
}

function refusalLine(reason, preset) {
  if (reason === 'illegal_preset') {
    const check = preset
      ? validateLoadout(preset.armourId, { items: preset.items, pack: preset.packId, medkits: 1 })
      : { ok: false, reason: 'illegal_preset' };
    if (check.ok) return 'illegal_preset: Loadout is illegal.';
    return issueMessage(check);
  }
  return REFUSAL_SENTENCES[reason] || String(reason || '');
}

function refitOffer(preset, bindingLabel) {
  const label = bindingLabel || 'F';
  const suit = suitName(preset?.armourId);
  const name = preset?.name || suit;
  if (!name || name === suit) return `${label} — Refit: ${suit}`;
  return `${label} — Refit: ${name} (${suit})`;
}

function committedLine(player) {
  const items = (player.slots || []).filter(Boolean);
  const names = items.map((id) => itemName(id)).join(', ');
  return `Committed: ${suitName(player.armourId)} · ${names}`;
}

function supplyMeter(player) {
  const ticks = player?.serviceTicks || 0;
  if (ticks > REFIT_PREPARATION_TICKS) {
    return { name: 'Supply', state: 'Supplying', fraction: 1, ticks, text: 'Supply · Supplying' };
  }
  if (ticks > 0) {
    return {
      name: 'Supply',
      state: 'Supplying',
      fraction: ticks / REFIT_PREPARATION_TICKS,
      ticks,
      text: `Supply · Supplying ${ticks} / ${REFIT_PREPARATION_TICKS}`,
    };
  }
  return { name: 'Supply', state: 'Ready', fraction: 0, ticks: 0, text: 'Supply · Ready' };
}

function refitMeter(player, committed) {
  let ticks = 0;
  if (player?.refit && player.refit.ticks > 0) ticks = player.refit.ticks;
  else if (committed) ticks = REFIT_PREPARATION_TICKS;
  if (ticks > 0) {
    return {
      name: 'Refit',
      state: 'Refitting',
      ticks,
      fraction: Math.min(1, ticks / REFIT_PREPARATION_TICKS),
      text: `Refit · Refitting ${ticks} / ${REFIT_PREPARATION_TICKS}`,
    };
  }
  return { name: 'Refit', state: 'Ready', ticks: 0, fraction: 0, text: 'Refit · Ready' };
}

function repairMeter(station) {
  const hp = station && Number.isFinite(station.hp) ? station.hp : 0;
  const maxHp = station && Number.isFinite(station.maxHp) ? station.maxHp : STATION_MAX_HP;
  const disabled = !station || station.operational === false || hp <= 0;
  if (disabled) {
    return {
      name: 'Repair',
      state: 'Repairing',
      fraction: STATION_REENABLE_HP > 0 ? Math.max(0, Math.min(1, hp / STATION_REENABLE_HP)) : 0,
      hp,
      maxHp,
      threshold: STATION_REENABLE_HP,
      text: `Repairing: ${hp} / ${STATION_REENABLE_HP} to restore service`,
    };
  }
  return {
    name: 'Repair',
    state: 'Ready',
    fraction: maxHp > 0 ? Math.max(0, Math.min(1, hp / maxHp)) : 0,
    hp,
    maxHp,
    threshold: STATION_REENABLE_HP,
    text: `Station ${hp} / ${maxHp}`,
  };
}

/** Spawn-preparation hint. Touch has no editor key, so it names the menu Loadout button. */
function prepareLine(hidden, label) {
  const line = label
    ? `Press ${label} to change armour and loadout before you leave the pad`
    : 'Pause and open Loadout to change armour and loadout before you leave the pad';
  return { ...hidden, visible: true, meters: false, reason: 'spawn_prepare', line };
}

/**
 * One actionable line for the player who is in or near a service volume.
 * `options.next` is the saved preset to describe. It does not write the simulation.
 * `options.bindingLabel` is the refit key shown in the prompt. Default F.
 * `options.prepare` (spawn preparation open) shows the editor hint away from a
 * bay, with `options.loadoutLabel` as the key; an empty label is the touch copy.
 */
export function stationPrompt(game, player, input = null, options = {}) {
  const hidden = {
    visible: false,
    opensEditor: false,
    reason: '',
    line: '',
    result: '',
    resultCount: 0,
    supply: supplyMeter(player),
    refit: refitMeter(player, false),
    repair: repairMeter(null),
  };
  if (!game || !player?.position) return hidden;
  const layout = nearLayout(player)
    || (player.refit?.stationId ? layoutById(player.refit.stationId) : null);
  const event = resultEvent(game);
  if (!layout && !event) return options.prepare ? prepareLine(hidden, options.loadoutLabel) : hidden;
  const stationLayout = layout || (event && player.refit?.stationId ? layoutById(player.refit.stationId) : nearLayout(player));
  const station = stationLayout ? stationRecord(game, stationLayout.id) : (game.stations || [])[0] || null;
  const sample = input || {};
  const report = station
    ? getStationEligibility(station, player, game, sample)
    : { ok: false, reason: 'outside' };
  const next = options.next || player.pendingPreset || null;
  const bindingLabel = options.bindingLabel || 'F';
  const committed = resultCount(game, 'refit_committed');
  const cancelled = resultCount(game, 'refit_cancelled');
  const unchanged = resultCount(game, 'refit_unchanged');
  let reason = '';
  let line = '';
  let result = '';
  if (event?.type === 'refit_committed') {
    reason = 'refit_committed';
    result = committedLine(player);
    line = result;
  } else if (event?.type === 'refit_cancelled') {
    reason = event.reason || 'refit_cancelled';
    result = refusalLine(reason, next);
    line = result;
  } else if (event?.type === 'refit_unchanged') {
    reason = 'already_equipped';
    line = 'Already equipped — Supplying';
  } else if (!report.ok) {
    reason = report.reason;
    line = refusalLine(reason, next);
  } else if (DENIAL_OVERLAY.has(player.denial) && player.denial !== 'already_equipped') {
    reason = player.denial;
    line = refusalLine(reason, next);
  } else if (next && sameEquipment(player, next)) {
    reason = 'already_equipped';
    line = 'Already equipped — Supplying';
  } else if (next) {
    reason = 'eligible';
    line = refitOffer(next, bindingLabel);
  } else {
    reason = 'outside';
    line = refusalLine('outside', next);
  }
  const shown = Boolean(layout) || Boolean(event);
  return {
    visible: shown && Boolean(line),
    opensEditor: false,
    reason,
    line,
    result,
    resultCount: committed + cancelled + unchanged,
    supply: supplyMeter(player),
    refit: refitMeter(player, committed > 0),
    repair: repairMeter(station),
  };
}

function slotColumn(items, capacity) {
  const list = Array.isArray(items) ? items.filter((id) => id != null && id !== '') : [];
  const slots = [];
  for (let index = 0; index < capacity; index += 1) {
    const id = list[index] || '';
    slots.push({
      slot: index + 1,
      id,
      name: id ? itemName(id) : 'Empty',
      empty: !id,
    });
  }
  return slots;
}

function equippedColumn(player) {
  const armourId = player?.armourId || 'light';
  const capacity = SUITS[armourId] ? SUITS[armourId].slots : 3;
  const packId = player ? packIdOf(player) : 'energy';
  return {
    label: 'EQUIPPED',
    readOnly: true,
    armourId,
    suitName: suitName(armourId),
    slots: slotColumn(player?.slots || [], capacity),
    capacity,
    packId,
    packName: packName(packId),
  };
}

/**
 * EQUIPPED is the live kit. NEXT AT STATION is the saved selection, or `draft`
 * when the editor is holding an unsaved edit. An illegal draft is not a save.
 */
export function editorView(player, book, draft = null, options = {}) {
  const selected = book.selected();
  const showing = draft
    ? {
      id: draft.id || selected.id,
      name: draft.name != null ? String(draft.name).slice(0, 32) : selected.name,
      armourId: draft.armourId || selected.armourId,
      items: Array.isArray(draft.items) ? draft.items.filter((id) => id != null && id !== '') : selected.items.slice(),
      packId: draft.packId || selected.packId,
      revision: selected.revision,
    }
    : selected;
  const capacity = SUITS[showing.armourId] ? SUITS[showing.armourId].slots : (SUITS.light.slots);
  const check = validateLoadout(showing.armourId, { items: showing.items, pack: showing.packId, medkits: 1 });
  const issue = draft && !check.ok
    ? { reason: check.reason, itemId: check.itemId || null, message: issueMessage(check), control: issueControl(check) }
    : null;
  return {
    equipped: equippedColumn(player),
    note: options.preparing
      ? 'Spawn preparation: closing this panel equips this loadout now.'
      : 'Queued for next station or restart.',
    next: {
      label: options.preparing ? 'SPAWN LOADOUT' : 'NEXT AT STATION',
      id: showing.id,
      name: showing.name,
      armourId: showing.armourId,
      suitName: suitName(showing.armourId),
      slots: slotColumn(showing.items, capacity),
      capacity,
      packId: showing.packId,
      packName: packName(showing.packId),
      items: showing.items.slice(),
    },
    suits: ['light', 'medium', 'heavy'].map((id) => ({ id, name: SUITS[id].name, slots: SUITS[id].slots })),
    items: legalHeldItems(showing.armourId),
    packs: legalPacks(showing.armourId),
    presets: book.list().map((preset) => ({
      id: preset.id,
      name: preset.name,
      armourId: preset.armourId,
      selected: preset.id === book.selectedId(),
    })),
    selectedId: book.selectedId(),
    autoRefit: book.autoRefit() === true,
    issue,
  };
}

/**
 * Menu suit choice queues the saved preset for that suit. It does not restart.
 * With `game`, spawn preparation equips it at once (prepareSpawn).
 */
export function queueMenuSuit(player, book, suitId, game = null) {
  let chosen = book.presetForSuit(suitId);
  if (!chosen) {
    const ensured = book.ensureSuit(suitId);
    chosen = ensured.preset;
  } else {
    book.select(chosen.id);
  }
  return game ? prepareSpawn(player, game, book.selected()) : queuePreset(player, book.selected());
}
