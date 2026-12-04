import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createPlayer, FIXED_DT } from '../public/physics.js';
import { createGame, queueDamage, stepSimulation } from '../public/game.js';
import { defaultPresetRecord, handCapacity } from '../public/loadouts.js';
import { createPresetBook } from '../public/presets.js';
import {
  inSpawnPreparation, inStagingUnion, pauseStations, prepareSpawn, queuePreset, restartExercise, startRepairDrill,
} from '../public/stations.js';
import { layoutById, servicePositions } from '../public/world-layout.js';
import { HOME, heightAt } from '../public/terrain.js';
import { adaptState } from '../public/ui/state.js';
import { createInput } from '../public/input.js';
import {
  advancePresentation, createEventLog, ingestTick, startSession,
} from '../public/ui/events.js';
import {
  REFUSAL_SENTENCES, editorView, queueMenuSuit, stationPrompt,
} from '../public/ui/loadouts.js';

const DT = FIXED_DT;
const TINY = 1e-18;
const still = {
  fire: false, ski: false, jet: false, jumpPressed: false, forward: 0, right: 0,
  yaw: 0, pitch: 0, shieldPressed: false, medkitPressed: false, refitPressed: false,
  autoRefit: false, presetId: null, pendingPreset: null,
};

function feetY(x, z) {
  return heightAt(x, z) + 0.035;
}

function stand(player, base = 'home') {
  const spot = servicePositions(base)[4];
  player.position = { x: spot.x, y: feetY(spot.x, spot.z), z: spot.z };
  player.velocity = { x: 0, y: 0, z: 0 };
  player.grounded = true;
  return spot;
}

function step(game, player, input = {}, times = 1, dt = DT) {
  for (let i = 0; i < times; i += 1) stepSimulation(game, player, { ...still, ...input }, dt);
}

function memory() {
  const map = new Map();
  return {
    getItem(key) { return map.has(key) ? map.get(key) : null; },
    setItem(key, value) { map.set(key, value); },
  };
}

function live(player, game) {
  return {
    armourId: player.armourId,
    slots: [...(player.slots || [])],
    pack: player.pack,
    hp: player.hp,
    maxHp: player.maxHp,
    energy: player.energy,
    ammo: { ...(player.ammo || {}) },
    medkits: player.medkits,
    position: { ...player.position },
    elapsed: game.elapsed,
    phase: game.phase,
    tick: game.tick,
  };
}

function prompt(game, player, input = still, book = null) {
  return stationPrompt(game, player, input, {
    next: book ? book.selected() : player.pendingPreset,
    bindingLabel: 'F',
  });
}

function gear(player) {
  return {
    armourId: player.armourId,
    slots: [...player.slots],
    pack: player.pack,
    ammo: { ...player.ammo },
  };
}

test('selecting or editing NEXT leaves the live kit, resources, position, clock and phase', () => {
  const game = createGame();
  const player = createPlayer('light');
  stand(player);
  player.hp = 40;
  player.energy = 0.35;
  player.ammo = { ...player.ammo, disc: 3 };
  game.phase = 'carrying';
  game.elapsed = 12.5;
  game.tick = 40;
  const book = createPresetBook(memory());
  const before = live(player, game);
  queueMenuSuit(player, book, 'medium');
  book.edit(book.selectedId(), { items: ['disc', 'grenade', 'repair'], name: 'Raid' });
  queuePreset(player, book.selected());
  assert.deepEqual(live(player, game), before);
  assert.equal(book.selected().name, 'Raid');
  assert.equal(player.pendingPreset.name, 'Raid');
  assert.notEqual(player.pendingPreset.items.join(','), before.slots.filter(Boolean).join(','));
});

test('editing the currently equipped preset does not change the live kit', () => {
  const game = createGame();
  const player = createPlayer('light');
  const book = createPresetBook(memory());
  const before = gear(player);
  const edited = book.edit('light', { items: ['disc', 'grenade'] });
  assert.equal(edited.saved, true);
  queuePreset(player, book.selected());
  assert.deepEqual(gear(player), before);
  assert.deepEqual(player.slots.filter(Boolean), ['disc', 'chaingun', 'grenade']);
});

