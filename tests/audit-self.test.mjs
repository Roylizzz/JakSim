import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkAssetBandwidthInvariants,
  checkCompiledManifest,
  checkHotLoopAllocations,
  checkNoStrayTestScreenshots,
  checkObjectUrlLeaks,
  checkPatchKeyBudget,
  checkTickMaterialUpdates,
  checkTryFinallyGuard,
  checkWorldDeterminism,
} from '../scripts/lib/engine-invariants.mjs';

test('Mutation proof: checkObjectUrlLeaks catches unmatched createObjectURL and passes matched revokeObjectURL', () => {
  const bad = checkObjectUrlLeaks({ 'src/bad.js': 'const u = URL.createObjectURL(blob); img.src = u;' });
  assert.equal(bad.length, 1);
  const good = checkObjectUrlLeaks({ 'src/good.js': 'const u = URL.createObjectURL(blob); URL.revokeObjectURL(u);' });
  assert.equal(good.length, 0);
});

test('Mutation proof: checkTryFinallyGuard fails when render state mutator omits finally', () => {
  const badSrc = 'function renderCityShadow() { scene.overrideMaterial = m; renderer.render(scene, cam); scene.overrideMaterial = null; }';
  assert.equal(checkTryFinallyGuard(badSrc, 'function renderCityShadow(', 'src/x.js').length, 1);
  const goodSrc = 'function renderCityShadow() { try { scene.overrideMaterial = m; } finally { scene.overrideMaterial = null; } }';
  assert.equal(checkTryFinallyGuard(goodSrc, 'function renderCityShadow(', 'src/x.js').length, 0);
});

test('Mutation proof: checkTickMaterialUpdates catches mid-frame needsUpdate=true inside tick()', () => {
  const bad = checkTickMaterialUpdates('function tick(now) { if (flag) mat.needsUpdate = true; }');
  assert.equal(bad.length, 1);
  const good = checkTickMaterialUpdates('function tick(now) { uTime.value = now; }\nfunction init() { mat.needsUpdate = true; }');
  assert.equal(good.length, 0);
});

test('Mutation proof: checkHotLoopAllocations catches per-frame THREE.Vector3/Matrix4 allocation inside hot loop', () => {
  const bad = checkHotLoopAllocations('function stepTraffic(dt) { const tmp = new THREE.Vector3(); return tmp; }', 'function stepTraffic(', 'src/sim/traffic.js');
  assert.equal(bad.length, 1);
  const good = checkHotLoopAllocations('const _tmp = new THREE.Vector3(); function stepTraffic(dt) { _tmp.set(0, dt, 0); }', 'function stepTraffic(', 'src/sim/traffic.js');
  assert.equal(good.length, 0);
});

test('Mutation proof: checkCompiledManifest rejects malformed JSON or missing pbr/wind keys', () => {
  assert.equal(checkCompiledManifest('{ broken json').length, 1);
  assert.equal(checkCompiledManifest(JSON.stringify({ pbr: {} })).length, 1);
  assert.equal(checkCompiledManifest(JSON.stringify({ pbr: {}, wind: {} })).length, 0);
});

test('Mutation proof: checkPatchKeyBudget fails when unique shader program variants exceed cap', () => {
  const exploded = {
    'src/a.js': "patch(m1, 'k1'); patch(m2, 'k2'); patch(m3, 'k3');",
  };
  assert.equal(checkPatchKeyBudget(exploded, 2).findings.length, 1);
  assert.equal(checkPatchKeyBudget(exploded, 3).findings.length, 0);
  // Ensure determinism checker ignores non-world audio files
  assert.equal(checkWorldDeterminism({ 'src/audio/foley.js': 'Math.random()' }).length, 0);
});

test('Mutation proof: checkNoStrayTestScreenshots catches leftover test captures and ignores curated repo assets', () => {
  assert.equal(checkNoStrayTestScreenshots(['.dev/views/shot1.png', '.dev/e2e/visual/a1.png', 'tmp/check.jpg', 'debug.webp']).length, 1);
  assert.equal(checkNoStrayTestScreenshots([
    'docs/screenshots/scbd.jpg', 'public/logos/bca.png', '.dev/bench.js',
    '.dev/e2e-dist/logos/bca.png', '.dev/e2e-dist/favicon.png',
    '.dev/base/public/logos/bca.png', '.dev/base/docs/screenshots/scbd.jpg',
  ]).length, 0);
});

test('Mutation proof: checkAssetBandwidthInvariants catches cache-bust cascades, bad headers, and Frame-1 preload leaks', () => {
  const bad = checkAssetBandwidthInvariants({
    vercelJson: JSON.stringify({ headers: [{ source: '/index.html', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] }] }),
    viteConfig: 'define: { __WORLD_REVISION__: JSON.stringify(rev) }',
    compileParcels: 'const files = fs.readdirSync("src");',
    parcelLoader: 'const v = String(meta.generatedAt || meta.osmTimestamp || meta.version);',
    compiledLoader: 'pruneAssetCache(manifest.sha256, "prebaked");',
    distIndexHtml: '<link rel="modulepreload" href="/assets/landmarks-south-abc123.js">',
  });
  assert.ok(bad.length >= 6, `expected >= 6 violations, got ${bad.length}: ${bad.join('; ')}`);

  const good = checkAssetBandwidthInvariants({
    vercelJson: JSON.stringify({
      headers: [
        { source: '/assets/(.*)', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
        { source: '/assets/static/(.*)\\.gz', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
        { source: '/index.html', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
        { source: '/asset-manifest.json', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
        { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
      ],
    }),
    viteConfig: 'export default defineConfig({});',
    compileParcels: 'const idx = buildOwnershipIndex(root);',
    parcelLoader: 'const parcelsHash = assetManager.resolveHash("compiled/parcels.bin.gz");',
    compiledLoader: 'pruneAssetCache(activeHashes, "prebaked");',
    distIndexHtml: '<link rel="modulepreload" href="/assets/three-abc123.js">',
  });
  assert.equal(good.length, 0, `expected 0 violations, got: ${good.join('; ')}`);
});
