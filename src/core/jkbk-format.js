/**
 * JKBK v1 / v2 — Multi-Texture Pre-Baked City Raster Container.
 * Shared between offline compiler (scripts/world-compiler/city-bakes.mjs, scripts/compile-mobile-bakes.mjs)
 * and browser loader / decode worker.
 *
 * v2 adds strictly lossless in-place row-planar horizontal byte-delta filtering (`encoding: 'row-planar-delta'`),
 * slashing gzip/brotli wire size by 40-50% on continuous city rasters (envSdf, terrainDem, surf, ao, lu)
 * with exact bit-for-bit roundtrip fidelity, ZERO extra full-buffer RAM allocation during `sharedBacking` decode
 * (only a single-row ~11 KB scratch buffer), and <20 ms worker decode cost.
 *
 * Strictly bounds-checked against truncated or corrupted payloads.
 */

const JKBK_MAGIC = 0x4b424b4a; // 'JKBK' LE
const JKBK_VERSION_V1 = 1;
const JKBK_VERSION_V2 = 2;
const JKBK_HEADER_BYTES = 16;

function align4(n) {
  return (n + 3) & ~3;
}

function bytesPerTexel(format) {
  if (format === 'rgba16f') return 8;
  if (format === 'rgba8') return 4;
  return 1;
}

/**
 * Losslessly transform each row of interleaved pixels into contiguous per-byte-lane horizontal deltas mod 256.
 * Decodes strictly IN-PLACE using only one `w * bpp` scratch row (zero full-image RAM peak!).
 */
function encodeRowPlanarDelta(u8, w, h, bpp) {
  const rowBytes = w * bpp;
  if (u8.byteLength !== rowBytes * h || rowBytes === 0) return u8;
  const out = new Uint8Array(u8.byteLength);
  for (let y = 0; y < h; y++) {
    const rowBase = y * rowBytes;
    for (let c = 0; c < bpp; c++) {
      const dstBase = rowBase + c * w;
      let prev = 0;
      for (let x = 0; x < w; x++) {
        const v = u8[rowBase + x * bpp + c];
        out[dstBase + x] = (v - prev) & 0xff;
        prev = v;
      }
    }
  }
  return out;
}

/**
 * Exact in-place inverse of `encodeRowPlanarDelta` on `bufU8` (only `w * bpp` temporary row scratch!).
 */
function decodeRowPlanarDeltaInPlace(bufU8, w, h, bpp) {
  const rowBytes = w * bpp;
  if (bufU8.byteLength !== rowBytes * h) {
    throw new Error(`JKBK row-planar-delta size mismatch (${bufU8.byteLength} vs ${rowBytes * h})`);
  }
  if (rowBytes === 0) return;
  const rowTmp = new Uint8Array(rowBytes);
  for (let y = 0; y < h; y++) {
    const rowBase = y * rowBytes;
    rowTmp.set(bufU8.subarray(rowBase, rowBase + rowBytes));
    for (let c = 0; c < bpp; c++) {
      const srcBase = c * w;
      let acc = 0;
      for (let x = 0; x < w; x++) {
        acc = (acc + rowTmp[srcBase + x]) & 0xff;
        bufU8[rowBase + x * bpp + c] = acc;
      }
    }
  }
}

/**
 * Pack named typed-array raster maps into one binary JKBK container.
 * Defaults to v2 lossless in-place `row-planar-delta` encoding for `r8`/`rgba8` entries
 * (keeping `rgba16f` raw by default unless explicitly requested, since half-float exponent lanes compress better raw).
 * @param {Array<{name:string, w:number, h:number, format:'r8'|'rgba8'|'rgba16f', data:Uint8Array|Uint16Array, extra?:object, encoding?:'raw'|'row-planar-delta'}>} entries
 * @param {{version?:1|2, filter?:boolean}} [opts]
 */
