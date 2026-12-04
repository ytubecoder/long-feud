/**
 * Accepted-event translation for one local presentation session.
 * IDs are assigned here, once, and never written back onto simulation events.
 * No DOM and no Three.js.
 *
 * A committed simulation tick is one batch: session id + tick. Delivering that
 * batch again does not mint another cue. A new session (restart) keeps its own
 * ids even when the simulation tick counter starts over.
 */

import { reasonText } from './reasons.js';

/** Newest-retained history of translated cues. */
export const EVENT_QUEUE_BOUND = 64;

/** Catalogue bound for recent ids. Older ids can be delivered again. */
export const EVENT_ID_MEMORY = 2048;

/** Visible channel budgets from the event catalogue. Newest retained. */
export const CHANNEL_BOUNDS = Object.freeze({
  objective: 4,
  localResult: 2,
  refusal: 4,
  recovery: 4,
  other: 8,
});

const TOOL_REASONS = new Set(['no_target', 'wrong_target', 'full', 'blocked', 'self', 'dead']);

/** How many lines the HUD shows. History bounds stay in CHANNEL_BOUNDS. */
export const VISIBLE_BOUNDS = Object.freeze({
  objective: 1,
  localResult: 2,
  refusal: 1,
  recovery: 1,
});

const ITEM_NAMES = Object.freeze({
  disc: 'Disc launcher',
  chaingun: 'Chaingun',
  grenade: 'Grenade launcher',
  mortar: 'Mortar',
  repair: 'Repair tool',
  medical: 'Medical tool',
});

const REASON_TEXT = Object.freeze({
  no_target: 'No target',
  wrong_target: 'Wrong target',
  full: 'Already full',
  blocked: 'Blocked',
  self: 'Cannot target yourself',
  dead: 'Target is down',
  equipping: 'EQUIPPING',
  not_implemented: 'That tool is not available yet.',
  passive_pack: 'That pack is passive.',
  shield_illegal: 'Shield is not available.',
  shield_lockout: 'Shield is locked.',
  shield_energy: 'Not enough energy for the shield.',
  empty: 'No Medkit remaining',
  firing: 'Already firing',
  active: 'Already healing',
  fire: 'firing',
  damage: 'damage',
  death: 'suit lost',
});

/** Seconds a row stays up. Missing keys are history only, not toasts. */
const LIFE = Object.freeze({
  'exercise.depart': 2,
  'flag.local_pickup': 3,
  'target.destroyed': 2.5,
  'hp.critical.enter': 2,
  'energy.low.enter': 2,
  'ammo.empty': 2,
  'medkit.empty': 2,
  'medkit.rejected': 2,
  'medkit.interrupted': 2,
  'medkit.complete': 2,
  'tool.invalid': 2,
  'shot.rejected': 2,
  'selection.rejected': 2,
  'shield.depleted': 2.5,
  'hit.shield': 0.12,
  'refit.complete': 2.5,
  'loadout.prepared': 2.5,
  'refit.cancelled': 2.5,
  'equipment.rejected': 2,
  'drill.online': 2.5,
});

const HP_ENTER = 0.25;
const HP_REARM = 0.3;
const ENERGY_ENTER = 0.15;
const ENERGY_REARM = 0.2;
const HIT_FLASH = 0.12;

function itemName(itemId) {
  if (itemId == null || itemId === '') return 'Weapon';
  return ITEM_NAMES[itemId] || String(itemId);
}

function reasonSentence(reason) {
  if (typeof reason !== 'string' || reason.length === 0) return 'Cannot do that';
  if (REASON_TEXT[reason]) return REASON_TEXT[reason];
  // Equipment codes (throwables, packs, targeting) use the shared plain-English table.
  return reasonText(reason) || reason.replaceAll('_', ' ');
}

const EQUIPMENT_ITEM_NAMES = Object.freeze({
  mine: 'Mine',
  beacon: 'Beacon',
  handGrenade: 'Hand grenade',
});

/** Same words as equipment-view's notice line, without the trailing full stop. */
function equipmentRefusalSentence(payload) {
  const item = payload.simType === 'laser_finder_rejected'
    ? 'Laser finder'
    : EQUIPMENT_ITEM_NAMES[payload.item] || 'Item';
  const sentence = typeof payload.reason === 'string' ? reasonText(payload.reason) : '';
  const phrase = sentence ? sentence.charAt(0).toLowerCase() + sentence.slice(1) : 'rejected';
  return `${item}: ${phrase}`;
}

