import {
  INFERRED_TYP_NAME,
  INFERRED_LU_NAME,
  RES_TIER_NAME,
} from './civic-taxonomy.js';
import {
  EVIDENCE_MAGIC, EVIDENCE_VERSION, EVIDENCE_HEADER_BYTES, EVIDENCE_STRIDE, unpackEvidence,
} from './evidence-codes.js';
import { assetManager } from '../../core/asset-manager.js';
import { pruneAssetCache } from '../../core/asset-cache.js';
import { loadOrBakeSiteTrim } from '../../core/derived-bake-runner.js';

/**
 * Async loader & O(1) typed lookup for precompiled Jakarta urban graph & parcel metadata
 * (public/compiled/parcels.bin.gz, JKP7 format, 48-byte records + UTF-8 string table)
 * and 1024x512 site surface trim sheet (public/compiled/site-trim.bin.gz, 4x2 tiles of 256x256).
 * Isolated from src/core/compiled-loader.js so both systems compose cleanly without collisions.
 */

const PARCEL_MAGIC = 0x37504b4a; // 'JKP7' little-endian
const PARCEL_VERSION = 7;
const PARCEL_HEADER_BYTES = 16;
const PARCEL_STRIDE = 48;

export function fnv1a32(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export function murmur3_32(str, seed = 0x9e3779b1) {
  let h = seed >>> 0;
  for (let i = 0; i < str.length; i++) {
    let k = str.charCodeAt(i);
    k = Math.imul(k, 0xcc9e2d51) >>> 0;
    k = ((k << 15) | (k >>> 17)) >>> 0;
    k = Math.imul(k, 0x1b873593) >>> 0;
    h ^= k;
    h = ((h << 13) | (h >>> 19)) >>> 0;
    h = (Math.imul(h, 5) + 0xe6546b64) >>> 0;
  }
  h ^= str.length;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

async function fetchGunzip(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} en ${url}`);
  const buf = await res.arrayBuffer();
  const u8 = new Uint8Array(buf);
  if (u8.length >= 2 && u8[0] === 0x1f && u8[1] === 0x8b) {
    return await new Response(
      new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))
    ).arrayBuffer();
  }
  return buf;
}

/**
 * Compact O(1) open-addressing hash table mapping collision-free 64-bit OSM building ID hashes
 * (lo32 = FNV-1a, hi32 = Murmur3-32) to their 36-byte record offset inside JKP4 parcels.bin,
 * paired with the decoded UTF-8 street-name string table. Zero per-building JS objects!
 */
export class ParcelStore {
  constructor(arrayBuffer, countArg = 0, stride = PARCEL_STRIDE) {
    this.dv = new DataView(arrayBuffer);
    if (arrayBuffer.byteLength < PARCEL_HEADER_BYTES) {
      throw new Error(`Cabecera de parcels.bin truncada: ${arrayBuffer.byteLength}`);
    }
    const magic = this.dv.getUint32(0, true);
    const ver = this.dv.getUint16(4, true);
    const hdrStride = this.dv.getUint16(6, true);
    const hdrCount = this.dv.getUint32(8, true);
    const roadTableOffset = this.dv.getUint32(12, true);
    const count = countArg > 0 ? countArg : hdrCount;
    if (magic !== PARCEL_MAGIC || ver !== PARCEL_VERSION || hdrStride !== stride || hdrCount !== count) {
      throw new Error(`Cabecera de parcels.bin no válida (magic=0x${magic.toString(16)}, ver=${ver}, stride=${hdrStride}, count=${hdrCount}/${count})`);
    }
    if (arrayBuffer.byteLength < PARCEL_HEADER_BYTES + count * stride) {
      throw new Error(`Registros de parcels.bin truncados: ${arrayBuffer.byteLength}`);
    }
    this.count = count;
    this.stride = stride;
    this.roadNames = [''];
    if (roadTableOffset >= PARCEL_HEADER_BYTES + count * stride && roadTableOffset + 2 <= arrayBuffer.byteLength) {
      const dec = new TextDecoder('utf-8');
      const u8 = new Uint8Array(arrayBuffer);
      const nNames = this.dv.getUint16(roadTableOffset, true);
      const names = new Array(nNames);
      let cur = roadTableOffset + 2;
      for (let i = 0; i < nNames && cur + 2 <= arrayBuffer.byteLength; i++) {
        const len = this.dv.getUint16(cur, true);
        cur += 2;
        if (cur + len > arrayBuffer.byteLength) break;
        names[i] = len > 0 ? dec.decode(u8.subarray(cur, cur + len)) : '';
        cur += len;
      }
      this.roadNames = names;
    }

    // Next power of 2 >= count * 2 for fast open addressing (<50% load factor)
    let cap = 1024;
    while (cap < count * 2) cap <<= 1;
    this.mask = cap - 1;
    this.keysLo = new Uint32Array(cap);
    this.keysHi = new Uint32Array(cap);
    this.vals = new Int32Array(cap);
    this.vals.fill(-1);
    for (let i = 0; i < count; i++) {
      const off = PARCEL_HEADER_BYTES + i * stride;
      const lo = this.dv.getUint32(off, true);
      const hi = this.dv.getUint32(off + 4, true);
      let slot = (lo ^ hi) & this.mask;
      while (this.vals[slot] !== -1) slot = (slot + 1) & this.mask;
      this.keysLo[slot] = lo;
      this.keysHi[slot] = hi;
      this.vals[slot] = off;
    }
  }

  /** Attach the JKE1 evidence sidecar (same record order as JKP7). Invalid or mismatched sidecars are rejected. */
  attachEvidence(arrayBuffer) {
    const dv = new DataView(arrayBuffer);
    if (arrayBuffer.byteLength < EVIDENCE_HEADER_BYTES) throw new Error('Cabecera de parcels-evidence truncada');
    const magic = dv.getUint32(0, true), ver = dv.getUint16(4, true), stride = dv.getUint16(6, true), count = dv.getUint32(8, true);
    if (magic !== EVIDENCE_MAGIC || ver !== EVIDENCE_VERSION || stride !== EVIDENCE_STRIDE || count !== this.count
      || arrayBuffer.byteLength < EVIDENCE_HEADER_BYTES + count * stride) {
      throw new Error(`parcels-evidence no válido (magic=0x${magic.toString(16)}, ver=${ver}, stride=${stride}, count=${count}/${this.count})`);
    }
    this.ev = dv;
    return this;
  }

  getString(idx) {
    return (idx > 0 && idx < this.roadNames.length) ? (this.roadNames[idx] || '') : '';
  }

  getRoadName(idx) {
    return this.getString(idx);
  }

  getOffset(id, partIdx = 0) {
    const s = partIdx > 0 ? `${id}#${partIdx}` : String(id);
    const lo = fnv1a32(s);
    const hi = murmur3_32(s);
    let slot = (lo ^ hi) & this.mask;
    while (true) {
      const v = this.vals[slot];
      if (v === -1) return -1;
      if (this.keysLo[slot] === lo && this.keysHi[slot] === hi) return v;
      slot = (slot + 1) & this.mask;
    }
  }

  /** Populate a reusable target object (zero GC allocation in hot loops) or return null. */
  readInto(id, out, partIdx = 0) {
    const off = this.getOffset(id, partIdx);
    if (off < 0) return null;
    const dv = this.dv;
    out.frontEdge = dv.getUint8(off + 8);
    out.secondEdge = dv.getUint8(off + 9);
    out.frontClearM = dv.getUint16(off + 10, true) * 0.01;
    out.sideClearL = dv.getUint8(off + 12) * 0.1;
    out.sideClearR = dv.getUint8(off + 13) * 0.1;
    out.roadClass = dv.getUint8(off + 14);
    const flags = dv.getUint8(off + 15);
    out.flags = flags;
    out.isCorner = (flags & 1) !== 0;
    out.touchRow = (flags & 2) !== 0;
    out.nearArterial = (flags & 4) !== 0;
    out.hasForecourt = (flags & 8) !== 0;
    out.isStandalone = (flags & 16) !== 0;
    out.isJunctionCorner = (flags & 32) !== 0;
    out.hasCompoundYard = (flags & 64) !== 0;
    out.ownsFullApron = (flags & 128) !== 0;
    out.age = dv.getUint8(off + 16) / 255;
    out.frontEdgeLen = dv.getUint8(off + 17) * 0.1;
    out.secondClearM = dv.getUint16(off + 18, true) * 0.01;
    const roadNameIdx = dv.getUint16(off + 20, true);
    out.roadNameIdx = roadNameIdx;
    out.roadName = this.getRoadName(roadNameIdx);
    out.groupId = dv.getUint16(off + 22, true);
    out.groupKind = dv.getUint8(off + 24);
    out.groupSize = dv.getUint8(off + 25);
    out.groupSlot = dv.getUint8(off + 26);
    out.civicKind = dv.getUint8(off + 27);
    out.districtId = dv.getUint8(off + 28);
    out.junctionDistM = dv.getUint8(off + 29);
    out.rearClearM = dv.getUint8(off + 30) * 0.1;
    out.compoundRole = dv.getUint8(off + 31);
    const run = dv.getUint8(off + 32);
    out.frontRunPrev = run >> 4;
    out.frontRunNext = run & 15;
    out.publicStripM = dv.getUint8(off + 33) * 0.1;
    out.frontAccess = dv.getUint8(off + 34);
    out.frontConfidence = dv.getUint8(off + 35) / 255;
    const infTyp = dv.getUint8(off + 36);
    const infLu = dv.getUint8(off + 37);
    out.inferredTyp = infTyp;
    out.inferredTypName = INFERRED_TYP_NAME[infTyp] || '';
    out.inferredLu = infLu;
    out.inferredLuName = INFERRED_LU_NAME[infLu] || 'unknown';
    out.clusterStyle = dv.getUint8(off + 38);
    const inferMeta = dv.getUint8(off + 39);
    out.typSource = inferMeta & 3;
    out.luSource = (inferMeta >> 2) & 3;
    const resTierCode = (inferMeta >> 4) & 3;
    out.resTierCode = resTierCode;
    out.resTier = RES_TIER_NAME[resTierCode] || '';
    out.isCommercialStreet = (inferMeta & 64) !== 0;
    out.isResidentialBlock = (inferMeta & 128) !== 0;
    out.partyWallMask = dv.getUint16(off + 40, true);
    const cm = dv.getUint8(off + 42);
    out.fenceStyle = cm & 3;
    out.isUniformCluster = (cm & 4) !== 0;
    out.hasBackyardPool = (cm & 8) !== 0;
    out.isDeadEndStreet = (cm & 16) !== 0;
    out.isNamedKomplek = (cm & 32) !== 0;
    out.clusterTemplate = dv.getUint8(off + 43);
    const placeNameIdx = dv.getUint16(off + 44, true);
    out.placeNameIdx = placeNameIdx;
    out.placeName = this.getString(placeNameIdx);
    const ehHalfM = dv.getUint8(off + 46);
    out.enrichedHeightM = ehHalfM > 0 ? ehHalfM * 0.5 : 0;
    const ef = dv.getUint8(off + 47);
    out.isBespokeOwned = (ef & 1) !== 0;
    out.isCuratedIdentity = (ef & 2) !== 0;
    out.hasOverturePlace = (ef & 4) !== 0;
    out.hasOvertureHeight = (ef & 8) !== 0;
    out.hasOvertureLu = (ef & 16) !== 0;
    out.placeDensityTier = (ef >> 5) & 7;
    if (this.ev) {
      unpackEvidence(this.ev, EVIDENCE_HEADER_BYTES + ((off - PARCEL_HEADER_BYTES) / this.stride) * EVIDENCE_STRIDE, out);
    } else {
      out.rdtrIdx = 0; out.rdtrKb = -1; out.fidelityTier = -1; out.rdtrJoin = 0; out.resReason = 0;
    }
    return out;
  }
}

