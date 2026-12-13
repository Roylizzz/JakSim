#!/usr/bin/env node
/**
 * Fuse immutable OSM-PBF expansion geometry into the curated JakSim extract.
 * OSM-PBF owns expansion x >= 1185 m; existing curated data owns x < 1185 m.
 */
import fs from 'node:fs';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { intersection } from 'martinez-polygon-clipping';

const SOURCE = 'public/data/jakpus.json.gz';
const CANON = 'public/data/osm-fusion.json.gz';
const OUT = 'public/data/jakpus-expanded.json.gz';
const COVERAGE = '.dev/expansion-coverage.json';
if (!fs.existsSync(CANON)) execFileSync('uv', ['run', '--with', 'osmium', 'python', 'scripts/fuse-osm-pbf.py'], { stdio: 'inherit' });

const rd = f => JSON.parse(zlib.gunzipSync(fs.readFileSync(f)));
const old = rd(SOURCE), canon = rd(CANON);
const META = JSON.parse(JSON.stringify(old[0]));
META.slab = [-4450, -1985, 2520, 7150];
META.ts = new Date().toISOString().replace(/\.\d+Z$/, '.000Z');
META.src = 'OpenStreetMap contributors, ODbL; curated JakSim core x<1185 + canonical osmium/PBF fusion pilot x>=1185.';
const QD = META.q;

const area = ring => ring.reduce((s, p, i) => { const q = ring[(i + 1) % ring.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
const qpts = flat => Array.from({ length: flat.length / 2 }, (_, i) => [flat[i * 2], flat[i * 2 + 1]]);
const meters = ring => ring.map(([x, z]) => [x * QD, z * QD]);
const flatten = rings => rings.map(r => r.flatMap(([x, z]) => [Math.round(x / QD), Math.round(z / QD)]));
const CLIP = [[[1185, 1260], [2520, 1260], [2520, 5040], [1185, 5040], [1185, 1260]]];

function clipRing(flatQ) {
  const pts = qpts(flatQ);
  if (!pts.length) return [];
  const closed = pts.concat([pts[0]]);
  const out = intersection([closed], CLIP) || [];
  return out.map(poly => Array.isArray(poly[0][0]) ? poly[0] : poly).filter(poly => poly.length >= 4);
}

function cleanCut(x) {
  const clipped = clipRing(x[0]);
  if (!clipped.length) return null;
  const valid = clipped.filter(poly => Math.abs(area(meters(poly.slice(0, -1)))) >= 3.5);
  if (!valid.length) return null;
  return [valid.reduce((a, b) => Math.abs(area(meters(b))) > Math.abs(area(meters(a))) ? b : a, valid[0]).slice(0, -1), ...x.slice(1).map(qpts)];
}

function classify(r) {
  const bt = r.tags.building || 'yes';
  const lv = r.attrs.levels;
  const A = r.attrs.area;
  const h = r.attrs.height || (lv ? lv * 3.8 : bt.match(/commercial|mall|retail/) ? 20 : bt.match(/office|hotel|apartments/) && A > 800 ? 36 : bt.match(/stadium|sports/) ? 16 : bt.match(/school|university|college|hospital|government|public/) ? 12 : bt.match(/roof|canopy|shelter|kiosk|hut|garage|shed/) ? 4 : bt.match(/train_station|transportation/) ? 11 : A > 2200 ? 16 : A > 700 ? 11.5 : A > 260 ? 8 : A > 80 ? 5.5 : 4.2);
  return {
    h: +Math.min(380, h).toFixed(1), mh: +(r.attrs.minHeight || 0).toFixed(1), hs: r.attrs.height ? 2 : lv ? 1 : 0,
    rf: h <= 10.5 && A < 480 ? 1 : 0, st: h <= 10.5 && A < 480 ? 6 : bt.match(/cinema|school|hospital|government|embassy|church|mosque/) ? 3 : 1,
    fl: bt.match(/office|commercial|hotel|mall|retail|hospital/) ? 3.8 : 3.2,
    t: bt === 'yes' ? (r.tags.amenity || r.tags.shop || r.tags.tourism || r.tags.office || undefined) : bt,
  };
}

const records = [];
const rejection = [];
const anchors = {};
for (const r of canon.records.filter(x => x.zone === 'pilot' && x.kind === 'building')) {
  const cut = r.rings.map(cleanCut).filter(Boolean);
  if (!cut.length) { rejection.push({ id: r.id, reason: 'outside-east' }); continue; }
  const cs = classify(r);
  records.push({ k: r.part ? 'p' : 'b', r: flatten(cut), id: r.id, ...cs, ...(r.tags.name ? { n: r.tags.name } : {}), prov: 'osm', cf: r.prov.confidence, srcv: r.version });
  if (r.part) rejection.push({ id: r.id, reason: 'part-needs-owner-binding', evidence: 'building:part parent ownership must resolve before rendering' });
  if (r.tags.name) anchors[r.tags.name] = r.id;
}
console.log('[fusion-expansion] candidate', records.length, 'reject', rejection.length);

for (const row of old) records.push(row);
records[0] = META;
if (records.filter(r => r.id === 'w176433009').length !== 1 || records.filter(r => r.id === 'w208651820').length !== 1) {
  throw new Error('Pilot anchor identity missing or duplicated');
}

const seam = { roadEnds: 0, railEnds: 0, waterEnds: 0, buildingsCrossing: 0 };
for (const r of records) {
  const arr = r.p || r.r?.[0];
  if (!arr) continue;
  for (let i = 0; i < arr.length; i += 2) {
    const x = arr[i] * QD;
    if (Math.abs(x - 1185) <= 12) {
      if (r.k === 'r') seam.roadEnds++;
      if (r.k === 'l') seam.railEnds++;
      if (r.k === 'w') seam.waterEnds++;
      if (r.k === 'b') seam.buildingsCrossing++;
    }
  }
}
fs.writeFileSync(OUT, zlib.gzipSync(JSON.stringify(records)));
fs.writeFileSync(COVERAGE, JSON.stringify({ seam, rejection, anchors, pilotOsmpbf: canon.records.filter(r => r.zone === 'pilot').length, pilotBuildings: canon.records.filter(r => r.zone === 'pilot' && r.kind === 'building').length, outputRecords: records.length }, null, 2));
console.log(JSON.stringify({ outputBytes: fs.statSync(OUT).size, ...seam, anchors }));
