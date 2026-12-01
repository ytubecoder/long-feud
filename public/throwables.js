/**
 * Hand-grenade charge, throw and flight. Mines, beacons, the finder and the
 * explosion queue are later increments. Blasts use the single-pass evaluator.
 */
import { WORLD_SIZE } from './terrain.js';
import {
  SURFACE_BIAS, SUPPORT_DOT, REST_SPEED, THROWABLES,
} from './weapons.js';
import { ensureHandState } from './loadouts.js';
import {
  aimFromAngles, ballisticChord, bounceVelocity, cameraRight, capsuleOf, explodeDisc, sweepProjectile,
} from './combat.js';

const HALF = WORLD_SIZE / 2;
const BOUNCE_SPEED = 2; // m/s. Below this, no bounce notice.
const BOUNCE_GAP = 12; // ticks. At most one notice per object in this window.

const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const scale = (a, s) => ({ x: a.x * s, y: a.y * s, z: a.z * s });
const length = (a) => Math.hypot(a.x, a.y, a.z);
const lerp = (a, b, t) => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
  z: a.z + (b.z - a.z) * t,
});

function outsideWorld(point) {
  return Math.abs(point.x) > HALF || Math.abs(point.z) > HALF;
}

function normalise(v) {
  const span = length(v);
  return span > 1e-8 ? scale(v, 1 / span) : null;
}

/** Charge dropped without a throw. Safe to call when nothing is charging. */
export function cancelHandCharge(game, player, reason) {
  if (!player?.throwCharge) return false;
  player.throwCharge = null;
  player.throwLatch = false;
  if (game) {
    game.events = game.events || [];
    game.events.push({
      type: 'hand_grenade_charge_canceled', tick: game.tick || 0, reason,
    });
  }
  return true;
}

function rejectThrow(game, player, reason) {
  const notices = player.rejectNoticeTick || (player.rejectNoticeTick = {});
  const last = notices[reason];
  const gap = THROWABLES.shared.rejectionIntervalTicks;
  if (Number.isFinite(last) && game.tick - last < gap) return;
  notices[reason] = game.tick;
  game.events.push({
    type: 'throw_rejected', tick: game.tick, item: 'handGrenade', reason,
  });
}

function sweepSpherePlane(a, b, radius, plane) {
  const normal = normalise(plane.normal);
  if (!normal || !Number.isFinite(plane.distance)) return null;
  const signed = (point) => point.x * normal.x + point.y * normal.y + point.z * normal.z - plane.distance;
  const startSide = signed(a);
  const endSide = signed(b);
  const side = startSide >= 0 ? 1 : -1;
  const start = startSide * side;
  const end = endSide * side;
  const facing = scale(normal, side);
  if (start <= radius + 1e-6) return { t: 0, normal: facing, point: { ...a } };
  if (end < radius && start > end) {
    const t = (start - radius) / (start - end);
    if (t >= 0 && t <= 1) return { t, normal: facing, point: lerp(a, b, t) };
  }
  return null;
}

/**
 * Earliest terrain, horizontal solid, arbitrary plane, target or capsule hit.
 * `ownerGrace` skips the thrower's capsule.
 */
function sweepGrenade(a, b, radius, game, player, motion, ownerGrace) {
  const floors = (game.solids || []).filter((solid) => solid.y != null && !solid.normal);
  let best = sweepProjectile(a, b, radius, {
    targets: game.targets || [],
    player,
    playerMotion: motion,
    ownerGrace,
    solids: floors,
  });
  for (const plane of game.solids || []) {
    if (!plane.normal) continue;
    const hit = sweepSpherePlane(a, b, radius, plane);
    if (!hit) continue;
    const candidate = { ...hit, id: `plane:${plane.id}`, kind: 'plane' };
    if (!best || candidate.t < best.t - 1e-9) best = candidate;
  }
  return best;
}

