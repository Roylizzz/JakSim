import { measureTargets } from '../post/target-inventory.js';
import * as THREE from 'three';
import { resolveDpr } from '../core/dpr.js';
import { createCasterVisibility } from './caster-visibility.js';

export function initShadowsWindAQ(ctx) {
  const {
    $, CAM, CEL, CFG, ENV, GLSL_COMMON, GPU, GRADE, LMK_DETAIL, MODS, MOUSE, OL, R, REDUCED, REV_Z, SD, SW, SX0, SX1, SZ0, SZ1, T3, T4, TGROUPS, TILTS, U, WF, animeWorld, cloudOvlPass, cloudU, composer, groundPlane, gtao, gustAt, ndc, patchRiseDepthMaterial, ptrs, ray, renderer, scene, sscsPass, sun, viewH, volPass, windAt, windBase
  } = ctx;
const SH = { S: 0, A: null, B: null, SA: 0, SB: 0, f: 0, I0: 0, lastT: 0, lastL: new THREE.Vector3(0, -1, 0), bakedL: new THREE.Vector3(0, -1, 0), lastSunBakeMs: 0, lastSunChangeMs: 0, m: new THREE.Matrix4(), _tmpP: new THREE.Matrix4(), _tmpInvP: new THREE.Matrix4(), ax: new THREE.Vector3(), ay: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), o: new THREE.Vector3(), ctr: new THREE.Vector3(), pl: new THREE.Plane(new THREE.Vector3(0, 1, 0), -110), pool: Array.from({ length: 24 }, () => new THREE.Vector3()) };
const _shFrust = new THREE.Frustum(), _shVpM4 = new THREE.Matrix4();
let _shFrustReady = false;
/* 1:1 WebGLShadowMap shadowSide parity (FrontSide -> BackSide, BackSide -> FrontSide, DoubleSide -> DoubleSide) */
const _SH_SIDE = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide };
function mkDepthTriplet(useRiseHold = false, keyTag = 'std') {
  const mk = (side) => {
    const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side });
    if (useRiseHold && patchRiseDepthMaterial) {
      patchRiseDepthMaterial(m, keyTag);
      m.userData._sharedRiseDepth = true;
    }
    return m;
  };
  return {
    [THREE.BackSide]: mk(THREE.BackSide),
    [THREE.FrontSide]: mk(THREE.FrontSide),
    [THREE.DoubleSide]: mk(THREE.DoubleSide),
  };
}
const STATIC_DEPTH_MATS = mkDepthTriplet(true, 'static');
function depthMatFor(o, mats) {
  const m = Array.isArray(o.material) ? o.material[0] : o.material;
  const s = (m && m.shadowSide !== null && m.shadowSide !== undefined) ? m.shadowSide : (_SH_SIDE[m ? m.side : THREE.FrontSide] ?? THREE.BackSide);
  if (o.customDepthMaterial && !o.customDepthMaterial.userData?._sharedRiseDepth) {
    o.customDepthMaterial.side = s;
    return o.customDepthMaterial;
  }
  return mats[s] || mats[THREE.BackSide];
}
/* [Z2] PETA BAYANGAN SELURUH KOTA: kamera ortho searah Matahari menutup seluruh slab, kedalaman dikemas RGBA (format sama dengan shadow map).
   BackSide/DoubleSide parity 1:1 dengan WebGLShadowMap, mengecualikan caster dinamis (mobil/burung), dan menyertakan seluruh pohon LOD2 se-slab. */
const _shBiasMat = () => REV_Z
  ? new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 1, 0, 0, 0, 0, 1)
  : new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
const CITYSH = { size: CFG.cityShadow, rt: null, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 10), mats: mkDepthTriplet(true, 'city'),
  last: new THREE.Vector3(0, -2, 0), lastF: -999, lastBakeMs: 0, lastCasterN: -1, bakeId: 0, bias: _shBiasMat(), sw: [], c: new THREE.Vector3(), v: new THREE.Vector3(), clr: new THREE.Color() };
CITYSH.cam._reversedDepth = REV_Z;
CITYSH.cam.layers.set(6);
function renderCityShadow(L, shRefreshed = false) {
  if (CITYSH.size <= 0 || L.y < 0.02) {
    U.uCityOn.value = 0;
    if (AQ.passGpuMs.cityShadow) AQ.passGpuMs.cityShadow = +(AQ.passGpuMs.cityShadow * 0.85).toFixed(2);
    return false;
  }
  const nowMs = performance.now();
  const needFirst = U.uCityOn.value < 0.5;
  /* Sync shadow registry BEFORE checking macro revision so CITYSH never lags 1 frame behind! */
  shadowRegistry.ensureSynced();
  const ang = CITYSH.last.angleTo(L), fr = ctx.state.frame - CITYSH.lastF;
  /* Only macro city caster changes (buildings/subzones/disasters) invalidate 2048^2 CITYSH — NEVER 210m PlaceStreamer/StreetStreamer cell churn! */
  const macroChanged = (CITYSH.macroRev || 0) !== (CITYSH.bakedMacroRev ?? -1);
  const castersChanged = (macroChanged && fr >= 16)
    || (SH.damageDirty && nowMs - CITYSH.lastBakeMs >= 160);
  /* Defer non-urgent CITYSH rebakes while camera is actively panning/zooming so 2048^2 zero-cull pass never stalls motion! */
  if (!needFirst && !SH.damageDirty && !ctx.state.__warming && isCamMovingForShadow() && ang < 0.08) {
    if (AQ.passGpuMs.cityShadow) AQ.passGpuMs.cityShadow = +(AQ.passGpuMs.cityShadow * 0.85).toFixed(2);
    return false;
  }
  /* Amortize CITYSH during continuous time-scrub, and automatically refresh when newly streamed Stage-1 casters join */
  const minAng = shRefreshed ? 0.008 : 0.012;
  const scrubbing = !needFirst && !ctx.state.__warming && (nowMs - SH.lastSunChangeMs) < 120;
  if (!needFirst && !castersChanged && !ctx.state.__warming) {
    if (scrubbing && (nowMs - CITYSH.lastBakeMs) < (ang > 0.14 ? 95 : 180)) {
      if (AQ.passGpuMs.cityShadow) AQ.passGpuMs.cityShadow = +(AQ.passGpuMs.cityShadow * 0.85).toFixed(2);
      return false;
    }
    if (ang < 0.028 && (fr < 16 || ang < minAng)) {
      if (AQ.passGpuMs.cityShadow) AQ.passGpuMs.cityShadow = +(AQ.passGpuMs.cityShadow * 0.85).toFixed(2);
      return false;
    }
  }
  if (!CITYSH.rt) { CITYSH.rt = new THREE.WebGLRenderTarget(CITYSH.size, CITYSH.size, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true }); }
  const C = CITYSH.cam, ctr = CITYSH.c.set((SX0 + SX1) / 2, 0, (SZ0 + SZ1) / 2);
  const cityDist = Math.max(6000, Math.hypot(SW, SD) * 0.85);
  C.position.copy(ctr).addScaledVector(L, cityDist); C.up.set(0, 1, 0); if (Math.abs(L.y) > 0.98) C.up.set(0, 0, 1); C.lookAt(ctr); C.updateMatrixWorld();
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const px of [SX0, SX1]) for (const pz of [SZ0, SZ1]) for (const py of [-5, 460]) { const v = CITYSH.v.set(px, py, pz).applyMatrix4(C.matrixWorldInverse);
    x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); z0 = Math.min(z0, -v.z); z1 = Math.max(z1, -v.z); }
  const span = Math.max(x1 - x0, y1 - y0) + 40;
  const texW = span / CITYSH.size;
  const mcx = Math.round(((x0 + x1) * 0.5) / texW) * texW;
  const mcy = Math.round(((y0 + y1) * 0.5) / texW) * texW;
  C.left = mcx - span * 0.5; C.right = mcx + span * 0.5; C.bottom = mcy - span * 0.5; C.top = mcy + span * 0.5; C.near = Math.max(1, z0 - 60); C.far = z1 + 60; C._reversedDepth = REV_Z; C.updateProjectionMatrix();

  const _shRestore = [];
  const SW8 = CITYSH.sw; SW8.length = 0;
  const bakeId = ++CITYSH.bakeId;
  const inCel = CEL.cur > 0.35;
  const bg = scene.background, au = renderer.autoClear, sAU = renderer.shadowMap.autoUpdate, rtPrev = renderer.getRenderTarget(), ca = renderer.getClearAlpha(), prevCullR = U.uCullR.value;
  renderer.getClearColor(CITYSH.clr);
  const _addCityCaster = (m, forceVis) => {
    if (!m || !m.isMesh || m._cityF === bakeId) return;
    const ud = m.userData;
    if (ud && (ud._isDyn || ud.dyn)) return;
    if (m.customDepthMaterial?.userData?.dynCast) return;
    if (!forceVis && (!m.castShadow || !wVis(m))) return;
    if (forceVis && (!m.visible || !m.castShadow)) {
      _shRestore.push(m, m.visible, m.castShadow);
      m.visible = true;
      m.castShadow = true;
    }
    m._cityF = bakeId;
    SW8.push(m, m.material);
    m.material = depthMatFor(m, CITYSH.mats);
    m.layers.enable(6);
  };
  try {
    /* Zero-traverse static city shadow pass: uses dedicated layer 6 over explicit ShadowCasterRegistry (0 scene.traverseVisible!) */
    if (!inCel) {
      for (let i = 0; i < MODS.length; i++) {
        const m = MODS[i], d = m.userData;
        if (d.cast && d.castZ === 0) _addCityCaster(m, true);
      }
      for (let i = 0; i < LMK_DETAIL.length; i++) {
        const d = LMK_DETAIL[i], m = d.m;
        /* Never force non-casting signage/logo batches (castZ >= 90) into CITYSH! */
        if (d.rangka || (d.castZ ?? 0) >= 90 || (m.customDepthMaterial && !m.customDepthMaterial.userData?._sharedRiseDepth)) { m._cityF = bakeId; continue; }
        _addCityCaster(m, true);
      }
      const farRoot = ctx.TREE_FAR_ROOT;
      if (farRoot && !farRoot.visible) {
        _shRestore.push(farRoot, false, farRoot.castShadow);
        farRoot.visible = true;
      }
      const farCity = ctx.TREE_FAR_CITY;
      if (farCity) {
        for (let i = 0; i < farCity.length; i++) _addCityCaster(farCity[i], true);
      }
      for (let i = 0; i < DYN.staticCast.length; i++) {
        const m = DYN.staticCast[i];
        if (m.userData?.isTreeLOD) continue;
        _addCityCaster(m, false);
      }
    } else {
      for (let i = 0; i < DYN.staticCast.length; i++) {
        _addCityCaster(DYN.staticCast[i], false);
      }
    }
    U.uCullR.value = 1e6;
    scene.background = null; renderer.shadowMap.autoUpdate = false; renderer.autoClear = true;
    renderer.setRenderTarget(CITYSH.rt);
    if (REV_Z) renderer.setClearColor(0x000000, 0); else renderer.setClearColor(0xffffff, 1);
    // A cached city shadow must never freeze one random oscillation
    // into the texture. Keep the permanent slip and all structural cuts.
    const transient = ctx.craterUniforms?.uQkL?.value;
    const live = transient?.[3];
    if (transient) transient[3] = 0;
    const heaveU = ctx.craterUniforms?.uHeave?.value;
    const heave0 = heaveU?.[3], heave1 = heaveU?.[7];
    if (heaveU) heaveU[3] = heaveU[7] = 0;
    const _cityTimed = !ctx.state.__warming && gpuTimerBegin('cityShadow');
    try {
      renderer.clear(true, true, false); renderer.render(scene, C);
    } finally {
      if (transient) transient[3] = live;
      if (heaveU) { heaveU[3] = heave0; heaveU[7] = heave1; }
      if (_cityTimed) gpuTimerEnd();
    }
    U.uCityShMat.value.copy(CITYSH.bias).multiply(C.projectionMatrix).multiply(C.matrixWorldInverse);
    U.uCityShTex.value = CITYSH.rt.texture; U.uCityOn.value = 1;
    U.uCityTexel.value = 1 / CITYSH.size; U.uCityTexW.value = texW;
    const sinEC = Math.max(0.14, Math.min(0.999, L.y));
    const cotEC = Math.min(4.2, Math.sqrt(Math.max(0, 1 - sinEC * sinEC)) / sinEC);
    U.uCityBias.value = (texW * (0.34 + 0.95 * cotEC)) / Math.max(1, C.far - C.near);
    CITYSH.last.copy(L); CITYSH.lastF = ctx.state.frame; CITYSH.lastBakeMs = nowMs; CITYSH.lastCasterN = DYN.staticCast.length;
    CITYSH.bakedMacroRev = CITYSH.macroRev || 0; CITYSH.bakedFrame = ctx.state.frame;
    // A city bake must never expose a newer fracture than the local map
    // during the zoom crossfade, even while panning throttles local updates.
    if (SH.damageDirty && SH.localCutDirty) SH.needStatic = SH._forceImmediate = true;
    SH.damageDirty = false;
    return true;
  } finally {
    U.uCullR.value = prevCullR;
    renderer.setRenderTarget(rtPrev); renderer.setClearColor(CITYSH.clr, ca);
    scene.background = bg; renderer.shadowMap.autoUpdate = sAU; renderer.autoClear = au;
    for (let i = 0; i < SW8.length; i += 2) {
      SW8[i].material = SW8[i + 1];
      SW8[i].layers.disable(6);
    }
    for (let i = 0; i < _shRestore.length; i += 3) { _shRestore[i].visible = _shRestore[i + 1]; _shRestore[i].castShadow = _shRestore[i + 2]; }
  }
}
/* [R1] PEMISAHAN BAYANGAN STATIS / DINAMIS + EXPLICIT SHADOW CASTER REGISTRY
   - STATIS (shadow map three.js): dirender ulang HANYA saat cascade/Matahari/visibilitas/LOD pohon statis berubah. Objek bergerak dikecualikan.
   - DINAMIS (DYN): hanya objek bergerak saat zoom >= 0.55 (dipudarkan mulus 0.78 -> 0.55, 0 render pass & 0 fetch/px di overview 200m-500m!). */
