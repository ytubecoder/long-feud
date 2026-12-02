import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EVENT_ID_MEMORY,
  EVENT_QUEUE_BOUND,
  advancePresentation,
  beginFrame,
  createEventLog,
  currentSession,
  endFrame,
  eventChannels,
  eventLogSize,
  eventQueue,
  ingestSimulationTick,
  ingestTick,
  presentNotice,
  startSession,
  visibleNotifications,
} from '../public/ui/events.js';
import { audibleObjectiveCues } from '../public/audio.js';
import { projectHud } from '../public/ui/hud.js';
import { adaptState } from '../public/ui/state.js';
import {
  ENEMY_FLAG, HOME_FLAG, armTargetShot, fresh, placeOnFlag, plantExpiredDiscs, step, still, leavePad,
} from './fixtures/ui-fixtures.mjs';

function expiries(count) {
  const { game, player } = fresh();
  const log = createEventLog();
  startSession(log, 'events');
  plantExpiredDiscs(game, count);
  step(game, player, still());
  const cues = ingestSimulationTick(log, game, player);
  return { game, player, log, cues };
}

test('event ids are stable, unique and assigned once', () => {
  const { log, cues } = expiries(2);
  const ids = cues.map((cue) => cue.id);
  assert.equal(ids.length, 2);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(eventQueue(log).map((cue) => cue.id), ids);
  assert.deepEqual(eventQueue(log).map((cue) => cue.sequence), [1, 2]);
  const again = ingestSimulationTick(log, fresh().game, fresh().player);
  void again;
  const repeated = ingestSimulationTick(log, expiries(2).game, expiries(2).player);
  void repeated;
  assert.deepEqual(eventQueue(log).map((cue) => cue.id), ids);
  assert.ok(ids[0].startsWith(`${currentSession(log)}:`));
  assert.notEqual(ids[0], ids[1]);
});

test('two same-type events in one tick get distinct ids', () => {
  const { cues } = expiries(2);
  assert.equal(cues.length, 2);
  assert.equal(cues[0].simType, 'projectile_expired');
  assert.equal(cues[1].simType, cues[0].simType);
  assert.equal(cues[0].tick, cues[1].tick);
  assert.notEqual(cues[0].id, cues[1].id);
  assert.equal(cues[0].id.endsWith(':0'), true);
  assert.equal(cues[1].id.endsWith(':1'), true);
});

test('ingesting the same batch twice yields no second cue', () => {
  const { game, player, log, cues } = expiries(2);
  const before = eventQueue(log).map((cue) => ({ id: cue.id, sequence: cue.sequence }));
  const second = ingestSimulationTick(log, game, player);
  const third = ingestSimulationTick(log, game, player);
  assert.equal(second.length, 0);
  assert.equal(third.length, 0);
  assert.deepEqual(eventQueue(log).map((cue) => ({ id: cue.id, sequence: cue.sequence })), before);
  assert.equal(eventQueue(log).length, cues.length);
});

test('multiple ticks in one frame are consumed in order', () => {
  const { game, player } = fresh();
  const log = createEventLog();
  startSession(log, 'frame');
  beginFrame(log);
  const batches = [];
  for (let i = 0; i < 3; i += 1) {
    plantExpiredDiscs(game, 1);
    step(game, player, still());
    batches.push(ingestSimulationTick(log, game, player));
  }
  const frame = endFrame(log);
  assert.deepEqual(frame.map((cue) => cue.id), batches.flat().map((cue) => cue.id));
  assert.deepEqual(frame.map((cue) => cue.tick), [1, 2, 3]);
  assert.deepEqual(frame.map((cue) => cue.sequence), [1, 2, 3]);
  for (let i = 1; i < frame.length; i += 1) assert.ok(frame[i].tick >= frame[i - 1].tick);
  assert.equal(eventQueue(log).length, 3);
});

test('a render frame with zero ticks mints no events', () => {
  const { game, player } = fresh();
  const log = createEventLog();
  startSession(log, 'idle');
  plantExpiredDiscs(game, 1);
  step(game, player, still());
  beginFrame(log);
  ingestSimulationTick(log, game, player);
  const first = endFrame(log);
  assert.equal(first.length, 1);
  const size = eventLogSize(log);
  beginFrame(log);
  const none = endFrame(log);
  assert.deepEqual(none, []);
  assert.deepEqual(eventLogSize(log), size);
  assert.equal(eventQueue(log).length, 1);
  assert.equal(game.events.length >= 0, true);
});

