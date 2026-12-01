/**
 * Laser finder simulation and the ballistic helper.
 * The helper is presentation math: solving it never writes hit points,
 * energy, or cooldowns. The finder does. Its designation is one team
 * target point the helper can select.
 */
import { aimFromAngles, cameraRight, capsuleOf, sweepProjectile, traceProjectilePath } from './combat.js';
import { registerToolConsumer } from './resources.js';
import { ensureHandState } from './loadouts.js';
import { FINDER, MUZZLE, SUITS, THROWABLES, WEAPONS } from './weapons.js';

/** Simulation steps per second. Samples and the path trace both use this. */
export const BALLISTIC_HZ = 120;

/** Helper solutions are recomputed at 10 Hz, and at once when the target or item changes. */
export const HELPER_RECOMPUTE_TICKS = 12;

/** Team target points farther than this from the eye are not solved (m). */
export const TARGET_SEARCH_RANGE = 1000;

/** HUD labels from the helper state table. */
export const HELPER_TEXT = Object.freeze({
  out_of_range: 'Out of range',
  blocked: 'Blocked',
  unarmed: 'Unarmed — will bounce',
  clear: 'Clear',
});

/** Shown when the primary point disappears. Not one of the four solution states. */
export const TARGET_LOST_TEXT = 'Target lost';

const ZERO = Object.freeze({ x: 0, y: 0, z: 0 });
const DEFAULT_GRAVITY = Object.freeze({ x: 0, y: -20, z: 0 });
const HELPER_ITEMS = new Set(['grenade', 'mortar']);

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** Positive downward acceleration, or a gravity vector, becomes G with y negative. */
function asGravityVector(gravity) {
  if (typeof gravity === 'number') return { x: 0, y: -gravity, z: 0 };
  if (gravity && typeof gravity.y === 'number') {
    return { x: gravity.x || 0, y: gravity.y, z: gravity.z || 0 };
  }
  return { x: DEFAULT_GRAVITY.x, y: DEFAULT_GRAVITY.y, z: DEFAULT_GRAVITY.z };
}

/**
 * Core muzzle: eye + 0.45 m along aim, 0.16 m camera-right, 0.15 m world-down.
 * Yaw and pitch are radians, the same convention as aimFromAngles.
 */
export function muzzleFromAim(eye, yaw = 0, pitch = 0) {
  const aim = aimFromAngles(yaw, pitch);
  const right = cameraRight(yaw);
  return {
    x: eye.x + aim.x * MUZZLE.forward + right.x * MUZZLE.right,
    y: eye.y + aim.y * MUZZLE.forward + right.y * MUZZLE.right - MUZZLE.down,
    z: eye.z + aim.z * MUZZLE.forward + right.z * MUZZLE.right,
  };
}

function compareStableId(a, b) {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  const as = String(a);
  const bs = String(b);
  if (as < bs) return -1;
  if (as > bs) return 1;
  return 0;
}

/**
 * Smallest angle between aim and (point − eye) wins. Points beyond
 * TARGET_SEARCH_RANGE are listed but not eligible. An equal angle
 * resolves to the lower stable id.
 */
export function selectPrimaryTarget({ eye, aim, points = [], maxRange = TARGET_SEARCH_RANGE } = {}) {
  const aimLength = Math.hypot(aim?.x || 0, aim?.y || 0, aim?.z || 0);
  const ranked = [];
  const far = [];
  for (const entry of points) {
    const point = entry?.point;
    if (!point) continue;
    const offset = { x: point.x - eye.x, y: point.y - eye.y, z: point.z - eye.z };
    const span = Math.hypot(offset.x, offset.y, offset.z);
    const row = {
      id: entry.id,
      point: { x: point.x, y: point.y, z: point.z },
      kind: entry.kind ?? null,
      moving: entry.moving === true || entry.kind === 'actor',
      distance: span,
    };
    if (!(span > 1e-8) || span > maxRange || !(aimLength > 0)) {
      far.push(row);
      continue;
    }
    const cosine = (aim.x * offset.x + aim.y * offset.y + aim.z * offset.z) / (aimLength * span);
    row.angle = Math.acos(Math.max(-1, Math.min(1, cosine)));
    ranked.push(row);
  }
  ranked.sort((a, b) => {
    const gap = a.angle - b.angle;
    if (Math.abs(gap) > 1e-12) return gap;
    return compareStableId(a.id, b.id);
  });
  return { primary: ranked[0] || null, ranked, far };
}

