/**
 * Pack catalogue and pack state. Pure data: no DOM and no Three.js.
 * Energy and Shield keep the milestone D rules. Veil runs when the registry
 * sets `sensorsAvailable`. Ammo is selectable on every suit. Deployer rows
 * stay unavailable until `registerDeployer`. This module carries the pack
 * and hands a start-of-tick pose to the sibling deployer. It builds no object.
 */
import { AMMO_CAPACITY, SUITS } from './weapons.js';

/** 1.0 s of lockout is 120 simulation ticks. */
export const SIM_TICKS_PER_SECOND = 120;

/** 0.25 s weapon lock after a successful deploy. */
const DEPLOY_LOCK_TICKS = 30;
/** At most 2 deploy-rejection notices per second. */
const DEPLOY_REJECT_INTERVAL_TICKS = 60;
/** Continuous station supply that restores a consumed deployer. */
const DEPLOY_RESTOCK_TICKS = 240;

const ALL_SUITS = Object.freeze(['light', 'medium', 'heavy']);
const MEDIUM_HEAVY = Object.freeze(['medium', 'heavy']);
const LIGHT_MEDIUM = Object.freeze(['light', 'medium']);

function definePack(fields) {
  return Object.freeze({
    rechargeMultiplier: 1,
    upkeepPerSecond: 0,
    minActivateEnergy: 0,
    lockoutSeconds: 0,
    deployKind: null,
    requires: null,
    absorbPerHp: 0,
    // Absent means selectable once the other gates pass. A row sets this false
    // to stay out of validation and the preset editor.
    shipped: true,
    ...fields,
    legalSuits: Object.freeze([...fields.legalSuits]),
    ammoBonus: Object.freeze({ ...(fields.ammoBonus || {}) }),
  });
}

/** Catalogue order is the §2 decision order, repair excluded. */
export const PACKS = Object.freeze({
  energy: definePack({
    id: 'energy', displayName: 'Energy Pack', legalSuits: ALL_SUITS,
    kind: 'passive', rechargeMultiplier: 1.5,
  }),
  shield: definePack({
    id: 'shield', displayName: 'Shield Pack', legalSuits: MEDIUM_HEAVY,
    kind: 'toggle', upkeepPerSecond: 0.06, minActivateEnergy: 0.05,
    lockoutSeconds: 1, absorbPerHp: 0.01,
  }),
  ammo: definePack({
    id: 'ammo', displayName: 'Ammo Pack', legalSuits: ALL_SUITS,
    kind: 'passive', shipped: true,
    ammoBonus: {
      disc: 10, bullet: 100, grenade: 5, mortar: 4,
      plasma: 20, handGrenade: 10, mine: 5, beacon: 1, // hand items = T1 (owner decision, 4 December 2026)
    },
  }),
  veil: definePack({
    id: 'veil', displayName: 'Veil Pack', legalSuits: LIGHT_MEDIUM,
    kind: 'toggle', upkeepPerSecond: 0.08, minActivateEnergy: 0.05,
    lockoutSeconds: 1, requires: 'sensors', fieldRadius: 18,
  }),
  field_refit: definePack({
    id: 'field_refit', displayName: 'Field Refit Pack', legalSuits: MEDIUM_HEAVY,
    kind: 'deploy', deployKind: 'field_refit',
  }),
  supply_cache: definePack({
    id: 'supply_cache', displayName: 'Supply Cache Pack', legalSuits: MEDIUM_HEAVY,
    kind: 'deploy', deployKind: 'supply_cache',
  }),
  sentry: definePack({
    id: 'sentry', displayName: 'Sentry Pack', legalSuits: MEDIUM_HEAVY,
    kind: 'deploy', deployKind: 'sentry',
  }),
  camera: definePack({
    id: 'camera', displayName: 'Camera Pack', legalSuits: ALL_SUITS,
    kind: 'deploy', deployKind: 'camera',
  }),
  pulse_sensor: definePack({
    id: 'pulse_sensor', displayName: 'Pulse Sensor Pack', legalSuits: ALL_SUITS,
    kind: 'deploy', deployKind: 'pulse_sensor',
  }),
  motion_sensor: definePack({
    id: 'motion_sensor', displayName: 'Motion Sensor Pack', legalSuits: ALL_SUITS,
    kind: 'deploy', deployKind: 'motion_sensor',
  }),
  jammer_mast: definePack({
    id: 'jammer_mast', displayName: 'Jammer Mast Pack', legalSuits: ALL_SUITS,
    kind: 'deploy', deployKind: 'jammer_mast',
  }),
});