test('restart with reused tick numbers does not collide or resurrect events', () => {
  const first = fresh();
  const log = createEventLog();
  startSession(log, 'session-a');
  plantExpiredDiscs(first.game, 2);
  step(first.game, first.player, still());
  const original = ingestSimulationTick(log, first.game, first.player);
  assert.equal(first.game.tick, 1);
  assert.equal(original.length, 2);
  const oldIds = original.map((cue) => cue.id);

  startSession(log, 'session-b');
  assert.notEqual(currentSession(log), 'session-a');
  assert.equal(eventQueue(log).length, 0);
  const second = fresh();
  plantExpiredDiscs(second.game, 2);
  step(second.game, second.player, still());
  assert.equal(second.game.tick, first.game.tick);
  const restarted = ingestSimulationTick(log, second.game, second.player);
  const newIds = restarted.map((cue) => cue.id);
  assert.equal(newIds.length, 2);
  for (const id of newIds) assert.equal(oldIds.includes(id), false);
  for (const id of oldIds) assert.equal(eventQueue(log).some((cue) => cue.id === id), false);
  assert.deepEqual(eventQueue(log).map((cue) => cue.id), newIds);
  assert.equal(eventQueue(log).length, newIds.length);
});

test('target destruction is emitted once for the real transition', () => {
  const { game, player } = fresh();
  const target = game.targets[0];
  const log = createEventLog();
  startSession(log, 'targets');
  ingestSimulationTick(log, game, player);
  assert.equal(target.hp > 0, true);
  armTargetShot(game, player, target, 1);
  step(game, player, still());
  assert.equal(target.hp, 0);
  assert.ok(target.respawn > 0);
  assert.equal(game.hits, 1);
  ingestSimulationTick(log, game, player);
  const destroyed = () => eventQueue(log).filter((cue) => cue.type === 'target.destroyed');
  assert.equal(destroyed().length, 1);
  const firstId = destroyed()[0].id;
  assert.equal(destroyed()[0].payload.hits, 1);
  assert.equal(destroyed()[0].payload.life, 1);

  for (let i = 0; i < 400; i += 1) {
    step(game, player, still());
    const extra = ingestSimulationTick(log, game, player);
    assert.equal(extra.some((cue) => cue.type === 'target.destroyed'), false);
    assert.equal(game.hits, 1);
  }
  assert.equal(destroyed().length, 1);
  assert.equal(destroyed()[0].id, firstId);
  assert.equal(target.hp, target.maxHp);
  assert.equal(target.respawn, 0);

  armTargetShot(game, player, target, 1);
  step(game, player, still());
  ingestSimulationTick(log, game, player);
  const both = destroyed();
  assert.equal(game.hits, 2);
  assert.equal(both.length, 2);
  assert.notEqual(both[0].id, both[1].id);
  assert.equal(both[1].payload.life, 2);
  assert.equal(both.filter((cue) => cue.id === firstId).length, 1);
});

test('the event queue keeps only the newest events up to its bound', () => {
  const { game, player } = fresh();
  const log = createEventLog();
  startSession(log, 'bound');
  let firstId = null;
  let last = null;
  const ticks = Math.ceil((EVENT_ID_MEMORY + EVENT_QUEUE_BOUND) / 100) + 2;
  for (let i = 0; i < ticks; i += 1) {
    plantExpiredDiscs(game, 100);
    step(game, player, still());
    const accepted = ingestSimulationTick(log, game, player);
    assert.equal(accepted.length, 100);
    if (!firstId) firstId = accepted[0].id;
    last = accepted[accepted.length - 1];
    const during = eventLogSize(log);
    assert.ok(during.queue <= EVENT_QUEUE_BOUND);
    assert.ok(during.rememberedIds <= EVENT_ID_MEMORY);
  }
  const queue = eventQueue(log);
  const size = eventLogSize(log);
  assert.equal(queue.length, EVENT_QUEUE_BOUND);
  assert.equal(size.queue, EVENT_QUEUE_BOUND);
  assert.equal(size.rememberedIds, EVENT_ID_MEMORY);
  assert.equal(queue[queue.length - 1].id, last.id);
  assert.equal(queue[queue.length - 1].sequence, last.sequence);
  assert.equal(queue[0].sequence, last.sequence - EVENT_QUEUE_BOUND + 1);
  assert.equal(queue.some((cue) => cue.id === firstId), false);
  assert.ok(last.sequence > EVENT_ID_MEMORY);
  for (const [name, list] of Object.entries(size.channels)) {
    void name;
    assert.ok(list <= 8);
  }
});

