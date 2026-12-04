/** Browser input layer. Physics consumes immutable samples at fixed ticks. */
import { bindingHas, browserShortcut, createBindingMap, createController, focusOwnsGameplay } from './ui/controller.js';

const LOCK_NOTICE = 'Mouse capture unavailable. Drag the scene to look; use E for jets.';

/** Rising-edge latch. A frame that never samples leaves `pending` set. */
export function armEdge(latch) {
  if (latch) latch.pending = true;
  return latch;
}

/** Read the edge once. A second call is false until the next arm. */
export function consumeEdge(latch) {
  const pressed = Boolean(latch?.pending);
  if (latch) latch.pending = false;
  return pressed;
}

export function createInput(canvas, callbacks = {}, options = {}) {
  const root = globalThis;
  const doc = root.document;
  const win = root.window || root;
  const bindings = options.bindings || createBindingMap();
  const controller = options.controller || createController('menu');
  const keys = new Set();
  const suppressed = new Set();
  const state = { active: false, yaw: -Math.PI / 2, pitch: -0.035, forward: 0, right: 0, ski: false, jet: false, fire: false };
  let jumpPending = false, medkitPending = false, rightMouse = false, leftMouse = false, wasLocked = false;
  const fireLatch = { pending: false };
  let movePointer = null;
  let drag = null, touchMove = { forward: 0, right: 0 }, touchJet = false, touchSki = false, touchFire = false;
  let slotPending = 0, cyclePending = 0, shieldPending = false, refitPending = false;
  let grenadePressPending = false, grenadeReleasePending = false, grenadeTracking = false;
  let minePressPending = false, mineReleasePending = false, mineTracking = false, beaconPressPending = false;
  let consumePointerId = null;
  let activePointerId = null;
  const coarse = root.matchMedia('(pointer: coarse)').matches;
  const knob = doc.querySelector('#move-knob');
  const skiButton = doc.querySelector('#touch-ski');

  function orient(dx, dy) {
    state.yaw -= dx * .0022;
    state.pitch = Math.max(-1.45, Math.min(1.45, state.pitch - dy * .0022));
  }

  function clearPointerHold() {
    rightMouse = leftMouse = false;
    drag = null;
    touchJet = touchFire = false;
  }

  function clearHeld() {
    for (const code of keys) suppressed.add(code);
    keys.clear();
    clearPointerHold();
    touchSki = false;
    jumpPending = medkitPending = false;
    movePointer = null;
    slotPending = 0;
    cyclePending = 0;
    shieldPending = false;
    refitPending = false;
    fireLatch.pending = false;
    grenadePressPending = grenadeReleasePending = grenadeTracking = false;
    minePressPending = mineReleasePending = mineTracking = beaconPressPending = false;
    touchMove = { forward: 0, right: 0 };
    state.forward = state.right = 0;
    state.ski = state.jet = state.fire = false;
    if (knob) knob.style.transform = '';
    if (skiButton) skiButton.setAttribute('aria-pressed', 'false');
  }

  function releaseLock() {
    if (doc.pointerLockElement === canvas && doc.exitPointerLock) doc.exitPointerLock();
  }

  /**
   * Mode is committed inside request() before this releases pointer lock,
   * so the lock callback cannot open the menu a second time.
   */
  function enterExclusive(next) {
    const effect = controller.request(next);
    if (!effect.accepted || !effect.changed) return effect;
    if (effect.clearInput) clearHeld();
    state.active = false;
    if (effect.releasePointerLock) releaseLock();
    if (effect.stopLoops) callbacks.onStopLoops?.(effect);
    if (next === 'menu') callbacks.onPause?.(effect);
    if (next === 'editor') callbacks.onEditor?.(effect);
    return effect;
  }

  function rememberPointer(event) {
    if (event && event.pointerId != null) activePointerId = event.pointerId;
  }

  function armConsume(event) {
    const id = event && event.pointerId != null ? event.pointerId : activePointerId;
    if (id == null) return;
    consumePointerId = id;
  }

  function start(event) {
    const effect = controller.request('gameplay');
    clearHeld();
    state.active = true;
    if (effect.consumeClick) armConsume(event);
    if (!coarse && canvas.requestPointerLock) {
      return Promise.resolve(canvas.requestPointerLock()).catch(() => {
        clearPointerHold();
        callbacks.onNotice?.(LOCK_NOTICE);
      });
    }
    return Promise.resolve();
  }

  function pause() {
    return enterExclusive('menu');
  }

  doc.addEventListener('pointerlockchange', () => {
    const locked = doc.pointerLockElement === canvas;
    const was = wasLocked;
    wasLocked = locked;
    if (was && !locked && controller.mode() === 'gameplay') enterExclusive('menu');
  });
  doc.addEventListener('pointerlockerror', () => {
    clearPointerHold();
    callbacks.onNotice?.(LOCK_NOTICE);
  });
  doc.addEventListener('mousemove', (event) => {
    if (state.active && controller.mode() === 'gameplay' && doc.pointerLockElement === canvas) orient(event.movementX, event.movementY);
  });

  function onCanvasPointerDown(event) {
    if (!state.active || controller.mode() !== 'gameplay') return;
    if (consumePointerId != null && event.pointerId === consumePointerId) {
      consumePointerId = null;
      return;
    }
    if (event.pointerType === 'touch' || doc.pointerLockElement !== canvas) {
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
      canvas.setPointerCapture?.(event.pointerId);
    }
    if (event.pointerType !== 'touch') {
      if (event.button === 0) {
        if (!leftMouse) armEdge(fireLatch);
        leftMouse = true;
      }
      if (event.button === 2) rightMouse = true;
    }
  }
  canvas.addEventListener('pointerdown', onCanvasPointerDown);
  canvas.addEventListener('pointermove', (event) => {
    if (!state.active || controller.mode() !== 'gameplay' || !drag || drag.id !== event.pointerId || doc.pointerLockElement === canvas) return;
    orient(event.clientX - drag.x, event.clientY - drag.y);
    drag.x = event.clientX;
    drag.y = event.clientY;
  });
  function releasePointer(event) {
    if (event.button === 0) leftMouse = false;
    if (event.button === 2) rightMouse = false;
    if (drag && drag.id === event.pointerId) drag = null;
    if (event.pointerId === consumePointerId) consumePointerId = null;
    if (event.pointerId === activePointerId) activePointerId = null;
  }
  win.addEventListener('pointerdown', rememberPointer, true);
  win.addEventListener('pointerup', releasePointer);
  win.addEventListener('pointercancel', () => clearHeld());
  canvas.addEventListener('lostpointercapture', () => clearPointerHold());
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  function onKeyDown(event) {
    if (browserShortcut(event)) return;
    if (focusOwnsGameplay(doc.activeElement)) return;
    if (!state.active || controller.mode() !== 'gameplay') {
      if (controller.mode() === 'editor') {
        if (bindingHas(bindings, 'menu', event.code)) {
          event.preventDefault();
          callbacks.onEditorClose?.();
        }
        return;
      }
      if (bindingHas(bindings, 'reset', event.code) && !event.repeat && controller.mode() !== 'gameplay') {
        event.preventDefault();
        callbacks.onReset?.();
      }
      return;
    }
    if (suppressed.has(event.code)) return;
    const gameplayCode = ['move', 'ski', 'jets', 'medkit', 'shield', 'reset', 'weapon', 'menu', 'refit', 'loadout', 'grenade', 'mine', 'beacon', 'view'].some((action) => bindingHas(bindings, action, event.code));
    if (gameplayCode) event.preventDefault();
    if (bindingHas(bindings, 'menu', event.code)) { enterExclusive('menu'); return; }
    if (bindingHas(bindings, 'loadout', event.code)) {
      if (event.repeat) return;
      callbacks.onLoadout?.();
      return;
    }
    if (bindingHas(bindings, 'view', event.code)) {
      if (!event.repeat) callbacks.onToggleView?.();
      return;
    }
    if (bindingHas(bindings, 'reset', event.code)) {
      if (event.repeat) return;
      clearHeld();
      callbacks.onReset?.();
      return;
    }
    if (bindingHas(bindings, 'grenade', event.code)) {
      // Hold to charge, release to throw. Repeats only keep the hold alive.
      if (!event.repeat && !grenadeTracking) grenadePressPending = true;
      grenadeTracking = true;
      keys.add(event.code);
      return;
    }
    if (bindingHas(bindings, 'mine', event.code)) {
      // The mine uses the same hold-to-charge throw as the grenade.
      if (!event.repeat && !mineTracking) minePressPending = true;
      mineTracking = true;
      keys.add(event.code);
      return;
    }
    if (event.repeat) return;
    // One refit (T) edge: game.js gives it to station refit when a station claims use, else to beacon removal.
    if (bindingHas(bindings, 'refit', event.code)) { refitPending = true; return; }
    if (bindingHas(bindings, 'beacon', event.code)) { beaconPressPending = true; return; }
    if (bindingHas(bindings, 'weapon', event.code)) { slotPending = Number(event.code.slice(5)); return; }
    if (bindingHas(bindings, 'shield', event.code)) { shieldPending = true; return; }
    if (bindingHas(bindings, 'ski', event.code) && !keys.has(event.code)) jumpPending = true;
    if (bindingHas(bindings, 'medkit', event.code)) medkitPending = true;
    keys.add(event.code);
  }
  win.addEventListener('keydown', onKeyDown);
  win.addEventListener('keyup', (event) => {
    if (bindingHas(bindings, 'grenade', event.code) && grenadeTracking) {
      grenadeTracking = false;
      grenadeReleasePending = true;
    }
    if (bindingHas(bindings, 'mine', event.code) && mineTracking) {
      mineTracking = false;
      mineReleasePending = true;
    }
    suppressed.delete(event.code);
    keys.delete(event.code);
  });

  function loseFocus() {
    if (controller.mode() === 'gameplay') enterExclusive('menu');
    else clearHeld();
  }
  win.addEventListener('blur', loseFocus);
  doc.addEventListener('visibilitychange', () => { if (doc.hidden) loseFocus(); });

  const pad = doc.querySelector('#move-pad');
  function movePad(event) {
    const rect = pad.getBoundingClientRect();
    let x = (event.clientX - rect.left - rect.width / 2) / 38;
    let y = (event.clientY - rect.top - rect.height / 2) / 38;
    const magnitude = Math.hypot(x, y);
    if (magnitude > 1) { x /= magnitude; y /= magnitude; }
    touchMove = { forward: -y, right: x };
    knob.style.transform = `translate(${x * 30}px,${y * 30}px)`;
  }
  pad.addEventListener('pointerdown', (event) => {
    if (!state.active || controller.mode() !== 'gameplay') return;
    event.preventDefault();
    movePointer = event.pointerId;
    pad.setPointerCapture(event.pointerId);
    movePad(event);
  });
  pad.addEventListener('pointermove', (event) => { if (event.pointerId === movePointer) movePad(event); });
  function releasePad() {
    movePointer = null;
    touchMove = { forward: 0, right: 0 };
    knob.style.transform = '';
  }
  pad.addEventListener('pointerup', releasePad);
  pad.addEventListener('pointercancel', releasePad);
  pad.addEventListener('lostpointercapture', releasePad);
  skiButton.addEventListener('click', () => {
    if (!state.active || controller.mode() !== 'gameplay') return;
    touchSki = !touchSki;
    if (touchSki) jumpPending = true;
    skiButton.setAttribute('aria-pressed', String(touchSki));
  });
  function holdButton(id, set) {
    const button = doc.getElementById(id);
    if (!button) return;
    button.addEventListener('pointerdown', (event) => {
      if (!state.active || controller.mode() !== 'gameplay') return;
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      set(true);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(type, () => set(false));
  }
  holdButton('touch-jet', (value) => { touchJet = value; });
  holdButton('touch-fire', (value) => {
    if (value && !touchFire) armEdge(fireLatch);
    touchFire = value;
  });
  const medkitButton = doc.getElementById('touch-medkit');
  medkitButton?.addEventListener('pointerdown', (event) => {
    if (!state.active || controller.mode() !== 'gameplay') return;
    event.preventDefault();
    medkitPending = true;
  });
  doc.getElementById('touch-cycle')?.addEventListener('pointerdown', (event) => {
    if (!state.active || controller.mode() !== 'gameplay') return;
    event.preventDefault();
    cyclePending += 1;
  });
  doc.getElementById('touch-shield')?.addEventListener('pointerdown', (event) => {
    if (!state.active || controller.mode() !== 'gameplay') return;
    event.preventDefault();
    shieldPending = true;
  });
  const refitButton = doc.getElementById('touch-refit');
  if (refitButton) {
    let refitPointer = null;
    let refitCancelled = false;
    refitButton.addEventListener('pointerdown', (event) => {
      if (!state.active || controller.mode() !== 'gameplay') return;
      if (options.refitAvailable && !options.refitAvailable()) return;
      event.preventDefault();
      refitPointer = event.pointerId;
      refitCancelled = false;
      refitButton.setPointerCapture?.(event.pointerId);
    });
    refitButton.addEventListener('pointerup', (event) => {
      if (event.pointerId !== refitPointer) return;
      refitPointer = null;
      if (refitCancelled) return;
      if (!state.active || controller.mode() !== 'gameplay') return;
      refitPending = true;
    });
    refitButton.addEventListener('pointercancel', () => {
      refitCancelled = true;
      refitPointer = null;
    });
  }
  win.addEventListener('wheel', (event) => {
    if (!state.active || controller.mode() !== 'gameplay') return;
    if (focusOwnsGameplay(doc.activeElement)) return;
    event.preventDefault();
    if (event.deltaY > 0) cyclePending += 1;
    else if (event.deltaY < 0) cyclePending -= 1;
  }, { passive: false });

  function emptySample() {
    return {
      forward: 0,
      right: 0,
      yaw: state.yaw,
      ski: false,
      jet: false,
      jumpPressed: false,
      fire: false,
      pitch: state.pitch,
      medkitPressed: false,
      slotPressed: 0,
      cycle: 0,
      shieldPressed: false,
      refitPressed: false,
      autoRefit: false,
      presetId: null,
      pendingPreset: null,
      firePressed: false,
      grenadeHeld: false,
      grenadePressed: false,
      grenadeReleased: false,
      minePressed: false,
      mineHeld: false,
      mineReleased: false,
      beaconPressed: false,
      beaconRemovePressed: false,
    };
  }

  function sample() {
    if (!state.active || controller.mode() !== 'gameplay') {
      jumpPending = medkitPending = false;
      slotPending = 0;
      cyclePending = 0;
      shieldPending = false;
      refitPending = false;
      fireLatch.pending = false;
      grenadePressPending = grenadeReleasePending = false;
      minePressPending = mineReleasePending = beaconPressPending = false;
      return emptySample();
    }
    const moveCodes = bindings.move.codes || [];
    const forwardKey = (keys.has(moveCodes[0]) ? 1 : 0) - (keys.has(moveCodes[2]) ? 1 : 0);
    const rightKey = (keys.has(moveCodes[3]) ? 1 : 0) - (keys.has(moveCodes[1]) ? 1 : 0);
    const skiDown = (bindings.ski.codes || []).some((code) => keys.has(code));
    const jetDown = (bindings.jets.codes || []).some((code) => keys.has(code));
    state.forward = forwardKey + touchMove.forward;
    state.right = rightKey + touchMove.right;
    state.ski = skiDown || touchSki;
    state.jet = jetDown || rightMouse || touchJet;
    state.fire = leftMouse || touchFire;
    const source = typeof options.loadoutSource === 'function' ? (options.loadoutSource() || {}) : {};
    const pendingPreset = source.pendingPreset
      ? { ...source.pendingPreset, items: Array.isArray(source.pendingPreset.items) ? source.pendingPreset.items.slice() : [] }
      : null;
    const sampled = {
      forward: state.forward,
      right: state.right,
      yaw: state.yaw,
      ski: state.ski,
      jet: state.jet,
      jumpPressed: jumpPending,
      fire: state.fire,
      pitch: state.pitch,
      medkitPressed: medkitPending,
      slotPressed: slotPending,
      cycle: cyclePending,
      shieldPressed: shieldPending,
      refitPressed: refitPending,
      autoRefit: source.autoRefit === true,
      presetId: source.presetId ?? null,
      pendingPreset,
      firePressed: consumeEdge(fireLatch),
      grenadeHeld: grenadeTracking,
      grenadePressed: grenadePressPending,
      grenadeReleased: grenadeReleasePending,
      minePressed: minePressPending,
      mineHeld: mineTracking,
      mineReleased: mineReleasePending,
      beaconPressed: beaconPressPending,
      // game.js withUsePress derives beacon removal from refitPressed.
      beaconRemovePressed: false,
    };
    jumpPending = false;
    medkitPending = false;
    slotPending = 0;
    cyclePending = 0;
    shieldPending = false;
    refitPending = false;
    grenadePressPending = false;
    grenadeReleasePending = false;
    minePressPending = false;
    mineReleasePending = false;
    beaconPressPending = false;
    return sampled;
  }

  return {
    state,
    sample,
    start,
    pause,
    clear: clearHeld,
    coarse,
    bindings,
    controller,
    enterMenu() { return enterExclusive('menu'); },
    enterEditor() { return enterExclusive('editor'); },
    enterDead() { return enterExclusive('dead'); },
    enterError() { return enterExclusive('error'); },
    setOrientation(yaw, pitch = -0.035) { state.yaw = yaw; state.pitch = pitch; },
  };
}
