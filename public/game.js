import { HOME, ENEMY, heightAt } from './terrain.js';
import { ARMOURS, createPlayer, stepPlayer, FIXED_DT } from './physics.js';
import { beginCombatTick, endCombatTick } from './combat.js';
import { rechargeRate } from './resources.js';
import { PRACTICE_TARGET_HP } from './weapons.js';
import { grantSpawnHand } from './loadouts.js';
import { cancelHandCharge } from './throwables.js';
import { clearFinder } from './targeting.js';
import { resetPickups, stepPickups } from './pickups.js';

/** All objective/combat rules use simulation coordinates, never camera interpolation. */
export function pointSegmentDistanceSquared(point, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
  const length = dx * dx + dy * dy + dz * dz;
  const t = length > 1e-12 ? Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy + (point.z - a.z) * dz) / length)) : 0;
  return (point.x - a.x - t * dx) ** 2 + (point.y - a.y - t * dy) ** 2 + (point.z - a.z - t * dz) ** 2;
}

export function flagPosition(point) {
  return { x: point.x, y: heightAt(point.x, point.z) + 2, z: point.z };
}

export function createGame() {
  const game = {
    phase: 'ready', elapsed: 0, hits: 0, cooldown: 0, nextId: 0, explosionId: 0,
    tick: 0, simTime: 0, projectiles: [], throwables: [], beacons: [], events: [],
    jetFraction: 0, shieldAbsorbed: false,
    finderTick: null, helper: null, targetPoints: null,
    lastRejectReason: '', lastRejectAt: -Infinity,
    pickups: [],
    targets: [[-256, -25], [-218, 24], [-88, -88], [145, 72], [286, -30]].map(([x, z], id) => ({
      id, position: { x, y: heightAt(x, z) + 5, z }, radius: 3.7, respawn: 0,
      hp: PRACTICE_TARGET_HP, maxHp: PRACTICE_TARGET_HP, kind: 'practice', teamId: null,
    })),
  };
  resetPickups(game);
  return game;
}

export function resetGame(game) {
  Object.assign(game, createGame());
  resetPickups(game);
}

/**
 * Combat spawn. Physics creates the body; hand pools are granted here because
 * the movement module does not own carried equipment.
 */
export function spawnPlayer(suitId = 'light', spawn) {
  const player = createPlayer(suitId, spawn);
  grantSpawnHand(player);
  return player;
}

/** Fresh solo attempt. Mutates the existing player and game objects. */
export function clearAttempt(player, game, suit = player?.armourId || 'light') {
  const finderLive = player?.finder?.active || player?.finder?.point != null || player?.finder?.range != null;
  const actorId = player?.id || 'player';
  const fresh = createPlayer(suit);
  grantSpawnHand(fresh);
  for (const key of Object.keys(player)) if (!(key in fresh)) delete player[key];
  Object.assign(player, fresh);
  player.drainBeam = { state: 'idle', targetId: null, startedTick: -1 };
  player.lastDisruptedTick = -1;
  player.firing = false;
  player.lanceLockTick = -1;
  resetGame(game);
  if (finderLive) {
    game.events.push({
      type: 'laser_finder_stopped', tick: game.tick || 0, actorId, reason: 'reset',
    });
  }
  return player;
}

function lanceBusy(actor, game) {
  if (!actor) return false;
  const state = actor.drainBeam?.state;
  if (state === 'active' || state === 'starved') return true;
  return actor.lanceLockTick === game.tick;
}

function frozen(game, player) {
  return game.phase === 'complete' || game.phase === 'failed' || player.alive === false;
}

/** Death and a finished exercise drop a charge. Later frozen ticks stay silent. */
function releaseChargeOnFreeze(game, player) {
  if (!player?.throwCharge) return;
  if (player.alive === false) cancelHandCharge(game, player, 'death');
  else if (game.phase === 'complete' || game.phase === 'failed') cancelHandCharge(game, player, 'frozen');
}

function collectPickups(game, player, previous) {
  if (frozen(game, player)) return;
  const id = player.id != null ? player.id : 'player';
  const from = previous || player.position;
  stepPickups(game, [player], {
    [id]: { x: from.x, y: from.y, z: from.z },
  }, game.tick || 0);
}

