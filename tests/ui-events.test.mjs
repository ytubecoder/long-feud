import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EVENT_ID_MEMORY,
  EVENT_QUEUE_BOUND,
  beginFrame,
  createEventLog,
  currentSession,
  endFrame,
  eventLogSize,
  eventQueue,
  ingestSimulationTick,
  startSession,
} from '../public/ui/events.js';
import {
  armTargetShot, fresh, plantExpiredDiscs, step, still,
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
