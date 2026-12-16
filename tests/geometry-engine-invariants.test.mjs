import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import * as THREE from 'three';
import { ensureNonIndexed } from '../src/world/arch/tectonic-kernel.js';
import { createGeoAuditSession, runGeoAudit, auditPostMergeGeometry } from '../src/world/arch/geo-audit.js';
import { splitGeometryByGrid } from '../src/world/spatial-split.js';
import { buildOwnershipIndex, describeBuilding } from '../scripts/lib/ownership-index.mjs';

const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('ensureNonIndexed converts indexed geometry and is a zero-warning no-op on ExtrudeGeometry', () => {
  const warnings = [];
  const origWarn = console.warn;
  console.warn = (...args) => warnings.push(args.join(' '));
  try {
    const box = new THREE.BoxGeometry(2, 2, 2);
    assert.ok(box.index !== null);
    const niBox = ensureNonIndexed(box);
    assert.equal(niBox.index, null);

    const sh = new THREE.Shape([
      new THREE.Vector2(0, 0), new THREE.Vector2(4, 0),
      new THREE.Vector2(4, 4), new THREE.Vector2(0, 4),
    ]);
    const extG = new THREE.ExtrudeGeometry(sh, { depth: 2, bevelEnabled: false });
    assert.equal(extG.index, null);
    const same = ensureNonIndexed(extG);
    assert.equal(same, extG);
  } finally {
    console.warn = origWarn;
  }
  assert.equal(warnings.length, 0, `Unexpected Three.js warnings: ${warnings.join('; ')}`);
});

test('geo-audit catches intra-part DUPLICATE_COPLANAR_FACE and validates post-merge/post-split geometry', () => {
  // Two identical coplanar top quads merged into a single BufferGeometry (e.g. duplicate roof cap)
  const g = new THREE.BufferGeometry();
  const verts = new Float32Array([
    0, 10, 0,  4, 10, 0,  4, 10, 4,
    0, 10, 0,  4, 10, 4,  0, 10, 4,
    0, 10, 0,  4, 10, 0,  4, 10, 4,
    0, 10, 0,  4, 10, 4,  0, 10, 4,
  ]);
  g.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  g.computeVertexNormals();

  const session = createGeoAuditSession({ enabled: true });
  session.record(g, { id: 'dupRoofTest', role: 'facade' });
  const rep = runGeoAudit(session);
  assert.ok(rep.byCode.DUPLICATE_COPLANAR_FACE >= 1, 'geo-audit must catch intra-part duplicate coplanar faces');

  // Post-merge / post-split triangle preservation check
  const a = ensureNonIndexed(new THREE.BoxGeometry(4, 4, 4).translate(10, 2, 10));
  const b = ensureNonIndexed(new THREE.BoxGeometry(4, 4, 4).translate(2000, 2, 2000));
  const pos = new Float32Array(a.attributes.position.array.length + b.attributes.position.array.length);
  pos.set(a.attributes.position.array, 0);
  pos.set(b.attributes.position.array, a.attributes.position.array.length);
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.computeVertexNormals();
  const totalTris = pos.length / 9;

  const postMerged = auditPostMergeGeometry(merged, { expectedTris: totalTris });
  assert.equal(postMerged.ok, true, 'clean merged geometry must pass auditPostMergeGeometry');

  const parts = splitGeometryByGrid(merged, 1024);
  assert.equal(parts.length, 2);
  let splitTris = 0;
  for (const part of parts) {
    const r = auditPostMergeGeometry(part);
    assert.equal(r.ok, true, 'each spatial-split cell must pass post-merge validation');
    splitTris += r.triCount;
  }
  assert.equal(splitTris, totalTris, 'spatial-split must preserve exact triangle count');
});

test('who-owns.mjs --gaps reports 0 missing owners, 0 duplicate builders, 0 dead IDs, and 0 duplicate identity rows', () => {
  const out = execFileSync(process.execPath, ['scripts/who-owns.mjs', '--gaps'], { encoding: 'utf8' });
  assert.match(out, /^0 bespoke without a site reference/m);
  assert.match(out, /^0 bespoke with multiple builder registrations/m);
  assert.match(out, /^0 referenced in code but absent from the loaded extract/m);
  assert.match(out, /^0 with more than one identity row/m);
});

