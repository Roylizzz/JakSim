import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { wrapSharedGeometry } from '../src/world/tile-stream-manager.js';
import { createSignAtlasBatcher } from '../src/world/landmarks/sign-atlas-batcher.js';
import { createAnalyticalPicker } from '../src/core/analytical-picker.js';
import { parseSimpleEmissiveSnippet } from '../src/core/shader-dedup.js';
import { createCityBuildField } from '../src/core/city-build-field.js';

test('wrapSharedGeometry gives each wrapper a unique geometry.id while sharing VBOs and safe dispose()', () => {
  const base = new THREE.BoxGeometry(2, 4, 2);
  const posAttr = base.attributes.position;
  const idxAttr = base.index;

  const w1 = wrapSharedGeometry(base);
  const w2 = wrapSharedGeometry(base);

  assert.notEqual(w1.id, base.id, 'wrapper 1 must have distinct geometry.id for its own WebGL2 VAO');
  assert.notEqual(w2.id, base.id, 'wrapper 2 must have distinct geometry.id');
  assert.notEqual(w1.id, w2.id, 'sibling wrappers must have distinct geometry.ids');
  assert.strictEqual(w1.attributes.position, posAttr, 'wrapper 1 must share base position BufferAttribute (zero duplicate VBO)');
  assert.strictEqual(w2.attributes.position, posAttr, 'wrapper 2 must share base position BufferAttribute');
  assert.strictEqual(w1.index, idxAttr, 'wrapper 1 must share base index BufferAttribute');
  assert.ok(w1.boundingSphere && w1.boundingSphere.radius > 0, 'wrapper must inherit non-null boundingSphere');
  assert.ok(w1.boundingBox && !w1.boundingBox.isEmpty(), 'wrapper must inherit non-null boundingBox');

  // Disposing w1 must NOT clear sibling w2 or base attributes
  w1.dispose();
  assert.deepEqual(w1.attributes, {}, 'disposed wrapper detaches shared attributes');
  assert.strictEqual(w2.attributes.position, posAttr, 'sibling wrapper retains shared VBO after w1.dispose()');
  assert.strictEqual(base.attributes.position, posAttr, 'base geometry retains shared VBO after w1.dispose()');
  assert.strictEqual(base.index, idxAttr, 'base geometry retains shared index after w1.dispose()');
  w2.dispose();
  base.dispose();
});

test('createAnalyticalPicker resolves 3D building prisms, courtyard holes, roads, and areas without CPU vertex buffers', () => {
  const FT = [
    // 0: Tall tower at [0..20, 0..20], height 120m
    {
      kind: 'b',
      c: [10, 10],
      top: 124,
      rec: {
        id: 'w1', n: 'Menara Uji', h: 120, mh: 0,
        _bb: [0, 0, 20, 20],
        _rings: [[[0, 0], [20, 0], [20, 20], [0, 20]]],
      },
    },
    // 1: Courtyard building at [40..80, 0..40], h=30m with open courtyard hole [50..70, 10..30]
    {
      kind: 'b',
      c: [60, 20],
      top: 34,
      rec: {
        id: 'w2', n: 'Gedung Courtyard', h: 30, mh: 0,
        _bb: [40, 0, 80, 40],
        _rings: [
          [[40, 0], [80, 0], [80, 40], [40, 40]],
          [[50, 10], [70, 10], [70, 30], [50, 30]],
        ],
      },
    },
    // 2: Road running along z = -10 from x = -50 to x = 50, width 10m
    {
      kind: 'r',
      c: [0, -10],
      top: 3,
      rec: {
        id: 'r1', n: 'Jl. Uji', w: 10, y: 0,
        p: [-50, -10, 50, -10],
      },
    },
    // 3: Park polygon spanning [-100..100, -100..100]
    {
      kind: 'a',
      c: [0, 0],
      top: 4,
      rec: {
        id: 'a1', n: 'Taman Uji', t: 'pk',
        r: [[-100, -100, 100, -100, 100, 100, -100, 100]],
      },
    },
  ];

  const picker = createAnalyticalPicker({ FT });

  // 1) Oblique ray hitting upper wall of Menara Uji at y=80 (ground footprint projection would land OUTSIDE building at x=90!)
  const dirOblique = new THREE.Vector3(1, -1, 0).normalize();
  const originTower = new THREE.Vector3(10 - 80, 160, 10); // passes through (10, 80, 10) inside tower!
  const hitsTower = picker.pickRay(originTower, dirOblique);
  assert.ok(hitsTower.length >= 1, 'oblique ray must hit tower');
  assert.equal(hitsTower[0].id, 0, 'tower must be closest hit ahead of background park');

  // 2) Vertical ray down through open courtyard hole at (60, 20) must NOT hit the courtyard building top cap
  const hitsHole = picker.pickRay(new THREE.Vector3(60, 100, 20), new THREE.Vector3(0, -1, 0));
  assert.ok(hitsHole.every(h => h.id !== 1), 'ray straight down through courtyard hole must not hit building roof');
  assert.equal(hitsHole[0].id, 3, 'ray through courtyard hole hits ground park');

  // 3) Vertical ray down onto courtyard building wing at (45, 20) MUST hit building 1
  const hitsWing = picker.pickRay(new THREE.Vector3(45, 100, 20), new THREE.Vector3(0, -1, 0));
  assert.equal(hitsWing[0].id, 1, 'ray down onto building wing must hit courtyard building');

  // 4) Ray hitting road at (0, 0, -10) must prioritize road (id=2) over park (id=3)
  const hitsRoad = picker.pickRay(new THREE.Vector3(0, 50, -10), new THREE.Vector3(0, -1, 0));
  assert.equal(hitsRoad[0].id, 2, 'road hit must rank ahead of park at ground level');

  // 5) Incremental FT growth (Stage 1 landmarks appended after initial sync) is indexed automatically
  FT.push({
    kind: 'm',
    c: [-60, 40],
    top: 24,
    rec: { id: 'm1', n: 'Monumen Baru', t: 'monument', h: 24 },
  });
  const hitsNew = picker.pickRay(new THREE.Vector3(-60, 80, 40), new THREE.Vector3(0, -1, 0));
  assert.equal(hitsNew[0].id, 4, 'incrementally added Stage-1 landmark must be pickable');
});

