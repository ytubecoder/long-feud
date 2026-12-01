import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, resetGame, stepGame, flagPosition } from '../public/game.js';
import { createPlayer, FIXED_DT, ARMOURS } from '../public/physics.js';
import { HOME, ENEMY, HOME_FLAG, ENEMY_FLAG } from '../public/terrain.js';

const eyeHeight = ARMOURS.light.eyeHeight;
const still = { fire: false, yaw: -Math.PI / 2, pitch: 0 };

function stepAt(game, player, position, previous = position, input = still, dt = FIXED_DT) {
  player.position = { ...position };
  return stepGame(game, player, input, { ...previous }, eyeHeight, dt);
}

test('exercise remains ready inside the home start region and starts on departure', () => {
  const game = createGame();
  const player = createPlayer();
  stepAt(game, player, player.position);
  assert.equal(game.phase, 'ready');
  assert.equal(game.elapsed, 0);

  const start = { ...player.position };
  stepAt(game, player, { ...start, x: start.x + 13 }, start);
  assert.equal(game.phase, 'ready');
  assert.equal(game.elapsed, 0);

  stepAt(game, player, { ...start, x: -860, z: 80 }, start);
  assert.equal(game.phase, 'outbound');
  assert.equal(game.elapsed, FIXED_DT);
  assert.ok(game.events.some(event => event.type === 'depart'));
});

test('passing high above the enemy or home standard does not collect or capture', () => {
  const game = createGame();
  const player = createPlayer();
  game.phase = 'outbound';
  const enemy = flagPosition(ENEMY_FLAG);
  stepAt(game, player, { ...enemy, x: enemy.x + 20, y: enemy.y + 80 }, { ...enemy, x: enemy.x - 20, y: enemy.y + 80 });
  assert.equal(game.phase, 'outbound');

  game.phase = 'carrying';
  const home = flagPosition(HOME_FLAG);
  stepAt(game, player, { ...home, x: home.x + 20, y: home.y + 80 }, { ...home, x: home.x - 20, y: home.y + 80 });
  assert.equal(game.phase, 'carrying');
});

test('swept proximity collects the enemy standard even with endpoints outside its radius', () => {
  const game = createGame();
  const player = createPlayer();
  game.phase = 'outbound';
  const flag = flagPosition(ENEMY_FLAG);
  stepAt(game, player, { ...flag, x: flag.x + 20 }, { ...flag, x: flag.x - 20 });
  assert.equal(game.phase, 'carrying');
  assert.ok(game.events.some(event => event.type === 'pickup'));
});

test('swept return captures once and freezes the completion timer', () => {
  const game = createGame();
  const player = createPlayer();
  game.phase = 'carrying';
  game.elapsed = 12;
  const flag = flagPosition(HOME_FLAG);
  stepAt(game, player, { ...flag, x: flag.x + 20 }, { ...flag, x: flag.x - 20 });
  assert.equal(game.phase, 'complete');
  assert.equal(game.events.filter(event => event.type === 'complete').length, 1);
  const finish = game.elapsed;

  stepAt(game, player, flag, flag, still, 1);
  assert.equal(game.phase, 'complete');
  assert.equal(game.elapsed, finish);
  assert.equal(game.events.filter(event => event.type === 'complete').length, 0);
});

test('reset clears a completed attempt, projectiles, hits, and target cooldowns', () => {
  const game = createGame();
  const originalTarget = { ...game.targets[0].position };
  Object.assign(game, { phase: 'complete', elapsed: 29, hits: 3, cooldown: 0.2, nextId: 8 });
  game.projectiles.push({ id: 7 });
  game.events.push({ type: 'complete' });
  game.targets[0].respawn = 2;
  resetGame(game);
  assert.deepEqual(game, createGame());
  assert.deepEqual(game.targets[0].position, originalTarget);
});

test('a fired projectile hits a visible nearby target and starts its respawn timer', () => {
  const game = createGame();
  const player = createPlayer();
  const target = game.targets[0];
  // One disc is 75 HP. A fresh practice target has 100, so this shot is the killing blow.
  target.hp = 70;
  // The eight-metre firing position is above the local slope, with a clear shot.
  const firingPosition = { x: target.position.x - 8, y: target.position.y - eyeHeight + 0.08, z: target.position.z };
  stepAt(game, player, firingPosition, firingPosition, { ...still, fire: true });
  for (let tick = 0; tick < 20 && game.hits === 0; tick++) {
    stepAt(game, player, firingPosition);
  }
  assert.equal(game.hits, 1);
  assert.ok(target.respawn > 0);
  assert.equal(game.projectiles.length, 0);
  assert.ok(game.events.some(event => event.type === 'damage_applied' && event.kind === 'practice'));
});

test('flag stands are at x = ±900, distinct from the spawn pads, and a carry to the home stand completes the run', () => {
  assert.equal(HOME_FLAG.x, -900);
  assert.equal(HOME_FLAG.z, 0);
  assert.equal(ENEMY_FLAG.x, 900);
  assert.equal(ENEMY_FLAG.z, 0);
  assert.ok(Math.hypot(HOME.x - HOME_FLAG.x, HOME.z - HOME_FLAG.z) > 1);
  assert.ok(Math.hypot(ENEMY.x - ENEMY_FLAG.x, ENEMY.z - ENEMY_FLAG.z) > 1);
  const game = createGame();
  const player = createPlayer();
  game.phase = 'carrying';
  game.elapsed = 40;
  const flag = flagPosition(HOME_FLAG);
  stepAt(game, player, { ...flag, x: flag.x + 20 }, { ...flag, x: flag.x - 20 });
  assert.equal(game.phase, 'complete');
  assert.ok(game.events.some(event => event.type === 'complete'));
});

test('projectiles expire after their maximum lifetime', () => {
  const game = createGame();
  const player = createPlayer();
  game.projectiles.push({ id: 0, age: 6.499, position: { x: 0, y: 500, z: 0 }, velocity: { x: 1, y: 0, z: 0 } });
  stepAt(game, player, player.position);
  assert.equal(game.projectiles.length, 0);
  assert.equal(game.hits, 0);
});
