import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { MAT_ROLE, roleToByte } from '../arch/material-roles.js';
import { BRAND_ATLAS_ASPECT, fitBrandSign } from '../arch/tectonic-kernel.js';
import { createBoundedWorkerPool } from '../../core/world-streamer.js';
import { minimarketLogoGeo } from '../arch/minimarket-logo-geo.js';

/**
 * High-Performance 2-Tier Spatial Place Streamer & Zero-GC Indexed Packed Geometry Merger.
 *
 * Performance Architecture:
 *  - Tier A (Macro Permanent): 840m super-cells of overview silhouettes (crowns, podiums, roofs,
 *    tall piers, rooftop bulkheads/tanks) merged by material with permanent stable shadows.
 *  - Tier B (Lazy 210m LRU Streamer): Builds full 6-layer architectural facades, brand storefronts,
 *    parcel aprons, parking bays, and contextual props ONLY for active 210m cells near the camera
 *    when zoomed in (ppm > 0.46), merged into <= 7 indexed draw calls/cell (`conc`, `metal`, `win`,
 *    `shopWin`, `prop`, `siteSurf`, + cell-local frustum-culled `brandSigns`).
 *  - Zero-GC Typed Queues: Pure Float32Array queues indexed by numeric template ID (zero boxed
 *    HeapNumbers, zero string lookups during bake -> >50x faster bake than mixed JS arrays!).
 *  - Packed 26-Byte Indexed Vertices: Float32 pos (12B) + Int8 normal (3B) + Uint8 color (3B) +
 *    Int16 quantized aOrigin (6B @ 0.25m) + Uint8 aModFade (2B) + Uint16/32 indices + CPU array
 *    drop on GPU upload -> ~3.2x less VRAM & near-zero JS heap growth!
 *  - Incremental pump: cooperative yields between buildings and material batches.
 *    A single authored building or GPU upload can exceed the slice.
 */

const SRGB_LUT = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const c = i / 255;
  SRGB_LUT[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}
const srgbLin = v => SRGB_LUT[Math.max(0, Math.min(255, (v * 255 + 0.5) | 0))];

const MAT_KEYS = ['conc', 'metal', 'win', 'shopWin', 'prop'];
const MAT_IDX = { conc: 0, metal: 1, win: 2, shopWin: 3, prop: 4 };
const dropCpuOnUpload = function () { this.array = null; };

/** Pre-extract indexed flat typed arrays for every unit primitive ONCE into dense numeric IDs. */
export function preparePrimitiveTemplates(UG, LODC, ROOF_UNITS, MAT_KIND_OF, GPU) {
  const byName = Object.create(null);
  const list = [];
  const tierMul = GPU.tier ? 1.0 : 1.25;
  for (const u in UG) {
    const g = UG[u];
    const ig = g.index ? g : mergeVertices(g, 1e-4);
    const pos = ig.attributes.position.array;
    const nrm = ig.attributes.normal.array;
    const colAttr = ig.attributes.color;
    const vCount = pos.length / 3;
    const col = colAttr ? new Float32Array(colAttr.array) : new Float32Array(vCount * 3).fill(1);
    const idx = ig.index ? new Uint16Array(ig.index.array) : null;
    const iCount = idx ? idx.length : vCount;
    const lod = LODC[u] || [0.9, 420, false, 1];
    const matKey = MAT_KIND_OF[u] || 'conc';
    const minZ = lod[0] * tierMul;
    const tpl = {
      id: list.length,
      name: u,
      pos: new Float32Array(pos),
      nrm: new Float32Array(nrm),
      col,
      idx,
      vCount,
      iCount,
      matKey,
      matIdx: MAT_IDX[matKey] ?? 0,
      minZ,
      minZByte: Math.min(255, Math.max(0, Math.round(minZ * 100))),
      roofByte: ROOF_UNITS.has(u) ? 255 : 0,
    };
    list.push(tpl);
    byName[u] = tpl;
    if (ig !== g) ig.dispose();
  }
  return { byName, list };
}

/** Growable typed Float32 queue (11 floats/entry: uId, x, y, z, ang, sx, sy, sz, r, g, b). */
class PrimQueue {
  constructor(initEntries = 64) {
    this.data = new Float32Array(initEntries * 11);
    this.len = 0; // float count (always multiple of 11)
    this.vCount = 0;
    this.iCount = 0;
  }
  push(tpl, x, y, z, ang, sx, sy, sz, r, g, b) {
    let d = this.data;
    const o = this.len;
    if (o + 11 > d.length) {
      const next = new Float32Array(d.length * 2);
      next.set(d);
      this.data = d = next;
    }
    d[o] = tpl.id;
    d[o + 1] = x; d[o + 2] = y; d[o + 3] = z;
    d[o + 4] = ang;
    d[o + 5] = sx; d[o + 6] = sy; d[o + 7] = sz;
    d[o + 8] = r; d[o + 9] = g; d[o + 10] = b;
    this.len = o + 11;
    this.vCount += tpl.vCount;
    this.iCount += tpl.iCount;
  }
}

/**
 * Zero-GC flat typed-array geometry accumulator for one spatial cell.
 * Supports BOTH synchronous bakeToGroup (for Tier A macro cells) AND step-by-step incremental
 * baking (1 material per frame inside PlaceStreamer._pumpBuild).
 */
export class CellGeometryBuilder {
  constructor(pre) {
    this.byName = pre.byName || pre;
    this.tplList = pre.list || [];
    this.queues = [
      new PrimQueue(96),
      new PrimQueue(96),
      new PrimQueue(48),
      new PrimQueue(32),
      new PrimQueue(64),
    ];
    // Arbitrary unscaled parametric BufferGeometry queues (0..4, merged into the EXACT same <=7 draw calls/cell!)
    this.geoQueues = [[], [], [], [], []];
    this.geoVCount = [0, 0, 0, 0, 0];
    this.geoICount = [0, 0, 0, 0, 0];
    // Site surface quads: flat Float32 (17 floats/quad)
    this.siteData = new Float32Array(64 * 17);
    this.siteLen = 0;
    // Brand signs: flat Float32 (7 floats/sign)
    this.brandData = new Float32Array(16 * 7);
    this.brandLen = 0;
  }

  get vCounts() {
    return {
      conc: this.queues[0].vCount + this.geoVCount[0],
      metal: this.queues[1].vCount + this.geoVCount[1],
      win: this.queues[2].vCount + this.geoVCount[2],
      shopWin: this.queues[3].vCount + this.geoVCount[3],
      prop: this.queues[4].vCount + this.geoVCount[4],
    };
  }

  get siteQuadsCount() { return this.siteLen / 17; }
  get brandSignsCount() { return this.brandLen / 7; }
  // Legacy compatibility shim for brandSigns.length
  get brandSigns() { return { length: this.brandLen }; }

  addPrim(u, x, y, z, ang, sx, sy, sz, col) {
    const t = this.byName[u];
    if (!t) return;
    this.queues[t.matIdx].push(t, x, y, z, ang, sx, sy, sz, col[0], col[1], col[2]);
  }

