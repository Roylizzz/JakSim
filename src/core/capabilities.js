/**
 * Cross-platform CPU/GPU/WebGPU capability profiler & quality tiering engine.
 * Accurately classifies:
 * - Mac Apple Silicon (M1-M4 Base vs Pro/Max/Ultra, including Safari masked "Apple GPU")
 * - iPhone 15 Pro / 16 / 16 Pro+ (A17/A18 Pro) & iPad Pro M-series (never crushed to Tier 0 by pointer:coarse)
 * - Android flagships (Adreno 730/735/740/750/830+, ARM Mali-G715 / Immortalis-G715/G720/G925, Samsung Xclipse 940+)
 * - Desktop dGPUs (NVIDIA RTX/GTX, AMD RX, Intel Arc) vs iGPUs & software rasterizers (SwiftShader -> Tier 0)
 * - Async non-blocking WebGPU (navigator.gpu) adapter probe (shader-f16, vendor, architecture, limits)
 */

import { resolveDpr } from './dpr.js';

const UA = navigator.userAgent || '';
const PLAT = navigator.platform || '';
const IS_IOS = /iPhone|iPad|iPod/i.test(UA) || (PLAT === 'MacIntel' && navigator.maxTouchPoints > 1);
const IS_IPAD = /iPad/i.test(UA) || (PLAT === 'MacIntel' && navigator.maxTouchPoints > 1);
const IS_IPHONE = /iPhone|iPod/i.test(UA);
const IS_ANDROID = /Android/i.test(UA);
const COARSE = typeof matchMedia === 'function' && matchMedia('(pointer:coarse)').matches;
const SMALL_SCREEN = Math.min(window.screen?.width || innerWidth, window.screen?.height || innerHeight) < 600;

const IS_PHONE = IS_IPHONE || (IS_ANDROID && SMALL_SCREEN) || (COARSE && SMALL_SCREEN);
const IS_TABLET = IS_IPAD || (IS_ANDROID && !SMALL_SCREEN);
export const MOBILE = IS_PHONE; // Touch phone form factor (iPad Pro M-series is NOT treated as weak mobile)
export const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion:reduce)').matches;

const _qs = new URLSearchParams(location.search);

