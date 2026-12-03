import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createPlayer, FIXED_DT } from '../public/physics.js';
import { createGame, queueDamage, stepSimulation } from '../public/game.js';
import { createPresetBook } from '../public/presets.js';
import { queuePreset, restartExercise, startRepairDrill } from '../public/stations.js';
import { STATION_MAX_HP, STATION_REENABLE_HP } from '../public/world-layout.js';
import { adaptSnapshot, adaptState } from '../public/ui/state.js';
import {
  createEventLog, eventChannels, ingestSimulationTick, presentNotice, startSession, visibleNotifications,
} from '../public/ui/events.js';
import { stationPrompt } from '../public/ui/loadouts.js';
import {
  HUD_METRICS, MEDIUM_SLOT_LABELS, createHud, drillLineWidth, drillObjectiveLine, drillStationInk,
  drillWrappedLines, layoutBands, projectHud, rectsOverlap, slotRowWidth, touchControlRects,
} from '../public/ui/hud.js';

const RELEASE = 'Release to recharge';
const ONLINE = 'Home station online';
const CAP = 20000;
const DT = FIXED_DT;

const VIEWPORTS = [
  { width: 1280, height: 720, coarse: false },
  { width: 1920, height: 1080, coarse: false },
  { width: 667, height: 375, coarse: false },
  { width: 390, height: 780, coarse: true },
  { width: 844, height: 390, coarse: true },
  { width: 932, height: 430, coarse: true },
  { width: 568, height: 320, coarse: true },
  { width: 3440, height: 1440, coarse: false },
  { width: 1024, height: 768, coarse: false },
];

function still(extra = {}) {
  return {
    fire: false,
    ski: false,
    jet: false,
    jumpPressed: false,
    forward: 0,
    right: 0,
    yaw: 0,
    pitch: 0,
    shieldPressed: false,
    medkitPressed: false,
    refitPressed: false,
    ...extra,
  };
}

function home(game) {
  return game.stations.find((station) => station.id === 'home');
}

function memory() {
  const map = new Map();
  return {
    getItem(key) { return map.has(key) ? map.get(key) : null; },
    setItem(key, value) { map.set(key, value); },
    snapshot() { return JSON.stringify([...map.entries()]); },
  };
}

function countText(value, needle) {
  if (value === needle) return 1;
  if (Array.isArray(value)) return value.reduce((sum, item) => sum + countText(item, needle), 0);
  if (value && typeof value === 'object') {
    return Object.values(value).reduce((sum, item) => sum + countText(item, needle), 0);
  }
  return 0;
}

function channelRows(log) {
  const channels = eventChannels(log);
  const rows = [];
  for (const [name, list] of Object.entries(channels)) {
    for (const cue of list) rows.push({ name, text: cue.text, id: cue.id, type: cue.type });
  }
  return rows;
}

function onlineCues(cues) {
  return cues.filter((cue) => cue && (cue.type === 'drill.online' || cue.text === ONLINE));
}

/** Display rule, written out here so the assertion is not the implementation calling itself. */
function shownStationHp(hp, maxHp, operational) {
  if (hp == null) return null;
  if (maxHp != null && hp >= maxHp - 1e-6) return maxHp;
  let shown = Math.floor(hp);
  if (shown < 0) shown = 0;
  if (operational !== true && shown >= STATION_REENABLE_HP) shown = STATION_REENABLE_HP - 1;
  return shown;
}

function stationLine(station, shown) {
  const max = station.maxHp == null ? '—' : String(station.maxHp);
  const hp = shown == null ? '—' : String(shown);
  return `Station ${hp} / ${max} · Online at ${STATION_REENABLE_HP}`;
}

function compactLine(station, shown) {
  const max = station.maxHp == null ? '—' : String(station.maxHp);
  const hp = shown == null ? '—' : String(shown);
  return `${hp} / ${max} · online ${STATION_REENABLE_HP}`;
}

function stepHeld(game, player, log, extra = {}) {
  const input = still({ fire: true, yaw: 0, pitch: 0, ...extra });
  stepSimulation(game, player, input, DT);
  const accepted = log ? ingestSimulationTick(log, game, player) : [];
  const station = home(game);
  const view = adaptState(game, player, input);
  const shown = shownStationHp(station.hp, station.maxHp, station.operational);
  assert.equal(view.stations.drill.hp, station.hp);
  assert.equal(view.stations.drill.maxHp, station.maxHp);
  assert.equal(view.stations.drill.operational, station.operational);
  assert.equal(view.stations.drill.text, stationLine(station, shown));
  assert.equal(view.stations.drill.compactText, compactLine(station, shown));
  assert.equal(view.stations.drill.text.includes('.'), false);
  return { input, view, station, accepted };
}

function freshDrill() {
  const game = createGame();
  const player = createPlayer('light');
  startRepairDrill(player, game);
  const log = createEventLog();
  startSession(log, 'repair-drill');
  return { game, player, log };
}