test('F at an eligible station commits on tick 42 and the view shows refit progress then the kit', () => {
  const game = createGame();
  const player = createPlayer('light');
  stand(player);
  player.hp = 50;
  queuePreset(player, defaultPresetRecord('heavy'));
  const ticks = [];
  step(game, player, { refitPressed: true });
  ticks.push(prompt(game, player).refit.ticks);
  for (let i = 0; i < 40; i += 1) {
    step(game, player);
    ticks.push(prompt(game, player).refit.ticks);
    assert.equal(player.armourId, 'light');
  }
  step(game, player);
  const view = prompt(game, player);
  ticks.push(view.refit.ticks);
  assert.deepEqual(ticks, Array.from({ length: 42 }, (_, index) => index + 1));
  assert.equal(view.reason, 'refit_committed');
  assert.match(view.line, /^Committed: Heavy · /);
  assert.match(view.line, /Mortar/);
  assert.equal(view.opensEditor, false);
  assert.equal(player.armourId, 'heavy');
  assert.equal(player.hp, 50);
  assert.equal(player.maxHp, 200);
  const hud = adaptState(game, player, still);
  assert.equal(hud.health.label, '50 / 200');
  const mortar = hud.equipment.slots.find((slot) => slot.id === 'mortar');
  assert.equal(mortar.resource.count, 0);
  assert.equal(player.ammo.mortar, 0);
  assert.equal(/power|generator|currency/i.test(view.line), false);
});

test('F pressed twice yields one transaction and one result line', () => {
  const game = createGame();
  const player = createPlayer('light');
  stand(player);
  queuePreset(player, defaultPresetRecord('heavy'));
  step(game, player, { refitPressed: true });
  const seq = game.refitSeq;
  step(game, player, { refitPressed: true });
  assert.equal(game.refitSeq, seq);
  assert.equal(player.refit.ticks, 2);
  step(game, player, {}, 40);
  const commits = game.events.filter((event) => event.type === 'refit_committed');
  assert.equal(commits.length, 1);
  const view = prompt(game, player);
  assert.equal(view.resultCount, 1);
  assert.equal(view.reason, 'refit_committed');
});

test('the refit offer names the suit once when the preset uses that name', () => {
  const game = createGame();
  const player = createPlayer('light');
  stand(player);
  queuePreset(player, defaultPresetRecord('heavy'));
  assert.equal(prompt(game, player).line, 'F — Refit: Heavy');
  const book = createPresetBook(memory());
  book.select('heavy');
  const renamed = book.edit('heavy', { name: 'Raid' });
  assert.equal(renamed.saved, true);
  assert.equal(prompt(game, player, still, book).line, 'F — Refit: Raid (Heavy)');
});

test('refit complete and refit cancelled each stay on the local-result line for two seconds', () => {
  const committed = createGame();
  const winner = createPlayer('light');
  stand(winner);
  queuePreset(winner, defaultPresetRecord('heavy'));
  step(committed, winner, { refitPressed: true });
  step(committed, winner, {}, 41);
  assert.equal(committed.events.filter((event) => event.type === 'refit_committed').length, 1);
  const done = createEventLog();
  startSession(done, 'refit-done');
  ingestTick(done, { tick: committed.tick, events: committed.events });
  let shown = advancePresentation(done, 1.5);
  assert.equal(shown.localResult.length, 1);
  assert.equal(shown.localResult[0].text, 'Refit complete');
  shown = advancePresentation(done, 0.5);
  assert.equal(shown.localResult.length, 1);
  assert.equal(shown.localResult[0].text, 'Refit complete');
  shown = advancePresentation(done, 0.5);
  assert.equal(shown.localResult.length, 0);

  const cancelled = createGame();
  const walker = createPlayer('medium');
  stand(walker);
  queuePreset(walker, defaultPresetRecord('heavy'));
  step(cancelled, walker, { refitPressed: true });
  step(cancelled, walker, {}, 40);
  walker.position = { x: HOME.x, y: feetY(HOME.x, HOME.z), z: HOME.z };
  walker.velocity = { x: 0, y: 0, z: 0 };
  step(cancelled, walker);
  const reasons = cancelled.events.filter((event) => event.type === 'refit_cancelled');
  assert.equal(reasons.length, 1);
  assert.equal(reasons[0].reason, 'outside');
  const stopped = createEventLog();
  startSession(stopped, 'refit-stop');
  ingestTick(stopped, {
    tick: cancelled.tick,
    events: cancelled.events.concat([{ type: 'station_denied', reason: 'outside' }]),
  });
  shown = advancePresentation(stopped, 1.5);
  assert.equal(shown.localResult.length, 1);
  assert.equal(shown.localResult[0].text, 'Refit cancelled: Move into service bay');
  shown = advancePresentation(stopped, 0.5);
  assert.equal(shown.localResult.length, 1);
  assert.equal(shown.localResult[0].text, 'Refit cancelled: Move into service bay');
});

