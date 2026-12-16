import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';

import {
  BONE_COUNT,
  BONE_BIND_POS,
  BONE_PELVIS,
  BONE_HEAD,
  BONE_FOOT_L,
  BONE_FOOT_R,
  BONE_HAND_R,
  BONE_HAND_L,
  CLIP_IDLE,
  CLIP_WALK,
  CLIP_JOG,
  CLIP_SPRINT,
  CLIP_STAIR_UP,
  CLIP_STAIR_DN,
  CLIP_SIT,
  CLIP_STUMBLE,
  CLIP_DUCK_COVER,
  CLIP_FALL_PRONE,
  FULL_CLIP_COUNT,
  UPPER_NONE,
  UPPER_PHONE,
  UPPER_UMBRELLA,
  UPPER_HAIL_WAVE,
  UPPER_CHAT,
  UPPER_TAP_CARD,
  UPPER_CLIP_COUNT,
  TOTAL_BAT_CLIPS,
  BAT_WIDTH,
  BAT_HEIGHT,
  BAT_FRAMES,
  BAT_BAND_ROWS,
  BAT_MASK_ROW0,
  CLIP_STRIDE_CYCLE_M,
  CLIP_STANCE_FRAC,
  CLIP_NAMES,
  HUMAN_VERTEX_ATTRIB_SLOTS,
  MAX_WEBGL2_ATTRIB_SLOTS,
  createHumanGeometry,
  bakeHumanAnimationTexture,
  sampleBatBoneDQ,
  dqTransformPoint,
  createHumanMaterials,
  updateHumanBlendState,
  writeHumanInstanceAttributes,
  countHumanVertexAttribSlots,
  deterministicSeedHash,
} from '../src/sim/human-rig-bat.js';

import {
  NAV_BACKEND_ORCA,
  NAV_BACKEND_RECAST,
  EDGE_FLAG_BLOCKED_DISASTER,
  EDGE_FLAG_BLOCKED_FIRE,
  EDGE_FLAG_CROSSWALK_RED,
  AGENT_FLAG_ACTIVE,
  VEH_STRIDE,
  CROSSWALK_GAP_MARGIN_S,
  RECAST_VS_ORCA_EVALUATION,
  serializeNavGraphToCSR,
  HierarchicalAStarRouter,
  ObstacleWorldIndex,
  Orca25DBackend,
  CrowdNavEngine,
  evaluateCrosswalkSafeGap,
  createRecastDetourAdapter,
  createLocalCrowdNavigator,
} from '../src/sim/local-crowd-nav.js';

import { SpatialNavGraph, LAYER_GROUND, LAYER_ELEVATED, LAYER_UNDERPASS } from '../src/sim/unified-agent-kernel.js';
import { damageRole, DAMAGE_ROLE } from '../src/disaster/damage-gpu.js';
import { checkPatchKeyBudget, stripJsComments } from '../scripts/lib/engine-invariants.mjs';

/* ============================================================================
   1. PROCEDURAL 22-BONE HUMAN GEOMETRY & <= 16 WEBGL2 VERTEX ATTRIBUTE SLOTS
   ============================================================================ */

test('Human Rig Geometry: indexed 2-bone skinned mesh fits tri/vert budgets, <=16 WebGL2 slots, and 0 flipped faces', () => {
  const geo = createHumanGeometry();
  assert.ok(geo.index, 'human geometry must be indexed (Uint16Array)');
  const verts = geo.attributes.position.count;
  const tris = geo.index.count / 3;

  assert.ok(tris >= 600 && tris <= 1100, `expected 600..1100 tris with 3D hijab/cap/hoodie/hair/skirt, got ${tris}`);
  assert.ok(verts >= 420 && verts <= 660, `expected 420..660 shared verts, got ${verts}`);
  assert.ok(verts < 825, `must invoke far fewer vertices than legacy 825 non-indexed mesh (got ${verts})`);
  assert.equal(geo.attributes.uv, undefined, 'uv attribute must be omitted to stay within 14/16 WebGL2 slots');

  // Count exact WebGL2 attribute slots including InstancedMesh (instanceMatrix=4, instanceColor=1) + aAnim0/aAnim1/aMeta (3)
  const totalSlots = countHumanVertexAttribSlots(geo, true, true) + 3;
  assert.equal(totalSlots, HUMAN_VERTEX_ATTRIB_SLOTS);
  assert.ok(totalSlots <= MAX_WEBGL2_ATTRIB_SLOTS, `WebGL2 attrib slots (${totalSlots}) must be <= ${MAX_WEBGL2_ATTRIB_SLOTS}`);

  // Verify skin indices, weights, paint zones, and ground contact
  const skIdx = geo.attributes.aSkinIdx.array;
  const skWgt = geo.attributes.aSkinWgt.array;
  const paint = geo.attributes.aPaint.array;
  const pos = geo.attributes.position.array;
  const nrm = geo.attributes.normal.array;
  const paintSet = new Set();
  let minY = Infinity, maxY = -Infinity;

  for (let i = 0; i < verts; i++) {
    const b0 = skIdx[i * 2], b1 = skIdx[i * 2 + 1];
    const w0 = skWgt[i * 2], w1 = skWgt[i * 2 + 1];
    assert.ok(b0 >= 0 && b0 < BONE_COUNT && b1 >= 0 && b1 < BONE_COUNT, `invalid bone index at vert ${i}`);
    assert.ok(w0 >= 0 && w1 >= 0 && Math.abs((w0 + w1) - 1.0) < 1e-4, `weights must sum to 1 at vert ${i}`);
    paintSet.add(paint[i]);
    const y = pos[i * 3 + 1];
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    const nl = Math.hypot(nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]);
    assert.ok(Math.abs(nl - 1.0) < 1e-3, `vertex normal not unit length at vert ${i}`);
  }
  assert.ok(Math.abs(minY) < 1e-4, `soles must sit flush at y=0, got ${minY}`);
  assert.ok(maxY >= 1.70 && maxY <= 1.80, `human height should be ~1.74m, got ${maxY}`);
  for (const zone of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]) assert.ok(paintSet.has(zone), `missing aPaint zone ${zone} (incl. longHair=5, hijabDrape=6, capBrim=7, hoodieHood=8, skirt=9)`);

  // Verify outward CCW triangle winding (0 flipped, 0 degenerate)
  const idx = geo.index.array;
  let flipped = 0, degen = 0;
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
    const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
    if (Math.hypot(fx, fy, fz) < 1e-8) { degen++; continue; }
    const anx = nrm[a] + nrm[b] + nrm[c], any = nrm[a + 1] + nrm[b + 1] + nrm[c + 1], anz = nrm[a + 2] + nrm[b + 2] + nrm[c + 2];
    if (fx * anx + fy * any + fz * anz < 0) flipped++;
  }
  assert.equal(degen, 0, 'zero degenerate triangles allowed');
  assert.equal(flipped, 0, 'zero inverted-winding triangles allowed');
  geo.dispose();
});

