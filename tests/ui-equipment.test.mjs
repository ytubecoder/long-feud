import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createPlayer, FIXED_DT } from '../public/physics.js';
import { createGame, queueDamage, stepSimulation } from '../public/game.js';
import { editorHeldItems, validateLoadout } from '../public/loadouts.js';
import { PACKS } from '../public/packs.js';
import { WEAPONS } from '../public/weapons.js';
import { createPresetBook } from '../public/presets.js';
import { queuePreset } from '../public/stations.js';
import { adaptState } from '../public/ui/state.js';
import {
  HUD_METRICS,
  MEDIUM_SLOT_LABELS,
  crosshairExclusion,
  equipmentLabelInk,
  layoutBands,
  paintedTextLines,
  projectHud,
  rectsOverlap,
  separatedBy,
  slotRowWidth,
  textLine,
  touchControlRects,
} from '../public/ui/hud.js';
import { editorView } from '../public/ui/loadouts.js';
import {
  createEventLog, ingestSimulationTick, visibleNotifications,
} from '../public/ui/events.js';
import { fresh, hold, standInBay, step, still } from './fixtures/ui-fixtures.mjs';

const DT = FIXED_DT;
const SHORT = Object.freeze({
  disc: 'DISC',
  chaingun: 'CHAIN',
  grenade: 'G.L.',
  repair: 'REPAIR',
  medical: 'MED',
  mortar: 'MORTAR',
});
const REASON_LABEL = Object.freeze({
  no_target: 'No target',
  wrong_target: 'Wrong target',
  blocked: 'Blocked',
  full: 'Already full',
  self: 'Cannot target yourself',
  dead: 'Target is down',
});
const VIEWPORTS = [
  { width: 1280, height: 720, coarse: false },
  { width: 1920, height: 1080, coarse: false },
  { width: 667, height: 375, coarse: false },
  { width: 390, height: 780, coarse: true },
  { width: 844, height: 390, coarse: true },
  { width: 932, height: 430, coarse: true },
  { width: 568, height: 320, coarse: true },
  { width: 3440, height: 1440, coarse: false },
  { width: 1024, height: 768, coarse: false },
];
const SUIT_ROWS = Object.freeze({
  light: Object.freeze(['DISC', 'CHAIN', 'G.L.']),
  heavy: Object.freeze(['DISC', 'G.L.', 'MORTAR', 'REPAIR']),
  medium: MEDIUM_SLOT_LABELS,
});

function memory() {
  const map = new Map();
  return {
    getItem(key) { return map.has(key) ? map.get(key) : null; },
    setItem(key, value) { map.set(key, value); },
  };
}

function shown(game, player, input = still()) {
  return projectHud(adaptState(game, player, input));
}

function occupied(player) {
  return player.slots.filter((id) => id != null && id !== '');
}

function allyInFront(hp, alive = true) {
  const ally = createPlayer('medium', { x: 0, z: -2 });
  ally.id = 'ally';
  ally.position = { x: 0, y: 80, z: -2 };
  ally.velocity = { x: 0, y: 0, z: 0 };
  ally.hp = hp;
  ally.alive = alive;
  return ally;
}

function screen(game) {
  game.solids.push({
    id: 'screen',
    min: { x: -1, y: 78, z: -1.2 },
    max: { x: 1, y: 84, z: -0.8 },
  });
}

function loft(player) {
  player.position = { x: 0, y: 200, z: 0 };
  player.velocity = { x: 0, y: 0, z: 0 };
  player.grounded = false;
}

function commitRefit(game, player, preset) {
  queuePreset(player, preset);
  step(game, player, still({ refitPressed: true }));
  for (let tick = 0; tick < 41; tick += 1) step(game, player);
}

function notes(game, player) {
  const log = createEventLog();
  const accepted = ingestSimulationTick(log, game, player);
  const visible = visibleNotifications(log);
  const rows = [...visible.objective, ...visible.localResult, ...visible.refusal, ...visible.recovery];
  return { accepted, rows, texts: rows.map((row) => row.text) };
}

function gear(player) {
  return {
    slots: player.slots.map((id) => id),
    selected: player.selected,
    selectedIndex: player.selectedIndex,
    ammo: { ...player.ammo },
    itemState: JSON.parse(JSON.stringify(player.itemState)),
    pack: player.pack,
    energy: player.energy,
    shieldActive: player.shieldActive,
    equipDelay: player.equipDelay,
  };
}

function shareY(a, b) {
  return a.y < b.y + b.height && a.y + a.height > b.y;
}

function inside(inner, outer) {
  return inner.x >= outer.x - 0.01
    && inner.y >= outer.y - 0.01
    && inner.x + inner.width <= outer.x + outer.width + 0.01
    && inner.y + inner.height <= outer.y + outer.height + 0.01;
}

