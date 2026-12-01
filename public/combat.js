/**
 * Projectile flight, swept collision, one-evaluation blasts, medkits, tools and death.
 * Plain data only: no renderer and no DOM.
 */
import { WORLD_SIZE, GRID_SPACING, heightAt, normalAt, getTerrainMeshData } from './terrain.js';
import {
  SUITS, WEAPONS, MEDKIT, MUZZLE, LIMITS, SEPARATION_SPEED, SURFACE_BIAS, PRACTICE_TARGET_HP,
  REST_SPEED, SUPPORT_DOT, THROWABLES, chaingunDirection,
} from './weapons.js';
import { takeContinuous, toolDemand } from './resources.js';
import {
  PACKS, advancePackLockout, onPackDeath, onPackRestart, packUpkeepRequest, requestPackUse,
  resolveShieldHit, settlePackFunding,
} from './packs.js';
import { cycleSlot, selectSlot } from './loadouts.js';
import {
  advanceThrowables, applyBlastPointTargets, applyThrowableChip, earliestThrowableHit, queueMineExplosion, resolveBeaconPlacement, resolveBeaconRemoval, resolveHandGrenade, resolveMineThrow,
} from './throwables.js';
import { dispatchFinder, stopFinder } from './targeting.js';
import { boxColumnSamples, distanceToBox, firstRayHit, segmentBlockedBySolids } from './collision.js';
import { applyStationDamage, applyStationRepair } from './stations.js';

const DISC = WEAPONS.disc;
const HALF = WORLD_SIZE / 2;
const CELLS = WORLD_SIZE / GRID_SPACING;
const LOS_T = Object.freeze([0.25, 0.5, 0.75]);

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const scale = (a, s) => ({ x: a.x * s, y: a.y * s, z: a.z * s });
const length = (a) => Math.hypot(a.x, a.y, a.z);
const lerp = (a, b, t) => add(a, scale(sub(b, a), t));
const cross = (a, b) => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});

function normalise(v) {
  const len = length(v);
  return len > 1e-8 ? scale(v, 1 / len) : null;
}

export function aimFromAngles(yaw = 0, pitch = 0) {
  const c = Math.cos(pitch);
  return { x: -Math.sin(yaw) * c, y: Math.sin(pitch), z: -Math.cos(yaw) * c };
}

export function cameraRight(yaw = 0) {
  return { x: Math.cos(yaw), y: 0, z: -Math.sin(yaw) };
}

export function discAxialSpeed(age) {
  return Math.min(DISC.launchSpeed + DISC.acceleration * Math.max(0, age), DISC.terminalSpeed);
}

/** Exact axial distance from age t0 to t1, including the 80 m/s cap. */
export function discAxialDistance(t0, t1) {
  const capTime = (DISC.terminalSpeed - DISC.launchSpeed) / DISC.acceleration;
  const integral = (t) => DISC.launchSpeed * t + 0.5 * DISC.acceleration * t * t;
  if (t1 <= capTime) return integral(t1) - integral(t0);
  if (t0 >= capTime) return DISC.terminalSpeed * (t1 - t0);
  return (integral(capTime) - integral(t0)) + DISC.terminalSpeed * (t1 - capTime);
}

export function discVelocity(projectile) {
  const speed = discAxialSpeed(projectile.age);
  const inherited = projectile.shooterVelocity || { x: 0, y: 0, z: 0 };
  return add(scale(projectile.aim, speed), scale(inherited, DISC.inheritance));
}

export function discEndPosition(projectile, dt) {
  const travelled = discAxialDistance(projectile.age, projectile.age + dt);
  const inherited = projectile.shooterVelocity || { x: 0, y: 0, z: 0 };
  return add(add(projectile.position, scale(projectile.aim, travelled)), scale(inherited, DISC.inheritance * dt));
}

export function capsuleOf(player) {
  const suit = SUITS[player.armourId] || SUITS.light;
  const feet = player.position;
  return {
    a: { x: feet.x, y: feet.y + suit.capsuleRadius, z: feet.z },
    b: { x: feet.x, y: feet.y + suit.capsuleHeight - suit.capsuleRadius, z: feet.z },
    radius: suit.capsuleRadius,
    height: suit.capsuleHeight,
    blastMass: suit.blastMass,
  };
}

function capsuleAt(player, position) {
  return capsuleOf({ ...player, position });
}

function closestOnSegment(point, a, b) {
  const ab = sub(b, a);
  const len2 = dot(ab, ab);
  const t = len2 > 1e-12 ? clamp(dot(sub(point, a), ab) / len2, 0, 1) : 0;
  return { point: lerp(a, b, t), t };
}

function cellRange(a, b, margin) {
  const minX = Math.min(a.x, b.x) - margin;
  const maxX = Math.max(a.x, b.x) + margin;
  const minZ = Math.min(a.z, b.z) - margin;
  const maxZ = Math.max(a.z, b.z) + margin;
  const toCell = (x, z) => {
    const gx = (clamp(x, -HALF, HALF - 1e-6) + HALF) / GRID_SPACING;
    const gz = (clamp(z, -HALF, HALF - 1e-6) + HALF) / GRID_SPACING;
    return {
      i: clamp(Math.floor(gx), 0, CELLS - 1),
      j: clamp(Math.floor(gz), 0, CELLS - 1),
    };
  };
  const c0 = toCell(minX, minZ);
  const c1 = toCell(maxX, maxZ);
  return { i0: Math.min(c0.i, c1.i), i1: Math.max(c0.i, c1.i), j0: Math.min(c0.j, c1.j), j1: Math.max(c0.j, c1.j) };
}

function terrainTriangles(range) {
  const { positions, indices } = getTerrainMeshData();
  const triangles = [];
  for (let j = range.j0; j <= range.j1; j++) {
    for (let i = range.i0; i <= range.i1; i++) {
      const base = (j * CELLS + i) * 6;
      for (let t = 0; t < 2; t++) {
        const verts = [];
        for (let k = 0; k < 3; k++) {
          const index = indices[base + t * 3 + k] * 3;
          verts.push({ x: positions[index], y: positions[index + 1], z: positions[index + 2] });
        }
        triangles.push({ verts, id: `terrain:${j}:${i}:${t}` });
      }
    }
  }
  return triangles;
}

function pointInTriangle(p, a, b, c, normal) {
  const ax = Math.abs(normal.x);
  const ay = Math.abs(normal.y);
  const az = Math.abs(normal.z);
  let u = 0;
  let v = 1;
  if (ax >= ay && ax >= az) { u = 1; v = 2; }
  else if (ay >= az) { u = 0; v = 2; }
  const coords = (q) => [q.x, q.y, q.z];
  const pa = coords(a);
  const pb = coords(b);
  const pc = coords(c);
  const pp = coords(p);
  const v0x = pb[u] - pa[u];
  const v0y = pb[v] - pa[v];
  const v1x = pc[u] - pa[u];
  const v1y = pc[v] - pa[v];
  const v2x = pp[u] - pa[u];
  const v2y = pp[v] - pa[v];
  const dot00 = v0x * v0x + v0y * v0y;
  const dot01 = v0x * v1x + v0y * v1y;
  const dot02 = v0x * v2x + v0y * v2y;
  const dot11 = v1x * v1x + v1y * v1y;
  const dot12 = v1x * v2x + v1y * v2y;
  const denom = dot00 * dot11 - dot01 * dot01;
  if (Math.abs(denom) < 1e-14) return false;
  const bu = (dot11 * dot02 - dot01 * dot12) / denom;
  const bv = (dot00 * dot12 - dot01 * dot02) / denom;
  return bu >= -1e-5 && bv >= -1e-5 && bu + bv <= 1 + 1e-4;
}

function sweepSpherePoint(a, b, radius, point) {
  const direction = sub(b, a);
  const offset = sub(a, point);
  const A = dot(direction, direction);
  if (A < 1e-12) return length(offset) <= radius ? 0 : null;
  const B = 2 * dot(offset, direction);
  const C = dot(offset, offset) - radius * radius;
  const disc = B * B - 4 * A * C;
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const t0 = (-B - root) / (2 * A);
  const t1 = (-B + root) / (2 * A);
  if (t1 < 0 || t0 > 1) return null;
  return clamp(t0 >= 0 ? t0 : 0, 0, 1);
}

function sweepSphereSegment(a, b, radius, c, d) {
  const direction = sub(b, a);
  const edge = sub(d, c);
  const edgeLen2 = dot(edge, edge);
  if (edgeLen2 < 1e-12) return sweepSpherePoint(a, b, radius, c);
  // A sphere already overlapping the capsule must hit at the start of the step.
  // The cylinder roots can both fall outside [0,1] when the whole step stays inside.
  if (length(sub(a, closestOnSegment(a, c, d).point)) <= radius) return 0;
  const w = sub(a, c);
  const wx = cross(w, edge);
  const vx = cross(direction, edge);
  const A = dot(vx, vx);
  const B = 2 * dot(wx, vx);
  const C = dot(wx, wx) - radius * radius * edgeLen2;
  let best = null;
  const consider = (t) => {
    if (t == null || t < 0 || t > 1) return;
    if (best == null || t < best) best = t;
  };
  const disc = B * B - 4 * A * C;
  if (disc >= 0 && A > 1e-12) {
    const root = Math.sqrt(disc);
    for (const t of [(-B - root) / (2 * A), (-B + root) / (2 * A)]) {
      if (t < 0 || t > 1) continue;
      const centre = lerp(a, b, t);
      const along = dot(sub(centre, c), edge) / edgeLen2;
      if (along >= 0 && along <= 1) consider(t);
    }
  }
  consider(sweepSpherePoint(a, b, radius, c));
  consider(sweepSpherePoint(a, b, radius, d));
  return best;
}

function sweepSphereTriangle(a, b, radius, v0, v1, v2) {
  const rawNormal = cross(sub(v1, v0), sub(v2, v0));
  const normal = normalise(rawNormal);
  if (!normal) return null;
  const dist0 = dot(sub(a, v0), normal);
  const dist1 = dot(sub(b, v0), normal);
  let bestT = null;
  let bestNormal = normal;
  const side = dist0 >= 0 ? 1 : -1;
  const facing = scale(normal, side);
  const start = dist0 * side;
  const end = dist1 * side;
  if (start <= radius + 1e-6) {
    const contact = sub(a, scale(facing, radius));
    if (pointInTriangle(contact, v0, v1, v2, facing) || length(sub(a, v0)) <= radius) {
      bestT = 0;
      bestNormal = facing;
    }
  } else if (end < radius && start > end) {
    const t = (start - radius) / (start - end);
    if (t >= 0 && t <= 1) {
      const centre = lerp(a, b, t);
      const contact = sub(centre, scale(facing, radius));
      if (pointInTriangle(contact, v0, v1, v2, facing)) {
        bestT = t;
        bestNormal = facing;
      }
    }
  }
  for (const [e0, e1] of [[v0, v1], [v1, v2], [v2, v0]]) {
    const t = sweepSphereSegment(a, b, radius, e0, e1);
    if (t != null && (bestT == null || t < bestT)) {
      const centre = lerp(a, b, t);
      const closest = closestOnSegment(centre, e0, e1).point;
      bestT = t;
      bestNormal = normalise(sub(centre, closest)) || facing;
    }
  }
  if (bestT == null) return null;
  return { t: bestT, normal: bestNormal };
}

function outsideWorld(point) {
  return Math.abs(point.x) > HALF || Math.abs(point.z) > HALF;
}

/** Horizontal floor. The centre hits when it reaches `plane.y + radius` from above. */
function sweepHorizontalPlane(a, b, radius, plane) {
  const limit = plane.y + radius;
  if (a.y >= limit - 1e-9 && b.y < limit) {
    const t = (a.y - limit) / (a.y - b.y);
    if (t < 0 || t > 1) return null;
    const centre = lerp(a, b, t);
    return { t, normal: { x: 0, y: 1, z: 0 }, point: { x: centre.x, y: plane.y, z: centre.z } };
  }
  return null;
}

/**
 * Swept sphere against an axis-aligned box expanded by `radius`.
 * The reported point is the unexpanded near face: centre minus the outward normal times radius.
 */
function sweepSphereAabb(a, b, radius, box) {
  const min = {
    x: box.min.x - radius,
    y: box.min.y - radius,
    z: box.min.z - radius,
  };
  const max = {
    x: box.max.x + radius,
    y: box.max.y + radius,
    z: box.max.z + radius,
  };
  const delta = sub(b, a);
  let tEnter = 0;
  let tExit = 1;
  const normal = { x: 0, y: 0, z: 0 };
  let haveNormal = false;
  for (const axis of ['x', 'y', 'z']) {
    const d = delta[axis];
    if (Math.abs(d) < 1e-15) {
      if (a[axis] < min[axis] || a[axis] > max[axis]) return null;
      continue;
    }
    let t1 = (min[axis] - a[axis]) / d;
    let t2 = (max[axis] - a[axis]) / d;
    let enterSign = -1;
    if (t1 > t2) {
      const swap = t1;
      t1 = t2;
      t2 = swap;
      enterSign = 1;
    }
    if (t1 > tEnter) {
      tEnter = t1;
      normal.x = 0;
      normal.y = 0;
      normal.z = 0;
      normal[axis] = enterSign;
      haveNormal = true;
    }
    if (t2 < tExit) tExit = t2;
    if (tEnter > tExit + 1e-12) return null;
  }
  if (tExit < 0 || tEnter > 1) return null;
  if (tEnter < 0) tEnter = 0;
  if (!haveNormal) normal.y = 1;
  const centre = lerp(a, b, tEnter);
  return {
    t: tEnter,
    normal: { x: normal.x, y: normal.y, z: normal.z },
    point: {
      x: centre.x - normal.x * radius,
      y: centre.y - normal.y * radius,
      z: centre.z - normal.z * radius,
    },
  };
}

