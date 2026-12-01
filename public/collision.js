/**
 * Solid pieces for bays, bases and the waystation: box and yaw-only ramp
 * support, capsule resolution, swept projectile hits and segment line of
 * sight. Pure. Pieces come from world-layout.js and the level file.
 *
 * A ramp's projectile sweep in combat.js still uses the ramp's AABB, because
 * that sweep is not edited here. Player support and segment line of sight
 * use the wedge.
 */
import { SUITS } from './weapons.js';
import { heightAt } from './terrain.js';
import { allSolids } from './world-layout.js';

const UP = Object.freeze({ x: 0, y: 1, z: 0 });

/** Stage brief: 0.45 m is climbed. The level-world spec's 0.3 m is overridden. */
export const STEP_HEIGHT = 0.45;
/** A deck this close to the heightfield is the same ground, not a second support. */
const FLUSH = 0.02;

const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });

export function solidsOf(game) {
  if (game?.solids) return game.solids;
  return allSolids();
}

function isRamp(solid) {
  return solid?.kind === 'ramp';
}

/** Boxes only. Ramps carry an AABB for the combat sweep and are not boxes. */
export function boxSolids(solids = allSolids()) {
  return solids.filter((solid) => solid.min && solid.max && !isRamp(solid));
}

export function rampSolids(solids = allSolids()) {
  return solids.filter((solid) => isRamp(solid));
}

/**
 * Physics yaw frame. Forward is (-sin yaw, 0, -cos yaw), the same basis the
 * movement step uses. `yaw` 0 faces -Z. The normal leans downhill.
 * Check: yaw 0, rise > 0 → forward (0, 0, -1), normal (0, cos θ, sin θ).
 */
export function rampBasis(yaw, rise, length) {
  const forward = { x: -Math.sin(yaw), y: 0, z: -Math.cos(yaw) };
  const right = { x: Math.cos(yaw), y: 0, z: -Math.sin(yaw) };
  const theta = Math.atan2(rise, Math.max(length, 1e-6));
  const s = Math.sin(theta);
  const c = Math.cos(theta);
  const normal = { x: -s * forward.x, y: c, z: -s * forward.z };
  return { forward, right, normal, theta };
}

const rampFrames = new WeakMap();

function frameOf(ramp) {
  let frame = rampFrames.get(ramp);
  if (!frame) {
    frame = rampBasis(ramp.yaw || 0, ramp.rise, ramp.length);
    rampFrames.set(ramp, frame);
  }
  return frame;
}

function rampCoords(ramp, x, z) {
  const frame = frameOf(ramp);
  const dx = x - ramp.x;
  const dz = z - ramp.z;
  return {
    u: dx * frame.forward.x + dz * frame.forward.z,
    v: dx * frame.right.x + dz * frame.right.z,
    frame,
  };
}

function surfaceAt(ramp, u) {
  const t = Math.max(0, Math.min(ramp.length, u));
  return ramp.y + (t / ramp.length) * ramp.rise;
}

function onRampFootprint(ramp, u, v, pad = 0) {
  return u >= -pad && u <= ramp.length + pad && Math.abs(v) <= ramp.width * 0.5 + pad;
}

/** True when a point lies in the solid wedge, strictly below the walking surface. */
function pointInWedge(point, ramp) {
  const { u, v } = rampCoords(ramp, point.x, point.z);
  if (!onRampFootprint(ramp, u, v, 0)) return false;
  const top = surfaceAt(ramp, u);
  const bottom = top - (ramp.thickness || 0.6);
  return point.y < top - 1e-4 && point.y > bottom;
}

function overlapsHoriz(x, z, radius, box) {
  return x >= box.min.x - radius && x <= box.max.x + radius
    && z >= box.min.z - radius && z <= box.max.z + radius;
}

function flushWithGround(x, z, top) {
  return Math.abs(top - heightAt(x, z)) <= FLUSH;
}

/** Highest walkable box top under a capsule that is already standing on it. */
export function standingDeck(x, z, feetY, radius, solids = allSolids()) {
  let best = null;
  for (const box of boxSolids(solids)) {
    if (!overlapsHoriz(x, z, radius, box)) continue;
    const top = box.max.y;
    if (feetY < top - 0.05 || feetY > top + 0.08) continue;
    if (flushWithGround(x, z, top)) continue;
    if (best == null || top > best) best = top;
  }
  return best;
}

/**
 * Ground replacement for one substep. Null means the heightfield, and the
 * caller must then sample heightAt and normalAt itself so a clear route
 * stays bit-identical. Flat decks use world up. Ramps use the wedge normal.
 */