test('an already equipped preset shows the supply line and still receives supply', () => {
  const game = createGame();
  const player = createPlayer('medium');
  stand(player);
  player.hp = 100;
  queuePreset(player, defaultPresetRecord('medium'));
  const idle = prompt(game, player);
  assert.equal(idle.line, 'Already equipped — Supplying');
  assert.equal(idle.opensEditor, false);
  step(game, player, {}, 50);
  assert.equal(player.armourId, 'medium');
  assert.ok(player.hp > 100, `hp ${player.hp}`);
  assert.equal(player.refit, null);
  const fed = prompt(game, player);
  assert.equal(fed.reason, 'already_equipped');
  assert.equal(fed.supply.state, 'Supplying');
});

test('pause, departure, damage and death on the commit tick cancel once and keep the kit', () => {
  function arm() {
    const game = createGame();
    const player = createPlayer('medium');
    stand(player);
    player.hp = 90;
    player.energy = 0.4;
    queuePreset(player, defaultPresetRecord('heavy'));
    step(game, player, { refitPressed: true });
    step(game, player, {}, 40);
    assert.equal(player.refit.ticks, 41);
    return { game, player, kit: gear(player) };
  }

  const paused = arm();
  pauseStations(paused.game, [paused.player]);
  const pausedView = prompt(paused.game, paused.player);
  assert.equal(pausedView.line, 'Exercise paused');
  assert.equal(paused.game.events.filter((event) => event.type === 'refit_cancelled').length, 1);
  assert.deepEqual(gear(paused.player), paused.kit);
  assert.equal(paused.player.refit, null);

  const left = arm();
  left.player.position = { x: HOME.x, y: feetY(HOME.x, HOME.z), z: HOME.z };
  left.player.velocity = { x: 0, y: 0, z: 0 };
  step(left.game, left.player);
  const leftView = prompt(left.game, left.player);
  assert.equal(leftView.line, 'Move into service bay');
  assert.equal(left.game.events.filter((event) => event.type === 'refit_cancelled' && event.reason === 'outside').length, 1);
  assert.deepEqual(gear(left.player), left.kit);

  const hurt = arm();
  queueDamage(hurt.game, { target: 'player', raw: 12 });
  step(hurt.game, hurt.player);
  const hurtView = prompt(hurt.game, hurt.player);
  assert.equal(hurtView.line, 'Recovering from damage');
  assert.equal(hurt.game.events.filter((event) => event.type === 'refit_cancelled').length, 1);
  assert.deepEqual(gear(hurt.player), hurt.kit);
  assert.equal(hurt.player.hp, 78);

  const dead = arm();
  queueDamage(dead.game, { target: 'player', raw: 500 });
  step(dead.game, dead.player);
  const deadView = prompt(dead.game, dead.player);
  assert.equal(deadView.line, 'Suit lost');
  assert.equal(dead.game.events.filter((event) => event.type === 'refit_cancelled' && event.reason === 'dead').length, 1);
  assert.deepEqual(gear(dead.player), dead.kit);
  assert.equal(dead.player.alive, false);
});

test('Light at 50 HP refits to Heavy at 50 / 200 and Heavy at 120 refits to Light at 100 / 100', () => {
  const up = createGame();
  const light = createPlayer('light');
  stand(light);
  light.hp = 50;
  queuePreset(light, defaultPresetRecord('heavy'));
  step(up, light, { refitPressed: true });
  step(up, light, {}, 41);
  assert.equal(adaptState(up, light, still).health.label, '50 / 200');

  const down = createGame();
  const heavy = createPlayer('heavy');
  stand(heavy);
  heavy.hp = 120;
  queuePreset(heavy, defaultPresetRecord('light'));
  step(down, heavy, { refitPressed: true });
  step(down, heavy, {}, 41);
  assert.equal(adaptState(down, heavy, still).health.label, '100 / 100');
});

test('energy 0.35 stays 0.35 on the commit tick', () => {
  const game = createGame();
  const player = createPlayer('light');
  stand(player);
  queuePreset(player, defaultPresetRecord('heavy'));
  step(game, player, { refitPressed: true });
  step(game, player, {}, 40);
  assert.equal(player.refit.ticks, 41);
  player.energy = 0.35;
  step(game, player, {}, 1, TINY);
  assert.equal(player.armourId, 'heavy');
  assert.equal(player.energy, 0.35);
});

test('a newly acquired mortar pool shows its real empty count', () => {
  const game = createGame();
  const player = createPlayer('light');
  stand(player);
  queuePreset(player, defaultPresetRecord('heavy'));
  step(game, player, { refitPressed: true });
  step(game, player, {}, 41);
  const hud = adaptState(game, player, still);
  const mortar = hud.equipment.slots.find((slot) => slot.id === 'mortar');
  assert.equal(mortar.resource.count, 0);
  assert.equal(mortar.resource.empty, true);
  assert.equal(player.ammo.mortar, 0);
  assert.ok(player.ammo.disc > 0);
});

