import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PREFERENCE_KEY,
  PREFERENCE_RANGES,
  applyPreferences,
  badgeOpacity,
  badgePercent,
  createPreferences,
  cssVariables,
  defaultPreferences,
  foregroundUntouched,
  liveBacking,
  loadPreferences,
  savePreferences,
  sanitizePreferences,
} from '../public/ui/preferences.js';
import { fresh, step, still } from './fixtures/ui-fixtures.mjs';

function memory(initial = {}) {
  const data = { ...initial };
  return {
    getItem(key) { return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null; },
    setItem(key, value) { data[key] = String(value); },
    data,
  };
}

function throwingStore() {
  return {
    getItem() { throw new Error('storage blocked'); },
    setItem() { throw new Error('storage blocked'); },
  };
}

function fakeDocument() {
  const props = new Map();
  const classes = new Set();
  const cross = new Set();
  return {
    props,
    classes,
    cross,
    documentElement: {
      style: {
        setProperty(name, value) { props.set(name, value); },
        removeProperty(name) { props.delete(name); },
        getPropertyValue(name) { return props.has(name) ? props.get(name) : ''; },
      },
    },
    body: {
      classList: {
        toggle(name, on) { if (on) classes.add(name); else classes.delete(name); },
        contains(name) { return classes.has(name); },
      },
    },
    getElementById(id) {
      if (id !== 'crosshair') return null;
      return {
        classList: {
          remove(...names) { for (const name of names) cross.delete(name); },
          add(name) { cross.add(name); },
        },
      };
    },
  };
}

function snap(player, game) {
  return {
    position: { x: player.position.x, y: player.position.y, z: player.position.z },
    velocity: { x: player.velocity.x, y: player.velocity.y, z: player.velocity.z },
    hp: player.hp,
    energy: player.energy,
    ammo: JSON.parse(JSON.stringify(player.ammo)),
    medkits: player.medkits,
    alive: player.alive,
    phase: game.phase,
    tick: game.tick,
    elapsed: game.elapsed,
    hits: game.hits,
  };
}

test('missing storage, storage that throws, malformed JSON, an outdated version and out-of-range values fall back safely and never throw', () => {
  const defaults = defaultPreferences();
  assert.deepEqual(loadPreferences(null), { values: defaults, source: 'missing' });
  assert.deepEqual(loadPreferences(undefined), { values: defaults, source: 'missing' });
  assert.doesNotThrow(() => loadPreferences(throwingStore()));
  assert.equal(loadPreferences(throwingStore()).source, 'threw');
  assert.deepEqual(loadPreferences(throwingStore()).values, defaults);

  const broken = memory({ [PREFERENCE_KEY]: '{not json' });
  assert.doesNotThrow(() => loadPreferences(broken));
  assert.equal(loadPreferences(broken).source, 'malformed');
  assert.deepEqual(loadPreferences(broken).values, defaults);

  const old = memory({
    [PREFERENCE_KEY]: JSON.stringify({ version: 0, hudOpacity: 0.05, volume: 0.1, palette: 'high' }),
  });
  const outdated = loadPreferences(old);
  assert.equal(outdated.source, 'outdated');
  assert.deepEqual(outdated.values, defaults);

  const wild = memory({
    [PREFERENCE_KEY]: JSON.stringify({
      version: 1,
      hudScale: 4,
      textScale: -1,
      safeInset: 40.6,
      hudOpacity: 9,
      palette: 'neon',
      reticle: 'square',
      reducedMotion: 'yes',
      reducedFlash: 1,
      audioEnabled: 'on',
      volume: 8,
      extra: 'drop me',
    }),
  });
  const ranged = loadPreferences(wild);
  assert.equal(ranged.source, 'storage');
  assert.equal(ranged.values.hudScale, PREFERENCE_RANGES.hudScale.max);
  assert.equal(ranged.values.textScale, PREFERENCE_RANGES.textScale.min);
  assert.equal(ranged.values.safeInset, PREFERENCE_RANGES.safeInset.max);
  assert.equal(ranged.values.hudOpacity, PREFERENCE_RANGES.hudOpacity.max);
  assert.equal(ranged.values.palette, 'field');
  assert.equal(ranged.values.reticle, 'cross');
  assert.equal(ranged.values.reducedMotion, false);
  assert.equal(ranged.values.reducedFlash, false);
  assert.equal(ranged.values.audioEnabled, true);
  assert.equal(ranged.values.volume, 1);
  assert.equal(Object.hasOwn(ranged.values, 'extra'), false);

  const denied = throwingStore();
  assert.doesNotThrow(() => savePreferences(denied, { hudOpacity: 0.2 }));
  const saved = savePreferences(denied, { hudOpacity: 0.2 });
  assert.equal(saved.ok, false);
  assert.equal(saved.reason, 'threw');
  assert.equal(saved.values.hudOpacity, 0.2);
  const store = createPreferences(denied);
  assert.doesNotThrow(() => store.set({ hudOpacity: 0.4 }));
  assert.equal(store.get().hudOpacity, 0.4);
});