/* ============================================================================
   2. 256x128 RGBA16F DUAL-QUATERNION BAT: UNIT NORM, FINITE, & ZERO FOOT SLIP
   ============================================================================ */

test('BAT Texture: 256x128 RGBA16F (256 KB) Dual-Quaternions are finite, unit-norm, orthogonal, and foot-locked (0 slip)', () => {
  const bat = bakeHumanAnimationTexture({ keepFloatCopy: true });
  assert.equal(bat.width, BAT_WIDTH);
  assert.equal(bat.height, BAT_HEIGHT);
  assert.equal(bat.byteLength, 256 * 128 * 4 * 2, 'must be exactly 256 KB RGBA16F VRAM');
  assert.equal(bat.texture.type, THREE.HalfFloatType);

  const fromHalf = THREE.DataUtils.fromHalfFloat;
  let maxNormErr = 0, maxOrthoErr = 0;

  for (let clip = 0; clip < TOTAL_BAT_CLIPS; clip++) {
    const colBand = clip & 3;
    const rowBand = clip >> 2;
    for (let f = 0; f < BAT_FRAMES; f++) {
      const x = colBand * 64 + f * 2;
      for (let b = 0; b < BONE_COUNT; b++) {
        const y = rowBand * BAT_BAND_ROWS + b;
        const oR = (y * BAT_WIDTH + x) * 4;
        const oD = (y * BAT_WIDTH + x + 1) * 4;
        const rx = fromHalf(bat.halfData[oR]),     ry = fromHalf(bat.halfData[oR + 1]), rz = fromHalf(bat.halfData[oR + 2]), rw = fromHalf(bat.halfData[oR + 3]);
        const dx = fromHalf(bat.halfData[oD]),     dy = fromHalf(bat.halfData[oD + 1]), dz = fromHalf(bat.halfData[oD + 2]), dw = fromHalf(bat.halfData[oD + 3]);
        assert.ok(Number.isFinite(rx) && Number.isFinite(ry) && Number.isFinite(rz) && Number.isFinite(rw), `non-finite qr at clip=${clip} f=${f} b=${b}`);
        assert.ok(Number.isFinite(dx) && Number.isFinite(dy) && Number.isFinite(dz) && Number.isFinite(dw), `non-finite qd at clip=${clip} f=${f} b=${b}`);
        const nErr = Math.abs(Math.hypot(rx, ry, rz, rw) - 1.0);
        const oErr = Math.abs(rx * dx + ry * dy + rz * dz + rw * dw);
        if (nErr > maxNormErr) maxNormErr = nErr;
        if (oErr > maxOrthoErr) maxOrthoErr = oErr;
      }
    }
  }
  assert.ok(maxNormErr < 0.004, `BAT real-quat unit-norm error too high: ${maxNormErr}`);
  assert.ok(maxOrthoErr < 0.004, `BAT dual-quat orthogonality error too high: ${maxOrthoErr}`);

  // Verify upper-body mask rows isolate legs (0.0) and keep umbrella left arm free (0.0)
  for (let u = 0; u < UPPER_CLIP_COUNT; u++) {
    const row = BAT_MASK_ROW0 + u;
    const legMask = fromHalf(bat.halfData[(row * BAT_WIDTH + BONE_FOOT_L) * 4]);
    const pelvisMask = fromHalf(bat.halfData[(row * BAT_WIDTH + BONE_PELVIS) * 4]);
    assert.equal(legMask, 0, `upper overlay ${u} must never overwrite legs`);
    assert.equal(pelvisMask, 0, `upper overlay ${u} must never overwrite pelvis`);
  }
  const umbLeftHandMask = fromHalf(bat.halfData[((BAT_MASK_ROW0 + UPPER_UMBRELLA - 1) * BAT_WIDTH + BONE_HAND_L) * 4]);
  const umbRightHandMask = fromHalf(bat.halfData[((BAT_MASK_ROW0 + UPPER_UMBRELLA - 1) * BAT_WIDTH + BONE_HAND_R) * 4]);
  assert.equal(umbLeftHandMask, 0, 'umbrella overlay must leave left arm free to swing on walks/stairs');
  assert.ok(umbRightHandMask > 0.99, 'umbrella overlay must control right hand');

  // Clip Stride Lock (ZERO foot sliding across all 5 locomotion clips!)
  const qr = new Float32Array(4), qd = new Float32Array(4), pt = new Float32Array(3);
  for (const clip of [CLIP_WALK, CLIP_JOG, CLIP_SPRINT, CLIP_STAIR_UP, CLIP_STAIR_DN]) {
    const cyc = CLIP_STRIDE_CYCLE_M[clip];
    const stance = CLIP_STANCE_FRAC[clip];
    let prevWorldX = null;
    let maxStepSlip = 0;
    let totalDrift = 0;
    let startWorldX = null;
    for (let k = 0; k <= 20; k++) {
      const ph = (k / 20) * (stance * 0.92);
      sampleBatBoneDQ(bat.halfData, clip, ph, BONE_FOOT_L, qr, qd);
      dqTransformPoint(qr, qd, BONE_BIND_POS[BONE_FOOT_L * 3], BONE_BIND_POS[BONE_FOOT_L * 3 + 1], BONE_BIND_POS[BONE_FOOT_L * 3 + 2], pt);
      const worldX = pt[0] + ph * cyc;
      if (startWorldX === null) startWorldX = worldX;
      if (prevWorldX !== null) maxStepSlip = Math.max(maxStepSlip, Math.abs(worldX - prevWorldX));
      totalDrift = Math.max(totalDrift, Math.abs(worldX - startWorldX));
      prevWorldX = worldX;
      assert.ok(pt[1] >= 0.080, `${CLIP_NAMES[clip]} ankle dipped below pavement (${pt[1]})`);
    }
    assert.ok(maxStepSlip < 0.010, `${CLIP_NAMES[clip]} step foot slip exceeded 1 cm: ${maxStepSlip}`);
    assert.ok(totalDrift < 0.015, `${CLIP_NAMES[clip]} cumulative stance drift exceeded 1.5 cm: ${totalDrift}`);
  }

  // Verify semantic disaster & sitting poses (real prone collapse, never sunken upright sitK hack)
  sampleBatBoneDQ(bat.halfData, CLIP_FALL_PRONE, 1.0, BONE_HEAD, qr, qd);
  dqTransformPoint(qr, qd, BONE_BIND_POS[BONE_HEAD * 3], BONE_BIND_POS[BONE_HEAD * 3 + 1], BONE_BIND_POS[BONE_HEAD * 3 + 2], pt);
  assert.ok(pt[1] > 0.05 && pt[1] < 0.30, `fall_prone head should rest cleanly on ground, got y=${pt[1]}`);

  sampleBatBoneDQ(bat.halfData, CLIP_DUCK_COVER, 0.5, BONE_HEAD, qr, qd);
  dqTransformPoint(qr, qd, BONE_BIND_POS[BONE_HEAD * 3], BONE_BIND_POS[BONE_HEAD * 3 + 1], BONE_BIND_POS[BONE_HEAD * 3 + 2], pt);
  assert.ok(pt[1] > 0.70 && pt[1] < 1.15, `duck_cover head should crouch low, got y=${pt[1]}`);

  bat.texture.dispose();
});