/** Fire while energy remains. Release lets the real pack recharge. HP is never written here. */
function repairUntil(game, player, log, done) {
  let previous = home(game).hp;
  for (let i = 0; i < CAP; i += 1) {
    const fire = player.energy > 1e-9;
    const input = still({ fire, yaw: 0, pitch: 0 });
    stepSimulation(game, player, input, DT);
    const accepted = log ? ingestSimulationTick(log, game, player) : [];
    const station = home(game);
    const view = adaptState(game, player, input);
    assert.equal(view.stations.drill.hp, station.hp);
    assert.ok(station.hp + 1e-9 >= previous, `station hp dropped from ${previous} to ${station.hp}`);
    previous = station.hp;
    if (done({ station, player, view, accepted, fire })) return { station, player, view, accepted, fire };
  }
  assert.fail(`repair loop exceeded ${CAP} ticks at hp ${home(game).hp}`);
  return null;
}

function box(rect) {
  if (!rect || !(rect.width > 0) || !(rect.height > 0)) return null;
  return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
}

function aimBand(width, height) {
  return {
    x: 0,
    y: height * HUD_METRICS.aimBandTop,
    width,
    height: height * (HUD_METRICS.aimBandBottom - HUD_METRICS.aimBandTop),
  };
}

function makeNode(tag) {
  const attrs = new Map();
  const classes = new Set();
  const styleStore = {};
  const dataStore = {};
  const children = [];
  let text = '';
  let hidden = false;
  const node = {
    tagName: String(tag).toUpperCase(),
    id: '',
    children,
    childNodes: children,
    get firstChild() { return children[0] || null; },
  };
  Object.defineProperty(node, 'textContent', {
    get() { return text; },
    set(value) { text = value == null ? '' : String(value); },
  });
  Object.defineProperty(node, 'className', {
    get() { return [...classes].join(' '); },
    set(value) {
      classes.clear();
      for (const part of String(value || '').split(/\s+/)) if (part) classes.add(part);
    },
  });
  Object.defineProperty(node, 'hidden', {
    get() { return hidden; },
    set(value) { hidden = Boolean(value); },
  });
  node.classList = {
    contains(name) { return classes.has(name); },
    add(name) { classes.add(name); },
    remove(name) { classes.delete(name); },
  };
  node.style = new Proxy(styleStore, {
    get(target, prop) {
      if (prop === 'setProperty') return (name, value) => { target[name] = value; };
      if (prop === 'getPropertyValue') return (name) => (target[name] == null ? '' : target[name]);
      return target[prop];
    },
    set(target, prop, value) { target[prop] = value; return true; },
  });
  node.dataset = new Proxy(dataStore, {
    get(target, prop) { return target[prop]; },
    set(target, prop, value) { target[prop] = value; return true; },
  });
  node.setAttribute = (name, value) => { attrs.set(name, String(value)); };
  node.getAttribute = (name) => (attrs.has(name) ? attrs.get(name) : null);
  node.removeAttribute = (name) => { attrs.delete(name); };
  node.append = (...kids) => { children.push(...kids); };
  node.replaceChildren = (...kids) => { children.length = 0; children.push(...kids); };
  node.addEventListener = () => {};
  node.focus = () => {};
  return node;
}

function makeDocument() {
  const hud = makeNode('div');
  hud.id = 'hud';
  const body = makeNode('body');
  return {
    body,
    documentElement: makeNode('html'),
    getElementById(id) { return id === 'hud' ? hud : null; },
    createElement(tag) { return makeNode(tag); },
  };
}