test('reset restores defaults', () => {
  const store = memory();
  const prefs = createPreferences(store);
  prefs.set({ hudOpacity: 0.4, palette: 'night', reticle: 'dot', hudScale: 0.94, textScale: 0.85, safeInset: 8, reducedMotion: true, volume: 0.15, audioEnabled: false });
  const restored = prefs.reset();
  assert.deepEqual(restored, defaultPreferences());
  assert.deepEqual(prefs.get(), defaultPreferences());
  assert.deepEqual(loadPreferences(store).values, defaultPreferences());
  assert.equal(loadPreferences(store).source, 'storage');
});

test('opacity is bounded 0–60, badge derivation is value plus 10 capped at 80, high contrast forces 95 and switching it off restores the saved value', () => {
  assert.equal(sanitizePreferences({ version: 1, hudOpacity: 0.9 }).hudOpacity, 0.6);
  assert.equal(sanitizePreferences({ version: 1, hudOpacity: -0.2 }).hudOpacity, 0);
  assert.equal(badgePercent(0), 10);
  assert.equal(badgePercent(18), 28);
  assert.equal(badgePercent(60), 70);
  assert.equal(badgePercent(75), 80);
  assert.equal(badgeOpacity(0), 0.1);
  assert.equal(badgeOpacity(0.18), 0.28);
  assert.equal(badgeOpacity(0.6), 0.7);
  assert.equal(badgeOpacity(0.75), 0.8);

  const saved = 0.18;
  const high = liveBacking({ hudOpacity: saved, palette: 'high' });
  assert.equal(high.saved, saved);
  assert.equal(high.live, 0.95);
  assert.equal(high.badge, 0.95);
  const restored = liveBacking({ hudOpacity: saved, palette: 'field' });
  assert.equal(restored.saved, saved);
  assert.equal(restored.live, saved);
  assert.equal(restored.badge, 0.28);

  const doc = fakeDocument();
  applyPreferences(doc, { hudOpacity: saved, palette: 'high', reticle: 'dot', safeInset: 0 });
  assert.equal(doc.props.get('--hud-backing'), '0.18');
  assert.equal(doc.props.get('--hud-badge-backing'), '0.95');
  assert.equal(doc.classes.has('hud-contrast'), true);
  assert.equal(doc.props.has('--hud-safe'), false);
  assert.equal(foregroundUntouched(cssVariables({ hudOpacity: saved, palette: 'high' })), true);
  const variables = cssVariables({ hudOpacity: saved, palette: 'high' });
  for (const key of ['--hud-dialog-backing', '--hud-dialog-scrim', '--hud-chat-backing', '--hud-station-backing', '--hud-scoreboard-backing']) {
    assert.equal(Object.hasOwn(variables, key), false);
  }
  applyPreferences(doc, { hudOpacity: saved, palette: 'field', reticle: 'cross', safeInset: 12 });
  assert.equal(doc.classes.has('hud-contrast'), false);
  assert.equal(doc.props.get('--hud-backing'), '0.18');
  assert.equal(doc.props.get('--hud-badge-backing'), '0.28');
  assert.equal(doc.props.get('--hud-safe'), '36px');
  assert.equal(doc.cross.has('reticle-cross'), true);
  assert.equal(doc.cross.has('reticle-dot'), false);
});

test('changing any preference does not alter gameplay state', () => {
  const control = still({ forward: 1, ski: true, jet: true });
  const withPrefs = fresh();
  const without = fresh();
  const untouched = fresh();
  const prefs = createPreferences(memory());
  for (let i = 0; i < 40; i += 1) {
    step(withPrefs.game, withPrefs.player, control);
    prefs.set({
      hudOpacity: (i % 7) / 10,
      hudScale: i % 2 ? 0.94 : 1,
      textScale: i % 2 ? 0.85 : 1,
      safeInset: i % 13,
      palette: i % 3 === 0 ? 'high' : i % 3 === 1 ? 'night' : 'field',
      reticle: i % 2 ? 'chevron' : 'dot',
      reducedMotion: i % 2 === 0,
      reducedFlash: i % 2 === 1,
      audioEnabled: i % 2 === 0,
      volume: (i % 5) / 4,
    });
    applyPreferences(fakeDocument(), prefs.get());
    step(without.game, without.player, control);
  }
  assert.deepEqual(snap(withPrefs.player, withPrefs.game), snap(without.player, without.game));
  assert.notDeepEqual(snap(withPrefs.player, withPrefs.game), snap(untouched.player, untouched.game));
});