/** Fresh registry. Callers store it on the world; this module keeps none. */
export function createPackRegistry() {
  return { deployers: {}, sensorsAvailable: false };
}

/**
 * Sibling plans register the object builder for one deploy kind.
 * `deployKind` matches the pack id. The registry stays on the world.
 */
export function registerDeployer(registry, deployKind, deployer) {
  if (!registry || typeof deployKind !== 'string' || !deployer) return false;
  if (!registry.deployers || typeof registry.deployers !== 'object') registry.deployers = {};
  registry.deployers[deployKind] = deployer;
  return true;
}

export function packIdOf(actor) {
  if (actor && typeof actor.pack === 'string') return actor.pack;
  if (actor && actor.pack && typeof actor.pack === 'object' && actor.pack.id) return actor.pack.id;
  if (actor && typeof actor.packId === 'string') return actor.packId;
  return 'energy';
}

export function isPackAvailable(id, registry) {
  const pack = PACKS[id];
  if (!pack || pack.shipped === false) return false;
  const reg = registry || createPackRegistry();
  if (pack.requires === 'sensors' && !reg.sensorsAvailable) return false;
  if (pack.kind === 'deploy' && !reg.deployers?.[pack.deployKind]) return false;
  return true;
}

/** Available packs this suit may wear, in catalogue order. */
export function legalPacksFor(suitId, registry) {
  const ids = [];
  for (const id of Object.keys(PACKS)) {
    if (!PACKS[id].legalSuits.includes(suitId)) continue;
    if (!isPackAvailable(id, registry)) continue;
    ids.push(id);
  }
  return ids;
}

export function createPackState(id) {
  return { id, active: false, lockoutUntilTick: 0, consumedId: null };
}

/** 1.5 for Energy. 1 for every other id, including `none`. */
export function packRechargeMultiplier(actor) {
  return packIdOf(actor) === 'energy' ? 1.5 : 1;
}

export function packGrantsEnergyBoost(actor) {
  return packIdOf(actor) === 'energy';
}

/**
 * Live players still store Shield on `shieldActive` (milestone D).
 * A pack record uses `pack.active` instead. Upkeep and absorption follow
 * `shieldActive` alone when `pack` is still a string, matching combat.js.
 */
function isShieldActive(actor) {
  if (actor?.pack && typeof actor.pack === 'object') {
    return actor.pack.id === 'shield' && actor.pack.active === true;
  }
  return actor?.shieldActive === true;
}

function isPackActive(actor) {
  if (packIdOf(actor) === 'shield') return isShieldActive(actor);
  return !!(actor?.pack && typeof actor.pack === 'object' && actor.pack.active);
}

export function packUpkeepRequest(actor, dt) {
  if (!isPackActive(actor)) return 0;
  const spec = PACKS[packIdOf(actor)];
  if (!spec || !(spec.upkeepPerSecond > 0)) return 0;
  return spec.upkeepPerSecond * dt;
}

export function packBlocksRecharge(actor) {
  return packIdOf(actor) === 'shield' && isShieldActive(actor);
}

function usesLegacyShield(actor) {
  return typeof actor.pack === 'string' || Object.prototype.hasOwnProperty.call(actor, 'shieldActive');
}

function stopShield(actor, tick, reason) {
  if (usesLegacyShield(actor)) actor.shieldActive = false;
  if (actor.pack && typeof actor.pack === 'object') actor.pack.active = false;
  if (reason === 'depleted' && (typeof actor.pack === 'string' || Object.prototype.hasOwnProperty.call(actor, 'shieldDepleted'))) {
    actor.shieldDepleted = true;
  }
  const seconds = PACKS.shield.lockoutSeconds;
  if (typeof actor.pack === 'string' || Object.prototype.hasOwnProperty.call(actor, 'shieldLockout')) {
    actor.shieldLockout = seconds;
  }
  if (actor.pack && typeof actor.pack === 'object') {
    actor.pack.lockoutUntilTick = tick + seconds * SIM_TICKS_PER_SECOND;
  }
  if (reason === 'manual') {
    return { type: 'shield_toggled', tick, active: false, reason: 'manual', lockout: seconds };
  }
  return { type: 'shield_depleted', tick, active: false, reason: 'depleted', lockout: seconds };
}