test('starting the drill from a mid-run carrying state clears carrier, result and queued notifications', () => {
  const game = createGame();
  const player = createPlayer('light');
  game.phase = 'complete';
  game.elapsed = 42.5;
  game.hits = 4;
  const carried = adaptState(game, player, still());
  assert.equal(carried.objective.result.title, 'FLAG SECURED · RUN COMPLETE');
  assert.equal(carried.objective.result.time !== '', true);
  assert.equal(carried.objective.clock !== null, true);
  game.phase = 'carrying';
  const before = adaptState(game, player, still());
  assert.equal(before.objective.carrier, true);
  assert.equal(before.objective.hits, 4);

  const log = createEventLog();
  startSession(log, 'mid-run');
  presentNotice(log, { channel: 'localResult', type: 'exercise.complete', text: 'FLAG SECURED · RUN COMPLETE', life: 2.5 });
  presentNotice(log, { channel: 'objective', type: 'flag.local_carrier', text: 'YOU HAVE THE ENEMY FLAG · Return home', life: 2.5 });
  assert.equal(visibleNotifications(log).localResult.length, 1);
  assert.equal(visibleNotifications(log).objective.length, 1);

  startRepairDrill(player, game);
  startSession(log, 'drill');
  const view = adaptState(game, player, still());
  const projected = projectHud(view, { coarse: false, viewport: { width: 1280, height: 720 } });
  assert.equal(game.mode, 'repair-drill');
  assert.equal(game.phase, 'ready');
  assert.equal(game.elapsed, 0);
  assert.equal(game.hits, 0);
  assert.equal(game.drillComplete, false);
  assert.equal(view.objective.carrier, false);
  assert.equal(view.objective.result, null);
  assert.equal(view.objective.marker, null);
  assert.equal(view.objective.clock, null);
  assert.equal(view.objective.elapsed, null);
  assert.equal(view.objective.hits, null);
  assert.equal(view.objective.kicker, 'REPAIR DRILL');
  assert.equal(view.objective.instruction, 'RESTORE HOME STATION');
  assert.equal(projected.modeText, 'REPAIR DRILL');
  assert.equal(projected.instructionText, 'RESTORE HOME STATION');
  assert.equal(projected.timerHidden, true);
  assert.equal(projected.clockText, '');
  assert.equal(projected.clockHidden, true);
  assert.equal(projected.resultOpen, false);
  assert.equal(projected.markerHidden, true);
  assert.equal(visibleNotifications(log).objective.length, 0);
  assert.equal(visibleNotifications(log).localResult.length, 0);
  assert.equal(visibleNotifications(log).refusal.length, 0);
  assert.equal(eventChannels(log).objective.length, 0);

  const doc = makeDocument();
  const hud = createHud(doc, { onRestart() {} });
  hud.render(view, { coarse: false, viewport: { width: 1280, height: 720 } });
  assert.equal(hud.nodes.mode.textContent, 'REPAIR DRILL');
  assert.equal(hud.nodes.instruction.textContent, 'RESTORE HOME STATION');
  assert.equal(hud.nodes.clockLabel.hidden, true);
  assert.equal(hud.nodes.clockValue.hidden, true);
  assert.equal(hud.nodes.clockValue.textContent, '');
  assert.equal(hud.nodes.hits.hidden, true);
  assert.equal(hud.nodes.marker.hidden, true);
  assert.equal(hud.nodes.result.hidden, true);
  assert.equal(hud.nodes.drillStation.hidden, false);
  assert.equal(hud.nodes.drillLine.textContent, `Station 0 / ${STATION_MAX_HP} · Online at ${STATION_REENABLE_HP}`);
  assert.equal(doc.body.classList.contains('hud-drill'), true);
  assert.equal(Object.prototype.hasOwnProperty.call(projected, 'timerHidden'), true);
});

test('held repair on the home station raises real hp and the view copies that hp', () => {
  const { game, player, log } = freshDrill();
  const started = home(game).hp;
  assert.equal(started, 0);
  let raised = false;
  for (let i = 0; i < 30; i += 1) {
    const { station } = stepHeld(game, player, log);
    if (station.hp > started) raised = true;
  }
  assert.equal(raised, true);
  assert.equal(player.selected, 'repair');
  assert.ok(home(game).hp > 0);
  assert.ok(home(game).hp < STATION_REENABLE_HP);
  assert.equal(game.elapsed, 0);
  assert.equal(game.mode, 'repair-drill');
});

test('a fractional station hp prints as a whole number and does not show the online threshold early', () => {
  const { game, player, log } = freshDrill();
  let fractional = null;
  for (let i = 0; i < 80 && !fractional; i += 1) {
    const sample = stepHeld(game, player, log);
    const hp = sample.station.hp;
    if (hp > 0 && Math.abs(hp - Math.round(hp)) > 1e-6) fractional = sample;
  }
  assert.ok(fractional, 'held repair never produced a fractional hp');
  const hp = fractional.station.hp;
  const shown = shownStationHp(hp, fractional.station.maxHp, fractional.station.operational);
  assert.equal(fractional.view.stations.drill.hp, hp);
  assert.equal(Number.isInteger(shown), true);
  assert.ok(shown < STATION_REENABLE_HP);
  assert.ok(shown <= Math.floor(hp));
  assert.notEqual(fractional.view.stations.drill.text, `Station ${String(hp)} / ${STATION_MAX_HP} · Online at ${STATION_REENABLE_HP}`);
  assert.equal(fractional.view.stations.drill.text.includes('.'), false);
  assert.equal(fractional.view.stations.drill.compactText.includes('.'), false);
  assert.equal(fractional.view.stations.drill.text, stationLine(fractional.station, shown));

  function reading(hpValue, operational) {
    return adaptSnapshot({
      mode: 'repair-drill',
      phase: 'ready',
      drillComplete: operational === true && hpValue >= STATION_REENABLE_HP,
      player: { slots: [] },
      stations: [{ id: 'home', hp: hpValue, maxHp: STATION_MAX_HP, operational }],
    }).stations.drill;
  }
  const under = reading(150.9, false);
  assert.equal(under.hp, 150.9);
  assert.equal(under.operational, false);
  assert.equal(under.text, `Station ${STATION_REENABLE_HP - 1} / ${STATION_MAX_HP} · Online at ${STATION_REENABLE_HP}`);
  assert.equal(under.compactText, `${STATION_REENABLE_HP - 1} / ${STATION_MAX_HP} · online ${STATION_REENABLE_HP}`);
  const dust = reading(STATION_MAX_HP - 1e-7, true);
  assert.equal(dust.text, `Station ${STATION_MAX_HP} / ${STATION_MAX_HP} · Online at ${STATION_REENABLE_HP}`);
  assert.equal(dust.compactText, `${STATION_MAX_HP} / ${STATION_MAX_HP} · online ${STATION_REENABLE_HP}`);
  const hysteresis = reading(40.8, true);
  assert.equal(hysteresis.text, `Station 40 / ${STATION_MAX_HP} · Online at ${STATION_REENABLE_HP}`);
});

