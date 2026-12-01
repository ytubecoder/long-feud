/**
 * Shared pose helpers for arsenal tests. Combat rules stay in public/combat.js.
 */
import { createPlayer, FIXED_DT } from '../../public/physics.js';
import { createGame, stepGame, stepSimulation } from '../../public/game.js';
import { aimFromAngles } from '../../public/combat.js';
import { heightAt } from '../../public/terrain.js';
import { SUITS } from '../../public/weapons.js';

export const DT = FIXED_DT;
export const SKIN = 0.035;

export function arm(player, itemId) {
  const slots = player.slots ? [...player.slots] : [null, null, null];
  let index = slots.indexOf(itemId);
  if (index < 0) {
    index = Math.max(0, slots.findIndex((slot) => !slot));
    slots[index] = itemId;
  }
  player.slots = slots;
  player.selected = itemId;
  player.selectedIndex = index;
  player.equipDelay = 0;
  player.spin = 0;
  if (!player.itemState) player.itemState = {};
  player.itemState[itemId] = player.itemState[itemId] || { cooldown: 0, shotIndex: 0 };
  player.itemState[itemId].cooldown = 0;
  return player;
}

export function loft(player, y = 400) {
  player.position = { x: player.position.x, y, z: player.position.z };
  player.velocity = { x: 0, y: 0, z: 0 };
  player.grounded = false;
  return player;
}

/** Feet on the authoritative floor. */
export function plant(actor, x, z, y = null) {
  actor.position = { x, y: y == null ? heightAt(x, z) + SKIN : y, z };
  actor.velocity = { x: 0, y: 0, z: 0 };
  actor.grounded = y == null;
  return actor;
}

export function makeActor(id, options = {}) {
  const actor = createPlayer(options.suit || 'light');
  actor.id = id;
  actor.teamId = options.teamId === undefined ? 'enemy' : options.teamId;
  actor.alive = options.alive !== false;
  if (options.hp != null) actor.hp = options.hp;
  if (options.energy != null) actor.energy = options.energy;
  if (options.pack) actor.pack = options.pack;
  actor.control = { fire: false, jet: false, yaw: 0, pitch: 0, ...(options.control || {}) };
  if (options.position) actor.position = { ...options.position };
  return actor;
}

/**
 * Place a capsule so the ray from the shooter's eye along yaw/pitch
 * meets the capsule surface at `distance` metres.
 */
export function poseActorOnAim(player, distance, options = {}) {
  const yaw = options.yaw ?? 0;
  const pitch = options.pitch ?? 0;
  const suitId = options.suit || 'light';
  const suit = SUITS[suitId];
  const aim = aimFromAngles(yaw, pitch);
  const eye = player.position.y + (SUITS[player.armourId]?.eyeHeight || suit.eyeHeight);
  const centre = {
    x: player.position.x + aim.x * (distance + suit.capsuleRadius),
    y: eye + aim.y * (distance + suit.capsuleRadius),
    z: player.position.z + aim.z * (distance + suit.capsuleRadius),
  };
  return makeActor(options.id || 'foe', {
    suit: suitId,
    teamId: options.teamId === undefined ? 'enemy' : options.teamId,
    hp: options.hp,
    energy: options.energy,
    position: { x: centre.x, y: centre.y - suit.capsuleHeight / 2, z: centre.z },
  });
}

export function eyeHeightOf(actor) {
  return SUITS[actor.armourId]?.eyeHeight || SUITS.light.eyeHeight;
}

/** Yaw/pitch that aims the actor's eye at `point`. */
export function aimAt(from, point, eyeHeight = eyeHeightOf(from)) {
  const dx = point.x - from.position.x;
  const dy = point.y - (from.position.y + eyeHeight);
  const dz = point.z - from.position.z;
  return {
    yaw: Math.atan2(-dx, -dz),
    pitch: Math.atan2(dy, Math.hypot(dx, dz)),
  };
}

export function fresh(suitId = 'light', itemId = null) {
  const game = createGame();
  const player = createPlayer(suitId);
  if (itemId) arm(player, itemId);
  return { game, player };
}

/**
 * Run `ticks` simulation steps. Returns every event, tagged with the loop index
 * (0 on the first call). `game.events` itself only holds the latest tick.
 */
export function simulate(game, player, input, ticks = 1) {
  const events = [];
  for (let i = 0; i < ticks; i++) {
    stepSimulation(game, player, input, DT);
    for (const event of game.events) events.push({ ...event, loop: i });
  }
  return events;
}

export function play(game, player, input, ticks = 1) {
  const events = [];
  const eye = eyeHeightOf(player);
  for (let i = 0; i < ticks; i++) {
    stepGame(game, player, input, player.position, eye, DT);
    for (const event of game.events) events.push({ ...event, loop: i });
  }
  return events;
}
