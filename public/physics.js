import { HOME, WORLD_SIZE, heightAt, normalAt } from './terrain.js';
import { SUITS, SEPARATION_SPEED } from './weapons.js';
import { createEquippedLoadout, defaultPresetRecord } from './loadouts.js';
import { rechargeRate } from './resources.js';
import { resolvePlayerSolids, supportUnder } from './collision.js';

export const FIXED_DT = 1 / 120;
export const GRAVITY = 20;
/** Suit records live in weapons.js. Movement code keeps this name. */
export const ARMOURS = SUITS;
/**
 * Temporary movement tuning (owner request, 4 December 2026). Multipliers scale the suit values; the two
 * accelerations (m/s²) are new forces that are off at 0. The defaults reproduce the untuned controller exactly.
 * public/tuning.js edits TUNING live from an in-game panel. Remove both when the numbers are settled.
 */
export const TUNING_DEFAULTS = Object.freeze({ walkSpeed: 1, skiPush: 1, skiSteer: 1, skiDrive: 0, airControl: 0, jetSide: 1, jetUp: 1 });
export const TUNING = { ...TUNING_DEFAULTS };

const SKIN = 0.035;
const SKI_DRAG = 0.028;
const LIMIT = WORLD_SIZE / 2 - 5;
const MAX_SPEED = 220; // Numerical safety guard, far above expected route speed (m/s).
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const length = v => Math.hypot(v.x, v.y, v.z);
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const tangent = (v, n) => { const d = dot(v, n); return { x: v.x - n.x * d, y: v.y - n.y * d, z: v.z - n.z * d }; };

/** Grounded boots use authoritative input, not the ski controller's inertia. */
function setWalkingVelocity(velocity, direction, normal, armour) {
  const desired = tangent(direction, normal);
  const desiredLength = length(desired);
  const inputMagnitude = Math.min(1, Math.hypot(direction.x, direction.z));
  const scale = desiredLength > 0 ? armour.walkSpeed * TUNING.walkSpeed * inputMagnitude / desiredLength : 0;
  velocity.x = desired.x * scale;
  velocity.y = desired.y * scale;
  velocity.z = desired.z * scale;
}

/** Position is the player's feet, in metres. All gameplay state is plain data. */
export function createPlayer(armourId = 'light', spawn = HOME) {
  const id = ARMOURS[armourId] ? armourId : 'light';
  const x = clamp(Number.isFinite(spawn?.x) ? spawn.x : HOME.x, -LIMIT, LIMIT);
  const z = clamp(Number.isFinite(spawn?.z) ? spawn.z : HOME.z, -LIMIT, LIMIT);
  const loadout = createEquippedLoadout(id);
  return {
    position: { x, y: heightAt(x, z) + SKIN, z },
    velocity: { x: 0, y: 0, z: 0 },
    // Canonical pool is a fraction. Display percent is 100 * energy.
    energy: 1, grounded: true, armourId: id, jetting: false,
    recovering: false, resetCount: 0,
    hp: ARMOURS[id].maxHp, maxHp: ARMOURS[id].maxHp, alive: true, teamId: 'home',
    pack: loadout.pack, medkits: loadout.medkits, medkit: null, ammo: loadout.ammo,
    slots: loadout.slots, selectedIndex: loadout.selectedIndex, selected: loadout.selected,
    itemState: loadout.itemState, spin: 0, equipDelay: 0,
    shieldActive: false, shieldLockout: 0, shieldDepleted: false,
    lastDamageTick: -1, lastDamageAt: null, blastDetached: false,
    id: 'player', pendingPreset: defaultPresetRecord(id), autoRefit: false, resupplyOnly: false, autoArmed: true,
    refit: null, refitCooldownTicks: 0, serviceTicks: 0, serviceStationId: null,
    hpAcc: 0, ammoFrac: {}, medkitSupplyTicks: 0, awayTicks: 0,
  };
}

function recover(state) {
  const count = (Number.isFinite(state.resetCount) ? state.resetCount : 0) + 1;
  Object.assign(state, createPlayer(state.armourId));
  state.recovering = true;
  state.resetCount = count;
}

function invalid(state) {
  return !state.position || !state.velocity ||
    ![state.position.x, state.position.y, state.position.z, state.velocity.x, state.velocity.y, state.velocity.z, state.energy].every(Number.isFinite) ||
    state.position.y < -300 || state.position.y > 1400;
}