test('energy at zero while the repair beam is held shows Release to recharge once, and partial repair survives release', () => {
  const { game, player, log } = freshDrill();
  let empty = null;
  for (let i = 0; i < CAP && !empty; i += 1) {
    const sample = stepHeld(game, player, log);
    if (player.energy <= 1e-9) empty = sample;
  }
  assert.ok(empty, 'held repair never emptied the energy pool');
  const hp = empty.station.hp;
  assert.ok(hp > 0);
  assert.ok(hp < STATION_MAX_HP);
  assert.equal(countText(empty.view, RELEASE), 1);
  assert.equal(empty.view.equipment.rechargeText, RELEASE);
  assert.equal(channelRows(log).filter((row) => row.text === RELEASE).length, 0);
  const projected = projectHud(empty.view, { coarse: false, viewport: { width: 1280, height: 720 } });
  assert.equal(projected.readiness, RELEASE);
  assert.equal(projected.recharge, true);
  assert.equal(countText(projected.noteObjective, RELEASE), 0);
  assert.equal(countText(projected.noteLocal, RELEASE), 0);
  assert.equal(countText(projected.noteRefusal, RELEASE), 0);
  assert.equal(countText(projected.noteRecovery, RELEASE), 0);

  let held = hp;
  for (let i = 0; i < 20; i += 1) {
    const sample = stepHeld(game, player, log);
    assert.ok(sample.station.hp + 1e-9 >= hp);
    assert.ok(sample.station.hp < hp + 1e-4);
    assert.equal(player.energy <= 1e-9, true);
    assert.equal(countText(sample.view, RELEASE), 1);
    held = sample.station.hp;
  }

  // Face away from the terminal: straight up now meets the home building roof (blocked, not no_target).
  const missed = stepHeld(game, player, log, { yaw: Math.PI });
  assert.ok(Math.abs(missed.station.hp - held) < 1e-9);
  assert.equal(missed.view.equipment.rechargeText, null);
  assert.equal(countText(missed.view, RELEASE), 0);
  const repair = missed.view.equipment.slots.find((slot) => slot.id === 'repair');
  assert.equal(repair.resource.rejectionReason, 'no_target');
  assert.equal(projectHud(missed.view).readiness, 'No target');

  const settled = missed.station.hp;
  const released = still({ fire: false, yaw: 0, pitch: 0 });
  for (let i = 0; i < 90; i += 1) stepSimulation(game, player, released, DT);
  assert.ok(Math.abs(home(game).hp - settled) < 1e-9);
  assert.ok(home(game).hp + 1e-9 >= hp);
  assert.ok(player.energy > 0.05);
  const after = adaptState(game, player, released);
  assert.equal(after.equipment.rechargeText, null);
  assert.equal(after.stations.drill.hp, home(game).hp);
});

test('Home station online is posted once, on the tick hp first reaches the real threshold', () => {
  const { game, player, log } = freshDrill();
  let seen = 0;
  let crossed = null;
  repairUntil(game, player, log, ({ station, view, accepted }) => {
    const freshNotes = onlineCues(accepted);
    if (!station.operational) {
      assert.equal(station.hp < STATION_REENABLE_HP, true);
      assert.equal(freshNotes.length, 0);
      assert.equal(view.objective.instruction, 'RESTORE HOME STATION');
      assert.equal(game.drillComplete, false);
      return false;
    }
    seen += freshNotes.length;
    if (!crossed) {
      crossed = { hp: station.hp, notes: freshNotes.length, view };
      assert.ok(station.hp >= STATION_REENABLE_HP);
      assert.equal(freshNotes.length, 1);
      assert.equal(freshNotes[0].text, ONLINE);
      assert.equal(freshNotes[0].channel, 'localResult');
      assert.equal(game.drillComplete, true);
      assert.equal(view.objective.instruction, 'STATION ONLINE · CONTINUE TO FULL REPAIR OR RESTART');
      const visible = visibleNotifications(log).localResult.filter((cue) => cue.text === ONLINE);
      assert.equal(visible.length, 1);
      return false;
    }
    return station.hp > crossed.hp + 5;
  });
  assert.ok(crossed);
  assert.equal(seen, 1);
  const onlineRows = channelRows(log).filter((row) => row.text === ONLINE);
  assert.equal(onlineRows.length, 1);
  assert.equal(onlineRows[0].name, 'localResult');
  assert.equal(onlineRows[0].type, 'drill.online');
  assert.equal(game.elapsed, 0);
  assert.equal(game.phase, 'ready');
  assert.equal(adaptState(game, player, still()).objective.result, null);
});