const DYN = { size: CFG.dynShadow, rt: null, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 10), mats: mkDepthTriplet(),
  cast: [], staticCast: [], dynCast: [], scanF: -1e9, seeded: false, off: [], sw: [], lastS: -1e9, n: 0, clr: new THREE.Color(), v: new THREE.Vector3(), bias: _shBiasMat() };
DYN.cam._reversedDepth = REV_Z;
DYN.cam.layers.set(7);
function wVis(o) { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; }
function canCastShadow(o) {
  if (!o.isMesh || o.userData.noShadowCaster) return false;
  const ud = o.userData;
  if (o.castShadow || ud._canCast || ud.dyn || ud.isTreeLOD || ud.cast) { ud._canCast = true; return true; }
  return false;
}
let _shEpoch = 0, _regRealLen = 0;
function _registerCaster(o) {
  if (!canCastShadow(o)) return false;
  const ud = o.userData;
  if (ud._shEpoch === _shEpoch) return false;
  ud._shEpoch = _shEpoch;
  DYN.cast.push(o);
  const isDyn = !!(ud.dyn || o.customDepthMaterial?.userData?.dynCast);
  if (isDyn !== !!ud._isDyn) {
    if (isDyn) o.layers.enable(7); else o.layers.disable(7);
    ud._isDyn = isDyn;
  }
  if (isDyn) DYN.dynCast.push(o);
  else {
    if (!o.customDepthMaterial && !o.isSkinnedMesh) {
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      if (!m || (!m.alphaMap && !(m.alphaTest > 0))) {
        const s = (m && m.shadowSide !== null && m.shadowSide !== undefined) ? m.shadowSide : (_SH_SIDE[m ? m.side : THREE.FrontSide] ?? THREE.BackSide);
        o.customDepthMaterial = STATIC_DEPTH_MATS[s] || STATIC_DEPTH_MATS[THREE.BackSide];
      }
    }
    DYN.staticCast.push(o);
  }
  return true;
}
// A desktop tile normally adds one scene leaf. Street cells and near-place
// groups can also change without markDirty(), including same-count swaps.
// Watch only their publication roots while replay is pending, not every mesh.
const watchedRoots = [];
let streamEdits = 0;
function onStreamEdit() { streamEdits++; }
function watchReplayRoots(active) {
  for (const root of watchedRoots) {
    root.removeEventListener('childadded', onStreamEdit);
    root.removeEventListener('childremoved', onStreamEdit);
  }
  watchedRoots.length = streamEdits = 0;
  if (!active) return;
  for (const root of [scene, ctx.streetStreamer?.root, ctx.placeStreamer?.root]) {
    if (!root) continue;
    root.addEventListener('childadded', onStreamEdit);
    root.addEventListener('childremoved', onStreamEdit);
    watchedRoots.push(root);
  }
}
function unregisterCaster(o) {
  if (o.userData._shEpoch !== _shEpoch) return;
  o.userData._shEpoch = -1;
  const list = o.userData._isDyn ? DYN.dynCast : DYN.staticCast;
  const i = list.indexOf(o);
  if (i >= 0) { const last = list.length - 1; if (i !== last) list[i] = list[last]; list.pop(); }
  const j = DYN.cast.indexOf(o);
  if (j >= 0) { const last = DYN.cast.length - 1; if (j !== last) DYN.cast[j] = DYN.cast[last]; DYN.cast.pop(); }
}
const shadowRegistry = {
  trackStatic(mesh, scope) {
    this.register(mesh);
    CITYSH.macroRev = (CITYSH.macroRev || 0) + 1;
    scope.trackCleanup(() => {
      unregisterCaster(mesh);
      ctx.state._staticVisDirty = true;
      CITYSH.macroRev = (CITYSH.macroRev || 0) + 1;
      SH.needStatic = SH.damageDirty = true;
    });
  },
  trackDynamic(mesh, scope) {
    if (DYN.scanF >= 0) _registerCaster(mesh);
    scope.trackCleanup(() => unregisterCaster(mesh));
  },
  // Only the two streamers publish complete subtrees synchronously. Other
  // scene edits still invalidate the desktop replay fast path.
  publishCell(root, cell, mounted) {
    if (DYN.scanF < 0 || ctx.state._rescanShadows) return;
    if (root !== ctx.placeStreamer?.root && root !== ctx.streetStreamer?.root) return;
    if (streamEdits && watchedRoots.includes(root)) streamEdits--;
    let anyCast = false;
    if (mounted) {
      cell.traverse(o => { if (_registerCaster(o) || o.castShadow) anyCast = true; });
    } else {
      cell.traverse(o => { if (o.userData?._shEpoch === _shEpoch) { anyCast = true; unregisterCaster(o); } });
    }
    if (anyCast) ctx.state._staticVisDirty = true;
  },
  appendRealBldg(mesh) {
    const rb = ctx.REAL_BLDG;
    if (!ctx.state.hydrationDone || ctx.state._rescanShadows || DYN.scanF < 0
        || streamEdits !== 1 || mesh.parent !== scene || mesh.children.length
        || !rb || rb.length !== _regRealLen + 1 || rb[_regRealLen] !== mesh) return false;
    if (this.syncNewRealBldg() !== 1) return false;
    streamEdits = 0;
    return true;
  },
  register(o) {
    if (!o) return false;
    if (DYN.scanF < 0) return false;
    const added = _registerCaster(o);
    if (added) ctx.state._staticVisDirty = true;
    return added;
  },
  syncNewRealBldg() {
    const rb = ctx.REAL_BLDG;
    if (!rb || rb.length <= _regRealLen) return 0;
    let added = 0;
    for (let i = _regRealLen; i < rb.length; i++) {
      if (this.register(rb[i])) added++;
    }
    _regRealLen = rb.length;
    if (added > 0) {
      CITYSH.macroRev = (CITYSH.macroRev || 0) + 1;
      SH.needStatic = true;
    }
    return added;
  },
  markDirty() {
    ctx.state._rescanShadows = true;
    ctx.state._staticVisDirty = true;
    CITYSH.macroRev = (CITYSH.macroRev || 0) + 1;
    DYN.scanF = -999;
  },
  ensureSynced() {
    if (!DYN.seeded) {
      DYN.seeded = true;
      for (let i = 0; i < MODS.length; i++) if (MODS[i].userData?.cast) MODS[i].userData._canCast = true;
      for (let i = 0; i < LMK_DETAIL.length; i++) if ((LMK_DETAIL[i].castZ ?? 0) < 90) LMK_DETAIL[i].m.userData._canCast = true;
    }
    if (DYN.scanF < 0 || ctx.state._rescanShadows) {
      ctx.state._rescanShadows = false;
      ctx.state._staticVisDirty = true;
      CITYSH.macroRev = (CITYSH.macroRev || 0) + 1;
      _shEpoch++;
      DYN.cast.length = 0;
      DYN.staticCast.length = 0;
      DYN.dynCast.length = 0;
      scene.traverse(o => { _registerCaster(o); });
      _regRealLen = ctx.REAL_BLDG?.length || 0;
      watchReplayRoots(!!ctx.tileStream?.pendingCount);
      DYN.scanF = ctx.state.frame;
    } else if (watchedRoots.length && !ctx.tileStream?.pendingCount) {
      watchReplayRoots(false);
    }
  },
};
function isCamMovingForShadow() {
  const vhNow = viewH(CAM.cur.zoom);
  const velPan = Math.hypot(CAM.vel.x, CAM.vel.z) > Math.max(4, vhNow * 0.015);
  const goalPan = Math.hypot(CAM.goal.x - CAM.cur.x, CAM.goal.z - CAM.cur.z) > Math.max(2.5, vhNow * 0.008);
  const logCur = Math.log(Math.max(0.01, CAM.cur.zoom));
  const logGoal = Math.log(Math.max(0.01, CAM.goal.zoom));
  const velZoom = Math.abs(CAM.vel.lz) > 0.025 || Math.abs(logGoal - logCur) > 0.015;
  const velYaw = Math.abs(CAM.vel.yaw) > 0.015 || Math.abs(CAM.goal.yaw - CAM.cur.yaw) > 0.008;
  return (ptrs && ptrs.size > 0) || velPan || goalPan || velZoom || velYaw;
}
const STATIC_VIS = DYN.vis = createCasterVisibility();
const _castsNow = o => {
  if (!o.castShadow || !wVis(o)) return false;
  /* Shadow-frustum culling on STATIC_VIS: off-frustum cell evictions, MODS & TreeLOD toggles NEVER trigger pointless 3072^2 static shadow rebakes! */
  if (_shFrustReady && o.frustumCulled && !o.isInstancedMesh && o.geometry?.boundingSphere) {
    if (!_shFrust.intersectsObject(o)) return false;
  }
  return true;
};
function shadowFrame() {
  shadowRegistry.ensureSynced();
  let n = 0;
  for (let i = 0; i < DYN.dynCast.length; i++) {
    const o = DYN.dynCast[i];
    if (o.castShadow && wVis(o)) n++;
  }
  DYN.n = n;
  const noCache = /noshcache/.test(location.search);
  const nowSh = performance.now();
  renderer.shadowMap.autoUpdate = false; SH.refreshed = false;
  // Keep dirty flags pending until eligible. When shadow frustum did not change (SH.sig === _renderedSig)
  // and camera is actively moving, defer routine LOD/streaming visibility-only static shadow rebakes (750ms)
  // so 3072^2 shadow passes never stall smooth pan/orbit! Disaster cuts (SH.localCutDirty) & frustum exits still run immediately.
  if (DYN.init && !ctx.state.__warming && !noCache && !SH._forceImmediate && !SH.localCutDirty
      && SH.sig === SH._renderedSig && (nowSh - SH._lastShadowRenderMs) < 750
      && isCamMovingForShadow()) return;
  if (ctx.state._staticVisDirty || SH.needStatic || !DYN.init) {
    ctx.state._staticVisDirty = false;
    const sc = sun.shadow.camera;
    if (sc && sc.projectionMatrix && sc.matrixWorldInverse) {
      sc.updateMatrixWorld();
      _shVpM4.multiplyMatrices(sc.projectionMatrix, sc.matrixWorldInverse);
      _shFrust.setFromProjectionMatrix(_shVpM4, sc.coordinateSystem, sc.reversedDepth);
      _shFrustReady = true;
    } else {
      _shFrustReady = false;
    }
    STATIC_VIS.capture(DYN.staticCast, _castsNow);
  }
  // Shader cuts affect depth, not registry membership or the visibility signature.
  const recast = SH.localCutDirty && nowSh - SH._lastShadowRenderMs >= 80;
  const need = SH.needStatic || recast || STATIC_VIS.changed() || SH.sig !== SH._renderedSig || !DYN.init || noCache;
  if (need) {
    SH.localCutDirty = false;
    SH._forceImmediate = false;
    SH._lastShadowRenderMs = nowSh;
    SH._renderedSig = SH.sig;
    STATIC_VIS.commit(); SH.needStatic = false;
    renderer.shadowMap.needsUpdate = true; SH.refreshed = true; DYN.lastS = ctx.state.frame; DYN.init = true;
    for (let i = 0; i < DYN.dynCast.length; i++) { const o = DYN.dynCast[i]; if (o.castShadow) { o.castShadow = false; o.userData._off = true; DYN.off.push(o); } }
  }
}
function shadowFrameEnd() { for (const o of DYN.off) { o.castShadow = true; o.userData._off = false; } DYN.off.length = 0; }
function renderSunShadow() {
  /* Three.js WebGLShadowMap.render() requires internal _currentRenderState initialized inside renderer.render(),
     so sun.shadow renders cleanly during SceneRenderPass when renderer.shadowMap.needsUpdate is true.
     shadowFrameEnd() runs in frame-loop's finally block after composer.render(). */
  if (!SH.refreshed && AQ.passGpuMs.sunShadow) {
    AQ.passGpuMs.sunShadow = +(AQ.passGpuMs.sunShadow * 0.85).toFixed(2);
  }
  return false;
}
function renderDynShadow(force = false) {
  const dynFade = THREE.MathUtils.smoothstep(U.uPpm.value, 0.72, 1.35);
  if (CFG.dynShadow <= 0 || !DYN.n || CEL.cur > 0.98 || dynFade <= 0.005) {
    U.uDynOn.value = 0;
    if (AQ.passGpuMs.dynShadow) AQ.passGpuMs.dynShadow = +(AQ.passGpuMs.dynShadow * 0.85).toFixed(2);
    return false;
  }
  /* Never pile DYN shadow onto the exact same frame as a 3072^2 sun.shadow or 2048^2 CITYSH bake! */
  const heavyShadowFrame = Boolean(SH.refreshed || CITYSH.bakedFrame === ctx.state.frame);
  if (!force && !ctx.state.__warming && heavyShadowFrame && DYN.rt) {
    if (U.uDynOn.value > 0) U.uDynOn.value = dynFade;
    return false;
  }
  const dynEvery = (isCamMovingForShadow() && AQ.lvl === 0 && AQ.cpuLvl === 0) ? Math.min(CFG.dynEvery, 2) : CFG.dynEvery;
  if (!force && !ctx.state.__warming && (ctx.state.frame % dynEvery !== 0) && DYN.rt) {
    if (U.uDynOn.value > 0) U.uDynOn.value = dynFade;
    if (AQ.passGpuMs.dynShadow) AQ.passGpuMs.dynShadow = +(AQ.passGpuMs.dynShadow * 0.85).toFixed(2);
    return false;
  }
  if (!DYN.rt || DYN.rt.width !== CFG.dynShadow) { if (DYN.rt) DYN.rt.dispose(); DYN.size = CFG.dynShadow; DYN.rt = new THREE.WebGLRenderTarget(DYN.size, DYN.size, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true }); }
  const sc = sun.shadow.camera, C = DYN.cam;
  C.up.copy(sun.shadow.camera.up);
  C.position.copy(sun.position); C.lookAt(sun.target.position); C.updateMatrixWorld();
  const fullS = Math.max(100, sc.right - sc.left);
  /* 1/4-octave quantization keeps dynamic shadow texel grid locked during zoom (zero crawling car shadows!) */
  const rawDynS = Math.min(fullS, Math.max(150, viewH(CAM.cur.zoom) * 1.32));
  const dynS = Math.min(fullS, Math.pow(2, Math.ceil(Math.log2(rawDynS) * 4) / 4));
  const texW = dynS / DYN.size;
  const vCam = DYN.v.set(CAM.cur.x, 0, CAM.cur.z).applyMatrix4(C.matrixWorldInverse);
  // Remove the static shadow camera translation before snapping; the
  // dynamic map has a different pitch and must not inherit its phase.
  const e = C.matrixWorldInverse.elements;
  const mcx = Math.round((vCam.x - e[12]) / texW) * texW + e[12];
  const mcy = Math.round((vCam.y - e[13]) / texW) * texW + e[13];
  C.left = mcx - dynS * 0.5; C.right = mcx + dynS * 0.5; C.bottom = mcy - dynS * 0.5; C.top = mcy + dynS * 0.5;
  C.near = sc.near; C.far = sc.far; C._reversedDepth = REV_Z; C.updateProjectionMatrix();
  const SW = DYN.sw; SW.length = 0;
  const HD = DYN.hd || (DYN.hd = []); HD.length = 0;
  const GSW = DYN.gsw || (DYN.gsw = []); GSW.length = 0;
  const bg = scene.background, au = renderer.autoClear, prev = renderer.getRenderTarget(), ca = renderer.getClearAlpha(), nu = renderer.shadowMap.needsUpdate;
  renderer.getClearColor(DYN.clr);
  try {
    for (let i = 0; i < DYN.dynCast.length; i++) {
      const o = DYN.dynCast[i];
      if (!o.castShadow && !o.userData._off) { if (o.visible) { o.visible = false; HD.push(o); } continue; }
      SW.push(o, o.material); o.material = depthMatFor(o, DYN.mats);
      // Dynamic shadow texels are 15-40cm: use lean geoLo for vehicles (25x fewer shadow verts, identical shadow silhouette!)
      if (o.userData?.geoLo && o.geometry !== o.userData.geoLo) { GSW.push(o, o.geometry); o.geometry = o.userData.geoLo; }
    }
    renderer.shadowMap.needsUpdate = false;
    scene.background = null; renderer.autoClear = true; renderer.setRenderTarget(DYN.rt);
    if (REV_Z) renderer.setClearColor(0x000000, 0); else renderer.setClearColor(0xffffff, 1);
    const _dynTimed = !ctx.state.__warming && gpuTimerBegin('dynShadow');
    try {
      renderer.clear(true, true, false);
      renderer.render(scene, C);
    } finally {
      if (_dynTimed) gpuTimerEnd();
    }
    U.uDynShMat.value.copy(DYN.bias).multiply(C.projectionMatrix).multiply(C.matrixWorldInverse);
    U.uDynShTex.value = DYN.rt.texture; U.uDynOn.value = dynFade; U.uDynTexel.value = 1 / DYN.size; U.uDynTexW.value = texW;
    U.uDynBias.value = (texW * 0.20) / Math.max(1, C.far - C.near); U.uDynRad.value = Math.min(1.35, Math.max(0.75, sun.shadow.radius * 0.75));
    return true;
  } finally {
    renderer.setRenderTarget(prev); renderer.setClearColor(DYN.clr, ca); scene.background = bg; renderer.autoClear = au; renderer.shadowMap.needsUpdate = nu;
    for (let i = 0; i < SW.length; i += 2) SW[i].material = SW[i + 1];
    for (let i = 0; i < GSW.length; i += 2) GSW[i].geometry = GSW[i + 1];
    for (const o of HD) o.visible = true;
  }
}
const _shCornerX = new Float64Array(4), _shCornerY = new Float64Array(4);
const _shPlanes = [groundPlane, SH.pl];
const _shFallbackA = [-1, 1, 1, -1], _shFallbackB = [-1, -1, 1, 1];
/* Coarse 1/2-octave shadow scale ladder + fixed depth-span ladder prevent frustum/bias jumps during continuous pan & zoom! */
const _shQuant = v => Math.min(7200, Math.pow(2, Math.ceil(Math.log2(v * 1.12) * 2) / 2));
const _SH_HZ_LADDER = [420, 840, 1680, 2800, 3800];
const _shQuantHalfZ = (need) => {
  for (let i = 0; i < _SH_HZ_LADDER.length; i++) if (_SH_HZ_LADDER[i] >= need) return _SH_HZ_LADDER[i];
  return 3800;
};
const _shFitAx = (lo, hi, m, c0, pd, S, gm, tex, same, panFast) => {
  const wA = hi - lo;
  const lead = Math.abs(pd) > tex * 0.25 ? Math.sign(pd) : 0;
  if (wA <= S - 2 * gm) {
    if (same && lo >= c0 - S / 2 + gm && hi <= c0 + S / 2 - gm) return c0;
    return Math.round((m + lead * Math.max(0, (S - wA) * 0.5 - gm * 2) * 0.8) / tex) * tex;
  }
  const tol = S * 0.065;
  if (same && Math.abs(m - c0) <= tol) return c0;
  return Math.round((m + lead * tol * 0.85) / tex) * tex;
};
const _PASS_GPU_KEYS = ['wlut', 'scene', 'gtao', 'sscs', 'vol', 'taa', 'cloud', 'bloom', 'cel', 'bokeh', 'grade'];
function fitShadow(L) {
  const nowMs = performance.now();
  const sunMove = SH.lastL.y >= 0 ? SH.lastL.angleTo(L) : 1.0;
  if (sunMove > 0.0018) SH.lastSunChangeMs = nowMs;
  SH.lastL.copy(L);
  const camMoved = Math.hypot(CAM.cur.x - (SH._lastCamX ?? CAM.cur.x), CAM.cur.z - (SH._lastCamZ ?? CAM.cur.z)) > 4
    || Math.abs(CAM.cur.zoom - (SH._lastCamZoom ?? CAM.cur.zoom)) > 0.02
    || Math.abs(CAM.cur.yaw - (SH._lastCamYaw ?? CAM.cur.yaw)) > 0.01;
  const sunDeltaFromBake = SH.bakedL.y >= 0 ? SH.bakedL.angleTo(L) : 1.0;
  /* Amortize static sun.shadow map during continuous time-scrub (~24 Hz / <2.5 deg max delta while dragging, instant crisp settle on pause!) */
  if (!ctx.state.__warming && !camMoved && SH.sig && SH.bakedL.y >= 0 && sunMove > 0.0018 && (nowMs - SH.lastSunBakeMs) < 42 && sunDeltaFromBake < 0.045) {
    return;
  }
  if (Math.abs(L.y) > 0.98) SH.up.set(0, 0, 1); else SH.up.set(0, 1, 0);
  SH.m.lookAt(L, SH.o.set(0, 0, 0), SH.up); SH.ax.setFromMatrixColumn(SH.m, 0); SH.ay.setFromMatrixColumn(SH.m, 1);
  let pn = 0; const P = SH.pool;
  const vpW = Math.max(1, innerWidth), vpH = Math.max(1, innerHeight);
  const vh = viewH(CAM.cur.zoom), ppmS = vh / vpH; SH.ppm = ppmS;
  SH.pl.constant = -Math.min(220, Math.max(12, vh * 0.38));
  { const M = Math.round(THREE.MathUtils.lerp(18, 64, THREE.MathUtils.smoothstep(vh, 40, 260))), lim = Math.max(24, Math.min(5400, vh * 2.10)), tc = SH.o.set(CAM.cur.x, 0, CAM.cur.z); ctx.state.cam.updateMatrixWorld();
    /* Always raycast shadow frustum corners with unjittered projection matrix when TAA jitter is active -> zero subpixel frustum wobble! */
    const _jitClean = ctx.JIT?.on && ctx.JIT?.had && ctx.JIT?.projClean ? ctx.JIT.projClean : null;
    if (_jitClean) {
      SH._tmpP.copy(ctx.state.cam.projectionMatrix);
      SH._tmpInvP.copy(ctx.state.cam.projectionMatrixInverse);
      ctx.state.cam.projectionMatrix.copy(_jitClean);
      ctx.state.cam.projectionMatrixInverse.copy(ctx.JIT.invProjClean);
    }
    _shCornerX[0] = -M; _shCornerY[0] = -M;
    _shCornerX[1] = vpW + M; _shCornerY[1] = -M;
    _shCornerX[2] = vpW + M; _shCornerY[2] = vpH + M;
    _shCornerX[3] = -M; _shCornerY[3] = vpH + M;
    for (let ci = 0; ci < 4; ci++) {
      ndc.set(_shCornerX[ci] / vpW * 2 - 1, -(_shCornerY[ci] / vpH) * 2 + 1); ray.setFromCamera(ndc, ctx.state.cam);
      for (let pi = 0; pi < 2; pi++) {
        const pl = _shPlanes[pi];
        const g = P[pn]; if (!ray.ray.intersectPlane(pl, g)) { g.copy(ray.ray.direction).setY(0); if (g.lengthSq() < 1e-6) continue; g.setLength(lim).add(tc).setY(-pl.constant); }
        const dx = g.x - tc.x, dz = g.z - tc.z, l = Math.hypot(dx, dz); if (l > lim) { g.x = tc.x + dx / l * lim; g.z = tc.z + dz / l * lim; }
        /* Clamp ketat ke batas slab Jakarta [SX0..SX1, SZ0..SZ1] -> SH.S tidak pernah meledak 10-16 km ke ruang kosong! */
        g.x = Math.max(SX0 - 40, Math.min(SX1 + 40, g.x));
        g.z = Math.max(SZ0 - 40, Math.min(SZ1 + 40, g.z));
        pn++; } }
    if (_jitClean) {
      ctx.state.cam.projectionMatrix.copy(SH._tmpP);
      ctx.state.cam.projectionMatrixInverse.copy(SH._tmpInvP);
    }
    SH.o.set(0, 0, 0); }
  if (pn < 4) { const r = Math.min(1800, vh * 1.2); for (let fi = 0; fi < 4; fi++) P[pn++].set(Math.max(SX0, Math.min(SX1, CAM.cur.x + _shFallbackA[fi] * r)), 0, Math.max(SZ0, Math.min(SZ1, CAM.cur.z + _shFallbackB[fi] * r))); }
  /* Ekstensi up-sun proporsional terhadap vh: rapat saat close-up (texel 3-6 cm bebas anak tangga!), penuh saat menengah/overview (menara 300m tak terpotong!) */
  const lowSunExt = 1 + (1 - THREE.MathUtils.smoothstep(L.y, 0.16, 0.52)) * 0.65;
  const extMax = Math.min(720, Math.max(42, vh * 0.78) * lowSunExt);
  const ext = Math.min(extMax, 300 / Math.max(Math.tan(Math.asin(Math.min(0.999, L.y))), 0.11)), lx = L.x, lz = L.z, ll = Math.hypot(lx, lz) || 1;
  const ex = lx / ll * ext, ez = lz / ll * ext, n0 = pn;
  for (let i = 0; i < n0; i++) if (P[i].y < 1 && pn < P.length) P[pn++].set(Math.max(SX0 - 40, Math.min(SX1 + 40, P[i].x + ex)), P[i].y, Math.max(SZ0 - 40, Math.min(SZ1 + 40, P[i].z + ez)));
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let i = 0; i < pn; i++) { const p = P[i], u = p.dot(SH.ax), v = p.dot(SH.ay), dL = p.dot(L); x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v); z0 = Math.min(z0, dL); z1 = Math.max(z1, dL); }
  /* Dekat/menengah ketat untuk texel tajam (<1 px/texel di close-up); saat overview (200m-500m) melebar penuh menutup 100% slab agar NOL garis batas kotak saat drag! */
  const farCapK = THREE.MathUtils.smoothstep(ppmS, 0.72, 2.20);
  const capNear = CFG.shadow >= 4096 ? 2500 : CFG.shadow >= 3072 ? 2150 : CFG.shadow >= 2048 ? 1750 : 1400;
  const capFar = T4(5800, 6400, 6900, 7200);
  const SH_CAP = THREE.MathUtils.lerp(capNear, capFar, farCapK);
  const w = Math.min(SH_CAP, Math.max(x1 - x0, y1 - y0, 28) * 1.06);
  /* 1/2-octave scale quantization + generous headroom (1.24x build, 1.85x shrink) keeps orbits & pans comfortably inside baked frustum! */
  const still = Math.abs(CAM.vel.lz) < 0.04;
  let nextS = SH.S || _shQuant(w * 1.20);
  if (!(nextS >= w * 1.04)) nextS = _shQuant(w * (still ? 1.20 : 1.24)); else if (nextS > w * (still ? 1.82 : 1.90)) nextS = _shQuant(w * (still ? 1.18 : 1.24));
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  if (!SH.A) { SH.A = sun; SH.B = null; SH.S = nextS; SH.SA = nextS; SH.f = 0; }
  SH.I0 = sun.intensity;
  const S = nextS, tex = S / CFG.shadow;
  const dMin = z0 - 30, dMax = z1 + 390 * L.y + 90, lk = L.x.toFixed(3) + ',' + L.y.toFixed(3) + ',' + L.z.toFixed(3), F0 = SH.fit;
  const gm = Math.max(tex * 6, Math.min(S * 0.09, Math.max(tex * 6, (S - w) * 0.35)));
  const same = F0 && F0.S === S && F0.lk === lk;
  const pdx = SH.pm ? mx - SH.pm[0] : 0, pdy = SH.pm ? my - SH.pm[1] : 0;
  if (!SH.pm) SH.pm = [mx, my]; else { SH.pm[0] = mx; SH.pm[1] = my; }
  let cx, cy, cz, halfZ;
  const camMoving = isCamMovingForShadow();
  const panFast = camMoving || Math.hypot(CAM.vel.x, CAM.vel.z) > Math.max(8, vh * 0.04) || Math.abs(CAM.vel.lz) > 0.05;
  cx = _shFitAx(x0, x1, mx, F0 ? F0.cx : 0, pdx, S, gm, tex, same, panFast);
  cy = _shFitAx(y0, y1, my, F0 ? F0.cy : 0, pdy, S, gm, tex, same, panFast);
  /* Quantized world-space depth-span ladder keeps depthSpan & sun.shadow.bias bit-constant across pans! */
  const zSnap = Math.max(tex * 4, 4);
  if (same && dMin >= F0.cz - F0.halfZ + 16 && dMax <= F0.cz + F0.halfZ - 16) { cz = F0.cz; halfZ = F0.halfZ; }
  else { cz = Math.round(((dMin + dMax) * 0.5) / zSnap) * zSnap; halfZ = _shQuantHalfZ((dMax - dMin) * 0.5 + 96); }
  const sig = cx.toFixed(1) + ',' + cy.toFixed(1) + ',' + cz.toFixed(1) + ',' + halfZ.toFixed(0) + ',' + S.toFixed(1) + ',' + lk;
  const shChanged = sig !== SH.sig;
  /* Bounds-safe deferral for same-scale lateral pans; during zoom-in across octave steps,
     step down cleanly (max 95ms throttle for 1-step shrink, immediate on >2x shrink) so 7200m
     overview shadow maps never linger onto close-up roofs/streets! */
  const insideBaked = Boolean(
    F0 && F0.lk === lk
    && x0 >= F0.cx - F0.S * 0.485 && x1 <= F0.cx + F0.S * 0.485
    && y0 >= F0.cy - F0.S * 0.485 && y1 <= F0.cy + F0.S * 0.485
    && dMin >= F0.cz - F0.halfZ && dMax <= F0.cz + F0.halfZ
  );
  const scaleCloseEnough = Boolean(
    F0 && (
      S >= F0.S * 0.72
      || (S >= F0.S * 0.48 && (nowMs - (SH._lastPanBakeMs || 0)) < 95)
    )
  );
  const deferPanShadow = Boolean(
    shChanged && SH.sig && !ctx.state.__warming && panFast
    && insideBaked && S <= (F0 ? F0.S * 1.01 : 0) && scaleCloseEnough
  );
  if (shChanged && !deferPanShadow) {
    SH.needStatic = true;
    SH._forceImmediate = true;
    SH._lastPanBakeMs = nowMs;
  }
  /* Update SH.S, SH.SA, SH.fit AND sun.shadow.camera atomically ONLY when not deferred -> zero F0/bias desync! */
  if ((shChanged && !deferPanShadow) || !SH.sig) {
    SH.S = S;
    SH.SA = S;
    if (!SH.fit) SH.fit = { S, lk, cx, cy, cz, halfZ };
    else { SH.fit.S = S; SH.fit.lk = lk; SH.fit.cx = cx; SH.fit.cy = cy; SH.fit.cz = cz; SH.fit.halfZ = halfZ; }
    const sc = sun.shadow.camera;
    sc.left = -S / 2; sc.right = S / 2; sc.top = S / 2; sc.bottom = -S / 2;
    sc.near = 40; sc.far = halfZ * 2 + 160;
    const ctr = SH.ctr.copy(SH.ax).multiplyScalar(cx).addScaledVector(SH.ay, cy).addScaledVector(L, cz);
    sun.shadow.camera.up.copy(SH.up);
    sun.target.position.copy(ctr); sun.position.copy(ctr).addScaledVector(L, halfZ + 120); sun.target.updateMatrixWorld(); sun.updateMatrixWorld();
    sc._reversedDepth = REV_Z;
    sc.updateProjectionMatrix();
    const depthSpan = Math.max(400, sc.far - sc.near);
    const sinE = Math.max(0.14, Math.min(0.999, L.y));
    const cotE = Math.min(4.2, Math.sqrt(Math.max(0, 1 - sinE * sinE)) / sinE);
    sun.shadow.bias = (REV_Z ? 1 : -1) * Math.min(0.0022, Math.max(0.000022, (tex * (0.24 + 0.34 * cotE)) / depthSpan));
    sun.shadow.normalBias = Math.min(1.35, Math.max(0.018, tex * 0.24));
    U.uShadowBias.value = sun.shadow.bias;
    U.uShadowDepthSpan.value = depthSpan;
    if (U.uShadowTexM) U.uShadowTexM.value = tex;
    SH.sig = sig;
    SH.bakedL.copy(L);
    SH.lastSunBakeMs = nowMs;
    SH._lastCamX = CAM.cur.x;
    SH._lastCamZ = CAM.cur.z;
    SH._lastCamZoom = CAM.cur.zoom;
    SH._lastCamYaw = CAM.cur.yaw;
  }
  /* Crisp contact + silky penumbra filter radius matched to 5-tap center-anchored bilinear PCSS */
  sun.shadow.radius = THREE.MathUtils.lerp(THREE.MathUtils.clamp(1.15 + (1 - THREE.MathUtils.smoothstep(ppmS, 0.18, 1.25)) * 0.70, 1.15, 1.85), 0.35, CEL.cur);
}
/* ---------- ALIRAN ANGIN ARSITEKTURAL JAKSIM (Silky Micro-Streamlines, bukan pita tebal kartun!):
   Garis arus udara gossamer halus yang mengalir mengikuti koridor menara CBD, menangkap cahaya matahari/hujan secara subtil,
   & memudar elegan di overview maupun malam hari. ---------- */
