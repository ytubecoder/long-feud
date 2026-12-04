import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createPlayer } from '../public/physics.js';
import { createPresetBook } from '../public/presets.js';
import { editorView } from '../public/ui/loadouts.js';
import { composeFieldCopy, createHud, crosshairExclusion, editorLayout, equipmentLabelInk, failedViewEye, formatScaleLabel, hintRows, HUD_METRICS, layoutBands, MEDIUM_SLOT_LABELS, placeMarker, projectHud, rectsOverlap, separatedBy, slotRowWidth, STATION_PROMPT, stationPromptLines, verticalSeparation } from '../public/ui/hud.js';
import { PREFERENCE_RANGES } from '../public/ui/preferences.js';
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

function assertGroupsClear(viewport, coarse, label) {
  const bands = layoutBands(viewport, { coarse });
  const keys = ['wordmark', 'menu', 'clock', 'objective', 'resource', 'equipment', 'hint', 'joystick', 'actions'];
  const named = keys.filter((key) => bands[key]);
  const crosshair = crosshairExclusion(viewport);
  for (let i = 0; i < named.length; i += 1) {
    assert.equal(rectsOverlap(bands[named[i]], crosshair), false, `${label} ${named[i]} crosses the crosshair`);
    for (let j = i + 1; j < named.length; j += 1) {
      assert.equal(
        rectsOverlap(bands[named[i]], bands[named[j]]),
        false,
        `${label} ${named[i]} overlaps ${named[j]}`,
      );
    }
  }
  if (!coarse && bands.hint) {
    assert.equal(bands.hint.height, hintRows(viewport.width) * HUD_METRICS.hintRowHeight);
    assert.ok(bands.bottomReserve >= bands.hint.height);
    assert.ok(bands.resource.y + bands.resource.height <= bands.hint.y);
  }
  if (coarse) {
    assert.ok(bands.joystick);
    assert.ok(bands.actions);
    assert.equal(bands.hint, null);
  }
  if (viewport.height <= HUD_METRICS.shortHeight) {
    assert.equal(rectsOverlap(bands.notice, bands.clock), false, `${label} notice overlaps the clock`);
    assert.equal(rectsOverlap(bands.notice, bands.objective), false, `${label} notice overlaps the objective`);
  }
  assertSlotRowFits(bands, label);
  if (coarse && viewport.width > viewport.height) assertLandscapeAim(viewport, bands, label);
  return bands;
}

/** Slot column the stylesheet actually gives the five labels. */
function slotContainerWidth(bands) {
  if (bands.corner || bands.sideBySide) return bands.equipment.width;
  const name = bands.nameCap == null ? HUD_METRICS.slotNameCap : bands.nameCap;
  let limit = bands.equipment.width - name - HUD_METRICS.slotCountCap - (2 * HUD_METRICS.slotColumnGap);
  if (bands.medkitOnRow) limit -= HUD_METRICS.medkitChip + HUD_METRICS.slotColumnGap;
  return limit;
}

function assertSlotRowFits(bands, label) {
  const row = slotRowWidth(MEDIUM_SLOT_LABELS, bands.slotAdvance, HUD_METRICS.slotGap);
  const limit = slotContainerWidth(bands);
  assert.ok(row <= limit + 0.01, `${label} slot row ${row} exceeds ${limit} at ${bands.slotFontSize}px`);
  assert.equal(bands.slotAdvance > 0, true);
}

/**
 * Touch landscape. HUD groups stay above 35% of the height.
 * The notice may sit in the band. The marker must not.
 */
function assertLandscapeAim(viewport, bands, label) {
  const top = viewport.height * HUD_METRICS.aimBandTop;
  const band = {
    x: 0,
    y: top,
    width: viewport.width,
    height: viewport.height * (HUD_METRICS.aimBandBottom - HUD_METRICS.aimBandTop),
  };
  for (const key of ['wordmark', 'menu', 'clock', 'objective', 'resource', 'equipment']) {
    assert.equal(rectsOverlap(bands[key], band), false, `${label} ${key} sits in the aiming band`);
    assert.ok(bands[key].y + bands[key].height <= top + 0.05, `${label} ${key} crosses 35%`);
  }
  const centre = viewport.width / 2;
  assert.ok(Math.abs(bands.objective.x + bands.objective.width / 2 - centre) < 0.6, `${label} instruction is off centre`);
  assert.ok(Math.abs(bands.clock.x + bands.clock.width / 2 - centre) < 0.6, `${label} clock is off centre`);
  assert.equal(bands.resource.y, 56, `${label} resources are not under the wordmark`);
  const points = [
    { x: centre, y: viewport.height / 2 },
    { x: 48, y: viewport.height * 0.45 },
    { x: viewport.width - 48, y: viewport.height * 0.45 },
  ];
  for (const point of points) {
    const placed = placeMarker(point, viewport, { coarse: true });
    assert.equal(rectsOverlap(placed.rect, bands.notice), false, `${label} notice overprints the marker`);
    for (const key of ['wordmark', 'menu', 'clock', 'objective', 'resource', 'equipment', 'joystick', 'actions']) {
      assert.equal(rectsOverlap(placed.rect, bands[key]), false, `${label} marker overlaps ${key}`);
    }
  }
}

