import test from 'node:test';
import assert from 'node:assert/strict';
import { audibleObjectiveCues, claimObjectiveCue, landingAudioGain, movementAudioTargets, objectiveCueAsset } from '../public/audio.js';

const player = (velocity, extra = {}) => ({ velocity, grounded: true, jetting: false, ...extra });

test('ski sound requires ground contact and held ski; wind remains audible in flight', () => {
  const moving = player({ x: 30, y: 0, z: 0 });
  assert.ok(movementAudioTargets(moving, true).skiGain > 0);
  assert.equal(movementAudioTargets(moving, false).skiGain, 0);
  const airborne = movementAudioTargets({ ...moving, grounded: false }, true);
  assert.equal(airborne.skiGain, 0);
  assert.ok(airborne.windGain > 0);
});

test('ground contact mix follows tangent speed, while vertical falling contributes to wind', () => {
  const normal = { x: .6, y: .8, z: 0 };
  const pureNormal = movementAudioTargets(player({ x: 18, y: 24, z: 0 }), true, normal);
  assert.ok(pureNormal.tangentSpeed < 1e-6);
  assert.equal(pureNormal.skiGain, 0);
  const falling = movementAudioTargets(player({ x: 0, y: -30, z: 0 }, { grounded: false }), false);
  assert.equal(falling.speed, 30);
  assert.ok(falling.windGain > 0);
});

test('jet audio follows actual thrust, independent of speed or stored energy', () => {
  const stopped = player({ x: 0, y: 0, z: 0 }, { jetting: true, energy: 0 });
  assert.equal(movementAudioTargets(stopped, false).jetGain, .52);
  stopped.jetting = false;
  assert.equal(movementAudioTargets(stopped, false).jetGain, 0);
});

test('paused state is silent and movement layers remain bounded at exceptional speeds', () => {
  const fast = player({ x: 200, y: 40, z: 10 }, { jetting: true });
  const quiet = movementAudioTargets(fast, true, { x: 0, y: 1, z: 0 }, false);
  assert.equal(quiet.skiGain, 0); assert.equal(quiet.windGain, 0); assert.equal(quiet.jetGain, 0);
  const mix = movementAudioTargets(fast, true);
  assert.equal(mix.skiGain, .42); assert.equal(mix.windGain, .38);
  assert.equal(mix.skiRate, 1.25); assert.equal(mix.windRate, 1.15);
  const slow = movementAudioTargets(player({ x: 1, y: 0, z: 0 }), true);
  assert.equal(slow.skiGain, 0); assert.equal(slow.windGain, 0);
});

test('landing responds to incoming normal velocity and ignores tangential travel', () => {
  assert.equal(landingAudioGain({ x: 50, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }), 0);
  assert.ok(landingAudioGain({ x: 50, y: 0, z: 0 }, { x: -.6, y: .8, z: 0 }) > 0);
  assert.equal(landingAudioGain({ x: 0, y: -1, z: 0 }, { x: 0, y: 1, z: 0 }), 0);
  assert.equal(landingAudioGain({ x: 0, y: -14, z: 0 }, { x: 0, y: 1, z: 0 }), .42);
  assert.equal(landingAudioGain({ x: 0, y: 14, z: 0 }, { x: 0, y: 1, z: 0 }), 0);
});

test('an objective cue is claimed once and muted playback shows no cue', () => {
  const pickup = { id: 's:1:0', type: 'flag.local_pickup' };
  const complete = { id: 's:2:0', type: 'exercise.complete' };
  const depart = { id: 's:1:1', type: 'exercise.depart' };
  assert.equal(objectiveCueAsset(depart), null);
  assert.equal(objectiveCueAsset(pickup).id, 'flag-pickup');
  assert.equal(objectiveCueAsset(complete).id, 'flag-capture');
  const seen = new Set();
  assert.equal(claimObjectiveCue(seen, pickup).id, 'flag-pickup');
  assert.equal(claimObjectiveCue(seen, pickup), null);
  assert.equal(claimObjectiveCue(seen, complete).id, 'flag-capture');
  const again = audibleObjectiveCues([pickup, complete, depart], { seen });
  assert.deepEqual(again, []);
  const muted = audibleObjectiveCues([pickup, complete], { enabled: false, seen: new Set() });
  assert.deepEqual(muted, []);
});
