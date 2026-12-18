import * as THREE from 'three';
import './styles/main.css';

/* Runtime creator signature (0xNihilist) */
export const JAKSIM_META = Object.freeze({
  project: 'JakSim',
  version: '2.0.0',
  creator: '0xNihilist',
  handle: '0xnihilist',
  license: 'MIT',
  repo: 'https://github.com/alexandephilia/JakSim',
});
if (typeof window !== 'undefined') {
  Object.defineProperty(window, '__jaksim', { value: JAKSIM_META, enumerable: true, configurable: false, writable: false });
  if (typeof console !== 'undefined' && console.info) {
    console.info(
      '%c JAKSIM %c Jakarta 3D Diorama · Created by 0xNihilist ',
      'background:#52a67f;color:#0e120f;font-weight:700;padding:2px 6px;border-radius:3px 0 0 3px;',
      'background:#141816;color:#8bc7aa;font-weight:500;padding:2px 8px;border-radius:0 3px 3px 0;'
    );
  }
}
import { createDistrictHydrator } from './world/landmarks/district-hydrator.js';
import { createPredictiveWorldStreamer, SPATIAL_REGIONS } from './core/world-streamer.js';
import { createBackgroundLoadingPipeline } from './core/background-loader.js';
import { initDom } from './core/dom.js';
import { beginBoot, releaseBoot, resetBootGuard, createBootLog, readBootLog, BOOT_LOG_KEY, crashGuardApplies } from './core/boot-guard.js';
import { initOsmData } from './data/osm-runtime.js';
import { assetManager } from './core/asset-manager.js';
import { disposeDerivedBakeWorker } from './core/derived-bake-runner.js';
import { initMath } from './core/math.js';
import { initRenderer } from './engine/renderer.js';
import { initBuildingMat } from './world/buildings/building-mat.js';
import { initFacadeModules } from './world/buildings/facade-modules.js';
import { loadParcelAssets } from './world/buildings/parcel-loader.js';
import { initGround } from './world/ground.js';
import { initRoads } from './world/roads.js';
import { initOsmBuildings } from './world/buildings/osm-buildings.js';
import { initLandmarkToolkit } from './world/landmarks/toolkit.js';
import { buildMahkamahAgung } from './world/landmarks/mahkamah-agung.js';
import { initIstanaMA } from './world/landmarks/istana-ma.js';
import { initKatedralIstiqlalHI } from './world/landmarks/katedral-istiqlal-hi.js';
import { initBantengWave1 } from './world/landmarks/banteng-wave1.js';
import { initSharedLandmarkPalette } from './world/landmarks/shared-palette.js';
import { initMonasHeroCore, initMonasHIPlazas } from './world/landmarks/monas-hi-plazas.js';
import { initAplJpo } from './world/streetscape/apl-jpo.js';
import { initTubunPublic } from './world/streetscape/ks-tubun-public.js';
import { initVegetationAndBakes } from './world/vegetation/trees-wind-bakes.js';
import { initTraffic } from './sim/traffic.js';
import { createWorldContext } from './sim/world-context.js';
import { initStreetFurniture } from './world/streetscape/street-furniture.js';
import { initSurfaceMaps } from './data/surf-loader.js';
import { initTransitDecor } from './world/streetscape/transit-decor.js';
import { initTrainsPedsLife } from './sim/trains-peds-life.js';
import { initCloudsAviationPrecip } from './atmosphere/clouds-aviation-precip.js';
import { initSkyWeather } from './atmosphere/sky-weather.js';
import { initPostPipeline } from './post/pipeline.js';
import { initCameraPickingHud } from './ui/camera-picking-hud.js';
import { initShadowsWindAQ } from './loop/shadows-wind-aq.js';
import { initAudio } from './audio/audio-engine.js';
import { initFrameLoop } from './loop/frame-loop.js';
import { initDisasters } from './disaster/runtime.js';
import { createTileDecodePool, loadPrebakedAssets } from './core/compiled-loader.js';
import { createResourceRegistry } from './core/resource-registry.js';
import { createTileStreamManager } from './world/tile-stream-manager.js';
import { createGeometryColdStore } from './world/geometry-cold-store.js';
import { createGiantMeshSplitter } from './world/spatial-split.js';

// css-ok: main.css sudah terpasang (import di atas dievaluasi lebih dulu); fonts-ok: font loader siap atau timeout 1,2 dtk
document.documentElement.classList.add('css-ok');
{
  const lt = window.__longTasks = {
    count: 0, totalMs: 0, maxMs: 0,
    duringBootCount: 0, duringBootMaxMs: 0,
    afterBootCount: 0, afterBootMaxMs: 0,
    bootDoneAt: 0,
  };
  try {
    if (typeof PerformanceObserver !== 'undefined') {
      const po = new PerformanceObserver(list => {
        for (const e of list.getEntries()) {
          const d = e.duration || 0;
          lt.count++;
          lt.totalMs += d;
          if (d > lt.maxMs) lt.maxMs = +d.toFixed(1);
          if (!lt.bootDoneAt || e.startTime <= lt.bootDoneAt) {
            lt.duringBootCount++;
            if (d > lt.duringBootMaxMs) lt.duringBootMaxMs = +d.toFixed(1);
          } else {
            lt.afterBootCount++;
            if (d > lt.afterBootMaxMs) lt.afterBootMaxMs = +d.toFixed(1);
          }
        }
      });
      po.observe({ type: 'longtask', buffered: true });
    }
  } catch (_) {}
}
{
  const root = document.documentElement, ok = () => root.classList.add('fonts-ok');
  const t = setTimeout(ok, 1200);
  const gate = () => {
    const f = document.fonts;
    (f && f.load ? Promise.all([f.load('400 48px "Bricolage Grotesque"'), f.load('780 48px "Bricolage Grotesque"')]) : Promise.resolve())
      .catch(() => {}).then(() => { clearTimeout(t); ok(); });
  };
  // aktifkan stylesheet Google Fonts (non-blocking, tanpa inline onload karena CSP), baru tunggu fontnya
  const g = document.getElementById('gfonts');
  if (!g) gate();
  else if (g.sheet) { g.media = 'all'; gate(); }
  else g.addEventListener('load', () => { g.media = 'all'; gate(); }, { once: true });
}

