import { STATION_MAX_HP, STATION_REENABLE_HP } from '../world-layout.js';

/**
 * Live exercise HUD. Reads a UI-0 view and writes cached DOM text.
 * It does not import the simulation and it does not change gameplay.
 *
 * Layout numbers in HUD_METRICS are the same quantities as the CSS variables
 * on :root. Preferences drive --hud-backing. The station prompt uses
 * --hud-station-backing and the loadout editor uses the dialog tokens.
 * Objective, local-result and refusal notes are the UI-2 channels.
 *
 * hudScale, textScale and safeInset on layoutBands tune the instrument
 * boxes. Scale 1, text 1 and inset 0 return the same rectangles. The stored
 * ranges live in public/ui/preferences.js (scale 0.94–1.5, text 0.85–2,
 * safe inset 0–12). A requested scale above 1 is clamped per viewport so
 * the groups still miss each other. The stored preference keeps the request.
 */

export const HUD_METRICS = Object.freeze({
  safe: 24,
  coreMax: 1560,
  resourceWidth: 304,
  resourceHeight: 248,
  equipmentWidth: 300,
  equipmentHeight: 236,
  /* Stacked resource is suit/speed, HP, energy, then the pack line. Motion stays hidden. */
  compactResourceHeight: 88,
  /* Selected name, count and slots, plus the medkit line. */
  compactEquipmentHeight: 56,
  tightResourceHeight: 60,
  tightEquipmentHeight: 40,
  clockWidth: 280,
  clockMinWidth: 176,
  /* Kicker 20 + label 20 + value 30, plus hits 4+16 when the viewport is wider than 800. */
  clockHeight: 90,
  clockHeightNarrow: 70,
  objectiveWidth: 520,
  objectiveLine: 24,
  objectiveMaxHeight: 72,
  /* "YOU HAVE THE ENEMY FLAG · Return home" at 18px semibold. */
  carrierTextWidth: 369,
  /* Max-line notification boxes. Two 14px lines fit in 32px. */
  noteLine: 32,
  noteGap: 4,
  noteObjectiveWidth: 112,
  noteLocalWidth: 120,
  noteRefusalWidth: 136,
  markerLabelWidth: 168,
  markerLabelHeight: 28,
  markerShape: 16,
  markerGap: 6,
  /* Sum of the #desktop-hint chips, including T Refit and I Loadout. */
  hintContentWidth: 910,
  /* #desktop-hint line-height. The kbd chips use line-height 1 and no vertical padding so a row stays this tall. */
  hintRowHeight: 28,
  hintInsetWide: 64,
  hintInsetNarrow: 48,
  hintBottom: 24,
  /* Extra space between a bottom group and the hint, so the energy bar does not sit on the first row. */
  hintGap: 8,
  desktopReserveFloor: 40,
  touchReserve: 176,
  /* Gap between a bottom group and the touch controls when the 176px reserve does not fit. */
  controlGap: 8,
  stackGap: 8,
  crosshair: 96,
  /* :root font-size. Touch offsets below are the rem values in styles.css times this. */
  rootFont: 16,
  joystickSize: 112,
  joystickLeftRem: 1.5,
  joystickBottomRem: 1.1,
  touchButtonMinWidth: 60,
  touchButtonMinWidthNarrow: 52,
  touchButtonNarrowWidth: 440,
  touchButtonMinHeight: 55,
  touchButtonGapRem: 0.55,
  touchActionsRightRem: 1,
  touchActionsBottomRem: 1.4,
  touchActionsInsetRem: 9.5,
  touchButtonCount: 6,
  /* Safe-area inset is 0 in the layout model. styles.css adds env(safe-area-inset-bottom) on top. */
  safeAreaBottom: 0,
  noticeTop: 0.22,
  noticeTopNarrow: 0.24,
  noticeNarrowWidth: 440,
  noticeMaxWidth: 0.85,
  noticePadYRem: 0.7,
  noticePadXRem: 1.1,
  noticeFontRem: 0.93,
  /* Longest #notice string, "STANDARD SECURED · 00:00.0 · Press R for another run.", at .93rem. */
  noticeTextWidth: 388,
  shortHeight: 430,
  clockShortHeight: 30,
  clockShortWidth: 148,
  /* Touch landscape keeps every HUD group outside this fraction of the height. */
  aimBandTop: 0.35,
  aimBandBottom: 0.65,
  /* Suit line 22 + HP 18 + track 8 + energy 18 + track 8. */
  landscapeResourceHeight: 74,
  /* HP 18 + track 8 + energy 18 + track 8, used when the full block would enter the aim band. */
  landscapeResourceTight: 52,
  /* Two 12px header lines plus the 25px slot strip. */
  landscapeEquipmentHeight: 49,
  landscapeObjectiveLine: 20,
  landscapeObjectiveLines: 2,
  /* Centred instruction. 120px wraps "Leave the home pad to start" to two 16px lines. */
  instructionMinWidth: 120,
  instructionPreferWidth: 280,
  /* Semibold system font. Advance is the five medium labels' measured ink divided by their 22 characters. */
  slotAdvance16: 9.53,
  slotAdvance12: 7.38,
  slotAdvance10: 6.27,
  slotGap: 4,
  /* Stacked one-line grid: name cap 5.5rem, an ammo count, and the two 8px column gaps. */
  slotNameCap: 88,
  slotCountCap: 24,
  slotColumnGap: 8,
  /* "MED 100%" at 12px. Slim and tight stacked rows keep this beside the name. */
  medkitChip: 60,
  /* Playing top bar. Widths are measured SF text plus a few pixels. */
  menuWidth: 124,
  menuHeight: 41,
  titleWidthWide: 196,
  titleWidthMid: 172,
  titleWidthNarrow: 160,
  subtitleWidth: 300,
  subtitleBlock: 24,
});

const ABBR = Object.freeze({
  disc: 'DISC',
  chaingun: 'CHAIN',
  grenade: 'G.L.',
  repair: 'REPAIR',
  medical: 'MED',
  mortar: 'MORTAR',
});

/** Medium suit, five occupied slots. The slot-row test uses this list. */
export const MEDIUM_SLOT_LABELS = Object.freeze(['DISC', 'CHAIN', 'G.L.', 'REPAIR', 'MED']);

const TOOL_REASON_TEXT = Object.freeze({
  no_target: 'No target',
  wrong_target: 'Wrong target',
  full: 'Already full',
  blocked: 'Blocked',
  self: 'Cannot target yourself',
  dead: 'Target is down',
  equipping: 'EQUIPPING',
});

const CAUSE_TEXT = Object.freeze({
  blast: 'Self-inflicted blast',
  boundary: 'Left the mission area',
  'terrain-edge': 'Reached the edge of the valley',
});

function abbreviate(slot) {
  if (!slot) return '';
  if (ABBR[slot.id]) return ABBR[slot.id];
  if (slot.name) return String(slot.name).slice(0, 8).toUpperCase();
  return String(slot.slot);
}

function formatEnergy(energy) {
  if (!energy || energy.percent == null) return '—';
  const percent = energy.percent;
  if (percent === 0) return '0%';
  if (percent > 0 && percent < 1) {
    const shown = Math.round(percent * 10) / 10;
    return `${shown}%`;
  }
  const rounded = Math.round(percent);
  if (rounded === 0) return `${percent}%`;
  return `${rounded}%`;
}

function motionText(movement) {
  if (!movement) return '—';
  const thrust = movement.thrust === true;
  const airborne = movement.airborne === true;
  const ski = movement.ski === true;
  const grounded = movement.grounded === true;
  if (thrust && airborne) return 'AIRBORNE + JETS';
  if (thrust && ski) return 'SKIING + JETS';
  if (airborne) return 'AIRBORNE';
  if (ski && grounded) return 'SKIING';
  if (thrust && grounded) return 'ON FOOT + JETS';
  if (grounded) return 'ON FOOT';
  if (thrust) return 'JETS';
  return '—';
}

function speedText(movement) {
  if (!movement || movement.speedKmh == null) return '—';
  return String(Math.round(movement.speedKmh));
}

function packText(equipment) {
  const pack = equipment && equipment.pack;
  const shield = equipment && equipment.shield;
  if (!pack && !shield) return '';
  if (shield && shield.equipped) {
    if (shield.active) return 'SHIELD · ACTIVE';
    if (shield.lockout != null && shield.lockout > 0) return 'SHIELD · LOCKED';
    if (shield.depleted) return 'SHIELD · DEPLETED';
    return 'SHIELD · OFF';
  }
  if (pack && pack.passive) return 'ENERGY · PASSIVE';
  if (pack && pack.name) return String(pack.name).toUpperCase();
  return '';
}

function readinessText(slot) {
  if (!slot) return '';
  const resource = slot.resource || {};
  if ((slot.equipDelay != null && slot.equipDelay > 0) || resource.rejectionReason === 'equipping') {
    return 'EQUIPPING';
  }
  if (slot.kind === 'tool') {
    if (resource.rejectionReason) return TOOL_REASON_TEXT[resource.rejectionReason] || resource.rejectionReason;
    if (resource.energyFunded === false) return 'NO ENERGY';
    return 'READY';
  }
  if (resource.kind === 'ammo' && (resource.count === 0 || resource.empty === true)) return 'NO AMMO';
  if (slot.cooldown != null && slot.cooldown > 0) return 'COOLDOWN';
  if (slot.ready === true) return 'READY';
  return '';
}

function resourceValue(slot) {
  if (!slot || !slot.resource) return '—';
  if (slot.resource.kind === 'energy') return 'ENERGY';
  if (slot.resource.kind === 'ammo') {
    if (slot.resource.count == null) return '—';
    return String(slot.resource.count);
  }
  return '—';
}

function resourceKindLabel(slot) {
  if (!slot || !slot.resource) return '';
  if (slot.resource.kind === 'energy') return 'ENERGY';
  if (slot.resource.kind === 'ammo') return 'AMMO';
  return '';
}

function medkitText(medkit) {
  if (!medkit) return 'MEDKIT —';
  if (medkit.healing) {
    const delivered = medkit.delivered;
    const amount = medkit.amount;
    if (delivered != null && amount != null && amount > 0) {
      const progress = Math.min(100, Math.round((100 * delivered) / amount));
      return `MEDKIT HEALING ${progress}%`;
    }
    return 'MEDKIT HEALING';
  }
  if (medkit.count == null) return 'MEDKIT —';
  if (medkit.count <= 0) return 'MEDKIT EMPTY';
  return `MEDKIT ${medkit.count}`;
}

/** Short count for a row that has no second line. The digit stays visible. */
function medkitShort(medkit) {
  if (!medkit) return 'MED —';
  if (medkit.healing) {
    const delivered = medkit.delivered;
    const amount = medkit.amount;
    if (delivered != null && amount != null && amount > 0) {
      const progress = Math.min(100, Math.round((100 * delivered) / amount));
      return `MED ${progress}%`;
    }
    return 'MED HEAL';
  }
  if (medkit.count == null) return 'MED —';
  if (medkit.count <= 0) return 'MED 0';
  return `MED ${medkit.count}`;
}

/**
 * Signed distance between two boxes on one axis pair.
 * A 1px intersection is -1. Edges that only touch are 0.
 * `rectsOverlap` is false for that touch, so a clearance test has to ask for a gap.
 */
