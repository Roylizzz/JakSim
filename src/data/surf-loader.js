import * as THREE from 'three';
import { loadCachedBinary, saveCachedBinaryDeferred } from '../core/cache.js';
import { assetManager } from '../core/asset-manager.js';
import { buildSurfAndHeight } from '../workers/surf-core.js';

const SURF_ALGO_VER = 'surf-v4';

function resolveSurfCell(ctx) {
  const { CFG, SD, SW, renderer } = ctx;
  const maxTex = Math.min(4096, renderer?.capabilities?.maxTextureSize || 4096);
  return Math.max(CFG.surfCell || 2, Math.ceil(Math.max(SW, SD) / (maxTex - 16)));
}

function packSurfPayload(ctx, G2) {
  const { MODB, RAILPL, REC, ROADS, SD, SPEC, SW, SX0, SZ0, TREES, hj, orient, pts2 } = ctx;

  // 1. MODB buildings
  let totalBPts = 0;
  for (let i = 0; i < MODB.length; i++) totalBPts += MODB[i].ring.length;
  const bPts = new Float32Array(totalBPts * 2);
  const bOff = new Uint32Array(MODB.length);
  const bLen = new Uint16Array(MODB.length);
  const bTyp = new Uint8Array(MODB.length);
  const bIsVilla = new Uint8Array(MODB.length);
  const bCX = new Float32Array(MODB.length);
  const bCZ = new Float32Array(MODB.length);
  const bH = new Float32Array(MODB.length);
  const bFrontNX = new Float32Array(MODB.length);
  const bFrontNZ = new Float32Array(MODB.length);
  const bLu = new Uint8Array(MODB.length);
  const pStore = ctx.PARCEL_STORE || null;
  const _tmpP = {};
  let p = 0;
  const inModb = new Set();
  for (let i = 0; i < MODB.length; i++) {
    const B = MODB[i], ring = B.ring;
    if (B.r) inModb.add(B.r);
    bOff[i] = p; bLen[i] = ring.length;
    for (let k = 0; k < ring.length; k++) { bPts[p++] = ring[k][0]; bPts[p++] = ring[k][1]; }
    const typ = B.typ || '';
    bTyp[i] = typ === 'kampung' ? 1 : typ === 'rumah' ? 2 : typ === 'ruko' ? 3 : /kantor|hotel|komersial|apartemen/.test(typ) ? 4 : 0;
    bIsVilla[i] = (B.r.resTier === 'elite_villa' || B.r.zone === 'villa' || /neoklasik|kontemp|biofilik|american/.test(B.r.indoArch || '')) ? 1 : 0;
    bCX[i] = B.c[0]; bCZ[i] = B.c[1];
    bH[i] = (typeof B.top === 'number' ? B.top : (B.r.h || 7));
    const pr = pStore && B.r ? pStore.readInto(B.r.id, _tmpP) : null;
    if (pr) {
      bLu[i] = pr.inferredLu || 0;
      if (pr.roadClass > 0 && pr.frontConfidence >= 0.45 && pr.frontEdge < ring.length) {
        const a = ring[pr.frontEdge], b = ring[(pr.frontEdge + 1) % ring.length];
        const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
        if (l > 0.5) { bFrontNX[i] = dz / l; bFrontNZ[i] = -dx / l; }
      }
    }
  }

  // 2. REC.b landmarks/bespoke/building:part parents NOT already rasterized via MODB
  const lmRings = [];
  const lmHs = [];
  let totalLmPts = 0;
  for (let i = 0; i < REC.b.length; i++) {
    const r = REC.b[i];
    if (inModb.has(r) || r._skipOverlap || r.mon) continue;
    const rh = r.h || 0;
    if (rh < 4) continue;
    const ring = orient(r.r.map(pts2))[0];
    if (!ring || ring.length < 3) continue;
    lmRings.push(ring); lmHs.push(rh); totalLmPts += ring.length;
  }
  const lmPts = new Float32Array(totalLmPts * 2);
  const lmOff = new Uint32Array(lmRings.length);
  const lmLen = new Uint16Array(lmRings.length);
  const lmH = new Float32Array(lmRings.length);
  p = 0;
  for (let i = 0; i < lmRings.length; i++) {
    const rg = lmRings[i];
    lmOff[i] = p; lmLen[i] = rg.length; lmH[i] = lmHs[i];
    for (let k = 0; k < rg.length; k++) { lmPts[p++] = rg[k][0]; lmPts[p++] = rg[k][1]; }
  }

  // 3. Elevated rail & roads
  const lines = [];
  let totalLPts = 0;
  for (const rl of RAILPL) if (rl.y > 1.5) { lines.push([rl.pl.p, 3.2, rl.y + 1.0]); totalLPts += rl.pl.p.length; }
  for (const rd of ROADS) if (rd.r.y > 1.5) { lines.push([rd.pl.p, (rd.r.w || 8) * 0.5, rd.r.y + 0.5]); totalLPts += rd.pl.p.length; }
  const linePts = new Float32Array(totalLPts * 2);
  const lineOff = new Uint32Array(lines.length);
  const lineLen = new Uint16Array(lines.length);
  const lineHW = new Float32Array(lines.length);
  const lineH = new Float32Array(lines.length);
  p = 0;
  for (let i = 0; i < lines.length; i++) {
    const [pts, hw, h] = lines[i];
    lineOff[i] = p; lineLen[i] = pts.length; lineHW[i] = hw; lineH[i] = h;
    for (let k = 0; k < pts.length; k++) { linePts[p++] = pts[k][0]; linePts[p++] = pts[k][1]; }
  }

  // 4. Trees
  const tCount = TREES.length;
  const tXY = new Float32Array(tCount * 2);
  const tRad = new Float32Array(tCount);
  const tH = new Float32Array(tCount);
  for (let i = 0; i < tCount; i++) {
    const [tx, tz, sp, src, shr] = TREES[i], S0 = SPEC[sp] || SPEC[0];
    const sc = (src === 0 ? 1.05 : 0.95) * (0.75 + 0.5 * hj(tx, tz)) * (shr || 1);
    tXY[i * 2] = tx; tXY[i * 2 + 1] = tz;
    tH[i] = (S0.H || 10) * sc * (0.88 + 0.25 * hj(tz, tx));
    tRad[i] = Math.max(2.5, (S0.R || 4) * sc);
  }

  return {
    SX0, SZ0, SW, SD, G2,
    bPts, bOff, bLen, bTyp, bIsVilla, bCX, bCZ, bH, bFrontNX, bFrontNZ, bLu, bCount: MODB.length,
    lmPts, lmOff, lmLen, lmH, lmCount: lmRings.length,
    monas: ctx.state.MONAS ? ctx.state.MONAS.c : null,
    linePts, lineOff, lineLen, lineHW, lineH, lineCount: lines.length,
    tXY, tRad, tH, tCount,
  };
}