test('layout metrics stay on the same numbers as styles.css', () => {
  const css = readFileSync(new URL('../public/styles.css', import.meta.url), 'utf8');
  const needles = [
    'font-size:16px',
    '--hud-safe:24px',
    '--hud-resource-width:304px',
    '--hud-equipment-width:300px',
    '--hud-bottom-reserve:40px',
    '--hud-bottom-reserve:176px',
    '#move-pad{position:absolute;left:1.5rem;bottom:calc(1.1rem + env(safe-area-inset-bottom));width:112px;height:112px;',
    '.touch-actions{position:absolute;bottom:calc(1.4rem + env(safe-area-inset-bottom));right:1rem;display:flex;gap:.55rem}',
    '.touch-actions button{min-width:60px;min-height:55px;',
    '.touch-actions button{min-width:52px}',
    '#desktop-hint{line-height:28px}',
    '#desktop-hint kbd{display:inline-block;vertical-align:baseline;line-height:1;padding:0 .35rem;border-width:1px}',
    'top:var(--hud-notice-top,22%)',
    'top:var(--hud-notice-top,24%)',
    'body.hud-corner #hud-resources{top:var(--hud-corner-resource-top)',
    'body.hud-corner #hud-equipment{top:var(--hud-corner-equipment-top)',
    'body.hud-corner .hud-objective{left:var(--hud-corner-objective-left);transform:none',
    'body:not(.hud-corner) #hud-resources,body:not(.hud-corner) #hud-equipment{left:',
    'body.hud-corner .hud-slot{min-width:max-content;min-height:0;flex:0 0 auto;padding:0}',
    'font-size:var(--hud-slot-size,12px);line-height:12px',
    'body.hud-corner .hud-carrier,body.hud-corner .hud-instruction{font-size:16px;line-height:20px;max-width:100%}',
    'body.hud-corner .hud-speed,body.hud-corner .hud-suit,body.hud-corner .hud-unit{font-size:16px;line-height:22px}',
    'body.hud-corner .hud-track{height:6px;margin:1px 0}',
    'body.hud-corner .hud-slot-key{font-size:10px;line-height:10px',
    'body.hud-corner .hud-slot-underline{margin-top:1px;height:2px}',
  ];
  for (const needle of needles) assert.ok(css.includes(needle), needle);
  assert.equal(css.includes('max-width:calc(100vw - 9.5rem)'), false);
  assert.ok(css.includes('body.playing #touch-controls{position:absolute;inset:0;overflow:hidden;pointer-events:none}'));
  assert.ok(css.includes('.touch-actions{left:0;top:0;right:0;bottom:0;max-width:none}'));
  assert.ok(css.includes('#hud{overflow:hidden}'));
  assert.ok(css.includes('#game{overflow:hidden}'));
  assert.ok(css.includes('#hud-loadout .loadout-presets button[aria-pressed=true]{border:2px solid var(--hud-ink)}'));
  assert.ok(css.includes('border:2px solid var(--hud-ink)'));
  assert.ok(css.includes('#hud-loadout input[type=checkbox]{appearance:none;width:44px;height:44px;min-height:44px;margin:0 8px 0 0;border:2px solid var(--hud-ink)'));
  assert.equal(HUD_METRICS.rootFont, 16);
  assert.equal(HUD_METRICS.safe, 24);
  assert.equal(HUD_METRICS.resourceWidth, 304);
  assert.equal(HUD_METRICS.equipmentWidth, 300);
  assert.equal(HUD_METRICS.desktopReserveFloor, 40);
  assert.equal(HUD_METRICS.touchReserve, 176);
  assert.equal(HUD_METRICS.joystickSize, 112);
  assert.equal(HUD_METRICS.joystickLeftRem, 1.5);
  assert.equal(HUD_METRICS.joystickBottomRem, 1.1);
  assert.equal(HUD_METRICS.touchButtonMinWidth, 60);
  assert.equal(HUD_METRICS.touchButtonMinWidthNarrow, 52);
  assert.equal(HUD_METRICS.touchButtonMinHeight, 55);
  assert.equal(HUD_METRICS.touchButtonGapRem, 0.55);
  assert.equal(HUD_METRICS.touchActionsRightRem, 1);
  assert.equal(HUD_METRICS.touchActionsBottomRem, 1.4);
  assert.equal(HUD_METRICS.touchActionsInsetRem, 9.5);
  assert.equal(HUD_METRICS.hintRowHeight, 28);
  assert.equal(HUD_METRICS.noticeTop, 0.22);
  assert.equal(HUD_METRICS.noticeTopNarrow, 0.24);
  assert.equal(remPixels(1.5), 24);
  assert.equal(remPixels(1.1), 17.6);
  assert.equal(remPixels(0.55), 8.8);
  assert.equal(remPixels(9.5), 152);
});

function remPixels(value) {
  return value * HUD_METRICS.rootFont;
}

test('touch landscapes and the narrow desktop hint stay apart', () => {
  const touch = [
    { width: 844, height: 390 },
    { width: 667, height: 375 },
    { width: 568, height: 320 },
    { width: 932, height: 430 },
    { width: 390, height: 780 },
    { width: 360, height: 640 },
  ];
  for (const viewport of touch) {
    const bands = assertGroupsClear(viewport, true, `touch ${viewport.width}x${viewport.height}`);
    if (viewport.width >= 568 && viewport.height <= 430) assert.equal(bands.corner, true);
  }
  for (let width = 568; width <= 932; width += 32) {
    for (let height = 320; height <= 430; height += 20) {
      assertGroupsClear({ width, height }, true, `touch sweep ${width}x${height}`);
    }
  }
  const narrow = assertGroupsClear({ width: 390, height: 780 }, false, 'desktop 390x780');
  assert.ok(narrow.hint);
  assert.equal(narrow.hint.height, 3 * HUD_METRICS.hintRowHeight);
  assert.equal(narrow.corner, false);
});

test('medium slot labels fit their container at every tested viewport', () => {
  assert.deepEqual(MEDIUM_SLOT_LABELS, ['DISC', 'CHAIN', 'G.L.', 'REPAIR', 'MED']);
  const characters = MEDIUM_SLOT_LABELS.reduce((sum, label) => sum + label.length, 0);
  assert.equal(characters, 22);
  for (const advance of [HUD_METRICS.slotAdvance16, HUD_METRICS.slotAdvance12, HUD_METRICS.slotAdvance10]) {
    const modeled = characters * advance + (MEDIUM_SLOT_LABELS.length - 1) * HUD_METRICS.slotGap;
    const summed = slotRowWidth(MEDIUM_SLOT_LABELS, advance, HUD_METRICS.slotGap);
    assert.ok(Math.abs(summed - modeled) < 0.05, `${summed} vs ${modeled}`);
  }
  const viewports = [
    [{ width: 1280, height: 720 }, false],
    [{ width: 1920, height: 1080 }, false],
    [{ width: 1024, height: 768 }, false],
    [{ width: 667, height: 375 }, false],
    [{ width: 390, height: 780 }, false],
    [{ width: 390, height: 720 }, false],
    [{ width: 844, height: 390 }, true],
    [{ width: 932, height: 430 }, true],
    [{ width: 667, height: 375 }, true],
    [{ width: 568, height: 320 }, true],
    [{ width: 390, height: 780 }, true],
    [{ width: 360, height: 640 }, true],
  ];
  for (const [viewport, coarse] of viewports) {
    const bands = layoutBands(viewport, { coarse });
    assertSlotRowFits(bands, `${coarse ? 'touch' : 'desktop'} ${viewport.width}x${viewport.height}`);
  }
  for (let width = 568; width <= 932; width += 32) {
    for (let height = 320; height <= 430; height += 20) {
      const bands = layoutBands({ width, height }, { coarse: true });
      assertSlotRowFits(bands, `touch sweep ${width}x${height}`);
    }
  }
});

