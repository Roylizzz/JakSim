import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFirstVertexConvention } from '../src/engine/provoking-vertex.js';

test('selects the first-vertex convention when the extension exists', () => {
  const calls = [];
  const ext = { FIRST_VERTEX_CONVENTION_WEBGL: 0x8E4D, provokingVertexWEBGL: m => calls.push(m) };
  assert.equal(useFirstVertexConvention({ getExtension: n => (n === 'WEBGL_provoking_vertex' ? ext : null) }), true);
  assert.deepEqual(calls, [0x8E4D]);
  assert.equal(useFirstVertexConvention({ getExtension: () => null }), false);
  assert.equal(useFirstVertexConvention(null), false);
});

// Switching the convention is exact only while every flat varying holds one
// value over each primitive. Each entry below was reviewed for that; a new
// flat varying must be reviewed and added before this passes.
const REVIEWED_FLAT = new Map([
  ['vDamageId', 'aDamageId/aMeta.x: one owner per merged part; triangles never span parts'],
  ['vFallEdges', 'same aDamageId/aMeta.x owner for the entire primitive; each ghost draw has one row (span.w) per owner'],
  ['vFx', 'per-piece effect attribute; every vertex of a debris piece carries the same value'],
  ['vSkyId', 'SkyGB.id(seed, style) is set once per tier before its walls/roof are emitted; no triangle spans two id() calls'],
  ['vBldgOcc', 'texelFetch of uBldgOccTex at aMeta.x (building fid): one owner per merged part, same rule as vDamageId'],
  ['vSkyPacked', 'aSkyHex is the tier OSM colour, written with the same bytes on every vertex of that tier'],
  ['vPedInstCol', 'per-instance instanceColor on pedMesh/pedMesoMesh: identical across every vertex of a primitive'],
  ['vPedSeed', 'per-instance aMeta.x 24-bit seed on pedMesh/pedMesoMesh: identical across every vertex of a primitive'],
  ['vPedTraits', 'per-instance aMeta.z 24-bit traitWord on pedMesh/pedMesoMesh: identical across every vertex of a primitive'],
  ['vPedRain', 'per-instance rainGear derived from aMeta.y on pedMesh/pedMesoMesh: identical across every vertex of a primitive'],
]);

function* sources(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* sources(p);
    else if (/\.(m?js|glsl|vert|frag)$/.test(e.name)) yield p;
  }
}

test('every flat varying in the shaders has been reviewed as constant per primitive', () => {
  const found = new Map();
  const root = fileURLToPath(new URL('../src/', import.meta.url));
  for (const f of sources(root)) {
    const s = fs.readFileSync(f, 'utf8');
    for (const m of s.matchAll(/\bflat\s+(?:varying|out|in)\s+(?:(?:highp|mediump|lowp)\s+)?\w+\s+(\w+)\s*(?:\[[^\]]*\])?\s*;/g)) found.set(m[1], path.relative(root, f));
  }
  assert.ok(found.size >= REVIEWED_FLAT.size, 'scanner found fewer flat varyings than reviewed; the regex is broken');
  for (const [name, file] of found) assert.ok(REVIEWED_FLAT.has(name), `flat varying ${name} in ${file} is not reviewed for the first-vertex convention`);
});

test('the renderer applies the convention at creation and after a context restore', () => {
  const src = fs.readFileSync(new URL('../src/engine/renderer.js', import.meta.url), 'utf8');
  const uses = src.match(/useFirstVertexConvention\(renderer\.getContext\(\)\)/g) || [];
  assert.equal(uses.length, 2);
  assert.ok(src.indexOf("addEventListener('webglcontextrestored'") < src.lastIndexOf('useFirstVertexConvention('));
});
