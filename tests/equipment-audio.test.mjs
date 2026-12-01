import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, statSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AUDIO_ASSETS, MUSIC_SLOTS, FINDER_MAX_SECONDS, VOICE_BUDGETS,
  bounceCueGain, createCueGate, createGameAudio, drainLoopVariant, resolveFinderCue, routeGameEvent,
} from '../public/audio.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const player = { id: 'player', position: { x: 0, y: 0, z: 0 } };
const at = (x, z) => ({ x, y: 0, z });
const idsOf = plans => plans.map(plan => plan.id).sort();

const equipmentManifest = JSON.parse(readFileSync(path.join(root, 'public/audio/equipment-v1/manifest.json'), 'utf8'));
const v1Manifest = JSON.parse(readFileSync(path.join(root, 'public/audio/v1/manifest.json'), 'utf8'));
const knownCues = new Map();
for (const asset of [...v1Manifest.assets, ...equipmentManifest.assets]) knownCues.set(asset.id, asset);

function routedIds(event, options) {
  return idsOf(routeGameEvent(event, player, 0, options));
}

test('equipment events map to cues that exist in a manifest and on disk', () => {
  const cases = [
    [{ type: 'weapon_fired', itemId: 'blaster', tick: 0 }, ['blaster-shot']],
    [{ type: 'weapon_fired', itemId: 'plasma', tick: 0 }, ['plasma-shot']],
    [{ type: 'weapon_fired', itemId: 'laserRifle', tick: 0 }, ['rifle-shot']],
    [{ type: 'weapon_fired', itemId: 'disc', tick: 0 }, ['launcher-fire']],
    [{ type: 'fire', tick: 0 }, ['launcher-fire']],
    [{ type: 'impact', itemId: 'blaster', position: at(3, 0), projectileId: 1 }, ['blaster-impact']],
    [{ type: 'impact', itemId: 'plasma', position: at(3, 0), projectileId: 2 }, []],
    [{ type: 'impact', position: at(3, 0) }, ['impact']],
    [{ type: 'damage_applied', kind: 'practice', hpDamage: 20, itemId: 'blaster', position: at(4, 0), projectileId: 3 }, ['blaster-impact']],
    [{ type: 'damage_applied', kind: 'practice', hpDamage: 90, itemId: 'disc', position: at(4, 0) }, ['target-hit']],
    [{ type: 'damage_applied', kind: 'practice', hpDamage: 55, itemId: 'plasma', position: at(4, 0) }, []],
    [{ type: 'projectile_detonated', itemId: 'plasma', position: at(5, 0), projectileId: 9 }, ['plasma-blast']],
    [{ type: 'projectile_detonated', itemId: 'disc', position: at(5, 0), projectileId: 4 }, []],
    [{ type: 'beam_started', shooterId: 'player', tick: 1 }, ['drain-loop', 'drain-start']],
    [{ type: 'beam_stopped', shooterId: 'player', tick: 2 }, ['drain-loop', 'drain-stop']],
    [{ type: 'energy_disrupted', tick: 3, amount: 0.01, shooterId: 'player' }, []],
    [{ type: 'laser_finder_started', tick: 0, actorId: 'player', local: true }, ['laser-finder-sting']],
    [{ type: 'laser_finder_stopped', actorId: 'player' }, ['laser-finder-sting']],
    [{ type: 'hand_grenade_thrown', tick: 0, id: 1 }, ['grenade-throw']],
    [{ type: 'throwable_bounced', id: 1, kind: 'handGrenade', position: at(2, 1), incoming: { x: 0, y: -6, z: 0 } }, ['grenade-bounce']],
    [{ type: 'throwable_detonated', kind: 'handGrenade', id: 1, explosionId: 8, position: at(2, 1) }, ['grenade-blast']],
    [{ type: 'mine_thrown', tick: 0, id: 2 }, ['mine-toss']],
    [{ type: 'mine_armed', id: 2, position: at(2, 2) }, ['mine-armed']],
    [{ type: 'mine_triggered', mineId: 2, position: at(2, 2) }, []],
    [{ type: 'throwable_detonated', kind: 'mine', id: 2, explosionId: 9, position: at(2, 2) }, ['mine-blast']],
    [{ type: 'beacon_placed', id: 3, position: at(1, 1) }, ['beacon-place']],
    [{ type: 'beacon_removed', id: 3, position: at(1, 1) }, ['beacon-remove']],
    [{ type: 'pickup_collected', pickupType: 'med_patch', pickupId: 'p1', actorId: 'player' }, ['pickup-patch']],
    [{ type: 'pickup_collected', pickupType: 'supply_crate', pickupId: 'c1', actorId: 'player' }, ['pickup-crate']],
    [{ type: 'veil_toggled', on: true, tick: 1 }, ['veil-on']],
    [{ type: 'veil_toggled', on: false, tick: 2 }, ['veil-off']],
    [{ type: 'veil_depleted', tick: 3 }, ['veil-depleted']],
    [{ type: 'pack_deployed', objectId: 'd1', tick: 4 }, ['flag-pickup']],
    [{ type: 'pack_deploy_rejected', tick: 5, reason: 'blocked' }, ['impact']],
  ];
  for (const [event, expected] of cases) {
    const ids = routedIds(event);
    assert.deepEqual(ids, [...expected].sort(), event.type + ' ' + (event.itemId || event.kind || ''));
    for (const id of ids) {
      const asset = knownCues.get(id);
      assert.ok(asset, `missing manifest entry for ${id}`);
      assert.equal(AUDIO_ASSETS[id], `./${asset.file}`);
      const file = path.join(root, 'public', asset.file);
      const hash = createHash('sha256').update(readFileSync(file)).digest('hex');
      assert.equal(hash, asset.sha256, id);
    }
  }
});