export function supportUnder(x, z, feetY, radius, solids = allSolids()) {
  let best = null;
  const deck = standingDeck(x, z, feetY, radius, solids);
  if (deck != null) best = { y: deck, normal: UP };
  for (const ramp of rampSolids(solids)) {
    const { u, v, frame } = rampCoords(ramp, x, z);
    if (!onRampFootprint(ramp, u, v, 0.02)) continue;
    const y = surfaceAt(ramp, u);
    if (feetY < y - 0.05 || feetY > y + 0.08) continue;
    if (!best || y > best.y) best = { y, normal: frame.normal };
  }
  return best;
}

/**
 * Swept sphere against an AABB. `point` is on the box surface.
 * A centre already inside the expanded box hits at t = 0.
 */
export function sweepSphereAabb(a, b, radius, box) {
  const min = { x: box.min.x - radius, y: box.min.y - radius, z: box.min.z - radius };
  const max = { x: box.max.x + radius, y: box.max.y + radius, z: box.max.z + radius };
  const delta = sub(b, a);
  let tEnter = 0;
  let tExit = 1;
  let normal = null;
  for (const axis of ['x', 'y', 'z']) {
    const origin = a[axis];
    const span = delta[axis];
    if (Math.abs(span) < 1e-15) {
      if (origin < min[axis] || origin > max[axis]) return null;
      continue;
    }
    let tNear = (min[axis] - origin) / span;
    let tFar = (max[axis] - origin) / span;
    let face = -1;
    if (tNear > tFar) {
      const swap = tNear;
      tNear = tFar;
      tFar = swap;
      face = 1;
    }
    if (tNear > tEnter) {
      tEnter = tNear;
      normal = { x: 0, y: 0, z: 0, [axis]: face };
    }
    if (tFar < tExit) tExit = tFar;
    if (tEnter > tExit) return null;
  }
  if (tExit < 0 || tEnter > 1) return null;
  const t = tEnter > 0 ? tEnter : 0;
  const n = normal || { ...UP };
  const centre = { x: a.x + delta.x * t, y: a.y + delta.y * t, z: a.z + delta.z * t };
  return {
    t,
    normal: n,
    point: { x: centre.x - n.x * radius, y: centre.y - n.y * radius, z: centre.z - n.z * radius },
  };
}

/** True when the open segment crosses a solid. Endpoint touches can be ignored. */
export function segmentHitsSolid(a, b, solid, { ignoreIds = null, padding = 0.02 } = {}) {
  if (!solid?.min || !solid?.max) return false;
  if (ignoreIds && ignoreIds.has(solid.id)) return false;
  const hit = sweepSphereAabb(a, b, 0, solid);
  if (!hit) return false;
  const span = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
  return hit.t * span > padding && hit.t < 1 - 1e-4;
}

function segmentHitsRamp(a, b, ramp, options = {}) {
  if (!ramp) return false;
  if (options.ignoreIds && options.ignoreIds.has(ramp.id)) return false;
  const span = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
  const steps = Math.max(8, Math.ceil(span / 0.25));
  const padding = options.padding ?? 0.02;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (t * span <= padding || t >= 1 - 1e-4) continue;
    if (pointInWedge(lerp(a, b, t), ramp)) return true;
  }
  return false;
}

export function segmentBlockedBySolids(a, b, solids = allSolids(), options = {}) {
  for (const solid of solids) {
    if (isRamp(solid)) {
      if (segmentHitsRamp(a, b, solid, options)) return true;
    } else if (segmentHitsSolid(a, b, solid, options)) return true;
  }
  return false;
}

/** Heightfield probe between the endpoints. Flat service pads do not trip it. */
export function segmentHitsTerrain(a, b) {
  const steps = 8;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = a.x + (b.x - a.x) * t;
    const y = a.y + (b.y - a.y) * t;
    const z = a.z + (b.z - a.z) * t;
    if (y < heightAt(x, z) - 0.05) return true;
  }
  return false;
}

export function capsuleOverlapsBox(position, radius, height, box) {
  const minX = position.x - radius;
  const maxX = position.x + radius;
  const minY = position.y;
  const maxY = position.y + height;
  const minZ = position.z - radius;
  const maxZ = position.z + radius;
  return minX < box.max.x && maxX > box.min.x
    && minY < box.max.y && maxY > box.min.y
    && minZ < box.max.z && maxZ > box.min.z;
}

