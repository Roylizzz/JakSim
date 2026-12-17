import { displaceCloud } from '../atmosphere/plume-response.js';
import { stepCameraMotion } from '../core/camera-motion.js';
import * as THREE from 'three';
import { createFrameCadence } from './frame-cadence.js';
import { historyCut, overviewVisible, updateDetailVisibility } from './frame-visibility.js';
import { createWorldContext, bindCitySchedBridge } from '../sim/world-context.js';

export async function initFrameLoop(ctx) {
  const {
    $, AIR_HELIS, AIR_JETS, ANIME, AQ, AVIATION_MESHES, BEACON, CAM, CEL, CELESTIAL, CEL_PASS, CFG, CITY_SCHED, CLOUDS, CLOUD_P, CL_PTR, CN, D, DYN, ENV, FT, GPU, GRADE, GRASS_K, JIT, LAMP_CONES, LMAP, LMK_DETAIL, MOBILE, MODB, MODS, MOUSE, OVERVIEW_SKYLINE, PICK, PITCH, PROF, RAIN_CELLS, REAL_BLDG, REAL_JETS, REDUCED, REFL_HIDE, REV_Z, SA, SD, SH, SKY_UNI, STOPS, SW, SX0, SX1, SZ0, SZ1, TGROUPS, TILTS, TRAINS, TRAIN_MESHES, TREE_STATS, U, VMESH, VOL_ZREF, WATER_MESHES, WF, WIND, _cTmp, _cVolMul, _invVP, _tgtV, _v4, airJetMesh, animeWorld, aoCam, applyCamera, applyQ, bloom, boatMesh, boltMesh, celWorldGeo, cfdBikeMesh, clock, clockEl, cloudMesh, cloudOvlPass, cloudU, cloudVeilMesh, cloudVeilU, composer, contrailMesh, depthCopy, drawMini, dust, dustMat, fallMat, falling, fillL, fitShadow, flashBeam, fmt, focus, getWibHour, gpuTimerBegin, gpuTimerEnd, grass, grassGeo, grassU, groundAt, gtao, gustAt, halton, heliBeamMesh, heliMesh, heliRotorMesh, hemi, jetGeo, jetLightGeo, loaderSet, moteMat, motes, ndc, ojolQueueMesh, ortho, pedMesh, persp, phaseEl, phaseOf, pklGlowMesh, placeRim, placeScrim, pm, project, ptrs, rain, rainMat, ray, renderCityShadow, renderDynShadow, renderSunShadow, renderer, resize, resolveHover, ribMesh, rimL, scene, sceneDepthTex, setCel, setOutline, setProj, shadowFrame, shadowFrameEnd, showTip, skyDome, smaa, sprayMesh, sscsPass, steamMesh, stepAQ, stepAirAndWater, stepBirds, stepFX, stepFlags, stepLivingCity, stepOutline, stepPeds, stepSnake, stepSweep, stepTraffic, stepTrain, stepWind, sun, taa, tick0, timeEl, tip, tipwrap, toXZ, toggleCel, toggleGray, umbMesh, unpin, updView, updateHUD, updateLabels, updatePhaseUI, updateSky, updateTreeLOD, viewH, volPass, wakeMesh, waterMat, windAt, windBase, worldBArch
  } = ctx;
const worldContext = ctx.worldContext || (ctx.worldContext = createWorldContext({
  hour: ENV.hour,
  dayMode: CITY_SCHED?.dayMode ?? 0,
}));
if (CITY_SCHED) bindCitySchedBridge(CITY_SCHED, worldContext);
const _wCtxUpdateParams = {
  dt: 0, frame: 0, simTimeSec: 0, hour: ENV.hour, dayMode: CITY_SCHED?.dayMode ?? 0,
  rainIntensity: 0, stormIntensity: 0, windX: 0, windZ: 0,
  jamK: 0.35, trafficEventStress: 0, disasterSeverity: 0, activeDisasterCount: 0,
  hazardField: null, outageAt: null,
};
const BENCH = window.__bench = { freeze: false, t: 0, cap: null };
/* [WATER ENGINE 3.0] Single-pass zero-re-render optical water + time-of-day puddles:
   planar reflection render target disabled completely (cuts scene traversal & GPU draw calls in HALF!) */
U.uWaterReflOn.value = 0;
ctx.resizeWaterRefl = () => {};
function renderWaterReflection() {
  U.uWaterReflOn.value = 0;
}
const cadence = createFrameCadence();
let _rafId = 0, _lastRafT = 0, _dispMs = 16.67, _dispN = 0, _airHiddenInCel = false, _wbIdleStartMs = 0;
let _faultBurst = 0, _faultWindowStart = 0, _lastFaultMsg = '';
const _sim = {
  trAcc: 0, trLastN: 0, trInit: false, airInit: false, trOverview: false,
  tnAcc: 0.016, pedAcc: 0.025, livAcc: 0.012, airAcc: 0.032,
  bgSlot: 0, bgDt: new Float32Array(6),
};
const _focusHitV = new THREE.Vector3(), _focusCamC = new THREE.Vector3(), _focusRelGoal = new THREE.Vector3(), _focusRelCur = new THREE.Vector3();
let _focusRelReady = false, _focusBandCur = NaN, _sscsSmooth = 0;
let _skyPreupIdx = 0, _skyPreupRT = null, _skyPreupScene = null, _skyPreupMesh = null;
function _pumpOverviewPreupload() {
  if (CFG.mobileLite || !OVERVIEW_SKYLINE || _skyPreupIdx >= OVERVIEW_SKYLINE.length) {
    if (_skyPreupRT) { _skyPreupRT.dispose(); _skyPreupRT = null; _skyPreupScene = null; _skyPreupMesh = null; }
    return;
  }
  const sm = OVERVIEW_SKYLINE[_skyPreupIdx++];
  if (!sm || !sm.geometry || !sm.material || sm.visible) return;
  if (!_skyPreupRT) {
    _skyPreupRT = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, stencilBuffer: false });
    _skyPreupScene = new THREE.Scene();
    _skyPreupMesh = new THREE.Mesh(sm.geometry, sm.material);
    _skyPreupMesh.frustumCulled = false;
    _skyPreupScene.add(_skyPreupMesh);
  } else {
    _skyPreupMesh.geometry = sm.geometry;
    _skyPreupMesh.material = sm.material;
  }
  const drStart = sm.geometry.drawRange.start, drCount = sm.geometry.drawRange.count;
  const prevRT = renderer.getRenderTarget(), prevAU = renderer.shadowMap.autoUpdate, prevNU = renderer.shadowMap.needsUpdate;
  sm.geometry.setDrawRange(0, 3);
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = false;
  try {
    renderer.setRenderTarget(_skyPreupRT);
    renderer.render(_skyPreupScene, ortho);
  } finally {
    sm.geometry.setDrawRange(drStart, drCount);
    renderer.setRenderTarget(prevRT);
    renderer.shadowMap.autoUpdate = prevAU;
    renderer.shadowMap.needsUpdate = prevNU;
  }
}
const _workSamples = [];
const lodCache = { x: NaN, z: NaN, ppm: 0, cel: false, proj: 0, w: 0, h: 0, mods: 0, details: 0 };
const _drawBufSz = new THREE.Vector2();
const _CAM_KEYS = ['x', 'z', 'lz', 'yaw'];
const _clampFocus = v => Number.isFinite(v) ? THREE.MathUtils.clamp(v, 0.08, 0.92) : 0.5;
const _projOrb = (grp, vis, warm, out) => {
  if (vis < 0.02) { out.set(-2, -2, 0, 0); return; }
  _v4.set(grp.position.x, grp.position.y, grp.position.z, 1).applyMatrix4(ctx.state.cam.matrixWorldInverse).applyMatrix4(ctx.state.cam.projectionMatrix);
  if (_v4.w <= 0) { out.set(-2, -2, 0, 0); return; }
  const sx = (_v4.x / _v4.w) * 0.5 + 0.5, sy = (_v4.y / _v4.w) * 0.5 + 0.5;
  const edgeF = THREE.MathUtils.smoothstep(1.35 - Math.max(Math.abs(sx - 0.5), Math.abs(sy - 0.5)), 0, 0.55);
  out.set(sx, sy, vis * edgeF, warm);
};
/* Solar heat mirage anchor: whichever sun orb is on screen (Perspective skybox orb or Ortho orrery orb) -> (uv, radius in uv-height, warp). */
const _shC = new THREE.Vector3(), _shUp = new THREE.Vector3();
const _shProj = (p, out) => {
  _v4.set(p.x, p.y, p.z, 1).applyMatrix4(ctx.state.cam.matrixWorldInverse).applyMatrix4(ctx.state.cam.projectionMatrix);
  if (_v4.w <= 0) return false;
  out.x = (_v4.x / _v4.w) * 0.5 + 0.5; out.y = (_v4.y / _v4.w) * 0.5 + 0.5;
  return true;
};
const _shA = { x: 0, y: 0 }, _shB = { x: 0, y: 0 };
function _projSunHeat(perspK, out) {
  const orr = CELESTIAL.orrery;
  let vis = 0, radW = 0;
  if (perspK >= 0.5 && CELESTIAL.sunGroup.visible) {
    _shC.copy(CELESTIAL.sunGroup.position); radW = CELESTIAL.sunGroup.scale.x; vis = CELESTIAL.sunCoreMat.uniforms.uVis.value * perspK;
  } else if (orr?.root.visible && orr.sunGroup.visible && orr.sunCoreMat) {
    _shC.copy(orr.root.position).add(orr.sunGroup.position); radW = 52 * orr.sunGroup.scale.x; vis = orr.sunCoreMat.uniforms.uVis.value;
  }
  if (vis < 0.01 || !_shProj(_shC, _shA)) { out.set(-2, -2, 0, 0); GRADE.uniforms.uSunHeatG.value = 0; return; }
  _shUp.set(0, 1, 0).applyQuaternion(ctx.state.cam.quaternion).multiplyScalar(radW).add(_shC);
  if (!_shProj(_shUp, _shB)) { out.set(-2, -2, 0, 0); GRADE.uniforms.uSunHeatG.value = 0; return; }
  const asp = GRADE.uniforms.uAsp.value;
  const rUv = Math.hypot((_shB.x - _shA.x) * asp, _shB.y - _shA.y);
  out.set(_shA.x, _shA.y, rUv, REDUCED ? 0 : U.uSunHeatWarp.value * vis);
  GRADE.uniforms.uSunHeatG.value = U.uSunHeatGlow.value * vis;
}
const _clRayPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -U.uClY.value);
const _clRayHit = new THREE.Vector3();
const _clRayTmp = new THREE.Vector3();
function raycastCloudAt(sx, sy) {
  if (!cloudMesh.visible || CLOUD_P.pointerMode === 'off') return null;
  const vpW = Math.max(1, innerWidth), vpH = Math.max(1, innerHeight);
  ndc.set(sx / vpW * 2 - 1, -(sy / vpH) * 2 + 1);
  ray.setFromCamera(ndc, ctx.state.cam);
  let planeY = U.uClY.value + 38, bestD = 1e9, hitIdx = -1, hitDirect = false;
  for (let i = 0; i < CN; i++) {
    const c = CLOUDS[i];
    if (c.alpha < 0.08) continue;
    const cy = c.baseY + c.effR * 0.24;
    _clRayTmp.set(c.x, cy, c.z);
    const dRay = ray.ray.distanceToPoint(_clRayTmp);
    if (dRay < c.effR * 1.38) {
      const camD = ray.ray.origin.distanceTo(_clRayTmp);
      if (camD < bestD) { bestD = camD; planeY = cy; hitIdx = i; hitDirect = (c.alpha > 0.15 && dRay < c.effR * 0.95); }
    }
  }
  _clRayPlane.constant = -planeY;
  if (!ray.ray.intersectPlane(_clRayPlane, _clRayHit)) return null;
  return { hit: _clRayHit, idx: hitIdx, direct: hitDirect };
}
function triggerCloudClickAt(sx, sy, isClickRelease) {
  const res = raycastCloudAt(sx, sy);
  if (!res || res.idx < 0 || !res.direct || cloudU.uOpacity.value <= 0.15) return false;
  CL_PTR.p.copy(res.hit);
  CL_PTR.clickP.copy(res.hit);
  CL_PTR.on = true;
  CL_PTR.idle = 0;
  CL_PTR.clickPulse = isClickRelease ? 1.0 : Math.max(CL_PTR.clickPulse || 0, 0.78);
  CL_PTR.w = Math.max(CL_PTR.w, isClickRelease ? 1.12 : 0.96);
  const st = CL_PTR.stamps[CL_PTR.si = (CL_PTR.si + 1) % 8];
  st.p.copy(res.hit);
  st.w = isClickRelease ? 1.15 : 0.96;
  CL_PTR.last.copy(res.hit);
  /* Klik langsung di awan badai aktif -> picu kilatan petir lokal interaktif di titik klik! */
  if (isClickRelease && res.idx >= 0) {
    const c = CLOUDS[res.idx];
    const isSt = !!(c && c.stormW > 0.30);
    ctx.audio?.playCloudClick?.(isSt, sx);
    if (isSt && ctx.triggerStrikeAt) {
      ctx.triggerStrikeAt(c.fam, res.hit);
    }
  }
  return true;
}
ctx.onCloudPointerDown = (sx, sy) => triggerCloudClickAt(sx, sy, false);
ctx.onCloudClick = (sx, sy) => triggerCloudClickAt(sx, sy, true);
const _origUpdateMatrixWorld = THREE.Object3D.prototype.updateMatrixWorld;
function _frozenUpdateMatrixWorld(force) {
  if (force) _origUpdateMatrixWorld.call(this, true);
}
function freezeStaticMatrices() {
  /* Three.js scene.matrixAutoUpdate defaults to true -> every renderer.render() sets force=true
     and cascades multiplyMatrices() across 6,000+ static meshes twice per frame! Freeze static subtrees
     while propagating dynamic flags TOP-DOWN AND BOTTOM-UP so celestial orrery, skybox sun/moon,
     streamed districts, aviation, traffic, and FX descendants stay 100% live every frame. */
  scene.matrixAutoUpdate = false;
  scene.updateMatrix();
  scene.matrixWorld.copy(scene.matrix);
  scene.matrixWorldNeedsUpdate = false;
  const markDyn = o => { if (o) (o.userData ||= {}).dyn = true; };
  markDyn(skyDome);
  markDyn(CELESTIAL?.sunGroup);
  markDyn(CELESTIAL?.moonGroup);
  markDyn(CELESTIAL?.orrery?.root);
  markDyn(sun);
  markDyn(sun?.target);
  markDyn(fillL);
  markDyn(fillL?.target);
  markDyn(rimL);
  markDyn(rimL?.target);
  markDyn(hemi);
  markDyn(ctx.placeStreamer?.root);
  markDyn(ctx.worldB?.worldBArch?.root);
  markDyn(ctx.worldB?.celWorldGeo?.root);
  markDyn(ctx.worldBArch?.root);
  markDyn(ctx.celWorldGeo?.root);
  markDyn(ctx.LAMP_CONE_GROUP);
  markDyn(rain);
  markDyn(contrailMesh);
  markDyn(boltMesh);
  markDyn(flashBeam);
  markDyn(ribMesh);
  markDyn(dust);
  markDyn(motes);
  markDyn(BEACON?.m);
  markDyn(pedMesh);
  markDyn(ctx.pedMesh);
  markDyn(steamMesh);
  markDyn(ctx.steamMesh);
  markDyn(airJetMesh);
  markDyn(heliMesh);
  markDyn(heliRotorMesh);
  markDyn(heliBeamMesh);
  markDyn(boatMesh);
  markDyn(wakeMesh);
  markDyn(sprayMesh);
  markDyn(cfdBikeMesh);
  markDyn(ojolQueueMesh);
  markDyn(pklGlowMesh);
  markDyn(umbMesh);
  if (Array.isArray(AVIATION_MESHES)) for (let i = 0; i < AVIATION_MESHES.length; i++) markDyn(AVIATION_MESHES[i]);
  const tMs = TRAIN_MESHES || ctx.TRAIN_MESHES || TRAINS?.meshes || ctx.TRAINS?.meshes;
  if (Array.isArray(tMs)) for (let i = 0; i < tMs.length; i++) markDyn(tMs[i]);
  const canFreezeGroups = !!ctx.state.hydrationDone;
  const walk = (o, parentDyn) => {
    if (!o) return false;
    const ownDyn = parentDyn || !!(
      o.userData?.dyn || o.userData?._risingMount || o.isLight || o.isCamera
      || o === sun || o === sun?.target
      || o === fillL || o === fillL?.target
      || o === rimL || o === rimL?.target
      || o === hemi
      || o.name === 'ArchGeoAuditOverlay' || o.name === 'WORLD_B_CEL' || o.name === 'WORLD_B_ARCH' || o.name === 'celWorldRoot' || o.name === 'worldBRoot'
    );
    let childDyn = false;
    const ch = o.children;
    for (let i = 0; i < ch.length; i++) {
      if (walk(ch[i], ownDyn)) childDyn = true;
    }
    const isDyn = ownDyn || childDyn;
    if (o !== scene) {
      if (isDyn) {
        o.matrixAutoUpdate = true;
        o.matrixWorldAutoUpdate = true;
        if (o.updateMatrixWorld === _frozenUpdateMatrixWorld) {
          delete o.updateMatrixWorld;
        }
      } else {
        if (o.matrixAutoUpdate || o.matrixWorldAutoUpdate || o.matrixWorldNeedsUpdate) {
          _origUpdateMatrixWorld.call(o, true);
          o.matrixAutoUpdate = false;
          o.matrixWorldAutoUpdate = false;
          o.matrixWorldNeedsUpdate = false;
        }
        if (ch.length === 0 || canFreezeGroups) {
          o.updateMatrixWorld = _frozenUpdateMatrixWorld;
        }
      }
    }
    return isDyn;
  };
  for (let i = 0; i < scene.children.length; i++) walk(scene.children[i], false);
}
ctx.freezeStaticMatrices = freezeStaticMatrices;

/* Unified Smooth Tectonic Mount Queue for Stage-1 live-mounted objects (Medan Merdeka ring landmarks,
   Plaza Monas, Halte TransJakarta, Stasiun Gambir, JPO, Stage-1 trees) landing inside already-revealed
   cells after the initial Monas uRise wave finishes — eliminates 1-frame pop-in completely with zero GC! */
const _smoothMounts = []; // { obj, t, dur, origSY, origPY }
const _smCenter = new THREE.Vector3();
function registerSmoothMount(objs, dur = 0.56) {
  if (REDUCED || document.hidden || !objs || !objs.length) return 0;
  const bf = ctx.buildField;
  let added = 0;
  for (let i = 0; i < objs.length; i++) {
    const o = objs[i];
    if (!o || o.userData?.dyn || o.userData?._risingMount || o.isLight || o.isCamera) continue;
    if (!o.isMesh && !o.isInstancedMesh && !o.isLine && !o.isPoints && !(o.children && o.children.length)) continue;
    if (o.name === 'ArchGeoAuditOverlay' || o.name === 'celWorldRoot' || o.name === 'worldBRoot') continue;
    // Only animate objects mounted into already-revealed cells (e.g. Monas/Central live viewport);
    // objects in unrevealed outer cells stay at scale=1 so buildField's atomic district wave rises them cleanly!
    if (bf && o.isMesh && o.geometry) {
      if (!o.geometry.boundingSphere && o.geometry.attributes?.position?.array) {
        o.geometry.computeBoundingSphere();
      }
      const bs = o.geometry.boundingSphere;
      if (bs) {
        _smCenter.copy(bs.center).applyMatrix4(o.matrixWorld);
        const cellIdx = bf.centerCell(_smCenter.x, _smCenter.z);
        if (bf.val[cellIdx] < 0.99) continue;
      }
    }
    const origSY = o.scale.y;
    const origPY = o.position.y;
    o.userData._risingMount = true;
    o.scale.y = Math.max(0.001, origSY * 0.001);
    o.position.y = origPY * 0.001 - 0.55;
    o.matrixAutoUpdate = true;
    o.matrixWorldAutoUpdate = true;
    if (o.updateMatrixWorld === _frozenUpdateMatrixWorld) delete o.updateMatrixWorld;
    o.updateMatrixWorld(true);
    _smoothMounts.push({ obj: o, t: 0, dur, origSY, origPY });
    added++;
  }
  return added;
}
function stepSmoothMounts(dt) {
  if (!_smoothMounts.length) return;
  let finishedAny = false;
  for (let i = _smoothMounts.length - 1; i >= 0; i--) {
    const it = _smoothMounts[i];
    const o = it.obj;
    if (!o || !o.parent) {
      _smoothMounts[i] = _smoothMounts[_smoothMounts.length - 1];
      _smoothMounts.pop();
      continue;
    }
    it.t += dt;
    const u = it.t >= it.dur ? 1 : (it.t / it.dur);
    const inv = 1 - u;
    const k = 1 - inv * inv * inv; // Exact easeOutCubic matching RISE_V!
    o.scale.y = Math.max(0.001, it.origSY * k);
    o.position.y = it.origPY * k - (1 - k) * 0.55;
    if (u >= 1) {
      o.scale.y = it.origSY;
      o.position.y = it.origPY;
      o.userData._risingMount = false;
      for (let ci = 0; ci < o.children.length; ci++) {
        if (o.children[ci]?.userData?._risingMount) o.children[ci].userData._risingMount = false;
      }
      o.updateMatrixWorld(true);
      _smoothMounts[i] = _smoothMounts[_smoothMounts.length - 1];
      _smoothMounts.pop();
      finishedAny = true;
    }
  }
  if (finishedAny && !_smoothMounts.length) {
    freezeStaticMatrices();
    if (ctx.SH) ctx.SH.needStatic = true;
  }
}
ctx.registerSmoothMount = registerSmoothMount;