function startShield(actor, tick) {
  if (usesLegacyShield(actor)) actor.shieldActive = true;
  if (actor.pack && typeof actor.pack === 'object') actor.pack.active = true;
  if (typeof actor.pack === 'string' || Object.prototype.hasOwnProperty.call(actor, 'shieldDepleted')) {
    actor.shieldDepleted = false;
  }
  return { type: 'shield_toggled', tick, active: true, reason: 'manual' };
}

function shieldLocked(actor, tick) {
  if (actor.pack && typeof actor.pack === 'object') return tick < (actor.pack.lockoutUntilTick || 0);
  return (actor.shieldLockout || 0) > 0;
}

/** Accepted pack use cancels a pending refit or station service when that field exists. */
function cancelActivationEffects(world, actor) {
  for (const host of [actor, world]) {
    if (!host) continue;
    if (Object.prototype.hasOwnProperty.call(host, 'pendingRefit')) host.pendingRefit = null;
    if (Object.prototype.hasOwnProperty.call(host, 'stationService')) host.stationService = null;
  }
}

function requestShield(world, actor, tick) {
  if ((actor.armourId || actor.suitId) === 'light') {
    return { accepted: false, reason: 'shield_illegal', events: [] };
  }
  if (isShieldActive(actor)) {
    const event = stopShield(actor, tick, 'manual');
    cancelActivationEffects(world, actor);
    return { accepted: true, reason: 'manual', events: [event] };
  }
  if (shieldLocked(actor, tick)) {
    return { accepted: false, reason: 'shield_lockout', events: [] };
  }
  if (!(actor.energy >= PACKS.shield.minActivateEnergy)) {
    return { accepted: false, reason: 'shield_energy', events: [] };
  }
  const event = startShield(actor, tick);
  cancelActivationEffects(world, actor);
  return { accepted: true, reason: 'manual', events: [event] };
}

function veilLockoutTick(tick) {
  return tick + PACKS.veil.lockoutSeconds * SIM_TICKS_PER_SECOND;
}

/** Manual and depletion lock the pack. Death and restart do not start a lockout. */
function stopVeil(actor, tick, reason) {
  if (actor.pack && typeof actor.pack === 'object') {
    actor.pack.active = false;
    if (reason === 'manual' || reason === 'depleted') {
      actor.pack.lockoutUntilTick = veilLockoutTick(tick);
    }
  }
  if (reason === 'depleted') {
    return {
      type: 'veil_depleted', tick, on: false, reason: 'depleted',
      lockout: PACKS.veil.lockoutSeconds,
    };
  }
  return { type: 'veil_toggled', tick, on: false, reason };
}

function startVeil(actor, tick) {
  if (!actor.pack || typeof actor.pack !== 'object') actor.pack = createPackState('veil');
  actor.pack.active = true;
  return { type: 'veil_toggled', tick, on: true, reason: 'manual' };
}

function veilLocked(actor, tick) {
  return tick < (actor.pack?.lockoutUntilTick || 0);
}

function requestVeil(world, actor, tick) {
  if (actor.alive === false) return { accepted: false, reason: 'dead', events: [] };
  if (isPackActive(actor)) {
    const event = stopVeil(actor, tick, 'manual');
    cancelActivationEffects(world, actor);
    return { accepted: true, reason: 'manual', events: [event] };
  }
  if (veilLocked(actor, tick)) return { accepted: false, reason: 'veil_lockout', events: [] };
  if (!(actor.energy >= PACKS.veil.minActivateEnergy)) {
    return { accepted: false, reason: 'veil_energy', events: [] };
  }
  const event = startVeil(actor, tick);
  cancelActivationEffects(world, actor);
  return { accepted: true, reason: 'manual', events: [event] };
}

function copyVec(source) {
  const v = source || {};
  return {
    x: Number.isFinite(v.x) ? v.x : 0,
    y: Number.isFinite(v.y) ? v.y : 0,
    z: Number.isFinite(v.z) ? v.z : 0,
  };
}