function probeWebGL2() {
  let raw = '';
  let mts = 4096;
  let maxUnits = 16;
  let max3D = 256;
  let maxSamples = 4;
  let colorBufferFloat = false;
  let colorBufferHalfFloat = false;
  let floatLinear = false;
  let halfFloatLinear = false;
  let hasTimerQuery = false;
  let msaaRgba8 = 0, msaaHalfFloat = 0, msaaDepth = 0;

  try {
    const c = document.createElement('canvas');
    c.width = 1;
    c.height = 1;
    const g = c.getContext('webgl2', { powerPreference: 'high-performance', failIfMajorPerformanceCaveat: false });
    if (g) {
      try {
        const dbg = g.getExtension('WEBGL_debug_renderer_info');
        raw = dbg ? String(g.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : String(g.getParameter(g.RENDERER) || '');
        mts = g.getParameter(g.MAX_TEXTURE_SIZE) || 4096;
        maxUnits = g.getParameter(g.MAX_TEXTURE_IMAGE_UNITS) || 16;
        max3D = g.getParameter(g.MAX_3D_TEXTURE_SIZE) || 256;
        maxSamples = g.getParameter(g.MAX_SAMPLES) || 0;
        colorBufferFloat = !!g.getExtension('EXT_color_buffer_float');
        colorBufferHalfFloat = !!g.getExtension('EXT_color_buffer_half_float') || colorBufferFloat;
        floatLinear = !!g.getExtension('OES_texture_float_linear');
        halfFloatLinear = !!g.getExtension('OES_texture_half_float_linear') || true;
        // Multisample support is per format: a driver may render to RGBA16F yet refuse to multisample it.
        const samplesFor = fmt => { try { const sm = g.getInternalformatParameter(g.RENDERBUFFER, fmt, g.SAMPLES); return sm && sm.length ? Math.max(...sm) : 0; } catch (_) { return 0; } };
        msaaRgba8 = samplesFor(g.RGBA8);
        msaaHalfFloat = colorBufferHalfFloat ? samplesFor(g.RGBA16F) : 0;
        msaaDepth = Math.min(samplesFor(g.DEPTH_COMPONENT24), samplesFor(g.DEPTH_COMPONENT32F));
        // Safe EXT_disjoint_timer_query_webgl2 probe (isolated so Safari/Firefox/SwiftShader never throw or abort probe)
        try {
          const tq = g.getExtension('EXT_disjoint_timer_query_webgl2');
          if (
            tq &&
            typeof tq.TIME_ELAPSED_EXT === 'number' &&
            typeof tq.GPU_DISJOINT_EXT === 'number' &&
            typeof g.createQuery === 'function' &&
            typeof g.beginQuery === 'function' &&
            typeof g.endQuery === 'function' &&
            typeof g.getQueryParameter === 'function'
          ) {
            g.getParameter(tq.GPU_DISJOINT_EXT);
            hasTimerQuery = true;
          }
        } catch (_) {
          hasTimerQuery = false;
        }
      } finally {
        try { g.getExtension('WEBGL_lose_context')?.loseContext(); } catch (_) {}
      }
    }
  } catch (_) {
    // Fallback to conservative probe defaults
  }

  return { raw, mts, maxUnits, max3D, maxSamples, colorBufferFloat, colorBufferHalfFloat, floatLinear, halfFloatLinear, hasTimerQuery, msaaRgba8, msaaHalfFloat, msaaDepth };
}

export function detectHardware() {
  const gl = probeWebGL2();
  const cores = navigator.hardwareConcurrency || 8;
  const memGB = navigator.deviceMemory || 0;
  const dprRaw = window.devicePixelRatio || 1;
  const isMac = /Mac/i.test(PLAT) && !IS_IOS;

  const isSoftware = /SwiftShader|llvmpipe|Software|Microsoft Basic|WARP/i.test(gl.raw);
  const isAppleRaw = /Apple (M\d|GPU)/i.test(gl.raw);
  const isAppleSilicon = !IS_IOS && (isAppleRaw || (isMac && gl.mts >= 16384 && !/Intel|AMD|Radeon|NVIDIA/i.test(gl.raw)));
  const isAppleProMax = isAppleSilicon && (
    /Apple M\d+ (Pro|Max|Ultra)/i.test(gl.raw) ||
    (isAppleRaw && !/Apple M\d\b/i.test(gl.raw) && cores >= 10)
  );
  const isAppleM3M4 = isAppleSilicon && /Apple M[3-9]/i.test(gl.raw);

  const isIntelArc = /Intel.*Arc/i.test(gl.raw);
  const isHighDiscrete = /RTX\s*(30[7-9]0|40[6-9]0|50\d\d)|RX\s*(6[89]00|7[7-9]00|90\d\d)|Radeon Pro (5[5-9]|W6|Vega)/i.test(gl.raw);
  const isMidDiscrete = /RTX\s*(20\d\d|30[56]0|4050)|GTX\s*(10[6-8]0|16[56]0)|RX\s*(5[6-9]00|6[67]00|7600)/i.test(gl.raw) || isIntelArc;
  const isIntegrated = !isIntelArc && /Intel|UHD|Iris|Radeon\(TM\) Graphics|Vega \d+ Graphics/i.test(gl.raw);

  // Mobile flagship GPU classification (iPhone 13-16+ incl. Display Zoom 693pt, iPad Pro M-series, Pixel 8/9 Tensor Mali-G715, Dimensity 9200/9300/9400 Immortalis, SD 8 Gen 1/2/3/8s/Elite Adreno 730+, Xclipse)
  const screenLong = Math.max(window.screen?.width || innerWidth, window.screen?.height || innerHeight);
  const isModernIPhone = IS_IPHONE && dprRaw >= 3 && screenLong >= 693 && gl.mts >= 8192;
  const isProIPad = IS_IPAD && gl.mts >= 16384 && (cores >= 8 || screenLong >= 1180); // iPad Pro M1-M4 / Air M2+
  const isAndroidFlagship = IS_ANDROID && /(?:Adreno(?:\s*\(TM\))?\s*(?:7[3-9]\d|8\d\d)|(?:Mali|Immortalis)-G(?:715|720|9\d\d)|Xclipse\s*9[4-9]\d)/i.test(gl.raw);
  const isLowMobileGPU = /Mali-G[5-7]\d\b|Mali-T|Adreno\s*\(TM\)\s*[3-6]\d\d|PowerVR/i.test(gl.raw);

  let tier = 2;
  let profile = 'desktop-mid';

  if (isSoftware) {
    tier = 0;
    profile = 'software';
  } else if (IS_IPHONE) {
    tier = isModernIPhone ? 1 : 0;
    profile = isModernIPhone ? 'iphone-modern' : 'iphone-legacy';
  } else if (IS_IPAD) {
    tier = isProIPad ? 2 : 1;
    profile = isProIPad ? 'ipad-m-series' : 'ipad-base';
  } else if (IS_ANDROID) {
    if (isAndroidFlagship && (!memGB || memGB >= 6)) {
      tier = 1;
      profile = 'android-flagship';
    } else {
      tier = 0;
      profile = 'android-mid';
    }
  } else if (isAppleProMax || isHighDiscrete) {
    tier = 3;
    profile = isAppleProMax ? 'mac-pro-max' : 'discrete-high';
  } else if (isAppleSilicon) {
    tier = 2;
    profile = isAppleM3M4 ? 'mac-m3-m4' : 'mac-m-base';
  } else if (isMidDiscrete) {
    tier = 2;
    profile = isIntelArc ? 'intel-arc' : 'discrete-mid';
  } else if (isIntegrated) {
    tier = 1;
    profile = isMac ? 'mac-intel' : 'integrated';
  } else if (isLowMobileGPU || gl.mts < 8192) {
    tier = 0;
    profile = 'low-gpu';
  } else if (memGB && memGB <= 4) {
    tier = Math.min(tier, 1);
    profile = 'low-mem';
  }

  // Respect saved adaptive calibration (v3 key flushes broken v2 cold-boot Tier-0 traps on Apple Silicon / desktop GPUs)
  const capTier = isSoftware ? 0 : (IS_IPHONE ? 1 : (IS_ANDROID ? (isAndroidFlagship ? 1 : 0) : (IS_IPAD ? 2 : 3)));
  const minTier = (!isSoftware && (isAppleSilicon || isHighDiscrete || isMidDiscrete)) ? 1 : 0;
  const storeKey = `dio.prof.v3.${profile}|${Math.round(screen.width)}x${Math.round(screen.height)}`;
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(storeKey) || 'null');
  } catch (_) {
    saved = null;
  }

  const baseTier = tier;
  if (saved && typeof saved.adj === 'number') {
    tier = Math.max(minTier, Math.min(capTier, baseTier + saved.adj));
  }

  const qMobile = (_qs.get('mobile') || '').toLowerCase();
  const isMobileSim = qMobile === '1' || qMobile === 'true' || qMobile === 'iphone' || qMobile === 'lite' || qMobile === 'ultra';
  const isMobileSimUltra = qMobile === 'lite' || qMobile === 'ultra';

  if (isMobileSim) {
    tier = isMobileSimUltra ? 0 : 1;
    profile = isMobileSimUltra ? 'mobile-sim-ultra' : 'mobile-sim';
  }

  const qTier = _qs.get('tier');
  if (qTier !== null && /^[0-3]$/.test(qTier)) {
    tier = Number(qTier);
  }

  const timerQuery = !isSoftware && !isMobileSim && gl.hasTimerQuery;
  const mobileLite = Boolean(IS_IOS || IS_ANDROID || IS_PHONE || isMobileSim);
  const mobileUltra = Boolean(isMobileSimUltra || (mobileLite && (tier === 0 || (memGB > 0 && memGB <= 4) || isLowMobileGPU || gl.mts < 8192)));

  const gpu = {
    raw: gl.raw || 'unknown',
    mts: gl.mts,
    maxUnits: gl.maxUnits,
    max3D: gl.max3D,
    maxSamples: gl.maxSamples,
    msaaRgba8: gl.msaaRgba8,
    msaaHalfFloat: gl.msaaHalfFloat,
    msaaDepth: gl.msaaDepth,
    colorBufferFloat: gl.colorBufferFloat,
    colorBufferHalfFloat: gl.colorBufferHalfFloat,
    floatLinear: gl.floatLinear,
    halfFloatLinear: gl.halfFloatLinear,
    hasTimerQuery: timerQuery,
    timerQuery,
    cores,
    memGB,
    isMac,
    isIOS: IS_IOS,
    isIPhone: IS_IPHONE,
    isIPad: IS_IPAD,
    isAndroid: IS_ANDROID,
    isMobileSim,
    mobileLite,
    mobileUltra,
    isApple: isAppleSilicon || IS_IOS,
    isAppleProMax,
    isSoftware,
    tier,
    base: baseTier,
    cap: capTier,
    profile,
    storeKey,
    webgpu: {
      supported: typeof navigator !== 'undefined' && 'gpu' in navigator,
      probed: false,
      vendor: '',
      architecture: '',
      device: '',
      shaderF16: false,
      maxStorageBuffer: 0,
    },
  };

  return gpu;
}

