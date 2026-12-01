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
});

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const ramp = (min, max, v) => {
  const t = clamp((v - min) / (max - min), 0, 1);
  return t * t * (3 - 2 * t);
};
const finite = v => Number.isFinite(v) ? v : 0;
const STORAGE_KEY = 'long-feud-audio-v1';
const MAX_VOICES = 16;
const MIX = Object.freeze({ movement: .65, weapons: .8, objectives: .85 });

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

/** Constructing the controller is silent. unlock() must run from a user gesture. */
export function createGameAudio({ onStatus = () => {} } = {}) {
  let settings = { enabled: true, volume: .6 };
  try {
    const saved = JSON.parse(globalThis.localStorage?.getItem(STORAGE_KEY) || 'null');
    if (saved && typeof saved.enabled === 'boolean') settings.enabled = saved.enabled;
    if (saved && Number.isFinite(saved.volume)) settings.volume = clamp(saved.volume, 0, 1);
  } catch { /* Storage may be unavailable; sound remains session-local. */ }

  let context = null, master = null, loadPromise = null, active = false;
  let status = 'idle', previous = null, lastJetEdge = -Infinity, lastLanding = -Infinity;
  const buses = {}, buffers = new Map(), loops = new Map(), voices = new Set();
  const playedObjectiveIds = new Set();
  const report = () => onStatus({ ...settings, status, loaded: buffers.size, total: Object.keys(AUDIO_ASSETS).length });
  const persist = () => {
    try { globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(settings)); } catch { /* Optional. */ }
    report();
  };
  const ready = () => Boolean(active && settings.enabled && context?.state === 'running');
  const smooth = (parameter, value, seconds = .03) => {
    const now = context.currentTime;
    parameter.cancelScheduledValues(now);
    parameter.setTargetAtTime(value, now, seconds);
  };

  function stopVoice(voice, seconds = .025) {
    if (voice.stopping) return;
    voice.stopping = true;
    const now = context.currentTime;
    voice.gain.gain.cancelScheduledValues(now);
    voice.gain.gain.setTargetAtTime(0, now, Math.max(.003, seconds / 3));
    try { voice.source.stop(now + seconds); } catch { /* Already ended. */ }
  }

  function silence() {
    if (context) {
      for (const voice of voices) stopVoice(voice);
      for (const voice of loops.values()) stopVoice(voice);
    }
    loops.clear();
    previous = null;
    lastJetEdge = lastLanding = -Infinity;
  }

  function makeVoice(id, bus, gain, loop = false, pan = 0, priority = 0) {
    if (!ready() || !buffers.has(id)) return null;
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
    const voice = { source, gain: level, panner, priority, stopping: false };
    source.onended = () => {
      voices.delete(voice);
      source.disconnect(); level.disconnect(); panner?.disconnect();
    };
    if (!loop) voices.add(voice);
    source.start();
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
      buffers.set(id, await context.decodeAudioData(await response.arrayBuffer()));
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

  function event(event, player, yaw = 0) {
    // Events are deliberately never queued while muted, paused or loading.
    if (!ready()) return;
    if (event.type === 'fire' || event.type === 'weapon_fired') makeVoice('launcher-fire', 'weapons', .7);
    const practiceHit = event.type === 'damage_applied' && event.kind === 'practice' && event.hpDamage > 0;
    const legacyHit = event.type === 'hit' || event.type === 'impact';
    if ((practiceHit || legacyHit) && event.position) {
      const dx = event.position.x - player.position.x, dy = event.position.y - player.position.y;
      const dz = event.position.z - player.position.z, distance = Math.hypot(dx, dy, dz);
      if (distance > 500) return;
      const attenuation = 1 / (1 + distance / 45);
      const pan = .75 * (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / Math.max(1, Math.hypot(dx, dz));
      const targetHit = practiceHit || event.type === 'hit';
      makeVoice(targetHit ? 'target-hit' : 'impact', 'weapons', (targetHit ? .55 : .45) * attenuation, false, pan);
    }
  }

  function update(player, input, normal) {
    const isActive = Boolean(input.active);
    if (!isActive) { if (active) { active = false; silence(); } return; }
    active = true;
    const targets = movementAudioTargets(player, input.ski, normal);
    if (ready()) {
      loop('ski-loop', targets.skiGain, targets.skiRate, targets.skiGain ? .03 : .017);
      loop('wind-loop', targets.windGain, targets.windRate);
      loop('jet-loop', targets.jetGain);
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
    for (const asset of played) makeVoice(asset.id, 'objectives', asset.gain, false, 0, 2);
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
    start() { active = true; previous = null; return unlock(); },
    pause() { active = false; silence(); },
    /**
     * Stop movement loops once per exclusive transition.
     * One-shot voices stay so a capture cue started on the completion frame can finish.
     * pause() still silences everything, for hide and page teardown.
     */
    stopLoops() {
      if (context) {
        for (const voice of loops.values()) stopVoice(voice);
      }
      loops.clear();
      previous = null;
      lastJetEdge = -Infinity;
      active = false;
    },
    reset() { silence(); playedObjectiveIds.clear(); },
    setEnabled(value) {
      settings.enabled = Boolean(value);
      if (!settings.enabled) silence();
      persist();
    },
    setVolume(value) {
      settings.volume = clamp(finite(Number(value)), 0, 1);
      if (master) smooth(master.gain, settings.volume, .02);
      persist();
    },
    getStatus() { return { ...settings, status, loaded: buffers.size, total: Object.keys(AUDIO_ASSETS).length }; },
  };
}