/** Refit cancel copy. Weapon reasons stay on reasonSentence, including dead. */
function refitCancelSentence(reason) {
  const sentences = {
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
    illegal_preset: 'Loadout is illegal',
  };
  if (typeof reason === 'string' && sentences[reason]) return sentences[reason];
  return reasonSentence(reason);
}

/** Never round a partial heal up to the full 35 HP grant. */
function formatDelivered(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const snapped = Math.round(value * 1000) / 1000;
  const tenths = Math.floor(snapped * 10 + 1e-6) / 10;
  if (Number.isInteger(tenths)) return String(tenths);
  return tenths.toFixed(1);
}

function copyFor(cue) {
  const payload = cue.payload || {};
  switch (cue.type) {
    case 'exercise.depart': return 'Run started';
    case 'flag.local_pickup': return 'You have the enemy flag';
    case 'target.destroyed': return 'Target destroyed';
    case 'hp.critical.enter': return 'Critical health';
    case 'energy.low.enter': return 'Low energy';
    case 'ammo.empty': return `${itemName(payload.itemId)}: out of ammunition`;
    case 'medkit.empty': return 'No Medkit remaining';
    case 'tool.invalid': return reasonSentence(payload.reason);
    case 'shot.rejected': return reasonSentence(payload.reason);
    case 'selection.rejected': return reasonSentence(payload.reason);
    case 'medkit.rejected': return reasonSentence(payload.reason);
    case 'hit.shield': return 'Shield absorbed';
    case 'shield.depleted': return 'Shield off: energy depleted';
    case 'refit.complete': return 'Refit complete';
    case 'loadout.prepared': return 'Spawn loadout equipped';
    case 'drill.online': return 'Home station online';
    case 'refit.cancelled': return `Refit cancelled: ${refitCancelSentence(payload.reason)}`;
    case 'medkit.interrupted': return `Healing interrupted: ${reasonSentence(payload.reason)}`;
    case 'equipment.rejected': return equipmentRefusalSentence(payload);
    case 'medkit.complete': {
      const shown = formatDelivered(payload.delivered);
      return shown == null ? 'Healing complete' : `Healing complete: ${shown} HP`;
    }
    default: return '';
  }
}

function emptyChannels() {
  return {
    objective: [],
    localResult: [],
    refusal: [],
    recovery: [],
    other: [],
  };
}

