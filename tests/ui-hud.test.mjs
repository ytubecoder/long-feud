import test from 'node:test';
import assert from 'node:assert/strict';
import { createHud, crosshairExclusion, hintRows, HUD_METRICS, layoutBands, placeMarker, projectHud, rectsOverlap } from '../public/ui/hud.js';
import { adaptState } from '../public/ui/state.js';
import { fresh, leavePad, step, still } from './fixtures/ui-fixtures.mjs';

function createCountingDocument() {
  const writes = [];
  function note(kind) {
    writes.push(kind);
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
      type: '',
      children,
      childNodes: children,
      get firstChild() { return children[0] || null; },
      _key: null,
      _name: null,
    };
    Object.defineProperty(node, 'textContent', {
      get() { return text; },
      set(value) {
        const next = value == null ? '' : String(value);
        if (text !== next) {
          note(`text:${node.id || tag}`);
          text = next;
        }
      },
    });
    Object.defineProperty(node, 'className', {
      get() { return [...classes].join(' '); },
      set(value) {
        const next = String(value || '');
        const current = [...classes].join(' ');
        if (current !== next) {
          note(`className:${node.id || tag}`);
          classes.clear();
          for (const part of next.split(/\s+/)) if (part) classes.add(part);
        }
      },
    });
    Object.defineProperty(node, 'hidden', {
      get() { return hidden; },
      set(value) {
        const next = Boolean(value);
        if (hidden !== next) {
          note(`hidden:${node.id || tag}:${next}`);
          hidden = next;
        }
      },
    });
    node.classList = {
      contains(name) { return classes.has(name); },
      add(name) {
        if (!classes.has(name)) {
          note(`class:${node.id || tag}:+${name}`);
          classes.add(name);
        }
      },
      remove(name) {
        if (classes.has(name)) {
          note(`class:${node.id || tag}:-${name}`);
          classes.delete(name);
        }
      },
    };
    node.style = new Proxy(styleStore, {
      get(target, prop) {
        if (prop === 'setProperty') {
          return (name, value) => {
            if (target[name] !== value) {
              note(`css:${name}`);
              target[name] = value;
            }
          };
        }
        if (prop === 'getPropertyValue') return (name) => (target[name] == null ? '' : target[name]);
        return target[prop];
      },
      set(target, prop, value) {
        if (target[prop] !== value) {
          note(`style:${node.id || tag}.${String(prop)}`);
          target[prop] = value;
        }
        return true;
      },
    });
    node.dataset = new Proxy(dataStore, {
      get(target, prop) { return target[prop]; },
      set(target, prop, value) {
        if (target[prop] !== value) {
          note(`dataset:${node.id || tag}.${String(prop)}`);
          target[prop] = value;
        }
        return true;
      },
    });
    node.setAttribute = (name, value) => {
      const next = String(value);
      if (attrs.get(name) !== next) {
        note(`attr:${node.id || tag}.${name}`);
        attrs.set(name, next);
      }
    };
    node.getAttribute = (name) => (attrs.has(name) ? attrs.get(name) : null);
    node.removeAttribute = (name) => {
      if (attrs.has(name)) {
        note(`attr:${node.id || tag}.-${name}`);
        attrs.delete(name);
      }
    };
    node.append = (...kids) => { children.push(...kids); };
    node.replaceChildren = (...kids) => {
      note(`replace:${node.id || tag}`);
      children.length = 0;
      children.push(...kids);
    };
    node.addEventListener = () => {};
    node.focus = () => {};
    return node;
  }

  const hud = makeNode('div');
  hud.id = 'hud';
  const shield = makeNode('button');
  shield.id = 'touch-shield';
  const byId = { hud, 'touch-shield': shield };
  const doc = {
    body: makeNode('body'),
    documentElement: makeNode('html'),
    getElementById(id) { return byId[id] || null; },
    createElement(tag) { return makeNode(tag); },
  };
  return {
    doc,
    reset() { writes.length = 0; },
    writes() { return writes.slice(); },
  };
}

function liveView() {
  const { game, player } = fresh();
  leavePad(player);
  step(game, player, still());
  return adaptState(game, player, still());
}

const desktop = {
  exclusive: false,
  coarse: false,
  viewport: { width: 1280, height: 720 },
  markerScreen: { x: 640, y: 280 },
};

test('a second render of an unchanged view performs zero writes', () => {
  const counter = createCountingDocument();
  const hud = createHud(counter.doc, { onRestart() {} });
  const view = liveView();
  hud.render(view, desktop);
  counter.reset();
  hud.render(view, desktop);
  assert.deepEqual(counter.writes(), []);
  const again = projectHud(view, desktop);
  const repeated = projectHud(view, desktop);
  assert.deepEqual(again, repeated);

  const failed = liveView();
  failed.objective.result = {
    key: 'exercise.failed',
    title: 'SUIT LOST · ATTEMPT FAILED',
    elapsed: 12.4,
    time: '00:12.4',
    cause: 'blast',
    actions: [{ id: 'restart', label: 'Restart' }],
  };
  failed.objective.carrier = false;
  failed.objective.carrierInstruction = null;
  failed.objective.instruction = null;
  failed.objective.marker = null;
  failed.objective.clock = '00:12.4';
  const resultFrame = { ...desktop, exclusive: true };
  hud.render(failed, resultFrame);
  counter.reset();
  hud.render(failed, resultFrame);
  assert.deepEqual(counter.writes(), []);
  assert.equal(hud.nodes.restart.textContent, 'Restart');
  assert.equal(hud.nodes.resultTime.textContent, '00:12.4');
  assert.equal(hud.nodes.resultTitle.textContent, 'SUIT LOST · ATTEMPT FAILED');
});