/**
 * Swept sphere from `a` to `b`. Returns the earliest terrain, target or player hit.
 * Owner grace skips the shooter's capsule only.
 */
function considerCapsule(consider, a, b, radius, subject, kind, id, start, end) {
  if (!subject || subject.alive === false) return;
  const poseStart = start || subject.position;
  const poseEnd = end || poseStart;
  const capsule = capsuleAt(subject, poseStart);
  const localB = sub(b, sub(poseEnd, poseStart));
  const t = sweepSphereSegment(a, localB, radius + capsule.radius, capsule.a, capsule.b);
  if (t == null) return;
  const centre = lerp(a, b, t);
  const hitCapsule = capsuleAt(subject, lerp(poseStart, poseEnd, t));
  const closest = closestOnSegment(centre, hitCapsule.a, hitCapsule.b).point;
  const hit = {
    t, id, kind,
    normal: normalise(sub(centre, closest)) || { x: 0, y: 1, z: 0 },
    point: closest,
  };
  if (kind === 'actor') hit.actorId = subject.id;
  consider(hit);
}

export function sweepProjectile(a, b, radius, { targets = [], player = null, playerMotion = null, ownerGrace = false, solids = [], actors = [], ownerId = null } = {}) {
  let best = null;
  const consider = (hit) => {
    if (!hit || hit.t < 0 || hit.t > 1) return;
    if (!best || hit.t < best.t - 1e-9 || (Math.abs(hit.t - best.t) <= 1e-9 && String(hit.id) < String(best.id))) best = hit;
  };
  if (!outsideWorld(a)) {
    for (const triangle of terrainTriangles(cellRange(a, b, radius + GRID_SPACING))) {
      const hit = sweepSphereTriangle(a, b, radius, ...triangle.verts);
      if (hit) consider({ ...hit, id: triangle.id, kind: 'terrain', point: lerp(a, b, hit.t) });
    }
  }
  for (const solid of solids) {
    if (solid?.min && solid?.max) {
      const hit = sweepSphereAabb(a, b, radius, solid);
      if (!hit) continue;
      consider({
        ...hit, id: solid.id, stationId: solid.stationId || null,
        kind: solid.damageable ? 'station' : 'solid',
      });
    } else if (Number.isFinite(solid?.y)) {
      const hit = sweepHorizontalPlane(a, b, radius, solid);
      if (hit) consider({ ...hit, id: `plane:${solid.id}`, kind: 'plane' });
    }
  }
  for (const target of targets) {
    if (target.respawn > 0 || target.hp <= 0) continue;
    const t = sweepSpherePoint(a, b, radius + target.radius, target.position);
    if (t == null) continue;
    const centre = lerp(a, b, t);
    const outward = normalise(sub(centre, target.position)) || { x: 0, y: 1, z: 0 };
    consider({
      t, id: `target:${target.id}`, kind: 'target', targetId: target.id,
      normal: outward, point: add(target.position, scale(outward, target.radius)),
    });
  }
  if (player && player.alive !== false && !ownerGrace) {
    const start = playerMotion?.start || player.position;
    const end = playerMotion?.end || player.position;
    // The capsule only translates. Sweep the projectile in the capsule's
    // frame so a long step cannot skip the body between pose samples, and
    // so the returned t is the shared impact time used for the blast.
    considerCapsule(consider, a, b, radius, player, 'player', 'player', start, end);
  }
  for (const actor of actors) {
    if (!actor || actor === player) continue;
    const id = actor.id || 'actor';
    if (ownerId && id === ownerId) continue;
    considerCapsule(consider, a, b, radius, actor, 'actor', `actor:${id}`, actor.position, actor.position);
  }
  return best;
}

/**
 * Authoritative aim ray. Same sweep as projectiles, with a zero radius.
 * `hitKind` is `actor`, `target`, `terrain`, `solid` or `none`.
 */
export function castAimRay(origin, direction, range, query = {}) {
  const dir = normalise(direction) || { x: 0, y: 0, z: -1 };
  const limit = Math.max(0, range);
  const far = add(origin, scale(dir, limit));
  const hit = sweepProjectile(origin, far, 0, query);
  if (!hit) return { hitKind: 'none', hitId: null, end: far, hit: null };
  let hitKind = hit.kind;
  if (hit.kind === 'plane' || hit.kind === 'solid') hitKind = 'solid';
  else if (hit.kind === 'player' || hit.kind === 'actor') hitKind = 'actor';
  let hitId = null;
  if (hit.kind === 'actor') hitId = hit.actorId ?? null;
  else if (hit.kind === 'player') hitId = 'player';
  else if (hit.kind === 'target') hitId = hit.targetId ?? null;
  else hitId = hit.id ?? null;
  return { hitKind, hitId, end: { ...hit.point }, hit };
}

function segmentBlocked(a, b, ignoreTargetId, targets, solids = [], ignoreSolidIds = null) {
  const delta = sub(b, a);
  const span = length(delta);
  if (span < 1e-6) return false;
  const padding = 0.02;
  for (const triangle of terrainTriangles(cellRange(a, b, GRID_SPACING))) {
    const hit = sweepSphereTriangle(a, b, 0.001, ...triangle.verts);
    if (hit && hit.t * span > padding && hit.t < 1 - 1e-4) return true;
  }
  for (const target of targets) {
    if (target.id === ignoreTargetId || target.respawn > 0 || target.hp <= 0) continue;
    const t = sweepSpherePoint(a, b, target.radius, target.position);
    if (t != null && t * span > padding && t < 1 - 1e-4) return true;
  }
  if (segmentBlockedBySolids(a, b, solids, { ignoreIds: ignoreSolidIds })) return true;
  return false;
}

/** Terrain and static solids only. Practice targets and capsules stay out of this ray. */
export function segmentHitsStaticWorld(game, a, b) {
  const span = length(sub(b, a));
  if (span < 1e-6) return false;
  const padding = 0.02;
  const floors = (game.solids || []).filter((solid) => solid.y != null && !solid.normal);
  const hit = sweepProjectile(a, b, 0.001, { targets: [], solids: floors });
  if (hit && hit.t * span > padding && hit.t < 1 - 1e-4) return true;
  for (const plane of game.solids || []) {
    if (!plane.normal || !Number.isFinite(plane.distance)) continue;
    const n = normalise(plane.normal);
    if (!n) continue;
    const signed = (point) => point.x * n.x + point.y * n.y + point.z * n.z - plane.distance;
    if (signed(a) * signed(b) < 0) return true;
  }
  return false;
}

function coverageOfPoints(origin, points, ignoreTargetId, targets, solids = [], ignoreSolidIds = null) {
  let visible = 0;
  for (const point of points) {
    if (!segmentBlocked(origin, point, ignoreTargetId, targets, solids, ignoreSolidIds)) visible++;
  }
  return points.length ? visible / points.length : 0;
}

function playerSamples(capsule) {
  return LOS_T.map((t) => lerp(capsule.a, capsule.b, t));
}

function targetSamples(target) {
  const base = target.position.y - target.radius;
  const height = target.radius * 2;
  return LOS_T.map((t) => ({ x: target.position.x, y: base + height * t, z: target.position.z }));
}

/**
 * Self is decided before the friendly-team rule. A friendly takes neither
 * damage nor impulse. There is no live friendly actor in this milestone.
 */
export function blastPolicy(attacker, subject, self = false) {
  if (self) return 'self';
  if (attacker?.teamId && subject?.teamId && attacker.teamId === subject.teamId) return 'friendly';
  return 'hostile';
}

/**
 * One radial explosion. Every eligible actor is measured once from `origin`.
 * `weapon` supplies damage, radius and impulse. Self is the default: a hostile
 * call must pass `options.self = false` and a different `attackerTeam`.
 */
export function explodeDisc(game, player, origin, surfaceNormal, motion = null, weapon = DISC, options = {}) {
  const explosionId = options.explosionId != null ? options.explosionId : game.explosionId++;
  const targets = game.targets || [];
  const results = [];
  const selfBlast = options.self !== false;
  const attacker = selfBlast ? player : { teamId: options.attackerTeam || 'hostile' };
  const targetAttacker = options.queue && !selfBlast ? attacker : player;
  const playerPose = motion ? lerp(motion.start, motion.end, motion.t ?? 1) : player.position;
  const capsule = capsuleAt(player, playerPose);
  const centre = lerp(capsule.a, capsule.b, 0.5);
  const radius = weapon.blastRadius > 0 ? weapon.blastRadius : 0;
  if (player.alive !== false && radius > 0) {
    const samples = playerSamples(capsule);
    const axisClosest = closestOnSegment(origin, capsule.a, capsule.b).point;
    const axisDistance = Math.max(0, length(sub(origin, axisClosest)) - capsule.radius);
    const f = clamp(1 - axisDistance / radius, 0, 1);
    const coverage = f > 0 ? coverageOfPoints(origin, samples, null, targets, game.solids || []) : 0;
    results.push({
      id: 'player', kind: 'player', self: selfBlast, body: player, d: axisDistance, f, coverage,
      raw: weapon.maxDamage * f * coverage,
      impulseScale: weapon.maxImpulse * f * coverage / capsule.blastMass,
      direction: normalise(sub(centre, origin)),
    });
  }
  for (const target of targets) {
    if (target.respawn > 0 || target.hp <= 0 || !(radius > 0)) continue;
    const samples = targetSamples(target);
    const d = Math.max(0, length(sub(origin, target.position)) - target.radius);
    const f = clamp(1 - d / radius, 0, 1);
    const coverage = f > 0 ? coverageOfPoints(origin, samples, target.id, targets, game.solids || []) : 0;
    const centreDirection = normalise(sub(target.position, origin));
    results.push({
      id: target.id, kind: 'practice', self: false, target, d, f, coverage,
      raw: weapon.maxDamage * f * coverage,
      impulseScale: 0,
      direction: centreDirection,
    });
  }
  for (const station of game.stations || []) {
    const box = (game.solids || []).find((solid) => solid.damageable && solid.stationId === station.id);
    if (!box || !(radius > 0)) continue;
    const d = distanceToBox(origin, box);
    const f = clamp(1 - d / radius, 0, 1);
    if (!(f > 0)) continue;
    const samples = boxColumnSamples(box);
    const coverage = coverageOfPoints(origin, samples, null, targets, game.solids || [], new Set([box.id]));
    results.push({
      id: station.id, kind: 'station', self: false, station, d, f, coverage,
      raw: weapon.maxDamage * f * coverage, impulseScale: 0, direction: null,
    });
  }
  results.sort((a, b) => String(a.id).localeCompare(String(b.id)));
  for (const result of results) {
    const body = result.body || player;
    const capsuleHit = result.kind === 'player' || result.kind === 'actor';
    const subject = result.kind === 'station' ? result.station : result.kind === 'practice' ? result.target : body;
    const policy = blastPolicy(capsuleHit ? attacker : targetAttacker, subject, result.self);
    result.policy = policy;
    const incoming = result.raw;
    if (policy === 'friendly') {
      result.raw = 0;
      result.impulseScale = 0;
    }
    if (capsuleHit && incoming > 0 && policy !== 'friendly') body.lastDamageAt = game.simTime || 0;
    if (result.kind === 'station') {
      if (result.raw > 0) applyStationDamage(game, result.station, result.raw);
      continue;
    }
    if (capsuleHit && body.alive === false) continue;
    if (result.kind === 'practice' && (result.target.hp <= 0 || result.target.respawn > 0)) continue;
    const raw = result.raw;
    let hpDamage = 0;
    let absorbed = 0;
    let impulse = { x: 0, y: 0, z: 0 };
    if (raw > 0 || result.impulseScale > 0) {
      if (capsuleHit && raw > 0) {
        if (body.medkit) interruptMedkit(game, body, 'damage');
        interruptPatchHeal(game, body);
      }
      if (capsuleHit) {
        let hpRaw = raw;
        if (policy === 'hostile' && raw > 0) {
          const diverted = divertShield(game, body, raw);
          absorbed = diverted.absorbed;
          hpRaw = diverted.hpDamage;
        }
        hpDamage = Math.min(body.hp, Math.max(0, hpRaw));
        body.hp -= hpDamage;
        body.lastDamageTick = game.tick;
        let direction = result.direction;
        if (!direction) direction = surfaceNormal ? normalise(surfaceNormal) : null;
        if (!direction) direction = { x: 0, y: 1, z: 0 };
        impulse = scale(direction, result.impulseScale);
        body.velocity.x += impulse.x;
        body.velocity.y += impulse.y;
        body.velocity.z += impulse.z;
        const groundNormal = normalAt(body.position.x, body.position.z);
        if (dot(body.velocity, groundNormal) > SEPARATION_SPEED) {
          body.grounded = false;
          body.blastDetached = true;
        }
        if (body.hp <= 0) killPlayer(game, body, 'blast');
      } else {
        hpDamage = Math.min(result.target.hp, raw);
        result.target.hp -= hpDamage;
        if (result.target.hp <= 0) {
          result.target.hp = 0;
          result.target.respawn = 2.2;
          game.hits++;
        }
      }
    }
    if (raw > 0 || impulse.x || impulse.y || impulse.z) {
      const damageEvent = {
        type: 'damage_applied', tick: game.tick, explosionId, targetId: result.id,
        kind: result.kind === 'actor' ? 'player' : result.kind, self: result.self, position: { ...origin },
        rawDamage: raw, absorbed, hpDamage, distance: result.d,
        falloff: result.f, coverage: result.coverage, itemId: weapon.id,
      };
      if (options.queue) damageEvent.causeExplosionId = options.causeExplosionId ?? null;
      game.events.push(damageEvent);
    }
    if (capsuleHit && (impulse.x || impulse.y || impulse.z)) {
      const impulseEvent = {
        type: 'impulse_applied', tick: game.tick, explosionId, targetId: result.id,
        position: { ...origin }, impulse: { ...impulse },
        rawDamage: raw, distance: result.d, falloff: result.f, coverage: result.coverage,
      };
      if (options.queue) impulseEvent.causeExplosionId = options.causeExplosionId ?? null;
      game.events.push(impulseEvent);
    }
  }
  return { explosionId, origin: { ...origin }, results };
}