function placeOrigin(game, player, eye, origin) {
  const cfg = THROWABLES.handGrenade;
  const delta = { x: origin.x - eye.x, y: origin.y - eye.y, z: origin.z - eye.z };
  const span = length(delta);
  if (!(span > 1e-8)) return { ok: false };
  // The thrower's own body is not an obstruction. A wall still is.
  const hit = sweepGrenade(eye, origin, cfg.radius, game, player, null, true);
  if (!hit) return { ok: true, position: { ...origin } };
  const h = hit.t * span;
  if (h < cfg.blockedClearance) return { ok: false };
  const dir = scale(delta, 1 / span);
  const back = h - cfg.blockedClearance;
  return { ok: true, position: add(eye, scale(dir, back)) };
}

function commitHandGrenade(game, player, input, eyeHeight, startTick) {
  const cfg = THROWABLES.handGrenade;
  const k = Math.min(Math.max(0, game.tick - startTick), cfg.chargeTicks);
  const strength = cfg.strengthMin + (cfg.strengthMax - cfg.strengthMin) * (k / cfg.chargeTicks);
  const aim = aimFromAngles(input.yaw || 0, input.pitch || 0);
  const right = cameraRight(input.yaw || 0);
  const eye = {
    x: player.position.x,
    y: player.position.y + eyeHeight,
    z: player.position.z,
  };
  const origin = {
    x: eye.x + aim.x * cfg.originForward - right.x * cfg.originRight,
    y: eye.y + aim.y * cfg.originForward - right.y * cfg.originRight - cfg.originDown,
    z: eye.z + aim.z * cfg.originForward - right.z * cfg.originRight,
  };
  const biased = { x: aim.x, y: aim.y + cfg.upBias, z: aim.z };
  const biasedLen = length(biased);
  const u = scale(biased, 1 / biasedLen);
  const velocity = {
    x: cfg.maxLaunchSpeed * strength * u.x + player.velocity.x * cfg.inheritance,
    y: cfg.maxLaunchSpeed * strength * u.y + player.velocity.y * cfg.inheritance,
    z: cfg.maxLaunchSpeed * strength * u.z + player.velocity.z * cfg.inheritance,
  };
  const placed = placeOrigin(game, player, eye, origin);
  if (!placed.ok) {
    rejectThrow(game, player, 'blocked');
    return;
  }
  const ownerId = player.id || 'player';
  const live = (game.throwables || []).filter((item) => item.kind === 'handGrenade' && !item.destroyed);
  if (live.filter((item) => item.ownerId === ownerId).length >= cfg.livePerOwner) {
    rejectThrow(game, player, 'owner_cap');
    return;
  }
  if (live.length >= cfg.liveWorld) {
    rejectThrow(game, player, 'world_cap');
    return;
  }
  if (!(player.hand.handGrenade > 0)) {
    rejectThrow(game, player, 'none_carried');
    return;
  }
  player.hand.handGrenade -= 1;
  player.throwReadyTick = game.tick + THROWABLES.shared.throwLockTicks;
  if (player.medkit) {
    player.medkit = null;
    game.events.push({ type: 'medkit_interrupted', tick: game.tick, reason: 'fire' });
  }
  const grenade = {
    id: game.nextId++,
    kind: 'handGrenade',
    ownerId,
    teamId: player.teamId ?? null,
    position: placed.position,
    velocity,
    spawnTick: game.tick,
    fuseTick: game.tick + cfg.fuseTicks,
    state: 'flight',
    settleTicks: 0,
    destroyed: false,
    supportNormal: null,
    graceUntilTick: game.tick + cfg.ownerGraceTicks,
    lastBounceTick: -BOUNCE_GAP,
  };
  game.throwables.push(grenade);
  game.events.push({
    type: 'hand_grenade_thrown',
    tick: game.tick,
    id: grenade.id,
    strength,
    position: { ...grenade.position },
    velocity: { ...grenade.velocity },
  });
}