test('slots follow the occupied loadout, the registry name and a real refit', () => {
  for (const suit of ['light', 'medium', 'heavy']) {
    const { game, player } = fresh(suit);
    step(game, player);
    const view = adaptState(game, player, still());
    const ids = occupied(player);
    assert.deepEqual(view.equipment.slots.map((slot) => slot.id), ids);
    assert.deepEqual(view.equipment.slots.map((slot) => slot.slot), ids.map((id) => player.slots.indexOf(id) + 1));
    assert.equal(view.equipment.slots.some((slot) => slot.id == null), false);
    assert.equal(view.equipment.selected.id, player.selected);
    const hud = projectHud(view);
    assert.equal(hud.selectedName, WEAPONS[player.selected].name);
    hud.slots.forEach((slot, index) => {
      const weapon = WEAPONS[ids[index]];
      assert.equal(slot.id, ids[index]);
      assert.equal(slot.slot, player.slots.indexOf(ids[index]) + 1);
      assert.equal(slot.name, weapon.name);
      assert.equal(slot.abbr, SHORT[ids[index]]);
      const described = view.equipment.slots[index];
      if (weapon.kind === 'tool') {
        assert.equal(described.resource.kind, 'energy');
        assert.equal(described.resource.count, null);
        assert.equal(weapon.resource, null);
      } else {
        assert.equal(described.resource.kind, 'ammo');
        assert.equal(described.resource.id, weapon.resource);
        assert.equal(described.resource.count, player.ammo[weapon.resource]);
      }
    });
  }

  const dropped = fresh('medium');
  standInBay(dropped.player);
  hold(dropped.player, 'medical');
  const book = createPresetBook(memory());
  book.select('medium');
  const saved = book.edit('medium', { items: ['disc', 'chaingun', 'grenade'] });
  assert.equal(saved.saved, true);
  commitRefit(dropped.game, dropped.player, book.selected());
  assert.deepEqual(dropped.player.slots, ['disc', 'chaingun', 'grenade', null, null]);
  assert.equal(dropped.player.selected, 'disc');
  const afterDrop = adaptState(dropped.game, dropped.player, still());
  assert.deepEqual(afterDrop.equipment.slots.map((slot) => slot.id), ['disc', 'chaingun', 'grenade']);
  assert.deepEqual(afterDrop.equipment.slots.map((slot) => slot.slot), [1, 2, 3]);
  assert.equal(afterDrop.equipment.selected.id, 'disc');
  assert.equal(afterDrop.equipment.slots.some((slot) => slot.id === 'repair' || slot.id === 'medical'), false);

  const kept = fresh('medium');
  standInBay(kept.player);
  hold(kept.player, 'chaingun');
  const keptBook = createPresetBook(memory());
  keptBook.select('medium');
  keptBook.edit('medium', { items: ['chaingun', 'grenade'] });
  commitRefit(kept.game, kept.player, keptBook.selected());
  assert.equal(kept.player.selected, 'chaingun');
  const afterKeep = adaptState(kept.game, kept.player, still());
  assert.deepEqual(afterKeep.equipment.slots.map((slot) => [slot.slot, slot.id]), [[1, 'chaingun'], [2, 'grenade']]);
  assert.equal(afterKeep.equipment.selected.id, 'chaingun');
  assert.equal(projectHud(afterKeep).selectedName, WEAPONS.chaingun.name);
});

test('a number key for an empty or missing slot does not change the selection', () => {
  const { game, player } = fresh('light');
  step(game, player);
  const before = shown(game, player);
  const selected = player.selected;
  const slots = player.slots.map((id) => id);
  for (const key of [4, 5]) {
    step(game, player, still({ slotPressed: key }));
    assert.equal(player.selected, selected);
    assert.deepEqual(player.slots, slots);
    assert.equal(game.events.some((event) => event.type === 'selection_rejected' && event.slot === key), true);
    const hud = shown(game, player);
    assert.deepEqual(hud.slots.map((slot) => [slot.slot, slot.id, slot.selected]), before.slots.map((slot) => [slot.slot, slot.id, slot.selected]));
    assert.equal(hud.selectedName, before.selectedName);
  }

  const refit = fresh('medium');
  standInBay(refit.player);
  const book = createPresetBook(memory());
  book.select('medium');
  book.edit('medium', { items: ['disc', 'chaingun', 'grenade'] });
  commitRefit(refit.game, refit.player, book.selected());
  assert.equal(refit.player.slots[3], null);
  const parked = shown(refit.game, refit.player);
  step(refit.game, refit.player, still({ slotPressed: 4 }));
  assert.equal(refit.player.selected, 'disc');
  assert.equal(refit.player.selectedIndex, 0);
  const stillThere = shown(refit.game, refit.player);
  assert.deepEqual(stillThere.slots, parked.slots);
  assert.equal(stillThere.selectedName, parked.selectedName);
});

test('zero ammo, refire, equip delay and energy starvation use different labels', () => {
  const dry = fresh('light');
  hold(dry.player, 'disc');
  dry.player.ammo.disc = 0;
  dry.player.equipDelay = 0;
  dry.player.itemState.disc.cooldown = 0;
  step(dry.game, dry.player);
  const dryHud = shown(dry.game, dry.player);
  assert.equal(dry.player.ammo.disc, 0);
  assert.equal(WEAPONS.disc.kind === 'tool', false);
  assert.equal(dryHud.readiness, 'NO AMMO');
  assert.equal(dryHud.resourceValue, '0');
  assert.equal(dryHud.selectedName, WEAPONS.disc.name);

  const both = fresh('light');
  hold(both.player, 'disc');
  both.player.ammo.disc = 0;
  both.player.itemState.disc.cooldown = WEAPONS.disc.shotInterval;
  both.player.equipDelay = 0;
  step(both.game, both.player);
  assert.ok(both.player.itemState.disc.cooldown > 0);
  assert.equal(both.player.ammo.disc, 0);
  assert.equal(shown(both.game, both.player).readiness, 'NO AMMO');

  const fired = fresh('light');
  step(fired.game, fired.player, still({ fire: true }));
  assert.equal(fired.player.ammo.disc, 14);
  assert.ok(fired.player.itemState.disc.cooldown > 0);
  step(fired.game, fired.player);
  const cooling = shown(fired.game, fired.player);
  assert.ok(fired.player.itemState.disc.cooldown > 0);
  assert.ok(fired.player.ammo.disc > 0);
  assert.equal(cooling.readiness, 'COOLDOWN');
  assert.equal(cooling.resourceValue, String(fired.player.ammo.disc));
  assert.notEqual(cooling.readiness, 'NO AMMO');

  const arming = fresh('light');
  step(arming.game, arming.player, still({ slotPressed: 2 }));
  assert.equal(arming.player.selected, 'chaingun');
  assert.equal(arming.player.equipDelay, 0.25);
  const armingHud = shown(arming.game, arming.player);
  assert.equal(armingHud.readiness, 'EQUIPPING');
  assert.equal(armingHud.selectedName, WEAPONS.chaingun.name);
  assert.equal(armingHud.resourceValue, String(arming.player.ammo[WEAPONS.chaingun.resource]));

  const starved = fresh('medium');
  starved.player.position = { x: 0, y: 80, z: 0 };
  starved.player.velocity = { x: 0, y: 0, z: 0 };
  hold(starved.player, 'medical');
  starved.player.energy = 0;
  starved.player.equipDelay = 0;
  const patient = allyInFront(40);
  const patientHp = patient.hp;
  starved.game.actors = [patient];
  const beam = still({ fire: true, yaw: 0 });
  step(starved.game, starved.player, beam);
  assert.equal(starved.game.toolReject, '');
  assert.equal(starved.player.energy, 0);
  assert.equal(patient.hp, patientHp);
  const starvedView = adaptState(starved.game, starved.player, beam);
  assert.equal(starvedView.equipment.selected.resource.kind, 'energy');
  assert.equal(starvedView.equipment.selected.resource.energyFunded, false);
  assert.equal(starvedView.equipment.selected.resource.count, null);
  assert.equal(WEAPONS.medical.kind, 'tool');
  assert.equal(WEAPONS.medical.resource, null);
  const starvedHud = projectHud(starvedView);
  assert.equal(starvedHud.readiness, 'NO ENERGY');
  assert.equal(starvedHud.resourceValue, 'ENERGY');
  assert.equal(starvedHud.selectedName, WEAPONS.medical.name);

  const labels = [dryHud.readiness, cooling.readiness, armingHud.readiness, starvedHud.readiness];
  assert.deepEqual(labels, ['NO AMMO', 'COOLDOWN', 'EQUIPPING', 'NO ENERGY']);
  assert.equal(new Set(labels).size, 4);
});

