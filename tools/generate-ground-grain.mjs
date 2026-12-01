/**
 * Deterministic mineral-crust grain for Relay Valley.
 *
 * One tileable 128² RGBA texture. It is the sub-metre scale only (cracks,
 * flecks, shallow normals). Broader strata stay in the ground shader so they
 * never repeat. No painting is sampled. The same pixels are written to:
 *   public/textures/relay-valley-grain.png
 *   public/textures/relay-valley-grain.js
 *   public/textures/relay-valley-grain.json
 *
 * Channels, 8-bit unorm, 128 = neutral:
 *   R  albedo (darker cracks, paler flecks)
 *   G  warmth
 *   B  tangent normal X, along world +X
 *   A  tangent normal Z, along world +Z
 *
 * Run: node tools/generate-ground-grain.mjs
 */
import { createHash } from 'node:crypto';
import { deflateSync, inflateSync } from 'node:zlib';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const GRAIN_SIZE = 128;
/** World metres covered by one tile. Cracks inside the tile stay under 2 m. */
export const GRAIN_METRES = 2.4;
/** Height amplitude in metres. Cracks stay a few millimetres deep, not ankle-high. */
const HEIGHT_AMPLITUDE = 0.014;
/** Slopes beyond this saturate the normal channels. The shader uniform uses the same value. */
export const NORMAL_SLOPE_SCALE = 0.45;

const SIZE = GRAIN_SIZE;

function wrapCell(i, cells) {
  return ((i % cells) + cells) % cells;
}