function blankSolution(state) {
  return {
    state,
    text: HELPER_TEXT[state],
    t: null,
    yaw: null,
    pitch: null,
    direction: null,
    contactPoint: null,
    contactTick: null,
  };
}

function aimOfRoot(t, residual, speed) {
  const scale = speed * t;
  const direction = {
    x: residual.x / scale,
    y: residual.y / scale,
    z: residual.z / scale,
  };
  // Negating an exact zero yields -0, and some engines map atan2(±1, -0)
  // to ±π. Coerce that zero so a pure ±X aim round-trips through aimFromAngles.
  const yaw = Math.atan2(-direction.x, -direction.z || 0);
  const pitch = Math.asin(Math.max(-1, Math.min(1, direction.y)));
  return { t, yaw, pitch, direction };
}

/**
 * Roots of |R(t)| = s·t on the fixed 1/120 s grid.
 * R(t) = T − M − w·t − ½·G·t². A sign change between samples is bisected
 * 48 times or until the bracket is narrower than 1e-7 s.
 * `low` is the smallest root and `high` the largest. One root fills both.
 * A tangent root that never changes sign inside a sample is missed; callers
 * treat that as out of range.
 */
export function solveBallistic({
  muzzle,
  target,
  speed,
  inherited = ZERO,
  gravity = DEFAULT_GRAVITY,
  lifetime = 10,
} = {}) {
  const none = { low: null, high: null };
  if (!muzzle || !target || !(speed > 0) || !(lifetime > 0)) return none;
  const G = asGravityVector(gravity);
  const w = inherited || ZERO;
  const residualAt = (t) => {
    const half = 0.5 * t * t;
    return {
      x: target.x - muzzle.x - w.x * t - G.x * half,
      y: target.y - muzzle.y - w.y * t - G.y * half,
      z: target.z - muzzle.z - w.z * t - G.z * half,
    };
  };
  const f = (t) => {
    const R = residualAt(t);
    return R.x * R.x + R.y * R.y + R.z * R.z - speed * speed * t * t;
  };
  const samples = Math.round(lifetime * BALLISTIC_HZ);
  const roots = [];
  let previousT = 1 / BALLISTIC_HZ;
  let previousF = f(previousT);
  if (previousF === 0) roots.push(previousT);
  for (let j = 2; j <= samples; j++) {
    const t = j / BALLISTIC_HZ;
    const value = f(t);
    if (value === 0) roots.push(t);
    else if (previousF * value < 0) {
      let lo = previousT;
      let hi = t;
      let fLo = previousF;
      for (let n = 0; n < 48 && hi - lo >= 1e-7; n++) {
        const mid = (lo + hi) * 0.5;
        const fMid = f(mid);
        if (fMid === 0) {
          lo = mid;
          hi = mid;
          break;
        }
        if (fLo * fMid < 0) hi = mid;
        else {
          lo = mid;
          fLo = fMid;
        }
      }
      roots.push((lo + hi) * 0.5);
    }
    previousT = t;
    previousF = value;
  }
  roots.sort((a, b) => a - b);
  const unique = [];
  for (const t of roots) {
    if (unique.length === 0 || t - unique[unique.length - 1] > 1e-5) unique.push(t);
  }
  if (unique.length === 0) return none;
  const toSolution = (t) => aimOfRoot(t, residualAt(t), speed);
  const low = toSolution(unique[0]);
  const high = toSolution(unique[unique.length - 1]);
  return { low, high };
}

function flightOf(input) {
  const weapon = input.weaponId ? WEAPONS[input.weaponId] : null;
  if (input.weaponId && !weapon) throw new Error(`unknown weapon ${input.weaponId}`);
  const speed = input.speed ?? weapon?.launchSpeed;
  const inherited = input.inherited
    ? { x: input.inherited.x, y: input.inherited.y, z: input.inherited.z }
    : scaleVelocity(input.shooterVelocity, weapon?.inheritance ?? 0);
  return {
    weapon,
    speed,
    inherited,
    gravity: asGravityVector(input.gravity ?? (weapon ? weapon.gravity : 20)),
    radius: input.radius ?? weapon?.radius ?? 0.12,
    armingDelay: input.armingDelay ?? weapon?.armingDelay ?? 1,
    lifetime: input.lifetime ?? weapon?.lifetime ?? 10,
  };
}