/** Advance player state; the caller supplies edge-triggered jumpPressed once only. */
export function stepPlayer(state, input = {}, dt = FIXED_DT, options = {}) {
  if (invalid(state)) { recover(state); return state; }
  if (!(dt > 0) || !Number.isFinite(dt)) return state;
  dt = Math.min(dt, 0.1);
  if (!ARMOURS[state.armourId]) state.armourId = 'light';
  const armour = ARMOURS[state.armourId];
  state.energy = clamp(state.energy, 0, 1);
  state.recovering = false;
  let forward = clamp(Number.isFinite(input.forward) ? input.forward : 0, -1, 1);
  let right = clamp(Number.isFinite(input.right) ? input.right : 0, -1, 1);
  const axisMagnitude = Math.hypot(forward, right);
  if (axisMagnitude > 1) { forward /= axisMagnitude; right /= axisMagnitude; }
  const yaw = Number.isFinite(input.yaw) ? input.yaw : 0;
  const direction = { x: -Math.sin(yaw) * forward + Math.cos(yaw) * right, y: 0, z: -Math.cos(yaw) * forward - Math.sin(yaw) * right };
  const ski = Boolean(input.ski);
  const jetHeld = Boolean(input.jet);
  // Combat debits the shared pool once per tick and passes the paid fraction.
  // An unmanaged step drains inside each substep, matching the pre-combat controller.
  const manageEnergy = options.energyManaged === true;
  const jetFraction = manageEnergy && jetHeld && Number.isFinite(options.jetFraction) ? Math.max(0, options.jetFraction) : 0;
  if (input.jumpPressed && state.grounded) {
    state.velocity.y += armour.jumpImpulse;
    state.grounded = false;
  }
  // Time and distance limits jointly prevent tunnelling across terrain ridges.
  const substeps = Math.max(1, Math.ceil(dt / FIXED_DT), Math.ceil((length(state.velocity) + 65 * dt) * dt / 0.65));
  const h = dt / Math.min(substeps, 128);
  for (let i = 0; i < Math.min(substeps, 128); i++) {
    integrate(state, direction, ski, jetHeld, jetFraction, armour, h, manageEnergy, options.solids);
  }
  if (invalid(state)) recover(state);
  return state;
}