test('repair and medical show ENERGY and one label per reject reason', () => {
  function run(setup, input) {
    const game = createGame();
    const player = createPlayer('medium');
    setup(game, player);
    const fired = { ...still(), ...input, fire: true };
    stepSimulation(game, player, fired, DT);
    const view = adaptState(game, player, fired);
    const hud = projectHud(view);
    return { game, player, view, hud };
  }

  const cases = [
    ['repair', 'no_target', (game, player) => { loft(player); hold(player, 'repair'); }, { pitch: 0.2 }],
    ['repair', 'wrong_target', (game, player) => {
      player.position = { x: 0, y: 80, z: 0 };
      player.velocity = { x: 0, y: 0, z: 0 };
      hold(player, 'repair');
      game.actors = [allyInFront(40)];
    }, { yaw: 0 }],
    ['repair', 'blocked', (game, player) => {
      player.position = { x: 0, y: 80, z: 0 };
      player.velocity = { x: 0, y: 0, z: 0 };
      hold(player, 'repair');
      game.actors = [allyInFront(40)];
      screen(game);
    }, { yaw: 0 }],
    ['repair', 'full', (game, player) => {
      standInBay(player);
      hold(player, 'repair');
      const station = game.stations.find((entry) => entry.id === 'home');
      station.hp = station.maxHp;
    }, { yaw: 0 }],
    ['medical', 'no_target', (game, player) => { loft(player); hold(player, 'medical'); }, { pitch: 0.2 }],
    ['medical', 'wrong_target', (game, player) => { standInBay(player); hold(player, 'medical'); }, { yaw: 0 }],
    ['medical', 'blocked', (game, player) => {
      player.position = { x: 0, y: 80, z: 0 };
      player.velocity = { x: 0, y: 0, z: 0 };
      hold(player, 'medical');
      game.actors = [allyInFront(40)];
      screen(game);
    }, { yaw: 0 }],
    ['medical', 'full', (game, player) => {
      player.position = { x: 0, y: 80, z: 0 };
      player.velocity = { x: 0, y: 0, z: 0 };
      hold(player, 'medical');
      const ally = allyInFront(0);
      ally.hp = ally.maxHp;
      game.actors = [ally];
    }, { yaw: 0 }],
    ['medical', 'self', (game, player) => {
      player.position = { x: 0, y: 80, z: 0 };
      player.velocity = { x: 0, y: 0, z: 0 };
      player.hp = 40;
      hold(player, 'medical');
    }, { yaw: 0, pitch: -1.2 }],
    ['medical', 'dead', (game, player) => {
      player.position = { x: 0, y: 80, z: 0 };
      player.velocity = { x: 0, y: 0, z: 0 };
      hold(player, 'medical');
      game.actors = [allyInFront(0, false)];
    }, { yaw: 0 }],
  ];

  const seen = new Map();
  for (const [tool, reason, setup, input] of cases) {
    const result = run(setup, input);
    assert.equal(result.game.toolReject, reason, tool);
    assert.equal(result.view.equipment.selected.id, tool);
    assert.equal(result.view.equipment.selected.resource.kind, 'energy');
    assert.equal(result.view.equipment.selected.resource.count, null);
    assert.equal(result.hud.resourceValue, 'ENERGY');
    assert.equal(result.hud.selectedName, WEAPONS[tool].name);
    assert.equal(result.hud.readiness, REASON_LABEL[reason]);
    assert.equal(seen.has(reason) ? seen.get(reason) : result.hud.readiness, result.hud.readiness);
    seen.set(reason, result.hud.readiness);
  }
  assert.deepEqual([...seen.keys()].sort(), Object.keys(REASON_LABEL).sort());
  assert.equal(new Set(seen.values()).size, seen.size);

  const invalid = run((game, player) => {
    player.position = { x: 0, y: 80, z: 0 };
    player.velocity = { x: 0, y: 0, z: 0 };
    player.hp = 40;
    hold(player, 'medical');
  }, { yaw: 0, pitch: -1.2 });
  assert.equal(invalid.player.hp, 40);
  assert.equal(invalid.game.events.some((event) => event.type === 'healing_applied'), false);
  const presented = notes(invalid.game, invalid.player);
  assert.equal(presented.texts.some((text) => /Healing complete|healed/i.test(text)), false);
  assert.equal(presented.accepted.some((cue) => cue.type === 'medkit.complete'), false);

  const missed = run((game, player) => { loft(player); hold(player, 'medical'); player.hp = 40; }, { pitch: 0.2 });
  assert.equal(missed.player.hp, 40);
  assert.equal(missed.game.events.some((event) => event.type === 'healing_applied'), false);
  assert.equal(notes(missed.game, missed.player).texts.some((text) => /Healing complete/i.test(text)), false);

  const aimedAway = run((game, player) => {
    loft(player);
    hold(player, 'medical');
    player.energy = 0;
  }, { pitch: 0.2 });
  assert.equal(aimedAway.game.toolReject, 'no_target');
  assert.equal(aimedAway.hud.readiness, 'No target');
  assert.notEqual(aimedAway.hud.readiness, 'NO ENERGY');
});

