/**
 * Draws every solid from the list collision resolves. Boxes and yaw-only
 * ramps share rampBasis with the collider. Trim and the contact shadow are
 * decorative and stay within 0.15 m of that solid; they are not a second
 * collider. Four merged meshes: ceramic body, team trim, warm interior, shadow.
 */
import * as THREE from './vendor/three.module.js';
import { heightAt } from './terrain.js';
import { rampBasis } from './collision.js';

const CERAMIC = '#ddd6c8';
const GRAPHITE = '#3e3648';
const WARM = '#ffb067';
const TEAM = Object.freeze({
  home: '#7ec8c3',
  enemy: '#e2a15a',
  waystation: GRAPHITE,
});

function teamColor(piece) {
  return TEAM[piece.base] || GRAPHITE;
}

function add(a, b) {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

function scale(v, s) {
  return { x: v.x * s, y: v.y * s, z: v.z * s };
}

class MeshBuilder {
  constructor(colored) {
    this.colored = colored;
    this.positions = [];
    this.normals = [];
    this.colors = [];
    this.indices = [];
  }

  quad(a, b, c, d, color = null, outward = null) {
    const ux = b.x - a.x;
    const uy = b.y - a.y;
    const uz = b.z - a.z;
    const vx = c.x - a.x;
    const vy = c.y - a.y;
    const vz = c.z - a.z;
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    let corners = [a, b, c, d];
    if (outward && nx * outward.x + ny * outward.y + nz * outward.z < 0) {
      corners = [a, d, c, b];
      nx = -nx;
      ny = -ny;
      nz = -nz;
    }
    const length = Math.hypot(nx, ny, nz) || 1;
    nx /= length;
    ny /= length;
    nz /= length;
    const base = this.positions.length / 3;
    for (const corner of corners) {
      this.positions.push(corner.x, corner.y, corner.z);
      this.normals.push(nx, ny, nz);
      if (this.colored) this.colors.push(color.r, color.g, color.b);
    }
    this.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  geometry() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    if (this.colored) geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.setIndex(this.indices);
    return geometry;
  }
}

function boxCorners(min, max) {
  return {
    nxnynz: { x: min.x, y: min.y, z: min.z },
    xxnynz: { x: max.x, y: min.y, z: min.z },
    nxxynz: { x: min.x, y: max.y, z: min.z },
    xxxynz: { x: max.x, y: max.y, z: min.z },
    nxnyxz: { x: min.x, y: min.y, z: max.z },
    xxnyxz: { x: max.x, y: min.y, z: max.z },
    nxxyxz: { x: min.x, y: max.y, z: max.z },
    xxxyxz: { x: max.x, y: max.y, z: max.z },
  };
}

const OUT = Object.freeze({
  up: { x: 0, y: 1, z: 0 },
  down: { x: 0, y: -1, z: 0 },
  east: { x: 1, y: 0, z: 0 },
  west: { x: -1, y: 0, z: 0 },
  south: { x: 0, y: 0, z: 1 },
  north: { x: 0, y: 0, z: -1 },
});

/** Each face is flipped if its winding does not match the outward axis. */
function addBox(body, c) {
  body.quad(c.nxxyxz, c.xxxyxz, c.xxxynz, c.nxxynz, null, OUT.up);
  body.quad(c.xxnynz, c.xxnyxz, c.nxnyxz, c.nxnynz, null, OUT.down);
  body.quad(c.xxnyxz, c.xxnynz, c.xxxynz, c.xxxyxz, null, OUT.east);
  body.quad(c.nxnynz, c.nxnyxz, c.nxxyxz, c.nxxynz, null, OUT.west);
  body.quad(c.nxnyxz, c.xxnyxz, c.xxxyxz, c.nxxyxz, null, OUT.south);
  body.quad(c.xxnynz, c.nxnynz, c.nxxynz, c.xxxynz, null, OUT.north);
}

function insetTop(min, max, inset, lift) {
  const ix = Math.min(inset, (max.x - min.x) * 0.25);
  const iz = Math.min(inset, (max.z - min.z) * 0.25);
  return boxCorners(
    { x: min.x + ix, y: max.y + lift, z: min.z + iz },
    { x: max.x - ix, y: max.y + lift + 0.06, z: max.z - iz },
  );
}

function rampPoint(ramp, u, v, lift) {
  const frame = rampBasis(ramp.yaw || 0, ramp.rise, ramp.length);
  const along = Math.max(ramp.length, 1e-6);
  const y = ramp.y + (u / along) * ramp.rise;
  return add(
    { x: ramp.x, y, z: ramp.z },
    add(add(scale(frame.forward, u), scale(frame.right, v)), scale(frame.normal, lift)),
  );
}

function addRamp(body, ramp) {
  const length = ramp.length;
  const half = ramp.width * 0.5;
  const thick = ramp.thickness || 0.6;
  const top = (u, v) => rampPoint(ramp, u, v, 0);
  const low = (u, v) => {
    const point = top(u, v);
    point.y -= thick;
    return point;
  };
  const t00 = top(0, -half);
  const t01 = top(0, half);
  const t10 = top(length, -half);
  const t11 = top(length, half);
  const b00 = low(0, -half);
  const b01 = low(0, half);
  const b10 = low(length, -half);
  const b11 = low(length, half);
  const frame = rampBasis(ramp.yaw || 0, ramp.rise, ramp.length);
  body.quad(t00, t10, t11, t01, null, frame.normal);
  body.quad(b00, b01, b11, b10, null, scale(frame.normal, -1));
  body.quad(t01, t11, b11, b01, null, frame.right);
  body.quad(t10, t00, b00, b10, null, scale(frame.right, -1));
  body.quad(t00, t01, b01, b00, null, scale(frame.forward, -1));
  body.quad(t11, t10, b10, b11, null, frame.forward);
}

function addRampTrim(trim, ramp, color) {
  const length = ramp.length;
  const half = ramp.width * 0.5;
  const insetU = Math.min(0.08, length * 0.1);
  const insetV = Math.min(0.08, half * 0.25);
  const a = rampPoint(ramp, insetU, -half + insetV, 0.04);
  const b = rampPoint(ramp, length - insetU, -half + insetV, 0.04);
  const c = rampPoint(ramp, length - insetU, half - insetV, 0.04);
  const d = rampPoint(ramp, insetU, half - insetV, 0.04);
  trim.quad(a, b, c, d, color, rampBasis(ramp.yaw || 0, ramp.rise, ramp.length).normal);
}

const WARM_SIDE = Object.freeze({
  '+x': (min, max, inset) => ({
    a: { x: max.x + 0.02, y: min.y + inset, z: max.z - inset },
    b: { x: max.x + 0.02, y: min.y + inset, z: min.z + inset },
    c: { x: max.x + 0.02, y: max.y - inset, z: min.z + inset },
    d: { x: max.x + 0.02, y: max.y - inset, z: max.z - inset },
  }),
  '-x': (min, max, inset) => ({
    a: { x: min.x - 0.02, y: min.y + inset, z: min.z + inset },
    b: { x: min.x - 0.02, y: min.y + inset, z: max.z - inset },
    c: { x: min.x - 0.02, y: max.y - inset, z: max.z - inset },
    d: { x: min.x - 0.02, y: max.y - inset, z: min.z + inset },
  }),
  '+z': (min, max, inset) => ({
    a: { x: min.x + inset, y: min.y + inset, z: max.z + 0.02 },
    b: { x: max.x - inset, y: min.y + inset, z: max.z + 0.02 },
    c: { x: max.x - inset, y: max.y - inset, z: max.z + 0.02 },
    d: { x: min.x + inset, y: max.y - inset, z: max.z + 0.02 },
  }),
  '-z': (min, max, inset) => ({
    a: { x: max.x - inset, y: min.y + inset, z: min.z - 0.02 },
    b: { x: min.x + inset, y: min.y + inset, z: min.z - 0.02 },
    c: { x: min.x + inset, y: max.y - inset, z: min.z - 0.02 },
    d: { x: max.x - inset, y: max.y - inset, z: min.z - 0.02 },
  }),
});

function addShadow(shadow, piece) {
  const cx = (piece.min.x + piece.max.x) * 0.5;
  const cz = (piece.min.z + piece.max.z) * 0.5;
  const ground = heightAt(cx, cz);
  if (piece.min.y > ground + 1.2) return;
  const pad = 0.35;
  const y = ground + 0.05;
  shadow.quad(
    { x: piece.min.x - pad, y, z: piece.min.z - pad },
    { x: piece.max.x + pad, y, z: piece.min.z - pad },
    { x: piece.max.x + pad, y, z: piece.max.z + pad },
    { x: piece.min.x - pad, y, z: piece.max.z + pad },
    null,
    OUT.up,
  );
}

function triangleCount(mesh) {
  const index = mesh.geometry.index;
  return index ? index.count / 3 : mesh.geometry.attributes.position.count / 3;
}

/**
 * @param {THREE.Scene} scene
 * @param {Array} pieces the same records resolvePlayerSolids uses
 */
export function createBuildingView(scene, pieces) {
  const list = pieces || [];
  const body = new MeshBuilder(false);
  const trim = new MeshBuilder(true);
  const warm = new MeshBuilder(false);
  const shadow = new MeshBuilder(false);
  const color = new THREE.Color();

  for (const piece of list) {
    if (piece.kind === 'ramp') {
      addRamp(body, piece);
      color.set(teamColor(piece));
      addRampTrim(trim, piece, color);
    } else if (piece.min && piece.max) {
      addBox(body, boxCorners(piece.min, piece.max));
      color.set(teamColor(piece));
      const cap = insetTop(piece.min, piece.max, 0.08, 0.03);
      trim.quad(cap.nxxyxz, cap.xxxyxz, cap.xxxynz, cap.nxxynz, color, OUT.up);
      const side = piece.warmFace && WARM_SIDE[piece.warmFace];
      if (side) {
        const face = side(piece.min, piece.max, 0.08);
        const outward = piece.warmFace === '+x' ? OUT.east
          : piece.warmFace === '-x' ? OUT.west
            : piece.warmFace === '+z' ? OUT.south
              : OUT.north;
        warm.quad(face.a, face.b, face.c, face.d, null, outward);
      }
    }
    if (piece.min && piece.max) addShadow(shadow, piece);
  }

  const ceramic = new THREE.MeshStandardMaterial({
    color: CERAMIC, roughness: 0.86, metalness: 0.04, side: THREE.DoubleSide,
  });
  const graphite = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.62, metalness: 0.18, side: THREE.DoubleSide,
  });
  const occupation = new THREE.MeshStandardMaterial({
    color: WARM, emissive: WARM, emissiveIntensity: 0.55, roughness: 0.7, metalness: 0.02, side: THREE.DoubleSide,
  });
  const shade = new THREE.MeshBasicMaterial({
    color: '#1a1420', transparent: true, opacity: 0.28, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2, side: THREE.DoubleSide,
  });

  const meshes = [];
  const addMesh = (builder, material, name) => {
    if (builder.indices.length === 0) return;
    const mesh = new THREE.Mesh(builder.geometry(), material);
    mesh.name = name;
    scene.add(mesh);
    meshes.push(mesh);
  };
  addMesh(body, ceramic, 'Buildings / ceramic');
  addMesh(trim, graphite, 'Buildings / trim');
  addMesh(warm, occupation, 'Buildings / warm');
  addMesh(shadow, shade, 'Buildings / contact shadow');

  const triangles = meshes.reduce((sum, mesh) => sum + triangleCount(mesh), 0);
  const stats = Object.freeze({ pieces: list.length, drawCalls: meshes.length, triangles });

  return {
    stats() { return { pieces: stats.pieces, drawCalls: stats.drawCalls, triangles: stats.triangles }; },
    dispose() {
      for (const mesh of meshes) {
        scene.remove(mesh);
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
      meshes.length = 0;
    },
  };
}