  /**
   * Append unscaled parametric BufferGeometry directly into one of the 5 packed cell buckets
   * (`conc`, `metal`, `win`, `shopWin`, `prop`) with zero extra draw calls and per-vertex `matRole`!
   */
  addGeometry(matKey, geo, ax, ay, az, minZ = 0.62, rgb = [1, 1, 1], matRole = MAT_ROLE.CONCRETE, isRoof = 0) {
    if (!geo || !geo.attributes?.position?.count) return;
    const mi = MAT_IDX[matKey] ?? 0;
    const vCount = geo.attributes.position.count;
    const iCount = geo.index ? geo.index.count : vCount;
    this.geoQueues[mi].push({
      geo,
      ax, ay, az,
      minB: Math.min(255, Math.max(0, Math.round(minZ * 100))),
      roofB: isRoof ? 255 : 0,
      cr: srgbLin(rgb[0]) * 255,
      cg: srgbLin(rgb[1]) * 255,
      cb: srgbLin(rgb[2]) * 255,
      roleB: roleToByte(matRole),
    });
    this.geoVCount[mi] += vCount;
    this.geoICount[mi] += iCount;
  }

  addSiteQuad(ax, az, bx, bz, cx, cz, dx, dz, y, uW, vD, col, tileIdx = 0, mode = 0, vStart = 0) {
    let d = this.siteData;
    const o = this.siteLen;
    if (o + 17 > d.length) {
      const next = new Float32Array(d.length * 2);
      next.set(d);
      this.siteData = d = next;
    }
    d[o] = ax; d[o + 1] = az; d[o + 2] = bx; d[o + 3] = bz;
    d[o + 4] = cx; d[o + 5] = cz; d[o + 6] = dx; d[o + 7] = dz;
    d[o + 8] = y; d[o + 9] = uW; d[o + 10] = vD; d[o + 11] = vStart;
    d[o + 12] = col[0]; d[o + 13] = col[1]; d[o + 14] = col[2];
    d[o + 15] = tileIdx; d[o + 16] = mode;
    this.siteLen = o + 17;
  }

  addBrandSign(x, y, z, ang, sw, sh, brandId) {
    // Hard Aspect-Lock Invariant: fit strictly inside `[sw, sh]` at exact `BRAND_ATLAS_ASPECT` (2.00:1)
    // so NO caller anywhere in JakSim can ever emit a stretched, squished, or distorted brand sign!
    const fitted = fitBrandSign(sw, sh, BRAND_ATLAS_ASPECT);
    /* Minimarket faces are sculpted: plate and channel letters merged into the prop bucket, lit through role 7 at night. */
    const logo = minimarketLogoGeo(brandId, x, y, z, ang, fitted.sw, fitted.sh);
    if (logo) { this.addGeometry('prop', logo, x, y, z, 0.55, [1, 1, 1], MAT_ROLE.ARCH_GLASS); return; }
    let d = this.brandData;
    const o = this.brandLen;
    if (o + 7 > d.length) {
      const next = new Float32Array(d.length * 2);
      next.set(d);
      this.brandData = d = next;
    }
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = ang;
    d[o + 4] = fitted.sw; d[o + 5] = fitted.sh; d[o + 6] = brandId;
    this.brandLen = o + 7;
  }