test('touch landscape keeps HUD groups out of the aiming band', () => {
  const viewports = [
    { width: 844, height: 390 },
    { width: 932, height: 430 },
    { width: 667, height: 375 },
    { width: 568, height: 320 },
  ];
  for (const viewport of viewports) {
    const bands = assertGroupsClear(viewport, true, `aim ${viewport.width}x${viewport.height}`);
    assert.equal(bands.resource.y, 56);
    assert.equal(bands.corner, true);
    assert.equal(bands.sideBySide, false);
  }
  const wide = layoutBands({ width: 844, height: 390 }, { coarse: true });
  assert.equal(wide.resource.width, 304);
  assert.equal(wide.resource.height, wide.flow.resourceH);
  assert.equal(wide.equipment.width, 300);
  assert.equal(wide.equipment.height, wide.flow.equipmentH);
  assert.equal(wide.equipment.y, 69);
  assert.equal(wide.slotFontSize, 12);
  const phone = layoutBands({ width: 568, height: 320 }, { coarse: true });
  assert.equal(phone.tight, true);
  assert.equal(phone.resource.width, 192);
  assert.equal(phone.resource.height, phone.flow.resourceH);
  assert.equal(phone.equipment.width, 192);
  assert.equal(phone.equipment.height, phone.flow.equipmentH);
  assert.ok(phone.equipment.y >= phone.menu.y + phone.menu.height);
  assert.equal(phone.objective.width, HUD_METRICS.instructionMinWidth);
  assert.equal(phone.slotFontSize, 12);
  assert.equal(phone.cornerSplit, true);
  assert.equal(rectsOverlap(phone.resource, phone.joystick), false);
  assert.equal(rectsOverlap(phone.equipment, phone.joystick), false);
});

test('group rectangles follow the row stack and stay clear', () => {
  const wide = layoutBands({ width: 1280, height: 720 }, { coarse: false });
  assert.equal(wide.corner, false);
  assert.equal(wide.sideBySide, true);
  assert.equal(wide.bottomReserve, 40);
  assert.equal(wide.clock.y, 24);
  assert.equal(wide.clock.height, 90);
  assert.equal(wide.resource.height, wide.flow.resourceH);
  assert.equal(wide.equipment.height, wide.flow.equipmentH);
  assert.equal(wide.resource.y, 720 - HUD_METRICS.safe - wide.bottomReserve - wide.resource.height);
  assert.equal(wide.equipment.y, 720 - HUD_METRICS.safe - wide.bottomReserve - wide.equipment.height);
  const fullHd = layoutBands({ width: 1920, height: 1080 }, { coarse: false });
  assert.equal(fullHd.corner, false);
  assert.equal(fullHd.sideBySide, true);
  assert.equal(fullHd.bottomReserve, 40);
  assert.equal(fullHd.resource.height, fullHd.flow.resourceH);
  assert.equal(fullHd.resource.y, 1080 - HUD_METRICS.safe - fullHd.bottomReserve - fullHd.resource.height);
  const short = layoutBands({ width: 667, height: 375 }, { coarse: false });
  assert.equal(short.corner, false);
  assert.equal(short.tight, true);
  assert.equal(short.slim, true);
  assert.equal(short.hint, null);
  assert.equal(short.bottomReserve, 0);
  assert.equal(short.resource.height, short.flow.resourceH);
  assert.equal(short.equipment.height, short.flow.equipmentH);
  assert.equal(short.resource.y, 375 - HUD_METRICS.safe - short.resource.height);
  assert.equal(short.equipment.y, short.resource.y - short.stackGap - short.equipment.height);
  const portrait = layoutBands({ width: 390, height: 780 }, { coarse: true });
  assert.equal(portrait.corner, false);
  assert.equal(portrait.tight, false);
  assert.equal(portrait.slim, true);
  assert.equal(portrait.bottomReserve, 176);
  assert.equal(portrait.resource.height, portrait.flow.resourceH);
  assert.equal(portrait.equipment.height, portrait.flow.equipmentH);
  assert.equal(portrait.resource.y, 780 - HUD_METRICS.safe - portrait.bottomReserve - portrait.resource.height);
  assert.equal(portrait.equipment.y, portrait.resource.y - portrait.stackGap - portrait.equipment.height);
});

test('notification channels at full line count miss the instruments and the crosshair', () => {
  const cases = [
    [{ width: 1280, height: 720 }, false],
    [{ width: 1920, height: 1080 }, false],
    [{ width: 1024, height: 768 }, false],
    [{ width: 667, height: 375 }, false],
    [{ width: 390, height: 780 }, false],
    [{ width: 390, height: 780 }, true],
    [{ width: 844, height: 390 }, true],
    [{ width: 932, height: 430 }, true],
    [{ width: 667, height: 375 }, true],
    [{ width: 568, height: 320 }, true],
  ];
  const obstacles = ['wordmark', 'menu', 'clock', 'objective', 'resource', 'equipment', 'joystick', 'actions', 'hint'];
  for (const [viewport, coarse] of cases) {
    const bands = layoutBands(viewport, { coarse });
    const label = `${coarse ? 'touch' : 'desktop'} ${viewport.width}x${viewport.height}`;
    const notes = [bands.objectiveNote, bands.localResults, bands.refusal];
    for (const note of notes) {
      assert.equal(note.height, HUD_METRICS.noteLine, label);
      assert.equal(rectsOverlap(note, bands.crosshair), false, `${label} crosshair`);
      for (const key of obstacles) {
        if (!bands[key]) continue;
        assert.equal(rectsOverlap(note, bands[key]), false, `${label} ${key}`);
      }
      if (coarse && viewport.width > viewport.height) {
        const band = {
          x: 0,
          y: viewport.height * HUD_METRICS.aimBandTop,
          width: viewport.width,
          height: viewport.height * (HUD_METRICS.aimBandBottom - HUD_METRICS.aimBandTop),
        };
        if (rectsOverlap(note, band)) {
          assert.ok(note.y + note.height <= bands.crosshair.y + 0.05, `${label} note sits in the aim band`);
          assert.equal(rectsOverlap(note, bands.crosshair), false, `${label} note covers the crosshair`);
        }
      }
    }
    assert.equal(rectsOverlap(notes[0], notes[1]), false, label);
    assert.equal(rectsOverlap(notes[0], notes[2]), false, label);
    assert.equal(rectsOverlap(notes[1], notes[2]), false, label);
  }
  const phone = layoutBands({ width: 568, height: 320 }, { coarse: true });
  assert.equal(phone.resource.width, 192);
  assert.equal(phone.equipment.width, 192);
  assert.ok(phone.equipment.x + phone.equipment.width <= 568.5);
  assert.ok(phone.resource.x + phone.resource.width <= 568.5);
  assert.ok(Math.abs((phone.objective.x + phone.objective.width / 2) - 284) < 0.6);
  const css = readFileSync(new URL('../public/styles.css', import.meta.url), 'utf8');
  assert.equal(css.includes('#notice'), false);
  assert.ok(css.includes('max-width:calc((100vw - 184px) / 2)'));
  assert.ok(css.includes('top:var(--hud-notice-top,22%)'));
  assert.ok(css.includes('top:var(--hud-notice-top,24%)'));
  assert.equal(css.includes('backdrop-filter'), false);
});

