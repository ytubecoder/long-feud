/**
 * Input-mode ownership. Pure: no DOM, no simulation writes.
 * Shipped modes are gameplay, menu, the loadout editor, dead and error.
 * Later modes are named contracts. request() refuses them, so no dead control is created.
 */

export const SHIPPED_MODES = Object.freeze(['gameplay', 'menu', 'editor', 'dead', 'error']);

/** Exclusive overlays clear held actions and stop movement loops. Scoreboard is the later exception. */
export const LATER_MODES = Object.freeze({
  editor: Object.freeze({ exclusive: true, shipped: true, owns: 'station and queued loadout' }),
  chat: Object.freeze({ exclusive: true, shipped: false, owns: 'text entry' }),
  quickCommand: Object.freeze({ exclusive: true, shipped: false, owns: 'quick-command menu' }),
  scoreboard: Object.freeze({ exclusive: false, shipped: false, owns: 'held roster; movement stays available' }),
  spectator: Object.freeze({ exclusive: true, shipped: false, owns: 'observation' }),
  connectionBlocked: Object.freeze({ exclusive: true, shipped: false, owns: 'reconnect' }),
});

const EXCLUSIVE = new Set(['menu', 'dead', 'error', 'editor', 'chat', 'quickCommand', 'spectator', 'connectionBlocked']);

const BASE_BINDINGS = Object.freeze({
  move: Object.freeze({ label: 'WASD', codes: Object.freeze(['KeyW', 'KeyA', 'KeyS', 'KeyD']) }),
  ski: Object.freeze({ label: 'Space', codes: Object.freeze(['Space']) }),
  jets: Object.freeze({ label: 'RMB / E', codes: Object.freeze(['KeyE']), mouse: 'right' }),
  fire: Object.freeze({ label: 'LMB', mouse: 'left' }),
  weapon: Object.freeze({ label: '1–5', codes: Object.freeze(['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5']) }),
  shield: Object.freeze({ label: 'Q', codes: Object.freeze(['KeyQ']) }),
  medkit: Object.freeze({ label: 'H', codes: Object.freeze(['KeyH']) }),
  refit: Object.freeze({ label: 'T', codes: Object.freeze(['KeyT']) }),
  loadout: Object.freeze({ label: 'I', codes: Object.freeze(['KeyI']) }),
  grenade: Object.freeze({ label: 'G', codes: Object.freeze(['KeyG']) }),
  mine: Object.freeze({ label: 'F', codes: Object.freeze(['KeyF']) }),
  beacon: Object.freeze({ label: 'B', codes: Object.freeze(['KeyB']) }),
  view: Object.freeze({ label: 'V', codes: Object.freeze(['KeyV']) }),
  reset: Object.freeze({ label: 'R', codes: Object.freeze(['KeyR']) }),
  menu: Object.freeze({ label: 'Esc', codes: Object.freeze(['Escape']) }),
  look: Object.freeze({ label: 'Mouse' }),
  cycle: Object.freeze({ label: 'Wheel' }),
});

const FOCUS_TAGS = new Set(['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON']);

export function createBindingMap(overrides = {}) {
  const next = {};
  for (const key of Object.keys(BASE_BINDINGS)) {
    const base = BASE_BINDINGS[key];
    const patch = overrides[key] || {};
    next[key] = {
      ...base,
      ...patch,
      codes: patch.codes ? patch.codes.slice() : (base.codes ? base.codes.slice() : undefined),
    };
  }
  return next;
}

export function hintParts(bindings) {
  const map = bindings || createBindingMap();
  return [
    [map.move.label, 'Move'],
    [map.ski.label, 'Ski'],
    [map.jets.label, 'Jets'],
    [map.fire.label, 'Fire'],
    [map.weapon.label, 'Weapon'],
    [map.shield.label, 'Shield'],
    [map.medkit.label, 'Medkit'],
    [map.grenade.label, 'Grenade'],
    [map.mine.label, 'Mine'],
    [map.beacon.label, 'Beacon'],
    [map.refit.label, 'Refit / beacon'],
    [map.loadout.label, 'Loadout'],
    [map.view.label, 'View'],
    [map.reset.label, 'Reset'],
  ];
}

/** One line for #desktop-hint. The label comes from the binding map. */
export function desktopHintText(bindings) {
  return hintParts(bindings).map(([label, action]) => `${label} ${action}`).join(' ');
}