/* ============================================================================
   3. ZERO NEW patch() KEYS, MATERIAL PARITY, ANIMATED SHADOW & ZERO Math.random()
   ============================================================================ */

test('Shaders & Materials: 0 new patch() keys, pedUmb avoids damage leak, normal rotation + animated customDepthMaterial, 0 Math.random()', () => {
  // Static check: zero Math.random() in any of our new source files
  const ownedSources = [
    'src/sim/human-rig-bat.js',
    'src/sim/local-crowd-nav.js',
    'src/workers/nav-crowd.worker.js',
  ];
  const fileMap = {};
  for (const f of ownedSources) {
    const src = fs.readFileSync(f, 'utf8');
    fileMap[f] = src;
    assert.equal(/\bMath\.random\s*\(/.test(stripJsComments(src)), false, `Math.random() forbidden in ${f}`);
  }

  // Verify 0 new literal patch() keys contributed by our files
  const audit = checkPatchKeyBudget(fileMap, 40);
  assert.equal(audit.count, 0, `expected 0 new literal patch() keys in new files, got: ${[...audit.keys].join(', ')}`);

  // Verify damageRole('pedUmb') === DAMAGE_ROLE.none (fixes legacy 'umb' building shell leak!)
  assert.equal(damageRole('ped3'), DAMAGE_ROLE.none);
  assert.equal(damageRole('pedUmb'), DAMAGE_ROLE.none);
  assert.equal(damageRole('umb'), DAMAGE_ROLE.shell, 'legacy umb key leaked shell damage role');

  // Exercise createHumanMaterials() with a mock patch() capturing keys & compiled shader chunks
  const captured = {};
  const mockPatch = (mat, key, fn) => {
    captured[key] = { mat, fn };
    mat.userData.patchKey = key;
    mat.customProgramCacheKey = () => key;
    return mat;
  };
  const mats = createHumanMaterials(mockPatch, { uTime: { value: 1.0 }, uZoom: { value: 2.0 } });
  assert.ok(captured.ped3, 'must reuse literal key ped3');
  assert.ok(captured.pedUmb, 'must patch umbrella with key pedUmb');
  assert.equal(mats.pedDepthMat.customProgramCacheKey(), 'pedDepth');
  assert.equal(mats.pedDepthMat.userData.dynCast, true);

  // Compile mock shader strings matching renderer.js:1221 exact /*__JK_VLIB__*/ injection order!
  const mockPedSh = {
    uniforms: {},
    vertexShader: '#include <common>\n/*__JK_VLIB__*/\nvarying vec3 vWPos;\n#include <beginnormal_vertex>\n#include <begin_vertex>\n#include <color_vertex>',
    fragmentShader: '#include <common>\n/*__JK_FLIB__*/\n#include <color_fragment>\n#include <roughnessmap_fragment>\n#include <aomap_fragment>',
  };
  captured.ped3.fn(mockPedSh);
  assert.ok(mockPedSh.uniforms.uPedBat?.value === mats.bat.texture);
  const vlibPos = mockPedSh.vertexShader.indexOf('/*__JK_VLIB__*/');
  const batDeclPos = mockPedSh.vertexShader.indexOf('uniform sampler2D uPedBat;');
  const uTimeUsePos = mockPedSh.vertexShader.indexOf('uTime * uFreq');
  const uZoomUsePos = mockPedSh.vertexShader.indexOf('smoothstep(0.88, 1.36, uZoom)');
  assert.ok(vlibPos >= 0 && batDeclPos > vlibPos, 'PED_BAT_VERT_DECL must be injected AFTER /*__JK_VLIB__*/ so uTime/uZoom are declared before use');
  assert.ok(uTimeUsePos > vlibPos && uZoomUsePos > vlibPos, 'uTime and uZoom references must appear strictly after /*__JK_VLIB__*/');
  assert.ok(mockPedSh.vertexShader.includes('objectNormal = normalize(_pedQRot(_pedDqR, objectNormal))'), 'must rotate objectNormal in beginnormal_vertex');
  assert.ok(mockPedSh.vertexShader.includes('texelFetch(uPedBat'), 'must sample uPedBat via texelFetch');
  assert.ok(mockPedSh.vertexShader.includes('(1.0 - hideBag)'), 'hidden backpack must collapse cleanly to 0.0 (not 0.15x floating artifact)');
  assert.equal(mockPedSh.vertexShader.includes('hideBag * 0.85'), false, '0.15x residual backpack artifact must never return');

  // Standalone fallback (without /*__JK_VLIB__*/) must declare uTime & uZoom explicitly before PED_BAT_VERT_DECL
  const mockStandaloneSh = {
    uniforms: {},
    vertexShader: '#include <common>\n#include <beginnormal_vertex>\n#include <begin_vertex>\n#include <color_vertex>',
    fragmentShader: '#include <common>\n#include <aomap_fragment>',
  };
  captured.ped3.fn(mockStandaloneSh);
  assert.ok(
    mockStandaloneSh.vertexShader.indexOf('uniform float uTime;') < mockStandaloneSh.vertexShader.indexOf('uTime * uFreq'),
    'standalone pedMat vertex shader must declare uTime before use'
  );
  assert.ok(
    mockStandaloneSh.vertexShader.indexOf('uniform float uZoom;') < mockStandaloneSh.vertexShader.indexOf('smoothstep(0.88, 1.36, uZoom)'),
    'standalone pedMat vertex shader must declare uZoom before use'
  );

  const mockDepthSh = {
    uniforms: {},
    vertexShader: '#include <common>\n#include <begin_vertex>',
  };
  mats.pedDepthMat.onBeforeCompile(mockDepthSh);
  assert.ok(mockDepthSh.uniforms.uPedBat?.value === mats.bat.texture);
  assert.ok(mockDepthSh.vertexShader.includes('_pedEvalSkin('), 'customDepthMaterial must run identical GPU skeletal skinning');

  mats.dispose();
});

/* ============================================================================
   4. BLEND-TREE STATE MACHINE: CROSSFADES, STAIR+UMBRELLA, DISASTER POSES, JITTER
   ============================================================================ */

test('updateHumanBlendState: smooth crossfades, non-blocking stair+umbrella, disaster poses, and per-agent freqJitter', () => {
  const agentA = { id: 101, seed: 1.23, v: 1.3 };
  const agentB = { id: 202, seed: 4.56, v: 1.3 };

  // Start walking with umbrella on stairs -> stair clip active AND umbrella overlay blends in cleanly!
  let totalDs = 0;
  for (let i = 0; i < 20; i++) {
    const dt = 0.05;
    const ds = 0.96 * dt;
    totalDs += ds;
    updateHumanBlendState(agentA, dt, { speed: 0.96, ds, isStairUp: true, slope: 0.45, umbHold: 1.0 });
    updateHumanBlendState(agentB, dt, { speed: 0.0, ds: 0 });
  }
  assert.equal(agentA._anim.clipA, CLIP_STAIR_UP, 'must transition smoothly into stair_up');
  assert.equal(agentA._anim.upperClip, UPPER_UMBRELLA, 'umbrella must work simultaneously while climbing stairs');
  assert.ok(agentA._anim.upperW > 0.95, 'umbrella upperW must blend smoothly toward 1.0');
  assert.notEqual(agentA._anim.freqJitter, agentB._anim.freqJitter, 'freqJitter must differ per agent to prevent synchronized crowds');
  assert.ok(agentA._anim.freqJitter >= 0.84 && agentA._anim.freqJitter <= 1.18);

  // Disaster fall_prone drops umbrella & clamps at final prone frame
  for (let i = 0; i < 30; i++) {
    updateHumanBlendState(agentA, 0.05, { speed: 0, ds: 0, umbHold: 1.0, disasterPose: 'fall_prone' });
  }
  assert.equal(agentA._anim.clipA, CLIP_FALL_PRONE);
  assert.ok(agentA._anim.phA >= 0.99, 'fall_prone one-shot must clamp at end of collapse');
  assert.ok(agentA._anim.upperW < 0.05, 'fall_prone must drop upper-body umbrella overlay');

  // Verify attribute packer outputs finite values
  const a0 = new Float32Array(8), a1 = new Float32Array(8), am = new Float32Array(8);
  writeHumanInstanceAttributes(agentA._anim, 1, a0, a1, am);
  assert.equal(a0[4], CLIP_FALL_PRONE);
  assert.ok(Number.isFinite(am[7]) && Math.abs(am[7] - agentA._anim.freqJitter) < 1e-6);
});

/* ============================================================================
   5. CITYWIDE HIERARCHICAL A* ROUTING & LIVE DESTRUCTION REROUTING
   ============================================================================ */

test('Hierarchical A*: routes across multi-layer city graph, respects signals & live disaster blockedMask', () => {
  const g = new SpatialNavGraph(2048);
  const cols = 20, rows = 20, step = 40; // 760m x 760m stitched urban grid (> 360m triggers macro HPA* clusters)
  const ids = Array.from({ length: rows }, () => new Int32Array(cols));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ids[r][c] = g.addNode(c * step, 0.24, r * step, LAYER_GROUND, 'walk');
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (c + 1 < cols) g.addEdge(ids[r][c], ids[r][c + 1], (c === 9) ? 'crosswalk' : 'walk', true);
      if (r + 1 < rows) g.addEdge(ids[r][c], ids[r + 1][c], 'walk', true);
    }
  }
  // Add an elevated JPO + stairs bridging across column 9->10 at row 10
  const jpoL = g.addNode(9 * step, 5.4, 10 * step, LAYER_ELEVATED, 'jpo');
  const jpoR = g.addNode(10 * step, 5.4, 10 * step, LAYER_ELEVATED, 'jpo');
  g.addEdge(ids[10][9], jpoL, 'stair', true, 1.1);
  g.addEdge(jpoL, jpoR, 'jpo', true, 1.0);
  g.addEdge(jpoR, ids[10][10], 'stair', true, 1.1);

  const nav = createLocalCrowdNavigator({ useWorker: false });
  const info = nav.loadNavGraph(g);
  assert.equal(info.nodeCount, 402);
  assert.ok(info.clusters >= 9, `expected >= 9 macro clusters, got ${info.clusters}`);

  const startId = ids[2][1];
  const goalId = ids[17][18];
  const path1 = nav.findPath(startId, goalId);
  assert.ok(path1.length > 20, 'must find citywide path across macro clusters');
  assert.equal(path1[0], startId);
  assert.equal(path1[path1.length - 1], goalId);
  assert.ok(nav.router.stats.hierarchicalUsed >= 1, 'long route must use Hierarchical Macro A*');

  // Drop a 90m disaster crater right across the midpoint of path1 and verify rerouting avoids it!
  const midNode = path1[Math.floor(path1.length / 2)];
  const cx = nav.router.nodeX[midNode], cz = nav.router.nodeZ[midNode];
  const blockedN = nav.blockDisasterRadius(cx, cz, 85, EDGE_FLAG_BLOCKED_DISASTER, LAYER_GROUND);
  assert.ok(blockedN > 0, 'crater must mark ground edges blocked');

  const path2 = nav.findPath(startId, goalId);
  assert.ok(path2.length > 0, 'router must find valid detour around disaster crater');
  for (let i = 0; i < path2.length - 1; i++) {
    const u = path2[i], v = path2[i + 1];
    // Confirm no traversed edge carries EDGE_FLAG_BLOCKED_DISASTER
    let ok = false;
    for (let ei = nav.router.edgeHead[u]; ei < nav.router.edgeHead[u + 1]; ei++) {
      if (nav.router.edgeTo[ei] === v && (nav.router.edgeFlags[ei] & EDGE_FLAG_BLOCKED_DISASTER) === 0) {
        ok = true; break;
      }
    }
    assert.ok(ok, `detour path used a disaster-blocked edge ${u}->${v}`);
  }

  nav.clearDisasterState();
  const path3 = nav.findPath(startId, goalId);
  assert.ok(path3.length <= path2.length, 'clearing disaster must restore direct corridor');

  // Cross-module compatibility with @world-core SpatialNavGraph.blockRadius() -> exportCompactBuffers()
  g.blockRadius(cx, cz, 85, 1 << 0 /* NAV_BLOCK_CRATER */);
  const compact = g.exportCompactBuffers();
  nav.loadNavGraph(compact);
  const pathFromCompact = nav.findPath(startId, goalId);
  assert.ok(pathFromCompact.length > 0, 'must route around nodeBlockedMask from exportCompactBuffers()');
  for (let i = 0; i < pathFromCompact.length; i++) {
    assert.equal(compact.nodeBlockedMask[pathFromCompact[i]], 0, 'route must never step onto blocked node from exportCompactBuffers()');
  }
  nav.dispose();
});