function scaleVelocity(velocity, scale) {
  const v = velocity || ZERO;
  return { x: v.x * scale, y: v.y * scale, z: v.z * scale };
}

/**
 * Solve twice when the launch point is an eye pose: the muzzle offset
 * depends on the aim the first solve just produced. An explicit `muzzle`
 * skips the second pass so a caller can test the solver on its own.
 */
function aimedSolutions(input, flight) {
  const solveAt = (muzzle) => solveBallistic({
    muzzle,
    target: input.target,
    speed: flight.speed,
    inherited: flight.inherited,
    gravity: flight.gravity,
    lifetime: flight.lifetime,
  });
  if (input.muzzle || !input.eye) {
    const muzzle = input.muzzle;
    return { seed: muzzle, solved: solveAt(muzzle), muzzles: { low: muzzle, high: muzzle } };
  }
  const seed = muzzleFromAim(input.eye, input.yaw || 0, input.pitch || 0);
  const first = solveAt(seed);
  const refine = (solution, slot) => {
    if (!solution) return { solution: null, muzzle: seed };
    const muzzle = muzzleFromAim(input.eye, solution.yaw, solution.pitch);
    const second = solveAt(muzzle);
    return { solution: second[slot], muzzle };
  };
  const low = refine(first.low, 'low');
  const high = refine(first.high, 'high');
  return {
    seed,
    solved: { low: low.solution, high: high.solution },
    muzzles: { low: low.muzzle, high: high.muzzle },
  };
}

function classifySolution(solution, muzzle, target, flight, world, computedTick) {
  if (!solution || !muzzle) return blankSolution('out_of_range');
  const traced = traceProjectilePath({
    position: muzzle,
    velocity: {
      x: flight.speed * solution.direction.x + flight.inherited.x,
      y: flight.speed * solution.direction.y + flight.inherited.y,
      z: flight.speed * solution.direction.z + flight.inherited.z,
    },
    radius: flight.radius,
    gravity: -flight.gravity.y,
    lifetime: flight.lifetime,
  }, world);
  const aim = {
    t: solution.t,
    yaw: solution.yaw,
    pitch: solution.pitch,
    direction: { x: solution.direction.x, y: solution.direction.y, z: solution.direction.z },
  };
  if (!traced.contact) {
    return { state: 'out_of_range', text: HELPER_TEXT.out_of_range, ...aim, contactPoint: null, contactTick: null };
  }
  const gap = distance(traced.contact.point, target);
  const tolerance = Math.max(1, 0.01 * distance(target, muzzle));
  const contact = {
    ...aim,
    contactPoint: {
      x: traced.contact.point.x,
      y: traced.contact.point.y,
      z: traced.contact.point.z,
    },
    contactTick: computedTick + traced.contact.tick,
  };
  if (gap > tolerance) return { state: 'blocked', text: HELPER_TEXT.blocked, ...contact };
  if (traced.contact.age < flight.armingDelay) {
    return { state: 'unarmed', text: HELPER_TEXT.unarmed, ...contact };
  }
  return { state: 'clear', text: HELPER_TEXT.clear, ...contact };
}

/**
 * Low and high solutions for one target point, each checked against the
 * side-effect-free projectile trace. `world.solids` are horizontal floors.
 * `world.boxes` are axis-aligned walls and roofs.
 */
export function evaluateBallistics(input = {}) {
  const flight = flightOf(input);
  const aimed = aimedSolutions(input, flight);
  const computedTick = input.computedTick ?? 0;
  const world = input.world || {};
  const low = classifySolution(aimed.solved.low, aimed.muzzles.low, input.target, flight, world, computedTick);
  const high = classifySolution(aimed.solved.high, aimed.muzzles.high, input.target, flight, world, computedTick);
  const rangeMuzzle = input.muzzle || aimed.seed;
  return {
    low,
    high,
    range: rangeMuzzle && input.target ? distance(input.target, rangeMuzzle) : null,
    computedTick,
    itemId: input.weaponId ?? null,
    predicted: input.moving !== true && input.kind !== 'actor',
  };
}

export function createHelperState() {
  return {
    phase: 'idle',
    text: null,
    computedTick: null,
    itemId: null,
    targetId: null,
    range: null,
    low: null,
    high: null,
    predicted: true,
  };
}