function wedgeOverlapsCapsule(position, radius, height, ramp) {
  const { u, v } = rampCoords(ramp, position.x, position.z);
  if (u < -radius || u > ramp.length + radius) return false;
  if (Math.abs(v) > ramp.width * 0.5 + radius) return false;
  const top = surfaceAt(ramp, u);
  const bottom = top - (ramp.thickness || 0.6);
  if (position.y >= top - 1e-4 || position.y + height <= bottom) return false;
  if (onRampFootprint(ramp, u, v, 0)) return true;
  const cu = Math.max(0, Math.min(ramp.length, u));
  const half = ramp.width * 0.5;
  const cv = Math.max(-half, Math.min(half, v));
  const frame = frameOf(ramp);
  const edgeX = ramp.x + frame.forward.x * cu + frame.right.x * cv;
  const edgeZ = ramp.z + frame.forward.z * cu + frame.right.z * cv;
  return Math.hypot(position.x - edgeX, position.z - edgeZ) < radius;
}

/** True when the suit capsule at `position` (feet) overlaps any solid. */
export function capsuleObstructed(position, suitId, solids = allSolids()) {
  const suit = SUITS[suitId] || SUITS.light;
  return capsuleOverlapsAny(position, suit.capsuleRadius, suit.capsuleHeight, solids);
}

function raisedClear(position, suit, box, solids) {
  const raised = { x: position.x, y: box.max.y, z: position.z };
  for (const other of boxSolids(solids)) {
    if (other === box) continue;
    if (capsuleOverlapsBox(raised, suit.capsuleRadius, suit.capsuleHeight, other)) return false;
  }
  return true;
}

function pushRamp(state, suit, ramp) {
  const p = state.position;
  if (!wedgeOverlapsCapsule(p, suit.capsuleRadius, suit.capsuleHeight, ramp)) return false;
  const { u, v, frame } = rampCoords(ramp, p.x, p.z);
  const top = surfaceAt(ramp, u);
  if (onRampFootprint(ramp, u, v, 0.02) && p.y < top) {
    p.y = top;
    const into = dot(state.velocity, frame.normal);
    if (into < 0) {
      state.velocity.x -= frame.normal.x * into;
      state.velocity.y -= frame.normal.y * into;
      state.velocity.z -= frame.normal.z * into;
    }
    state.grounded = true;
    return true;
  }
  const insideU = Math.max(0, Math.min(ramp.length, u));
  const half = ramp.width * 0.5;
  const insideV = Math.max(-half, Math.min(half, v));
  const outU = u - insideU;
  const outV = v - insideV;
  if (Math.abs(outV) >= Math.abs(outU)) {
    const sign = v >= 0 ? 1 : -1;
    p.x += frame.right.x * sign * 0.02;
    p.z += frame.right.z * sign * 0.02;
    const into = sign * (state.velocity.x * frame.right.x + state.velocity.z * frame.right.z);
    if (into < 0) {
      state.velocity.x -= frame.right.x * sign * into;
      state.velocity.z -= frame.right.z * sign * into;
    }
  }
  return true;
}

function pushOut(state, suit, solids) {
  const radius = suit.capsuleRadius;
  const height = suit.capsuleHeight;
  for (let iter = 0; iter < 4; iter++) {
    let hit = false;
    for (const box of boxSolids(solids)) {
      const p = state.position;
      const overlapX = Math.min(p.x + radius, box.max.x) - Math.max(p.x - radius, box.min.x);
      const overlapY = Math.min(p.y + height, box.max.y) - Math.max(p.y, box.min.y);
      const overlapZ = Math.min(p.z + radius, box.max.z) - Math.max(p.z - radius, box.min.z);
      if (!(overlapX > 1e-8 && overlapY > 1e-8 && overlapZ > 1e-8)) continue;
      hit = true;
      const rise = box.max.y - p.y;
      if (rise > -0.02 && rise <= STEP_HEIGHT && state.velocity.y <= 0.5 && raisedClear(p, suit, box, solids)) {
        p.y = box.max.y;
        if (state.velocity.y < 0) state.velocity.y = 0;
        state.grounded = true;
        continue;
      }
      const feetFromTop = box.max.y - p.y;
      if (state.velocity.y <= 0.05 && feetFromTop >= -0.02 && feetFromTop <= overlapY + 1e-6
        && feetFromTop <= overlapX && feetFromTop <= overlapZ) {
        p.y = box.max.y;
        if (state.velocity.y < 0) state.velocity.y = 0;
        state.grounded = true;
        continue;
      }
      const headFromBottom = p.y + height - box.min.y;
      if (state.velocity.y >= -0.05 && headFromBottom >= -0.02 && headFromBottom <= overlapY + 1e-6
        && headFromBottom <= overlapX && headFromBottom <= overlapZ) {
        p.y = box.min.y - height;
        if (state.velocity.y > 0) state.velocity.y = 0;
        continue;
      }
      if (overlapX < overlapZ) {
        const dir = p.x < (box.min.x + box.max.x) * 0.5 ? -1 : 1;
        p.x += dir * overlapX;
        if (dir < 0 && state.velocity.x > 0) state.velocity.x = 0;
        if (dir > 0 && state.velocity.x < 0) state.velocity.x = 0;
      } else {
        const dir = p.z < (box.min.z + box.max.z) * 0.5 ? -1 : 1;
        p.z += dir * overlapZ;
        if (dir < 0 && state.velocity.z > 0) state.velocity.z = 0;
        if (dir > 0 && state.velocity.z < 0) state.velocity.z = 0;
      }
    }
    for (const ramp of rampSolids(solids)) {
      if (pushRamp(state, suit, ramp)) hit = true;
    }
    if (!hit) break;
  }
}