function hash01(ix, iy, seed) {
  let n = Math.imul(ix | 0, 374761393) + Math.imul(iy | 0, 668265263) + Math.imul(seed | 0, 1442695041);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function fade(t) {
  return t * t * (3 - 2 * t);
}

/** Tileable value noise. `period` is in pixels and must divide SIZE. */
function noise(x, y, period, seed) {
  const cells = SIZE / period;
  const u = x / period;
  const v = y / period;
  const x0 = Math.floor(u);
  const y0 = Math.floor(v);
  const fx = fade(u - x0);
  const fy = fade(v - y0);
  const a = hash01(wrapCell(x0, cells), wrapCell(y0, cells), seed);
  const b = hash01(wrapCell(x0 + 1, cells), wrapCell(y0, cells), seed);
  const c = hash01(wrapCell(x0, cells), wrapCell(y0 + 1, cells), seed);
  const d = hash01(wrapCell(x0 + 1, cells), wrapCell(y0 + 1, cells), seed);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

function site(cx, cy, cells, seedX, seedY) {
  const cell = SIZE / cells;
  const jx = hash01(wrapCell(cx, cells), wrapCell(cy, cells), seedX);
  const jy = hash01(wrapCell(cx, cells), wrapCell(cy, cells), seedY);
  return {
    x: cx * cell + (0.16 + jx * 0.68) * cell,
    y: cy * cell + (0.16 + jy * 0.68) * cell,
  };
}

/** 1 on a Voronoi edge, 0 in the cell interior. Periodic with SIZE. */
function crackField(px, py, cells, width, seedX, seedY) {
  const cell = SIZE / cells;
  const cx = Math.floor(px / cell);
  const cy = Math.floor(py / cell);
  let d1 = 1e9;
  let d2 = 1e9;
  for (let oy = -1; oy <= 1; oy++) {
    for (let ox = -1; ox <= 1; ox++) {
      const s = site(cx + ox, cy + oy, cells, seedX, seedY);
      const d = Math.hypot(px - s.x, py - s.y);
      if (d < d1) {
        d2 = d1;
        d1 = d;
      } else if (d < d2) {
        d2 = d;
      }
    }
  }
  const t = Math.min(1, (d2 - d1) / width);
  const smooth = t * t * (3 - 2 * t);
  return 1 - smooth;
}

function fleck(px, py) {
  const cells = 16;
  const cell = SIZE / cells;
  const cx = Math.floor(px / cell);
  const cy = Math.floor(py / cell);
  const h = hash01(wrapCell(cx, cells), wrapCell(cy, cells), 21);
  if (h < 0.84) return 0;
  const jx = hash01(wrapCell(cx, cells), wrapCell(cy, cells), 22);
  const jy = hash01(wrapCell(cx, cells), wrapCell(cy, cells), 23);
  const sx = cx * cell + (0.28 + jx * 0.44) * cell;
  const sy = cy * cell + (0.28 + jy * 0.44) * cell;
  const d = Math.hypot(px - sx, py - sy) / (cell * 0.22);
  if (d >= 1) return 0;
  const t = 1 - d;
  return t * t * (3 - 2 * t);
}

/** Scalar height in 0..1, periodic. Cracks are grooves in this field. */
export function grainHeight(x, y) {
  let h = 0.52;
  h += (noise(x, y, 64, 1) - 0.5) * 0.10;
  h += (noise(x, y, 32, 2) - 0.5) * 0.07;
  h += (noise(x, y, 16, 3) - 0.5) * 0.045;
  h += (noise(x, y, 8, 4) - 0.5) * 0.025;
  h -= crackField(x, y, 5, 1.35, 11, 12) * 0.11;
  h -= crackField(x, y, 9, 0.85, 31, 32) * 0.055;
  h += fleck(x, y) * 0.06;
  return h;
}

function heightMetres(x, y) {
  return (grainHeight(x, y) - 0.5) * 2 * HEIGHT_AMPLITUDE;
}

function clampByte(v) {
  return Math.max(0, Math.min(255, Math.round(v)));
}

/** One texel. Coordinates may lie outside the tile; the field is periodic. */
export function sampleGrain(x, y) {
  const h = grainHeight(x, y);
  const crack = Math.max(
    crackField(x, y, 5, 1.35, 11, 12),
    crackField(x, y, 9, 0.85, 31, 32) * 0.85,
  );
  const speck = fleck(x, y);
  const albedo = 124 + (h - 0.5) * 70 - crack * 52 + speck * 36;
  const warmth = 128 + (noise(x, y, 32, 7) - 0.5) * 18 - crack * 14 + speck * 20;
  const texel = GRAIN_METRES / SIZE;
  const slopeX = (heightMetres(x + 1, y) - heightMetres(x - 1, y)) / (2 * texel);
  const slopeZ = (heightMetres(x, y + 1) - heightMetres(x, y - 1)) / (2 * texel);
  // Stored normal points up the height gradient (toward the lit side of a groove).
  const nx = clampByte(128 + (-slopeX / NORMAL_SLOPE_SCALE) * 127);
  const nz = clampByte(128 + (-slopeZ / NORMAL_SLOPE_SCALE) * 127);
  return [clampByte(albedo), clampByte(warmth), nx, nz];
}

export function generateGrain() {
  const rgba = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const px = sampleGrain(x, y);
      const i = (y * SIZE + x) * 4;
      rgba[i] = px[0];
      rgba[i + 1] = px[1];
      rgba[i + 2] = px[2];
      rgba[i + 3] = px[3];
    }
  }
  return rgba;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([typeBuf, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([length, body, crc]);
}

export function encodePNG(rgba, width = SIZE, height = SIZE) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    const row = y * (width * 4 + 1);
    raw[row] = 0;
    raw.set(rgba.subarray(y * width * 4, (y + 1) * width * 4), row + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

/** Decode an 8-bit RGBA PNG written by encodePNG (filter 0). Other filters are accepted. */
export function decodePNG(buffer) {
  const png = Buffer.from(buffer);
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  if (!png.subarray(0, 8).equals(signature)) throw new Error('Not a PNG');
  let offset = 8;
  let width = 0;
  let height = 0;
  const idat = [];
  while (offset < png.length) {
    const length = png.readUInt32BE(offset);
    const type = png.toString('ascii', offset + 4, offset + 8);
    const data = png.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      if (data[8] !== 8 || data[9] !== 6) throw new Error('PNG must be 8-bit RGBA');
    } else if (type === 'IDAT') {
      idat.push(data);
    } else if (type === 'IEND') {
      break;
    }
    offset += 12 + length;
  }
  const inflated = inflateSync(Buffer.concat(idat));
  const stride = width * 4;
  const rgba = new Uint8Array(width * height * 4);
  let src = 0;
  let prev = new Uint8Array(stride);
  for (let y = 0; y < height; y++) {
    const filter = inflated[src++];
    const row = inflated.subarray(src, src + stride);
    src += stride;
    const out = rgba.subarray(y * stride, (y + 1) * stride);
    for (let i = 0; i < stride; i++) {
      const left = i >= 4 ? out[i - 4] : 0;
      const up = prev[i];
      const ul = i >= 4 ? prev[i - 4] : 0;
      let value = row[i];
      if (filter === 1) value += left;
      else if (filter === 2) value += up;
      else if (filter === 3) value += Math.floor((left + up) / 2);
      else if (filter === 4) value += paeth(left, up, ul);
      else if (filter !== 0) throw new Error(`Unsupported PNG filter ${filter}`);
      out[i] = value & 255;
    }
    prev = out;
  }
  return { width, height, rgba };
}

function outputPaths() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const dir = path.join(root, 'public', 'textures');
  return {
    dir,
    png: path.join(dir, 'relay-valley-grain.png'),
    js: path.join(dir, 'relay-valley-grain.js'),
    json: path.join(dir, 'relay-valley-grain.json'),
  };
}

export function writeGrain() {
  const rgba = generateGrain();
  const sha256 = createHash('sha256').update(rgba).digest('hex');
  const png = encodePNG(rgba);
  const paths = outputPaths();
  mkdirSync(paths.dir, { recursive: true });
  writeFileSync(paths.png, png);
  const base64 = Buffer.from(rgba).toString('base64');
  const js = `// Generated by tools/generate-ground-grain.mjs. Do not edit.
// Sub-metre mineral crust. Channels: R albedo, G warmth, B normal X, A normal Z. 128 is neutral.
export const GRAIN_SIZE = ${SIZE};
export const GRAIN_METRES = ${GRAIN_METRES};
export const GRAIN_SHA256 = '${sha256}';
export const GRAIN_RGBA_BASE64 = '${base64}';
`;
  writeFileSync(paths.js, js);
  const json = {
    id: 'relay-valley-grain',
    role: 'sub-metre mineral crust for the Relay Valley ground material',
    generator: 'tools/generate-ground-grain.mjs',
    method: 'deterministic hash noise and tileable Voronoi cracks; no painting and no external image',
    file: 'relay-valley-grain.png',
    module: 'relay-valley-grain.js',
    size: SIZE,
    metres: GRAIN_METRES,
    channels: 'r albedo, g warmth, b normalX, a normalZ; 128 is neutral',
    heightAmplitudeMetres: HEIGHT_AMPLITUDE,
    sha256,
    bytes: rgba.length,
  };
  writeFileSync(paths.json, `${JSON.stringify(json, null, 2)}\n`);
  return { rgba, sha256, png, paths };
}

const invoked = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invoked) {
  const written = writeGrain();
  let minR = 255;
  let maxR = 0;
  let sumR = 0;
  let sumB = 0;
  let sumA = 0;
  const count = SIZE * SIZE;
  for (let i = 0; i < written.rgba.length; i += 4) {
    const r = written.rgba[i];
    minR = Math.min(minR, r);
    maxR = Math.max(maxR, r);
    sumR += r;
    sumB += written.rgba[i + 2];
    sumA += written.rgba[i + 3];
  }
  console.log(`wrote ${written.paths.png}`);
  console.log(`sha256 ${written.sha256}`);
  console.log(`albedo min ${minR} max ${maxR} mean ${(sumR / count).toFixed(2)}`);
  console.log(`normal mean B ${(sumB / count).toFixed(2)} A ${(sumA / count).toFixed(2)}`);
}