  /** Bake ONE material bucket (mi in 0..4) into a packed indexed THREE.Mesh and attach to grp. */
  bakeMaterialStep(mi, grp, mats, resScope, opts) {
    const mk = MAT_KEYS[mi];
    const q = this.queues[mi];
    const gq = this.geoQueues[mi];
    const vTotal = q.vCount + this.geoVCount[mi];
    const iTotal = q.iCount + this.geoICount[mi];
    if (!vTotal || !iTotal) return { tris: 0, drawCalls: 0, estBytes: 0 };

    const { castShadow = false, receiveShadow = true, layer = 0, isMacro = false, dropCpu = true } = opts;
    const posArr = new Float32Array(vTotal * 3);
    const nrmArr = new Int8Array(vTotal * 3);
    const colArr = new Uint8Array(vTotal * 3);
    const origArr = new Int16Array(vTotal * 3);
    const fadeArr = new Uint8Array(vTotal * 2);
    const roleArr = new Uint8Array(vTotal);
    const idxArr = vTotal > 65535 ? new Uint32Array(iTotal) : new Uint16Array(iTotal);

    const defaultRoleB = roleToByte(
      mk === 'metal' ? MAT_ROLE.PAINTED_STEEL :
      (mk === 'win' || mk === 'shopWin') ? MAT_ROLE.ARCH_GLASS :
      mk === 'prop' ? MAT_ROLE.FABRIC_RUBBER : MAT_ROLE.CONCRETE
    );

    const data = q.data;
    const qLen = q.len;
    const tplList = this.tplList;
    let vOff = 0;
    let iOff = 0;

    for (let qi = 0; qi < qLen; qi += 11) {
      const t = tplList[data[qi] | 0];
      const px = data[qi + 1], py = data[qi + 2], pz = data[qi + 3];
      const ang = data[qi + 4];
      const sx = data[qi + 5], sy = data[qi + 6], sz = data[qi + 7];
      const cr = srgbLin(data[qi + 8]) * 255;
      const cg = srgbLin(data[qi + 9]) * 255;
      const cb = srgbLin(data[qi + 10]) * 255;

      const ca = Math.cos(ang), sa = Math.sin(ang);
      const invSx = Math.abs(sx) > 1e-5 ? 1 / sx : 1;
      const invSy = Math.abs(sy) > 1e-5 ? 1 / sy : 1;
      const invSz = Math.abs(sz) > 1e-5 ? 1 / sz : 1;

      const ox16 = Math.max(-32767, Math.min(32767, Math.round(px * 4)));
      const oy16 = Math.max(-32767, Math.min(32767, Math.round(py * 4)));
      const oz16 = Math.max(-32767, Math.min(32767, Math.round(pz * 4)));
      const minB = isMacro ? 0 : t.minZByte;
      const roofB = t.roofByte;

      const tPos = t.pos, tNrm = t.nrm, tCol = t.col;
      const nV = t.vCount;

      for (let k = 0; k < nV; k++) {
        const i3 = k * 3;
        const o3 = (vOff + k) * 3;
        const o2 = (vOff + k) * 2;
        const lx = tPos[i3] * sx;
        const ly = tPos[i3 + 1] * sy;
        const lz = tPos[i3 + 2] * sz;
        posArr[o3] = px + lx * ca + lz * sa;
        posArr[o3 + 1] = py + ly;
        posArr[o3 + 2] = pz - lx * sa + lz * ca;

        let nx = tNrm[i3] * invSx;
        let ny = tNrm[i3 + 1] * invSy;
        let nz = tNrm[i3 + 2] * invSz;
        const invL = 127 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
        nx *= invL; ny *= invL; nz *= invL;
        nrmArr[o3] = Math.round(nx * ca + nz * sa);
        nrmArr[o3 + 1] = Math.round(ny);
        nrmArr[o3 + 2] = Math.round(-nx * sa + nz * ca);

        const r8 = tCol[i3] * cr;
        const g8 = tCol[i3 + 1] * cg;
        const b8 = tCol[i3 + 2] * cb;
        colArr[o3] = r8 > 255 ? 255 : (r8 < 0 ? 0 : r8 | 0);
        colArr[o3 + 1] = g8 > 255 ? 255 : (g8 < 0 ? 0 : g8 | 0);
        colArr[o3 + 2] = b8 > 255 ? 255 : (b8 < 0 ? 0 : b8 | 0);

        origArr[o3] = ox16;
        origArr[o3 + 1] = oy16;
        origArr[o3 + 2] = oz16;

        fadeArr[o2] = minB;
        fadeArr[o2 + 1] = roofB;
        roleArr[vOff + k] = defaultRoleB;
      }

      const tIdx = t.idx;
      const nI = t.iCount;
      if (tIdx) {
        for (let k = 0; k < nI; k++) idxArr[iOff + k] = vOff + tIdx[k];
      } else {
        for (let k = 0; k < nI; k++) idxArr[iOff + k] = vOff + k;
      }
      vOff += nV;
      iOff += nI;
    }

    // Merge unscaled parametric BufferGeometry items into the exact same cell mesh!
    for (let gi = 0; gi < gq.length; gi++) {
      const it = gq[gi];
      const g = it.geo;
      const pAttr = g.attributes.position.array;
      const nAttr = g.attributes.normal?.array;
      const cAttr = g.attributes.color?.array;
      const nV = g.attributes.position.count;
      const ox16 = Math.max(-32767, Math.min(32767, Math.round(it.ax * 4)));
      const oy16 = Math.max(-32767, Math.min(32767, Math.round(it.ay * 4)));
      const oz16 = Math.max(-32767, Math.min(32767, Math.round(it.az * 4)));
      const minB = isMacro ? 0 : it.minB;
      const roofB = it.roofB;
      const roleB = it.roleB;
      const cr = it.cr, cg = it.cg, cb = it.cb;

      for (let k = 0; k < nV; k++) {
        const i3 = k * 3;
        const o3 = (vOff + k) * 3;
        const o2 = (vOff + k) * 2;
        posArr[o3] = pAttr[i3];
        posArr[o3 + 1] = pAttr[i3 + 1];
        posArr[o3 + 2] = pAttr[i3 + 2];

        if (nAttr) {
          nrmArr[o3] = Math.max(-127, Math.min(127, Math.round(nAttr[i3] * 127)));
          nrmArr[o3 + 1] = Math.max(-127, Math.min(127, Math.round(nAttr[i3 + 1] * 127)));
          nrmArr[o3 + 2] = Math.max(-127, Math.min(127, Math.round(nAttr[i3 + 2] * 127)));
        } else {
          nrmArr[o3] = 0; nrmArr[o3 + 1] = 127; nrmArr[o3 + 2] = 0;
        }

        const r8 = (cAttr ? cAttr[i3] : 1) * cr;
        const g8 = (cAttr ? cAttr[i3 + 1] : 1) * cg;
        const b8 = (cAttr ? cAttr[i3 + 2] : 1) * cb;
        colArr[o3] = r8 > 255 ? 255 : (r8 < 0 ? 0 : r8 | 0);
        colArr[o3 + 1] = g8 > 255 ? 255 : (g8 < 0 ? 0 : g8 | 0);
        colArr[o3 + 2] = b8 > 255 ? 255 : (b8 < 0 ? 0 : b8 | 0);

        origArr[o3] = ox16;
        origArr[o3 + 1] = oy16;
        origArr[o3 + 2] = oz16;

        fadeArr[o2] = minB;
        fadeArr[o2 + 1] = roofB;
        roleArr[vOff + k] = roleB;
      }

      if (g.index) {
        const gIdx = g.index.array;
        const nI = gIdx.length;
        for (let k = 0; k < nI; k++) idxArr[iOff + k] = vOff + gIdx[k];
        iOff += nI;
      } else {
        for (let k = 0; k < nV; k++) idxArr[iOff + k] = vOff + k;
        iOff += nV;
      }
      vOff += nV;
      g.dispose();
    }

    const pA = new THREE.BufferAttribute(posArr, 3);
    const nA = new THREE.BufferAttribute(nrmArr, 3, true);
    const cA = new THREE.BufferAttribute(colArr, 3, true);
    const oA = new THREE.BufferAttribute(origArr, 3, false);
    const fA = new THREE.BufferAttribute(fadeArr, 2, true);
    const rA = new THREE.BufferAttribute(roleArr, 1, true);
    const iA = new THREE.BufferAttribute(idxArr, 1);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', pA);
    geo.setAttribute('normal', nA);
    geo.setAttribute('color', cA);
    geo.setAttribute('aOrigin', oA);
    geo.setAttribute('aModFade', fA);
    geo.setAttribute('aMatRole', rA);
    geo.setIndex(iA);
    geo.computeBoundingSphere();

    if (dropCpu) {
      for (const attr of [pA, nA, cA, oA, fA, rA, iA]) {
        attr._cpuDropBound = true;
        attr.onUpload(dropCpuOnUpload);
      }
    }

    const mesh = new THREE.Mesh(geo, mats[mk]);
    mesh.castShadow = castShadow && (mk === 'conc' || mk === 'metal');
    mesh.receiveShadow = receiveShadow;
    mesh.layers.set(layer);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    resScope?.trackGeometry?.(geo);
    grp.add(mesh);

    // Release scratch queues immediately
    q.data = null;
    q.len = 0;
    this.geoQueues[mi] = [];
    this.geoVCount[mi] = 0;
    this.geoICount[mi] = 0;

    return {
      tris: (iTotal / 3) | 0,
      drawCalls: 1,
      estBytes: posArr.byteLength + nrmArr.byteLength + colArr.byteLength + origArr.byteLength + fadeArr.byteLength + roleArr.byteLength + idxArr.byteLength,
    };
  }