const _windPref = (() => { try { return localStorage.getItem('dio.wind') !== '0'; } catch (_) { return true; } })();
const NRB = CFG.mobileLite ? (CFG.mobileUltra ? 10 : 16) : T3(24, 44, 68), MP = 34, WIND = { on: _windPref, a: _windPref ? 1 : 0, L: [] };
const ribGeo = new THREE.BufferGeometry(); { const pos = new Float32Array(NRB * MP * 2 * 3), at = new Float32Array(NRB * MP * 2 * 3), idx = [];
  for (let l = 0; l < NRB; l++) for (let m = 0; m < MP; m++) { const b0 = (l * MP + m) * 2; at.set([m / (MP - 1), -1, 0, m / (MP - 1), 1, 0], b0 * 3); if (m < MP - 1) idx.push(b0, b0 + 1, b0 + 2, b0 + 1, b0 + 3, b0 + 2); }
  ribGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); ribGeo.setAttribute('aR', new THREE.BufferAttribute(at, 3).setUsage(THREE.DynamicDrawUsage)); ribGeo.setIndex(idx); }
const ribMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, uA: { value: 1 }, uStormK: cloudU.uStormK },
  vertexShader: 'attribute vec3 aR; varying vec3 vR; varying vec3 vWPos; void main(){ vR = aR; vWPos = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
  fragmentShader: `${GLSL_COMMON} uniform float uA, uStormK; varying vec3 vR; varying vec3 vWPos;
    void main(){ float s = vR.x, w = abs(vR.y);
      /* Filamen angin aerodinamis yang terbaca elegan & BER-INTERELASI penuh dengan Cuaca, Time-of-Day, Lampu Kota, Koridor Gedung, & Petir! */
      float along = smoothstep(0.0, 0.14, s) * pow(1.0 - s, 1.25);
      float core = exp(-w * w * 2.6) * 0.78 + (1.0 - smoothstep(0.32, 1.0, w)) * 0.22;
      float rLoc = rainAt(vWPos.xz);
      float a = along * core * vR.z * uA * (1.0 + rLoc * 0.45 + uStormK * 0.35);
      if (a < 0.005) discard;
      vec3 sunN = uSunCol / max(max(uSunCol.r, max(uSunCol.g, uSunCol.b)), 0.01);
      /* Siang: putih-gading hangat; Sore: emas-amber; Hujan lokal: perak-cyan dingin; Badai: slate elektrik berkilat petir; Malam: indigo bulan + pendaran lampu kota uLampTex! */
      vec3 cDry = mix(vec3(0.95, 0.96, 0.98), sunN * 1.12, 0.42);
      vec3 cRain = mix(vec3(0.72, 0.84, 0.96), vec3(0.60, 0.72, 0.88), uStormK);
      vec3 cDay = mix(cDry, cRain, clamp(rLoc * 0.95 + uStormK * 0.45, 0.0, 1.0));
      float lamp = uNight > 0.04 ? texture2D(uLampTex, clamp(mapUV(vWPos), vec2(0.0), vec2(1.0)), 2.0).r : 0.0;
      vec3 cNight = vec3(0.46, 0.62, 0.88) * 0.72 + vec3(1.0, 0.68, 0.32) * lamp * 1.35;
      vec3 c = mix(cDay, cNight, uNight);
      if (uFlash > 0.02) c += vec3(0.75, 0.90, 1.35) * uFlash * 1.1;
      gl_FragColor = vec4(c, min(a * (0.58 + 0.22 * rLoc + 0.22 * uStormK), 0.72)); }` });