/**
 * Section 2.4 charge, cancel and release. Runs from the tick-start pose,
 * beside weapon spawns, before the player moves.
 */
export function resolveHandGrenade(game, player, input = {}, eyeHeight = 1.7) {
  ensureHandState(player);
  if (!game.throwables) game.throwables = [];
  if (player.alive === false || game.phase === 'failed' || game.phase === 'complete') {
    cancelHandCharge(game, player, player.alive === false ? 'death' : 'frozen');
    return;
  }
  const held = Boolean(input.grenadeHeld);
  const pressed = Boolean(input.grenadePressed);
  const released = Boolean(input.grenadeReleased);
  const ready = player.throwReadyTick || 0;
  if ((pressed || held) && !player.throwLatch && game.tick >= ready) {
    if (!(player.hand.handGrenade > 0)) {
      if (pressed) rejectThrow(game, player, 'none_carried');
    } else {
      player.throwCharge = { startTick: game.tick };
      player.throwLatch = true;
      game.events.push({
        type: 'hand_grenade_charge_started', tick: game.tick, startTick: game.tick,
      });
    }
  }
  if (released && player.throwCharge) {
    const startTick = player.throwCharge.startTick;
    player.throwCharge = null;
    commitHandGrenade(game, player, input, eyeHeight, startTick);
  } else if (player.throwCharge && !held && !released) {
    cancelHandCharge(game, player, 'cleared');
  }
  if (!held) player.throwLatch = false;
}

function removeThrowable(game, grenade) {
  const index = game.throwables.indexOf(grenade);
  if (index >= 0) game.throwables.splice(index, 1);
}

/** Surface gap. Negative means the point is inside the capsule. */
function capsuleGap(player, point) {
  const capsule = capsuleOf(player);
  const ab = {
    x: capsule.b.x - capsule.a.x,
    y: capsule.b.y - capsule.a.y,
    z: capsule.b.z - capsule.a.z,
  };
  const len2 = ab.x * ab.x + ab.y * ab.y + ab.z * ab.z;
  const ap = { x: point.x - capsule.a.x, y: point.y - capsule.a.y, z: point.z - capsule.a.z };
  const t = len2 > 1e-12
    ? Math.max(0, Math.min(1, (ap.x * ab.x + ap.y * ab.y + ap.z * ab.z) / len2))
    : 0;
  return Math.hypot(ap.x - ab.x * t, ap.y - ab.y * t, ap.z - ab.z * t) - capsule.radius;
}

// Owner grace skips the body, so a look-down bounce hop leaves the light capsule
// before speed < 0.5. Pin a support contact that is already inside the owner.
function trappedByOwner(player, grenade, point) {
  if (!player || player.alive === false) return false;
  if (grenade.ownerId !== (player.id || 'player')) return false;
  return capsuleGap(player, point) <= 1e-6;
}

function noteBounce(game, grenade, hit, incoming, bounced) {
  const impactSpeed = length(incoming);
  if (impactSpeed < BOUNCE_SPEED) return;
  if (game.tick - grenade.lastBounceTick < BOUNCE_GAP) return;
  grenade.lastBounceTick = game.tick;
  game.events.push({
    type: 'throwable_bounced',
    tick: game.tick,
    id: grenade.id,
    kind: grenade.kind,
    position: { ...hit.point },
    incoming: { ...incoming },
    velocity: { ...bounced },
    normal: { ...hit.normal },
  });
}