/**
 * Presentation cache. Recomputes when the held item or primary id changes,
 * and otherwise every HELPER_RECOMPUTE_TICKS. A missing point is Target lost.
 * `active: false` leaves the previous state untouched. Never writes the game.
 */
export function stepHelper(state, query = {}) {
  const previous = state || createHelperState();
  if (query.active === false) return previous;
  const itemId = query.itemId ?? null;
  if (!HELPER_ITEMS.has(itemId)) {
    return {
      ...createHelperState(),
      phase: 'inactive',
      computedTick: query.tick ?? previous.computedTick,
      itemId,
    };
  }
  if (!query.target) {
    return {
      ...createHelperState(),
      phase: 'lost',
      text: TARGET_LOST_TEXT,
      computedTick: query.tick ?? null,
      itemId,
      predicted: true,
    };
  }
  const targetId = query.targetId ?? null;
  const due = previous.computedTick == null
    || itemId !== previous.itemId
    || targetId !== previous.targetId
    || (query.tick ?? 0) - previous.computedTick >= HELPER_RECOMPUTE_TICKS;
  if (!due) return previous;
  const solved = evaluateBallistics({
    ...query,
    weaponId: itemId,
    computedTick: query.tick ?? 0,
  });
  return {
    phase: 'ready',
    text: null,
    computedTick: query.tick ?? 0,
    itemId,
    targetId,
    range: solved.range,
    low: solved.low,
    high: solved.high,
    predicted: solved.predicted,
  };
}

/** Section 2.8. The designated point sits this far off the struck surface (m). */
const FINDER_POINT_OFFSET = 0.05;

const add3 = (a, b) => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const scale3 = (a, s) => ({ x: a.x * s, y: a.y * s, z: a.z * s });
const sub3 = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });

function unit3(v) {
  const span = Math.hypot(v.x, v.y, v.z);
  return span > 1e-8 ? scale3(v, 1 / span) : null;
}

function actorIdOf(actor) {
  return actor?.id || 'player';
}

function finderEnergyRequest(actor, dt) {
  if (!actor?.finder?.active || !(dt > 0)) return 0;
  return FINDER.demandPerSecond * dt;
}

registerToolConsumer('finder', finderEnergyRequest);

/**
 * Drop a live beam without an event. Game freeze has no reason token in
 * section 2.8; death, release, switch, energy and reset use stopFinder.
 */
export function clearFinder(actor) {
  const finder = actor?.finder;
  if (!finder) return;
  finder.active = false;
  finder.startTick = null;
  finder.point = null;
  finder.normal = null;
  finder.hitKind = null;
  finder.range = null;
}

/** Stop a live finder. A second call in the same state emits nothing. */
export function stopFinder(game, actor, reason) {
  const finder = actor?.finder;
  if (!finder) return false;
  const live = finder.active || finder.point != null || finder.range != null;
  if (!live) return false;
  finder.active = false;
  finder.startTick = null;
  finder.point = null;
  finder.normal = null;
  finder.hitKind = null;
  finder.range = null;
  if (reason === 'energy') finder.needsRelease = true;
  if (game) {
    game.events = game.events || [];
    game.events.push({
      type: 'laser_finder_stopped',
      tick: game.tick || 0,
      actorId: actorIdOf(actor),
      reason,
    });
  }
  return true;
}

function rejectFinder(game, player, reason) {
  const notices = player.rejectNoticeTick || (player.rejectNoticeTick = {});
  const last = notices[reason];
  const gap = THROWABLES.shared.rejectionIntervalTicks;
  if (Number.isFinite(last) && game.tick - last < gap) return;
  notices[reason] = game.tick;
  game.events.push({
    type: 'laser_finder_rejected',
    tick: game.tick,
    actorId: actorIdOf(player),
    reason,
  });
}

/**
 * Tick-start edges. Start, release and switch happen before energy allocation
 * so the first active tick is paid and a released tick is not.
 */
