/**
 * Projectile flight, swept collision, one-evaluation blasts, medkits, tools and death.
 * Plain data only: no renderer and no DOM.
 */
import { WORLD_SIZE, GRID_SPACING, heightAt, normalAt, getTerrainMeshData } from './terrain.js';
import {
  SUITS, WEAPONS, MEDKIT, MUZZLE, LIMITS, SEPARATION_SPEED, SURFACE_BIAS, PRACTICE_TARGET_HP,
  SHIELD, REST_SPEED, SUPPORT_DOT, chaingunDirection,
} from './weapons.js';
import { takeContinuous } from './resources.js';
import { cycleSlot, selectSlot } from './loadouts.js';
import { boxColumnSamples, distanceToBox, firstRayHit, sweepSphereAabb, segmentBlockedBySolids } from './collision.js';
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
 * Swept sphere from `a` to `b`. Returns the earliest terrain, target or player hit.
 * Owner grace skips the shooter's capsule only.
 */
export function sweepProjectile(a, b, radius, { targets = [], player = null, playerMotion = null, ownerGrace = false, solids = [] } = {}) {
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
    const capsule = capsuleAt(player, start);
    const localB = sub(b, sub(end, start));
    const t = sweepSphereSegment(a, localB, radius + capsule.radius, capsule.a, capsule.b);
    if (t != null) {
      const centre = lerp(a, b, t);
      const hitCapsule = capsuleAt(player, lerp(start, end, t));
      const closest = closestOnSegment(centre, hitCapsule.a, hitCapsule.b).point;
      consider({
        t, id: 'player', kind: 'player',
        normal: normalise(sub(centre, closest)) || { x: 0, y: 1, z: 0 },
        point: closest,
      });
    }
  }
  return best;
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
  const explosionId = game.explosionId++;
  const targets = game.targets || [];
  const results = [];
  const selfBlast = options.self !== false;
  const attacker = selfBlast ? player : { teamId: options.attackerTeam || 'hostile' };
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
      id: 'player', kind: 'player', self: selfBlast, d: axisDistance, f, coverage,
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
    const subject = result.kind === 'player' ? player : result.kind === 'station' ? result.station : result.target;
    const policy = blastPolicy(result.kind === 'player' ? attacker : player, subject, result.self);
    result.policy = policy;
    const incoming = result.raw;
    if (policy === 'friendly') {
      result.raw = 0;
      result.impulseScale = 0;
    }
    if (result.kind === 'player' && incoming > 0 && policy !== 'friendly') player.lastDamageAt = game.simTime || 0;
    if (result.kind === 'station') {
      if (result.raw > 0) applyStationDamage(game, result.station, result.raw);
      continue;
    }
    if (result.kind === 'player' && player.alive === false) continue;
    if (result.kind === 'practice' && (result.target.hp <= 0 || result.target.respawn > 0)) continue;
    const raw = result.raw;
    let hpDamage = 0;
    let absorbed = 0;
    let impulse = { x: 0, y: 0, z: 0 };
    if (raw > 0 || result.impulseScale > 0) {
      if (result.kind === 'player' && player.medkit && raw > 0) interruptMedkit(game, player, 'damage');
      if (result.kind === 'player') {
        let hpRaw = raw;
        if (policy === 'hostile' && raw > 0) {
          const diverted = divertShield(game, player, raw);
          absorbed = diverted.absorbed;
          hpRaw = diverted.hpDamage;
        }
        hpDamage = Math.min(player.hp, Math.max(0, hpRaw));
        player.hp -= hpDamage;
        player.lastDamageTick = game.tick;
        let direction = result.direction;
        if (!direction) direction = surfaceNormal ? normalise(surfaceNormal) : null;
        if (!direction) direction = { x: 0, y: 1, z: 0 };
        impulse = scale(direction, result.impulseScale);
        player.velocity.x += impulse.x;
        player.velocity.y += impulse.y;
        player.velocity.z += impulse.z;
        const groundNormal = normalAt(player.position.x, player.position.z);
        if (dot(player.velocity, groundNormal) > SEPARATION_SPEED) {
          player.grounded = false;
          player.blastDetached = true;
        }
        if (player.hp <= 0) killPlayer(game, player, 'blast');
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
      game.events.push({
        type: 'damage_applied', tick: game.tick, explosionId, targetId: result.id,
        kind: result.kind, self: result.self, position: { ...origin },
        rawDamage: raw, absorbed, hpDamage, distance: result.d,
        falloff: result.f, coverage: result.coverage,
      });
    }
    if (result.kind === 'player' && (impulse.x || impulse.y || impulse.z)) {
      game.events.push({
        type: 'impulse_applied', tick: game.tick, explosionId, targetId: 'player',
        position: { ...origin }, impulse: { ...impulse },
        rawDamage: raw, distance: result.d, falloff: result.f, coverage: result.coverage,
      });
    }
  }
  return { explosionId, origin: { ...origin }, results };
}

