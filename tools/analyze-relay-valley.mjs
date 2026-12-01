import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { WORLD_SIZE, GRID_SPACING, HOME, ENEMY, heightAt, normalAt } from '../public/terrain.js';
import { ARMOURS, FIXED_DT, createPlayer, stepPlayer } from '../public/physics.js';

// Reproducible geometry/simulation evidence, not a visual or human playtest.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const destination = path.join(root, 'docs/maps');
const round = n => Math.round(n * 1000) / 1000;
const xs = Array.from({length: WORLD_SIZE / 8 + 1}, (_, i) => -WORLD_SIZE / 2 + i * 8);
const zs = [...xs];
const heights = zs.map(z => xs.map(x => round(heightAt(x, z))));
const sample = (x, z = 0) => {
  const n = normalAt(x, z);
  return {x, z, height: round(heightAt(x, z)), gradeTowardPositiveXDegrees: round(Math.atan(-n.x / n.y) * 180 / Math.PI), steepestSlopeDegrees: round(Math.acos(Math.max(-1, Math.min(1, n.y))) * 180 / Math.PI)};
};
const profile = Array.from({length: (ENEMY.x - HOME.x) / 4 + 1}, (_, i) => sample(HOME.x + 4 * i));
const views = [
  {name: 'Home pad', x: -340, z: 0},
  {name: 'Departure', x: -300, z: 0},
  {name: 'Mid-descent', x: -240, z: 0},
  {name: 'First trough', x: -175, z: 0},
  {name: 'Central crest', x: 0, z: 0},
  {name: 'Final approach', x: 300, z: 0},
  {name: 'Enemy pad', x: 340, z: 0},
].map(v => ({...v, ...sample(v.x, v.z)}));
const runs = Object.keys(ARMOURS).map(suit => {
  const player = createPlayer(suit);
  const samples = [];
  let peakKmh = 0;
  for (let tick = 0; tick < 12 / FIXED_DT; tick++) {
    stepPlayer(player, {forward: 1, yaw: -Math.PI / 2, ski: true, jet: false, jumpPressed: tick === 0}, FIXED_DT);
    const speedKmh = Math.hypot(player.velocity.x, player.velocity.y, player.velocity.z) * 3.6;
    peakKmh = Math.max(peakKmh, speedKmh);
    if ((tick + 1) % 120 === 0) samples.push({seconds: round((tick + 1) * FIXED_DT), x: round(player.position.x), y: round(player.position.y), z: round(player.position.z), speedKmh: round(speedKmh), grounded: player.grounded});
  }
  return {suit, peakKmh: round(peakKmh), samples};
});
const review = {
  description: 'Exact current heightfield samples and a scripted forward skiing run. No terrain changes are implied; illustration cameras do not define geometry.',
  source: ['public/terrain.js', 'public/physics.js'],
  units: {coordinates: 'metres, Y up', grade: 'degrees, positive means uphill toward +X', speed: 'km/h, full 3D magnitude'},
  worldSize: WORLD_SIZE, collisionGrid: GRID_SPACING, plotSampleSpacing: 8,
  home: HOME, enemy: ENEMY, xs, zs, heights, profile, views,
  run: {duration: 12, controls: 'W + ski, yaw -PI/2, jets off, one initial jump edge, 120 Hz', results: runs},
  camera: {verticalFovDegrees: 80, horizontalFov16By9: round(2 * Math.atan(Math.tan(40 * Math.PI / 180) * 16 / 9) * 180 / Math.PI), horizontalFov3440By1440: round(2 * Math.atan(Math.tan(40 * Math.PI / 180) * 3440 / 1440) * 180 / Math.PI)},
};
await mkdir(destination, {recursive: true});
await writeFile(path.join(destination, 'terrain-review.json'), JSON.stringify(review, null, 2) + '\n');
console.log(JSON.stringify({views, runs: runs.map(({suit, peakKmh}) => ({suit, peakKmh})), camera: review.camera}, null, 2));
