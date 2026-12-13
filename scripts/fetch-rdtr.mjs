#!/usr/bin/env node
// Snapshot of the DKI Jakarta RDTR operational zoning layer (planning intent, not built use).
// Network only here; compile-parcels reads the frozen snapshot so builds stay deterministic.
import fs from 'node:fs';
import zlib from 'node:zlib';
import crypto from 'node:crypto';

const SERVICE = 'https://tataruang.jakarta.go.id/server/rest/services/peta_operasional/Peta_Ops_V2_View/FeatureServer/3';
const OUT = 'data/rdtr/rdtr-zoning.json.gz';
const FIELDS = ['OBJECTID', 'SUB_ZONA', 'ZONA', 'KDB', 'KLB', 'KB', 'KDH', 'ID_SUBBLOK', 'LAST_EDITED_DATE'];
const PAGE = 500;
const MARGIN_DEG = 0.002;

function worldBbox() {
  let lon0 = Infinity, lon1 = -Infinity, lat0 = Infinity, lat1 = -Infinity;
  for (const file of ['public/data/jakpus.json.gz', 'public/data/jakpus-canonical.json.gz']) {
    if (!fs.existsSync(file)) continue;
    const rows = JSON.parse(zlib.gunzipSync(fs.readFileSync(file)));
    const [LON0, LAT0, KX, KZ] = rows[0].o;
    const Qd = rows[0].q;
    for (const r of rows) {
      if (r.k !== 'b' || !r.r?.[0]) continue;
      const f = r.r[0];
      for (let i = 0; i < f.length; i += 2) {
        const lon = (f[i] * Qd) / KX + LON0;
        const lat = -(f[i + 1] * Qd) / KZ + LAT0;
        if (lon < lon0) lon0 = lon; if (lon > lon1) lon1 = lon;
        if (lat < lat0) lat0 = lat; if (lat > lat1) lat1 = lat;
      }
    }
  }
  if (!Number.isFinite(lon0)) throw new Error('No world data to derive bbox');
  return [lon0 - MARGIN_DEG, lat0 - MARGIN_DEG, lon1 + MARGIN_DEG, lat1 + MARGIN_DEG].map(v => +v.toFixed(5));
}

async function query(params) {
  const body = new URLSearchParams({ f: 'json', ...params });
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const res = await fetch(`${SERVICE}/query`, { method: 'POST', body, signal: AbortSignal.timeout(90_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (json.error) throw new Error(`${json.error.code} ${json.error.message}`);
      return json;
    } catch (err) {
      if (attempt === 4) throw err;
      await new Promise(r => setTimeout(r, 1500 * attempt));
    }
  }
}

const num = v => (v === null || v === undefined || v === '' || !Number.isFinite(+v)) ? null : +v;

const bbox = worldBbox();
const spatial = {
  where: 'SUB_ZONA IS NOT NULL',
  geometry: bbox.join(','),
  geometryType: 'esriGeometryEnvelope',
  inSR: '4326',
  spatialRel: 'esriSpatialRelIntersects',
};
const { objectIds } = await query({ ...spatial, returnIdsOnly: 'true' });
const allIds = [...new Set(objectIds || [])].sort((x, y) => x - y);
const count = allIds.length;
console.log(`[fetch-rdtr] bbox=${bbox.join(',')} expected=${count}`);

const features = [];
const skipped = { noGeometry: 0, blankSubzona: 0 };
for (let i = 0; i < count; i += PAGE) {
  const batch = allIds.slice(i, i + PAGE);
  const page = await query({
    objectIds: batch.join(','),
    outFields: FIELDS.join(','),
    returnGeometry: 'true',
    outSR: '4326',
    geometryPrecision: '6',
    maxAllowableOffset: '0.000004',
  });
  const got = page.features || [];
  if (got.length !== batch.length) throw new Error(`Batch at ${i}: asked ${batch.length}, got ${got.length}`);
  for (const f of got) {
    const a = f.attributes;
    const rings = f.geometry?.rings;
    if (!rings?.length) { skipped.noGeometry++; continue; }
    if (!String(a.SUB_ZONA || '').trim()) { skipped.blankSubzona++; continue; }
    features.push({
      id: a.OBJECTID,
      z: String(a.SUB_ZONA).trim(),
      kb: num(a.KB), kdb: num(a.KDB), klb: num(a.KLB), kdh: num(a.KDH),
      sb: a.ID_SUBBLOK || null,
      ed: a.LAST_EDITED_DATE || null,
      r: rings,
    });
  }
  process.stdout.write(`\r[fetch-rdtr] ${Math.min(i + PAGE, count)}/${count}`);
}
process.stdout.write('\n');

const ids = new Set(features.map(f => f.id));
if (ids.size !== features.length) throw new Error('Duplicate OBJECTID across pages');
const nSkipped = skipped.noGeometry + skipped.blankSubzona;
if (features.length + nSkipped !== count) throw new Error(`Unaccounted rows: kept ${features.length} + skipped ${nSkipped} != service ${count}`);

features.sort((a, b) => a.id - b.id);
const payload = { meta: { service: SERVICE, fetchedAt: new Date().toISOString(), bbox, count, kept: features.length, skipped, crs: 'EPSG:4326', generalizeDeg: 0.000004, kind: 'planning-intent', note: 'RDTR operational zoning. A prior for land use and residential class, not proof of built use. License not stated by the service.' }, features };
payload.meta.sha256 = crypto.createHash('sha256').update(JSON.stringify(features)).digest('hex');
fs.mkdirSync('data/rdtr', { recursive: true });
fs.writeFileSync(OUT, zlib.gzipSync(JSON.stringify(payload), { level: 9 }));
console.log(`[fetch-rdtr] ${OUT}: ${features.length} polygons, ${(fs.statSync(OUT).size / 1048576).toFixed(2)} MB gz, skipped ${JSON.stringify(skipped)}`);
