/**
 * Ballistic helper for the grenade launcher and the mortar.
 * Pure presentation math: it never writes simulation state.
 * The target point is a plain argument so beacons and the laser finder
 * can supply it later. Increment 4 (the finder) is not in this module.
 */
import { aimFromAngles, cameraRight, traceProjectilePath } from './combat.js';
import { MUZZLE, WEAPONS } from './weapons.js';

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