function _bootGuardGate() {
  const qs = new URLSearchParams(location.search);
  let store = null;
  try { store = window.localStorage; } catch (_) {}
  if (!store) return true;
  if (qs.has('diag')) {
    document.getElementById('loader')?.remove();
    const el = document.getElementById('err');
    if (el) {
      el.style.display = 'block';
      el.style.whiteSpace = 'pre-wrap';
      el.style.top = 'calc(16px + env(safe-area-inset-top,0px))';
      el.style.overflow = 'auto';
      const now = Date.now();
      const rows = readBootLog(store).map(e => `${Math.round((now - e.t) / 60000)} min atrás  ${e.q || '/'}  ${e.action}\n  perfil ${e.prof}  último paso: ${e.step} @${Math.round((e.ms || 0) / 1000)}s\n  ${e.maxHeapMiB ? 'heap JS último ' + e.heapMiB + ' MiB, muestra máxima ' + e.maxHeapMiB + ' MiB (' + e.maxHeapStep + ')\n  ' : ''}${(e.ev || []).join(' ') || '(sin eventos: la pestaña murió sin pagehide)'}`);
      el.textContent = 'Diagnóstico de JakSim (captura esta pantalla)\n' + navigator.userAgent + '\nprotección: ' + (store.getItem('jaksim_boot_guard') || '-') + '\n\n' + (rows.join('\n\n') || 'aún no hay registro de arranque');
    }
    if (qs.get('diag') === 'clear') { try { store.removeItem(BOOT_LOG_KEY); resetBootGuard(store); } catch (_) {} }
    return false;
  }
  if (qs.has('bootguard')) {
    resetBootGuard(store);
    const u = new URL(location.href); u.searchParams.delete('bootguard');
    history.replaceState(null, '', u);
  }
  const guarded = crashGuardApplies({ ua: navigator.userAgent, platform: navigator.platform, maxTouchPoints: navigator.maxTouchPoints });
  if (!guarded) resetBootGuard(store);
  const g = guarded ? beginBoot(store, Date.now(), { alreadyLite: (qs.get('mobile') || '').toLowerCase() === 'lite' }) : { action: 'boot', crashes: 0 };
  if (g.action === 'lite') {
    const u = new URL(location.href); u.searchParams.set('mobile', 'lite');
    location.replace(u.toString());
    return false;
  }
  if (g.action === 'stop') {
    document.getElementById('loader')?.remove();
    const el = document.getElementById('err');
    if (el) {
      el.style.display = 'block';
      el.textContent = 'JakSim se detuvo automáticamente: esta pestaña se quedó sin memoria y el navegador la cerró ' + g.crashes + ' veces seguidas, así que no la recargaremos en bucle. ';
      const a = document.createElement('a');
      const u = new URL(location.href); u.searchParams.set('bootguard', 'reset'); u.searchParams.set('mobile', 'lite');
      a.href = u.toString(); a.textContent = 'Intentarlo de nuevo (modo ligero)'; a.style.color = 'inherit';
      el.appendChild(a);
    }
    return false;
  }
  const t0 = performance.now();
  const log = createBootLog(store, { t: Date.now(), q: location.search, action: g.action + (g.crashes ? ` (crash sebelumnya ${g.crashes})` : ''), prof: '' });
  window.__bootLog = log;
  /* Leaving the page (reload, navigation, closing) is never a crash, before or after hydration. A jetsam/OOM kill
     fires no pagehide, so this listener stays for the whole session without hiding real crashes. */
  const onHide = () => { log.event('pagehide', performance.now() - t0); if (guarded) releaseBoot(store, Date.now()); };
  addEventListener('pagehide', onHide);
  document.addEventListener('webglcontextlost', () => log.event('ctxlost', performance.now() - t0), true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) log.event('hidden', performance.now() - t0); }, true);
  window.__bootGuardDone = () => {
    log.event('hydrated', performance.now() - t0);
    /* Crashes shortly after hydration (lazy regions, first frames) still count; only a stable session clears them. */
    if (guarded) setTimeout(() => resetBootGuard(store), 60000);
  };
  window.__bootGuardFail = () => { removeEventListener('pagehide', onHide); if (guarded) releaseBoot(store, Date.now()); };
  return true;
}