test('each real refusal is one sentence and the higher-precedence reason wins', () => {
  function visit(base = 'home') {
    const game = createGame();
    const player = createPlayer('medium');
    stand(player, base);
    game.player = player;
    return { game, player };
  }
  const lines = new Map();
  function see(reason, game, player, input = still) {
    const view = prompt(game, player, input);
    assert.equal(view.reason, reason, view.line);
    assert.equal(view.line, REFUSAL_SENTENCES[reason], view.line);
    assert.equal(view.opensEditor, false);
    assert.equal(/power|generator|currency/i.test(view.line), false);
    lines.set(reason, view.line);
    return view;
  }

  const destroyed = visit();
  queueDamage(destroyed.game, { target: 'station', stationId: 'home', raw: 600 });
  step(destroyed.game, destroyed.player);
  see('destroyed', destroyed.game, destroyed.player);
  assert.match(prompt(destroyed.game, destroyed.player).repair.text, /150/);

  const enemy = visit('enemy');
  step(enemy.game, enemy.player);
  see('enemy_station', enemy.game, enemy.player);

  const wreck = visit('enemy');
  queueDamage(wreck.game, { target: 'station', stationId: 'enemy', raw: 600 });
  step(wreck.game, wreck.player);
  see('destroyed', wreck.game, wreck.player);

  const spot = servicePositions('home')[4];
  const busy = visit();
  busy.game.actors = [{
    id: 'ally', teamId: 'home', armourId: 'medium', alive: true, hp: 50, maxHp: 150,
    position: { x: spot.x, y: feetY(spot.x, spot.z), z: spot.z },
    velocity: { x: 0, y: 0, z: 0 }, pack: 'energy', medkit: null, slots: [], ammo: {},
    autoRefit: false, autoArmed: false, refit: null,
  }];
  step(busy.game, busy.player);
  see('busy', busy.game, busy.player);

  const contested = visit();
  contested.game.actors = [{
    id: 'raider', teamId: 'enemy', armourId: 'light', alive: true, hp: 100, maxHp: 100,
    position: { ...contested.player.position }, velocity: { x: 0, y: 0, z: 0 },
    pack: 'energy', medkit: null, autoRefit: false, refit: null,
  }];
  contested.player.position.y = heightAt(contested.player.position.x, contested.player.position.z) + 0.2;
  contested.player.velocity = { x: 3, y: 0, z: 0 };
  step(contested.game, contested.player);
  see('contested', contested.game, contested.player);

  const fast = visit();
  fast.player.position.y = heightAt(fast.player.position.x, fast.player.position.z) + 0.2;
  fast.player.velocity = { x: 3, y: 0, z: 0 };
  fast.player.lastDamageAt = 0;
  step(fast.game, fast.player);
  see('speed', fast.game, fast.player);

  const flight = visit();
  flight.player.position.y = heightAt(flight.player.position.x, flight.player.position.z) + 1;
  flight.player.velocity = { x: 3, y: 0, z: 0 };
  step(flight.game, flight.player);
  see('overflight', flight.game, flight.player);

  const hurt = visit();
  hurt.player.lastDamageAt = 0;
  step(hurt.game, hurt.player);
  see('damage_recovery', hurt.game, hurt.player);

  const outside = visit();
  outside.player.position.x = spot.x + 2.5;
  outside.player.position.y = feetY(outside.player.position.x, spot.z);
  outside.player.position.z = spot.z;
  step(outside.game, outside.player);
  see('outside', outside.game, outside.player);

  const blocked = visit();
  // Relay Valley moved the bays: place the screen between the spot and the terminal face.
  const face = layoutById('home').terminalFace;
  const midZ = (spot.z + face.z) / 2;
  blocked.game.solids.push({
    id: 'los-screen',
    min: { x: spot.x - 1, y: heightAt(spot.x, spot.z), z: midZ - 0.2 },
    max: { x: spot.x + 1, y: heightAt(spot.x, spot.z) + 4, z: midZ + 0.2 },
  });
  step(blocked.game, blocked.player);
  see('los', blocked.game, blocked.player);

  const active = visit();
  step(active.game, active.player, { ski: true });
  see('activity', active.game, active.player, { ...still, ski: true });

  const sentences = [...lines.values()];
  assert.equal(new Set(sentences).size, sentences.length);
});