function parcelAssetVariant(opts) {
  if (opts.variant === 'canonical') return 'canonical';
  if (typeof window === 'undefined') return '';
  const params = new URLSearchParams(window.location.search);
  return params.get('fusion') === 'canonical' || params.get('world') === 'canonical' ? 'canonical' : '';
}

export async function loadParcelAssets(baseUrl = './', pool = null, opts = {}) {
  const base = baseUrl.replace(/\/?$/, '/');
  const variant = parcelAssetVariant(opts);
  const suffix = variant ? '-' + variant : '';
  try {
    await assetManager.init(base);
    const metaRes = await fetch(`${base}compiled/parcels-meta${suffix}.json`, { cache: 'no-cache' });
    if (!metaRes.ok) return null;
    const meta = await metaRes.json();
    if (!meta || meta.version !== PARCEL_VERSION || !meta.parcels || !meta.siteTrim) return null;

    const parcelsLogical = `compiled/parcels${suffix}.bin.gz`;
    const evidenceLogical = `compiled/parcels-evidence${suffix}.bin.gz`;
    const parcelsUrl = assetManager.resolveUrl(parcelsLogical);
    const evidenceUrl = assetManager.resolveUrl(evidenceLogical);
    const parcelsHash = assetManager.resolveHash(parcelsLogical, String(meta.parcels.sha256 || meta.sha256 || PARCEL_VERSION));
    const evidenceHash = assetManager.resolveHash(evidenceLogical, String(meta.parcels.evidence?.sha256 || parcelsHash));

    const decodeRaw = (url, hash) => pool ? pool.decode(url, 'raw', hash, 'parcels') : fetchGunzip(url);
    const evP = meta.parcels.evidence
      ? decodeRaw(evidenceUrl, evidenceHash).catch(err => err)
      : null;
    const [pBuf, derivedTrim] = await Promise.all([
      decodeRaw(parcelsUrl, parcelsHash),
      loadOrBakeSiteTrim().catch(async () => {
        const trimLogical = `compiled/site-trim${suffix}.bin.gz`;
        const trimHash = assetManager.resolveHash(trimLogical, String(meta.siteTrim?.sha256 || parcelsHash));
        const tBuf = await decodeRaw(assetManager.resolveUrl(trimLogical), trimHash);
        const W = meta.siteTrim.w || meta.siteTrim.size || 512;
        const H = meta.siteTrim.h || meta.siteTrim.size || 512;
        const planeLen = W * H * 4;
        const trimBytes = new Uint8Array(tBuf);
        if (trimBytes.byteLength !== planeLen * 2) throw new Error(`Tamaño de site-trim no válido: ${trimBytes.byteLength}`);
        return {
          w: W, h: H, cols: meta.siteTrim.cols || 2, rows: meta.siteTrim.rows || 2, size: W,
          albedo: trimBytes.subarray(0, planeLen), pbr: trimBytes.subarray(planeLen, planeLen * 2),
        };
      }),
    ]);

    pruneAssetCache(new Set([parcelsHash, evidenceHash]), 'parcels').catch(() => {});

    const store = new ParcelStore(pBuf, meta.parcels.count, meta.parcels.stride || PARCEL_STRIDE);
    if (evP) {
      try {
        const evBuf = await evP;
        if (evBuf instanceof Error) throw evBuf;
        store.attachEvidence(evBuf);
      } catch (err) {
        console.warn('[JakSim parcel-loader] Evidence sidecar unavailable:', err?.message || err);
      }
    }
    return {
      meta,
      store,
      siteTrim: derivedTrim,
    };
  } catch (err) {
    console.warn('[JakSim parcel-loader] Fallback to runtime parcel inference:', err?.message || err);
    return null;
  }
}
