/** Presentation-only audio. No audio state feeds back into simulation. */
export const AUDIO_ASSETS = Object.freeze({
  'launcher-fire': './audio/v1/launcher-fire.wav',
  impact: './audio/v1/impact.wav',
  'target-hit': './audio/v1/target-hit.wav',
  'ski-loop': './audio/v1/ski-loop.wav',
  'wind-loop': './audio/v1/wind-loop.wav',
  'jet-start': './audio/v1/jet-start.wav',
  'jet-loop': './audio/v1/jet-loop.wav',
  'jet-stop': './audio/v1/jet-stop.wav',
  'flag-pickup': './audio/v1/flag-pickup.wav',
  'flag-capture': './audio/v1/flag-capture.wav',
  landing: './audio/v1/landing.wav',
  'blaster-shot': './audio/equipment-v1/blaster-shot.wav',
  'blaster-impact': './audio/equipment-v1/blaster-impact.wav',
  'plasma-shot': './audio/equipment-v1/plasma-shot.wav',
  'plasma-blast': './audio/equipment-v1/plasma-blast.wav',
  'rifle-shot': './audio/equipment-v1/rifle-shot.wav',
  'drain-start': './audio/equipment-v1/drain-start.wav',
  'drain-loop': './audio/equipment-v1/drain-loop.wav',
  'drain-stop': './audio/equipment-v1/drain-stop.wav',
  'laser-finder-sting': './audio/equipment-v1/laser-finder-sting.wav',
  'grenade-throw': './audio/equipment-v1/grenade-throw.wav',
  'grenade-bounce': './audio/equipment-v1/grenade-bounce.wav',
  'grenade-blast': './audio/equipment-v1/grenade-blast.wav',
  'mine-toss': './audio/equipment-v1/mine-toss.wav',
  'mine-armed': './audio/equipment-v1/mine-armed.wav',
  'mine-blast': './audio/equipment-v1/mine-blast.wav',
  'beacon-place': './audio/equipment-v1/beacon-place.wav',
  'beacon-remove': './audio/equipment-v1/beacon-remove.wav',
  'pickup-patch': './audio/equipment-v1/pickup-patch.wav',
  'pickup-crate': './audio/equipment-v1/pickup-crate.wav',
  'veil-on': './audio/equipment-v1/veil-on.wav',
  'veil-off': './audio/equipment-v1/veil-off.wav',
  'veil-depleted': './audio/equipment-v1/veil-depleted.wav',
});

/** Licensed song slot. path stays null until a cleared file and licence are supplied. */
export const MUSIC_SLOTS = Object.freeze({
  'laser-finder-haddaway-cue': Object.freeze({
    path: null,
    track: 'Haddaway — "What Is Love"',
    licence: null,
    trimStart: null,
    trimEnd: null,
    maxSeconds: 3,
    gain: 0.25,
    status: 'missing',
  }),
});

export const SIM_TICKS_PER_SECOND = 120;
export const FINDER_COOLDOWN_SECONDS = 15;
export const FINDER_MAX_SECONDS = 3;
/** One drain-loop file. Starved playback is the same cue, quieter and slower. */
export const DRAIN_LOOP_VARIANTS = Object.freeze({
  active: Object.freeze({ rate: 1, gain: 0.34 }),
  starved: Object.freeze({ rate: 0.78, gain: 0.18 }),
});
export const VOICE_BUDGETS = Object.freeze({
  'weapon-report': 3,
  'weapon-heavy': 3,
  'weapon-world': 6,
  music: 1,
  objectives: 3,
});

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const ramp = (min, max, v) => {
  const t = clamp((v - min) / (max - min), 0, 1);
  return t * t * (3 - 2 * t);
};
const finite = v => Number.isFinite(v) ? v : 0;
const STORAGE_KEY = 'long-feud-audio-v1';
const MAX_VOICES = 16;
const MIX = Object.freeze({ movement: .65, weapons: .8, objectives: .85, music: .8 });
const LAUNCHER_ITEMS = new Set(['disc', 'chaingun', 'grenade', 'mortar']);
const BLAST_ITEMS = new Set(['plasma', 'handGrenade', 'mine']);