/** Same aim frame combat uses for a shot. Unit length for any yaw and pitch. */
function aimFromInput(input) {
  const yaw = Number.isFinite(input?.yaw) ? input.yaw : 0;
  const pitch = Number.isFinite(input?.pitch) ? input.pitch : 0;
  const c = Math.cos(pitch);
  return { x: -Math.sin(yaw) * c, y: Math.sin(pitch), z: -Math.cos(yaw) * c };
}

/**
 * Start-of-tick pose. `feetOverride` is the position before movement when the
 * caller has already integrated the body (stepGame's previous position).
 * Vectors are copies, so a later position write cannot change the request.
 */
function poseOf(actor, input, eyeHeight, feetOverride, aimFromTick) {
  const suitId = actor?.armourId || actor?.suitId || 'light';
  const suit = SUITS[suitId] || SUITS.light;
  const feet = copyVec(feetOverride || actor?.feet || actor?.position);
  const height = Number.isFinite(eyeHeight) ? eyeHeight : suit.eyeHeight;
  const eye = !feetOverride && actor?.eye
    ? copyVec(actor.eye)
    : { x: feet.x, y: feet.y + height, z: feet.z };
  let aimDir;
  if (aimFromTick) aimDir = aimFromInput(input);
  else if (actor?.aimDir) aimDir = copyVec(actor.aimDir);
  else if (actor?.aim) aimDir = copyVec(actor.aim);
  else aimDir = aimFromInput(input);
  return {
    feet,
    eye,
    aimDir,
    velocity: copyVec(actor?.velocity),
    grounded: actor?.grounded === true,
  };
}

/** Game tick stores this before pack use, then drops it when the tick ends. */
export function notePackPose(world, actor, input = null, eyeHeight = null, feetOverride = null) {
  if (!world || !actor) return null;
  world.packPose = poseOf(actor, input, eyeHeight, feetOverride, true);
  return world.packPose;
}

function deployRequest(world, actor, tick, packId) {
  const pose = world?.packPose || poseOf(actor, null, null, null, false);
  const suitId = actor?.armourId || actor?.suitId || 'light';
  const team = typeof actor?.team === 'string'
    ? actor.team
    : (typeof actor?.teamId === 'string' ? actor.teamId : '');
  const actorId = actor?.id != null && actor.id !== ''
    ? actor.id
    : (actor?.actorId != null && actor.actorId !== '' ? actor.actorId : 'player');
  return {
    tick,
    actorId,
    team,
    suitId,
    packId,
    eye: { x: pose.eye.x, y: pose.eye.y, z: pose.eye.z },
    aimDir: { x: pose.aimDir.x, y: pose.aimDir.y, z: pose.aimDir.z },
    feet: { x: pose.feet.x, y: pose.feet.y, z: pose.feet.z },
    velocity: { x: pose.velocity.x, y: pose.velocity.y, z: pose.velocity.z },
    grounded: pose.grounded === true,
    carryingFlag: world?.phase === 'carrying' || actor?.carryingFlag === true,
  };
}

function deployPosition(transform, feet) {
  const positioned = transform && typeof transform.position === 'object' ? transform.position : null;
  const source = positioned || transform;
  if (source && Number.isFinite(source.x) && Number.isFinite(source.y) && Number.isFinite(source.z)) {
    return { x: source.x, y: source.y, z: source.z };
  }
  return { x: feet.x, y: feet.y, z: feet.z };
}

/** Dead, or the exercise is over. A paused tick never reaches pack use. */
function deployBlocked(world, actor) {
  if (!actor || actor.alive === false) return true;
  if (actor.hp != null && !(actor.hp > 0)) return true;
  const phase = world?.phase;
  return phase === 'complete' || phase === 'failed';
}

/**
 * Rejection notices share one clock per actor. The first notice in a 60-tick
 * window is kept. Later presses still return accepted:false and emit nothing.
 */
function rejectDeploy(actor, tick, packId, reason) {
  const text = reason || 'Cannot deploy now';
  const last = actor.deployRejectNoticeTick;
  const events = [];
  if (!(Number.isFinite(last) && tick - last < DEPLOY_REJECT_INTERVAL_TICKS)) {
    actor.deployRejectNoticeTick = tick;
    events.push({ type: 'pack_deploy_rejected', tick, packId, reason: text });
  }
  return { accepted: false, reason: text, events };
}