function integrate(state, direction, ski, jetHeld, jetFraction, armour, dt, manageEnergy, solids) {
  const p = state.position, v = state.velocity;
  // A deck or ramp replaces the terrain sample only while the feet are on it.
  // Null support keeps the heightfield calls in this order, so a clear route
  // matches the terrain-only integrator.
  const support = supportUnder(p.x, p.z, p.y, armour.capsuleRadius, solids);
  const ground = support == null ? heightAt(p.x, p.z) : support.y;
  const n = support == null ? normalAt(p.x, p.z) : support.normal;
  const separation = dot(v, n);
  // Above SEPARATION_SPEED the boots are airborne, so a blast launch is not
  // overwritten by the ski-off walking assignment on this contact.
  const onGround = p.y - ground <= SKIN + 0.025 && separation <= SEPARATION_SPEED;
  state.grounded = onGround;
  let ax = 0, ay = -GRAVITY, az = 0;

  if (onGround) {
    const current = tangent(v, n);
    const desired = tangent(direction, n);
    const inputLength = length(desired);
    if (!ski) {
      // Releasing ski plants the boots: WASD owns direction/speed immediately.
      // This branch only runs at contact; jumping and jet takeoff leave it behind.
      setWalkingVelocity(v, direction, n, armour);
      // Resist slope gravity so no-input walking also holds on a hillside.
      const gravityTangent = tangent({ x: 0, y: -GRAVITY, z: 0 }, n);
      ax -= gravityTangent.x; ay -= gravityTangent.y; az -= gravityTangent.z;
    } else {
      const speed = length(current);
      const walkSpeed = armour.walkSpeed * TUNING.walkSpeed;
      if (inputLength > 0 && speed < walkSpeed) {
        // A bounded foot push helps leave the flat pad. Holding ski alone adds no thrust.
        const gain = Math.min(armour.skiPush * TUNING.skiPush, (walkSpeed - speed) / dt) / inputLength;
        ax += desired.x * gain; ay += desired.y * gain; az += desired.z * gain;
      }
      if (inputLength > 0 && TUNING.skiDrive > 0) {
        // Tuning: WASD adds or removes momentum at any speed while skiing (W with the run speeds up, S brakes).
        const drive = TUNING.skiDrive / inputLength;
        ax += desired.x * drive; ay += desired.y * drive; az += desired.z * drive;
      }
      if (inputLength > 0 && speed > 0.1) {
        // Carve with bounded lateral force; normalise to preserve speed before friction.
        const desiredUnit = { x: desired.x / inputLength, y: desired.y / inputLength, z: desired.z / inputLength };
        const along = dot(desiredUnit, current) / speed;
        const sx = desiredUnit.x - along * current.x / speed;
        const sy = desiredUnit.y - along * current.y / speed;
        const sz = desiredUnit.z - along * current.z / speed;
        const steer = armour.skiSteer * TUNING.skiSteer;
        const tx = current.x + sx * steer * dt;
        const ty = current.y + sy * steer * dt;
        const tz = current.z + sz * steer * dt;
        const preserve = speed / Math.hypot(tx, ty, tz);
        const vn = Math.max(0, separation);
        v.x = tx * preserve + n.x * vn;
        v.y = ty * preserve + n.y * vn;
        v.z = tz * preserve + n.z * vn;
      }
      const friction = Math.exp(-SKI_DRAG * dt);
      v.x *= friction; v.y *= friction; v.z *= friction;
    }
  }

  if (!onGround && TUNING.airControl > 0) {
    // Tuning: WASD steers in the air, with or without jets.
    ax += direction.x * TUNING.airControl; az += direction.z * TUNING.airControl;
  }
  const jetSide = armour.jetSide * TUNING.jetSide, jetUp = armour.jetUp * TUNING.jetUp;

  if (manageEnergy) {
    state.jetting = jetHeld && jetFraction > 0;
    if (state.jetting) {
      ax += direction.x * jetSide * jetFraction;
      ay += jetUp * jetFraction;
      az += direction.z * jetSide * jetFraction;
    }
  } else if (jetHeld) {
    // Same order as the pre-combat controller: the flag sees energy before the debit,
    // and a tick that exhausts the pool mid-substep stops thrusting on the next one.
    const demand = armour.drain * dt;
    const consumed = Math.min(state.energy, demand);
    const fraction = consumed / demand;
    state.jetting = state.energy > 0;
    if (fraction > 0) {
      ax += direction.x * jetSide * fraction;
      ay += jetUp * fraction;
      az += direction.z * jetSide * fraction;
    }
    state.energy = Math.max(0, state.energy - consumed);
  } else {
    state.jetting = false;
    state.energy = Math.min(1, state.energy + rechargeRate(armour, state.pack) * dt);
  }

  v.x += ax * dt; v.y += ay * dt; v.z += az * dt;
  if (onGround && !ski) {
    // Ground support cancels inward normal motion before position integration.
    // Otherwise vertical-only floor correction causes tiny downhill boot drift.
    const inward = Math.min(0, dot(v, n));
    v.x -= n.x * inward; v.y -= n.y * inward; v.z -= n.z * inward;
  }
  const speed = length(v);
  if (speed > MAX_SPEED) {
    const scale = MAX_SPEED / speed;
    v.x *= scale; v.y *= scale; v.z *= scale;
  }
  const origin = { x: p.x, y: p.y, z: p.z };
  p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;
  if (p.x < -LIMIT || p.x > LIMIT) { p.x = clamp(p.x, -LIMIT, LIMIT); v.x = 0; }
  if (p.z < -LIMIT || p.z > LIMIT) { p.z = clamp(p.z, -LIMIT, LIMIT); v.z = 0; }

  const endSupport = supportUnder(p.x, p.z, p.y, armour.capsuleRadius, solids);
  const floor = endSupport == null ? heightAt(p.x, p.z) + SKIN : endSupport.y;
  state.grounded = false;
  // The contact band can report support a few centimetres above a roof.
  // Pull the feet onto that deck. Terrain keeps its skin offset, and a jump
  // (upward speed above the separation limit) is left alone.
  const settleOnDeck = endSupport != null && p.y > endSupport.y && p.y - endSupport.y <= SKIN + 0.025
    && v.y <= SEPARATION_SPEED;
  if (p.y <= floor || settleOnDeck) {
    p.y = floor;
    const contact = endSupport == null ? normalAt(p.x, p.z) : endSupport.normal;
    const inward = dot(v, contact);
    if (inward < 0) { v.x -= contact.x * inward; v.y -= contact.y * inward; v.z -= contact.z * inward; }
    state.grounded = dot(v, contact) <= SEPARATION_SPEED;
    state.blastDetached = false;
    // Apply walking on the landing substep, rather than coasting until the next tick.
    if (!ski && state.grounded) setWalkingVelocity(v, direction, contact, armour);
  } else if (state.blastDetached && onGround && !ski && dot(v, normalAt(p.x, p.z)) <= SEPARATION_SPEED) {
    // A blast can leave ski-off boots in the contact band with the descent
    // already cancelled by walking. Only that pending landing may snap to the
    // skin. Ordinary crests and jumps never set the flag.
    p.y = floor;
    const contact = normalAt(p.x, p.z);
    state.grounded = true;
    state.blastDetached = false;
    setWalkingVelocity(v, direction, contact, armour);
  }
  resolvePlayerSolids(state, armour, solids, origin);
  // A slope step can leave the feet a fraction above the skin while the
  // contact band still treats them as supported. The strict snap then clears
  // grounded, so a player at rest reads as airborne. Only a near-zero
  // velocity takes this path. A moving miss keeps the recorded jump timing.
  if (!state.grounded && length(v) <= SEPARATION_SPEED) {
    const restSupport = supportUnder(p.x, p.z, p.y, armour.capsuleRadius, solids);
    const restGround = restSupport == null ? heightAt(p.x, p.z) : restSupport.y;
    const restNormal = restSupport == null ? normalAt(p.x, p.z) : restSupport.normal;
    if (p.y - restGround <= SKIN + 0.025 && dot(v, restNormal) <= SEPARATION_SPEED) {
      state.grounded = true;
    }
  }
}
