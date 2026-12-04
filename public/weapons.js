/**
 * Versioned combat and suit configuration. Units are metres, seconds, HP and
 * the normalised energy fraction [0,1]. Chaingun, grenade, mortar, the shield
 * pack, the arsenal weapons and the repair and medical tools read these
 * numbers. Carried throwables and the laser finder read THROWABLES and FINDER
 * (version lf-throwables-2). Plasma fires as an ammo projectile. `released`
 * stays false, so the preset editor still omits it.
 */
export const COMBAT_CONFIG_VERSION = 2;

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

/** `released: false` on a row stays unreleased. Omitted means released. */
const weapon = (fields) => Object.freeze({ released: true, ...fields });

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
  repair: weapon({
    id: 'repair', name: 'Repair tool', suits: Object.freeze(['light', 'medium', 'heavy']),
    slotCost: 1, resource: null, kind: 'tool', target: 'structure', shotInterval: 0, spinUp: 0,
    launchSpeed: 0, acceleration: 0, terminalSpeed: 0, inheritance: 0,
    gravity: 0, radius: 0, ownerGrace: 0, armingDelay: 0, lifetime: 0,
    expiry: 'remove', ammoPerShot: 0, energyPerShot: 0,
    maxDamage: 0, blastRadius: 0, maxImpulse: 0,
    range: 5, energyPerSecond: 0.15, restorePerSecond: 20,
  }),
  medical: weapon({
    id: 'medical', name: 'Medical tool', suits: Object.freeze(['light', 'medium', 'heavy']),
    slotCost: 1, resource: null, kind: 'tool', target: 'player', shotInterval: 0, spinUp: 0,
    launchSpeed: 0, acceleration: 0, terminalSpeed: 0, inheritance: 0,
    gravity: 0, radius: 0, ownerGrace: 0, armingDelay: 0, lifetime: 0,
    expiry: 'remove', ammoPerShot: 0, energyPerShot: 0,
    maxDamage: 0, blastRadius: 0, maxImpulse: 0,
    range: 5, energyPerSecond: 0.15, restorePerSecond: 15,
  }),
  blaster: weapon({
    id: 'blaster', name: 'Blaster', suits: Object.freeze(['light', 'medium', 'heavy']),
    slotCost: 1, resource: null, kind: 'energyProjectile', released: false,
    fireMode: 'auto', shotInterval: 0.3, spinUp: 0,
    launchSpeed: 200, acceleration: 0, terminalSpeed: 200, inheritance: 0.5,
    gravity: 0, radius: 0.03, ownerGrace: Infinity, armingDelay: 0, lifetime: 2,
    expiry: 'remove', ammoPerShot: 0, energyPerShot: 0.08, minEnergy: 0.08,
    maxDamage: 20, blastRadius: 0, maxImpulse: 0,
  }),
  plasma: weapon({
    id: 'plasma', name: 'Plasma gun', suits: Object.freeze(['light', 'medium', 'heavy']),
    slotCost: 1, resource: 'plasma', kind: 'ammoProjectile', released: false,
    fireMode: 'auto', shotInterval: 0.6, spinUp: 0,
    launchSpeed: 55, acceleration: 0, terminalSpeed: 55, inheritance: 0.3,
    gravity: 0, radius: 0.12, ownerGrace: 0.25, armingDelay: 0, lifetime: 3,
    expiry: 'remove', ammoPerShot: 1, energyPerShot: 0, minEnergy: 0,
    maxDamage: 55, blastRadius: 4, maxImpulse: 0,
  }),
  laserRifle: weapon({
    id: 'laserRifle', name: 'Laser rifle', suits: Object.freeze(['light']),
    requiresSuit: 'light', requiresPack: 'energy',
    slotCost: 1, resource: null, kind: 'ray', released: false,
    fireMode: 'semi', shotInterval: 1, spinUp: 0,
    launchSpeed: 0, acceleration: 0, terminalSpeed: 0, inheritance: 0,
    gravity: 0, radius: 0, ownerGrace: 0, armingDelay: 0, lifetime: 0,
    expiry: 'remove', ammoPerShot: 0, energyPerShot: 0, minEnergy: 0.2, maxEnergy: 0.6,
    maxDamage: 75, range: 500, blastRadius: 0, maxImpulse: 0,
  }),
  drainLance: weapon({
    id: 'drainLance', name: 'Drain lance', suits: Object.freeze(['light', 'medium', 'heavy']),
    slotCost: 1, resource: null, kind: 'beam', released: false,
    fireMode: 'beam', shotInterval: 0, spinUp: 0,
    launchSpeed: 0, acceleration: 0, terminalSpeed: 0, inheritance: 0,
    gravity: 0, radius: 0, ownerGrace: 0, armingDelay: 0, lifetime: 0,
    expiry: 'remove', ammoPerShot: 0, energyPerShot: 0, minEnergy: 0.03,
    maxDamage: 8, range: 35, drainPerSecond: 0.12, disruptPerSecond: 0.4,
    blastRadius: 0, maxImpulse: 0,
  }),
});

