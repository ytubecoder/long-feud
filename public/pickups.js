/**
 * Med Patch and Supply Crate. Pure data: no DOM and no Three.js.
 * Relay Valley positions live in DEFAULT_PICKUP_LAYOUT so a later map
 * change moves them here. Contact uses the capsule-centre segment.
 */
import { HOME, ENEMY, heightAt } from './terrain.js';
import { SUITS, WEAPONS } from './weapons.js';
import { ammoCapacity, packIdOf } from './packs.js';
import { pointSegmentDistanceSquared } from './game.js';

const CONTACT_RADIUS = 1.6;

export const PICKUP_TYPES = Object.freeze({
  med_patch: Object.freeze({
    id: 'med_patch',
    displayName: 'Med Patch',
    heal: 25,
    duration: 1,
    rate: 25,
    respawnTicks: 2400,
    contactRadius: CONTACT_RADIUS,
  }),
  supply_crate: Object.freeze({
    id: 'supply_crate',
    displayName: 'Supply Crate',
    grantFraction: 0.5,
    respawnTicks: 3600,
    contactRadius: CONTACT_RADIUS,
  }),
});

function pickupPoint(x, z) {
  return { x, y: heightAt(x, z) + 0.6, z };
}

/** One base: d points toward map centre. Med Patch at z = +16, crate at z = −16. */
function layoutForBase(base, label) {
  const d = Math.sign(-base.x);
  const x = base.x + 26 * d;
  return [
    { id: `${label}-med-patch`, type: 'med_patch', position: pickupPoint(x, 16) },
    { id: `${label}-supply-crate`, type: 'supply_crate', position: pickupPoint(x, -16) },
  ];
}

function freezeLayout(entries) {
  return Object.freeze(entries.map((entry) => Object.freeze({
    id: entry.id,
    type: entry.type,
    position: Object.freeze({ ...entry.position }),
  })));
}

/** Four Relay Valley pickups. Edit this constant when the map moves. */
export const DEFAULT_PICKUP_LAYOUT = freezeLayout([
  ...layoutForBase(HOME, 'home'),
  ...layoutForBase(ENEMY, 'enemy'),
]);

export function createPickups(layout = DEFAULT_PICKUP_LAYOUT) {
  return layout.map((entry) => ({
    id: entry.id,
    type: entry.type,
    position: { x: entry.position.x, y: entry.position.y, z: entry.position.z },
    available: true,
    respawnAtTick: null,
  }));
}

/** Restart returns every pickup to available. An explicit layout replaces the default. */
export function resetPickups(world, layout = null) {
  const source = layout || world?.pickupLayout || DEFAULT_PICKUP_LAYOUT;
  world.pickups = createPickups(source);
  return world.pickups;
}

function actorIdOf(actor) {
  if (actor.id != null) return actor.id;
  if (actor.actorId != null) return actor.actorId;
  return 'player';
}

function compareActors(a, b) {
  const ia = actorIdOf(a);
  const ib = actorIdOf(b);
  if (typeof ia === 'number' && typeof ib === 'number') return ia - ib;
  const sa = String(ia);
  const sb = String(ib);
  if (sa < sb) return -1;
  if (sa > sb) return 1;
  return 0;
}

function previousFeetOf(previousFeet, actor) {
  const id = actorIdOf(actor);
  if (!previousFeet) return actor.position;
  if (typeof previousFeet.get === 'function') {
    return previousFeet.get(id) || previousFeet.get(actor) || actor.position;
  }
  if (Number.isFinite(previousFeet.x) && Number.isFinite(previousFeet.y) && Number.isFinite(previousFeet.z)) {
    return previousFeet;
  }
  return previousFeet[id] || actor.position;
}

function capsuleCentre(actor, feet) {
  const suit = SUITS[actor.armourId] || SUITS.light;
  return { x: feet.x, y: feet.y + suit.capsuleHeight / 2, z: feet.z };
}

