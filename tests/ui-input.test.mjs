import test from 'node:test';
import assert from 'node:assert/strict';
import { createInput } from '../public/input.js';
import { createBindingMap, controlGridText, desktopHintText } from '../public/ui/controller.js';

const LOCK_NOTICE = 'Mouse capture unavailable. Drag the scene to look; use E for jets.';

function makeNode(id) {
  const listeners = [];
  const attrs = new Map();
  const node = {
    id,
    nodeType: 1,
    tagName: 'DIV',
    style: {},
    attrs,
    listeners,
    addEventListener(type, fn) { listeners.push({ type, fn }); },
    removeEventListener() {},
    setAttribute(name, value) { attrs.set(name, String(value)); },
    getAttribute(name) { return attrs.has(name) ? attrs.get(name) : null; },
    setPointerCapture() {},
    getBoundingClientRect() { return { left: 0, top: 0, width: 112, height: 112 }; },
    dispatch(type, extra = {}) {
      const event = {
        type,
        preventDefault() { event.defaultPrevented = true; },
        stopPropagation() { event.stopped = true; },
        defaultPrevented: false,
        stopped: false,
        button: 0,
        pointerType: 'mouse',
        clientX: 10,
        clientY: 10,
        ...extra,
      };
      for (const row of listeners) if (row.type === type) row.fn(event);
      return event;
    },
  };
  return node;
}

function installHarness({ coarse = false } = {}) {
  const nodes = {};
  for (const id of ['move-knob', 'touch-ski', 'move-pad', 'touch-jet', 'touch-fire', 'touch-medkit', 'touch-cycle', 'touch-shield']) {
    nodes[id] = makeNode(id);
  }
  nodes['touch-ski'].tagName = 'BUTTON';
  const canvas = makeNode('world');
  canvas.tagName = 'CANVAS';
  const docListeners = [];
  const winListeners = [];
  let pointerLockElement = null;
  const doc = {
    hidden: false,
    activeElement: { nodeType: 1, tagName: 'BODY', getAttribute() { return null; } },
    get pointerLockElement() { return pointerLockElement; },
    set pointerLockElement(value) { pointerLockElement = value; },
    exitPointerLock() {
      pointerLockElement = null;
      doc.dispatch('pointerlockchange');
    },
    addEventListener(type, fn, options) {
      const capture = options === true || (options && options.capture);
      docListeners.push({ type, fn, capture });
    },
    removeEventListener() {},
    querySelector(selector) {
      return nodes[String(selector).replace('#', '')] || null;
    },
    getElementById(id) { return nodes[id] || null; },
    dispatch(type, extra) {
      const event = {
        type,
        preventDefault() { event.defaultPrevented = true; },
        defaultPrevented: false,
        ...extra,
      };
      for (const row of docListeners) if (row.type === type) row.fn(event);
      return event;
    },
  };
  const win = {
    addEventListener(type, fn, options) {
      const capture = options === true || (options && options.capture);
      winListeners.push({ type, fn, capture });
    },
    removeEventListener() {},
    dispatch(type, extra = {}) {
      const event = {
        type,
        code: extra.code,
        key: extra.key,
        repeat: false,
        ctrlKey: false,
        metaKey: false,
        altKey: false,
        shiftKey: false,
        preventDefault() { event.defaultPrevented = true; },
        stopPropagation() { event.stopped = true; },
        defaultPrevented: false,
        stopped: false,
        ...extra,
      };
      for (const row of winListeners) if (row.type === type) row.fn(event);
      return event;
    },
  };
  canvas.requestPointerLock = () => {
    pointerLockElement = canvas;
    doc.dispatch('pointerlockchange');
    return Promise.resolve();
  };
  globalThis.document = doc;
  globalThis.window = win;
  globalThis.matchMedia = () => ({ matches: coarse });
  const counts = { pause: 0, stop: 0, reset: 0, notices: [] };
  const input = createInput(canvas, {
    onPause() { counts.pause += 1; },
    onStopLoops() { counts.stop += 1; },
    onReset() { counts.reset += 1; },
    onNotice(message) { counts.notices.push(message); },
  });
  return { input, canvas, doc, win, nodes, counts };
}

function key(win, code, extra) {
  return win.dispatch('keydown', { code, ...extra });
}

async function play(harness) {
  const pending = harness.input.start();
  await pending;
  return harness;
}