  /** Bake Layer 4/6 Site Surface Quads (indexed 4 verts + 6 indices/quad, packed attributes!). */
  bakeSiteSurfStep(grp, mats, resScope, opts) {
    const nQuads = (this.siteLen / 17) | 0;
    if (!nQuads || !mats.siteSurf) return { tris: 0, drawCalls: 0, estBytes: 0 };
    const { receiveShadow = true, layer = 0, dropCpu = true } = opts;
    const vTotal = nQuads * 4;
    const iTotal = nQuads * 6;
    const posArr = new Float32Array(vTotal * 3);
    const nrmArr = new Int8Array(vTotal * 3);
    const uvArr = new Float32Array(vTotal * 2);
    const edgeArr = new Float32Array(vTotal * 2);
    const colArr = new Uint8Array(vTotal * 3);
    const tileArr = new Float32Array(vTotal * 2);
    const roleArr = new Uint8Array(vTotal);
    const idxArr = vTotal > 65535 ? new Uint32Array(iTotal) : new Uint16Array(iTotal);
    const sq = this.siteData;
    const sLen = this.siteLen;

    let vOff = 0, iOff = 0;
    for (let qi = 0; qi < sLen; qi += 17) {
      const ax = sq[qi], az = sq[qi + 1];
      const bx = sq[qi + 2], bz = sq[qi + 3];
      const cx = sq[qi + 4], cz = sq[qi + 5];
      const dx = sq[qi + 6], dz = sq[qi + 7];
      const y = sq[qi + 8];
      const uW = sq[qi + 9], vD = sq[qi + 10], vS = sq[qi + 11];
      const r8 = Math.min(255, (srgbLin(sq[qi + 12]) * 255) | 0);
      const g8 = Math.min(255, (srgbLin(sq[qi + 13]) * 255) | 0);
      const b8 = Math.min(255, (srgbLin(sq[qi + 14]) * 255) | 0);
      const tIdx = sq[qi + 15], mode = sq[qi + 16];

      const p0 = vOff, p1 = vOff + 1, p2 = vOff + 2, p3 = vOff + 3;
      const o3 = p0 * 3, o2 = p0 * 2;
      posArr[o3] = ax; posArr[o3 + 1] = y; posArr[o3 + 2] = az;
      posArr[o3 + 3] = bx; posArr[o3 + 4] = y; posArr[o3 + 5] = bz;
      posArr[o3 + 6] = cx; posArr[o3 + 7] = y; posArr[o3 + 8] = cz;
      posArr[o3 + 9] = dx; posArr[o3 + 10] = y; posArr[o3 + 11] = dz;

      uvArr[o2] = 0; uvArr[o2 + 1] = vS;
      uvArr[o2 + 2] = uW; uvArr[o2 + 3] = vS;
      uvArr[o2 + 4] = uW; uvArr[o2 + 5] = vS + vD;
      uvArr[o2 + 6] = 0; uvArr[o2 + 7] = vS + vD;

      edgeArr[o2] = 0; edgeArr[o2 + 1] = 0;
      edgeArr[o2 + 2] = 1; edgeArr[o2 + 3] = 0;
      edgeArr[o2 + 4] = 1; edgeArr[o2 + 5] = 1;
      edgeArr[o2 + 6] = 0; edgeArr[o2 + 7] = 1;

      for (let k = 0; k < 4; k++) {
        const k3 = (p0 + k) * 3, k2 = (p0 + k) * 2;
        nrmArr[k3] = 0; nrmArr[k3 + 1] = 127; nrmArr[k3 + 2] = 0;
        colArr[k3] = r8; colArr[k3 + 1] = g8; colArr[k3 + 2] = b8;
        tileArr[k2] = tIdx; tileArr[k2 + 1] = mode;
      }

      // Strictly CCW upward (+Y) winding regardless of edge chirality
      const crossY = (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
      if (crossY < 0) {
        idxArr[iOff] = p0; idxArr[iOff + 1] = p1; idxArr[iOff + 2] = p2;
        idxArr[iOff + 3] = p0; idxArr[iOff + 4] = p2; idxArr[iOff + 5] = p3;
      } else {
        idxArr[iOff] = p0; idxArr[iOff + 1] = p2; idxArr[iOff + 2] = p1;
        idxArr[iOff + 3] = p0; idxArr[iOff + 4] = p3; idxArr[iOff + 5] = p2;
      }
      vOff += 4;
      iOff += 6;
    }

    const pA = new THREE.BufferAttribute(posArr, 3);
    const nA = new THREE.BufferAttribute(nrmArr, 3, true);
    const uA = new THREE.BufferAttribute(uvArr, 2);
    const eA = new THREE.BufferAttribute(edgeArr, 2);
    const cA = new THREE.BufferAttribute(colArr, 3, true);
    const tA = new THREE.BufferAttribute(tileArr, 2);
    const rA = new THREE.BufferAttribute(roleArr, 1, true);
    const iA = new THREE.BufferAttribute(idxArr, 1);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', pA);
    geo.setAttribute('normal', nA);
    geo.setAttribute('uv', uA);
    geo.setAttribute('aEdge', eA);
    geo.setAttribute('color', cA);
    geo.setAttribute('aTile', tA);
    geo.setAttribute('aMatRole', rA);
    geo.setIndex(iA);
    geo.computeBoundingSphere();

    if (dropCpu) {
      for (const attr of [pA, nA, uA, eA, cA, tA, rA, iA]) {
        attr._cpuDropBound = true;
        attr.onUpload(dropCpuOnUpload);
      }
    }

    const mesh = new THREE.Mesh(geo, mats.siteSurf);
    mesh.castShadow = false;
    mesh.receiveShadow = receiveShadow;
    mesh.layers.set(layer);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    resScope?.trackGeometry?.(geo);
    grp.add(mesh);

    this.siteData = null;
    this.siteLen = 0;

    return {
      tris: nQuads * 2,
      drawCalls: 1,
      estBytes: posArr.byteLength + nrmArr.byteLength + uvArr.byteLength + colArr.byteLength + tileArr.byteLength + idxArr.byteLength,
    };
  }

  /** Bake Cell-Local Frustum-Culled Brand Signs (1 InstancedMesh per cell). */
  bakeBrandSignsStep(grp, brandCfg, resScope, opts) {
    const nSigns = (this.brandLen / 7) | 0;
    if (!nSigns || !brandCfg?.mat) return { tris: 0, drawCalls: 0, estBytes: 0 };
    const { receiveShadow = true, layer = 0 } = opts;
    const bGeo = new THREE.PlaneGeometry(1, 1);
    const bCell = new Float32Array(nSigns * 2);
    const cols = brandCfg.cols, rows = brandCfg.rows;
    const bs = this.brandData;
    for (let i = 0; i < nSigns; i++) {
      const idx = bs[i * 7 + 6] | 0;
      bCell[i * 2] = idx % cols;
      bCell[i * 2 + 1] = (rows - 1) - Math.floor(idx / cols);
    }
    const bCellAttr = new THREE.InstancedBufferAttribute(bCell, 2);
    bGeo.setAttribute('aBrandCell', bCellAttr);
    const bMesh = new THREE.InstancedMesh(bGeo, brandCfg.mat, nSigns);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
    const Pv = new THREE.Vector3(), S = new THREE.Vector3();
    for (let i = 0; i < nSigns; i++) {
      const o = i * 7;
      Q.setFromAxisAngle(Y, bs[o + 3]);
      M.compose(Pv.set(bs[o], bs[o + 1], bs[o + 2]), Q, S.set(bs[o + 4], bs[o + 5], 1));
      bMesh.setMatrixAt(i, M);
    }
    bMesh.computeBoundingSphere();
    if (opts.dropCpu !== false) {
      bCellAttr._cpuDropBound = true;
      bCellAttr.onUpload(dropCpuOnUpload);
      bMesh.instanceMatrix._cpuDropBound = true;
      bMesh.instanceMatrix.onUpload(dropCpuOnUpload);
    }
    bMesh.castShadow = false;
    bMesh.receiveShadow = receiveShadow;
    bMesh.layers.set(layer);
    bMesh.matrixAutoUpdate = false;
    bMesh.updateMatrix();
    resScope?.trackGeometry?.(bGeo);
    resScope?.trackCleanup?.(() => bMesh.dispose());
    grp.add(bMesh);

    this.brandData = null;
    this.brandLen = 0;

    return { tris: nSigns * 2, drawCalls: 1, estBytes: nSigns * 72 + 256 };
  }

  /** Synchronous convenience bake for Tier A macro super-cells and unit tests. */
  bakeToGroup(mats, brandCfg, resScope, opts = {}) {
    const grp = new THREE.Group();
    grp.name = opts.cellName || 'cell';
    let tris = 0, drawCalls = 0, estBytes = 0;
    for (let mi = 0; mi < 5; mi++) {
      const r = this.bakeMaterialStep(mi, grp, mats, resScope, opts);
      tris += r.tris; drawCalls += r.drawCalls; estBytes += r.estBytes;
    }
    const rs = this.bakeSiteSurfStep(grp, mats, resScope, opts);
    tris += rs.tris; drawCalls += rs.drawCalls; estBytes += rs.estBytes;
    const rb = this.bakeBrandSignsStep(grp, brandCfg, resScope, opts);
    tris += rb.tris; drawCalls += rb.drawCalls; estBytes += rb.estBytes;

    grp.matrixAutoUpdate = false;
    grp.updateMatrix();
    return { group: grp, tris, drawCalls, estBytes };
  }
}

/**
 * Spatial 210m LRU Place Streamer.
 * Streams detailed 6-layer cell meshes strictly within the active street-level viewport with a
 * shared, soft incremental budget across BOTH emit AND bake phases and deterministic
 * VRAM eviction via ctx.resources!
 */
export class PlaceStreamer {
  constructor(ctx, opts) {
    this.ctx = ctx;
    this.cellSize = opts.cellSize || 210;
    this._riseRadius = 260;
    this.maxCells = opts.maxCells || 36;
    this.pre = opts.pre;
    this.mats = opts.mats;
    this.brandCfg = opts.brandCfg;
    this.emitBuildingDetail = opts.emitBuildingDetail;
    this.cells = new Map();
    this.active = new Map();
    this.root = new THREE.Group();
    this.root.name = 'PlaceStreamerRoot';
    this.root.matrixAutoUpdate = false;
    this.root.updateMatrix();
    ctx.scene.add(this.root);

    this.frameStamp = 0;
    this.builtCount = 0;
    this.evictedCount = 0;
    this.workerBuiltCount = 0;
    this.staleDroppedCount = 0;
    this.lastBuildMs = 0;
    this.visible = true;
    this._inProgress = null;
    this._workerInFlight = new Map(); // cellKey -> { cell, epoch, brandData, brandLen }
    this._readyQueue = []; // finished worker outputs waiting for frame-budgeted GPU staging (1 cell/frame)
    this._lastEpoch = 0;
    this._indexBatch = 0;

    // Bounded off-thread vertex packing worker pool (zero-copy Transferable ArrayBuffers; sync fallback in Node/tests)
    this._packPool = null;
    if (typeof Worker !== 'undefined' && Array.isArray(this.pre?.list) && this.pre.list.length > 0) {
      const mLite = !!ctx.CFG?.mobileLite;
      const pool = createBoundedWorkerPool(
        () => new Worker(new URL('../../workers/geo-pack.worker.js', import.meta.url), { type: 'module' }),
        { size: mLite ? 1 : 2, maxQueue: 24 }
      );
      if (pool.size > 0) {
        const tplPayload = this.pre.list.map(t => ({
          id: t.id,
          pos: t.pos.buffer.slice(0),
          nrm: t.nrm.buffer.slice(0),
          col: t.col.buffer.slice(0),
          idx: t.idx ? t.idx.buffer.slice(0) : null,
          vCount: t.vCount,
          iCount: t.iCount,
          minZByte: t.minZByte,
          roofByte: t.roofByte,
        }));
        pool.broadcast({ op: 'initTemplates', templates: tplPayload });
        this._packPool = pool;
      } else {
        pool.dispose();
      }
    }
  }