test('noise3d.js avoids wrapR in WebGL3DRenderTarget options and toolkit.js infers geo-audit roles', () => {
  const n3 = read('src/engine/noise3d.js');
  assert.doesNotMatch(n3, /new\s+THREE\.WebGL3DRenderTarget\s*\([\s\S]{0,400}\bwrapR\s*:/);
  assert.match(n3, /rt3d\.texture\.wrapR\s*=\s*THREE\.RepeatWrapping/);

  const tk = read('src/world/landmarks/toolkit.js');
  assert.match(tk, /inferredRole/);
  assert.match(tk, /archGlassPBR_shared/);
});

test('Zero deferred West/South bespoke buildings have their OSM rings wiped by main.js keepForDeferred', () => {
  const mainSrc = read('src/main.js');
  assert.match(mainSrc, /const\s+cx\s*=\s*f\.c\s*\?\s*f\.c\[0\]\s*:\s*NaN,\s*cz\s*=\s*f\.c\s*\?\s*f\.c\[1\]\s*:\s*NaN;/, 'main.js must read FT centroid from f.c[0]/f.c[1]');
  const m = mainSrc.match(/keepForDeferred\s*=\s*\(cx\s*<\s*(-?\d+)\)\s*\|\|\s*\(cz\s*>\s*(-?\d+)\)/);
  assert.ok(m, 'main.js must define keepForDeferred bounds');
  const keepX = Number(m[1]);
  const keepZ = Number(m[2]);

  const root = fileURLToPath(new URL('../', import.meta.url));
  const idx = buildOwnershipIndex(root);
  const osm = JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../public/data/jakpus.json.gz', import.meta.url))));
  const q = osm.find(x => x.k === 'meta')?.q || 0.5;
  const coords = new Map();
  for (const b of osm) {
    if (b.k !== 'b' || !b.id || !b.r?.[0]) continue;
    const r = b.r[0];
    let cx = 0, cz = 0;
    for (let i = 0; i < r.length; i += 2) { cx += r[i] * q; cz += r[i + 1] * q; }
    coords.set(b.id, [cx / (r.length / 2), cz / (r.length / 2)]);
  }

  const collectGraph = (entry) => {
    const seen = new Set(), stack = [entry];
    while (stack.length) {
      const f = stack.pop();
      const abs = root + f;
      if (seen.has(f) || !fs.existsSync(abs)) continue;
      seen.add(f);
      const dir = f.slice(0, f.lastIndexOf('/'));
      for (const hit of fs.readFileSync(abs, 'utf8').matchAll(/from\s+['"](\.[^'"]+)['"]/g)) {
        const rel = new URL(hit[1], 'file:///' + dir + '/').pathname.slice(1);
        if (fs.existsSync(root + rel)) stack.push(rel);
      }
    }
    return seen;
  };
  const centralFiles = collectGraph('src/world/landmarks/stage1-central.js');
  const bootFiles = new Set(['src/world/landmarks/banteng-wave1.js', 'src/world/landmarks/katedral-istiqlal-hi.js', 'src/world/landmarks/monas-hi-plazas.js']);

  const wiped = [];
  for (const id of idx.own.keys()) {
    const rec = describeBuilding(idx, id);
    const c = coords.get(id);
    if (!c) continue;
    const files = [...rec.registrations.map(x => x.file), ...(rec.parent ? [rec.parent.file] : [])];
    if (!files.length) continue;
    if (files.some(f => centralFiles.has(f) || bootFiles.has(f))) continue;
    if (!(c[0] < keepX || c[1] > keepZ)) {
      wiped.push(`${id}@(${Math.round(c[0])},${Math.round(c[1])}):${files[0]}`);
    }
  }
  assert.deepEqual(wiped, [], `Deferred bespoke buildings outside keepForDeferred (${keepX}/${keepZ}) would lose rings and vanish`);
});

test('Resize locks baseline DPR cap, bloom threshold adapts diurnally, and redundant GTAO/Bokeh passes stay gated', () => {
  const aq = read('src/loop/shadows-wind-aq.js');
  assert.match(aq, /const _baseDprCap = CFG\.dpr;/);
  assert.match(aq, /Math\.min\(\s*_baseDprCap,/);

  const sky = read('src/atmosphere/sky-weather.js');
  const fl = read('src/loop/frame-loop.js');
  assert.match(sky, /bThrReal\s*=\s*THREE\.MathUtils\.lerp\(THREE\.MathUtils\.lerp\(1\.36,\s*1\.10,\s*warmGrade\),\s*0\.94 - rn \* 0\.12,\s*night\)/);
  assert.match(aq, /aoZoomK\s*=\s*THREE\.MathUtils\.smoothstep\(zNow,\s*1\.15,\s*1\.55\)/);
  assert.match(fl, /const bokehOn = !CFG\.fastMobile && \(str >= 0\.01 \|\| scrimVal >= 0\.01\);/);
});