async function runSurfWorker(ctx, g2) {
  const payload = packSurfPayload(ctx, g2);
  if (typeof Worker !== 'undefined') {
    try {
      const worker = new Worker(new URL('../workers/surf.worker.js', import.meta.url), { type: 'module' });
      const transfer = [
        payload.bPts.buffer, payload.bOff.buffer, payload.bLen.buffer, payload.bTyp.buffer,
        payload.bIsVilla.buffer, payload.bCX.buffer, payload.bCZ.buffer, payload.bH.buffer,
        payload.bFrontNX.buffer, payload.bFrontNZ.buffer, payload.bLu.buffer,
        payload.lmPts.buffer, payload.lmOff.buffer, payload.lmLen.buffer, payload.lmH.buffer,
        payload.linePts.buffer, payload.lineOff.buffer, payload.lineLen.buffer, payload.lineHW.buffer, payload.lineH.buffer,
        payload.tXY.buffer, payload.tRad.buffer, payload.tH.buffer,
      ];
      return await new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          worker.terminate();
          reject(new Error('surf-worker timeout'));
        }, 15000);
        worker.onmessage = (ev) => {
          clearTimeout(timer);
          worker.terminate();
          if (ev.data?.ok) resolve(ev.data);
          else reject(new Error(ev.data?.error || 'surf-worker failed'));
        };
        worker.onerror = (err) => {
          clearTimeout(timer);
          worker.terminate();
          reject(err);
        };
        worker.onmessageerror = (err) => {
          clearTimeout(timer);
          worker.terminate();
          reject(err);
        };
        worker.postMessage(payload, transfer);
      });
    } catch (_) {
      // Main-thread fallback repacks cleanly without duplicating buffers in the happy path
    }
  }
  return buildSurfAndHeight(packSurfPayload(ctx, g2));
}