export function verticalSeparation(a, b) {
  if (!a || !b) return 0;
  if (a.y + a.height <= b.y) return b.y - (a.y + a.height);
  if (b.y + b.height <= a.y) return a.y - (b.y + b.height);
  return -(Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
}

/** True when the boxes miss, and the overlapping axis still has `minGap` pixels. */
export function separatedBy(a, b, minGap) {
  if (!a || !b) return false;
  if (rectsOverlap(a, b)) return false;
  const overlapX = a.x < b.x + b.width && a.x + a.width > b.x;
  const overlapY = a.y < b.y + b.height && a.y + a.height > b.y;
  if (overlapX) return verticalSeparation(a, b) >= minGap;
  if (overlapY) {
    const left = a.x + a.width <= b.x ? b.x - (a.x + a.width) : a.x - (b.x + b.width);
    return left >= minGap;
  }
  return true;
}

function markerDistance(marker) {
  if (!marker || marker.horizontalMetres == null) return '';
  return `${Math.round(marker.horizontalMetres)} m`;
}

function causeText(cause) {
  if (!cause) return '';
  return CAUSE_TEXT[cause] || String(cause);
}

export function rectsOverlap(a, b) {
  if (!a || !b) return false;
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

/**
 * Last alive eye, lifted so it is not inside the terrain mesh.
 * `clearance` stays above the 0.08 near plane. X and Z stay put.
 */
export function failedViewEye(eye, groundY, clearance = 0.5) {
  const source = eye || {};
  const x = Number.isFinite(source.x) ? source.x : 0;
  const z = Number.isFinite(source.z) ? source.z : 0;
  const lift = Number.isFinite(clearance) ? clearance : 0.5;
  const ground = Number.isFinite(groundY) ? groundY : 0;
  const y = Number.isFinite(source.y) ? source.y : ground + lift;
  return { x, y: Math.max(y, ground + lift), z };
}

/** Settings readout. The slider keeps the request. The label shows the clamp. */
export function formatScaleLabel(requested, effective) {
  const req = Math.round((Number(requested) || 0) * 100);
  const eff = Math.round((Number(effective) || 0) * 100);
  if (eff < req) return `${req}% (limited to ${eff}% on this screen)`;
  return `${req}%`;
}

const LOW_ENERGY_LINES = new Set(['Low energy', 'LOW ENERGY', 'NO ENERGY', 'Release to recharge']);

function isLowEnergyLine(text) {
  return LOW_ENERGY_LINES.has(text);
}

/**
 * One status pile-up. A full tool target shows only "Already full".
 * "Stop equipment use" stays for a real refit denial, and also when a
 * usable energy consumer is starved. Low-energy copy keeps one line.
 */
export function composeFieldCopy(input = {}) {
  const rejection = input.rejectionReason || '';
  const full = rejection === 'full';
  let stationLine = input.stationLine || '';
  const stationReason = input.stationReason || '';
  let notes = Array.isArray(input.objectiveNotes) ? input.objectiveNotes.filter((text) => text) : [];
  let lowEnergyFlag = input.lowEnergyFlag === true;
  let releaseText = input.releaseText || '';
  let readiness = input.readiness || '';
  const starvedUsable = input.energyFunded === false && rejection === '';
  const stopLine = stationReason === 'activity' || stationLine === 'Stop equipment use';
  if (full) {
    if (stopLine && !starvedUsable) stationLine = '';
    notes = notes.filter((text) => !isLowEnergyLine(text));
    return {
      stationLine,
      objectiveNotes: notes,
      lowEnergyFlag: false,
      releaseText: '',
      readiness: 'Already full',
    };
  }
  if (stopLine && !starvedUsable && rejection === 'full') stationLine = '';
  const primaryLow = isLowEnergyLine(releaseText) || isLowEnergyLine(readiness);
  if (primaryLow) {
    notes = notes.filter((text) => !isLowEnergyLine(text));
    lowEnergyFlag = false;
  } else if (notes.some((text) => isLowEnergyLine(text))) {
    let kept = false;
    notes = notes.filter((text) => {
      if (!isLowEnergyLine(text)) return true;
      if (kept) return false;
      kept = true;
      return true;
    });
    lowEnergyFlag = false;
  }
  return { stationLine, objectiveNotes: notes, lowEnergyFlag, releaseText, readiness };
}

/**
 * Loadout editor panel. Controls are at least 44px and stay inside the panel.
 * A short viewport scrolls instead of clipping a control.
 */
export function editorLayout(viewport) {
  const margin = 8;
  const width = Math.min(640, Math.max(0, (viewport.width || 0) - margin * 2));
  const height = Math.max(0, (viewport.height || 0) - margin * 2);
  const target = 44;
  const pad = 16;
  const inner = Math.max(target, width - pad * 2);
  const rows = [
    'title', 'equipped', 'suit', 'slot-1', 'slot-2', 'slot-3', 'slot-4', 'slot-5',
    'pack', 'issue', 'preset-1', 'preset-2', 'preset-3', 'name', 'create', 'rename',
    'delete', 'reset', 'auto', 'back',
  ];
  const gap = 8;
  const controls = rows.map((id, index) => ({
    id,
    x: pad,
    y: pad + index * (target + gap),
    width: inner,
    height: target,
  }));
  const contentHeight = pad + rows.length * (target + gap);
  return {
    x: Math.max(0, ((viewport.width || 0) - width) / 2),
    y: margin,
    width,
    height,
    scrollable: contentHeight > height,
    contentHeight,
    minTarget: target,
    controls,
  };
}

/** Label row width: each label is `characters × advance`, plus the gap between cells. */
export function slotRowWidth(labels, advance, gap) {
  const list = Array.isArray(labels) ? labels : [];
  if (!list.length) return 0;
  let width = 0;
  for (const label of list) width += String(label).length * advance;
  return width + (list.length - 1) * gap;
}

/**
 * Ink width for one HUD label. 10, 12 and 16px use the measured slot advances.
 * Other sizes scale the nearest measured advance up, so a passing box holds the glyphs.
 */
export function equipmentLabelInk(text, fontPx) {
  const font = Number(fontPx) || 0;
  if (!(font > 0)) return 0;
  let advance;
  if (font === 16) advance = HUD_METRICS.slotAdvance16;
  else if (font === 12) advance = HUD_METRICS.slotAdvance12;
  else if (font === 10) advance = HUD_METRICS.slotAdvance10;
  else if (font > 16) advance = HUD_METRICS.slotAdvance16 * (font / 16);
  else if (font > 12) advance = HUD_METRICS.slotAdvance12 * (font / 12);
  else advance = HUD_METRICS.slotAdvance10 * (font / 10);
  return String(text || '').length * advance;
}

function lineInk(parts, gap) {
  let width = 0;
  for (let index = 0; index < parts.length; index += 1) {
    if (index > 0) width += gap;
    width += equipmentLabelInk(parts[index].text, parts[index].font);
  }
  return width;
}

function rem(value) {
  return value * HUD_METRICS.rootFont;
}

function hintInset(width) {
  return width <= 800 ? HUD_METRICS.hintInsetNarrow : HUD_METRICS.hintInsetWide;
}

/** Wrapped hint rows. `rows = ceil(total chip width / available width)`. */
export function hintRows(width) {
  const available = Math.max(1, width - hintInset(width));
  return Math.max(1, Math.ceil(HUD_METRICS.hintContentWidth / available));
}

/** Six touch actions. Width is the CSS floor, or the label ink when that is wider. */
const TOUCH_BUTTONS = Object.freeze([
  { id: 'touch-ski', label: 'Ski' },
  { id: 'touch-jet', label: 'Jets' },
  { id: 'touch-fire', label: 'Fire' },
  { id: 'touch-cycle', label: 'Next' },
  { id: 'touch-shield', label: 'Shield' },
  { id: 'touch-medkit', label: 'Medkit' },
]);

/**
 * Joystick and the six touch action buttons while `pointer: coarse`.
 * Offsets match styles.css. The safe-area inset is 0 here. Each button is
 * its own rectangle: a wrapped row is not one box, and Refit is not one of
 * these six. The row budget is still `100vw` minus 9.5rem, without using
 * `100vw` in the painted layer.
 */
export function touchControlRects(viewport) {
  const width = Math.max(0, viewport.width || 0);
  const height = Math.max(0, viewport.height || 0);
  const m = HUD_METRICS;
  const floor = width <= m.touchButtonNarrowWidth ? m.touchButtonMinWidthNarrow : m.touchButtonMinWidth;
  const gap = rem(m.touchButtonGapRem);
  const maxWidth = Math.max(floor, width - rem(m.touchActionsInsetRem));
  const specs = TOUCH_BUTTONS.map((spec) => ({
    id: spec.id,
    width: Math.max(floor, Math.ceil(spec.label.length * 8 + 16)),
    height: m.touchButtonMinHeight,
  }));
  const lines = [];
  let line = [];
  let lineWidth = 0;
  for (const spec of specs) {
    const next = line.length ? lineWidth + gap + spec.width : spec.width;
    if (line.length && next > maxWidth + 0.01) {
      lines.push({ buttons: line, width: lineWidth });
      line = [spec];
      lineWidth = spec.width;
    } else {
      line.push(spec);
      lineWidth = next;
    }
  }
  if (line.length) lines.push({ buttons: line, width: lineWidth });
  const actionsHeight = lines.length * m.touchButtonMinHeight + Math.max(0, lines.length - 1) * gap;
  const actionsBottom = rem(m.touchActionsBottomRem) + m.safeAreaBottom;
  const actionsTop = height - actionsBottom - actionsHeight;
  const rightEdge = width - rem(m.touchActionsRightRem);
  const widest = lines.reduce((max, row) => Math.max(max, row.width), 0);
  const buttons = [];
  for (let rowIndex = 0; rowIndex < lines.length; rowIndex += 1) {
    const row = lines[rowIndex];
    let x = rightEdge - row.width;
    const y = actionsTop + rowIndex * (m.touchButtonMinHeight + gap);
    for (const spec of row.buttons) {
      buttons.push({ id: spec.id, x, y, width: spec.width, height: spec.height });
      x += spec.width + gap;
    }
  }
  const joystickBottom = rem(m.joystickBottomRem) + m.safeAreaBottom;
  return {
    joystick: {
      x: rem(m.joystickLeftRem),
      y: height - joystickBottom - m.joystickSize,
      width: m.joystickSize,
      height: m.joystickSize,
    },
    actions: {
      x: rightEdge - widest,
      y: actionsTop,
      width: widest,
      height: actionsHeight,
    },
    buttons,
  };
}

function noticeSize(width) {
  const m = HUD_METRICS;
  const textWidth = m.noticeTextWidth + (2 * rem(m.noticePadXRem));
  const boxWidth = Math.min(width * m.noticeMaxWidth, textWidth);
  const height = (2 * rem(m.noticePadYRem)) + (m.noticeFontRem * m.rootFont * 1.2);
  return { width: boxWidth, height };
}

/** 96×96 box centred on the view. Status groups stay outside it. */
export function crosshairExclusion(viewport) {
  const width = Math.max(0, viewport.width || 0);
  const height = Math.max(0, viewport.height || 0);
  const size = HUD_METRICS.crosshair;
  return {
    x: width / 2 - size / 2,
    y: height / 2 - size / 2,
    width: size,
    height: size,
  };
}

function topChrome(width, options = {}) {
  const padX = width <= 440 ? 19.2 : width <= 800 ? 24 : 32;
  const padTop = width <= 800 ? 19.2 : 24;
  const padBottom = 16;
  const titleWidth = width <= 520
    ? HUD_METRICS.titleWidthNarrow
    : width <= 800
      ? HUD_METRICS.titleWidthMid
      : HUD_METRICS.titleWidthWide;
  const titleHeight = width <= 520 ? 17.28 : width <= 800 ? 18.24 : 21.504;
  const showSubtitle = options.hideSubtitle ? false : width > 800;
  const wordmark = {
    x: padX,
    y: padTop,
    width: showSubtitle ? Math.max(titleWidth, HUD_METRICS.subtitleWidth) : titleWidth,
    height: titleHeight + (showSubtitle ? HUD_METRICS.subtitleBlock : 0),
  };
  const menu = {
    x: Math.max(0, width - padX - HUD_METRICS.menuWidth),
    y: padTop,
    width: HUD_METRICS.menuWidth,
    height: HUD_METRICS.menuHeight,
  };
  const barBottom = padTop + Math.max(wordmark.height, menu.height) + padBottom;
  return { wordmark, menu, barBottom, showSubtitle };
}

function placeClock(width, chrome, crosshair) {
  const fullH = width <= 800 ? HUD_METRICS.clockHeightNarrow : HUD_METRICS.clockHeight;
  const maxW = Math.min(
    HUD_METRICS.clockWidth,
    Math.max(HUD_METRICS.clockMinWidth, width - HUD_METRICS.safe * 2),
  );
  const blocked = (rect) => rectsOverlap(rect, chrome.wordmark)
    || rectsOverlap(rect, chrome.menu)
    || rectsOverlap(rect, crosshair);
  for (let w = maxW; w >= HUD_METRICS.clockMinWidth; w -= 2) {
    const rect = { x: (width - w) / 2, y: HUD_METRICS.safe, width: w, height: fullH };
    if (!blocked(rect)) return rect;
  }
  return {
    x: (width - maxW) / 2,
    y: chrome.barBottom,
    width: maxW,
    height: fullH,
  };
}

function placeObjective(width, clock, crosshair, chrome) {
  const boxW = Math.min(HUD_METRICS.objectiveWidth, Math.max(0, width - HUD_METRICS.safe * 2));
  const lines = HUD_METRICS.carrierTextWidth > boxW ? 2 : 1;
  const contentH = lines * HUD_METRICS.objectiveLine;
  const y = clock.y + clock.height + 8;
  const blockers = [crosshair, chrome.wordmark, chrome.menu, clock];
  const clear = (height) => {
    const rect = { x: (width - boxW) / 2, y, width: boxW, height };
    return height >= contentH && !blockers.some((blocker) => rectsOverlap(rect, blocker));
  };
  const height = clear(HUD_METRICS.objectiveMaxHeight) ? HUD_METRICS.objectiveMaxHeight : contentH;
  return { x: (width - boxW) / 2, y, width: boxW, height };
}

const FLOW_GAP = 2;
const HEADER_GAP = 8;
const KEY_GAP = 4;

/** Line box for one text row. Keeps 1.2 × the font size, the floor the rows use. */
export function textLine(font) {
  return font * 1.2;
}

function flowFonts(mode) {
  if (mode.sideBySide) {
    return {
      suit: 18, speed: 28, unit: 14, motion: 18,
      hpLabel: 18, hpValue: 16, energyLabel: 18, energyValue: 16,
      pack: 18, track: 8,
      name: 18, count: 18, readiness: 14, medkit: 18,
      key: 14, slot: 16,
      showSuit: true, showMotion: true, showTracks: true, showPack: true,
    };
  }
  if (mode.corner) {
    const meter = 12;
    return {
      suit: 16, speed: 16, unit: 16, motion: 0,
      hpLabel: meter, hpValue: meter, energyLabel: meter, energyValue: meter,
      pack: mode.tight === true ? 11 : 12, track: 3,
      name: 12, count: 12, readiness: 11, medkit: 11,
      key: 11, slot: 12,
      showSuit: mode.tight !== true, showMotion: false, showTracks: true, showPack: true,
    };
  }
  const tight = mode.tight === true;
  return {
    suit: 18, speed: 28, unit: 14, motion: 0,
    hpLabel: 18, hpValue: 18, energyLabel: 18, energyValue: 18,
    pack: 12, track: 3,
    name: 12, count: 12, readiness: 11, medkit: 11,
    key: 11, slot: 12,
    showSuit: !tight, showMotion: false, showTracks: true, showPack: true,
  };
}

function medkitSample(mode) {
  if (mode.sideBySide) return 'MEDKIT HEALING 100%';
  if (mode.corner || mode.tight || mode.slim) return 'MED 100%';
  return 'MEDKIT HEALING 100%';
}

function headerItems(fonts, texts) {
  return [
    { id: 'item', role: 'name', text: texts.itemName, font: fonts.name },
    { id: 'count', role: 'count', text: texts.count, font: fonts.count },
    { id: 'readiness', role: 'readiness', text: texts.readiness, font: fonts.readiness },
    { id: 'medkit', role: 'medkit', text: texts.medkit, font: fonts.medkit, end: true },
  ].filter((item) => item.text);
}

function wrapHeaderItems(items, maxWidth) {
  const lines = [];
  let line = [];
  let x = 0;
  for (const item of items) {
    const ink = equipmentLabelInk(item.text, item.font);
    const gap = line.length ? HEADER_GAP : 0;
    if (line.length && x + gap + ink > maxWidth + 0.01) {
      lines.push(line);
      line = [];
      x = 0;
    }
    const lead = line.length ? HEADER_GAP : 0;
    line.push({
      id: item.id,
      role: item.role,
      text: item.text,
      font: item.font,
      end: item.end === true,
      x: x + lead,
      width: ink,
    });
    x += lead + ink;
  }
  if (line.length) lines.push(line);
  const placed = [];
  let y = 0;
  for (const row of lines) {
    const height = row.reduce((max, item) => Math.max(max, textLine(item.font)), 0);
    const last = row[row.length - 1];
    if (last && last.end) {
      const pushed = maxWidth - last.width;
      if (pushed > last.x) last.x = pushed;
    }
    for (const item of row) placed.push({ ...item, y, height });
    y += height + FLOW_GAP;
  }
  return { placed, height: lines.length ? y - FLOW_GAP : 0, lineCount: lines.length };
}

/**
 * Compact viewports drop the item name when the header needs a second line.
 * The selected slot already names the item. Desktop keeps the name and wraps.
 * The box is sized for EQUIPPING, not the long tool sentences: at 568 those
 * need a second header line plus two slot lines and would enter the aim band.
 */
function layoutHeader(fonts, width, texts, dropName) {
  const items = headerItems(fonts, texts);
  let laid = wrapHeaderItems(items, width);
  let showName = items.some((item) => item.id === 'item');
  if (dropName && showName && laid.lineCount > 1) {
    laid = wrapHeaderItems(items.filter((item) => item.id !== 'item'), width);
    showName = false;
  }
  return { ...laid, showName };
}

function layoutSlotLines(labels, fonts, width) {
  const rowH = Math.max(textLine(fonts.key), textLine(fonts.slot));
  const lines = [];
  let line = [];
  let x = 0;
  labels.forEach((name, index) => {
    const key = String(index + 1);
    const keyW = equipmentLabelInk(key, fonts.key);
    const nameW = equipmentLabelInk(name, fonts.slot);
    const cellW = keyW + KEY_GAP + nameW;
    const gap = line.length ? HUD_METRICS.slotGap : 0;
    if (line.length && x + gap + cellW > width + 0.01) {
      lines.push(line);
      line = [];
      x = 0;
    }
    const lead = line.length ? HUD_METRICS.slotGap : 0;
    line.push({ key, name, keyW, nameW, x: x + lead });
    x += lead + cellW;
  });
  if (line.length) lines.push(line);
  const height = lines.length ? lines.length * rowH + Math.max(0, lines.length - 1) * FLOW_GAP : 0;
  return { lines, height, rowH };
}

function sampleHeader(mode) {
  return {
    itemName: 'Grenade launcher',
    count: 'ENERGY',
    readiness: 'EQUIPPING',
    medkit: medkitSample(mode),
  };
}

function buildFlow(mode, widths) {
  const fonts = flowFonts(mode);
  const specs = [];
  if (fonts.showSuit) {
    specs.push({
      id: 'suit',
      h: Math.max(textLine(fonts.suit), textLine(fonts.speed), textLine(fonts.unit)),
      suit: fonts.suit,
      speed: fonts.speed,
      unit: fonts.unit,
    });
  }
  if (fonts.showMotion) specs.push({ id: 'motion', h: textLine(fonts.motion), font: fonts.motion });
  specs.push({
    id: 'hp',
    h: Math.max(textLine(fonts.hpLabel), textLine(fonts.hpValue)),
    label: fonts.hpLabel,
    value: fonts.hpValue,
  });
  if (fonts.showTracks && fonts.track > 0) specs.push({ id: 'track-hp', h: fonts.track });
  specs.push({
    id: 'energy',
    h: Math.max(textLine(fonts.energyLabel), textLine(fonts.energyValue)),
    label: fonts.energyLabel,
    value: fonts.energyValue,
  });
  if (fonts.showTracks && fonts.track > 0) specs.push({ id: 'track-energy', h: fonts.track });
  if (fonts.showPack) specs.push({ id: 'pack', h: textLine(fonts.pack), font: fonts.pack });
  let cursor = 0;
  const resourceRows = specs.map((spec) => {
    const row = { ...spec, y: cursor };
    cursor += spec.h + FLOW_GAP;
    return row;
  });
  const resourceH = resourceRows.length ? cursor - FLOW_GAP : 0;
  const dropName = mode.sideBySide !== true;
  const header = layoutHeader(fonts, widths.equipment, sampleHeader(mode), dropName);
  const slots = layoutSlotLines(MEDIUM_SLOT_LABELS, fonts, widths.equipment);
  const slotY = header.height + (slots.height > 0 ? FLOW_GAP : 0);
  const equipmentH = header.height + (slots.height > 0 ? FLOW_GAP + slots.height : 0);
  return {
    resourceH,
    equipmentH,
    resourceRows,
    equipmentRows: [
      { id: 'header', y: 0, h: header.height },
      { id: 'slots', y: slotY, h: slots.height },
    ],
    headerH: header.height,
    slotY,
    slotH: slots.height,
    fonts,
    medkitText: medkitSample(mode),
    showName: header.showName,
    showsName(texts) {
      return layoutHeader(fonts, widths.equipment, {
        itemName: texts.itemName || '',
        count: texts.count || '',
        readiness: texts.readiness || '',
        medkit: texts.medkit || '',
      }, dropName).showName;
    },
  };
}

function stackAttempts(width) {
  const modes = [
    { tight: false, slim: false, hintOff: false, gap: HUD_METRICS.stackGap },
    { tight: false, slim: true, hintOff: false, gap: 4 },
    { tight: false, slim: false, hintOff: true, gap: HUD_METRICS.stackGap },
    { tight: false, slim: true, hintOff: true, gap: 4 },
    { tight: true, slim: true, hintOff: true, gap: 4 },
  ];
  return modes.map((mode) => {
    const flow = buildFlow({ sideBySide: false, corner: false, ...mode }, { resource: width, equipment: width });
    return { ...mode, resourceH: flow.resourceH, equipmentH: flow.equipmentH, flow };
  });
}

function sideAttempt(resourceW, equipmentW) {
  const mode = { tight: false, slim: false, hintOff: false, gap: HUD_METRICS.stackGap };
  const flow = buildFlow(
    { sideBySide: true, corner: false, tight: false, slim: false },
    { resource: resourceW, equipment: equipmentW },
  );
  return [{ ...mode, resourceH: flow.resourceH, equipmentH: flow.equipmentH, flow }];
}

function hintReserveFor(width, hintShown) {
  if (!hintShown) return 0;
  const hintH = hintRows(width) * HUD_METRICS.hintRowHeight;
  const clearance = hintH + HUD_METRICS.hintBottom + HUD_METRICS.hintGap - HUD_METRICS.safe;
  if (width > 800) return Math.max(clearance, HUD_METRICS.desktopReserveFloor);
  return clearance;
}

function placeBottom(width, height, sideBySide, attempt, reserve, hintShown) {
  const safe = HUD_METRICS.safe;
  const coreWidth = Math.min(HUD_METRICS.coreMax, Math.max(0, width - safe * 2));
  const coreLeft = (width - coreWidth) / 2;
  const resource = {
    x: coreLeft,
    y: height - safe - reserve - attempt.resourceH,
    width: sideBySide ? Math.min(HUD_METRICS.resourceWidth, coreWidth) : coreWidth,
    height: attempt.resourceH,
  };
  const equipmentWidth = sideBySide ? Math.min(HUD_METRICS.equipmentWidth, coreWidth) : coreWidth;
  const equipment = {
    x: sideBySide ? coreLeft + coreWidth - equipmentWidth : coreLeft,
    y: sideBySide
      ? height - safe - reserve - attempt.equipmentH
      : resource.y - attempt.gap - attempt.equipmentH,
    width: equipmentWidth,
    height: attempt.equipmentH,
  };
  const hintH = hintRows(width) * HUD_METRICS.hintRowHeight;
  const hint = hintShown
    ? {
      x: hintInset(width) / 2,
      y: height - HUD_METRICS.hintBottom - hintH,
      width: Math.max(0, width - hintInset(width)),
      height: hintH,
    }
    : null;
  return {
    resource,
    equipment,
    hint,
    bottomReserve: reserve,
    tight: attempt.tight,
    slim: attempt.slim,
    hintOff: !hintShown,
    stackGap: attempt.gap,
    sideBySide,
    corner: false,
    clockShort: false,
    cornerSplit: false,
    flow: attempt.flow,
  };
}

function bottomClears(placed, obstacles) {
  const blocks = placed.hint ? obstacles.concat(placed.hint) : obstacles;
  const hit = (rect) => blocks.some((obstacle) => rectsOverlap(rect, obstacle));
  return !hit(placed.resource) && !hit(placed.equipment) && !rectsOverlap(placed.resource, placed.equipment);
}

function placeNoticeRect(width, height, clock, objective, groups, controls, crosshair, adjust) {
  const size = noticeSize(width);
  const fallback = width <= HUD_METRICS.noticeNarrowWidth
    ? height * HUD_METRICS.noticeTopNarrow
    : height * HUD_METRICS.noticeTop;
  const at = (y) => ({
    x: (width - size.width) / 2,
    y,
    width: size.width,
    height: size.height,
  });
  const onScreen = (rect) => rect.y >= 0 && rect.y + rect.height <= height + 0.5;
  const misses = (rect, list) => !list.filter(Boolean).some((item) => rectsOverlap(rect, item));
  const groupBottom = Math.max(
    groups.resource.y + groups.resource.height,
    groups.equipment.y + groups.equipment.height,
  );
  // Tall screens keep the 22/24% toast when it already misses the instruments.
  // A blind percentage can cover the objective on a phone. Park it underneath.
  if (!adjust) {
    const parked = at(fallback);
    const blockers = [
      clock,
      objective,
      groups.resource,
      groups.equipment,
      crosshair,
      controls && controls.joystick,
      controls && controls.actions,
    ];
    if (onScreen(parked) && misses(parked, blockers)) return parked;
    const rescued = [
      at(objective.y + objective.height + 8),
      at(clock.y + clock.height + 8),
      at(groupBottom + 8),
    ];
    for (const rect of rescued) {
      if (onScreen(rect) && misses(rect, blockers)) return rect;
    }
    return rescued[0];
  }
  const controlTop = controls ? Math.min(controls.joystick.y, controls.actions.y) : null;
  const required = [clock, objective];
  const groupList = required.concat([groups.resource, groups.equipment]);
  // Touch prefers the slot just under the groups, so the centred marker can sit below the toast.
  // On a short landscape the station strip starts at 65% height. Leave one marker stack above it.
  const markerStack = HUD_METRICS.markerLabelHeight + HUD_METRICS.markerShape + HUD_METRICS.markerGap;
  let lead = 8;
  if (controls && groupBottom + size.height < height * HUD_METRICS.aimBandBottom) {
    const room = height * HUD_METRICS.aimBandBottom - markerStack - size.height - groupBottom;
    if (room < lead) lead = Math.max(0, room);
  }
  const candidates = controls
    ? [groupBottom + lead, groupBottom, objective.y + objective.height + 8, controlTop - size.height, fallback]
    : [fallback, objective.y + objective.height + 8, groupBottom + 8];
  const tiers = controls
    ? [
      groupList.concat([controls.joystick, controls.actions, crosshair]),
      groupList.concat([controls.joystick, controls.actions]),
      groupList,
      required,
    ]
    : [
      groupList.concat([crosshair]),
      required,
    ];
  for (const tier of tiers) {
    for (const y of candidates) {
      const rect = at(y);
      if (onScreen(rect) && misses(rect, tier)) return rect;
    }
  }
  return at(objective.y + objective.height + 8);
}

function noteBox(x, y, width) {
  return {
    x,
    y,
    width,
    height: HUD_METRICS.noteLine,
  };
}

function stackNotes(x, y) {
  const step = HUD_METRICS.noteLine + HUD_METRICS.noteGap;
  const width = HUD_METRICS.noteRefusalWidth;
  return {
    objectiveNote: noteBox(x, y, width),
    localResults: noteBox(x, y + step, width),
    refusal: noteBox(x, y + (2 * step), width),
  };
}

function rowNotes(x, y) {
  const gap = HUD_METRICS.noteGap;
  const objectiveWidth = HUD_METRICS.noteObjectiveWidth;
  const localWidth = HUD_METRICS.noteLocalWidth;
  return {
    objectiveNote: noteBox(x, y, objectiveWidth),
    localResults: noteBox(x + objectiveWidth + gap, y, localWidth),
    refusal: noteBox(x + objectiveWidth + gap + localWidth + gap, y, HUD_METRICS.noteRefusalWidth),
  };
}

function noteList(notes) {
  if (!notes) return [];
  return [notes.objectiveNote, notes.localResults, notes.refusal];
}

/**
 * Maximum-line boxes for the three live channels.
 * Touch landscape may enter the 35–65% band only above the crosshair.
 */
function placeChannelNotes(spec) {
  const width = spec.width;
  const height = spec.height;
  const crosshair = spec.crosshair;
  const coarseLandscape = spec.coarse === true && width > height;
  const obstacles = [
    spec.clock,
    spec.objective,
    spec.resource,
    spec.equipment,
    spec.hint,
    spec.wordmark,
    spec.menu,
    spec.joystick,
    spec.actions,
    crosshair,
  ].filter(Boolean);
  // The drill clock, objective and station use the gutter between the two groups
  // down to the aiming band. A shorter equipment group must not let notes take it.
  if (coarseLandscape && spec.resource && spec.equipment) {
    const left = spec.resource.x + spec.resource.width;
    const right = spec.equipment.x;
    if (right > left + 1) {
      obstacles.push({
        x: left,
        y: 0,
        width: right - left,
        height: height * HUD_METRICS.aimBandTop,
      });
    }
  }
  const band = {
    x: 0,
    y: height * HUD_METRICS.aimBandTop,
    width,
    height: height * (HUD_METRICS.aimBandBottom - HUD_METRICS.aimBandTop),
  };
  const onScreen = (rect) => rect.x >= -0.5
    && rect.y >= -0.5
    && rect.x + rect.width <= width + 0.5
    && rect.y + rect.height <= height + 0.5;
  const stackHeight = (3 * HUD_METRICS.noteLine) + (2 * HUD_METRICS.noteGap);
  const rowWidth = HUD_METRICS.noteObjectiveWidth
    + HUD_METRICS.noteLocalWidth
    + HUD_METRICS.noteRefusalWidth
    + (2 * HUD_METRICS.noteGap);
  const ys = [];
  const pushY = (y) => {
    if (Number.isFinite(y)) ys.push(y);
  };
  pushY(spec.objective.y + spec.objective.height + 8);
  pushY(crosshair.y - stackHeight - 4);
  pushY(crosshair.y + crosshair.height);
  pushY(spec.clock.y + spec.clock.height + 8);
  if (spec.joystick) pushY(spec.joystick.y - HUD_METRICS.noteLine - 4);
  for (let y = 0; y <= height - HUD_METRICS.noteLine; y += 8) pushY(y);
  // Prefer a spot that also misses the toast. On a short desktop the toast
  // covers the only gap, so the second pass keeps the instruments clear.
  const search = (extra) => {
    const blocked = extra ? obstacles.concat(extra) : obstacles;
    const allowed = (rect) => {
      if (!onScreen(rect)) return false;
      if (blocked.some((obstacle) => rectsOverlap(rect, obstacle))) return false;
      if (!coarseLandscape || !rectsOverlap(rect, band)) return true;
      return rect.y + rect.height <= crosshair.y + 0.05 && !rectsOverlap(rect, crosshair);
    };
    const fits = (notes) => noteList(notes).every(allowed);
    const searchX = (boxWidth, y, build) => {
      const maxX = width - boxWidth;
      if (maxX < -0.01 || y < -0.01 || y + HUD_METRICS.noteLine > height + 0.5) return null;
      const centre = Math.max(0, Math.min(maxX, (width - boxWidth) / 2));
      const steps = Math.ceil(maxX / 4);
      for (let step = 0; step <= steps; step += 1) {
        const delta = step * 4;
        const xs = delta === 0 ? [centre] : [centre - delta, centre + delta];
        for (const raw of xs) {
          if (raw < -0.01 || raw > maxX + 0.01) continue;
          const notes = build(Math.max(0, Math.min(maxX, raw)), y);
          if (fits(notes)) return notes;
        }
      }
      return null;
    };
    for (const y of ys) {
      const stacked = searchX(HUD_METRICS.noteRefusalWidth, y, stackNotes);
      if (stacked) return stacked;
      const row = searchX(rowWidth, y, rowNotes);
      if (row) return row;
    }
    return null;
  };
  const found = search(spec.notice) || search(null);
  if (found) return found;
  const fallbackY = Math.max(0, Math.min(height - HUD_METRICS.noteLine, spec.objective.y + spec.objective.height + 8));
  return rowNotes(0, fallbackY);
}

function slotMetrics(equipWidth) {
  const m = HUD_METRICS;
  const wide = slotRowWidth(MEDIUM_SLOT_LABELS, m.slotAdvance12, m.slotGap);
  if (wide <= equipWidth + 0.01) return { font: 12, advance: m.slotAdvance12 };
  return { font: 11, advance: m.slotAdvance10 * 1.1 };
}

const PACK_FIT_TEXT = 'SHIELD · DEPLETED';
const STATION_ENERGY_GAP = 6;

/** Longest strings the header and the pack line have to hold. */
const WORST_TEXT = Object.freeze({
  suit: 'HEAVY',
  pack: PACK_FIT_TEXT,
  slots: MEDIUM_SLOT_LABELS,
  speed: '0',
  itemName: 'Grenade launcher',
  count: 'ENERGY',
  readiness: 'EQUIPPING',
  medkit: 'MED 100%',
});

/** Absolute rectangles for the flow rows. Tracks stay out of the text list. */
function resourceRows(bands) {
  const top = bands.resource ? bands.resource.y : 0;
  const flow = bands.flow;
  const found = (id) => {
    if (!flow) return null;
    const row = flow.resourceRows.find((item) => item.id === id);
    if (!row) return null;
    return { ...row, y: top + row.y };
  };
  return {
    suit: found('suit'),
    motion: found('motion'),
    hp: found('hp'),
    energy: found('energy'),
    pack: found('pack'),
  };
}

function spaceBetween(resource, parts, y, height) {
  const widths = parts.map((part) => equipmentLabelInk(part.text, part.font));
  const sum = widths.reduce((total, width) => total + width, 0);
  const gap = parts.length > 1 ? (resource.width - sum) / (parts.length - 1) : 0;
  let x = resource.x;
  return parts.map((part, index) => {
    const rect = {
      id: part.id,
      role: part.role,
      group: 'resource',
      text: part.text,
      font: part.font,
      x,
      y,
      width: widths[index],
      height,
    };
    x += widths[index] + gap;
    return rect;
  });
}

/**
 * Touch landscape. Resources sit under the wordmark, equipment under the Menu
 * button, and the clock and instruction stay centred between them. Every HUD
 * group ends at or above 35% of the height, clear of the aiming band.
 */
function placeLandscape(width, height, crosshair, controls) {
  const m = HUD_METRICS;
  const chrome = topChrome(width, { hideSubtitle: true });
  const gap = 8;
  const bandTop = height * m.aimBandTop;
  const inset = chrome.wordmark.x;
  const rightEdge = width - inset;
  const centre = width / 2;
  const equipFloor = Math.ceil(slotRowWidth(MEDIUM_SLOT_LABELS, m.slotAdvance10, m.slotGap));
  const half = m.instructionMinWidth / 2 + gap;
  const maxRes = centre - half - inset;
  const maxEquip = rightEdge - (centre + half);
  const resourceW = Math.min(m.resourceWidth, Math.max(equipFloor, maxRes));
  const equipW = Math.min(m.equipmentWidth, Math.max(equipFloor, maxEquip));
  const leftLimit = chrome.wordmark.x + chrome.wordmark.width + gap;
  const rightLimit = chrome.menu.x - gap;
  // The stylesheet centres the short clock. Shrink it so that centred box stays between the wordmark and the Menu button.
  const centreRoom = Math.max(0, 2 * Math.min(centre - leftLimit, rightLimit - centre));
  const clockW = Math.min(m.clockShortWidth, centreRoom);
  const clock = {
    x: (width - clockW) / 2,
    y: chrome.wordmark.y,
    width: clockW,
    height: m.clockShortHeight,
  };
  const resRight = inset + resourceW;
  const equipLeft = rightEdge - equipW;
  const room = Math.max(0, Math.min(centre - gap - resRight, equipLeft - centre - gap));
  const objectiveWidth = Math.min(m.instructionPreferWidth, room * 2);
  let objectiveHeight = m.landscapeObjectiveLines * m.landscapeObjectiveLine;
  let objectiveY = clock.y + clock.height + gap;
  if (objectiveY + objectiveHeight > bandTop) objectiveHeight = m.landscapeObjectiveLine;
  if (objectiveY + objectiveHeight > bandTop) objectiveY = Math.max(0, bandTop - objectiveHeight);
  const objective = {
    x: (width - objectiveWidth) / 2,
    y: objectiveY,
    width: objectiveWidth,
    height: objectiveHeight,
  };
  const wordmarkBottom = chrome.wordmark.y + chrome.wordmark.height;
  const menuBottom = chrome.menu.y + chrome.menu.height;
  // 56px clears the 30px clock, which hangs below the shorter wordmark. Drop only when that top cannot fit.
  let resourceTop = Math.max(wordmarkBottom + 4, 56);
  let equipTop = menuBottom + 4;
  let tight = false;
  const flowFor = (isTight) => buildFlow(
    { sideBySide: false, corner: true, tight: isTight, slim: true },
    { resource: resourceW, equipment: equipW },
  );
  let flow = flowFor(false);
  const entersBand = (top, boxH) => top + boxH > bandTop + 0.05;
  if (entersBand(resourceTop, flow.resourceH) || entersBand(equipTop, flow.equipmentH)) {
    tight = true;
    flow = flowFor(true);
  }
  if (entersBand(resourceTop, flow.resourceH)) resourceTop = wordmarkBottom + 4;
  if (entersBand(resourceTop, flow.resourceH)) resourceTop = wordmarkBottom;
  if (entersBand(equipTop, flow.equipmentH)) equipTop = menuBottom;
  const resourceH = flow.resourceH;
  const equipH = flow.equipmentH;
  const resource = { x: inset, y: resourceTop, width: resourceW, height: resourceH };
  const equipment = { x: equipLeft, y: equipTop, width: equipW, height: equipH };
  const slots = slotMetrics(equipW);
  const placed = {
    resource,
    equipment,
    hint: null,
    bottomReserve: 0,
    tight,
    slim: true,
    hintOff: true,
    stackGap: gap,
    sideBySide: false,
    corner: true,
    clockShort: true,
    cornerSplit: true,
    slotFontSize: slots.font,
    slotAdvance: slots.advance,
    flow,
  };
  const notice = placeNoticeRect(width, height, clock, objective, placed, controls, crosshair, height <= m.shortHeight);
  return { chrome, clock, objective, placed, notice };
}

/** Short meter names. The ink minimum is what keeps "Supply" off "Repair". */
const STATION_LABELS = Object.freeze([
  { key: 'supply', text: 'Supply', min: 44 },
  { key: 'refit', text: 'Refit', min: 36 },
  { key: 'repair', text: 'Repair', min: 44 },
]);

const STATION_PAD = 4;
const STATION_GAP = 2;
const STATION_LINE_H = 14;
const STATION_LABEL_H = 12;
const STATION_BAR_H = 4;

/**
 * A free rectangle. Sizes are tried in order. Each size tries the bottom
 * centre, then the edges of every obstacle, so a one-pixel gap is found
 * without scanning the whole viewport.
 */
function packRect(viewport, sizes, obstacles, margin) {
  const blockers = obstacles.filter(Boolean);
  function fits(rect) {
    if (rect.x < margin - 0.01 || rect.y < margin - 0.01) return false;
    if (rect.x + rect.width > viewport.width - margin + 0.01) return false;
    if (rect.y + rect.height > viewport.height - margin + 0.01) return false;
    return !blockers.some((obstacle) => rectsOverlap(rect, obstacle));
  }
  for (const spec of sizes) {
    const width = Math.min(spec.width, Math.max(0, viewport.width - margin * 2));
    const height = spec.height;
    if (width + 0.01 < spec.width || height + 0.01 < spec.height) continue;
    const maxX = viewport.width - margin - width;
    const maxY = viewport.height - margin - height;
    if (maxX < margin - 0.01 || maxY < margin - 0.01) continue;
    const xs = new Set([margin, maxX, (viewport.width - width) / 2]);
    const ys = new Set([margin, maxY]);
    for (const obstacle of blockers) {
      xs.add(obstacle.x - width);
      xs.add(obstacle.x + obstacle.width);
      ys.add(obstacle.y - height);
      ys.add(obstacle.y + obstacle.height);
    }
    const yList = [...ys].filter((y) => y >= margin - 0.01 && y <= maxY + 0.01).sort((a, b) => b - a);
    const xList = [...xs].filter((x) => x >= margin - 0.01 && x <= maxX + 0.01);
    xList.sort((a, b) => Math.abs(a - (viewport.width - width) / 2) - Math.abs(b - (viewport.width - width) / 2));
    for (const y of yList) {
      for (const x of xList) {
        const rect = { x, y, width, height, compact: spec.compact === true };
        if (fits(rect)) return rect;
      }
    }
  }
  return null;
}

/**
 * Station prompt. Labelled sizes keep three short names on one line.
 * When those do not fit, the prompt is one line plus thin unlabeled bars,
 * still at least 200px wide. Nothing narrower than its content is returned.
 */
function placeStation(viewport, obstacles) {
  const margin = 8;
  const labelled = [
    { width: 280, height: 84, compact: false },
    { width: 260, height: 84, compact: false },
    { width: 240, height: 76, compact: false },
    { width: 220, height: 72, compact: false },
  ];
  const compact = [
    { width: 320, height: 36, compact: true },
    { width: 280, height: 36, compact: true },
    { width: 240, height: 32, compact: true },
    { width: 220, height: 32, compact: true },
    { width: 200, height: 32, compact: true },
  ];
  return packRect(viewport, labelled.concat(compact), obstacles, margin);
}

function fitsRect(rect, viewport, obstacles, margin) {
  if (!rect) return false;
  if (rect.x < margin - 0.01 || rect.y < margin - 0.01) return false;
  if (rect.x + rect.width > viewport.width - margin + 0.01) return false;
  if (rect.y + rect.height > viewport.height - margin + 0.01) return false;
  return !obstacles.some((obstacle) => obstacle && rectsOverlap(rect, obstacle));
}

/**
 * Touch Refit sits on the action cluster, in the row above Shield and Medkit,
 * sharing their right edge. 60×44, then 44×44, then any free spot.
 */
function clusterRefit(viewport, controls, obstacles) {
  if (!controls || !controls.actions || !controls.buttons || controls.buttons.length === 0) return null;
  const margin = 8;
  const gap = rem(HUD_METRICS.touchButtonGapRem);
  const medkit = controls.buttons.find((button) => button.id === 'touch-medkit');
  const shield = controls.buttons.find((button) => button.id === 'touch-shield');
  const anchor = medkit || shield || controls.buttons[controls.buttons.length - 1];
  const rights = [anchor.x + anchor.width, controls.actions.x + controls.actions.width];
  const sizes = [
    { width: Math.max(44, anchor.width), height: anchor.height },
    { width: 60, height: 44 },
    { width: 44, height: 44 },
  ];
  for (const size of sizes) {
    for (const right of rights) {
      const rect = {
        x: right - size.width,
        y: controls.actions.y - gap - size.height,
        width: size.width,
        height: size.height,
      };
      if (fitsRect(rect, viewport, obstacles, margin)) return rect;
    }
  }
  return null;
}

function placeRefit(viewport, obstacles) {
  const margin = 8;
  return packRect(viewport, [
    { width: 60, height: 44, compact: false },
    { width: 44, height: 44, compact: false },
  ], obstacles, margin);
}

/**
 * Last slot on a short coarse landscape: the strip under the aiming band
 * and above the touch controls. The station takes at least 200px. The three
 * notes share what remains, narrower than their full line when they must.
 */
function shareStationStrip(viewport, controls, obstacles, rightLimit) {
  if (!controls || !controls.joystick || !controls.actions) return null;
  const width = viewport.width;
  const height = viewport.height;
  const top = height * HUD_METRICS.aimBandBottom;
  const controlTop = controls.actions.y;
  if (controlTop - top < 32 - 0.01) return null;
  const left = Math.max(8, controls.joystick.x + controls.joystick.width);
  const right = rightLimit == null ? width - 8 : rightLimit;
  const available = right - left;
  const gap = 4;
  const noteGap = HUD_METRICS.noteGap;
  const preferred = [
    HUD_METRICS.noteObjectiveWidth,
    HUD_METRICS.noteLocalWidth,
    HUD_METRICS.noteRefusalWidth,
  ];
  const minNotes = 40 * 3 + noteGap * 2;
  if (available < 200 + gap + minNotes) return null;
  const maxStation = available - gap - minNotes;
  const choices = [320, 280, 240, 220, 200].filter((value) => value <= maxStation + 0.01);
  let stationW = choices.length ? choices[0] : maxStation;
  const sentenceW = equipmentLabelInk(STATION_PROMPT, 12) + STATION_PAD * 2;
  if (stationW + 0.01 < sentenceW && maxStation + 0.01 >= sentenceW) stationW = Math.min(maxStation, sentenceW);
  if (stationW < 200 - 0.01) return null;
  const noteRoom = available - stationW - gap;
  const preferredSum = preferred.reduce((sum, value) => sum + value, 0) + noteGap * 2;
  let widths = preferred.slice();
  if (noteRoom + 0.01 < preferredSum) {
    const scale = (noteRoom - noteGap * 2) / preferred.reduce((sum, value) => sum + value, 0);
    widths = preferred.map((value) => value * scale);
  }
  const station = {
    x: right - stationW,
    y: top,
    width: stationW,
    height: 32,
    compact: true,
  };
  let x = left;
  const placed = widths.map((value) => {
    const rect = { x, y: top, width: value, height: HUD_METRICS.noteLine };
    x += value + noteGap;
    return rect;
  });
  const blockers = obstacles.filter(Boolean);
  const aim = {
    x: 0,
    y: height * HUD_METRICS.aimBandTop,
    width,
    height: height * (HUD_METRICS.aimBandBottom - HUD_METRICS.aimBandTop),
  };
  const rects = [station, ...placed];
  if (rects.some((rect) => blockers.some((obstacle) => rectsOverlap(rect, obstacle)) || rectsOverlap(rect, aim))) {
    return null;
  }
  if (rectsOverlap(station, placed[0]) || rectsOverlap(station, placed[1]) || rectsOverlap(station, placed[2])) return null;
  if (rectsOverlap(placed[0], placed[1]) || rectsOverlap(placed[0], placed[2]) || rectsOverlap(placed[1], placed[2])) return null;
  return {
    station,
    objectiveNote: placed[0],
    localResults: placed[1],
    refusal: placed[2],
  };
}

function meterColumns(station) {
  const inner = Math.max(0, station.width - STATION_PAD * 2);
  const meterW = (inner - STATION_GAP * 2) / 3;
  return [0, 1, 2].map((index) => ({
    x: station.x + STATION_PAD + index * (meterW + STATION_GAP),
    width: Math.max(0, meterW),
  }));
}

/** Line, labels and bars from the tuned station box. They stay inside it. */
function stampStationMeters(bands) {
  const station = bands.station;
  if (!station) return bands;
  const cols = meterColumns(station);
  const innerW = Math.max(0, station.width - STATION_PAD * 2);
  const prompt = stationPromptLines(innerW, 12);
  const wrapped = prompt.length > 1;
  const padY = station.compact && wrapped ? 2 : STATION_PAD;
  const unit = station.compact && wrapped ? 12 : STATION_LINE_H;
  const innerH = Math.max(0, station.height - padY * 2);
  const lineH = Math.min(unit * prompt.length, innerH);
  station.wrapped = wrapped;
  const line = {
    x: station.x + STATION_PAD,
    y: station.y + padY,
    width: innerW,
    height: lineH,
  };
  const afterLine = Math.max(0, innerH - lineH);
  if (station.compact) {
    const gap = afterLine >= STATION_BAR_H + STATION_GAP ? STATION_GAP : 0;
    const barH = Math.min(STATION_BAR_H, Math.max(0, afterLine - gap));
    const barY = line.y + lineH + gap;
    const bars = cols.map((col) => ({ x: col.x, y: barY, width: col.width, height: barH }));
    return {
      ...bands,
      stationLineBox: line,
      stationLabels: [],
      supplyMeter: bars[0],
      refitMeter: bars[1],
      repairMeter: bars[2],
    };
  }
  const labelGap = afterLine >= STATION_LABEL_H + STATION_GAP ? STATION_GAP : 0;
  const labelH = Math.min(STATION_LABEL_H, Math.max(0, afterLine - labelGap));
  const labelY = line.y + lineH + labelGap;
  const afterLabel = Math.max(0, afterLine - labelGap - labelH);
  const barGap = afterLabel >= STATION_BAR_H + STATION_GAP ? STATION_GAP : 0;
  const barH = Math.max(0, afterLabel - barGap);
  const barY = labelY + labelH + barGap;
  const labels = cols.map((col, index) => ({
    key: STATION_LABELS[index].key,
    text: STATION_LABELS[index].text,
    min: STATION_LABELS[index].min,
    x: col.x,
    y: labelY,
    width: col.width,
    height: labelH,
  }));
  const bars = cols.map((col) => ({ x: col.x, y: barY, width: col.width, height: barH }));
  return {
    ...bands,
    stationLineBox: line,
    stationLabels: labels,
    supplyMeter: bars[0],
    refitMeter: bars[1],
    repairMeter: bars[2],
  };
}

/**
 * Reserved rectangles for the live groups. Marker labels stay outside them.
 * Desktop and phone portrait keep the bottom stack. Touch landscape
 * (`pointer: coarse` and width > height) anchors both groups under the top bar.
 */
function layoutClear(bands) {
  const keys = ['wordmark', 'menu', 'clock', 'objective', 'resource', 'equipment', 'hint', 'joystick', 'actions', 'crosshair', 'objectiveNote', 'localResults', 'refusal', 'notice', 'station', 'refit'];
  for (let i = 0; i < keys.length; i += 1) {
    for (let j = i + 1; j < keys.length; j += 1) {
      if (!bands[keys[i]] || !bands[keys[j]]) continue;
      if (rectsOverlap(bands[keys[i]], bands[keys[j]])) return false;
    }
  }
  const meters = ['supplyMeter', 'refitMeter', 'repairMeter'];
  if (bands.station) {
    for (const key of keys) {
      if (!bands[key] || key === 'station') continue;
      if (rectsOverlap(bands.station, bands[key])) return false;
      for (const meter of meters) {
        if (bands[meter] && rectsOverlap(bands[meter], bands[key])) return false;
      }
    }
    if (bands.supplyMeter && bands.refitMeter && rectsOverlap(bands.supplyMeter, bands.refitMeter)) return false;
    if (bands.supplyMeter && bands.repairMeter && rectsOverlap(bands.supplyMeter, bands.repairMeter)) return false;
    if (bands.refitMeter && bands.repairMeter && rectsOverlap(bands.refitMeter, bands.repairMeter)) return false;
  } else return false;
  if (bands.equipment && bands.slotAdvance != null) {
    const row = slotRowWidth(MEDIUM_SLOT_LABELS, bands.slotAdvance, HUD_METRICS.slotGap);
    if (row > bands.equipment.width + 0.01) return false;
  }
  const lines = bands.textLines || [];
  for (let i = 0; i < lines.length; i += 1) {
    for (let j = i + 1; j < lines.length; j += 1) {
      if (rectsOverlap(lines[i], lines[j])) return false;
    }
  }
  return true;
}

const scaleCache = new Map();

function effectiveScales(viewport, options, hud, text) {
  if (!(hud > 1) && !(text > 1)) return { hudScale: hud, textScale: text };
  const key = [
    viewport.width,
    viewport.height,
    options.coarse === true,
    options.drill === true,
    hud,
    text,
    options.safeInset || 0,
  ].join(',');
  const hit = scaleCache.get(key);
  if (hit) return hit;
  const trial = (factor) => ({
    hudScale: hud > 1 ? 1 + (hud - 1) * factor : hud,
    textScale: text > 1 ? 1 + (text - 1) * factor : text,
  });
  const full = layoutBands(viewport, { ...options, ...trial(1), _resolved: true });
  if (layoutClear(full)) {
    const result = trial(1);
    scaleCache.set(key, result);
    return result;
  }
  let lo = 0;
  let hi = 1;
  for (let step = 0; step < 10; step += 1) {
    const mid = (lo + hi) / 2;
    const bands = layoutBands(viewport, { ...options, ...trial(mid), _resolved: true });
    if (layoutClear(bands)) lo = mid;
    else hi = mid;
  }
  const result = trial(lo);
  scaleCache.set(key, result);
  return result;
}

export function layoutBands(viewport, options = {}) {
  const width = Math.max(0, viewport.width || 0);
  const height = Math.max(0, viewport.height || 0);
  const requestedHud = Number.isFinite(options.hudScale) ? options.hudScale : 1;
  const requestedText = Number.isFinite(options.textScale) ? options.textScale : 1;
  if (options._resolved !== true && (requestedHud > 1 || requestedText > 1)) {
    const effective = effectiveScales(viewport, options, requestedHud, requestedText);
    const laid = layoutBands(viewport, {
      ...options,
      hudScale: effective.hudScale,
      textScale: effective.textScale,
      _resolved: true,
    });
    laid.requestedHudScale = requestedHud;
    laid.requestedTextScale = requestedText;
    laid.effectiveHudScale = effective.hudScale;
    laid.effectiveTextScale = effective.textScale;
    return laid;
  }
  const coarse = options.coarse === true;
  const safe = HUD_METRICS.safe;
  const coreWidth = Math.min(HUD_METRICS.coreMax, Math.max(0, width - safe * 2));
  const coreLeft = (width - coreWidth) / 2;
  let chrome = topChrome(width);
  const crosshair = crosshairExclusion({ width, height });
  let clock = placeClock(width, chrome, crosshair);
  let objective = placeObjective(width, clock, crosshair, chrome);
  const wide = width >= safe * 2 + HUD_METRICS.resourceWidth + HUD_METRICS.equipmentWidth + 16;
  const controls = coarse ? touchControlRects({ width, height }) : null;
  const obstacles = [crosshair, clock, objective, chrome.wordmark, chrome.menu];
  if (controls) obstacles.push(controls.joystick, controls.actions);
  const stackedW = coreWidth;
  const sideResourceW = Math.min(HUD_METRICS.resourceWidth, coreWidth);
  const sideEquipmentW = Math.min(HUD_METRICS.equipmentWidth, coreWidth);
  const attempts = wide ? sideAttempt(sideResourceW, sideEquipmentW) : stackAttempts(stackedW);
  let chosen = null;
  let clear = false;
  let notice = null;
  if (coarse && width > height && controls) {
    const landscape = placeLandscape(width, height, crosshair, controls);
    chosen = landscape.placed;
    clock = landscape.clock;
    objective = landscape.objective;
    chrome = landscape.chrome;
    notice = landscape.notice;
    clear = true;
  }
  for (const attempt of attempts) {
    if (clear) break;
    const hintShown = !coarse && !attempt.hintOff;
    const reserve = coarse ? HUD_METRICS.touchReserve : hintReserveFor(width, hintShown);
    chosen = placeBottom(width, height, wide, attempt, reserve, hintShown);
    if (bottomClears(chosen, obstacles)) {
      clear = true;
      break;
    }
  }
  if (!clear && coarse && controls) {
    const controlTop = Math.min(controls.joystick.y, controls.actions.y);
    const reserve = Math.max(0, height - controlTop + HUD_METRICS.controlGap - safe);
    const second = wide
      ? sideAttempt(sideResourceW, sideEquipmentW).map((attempt) => ({ attempt, side: true })).concat(stackAttempts(stackedW).map((attempt) => ({ attempt, side: false })))
      : stackAttempts(stackedW).map((attempt) => ({ attempt, side: false }));
    for (const entry of second) {
      chosen = placeBottom(width, height, entry.side, entry.attempt, reserve, false);
      if (bottomClears(chosen, obstacles)) {
        clear = true;
        break;
      }
    }
  }
  if (!notice) {
    notice = placeNoticeRect(
      width,
      height,
      clock,
      objective,
      chosen,
      controls,
      crosshair,
      height <= HUD_METRICS.shortHeight,
    );
  }
  let notes = placeChannelNotes({
    width,
    height,
    coarse,
    clock,
    objective,
    resource: chosen.resource,
    equipment: chosen.equipment,
    hint: chosen.hint,
    wordmark: chrome.wordmark,
    menu: chrome.menu,
    crosshair,
    notice,
    joystick: controls ? controls.joystick : null,
    actions: controls ? controls.actions : null,
  });

  const buttonObstacles = controls && controls.buttons ? controls.buttons : [];
  const sharedObstacles = [
    chrome.wordmark,
    chrome.menu,
    clock,
    objective,
    chosen.resource,
    chosen.equipment,
    chosen.hint,
    controls ? controls.joystick : null,
    controls ? controls.actions : null,
    ...buttonObstacles,
    crosshair,
    notice,
    notes.objectiveNote,
    notes.localResults,
    notes.refusal,
  ].filter(Boolean);
  const aimBand = coarse ? {
    x: 0,
    y: height * HUD_METRICS.aimBandTop,
    width,
    height: height * (HUD_METRICS.aimBandBottom - HUD_METRICS.aimBandTop),
  } : null;
  const stationObstacles = aimBand ? sharedObstacles.concat(aimBand) : sharedObstacles;
  const noteRects = [notes.objectiveNote, notes.localResults, notes.refusal];
  const preferredRefit = coarse && controls
    ? clusterRefit({ width, height }, controls, sharedObstacles.filter((obstacle) => !noteRects.includes(obstacle)))
    : null;
  let station = placeStation(
    { width, height },
    preferredRefit ? stationObstacles.concat(preferredRefit) : stationObstacles,
  );
  let refit = null;
  if (coarse) {
    const withStation = station ? sharedObstacles.concat(station) : sharedObstacles;
    if (preferredRefit && fitsRect(preferredRefit, { width, height }, withStation, 8)) refit = preferredRefit;
    if (!refit) refit = station ? placeRefit({ width, height }, withStation) : null;
    if (!refit) {
      const parked = placeRefit({ width, height }, sharedObstacles);
      if (parked) {
        const again = placeStation({ width, height }, stationObstacles.concat(parked));
        if (again) {
          station = again;
          refit = parked;
        }
      }
    }
  }
  if (!station && controls) {
    const stripObstacles = stationObstacles.filter((obstacle) => (
      obstacle !== notes.objectiveNote
      && obstacle !== notes.localResults
      && obstacle !== notes.refusal
    ));
    if (preferredRefit) stripObstacles.push(preferredRefit);
    const sharedStrip = shareStationStrip(
      { width, height },
      controls,
      stripObstacles,
      preferredRefit ? preferredRefit.x - 4 : null,
    );
    if (sharedStrip) {
      const previous = notes;
      station = sharedStrip.station;
      notes = {
        objectiveNote: sharedStrip.objectiveNote,
        localResults: sharedStrip.localResults,
        refusal: sharedStrip.refusal,
      };
      const blockers = [
        ...sharedObstacles.filter((obstacle) => (
          obstacle !== previous.objectiveNote
          && obstacle !== previous.localResults
          && obstacle !== previous.refusal
        )),
        station,
        notes.objectiveNote,
        notes.localResults,
        notes.refusal,
      ];
      refit = preferredRefit && fitsRect(preferredRefit, { width, height }, blockers, 8)
        ? preferredRefit
        : placeRefit({ width, height }, blockers);
    }
  }
  let tuned = applyLayoutTune({
    clock,
    objective,
    wordmark: chrome.wordmark,
    menu: chrome.menu,
    resource: chosen.resource,
    equipment: chosen.equipment,
    hint: chosen.hint,
    crosshair,
    joystick: controls ? controls.joystick : null,
    actions: controls ? controls.actions : null,
    touchButtons: controls ? controls.buttons : [],
    refit,
    notice,
    objectiveNote: notes.objectiveNote,
    localResults: notes.localResults,
    refusal: notes.refusal,
    station,
    coreLeft,
    coreWidth,
    bottomReserve: chosen.bottomReserve,
    sideBySide: chosen.sideBySide,
    tight: chosen.tight,
    slim: chosen.slim,
    hintOff: chosen.hintOff,
    corner: chosen.corner,
    clockShort: chosen.clockShort,
    cornerSplit: chosen.cornerSplit,
    slotFontSize: chosen.slotFontSize || (chosen.sideBySide ? 16 : 12),
    slotAdvance: chosen.slotAdvance || (chosen.sideBySide ? HUD_METRICS.slotAdvance16 : HUD_METRICS.slotAdvance12),
    titleCompact: !chrome.showSubtitle,
    stackGap: chosen.stackGap,
    flow: chosen.flow,
    medkitOnRow: false,
    nameCap: (!chosen.corner && !chosen.sideBySide) ? 0 : HUD_METRICS.slotNameCap,
    safe,
  }, { width, height }, options);
  const growX = Number.isFinite(options.hudScale) ? options.hudScale : 1;
  const growY = growX * (Number.isFinite(options.textScale) ? options.textScale : 1);
  if (growX > 1 || growY > 1) settleAnchored(tuned, { width, height });
  tuned = stampEquipmentLabel(stampStationMeters(tuned));
  const read = stampReadouts(tuned);
  const laid = options.drill === true ? applyDrillLayout(read, { width, height }) : read;
  laid.requestedHudScale = requestedHud;
  laid.requestedTextScale = requestedText;
  laid.effectiveHudScale = requestedHud;
  laid.effectiveTextScale = requestedText;
  return laid;
}

const TUNE_BOXES = ['clock', 'objective', 'resource', 'equipment', 'hint', 'notice', 'objectiveNote', 'localResults', 'refusal', 'station'];

const DRILL_MODE_H = 20;
const DRILL_LINE_H = 16;
const DRILL_GAP = 4;
const DRILL_BAR_H = 8;
const DRILL_TICK_W = 2;
/**
 * The three drill objectives, in priority order. Wrapping is allowed.
 * Widths are the SF system font at semibold, no tracking, rounded up so a
 * box that passes this model holds the painted line.
 */
export const DRILL_OBJECTIVES = Object.freeze([
  'RESTORE HOME STATION',
  'STATION ONLINE · CONTINUE TO FULL REPAIR OR RESTART',
  'STATION FULLY REPAIRED',
]);

const DRILL_WORD_WIDTH = {
  12: { STATION: 53, ONLINE: 46, '·': 4, CONTINUE: 65, TO: 17, FULL: 31, REPAIR: 44, OR: 18, RESTART: 55, RESTORE: 56, HOME: 37, FULLY: 38, REPAIRED: 60 },
  14: { STATION: 60, ONLINE: 53, '·': 5, CONTINUE: 74, TO: 20, FULL: 35, REPAIR: 50, OR: 21, RESTART: 63, RESTORE: 65, HOME: 43, FULLY: 43, REPAIRED: 69 },
  16: { STATION: 68, ONLINE: 59, '·': 5, CONTINUE: 84, TO: 22, FULL: 39, REPAIR: 56, OR: 23, RESTART: 71, RESTORE: 73, HOME: 48, FULLY: 49, REPAIRED: 77 },
  18: { STATION: 76, ONLINE: 66, '·': 6, CONTINUE: 93, TO: 25, FULL: 44, REPAIR: 62, OR: 26, RESTART: 79, RESTORE: 81, HOME: 54, FULLY: 54, REPAIRED: 86 },
};
const DRILL_SPACE = { 12: 4, 14: 4, 16: 4, 18: 5 };
const DRILL_OBJECTIVE_LINE = { 12: 16, 14: 18, 16: 20, 18: 24 };
/** "REPAIR DRILL" at weight 650 with .08em tracking, rounded up. */
const DRILL_MODE_WIDTH = { 12: 95, 14: 109, 16: 122, 18: 136 };
const DRILL_MODE_LINE = { 12: 16, 14: 18, 16: 20, 18: 20 };
/**
 * Station line at regular weight with tabular figures.
 * Compact 12 drops tracking so the widest reading fits a 136px gutter.
 */
const DRILL_STATION_METRICS = {
  full: {
    14: { width: 232, tracking: 0.04, line: 16 },
    12: { width: 203, tracking: 0.04, line: 14 },
  },
  compact: {
    14: { width: 158, tracking: 0.04, line: 16 },
    12: { width: 128, tracking: 0, line: 14 },
  },
};

function drillWordWidth(word, font) {
  const table = DRILL_WORD_WIDTH[font];
  const width = table && table[word];
  return width == null ? String(word).length * font : width;
}

/** Width of one unwrapped line at a drill objective size. */
export function drillLineWidth(text, font) {
  const space = DRILL_SPACE[font] || 4;
  const parts = String(text).split(' ');
  let width = 0;
  for (let index = 0; index < parts.length; index += 1) {
    if (index > 0) width += space;
    width += drillWordWidth(parts[index], font);
  }
  return width;
}

/** Word wrap used by the drill layout. A line never exceeds `width` unless one word does. */
export function drillWrappedLines(text, width, font) {
  const words = String(text).split(' ').filter((word) => word.length > 0);
  const lines = [];
  let current = '';
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (current && drillLineWidth(next, font) > width) {
      lines.push(current);
      current = word;
    } else current = next;
  }
  if (current) lines.push(current);
  return lines.length ? lines : [''];
}

export function drillObjectiveLine(font) {
  return DRILL_OBJECTIVE_LINE[font] || 0;
}

/** Ink width of the station reading the layout actually paints. */
export function drillStationInk(form, font) {
  const row = DRILL_STATION_METRICS[form] && DRILL_STATION_METRICS[form][font];
  return row ? row.width : Infinity;
}

function drillStationMetrics(form, font) {
  return (DRILL_STATION_METRICS[form] && DRILL_STATION_METRICS[form][font]) || null;
}

function objectiveBlock(width, font) {
  const line = drillObjectiveLine(font);
  let count = 0;
  let widest = 0;
  let overflow = false;
  for (const sentence of DRILL_OBJECTIVES) {
    const lines = drillWrappedLines(sentence, width, font);
    count = Math.max(count, lines.length);
    for (const row of lines) {
      const ink = drillLineWidth(row, font);
      widest = Math.max(widest, ink);
      if (ink > width) overflow = true;
    }
  }
  return { line, count, height: count * line, widest, overflow };
}

/**
 * Slot-label strip. It is the slot row of the equipment column, the same
 * rectangle in the drill and the exercise. Drill layout does not move equipment.
 */
function stampEquipmentLabel(bands) {
  const equipment = bands.equipment;
  const flow = bands.flow;
  if (!equipment || !flow) return { ...bands, labelRow: null };
  return {
    ...bands,
    labelRow: {
      x: equipment.x,
      y: equipment.y + flow.slotY,
      width: equipment.width,
      height: flow.slotH,
    },
  };
}

function xRangesOverlap(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x;
}

/**
 * Drill station children. Stamped after the tune, so a scale factor cannot
 * pull the tick off the bar. The default layout never calls this.
 */
function stampDrillStation(station, lineH = DRILL_LINE_H, gap = DRILL_GAP) {
  if (!station || !(station.width > 0) || !(station.height > 0)) return null;
  const usedLine = Math.min(lineH, station.height);
  const usedGap = station.height >= usedLine + gap + 1 ? gap : 0;
  const barH = Math.min(DRILL_BAR_H, Math.max(0, station.height - usedLine - usedGap));
  const line = { x: station.x, y: station.y, width: station.width, height: usedLine };
  const bar = {
    x: station.x,
    y: station.y + usedLine + usedGap,
    width: station.width,
    height: barH,
  };
  const fraction = STATION_MAX_HP > 0 ? STATION_REENABLE_HP / STATION_MAX_HP : 0;
  const tickW = Math.min(DRILL_TICK_W, bar.width);
  let tickX = bar.x + fraction * bar.width - tickW / 2;
  if (tickX < bar.x) tickX = bar.x;
  if (tickX + tickW > bar.x + bar.width) tickX = bar.x + bar.width - tickW;
  const tick = { x: tickX, y: bar.y, width: tickW, height: bar.height };
  return { ...station, line, bar, tick, tickFraction: fraction };
}

function drillCopyFrom(spec, block) {
  return {
    objectiveFont: spec.objectiveFont,
    objectiveLine: block.line,
    objectiveLines: block.count,
    stationForm: spec.form,
    stationFont: spec.stationFont,
    stationLine: spec.stationLine,
    stationTextWidth: spec.stationWidth,
    stationTracking: spec.stationTracking,
    modeFont: spec.modeFont,
    modeLine: spec.modeLine,
    modeTextWidth: spec.modeWidth,
    fits: spec.fits === true,
  };
}

/** Larger type and the full station reading win. Tracking and line height come from the same tables the test uses. */
function drillCandidates() {
  const list = [];
  for (const objectiveFont of [18, 16, 14, 12]) {
    for (const form of ['full', 'compact']) {
      for (const stationFont of [14, 12]) {
        for (const modeFont of [18, 16, 14, 12]) {
          const modeLines = [DRILL_MODE_LINE[modeFont]];
          if (modeFont >= 16 && modeFont < DRILL_MODE_LINE[modeFont]) modeLines.push(modeFont);
          for (const modeLine of modeLines) {
            for (const gap of [2, 1]) {
              const station = drillStationMetrics(form, stationFont);
              if (!station) continue;
              list.push({
                objectiveFont,
                form,
                stationFont,
                stationLine: station.line,
                stationWidth: station.width,
                stationTracking: station.tracking,
                modeFont,
                modeLine,
                modeWidth: DRILL_MODE_WIDTH[modeFont],
                gap,
              });
            }
          }
        }
      }
    }
  }
  return list;
}

function gutterColumn(bands, viewport) {
  const left = Math.max(bands.resource.x + bands.resource.width, bands.wordmark.x + bands.wordmark.width);
  const right = Math.min(bands.equipment.x, bands.menu.x);
  const top = Math.min(bands.wordmark.y, bands.clock.y);
  let bottom = viewport.height * HUD_METRICS.aimBandTop;
  const column = { x: left, y: top, width: right - left };
  const obstacles = [
    bands.notice, bands.objectiveNote, bands.localResults, bands.refusal,
    bands.station, bands.refit, bands.crosshair, bands.joystick, bands.actions, bands.hint,
    ...(bands.touchButtons || []),
  ];
  for (const obstacle of obstacles) {
    if (!obstacle || !(obstacle.width > 0) || !(obstacle.height > 0)) continue;
    if (!xRangesOverlap(column, obstacle)) continue;
    if (obstacle.y > top && obstacle.y < bottom) bottom = obstacle.y;
  }
  return { x: left, y: top, width: right - left, height: bottom - top };
}

function energyRowBox(bands) {
  const resource = bands.resource;
  const rows = resourceRows(bands);
  if (!resource || !rows.energy) return null;
  const font = rows.energy.value;
  const width = equipmentLabelInk('100%', font);
  return {
    x: resource.x + resource.width - width,
    y: rows.energy.y,
    width,
    height: rows.energy.h,
  };
}

function placePack(bands) {
  const resource = bands.resource;
  const row = resourceRows(bands).pack;
  if (!resource || !row) return { visible: false, font: 0, box: null };
  const ink = equipmentLabelInk(PACK_FIT_TEXT, row.font);
  if (ink > resource.width + 0.01) return { visible: false, font: row.font, box: null };
  if (row.y + row.h > resource.y + resource.height + 0.01) return { visible: false, font: row.font, box: null };
  return {
    visible: true,
    font: row.font,
    box: { x: resource.x, y: row.y, width: ink, height: row.h },
  };
}

function paintEquipment(bands, equipment, slots, texts) {
  const fonts = bands.flow.fonts;
  const header = layoutHeader(fonts, equipment.width, texts, bands.sideBySide !== true);
  const lines = header.placed.map((item) => ({
    id: item.id,
    role: item.role,
    group: 'equipment',
    text: item.text,
    font: item.font,
    x: equipment.x + item.x,
    y: equipment.y + item.y,
    width: item.width,
    height: item.height,
  }));
  const laid = layoutSlotLines(slots, fonts, equipment.width);
  if (!(laid.height > 0)) return lines;
  const originY = equipment.y + header.height + FLOW_GAP;
  laid.lines.forEach((row, rowIndex) => {
    const y = originY + rowIndex * (laid.rowH + FLOW_GAP);
    for (const cell of row) {
      lines.push({
        id: `key-${cell.key}`,
        role: 'slot-key',
        group: 'equipment',
        text: cell.key,
        font: fonts.key,
        x: equipment.x + cell.x,
        y,
        width: cell.keyW,
        height: laid.rowH,
      });
      lines.push({
        id: `name-${cell.key}`,
        role: 'slot-name',
        group: 'equipment',
        text: cell.name,
        font: fonts.slot,
        x: equipment.x + cell.x + cell.keyW + KEY_GAP,
        y,
        width: cell.nameW,
        height: laid.rowH,
      });
    }
  });
  return lines;
}

/**
 * One rectangle per painted text line in the resource group and the equipment
 * header, at the font size the stylesheet uses. Width is the ink of `text`.
 */
export function paintedTextLines(bands, spec = {}) {
  const resource = bands.resource;
  const equipment = bands.equipment;
  const rows = resourceRows(bands);
  const suit = spec.suit || WORST_TEXT.suit;
  const speed = spec.speed == null ? WORST_TEXT.speed : String(spec.speed);
  const packText = spec.pack || WORST_TEXT.pack;
  const slots = spec.slots || WORST_TEXT.slots;
  const itemName = spec.itemName || WORST_TEXT.itemName;
  const count = spec.count || WORST_TEXT.count;
  const readiness = spec.readiness || WORST_TEXT.readiness;
  const medkit = spec.medkit || (bands.flow ? bands.flow.medkitText : WORST_TEXT.medkit);
  const lines = [];
  if (resource && rows.suit && !bands.tight) {
    lines.push(...spaceBetween(resource, [
      { id: 'suit', role: 'suit', text: suit, font: rows.suit.suit },
      { id: 'speed', role: 'speed', text: speed, font: rows.suit.speed },
      { id: 'unit', role: 'unit', text: 'KM/H', font: rows.suit.unit },
    ], rows.suit.y, rows.suit.h));
  }
  if (resource && rows.motion && bands.sideBySide) {
    const text = 'AIRBORNE + JETS';
    lines.push({
      id: 'motion',
      role: 'motion',
      group: 'resource',
      text,
      font: rows.motion.font,
      x: resource.x,
      y: rows.motion.y,
      width: equipmentLabelInk(text, rows.motion.font),
      height: rows.motion.h,
    });
  }
  if (resource && rows.hp) {
    lines.push(...spaceBetween(resource, [
      { id: 'hp-label', role: 'hp-label', text: 'HP', font: rows.hp.label },
      { id: 'hp-value', role: 'hp-value', text: '200 / 200', font: rows.hp.value },
    ], rows.hp.y, rows.hp.h));
  }
  if (resource && rows.energy) {
    lines.push(...spaceBetween(resource, [
      { id: 'energy-label', role: 'energy-label', text: 'ENERGY', font: rows.energy.label },
      { id: 'energy-value', role: 'energy-value', text: '100%', font: rows.energy.value },
    ], rows.energy.y, rows.energy.h));
  }
  if (resource && rows.pack && bands.packVisible !== false) {
    const font = rows.pack.font;
    const ink = equipmentLabelInk(packText, font);
    if (ink <= resource.width + 0.01) {
      lines.push({
        id: 'pack',
        role: 'pack',
        group: 'resource',
        text: packText,
        font,
        x: resource.x,
        y: rows.pack.y,
        width: ink,
        height: rows.pack.h,
      });
    }
  }
  if (equipment && bands.flow) {
    lines.push(...paintEquipment(bands, equipment, slots, {
      itemName, count, readiness, medkit,
    }));
  }
  return lines;
}

function equipmentChecks(bands) {
  const width = bands.equipment ? bands.equipment.width : 0;
  const medkit = bands.flow ? bands.flow.medkitText : WORST_TEXT.medkit;
  const readyFont = bands.flow ? bands.flow.fonts.readiness : 11;
  const lines = paintedTextLines(bands, {
    ...WORST_TEXT,
    medkit,
    readiness: 'EQUIPPING',
  }).filter((line) => line.group === 'equipment' && line.role !== 'slot-key' && line.role !== 'slot-name');
  const byRow = new Map();
  for (const line of lines) {
    const key = String(line.y);
    if (!byRow.has(key)) byRow.set(key, []);
    byRow.get(key).push(line);
  }
  const checks = [];
  for (const row of byRow.values()) {
    const parts = row.map((line) => ({ text: line.text, font: line.font }));
    let ink = 0;
    for (let index = 0; index < row.length; index += 1) {
      if (index > 0) ink += row[index].x - (row[index - 1].x + row[index - 1].width);
      ink += row[index].width;
    }
    checks.push({ parts, gap: HEADER_GAP, height: textLine(readyFont), ink, width });
  }
  const extras = ['Cannot target yourself', 'Release to recharge', 'COOLDOWN'];
  for (const text of extras) {
    checks.push({
      parts: [{ text, font: readyFont }],
      gap: 0,
      height: textLine(readyFont),
      ink: equipmentLabelInk(text, readyFont),
      width,
    });
  }
  return checks;
}

/**
 * Pack sentence, energy percent and equipment lines, inside the rectangles
 * layoutBands already chose. This does not move a group.
 */
function stampReadouts(bands) {
  const pack = placePack(bands);
  const next = {
    ...bands,
    energyReadout: energyRowBox(bands),
    packBox: pack.box,
    packVisible: pack.visible === true,
    packFont: pack.font,
    chipFont: 12,
  };
  return {
    ...next,
    equipmentCopy: equipmentChecks(next),
    textLines: paintedTextLines(next, {
      ...WORST_TEXT,
      medkit: next.flow ? next.flow.medkitText : WORST_TEXT.medkit,
    }),
  };
}

function packGutter(bands, viewport) {
  const column = gutterColumn(bands, viewport);
  if (!(column.width > 0) || !(column.height > 0)) return null;
  const stationRoom = column.width - STATION_ENERGY_GAP;
  for (const spec of drillCandidates()) {
    if (spec.modeWidth > column.width) continue;
    if (spec.stationWidth > stationRoom) continue;
    const block = objectiveBlock(column.width, spec.objectiveFont);
    if (block.overflow || !(block.height > 0)) continue;
    const total = spec.modeLine + spec.gap + block.height + spec.gap + spec.stationLine + spec.gap + DRILL_BAR_H;
    if (total > column.height + 0.01) continue;
    let y = column.y;
    const clock = { x: column.x, y, width: column.width, height: spec.modeLine };
    y += spec.modeLine + spec.gap;
    const objective = { x: column.x, y, width: column.width, height: block.height };
    y += block.height + spec.gap;
    const station = {
      x: column.x + STATION_ENERGY_GAP,
      y,
      width: stationRoom,
      height: spec.stationLine + spec.gap + DRILL_BAR_H,
    };
    return {
      clock,
      objective,
      station,
      gap: spec.gap,
      line: spec.stationLine,
      copy: drillCopyFrom({ ...spec, fits: true }, block),
    };
  }
  return null;
}

function fitWide(bands) {
  const sourceClock = bands.clock;
  const objective = { ...bands.objective };
  const modeHeight = Math.min(DRILL_MODE_H, sourceClock.height);
  const clock = { ...sourceClock, height: modeHeight };
  const station = {
    x: sourceClock.x,
    y: sourceClock.y + modeHeight,
    width: sourceClock.width,
    height: Math.max(0, sourceClock.height - modeHeight),
  };
  for (const spec of drillCandidates()) {
    if (spec.modeWidth > clock.width || spec.modeLine > clock.height) continue;
    if (spec.stationWidth > station.width || spec.stationLine > station.height) continue;
    const block = objectiveBlock(objective.width, spec.objectiveFont);
    if (block.overflow || block.height > objective.height + 0.01) continue;
    const copy = drillCopyFrom({ ...spec, fits: true }, block);
    return { clock, objective, station, gap: DRILL_GAP, line: spec.stationLine, copy };
  }
  const fallback = drillCandidates()[drillCandidates().length - 1];
  const block = objectiveBlock(objective.width, fallback.objectiveFont);
  return {
    clock,
    objective,
    station,
    gap: DRILL_GAP,
    line: fallback.stationLine,
    copy: drillCopyFrom({ ...fallback, fits: false }, block),
  };
}

/**
 * Drill geometry after the tune. A tall clock keeps the objective where the
 * exercise put it and gives the station the rest of the clock. Touch landscape
 * packs the mode, the wrapped objective and the station line into the gutter
 * between the resource group and the equipment group, stopping at the aim
 * band or the first note that sits in that column. Equipment does not move.
 */
function applyDrillLayout(bands, viewport) {
  const gutter = bands.corner === true ? packGutter(bands, viewport) : null;
  const packed = gutter || fitWide(bands);
  const copy = gutter || bands.corner !== true ? packed.copy : { ...packed.copy, fits: false };
  return {
    ...bands,
    clock: packed.clock,
    objective: packed.objective,
    drillStation: stampDrillStation(packed.station, packed.line, packed.gap),
    drillCopy: copy,
  };
}

/** Longest station sentence. The strip wraps it. It does not ellipsis it. */
export const STATION_PROMPT = 'Station destroyed — Repair required';

/** Lines of the station sentence at `width`. One line when it fits, otherwise a word wrap. */
export function stationPromptLines(width, font = 12) {
  const text = STATION_PROMPT;
  if (!(width > 0)) return [text];
  if (equipmentLabelInk(text, font) <= width + 0.01) return [text];
  const words = text.split(' ');
  const lines = [];
  let current = '';
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (current && equipmentLabelInk(next, font) > width + 0.01) {
      lines.push(current);
      current = word;
    } else current = next;
  }
  if (current) lines.push(current);
  return lines.length ? lines : [text];
}