function interruptMedkit(game, player, reason) {
  if (!player.medkit) return;
  player.medkit = null;
  game.events.push({ type: 'medkit_interrupted', tick: game.tick, reason });
}

/** Positive hostile or self damage, and death, drop the rest of a patch. Firing does not. */
function interruptPatchHeal(game, player) {
  if (!player?.patchHeal) return;
  const remaining = player.patchHeal.remaining;
  player.patchHeal = null;
  game.events.push({
    type: 'patch_heal_interrupted',
    tick: game.tick,
    actorId: player.id != null ? player.id : 'player',
    remaining,
  });
}

function killPlayer(game, player, cause) {
  if (player.alive === false) return;
  player.alive = false;
  player.hp = 0;
  player.jetting = false;
  player.shieldActive = false;
  player.spin = 0;
  const veilEvent = onPackDeath(player, game.tick);
  interruptMedkit(game, player, 'death');
  stopSustained(game, player, 'death');
  stopFinder(game, player, 'death');
  interruptPatchHeal(game, player);
  const primaryDeath = game.primary == null || player === game.primary;
  if (primaryDeath && game.phase !== 'complete') game.phase = 'failed';
  if (veilEvent) game.events.push(veilEvent);
  game.events.push({ type: 'player_died', tick: game.tick, cause, position: { ...player.position } });
}

/** Restart hook for a pack record that is reset in place. */
export function restartPackState(player) {
  return onPackRestart(player);
}

/** Hostile shield math. Self blasts never call this. Energy stays on the one pool. */
export function divertShield(game, player, raw) {
  const result = resolveShieldHit(player, raw, game.tick);
  if (result.absorbed > 0) {
    player.absorbedThisTick = true;
    if (game.primary == null || player === game.primary) game.shieldAbsorbed = true;
  }
  for (const event of result.events) game.events.push(event);
  return { absorbed: result.absorbed, hpDamage: result.hpDamage };
}

/** Full hostile hit: shield, then overflow HP. Used by tests and by explosions. */
export function applyHostileDamage(game, player, raw, details = null) {
  if (!(raw > 0) || player.alive === false) return { absorbed: 0, hpDamage: 0, raw: 0 };
  player.lastDamageAt = game.simTime || 0;
  if (player.medkit) interruptMedkit(game, player, 'damage');
  interruptPatchHeal(game, player);
  const diverted = divertShield(game, player, raw);
  const hpDamage = Math.min(player.hp, Math.max(0, diverted.hpDamage));
  player.hp -= hpDamage;
  player.lastDamageTick = game.tick;
  const itemId = typeof details === 'string' ? details : details?.itemId;
  const targetId = game.primary && player !== game.primary && player.id ? player.id : 'player';
  const event = {
    type: 'damage_applied', tick: game.tick, targetId, kind: 'player', self: false,
    rawDamage: raw, absorbed: diverted.absorbed, hpDamage, position: { ...player.position },
  };
  if (itemId) event.itemId = itemId;
  if (details && typeof details === 'object' && details.projectileId != null) event.projectileId = details.projectileId;
  game.events.push(event);
  if (player.hp <= 0) killPlayer(game, player, 'damage');
  return { absorbed: diverted.absorbed, hpDamage, raw };
}

/**
 * Post-bounce velocity. Relative `v`, normal `n`, `vn = dot(v, n) < 0`:
 * vAfter = tangentRetention * (v - vn*n) - restitution * vn * n,
 * then the collider velocity is added back.
 */
export function bounceVelocity(velocity, normal, restitution, tangentRetention, colliderVelocity = null) {
  const moving = colliderVelocity || { x: 0, y: 0, z: 0 };
  const rx = velocity.x - moving.x;
  const ry = velocity.y - moving.y;
  const rz = velocity.z - moving.z;
  const vn = rx * normal.x + ry * normal.y + rz * normal.z;
  if (!(vn < 0)) return { x: velocity.x, y: velocity.y, z: velocity.z };
  const tx = rx - vn * normal.x;
  const ty = ry - vn * normal.y;
  const tz = rz - vn * normal.z;
  return {
    x: tangentRetention * tx - restitution * vn * normal.x + moving.x,
    y: tangentRetention * ty - restitution * vn * normal.y + moving.y,
    z: tangentRetention * tz - restitution * vn * normal.z + moving.z,
  };
}

/** Exact constant-acceleration chord over one substep. */
export function ballisticChord(position, velocity, dt, gravity) {
  const v1 = { x: velocity.x, y: velocity.y - gravity * dt, z: velocity.z };
  return {
    velocity: v1,
    position: {
      x: position.x + (velocity.x + v1.x) * 0.5 * dt,
      y: position.y + (velocity.y + v1.y) * 0.5 * dt,
      z: position.z + (velocity.z + v1.z) * 0.5 * dt,
    },
  };
}

function rejectShot(game, reason, itemId = 'disc') {
  if (game.lastRejectReason === reason && game.simTime - game.lastRejectAt < LIMITS.rejectionInterval) return;
  game.lastRejectReason = reason;
  game.lastRejectAt = game.simTime;
  game.events.push({ type: 'shot_rejected', tick: game.tick, reason, itemId });
}

function muzzleOf(player, input, eyeHeight) {
  const aim = aimFromAngles(input.yaw || 0, input.pitch || 0);
  const right = cameraRight(input.yaw || 0);
  const eye = { x: player.position.x, y: player.position.y + eyeHeight, z: player.position.z };
  const muzzle = add(add(add(eye, scale(aim, MUZZLE.forward)), scale(right, MUZZLE.right)), { x: 0, y: -MUZZLE.down, z: 0 });
  return { aim, eye, muzzle };
}

function tryMedkit(game, player, input) {
  if (!input.medkitPressed) return;
  let reason = '';
  if (player.alive === false) reason = 'dead';
  else if (!(player.hp < player.maxHp)) reason = 'full';
  else if (!(player.medkits > 0)) reason = 'empty';
  else if (player.medkit) reason = 'active';
  else if (countsAsFiring(player, input)) reason = 'firing';
  if (reason) {
    game.events.push({ type: 'medkit_rejected', tick: game.tick, reason });
    return;
  }
  player.medkits -= 1;
  player.medkit = { delivered: 0, elapsed: 0 };
  game.events.push({ type: 'medkit_started', tick: game.tick, amount: MEDKIT.heal, duration: MEDKIT.duration });
}

function advanceMedkit(game, player, dt) {
  const channel = player.medkit;
  if (!channel || player.alive === false) return;
  channel.elapsed += dt;
  const due = Math.min(MEDKIT.heal, MEDKIT.rate * channel.elapsed);
  const step = Math.max(0, Math.min(due - channel.delivered, player.maxHp - player.hp));
  if (step > 0) {
    player.hp += step;
    channel.delivered += step;
    game.events.push({ type: 'healing_applied', tick: game.tick, source: 'medkit', amount: step, hp: player.hp });
  }
  if (player.hp >= player.maxHp - 1e-8 || channel.delivered >= MEDKIT.heal - 1e-6 || channel.elapsed >= MEDKIT.duration - 1e-6) {
    player.hp = Math.min(player.maxHp, player.hp);
    player.medkit = null;
  }
}

/** Patch heal follows the medkit in the same tick. Full HP ends both channels. */
function advancePatchHeal(game, player, dt) {
  const channel = player.patchHeal;
  if (!channel || player.alive === false) return;
  const rate = Number.isFinite(channel.rate) ? channel.rate : 25;
  const room = Math.max(0, player.maxHp - player.hp);
  const step = Math.max(0, Math.min(channel.remaining, rate * dt, room));
  if (step > 0) {
    player.hp += step;
    channel.remaining -= step;
    game.events.push({
      type: 'healing_applied', tick: game.tick, source: 'med_patch', amount: step, hp: player.hp,
    });
  }
  const full = player.hp >= player.maxHp - 1e-9;
  if (full) player.hp = player.maxHp;
  if (!(channel.remaining > 1e-9) || full) {
    player.patchHeal = null;
    if (full) player.medkit = null;
  }
}

function normaliseProjectile(projectile) {
  if (projectile.aim && projectile.shooterVelocity) return projectile;
  const velocity = projectile.velocity || { x: 1, y: 0, z: 0 };
  const speed = length(velocity) || 1;
  projectile.aim = projectile.aim || scale(velocity, 1 / speed);
  projectile.shooterVelocity = projectile.shooterVelocity || { x: 0, y: 0, z: 0 };
  projectile.weaponId = projectile.weaponId || 'disc';
  return projectile;
}

function shiftOrigin(point, normal) {
  const out = normalise(normal) || { x: 0, y: 1, z: 0 };
  return add(point, scale(out, SURFACE_BIAS));
}

function itemClock(player, itemId) {
  if (!player.itemState) player.itemState = {};
  if (!itemId) return { cooldown: 0, shotIndex: 0 };
  if (!player.itemState[itemId]) player.itemState[itemId] = { cooldown: 0, shotIndex: 0 };
  return player.itemState[itemId];
}

/** Absolute tick set when a deployer consumes its pack. The item cannot fire before it. */
function deployLocked(game, player, itemId) {
  const ready = player?.itemState?.[itemId]?.readyTick;
  return Number.isFinite(ready) && game.tick < ready;
}

/** Cooldowns keep running while holstered. An external game.cooldown still blocks the selected item. */
function advanceClocks(game, player, dt) {
  const selected = player.selected || 'disc';
  const state = itemClock(player, selected);
  if ((game.cooldown || 0) > state.cooldown) state.cooldown = game.cooldown;
  for (const clock of Object.values(player.itemState)) {
    clock.cooldown = Math.max(0, clock.cooldown - dt);
    if (clock.cooldown < 1e-12) clock.cooldown = 0;
  }
  if (player.equipDelay > 0) {
    player.equipDelay = Math.max(0, player.equipDelay - dt);
    if (player.equipDelay < 1e-12) player.equipDelay = 0;
  }
  advancePackLockout(player, dt);
  game.cooldown = itemClock(player, player.selected || 'disc').cooldown;
}

function trySelect(game, player, input) {
  if (input.slotPressed) {
    const result = selectSlot(player, input.slotPressed);
    if (!result.ok) {
      game.events.push({
        type: 'selection_rejected', tick: game.tick, reason: result.reason, slot: input.slotPressed,
      });
    }
  } else if (input.cycle) {
    const turns = Math.max(-8, Math.min(8, input.cycle | 0));
    const step = turns < 0 ? -1 : 1;
    for (let i = 0; i < Math.abs(turns); i++) {
      const result = cycleSlot(player, step);
      if (!result.ok) {
        game.events.push({ type: 'selection_rejected', tick: game.tick, reason: result.reason });
        break;
      }
    }
  }
  game.cooldown = itemClock(player, player.selected || 'disc').cooldown;
}

function tryShield(game, player, input) {
  if (!input.shieldPressed) return;
  // Live packs are still strings. Those Q presses keep the milestone D notices.
  // A deployer string must reach requestPackUse. Passive packs still do not.
  if (typeof player.pack !== 'object' && PACKS[player.pack]?.kind !== 'deploy') {
    if (player.armourId === 'light') {
      game.events.push({ type: 'shot_rejected', tick: game.tick, reason: 'shield_illegal', itemId: 'shield' });
      return;
    }
    if (player.pack !== 'shield') {
      game.events.push({ type: 'shot_rejected', tick: game.tick, reason: 'passive_pack', itemId: 'shield' });
      return;
    }
  }
  const result = requestPackUse(game, player, game.tick);
  if (typeof player.pack !== 'object' && !result.accepted) {
    if (result.reason === 'shield_lockout' || result.reason === 'shield_energy' || result.reason === 'shield_illegal') {
      game.events.push({ type: 'shot_rejected', tick: game.tick, reason: result.reason, itemId: 'shield' });
    }
  }
  for (const event of result.events) game.events.push(event);
}