test('parseSimpleEmissiveSnippet collapses exact uNight glow expressions and rejects stateful shaders', () => {
  const approx = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `expected ${a} ≈ ${b}`);

  // 1) vec3 * (base + gain * uNight)
  const p1 = parseSimpleEmissiveSnippet('\n totalEmissiveRadiance += vec3(1.35, 0.98, 0.48) * (0.04 + 1.38 * uNight);');
  assert.ok(p1);
  approx(p1.r, 1.35); approx(p1.g, 0.98); approx(p1.b, 0.48);
  approx(p1.base, 0.04); approx(p1.gain, 1.38); approx(p1.e0, 0); approx(p1.e1, 0); assert.equal(p1.useDiff, 0);

  // 2) vec3 * (base + uNight * gain)
  const p2 = parseSimpleEmissiveSnippet('totalEmissiveRadiance += vec3(0.14, 0.68, 0.90) * (0.08 + uNight * 1.15);');
  assert.ok(p2);
  approx(p2.base, 0.08); approx(p2.gain, 1.15);

  // 3) vec3 * (base + gain * smoothstep(e0, e1, uNight)) (text-3d.js pattern!)
  const p3 = parseSimpleEmissiveSnippet('totalEmissiveRadiance += vec3(1.25, 0.98, 0.58) * (0.12 + 1.65 * smoothstep(0.04, 0.62, uNight));');
  assert.ok(p3);
  approx(p3.base, 0.12); approx(p3.gain, 1.65); approx(p3.e0, 0.04); approx(p3.e1, 0.62);

  // 4) uNight * vec3 * k and vec3 * uNight * k and uNight * vec3
  const p4a = parseSimpleEmissiveSnippet('totalEmissiveRadiance += uNight * vec3(1.18, 0.98, 0.74) * 0.52;');
  assert.ok(p4a); approx(p4a.base, 0); approx(p4a.gain, 0.52); approx(p4a.r, 1.18);
  const p4b = parseSimpleEmissiveSnippet('totalEmissiveRadiance += vec3(0.62, 0.5, 0.32) * uNight * 0.65;');
  assert.ok(p4b); approx(p4b.base, 0); approx(p4b.gain, 0.65);
  const p4c = parseSimpleEmissiveSnippet('totalEmissiveRadiance += uNight * vec3(0.35, 0.7, 2.2);');
  assert.ok(p4c); approx(p4c.base, 0); approx(p4c.gain, 1.0); approx(p4c.b, 2.2);

  // 5) diffuseColor.rgb * mix(...) and smoothstep(...)
  const p5a = parseSimpleEmissiveSnippet('totalEmissiveRadiance += diffuseColor.rgb * mix(0.15, 2.6, uNight);');
  assert.ok(p5a); assert.equal(p5a.useDiff, 1); approx(p5a.base, 0.15); approx(p5a.gain, 2.45);
  const p5b = parseSimpleEmissiveSnippet('totalEmissiveRadiance += diffuseColor.rgb * mix(0.120, 1.850, smoothstep(0.08, 0.65, uNight));');
  assert.ok(p5b); assert.equal(p5b.useDiff, 1); approx(p5b.base, 0.12); approx(p5b.gain, 1.73); approx(p5b.e0, 0.08); approx(p5b.e1, 0.65);
  const p5c = parseSimpleEmissiveSnippet('totalEmissiveRadiance += diffuseColor.rgb * (0.05 + 1.85 * smoothstep(0.05, 0.65, uNight));');
  assert.ok(p5c); assert.equal(p5c.useDiff, 1); approx(p5c.base, 0.05); approx(p5c.gain, 1.85);

  // 6) Must strictly REJECT time-animated, world-position, normal-based, multiplicative, or #ifdef shaders
  assert.equal(parseSimpleEmissiveSnippet('totalEmissiveRadiance += vec3(2.2, 0.18, 0.12) * (0.3 + 2.4 * uNight) * (0.5 + 0.5 * sin(uTime * 3.2));'), null);
  assert.equal(parseSimpleEmissiveSnippet('{ float crnG = smoothstep(85.0, 95.5, vWPos.y); totalEmissiveRadiance += vec3(0.76, 0.92, 1.15) * uNight; }'), null);
  assert.equal(parseSimpleEmissiveSnippet('totalEmissiveRadiance *= mix(0.06, 1.55, smoothstep(0.04, 0.65, uNight));'), null);
  assert.equal(parseSimpleEmissiveSnippet('#ifdef USE_INSTANCING_COLOR totalEmissiveRadiance += vColor * uNight; #endif'), null);
  assert.equal(parseSimpleEmissiveSnippet('{ vec3 Nw = normalize((vec4(normal, 0.0) * viewMatrix).xyz); totalEmissiveRadiance += diffuseColor.rgb * uNight; }'), null);
});