/* ============================================================================
   6. 2.5D ORCA ZERO-PENETRATION: WALLS, TREES, PROPS, VEHICLES, CRATERS, FIRES
   ============================================================================ */

test('ORCA 2.5D: 0 penetrations against buildings, TREEDATA trunks, PKL props, vehicles, craters, rifts, fires & layer isolation', () => {
  const nav = createLocalCrowdNavigator({ useWorker: false, maxAgents: 256 });

  // Building footprint right in the path (20m x 12m)
  nav.obstacles.addBuildingPolygon([
    [10, -6], [30, -6], [30, 6], [10, 6],
  ], -1, 24);
  // TREEDATA format [x*2, z*2, sp, src] -> trunks at (0, 0), (5, 4), (5, -4)
  nav.obstacles.ingestTreeData([0, 0, 7, 0, 10, 8, 2, 0, 10, -8, 1, 0], [[40, 0, 3]]);
  // Street props (PKL + bollards)
  nav.obstacles.ingestStreetProps({ pklSpots: [[15, 0.24, 9.5]], bollards: [[6, 0, 0.25]] });
  // Live vehicle parked/rolling near sidewalk edge
  const vehBuf = new Float32Array(2 * VEH_STRIDE);
  vehBuf.set([101, 20, 0.24, -10.5, 4.0, 0.0, 1, 0, 2.3, 0.95], 0);
  vehBuf.set([102, 20, 0.24,  11.5, 0.0, 0.0, 1, 0, 2.5, 1.05], VEH_STRIDE);
  nav.setVehicles(vehBuf, 2);
  // Disaster crater, active fire, quake rift & fallen tree
  nav.setDisasterHazards({
    craters: [{ x: 38, y: 0.24, z: 6, r: 4.5 }],
    fires: [{ x: 38, y: 0.24, z: -6, r: 2.5 }],
    rifts: [{ ax: 46, az: -12, bx: 46, bz: -3, hw: 1.2, y: 0.24 }],
    fallenTrees: [{ ax: 46, az: 3, bx: 46, bz: 11, r: 0.65, y: 0.24 }],
  });

  // Spawn 48 agents walking across all obstacles + 4 elevated JPO agents at y = 5.4 m directly over ground agents
  const N = 52;
  const soa = {
    count: N,
    posX: new Float32Array(N), posY: new Float32Array(N), posZ: new Float32Array(N),
    velX: new Float32Array(N), velZ: new Float32Array(N),
    prefVx: new Float32Array(N), prefVz: new Float32Array(N),
    radius: new Float32Array(N).fill(0.34),
    maxSpeed: new Float32Array(N).fill(1.6),
    flags: new Uint16Array(N).fill(AGENT_FLAG_ACTIVE),
  };

  for (let i = 0; i < 48; i++) {
    const side = (i & 1) === 0 ? -1 : 1;
    soa.posX[i] = side < 0 ? -8 - (i % 6) * 1.4 : 54 + (i % 6) * 1.4;
    soa.posY[i] = 0.24;
    soa.posZ[i] = -14 + (i / 47) * 28;
    soa.prefVx[i] = side < 0 ? 1.4 : -1.4;
    soa.prefVz[i] = 0;
  }
  // 4 elevated JPO walkers at y = 5.4 m walking right over the ground tree/bollard/ground crowd
  for (let i = 48; i < 52; i++) {
    soa.posX[i] = -3 + (i - 48) * 1.8;
    soa.posY[i] = 5.4;
    soa.posZ[i] = 0.0;
    soa.prefVx[i] = 1.3;
    soa.prefVz[i] = 0;
  }

  let totalPenetrations = 0;
  for (let tick = 0; tick < 80; tick++) {
    // Advance moving vehicle 101 smoothly along x
    vehBuf[1] = -10 + ((tick * 0.25) % 70);
    nav.setVehicles(vehBuf, 2);

    const res = nav.stepCrowd(soa, 0.05, true);
    soa.posX.set(res.posX.subarray(0, N));
    soa.posZ.set(res.posZ.subarray(0, N));
    soa.velX.set(res.outVx.subarray(0, N));
    soa.velZ.set(res.outVz.subarray(0, N));

    for (let i = 0; i < 48; i++) {
      const m = nav.obstacles.measureMinClearance(soa.posX[i], soa.posY[i], soa.posZ[i], soa.radius[i]);
      if (m.clearance < -0.005) totalPenetrations++;
    }
  }
  assert.equal(totalPenetrations, 0, `ORCA must maintain strictly 0 obstacle penetrations, got ${totalPenetrations}`);

  // Elevated JPO agent at (x=0, y=5.4, z=0) must NOT be blocked by ground tree trunk (yMax=4.0) or ground bollard!
  assert.ok(soa.posX[48] > 1.0, '2.5D elevated JPO walker must pass freely above ground trees/bollards');
  nav.dispose();
});