async function boot() {
  if (!_bootGuardGate()) return;
  const _tBoot0 = performance.now();
  const _prof = [];
  const _heapDeltas = [];
  const step = async (name, fn) => {
    const h0 = performance.memory?.usedJSHeapSize || 0;
    const t0 = performance.now();
    const res = await fn();
    const h1 = performance.memory?.usedJSHeapSize || 0;
    _prof.push([name, Math.round(performance.now() - t0)]);
    window.__bootLog?.step(name, performance.now() - _tBoot0, h1);
    if (h0 && h1) _heapDeltas.push([name, +((h1 - h0) / 1048576).toFixed(1), +(h1 / 1048576).toFixed(1)]);
    return res;
  };
  const ctx = {
    state: { hydrationDone: false, _loopFaultCount: 0 },
    worldContext: createWorldContext({ hour: 9.0, dayMode: 'work' }),
    resources: createResourceRegistry(),
    _bootCleanups: [],
    /* Boot scratch no deferred (west/south) region reads: mobile frees it at hydration instead of waiting for both regions. */
    _bootCleanupsEarly: [],
    worldB: null,
    worldBPromise: null,
    // volCloudMat uses analytic C1 _vn3() and never samples uNoise3D — skip wasted 1M-hash CPU 3D texture build at boot
    cloudNoise3D: null,
    WORLD_ANCHORS: { seats: [], crosswalks: [], sidewalks: [], halteDecks: [], pklSpots: [] },
    _pedY: new THREE.Vector3(0, 1, 0),
    VEH: [], PEDS: [], EDGES: [], TRAINS: [], STOPS: [], VMESH: {}, TRAIN_MESHES: [],
    AVIATION_MESHES: [], REAL_JETS: [],
  };

  await step('dom', () => initDom(ctx));
  const _baseUrl = import.meta.env?.BASE_URL || './';
  await step('assetManifest', () => assetManager.init(_baseUrl));
  if (typeof window !== 'undefined') {
    window.__openAssetDiagnostics = () => import('./ui/asset-diagnostics.js').then(m => m.mountAssetDiagnostics(ctx));
    if (new URLSearchParams(location.search).has('assetDebug')) {
      import('./ui/asset-diagnostics.js').then(m => m.mountAssetDiagnostics(ctx)).catch(() => {});
    }
  }
  const loaderPipeline = createBackgroundLoadingPipeline({
    onProgress: (label, progress) => ctx.applyLoaderDom?.(label, progress),
    isPointerBusy: () => !!(ctx.ptrs && ctx.ptrs.size > 0),
    isCameraMoving: () => {
      const cam = ctx.CAM;
      return !!(cam && (Math.hypot(cam.vel.x, cam.vel.z) > 12 || Math.abs(cam.vel.lz) > 0.08));
    },
  });
  ctx.loaderPipeline = loaderPipeline;
  window.__loadTelemetry = () => loaderPipeline.getTelemetry();
  ctx.resources.createScope('bg-loader').trackCleanup(() => loaderPipeline.dispose());

  const mLite = !!ctx.CFG?.mobileLite;
  { const C = ctx.CFG || {}; window.__bootLog?.event(`cfg:${C.profile || '?'} ${C.memLean ? 'lean' : 'std'} dpr${(C.dpr || 0).toFixed(2)} msaa${C.msaa}`, performance.now() - _tBoot0); }
  const onAssetMetric = (url, m) => {
    loaderPipeline.recordAsset(url, m);
    if (m) {
      assetManager.recordTransfer(url, {
        bytes: m.bytes || 0,
        source: m.cacheHit ? 'l3' : 'network',
        deduped: !!m.deduped,
        corruptEvicted: !!m.corruptEvicted,
      });
    }
  };
  ctx.tileDecodePool = createTileDecodePool(mLite ? 1 : 2, { onMetric: onAssetMetric });
  ctx.resources.createScope('core').trackCleanup(() => {
    ctx.tileDecodePool?.dispose?.();
    disposeDerivedBakeWorker();
  });
  const prebakedOpts = {
    mobileLite: mLite,
    mobileShader: !!ctx.CFG?.mobileShader,
    bakeDownsample: ctx.CFG?.bakeDownsample || 1,
    onMetric: onAssetMetric,
  };
  if (mLite) {
    // Sequential mobile boot: never overlap 16MB jakpus.json decode with 37MB core-bakes gunzip!
    loaderPipeline.beginStage('osm_fetch_decode');
    await step('osmData', () => initOsmData(ctx));
    loaderPipeline.completeStage('osm_fetch_decode');

    loaderPipeline.beginStage('prebaked_assets');
    ctx.PREBAKED = await step('prebaked', () => loadPrebakedAssets(import.meta.env?.BASE_URL || './', ctx.tileDecodePool, prebakedOpts));
    loaderPipeline.completeStage('prebaked_assets');

    loaderPipeline.beginStage('parcel_assets');
    ctx.PARCEL_ASSETS_PROMISE = loadParcelAssets(import.meta.env?.BASE_URL || './', ctx.tileDecodePool);
  } else {
    const baseUrl = import.meta.env?.BASE_URL || './';
    loaderPipeline.beginStage('osm_fetch_decode');
    const prebakedPromise = loadPrebakedAssets(baseUrl, ctx.tileDecodePool, prebakedOpts).then(res => {
      loaderPipeline.completeStage('prebaked_assets');
      return res;
    });
    ctx.PARCEL_ASSETS_PROMISE = loadParcelAssets(baseUrl, ctx.tileDecodePool).then(res => {
      loaderPipeline.completeStage('parcel_assets');
      return res;
    });
    await step('osmData', () => initOsmData(ctx));
    loaderPipeline.completeStage('osm_fetch_decode');
    loaderPipeline.beginStage('prebaked_assets');
    ctx.PREBAKED = await prebakedPromise;
  }
  await step('math', () => initMath(ctx));
  await step('renderer', () => initRenderer(ctx));
  ctx.tileStream = createTileStreamManager(ctx);
  {
    // Bounded residency for static merged geometry (`?cold=0` keeps everything resident, for comparison).
    if (new URLSearchParams(location.search).get('cold') !== '0') {
      ctx.coldStore = createGeometryColdStore(ctx, { gpuBudgetBytes: (ctx.CFG.memLean ? 96 : ctx.CFG.mobileLite ? 140 : 896) * 1048576 });
      if (ctx.coldStore) { ctx.resources.createScope('cold-store').trackCleanup(() => ctx.coldStore.dispose()); window.__coldStore = ctx.coldStore; }
    }
  }
  await step('buildingMat', () => initBuildingMat(ctx));
  await step('facadeModules', () => initFacadeModules(ctx));
  loaderPipeline.beginStage('ground_terrain');
  await step('ground', () => initGround(ctx));
  loaderPipeline.completeStage('ground_terrain');

  loaderPipeline.beginStage('roads_rail');
  await step('roads', () => initRoads(ctx));
  loaderPipeline.completeStage('roads_rail');

  await step('parcelStore', async () => {
    const pa = await ctx.PARCEL_ASSETS_PROMISE;
    if (pa?.store) ctx.PARCEL_STORE = pa.store;
    ctx.PARCEL_ASSETS = pa || null;
    loaderPipeline.completeStage('parcel_assets');
  });

  loaderPipeline.beginStage('osm_buildings');
  await step('osmBuildings', () => initOsmBuildings(ctx));
  loaderPipeline.completeStage('osm_buildings');

  loaderPipeline.beginStage('landmarks_core');
  await step('landmarkToolkit', () => initLandmarkToolkit(ctx));
  await step('coreLandmarks', () => {
    /* Build 100% of Monas Hero Core + Istana + Katedral + Istiqlal + Banteng + Bundaran HI Plaza in Stage 0
       so Tugu Monas 132m, Silang Monas, Reflecting Pools, Istiqlal Minaret/Dome & HI appear INSTANTLY on Frame 1! */
    initIstanaMA(ctx);
    initBantengWave1(ctx);
    buildMahkamahAgung(ctx); // uses the shared architectural glass initialized above
    initSharedLandmarkPalette(ctx);
    initKatedralIstiqlalHI(ctx);
    initMonasHeroCore(ctx);
    if (ctx.LMK?.bins?.size) ctx.LMK.flush();
    ctx.flushSignAtlas?.();
  });
  loaderPipeline.completeStage('landmarks_core');

  loaderPipeline.beginStage('vegetation_bakes');
  await step('vegAndBakes', () => initVegetationAndBakes(ctx));
  loaderPipeline.completeStage('vegetation_bakes');
  if (ctx.PREBAKED) {
    ctx.PREBAKED.cityBakes = null;
    ctx.PREBAKED.pbr = null;
    ctx.PREBAKED.wind = null;
  }
  loaderPipeline.beginStage('traffic_graph');
  await step('traffic', () => initTraffic(ctx));
  loaderPipeline.completeStage('traffic_graph');

  loaderPipeline.beginStage('surface_maps');
  await step('surfaceMaps', () => initSurfaceMaps(ctx));
  loaderPipeline.completeStage('surface_maps');
  ctx.PREBAKED = null;

  loaderPipeline.beginStage('atmosphere_sky_post');
  await step('cloudsAviation', () => initCloudsAviationPrecip(ctx));
  await step('skyWeather', () => initSkyWeather(ctx));
  await step('postPipeline', () => initPostPipeline(ctx));
  await step('cameraHud', () => initCameraPickingHud(ctx));
  await step('audio', () => initAudio(ctx));
  await step('shadowsWindAQ', () => initShadowsWindAQ(ctx));
  loaderPipeline.completeStage('atmosphere_sky_post');

  loaderPipeline.beginStage('scene_setup_cold');
  // Split city-spanning merged meshes into cullable cells while their vertex data is still on the CPU (`?nosplit` disables).
  if (!/[?&]nosplit/.test(location.search)) ctx.giantSplitter = createGiantMeshSplitter(ctx);
  ctx.giantSplitter?.run();
  ctx.coldStore?.scan();
  initDisasters(ctx);
  await step('frameLoop', () => initFrameLoop(ctx));

  const totalMs = Math.round(performance.now() - _tBoot0);
  window.__bootProfile = {
    totalMs,
    hydratedMs: null,
    steps: _prof,
    top: _prof.slice().sort((a, b) => b[1] - a[1]).slice(0, 12),
    heapDeltas: _heapDeltas,
    vegProf: window.__vegProf,
    flProf: window.__flProf,
  };
  const _publishBootDataset = (withTriAudit = false) => {
    try {
      const mem = performance.memory;
      const topTime = _prof.slice().sort((a, b) => b[1] - a[1]).slice(0, 10);
      const topHeap = _heapDeltas.slice().sort((a, b) => b[1] - a[1]).slice(0, 12);
      let triTop = null, cpuGeoTop = null;
      if (withTriAudit && ctx.scene) {
        const byKey = new Map();
        const byCpu = new Map();
        const seenGeo = new Set();
        let cpuGeoBytes = 0;
        ctx.scene.traverse(o => {
          if (!o.isMesh || !o.geometry) return;
          const g = o.geometry;
          const mat = Array.isArray(o.material) ? o.material[0] : o.material;
          const key = (o.userData?.unit || o.userData?.kind || mat?.userData?.patchKey || mat?.customProgramCacheKey?.() || o.name || mat?.type || 'mesh');
          if (!seenGeo.has(g.uuid)) {
            seenGeo.add(g.uuid);
            let gb = 0;
            for (const k in g.attributes) { const a = g.attributes[k]; if (a?.array?.byteLength) gb += a.array.byteLength; }
            if (g.index?.array?.byteLength) gb += g.index.array.byteLength;
            if (gb > 0) { cpuGeoBytes += gb; byCpu.set(key, (byCpu.get(key) || 0) + gb); }
          }
          if (!o.visible) return;
          const baseTris = g.index ? (g.index.count / 3) : ((g.attributes.position?.count || 0) / 3);
          const mult = o.isInstancedMesh ? (o.count || 0) : 1;
          const t = Math.round(baseTris * mult);
          if (t < 1000) return;
          byKey.set(key, (byKey.get(key) || 0) + t);
        });
        triTop = [...byKey.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
        cpuGeoTop = [...byCpu.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => [k, +(v / 1048576).toFixed(1)]);
        cpuGeoTop.push(['_uniqueCpuGeoMB', +(cpuGeoBytes / 1048576).toFixed(1)]);
      }
      document.documentElement.dataset.boot = JSON.stringify({
        totalMs,
        hydratedMs: window.__bootProfile.hydratedMs,
        heapStartMB: _heapDeltas[0] ? +(_heapDeltas[0][2] - _heapDeltas[0][1]).toFixed(1) : null,
        heapUsedMB: mem ? +(mem.usedJSHeapSize / 1048576).toFixed(1) : null,
        heapTotalMB: mem ? +(mem.totalJSHeapSize / 1048576).toFixed(1) : null,
        heapLimitMB: mem ? +(mem.jsHeapSizeLimit / 1048576).toFixed(1) : null,
        topTime,
        topHeap,
        triTop,
        cpuGeoTop,
      });
    } catch (_) {}
  };
  _publishBootDataset(false);

  // Stage 1: Background-capable, render-independent hydration.
  // Always yield to a real rAF between slices while user is actively panning/zooming/dragging so heavy builds NEVER stack in 1 frame!
  const yieldFrame = () => loaderPipeline.yieldTask({ interactive: true, preferRaf: true });
  let _sliceYieldCnt = 0;
  const yieldSlice = () => {
    const camMoving = !document.hidden && Boolean((ctx.ptrs && ctx.ptrs.size > 0) || (ctx.JIT && (ctx.JIT.stillF || 0) < 4));
    if (camMoving) return loaderPipeline.yieldTask({ interactive: true, preferRaf: true });
    const interactive = !document.hidden && ((++_sliceYieldCnt & 3) === 0);
    return loaderPipeline.yieldTask({ interactive });
  };
  ctx.yieldStreamSlice = yieldSlice;
  const _diffNewSceneObjects = (prevSet) => {
    const ch = ctx.scene?.children;
    if (!ch) return [];
    const added = [];
    for (let i = 0; i < ch.length; i++) {
      const o = ch[i];
      if (!prevSet.has(o)) added.push(o);
    }
    return added;
  };
  const flushChunk = (withShadows = false) => async () => {
    const _prev = ctx.scene ? new Set(ctx.scene.children) : null;
    const liveStream = !!ctx.state.hydrationDone;
    if (ctx.LMK?.bins?.size) {
      if (ctx.LMK.flushAsync) await ctx.LMK.flushAsync(yieldSlice, liveStream ? (mLite ? 2.2 : 2.8) : (mLite ? 3.8 : 4.8));
      else ctx.LMK.flush();
    }
    ctx.flushSignAtlas?.();
    /* Split giant meshes & scan coldStore BEFORE any yield/render frame (and before smooth-mount tuck!)
       so GPU upload + dropAfterUpload cannot null a.array and coldStore reads final scale=1 boundingSpheres. */
    ctx.giantSplitter?.run(liveStream ? 6.0 : Infinity);
    ctx.coldStore?.scan();
    if (_prev && ctx.state.stage1Active) {
      ctx.registerSmoothMount?.(_diffNewSceneObjects(_prev), 0.56);
    }
    await (liveStream ? yieldFrame() : yieldSlice());
    ctx.freezeStaticMatrices?.();
    if (liveStream) await yieldFrame();
    ctx.rebuildPickIndex?.();
    ctx.enqueueShaderWarmup?.();
    window.__modKey = '';
    if (withShadows) {
      ctx.shadowRegistry?.markDirty?.();
      if (ctx.SH) ctx.SH.needStatic = true;
    }
  };

  /* Batch landmark flushes with strict wall-clock slicing so regional hydration never freezes camera pan/orbit/zoom. */
  const runLandmarkBatch = async (regionLabel, tasks, withShadows = false) => {
    const _BUDGET_MS = mLite ? 6 : 8;
    const flushEvery = 2;
    let _sliceStart = performance.now();
    let sinceFlush = 0;
    for (let i = 0; i < tasks.length; i++) {
      const [name, fn] = tasks[i];
      if ((performance.now() - _sliceStart) >= _BUDGET_MS) {
        await yieldSlice();
        _sliceStart = performance.now();
      }
      try {
        await step(name, fn);
      } catch (e) {
        console.error(`[Stage1 ${name}]`, e);
      }
      sinceFlush++;
      const isLast = i === tasks.length - 1;
      if (sinceFlush >= flushEvery || isLast) {
        await yieldSlice();
        if (mLite) await yieldFrame();
        await step(`lmkFlush_${regionLabel}_${Math.ceil((i + 1) / flushEvery)}`, flushChunk(isLast && withShadows));
        sinceFlush = 0;
        _sliceStart = performance.now();
      }
    }
  };

  let _fullBootCleaned = false;
  const _runEarlyBootCleanup = () => {
    const list = ctx._bootCleanupsEarly;
    if (!list?.length) return;
    for (const cleanup of list) {
      try { cleanup(); } catch (_) {}
    }
    list.length = 0;
  };
  const _runFullBootCleanup = () => {
    if (_fullBootCleaned) return;
    _fullBootCleaned = true;
    _runEarlyBootCleanup();
    if (ctx._bootCleanups?.length) {
      for (const cleanup of ctx._bootCleanups) {
        try { cleanup(); } catch (_) {}
      }
      ctx._bootCleanups.length = 0;
    }
    ctx.flushStage1Trees = null;
    ctx.isInOpenWater = null;
    // Keep ctx.roadIntel, ctx.obstacleIndex, ctx.inBld & ctx.roadNear alive (backed by compact TypedArrays!) for PlaceStreamer, LocalCrowdNavigator & late subzones!
    ctx.nearParallelFly3D = null;
    if (Array.isArray(ctx.HSTAND)) ctx.HSTAND.length = 0;
    if (Array.isArray(ctx.FT)) {
      /* Assign undefined, never `delete`: one delete drops a ~40-field OSM record into V8 dictionary mode (~2 KB each, ~100 MB city-wide). */
      for (let i = 0; i < ctx.FT.length; i++) {
        const r = ctx.FT[i]?.rec;
        if (r) r._rings = r._ring = r._c = undefined;
      }
    }
    if (ctx.REC) {
      if (Array.isArray(ctx.REC.b)) ctx.REC.b.length = 0;
      if (Array.isArray(ctx.REC.r)) ctx.REC.r.length = 0;
      if (Array.isArray(ctx.REC.a)) ctx.REC.a.length = 0;
      if (Array.isArray(ctx.REC.w)) ctx.REC.w.length = 0;
      if (Array.isArray(ctx.REC.p)) ctx.REC.p.length = 0;
      if (Array.isArray(ctx.REC.l)) ctx.REC.l.length = 0;
    }
    if (ctx.DX) ctx.DX = null;
    if (Array.isArray(ctx.OCC)) ctx.OCC.length = 0;
  };

  /* Authoritative Predictive World Streamer:
     - Tracks camera frustum, velocity, heading, direction reversals, & zoom level across 9 spatial West/South sub-zones
     - Prefetches JS bundles in Ring 2, builds ONLY prioritized Ring 0/1 sub-zones in <= 4.5ms time-sliced LMK flushes
     - Pivots priority & cancels stale queued sub-zones on rapid direction reversal (zero blanket whole-city preload!) */
  const worldStreamer = createPredictiveWorldStreamer({
    regions: SPATIAL_REGIONS,
    mobileLite: mLite,
    memLean: !!ctx.CFG?.memLean,
    idlePrefetch: false,
    hasPackPressure: () => ctx.coldStore?.hasPackPressure(),
    getBuildField: () => ctx.buildField,
    isPointerBusy: () => !!(ctx.ptrs && ctx.ptrs.size > 0),
    isMotionBusy: () => Boolean((ctx.ptrs && ctx.ptrs.size > 0) || (ctx.JIT && (ctx.JIT.stillF || 0) < 4)),
    loadBundle: async (bundleKey) => {
      const mod = bundleKey === 'west'
        ? await import('./world/landmarks/stage1-west.js')
        : await import('./world/landmarks/stage1-south.js');
      return bundleKey === 'west' ? mod.getWestLandmarkTasks(ctx) : mod.getSouthLandmarkTasks(ctx);
    },
    buildTask: async (regionId, taskName, fn, isUrgent) => {
      await yieldFrame();
      try {
        await step(taskName, fn);
      } catch (e) {
        console.error(`[Stream ${regionId}:${taskName}]`, e);
      }
      // Flush per-module across frame boundaries so LMK bins never accumulate multi-second dedup/merge stalls!
      if (ctx.LMK?.bins?.size) {
        await yieldFrame();
        await step(`lmkFlush_${taskName}`, flushChunk(false));
      }
    },
    flushSubzone: async (regionId, allMounted, isUrgent) => {
      assetManager.markRegion(regionId, 'loaded');
      await yieldFrame();
      const regMeta = SPATIAL_REGIONS.find(rg => rg.id === regionId);
      const regBbox = regMeta?.bbox
        ? { x0: regMeta.bbox[0], z0: regMeta.bbox[1], x1: regMeta.bbox[2], z1: regMeta.bbox[3], id: regionId }
        : null;
      const prevTreeLen = ctx.state.EXTRA_TREES?.length || 0;
      const prevParkLen = ctx.WORLD_ANCHORS?.parkedVehicles?.length || 0;
      await ctx.flushDeferredBuildingParts?.(regionId);
      await yieldFrame();
      ctx.flushStage1Trees?.(allMounted);
      await yieldFrame();
      /* Bind newly streamed SPBUs, toll gates, landmark seats, halte decks & citizen ledger regions dynamically! */
      ctx.refreshDynamicRoadAnchors?.();
      ctx.refreshCityIntelligence?.(regBbox);
      await yieldFrame();
      /* Retroactively replay active impacts & quakes on newly streamed West/South buildings, trees, props & parked cars! */
      if (ctx.disaster?.replayLateRegion) {
        const newTrees = prevTreeLen < (ctx.state.EXTRA_TREES?.length || 0) ? ctx.state.EXTRA_TREES.slice(prevTreeLen) : null;
        const newParked = prevParkLen < (ctx.WORLD_ANCHORS?.parkedVehicles?.length || 0) ? ctx.WORLD_ANCHORS.parkedVehicles.slice(prevParkLen) : null;
        ctx.disaster.replayLateRegion(regBbox, newTrees, null, newParked);
        await yieldFrame();
      }
      /* Split before yielding a frame so newly flushed meshes cannot CPU-drop attribute arrays prior to spatial-split. */
      ctx.giantSplitter?.run(6.0);
      ctx.coldStore?.scan();
      await yieldFrame();
      ctx.freezeStaticMatrices?.();
      ctx.enqueueShaderWarmup?.();
      await yieldFrame();
      ctx.state._rescanShadows = true;
      ctx.applyWorldModeVisibility?.((ctx.CEL?.cur || 0) > 0.35, true);
      if (ctx.SH) ctx.SH.needStatic = true;
      if (allMounted && ctx.state.hydrationDone) {
        await yieldFrame();
        _runFullBootCleanup();
      }
    },
    onAllResident: () => {
      if (ctx.state.hydrationDone) _runFullBootCleanup();
    },
    onError: (region, e) => {
      ctx.failDeferredBuildingPartRegion?.(region);
      console.error(`[Stream ${region}]`, e);
    },
  });
  ctx.worldStreamer = worldStreamer;
  window.__worldStreamer = worldStreamer;
  window.__failDeferredBuildingPartRegion = regionOrBundleId => ctx.failDeferredBuildingPartRegion?.(regionOrBundleId);

  // Legacy hydrator adapter kept strictly for external callers/tests expecting `districts` / `ensureDistrictLandmarks`
  const districts = {
    request: (region) => worldStreamer.requestRegion(region, true),
    allDone: () => worldStreamer.allDone(),
  };

  ctx.ensureDistrictLandmarks = (camX, camZ, camZoom = 1) => {
    if (!ctx.state.hydrationDone) return;
    worldStreamer.update(camX, camZ, camZoom);
  };
  window.__ensureDistrictLandmarks = ctx.ensureDistrictLandmarks;

  const tailStage1Tasks = [
    ['monasHIPlazas', () => initMonasHIPlazas(ctx)],
    ['aplJpo', () => initAplJpo(ctx)],
    ['ksTubunPublic', () => initTubunPublic(ctx)],
    ['lmkFlushStage1', async () => {
      if (ctx.LMK?.bins?.size) {
        if (ctx.LMK.flushAsync) await ctx.LMK.flushAsync(yieldFrame);
        else ctx.LMK.flush();
      }
      ctx.flushSignAtlas?.();
      await yieldFrame();
      ctx.flushStage1Trees?.(false);
      await yieldFrame();
      ctx.rebuildPickIndex?.();
      window.__modKey = '';
      if (mLite && ctx.PREBAKED) {
        ctx.PREBAKED.pbr = null;
        ctx.PREBAKED.surfHeightPromise = null;
      }
    }],
    ['streetFurniture', async () => {
      await initStreetFurniture(ctx);
      window.__modKey = '';
      ctx.audio?.refreshDynamicAnchors?.();
    }],
    ['transitDecor', () => initTransitDecor(ctx)],
    ['trainsPedsLife', () => initTrainsPedsLife(ctx)],
  ];

  (async () => {
    const _MESH_TASKS = new Set(['lmkFlushStage1', 'monasHIPlazas', 'aplJpo', 'streetFurniture', 'transitDecor', 'trainsPedsLife']);
    const _BUDGET_MS = mLite ? 10 : 12;
    ctx.state.stage1Active = true;
    await yieldFrame();

    // 0. Deferred APILL landmark attachment queue so Central landmarks (Monas/Patung Kuda/Bundaran HI)
    //    attach cleanly to the live GPU APILL registry once initStreetFurniture builds it (zero dark static boxes!).
    if (!ctx.apillRegistry) {
      const _pendingLandmarkApills = [];
      ctx.apillRegistry = {
        _pendingLandmarkApills,
        attachLandmarkApill(x, z, yaw, opts) {
          _pendingLandmarkApills.push({ x, z, yaw, opts });
          return true;
        },
      };
    }

    // 1. Central Jakarta (loaded dynamically on both Desktop and Mobile; West & South stream on-demand via ensureDistrictLandmarks!)
    ctx.state._autoSmoothMount = true;
    try {
      const centralMod = await step('loadCentralChunk', () => import('./world/landmarks/stage1-central.js'));
      await runLandmarkBatch('central', centralMod.getCentralLandmarkTasks(ctx), true);
      if ((ctx.state.EXTRA_TREES?.length || 0) > (ctx.state._extraTreesConsumed || 0)) {
        await yieldSlice();
        const _prevTrees = ctx.scene ? new Set(ctx.scene.children) : null;
        ctx.flushStage1Trees?.(false);
        if (_prevTrees) ctx.registerSmoothMount?.(_diffNewSceneObjects(_prevTrees), 0.52);
      }
    } catch (e) {
      console.error('[Stage1 central]', e);
    }

    let _sliceStart = performance.now();
    for (const [name, fn] of tailStage1Tasks) {
      const isMeshEmit = _MESH_TASKS.has(name);
      if (isMeshEmit || (performance.now() - _sliceStart) >= _BUDGET_MS) {
        await yieldFrame();
        if (mLite && name.startsWith('lmkFlush')) await yieldFrame();
        _sliceStart = performance.now();
      }
      ctx.state._autoSmoothMount = isMeshEmit && name !== 'trainsPedsLife';
      const _prevTail = (isMeshEmit && name !== 'trainsPedsLife' && ctx.scene) ? new Set(ctx.scene.children) : null;
      try {
        await step(name, fn);
      } catch (e) {
        console.error(`[Stage1 ${name}]`, e);
      } finally {
        ctx.state._autoSmoothMount = false;
      }
      if (isMeshEmit) {
        /* Split & scan synchronously BEFORE next paint so Stasiun Gambir, Halte TransJakarta, Plaza Monas,
           and street furniture tuck cleanly into smoothMountQueue with ZERO 1-frame full-height flash! */
        ctx.giantSplitter?.run();
        ctx.coldStore?.scan();
        if (_prevTail) {
          ctx.registerSmoothMount?.(_diffNewSceneObjects(_prevTail), 0.56);
        }
        ctx.freezeStaticMatrices?.();
        await yieldFrame();
        _sliceStart = performance.now();
      }
    }
    ctx.state._autoSmoothMount = false;
    ctx.restoreSceneAdd?.();
    await yieldFrame();
    ctx.giantSplitter?.run();
    await yieldFrame();
    ctx.coldStore?.scan();
    await ctx.precompileStage1Shaders?.();

    if (districts.allDone()) {
      _runFullBootCleanup();
    } else {
      _runEarlyBootCleanup();
      // Retain polygon rings for ALL deferred West (maxX=-762) and South (minZ=1910) buildings with safety margin
      // using FT centroid tuple f.c = [x, z], and keep ctx.REC.{a,p,l} alive until _runFullBootCleanup() fires
      // after West & South finish mounting so REC.p.find / REC.a.find never see empty arrays.
      if (Array.isArray(ctx.FT)) {
        for (let i = 0; i < ctx.FT.length; i++) {
          const f = ctx.FT[i], r = f?.rec;
          if (!r) continue;
          const cx = f.c ? f.c[0] : NaN, cz = f.c ? f.c[1] : NaN;
          const keepForDeferred = (cx < -500) || (cz > 1200);
          if (!keepForDeferred) r._rings = r._ring = r._c = undefined;
        }
      }
      // Arm buildField region holds for all unloaded West/South sub-zones (protecting opening Monas viewport)
      // so NO deferred region ever reveals empty lots prematurely or pops bespoke landmarks without Tectonic Rise!
      const _cam0x = ctx.CAM?.cur?.x ?? 0, _cam0z = ctx.CAM?.cur?.z ?? 0;
      ctx.worldStreamer?.armPendingRegions((cx, cz, r) => Math.hypot(cx - _cam0x, cz - _cam0z) <= r + 480);
      ctx.worldStreamer?.update(_cam0x, _cam0z, ctx.CAM?.cur?.zoom ?? 1.5);
    }
    const spEl = ctx.$?.('#sp');
    if (spEl) spEl.textContent = (ctx.populationField?.getAudit().logicalCitizens || ctx.citizenLedger?.count || ctx.PEDS?.length || 0).toLocaleString('es-ES');
    ctx.state.stage1Active = false;
    ctx.state.hydrationDone = true;
    ctx.freezeStaticMatrices?.();
    ctx.state._rescanShadows = true;
    window.__modKey = '';
    ctx.applyWorldModeVisibility?.((ctx.CEL?.cur || 0) > 0.35, true);
    if (ctx.SH) ctx.SH.needStatic = true;
    if (ctx.DYN) ctx.DYN.scanF = -999;
    window.__bootProfile.hydratedMs = Math.round(performance.now() - _tBoot0);
    loaderPipeline.markStage1Complete();
    window.__bootGuardDone?.();
    window.__bootProfile.top = _prof.slice().sort((a, b) => b[1] - a[1]).slice(0, 12);
    _publishBootDataset(true);
  })();
}

boot().catch(err => {
  console.error('[JakSim boot failed]', err);
  window.__bootGuardFail?.();
  const el = document.getElementById('err');
  if (el) {
    el.style.display = 'block';
    el.textContent = 'Error de arranque: ' + (err?.message || String(err));
  }
});