test('the HUD draws objective, local-result and refusal lines from the frame', () => {
  const counter = createCountingDocument();
  const hud = createHud(counter.doc);
  const view = liveView();
  hud.render(view, {
    ...desktop,
    notifications: {
      objective: [{ id: 'a', text: 'Run started' }],
      localResult: [{ id: 'b', text: 'Target destroyed' }, { id: 'c', text: 'Target destroyed' }],
      refusal: [{ id: 'd', text: 'Disc launcher: out of ammunition' }],
      recovery: [{ id: 'e', text: 'Healing interrupted: firing' }],
      hit: false,
    },
  });
  assert.equal(hud.nodes.objectiveNote.hidden, false);
  assert.equal(hud.nodes.objectiveNoteText.textContent, 'Run started');
  assert.equal(hud.nodes.localResults.hidden, false);
  assert.equal(hud.nodes.localResultText[0].textContent, 'Target destroyed');
  assert.equal(hud.nodes.localResultText[1].textContent, 'Target destroyed');
  assert.equal(hud.nodes.refusal.hidden, false);
  assert.equal(hud.nodes.refusalText.textContent, 'Disc launcher: out of ammunition');
  assert.equal(hud.nodes.recoveryText.textContent, 'Healing interrupted: firing');
  assert.equal(hud.nodes.objectiveNote.className.includes('hud-note'), true);
  const backing = hud.nodes.objectiveNote.children.find((child) => child.className.includes('hud-badge-backing'));
  assert.ok(backing);
  counter.reset();
  hud.render(view, { ...desktop });
  assert.equal(hud.nodes.objectiveNote.hidden, true);
  assert.equal(hud.nodes.localResults.hidden, true);
  assert.equal(hud.nodes.refusal.hidden, true);
  assert.equal(counter.writes().some((write) => write.startsWith('replace:')), false);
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

test('HUD scale and text size extremes do not intersect at the mandated viewports', () => {
  const cases = [
    [{ width: 1280, height: 720 }, false],
    [{ width: 1920, height: 1080 }, false],
    [{ width: 1024, height: 768 }, false],
    [{ width: 667, height: 375 }, false],
    [{ width: 390, height: 780 }, false],
    [{ width: 390, height: 780 }, true],
    [{ width: 844, height: 390 }, true],
    [{ width: 932, height: 430 }, true],
    [{ width: 667, height: 375 }, true],
    [{ width: 568, height: 320 }, true],
  ];
  const keys = ['wordmark', 'menu', 'clock', 'objective', 'resource', 'equipment', 'hint', 'joystick', 'actions', 'crosshair', 'objectiveNote', 'localResults', 'refusal'];
  const extremes = [
    { hudScale: PREFERENCE_RANGES.hudScale.min, textScale: PREFERENCE_RANGES.textScale.min, safeInset: PREFERENCE_RANGES.safeInset.min },
    { hudScale: PREFERENCE_RANGES.hudScale.max, textScale: PREFERENCE_RANGES.textScale.max, safeInset: PREFERENCE_RANGES.safeInset.min },
    { hudScale: PREFERENCE_RANGES.hudScale.min, textScale: PREFERENCE_RANGES.textScale.max, safeInset: PREFERENCE_RANGES.safeInset.max },
    { hudScale: PREFERENCE_RANGES.hudScale.max, textScale: PREFERENCE_RANGES.textScale.min, safeInset: PREFERENCE_RANGES.safeInset.max },
  ];
  assert.equal(PREFERENCE_RANGES.hudScale.min, 0.94);
  assert.equal(PREFERENCE_RANGES.hudScale.max, 1.5);
  assert.equal(PREFERENCE_RANGES.textScale.min, 0.85);
  assert.equal(PREFERENCE_RANGES.textScale.max, 2);
  assert.equal(PREFERENCE_RANGES.safeInset.max, 12);
  for (const [viewport, coarse] of cases) {
    for (const extreme of extremes) {
      const bands = layoutBands(viewport, { coarse, ...extreme });
      const label = `${coarse ? 'touch' : 'desktop'} ${viewport.width}x${viewport.height} scale ${extreme.hudScale} text ${extreme.textScale} inset ${extreme.safeInset}`;
      for (let i = 0; i < keys.length; i += 1) {
        for (let j = i + 1; j < keys.length; j += 1) {
          if (!bands[keys[i]] || !bands[keys[j]]) continue;
          assert.equal(rectsOverlap(bands[keys[i]], bands[keys[j]]), false, `${label} ${keys[i]} ${keys[j]}`);
        }
      }
      const row = slotRowWidth(MEDIUM_SLOT_LABELS, bands.slotAdvance, HUD_METRICS.slotGap);
      assert.ok(row <= bands.equipment.width + 0.01, `${label} slot row ${row} > ${bands.equipment.width}`);
    }
  }
  const identity = layoutBands({ width: 1280, height: 720 }, { coarse: false, hudScale: 1, textScale: 1, safeInset: 0 });
  const untouched = layoutBands({ width: 1280, height: 720 }, { coarse: false });
  assert.equal(identity.resource.y, untouched.resource.y);
  assert.equal(identity.resource.y, 720 - HUD_METRICS.safe - identity.bottomReserve - identity.resource.height);
  assert.equal(identity.clock.y, 24);
  const shrunk = projectHud(null, {
    viewport: { width: 1280, height: 720 },
    coarse: false,
    hudScale: PREFERENCE_RANGES.hudScale.min,
    textScale: PREFERENCE_RANGES.textScale.min,
    safeInset: 0,
  });
  const full = projectHud(null, { viewport: { width: 1280, height: 720 }, coarse: false });
  assert.ok(shrunk.resourceWidth < full.resourceWidth);
  assert.equal(full.resourceWidth, 304);
});

test('station prompt and its meters miss the HUD and the crosshair', () => {
  const cases = [
    [{ width: 1280, height: 720 }, false],
    [{ width: 1920, height: 1080 }, false],
    [{ width: 1024, height: 768 }, false],
    [{ width: 667, height: 375 }, false],
    [{ width: 390, height: 780 }, false],
    [{ width: 390, height: 780 }, true],
    [{ width: 844, height: 390 }, true],
    [{ width: 932, height: 430 }, true],
    [{ width: 667, height: 375 }, true],
    [{ width: 568, height: 320 }, true],
  ];
  const keys = ['wordmark', 'menu', 'clock', 'objective', 'resource', 'equipment', 'hint', 'joystick', 'actions', 'crosshair', 'notice', 'objectiveNote', 'localResults', 'refusal'];
  const extremes = [
    { hudScale: 1, textScale: 1, safeInset: 0 },
    { hudScale: PREFERENCE_RANGES.hudScale.min, textScale: PREFERENCE_RANGES.textScale.min, safeInset: 0 },
    { hudScale: PREFERENCE_RANGES.hudScale.max, textScale: PREFERENCE_RANGES.textScale.max, safeInset: PREFERENCE_RANGES.safeInset.max },
    { hudScale: PREFERENCE_RANGES.hudScale.min, textScale: PREFERENCE_RANGES.textScale.max, safeInset: PREFERENCE_RANGES.safeInset.max },
    { hudScale: PREFERENCE_RANGES.hudScale.max, textScale: PREFERENCE_RANGES.textScale.min, safeInset: PREFERENCE_RANGES.safeInset.min },
  ];
  const meters = ['supplyMeter', 'refitMeter', 'repairMeter'];
  for (const [viewport, coarse] of cases) {
    for (const extreme of extremes) {
      const bands = layoutBands(viewport, { coarse, ...extreme });
      const label = `${coarse ? 'touch' : 'desktop'} ${viewport.width}x${viewport.height} scale ${extreme.hudScale} text ${extreme.textScale} inset ${extreme.safeInset}`;
      assert.ok(bands.station, label);
      for (const key of keys) {
        if (!bands[key]) continue;
        assert.equal(rectsOverlap(bands.station, bands[key]), false, `${label} station ${key}`);
        for (const meter of meters) {
          assert.equal(rectsOverlap(bands[meter], bands[key]), false, `${label} ${meter} ${key}`);
        }
      }
      assert.equal(rectsOverlap(bands.supplyMeter, bands.refitMeter), false, label);
      assert.equal(rectsOverlap(bands.supplyMeter, bands.repairMeter), false, label);
      assert.equal(rectsOverlap(bands.refitMeter, bands.repairMeter), false, label);
    }
  }
  assert.equal(layoutBands({ width: 1280, height: 720 }).resource.height, layoutBands({ width: 1280, height: 720 }).flow.resourceH);
});

test('touch Refit and the station prompt keep a readable box at the reviewed viewports', () => {
  const cases = [
    [{ width: 390, height: 780 }, true],
    [{ width: 844, height: 390 }, true],
    [{ width: 932, height: 430 }, true],
    [{ width: 568, height: 320 }, true],
    [{ width: 1280, height: 720 }, false],
    [{ width: 1920, height: 1080 }, false],
    [{ width: 667, height: 375 }, false],
  ];
  const groups = ['wordmark', 'menu', 'clock', 'objective', 'resource', 'equipment', 'hint', 'joystick', 'actions', 'crosshair', 'notice', 'objectiveNote', 'localResults', 'refusal'];
  for (const [viewport, coarse] of cases) {
    const bands = layoutBands(viewport, { coarse });
    const label = `${coarse ? 'touch' : 'desktop'} ${viewport.width}x${viewport.height}`;
    assert.ok(bands.station, label);
    assert.ok(bands.station.width >= 200, `${label} station ${bands.station.width}`);
    for (const key of groups) {
      if (!bands[key]) continue;
      assert.equal(rectsOverlap(bands.station, bands[key]), false, `${label} station ${key}`);
    }
    if (bands.station.compact) {
      assert.equal(bands.stationLabels.length, 0, label);
      assert.equal(rectsOverlap(bands.stationLineBox, bands.supplyMeter), false, `${label} line`);
      assert.equal(rectsOverlap(bands.stationLineBox, bands.refitMeter), false, `${label} line`);
      assert.equal(rectsOverlap(bands.stationLineBox, bands.repairMeter), false, `${label} line`);
    } else {
      assert.equal(bands.stationLabels.length, 3, label);
      for (const meterLabel of bands.stationLabels) {
        assert.ok(meterLabel.width + 0.01 >= meterLabel.min, `${label} ${meterLabel.text} ${meterLabel.width}`);
        assert.equal(rectsOverlap(meterLabel, bands.stationLineBox), false, `${label} ${meterLabel.text}`);
      }
      assert.equal(rectsOverlap(bands.stationLabels[0], bands.stationLabels[1]), false, label);
      assert.equal(rectsOverlap(bands.stationLabels[0], bands.stationLabels[2]), false, label);
      assert.equal(rectsOverlap(bands.stationLabels[1], bands.stationLabels[2]), false, label);
    }
    assert.equal(rectsOverlap(bands.supplyMeter, bands.refitMeter), false, label);
    assert.equal(rectsOverlap(bands.supplyMeter, bands.repairMeter), false, label);
    assert.equal(rectsOverlap(bands.refitMeter, bands.repairMeter), false, label);
    if (coarse) {
      const aim = {
        x: 0,
        y: viewport.height * HUD_METRICS.aimBandTop,
        width: viewport.width,
        height: viewport.height * (HUD_METRICS.aimBandBottom - HUD_METRICS.aimBandTop),
      };
      assert.equal(rectsOverlap(bands.station, aim), false, `${label} aim`);
      assert.ok(bands.refit, `${label} refit`);
      assert.ok(bands.refit.width >= 44 && bands.refit.height >= 44, label);
      assert.equal(bands.touchButtons.length, 6, label);
      const blocked = groups.map((key) => [key, bands[key]]).concat([['station', bands.station]]);
      for (const button of bands.touchButtons) blocked.push([button.id, button]);
      for (const [key, rect] of blocked) {
        if (!rect) continue;
        assert.equal(rectsOverlap(bands.refit, rect), false, `${label} refit ${key}`);
      }
    } else {
      assert.equal(bands.refit, null, label);
    }
  }
  const desktop = layoutBands({ width: 1280, height: 720 });
  assert.equal(desktop.resource.y, 720 - HUD_METRICS.safe - desktop.bottomReserve - desktop.resource.height);
});

test('the pressed preset reads selected and is not colour alone', () => {
  const counter = createCountingDocument();
  const hud = createHud(counter.doc);
  const book = createPresetBook({ getItem() { return null; }, setItem() {} });
  hud.syncEditor(editorView(createPlayer('light'), book));
  const buttons = [];
  const walk = (node) => {
    if (!node) return;
    if (node.tagName === 'BUTTON' && node.getAttribute('aria-pressed') != null) buttons.push(node);
    for (const child of node.children || []) walk(child);
  };
  walk(counter.doc.body);
  const pressed = buttons.filter((button) => button.getAttribute('aria-pressed') === 'true');
  assert.equal(pressed.length, 1);
  assert.equal(pressed[0].textContent, 'Light selected');
});

/**
 * Border box the stacked stylesheet paints.
 * The suit row's baseline strut is 33px until the row is fixed at 28px.
 * A locked `height: var(--hud-compact-resource)` keeps the border box on the model.
 */
function stackedResourceBorder(css, bands) {
  const suitLocked = /body\.hud-stacked #hud-resources \.hud-suit-row\{[^}]*height:28px/.test(css)
    && /body\.hud-stacked #hud-resources \.hud-suit-row\{[^}]*align-items:center/.test(css);
  const suitHidden = bands.tight && /body\.hud-tight \.hud-suit-row\{[^}]*display:none/.test(css);
  const suit = suitHidden ? 0 : (suitLocked ? 28 : 33);
  const content = suit + 20 + 10 + 20 + 10;
  const boxLocked = /body\.hud-stacked #hud-resources\{[^}]*height:var\(--hud-compact-resource\)/.test(css);
  return boxLocked ? bands.resource.height : content;
}

function paintedStack(viewport, bands, css) {
  const safe = HUD_METRICS.safe;
  const reserve = bands.bottomReserve;
  const declared = bands.resource.height;
  const borderH = stackedResourceBorder(css, bands);
  const resourceBottom = viewport.height - safe - reserve;
  const equipmentBottom = viewport.height - safe - reserve - declared - bands.stackGap;
  return {
    resource: {
      x: bands.resource.x,
      y: resourceBottom - borderH,
      width: bands.resource.width,
      height: borderH,
    },
    equipment: {
      x: bands.equipment.x,
      y: equipmentBottom - bands.equipment.height,
      width: bands.equipment.width,
      height: bands.equipment.height,
    },
  };
}

test('stacked equipment and resources keep at least 2px, and a 1px intersection fails', () => {
  const equipment = { x: 24, y: 448, width: 342, height: 40 };
  const overlap = { x: 24, y: 487, width: 342, height: 93 };
  assert.equal(equipment.y + equipment.height, 488);
  assert.equal(rectsOverlap(equipment, overlap), true);
  assert.equal(verticalSeparation(equipment, overlap), -1);
  assert.equal(separatedBy(equipment, overlap, 2), false);
  const touching = { x: 24, y: 488, width: 342, height: 88 };
  assert.equal(rectsOverlap(equipment, touching), false);
  assert.equal(separatedBy(equipment, touching, 2), false);
  const clear = { x: 24, y: 490, width: 342, height: 88 };
  assert.equal(separatedBy(equipment, clear, 2), true);

  const css = readFileSync(new URL('../public/styles.css', import.meta.url), 'utf8');
  const stacked = [
    [{ width: 390, height: 780 }, true],
    [{ width: 360, height: 640 }, true],
    [{ width: 390, height: 780 }, false],
    [{ width: 390, height: 720 }, false],
    [{ width: 667, height: 375 }, false],
  ];
  for (const [viewport, coarse] of stacked) {
    const bands = layoutBands(viewport, { coarse });
    assert.equal(bands.corner, false);
    assert.equal(bands.sideBySide, false);
    const painted = paintedStack(viewport, bands, css);
    const label = `${coarse ? 'touch' : 'desktop'} ${viewport.width}x${viewport.height}`;
    assert.equal(separatedBy(painted.equipment, painted.resource, 2), true, label);
    assert.ok(verticalSeparation(painted.equipment, painted.resource) >= 2, label);
  }
  const phone = paintedStack({ width: 390, height: 780 }, layoutBands({ width: 390, height: 780 }, { coarse: true }), css);
  assert.ok(phone.resource.y - (phone.equipment.y + phone.equipment.height) >= 2);
});

test('the medkit count is visible at every verified viewport', () => {
  const css = readFileSync(new URL('../public/styles.css', import.meta.url), 'utf8');
  const hides = css.split('}').some((rule) => rule.includes('.hud-medkit') && /display\s*:\s*none/.test(rule));
  assert.equal(hides, false);
  assert.ok(css.includes('body.hud-corner .hud-medkit{display:block'));
  assert.ok(css.includes('body.hud-stacked.hud-stack-slim .hud-medkit'));
  const cases = [
    [{ width: 1280, height: 720 }, false],
    [{ width: 1920, height: 1080 }, false],
    [{ width: 1024, height: 768 }, false],
    [{ width: 667, height: 375 }, false],
    [{ width: 390, height: 780 }, false],
    [{ width: 390, height: 720 }, false],
    [{ width: 844, height: 390 }, true],
    [{ width: 932, height: 430 }, true],
    [{ width: 667, height: 375 }, true],
    [{ width: 568, height: 320 }, true],
    [{ width: 390, height: 780 }, true],
    [{ width: 360, height: 640 }, true],
  ];
  const counter = createCountingDocument();
  const hud = createHud(counter.doc);
  const view = liveView();
  const count = view.equipment.medkit.count;
  assert.equal(count, 1);
  for (const [viewport, coarse] of cases) {
    const bands = layoutBands(viewport, { coarse });
    hud.render(view, { viewport, coarse, exclusive: false });
    const text = hud.nodes.medkit.textContent;
    const label = `${coarse ? 'touch' : 'desktop'} ${viewport.width}x${viewport.height}`;
    assert.equal(hud.nodes.medkit.hidden, false, label);
    assert.match(text, new RegExp(`(?:MEDKIT|MED) ${count}\\b`), label);
    if (bands.slim || bands.tight || bands.corner) assert.match(text, /^MED \d/, label);
    else assert.match(text, /^MEDKIT \d/, label);
  }
});

function groupClear(bands) {
  const keys = ['wordmark', 'menu', 'clock', 'objective', 'resource', 'equipment', 'hint', 'joystick', 'actions', 'crosshair', 'objectiveNote', 'localResults', 'refusal', 'notice', 'station', 'refit'];
  for (let i = 0; i < keys.length; i += 1) {
    for (let j = i + 1; j < keys.length; j += 1) {
      if (!bands[keys[i]] || !bands[keys[j]]) continue;
      if (rectsOverlap(bands[keys[i]], bands[keys[j]])) return `${keys[i]} ${keys[j]}`;
    }
  }
  if (bands.equipment) {
    const row = slotRowWidth(MEDIUM_SLOT_LABELS, bands.slotAdvance, HUD_METRICS.slotGap);
    if (row > bands.equipment.width + 0.01) return `slots ${row}`;
  }
  const lines = bands.textLines || [];
  for (let i = 0; i < lines.length; i += 1) {
    for (let j = i + 1; j < lines.length; j += 1) {
      if (rectsOverlap(lines[i], lines[j])) return `text ${lines[i].id} ${lines[j].id}`;
    }
  }
  return '';
}

test('UI-10 bars, header order, scale clamp, refit, death view, dialogs and icon', () => {
  const css = readFileSync(new URL('../public/styles.css', import.meta.url), 'utf8');
  const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  const main = readFileSync(new URL('../public/main.js', import.meta.url), 'utf8');
  const exporter = readFileSync(new URL('../tools/export-standalone.mjs', import.meta.url), 'utf8');
  const touch = [
    { width: 844, height: 390 },
    { width: 932, height: 430 },
    { width: 568, height: 320 },
    { width: 390, height: 780 },
  ];
  for (const viewport of touch.concat([{ width: 3440, height: 1440 }, { width: 1024, height: 768 }, { width: 1920, height: 1080 }])) {
    const bands = layoutBands(viewport, { coarse: viewport.height < viewport.width && viewport.height <= 430 });
    const tracks = bands.flow.resourceRows.filter((row) => row.id.startsWith('track'));
    assert.equal(tracks.length, 2, `${viewport.width} tracks`);
    for (const track of tracks) assert.ok(track.h >= 3, `${viewport.width} ${track.id} ${track.h}`);
  }
  assert.ok(css.includes('body.hud-stacked.hud-tight #hud-resources .hud-track,body.hud-corner #hud-resources .hud-track{display:block;height:3px;margin:0}'));
  assert.ok(css.includes('body.hud-stacked:not(.hud-tight) #hud-resources .hud-track{height:3px;margin:0}'));
  assert.equal(css.includes('body.hud-corner #hud-resources .hud-track{display:none}'), false);

  function winningOrder(className) {
    const tokens = new Set(['body', '.hud-corner', '#hud-equipment', '.hud-equipment-header', className]);
    let best = null;
    const re = /([^{}]+)\{([^{}]+)\}/g;
    let match;
    while ((match = re.exec(css))) {
      const body = match[2];
      const order = body.match(/order\s*:\s*(\d+)/);
      if (!order) continue;
      for (const part of match[1].split(',')) {
        const ids = part.match(/#[\w-]+/g) || [];
        const classes = part.match(/\.[\w-]+/g) || [];
        const tags = [...part.matchAll(/(?:^|[\s>+~])([a-z]+)/g)].map((item) => item[1]);
        if (!ids.every((id) => tokens.has(id))) continue;
        if (!classes.every((cls) => tokens.has(cls))) continue;
        if (!tags.every((tag) => tokens.has(tag))) continue;
        const score = ids.length * 100 + classes.length * 10 + tags.length;
        if (!best || score > best.score || (score === best.score && match.index > best.index)) {
          best = { score, index: match.index, value: Number(order[1]) };
        }
      }
    }
    return best && best.value;
  }
  const nameOrder = winningOrder('.hud-selected-name');
  const countOrder = winningOrder('.hud-resource-value');
  const readyOrder = winningOrder('.hud-readiness');
  const medkitOrder = winningOrder('.hud-medkit');
  assert.ok(nameOrder < countOrder, `name ${nameOrder} count ${countOrder}`);
  assert.ok(countOrder < readyOrder, `count ${countOrder} ready ${readyOrder}`);
  assert.ok(readyOrder < medkitOrder, `ready ${readyOrder} medkit ${medkitOrder}`);

  for (const viewport of [{ width: 3440, height: 1440 }, { width: 1920, height: 1080 }]) {
    const bands = layoutBands(viewport, { coarse: false, hudScale: 1.5, textScale: 1, safeInset: 0 });
    const hit = groupClear(bands);
    assert.equal(hit, '', `${viewport.width} ${hit}`);
    assert.equal(bands.requestedHudScale, 1.5);
    assert.ok(bands.effectiveHudScale <= 1.5 + 1e-6);
    assert.ok(bands.effectiveHudScale + 1e-6 >= 1);
    if (bands.effectiveHudScale + 0.005 < 1.5) {
      assert.match(formatScaleLabel(bands.requestedHudScale, bands.effectiveHudScale), /limited to \d+% on this screen/);
    }
  }
  const phone = layoutBands({ width: 390, height: 780 }, { coarse: true, hudScale: 1, textScale: 2, safeInset: 0 });
  assert.equal(phone.requestedTextScale, 2);
  assert.ok(phone.effectiveTextScale <= 2 + 1e-6);
  assert.equal(groupClear(phone), '');
  if (phone.effectiveTextScale + 0.005 < 2) {
    assert.match(formatScaleLabel(2, phone.effectiveTextScale), /limited to \d+% on this screen/);
  }
  const kept = layoutBands({ width: 390, height: 780 }, { coarse: true, hudScale: 1.5, textScale: 2 });
  assert.equal(kept.requestedHudScale, 1.5);
  assert.equal(kept.requestedTextScale, 2);
  assert.equal(formatScaleLabel(1.5, 1.15), '150% (limited to 115% on this screen)');
  assert.equal(formatScaleLabel(1, 1), '100%');

  for (const viewport of touch) {
    const bands = layoutBands(viewport, { coarse: true });
    const label = `${viewport.width}x${viewport.height}`;
    assert.ok(bands.refit, label);
    const right = bands.actions.x + bands.actions.width;
    assert.ok(Math.abs(bands.refit.x + bands.refit.width - right) < 1.5, `${label} refit x`);
    assert.ok(bands.refit.y + bands.refit.height <= bands.actions.y + 0.01, `${label} refit below`);
    const gap = bands.actions.y - (bands.refit.y + bands.refit.height);
    assert.ok(gap >= -0.01 && gap < 12, `${label} gap ${gap}`);
    const blocked = ['wordmark', 'menu', 'clock', 'objective', 'resource', 'equipment', 'hint', 'joystick', 'actions', 'crosshair', 'objectiveNote', 'localResults', 'refusal', 'notice', 'station'];
    for (const key of blocked) {
      if (!bands[key]) continue;
      assert.equal(rectsOverlap(bands.refit, bands[key]), false, `${label} refit ${key}`);
    }
    for (const button of bands.touchButtons || []) {
      assert.equal(rectsOverlap(bands.refit, button), false, `${label} refit ${button.id}`);
    }
  }
  assert.match(readFileSync(new URL('../public/ui/hud.js', import.meta.url), 'utf8'), /writeHidden\(refitButton, !projected\.coarse \|\| projected\.stationMetersHidden\)/);

  assert.deepEqual(failedViewEye({ x: 4, y: 1, z: -2 }, 3, 0.5), { x: 4, y: 3.5, z: -2 });
  assert.deepEqual(failedViewEye({ x: 4, y: 8, z: -2 }, 3, 0.5), { x: 4, y: 8, z: -2 });
  assert.match(main, /function failAttempt\(\)\{[\s\S]*?retireEffects\(\)/);
  assert.match(main, /failedViewEye\(/);
  assert.match(main, /function retireEffects\(\)/);

  const full = composeFieldCopy({
    rejectionReason: 'full',
    energyFunded: false,
    stationLine: 'Stop equipment use',
    stationReason: 'activity',
    objectiveNotes: ['Low energy', 'Low energy'],
    lowEnergyFlag: true,
    releaseText: 'Release to recharge',
    readiness: 'Already full',
  });
  assert.equal(full.readiness, 'Already full');
  assert.equal(full.stationLine, '');
  assert.deepEqual(full.objectiveNotes, []);
  assert.equal(full.lowEnergyFlag, false);
  assert.equal(full.releaseText, '');
  const starved = composeFieldCopy({
    rejectionReason: '',
    energyFunded: false,
    stationLine: 'Stop equipment use',
    stationReason: 'activity',
    objectiveNotes: ['Low energy'],
    lowEnergyFlag: true,
    releaseText: '',
    readiness: 'NO ENERGY',
  });
  assert.equal(starved.stationLine, 'Stop equipment use');
  assert.equal(starved.readiness, 'NO ENERGY');
  assert.deepEqual(starved.objectiveNotes, []);
  assert.equal(starved.lowEnergyFlag, false);
  const skiing = composeFieldCopy({
    rejectionReason: '',
    energyFunded: true,
    stationLine: 'Stop equipment use',
    stationReason: 'activity',
    objectiveNotes: [],
    lowEnergyFlag: false,
    releaseText: '',
    readiness: 'READY',
  });
  assert.equal(skiing.stationLine, 'Stop equipment use');

  assert.match(html, /<link rel="icon" href="data:image\/svg\+xml,/);
  assert.equal(html.includes('favicon.ico'), false);
  assert.match(exporter, /readFile\(path\.join\(publicRoot, 'index\.html'\)/);
  assert.equal(exporter.includes('rel="icon"'), false);
  assert.match(css, /body\.dialog-over-menu #menu\{visibility:hidden\}/);
  assert.match(css, /#hud-settings-panel,#hud-loadout-panel\{background:rgb\(var\(--hud-backing-ink\)\)\}/);
  assert.match(main, /function syncMenuVeil\(\)/);
  assert.match(main, /dialog-over-menu/);
});

test('large screens reach the requested HUD scale when the groups fit', () => {
  const floors = [
    [{ width: 3440, height: 1440 }, { hudScale: 1.5, textScale: 1 }, (bands) => {
      assert.equal(bands.effectiveHudScale, 1.5);
      assert.equal(bands.effectiveTextScale, 1);
    }],
    [{ width: 3440, height: 1440 }, { hudScale: 1.5, textScale: 2 }, (bands) => {
      assert.ok(bands.effectiveHudScale + 1e-9 >= 1.5 * 0.95, bands.effectiveHudScale);
      assert.ok(bands.effectiveTextScale + 1e-9 >= 2 * 0.95, bands.effectiveTextScale);
    }],
    [{ width: 1920, height: 1080 }, { hudScale: 1.5, textScale: 1 }, (bands) => {
      assert.ok(bands.effectiveHudScale + 1e-9 >= 1.4, bands.effectiveHudScale);
    }],
    [{ width: 2560, height: 1440 }, { hudScale: 1.5, textScale: 1 }, (bands) => {
      assert.ok(bands.effectiveHudScale + 1e-9 >= 1.5, bands.effectiveHudScale);
    }],
  ];
  for (const [viewport, options, check] of floors) {
    const bands = layoutBands(viewport, { coarse: false, safeInset: 0, ...options });
    const label = `${viewport.width}x${viewport.height} ${options.hudScale}/${options.textScale}`;
    assert.equal(groupClear(bands), '', `${label} ${groupClear(bands)}`);
    check(bands);
  }
  const phone = layoutBands({ width: 390, height: 780 }, { coarse: true, hudScale: 1.5, textScale: 2, safeInset: 0 });
  assert.ok(phone.effectiveHudScale < 1.5, phone.effectiveHudScale);
  assert.ok(phone.effectiveTextScale < 2, phone.effectiveTextScale);
  assert.equal(groupClear(phone), '');
});

test('station strip fits the destroyed sentence at the touch viewports', () => {
  const css = readFileSync(new URL('../public/styles.css', import.meta.url), 'utf8');
  assert.equal(STATION_PROMPT, 'Station destroyed — Repair required');
  assert.equal(/#hud-station-line\{[^}]*text-overflow:ellipsis/.test(css), false);
  assert.match(css, /#hud-station\.is-compact\.is-wrapped #hud-station-line\{line-height:12px\}/);
  for (const viewport of [
    { width: 568, height: 320 },
    { width: 844, height: 390 },
    { width: 932, height: 430 },
    { width: 390, height: 780 },
  ]) {
    for (const drill of [false, true]) {
      const bands = layoutBands(viewport, { coarse: true, drill });
      const label = `${viewport.width}x${viewport.height} drill ${drill}`;
      const box = bands.stationLineBox;
      assert.ok(box, label);
      const lines = stationPromptLines(box.width, 12);
      const unit = bands.station.compact && bands.station.wrapped ? 12 : 14;
      assert.ok(lines.length >= 1 && lines.length <= 2, `${label} lines ${lines.length}`);
      assert.equal(lines.join(' '), STATION_PROMPT, label);
      for (const line of lines) {
        assert.ok(equipmentLabelInk(line, 12) <= box.width + 0.01, `${label} ${line}`);
      }
      assert.ok(box.height + 0.01 >= lines.length * unit, `${label} ${box.height} < ${lines.length * unit}`);
    }
  }
});

test('loadout editor controls stay at least 44px and scroll instead of clipping', () => {
  for (const viewport of [{ width: 390, height: 780 }, { width: 568, height: 320 }]) {
    const layout = editorLayout(viewport);
    assert.equal(layout.scrollable, true, `${viewport.width} scrolls`);
    assert.ok(layout.controls.length >= 8);
    for (const control of layout.controls) {
      assert.ok(control.height >= 44, control.id);
      assert.ok(control.width >= 44, control.id);
      assert.ok(control.x >= 0, control.id);
      assert.ok(control.x + control.width <= layout.width + 0.01, `${control.id} clips`);
    }
  }
});

test('the spawn-preparation hint hides the station meters and the touch Refit button', async () => {
  const { inSpawnPreparation } = await import('../public/stations.js');
  const { stationPrompt } = await import('../public/ui/loadouts.js');
  const { game, player } = fresh();
  step(game, player, still());
  const station = stationPrompt(game, player, still(), { prepare: inSpawnPreparation(game, player), loadoutLabel: '' });
  assert.equal(station.reason, 'spawn_prepare');
  const view = adaptState(game, player, still());
  const touch = projectHud(view, { ...desktop, viewport: { width: 390, height: 780 }, coarse: true, station });
  assert.equal(touch.stationHidden, false);
  assert.equal(touch.stationMetersHidden, true);
  const bay = projectHud(view, { ...desktop, coarse: true, station: { ...station, meters: undefined } });
  assert.equal(bay.stationMetersHidden, false);
});