export function resolveFinderEdges(game, player, input = {}) {
  ensureHandState(player);
  game.finderTick = {
    yaw: Number.isFinite(input.yaw) ? input.yaw : 0,
    pitch: Number.isFinite(input.pitch) ? input.pitch : 0,
    fraction: null,
    blocksRecharge: false,
  };
  const finder = player.finder;
  const fire = Boolean(input.fire);
  if (!fire) finder.needsRelease = false;
  if (player.alive === false) {
    stopFinder(game, player, 'death');
    return;
  }
  if (finder.active && !fire) stopFinder(game, player, 'release');
  if (finder.active && player.selected !== 'finder') stopFinder(game, player, 'switch');
  if (finder.active) return;
  if (player.selected !== 'finder' || !fire || finder.needsRelease) return;
  if (player.equipDelay > 0) return;
  if (!(player.energy >= FINDER.minEnergy)) {
    rejectFinder(game, player, 'energy');
    return;
  }
  finder.active = true;
  finder.startTick = game.tick;
  const actorId = actorIdOf(player);
  game.events.push({ type: 'laser_finder_activated', tick: game.tick, actorId });
  if (game.tick >= (player.finderCueReadyTick || 0)) {
    game.events.push({
      type: 'laser_finder_started',
      tick: game.tick,
      actorId,
      local: player.local !== false,
    });
    player.finderCueReadyTick = game.tick + FINDER.cueCooldownTicks;
  }
}

/** Paid fraction below 1 ends the beam. Fraction 0 never kept a free ray. */
export function finishFinderTick(game, player) {
  if (!player?.finder?.active) return;
  const fraction = game.finderTick?.fraction;
  if (fraction == null || fraction >= 1) return;
  stopFinder(game, player, 'energy');
}

function raySphere(origin, dir, centre, radius) {
  const ox = origin.x - centre.x;
  const oy = origin.y - centre.y;
  const oz = origin.z - centre.z;
  const b = ox * dir.x + oy * dir.y + oz * dir.z;
  const c = ox * ox + oy * oy + oz * oz - radius * radius;
  const disc = b * b - c;
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const near = -b - root;
  const far = -b + root;
  if (far < 0) return null;
  return near >= 0 ? near : far;
}

function rayCapsule(origin, dir, maxDist, capsule) {
  const { a, b, radius } = capsule;
  let best = null;
  const consider = (t, normal) => {
    if (!(t >= 0) || t > maxDist || !normal) return;
    if (!best || t < best.t) best = { t, normal };
  };
  for (const centre of [a, b]) {
    const t = raySphere(origin, dir, centre, radius);
    if (t == null) continue;
    const hit = add3(origin, scale3(dir, t));
    consider(t, unit3(sub3(hit, centre)) || { x: 0, y: 1, z: 0 });
  }
  const axis = sub3(b, a);
  const axisLen = Math.hypot(axis.x, axis.y, axis.z);
  if (!(axisLen > 1e-8)) return best;
  const v = scale3(axis, 1 / axisLen);
  const ox = origin.x - a.x;
  const oy = origin.y - a.y;
  const oz = origin.z - a.z;
  const dDot = dir.x * v.x + dir.y * v.y + dir.z * v.z;
  const oDot = ox * v.x + oy * v.y + oz * v.z;
  const rx = dir.x - dDot * v.x;
  const ry = dir.y - dDot * v.y;
  const rz = dir.z - dDot * v.z;
  const qx = ox - oDot * v.x;
  const qy = oy - oDot * v.y;
  const qz = oz - oDot * v.z;
  const A = rx * rx + ry * ry + rz * rz;
  const B = 2 * (rx * qx + ry * qy + rz * qz);
  const C = qx * qx + qy * qy + qz * qz - radius * radius;
  if (A > 1e-12) {
    const disc = B * B - 4 * A * C;
    if (disc >= 0) {
      const root = Math.sqrt(disc);
      for (const t of [(-B - root) / (2 * A), (-B + root) / (2 * A)]) {
        const along = oDot + t * dDot;
        if (along < 0 || along > axisLen) continue;
        const hit = add3(origin, scale3(dir, t));
        const centre = add3(a, scale3(v, along));
        consider(t, unit3(sub3(hit, centre)) || { x: 0, y: 1, z: 0 });
      }
    }
  }
  return best;
}