function saveSurfCache(metaTs, cacheTag, res, tier) {
  const meta = {
    NX: res.NX,
    NZ: res.NZ,
    HX: res.HX,
    HZ: res.HZ,
    surfBytes: res.data.byteLength,
  };
  const surfData = res.data;
  const heightData = res.hData;
  saveCachedBinaryDeferred(metaTs, cacheTag, meta, () => {
    const combined = new Uint8Array(surfData.byteLength + heightData.byteLength);
    combined.set(surfData, 0);
    combined.set(new Uint8Array(heightData.buffer, heightData.byteOffset, heightData.byteLength), surfData.byteLength);
    return combined;
  }, tier);
}

function applySurfTextures(ctx, res, g2, sourceTag) {
  const { CFG, U, renderer } = ctx;
  const mLite = !!CFG?.mobileLite;
  const tex = new THREE.DataTexture(res.data, res.NX, res.NZ, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = mLite ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = !mLite;
  tex.anisotropy = mLite ? 1 : Math.min(8, renderer?.capabilities?.getMaxAnisotropy?.() || 4);
  tex.onUpdate = () => { if (tex.image?.data) tex.image.data = null; tex.onUpdate = null; };
  tex.needsUpdate = true;
  const oldSurf = U.uSurfTex.value;
  U.uSurfTex.value = tex;
  ctx.resources?.markShared?.(tex);
  if (oldSurf && oldSurf !== tex) oldSurf.dispose();
  window.__surf = { NX: res.NX, NZ: res.NZ, G2: g2, source: sourceTag, cached: sourceTag !== 'worker' };

  const hTex = new THREE.DataTexture(res.hData, res.HX, res.HZ, THREE.RGBAFormat, THREE.HalfFloatType);
  hTex.magFilter = THREE.LinearFilter;
  hTex.minFilter = THREE.LinearFilter;
  hTex.wrapS = hTex.wrapT = THREE.ClampToEdgeWrapping;
  hTex.generateMipmaps = false;
  hTex.onUpdate = () => { if (hTex.image?.data) hTex.image.data = null; hTex.onUpdate = null; };
  hTex.needsUpdate = true;
  const oldH = U.uHeightTex.value;
  U.uHeightTex.value = hTex;
  ctx.resources?.markShared?.(hTex);
  if (oldH && oldH !== hTex) oldH.dispose();
}

export async function initSurfaceMaps(ctx) {
  const { CFG, GPU, META, U } = ctx;
  const g2 = resolveSurfCell(ctx);
  const tier = GPU?.tier;
  const cacheTag = `surf-height-g${g2}`;
  const depHash = `${(ctx.worldHash || META?.ts || '0').toString().slice(0, 20)}-${SURF_ALGO_VER}`;
  const forceProc = /[?&]procedural=1/.test(location.search);

  // Always seed 1x1 neutral placeholders immediately so Frame 1 NEVER stalls on either mobile download or desktop L4/worker!
  if (!U.uSurfTex.value) {
    const pSurf = new THREE.DataTexture(new Uint8Array([128, 128, 255, 128]), 1, 1, THREE.RGBAFormat, THREE.UnsignedByteType);
    pSurf._isSurfPlaceholder = true; pSurf.needsUpdate = true;
    U.uSurfTex.value = pSurf;
  }
  if (!U.uHeightTex.value) {
    const pH = new THREE.DataTexture(new Uint16Array([0, 0, 15360, 0]), 1, 1, THREE.RGBAFormat, THREE.HalfFloatType);
    pH._isSurfPlaceholder = true; pH.needsUpdate = true;
    U.uHeightTex.value = pH;
  }

  // Path 1 (Mobile Lite ONLY): Tiny content-addressed lossless JKBK-v2 prebaked derivative (`ds2`/`ds4`).
  // Desktop NEVER downloads `surf-height.bin.gz` — it uses Path 2 (L4 OPFS/IDB + `surf.worker.js`, 0 MB wire!).
  const surfPromise = (!forceProc && CFG.mobileLite) ? (ctx.PREBAKED?.surfHeightPromise || ctx.PREBAKED?.loadSurfHeight?.()) : null;
  if (surfPromise) {
    const attachPrebaked = async () => {
      const maps = await surfPromise;
      if (maps?.surf?.data && maps?.height?.data) {
        applySurfTextures(ctx, {
          NX: maps.surf.w,
          NZ: maps.surf.h,
          HX: maps.height.w,
          HZ: maps.height.h,
          data: maps.surf.data,
          hData: maps.height.data,
        }, maps.surf.extra?.g2 || g2, 'prebaked');
        maps.surf = null;
        maps.height = null;
        return true;
      }
      return false;
    };
    const prebakedAttempt = attachPrebaked();
    const fastHit = await Promise.race([prebakedAttempt, new Promise(r => setTimeout(() => r('pending'), 40))]);
    if (fastHit === true) return;
    if (fastHit === 'pending') {
      prebakedAttempt.then(ok => {
        if (!ok) {
          runSurfWorker(ctx, g2).then(res => applySurfTextures(ctx, res, g2, 'worker')).catch(() => {});
        }
      }).catch(() => {});
      return;
    }
  }

  // Path 2 (Desktop 0-byte network): L4 OPFS/IDB keyed by `worldHash + SURF_ALGO_VER`, falling back to
  // non-blocking `surf.worker.js` (~1.5s background compute, persisted to L4 for ~40ms warm loads!).
  const loadOrComputeSurf = async () => {
    let res = null;
    const cached = await loadCachedBinary(depHash, cacheTag, tier);
    if (cached && cached.meta?.NX && cached.meta?.HX) {
      const { NX, NZ, HX, HZ, surfBytes } = cached.meta;
      if (cached.bytes.byteLength === surfBytes + HX * HZ * 8) {
        const data = cached.bytes.subarray(0, surfBytes);
        const hByteOffset = cached.bytes.byteOffset + surfBytes;
        const hData = (hByteOffset & 1) === 0
          ? new Uint16Array(cached.bytes.buffer, hByteOffset, HX * HZ * 4)
          : (() => {
              const hRaw = cached.bytes.slice(surfBytes);
              return new Uint16Array(hRaw.buffer, hRaw.byteOffset, hRaw.byteLength >> 1);
            })();
        res = { NX, NZ, HX, HZ, data, hData, fromCache: true };
        assetManager.recordTransfer('derived/surf-height', { bytes: cached.storageBytes || cached.bytes.byteLength, source: 'l4' });
      }
    }

    if (!res) {
      res = await runSurfWorker(ctx, g2);
      assetManager.recordTransfer('derived/surf-height', { bytes: res.data.byteLength + res.hData.byteLength, source: 'l4' });
      if (!CFG.mobileLite) saveSurfCache(depHash, cacheTag, res, tier);
    }

    applySurfTextures(ctx, res, g2, res.fromCache ? 'l4-cache' : 'worker');
    return true;
  };

  // Race L4 OPFS/IDB hit for 80ms so warm visits attach BEFORE Frame 1, while cold 1.5s worker compute NEVER blocks Frame 1!
  const surfJob = loadOrComputeSurf();
  await Promise.race([surfJob, new Promise(r => setTimeout(() => r('pending'), 80))]);
}
