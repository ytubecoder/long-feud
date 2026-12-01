/**
 * Axis-aligned bay solids: player capsule resolution, swept projectile hits
 * and segment line-of-sight. Pure. The boxes come from world-layout.js.
 */
import { SUITS } from './weapons.js';
import { heightAt } from './terrain.js';
import { allSolids } from './world-layout.js';

const UP = Object.freeze({ x: 0, y: 1, z: 0 });

const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });

export function solidsOf(game) {
  if (game?.solids) return game.solids;
  return allSolids();
}

export function boxSolids(solids = allSolids()) {
  return solids.filter((solid) => solid.min && solid.max);
}

function overlapsHoriz(x, z, radius, box) {
  return x >= box.min.x - radius && x <= box.max.x + radius
    && z >= box.min.z - radius && z <= box.max.z + radius;
}

/** Highest walkable top under a capsule that is already standing on it. */
export function standingDeck(x, z, feetY, radius, solids = allSolids()) {
  let best = null;
  for (const box of boxSolids(solids)) {
    if (!overlapsHoriz(x, z, radius, box)) continue;
    const top = box.max.y;
    if (feetY >= top - 0.05 && feetY <= top + 0.08 && (best == null || top > best)) best = top;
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

export function segmentBlockedBySolids(a, b, solids = allSolids(), options = {}) {
  for (const solid of boxSolids(solids)) {
    if (segmentHitsSolid(a, b, solid, options)) return true;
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

/** True when the suit capsule at `position` (feet) overlaps any solid. */
export function capsuleObstructed(position, suitId, solids = allSolids()) {
  const suit = SUITS[suitId] || SUITS.light;
  for (const box of boxSolids(solids)) {
    if (capsuleOverlapsBox(position, suit.capsuleRadius, suit.capsuleHeight, box)) return true;
  }
  return false;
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
    if (!hit) break;
  }
}

/**
 * Wall, ceiling and deck resolution. Returns without writing when the capsule
 * is clear of every solid, so blast-free routes keep their exact integrator.
 */
export function resolvePlayerSolids(state, suit, solids = allSolids()) {
  const radius = suit.capsuleRadius;
  const height = suit.capsuleHeight;
  const p = state.position;
  let near = false;
  for (const box of boxSolids(solids)) {
    if (p.x >= box.min.x - radius - 0.5 && p.x <= box.max.x + radius + 0.5
      && p.z >= box.min.z - radius - 0.5 && p.z <= box.max.z + radius + 0.5
      && p.y + height >= box.min.y - 0.5 && p.y <= box.max.y + 0.5) {
      near = true;
      break;
    }
  }
  if (!near) return;
  const crossed = standingDeck(p.x, p.z, p.y, radius, solids);
  if (crossed != null && p.y < crossed && state.velocity.y <= 0) {
    p.y = crossed;
    state.velocity.y = 0;
    state.grounded = true;
  }
  if (!capsuleObstructed(p, suit.id || state.armourId, solids) && !capsuleOverlapsAny(p, radius, height, solids)) return;
  pushOut(state, suit, solids);
}

function capsuleOverlapsAny(position, radius, height, solids) {
  for (const box of boxSolids(solids)) {
    if (capsuleOverlapsBox(position, radius, height, box)) return true;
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
  for (const solid of boxSolids(solids)) {
    if (ignoreSolidIds && ignoreSolidIds.has(solid.id)) continue;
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