const ribMesh = new THREE.Mesh(ribGeo, ribMat); ribMesh.frustumCulled = false; ribMesh.layers.set(1); ribMesh.renderOrder = 3; scene.add(ribMesh);
const bldgHAt = (x, z) => { if (!WF.H) return 0; const i = Math.floor((x - SX0) / SW * WF.gw), j = Math.floor((z - SZ0) / SD * WF.gh); return i >= 0 && j >= 0 && i < WF.gw && j < WF.gh ? WF.H[j * WF.gw + i] : 0; };
const solidAt = (x, z, y = 0) => bldgHAt(x, z) > y ? 1 : 0;
const _zero2 = [0, 0], _activeCells = [];
const _windPad = 24;
const _inSlab = (x, z, p = _windPad) => x >= SX0 + p && x <= SX1 - p && z >= SZ0 + p && z <= SZ1 - p;
const _edgeMask = (x, z) => {
  const dx = Math.min(x - SX0, SX1 - x), dz = Math.min(z - SZ0, SZ1 - z), d = Math.min(dx, dz);
  return d <= 8 ? 0 : Math.min(1, (d - 8) / 48);
};
function _spawnWind(q, bx, t, gustThr) {
  q.alive = 0;
  for (let k = 0; k < 14; k++) {
    let x, z, inRainSpawn = false;
    /* 62% filamen angin lahir tepat di bawah awan hujan/badai aktif -> hembusan kencang microburst langsung terlihat di area terdampak! */
    if (_activeCells.length && R() < 0.62) {
      const rc = _activeCells[Math.floor(R() * _activeCells.length)];
      const ang = R() * 6.2831, rad = Math.sqrt(R()) * rc.z * 1.12;
      x = rc.x + Math.cos(ang) * rad; z = rc.y + Math.sin(ang) * rad;
      inRainSpawn = true;
    } else {
      x = CAM.cur.x + (R() * 2 - 1) * bx; z = CAM.cur.z + (R() * 2 - 1) * bx;
    }
    if (!_inSlab(x, z, _windPad + 10)) continue;
    if ((!inRainSpawn && gustAt(x, z, t) < gustThr) || solidAt(x, z, 36)) continue;
    const minSep = inRainSpawn ? 28 : 46;
    let tooClose = false;
    for (let oi = 0; oi < WIND.L.length; oi++) {
      const o = WIND.L[oi];
      if (o !== q && o.alive && Math.hypot(o.P[0][0] - x, o.P[0][1] - z) < minSep) { tooClose = true; break; }
    }
    if (tooClose) continue;
    const B = windBase(x, z); if (!inRainSpawn && B[2] > 0.58) continue;
    for (let m = 0; m < MP; m++) { q.P[m][0] = x; q.P[m][1] = z; }
    q.alive = 1; q.age = 0; q.life = (inRainSpawn ? 2.8 : 4.2) + R() * (inRainSpawn ? 2.8 : 4.2); q.y = (inRainSpawn ? 12 : 16) + R() * 28;
    q.acc = 0; q.ph = R() * 6.28; q.dying = 0; q.fade = 1; return;
  }
}
for (let l = 0; l < NRB; l++) WIND.L.push({ alive: 0, P: Array.from({ length: MP }, () => [0, 0]), age: 0, life: 4, y: 26, acc: 0, ph: 0, dying: 0, fade: 1, f: 0, _init: false });
function stepWind(dt, t) { WIND.a += ((WIND.on ? 1 : 0) - WIND.a) * Math.min(1, dt * 3); ribMesh.visible = WIND.a > 0.01; if (!ribMesh.visible) return;
  const zoomWind = THREE.MathUtils.smoothstep(CAM.cur.zoom, 0.40, 1.10);
  const stK = cloudU.uStormK.value || 0, anyR = ENV.anyRain || 0;
  /* Malam tetap terlihat elegan memantulkan lampu kota uLampTex (bukan hampir mati 0.28 seperti dulu!) */
  ribMat.uniforms.uA.value = WIND.a * (1 - 0.30 * U.uNight.value) * (0.58 + 0.42 * zoomWind);
  const vpH = Math.max(1, innerHeight);
  const vh = viewH(CAM.cur.zoom), bx = Math.min(vh * 0.85, SW * 0.46), ppm = vh / vpH, pos = ribGeo.attributes.position.array, at = ribGeo.attributes.aR.array;
  /* Kecepatan aliran angin bereaksi penuh pada Hujan & Badai (16 -> 26 -> 40!) */
  const K = 16.5 * (1 + anyR * 0.55 + stK * 0.85);
  const gustThr = Math.max(0.03, 0.18 - anyR * 0.12 - stK * 0.14);
  _activeCells.length = 0;
  for (let i = 0; i < 8; i++) { const c = U.uRainCell.value[i]; if (c.w > 0.16) _activeCells.push(c); }
  const push = U.uPush.value, pushOn = push.z > 0.04, pushR = push.w * 1.8;
  for (let l = 0; l < WIND.L.length; l++) {
    const q = WIND.L[l];
    if (!q._init) { q._init = true; _spawnWind(q, bx, t, gustThr); q.age = R() * 3; }
    if (!q.alive) { if (R() < dt * (2.2 + stK * 2.5)) _spawnWind(q, bx, t, gustThr); }
    else { q.age += dt; const h = q.P[0], w = windAt(h[0], h[1], t);
      /* Interelasi kursor: sapuan tangan ikut membelokkan & mengaduk aliran angin kota! */
      let px = 0, pz = 0;
      if (pushOn) {
        const pdx = h[0] - push.x, pdz = h[1] - push.y, pl = Math.hypot(pdx, pdz);
        if (pl < pushR) { const pk = (1 - pl / pushR) * push.z * 0.45; px = pdx / (pl + 1) * pk; pz = pdz / (pl + 1) * pk; }
      }
      const sp = Math.hypot(w[0] + px, w[1] + pz);
      const nx = Math.max(SX0 + 8, Math.min(SX1 - 8, h[0] + (w[0] + px) * K * dt)), nz = Math.max(SZ0 + 8, Math.min(SZ1 - 8, h[1] + (w[1] + pz) * K * dt));
      q.acc += dt;
      if (q.acc > 0.075) { q.acc = 0; const tail = q.P.pop(); tail[0] = nx; tail[1] = nz; q.P.unshift(tail); }
      else { q.P[0][0] = nx; q.P[0][1] = nz; }
      const B = windBase(nx, nz); if (!_inSlab(nx, nz, _windPad) || solidAt(nx, nz, q.y) || q.age > q.life || Math.abs(nx - CAM.cur.x) > bx * 1.35 || Math.abs(nz - CAM.cur.z) > bx * 1.35) q.dying = 1;
      /* Efek Venturi: filamen menyala lebih tegas saat melesat melalui celah gedung pencakar langit (sp tinggi)! */
      const venturi = Math.min(1.45, 0.55 + sp * 0.72);
      q.f = Math.min(1, q.age / 0.75) * (q.dying ? Math.max(0, (q.fade = (q.fade ?? 1) - dt * 1.8)) : 1) * venturi * (1 - 0.42 * B[2]) * _edgeMask(nx, nz);
      if (q.dying && q.fade <= 0) { q.dying = 0; q.fade = 1; _spawnWind(q, bx, t, gustThr); } }
    const W0 = Math.max(0.45, (3.4 + stK * 1.4) * ppm);
    for (let m = 0; m < MP; m++) { const P = q.P[m], A = q.P[m > 0 ? m - 1 : 0], Bq = q.P[m < MP - 1 ? m + 1 : MP - 1]; let tx = A[0] - Bq[0], tz = A[1] - Bq[1]; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
      const s = m / (MP - 1), wd = W0 * (0.28 + 0.72 * Math.sin(Math.PI * Math.min(1, s * 1.35 + 0.06))), y = (q.y || 26) + Math.sin(s * 4.2 + t * 1.3 + (q.ph || 0)) * (0.75 + stK * 0.6);
      const o = (l * MP + m) * 6; pos[o] = P[0] - tz * wd; pos[o + 1] = y; pos[o + 2] = P[1] + tx * wd; pos[o + 3] = P[0] + tz * wd; pos[o + 4] = y; pos[o + 5] = P[1] - tx * wd;
      at[o + 2] = at[o + 5] = q.alive ? (q.f || 0) * _edgeMask(P[0], P[1]) : 0; }
  }
  ribGeo.attributes.position.needsUpdate = true; ribGeo.attributes.aR.needsUpdate = true; }