function ensureActor(actor) {
  if (!actor.drainBeam) actor.drainBeam = { state: 'idle', targetId: null, startedTick: -1 };
  if (actor.lastDisruptedTick == null) actor.lastDisruptedTick = -1;
  if (actor.lanceLockTick == null) actor.lanceLockTick = -1;
  return actor;
}

/** A held lance lock counts as firing. A lance with no target does not. */
export function countsAsFiring(actor, input = {}) {
  if (!actor || actor.alive === false) return false;
  if (actor.drainBeam && actor.drainBeam.state !== 'idle') return true;
  const held = WEAPONS[actor.selected];
  if (held?.kind === 'beam') return false;
  return Boolean(input.fire);
}

function stopBeam(game, actor, reason) {
  const beam = actor?.drainBeam;
  if (!beam || beam.state === 'idle') return;
  const targetId = beam.targetId;
  beam.state = 'idle';
  beam.targetId = null;
  actor.firing = false;
  actor.beamDemand = 0;
  game.events.push({
    type: 'beam_stopped', tick: game.tick, shooterId: actorIdOf(actor), targetId, reason,
  });
}

/** The tool-stop extended to a sustained beam. There is no separate tool channel yet. */
export function stopSustained(game, actor, reason = 'reset') {
  if (!actor) return;
  ensureActor(actor);
  stopBeam(game, actor, reason);
}

function fundActor(game, actor, input, dt) {
  const suit = SUITS[actor.armourId] || SUITS.light;
  const jetHeld = Boolean(input.jet);
  const jet = jetHeld ? suit.drain * dt : 0;
  const shield = packUpkeepRequest(actor, dt);
  const weaponBeam = actor.beamDemand || 0;
  const finderTool = toolDemand(actor, dt);
  // Repair and medical work is planned for the primary actor only.
  const workTool = actor === game.primary ? Math.max(0, game.toolDemand || 0) : 0;
  const tool = finderTool + workTool;
  const allocated = takeContinuous(actor.energy, { jet, tool, shield, weaponBeam });
  actor.energy = allocated.energy;
  if (allocated.fraction < 1 && actor.energy < 1e-9) actor.energy = 0;
  if (actor === game.primary) {
    game.toolPaid = workTool * allocated.fraction;
    game.jetFraction = jetHeld ? allocated.fraction : 0;
    if (game.finderTick) {
      game.finderTick.fraction = actor.finder?.active ? allocated.fraction : null;
      game.finderTick.blocksRecharge = actor.finder?.active === true && finderTool > 0;
    }
  }
  actor.beamFraction = weaponBeam > 0 ? allocated.fraction : 0;
  actor.beamPaid = allocated.paid.weaponBeam || 0;
  if (shield > 0) {
    const settled = settlePackFunding(actor, allocated.fraction, game.tick);
    for (const event of settled.events) game.events.push(event);
  }
}

function classifyLock(game, actor, cast) {
  if (!cast || cast.hitKind === 'none' || cast.hitKind === 'solid' || cast.hitKind === 'terrain') return null;
  if (cast.hitKind === 'target') {
    const target = (game.targets || []).find((entry) => entry.id === cast.hitId);
    if (!target || !(target.hp > 0) || target.respawn > 0) return null;
    return { kind: 'target', targetId: `target:${target.id}`, target, hit: cast.hit };
  }
  if (cast.hitKind === 'actor') {
    const subject = raySubject(game, game.primary, cast.hit);
    if (!subject || subject.alive === false || !(subject.hp > 0)) return null;
    if (blastPolicy(actor, subject) === 'friendly') return null;
    return { kind: 'actor', targetId: actorIdOf(subject), target: subject, hit: cast.hit };
  }
  return null;
}

function prepareBeam(game, actor, input, dt) {
  ensureActor(actor);
  const beam = actor.drainBeam;
  if (actor.alive === false) {
    stopBeam(game, actor, 'death');
    return;
  }
  if (input?.paused || game.paused) {
    if (beam.state !== 'idle') stopBeam(game, actor, 'pause');
    return;
  }
  const weapon = WEAPONS[actor.selected];
  if (!weapon || weapon.kind !== 'beam') {
    if (beam.state !== 'idle') stopBeam(game, actor, 'switched');
    return;
  }
  if (actor.equipDelay > 0) return;
  if (deployLocked(game, actor, actor.selected)) return;
  if (!input?.fire) {
    if (beam.state !== 'idle') {
      actor.lanceLockTick = game.tick;
      stopBeam(game, actor, 'released');
    }
    return;
  }
  const eyeHeight = SUITS[actor.armourId]?.eyeHeight || 1.7;
  const { aim, eye } = muzzleOf(actor, input, eyeHeight);
  const skipPrimary = game.primary == null || actor === game.primary;
  const query = sweepContext(game, game.primary || actor, null, skipPrimary, actorIdOf(actor));
  const short = castAimRay(eye, aim, weapon.range || 0, query);
  let lock = classifyLock(game, actor, short);
  if (!lock && beam.state !== 'idle') {
    const far = castAimRay(eye, aim, 4096, query);
    const still = classifyLock(game, actor, far);
    const reason = still && still.targetId === beam.targetId ? 'out_of_range' : 'lost_target';
    stopBeam(game, actor, reason);
    return;
  }
  if (!lock) return;
  if (beam.state !== 'idle' && beam.targetId !== lock.targetId) {
    stopBeam(game, actor, 'lost_target');
    return;
  }
  if (beam.state === 'idle') {
    const minEnergy = weapon.minEnergy ?? 0.03;
    if (!(actor.energy >= minEnergy - 1e-9)) return;
    beam.state = 'active';
    beam.targetId = lock.targetId;
    beam.startedTick = game.tick;
    game.events.push({
      type: 'beam_started', tick: game.tick, shooterId: actorIdOf(actor), targetId: lock.targetId,
    });
  }
  actor.beamTarget = lock;
  actor.beamDemand = (weapon.drainPerSecond || 0) * dt;
  actor.firing = true;
  actor.lanceLockTick = game.tick;
}

function finalizeBeam(game, actor) {
  if (!(actor.beamDemand > 0) || !actor.drainBeam || actor.drainBeam.state === 'idle') return;
  const p = actor.beamFraction || 0;
  actor.drainBeam.state = p > 0 ? 'active' : 'starved';
  if (!game.pendingBeams) game.pendingBeams = [];
  game.pendingBeams.push({
    shooter: actor,
    shooterId: actorIdOf(actor),
    p,
    paid: actor.beamPaid || 0,
    target: actor.beamTarget,
  });
}

function beamTargetAlive(beam) {
  const subject = beam?.target?.target;
  if (!subject) return false;
  if (beam.target.kind === 'target') return subject.hp > 0 && !(subject.respawn > 0);
  return subject.alive !== false && subject.hp > 0;
}

function sweepContext(game, player, motion, ownerGrace, ownerId) {
  return {
    targets: game.targets,
    player,
    playerMotion: motion,
    ownerGrace,
    solids: game.solids || [],
    actors: game.actors || [],
    ownerId,
  };
}

function actorIdOf(actor) {
  return actor?.id || 'player';
}

/**
 * Atomic energy projectile. Debited against start-of-tick energy, before the allocator.
 * Plasma is an ammo projectile on its own path. Rays and beams are separate paths.
 */
function tryBlaster(game, player, input, eyeHeight) {
  if (!input.fire || player.alive === false) return;
  const itemId = player.selected;
  const weapon = WEAPONS[itemId];
  if (!weapon || weapon.kind !== 'energyProjectile') return;
  if (player.equipDelay > 0) return;
  const clock = itemClock(player, itemId);
  if (clock.cooldown > 0 || deployLocked(game, player, itemId)) return;
  const minEnergy = weapon.minEnergy ?? weapon.energyPerShot;
  if (!(player.energy >= minEnergy - 1e-9)) {
    rejectShot(game, 'insufficient_energy', itemId);
    return;
  }
  const ownerId = actorIdOf(player);
  const owned = game.projectiles.reduce((count, projectile) => count + ((projectile.ownerId || 'player') === ownerId ? 1 : 0), 0);
  if (owned >= LIMITS.maxProjectilesPerActor || game.projectiles.length >= LIMITS.maxProjectiles) {
    rejectShot(game, 'projectile_cap', itemId);
    return;
  }
  player.energy -= weapon.energyPerShot;
  if (!(player.energy > 1e-12)) player.energy = 0;
  clock.cooldown = weapon.shotInterval;
  clock.shotIndex = (clock.shotIndex || 0) + 1;
  game.cooldown = clock.cooldown;
  const { aim, eye, muzzle } = muzzleOf(player, input, eyeHeight);
  const blocked = sweepProjectile(eye, muzzle, weapon.radius, sweepContext(game, player, null, true, ownerId));
  const velocity = {
    x: aim.x * weapon.launchSpeed + player.velocity.x * weapon.inheritance,
    y: aim.y * weapon.launchSpeed + player.velocity.y * weapon.inheritance,
    z: aim.z * weapon.launchSpeed + player.velocity.z * weapon.inheritance,
  };
  if (blocked) {
    const ghost = { id: null, weaponId: weapon.id, itemId: weapon.id, position: blocked.point };
    game.events.push({
      type: 'weapon_fired', tick: game.tick, itemId, shooterId: ownerId,
      projectileId: null, energySpent: weapon.energyPerShot, ammoLeft: null,
    });
    applyBulletImpact(game, player, ghost, blocked, weapon);
    return;
  }
  const projectile = {
    id: game.nextId++,
    weaponId: weapon.id,
    itemId: weapon.id,
    age: 0,
    position: { ...muzzle },
    aim: { ...aim },
    shooterVelocity: { x: player.velocity.x, y: player.velocity.y, z: player.velocity.z },
    velocity,
    ownerId,
    resting: false,
    armed: true,
  };
  game.projectiles.push(projectile);
  game.events.push({
    type: 'weapon_fired', tick: game.tick, itemId, shooterId: ownerId,
    projectileId: projectile.id, energySpent: weapon.energyPerShot, ammoLeft: null,
  });
}

/**
 * Ammo projectile with a blast. Debited before the allocator, same step as the blaster.
 * A capped or empty shot spends nothing. A blocked muzzle detonates on the near face.
 */
function tryPlasma(game, player, input, eyeHeight) {
  if (!input.fire || player.alive === false) return;
  const itemId = player.selected;
  const weapon = WEAPONS[itemId];
  if (!weapon || weapon.kind !== 'ammoProjectile') return;
  if (player.equipDelay > 0) return;
  const clock = itemClock(player, itemId);
  if (clock.cooldown > 0 || deployLocked(game, player, itemId)) return;
  const resource = weapon.resource;
  const ammo = resource ? (player.ammo?.[resource] ?? 0) : 0;
  if (ammo < weapon.ammoPerShot) {
    rejectShot(game, 'no_ammo', itemId);
    return;
  }
  const ownerId = actorIdOf(player);
  const owned = game.projectiles.reduce((count, projectile) => count + ((projectile.ownerId || 'player') === ownerId ? 1 : 0), 0);
  if (owned >= LIMITS.maxProjectilesPerActor || game.projectiles.length >= LIMITS.maxProjectiles) {
    rejectShot(game, 'projectile_cap', itemId);
    return;
  }
  player.ammo[resource] = ammo - weapon.ammoPerShot;
  clock.cooldown = weapon.shotInterval;
  clock.shotIndex = (clock.shotIndex || 0) + 1;
  game.cooldown = clock.cooldown;
  const { aim, eye, muzzle } = muzzleOf(player, input, eyeHeight);
  const blocked = sweepProjectile(eye, muzzle, weapon.radius, sweepContext(game, player, null, true, ownerId));
  const velocity = {
    x: aim.x * weapon.launchSpeed + player.velocity.x * weapon.inheritance,
    y: aim.y * weapon.launchSpeed + player.velocity.y * weapon.inheritance,
    z: aim.z * weapon.launchSpeed + player.velocity.z * weapon.inheritance,
  };
  const ammoLeft = player.ammo[resource];
  if (blocked) {
    const ghost = {
      id: null, weaponId: weapon.id, itemId: weapon.id, ownerId,
      position: { ...blocked.point }, age: 0,
    };
    game.events.push({
      type: 'weapon_fired', tick: game.tick, itemId, shooterId: ownerId,
      projectileId: null, energySpent: 0, ammoLeft,
    });
    detonateShell(game, player, ghost, blocked, { start: player.position, end: player.position, t: 1 }, weapon, { defer: true, timeOfImpact: 0 });
    return;
  }
  const projectile = {
    id: game.nextId++,
    weaponId: weapon.id,
    itemId: weapon.id,
    age: 0,
    position: { ...muzzle },
    aim: { ...aim },
    shooterVelocity: { x: player.velocity.x, y: player.velocity.y, z: player.velocity.z },
    velocity,
    ownerId,
    resting: false,
    armed: true,
  };
  game.projectiles.push(projectile);
  game.events.push({
    type: 'weapon_fired', tick: game.tick, itemId, shooterId: ownerId,
    projectileId: projectile.id, energySpent: 0, ammoLeft,
  });
}