test('damage below the threshold after reactivation leaves the station online', () => {
  const { game, player, log } = freshDrill();
  repairUntil(game, player, log, ({ station }) => station.operational === true);
  assert.equal(home(game).operational, true);
  assert.ok(home(game).hp >= STATION_REENABLE_HP);
  const idle = still({ fire: false, yaw: 0, pitch: 0 });
  stepSimulation(game, player, idle, DT);
  queueDamage(game, { target: 'station', stationId: 'home', raw: home(game).hp - 40 });
  stepSimulation(game, player, idle, DT);
  const station = home(game);
  assert.ok(station.hp > 0);
  assert.ok(station.hp < STATION_REENABLE_HP);
  assert.equal(station.operational, true);
  const view = adaptState(game, player, idle);
  assert.equal(view.stations.drill.operational, true);
  assert.equal(view.stations.drill.hp, station.hp);
  assert.equal(/offline/i.test(view.stations.drill.text), false);
  assert.equal(view.objective.instruction, 'STATION ONLINE · CONTINUE TO FULL REPAIR OR RESTART');
  const prompt = stationPrompt(game, player, idle, { next: player.pendingPreset, bindingLabel: 'F' });
  assert.equal(prompt.repair.text, `Station ${station.hp} / ${station.maxHp}`);
  assert.equal(/offline/i.test(prompt.repair.text), false);
  assert.equal(/offline/i.test(prompt.line), false);
});

test('drill completion and full repair never produce a flag time or a stored result', () => {
  const store = memory();
  store.setItem('longFeud.results', JSON.stringify({ best: 12.5, last: '00:42.5' }));
  const book = createPresetBook(store);
  const before = store.snapshot();
  const game = createGame();
  const player = createPlayer('light');
  startRepairDrill(player, game);
  const keys = Object.keys(game).sort();
  const log = createEventLog();
  startSession(log, 'full');
  let online = false;
  repairUntil(game, player, log, ({ station, view }) => {
    assert.equal(view.objective.result, null);
    assert.equal(view.objective.clock, null);
    assert.equal(view.objective.elapsed, null);
    assert.equal(game.elapsed, 0);
    assert.equal(game.hits, 0);
    assert.equal(game.phase, 'ready');
    assert.equal(game.mode, 'repair-drill');
    if (station.operational) online = true;
    return station.hp >= station.maxHp - 1e-6;
  });
  assert.equal(online, true);
  const station = home(game);
  assert.ok(station.hp >= STATION_MAX_HP - 1e-6);
  const view = adaptState(game, player, still());
  assert.equal(view.objective.instruction, 'STATION FULLY REPAIRED');
  assert.equal(view.objective.instructionKey, 'drill.full');
  assert.equal(view.stations.drill.text, `Station ${STATION_MAX_HP} / ${STATION_MAX_HP} · Online at ${STATION_REENABLE_HP}`);
  assert.equal(view.stations.drill.compactText, `${STATION_MAX_HP} / ${STATION_MAX_HP} · online ${STATION_REENABLE_HP}`);
  assert.equal(view.stations.drill.hp, station.hp);
  assert.equal(view.objective.result, null);
  assert.equal(view.objective.clock, null);
  assert.equal(game.elapsed, 0);
  assert.equal(game.drillComplete, true);
  const rows = channelRows(log);
  const onlineRows = rows.filter((row) => row.text === ONLINE);
  assert.equal(onlineRows.length, 1);
  assert.equal(onlineRows[0].name, 'localResult');
  assert.equal(rows.some((row) => row.text === 'FLAG SECURED · RUN COMPLETE' || row.text === 'Run started'), false);
  assert.equal(eventChannels(log).objective.some((cue) => cue.type === 'exercise.complete' || cue.type === 'exercise.depart'), false);
  assert.equal(store.snapshot(), before);
  assert.equal(store.getItem('longFeud.results'), JSON.stringify({ best: 12.5, last: '00:42.5' }));
  // The combat step creates these per-tick scratch fields lazily in every mode; they are not drill results.
  const scratch = new Set(['_resolvingExplosions', 'pendingBeams', 'pendingRays', 'primary']);
  assert.deepEqual(Object.keys(game).filter((key) => keys.includes(key) || !scratch.has(key)).sort(), keys);
  assert.equal(book.selected().armourId, 'light');
});