test('queue overflow keeps the newest cue in each channel bound', () => {
  const log = createEventLog();
  startSession(log, 'overflow');
  ingestTick(log, { tick: 1, events: Array.from({ length: 10 }, () => ({ type: 'depart' })) });
  assert.deepEqual(
    eventChannels(log).objective.map((cue) => cue.id),
    ['overflow:1:6', 'overflow:1:7', 'overflow:1:8', 'overflow:1:9'],
  );
  ingestTick(log, {
    tick: 2,
    events: Array.from({ length: 5 }, (_, index) => ({
      type: 'damage_applied', kind: 'practice', hpDamage: 1, targetId: `t${index}`,
    })),
  });
  assert.deepEqual(
    eventChannels(log).localResult.map((cue) => cue.id),
    ['overflow:2:3', 'overflow:2:4'],
  );
  ingestTick(log, {
    tick: 3,
    events: Array.from({ length: 6 }, () => ({ type: 'shot_rejected', reason: 'ammo', itemId: 'disc' })),
  });
  assert.deepEqual(
    eventChannels(log).refusal.map((cue) => cue.id),
    ['overflow:3:2', 'overflow:3:3', 'overflow:3:4', 'overflow:3:5'],
  );
  assert.equal(eventQueue(log).length <= EVENT_QUEUE_BOUND, true);
});

test('a duplicate id produces one message and one objective cue', () => {
  const log = createEventLog();
  startSession(log, 'dup');
  beginFrame(log);
  const packet = { tick: 4, events: [{ type: 'pickup' }] };
  const first = ingestTick(log, packet);
  const second = ingestTick(log, packet);
  const frame = endFrame(log);
  assert.equal(first.length, 1);
  assert.equal(second.length, 0);
  assert.equal(frame.length, 1);
  assert.equal(visibleNotifications(log).objective.length, 1);
  assert.equal(visibleNotifications(log).objective[0].text, 'You have the enemy flag');
  const seen = new Set();
  const played = audibleObjectiveCues(frame, { seen });
  assert.equal(played.length, 1);
  assert.equal(played[0].id, 'flag-pickup');
  assert.equal(played[0].eventId, frame[0].id);
  assert.equal(audibleObjectiveCues(frame, { seen }).length, 0);
});

test('two distinct destructions both appear on the local-result channel', () => {
  const log = createEventLog();
  startSession(log, 'two');
  ingestTick(log, { tick: 1, targets: [{ id: 'a', hp: 10 }, { id: 'b', hp: 10 }] });
  ingestTick(log, { tick: 2, targets: [{ id: 'a', hp: 0 }, { id: 'b', hp: 10 }] });
  ingestTick(log, { tick: 3, targets: [{ id: 'a', hp: 0 }, { id: 'b', hp: 0 }] });
  const shown = visibleNotifications(log).localResult;
  assert.equal(shown.length, 2);
  assert.deepEqual(shown.map((item) => item.payload.targetId), ['a', 'b']);
  assert.deepEqual(shown.map((item) => item.text), ['Target destroyed', 'Target destroyed']);
  assert.equal(eventChannels(log).localResult.length, 2);
});

test('completion drops a same-frame pickup message and its cue', () => {
  const { game, player } = fresh();
  const log = createEventLog();
  startSession(log, 'burst');
  beginFrame(log);
  leavePad(player);
  step(game, player, still());
  ingestSimulationTick(log, game, player);
  placeOnFlag(player, ENEMY_FLAG);
  step(game, player, still());
  ingestSimulationTick(log, game, player);
  placeOnFlag(player, HOME_FLAG);
  step(game, player, still());
  ingestSimulationTick(log, game, player);
  const cues = endFrame(log);
  assert.equal(game.phase, 'complete');
  assert.equal(cues.some((cue) => cue.type === 'flag.local_pickup'), false);
  assert.equal(cues.filter((cue) => cue.type === 'exercise.complete').length, 1);
  assert.equal(visibleNotifications(log).objective.some((item) => item.type === 'flag.local_pickup'), false);
  const seen = new Set();
  const played = audibleObjectiveCues(cues, { seen });
  assert.equal(played.filter((cue) => cue.id === 'flag-pickup').length, 0);
  assert.equal(played.filter((cue) => cue.id === 'flag-capture').length, 1);
  assert.equal(audibleObjectiveCues(cues, { seen }).length, 0);
});