/** Semi-automatic ray. The press is not queued when the rifle is waiting. */
function tryRifle(game, player, input, eyeHeight) {
  if (!input.firePressed || player.alive === false) return;
  const itemId = player.selected;
  const weapon = WEAPONS[itemId];
  if (!weapon || weapon.kind !== 'ray') return;
  if (player.equipDelay > 0) return;
  const clock = itemClock(player, itemId);
  if (clock.cooldown > 0 || deployLocked(game, player, itemId)) return;
  if (weapon.requiresPack && player.pack !== weapon.requiresPack) {
    rejectShot(game, 'pack_required', itemId);
    return;
  }
  const minEnergy = weapon.minEnergy ?? 0;
  if (!(player.energy >= minEnergy - 1e-9)) {
    rejectShot(game, 'insufficient_energy', itemId);
    return;
  }
  const cap = weapon.maxEnergy > 0 ? weapon.maxEnergy : 0;
  const spent = Math.min(player.energy, cap);
  player.energy -= spent;
  if (!(player.energy > 1e-12)) player.energy = 0;
  clock.cooldown = weapon.shotInterval;
  clock.shotIndex = (clock.shotIndex || 0) + 1;
  game.cooldown = clock.cooldown;
  const rawDamage = cap > 0 ? weapon.maxDamage * spent / cap : 0;
  const { aim, eye } = muzzleOf(player, input, eyeHeight);
  const ownerId = actorIdOf(player);
  const skipPrimary = game.primary == null || player === game.primary;
  const cast = castAimRay(eye, aim, weapon.range || 0, sweepContext(game, player, null, skipPrimary, ownerId));
  const subject = raySubject(game, player, cast.hit);
  const friendly = Boolean(subject && blastPolicy(player, subject) === 'friendly');
  const blocked = cast.hitKind === 'none' || cast.hitKind === 'solid' || cast.hitKind === 'terrain';
  const reported = friendly || blocked ? 0 : rawDamage;
  if (!game.pendingRays) game.pendingRays = [];
  game.pendingRays.push({
    shooter: player, shooterId: ownerId, weapon,
    hit: cast.hit, rawDamage: reported,
  });
  game.events.push({
    type: 'weapon_fired', tick: game.tick, itemId, shooterId: ownerId,
    projectileId: null, energySpent: spent, ammoLeft: null,
  });
  game.events.push({
    type: 'ray_fired', tick: game.tick, itemId, shooterId: ownerId,
    origin: { ...eye }, end: { ...cast.end },
    hitKind: cast.hitKind, hitId: cast.hitId, energySpent: spent, rawDamage: reported,
  });
}

function raySubject(game, player, hit) {
  if (!hit) return null;
  if (hit.kind === 'player') return player;
  if (hit.kind === 'actor') return (game.actors || []).find((entry) => entry.id === hit.actorId) || null;
  return null;
}

function tryFire(game, player, input, dt, eyeHeight) {
  if (!input.fire || player.alive === false) return;
  const itemId = player.selected || 'disc';
  if (itemId === 'finder') return;
  const weapon = WEAPONS[itemId];
  if (!weapon) {
    rejectShot(game, 'not_implemented', itemId);
    return;
  }
  if (weapon.kind === 'tool') {
    if (game.toolReject) rejectShot(game, game.toolReject, itemId);
    return;
  }
  if (weapon.kind === 'energyProjectile' || weapon.kind === 'ray' || weapon.kind === 'beam' || weapon.kind === 'ammoProjectile' || weapon.kind === 'unimplemented') return;
  if (player.equipDelay > 0) {
    rejectShot(game, 'equipping', itemId);
    return;
  }
  if (weapon.spinUp > 0 && (player.spin || 0) + 1e-12 < weapon.spinUp) return;
  const clock = itemClock(player, itemId);
  if (clock.cooldown > 0 || deployLocked(game, player, itemId)) {
    rejectShot(game, 'cooldown', itemId);
    return;
  }
  const resource = weapon.resource;
  const ammo = resource ? (player.ammo?.[resource] ?? 0) : 0;
  if (ammo < weapon.ammoPerShot) {
    rejectShot(game, 'ammo', itemId);
    return;
  }
  if (game.projectiles.length >= LIMITS.maxProjectilesPerActor || game.projectiles.length >= LIMITS.maxProjectiles) {
    rejectShot(game, 'cap', itemId);
    return;
  }
  const { aim, eye, muzzle } = muzzleOf(player, input, eyeHeight);
  const shotIndex = clock.shotIndex || 0;
  const direction = weapon.id === 'chaingun' ? chaingunDirection(aim, shotIndex) : aim;
  if (resource) player.ammo[resource] = ammo - weapon.ammoPerShot;
  clock.cooldown = weapon.shotInterval;
  clock.shotIndex = shotIndex + 1;
  game.cooldown = clock.cooldown;
  const blocked = sweepProjectile(eye, muzzle, weapon.radius, {
    targets: game.targets, player, ownerGrace: true, solids: game.solids || [],
  });
  const spawnVelocity = {
    x: direction.x * weapon.launchSpeed + player.velocity.x * weapon.inheritance,
    y: direction.y * weapon.launchSpeed + player.velocity.y * weapon.inheritance,
    z: direction.z * weapon.launchSpeed + player.velocity.z * weapon.inheritance,
  };
  game.events.push({
    type: 'fire', tick: game.tick, itemId,
    position: blocked ? { ...blocked.point } : { ...muzzle },
    aim: { ...direction }, shotIndex,
  });
  if (blocked && weapon.id === 'disc') {
    const origin = shiftOrigin(blocked.point, blocked.normal);
    game.events.push({ type: 'impact', tick: game.tick, position: { ...origin }, blockedMuzzle: true });
    enqueueExplosion(game, {
      sourceId: null,
      sourceKind: 'disc',
      ownerId: player.id || 'player',
      teamId: player.teamId,
      origin,
      normal: blocked.normal,
      maxDamage: DISC.maxDamage,
      radius: DISC.blastRadius,
      maxImpulse: DISC.maxImpulse,
      causeExplosionId: null,
      timeOfImpact: 0,
      motion: { start: { ...player.position }, end: { ...player.position }, t: 1 },
    });
    return;
  }
  if (blocked && weapon.id === 'chaingun') {
    applyBulletImpact(game, player, { id: game.nextId++, weaponId: 'chaingun', position: blocked.point }, blocked, weapon);
    return;
  }
  if (blocked && weapon.expiry === 'detonate') {
    const bounced = bounceVelocity(spawnVelocity, blocked.normal, weapon.restitution, weapon.tangentRetention);
    const centre = add(blocked.point, scale(blocked.normal || { x: 0, y: 1, z: 0 }, weapon.radius));
    game.projectiles.push({
      id: game.nextId++, weaponId: weapon.id, age: 0, position: centre,
      aim: { ...direction }, shooterVelocity: { ...player.velocity }, velocity: bounced,
      ownerId: 'player', resting: false, armed: false,
    });
    game.events.push({
      type: 'projectile_bounced', tick: game.tick, itemId, projectileId: game.nextId - 1,
      position: { ...blocked.point }, incoming: { ...spawnVelocity }, velocity: { ...bounced },
      normal: { ...blocked.normal },
    });
    return;
  }
  const projectile = {
    id: game.nextId++,
    weaponId: weapon.id,
    age: 0,
    position: { ...muzzle },
    aim: { ...direction },
    shooterVelocity: { x: player.velocity.x, y: player.velocity.y, z: player.velocity.z },
    ownerId: 'player',
  };
  if (weapon.id !== 'disc') {
    projectile.velocity = spawnVelocity;
    projectile.resting = false;
    projectile.armed = weapon.armingDelay <= 0;
  }
  game.projectiles.push(projectile);
}

function toolActors(game, player) {
  const list = [];
  if (player) list.push(player);
  for (const actor of game.actors || []) if (actor && actor !== player) list.push(actor);
  return list;
}

function lockToolTarget(game, player, weapon, hit) {
  if (!hit) return { ok: false, reason: 'no_target' };
  if (hit.kind === 'station') {
    const station = (game.stations || []).find((entry) => entry.id === hit.stationId);
    if (weapon.id !== 'repair') return { ok: false, reason: 'wrong_target' };
    if (!station || station.teamId !== player.teamId) return { ok: false, reason: 'wrong_target' };
    if (station.hp >= station.maxHp - 1e-9) return { ok: false, reason: 'full' };
    return { ok: true, kind: 'station', stationId: station.id, hp: station.hp, maxHp: station.maxHp };
  }
  if (hit.kind === 'solid') return { ok: false, reason: 'blocked' };
  const actor = hit.target?.actor;
  if (!actor) return { ok: false, reason: 'no_target' };
  if (weapon.id !== 'medical') return { ok: false, reason: 'wrong_target' };
  if (actor.id === player.id) return { ok: false, reason: 'self' };
  if (actor.alive === false || actor.hp <= 0) return { ok: false, reason: 'dead' };
  if (actor.teamId !== player.teamId) return { ok: false, reason: 'wrong_target' };
  if (actor.hp >= actor.maxHp - 1e-9) return { ok: false, reason: 'full' };
  return { ok: true, kind: 'actor', actorId: actor.id, hp: actor.hp, maxHp: actor.maxHp };
}

/** Continuous tool demand for this tick. Invalid and full targets demand nothing. */
function planTool(game, player, input, dt, eyeHeight) {
  game.toolPlan = null;
  game.toolDemand = 0;
  game.toolReject = '';
  if (!input.fire || player.alive === false) return;
  const weapon = WEAPONS[player.selected];
  if (!weapon || weapon.kind !== 'tool') return;
  if (player.equipDelay > 0) {
    game.toolReject = 'equipping';
    return;
  }
  if (deployLocked(game, player, player.selected)) {
    game.toolReject = 'cooldown';
    return;
  }
  const { aim, muzzle } = muzzleOf(player, input, eyeHeight);
  const end = add(muzzle, scale(aim, weapon.range || 5));
  const targets = toolActors(game, player).map((actor) => ({
    id: actor.id, kind: 'actor', actor, capsule: capsuleOf(actor),
  }));
  const hit = firstRayHit(muzzle, end, { solids: game.solids || [], targets });
  const locked = lockToolTarget(game, player, weapon, hit);
  if (!locked.ok) {
    game.toolReject = locked.reason;
    return;
  }
  const fullHeal = (weapon.restorePerSecond || 0) * dt;
  const room = Math.max(0, locked.maxHp - locked.hp);
  if (!(room > 0) || !(fullHeal > 0)) {
    game.toolReject = 'full';
    return;
  }
  const need = Math.min(1, room / fullHeal);
  game.toolDemand = (weapon.energyPerSecond || 0) * dt * need;
  game.toolPlan = {
    weaponId: weapon.id, kind: locked.kind, stationId: locked.stationId || null,
    actorId: locked.actorId || null, fullHeal, need, demand: game.toolDemand,
  };
}

function refundTool(game, player, invalidate = false) {
  if ((game.toolPaid || 0) > 0) {
    player.energy = Math.min(1, player.energy + game.toolPaid);
    game.toolPaid = 0;
  }
  // A target that died or stopped being valid this tick is not a held demand.
  // An unpaid but still-valid beam keeps blocking recharge.
  if (invalidate) game.toolDemand = 0;
}

/** Apply the funded tool after damage. A dead or invalid target is refunded. */
export function applyToolWork(game, player) {
  const plan = game.toolPlan;
  if (!plan || player.alive === false) {
    refundTool(game, player);
    return;
  }
  let room = 0;
  let apply = null;
  if (plan.kind === 'station') {
    const station = (game.stations || []).find((entry) => entry.id === plan.stationId);
    if (!station || station.teamId !== player.teamId || !(station.hp < station.maxHp)) {
      refundTool(game, player, true);
      return;
    }
    room = station.maxHp - station.hp;
    apply = (amount) => applyStationRepair(game, station, amount);
  } else {
    const actor = (game.actors || []).find((entry) => entry && entry.id === plan.actorId);
    if (!actor || actor === player || actor.alive === false || !(actor.hp > 0) || !(actor.hp < actor.maxHp)) {
      refundTool(game, player, true);
      return;
    }
    room = actor.maxHp - actor.hp;
    apply = (amount) => {
      const healed = Math.min(room, amount);
      actor.hp += healed;
      game.events.push({
        type: 'healing_applied', tick: game.tick, source: 'medical',
        amount: healed, hp: actor.hp, targetId: actor.id,
      });
    };
  }
  const fraction = plan.demand > 0 ? (game.toolPaid || 0) / plan.demand : 0;
  const amount = Math.min(room, plan.fullHeal * plan.need * fraction);
  if (!(amount > 0)) {
    refundTool(game, player);
    return;
  }
  apply(amount);
}

/**
 * Spawn, selection and energy from the pose the caller passes. Call this before
 * moving the player so the shot uses the tick's start pose.
 */