test('R restarts the drill and return-to-exercise spawns the selected NEXT preset', () => {
  const store = memory();
  const book = createPresetBook(store);
  book.select('heavy');
  const game = createGame();
  const player = createPlayer('light');
  startRepairDrill(player, game);
  assert.equal(player.armourId, 'medium');
  assert.equal(player.pendingPreset.armourId, 'medium');
  assert.equal(book.selected().armourId, 'heavy');
  const log = createEventLog();
  startSession(log, 'restart');
  repairUntil(game, player, log, ({ station }) => station.hp > 10);
  assert.ok(home(game).hp > 10);

  startRepairDrill(player, game);
  assert.equal(game.mode, 'repair-drill');
  assert.equal(game.phase, 'ready');
  assert.equal(home(game).hp, 0);
  assert.equal(home(game).operational, false);
  assert.equal(game.drillComplete, false);
  assert.equal(game.elapsed, 0);
  assert.equal(game.hits, 0);
  assert.equal(player.selected, 'repair');
  assert.equal(book.selected().armourId, 'heavy');

  restartExercise(player, game, book.selected());
  assert.equal(game.mode, 'exercise');
  assert.equal(game.phase, 'ready');
  assert.equal(player.armourId, 'heavy');
  assert.equal(player.pendingPreset.armourId, 'heavy');
  assert.equal(player.slots.includes('mortar'), true);
  for (const station of game.stations) {
    assert.equal(station.hp, STATION_MAX_HP);
    assert.equal(station.operational, true);
  }
  assert.equal(game.elapsed, 0);
  assert.equal(game.drillComplete, false);
  const view = adaptState(game, player, still());
  assert.equal(view.objective.kicker, 'FIELD EXERCISE');
  assert.equal(view.stations.drill, null);
  assert.equal(view.objective.result, null);
});

test('after reactivation the station prompt is offered and a refit commits on the same path', () => {
  const { game, player } = freshDrill();
  const book = createPresetBook(memory());
  book.select('heavy');
  repairUntil(game, player, null, ({ station }) => station.operational === true);
  const idle = still({ fire: false, yaw: 0, pitch: 0 });
  for (let i = 0; i < 5; i += 1) stepSimulation(game, player, idle, DT);
  queuePreset(player, book.selected());
  const offer = stationPrompt(game, player, idle, { next: book.selected(), bindingLabel: 'F' });
  assert.equal(offer.visible, true);
  assert.equal(offer.reason, 'eligible');
  assert.equal(offer.line, 'F — Refit: Heavy');
  assert.equal(home(game).operational, true);
  const log = createEventLog();
  startSession(log, 'refit');
  const ticks = [];
  stepSimulation(game, player, still({ refitPressed: true, yaw: 0, pitch: 0 }), DT);
  ingestSimulationTick(log, game, player);
  ticks.push(stationPrompt(game, player, idle, { next: book.selected(), bindingLabel: 'F' }).refit.ticks);
  for (let i = 0; i < 40; i += 1) {
    stepSimulation(game, player, idle, DT);
    ingestSimulationTick(log, game, player);
    ticks.push(stationPrompt(game, player, idle, { next: book.selected(), bindingLabel: 'F' }).refit.ticks);
    assert.equal(player.armourId, 'medium');
  }
  stepSimulation(game, player, idle, DT);
  const committed = ingestSimulationTick(log, game, player);
  const view = stationPrompt(game, player, idle, { next: book.selected(), bindingLabel: 'F' });
  ticks.push(view.refit.ticks);
  assert.deepEqual(ticks, Array.from({ length: 42 }, (_, index) => index + 1));
  assert.equal(view.reason, 'refit_committed');
  assert.equal(player.armourId, 'heavy');
  assert.equal(player.slots.includes('mortar'), true);
  assert.equal(game.mode, 'repair-drill');
  assert.equal(game.drillComplete, true);
  assert.equal(home(game).operational, true);
  assert.equal(committed.filter((cue) => cue.type === 'refit.complete').length, 1);
  assert.equal(committed.filter((cue) => cue.text === 'Refit complete').length, 1);
  assert.equal(game.elapsed, 0);
  assert.equal(adaptState(game, player, idle).objective.result, null);
});

