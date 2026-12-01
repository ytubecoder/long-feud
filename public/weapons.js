/**
 * Versioned combat and suit configuration. Units are metres, seconds, HP and
 * the normalised energy fraction [0,1]. Milestones C–D own every weapon
 * behaviour except the disc; their numbers live here so they are not retuned
 * in scattered code.
 */
export const COMBAT_CONFIG_VERSION = 1;

/** Outward ground speed above which boots leave the walking assignment (m/s). */
export const SEPARATION_SPEED = 0.02;

/** Explosion origin is lifted off a struck surface to avoid false self-occlusion (m). */
export const SURFACE_BIAS = 0.02;

export const MUZZLE = Object.freeze({
  forward: 0.45,
  right: 0.16,
  down: 0.15,
});

export const LIMITS = Object.freeze({
  maxProjectiles: 128,
  maxProjectilesPerActor: 32,
  rejectionInterval: 0.5,
});

const suit = (fields) => Object.freeze(fields);

/** Intrinsic recharge is the legacy rate divided by the Energy pack's 1.5. */
export const SUITS = Object.freeze({
  light: suit({
    name: 'Light', eyeHeight: 1.7, walkSpeed: 11, jumpImpulse: 8.5,
    jetUp: 33, jetSide: 14, drain: 0.22, recharge: 0.21,
    intrinsicRecharge: 0.21 / 1.5, skiSteer: 10, skiPush: 12,
    maxHp: 100, slots: 3, blastMass: 1, capsuleRadius: 0.35, capsuleHeight: 1.8,
  }),
  medium: suit({
    name: 'Medium', eyeHeight: 1.85, walkSpeed: 9, jumpImpulse: 7.8,
    jetUp: 30, jetSide: 11, drain: 0.25, recharge: 0.20,
    intrinsicRecharge: 0.20 / 1.5, skiSteer: 8, skiPush: 10,
    maxHp: 150, slots: 5, blastMass: 1.35, capsuleRadius: 0.38, capsuleHeight: 2,
  }),
  heavy: suit({
    name: 'Heavy', eyeHeight: 2.05, walkSpeed: 7, jumpImpulse: 7,
    jetUp: 27, jetSide: 8, drain: 0.29, recharge: 0.19,
    intrinsicRecharge: 0.19 / 1.5, skiSteer: 5, skiPush: 8,
    maxHp: 200, slots: 4, blastMass: 1.8, capsuleRadius: 0.42, capsuleHeight: 2.2,
  }),
});

const weapon = (fields) => Object.freeze(fields);

export const WEAPONS = Object.freeze({
  disc: weapon({
    id: 'disc', name: 'Disc launcher', suits: Object.freeze(['light', 'medium', 'heavy']),
    slotCost: 1, resource: 'disc', shotInterval: 1.25, spinUp: 0,
    launchSpeed: 65, acceleration: 5, terminalSpeed: 80, inheritance: 0.5,
    gravity: 0, radius: 0.12, ownerGrace: 0.25, armingDelay: 0, lifetime: 6.5,
    expiry: 'remove', ammoPerShot: 1, energyPerShot: 0,
    maxDamage: 75, blastRadius: 7.5, maxImpulse: 16,
  }),
  chaingun: weapon({
    id: 'chaingun', name: 'Chaingun', suits: Object.freeze(['light', 'medium', 'heavy']),
    slotCost: 1, resource: 'bullet', shotInterval: 0.1, spinUp: 0.3,
    launchSpeed: 425, acceleration: 0, terminalSpeed: 425, inheritance: 1,
    gravity: 0, radius: 0.015, ownerGrace: Infinity, armingDelay: 0, lifetime: 1.5,
    expiry: 'remove', ammoPerShot: 1, energyPerShot: 0,
    maxDamage: 10, blastRadius: 0, maxImpulse: 0,
    spreadHalfAngleDegrees: 1, spreadSamples: 16,
    spreadGoldenAngle: 2.399963229728653,
  }),
  grenade: weapon({
    id: 'grenade', name: 'Grenade launcher', suits: Object.freeze(['light', 'medium', 'heavy']),
    slotCost: 1, resource: 'grenade', shotInterval: 1, spinUp: 0,
    launchSpeed: 55, acceleration: 0, terminalSpeed: 55, inheritance: 0.5,
    gravity: 20, radius: 0.12, ownerGrace: 0.25, armingDelay: 1, lifetime: 10,
    expiry: 'detonate', ammoPerShot: 1, energyPerShot: 0,
    maxDamage: 90, blastRadius: 15, maxImpulse: 22,
    restitution: 0.45, tangentRetention: 0.85,
  }),
  mortar: weapon({
    id: 'mortar', name: 'Mortar', suits: Object.freeze(['heavy']),
    slotCost: 1, resource: 'mortar', shotInterval: 2.5, spinUp: 0,
    launchSpeed: 74, acceleration: 0, terminalSpeed: 74, inheritance: 0.5,
    gravity: 20, radius: 0.2, ownerGrace: 0.25, armingDelay: 2, lifetime: 10,
    expiry: 'detonate', ammoPerShot: 1, energyPerShot: 0,
    maxDamage: 160, blastRadius: 20, maxImpulse: 32,
    restitution: 0.1, tangentRetention: 0.75,
  }),
});

export const AMMO_CAPACITY = Object.freeze({
  disc: Object.freeze({ light: 15, medium: 15, heavy: 15 }),
  bullet: Object.freeze({ light: 100, medium: 150, heavy: 200 }),
  grenade: Object.freeze({ light: 10, medium: 10, heavy: 15 }),
  mortar: Object.freeze({ light: 0, medium: 0, heavy: 8 }),
});

export const MEDKIT = Object.freeze({ heal: 35, duration: 2, rate: 17.5 });

export const PRACTICE_TARGET_HP = 100;

/** Canonical presets. Only the disc is usable until later milestones. */
export const DEFAULT_PRESETS = Object.freeze({
  light: Object.freeze({ slots: Object.freeze(['disc', 'chaingun', 'grenade']), pack: 'energy', medkits: 1 }),
  medium: Object.freeze({ slots: Object.freeze(['disc', 'chaingun', 'grenade', 'repair', 'medical']), pack: 'energy', medkits: 1 }),
  heavy: Object.freeze({ slots: Object.freeze(['disc', 'grenade', 'mortar', 'repair']), pack: 'energy', medkits: 1 }),
});

export const COMBAT_CONFIG = Object.freeze({
  version: COMBAT_CONFIG_VERSION,
  units: Object.freeze({
    length: 'm', time: 's', speed: 'm/s', acceleration: 'm/s^2',
    health: 'HP', energy: 'fraction of suit pool', impulse: 'm/s',
    blastMass: 'dimensionless divisor on blast velocity impulse',
  }),
  suits: SUITS,
  weapons: WEAPONS,
  ammo: AMMO_CAPACITY,
  medkit: MEDKIT,
  presets: DEFAULT_PRESETS,
  muzzle: MUZZLE,
  limits: LIMITS,
});

export function defaultAmmo(suitId) {
  const id = SUITS[suitId] ? suitId : 'light';
  const ammo = {};
  for (const itemId of DEFAULT_PRESETS[id].slots) {
    const item = WEAPONS[itemId];
    if (!item || item.energyPerShot > 0 && !item.resource) continue;
    const table = AMMO_CAPACITY[item.resource];
    if (table && table[id] > 0) ammo[item.resource] = table[id];
  }
  return ammo;
}