test('opening the menu while moving, firing and jetting yields an empty gameplay sample after close until fresh input arrives', async () => {
  const harness = installHarness();
  await play(harness);
  key(harness.win, 'KeyW');
  key(harness.win, 'KeyE');
  harness.canvas.dispatch('pointerdown', { pointerId: 2, button: 0, pointerType: 'mouse' });
  const live = harness.input.sample();
  assert.equal(live.forward, 1);
  assert.equal(live.jet, true);
  assert.equal(live.fire, true);
  harness.input.enterMenu();
  const closed = harness.input.sample();
  assert.equal(closed.forward, 0);
  assert.equal(closed.right, 0);
  assert.equal(closed.ski, false);
  assert.equal(closed.jet, false);
  assert.equal(closed.fire, false);
  assert.equal(closed.jumpPressed, false);
  assert.equal(closed.medkitPressed, false);
  await harness.input.start();
  const heldOver = harness.input.sample();
  assert.equal(heldOver.forward, 0);
  assert.equal(heldOver.jet, false);
  assert.equal(heldOver.fire, false);
  key(harness.win, 'KeyW', { repeat: true });
  assert.equal(harness.input.sample().forward, 0);
  harness.win.dispatch('keyup', { code: 'KeyW' });
  harness.win.dispatch('keyup', { code: 'KeyE' });
  key(harness.win, 'KeyW');
  const fresh = harness.input.sample();
  assert.equal(fresh.forward, 1);
  assert.equal(fresh.jet, false);
  assert.equal(fresh.fire, false);
});

test('held keys and key-repeat events do not re-trigger edges', async () => {
  const harness = installHarness();
  await play(harness);
  key(harness.win, 'Space');
  assert.equal(harness.input.sample().jumpPressed, true);
  assert.equal(harness.input.sample().jumpPressed, false);
  assert.equal(harness.input.sample().ski, true);
  key(harness.win, 'Space', { repeat: true });
  const repeatedSki = harness.input.sample();
  assert.equal(repeatedSki.jumpPressed, false);
  assert.equal(repeatedSki.ski, true);
  key(harness.win, 'KeyH');
  assert.equal(harness.input.sample().medkitPressed, true);
  key(harness.win, 'KeyH', { repeat: true });
  assert.equal(harness.input.sample().medkitPressed, false);
  key(harness.win, 'Digit1');
  assert.equal(harness.input.sample().slotPressed, 1);
  key(harness.win, 'Digit1', { repeat: true });
  assert.equal(harness.input.sample().slotPressed, 0);
  key(harness.win, 'KeyQ');
  assert.equal(harness.input.sample().shieldPressed, true);
  key(harness.win, 'KeyQ', { repeat: true });
  assert.equal(harness.input.sample().shieldPressed, false);
});

test('lost pointer capture leaves no stuck input and no double-toggled menu', async () => {
  const harness = installHarness();
  await play(harness);
  key(harness.win, 'KeyW');
  harness.canvas.dispatch('pointerdown', { pointerId: 5, button: 0, pointerType: 'mouse' });
  harness.canvas.dispatch('pointerdown', { pointerId: 5, button: 2, pointerType: 'mouse' });
  assert.equal(harness.input.sample().fire, true);
  assert.equal(harness.input.sample().jet, true);
  const pauses = harness.counts.pause;
  harness.canvas.dispatch('lostpointercapture', { pointerId: 5 });
  const after = harness.input.sample();
  assert.equal(after.fire, false);
  assert.equal(after.jet, false);
  assert.equal(after.forward, 1);
  assert.equal(harness.input.controller.mode(), 'gameplay');
  assert.equal(harness.counts.pause, pauses);
  assert.equal(harness.counts.stop, 0);
});

test('window blur leaves no stuck input and no double-toggled menu', async () => {
  const harness = installHarness();
  await play(harness);
  key(harness.win, 'KeyW');
  key(harness.win, 'Space');
  harness.canvas.dispatch('pointerdown', { pointerId: 6, button: 0, pointerType: 'mouse' });
  harness.input.sample();
  harness.win.dispatch('blur');
  const after = harness.input.sample();
  assert.equal(harness.input.controller.mode(), 'menu');
  assert.equal(after.forward, 0);
  assert.equal(after.ski, false);
  assert.equal(after.fire, false);
  assert.equal(after.jumpPressed, false);
  assert.equal(harness.counts.pause, 1);
  assert.equal(harness.counts.stop, 1);
  harness.win.dispatch('blur');
  harness.doc.hidden = true;
  harness.doc.dispatch('visibilitychange');
  assert.equal(harness.input.controller.mode(), 'menu');
  assert.equal(harness.counts.pause, 1);
  assert.equal(harness.counts.stop, 1);
  assert.equal(harness.input.sample().forward, 0);
});