test('automatic refit is off by default and one visit starts one transaction', () => {
  const book = createPresetBook(memory());
  assert.equal(book.autoRefit(), false);
  const quiet = createPlayer('light');
  assert.equal(quiet.autoRefit, false);
  const game = createGame();
  const player = createPlayer('light');
  stand(player);
  player.autoRefit = true;
  player.autoArmed = true;
  queuePreset(player, defaultPresetRecord('heavy'));
  const sample = { ...still, autoRefit: true, pendingPreset: defaultPresetRecord('heavy') };
  let commits = 0;
  let sawTick = false;
  for (let i = 0; i < 50 && player.armourId === 'light'; i += 1) {
    step(game, player, sample);
    if (player.refit) {
      sawTick = true;
      assert.ok(player.refit.ticks >= 1);
    }
    commits += game.events.filter((event) => event.type === 'refit_committed').length;
  }
  assert.equal(sawTick, true);
  assert.equal(commits, 1);
  assert.equal(player.armourId, 'heavy');
  assert.equal(player.autoArmed, false);
  step(game, player, sample, 20);
  assert.equal(player.armourId, 'heavy');
  assert.equal(player.refit, null);
});

test('a menu suit choice does not reset the run and Restart applies it as spawn grants', () => {
  const game = createGame();
  const player = createPlayer('light');
  stand(player);
  player.hp = 40;
  player.energy = 0.35;
  game.phase = 'carrying';
  game.elapsed = 9;
  const book = createPresetBook(memory());
  const before = live(player, game);
  queueMenuSuit(player, book, 'heavy');
  assert.deepEqual(live(player, game), before);
  assert.equal(book.selected().armourId, 'heavy');
  player.autoRefit = book.autoRefit();
  restartExercise(player, game, book.selected());
  assert.equal(player.armourId, 'heavy');
  assert.equal(player.hp, 200);
  assert.equal(player.maxHp, 200);
  assert.equal(player.energy, 1);
  assert.equal(game.elapsed, 0);
  assert.equal(game.phase, 'ready');
  assert.equal(player.ammo.mortar, 8);
  assert.equal(player.ammo.disc, 15);
  const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.match(html, /id="suit-note">Choosing a suit sets the next preset\. It does not start a fresh exercise\. A fresh start or Restart applies that preset\. Before you leave the home pad, it is equipped at once\./);
  assert.match(html, /Choosing a suit in this menu sets the next preset and does not start a fresh exercise\. A fresh start or Restart applies that preset\./);
  assert.equal(html.includes('starts a fresh exercise on that suit'), false);
  assert.match(html, /id="open-loadout"/);
  assert.match(html, /id="touch-refit"[^>]*hidden/);
  assert.match(html, /<kbd>T<\/kbd> Refit/);
  assert.match(html, /<kbd>F<\/kbd> Mine/);
  assert.match(html, /<kbd>G<\/kbd> Grenade/);
  assert.match(html, /<kbd>I<\/kbd> Loadout/);
});

test('changing the preset during a refit cancels with preset changed and keeps the kit', () => {
  const game = createGame();
  const player = createPlayer('light');
  stand(player);
  player.hp = 70;
  const book = createPresetBook(memory());
  queuePreset(player, book.selected());
  const kit = gear(player);
  const heavy = defaultPresetRecord('heavy');
  queuePreset(player, heavy);
  step(game, player, { refitPressed: true, pendingPreset: heavy });
  assert.equal(player.refit.ticks, 1);
  const changed = { ...heavy, items: ['disc', 'grenade', 'repair'], revision: heavy.revision };
  const queued = queuePreset(player, changed);
  assert.equal(queued.cancelled, 'preset_changed');
  assert.equal(player.refit, null);
  assert.deepEqual(gear(player), kit);
  assert.equal(prompt(game, player).line, 'Preset changed');
  step(game, player, { pendingPreset: player.pendingPreset });
  assert.deepEqual(gear(player), kit);
  assert.equal(player.hp, 70);
});

test('an illegal editor edit is not saved and names the validator reason', () => {
  const player = createPlayer('light');
  const book = createPresetBook(memory());
  const before = book.selected().items.slice();
  const draft = { id: 'light', armourId: 'light', items: ['disc', 'mortar'], packId: 'energy', name: 'Light' };
  const saved = book.edit('light', draft);
  assert.equal(saved.saved, false);
  assert.equal(saved.reason, 'mortar_requires_heavy');
  assert.deepEqual(book.selected().items, before);
  const view = editorView(player, book, draft);
  assert.equal(view.issue.reason, 'mortar_requires_heavy');
  assert.match(view.issue.message, /Mortar requires Heavy/);
  assert.deepEqual(player.slots.filter(Boolean), before);
});

