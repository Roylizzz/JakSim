const SRGB_LUT = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const c = i / 255;
  SRGB_LUT[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}
export const srgbLin = v => SRGB_LUT[Math.max(0, Math.min(255, (v * 255 + 0.5) | 0))];

export function packMaterialBucket(bucket, isMacro, templates) {
  const { defaultRoleB, data, primLen, vTotal, iTotal, geoItems } = bucket;
  if (!vTotal || !iTotal) return null;

  const posArr = new Float32Array(vTotal * 3);
  const nrmArr = new Int8Array(vTotal * 3);
  const colArr = new Uint8Array(vTotal * 3);
  const origArr = new Int16Array(vTotal * 3);
  const fadeArr = new Uint8Array(vTotal * 2);
  const roleArr = new Uint8Array(vTotal);
  const idx32 = vTotal > 65535;
  const idxArr = idx32 ? new Uint32Array(iTotal) : new Uint16Array(iTotal);

  let vOff = 0;
  let iOff = 0;

  if (data && primLen > 0) {
    for (let qi = 0; qi < primLen; qi += 11) {
      const t = templates[data[qi] | 0];
      if (!t && bucket.primBuf) continue; // Legacy worker tolerates unknown template IDs.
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
  }

  if (geoItems && geoItems.length) {
    for (let gi = 0; gi < geoItems.length; gi++) {
      const it = geoItems[gi];
      // Main-thread fallback borrows live geometry. Workers own transferred buffers.
      const g = it.geo;
      const pAttr = g ? g.attributes.position.array : new Float32Array(it.posBuf);
      const nAttr = g ? g.attributes.normal?.array : it.nrmBuf ? new Float32Array(it.nrmBuf) : null;
      const cAttr = g ? g.attributes.color?.array : it.colBuf ? new Float32Array(it.colBuf) : null;
      const nV = g ? g.attributes.position.count : it.nV;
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

      const gIdx = g ? g.index?.array : !it.idxBuf ? null :
        it.idx32 ? new Uint32Array(it.idxBuf) : new Uint16Array(it.idxBuf);
      if (gIdx) {
        for (let k = 0; k < gIdx.length; k++) idxArr[iOff + k] = vOff + gIdx[k];
        iOff += gIdx.length;
      } else {
        for (let k = 0; k < nV; k++) idxArr[iOff + k] = vOff + k;
        iOff += nV;
      }
      vOff += nV;
    }
  }

  return { posArr, nrmArr, colArr, origArr, fadeArr, roleArr, idxArr };
}

export function packSiteSurf(sq, siteLen) {
  const nQuads = (siteLen / 17) | 0;
  if (!nQuads || !sq) return null;
  const vTotal = nQuads * 4;
  const iTotal = nQuads * 6;
  const posArr = new Float32Array(vTotal * 3);
  const nrmArr = new Int8Array(vTotal * 3);
  const uvArr = new Float32Array(vTotal * 2);
  const edgeArr = new Float32Array(vTotal * 2);
  const colArr = new Uint8Array(vTotal * 3);
  const tileArr = new Float32Array(vTotal * 2);
  const roleArr = new Uint8Array(vTotal);
  const idx32 = vTotal > 65535;
  const idxArr = idx32 ? new Uint32Array(iTotal) : new Uint16Array(iTotal);

  let vOff = 0, iOff = 0;
  for (let qi = 0; qi < siteLen; qi += 17) {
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
  return { posArr, nrmArr, uvArr, edgeArr, colArr, tileArr, roleArr, idxArr };
}