/* Intercept scene.add strictly while ctx.state._autoSmoothMount is true (Stage-1 live builds like
   Stasiun Gambir, Halte TransJakarta, Medan Merdeka ring landmarks, Plaza Monas) so NO mesh EVER
   flashes 1 full-height frame across an async yieldSlice/tick0 boundary before rising smoothly! */
const _origSceneAdd = scene.add.bind(scene);
scene.add = function (...args) {
  const res = _origSceneAdd(...args);
  if (ctx.state._autoSmoothMount && args.length) {
    registerSmoothMount(args, 0.56);
  }
  return res;
};
ctx.restoreSceneAdd = () => { scene.add = _origSceneAdd; };
let _gpuActivated = false;
function scheduleNext() {
  if (_rafId || !_gpuActivated || ctx.state.__warming || ctx.state.contextLost || ctx.loaderPipeline?.frozen || window.__pause || document.hidden) return;
  _rafId = requestAnimationFrame(tick);
}
const _pauseLoop = () => { if (_rafId) { cancelAnimationFrame(_rafId); _rafId = 0; } };
const _resumeLoop = () => {
  if (!_gpuActivated || document.hidden || ctx.state.__warming || ctx.state.contextLost || ctx.loaderPipeline?.frozen || window.__pause) return;
  clock.getDelta();
  AQ.last = performance.now();
  cadence.reset();
  _lastRafT = 0;
  _prevVsyncT = 0;
  if (!_rafId) _rafId = requestAnimationFrame(tick);
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden) _pauseLoop(); else _resumeLoop();
});
document.addEventListener('freeze', _pauseLoop);
document.addEventListener('resume', _resumeLoop);
window.addEventListener('pagehide', _pauseLoop);
window.addEventListener('pageshow', _resumeLoop);
let _lastInCelVis = null, _inLod2Overview = false, _lastSchedH = -999, _lastSchedDay = -1, _lastSkyT = -1e9, _lastSkyH = -999, _lastSkyR = -1, _lastSkyL = null, _lastMiniX = 1e9, _lastMiniZ = 1e9;
function applyOverviewSkylineVisibility(inCel, useLod2) {
  _inLod2Overview = useLod2;
  ctx.state._inLod2Overview = useLod2;
  const showDetail = !inCel && !useLod2;
  const showSky = !inCel && useLod2;
  for (let i = 0; i < REAL_BLDG.length; i++) REAL_BLDG[i].visible = showDetail;
  if (OVERVIEW_SKYLINE) {
    for (let i = 0; i < OVERVIEW_SKYLINE.length; i++) OVERVIEW_SKYLINE[i].visible = showSky;
  }
  ctx.state._staticVisDirty = true;
}
function applyWorldModeVisibility(inCel, force = false) {
  if (!force && inCel === _lastInCelVis) return;
  _lastInCelVis = inCel;
  applyOverviewSkylineVisibility(inCel, _inLod2Overview);
  if (inCel) ctx.placeStreamer?.setVisible(false);
  ctx.streetStreamer?.setVisible(!inCel);
  const vm = ctx.VMESH || {};
  for (const k in vm) vm[k].visible = !inCel;
  const pkm = ctx.PARK_MESH || {};
  for (const k in pkm) pkm[k].visible = !inCel;
  for (let i = 0; i < REAL_JETS.length; i++) REAL_JETS[i].visible = !inCel;
  if (inCel) {
    if (ctx.umbMesh) ctx.umbMesh.visible = false;
    if (ctx.cfdBikeMesh) ctx.cfdBikeMesh.visible = false;
    if (ctx.ojolQueueMesh) ctx.ojolQueueMesh.visible = false;
    if (ctx.pklGlowMesh) ctx.pklGlowMesh.visible = false;
    if (ctx.sprayMesh) ctx.sprayMesh.visible = false;
    if (ctx.boatMesh) ctx.boatMesh.visible = false;
    if (ctx.wakeMesh) ctx.wakeMesh.visible = false;
    for (let i = 0; i < AVIATION_MESHES.length; i++) AVIATION_MESHES[i].visible = false;
  }
  updateTreeLOD(true);
}
ctx.applyWorldModeVisibility = applyWorldModeVisibility;
function tick(rafNow) {
  _rafId = 0;
  if (ctx.state.contextLost) return;
  let _shouldReschedule = true;
  try {
    tickBody(rafNow);
    _faultBurst = 0;
  } catch (err) {
    ctx.state._loopFaultCount = (ctx.state._loopFaultCount || 0) + 1;
    const nowErr = performance.now();
    if (nowErr - _faultWindowStart > 1000) { _faultWindowStart = nowErr; _faultBurst = 0; }
    _faultBurst++;
    const msg = String(err?.stack || err?.message || err);
    if (msg !== _lastFaultMsg || _faultBurst <= 3) {
      _lastFaultMsg = msg;
      console.error(`[JakSim tick fault #${ctx.state._loopFaultCount}]`, err);
    }
    if (_faultBurst >= 10) {
      _shouldReschedule = false;
      console.error('[JakSim] Circuit breaker halted frame loop after 10 consecutive faults in 1s');
    }
  } finally {
    shadowFrameEnd();
    if (_shouldReschedule && !ctx.state.__warming && !window.__pause) scheduleNext();
    else if (window.__pause) window.__resume = () => { window.__pause = false; _resumeLoop(); };
  }
}
const detailVisibility = { ped: false, signs: false };
let _lastVpW = 0, _lastVpH = 0, _prevVsyncT = 0, _sscsWasOn = false, _lampConeWasVis = false;
function tickBody(rafNow) {
  const nowP = typeof rafNow === 'number' ? rafNow : performance.now();
  if (_lastRafT > 0) {
    const rd = nowP - _lastRafT;
    /* Track clean native refresh interval only (4..20ms); ignore hitch frames (>20ms) so pan stalls never drag _dispMs & toggle cadence mid-pan! */
    if (rd >= 4 && rd <= 20) {
      _dispMs = _dispN === 0 ? rd : (_dispMs * (_dispN < 24 ? 0.8 : 0.95) + rd * (_dispN < 24 ? 0.2 : 0.05));
      if (_dispN < 24) _dispN++;
    }
  }
  _lastRafT = nowP;
  const cap = CFG.fpsCap;
  const capDiv = cap > 0 ? ((1000 / cap) / Math.max(4, _dispMs)) : 1;
  const cleanDivisor = GPU.isSoftware || cap <= 30 || Math.abs(capDiv - Math.round(capDiv)) <= 0.14;
  const limit = !ctx.state.__warming && !BENCH.cap && cap > 0 && cap < 115 && cleanDivisor
    && (GPU.isSoftware || (_dispN >= 6 && _dispMs < 1000 / cap - 2.5));
  if (!cadence.accept(nowP, limit ? cap : 0)) return;
  const _tWork0 = performance.now();
  if (PROF) ctx.state._pt = _tWork0;
  /* Vsync-locked dt & unified monotonic clock: shader uTime and sim/camera dt never diverge after a hitch! */
  const rawClockDt = clock.getDelta();
  const vsyncDt = (_prevVsyncT > 0 && nowP > _prevVsyncT) ? (nowP - _prevVsyncT) * 0.001 : rawClockDt;
  _prevVsyncT = nowP;
  const dt = BENCH.freeze ? 0 : Math.min(0.05, Math.max(0.001, vsyncDt));
  ctx.state.simT += dt;
  const t = BENCH.freeze || BENCH.freezeT ? BENCH.t : ctx.state.simT;
  ctx.state.frame++; /* freezeT: angin/air beku, kamera tetap berpegas seperti dipakai user */
  const vpW = Math.max(1, innerWidth), vpH = Math.max(1, innerHeight);
  if (_lastVpW && (vpW !== _lastVpW || vpH !== _lastVpH)) { _lastVpW = vpW; _lastVpH = vpH; ctx.scheduleResize(100); }
  else if (!_lastVpW) { _lastVpW = vpW; _lastVpH = vpH; }
  const fullCel = CEL.cur > 0.99;
  U.uTime.value = t;
  if (_smoothMounts.length) stepSmoothMounts(dt);
  if (ctx.state.PLAY) { ENV.hour = (ENV.hour + dt / 6) % 24; timeEl.value = ENV.hour; }
  if (Math.abs(ENV.hour - _lastSchedH) >= 0.015 || CITY_SCHED.dayMode !== _lastSchedDay) {
    _lastSchedH = ENV.hour; _lastSchedDay = CITY_SCHED.dayMode;
    CITY_SCHED.update(ENV.hour);
  }
  { const ck = fmt(ENV.hour);
    if (ck !== window.__lastCk) { clockEl.textContent = ck; window.__lastCk = ck; }
    updatePhaseUI(ENV.hour); }
  /* Integrasikan kamera & matriks proyeksi SEBELUM skyDome/CELESTIAL/orrery/lens-flare agar bebas 1-frame lag & Halton jitter lama! */
  { stepCameraMotion(CAM, _CAM_KEYS, dt, t, REDUCED);
    const dp = CAM.goal.proj - CAM.projLin;
    if (Math.abs(dp) > 1e-5) {
      const step = REDUCED ? 1 : dt / 0.48;
      CAM.projLin = Math.abs(dp) <= step ? CAM.goal.proj : CAM.projLin + Math.sign(dp) * step;
      const u = THREE.MathUtils.clamp(CAM.projLin, 0, 1);
      CAM.cur.proj = u * u * u * (u * (u * 6 - 15) + 10);
      CAM.vel.proj = dp;
    } else { CAM.projLin = CAM.goal.proj; CAM.cur.proj = CAM.goal.proj; CAM.vel.proj = 0; } }
  applyCamera();
  /* Snapshot current-frame clean projection matrices IMMEDIATELY after applyCamera() so fitShadow, sky, streamers & post never see a 1-frame-stale matrix! */
  JIT.projClean.copy(ctx.state.cam.projectionMatrix);
  JIT.invProjClean.copy(ctx.state.cam.projectionMatrixInverse);
  const _camMovingNow = Boolean(
    (ptrs && ptrs.size > 0)
    || Math.abs(CAM.projLin - CAM.goal.proj) > 1e-4
    || Math.abs(CAM.cur.yaw - (JIT._pYawF ?? CAM.cur.yaw)) > 2e-4
    || Math.abs(CAM.cur.x - (JIT._pxF ?? CAM.cur.x)) > 1e-3
    || Math.abs(CAM.cur.z - (JIT._pzF ?? CAM.cur.z)) > 1e-3
    || Math.abs(CAM.cur.zoom - (JIT._pzmF ?? CAM.cur.zoom)) > 1e-4
    || Math.abs(CAM.vel.x) > 0.15 || Math.abs(CAM.vel.z) > 0.15 || Math.abs(CAM.vel.lz) > 0.004
  );
  JIT._pxF = CAM.cur.x; JIT._pzF = CAM.cur.z; JIT._pzmF = CAM.cur.zoom; JIT._pYawF = CAM.cur.yaw;
  JIT.stillF = _camMovingNow ? 0 : Math.min(30, (JIT.stillF || 0) + 1);
  ctx.disaster.advanceFrame(dt);
  /* Single authoritative WorldContext snapshot ticked ONCE per frame (zero allocs) feeding traffic, junctions, rail, peds & disasters! */
  {
    const hf = ctx.disaster?.hazardField || null;
    const led = ctx.disaster?.ledger || null;
    const wv = U.uWind?.value;
    _wCtxUpdateParams.dt = dt;
    _wCtxUpdateParams.frame = ctx.state.frame;
    _wCtxUpdateParams.simTimeSec = ctx.state.simT;
    _wCtxUpdateParams.hour = ENV.hour;
    _wCtxUpdateParams.dayMode = CITY_SCHED.dayMode;
    _wCtxUpdateParams.eventMode = CITY_SCHED.eventMode || 'none';
    _wCtxUpdateParams.rainIntensity = ENV.anyRain || 0;
    _wCtxUpdateParams.stormIntensity = ENV.stormT || 0;
    _wCtxUpdateParams.windX = wv ? wv.x : 0;
    _wCtxUpdateParams.windZ = wv ? wv.y : 0;
    _wCtxUpdateParams.jamK = CITY_SCHED.jamK || 0.35;
    _wCtxUpdateParams.trafficEventStress = ctx.trafficEvents?.getWaveState?.().stress || 0;
    _wCtxUpdateParams.disasterSeverity = hf?.citySeverity ? hf.citySeverity() : 0;
    _wCtxUpdateParams.activeDisasterCount = (led?.impacts?.length || 0) + (ctx.disaster?.quake?.active?.() ? 1 : 0);
    _wCtxUpdateParams.hazardField = hf;
    _wCtxUpdateParams.outageAt = ctx.disaster?.outageAt || null;
    worldContext.update(_wCtxUpdateParams);
  }
  ctx.state.cam.updateMatrixWorld();
  ctx.disaster.ui.render();
  const stormLive = ENV.wxMode === 3 || (ENV.stormT || 0) > 0.05 || (U.uFlash.value || 0) > 0.005 || (cloudU.uFlash2.value || 0) > 0.005;
  const skyDirty = !_lastSkyL || stormLive || ctx.state.PLAY || Math.abs(ENV.hour - _lastSkyH) > 1e-5 || Math.abs((ENV.rainT || 0) - _lastSkyR) > 0.004 || (t - _lastSkyT) >= 0.10 || (ctx.state.frame % 6 === 3);
  const skyDt = _lastSkyL ? Math.min(0.25, Math.max(dt, t - _lastSkyT)) : dt;
  const L = skyDirty ? ((_lastSkyT = t, _lastSkyH = ENV.hour, _lastSkyR = ENV.rainT || 0, _lastSkyL = updateSky(skyDt).L)) : _lastSkyL;
  ctx.stepWindClock?.(dt, t, false);
  skyDome.position.copy(ctx.state.cam.position);
  const skyR = Math.max(500, ctx.state.cam.far * 0.86), orbDist = skyR * 0.92;
  /* CONSTANT ANGULAR SIZE di mode Perspektif: ukuran Matahari & Bulan di layar konstan (~4% tinggi layar) walau zoom in rapat ke jendela gedung! */
  const perspK = THREE.MathUtils.smoothstep(CAM.cur.proj, 0.15, 0.60);
  const orbScale = ctx.state.cam.isPerspectiveCamera
    ? orbDist * Math.tan(THREE.MathUtils.degToRad(Math.max(1.0, persp.fov) * 0.5)) * 0.088
    : orbDist * 0.036;
  skyDome.scale.setScalar(skyR);
  /* Infinite Skybox Sun & Moon (depth = 0.99999 di belakang seluruh kota, khusus Perspektif; di Ortho diserahkan ke Orrery macro!) */
  CELESTIAL.sunGroup.position.copy(ctx.state.cam.position).addScaledVector(CELESTIAL.sunDir, orbDist);
  CELESTIAL.sunGroup.scale.setScalar(orbScale);
  CELESTIAL.moonGroup.position.copy(ctx.state.cam.position).addScaledVector(CELESTIAL.moonDir, orbDist);
  CELESTIAL.moonGroup.scale.setScalar(orbScale);
  CELESTIAL.sunHalo.quaternion.copy(ctx.state.cam.quaternion);
  CELESTIAL.moonHalo.quaternion.copy(ctx.state.cam.quaternion);
  CELESTIAL.sunGroup.visible = perspK > 0.01 && CELESTIAL.sunCoreMat.uniforms.uVis.value > 0.01;
  CELESTIAL.moonGroup.visible = perspK > 0.01 && CELESTIAL.moonCoreMat.uniforms.uVis.value > 0.01;
  CELESTIAL.sunHaloMat.uniforms.uVis.value = CELESTIAL.sunCoreMat.uniforms.uVis.value * perspK;
  CELESTIAL.moonHaloMat.uniforms.uVis.value = CELESTIAL.moonCoreMat.uniforms.uVis.value * perspK;
  CELESTIAL.orrery.update({ sunDir: CELESTIAL.sunDir, moonDir: CELESTIAL.moonDir, warm: SKY_UNI.uWarmS.value, night: U.uNight.value, rain: U.uOvercast.value || 0, proj: CAM.cur.proj, zoom: CAM.cur.zoom, cam: ctx.state.cam });
  /* Proyeksikan posisi 3D Matahari & Bulan ke screen-UV memakai matriks kamera bersih frame ini! */
  { GRADE.uniforms.uAsp.value = vpW / vpH; GRADE.uniforms.uZoomG.value = CAM.cur.zoom;
    _projOrb(CELESTIAL.sunGroup, CELESTIAL.sunCoreMat.uniforms.uVis.value, SKY_UNI.uWarmS.value, GRADE.uniforms.uSunScr.value);
    _projOrb(CELESTIAL.moonGroup, CELESTIAL.moonCoreMat.uniforms.uVis.value, 0, GRADE.uniforms.uMoonScr.value);
    _projSunHeat(perspK, GRADE.uniforms.uSunHeat.value); }
  /* Pure world-space volumetric godrays: shaftAnchor() refreshes depth bounds & bilateral tolerance during VolumetricPass.render() */
  pm('sky+cam'); stepFX(dt); updView(); placeRim(); pm('applyCam/fx');
  { const p = CAM.cur.proj, camDist = ctx.state.cam === ortho ? D : persp.position.distanceTo(_tgtV.set(CAM.cur.x, 0, CAM.cur.z));
    const span = THREE.MathUtils.lerp(viewH(CAM.cur.zoom) * 0.707, Math.min(camDist * 0.55, viewH(CAM.cur.zoom) * 1.15), p);
    const fogK = THREE.MathUtils.lerp(1.0, 0.8, THREE.MathUtils.smoothstep(CAM.cur.zoom, 2.2, 16.0)); // fisika kabut kini sudah absolut (meter); ini cuma sentuhan artistik ringan, bukan lagi penentu
    /* Multiply from unscaled sky-weather base (never compound *= fogK across non-skyDirty frames -> zero 10 Hz fog strobe!) */
    if (U.uFogFar._baseX !== undefined) {
      U.uFogFar.value.x = U.uFogFar._baseX * fogK;
      U.uFogFar.value.y = U.uFogFar._baseY * fogK;
    }
    const _stillLock = !BENCH.freeze && (JIT.stillF || 0) >= 12;
    U.uFogRef.value.set(camDist, span, 0); U.uFrameJ.value = (_stillLock || BENCH.freezeT) ? 0.37 : ((ctx.state.frame * 0.618034) % 1); }
  /* Volumetrik Crepuscular Shafts: pearlescent pagi, elegan menembus celah awan/pohon/menara saat siang, golden-apricot sore, dreamy violet senja, perak-kobalt malam!
     Digerakkan oleh elevasi fisik asli Matahari (CELESTIAL.sunDir.y, bukan L.y yang dijepit!) & tidak pernah dimatikan AQ. */
  { const day = 1 - U.uNight.value;
    const twVol = 4 * U.uNight.value * (1 - U.uNight.value);
    const sunY = CELESTIAL.sunDir.y;
    const horizK = THREE.MathUtils.smoothstep(sunY, -0.015, 0.045);
    const lowK = 1 - THREE.MathUtils.smoothstep(sunY, 0.04, 0.58);
    const goldenK = horizK * (0.30 + 0.70 * lowK) * (1 - THREE.MathUtils.smoothstep(sunY, 0.44, 0.72));
    /* Use viewport-local ENV.camRain (plus explicit Rain/Storm modes) so a distant cloud cell 4 km away never forces rain-mist at dry midday! */
    const localRain = Math.max(ENV.camRain || 0, ENV.wxMode >= 2 ? (ENV.rainT || 0) : 0);
    const rainVol = THREE.MathUtils.clamp(Math.max(localRain * 0.95, (ENV.stormT || 0) * 1.15), 0, 1.25);
    const middayShaft = (0.12 + 0.30 * Math.min(1, (SA.cov || 0) * 2.4)) * THREE.MathUtils.smoothstep(sunY, -0.015, 0.06);
    const moonVolK = THREE.MathUtils.smoothstep(U.uNight.value, 0.58, 0.92);
    const vk = Math.max(day * Math.max(goldenK, middayShaft), twVol * 0.14 * horizK, moonVolK * 0.28) * (1 - ENV.rainT * 0.28) * (1 - U.uCel.value);
    AQ.volK += ((CFG.vol && !/novol/.test(location.search) ? 1 : 0) - AQ.volK) * (1 - Math.exp(-dt * 5)); if (AQ.volK < 0.005) AQ.volK = 0;
    U.uVolOn.value = !ctx.state._archBypassVol && !fullCel && U.uHeightTex.value && (Math.max(vk, rainVol * 0.45) * AQ.volK > 0.045) ? 1 : 0;
    if (U.uSmogTex.value) U.uSmogP.value.w = GPU.tier >= 2 && U.uVolOn.value > 0.5 && AQ.lvl < 3 ? 2 : 1; /* [SMOG v2] stabil di AQ L0..L2 */
    U.uShadowBlend.value = 0;
    if (U.uVolOn.value) { U.uVolDir.value.copy(U.uCamBack.value).negate();
      const isPMv = THREE.MathUtils.smoothstep(ENV.hour, 11.5, 12.5);
      const isNightV = U.uNight.value > 0.55;
      /* Pure world-space volumetric radiance (semi-photorealistic balance: crisp shafts without muddy veil!) */
      const volBase = isNightV ? 0.64 * moonVolK : 0.92;
      /* 5-Phase Semi-Photorealistic Volumetric Shaft Palette: Crisp Morning -> Neutral Daylight -> Natural Golden Hour -> Blue-Hour Dusk -> Silver-Slate Night */
      { const sc = sun.color, m = Math.max(sc.r, sc.g, sc.b, 1e-3), lk = lowK * lowK, hk = Math.pow(lowK, 3.0);
        let pr = isNightV ? 0.72 : 1.0;
        let pg = isNightV ? 0.84 : THREE.MathUtils.lerp(0.97 - 0.04 * lk, 0.95 - 0.12 * lk - 0.03 * hk, isPMv);
        let pb = isNightV ? 1.04 : THREE.MathUtils.lerp(0.94 - 0.08 * lk, 0.88 - 0.20 * lk + 0.02 * hk, isPMv);
        if (twVol > 0.04) {
          pr = THREE.MathUtils.lerp(pr, 0.90, twVol * 0.45);
          pg = THREE.MathUtils.lerp(pg, 0.84, twVol * 0.45);
          pb = THREE.MathUtils.lerp(pb, 0.98, twVol * 0.45);
        }
        _cVolMul.setRGB(THREE.MathUtils.lerp(1, sc.r / m, 0.45) * pr, THREE.MathUtils.lerp(1, sc.g / m, 0.45) * pg, THREE.MathUtils.lerp(1, sc.b / m, 0.45) * Math.max(0.42, pb), THREE.SRGBColorSpace);
        const elevScale = isNightV ? 1.05 : (1 - 0.34 * THREE.MathUtils.smoothstep(sunY, 0.42, 0.72)) * (0.94 + 0.42 * lowK * horizK);
        U.uVolCol.value.set(m, m, m).multiplyScalar(elevScale * volBase * vk * AQ.volK).multiply(_cVolMul); }
      { const ss = THREE.MathUtils.smoothstep, RU = volPass.rayMat.uniforms;
        const morning = (1 - isPMv) * horizK * (1 - ss(sunY, 0.04, 0.48)), evening = isPMv * horizK * (1 - ss(sunY, 0.04, 0.48));
        RU.uRainVol.value = rainVol * AQ.volK;
        RU.uLowSunK.value = Math.max(lowK * horizK * day, twVol * 0.20 * horizK, moonVolK * 0.28);
        const dryMist = (morning * 0.036 + evening * 0.030 + 0.014 * day + U.uSmog.value * 0.026) * (1 - U.uNight.value) + 0.026 * U.uNight.value;
        RU.uMist.value = dryMist + rainVol * (0.082 * (1 - U.uNight.value) + 0.068 * U.uNight.value);
        RU.uVolN.value = CFG.volN || 16;
        /* World-altitude raymarch cap decoupled from zoom (consistent across Ortho, Perspective, zoom & rotate!) */
        RU.uRayLen.value = 640;
        RU.uHRange.value = 1800;
        /* Cloud-gap & upper-canopy scattering curtain */
        RU.uClHaze.value = (0.095 + 0.125 * goldenK + 0.035 * U.uSmog.value + 0.14 * rainVol) * THREE.MathUtils.clamp(0.52 + CLOUD_P.haze * 0.75, 0.30, 1.45) * CLOUD_P.sunIntensity * (1 - U.uNight.value * 0.65);
        /* Semantic street/tree-canopy/canyon scattering */
        RU.uSemK.value = ((0.26 + 0.72 * goldenK) * (1 - U.uNight.value) + 0.24 * U.uNight.value) * (1 - ENV.rainT * 0.20) + rainVol * 0.58;
        moteMat.uniforms.uMoteK.value = THREE.MathUtils.clamp(goldenK * 1.35 + RU.uMist.value * 0.65, 0, 1);
        const dryExt = 0.034 * THREE.MathUtils.clamp(goldenK * 1.0 + dryMist * 0.4, 0.02, 1);
        const rainExt = rainVol * (0.18 + 0.08 * (ENV.stormT || 0));
        volPass.compMat.uniforms.uExtK.value = Math.min(0.30, Math.max(dryExt, rainExt));
        /* Pure atmospheric advection driven strictly by world wind & thermal convection (ZERO camera-velocity turbulence!) */
        const wv = U.uWind.value; RU.uMistOff.value.x += wv.x * dt * 0.03; RU.uMistOff.value.y += wv.y * dt * 0.03;
        const vhI = viewH(CAM.cur.zoom);
        RU.uVEye.value.set(CAM.cur.x, 0, CAM.cur.z).addScaledVector(U.uCamBack.value, vhI * 1.8);
        RU.uStir.value.set(0, 0, 0);
        moteMat.uniforms.uMStir.value.set(wv.x * 1.6, wv.y * 1.6, 0);
        /* Couple disaster impact flash (meteor/nuclear) into world-space volumetric scattering */
        if (RU.uImpFlashK && GRADE.uniforms.uFlashK) {
          RU.uImpFlashK.value = GRADE.uniforms.uFlashK.value;
          if (GRADE.uniforms.uFlashLight) RU.uImpFlash.value.copy(GRADE.uniforms.uFlashLight.value);
        }
        { let s = 0; const cs = U.uClSun.value, k = (U.uClY.value - 0) / Math.max(cs.y, 0.2), qx = CAM.cur.x + cs.x * k, qz = CAM.cur.z + cs.z * k, R0 = Math.max(vhI * 0.35, 60);
          for (const c of U.uCl.value) { if (c.w <= 0) continue; const d = Math.max(0, Math.hypot(qx - c.x, qz - c.y) - R0 * 0.5) / Math.max(c.z, 1); s = Math.max(s, c.w * (1 - THREE.MathUtils.smoothstep(d, 0.25, 1.0))); }
          SA.cov = (SA.cov ?? s) + (s - (SA.cov ?? s)) * (1 - Math.exp(-dt * 1.5));
          const cv = SA.cov, gain = (1 - 0.24 * cv) * (1 + 1.55 * cv * (1 - cv));
          U.uVolCol.value.multiplyScalar(gain);
          { const CU = volPass.compMat.uniforms;
            if (U.uFlash.value > 0.02) U.uVolCol.value.add(_cTmp.setRGB(0.55, 0.72, 1.15).multiplyScalar(U.uFlash.value * 0.42));
            const pxM = vpH * renderer.getPixelRatio() / Math.max(1, viewH(CAM.cur.zoom)), shK = day * (1 - ENV.rainT * 0.8);
            const giZ = THREE.MathUtils.smoothstep(CAM.cur.zoom, 0.45, 1.15);
            CU.uBR.value = THREE.MathUtils.clamp(7 * pxM, 6, 64); CU.uGIj.value = 0;
            CU.uGI.value = 0.072 * shK * (1 - 0.45 * cv) * giZ * (1 - U.uCel.value);
            CU.uShG.value = 0.055 * shK * (1 - 0.5 * cv) * giZ * (1 - U.uCel.value);
            CU.uShTint.value.setRGB(THREE.MathUtils.lerp(0.92, 0.90, lowK), THREE.MathUtils.lerp(0.96, 0.93, lowK), 1.06);
            CU.uRimCol.value.copy(sun.color).multiplyScalar(0.052 * (1 + 1.65 * lowK)); } } } } }
  const z = CAM.cur.zoom, pProj = CAM.cur.proj, ppmNow = vpH / Math.max(1, viewH(z));
  U.uZoom.value = z; U.uPpm.value = ppmNow;
  // LOD berbasis ukuran piksel nyata (ppm = px/m) & culling jarak kontinu saat transisi perspektif
  const inCelPre = CEL.cur > 0.35;
  pm('vol'); if (!inCelPre) updateTreeLOD(); pm('treeLOD');
  // Overview LOD2 Skyline cross-switch (zoom < 0.60 enter, > 0.66 exit -> full REAL_BLDG stays active down to mid-city zoom!)
  if (OVERVIEW_SKYLINE && OVERVIEW_SKYLINE.length > 0 && !inCelPre) {
    const wantLod2 = overviewVisible(_inLod2Overview, z);
    if (wantLod2 !== _inLod2Overview) {
      applyOverviewSkylineVisibility(false, wantLod2);
      SH.needStatic = true;
      if (taa) taa._lodBoostFrames = 3;
    }
  }
  /* Sinkronkan uCamXZ & uCullR buat smooth radial fade di shader -> NOL pop kotak 420m saat pan/zoom + pangkas draw calls! */
  U.uCamXZ.value.set(CAM.cur.x, CAM.cur.z);
  { const vh0 = viewH(z), asp0 = vpW / vpH, vr = Math.max(240, vh0 * 3.2), p2 = pProj * pProj, closeR = Math.max(70, vh0 * 1.35);
    const orthoR = Math.hypot(vh0 * asp0 * 0.56, vh0 / Math.sin(PITCH) * 0.56) + 240;
    /* ortho: tepi dalam fade (uCullR × 0,78 di shader) selalu di LUAR pojok layar -> tidak ada lingkaran detail fasad saat zoom out */
    const orthoCull = orthoR * 1.06 + 40;
    U.uCullR.value = THREE.MathUtils.lerp(orthoCull, Math.max(orthoCull, vr + 160), p2);
    // Update unified camera-frustum & velocity predictive streaming envelope ONCE per frame
    if (!ctx.state.__warming && ctx.worldStreamer) {
      if (ctx.state.hydrationDone) ctx.worldStreamer.update(CAM.cur.x, CAM.cur.z, z);
      else ctx.worldStreamer.updateKinematics(CAM.cur.x, CAM.cur.z, z);
    }
    // Single unified per-frame streaming budget shared across placeStreamer, mobileBldgStreamer, streetStreamer & tileStream!
    const total = _camMovingNow
      ? (AQ.cpuLvl >= 2 ? 1.0 : AQ.cpuLvl >= 1 ? 1.4 : 1.8)
      : (AQ.cpuLvl >= 2 ? 1.5 : AQ.cpuLvl >= 1 ? 2.2 : 3.0);
    const reserve = ctx.streetStreamer && (ctx.state.frame & 1) ? total * 0.45 : 0;
    const start = performance.now();
    ctx.state._frameStreamBudgetMs = total - reserve;
    ctx.placeStreamer?.update(CAM.cur.x, CAM.cur.z, ppmNow, inCelPre, U.uCullR.value);
    ctx.state._frameStreamBudgetMs = Math.max(0, total - (performance.now() - start));
    if (window.__perfBadge) {
      const nowP = performance.now();
      window.__perfF = (window.__perfF || 0) + 1;
      if (nowP - (window.__perfT || 0) >= 450) {
        const dtP = nowP - (window.__perfT || nowP - 450);
        const fpsP = Math.round((window.__perfF * 1000) / Math.max(1, dtP));
        window.__perfF = 0; window.__perfT = nowP;
        const ps = ctx.placeStreamer?.stats?.();
        const rI = renderer.info;
        window.__perfBadge.textContent = `FPS ${fpsP} | DC ${rI.render.calls} | TRIS ${(rI.render.triangles / 1000).toFixed(0)}K | GEO ${rI.memory.geometries} | PROG ${rI.programs?.length || 0} | PLACE ${ps ? `${ps.visCells}/${ps.activeCells}c ${ps.visDrawCalls}dc ${(ps.visTris / 1000).toFixed(0)}Kt ${ps.estVramMB}MB ${ps.lastBuildMs}ms` : 'off'} | ZOOM ${z.toFixed(2)} PPM ${ppmNow.toFixed(2)}`;
      }
    }
    // Cache distance LOD only. Three culls actual bounds per camera on each draw.
    // A cached sphere at ground height can hide visible roof and corner details.
    const gx = Math.round(CAM.cur.x / 48), gz = Math.round(CAM.cur.z / 48);
    const pxKey = Math.round(ppmNow * 12), projKey = Math.round(pProj * 10);
    if (window.__modKey === '' || gx !== lodCache.x || gz !== lodCache.z || pxKey !== lodCache.ppm ||
        inCelPre !== lodCache.cel || projKey !== lodCache.proj || vpW !== lodCache.w || vpH !== lodCache.h ||
        MODS.length !== lodCache.mods || LMK_DETAIL.length !== lodCache.details) {
      lodCache.x = gx; lodCache.z = gz; lodCache.ppm = pxKey;
      lodCache.cel = inCelPre; lodCache.proj = projKey;
      lodCache.w = vpW; lodCache.h = vpH;
      lodCache.mods = MODS.length; lodCache.details = LMK_DETAIL.length;
      window.__modKey = undefined;
      let anyShadowVisChanged = false;
      for (let i = 0; i < MODS.length; i++) { const m = MODS[i], d = m.userData; const dCam = Math.hypot(d.c[0] - CAM.cur.x, d.c[1] - CAM.cur.z);
        const hideInCel = inCelPre && d.bldgMod;
        const oMaxR = orthoR + d.cell * 0.72;
        const pMaxR = Math.max(oMaxR, vr + d.cell * 0.78 + (d.cell > 500 ? vr * 0.7 : 0));
        const maxR = THREE.MathUtils.lerp(oMaxR, pMaxR, p2);
        const pMin = d.minZ * (GPU.tier ? 1 : 1.25);
        const prevVis = m.visible, prevCast = m.castShadow;
        /* Align CPU visibility strictly below GPU modFadeV's zero-floor (0.82*minZ):
           enter at 0.83*pMin (while GPU scale is ~0%) and exit at 0.78*pMin (already 0% on GPU) -> ZERO binary pop-in/pop-out! */
        const vis = !hideInCel && (prevVis ? (ppmNow > pMin * 0.78 && dCam < maxR * 1.12) : (ppmNow > pMin * 0.83 && dCam < maxR));
        m.visible = vis;
        if (d.cast !== undefined) {
          const castOn = prevCast ? (ppmNow > d.castZ * 0.80) : (ppmNow > d.castZ * 0.96);
          m.castShadow = vis && d.cast && castOn && (!d.closeCast || dCam < closeR + d.cell * 0.55);
        }
        if ((prevVis && prevCast) !== (m.visible && m.castShadow)) anyShadowVisChanged = true; }
      for (let i = 0; i < LMK_DETAIL.length; i++) {
        const d = LMK_DETAIL[i], m = d.m, dCam = Math.hypot(d.cx - CAM.cur.x, d.cz - CAM.cur.z);
        const padR = d.cellR || 520;
        const maxR = THREE.MathUtils.lerp(orthoR + padR, vr + padR + 40, p2);
        const pMin = d.minZ * (GPU.tier ? 1 : 1.25);
        const prevVis = m.visible, prevCast = m.castShadow;
        const vis = !inCelPre && (prevVis ? (ppmNow > pMin * 0.84 && dCam < maxR * 1.12) : (ppmNow > pMin * 0.96 && dCam < maxR));
        m.visible = vis;
        m.castShadow = vis && (prevCast ? ppmNow > d.castZ * 0.80 : ppmNow > d.castZ * 0.96);
        if ((prevVis && prevCast) !== (m.visible && m.castShadow)) anyShadowVisChanged = true;
      }
      if (anyShadowVisChanged) ctx.state._staticVisDirty = true; } }
  for (const ST of ctx.state.ELEVST) if (ST.roof) { const o = 1 - 0.9 * THREE.MathUtils.smoothstep(z, 4.5, 6.5), m = ST.roof.material; if (!m.transparent) m.transparent = true; m.opacity = o; m.depthWrite = o > 0.97; }
  grassU.uGH.value = THREE.MathUtils.smoothstep(z, 2.6, 5.8); grass.visible = !inCelPre && z > 2.6; falling.visible = !inCelPre && z > 2.2; dustMat.uniforms.uDA.value = 0; dust.visible = false; moteMat.uniforms.uMA.value = THREE.MathUtils.smoothstep(z, 1.6, 2.6); motes.visible = !inCelPre && z > 1.6 && U.uNight.value < 0.9; moteMat.uniforms.uPxM.value = viewH(z) / vpH; fallMat.uniforms.uGH.value = THREE.MathUtils.smoothstep(z, 2.2, 3.2);
  { /* rumpun menutup jejak layar di tanah (persegi sempit hasil proyeksi iso 35°), bukan cakram uGS 140 m yang kehilangan tepi saat zoom dekat.
         Lebar helai dikompensasi dengan kerapatan rumpun/m² supaya bentang tipis tidak terbaca renggang */
    const vh = viewH(z), asp = vpW / vpH, sp = Math.sin(PITCH), yaw = CAM.cur.yaw;
    grassU.uGXZ.value.set(Math.cos(yaw), -Math.sin(yaw)); grassU.uGFW.value.set(Math.sin(yaw), Math.cos(yaw));
    const W2 = vh * asp * 0.5 * 1.06 + 6, D2 = vh / sp * 0.5 * 1.06 + 6;
    grassU.uGS.value.set(W2 * 2, D2 * 2); const dens = CFG.grass * GRASS_K * 0.35 / Math.max(1, W2 * 2 * D2 * 2); /* 12 helai/rumpun, ±35% sel jatuh di hijau */
    grassU.uGW.value = Math.max(0.032, 0.09 * Math.min(2.6, Math.pow(Math.max(dens, 0.2) / 3.1, -0.55)));
    grassU.uGC.value.set(Math.round(CAM.cur.x / 4) * 4, 0, Math.round(CAM.cur.z / 4) * 4);
    /* [GRASS v2] level grid dunia: sel c0·2^L sehingga jumlah sel AABB jejak layar ≤ anggaran; t = fraksi level untuk rumpun yang tumbuh */
    if (grass.visible) {
      const c0 = 0.5, N = Math.max(1, CFG.grass || 1), gx = grassU.uGXZ.value, gf = grassU.uGFW.value;
      const hx = W2 * Math.abs(gx.x) + D2 * Math.abs(gf.x), hz = W2 * Math.abs(gx.y) + D2 * Math.abs(gf.y);
      const rawLf = Math.log2(Math.max(1e-6, Math.sqrt(Math.max(0, 4 * hx * hz) / (N * 0.8)) / c0));
      const Lf = Number.isFinite(rawLf) ? Math.max(0, Math.min(13, rawLf)) : 0;
      let Lv = Math.ceil(Lf - 1e-6), cL = c0, nx = 1, nz = 1;
      for (;;) {
        if (!Number.isFinite(Lv) || Lv > 13) { Lv = 13; cL = c0 * (2 ** Lv); nx = Math.max(1, Math.ceil(2 * hx / cL) + 2); nz = Math.max(1, Math.ceil(2 * hz / cL) + 2); break; }
        cL = c0 * (2 ** Lv);
        nx = Math.ceil(2 * hx / cL) + 2;
        nz = Math.ceil(2 * hz / cL) + 2;
        if (!Number.isFinite(nx) || !Number.isFinite(nz) || nx * nz <= N || Lv >= 13) break;
        Lv++;
      }
      const gCnt = Number.isFinite(nx * nz) ? Math.min(N, Math.max(0, nx * nz)) : 0;
      grassU.uGL.value.set(c0 * (2 ** Lf), Lv - Lf, Lv, c0); grassU.uGO.value.set(Math.floor((CAM.cur.x - hx) / cL) - 1, Math.floor((CAM.cur.z - hz) / cL) - 1, nx, nz);
      grassGeo.instanceCount = gCnt;
    } }
  // Decoupled fixed-timestep simulation + 60/120Hz render interpolation (cuts CPU sim cost 2x while delivering native refresh smoothness!)
  pm('mods/lod');
  let nv = _sim.trLastN;
  let _heavySimRan = false;
  /* Compute pedestrian urgency FIRST so <= 30 FPS frames strictly alternate stepTraffic / stepPeds instead of starving stepPeds! */
  const pedStep = z <= 0.85 ? (1 / 5) : ((AQ.cpuLvl >= 1 || MOBILE) ? (1 / 15) : (1 / 20));
  if (ctx.stepPeds) _sim.pedAcc = Math.min(_sim.pedAcc + dt, pedStep * 2);
  const _pedCamJump = ctx.stepPeds && Math.hypot((CAM.cur.x || 0) - (_sim.lastPedCamX ?? 1e9), (CAM.cur.z || 0) - (_sim.lastPedCamZ ?? 1e9)) > 65;
  const _pedStarved = ctx.stepPeds && (_sim.pedAcc >= pedStep * 1.35 || _pedCamJump);
  if (ctx.stepTraffic) {
    /* Hysteresis around overview 5 Hz boundary prevents cadence thrashing during continuous zoom across ppm=0.9! */
    _sim.trOverview = _sim.trOverview ? (ppmNow < 1.02) : (ppmNow < 0.85);
    const trStep = _sim.trOverview ? (1 / 5) : (AQ.cpuLvl >= 2 || MOBILE) ? (1 / 20) : (1 / 30);
    _sim.trAcc = Math.min(_sim.trAcc + dt, trStep * 2);
    const trYieldToPed = _pedStarved && _sim.trInit && dt > 0 && _sim.trAcc < trStep * 1.85;
    if (!trYieldToPed && (!_sim.trInit || dt === 0 || _sim.trAcc >= trStep - 0.001)) {
      const stepDt = dt === 0 ? 0 : trStep;
      if (dt > 0) _sim.trAcc = Math.max(0, _sim.trAcc - trStep);
      else _sim.trAcc = 0;
      _sim.trInit = true;
      nv = _sim.trLastN = ctx.stepTraffic(stepDt);
      if (dt > 0) _heavySimRan = true;
    }
    if (ctx.interpolateTraffic) {
      const trAlpha = dt === 0 ? 1.0 : Math.max(0, Math.min(1, _sim.trAcc / trStep));
      ctx.interpolateTraffic(trAlpha);
    }
  }
  pm('traffic');
  /* Step station commuters + pedestrians BEFORE stepTrain so passengersCrossing door-interlock is authoritative before doors close! */
  updateDetailVisibility(detailVisibility, ctx.pedMesh, ctx.placeStreamer?.brandCfg?.mat, z, ppmNow, inCelPre);
  if (ctx.stepPeds) {
    /* Mutual-exclusion sim arbiter with starvation guard + camera-jump wake: never stack full stepTraffic + full stepPeds at 60Hz, and never starve stepPeds at <=30Hz! */
    const pedDue = !_sim.pedInit || dt === 0 || _sim.pedAcc >= pedStep - 0.001;
    const pedEligible = !_sim.pedInit || dt === 0 || _pedStarved || (!_heavySimRan && pedDue);
    if (pedEligible) {
      const sDt = dt === 0 ? 0 : pedStep;
      if (dt > 0) _sim.pedAcc = Math.max(0, _sim.pedAcc - pedStep);
      else _sim.pedAcc = 0;
      _sim.pedInit = true;
      _sim.lastPedCamX = CAM.cur.x || 0;
      _sim.lastPedCamZ = CAM.cur.z || 0;
      ctx.stepStationCommuters?.(sDt, ENV.hour, t);
      ctx.stepSpbuSim?.(sDt, ENV.hour, t);
      ctx.stepPeds(sDt);
    }
    if (ctx.pedMesh?.visible && ctx.interpolatePeds) {
      const pedAlpha = dt === 0 ? 1.0 : Math.max(0, Math.min(1, _sim.pedAcc / pedStep));
      ctx.interpolatePeds(pedAlpha);
    } else {
      if (ctx.umbMesh) ctx.umbMesh.visible = false;
      if (ctx.pedMesoMesh) { ctx.pedMesoMesh.visible = false; ctx.pedMesoMesh.count = 0; }
      if (ctx.pedShadowMesh) { ctx.pedShadowMesh.visible = false; ctx.pedShadowMesh.count = 0; }
      if (ctx.pedBagMesh) { ctx.pedBagMesh.visible = false; ctx.pedBagMesh.count = 0; }
      if (ctx.pedTrayMesh) { ctx.pedTrayMesh.visible = false; ctx.pedTrayMesh.count = 0; }
      if (ctx.pedGearMesh) { ctx.pedGearMesh.visible = false; ctx.pedGearMesh.count = 0; }
    }
  }
  /* Run lightweight trains & aircraft/boats every rendered frame (dt) so movers stay buttery smooth at 60 Hz during pan/zoom! */
  if (ctx.stepTrain) {
    ctx.stepTrain(dt);
  }
  if (!fullCel) {
    _sim.livAcc = Math.min(_sim.livAcc + dt, 0.12);
    if (dt === 0 || _sim.livAcc >= 0.048) {
      const sDt = dt === 0 ? 0 : _sim.livAcc;
      _sim.livAcc = 0;
      ctx.stepLivingCity?.(sDt);
    }
    if (!_sim.airInit || inCelPre !== _lastInCelVis || dt === 0) {
      _sim.airInit = true;
      stepAirAndWater(0, t);
    } else {
      stepAirAndWater(dt, t);
    }
    _airHiddenInCel = false;
  } else if (!_airHiddenInCel) { stepAirAndWater(0, t); _airHiddenInCel = true; }
  pm('train+peds');
  /* Round-robin staggered background tasks (1 lightweight slot per frame -> ZERO periodic spikes!) */
  for (let s = 0; s < 3; s++) _sim.bgDt[s] = Math.min(0.25, _sim.bgDt[s] + dt);
  const bgS = _sim.bgSlot;
  _sim.bgSlot = (bgS + 1) % 3;
  const bgStepDt = _sim.bgDt[bgS];
  _sim.bgDt[bgS] = 0;
  if (bgS === 0) { ctx.stepBirds?.(bgStepDt, t); }
  else if (bgS === 1) { ctx.stepFlags?.(t, bgStepDt); }
  else { stepWind(bgStepDt, t); }
  /* Sync 3D APILL heads EVERY frame (dirty-flagged inside apill-system.js -> 0 GPU uploads on steady frames, 0-frame lag on phase change!) */
  ctx.updateSignals?.();
  U.uHazeT.value = t * 0.02; stepSnake(dt, t);
  if (BEACON.m) { const n = U.uNight.value, on = (t % 1.2) < 0.18; BEACON.m.visible = n > 0.3 || ENV.rainT > 0.5; BEACON.m.material.color.setRGB(on ? 1 : 0.25, on ? 0.16 : 0.03, on ? 0.1 : 0.02).multiplyScalar(on ? 3 : 1); }
  /* [STYLE 02 GOLDEN DECK + CUMULONIMBUS STORM + WIND-COUPLED DRIFT/SHEAR + METEOROLOGICAL EVAPORATION]:
     - Laju & shear awan terhubung ke angin diurnal Jakarta (U.uWind.z) × CLOUD_P.windSpeed lewat kurva kompresi non-linear
       (tenang ~0.7 m/s di subuh -> angin laut ~1.8 m/s siang -> mantap ~3.0 m/s saat hujan/badai; noise internal tetap terkendali!)
     - Siklus hidup penuh: condensing -> mature -> dissipating (density menipis + erosi tepi) -> respawn upwind tanpa pop! */
  { const P = CLOUD_P, W = U.uWind.value;
    const baseAn = P.windDir == null ? (Math.atan2(W.y, W.x) + 0.12) : THREE.MathUtils.degToRad(P.windDir);
    const wCos = Math.cos(baseAn), wSin = Math.sin(baseAn);
    const rawSpd = Number.isFinite(P.windSpeed) ? P.windSpeed : 0.24;
    const userWindMul = rawSpd <= 0.001 ? 0 : THREE.MathUtils.clamp(rawSpd / 0.24, 0, 4.0);
    const envWind = Math.pow(Math.max(0.08, W.z || 0.24) / 0.24, 0.56);
    const effWindSpd = userWindMul <= 0 ? 0 : THREE.MathUtils.clamp(0.24 * envWind * userWindMul, 0.10, 1.55);
    const windMul = effWindSpd;
    const advMul = effWindSpd <= 0 ? 0 : Math.min(0.46, 0.12 + Math.pow(windMul, 0.65) * 0.26);
    const shearForce = effWindSpd <= 0 ? 0 : Math.min(1.45, windMul * 1.15);
    const nightExp = THREE.MathUtils.clamp(Number.isFinite(P.nightExposure) ? P.nightExposure : 0.40, 0.30, 0.50);
    cloudU.uClWOff.value.x += wCos * advMul * 0.88 * dt;
    cloudU.uClWOff.value.z += wSin * advMul * 0.88 * dt;
    cloudU.uClWindV.value.set(wCos, wSin, shearForce);
    const pmInt = P.pointerMode === 'off' ? -1 : (P.pointerMode === 'pull' ? 0 : 1);
    cloudU.uClShapeP.value.set(P.density, P.edgeSoftness, Math.min(P.detailFolds, 1.45), P.turbulence);
    cloudU.uClDynP.value.set(P.sway * (0.68 + Math.min(0.65, windMul * 0.45)), P.pointerSize, pmInt, shearForce);
    cloudU.uClLightP.value.set(P.sunIntensity, P.haze, nightExp, cloudU.uStormK.value);

    const resetCloudSpawn = (c, isHero) => {
      c.spawnT = 0;
      c.alpha = 0;
      c.evapK = 0;
      c.dissipating = false;
      c.detached = false;
      c.age = 0;
      c.maxAge = (isHero ? 195 : 175) + Math.random() * 125;
      c.evapDur = (isHero ? 9.2 : 8.2) + Math.random() * 3.4;
      c.scaleBase = isHero ? (0.25 + Math.random() * 0.15) : (0.25 + Math.random() * 0.06);
      c.rad = c.scaleBase * 560;
      c.curScale = c.scaleBase;
      c.velScale = 0;
      c.curFlat = 2.40;
      c.flatTarget = 0.76 + Math.random() * 0.90;
      c.curDens = 0.45;
      c.densTarget = 1.55 + Math.random() * 0.50;
      c.curEdge = 2.50;
      c.edgeTarget = 1.22 + Math.random() * 0.56;
      c.detTarget = 0.88 + Math.random() * 0.54;
      c.curDet = c.detTarget * 0.76;
      c.swayVar = 0.55 + Math.random() * 0.90;
      c.swayFreq = 0.78 + Math.random() * 0.46;
      c.stormSeed = 3.0 + Math.random() * 90.0;
    };

    const marginIn = 230, spanX = SW - marginIn * 2, spanZ = SD - marginIn * 2;
    /* Gerakkan 8 awan utama (0..7) dengan angin konstan tenang -> evaporasi menipis halus -> respawn upwind TANPA pop! */
    for (let f = 0; f < 8; f++) {
      const hero = CLOUDS[f];
      if (hero.anchorX == null) { hero.anchorX = hero.x; hero.anchorZ = hero.z; hero.mergeX = 0; hero.mergeZ = 0; hero.mergeTarget = -1; }
      const fAn = baseAn + Math.sin(t * 0.014 + hero.mPh) * hero.mAmp;
      const vxDir = Math.cos(fAn), vzDir = Math.sin(fAn);
      /* Laju gerak awan mengikuti kurva angin diurnal Jakarta + variasi individu awan (halus, bertenaga saat badai!) */
      const gustMod = 1.0 + 0.06 * Math.sin(t * 0.14 + hero.ph);
      const heroSpd = effWindSpd <= 0 ? 0 : THREE.MathUtils.clamp(windMul * (hero.windVar || 1.0) * gustMod, 0.10, 1.65);
      const driftV = heroSpd * 7.2;
      hero.anchorX += vxDir * driftV * dt;
      hero.anchorZ += vzDir * driftV * dt;
      hero.age = (hero.age || 0) + dt;

      const hxNow = hero.anchorX + (hero.mergeX || 0), hzNow = hero.anchorZ + (hero.mergeZ || 0);
      const dL = hxNow - SX0, dR = SX1 - hxNow, dT = hzNow - SZ0, dB = SZ1 - hzNow;
      const headingOut = (dR < 245 && vxDir > 0.05) || (dL < 245 && vxDir < -0.05) || (dB < 245 && vzDir > 0.05) || (dT < 245 && vzDir < -0.05);
      const nearCorner = Math.min(dL, dR, dT, dB) < 175;
      const matureEnough = (hero.spawnT || 0) >= (hero.spawnDur || 7.2) * 0.85;
      if (!hero.dissipating && matureEnough && (headingOut || nearCorner || hero.age >= (hero.maxAge || 240))) {
        hero.dissipating = true;
        hero.mergeTarget = -1;
      }

      /* HANYA respawn setelah evaporasi selesai penuh (evapK >= 0.995 && alpha <= 0.008 -> 100% anti-pop!) */
      if (hero.dissipating && (hero.evapK || 0) >= 0.995 && hero.alpha <= 0.008) {
        /* Lepaskan satelit yg masih kelihatan supaya ikut menipis alami di tempat (TIDAK pernah langsung kedip hilang!) */
        for (let sIdx = 8; sIdx < CN; sIdx++) {
          const sat = CLOUDS[sIdx];
          if (sat.fam === f && !sat.detached) {
            if (sat.alpha > 0.015) {
              sat.detached = true;
              sat.dissipating = true;
              sat.detX = sat.x;
              sat.detZ = sat.z;
            } else {
              sat.curOffX = sat.offX; sat.curOffZ = sat.offZ;
              resetCloudSpawn(sat, false);
            }
          }
        }
        /* Re-nukleasi di sisi upwind masuk slab (atau sebar organik bila evaporasi alami di tengah langit) */
        let nx = hero.anchorX, nz = hero.anchorZ;
        if (dR < 260) nx = SX0 + marginIn + Math.random() * 240;
        else if (dL < 260) nx = SX1 - marginIn - Math.random() * 240;
        else nx = SX0 + marginIn + Math.random() * spanX;
        if (dB < 260) nz = SZ0 + marginIn + Math.random() * 240;
        else if (dT < 260) nz = SZ1 - marginIn - Math.random() * 240;
        else nz = SZ0 + marginIn + Math.random() * spanZ;
        hero.anchorX = Math.max(SX0 + marginIn, Math.min(SX1 - marginIn, nx));
        hero.anchorZ = Math.max(SZ0 + marginIn, Math.min(SZ1 - marginIn, nz));
        hero.mergeX = 0; hero.mergeZ = 0; hero.mergeTarget = -1;
        resetCloudSpawn(hero, true);
      }
      hero.x = hero.anchorX + (hero.mergeX || 0);
      hero.z = hero.anchorZ + (hero.mergeZ || 0);
    }
    /* Koalesensi Badai SUPER KALEM (<= 0.42 m/s hero, <= 0.48 m/s satelit: lebih pelan dari drift angin biasa -> NOL awan meluncur ngebut!) */
    for (let f = 0; f < 8; f++) {
      const hero = CLOUDS[f];
      let tgtMX = 0, tgtMZ = 0;
      const stPull = hero.dissipating ? 0 : THREE.MathUtils.smoothstep(hero.stormW, 0.25, 0.95);
      if (stPull > 0.01) {
        let nearIdx = -1, nearD = 760;
        if (hero.mergeTarget != null && hero.mergeTarget >= 0 && hero.mergeTarget !== f) {
          const prev = CLOUDS[hero.mergeTarget];
          if (prev && !prev.dissipating && (prev.stormW || 0) > 0.15 && prev.alpha > 0.25) {
            const pd = Math.hypot(prev.anchorX - hero.anchorX, prev.anchorZ - hero.anchorZ);
            if (pd < 880) { nearIdx = hero.mergeTarget; nearD = pd; }
          }
        }
        if (nearIdx < 0) {
          for (let m = 0; m < 8; m++) {
            if (m === f) continue;
            const om = CLOUDS[m];
            if (om.dissipating || (om.stormW || 0) < 0.20 || om.alpha < 0.25) continue;
            const d = Math.hypot(om.anchorX - hero.anchorX, om.anchorZ - hero.anchorZ);
            if (d < nearD && (om.scaleBase > hero.scaleBase || (om.scaleBase === hero.scaleBase && m < f))) {
              nearD = d; nearIdx = m;
            }
          }
        }
        hero.mergeTarget = nearIdx;
        if (nearIdx >= 0) {
          const nearC = CLOUDS[nearIdx];
          const minSep = ((hero.effR || hero.rad) + (nearC.effR || nearC.rad)) * 0.88;
          const excess = Math.max(0, nearD - minSep);
          const pullW = 0.36 * stPull * (1 - THREE.MathUtils.smoothstep(nearD, 280, 880) * 0.40);
          const moveD = Math.min(140, excess * pullW);
          const invD = nearD > 1e-3 ? (1 / nearD) : 0;
          tgtMX = (nearC.anchorX - hero.anchorX) * invD * moveD;
          tgtMZ = (nearC.anchorZ - hero.anchorZ) * invD * moveD;
        }
      } else {
        hero.mergeTarget = -1;
      }
      const dmx = tgtMX - (hero.mergeX || 0), dmz = tgtMZ - (hero.mergeZ || 0);
      const dmLen = Math.hypot(dmx, dmz);
      if (dmLen > 1e-4) {
        const easeStep = dmLen * Math.min(1, dt * 0.045);
        const capStep = Math.min(dmLen, Math.min(easeStep, 0.42 * dt));
        const scM = capStep / dmLen;
        hero.mergeX = (hero.mergeX || 0) + dmx * scM;
        hero.mergeZ = (hero.mergeZ || 0) + dmz * scM;
      }
      hero.x = hero.anchorX + (hero.mergeX || 0);
      hero.z = hero.anchorZ + (hero.mergeZ || 0);
    }
    for (let i = 8; i < CN; i++) {
      const c = CLOUDS[i], hero = CLOUDS[c.fam];
      c.age = (c.age || 0) + dt;
      if (c.detached) {
        const satSpd = effWindSpd <= 0 ? 0 : THREE.MathUtils.clamp(windMul * (c.windVar || 1.0), 0.12, 0.28) * 6.4;
        c.detX = (c.detX ?? c.x) + wCos * satSpd * dt;
        c.detZ = (c.detZ ?? c.z) + wSin * satSpd * dt;
        c.x = c.detX; c.z = c.detZ;
        if ((c.evapK || 0) >= 0.995 && c.alpha <= 0.008) {
          c.curOffX = c.offX; c.curOffZ = c.offZ;
          resetCloudSpawn(c, false);
          c.x = hero.x + c.curOffX; c.z = hero.z + c.curOffZ;
        }
        continue;
      }
      if (c.curOffX == null) { c.curOffX = c.offX; c.curOffZ = c.offZ; }
      const origD = Math.max(1, Math.hypot(c.offX, c.offZ));
      const minSatD = Math.min(origD, ((hero.effR || hero.rad) + (c.effR || c.rad)) * 0.84);
      const stSat = THREE.MathUtils.smoothstep(hero.stormW, 0.20, 0.95);
      const tgtD = THREE.MathUtils.lerp(origD, Math.max(origD * 0.62, minSatD), stSat);
      const satRatio = tgtD / origD;
      const tgtOX = c.offX * satRatio, tgtOZ = c.offZ * satRatio;
      /* Velocity-capped satellite glide (<= 0.48 m/s): menyatu perlahan seperti drift awan sungguhan! */
      const sox = tgtOX - c.curOffX, soz = tgtOZ - c.curOffZ;
      const sLen = Math.hypot(sox, soz);
      if (sLen > 1e-4) {
        const sEase = sLen * Math.min(1, dt * 0.045);
        const sStep = Math.min(sLen, Math.min(sEase, 0.48 * dt));
        const scS = sStep / sLen;
        c.curOffX += sox * scS;
        c.curOffZ += soz * scS;
      }
      const swayK = THREE.MathUtils.lerp(1.0, 0.55, stSat);
      c.x = hero.x + c.curOffX + Math.sin(t * 0.020 + c.ph) * 12 * swayK;
      c.z = hero.z + c.curOffZ + Math.cos(t * 0.017 + c.ph) * 12 * swayK;
      const sdE = Math.min(c.x - SX0, SX1 - c.x, c.z - SZ0, SZ1 - c.z);
      if (!c.dissipating && (c.spawnT || 0) >= (c.spawnDur || 6.5) * 0.85 && (sdE < 185 || c.age >= (c.maxAge || 220))) {
        c.dissipating = true;
      }
      if (c.dissipating && (c.evapK || 0) >= 0.995 && c.alpha <= 0.008) {
        const newAng = Math.atan2(-wSin, -wCos) + (Math.random() - 0.5) * 2.2;
        const newDist = (hero.rad + c.rad) * (1.22 + Math.random() * 0.34);
        c.offX = Math.cos(newAng) * newDist; c.offZ = Math.sin(newAng) * newDist;
        c.curOffX = c.offX; c.curOffZ = c.offZ;
        resetCloudSpawn(c, false);
        c.x = hero.x + c.curOffX; c.z = hero.z + c.curOffZ;
      }
    }

    /* Animasi skala (Cerah 0.25..0.40 -> Hujan membesar 0.27..0.46 -> Badai Cumulonimbus MEGAH 0.35..0.48!) + kondensasi & evaporasi fisik */
    const h = ENV.hour;
    const todConv = THREE.MathUtils.smoothstep(h, 6.0, 14.5) * (1 - 0.28 * THREE.MathUtils.smoothstep(h, 18.5, 22.0));
    const todScale = 0.94 + 0.08 * todConv;
    const scaleOver = P.scale != null ? THREE.MathUtils.clamp(+P.scale, 0.25, 0.56) : null;
    const densMul = (Number.isFinite(P.density) ? P.density : 1.75) / 1.75;
    const edgeMul = (Number.isFinite(P.edgeSoftness) ? P.edgeSoftness : 1.50) / 1.50;
    const detMul  = Math.min(Number.isFinite(P.detailFolds) ? P.detailFolds : 1.15, 1.45) / 1.15;
    for (let i = 0; i < CN; i++) {
      const c = CLOUDS[i], rcF = RAIN_CELLS[c.fam];
      const tgtR = Math.min(1, rcF ? rcF.str : 0);
      const tgtS = Math.min(1, rcF ? (rcF.stK || 0) : 0);
      /* Transisi cuaca: awan hujan menggelap lebih cepat/sinkron dengan onset tirai hujan (nol awan putih cerah bawa hujan!), badai tumbuh megah bertahap */
      const stagger = 1.0 / (1.0 + (c.wxDelay || 0) * 1.15);
      const wxSpd = (ENV.wxMode === 1 ? 0.42 : (ENV.wxMode !== 0 ? 0.28 : 0.18)) * stagger;
      const rainSpd = tgtR > c.rainW ? (wxSpd * 2.35) : (wxSpd * 1.15);
      c.rainW += (tgtR - c.rainW) * Math.min(1, dt * rainSpd);
      c.stormW += (tgtS - c.stormW) * Math.min(1, dt * (wxSpd * 0.90));

      /* Adveksi noise internal terkompresi halus (terasa ditiup angin hidup di 60 FPS tanpa nge-blender!) */
      const cAdv = effWindSpd <= 0 ? 0 : THREE.MathUtils.clamp(advMul * (c.windVar || 1.0), 0.10, 0.55);
      const advRate = cAdv * 0.88;
      c.wOffX = ((c.wOffX || 0) + wCos * advRate * dt) % 4000;
      c.wOffZ = ((c.wOffZ || 0) + wSin * advRate * dt) % 4000;
      c.upY   = ((c.upY || 0) + 0.024 * (0.75 + cAdv * 1.25 + c.stormW * 0.45) * dt) % 4000;
      c.swayPh = ((c.swayPh || 0) + (0.16 + 0.12 * cAdv) * (c.swaySpd || 1.0) * dt) % 6283.185;

      const breathe = 0.96 + 0.06 * Math.sin(t / c.per * 6.283 + c.ph);
      const clearScale = THREE.MathUtils.clamp((scaleOver ?? (c.scaleBase || 0.38)) * todScale * breathe, 0.28, 0.54);
      const sFr = (c.seed * 1.73) % 1;
      const rainScale = THREE.MathUtils.clamp(clearScale * (1.0 + (0.12 + 0.06 * sFr) * THREE.MathUtils.smoothstep(c.rainW, 0.0, 0.90)), 0.30, 0.58);
      /* Badai Cumulonimbus: MEMBESAR & menjulang gagah (0.38..0.62), BUKAN menyusut! */
      const stormScale = THREE.MathUtils.clamp(clearScale * (1.20 + 0.08 * sFr), 0.38, 0.62);
      const stBlend = THREE.MathUtils.smoothstep(c.stormW, 0.0, 0.90);
      const tgtScale = THREE.MathUtils.lerp(rainScale, stormScale, stBlend);
      const omega = (ENV.wxMode === 1 ? 0.56 : 0.42) * stagger;
      const accS = omega * omega * (tgtScale - c.curScale) - 2.0 * omega * 0.98 * c.velScale;
      c.velScale += accS * dt;
      c.curScale = THREE.MathUtils.clamp(c.curScale + c.velScale * dt, 0.26, 0.64);

      c.rad = (scaleOver ?? c.scaleBase) * 560;
      c.effR = c.curScale * 560;
      c.baseY = U.uClY.value + c.yOff - c.rainW * 20.0 - c.stormW * 16.0;

      /* Siklus Hidup Meteorologis: Kondensasi (muncul menebal) -> Matang -> Evaporasi (density menipis + tepi larut menjadi kabut -> alpha 0) */
      c.spawnT = Math.min(c.spawnDur || 7.5, (c.spawnT || 0) + dt);
      const spawnP = c.spawnT / Math.max(c.spawnDur || 7.5, 0.5);
      const spawnAlpha = THREE.MathUtils.smoothstep(spawnP, 0.0, 0.48);
      const spawnMorph = THREE.MathUtils.smoothstep(spawnP, 0.04, 1.0);

      if (c.dissipating) {
        c.evapK = Math.min(1.0, (c.evapK || 0) + dt / Math.max(c.evapDur || 10.0, 3.0));
      } else {
        c.evapK = Math.max(0.0, (c.evapK || 0) - dt * 0.45);
      }
      const evK = c.evapK || 0;
      const evDensMul = 1.0 - 0.88 * THREE.MathUtils.smoothstep(evK, 0.0, 0.86);
      const evEdgeAdd = 1.15 * THREE.MathUtils.smoothstep(evK, 0.04, 0.86);
      const evFlatAdd = 0.36 * THREE.MathUtils.smoothstep(evK, 0.14, 0.96);
      const evAlpha   = 1.0 - THREE.MathUtils.smoothstep(evK, 0.40, 0.995);

      const baseFlatTgt = THREE.MathUtils.clamp(c.flatTarget || 1.18, 0.76, 1.66);
      const stormFlatTgt = THREE.MathUtils.clamp(0.82 + (baseFlatTgt - 0.76) * 0.24, 0.82, 1.04);
      const matureFlat = THREE.MathUtils.lerp(baseFlatTgt, stormFlatTgt, stBlend);
      const baseDensTgt = THREE.MathUtils.clamp(c.densTarget || 1.78, 1.55, 2.08);
      const matureDens = THREE.MathUtils.lerp(baseDensTgt, Math.max(2.05, baseDensTgt * 1.24), stBlend);

      /* Safety soft boundary scaled to cloud radius -> awan menguap halus SEBELUM keluar tepi diorama di Ortho & Perspective! */
      const dE = Math.min(c.x - SX0, SX1 - c.x, c.z - SZ0, SZ1 - c.z);
      const eMin = Math.max(85, c.effR * 0.45);
      const edgeVis = THREE.MathUtils.smoothstep(dE, eMin, eMin + Math.max(150, c.effR * 0.72));
      const fA = Math.min(edgeVis, evAlpha) * spawnAlpha;
      c.alpha += (fA - c.alpha) * Math.min(1, dt * (fA > c.alpha ? 2.0 : 2.6));
      if (evK >= 0.995 && c.alpha < 0.012) c.alpha = 0;

      const goalFlat = THREE.MathUtils.lerp(2.40, matureFlat + evFlatAdd, spawnMorph);
      const goalDens = THREE.MathUtils.lerp(0.45, matureDens, spawnMorph) * densMul * evDensMul;
      const goalEdge = (THREE.MathUtils.lerp(2.50, THREE.MathUtils.clamp(c.edgeTarget || 1.48, 1.22, 1.78), spawnMorph) + evEdgeAdd) * edgeMul;
      const baseDet  = THREE.MathUtils.clamp(c.detTarget || 1.15, 0.88, 1.42);
      const goalDet  = THREE.MathUtils.clamp(THREE.MathUtils.lerp(baseDet * 0.76, baseDet, spawnMorph) * detMul, 0.50, 1.45);

      const smK = Math.min(1, dt * 1.45);
      c.curFlat = (c.curFlat ?? 2.40) + (goalFlat - (c.curFlat ?? 2.40)) * smK;
      c.curDens = (c.curDens ?? 0.45) + (goalDens - (c.curDens ?? 0.45)) * smK;
      c.curEdge = (c.curEdge ?? 2.50) + (goalEdge - (c.curEdge ?? 2.50)) * smK;
      c.curDet  = (c.curDet  ?? baseDet * 0.72) + (goalDet - (c.curDet ?? baseDet * 0.72)) * smK;

      /* Relaksasi aspect halus saat hujan/badai agar perut awan & tirai hujan elips menyatu sempurna */
      const liveAsp = THREE.MathUtils.lerp(c.aspect, THREE.MathUtils.clamp(c.aspect, 0.88, 1.16), Math.max(c.rainW, c.stormW));
      /* Bayangan awan ikut menipis seiring evaporasi density; awan hujan/badai memblokir cahaya matahari hingga 96% secara fisik! */
      const shW = Math.min(0.96, (0.36 + c.rainW * 0.44 + c.stormW * 0.18) * (c.role === 0 ? 1.0 : 0.82)) * (1.0 - 0.75 * evK);
      const moonSh = U.uNight.value * THREE.MathUtils.smoothstep(CELESTIAL.moonDir.y, 0.14, 0.65) * 0.12;
      displaceCloud(c, cloudU, dt);
      U.uCl.value[i].set(c.x+c.plumeX, c.z+c.plumeZ, c.effR, shW * Math.max(1 - U.uNight.value, moonSh) * c.alpha);
      cloudU.uClMeta.value[i].set(c.baseY+c.plumeLift, c.seed, Math.cos(c.dirA), Math.sin(c.dirA));
      cloudU.uClState.value[i].set(c.rainW, c.stormW, c.alpha, c.mirror * liveAsp);
      cloudU.uClAnim.value[i].set(c.wOffX, c.wOffZ, c.upY, c.swayPh);
      cloudU.uClExtra.value[i].set(c.curFlat, c.swayVar || 1.0, c.swayFreq || 1.0, c.stormSeed || c.seed);
    }
  }
  /* Tetap solid di overview/mid-city, dan bertahan lebih jauh saat mode Perspektif agar langit hidup tetap terlihat! */
  cloudU.uOpacity.value = THREE.MathUtils.lerp(
    1 - THREE.MathUtils.smoothstep(z, 1.65, 2.75),
    1 - THREE.MathUtils.smoothstep(z, 2.05, 3.30),
    pProj
  );
  { const A = cloudVeilU.uVeilAdv.value, dtV = Math.min(0.1, dt || 0), P = CLOUD_P;
    const cSpd = Math.max(0.05, P.cirrusSpeed ?? 1.0);
    /* Cirrus ikut akselerasi halus dari angin diurnal (0.78x subuh tenang -> 1.65x siang/badai!) */
    const cirWindK = 0.72 + Math.min(1.05, (cloudU.uClWindV.value.z || 0.24) * 0.82);
    const vSpd = 2.60 * cSpd * cirWindK;
    const wVec = U.uWind.value;
    const wAng = Math.atan2(wVec.y || 0.39, wVec.x || -0.92) + 0.21;
    A.x = (A.x + Math.cos(wAng) * vSpd * dtV) % 80000; A.y = (A.y + Math.sin(wAng) * vSpd * dtV) % 80000;
    const hV = ENV.hour;
    const mornRise = THREE.MathUtils.smoothstep(hV, 5.8, 7.0) * (1 - THREE.MathUtils.smoothstep(hV, 8.6, 10.0));
    const goldRise = THREE.MathUtils.smoothstep(hV, 15.2, 16.6) * (1 - THREE.MathUtils.smoothstep(hV, 18.4, 19.6));
    cloudVeilU.uVeilDiurnal.value = THREE.MathUtils.clamp(1.0 + mornRise * 0.18 + goldRise * 0.24 - U.uNight.value * 0.10, 0.78, 1.28);
    cloudVeilU.uCirP1.value.set(Math.max(0, P.cirrusOpacity ?? 0.92), Math.max(0.1, P.cirrusDensity ?? 1.0), Math.max(0.3, P.cirrusLength ?? 1.0), cSpd);
    cloudVeilU.uCirP2.value.set(Math.max(0.1, P.cirrusCycle ?? 1.0), Math.max(0, P.cirrusCurl ?? 0.85), Math.max(0, P.cirrusHalo ?? 0.90), 0); }
  const cirZoomK = THREE.MathUtils.lerp(
    1 - THREE.MathUtils.smoothstep(z, 0.98, 1.75),
    1 - THREE.MathUtils.smoothstep(z, 1.45, 2.55),
    pProj
  );
  cloudVeilU.uVeilK.value = cirZoomK * Math.max(0.58, 1 - ENV.rainT * 0.26 - ENV.stormT * 0.36) * Math.max(0, CLOUD_P.cirrusOpacity ?? 0.92);
  cloudMesh.visible = cloudU.uOpacity.value > 0.004;
  cloudVeilMesh.visible = cloudVeilU.uVeilK.value > 0.02;
  if (ctx.steamMesh) ctx.steamMesh.visible = false;
  U.uRainC.value.set(CAM.cur.x, 0, CAM.cur.z); const vh = viewH(z), rSpan = Math.max(vh * 2.2, vh * (vpW / vpH) * 1.45); U.uRainBox.value.set(rSpan, Math.max(140, vh * 0.38), rSpan);
  rainMat.uniforms.uLen.value = THREE.MathUtils.clamp(vh / 42, 6, 36); rainMat.uniforms.uPx.value = vh / vpH * THREE.MathUtils.lerp(1, 0.45, pProj);
  /* [INTERAKTIF POINTER MODE PART / CARVE — ONLY ON ACTIVE PRESS/CLICK (eliminates passive hover sunlight spotlight & 6x cloud GPU spike!)] */
  { const P = CLOUD_P;
    CL_PTR.down = ptrs.size > 0 && ctx.state.dragMoved <= 4;
    CL_PTR.clickPulse = Math.max(0, (CL_PTR.clickPulse || 0) - dt * 1.55);
    const active = cloudMesh.visible && MOUSE.in && MOUSE.x >= 0 && P.pointerMode !== 'off' && (CL_PTR.down || CL_PTR.clickPulse > 0.01);
    let hitValid = false;
    if (active) {
      const res = raycastCloudAt(MOUSE.x, MOUSE.y);
      if (res) {
        const kC = 1 - Math.exp(-dt * 18);
        CL_PTR.p.lerp(res.hit, CL_PTR.on ? kC : 1);
        hitValid = true;
      }
    }
    CL_PTR.on = hitValid;
    CL_PTR.mx = MOUSE.x; CL_PTR.my = MOUSE.y;
    CL_PTR.idle = hitValid ? 0 : 4;
    const pulseW = CL_PTR.clickPulse > 0.01 ? Math.pow(CL_PTR.clickPulse, 0.72) * 1.12 : 0;
    const hoverW = (hitValid && CL_PTR.down) ? 1.06 : 0;
    const tgtW = Math.max(hoverW, pulseW);
    if (!hitValid && pulseW > 0.01) CL_PTR.p.copy(CL_PTR.clickP);
    CL_PTR.w += (tgtW - CL_PTR.w) * Math.min(1, dt * (tgtW > CL_PTR.w ? 14 : 6.5));
    if (CL_PTR.w < 0.002 && tgtW === 0) CL_PTR.w = 0;
    if (hitValid && P.trailLife > 0 && CL_PTR.p.distanceTo(CL_PTR.last) > 10) {
      const st = CL_PTR.stamps[CL_PTR.si = (CL_PTR.si + 1) % 8];
      st.p.copy(CL_PTR.p);
      st.w = CL_PTR.w;
      CL_PTR.last.copy(CL_PTR.p);
    }
    const decay = dt / Math.max(P.trailLife, 0.05) * 0.6;
    for (let k = 0; k < 8; k++) {
      const st = CL_PTR.stamps[k];
      st.w = Math.max(0, st.w - decay);
      cloudU.uClTrail.value[k].set(st.p.x, st.p.y, st.p.z, P.trailLife > 0 ? st.w : 0);
    }
    U.uClPtr.value.set(CL_PTR.p.x, CL_PTR.p.y, CL_PTR.p.z, CL_PTR.w);
    /* Radius carve di ruang dunia untuk cloudShade & godrays (tersinkron ramping dengan pointerSize 4.5!) */
    U.uClPtrRad.value = (0.80 + P.pointerSize * 0.60 * CL_PTR.w) * 7.6;
  }

  // sapuan angin kursor (pohon, rumput, air, pita angin pendek)
  stepSweep(dt, t, vh, z);
  // Audio engine owns its own frame-rate-independent ~28 Hz spatial control & ~6.5 Hz environment scan schedulers
  ctx.audio?.step?.(dt, t);
  pm('birds/flags/wind/clouds/mouse');
  // hover
  if ((MOUSE.dirty || ctx.state.candN > 0) && ptrs.size === 0 && ctx.state.frame % 2 === 0) { MOUSE.dirty = resolveHover(); }
  const active = ctx.state.pinnedF >= 0 ? ctx.state.pinnedF : ctx.state.hoverF; U.uHoverId.value = active; U.uHoverAmt.value = 0; U.uHoverAmt2.value = 0;
  setOutline(active); stepOutline(dt);
  U.uSrcMode.value += (ctx.state.SRC_GOAL - U.uSrcMode.value) * Math.min(1, dt * 6); GRADE.uniforms.uNight.value = U.uNight.value; GRADE.uniforms.uHour.value = U.uHour.value; GRADE.uniforms.uWet.value = U.uWet.value;
  /* Bloom threshold/strength owned by sky-weather.js; only guard GRADE uBloomStr against debug-disabled bloom so stale tBloom never leaks. */
  if (bloom && (!bloom.enabled || bloom.supported === false)) GRADE.uniforms.uBloomStr.value = 0.0;
  animeWorld.update({
    t, dt, CEL, cam: ctx.state.cam, ortho, D, CAM, z, pProj, viewH,
    warm: GRADE.uniforms.uWarm.value, dpr: CFG.dpr, innerHeight: vpH
  });
  /* TRUE INDEPENDENT DUAL-WORLD SWAP: World A (Realism PBR) <-> World B (Independent Non-PBR Illustration Engine!) */
  {
    const inCel = CEL.cur > 0.35;
    applyWorldModeVisibility(inCel, false);
    if (ctx.LAMP_CONE_GROUP) {
      const lampOn = !inCel && !CFG.mobileUltra && (_lampConeWasVis ? z >= 1.05 : z >= 1.20) && (ENV.hour >= 17.50 || ENV.hour <= 6.05 || (ENV.rainT || 0) > 0.55 || (U.uStormDark?.value || 0) > 0.16);
      _lampConeWasVis = lampOn;
      ctx.LAMP_CONE_GROUP.visible = lampOn;
    }
    const tMs = ctx.TRAIN_MESHES || ctx.TRAINS?.meshes || [];
    for (let i = 0; i < tMs.length; i++) tMs[i].visible = !inCel && tMs[i].count > 0;
    cloudMesh.visible = !inCel && cloudU.uOpacity.value > 0.004;
    cloudVeilMesh.visible = !inCel && cloudVeilU.uVeilK.value > 0.02;
    cloudOvlPass.enabled = cloudMesh.visible || cloudVeilMesh.visible || contrailMesh.visible || rain.visible || boltMesh.visible || flashBeam.visible;
    if (!cloudOvlPass.enabled && GRADE?.uniforms?.uFuseCloud) GRADE.uniforms.uFuseCloud.value = 0;
    if (ctx.steamMesh) ctx.steamMesh.visible = !inCel && U.uSteam.value > 0.015;
    const wbArchSt = worldBArch.update({ active: inCel, z, camX: CAM.cur.x, camZ: CAM.cur.z });
    const wbCelSt = celWorldGeo.update({ active: inCel, dt, t, z, camX: CAM.cur.x, camZ: CAM.cur.z, camYaw: CAM.cur.yaw });
    if (wbArchSt > 0 || wbCelSt) {
      ctx.state._staticVisDirty = true;
      ctx.shadowRegistry?.markDirty?.();
      if (wbArchSt === 2 || (wbArchSt === 1 && (ctx.state.frame % 12) === 0)) SH.needStatic = true;
    }
    /* Otomatis lepas VRAM World-B setelah 45 detik wall-clock idle penuh di Realism (tidak tergantung clamped sim dt!) */
    if (CEL.on || CEL.loading || CEL.cur > 0.001) {
      _wbIdleStartMs = 0;
    } else if (ctx.worldB && CEL.cur < 0.001 && CEL.wipe === 0) {
      const wallNow = performance.now();
      if (!_wbIdleStartMs) _wbIdleStartMs = wallNow;
      if ((wallNow - _wbIdleStartMs) >= 45000) {
        _wbIdleStartMs = 0;
        ctx.disposeWorldB?.();
        ctx.shadowRegistry?.markDirty?.();
        SH.needStatic = true;
      }
    }
  }
  /* Fit shadow cascade + whole-city bake + static/dynamic cache AFTER all LOD/visibility/sim updates and BEFORE TAA Halton jitter! */
  if (!ctx.state.__warming && ctx.mobileBldgStreamer && (ctx.state._frameStreamBudgetMs ?? 1) > 0.25) {
    const _mb0 = performance.now();
    ctx.mobileBldgStreamer.update(CAM.cur.x, CAM.cur.z, CAM.cur.zoom, ctx.state.frame);
    if (typeof ctx.state._frameStreamBudgetMs === 'number') {
      ctx.state._frameStreamBudgetMs = Math.max(0, ctx.state._frameStreamBudgetMs - (performance.now() - _mb0));
    }
  }
  if (!ctx.state.__warming && ctx.streetStreamer) {
    ctx.streetStreamer.update(CAM.cur.x, CAM.cur.z, ppmNow, ctx.state.frame, ctx.state.cam);
  }
  if (!ctx.state.__warming && ctx.tileStream?.pendingCount && !ctx.coldStore?.hasPackPressure?.()) {
    const _remB = typeof ctx.state._frameStreamBudgetMs === 'number' ? ctx.state._frameStreamBudgetMs : 1.5;
    const _pumpBudget = Math.min(_remB, AQ.cpuLvl >= 2 ? 0.6 : AQ.cpuLvl >= 1 ? 1.1 : 1.6);
    if (_pumpBudget >= 0.35) {
      const _tp0 = performance.now();
      const _pumped = ctx.tileStream.pump(CAM.cur.x, CAM.cur.z, _pumpBudget);
      if (typeof ctx.state._frameStreamBudgetMs === 'number') {
        ctx.state._frameStreamBudgetMs = Math.max(0, ctx.state._frameStreamBudgetMs - (performance.now() - _tp0));
      }
      if (_pumped > 0) ctx.shadowRegistry?.syncNewRealBldg?.();
    }
  }
  if (!ctx.state.hydrationDone) ctx.giantSplitter?.run(2.5);
  else if (ctx.giantSplitter?.pendingCount > 0 && !_camMovingNow && (performance.now() - _tWork0) < 7) ctx.giantSplitter.run(2.0);
  ctx.coldStore?.update(ctx.state.frame);
  const ghostSourcesChanged = ctx.syncDisasterGhostSources?.(ctx.state._staticVisDirty);
  if (!ctx.state.__warming && ctx.pumpShaderWarmup) ctx.pumpShaderWarmup(performance.now() - _tWork0);
  if (!ctx.state.__warming && ctx.state.hydrationDone && !_camMovingNow && (performance.now() - _tWork0) < 7) {
    _pumpOverviewPreupload();
  }
  fitShadow(L);
  renderCityShadow(L, !!SH.needStatic);
  shadowFrame();
  renderSunShadow();
  { const SL = SH.A || sun;
    if (SL.shadow.map && (SH.refreshed || !U.uShadowTex.value)) {
      SL.updateMatrixWorld(); SL.target.updateMatrixWorld(); SL.shadow.updateMatrices(SL);
      U.uShadowTex.value = SL.shadow.map.texture; U.uShadowMat.value.copy(SL.shadow.matrix);
      U.uShadowTexel.value = 1 / Math.max(1024, CFG.shadow);
      /* Scale normal bias with baked shadow texel size up to 1.65m so wide overview (3.3m/texel) stays free of roof/facade shadow acne! */
      U.uShadowNrmBias.value = Math.min(1.65, Math.max(0.14, ((SH.fit ? SH.fit.S : SH.SA) / Math.max(1024, CFG.shadow)) * 0.52));
    } }
  pm('shadowfit');
  // [INTERACTIVE WORLD-SPACE SCHEIMPFLUG TILT-SHIFT & OPTICAL FOCUS CONTROLLER]
  focus.clickPulse = Math.max(0, (focus.clickPulse || 0) - dt * 1.8);
  if (focus.lockTimer > 0 && ctx.state.pinnedF < 0) {
    focus.lockTimer -= dt;
    if (focus.lockTimer <= 0) { focus.lockTimer = 0; focus.lockF = -1; focus.lockWorld = null; focus.lockY = null; }
  }
  /* Track airborne commercial jets & patrol helicopters in 3D world space into uAirKeep[4] so zooming in on aircraft
     keeps them 100% razor-sharp WITHOUT ever hijacking uFocusPos off the city below! */
  const airKeepArr = GRADE.uniforms.uAirKeep?.value;
  let airKeepCount = 0;
  if (airKeepArr) {
    for (let ai = 0; ai < 4; ai++) airKeepArr[ai].set(0, 0, 0, 0);
    const camNow = ctx.state.cam;
    const camP = camNow.position;
    const fwdX = -U.uCamBack.value.x, fwdY = -U.uCamBack.value.y, fwdZ = -U.uCamBack.value.z;
    const considerAir = (ax, ay, az, keepR) => {
      /* Must be genuinely in front of the camera plane (works identically for Ortho & Reversed-Z Perspective!) */
      if ((ax - camP.x) * fwdX + (ay - camP.y) * fwdY + (az - camP.z) * fwdZ <= 1.0) return;
      _tgtV.set(ax, ay, az).project(camNow);
      if (Math.abs(_tgtV.x) > 1.28 || Math.abs(_tgtV.y) > 1.28) return;
      const ndcD = Math.hypot(_tgtV.x, _tgtV.y);
      if (airKeepCount < 4) {
        airKeepArr[airKeepCount++].set(ax, ay, az, keepR);
      } else {
        let worst = -1, worstD = ndcD;
        for (let si = 0; si < 4; si++) {
          const s = airKeepArr[si];
          _tgtV.set(s.x, s.y, s.z).project(camNow);
          const sd = Math.hypot(_tgtV.x, _tgtV.y);
          if (sd > worstD) { worstD = sd; worst = si; }
        }
        if (worst >= 0) airKeepArr[worst].set(ax, ay, az, keepR);
      }
    };
    if (AIR_JETS) for (let ji = 0; ji < AIR_JETS.length; ji++) {
      const j = AIR_JETS[ji];
      if ((j.visFade ?? j.fade ?? 1) > 0.04) considerAir(j.x, j.yCur ?? j.y, j.z, 62.0);
    }
    if (AIR_HELIS) for (let hi = 0; hi < AIR_HELIS.length; hi++) {
      const h = AIR_HELIS[hi];
      if (Number.isFinite(h.x) && Number.isFinite(h.z)) considerAir(h.x, h.yCur ?? h.y, h.z, 26.0);
    }
  }
  const focusF = active >= 0 ? active : ctx.state.rawHoverF;
  const fk = focusF >= 0 ? FT[focusF].kind : '';
  const hasWorldPin = ctx.state.pinnedF >= 0 || focus.lockF >= 0 || !!focus.lockWorld;
  const hasLock = hasWorldPin || focus.lockY !== null;
  const spanFocus = Math.max(45, viewH(z));
  const camGroundY = ctx.getGroundY ? ctx.getGroundY(CAM.cur.x, CAM.cur.z) : 0;
  _focusCamC.set(CAM.cur.x, camGroundY + 12, CAM.cur.z);
  let fxW = _focusCamC.x, fyW = _focusCamC.y, fzW = _focusCamC.z;
  const isDraggingFocus = !!(ptrs && ptrs.size > 0);
  if (ctx.state.pinnedF >= 0) {
    const F = FT[ctx.state.pinnedF], [, sy] = project(F.c[0], F.top * 0.45, F.c[1]);
    focus.goal = _clampFocus(1 - sy / vpH);
    fxW = F.c[0]; fyW = F.top * 0.42; fzW = F.c[1];
  } else if (focus.lockF >= 0) {
    const F = FT[focus.lockF], [, sy] = project(F.c[0], F.top * 0.45, F.c[1]);
    focus.goal = _clampFocus(1 - sy / vpH);
    fxW = F.c[0]; fyW = F.top * 0.42; fzW = F.c[1];
  } else if (focus.lockWorld) {
    const [, sy] = project(focus.lockWorld.x, focus.lockWorld.y || 0, focus.lockWorld.z);
    focus.goal = _clampFocus(1 - sy / vpH);
    fxW = focus.lockWorld.x; fyW = focus.lockWorld.y || 0; fzW = focus.lockWorld.z;
  } else if (focus.lockY !== null) {
    focus.goal = _clampFocus(focus.lockY);
    const hitY = groundAt(vpW * 0.5, (1 - focus.goal) * vpH, _focusHitV);
    if (hitY) { fxW = hitY.x; fyW = hitY.y + 6; fzW = hitY.z; }
  } else if (!isDraggingFocus && !_camMovingNow && focusF >= 0 && (fk === 'b' || fk === 'm' || fk === 'hi' || fk === 'l')) {
    const F = FT[focusF], [, sy] = project(F.c[0], F.top * 0.45, F.c[1]);
    focus.goal = _clampFocus(1 - sy / vpH);
    fxW = F.c[0]; fyW = F.top * 0.42; fzW = F.c[1];
  } else if (!isDraggingFocus && MOUSE.in && MOUSE.type !== 'touch' && MOUSE.x >= 0 && MOUSE.y >= 0) {
    /* Authoritative per-frame analytical cursor raycast against current clean camera -> ZERO 15Hz updateHUD staircase, ZERO 2.5s stepSweep freeze, ZERO y=6/y=0 plane jump! */
    focus.goal = _clampFocus(1 - MOUSE.y / vpH);
    const hitM = groundAt(MOUSE.x, MOUSE.y, _focusHitV);
    if (hitM && Number.isFinite(hitM.x) && Number.isFinite(hitM.z)) {
      fxW = hitM.x; fyW = hitM.y + 6; fzW = hitM.z;
    }
  } else {
    focus.goal = 0.5;
  }
  /* Soft asymptotic radial bound (tanh) prevents abrupt perspective horizon circle cliffs while keeping focus inside the viewport! */
  if (ctx.state.pinnedF < 0) {
    const dxL = fxW - _focusCamC.x, dzL = fzW - _focusCamC.z;
    const dLock = Math.hypot(dxL, dzL);
    const maxLockD = spanFocus * 0.90;
    if (dLock > 1e-3 && maxLockD > 1e-3) {
      const softD = maxLockD * Math.tanh(dLock / maxLockD);
      const kSoft = softD / dLock;
      fxW = _focusCamC.x + dxL * kSoft;
      fzW = _focusCamC.z + dzL * kSoft;
    }
  }
  if (!Number.isFinite(focus.cur)) focus.cur = 0.5;
  const focusSpd = focus.clickPulse > 0.05 ? 10.5 : 7.5;
  const fAlpha = REDUCED ? 1 : 1 - Math.exp(-focusSpd * dt);
  focus.cur += (focus.goal - focus.cur) * fAlpha;
  focus.worldGoal.set(fxW, fyW, fzW);
  if (hasWorldPin) {
    if (!focus.worldReady || !Number.isFinite(focus.worldCur.x)) {
      focus.worldCur.copy(focus.worldGoal);
      focus.worldReady = true;
    } else {
      focus.worldCur.lerp(focus.worldGoal, fAlpha);
    }
    _focusRelCur.copy(focus.worldCur).sub(_focusCamC);
    _focusRelReady = true;
  } else {
    /* Camera-coupled relative focus damping: focus moves in exact 1:1 lockstep with camera pan/zoom (0.00m pan lag & zero breathing!) while cursor pull stays cinema-smooth! */
    _focusRelGoal.copy(focus.worldGoal).sub(_focusCamC);
    if (!_focusRelReady || !focus.worldReady || !Number.isFinite(_focusRelCur.x)) {
      _focusRelCur.copy(_focusRelGoal);
      _focusRelReady = true;
      focus.worldReady = true;
    } else {
      _focusRelCur.lerp(_focusRelGoal, fAlpha);
    }
    focus.worldCur.copy(_focusCamC).add(_focusRelCur);
  }
  /* Scheimpflug tilted focal plane normal: horizontal forward away from camera + gentle upward wedge tilt
     so focused skyscrapers remain razor-sharp from ground floor to helipad while FG & BG cream out smoothly! */
  const cb = U.uCamBack.value;
  let fnx = -cb.x, fnz = -cb.z;
  const fnLen = Math.hypot(fnx, fnz);
  if (fnLen > 1e-4) { fnx /= fnLen; fnz /= fnLen; } else { fnx = 0; fnz = -1; }
  const fny = THREE.MathUtils.lerp(0.04, 0.16, pProj);
  const fnNorm = 1 / Math.hypot(fnx, fny, fnz);
  /* Diorama zooms: smooth ramp to 0 across z=0.56..0.84 -> ZERO 1-frame Bokeh pop! */
  const farEase = THREE.MathUtils.smoothstep(z, 0.56, 0.84);
  const str = THREE.MathUtils.clamp(THREE.MathUtils.mapLinear(z, 0.75, 3.6, 1.0, 0.22), 0.22, 1.0) * farEase * THREE.MathUtils.lerp(1.0, 0.78, pProj) * (1.0 - U.uCel.value * 0.85);
  const bandGoal = Math.max(0.13, CFG.tilt.band + (hasLock || focusF >= 0 || (MOUSE.in && MOUSE.type !== 'touch') ? 0 : 0.045) + (1.0 - farEase) * 0.12 - focus.clickPulse * 0.025);
  const bandAlpha = REDUCED ? 1 : 1 - Math.exp(-8.5 * dt);
  if (!Number.isFinite(_focusBandCur)) _focusBandCur = bandGoal;
  else _focusBandCur += (bandGoal - _focusBandCur) * bandAlpha;
  const bandCur = _focusBandCur;
  const scrimVal = (1.0 - U.uCel.value * 0.5) * THREE.MathUtils.smoothstep(z, 0.56, 0.74);
  if (GRADE.uniforms.uFocus) GRADE.uniforms.uFocus.value = focus.cur;
  if (GRADE.uniforms.uFocusPos) GRADE.uniforms.uFocusPos.value.copy(focus.worldCur);
  if (GRADE.uniforms.uFocusNorm) GRADE.uniforms.uFocusNorm.value.set(fnx * fnNorm, fny * fnNorm, fnz * fnNorm);
  if (GRADE.uniforms.uFocusSpan) GRADE.uniforms.uFocusSpan.value = spanFocus;
  if (GRADE.uniforms.uBand) GRADE.uniforms.uBand.value = bandCur;
  if (GRADE.uniforms.uPersp) GRADE.uniforms.uPersp.value = pProj;
  if (GRADE.uniforms.uStr) GRADE.uniforms.uStr.value = str;
  if (GRADE.uniforms.uScrim) GRADE.uniforms.uScrim.value = scrimVal;
  for (let ti = 0; ti < TILTS.length; ti++) {
    const p = TILTS[ti];
    if (!p?.uniforms) continue;
    if (p.uniforms.uFocus) p.uniforms.uFocus.value = focus.cur;
    if (p.uniforms.uStr) p.uniforms.uStr.value = str;
    if (p.uniforms.uScrim) p.uniforms.uScrim.value = scrimVal;
    if (p.uniforms.uBand) p.uniforms.uBand.value = bandCur;
    if ('enabled' in p && p.uBokehOn) {
      const bokehOn = !CFG.fastMobile && (str >= 0.01 || scrimVal >= 0.01);
      const bokehLiteOn = CFG.bokehMode === 'lite' && !CFG.mobileUltra && (str >= 0.01 || scrimVal >= 0.01);
      const bokehActive = (bokehOn || bokehLiteOn) && !ctx.state._archBypassVol;
      p.enabled = bokehActive;
      if (!bokehActive) p.uBokehOn.value = 0;
    }
  }
  if (ctx.state.tipF >= 0) {
    const tipW = ctx.state.tipW || 280, tipH = ctx.state.tipH || 180;
    let tx, ty;
    if (vpW <= 640) {
      /* On narrow mobile portrait screens, anchor tooltip cleanly centered near top below header so it never overlaps fingers or bottom dock! */
      tx = Math.max(12, (vpW - tipW) * 0.5);
      ty = Math.max(76, Math.min(92, vpH - tipH - 84));
    } else {
      if (ctx.state.tipF === ctx.state.pinnedF) { const F = FT[ctx.state.tipF], [ax, ay] = project(F.c[0], F.top, F.c[1]); tx = ax + 18; ty = ay - 20; } else { tx = MOUSE.x + 18; ty = MOUSE.y + 16; }
      tx = Math.max(12, Math.min(tx, vpW - tipW - 12)); ty = Math.max(110, Math.min(ty, vpH - tipH - 12));
    }
    const tipA = REDUCED ? 1 : 1 - Math.exp(-18 * dt);
    ctx.state.tipPos[0] += (tx - ctx.state.tipPos[0]) * tipA; ctx.state.tipPos[1] += (ty - ctx.state.tipPos[1]) * tipA; tipwrap.style.transform = `translate(${ctx.state.tipPos[0].toFixed(1)}px,${ctx.state.tipPos[1].toFixed(1)}px)`; }
  pm('hover/outline/focus'); updateLabels(); if (ctx.state.frame % 4 === 1) updateHUD();
  const _miniDistLim = (ptrs && ptrs.size > 0) ? 45 : 15;
  if (ctx.state.frame % 12 === 5 || Math.hypot(CAM.cur.x - _lastMiniX, CAM.cur.z - _lastMiniZ) > _miniDistLim) {
    _lastMiniX = CAM.cur.x; _lastMiniZ = CAM.cur.z; drawMini();
  }
  pm('labels/hud/mini');
  /* Hybrid MSAA 2x + Depth-Validated TAA:
     - When hardware MSAA >= 2, skip Halton projection jitter so sceneDepthTex stays 100% pixel-aligned across SSCS/Vol/Clouds/Bokeh/GRADE!
     - When msaa === 0, convergent subpixel Halton jitter settles cleanly to 0 at rest (stillF >= 10). */
  { const useT = JIT.on && !CFG.fastMobile; taa.enabled = useT;
    if (GRADE.uniforms.uFxaaOn) GRADE.uniforms.uFxaaOn.value = useT ? 0.0 : 1.0;
    JIT.projClean.copy(ctx.state.cam.projectionMatrix);
    JIT.invProjClean.copy(ctx.state.cam.projectionMatrixInverse);
    if (useT) { ctx.state.cam.updateMatrixWorld(); JIT.vp.multiplyMatrices(ctx.state.cam.projectionMatrix, ctx.state.cam.matrixWorldInverse);
      if (volPass.unjitteredVP) volPass.unjitteredVP.copy(JIT.vp);
      if (JIT.had && Math.abs(JIT.vp.determinant()) > 1e-12) { taa.res.uniforms.uRe.value.multiplyMatrices(JIT.vpPrev, _invVP.copy(JIT.vp).invert()); const tp = _v4.set(CAM.cur.x, 0, CAM.cur.z, 1).applyMatrix4(JIT.vp); taa.res.uniforms.uZ.value = Math.abs(tp.w) > 1e-6 ? tp.z / tp.w : 0; } else taa.valid = false;
      const pAnim = Math.abs(CAM.projLin - CAM.goal.proj) > 1e-4;
      const rot = Math.abs(CAM.cur.yaw - JIT.yaw) > 2e-4;
      const dzmC = Math.abs(CAM.cur.zoom - (JIT._pzm ?? CAM.cur.zoom));
      if (historyCut(JIT, CAM.cur, inCelPre, _inLod2Overview, viewH(z))) {
        taa.valid = false;
        JIT.stillF = 0;
      }
      const panMov = (ctx.state.cam === persp || U.uVolOn.value > 0.5) && (Math.abs(CAM.vel.x) > 0.6 || Math.abs(CAM.vel.z) > 0.6);
      const zVelK = rot || pAnim ? 0 : THREE.MathUtils.clamp(Math.max(Math.abs(CAM.vel.lz) * 14.0, dzmC * 12.0), 0, 1);
      const needTaaDepth = !BENCH.noDepth;
      taa.res.uniforms.tDepth.value = sceneDepthTex; taa.res.uniforms.uDepthOn.value = needTaaDepth ? 1 : 0;
      taa.res.uniforms.uZoomVel.value = zVelK;
      const lodBoost = (taa._lodBoostFrames || 0) > 0 ? (taa._lodBoostFrames--, 0.45) : 0;
      taa.res.uniforms.uA.value = Math.max(lodBoost, pAnim ? 0.55 : rot ? 0.26 : (zVelK > 0.15 ? 0.16 : panMov ? 0.16 : (JIT.stillF >= 6 ? 0.08 : 0.14)));
      taa.out.uniforms.uK.value = 0.0; JIT.yaw = CAM.cur.yaw; JIT.vpPrev.copy(JIT.vp); JIT.had = true;
      const settleK = 1.0 - THREE.MathUtils.smoothstep(JIT.stillF, 3, 10);
      const k = (JIT.k++ % 8) + 1;
      const jScale = (CFG.projectionJitter && CFG.msaa < 2) ? ((0.64 - 0.14 * zVelK) * settleK) : 0.0;
      const jx = (halton(k, 2) - 0.5) * jScale, jy = (halton(k, 3) - 0.5) * jScale, e = ctx.state.cam.projectionMatrix.elements;
      renderer.getDrawingBufferSize(_drawBufSz);
      const jw = Number.isFinite(_drawBufSz.x) && _drawBufSz.x > 0 ? _drawBufSz.x : vpW;
      const jh = Number.isFinite(_drawBufSz.y) && _drawBufSz.y > 0 ? _drawBufSz.y : vpH;
      if (jScale > 0.001) {
        if (ctx.state.cam.isOrthographicCamera) { e[12] += 2 * jx / jw; e[13] += 2 * jy / jh; }
        else { e[8] -= 2 * jx / jw; e[9] -= 2 * jy / jh; }
        ctx.state.cam.projectionMatrixInverse.copy(ctx.state.cam.projectionMatrix).invert();
        taa.res.uniforms.uJitterUv.value.set(jx / jw, jy / jh);
      } else {
        taa.res.uniforms.uJitterUv.value.set(0, 0);
      }
      aoCam.projectionMatrix.copy(ctx.state.cam.projectionMatrix); aoCam.projectionMatrixInverse.copy(ctx.state.cam.projectionMatrixInverse); }
    else { JIT.had = false; if (volPass.unjitteredVP) volPass.unjitteredVP.multiplyMatrices(ctx.state.cam.projectionMatrix, ctx.state.cam.matrixWorldInverse); } }
  if (!ctx.state.__warming) __liveF++;
  {
    /* GTAO enabled + smooth zoom ramp (1.15..1.55) owned solely by stepFX(); smooth SSCS ramp (1.04..1.42) eliminates binary contact-shadow pop! */
    const gtaoActive = Boolean(gtao?.enabled);
    const sscsZoomK = THREE.MathUtils.smoothstep(z, 1.04, 1.42);
    const sscsWant = (AQ.lvl < 2 && GPU.tier > 0 && U.uCel.value < 0.99 && !CFG.fastMobile && (ctx.state.__warming || __liveF > 3)) ? sscsZoomK : 0;
    _sscsSmooth += (sscsWant - _sscsSmooth) * (REDUCED || ctx.state.__warming ? 1 : (1 - Math.exp(-8 * dt)));
    if (_sscsSmooth < 0.004) _sscsSmooth = 0;
    const sscsDetail = _sscsSmooth > 0.004;
    _sscsWasOn = sscsDetail;
    sscsPass.enabled = sscsDetail || gtaoActive;
    if (CEL_PASS) CEL_PASS.enabled = CEL.cur > 0.002 || CEL.wipe > 0.001;
    if (sscsPass.enabled) {
      sscsPass.uniforms.uSscsOn.value = sscsDetail ? _sscsSmooth : 0;
      sscsPass.uniforms.uGtaoInt.value = gtaoActive ? gtao.blendIntensity : 0;
      if (gtaoActive && sscsPass.uniforms.tGtao) sscsPass.uniforms.tGtao.value = gtao.pdRenderTarget.texture;
      const sDir = sun.userData.dir || U.uSunDir.value;
      sscsPass.uniforms.uSunView.value.copy(sDir).transformDirection(ctx.state.cam.matrixWorldInverse).normalize();
      sscsPass.uniforms.uProj.value.copy(ctx.state.cam.projectionMatrix);
      sscsPass.uniforms.uInvProj.value.copy(ctx.state.cam.projectionMatrixInverse);
      sscsPass.uniforms.uCamWorld.value.copy(ctx.state.cam.matrixWorld);
    }
    if (U.uVolOn.value >= 0.5) {
      volPass.rayMat.uniforms.uInvProj.value.copy((JIT.on && !CFG.fastMobile && JIT.invProjClean) ? JIT.invProjClean : ctx.state.cam.projectionMatrixInverse);
      volPass.rayMat.uniforms.uCamWorld.value.copy(ctx.state.cam.matrixWorld);
      volPass.rayMat.uniforms.uCamPos.value.copy(ctx.state.cam.position);
      volPass.rayMat.uniforms.uIsOrtho.value = ctx.state.cam.isOrthographicCamera ? 1 : 0;
    }
    /* Post-TAA GRADE always receives unjittered invProjClean for world-anchored heat haze */
    GRADE.uniforms.uInvProj.value.copy((JIT.on && !CFG.fastMobile && JIT.invProjClean) ? JIT.invProjClean : ctx.state.cam.projectionMatrixInverse);
    GRADE.uniforms.uCamWorldG.value.copy(ctx.state.cam.matrixWorld);
    if (gtao) {
      gtao.syncActiveMemory?.(gtaoActive);
      if (gtaoActive) {
        const aoRad = THREE.MathUtils.clamp(viewH(z) * 0.028, 2.6, 12.5);
        gtao.gtaoMaterial.uniforms.radius.value = aoRad;
        gtao.gtaoMaterial.uniforms.thickness.value = aoRad * 0.92;
        gtao.gtaoMaterial.uniforms.tDepth.value = sceneDepthTex;
        gtao.pdMaterial.uniforms.tDepth.value = sceneDepthTex;
      }
    }
  }
  pm('taa');
  renderDynShadow(ghostSourcesChanged);
  pm('dynsh');
  const _gpuTimed = !ctx.state.__warming && !PROF && gpuTimerBegin?.('post');
  const _archDbg = ctx.state._archDebugMat || null;
  if (_archDbg) scene.overrideMaterial = _archDbg;
  try {
    composer.render();
    if (!ctx.state.__warming) {
      ctx.renderHudLiquid?.();
      ctx.renderHudCurve?.();
    }
  } finally {
    if (_archDbg) scene.overrideMaterial = null;
    if (_gpuTimed) gpuTimerEnd?.();
    shadowFrameEnd();
  }
  if (BENCH.cap) BENCH.cap(); pm('composer');
  const _submittedAt = performance.now();
  const _workMs = _submittedAt - _tWork0;
  if (!ctx.state.__warming) ctx.onBenchFrame?.(_submittedAt);
  if (_workSamples.length < 32) _workSamples.push(_workMs);
  stepAQ(_workMs);
  const _frameMs = ctx.state.__warming ? 0 : cadence.record(_submittedAt);
  if (_frameMs > 0) {
    const _curFps = Math.round(1000 / _frameMs);
    if ($('#fps')) $('#fps').textContent = _curFps; /* fps nyata dari performance.now; dt simulasi di-clamp */ if ($('#sv')) $('#sv').textContent = nv.toLocaleString('id-ID'); const _rtS = ctx.getRtSummary ? ctx.getRtSummary() : null; const _bS = ctx.mobileBldgStreamer?.getStats?.() || null; const _heapMB = performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null; document.documentElement.dataset.perf = JSON.stringify({ fps: _curFps, frameMs: +_frameMs.toFixed(1), cpuMs: +AQ.cpuMs.toFixed(1), gpuMs: +AQ.gpuMs.toFixed(1), shadowMs: +AQ.shadowGpuMs.toFixed(1), postMs: +AQ.postGpuMs.toFixed(1), aqLvl: AQ.lvl, cpuLvl: AQ.cpuLvl, dpr: CFG.dpr, mobileLite: !!CFG.mobileLite, mobileUltra: !!CFG.mobileUltra, mobileShader: !!CFG.mobileShader, revZ: !!REV_Z, rtCount: _rtS?.rtCount ?? null, rtMB: _rtS?.totalRtMB ?? null, bldgStream: _bS, heapMB: _heapMB, calls: ctx.renderPass?.lastCalls ?? renderer.info.render.calls, tris: ctx.renderPass?.lastTris ?? renderer.info.render.triangles, tex: renderer.info.memory.textures, geo: renderer.info.memory.geometries, progs: renderer.info.programs?.length || 0, veh: nv, stage1Trees: window.__stage1TreesFlushed || null, hydratedMs: window.__bootProfile?.hydratedMs || null, totalMs: window.__bootProfile?.totalMs || null });
  }
}