export const AMMO_CAPACITY = Object.freeze({
  disc: Object.freeze({ light: 15, medium: 15, heavy: 15 }),
  bullet: Object.freeze({ light: 100, medium: 150, heavy: 200 }),
  grenade: Object.freeze({ light: 10, medium: 10, heavy: 15 }),
  mortar: Object.freeze({ light: 0, medium: 0, heavy: 8 }),
  plasma: Object.freeze({ light: 30, medium: 40, heavy: 50 }),
});

export const MEDKIT = Object.freeze({ heal: 35, duration: 2, rate: 17.5 });

/** Held-item change locks the new item for this long. Exact multiple of 1/120 s. */
export const EQUIP_DELAY = 0.25;

/**
 * Shield pack. Upkeep and absorption debit the one shared energy pool.
 * `absorbPerHp` is energy per absorbed hit point.
 */
export const SHIELD = Object.freeze({
  upkeepPerSecond: 0.06,
  absorbPerHp: 0.01,
  minEnergy: 0.05,
  lockout: 1,
});

/** A shell slower than this on a supporting surface is resting, not bouncing. */
export const REST_SPEED = 0.5;

/** Minimum world-up component for a surface that can support a resting shell. */
export const SUPPORT_DOT = 0.7;

export const PRACTICE_TARGET_HP = 100;

/**
 * Carried pools and throwable bodies. Version lf-throwables-2.
 * Pools are not held slots: every suit carries them, with no preset choice.
 */
export const THROWABLES = Object.freeze({
  version: 'lf-throwables-2',
  // Owner decision, 4 December 2026: emulate Tribes 1 (base scripts Mine.cs,
  // item.cs, ArmorData.cs; engine explosion.cpp). Scale: 150 HP per Tribes
  // damage unit, metres and seconds 1:1. Impulse uses the disc convention:
  // disc 16 m/s for Tribes kickback 150.
  pools: Object.freeze({
    handGrenade: Object.freeze({ light: 5, medium: 6, heavy: 8 }), // count. = T1.
    mine: Object.freeze({ light: 3, medium: 3, heavy: 3 }), // count. = T1.
    beacon: Object.freeze({ light: 3, medium: 3, heavy: 3 }), // count. = T1.
  }),
  handGrenade: Object.freeze({
    chargeTicks: 120, // ticks (1.0 s). = T1.
    strengthMin: 0.3, // multiplier. = T1.
    strengthMax: 1.0, // multiplier. = T1.
    maxLaunchSpeed: 30, // m/s at full strength, so 9–30 m/s. = T1.
    inheritance: 1, // fraction of thrower velocity. = T1.
    loft: 0.5, // rad × cos(view pitch), added to the pitch. = T1.
    gravity: 20, // m/s²
    radius: 0.12, // m
    restitution: 0.15, // bounce, core formula. = T1.
    tangentRetention: 0.4, // bounce, core formula. High friction, as T1.
    ownerGraceTicks: 30, // ticks (0.25 s). Collision only, never blast immunity.
    fuseTicks: 240, // ticks (2.0 s) from release, not cookable. = T1.
    maxDamage: 75, // HP at the centre (0.5 Tribes units). = T1.
    blastRadius: 10, // m, linear falloff. = T1.
    maxImpulse: 16 * 100 / 150, // m/s on a light suit (T1 kickback 100). ≈ 10.7.
    damageable: false, // never detonated by other blasts
    livePerOwner: 5, // count
    liveWorld: 32, // count
    // Left-hand mirror of the core muzzle. Section 2.4.
    originForward: 0.45, // m along aim
    originRight: 0.16, // m subtracted along camera right
    originDown: 0.15, // m along world up
    blockedClearance: 0.13, // m. Nearer than this rejects the throw.
  }),
  mine: Object.freeze({
    maxLaunchSpeed: 15, // m/s at full strength (same charge rule), so 4.5–15 m/s. = T1.
    inheritance: 1, // fraction of thrower velocity. = T1.
    loft: 0.5, // rad × cos(view pitch). = T1.
    gravity: 20, // m/s²
    radius: 0.15, // m
    restitution: 0.1, // bounce, core formula
    tangentRetention: 0.6, // bounce, core formula
    ownerGraceTicks: 30, // ticks
    restSpeed: 0.5, // m/s. Core resting rule.
    supportDot: 0.7, // dot(normal, world up). Core resting rule.
    settleTicks: 120, // continuous resting ticks (1.0 s) before it arms. = T1.
    mineTouchRadius: 1, // m, centre to centre. An armed mine this near another mine sets both off. = T1.
    triggerRadius: 2.5, // m, centre to capsule surface, ANY player, owner included. = T1.
    durability: 25, // HP of direct hits. Any explosion that reaches it sets it off. = T1.
    maxDamage: 100, // HP at the centre. = T1.
    blastRadius: 10, // m, linear falloff. = T1.
    maxImpulse: 16, // m/s on a light suit (T1 kickback 150). = T1.
    livePerOwner: 3, // count. A fourth removes the owner's oldest quietly.
    liveWorld: 24, // count
  }),
  beacon: Object.freeze({
    rayLength: 3, // m from the eye. = T1, deliberate.
    supportDot: 0.5, // dot(normal, world up). Terrain or static solid.
    clearanceBeacon: 1, // m from any beacon or mine
    clearanceCapsule: 0.3, // m from any capsule surface
    targetLift: 0.3, // m along the surface normal
    durability: 10, // HP
    expiryTicks: 14400, // ticks (120 s)
    removalReach: 3, // m, aimed, clear line of sight
    deployedPerOwner: 3, // count
    deployedWorld: 24, // count
  }),
  shared: Object.freeze({
    throwLockTicks: 60, // ticks (0.5 s). Grenade and mine share it. = T1.
    rejectionIntervalTicks: 60, // ticks. At most 2 rejection notices per second per reason.
    explosionsPerTick: 128, // count. The rest carry, in order.
  }),
});

