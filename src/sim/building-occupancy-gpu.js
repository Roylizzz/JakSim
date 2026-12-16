/**
 * Living Buildings GPU Occupancy Texture (`uBldgOccTex`, 512x512 RGBA8 = 262,144 building `fid`s, 1 MB VRAM).
 *
 * Architecture & Hardware Invariants:
 *   - Sampled STRICTLY in the VERTEX shader (`texelFetch(uBldgOccTex, ivec2(fid & 511, fid >> 9), 0)`)
 *     on `buildingMat` ('bld') and `_archGlassMergedBase` ('archGlassMerged'), passing `flat varying vec4 vBldgOcc`
 *     to fragment shader -> 0 extra fragment samplers (respects `bld` 15/16 WebGL2 limit!), 0 new `patch()` keys!
 *   - Drives BOTH real occupancy-coupled window illumination AND animated behind-glass Meso occupant silhouettes
 *     inside `evalInteriorV2Occ()` (`src/engine/renderer.js`), coupled 1:1 to `CITY_INTEL`, `WorldContext`,
 *     operating hours, Ramadan/Lebaran/GBK/Nightlife calendars, power blackouts, and persistent disaster evacuations.
 *   - Pure deterministic math (`computeBuildingOccTexel`) exported without Three.js dependency for Node tests.
 */

import * as THREE from 'three';
import {
  AFF_HOME,
  AFF_APARTMENT,
  AFF_RUKO,
  AFF_OFFICE,
  AFF_MALL,
  AFF_MARKET,
  AFF_CAFE,
  AFF_MINIMARKET,
  AFF_SCHOOL,
  AFF_HOSPITAL,
  AFF_MOSQUE,
  AFF_CIVIC,
  AFF_STATION,
} from './citywide-world-intelligence.js';
import { clamp } from './unified-agent-kernel.js';

export const BLDG_OCC_TEX_W = 512;
export const BLDG_OCC_TEX_H = 512;
export const BLDG_OCC_MAX_FID = BLDG_OCC_TEX_W * BLDG_OCC_TEX_H;

const OCC_IDX_TO_KIND = [
  AFF_HOME,       // 0
  AFF_APARTMENT,  // 1
  AFF_RUKO,       // 2
  AFF_OFFICE,     // 3
  AFF_MALL,       // 4
  AFF_MARKET,     // 5
  AFF_CAFE,       // 6
  AFF_MINIMARKET, // 7
  AFF_SCHOOL,     // 8
  AFF_HOSPITAL,   // 9
  AFF_MOSQUE,     // 10
  AFF_CIVIC,      // 11
  AFF_STATION,    // 12
];
const OCC_KIND_COUNT = OCC_IDX_TO_KIND.length;
const OCC_KIND_TO_IDX = new Map(OCC_IDX_TO_KIND.map((k, idx) => [k, idx]));
const IDX_HOME = 0, IDX_APARTMENT = 1, IDX_RUKO = 2, IDX_OFFICE = 3, IDX_MALL = 4, IDX_CAFE = 6, IDX_MINIMARKET = 7, IDX_CIVIC = 11;