function edgeAnchor(rect, viewport) {
  const cx = (rect.x + rect.width / 2) / Math.max(1, viewport.width);
  const cy = (rect.y + rect.height / 2) / Math.max(1, viewport.height);
  return {
    x: cx < 0.4 ? 'left' : cx > 0.6 ? 'right' : 'center',
    y: cy < 0.4 ? 'top' : cy > 0.6 ? 'bottom' : 'mid',
  };
}

function scaleFromAnchor(rect, sx, sy, anchor) {
  const width = rect.width * sx;
  const height = rect.height * sy;
  let x = rect.x;
  let y = rect.y;
  if (anchor.x === 'right') x = rect.x + rect.width - width;
  else if (anchor.x === 'center') x = rect.x + (rect.width - width) / 2;
  if (anchor.y === 'bottom') y = rect.y + rect.height - height;
  else if (anchor.y === 'mid') y = rect.y + (rect.height - height) / 2;
  return { ...rect, x, y, width, height, anchor };
}

function clampAnchored(rect, viewport, margin) {
  let { x, y, width, height } = rect;
  const maxW = Math.max(1, viewport.width - margin * 2);
  const maxH = Math.max(1, viewport.height - margin * 2);
  if (width > maxW) {
    width = maxW;
    x = margin;
  }
  if (height > maxH) {
    height = maxH;
    y = margin;
  }
  if (x < margin) x = margin;
  if (y < margin) y = margin;
  if (x + width > viewport.width - margin) x = viewport.width - margin - width;
  if (y + height > viewport.height - margin) y = viewport.height - margin - height;
  return { ...rect, x, y, width, height };
}

