import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../public/vendor/three.module.js';
import {
  BOUNDARY_GRID_SHADER,
  boundaryStripSignature,
  buildBoundaryStrip,
  createBoundaryGrid,
  gridIsVisible,
  gridStrength,
  hexEdgeDistance,
  hexVertexRadius,
  planBoundarySegments,
  resolveBoundaryGrid,
  travelForward,
} from '../public/boundary-grid.js';
import { heightAt, GRID_SPACING } from '../public/terrain.js';
import {
  boundary,
  distanceToMissionBoundary,
  mission,
  presentation,
} from '../public/levels/relay-valley.js';

const params = resolveBoundaryGrid(presentation.boundaryGrid);
const half = mission.halfExtent;

function ranges(built) {
  let cursor = 0;
  return built.segments.map((segment) => {
    const count = segment.columns * 2;
    const range = { segment, start: cursor, count };
    cursor += count;
    return range;
  });
}

function shoelace(built, a, b, c) {
  const alongOf = (index) => built.along[index];
  const yOf = (index) => built.positions[index * 3 + 1];
  const x1 = alongOf(a);
  const y1 = yOf(a);
  const x2 = alongOf(b);
  const y2 = yOf(b);
  const x3 = alongOf(c);
  const y3 = yOf(c);
  return (x2 - x1) * (y3 - y1) - (x3 - x1) * (y2 - y1);
}

test('level presentation holds the honeycomb sizes and leaves the countdown rules alone', () => {
  // Owner decision, 4 December 2026: pale lilac to belong to the Relay Valley palette, off cyan and amber.
  assert.equal(params.color, '#dcc2ff');
  assert.equal(params.cellAcrossMetres, 6);
  assert.equal(params.outlineMetres, 0.34);
  assert.equal(params.outlineOpacity, 0.84);
  assert.equal(params.interiorOpacity, 0.016);
  assert.equal(params.fadeFarMetres, 150);
  assert.equal(params.fadeNearMetres, 64);
  assert.equal(params.lateralBrightness, 0.4);
  assert.equal(params.heightMetres, 420);
  assert.equal(params.heightFadeStart, 0.1);
  assert.equal(params.footClearanceMetres, 0.2);
  assert.equal(params.endPadMetres, 16);
  assert.equal(params.sampleMetres, 4);
  assert.ok(params.outlineMetres / params.cellAcrossMetres < 0.1);
  assert.equal(half % params.sampleMetres, 0);
  assert.equal(params.sampleMetres % GRID_SPACING, 0);
  assert.equal(boundary.countdownSeconds, 6);
  assert.equal(boundary.refillPerSecond, 1);
  assert.equal(boundary.flagOnLeave, 'return-to-stand');
  assert.equal(boundary.terrainEdgeFailMetres, 20);
  assert.throws(() => resolveBoundaryGrid({ ...params, interiorOpacity: 0.4 }));
  assert.throws(() => resolveBoundaryGrid({ ...params, color: '' }));
  assert.throws(() => resolveBoundaryGrid({ ...params, fadeNearMetres: 150, fadeFarMetres: 64 }));
});

test('pointy-top cells are about 6 m across and only a thin band sits on the outline', () => {
  const across = params.cellAcrossMetres;
  const inradius = across / 2;
  const radius = hexVertexRadius(across);
  assert.ok(Math.abs(hexEdgeDistance(0, 0, across) - inradius) < 1e-6);
  assert.ok(Math.abs(hexEdgeDistance(across, 0, across) - inradius) < 1e-6);
  assert.ok(Math.abs(hexEdgeDistance(across / 2, 0, across)) < 1e-4);
  const northeast = [across / 2, 1.5 * radius];
  assert.ok(Math.hypot(northeast[0], northeast[1]) - across < 1e-9);
  assert.ok(Math.abs(hexEdgeDistance(northeast[0], northeast[1], across) - inradius) < 1e-4);
  assert.ok(Math.abs(hexEdgeDistance(northeast[0] / 2, northeast[1] / 2, across)) < 1e-3);
  const negative = hexEdgeDistance(-9.25, -4.5, across);
  assert.ok(negative >= -1e-4 && negative <= inradius + 1e-3);

  let onLine = 0;
  let samples = 0;
  const halfWidth = params.outlineMetres / 2;
  for (let y = -12; y <= 24; y += 0.25) {
    for (let x = -12; x <= 24; x += 0.25) {
      const distance = hexEdgeDistance(x, y, across);
      assert.ok(distance >= -1e-4, distance);
      assert.ok(distance <= inradius + 1e-3, distance);
      if (distance <= halfWidth) onLine += 1;
      samples += 1;
    }
  }
  const fraction = onLine / samples;
  assert.ok(fraction > 0.04 && fraction < 0.22, fraction);
});

