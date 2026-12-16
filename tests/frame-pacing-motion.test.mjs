import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { stepCameraMotion, zoomCameraAbout } from '../src/core/camera-motion.js';
import { historyCut } from '../src/loop/frame-visibility.js';
import { createPredictiveWorldStreamer, REGION_STATE } from '../src/core/world-streamer.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('camera-motion: simultaneous pinch+pan (allowTrack=false) preserves pan velocity instead of wiping vel.x/z every frame', () => {
  const cfg = { pitch: Math.atan(1 / Math.SQRT2), frustumH: 900, zoom: { min: 0.18, max: 36 } };
  const bounds = { SX0: -6000, SX1: 6000, SZ0: -6000, SZ1: 6000 };
  const keys = ['x', 'z', 'lz', 'yaw'];
  const cam = {
    cur: { x: 0, z: 0, zoom: 2.0, yaw: Math.PI / 4, proj: 0 },
    goal: { x: 240, z: -120, zoom: 2.0, yaw: Math.PI / 4, proj: 0 },
    vel: { x: 0, z: 0, lz: 0, yaw: 0, proj: 0 },
    projLin: 0,
  };
  stepCameraMotion(cam, keys, 1 / 60, 10, false);
  const vxBefore = cam.vel.x;
  assert.ok(vxBefore > 10, 'initial pan must build positive X velocity');

  zoomCameraAbout(cam, cfg, bounds, 1.05, 800, 450, 1440, 900, false);
  assert.equal(cam.zoomTrack, null, 'multi-touch pan+zoom must not arm zoomTrack');
  assert.equal(cam.vel.x, vxBefore, 'pan velocity must NOT be wiped during simultaneous pinch+pan');
  cam.goal.x += 20;
  stepCameraMotion(cam, keys, 1 / 60, 10, false);
  assert.ok(cam.vel.x > vxBefore * 0.5, 'next frame must keep continuous pan momentum');
});

test('historyCut scales world pan threshold with viewSpan so overview panning does not reset TAA every frame', () => {
  const jit = { had: true, cel: false, overview: true, _px: 0, _pz: 0, _pzm: 0.4, _proj: 0, yaw: Math.PI / 4 };
  // At z = 0.4, viewH = 2250m -> 90m/frame pan is only ~3.8% of viewport, MUST NOT reset TAA history!
  const cutOverview = historyCut(jit, { x: 90, z: 0, zoom: 0.4, proj: 0, yaw: Math.PI / 4 }, false, true, 2250);
  assert.equal(cutOverview, false, 'normal overview pan (90m in 2250m view) must preserve TAA history');

  // True teleport (> 35% of viewSpan) still resets cleanly
  const cutTeleport = historyCut(jit, { x: 1200, z: 0, zoom: 0.4, proj: 0, yaw: Math.PI / 4 }, false, true, 2250);
  assert.equal(cutTeleport, true, 'teleport must cut TAA history');
});

test('PredictiveWorldStreamer prefetches Ring-1 bundle during active motion while deferring speculative CPU build until lull', async () => {
  let moving = true;
  let loads = 0;
  const built = [];
  const streamer = createPredictiveWorldStreamer({
    regions: [
      { id: 'ahead', bundle: 'south', cx: 1200, cz: 0, r: 220, tasks: ['tAhead'] },
    ],
    isMotionBusy: () => moving,
    loadBundle: async () => {
      loads++;
      return [['tAhead', () => built.push('tAhead')]];
    },
    buildTask: async (_id, _name, fn) => { await fn(); },
    flushSubzone: async () => { built.push('flush'); },
  });

  // Pan east toward 'ahead' so lookahead puts it in Ring 1 while camera is actively moving
  streamer.update(0, 0, 1.8, 1000);
  streamer.update(180, 0, 1.8, 1100);
  streamer.update(360, 0, 1.8, 1200);
  await new Promise(r => setTimeout(r, 20));

  assert.equal(loads, 1, 'network JS bundle prefetch must still fire predictively during pan');
  assert.equal(built.length, 0, 'speculative Ring-1 CPU build must wait while isMotionBusy() is true');

  // Camera settles -> Ring-1 build resumes immediately without user needing extra input
  moving = false;
  streamer.update(360, 0, 1.8, 1350);
  await new Promise(r => setTimeout(r, 20));
  assert.deepEqual(built, ['tAhead', 'flush']);
  assert.equal(streamer.getRegionState('ahead'), REGION_STATE.RESIDENT);
});