test('createCityBuildField gates idle GPU cost to 0, ignores hidden meshes, holds trees until warmed, and finishes cleanly', () => {
  const field = createCityBuildField({ x0: -2000, z0: -2000, w: 4000, d: 4000, size: 32, riseDurationSec: 0.8 });
  const inBox = (x0, z0, x1, z1) => (cx, cz, r) => (cx + r >= x0 && cx - r <= x1 && cz + r >= z0 && cz - r <= z1);

  // 1) Empty/untracked city starts fully built (255) and inactive in view (0.000 ms GPU idle contract!)
  field.beginFrame();
  const r0 = field.step(0.016, inBox(-500, -500, 500, 500), false);
  assert.equal(r0.activeInView, false, 'untouched city must report activeInView=false');
  assert.equal(field.getActiveCount(), 0);

  // 2) Park a distant CBD cell around (1000, 1000) cold while camera sits at Monas (-500..500)
  const box = field.sphereToCellBox(1000, 1000, 50);
  field.markColdOffscreen(box);
  const midIdx = box[1] * field.size + box[0];
  assert.equal(field.data[midIdx], 0, 'off-screen cold cell must park at 0 so trees stay hidden');

  // While camera is still at Monas (-500..500), distant cold CBD cells MUST NOT trigger activeInView!
  field.beginFrame();
  const rMonas = field.step(0.016, inBox(-500, -500, 500, 500), false);
  assert.equal(rMonas.activeInView, false, 'distant off-screen cold cells must NOT activate vertex animation in current view');

  // 3) Camera enters CBD (700..1300) with 2 visible meshes still waiting and 2 already warmed:
  //    progress advances into road/building phase (< 0.45), holding trees strictly hidden (< 0.62)!
  for (let i = 0; i < 30; i++) {
    field.beginFrame();
    field.noteVisibleMesh(box, true);
    field.noteVisibleMesh(box, true);
    field.noteVisibleMesh(box, false);
    field.noteVisibleMesh(box, false);
    const r = field.step(0.05, inBox(700, 700, 1300, 1300), false);
    assert.equal(r.activeInView, true);
  }
  assert.equal(field.val[midIdx], 0, `partial warm must hold atomically at 0 until all cell meshes are GPU-ready (zero stiff 0.42 freeze!), got ${field.val[midIdx]}`);

  // 4) All visible meshes finish warming (even if an un-noted hidden mesh exists!): cell glides cleanly through 0.62..1.00 to 255, then turns activeInView OFF!
  let sawTreePhase = false;
  let lastRes = null;
  for (let i = 0; i < 40; i++) {
    field.beginFrame();
    field.noteVisibleMesh(box, false);
    lastRes = field.step(0.04, inBox(700, 700, 1300, 1300), false);
    if (field.val[midIdx] > 0.62 && field.val[midIdx] < 0.99) sawTreePhase = true;
  }
  assert.equal(sawTreePhase, true, 'must smoothly animate through tree sprout phase (0.62..1.00)');
  assert.equal(field.data[midIdx], 255, 'completed cell must settle cleanly at 255');
  assert.equal(lastRes.activeInView, false, 'completed view must return activeInView=false (0.000 ms GPU idle!)');
  assert.equal(field.getActiveCount(), 0);
});