function lockHeldItems(actor, tick) {
  const until = tick + DEPLOY_LOCK_TICKS;
  if (!actor.itemState || typeof actor.itemState !== 'object') actor.itemState = {};
  const ids = [];
  if (Array.isArray(actor.slots)) {
    for (const itemId of actor.slots) if (itemId && !ids.includes(itemId)) ids.push(itemId);
  }
  if (actor.selected && !ids.includes(actor.selected)) ids.push(actor.selected);
  for (const itemId of ids) {
    const clock = actor.itemState[itemId] || { cooldown: 0, shotIndex: 0 };
    const existing = Number.isFinite(clock.readyTick) ? clock.readyTick : 0;
    clock.readyTick = Math.max(existing, until);
    actor.itemState[itemId] = clock;
  }
}

function refuseDeploy(reason = 'Cannot deploy now') {
  return { accepted: false, reason, events: [] };
}

/**
 * Q on a deployer. Step 1 never calls the sibling. Validate or commit failure
 * leaves the pack worn and cancels nothing. Success consumes it.
 */
function requestDeploy(world, actor, tick) {
  const id = packIdOf(actor);
  const spec = PACKS[id];
  if (deployBlocked(world, actor) || !spec || spec.kind !== 'deploy') {
    return refuseDeploy('Cannot deploy now');
  }
  const deployer = world?.packRegistry?.deployers?.[spec.deployKind];
  if (!deployer || typeof deployer.validate !== 'function') {
    return refuseDeploy('Cannot deploy now');
  }
  const request = deployRequest(world, actor, tick, id);
  const verdict = deployer.validate(world, request);
  if (!verdict || verdict.ok !== true) {
    return rejectDeploy(actor, tick, id, verdict && verdict.reason);
  }
  if (typeof deployer.commit !== 'function') {
    return rejectDeploy(actor, tick, id, 'Cannot deploy now');
  }
  const committed = deployer.commit(world, request, verdict.transform);
  if (!committed || committed.ok !== true) {
    return rejectDeploy(actor, tick, id, committed && committed.reason);
  }
  actor.pack = createPackState('none');
  actor.pack.consumedId = id;
  actor.packRestockTicks = 0;
  actor.packRestockHeld = false;
  lockHeldItems(actor, tick);
  cancelActivationEffects(world, actor);
  if (actor.refit) actor.refit = null;
  if (world && world.refit) world.refit = null;
  return {
    accepted: true,
    reason: 'deployed',
    events: [{
      type: 'pack_deployed',
      tick,
      packId: id,
      deployKind: spec.deployKind,
      objectId: committed.objectId,
      position: deployPosition(verdict.transform, request.feet),
    }],
  };
}

/**
 * Q edge for every pack kind. Passive packs, including Energy, accept nothing
 * and emit nothing. Callers that still owe the milestone D `shot_rejected`
 * notices read `reason` and push those themselves.
 */
export function requestPackUse(world, actor, tick) {
  const id = packIdOf(actor);
  const spec = PACKS[id];
  if (id === 'none' || spec?.kind === 'deploy') return requestDeploy(world, actor, tick);
  if (!spec || spec.kind === 'passive') {
    return { accepted: false, reason: 'passive', events: [] };
  }
  if (!isPackAvailable(id, world?.packRegistry)) {
    return { accepted: false, reason: 'unavailable', events: [] };
  }
  if (id === 'shield') return requestShield(world, actor, tick);
  if (id === 'veil') return requestVeil(world, actor, tick);
  return { accepted: false, reason: 'unavailable', events: [] };
}

/**
 * One supplying tick toward restoring a consumed deployer.
 * 239 ticks leave `none`. Tick 240 wears `consumedId` again and emits once.
 * Callers reset the counter when supply is interrupted. Pause does not.
 */