function scaleAboutCenter(rect, sx, sy) {
  const width = rect.width * sx;
  const height = rect.height * sy;
  return {
    ...rect,
    x: rect.x + (rect.width - width) / 2,
    y: rect.y + (rect.height - height) / 2,
    width,
    height,
  };
}

function unscaleAboutCenter(rect, sx, sy) {
  const width = sx === 0 ? rect.width : rect.width / sx;
  const height = sy === 0 ? rect.height : rect.height / sy;
  return {
    x: rect.x - width * (1 - sx) / 2,
    y: rect.y - height * (1 - sy) / 2,
    width,
    height,
  };
}

/** Grow a group about its centre. The layout rect is already the grown box. */
function paintGrownGroup(node, rect, grow, sx, sy, wasGrown, restoreTransform) {
  if (!node || !rect || !(rect.width > 0) || !(rect.height > 0)) return;
  if (!grow) {
    if (wasGrown) {
      writeStyle(node, 'transform', restoreTransform || '');
      writeStyle(node, 'transform-origin', '');
    }
    return;
  }
  const box = unscaleAboutCenter(rect, sx, sy);
  writeStyle(node, 'left', `${box.x}px`);
  writeStyle(node, 'top', `${box.y}px`);
  writeStyle(node, 'width', `${box.width}px`);
  writeStyle(node, 'height', `${box.height}px`);
  writeStyle(node, 'right', 'auto');
  writeStyle(node, 'bottom', 'auto');
  writeStyle(node, 'transform', `scale(${sx}, ${sy})`);
  writeStyle(node, 'transform-origin', 'center center');
}