const __fl0 = performance.now();
ctx.state.__warming = false; let __liveF = 0;
loaderSet('Menyiapkan pencahayaan, atmosfer & bayangan…', 0.94); await tick0();
if (/gray/.test(location.search)) toggleGray(true);
/* Lazy Architectural Inspection Modes (`?archDebug=clay|wire|mat|xray|normals|section|audit`
   or `window.__setArchDebugMode(mode, opts)`): zero code parsed on normal boot. */
let _archDbgModPromise = null;
const _loadArchDbg = () => (_archDbgModPromise || (_archDbgModPromise = import('../ui/arch-debug-tools.js')));
window.__runGeoAudit = (bounds = null, opts = {}) => _loadArchDbg().then(m => m.runArchGeoAudit(ctx, bounds, opts));
window.__inspectGeoConflicts = (opts = {}) => _loadArchDbg().then(m => m.inspectGeoConflicts(ctx, opts));
window.__jumpToGeoConflict = (idx = 0) => _loadArchDbg().then(m => m.jumpToGeoConflict(ctx, idx));
window.__setArchDebugMode = (mode = 'lit', opts = null) => _loadArchDbg().then(m => m.setArchDebugMode(ctx, mode, opts));
window.__inspectTarget = (cx, cz, radius = 90, view = 'plan', opts = {}) => _loadArchDbg().then(m => m.inspectArchTarget(ctx, cx, cz, radius, view, opts));
window.__jaksimInspect = window.__setArchDebugMode;
{
  const _qs = new URLSearchParams(location.search);
  const _dbgMode = (_qs.get('archDebug') || _qs.get('inspect') || '').toLowerCase();
  const _dbgOpts = {
    hideTrees: _qs.get('hideTrees') === '1' || _qs.get('hideTrees') === 'true',
    axis: _qs.get('sectionAxis') || 'y',
    pos: _qs.has('sectionPos') ? parseFloat(_qs.get('sectionPos')) : (_qs.has('sectionY') ? parseFloat(_qs.get('sectionY')) : undefined),
  };
  if (/^(clay|wireframe|wire|mat|material|xray|normals|section|audit)$/.test(_dbgMode)) {
    window.__setArchDebugMode(_dbgMode, _dbgOpts);
  }
  const _it = _qs.get('inspectTarget');
  if (_it) {
    const _parts = _it.split(',');
    const _cx = parseFloat(_parts[0]), _cz = parseFloat(_parts[1]);
    const _rad = _parts[2] ? parseFloat(_parts[2]) : 90;
    const _view = _parts[3] || 'plan';
    if (Number.isFinite(_cx) && Number.isFinite(_cz)) {
      setTimeout(() => window.__inspectTarget(_cx, _cz, _rad, _view, _dbgMode ? { ..._dbgOpts, mode: _dbgMode } : _dbgOpts), 600);
    }
  }
}
resize(); updateSky(1); applyCamera(); updView(); fitShadow(sun.userData.dir); placeRim(); updateTreeLOD(true);
/* Lock the initial Monas boot viewport permanently revealed so Stage-1 ColdStore packs NEVER double-animate the starting area! */
{ const _bootR = Math.max(920, viewH(CAM.cur.zoom) * Math.max(1, Math.max(1, innerWidth) / Math.max(1, innerHeight)) * 0.85 + 360);
  ctx.buildField?.lockRevealedRadius(CAM.cur.x, CAM.cur.z, _bootR); }