test('the grid is gone past 150 m, bright ahead of the player, and dissolved at the top', () => {
  assert.equal(gridIsVisible(150, params), false);
  assert.equal(gridIsVisible(86, params), true);
  assert.equal(gridStrength(150, 1, 0, params), 0);
  assert.equal(gridStrength(64, 1, 0, params), 1);
  assert.equal(gridStrength(64, 0, 0, params), params.lateralBrightness);
  assert.ok(gridStrength(64, 1, 0, params) > gridStrength(64, 0, 0, params));
  assert.equal(gridStrength(64, 1, 1, params), 0);
  assert.ok(gridStrength(64, 1, 0, params) > gridStrength(64, 1, 0.55, params));
  const atReview = gridStrength(86, 1, 0, params);
  assert.ok(atReview > 0.75 && atReview < 0.95, atReview);
  assert.ok(atReview > gridStrength(140, 1, 0, params));
  assert.ok(gridStrength(86, 1, 0, params) > gridStrength(86, -1, 0, params));
  const ahead = travelForward(0);
  assert.ok(Math.abs(ahead[0]) < 1e-12);
  assert.ok(Math.abs(ahead[1] + 1) < 1e-12);
  const right = travelForward(Math.PI / 2);
  assert.ok(Math.abs(right[0] + 1) < 1e-12);
  assert.ok(Math.abs(right[1]) < 1e-12);
});

test('the strip lies in the boundary plane, follows the foot, and stays local', () => {
  assert.equal(planBoundarySegments(0, 0, params, half).length, 0);
  const slope = (x, z) => 40 + 0.02 * z;
  const inside = buildBoundaryStrip(half - 86, 0, params, half, slope);
  assert.deepEqual(inside.segments.map((segment) => segment.id), ['east']);
  assert.ok(inside.triangles > 0 && inside.triangles < 800);
  assert.equal(inside.triangles, (inside.segments[0].columns - 1) * 4);
  const reach = params.fadeFarMetres + params.endPadMetres;
  for (const { segment, start, count } of ranges(inside)) {
    assert.equal(count, segment.columns * 2);
    for (let vertex = start; vertex < start + count; vertex += 2) {
      const x = inside.positions[vertex * 3];
      const bottom = inside.positions[vertex * 3 + 1];
      const z = inside.positions[vertex * 3 + 2];
      const top = inside.positions[(vertex + 1) * 3 + 1];
      assert.equal(segment.fixedAxis === 'x' ? x : z, segment.fixed);
      assert.ok(Math.abs(x) <= half + 1e-6);
      assert.ok(Math.abs(z) <= half + 1e-6);
      assert.ok(Math.abs(inside.along[vertex] - (segment.fixedAxis === 'x' ? z : x)) < 1e-6);
      assert.equal(inside.along[vertex], inside.along[vertex + 1]);
      assert.ok(Math.abs(bottom - (slope(x, z) + params.footClearanceMetres)) < 1e-4);
      assert.ok(Math.abs(top - bottom - params.heightMetres) < 1e-3);
      assert.ok(Math.abs(inside.foot[vertex] - slope(x, z)) < 1e-4);
      const distance = Math.hypot(x - (half - 86), z);
      assert.ok(distance <= reach + params.sampleMetres + 1e-6, distance);
    }
    const span = (segment.i1 - segment.i0) * params.sampleMetres;
    assert.ok(span < 400, span);
  }
  const index = inside.indices;
  for (let triangle = 0; triangle < index.length; triangle += 3) {
    const [a, b, c] = [index[triangle], index[triangle + 1], index[triangle + 2]];
    assert.ok(a < inside.positions.length / 3 && b < inside.positions.length / 3 && c < inside.positions.length / 3);
    assert.ok(Math.abs(shoelace(inside, a, b, c)) > 1);
  }
  let windings = 0;
  for (let cursor = 0; cursor < index.length; cursor += 12) {
    const forward = shoelace(inside, index[cursor], index[cursor + 1], index[cursor + 2]);
    const back = shoelace(inside, index[cursor + 6], index[cursor + 7], index[cursor + 8]);
    assert.ok(forward * back < 0);
    windings += 1;
  }
  assert.equal(windings, inside.segments[0].columns - 1);

  const outside = buildBoundaryStrip(half + 86, 0, params, half, slope);
  assert.deepEqual(outside.segments.map((segment) => segment.id), ['east']);
  assert.equal(outside.positions[0], half);

  for (const [id, x, z, fixedAxis] of [
    ['west', -half + 86, 0, 'x'],
    ['north', 0, half - 86, 'z'],
    ['south', 0, -half + 86, 'z'],
  ]) {
    const built = buildBoundaryStrip(x, z, params, half, () => 12);
    assert.deepEqual(built.segments.map((segment) => segment.id), [id]);
    const segment = built.segments[0];
    assert.equal(segment.fixedAxis, fixedAxis);
    assert.equal(segment.fixed, fixedAxis === 'x' ? Math.sign(x) * half : Math.sign(z) * half);
  }

  const corner = buildBoundaryStrip(half - 30, half - 30, params, half, () => 7);
  assert.deepEqual(corner.segments.map((segment) => segment.id), ['east', 'north']);
  assert.notEqual(
    boundaryStripSignature(planBoundarySegments(half - 86, 0, params, half)),
    boundaryStripSignature(planBoundarySegments(half - 86, 20, params, half)),
  );
});