test('a pickup that already played is cleared by completion and is not played again', () => {
  const { game, player } = fresh();
  const log = createEventLog();
  startSession(log, 'later');
  beginFrame(log);
  leavePad(player);
  step(game, player, still());
  ingestSimulationTick(log, game, player);
  placeOnFlag(player, ENEMY_FLAG);
  step(game, player, still());
  ingestSimulationTick(log, game, player);
  const pickupFrame = endFrame(log);
  const seen = new Set();
  assert.equal(audibleObjectiveCues(pickupFrame, { seen }).filter((cue) => cue.id === 'flag-pickup').length, 1);
  assert.equal(visibleNotifications(log).objective.some((item) => item.type === 'flag.local_pickup'), true);
  beginFrame(log);
  placeOnFlag(player, HOME_FLAG);
  step(game, player, still());
  ingestSimulationTick(log, game, player);
  const done = endFrame(log);
  assert.equal(done.some((cue) => cue.type === 'flag.local_pickup'), false);
  assert.equal(visibleNotifications(log).objective.some((item) => item.type === 'flag.local_pickup'), false);
  const played = audibleObjectiveCues(done, { seen });
  assert.equal(played.filter((cue) => cue.id === 'flag-pickup').length, 0);
  assert.equal(played.filter((cue) => cue.id === 'flag-capture').length, 1);
});

test('pause freezes lifetimes and resume expires on the remaining time', () => {
  const log = createEventLog();
  startSession(log, 'pause');
  beginFrame(log);
  const accepted = ingestTick(log, { tick: 1, events: [{ type: 'depart' }] });
  const frame = endFrame(log);
  assert.equal(frame.length, 1);
  const seen = new Set();
  assert.equal(audibleObjectiveCues(frame, { seen }).length, 0);
  let shown = advancePresentation(log, 0.5);
  assert.equal(shown.objective.length, 1);
  assert.equal(shown.objective[0].text, 'Run started');
  assert.equal(shown.clock, 0.5);
  shown = advancePresentation(log, 10, { paused: true });
  assert.equal(shown.objective.length, 1);
  assert.equal(shown.objective[0].id, accepted[0].id);
  assert.equal(shown.clock, 0.5);
  shown = advancePresentation(log, 1.5);
  assert.equal(shown.objective.length, 0);
  assert.equal(shown.clock, 2);
  assert.equal(eventQueue(log).length, 1);
});

test('oscillating around a threshold emits one HP and one energy transition', () => {
  const log = createEventLog();
  startSession(log, 'hyst');
  const hpSteps = [100, 26, 25, 26, 24, 26, 25];
  let hpCues = 0;
  hpSteps.forEach((hp, index) => {
    hpCues += ingestTick(log, { tick: index + 1, hp, maxHp: 100, energy: 1 })
      .filter((cue) => cue.type === 'hp.critical.enter').length;
  });
  assert.equal(hpCues, 1);
  assert.equal(visibleNotifications(log).objective.filter((item) => item.text === 'Critical health').length, 1);
  ingestTick(log, { tick: 8, hp: 31, maxHp: 100, energy: 1 });
  assert.equal(ingestTick(log, { tick: 9, hp: 25, maxHp: 100, energy: 1 })
    .filter((cue) => cue.type === 'hp.critical.enter').length, 1);

  const energy = createEventLog();
  startSession(energy, 'energy');
  const energySteps = [0.16, 0.15, 0.16, 0.14, 0.16, 0.15];
  let energyCues = 0;
  energySteps.forEach((value, index) => {
    energyCues += ingestTick(energy, { tick: index + 1, hp: 100, maxHp: 100, energy: value })
      .filter((cue) => cue.type === 'energy.low.enter').length;
  });
  assert.equal(energyCues, 1);
  assert.equal(visibleNotifications(energy).objective.filter((item) => item.text === 'Low energy').length, 1);
  ingestTick(energy, { tick: 8, hp: 100, maxHp: 100, energy: 0.21 });
  assert.equal(ingestTick(energy, { tick: 9, hp: 100, maxHp: 100, energy: 0.15 })
    .filter((cue) => cue.type === 'energy.low.enter').length, 1);
});