function inContact(pickup, actor, previousFeet, currentFeet) {
  const spec = PICKUP_TYPES[pickup.type];
  const radius = spec?.contactRadius ?? CONTACT_RADIUS;
  const start = capsuleCentre(actor, previousFeet);
  const end = capsuleCentre(actor, currentFeet);
  return pointSegmentDistanceSquared(pickup.position, start, end) <= radius * radius + 1e-12;
}

/** Held-weapon ammunition with a positive finite capacity. Hand pools are not equipped. */
function equippedFinitePools(actor) {
  const suitId = actor.armourId || 'light';
  const packId = packIdOf(actor);
  const pools = [];
  const seen = new Set();
  for (const slot of actor.slots || []) {
    const weapon = WEAPONS[slot];
    if (!weapon || weapon.kind === 'tool' || !weapon.resource || seen.has(weapon.resource)) continue;
    const capacity = ammoCapacity(weapon.resource, suitId, packId);
    if (!(capacity > 0) || !Number.isFinite(capacity)) continue;
    seen.add(weapon.resource);
    pools.push({ id: weapon.resource, capacity });
  }
  return pools;
}

function canCollect(pickup, actor) {
  if (actor.alive === false) return false;
  if (pickup.type === 'med_patch') {
    return actor.hp < actor.maxHp && !actor.patchHeal;
  }
  if (pickup.type === 'supply_crate') {
    const ammo = actor.ammo || {};
    return equippedFinitePools(actor).some((pool) => (ammo[pool.id] || 0) < pool.capacity);
  }
  return false;
}

function grantPatch(actor) {
  const spec = PICKUP_TYPES.med_patch;
  actor.patchHeal = { remaining: spec.heal, rate: spec.rate };
  return { heal: spec.heal };
}

function grantCrate(actor) {
  if (!actor.ammo) actor.ammo = {};
  const amounts = {};
  for (const pool of equippedFinitePools(actor)) {
    const current = actor.ammo[pool.id] || 0;
    const grant = Math.floor(PICKUP_TYPES.supply_crate.grantFraction * pool.capacity);
    const added = Math.max(0, Math.min(grant, pool.capacity - current));
    if (added > 0) actor.ammo[pool.id] = current + added;
    amounts[pool.id] = added;
  }
  return amounts;
}

/**
 * Respawn timers advance only while the run is live. Collection uses the
 * end-of-tick feet and this tick's previous feet. A pickup that respawns
 * this tick cannot be taken until the next one. Lower actor id wins a tie.
 */
export function stepPickups(world, actors = [], previousFeet = null, tick = 0) {
  if (!world || world.phase === 'complete' || world.phase === 'failed') return world;
  if (!Array.isArray(world.pickups)) return world;
  if (!Array.isArray(world.events)) world.events = [];
  const ordered = [...actors].sort(compareActors);
  for (const pickup of world.pickups) {
    if (!pickup.available) continue;
    for (const actor of ordered) {
      if (!canCollect(pickup, actor)) continue;
      const before = previousFeetOf(previousFeet, actor);
      const feet = actor.position;
      if (!feet || !before || !inContact(pickup, actor, before, feet)) continue;
      const amounts = pickup.type === 'med_patch' ? grantPatch(actor) : grantCrate(actor);
      const spec = PICKUP_TYPES[pickup.type];
      pickup.available = false;
      pickup.respawnAtTick = tick + (spec?.respawnTicks || 0);
      world.events.push({
        type: 'pickup_collected',
        tick,
        pickupId: pickup.id,
        // Event name already uses `type`. The pickup kind is `pickupType`.
        pickupType: pickup.type,
        actorId: actorIdOf(actor),
        amounts,
      });
      break;
    }
  }
  for (const pickup of world.pickups) {
    if (pickup.available || pickup.respawnAtTick == null) continue;
    if (tick < pickup.respawnAtTick) continue;
    pickup.available = true;
    pickup.respawnAtTick = null;
    world.events.push({ type: 'pickup_respawned', tick, pickupId: pickup.id });
  }
  return world;
}
