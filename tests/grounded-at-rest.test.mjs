import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, stepSimulation } from '../public/game.js';
import { createPlayer, FIXED_DT } from '../public/physics.js';
import { HOME_APRON, HOME_FACING } from '../public/terrain.js';
import { motionLabel } from '../public/ui/state.js';

test('walking east off the home pad and stopping reads as on foot', () => {
  const game = createGame();
  const player = createPlayer('light');
  const walk = {
    fire: false,
    ski: false,
    jet: false,
    jumpPressed: false,
    forward: 1,
    right: 0,
    yaw: HOME_FACING,
    pitch: 0,
  };
  for (let i = 0; i < Math.round(9 / FIXED_DT); i += 1) stepSimulation(game, player, walk, FIXED_DT);
  const still = { ...walk, forward: 0 };
  for (let i = 0; i < Math.round(1 / FIXED_DT); i += 1) stepSimulation(game, player, still, FIXED_DT);
  assert.ok(player.position.x > HOME_APRON.x + HOME_APRON.radius);
  assert.equal(player.grounded, true);
  assert.equal(motionLabel(player, { jet: false, ski: false }), 'ON FOOT');
});