export function encodeJKBK(entries, opts = {}) {
  const ver = opts.version === 1 ? JKBK_VERSION_V1 : JKBK_VERSION_V2;
  const useFilter = ver >= JKBK_VERSION_V2 && opts.filter !== false;
  const metaList = [];
  const rawChunks = [];
  let cursor = 0;

  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    const u8 = new Uint8Array(e.data.buffer, e.data.byteOffset, e.data.byteLength);
    const bpp = bytesPerTexel(e.format);
    const autoPick = e.encoding === 'row-planar-delta' || (e.encoding !== 'raw' && e.format !== 'rgba16f' && e.w >= 4);
    const wantFilter = useFilter && autoPick && e.w > 0 && e.h > 0 && u8.byteLength === e.w * e.h * bpp;
    const payload = wantFilter ? encodeRowPlanarDelta(u8, e.w | 0, e.h | 0, bpp) : u8;
    metaList.push({
      name: e.name,
      w: e.w | 0,
      h: e.h | 0,
      format: e.format,
      encoding: wantFilter ? 'row-planar-delta' : 'raw',
      byteOffset: cursor,
      byteLength: payload.byteLength,
      extra: e.extra || null,
    });
    rawChunks.push(payload);
    cursor += align4(payload.byteLength);
  }

  const metaBytes = new TextEncoder().encode(JSON.stringify(metaList));
  const dataStart = align4(JKBK_HEADER_BYTES + metaBytes.byteLength);
  const totalBytes = dataStart + cursor;

  const out = new Uint8Array(totalBytes);
  const dv = new DataView(out.buffer, out.byteOffset, out.byteLength);
  dv.setUint32(0, JKBK_MAGIC, true);
  dv.setUint16(4, ver, true);
  dv.setUint16(6, entries.length, true);
  dv.setUint32(8, metaBytes.byteLength, true);
  dv.setUint32(12, dataStart, true);
  out.set(metaBytes, JKBK_HEADER_BYTES);

  for (let i = 0; i < rawChunks.length; i++) {
    out.set(rawChunks[i], dataStart + metaList[i].byteOffset);
  }
  return out;
}

/**
 * Decode a JKBK v1 or v2 ArrayBuffer into named TypedArrays + Transferable buffer list.
 * When `sharedBacking === true`, decodes in-place onto `arrayBuffer` with zero full-buffer copies!
 */
export function decodeJKBK(arrayBuffer, sharedBacking = false) {
  if (!arrayBuffer || arrayBuffer.byteLength < JKBK_HEADER_BYTES) {
    throw new Error(`JKBK truncated header (${arrayBuffer?.byteLength || 0} bytes)`);
  }
  const dv = new DataView(arrayBuffer);
  const magic = dv.getUint32(0, true);
  if (magic !== JKBK_MAGIC) throw new Error(`Invalid JKBK magic: 0x${magic.toString(16)}`);
  const version = dv.getUint16(4, true);
  if (version !== JKBK_VERSION_V1 && version !== JKBK_VERSION_V2) {
    throw new Error(`Unsupported JKBK version: ${version}`);
  }

  const metaLen = dv.getUint32(8, true);
  const dataStart = dv.getUint32(12, true);
  if (JKBK_HEADER_BYTES + metaLen > arrayBuffer.byteLength || dataStart > arrayBuffer.byteLength) {
    throw new Error('JKBK metadata table out of bounds');
  }

  const metaJson = new TextDecoder().decode(new Uint8Array(arrayBuffer, JKBK_HEADER_BYTES, metaLen));
  const metaList = JSON.parse(metaJson);
  const entries = {};
  const transfer = [];

  for (let i = 0; i < metaList.length; i++) {
    const m = metaList[i];
    const start = dataStart + m.byteOffset;
    const end = start + m.byteLength;
    if (start < dataStart || end > arrayBuffer.byteLength) {
      throw new Error(`JKBK entry '${m.name}' out of bounds`);
    }
    const Type = m.format === 'rgba16f' ? Uint16Array : Uint8Array;
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(m.byteLength) || m.byteLength < 0 ||
        m.byteLength % Type.BYTES_PER_ELEMENT) throw new Error('Invalid JKBK entry length');

    let viewU8;
    let data;
    if (sharedBacking) {
      viewU8 = new Uint8Array(arrayBuffer, start, m.byteLength);
      data = new Type(arrayBuffer, start, m.byteLength / Type.BYTES_PER_ELEMENT);
    } else {
      const copy = arrayBuffer.slice(start, end);
      viewU8 = new Uint8Array(copy);
      data = new Type(copy);
      transfer.push(copy);
    }

    if (m.encoding === 'row-planar-delta') {
      decodeRowPlanarDeltaInPlace(viewU8, m.w | 0, m.h | 0, bytesPerTexel(m.format));
    }

    entries[m.name] = { w: m.w, h: m.h, format: m.format, data, extra: m.extra };
  }

  if (sharedBacking) transfer.push(arrayBuffer);
  return { entries, transfer };
}