/* ============================================================================
   7. UNSIGNALIZED CROSSWALK SAFE GAP ACCEPTANCE (TTC > crossingTime + 1.5s)
   ============================================================================ */

test('Crosswalk Safe Gap Acceptance: blocks stepping off curb when oncoming TTC <= crossingTime + 1.5s', () => {
  // 10m wide crosswalk from (0, -5) to (0, +5) at walkSpeed = 1.25 m/s -> crossingTime = 8.0s -> requiredGap = 9.5s!
  const baseCw = { startX: 0, startZ: -5, endX: 0, endZ: 5, pedY: 0.24, walkSpeed: 1.25 };

  // Case 1: Fast oncoming car 50m away at 10 m/s -> front bumper ~47m -> TTC ~ 4.7s < 9.5s -> UNSAFE!
  const rUnsafe = evaluateCrosswalkSafeGap({
    ...baseCw,
    vehicles: [{ id: 1, x: -50, y: 0.24, z: 0, vx: 10, vz: 0, hx: 1, hz: 0, halfLen: 2.3, halfWid: 0.95 }],
  });
  assert.equal(rUnsafe.safe, false, 'must reject unsafe TTC < crossingTime + 1.5s');
  assert.equal(rUnsafe.blockingVehicleId, 1);
  assert.equal(rUnsafe.crossingTime, 8.0);
  assert.equal(rUnsafe.requiredGapSec, 8.0 + CROSSWALK_GAP_MARGIN_S);

  // Case 2: Car far away at 130m moving 10 m/s -> TTC ~ 12.7s > 9.5s -> SAFE!
  const rSafe = evaluateCrosswalkSafeGap({
    ...baseCw,
    vehicles: [{ id: 2, x: -130, y: 0.24, z: 0, vx: 10, vz: 0, hx: 1, hz: 0, halfLen: 2.3, halfWid: 0.95 }],
  });
  assert.equal(rSafe.safe, true, 'must accept safe gap when TTC > crossingTime + 1.5s');

  // Case 3: Vehicle already physically inside crosswalk -> minTtc === 0 -> UNSAFE!
  const rInside = evaluateCrosswalkSafeGap({
    ...baseCw,
    vehicles: [{ id: 3, x: 0.5, y: 0.24, z: 0, vx: 2, vz: 0, hx: 1, hz: 0, halfLen: 2.3, halfWid: 0.95 }],
  });
  assert.equal(rInside.safe, false);
  assert.equal(rInside.minTtc, 0);

  // Case 4: Vehicle already past crosswalk (receding away) -> SAFE!
  const rReceding = evaluateCrosswalkSafeGap({
    ...baseCw,
    vehicles: [{ id: 4, x: 12, y: 0.24, z: 0, vx: 10, vz: 0, hx: 1, hz: 0, halfLen: 2.3, halfWid: 0.95 }],
  });
  assert.equal(rReceding.safe, true, 'receding vehicle past crosswalk must not block crossing');

  // Case 5: Vehicle on elevated tollway viaduct overhead (y = 6.2 m) -> SAFE for ground crosswalk!
  const rElevated = evaluateCrosswalkSafeGap({
    ...baseCw,
    vehicles: [{ id: 5, x: -10, y: 6.2, z: 0, vx: 20, vz: 0, hx: 1, hz: 0, halfLen: 2.3, halfWid: 0.95 }],
  });
  assert.equal(rElevated.safe, true, 'elevated viaduct traffic must not block ground crosswalk');
});