test('held empty fire refuses once on the edge and then only at the rate limit', () => {
  const { game, player } = fresh();
  player.ammo.disc = 0;
  player.position.y += 300;
  const log = createEventLog();
  startSession(log, 'dry');
  const firing = { ...still(), fire: true, pitch: 1.1, ski: true };
  const ticks = [];
  for (let i = 0; i < 240; i += 1) {
    step(game, player, firing);
    const accepted = ingestSimulationTick(log, game, player);
    if (accepted.some((cue) => cue.type === 'ammo.empty')) ticks.push(game.tick);
  }
  assert.equal(player.ammo.disc, 0);
  assert.equal(ticks.length >= 1, true);
  assert.equal(ticks.length <= 5, true);
  for (let index = 1; index < ticks.length; index += 1) {
    assert.equal(ticks[index] - ticks[index - 1] >= 59, true);
  }
  const shown = visibleNotifications(log);
  assert.equal(shown.refusal.length, 1);
  assert.match(shown.refusal[0].text, /out of ammunition/);
  assert.equal(eventChannels(log).refusal.filter((cue) => cue.type === 'ammo.empty').length, ticks.length);
  assert.equal(shown.refusal.filter((item) => item.type === 'weapon.cooldown').length, 0);
});

test('self damage and practice destruction use different channels', () => {
  const practice = fresh();
  const target = practice.game.targets[0];
  const log = createEventLog();
  startSession(log, 'practice');
  ingestSimulationTick(log, practice.game, practice.player);
  armTargetShot(practice.game, practice.player, target, 1);
  step(practice.game, practice.player, still());
  ingestSimulationTick(log, practice.game, practice.player);
  const local = visibleNotifications(log).localResult;
  assert.equal(local.some((item) => item.type === 'target.destroyed'), true);
  assert.equal(local.some((item) => item.type === 'damage.self'), false);
  assert.equal(eventChannels(log).localResult.some((cue) => cue.type === 'damage.self'), false);

  const blast = fresh();
  blast.player.hp = 80;
  blast.game.projectiles.push({
    id: 9,
    age: 1,
    weaponId: 'disc',
    position: {
      x: blast.player.position.x + 0.2,
      y: blast.player.position.y + 0.9,
      z: blast.player.position.z,
    },
    aim: { x: -1, y: 0, z: 0 },
    shooterVelocity: { x: 0, y: 0, z: 0 },
  });
  const selfLog = createEventLog();
  startSession(selfLog, 'self');
  step(blast.game, blast.player, still());
  ingestSimulationTick(selfLog, blast.game, blast.player);
  const self = eventQueue(selfLog).filter((cue) => cue.type === 'damage.self');
  assert.equal(self.length >= 1, true);
  assert.equal(self[0].channel, 'other');
  const selfShown = visibleNotifications(selfLog);
  assert.equal(selfShown.localResult.some((item) => item.type === 'damage.self'), false);
  assert.equal(selfShown.objective.some((item) => /left|right|behind/i.test(item.text)), false);
  assert.equal(selfShown.localResult.some((item) => /left|right|behind/i.test(item.text)), false);
});

function progressText(game, player) {
  return projectHud(adaptState(game, player, still())).medkitText;
}

function runMedkit(setup) {
  const { game, player } = fresh();
  setup(game, player);
  const log = createEventLog();
  startSession(log, 'medkit');
  return { game, player, log };
}

