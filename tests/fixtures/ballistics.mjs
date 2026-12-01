/**
 * Flat-range worlds for the ballistic helper. The floor sits far above
 * Relay Valley so the trace meets the fixture plane and not the hills.
 * Boxes are walls and roofs; the live sweep only understands floors.
 */
import { WEAPONS } from '../../public/weapons.js';

export const FIXTURE_FLOOR_Y = 4000;

export function levelShot(range, weaponId = 'grenade') {
  const weapon = WEAPONS[weaponId];
  const muzzle = { x: 0, y: FIXTURE_FLOOR_Y + weapon.radius, z: 0 };
  const target = { x: range, y: muzzle.y, z: 0 };
  const world = {
    solids: [{ id: 'floor', y: FIXTURE_FLOOR_Y }],
    boxes: [],
  };
  return { weapon, muzzle, target, world };
}

/** A wall of `height` metres centred on the halfway point of a level shot. */
export function walledShot(range, weaponId = 'grenade', height = 6) {
  const shot = levelShot(range, weaponId);
  const mid = range / 2;
  shot.world.boxes.push({
    id: 'wall',
    min: { x: mid - 0.5, y: FIXTURE_FLOOR_Y, z: -30 },
    max: { x: mid + 0.5, y: FIXTURE_FLOOR_Y + height, z: 30 },
  });
  return shot;
}

/** A solid roof `clearance` metres above the launcher muzzle. */
export function roofedShot(range, weaponId = 'grenade', clearance = 8) {
  const shot = levelShot(range, weaponId);
  const bottom = shot.muzzle.y + clearance;
  shot.world.boxes.push({
    id: 'roof',
    min: { x: -10, y: bottom, z: -30 },
    max: { x: range + 20, y: bottom + 1, z: 30 },
  });
  return shot;
}