test('a medkit changes the medkit count and hp only', () => {
  const treated = fresh('medium');
  const control = fresh('medium');
  treated.player.hp = 50;
  control.player.hp = 50;
  const beforeTools = gear(treated.player);
  assert.deepEqual(gear(control.player), beforeTools);
  step(treated.game, treated.player, still({ medkitPressed: true }));
  step(control.game, control.player);
  assert.equal(treated.player.medkits, 0);
  assert.equal(control.player.medkits, 1);
  assert.ok(treated.player.hp > 50);
  assert.equal(control.player.hp, 50);
  assert.ok(treated.player.hp > control.player.hp);
  assert.deepEqual(gear(treated.player), gear(control.player));
  assert.deepEqual(gear(treated.player), beforeTools);
  const treatedHud = shown(treated.game, treated.player);
  const controlHud = shown(control.game, control.player);
  assert.equal(treatedHud.readiness, controlHud.readiness);
  assert.equal(treatedHud.resourceValue, controlHud.resourceValue);
  assert.deepEqual(treatedHud.slots, controlHud.slots);
  assert.equal(treatedHud.packText, controlHud.packText);
  assert.notEqual(treatedHud.medkitText, controlHud.medkitText);
  assert.match(treatedHud.medkitText, /^MEDKIT HEALING/);
  assert.equal(controlHud.medkitText, 'MEDKIT 1');
  assert.equal(adaptState(treated.game, treated.player, still()).equipment.medkit.count, 0);
  assert.equal(adaptState(control.game, control.player, still()).equipment.medkit.count, 1);
});

test('shield reads OFF, ACTIVE and the real lockout, and only non-self hits show absorb', () => {
  const { game, player } = fresh('medium');
  player.pack = 'shield';
  step(game, player);
  assert.equal(shown(game, player).packText, 'SHIELD · OFF');
  assert.equal(player.shieldActive, false);
  step(game, player, still({ shieldPressed: true }));
  assert.equal(player.shieldActive, true);
  assert.equal(shown(game, player).packText, 'SHIELD · ACTIVE');
  const hp = player.hp;
  const energy = player.energy;
  queueDamage(game, { raw: 10 });
  step(game, player);
  assert.equal(player.hp, hp);
  assert.ok(player.energy < energy);
  assert.equal(player.shieldActive, true);
  assert.equal(game.events.filter((event) => event.type === 'shield_absorbed').length, 1);
  assert.equal(game.events.some((event) => event.type === 'shield_depleted'), false);
  const absorbed = notes(game, player);
  const shieldRows = absorbed.rows.filter((row) => row.type === 'hit.shield' || row.text === 'Shield absorbed');
  assert.equal(shieldRows.length, 1);
  assert.equal(shieldRows[0].text, 'Shield absorbed');
  assert.equal(shown(game, player).packText, 'SHIELD · ACTIVE');

  const spent = fresh('medium');
  spent.player.pack = 'shield';
  spent.player.shieldActive = true;
  spent.player.energy = 0.02;
  const beforeHp = spent.player.hp;
  queueDamage(spent.game, { raw: 50 });
  step(spent.game, spent.player);
  assert.equal(spent.player.shieldActive, false);
  assert.equal(spent.player.shieldDepleted, true);
  assert.equal(spent.player.shieldLockout, 1);
  assert.equal(spent.player.energy, 0);
  assert.ok(spent.player.hp < beforeHp);
  assert.equal(shown(spent.game, spent.player).packText, 'SHIELD · LOCKED');

  const blast = fresh('medium');
  blast.player.pack = 'shield';
  blast.player.shieldActive = true;
  blast.player.energy = 1;
  const blastHp = blast.player.hp;
  blast.game.projectiles.push({
    id: 1,
    age: 1,
    weaponId: 'disc',
    position: { x: blast.player.position.x + 0.15, y: blast.player.position.y + 0.9, z: blast.player.position.z },
    aim: { x: -1, y: 0, z: 0 },
    shooterVelocity: { x: 0, y: 0, z: 0 },
  });
  step(blast.game, blast.player);
  assert.ok(blast.player.hp < blastHp);
  assert.equal(blast.player.alive, true);
  assert.equal(blast.game.events.some((event) => event.type === 'shield_absorbed'), false);
  assert.equal(blast.game.events.some((event) => event.type === 'damage_applied' && event.self === true && event.absorbed === 0), true);
  const blastNotes = notes(blast.game, blast.player);
  assert.equal(blastNotes.accepted.some((cue) => cue.type === 'hit.shield'), false);
  assert.equal(blastNotes.texts.some((text) => text === 'Shield absorbed'), false);
});

test('Q on a suit or pack without a shield leaves the pack state', () => {
  const light = fresh('light');
  const lightPack = light.player.pack;
  const lightActive = light.player.shieldActive;
  step(light.game, light.player, still({ shieldPressed: true }));
  assert.equal(light.player.pack, lightPack);
  assert.equal(light.player.shieldActive, lightActive);
  assert.equal(light.game.events.some((event) => event.type === 'shot_rejected' && event.reason === 'shield_illegal'), true);
  assert.equal(shown(light.game, light.player).packText, 'ENERGY · PASSIVE');
  const lightNotes = notes(light.game, light.player);
  assert.equal(lightNotes.texts.some((text) => text === 'Shield absorbed'), false);
  assert.ok(lightNotes.texts.includes('Shield is not available.'));

  const passive = fresh('medium');
  assert.equal(passive.player.pack, 'energy');
  step(passive.game, passive.player, still({ shieldPressed: true }));
  assert.equal(passive.player.pack, 'energy');
  assert.equal(passive.player.shieldActive, false);
  assert.equal(passive.game.events.some((event) => event.type === 'shot_rejected' && event.reason === 'passive_pack'), true);
  assert.equal(shown(passive.game, passive.player).packText, 'ENERGY · PASSIVE');
  assert.ok(notes(passive.game, passive.player).texts.includes('That pack is passive.'));
});