/** Laser finder. Held tool, one slot, every suit. Not a damaging weapon. */
export const FINDER = Object.freeze({
  version: 'lf-throwables-2',
  id: 'finder',
  slotCost: 1, // held slot
  minEnergy: 0.05, // fraction. = T1's 5/100, deliberate.
  demandPerSecond: 0.15, // energy fraction per second, gross, through the allocator
  rayLength: 1000, // m
  cueCooldownTicks: 1800, // ticks (15 s)
  helperIntervalTicks: 12, // ticks (10 Hz). Presentation only.
  helperRange: 1000, // m. All team points.
});

/** Canonical presets. Item order is slot-key order. */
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
  throwables: THROWABLES,
  finder: FINDER,
});

export function defaultAmmo(suitId) {
  const id = SUITS[suitId] ? suitId : 'light';
  const ammo = {};
  for (const itemId of DEFAULT_PRESETS[id].slots) {
    const item = WEAPONS[itemId];
    if (!item || item.kind === 'tool' || !item.resource) continue;
    const table = AMMO_CAPACITY[item.resource];
    if (table && table[id] > 0) ammo[item.resource] = table[id];
  }
  return ammo;
}

const cross3 = (a, b) => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});

function unit(v) {
  const len = Math.hypot(v.x, v.y, v.z);
  return len > 1e-8 ? { x: v.x / len, y: v.y / len, z: v.z / len } : { x: 0, y: 0, z: 1 };
}

/**
 * Deterministic chaingun direction.
 * Sample i = shotIndex mod 16. Offset length is
 * sqrt((i+0.5)/16) * tan(1°), rotated by i * spreadGoldenAngle
 * in the right/up basis of the aim, then normalised.
 * Right is aim × world up (fallback aim × world X when the aim is vertical).
 * Up is right × aim.
 */
export function chaingunDirection(aim, shotIndex = 0) {
  const samples = WEAPONS.chaingun.spreadSamples;
  const i = ((shotIndex % samples) + samples) % samples;
  const forward = unit(aim || { x: 0, y: 0, z: -1 });
  let right = cross3(forward, { x: 0, y: 1, z: 0 });
  if (Math.hypot(right.x, right.y, right.z) < 1e-8) right = cross3(forward, { x: 1, y: 0, z: 0 });
  right = unit(right);
  const up = unit(cross3(right, forward));
  const radius = Math.sqrt((i + 0.5) / samples) * Math.tan(WEAPONS.chaingun.spreadHalfAngleDegrees * Math.PI / 180);
  const angle = i * WEAPONS.chaingun.spreadGoldenAngle;
  const ox = forward.x + right.x * Math.cos(angle) * radius + up.x * Math.sin(angle) * radius;
  const oy = forward.y + right.y * Math.cos(angle) * radius + up.y * Math.sin(angle) * radius;
  const oz = forward.z + right.z * Math.cos(angle) * radius + up.z * Math.sin(angle) * radius;
  return unit({ x: ox, y: oy, z: oz });
}