/* ---------- [WIND SNAKE] VARIASI ANGIN: "garis ular" (lapisan TAMBAHAN, micro-streamlines di atas tetap utuh) ----------
   Sedikit (3–5), panjang, meliuk, lahir & lenyap: ekor tumbuh dari titik lahir, lalu kepala berhenti & ekor menyusul.
   Setinggi atap (45–75 m), arah = medan angin lokal + liukan sinus lateral; kecepatan dijamin minimal ±90 px/s di LAYAR sehingga terbaca di
   semua zoom (micro-streamline lama bergerak dengan kecepatan dunia -> hanya ±15 px). Interelasi: frekuensi lahir naik dengan kekuatan angin &
   badai, warna ikut ribMat (siang gading, sore emas, hujan perak, malam indigo + lampu kota), meredup di malam, ikut tombol angin. */
const NSN = REDUCED ? 0 : T3(3, 4, 5), MSN = 40, SNK = { L: [], cool: 0.6 };
const snGeo = new THREE.BufferGeometry(); { const pos = new Float32Array(Math.max(1, NSN) * MSN * 6), at = new Float32Array(Math.max(1, NSN) * MSN * 6), idx = [];
  for (let l = 0; l < NSN; l++) for (let m = 0; m < MSN; m++) { const b0 = (l * MSN + m) * 2; at.set([m / (MSN - 1), -1, 0, m / (MSN - 1), 1, 0], b0 * 3); if (m < MSN - 1) idx.push(b0, b0 + 1, b0 + 2, b0 + 1, b0 + 3, b0 + 2); }
  snGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); snGeo.setAttribute('aR', new THREE.BufferAttribute(at, 3).setUsage(THREE.DynamicDrawUsage)); snGeo.setIndex(idx); }
const snMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, uA: { value: 0 }, uStormK: cloudU.uStormK }, vertexShader: ribMat.vertexShader, fragmentShader: ribMat.fragmentShader });
const snMesh = new THREE.Mesh(snGeo, snMat); snMesh.frustumCulled = false; snMesh.layers.set(1); snMesh.renderOrder = 3; snMesh.visible = false; scene.add(snMesh);
for (let l = 0; l < NSN; l++) SNK.L.push({ alive: 0, dying: 0, P: Array.from({ length: MSN }, () => [0, 0]), y: 60, age: 0, life: 5, acc: 0, ph: 0, om: 2, am: 0.5, f: 0 });
function stepSnake(dt, t) {
  if (!NSN) return; const z = CAM.cur.zoom, stK = cloudU.uStormK.value || 0, anyR = ENV.anyRain || 0;
  const stormBoost = Math.max(stK * 0.85, Math.min(0.65, anyR * 0.55));
  const on = Math.max(WIND.a * THREE.MathUtils.smoothstep(z, 0.45, 0.9), stormBoost * THREE.MathUtils.smoothstep(z, 0.28, 0.72));
  snMesh.visible = on > 0.01; if (!snMesh.visible) return;
  const wz = U.uWind.value.z, night = U.uNight.value;
  snMat.uniforms.uA.value = on * (1 - 0.45 * night);
  const vpH = Math.max(1, innerHeight);
  const vh = viewH(z), ppm = vh / vpH, bx = Math.min(vh * 0.8, SW * 0.46), pxV = ppm * (90 + 52 * stK + 28 * anyR), pos = snGeo.attributes.position.array, at = snGeo.attributes.aR.array;
  let nA = 0; for (let i = 0; i < SNK.L.length; i++) if (SNK.L[i].alive && !SNK.L[i].dying) nA++;
  const nMax = Math.min(NSN, Math.round(2 + 2.2 * Math.min(1.4, wz) + 2.5 * stK));
  SNK.cool -= dt * (0.55 + 0.6 * wz + stK * 1.35 + anyR * 0.45);
  _activeCells.length = 0;
  for (let i = 0; i < 8; i++) { const c = U.uRainCell.value[i]; if (c.w > 0.20) _activeCells.push(c); }
  if (SNK.cool <= 0 && nA < nMax) {
    let q = null; for (let i = 0; i < SNK.L.length; i++) if (!SNK.L[i].alive) { q = SNK.L[i]; break; }
    SNK.cool = (_activeCells.length ? 0.75 : 1.2) + R() * 1.9;
    if (q) for (let k = 0; k < 10; k++) {
      let x, zz;
      if (_activeCells.length && (R() < 0.70 || WIND.a < 0.05)) {
        const rc = _activeCells[Math.floor(R() * _activeCells.length)];
        const ang = R() * 6.2831, rad = Math.sqrt(R()) * rc.z * 1.05;
        x = rc.x + Math.cos(ang) * rad; zz = rc.y + Math.sin(ang) * rad;
      } else {
        x = CAM.cur.x + (R() * 2 - 1) * bx * 0.85; zz = CAM.cur.z + (R() * 2 - 1) * bx * 0.85;
      }
      const y = 38 + R() * 34;
      if (x < SX0 + 40 || x > SX1 - 40 || zz < SZ0 + 40 || zz > SZ1 - 40 || solidAt(x, zz, y)) continue;
      for (let m = 0; m < MSN; m++) { q.P[m][0] = x; q.P[m][1] = zz; }
      q.alive = 1; q.dying = 0; q.y = y; q.age = 0; q.life = 4.5 + R() * 3.5; q.acc = 0; q.ph = R() * 6.28; q.om = 1.6 + R() * 1.2; q.am = 0.4 + R() * 0.3; q.f = 0; break; } }
  for (let l = 0; l < SNK.L.length; l++) {
    const q = SNK.L[l];
    if (q.alive) { q.age += dt; const h = q.P[0], w = windAt(h[0], h[1], t);
      let vx = w[0] * 16.5, vz = w[1] * 16.5; const vl = Math.hypot(vx, vz) || 1e-4; if (vl < pxV) { vx *= pxV / vl; vz *= pxV / vl; }
      const mw = Math.sin(q.age * q.om + q.ph) * q.am * (1 + 0.6 * gustAt(h[0], h[1], t)); { const ox = vx, oz = vz; vx = ox - oz * mw; vz = oz + ox * mw; }
      const nx = q.dying ? h[0] : h[0] + vx * dt, nz = q.dying ? h[1] : h[1] + vz * dt;
      q.acc += dt;
      if (q.acc > (q.dying ? 0.03 : 0.06)) { q.acc = 0; const tail = q.P.pop(); tail[0] = nx; tail[1] = nz; q.P.unshift(tail); }
      else { q.P[0][0] = nx; q.P[0][1] = nz; }
      if (!q.dying && (q.age > q.life || solidAt(nx, nz, q.y) || Math.abs(nx - CAM.cur.x) > bx * 1.3 || Math.abs(nz - CAM.cur.z) > bx * 1.3 || nx < SX0 + 20 || nx > SX1 - 20 || nz < SZ0 + 20 || nz > SZ1 - 20)) q.dying = 1;
      const tail = q.P[MSN - 1]; q.f = Math.min(1, q.age / 0.6) * (q.dying ? Math.min(1, Math.hypot(h[0] - tail[0], h[1] - tail[1]) / (ppm * 60)) : 1);
      if (q.dying && Math.hypot(h[0] - tail[0], h[1] - tail[1]) < ppm * 1.5) q.alive = 0; }
    const W0 = Math.max(0.35, (2.8 + stK * 1.2) * ppm);
    for (let m = 0; m < MSN; m++) { const P = q.P[m], A = q.P[m > 0 ? m - 1 : 0], Bq = q.P[m < MSN - 1 ? m + 1 : MSN - 1]; let tx = A[0] - Bq[0], tz = A[1] - Bq[1]; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
      const s = m / (MSN - 1), wd = W0 * (0.3 + 0.7 * Math.sin(Math.PI * Math.min(1, s * 1.3 + 0.08))), y = (q.y || 60) + Math.sin(s * 3.6 + t * 1.1 + (q.ph || 0)) * 1.2, o = (l * MSN + m) * 6;
      pos[o] = P[0] - tz * wd; pos[o + 1] = y; pos[o + 2] = P[1] + tx * wd; pos[o + 3] = P[0] + tz * wd; pos[o + 4] = y; pos[o + 5] = P[1] - tx * wd; at[o + 2] = at[o + 5] = q.alive ? q.f : 0; }
  }
  snGeo.attributes.position.needsUpdate = true; snGeo.attributes.aR.needsUpdate = true; }
