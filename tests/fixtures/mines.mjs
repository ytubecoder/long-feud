import { FIXED_DT } from '../../public/physics.js';
import { stepGame } from '../../public/game.js';
import { SUITS, THROWABLES } from '../../public/weapons.js';

export const DT = FIXED_DT;
/** Above the terrain, so line-of-sight rays stay in open air. */
export const Y = 400;

export const still = {
  fire: false, ski: false, jet: false, jumpPressed: false,
  forward: 0, right: 0, yaw: -Math.PI / 2, pitch: 0,
};

export function place(player, x, y, z) {
  player.position = { x, y, z };
  player.velocity = { x: 0, y: 0, z: 0 };
  return player;
}

/** stepGame does not integrate the player, so a planted body stays where it is put. */
export function step(game, player, input = {}, count = 1) {
  const eye = SUITS[player.armourId]?.eyeHeight || 1.7;
  for (let i = 0; i < count; i++) {
    const start = { x: player.position.x, y: player.position.y, z: player.position.z };
    stepGame(game, player, { ...still, ...input }, start, eye, DT);
  }
}

export function plantMine(game, fields = {}) {
  const mine = {
    id: fields.id ?? game.nextId++,
    kind: 'mine',
    ownerId: 'player',
    teamId: 'home',
    position: { x: 0, y: Y + 0.15, z: 0 },
    velocity: { x: 0, y: 0, z: 0 },
    spawnTick: game.tick,
    state: 'armed',
    settleTicks: 120,
    hp: THROWABLES.mine.durability,
    destroyed: false,
    supportNormal: { x: 0, y: 1, z: 0 },
    graceUntilTick: 0,
    lastBounceTick: -12,
    ...fields,
  };
  mine.position = { ...(fields.position || mine.position) };
  mine.velocity = { ...(fields.velocity || mine.velocity) };
  mine.supportNormal = fields.supportNormal ? { ...fields.supportNormal } : mine.supportNormal;
  game.throwables.push(mine);
  return mine;
}

export function actor(fields) {
  return {
    armourId: 'light',
    alive: true,
    hp: 500,
    teamId: 'raiders',
    velocity: { x: 0, y: 0, z: 0 },
    position: { x: 0, y: Y, z: 0 },
    ...fields,
    position: { ...(fields.position || { x: 0, y: Y, z: 0 }) },
    velocity: { ...(fields.velocity || { x: 0, y: 0, z: 0 }) },
  };
}

/** Capsule-surface distance from an actor to a point. Light radius is 0.35 m. */
export function surfaceGap(actor, point) {
  const suit = SUITS[actor.armourId] || SUITS.light;
  const a = {
    x: actor.position.x,
    y: actor.position.y + suit.capsuleRadius,
    z: actor.position.z,
  };
  const b = {
    x: actor.position.x,
    y: actor.position.y + suit.capsuleHeight - suit.capsuleRadius,
    z: actor.position.z,
  };
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const abz = b.z - a.z;
  const len2 = abx * abx + aby * aby + abz * abz;
  const apx = point.x - a.x;
  const apy = point.y - a.y;
  const apz = point.z - a.z;
  const t = len2 > 1e-12
    ? Math.max(0, Math.min(1, (apx * abx + apy * aby + apz * abz) / len2))
    : 0;
  const gap = Math.hypot(apx - abx * t, apy - aby * t, apz - abz * t);
  return Math.max(0, gap - suit.capsuleRadius);
}