function makeNode(id) {
  const listeners = [];
  const node = {
    id,
    nodeType: 1,
    tagName: 'BUTTON',
    style: {},
    hidden: false,
    listeners,
    addEventListener(type, fn) { listeners.push({ type, fn }); },
    setAttribute() {},
    getAttribute() { return null; },
    setPointerCapture() {},
    getBoundingClientRect() { return { left: 0, top: 0, width: 112, height: 112 }; },
    dispatch(type, extra = {}) {
      const event = { type, button: 0, pointerType: 'mouse', preventDefault() {}, ...extra };
      for (const row of listeners) if (row.type === type) row.fn(event);
      return event;
    },
  };
  return node;
}

function installHarness() {
  const nodes = {};
  for (const id of ['move-knob', 'touch-ski', 'move-pad', 'touch-jet', 'touch-fire', 'touch-medkit', 'touch-cycle', 'touch-shield', 'touch-refit']) {
    nodes[id] = makeNode(id);
  }
  const canvas = makeNode('world');
  canvas.tagName = 'CANVAS';
  const docListeners = [];
  const winListeners = [];
  const doc = {
    activeElement: { nodeType: 1, tagName: 'BODY', getAttribute() { return null; } },
    pointerLockElement: null,
    exitPointerLock() {},
    addEventListener(type, fn) { docListeners.push({ type, fn }); },
    removeEventListener() {},
    querySelector(selector) { return nodes[String(selector).replace('#', '')] || null; },
    getElementById(id) { return nodes[id] || null; },
    dispatch(type, extra = {}) {
      const event = { type, preventDefault() {}, ...extra };
      for (const row of docListeners) if (row.type === type) row.fn(event);
      return event;
    },
  };
  const win = {
    addEventListener(type, fn) { winListeners.push({ type, fn }); },
    removeEventListener() {},
    dispatch(type, extra = {}) {
      const event = {
        type, code: extra.code, key: extra.key, repeat: false, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false,
        preventDefault() { event.defaultPrevented = true; },
        stopPropagation() {},
        ...extra,
      };
      for (const row of winListeners) if (row.type === type) row.fn(event);
      return event;
    },
  };
  canvas.requestPointerLock = () => {
    doc.pointerLockElement = canvas;
    doc.dispatch('pointerlockchange');
    return Promise.resolve();
  };
  globalThis.document = doc;
  globalThis.window = win;
  globalThis.matchMedia = () => ({ matches: false });
  const counts = { loadout: 0, editorClose: 0 };
  const input = createInput(canvas, {
    onLoadout() { counts.loadout += 1; },
    onEditorClose() { counts.editorClose += 1; },
    onPause() {},
    onStopLoops() {},
    onReset() {},
  }, {
    loadoutSource() {
      return { autoRefit: false, presetId: 'light', pendingPreset: defaultPresetRecord('light') };
    },
  });
  return { input, canvas, doc, win, nodes, counts };
}

function key(win, code, extra) {
  return win.dispatch('keydown', { code, ...extra });
}

test('T (refit) and I are ignored while the menu, editor or an editable element owns input', async () => {
  const harness = installHarness();
  key(harness.win, 'KeyT');
  key(harness.win, 'KeyI');
  assert.equal(harness.input.sample().refitPressed, false);
  assert.equal(harness.counts.loadout, 0);
  await harness.input.start();
  harness.doc.activeElement = { nodeType: 1, tagName: 'INPUT', getAttribute() { return null; } };
  key(harness.win, 'KeyT');
  key(harness.win, 'KeyI');
  assert.equal(harness.input.sample().refitPressed, false);
  assert.equal(harness.counts.loadout, 0);
  harness.doc.activeElement = { nodeType: 1, tagName: 'BODY', getAttribute() { return null; } };
  key(harness.win, 'KeyT');
  assert.equal(harness.input.sample().refitPressed, true);
  key(harness.win, 'KeyT', { repeat: true });
  assert.equal(harness.input.sample().refitPressed, false);
  key(harness.win, 'KeyI');
  assert.equal(harness.counts.loadout, 1);
  harness.input.enterEditor();
  key(harness.win, 'KeyT');
  key(harness.win, 'KeyI');
  assert.equal(harness.input.sample().refitPressed, false);
  assert.equal(harness.counts.loadout, 1);
  key(harness.win, 'Escape');
  assert.equal(harness.counts.editorClose, 1);
});