function sweepFeet(origin, end, radius, height, box) {
  const expanded = {
    min: { x: box.min.x - radius, y: box.min.y - height, z: box.min.z - radius },
    max: { x: box.max.x + radius, y: box.max.y, z: box.max.z + radius },
  };
  return sweepSphereAabb(origin, end, 0, expanded);
}

function nearRange(a, b, radius, height, solids) {
  const minX = Math.min(a.x, b.x);
  const maxX = Math.max(a.x, b.x);
  const minY = Math.min(a.y, b.y);
  const maxY = Math.max(a.y, b.y);
  const minZ = Math.min(a.z, b.z);
  const maxZ = Math.max(a.z, b.z);
  for (const box of boxSolids(solids)) {
    if (maxX >= box.min.x - radius - 0.5 && minX <= box.max.x + radius + 0.5
      && maxZ >= box.min.z - radius - 0.5 && minZ <= box.max.z + radius + 0.5
      && maxY + height >= box.min.y - 0.5 && minY <= box.max.y + 0.5) return true;
  }
  for (const ramp of rampSolids(solids)) {
    const mid = { x: (a.x + b.x) * 0.5, z: (a.z + b.z) * 0.5 };
    const { u, v } = rampCoords(ramp, mid.x, mid.z);
    if (u >= -radius - 1 && u <= ramp.length + radius + 1
      && Math.abs(v) <= ramp.width * 0.5 + radius + 1) return true;
  }
  return false;
}

/** Stop a capsule that would pass through a wall or ceiling between samples. */
function sweepCapsule(state, origin, radius, height, solids) {
  const p = state.position;
  let best = null;
  for (const box of boxSolids(solids)) {
    const rise = box.max.y - origin.y;
    if (rise > -0.02 && rise <= STEP_HEIGHT) continue;
    const hit = sweepFeet(origin, p, radius, height, box);
    if (!hit || hit.t <= 1e-5 || hit.t >= 1) continue;
    if (hit.normal.y > 0.7) continue;
    if (!best || hit.t < best.t) best = hit;
  }
  if (!best) return;
  const t = best.t;
  p.x = origin.x + (p.x - origin.x) * t;
  p.y = origin.y + (p.y - origin.y) * t;
  p.z = origin.z + (p.z - origin.z) * t;
  const n = best.normal;
  p.x += n.x * 1e-4;
  p.y += n.y * 1e-4;
  p.z += n.z * 1e-4;
  const into = dot(state.velocity, n);
  if (into < 0) {
    state.velocity.x -= n.x * into;
    state.velocity.y -= n.y * into;
    state.velocity.z -= n.z * into;
  }
  if (n.y < -0.5) state.velocity.y = Math.min(state.velocity.y, 0);
}

/**
 * Wall, ceiling and deck resolution. Returns without writing when the capsule
 * is clear of every solid, so blast-free routes keep their exact integrator.
 * `origin` is the feet position at the start of this substep. The sweep
 * covers the whole segment, so a guard-speed step cannot clear a wall.
 */
export function resolvePlayerSolids(state, suit, solids = allSolids(), origin = null) {
  const radius = suit.capsuleRadius;
  const height = suit.capsuleHeight;
  const p = state.position;
  const start = origin || p;
  if (!nearRange(start, p, radius, height, solids)) return;
  if (origin) sweepCapsule(state, origin, radius, height, solids);
  const crossed = standingDeck(p.x, p.z, p.y, radius, solids);
  if (crossed != null && p.y < crossed && state.velocity.y <= 0) {
    p.y = crossed;
    state.velocity.y = 0;
    state.grounded = true;
  }
  if (!capsuleOverlapsAny(p, radius, height, solids)) return;
  pushOut(state, suit, solids);
}