test('pointer-lock denial leaves no stuck input and no double-toggled menu', async () => {
  const harness = installHarness();
  let rejectLock = null;
  harness.canvas.requestPointerLock = () => new Promise((_, reject) => { rejectLock = reject; });
  const pending = harness.input.start();
  harness.canvas.dispatch('pointerdown', { pointerId: 8, button: 0, pointerType: 'mouse' });
  harness.canvas.dispatch('pointerdown', { pointerId: 8, button: 2, pointerType: 'mouse' });
  assert.equal(harness.input.sample().fire, true);
  rejectLock(new Error('denied'));
  await pending;
  const after = harness.input.sample();
  assert.equal(after.fire, false);
  assert.equal(after.jet, false);
  assert.equal(harness.input.controller.mode(), 'gameplay');
  assert.equal(harness.counts.pause, 0);
  assert.equal(harness.counts.stop, 0);
  assert.deepEqual(harness.counts.notices, [LOCK_NOTICE]);
  harness.canvas.dispatch('pointerdown', { pointerId: 9, button: 2, pointerType: 'mouse' });
  assert.equal(harness.input.sample().jet, true);
  harness.doc.dispatch('pointerlockerror');
  assert.equal(harness.input.sample().jet, false);
  assert.equal(harness.input.controller.mode(), 'gameplay');
  assert.equal(harness.counts.pause, 0);
  harness.doc.dispatch('pointerlockerror');
  assert.equal(harness.counts.pause, 0);
  assert.equal(harness.input.controller.mode(), 'gameplay');
  assert.equal(harness.counts.notices.length, 3);
});

test('the closing click does not fire the weapon', async () => {
  const harness = installHarness();
  await play(harness);
  harness.input.enterMenu();
  harness.canvas.dispatch('pointerdown', { pointerId: 4, button: 0, pointerType: 'mouse' });
  assert.equal(harness.input.sample().fire, false);
  harness.win.dispatch('pointerdown', { pointerId: 4, button: 0, pointerType: 'mouse' });
  await harness.input.start({ pointerId: 4 });
  harness.canvas.dispatch('pointerdown', { pointerId: 4, button: 0, pointerType: 'mouse' });
  assert.equal(harness.input.sample().fire, false);
  harness.win.dispatch('pointerup', { pointerId: 4, button: 0 });
  harness.canvas.dispatch('pointerdown', { pointerId: 4, button: 0, pointerType: 'mouse' });
  assert.equal(harness.input.sample().fire, true);
});

test('R while a focused editable element owns input does not restart', async () => {
  const harness = installHarness();
  const field = { nodeType: 1, tagName: 'INPUT', isContentEditable: false, getAttribute() { return null; } };
  harness.doc.activeElement = field;
  const typed = key(harness.win, 'KeyR');
  assert.equal(typed.defaultPrevented, false);
  assert.equal(harness.counts.reset, 0);
  harness.doc.activeElement = { nodeType: 1, tagName: 'TEXTAREA', getAttribute() { return null; } };
  key(harness.win, 'KeyR');
  harness.doc.activeElement = { nodeType: 1, tagName: 'DIV', isContentEditable: true, getAttribute() { return 'true'; } };
  key(harness.win, 'KeyR');
  assert.equal(harness.counts.reset, 0);
  harness.doc.activeElement = { nodeType: 1, tagName: 'BODY', getAttribute() { return null; } };
  await play(harness);
  harness.doc.activeElement = { nodeType: 1, tagName: 'SELECT', getAttribute() { return null; } };
  const chord = key(harness.win, 'KeyR', { ctrlKey: true });
  assert.equal(chord.defaultPrevented, false);
  assert.equal(harness.counts.reset, 0);
  harness.doc.activeElement = { nodeType: 1, tagName: 'BODY', getAttribute() { return null; } };
  const browser = key(harness.win, 'KeyR', { metaKey: true });
  assert.equal(browser.defaultPrevented, false);
  assert.equal(harness.counts.reset, 0);
  key(harness.win, 'KeyR');
  assert.equal(harness.counts.reset, 1);
});