export function advanceDeployerRestock(game, actor) {
  const pack = actor?.pack;
  if (!pack || typeof pack !== 'object' || pack.id !== 'none' || !pack.consumedId || !PACKS[pack.consumedId]) {
    if (actor && actor.packRestockTicks) actor.packRestockTicks = 0;
    return null;
  }
  actor.packRestockHeld = false;
  actor.packRestockTicks = (actor.packRestockTicks || 0) + 1;
  if (actor.packRestockTicks < DEPLOY_RESTOCK_TICKS) return null;
  const packId = pack.consumedId;
  const lockout = pack.lockoutUntilTick || 0;
  actor.pack = createPackState(packId);
  actor.pack.lockoutUntilTick = lockout;
  actor.packRestockTicks = 0;
  const event = { type: 'pack_restocked', tick: game?.tick || 0, packId };
  if (game) {
    if (!game.events) game.events = [];
    game.events.push(event);
  }
  return event;
}

/**
 * Shortfall after this tick's paid fraction. Shield thresholds match milestone D:
 * fraction below 1 by more than 1e-12, or remaining energy at or under 1e-12.
 */
export function settlePackFunding(actor, paidFraction, tick) {
  const events = [];
  const id = packIdOf(actor);
  // Veil drops only when this tick's paid fraction is short. The partial
  // debit already happened. A full payment that lands on empty stays up
  // until the next short tick. No automatic reactivation.
  if (id === 'veil') {
    if (!isPackActive(actor) || !(paidFraction < 1 - 1e-12)) return { switchedOff: false, events };
    events.push(stopVeil(actor, tick, 'depleted'));
    return { switchedOff: true, events };
  }
  if (id !== 'shield' || !isShieldActive(actor)) return { switchedOff: false, events };
  const short = paidFraction < 1 - 1e-12 || actor.energy <= 1e-12;
  if (!short) return { switchedOff: false, events };
  if (actor.energy < 1e-12) actor.energy = 0;
  events.push(stopShield(actor, tick, 'depleted'));
  return { switchedOff: true, events };
}

/**
 * Death turns an active Veil off. One `veil_toggled` and nothing else.
 * A Veil that is already off emits nothing. Lockout is left for restart.
 */
export function onPackDeath(actor, tick) {
  if (packIdOf(actor) !== 'veil' || !isPackActive(actor)) return null;
  return stopVeil(actor, tick, 'death');
}

/**
 * Restart: worn effect off, lockout cleared. No event. Preset replacement
 * is the caller's job; this only clears the record it is handed.
 */
export function onPackRestart(actor) {
  if (!actor) return null;
  if (actor.pack && typeof actor.pack === 'object') {
    actor.pack.active = false;
    actor.pack.lockoutUntilTick = 0;
  }
  if (Object.prototype.hasOwnProperty.call(actor, 'shieldActive')) actor.shieldActive = false;
  if (Object.prototype.hasOwnProperty.call(actor, 'shieldLockout')) actor.shieldLockout = 0;
  if (Object.prototype.hasOwnProperty.call(actor, 'shieldDepleted')) actor.shieldDepleted = false;
  return actor;
}

/** Hostile Shield absorption. Self blasts must not call this. */
export function resolveShieldHit(actor, raw, tick) {
  if (!(raw > 0) || !isShieldActive(actor)) {
    return { absorbed: 0, hpDamage: raw > 0 ? raw : 0, events: [] };
  }
  const energy = Math.max(0, actor.energy);
  const perHp = PACKS.shield.absorbPerHp;
  const absorbed = Math.min(raw, energy / perHp);
  actor.energy = energy - perHp * absorbed;
  const events = [];
  if (absorbed > 0) {
    events.push({
      type: 'shield_absorbed', tick, amount: absorbed,
      energy: actor.energy, rawDamage: raw,
    });
  }
  if (actor.energy <= 1e-12) {
    actor.energy = 0;
    events.push(stopShield(actor, tick, 'depleted'));
  }
  return { absorbed, hpDamage: raw - absorbed, events };
}

/** Remaining Shield lockout, in seconds, for the live player fields. */
export function advancePackLockout(actor, dt) {
  if (actor.shieldLockout > 0) {
    actor.shieldLockout = Math.max(0, actor.shieldLockout - dt);
    if (actor.shieldLockout < 1e-12) actor.shieldLockout = 0;
  }
}

/**
 * Refit hook. A different id stops the old effect and starts fresh state,
 * copying `lockoutUntilTick`. The same id returns the existing record.
 * A legacy string `actor.pack` stays a string so physics and the HUD keep reading it.
 */