test('traffic automotive optics: road-aligned zero-box beams, stable aMeta hash, rain fast-path, and single/dual lamp modes', () => {
  const src = fs.readFileSync(new URL('../src/sim/traffic.js', import.meta.url), 'utf8');
  const matStart = src.indexOf('const headBeamGeo =');
  const matEnd = src.indexOf('const VEH_SH_MAX =');
  assert.ok(matStart > 0 && matEnd > matStart, 'must locate headBeamGeo/beamMat block in src/sim/traffic.js');
  const block = src.slice(matStart, matEnd);

  assert.ok(!/gl_InstanceID/.test(block), 'beam shaders must NEVER hash gl_InstanceID (causes panning flicker); use deterministic aMeta.x from v.uid');
  assert.ok(block.includes('polygonOffset: true'), 'beamMat must enable polygonOffset to prevent road seam z-clipping');
  assert.ok(block.includes('uWeatherLUT') && block.includes('if (uRainOn < 0.01 || uWeatherLUTOn < 0.5)'), 'locRainB must use 1-tap uWeatherLUT with clear-night early exit instead of 8-tap loop');
  assert.ok(block.includes('farEnv') && block.includes('sideEnv') && block.includes('evalOptic('), 'headlight ground pool must use smooth inverse-square Gaussian optics + C2 zero-boundary envelope');
  assert.ok(block.includes('isMoto') && block.includes('isChmsl'), 'optics must distinguish single-optic motorcycles and include CHMSL third brake flare');

  const stepStart = src.indexOf('if (needHead)');
  const stepEnd = src.indexOf('if (needTrail)', stepStart);
  assert.ok(stepStart > 0 && stepEnd > stepStart, 'must locate needHead/needTail update block in interpolateTraffic');
  const stepBlock = src.slice(stepStart, stepEnd);

  assert.ok(!/BM\.compose\(BP,\s*Q,\s*BS\)/.test(stepBlock), 'headBeams must NEVER inherit suspension pitch/roll Q (slices beams underground when braking/leaning)');
  assert.ok(stepBlock.includes('headMetaAttr.array[m4]') && stepBlock.includes('tailMetaAttr.array[m4]'), 'stepTraffic must upload deterministic per-vehicle aMeta vec4 attributes');
});