/* ============================================================================
   8. SWAPPABLE RECAST/DETOUR WASM ADAPTER & EMPIRICAL THROUGHPUT BENCHMARK
   ============================================================================ */

test('Swappable Backend B (Recast/Detour WASM hook) + Empirical ORCA Benchmark (< 1.5 ms @ 600 desktop / 200 mobile, 0 penetrations)', async () => {
  // 1) Verify graceful fallback when recast-navigation is not installed
  const engineFallback = new CrowdNavEngine({ backend: NAV_BACKEND_RECAST, maxAgents: 128 });
  assert.equal(engineFallback.backend.id, NAV_BACKEND_ORCA);
  assert.ok(engineFallback.backendFallbackReason.includes('not installed'));
  engineFallback.dispose();

  // 2) Verify clean adapter hook accepts an injected recast-navigation module seamlessly
  let mockInitCalled = false;
  let mockUpdateCalls = 0;
  const mockRecast = {
    async init() { mockInitCalled = true; },
    NavMesh: class {},
    TileCache: class { addCylinderObstacle() { return 42; } },
    Crowd: class {
      update() { mockUpdateCalls++; }
      getAgents() { return [{ velocity: () => ({ x: 1.2, z: 0.3 }), position: () => ({ x: 5, y: 0.24, z: 6 }) }]; }
      destroy() {}
    },
  };
  const adapter = createRecastDetourAdapter({ recastModule: mockRecast, tileSizeM: 128, maxAgents: 64 });
  const initRes = await adapter.init();
  assert.equal(initRes.ready, true);
  assert.equal(mockInitCalled, true);
  adapter.setAgents({ count: 1, posX: new Float32Array([0]), posY: new Float32Array([0.24]), posZ: new Float32Array([0]) });
  adapter.step(0.05);
  assert.equal(mockUpdateCalls, 1);
  assert.ok(Math.abs(adapter.outVx[0] - 1.2) < 1e-5);
  adapter.dispose();

  // 3) Empirical Throughput Benchmark: realistic 220m Jakarta CBD corridor with buildings, trees, vehicles, craters
  function runBenchmark(agentCount, ticks = 40) {
    const nav = createLocalCrowdNavigator({ useWorker: false, maxAgents: Math.max(256, agentCount) });
    // 24 Jakarta commercial buildings flanking sidewalks + 60 street trees + 20 PKL/seats + 24 vehicles + 2 disaster craters/fires
    for (let b = 0; b < 24; b++) {
      const bx = -110 + (b % 12) * 20;
      const bz = b < 12 ? -22 : 10;
      nav.obstacles.addBuildingPolygon([[bx, bz], [bx + 15, bz], [bx + 15, bz + 12], [bx, bz + 12]], -1, 24);
    }
    const trees = [];
    for (let t = 0; t < 60; t++) {
      const tx = -110 + (t % 30) * 7.5;
      const tz = t < 30 ? -8.5 : 8.5;
      trees.push(Math.round(tx * 2), Math.round(tz * 2), t % 8, 0);
    }
    nav.obstacles.ingestTreeData(trees);
    const vehBuf = new Float32Array(24 * VEH_STRIDE);
    for (let v = 0; v < 24; v++) {
      const vx = -100 + (v % 12) * 18;
      const vz = v < 12 ? -3.0 : 3.0;
      vehBuf.set([v, vx, 0.24, vz, v < 12 ? 7 : -7, 0, v < 12 ? 1 : -1, 0, 2.3, 0.95], v * VEH_STRIDE);
    }
    nav.setVehicles(vehBuf, 24);
    nav.setDisasterHazards({
      craters: [{ x: 0, y: 0.24, z: -7.5, r: 3.2 }],
      fires: [{ x: 35, y: 0.24, z: 7.5, r: 2.0 }],
    });

    const soa = {
      count: agentCount,
      posX: new Float32Array(agentCount), posY: new Float32Array(agentCount), posZ: new Float32Array(agentCount),
      velX: new Float32Array(agentCount), velZ: new Float32Array(agentCount),
      prefVx: new Float32Array(agentCount), prefVz: new Float32Array(agentCount),
      radius: new Float32Array(agentCount).fill(0.34),
      maxSpeed: new Float32Array(agentCount).fill(1.75),
      flags: new Uint16Array(agentCount).fill(AGENT_FLAG_ACTIVE),
    };
    for (let i = 0; i < agentCount; i++) {
      const h1 = deterministicSeedHash(i, 11);
      const h2 = deterministicSeedHash(i, 29);
      const side = (i & 1) === 0 ? -1 : 1;
      soa.posX[i] = -105 + h1 * 210;
      soa.posY[i] = 0.24;
      soa.posZ[i] = side < 0 ? (-7.8 + h2 * 1.4) : (6.4 + h2 * 1.4);
      const dir = (i % 3 === 0) ? -1 : 1;
      soa.prefVx[i] = dir * (1.1 + h2 * 0.45);
      soa.prefVz[i] = 0;
    }

    // Warm-up V8 JIT (12 ticks)
    for (let w = 0; w < 12; w++) {
      const r = nav.stepCrowd(soa, 0.05, true);
      soa.posX.set(r.posX.subarray(0, agentCount));
      soa.posZ.set(r.posZ.subarray(0, agentCount));
      soa.velX.set(r.outVx.subarray(0, agentCount));
      soa.velZ.set(r.outVz.subarray(0, agentCount));
    }

    const times = [];
    let penetrations = 0;
    for (let t = 0; t < ticks; t++) {
      const r = nav.stepCrowd(soa, 0.05, true);
      times.push(r.stepMs);
      soa.posX.set(r.posX.subarray(0, agentCount));
      soa.posZ.set(r.posZ.subarray(0, agentCount));
      soa.velX.set(r.outVx.subarray(0, agentCount));
      soa.velZ.set(r.outVz.subarray(0, agentCount));
      if (t === ticks - 1) {
        for (let i = 0; i < agentCount; i++) {
          const m = nav.obstacles.measureMinClearance(soa.posX[i], soa.posY[i], soa.posZ[i], soa.radius[i]);
          if (m.clearance < -0.005) penetrations++;
        }
      }
    }
    times.sort((a, b) => a - b);
    const meanMs = times.reduce((s, v) => s + v, 0) / times.length;
    const medianMs = times[Math.floor(times.length * 0.5)];
    const trimEnd = Math.max(1, Math.floor(times.length * 0.85));
    let trimSum = 0;
    for (let k = 0; k < trimEnd; k++) trimSum += times[k];
    const trimmedMeanMs = trimSum / trimEnd;
    const p95Ms = times[Math.floor(times.length * 0.95)];
    const heapMB = +(nav.engine.backend.getEstimatedHeapBytes() / (1024 * 1024)).toFixed(3);
    nav.dispose();
    return {
      agentCount,
      medianMs: +medianMs.toFixed(3),
      trimmedMeanMs: +trimmedMeanMs.toFixed(3),
      meanMs: +meanMs.toFixed(3),
      p95Ms: +p95Ms.toFixed(3),
      heapMB,
      penetrations,
    };
  }

  const bench600 = runBenchmark(600, 40);
  const bench200 = runBenchmark(200, 40);

  console.log('\n=== Empirical Crowd Nav Benchmark (Backend A: TypedArray 2.5D ORCA vs Recast/Detour WASM) ===');
  console.log('Desktop 600 agents:', bench600);
  console.log('Mobile  200 agents:', bench200);
  console.log('Recast/Detour WASM Evaluation:', {
    wasmBundleKB: RECAST_VS_ORCA_EVALUATION.recastWasmBundleKB,
    recastHeapMB: RECAST_VS_ORCA_EVALUATION.recastEstimatedHeapMB,
    recastRebakeMs: RECAST_VS_ORCA_EVALUATION.recastTileRebakeMs,
    recommendation: RECAST_VS_ORCA_EVALUATION.recommendation,
  });

  assert.equal(bench600.penetrations, 0, 'Desktop 600-agent benchmark must have 0 obstacle penetrations');
  assert.equal(bench200.penetrations, 0, 'Mobile 200-agent benchmark must have 0 obstacle penetrations');
  const maxDesktopMs = process.env.CI ? 3.5 : 1.5;
  const maxMobileMs = process.env.CI ? 1.8 : 0.75;
  assert.ok(bench600.medianMs < maxDesktopMs, `Desktop 600-agent ORCA median step (${bench600.medianMs} ms, trimmedMean=${bench600.trimmedMeanMs} ms) must be < ${maxDesktopMs} ms`);
  assert.ok(bench200.medianMs < maxMobileMs, `Mobile 200-agent ORCA median step (${bench200.medianMs} ms, trimmedMean=${bench200.trimmedMeanMs} ms) must be < ${maxMobileMs} ms`);
});

