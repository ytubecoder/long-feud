/**
 * Third-person camera arithmetic, after Tribes 1. Pure: no renderer, DOM or
 * simulation writes. The camera sits on the view ray behind the eye at the
 * same pitch, so the screen centre is still the eye's aim and firing is not
 * touched. The boom slides in and out at a fixed speed, and a ray test from
 * the eye pulls it in at once so it never passes through ground or solids.
 */

export const THIRD_PERSON = Object.freeze({
  distance: 4, // m behind the eye along the view direction. = T1.
  slideSpeed: 15, // m/s, in and out. = T1.
  margin: 0.2, // m kept between the camera and the surface the ray met.
});

export const VIEWS = Object.freeze(['first', 'third']);

export function nextView(view) {
  return view === 'third' ? 'first' : 'third';
}

/** Unit view direction for the game's yaw/pitch (same as combat aimFromAngles). */
export function viewDirection(yaw = 0, pitch = 0) {
  const c = Math.cos(pitch);
  return { x: -Math.sin(yaw) * c, y: Math.sin(pitch), z: -Math.cos(yaw) * c };
}

/** Point `distance` metres behind `eye` along the view direction. */
export function boomPoint(eye, yaw, pitch, distance) {
  const d = viewDirection(yaw, pitch);
  return { x: eye.x - d.x * distance, y: eye.y - d.y * distance, z: eye.z - d.z * distance };
}

/**
 * Longest clear boom length. `hitT` is the first hit along eye → full boom
 * point, as a 0–1 fraction, or null when the ray is clear. A hit keeps
 * `margin` metres of clearance and never goes below zero.
 */
export function clearDistance(hitT, distance = THIRD_PERSON.distance, margin = THIRD_PERSON.margin) {
  if (hitT == null || !(hitT < 1)) return distance;
  return Math.max(0, Math.min(distance, Math.max(0, hitT) * distance - margin));
}

/**
 * Next boom length. The wanted length is the full boom in third person and
 * zero in first person. It moves toward that at `slideSpeed`, and an
 * obstruction (`clear`) cuts it immediately in either view, so the camera
 * cannot clip while it slides.
 */
export function stepBoom(current, view, clear, dt, options = {}) {
  const distance = options.distance ?? THIRD_PERSON.distance;
  const speed = options.slideSpeed ?? THIRD_PERSON.slideSpeed;
  const room = Math.max(0, Math.min(distance, clear));
  const wanted = view === 'third' ? room : 0;
  const step = speed * Math.max(0, dt);
  const next = current > wanted ? Math.max(wanted, current - step) : Math.min(wanted, current + step);
  return Math.min(next, room);
}

/**
 * One camera update. `cast(a, b)` returns the first hit fraction (0–1) on the
 * segment a → b, or null. Returns the boom length and the camera position.
 */
export function thirdPersonCamera(eye, yaw, pitch, view, current, dt, cast, options = {}) {
  const distance = options.distance ?? THIRD_PERSON.distance;
  const margin = options.margin ?? THIRD_PERSON.margin;
  let clear = distance;
  if (view === 'third' || current > 0) {
    clear = clearDistance(cast ? cast(eye, boomPoint(eye, yaw, pitch, distance)) : null, distance, margin);
  }
  const boom = stepBoom(current, view, clear, dt, options);
  return { boom, position: boomPoint(eye, yaw, pitch, boom) };
}