test('SignAtlasBatcher packs multiple signs into shared 2048x2048 atlas cells registered in LMK_DETAIL with castShadow=false', () => {
  const scene = new THREE.Scene();
  const LMK_DETAIL = [];
  const batcher = createSignAtlasBatcher({ scene, LMK_DETAIL, renderer: null, patch: null, rep: null });

  const m1 = batcher.registerArchSign(512, 128, 'signA', () => {}, 'vec3(1.0, 0.95, 0.85)', 1.5, 0);
  const m2 = batcher.registerArchSign(256, 256, 'signB', () => {}, 'vec3(0.8, 0.95, 1.0)', 1.2, 0);
  const mCut = batcher.registerCanvasPBR(512, 128, 'cutSign', () => {}, { alphaTest: 0.18, emissive: 0xffffff, emissiveIntensity: 0.6, double: true });
  const mDirect = batcher.registerCanvasPBR(256, 256, 'directMat', () => {}, { roughness: 0.5 });

  // Place 3 opaque quads in the same 640m spatial cell and 1 cutout quad nearby
  batcher.enqueueGeometry(m1, new THREE.PlaneGeometry(8, 2), 100, 120, 0.72);
  batcher.enqueueGeometry(m2, new THREE.PlaneGeometry(4, 4), 150, 140, 0.72);
  batcher.enqueueGeometry(m1, new THREE.PlaneGeometry(6, 2), 200, 180, 0.72);
  batcher.enqueueGeometry(mCut, new THREE.PlaneGeometry(10, 2.5), 110, 130, 0.58);

  // Direct standalone mesh in scene must materialize its own CanvasTexture on flush
  const directMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mDirect);
  scene.add(directMesh);

  batcher.flush();

  const stats = batcher.getStats();
  assert.equal(stats.opaquePages, 1, '2 opaque signs must share 1 atlas page');
  assert.equal(stats.cutoutPages, 1, 'cutout sign must pack onto 1 cutout atlas page');
  assert.equal(stats.batchedQuads, 4, 'all 4 placed quads must be batched');
  assert.equal(stats.flushedMeshes, 2, '3 opaque quads in 1 cell + 1 cutout quad must emit exactly 2 draw calls');
  assert.equal(LMK_DETAIL.length, 2, 'both merged sign cell meshes must register in LMK_DETAIL');
  for (const d of LMK_DETAIL) {
    assert.equal(d.m.castShadow, false, 'batched architectural signs must never cast shadows');
    assert.ok(d.minZ >= 0.58, 'batched architectural signs must cull at macro overview');
    assert.ok(d.m.geometry.attributes.aSignGlow, 'batched geometry must carry per-vertex aSignGlow');
    assert.ok(d.m.geometry.attributes.aSignCtrl, 'batched geometry must carry per-vertex aSignCtrl');
    const uv = d.m.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      assert.ok(uv.getX(i) > 0 && uv.getX(i) < 1 && uv.getY(i) > 0 && uv.getY(i) < 1, 'remapped atlas UV must lie strictly inside (0, 1)');
    }
  }
  assert.ok(mDirect.map && mDirect.map.isTexture, 'direct standalone mesh must lazily materialize its CanvasTexture on flush');
  assert.equal(m1.userData._signMeta.canvas, null, 'atlas-only sign must release temporary 2D canvas after flush');
});

