/**
 * Versioned display and input preferences. No gameplay state.
 * Storage failures return defaults and never throw.
 *
 * HUD scale stores 94–150% and text size stores 85–200%. The layout model
 * clamps the effective size per viewport so groups do not intersect.
 * Safe-area inset is extra pixels inside the existing 24px HUD margin.
 */

export const PREFERENCE_VERSION = 1;
export const PREFERENCE_KEY = 'long-feud-preferences-v1';

export const PREFERENCE_RANGES = Object.freeze({
  hudScale: Object.freeze({ min: 0.94, max: 1.5, step: 0.01, default: 1 }),
  textScale: Object.freeze({ min: 0.85, max: 2, step: 0.01, default: 1 }),
  safeInset: Object.freeze({ min: 0, max: 12, step: 1, default: 0 }),
  hudOpacity: Object.freeze({ min: 0, max: 0.6, step: 0.01, default: 0.18 }),
  volume: Object.freeze({ min: 0, max: 1, step: 0.05, default: 0.6 }),
});

export const PALETTES = Object.freeze(['field', 'night', 'high']);
export const RETICLES = Object.freeze(['cross', 'dot', 'chevron']);
export const CAMERA_VIEWS = Object.freeze(['first', 'third']);

const HIGH_CONTRAST_BACKING = 0.95;
const BADGE_CAP = 0.8;
const BADGE_LIFT = 0.1;