/** Pure, testable mix targets: metres/second, unit surface normal, actual thrust. */
export function movementAudioTargets(player, ski, normal = { x: 0, y: 1, z: 0 }, active = true) {
  const v = player.velocity;
  const x = finite(v.x), y = finite(v.y), z = finite(v.z);
  const speed = Math.hypot(x, y, z);
  const normalLength = Math.hypot(normal.x, normal.y, normal.z) || 1;
  const normalSpeed = (x * normal.x + y * normal.y + z * normal.z) / normalLength;
  const tangentSpeed = Math.sqrt(Math.max(0, speed * speed - normalSpeed * normalSpeed));
  const contact = active && player.grounded && ski;
  const skiAmount = contact ? ramp(3, 45, tangentSpeed) : 0;
  const windAmount = active ? ramp(5, 55, speed) : 0;
  return {
    speed, tangentSpeed,
    skiGain: .42 * skiAmount,
    skiRate: .9 + .35 * skiAmount,
    windGain: .38 * windAmount,
    windRate: .9 + .25 * windAmount,
    jetGain: active && player.jetting ? .52 : 0,
  };
}

/** Objective assets only. Firing, impact and movement stay on their own paths. */
export function objectiveCueAsset(cue) {
  if (!cue) return null;
  if (cue.type === 'flag.local_pickup') return { id: 'flag-pickup', gain: .65 };
  if (cue.type === 'exercise.complete') return { id: 'flag-capture', gain: .7 };
  return null;
}

/** One play per event id. A second claim for the same id returns null. */
export function claimObjectiveCue(seen, cue) {
  const asset = objectiveCueAsset(cue);
  if (!asset || !cue || cue.id == null) return null;
  if (seen.has(cue.id)) return null;
  seen.add(cue.id);
  return asset;
}

/** Muted playback returns no cues. `seen` records ids that actually play. */
export function audibleObjectiveCues(cues, options = {}) {
  if (options.enabled === false) return [];
  const seen = options.seen || new Set();
  const played = [];
  for (const cue of cues || []) {
    const asset = claimObjectiveCue(seen, cue);
    if (asset) played.push({ id: asset.id, gain: asset.gain, eventId: cue.id });
  }
  return played;
}

/** Incoming speed perpendicular to a landing surface; horizontal slope impacts count. */
export function landingAudioGain(velocity, normal) {
  const normalLength = Math.hypot(normal.x, normal.y, normal.z) || 1;
  const approach = -(finite(velocity.x) * normal.x + finite(velocity.y) * normal.y + finite(velocity.z) * normal.z) / normalLength;
  return .42 * ramp(3, 14, Math.max(0, approach));
}

export function drainLoopVariant(state) {
  return state === 'starved' ? DRAIN_LOOP_VARIANTS.starved : DRAIN_LOOP_VARIANTS.active;
}

/** Bounce loudness follows impact speed. Below 2 m/s stays silent. */
export function bounceCueGain(incoming) {
  if (!incoming) return 0.35;
  const speed = Math.hypot(finite(incoming.x), finite(incoming.y), finite(incoming.z));
  if (!(speed >= 2)) return 0;
  return 0.35 * (0.45 + 0.55 * ramp(2, 12, speed));
}

/**
 * Finder start cue. The licensed slot is empty, so the original sting is used.
 * A path without a licence string plays nothing.
 */
export function resolveFinderCue(event, options = {}, slot = MUSIC_SLOTS['laser-finder-haddaway-cue']) {
  if (!event || event.type !== 'laser_finder_started') return null;
  if (options.enabled === false || options.finderCue === false) return null;
  if (event.local === false) return null;
  const localId = options.localActorId || 'player';
  if (event.actorId && event.actorId !== localId) return null;
  if (slot && slot.path) {
    if (typeof slot.licence !== 'string' || slot.licence.length === 0) return null;
    const span = Number.isFinite(slot.trimEnd) && Number.isFinite(slot.trimStart) ? slot.trimEnd - slot.trimStart : slot.maxSeconds;
    return {
      id: 'laser-finder-haddaway-cue',
      gain: finite(slot.gain) || 0.25,
      maxSeconds: Math.min(FINDER_MAX_SECONDS, span > 0 ? span : FINDER_MAX_SECONDS),
      offset: Number.isFinite(slot.trimStart) ? slot.trimStart : 0,
      bus: 'music',
      source: 'licensed',
    };
  }
  return {
    id: 'laser-finder-sting', gain: 0.25, maxSeconds: FINDER_MAX_SECONDS, offset: 0,
    bus: 'music', source: 'placeholder',
  };
}

