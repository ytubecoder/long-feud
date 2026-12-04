import * as THREE from './vendor/three.module.js';
import { SUITS } from './weapons.js';
import { WORLD_ART, createLauncher } from './world-art.js';

/**
 * Third-person pressure suit. Presentation only: it reads the player and
 * never writes the simulation. Built from shared box geometry in the
 * ceramic / graphite / copper vocabulary of the first-person launcher, so
 * the three silhouettes cost a few dozen meshes and no new assets. The
 * figure faces −Z at yaw 0, like the camera.
 */

/** Per-class bulk on top of the capsule scale. Light is lean, heavy is armoured. */
const BULK = Object.freeze({
  light: Object.freeze({ chest: 0.92, pads: 0.8, pack: 0.85, limb: 0.9 }),
  medium: Object.freeze({ chest: 1, pads: 1, pack: 1, limb: 1 }),
  heavy: Object.freeze({ chest: 1.18, pads: 1.35, pack: 1.25, limb: 1.15 }),
});

const BASE_HEIGHT = 1.8;
const BASE_RADIUS = 0.35;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createSuitFigure(accent = WORLD_ART.home) {
  const box = new THREE.BoxGeometry(1, 1, 1);
  const ceramic = new THREE.MeshStandardMaterial({ color: WORLD_ART.ceramic, roughness: 0.6, metalness: 0.12, flatShading: true });
  const graphite = new THREE.MeshStandardMaterial({ color: WORLD_ART.graphite, roughness: 0.7, metalness: 0.25, flatShading: true });
  const copper = new THREE.MeshStandardMaterial({ color: WORLD_ART.copper, roughness: 0.7, metalness: 0.15, flatShading: true });
  const visorMaterial = new THREE.MeshBasicMaterial({ color: accent });
  const glowMaterial = new THREE.MeshBasicMaterial({
    color: 0xffd9a0, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const glowGeometry = new THREE.ConeGeometry(0.07, 0.6, 8, 1, true);

  const root = new THREE.Group();
  root.name = 'Third-person pressure suit';
  const body = new THREE.Group(); // scaled per class
  root.add(body);

  const part = (parent, name, size, position, material) => {
    const mesh = new THREE.Mesh(box, material);
    mesh.name = name;
    mesh.scale.set(...size);
    mesh.position.set(...position);
    parent.add(mesh);
    return mesh;
  };
  const pivot = (parent, name, position) => {
    const group = new THREE.Group();
    group.name = name;
    group.position.set(...position);
    parent.add(group);
    return group;
  };

  const hips = pivot(body, 'Hips', [0, 0.95, 0]);
  part(hips, 'Pelvis guard', [0.34, 0.16, 0.22], [0, 0, 0], graphite);
  const legs = [];
  for (const side of [-1, 1]) {
    const thigh = pivot(hips, 'Hip joint', [side * 0.1, -0.05, 0]);
    const thighShell = part(thigh, 'Thigh shell', [0.15, 0.44, 0.17], [0, -0.22, 0], ceramic);
    const knee = pivot(thigh, 'Knee joint', [0, -0.44, 0]);
    const shin = part(knee, 'Shin shell', [0.13, 0.42, 0.15], [0, -0.21, 0], ceramic);
    const boot = part(knee, 'Boot', [0.15, 0.08, 0.26], [0, -0.44, -0.04], graphite);
    legs.push({ thigh, knee, shells: [thighShell, shin, boot], side });
  }

  const torso = pivot(hips, 'Torso', [0, 0.08, 0]);
  const chest = part(torso, 'Torso core', [0.4, 0.5, 0.24], [0, 0.3, 0], graphite);
  const plate = part(torso, 'Chest plate', [0.36, 0.3, 0.06], [0, 0.38, -0.13], ceramic);
  part(torso, 'Household colour field', [0.12, 0.04, 0.012], [0.08, 0.46, -0.165], copper);
  const pack = part(torso, 'Back jet unit', [0.34, 0.42, 0.16], [0, 0.32, 0.2], graphite);
  const glows = [];
  for (const side of [-1, 1]) {
    part(torso, 'Jet nozzle', [0.08, 0.08, 0.08], [side * 0.1, 0.08, 0.22], copper);
    const glow = new THREE.Mesh(glowGeometry, glowMaterial);
    glow.name = 'Jet glow';
    glow.position.set(side * 0.1, -0.24, 0.22);
    glow.rotation.x = Math.PI; // point downward
    glow.visible = false;
    torso.add(glow);
    glows.push(glow);
  }
  const head = pivot(torso, 'Neck', [0, 0.6, 0]);
  part(head, 'Helmet', [0.26, 0.26, 0.28], [0, 0.12, 0], ceramic);
  part(head, 'Visor', [0.2, 0.07, 0.02], [0, 0.14, -0.145], visorMaterial);

  const pads = [];
  const arms = [];
  for (const side of [-1, 1]) {
    pads.push(part(torso, 'Shoulder pad', [0.16, 0.1, 0.22], [side * 0.27, 0.56, 0], ceramic));
    const shoulder = pivot(torso, 'Shoulder joint', [side * 0.27, 0.5, 0]);
    const upper = part(shoulder, 'Upper arm', [0.11, 0.3, 0.12], [0, -0.15, 0], graphite);
    const elbow = pivot(shoulder, 'Elbow joint', [0, -0.3, 0]);
    const fore = part(elbow, 'Forearm shell', [0.12, 0.28, 0.13], [0, -0.14, 0], ceramic);
    arms.push({ shoulder, elbow, shells: [upper, fore], side });
  }
  // The held item rides the right forearm, muzzle along the forearm.
  const held = createLauncher(accent);
  held.name = 'Held item';
  held.scale.setScalar(1.25);
  held.rotation.x = -Math.PI / 2;
  held.position.set(0, -0.3, -0.02);
  arms[1].elbow.add(held);

  let suitId = null;
  let stride = 0;

  function fitSuit(id) {
    if (id === suitId) return;
    suitId = id;
    const suit = SUITS[id] || SUITS.light;
    const bulk = BULK[id] || BULK.medium;
    const h = suit.capsuleHeight / BASE_HEIGHT;
    const w = suit.capsuleRadius / BASE_RADIUS;
    body.scale.set(w, h, w);
    chest.scale.set(0.4 * bulk.chest, 0.5, 0.24 * bulk.chest);
    plate.scale.set(0.36 * bulk.chest, 0.3, 0.06);
    pack.scale.set(0.34 * bulk.pack, 0.42 * bulk.pack, 0.16 * bulk.pack);
    for (const pad of pads) pad.scale.set(0.16 * bulk.pads, 0.1 * bulk.pads, 0.22 * bulk.pads);
    for (const limb of [...legs, ...arms]) {
      for (const shell of limb.shells) {
        if (shell.userData.baseX == null) shell.userData.baseX = shell.scale.x;
        shell.scale.x = shell.userData.baseX * bulk.limb;
      }
    }
  }

  /**
   * Pose from the live player. `feet` is the interpolated feet position; yaw
   * and pitch are the view; `ski` is the held ski input. Ski crouches and leans into the velocity, jets
   * light the back unit, walking swings the legs. Never writes the player.
   */
  function update(player, { feet, yaw = 0, pitch = 0, ski = false, dt = 0, time = 0, visible = true } = {}) {
    root.visible = Boolean(visible && player && player.alive !== false);
    if (!root.visible) return;
    fitSuit(player.armourId);
    root.position.set(feet.x, feet.y, feet.z);
    root.rotation.set(0, yaw, 0);
    const v = player.velocity || { x: 0, y: 0, z: 0 };
    // Velocity in the body frame: forward is −Z at yaw 0.
    const forward = -Math.sin(yaw) * v.x - Math.cos(yaw) * v.z;
    const lateral = Math.cos(yaw) * v.x - Math.sin(yaw) * v.z;
    const ground = Math.hypot(v.x, v.z);
    const skiing = Boolean(ski && player.grounded);
    const airborne = player.grounded === false;
    let crouch = 0;
    let lean = 0;
    let roll = 0;
    let thigh = [0, 0];
    let knee = [0, 0];
    if (skiing) {
      crouch = 0.14;
      lean = 0.28 + clamp(forward / 60, -0.1, 0.25);
      roll = clamp(-lateral / 25, -0.35, 0.35);
      thigh = [0.55, 0.45];
      knee = [-0.9, -0.8];
    } else if (airborne) {
      thigh = [0.35, 0.2];
      knee = [-0.5, -0.35];
      lean = clamp(forward / 80, -0.15, 0.2);
    } else if (ground > 0.4) {
      stride += dt * clamp(ground, 0, 12) * 1.1;
      const swing = Math.sin(stride) * clamp(ground / 10, 0.25, 0.7);
      thigh = [swing, -swing];
      knee = [-Math.max(0, -swing) * 1.2, -Math.max(0, swing) * 1.2];
      lean = 0.06;
    }
    hips.position.y = 0.95 - crouch;
    for (const [index, leg] of legs.entries()) {
      leg.thigh.rotation.x = thigh[index];
      leg.knee.rotation.x = knee[index];
    }
    torso.rotation.set(-lean + pitch * 0.25, 0, roll);
    head.rotation.x = pitch * 0.35;
    // Arms hold the item along the view: the right arm aims, the left supports it.
    const aim = clamp(pitch, -1.2, 1.2) * 0.75;
    // A positive X turn swings a hanging limb forward (toward −Z).
    arms[1].shoulder.rotation.set(1.35 + aim, 0, -0.1);
    arms[1].elbow.rotation.x = 0.15;
    arms[0].shoulder.rotation.set(1.05 + aim, 0, 0.5);
    arms[0].elbow.rotation.x = 0.6;
    held.visible = Boolean(player.selected);
    const jetting = Boolean(player.jetting);
    for (const [index, glow] of glows.entries()) {
      glow.visible = jetting;
      if (jetting) glow.scale.set(1, 0.8 + 0.35 * Math.abs(Math.sin(time * 37 + index * 1.7)), 1);
    }
  }

  return { group: root, update, meshCount: () => { let n = 0; root.traverse((o) => { if (o.isMesh) n += 1; }); return n; } };
}