test('editor pack and slot options are the ones the validator accepts', () => {
  for (const suit of ['light', 'medium', 'heavy']) {
    const book = createPresetBook(memory());
    book.select(suit);
    const view = editorView(createPlayer(suit), book);
    const items = editorHeldItems(suit).filter((id) => validateLoadout(suit, { items: [id], pack: 'energy', medkits: 1 }).ok);
    const packs = Object.keys(PACKS).filter((id) => validateLoadout(suit, { items: [], pack: id, medkits: 1 }).ok);
    assert.deepEqual(view.items.map((row) => row.id), items);
    assert.deepEqual(view.packs.map((row) => row.id), packs);
    for (const row of view.items) assert.equal(row.name, WEAPONS[row.id].name);
    for (const row of view.packs) assert.equal(row.name, PACKS[row.id].displayName || PACKS[row.id].name);
  }

  const heavyBook = createPresetBook(memory());
  heavyBook.select('heavy');
  const heavy = editorView(createPlayer('heavy'), heavyBook);
  assert.equal(heavy.items.some((row) => row.id === 'mortar'), true);
  assert.equal(heavy.packs.some((row) => row.id === 'shield'), true);

  const lightBook = createPresetBook(memory());
  const draft = { armourId: 'light', items: ['disc', 'mortar'], packId: 'shield', name: 'Light' };
  const illegal = editorView(createPlayer('light'), lightBook, draft);
  assert.equal(illegal.issue.reason, 'mortar_requires_heavy');
  assert.match(illegal.issue.message, /Mortar requires Heavy/);
  assert.equal(illegal.items.some((row) => row.id === 'mortar'), false);
  assert.equal(illegal.packs.some((row) => row.id === 'shield'), false);
  assert.equal(validateLoadout('light', { items: ['mortar'], pack: 'energy', medkits: 1 }).ok, false);
  assert.equal(validateLoadout('light', { items: [], pack: 'shield', medkits: 1 }).reason, 'shield_requires_medium_or_heavy');
  assert.equal(validateLoadout('medium', { items: [], pack: 'shield', medkits: 1 }).ok, true);
  assert.equal(validateLoadout('heavy', { items: ['mortar'], pack: 'energy', medkits: 1 }).ok, true);
});

test('equipment labels clear the other groups at every mandated viewport', () => {
  const sentences = ['ENERGY · PASSIVE', 'SHIELD · DEPLETED'];
  for (const viewport of VIEWPORTS) {
    for (const drill of [false, true]) {
      const where = `${viewport.width}x${viewport.height} ${drill ? 'drill' : 'exercise'}`;
      const bands = layoutBands(viewport, { coarse: viewport.coarse, drill });
      const equipment = bands.equipment;
      assert.ok(equipment && equipment.width > 0 && equipment.height > 0, where);
      const groups = ['wordmark', 'menu', 'clock', 'objective', 'resource', 'hint', 'joystick', 'actions', 'drillStation', 'station', 'notice'];
      for (const key of groups) {
        if (!bands[key]) continue;
        assert.equal(rectsOverlap(equipment, bands[key]), false, `${where} equipment overlaps ${key}`);
      }
      assert.equal(rectsOverlap(equipment, crosshairExclusion(viewport)), false, `${where} equipment overlaps the crosshair`);
      if (viewport.coarse) {
        const touch = touchControlRects(viewport);
        assert.equal(rectsOverlap(equipment, touch.joystick), false, `${where} equipment overlaps the joystick`);
        assert.equal(rectsOverlap(equipment, touch.actions), false, `${where} equipment overlaps the touch actions`);
        for (const button of touch.buttons) {
          assert.equal(rectsOverlap(equipment, button), false, `${where} equipment overlaps ${button.id}`);
        }
      }
      if (viewport.coarse && viewport.width > viewport.height) {
        const band = {
          x: 0,
          y: viewport.height * HUD_METRICS.aimBandTop,
          width: viewport.width,
          height: viewport.height * (HUD_METRICS.aimBandBottom - HUD_METRICS.aimBandTop),
        };
        assert.equal(rectsOverlap(equipment, band), false, `${where} equipment sits in the aiming band`);
      }
      assert.ok(Array.isArray(bands.equipmentCopy) && bands.equipmentCopy.length > 0, where);
      for (const check of bands.equipmentCopy) {
        assert.ok(check.ink <= check.width + 0.01, `${where} "${check.parts.map((part) => part.text).join(' ')}" ${check.ink} > ${check.width}`);
      }
      assert.equal(equipment.height, bands.flow.equipmentH, where);
      assert.ok(bands.flow.headerH + 2 + bands.flow.slotH <= equipment.height + 0.01, where);
      for (const labels of Object.values(SUIT_ROWS)) {
        let ink = slotRowWidth(labels, bands.slotAdvance, HUD_METRICS.slotGap);
        if (!bands.sideBySide && !(bands.corner && bands.tight)) {
          for (let slot = 1; slot <= labels.length; slot += 1) {
            ink += equipmentLabelInk(String(slot), 11) + 4;
          }
        }
        assert.ok(ink <= equipment.width + 0.01, `${where} slot ink ${ink} > ${equipment.width}`);
        if (bands.labelRow) assert.ok(ink <= bands.labelRow.width + 0.01, `${where} slot ink exceeds the label row`);
      }
      if (bands.packVisible) {
        assert.ok(bands.packBox, where);
        assert.equal(inside(bands.packBox, bands.resource), true, where);
        for (const sentence of sentences) {
          assert.ok(equipmentLabelInk(sentence, bands.packFont) <= bands.packBox.width + 0.01, `${where} ${sentence}`);
        }
        if (shareY(bands.packBox, bands.energyReadout)) {
          assert.equal(separatedBy(bands.packBox, bands.energyReadout, 6), true, `${where} pack abuts the energy percent`);
        } else {
          assert.equal(rectsOverlap(bands.packBox, bands.energyReadout), false, where);
        }
      } else {
        assert.equal(bands.packBox, null, where);
      }
      if (drill && bands.energyReadout && bands.drillStation && bands.drillStation.line) {
        assert.equal(separatedBy(bands.energyReadout, bands.drillStation.line, 6), true, `${where} energy percent abuts the station line`);
        assert.equal(rectsOverlap(bands.energyReadout, bands.drillStation.line), false, where);
      }
    }
  }
  const tightDrill = layoutBands({ width: 568, height: 320 }, { coarse: true, drill: true });
  assert.equal(tightDrill.packVisible, true);
  assert.equal(tightDrill.corner, true);
  assert.equal(rectsOverlap(tightDrill.energyReadout, tightDrill.drillStation.line), false);
  assert.equal(separatedBy(tightDrill.energyReadout, tightDrill.drillStation.line, 6), true);
  assert.ok(tightDrill.packBox.y >= tightDrill.energyReadout.y + tightDrill.energyReadout.height - 0.01);
});

function lineById(lines, id) {
  return lines.find((line) => line.id === id);
}

function readsBefore(earlier, later) {
  if (earlier.y + earlier.height <= later.y + 0.01) return true;
  return Math.abs(earlier.y - later.y) < 0.5 && earlier.x + earlier.width <= later.x + 0.01;
}