function smooth01(a, b, x) {
  const t = clamp((x - a) / ((b - a) || 1e-6), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Compute per-building RGBA8 GPU occupancy texel `[occNorm, floorActivity, groundActivity, statusOpen]` (0..255)
 * from authoritative `AffordanceRecord` + live `WorldContext` (time-of-day, dayMode, eventMode, weather, blackout, disaster).
 * Zero allocations (writes directly into `out4` Uint8Array/Array).
 */
export function computeBuildingOccTexel(aff, wCtx, out4) {
  if (!aff) {
    out4[0] = 128; out4[1] = 255; out4[2] = 160; out4[3] = 255;
    return out4;
  }

  /* 1) Disaster destruction, fire, contamination, or power outage immediately darkens/evacuates the building */
  const inOutage = wCtx && typeof wCtx.isOutageAt === 'function' ? wCtx.isOutageAt(aff.x, aff.z) : false;
  if (aff.destroyed || aff.burning || inOutage) {
    out4[0] = 0;
    out4[1] = 0;
    out4[2] = 0;
    out4[3] = 0;
    return out4;
  }

  const h = wCtx ? (wCtx.hour ?? 12) : 12;
  const dayMode = wCtx ? (wCtx.dayMode ?? 0) : 0;
  const isCfd = dayMode === 2;
  const isFri = dayMode === 1;
  const workK = wCtx?.workK ?? 0.5;
  const lunchK = wCtx?.lunchK ?? 0;
  const retailK = wCtx?.retailK ?? 0.5;
  const nightK = wCtx?.nightlifeK ?? 0;
  const sahurK = wCtx?.sahurK ?? 0;
  const iftarK = wCtx?.iftarK ?? 0;
  const tarawihK = wCtx?.tarawihK ?? 0;
  const lebaranK = wCtx?.lebaranK ?? 0;
  const rain = wCtx?.rainIntensity ?? 0;

  /* 2) Real citizen occupancy ratio from CITY_INTEL authoritative ledger */
  const cap = Math.max(2, aff.capacity || 12);
  const liveRatio = clamp((aff.occCount || 0) / cap, 0, 1);

  /* 3) Operating-hours & Jakarta urban-rhythm baseline by architectural function */
  const kind = aff.kind || AFF_HOME;
  let schedOcc = 0.40;
  let floorAct = 0.65;
  let groundAct = 0.50;
  let openFlag = 1.0;

  if (kind === AFF_OFFICE || kind === AFF_CIVIC) {
    const workDay = isCfd ? 0.14 : (1 - lebaranK * 0.72);
    const core = smooth01(6.8, 9.2, h) * (1 - smooth01(17.8, 21.5, h));
    const overtime = smooth01(18.0, 19.5, h) * (1 - smooth01(22.5, 24.5, h)) * 0.24;
    const lobby = smooth01(6.2, 8.0, h) * (1 - smooth01(21.0, 23.0, h)) * 0.85;
    schedOcc = clamp((core * 0.88 + overtime) * workDay + 0.06, 0.04, 0.96);
    floorAct = clamp(core * workDay * 0.95 + overtime * 0.45 + 0.08, 0.06, 1.0);
    groundAct = clamp(lobby * (0.45 + 0.55 * workDay) + 0.16, 0.12, 0.95);
  } else if (kind === AFF_CAFE) {
    const is24h = aff.openH === 0 && aff.closeH >= 24;
    const openH = aff.openH >= 0 ? aff.openH : 7;
    const closeH = aff.closeH > 0 ? aff.closeH : 22.5;
    const isOpen = is24h || (h >= openH && h <= closeH) || (sahurK > 0.25 && is24h);
    const mealPeak = Math.max(
      smooth01(7.0, 9.5, h) * (1 - smooth01(10.5, 11.5, h)) * 0.68,
      lunchK * 0.95,
      smooth01(17.2, 19.2, h) * (1 - smooth01(21.5, 23.5, h)) * 0.92,
      iftarK * 1.0,
      is24h ? Math.max(0.42, nightK * 0.85, sahurK * 0.88) : nightK * 0.65,
    );
    schedOcc = isOpen ? clamp(0.32 + mealPeak * 0.65, 0.24, 1.0) : 0.04;
    floorAct = isOpen ? clamp(0.45 + mealPeak * 0.55, 0.30, 1.0) : 0.05;
    groundAct = isOpen ? clamp(0.62 + mealPeak * 0.38, 0.55, 1.0) : 0.06;
    openFlag = isOpen ? 1.0 : 0.18;
  } else if (kind === AFF_MALL || kind === AFF_MARKET) {
    const isMarket = kind === AFF_MARKET;
    const open = isMarket
      ? smooth01(4.5, 6.2, h) * (1 - smooth01(15.5, 18.0, h))
      : smooth01(9.5, 10.6, h) * (1 - smooth01(21.5, 22.8, h));
    const peak = isMarket ? smooth01(5.5, 9.0, h) * (1 - smooth01(12.0, 16.0, h))
      : Math.max(retailK, lunchK * 0.85, iftarK * 0.96, nightK * 0.65);
    schedOcc = clamp(open * (0.38 + 0.62 * peak) + (rain > 0.25 ? 0.14 * open : 0), 0.05, 1.0);
    floorAct = clamp(open * (0.55 + 0.45 * peak), 0.06, 1.0);
    groundAct = clamp(open * 0.92 + 0.10, 0.08, 1.0);
  } else if (kind === AFF_MINIMARKET) {
    schedOcc = clamp(0.45 + 0.40 * Math.max(retailK, nightK * 0.7, sahurK * 0.8), 0.38, 0.95);
    floorAct = 0.75;
    groundAct = 0.96;
  } else if (kind === AFF_RUKO) {
    const open = smooth01(7.5, 9.2, h) * (1 - smooth01(20.5, 22.5, h));
    const eveRes = smooth01(18.0, 19.5, h) * (1 - smooth01(23.2, 24.8, h)) * 0.58;
    schedOcc = clamp(Math.max(open * (0.45 + 0.45 * retailK), eveRes, sahurK * 0.55), 0.12, 0.95);
    floorAct = clamp(Math.max(open * 0.55, eveRes * 0.9, sahurK * 0.7), 0.14, 0.95);
    groundAct = clamp(open * 0.88 + iftarK * 0.35 + 0.10, 0.10, 0.98);
  } else if (kind === AFF_HOSPITAL || kind === AFF_STATION) {
    schedOcc = clamp(0.62 + 0.32 * Math.max(workK, retailK), 0.55, 0.98);
    floorAct = 0.88;
    groundAct = 0.95;
  } else if (kind === AFF_SCHOOL) {
    const schoolDay = (isCfd || lebaranK > 0.4) ? 0.05 : 1.0;
    const cls = smooth01(6.5, 7.5, h) * (1 - smooth01(14.5, 16.5, h));
    schedOcc = clamp(cls * 0.92 * schoolDay + 0.04, 0.03, 0.95);
    floorAct = clamp(cls * schoolDay, 0.04, 0.95);
    groundAct = clamp(cls * 0.85 * schoolDay + 0.10, 0.08, 0.92);
  } else if (kind === AFF_MOSQUE) {
    const prayer = Math.max(
      smooth01(4.2, 4.8, h) * (1 - smooth01(5.4, 6.0, h)) * 0.85,
      isFri ? smooth01(11.3, 12.1, h) * (1 - smooth01(13.1, 13.7, h)) * 1.0 : 0.30,
      smooth01(17.7, 18.2, h) * (1 - smooth01(19.6, 20.5, h)) * 0.90,
      tarawihK * 1.0,
      sahurK * 0.65,
    );
    schedOcc = clamp(0.20 + prayer * 0.80, 0.18, 1.0);
    floorAct = clamp(0.35 + prayer * 0.65, 0.25, 1.0);
    groundAct = clamp(0.45 + prayer * 0.55, 0.35, 1.0);
  } else {
    /* AFF_APARTMENT & AFF_HOME: warm evening/night occupancy + Subuh + Ramadan Sahur surge! */
    const homeDay = isCfd ? 0.62 : (0.28 + 0.35 * lebaranK);
    const eve = smooth01(17.2, 19.2, h) * (1 - smooth01(22.5, 24.8, h)) * 0.92;
    const subuh = smooth01(4.1, 4.7, h) * (1 - smooth01(5.8, 6.8, h)) * 0.72;
    const sahur = sahurK * 0.92;
    const rainHome = rain > 0.2 ? 0.16 : 0;
    schedOcc = clamp(Math.max(homeDay, eve, subuh, sahur) + rainHome, 0.15, 0.98);
    floorAct = clamp(Math.max(0.24, eve * 0.95, subuh * 0.75, sahur * 0.90), 0.18, 1.0);
    groundAct = kind === AFF_APARTMENT ? clamp(0.58 + eve * 0.35, 0.45, 0.95) : clamp(schedOcc * 0.85, 0.18, 0.92);
  }

  /* Blend live CITY_INTEL occupancy (boosts buildings with real active agents inside!) */
  const occFinal = clamp(schedOcc * 0.62 + liveRatio * 0.58, 0.02, 1.0);
  const flFinal = clamp(floorAct * 0.78 + liveRatio * 0.32, 0.04, 1.0);
  const grFinal = clamp(groundAct * 0.75 + liveRatio * 0.35, 0.04, 1.0);

  out4[0] = Math.min(255, Math.max(0, (occFinal * 255 + 0.5) | 0));
  out4[1] = Math.min(255, Math.max(0, (flFinal * 255 + 0.5) | 0));
  out4[2] = Math.min(255, Math.max(0, (grFinal * 255 + 0.5) | 0));
  out4[3] = Math.min(255, Math.max(0, (openFlag * 255 + 0.5) | 0));
  return out4;
}

/**
 * Create the live GPU `uBldgOccTex` controller bound to `ctx.U.uBldgOccTex` & `ctx.U.uBldgOccOn`.
 */
export function createBuildingOccupancyGpu(ctx, registry) {
  const data = new Uint8Array(BLDG_OCC_MAX_FID * 4);
  for (let i = 0; i < BLDG_OCC_MAX_FID; i++) {
    const o = i * 4;
    data[o] = 128; data[o + 1] = 255; data[o + 2] = 160; data[o + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, BLDG_OCC_TEX_W, BLDG_OCC_TEX_H, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;

  if (ctx?.U) {
    if (ctx.U.uBldgOccTex) ctx.U.uBldgOccTex.value = tex;
    if (ctx.U.uBldgOccOn) ctx.U.uBldgOccOn.value = 1;
  }

  /* Compact flat arrays mapping indexed CITY_INTEL affordances -> GPU `fid` (zero per-frame Map lookups!) */
  let affIds = new Int32Array(0);
  let fids = new Int32Array(0);
  let kinds = new Uint8Array(0);
  let specialFlags = new Uint8Array(0); // bit 0: sub-venue (has parentOsmId), bit 1: custom cafe openH/closeH
  let parentAffIdx = new Int32Array(0);
  let lastOcc = new Int16Array(0);
  let mappedCount = 0;
  let lastIndexedLen = 0;
  let _accDt = 0;
  let _lastHourBucket = -999;
  let _lastEventMode = '';
  let _lastDayMode = -1;
  let _lastRainBucket = -1;
  let _lastHadHazard = false;
  let _updates = 0;
  let _lastMs = 0;
  let _forceDirty = true;
  const _tmp4 = new Uint8Array(4);
  const _baseR = new Uint8Array(16);
  const _baseG = new Uint8Array(16);
  const _baseB = new Uint8Array(16);
  const _baseA = new Uint8Array(16);
  const _kindDummy = { kind: 0, capacity: 12, occCount: 0, openH: -1, closeH: -1, destroyed: false, burning: false, x: 0, z: 0 };

  const stats = {
    mappedFids: 0,
    activeLitBuildings: 0,
    evacuatedDarkBuildings: 0,
    avgOfficeOcc: 0,
    avgRetailOcc: 0,
    avgHomeOcc: 0,
    updatesCount: 0,
    lastUpdateMs: 0,
  };

  function rebuildMapping() {
    if (!registry || !ctx?.BID) return;
    const items = registry.items;
    if (items.length === lastIndexedLen && mappedCount > 0) return;
    lastIndexedLen = items.length;
    const tmpA = [];
    const tmpF = [];
    const tmpK = [];
    const tmpS = [];
    const tmpP = [];
    const bidMap = ctx.BID;
    const fidToFirstAff = new Map();
    for (let i = 0; i < items.length; i++) {
      const aff = items[i];
      if (!aff) continue;
      let fid = bidMap.get(aff.osmId);
      const isSub = fid === undefined && Boolean(aff.parentOsmId);
      if (isSub) fid = bidMap.get(aff.parentOsmId);
      if (fid === undefined || fid < 0 || fid >= BLDG_OCC_MAX_FID) continue;
      if (!isSub && !fidToFirstAff.has(fid)) fidToFirstAff.set(fid, i);
      const k = OCC_KIND_TO_IDX.get(aff.kind) ?? IDX_HOME;
      const customCafe = k === IDX_CAFE && (aff.openH >= 0 || aff.closeH > 0);
      tmpA.push(i);
      tmpF.push(fid);
      tmpK.push(k);
      tmpS.push((isSub ? 1 : 0) | (customCafe ? 2 : 0));
      tmpP.push(isSub ? (fidToFirstAff.get(fid) ?? -1) : -1);
    }
    mappedCount = tmpA.length;
    affIds = new Int32Array(tmpA);
    fids = new Int32Array(tmpF);
    kinds = new Uint8Array(tmpK);
    specialFlags = new Uint8Array(tmpS);
    parentAffIdx = new Int32Array(tmpP);
    lastOcc = new Int16Array(mappedCount);
    lastOcc.fill(-1);
    stats.mappedFids = mappedCount;
    _forceDirty = true;
  }

  function markDirty() {
    _forceDirty = true;
  }

  let _lastPfEpoch = 0;
  function _pfPresenceK(pf, i) {
    if (!(i >= 0 && i < pf.nItems)) return 1;
    const a = pf.alive[i], res = pf.res[i];
    return res > 0 ? a * Math.max(0, 1 - pf.displaced[i] / res) * 0.5 + a * 0.5 : a;
  }

  function update(wCtx, dt = 0) {
    if (!registry || !ctx?.BID) return false;
    if (registry.items.length !== lastIndexedLen) rebuildMapping();
    if (mappedCount === 0) return false;

    const hourBucket = Math.floor(((wCtx?.hour ?? 12) % 24) * 12); // every 5 sim-minutes
    const dayMode = wCtx?.dayMode ?? 0;
    const evMode = wCtx?.eventMode || 'none';
    const rainBucket = Math.round((wCtx?.rainIntensity || 0) * 5);
    const hasHazard = Boolean(
      (wCtx?.activeDisasterCount || 0) > 0
      || (wCtx?.disasterSeverity || 0) > 0.01
      || (wCtx?.outageZones?.length || 0) > 0
      || (ctx?.disaster?.ledger?.zones?.length || 0) > 0,
    );
    _accDt += dt;
    const globalChanged = _forceDirty
      || hourBucket !== _lastHourBucket
      || dayMode !== _lastDayMode
      || evMode !== _lastEventMode
      || rainBucket !== _lastRainBucket
      || hasHazard !== _lastHadHazard
      || (ctx.populationField?._damageEpoch || 0) !== _lastPfEpoch;
    if (!globalChanged && _accDt < 0.75) return false;

    const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
    _accDt = 0;
    _forceDirty = false;
    _lastHourBucket = hourBucket;
    _lastDayMode = dayMode;
    _lastEventMode = evMode;
    _lastRainBucket = rainBucket;
    _lastHadHazard = hasHazard;
    _lastPfEpoch = ctx.populationField?._damageEpoch || 0;
    /* Partial structural loss and displaced residents from the population field dim the building's
       windows and occupants the same way the logical census counts them (full loss stays aff.destroyed). */
    const pf = ctx.populationField && ctx.populationField.nItems ? ctx.populationField : null;

    /* Precompute 13-entry per-kind baseline RGBA8 LUT (13 calls instead of 107,835 -> 50x-100x faster, 0 byte delta!) */
    const lutWCtx = hasHazard ? { ...wCtx, isOutageAt: null } : wCtx;
    for (let k = 0; k < OCC_KIND_COUNT; k++) {
      _kindDummy.kind = OCC_IDX_TO_KIND[k];
      computeBuildingOccTexel(_kindDummy, lutWCtx, _tmp4);
      _baseR[k] = _tmp4[0];
      _baseG[k] = _tmp4[1];
      _baseB[k] = _tmp4[2];
      _baseA[k] = _tmp4[3];
    }

    const items = registry.items;
    let changed = false;

    if (globalChanged || hasHazard) {
      let litCnt = 0, darkCnt = 0;
      let offSum = 0, offN = 0, retSum = 0, retN = 0, homSum = 0, homN = 0;
      for (let i = 0; i < mappedCount; i++) {
        const aff = items[affIds[i]];
        const fid = fids[i];
        const k = kinds[i];
        const sp = specialFlags[i];
        const occ = aff.occCount | 0;
        lastOcc[i] = occ;
        const o = fid * 4;
        let r, g, b, a;
        const pfK = pf ? _pfPresenceK(pf, aff.id) : 1;
        if (!hasHazard && occ === 0 && sp === 0 && !aff.destroyed && !aff.burning) {
          r = _baseR[k]; g = _baseG[k]; b = _baseB[k]; a = _baseA[k];
        } else {
          computeBuildingOccTexel(aff, wCtx, _tmp4);
          r = _tmp4[0]; g = _tmp4[1]; b = _tmp4[2]; a = _tmp4[3];
          if ((sp & 1) !== 0) {
            r = Math.max(data[o], r);
            g = Math.max(data[o + 1], g);
            b = Math.max(data[o + 2], b);
            a = Math.min(data[o + 3], a);
          }
        }
        if (pfK < 0.999) { r = (r * pfK + 0.5) | 0; g = (g * pfK + 0.5) | 0; b = (b * pfK + 0.5) | 0; }
        if (data[o] !== r || data[o + 1] !== g || data[o + 2] !== b || data[o + 3] !== a) {
          data[o] = r; data[o + 1] = g; data[o + 2] = b; data[o + 3] = a;
          changed = true;
        }
        if (a === 0) darkCnt++;
        else if (r > 35 || b > 80) litCnt++;
        if (k === IDX_OFFICE || k === IDX_CIVIC) { offSum += r; offN++; }
        else if (k === IDX_CAFE || k === IDX_MALL || k === IDX_RUKO || k === IDX_MINIMARKET) { retSum += r; retN++; }
        else if (k === IDX_HOME || k === IDX_APARTMENT) { homSum += r; homN++; }
      }
      stats.activeLitBuildings = litCnt;
      stats.evacuatedDarkBuildings = darkCnt;
      stats.avgOfficeOcc = offN ? +(offSum / (offN * 255)).toFixed(3) : 0;
      stats.avgRetailOcc = retN ? +(retSum / (retN * 255)).toFixed(3) : 0;
      stats.avgHomeOcc = homN ? +(homSum / (homN * 255)).toFixed(3) : 0;
    } else {
      /* Incremental steady-state scan: only recompute buildings whose live occCount or damage state actually changed! */
      for (let i = 0; i < mappedCount; i++) {
        const aff = items[affIds[i]];
        const occ = aff.occCount | 0;
        const sp = specialFlags[i];
        if (occ === lastOcc[i] && !aff.destroyed && !aff.burning && (sp & 1) === 0) continue;
        lastOcc[i] = occ;
        const fid = fids[i];
        const k = kinds[i];
        const o = fid * 4;
        let r, g, b, a;
        if ((sp & 1) !== 0) {
          const pIdx = parentAffIdx[i];
          if (pIdx >= 0) {
            computeBuildingOccTexel(items[pIdx], wCtx, _tmp4);
            r = _tmp4[0]; g = _tmp4[1]; b = _tmp4[2]; a = _tmp4[3];
            computeBuildingOccTexel(aff, wCtx, _tmp4);
            r = Math.max(r, _tmp4[0]); g = Math.max(g, _tmp4[1]); b = Math.max(b, _tmp4[2]); a = Math.min(a, _tmp4[3]);
          } else {
            computeBuildingOccTexel(aff, wCtx, _tmp4);
            r = _tmp4[0]; g = _tmp4[1]; b = _tmp4[2]; a = _tmp4[3];
          }
        } else if (occ === 0 && sp === 0 && !aff.destroyed && !aff.burning) {
          r = _baseR[k]; g = _baseG[k]; b = _baseB[k]; a = _baseA[k];
        } else {
          computeBuildingOccTexel(aff, wCtx, _tmp4);
          r = _tmp4[0]; g = _tmp4[1]; b = _tmp4[2]; a = _tmp4[3];
        }
        if (data[o] !== r || data[o + 1] !== g || data[o + 2] !== b || data[o + 3] !== a) {
          data[o] = r; data[o + 1] = g; data[o + 2] = b; data[o + 3] = a;
          changed = true;
        }
      }
    }

    if (changed) {
      tex.needsUpdate = true;
      _updates++;
    }
    _lastMs = typeof performance !== 'undefined' ? +(performance.now() - t0).toFixed(2) : 0;
    stats.updatesCount = _updates;
    stats.lastUpdateMs = _lastMs;
    return changed;
  }

  function dispose() {
    tex.dispose();
  }

  rebuildMapping();
  return {
    texture: tex,
    rebuildMapping,
    markDirty,
    update,
    dispose,
    getAudit: () => ({ ...stats }),
  };
}