export function controlEntries(bindings) {
  const map = bindings || createBindingMap();
  return [
    [map.move.label, 'Move / release Ski to walk'],
    [map.look.label, 'Look and aim'],
    [map.ski.label, 'Jump / hold to ski'],
    [map.jets.label, 'Hold for jets'],
    [map.fire.label, 'Fire the selected item'],
    [map.weapon.label, 'Select that weapon slot'],
    [map.cycle.label, 'Cycle the equipped weapon'],
    [map.shield.label, 'Toggle the shield pack'],
    [map.medkit.label, 'Use medkit'],
    [map.grenade.label, 'Hold, release to throw a grenade'],
    [map.mine.label, 'Hold, release to throw a mine'],
    [map.beacon.label, 'Place a beacon'],
    [map.refit.label, 'Refit at a friendly station, or remove an aimed beacon'],
    [map.loadout.label, 'Open the loadout editor'],
    [map.view.label, 'Switch first / third person view'],
    [map.reset.label, 'Restart the exercise'],
  ];
}

/** One block for #control-grid. Changing a label changes this string. */
export function controlGridText(bindings) {
  return controlEntries(bindings).map(([label, text]) => `${label} ${text}`).join('\n');
}

export function renderDesktopHint(container, bindings) {
  const doc = container.ownerDocument;
  const parts = hintParts(bindings);
  container.replaceChildren();
  parts.forEach(([label, action], index) => {
    const kbd = doc.createElement('kbd');
    kbd.textContent = label;
    container.append(kbd, doc.createTextNode(index === parts.length - 1 ? ` ${action}` : ` ${action} `));
  });
}

export function renderControlGrid(container, bindings) {
  const doc = container.ownerDocument;
  container.replaceChildren();
  for (const [label, text] of controlEntries(bindings)) {
    const span = doc.createElement('span');
    const kbd = doc.createElement('kbd');
    kbd.textContent = label;
    span.append(kbd, doc.createTextNode(` ${text}`));
    container.append(span);
  }
}

/** True when gameplay shortcuts, including inactive R, must not run. */
export function focusOwnsGameplay(element) {
  if (!element || element.nodeType !== 1) return false;
  const tag = element.tagName;
  if (FOCUS_TAGS.has(tag)) return true;
  if (element.isContentEditable) return true;
  const editable = element.getAttribute && element.getAttribute('contenteditable');
  if (editable === '' || editable === 'true') return true;
  const role = element.getAttribute && element.getAttribute('role');
  return role === 'textbox' || role === 'combobox' || role === 'listbox';
}

/** Ctrl, Meta and Alt stay with the browser. Shift does not. */
export function browserShortcut(event) {
  if (!event) return false;
  return event.ctrlKey === true || event.metaKey === true || event.altKey === true;
}

export function bindingHas(bindings, action, code) {
  const codes = bindings && bindings[action] && bindings[action].codes;
  return Array.isArray(codes) && codes.includes(code);
}

/**
 * Mode is updated before the returned effect is applied.
 * The caller releases pointer lock only after reading the effect.
 * stopLoops is 1 or 0. A repeat of the same mode requests nothing.
 */
export function createController(initial = 'menu') {
  let mode = SHIPPED_MODES.includes(initial) ? initial : 'menu';

  function request(next) {
    if (!SHIPPED_MODES.includes(next)) {
      return {
        accepted: false,
        changed: false,
        previous: mode,
        mode,
        clearInput: false,
        releasePointerLock: false,
        stopLoops: 0,
        consumeClick: false,
        reason: 'unshipped',
      };
    }
    const previous = mode;
    if (previous === next) {
      return {
        accepted: true,
        changed: false,
        previous,
        mode,
        clearInput: false,
        releasePointerLock: false,
        stopLoops: 0,
        consumeClick: false,
      };
    }
    const enteringExclusive = EXCLUSIVE.has(next);
    const leavingExclusive = EXCLUSIVE.has(previous) && next === 'gameplay';
    mode = next;
    return {
      accepted: true,
      changed: true,
      previous,
      mode,
      clearInput: enteringExclusive,
      releasePointerLock: enteringExclusive,
      stopLoops: enteringExclusive ? 1 : 0,
      consumeClick: leavingExclusive,
    };
  }

  return {
    mode() { return mode; },
    request,
    exclusive(name = mode) { return EXCLUSIVE.has(name); },
  };
}