export function beginCombatTick(game, player, input = {}, dt = 1 / 120, eyeHeight = 1.7) {
  game.events = [];
  game.shieldAbsorbed = false;
  game.jetFraction = 0;
  game.toolPlan = null;
  game.toolDemand = 0;
  game.toolPaid = 0;
  game.toolReject = '';
  if (game.phase === 'complete' || game.phase === 'failed' || player.alive === false) return game;
  game.tick = (game.tick || 0) + 1;
  game.simTime = (game.simTime || 0) + dt;
  for (const target of game.targets) {
    if (target.respawn > 0) {
      target.respawn = Math.max(0, target.respawn - dt);
      if (target.respawn === 0) target.hp = target.maxHp ?? PRACTICE_TARGET_HP;
    }
  }
  advanceClocks(game, player, dt);
  trySelect(game, player, input);
  tryShield(game, player, input);
  tryMedkit(game, player, input);
  if (countsAsFiring(player, input)) interruptMedkit(game, player, 'fire');
  game.primary = player;
  const combatants = [player, ...(game.actors || []).filter((actor) => actor && actor !== player)];
  for (const actor of combatants) {
    ensureActor(actor);
    actor.firing = false;
    actor.beamDemand = 0;
    actor.beamPaid = 0;
    actor.beamFraction = 0;
    actor.absorbedThisTick = false;
  }
  tryBlaster(game, player, input, eyeHeight);
  tryPlasma(game, player, input, eyeHeight);
  tryRifle(game, player, input, eyeHeight);
  for (const actor of combatants) {
    const actorInput = actor === player ? input : (actor.control || {});
    prepareBeam(game, actor, actorInput, dt);
  }
  dispatchFinder(game, player, 'edges', input);
  planTool(game, player, input, dt, eyeHeight);
  fundActor(game, player, input, dt);
  for (const actor of combatants) {
    if (actor !== player && actor.beamDemand > 0) fundActor(game, actor, actor.control || {}, dt);
  }
  for (const actor of combatants) finalizeBeam(game, actor);
  const held = WEAPONS[player.selected];
  if (held?.id === 'chaingun' && input.fire && !(player.equipDelay > 0)) player.spin = (player.spin || 0) + dt;
  else player.spin = 0;
  tryFire(game, player, input, dt, eyeHeight);
  resolveHandGrenade(game, player, input, eyeHeight);
  resolveMineThrow(game, player, input, eyeHeight);
  resolveBeaconPlacement(game, player, input, eyeHeight);
  resolveBeaconRemoval(game, player, input, eyeHeight);
  return game;
}

function applyBulletImpact(game, player, projectile, hit, weapon) {
  const point = hit.point || projectile.position;
  if (hit.kind === 'actor') {
    const actor = (game.actors || []).find((entry) => entry.id === hit.actorId);
    if (!actor || actor.alive === false || !(actor.hp > 0)) return;
    if (blastPolicy(player, actor) === 'friendly') {
      game.events.push({
        type: 'impact', tick: game.tick, position: { ...point },
        projectileId: projectile.id, kind: 'actor', itemId: weapon.id,
        blastRadius: 0, damage: 0, hitId: actor.id,
      });
      return;
    }
    applyHostileDamage(game, actor, weapon.maxDamage, { itemId: weapon.id, projectileId: projectile.id });
    return;
  }
  if (hit.kind === 'target') {
    const target = (game.targets || []).find((entry) => entry.id === hit.targetId);
    if (target && target.hp > 0 && target.respawn <= 0) {
      const hpDamage = Math.min(target.hp, weapon.maxDamage);
      target.hp -= hpDamage;
      if (target.hp <= 0) {
        target.hp = 0;
        target.respawn = 2.2;
        game.hits++;
      }
      game.events.push({
        type: 'damage_applied', tick: game.tick, targetId: target.id, kind: 'practice',
        self: false, rawDamage: weapon.maxDamage, absorbed: 0, hpDamage,
        position: { ...point }, itemId: weapon.id, projectileId: projectile.id,
      });
    }
    return;
  }
  if (hit.kind === 'station') {
    const station = (game.stations || []).find((entry) => entry.id === hit.stationId);
    const policy = station ? blastPolicy(player, station, false) : 'hostile';
    if (station && policy === 'hostile' && weapon.maxDamage > 0) applyStationDamage(game, station, weapon.maxDamage);
    else game.events.push({
      type: 'impact', tick: game.tick, position: { ...point },
      projectileId: projectile.id, kind: 'station', itemId: weapon.id, blastRadius: 0,
    });
    return;
  }
  if (hit.kind === 'player' && player.alive !== false) {
    const hpDamage = Math.min(player.hp, weapon.maxDamage);
    if (weapon.maxDamage > 0) {
      player.lastDamageAt = game.simTime || 0;
      if (player.medkit) interruptMedkit(game, player, 'damage');
      interruptPatchHeal(game, player);
    }
    player.hp -= hpDamage;
    player.lastDamageTick = game.tick;
    game.events.push({
      type: 'damage_applied', tick: game.tick, targetId: 'player', kind: 'player', self: false,
      rawDamage: weapon.maxDamage, absorbed: 0, hpDamage, position: { ...point },
      itemId: weapon.id, projectileId: projectile.id,
    });
    if (player.hp <= 0) killPlayer(game, player, 'chaingun');
    return;
  }
  const impact = {
    type: 'impact', tick: game.tick, position: { ...point },
    projectileId: projectile.id, kind: hit.kind, itemId: weapon.id, blastRadius: 0,
  };
  if (weapon.id === 'blaster') {
    impact.damage = 0;
    impact.hitId = hit.id ?? null;
    impact.hitKind = hit.kind;
  }
  game.events.push(impact);
}

/** Shell detonation. A lifetime timeout uses the projectile position, not a surface bias. Owner grace is not consulted. */
export function detonateShell(game, player, projectile, hit = null, motion = null, weapon = WEAPONS[projectile.weaponId] || DISC, options = {}) {
  const timedOut = !hit || hit.kind === 'lifetime' || !hit.normal;
  const origin = timedOut ? { ...projectile.position } : shiftOrigin(hit.point, hit.normal);
  const pose = motion || { start: player.position, end: player.position, t: hit?.t ?? 1 };
  game.events.push({
    type: 'projectile_detonated', tick: game.tick, projectileId: projectile.id, itemId: weapon.id,
    position: { ...origin }, kind: hit?.kind || 'lifetime',
  });
  if (hit?.kind !== 'target') {
    game.events.push({
      type: 'impact', tick: game.tick, position: { ...origin },
      projectileId: projectile.id, kind: hit?.kind || 'lifetime', itemId: weapon.id,
      blastRadius: weapon.blastRadius,
    });
  }
  if (options.defer) {
    enqueueExplosion(game, {
      sourceId: projectile.id,
      sourceKind: weapon.id,
      ownerId: projectile.ownerId || player.id || 'player',
      teamId: projectile.teamId ?? player.teamId,
      origin,
      normal: hit?.normal || null,
      maxDamage: weapon.maxDamage,
      radius: weapon.blastRadius,
      maxImpulse: weapon.maxImpulse,
      causeExplosionId: null,
      timeOfImpact: options.timeOfImpact ?? hit?.t ?? 1,
      motion: pose,
    });
    return origin;
  }
  explodeDisc(game, player, origin, hit?.normal || null, pose, weapon);
  return origin;
}

function markArmed(game, projectile, weapon) {
  if (projectile.armed || projectile.age + 1e-12 < weapon.armingDelay) return;
  projectile.armed = true;
  game.events.push({
    type: 'projectile_armed', tick: game.tick, projectileId: projectile.id, itemId: weapon.id,
    position: { ...projectile.position },
  });
}

function flyBullet(game, projectile, weapon, dt, player, motion) {
  const life = weapon.lifetime - projectile.age;
  if (!(life > 0)) {
    game.events.push({ type: 'projectile_expired', tick: game.tick, projectileId: projectile.id, position: { ...projectile.position }, reason: 'lifetime' });
    return { action: 'remove' };
  }
  const step = Math.min(dt, life);
  const from = projectile.position;
  const velocity = projectile.velocity || { x: 0, y: 0, z: 0 };
  const to = { x: from.x + velocity.x * step, y: from.y + velocity.y * step, z: from.z + velocity.z * step };
  if (outsideWorld(from)) {
    game.events.push({ type: 'projectile_expired', tick: game.tick, projectileId: projectile.id, position: { ...from }, reason: 'bounds' });
    return { action: 'remove' };
  }
  const withinGrace = projectile.age < weapon.ownerGrace;
  const worldHit = sweepProjectile(from, to, weapon.radius, sweepContext(game, player, motion, withinGrace, projectile.ownerId || 'player'));
  const bodyHit = earliestThrowableHit(from, to, weapon.radius, game);
  if (bodyHit && (!worldHit || bodyHit.t < worldHit.t - 1e-9)) {
    return { action: 'chip', hit: bodyHit, t: projectile.age + bodyHit.t * step };
  }
  if (worldHit) return { action: 'bullet', hit: worldHit, t: projectile.age + worldHit.t * step };
  if (outsideWorld(to)) {
    game.events.push({ type: 'projectile_expired', tick: game.tick, projectileId: projectile.id, position: { ...from }, reason: 'bounds' });
    return { action: 'remove' };
  }
  if (life <= dt + 1e-12) {
    const endPosition = { x: from.x + velocity.x * life, y: from.y + velocity.y * life, z: from.z + velocity.z * life };
    game.events.push({ type: 'projectile_expired', tick: game.tick, projectileId: projectile.id, position: endPosition, reason: 'lifetime' });
    return { action: 'remove' };
  }
  projectile.position = to;
  projectile.age += step;
  return { action: 'keep' };
}

function flyExplosive(game, projectile, weapon, dt, player, motion) {
  if (!projectile.velocity) {
    const aim = projectile.aim || { x: 0, y: 0, z: -1 };
    projectile.velocity = {
      x: aim.x * weapon.launchSpeed, y: aim.y * weapon.launchSpeed, z: aim.z * weapon.launchSpeed,
    };
  }
  if (projectile.resting) {
    if (projectile.age + 1e-12 >= weapon.armingDelay) {
      markArmed(game, projectile, weapon);
      return {
        action: 'detonate', t: projectile.age,
        hit: { point: { ...projectile.position }, normal: projectile.restNormal || { x: 0, y: 1, z: 0 }, kind: 'rest', t: 1 },
      };
    }
    const next = projectile.age + dt;
    if (next + 1e-12 >= weapon.armingDelay) {
      projectile.age = weapon.armingDelay;
      markArmed(game, projectile, weapon);
      return {
        action: 'detonate', t: weapon.armingDelay,
        hit: { point: { ...projectile.position }, normal: projectile.restNormal || { x: 0, y: 1, z: 0 }, kind: 'rest', t: 1 },
      };
    }
    projectile.age = next;
    return { action: 'keep' };
  }
  let left = Math.min(dt, Math.max(0, weapon.lifetime - projectile.age));
  const lifetimeEnds = projectile.age + dt + 1e-12 >= weapon.lifetime;
  for (let n = 0; n < 4 && left > 1e-10; n++) {
    const chord = ballisticChord(projectile.position, projectile.velocity, left, weapon.gravity || 0);
    if (outsideWorld(projectile.position)) {
      game.events.push({ type: 'projectile_expired', tick: game.tick, projectileId: projectile.id, position: { ...projectile.position }, reason: 'bounds' });
      return { action: 'remove' };
    }
    const withinGrace = projectile.age < weapon.ownerGrace;
    let hit = sweepProjectile(projectile.position, chord.position, weapon.radius, {
      targets: game.targets, player, playerMotion: motion, ownerGrace: withinGrace, solids: game.solids || [],
    });
    const bodyHit = earliestThrowableHit(projectile.position, chord.position, weapon.radius, game);
    if (bodyHit) {
      const bodyAge = projectile.age + bodyHit.t * left;
      if (bodyAge + 1e-12 >= weapon.armingDelay && (!hit || bodyHit.t < hit.t - 1e-9)) hit = bodyHit;
    }
    const impactAge = hit ? projectile.age + hit.t * left : projectile.age + left;
    const playerTooSoon = hit?.kind === 'player' && impactAge < weapon.ownerGrace;
    if (hit && !playerTooSoon) {
      const incoming = {
        x: projectile.velocity.x + (chord.velocity.x - projectile.velocity.x) * hit.t,
        y: projectile.velocity.y + (chord.velocity.y - projectile.velocity.y) * hit.t,
        z: projectile.velocity.z + (chord.velocity.z - projectile.velocity.z) * hit.t,
      };
      if (impactAge + 1e-12 >= weapon.armingDelay) {
        projectile.age = impactAge;
        projectile.position = lerp(projectile.position, chord.position, hit.t);
        markArmed(game, projectile, weapon);
        return { action: 'detonate', t: impactAge, hit: { ...hit, t: hit.t }, incoming };
      }
      const colliderVelocity = hit.kind === 'player' ? player.velocity : null;
      const bounced = bounceVelocity(incoming, hit.normal, weapon.restitution, weapon.tangentRetention, colliderVelocity);
      const speed = Math.hypot(bounced.x, bounced.y, bounced.z);
      projectile.age = impactAge;
      projectile.position = lerp(projectile.position, chord.position, hit.t);
      game.events.push({
        type: 'projectile_bounced', tick: game.tick, projectileId: projectile.id, itemId: weapon.id,
        position: { ...hit.point }, incoming: { ...incoming }, velocity: { ...bounced }, normal: { ...hit.normal },
      });
      const support = (hit.normal?.y || 0) >= SUPPORT_DOT && hit.kind !== 'player';
      if (support && speed < REST_SPEED) {
        projectile.resting = true;
        projectile.restNormal = { ...hit.normal };
        projectile.velocity = { x: 0, y: 0, z: 0 };
        projectile.position = add(hit.point, scale(hit.normal, weapon.radius));
        const ageAfter = projectile.age + left * (1 - hit.t);
        if (ageAfter + 1e-12 >= weapon.armingDelay) {
          projectile.age = weapon.armingDelay;
          markArmed(game, projectile, weapon);
          return {
            action: 'detonate', t: weapon.armingDelay,
            hit: { point: { ...projectile.position }, normal: { ...hit.normal }, kind: 'rest', t: hit.t },
          };
        }
        projectile.age = ageAfter;
        return { action: 'keep' };
      }
      projectile.resting = false;
      projectile.velocity = bounced;
      projectile.position = add(projectile.position, scale(hit.normal, 0.002));
      left *= (1 - Math.min(hit.t, 0.999999));
      continue;
    }
    if (outsideWorld(chord.position)) {
      game.events.push({ type: 'projectile_expired', tick: game.tick, projectileId: projectile.id, position: { ...projectile.position }, reason: 'bounds' });
      return { action: 'remove' };
    }
    projectile.position = chord.position;
    projectile.velocity = chord.velocity;
    projectile.age += left;
    markArmed(game, projectile, weapon);
    if (lifetimeEnds && projectile.age + 1e-9 >= weapon.lifetime) {
      return {
        action: 'detonate', t: weapon.lifetime,
        hit: { point: { ...projectile.position }, normal: null, kind: 'lifetime', t: 1 },
      };
    }
    return { action: 'keep' };
  }
  return { action: 'keep' };
}