/** Cut the part of a box that sits outside the safe margin. The rest stays put. */
function pullInside(rect, viewport, margin) {
  let { x, y, width, height } = rect;
  if (x < margin) {
    width -= margin - x;
    x = margin;
  }
  const right = viewport.width - margin;
  if (x + width > right) width = right - x;
  if (y < margin) {
    height -= margin - y;
    y = margin;
  }
  const bottom = viewport.height - margin;
  if (y + height > bottom) height = bottom - y;
  return {
    ...rect,
    x,
    y,
    width: Math.max(0, width),
    height: Math.max(0, height),
  };
}

/**
 * Identity tune (scale 1, text 1, inset 0) returns the same object.
 * Factors below 1 only shrink a box about its centre, which cannot create
 * an overlap. The inset only removes the outer strip.
 */
export function applyLayoutTune(bands, viewport, options = {}) {
  const hudScale = options.hudScale == null ? 1 : options.hudScale;
  const textScale = options.textScale == null ? 1 : options.textScale;
  const safeInset = options.safeInset == null ? 0 : options.safeInset;
  if (hudScale === 1 && textScale === 1 && safeInset === 0) return bands;
  const next = { ...bands };
  const sx = hudScale;
  const sy = hudScale * textScale;
  const grow = sx > 1 || sy > 1;
  for (const key of TUNE_BOXES) {
    if (!next[key]) continue;
    if (grow) {
      const anchor = edgeAnchor(bands[key], viewport);
      next[key] = clampAnchored(scaleFromAnchor(bands[key], sx, sy, anchor), viewport, HUD_METRICS.safe);
    } else {
      next[key] = scaleAboutCenter(next[key], sx, sy);
    }
    if (safeInset) next[key] = pullInside(next[key], viewport, HUD_METRICS.safe + safeInset);
  }
  const text = hudScale * textScale;
  next.slotFontSize = bands.slotFontSize * text;
  // Horizontal glyph scale is the HUD factor. Counting the text factor as
  // well makes a wide screen fail the slot-row check before the groups do.
  next.slotAdvance = bands.slotAdvance * (grow ? hudScale : text);
  return next;
}

/**
 * Growth about each centre closes a flush stack. Push the grown boxes apart
 * until they miss, keeping each move inside the viewport. Identity and shrink
 * do not call this.
 */
function shiftInside(rect, dx, dy, viewport, margin) {
  const x = rect.x + dx;
  const y = rect.y + dy;
  if (x < margin - 0.01 || y < margin - 0.01) return false;
  if (x + rect.width > viewport.width - margin + 0.01) return false;
  if (y + rect.height > viewport.height - margin + 0.01) return false;
  rect.x = x;
  rect.y = y;
  return true;
}

/**
 * Edge-scaled groups still meet when a stack shared a small gap. Slide the
 * outer box toward its own screen edge. Stop when a move would leave the
 * viewport. The factor drops only if this cannot separate them.
 */
function xOverlap(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x;
}

/** Clock then instruction, then any readout that grew into that column slides to a side. */
function openReadingColumn(bands, viewport) {
  const margin = HUD_METRICS.safe;
  const clock = bands.clock;
  const objective = bands.objective;
  if (clock && objective) {
    const floor = clock.y + clock.height + 8;
    if (objective.y < floor) objective.y = floor;
  }
  const spine = objective || clock;
  if (!spine) return;
  const sideItems = ['objectiveNote', 'localResults', 'refusal', 'notice']
    .map((key) => bands[key])
    .filter(Boolean);
  let side = null;
  let sideY = null;
  for (const rect of sideItems) {
    const hitsSpine = (clock && rectsOverlap(rect, clock)) || (objective && rectsOverlap(rect, objective)) || xOverlap(rect, spine);
    if (!hitsSpine) continue;
    if (!side) {
      const leftX = spine.x - 8 - rect.width;
      const rightX = spine.x + spine.width + 8;
      const leftFits = leftX >= margin - 0.01;
      const rightFits = rightX + rect.width <= viewport.width - margin + 0.01;
      const leanLeft = rect.x + rect.width / 2 < spine.x + spine.width / 2;
      if (leanLeft && leftFits) side = 'left';
      else if (!leanLeft && rightFits) side = 'right';
      else if (rightFits) side = 'right';
      else if (leftFits) side = 'left';
      sideY = Math.max(margin, clock ? clock.y : rect.y);
    }
    if (!side) {
      const floor = (objective ? objective.y + objective.height : spine.y + spine.height) + 8;
      if (rect.y < floor) rect.y = floor;
      continue;
    }
    const x = side === 'left' ? spine.x - 8 - rect.width : spine.x + spine.width + 8;
    if (x < margin - 0.01 || x + rect.width > viewport.width - margin + 0.01) {
      const floor = (objective ? objective.y + objective.height : spine.y + spine.height) + 8;
      if (rect.y < floor) rect.y = floor;
      continue;
    }
    rect.x = x;
    if (rect.y < sideY) rect.y = sideY;
    sideY = rect.y + rect.height + 8;
  }
}

function settleAnchored(bands, viewport) {
  const margin = HUD_METRICS.safe;
  openReadingColumn(bands, viewport);
  const keys = TUNE_BOXES.filter((key) => bands[key]);
  const fixed = ['wordmark', 'menu', 'crosshair', 'joystick', 'actions', 'refit']
    .filter((key) => bands[key])
    .map((key) => bands[key]);
  if (bands.corner === true) {
    fixed.push({
      x: 0,
      y: viewport.height * HUD_METRICS.aimBandTop,
      width: viewport.width,
      height: viewport.height * (HUD_METRICS.aimBandBottom - HUD_METRICS.aimBandTop),
    });
  }
  const buttons = Array.isArray(bands.touchButtons) ? bands.touchButtons : [];
  const obstacles = fixed.concat(buttons);
  function pushPair(a, b, aMoves, bMoves) {
    if (!a || !b || !rectsOverlap(a, b)) return false;
    const overlapX = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
    const overlapY = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
    const axes = overlapY <= overlapX ? ['y', 'x'] : ['x', 'y'];
    for (const axis of axes) {
      if (axis === 'y') {
        const aUpper = a.y + a.height / 2 <= b.y + b.height / 2;
        const upper = aUpper ? a : b;
        const lower = aUpper ? b : a;
        const upperMoves = aUpper ? aMoves : bMoves;
        const lowerMoves = aUpper ? bMoves : aMoves;
        const need = upper.y + upper.height - lower.y + 1;
        if (lowerMoves && shiftInside(lower, 0, need, viewport, margin)) return true;
        if (upperMoves && shiftInside(upper, 0, -need, viewport, margin)) return true;
      } else {
        const aLeft = a.x + a.width / 2 <= b.x + b.width / 2;
        const left = aLeft ? a : b;
        const right = aLeft ? b : a;
        const leftMoves = aLeft ? aMoves : bMoves;
        const rightMoves = aLeft ? bMoves : aMoves;
        const need = left.x + left.width - right.x + 1;
        if (leftMoves && shiftInside(left, -need, 0, viewport, margin)) return true;
        if (rightMoves && shiftInside(right, need, 0, viewport, margin)) return true;
      }
    }
    return false;
  }
  for (let pass = 0; pass < 24; pass += 1) {
    let moved = false;
    for (let i = 0; i < keys.length; i += 1) {
      for (let j = i + 1; j < keys.length; j += 1) {
        if (pushPair(bands[keys[i]], bands[keys[j]], true, true)) moved = true;
      }
      for (const obstacle of obstacles) {
        if (pushPair(bands[keys[i]], obstacle, true, false)) moved = true;
      }
    }
    if (!moved) break;
  }
}

