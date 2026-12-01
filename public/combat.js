/**
 * Disc flight, swept collision, one-evaluation blasts, medkits and death.
 * Plain data only: no renderer and no DOM. Grenade, mortar, chaingun and tools
 * stay in the config until their milestones.
 */
import { WORLD_SIZE, GRID_SPACING, heightAt, normalAt, getTerrainMeshData } from './terrain.js';
import {
  SUITS, WEAPONS, MEDKIT, MUZZLE, LIMITS, SEPARATION_SPEED, SURFACE_BIAS, PRACTICE_TARGET_HP,
} from './weapons.js';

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

/**
 * Swept sphere from `a` to `b`. Returns the earliest terrain, target or player hit.
 * Owner grace skips the shooter's capsule only.
 */
export function sweepProjectile(a, b, radius, { targets = [], player = null, playerMotion = null, ownerGrace = false } = {}) {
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

function segmentBlocked(a, b, ignoreTargetId, targets) {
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
  return false;
}

function coverageOfPoints(origin, points, ignoreTargetId, targets) {
  let visible = 0;
  for (const point of points) if (!segmentBlocked(origin, point, ignoreTargetId, targets)) visible++;
  return visible / points.length;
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
 * One disc explosion. Every eligible actor is measured once from `origin`.
 * Returns the authoritative results and writes them onto the actors.
 */
export function explodeDisc(game, player, origin, surfaceNormal, motion = null) {
  const explosionId = game.explosionId++;
  const targets = game.targets || [];
  const results = [];
  const playerPose = motion ? lerp(motion.start, motion.end, motion.t ?? 1) : player.position;
  const capsule = capsuleAt(player, playerPose);
  const centre = lerp(capsule.a, capsule.b, 0.5);
  if (player.alive !== false) {
    const samples = playerSamples(capsule);
    const axisClosest = closestOnSegment(origin, capsule.a, capsule.b).point;
    const axisDistance = Math.max(0, length(sub(origin, axisClosest)) - capsule.radius);
    const f = clamp(1 - axisDistance / DISC.blastRadius, 0, 1);
    const coverage = f > 0 ? coverageOfPoints(origin, samples, null, targets) : 0;
    results.push({
      id: 'player', kind: 'player', self: true, d: axisDistance, f, coverage,
      raw: DISC.maxDamage * f * coverage,
      impulseScale: DISC.maxImpulse * f * coverage / capsule.blastMass,
      direction: normalise(sub(centre, origin)),
    });
  }
  for (const target of targets) {
    if (target.respawn > 0 || target.hp <= 0) continue;
    const samples = targetSamples(target);
    const d = Math.max(0, length(sub(origin, target.position)) - target.radius);
    const f = clamp(1 - d / DISC.blastRadius, 0, 1);
    const coverage = f > 0 ? coverageOfPoints(origin, samples, target.id, targets) : 0;
    const centreDirection = normalise(sub(target.position, origin));
    results.push({
      id: target.id, kind: 'practice', self: false, target, d, f, coverage,
      raw: DISC.maxDamage * f * coverage,
      impulseScale: 0,
      direction: centreDirection,
    });
  }
  results.sort((a, b) => String(a.id).localeCompare(String(b.id)));
  for (const result of results) {
    const subject = result.kind === 'player' ? player : result.target;
    const policy = blastPolicy(player, subject, result.self);
    result.policy = policy;
    if (policy === 'friendly') {
      result.raw = 0;
      result.impulseScale = 0;
    }
    if (result.kind === 'player' && player.alive === false) continue;
    if (result.kind === 'practice' && (result.target.hp <= 0 || result.target.respawn > 0)) continue;
    const raw = result.raw;
    let hpDamage = 0;
    let impulse = { x: 0, y: 0, z: 0 };
    if (raw > 0 || result.impulseScale > 0) {
      if (result.kind === 'player' && player.medkit && raw > 0) interruptMedkit(game, player, 'damage');
      if (result.kind === 'player') {
        hpDamage = Math.min(player.hp, raw);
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
        rawDamage: raw, absorbed: 0, hpDamage, distance: result.d,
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
  interruptMedkit(game, player, 'death');
  if (game.phase !== 'complete') game.phase = 'failed';
  game.events.push({ type: 'player_died', tick: game.tick, cause, position: { ...player.position } });
}

function rejectShot(game, reason) {
  if (game.lastRejectReason === reason && game.simTime - game.lastRejectAt < LIMITS.rejectionInterval) return;
  game.lastRejectReason = reason;
  game.lastRejectAt = game.simTime;
  game.events.push({ type: 'shot_rejected', tick: game.tick, reason, itemId: 'disc' });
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

/**
 * Spawn and cooldown from the pose the caller passes. Call this before moving
 * the player so the shot uses the tick's start pose.
 */
export function beginCombatTick(game, player, input = {}, dt = 1 / 120, eyeHeight = 1.7) {
  game.events = [];
  if (game.phase === 'complete' || game.phase === 'failed' || player.alive === false) return game;
  game.tick = (game.tick || 0) + 1;
  game.simTime = (game.simTime || 0) + dt;
  for (const target of game.targets) {
    if (target.respawn > 0) {
      target.respawn = Math.max(0, target.respawn - dt);
      if (target.respawn === 0) target.hp = target.maxHp ?? PRACTICE_TARGET_HP;
    }
  }
  tryMedkit(game, player, input);
  if (input.fire) interruptMedkit(game, player, 'fire');
  game.cooldown = Math.max(0, (game.cooldown || 0) - dt);
  if (game.cooldown < 1e-9) game.cooldown = 0;
  if (input.fire && player.alive !== false) {
    const ammo = player.ammo?.disc ?? 0;
    if (game.cooldown > 0) rejectShot(game, 'cooldown');
    else if (ammo < DISC.ammoPerShot) rejectShot(game, 'ammo');
    else if (game.projectiles.length >= LIMITS.maxProjectilesPerActor || game.projectiles.length >= LIMITS.maxProjectiles) rejectShot(game, 'cap');
    else {
      const { aim, eye, muzzle } = muzzleOf(player, input, eyeHeight);
      player.ammo.disc = ammo - DISC.ammoPerShot;
      game.cooldown = DISC.shotInterval;
      const blocked = sweepProjectile(eye, muzzle, DISC.radius, { targets: game.targets, player, ownerGrace: true });
      game.events.push({
        type: 'fire', tick: game.tick, itemId: 'disc',
        position: blocked ? { ...blocked.point } : { ...muzzle },
        aim: { ...aim },
      });
      if (blocked) {
        const origin = shiftOrigin(blocked.point, blocked.normal);
        game.events.push({ type: 'impact', tick: game.tick, position: { ...origin }, blockedMuzzle: true });
        explodeDisc(game, player, origin, blocked.normal, { start: player.position, end: player.position, t: 1 });
      } else {
        game.projectiles.push({
          id: game.nextId++,
          weaponId: 'disc',
          age: 0,
          position: { ...muzzle },
          aim: { ...aim },
          shooterVelocity: { x: player.velocity.x, y: player.velocity.y, z: player.velocity.z },
          ownerId: 'player',
        });
      }
    }
  }
  return game;
}

/** Advance discs, then apply at most one explosion evaluation per actor per blast. */
export function endCombatTick(game, player, dt = 1 / 120, motion = null) {
  if (game.phase === 'complete' || game.phase === 'failed' || player.alive === false) return game;
  const start = motion?.start || player.position;
  const end = motion?.end || player.position;
  const kept = [];
  const detonations = [];
  for (const projectile of [...game.projectiles].sort((a, b) => a.id - b.id)) {
    normaliseProjectile(projectile);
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
      targets: game.targets,
      player,
      playerMotion: { start, end },
      ownerGrace: withinGrace,
    });
    const playerTooSoon = hit?.kind === 'player' && projectile.age + hit.t * step < DISC.ownerGrace;
    if (hit && !playerTooSoon) {
      detonations.push({ t: projectile.age + hit.t * step, projectile, hit, from, to });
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
  }
  detonations.sort((a, b) => a.t - b.t || a.projectile.id - b.projectile.id);
  for (const detonation of detonations) {
    const { hit } = detonation;
    const origin = shiftOrigin(hit.point, hit.normal);
    if (hit.kind !== 'target') {
      game.events.push({
        type: 'impact', tick: game.tick, position: { ...origin },
        projectileId: detonation.projectile.id, kind: hit.kind,
      });
    }
    explodeDisc(game, player, origin, hit.normal, { start, end, t: hit.t });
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
