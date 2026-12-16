import fs from 'node:fs';
import path from 'node:path';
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
} from './lib/engine-invariants.mjs';
import { auditSurfaceIntegritySource } from './lib/ownership-index.mjs';

function walk(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    if (fs.statSync(p).isDirectory()) walk(p, out);
    else if (name.endsWith('.js') || name.endsWith('.mjs')) out.push(p);
  }
  return out;
}

const files = walk('src');
const scriptFiles = walk('scripts');
const fileMap = {};
for (const f of [...files, ...scriptFiles]) fileMap[f] = fs.readFileSync(f, 'utf8');
const findings = [];
const warnings = [];

// 1. Check URL.createObjectURL has matching URL.revokeObjectURL
findings.push(...checkObjectUrlLeaks(fileMap));

// 2. Check temporary render/scene/camera state mutations without try/finally
findings.push(...checkTryFinallyGuard(fileMap['src/loop/shadows-wind-aq.js'], 'function renderCityShadow(', 'src/loop/shadows-wind-aq.js'));
findings.push(...checkTryFinallyGuard(fileMap['src/loop/shadows-wind-aq.js'], 'function renderDynShadow(', 'src/loop/shadows-wind-aq.js'));
{
  const pip = fileMap['src/post/pipeline.js'];
  const clIdx = pip.indexOf('class CloudOverlayPass');
  if (clIdx >= 0) {
    findings.push(...checkTryFinallyGuard(pip.slice(clIdx), 'render(renderer, writeBuffer, readBuffer)', 'src/post/pipeline.js:CloudOverlayPass'));
  }
}

// 3. Check mid-frame material.needsUpdate = true inside frame-loop.js tick() & hot-loop THREE allocations
findings.push(...checkTickMaterialUpdates(fileMap['src/loop/frame-loop.js']));
findings.push(...checkHotLoopAllocations(fileMap['src/loop/frame-loop.js'], 'function tick(', 'src/loop/frame-loop.js'));
findings.push(...checkHotLoopAllocations(fileMap['src/sim/traffic.js'], 'function stepTraffic(', 'src/sim/traffic.js'));
findings.push(...checkHotLoopAllocations(fileMap['src/sim/trains-peds-life.js'], 'function stepPeds(', 'src/sim/trains-peds-life.js'));
findings.push(...checkWorldDeterminism(fileMap));