function damagePracticeTarget(game, target, raw, itemId) {
  if (!target || target.respawn > 0 || !(target.hp > 0) || !(raw > 0)) return;
  const hpDamage = Math.min(target.hp, raw);
  target.hp -= hpDamage;
  if (target.hp <= 0) {
    target.hp = 0;
    target.respawn = 2.2;
    game.hits++;
  }
  game.events.push({
    type: 'damage_applied', tick: game.tick, targetId: target.id, kind: 'practice',
    self: false, rawDamage: raw, absorbed: 0, hpDamage, itemId,
    position: { ...target.position },
  });
}

/** Ray hits land at time 0, before projectile contacts. */
function applyQueuedRays(game, player) {
  const rays = game.pendingRays || [];
  game.pendingRays = [];
  for (const ray of rays) {
    if (!(ray.rawDamage > 0) || !ray.hit) continue;
    if (ray.hit.kind === 'target') {
      const target = (game.targets || []).find((entry) => entry.id === ray.hit.targetId);
      damagePracticeTarget(game, target, ray.rawDamage, ray.weapon.id);
      continue;
    }
    const subject = raySubject(game, player, ray.hit);
    if (!subject || subject.alive === false) continue;
    if (blastPolicy(ray.shooter, subject) === 'friendly') continue;
    applyHostileDamage(game, subject, ray.rawDamage, { itemId: ray.weapon.id });
  }
}

/** Lance ticks land at time 0, after rays and before projectile contacts. Shooter id order. */
function applyQueuedBeams(game) {
  const beams = (game.pendingBeams || []).slice()
    .sort((a, b) => String(a.shooterId).localeCompare(String(b.shooterId)));
  game.pendingBeams = [];
  const dead = new Set();
  const weapon = WEAPONS.drainLance;
  for (const beam of beams) {
    const key = beam.target?.targetId;
    if (!beamTargetAlive(beam) || dead.has(key)) {
      const paid = beam.paid || 0;
      if (paid > 0) beam.shooter.energy = Math.min(1, (beam.shooter.energy || 0) + paid);
      beam.shooter.beamPaid = 0;
      stopBeam(game, beam.shooter, 'target_dead');
      continue;
    }
    const subject = beam.target.target;
    const p = beam.p || 0;
    if (p > 0) {
      const raw = (weapon.maxDamage / 120) * p;
      if (beam.target.kind === 'target') {
        damagePracticeTarget(game, subject, raw, weapon.id);
      } else {
        applyHostileDamage(game, subject, raw, { itemId: weapon.id });
        const disrupt = ((weapon.disruptPerSecond || 0) / 120) * p;
        const before = Math.max(0, subject.energy || 0);
        const removed = Math.min(before, disrupt);
        subject.energy = before - removed;
        if (!(subject.energy > 1e-12)) subject.energy = 0;
        if (removed > 0) {
          subject.lastDisruptedTick = game.tick;
          game.events.push({
            type: 'energy_disrupted', tick: game.tick,
            targetId: key, shooterId: beam.shooterId, amount: removed,
          });
        }
        if (subject.shieldActive && !(subject.energy > 1e-12)) {
          subject.energy = 0;
          for (const event of settlePackFunding(subject, 1, game.tick).events) game.events.push(event);
        }
      }
    }
    if (!beamTargetAlive(beam)) {
      dead.add(key);
      stopBeam(game, beam.shooter, 'target_dead');
    }
  }
}

function compareToi(a, b) {
  const dt = (a.timeOfImpact ?? 1) - (b.timeOfImpact ?? 1);
  if (dt !== 0) return dt;
  return (Number(a.sourceId) || 0) - (Number(b.sourceId) || 0);
}

/** One FIFO record. Chains during resolve append to the live queue; everything else waits in incoming. */
export function enqueueExplosion(game, spec) {
  if (!game.explosionIncoming) game.explosionIncoming = [];
  if (!game.explosionQueue) game.explosionQueue = [];
  const entry = {
    id: game.nextId++,
    sourceId: spec.sourceId,
    sourceKind: spec.sourceKind,
    ownerId: spec.ownerId,
    teamId: spec.teamId ?? null,
    origin: { ...spec.origin },
    normal: spec.normal ? { ...spec.normal } : null,
    maxDamage: spec.maxDamage,
    radius: spec.radius,
    maxImpulse: spec.maxImpulse,
    causeExplosionId: spec.causeExplosionId ?? null,
    timeOfImpact: spec.timeOfImpact ?? 1,
    motion: spec.motion || null,
  };
  if (game._resolvingExplosions) game.explosionQueue.push(entry);
  else game.explosionIncoming.push(entry);
  return entry;
}

function evaluateExtraActors(game, player, entry, weapon) {
  const actors = game.actors;
  if (!actors || actors.length === 0 || !(weapon.blastRadius > 0)) return;
  const selfId = player.id || 'player';
  const selfBlast = (entry.ownerId || selfId) === selfId;
  const attacker = selfBlast ? player : { teamId: entry.teamId || 'hostile' };
  const origin = entry.origin;
  for (const actor of actors) {
    if (!actor || actor === player || actor.alive === false || !(actor.hp > 0)) continue;
    if (actor.id === selfId) continue;
    const capsule = capsuleOf(actor);
    const centre = lerp(capsule.a, capsule.b, 0.5);
    const axisClosest = closestOnSegment(origin, capsule.a, capsule.b).point;
    const axisDistance = Math.max(0, length(sub(origin, axisClosest)) - capsule.radius);
    const f = clamp(1 - axisDistance / weapon.blastRadius, 0, 1);
    const coverage = f > 0 ? coverageOfPoints(origin, playerSamples(capsule), null, game.targets || [], game.solids || []) : 0;
    let raw = weapon.maxDamage * f * coverage;
    let impulseScale = weapon.maxImpulse * f * coverage / capsule.blastMass;
    const subjectSelf = actor.id != null && actor.id === entry.ownerId;
    const policy = blastPolicy(attacker, actor, subjectSelf);
    if (policy === 'friendly') {
      raw = 0;
      impulseScale = 0;
    }
    if (!(raw > 0 || impulseScale > 0)) continue;
    let hpRaw = raw;
    let absorbed = 0;
    if (raw > 0) actor.lastDamageAt = game.simTime || 0;
    if (policy === 'hostile' && raw > 0) {
      const diverted = divertShield(game, actor, raw);
      absorbed = diverted.absorbed;
      hpRaw = diverted.hpDamage;
    }
    const hpDamage = Math.min(actor.hp, Math.max(0, hpRaw));
    actor.hp -= hpDamage;
    if (actor.hp <= 0) {
      actor.hp = 0;
      actor.alive = false;
    }
    let direction = normalise(sub(centre, origin));
    if (!direction && entry.normal) direction = normalise(entry.normal);
    if (!direction) direction = { x: 0, y: 1, z: 0 };
    const impulse = scale(direction, impulseScale);
    if (!actor.velocity) actor.velocity = { x: 0, y: 0, z: 0 };
    actor.velocity.x += impulse.x;
    actor.velocity.y += impulse.y;
    actor.velocity.z += impulse.z;
    game.events.push({
      type: 'damage_applied', tick: game.tick, explosionId: entry.id, causeExplosionId: entry.causeExplosionId ?? null,
      targetId: actor.id, kind: 'actor', self: subjectSelf, position: { ...origin },
      rawDamage: raw, absorbed, hpDamage, distance: axisDistance, falloff: f, coverage, itemId: weapon.id,
    });
    if (impulse.x || impulse.y || impulse.z) {
      game.events.push({
        type: 'impulse_applied', tick: game.tick, explosionId: entry.id, causeExplosionId: entry.causeExplosionId ?? null,
        targetId: actor.id, position: { ...origin }, impulse: { ...impulse },
        rawDamage: raw, distance: axisDistance, falloff: f, coverage,
      });
    }
  }
}

function resolveOneExplosion(game, player, entry) {
  if (entry.sourceKind === 'handGrenade' || entry.sourceKind === 'mine') {
    game.events.push({
      type: 'throwable_detonated',
      tick: game.tick,
      kind: entry.sourceKind,
      id: entry.sourceId,
      explosionId: entry.id,
      causeExplosionId: entry.causeExplosionId,
      position: { ...entry.origin },
    });
  }
  const weapon = {
    id: entry.sourceKind,
    maxDamage: entry.maxDamage,
    blastRadius: entry.radius,
    maxImpulse: entry.maxImpulse,
  };
  const selfId = player.id || 'player';
  explodeDisc(game, player, entry.origin, entry.normal, entry.motion, weapon, {
    explosionId: entry.id,
    self: (entry.ownerId || selfId) === selfId,
    attackerTeam: entry.teamId,
    queue: true,
    causeExplosionId: entry.causeExplosionId,
  });
  evaluateExtraActors(game, player, entry, weapon);
  applyBlastPointTargets(game, entry);
}

/**
 * Carry-over stays at the head. This tick's primaries are sorted by (TOI, sourceId)
 * and follow it. Chains append. Bullet chips and proximity triggers join by TOI
 * and do not spend the 128 budget.
 */
export function resolveExplosionQueue(game, player, motion = null) {
  const incoming = game.explosionIncoming || [];
  game.explosionIncoming = [];
  incoming.sort(compareToi);
  const carried = (game.explosionQueue || []).slice();
  const queue = carried.concat(incoming);
  game.explosionQueue = queue;
  const carriedCount = carried.length;
  let primaryEnd = queue.length;
  const chips = (game._pendingChips || []).slice().sort(compareToi);
  const triggers = game._pendingTriggers || [];
  let index = 0;
  let resolved = 0;
  let chipIndex = 0;
  let triggersFlushed = false;
  const budget = THROWABLES.shared.explosionsPerTick;
  const pose = motion ? { start: { ...motion.start }, end: { ...motion.end }, t: 1 } : null;
  game._resolvingExplosions = true;
  game._queueInsert = (entry, mode) => {
    const removed = queue.pop();
    if (removed !== entry && removed) queue.push(removed);
    if (mode !== 'toi') {
      queue.push(entry);
      return;
    }
    let at = index;
    while (at < primaryEnd && compareToi(queue[at], entry) <= 0) at++;
    queue.splice(at, 0, entry);
    primaryEnd += 1;
  };
  const flushTriggers = () => {
    if (triggersFlushed) return;
    triggersFlushed = true;
    for (const trig of triggers) {
      if (!trig.mine || trig.mine.destroyed || trig.mine._explosionQueued) continue;
      queueMineExplosion(game, trig.mine, {
        causeExplosionId: null,
        timeOfImpact: 1,
        place: 'toi',
        actorId: trig.actorId,
        motion: pose,
      });
    }
  };
  const applyChip = (chip) => {
    applyThrowableChip(game, chip);
  };
  try {
    while (resolved < budget && index < queue.length) {
      if (index >= carriedCount && index < primaryEnd) {
        while (chipIndex < chips.length && index < queue.length && index < primaryEnd
            && compareToi(chips[chipIndex], queue[index]) <= 0) {
          if (chips[chipIndex].timeOfImpact >= 1) flushTriggers();
          applyChip(chips[chipIndex]);
          chipIndex += 1;
        }
        if (index < queue.length && queue[index].timeOfImpact >= 1) flushTriggers();
      } else if (index >= primaryEnd) {
        while (chipIndex < chips.length) {
          applyChip(chips[chipIndex]);
          chipIndex += 1;
        }
        flushTriggers();
      }
      if (index >= queue.length) break;
      resolveOneExplosion(game, player, queue[index]);
      index += 1;
      resolved += 1;
    }
    while (chipIndex < chips.length) {
      applyChip(chips[chipIndex]);
      chipIndex += 1;
    }
    if (!triggersFlushed && index >= carriedCount) flushTriggers();
    while (resolved < budget && index < queue.length) {
      resolveOneExplosion(game, player, queue[index]);
      index += 1;
      resolved += 1;
    }
    game.explosionQueue = queue.slice(index);
  } finally {
    game._resolvingExplosions = false;
    delete game._queueInsert;
    delete game._pendingChips;
    delete game._pendingTriggers;
  }
}