function localActorId(player) {
  return player?.id || 'player';
}

function isLocal(event, player) {
  if (event.local === false) return false;
  const localId = localActorId(player);
  if (event.actorId && event.actorId !== localId) return false;
  if (event.shooterId && event.shooterId !== localId) return false;
  return true;
}

function placed(event, player, yaw, baseGain) {
  if (!event?.position || !player?.position) return { gain: baseGain, pan: 0, audible: true };
  const dx = event.position.x - player.position.x;
  const dy = event.position.y - player.position.y;
  const dz = event.position.z - player.position.z;
  const distance = Math.hypot(dx, dy, dz);
  if (distance > 500) return { gain: 0, pan: 0, audible: false };
  const attenuation = 1 / (1 + distance / 45);
  const pan = .75 * (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / Math.max(1, Math.hypot(dx, dz));
  return { gain: baseGain * attenuation, pan, audible: true };
}

function play(id, bus, gain, extra = {}) {
  if (!(gain > 0)) return null;
  return {
    action: 'play', id, bus, gain,
    pan: extra.pan || 0,
    priority: extra.priority || 0,
    budget: extra.budget || null,
    cooldownKey: extra.cooldownKey || null,
    cooldownSeconds: extra.cooldownSeconds || 0,
    onceKey: extra.onceKey || null,
    veilState: extra.veilState || null,
    maxSeconds: extra.maxSeconds || 0,
    offset: extra.offset || 0,
  };
}

/** Stateless event-to-cue map. Cooldowns and mute live in createCueGate. */
export function routeGameEvent(event, player = { id: 'player', position: { x: 0, y: 0, z: 0 } }, yaw = 0, options = {}) {
  if (!event || typeof event.type !== 'string') return [];
  const plans = [];
  const add = plan => { if (plan) plans.push(plan); };
  const type = event.type;
  const itemId = event.itemId;

  if (type === 'fire' || (type === 'weapon_fired' && (itemId == null || LAUNCHER_ITEMS.has(itemId)))) {
    add(play('launcher-fire', 'weapons', .7, { budget: 'weapon-report' }));
  } else if (type === 'weapon_fired' && itemId === 'blaster') {
    add(play('blaster-shot', 'weapons', .55, { budget: 'weapon-report', cooldownKey: 'shot:blaster', cooldownSeconds: .2 }));
  } else if (type === 'weapon_fired' && itemId === 'plasma') {
    add(play('plasma-shot', 'weapons', .58, { budget: 'weapon-heavy', cooldownKey: 'shot:plasma', cooldownSeconds: .4 }));
  } else if (type === 'weapon_fired' && itemId === 'laserRifle') {
    add(play('rifle-shot', 'weapons', .6, { budget: 'weapon-heavy', cooldownKey: 'shot:laserRifle', cooldownSeconds: .4 }));
  }

  // Flag pickup and capture play once from present() via the presentation log, not here.

  const practiceHit = type === 'damage_applied' && event.kind === 'practice' && event.hpDamage > 0;
  const worldImpact = type === 'impact' || type === 'hit';
  if ((practiceHit || worldImpact) && event.position) {
    const suppress = BLAST_ITEMS.has(itemId);
    if (itemId === 'blaster') {
      const space = placed(event, player, yaw, .4);
      if (space.audible) add(play('blaster-impact', 'weapons', space.gain, {
        pan: space.pan, budget: 'weapon-world',
        cooldownKey: `blaster-impact:${event.projectileId ?? 'world'}`, cooldownSeconds: .04,
      }));
    } else if (!suppress && itemId !== 'plasma') {
      const targetHit = (practiceHit && itemId !== 'blaster') || type === 'hit';
      const space = placed(event, player, yaw, targetHit ? .55 : .45);
      if (space.audible) add(play(targetHit ? 'target-hit' : 'impact', 'weapons', space.gain, {
        pan: space.pan, budget: 'weapon-world',
      }));
    }
  }

  if (type === 'projectile_detonated' && itemId === 'plasma') {
    const space = placed(event, player, yaw, .62);
    if (space.audible) add(play('plasma-blast', 'weapons', space.gain, {
      pan: space.pan, budget: 'weapon-world',
      onceKey: `plasma-blast:${event.projectileId ?? event.tick ?? 'x'}`,
    }));
  }

  if (type === 'beam_started' && isLocal(event, player)) {
    const variant = drainLoopVariant('active');
    const shooter = event.shooterId || localActorId(player);
    add(play('drain-start', 'weapons', .42, { cooldownKey: `drain-start:${shooter}`, cooldownSeconds: .2 }));
    plans.push({
      action: 'start-loop', id: 'drain-loop', key: `drain:${shooter}`, bus: 'weapons',
      gain: variant.gain, rate: variant.rate, cooldownKey: `drain-loop:${shooter}`, cooldownSeconds: .2,
    });
  }
  if (type === 'beam_stopped' && isLocal(event, player)) {
    const shooter = event.shooterId || localActorId(player);
    plans.push({ action: 'stop-loop', id: 'drain-loop', key: `drain:${shooter}`, fade: .08 });
    add(play('drain-stop', 'weapons', .32, { cooldownKey: `drain-stop:${shooter}`, cooldownSeconds: .1 }));
  }

  if (type === 'laser_finder_started') {
    const cue = resolveFinderCue(event, { ...options, localActorId: localActorId(player) });
    if (cue) add(play(cue.id, cue.bus, cue.gain, {
      budget: 'music', priority: 2, maxSeconds: cue.maxSeconds, offset: cue.offset,
      cooldownKey: 'finder-sting', cooldownSeconds: FINDER_COOLDOWN_SECONDS,
    }));
  }
  if (type === 'laser_finder_stopped' && isLocal(event, player)) {
    plans.push({ action: 'stop', id: 'laser-finder-sting', fade: .12, tau: .033 });
  }

  if (type === 'hand_grenade_thrown') add(play('grenade-throw', 'weapons', .45, { cooldownKey: 'throw:grenade', cooldownSeconds: .4 }));
  if (type === 'mine_thrown') add(play('mine-toss', 'weapons', .48, { cooldownKey: 'throw:mine', cooldownSeconds: .4 }));
  if (type === 'throwable_bounced') {
    const gain = bounceCueGain(event.incoming);
    const space = placed(event, player, yaw, gain);
    if (space.audible) add(play('grenade-bounce', 'weapons', space.gain, {
      pan: space.pan, budget: 'weapon-world',
      cooldownKey: `bounce:${event.id ?? 'x'}`, cooldownSeconds: .08,
    }));
  }
  if (type === 'throwable_detonated' && (event.kind === 'handGrenade' || event.kind === 'mine')) {
    const id = event.kind === 'mine' ? 'mine-blast' : 'grenade-blast';
    const space = placed(event, player, yaw, event.kind === 'mine' ? .7 : .66);
    if (space.audible) add(play(id, 'weapons', space.gain, {
      pan: space.pan, budget: 'weapon-world',
      onceKey: `${id}:${event.explosionId ?? event.id ?? 'x'}`,
    }));
  }
  if (type === 'mine_armed' && isLocal(event, player) && event.local !== false && (!event.ownerId || event.ownerId === localActorId(player))) {
    const space = placed(event, player, yaw, .3);
    if (space.audible) add(play('mine-armed', 'weapons', space.gain, {
      pan: space.pan, onceKey: `mine-armed:${event.id ?? 'x'}`,
    }));
  }
  if (type === 'beacon_placed') {
    const space = placed(event, player, yaw, .4);
    if (space.audible) add(play('beacon-place', 'objectives', space.gain, {
      pan: space.pan, budget: 'objectives', priority: 1,
      cooldownKey: 'beacon:place', cooldownSeconds: .15,
    }));
  }
  if (type === 'beacon_removed') {
    const space = placed(event, player, yaw, .36);
    if (space.audible) add(play('beacon-remove', 'objectives', space.gain, {
      pan: space.pan, budget: 'objectives', priority: 1,
      cooldownKey: 'beacon:remove', cooldownSeconds: .15,
    }));
  }
  if (type === 'pickup_collected' && isLocal(event, player)) {
    const id = event.pickupType === 'supply_crate' ? 'pickup-crate' : event.pickupType === 'med_patch' ? 'pickup-patch' : null;
    if (id) add(play(id, 'objectives', id === 'pickup-crate' ? .48 : .5, {
      budget: 'objectives', priority: 1, onceKey: `pickup:${event.pickupId ?? id}`,
    }));
  }
  if ((type === 'veil_toggled' || type === 'veil_depleted') && isLocal(event, player)) {
    const veilState = type === 'veil_depleted' ? 'depleted' : event.on ? 'on' : 'off';
    const id = veilState === 'on' ? 'veil-on' : veilState === 'depleted' ? 'veil-depleted' : 'veil-off';
    const gain = veilState === 'on' ? .42 : veilState === 'depleted' ? .44 : .38;
    add(play(id, 'objectives', gain, { budget: 'objectives', priority: 1, veilState }));
  }
  if (type === 'pack_deployed' && isLocal(event, player)) {
    add(play('flag-pickup', 'objectives', .4, {
      budget: 'objectives', priority: 1,
      onceKey: event.objectId != null ? `pack:${event.objectId}` : null,
      cooldownKey: 'pack:deployed', cooldownSeconds: .25,
    }));
  }
  if (type === 'pack_deploy_rejected' && isLocal(event, player)) {
    add(play('impact', 'weapons', .22, { budget: 'weapon-world', cooldownKey: 'pack:rejected', cooldownSeconds: .25 }));
  }
  return plans.filter(Boolean);
}

/** Rate limits, one-shot memory and mute/pause. Does not play audio by itself. */
export function createCueGate() {
  const last = new Map();
  const once = new Set();
  let veil = null;
  let muted = false;
  let paused = false;
  const stampOf = (event, now) => Number.isFinite(event?.tick) ? event.tick / SIM_TICKS_PER_SECOND : finite(now);

  function accept(plan, event, now = 0) {
    if (muted || paused || !plan) return false;
    if (plan.onceKey && once.has(plan.onceKey)) return false;
    if (plan.veilState && veil === plan.veilState) return false;
    if (plan.cooldownKey && plan.cooldownSeconds > 0) {
      const at = stampOf(event, now);
      const prev = last.get(plan.cooldownKey);
      if (prev != null && at - prev < plan.cooldownSeconds) return false;
    }
    if (plan.onceKey) once.add(plan.onceKey);
    if (plan.veilState) veil = plan.veilState;
    if (plan.cooldownKey && plan.cooldownSeconds > 0) last.set(plan.cooldownKey, stampOf(event, now));
    return true;
  }

  return {
    accept,
    mute() { muted = true; },
    unmute() { muted = false; },
    pause() { paused = true; },
    resume() { paused = false; },
    reset() { last.clear(); once.clear(); veil = null; },
    get muted() { return muted; },
    get paused() { return paused; },
  };
}

/** Constructing the controller is silent. unlock() must run from a user gesture. */
export function createGameAudio({ onStatus = () => {} } = {}) {
  let settings = { enabled: true, volume: .6, finderCue: true };
  try {
    const saved = JSON.parse(globalThis.localStorage?.getItem(STORAGE_KEY) || 'null');
    if (saved && typeof saved.enabled === 'boolean') settings.enabled = saved.enabled;
    if (saved && Number.isFinite(saved.volume)) settings.volume = clamp(saved.volume, 0, 1);
    if (saved && typeof saved.finderCue === 'boolean') settings.finderCue = saved.finderCue;
  } catch { /* Storage may be unavailable; sound remains session-local. */ }

  let context = null, master = null, loadPromise = null, active = false;
  let status = 'idle', previous = null, lastJetEdge = -Infinity, lastLanding = -Infinity;
  let finderVoice = null;
  const gate = createCueGate();
  const buses = {}, buffers = new Map(), loops = new Map(), voices = new Set();
  const equipmentLoops = new Map();
  const playedObjectiveIds = new Set();
  const report = () => onStatus({
    ...settings, status, loaded: buffers.size, total: Object.keys(AUDIO_ASSETS).length,
    finderSlot: MUSIC_SLOTS['laser-finder-haddaway-cue'].status,
  });
  const persist = () => {
    try { globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(settings)); } catch { /* Optional. */ }
    report();
  };
  const ready = () => Boolean(active && settings.enabled && context?.state === 'running' && !gate.muted && !gate.paused);
  const smooth = (parameter, value, seconds = .03) => {
    const now = context.currentTime;
    parameter.cancelScheduledValues(now);
    parameter.setTargetAtTime(value, now, seconds);
  };

  function stopVoice(voice, seconds = .025, tau = null) {
    if (!voice || voice.stopping) return;
    voice.stopping = true;
    const now = context.currentTime;
    voice.gain.gain.cancelScheduledValues(now);
    voice.gain.gain.setTargetAtTime(0, now, tau ?? Math.max(.003, seconds / 3));
    try { voice.source.stop(now + seconds); } catch { /* Already ended. */ }
    if (voice === finderVoice) finderVoice = null;
  }

  function silence() {
    if (context) {
      for (const voice of voices) stopVoice(voice);
      for (const voice of loops.values()) stopVoice(voice);
      for (const voice of equipmentLoops.values()) stopVoice(voice, .03);
      if (finderVoice) stopVoice(finderVoice, .03);
    }
    voices.clear();
    loops.clear();
    equipmentLoops.clear();
    finderVoice = null;
    previous = null;
    lastJetEdge = lastLanding = -Infinity;
  }

  function evictBudget(name) {
    const max = VOICE_BUDGETS[name];
    if (!max) return;
    const group = [...voices].filter(voice => !voice.stopping && voice.budget === name);
    while (group.length >= max) {
      const oldest = group.shift();
      stopVoice(oldest, .01);
      voices.delete(oldest);
    }
  }

  function makeVoice(id, bus, gain, loop = false, pan = 0, priority = 0, options = {}) {
    if (!ready() || !buffers.has(id)) return null;
    if (!loop && !(gain > 0)) return null;
    if (options.budget) evictBudget(options.budget);
    if (!loop && voices.size >= MAX_VOICES) {
      // Objective cues can replace old effects; ordinary shots cannot evict objectives.
      const candidate = [...voices].find(voice => !voice.stopping && voice.priority <= priority);
      if (!candidate) return null;
      stopVoice(candidate, .01);
      voices.delete(candidate);
    }
    const source = context.createBufferSource(), level = context.createGain();
    source.buffer = buffers.get(id); source.loop = loop;
    level.gain.value = gain;
    source.connect(level);
    let panner = null;
    if (pan && context.createStereoPanner) {
      panner = context.createStereoPanner(); panner.pan.value = clamp(pan, -1, 1);
      level.connect(panner); panner.connect(buses[bus]);
    } else level.connect(buses[bus]);
    const voice = {
      source, gain: level, panner, priority, stopping: false,
      budget: options.budget || null, cueId: id,
    };
    source.onended = () => {
      voices.delete(voice);
      if (finderVoice === voice) finderVoice = null;
      try { source.disconnect(); level.disconnect(); panner?.disconnect(); } catch { /* Already disconnected. */ }
    };
    if (!loop) voices.add(voice);
    if (options.maxSeconds > 0) source.start(0, options.offset || 0, options.maxSeconds);
    else source.start();
    return voice;
  }

  function loop(id, gain, rate = 1, release = .03) {
    let voice = loops.get(id);
    if (!voice) {
      voice = makeVoice(id, 'movement', 0, true);
      if (!voice) return;
      loops.set(id, voice);
    }
    smooth(voice.gain.gain, gain, release);
    smooth(voice.source.playbackRate, rate, .05);
  }

  function perform(plan) {
    if (plan.action === 'stop') {
      if (finderVoice) stopVoice(finderVoice, plan.fade || .12, plan.tau || .033);
      return;
    }
    if (plan.action === 'stop-loop') {
      const voice = equipmentLoops.get(plan.key);
      if (voice) {
        equipmentLoops.delete(plan.key);
        stopVoice(voice, plan.fade || .08);
      }
      return;
    }
    if (plan.action === 'start-loop') {
      if (equipmentLoops.has(plan.key)) return;
      if (equipmentLoops.size >= 2) {
        const oldest = equipmentLoops.keys().next().value;
        const previousVoice = equipmentLoops.get(oldest);
        equipmentLoops.delete(oldest);
        stopVoice(previousVoice, .03);
      }
      const voice = makeVoice(plan.id, plan.bus, plan.gain, true);
      if (!voice) return;
      voice.source.playbackRate.value = plan.rate || 1;
      equipmentLoops.set(plan.key, voice);
      return;
    }
    const voice = makeVoice(plan.id, plan.bus, plan.gain, false, plan.pan || 0, plan.priority || 0, plan);
    if (voice && plan.id === 'laser-finder-sting') finderVoice = voice;
  }

  function initialize() {
    if (context) return true;
    const AudioContext = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AudioContext) { status = 'unavailable'; report(); return false; }
    try {
      context = new AudioContext({ latencyHint: 'interactive' });
      master = context.createGain(); master.gain.value = settings.volume;
      const limiter = context.createDynamicsCompressor();
      limiter.threshold.value = -6; limiter.knee.value = 12; limiter.ratio.value = 6;
      limiter.attack.value = .003; limiter.release.value = .15;
      master.connect(limiter); limiter.connect(context.destination);
      for (const [name, gain] of Object.entries(MIX)) {
        buses[name] = context.createGain(); buses[name].gain.value = gain; buses[name].connect(master);
      }
      return true;
    } catch {
      if (context) void context.close().catch(() => {});
      context = master = null;
      status = 'unavailable'; report(); return false;
    }
  }

  async function load() {
    if (loadPromise) return loadPromise;
    status = 'loading'; report();
    loadPromise = Promise.allSettled(Object.entries(AUDIO_ASSETS).map(async ([id, path]) => {
      const response = await fetch(path);
      if (!response.ok) throw new Error(`${id}: ${response.status}`);
      const decoded = await context.decodeAudioData(await response.arrayBuffer());
      try { decoded.cueId = id; } catch { /* Some buffer implementations are sealed. */ }
      buffers.set(id, decoded);
    })).then(results => {
      const loadedStatus = results.every(result => result.status === 'fulfilled') ? 'ready' : buffers.size ? 'partial' : 'unavailable';
      // Decoding can finish after resume was refused. Loaded buffers alone do not mean playable audio.
      status = context.state === 'running' ? loadedStatus : 'unavailable';
      if (loadedStatus !== 'ready') console.warn('Long Feud: some audio could not load; gameplay continues silently for those cues.');
      report();
    });
    return loadPromise;
  }

  async function unlock() {
    if (!settings.enabled || !initialize()) return false;
    // Invoke resume before the first await so the original click/touch gesture is retained.
    try {
      const resume = context.resume();
      await Promise.all([resume, load()]);
      const running = context.state === 'running';
      // A later Start/toggle gesture may resume an already decoded, previously blocked context.
      status = running ? buffers.size === Object.keys(AUDIO_ASSETS).length ? 'ready' : buffers.size ? 'partial' : 'unavailable' : 'unavailable';
      report();
      return running;
    }
    catch { status = 'unavailable'; report(); return false; }
  }

  function event(simEvent, player, yaw = 0) {
    // Events are deliberately never queued while muted, paused or loading.
    if (!ready()) return;
    const plans = routeGameEvent(simEvent, player, yaw, { finderCue: settings.finderCue, enabled: settings.enabled });
    const stopping = plans.find(plan => plan.action === 'stop-loop');
    const drainLive = stopping ? equipmentLoops.has(stopping.key) : false;
    for (const plan of plans) {
      // A stop that arrives after pause, mute or reset already cleared the loop has no flourish.
      if (stopping && !drainLive && (plan.action === 'stop-loop' || plan.id === 'drain-stop')) continue;
      if (!gate.accept(plan, simEvent, context.currentTime)) continue;
      perform(plan);
    }
  }

  function retuneDrain(player) {
    const key = `drain:${localActorId(player)}`;
    const voice = equipmentLoops.get(key);
    if (!voice || voice.stopping) return;
    const variant = drainLoopVariant(player?.drainBeam?.state);
    smooth(voice.gain.gain, variant.gain, .08);
    smooth(voice.source.playbackRate, variant.rate, .08);
  }

  function update(player, input, normal) {
    const isActive = Boolean(input.active);
    if (!isActive) { if (active) { active = false; gate.pause(); silence(); } return; }
    if (!active) gate.resume();
    active = true;
    const targets = movementAudioTargets(player, input.ski, normal);
    if (ready()) {
      loop('ski-loop', targets.skiGain, targets.skiRate, targets.skiGain ? .03 : .017);
      loop('wind-loop', targets.windGain, targets.windRate);
      loop('jet-loop', targets.jetGain);
      retuneDrain(player);
      const now = context.currentTime;
      if (previous && previous.jetting !== Boolean(player.jetting) && now - lastJetEdge >= .08) {
        makeVoice(player.jetting ? 'jet-start' : 'jet-stop', 'movement', player.jetting ? .48 : .38);
        lastJetEdge = now;
      }
    }
    previous = { jetting: Boolean(player.jetting) };
  }

  function present(cues) {
    if (!ready()) return [];
    const played = audibleObjectiveCues(cues, { seen: playedObjectiveIds });
    for (const asset of played) makeVoice(asset.id, 'objectives', asset.gain, false, 0, 2, { budget: 'objectives' });
    return played;
  }

  function landing(incomingVelocity, contactNormal) {
    if (!ready()) return;
    const gain = landingAudioGain(incomingVelocity, contactNormal), now = context.currentTime;
    if (gain > 0 && now - lastLanding > .18) {
      makeVoice('landing', 'movement', gain);
      lastLanding = now;
    }
  }

  report();
  return {
    unlock, event, update, landing, present,
    start() { active = true; previous = null; gate.resume(); return unlock(); },
    pause() { active = false; gate.pause(); silence(); },
    /**
     * Stop held loops once per exclusive transition: movement loops and the
     * equipment loops (drain beam) whose held fire the transition also clears.
     * One-shot voices stay so a capture cue started on the completion frame can finish.
     * pause() still silences everything, for hide and page teardown.
     */
    stopLoops() {
      if (context) {
        for (const voice of loops.values()) stopVoice(voice);
        for (const voice of equipmentLoops.values()) stopVoice(voice, .03);
      }
      loops.clear();
      equipmentLoops.clear();
      previous = null;
      lastJetEdge = -Infinity;
      active = false;
    },
    reset() { gate.reset(); silence(); playedObjectiveIds.clear(); },
    setEnabled(value) {
      settings.enabled = Boolean(value);
      if (!settings.enabled) { gate.mute(); silence(); }
      else gate.unmute();
      persist();
    },
    setVolume(value) {
      settings.volume = clamp(finite(Number(value)), 0, 1);
      if (master) smooth(master.gain, settings.volume, .02);
      persist();
    },
    setFinderCue(value) {
      settings.finderCue = Boolean(value);
      if (!settings.finderCue && finderVoice) stopVoice(finderVoice, .12, .033);
      persist();
    },
    getStatus() {
      return {
        ...settings, status, loaded: buffers.size, total: Object.keys(AUDIO_ASSETS).length,
        finderSlot: MUSIC_SLOTS['laser-finder-haddaway-cue'].status,
      };
    },
  };
}