test('frame-loop.js enforces single-rAF guard, clean _dispMs, immediate JIT.projClean, camera-coupled 0-lag focus, and unified stream budget', () => {
  const fl = read('src/loop/frame-loop.js');
  assert.match(fl, /if \(_rafId \|\| !_gpuActivated/);
  assert.match(fl, /if \(rd >= 4 && rd <= 20\)/);
  assert.match(fl, /cleanDivisor/);
  assert.match(fl, /ctx\.state\.simT \+= dt;\s*const t =/);
  // JIT.projClean snapshot must happen immediately after applyCamera() BEFORE fitShadow()!
  const applyIdx = fl.indexOf('applyCamera();');
  const snapIdx = fl.indexOf('JIT.projClean.copy(ctx.state.cam.projectionMatrix);');
  const fitIdx = fl.indexOf('fitShadow(L);');
  assert.ok(applyIdx > 0 && snapIdx > applyIdx && snapIdx < fitIdx, 'JIT.projClean must update after applyCamera() and before fitShadow(L)');
  // Camera-coupled relative focus & smooth band damping (no 15 Hz MOUSE.gx/gz read in focus controller!)
  assert.match(fl, /_focusRelCur\.lerp\(_focusRelGoal, fAlpha\)/);
  assert.match(fl, /_focusBandCur \+= \(bandGoal - _focusBandCur\) \* bandAlpha/);
  assert.doesNotMatch(fl, /fxW = MOUSE\.gx;/);
  // Idle OVERVIEW_SKYLINE pre-upload eliminates 1.2s first zoom-out upload stall
  assert.match(fl, /_pumpOverviewPreupload\(\)/);
});

test('pipeline.js stabilizes Bokeh prefilter, smooth fgBypass, cloud lobeTex decoupling, continuous SSCS, 1:1 cirrus camera lockstep, and zero mid-pan desktop RT reallocs', () => {
  const pipe = read('src/post/pipeline.js');
  assert.match(pipe, /vec2 halfPx = 1\.0 \/ max\(uHalfRes/);
  assert.match(pipe, /float kNear = min\(min\(k0, k1\), min\(k2, k3\)\);/);
  assert.match(pipe, /float fgBypass = 1\.0 - smoothstep\(0\.18, 0\.65, fgFeather\);/);
  assert.match(pipe, /const needLobePack = !this\._lobePacked \|\| \(nowCl - \(this\._lastLobeMs \|\| 0\)\) >= 64/);
  assert.match(pipe, /float sscsK = clamp\(uSscsOn, 0\.0, 1\.0\);/);
  assert.match(pipe, /gtaoMatO\.uniforms\.resolution\.value\.set\(gtao\._fullW, gtao\._fullH\);\s*gtaoMatP\.uniforms\.resolution\.value\.set\(gtao\._fullW, gtao\._fullH\);/);
  assert.match(pipe, /Object\.assign\(GRADE\.uniforms, \{ uInvProj: \{ value: new THREE\.Matrix4\(\) \}/);
  // Cirrostratus must stay 1:1 camera-lockstep with cumulus (zero alternating-frame skip & zero binary layer-2 pop during motion!)
  assert.match(pipe, /const immediateCir = cirMoved \|\|/, 'cirrostratus must render every moving frame in 1:1 lockstep with cumulus');
  assert.doesNotMatch(pipe, /cirMoved && \(curFC & 1\)/, 'cirrostratus must never skip odd camera-motion frames');
  assert.doesNotMatch(pipe, /if \(cirMoved\) vu\.uCirLayers\.value = 1;/, 'cirrostratus must never pop layer 2 off during camera motion');
  assert.match(pipe, /Math\.abs\(cwe\[12\] - lr\[6\]\) < 1e-3/, 'cirMoved must track live camWorld pose including shake');
  assert.match(pipe, /vec2 _fCirUv = clamp\(vUv \+ sunW \+ airOffset, px, vec2\(1\.\) - px\);/, 'GRADE fused cirrus UV must match cloud UV warp/clamp');
});

test('shadows-wind-aq.js and streamers eliminate 6Hz CITYSH rebakes, off-frustum STATIC_VIS invalidations, 3-shadow pileups, and unbounded eviction/scan stalls', () => {
  const sh = read('src/loop/shadows-wind-aq.js');
  const cs = read('src/world/geometry-cold-store.js');
  const sf = read('src/world/streetscape/street-furniture.js');
  const main = read('src/main.js');
  const osm = read('src/world/buildings/osm-buildings.js');

  assert.match(sh, /const macroChanged = \(CITYSH\.macroRev \|\| 0\) !== \(CITYSH\.bakedMacroRev/);
  assert.match(sh, /_shFrust\.intersectsObject\(o\)/);
  assert.match(sh, /const heavyShadowFrame = Boolean\(SH\.refreshed \|\| CITYSH\.bakedFrame === ctx\.state\.frame\)/);
  assert.match(sh, /if \(_gpuRing\.length < 48\)/);
  assert.match(sh, /AQ\.pendCloudSc/);
  assert.doesNotMatch(sh, /Math\.random\(/);

  assert.doesNotMatch(cs, /if \(frame % 300 === 0\) scan\(\);/);
  assert.match(cs, /frame - lastShadowFlushFrame >= 18/);
  assert.match(cs, /const maxPerSweep = mLite \? 4 : 6;/);

  assert.match(sf, /if \(ppmNow < 0\.72 \* tierMul\)/);
  assert.match(sf, /i < 2 && residentBytes > targetBytes/);

  assert.match(main, /if \(camMoving\) return loaderPipeline\.yieldTask\(\{ interactive: true, preferRaf: true \}\)/);
  assert.match(osm, /evictedNow < 2/);
});