test('firing, damage and death end medkit progress without refunding or claiming 35 HP', () => {
  const fired = runMedkit((game, player) => {
    player.hp = 50;
  });
  step(fired.game, fired.player, { ...still(), medkitPressed: true, ski: true });
  ingestSimulationTick(fired.log, fired.game, fired.player);
  assert.equal(fired.player.medkits, 0);
  assert.match(progressText(fired.game, fired.player), /MEDKIT HEALING/);
  fired.game.cooldown = 2;
  step(fired.game, fired.player, { ...still(), fire: true, ski: true });
  ingestSimulationTick(fired.log, fired.game, fired.player);
  assert.equal(fired.player.medkit, null);
  assert.equal(fired.player.medkits, 0);
  assert.equal(/MEDKIT HEALING/.test(progressText(fired.game, fired.player)), false);
  assert.equal(eventQueue(fired.log).some((cue) => cue.type === 'medkit.complete'), false);
  const firedNote = visibleNotifications(fired.log).recovery.find((item) => item.type === 'medkit.interrupted');
  assert.ok(firedNote);
  assert.match(firedNote.text, /Healing interrupted/);
  assert.equal(/35/.test(firedNote.text), false);

  const damaged = runMedkit((game, player) => {
    player.hp = 40;
  });
  step(damaged.game, damaged.player, { ...still(), medkitPressed: true, ski: true });
  ingestSimulationTick(damaged.log, damaged.game, damaged.player);
  for (let i = 0; i < 20; i += 1) {
    step(damaged.game, damaged.player, { ...still(), ski: true });
    ingestSimulationTick(damaged.log, damaged.game, damaged.player);
  }
  const before = damaged.player.hp;
  damaged.game.projectiles.push({
    id: 11,
    age: 1,
    weaponId: 'disc',
    position: {
      x: damaged.player.position.x + 0.2,
      y: damaged.player.position.y + 0.9,
      z: damaged.player.position.z,
    },
    aim: { x: -1, y: 0, z: 0 },
    shooterVelocity: { x: 0, y: 0, z: 0 },
  });
  step(damaged.game, damaged.player, { ...still(), ski: true });
  ingestSimulationTick(damaged.log, damaged.game, damaged.player);
  assert.equal(damaged.player.medkit, null);
  assert.equal(damaged.player.medkits, 0);
  assert.ok(damaged.player.hp < before);
  assert.equal(/MEDKIT HEALING/.test(progressText(damaged.game, damaged.player)), false);
  assert.equal(eventQueue(damaged.log).some((cue) => cue.type === 'medkit.complete'), false);
  assert.equal(visibleNotifications(damaged.log).recovery.some((item) => item.type === 'medkit.interrupted'), true);

  const killed = runMedkit((game, player) => {
    player.hp = 40;
  });
  step(killed.game, killed.player, { ...still(), medkitPressed: true, ski: true });
  ingestSimulationTick(killed.log, killed.game, killed.player);
  killed.player.hp = 15;
  killed.game.projectiles.push({
    id: 12,
    age: 1,
    weaponId: 'disc',
    position: {
      x: killed.player.position.x + 0.15,
      y: killed.player.position.y + 0.9,
      z: killed.player.position.z,
    },
    aim: { x: -1, y: 0, z: 0 },
    shooterVelocity: { x: 0, y: 0, z: 0 },
  });
  step(killed.game, killed.player, still());
  ingestSimulationTick(killed.log, killed.game, killed.player);
  assert.equal(killed.player.alive, false);
  assert.equal(killed.player.medkit, null);
  assert.equal(killed.player.medkits, 0);
  assert.equal(/MEDKIT HEALING/.test(progressText(killed.game, killed.player)), false);
  assert.equal(eventQueue(killed.log).some((cue) => cue.type === 'medkit.complete'), false);
  const deathNote = eventQueue(killed.log).find((cue) => cue.type === 'medkit.interrupted');
  assert.ok(deathNote);
  assert.equal(/35/.test(deathNote.text), false);

  const early = runMedkit((game, player) => {
    player.hp = 90;
  });
  step(early.game, early.player, { ...still(), medkitPressed: true, ski: true });
  ingestSimulationTick(early.log, early.game, early.player);
  for (let i = 0; i < 239 && early.player.medkit; i += 1) {
    step(early.game, early.player, { ...still(), ski: true });
    ingestSimulationTick(early.log, early.game, early.player);
  }
  assert.equal(early.player.hp, 100);
  assert.equal(early.player.medkits, 0);
  assert.equal(early.player.medkit, null);
  const done = eventQueue(early.log).filter((cue) => cue.type === 'medkit.complete');
  assert.equal(done.length, 1);
  assert.equal(done[0].payload.delivered < 35, true);
  assert.equal(/35/.test(done[0].text), false);
  assert.match(done[0].text, /Healing complete/);
  assert.equal(/MEDKIT HEALING/.test(progressText(early.game, early.player)), false);
});