freezeStaticMatrices();
const __prepMs = Math.round(performance.now() - __fl0);
/* [FAST COLD-BOOT] Pre-kompilasi HANYA material yang aktif di tampilan awal (tidak memaksa 400+ mesh tersembunyi/rain/LOD jauh),
   lalu beri 1 frame compositor breath agar ANGLE/Metal tidak pernah memblokir main thread! */
const __wt0 = performance.now();
let __preCompiled = 0;
try {
  /* The first frame used to block the page for seconds (measured 1.2 to 21 s) while the driver linked every program it
     needed. Compile exactly those programs here instead: one representative object per program variant visible in the
     opening view, against the real scene target (a program built for the canvas gets different tone-mapping and colour
     space and would be thrown away), in small batches. With KHR_parallel_shader_compile the wait is off the main
     thread; without it each batch still blocks, but the loader repaints between batches. Small batches also bound the
     shader-compiler memory spike that made the old whole-scene burst unsafe on phones. */
  const _shaderRepKey = (o, m) => {
    const ga = o.geometry?.attributes;
    if (!ga) return '';
    return [m.type, typeof m.customProgramCacheKey === 'function' ? m.customProgramCacheKey() : '', m.side, +!!m.transparent, +!!m.vertexColors, +!!ga.color, +!!ga.uv, +!!ga.tangent,
      +!!m.map, +!!m.normalMap, +!!m.emissiveMap, +!!m.roughnessMap, +!!m.metalnessMap, +!!m.alphaMap, +!!m.aoMap, +!!m.envMap, +(m.alphaTest > 0), +!!m.flatShading, +!!m.fog, +!!m.wireframe,
      +!!o.isInstancedMesh, +!!(o.isInstancedMesh && o.instanceColor), +!!o.receiveShadow, m.clippingPlanes ? m.clippingPlanes.length : 0, m.defines ? JSON.stringify(m.defines) : ''].join('|');
  };
  const _compiledReps = new Set();
  const _shaderWarmQueue = []; // { key, obj }
  const _shaderWarmQueued = new Set();
  let _shaderWarmInFlight = 0;

  /* Universal Non-Blocking Shader Warm-Up Queue:
     Scans ALL newly mounted scene meshes (including hidden LOD2 OVERVIEW_SKYLINE, treeFarRoot,
     bespoke archSolidPBR/archGlassPBR/chan3d/logo mats, & mobile shaders — ZERO 7-key whitelist!)
     and precompiles 1-2 unseen WebGL programs per frame via KHR_parallel_shader_compile (`compileAsync`)
     BEFORE regions or zoom LODs enter the frustum! */
  ctx.enqueueShaderWarmup = () => {
    if (!renderer.compileAsync) return 0;
    let added = 0;
    const walk = o => {
      if (!o || o.name === 'ArchGeoAuditOverlay' || o.name === 'celWorldRoot' || o.name === 'worldBRoot') return;
      // Disaster meshes are transient: a body or debris pool can dispose its
      // material before compileAsync polls it, and three's poll then throws
      // from a timer (outside the promise) as a page error.
      if (o.userData?.dyn || o.name.startsWith('disaster')) return;
      if ((o.isMesh || o.isPoints || o.isLine) && o.material && o.geometry && !(o.isInstancedMesh && o.count === 0)) {
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of ms) {
          if (!m) continue;
          const k = _shaderRepKey(o, m);
          if (k && !_compiledReps.has(k) && !_shaderWarmQueued.has(k)) {
            _shaderWarmQueued.add(k);
            _shaderWarmQueue.push({ key: k, obj: o });
            added++;
          }
        }
      }
      const ch = o.children;
      for (let i = 0; i < ch.length; i++) walk(ch[i]);
    };
    walk(scene);
    return added;
  };

  ctx.pumpShaderWarmup = (workSoFarMs = 0) => {
    if (!renderer.compileAsync || !_shaderWarmQueue.length || _shaderWarmInFlight >= 2) return;
    const moving = (JIT.stillF || 0) < 4;
    if (moving && (workSoFarMs > 6.5 || (ctx.state.frame & 1) === 1)) return;
    const cam = ctx.state.cam;
    const target = ctx.renderPass?.rt || null;
    const maxDispatch = (CFG.mobileLite || moving) ? 1 : 2;
    const prevRT = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    try {
      let dispatched = 0;
      while (_shaderWarmQueue.length > 0 && dispatched < maxDispatch && _shaderWarmInFlight < 2) {
        const item = _shaderWarmQueue.shift();
        if (!item || _compiledReps.has(item.key)) continue;
        const o = item.obj;
        if (!o || !o.geometry || !o.material) continue;
        _compiledReps.add(item.key);
        _shaderWarmInFlight++;
        dispatched++;
        const prevVis = o.visible;
        // Temporarily ensure compileAsync compiles hidden LOD2/treeFar/LMK_DETAIL objects cleanly!
        o.visible = true;
        Promise.resolve(renderer.compileAsync(o, cam, scene))
          .catch(() => {})
          .finally(() => { _shaderWarmInFlight = Math.max(0, _shaderWarmInFlight - 1); });
        o.visible = prevVis;
      }
    } finally {
      renderer.setRenderTarget(prevRT);
    }
  };

  ctx.precompileStage1Shaders = async () => {
    if (!renderer.compileAsync) return 0;
    const added = ctx.enqueueShaderWarmup();
    // Never force WebGL shader compilation while tab is hidden or before foreground GPU activation;
    // enqueueShaderWarmup() already queued all new Stage-1 materials for non-blocking foreground pump.
    if (document.hidden || !_gpuActivated || ctx.state.contextLost) return added;
    /* Also include lazy placeStreamer materials (`archSW`, `jktBrandSign`, `siteSurf`, `archC/M/W/P`) built in Stage 1! */
    const psPack = ctx._placeStreamerPrecompileFactory ? ctx._placeStreamerPrecompileFactory() : null;
    if (psPack) {
      const cam = ctx.state.cam;
      const target = ctx.renderPass?.rt || null;
      const prevRT = renderer.getRenderTarget();
      const jobs = [];
      renderer.setRenderTarget(target);
      try {
        for (const o of psPack.list) {
          const k = _shaderRepKey(o, o.material);
          if (k && !_compiledReps.has(k)) {
            _compiledReps.add(k);
            jobs.push(renderer.compileAsync(o, cam, scene));
          }
        }
      } finally {
        renderer.setRenderTarget(prevRT);
      }
      try { await Promise.all(jobs); } catch (_) {}
      psPack.dispose();
      ctx._placeStreamerPrecompileFactory = null;
    }
    return added;
  };

  /* Expose window.__dio before foreground GPU staging so background Stage-1 hydration & telemetry
     have full scene access regardless of document visibility. */
  window.__dio = { AIR_JETS, AIR_HELIS, jetGeo, jetLightGeo, CLOUDS, cloudU, cloudOvlPass, boltMesh, flashBeam, RAIN_CELLS, setWxMode: ctx.setWxMode, triggerStrike: ctx.triggerStrike, volPass, cloudVeilMesh, cloudVeilU, smaa, ribMesh, stepWind, WF, windBase, GAMBIR: ctx.state.GAMBIR, get TRAINS() { return ctx.TRAINS; }, get placeStreamer() { return ctx.placeStreamer; }, get buildField() { return ctx.buildField; }, get coldStore() { return ctx.coldStore; }, get worldStreamer() { return ctx.worldStreamer; }, get loaderPipeline() { return ctx.loaderPipeline; }, get SIGNALS() { return ctx.SIGNALS; }, get junctionController() { return ctx.junctionController; }, get apillRegistry() { return ctx.apillRegistry; }, get sigState() { return ctx.sigState; }, MODS, STOPS, WIND, dustMat, moteMat, dust, motes, gustAt, windAt, THREE, sun, fillL, rimL, hemi, taa, SH, bloom, GRADE, CEL, CELESTIAL, animeWorld, celWorldGeo, worldBArch, REAL_BLDG, OVERVIEW_SKYLINE, CEL_PASS, ANIME, setCel, toggleCel, CFG, CAM, ENV, FT, TREE_STATS, TGROUPS, AQ, GPU, applyQ, updateTreeLOD, toggleGray, MODB, groundAt, scene, composer, renderer, U, WORLD_ANCHORS: ctx.WORLD_ANCHORS, resources: ctx.resources, get VEH() { return ctx.VEH; }, get PEDS() { return ctx.PEDS; }, get EDGES() { return ctx.EDGES; }, getResourceInventory: ctx.getResourceInventory, get cam() { return ctx.state.cam; }, hov: () => ctx.state.hoverF, hovChanges: () => ctx.state.hovChanges, pin: re => { const fi = FT.findIndex(F => re.test(F.rec.n || '')); if (fi >= 0) { ctx.state.pinnedF = fi; ctx.state.tipF = -2; showTip(fi); } return fi; }, unpin,
    setRealTime: v => { ENV.realtime = !!v; if (v) { ctx.state.PLAY = false; $('#play')?.setAttribute('aria-pressed', 'false'); ENV.hour = getWibHour(); timeEl.value = ENV.hour; } },
    go: (lon, lat, z) => { const [x, zz] = toXZ(lon, lat); Object.assign(CAM.goal, { x, z: zz, zoom: z }); Object.assign(CAM.cur, { x, z: zz, zoom: z, yaw: CAM.goal.yaw }); for (const k in CAM.vel) CAM.vel[k] = 0; }, setProj, src: v => { ctx.state.SRC_GOAL = v; } };

  window.__dio.disaster = ctx.disaster;

  // Resumable foreground GPU staging state (pauses cleanly between compile batches if user switches tab mid-compile!)
  let _compileObjs = null;
  let _compileKeys = null;
  let _compileCursor = 0;
  let _compilePsPack = null;
  let _compileAccumMs = 0;
  let _revealed = false;

  const finishReveal = () => {
    if (_revealed) return;
    _revealed = true;
    const ld = $('#loader');
    if (LMAP.redraw && ctx.state.cam.isOrthographicCamera && !document.hidden) { try { LMAP.redraw(ctx.state.cam); } catch (e) {} }
    if (!REDUCED && !document.hidden) {
      try {
        const r0 = performance.now(), cx = CAM.cur.x, cz = CAM.cur.z, R1 = viewH(CAM.cur.zoom) * Math.max(1, Math.max(1, innerWidth) / Math.max(1, innerHeight)) * 0.8 + 320, hasI = 'intensity' in sun.shadow, shI = hasI ? sun.shadow.intensity : 1;
        ctx.buildField?.lockRevealedRadius(cx, cz, Math.max(920, R1 + 120));
        U.uRise.value.set(0, cx, cz, 260);
        const rise = () => {
          if (document.hidden) { U.uRise.value.x = 1e9; if (hasI) sun.shadow.intensity = shI; return; }
          const k = Math.min(1, (performance.now() - r0) / 900), e = 1 - Math.pow(1 - k, 3);
          U.uRise.value.x = e * R1;
          if (hasI) sun.shadow.intensity = shI * (0.25 + 0.75 * e);
          if (k < 1) requestAnimationFrame(rise);
          else { U.uRise.value.x = 1e9; if (hasI) sun.shadow.intensity = shI; }
        };
        requestAnimationFrame(rise);
      } catch (e) { U.uRise.value.x = 1e9; }
    } else {
      U.uRise.value.x = 1e9;
    }
    if (ld) { ld.classList.add('reveal'); setTimeout(() => { try { LMAP.dispose?.(); } catch (e) {} ld.remove(); }, REDUCED ? 0 : 900); }
    document.body.classList.add('hud-ready');
    ctx.revealHud?.();
    try { placeScrim(); } catch (e) {}
  };

  const runForegroundGpuActivation = async (expectedEpoch) => {
    const lp = ctx.loaderPipeline;
    if (lp?.isStale(expectedEpoch) || ctx.state.contextLost) return 'stale';
    if (document.hidden || lp?.frozen) return 'paused_hidden';

    // Refresh viewport & camera matrices in case window resized while tab was in background
    resize();
    updateSky(1);
    applyCamera();
    updView();
    fitShadow(sun.userData.dir);
    placeRim();
    updateTreeLOD(true);
    freezeStaticMatrices();

    lp?.beginStage('gpu_shader_compile', 'Menyiapkan shader GPU…');

    if (renderer.compileAsync) {
      if (!_compileObjs) {
        const cam = ctx.state.cam; cam.updateMatrixWorld();
        const fr = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), cam.coordinateSystem, cam.reversedDepth);
        const reps = new Map();
        scene.traverseVisible(o => {
          if (!(o.isMesh || o.isPoints || o.isLine) || !o.material || !o.geometry) return;
          if ((o.isInstancedMesh && o.count === 0) || !o.layers.test(cam.layers)) return;
          if (o.frustumCulled && !o.isInstancedMesh && o.geometry.boundingSphere && !fr.intersectsObject(o)) return;
          for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
            const key = _shaderRepKey(o, m);
            if (key && !reps.has(key)) reps.set(key, o);
          }
        });
        _compilePsPack = (!CFG.mobileLite && ctx._placeStreamerPrecompileFactory) ? ctx._placeStreamerPrecompileFactory() : null;
        if (_compilePsPack) {
          for (const o of _compilePsPack.list) {
            const key = _shaderRepKey(o, o.material);
            if (key && !reps.has(key)) reps.set(key, o);
          }
        }
        _compileObjs = [...new Set(reps.values())];
        _compileKeys = [...reps.keys()];
        _compileCursor = 0;
      }

      const cam = ctx.state.cam;
      const objs = _compileObjs;
      const batch = CFG.mobileLite ? 4 : 10;
      const budgetMs = CFG.mobileLite ? 15000 : 25000;
      const target = ctx.renderPass?.rt || null;

      while (_compileCursor < objs.length && _compileAccumMs < budgetMs) {
        if (document.hidden || lp?.frozen || ctx.state.contextLost) {
          return 'paused_hidden';
        }
        const tB0 = performance.now();
        const end = Math.min(objs.length, _compileCursor + batch);
        const prevRT = renderer.getRenderTarget(), pending = [];
        renderer.setRenderTarget(target);
        try {
          for (let k = _compileCursor; k < end; k++) pending.push(renderer.compileAsync(objs[k], cam, scene));
        } finally {
          renderer.setRenderTarget(prevRT);
        }
        await Promise.all(pending);
        _compileAccumMs += (performance.now() - tB0);
        _compileCursor = end;
        __preCompiled = _compileCursor;
        const frac = objs.length > 0 ? (_compileCursor / objs.length) : 1;
        if (lp) lp.updateStage('gpu_shader_compile', frac, `Menyiapkan shader… ${__preCompiled}/${objs.length}`);
        else loaderSet(`Menyiapkan shader… ${__preCompiled}/${objs.length}`, 0.95 + 0.02 * frac, { direct: true });
      }

      if (_compilePsPack) { _compilePsPack.dispose(); _compilePsPack = null; ctx._placeStreamerPrecompileFactory = null; }
      if (_compileKeys) { for (const k of _compileKeys) _compiledReps.add(k); }
    }

    if (document.hidden || lp?.frozen || ctx.state.contextLost) {
      return 'paused_hidden';
    }

    lp?.completeStage('gpu_shader_compile', 'Menyiapkan frame pertama…');
    lp?.beginStage('gpu_first_frame', 'Menyiapkan frame pertama…');
    await (lp ? lp.yieldTask() : tick0());

    window.__compileMs = Math.round(_compileAccumMs || (performance.now() - __wt0));
    const __pu0 = performance.now();
    /* [PERF] pre-upload terukur 8–97 s di headless (sinkron finish() menahan loading) -> MATI default, hanya ?preup untuk eksperimen */
    if (/[?&]preup/.test(location.search)) { const fc = [], texs = new Set(), rtW = new THREE.WebGLRenderTarget(4, 4), prevRT = renderer.getRenderTarget(), sAU = renderer.shadowMap.autoUpdate, sNU = renderer.shadowMap.needsUpdate;
      const addT = v => { if (v && v.isTexture && !v.isRenderTargetTexture && !v.isVideoTexture) texs.add(v); };
      for (const k in U) addT(U[k] && U[k].value);
      const ic = [], dr = new Map();
      scene.traverse(o => { if (o.frustumCulled) { o.frustumCulled = false; fc.push(o); }
        if (o.isInstancedMesh && o.count > 1) { ic.push(o, o.count); o.count = 1; }
        const gm = o.geometry; if (gm && !dr.has(gm) && (o.isMesh || o.isLine || o.isPoints)) { dr.set(gm, [gm.drawRange.start, gm.drawRange.count]); gm.setDrawRange(0, o.isPoints ? 1 : o.isLine ? 2 : 3); }
        const ms = Array.isArray(o.material) ? o.material.slice() : o.material ? [o.material] : []; if (o.customDepthMaterial) ms.push(o.customDepthMaterial);
        for (const m of ms) { for (const k in m) addT(m[k]); if (m.uniforms) for (const k in m.uniforms) addT(m.uniforms[k] && m.uniforms[k].value); } });
      for (const t of texs) { try { renderer.initTexture(t); } catch (e) {} }
      renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = false;
      try { renderer.setRenderTarget(rtW); renderer.render(scene, ortho); } finally { renderer.setRenderTarget(prevRT); renderer.shadowMap.autoUpdate = sAU; renderer.shadowMap.needsUpdate = sNU; rtW.dispose(); for (const o of fc) o.frustumCulled = true; for (let i = 0; i < ic.length; i += 2) ic[i].count = ic[i + 1]; for (const [gm, [a, b]] of dr) gm.setDrawRange(a, b); } renderer.getContext().finish(); }
    window.__preupMs = Math.round(performance.now() - __pu0);

    /* Freeze static matrices BEFORE warmup so initial post-loader frames also skip 6,000x matrix multiplies! */
    freezeStaticMatrices();
    /* FULL-PIPELINE WARMUP GATE: render 1 frame senyap agar pass post-process siap sebelum #loader dibuka */
    const __tk0 = performance.now(), __progsBeforeTick = renderer.info.programs ? renderer.info.programs.length : 0;
    ctx.state.__warming = true;
    try {
      tick();
    } catch (err) {
      console.error('[Warmup tick error]', err);
    } finally {
      ctx.state.__warming = false;
    }
    ctx.enqueueShaderWarmup?.();
    window.__flProf = { prepMs: __prepMs, compileMs: window.__compileMs, preCompiled: __preCompiled, warmupTickMs: Math.round(performance.now() - __tk0),
      programsBeforeTick: __progsBeforeTick, programsAfterTick: renderer.info.programs ? renderer.info.programs.length : 0,
      lateTypes: /[?&]e2e/.test(location.search) && renderer.info.programs ? renderer.info.programs.slice(__progsBeforeTick).map(p => `${p.name || '?'}${p.cacheKey ? '#' + String(p.cacheKey).length : ''}`) : undefined };

    if (lp) lp.updateStage('gpu_first_frame', 0.65, 'Menyiapkan tampilan…');
    else loaderSet('Menyiapkan tampilan…', 0.99, { direct: true });
    if (document.fonts && document.fonts.ready) { try { await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 120))]); } catch (e) {} }
    await (lp ? lp.yieldTask() : tick0());

    _gpuActivated = true;
    if (lp) lp.completeStage('gpu_first_frame', 'Siap');
    loaderSet('Siap', 1, { direct: true });

    const resumedFromBg = !!(lp?.gpuDeferredWhileHidden || lp?.bgTransitions > 0);
    // Start live render loop and run brief foreground reveal calibration without ever blocking on hidden rAF!
    const _revealFailsafe = setTimeout(() => {
      if (!_revealed) {
        if (!_rafId && !ctx.state.contextLost && !document.hidden) { try { scheduleNext(); } catch (e) {} }
        finishReveal();
      }
    }, 1500);

    const runRevealGate = async () => {
      try {
        _workSamples.length = 0;
        clock.getDelta();
        _prevVsyncT = 0;
        let wasHidden = document.hidden || resumedFromBg;
        if (!document.hidden) {
          try { tick(); } catch (err) { console.error('[Reveal tick error]', err); }
        }
        const ft = [];
        const tGate0 = performance.now();
        let tPrev = tGate0;
        if (!document.hidden && !resumedFromBg) {
          for (let i = 0; i < 2 && (performance.now() - tGate0) < 100; i++) {
            if (document.hidden) { wasHidden = true; break; }
            await new Promise(resolve => {
              let done = false;
              const fin = () => { if (!done) { done = true; document.removeEventListener('visibilitychange', onVis); resolve(); } };
              const onVis = () => { if (document.hidden) { wasHidden = true; fin(); } };
              document.addEventListener('visibilitychange', onVis);
              requestAnimationFrame(fin);
            });
            if (document.hidden) { wasHidden = true; break; }
            const tn = performance.now();
            ft.push(tn - tPrev);
            tPrev = tn;
          }
        }
        if (!ft.length) ft.push(16.7);
        ft.sort((a, b) => a - b);
        const ws = _workSamples.length ? _workSamples.slice().sort((a, b) => a - b) : [16.7];
        const med = ft[Math.floor(ft.length * 0.5)];
        const workMed = ws[Math.floor(ws.length * 0.5)];
        window.__gateMs = { med: +med.toFixed(1), workMed: +workMed.toFixed(1), n: ft.length, resumedFromBg };
        if (!AQ.off && !wasHidden && !document.hidden) {
          try {
            const capMs = 1000 / Math.max(15, CFG.fpsCap || 60);
            if (med > Math.max(55, capMs * 1.85)) applyQ(3);
            else if (med > Math.max(40, capMs * 1.45)) applyQ(2);
            else if (med > Math.max(30, capMs * 1.20)) applyQ(1);
          } catch (err) { console.error('[Reveal applyQ error]', err); }
        }
        try { if (!/[?&]q=/.test(location.search) && !/[?&]tier=/.test(location.search)) { let pr = JSON.parse(localStorage.getItem(GPU.pk) || 'null');
            const minT = (!GPU.isSoftware && ((GPU.isApple && !GPU.isIOS) || GPU.profile === 'discrete-high' || GPU.profile === 'discrete-mid')) ? 1 : 0;
            if (!pr || pr.base !== GPU.base) pr = { base: GPU.base, adj: 0, cap: GPU.cap ?? (MOBILE ? 1 : 3) };
            if (!wasHidden && !document.hidden) {
              if (workMed > 26 && med > 44 && GPU.tier > minT) { if ((pr.bad = (pr.bad || 0) + 1) >= 3) { pr.adj = Math.max(minT, GPU.tier - 1) - GPU.base; pr.bad = 0; } } else pr.bad = 0;
              if (workMed < 9.5 && med < 22 && GPU.tier < (GPU.cap ?? 3) && _workSamples.length >= 4) { pr.adj = Math.min(GPU.cap ?? 3, GPU.tier + 1) - GPU.base; pr.cap = GPU.cap ?? 3; }
            }
            pr.ms = +med.toFixed(1); pr.workMs = +workMed.toFixed(1); pr.at = Date.now(); localStorage.setItem(GPU.pk, JSON.stringify(pr)); } } catch (e) {}
        const tNow = performance.now();
        AQ.t0 = AQ.last = tNow; AQ.acc = AQ.n = AQ.bad = AQ.good = 0; AQ.real = 16.7; AQ.live = true;
      } catch (err) {
        console.error('[Reveal gate error]', err);
      } finally {
        clearTimeout(_revealFailsafe);
        finishReveal();
        if (!_rafId && !document.hidden && !ctx.state.contextLost && !window.__pause) scheduleNext();
        if (window.__longTasks && !window.__longTasks.bootDoneAt) {
          window.__longTasks.bootDoneAt = performance.now();
        }
        if (/[?&](bench|prof=dom)/.test(location.search)) {
          import('../core/bench-harness.js').then(m => m.initBenchHarness(ctx)).catch(e => console.error('[BenchHarness]', e));
        }
        if (/[?&]perf=1/.test(location.search) && !window.__perfBadge) {
          const el = document.createElement('div');
          el.id = 'jaksim-perf-badge';
          el.style.cssText = 'position:fixed;top:64px;right:12px;z-index:9999;pointer-events:none;background:rgba(10,12,16,0.86);color:#7ee787;font:11px/1.35 ui-monospace,SFMono-Regular,Menlo,monospace;padding:5px 8px;border:1px solid rgba(126,231,135,0.35);border-radius:6px;white-space:nowrap;';
          el.textContent = 'PERF: init...';
          document.body.appendChild(el);
          window.__perfBadge = el;
        }
      }
    };

    if (document.hidden) {
      clearTimeout(_revealFailsafe);
      finishReveal();
    } else {
      requestAnimationFrame(() => { runRevealGate(); });
    }
    return 'activated';
  };

  ctx.loaderPipeline?.completeStage('scene_setup_cold');
  const gpuReg = ctx.loaderPipeline
    ? ctx.loaderPipeline.registerGpuActivation(runForegroundGpuActivation)
    : { deferred: false, promise: runForegroundGpuActivation(1) };

  // When booting in foreground, await GPU staging so Stage-0 timings & first-frame warmup complete cleanly;
  // when tab is hidden, return IMMEDIATELY so Stage-1 background asset prep finishes while tab is hidden!
  if (!gpuReg.deferred && gpuReg.promise) {
    try {
      await gpuReg.promise;
    } catch (e) {
      console.warn('[Boot GPU activation]', e);
    }
  }
} catch (e) { console.warn('[Boot compileAsync]', e); }
}