/* ============================================================================
   9. WEB WORKER PROTOCOL ROUND-TRIP TEST (nav-crowd.worker.js)
   ============================================================================ */

test('nav-crowd.worker.js: handles init, loadGraph, syncObstacles, setHazards, findPath & stepCrowd transferable ops cleanly', async () => {
  const replies = [];
  const prevSelf = globalThis.self;
  const mockSelf = {
    onmessage: null,
    postMessage(msg, transfer) { replies.push({ msg, transfer }); },
  };
  globalThis.self = mockSelf;
  try {
    await import('../src/workers/nav-crowd.worker.js');
    assert.equal(typeof mockSelf.onmessage, 'function', 'worker must register self.onmessage');

    mockSelf.onmessage({ data: { id: 1, op: 'init', config: { maxAgents: 64 } } });
    assert.equal(replies.at(-1).msg.ok, true);

    const g = new SpatialNavGraph(32);
    const n0 = g.addNode(0, 0.24, 0, LAYER_GROUND, 'walk');
    const n1 = g.addNode(10, 0.24, 0, LAYER_GROUND, 'walk');
    const n2 = g.addNode(20, 0.24, 0, LAYER_GROUND, 'walk');
    g.addEdge(n0, n1, 'walk', true);
    g.addEdge(n1, n2, 'walk', true);
    mockSelf.onmessage({ data: { id: 2, op: 'loadGraph', csr: serializeNavGraphToCSR(g) } });
    assert.equal(replies.at(-1).msg.info.nodeCount, 3);

    mockSelf.onmessage({ data: { id: 3, op: 'findPath', startId: n0, goalId: n2 } });
    const pathRep = replies.at(-1);
    assert.equal(pathRep.msg.ok, true);
    assert.ok(pathRep.transfer?.length === 1, 'findPath must transfer pathBuf zero-copy');
    assert.deepEqual(Array.from(new Int32Array(pathRep.msg.pathBuf)), [0, 1, 2]);

    mockSelf.onmessage({
      data: {
        id: 4, op: 'stepCrowd', count: 2, dt: 0.05, integrate: true,
        pX: new Float32Array([0, 2]).buffer,
        pY: new Float32Array([0.24, 0.24]).buffer,
        pZ: new Float32Array([0, 0]).buffer,
        vX: new Float32Array([1.2, -1.2]).buffer,
        vZ: new Float32Array([0, 0]).buffer,
        pfX: new Float32Array([1.2, -1.2]).buffer,
        pfZ: new Float32Array([0, 0]).buffer,
        rad: new Float32Array([0.34, 0.34]).buffer,
        mSp: new Float32Array([1.6, 1.6]).buffer,
        flg: new Uint16Array([AGENT_FLAG_ACTIVE, AGENT_FLAG_ACTIVE]).buffer,
      },
    });
    const crowdRep = replies.at(-1);
    assert.equal(crowdRep.msg.ok, true);
    assert.equal(crowdRep.msg.count, 2);
    assert.equal(crowdRep.transfer?.length, 5, 'stepCrowd must transfer 5 output Float32Array buffers zero-copy');

    // Hostile DataCloneError regression test: non-cloneable methods & circular Three.js-style refs on MODB/SEATS/sim.ledger!
    const nonCloneableFn = () => 'cannot-clone';
    const hostileCircleRef = { mesh: new THREE.Object3D(), fn: nonCloneableFn };
    hostileCircleRef.self = hostileCircleRef;

    const srcObs = new ObstacleWorldIndex(16);
    srcObs.ingestBuildings([{ ring: [[10, -4], [18, -4], [18, 4], [10, 4]], onClick: nonCloneableFn, mesh: hostileCircleRef }]);
    // Flat [xMin, xMax, zMin, zMax] AABB matching ctx.obstacleIndex.queryBuildings()
    const aabbBuf = new Float32Array([24, 30, -3, 3]);
    srcObs.ingestObstacleAabbs(aabbBuf, 1);
    srcObs.ingestTreeData([12, 0, 7, 0], [{ x: 20, z: 0, mesh: hostileCircleRef }]);
    srcObs.ingestStreetProps({ seats: [{ x: 4, z: 4, y: 0.24, onOcc: nonCloneableFn }] });
    srcObs.setDisasterHazards({
      craters: [{ x: 35, y: 0.24, z: 0, r: 3.0, event: hostileCircleRef }],
      fires: [{ x: 42, y: 0.24, z: 0, r: 2.0, mesh: hostileCircleRef }],
      rifts: [{ ax: 50, az: -5, bx: 50, bz: 5, hw: 1.0, y: 0.24, fn: nonCloneableFn }],
    });

    // Must survive real structuredClone() with zero DataCloneError!
    const clonedStatic = structuredClone(srcObs.exportStaticBuffers());
    const clonedHaz = structuredClone(srcObs.exportHazardBuffers());
    mockSelf.onmessage({ data: { id: 5, op: 'loadStaticObstacles', snap: clonedStatic } });
    const stRep = replies.at(-1).msg;
    assert.equal(stRep.ok, true);
    assert.equal(stRep.stats.walls, 8, 'worker must receive all 4 building polygon walls + 4 AABB walls');
    assert.equal(stRep.stats.polys, 2, 'worker must receive both building polygon + AABB polygon');
    assert.equal(stRep.stats.circles, 3, 'worker must receive both tree trunks + seat prop');

    mockSelf.onmessage({ data: { id: 6, op: 'loadHazardBuffers', snap: clonedHaz } });
    const hzRep = replies.at(-1).msg;
    assert.equal(hzRep.ok, true);
    assert.equal(hzRep.stats.hazardCircles, 2, 'worker must receive crater + fire circles');
    assert.equal(hzRep.stats.hazardSegments, 1, 'worker must receive rift segment');

    // Verify Worker ORCA enforces 0 penetration against synced AABB building & crater!
    mockSelf.onmessage({
      data: {
        id: 7, op: 'stepCrowd', count: 2, dt: 0.05, integrate: true,
        pX: new Float32Array([23.6, 31.6]).buffer,
        pY: new Float32Array([0.24, 0.24]).buffer,
        pZ: new Float32Array([0.0, 0.0]).buffer,
        vX: new Float32Array([1.5, 1.5]).buffer,
        vZ: new Float32Array([0.0, 0.0]).buffer,
        pfX: new Float32Array([1.5, 1.5]).buffer,
        pfZ: new Float32Array([0.0, 0.0]).buffer,
        rad: new Float32Array([0.34, 0.34]).buffer,
        mSp: new Float32Array([1.6, 1.6]).buffer,
        flg: new Uint16Array([AGENT_FLAG_ACTIVE, AGENT_FLAG_ACTIVE]).buffer,
      },
    });
    const avoidRep = replies.at(-1).msg;
    const outPX = new Float32Array(avoidRep.posX);
    const outPZ = new Float32Array(avoidRep.posZ);
    assert.ok(srcObs.measureMinClearance(outPX[0], 0.24, outPZ[0], 0.34).clearance >= -0.005, 'worker ORCA must keep agent outside synced AABB building');
    assert.ok(srcObs.measureMinClearance(outPX[1], 0.24, outPZ[1], 0.34).clearance >= -0.005, 'worker ORCA must keep agent outside synced crater');

    // End-to-end createLocalCrowdNavigator({ useWorker: true }) broadcast DataCloneError guard
    const prevWorker = globalThis.Worker;
    const workerOps = [];
    globalThis.Worker = class MockCloneWorker {
      postMessage(msg) {
        // Real structuredClone() throws DataCloneError if ANY non-cloneable ref leaks!
        const cloned = structuredClone(msg);
        workerOps.push(cloned.op);
        mockSelf.onmessage({ data: cloned });
      }
      terminate() {}
    };
    try {
      const navW = createLocalCrowdNavigator({ useWorker: true, maxAgents: 32 });
      assert.equal(navW.isWorkerBacked, true);
      navW.syncObstacles({
        buildings: [{ ring: [[10, -4], [18, -4], [18, 4], [10, 4]], onClick: nonCloneableFn }],
        aabbBuf, aabbCount: 1,
        treeData: [12, 0, 7, 0],
        extraTrees: [{ x: 20, z: 0, mesh: hostileCircleRef }],
        props: { seats: [{ x: 4, z: 4, y: 0.24, onOcc: nonCloneableFn }] },
      });
      navW.setDisasterHazards({
        craters: [{ x: 35, y: 0.24, z: 0, r: 3.0, event: hostileCircleRef }],
        fires: [{ x: 42, y: 0.24, z: 0, r: 2.0, mesh: hostileCircleRef }],
      });
      assert.ok(workerOps.includes('loadStaticObstacles'), 'syncObstacles must broadcast flat TypedArray loadStaticObstacles');
      assert.ok(workerOps.includes('loadHazardBuffers'), 'setDisasterHazards must broadcast flat TypedArray loadHazardBuffers');
      navW.dispose();
    } finally {
      if (prevWorker === undefined) delete globalThis.Worker;
      else globalThis.Worker = prevWorker;
    }
  } finally {
    if (prevSelf === undefined) delete globalThis.self;
    else globalThis.self = prevSelf;
  }
});
