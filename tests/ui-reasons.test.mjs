import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { equipmentNoticeText } from '../public/equipment-view.js';
import { hasReasonMapping, reasonText, shotRefusalText } from '../public/ui/reasons.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCES = [
  'public/combat.js',
  'public/throwables.js',
  'public/targeting.js',
  'public/packs.js',
  'public/pickups.js',
  'public/stations.js',
  'public/loadouts.js',
  'public/game.js',
];

/** Reason argument index for each rejection helper. Item ids sit in other slots. */
const CALLS = {
  rejectShot: 1,
  rejectThrow: 2,
  rejectPlacement: 2,
  rejectFinder: 2,
  deny: 2,
  stopFinder: 2,
  stopBeam: 2,
  stopVeil: 2,
  cancelRefit: 2,
  fizzleMine: 2,
  stopSustained: 2,
  cancelHandCharge: 2,
  interruptMedkit: 2,
};

const COLON_CODE = /[a-z0-9_]+:[a-z0-9_]+/i;

function strip(source) {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
}

function scanReasonCodes(source) {
  const text = strip(source);
  const codes = new Set();
  const add = (code) => {
    if (code) codes.add(code);
  };
  for (const match of text.matchAll(/reason\s*[:=]\s*['"]([^'"]+)['"]/g)) {
    if (/^[a-z][a-z0-9_]*(?::[a-z0-9_]+)?$/.test(match[1])) add(match[1]);
  }
  // Assignment only. `reason === 'code'` is a comparison, not an emission.
  for (const match of text.matchAll(/reason\s*=(?!=)[^;\n]*/g)) {
    for (const part of match[0].matchAll(/['"]([a-z][a-z0-9_]*(?::[a-z0-9_]+)?)['"]/g)) add(part[1]);
  }
  for (const match of text.matchAll(/reason\s*[:=]\s*`([a-z][a-z0-9_]+):\$\{/g)) add(`${match[1]}:`);
  for (const match of text.matchAll(/reason\s*\|\|\s*['"]([a-z][a-z0-9_]*(?::[a-z0-9_]+)?)['"]/g)) add(match[1]);
  const call = new RegExp(`\\b(${Object.keys(CALLS).join('|')})\\s*\\(([^)]*)\\)`, 'g');
  for (const match of text.matchAll(call)) {
    const expr = match[2].split(',')[CALLS[match[1]]] || '';
    for (const part of expr.matchAll(/['"]([a-z][a-z0-9_]*(?::[a-z0-9_]+)?)['"]/g)) add(part[1]);
  }
  for (const match of text.matchAll(/toolReject\s*=\s*['"]([a-z][a-z0-9_]+)['"]/g)) add(match[1]);
  return [...codes].sort();
}

function scannedCodes() {
  const codes = new Set();
  for (const file of SOURCES) {
    for (const code of scanReasonCodes(fs.readFileSync(path.join(root, file), 'utf8'))) codes.add(code);
  }
  return [...codes].sort();
}

function probe(code) {
  return code.endsWith(':') ? `${code}pulse_sensor` : code;
}

test('every scanned rejection code has a plain-English message', () => {
  const codes = scannedCodes();
  for (const named of [
    'not_ready', 'insufficient_energy', 'no_ammo', 'owner_cap', 'blocked',
    'crowded', 'no_surface', 'pack_required', 'item_requires_light', 'unavailable_pack:',
  ]) {
    assert.ok(codes.includes(named), `scanner missed ${named}`);
  }
  assert.ok(codes.length >= 10);
  for (const code of codes) {
    const sample = probe(code);
    assert.equal(hasReasonMapping(sample), true, sample);
    const message = reasonText(sample);
    assert.ok(message.length > 0, sample);
    assert.equal(message.includes('_'), false, `${sample} -> ${message}`);
    assert.equal(COLON_CODE.test(message), false, `${sample} -> ${message}`);
    assert.equal(message[0], message[0].toUpperCase(), message);
  }
});

test('unknown codes become words and known notices stay player copy', () => {
  assert.equal(hasReasonMapping('totally_unknown_reason'), false);
  assert.equal(reasonText('totally_unknown_reason'), 'Totally unknown reason');
  const odd = reasonText('zz_unknown:tail_code');
  assert.equal(odd, 'Zz unknown tail code');
  assert.equal(odd.includes('_'), false);
  assert.equal(COLON_CODE.test(odd), false);
  assert.equal(reasonText('not_ready'), 'Not ready yet');
  assert.equal(reasonText('insufficient_energy'), 'Not enough suit energy');
  assert.equal(reasonText('no_surface'), 'No surface in reach for a beacon');
  assert.equal(reasonText('unavailable_pack:sentry'), 'Sentry is not available');
  assert.equal(reasonText('unavailable_pack:'), 'That pack is not available');
  assert.equal(shotRefusalText('cooldown'), '');
  assert.equal(shotRefusalText('equipping'), '');
  assert.equal(shotRefusalText('not_implemented'), 'That tool is not available yet.');
  assert.equal(equipmentNoticeText({ type: 'throw_rejected', item: 'mine', reason: 'not_ready' }), 'Mine: not ready yet.');
  assert.equal(equipmentNoticeText({ type: 'throw_rejected', item: 'mine', reason: 'none_carried' }), 'Mine: none carried.');
  assert.equal(equipmentNoticeText({ type: 'placement_rejected', item: 'beacon', reason: 'too_steep' }), 'Beacon: surface too steep.');
  assert.equal(equipmentNoticeText({ type: 'laser_finder_rejected', reason: 'energy' }), 'Laser finder: not enough energy.');
});