function gapBetween(left, right) {
  if (left.y + left.height <= right.y + 0.01) return right.y - (left.y + left.height);
  return right.x - (left.x + left.width);
}

test('painted text misses other painted text at every mandated viewport', () => {
  const suits = [
    { label: 'LIGHT', slots: SUIT_ROWS.light },
    { label: 'MEDIUM', slots: SUIT_ROWS.medium },
    { label: 'HEAVY', slots: SUIT_ROWS.heavy },
  ];
  const packs = ['ENERGY · PASSIVE', 'SHIELD · DEPLETED'];
  for (const viewport of VIEWPORTS) {
    for (const suit of suits) {
      for (const pack of packs) {
        for (const drill of [false, true]) {
          const bands = layoutBands(viewport, { coarse: viewport.coarse, drill });
          for (const speed of ['0', '999']) {
            const where = `${viewport.width}x${viewport.height} ${suit.label} ${pack} ${speed} ${drill ? 'drill' : 'exercise'}`;
            const lines = paintedTextLines(bands, {
              suit: suit.label,
              pack,
              slots: [...suit.slots],
              speed,
              itemName: 'Grenade launcher',
              count: 'ENERGY',
              readiness: 'EQUIPPING',
              medkit: bands.sideBySide ? 'MEDKIT HEALING 100%' : 'MED 100%',
            });
            assert.ok(lines.length > 8, where);
            const item = lineById(lines, 'item');
            const count = lineById(lines, 'count');
            const readiness = lineById(lines, 'readiness');
            const medkit = lineById(lines, 'medkit');
            const medkitText = bands.sideBySide ? 'MEDKIT HEALING 100%' : 'MED 100%';
            const showName = bands.flow.showsName({
              itemName: 'Grenade launcher',
              count: 'ENERGY',
              readiness: 'EQUIPPING',
              medkit: medkitText,
            });
            assert.ok(count && readiness && medkit, where);
            assert.equal(showName, Boolean(item), where);
            if (item) {
              assert.equal(item.text, 'Grenade launcher', where);
              assert.ok(item.font >= 12, where);
              assert.ok(readsBefore(item, count), `${where} count is not after the name`);
            } else {
              assert.equal(bands.sideBySide, false, where);
            }
            assert.equal(count.text, 'ENERGY', where);
            assert.equal(readiness.text, 'EQUIPPING', where);
            assert.ok(count.font >= 12, where);
            assert.ok(equipmentLabelInk('COOLDOWN', readiness.font) <= readiness.width + 0.01, where);
            assert.ok(readsBefore(count, readiness), `${where} readiness is not after the count`);
            assert.ok(readsBefore(readiness, medkit), `${where} medkit is not after readiness`);
            if (shareY(readiness, medkit)) {
              assert.ok(gapBetween(readiness, medkit) >= 16 - 0.01, `${where} medkit gap ${gapBetween(readiness, medkit)}`);
            }
            for (const line of lines) {
              assert.ok(line.font >= 11, `${where} ${line.id} is ${line.font}px`);
              assert.ok(line.width + 0.01 >= equipmentLabelInk(line.text, line.font), `${where} ${line.id} is narrower than its ink`);
              const host = line.group === 'resource' ? bands.resource : bands.equipment;
              assert.equal(inside(line, host), true, `${where} ${line.id} leaves its group`);
              if (line.role === 'slot-key') {
                const name = lineById(lines, line.id.replace('key', 'name'));
                assert.ok(name, where);
                const gap = gapBetween(line, name);
                assert.ok(gap >= 2 - 0.01, `${where} ${line.id} gap ${gap}`);
                if (shareY(line, name)) assert.ok(gap >= 4 - 0.01, `${where} ${line.id} shares a line with ${gap}px`);
              }
            }
            for (let i = 0; i < lines.length; i += 1) {
              for (let j = i + 1; j < lines.length; j += 1) {
                assert.equal(
                  rectsOverlap(lines[i], lines[j]),
                  false,
                  `${where} ${lines[i].id} overlaps ${lines[j].id}`,
                );
              }
            }
            const packLine = lineById(lines, 'pack');
            const speedLine = lineById(lines, 'speed');
            const energy = lineById(lines, 'energy-value');
            if (bands.packVisible) {
              assert.ok(packLine, where);
              assert.equal(packLine.text, pack, where);
              assert.ok(energy && packLine.y >= energy.y + energy.height - 0.01, `${where} pack is not under the energy bar`);
              if (speedLine) assert.equal(rectsOverlap(packLine, speedLine), false, where);
            } else {
              assert.equal(packLine, undefined, where);
            }
            if (!bands.tight && speedLine) {
              const suitLine = lineById(lines, 'suit');
              assert.ok(suitLine, where);
              assert.equal(suitLine.text, suit.label, where);
            }
          }
        }
      }
    }
  }
  const portrait = layoutBands({ width: 390, height: 780 }, { coarse: true });
  const heavyEnergy = paintedTextLines(portrait, {
    suit: 'HEAVY',
    pack: 'ENERGY · PASSIVE',
    slots: [...SUIT_ROWS.heavy],
    speed: '0',
    itemName: 'Grenade launcher',
    count: '15',
    readiness: 'READY',
    medkit: 'MED 1',
  });
  const portraitPack = lineById(heavyEnergy, 'pack');
  const portraitSpeed = lineById(heavyEnergy, 'speed');
  assert.equal(portraitPack.text, 'ENERGY · PASSIVE');
  assert.equal(portraitSpeed.text, '0');
  assert.ok(portraitPack.y > portraitSpeed.y + portraitSpeed.height);
  assert.equal(rectsOverlap(portraitPack, portraitSpeed), false);
});

/** Independent header wrap. Compact drops the name once the row needs a second line. */
function headerStack(items, width) {
  const place = (source) => {
    const lines = [];
    let line = [];
    let x = 0;
    for (const item of source) {
      const w = equipmentLabelInk(item.text, item.font);
      const gap = line.length ? 8 : 0;
      if (line.length && x + gap + w > width + 0.01) {
        lines.push(line);
        line = [];
        x = 0;
      }
      const lead = line.length ? 8 : 0;
      line.push(item);
      x += lead + w;
    }
    if (line.length) lines.push(line);
    let height = 0;
    lines.forEach((row, index) => {
      if (index) height += 2;
      height += Math.max(...row.map((item) => textLine(item.font)));
    });
    return { height, lineCount: lines.length };
  };
  let laid = place(items);
  if (items.some((item) => item.id === 'item') && laid.lineCount > 1) {
    laid = place(items.filter((item) => item.id !== 'item'));
  }
  return laid.height;
}