test('the licensed finder song slot is empty', () => {
  const slot = MUSIC_SLOTS['laser-finder-haddaway-cue'];
  assert.equal(slot.path, null);
  assert.equal(slot.status, 'missing');
  assert.equal(slot.licence, null);
  assert.equal(slot.maxSeconds, 3);
  assert.equal(equipmentManifest.empty_slots[0].status, 'missing');
  assert.equal(equipmentManifest.assets.some(asset => /haddaway|what-is-love/i.test(asset.id)), false);
  const media = [];
  const walk = directory => {
    for (const name of readdirSync(directory)) {
      const full = path.join(directory, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (/\.(wav|mp3|ogg|flac|m4a)$/i.test(name)) media.push(full);
    }
  };
  walk(path.join(root, 'public'));
  assert.equal(media.some(file => /haddaway|what-is-love/i.test(file)), false);
  const cue = resolveFinderCue({ type: 'laser_finder_started', actorId: 'player', local: true });
  assert.equal(cue.id, 'laser-finder-sting');
  assert.equal(cue.gain, 0.25);
  assert.equal(cue.maxSeconds, FINDER_MAX_SECONDS);
  assert.equal(cue.source, 'placeholder');
  assert.equal(resolveFinderCue({ type: 'laser_finder_started', actorId: 'player' }, { enabled: false }), null);
  assert.equal(resolveFinderCue({ type: 'laser_finder_started', actorId: 'player' }, { finderCue: false }), null);
  assert.equal(resolveFinderCue({ type: 'laser_finder_started', local: false, actorId: 'player' }), null);
  assert.equal(resolveFinderCue({ type: 'laser_finder_started', actorId: 'other', local: true }, { localActorId: 'player' }), null);
  assert.equal(resolveFinderCue(
    { type: 'laser_finder_started', actorId: 'player' },
    {},
    { path: 'secret.wav', licence: null, maxSeconds: 9, gain: 0.25 },
  ), null);
  const capped = resolveFinderCue(
    { type: 'laser_finder_started', actorId: 'player' },
    {},
    { path: 'secret.wav', licence: 'owner-cleared', trimStart: 1, trimEnd: 9, gain: 0.25 },
  );
  assert.equal(capped.maxSeconds, 3);
  assert.equal(capped.offset, 1);
});

test('blaster, plasma and rifle shots keep their rate limits', () => {
  const gate = createCueGate();
  const take = event => routeGameEvent(event, player).filter(plan => gate.accept(plan, event));
  assert.equal(take({ type: 'weapon_fired', itemId: 'blaster', tick: 0 }).length, 1);
  assert.equal(take({ type: 'weapon_fired', itemId: 'blaster', tick: 20 }).length, 0);
  assert.equal(take({ type: 'weapon_fired', itemId: 'blaster', tick: 36 }).length, 1);
  assert.equal(take({ type: 'weapon_fired', itemId: 'plasma', tick: 0 }).length, 1);
  assert.equal(take({ type: 'weapon_fired', itemId: 'plasma', tick: 40 }).length, 0);
  assert.equal(take({ type: 'weapon_fired', itemId: 'plasma', tick: 72 }).length, 1);
  assert.equal(take({ type: 'weapon_fired', itemId: 'laserRifle', tick: 0 }).length, 1);
  assert.equal(take({ type: 'weapon_fired', itemId: 'laserRifle', tick: 40 }).length, 0);
  assert.equal(take({ type: 'weapon_fired', itemId: 'laserRifle', tick: 72 }).length, 1);
});

test('finder sting cooldown is 15 seconds and is local only', () => {
  const gate = createCueGate();
  const take = tick => routeGameEvent(
    { type: 'laser_finder_started', tick, actorId: 'player', local: true },
    player,
  ).filter(plan => gate.accept(plan, { tick }));
  const first = take(0);
  assert.equal(first.length, 1);
  assert.equal(first[0].maxSeconds, 3);
  assert.equal(take(1799).length, 0);
  assert.equal(take(1800).length, 1);
  assert.deepEqual(routedIds({ type: 'laser_finder_started', tick: 4000, actorId: 'spotter', local: false }), []);
  gate.mute();
  assert.equal(take(4000).length, 0);
  gate.unmute();
  gate.pause();
  assert.equal(take(4000).length, 0);
});

test('drain audio follows beam edges, and veil or deploy edges do not repeat', () => {
  assert.equal(drainLoopVariant('active').gain, 0.34);
  assert.equal(drainLoopVariant('active').rate, 1);
  assert.equal(drainLoopVariant('starved').gain, 0.18);
  assert.equal(drainLoopVariant('starved').rate, 0.78);
  for (let tick = 0; tick < 120; tick += 1) {
    assert.deepEqual(routeGameEvent({ type: 'energy_disrupted', tick, amount: 0.01, shooterId: 'player' }, player), []);
  }
  const veil = createCueGate();
  let veilCues = 0;
  for (let tick = 0; tick < 120; tick += 1) {
    for (const plan of routeGameEvent({ type: 'veil_toggled', on: true, tick }, player)) {
      if (veil.accept(plan, { tick })) veilCues += 1;
    }
  }
  assert.equal(veilCues, 1);
  assert.equal(routeGameEvent({ type: 'veil_toggled', on: false, tick: 120 }, player).filter(plan => veil.accept(plan, { tick: 120 })).length, 1);
  const packs = createCueGate();
  const once = routeGameEvent({ type: 'pack_deployed', objectId: 'socket-1', tick: 0 }, player)
    .filter(plan => packs.accept(plan, { tick: 0 }));
  assert.equal(once.length, 1);
  assert.equal(once[0].id, 'flag-pickup');
  assert.equal(routeGameEvent({ type: 'pack_deployed', objectId: 'socket-1', tick: 80 }, player)
    .filter(plan => packs.accept(plan, { tick: 80 })).length, 0);
  assert.equal(bounceCueGain({ x: 0, y: -1, z: 0 }), 0);
  assert.ok(bounceCueGain({ x: 0, y: -8, z: 0 }) > 0);
  assert.equal(routeGameEvent({
    type: 'throwable_bounced', id: 4, position: at(1, 1), incoming: { x: 0, y: -1, z: 0 },
  }, player).length, 0);
});

test('mute, pause and reset on the gate block new cues without replaying them', () => {
  const gate = createCueGate();
  const shot = tick => routeGameEvent({ type: 'weapon_fired', itemId: 'blaster', tick }, player)[0];
  assert.equal(gate.accept(shot(0), { tick: 0 }), true);
  gate.mute();
  assert.equal(gate.accept(shot(36), { tick: 36 }), false);
  gate.unmute();
  assert.equal(gate.accept(shot(36), { tick: 36 }), true);
  gate.pause();
  assert.equal(gate.accept(shot(72), { tick: 72 }), false);
  gate.resume();
  gate.reset();
  assert.equal(gate.accept(shot(73), { tick: 73 }), true);
});

test('committed equipment and v1 wav hashes match their manifests', () => {
  for (const [label, manifest] of [['v1', v1Manifest], ['equipment-v1', equipmentManifest]]) {
    for (const asset of manifest.assets) {
      const bytes = readFileSync(path.join(root, 'public', asset.file));
      assert.equal(createHash('sha256').update(bytes).digest('hex'), asset.sha256, `${label}:${asset.id}`);
      assert.equal(bytes.length, asset.bytes);
    }
  }
});

function pythonWithNumpy() {
  for (const bin of ['python3', 'python3.11', 'python3.12', 'python3.14']) {
    const probe = spawnSync(bin, ['-c', 'import numpy'], { encoding: 'utf8' });
    if (probe.status === 0) return bin;
  }
  return null;
}

test('equipment generator output is deterministic when NumPy is available', () => {
  const python = pythonWithNumpy();
  if (!python) {
    console.log('NumPy is not importable from python3 or python3.11 in this environment. Manifest SHA-256 values were compared with the committed WAV bytes instead of a regenerated copy.');
    return;
  }
  const directory = mkdtempSync(path.join(tmpdir(), 'long-feud-equipment-audio-'));
  try {
    const run = spawnSync(python, [path.join(root, 'tools/generate-equipment-audio.py'), '--output-dir', directory], {
      cwd: root,
      encoding: 'utf8',
    });
    assert.equal(run.status, 0, run.stderr || run.stdout);
    const regenerated = JSON.parse(readFileSync(path.join(directory, 'manifest.json'), 'utf8'));
    assert.equal(regenerated.assets.length, equipmentManifest.assets.length);
    for (const asset of equipmentManifest.assets) {
      const copy = regenerated.assets.find(entry => entry.id === asset.id);
      assert.equal(copy.sha256, asset.sha256, asset.id);
      const bytes = readFileSync(path.join(directory, `${asset.id}.wav`));
      assert.equal(createHash('sha256').update(bytes).digest('hex'), asset.sha256);
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

function installFakeAudio() {
  const sources = [];
  const memory = new Map();
  const previousStorage = globalThis.localStorage;
  globalThis.localStorage = {
    getItem: key => (memory.has(key) ? memory.get(key) : null),
    setItem: (key, value) => memory.set(key, value),
    removeItem: key => memory.delete(key),
  };
  class Param {
    constructor(value) { this.value = value; }
    cancelScheduledValues() {}
    setTargetAtTime(value) { this.value = value; }
    setValueAtTime(value) { this.value = value; }
  }
  class GraphNode {
    connect() {}
    disconnect() {}
  }
  class Gain extends GraphNode {
    constructor() { super(); this.gain = new Param(1); }
  }
  class Source extends GraphNode {
    constructor() {
      super();
      this.playbackRate = new Param(1);
      this.loop = false;
      this.buffer = null;
      this.started = false;
      this.stopped = false;
      this.args = [];
      sources.push(this);
    }
    connect(node) { this.output = node; }
    start(...args) { this.started = true; this.args = args; }
    stop() { this.stopped = true; this.onended?.(); }
  }
  class Context {
    constructor() { this.state = 'suspended'; this.currentTime = 0; this.destination = new GraphNode(); }
    createGain() { return new Gain(); }
    createDynamicsCompressor() {
      return {
        threshold: new Param(-6), knee: new Param(0), ratio: new Param(1),
        attack: new Param(0), release: new Param(0), connect() {}, disconnect() {},
      };
    }
    createBufferSource() { return new Source(); }
    createStereoPanner() { return { pan: new Param(0), connect() {}, disconnect() {} }; }
    resume() { this.state = 'running'; return Promise.resolve(); }
    decodeAudioData() { return Promise.resolve({ duration: 0.5, length: 24000 }); }
    close() { return Promise.resolve(); }
  }
  const previous = { AudioContext: globalThis.AudioContext, fetch: globalThis.fetch };
  globalThis.AudioContext = Context;
  globalThis.fetch = async () => ({ ok: true, status: 200, arrayBuffer: async () => new ArrayBuffer(8) });
  return {
    sources,
    restore() {
      globalThis.AudioContext = previous.AudioContext;
      globalThis.fetch = previous.fetch;
      globalThis.localStorage = previousStorage;
    },
  };
}

const body = () => ({ id: 'player', position: { x: 0, y: 0, z: 0 }, velocity: { x: 0, y: 0, z: 0 }, grounded: true, jetting: false });

test('playback stays inside voice budgets and caps the finder sting at 3 seconds', async () => {
  const fake = installFakeAudio();
  try {
    const audio = createGameAudio();
    assert.equal(await audio.start(), true);
    for (let index = 0; index < 5; index += 1) {
      audio.event({ type: 'weapon_fired', itemId: 'disc', tick: index }, body(), 0);
    }
    const reports = fake.sources.filter(source => source.buffer?.cueId === 'launcher-fire');
    assert.equal(reports.length, 5);
    assert.equal(reports.filter(source => !source.stopped).length, VOICE_BUDGETS['weapon-report']);
    audio.event({ type: 'laser_finder_started', tick: 0, actorId: 'player', local: true }, body(), 0);
    const sting = fake.sources.filter(source => source.buffer?.cueId === 'laser-finder-sting');
    assert.equal(sting.length, 1);
    assert.deepEqual(sting[0].args, [0, 0, 3]);
    audio.event({ type: 'laser_finder_started', tick: 600, actorId: 'player', local: true }, body(), 0);
    assert.equal(fake.sources.filter(source => source.buffer?.cueId === 'laser-finder-sting').length, 1);
  } finally {
    fake.restore();
  }
});

test('pause, mute and reset silence every voice and do not replay missed cues', async () => {
  const fake = installFakeAudio();
  try {
    const audio = createGameAudio();
    await audio.start();
    audio.event({ type: 'beam_started', shooterId: 'player', tick: 0 }, body(), 0);
    audio.event({ type: 'weapon_fired', itemId: 'blaster', tick: 0 }, body(), 0);
    const live = () => fake.sources.filter(source => source.started && !source.stopped);
    assert.ok(live().some(source => source.buffer.cueId === 'drain-loop'));
    assert.ok(live().some(source => source.buffer.cueId === 'blaster-shot'));
    audio.pause();
    assert.equal(live().length, 0);
    const pausedCount = fake.sources.length;
    audio.event({ type: 'weapon_fired', itemId: 'blaster', tick: 80 }, body(), 0);
    audio.event({ type: 'beam_stopped', shooterId: 'player', tick: 80 }, body(), 0);
    assert.equal(fake.sources.length, pausedCount);
    await audio.start();
    audio.reset();
    assert.equal(live().length, 0);
    const resetCount = fake.sources.length;
    audio.event({ type: 'beam_stopped', shooterId: 'player', tick: 90 }, body(), 0);
    assert.equal(fake.sources.length, resetCount);
    audio.setEnabled(false);
    audio.event({ type: 'weapon_fired', itemId: 'blaster', tick: 100 }, body(), 0);
    audio.event({ type: 'laser_finder_started', tick: 100, actorId: 'player', local: true }, body(), 0);
    assert.equal(fake.sources.length, resetCount);
    audio.setEnabled(true);
    audio.event({ type: 'weapon_fired', itemId: 'blaster', tick: 100 }, body(), 0);
    assert.equal(fake.sources.filter(source => source.buffer?.cueId === 'blaster-shot' && !source.stopped).length, 1);
    audio.setFinderCue(false);
    const hidden = fake.sources.length;
    audio.event({ type: 'laser_finder_started', tick: 4000, actorId: 'player', local: true }, body(), 0);
    assert.equal(fake.sources.length, hidden);
  } finally {
    fake.restore();
    globalThis.localStorage?.removeItem('long-feud-audio-v1');
  }
});

test('a missing equipment file does not throw and does not block other cues', async () => {
  const fake = installFakeAudio();
  globalThis.fetch = async pathName => ({
    ok: !String(pathName).includes('blaster-shot'),
    status: String(pathName).includes('blaster-shot') ? 404 : 200,
    arrayBuffer: async () => new ArrayBuffer(8),
  });
  try {
    const audio = createGameAudio();
    assert.equal(await audio.start(), true);
    assert.equal(audio.getStatus().status, 'partial');
    assert.doesNotThrow(() => audio.event({ type: 'weapon_fired', itemId: 'blaster', tick: 0 }, body(), 0));
    audio.event({ type: 'weapon_fired', itemId: 'laserRifle', tick: 0 }, body(), 0);
    assert.equal(fake.sources.filter(source => source.buffer?.cueId === 'blaster-shot').length, 0);
    assert.equal(fake.sources.filter(source => source.buffer?.cueId === 'rifle-shot').length, 1);
  } finally {
    fake.restore();
  }
});

test('the drain loop retunes starved playback on the shared cue and stops on release', async () => {
  const fake = installFakeAudio();
  try {
    const audio = createGameAudio();
    await audio.start();
    audio.event({ type: 'beam_started', shooterId: 'player', tick: 0 }, body(), 0);
    const before = fake.sources.length;
    for (let tick = 0; tick < 120; tick += 1) {
      audio.event({ type: 'energy_disrupted', tick, shooterId: 'player', targetId: 'practice', amount: 0.01 }, body(), 0);
    }
    assert.equal(fake.sources.length, before);
    const loop = fake.sources.find(source => source.buffer?.cueId === 'drain-loop');
    audio.update({
      ...body(),
      drainBeam: { state: 'starved' },
    }, { active: true, ski: false }, { x: 0, y: 1, z: 0 });
    assert.equal(loop.playbackRate.value, drainLoopVariant('starved').rate);
    assert.equal(loop.output.gain.value, drainLoopVariant('starved').gain);
    audio.event({ type: 'beam_stopped', shooterId: 'player', tick: 130, reason: 'released' }, body(), 0);
    assert.equal(loop.stopped, true);
    assert.equal(fake.sources.filter(source => source.buffer?.cueId === 'drain-stop').length, 1);
  } finally {
    fake.restore();
  }
});