export function onPackChanged(actor, newId, tick) {
  void tick;
  if (actor.pack && typeof actor.pack === 'object') {
    if (actor.pack.id === newId) return actor.pack;
    const next = createPackState(newId);
    next.lockoutUntilTick = actor.pack.lockoutUntilTick;
    actor.pack = next;
    if (Object.prototype.hasOwnProperty.call(actor, 'shieldActive')) actor.shieldActive = false;
    return next;
  }
  const currentId = typeof actor.pack === 'string' ? actor.pack : 'energy';
  if (currentId === newId) return actor.pack;
  actor.pack = newId;
  if (Object.prototype.hasOwnProperty.call(actor, 'shieldActive')) actor.shieldActive = false;
  return actor.pack;
}

/**
 * Base suit capacity plus the pack bonus. A pool that is not in the ammo
 * tables yet contributes nothing (later pools apply once they exist). A zero
 * base means that suit cannot carry the pool, so the bonus is not applied.
 */
export function ammoCapacity(itemId, suitId, packId) {
  const table = AMMO_CAPACITY[itemId];
  if (!table) return 0;
  const base = table[suitId] || 0;
  if (!(base > 0)) return 0;
  const bonus = PACKS[packId]?.ammoBonus?.[itemId] ?? 0;
  return base + bonus;
}

function actorTeam(actor) {
  if (typeof actor?.team === 'string') return actor.team;
  if (typeof actor?.teamId === 'string') return actor.teamId;
  return '';
}

function actorFeet(actor) {
  const feet = actor?.position || actor?.feet || {};
  return {
    x: Number.isFinite(feet.x) ? feet.x : 0,
    y: Number.isFinite(feet.y) ? feet.y : 0,
    z: Number.isFinite(feet.z) ? feet.z : 0,
  };
}

/** Wearer capsule centre: feet + (0, height/2, 0). */
export function packCapsuleCentre(actor) {
  const suit = SUITS[actor?.armourId || actor?.suitId] || SUITS.light;
  const feet = actorFeet(actor);
  return { x: feet.x, y: feet.y + suit.capsuleHeight / 2, z: feet.z };
}

function actorOwnerId(actor, index) {
  if (actor?.id != null && actor.id !== '') return String(actor.id);
  if (actor?.actorId != null && actor.actorId !== '') return String(actor.actorId);
  return `actor-${index}`;
}

function actorsIn(world) {
  if (Array.isArray(world?.actors)) return world.actors.filter(Boolean);
  if (world?.player) return [world.player];
  return [];
}

function distanceSquared(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = a.z - b.z;
  return dx * dx + dy * dy + dz * dz;
}

/**
 * Active Veil fields after funding has settled. An off or depleted pack
 * contributes nothing. Order is owner id, ascending.
 * `sourceId` is `veil:<ownerId>` so a worn field is distinct from a mast.
 */
export function listVeilFields(world) {
  const fields = [];
  const actors = actorsIn(world);
  for (let i = 0; i < actors.length; i++) {
    const actor = actors[i];
    if (packIdOf(actor) !== 'veil' || !isPackActive(actor)) continue;
    const ownerId = actorOwnerId(actor, i);
    const center = packCapsuleCentre(actor);
    fields.push({
      sourceId: `veil:${ownerId}`,
      ownerId,
      team: actorTeam(actor),
      center: { x: center.x, y: center.y, z: center.z },
      radius: PACKS.veil.fieldRadius,
    });
  }
  fields.sort((a, b) => (a.ownerId < b.ownerId ? -1 : a.ownerId > b.ownerId ? 1 : 0));
  return fields;
}

/**
 * True when `actor` stands in a same-team Veil field and the observer is
 * hostile. Own-team observers are never blocked. Enemy bodies inside the
 * sphere are not veiled.
 */
export function isActorVeiledFrom(world, actor, observerTeam) {
  if (!actor) return false;
  const team = actorTeam(actor);
  if (observerTeam === team) return false;
  const centre = packCapsuleCentre(actor);
  for (const field of listVeilFields(world)) {
    if (field.team !== team) continue;
    if (distanceSquared(centre, field.center) <= field.radius * field.radius) return true;
  }
  return false;
}