function slotStack(fonts, width) {
  const rowH = Math.max(textLine(fonts.key), textLine(fonts.slot));
  let lines = 0;
  let count = 0;
  let x = 0;
  MEDIUM_SLOT_LABELS.forEach((name, index) => {
    const cell = equipmentLabelInk(String(index + 1), fonts.key) + 4 + equipmentLabelInk(name, fonts.slot);
    const gap = count ? 4 : 0;
    if (count && x + gap + cell > width + 0.01) {
      lines += 1;
      x = 0;
      count = 0;
    }
    x += (count ? 4 : 0) + cell;
    count += 1;
  });
  if (count) lines += 1;
  return lines * rowH + Math.max(0, lines - 1) * 2;
}

function resourceStack(fonts) {
  const rows = [];
  if (fonts.showSuit) rows.push(Math.max(textLine(fonts.suit), textLine(fonts.speed), textLine(fonts.unit)));
  if (fonts.showMotion) rows.push(textLine(fonts.motion));
  rows.push(Math.max(textLine(fonts.hpLabel), textLine(fonts.hpValue)));
  if (fonts.showTracks && fonts.track > 0) rows.push(fonts.track);
  rows.push(Math.max(textLine(fonts.energyLabel), textLine(fonts.energyValue)));
  if (fonts.showTracks && fonts.track > 0) rows.push(fonts.track);
  if (fonts.showPack) rows.push(textLine(fonts.pack));
  const height = rows.reduce((sum, row, index) => sum + row + (index ? 2 : 0), 0);
  return { rows, height };
}

function assertGroupsMiss(bands, viewport, where) {
  assert.equal(rectsOverlap(bands.resource, bands.equipment), false, `${where} groups intersect`);
  const keys = ['wordmark', 'menu', 'clock', 'objective', 'crosshair', 'hint', 'joystick', 'actions', 'drillStation', 'station', 'notice'];
  for (const key of keys) {
    const box = bands[key];
    if (!box || !(box.width > 0) || !(box.height > 0)) continue;
    assert.equal(rectsOverlap(bands.resource, box), false, `${where} resource overlaps ${key}`);
    assert.equal(rectsOverlap(bands.equipment, box), false, `${where} equipment overlaps ${key}`);
  }
  if (viewport.coarse) {
    const touch = touchControlRects(viewport);
    for (const box of [touch.joystick, touch.actions, ...touch.buttons]) {
      assert.equal(rectsOverlap(bands.resource, box), false, `${where} resource overlaps ${box.id || 'touch'}`);
      assert.equal(rectsOverlap(bands.equipment, box), false, `${where} equipment overlaps ${box.id || 'touch'}`);
    }
  }
  if (viewport.coarse && viewport.width > viewport.height) {
    const band = {
      x: 0,
      y: viewport.height * HUD_METRICS.aimBandTop,
      width: viewport.width,
      height: viewport.height * (HUD_METRICS.aimBandBottom - HUD_METRICS.aimBandTop),
    };
    assert.equal(rectsOverlap(bands.resource, band), false, `${where} resource enters the aiming band`);
    assert.equal(rectsOverlap(bands.equipment, band), false, `${where} equipment enters the aiming band`);
  }
}

test('group height is the stacked rows and the groups do not intersect', () => {
  const suits = ['light', 'medium', 'heavy'];
  const packs = ['ENERGY · PASSIVE', 'SHIELD · DEPLETED'];
  for (const viewport of VIEWPORTS) {
    for (const suit of suits) {
      for (const pack of packs) {
        for (const drill of [false, true]) {
          const where = `${viewport.width}x${viewport.height} ${suit} ${pack} ${drill ? 'drill' : 'exercise'}`;
          const bands = layoutBands(viewport, { coarse: viewport.coarse, drill });
          const fonts = bands.flow.fonts;
          const resources = resourceStack(fonts);
          assert.deepEqual(bands.flow.resourceRows.map((row) => row.h), resources.rows, where);
          let y = 0;
          for (const row of bands.flow.resourceRows) {
            assert.ok(Math.abs(row.y - y) < 0.001, `${where} ${row.id} overlaps the row above`);
            y += row.h + 2;
          }
          assert.ok(Math.abs(bands.resource.height - resources.height) < 0.001, where);
          assert.ok(Math.abs(bands.flow.resourceH - resources.height) < 0.001, where);
          const headerItems = [
            { id: 'item', text: 'Grenade launcher', font: fonts.name },
            { id: 'count', text: 'ENERGY', font: fonts.count },
            { id: 'readiness', text: 'EQUIPPING', font: fonts.readiness },
            { id: 'medkit', text: bands.flow.medkitText, font: fonts.medkit },
          ];
          const keptHeader = bands.sideBySide
            ? headerStack(headerItems.map((item) => ({ text: item.text, font: item.font })), bands.equipment.width)
            : headerStack(headerItems, bands.equipment.width);
          assert.ok(Math.abs(bands.flow.headerH - keptHeader) < 0.02, `${where} header ${bands.flow.headerH} != ${keptHeader}`);
          const slotH = slotStack(fonts, bands.equipment.width);
          assert.ok(Math.abs(bands.flow.slotH - slotH) < 0.02, `${where} slots ${bands.flow.slotH} != ${slotH}`);
          const equipmentRows = bands.flow.equipmentRows;
          assert.equal(equipmentRows.length, 2, where);
          assert.ok(Math.abs(equipmentRows[0].y) < 0.001, where);
          assert.ok(Math.abs(equipmentRows[0].h - keptHeader) < 0.02, where);
          assert.ok(equipmentRows[1].y >= equipmentRows[0].y + equipmentRows[0].h + 2 - 0.01, `${where} slots overlap the header`);
          assert.ok(Math.abs(bands.equipment.height - (keptHeader + 2 + slotH)) < 0.02, where);
          assertGroupsMiss(bands, viewport, where);
          const lines = paintedTextLines(bands, {
            suit: suit.toUpperCase(),
            pack,
            slots: [...SUIT_ROWS[suit]],
            speed: '0',
            itemName: 'Grenade launcher',
            count: 'ENERGY',
            readiness: 'EQUIPPING',
            medkit: bands.flow.medkitText,
          });
          const rows = new Map();
          for (const line of lines) {
            assert.ok(line.height + 0.01 >= textLine(line.font), `${where} ${line.id} line box`);
            const key = `${line.group}:${line.y.toFixed(3)}`;
            if (!rows.has(key)) rows.set(key, []);
            rows.get(key).push(line);
            const host = line.group === 'resource' ? bands.resource : bands.equipment;
            assert.equal(inside(line, host), true, `${where} ${line.id} leaves its group`);
          }
          const byGroup = { resource: [], equipment: [] };
          for (const row of rows.values()) byGroup[row[0].group].push(row);
          for (const name of ['resource', 'equipment']) {
            const stacked = byGroup[name].sort((a, b) => a[0].y - b[0].y);
            for (let index = 1; index < stacked.length; index += 1) {
              const prev = Math.max(...stacked[index - 1].map((line) => line.y + line.height));
              assert.ok(stacked[index][0].y + 0.01 >= prev + 2, `${where} ${name} rows overlap`);
            }
          }
          for (let i = 0; i < lines.length; i += 1) {
            for (let j = i + 1; j < lines.length; j += 1) {
              assert.equal(rectsOverlap(lines[i], lines[j]), false, `${where} ${lines[i].id} overlaps ${lines[j].id}`);
            }
          }
        }
      }
    }
  }
});