// 4. Check unique patch keys budget & verify mkArchSign uses shared shader key
{
  const patchAudit = checkPatchKeyBudget(fileMap, 40);
  findings.push(...patchAudit.findings);
  let logoCalls = 0;
  for (const f of files) {
    logoCalls += (fileMap[f].match(/\bmkOfficialLogoMat\(/g) || []).length;
  }
  const sp = fileMap['src/world/landmarks/sign-atlas-batcher.js'] || fileMap['src/world/landmarks/shared-palette.js'] || '';
  if (!sp.includes('archSignAtlas_shared') && !sp.includes("patch(mat, 'archSign_shared'")) {
    findings.push(`[SHADER-VARIANTS] mkArchSign in sign-atlas-batcher/shared-palette is not using shared shader key`);
  }
  warnings.push(`[INFO] Unique literal patch() keys: ${patchAudit.count}, mkOfficialLogoMat() calls: ${logoCalls}`);
}

// 5. Check surf-loader / osm-loader transfer lists
{
  const sl = fs.readFileSync('src/data/surf-loader.js', 'utf8');
  if (sl.includes('postMessage(') && !sl.includes('transfer')) {
    warnings.push(`[CLONE] src/data/surf-loader.js: worker payload cloned without transfer list`);
  }
}

// 6. Check compiled world artifacts exist and are valid
{
  const reqCompiled = [
    'public/compiled/manifest.json',
    'public/compiled/pbr-bakes.bin.gz',
    'public/compiled/wind-8dir.bin.gz',
  ];
  for (const p of reqCompiled) {
    if (!fs.existsSync(p) || fs.statSync(p).size <= 0) {
      findings.push(`[COMPILED-ASSET] Missing or empty compiled world artifact: ${p}`);
    }
  }
  if (fs.existsSync('public/compiled/manifest.json')) {
    findings.push(...checkCompiledManifest(fs.readFileSync('public/compiled/manifest.json', 'utf8')));
  }
}

// 7. Check AQ governor, cloudSteps clamp, and shadow DepthTexture regressions
{
  const aq = fs.readFileSync('src/loop/shadows-wind-aq.js', 'utf8');
  if (/Math\.max\(\s*(?:48|56)\s*,/.test(aq)) {
    findings.push(`[AQ-REGRESSION] src/loop/shadows-wind-aq.js: upward cloudSteps clamp Math.max(48/56) detected`);
  }
  if (aq.includes('now - AQ.t0 < 8000') || /if\s*\(\s*rdt\s*>\s*250\s*\)\s*return\b/.test(aq)) {
    findings.push(`[AQ-REGRESSION] src/loop/shadows-wind-aq.js: blind 8000ms settle or rdt > 250 hitch-drop detected`);
  }
  const shRegion = aq.slice(0, Math.min(aq.length, 6000));
  if (/CITYSH[\s\S]{0,600}DepthTexture|DYN[\s\S]{0,600}DepthTexture/.test(shRegion)) {
    findings.push(`[SHADOW-REGRESSION] src/loop/shadows-wind-aq.js: DepthTexture attached to CITYSH/DYN (Metal 4x regression)`);
  }
}

// 8. Check hierarchical spatial edge bucketing in stepTraffic
{
  const tr = fs.readFileSync('src/sim/traffic.js', 'utf8');
  const stIdx = tr.indexOf('function stepTraffic');
  if (stIdx >= 0) {
    const stBody = tr.slice(stIdx, stIdx + 12000);
    if (!stBody.includes('EDGE_TILES') && !stBody.includes('OCC_EDGES')) {
      findings.push(`[TRAFFIC-REGRESSION] src/sim/traffic.js: stepTraffic does not use EDGE_TILES or OCC_EDGES`);
    }
  }
}

// 9. Check World B incremental streaming, abort guards, and disposal shadow rescan
{
  for (const wf of ['src/world-b/world-b-arch.js', 'src/world-b/cel-world-geo.js']) {
    const ws = fs.readFileSync(wf, 'utf8');
    if (!ws.includes('pumpBuild') || !ws.includes('buildGen')) {
      findings.push(`[WORLDB-STREAM] ${wf}: missing pumpBuild or buildGen abort guard`);
    }
  }
  const wbi = fs.readFileSync('src/world-b/index.js', 'utf8');
  if (!/worldBArch\.ensureBuilt\([^)]+cam|worldBArch\.ensureBuilt\([^)]+CAM/.test(wbi)) {
    findings.push(`[WORLDB-STREAM] src/world-b/index.js: worldBArch.ensureBuilt does not pass camera coordinates`);
  }
  const pip = fs.readFileSync('src/post/pipeline.js', 'utf8');
  const dIdx = pip.indexOf('function disposeWorldB');
  if (dIdx >= 0) {
    const dBody = pip.slice(dIdx, dIdx + 400);
    if (!dBody.includes('_rescanShadows') || !dBody.includes('_staticVisDirty')) {
      findings.push(`[WORLDB-DISPOSE] src/post/pipeline.js: disposeWorldB does not reset _rescanShadows and _staticVisDirty`);
    }
  }
}

// 10. Phase 0: Loop fault resilience, wall-clock World B eviction, live reveal gate, truthful RT inventory & ResourceRegistry
{
  const fl = fs.readFileSync('src/loop/frame-loop.js', 'utf8');
  const tickIdx = fl.indexOf('function tick(');
  const tickHead = tickIdx >= 0 ? fl.slice(tickIdx, tickIdx + 1200) : '';
  if (!tickHead.includes('finally') || !tickHead.includes('scheduleNext()')) {
    findings.push(`[LOOP-SAFETY] src/loop/frame-loop.js: tick() must call scheduleNext() inside a try/finally guard`);
  }
  if (/const\s+med\s*=\s*16\.7\b/.test(fl)) {
    findings.push(`[DEAD-GATE] src/loop/frame-loop.js: reveal gate still hardcodes const med = 16.7`);
  }
  if (fl.includes('_wbIdleS += dt')) {
    findings.push(`[EVICTION-CLOCK] src/loop/frame-loop.js: World B eviction uses clamped sim dt instead of wall-clock performance.now()`);
  }
  const aq = fs.readFileSync('src/loop/shadows-wind-aq.js', 'utf8');
  const invIdx = aq.indexOf('function getResourceInventory');
  const invBody = invIdx >= 0 ? aq.slice(invIdx, invIdx + 2200) : '';
  const { measureTargets } = await import('../src/post/target-inventory.js');
  const rt = width => ({width, height: 1, texture: {}});
  const rows = [];
  const probe = { volPass: {rtM:rt(1)}, bloom:{mips:[rt(2),rt(3)]},
    BOKEH_PASS:{rt:rt(4),rtHalf:rt(5),rtQtr:rt(8)}, cloudOvlPass:{rtCloudPrev:rt(6),rtCirrusPrev:rt(7)} };
  measureTargets(probe, {}, {}, {}, rows);
  const widths = rows.map(r => r.w).sort((a, b) => a - b).join(',');
  if (!invBody.includes('measureTargets(ctx, CITYSH, DYN, SH, rts)') || widths !== '1,2,3,4,5,6,7,8') {
    findings.push('[TELEMETRY-RT] Verify shared inventory for rtM, bloom mips, bokeh pyramid RTs (rt/rtHalf/rtQtr), and cloud histories');
  }
  if (!fs.existsSync('src/core/resource-registry.js')) {
    findings.push(`[OWNERSHIP] Missing src/core/resource-registry.js`);
  }
}

// 11. Phase 2: Prebaked city bakes, zero main-thread Gauss-Seidel wind solver, and TileStreamManager wired
{
  const twb = fs.readFileSync('src/world/vegetation/trees-wind-bakes.js', 'utf8');
  if (twb.includes('const solveDir =') || twb.includes('requestIdleCallback')) {
    findings.push(`[WIND-STALL] src/world/vegetation/trees-wind-bakes.js: synchronous main-thread solveDir/requestIdleCallback fallback still present`);
  }
  if (!fs.existsSync('src/world/tile-stream-manager.js')) {
    findings.push(`[STREAMING] Missing src/world/tile-stream-manager.js`);
  }
}

// 12. Phase 3: Street furniture static collapse, landmark solid merger, and zero _rkNoPiston shader cloning
{
  const sf = fs.readFileSync('src/world/streetscape/street-furniture.js', 'utf8');
  if (!sf.includes('aStrAnchor') || !sf.includes('attachCpuDropOnUpload')) {
    findings.push(`[PHASE3-STREET] src/world/streetscape/street-furniture.js missing static tile merger (aStrAnchor / attachCpuDropOnUpload)`);
  }
  const tk = fs.readFileSync('src/world/landmarks/toolkit.js', 'utf8');
  if (!tk.includes('archSolidMerged') || !tk.includes('_hasRkHook')) {
    findings.push(`[PHASE3-LMK] src/world/landmarks/toolkit.js missing archSolidMerged collapse or uRkEnable program sharing`);
  }
}

// 13. Phase 4: O(k) spatial traffic & ped bucketing, zero-traverse CITYSH layer 6, shadowRegistry, staggered fixed-step scheduler
{
  const tr = fs.readFileSync('src/sim/traffic.js', 'utf8');
  const stIdx = tr.indexOf('function stepTraffic(');
  const stEnd = tr.indexOf('window.__tollTrafficAudit', stIdx);
  const stBody = stIdx >= 0 ? tr.slice(stIdx, stEnd > stIdx ? stEnd : stIdx + 20000) : '';
  if (!tr.includes('EDGE_TILES') || /for\s*\(\s*let\s+\w+\s*=\s*0;\s*\w+\s*<\s*VEH\.length/.test(stBody)) {
    findings.push(`[PHASE4-TRAFFIC] src/sim/traffic.js must bucket edges spatially (EDGE_TILES) with zero full-VEH scan in stepTraffic`);
  }
  const tp = fs.readFileSync('src/sim/trains-peds-life.js', 'utf8');
  const spIdx = tp.indexOf('function stepPeds(');
  const spEnd = tp.indexOf('const bikeGeo =', spIdx);
  const spBody = spIdx >= 0 ? tp.slice(spIdx, spEnd > spIdx ? spEnd : spIdx + 18000) : '';
  if (!tp.includes('PED_TILES') || /for\s*\(\s*let\s+\w+\s*=\s*0;\s*\w+\s*<\s*PEDS\.length/.test(spBody)) {
    findings.push(`[PHASE4-PEDS] src/sim/trains-peds-life.js must bucket pedestrians spatially (PED_TILES) with zero full-PEDS scan in stepPeds`);
  }
  const aq = fs.readFileSync('src/loop/shadows-wind-aq.js', 'utf8');
  const csIdx = aq.indexOf('function renderCityShadow(');
  const csEnd = aq.indexOf('const DYN =', csIdx);
  const csBody = csIdx >= 0 ? aq.slice(csIdx, csEnd > csIdx ? csEnd : csIdx + 5000) : '';
  if (!aq.includes('CITYSH.cam.layers.set(6)') || /scene\.traverseVisible\s*\(/.test(csBody) || !aq.includes('shadowRegistry')) {
    findings.push(`[PHASE4-SHADOW] src/loop/shadows-wind-aq.js must use layer-6 zero-traverse renderCityShadow + shadowRegistry`);
  }
  const fl = fs.readFileSync('src/loop/frame-loop.js', 'utf8');
  if (!fl.includes('_sim.bgSlot')) {
    findings.push(`[PHASE4-SCHED] src/loop/frame-loop.js missing staggered fixed-step simulation scheduler`);
  }
}

// 14. Phase 5: Lean VolumetricPass (zero rt2/hF0/hF1), zero-copy SceneRenderPass bypass, and Dual CPU/GPU AQ
{
  const pip = fs.readFileSync('src/post/pipeline.js', 'utf8');
  if (pip.includes('this.rt2 =') || pip.includes('this.hF =')) {
    findings.push(`[PHASE5-VOL] src/post/pipeline.js still allocates redundant VolumetricPass rt2 or hF history RTs`);
  }
  if (!pip.includes('hasSwapBeforeCloud') || !pip.includes('_origSwapBuffers')) {
    findings.push(`[PHASE5-COPY] src/post/pipeline.js missing zero-copy SceneRenderPass bypass`);
  }
  const bkIdx = pip.indexOf('class BokehPass');
  const bkBody = bkIdx >= 0 ? pip.slice(bkIdx, pip.indexOf('const bokehPass', bkIdx)) : '';
  if (!bkBody || !bkBody.includes('signedCocAt') || !bkBody.includes('absCoc < 0.012 && nearCoc < 0.012') || !bkBody.includes('_releaseRTs')) {
    findings.push(`[BOKEH-OPTICAL-DOF] src/post/pipeline.js BokehPass must use world-space signedCoC, sharp-region early-out bypass, low-res pyramid RTs, and lazy _releaseRTs()`);
  }
  const aq = fs.readFileSync('src/loop/shadows-wind-aq.js', 'utf8');
  if (!aq.includes('applyCpuQ') || !aq.includes('AQ.cpuLvl')) {
    findings.push(`[PHASE5-AQ] src/loop/shadows-wind-aq.js missing independent Dual CPU/GPU AQ governor`);
  }
}

// 15. Phase 6: Raycast CPU-drop safety, airborne reveal-wave exemption, and Stage-0 Monas Hero Core
{
  const pk = fs.readFileSync('src/ui/camera-picking-hud.js', 'utf8');
  if (!pk.includes('dropN') || !pk.includes('attrs.normal = undefined')) {
    findings.push(`[PICK-NULL-GUARD] src/ui/camera-picking-hud.js missing dropped-attribute raycast guard`);
  }
  const rn = fs.readFileSync('src/engine/renderer.js', 'utf8');
  if (!rn.includes("key === 'jet'") || !rn.includes('_noRise')) {
    findings.push(`[AIR-REVEAL] src/engine/renderer.js missing airborne _noRise exemption for jet/heli/bird2`);
  }
  const mn = fs.readFileSync('src/main.js', 'utf8');
  const clIdx = mn.indexOf("step('coreLandmarks'");
  const clSlice = clIdx >= 0 ? mn.slice(clIdx, clIdx + 700) : '';
  if (!clSlice.includes('initMonasHeroCore') || !clSlice.includes('ctx.LMK.flush()')) {
    findings.push(`[BOOT-MONAS] src/main.js must build initMonasHeroCore + ctx.LMK.flush() inside Stage 0 coreLandmarks`);
  }
}

// 16. Diurnal Wind Physics & Zero-Orphan Vegetation Invariants
{
  const rn = fs.readFileSync('src/engine/renderer.js', 'utf8');
  const sw = fs.readFileSync('src/atmosphere/sky-weather.js', 'utf8');
  const tw = fs.readFileSync('src/world/vegetation/trees-wind-bakes.js', 'utf8');
  const sf = fs.readFileSync('src/world/streetscape/street-furniture.js', 'utf8');
  const wb = fs.readFileSync('src/world-b/cel-world-geo.js', 'utf8');
  if (!rn.includes('uWindAdv') || !rn.includes('uWindPh') || !rn.includes('uWindMeta') || !sw.includes('function stepWindClock')) {
    findings.push(`[WIND-CLOCK] Missing integrated diurnal wind clock uniforms (uWindAdv/uWindPh/uWindMeta) or stepWindClock`);
  }
  const deadWindRe = /\b(uVeer|uLeafScale|uWindTex|uWindArrOn|ATLAS_AVG|atlasAvg|leafB|dLB)\b|WF\.cur\b/;
  for (const f of files) {
    const s = fs.readFileSync(f, 'utf8');
    const m = s.match(deadWindRe);
    if (m) findings.push(`[WIND-DEAD-CODE] ${f}: orphaned wind/tree symbol '${m[0]}' still present`);
  }
  if (/uTime\s*\*\s*\([^)]*(?:\bgu\b|\bgs\b|\bwm\b|rBoost)/.test(tw + rn)) {
    findings.push(`[WIND-SECULAR] Secular time-multiplied gust frequency uTime * f(gust) detected in tree/wind shader`);
  }
  if (!sf.includes('shrubWindV') || !sf.includes("'shrubD', shrubWindV")) {
    findings.push(`[WIND-SHRUB] src/world/streetscape/street-furniture.js must bind shared shrubWindV to both shrubMat and shrubDepthMat`);
  }
  if (!wb.includes('uWindAdv') || !wb.includes('uWindPh')) {
    findings.push(`[WIND-WORLDB] src/world-b/cel-world-geo.js must couple World B trees to integrated diurnal wind (uWindAdv/uWindPh)`);
  }
}

// 17. Railway Station Alignment & Zero Mid-Track Stop Invariants
{
  const tp = fs.readFileSync('src/sim/trains-peds-life.js', 'utf8');
  const td = fs.readFileSync('src/world/streetscape/transit-decor.js', 'utf8');
  const sc = fs.readFileSync('src/sim/station-commuter-sim.js', 'utf8');
  if (!td.includes("id: 'juanda_krl_stn'") || !tp.includes('ctx.state.JUANDA?.c')) {
    findings.push(`[RAIL-JUANDA] Stasiun Juanda must have elevated 3D structure in transit-decor.js and exact stop binding in trains-peds-life.js`);
  }
  if (!tp.includes('portalBlocked') || !tp.includes('sharedTrunkCorr')) {
    findings.push(`[RAIL-DISPATCH] src/sim/trains-peds-life.js missing portal headway gate or shared-trunk conflict pacing`);
  }
  if (tp.includes('T.h > (c.dukuhS || L) + 52')) {
    findings.push(`[RAIL-LRT-HOLD] Open-viaduct LRT-NB stop at dukuhS+52..74 must remain removed (hold at Dukuh Atas platform instead)`);
  }
  if (sc.includes('x: 474,   z: -485') || tp.includes('[-1851, 24]')) {
    findings.push(`[RAIL-COORDS] Misaligned Gambir [474,-485] or Tanah Abang [-1851,24] station coordinates detected`);
  }
}

// 18. JPO-Over-Halte 3D Clearance, Zero Stair Clipping, & Thamrin Public Realm Invariants
{
  const rd = fs.readFileSync('src/world/roads.js', 'utf8');
  const th = fs.readFileSync('src/world/streetscape/transjakarta-haltes.js', 'utf8');
  const sf = fs.readFileSync('src/world/streetscape/street-furniture.js', 'utf8');
  const tc = fs.readFileSync('src/world/landmarks/thamrin-corridor.js', 'utf8');
  if (!rd.includes('w1558807238') || !rd.includes('w1514023979') || !rd.includes('halteBoxes') || !rd.includes('inAnyHalteBox')) {
    findings.push(`[JPO-HALTE-CLEAR] src/world/roads.js must keep JPO-over-Halte clearance solver, w1558807238 stub suppression, w1514023979 E-W straightening, and Halte lamppost guard`);
  }
  if (!th.includes('jpoCross') || th.includes('box(HG, 14.5, 0.26, pca.W * 0.85')) {
    findings.push(`[HALTE-THAMRIN] src/world/streetscape/transjakarta-haltes.js must keep JPO transfer vestibule and omit protruding 14.5m ramp`);
  }
  if (!sf.includes('flightClear') || !sf.includes('CUSTOM_NO_STAIR_BOXES')) {
    findings.push(`[JPO-STAIR-GUARD] src/world/streetscape/street-furniture.js must validate full JPO flight clearance against buildings and custom canopies`);
  }
  // Sarinah landings now belong to the JPO, not duplicate MRT portals.
  const verge = fs.readFileSync('src/world/streetscape/thamrin-verge.js', 'utf8');
  if (!tc.includes('thamrinVerge(ctx)') || !tc.includes('verge.plan()') || !tc.includes('verge.aprons') ||
      !tc.includes('EXTRA_TREES.push') || !sf.includes('isThamrinPromenade(') ||
      !rd.includes('sarinahBridge(') || !rd.includes('prepareThamrinFrontage(') ||
      !verge.includes('thamrinFrontage?.reserved(') || !verge.includes('reserved(x,pz,pad)')) {
    findings.push(`[THAMRIN-REALM] Thamrin promenade must use the reserved frontage plan, tree queue and Sarinah JPO landings`);
  }
}

// 19. Mandarin Oriental Grounded Triangular Shaft & Plaza Indonesia / Grand Hyatt Architectural Fidelity Invariants
{
  const hi = fs.readFileSync('src/world/landmarks/thamrin-nine-hi.js', 'utf8');
  const ki = fs.readFileSync('src/world/landmarks/katedral-istiqlal-hi.js', 'utf8');
  const cfd = fs.readFileSync('src/world/landmarks/thamrin-cfd-showcase.js', 'utf8');
  const td = fs.readFileSync('src/world/streetscape/transit-decor.js', 'utf8');
  if (!hi.includes('ext([scaleR(rShaft, 0.996)], 0.00, POD') || !hi.includes('buildDiamondLattice') || !hi.includes('buildFlushMediaBay') || !hi.includes('measure3DText')) {
    findings.push(`[MO-ARCH] src/world/landmarks/thamrin-nine-hi.js must keep Mandarin Oriental grounded triangular shaft (y=0..H), 3D diamond lattice, flush 3-facet display, and horizontal crown logo`);
  }
  if (hi.includes('ext([scaleR(ring, 0.94)], 0, 1.8)')) {
    findings.push(`[MO-OVERHANG] src/world/landmarks/thamrin-nine-hi.js must not shrink Mandarin Oriental podium base under overhanging upper fascia`);
  }
  if (!ki.includes('fBaseL') || !ki.includes('fBaseR') || !ki.includes('piEspresso') || !ki.includes('piPureWhite') || !ki.includes('addPi3GlobeLamp')) {
    findings.push(`[PI-GH-ARCH] src/world/landmarks/katedral-istiqlal-hi.js must keep grounded Grand Hyatt L-wing bases, espresso granite fascia, white marble PLAZA INDONESIA fascia, and 3-globe lamps`);
  }
  if (ki.includes('frame(-612.0, 1167.5') || ki.includes('piCobalt')) {
    findings.push(`[PI-FLOATING-LED] src/world/landmarks/katedral-istiqlal-hi.js must keep floating SW blue LED (-612, 1167.5) and wrong cobalt entrance block removed`);
  }
  if (!td.includes('v.off ?? 1.25') || !ki.includes('off: 0.58')) {
    findings.push(`[PI-FLUSH-VTRON] Plaza Indonesia wall videotrons must use flush wall standoff (off: 0.58) respected by transit-decor.js`);
  }
  if (!cfd.includes('ctx.state.EXTRA_TREES.push([x, z, sp')) {
    findings.push(`[HI-TREES-STAGE1] src/world/landmarks/thamrin-cfd-showcase.js must route Stage-1 trees to ctx.state.EXTRA_TREES (not stale TREEDATA)`);
  }
}

// 20. Menara BCA Tectonic Shape Grammar, Authentic 3D BCA Emblem & Shared Procedural Building Coherence Invariants
{
  const cfd = fs.readFileSync('src/world/landmarks/thamrin-cfd-showcase.js', 'utf8');
  const tg = fs.readFileSync('src/world/landmarks/tectonic-grammar.js', 'utf8');
  const t3 = fs.readFileSync('src/world/landmarks/text-3d.js', 'utf8');
  const fm = fs.readFileSync('src/world/buildings/facade-modules.js', 'utf8');
  const ap = fs.readFileSync('src/world/buildings/arch-primitives.js', 'utf8');
  const ck = fs.readFileSync('src/world/buildings/commercial-kits.js', 'utf8');
  const fl = fs.readFileSync('src/loop/frame-loop.js', 'utf8');
  const bca = fs.readFileSync('src/world/landmarks/menara-bca.js', 'utf8');
  const bcaBuilders = ['buildBowedFinFacade', 'buildSlopedCurvedDrum', 'put3DBcaLogo', 'buildSteppedArchitecturalMast', 'buildSkyeRooftop'];
  if (!cfd.includes('buildBca(') || !cfd.includes('buildBcaArrival(') || !bcaBuilders.every(name => bca.includes(name + '('))) {
    findings.push(`[BCA-TECTONIC] Menara BCA must use 4-volume tectonic grammar (bowed fin-wall, sloped vertical SKYE drum, stepped mast, authentic 3D BCA emblem)`);
  }
  if ([cfd,bca].some(code => code.includes('gCrossV') || code.includes('CylinderGeometry(sailW * 0.54'))) {
    findings.push(`[BCA-LEGACY] Menara BCA must keep legacy cross-ring placeholder and sideways barrel-vault tunnel removed`);
  }
  if (!tg.includes('export function buildSlopedCurvedDrum') || !t3.includes('export function put3DBcaLogo')) {
    findings.push(`[GRAMMAR-EXPORTS] Shared tectonic-grammar.js and text-3d.js must export curved drum and authentic beveled Bunga Cengkeh BCA emblem builders`);
  }
  if (!fm.includes('left recessed jamb return') || !ap.includes('cantileverVisor') || (!ck.includes("at('cantileverVisor'") && !ck.includes('buildAnchoredCanopy'))) {
    findings.push(`[PROC-TECTONIC] Procedural facade-modules.js, arch-primitives.js, and commercial-kits.js must retain recessed window jambs and anchored/tie-rod canopies`);
  }
  if (!fl.includes('__setArchDebugMode')) {
    findings.push(`[ARCH-INSPECT] src/loop/frame-loop.js must keep zero-cost clay/wireframe architectural inspection mode`);
  }
}

// 21. Podomoro City (Central Park 1, Pullman, Neo Soho, Soho Capital) Tectonic Fidelity & Land-Use Ground Grammar Invariants
{
  const cp = fs.readFileSync('src/world/landmarks/central-park.js', 'utf8');
  const pc = fs.readFileSync('src/world/landmarks/podomoro-city.js', 'utf8');
  const gg = fs.readFileSync('src/world/landmarks/ground-grammar.js', 'utf8');
  if (!gg.includes('export function createGroundGrammar') || !gg.includes('composeCommercialForecourt') || !gg.includes('composeRoadsideVerge') || !gg.includes('composeServiceAndLoadingZone') || !gg.includes('composeVacantSetbackParcel')) {
    findings.push(`[GROUND-GRAMMAR] src/world/landmarks/ground-grammar.js must export full multi-material land-use surface & spatial zone composers`);
  }
  if (cp.includes('LMK.put(matPullmanTeal, ext([scaleM(mainRing, 1.016)]') || cp.includes('const fAve = frame(-3992, -622') || cp.includes('const fPDeck = frame(-4168.0, -624.0')) {
    findings.push(`[CP1-CLEAN-ROOF] src/world/landmarks/central-park.js must keep solid-blue roof slab, overhanging fAve boxes, and floating Pullman fPDeck pool box removed`);
  }
  if (cp.includes('const gNsTop = new THREE.PlaneGeometry') || cp.includes('const gNsBot = new THREE.PlaneGeometry')) {
    findings.push(`[NEOSOHO-ANCHORED-3D] Neo Soho must keep detached floating gNsTop/gNsBot PlaneGeometry signs removed in favor of canopy-anchored 3D channel letters`);
  }
  if (!cp.includes("put3DTextOnArc(LMK, matCp3DEmerald") || !cp.includes("put3DText(LMK, matTrans3DWhite, 'TRANSMART'") || !cp.includes('gg.composeCommercialForecourt') || !cp.includes('gg.composeRoadsideVerge')) {
    findings.push(`[CP1-TECTONIC-GG] Central Park 1 must retain curved 3D Central Park letters, stepped TRANSMART SE anchor wing, and Land-Use Ground Grammar deployment`);
  }
  if (pc.includes('const gRib = new THREE.BoxGeometry(segL + 0.35') || !pc.includes('const zNorthAt = t =>') || !pc.includes('mountPullCrown3D')) {
    findings.push(`[SOHO-PULLMAN-TECTONIC] podomoro-city.js must replace protruding Soho Capital gRib sticks with clamped monolithic concave BufferGeometry skirt and keep grounded Pullman podium + 3D louver crown`);
  }

  // 22. Mediterania Garden 1 & 2, Royal Mediterania, and Central Park 2 (2026) Articulated Massing & Tectonic Grammar
  const tgPath = 'src/world/landmarks/tectonic-grammar.js';
  const cpPath = 'src/world/landmarks/central-park.js';
  if (fs.existsSync(tgPath) && fs.existsSync(cpPath)) {
    const tg = fs.readFileSync(tgPath, 'utf8');
    const cp = fs.readFileSync(cpPath, 'utf8');
    for (const fn of ['buildRoundedRibbonFrame', 'buildOrganicSkylightPod', 'buildBelvedereCupolaTurret', 'buildArticulatedFacadeBays']) {
      if (!tg.includes(`export function ${fn}`)) {
        findings.push(`[MGR-CP2-2026-TECTONIC] tectonic-grammar.js missing exported articulated builder ${fn}`);
      }
    }
    if (!cp.includes('Central Park 2') || !cp.includes('AZ·KO') || !cp.includes('buildRoundedRibbonFrame') || !cp.includes('cp2LawnPoly') || !cp.includes('emitCurvedWalkway')) {
      findings.push(`[MGR-CP2-2026-TECTONIC] central-park.js must render 2026 Central Park 2 identity (Central Park 2, AZ·KO) with buildRoundedRibbonFrame and verified Level 5 Sky Terrace (cp2LawnPoly + emitCurvedWalkway)`);
    }
    if (!pc.includes('buildBelvedereCupolaTurret') || !pc.includes('buildArticulatedFacadeBays') || pc.includes('addCornerTurret') || pc.includes('addDeckPalm')) {
      findings.push(`[MGR-CP2-2026-TECTONIC] podomoro-city.js must use buildBelvedereCupolaTurret + buildArticulatedFacadeBays and remove legacy addCornerTurret/addDeckPalm`);
    }
  }

  // 23. Central Park Mall Site-Kit Operational Gates, Sub-Buildings, Dividers, Drop-Offs, & Sterile Zones
  const ggPath = 'src/world/landmarks/ground-grammar.js';
  const olPath = 'src/data/osm-loader.js';
  const obPath = 'src/world/buildings/osm-buildings.js';
  if (fs.existsSync(ggPath) && fs.existsSync(olPath) && fs.existsSync(obPath) && fs.existsSync(cpPath)) {
    const gg = fs.readFileSync(ggPath, 'utf8');
    const ol = fs.readFileSync(olPath, 'utf8');
    const ob = fs.readFileSync(obPath, 'utf8');
    const cp = fs.readFileSync(cpPath, 'utf8');
    for (const fn of ['emitMallEntryGateComplex', 'emitRoadDividerStrip', 'emitLobbyDropOffKit', 'emitLoadingDockBay']) {
      if (!gg.includes(fn)) {
        findings.push(`[CP-MALL-SITEKIT-OPS] ground-grammar.js missing mall site-kit builder ${fn}`);
      }
      if (!cp.includes(`gg.${fn}`)) {
        findings.push(`[CP-MALL-SITEKIT-OPS] central-park.js must invoke gg.${fn}`);
      }
    }
    const dropBlock = ol.slice(ol.indexOf('const DROP_B'), ol.indexOf('REC.b = REC.b.filter'));
    for (const id of ['w1502558096', 'w1510396955', 'w1504736315', 'w1049799429', 'w328302951', 'w328302952', 'w565846191']) {
      if (dropBlock.includes(id)) {
        findings.push(`[CP-MALL-SITEKIT-OPS] osm-loader.js DROP_B still suppresses curated sub-building ${id}`);
      }
    }
    for (const id of ['w1502558096', 'w1510396955', 'w1504736315', 'w1049799429', 'w515415643', 'w521136340']) {
      if (!ob.includes(`${id}:`) || !cp.includes(`addDet('${id}'`)) {
        findings.push(`[CP-MALL-SITEKIT-OPS] ${id} must have own:true CURATION in osm-buildings.js and addDet() in central-park.js`);
      }
    }
    if (!cp.includes('CUSTOM_STERILE_RECTS') || cp.includes("'ACE'")) {
      findings.push(`[CP-MALL-SITEKIT-OPS] central-park.js must populate CUSTOM_STERILE_RECTS and replace legacy ACE with AZ·KO`);
    }
  }

  // 24. Pullman Crown/HVAC Wells, Central Park S-Curved Promenade + Diagrid + Tensile Canopy, 5 Shrub Archetypes, & S. Parman Corridor
  const sfPath = 'src/world/streetscape/street-furniture.js';
  const spPath = 'src/world/landmarks/sparman-central-park-corridor.js';
  if (fs.existsSync(sfPath) && fs.existsSync(spPath) && fs.existsSync(ggPath) && fs.existsSync(cpPath)) {
    const sf = fs.readFileSync(sfPath, 'utf8');
    const sp = fs.readFileSync(spPath, 'utf8');
    const gg = fs.readFileSync(ggPath, 'utf8');
    const cp = fs.readFileSync(cpPath, 'utf8');
    for (const arch of ['shrubBloom', 'shrubGrass', 'shrubPucuk', 'shrubPalm']) {
      if (!sf.includes(arch)) {
        findings.push(`[CP-PULLMAN-SPARMAN-TECTONIC] street-furniture.js missing botanical shrub archetype ${arch}`);
      }
    }
    for (const fn of ['emitHighwayMedianBerm', 'plantEcologicalGuild']) {
      if (!gg.includes(fn)) {
        findings.push(`[CP-PULLMAN-SPARMAN-TECTONIC] ground-grammar.js missing ${fn}`);
      }
    }
    if (!gg.includes('EXTRA_TREES') || gg.includes('Math.atan2(-dz, dx)') || gg.includes('Math.atan2(-tz, tx)')) {
      findings.push(`[CP-PULLMAN-SPARMAN-TECTONIC] ground-grammar.js must push to EXTRA_TREES and use Math.atan2(+dz, dx) / (+tz, tx)`);
    }
    if (pc.includes('emitRooftopPalm(...fT.P') || !pc.includes('-4181.0, -610.5') || !pc.includes('fWell')) {
      findings.push(`[CP-PULLMAN-SPARMAN-TECTONIC] podomoro-city.js must relocate Pullman crown to (-4181.0, -610.5), add 3 HVAC wells, and remove fake Zen palms`);
    }
    if (!cp.includes('promCurve') || !cp.includes('NITORI') || cp.includes('ORI JAPAN') || !cp.includes('initSparmanCentralParkCorridor') || cp.includes('Math.atan2(-dz, dx)')) {
      findings.push(`[CP-PULLMAN-SPARMAN-TECTONIC] central-park.js must use S-curved promCurve, Math.atan2(+dz, dx), NITORI signage, and initSparmanCentralParkCorridor`);
    }
    if (!sp.includes('emitTollCorridorRun') || !sp.includes('extractParallelMedianStrips') || !sp.includes('w732045051') || !sp.includes('TANJUNG DUREN') || sp.includes('Math.atan2(-dz, dx)')) {
      findings.push(`[CP-PULLMAN-SPARMAN-TECTONIC] sparman-central-park-corridor.js must build OSM-derived Tol medians (extractParallelMedianStrips + emitTollCorridorRun), Halte TJ skip mask, JPO Tanjung Duren signage, and Math.atan2(+dz, dx)`);
    }
    if (!fs.existsSync('src/world/road-corridor-intel.js') || !gg.includes('emitTollCorridorRun') || !sf.includes('isOnGroundCarriageway')) {
      findings.push(`[ROAD-CORRIDOR-INTEL] Missing shared road-corridor-intel.js, emitTollCorridorRun in ground-grammar.js, or carriageway guard in street-furniture.js`);
    }
  }

  // 26. Tol Jakarta-Merak (+4.65m Elevated Embankment + Twin-Barrel Arjuna Underpass + Murals + Wire-Mesh Fence + PJU + Chevrons) & CP Inner Curved Pods
  const tmPath = 'src/world/landmarks/tol-merak-arjuna-corridor.js';
  const rdPath = 'src/world/roads.js';
  if (fs.existsSync(tmPath) && fs.existsSync(rdPath) && fs.existsSync(cpPath)) {
    const tm = fs.readFileSync(tmPath, 'utf8');
    const rd = fs.readFileSync(rdPath, 'utf8');
    const cp = fs.readFileSync(cpPath, 'utf8');
    if (!rd.includes("r.bk = 'tol_merak'") || rd.includes('TOL_MERAK_BRIDGE_IDS')) {
      findings.push(`[TOL-MERAK-ARJUNA-CP-INNER] roads.js must elevate all TOL_MERAK_IDS as r.bk='tol_merak' (+4.65m) and remove legacy 1.65m TOL_MERAK_BRIDGE_IDS`);
    }
    if (!tm.includes('TANJUNG DUREN') || !tm.includes('matWireMesh') || !tm.includes('matChevron') || !tm.includes('matJerseyEmb')) {
      findings.push(`[TOL-MERAK-ARJUNA-CP-INNER] tol-merak-arjuna-corridor.js must build Tanjung Duren murals, wire-mesh fences, chevron markings, and diamond Jersey median`);
    }
    if (!cp.includes('emitCurvedConcavePod') || !cp.includes('lowPromCurve') || !cp.includes('-4054.5, 9.98, -664.2')) {
      findings.push(`[TOL-MERAK-ARJUNA-CP-INNER] central-park.js must build curved concave pods (emitCurvedConcavePod), 2-level skybridge/promenade, and unoccluded apex Central Park 3D sign`);
    }
  }

  // 25. Shared Tectonic Kernel, Anti-Floating, 8-Role PBR & Living Parcel Infrastructure Invariants
  const tkKernel = 'src/world/arch/tectonic-kernel.js';
  const cbPath = 'src/world/arch/component-builders.js';
  const plPath = 'src/world/arch/parcel-ledger.js';
  const mrPath = 'src/world/arch/material-roles.js';
  for (const req of [tkKernel, cbPath, plPath, mrPath]) {
    if (!fs.existsSync(req)) findings.push(`[ARCH-KERNEL] Missing shared tectonic kernel module: ${req}`);
  }
  if (fs.existsSync(tkKernel) && fs.existsSync(cbPath)) {
    const ap = fs.readFileSync('src/world/buildings/arch-primitives.js', 'utf8');
    const pe = fs.readFileSync('src/world/buildings/place-emitter.js', 'utf8');
    const ak = fs.readFileSync('src/world/buildings/jakarta-apartment-kits.js', 'utf8');
    const tg = fs.readFileSync('src/world/landmarks/tectonic-grammar.js', 'utf8');
    const ob = fs.readFileSync('src/world/buildings/osm-buildings.js', 'utf8');
    const ps = fs.readFileSync('src/world/buildings/place-streamer.js', 'utf8');
    const fm = fs.readFileSync('src/world/buildings/facade-modules.js', 'utf8');
    const pc2 = fs.readFileSync('src/world/buildings/parcel-composer.js', 'utf8');
    const sf2 = fs.readFileSync('src/world/streetscape/street-furniture.js', 'utf8');
    const rn2 = fs.readFileSync('src/engine/renderer.js', 'utf8');
    const hud = fs.readFileSync('src/ui/camera-picking-hud.js', 'utf8');

    if (/bx\([^)]+\)\.rotate[XYZ]/.test(ap)) {
      findings.push(`[ARCH-ROTATE] src/world/buildings/arch-primitives.js contains translate-before-rotate bx(...).rotateX/Y/Z`);
    }
    if (!ap.includes('paintGeoLinear') || !ap.includes('PLINTH_EMBED_Y')) {
      findings.push(`[ARCH-PRIM] src/world/buildings/arch-primitives.js must use paintGeoLinear (exact sRGB->linear) and PLINTH_EMBED_Y (-0.15 m)`);
    }
    const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    if (stripComments(pe).includes('ARCH.obb') || stripComments(ak).includes('ARCH.obb') || stripComments(tg).includes('obbOf(')) {
      findings.push(`[ARCH-NO-PCA-ROOF] place-emitter.js, jakarta-apartment-kits.js, and tectonic-grammar.js must use dominantWallAngle + safeRoofBox (zero PCA obb rooftops)`);
    }
    if (!ob.includes('PLINTH_EMBED_Y') || !ob.includes('emitCappedHollowParapetToGB') || !ob.includes('emitClosedHipRoofToGB') || ob.includes('CELL_B = 640')) {
      findings.push(`[ARCH-SHELL] osm-buildings.js must embed plinths (-0.15m), emit capped hollow parapets & closed-soffit hip roofs, and decode CH=420 chunks`);
    }
    if (!ps.includes('addGeometry(') || !ps.includes('aMatRole')) {
      findings.push(`[ARCH-STREAMER] place-streamer.js must support unscaled addGeometry() and packed aMatRole attribute`);
    }
    if (!fm.includes('aMatRole') || !rn2.includes("key !== 'archP'") || !hud.includes('__toggleWireframe')) {
      findings.push(`[ARCH-SHADER-QA] Missing aMatRole PBR shader decoding, archP formwork exclusion, or Wireframe QA hotkey (__toggleWireframe)`);
    }
    if (!pc2.includes('buildParkingGateAssembly') || !pc2.includes('registerParcelExclusion') || !sf2.includes('inCustomSterile')) {
      findings.push(`[ARCH-LIVING-PARCEL] parcel-composer.js must wire living sub-buildings/gates + registerParcelExclusion honored by street-furniture.js`);
    }
    if (!fs.existsSync('public/compiled/parcels.bin.gz')) {
      findings.push(`[ARCH-PARCELS] Missing compiled public/compiled/parcels.bin.gz`);
    }
    const tkSrc = fs.readFileSync(tkKernel, 'utf8');
    const cbSrc = fs.readFileSync(cbPath, 'utf8');
    const olg = fs.readFileSync('src/world/landmarks/official-logos.js', 'utf8');
    const rkSrc = fs.readFileSync('src/world/buildings/jakarta-retail-kits.js', 'utf8');
    const ckSrc = fs.readFileSync('src/world/buildings/commercial-kits.js', 'utf8');
    if (!tkSrc.includes('fitBrandSign') || !ps.includes('fitBrandSign(') || !cbSrc.includes('export function buildMountedLightboxSign')) {
      findings.push(`[ARCH-LOGO-PRECISION] Missing fitBrandSign aspect lock in tectonic-kernel.js/place-streamer.js or buildMountedLightboxSign in component-builders.js`);
    }
    if (!olg.includes('canvasAspect') || !olg.includes('fitLogoPlaneToMaterial(')) {
      findings.push(`[ARCH-LOGO-OFFICIAL] official-logos.js must enforce canvasAspect via fitLogoPlaneToMaterial on mountLogoOnEdge & mountLogoOnFrame`);
    }
    if (/\bsw\s*\*\s*0\.30\b/.test(rkSrc + ckSrc)) {
      findings.push(`[ARCH-LOGO-STRETCH] Stale stretched sign ratio (sw * 0.30) detected in commercial-kits.js or jakarta-retail-kits.js`);
    }
  }
}

// 9. Check Stage-1 regional lazy loading & landmark detailing render-budget guardrails (prevents draw-call / VRAM regressions from new district modules)
{
  const mn = fileMap['src/main.js'] || '';
  const staticStage1 = mn.match(/^\s*import\s+[\s\S]*?from\s+['"]\.\/world\/landmarks\/(?:central-park|podomoro-city|senayan-gbk-dpr|scbd-semanggi|karet-hotels|skye-rooftop|tanah-abang-district|tomang-mid-corridor)[^'"]*['"]/gm) || [];
  if (staticStage1.length > 0) {
    findings.push(`[BOOT-BUNDLE] src/main.js statically imports Stage-1 district module(s): route regional landmarks through stage1-central/west/south.js`);
  }
  const lmkCanvasAllowed = new Set(['src/world/landmarks/sign-atlas-batcher.js', 'src/world/landmarks/official-logos.js']);
  let rawCanvasTexCount = 0;
  let rawSceneAddMeshCount = 0;
  for (const f of files) {
    if (!f.startsWith('src/world/landmarks/')) continue;
    const src = fileMap[f];
    if (!lmkCanvasAllowed.has(f)) {
      rawCanvasTexCount += (src.match(/\bnew\s+THREE\.CanvasTexture\s*\(/g) || []).length;
    }
    rawSceneAddMeshCount += (src.match(/\bscene\.add\s*\(\s*new\s+THREE\.Mesh\s*\(/g) || []).length;
  }
  if (rawCanvasTexCount > 6) {
    findings.push(`[LANDMARK-VRAM] ${rawCanvasTexCount} raw THREE.CanvasTexture() calls in src/world/landmarks/ (cap <= 6; use registerArchSign/registerCanvasPBR/mkOfficialLogoMat)`);
  }
  if (rawSceneAddMeshCount > 3) {
    findings.push(`[LANDMARK-DC] ${rawSceneAddMeshCount} unbatched scene.add(new THREE.Mesh(...)) calls in src/world/landmarks/ (cap <= 3; batch via LMK or InstancedMesh)`);
  }
}

// 9b. Verify every official logoId referenced in realworld-registry.js exists as a valid PNG on disk in public/logos/
{
  const rwPath = 'src/world/arch/realworld-registry.js';
  if (fs.existsSync(rwPath)) {
    const rwSrc = fs.readFileSync(rwPath, 'utf8');
    const logoIds = new Set();
    for (const m of rwSrc.matchAll(/logoId\s*:\s*['"]([a-z0-9-]+)['"]/g)) logoIds.add(m[1]);
    for (const lid of logoIds) {
      const p = `public/logos/${lid}.png`;
      if (!fs.existsSync(p) || fs.statSync(p).size < 200) {
        findings.push(`[REALWORLD-LOGOS] Missing or empty official logo PNG referenced by realworld-registry.js: ${p}`);
      }
    }
  }
}

// 10. Check zero stray test/verification screenshots left in repo root or temp capture folders
{
  const tempDirs = ['.dev', 'tmp', 'scratch', '.playwright-mcp', 'playwright-report', 'test-results'];
  const relCandidates = [];
  for (const name of fs.readdirSync('.')) {
    if (!fs.statSync(name).isDirectory()) relCandidates.push(name);
  }
  const walkAll = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, ent.name);
      if (ent.isSymbolicLink()) continue;
      if (ent.isDirectory()) walkAll(p);
      else relCandidates.push(p);
    }
  };
  for (const td of tempDirs) walkAll(td);
  findings.push(...checkNoStrayTestScreenshots(relCandidates));
}

// 11. Geometry & WebGL2 runtime hygiene invariants (zero unguarded identifier .toNonIndexed(), zero invalid wrapR in 3D RT options, zero object emitCol in mkArchSign)
{
  let unguardedNonIdx = 0;
  for (const f of files) {
    const src = fileMap[f];
    const lines = src.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const ln = lines[i];
      if (/^\s*(\/\/|\*)/.test(ln)) continue;
      if (!/\.toNonIndexed\(\)/.test(ln)) continue;
      if (/\.index\s*\?/.test(ln) || /if\s*\([^)]*\.index\)/.test(ln)) continue;
      if (/\b[A-Za-z_$][\w$]*\.toNonIndexed\(\)/.test(ln)) unguardedNonIdx++;
    }
    if (/new\s+THREE\.WebGL3DRenderTarget\s*\([\s\S]{0,400}\bwrapR\s*:/.test(src)) {
      findings.push(`[WEBGL2-WRAP-R] ${f} passes wrapR in WebGL3DRenderTarget options (set rt3d.texture.wrapR directly to avoid Three.js Texture.setValues warning)`);
    }
    if (/mkArchSign\s*\([\s\S]{0,600}?\}\s*,\s*\{/.test(src)) {
      findings.push(`[ARCH-SIGN-SIG] ${f} passes an options object as emitCol to mkArchSign() (pass 'vec3(...)' string + nightGain number)`);
    }
  }
  if (unguardedNonIdx > 0) {
    findings.push(`[GEO-NON-INDEXED] ${unguardedNonIdx} unguarded identifier .toNonIndexed() call(s) in src/ (guard with g.index ? g.toNonIndexed() : g or ensureNonIndexed(g))`);
  }
}

// 12. World Geometry Integrity Gate (zero slope-scaled polygonOffsetFactor !== 0, zero world depthTest:false, zero uncontracted allowCoplanar)
{
  const surfGate = auditSurfaceIntegritySource(process.cwd());
  for (const v of surfGate.violations) {
    findings.push(`[WORLD-GEO-INTEGRITY] ${v.code} at ${v.file}:${v.line} — ${v.detail}`);
  }
}

// 13. Permanent Asset Identity, Persistent Caching & Bandwidth Invariants
{
  const readIf = (p) => (fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '');
  findings.push(...checkAssetBandwidthInvariants({
    vercelJson: readIf('vercel.json'),
    viteConfig: readIf('vite.config.js'),
    compileParcels: fileMap['scripts/compile-parcels.mjs'] || readIf('scripts/compile-parcels.mjs'),
    parcelLoader: fileMap['src/world/buildings/parcel-loader.js'] || readIf('src/world/buildings/parcel-loader.js'),
    compiledLoader: fileMap['src/core/compiled-loader.js'] || readIf('src/core/compiled-loader.js'),
    distIndexHtml: readIf('dist/index.html'),
  }));
}

console.log('=== JakSim Performance & Lifecycle Invariant Audit ===');
for (const w of warnings) console.log(w);
for (const f of findings) console.log(f);
console.log(`Summary: ${findings.length} violation(s), ${warnings.length} note(s).`);
if (findings.length > 0 && process.argv.includes('--strict')) process.exit(1);