function interruptMedkit(game, player, reason) {
  if (!player.medkit) return;
  player.medkit = null;
  game.events.push({ type: 'medkit_interrupted', tick: game.tick, reason });
}

function killPlayer(game, player, cause) {
  if (player.alive === false) return;
  player.alive = false;
  player.hp = 0;
  player.jetting = false;
  player.shieldActive = false;
  player.spin = 0;
  interruptMedkit(game, player, 'death');
  if (game.phase !== 'complete') game.phase = 'failed';
  game.events.push({ type: 'player_died', tick: game.tick, cause, position: { ...player.position } });
}

/** Hostile shield math. Self blasts never call this. Energy stays on the one pool. */
export function divertShield(game, player, raw) {
  if (!(raw > 0) || !player.shieldActive) return { absorbed: 0, hpDamage: raw > 0 ? raw : 0 };
  const energy = Math.max(0, player.energy);
  const absorbed = Math.min(raw, energy / SHIELD.absorbPerHp);
  player.energy = energy - SHIELD.absorbPerHp * absorbed;
  if (absorbed > 0) {
    game.shieldAbsorbed = true;
    game.events.push({
      type: 'shield_absorbed', tick: game.tick, amount: absorbed,
      energy: player.energy, rawDamage: raw,
    });
  }
  if (player.energy <= 1e-12) {
    player.energy = 0;
    depleteShield(game, player);
  }
  return { absorbed, hpDamage: raw - absorbed };
}

/** Full hostile hit: shield, then overflow HP. Used by tests and by explosions. */
export function applyHostileDamage(game, player, raw) {
  if (!(raw > 0) || player.alive === false) return { absorbed: 0, hpDamage: 0, raw: 0 };
  player.lastDamageAt = game.simTime || 0;
  if (player.medkit) interruptMedkit(game, player, 'damage');
  const diverted = divertShield(game, player, raw);
  const hpDamage = Math.min(player.hp, Math.max(0, diverted.hpDamage));
  player.hp -= hpDamage;
  player.lastDamageTick = game.tick;
  game.events.push({
    type: 'damage_applied', tick: game.tick, targetId: 'player', kind: 'player', self: false,
    rawDamage: raw, absorbed: diverted.absorbed, hpDamage, position: { ...player.position },
  });
  if (player.hp <= 0) killPlayer(game, player, 'damage');
  return { absorbed: diverted.absorbed, hpDamage, raw };
}

function depleteShield(game, player) {
  player.shieldActive = false;
  player.shieldDepleted = true;
  player.shieldLockout = SHIELD.lockout;
  game.events.push({
    type: 'shield_depleted', tick: game.tick, active: false, reason: 'depleted', lockout: SHIELD.lockout,
  });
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
  else if (input.fire) reason = 'firing';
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
  if (player.shieldLockout > 0) {
    player.shieldLockout = Math.max(0, player.shieldLockout - dt);
    if (player.shieldLockout < 1e-12) player.shieldLockout = 0;
  }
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
  if (player.armourId === 'light') {
    game.events.push({ type: 'shot_rejected', tick: game.tick, reason: 'shield_illegal', itemId: 'shield' });
    return;
  }
  if (player.pack !== 'shield') {
    game.events.push({ type: 'shot_rejected', tick: game.tick, reason: 'passive_pack', itemId: 'shield' });
    return;
  }
  if (player.shieldActive) {
    player.shieldActive = false;
    player.shieldLockout = SHIELD.lockout;
    game.events.push({ type: 'shield_toggled', tick: game.tick, active: false, reason: 'manual', lockout: SHIELD.lockout });
    return;
  }
  if (player.shieldLockout > 0) {
    game.events.push({ type: 'shot_rejected', tick: game.tick, reason: 'shield_lockout', itemId: 'shield' });
    return;
  }
  if (!(player.energy >= SHIELD.minEnergy)) {
    game.events.push({ type: 'shot_rejected', tick: game.tick, reason: 'shield_energy', itemId: 'shield' });
    return;
  }
  player.shieldActive = true;
  player.shieldDepleted = false;
  game.events.push({ type: 'shield_toggled', tick: game.tick, active: true, reason: 'manual' });
}