test('restart clears every queue and no old message reappears', () => {
  const log = createEventLog();
  startSession(log, 'old');
  ingestTick(log, { tick: 1, events: [{ type: 'depart' }, { type: 'pickup' }] });
  advancePresentation(log, 0.2);
  assert.equal(visibleNotifications(log).objective.length, 1);
  const stale = visibleNotifications(log).objective[0].text;
  startSession(log, 'new');
  beginFrame(log);
  assert.deepEqual(endFrame(log), []);
  assert.equal(eventQueue(log).length, 0);
  const cleared = visibleNotifications(log);
  assert.deepEqual(cleared.objective, []);
  assert.deepEqual(cleared.localResult, []);
  assert.deepEqual(cleared.refusal, []);
  assert.deepEqual(cleared.recovery, []);
  ingestTick(log, { tick: 1, events: [] });
  assert.equal(visibleNotifications(log).objective.some((item) => item.text === stale), false);
  assert.equal(eventQueue(log).some((cue) => cue.text === stale), false);
});

test('muted audio still shows every visible message', () => {
  const log = createEventLog();
  startSession(log, 'mute');
  beginFrame(log);
  ingestTick(log, {
    tick: 1,
    events: [
      { type: 'depart' },
      { type: 'pickup' },
      { type: 'shot_rejected', reason: 'ammo', itemId: 'disc' },
    ],
  });
  const cues = endFrame(log);
  const shown = visibleNotifications(log);
  assert.equal(shown.objective.length, 1);
  assert.equal(shown.objective[0].text, 'You have the enemy flag');
  assert.equal(shown.refusal.length, 1);
  assert.equal(shown.refusal[0].text, 'Disc launcher: out of ammunition');
  assert.equal(eventQueue(log).some((cue) => cue.text === 'Run started'), true);
  assert.equal(audibleObjectiveCues(cues, { enabled: false }).length, 0);
  const heard = audibleObjectiveCues(cues, { enabled: true });
  assert.equal(heard.length, 1);
  assert.equal(heard[0].id, 'flag-pickup');
});

test('station events and weapon cooldown stay unpresented', () => {
  const log = createEventLog();
  startSession(log, 'station');
  ingestTick(log, {
    tick: 1,
    events: [
      { type: 'station_denied', reason: 'closed' },
      { type: 'repair_drill_started' },
      { type: 'station_destroyed' },
      { type: 'shot_rejected', reason: 'cooldown', itemId: 'disc' },
      { type: 'shot_rejected', reason: 'passive_pack', itemId: 'shield' },
      { type: 'shot_rejected', reason: 'not_implemented', itemId: 'repair' },
    ],
  });
  const shown = visibleNotifications(log);
  assert.equal(shown.objective.length, 0);
  assert.equal(shown.localResult.length, 0);
  assert.equal(shown.refusal.length, 1);
  assert.equal(shown.refusal[0].text, 'That tool is not available yet.');
  assert.equal(shown.refusal.some((item) => item.type === 'weapon.cooldown'), false);
  assert.equal(eventChannels(log).other.length, 3);
  const passive = eventChannels(log).refusal.find((cue) => cue.payload.reason === 'passive_pack');
  assert.equal(passive.text, 'That pack is passive.');
});

test('a non-simulation notice is cleared with the session', () => {
  const log = createEventLog();
  startSession(log, 'note');
  const accepted = presentNotice(log, {
    channel: 'refusal',
    type: 'input.notice',
    text: 'Mouse capture unavailable. Drag the scene to look; use E for jets.',
    life: 2.5,
  });
  assert.equal(accepted.length, 1);
  assert.equal(visibleNotifications(log).refusal[0].text.includes('Mouse capture unavailable'), true);
  presentNotice(log, {
    channel: 'objective',
    type: 'position.recovered',
    text: 'Position recovered. A fresh exercise is ready.',
    life: 2.5,
  });
  assert.equal(visibleNotifications(log).objective[0].text, 'Position recovered. A fresh exercise is ready.');
  startSession(log, 'note-2');
  assert.equal(visibleNotifications(log).refusal.length, 0);
  assert.equal(visibleNotifications(log).objective.length, 0);
});