function rayBox(origin, dir, maxDist, box) {
  if (!box?.min || !box?.max) return null;
  let tEnter = 0;
  let tExit = maxDist;
  const normal = { x: 0, y: 0, z: 0 };
  let hitFace = false;
  for (const axis of ['x', 'y', 'z']) {
    const delta = dir[axis];
    const min = box.min[axis];
    const max = box.max[axis];
    if (Math.abs(delta) < 1e-15) {
      if (origin[axis] < min || origin[axis] > max) return null;
      continue;
    }
    let near = (min - origin[axis]) / delta;
    let far = (max - origin[axis]) / delta;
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
      hitFace = true;
    }
    if (far < tExit) tExit = far;
    if (tEnter > tExit) return null;
  }
  if (!hitFace || tEnter < 0 || tEnter > maxDist || tExit < 0) return null;
  return {
    t: tEnter,
    normal,
    point: add3(origin, scale3(dir, tEnter)),
    id: box.id ?? 'box',
  };
}

function rayPlane(origin, dir, maxDist, plane) {
  const normal = unit3(plane.normal);
  if (!normal || !Number.isFinite(plane.distance)) return null;
  const denom = dir.x * normal.x + dir.y * normal.y + dir.z * normal.z;
  if (Math.abs(denom) < 1e-15) return null;
  const start = origin.x * normal.x + origin.y * normal.y + origin.z * normal.z;
  const t = (plane.distance - start) / denom;
  if (t < 0 || t > maxDist) return null;
  const facing = denom < 0 ? normal : scale3(normal, -1);
  return {
    t,
    normal: facing,
    point: add3(origin, scale3(dir, t)),
    id: plane.id ?? 'plane',
  };
}

function considerHit(best, hit) {
  if (!hit || !(hit.range >= 0)) return best;
  if (!best || hit.range < best.range - 1e-9) return hit;
  if (Math.abs(hit.range - best.range) <= 1e-9 && String(hit.id) < String(best.id)) return hit;
  return best;
}

function otherActors(game, player) {
  const list = [];
  for (const actor of game?.actors || []) {
    if (!actor || actor === player || actor.alive === false) continue;
    list.push(actor);
  }
  return list;
}

/**
 * Nearest terrain, static solid, or other actor along the aim.
 * Self, mines, beacons, projectiles and practice targets are not queried.
 */
function traceFinderRay(muzzle, aim, length, game, player) {
  const end = add3(muzzle, scale3(aim, length));
  const floors = (game.solids || []).filter((solid) => solid && solid.y != null && !solid.normal);
  let best = null;
  const swept = sweepProjectile(muzzle, end, 0, {
    targets: [], player: null, ownerGrace: true, solids: floors,
  });
  if (swept && swept.t >= 0 && swept.t <= 1) {
    const range = swept.t * length;
    const point = swept.point || add3(muzzle, scale3(aim, range));
    best = {
      range,
      point,
      normal: swept.normal || { x: 0, y: 1, z: 0 },
      hitKind: swept.kind === 'terrain' ? 'terrain' : 'solid',
      id: swept.id ?? swept.kind,
    };
  }
  for (const box of game.boxes || []) {
    const hit = rayBox(muzzle, aim, length, box);
    if (!hit) continue;
    best = considerHit(best, { ...hit, range: hit.t, hitKind: 'solid' });
  }
  for (const plane of game.solids || []) {
    if (!plane?.normal) continue;
    const hit = rayPlane(muzzle, aim, length, plane);
    if (!hit) continue;
    best = considerHit(best, { ...hit, range: hit.t, hitKind: 'solid' });
  }
  for (const actor of otherActors(game, player)) {
    const capsule = capsuleOf(actor);
    const hit = rayCapsule(muzzle, aim, length, capsule);
    if (!hit) continue;
    best = considerHit(best, {
      range: hit.t,
      point: add3(muzzle, scale3(aim, hit.t)),
      normal: hit.normal,
      hitKind: 'actor',
      id: actorIdOf(actor),
    });
  }
  return best;
}

/** Recompute the designation from the post-movement pose. A miss clears it. */
export function castFinderRay(game, player) {
  const finder = player?.finder;
  if (!finder?.active) return;
  if (!(game.finderTick?.fraction > 0)) return;
  const yaw = game.finderTick.yaw || 0;
  const pitch = game.finderTick.pitch || 0;
  const suit = SUITS[player.armourId] || SUITS.light;
  const eye = {
    x: player.position.x,
    y: player.position.y + suit.eyeHeight,
    z: player.position.z,
  };
  const aim = aimFromAngles(yaw, pitch);
  const muzzle = muzzleFromAim(eye, yaw, pitch);
  const hit = traceFinderRay(muzzle, aim, FINDER.rayLength, game, player);
  if (!hit) {
    finder.point = null;
    finder.normal = null;
    finder.hitKind = null;
    finder.range = null;
    return;
  }
  const normal = unit3(hit.normal) || { x: 0, y: 1, z: 0 };
  finder.normal = normal;
  finder.hitKind = hit.hitKind;
  finder.range = hit.range;
  finder.point = add3(hit.point, scale3(normal, FINDER_POINT_OFFSET));
}