function finite(value) {
  const number = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(number) ? number : null;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function defaultPreferences() {
  return {
    version: PREFERENCE_VERSION,
    hudScale: PREFERENCE_RANGES.hudScale.default,
    textScale: PREFERENCE_RANGES.textScale.default,
    safeInset: PREFERENCE_RANGES.safeInset.default,
    hudOpacity: PREFERENCE_RANGES.hudOpacity.default,
    palette: 'field',
    reticle: 'cross',
    reducedMotion: false,
    reducedFlash: false,
    audioEnabled: true,
    volume: PREFERENCE_RANGES.volume.default,
    cameraView: 'first',
  };
}

function ranged(value, range) {
  const number = finite(value);
  if (number == null) return range.default;
  return clamp(number, range.min, range.max);
}

function flag(value, fallback) {
  if (typeof value === 'boolean') return value;
  return fallback;
}

/** Clamp one record. Unknown keys are dropped. Invalid enums use the default. */
export function sanitizePreferences(input) {
  const base = defaultPreferences();
  if (!input || typeof input !== 'object') return base;
  return {
    version: PREFERENCE_VERSION,
    hudScale: ranged(input.hudScale, PREFERENCE_RANGES.hudScale),
    textScale: ranged(input.textScale, PREFERENCE_RANGES.textScale),
    safeInset: Math.round(ranged(input.safeInset, PREFERENCE_RANGES.safeInset)),
    hudOpacity: ranged(input.hudOpacity, PREFERENCE_RANGES.hudOpacity),
    palette: PALETTES.includes(input.palette) ? input.palette : base.palette,
    reticle: RETICLES.includes(input.reticle) ? input.reticle : base.reticle,
    reducedMotion: flag(input.reducedMotion, base.reducedMotion),
    reducedFlash: flag(input.reducedFlash, base.reducedFlash),
    audioEnabled: flag(input.audioEnabled, base.audioEnabled),
    volume: ranged(input.volume, PREFERENCE_RANGES.volume),
    cameraView: CAMERA_VIEWS.includes(input.cameraView) ? input.cameraView : base.cameraView,
  };
}

/**
 * Badge peak is the live opacity plus 10 percentage points, capped at 80%.
 * `percent` is 0–100. The cap is applied to the raw sum, before the slider bound.
 */
export function badgePercent(percent) {
  const number = finite(percent);
  if (number == null) return Math.round((PREFERENCE_RANGES.hudOpacity.default + BADGE_LIFT) * 100);
  return Math.min(80, number + 10);
}

export function badgeOpacity(opacity) {
  const number = finite(opacity);
  if (number == null) return PREFERENCE_RANGES.hudOpacity.default + BADGE_LIFT;
  return Math.min(BADGE_CAP, number + BADGE_LIFT);
}

/**
 * High contrast forces local backing to 95% and does not replace the saved slider.
 * Dialog, chat, station and scoreboard opacities are not in this result.
 */
export function liveBacking(preferences) {
  const saved = ranged(preferences && preferences.hudOpacity, PREFERENCE_RANGES.hudOpacity);
  const high = preferences && preferences.palette === 'high';
  return {
    saved,
    live: high ? HIGH_CONTRAST_BACKING : saved,
    badge: high ? HIGH_CONTRAST_BACKING : badgeOpacity(saved),
    highContrast: high,
  };
}

/** Variables UI-1 already consumes, plus scale, text and the extra safe inset. */
export function cssVariables(preferences) {
  const backing = liveBacking(preferences);
  const safe = preferences ? preferences : defaultPreferences();
  return {
    '--hud-backing': backing.saved.toFixed(2),
    '--hud-badge-backing': backing.badge.toFixed(2),
    '--hud-scale': String(ranged(safe.hudScale, PREFERENCE_RANGES.hudScale)),
    '--hud-text': String(ranged(safe.textScale, PREFERENCE_RANGES.textScale)),
    '--hud-safe-extra': `${Math.round(ranged(safe.safeInset, PREFERENCE_RANGES.safeInset))}px`,
  };
}

const FOREGROUND_KEYS = ['opacity', 'color', '--hud-ink', '--hud-dialog-backing', '--hud-dialog-scrim', '--hud-chat-backing', '--hud-station-backing', '--hud-scoreboard-backing'];

/** The variable map does not fade foreground text or the independent surfaces. */
export function foregroundUntouched(variables) {
  return FOREGROUND_KEYS.every((key) => !Object.prototype.hasOwnProperty.call(variables, key));
}

function readStorage(storage) {
  if (!storage || typeof storage.getItem !== 'function') return { source: 'missing', raw: null };
  try {
    return { source: 'storage', raw: storage.getItem(PREFERENCE_KEY) };
  } catch {
    return { source: 'threw', raw: null };
  }
}

/**
 * Missing storage, a throwing store, malformed JSON and an outdated version
 * all return defaults. A current record clamps out-of-range fields.
 */
export function loadPreferences(storage) {
  const read = readStorage(storage);
  if (read.source !== 'storage' || read.raw == null || read.raw === '') {
    return { values: defaultPreferences(), source: read.source === 'storage' ? 'missing' : read.source };
  }
  try {
    const parsed = JSON.parse(read.raw);
    if (!parsed || typeof parsed !== 'object' || parsed.version !== PREFERENCE_VERSION) {
      return { values: defaultPreferences(), source: 'outdated' };
    }
    return { values: sanitizePreferences(parsed), source: 'storage' };
  } catch {
    return { values: defaultPreferences(), source: 'malformed' };
  }
}

export function savePreferences(storage, preferences) {
  const values = sanitizePreferences(preferences);
  if (!storage || typeof storage.setItem !== 'function') return { ok: false, values, reason: 'missing' };
  try {
    storage.setItem(PREFERENCE_KEY, JSON.stringify(values));
    return { ok: true, values };
  } catch {
    return { ok: false, values, reason: 'threw' };
  }
}

export function createPreferences(storage) {
  let current = loadPreferences(storage).values;

  function persist() {
    savePreferences(storage, current);
    return { ...current };
  }

  return {
    get() { return { ...current }; },
    source() { return loadPreferences(storage).source; },
    set(patch) {
      current = sanitizePreferences({ ...current, ...patch, version: PREFERENCE_VERSION });
      return persist();
    },
    reset() {
      current = defaultPreferences();
      return persist();
    },
    backing() { return liveBacking(current); },
    variables() { return cssVariables(current); },
  };
}

/**
 * Write the variables and body classes. Removes the safe override at 0 so
 * the stylesheet's 24px --hud-safe stays in force.
 */
export function applyPreferences(doc, preferences) {
  if (!doc || !doc.documentElement) return cssVariables(preferences);
  const values = sanitizePreferences(preferences);
  const variables = cssVariables(values);
  const root = doc.documentElement;
  const body = doc.body;
  for (const [name, value] of Object.entries(variables)) {
    if (name === '--hud-safe-extra') continue;
    root.style.setProperty(name, value);
  }
  root.style.setProperty('--hud-safe-extra', variables['--hud-safe-extra']);
  if (values.safeInset > 0) root.style.setProperty('--hud-safe', `${24 + values.safeInset}px`);
  else root.style.removeProperty('--hud-safe');
  if (body && body.classList) {
    body.classList.toggle('hud-contrast', values.palette === 'high');
    body.classList.toggle('hud-palette-night', values.palette === 'night');
    body.classList.toggle('hud-reduced-motion', values.reducedMotion === true);
    body.classList.toggle('hud-reduced-flash', values.reducedFlash === true);
    const scaled = values.hudScale !== 1 || values.textScale !== 1;
    body.classList.toggle('hud-scaled', scaled);
  }
  const crosshair = doc.getElementById && doc.getElementById('crosshair');
  if (crosshair && crosshair.classList) {
    crosshair.classList.remove('reticle-cross', 'reticle-dot', 'reticle-chevron');
    crosshair.classList.add(`reticle-${values.reticle}`);
  }
  return variables;
}