function flyGrenade(game, grenade, dt, player, motion) {
  if (grenade.state === 'resting') return;
  const cfg = THROWABLES.handGrenade;
  if (outsideWorld(grenade.position)) {
    const position = { ...grenade.position };
    removeThrowable(game, grenade);
    game.events.push({
      type: 'throwable_removed', tick: game.tick, id: grenade.id, reason: 'world_exit', position,
    });
    return;
  }
  let left = dt;
  for (let n = 0; n < 4 && left > 1e-10; n++) {
    const chord = ballisticChord(grenade.position, grenade.velocity, left, cfg.gravity);
    const grace = game.tick < grenade.graceUntilTick;
    const hit = sweepGrenade(grenade.position, chord.position, cfg.radius, game, player, motion, grace);
    if (hit) {
      const incoming = {
        x: grenade.velocity.x + (chord.velocity.x - grenade.velocity.x) * hit.t,
        y: grenade.velocity.y + (chord.velocity.y - grenade.velocity.y) * hit.t,
        z: grenade.velocity.z + (chord.velocity.z - grenade.velocity.z) * hit.t,
      };
      const colliderVelocity = hit.kind === 'player' ? player.velocity : null;
      const bounced = bounceVelocity(incoming, hit.normal, cfg.restitution, cfg.tangentRetention, colliderVelocity);
      grenade.position = lerp(grenade.position, chord.position, hit.t);
      noteBounce(game, grenade, hit, incoming, bounced);
      const support = (hit.normal?.y || 0) >= SUPPORT_DOT && hit.kind !== 'player' && hit.kind !== 'target';
      const restPosition = add(hit.point, scale(hit.normal, cfg.radius));
      if (support && (length(bounced) < REST_SPEED || trappedByOwner(player, grenade, restPosition))) {
        grenade.state = 'resting';
        grenade.supportNormal = { ...hit.normal };
        grenade.velocity = { x: 0, y: 0, z: 0 };
        grenade.position = restPosition;
        return;
      }
      grenade.state = 'flight';
      grenade.supportNormal = null;
      grenade.velocity = bounced;
      grenade.position = add(grenade.position, scale(hit.normal, 0.002));
      left *= (1 - Math.min(hit.t, 0.999999));
      continue;
    }
    if (outsideWorld(chord.position)) {
      const position = { ...grenade.position };
      removeThrowable(game, grenade);
      game.events.push({
        type: 'throwable_removed', tick: game.tick, id: grenade.id, reason: 'world_exit', position,
      });
      return;
    }
    grenade.position = chord.position;
    grenade.velocity = chord.velocity;
    return;
  }
}

function detonateGrenade(game, player, grenade, motion) {
  const cfg = THROWABLES.handGrenade;
  const normal = grenade.state === 'resting' ? (grenade.supportNormal || { x: 0, y: 1, z: 0 }) : null;
  const origin = normal ? add(grenade.position, scale(normal, SURFACE_BIAS)) : { ...grenade.position };
  removeThrowable(game, grenade);
  const weapon = {
    id: 'handGrenade',
    maxDamage: cfg.maxDamage,
    blastRadius: cfg.blastRadius,
    maxImpulse: cfg.maxImpulse,
  };
  const pose = motion ? { start: motion.start, end: motion.end, t: 1 } : null;
  const blast = explodeDisc(game, player, origin, normal, pose, weapon);
  game.events.push({
    type: 'throwable_detonated',
    tick: game.tick,
    kind: 'handGrenade',
    id: grenade.id,
    explosionId: blast.explosionId,
    causeExplosionId: null,
    position: { ...origin },
  });
}

/** Fly every live hand grenade, then detonate fuses that land on this tick. */
export function advanceHandGrenades(game, player, dt, motion = null) {
  if (!game.throwables || game.throwables.length === 0) return;
  if (game.phase === 'complete' || game.phase === 'failed') return;
  const flying = game.throwables
    .filter((item) => item.kind === 'handGrenade' && !item.destroyed)
    .sort((a, b) => a.id - b.id);
  for (const grenade of flying) flyGrenade(game, grenade, dt, player, motion);
  const due = game.throwables
    .filter((item) => item.kind === 'handGrenade' && !item.destroyed && item.fuseTick === game.tick)
    .sort((a, b) => a.id - b.id);
  for (const grenade of due) detonateGrenade(game, player, grenade, motion);
}
