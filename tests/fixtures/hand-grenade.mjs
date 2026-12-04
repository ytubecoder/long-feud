import { THROWABLES } from '../../public/weapons.js';
import { FIXED_DT } from '../../public/physics.js';
import { stepSimulation } from '../../public/game.js';
import { aimFromAngles } from '../../public/combat.js';

export const DT = FIXED_DT;

export const quiet = {
  fire: false, ski: false, jet: false, jumpPressed: false, forward: 0, right: 0,
  yaw: -Math.PI / 2, pitch: 0,
  grenadeHeld: false, grenadePressed: false, grenadeReleased: false,
};

export function step(game, player, input = {}, count = 1) {
  for (let i = 0; i < count; i++) stepSimulation(game, player, { ...quiet, ...input }, DT);
}

/** Section 2.4 bounce, written out so the test is not a mirror of the helper. */
export function grenadeBounce(velocity, normal, restitution = THROWABLES.handGrenade.restitution, tangentRetention = THROWABLES.handGrenade.tangentRetention) {
  const vn = velocity.x * normal.x + velocity.y * normal.y + velocity.z * normal.z;
  const tangent = {
    x: velocity.x - vn * normal.x,
    y: velocity.y - vn * normal.y,
    z: velocity.z - vn * normal.z,
  };
  return {
    x: tangentRetention * tangent.x - restitution * vn * normal.x,
    y: tangentRetention * tangent.y - restitution * vn * normal.y,
    z: tangentRetention * tangent.z - restitution * vn * normal.z,
  };
}

/**
 * Thick box whose near face is `gap` metres along the aim from the eye.
 * Thickness continues away from the eye. The other two axes span ±8 m.
 * Aim must be axis-aligned; every caller aims along +X.
 */
export function faceWall(player, eyeHeight, yaw, pitch, gap) {
  const aim = aimFromAngles(yaw, pitch);
  const eye = { x: player.position.x, y: player.position.y + eyeHeight, z: player.position.z };
  const depth = 0.4;
  const span = 8;
  const axes = ['x', 'y', 'z'];
  let axis = 'x';
  for (const name of axes) {
    if (Math.abs(aim[name]) > Math.abs(aim[axis])) axis = name;
  }
  const sign = aim[axis] >= 0 ? 1 : -1;
  const min = { x: eye.x - span, y: eye.y - span, z: eye.z - span };
  const max = { x: eye.x + span, y: eye.y + span, z: eye.z + span };
  const near = eye[axis] + sign * gap;
  const far = near + sign * depth;
  min[axis] = Math.min(near, far);
  max[axis] = Math.max(near, far);
  return { id: 'face-wall', min, max };
}