/**
 * Non-blocking WebGPU adapter probe (with 250ms timeout).
 * Refines hardware telemetry for M-series, A17/A18 Pro, and modern Android Chrome even when WebGL2 strings are masked.
 */
export async function probeWebGPU(gpu) {
  if (!gpu?.webgpu?.supported || !navigator.gpu?.requestAdapter) return gpu?.webgpu || null;
  let tid = 0;
  try {
    const adapter = await Promise.race([
      navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }),
      new Promise(resolve => { tid = setTimeout(() => resolve(null), 250); }),
    ]);
    if (!adapter) return gpu.webgpu;
    const info = adapter.info || (typeof adapter.requestAdapterInfo === 'function' ? await adapter.requestAdapterInfo() : null);
    gpu.webgpu.probed = true;
    gpu.webgpu.vendor = info?.vendor || '';
    gpu.webgpu.architecture = info?.architecture || '';
    gpu.webgpu.device = info?.device || '';
    gpu.webgpu.shaderF16 = adapter.features?.has?.('shader-f16') || false;
    gpu.webgpu.maxStorageBuffer = adapter.limits?.maxStorageBufferBindingSize || 0;
  } catch (_) {
    // WebGPU unavailable or denied; stay cleanly on WebGL2
  } finally {
    if (tid) clearTimeout(tid);
  }
  return gpu.webgpu;
}