test('the editor mode clears held inputs on open and the closing click does not fire', async () => {
  const harness = installHarness();
  await harness.input.start();
  key(harness.win, 'KeyW');
  harness.canvas.dispatch('pointerdown', { pointerId: 3, button: 0, pointerType: 'mouse' });
  assert.equal(harness.input.sample().forward, 1);
  assert.equal(harness.input.sample().fire, true);
  harness.input.enterEditor();
  assert.equal(harness.input.sample().forward, 0);
  assert.equal(harness.input.sample().fire, false);
  assert.equal(harness.input.sample().refitPressed, false);
  harness.win.dispatch('pointerdown', { pointerId: 4, button: 0, pointerType: 'mouse' });
  await harness.input.start({ pointerId: 4 });
  harness.canvas.dispatch('pointerdown', { pointerId: 4, button: 0, pointerType: 'mouse' });
  const eaten = harness.input.sample();
  assert.equal(eaten.fire, false);
  assert.equal(eaten.refitPressed, false);
  assert.equal(eaten.forward, 0);
  harness.win.dispatch('pointerup', { pointerId: 4, button: 0 });
  harness.canvas.dispatch('pointerdown', { pointerId: 4, button: 0, pointerType: 'mouse' });
  assert.equal(harness.input.sample().fire, true);
});

test('a cancelled touch refit does not request a refit and a completed press does', async () => {
  const harness = installHarness();
  await harness.input.start();
  const button = harness.nodes['touch-refit'];
  button.dispatch('pointerdown', { pointerId: 8 });
  button.dispatch('pointercancel', { pointerId: 8 });
  button.dispatch('pointerup', { pointerId: 8 });
  assert.equal(harness.input.sample().refitPressed, false);
  button.dispatch('pointerdown', { pointerId: 9 });
  button.dispatch('pointerup', { pointerId: 9 });
  assert.equal(harness.input.sample().refitPressed, true);
});

/** First ground point east of the spawn that is outside the staging union. */
function offPad() {
  for (let dx = 10; dx < 400; dx += 5) {
    const x = HOME.x + dx;
    const point = { x, y: feetY(x, HOME.z), z: HOME.z };
    if (!inStagingUnion(point)) return point;
  }
  throw new Error('no departure point');
}

test('spawn preparation: an in-window suit or editor change equips at once and keeps the clock unstarted', () => {
  const game = createGame();
  const player = createPlayer('light');
  restartExercise(player, game, defaultPresetRecord('light'));
  const book = createPresetBook(memory());
  step(game, player, {}, 3);
  player.hp = 40;
  player.energy = 0.3;
  player.ammo = { ...player.ammo, disc: 2 };
  player.medkits = 0;
  player.hand = { handGrenade: 0, mine: 0, beacon: 0 };
  const feet = { ...player.position };
  assert.equal(inSpawnPreparation(game, player), true);
  const suit = queueMenuSuit(player, book, 'heavy', game);
  assert.equal(suit.applied, true);
  assert.equal(player.armourId, 'heavy');
  assert.equal(player.hp, 200);
  assert.equal(player.maxHp, 200);
  assert.equal(player.energy, 1);
  assert.equal(player.medkits, 1);
  assert.ok(player.ammo.disc > 2);
  assert.ok(player.ammo.mortar > 0);
  assert.deepEqual(player.hand, handCapacity('heavy', 'energy'));
  assert.deepEqual(player.position, feet);
  assert.deepEqual(player.velocity, { x: 0, y: 0, z: 0 });
  assert.equal(game.events.filter((event) => event.type === 'spawn_prepared').length, 1);
  assert.equal(game.events.at(-1).suit, 'heavy');
  const edited = book.edit(book.selectedId(), { items: ['disc', 'mortar'], packId: 'ammo' });
  assert.equal(edited.saved, true);
  assert.equal(prepareSpawn(player, game, book.selected()).applied, true);
  assert.deepEqual(player.slots.filter(Boolean), ['disc', 'mortar']);
  assert.equal(player.pack, 'ammo');
  assert.deepEqual(player.hand, handCapacity('heavy', 'ammo'));
  assert.deepEqual(Object.keys(player.ammo).sort(), ['disc', 'mortar']);
  assert.equal(prepareSpawn(player, game, book.selected()).reason, 'already_equipped');
  step(game, player, {}, 5);
  assert.equal(game.phase, 'ready');
  assert.equal(game.elapsed, 0);
  assert.equal(player.armourId, 'heavy');
  const view = editorView(player, book, null, { preparing: true });
  assert.equal(view.next.label, 'SPAWN LOADOUT');
  assert.match(view.note, /equips this loadout now/);
  assert.equal(editorView(player, book).next.label, 'NEXT AT STATION');
});