test('the drill HUD misses other groups, touch controls and the aiming band at every mandated viewport', () => {
  const plain = layoutBands({ width: 1280, height: 720 });
  assert.equal(plain.resource.height, plain.flow.resourceH);
  assert.equal(plain.equipment.height, plain.flow.equipmentH);
  assert.equal(plain.resource.y, 720 - 24 - plain.bottomReserve - plain.resource.height);
  assert.equal(plain.clock.y, 24);
  assert.equal(plain.clock.height, 90);
  assert.equal(plain.equipment.y, 720 - 24 - plain.bottomReserve - plain.equipment.height);
  assert.equal(plain.drillStation, undefined);
  const untouched = projectHud(null);
  assert.equal(untouched.drill, false);
  assert.equal(untouched.drillHidden, true);
  assert.equal(untouched.modeText, 'FIELD EXERCISE');

  const foreignNames = [
    'wordmark', 'menu', 'resource', 'equipment', 'hint', 'joystick', 'actions',
    'crosshair', 'notice', 'objectiveNote', 'localResults', 'refusal', 'station', 'refit',
  ];
  for (const viewport of VIEWPORTS) {
    const { width, height, coarse } = viewport;
    const label = `${width}x${height}${coarse ? ' touch' : ' desktop'}`;
    const bands = layoutBands({ width, height }, { coarse, drill: true });
    const ordinary = layoutBands({ width, height }, { coarse });
    for (const key of ['resource', 'equipment', 'station', 'hint', 'notice', 'refit']) {
      assert.deepEqual(box(bands[key]), box(ordinary[key]), `${label} ${key} moved`);
    }
    assert.ok(bands.drillStation, `${label} has no drill station`);
    assert.ok(bands.drillStation.line.height > 0, `${label} drill line`);
    assert.ok(bands.drillStation.bar.height > 0, `${label} drill bar`);
    assert.ok(bands.drillStation.tick.width > 0 && bands.drillStation.tick.height > 0, `${label} tick`);
    assert.equal(bands.drillStation.tickFraction, STATION_REENABLE_HP / STATION_MAX_HP);
    assert.equal(rectsOverlap(bands.drillStation.line, bands.drillStation.bar), false, `${label} line/bar`);
    assert.equal(rectsOverlap(bands.drillStation.tick, bands.drillStation.line), false, `${label} tick/line`);
    assert.equal(rectsOverlap(bands.clock, bands.objective), false, `${label} clock/objective`);
    assert.equal(rectsOverlap(bands.clock, bands.drillStation), false, `${label} clock/station`);
    assert.equal(rectsOverlap(bands.objective, bands.drillStation), false, `${label} objective/station`);
    const controls = coarse ? touchControlRects({ width, height }) : null;
    if (controls) {
      assert.deepEqual(bands.joystick, controls.joystick);
      assert.deepEqual(bands.actions, controls.actions);
      assert.deepEqual(bands.touchButtons, controls.buttons);
    } else {
      assert.equal(bands.touchButtons.length, 0);
    }
    const foreign = [];
    for (const name of foreignNames) {
      const rect = box(bands[name]);
      if (rect) foreign.push({ name, rect, ordinary: box(ordinary[name]) });
    }
    for (const button of bands.touchButtons || []) foreign.push({ name: button.id, rect: box(button), ordinary: null });
    const band = { name: 'aim', rect: aimBand(width, height) };
    const fresh = [
      ['drillStation', bands.drillStation],
      ['drillLine', bands.drillStation.line],
      ['drillBar', bands.drillStation.bar],
      ['drillTick', bands.drillStation.tick],
    ];
    for (const [name, rect] of fresh) {
      for (const other of foreign) {
        if (!other.rect) continue;
        assert.equal(rectsOverlap(rect, other.rect), false, `${label} ${name} overlaps ${other.name}`);
      }
      assert.equal(rectsOverlap(rect, band.rect), false, `${label} ${name} overlaps the aiming band`);
      assert.equal(rectsOverlap(rect, bands.clock), false, `${label} ${name} overlaps the mode line`);
      assert.equal(rectsOverlap(rect, bands.objective), false, `${label} ${name} overlaps the objective`);
    }
    for (const name of ['clock', 'objective']) {
      assert.equal(rectsOverlap(bands[name], band.rect), false, `${label} ${name} overlaps the aiming band`);
      for (const other of foreign) {
        if (!other.rect || !rectsOverlap(bands[name], other.rect)) continue;
        const already = other.ordinary ? rectsOverlap(ordinary[name], other.ordinary) : false;
        assert.equal(already, true, `${label} ${name} gained an overlap with ${other.name}`);
      }
    }
    assert.equal(bands.equipment.height, ordinary.equipment.height, `${label} equipment height`);
    assert.deepEqual(bands.labelRow, ordinary.labelRow, `${label} label row`);
    assert.ok(bands.labelRow.width + 0.01 >= slotRowWidth(MEDIUM_SLOT_LABELS, bands.slotAdvance, HUD_METRICS.slotGap), `${label} label row is narrower than the slot labels`);
    for (const piece of [bands.clock, bands.objective, bands.drillStation, bands.drillStation.line, bands.drillStation.bar]) {
      assert.equal(rectsOverlap(piece, bands.labelRow), false, `${label} drill piece overlaps the slot labels`);
    }
    const copy = bands.drillCopy;
    assert.ok(copy && copy.fits === true, `${label} drill copy does not fit`);
    const sentences = [
      'RESTORE HOME STATION',
      'STATION ONLINE · CONTINUE TO FULL REPAIR OR RESTART',
      'STATION FULLY REPAIRED',
    ];
    const objectiveLine = drillObjectiveLine(copy.objectiveFont);
    assert.equal(copy.objectiveLine, objectiveLine, `${label} objective line height`);
    for (const sentence of sentences) {
      const lines = drillWrappedLines(sentence, bands.objective.width, copy.objectiveFont);
      for (const line of lines) {
        assert.ok(drillLineWidth(line, copy.objectiveFont) <= bands.objective.width + 0.01, `${label} clips "${line}"`);
      }
      assert.ok(lines.length * objectiveLine <= bands.objective.height + 0.01, `${label} objective box clips ${sentence}`);
    }
    const ink = drillStationInk(copy.stationForm, copy.stationFont);
    assert.equal(copy.stationTextWidth, ink, `${label} station ink`);
    assert.ok(ink <= bands.drillStation.line.width + 0.01, `${label} station line clips ${copy.stationForm} ${ink}px`);
    assert.ok(copy.stationLine <= bands.drillStation.line.height + 0.01, `${label} station line height`);
    assert.ok(copy.modeTextWidth <= bands.clock.width + 0.01, `${label} mode line clips`);
    assert.ok(copy.modeLine <= bands.clock.height + 0.01, `${label} mode box`);
    const sample = {
      objective: {
        mode: 'repair-drill',
        kicker: 'REPAIR DRILL',
        instruction: sentences[1],
      },
      stations: {
        drill: {
          text: `Station ${STATION_MAX_HP} / ${STATION_MAX_HP} · Online at ${STATION_REENABLE_HP}`,
          compactText: `${STATION_MAX_HP} / ${STATION_MAX_HP} · online ${STATION_REENABLE_HP}`,
          fraction: 1,
          hp: STATION_MAX_HP,
          maxHp: STATION_MAX_HP,
        },
      },
    };
    const projected = projectHud(sample, { coarse, viewport: { width, height } });
    const expectedLine = copy.stationForm === 'compact' ? sample.stations.drill.compactText : sample.stations.drill.text;
    assert.equal(projected.drillText, expectedLine, `${label} paints the wrong station reading`);
    assert.equal(projected.drillText.includes('Online at') || projected.drillText.includes('online'), true, `${label} drops the online threshold`);
    assert.equal(projected.instructionText, sentences[1]);
  }
});