const FLOW_TEXT_ROWS = new Set([
  'hud-selected-name',
  'hud-resource-value',
  'hud-resource-kind',
  'hud-readiness',
  'hud-medkit',
  'hud-slots',
  'hud-slot-key',
  'hud-slot-name',
  'hud-suit-row',
  'hud-suit',
  'hud-speed',
  'hud-unit',
  'hud-pack',
  'hud-label',
  'hud-row',
  'hud-equipment-header',
  'hud-motion',
  'hud-value',
  'hud-hp-value',
  'hud-energy-value',
]);

function cssTokens(selector) {
  return selector.split(/[^#A-Za-z0-9_-]+/).filter(Boolean).map((token) => token.replace(/^#/, ''));
}

function ruleTouchesGroup(selector) {
  return selector.includes('#hud-equipment') || selector.includes('#hud-resources');
}

function ruleHitsTextRow(selector) {
  return selector.split(',').some((part) => cssTokens(part).some((token) => FLOW_TEXT_ROWS.has(token)));
}

function walkCssRules(css, visit) {
  let index = 0;
  while (index < css.length) {
    const open = css.indexOf('{', index);
    if (open < 0) break;
    const selector = css.slice(index, open);
    let depth = 1;
    let cursor = open + 1;
    let nested = false;
    while (cursor < css.length && depth > 0) {
      const char = css[cursor];
      if (char === '{') {
        if (depth === 1) nested = true;
        depth += 1;
      } else if (char === '}') {
        depth -= 1;
      }
      cursor += 1;
    }
    const body = css.slice(open + 1, cursor - 1);
    if (nested) walkCssRules(body, visit);
    else visit(selector, body);
    index = cursor;
  }
}

/** Problems in one declaration block. Empty when the block keeps text in normal flow. */
function flowCssProblems(selector, body) {
  if (!ruleTouchesGroup(selector)) return [];
  const problems = [];
  if (/position\s*:\s*absolute/i.test(body) && ruleHitsTextRow(selector)) {
    problems.push(`${selector.trim()} sets position:absolute on a text row`);
  }
  for (const raw of body.split(';')) {
    const decl = raw.trim();
    const margin = decl.match(/^(margin(?:-(?:top|right|bottom|left))?)\s*:\s*(.+)$/i);
    if (margin) {
      for (const value of margin[2].trim().split(/\s+/)) {
        if (/^-[\d.]/.test(value)) problems.push(`${selector.trim()} { ${decl.trim()} }`);
      }
    }
  }
  let fontPx = null;
  const lineHeights = [];
  for (const raw of body.split(';')) {
    const decl = raw.trim();
    const font = decl.match(/^font-size\s*:\s*([\d.]+)px$/i);
    if (font) fontPx = Number(font[1]);
    const line = decl.match(/^line-height\s*:\s*(.+)$/i);
    if (line) lineHeights.push(line[1].trim());
  }
  for (const value of lineHeights) {
    if (/^[\d.]+$/.test(value) && Number(value) + 0.001 < 1.2) {
      problems.push(`${selector.trim()} line-height:${value}`);
    } else if (value.endsWith('px')) {
      const px = Number.parseFloat(value);
      if (fontPx == null) problems.push(`${selector.trim()} line-height:${value} has no px font-size`);
      else if (px + 0.001 < fontPx * 1.2) problems.push(`${selector.trim()} line-height:${value} is below ${fontPx}px × 1.2`);
    }
  }
  return problems;
}

function scanFlowCss(css) {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const problems = [];
  walkCssRules(clean, (selector, body) => {
    problems.push(...flowCssProblems(selector, body));
  });
  return problems;
}

test('equipment and resource CSS keeps text rows in normal flow', () => {
  const css = readFileSync(new URL('../public/styles.css', import.meta.url), 'utf8');
  assert.deepEqual(scanFlowCss(css), []);
  const fixture = [
    '#hud-equipment .hud-readiness{position:absolute;margin-top:-4px;font-size:12px;line-height:10px}',
    '#hud-equipment .hud-slot-underline{position:absolute;height:2px}',
    '#hud-resources .hud-pack{line-height:1}',
    'body.hud-corner .hud-slot-key{font-size:10px;line-height:10px}',
  ].join('');
  const flagged = scanFlowCss(fixture);
  assert.equal(flagged.some((line) => line.includes('position:absolute')), true);
  assert.equal(flagged.some((line) => line.includes('margin-top:-4px')), true);
  assert.equal(flagged.some((line) => line.includes('line-height:10px')), true);
  assert.equal(flagged.some((line) => line.includes('line-height:1')), true);
  assert.equal(flagged.some((line) => line.includes('hud-slot-underline')), false);
  assert.equal(flagged.some((line) => line.includes('hud-slot-key')), false);
});