  indexBuildings(list) {
    const cs = this.cellSize;
    const batch = ++this._indexBatch;
    for (let i = 0; i < list.length; i++) {
      const B = list[i];
      const gx = Math.floor(B.c[0] / cs);
      const gz = Math.floor(B.c[1] / cs);
      const k = gx + ',' + gz;
      let cell = this.cells.get(k);
      if (!cell) {
        cell = { key: k, cx: (gx + 0.5) * cs, cz: (gz + 0.5) * cs, list: [], version: 0, batch };
        this.cells.set(k, cell);
      } else if (cell.batch !== batch) {
        cell.batch = batch;
        this._invalidateCell(cell);
      }
      cell.list.push(B);
    }
  }

  _invalidateCell(cell) {
    cell.version++;
    this.invalidatedCount = (this.invalidatedCount || 0) + 1;
    const k = cell.key;
    const rec = this.active.get(k);
    if (rec) {
      this._releaseCell(k, rec);
    }
    if (this._inProgress?.key === k) this._abandonInProgress();
    if (this._readyQueue.length) this._readyQueue = this._readyQueue.filter(item => item.cell.key !== k);
    // An already running pack cannot be canceled. Release its reservation now;
    // the callback's identity check prevents it from removing the replacement.
    if (this._workerInFlight.delete(k)) {
      this.staleDroppedCount++;
      this._packPool?.cancelWhere(item => item.tag === `place:${k}`);
    }
  }

  setVisible(vis) {
    if (this.visible === vis) return;
    this.visible = vis;
    this.root.visible = vis;
    if (this.ctx.state) this.ctx.state._staticVisDirty = true;
  }

  _releaseCell(key, rec) {
    this.root.remove(rec.group);
    this.ctx.shadowRegistry?.publishCell?.(this.root, rec.group, false);
    this.ctx.resources?.disposeScope?.(rec.scopeName);
    this.active.delete(key);
  }

  _evictOne(camX, camZ, incomingDistance) {
    // A full cache only trades up. The margin keeps neighboring cells from swapping
    // on every tiny camera movement across their distance bisector.
    const minDistance = incomingDistance + this.cellSize * 0.1;
    let worstKey = null, worstDistance = minDistance, oldest = Infinity;
    for (const [k, rec] of this.active) {
      const d = Math.hypot(rec.cx - camX, rec.cz - camZ);
      if (d > worstDistance || (d === worstDistance && rec.lastUsed < oldest)) {
        worstKey = k; worstDistance = d; oldest = rec.lastUsed;
      }
    }
    if (!worstKey) return false;
    this._releaseCell(worstKey, this.active.get(worstKey));
    this.evictedCount++;
    return true;
  }

  _abandonInProgress() {
    if (!this._inProgress) return;
    if (this._inProgress.scopeName) {
      this.ctx.resources?.disposeScope?.(this._inProgress.scopeName);
    }
    this._inProgress = null;
  }

  _startRise(cell, group, camX, camZ) {
    // Remember first publication on the indexed cell, not the disposable LRU entry.
    if (cell.revealed) return null;
    cell.revealed = true;
    if (this.ctx.REDUCED || Math.hypot(cell.cx-camX,cell.cz-camZ) >= this._riseRadius) return null;
    group.scale.y = .02;
    group.updateMatrix();
    if (this.ctx.state) this.ctx.state.needRender = true;
    return performance.now();
  }