function clamp(value, min, max) {
  if (max < min) return min;
  return Math.min(max, Math.max(min, value));
}

/**
 * Place the marker stack so its label box misses the resource group.
 * `desired` is a screen point in CSS pixels (the projected goal).
 */
export function placeMarker(desired, viewport, options = {}) {
  const bands = layoutBands(viewport, options);
  const labelW = options.labelWidth || HUD_METRICS.markerLabelWidth;
  const labelH = options.labelHeight || HUD_METRICS.markerLabelHeight;
  const stackH = labelH + HUD_METRICS.markerShape + HUD_METRICS.markerGap;
  const obstacles = [
    bands.resource,
    bands.equipment,
    bands.clock,
    bands.objective,
    bands.hint,
    bands.wordmark,
    bands.menu,
    bands.joystick,
    bands.actions,
    bands.notice,
    bands.station,
    bands.drillStation,
  ].filter(Boolean);
  const margin = 8;
  const minX = margin;
  const maxX = Math.max(margin, viewport.width - labelW - margin);
  const minY = margin;
  const maxY = Math.max(margin, viewport.height - stackH - margin);
  const boxAt = (x, y) => ({
    x: clamp(x, minX, maxX),
    y: clamp(y, minY, maxY),
    width: labelW,
    height: stackH,
  });
  const hits = (box) => obstacles.some((obstacle) => rectsOverlap(box, obstacle));
  const anchorX = (desired && Number.isFinite(desired.x) ? desired.x : viewport.width / 2) - labelW / 2;
  const anchorY = (desired && Number.isFinite(desired.y) ? desired.y : viewport.height / 2) - HUD_METRICS.markerShape / 2;
  let box = boxAt(anchorX, anchorY);
  if (hits(box)) {
    const candidates = [
      boxAt(anchorX, bands.resource.y - stackH - 8),
      boxAt(anchorX, bands.equipment.y - stackH - 8),
      boxAt(bands.resource.x + bands.resource.width + 8, anchorY),
      boxAt(bands.equipment.x - labelW - 8, anchorY),
      boxAt((viewport.width - labelW) / 2, bands.objective.y + bands.objective.height + 12),
      boxAt(margin, viewport.height * 0.5 - stackH / 2),
      boxAt(viewport.width - labelW - margin, viewport.height * 0.5 - stackH / 2),
    ];
    let best = null;
    let bestDist = Infinity;
    for (const candidate of candidates) {
      if (hits(candidate)) continue;
      const dx = candidate.x - box.x;
      const dy = candidate.y - box.y;
      const dist = dx * dx + dy * dy;
      if (dist < bestDist) {
        best = candidate;
        bestDist = dist;
      }
    }
    if (best) box = best;
  }
  if (rectsOverlap(box, bands.resource)) {
    const above = boxAt(box.x, bands.resource.y - stackH - 8);
    if (!rectsOverlap(above, bands.resource)) box = above;
    else box = boxAt(bands.resource.x + bands.resource.width + 8, bands.resource.y);
  }
  if (bands.notice && rectsOverlap(box, bands.notice)) {
    const notice = bands.notice;
    const options = [
      boxAt(box.x, notice.y + notice.height + 8),
      boxAt(box.x, notice.y - stackH - 8),
      boxAt((viewport.width - labelW) / 2, notice.y + notice.height + 8),
      boxAt((viewport.width - labelW) / 2, notice.y - stackH - 8),
      boxAt(margin, notice.y + notice.height + 8),
      boxAt(viewport.width - labelW - margin, notice.y + notice.height + 8),
    ];
    for (const option of options) {
      if (!hits(option)) {
        box = option;
        break;
      }
    }
  }
  // A 50px label does not fit the +8 gap under the notice on a 320px landscape.
  // Sit flush in that gap, and step aside from Refit, the notes and the buttons.
  if (bands.notice && rectsOverlap(box, bands.notice)) {
    const notice = bands.notice;
    const xs = [
      box.x,
      (viewport.width - labelW) / 2,
      margin,
      viewport.width - labelW - margin,
    ];
    if (bands.refit) {
      xs.push(bands.refit.x + bands.refit.width);
      xs.push(bands.refit.x - labelW);
    }
    if (bands.joystick) xs.push(bands.joystick.x + bands.joystick.width);
    if (bands.station) xs.push(bands.station.x - labelW);
    const ys = [notice.y + notice.height];
    if (bands.station) ys.push(bands.station.y - stackH);
    const extras = [
      bands.refit,
      bands.objectiveNote,
      bands.localResults,
      bands.refusal,
    ].concat(bands.touchButtons || []).filter(Boolean);
    const flush = [];
    for (const y of ys) {
      for (const x of xs) flush.push(boxAt(x, y));
    }
    const missesExtras = (candidate) => !extras.some((item) => rectsOverlap(candidate, item));
    const strict = flush.find((candidate) => !hits(candidate) && missesExtras(candidate));
    const loose = flush.find((candidate) => !hits(candidate));
    if (strict) box = strict;
    else if (loose) box = loose;
  }
  return {
    left: box.x,
    top: box.y,
    rect: box,
    overlapsResource: rectsOverlap(box, bands.resource),
  };
}

function slotProjection(slot) {
  return {
    slot: slot.slot,
    id: slot.id,
    name: slot.name || slot.id || '',
    abbr: abbreviate(slot),
    selected: slot.selected === true,
    empty: slot.resource && slot.resource.kind === 'ammo' && slot.resource.count === 0,
  };
}

function noteLines(frame, channel) {
  const notes = frame && frame.notifications;
  const list = notes && Array.isArray(notes[channel]) ? notes[channel] : [];
  return list.map((item) => (item && item.text ? String(item.text) : ''));
}

/**
 * Flat display record for one view. `frame` carries viewport and menu state.
 * The same view and frame always return the same record.
 */
export function projectHud(view, frame = {}) {
  const source = view || {};
  const health = source.health || {};
  const energy = source.energy || {};
  const movement = source.movement || {};
  const equipment = source.equipment || {};
  const objective = source.objective || {};
  const suit = source.suit || {};
  const selected = equipment.selected || null;
  const result = objective.result || null;
  const exclusive = frame.exclusive === true;
  const viewport = frame.viewport || { width: 1280, height: 720 };
  const coarse = frame.coarse === true;
  const drill = objective.mode === 'repair-drill';
  const showMarker = !exclusive && objective.marker && !result;
  const layout = { coarse, drill };
  if (Number.isFinite(frame.hudScale)) layout.hudScale = frame.hudScale;
  if (Number.isFinite(frame.textScale)) layout.textScale = frame.textScale;
  if (Number.isFinite(frame.safeInset)) layout.safeInset = frame.safeInset;
  const placement = showMarker
    ? placeMarker(frame.markerScreen || null, viewport, layout)
    : null;
  const distance = markerDistance(objective.marker);
  const markerLabel = objective.marker
    ? (distance ? `${objective.marker.label} · ${distance}` : objective.marker.label)
    : '';
  const bands = layoutBands(viewport, layout);
  const station = frame.station || null;
  const stationVisible = Boolean(station && station.visible && !exclusive);
  const movementHidden = Boolean(result);
  const rejectionReason = selected && selected.resource ? (selected.resource.rejectionReason || '') : '';
  const rawReadiness = movementHidden ? '' : ((equipment && equipment.rechargeText) || readinessText(selected));
  const composed = composeFieldCopy({
    rejectionReason,
    energyFunded: selected && selected.resource ? selected.resource.energyFunded : true,
    stationLine: stationVisible && station ? station.line : '',
    stationReason: stationVisible && station ? station.reason : '',
    objectiveNotes: noteLines(frame, 'objective'),
    lowEnergyFlag: energy.low === true,
    releaseText: equipment && equipment.rechargeText ? equipment.rechargeText : '',
    readiness: rawReadiness,
  });
  const drillStation = source.stations && source.stations.drill;
  const exerciseHidden = objective.mode != null && objective.mode !== 'exercise' && !drill;
  return {
    drill,
    exerciseHidden,
    modeText: objective.kicker || (drill ? 'REPAIR DRILL' : 'FIELD EXERCISE'),
    clockText: objective.clock || '',
    clockHidden: objective.clock == null,
    clockGroupHidden: exerciseHidden || (!drill && objective.clock == null),
    timerHidden: drill || objective.clock == null,
    hitsText: objective.hits == null ? '—' : String(objective.hits),
    suitText: suit.name ? String(suit.name).toUpperCase() : '',
    movementHidden,
    speedText: movementHidden ? '' : speedText(movement),
    motionText: movementHidden ? '' : motionText(movement),
    hpValue: health.label || '—',
    hpScale: health.fraction,
    hpKnown: health.fraction != null,
    hpNow: health.hp,
    hpMax: health.maxHp,
    critical: health.critical === true,
    energyValue: formatEnergy(energy),
    energyScale: energy.fraction,
    energyKnown: energy.fraction != null,
    energyNow: energy.percent,
    lowEnergy: composed.lowEnergyFlag === true,
    packText: packText(equipment),
    showItemName: !bands.flow || bands.flow.showsName({
      itemName: selected && selected.name ? selected.name : '',
      count: resourceValue(selected),
      readiness: composed.readiness,
      medkit: (bands.slim || bands.tight || bands.corner)
        ? medkitShort(equipment.medkit)
        : medkitText(equipment.medkit),
    }),
    packVisible: bands.packVisible !== false,
    packBox: bands.packBox || null,
    selectedName: selected && selected.name ? selected.name : '',
    resourceValue: resourceValue(selected),
    resourceKind: resourceKindLabel(selected),
    readiness: composed.readiness,
    recharge: Boolean(composed.releaseText),
    slots: (equipment.slots || []).map(slotProjection),
    medkitText: medkitText(equipment.medkit),
    medkitShort: medkitShort(equipment.medkit),
    medkitCompact: Boolean(bands.slim || bands.tight || bands.corner),
    carrierHidden: objective.carrier !== true || Boolean(result),
    carrierText: objective.carrierInstruction || '',
    instructionHidden: !objective.instruction || objective.carrier === true || Boolean(result),
    instructionText: objective.instruction || '',
    markerHidden: !showMarker,
    markerText: markerLabel,
    markerHome: Boolean(objective.marker && objective.marker.role === 'home'),
    markerLeft: placement ? placement.left : 0,
    markerTop: placement ? placement.top : 0,
    resultOpen: Boolean(result),
    resultTitle: result ? result.title : '',
    resultTime: result && result.time ? result.time : '',
    resultCause: result ? causeText(result.cause) : '',
    resultCauseHidden: !result || !result.cause,
    restartLabel: result && result.actions && result.actions[0] ? result.actions[0].label : 'Restart',
    shieldPressed: Boolean(equipment.shield && equipment.shield.active),
    bottomReserve: bands.bottomReserve,
    sideBySide: bands.sideBySide,
    tight: bands.tight,
    slim: bands.slim,
    hintOff: bands.hintOff,
    corner: bands.corner,
    clockShort: bands.clockShort,
    cornerSplit: bands.cornerSplit,
    titleCompact: bands.titleCompact,
    clockTop: bands.clock.y,
    clockLeft: bands.clock.x,
    clockWidth: bands.clock.width,
    clockHeight: bands.clock.height,
    objectiveTop: bands.objective.y,
    objectiveWidth: bands.objective.width,
    objectiveHeight: bands.objective.height,
    objectiveLeft: bands.objective.x,
    compactResource: bands.resource.height,
    stackGap: bands.stackGap,
    noticeTop: bands.notice.y,
    objectiveNote: bands.objectiveNote,
    localResults: bands.localResults,
    refusal: bands.refusal,
    noteObjective: composed.objectiveNotes,
    noteLocal: noteLines(frame, 'localResult'),
    noteRefusal: noteLines(frame, 'refusal'),
    noteRecovery: noteLines(frame, 'recovery'),
    hitFlash: Boolean(frame.notifications && frame.notifications.hit),
    resourceTop: bands.resource.y,
    resourceLeft: bands.resource.x,
    resourceWidth: bands.resource.width,
    equipmentTop: bands.equipment.y,
    equipmentLeft: bands.equipment.x,
    equipmentWidth: bands.equipment.width,
    equipmentBlock: bands.equipment.height,
    slotFontSize: bands.slotFontSize,
    slotAdvance: bands.slotAdvance,
    nameCap: bands.nameCap,
    stationHidden: !stationVisible,
    stationMetersHidden: !stationVisible || station.meters === false,
    stationLine: stationVisible ? composed.stationLine : '',
    stationReason: stationVisible && station ? station.reason : '',
    requestedHudScale: bands.requestedHudScale == null ? 1 : bands.requestedHudScale,
    requestedTextScale: bands.requestedTextScale == null ? 1 : bands.requestedTextScale,
    effectiveHudScale: bands.effectiveHudScale == null ? 1 : bands.effectiveHudScale,
    effectiveTextScale: bands.effectiveTextScale == null ? 1 : bands.effectiveTextScale,
    supplyText: stationVisible && station && station.supply ? station.supply.text : '',
    supplyScale: stationVisible && station && station.supply ? station.supply.fraction : 0,
    refitText: stationVisible && station && station.refit ? station.refit.text : '',
    refitScale: stationVisible && station && station.refit ? station.refit.fraction : 0,
    repairText: stationVisible && station && station.repair ? station.repair.text : '',
    repairScale: stationVisible && station && station.repair ? station.repair.fraction : 0,
    stationTop: bands.station ? bands.station.y : 0,
    stationLeft: bands.station ? bands.station.x : 0,
    stationWidth: bands.station ? bands.station.width : 0,
    stationHeight: bands.station ? bands.station.height : 0,
    stationCompact: Boolean(bands.station && bands.station.compact),
    stationWrapped: Boolean(bands.station && bands.station.wrapped),
    touchButtons: bands.touchButtons || [],
    refitButton: bands.refit || null,
    joystickRect: bands.joystick || null,
    coarse,
    drillHidden: !drill || !drillStation || !bands.drillStation,
    drillText: drillStation
      ? ((bands.drillCopy && bands.drillCopy.stationForm === 'compact' && drillStation.compactText) || drillStation.text || '')
      : '',
    drillObjectiveFont: bands.drillCopy ? bands.drillCopy.objectiveFont : 18,
    drillObjectiveLine: bands.drillCopy ? bands.drillCopy.objectiveLine : 24,
    drillStationFont: bands.drillCopy ? bands.drillCopy.stationFont : 14,
    drillStationLine: bands.drillCopy ? bands.drillCopy.stationLine : 16,
    drillStationTracking: bands.drillCopy && bands.drillCopy.stationTracking === 0 ? '0em' : '.04em',
    drillModeFont: bands.drillCopy ? bands.drillCopy.modeFont : 18,
    drillModeLine: bands.drillCopy ? bands.drillCopy.modeLine : 20,
    drillFraction: drillStation && drillStation.fraction != null ? drillStation.fraction : 0,
    drillHp: drillStation ? drillStation.hp : null,
    drillMax: drillStation ? drillStation.maxHp : null,
    drillStationRect: bands.drillStation || null,
    drillBar: bands.drillStation ? bands.drillStation.bar : null,
    drillTickRect: bands.drillStation ? bands.drillStation.tick : null,
  };
}

export function changedHudFields(previous, next) {
  if (!next) return [];
  if (!previous) return Object.keys(next);
  const changed = [];
  const keys = new Set([...Object.keys(previous), ...Object.keys(next)]);
  for (const key of keys) {
    if (JSON.stringify(previous[key]) !== JSON.stringify(next[key])) changed.push(key);
  }
  return changed;
}

function writeText(node, value) {
  if (!node) return;
  const next = value == null ? '' : String(value);
  if (node.textContent !== next) node.textContent = next;
}

function writeHidden(node, hidden) {
  if (!node) return;
  const next = Boolean(hidden);
  if (node.hidden !== next) node.hidden = next;
}

function writeAttr(node, name, value) {
  if (!node) return;
  if (value == null || value === false) {
    if (node.getAttribute(name) != null) node.removeAttribute(name);
    return;
  }
  const next = String(value);
  if (node.getAttribute(name) !== next) node.setAttribute(name, next);
}

function writeClass(node, className, on) {
  if (!node) return;
  const has = node.classList.contains(className);
  if (on && !has) node.classList.add(className);
  if (!on && has) node.classList.remove(className);
}

function writeStyle(node, prop, value) {
  if (!node) return;
  if (node.style[prop] !== value) node.style[prop] = value;
}

function writeCssVar(doc, name, value) {
  const style = doc.documentElement && doc.documentElement.style;
  if (!style || !style.getPropertyValue || !style.setProperty) return;
  if (style.getPropertyValue(name) !== value) style.setProperty(name, value);
}

function element(doc, tag, className) {
  const node = doc.createElement(tag);
  if (className) node.className = className;
  return node;
}

function backing(doc, badge) {
  const node = element(doc, 'div', badge ? 'hud-backing hud-badge-backing' : 'hud-backing');
  node.setAttribute('aria-hidden', 'true');
  return node;
}

function group(doc, id, className) {
  const root = element(doc, 'section', className || 'hud-group');
  root.id = id;
  const fore = element(doc, 'div', 'hud-foreground');
  root.append(backing(doc, false), fore);
  return { root, fore };
}

function labelledValue(doc, labelText, valueClass) {
  const row = element(doc, 'div', 'hud-row');
  const label = element(doc, 'span', 'hud-label');
  label.textContent = labelText;
  const value = element(doc, 'strong', `hud-value ${valueClass || ''}`.trim());
  row.append(label, value);
  return { row, value };
}

function meter(doc, label) {
  const track = element(doc, 'div', 'hud-track');
  track.setAttribute('role', 'progressbar');
  track.setAttribute('aria-label', label);
  track.setAttribute('aria-valuemin', '0');
  const fill = element(doc, 'div', 'hud-fill');
  track.append(fill);
  return { track, fill };
}

function buildSlot(doc) {
  const cell = element(doc, 'span', 'hud-slot');
  cell.setAttribute('role', 'listitem');
  const plate = element(doc, 'span', 'hud-slot-backing');
  plate.setAttribute('aria-hidden', 'true');
  const fore = element(doc, 'span', 'hud-slot-foreground');
  const key = element(doc, 'span', 'hud-slot-key');
  const name = element(doc, 'span', 'hud-slot-name');
  const underline = element(doc, 'span', 'hud-slot-underline');
  underline.setAttribute('aria-hidden', 'true');
  fore.append(key, name, underline);
  cell.append(plate, fore);
  cell._key = key;
  cell._name = name;
  return cell;
}

function syncSlots(container, doc, slots, advance) {
  const signature = slots.map((slot) => `${slot.slot}:${slot.id}`).join('|');
  if (container.dataset.signature !== signature) {
    container.dataset.signature = signature;
    container.replaceChildren(...slots.map(() => buildSlot(doc)));
  }
  const cells = container.children || container.childNodes;
  for (let index = 0; index < slots.length; index += 1) {
    const slot = slots[index];
    const cell = cells[index];
    if (!cell) continue;
    writeText(cell._key, String(slot.slot));
    writeText(cell._name, slot.abbr);
    const minWidth = advance ? `${String(slot.abbr).length * advance}px` : '';
    writeStyle(cell, 'minWidth', minWidth);
    writeClass(cell, 'is-selected', slot.selected);
    writeClass(cell, 'is-empty', slot.empty);
    writeAttr(cell, 'aria-current', slot.selected ? 'true' : null);
    const detail = `${slot.name}${slot.selected ? ', selected' : ''}${slot.empty ? ', empty' : ''}`;
    writeAttr(cell, 'aria-label', `Slot ${slot.slot} ${detail}`);
  }
}

function scaleOf(fraction) {
  if (fraction == null || !Number.isFinite(fraction)) return 'scaleX(0)';
  const clamped = Math.max(0, Math.min(1, fraction));
  return `scaleX(${clamped})`;
}

