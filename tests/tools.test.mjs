import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlayer, FIXED_DT, ARMOURS } from '../public/physics.js';
import { createGame, queueDamage, stepSimulation } from '../public/game.js';
import { layoutById, servicePositions } from '../public/world-layout.js';
import { heightAt } from '../public/terrain.js';
import { rechargeRate } from '../public/resources.js';

const DT = FIXED_DT;
const still = {
  fire: false, ski: false, jet: false, jumpPressed: false, forward: 0, right: 0, yaw: 0, pitch: 0,
};

function near(actual, expected, epsilon = 1e-8) {
  assert.ok(Math.abs(actual - expected) <= epsilon, `${actual} vs ${expected}`);
}

function stand(player, base = 'home') {
  const spot = servicePositions(base)[4];
  player.position = { x: spot.x, y: heightAt(spot.x, spot.z) + 0.035, z: spot.z };
  player.velocity = { x: 0, y: 0, z: 0 };
  player.grounded = true;
}

function hold(player, itemId) {
  const index = player.slots.indexOf(itemId);
  player.selected = itemId;
  player.selectedIndex = index;
  player.equipDelay = 0;
}

test('repair tool rules: energy is spent only on a damaged friendly structure in range with LOS', () => {
  const game = createGame();
  const player = createPlayer('medium');
  stand(player);
  hold(player, 'repair');
  const station = game.stations.find((entry) => entry.id === 'home');
  station.hp = 400;
  player.energy = 1;
  stepSimulation(game, player, { ...still, fire: true }, DT);
  near(station.hp, 400 + 20 * DT);
  near(player.energy, 1 - 0.15 * DT);
  assert.ok(station.hp <= 600);

  const partial = createGame();
  const mender = createPlayer('medium');
  stand(mender);
  hold(mender, 'repair');
  const hurt = partial.stations.find((entry) => entry.id === 'home');
  hurt.hp = 400;
  mender.energy = 0.15 * DT * 0.5;
  stepSimulation(partial, mender, { ...still, fire: true }, DT);
  near(hurt.hp, 400 + 20 * DT * 0.5);
  near(mender.energy, 0);

  const full = createGame();
  const idle = createPlayer('medium');
  stand(idle);
  hold(idle, 'repair');
  const topped = full.stations.find((entry) => entry.id === 'home');
  idle.energy = 0.4;
  stepSimulation(full, idle, { ...still, fire: true }, DT);
  assert.equal(topped.hp, 600);
  near(idle.energy, 0.4 + rechargeRate(ARMOURS.medium, idle.pack) * DT);

  const allyGame = createGame();
  const mechanic = createPlayer('medium');
  mechanic.position = { x: 0, y: 80, z: 0 };
  mechanic.velocity = { x: 0, y: 0, z: 0 };
  hold(mechanic, 'repair');
  mechanic.energy = 0.4;
  const ally = createPlayer('medium', { x: 0, z: -2 });
  ally.id = 'ally';
  ally.position = { x: 0, y: 80, z: -2 };
  ally.hp = 40;
  allyGame.actors = [ally];
  stepSimulation(allyGame, mechanic, { ...still, fire: true }, DT);
  assert.equal(ally.hp, 40);
  near(mechanic.energy, 0.4 + rechargeRate(ARMOURS.medium, mechanic.pack) * DT);
  assert.ok(allyGame.events.some((event) => event.type === 'shot_rejected' && event.reason === 'wrong_target'));

  const pier = layoutById('home').solids.find((solid) => solid.id === 'home-pier-west');
  const walled = createGame();
  const outsider = createPlayer('medium');
  outsider.position = { x: pier.min.x - 1.5, y: pier.min.y + 1.6, z: -18 };
  outsider.velocity = { x: 0, y: 0, z: 0 };
  hold(outsider, 'repair');
  outsider.energy = 0.5;
  const hidden = walled.stations.find((entry) => entry.id === 'home');
  hidden.hp = 200;
  stepSimulation(walled, outsider, { ...still, fire: true, yaw: -Math.PI / 2 }, DT);
  assert.equal(hidden.hp, 200);
  near(outsider.energy, 0.5 + rechargeRate(ARMOURS.medium, outsider.pack) * DT);

  const dry = createGame();
  const empty = createPlayer('medium');
  stand(empty);
  hold(empty, 'repair');
  empty.energy = 0;
  const drained = dry.stations.find((entry) => entry.id === 'home');
  drained.hp = 100;
  stepSimulation(dry, empty, { ...still, fire: true }, DT);
  assert.equal(drained.hp, 100);
  assert.equal(empty.energy, 0);
  stepSimulation(dry, empty, still, DT);
  near(empty.energy, rechargeRate(ARMOURS.medium, empty.pack) * DT);
});