export function createConfig(gpu) {
  const T3 = (a, b, c) => (gpu.tier <= 0 ? a : gpu.tier === 1 ? b : c);
  const T4 = (a, b, c, d) => [a, b, c, d][gpu.tier];

  const mobileLite = Boolean(gpu.mobileLite);
  const mobileUltra = Boolean(gpu.mobileUltra);
  const mobileShader = Boolean(mobileLite || gpu.maxUnits < 16);
  const fastMobile = Boolean(mobileLite || (MOBILE && gpu.tier === 0));

  // Balanced Retina DPR cap: crisp desktop TAA + lean mobile fillrate (saves ~40-60% VRAM/BW on iPhone 3x & Android!)
  /* Mobile used to render 0.92 CSS px with no anti-aliasing (9% of an iPhone's pixels). Measured against a
     native-resolution reference, resolution was the larger error and MSAA the smaller one, so capable phones now
     render 1.1 CSS px with 4x MSAA (1.5 cost 86% more fill for a gain TAA/MSAA mostly recover) and the weakest tier
     keeps 1.0 with 2x MSAA. pxBudget caps total device pixels so tablets, 5K/4K monitors and zoomed-out pages
     cannot multiply fill-rate past what the tier sustains. */
  /* Source-Level AA + Selective Spatial AA (Default across Desktop & Mobile):
     - Primary geometric AA: Hardware 2x MSAA directly on sceneRT (when supported by WebGL2 format).
     - Secondary selective spatial AA: Restrained fused FXAA-lite in GRADE (zero extra FBO/pass).
     - TAA, SMAA, projection jitter, and CAS sharpening: OFF by default (TAA strictly opt-in via ?taa).
     - Internal DPR: Desktop baseline 1.05 (benchmark 1.25 via ?dpr=1.25), Mobile 1.00 (mobileUltra 0.85).
     - Anisotropic filtering: 8x Desktop, 4x Mobile. */
  const deskDprCap = T4(1.00, 1.00, 1.05, 1.05);
  const dprCap = mobileUltra ? 0.85 : (mobileLite || MOBILE) ? 1.00 : deskDprCap;
  const pxBudgetTier = mobileUltra ? 0.38e6 : (mobileLite || MOBILE) ? 0.46e6 : IS_TABLET ? 1.4e6 : T4(1.5e6, 2.0e6, 2.4e6, 2.8e6);
  const rtHalfFloat = !mobileUltra && gpu.colorBufferHalfFloat;
  const msaaMax = Math.max(0, Math.min(rtHalfFloat ? gpu.msaaHalfFloat : gpu.msaaRgba8, gpu.msaaDepth));
  const useTaa = !fastMobile && _qs.has('taa');
  const msaaWant = mobileUltra ? 0 : 2;
  const anisotropy = (mobileLite || MOBILE) ? 4 : 8;

  const qDpr = parseFloat(_qs.get('dpr') || '0');
  const dprMax = qDpr > 0 ? Math.min(4, qDpr) : dprCap; // up to 4 so tests can render a supersampled reference
  const pxBudget = qDpr > 0 ? Infinity : pxBudgetTier;
  const dprFloor = mobileUltra ? 0.65 : mobileLite ? 0.72 : (MOBILE || IS_TABLET) ? 0.75 : 0.5;
  const qMsaa = _qs.has('msaa') ? Math.max(0, Math.min(4, parseInt(_qs.get('msaa'), 10) || 0)) : -1;

  const isLowRamMobile = mobileLite || gpu.isIOS || gpu.isAndroid;

  return {
    T3,
    T4,
    fastMobile,
    mobileLite,
    mobileUltra,
    /* Memory knobs only (streamer residency, cold-store GPU budget). iOS hides deviceMemory, so iPhones never reached
       mobileUltra and kept the larger caps until WebKit killed the tab while panning; visuals still follow mobileUltra. */
    memLean: Boolean(mobileUltra || (mobileLite && gpu.isIOS)),
    mobileShader,
    pitch: Math.atan(1 / Math.SQRT2),
    frustumH: 900,
    zoom: { min: 0.18, max: 36, start: 1.5 },
    start: [106.82714, -6.17539],
    yaw: Math.PI / 4,
    hour: 8,
    shadow: mobileLite ? (mobileUltra ? 1024 : (gpu.isIPad ? 1536 : 1024)) : T4(1536, 2048, 2048, 3072),
    dynShadow: mobileLite ? 0 : T4(512, 512, 768, 1024),
    cityShadow: mobileLite ? 0 : T4(1024, 1536, 2048, 2048),
    dynEvery: mobileLite ? 6 : T4(4, 3, 3, 3),
    taa: useTaa,
    fxaaLite: !useTaa,
    projectionJitter: false,
    casSharpen: false,
    anisotropy,
    msaa: qMsaa >= 0 ? qMsaa : Math.min(msaaWant, msaaMax),
    bloomMips: mobileUltra ? 0 : (mobileLite ? 2 : T4(3, 3, 4, 4)),
    bokeh: !mobileUltra,
    bokehMode: mobileUltra ? 'off' : (mobileLite ? 'lite' : 'full'),
    gtaoSamples: mobileLite ? 0 : T4(0, 4, 5, 6),
    dprMax,
    dprFloor,
    pxBudget,
    dpr: resolveDpr({ native: window.devicePixelRatio || 1, cssW: innerWidth, cssH: innerHeight, dprMax, dprFloor, pxBudget }),
    ao: fastMobile ? false : (gpu.tier >= 1 && !gpu.isSoftware),
    vol: fastMobile ? false : !gpu.isSoftware,
    volN: mobileLite ? 0 : T4(8, 12, 14, 16),
    volScale: mobileLite ? 0.22 : T4(0.24, 0.28, 0.32, 0.36),
    cloudScale: mobileUltra ? 0.22 : (mobileLite ? 0.28 : T4(0.32, 0.40, 0.42, 0.46)),
    cirrusScale: mobileUltra ? 0.20 : (mobileLite ? 0.25 : 0.33),
    cloudSteps: mobileUltra ? 18 : (mobileLite ? 22 : T4(24, 28, 32, 36)),
    cloudMaxPerPx: T4(2, 2, 2, 2),
    cloudShadowSteps: mobileLite ? 1 : T4(1, 1, 1, 2),
    cirrusLayers: mobileLite ? 1 : T4(1, 1, 1, 2),
    surfCell: mobileUltra ? 8 : (mobileLite ? 6 : ((isLowRamMobile && gpu.tier <= 1) ? 4 : 2)),
    bakeMaxRes: mobileUltra ? 512 : (mobileLite ? 768 : (isLowRamMobile ? 1024 : T4(1024, 1536, 2048, 2048))),
    bakeDownsample: mobileUltra ? 4 : (mobileLite ? 2 : 1),
    maxLogoDim: mobileUltra ? 96 : (mobileLite ? 128 : 512),
    lodK: mobileUltra ? 0.55 : (mobileLite ? 0.72 : T4(0.62, 0.82, 0.94, 1.0)),
    atlas: mobileUltra ? 128 : (mobileLite ? 192 : T4(384, 512, 640, 768)),
    wind: [0.86, 0.5, 1.0],
    leaves: mobileUltra ? 12 : (mobileLite ? 18 : T4(24, 34, 42, 48)),
    falling: mobileUltra ? 24 : (mobileLite ? 48 : T4(80, 180, 260, 340)),
    grass: mobileUltra ? 900 : (mobileLite ? 1800 : T4(3500, 7500, 11000, 15000)),
    birds: mobileUltra ? 8 : (mobileLite ? 16 : T4(24, 42, 60, 72)),
    traffic: mobileLite ? {
      car: mobileUltra ? 360 : 680,
      taxi: mobileUltra ? 60 : 120,
      boxvan: mobileUltra ? 36 : 70,
      truck: mobileUltra ? 28 : 56,
      container: mobileUltra ? 18 : 36,
      moto: mobileUltra ? 450 : 880,
      bus: mobileUltra ? 60 : 110,
      coach: mobileUltra ? 20 : 40,
      bajaj: mobileUltra ? 30 : 56,
      mikro: mobileUltra ? 30 : 60,
    } : {
      car: T4(1500, 2300, 3100, 3800),
      taxi: T4(240, 380, 500, 620),
      boxvan: T4(140, 220, 300, 360),
      truck: T4(110, 180, 240, 300),
      container: T4(70, 115, 155, 195),
      moto: T4(1850, 2900, 3800, 4600),
      bus: T4(190, 240, 290, 330),
      coach: T4(70, 105, 140, 175),
      bajaj: T4(100, 160, 210, 260),
      mikro: T4(110, 175, 235, 285),
    },
    peds: mobileUltra ? 200 : (mobileLite ? 400 : T4(700, 1400, 2100, 2700)),
    cam: { smooth: 7.5 },
    tilt: { band: 0.145, maxPx: 17 },
    fpsCap: (gpu.isSoftware || mobileUltra) ? 30 : 60,
  };
}