/** Advance projectiles, then apply at most one explosion evaluation per actor per blast. */
function flushDamageQueue(game, player) {
  const queue = game.damageQueue || [];
  game.damageQueue = [];
  for (const entry of queue) {
    if (!entry || !(entry.raw > 0)) continue;
    if (entry.target === 'station') {
      const station = (game.stations || []).find((item) => item.id === entry.stationId);
      if (station) applyStationDamage(game, station, entry.raw);
    } else if (entry.target === 'actor') {
      const actor = [player, ...(game.actors || [])].find((item) => item && item.id === entry.id);
      if (actor && actor !== player) damageActor(game, actor, entry.raw);
      else if (actor === player) applyHostileDamage(game, player, entry.raw);
    } else applyHostileDamage(game, player, entry.raw);
  }
}

function damageActor(game, actor, raw) {
  if (!(raw > 0) || actor.alive === false) return;
  actor.lastDamageAt = game.simTime || 0;
  const hpDamage = Math.min(actor.hp, raw);
  actor.hp -= hpDamage;
  if (actor.hp <= 0) {
    actor.hp = 0;
    actor.alive = false;
  }
  game.events.push({
    type: 'damage_applied', tick: game.tick, targetId: actor.id, kind: 'player', self: false,
    rawDamage: raw, absorbed: 0, hpDamage, position: { ...actor.position },
  });
}

export function endCombatTick(game, player, dt = 1 / 120, motion = null) {
  if (game.phase === 'complete' || game.phase === 'failed' || player.alive === false) return game;
  applyQueuedRays(game, player);
  applyQueuedBeams(game);
  flushDamageQueue(game, player);
  if (player.alive === false) return game;
  const start = motion?.start || player.position;
  const end = motion?.end || player.position;
  const playerMotion = { start, end };
  const kept = [];
  const impacts = [];
  for (const projectile of [...game.projectiles].sort((a, b) => a.id - b.id)) {
    normaliseProjectile(projectile);
    const weapon = WEAPONS[projectile.weaponId] || DISC;
    if (weapon.id === 'disc') {
      const life = DISC.lifetime - projectile.age;
      if (!(life > 0)) {
        game.events.push({ type: 'projectile_expired', tick: game.tick, projectileId: projectile.id, position: { ...projectile.position } });
        continue;
      }
      const step = Math.min(dt, life);
      const from = { ...projectile.position };
      const to = discEndPosition(projectile, step);
      if (outsideWorld(from)) {
        game.events.push({ type: 'projectile_expired', tick: game.tick, projectileId: projectile.id, position: { ...from }, reason: 'bounds' });
        continue;
      }
      const withinGrace = projectile.age < DISC.ownerGrace;
      const worldHit = sweepProjectile(from, to, DISC.radius, {
        targets: game.targets, player, playerMotion, ownerGrace: withinGrace, solids: game.solids || [],
      });
      const bodyHit = earliestThrowableHit(from, to, DISC.radius, game);
      const hit = bodyHit && (!worldHit || bodyHit.t < worldHit.t - 1e-9) ? bodyHit : worldHit;
      const playerTooSoon = hit?.kind === 'player' && projectile.age + hit.t * step < DISC.ownerGrace;
      if (hit && !playerTooSoon) {
        impacts.push({ t: projectile.age + hit.t * step, projectile, hit, weapon: DISC, kind: 'disc' });
      } else if (outsideWorld(to)) {
        game.events.push({ type: 'projectile_expired', tick: game.tick, projectileId: projectile.id, position: { ...from }, reason: 'bounds' });
      } else if (life <= dt + 1e-12) {
        const endPosition = discEndPosition(projectile, life);
        game.events.push({ type: 'projectile_expired', tick: game.tick, projectileId: projectile.id, position: endPosition });
      } else {
        projectile.position = to;
        projectile.age += step;
        kept.push(projectile);
      }
      continue;
    }
    const flown = weapon.gravity > 0 || weapon.expiry === 'detonate'
      ? flyExplosive(game, projectile, weapon, dt, player, playerMotion)
      : flyBullet(game, projectile, weapon, dt, player, playerMotion);
    if (flown.action === 'keep') kept.push(projectile);
    else if (flown.action === 'detonate') impacts.push({ t: flown.t, projectile, hit: flown.hit, weapon, kind: 'shell' });
    else if (flown.action === 'bullet') {
      const kind = weapon.blastRadius > 0 ? 'shell' : 'bullet';
      impacts.push({ t: flown.t, projectile, hit: flown.hit, weapon, kind });
    }
    else if (flown.action === 'chip') impacts.push({ t: flown.t, projectile, hit: flown.hit, weapon, kind: 'chip' });
  }
  impacts.sort((a, b) => a.t - b.t || a.projectile.id - b.projectile.id);
  game._pendingChips = [];
  for (const impact of impacts) {
    if (impact.kind === 'chip') {
      game._pendingChips.push({
        timeOfImpact: impact.hit.t ?? 1,
        sourceId: impact.projectile.id,
        ownerId: impact.projectile.ownerId || player.id || 'player',
        teamId: impact.projectile.teamId ?? player.teamId,
        damage: impact.weapon.maxDamage,
        targetKind: impact.hit.bodyKind,
        targetId: impact.hit.bodyId,
        motion: { start, end, t: impact.hit.t ?? 1 },
      });
      continue;
    }
    if (impact.kind === 'bullet') {
      applyBulletImpact(game, player, impact.projectile, impact.hit, impact.weapon);
      continue;
    }
    if (impact.kind === 'disc') {
      const { hit } = impact;
      const origin = shiftOrigin(hit.point, hit.normal);
      if (hit.kind !== 'target') {
        game.events.push({
          type: 'impact', tick: game.tick, position: { ...origin },
          projectileId: impact.projectile.id, kind: hit.kind,
        });
      }
      enqueueExplosion(game, {
        sourceId: impact.projectile.id,
        sourceKind: 'disc',
        ownerId: impact.projectile.ownerId || player.id || 'player',
        teamId: impact.projectile.teamId ?? player.teamId,
        origin,
        normal: hit.normal,
        maxDamage: DISC.maxDamage,
        radius: DISC.blastRadius,
        maxImpulse: DISC.maxImpulse,
        causeExplosionId: null,
        timeOfImpact: hit.t ?? 1,
        motion: { start, end, t: hit.t ?? 1 },
      });
      continue;
    }
    detonateShell(game, player, impact.projectile, impact.hit, { start, end, t: impact.hit?.t ?? 1 }, impact.weapon, {
      defer: true,
      timeOfImpact: impact.hit?.t ?? 1,
    });
  }
  game.projectiles = kept;
  advanceThrowables(game, player, dt, { start, end });
  resolveExplosionQueue(game, player, { start, end });
  const primaryId = actorIdOf(player);
  const hurtPrimary = game.events.some((event) => event.type === 'damage_applied' && event.kind === 'player' && event.rawDamage > 0
    && (event.targetId === 'player' || event.targetId === primaryId));
  if (hurtPrimary) interruptPatchHeal(game, player);
  if (player.alive !== false && !hurtPrimary) {
    advanceMedkit(game, player, dt);
    advancePatchHeal(game, player, dt);
  }
  for (const actor of game.actors || []) {
    if (!actor || actor === player || actor.alive === false) continue;
    const hurt = game.events.some((event) => event.type === 'damage_applied' && event.rawDamage > 0 && event.targetId === actor.id);
    if (!hurt) advanceMedkit(game, actor, dt);
  }
  dispatchFinder(game, player, 'ray');
  dispatchFinder(game, player, 'finish');
  dispatchFinder(game, player, 'present');
  return game;
}

export function ensureTargetCombat(target) {
  if (target.maxHp == null) target.maxHp = PRACTICE_TARGET_HP;
  if (target.hp == null) target.hp = target.maxHp;
  return target;
}

/**
 * Swept sphere against an axis-aligned box. Face hits match the rounded
 * Minkowski expansion; the live sweep still only sees horizontal floors.
 * Returns the entry contact, or null when the chord misses the box.
 */
function sweepSphereBox(a, b, radius, box) {
  if (!box?.min || !box?.max) return null;
  const min = {
    x: box.min.x - radius,
    y: box.min.y - radius,
    z: box.min.z - radius,
  };
  const max = {
    x: box.max.x + radius,
    y: box.max.y + radius,
    z: box.max.z + radius,
  };
  if (min.x > max.x || min.y > max.y || min.z > max.z) return null;
  const dir = sub(b, a);
  let tEnter = 0;
  let tExit = 1;
  const normal = { x: 0, y: 0, z: 0 };
  for (const axis of ['x', 'y', 'z']) {
    const origin = a[axis];
    const delta = dir[axis];
    if (Math.abs(delta) < 1e-15) {
      if (origin < min[axis] || origin > max[axis]) return null;
      continue;
    }
    let near = (min[axis] - origin) / delta;
    let far = (max[axis] - origin) / delta;
    // Outward normal of the face the ray enters through.
    let outward = -1;
    if (near > far) {
      const swap = near;
      near = far;
      far = swap;
      outward = 1;
    }
    if (near > tEnter) {
      tEnter = near;
      normal.x = 0;
      normal.y = 0;
      normal.z = 0;
      normal[axis] = outward;
    }
    if (far < tExit) tExit = far;
    if (tEnter > tExit) return null;
  }
  if (tExit < 0 || tEnter > 1) return null;
  const t = tEnter < 0 ? 0 : tEnter;
  const centre = lerp(a, b, t);
  return {
    t,
    normal: { ...normal },
    point: {
      x: centre.x - normal.x * radius,
      y: centre.y - normal.y * radius,
      z: centre.z - normal.z * radius,
    },
    id: box.id ?? 'box',
    kind: 'solid',
  };
}

/**
 * Side-effect-free grenade/mortar path for the ballistic helper.
 * One 1/120 s ballisticChord per step, then the same static sweep D uses
 * (terrain and horizontal floors). Boxes are walls and roofs the live floor
 * sweep cannot see. Stops at the first contact, at lifetime, or on world
 * exit. Does not bounce, arm, detonate, emit events, or mutate `projectile`.
 * Actors and mines are not queried.
 */
export function traceProjectilePath(projectile, world = {}) {
  const dt = 1 / 120;
  const gravity = projectile.gravity ?? 0;
  const radius = projectile.radius;
  const lifetime = projectile.lifetime ?? 10;
  let position = { x: projectile.position.x, y: projectile.position.y, z: projectile.position.z };
  let velocity = {
    x: projectile.velocity.x, y: projectile.velocity.y, z: projectile.velocity.z,
  };
  const solids = world.solids || [];
  const boxes = world.boxes || [];
  let age = 0;
  const limit = Math.ceil(lifetime / dt) + 1;
  const consider = (best, hit) => {
    if (!hit || hit.t < 0 || hit.t > 1) return best;
    if (!best || hit.t < best.t - 1e-9 || (Math.abs(hit.t - best.t) <= 1e-9 && String(hit.id) < String(best.id))) {
      return hit;
    }
    return best;
  };
  for (let step = 0; step < limit && age < lifetime - 1e-12; step++) {
    const left = Math.min(dt, lifetime - age);
    if (outsideWorld(position)) return { contact: null, age, position, reason: 'bounds' };
    const chord = ballisticChord(position, velocity, left, gravity);
    let best = sweepProjectile(position, chord.position, radius, {
      targets: [], player: null, ownerGrace: true, solids,
    });
    for (const box of boxes) best = consider(best, sweepSphereBox(position, chord.position, radius, box));
    if (best) {
      const impactAge = age + best.t * left;
      return {
        contact: {
          point: best.point ? { x: best.point.x, y: best.point.y, z: best.point.z } : lerp(position, chord.position, best.t),
          normal: best.normal ? { x: best.normal.x, y: best.normal.y, z: best.normal.z } : null,
          kind: best.kind || 'solid',
          id: best.id ?? null,
          age: impactAge,
          tick: step,
        },
        age: impactAge,
        position: lerp(position, chord.position, best.t),
        reason: 'contact',
      };
    }
    if (outsideWorld(chord.position)) return { contact: null, age, position, reason: 'bounds' };
    position = chord.position;
    velocity = chord.velocity;
    age += left;
  }
  return { contact: null, age, position, reason: 'lifetime' };
}