/* ---------- SAPUAN ANGIN KURSOR: kursor = tangan yang menyapu di atas maket ----------
   Jejak 16 titik (ring buffer) di bidang tajuk (y 6 m, bukan tanah: di iso, titik tanah di balik gedung tinggi ≠ yang ditunjuk mata).
   Tiap titik mendorong SEARAH gerak kursor (+30% menyibak ke samping), meluruh ±0,6 s. Pohon, rumput, air membaca pushAt() yang sama.
   Sapuan cepat melahirkan pita angin pendek setinggi tajuk yang lalu dibelokkan angin lokal dan mati saat menabrak gedung.
   Jagaan: mati saat drag/pinch/pan, kursor di luar kanvas (panel UI), sentuhan (tak ada hover), reduced-motion, zoom jauh, tab kembali aktif (dt besar),
   lompatan kursor (masuk ulang kanvas), sinar sejajar cakrawala di perspektif. Kecepatan diukur di LAYAR, arah dihitung dari dua titik dengan kamera
   frame ini: pan inersia / zoom roda / rotasi tidak terbaca sebagai sapuan. Kekuatan per titik dibatasi, total dibatasi di shader. */
const SWEEP = { P: Array.from({ length: 16 }, () => ({ x: 0, z: 0, fx: 0, fz: 0, s: 0 })), i: 0, has: 0, hasLast: false, lastX: 0, lastY: 0, cool: 0, off: REDUCED };
const sweepPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -6), _swA = new THREE.Vector3(), _swB = new THREE.Vector3();
const canopyAt = (sx, sy, out) => { const vpW = Math.max(1, innerWidth), vpH = Math.max(1, innerHeight); ndc.set(sx / vpW * 2 - 1, -(sy / vpH) * 2 + 1); ray.setFromCamera(ndc, ctx.state.cam); return ray.ray.intersectPlane(sweepPlane, out); };
const NST = GPU.tier ? 8 : 0, MST = 14, STK = [];
const stGeo = new THREE.BufferGeometry(); { const pos = new Float32Array(Math.max(1, NST) * MST * 6), at = new Float32Array(Math.max(1, NST) * MST * 6), idx = [];
  for (let l = 0; l < NST; l++) for (let m = 0; m < MST; m++) { const b0 = (l * MST + m) * 2; at.set([m / (MST - 1), -1, 0, m / (MST - 1), 1, 0], b0 * 3); if (m < MST - 1) idx.push(b0, b0 + 1, b0 + 2, b0 + 1, b0 + 3, b0 + 2); }
  stGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); stGeo.setAttribute('aR', new THREE.BufferAttribute(at, 3).setUsage(THREE.DynamicDrawUsage)); stGeo.setIndex(idx); }
const stMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, uA: { value: 1 }, uStormK: cloudU.uStormK }, vertexShader: ribMat.vertexShader, fragmentShader: ribMat.fragmentShader });
const stMesh = new THREE.Mesh(stGeo, stMat); stMesh.frustumCulled = false; stMesh.layers.set(1); stMesh.renderOrder = 3; stMesh.visible = false; scene.add(stMesh);
for (let l = 0; l < NST; l++) STK.push({ alive: 0, P: Array.from({ length: MST }, () => [0, 0]), y: 6, ux: 1, uz: 0, v: 0, age: 0, life: 1, acc: 0, f: 0, ph: 0, dying: 0, fade: 1 });
function spawnStreak(x, z, ux, uz, R, k) {
  if (SWEEP.cool > 0) return;
  let q = null; for (let i = 0; i < STK.length; i++) if (!STK[i].alive) { q = STK[i]; break; }
  if (!q) return; SWEEP.cool = 0.09;
  const _sHash = (n) => { const s = Math.sin((x * 0.137 + z * 0.293 + (ctx.state.frame || 0) * 1.73 + n * 19.31) * 12.9898) * 43758.5453; return s - Math.floor(s); };
  const lat = (_sHash(1) * 2 - 1) * R * 0.55, hx = x - uz * lat, hz = z + ux * lat, y = 5 + _sHash(2) * 7;
  if (solidAt(hx, hz, y)) return; /* lahir di dalam gedung: tidak */
  for (let m = 0; m < MST; m++) { q.P[m][0] = hx; q.P[m][1] = hz; }
  q.alive = 1; q.y = y; q.ux = ux; q.uz = uz; q.v = R * (1.8 + 0.5 * k); q.age = 0; q.life = 0.9 + _sHash(3) * 0.6; q.acc = 0; q.f = 0; q.ph = _sHash(4) * 6.28; q.dying = 0; q.fade = 1;
}
function stepStreaks(dt, t) {
  if (!NST) return; let any = 0; const vpH = Math.max(1, innerHeight), vh = viewH(CAM.cur.zoom), ppm = vh / vpH, pos = stGeo.attributes.position.array, at = stGeo.attributes.aR.array, W0 = Math.max(0.12, 2.4 * ppm);
  stMat.uniforms.uA.value = 1 - 0.75 * U.uNight.value;
  for (let l = 0; l < STK.length; l++) {
    const q = STK[l];
    if (q.alive) { any = 1; q.age += dt; const h = q.P[0], w = windAt(h[0], h[1], t), b = Math.min(1, q.age / q.life);
      const dx = q.ux * q.v * (1 - b) + w[0] * 11 * b, dz = q.uz * q.v * (1 - b) + w[1] * 11 * b;
      const nx = Math.max(SX0 + 6, Math.min(SX1 - 6, h[0] + dx * dt)), nz = Math.max(SZ0 + 6, Math.min(SZ1 - 6, h[1] + dz * dt));
      q.acc += dt;
      if (q.acc > 0.035) { q.acc = 0; const tail = q.P.pop(); tail[0] = nx; tail[1] = nz; q.P.unshift(tail); }
      else { q.P[0][0] = nx; q.P[0][1] = nz; }
      if (solidAt(nx, nz, q.y) || q.age > q.life || nx <= SX0 + 10 || nx >= SX1 - 10 || nz <= SZ0 + 10 || nz >= SZ1 - 10) q.dying = 1;
      if (q.dying) q.fade -= dt * 3; q.f = Math.min(1, q.age / 0.12) * Math.max(0, q.fade) * (1 - 0.5 * b);
      if (q.fade <= 0) q.alive = 0; }
    for (let m = 0; m < MST; m++) { const P = q.P[m], A = q.P[m > 0 ? m - 1 : 0], Bq = q.P[m < MST - 1 ? m + 1 : MST - 1]; let tx = A[0] - Bq[0], tz = A[1] - Bq[1]; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
      const s = m / (MST - 1), wd = W0 * (0.3 + 0.7 * Math.sin(Math.PI * Math.min(1, s * 1.5 + 0.1))), y = (q.y || 0) + Math.sin(s * 4 + t * 2 + (q.ph || 0)) * 0.25, o = (l * MST + m) * 6;
      pos[o] = P[0] - tz * wd; pos[o + 1] = y; pos[o + 2] = P[1] + tx * wd; pos[o + 3] = P[0] + tz * wd; pos[o + 4] = y; pos[o + 5] = P[1] - tx * wd; at[o + 2] = at[o + 5] = q.alive ? q.f : 0; }
  }
  stMesh.visible = !!any; if (any) { stGeo.attributes.position.needsUpdate = true; stGeo.attributes.aR.needsUpdate = true; }
}
function stepSweep(dt, t, vh, z) {
  const S = SWEEP, R = THREE.MathUtils.clamp(vh * 0.06, 5, 45), dk = Math.exp(-dt * 1.7); S.cool -= dt;
  for (let i = 0; i < 16; i++) { const p = S.P[i]; p.s *= dk; p.fx *= dk; p.fz *= dk; }
  const vpW = Math.max(1, innerWidth), vpH = Math.max(1, innerHeight);
  const ok = !S.off && MOUSE.in && MOUSE.type !== 'touch' && ptrs.size === 0 && z > 1.1 && dt < 0.25 && !document.hidden;
  if (!ok) {
    S.hasLast = false;
    if (S.has && S.P[S.i].s > 0.02) { MOUSE.gx = S.P[S.i].x; MOUSE.gz = S.P[S.i].z; }
  } else {
    const sx = MOUSE.x, sy = MOUSE.y;
    if (S.hasLast) {
      const dpx = Math.hypot(sx - S.lastX, sy - S.lastY);
      if (dpx > Math.min(vpW, vpH) * 0.3) S.has = 0; /* lompatan, bukan sapuan */
      else if (dpx > 0.5 && canopyAt(S.lastX, S.lastY, _swA) && canopyAt(sx, sy, _swB)) {
        MOUSE.gx = _swB.x; MOUSE.gz = _swB.z;
        const gx = _swB.x - _swA.x, gz = _swB.z - _swA.z, gl = Math.hypot(gx, gz), k = THREE.MathUtils.clamp((dpx / Math.max(dt, 1 / 240) - 120) / 1400, 0, 1) * 3.2;
        if (gl > 1e-4 && gl < R * 4 && k > 0 && Math.abs(_swB.x - CAM.cur.x) < vh * 3 && Math.abs(_swB.z - CAM.cur.z) < vh * 3) { const ux = gx / gl, uz = gz / gl;
          if (!S.has || Math.hypot(_swB.x - S.P[S.i].x, _swB.z - S.P[S.i].z) > R * 0.4) { S.i = (S.i + 1) % 16; S.has = 1; S.P[S.i].s = 0; }
          const q = S.P[S.i]; q.x = _swB.x; q.z = _swB.z; q.s = Math.max(q.s, k); q.fx = ux * q.s; q.fz = uz * q.s;
          if (k > 1.5 && z > 1.8) spawnStreak(_swB.x, _swB.z, ux, uz, R, k); }
      } else if (S.has && S.P[S.i].s > 0.02) {
        MOUSE.gx = S.P[S.i].x; MOUSE.gz = S.P[S.i].z;
      }
    } else if (canopyAt(sx, sy, _swB)) {
      MOUSE.gx = _swB.x; MOUSE.gz = _swB.z;
    }
    S.hasLast = true; S.lastX = sx; S.lastY = sy;
  }
  let mx = 0, x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
  for (let i = 0; i < 16; i++) {
    const p = S.P[i];
    if (p.s < 0.02) p.s = p.fx = p.fz = 0;
    else { mx = Math.max(mx, p.s); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
    U.uTrail.value[i].set(p.x, p.z, p.fx, p.fz);
  }
  U.uPush.value.set(MOUSE.gx, MOUSE.gz, mx, R); U.uTrailB.value.set(x0 - R, z0 - R, x1 + R, z1 + R);
  stepStreaks(dt, t);
}

function placeScrim() {
  const topEl = $('#top'); if (!topEl) return;
  const b = topEl.getBoundingClientRect();
  const topH = Math.min(0.4, (b.bottom + 10) / Math.max(1, innerHeight));
  TILTS.forEach(p => { if (p?.uniforms?.uTopH) p.uniforms.uTopH.value = topH; });
  if (GRADE?.uniforms?.uTopH) GRADE.uniforms.uTopH.value = topH;
}
const _drawSz = new THREE.Vector2();
function syncResizeUniforms(vpW, vpH) {
  renderer.getDrawingBufferSize(_drawSz);
  const tiltDpr = Math.max(1.0, Math.min(1.5, CFG.dpr));
  TILTS.forEach(p => {
    if (!p?.uniforms) return;
    if (p.uniforms.uRes) p.uniforms.uRes.value.copy(_drawSz);
    if (p.uniforms.uMaxPx) p.uniforms.uMaxPx.value = CFG.tilt.maxPx * tiltDpr;
  });
  sscsPass.uniforms.uRes.value.copy(_drawSz); GRADE.uniforms.uRes.value.copy(_drawSz); animeWorld.resize(vpW, vpH, CFG.dpr);
  if (ctx.resizeWaterRefl) ctx.resizeWaterRefl(vpW, vpH);
  OL.forEach(o => { o.front.material.resolution.set(vpW, vpH); o.back.material.resolution.set(vpW, vpH); });
  placeScrim();
}
let _dScale = 1, _rsW = 0, _rsH = 0, _lastResizeAt = -1e9, _dprChgAt = -1e9;
/* Lock initial DPR ceiling so shrinking the browser window NEVER escalates render resolution upward. */
const _baseDprCap = CFG.dpr;
const dprFor = (scale, w = innerWidth, h = innerHeight) => Math.min(
  _baseDprCap,
  resolveDpr({
    native: window.devicePixelRatio || 1,
    cssW: w, cssH: h,
    dprMax: Math.min(CFG.dprMax, _baseDprCap),
    dprFloor: Math.min(CFG.dprFloor, _baseDprCap),
    pxBudget: CFG.pxBudget,
    scale,
  })
);
/* Every render target is reallocated on a size or DPR change, so this is the only path allowed to do it and it is a no-op when neither changed. */
function resize() {
  const vv = window.visualViewport;
  const vpW = Math.max(1, Math.round(innerWidth || vv?.width || 1));
  const vpH = Math.max(1, Math.round(innerHeight || vv?.height || 1));
  const d = dprFor(_dScale, vpW, vpH);
  _lastResizeAt = performance.now();
  if (vpW === _rsW && vpH === _rsH && d === CFG.dpr) return false;
  if (d !== CFG.dpr) _dprChgAt = _lastResizeAt;
  _rsW = vpW; _rsH = vpH; CFG.dpr = d;
  renderer.setDrawingBufferSize(vpW, vpH, d);
  renderer.domElement.style.width = vpW + 'px'; renderer.domElement.style.height = vpH + 'px';
  composer._pixelRatio = d; composer.setSize(vpW, vpH);
  syncResizeUniforms(vpW, vpH);
  updateFpsTitle();
  return true;
}
/* Trailing debounce, but a continuous drag still lands at most ~3x/s so the canvas never stays stretched for the whole gesture. */
let _resizeTimer = 0;
const scheduleResize = (delayMs = 100) => {
  const overdue = performance.now() - _lastResizeAt > 320;
  if (_resizeTimer && overdue) return;
  if (_resizeTimer) clearTimeout(_resizeTimer);
  _resizeTimer = setTimeout(() => { _resizeTimer = 0; resize(); }, overdue ? Math.min(delayMs, 40) : delayMs);
};
const _resizeScope = ctx.resources?.createScope?.('resize-guard');
addEventListener('resize', () => scheduleResize(100));
addEventListener('orientationchange', () => scheduleResize(160));
if (window.visualViewport) window.visualViewport.addEventListener('resize', () => scheduleResize(120));
if (typeof ResizeObserver !== 'undefined' && document.documentElement) {
  const _ro = new ResizeObserver(() => scheduleResize(60));
  _ro.observe(document.documentElement);
  _resizeScope?.trackCleanup?.(() => _ro.disconnect());
}
/* Browser zoom and dragging the window to another monitor change devicePixelRatio; a resolution query only matches one value, so re-arm it on every change. */
let _dprMq = null;
const onDprChange = () => { armDprWatch(); scheduleResize(80); };
function armDprWatch() {
  if (typeof matchMedia !== 'function') return;
  _dprMq?.removeEventListener?.('change', onDprChange);
  _dprMq = matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
  _dprMq.addEventListener?.('change', onDprChange);
}
armDprWatch();
_resizeScope?.trackCleanup?.(() => _dprMq?.removeEventListener?.('change', onDprChange));

const clock = new THREE.Clock(); ctx.state.fpsAcc = 0; ctx.state.fpsN = 0; ctx.state.frame = 0; let lastG = null;
/* ---------- AQ 3.0: DUAL CPU/GPU ANTI-PANIC GOVERNOR + EXT_disjoint_timer_query_webgl2 24-QUERY RING ---------- */
const AQ = { t0: performance.now(), last: performance.now(), acc: 0, n: 0, lvl: 0, cpuLvl: 0, good: 0, cpuBad: 0, cpuGood: 0, off: /noaq/.test(location.search), base: { vol: CFG.vol, ao: CFG.ao, dynEvery: CFG.dynEvery, volN: CFG.volN, cloudSteps: CFG.cloudSteps, cloudMaxPerPx: CFG.cloudMaxPerPx, cirrusLayers: CFG.cirrusLayers }, floor: 0, upAt: -1e9, aoK: CFG.ao ? 1 : 0, volK: CFG.vol ? 1 : 0, gpuMs: 0, cpuMs: 0, shadowGpuMs: 0, postGpuMs: 0, passGpuMs: {}, gpuAcc: 0, gpuN: 0, cpuAcc: 0, cpuN: 0 };
window.__passGpuMs = AQ.passGpuMs;
const _gpuGl = renderer.getContext();
let _gpuTimerExt = null;
try {
  if (_gpuGl && typeof _gpuGl.createQuery === 'function' && GPU.timerQuery !== false) {
    _gpuTimerExt = _gpuGl.getExtension('EXT_disjoint_timer_query_webgl2') || null;
  }
} catch (_) { _gpuTimerExt = null; }
const _gpuRing = [];
let _gpuCursor = 0, _gpuActive = -1, _gpuPollFrame = -1;
function gpuTimerReset() {
  if (_gpuGl && !_gpuGl.isContextLost?.()) {
    for (let i = 0; i < _gpuRing.length; i++) {
      try { if (_gpuRing[i]?.q) _gpuGl.deleteQuery(_gpuRing[i].q); } catch (_) {}
    }
  }
  _gpuPollFrame = -1;
  _gpuRing.length = 0;
  _gpuCursor = 0;
  _gpuActive = -1;
  AQ.gpuMs = 0; AQ.shadowGpuMs = 0; AQ.postGpuMs = 0; AQ.passGpuMs = window.__passGpuMs = {}; AQ.gpuAcc = 0; AQ.gpuN = 0;
}
if (renderer.domElement) {
  renderer.domElement.addEventListener('webglcontextlost', () => { gpuTimerReset(); }, false);
}
function _gpuTimerPoll() {
  if (!_gpuTimerExt || !_gpuGl) return;
  if (ctx.state.contextLost || _gpuGl.isContextLost?.()) { gpuTimerReset(); return; }
  try {
    const disjoint = _gpuGl.getParameter(_gpuTimerExt.GPU_DISJOINT_EXT);
    for (let i = 0; i < _gpuRing.length; i++) {
      const slot = _gpuRing[i];
      if (!slot.pending) continue;
      if (disjoint) slot.disjoint = true;
      const avail = _gpuGl.getQueryParameter(slot.q, _gpuGl.QUERY_RESULT_AVAILABLE);
      if (!avail) continue;
      slot.pending = false;
      const bad = disjoint || slot.disjoint;
      slot.disjoint = false;
      if (!bad) {
        const ns = _gpuGl.getQueryParameter(slot.q, _gpuGl.QUERY_RESULT);
        const ms = ns * 1e-6;
        if (Number.isFinite(ms) && ms >= 0 && ms < 250) {
          AQ.passGpuMs[slot.tag] = +(AQ.passGpuMs[slot.tag] > 0 ? AQ.passGpuMs[slot.tag] * 0.85 + ms * 0.15 : ms).toFixed(2);
          if (slot.tag === 'cityShadow' || slot.tag === 'dynShadow' || slot.tag === 'sunShadow' || slot.tag === 'shadow') {
            const shSum = (AQ.passGpuMs.cityShadow || 0) + (AQ.passGpuMs.dynShadow || 0) + (AQ.passGpuMs.sunShadow || 0);
            AQ.shadowGpuMs = shSum > 0 ? shSum : (AQ.shadowGpuMs > 0 ? AQ.shadowGpuMs * 0.85 + ms * 0.15 : ms);
          } else if (slot.tag === 'post') {
            AQ.postGpuMs = AQ.postGpuMs > 0 ? AQ.postGpuMs * 0.85 + ms * 0.15 : ms;
            const shSum = (AQ.passGpuMs.cityShadow || 0) + (AQ.passGpuMs.dynShadow || 0) + (AQ.passGpuMs.sunShadow || 0);
            AQ.shadowGpuMs = shSum;
            const tot = AQ.shadowGpuMs + AQ.postGpuMs;
            AQ.gpuMs = AQ.gpuMs > 0 ? AQ.gpuMs * 0.85 + tot * 0.15 : tot;
            AQ.gpuAcc += tot; AQ.gpuN++;
          } else if (slot.tag === 'grade') {
            let pSum = 0;
            for (let ki = 0; ki < _PASS_GPU_KEYS.length; ki++) pSum += (AQ.passGpuMs[_PASS_GPU_KEYS[ki]] || 0);
            AQ.postGpuMs = AQ.postGpuMs > 0 ? AQ.postGpuMs * 0.85 + pSum * 0.15 : pSum;
            const shSum = (AQ.passGpuMs.cityShadow || 0) + (AQ.passGpuMs.dynShadow || 0) + (AQ.passGpuMs.sunShadow || 0);
            AQ.shadowGpuMs = shSum;
            const tot = AQ.shadowGpuMs + AQ.postGpuMs;
            AQ.gpuMs = AQ.gpuMs > 0 ? AQ.gpuMs * 0.85 + tot * 0.15 : tot;
            AQ.gpuAcc += tot; AQ.gpuN++;
          }
        }
      }
    }
  } catch (_) {
    gpuTimerReset();
    _gpuTimerExt = null;
  }
}
function gpuTimerBegin(tag = 'post') {
  if (!_gpuTimerExt || !_gpuGl || ctx.state.contextLost || _gpuGl.isContextLost?.()) return false;
  // Query availability cannot advance inside one synchronous render.
  if (_gpuPollFrame !== ctx.state.frame) {
    _gpuPollFrame = ctx.state.frame;
    _gpuTimerPoll();
  }
  if (!_gpuTimerExt || _gpuActive >= 0) return false;
  try {
    if (_gpuRing.length < 48) {
      for (let i = _gpuRing.length; i < 48; i++) {
        const q = _gpuGl.createQuery();
        if (!q) { gpuTimerReset(); _gpuTimerExt = null; return false; }
        _gpuRing.push({ q, pending: false, disjoint: false, tag: 'post' });
      }
    }
    let idx = -1;
    for (let k = 0; k < _gpuRing.length; k++) {
      const c = (_gpuCursor + k) % _gpuRing.length;
      if (!_gpuRing[c].pending) { idx = c; break; }
    }
    if (idx < 0) return false;
    const slot = _gpuRing[idx];
    slot.disjoint = false;
    slot.tag = tag;
    _gpuGl.beginQuery(_gpuTimerExt.TIME_ELAPSED_EXT, slot.q);
    _gpuActive = idx;
    _gpuCursor = (idx + 1) % _gpuRing.length;
    return true;
  } catch (_) {
    gpuTimerReset();
    _gpuTimerExt = null;
    return false;
  }
}
function gpuTimerEnd() {
  if (_gpuActive < 0) return;
  const idx = _gpuActive;
  _gpuActive = -1;
  if (!_gpuTimerExt || !_gpuGl || ctx.state.contextLost || _gpuGl.isContextLost?.()) { gpuTimerReset(); return; }
  try {
    _gpuGl.endQuery(_gpuTimerExt.TIME_ELAPSED_EXT);
    if (_gpuRing[idx]) _gpuRing[idx].pending = true;
  } catch (_) {
    gpuTimerReset();
    _gpuTimerExt = null;
  }
}
function updateFpsTitle() {
  const el = $('#fps');
  if (!el) return;
  const wgpu = GPU.webgpu?.probed ? ` · WebGPU:${GPU.webgpu.vendor || 'ok'}` : '';
  const gpuTxt = AQ.gpuMs > 0 ? ` · GPU ${AQ.gpuMs.toFixed(1)}ms` : '';
  const cpuTxt = AQ.cpuMs > 0 ? ` · CPU ${AQ.cpuMs.toFixed(1)}ms` : '';
  el.title = `${GPU.profile} · T${GPU.tier} (${GPU.name}, ${GPU.cores}c${wgpu}) · AQ G${AQ.lvl}/C${AQ.cpuLvl}${cpuTxt}${gpuTxt} · DPR ${CFG.dpr.toFixed(2)} · MSAA ${CFG.msaa}x · SH ${CFG.shadow}/${CFG.dynShadow}`;
}
function applyPendD() {
  const s = AQ.pendD; AQ.pendD = 0;
  if (!s) return;
  _dScale = s;
  resize();
}
function applyQ(l) {
  AQ.lvl = l;
  /* Progressive GPU shedding across L0..L3: shed heavy raymarch/bokeh passes BEFORE touching DPR, never kill godrays! */
  CFG.vol = AQ.base.vol;
  CFG.ao = l >= 3 ? false : AQ.base.ao;
  const vFloor = CFG.mobileLite ? 0 : Math.min(AQ.base.volN, 12);
  CFG.volN = l >= 3 ? Math.max(vFloor, AQ.base.volN - 4)
    : l >= 2 ? Math.min(AQ.base.volN, Math.max(vFloor, AQ.base.volN - 3))
    : l >= 1 ? Math.min(AQ.base.volN, Math.max(vFloor, AQ.base.volN - 2))
    : AQ.base.volN;
  /* Adaptive optical DoF aperture tap count: 16-tap full (L0..L1) -> 8-tap lite (L2..L3 / mobileLite), zero popping! */
  const bq = (CFG.mobileLite || l >= 2) ? 0.5 : 1.0;
  TILTS.forEach(p => { if (p?.uniforms?.uBokehQuality) p.uniforms.uBokehQuality.value = bq; });
  CFG.dynEvery = AQ.base.dynEvery + Math.max(l >= 2 ? 2 : l >= 1 ? 1 : 0, AQ.cpuLvl || 0);
  /* Keep cloud march steps >= 24 on desktop (or >= 14 on mobileLite) and NEVER clamp above AQ.base.cloudSteps! */
  const clFloor = CFG.mobileLite ? 14 : 24;
  CFG.cloudSteps = Math.min(
    AQ.base.cloudSteps,
    l >= 3 ? Math.max(clFloor, Math.round(AQ.base.cloudSteps * 0.84))
      : l >= 2 ? Math.max(clFloor, Math.round(AQ.base.cloudSteps * 0.90))
      : l >= 1 ? Math.max(clFloor, Math.round(AQ.base.cloudSteps * 0.95))
      : AQ.base.cloudSteps
  );
  CFG.cloudMaxPerPx = l >= 3 ? 2 : AQ.base.cloudMaxPerPx;
  CFG.cirrusLayers = l >= 2 ? 1 : AQ.base.cirrusLayers;
  const targetCloudSc = l >= 3 ? 0.90 : l >= 2 ? 0.94 : l >= 1 ? 0.98 : 1.0;
  /* Defer cloud RT resize until camera settles so AQ transitions NEVER cause mid-pan GPU FBO stalls! */
  if (cloudOvlPass?.setScale) {
    if (isCamMovingForShadow()) AQ.pendCloudSc = targetCloudSc;
    else { AQ.pendCloudSc = 0; cloudOvlPass.setScale(targetCloudSc); _dprChgAt = performance.now(); }
  }
  /* Consistent locked DPR: AQ sheds GPU cost via cloud/vol/GTAO/cadence ONLY, NEVER mutating render DPR mid-session! */
  _dScale = 1.0;
  AQ.pendD = 0;
  updateFpsTitle();
}
function applyCpuQ(cl) {
  AQ.cpuLvl = Math.max(0, Math.min(2, cl));
  CFG.dynEvery = AQ.base.dynEvery + Math.max(AQ.lvl >= 2 ? 2 : AQ.lvl >= 1 ? 1 : 0, AQ.cpuLvl);
  updateFpsTitle();
}
updateFpsTitle();
try { localStorage.removeItem('dio.aq'); } catch (e) {}
function stepAQ(workMs = 0) {
  const now = performance.now();
  if (ctx.state.__warming) { AQ.t0 = now; AQ.last = now; AQ.stillAt = now; return; }
  const c = CAM.cur, g = CAM.goal, mv = Math.hypot(g.x - c.x, g.z - c.z) > viewH(c.zoom) * 0.015 || Math.abs(g.zoom - c.zoom) > c.zoom * 0.01 || Math.abs(g.yaw - c.yaw) > 0.01;
  if (mv) AQ.stillAt = now;
  if (AQ.pendD && !mv && (now - (AQ.stillAt || now)) >= 1200) applyPendD();
  if (AQ.pendCloudSc && !mv && (now - (AQ.stillAt || now)) >= 450) {
    const sc = AQ.pendCloudSc; AQ.pendCloudSc = 0;
    cloudOvlPass?.setScale?.(sc);
    _dprChgAt = now;
  }
  const rdt = now - AQ.last; AQ.last = now;
  if (document.hidden) { AQ.acc = 0; AQ.n = 0; AQ.gpuAcc = 0; AQ.gpuN = 0; AQ.cpuAcc = 0; AQ.cpuN = 0; AQ.hitch = 0; return; }
  if (workMs > 0 && Number.isFinite(workMs)) {
    const cw = Math.min(workMs, 150);
    AQ.cpuMs = AQ.cpuMs > 0 ? AQ.cpuMs * 0.88 + cw * 0.12 : cw;
    AQ.cpuAcc += cw; AQ.cpuN++;
  }
  if (AQ.off || now - AQ.t0 < 1500) return;
  /* Never permanently demote desktop/mobile AQ tier due to background Stage-1 hydration work! */
  if (!ctx.state.hydrationDone) { AQ.acc = 0; AQ.n = 0; AQ.hitch = 0; return; }
  const crdt = Math.min(rdt, 250);
  /* Never permanently demote AQ tier due to self-inflicted RT reallocs or active background subzone staging! */
  if (rdt > 120 && now - _dprChgAt > 2000 && !ctx.worldStreamer?.isBusy?.()) {
    AQ.hitch = (AQ.hitch || 0) + 1;
    if (AQ.hitch >= 3 && now - (AQ.chg || 0) > 3000) {
      AQ.hitch = 0; AQ.chg = now;
      /* Route severe hitches to CPU shedding first when CPU work dominates, else GPU shedding */
      if (AQ.cpuMs > 14 && AQ.cpuLvl < 2) applyCpuQ(AQ.cpuLvl + 1);
      else if (AQ.lvl < 3) { applyQ(AQ.lvl + 1); AQ.good = 0; }
    }
  }
  AQ.real = AQ.real ? AQ.real * 0.88 + crdt * 0.12 : crdt;
  AQ.acc += crdt; AQ.n++; if (AQ.acc < 1500) return;
  const fps = 1000 * AQ.n / AQ.acc; AQ.acc = 0; AQ.n = 0; AQ.hitch = 0;
  const gpuAvg = AQ.gpuN >= 4 ? (AQ.gpuAcc / AQ.gpuN) : 0; AQ.gpuAcc = 0; AQ.gpuN = 0;
  const cpuAvg = AQ.cpuN >= 4 ? (AQ.cpuAcc / AQ.cpuN) : AQ.cpuMs; AQ.cpuAcc = 0; AQ.cpuN = 0;
  if (AQ.gpuMs > 0 || AQ.cpuMs > 0) updateFpsTitle();
  const cap = CFG.fpsCap || 60;
  const budgetMs = 1000 / Math.max(15, cap);
  const lowFps = Math.min(T4(24, 30, 38, 42), Math.round(cap * 0.76));
  const hiFps = Math.min(T4(38, 44, 50, 52), Math.round(cap * 0.90));
  /* 1) Independent CPU bottleneck shedding (sim cadence & streaming budget, zero visual/DPR degradation!) */
  const cpuHot = cpuAvg > budgetMs * 0.72;
  const cpuCool = cpuAvg < budgetMs * 0.45;
  if (cpuHot && AQ.cpuLvl < 2 && (++AQ.cpuBad >= 2) && now - (AQ.cpuChg || 0) > 4000) {
    AQ.cpuBad = 0; AQ.cpuGood = 0; AQ.cpuChg = now; applyCpuQ(AQ.cpuLvl + 1);
  } else if (cpuCool && AQ.cpuLvl > 0 && (++AQ.cpuGood >= 2) && now - (AQ.cpuChg || 0) > 6000) {
    AQ.cpuBad = 0; AQ.cpuGood = 0; AQ.cpuChg = now; applyCpuQ(AQ.cpuLvl - 1);
  } else {
    if (!cpuHot) AQ.cpuBad = 0;
    if (!cpuCool) AQ.cpuGood = 0;
  }
  /* 2) GPU bottleneck shedding (never degrade GPU quality/DPR when bottleneck is pure CPU!) */
  const gpuHot = gpuAvg > 0 && gpuAvg > budgetMs * 0.90;
  const gpuCool = gpuAvg <= 0 || gpuAvg < budgetMs * 0.66;
  const fpsGpuSlow = fps < lowFps && (gpuAvg > 0 ? gpuAvg > budgetMs * 0.75 : !cpuHot);
  if ((gpuHot || fpsGpuSlow) && AQ.lvl < 3 && (AQ.bad = (AQ.bad || 0) + 1) >= 3 && now - (AQ.chg || 0) > 6000) { AQ.bad = 0; AQ.chg = now; applyQ(AQ.lvl + 1); AQ.good = 0; }
  else if (fps > hiFps && gpuCool && AQ.lvl > 0 && now - (AQ.chg || 0) > 12000) { AQ.bad = 0; if (++AQ.good >= 3) { applyQ(AQ.lvl - 1); AQ.good = 0; AQ.upAt = now; AQ.chg = now; } } else { AQ.good = 0; if (!fpsGpuSlow && !gpuHot) AQ.bad = 0; } }
/* Zoom-adaptive GTAO (SINGLE source of truth for enabled, blendIntensity & uGtaoInt):
   smoothly ramps in across z = 1.15..1.55 (zero 1-frame pop, zero overview RT allocation thrash) up to 0.26 close-up! */
function stepFX(dt) { const k = 1 - Math.exp(-dt * 5);
  const aoWant = (CFG.ao && ctx.state.AO_ON && AQ.lvl < 2 && !CFG.fastMobile) ? 1 : 0;
  AQ.aoK += (aoWant - AQ.aoK) * k; if (AQ.aoK < 0.005) AQ.aoK = 0; if (AQ.aoK > 0.995) AQ.aoK = 1;
  if (!gtao) return;
  const zNow = CAM.cur.zoom;
  const aoZoomK = THREE.MathUtils.smoothstep(zNow, 1.15, 1.55);
  const aoBase = THREE.MathUtils.lerp(0.20, 0.26, THREE.MathUtils.smoothstep(zNow, 1.15, 2.2));
  gtao.blendIntensity = aoBase * aoZoomK * AQ.aoK * (1 - U.uCel.value);
  gtao.enabled = Boolean(CFG.ao && !CFG.fastMobile && U.uCel.value < 0.99 && gtao.blendIntensity > 0.002);
  if (sscsPass?.uniforms?.uGtaoInt) sscsPass.uniforms.uGtaoInt.value = gtao.enabled ? gtao.blendIntensity : 0; }
const PROF = /prof/.test(location.search) ? (window.__prof = {}) : null;
const PROF_RING = PROF ? (window.__profStats = {}) : null;
if (PROF && composer?.passes) {
  const _passTags = new Map([
    [ctx.weatherLutPass, 'wlut'], [ctx.renderPass, 'scene'], [gtao, 'gtao'],
    [sscsPass, 'sscs'], [volPass, 'vol'], [ctx.taa, 'taa'],
    [cloudOvlPass, 'cloud'], [ctx.bloom, 'bloom'], [ctx.BOKEH_PASS, 'bokeh'], [GRADE, 'grade']
  ]);
  for (const p of composer.passes) {
    const tag = _passTags.get(p);
    if (!tag || typeof p.render !== 'function') continue;
    const orig = p.render.bind(p);
    p.render = (ren, wb, rb, dt, ma) => {
      const ok = !ctx.state.__warming && gpuTimerBegin(tag);
      try { return orig(ren, wb, rb, dt, ma); }
      finally { if (ok) gpuTimerEnd(); }
    };
  }
  const origCompose = composer.render.bind(composer);
  composer.render = (dt) => {
    if (!gtao?.enabled) AQ.passGpuMs.gtao = 0;
    if (!sscsPass?.enabled) AQ.passGpuMs.sscs = 0;
    if (U.uVolOn.value < 0.5) AQ.passGpuMs.vol = 0;
    if (!cloudOvlPass?.enabled) AQ.passGpuMs.cloud = 0;
    if (!ctx.CEL_PASS?.enabled) AQ.passGpuMs.cel = 0;
    return origCompose(dt);
  };
}
ctx.state._pt = 0;
const pm = k => {
  if (!PROF) return;
  const n = performance.now(), d = n - ctx.state._pt;
  ctx.state._pt = n;
  PROF[k] = (PROF[k] || 0) * 0.95 + d * 0.05;
  let st = PROF_RING[k];
  if (!st) st = PROF_RING[k] = { samples: [], idx: 0, max: 0 };
  if (st.samples.length < 120) st.samples.push(d);
  else { st.samples[st.idx] = d; st.idx = (st.idx + 1) % 120; }
  if (d > st.max) st.max = d;
};
function getRtSummary() {
  return measureTargets(ctx, CITYSH, DYN, SH);
}
function getResourceInventory() {
  const rts = [];
  const summary = measureTargets(ctx, CITYSH, DYN, SH, rts);
  const mem = performance.memory ? {
    usedJSHeapMB: +(performance.memory.usedJSHeapSize / 1048576).toFixed(1),
    totalJSHeapMB: +(performance.memory.totalJSHeapSize / 1048576).toFixed(1),
  } : null;
  const meshStats = [], keyTotals = new Map();
  scene.traverseVisible(o => {
    if (!o.isMesh || !o.geometry) return;
    const g = o.geometry;
    const baseTris = g.index ? (g.index.count / 3) : (g.attributes.position ? g.attributes.position.count / 3 : 0);
    const inst = o.isInstancedMesh ? o.count : 1;
    const tris = Math.round(baseTris * inst);
    if (tris > 0) {
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      const k = m?.customProgramCacheKey?.() || m?.type || '';
      const kt = keyTotals.get(k) || { key: k, calls: 0, tris: 0 };
      kt.calls++; kt.tris += tris;
      keyTotals.set(k, kt);
      meshStats.push({
        name: o.name || o.userData?.name || o.userData?.label || (o.userData?.isTreeLOD ? 'treeLOD' : (o.userData?.bldgMod ? 'bldgMod' : '')),
        type: o.isInstancedMesh ? 'InstancedMesh' : o.type,
        inst,
        tris,
        mat: m?.type || '',
        key: k,
      });
    }
  });
  meshStats.sort((a, b) => b.tris - a.tris);
  const trisByKey = Array.from(keyTotals.values()).sort((a, b) => b.tris - a.tris).slice(0, 15);
  const progMap = new Map();
  const progs = renderer.info.programs || [];
  for (let i = 0; i < progs.length; i++) {
    const ck = String(progs[i].cacheKey || '');
    const suf = ck.length > 72 ? ck.slice(-72) : ck;
    progMap.set(suf, (progMap.get(suf) || 0) + 1);
  }
  const topProgramKeys = Array.from(progMap.entries())
    .map(([suffix, count]) => ({ suffix, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 18);
  return {
    render: {
      ...renderer.info.render,
      calls: ctx.renderPass?.lastCalls ?? renderer.info.render.calls,
      triangles: ctx.renderPass?.lastTris ?? renderer.info.render.triangles,
    },
    memory: { ...renderer.info.memory, programs: renderer.info.programs?.length || 0 },
    heap: mem,
    ...summary,
    rts,
    registry: ctx.resources?.getSummary?.() || null,
    tileStream: ctx.tileStream?.getStats?.() || null,
    loopFaults: ctx.state._loopFaultCount || 0,
    topMeshes: meshStats.slice(0, 10),
    trisByKey,
    topProgramKeys,
  };
}

  Object.assign(ctx, {
    AQ, DYN, PROF, SH, WIND, applyQ, fitShadow, getResourceInventory, getRtSummary, gpuTimerBegin, gpuTimerEnd, gpuTimerReset, placeScrim, pm, renderCityShadow, renderDynShadow, renderSunShadow, resize, scheduleResize, ribMesh, shadowFrame, shadowFrameEnd, shadowRegistry, stepAQ, stepFX, stepSnake, stepSweep, stepWind, clock
  });
}