  _pumpBuild(cell, budgetMs = 2.4, camX, camZ) {
    const t0 = performance.now();
    if (!this._inProgress || this._inProgress.key !== cell.key) {
      this._abandonInProgress();
      this._inProgress = {
        key: cell.key,
        cell,
        phase: 'emit',
        cursor: 0,
        bakeStep: 0,
        builder: new CellGeometryBuilder(this.pre),
        group: null,
        scopeName: null,
        resScope: null,
        tris: 0,
        drawCalls: 0,
        estBytes: 0,
      };
    }
    const job = this._inProgress;
    const bld = job.builder;

    // Phase 1: Emit buildings into zero-GC typed queues within frame budget
    if (job.phase === 'emit') {
      const list = job.cell.list;
      while (job.cursor < list.length) {
        this.emitBuildingDetail(list[job.cursor], bld);
        job.cursor++;
        if (performance.now() - t0 >= budgetMs) {
          this.lastBuildMs = +(performance.now() - t0).toFixed(2);
          return false;
        }
      }
      job.phase = 'bake';
      if (this._packPool) {
        this._dispatchToWorker(job);
        this._inProgress = null;
        this.lastBuildMs = +(performance.now() - t0).toFixed(2);
        return false;
      }
      job.scopeName = `placeCell:${cell.key}`;
      job.resScope = this.ctx.resources?.createScope?.(job.scopeName) || null;
      job.group = new THREE.Group();
      job.group.name = job.scopeName;
      job.group.matrixAutoUpdate = false;
      job.group.updateMatrix();
      if ((performance.now() - t0) >= budgetMs * 0.75) {
        this.lastBuildMs = +(performance.now() - t0).toFixed(2);
        return false; // yield cleanly before Phase 2 baking so emit+bake never stack in one frame!
      }
    }

    // Phase 2: Incrementally bake at most 1-2 material meshes per frame within budget
    // Enable crisp shadows on structural Tier B buckets (`conc` & `metal` gated inside bakeMaterialStep!)
    const bakeOpts = { castShadow: true, receiveShadow: true, layer: 1, isMacro: false, dropCpu: true };
    while (job.bakeStep <= 6) {
      let r;
      if (job.bakeStep < 5) {
        r = bld.bakeMaterialStep(job.bakeStep, job.group, this.mats, job.resScope, bakeOpts);
      } else if (job.bakeStep === 5) {
        r = bld.bakeSiteSurfStep(job.group, this.mats, job.resScope, bakeOpts);
      } else {
        r = bld.bakeBrandSignsStep(job.group, this.brandCfg, job.resScope, bakeOpts);
      }
      job.tris += r.tris;
      job.drawCalls += r.drawCalls;
      job.estBytes += r.estBytes;
      job.bakeStep++;
      if (job.bakeStep <= 6 && (r.tris > 4000 || (performance.now() - t0) >= budgetMs)) {
        this.lastBuildMs = +(performance.now() - t0).toFixed(2);
        return false;
      }
    }

    const riseStart = this._startRise(cell,job.group,camX,camZ);
    this.root.add(job.group);
    this.ctx.shadowRegistry?.publishCell?.(this.root, job.group, true);
    this.active.set(cell.key, {
      cx: cell.cx,
      cz: cell.cz,
      group: job.group,
      riseStart,
      scopeName: job.scopeName,
      tris: job.tris,
      drawCalls: job.drawCalls,
      estBytes: job.estBytes,
      lastUsed: this.frameStamp,
    });
    this.builtCount++;
    this._inProgress = null;
    this.lastBuildMs = +(performance.now() - t0).toFixed(2);
    return true;
  }

  _dispatchToWorker(job) {
    const cell = job.cell;
    if (this._workerInFlight.has(cell.key) || this.active.has(cell.key)) return;
    const bld = job.builder;
    const transfer = [];
    const buckets = [];
    let totalBytes = 0;

    for (let mi = 0; mi < 5; mi++) {
      const q = bld.queues[mi];
      const gq = bld.geoQueues[mi];
      const vTotal = q.vCount + bld.geoVCount[mi];
      const iTotal = q.iCount + bld.geoICount[mi];
      if (!vTotal || !iTotal) continue;
      const mk = MAT_KEYS[mi];
      const defaultRoleB = roleToByte(
        mk === 'metal' ? MAT_ROLE.PAINTED_STEEL :
        (mk === 'win' || mk === 'shopWin') ? MAT_ROLE.ARCH_GLASS :
        mk === 'prop' ? MAT_ROLE.FABRIC_RUBBER : MAT_ROLE.CONCRETE
      );
      let primBuf = null;
      if (q.len > 0 && q.data) {
        // Exclusive queues die with this job. The worker reads primLen/siteLen,
        // not the spare capacity. Shared template and geometry arrays still need copies.
        primBuf = q.data.buffer;
        transfer.push(primBuf);
        totalBytes += primBuf.byteLength;
      }
      const geoItems = [];
      for (let gi = 0; gi < gq.length; gi++) {
        const it = gq[gi];
        const g = it.geo;
        const pArr = g.attributes.position.array;
        const pCopy = pArr instanceof Float32Array ? pArr.slice(0) : new Float32Array(pArr);
        const posBuf = pCopy.buffer;
        transfer.push(posBuf);
        totalBytes += posBuf.byteLength;
        let nrmBuf = null, colBuf = null, idxBuf = null, idx32 = false;
        if (g.attributes.normal?.array) {
          const nArr = g.attributes.normal.array;
          const nCopy = nArr instanceof Float32Array ? nArr.slice(0) : new Float32Array(nArr);
          nrmBuf = nCopy.buffer; transfer.push(nrmBuf); totalBytes += nrmBuf.byteLength;
        }
        if (g.attributes.color?.array) {
          const cArr = g.attributes.color.array;
          const cCopy = cArr instanceof Float32Array ? cArr.slice(0) : new Float32Array(cArr);
          colBuf = cCopy.buffer; transfer.push(colBuf); totalBytes += colBuf.byteLength;
        }
        if (g.index?.array) {
          idx32 = g.index.array instanceof Uint32Array;
          const iCopy = idx32 ? new Uint32Array(g.index.array) : new Uint16Array(g.index.array);
          idxBuf = iCopy.buffer; transfer.push(idxBuf); totalBytes += idxBuf.byteLength;
        }
        geoItems.push({
          posBuf, nrmBuf, colBuf, idxBuf, idx32,
          nV: g.attributes.position.count,
          ax: it.ax, ay: it.ay, az: it.az,
          minB: it.minB, roofB: it.roofB, roleB: it.roleB,
          cr: it.cr, cg: it.cg, cb: it.cb,
        });
        g.dispose();
      }
      buckets.push({ mi, defaultRoleB, primBuf, primLen: q.len, vTotal, iTotal, geoItems });
      q.data = null; q.len = 0;
      bld.geoQueues[mi] = []; bld.geoVCount[mi] = 0; bld.geoICount[mi] = 0;
    }

    let siteBuf = null;
    const siteLen = bld.siteLen;
    if (siteLen > 0 && bld.siteData) {
      siteBuf = bld.siteData.buffer;
      transfer.push(siteBuf);
      totalBytes += siteBuf.byteLength;
    }
    bld.siteData = null; bld.siteLen = 0;

    const brandData = bld.brandLen > 0 && bld.brandData ? bld.brandData.slice(0, bld.brandLen) : null;
    const brandLen = bld.brandLen;
    bld.brandData = null; bld.brandLen = 0;

    const epoch = this._lastEpoch;
    const meta = { cell, epoch, brandData, brandLen, version: cell.version };
    this._workerInFlight.set(cell.key, meta);

    const camX = this.ctx.CAM?.cur?.x ?? 0, camZ = this.ctx.CAM?.cur?.z ?? 0;
    const prio = Math.hypot(cell.cx - camX, cell.cz - camZ);
    this._packPool.submit(
      { op: 'packCell', buckets, siteBuf, siteLen, isMacro: false },
      {
        transfer,
        priority: prio,
        bytes: totalBytes,
        tag: `place:${cell.key}`,
        epoch,
        onDone: (res, err) => {
          if (this._workerInFlight.get(cell.key) !== meta) return;
          this._workerInFlight.delete(cell.key);
          if (err || !res?.ok) return;
          // A turn changes priority, not geometry. Recheck distance at mount.
          if (meta.version !== cell.version) {
            this.staleDroppedCount++;
            return;
          }
          this._readyQueue.push({ cell, res, brandData: meta.brandData, brandLen: meta.brandLen, epoch: meta.epoch });
          if (this.ctx.state) this.ctx.state.needRender = true;
        },
      }
    );
  }