test('Space on a focused button does not jump', async () => {
  const harness = installHarness();
  await play(harness);
  harness.doc.activeElement = { nodeType: 1, tagName: 'BUTTON', getAttribute() { return null; } };
  const event = key(harness.win, 'Space');
  const sample = harness.input.sample();
  assert.equal(event.defaultPrevented, false);
  assert.equal(sample.jumpPressed, false);
  assert.equal(sample.ski, false);
  harness.doc.activeElement = { nodeType: 1, tagName: 'BODY', getAttribute() { return null; } };
  key(harness.win, 'Space');
  assert.equal(harness.input.sample().jumpPressed, true);
});

test('each exclusive transition requests audio loop stop exactly once', async () => {
  const harness = installHarness();
  await play(harness);
  assert.equal(harness.counts.stop, 0);
  harness.input.enterMenu();
  assert.equal(harness.counts.stop, 1);
  assert.equal(harness.counts.pause, 1);
  harness.input.enterMenu();
  assert.equal(harness.counts.stop, 1);
  assert.equal(harness.counts.pause, 1);
  harness.input.enterDead();
  assert.equal(harness.counts.stop, 2);
  assert.equal(harness.counts.pause, 1);
  harness.input.enterError();
  assert.equal(harness.counts.stop, 3);
  harness.input.enterError();
  assert.equal(harness.counts.stop, 3);
  await harness.input.start();
  assert.equal(harness.counts.stop, 3);
  harness.input.enterError();
  assert.equal(harness.counts.stop, 4);
  const refused = harness.input.controller.request('chat');
  assert.equal(refused.accepted, false);
  assert.equal(refused.stopLoops, 0);
  assert.equal(harness.input.controller.mode(), 'error');
  assert.equal(harness.counts.stop, 4);
  const scoreboard = harness.input.controller.request('scoreboard');
  assert.equal(scoreboard.accepted, false);
  assert.equal(scoreboard.stopLoops, 0);
  assert.equal(harness.input.controller.mode(), 'error');
});

test('mode is committed before pointer lock is released', async () => {
  const harness = installHarness();
  const seen = [];
  harness.doc.exitPointerLock = () => {
    seen.push(harness.input.controller.mode());
    harness.doc.pointerLockElement = null;
    harness.doc.dispatch('pointerlockchange');
  };
  await play(harness);
  key(harness.win, 'Escape');
  assert.deepEqual(seen, ['menu']);
  assert.equal(harness.counts.pause, 1);
  assert.equal(harness.counts.stop, 1);
  harness.doc.dispatch('pointerlockchange');
  assert.equal(harness.counts.pause, 1);
});

test('touch pointer cancel releases the joystick and does not toggle the menu', async () => {
  const harness = installHarness({ coarse: true });
  await harness.input.start();
  assert.equal(harness.input.controller.mode(), 'gameplay');
  harness.nodes['move-pad'].dispatch('pointerdown', { pointerId: 3, pointerType: 'touch', clientX: 80, clientY: 40 });
  assert.notEqual(harness.input.sample().forward, 0);
  harness.nodes['move-pad'].dispatch('pointercancel', { pointerId: 3 });
  assert.equal(harness.input.sample().forward, 0);
  assert.equal(harness.input.controller.mode(), 'gameplay');
  assert.equal(harness.counts.pause, 0);
  harness.win.dispatch('pointercancel', { pointerId: 3 });
  assert.equal(harness.counts.pause, 0);
  assert.equal(harness.input.controller.mode(), 'gameplay');
});

test('binding map drives the help text', () => {
  const stockHint = desktopHintText();
  const stockGrid = controlGridText();
  assert.match(stockHint, /WASD Move/);
  assert.match(stockGrid, /WASD Move \/ release Ski to walk/);
  const rebound = createBindingMap({
    move: { label: 'ZQSD' },
    medkit: { label: 'M' },
  });
  const hint = desktopHintText(rebound);
  const grid = controlGridText(rebound);
  assert.notEqual(hint, stockHint);
  assert.notEqual(grid, stockGrid);
  assert.match(hint, /ZQSD Move/);
  assert.doesNotMatch(hint, /WASD Move/);
  assert.match(grid, /ZQSD Move \/ release Ski to walk/);
  assert.match(grid, /M Use medkit/);
  assert.doesNotMatch(grid, /H Use medkit/);
});
