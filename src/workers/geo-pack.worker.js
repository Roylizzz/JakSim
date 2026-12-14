/**
 * Off-thread Geometry Packing & Vertex Merging Web Worker for JakSim PlaceStreamer.
 *
 * Receives flat Transferable typed-array queues (`primData`, `geoItems`, `siteData`) from the main thread,
 * transforms vertices, quantizes normals (Int8), converts sRGB->linear vertex colors (Uint8), packs
 * quantized origins (Int16), builds Uint16/Uint32 index buffers, computes exact bounding spheres, and
 * transfers all finished ArrayBuffers back zero-copy.
 *
 * Byte-identical output to main-thread `CellGeometryBuilder.bakeMaterialStep` & `bakeSiteSurfStep`.
 */

import { packMaterialBucket, packSiteSurf } from './geo-pack-core.js';

let TEMPLATES = [];

function computeSphere(posArr, vTotal) {
  if (!vTotal) return [0, 0, 0, 0];
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let i = 0, len = vTotal * 3; i < len; i += 3) {
    const x = posArr[i], y = posArr[i + 1], z = posArr[i + 2];
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }
  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  let maxR2 = 0;
  for (let i = 0, len = vTotal * 3; i < len; i += 3) {
    const dx = posArr[i] - cx, dy = posArr[i + 1] - cy, dz = posArr[i + 2] - cz;
    const r2 = dx * dx + dy * dy + dz * dz;
    if (r2 > maxR2) maxR2 = r2;
  }
  return [cx, cy, cz, Math.sqrt(maxR2)];
}

function materialResult(bucket, isMacro) {
  const { mi, iTotal, vTotal } = bucket;
  bucket.data = bucket.primBuf ? new Float32Array(bucket.primBuf) : null;
  const result = packMaterialBucket(bucket, isMacro, TEMPLATES);
  if (!result) return null;
  const { posArr, nrmArr, colArr, origArr, fadeArr, roleArr, idxArr } = result;
  const idx32 = idxArr instanceof Uint32Array;
  return {
    mi,
    tris: (iTotal / 3) | 0,
    idx32,
    sphere: computeSphere(posArr, vTotal),
    posBuf: posArr.buffer,
    nrmBuf: nrmArr.buffer,
    colBuf: colArr.buffer,
    origBuf: origArr.buffer,
    fadeBuf: fadeArr.buffer,
    roleBuf: roleArr.buffer,
    idxBuf: idxArr.buffer,
  };
}

function siteResult(siteBuf, siteLen) {
  const result = packSiteSurf(siteBuf && new Float32Array(siteBuf), siteLen);
  if (!result) return null;
  const { posArr, nrmArr, uvArr, edgeArr, colArr, tileArr, roleArr, idxArr } = result;
  const nQuads = (siteLen / 17) | 0;
  const vTotal = nQuads * 4;
  const idx32 = idxArr instanceof Uint32Array;

  return {
    tris: nQuads * 2,
    idx32,
    sphere: computeSphere(posArr, vTotal),
    posBuf: posArr.buffer,
    nrmBuf: nrmArr.buffer,
    uvBuf: uvArr.buffer,
    edgeBuf: edgeArr.buffer,
    colBuf: colArr.buffer,
    tileBuf: tileArr.buffer,
    roleBuf: roleArr.buffer,
    idxBuf: idxArr.buffer,
  };
}

self.onmessage = ev => {
  const msg = ev.data;
  if (!msg) return;
  if (msg.op === 'initTemplates') {
    TEMPLATES = msg.templates.map(t => ({
      id: t.id,
      pos: new Float32Array(t.pos),
      nrm: new Float32Array(t.nrm),
      col: new Float32Array(t.col),
      idx: t.idx ? new Uint16Array(t.idx) : null,
      vCount: t.vCount,
      iCount: t.iCount,
      minZByte: t.minZByte,
      roofByte: t.roofByte,
    }));
    self.postMessage({ id: msg.id, op: 'initTemplates', ok: true });
    return;
  }
  if (msg.op === 'packCell') {
    try {
      const transfer = [];
      const matResults = [];
      for (let i = 0; i < msg.buckets.length; i++) {
        const res = materialResult(msg.buckets[i], !!msg.isMacro);
        if (res) {
          matResults.push(res);
          transfer.push(res.posBuf, res.nrmBuf, res.colBuf, res.origBuf, res.fadeBuf, res.roleBuf, res.idxBuf);
        }
      }
      const siteRes = siteResult(msg.siteBuf, msg.siteLen || 0);
      if (siteRes) {
        transfer.push(siteRes.posBuf, siteRes.nrmBuf, siteRes.uvBuf, siteRes.edgeBuf, siteRes.colBuf, siteRes.tileBuf, siteRes.roleBuf, siteRes.idxBuf);
      }
      self.postMessage({ id: msg.id, op: 'packCell', ok: true, matResults, siteRes }, transfer);
    } catch (err) {
      self.postMessage({ id: msg.id, op: 'packCell', ok: false, error: err?.message || String(err) });
    }
  }
};