test('medical tool rules: a second friendly actor is healed, never self, a wall, a corpse, or past maximum', () => {
  function pair() {
    const game = createGame();
    const player = createPlayer('medium');
    player.position = { x: 0, y: 80, z: 0 };
    player.velocity = { x: 0, y: 0, z: 0 };
    hold(player, 'medical');
    const ally = createPlayer('medium', { x: 0, z: -2 });
    ally.id = 'ally';
    ally.position = { x: 0, y: 80, z: -2 };
    ally.velocity = { x: 0, y: 0, z: 0 };
    ally.hp = 40;
    game.actors = [ally];
    return { game, player, ally };
  }

  const open = pair();
  open.player.energy = 1;
  stepSimulation(open.game, open.player, { ...still, fire: true }, DT);
  near(open.ally.hp, 40 + 15 * DT);
  near(open.player.energy, 1 - 0.15 * DT);
  assert.equal(open.player.hp, open.player.maxHp);

  const alone = createGame();
  const self = createPlayer('medium');
  self.position = { x: 0, y: 80, z: 0 };
  self.hp = 40;
  self.energy = 0.8;
  hold(self, 'medical');
  stepSimulation(alone, self, { ...still, fire: true }, DT);
  assert.equal(self.hp, 40);
  near(self.energy, 0.8 + rechargeRate(ARMOURS.medium, self.pack) * DT);

  const capped = pair();
  capped.ally.hp = capped.ally.maxHp - 0.01;
  capped.player.energy = 1;
  stepSimulation(capped.game, capped.player, { ...still, fire: true }, DT);
  near(capped.ally.hp, capped.ally.maxHp);
  const spent = 0.15 * DT * (0.01 / (15 * DT));
  near(capped.player.energy, 1 - spent);

  const scaled = pair();
  scaled.player.energy = 0.15 * DT * 0.25;
  stepSimulation(scaled.game, scaled.player, { ...still, fire: true }, DT);
  near(scaled.ally.hp, 40 + 15 * DT * 0.25);
  near(scaled.player.energy, 0);

  const walled = pair();
  walled.player.energy = 0.7;
  walled.game.solids.push({
    id: 'screen',
    min: { x: -1, y: 78, z: -1.2 },
    max: { x: 1, y: 84, z: -0.8 },
  });
  stepSimulation(walled.game, walled.player, { ...still, fire: true }, DT);
  assert.equal(walled.ally.hp, 40);
  near(walled.player.energy, 0.7 + rechargeRate(ARMOURS.medium, walled.player.pack) * DT);

  const corpse = pair();
  corpse.ally.hp = 0;
  corpse.ally.alive = false;
  corpse.player.energy = 0.7;
  stepSimulation(corpse.game, corpse.player, { ...still, fire: true }, DT);
  assert.equal(corpse.ally.hp, 0);
  assert.equal(corpse.ally.alive, false);
  near(corpse.player.energy, 0.7 + rechargeRate(ARMOURS.medium, corpse.player.pack) * DT);

  const dying = pair();
  dying.player.energy = 0.55;
  queueDamage(dying.game, { target: 'actor', id: 'ally', raw: 100 });
  stepSimulation(dying.game, dying.player, { ...still, fire: true }, DT);
  assert.equal(dying.ally.alive, false);
  assert.equal(dying.ally.hp, 0);
  near(dying.player.energy, 0.55 + rechargeRate(ARMOURS.medium, dying.player.pack) * DT);
});
