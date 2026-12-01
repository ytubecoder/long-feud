/**
 * Accepted-event translation for one local presentation session.
 * IDs are assigned here, once, and never written back onto simulation events.
 * No DOM and no Three.js.
 *
 * A committed simulation tick is one batch: session id + tick. Delivering that
 * batch again does not mint another cue. A new session (restart) keeps its own
 * ids even when the simulation tick counter starts over.
 */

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

function accept(log, cues) {
  const accepted = [];
  for (const cue of cues) {
    if (!remember(log, cue.id)) continue;
    cue.sequence = log.nextSequence;
    log.nextSequence += 1;
    log.watermark = cue.sequence;
    enqueue(log, cue);
    accepted.push(cue);
    if (log.frameOpen) log.frameCues.push(cue);
  }
  return accepted;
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
  cues.push(...observeMedkit(log, packet, observed.index, tick, simTime, events));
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
  });
}
