/**
 * Live exercise HUD. Reads a UI-0 view and writes cached DOM text.
 * It does not import the simulation and it does not change gameplay.
 *
 * Layout numbers in HUD_METRICS are the same quantities as the CSS variables
 * on :root. UI-3 can retune --hud-backing later. This file does not build
 * that slider, a station prompt, or a notification channel.
 */

export const HUD_METRICS = Object.freeze({
  safe: 24,
  coreMax: 1560,
  resourceWidth: 304,
  resourceHeight: 248,
  equipmentWidth: 300,
  equipmentHeight: 236,
  /* Stacked resource is suit/speed, HP, energy. Motion and pack are hidden. */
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
  markerLabelWidth: 168,
  markerLabelHeight: 28,
  markerShape: 16,
  markerGap: 6,
  /* Sum of the #desktop-hint chips at 12px, including kbd padding, borders and margins. */
  hintContentWidth: 750,
  hintRowHeight: 28,
  hintInsetWide: 64,
  hintInsetNarrow: 48,
  hintBottom: 24,
  desktopReserveFloor: 40,
  touchReserve: 176,
  stackGap: 8,
  crosshair: 96,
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

const TOOL_REASON_TEXT = Object.freeze({
  no_target: 'No target',
  wrong_target: 'Wrong target',
  full: 'Already full',
  blocked: 'Blocked',
  self: 'Cannot target yourself',
  dead: 'Target is down',
  equipping: 'Equipping',
});

const CAUSE_TEXT = Object.freeze({
  blast: 'Self-inflicted blast',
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
  if (slot.kind === 'tool') {
    if (resource.rejectionReason) return TOOL_REASON_TEXT[resource.rejectionReason] || resource.rejectionReason;
    if (slot.ready === true) return 'READY';
    if (resource.energyFunded === false) return 'NO ENERGY';
    if (slot.ready === false) return 'NOT READY';
    return '';
  }
  if (resource.count === 0 || resource.empty === true) return 'EMPTY';
  if (slot.ready === true) return 'READY';
  if (slot.ready === false) {
    if (slot.cooldown != null && slot.cooldown > 0) return 'COOLDOWN';
    return 'NOT READY';
  }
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

function hintInset(width) {
  return width <= 800 ? HUD_METRICS.hintInsetNarrow : HUD_METRICS.hintInsetWide;
}

/** Wrapped hint rows. `rows = ceil(total chip width / available width)`. */
export function hintRows(width) {
  const available = Math.max(1, width - hintInset(width));
  return Math.max(1, Math.ceil(HUD_METRICS.hintContentWidth / available));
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

function topChrome(width) {
  const padX = width <= 440 ? 19.2 : width <= 800 ? 24 : 32;
  const padTop = width <= 800 ? 19.2 : 24;
  const padBottom = 16;
  const titleWidth = width <= 520
    ? HUD_METRICS.titleWidthNarrow
    : width <= 800
      ? HUD_METRICS.titleWidthMid
      : HUD_METRICS.titleWidthWide;
  const titleHeight = width <= 520 ? 17.28 : width <= 800 ? 18.24 : 21.504;
  const showSubtitle = width > 800;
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

/**
 * Reserved rectangles for the live groups. Marker labels stay outside them.
 * Stacked groups sit on the bottom. The hint height is the wrapped row count.
 */
export function layoutBands(viewport, options = {}) {
  const width = Math.max(0, viewport.width || 0);
  const height = Math.max(0, viewport.height || 0);
  const coarse = options.coarse === true;
  const safe = HUD_METRICS.safe;
  const coreWidth = Math.min(HUD_METRICS.coreMax, Math.max(0, width - safe * 2));
  const coreLeft = (width - coreWidth) / 2;
  const chrome = topChrome(width);
  const crosshair = crosshairExclusion({ width, height });
  const clock = placeClock(width, chrome, crosshair);
  const objective = placeObjective(width, clock, crosshair, chrome);
  const sideBySide = width >= safe * 2 + HUD_METRICS.resourceWidth + HUD_METRICS.equipmentWidth + 16;
  const rows = hintRows(width);
  const hintH = rows * HUD_METRICS.hintRowHeight;

  const attempts = sideBySide
    ? [{
      tight: false,
      slim: false,
      hintOff: false,
      resourceH: HUD_METRICS.resourceHeight,
      equipmentH: HUD_METRICS.equipmentHeight,
      gap: HUD_METRICS.stackGap,
    }]
    : [
      {
        tight: false,
        slim: false,
        hintOff: false,
        resourceH: HUD_METRICS.compactResourceHeight,
        equipmentH: HUD_METRICS.compactEquipmentHeight,
        gap: HUD_METRICS.stackGap,
      },
      {
        tight: false,
        slim: true,
        hintOff: false,
        resourceH: HUD_METRICS.compactResourceHeight,
        equipmentH: HUD_METRICS.tightEquipmentHeight,
        gap: 4,
      },
      {
        tight: false,
        slim: false,
        hintOff: true,
        resourceH: HUD_METRICS.compactResourceHeight,
        equipmentH: HUD_METRICS.compactEquipmentHeight,
        gap: HUD_METRICS.stackGap,
      },
      {
        tight: false,
        slim: true,
        hintOff: true,
        resourceH: HUD_METRICS.compactResourceHeight,
        equipmentH: HUD_METRICS.tightEquipmentHeight,
        gap: 4,
      },
      {
        tight: true,
        slim: true,
        hintOff: true,
        resourceH: HUD_METRICS.tightResourceHeight,
        equipmentH: HUD_METRICS.tightEquipmentHeight,
        gap: 4,
      },
    ];

  const blockersFor = (hintRect) => [crosshair, clock, objective, chrome.wordmark, chrome.menu, hintRect].filter(Boolean);
  let chosen = null;
  for (const attempt of attempts) {
    const hintShown = !coarse && !attempt.hintOff;
    const reserve = coarse
      ? HUD_METRICS.touchReserve
      : hintShown
        ? Math.max(hintH, width > 800 ? HUD_METRICS.desktopReserveFloor : 0)
        : 0;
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
    const hint = hintShown
      ? {
        x: hintInset(width) / 2,
        y: height - HUD_METRICS.hintBottom - hintH,
        width: Math.max(0, width - hintInset(width)),
        height: hintH,
      }
      : null;
    const obstacles = blockersFor(hint);
    const clear = !obstacles.some((obstacle) => rectsOverlap(resource, obstacle) || rectsOverlap(equipment, obstacle))
      && !rectsOverlap(resource, equipment);
    chosen = {
      resource,
      equipment,
      hint,
      bottomReserve: reserve,
      tight: attempt.tight,
      slim: attempt.slim,
      hintOff: !hintShown,
      stackGap: attempt.gap,
    };
    if (clear) break;
  }

  return {
    clock,
    objective,
    wordmark: chrome.wordmark,
    menu: chrome.menu,
    resource: chosen.resource,
    equipment: chosen.equipment,
    hint: chosen.hint,
    crosshair,
    coreLeft,
    coreWidth,
    bottomReserve: chosen.bottomReserve,
    sideBySide,
    tight: chosen.tight,
    slim: chosen.slim,
    hintOff: chosen.hintOff,
    titleCompact: !chrome.showSubtitle,
    stackGap: chosen.stackGap,
    safe,
  };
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
  const showMarker = !exclusive && objective.marker && !result;
  const placement = showMarker
    ? placeMarker(frame.markerScreen || null, viewport, { coarse })
    : null;
  const distance = markerDistance(objective.marker);
  const markerLabel = objective.marker
    ? (distance ? `${objective.marker.label} · ${distance}` : objective.marker.label)
    : '';
  const bands = layoutBands(viewport, { coarse });
  const movementHidden = Boolean(result);
  return {
    exerciseHidden: objective.mode != null && objective.mode !== 'exercise',
    clockText: objective.clock || '',
    clockHidden: objective.clock == null,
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
    lowEnergy: energy.low === true,
    packText: packText(equipment),
    selectedName: selected && selected.name ? selected.name : '',
    resourceValue: resourceValue(selected),
    resourceKind: resourceKindLabel(selected),
    readiness: movementHidden ? '' : readinessText(selected),
    slots: (equipment.slots || []).map(slotProjection),
    medkitText: medkitText(equipment.medkit),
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
    titleCompact: bands.titleCompact,
    clockTop: bands.clock.y,
    clockWidth: bands.clock.width,
    objectiveTop: bands.objective.y,
    compactResource: bands.resource.height,
    stackGap: bands.stackGap,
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

function syncSlots(container, doc, slots) {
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
  const selectedRow = element(doc, 'div', 'hud-row');
  const selectedName = element(doc, 'strong', 'hud-selected-name');
  selectedName.id = 'hud-selected-name';
  const readiness = element(doc, 'span', 'hud-readiness');
  readiness.id = 'hud-readiness';
  selectedRow.append(selectedName, readiness);
  const resourceRow = element(doc, 'div', 'hud-row');
  const resourceValueNode = element(doc, 'strong', 'hud-resource-value');
  resourceValueNode.id = 'hud-resource-value';
  const resourceKind = element(doc, 'span', 'hud-resource-kind');
  resourceKind.id = 'hud-resource-kind';
  resourceRow.append(resourceValueNode, resourceKind);
  const slots = element(doc, 'div', 'hud-slots');
  slots.id = 'hud-slots';
  slots.setAttribute('role', 'list');
  slots.setAttribute('aria-label', 'Equipped items');
  const medkit = element(doc, 'p', 'hud-medkit');
  medkit.id = 'hud-medkit';
  equipment.fore.append(selectedRow, resourceRow, slots, medkit);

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

  mount.replaceChildren(clockGroup.root, objective.root, resources.root, equipment.root, marker, result);

  let resultFocused = false;
  const nodes = {
    clockGroup: clockGroup.root,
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
    marker,
    markerText,
    result,
    resultTitle,
    resultTime,
    resultCause,
    restart,
    shieldButton,
  };

  function render(view, frame = {}) {
    const projected = projectHud(view, frame);
    writeCssVar(doc, '--hud-bottom-reserve', `${projected.bottomReserve}px`);
    writeCssVar(doc, '--hud-clock-top', `${projected.clockTop}px`);
    writeCssVar(doc, '--hud-clock-width', `${projected.clockWidth}px`);
    writeCssVar(doc, '--hud-objective-top', `${projected.objectiveTop}px`);
    writeCssVar(doc, '--hud-compact-resource', `${projected.compactResource}px`);
    writeCssVar(doc, '--hud-stack-gap', `${projected.stackGap}px`);
    writeClass(doc.body, 'hud-stacked', !projected.sideBySide);
    writeClass(doc.body, 'hud-stack-slim', projected.slim);
    writeClass(doc.body, 'hud-tight', projected.tight);
    writeClass(doc.body, 'hud-hint-off', projected.hintOff);
    writeHidden(nodes.clockGroup, projected.exerciseHidden || projected.clockHidden);
    writeText(nodes.clockValue, projected.clockText);
    writeText(nodes.hits, projected.hitsText === '—' ? '' : `TARGETS DESTROYED ${projected.hitsText}`);
    writeHidden(nodes.hits, projected.hitsText === '—');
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
    writeHidden(nodes.pack, !projected.packText);
    writeText(nodes.selectedName, projected.selectedName);
    writeText(nodes.readiness, projected.readiness);
    writeHidden(nodes.readiness, projected.movementHidden || !projected.readiness);
    writeText(nodes.resourceValue, projected.resourceValue);
    writeText(nodes.resourceKind, projected.resourceKind === projected.resourceValue ? '' : projected.resourceKind);
    syncSlots(nodes.slots, doc, projected.slots);
    writeText(nodes.medkit, projected.medkitText);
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
    return projected;
  }

  return { render, nodes, project: projectHud };
}