test('Render-cycle pruning invariants: 1x tree windAt, <=900m tree tiles, dynamic Stage-1 landmarks, Overview LOD2, LMK merge, and lazy post RTs', () => {
  const tw = fs.readFileSync(new URL('../src/world/vegetation/trees-wind-bakes.js', import.meta.url), 'utf8');
  const tileM = tw.match(/TREE_TILE_SZ\s*=\s*(\d+)/);
  assert.ok(tileM && Number(tileM[1]) <= 900, `TREE_TILE_SZ must be <= 900m (got ${tileM?.[1]})`);
  const tvStart = tw.indexOf('const TREE_V =');
  const tvElse = tw.indexOf('#else', tvStart);
  const tvEnd = tw.indexOf('#endif`;', tvElse);
  const tvFar = tw.slice(tvStart, tvElse);
  const tvNear = tw.slice(tvElse, tvEnd);
  assert.ok((tvNear.match(/\bwindAt\(/g) || []).length <= 1, 'near TREE_V must execute <= 1 windAt() lookup per vertex');
  assert.equal((tvNear.match(/\bpushAt\(/g) || []).length, 1, 'near TREE_V must execute exactly 1 pushAt() lookup per vertex');
  assert.ok((tvFar.match(/\bwindAt\(/g) || []).length <= 1, 'far TREE_V must execute <= 1 windAt() lookup per vertex');
  assert.ok(tvFar.includes('uWind.xy') && tvNear.includes('uWind.xy'), 'TREE_V must use lightweight analytic uWind macro sway');
  assert.ok(tvFar.includes('aLeaf.w < -1.5') && tvNear.includes('aLeaf.w < -1.5'), 'both near and far TREE_V must bend palm fronds');
  assert.ok(tw.includes('uWindMeta.w') && tw.includes('S.column ? 4 : (S.shrub ? 3 : 4)') && tw.includes('const nearPpm = CFG.mobileLite ? 2.45 : 1.65;'), 'Opsi 1 volumetric LOD2 multi-lobe dome-cross, nearPpm 1.65, and weather rain-load droop must stay wired');
  assert.ok(tw.includes('chunkInstanced(lampMesh, 650)'), 'lampPole must chunk into <=650m spatial cells');
  const sw = fs.readFileSync(new URL('../src/atmosphere/sky-weather.js', import.meta.url), 'utf8');
  assert.ok(sw.includes('targetRainLoad') && sw.includes('_windState.rainLoad'), 'stepWindClock must drive diurnal wind speed and pack rain/storm load into uWindMeta.w');

  const tk = fs.readFileSync(new URL('../src/world/landmarks/toolkit.js', import.meta.url), 'utf8');
  assert.ok(tk.includes('tryEnqueueLMK'), 'LMK.put must intercept signMeta materials into SignAtlasBatcher');
  assert.ok(tk.includes("cacheKey === 'uni_t_1'") && tk.includes("'uniEmiMerged'"), 'LMK must merge canonical uni_t_1 plain and uni_emi/chan3d emissive meshes');
  assert.ok(tk.includes('s2 < 2.25 && dy < 2.05 && s0 < 1.25') && tk.includes('castZ: mLite ? 99 : 1.55'), 'LMK must route small props/furniture into overview-culled LMK_DETAIL and disable detail shadows on mobileLite');

  const vc = fs.readFileSync(new URL('../vite.config.js', import.meta.url), 'utf8');
  assert.ok(vc.includes('manualChunks(id, { getModuleInfo })') && vc.includes("return 'landmarks-south'"), 'vite.config.js must use automatic graph-driven Stage-1 regional splitting');

  const mn = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(!/import\s+\{[^}]*\}\s+from\s+['"]\.\/world\/landmarks\/(?:central-park|podomoro-city|senayan-gbk-dpr|scbd-semanggi)\.js['"]/.test(mn), 'Stage-1 landmarks must not be statically imported in main.js');
  assert.ok(mn.includes("import('./world/landmarks/stage1-central.js')") && mn.includes("import('./world/landmarks/stage1-west.js')") && mn.includes("import('./world/landmarks/stage1-south.js')"), 'main.js must dynamically import regional Stage-1 landmark bundles');

  const ob = fs.readFileSync(new URL('../src/world/buildings/osm-buildings.js', import.meta.url), 'utf8');
  const os = fs.readFileSync(new URL('../src/world/buildings/overview-skyline.js', import.meta.url), 'utf8');
  assert.ok(ob.includes('OVERVIEW_SKYLINE') && ob.includes('createOverviewSkylineMaterial(ctx)') && os.includes("'bldLod2'"), 'osm-buildings.js must emit procedural Overview LOD2 Skyline');
  assert.ok(os.includes('aSkyMeta') && os.includes('addPitchedRoof') && ob.includes('addPolygonHipRoof') && ob.includes('rectTier >= 0.94') && os.includes('userData.hasArchPBR = true'), 'Option 1 bldLod2 must pack per-building aSkyMeta facade grammar, guard OBB pitched roofs with rectTier >= 0.94, use addPolygonHipRoof for L/U/T shapes, and opt out of redundant _uniArch PBR');
  const fl = fs.readFileSync(new URL('../src/loop/frame-loop.js', import.meta.url), 'utf8');
  assert.ok(fl.includes('applyOverviewSkylineVisibility(false, wantLod2)') && fl.includes('wantLod2 = overviewVisible(_inLod2Overview, z)'), 'frame loop must apply the tested overview hysteresis to REAL_BLDG and OVERVIEW_SKYLINE');

  const pip = fs.readFileSync(new URL('../src/post/pipeline.js', import.meta.url), 'utf8');
  assert.ok(pip.includes('_ensureRTs(') && pip.includes('_releaseRTs('), 'VolumetricPass must lazily allocate and release idle RTs');
  assert.ok(pip.includes('uFuseCloud') && pip.includes('tFuseCloud'), 'GRADE must support dry-frame CloudOverlayPass blit fusion');
  const av = fs.readFileSync(new URL('../src/atmosphere/aviation.js', import.meta.url), 'utf8');
  assert.ok(av.includes('contrailMesh.visible = !inCel && anyContrail'), 'contrailMesh must hide when zero contrails are active');
});