function allocateSuitEnergy(game, player, input, dt) {
  const suit = SUITS[player.armourId] || SUITS.light;
  const jetHeld = Boolean(input.jet);
  const jet = jetHeld ? suit.drain * dt : 0;
  const tool = Math.max(0, game.toolDemand || 0);
  const shield = player.shieldActive ? SHIELD.upkeepPerSecond * dt : 0;
  const allocated = takeContinuous(player.energy, { jet, tool, shield });
  player.energy = allocated.energy;
  game.toolPaid = allocated.paid.tool;
  if (allocated.fraction < 1 && player.energy < 1e-9) player.energy = 0;
  game.jetFraction = jetHeld ? allocated.fraction : 0;
  if (shield > 0 && player.shieldActive && (allocated.fraction < 1 - 1e-12 || player.energy <= 1e-12)) {
    if (player.energy < 1e-12) player.energy = 0;
    depleteShield(game, player);
  }
}

function tryFire(game, player, input, dt, eyeHeight) {
  if (!input.fire || player.alive === false) return;
  const itemId = player.selected || 'disc';
  const weapon = WEAPONS[itemId];
  if (!weapon) {
    rejectShot(game, 'not_implemented', itemId);
    return;
  }
  if (weapon.kind === 'tool') {
    if (game.toolReject) rejectShot(game, game.toolReject, itemId);
    return;
  }
  if (player.equipDelay > 0) {
    rejectShot(game, 'equipping', itemId);
    return;
  }
  if (weapon.spinUp > 0 && (player.spin || 0) + 1e-12 < weapon.spinUp) return;
  const clock = itemClock(player, itemId);
  if (clock.cooldown > 0) {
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
    explodeDisc(game, player, origin, blocked.normal, { start: player.position, end: player.position, t: 1 });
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
  if (input.fire) interruptMedkit(game, player, 'fire');
  planTool(game, player, input, dt, eyeHeight);
  allocateSuitEnergy(game, player, input, dt);
  const held = WEAPONS[player.selected];
  if (held?.id === 'chaingun' && input.fire && !(player.equipDelay > 0)) player.spin = (player.spin || 0) + dt;
  else player.spin = 0;
  tryFire(game, player, input, dt, eyeHeight);
  return game;
}

function applyBulletImpact(game, player, projectile, hit, weapon) {
  const point = hit.point || projectile.position;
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
    if (weapon.maxDamage > 0) player.lastDamageAt = game.simTime || 0;
    if (player.medkit && weapon.maxDamage > 0) interruptMedkit(game, player, 'damage');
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
  game.events.push({
    type: 'impact', tick: game.tick, position: { ...point },
    projectileId: projectile.id, kind: hit.kind, itemId: weapon.id, blastRadius: 0,
  });
}

/** Shell detonation. A lifetime timeout uses the projectile position, not a surface bias. Owner grace is not consulted. */
export function detonateShell(game, player, projectile, hit = null, motion = null, weapon = WEAPONS[projectile.weaponId] || DISC) {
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
  const hit = sweepProjectile(from, to, weapon.radius, {
    targets: game.targets, player, playerMotion: motion, ownerGrace: true, solids: game.solids || [],
  });
  if (hit) return { action: 'bullet', hit, t: projectile.age + hit.t * step };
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
    const hit = sweepProjectile(projectile.position, chord.position, weapon.radius, {
      targets: game.targets, player, playerMotion: motion, ownerGrace: withinGrace, solids: game.solids || [],
    });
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
      const hit = sweepProjectile(from, to, DISC.radius, {
        targets: game.targets, player, playerMotion, ownerGrace: withinGrace, solids: game.solids || [],
      });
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
    else if (flown.action === 'bullet') impacts.push({ t: flown.t, projectile, hit: flown.hit, weapon, kind: 'bullet' });
  }
  impacts.sort((a, b) => a.t - b.t || a.projectile.id - b.projectile.id);
  for (const impact of impacts) {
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
      explodeDisc(game, player, origin, hit.normal, { start, end, t: hit.t });
      continue;
    }
    detonateShell(game, player, impact.projectile, impact.hit, { start, end, t: impact.hit?.t ?? 1 }, impact.weapon);
  }
  game.projectiles = kept;
  if (player.alive !== false && !game.events.some((event) => event.type === 'damage_applied' && event.kind === 'player' && event.rawDamage > 0)) {
    advanceMedkit(game, player, dt);
  }
  return game;
}

export function ensureTargetCombat(target) {
  if (target.maxHp == null) target.maxHp = PRACTICE_TARGET_HP;
  if (target.hp == null) target.hp = target.maxHp;
  return target;
}