function capsuleOverlapsAny(position, radius, height, solids) {
  for (const box of boxSolids(solids)) {
    if (capsuleOverlapsBox(position, radius, height, box)) return true;
  }
  for (const ramp of rampSolids(solids)) {
    if (wedgeOverlapsCapsule(position, radius, height, ramp)) return true;
  }
  return false;
}

/** Shortest distance from a point to an AABB. Zero when the point is inside. */
export function distanceToBox(point, box) {
  const dx = Math.max(box.min.x - point.x, 0, point.x - box.max.x);
  const dy = Math.max(box.min.y - point.y, 0, point.y - box.max.y);
  const dz = Math.max(box.min.z - point.z, 0, point.z - box.max.z);
  return Math.hypot(dx, dy, dz);
}

/** Three samples on the vertical centreline of a damage box. */
export function boxColumnSamples(box) {
  const x = (box.min.x + box.max.x) * 0.5;
  const z = (box.min.z + box.max.z) * 0.5;
  const height = box.max.y - box.min.y;
  return [0.25, 0.5, 0.75].map((t) => ({ x, y: box.min.y + height * t, z }));
}

/**
 * First solid or listed target volume along a finite ray.
 * `targets` are `{ id, kind, box }` or `{ id, kind, capsule }`.
 */
export function firstRayHit(origin, end, { solids = [], targets = [], ignoreSolidIds = null, ignoreActorId = null } = {}) {
  let best = null;
  const consider = (hit) => {
    if (!hit || hit.t < 0 || hit.t > 1) return;
    if (!best || hit.t < best.t) best = hit;
  };
  for (const solid of solids) {
    if (ignoreSolidIds && ignoreSolidIds.has(solid.id)) continue;
    if (isRamp(solid)) {
      const span = Math.hypot(end.x - origin.x, end.y - origin.y, end.z - origin.z);
      const steps = Math.max(8, Math.ceil(span / 0.25));
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        if (pointInWedge(lerp(origin, end, t), solid)) {
          consider({
            t, kind: 'solid', id: solid.id, stationId: solid.stationId || null, solid,
            normal: frameOf(solid).normal, point: lerp(origin, end, t),
          });
          break;
        }
      }
      continue;
    }
    if (!solid?.min || !solid?.max) continue;
    const hit = sweepSphereAabb(origin, end, 0, solid);
    if (!hit) continue;
    consider({
      t: hit.t, kind: solid.damageable ? 'station' : 'solid', id: solid.id,
      stationId: solid.stationId || null, solid, normal: hit.normal, point: hit.point,
    });
  }
  for (const target of targets) {
    if (target.id === ignoreActorId) continue;
    if (target.box) {
      const hit = sweepSphereAabb(origin, end, 0, target.box);
      if (hit) consider({ t: hit.t, kind: target.kind || 'station', id: target.id, target, point: hit.point, normal: hit.normal });
    } else if (target.capsule) {
      const t = rayCapsuleT(origin, end, target.capsule);
      if (t != null) consider({ t, kind: target.kind || 'actor', id: target.id, target, point: lerp(origin, end, t) });
    }
  }
  return best;
}

function lerp(a, b, t) {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
}

/** Earliest t in [0, 1] where the segment comes within the capsule radius of its axis. */
function rayCapsuleT(a, b, capsule) {
  const radius = capsule.radius;
  const axisA = capsule.a;
  const axisB = capsule.b;
  let best = null;
  const steps = 16;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const point = lerp(a, b, t);
    if (distancePointSegment(point, axisA, axisB) <= radius) {
      best = t;
      break;
    }
  }
  if (best == null) return null;
  let lo = Math.max(0, best - 1 / steps);
  let hi = best;
  for (let i = 0; i < 10; i++) {
    const mid = (lo + hi) * 0.5;
    if (distancePointSegment(lerp(a, b, mid), axisA, axisB) <= radius) hi = mid;
    else lo = mid;
  }
  return hi;
}

function distancePointSegment(point, a, b) {
  const ab = sub(b, a);
  const len2 = dot(ab, ab);
  const t = len2 > 1e-12 ? Math.max(0, Math.min(1, dot(sub(point, a), ab) / len2)) : 0;
  const x = a.x + ab.x * t - point.x;
  const y = a.y + ab.y * t - point.y;
  const z = a.z + ab.z * t - point.z;
  return Math.hypot(x, y, z);
}
