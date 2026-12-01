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
export function grenadeBounce(velocity, normal, restitution = 0.15, tangentRetention = 0.75) {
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

/** Infinite plane `gap` metres in front of the eye, along the aim. */
export function faceWall(player, eyeHeight, yaw, pitch, gap) {
  const aim = aimFromAngles(yaw, pitch);
  const eye = { x: player.position.x, y: player.position.y + eyeHeight, z: player.position.z };
  return {
    id: 'face-wall',
    normal: aim,
    distance: eye.x * aim.x + eye.y * aim.y + eye.z * aim.z + gap,
  };
}