/**
 * Build the HUD inside `#hud` and return a render function.
 * `onRestart` is presentation orchestration owned by main.js.
 */
export function createHud(doc, options = {}) {
  const mount = doc.getElementById('hud');
  const onRestart = options.onRestart;
  const shieldButton = doc.getElementById('touch-shield');

  const clockGroup = group(doc, 'hud-clock', 'hud-group hud-clock');
  const mode = element(doc, 'span', 'hud-kicker');
  mode.id = 'hud-mode';
  mode.textContent = 'FIELD EXERCISE';
  const clockLabel = element(doc, 'span', 'hud-label');
  clockLabel.id = 'hud-run-label';
  clockLabel.textContent = 'RUN TIME';
  const clockValue = element(doc, 'strong', 'hud-clock-value');
  clockValue.id = 'hud-run-time';
  const hits = element(doc, 'span', 'hud-optional hud-hits');
  hits.id = 'hud-hits';
  clockGroup.fore.append(mode, clockLabel, clockValue, hits);

  const objective = group(doc, 'hud-objective', 'hud-group hud-objective');
  objective.root.replaceChildren(backing(doc, true), objective.fore);
  const carrier = element(doc, 'p', 'hud-carrier');
  carrier.id = 'hud-carrier';
  const instruction = element(doc, 'p', 'hud-instruction');
  instruction.id = 'hud-instruction';
  objective.fore.append(carrier, instruction);

  const resources = group(doc, 'hud-resources', 'hud-group hud-resources');
  const suitRow = element(doc, 'div', 'hud-row hud-suit-row');
  const suitValue = element(doc, 'span', 'hud-suit');
  suitValue.id = 'hud-suit';
  const speedValue = element(doc, 'strong', 'hud-speed');
  speedValue.id = 'hud-speed';
  const speedUnit = element(doc, 'span', 'hud-unit');
  speedUnit.textContent = 'KM/H';
  suitRow.append(suitValue, speedValue, speedUnit);
  const motion = element(doc, 'p', 'hud-motion');
  motion.id = 'hud-motion';
  const hp = labelledValue(doc, 'HP', 'hud-hp-value');
  hp.value.id = 'hud-hp-value';
  const critical = element(doc, 'span', 'hud-flag');
  critical.id = 'hud-critical';
  critical.textContent = 'CRITICAL';
  hp.row.firstChild.append(critical);
  const hpMeter = meter(doc, 'Health');
  hpMeter.track.id = 'hud-hp-track';
  hpMeter.fill.id = 'hud-hp-fill';
  hpMeter.fill.classList.add('hud-hp-fill');
  const energy = labelledValue(doc, 'ENERGY', 'hud-energy-value');
  energy.value.id = 'hud-energy-value';
  const low = element(doc, 'span', 'hud-flag');
  low.id = 'hud-low-energy';
  low.textContent = 'LOW ENERGY';
  energy.row.firstChild.append(low);
  const energyMeter = meter(doc, 'Energy');
  energyMeter.track.id = 'hud-energy-track';
  energyMeter.fill.id = 'hud-energy-fill';
  energyMeter.fill.classList.add('hud-energy-fill');
  const pack = element(doc, 'p', 'hud-pack');
  pack.id = 'hud-pack';
  resources.fore.append(suitRow, motion, hp.row, hpMeter.track, energy.row, energyMeter.track, pack);

  const equipment = group(doc, 'hud-equipment', 'hud-group hud-equipment');
  const selectedName = element(doc, 'strong', 'hud-selected-name');
  selectedName.id = 'hud-selected-name';
  const readiness = element(doc, 'span', 'hud-readiness');
  readiness.id = 'hud-readiness';
  const resourceValueNode = element(doc, 'strong', 'hud-resource-value');
  resourceValueNode.id = 'hud-resource-value';
  const resourceKind = element(doc, 'span', 'hud-resource-kind');
  resourceKind.id = 'hud-resource-kind';
  const slots = element(doc, 'div', 'hud-slots');
  slots.id = 'hud-slots';
  slots.setAttribute('role', 'list');
  slots.setAttribute('aria-label', 'Equipped items');
  const medkit = element(doc, 'p', 'hud-medkit');
  medkit.id = 'hud-medkit';
  const header = element(doc, 'div', 'hud-row hud-equipment-header');
  header.append(selectedName, resourceValueNode, resourceKind, readiness, medkit);
  equipment.fore.append(header, slots);

  const marker = element(doc, 'div', 'hud-marker');
  marker.id = 'hud-marker';
  marker.setAttribute('aria-hidden', 'true');
  const shape = element(doc, 'div', 'hud-marker-shape');
  shape.setAttribute('aria-hidden', 'true');
  const markerLabel = element(doc, 'div', 'hud-marker-label');
  const markerText = element(doc, 'span', 'hud-foreground');
  markerText.id = 'hud-marker-text';
  markerLabel.append(backing(doc, true), markerText);
  marker.append(shape, markerLabel);

  const result = element(doc, 'section', 'hud-group hud-result');
  result.id = 'hud-result';
  result.setAttribute('role', 'dialog');
  result.setAttribute('aria-modal', 'true');
  result.setAttribute('aria-labelledby', 'hud-result-title');
  const resultFore = element(doc, 'div', 'hud-foreground');
  const resultKicker = element(doc, 'span', 'hud-kicker');
  resultKicker.textContent = 'FIELD EXERCISE';
  const resultTitle = element(doc, 'h2');
  resultTitle.id = 'hud-result-title';
  const resultTimeRow = element(doc, 'p', 'hud-result-time');
  const resultTimeLabel = element(doc, 'span', 'hud-label');
  resultTimeLabel.textContent = 'RUN TIME';
  const resultTime = element(doc, 'strong', 'hud-value');
  resultTime.id = 'hud-result-time';
  resultTimeRow.append(resultTimeLabel, resultTime);
  const resultCause = element(doc, 'p', 'hud-result-cause');
  resultCause.id = 'hud-result-cause';
  const restart = element(doc, 'button', 'hud-restart');
  restart.id = 'hud-restart';
  restart.type = 'button';
  restart.textContent = 'Restart';
  if (onRestart) restart.addEventListener('click', () => onRestart());
  resultFore.append(resultKicker, resultTitle, resultTimeRow, resultCause, restart);
  result.append(backing(doc, true), resultFore);
  result.hidden = true;
  marker.hidden = true;
  carrier.hidden = true;
  instruction.hidden = true;
  critical.hidden = true;
  low.hidden = true;

  function noteGroup(id, lines) {
    const root = element(doc, 'div', 'hud-note');
    root.id = id;
    root.setAttribute('role', 'status');
    root.setAttribute('aria-live', 'polite');
    root.append(backing(doc, true));
    const texts = lines.map((lineId) => {
      const node = element(doc, 'span', 'hud-foreground hud-note-line');
      node.id = lineId;
      root.append(node);
      return node;
    });
    root.hidden = true;
    return { root, texts };
  }

  const objectiveNote = noteGroup('hud-objective-note', ['hud-objective-note-text']);
  const localResults = noteGroup('hud-local-results', ['hud-local-result-0', 'hud-local-result-1']);
  const refusal = noteGroup('hud-refusal', ['hud-refusal-text', 'hud-recovery']);

  const stationGroup = group(doc, 'hud-station', 'hud-group hud-station');
  if (stationGroup.root.children[0]) stationGroup.root.children[0].classList.add('hud-station-backing');
  const stationLine = element(doc, 'p', 'hud-station-line');
  stationLine.id = 'hud-station-line';
  stationLine.setAttribute('aria-live', 'polite');
  function stationMeter(id, label) {
    const wrap = element(doc, 'div', 'hud-station-meter');
    wrap.id = id;
    const name = element(doc, 'span', 'hud-station-meter-label');
    const track = meter(doc, label);
    wrap.append(name, track.track);
    return { wrap, name, fill: track.fill, track: track.track };
  }
  const supplyMeterNode = stationMeter('hud-supply-meter', 'Supply');
  const refitMeterNode = stationMeter('hud-refit-meter', 'Refit');
  const repairMeterNode = stationMeter('hud-repair-meter', 'Station repair');
  const stationMeters = element(doc, 'div', 'hud-station-meters');
  stationMeters.append(supplyMeterNode.wrap, refitMeterNode.wrap, repairMeterNode.wrap);
  stationGroup.fore.append(stationLine, stationMeters);
  stationGroup.root.hidden = true;

  const drillStation = group(doc, 'hud-drill-station', 'hud-group hud-drill-station');
  const drillLine = element(doc, 'p', 'hud-drill-line');
  drillLine.id = 'hud-drill-line';
  const drillBar = element(doc, 'div', 'hud-drill-bar');
  drillBar.id = 'hud-drill-bar';
  drillBar.setAttribute('role', 'progressbar');
  drillBar.setAttribute('aria-label', 'Home station repair');
  drillBar.setAttribute('aria-valuemin', '0');
  const drillFill = element(doc, 'div', 'hud-drill-fill');
  drillFill.id = 'hud-drill-fill';
  const drillTick = element(doc, 'i', 'hud-drill-tick');
  drillTick.id = 'hud-drill-tick';
  drillTick.setAttribute('aria-hidden', 'true');
  drillBar.append(drillFill, drillTick);
  drillStation.fore.append(drillLine, drillBar);
  drillStation.root.hidden = true;

  mount.replaceChildren(
    clockGroup.root,
    drillStation.root,
    objective.root,
    resources.root,
    equipment.root,
    objectiveNote.root,
    localResults.root,
    refusal.root,
    stationGroup.root,
    marker,
    result,
  );

  const editor = element(doc, 'div', 'hud-loadout');
  editor.id = 'hud-loadout';
  editor.hidden = true;
  const panel = element(doc, 'div', 'hud-loadout-panel');
  panel.id = 'hud-loadout-panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-labelledby', 'hud-loadout-title');
  panel.tabIndex = -1;
  const editorTitle = element(doc, 'h2', '');
  editorTitle.id = 'hud-loadout-title';
  editorTitle.textContent = 'Loadout';
  const editorNote = element(doc, 'p', 'loadout-note');
  editorNote.id = 'loadout-note';
  const columns = element(doc, 'div', 'loadout-columns');
  const equippedCol = element(doc, 'section', 'loadout-column');
  equippedCol.setAttribute('aria-label', 'EQUIPPED');
  const equippedHeading = element(doc, 'h3', '');
  equippedHeading.textContent = 'EQUIPPED';
  const equippedBody = element(doc, 'p', 'loadout-equipped');
  equippedBody.id = 'loadout-equipped';
  equippedCol.append(equippedHeading, equippedBody);
  const nextCol = element(doc, 'section', 'loadout-column');
  nextCol.setAttribute('aria-label', 'NEXT AT STATION');
  const nextHeading = element(doc, 'h3', '');
  nextHeading.textContent = 'NEXT AT STATION';
  const suitLabel = element(doc, 'label', 'loadout-field');
  suitLabel.textContent = 'Suit';
  const suitSelect = element(doc, 'select', '');
  suitSelect.id = 'loadout-suit';
  const suitIssue = element(doc, 'span', 'loadout-issue');
  suitIssue.id = 'loadout-suit-issue';
  suitLabel.append(suitSelect);
  const slotHost = element(doc, 'div', 'loadout-slots');
  slotHost.id = 'loadout-slots';
  const packLabel = element(doc, 'label', 'loadout-field');
  packLabel.textContent = 'Pack';
  const packSelect = element(doc, 'select', '');
  packSelect.id = 'loadout-pack';
  const packIssue = element(doc, 'span', 'loadout-issue');
  packIssue.id = 'loadout-pack-issue';
  packLabel.append(packSelect);
  const slotIssue = element(doc, 'p', 'loadout-issue');
  slotIssue.id = 'loadout-slot-issue';
  nextCol.append(nextHeading, suitLabel, suitIssue, slotHost, slotIssue, packLabel, packIssue);
  columns.append(equippedCol, nextCol);
  const presetHost = element(doc, 'div', 'loadout-presets');
  presetHost.id = 'loadout-presets';
  const nameLabel = element(doc, 'label', 'loadout-field');
  nameLabel.textContent = 'Preset name';
  const nameInput = element(doc, 'input', '');
  nameInput.id = 'loadout-name';
  nameInput.type = 'text';
  nameInput.maxLength = 32;
  nameLabel.append(nameInput);
  const autoLabel = element(doc, 'label', 'loadout-field loadout-auto');
  const autoInput = element(doc, 'input', '');
  autoInput.id = 'loadout-auto';
  autoInput.type = 'checkbox';
  const autoText = doc.createTextNode ? doc.createTextNode(' Automatic refit') : element(doc, 'span', '');
  if (!doc.createTextNode) autoText.textContent = ' Automatic refit';
  autoLabel.append(autoInput, autoText);
  const createButton = element(doc, 'button', '');
  createButton.id = 'loadout-create';
  createButton.type = 'button';
  createButton.textContent = 'Create preset';
  const duplicateButton = element(doc, 'button', '');
  duplicateButton.id = 'loadout-duplicate';
  duplicateButton.type = 'button';
  duplicateButton.textContent = 'Duplicate';
  const deleteButton = element(doc, 'button', '');
  deleteButton.id = 'loadout-delete';
  deleteButton.type = 'button';
  deleteButton.textContent = 'Delete';
  const deleteIssue = element(doc, 'span', 'loadout-issue');
  deleteIssue.id = 'loadout-delete-issue';
  const resetButton = element(doc, 'button', '');
  resetButton.id = 'loadout-reset';
  resetButton.type = 'button';
  resetButton.textContent = 'Reset to defaults';
  const closeButton = element(doc, 'button', '');
  closeButton.id = 'loadout-close';
  closeButton.type = 'button';
  closeButton.textContent = 'Back';
  panel.append(editorTitle, editorNote, columns, presetHost, nameLabel, autoLabel, createButton, duplicateButton, deleteButton, deleteIssue, resetButton, closeButton);
  editor.append(panel);
  if (doc.body) doc.body.append(editor);

  let editorViewModel = null;
  let focusReturn = null;
  const onEditorCommand = options.onEditorCommand;
  const onEditorClose = options.onEditorClose;

  function optionNode(value, label) {
    const node = element(doc, 'option', '');
    node.value = value;
    node.textContent = label;
    return node;
  }

  function fillSelect(select, optionsList, value) {
    const signature = optionsList.map((row) => row.id).join('|');
    if (select.dataset.signature !== signature) {
      select.dataset.signature = signature;
      select.replaceChildren(...optionsList.map((row) => optionNode(row.id, row.name)));
    }
    if (select.value !== value) select.value = value == null ? '' : String(value);
  }

  function bindIssue(controlNode, issueNode, on, message) {
    writeText(issueNode, on ? message : '');
    writeAttr(controlNode, 'aria-invalid', on ? 'true' : null);
    writeAttr(controlNode, 'aria-describedby', on ? issueNode.id : null);
  }

  function showEditorIssue(issue) {
    const message = issue && issue.message ? issue.message : '';
    const control = issue && issue.control ? issue.control : '';
    bindIssue(suitSelect, suitIssue, control === 'suit' && message !== '', message);
    bindIssue(packSelect, packIssue, control === 'pack' && message !== '', message);
    const slotOn = message !== '' && (control === 'slots' || String(control).startsWith('slot:'));
    writeText(slotIssue, slotOn ? message : '');
    const slotSelects = slotHost.querySelectorAll ? [...slotHost.querySelectorAll('select')] : [];
    for (const select of slotSelects) {
      const match = control === 'slots' || control === `slot:${select.value}`;
      writeAttr(select, 'aria-invalid', slotOn && match ? 'true' : null);
      writeAttr(select, 'aria-describedby', slotOn && match ? slotIssue.id : null);
    }
    writeText(deleteIssue, control === 'delete' ? message : '');
    writeAttr(deleteButton, 'aria-describedby', control === 'delete' && message ? deleteIssue.id : null);
  }

  function draftFromControls() {
    const slots = [];
    const selects = slotHost.children || [];
    for (const child of selects) {
      const pick = child.querySelector ? child.querySelector('select') : child._select;
      if (pick && pick.value) slots.push(pick.value);
    }
    return {
      id: editorViewModel && editorViewModel.next ? editorViewModel.next.id : '',
      armourId: suitSelect.value,
      items: slots,
      packId: packSelect.value,
      name: nameInput.value,
    };
  }

  function paintEditor(view) {
    editorViewModel = view;
    if (!view) return;
    const equipped = view.equipped;
    const equippedSlots = (equipped.slots || []).map((slot) => (slot.empty ? `${slot.slot} Empty` : `${slot.slot} ${slot.name}`)).join(', ');
    writeText(equippedBody, `${equipped.suitName} · ${equipped.packName} · ${equippedSlots}`);
    writeText(editorNote, view.note || '');
    writeText(nextHeading, view.next.label || 'NEXT AT STATION');
    writeAttr(nextCol, 'aria-label', view.next.label || 'NEXT AT STATION');
    fillSelect(suitSelect, view.suits || [], view.next.armourId);
    fillSelect(packSelect, view.packs || [], view.next.packId);
    const itemIds = (view.items || []).map((row) => row.id).join(',');
    const slotSignature = `${view.next.capacity}:${itemIds}:${(view.next.slots || []).map((slot) => slot.id).join('|')}`;
    if (slotHost.dataset.signature !== slotSignature) {
      slotHost.dataset.signature = slotSignature;
      slotHost.replaceChildren();
      for (const slot of view.next.slots || []) {
        const label = element(doc, 'label', 'loadout-field');
        label.textContent = `Slot ${slot.slot}`;
        const select = element(doc, 'select', '');
        select.id = `loadout-slot-${slot.slot}`;
        select._empty = true;
        const choices = [{ id: '', name: 'Empty' }, ...(view.items || [])];
        select.replaceChildren(...choices.map((row) => optionNode(row.id, row.name)));
        select.value = slot.id || '';
        select.addEventListener('change', () => submitEdit());
        label.append(select);
        label._select = select;
        slotHost.append(label);
      }
    } else {
      const labels = slotHost.children || [];
      for (let index = 0; index < (view.next.slots || []).length; index += 1) {
        const select = labels[index] && (labels[index]._select || null);
        const slot = view.next.slots[index];
        if (select && slot && select.value !== (slot.id || '')) select.value = slot.id || '';
      }
    }
    if (doc.activeElement !== nameInput && nameInput.value !== view.next.name) nameInput.value = view.next.name;
    autoInput.checked = view.autoRefit === true;
    const presetSignature = (view.presets || []).map((preset) => `${preset.id}:${preset.name}:${preset.selected}`).join('|');
    if (presetHost.dataset.signature !== presetSignature) {
      presetHost.dataset.signature = presetSignature;
      presetHost.replaceChildren();
      for (const preset of view.presets || []) {
        const button = element(doc, 'button', '');
        button.type = 'button';
        button.textContent = preset.selected ? `${preset.name} selected` : preset.name;
        button.setAttribute('aria-pressed', preset.selected ? 'true' : 'false');
        button.addEventListener('click', () => {
          if (onEditorCommand) onEditorCommand('select', { id: preset.id });
        });
        presetHost.append(button);
      }
    }
    showEditorIssue(view.issue);
  }

  function submitEdit() {
    if (!onEditorCommand || !editorViewModel) return;
    onEditorCommand('edit', draftFromControls());
  }

  suitSelect.addEventListener('change', () => submitEdit());
  packSelect.addEventListener('change', () => submitEdit());
  nameInput.addEventListener('change', () => submitEdit());
  autoInput.addEventListener('change', () => {
    if (onEditorCommand) onEditorCommand('autoRefit', { value: autoInput.checked === true });
  });
  createButton.addEventListener('click', () => { if (onEditorCommand) onEditorCommand('create', {}); });
  duplicateButton.addEventListener('click', () => { if (onEditorCommand) onEditorCommand('duplicate', {}); });
  deleteButton.addEventListener('click', () => {
    if (onEditorCommand && editorViewModel) onEditorCommand('delete', { id: editorViewModel.selectedId });
  });
  resetButton.addEventListener('click', () => { if (onEditorCommand) onEditorCommand('reset', {}); });
  closeButton.addEventListener('click', (event) => {
    if (onEditorClose) onEditorClose(event);
  });
  panel.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      if (event.stopPropagation) event.stopPropagation();
      if (onEditorClose) onEditorClose(event);
      return;
    }
    if (event.key !== 'Tab' || !panel.querySelectorAll) return;
    const items = [...panel.querySelectorAll('button, input, select, textarea')].filter((node) => node.hidden !== true && node.disabled !== true);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    const inside = items.includes(doc.activeElement);
    const atStart = doc.activeElement === first;
    const atEnd = doc.activeElement === last;
    if (!inside || (event.shiftKey && atStart) || (!event.shiftKey && atEnd)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  });

  function openEditor(view) {
    focusReturn = doc.activeElement && doc.activeElement !== doc.body ? doc.activeElement : null;
    paintEditor(view);
    editor.hidden = false;
    const first = panel.querySelector ? panel.querySelector('select, input, button') : null;
    if (first && first.focus) first.focus();
    else if (panel.focus) panel.focus();
  }

  function closeEditor() {
    editor.hidden = true;
    const back = focusReturn;
    focusReturn = null;
    if (back && back.focus) back.focus();
  }

  let resultFocused = false;
  let paintedGrow = false;
  const nodes = {
    clockGroup: clockGroup.root,
    mode,
    clockLabel,
    clockValue,
    hits,
    objective: objective.root,
    carrier,
    instruction,
    resources: resources.root,
    suitValue,
    speedValue,
    speedUnit,
    motion,
    hpValue: hp.value,
    hpTrack: hpMeter.track,
    hpFill: hpMeter.fill,
    critical,
    energyValue: energy.value,
    energyTrack: energyMeter.track,
    energyFill: energyMeter.fill,
    low,
    pack,
    selectedName,
    readiness,
    resourceValue: resourceValueNode,
    resourceKind,
    slots,
    medkit,
    objectiveNote: objectiveNote.root,
    objectiveNoteText: objectiveNote.texts[0],
    localResults: localResults.root,
    localResultText: localResults.texts,
    refusal: refusal.root,
    refusalText: refusal.texts[0],
    recoveryText: refusal.texts[1],
    marker,
    markerText,
    result,
    resultTitle,
    resultTime,
    resultCause,
    restart,
    shieldButton,
    station: stationGroup.root,
    stationLine,
    supplyName: supplyMeterNode.name,
    supplyFill: supplyMeterNode.fill,
    supplyTrack: supplyMeterNode.track,
    refitName: refitMeterNode.name,
    refitFill: refitMeterNode.fill,
    refitTrack: refitMeterNode.track,
    repairName: repairMeterNode.name,
    repairFill: repairMeterNode.fill,
    repairTrack: repairMeterNode.track,
    drillStation: drillStation.root,
    drillLine,
    drillBar,
    drillFill,
    drillTick,
    editor,
    editorPanel: panel,
  };

  function render(view, frame = {}) {
    const projected = projectHud(view, frame);
    writeCssVar(doc, '--hud-bottom-reserve', `${projected.bottomReserve}px`);
    writeCssVar(doc, '--hud-clock-top', `${projected.clockTop}px`);
    writeCssVar(doc, '--hud-clock-width', `${projected.clockWidth}px`);
    writeCssVar(doc, '--hud-drill-objective-size', `${projected.drillObjectiveFont}px`);
    writeCssVar(doc, '--hud-drill-objective-line', `${projected.drillObjectiveLine}px`);
    writeCssVar(doc, '--hud-drill-line-size', `${projected.drillStationFont}px`);
    writeCssVar(doc, '--hud-drill-line-line', `${projected.drillStationLine}px`);
    writeCssVar(doc, '--hud-drill-line-track', projected.drillStationTracking || '.04em');
    writeCssVar(doc, '--hud-drill-mode-size', `${projected.drillModeFont}px`);
    writeCssVar(doc, '--hud-drill-mode-line', `${projected.drillModeLine}px`);
    writeCssVar(doc, '--hud-objective-top', `${projected.objectiveTop}px`);
    writeCssVar(doc, '--hud-objective-width', `${projected.objectiveWidth}px`);
    writeCssVar(doc, '--hud-corner-objective-left', `${projected.objectiveLeft}px`);
    writeCssVar(doc, '--hud-compact-resource', `${projected.compactResource}px`);
    writeCssVar(doc, '--hud-stack-gap', `${projected.stackGap}px`);
    writeCssVar(doc, '--hud-notice-top', `${projected.noticeTop}px`);
    writeCssVar(doc, '--hud-corner-resource-top', `${projected.resourceTop}px`);
    writeCssVar(doc, '--hud-corner-resource-left', `${projected.resourceLeft}px`);
    writeCssVar(doc, '--hud-corner-resource-width', `${projected.resourceWidth}px`);
    writeCssVar(doc, '--hud-corner-equipment-top', `${projected.equipmentTop}px`);
    writeCssVar(doc, '--hud-corner-equipment-left', `${projected.equipmentLeft}px`);
    writeCssVar(doc, '--hud-corner-equipment-width', `${projected.equipmentWidth}px`);
    writeCssVar(doc, '--hud-corner-equipment-height', `${projected.equipmentBlock}px`);
    const scaleX = projected.effectiveHudScale == null ? 1 : projected.effectiveHudScale;
    const scaleY = scaleX * (projected.effectiveTextScale == null ? 1 : projected.effectiveTextScale);
    const growPaint = scaleX > 1.001 || scaleY > 1.001;
    const slotPaint = growPaint ? projected.slotFontSize / scaleY : projected.slotFontSize;
    writeCssVar(doc, '--hud-scale', String(scaleX));
    writeCssVar(doc, '--hud-text', String(projected.effectiveTextScale == null ? 1 : projected.effectiveTextScale));
    writeCssVar(doc, '--hud-slot-size', `${slotPaint}px`);
    const scaleOut = doc.getElementById && doc.getElementById('hud-scale-value');
    const textOut = doc.getElementById && doc.getElementById('hud-text-value');
    writeText(scaleOut, formatScaleLabel(projected.requestedHudScale == null ? 1 : projected.requestedHudScale, scaleX));
    writeText(textOut, formatScaleLabel(projected.requestedTextScale == null ? 1 : projected.requestedTextScale, projected.effectiveTextScale == null ? 1 : projected.effectiveTextScale));
    writeCssVar(doc, '--hud-name-cap', `${projected.nameCap}px`);
    writeCssVar(doc, '--hud-resource-width', `${projected.resourceWidth}px`);
    writeCssVar(doc, '--hud-equipment-width', `${projected.equipmentWidth}px`);
    const pin = projected.corner;
    writeStyle(nodes.resources, 'top', pin ? `${projected.resourceTop}px` : '');
    writeStyle(nodes.resources, 'left', pin ? `${projected.resourceLeft}px` : '');
    writeStyle(nodes.resources, 'width', pin ? `${projected.resourceWidth}px` : '');
    writeStyle(nodes.resources, 'height', pin ? `${projected.compactResource}px` : '');
    writeStyle(nodes.resources, 'right', pin ? 'auto' : '');
    writeStyle(nodes.resources, 'bottom', pin ? 'auto' : '');
    writeStyle(equipment.root, 'top', pin ? `${projected.equipmentTop}px` : '');
    writeStyle(equipment.root, 'left', pin ? `${projected.equipmentLeft}px` : '');
    writeStyle(equipment.root, 'width', pin ? `${projected.equipmentWidth}px` : '');
    writeStyle(equipment.root, 'height', pin ? `${projected.equipmentBlock}px` : '');
    writeStyle(equipment.root, 'right', pin ? 'auto' : '');
    writeStyle(equipment.root, 'bottom', pin ? 'auto' : '');
    writeStyle(objective.root, 'top', pin ? `${projected.objectiveTop}px` : '');
    writeStyle(objective.root, 'left', pin ? `${projected.objectiveLeft}px` : '');
    writeStyle(objective.root, 'width', pin ? `${projected.objectiveWidth}px` : '');
    writeStyle(objective.root, 'height', projected.drill ? `${projected.objectiveHeight}px` : '');
    writeStyle(objective.root, 'transform', pin ? 'none' : '');
    writeStyle(nodes.clockGroup, 'left', projected.drill ? `${projected.clockLeft}px` : '');
    writeStyle(nodes.clockGroup, 'transform', projected.drill ? 'none' : '');
    writeStyle(nodes.clockGroup, 'width', projected.drill ? `${projected.clockWidth}px` : '');
    writeStyle(nodes.clockGroup, 'height', projected.drill ? `${projected.clockHeight}px` : '');
    paintGrownGroup(nodes.resources, {
      x: projected.resourceLeft,
      y: projected.resourceTop,
      width: projected.resourceWidth,
      height: projected.compactResource,
    }, growPaint, scaleX, scaleY, paintedGrow, '');
    paintGrownGroup(equipment.root, {
      x: projected.equipmentLeft,
      y: projected.equipmentTop,
      width: projected.equipmentWidth,
      height: projected.equipmentBlock,
    }, growPaint, scaleX, scaleY, paintedGrow, '');
    paintGrownGroup(objective.root, {
      x: projected.objectiveLeft,
      y: projected.objectiveTop,
      width: projected.objectiveWidth,
      height: projected.objectiveHeight,
    }, growPaint, scaleX, scaleY, paintedGrow, pin ? 'none' : '');
    paintGrownGroup(nodes.clockGroup, {
      x: projected.clockLeft,
      y: projected.clockTop,
      width: projected.clockWidth,
      height: projected.clockHeight,
    }, growPaint, scaleX, scaleY, paintedGrow, projected.drill ? 'none' : '');
    paintedGrow = growPaint;
    writeClass(doc.body, 'hud-stacked', !projected.sideBySide && !projected.corner);
    writeClass(doc.body, 'hud-stack-slim', projected.slim);
    writeClass(doc.body, 'hud-tight', projected.tight);
    writeClass(doc.body, 'hud-hint-off', projected.hintOff);
    writeClass(doc.body, 'hud-corner', projected.corner);
    writeClass(doc.body, 'hud-clock-short', projected.clockShort);
    writeClass(doc.body, 'hud-corner-split', projected.cornerSplit);
    writeClass(doc.body, 'hud-title-compact', projected.titleCompact);
    writeClass(doc.body, 'hud-drill', projected.drill);
    writeHidden(nodes.clockGroup, projected.clockGroupHidden);
    writeText(nodes.mode, projected.modeText);
    writeHidden(nodes.clockLabel, projected.timerHidden);
    writeHidden(nodes.clockValue, projected.timerHidden);
    writeText(nodes.clockValue, projected.clockText);
    writeText(nodes.hits, projected.hitsText === '—' ? '' : `TARGETS DESTROYED ${projected.hitsText}`);
    writeHidden(nodes.hits, projected.drill || projected.hitsText === '—');
    writeHidden(nodes.objective, projected.exerciseHidden || (projected.carrierHidden && projected.instructionHidden));
    writeHidden(nodes.carrier, projected.carrierHidden);
    writeText(nodes.carrier, projected.carrierText);
    writeHidden(nodes.instruction, projected.instructionHidden);
    writeText(nodes.instruction, projected.instructionText);
    writeText(nodes.suitValue, projected.suitText);
    writeHidden(nodes.speedValue, projected.movementHidden);
    writeText(nodes.speedValue, projected.speedText);
    writeHidden(nodes.speedUnit, projected.movementHidden);
    writeHidden(nodes.motion, projected.movementHidden);
    writeText(nodes.motion, projected.motionText);
    writeText(nodes.hpValue, projected.hpValue);
    writeClass(nodes.resources, 'is-critical', projected.critical);
    writeHidden(nodes.critical, !projected.critical);
    writeStyle(nodes.hpFill, 'transform', scaleOf(projected.hpKnown ? projected.hpScale : null));
    writeAttr(nodes.hpTrack, 'aria-valuenow', projected.hpKnown ? projected.hpNow : null);
    writeAttr(nodes.hpTrack, 'aria-valuemax', projected.hpKnown ? projected.hpMax : null);
    writeText(nodes.energyValue, projected.energyValue);
    writeClass(nodes.resources, 'is-low', projected.lowEnergy);
    writeHidden(nodes.low, !projected.lowEnergy);
    writeStyle(nodes.energyFill, 'transform', scaleOf(projected.energyKnown ? projected.energyScale : null));
    writeAttr(nodes.energyTrack, 'aria-valuenow', projected.energyKnown ? projected.energyNow : null);
    writeAttr(nodes.energyTrack, 'aria-valuemax', projected.energyKnown ? 100 : null);
    writeText(nodes.pack, projected.packText);
    writeClass(doc.body, 'hud-pack-fit', false);
    writeHidden(nodes.pack, !projected.packText || projected.packVisible === false);
    writeStyle(nodes.pack, 'left', '');
    writeStyle(nodes.pack, 'top', '');
    writeStyle(nodes.pack, 'width', '');
    writeStyle(nodes.pack, 'height', '');
    writeText(nodes.selectedName, projected.selectedName);
    writeHidden(nodes.selectedName, !projected.showItemName || !projected.selectedName);
    writeText(nodes.readiness, projected.readiness);
    writeClass(nodes.readiness, 'is-recharge', projected.recharge);
    writeHidden(nodes.readiness, projected.movementHidden || !projected.readiness);
    writeText(nodes.resourceValue, projected.resourceValue);
    const kindText = projected.resourceKind === projected.resourceValue ? '' : projected.resourceKind;
    writeText(nodes.resourceKind, kindText);
    writeHidden(nodes.resourceKind, !kindText);
    syncSlots(nodes.slots, doc, projected.slots, pin ? projected.slotAdvance : 0);
    writeText(nodes.medkit, projected.medkitCompact ? projected.medkitShort : projected.medkitText);
    writeHidden(nodes.marker, projected.markerHidden);
    writeText(nodes.markerText, projected.markerText);
    writeClass(nodes.marker, 'is-home', projected.markerHome);
    writeClass(nodes.marker, 'is-enemy', !projected.markerHidden && !projected.markerHome);
    if (!projected.markerHidden) {
      writeStyle(nodes.marker, 'left', `${projected.markerLeft}px`);
      writeStyle(nodes.marker, 'top', `${projected.markerTop}px`);
    }
    writeHidden(nodes.result, !projected.resultOpen);
    writeText(nodes.resultTitle, projected.resultTitle);
    writeText(nodes.resultTime, projected.resultTime);
    writeHidden(nodes.resultCause, projected.resultCauseHidden);
    writeText(nodes.resultCause, projected.resultCause);
    writeText(nodes.restart, projected.restartLabel);
    if (projected.resultOpen && !resultFocused && nodes.restart.focus) {
      resultFocused = true;
      nodes.restart.focus();
    }
    if (!projected.resultOpen) resultFocused = false;
    if (nodes.shieldButton) writeAttr(nodes.shieldButton, 'aria-pressed', projected.shieldPressed ? 'true' : 'false');
    placeNote(nodes.objectiveNote, projected.objectiveNote, projected.noteObjective.length > 0);
    writeText(nodes.objectiveNoteText, projected.noteObjective[0] || '');
    placeNote(nodes.localResults, projected.localResults, projected.noteLocal.some((line) => line));
    writeText(nodes.localResultText[0], projected.noteLocal[0] || '');
    writeText(nodes.localResultText[1], projected.noteLocal[1] || '');
    writeHidden(nodes.localResultText[1], !projected.noteLocal[1]);
    const refusalShown = projected.noteRefusal.some((line) => line) || projected.noteRecovery.some((line) => line);
    placeNote(nodes.refusal, projected.refusal, refusalShown);
    writeText(nodes.refusalText, projected.noteRefusal[0] || '');
    writeHidden(nodes.refusalText, !projected.noteRefusal[0]);
    writeText(nodes.recoveryText, projected.noteRecovery[0] || '');
    writeHidden(nodes.recoveryText, !projected.noteRecovery[0]);
    writeHidden(nodes.drillStation, projected.drillHidden);
    if (!projected.drillHidden && projected.drillStationRect) {
      const stationRect = projected.drillStationRect;
      const bar = projected.drillBar;
      const tick = projected.drillTickRect;
      writeStyle(nodes.drillStation, 'left', `${stationRect.x}px`);
      writeStyle(nodes.drillStation, 'top', `${stationRect.y}px`);
      writeStyle(nodes.drillStation, 'width', `${stationRect.width}px`);
      writeStyle(nodes.drillStation, 'height', `${stationRect.height}px`);
      writeText(nodes.drillLine, projected.drillText);
      if (bar) {
        writeStyle(nodes.drillBar, 'left', `${bar.x - stationRect.x}px`);
        writeStyle(nodes.drillBar, 'top', `${bar.y - stationRect.y}px`);
        writeStyle(nodes.drillBar, 'width', `${bar.width}px`);
        writeStyle(nodes.drillBar, 'height', `${bar.height}px`);
      }
      if (bar && tick) {
        writeStyle(nodes.drillTick, 'left', `${tick.x - bar.x}px`);
        writeStyle(nodes.drillTick, 'width', `${tick.width}px`);
        writeStyle(nodes.drillTick, 'height', `${tick.height}px`);
      }
      writeStyle(nodes.drillFill, 'transform', scaleOf(projected.drillFraction));
      writeAttr(nodes.drillBar, 'aria-valuemax', projected.drillMax);
      writeAttr(nodes.drillBar, 'aria-valuenow', projected.drillHp);
      writeAttr(nodes.drillBar, 'aria-valuetext', projected.drillText || null);
    }
    writeHidden(nodes.station, projected.stationHidden);
    writeClass(nodes.station, 'is-compact', projected.stationCompact);
    writeClass(nodes.station, 'is-wrapped', projected.stationWrapped);
    writeText(nodes.stationLine, projected.stationLine);
    writeHidden(stationMeters, projected.stationMetersHidden);
    const meterLabel = projected.stationCompact ? '' : null;
    writeText(nodes.supplyName, meterLabel == null ? 'Supply' : '');
    writeText(nodes.refitName, meterLabel == null ? 'Refit' : '');
    writeText(nodes.repairName, meterLabel == null ? 'Repair' : '');
    writeStyle(nodes.supplyFill, 'transform', scaleOf(projected.stationHidden ? null : projected.supplyScale));
    writeStyle(nodes.refitFill, 'transform', scaleOf(projected.stationHidden ? null : projected.refitScale));
    writeStyle(nodes.repairFill, 'transform', scaleOf(projected.stationHidden ? null : projected.repairScale));
    const meterNow = (scale) => (projected.stationHidden ? null : Math.round(scale * 100));
    const meterText = (text) => (projected.stationHidden || !text ? null : text);
    writeAttr(nodes.supplyTrack, 'aria-valuemax', projected.stationHidden ? null : 100);
    writeAttr(nodes.supplyTrack, 'aria-valuenow', meterNow(projected.supplyScale));
    writeAttr(nodes.supplyTrack, 'aria-valuetext', meterText(projected.supplyText));
    writeAttr(nodes.refitTrack, 'aria-valuemax', projected.stationHidden ? null : 100);
    writeAttr(nodes.refitTrack, 'aria-valuenow', meterNow(projected.refitScale));
    writeAttr(nodes.refitTrack, 'aria-valuetext', meterText(projected.refitText));
    writeAttr(nodes.repairTrack, 'aria-valuemax', projected.stationHidden ? null : 100);
    writeAttr(nodes.repairTrack, 'aria-valuenow', meterNow(projected.repairScale));
    writeAttr(nodes.repairTrack, 'aria-valuetext', meterText(projected.repairText));
    if (!projected.stationHidden) {
      writeStyle(nodes.station, 'left', `${projected.stationLeft}px`);
      writeStyle(nodes.station, 'top', `${projected.stationTop}px`);
      writeStyle(nodes.station, 'width', `${projected.stationWidth}px`);
      // The spawn-preparation hint has no meters, so its box hugs the sentence.
      writeStyle(nodes.station, 'height', projected.stationMetersHidden ? 'auto' : `${projected.stationHeight}px`);
    }
    if (projected.coarse) pinTouchControls(doc, projected);
    const refitButton = doc.getElementById('touch-refit');
    // The spawn-preparation hint is not a bay: no Refit button beside it.
    writeHidden(refitButton, !projected.coarse || projected.stationMetersHidden);
    return projected;
  }

  function pinBox(node, rect) {
    if (!node || !rect) return;
    writeStyle(node, 'left', `${rect.x}px`);
    writeStyle(node, 'top', `${rect.y}px`);
    writeStyle(node, 'width', `${rect.width}px`);
    writeStyle(node, 'height', `${rect.height}px`);
    writeStyle(node, 'right', 'auto');
    writeStyle(node, 'bottom', 'auto');
  }

  function pinTouchControls(doc, projected) {
    pinBox(doc.getElementById('move-pad'), projected.joystickRect);
    for (const button of projected.touchButtons || []) pinBox(doc.getElementById(button.id), button);
    pinBox(doc.getElementById('touch-refit'), projected.refitButton);
  }

  function placeNote(node, rect, shown) {
    writeHidden(node, !shown);
    if (!shown || !rect) return;
    writeStyle(node, 'left', `${rect.x}px`);
    writeStyle(node, 'top', `${rect.y}px`);
    writeStyle(node, 'width', `${rect.width}px`);
    writeStyle(node, 'height', `${rect.height}px`);
  }

  return {
    render,
    nodes,
    project: projectHud,
    openEditor,
    closeEditor,
    syncEditor: paintEditor,
  };
}