function applyObjectives(game, player, previous, dt) {
  const position = player.position;
  if (game.phase === 'ready' && Math.hypot(position.x - HOME.x, position.z - HOME.z, position.y - heightAt(HOME.x, HOME.z)) > 12) {
    game.phase = 'outbound';
    game.events.push({ type: 'depart' });
  }
  if (game.phase === 'outbound' || game.phase === 'carrying') game.elapsed += dt;
  if (game.phase === 'outbound' && pointSegmentDistanceSquared(flagPosition(ENEMY), previous, position) < 81) {
    game.phase = 'carrying';
    game.events.push({ type: 'pickup' });
  } else if (game.phase === 'carrying' && pointSegmentDistanceSquared(flagPosition(HOME), previous, position) < 81) {
    game.phase = 'complete';
    game.events.push({ type: 'complete', elapsed: game.elapsed });
  }
}

/**
 * Combat plus objectives for a player pose the caller already integrated.
 * Existing objective tests set the segment endpoints themselves.
 */
function clearFinderOnFreeze(game, player) {
  if ((game.phase === 'complete' || game.phase === 'failed') && player?.alive !== false) {
    clearFinder(player);
  }
}

export function stepGame(game, player, input, previousPosition, eyeHeight, dt) {
  if (frozen(game, player)) {
    clearFinder(player);
    game.events = [];
    return game;
  }
  const start = previousPosition || player.position;
  beginCombatTick(game, player, input, dt, eyeHeight);
  if (!frozen(game, player)) endCombatTick(game, player, dt, { start, end: player.position });
  if (!frozen(game, player)) applyObjectives(game, player, start, dt);
  clearFinderOnFreeze(game, player);
  collectPickups(game, player, start);
  releaseChargeOnFreeze(game, player);
  return game;
}

/**
 * Canonical tick: edges and shots from the start pose, one shared energy
 * allocation, then movement, projectiles, damage, healing, recharge, objectives.
 * Jets, Shield upkeep and the finder are paid inside beginCombatTick.
 * Recharge waits until jets are released, the finder is not drawing, Shield is
 * off, and this tick absorbed no Shield damage.
 */
export function stepSimulation(game, player, input = {}, dt = FIXED_DT) {
  if (frozen(game, player)) {
    clearFinder(player);
    game.events = [];
    return game;
  }
  const eyeHeight = ARMOURS[player.armourId]?.eyeHeight || ARMOURS.light.eyeHeight;
  const start = { x: player.position.x, y: player.position.y, z: player.position.z };
  const armour = ARMOURS[player.armourId] || ARMOURS.light;
  beginCombatTick(game, player, input, dt, eyeHeight);
  if (player.alive !== false && game.phase !== 'failed') {
    stepPlayer(player, input, dt, { energyManaged: true, jetFraction: game.jetFraction || 0 });
  }
  if (player.recovering) {
    releaseChargeOnFreeze(game, player);
    return game;
  }
  if (!frozen(game, player)) endCombatTick(game, player, dt, { start, end: player.position });
  const jetHeld = Boolean(input.jet);
  const shieldBusy = player.shieldActive || game.shieldAbsorbed;
  const finderBusy = game.finderTick?.blocksRecharge === true;
  if (!jetHeld && !shieldBusy && !finderBusy && !lanceBusy(player, game) && player.alive !== false && game.phase !== 'failed' && game.phase !== 'complete') {
    player.energy = Math.min(1, player.energy + rechargeRate(armour, player.pack) * dt);
  }
  if (game.phase !== 'failed' && game.phase !== 'complete') {
    for (const actor of game.actors || []) {
      if (!actor || actor === player || actor.alive === false) continue;
      const actorJet = Boolean(actor.control?.jet);
      const actorShield = Boolean(actor.shieldActive || actor.absorbedThisTick);
      if (actorJet || actorShield || lanceBusy(actor, game)) continue;
      const actorArmour = ARMOURS[actor.armourId] || ARMOURS.light;
      actor.energy = Math.min(1, (actor.energy || 0) + rechargeRate(actorArmour, actor.pack) * dt);
    }
  }
  if (!frozen(game, player)) applyObjectives(game, player, start, dt);
  clearFinderOnFreeze(game, player);
  collectPickups(game, player, start);
  releaseChargeOnFreeze(game, player);
  return game;
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60), s = Math.floor(seconds % 60), t = Math.floor((seconds % 1) * 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${t}`;
}