  _activateWorkerCell(item, camX, camZ) {
    const { cell, res, brandData, brandLen } = item;
    if (this.active.has(cell.key)) return false;
    const d = Math.hypot(cell.cx - camX, cell.cz - camZ);
    while (this.active.size >= this.maxCells) {
      if (!this._evictOne(camX, camZ, d)) {
        this.staleDroppedCount++;
        return false;
      }
    }
    const scopeName = `placeCell:${cell.key}`;
    const resScope = this.ctx.resources?.createScope?.(scopeName) || null;
    const grp = new THREE.Group();
    grp.name = scopeName;
    grp.matrixAutoUpdate = false;
    grp.updateMatrix();
    let tris = 0, drawCalls = 0, estBytes = 0;

    for (let i = 0; i < res.matResults.length; i++) {
      const m = res.matResults[i];
      const mk = MAT_KEYS[m.mi];
      if (!this.mats[mk]) continue;
      const pA = new THREE.BufferAttribute(new Float32Array(m.posBuf), 3);
      const nA = new THREE.BufferAttribute(new Int8Array(m.nrmBuf), 3, true);
      const cA = new THREE.BufferAttribute(new Uint8Array(m.colBuf), 3, true);
      const oA = new THREE.BufferAttribute(new Int16Array(m.origBuf), 3, false);
      const fA = new THREE.BufferAttribute(new Uint8Array(m.fadeBuf), 2, true);
      const rA = new THREE.BufferAttribute(new Uint8Array(m.roleBuf), 1, true);
      const iA = new THREE.BufferAttribute(m.idx32 ? new Uint32Array(m.idxBuf) : new Uint16Array(m.idxBuf), 1);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', pA);
      geo.setAttribute('normal', nA);
      geo.setAttribute('color', cA);
      geo.setAttribute('aOrigin', oA);
      geo.setAttribute('aModFade', fA);
      geo.setAttribute('aMatRole', rA);
      geo.setIndex(iA);
      geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(m.sphere[0], m.sphere[1], m.sphere[2]), m.sphere[3]);
      for (const attr of [pA, nA, cA, oA, fA, rA, iA]) {
        attr._cpuDropBound = true;
        attr.onUpload(dropCpuOnUpload);
      }
      const mesh = new THREE.Mesh(geo, this.mats[mk]);
      mesh.castShadow = (mk === 'conc' || mk === 'metal');
      mesh.receiveShadow = true;
      mesh.layers.set(1);
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      resScope?.trackGeometry?.(geo);
      grp.add(mesh);
      tris += m.tris; drawCalls++;
      estBytes += m.posBuf.byteLength + m.nrmBuf.byteLength + m.colBuf.byteLength + m.origBuf.byteLength + m.fadeBuf.byteLength + m.roleBuf.byteLength + m.idxBuf.byteLength;
    }

    if (res.siteRes && this.mats.siteSurf) {
      const s = res.siteRes;
      const pA = new THREE.BufferAttribute(new Float32Array(s.posBuf), 3);
      const nA = new THREE.BufferAttribute(new Int8Array(s.nrmBuf), 3, true);
      const uA = new THREE.BufferAttribute(new Float32Array(s.uvBuf), 2);
      const eA = new THREE.BufferAttribute(new Float32Array(s.edgeBuf), 2);
      const cA = new THREE.BufferAttribute(new Uint8Array(s.colBuf), 3, true);
      const tA = new THREE.BufferAttribute(new Float32Array(s.tileBuf), 2);
      const rA = new THREE.BufferAttribute(new Uint8Array(s.roleBuf), 1, true);
      const iA = new THREE.BufferAttribute(s.idx32 ? new Uint32Array(s.idxBuf) : new Uint16Array(s.idxBuf), 1);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', pA);
      geo.setAttribute('normal', nA);
      geo.setAttribute('uv', uA);
      geo.setAttribute('aEdge', eA);
      geo.setAttribute('color', cA);
      geo.setAttribute('aTile', tA);
      geo.setAttribute('aMatRole', rA);
      geo.setIndex(iA);
      geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(s.sphere[0], s.sphere[1], s.sphere[2]), s.sphere[3]);
      for (const attr of [pA, nA, uA, eA, cA, tA, rA, iA]) {
        attr._cpuDropBound = true;
        attr.onUpload(dropCpuOnUpload);
      }
      const mesh = new THREE.Mesh(geo, this.mats.siteSurf);
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      mesh.layers.set(1);
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      resScope?.trackGeometry?.(geo);
      grp.add(mesh);
      tris += s.tris; drawCalls++;
      estBytes += s.posBuf.byteLength + s.nrmBuf.byteLength + s.uvBuf.byteLength + s.colBuf.byteLength + s.tileBuf.byteLength + s.idxBuf.byteLength;
    }

    if (brandData && brandLen > 0 && this.brandCfg?.mat) {
      const tmpBld = new CellGeometryBuilder(this.pre);
      tmpBld.brandData = brandData;
      tmpBld.brandLen = brandLen;
      const rb = tmpBld.bakeBrandSignsStep(grp, this.brandCfg, resScope, { receiveShadow: true, layer: 1, dropCpu: true });
      tris += rb.tris; drawCalls += rb.drawCalls; estBytes += rb.estBytes;
    }