function finite(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

export function createEventLog() {
  return {
    epoch: 0,
    sessionId: null,
    nextSequence: 1,
    watermark: 0,
    seenIds: [],
    seenSet: new Set(),
    queue: [],
    channels: emptyChannels(),
    ingestedTick: null,
    targetLives: new Map(),
    medkitActive: false,
    medkitDelivered: null,
    frameOpen: false,
    frameCues: [],
    frameIngested: 0,
    clock: 0,
    paused: false,
    live: [],
    hitUntil: -1,
    suppressPickup: false,
    noticeSequence: 1,
    thresholds: { hpArmed: true, energyArmed: true },
  };
}

/** Drop transient ids and cues. Tick numbers from the new attempt may repeat. */
export function startSession(log, sessionId) {
  log.epoch += 1;
  const requested = typeof sessionId === 'string' && sessionId.length > 0 ? sessionId : null;
  log.sessionId = requested || `s${log.epoch}`;
  log.nextSequence = 1;
  log.watermark = 0;
  log.seenIds = [];
  log.seenSet = new Set();
  log.queue = [];
  log.channels = emptyChannels();
  log.ingestedTick = null;
  log.targetLives = new Map();
  log.medkitActive = false;
  log.medkitDelivered = null;
  log.frameCues = [];
  log.frameIngested = 0;
  log.clock = 0;
  log.paused = false;
  log.live = [];
  log.hitUntil = -1;
  log.suppressPickup = false;
  log.noticeSequence = 1;
  log.thresholds = { hpArmed: true, energyArmed: true };
  return log.sessionId;
}

export function currentSession(log) {
  return log.sessionId;
}

/** Last accepted presentation sequence. Zero means this session has accepted nothing. */
export function eventWatermark(log) {
  return log.watermark;
}

export function beginFrame(log) {
  log.frameOpen = true;
  log.frameCues = [];
  log.frameIngested = 0;
  return log;
}

/** Cues accepted during the open frame. A frame with no ingested tick is empty. */
export function endFrame(log) {
  const cues = log.frameIngested > 0 ? log.frameCues.slice() : [];
  log.frameOpen = false;
  log.frameCues = [];
  log.frameIngested = 0;
  return cues;
}

export function eventQueue(log) {
  return log.queue.slice();
}

export function eventChannels(log) {
  return {
    objective: log.channels.objective.slice(),
    localResult: log.channels.localResult.slice(),
    refusal: log.channels.refusal.slice(),
    recovery: log.channels.recovery.slice(),
    other: log.channels.other.slice(),
  };
}

export function eventLogSize(log) {
  const channels = {};
  for (const [name, list] of Object.entries(log.channels)) channels[name] = list.length;
  return {
    queue: log.queue.length,
    rememberedIds: log.seenIds.length,
    channels,
  };
}

function remember(log, id) {
  if (log.seenSet.has(id)) return false;
  log.seenSet.add(id);
  log.seenIds.push(id);
  while (log.seenIds.length > EVENT_ID_MEMORY) {
    const expired = log.seenIds.shift();
    log.seenSet.delete(expired);
  }
  return true;
}

function enqueue(log, cue) {
  log.queue.push(cue);
  while (log.queue.length > EVENT_QUEUE_BOUND) log.queue.shift();
  const channel = log.channels[cue.channel] ? cue.channel : 'other';
  const list = log.channels[channel];
  list.push(cue);
  const bound = CHANNEL_BOUNDS[channel] || CHANNEL_BOUNDS.other;
  while (list.length > bound) list.shift();
}

function presentationOf(event) {
  const type = event && event.type;
  if (type === 'depart') return { type: 'exercise.depart', channel: 'objective' };
  if (type === 'pickup') return { type: 'flag.local_pickup', channel: 'objective' };
  if (type === 'complete') return { type: 'exercise.complete', channel: 'objective' };
  if (type === 'player_died') return { type: 'exercise.failed', channel: 'objective' };
  if (type === 'damage_applied') {
    if (event.self || event.kind === 'player') return { type: 'damage.self', channel: 'other' };
    return { type: 'hit.hp', channel: 'localResult' };
  }
  if (type === 'shield_absorbed') return { type: 'hit.shield', channel: 'localResult' };
  if (type === 'shot_rejected') {
    if (event.reason === 'ammo') return { type: 'ammo.empty', channel: 'refusal' };
    if (event.reason === 'cooldown') return { type: 'weapon.cooldown', channel: 'refusal' };
    if (TOOL_REASONS.has(event.reason)) return { type: 'tool.invalid', channel: 'refusal' };
    return { type: 'shot.rejected', channel: 'refusal' };
  }
  if (type === 'medkit_rejected') {
    if (event.reason === 'empty') return { type: 'medkit.empty', channel: 'refusal' };
    return { type: 'medkit.rejected', channel: 'refusal' };
  }
  if (type === 'medkit_started') return { type: 'medkit.begin', channel: 'recovery' };
  if (type === 'medkit_interrupted') return { type: 'medkit.interrupted', channel: 'recovery' };
  if (type === 'healing_applied') return { type: 'healing.applied', channel: 'recovery' };
  if (type === 'shield_depleted') return { type: 'shield.depleted', channel: 'refusal' };
  if (type === 'shield_toggled') return { type: 'shield.toggled', channel: 'other' };
  if (type === 'selection_rejected') return { type: 'selection.rejected', channel: 'refusal' };
  if (type === 'throw_rejected' || type === 'placement_rejected' || type === 'laser_finder_rejected') {
    return { type: 'equipment.rejected', channel: 'refusal' };
  }
  if (type === 'refit_committed') return { type: 'refit.complete', channel: 'localResult' };
  if (type === 'spawn_prepared') return { type: 'loadout.prepared', channel: 'localResult' };
  if (type === 'repair_drill_complete') return { type: 'drill.online', channel: 'localResult' };
  if (type === 'refit_cancelled') return { type: 'refit.cancelled', channel: 'localResult' };
  return { type: type || 'unknown', channel: 'other' };
}

function payloadOf(event) {
  if (!event || typeof event !== 'object') return {};
  const payload = {};
  if (typeof event.reason === 'string') payload.reason = event.reason;
  if (event.itemId != null) payload.itemId = event.itemId;
  if (typeof event.cause === 'string') payload.cause = event.cause;
  if (event.targetId != null) payload.targetId = event.targetId;
  if (event.kind != null) payload.kind = event.kind;
  if (event.self != null) payload.self = Boolean(event.self);
  const amount = finite(event.amount);
  if (amount != null) payload.amount = amount;
  const hp = finite(event.hp);
  if (hp != null) payload.hp = hp;
  const hpDamage = finite(event.hpDamage);
  if (hpDamage != null) payload.hpDamage = hpDamage;
  const elapsed = finite(event.elapsed);
  if (elapsed != null) payload.elapsed = elapsed;
  if (typeof event.source === 'string') payload.source = event.source;
  if (typeof event.item === 'string') payload.item = event.item;
  if (event.type === 'laser_finder_rejected') payload.simType = event.type;
  if (event.position && typeof event.position === 'object') {
    payload.position = {
      x: finite(event.position.x),
      y: finite(event.position.y),
      z: finite(event.position.z),
    };
  }
  return payload;
}

function makeCue(log, index, tick, simTime, simType, presentation, subjectId, objectId, payload) {
  return {
    id: `${log.sessionId}:${tick}:${index}`,
    sessionId: log.sessionId,
    sequence: null,
    tick,
    simTime,
    simType,
    type: presentation.type,
    channel: presentation.channel,
    subjectId,
    objectId,
    payload,
  };
}

/**
 * One positive-HP → dead transition per target life.
 * Respawn arms the next life and does not emit while the timer is running.
 */
function observeTargets(log, packet, indexBase, tick, simTime) {
  const cues = [];
  let index = indexBase;
  const targets = Array.isArray(packet.targets) ? packet.targets.slice() : [];
  targets.sort((a, b) => String(a && a.id).localeCompare(String(b && b.id)));
  const seen = new Set();
  for (const target of targets) {
    if (!target || target.id == null) continue;
    seen.add(target.id);
    const hp = finite(target.hp);
    const knownHp = hp == null ? 0 : hp;
    let life = log.targetLives.get(target.id);
    if (!life) {
      log.targetLives.set(target.id, { hp: knownHp, life: 1, emitted: false });
      continue;
    }
    const wasAlive = life.hp > 0;
    const nowDead = !(knownHp > 0);
    if (wasAlive && nowDead && !life.emitted) {
      life.emitted = true;
      cues.push(makeCue(
        log,
        index,
        tick,
        simTime,
        'target_destroyed',
        { type: 'target.destroyed', channel: 'localResult' },
        null,
        target.id,
        { targetId: target.id, life: life.life, hits: finite(packet.hits) },
      ));
      index += 1;
    } else if (!wasAlive && knownHp > 0) {
      life.life += 1;
      life.emitted = false;
    }
    life.hp = knownHp;
  }
  for (const id of [...log.targetLives.keys()]) {
    if (!seen.has(id)) log.targetLives.delete(id);
  }
  return { cues, index };
}

/**
 * Medkit completion is not a simulation event. Synthesize it only when an
 * active channel ends without interruption, death or a session reset.
 */
function observeMedkit(log, packet, index, tick, simTime, events) {
  const cues = [];
  const interrupted = events.some((event) => event && (event.type === 'medkit_interrupted' || event.type === 'player_died'));
  const reset = events.some((event) => event && event.type === 'spawn');
  const channel = packet.medkit && typeof packet.medkit === 'object' ? packet.medkit : null;
  if (log.medkitActive && !channel && !interrupted && !reset) {
    let delivered = finite(log.medkitDelivered);
    for (const event of events) {
      if (event && event.type === 'healing_applied' && event.source === 'medkit' && finite(event.amount) != null) {
        delivered = (delivered || 0) + event.amount;
      }
    }
    cues.push(makeCue(
      log,
      index,
      tick,
      simTime,
      'medkit_completed',
      { type: 'medkit.complete', channel: 'recovery' },
      'player',
      null,
      { delivered },
    ));
  }
  if (channel && finite(channel.delivered) != null) log.medkitDelivered = finite(channel.delivered);
  log.medkitActive = Boolean(channel);
  return cues;
}

/** Cue hysteresis only. The stable HUD flags stay on the snapshot. */
function observeThresholds(log, packet, index, tick, simTime) {
  const cues = [];
  let next = index;
  const hp = finite(packet.hp);
  const maxHp = finite(packet.maxHp);
  if (hp != null && maxHp != null && maxHp > 0) {
    const fraction = hp / maxHp;
    if (log.thresholds.hpArmed && fraction <= HP_ENTER) {
      log.thresholds.hpArmed = false;
      cues.push(makeCue(
        log,
        next,
        tick,
        simTime,
        'hp_critical',
        { type: 'hp.critical.enter', channel: 'objective' },
        'player',
        null,
        { fraction, hp, maxHp },
      ));
      next += 1;
    } else if (!log.thresholds.hpArmed && fraction > HP_REARM) {
      log.thresholds.hpArmed = true;
    }
  }
  const energy = finite(packet.energy);
  if (energy != null) {
    if (log.thresholds.energyArmed && energy <= ENERGY_ENTER) {
      log.thresholds.energyArmed = false;
      cues.push(makeCue(
        log,
        next,
        tick,
        simTime,
        'energy_low',
        { type: 'energy.low.enter', channel: 'objective' },
        'player',
        null,
        { energy },
      ));
      next += 1;
    } else if (!log.thresholds.energyArmed && energy > ENERGY_REARM) {
      log.thresholds.energyArmed = true;
    }
  }
  return cues;
}

function trimLive(log, channel) {
  const bound = CHANNEL_BOUNDS[channel] || CHANNEL_BOUNDS.other;
  const kept = [];
  const same = [];
  for (const item of log.live) {
    if (item.channel === channel) same.push(item);
    else kept.push(item);
  }
  const newest = same.slice(-bound);
  log.live = kept.concat(newest).sort((a, b) => a.sequence - b.sequence);
}

function dropPickupRows(log) {
  log.suppressPickup = true;
  log.live = log.live.filter((item) => item.type !== 'flag.local_pickup');
  log.frameCues = log.frameCues.filter((cue) => cue.type !== 'flag.local_pickup');
}

/**
 * One presentation owner decides what is visible and what may play.
 * History still records every accepted cue. Toasts and the hit flash do not.
 */
function presentCue(log, cue) {
  if (cue.type === 'exercise.complete' || cue.type === 'exercise.failed') dropPickupRows(log);
  if (log.suppressPickup && cue.type === 'flag.local_pickup') return false;
  if (cue.type === 'hit.hp') {
    log.hitUntil = log.clock + HIT_FLASH;
    return false;
  }
  const override = finite(cue.life);
  const life = override != null ? override : LIFE[cue.type];
  if (!life || life <= 0) return false;
  const text = cue.text || copyFor(cue);
  if (!text) return false;
  cue.text = text;
  log.live.push({
    id: cue.id,
    sequence: cue.sequence,
    type: cue.type,
    channel: cue.channel,
    text,
    payload: cue.payload,
    expiresAt: log.clock + life,
  });
  trimLive(log, cue.channel);
  return true;
}

function accept(log, cues) {
  const accepted = [];
  for (const cue of cues) {
    if (!remember(log, cue.id)) continue;
    cue.sequence = log.nextSequence;
    log.nextSequence += 1;
    log.watermark = cue.sequence;
    if (!cue.text) cue.text = copyFor(cue);
    enqueue(log, cue);
    const superseded = log.suppressPickup && cue.type === 'flag.local_pickup';
    if (cue.type === 'exercise.complete' || cue.type === 'exercise.failed') {
      for (let index = accepted.length - 1; index >= 0; index -= 1) {
        if (accepted[index].type === 'flag.local_pickup') accepted.splice(index, 1);
      }
      dropPickupRows(log);
    }
    const show = !superseded && !(log.suppressPickup && cue.type === 'flag.local_pickup');
    if (show && log.frameOpen) log.frameCues.push(cue);
    if (show) presentCue(log, cue);
    if (show) accepted.push(cue);
  }
  return accepted;
}

function newest(list, count) {
  if (!list.length || count <= 0) return [];
  return list.slice(-count);
}

/** Rows whose lifetime has not expired. Newest within each visible budget. */
export function visibleNotifications(log) {
  const clock = log.clock || 0;
  const live = (log.live || []).filter((item) => item.expiresAt > clock);
  const take = (channel) => newest(
    live.filter((item) => item.channel === channel),
    VISIBLE_BOUNDS[channel] || 0,
  );
  return {
    objective: take('objective'),
    localResult: take('localResult'),
    refusal: take('refusal'),
    recovery: take('recovery'),
    hit: clock < log.hitUntil,
    clock,
  };
}

/**
 * Solo pause clock. A paused call does not move lifetimes.
 * The first running call after a pause drops rows `invalidate` rejects.
 * Objective audio is not replayed here.
 */
export function advancePresentation(log, dt = 0, options = {}) {
  if (!log.sessionId) startSession(log);
  const paused = options.paused === true;
  const wasPaused = log.paused === true;
  if (paused) {
    log.paused = true;
    return visibleNotifications(log);
  }
  if (wasPaused && typeof options.invalidate === 'function') {
    log.live = log.live.filter((item) => options.invalidate(item) !== true);
  }
  log.paused = false;
  const step = typeof dt === 'number' && Number.isFinite(dt) && dt > 0 ? dt : 0;
  log.clock += step;
  log.live = log.live.filter((item) => item.expiresAt > log.clock);
  return visibleNotifications(log);
}

/** A line that is not a simulation event. It does not schedule an objective cue. */
export function presentNotice(log, spec = {}) {
  if (!log.sessionId) startSession(log);
  const life = finite(spec.life);
  const cue = {
    id: `${log.sessionId}:notice:${log.noticeSequence}`,
    sessionId: log.sessionId,
    sequence: null,
    tick: null,
    simTime: null,
    simType: null,
    type: spec.type || 'notice',
    channel: spec.channel || 'objective',
    subjectId: null,
    objectId: null,
    payload: {},
    text: spec.text || '',
    life: life != null && life > 0 ? life : 2,
  };
  log.noticeSequence += 1;
  return accept(log, [cue]);
}

/**
 * Ingest one committed tick. Returns only the cues accepted this call.
 * The same session and tick is the same batch, including a second delivery
 * after the simulation has cleared its event array.
 */
export function ingestTick(log, packet = {}) {
  if (!log.sessionId) startSession(log);
  const tick = finite(packet.tick) == null ? 0 : packet.tick;
  const key = `${log.sessionId}:${tick}`;
  log.frameIngested += 1;
  if (log.ingestedTick === key) return [];
  log.ingestedTick = key;
  const simTime = finite(packet.simTime);
  const events = Array.isArray(packet.events) ? packet.events : [];
  const cues = [];
  for (let index = 0; index < events.length; index += 1) {
    const event = events[index] || {};
    const presentation = presentationOf(event);
    cues.push(makeCue(
      log,
      index,
      tick,
      simTime,
      event.type || null,
      presentation,
      event.actorId ?? null,
      event.targetId ?? event.itemId ?? null,
      payloadOf(event),
    ));
  }
  const observed = observeTargets(log, packet, events.length, tick, simTime);
  cues.push(...observed.cues);
  const medkitCues = observeMedkit(log, packet, observed.index, tick, simTime, events);
  cues.push(...medkitCues);
  cues.push(...observeThresholds(log, packet, observed.index + medkitCues.length, tick, simTime));
  return accept(log, cues);
}

/** Read a live tick without writing ids or fields back onto the game. */
export function ingestSimulationTick(log, game, player) {
  const targets = Array.isArray(game && game.targets) ? game.targets.map((target) => ({
    id: target.id,
    hp: target.hp,
    maxHp: target.maxHp,
    respawn: target.respawn,
  })) : [];
  const medkit = player && player.medkit && typeof player.medkit === 'object'
    ? { delivered: player.medkit.delivered, elapsed: player.medkit.elapsed }
    : null;
  return ingestTick(log, {
    tick: game ? game.tick : 0,
    simTime: game ? game.simTime : null,
    hits: game ? game.hits : null,
    events: game && Array.isArray(game.events) ? game.events : [],
    targets,
    medkit,
    alive: player ? player.alive : null,
    hp: player ? player.hp : null,
    maxHp: player ? player.maxHp : null,
    energy: player ? player.energy : null,
  });
}