test('spawn preparation closes with the clock start; later edits and other phases stay pending', () => {
  const game = createGame();
  const player = createPlayer('light');
  restartExercise(player, game, defaultPresetRecord('light'));
  const shown = stationPrompt(game, player, still, { prepare: inSpawnPreparation(game, player), loadoutLabel: 'I' });
  assert.equal(shown.visible, true);
  assert.equal(shown.reason, 'spawn_prepare');
  assert.equal(shown.meters, false);
  assert.equal(shown.line, 'Press I to change armour and loadout before you leave the pad');
  assert.equal(stationPrompt(game, player, still, { prepare: true, loadoutLabel: '' }).line.startsWith('Pause and open Loadout'), true);
  player.position = offPad();
  let departs = 0;
  step(game, player);
  departs += game.events.filter((event) => event.type === 'depart').length;
  assert.equal(game.phase, 'outbound');
  assert.equal(inSpawnPreparation(game, player), false);
  assert.equal(stationPrompt(game, player, still, { prepare: inSpawnPreparation(game, player), loadoutLabel: 'I' }).visible, false);
  const kit = gear(player);
  const late = prepareSpawn(player, game, defaultPresetRecord('heavy'));
  assert.equal(late.applied, false);
  assert.equal(late.reason, 'not_preparing');
  assert.deepEqual(gear(player), kit);
  assert.equal(player.pendingPreset.armourId, 'heavy');
  player.position = { x: HOME.x, y: feetY(HOME.x, HOME.z), z: HOME.z };
  for (let i = 0; i < 10; i += 1) {
    step(game, player);
    departs += game.events.filter((event) => event.type === 'depart').length;
  }
  assert.equal(departs, 1);
  assert.equal(game.phase, 'outbound');
  assert.equal(prepareSpawn(player, game, defaultPresetRecord('medium')).applied, false);
  assert.equal(player.armourId, 'light');
  assert.ok(game.elapsed > 0);

  for (const phase of ['carrying', 'complete', 'failed']) {
    const other = createGame();
    const actor = createPlayer('light');
    other.phase = phase;
    assert.equal(prepareSpawn(actor, other, defaultPresetRecord('heavy')).applied, false, phase);
    assert.equal(actor.armourId, 'light', phase);
  }
  const drill = createGame();
  const drilled = createPlayer('light');
  startRepairDrill(drilled, drill);
  assert.equal(drill.phase, 'ready');
  assert.equal(prepareSpawn(drilled, drill, defaultPresetRecord('heavy')).applied, false);
  assert.equal(drilled.armourId, 'medium');
});

test('number keys never change armour during spawn preparation', () => {
  const game = createGame();
  const player = createPlayer('medium');
  restartExercise(player, game, defaultPresetRecord('medium'));
  for (const key of [1, 2, 3, 4, 5]) {
    step(game, player, { slotPressed: key });
    assert.equal(player.armourId, 'medium');
    assert.equal(game.phase, 'ready');
  }
  assert.equal(player.pendingPreset.armourId, 'medium');
});

test('default keys: F throws a mine, G a grenade, T refits, and no other action shares T or F', async () => {
  const { createBindingMap } = await import('../public/ui/controller.js');
  const map = createBindingMap();
  assert.deepEqual(map.mine.codes, ['KeyF']);
  assert.deepEqual(map.grenade.codes, ['KeyG']);
  assert.deepEqual(map.refit.codes, ['KeyT']);
  assert.equal(map.refit.label, 'T');
  for (const code of ['KeyT', 'KeyF']) {
    const owners = Object.keys(map).filter((action) => (map[action].codes || []).includes(code));
    assert.equal(owners.length, 1, `${code}: ${owners}`);
  }
  const harness = installHarness();
  await harness.input.start();
  key(harness.win, 'KeyF');
  const sampled = harness.input.sample();
  assert.equal(sampled.refitPressed, false);
  assert.equal(sampled.minePressed, true);
  assert.equal(sampled.mineHeld, true);
  assert.equal(harness.input.sample().minePressed, false);
  harness.win.dispatch('keyup', { code: 'KeyF' });
  const released = harness.input.sample();
  assert.equal(released.mineReleased, true);
  assert.equal(released.mineHeld, false);
  key(harness.win, 'KeyT');
  assert.equal(harness.input.sample().refitPressed, true);
  const game = createGame();
  const player = createPlayer('light');
  stand(player);
  assert.match(stationPrompt(game, player, still, { next: defaultPresetRecord('heavy') }).line, /\bT\b/);
});