test('the exercise result builds one restart control', () => {
  const counter = createCountingDocument();
  const hud = createHud(counter.doc);
  const buttons = [];
  const walk = (node) => {
    if (!node) return;
    if (node.tagName === 'BUTTON') buttons.push(node);
    for (const child of node.children) walk(child);
  };
  walk(counter.doc.getElementById('hud'));
  assert.equal(buttons.length, 1);
  assert.equal(buttons[0].id, 'hud-restart');
  assert.equal(hud.nodes.restart.textContent, 'Restart');
  assert.equal(buttons[0], hud.nodes.restart);
});

test('marker label stays off the resource group at 1280x720', () => {
  const viewport = { width: 1280, height: 720 };
  const bands = layoutBands(viewport, { coarse: false });
  const desired = {
    x: bands.resource.x + bands.resource.width / 2,
    y: bands.resource.y + 40,
  };
  const placed = placeMarker(desired, viewport, { coarse: false });
  assert.equal(placed.overlapsResource, false);
  assert.equal(rectsOverlap(placed.rect, bands.resource), false);
  assert.equal(rectsOverlap(bands.clock, bands.hint), false);
  assert.equal(rectsOverlap(bands.objective, bands.resource), false);
});

test('hud groups stay apart and clear of the crosshair', () => {
  const viewports = [
    { width: 390, height: 780 },
    { width: 667, height: 375 },
    { width: 1024, height: 768 },
    { width: 1280, height: 720 },
    { width: 1920, height: 1080 },
  ];
  const keys = ['wordmark', 'menu', 'clock', 'objective', 'resource', 'equipment', 'hint'];
  for (const viewport of viewports) {
    const bands = layoutBands(viewport, { coarse: false });
    const crosshair = crosshairExclusion(viewport);
    const named = keys.filter((key) => bands[key]);
    for (let i = 0; i < named.length; i += 1) {
      assert.equal(rectsOverlap(bands[named[i]], crosshair), false, `${viewport.width}x${viewport.height} ${named[i]} crosses the crosshair`);
      for (let j = i + 1; j < named.length; j += 1) {
        assert.equal(
          rectsOverlap(bands[named[i]], bands[named[j]]),
          false,
          `${viewport.width}x${viewport.height} ${named[i]} overlaps ${named[j]}`,
        );
      }
    }
    if (bands.hint) {
      assert.equal(bands.hint.height, hintRows(viewport.width) * HUD_METRICS.hintRowHeight);
      assert.ok(bands.bottomReserve >= bands.hint.height);
    }
    assert.equal(rectsOverlap(bands.wordmark, bands.clock), false);
    assert.equal(rectsOverlap(bands.menu, bands.clock), false);
  }
});

test('five occupied slots use a one-row medical abbreviation', () => {
  const view = liveView();
  view.equipment.slots = [1, 2, 3, 4, 5].map((slot, index) => {
    const ids = ['disc', 'chaingun', 'grenade', 'repair', 'medical'];
    return {
      slot,
      id: ids[index],
      name: ids[index],
      selected: index === 2,
      resource: { kind: 'ammo', count: 3 },
    };
  });
  const projected = projectHud(view, desktop);
  assert.deepEqual(projected.slots.map((slot) => slot.abbr), ['DISC', 'CHAIN', 'G.L.', 'REPAIR', 'MED']);
});

test('a result hides movement and readiness and keeps critical health', () => {
  const failed = liveView();
  failed.health = { ...failed.health, label: '0 / 100', hp: 0, fraction: 0, critical: true };
  failed.movement = { speedKmh: 43, airborne: true, grounded: false, thrust: false, ski: false };
  failed.objective.result = {
    key: 'exercise.failed',
    title: 'SUIT LOST · ATTEMPT FAILED',
    elapsed: 12.4,
    time: '00:12.4',
    cause: 'blast',
    actions: [{ id: 'restart', label: 'Restart' }],
  };
  const projected = projectHud(failed, { ...desktop, exclusive: true });
  assert.equal(projected.movementHidden, true);
  assert.equal(projected.speedText, '');
  assert.equal(projected.motionText, '');
  assert.equal(projected.readiness, '');
  assert.equal(projected.critical, true);
  assert.equal(projected.hpValue, '0 / 100');
  const counter = createCountingDocument();
  const hud = createHud(counter.doc);
  hud.render(failed, { ...desktop, exclusive: true });
  assert.equal(hud.nodes.speedValue.hidden, true);
  assert.equal(hud.nodes.speedUnit.hidden, true);
  assert.equal(hud.nodes.motion.hidden, true);
  assert.equal(hud.nodes.readiness.hidden, true);
  assert.equal(hud.nodes.critical.hidden, false);
  assert.equal(hud.nodes.hpValue.textContent, '0 / 100');
});

test('run clock does not overlap key hints at 390px desktop width', () => {
  const viewport = { width: 390, height: 720 };
  const bands = layoutBands(viewport, { coarse: false });
  assert.equal(bands.sideBySide, false);
  assert.ok(bands.hint);
  assert.equal(rectsOverlap(bands.clock, bands.hint), false);
  assert.ok(bands.clock.y + bands.clock.height <= bands.hint.y);
  assert.equal(rectsOverlap(bands.equipment, bands.resource), false);
  assert.equal(rectsOverlap(bands.clock, bands.equipment), false);
  assert.equal(rectsOverlap(bands.objective, bands.equipment), false);
  const buried = placeMarker({
    x: bands.resource.x + 20,
    y: bands.resource.y + bands.resource.height - 10,
  }, viewport, { coarse: false });
  assert.equal(rectsOverlap(buried.rect, bands.resource), false);
});
