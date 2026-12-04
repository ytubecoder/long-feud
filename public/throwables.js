/**
 * Hand grenades, proximity mines, marker beacons and blast point-targets.
 * Detonations enter the explosion queue; direct explodeDisc callers stay immediate.
 */
import { WORLD_SIZE } from './terrain.js';
import {
  SURFACE_BIAS, SUPPORT_DOT, REST_SPEED, SUITS, THROWABLES,
} from './weapons.js';
import { ensureHandState } from './loadouts.js';
import {
  aimFromAngles, ballisticChord, bounceVelocity, cameraRight, enqueueExplosion, segmentHitsStaticWorld, sweepProjectile,
} from './combat.js';

const HALF = WORLD_SIZE / 2;
const BOUNCE_SPEED = 2; // m/s. Below this, no bounce notice.
const BOUNCE_GAP = 12; // ticks. At most one notice per object in this window.

const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const scale = (a, s) => ({ x: a.x * s, y: a.y * s, z: a.z * s });
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const length = (a) => Math.hypot(a.x, a.y, a.z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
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

/** Which hand item a charge belongs to. A charge without `item` is a grenade. */
function chargeItem(charge) {
  return charge?.item === 'mine' ? 'mine' : 'handGrenade';
}

/** Tribes 1 throw strength: 0.3 + 0.7·t over a 1 s hold. Shared by grenade and mine. */
export function throwStrength(heldTicks) {
  const cfg = THROWABLES.handGrenade;
  const k = Math.min(Math.max(0, heldTicks), cfg.chargeTicks);
  return cfg.strengthMin + (cfg.strengthMax - cfg.strengthMin) * (k / cfg.chargeTicks);
}

/**
 * Tribes 1 throw: view pitch lofted upward by `loft`·cos(pitch) radians, at
 * `maxLaunchSpeed`·strength, plus the thrower's velocity × `inheritance`.
 */
export function throwVelocity(cfg, strength, yaw, pitch, carrier) {
  const lofted = Math.min(Math.PI / 2, pitch + cfg.loft * Math.cos(pitch));
  const u = aimFromAngles(yaw, lofted);
  const speed = cfg.maxLaunchSpeed * strength;
  const v = carrier || { x: 0, y: 0, z: 0 };
  return {
    x: speed * u.x + v.x * cfg.inheritance,
    y: speed * u.y + v.y * cfg.inheritance,
    z: speed * u.z + v.z * cfg.inheritance,
  };
}

/** Charge dropped without a throw. Safe to call when nothing is charging. */
export function cancelHandCharge(game, player, reason) {
  if (!player?.throwCharge) return false;
  const item = chargeItem(player.throwCharge);
  player.throwCharge = null;
  player.throwLatch = false;
  player.mineLatch = false;
  if (game) {
    game.events = game.events || [];
    game.events.push({
      type: 'hand_grenade_charge_canceled', tick: game.tick || 0, reason, item,
    });
  }
  return true;
}

function rejectThrow(game, player, reason, item = 'handGrenade') {
  const notices = player.rejectNoticeTick || (player.rejectNoticeTick = {});
  const last = notices[reason];
  const gap = THROWABLES.shared.rejectionIntervalTicks;
  if (Number.isFinite(last) && game.tick - last < gap) return;
  notices[reason] = game.tick;
  game.events.push({
    type: 'throw_rejected', tick: game.tick, item, reason,
  });
}

/**
 * Earliest terrain, box solid, horizontal floor, target or capsule hit.
 * `ownerGrace` skips the thrower's capsule. Infinite planes are not solids.
 */
function sweepGrenade(a, b, radius, game, player, motion, ownerGrace) {
  return sweepProjectile(a, b, radius, {
    targets: game.targets || [],
    player,
    playerMotion: motion,
    ownerGrace,
    solids: game.solids || [],
  });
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
  const strength = throwStrength(game.tick - startTick);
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
  const velocity = throwVelocity(cfg, strength, input.yaw || 0, input.pitch || 0, player.velocity);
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
  const mineCharging = chargeItem(player.throwCharge) === 'mine' && Boolean(player.throwCharge);
  if (pressed && mineCharging) rejectThrow(game, player, 'busy_throwing');
  if ((pressed || held) && !player.throwLatch && !player.throwCharge && game.tick >= ready) {
    if (!(player.hand.handGrenade > 0)) {
      if (pressed) rejectThrow(game, player, 'none_carried');
    } else {
      player.throwCharge = { startTick: game.tick, item: 'handGrenade' };
      player.throwLatch = true;
      game.events.push({
        type: 'hand_grenade_charge_started', tick: game.tick, startTick: game.tick,
      });
    }
  }
  const grenadeCharge = player.throwCharge && !mineCharging;
  if (released && grenadeCharge) {
    const startTick = player.throwCharge.startTick;
    player.throwCharge = null;
    commitHandGrenade(game, player, input, eyeHeight, startTick);
  } else if (grenadeCharge && !held && !released) {
    cancelHandCharge(game, player, 'cleared');
  }
  if (!held) player.throwLatch = false;
}

function removeThrowable(game, body) {
  const index = game.throwables.indexOf(body);
  if (index >= 0) game.throwables.splice(index, 1);
}

function exitWorld(game, body) {
  const position = { ...body.position };
  removeThrowable(game, body);
  if (body.kind === 'mine') {
    game.events.push({
      type: 'mine_fizzled', tick: game.tick, id: body.id, reason: 'world_exit', position,
    });
    return;
  }
  game.events.push({
    type: 'throwable_removed', tick: game.tick, id: body.id, reason: 'world_exit', position,
  });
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

function flyBody(game, body, cfg, dt, player, motion) {
  if (body.state === 'resting' || body.state === 'settling' || body.state === 'armed') return;
  const supportDot = cfg.supportDot ?? SUPPORT_DOT;
  const restSpeed = cfg.restSpeed ?? REST_SPEED;
  if (outsideWorld(body.position)) {
    exitWorld(game, body);
    return;
  }
  let left = dt;
  for (let n = 0; n < 4 && left > 1e-10; n++) {
    const chord = ballisticChord(body.position, body.velocity, left, cfg.gravity);
    const grace = game.tick < body.graceUntilTick;
    const hit = sweepGrenade(body.position, chord.position, cfg.radius, game, player, motion, grace);
    if (hit) {
      const incoming = {
        x: body.velocity.x + (chord.velocity.x - body.velocity.x) * hit.t,
        y: body.velocity.y + (chord.velocity.y - body.velocity.y) * hit.t,
        z: body.velocity.z + (chord.velocity.z - body.velocity.z) * hit.t,
      };
      const colliderVelocity = hit.kind === 'player' ? player.velocity : null;
      const bounced = bounceVelocity(incoming, hit.normal, cfg.restitution, cfg.tangentRetention, colliderVelocity);
      body.position = lerp(body.position, chord.position, hit.t);
      noteBounce(game, body, hit, incoming, bounced);
      const support = (hit.normal?.y || 0) >= supportDot && hit.kind !== 'player' && hit.kind !== 'target';
      if (support && length(bounced) < restSpeed) {
        body.state = 'resting';
        body.supportNormal = { ...hit.normal };
        body.velocity = { x: 0, y: 0, z: 0 };
        // Terrain reports the sphere centre. A floor or a box reports the surface,
        // one radius below that centre.
        const sunk = length({
          x: body.position.x - hit.point.x,
          y: body.position.y - hit.point.y,
          z: body.position.z - hit.point.z,
        });
        body.position = sunk > cfg.radius * 0.5
          ? add(hit.point, scale(hit.normal, cfg.radius))
          : { ...body.position };
        return;
      }
      body.state = body.kind === 'mine' ? 'thrown' : 'flight';
      body.supportNormal = null;
      body.velocity = bounced;
      body.position = add(body.position, scale(hit.normal, 0.002));
      left *= (1 - Math.min(hit.t, 0.999999));
      continue;
    }
    if (outsideWorld(chord.position)) {
      exitWorld(game, body);
      return;
    }
    body.position = chord.position;
    body.velocity = chord.velocity;
    return;
  }
}

function detonateGrenade(game, grenade, motion) {
  const cfg = THROWABLES.handGrenade;
  const normal = grenade.state === 'resting' ? (grenade.supportNormal || { x: 0, y: 1, z: 0 }) : null;
  const origin = normal ? add(grenade.position, scale(normal, SURFACE_BIAS)) : { ...grenade.position };
  removeThrowable(game, grenade);
  const pose = motion ? { start: { ...motion.start }, end: { ...motion.end }, t: 1 } : null;
  enqueueExplosion(game, {
    sourceId: grenade.id,
    sourceKind: 'handGrenade',
    ownerId: grenade.ownerId,
    teamId: grenade.teamId,
    origin,
    normal,
    maxDamage: cfg.maxDamage,
    radius: cfg.blastRadius,
    maxImpulse: cfg.maxImpulse,
    causeExplosionId: null,
    timeOfImpact: 1,
    motion: pose,
  });
}

function liveMines(game) {
  return (game.throwables || []).filter((item) => item.kind === 'mine' && !item.destroyed);
}

function fizzleMine(game, mine, reason) {
  const position = { ...mine.position };
  mine.destroyed = true;
  removeThrowable(game, mine);
  game.events.push({
    type: 'mine_fizzled', tick: game.tick, id: mine.id, reason, position,
  });
}

function tryArmMine(game, mine) {
  mine.state = 'armed';
  mine.velocity = { x: 0, y: 0, z: 0 };
  game.events.push({
    type: 'mine_armed', tick: game.tick, id: mine.id, position: { ...mine.position },
  });
}

function advanceMine(game, mine, dt, player, motion) {
  if (mine.destroyed) return;
  const cfg = THROWABLES.mine;
  if (mine.state === 'armed') {
    mine.velocity = { x: 0, y: 0, z: 0 };
    return;
  }
  const speed = length(mine.velocity || { x: 0, y: 0, z: 0 });
  const bump = mine.state === 'settling' && speed >= cfg.restSpeed;
  if (mine.state === 'settling' && !bump) {
    mine.velocity = { x: 0, y: 0, z: 0 };
    mine.settleTicks = (mine.settleTicks || 0) + 1;
    if (mine.settleTicks >= cfg.settleTicks) tryArmMine(game, mine);
  } else {
    if (bump) {
      mine.settleTicks = 0;
      mine.state = 'thrown';
    }
    flyBody(game, mine, cfg, dt, player, motion);
    if (!game.throwables.includes(mine) || mine.destroyed) return;
    if (mine.state === 'resting') {
      mine.state = 'settling';
      if (bump) mine.settleTicks = 0;
      else {
        mine.settleTicks = (mine.settleTicks || 0) + 1;
        if (mine.settleTicks >= cfg.settleTicks) tryArmMine(game, mine);
      }
    } else if (mine.state !== 'armed') {
      mine.settleTicks = 0;
      mine.state = 'thrown';
    }
  }
}

function actorIdOf(actor, player) {
  if (actor.id) return actor.id;
  if (actor === player) return player.id || 'player';
  return null;
}

function capsuleQuery(origin, actor) {
  const suit = SUITS[actor.armourId] || SUITS.light;
  const feet = actor.position;
  const a = { x: feet.x, y: feet.y + suit.capsuleRadius, z: feet.z };
  const b = { x: feet.x, y: feet.y + suit.capsuleHeight - suit.capsuleRadius, z: feet.z };
  const ab = sub(b, a);
  const len2 = dot(ab, ab);
  const t = len2 > 1e-12 ? clamp(dot(sub(origin, a), ab) / len2, 0, 1) : 0;
  const q = {
    x: a.x + ab.x * t, y: a.y + ab.y * t, z: a.z + ab.z * t,
  };
  return { q, surface: Math.max(0, length(sub(origin, q)) - suit.capsuleRadius) };
}

function triggerActors(game, player) {
  const list = [];
  if (player && player.alive !== false && player.hp > 0) list.push(player);
  for (const actor of game.actors || []) {
    if (!actor || actor === player || actor.alive === false || !(actor.hp > 0)) continue;
    if (actorIdOf(actor, player) === (player?.id || 'player')) continue;
    list.push(actor);
  }
  return list;
}

/**
 * Armed mines that any player is touching at the end of movement: the owner and
 * friendlies too, as in Tribes 1 (no team check). Another mine within
 * `mineTouchRadius` also sets an armed mine off. Enqueued at TOI 1 during resolve.
 */
function collectMineTriggers(game, player) {
  const pending = [];
  const cfg = THROWABLES.mine;
  const mines = liveMines(game)
    .filter((mine) => mine.state === 'armed')
    .sort((a, b) => a.id - b.id);
  const actors = triggerActors(game, player);
  for (const mine of mines) {
    const normal = mine.supportNormal || { x: 0, y: 1, z: 0 };
    const from = add(mine.position, scale(normal, 0.05));
    const touching = (game.throwables || []).find((other) => (
      other !== mine && other.kind === 'mine' && !other.destroyed && !other._explosionQueued
      && length(sub(other.position, mine.position)) <= cfg.mineTouchRadius
    ));
    if (touching) {
      pending.push({ mine, actorId: null, mineId: touching.id });
      continue;
    }
    for (const actor of actors) {
      const { q, surface } = capsuleQuery(mine.position, actor);
      if (surface > cfg.triggerRadius) continue;
      if (segmentHitsStaticWorld(game, from, q)) continue;
      pending.push({ mine, actorId: actorIdOf(actor, player) });
      break;
    }
  }
  game._pendingTriggers = pending;
}

/**
 * Release one mine from the tick-start pose. Rejection consumes nothing.
 * A fourth live mine of one owner removes that owner's oldest quietly.
 */
function commitMine(game, player, input, eyeHeight, startTick) {
  const cfg = THROWABLES.mine;
  const ownerId = player.id || 'player';
  if (!(player.hand.mine > 0)) {
    rejectThrow(game, player, 'none_carried', 'mine');
    return;
  }
  const live = liveMines(game);
  const own = live.filter((item) => item.ownerId === ownerId).sort((a, b) => a.id - b.id);
  const replacing = own.length >= cfg.livePerOwner ? own[0] : null;
  if (!replacing && live.length >= cfg.liveWorld) {
    rejectThrow(game, player, 'world_cap', 'mine');
    return;
  }
  const hand = THROWABLES.handGrenade;
  const aim = aimFromAngles(input.yaw || 0, input.pitch || 0);
  const right = cameraRight(input.yaw || 0);
  const eye = {
    x: player.position.x,
    y: player.position.y + eyeHeight,
    z: player.position.z,
  };
  const origin = {
    x: eye.x + aim.x * hand.originForward - right.x * hand.originRight,
    y: eye.y + aim.y * hand.originForward - right.y * hand.originRight - hand.originDown,
    z: eye.z + aim.z * hand.originForward - right.z * hand.originRight,
  };
  // Any obstruction rejects. A mine pinned in geometry is unreadable.
  if (sweepGrenade(eye, origin, cfg.radius, game, player, null, true)) {
    rejectThrow(game, player, 'blocked', 'mine');
    return;
  }
  if (replacing) fizzleMine(game, replacing, 'replaced');
  const strength = throwStrength(game.tick - startTick);
  const velocity = throwVelocity(cfg, strength, input.yaw || 0, input.pitch || 0, player.velocity);
  player.hand.mine -= 1;
  player.throwReadyTick = game.tick + THROWABLES.shared.throwLockTicks;
  if (player.medkit) {
    player.medkit = null;
    game.events.push({ type: 'medkit_interrupted', tick: game.tick, reason: 'fire' });
  }
  const mine = {
    id: game.nextId++,
    kind: 'mine',
    ownerId,
    teamId: player.teamId ?? null,
    position: { ...origin },
    velocity,
    spawnTick: game.tick,
    state: 'thrown',
    settleTicks: 0,
    hp: cfg.durability,
    destroyed: false,
    supportNormal: null,
    graceUntilTick: game.tick + cfg.ownerGraceTicks,
    lastBounceTick: -BOUNCE_GAP,
  };
  game.throwables.push(mine);
  game.events.push({
    type: 'mine_thrown',
    tick: game.tick,
    id: mine.id,
    strength,
    position: { ...mine.position },
    velocity: { ...mine.velocity },
  });
}

/**
 * Mine charge, cancel and release: the same hold-to-charge rule as the hand
 * grenade (Tribes 1). Press order: busy, lock, empty pool, dead.
 */
export function resolveMineThrow(game, player, input = {}, eyeHeight = 1.7) {
  ensureHandState(player);
  if (!game.throwables) game.throwables = [];
  const pressed = Boolean(input.minePressed);
  const held = Boolean(input.mineHeld);
  const released = Boolean(input.mineReleased);
  const charging = Boolean(player.throwCharge) && chargeItem(player.throwCharge) === 'mine';
  if (pressed && !charging) {
    if (player.throwCharge) rejectThrow(game, player, 'busy_throwing', 'mine');
    else if (game.tick < (player.throwReadyTick || 0)) rejectThrow(game, player, 'not_ready', 'mine');
    else if (!(player.hand.mine > 0)) rejectThrow(game, player, 'none_carried', 'mine');
    else if (player.alive === false || game.phase === 'failed' || game.phase === 'complete') {
      rejectThrow(game, player, 'dead', 'mine');
    } else if (!player.mineLatch) {
      player.throwCharge = { startTick: game.tick, item: 'mine' };
      player.mineLatch = true;
      game.events.push({
        type: 'mine_charge_started', tick: game.tick, startTick: game.tick,
      });
    }
  }
  if (Boolean(player.throwCharge) && chargeItem(player.throwCharge) === 'mine') {
    if (released) {
      const startTick = player.throwCharge.startTick;
      player.throwCharge = null;
      commitMine(game, player, input, eyeHeight, startTick);
    } else if (!held) {
      cancelHandCharge(game, player, 'cleared');
    }
  }
  if (!held) player.mineLatch = false;
}

/** Section 2.6 point-target radii. Not on the THROWABLES record. */
const BEACON_HIT_RADIUS = 0.12;
const BEACON_HIT_LIFT = 0.25;

function beaconCentre(beacon) {
  const normal = beacon.normal || { x: 0, y: 1, z: 0 };
  return add(beacon.position, scale(normal, BEACON_HIT_LIFT));
}

function sweepSpherePoint(a, b, radius, point) {
  const ab = sub(b, a);
  const len2 = dot(ab, ab);
  const ap = sub(a, point);
  if (len2 < 1e-12) return dot(ap, ap) <= radius * radius ? 0 : null;
  const B = 2 * dot(ap, ab);
  const C = dot(ap, ap) - radius * radius;
  const disc = B * B - 4 * len2 * C;
  if (disc < 0) return null;
  const t = (-B - Math.sqrt(disc)) / (2 * len2);
  if (t >= 0 && t <= 1) return t;
  return null;
}

/** Earliest mine or beacon sphere on a projectile segment. Grenades do not call this. */
export function earliestThrowableHit(a, b, radius, game) {
  let best = null;
  const consider = (hit) => {
    if (!hit || hit.t < 0 || hit.t > 1) return;
    if (!best || hit.t < best.t - 1e-9) best = hit;
  };
  for (const mine of game.throwables || []) {
    if (mine.kind !== 'mine' || mine.destroyed) continue;
    const reach = radius + THROWABLES.mine.radius;
    const t = sweepSpherePoint(a, b, reach, mine.position);
    if (t == null) continue;
    const centre = lerp(a, b, t);
    const outward = normalise(sub(centre, mine.position)) || { x: 0, y: 1, z: 0 };
    consider({
      t, kind: 'mine', bodyKind: 'mine', bodyId: mine.id,
      normal: outward, point: add(mine.position, scale(outward, THROWABLES.mine.radius)),
    });
  }
  for (const beacon of game.beacons || []) {
    if (beacon.destroyed) continue;
    const centre = beaconCentre(beacon);
    const t = sweepSpherePoint(a, b, radius + BEACON_HIT_RADIUS, centre);
    if (t == null) continue;
    const at = lerp(a, b, t);
    const outward = normalise(sub(at, centre)) || { x: 0, y: 1, z: 0 };
    consider({
      t, kind: 'beacon', bodyKind: 'beacon', bodyId: beacon.id,
      normal: outward, point: add(centre, scale(outward, BEACON_HIT_RADIUS)),
    });
  }
  return best;
}

function pointPolicy(explosion, item) {
  if (item.ownerId != null && item.ownerId === explosion.ownerId) return 'owner';
  if (explosion.teamId && item.teamId && explosion.teamId === item.teamId) return 'friendly';
  return 'hostile';
}

/**
 * Mine explosion origin is the mine centre. The chain formula needs
 * |origin − neighbour| to be the centre separation, with no surface bias.
 */
export function queueMineExplosion(game, mine, options = {}) {
  if (!mine || mine._explosionQueued) return null;
  mine.destroyed = true;
  mine._explosionQueued = true;
  const cfg = THROWABLES.mine;
  const entry = enqueueExplosion(game, {
    sourceId: mine.id,
    sourceKind: 'mine',
    ownerId: mine.ownerId,
    teamId: mine.teamId,
    origin: { x: mine.position.x, y: mine.position.y, z: mine.position.z },
    normal: mine.supportNormal ? { ...mine.supportNormal } : { x: 0, y: 1, z: 0 },
    maxDamage: cfg.maxDamage,
    radius: cfg.blastRadius,
    maxImpulse: cfg.maxImpulse,
    causeExplosionId: options.causeExplosionId ?? null,
    timeOfImpact: options.timeOfImpact ?? 1,
    motion: options.motion || null,
  });
  if (options.place === 'toi' && game._queueInsert) game._queueInsert(entry, 'toi');
  const index = (game.throwables || []).indexOf(mine);
  if (index >= 0) game.throwables.splice(index, 1);
  if (options.actorId != null) {
    game.events.push({
      type: 'mine_triggered',
      tick: game.tick,
      mineId: mine.id,
      actorId: options.actorId,
      position: { ...entry.origin },
    });
  }
  return entry;
}

export function destroyBeacon(game, beacon, cause = null) {
  if (!beacon || beacon.destroyed) return;
  beacon.destroyed = true;
  if (beacon.hp > 0) beacon.hp = 0;
  const index = (game.beacons || []).indexOf(beacon);
  if (index >= 0) game.beacons.splice(index, 1);
  game.events.push({
    type: 'beacon_destroyed',
    tick: game.tick,
    id: beacon.id,
    position: { ...beacon.position },
    causeExplosionId: cause?.id ?? null,
  });
}

/** Mines and beacons after the actor blast. Chains append; bullet kills pass place 'toi'. */
export function applyBlastPointTargets(game, explosion) {
  const radius = explosion.radius;
  if (!(radius > 0)) return;
  const bodies = [];
  for (const item of game.throwables || []) {
    if (item.kind === 'mine' && !item.destroyed && !item._explosionQueued) {
      bodies.push({ kind: 'mine', item, c: item.position, r: THROWABLES.mine.radius });
    }
  }
  for (const beacon of game.beacons || []) {
    if (!beacon.destroyed) bodies.push({ kind: 'beacon', item: beacon, c: beaconCentre(beacon), r: BEACON_HIT_RADIUS });
  }
  for (const body of bodies) {
    if (body.item.id === explosion.sourceId && explosion.sourceKind === body.kind) continue;
    const d = Math.max(0, length(sub(explosion.origin, body.c)) - body.r);
    const f = clamp(1 - d / radius, 0, 1);
    if (!(f > 0)) continue;
    const blocked = segmentHitsStaticWorld(game, explosion.origin, body.c);
    const coverage = blocked ? 0 : 1;
    let damage = explosion.maxDamage * f * coverage;
    // Tribes 1: any explosion that reaches a mine sets it off, whoever owns it.
    if (body.kind === 'mine') damage = coverage > 0 ? Math.max(damage, body.item.hp) : 0;
    else if (pointPolicy(explosion, body.item) === 'friendly') damage = 0;
    if (!(damage > 0)) continue;
    body.item.hp -= damage;
    if (body.item.hp <= 0) {
      if (body.kind === 'mine') {
        queueMineExplosion(game, body.item, {
          causeExplosionId: explosion.id,
          timeOfImpact: explosion.timeOfImpact,
          motion: explosion.motion || null,
        });
      } else {
        destroyBeacon(game, body.item, explosion);
      }
    }
  }
}

/** Chaingun impact on a mine or beacon. A killing mine shot is a primary, not a chain. */
export function applyThrowableChip(game, chip) {
  const list = chip.targetKind === 'beacon' ? (game.beacons || []) : (game.throwables || []);
  const body = list.find((item) => item.id === chip.targetId && !item.destroyed && !item._explosionQueued);
  if (!body) return null;
  // Mines take direct hits from anyone (Tribes 1 had no team check). Beacons keep team policy.
  const policy = body.kind === 'mine' ? 'hostile' : pointPolicy(chip, body);
  const damage = policy === 'friendly' ? 0 : chip.damage;
  if (!(damage > 0)) return null;
  body.hp -= damage;
  if (body.hp > 0) return null;
  if (chip.targetKind === 'beacon' || body.kind === 'beacon') {
    destroyBeacon(game, body, null);
    return null;
  }
  return queueMineExplosion(game, body, {
    causeExplosionId: null,
    timeOfImpact: chip.timeOfImpact,
    place: 'toi',
    motion: chip.motion || null,
  });
}

function rejectPlacement(game, player, reason) {
  const notices = player.rejectNoticeTick || (player.rejectNoticeTick = {});
  const last = notices[reason];
  const gap = THROWABLES.shared.rejectionIntervalTicks;
  if (Number.isFinite(last) && game.tick - last < gap) return;
  notices[reason] = game.tick;
  game.events.push({ type: 'placement_rejected', tick: game.tick, item: 'beacon', reason });
}

/** Ray from the eye. Terrain, boxes and floors only; capsules are not a surface. */
function castBeaconRay(game, eye, aim) {
  const end = add(eye, scale(aim, THROWABLES.beacon.rayLength));
  const best = sweepProjectile(eye, end, 0, { targets: [], solids: game.solids || [] });
  if (!best || !(best.t > 1e-8) || best.t > 1 || !best.normal) return null;
  if (!best.point) best.point = lerp(eye, end, best.t);
  return best;
}

function beaconTargetPoint(beacon) {
  const normal = beacon.normal || { x: 0, y: 1, z: 0 };
  return add(beacon.position, scale(normal, THROWABLES.beacon.targetLift));
}

/**
 * Clearance is strict: exactly 1.0 m from a beacon or mine, and exactly 0.3 m
 * from a capsule, is allowed. The placing actor's own capsule is not a crowd,
 * so a beacon can sit at their feet.
 */
function beaconCrowded(game, player, position) {
  const cfg = THROWABLES.beacon;
  for (const beacon of game.beacons || []) {
    if (beacon.destroyed) continue;
    if (length(sub(beacon.position, position)) < cfg.clearanceBeacon) return true;
  }
  for (const mine of game.throwables || []) {
    if (mine.kind !== 'mine' || mine.destroyed) continue;
    if (length(sub(mine.position, position)) < cfg.clearanceBeacon) return true;
  }
  for (const body of game.actors || []) {
    if (!body || body === player || body.alive === false || !(body.hp > 0)) continue;
    if (capsuleQuery(position, body).surface < cfg.clearanceCapsule) return true;
  }
  return false;
}

/** Team target points for live beacons. `point` is `position + 0.30·n`. */
export function getTeamTargetPoints(game, teamId) {
  return (game.beacons || [])
    .filter((beacon) => !beacon.destroyed && beacon.teamId === teamId)
    .sort((a, b) => a.id - b.id)
    .map((beacon) => ({
      id: beacon.id,
      kind: 'beacon',
      ownerId: beacon.ownerId,
      teamId: beacon.teamId,
      point: beaconTargetPoint(beacon),
    }));
}

/**
 * Place one beacon from the tick-start pose. Not a firing action.
 * Order: dead, empty pool, no surface, too steep, crowded, owner cap, world cap.
 */
export function resolveBeaconPlacement(game, player, input = {}, eyeHeight = 1.7) {
  if (!input.beaconPressed) return;
  ensureHandState(player);
  if (!game.beacons) game.beacons = [];
  const cfg = THROWABLES.beacon;
  const ownerId = player.id || 'player';
  if (player.alive === false || game.phase === 'failed' || game.phase === 'complete') {
    rejectPlacement(game, player, 'dead');
    return;
  }
  if (!(player.hand.beacon > 0)) {
    rejectPlacement(game, player, 'none_carried');
    return;
  }
  const aim = aimFromAngles(input.yaw || 0, input.pitch || 0);
  const eye = {
    x: player.position.x,
    y: player.position.y + eyeHeight,
    z: player.position.z,
  };
  const hit = castBeaconRay(game, eye, aim);
  if (!hit) {
    rejectPlacement(game, player, 'no_surface');
    return;
  }
  const normal = normalise(hit.normal) || { x: 0, y: 1, z: 0 };
  if (normal.y < cfg.supportDot) {
    rejectPlacement(game, player, 'too_steep');
    return;
  }
  const position = add(hit.point, scale(normal, SURFACE_BIAS));
  if (beaconCrowded(game, player, position)) {
    rejectPlacement(game, player, 'crowded');
    return;
  }
  const live = (game.beacons || []).filter((beacon) => !beacon.destroyed);
  if (live.filter((beacon) => beacon.ownerId === ownerId).length >= cfg.deployedPerOwner) {
    rejectPlacement(game, player, 'owner_cap');
    return;
  }
  if (live.length >= cfg.deployedWorld) {
    rejectPlacement(game, player, 'world_cap');
    return;
  }
  player.hand.beacon -= 1;
  const beacon = {
    id: game.nextId++,
    ownerId,
    teamId: player.teamId ?? null,
    position,
    normal,
    hp: cfg.durability,
    placedTick: game.tick,
    expireTick: game.tick + cfg.expiryTicks,
    destroyed: false,
  };
  game.beacons.push(beacon);
  game.events.push({
    type: 'beacon_placed',
    tick: game.tick,
    id: beacon.id,
    position: { ...beacon.position },
    normal: { ...beacon.normal },
  });
}

const REMOVAL_COS = Math.cos(10 * Math.PI / 180);

/**
 * Remove the nearest aimed own beacon. The caller sets `beaconRemovePressed`
 * only when the actor's feet are outside every friendly service volume.
 */
export function resolveBeaconRemoval(game, player, input = {}, eyeHeight = 1.7) {
  if (!input.beaconRemovePressed) return;
  if (!player || player.alive === false || game.phase === 'failed' || game.phase === 'complete') return;
  const aim = aimFromAngles(input.yaw || 0, input.pitch || 0);
  const eye = {
    x: player.position.x,
    y: player.position.y + eyeHeight,
    z: player.position.z,
  };
  const ownerId = player.id || 'player';
  const reach = THROWABLES.beacon.removalReach;
  let best = null;
  let bestDist = Infinity;
  for (const beacon of game.beacons || []) {
    if (!beacon || beacon.destroyed || beacon.ownerId !== ownerId) continue;
    const point = beaconTargetPoint(beacon);
    const delta = sub(point, eye);
    const dist = length(delta);
    if (!(dist > 1e-8) || dist > reach) continue;
    if (dot(scale(delta, 1 / dist), aim) + 1e-12 < REMOVAL_COS) continue;
    if (segmentHitsStaticWorld(game, eye, point)) continue;
    if (dist < bestDist) {
      best = beacon;
      bestDist = dist;
    }
  }
  if (!best) return;
  best.destroyed = true;
  best.hp = 0;
  const index = game.beacons.indexOf(best);
  if (index >= 0) game.beacons.splice(index, 1);
  game.events.push({
    type: 'beacon_removed',
    tick: game.tick,
    id: best.id,
    position: { ...best.position },
  });
}

function expireBeacons(game) {
  if (!game.beacons) return;
  for (const beacon of [...game.beacons]) {
    if (!beacon || beacon.destroyed || game.tick < beacon.expireTick) continue;
    beacon.destroyed = true;
    const index = game.beacons.indexOf(beacon);
    if (index >= 0) game.beacons.splice(index, 1);
    game.events.push({
      type: 'beacon_expired',
      tick: game.tick,
      id: beacon.id,
      position: { ...beacon.position },
    });
  }
}

/** Fly throwables, arm or fizzle mines, expire beacons, and collect fuse and trigger primaries. */
export function advanceThrowables(game, player, dt, motion = null) {
  if (game.phase === 'complete' || game.phase === 'failed') return;
  if (!game.throwables) game.throwables = [];
  const bodies = game.throwables.filter((item) => !item.destroyed).sort((a, b) => a.id - b.id);
  for (const body of bodies) {
    if (!game.throwables.includes(body) || body.destroyed) continue;
    if (body.kind === 'mine') advanceMine(game, body, dt, player, motion);
    else if (body.kind === 'handGrenade') flyBody(game, body, THROWABLES.handGrenade, dt, player, motion);
  }
  const due = game.throwables
    .filter((item) => item.kind === 'handGrenade' && !item.destroyed && item.fuseTick === game.tick)
    .sort((a, b) => a.id - b.id);
  for (const grenade of due) detonateGrenade(game, grenade, motion);
  expireBeacons(game);
  collectMineTriggers(game, player);
}

/** Fly every live hand grenade, then detonate fuses that land on this tick. */
export function advanceHandGrenades(game, player, dt, motion = null) {
  advanceThrowables(game, player, dt, motion);
}