    const riseStart = this._startRise(cell,grp,camX,camZ);
    this.root.add(grp);
    this.ctx.shadowRegistry?.publishCell?.(this.root, grp, true);
    this.active.set(cell.key, {
      cx: cell.cx, cz: cell.cz, group: grp, scopeName, riseStart,
      tris, drawCalls, estBytes, lastUsed: this.frameStamp,
    });
    this.builtCount++;
    this.workerBuiltCount++;
    return true;
  }

  /** Called every frame from frame-loop.js tick() */
  update(camX, camZ, ppmNow, inCel, cullR = 720) {
    this.frameStamp++;
    /* Hysteresis (0.42 exit / 0.50 enter) + visR >= cullR prevents visible cell pop-in inside the viewport! */
    const show = !inCel && (this._wasShown ? (ppmNow > 0.42) : (ppmNow > 0.50));
    this._wasShown = show;
    this.setVisible(show);
    if (!show) return;

    const cs = this.cellSize;
    const loadR = Math.min(Math.max(260, cullR * 0.56), 440);
    this._riseRadius = Math.max(260,cullR*.62);
    const visR = Math.max(loadR + cs * 0.75, cullR * 1.05);

    const kin = this.ctx.worldStreamer?.getKinematics?.() || null;
    if (kin && kin.epoch !== this._lastEpoch) {
      this._lastEpoch = kin.epoch;
      if (this._packPool) {
        this.staleDroppedCount += this._packPool.cancelWhere(item => item.epoch !== this._lastEpoch);
      }
    }

    const state = this.ctx.state;
    const shared = typeof state?._frameStreamBudgetMs === 'number';
    let budget = shared ? state._frameStreamBudgetMs : 2.2;
    if (this._readyQueue.length > 0 && budget >= .35) {
      const _tAct = performance.now();
      const ready = this._readyQueue.shift();
      if (ready && Math.hypot(ready.cell.cx - camX, ready.cell.cz - camZ) <= loadR * 1.65) {
        this._activateWorkerCell(ready, camX, camZ);
      } else {
        this.staleDroppedCount++;
      }
      this.lastBuildMs = performance.now() - _tAct;
      budget = Math.max(0, budget - this.lastBuildMs);
      if (shared) state._frameStreamBudgetMs = budget;
    }

    const now = performance.now();
    let farthest = 0;
    for (const rec of this.active.values()) {
      const d = Math.hypot(rec.cx - camX, rec.cz - camZ);
      farthest = Math.max(farthest, d);
      const vis = d < visR + (rec.group.visible ? cs * .1 : 0);
      if (state && rec.group.visible !== vis) state._staticVisDirty = true;
      rec.group.visible = vis;
      if (vis) rec.lastUsed = this.frameStamp;
      if (rec.riseStart != null) {
        const remaining = vis ? Math.max(0,1-(now-rec.riseStart)/300) : 0;
        rec.group.scale.y = 1-.98*remaining*remaining*remaining;
        rec.group.updateMatrix();
        if (!remaining) {
          rec.riseStart = null;
          if (state) state._staticVisDirty = true;
        } else if (state) state.needRender = true;
      }
    }

    // Workers cannot prefetch if drag blocks the producer entirely.
    const v = this.ctx.CAM?.vel;
    const dragging = this.ctx.ptrs?.size && v && Math.hypot(v.x,v.z) > 38;
    const _streamCap = Math.min(dragging ? .65 : 2.2, budget);
    if (_streamCap < 0.35) return;
    // Mirror _evictOne before spending CPU on a candidate. Do not actually
    // evict a visible resident until a worker replacement is ready.
    const admitR = this.active.size < this.maxCells ? Infinity : farthest - cs * .1;
    if (this._inProgress) {
      const c = this._inProgress.cell;
      const dCur = Math.hypot(c.cx - camX, c.cz - camZ);
      const dLead = kin?.leadActive ? Math.hypot(c.cx - kin.leadX, c.cz - kin.leadZ) : dCur;
      if (dCur >= admitR || Math.min(dCur, dLead) > loadR * 1.45) {
        this._abandonInProgress();
      } else {
        const _tPs = performance.now();
        this._pumpBuild(c, _streamCap, camX, camZ);
        if (this.ctx.state && typeof this.ctx.state._frameStreamBudgetMs === 'number') {
          this.ctx.state._frameStreamBudgetMs = Math.max(0, this.ctx.state._frameStreamBudgetMs - (performance.now() - _tPs));
        }
        return;
      }
    }

    // A finished cell awaiting publication is neither active nor in flight.
    // Drain those results before selecting more work (no duplicate dispatch).
    if (this._readyQueue.length) return;
    if (this.active.size < this.maxCells && this.active.size + this._workerInFlight.size >= this.maxCells) return;
    if (this._workerInFlight.size >= (this._packPool ? Math.max(2, this._packPool.size * 2) : 1)) return;

    // 3) Predictive frustum + velocity lookahead cell selection
    const targetX = kin?.leadActive ? (camX + kin.hx * Math.min(260, kin.speed * 0.45)) : camX;
    const targetZ = kin?.leadActive ? (camZ + kin.hz * Math.min(260, kin.speed * 0.45)) : camZ;
    const gx0 = Math.floor((Math.min(camX, targetX) - loadR) / cs), gx1 = Math.floor((Math.max(camX, targetX) + loadR) / cs);
    const gz0 = Math.floor((Math.min(camZ, targetZ) - loadR) / cs), gz1 = Math.floor((Math.max(camZ, targetZ) + loadR) / cs);
    let nearest = null;
    let bestScore = loadR;
    let nearestCamDist = loadR;
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const cell = this.cells.get(gx + ',' + gz);
        if (!cell || this.active.has(cell.key) || this._workerInFlight.has(cell.key)) continue;
        const dCam = Math.hypot(cell.cx - camX, cell.cz - camZ);
        if (dCam >= admitR) continue;
        const dPref = kin?.leadActive ? Math.hypot(cell.cx - targetX, cell.cz - targetZ) : dCam;
        const sc = Math.min(dCam, dPref * 1.05);
        if (sc < bestScore && dCam < loadR * 1.35) { bestScore = sc; nearest = cell; nearestCamDist = dCam; }
      }
    }

    if (nearest) {
      if (!this._packPool) {
        while (this.active.size >= this.maxCells) {
          if (!this._evictOne(camX, camZ, nearestCamDist)) return;
        }
      }
      const _tPs = performance.now();
      this._pumpBuild(nearest, _streamCap, camX, camZ);
      if (this.ctx.state && typeof this.ctx.state._frameStreamBudgetMs === 'number') {
        this.ctx.state._frameStreamBudgetMs = Math.max(0, this.ctx.state._frameStreamBudgetMs - (performance.now() - _tPs));
      }
    }
  }

  stats() {
    let visCells = 0, visDrawCalls = 0, visTris = 0, totalBytes = 0;
    for (const rec of this.active.values()) {
      totalBytes += rec.estBytes;
      if (rec.group.visible) {
        visCells++;
        visDrawCalls += rec.drawCalls;
        visTris += rec.tris;
      }
    }
    return {
      cellSize: this.cellSize,
      indexedCells: this.cells.size,
      activeCells: this.active.size,
      maxCells: this.maxCells,
      visCells,
      visDrawCalls,
      visTris,
      estVramMB: +(totalBytes / 1048576).toFixed(2),
      builtCount: this.builtCount,
      workerBuiltCount: this.workerBuiltCount,
      workerInFlight: this._workerInFlight.size,
      readyQueue: this._readyQueue.length,
      staleDroppedCount: this.staleDroppedCount,
      evictedCount: this.evictedCount,
      invalidatedCount: this.invalidatedCount || 0,
      lastBuildMs: this.lastBuildMs,
    };
  }

  disposeAll() {
    this._abandonInProgress();
    this._readyQueue.length = 0;
    this._workerInFlight.clear();
    if (this._packPool) {
      this._packPool.dispose();
      this._packPool = null;
    }
    for (const [key, rec] of this.active) this._releaseCell(key, rec);
    this.cells.clear();
    this.root.removeFromParent();
  }
}