test('menu markup, the 44px targets and the drill wiring stay on the existing paths', () => {
  const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../public/styles.css', import.meta.url), 'utf8');
  const main = readFileSync(new URL('../public/main.js', import.meta.url), 'utf8');
  const menu = [
    '      <button id="open-loadout" class="quiet-button" type="button">Loadout</button>',
    '      <button id="open-repair-drill" class="quiet-button" type="button">Repair drill</button>',
    '      <button id="return-exercise" class="quiet-button" type="button" hidden>Return to flag exercise</button>',
    '      <div class="sound-controls" aria-label="Sound settings">',
  ].join('\n');
  assert.equal(html.includes(menu), true);
  assert.equal(html.split('id="open-repair-drill"').length, 2);
  assert.equal(html.split('id="return-exercise"').length, 2);
  assert.equal(html.includes('<kbd>R</kbd> Restart the exercise'), true);
  assert.equal(html.includes('Restart exercise'), true);
  assert.equal(html.includes('Enter the valley'), true);
  assert.match(css, /#open-repair-drill,#return-exercise\{min-width:44px;min-height:44px\}/);
  assert.match(css, /\.quiet-button\{padding:\.6rem \.8rem;background:#10212bd9;pointer-events:auto\}/);
  assert.match(main, /function beginDrill\(event\)/);
  assert.match(main, /function returnToExercise\(\)/);
  assert.match(main, /function clearRunPresentation\(\)/);
  assert.match(main, /startRepairDrill\(player,game\)/);
  assert.match(main, /game\.mode==='repair-drill'/);
  assert.match(main, /restartExercise\(player,game,devPresetRecord\(dev,suit\)\|\|book\.selected\(\)\)/);
  assert.match(main, /drillComplete:game\.drillComplete===true/);
  assert.match(main, /input\.clear\(\)/);
  assert.match(main, /input\.setOrientation\(0,0\)/);
  assert.match(main, /input\.setOrientation\(HOME_FACING\)/);
  assert.match(main, /open-repair-drill/);
  assert.match(main, /return-exercise/);
  assert.equal(main.includes("syncSuitButtons('medium')"), false);
  assert.match(main, /function syncPauseLabels\(\)/);
  assert.match(main, /restart\.textContent=drill\?'Restart drill':'Restart exercise'/);
  assert.match(main, /syncPauseLabels\(\)\?'Resume drill':'Resume exercise'/);
  const returnSource = main.slice(main.indexOf('function returnToExercise'), main.indexOf('const input=createInput'));
  assert.match(returnSource, /\$\('restart-button'\)\.textContent='Restart exercise'/);
  assert.match(returnSource, /\$\('start-button'\)\.textContent='Enter the valley'/);
  const briefing = main.slice(main.indexOf('function restoreBriefing'), main.indexOf('function openResult'));
  assert.match(briefing, /\$\('restart-button'\)\.textContent='Restart exercise'/);
  assert.equal(/#hud-drill-line\{[^}]*text-overflow:ellipsis/.test(css), false);
  assert.equal(/body\.hud-drill\.hud-corner #hud-instruction\{[^}]*text-overflow:ellipsis/.test(css), false);
  assert.match(css, /body\.hud-drill\.hud-corner \.hud-slots\{[^}]*height:25px/);
  assert.match(css, /--hud-drill-objective-size/);
  assert.match(css, /--hud-drill-line-track/);
  assert.match(main, /syncPauseLabels\(\);syncReturnButton\(\)/);
});
