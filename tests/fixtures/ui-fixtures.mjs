import { createGame, flagPosition, stepSimulation } from '../../public/game.js';
import { createPlayer, FIXED_DT } from '../../public/physics.js';
import { ENEMY, ENEMY_FLAG, HOME, HOME_APRON, HOME_FLAG, heightAt } from '../../public/terrain.js';
import { servicePositions } from '../../public/world-layout.js';

export { ENEMY, ENEMY_FLAG, FIXED_DT, HOME, HOME_FLAG };

export function still(extra = {}) {
  return {
    fire: false,
    ski: false,
    jet: false,
    jumpPressed: false,
    forward: 0,
    right: 0,
    yaw: -Math.PI / 2,
    pitch: 0,
    shieldPressed: false,
    medkitPressed: false,
    slotPressed: 0,
    cycle: 0,
    ...extra,
  };
}

export function fresh(suit = 'light') {
  return { game: createGame(), player: createPlayer(suit) };
}

export function step(game, player, input = still()) {
  stepSimulation(game, player, input, FIXED_DT);
  return { game, player, input };
}

/** Just past the home apron's east edge, outside the home start region. */
export function leavePad(player) {
  player.position = { ...player.position, x: HOME_APRON.x + HOME_APRON.radius + 1 };
  player.velocity = { x: 0, y: 0, z: 0 };
  player.grounded = true;
}

export function placeOnFlag(player, point) {
  const flag = flagPosition(point);
  player.position = {
    x: flag.x,
    y: heightAt(flag.x, flag.z) + 0.035,
    z: flag.z,
  };
  player.velocity = { x: 0, y: 0, z: 0 };
  player.grounded = true;
}

export function standInBay(player, base = 'home') {
  const spot = servicePositions(base)[4];
  player.position = { x: spot.x, y: heightAt(spot.x, spot.z) + 0.035, z: spot.z };
  player.velocity = { x: 0, y: 0, z: 0 };
  player.grounded = true;
}

export function hold(player, itemId) {
  const index = player.slots.indexOf(itemId);
  player.selected = itemId;
  player.selectedIndex = index;
  player.equipDelay = 0;
}

/** Discs already at the end of their lifetime. One step expires each of them. */
export function plantExpiredDiscs(game, count) {
  const projectiles = [];
  for (let i = 0; i < count; i += 1) {
    projectiles.push({
      id: i + 1,
      age: 6.5,
      weaponId: 'disc',
      position: { x: 0, y: 40, z: i * 0.01 },
      aim: { x: 1, y: 0, z: 0 },
      shooterVelocity: { x: 0, y: 0, z: 0 },
    });
  }
  game.projectiles = projectiles;
  return projectiles;
}

/** A disc that reaches a practice target in one simulation step. */
export function armTargetShot(game, player, target, hp = 1) {
  target.position = { x: 0, y: 250, z: 0 };
  target.hp = hp;
  target.respawn = 0;
  player.position = { x: 0, y: 250, z: 40 };
  player.velocity = { x: 0, y: 0, z: 0 };
  player.grounded = false;
  game.projectiles = [{
    id: 4,
    age: 0,
    weaponId: 'disc',
    position: { x: -4, y: 250, z: 0 },
    aim: { x: 1, y: 0, z: 0 },
    shooterVelocity: { x: 0, y: 0, z: 0 },
  }];
}