function beaconPoint(beacon) {
  if (!beacon || beacon.destroyed) return null;
  if (beacon.point) {
    return { x: beacon.point.x, y: beacon.point.y, z: beacon.point.z };
  }
  if (!beacon.position || !beacon.normal) return null;
  const lift = THROWABLES.beacon.targetLift;
  return {
    x: beacon.position.x + beacon.normal.x * lift,
    y: beacon.position.y + beacon.normal.y * lift,
    z: beacon.position.z + beacon.normal.z * lift,
  };
}

/** Published finder designation, or null when the beam has no point. */
export function finderDesignation(actor) {
  const point = actor?.finder?.point;
  if (!point) return null;
  const id = actorIdOf(actor);
  return {
    id,
    kind: 'finder',
    ownerId: id,
    teamId: actor.teamId ?? null,
    moving: actor.finder.hitKind === 'actor',
    point: { x: point.x, y: point.y, z: point.z },
  };
}

function sameTeam(teamId, other) {
  return teamId == null || other === teamId;
}

/**
 * Team target points: live beacons and finder designations.
 * Beacons win nothing by themselves; the helper picks the primary later.
 */
export function getTeamTargetPoints(game, teamId, actors = []) {
  const points = [];
  for (const beacon of game?.beacons || []) {
    if (!sameTeam(teamId, beacon?.teamId)) continue;
    const point = beaconPoint(beacon);
    if (!point) continue;
    points.push({
      id: beacon.id,
      kind: 'beacon',
      ownerId: beacon.ownerId ?? null,
      teamId: beacon.teamId ?? null,
      point,
    });
  }
  const seen = new Set();
  for (const actor of actors) {
    if (!actor || seen.has(actor)) continue;
    seen.add(actor);
    if (!sameTeam(teamId, actor.teamId)) continue;
    const designation = finderDesignation(actor);
    if (designation) points.push(designation);
  }
  return points;
}

function roster(game, player) {
  const list = [];
  const seen = new Set();
  for (const actor of [player, ...(game?.actors || [])]) {
    if (!actor || seen.has(actor)) continue;
    seen.add(actor);
    list.push(actor);
  }
  return list;
}

/**
 * Feed this tick's team points into the presentation helper.
 * Writes `game.targetPoints` and `game.helper` only.
 */
export function presentHelper(game, player) {
  if (!player?.position) return game?.helper || null;
  const actors = roster(game, player);
  const points = getTeamTargetPoints(game, player.teamId, actors);
  game.targetPoints = points;
  const suit = SUITS[player.armourId] || SUITS.light;
  const eye = {
    x: player.position.x,
    y: player.position.y + suit.eyeHeight,
    z: player.position.z,
  };
  const yaw = game.finderTick?.yaw || 0;
  const pitch = game.finderTick?.pitch || 0;
  const aim = aimFromAngles(yaw, pitch);
  const choice = selectPrimaryTarget({ eye, aim, points });
  const primary = choice.primary;
  const live = player.alive !== false && game.phase !== 'complete' && game.phase !== 'failed';
  game.helper = stepHelper(game.helper, {
    active: live,
    itemId: player.selected,
    tick: game.tick,
    target: primary?.point || null,
    targetId: primary?.id ?? null,
    eye,
    yaw,
    pitch,
    shooterVelocity: player.velocity,
    moving: primary?.moving === true,
    kind: primary?.kind,
    world: {
      solids: (game.solids || []).filter((solid) => solid && solid.y != null && !solid.normal),
      boxes: game.boxes || [],
    },
  });
  return game.helper;
}

export function dispatchFinder(game, player, phase, input) {
  if (phase === 'edges') return resolveFinderEdges(game, player, input);
  if (phase === 'ray') return castFinderRay(game, player);
  if (phase === 'finish') return finishFinderTick(game, player);
  if (phase === 'present') return presentHelper(game, player);
  return null;
}
