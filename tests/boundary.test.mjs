import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, stepSimulation } from '../public/game.js';
import { createPlayer, FIXED_DT } from '../public/physics.js';
import { heightAt, WORLD_SIZE, HOME_FLAG } from '../public/terrain.js';

const ticks = (seconds) => Math.round(seconds / FIXED_DT);

function place(player, x, z, { y = null, airborne = false } = {}) {
  player.position.x = x;
  player.position.z = z;
  player.position.y = y == null ? heightAt(x, z) + 0.035 : y;
  player.velocity.x = 0;
  player.velocity.y = 0;
  player.velocity.z = 0;
  player.grounded = !airborne;
}

test('countdown starts when the player is outside the mission area, including high above it', () => {
  const game = createGame();
  const player = createPlayer();
  game.phase = 'outbound';
  place(player, 1600, 40, { y: 800, airborne: true });
  const x = player.position.x;
  for (let i = 0; i < ticks(1); i++) stepSimulation(game, player, { ski: false });
  assert.ok(Math.abs(game.boundaryTime - 5) < 0.02, game.boundaryTime);
  assert.equal(player.position.x, x);
  assert.ok(player.position.y < 800);
  assert.equal(game.phase, 'outbound');
  assert.equal(player.alive, true);
  assert.equal(game.outsideMission, true);
});

test('countdown stops on re-entry, refills at one second per second, and resumes from the partial value', () => {
  const game = createGame();
  const player = createPlayer();
  game.phase = 'outbound';
  place(player, 1600, 0);
  for (let i = 0; i < ticks(2); i++) stepSimulation(game, player, {});
  assert.ok(Math.abs(game.boundaryTime - 4) < 0.02, game.boundaryTime);
  place(player, HOME_FLAG.x, HOME_FLAG.z);
  for (let i = 0; i < ticks(1); i++) stepSimulation(game, player, {});
  assert.equal(game.outsideMission, false);
  assert.ok(Math.abs(game.boundaryTime - 5) < 0.02, game.boundaryTime);
  place(player, 1700, -20);
  for (let i = 0; i < ticks(0.5); i++) stepSimulation(game, player, {});
  assert.ok(Math.abs(game.boundaryTime - 4.5) < 0.02, game.boundaryTime);
  assert.ok(game.boundaryTime < 6);
});

test('at zero the attempt is failed, the player stays put, and it waits for restart', () => {
  const game = createGame();
  const player = createPlayer();
  game.phase = 'outbound';
  game.boundaryTime = FIXED_DT;
  place(player, 1600, 10);
  stepSimulation(game, player, { forward: 1, yaw: -Math.PI / 2, ski: true });
  assert.equal(game.phase, 'failed');
  assert.equal(player.alive, false);
  assert.equal(player.hp, 0);
  const parked = { x: player.position.x, y: player.position.y, z: player.position.z };
  stepSimulation(game, player, { forward: 1, yaw: -Math.PI / 2, ski: true, jet: true });
  stepSimulation(game, player, { forward: 1, yaw: 0, ski: true });
  assert.equal(player.position.x, parked.x);
  assert.equal(player.position.y, parked.y);
  assert.equal(player.position.z, parked.z);
  assert.equal(game.phase, 'failed');
  assert.equal(game.events.length, 0);
});

test('a carrier leaving the mission area loses the flag at once and the phase returns to outbound', () => {
  const game = createGame();
  const player = createPlayer();
  game.phase = 'carrying';
  game.boundaryTime = 6;
  place(player, 1600, 0);
  stepSimulation(game, player, {});
  assert.equal(game.phase, 'outbound');
  assert.equal(player.alive, true);
  assert.ok(game.events.some((event) => event.type === 'flag_returned'));
  assert.ok(game.boundaryTime < 6);
  assert.ok(game.boundaryTime > 5);
});

test('entering the last 20 m of terrain fails the attempt immediately', () => {
  const game = createGame();
  const player = createPlayer();
  game.phase = 'carrying';
  game.boundaryTime = 6;
  place(player, WORLD_SIZE / 2 - 10, 0);
  stepSimulation(game, player, {});
  assert.equal(game.phase, 'failed');
  assert.equal(player.alive, false);
  assert.ok(game.events.some((event) => event.type === 'player_died' && event.cause === 'terrain-edge'));
  assert.ok(game.events.some((event) => event.type === 'flag_returned'));
  assert.equal(game.boundaryTime, 6);
});

test('a completed run stays complete outside the mission area and the player is not moved', () => {
  const game = createGame();
  const player = createPlayer();
  game.phase = 'complete';
  game.elapsed = 70;
  player.position.x = 1800;
  player.position.y = 400;
  player.position.z = 40;
  const parked = { x: player.position.x, y: player.position.y, z: player.position.z };
  stepSimulation(game, player, { forward: 1, ski: true, jet: true, yaw: -Math.PI / 2 });
  assert.equal(game.phase, 'complete');
  assert.equal(game.elapsed, 70);
  assert.equal(player.alive, true);
  assert.equal(player.position.x, parked.x);
  assert.equal(player.position.y, parked.y);
  assert.equal(player.position.z, parked.z);
});