test('the foot uses the valley heightfield and the mesh is one non-solid draw', () => {
  const built = buildBoundaryStrip(half - 86, 120, params, half, heightAt);
  for (let vertex = 0; vertex < built.positions.length / 3; vertex += 2) {
    const x = built.positions[vertex * 3];
    const z = built.positions[vertex * 3 + 2];
    const bottom = built.positions[vertex * 3 + 1];
    assert.ok(Math.abs(bottom - (heightAt(x, z) + params.footClearanceMetres)) < 1e-4);
  }
  assert.equal(Math.abs(distanceToMissionBoundary(half - 86, 120)), 86);

  const scene = new THREE.Scene();
  let samples = 0;
  const grid = createBoundaryGrid(scene, (x, z) => {
    samples += 1;
    return heightAt(x, z);
  });
  const mesh = scene.getObjectByName('Mission boundary grid / non-solid');
  assert.equal(scene.children.length, 1);
  assert.equal(mesh.material.transparent, true);
  assert.equal(mesh.material.depthWrite, false);
  assert.equal(mesh.material.toneMapped, false);
  assert.equal(mesh.material.side, THREE.FrontSide);
  assert.equal(mesh.userData.solid, false);
  assert.equal(mesh.userData.role, 'boundary-grid');

  grid.update(0, 0, 0);
  assert.equal(grid.stats().drawCalls, 0);
  assert.equal(grid.stats().visible, false);
  assert.equal(samples, 0);

  grid.update(half - 86, 0, 0);
  const near = grid.stats();
  assert.equal(near.visible, true);
  assert.equal(near.drawCalls, 1);
  assert.deepEqual(near.segments, ['east']);
  assert.equal(near.distanceMetres, 86);
  assert.ok(near.triangles > 0 && near.triangles < 800);
  assert.ok(near.outlineAlphaAtPlayer > 0.6, near.outlineAlphaAtPlayer);
  assert.ok(near.interiorAlphaAtPlayer < 0.02, near.interiorAlphaAtPlayer);
  assert.equal(near.parameters.color, '#dcc2ff');
  assert.equal(near.parameters.cellAcrossMetres, 6);
  const geometryId = mesh.geometry.uuid;
  const sampled = samples;
  assert.ok(sampled > 0);

  grid.update(half - 86, 0, Math.PI / 2);
  assert.equal(mesh.geometry.uuid, geometryId);
  assert.equal(samples, sampled);
  const forward = mesh.material.uniforms.uForward.value;
  assert.ok(Math.abs(forward.x + 1) < 1e-9);
  assert.ok(Math.abs(forward.y) < 1e-9);
  assert.equal(mesh.material.uniforms.uCellAcross.value, 6);
  assert.equal(mesh.material.uniforms.uFadeFar.value, 150);

  grid.update(0, 0, 0);
  assert.equal(grid.stats().drawCalls, 0);
  assert.equal(grid.stats().triangles, 0);
  assert.match(BOUNDARY_GRID_SHADER.fragment, /hexEdgeDistance/);
  assert.match(BOUNDARY_GRID_SHADER.fragment, /uInteriorOpacity/);
  assert.match(BOUNDARY_GRID_SHADER.fragment, /discard/);
  assert.match(BOUNDARY_GRID_SHADER.fragment, /logdepthbuf_fragment/);
  assert.match(BOUNDARY_GRID_SHADER.fragment, /colorspace_fragment/);
  assert.match(BOUNDARY_GRID_SHADER.vertex, /logdepthbuf_vertex/);
  assert.doesNotMatch(BOUNDARY_GRID_SHADER.fragment, /precision\s+highp/);
});
