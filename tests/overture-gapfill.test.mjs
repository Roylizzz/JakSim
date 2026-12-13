import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { intersection } from 'polyclip-ts';

import { ParcelStore } from '../src/world/buildings/parcel-loader.js';
import { footprintMatch, filterOvertureGapfill } from '../src/data/osm-loader.js';
import { INFERRED_TYP, INFERRED_LU } from '../src/world/buildings/civic-taxonomy.js';

const fetcherSource = fs.readFileSync('scripts/fetch-overture-gapfill.py', 'utf8');

function pointInRing(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1];
    const xj = ring[j][0], zj = ring[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-12) + xi) inside = !inside;
  }
  return inside;
}

function pointInRingSet(x, z, rings) {
  if (!rings[0] || !pointInRing(x, z, rings[0])) return false;
  for (let i = 1; i < rings.length; i++) if (pointInRing(x, z, rings[i])) return false;
  return true;
}

function ringCentroid(ring) {
  let sx = 0, sz = 0;
  for (const p of ring) { sx += p[0]; sz += p[1]; }
  return [sx / ring.length, sz / ring.length];
}

function unpackRing(flat, qd) {
  const pts = [];
  for (let i = 0; i + 1 < flat.length; i += 2) pts.push([flat[i] * qd, flat[i + 1] * qd]);
  return pts;
}

function ringArea(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return Math.abs(a) * 0.5;
}

function loadGz(path) {
  return JSON.parse(zlib.gunzipSync(fs.readFileSync(path)).toString('utf8'));
}

test('1. Overture gap-fill sidecar carries stable provenance, honest heights, and exact rejection accounting', () => {
  assert.ok(fs.existsSync('public/data/overture-gapfill.json.gz'));
  assert.ok(fs.existsSync('public/data/overture-gapfill-rejections.json.gz'));
  const gf = loadGz('public/data/overture-gapfill.json.gz');
  const audit = loadGz('public/data/overture-gapfill-rejections.json.gz');
  assert.equal(gf.meta.release, '2026-11-18.0');
  assert.equal(gf.meta.prefiltered, 'canonical-quantized-v2');
  assert.match(gf.meta.inputSHA256, /^[0-9a-f]{64}$/);
  assert.ok(Array.isArray(gf.meta.waterwayTunnelIds), 'canonical tunnel waterway ownership metadata must be present');
  assert.ok(gf.buildings.length >= 12000, `expected >= 12000 gap-fill buildings after bbox-axis fix, got ${gf.buildings.length}`);
  assert.equal(gf.buildings.length, gf.meta.added);
  assert.equal(gf.meta.bySource.osm || 0, 0, 'OSM-sourced Overture rows are redundant or stale once canonical PBF is authoritative');

  const qd = gf.meta.q;
  const seenIds = new Set(), seenOvIds = new Set();
  let holes = 0, multiPiece = 0;
  for (const b of gf.buildings) {
    assert.equal(b.k, 'b');
    assert.match(b.id, /^ov_[0-9a-f]{10}$/);
    assert.match(b.ovId, /^[0-9a-f-]{32,36}$/i, `missing stable Overture UUID for ${b.id}`);
    assert.ok(!seenIds.has(b.id), `duplicate runtime id ${b.id}`);
    seenIds.add(b.id);
    if (!seenOvIds.has(b.ovId)) seenOvIds.add(b.ovId); else multiPiece++;
    assert.ok(Array.isArray(b.r) && Array.isArray(b.r[0]) && b.r[0].length >= 6, `missing polygon for ${b.id}`);
    assert.equal(b.r[0].length % 2, 0);
    const outer = unpackRing(b.r[0], qd);
    assert.ok(ringArea(outer) >= 8, `degenerate accepted footprint ${b.id}`);
    for (const hole of b.r.slice(1)) {
      assert.ok(hole.length >= 6 && hole.length % 2 === 0, `invalid hole ring in ${b.id}`);
      holes++;
    }
    assert.ok(Number.isFinite(b.h) && b.h >= 2.5 && b.h <= 500);
    if (b.hs === 0) assert.equal(b.heightSource, 'verified_overture_height');
    if (b.hs === 1) assert.equal(b.heightSource, 'inferred_overture_floors');
    if (b.hs === 2) assert.equal(b.heightSource, 'missing_procedural_estimate');
    if (b.ovSrc === 'gob') assert.ok(Number.isFinite(b.srcConf), `Google Open Buildings row ${b.id} must preserve source confidence`);
  }
  assert.equal(holes, gf.meta.holesOutput);
  assert.equal(multiPiece, gf.meta.multiPieceOutput);

  const rejections = audit.rejections;
  assert.equal(rejections.length + gf.buildings.length - gf.meta.multiPieceOutput, gf.meta.totalOverture,
    'every Overture source row must end in exactly one accepted candidate or one explicit rejection, accounting split multipolygons');
  assert.ok((gf.meta.rejected.existing_osm_source_id || 0) >= 99000, 'canonical OSM ownership evidence regressed');
  assert.ok((gf.meta.rejected.stale_or_nonbuilding_osm_source || 0) >= 1, 'stale OSM-source conflicts must be explicit');
  assert.ok((gf.meta.rejected.bespoke_compound_context || 0) < 100, 'compound bbox axes regressed into broad false exclusion');
  for (const r of rejections) {
    assert.match(r.id, /^ov_[0-9a-f]{10}$/);
    assert.match(r.ovId, /^[0-9a-f-]{32,36}$/i);
    assert.ok(r.reason, 'rejection reason required');
    assert.ok(Number.isFinite(r.x) && Number.isFinite(r.z), `rejected candidate ${r.id} must carry position`);
    if (r.reason !== 'outside_or_clipped_empty') assert.ok(Number.isFinite(r.area), `rejected candidate ${r.id} must carry area`);
    if (/osm_source_id|osm_overlap|road_carriageway|waterway|rail|water_polygon|duplicate|bespoke/.test(r.reason)) {
      assert.ok(r.evidence && typeof r.evidence === 'object', `rejection ${r.id}/${r.reason} lacks machine evidence`);
    }
  }
});

test('2. Gap-fill buildings do not collide with OSM IDs, Monas, hole-aware water polygons, or OSM building centroids', () => {
  const rawOsm = loadGz('public/data/jakpus.json.gz');
  const gf = loadGz('public/data/overture-gapfill.json.gz');
  const qd = rawOsm[0].q;
  const CS = 24;
  const osmIds = new Set();
  const osmBldgGrid = new Map();
  const waterGrid = new Map();
  const park = rawOsm.find(r => r.k === 'a' && r.id === 'w628537709').r.map(f => unpackRing(f, qd));
  const px = park[0].map(p => p[0]), pz = park[0].map(p => p[1]);
  const west = Math.min(...px), east = Math.max(...px), north = Math.min(...pz), south = Math.max(...pz);

  const indexPoly = (grid, item) => {
    for (let gx = Math.floor(item.x0 / CS); gx <= Math.floor(item.x1 / CS); gx++) {
      for (let gz = Math.floor(item.z0 / CS); gz <= Math.floor(item.z1 / CS); gz++) {
        const key = `${gx},${gz}`;
        let arr = grid.get(key);
        if (!arr) grid.set(key, arr = []);
        arr.push(item);
      }
    }
  };

  for (let i = 1; i < rawOsm.length; i++) {
    const r = rawOsm[i];
    if (r.k === 'b' || r.k === 'p') {
      if (r.id) osmIds.add(r.id);
      const flat = r.r?.[0];
      if (!flat || flat.length < 6) continue;
      const ring = unpackRing(flat, qd);
      const xs = ring.map(p => p[0]), zs = ring.map(p => p[1]);
      indexPoly(osmBldgGrid, { id: r.id, h: r.h, mh: r.mh, ring, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) });
    } else if (r.k === 'a' && r.t === 'wa') {
      const rings = (r.r || []).filter(f => f.length >= 6).map(f => unpackRing(f, qd));
      if (!rings.length) continue;
      const pts = rings[0];
      const xs = pts.map(p => p[0]), zs = pts.map(p => p[1]);
      indexPoly(waterGrid, { rings, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) });
    }
  }

  let idCollisions = 0, monasHits = 0, waterHits = 0, severeFootprintOverlaps = 0;
  const overlapSamples = [];
  for (const b of gf.buildings) {
    if (osmIds.has(b.id)) idCollisions++;
    const ring = unpackRing(b.r[0], qd);
    const [cx, cz] = ringCentroid(ring);
    const key = `${Math.floor(cx / CS)},${Math.floor(cz / CS)}`;
    for (const wa of waterGrid.get(key) || []) {
      if (cx >= wa.x0 && cx <= wa.x1 && cz >= wa.z0 && cz <= wa.z1 && pointInRingSet(cx, cz, wa.rings)) { waterHits++; break; }
    }

    const xs = ring.map(p => p[0]), zs = ring.map(p => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    if (x1 > west && x0 < east && z1 > north && z0 < south &&
        intersection(park, b.r.map(f => unpackRing(f, qd))).length) monasHits++;
    const seen = new Set();
    for (let gx = Math.floor(x0 / CS); gx <= Math.floor(x1 / CS); gx++) {
      for (let gz = Math.floor(z0 / CS); gz <= Math.floor(z1 / CS); gz++) {
        for (const ob of osmBldgGrid.get(`${gx},${gz}`) || []) {
          if (seen.has(ob)) continue;
          seen.add(ob);
          if (x1 <= ob.x0 || x0 >= ob.x1 || z1 <= ob.z0 || z0 >= ob.z1) continue;
          const match = footprintMatch(b, { ...ob, r: [ob.ring] });
          if (match && (match.coverage >= 0.5 || match.iou >= 0.4 || match.containment >= 0.9)) {
            severeFootprintOverlaps++;
            if (overlapSamples.length < 5) overlapSamples.push(`${b.id}->${ob.id}`);
            break;
          }
        }
      }
    }
  }

  assert.equal(idCollisions, 0);
  assert.equal(monasHits, 0);
  assert.equal(waterHits, 0, 'centroid inside open water (holes must count as land/islands)');
  assert.equal(severeFootprintOverlaps, 0, `severe hole-aware OSM footprint overlaps: ${overlapSamples.join(', ')}`);
});

test('3. Compiled world, coverage ledger, and JKP7 ParcelStore account for every gap-fill building', () => {
  const meta = JSON.parse(fs.readFileSync('public/compiled/parcels-meta.json', 'utf8'));
  const gf = loadGz('public/data/overture-gapfill.json.gz');
  assert.equal(meta.parcels.collisions, 0);
  assert.ok(meta.parcels.count > 100000);

  const rawBuf = zlib.gunzipSync(fs.readFileSync('public/compiled/parcels.bin.gz'));
  const ab = rawBuf.buffer.slice(rawBuf.byteOffset, rawBuf.byteOffset + rawBuf.byteLength);
  const store = new ParcelStore(ab, meta.parcels.count, meta.parcels.stride);
  const rec = {};
  const world = loadGz('public/compiled/world.json.gz');
  const coverage = loadGz('public/compiled/coverage.json.gz');
  const rejectedRows = coverage.rejected.filter(x => x.k === 'b' && x.reason);
  const rejected = new Set(rejectedRows.map(x => x.id));
  const accepted = world.filter(r => r.k === 'b');
  assert.equal(accepted.length, meta.parcels.count);
  assert.equal(accepted.length + rejected.size, coverage.sourceCount);
  for (const row of rejectedRows) {
    assert.ok(row.evidence && typeof row.evidence === 'object', `compiled rejection ${row.id}/${row.reason} lacks evidence`);
  }
  for (const reason of ['rail', 'road', 'water', 'osmOverlap']) {
    assert.equal(rejectedRows.filter(x => x.id.startsWith('ov_') && x.reason === reason).length, 0,
      `canonical prefiltered artifact must not be re-rejected by divergent legacy ${reason} heuristics`);
  }
  /* bespokeCompound is the curated phantom-suppression list, not a divergent heuristic */
  for (const row of rejectedRows.filter(x => x.id.startsWith('ov_') && x.reason === 'bespokeCompound')) {
    assert.ok(row.evidence?.zone, `curated suppression ${row.id} lacks zone evidence`);
  }
  for (const b of accepted) assert.ok(store.readInto(b.id, rec), b.id);
  for (const id of rejected) assert.ok(!store.readInto(id, rec), `ghost parcel ${id}`);

  let unknownTyp = 0, unknownLu = 0;
  for (const b of gf.buildings) {
    const ok = store.readInto(b.id, rec);
    assert.equal(!!ok, !rejected.has(b.id), b.id);
    if (!ok) continue;
    if (rec.inferredTyp === INFERRED_TYP.UNKNOWN) unknownTyp++;
    if (rec.inferredLu === INFERRED_LU.UNKNOWN) unknownLu++;
  }
  assert.equal(unknownTyp, 0);
  assert.equal(unknownLu, 0);
});

test('intersection respects courtyards, vertically separated volumes, shared walls and crossing strips', () => {
  const box = (x, y, w, h) => [x,y,x+w,y,x+w,y+h,x,y+h];
  const host = { id: 'host', r: [box(0,0,100,100), box(10,10,80,80)], h: 10 };
  const inside = { id: 'in', r: [box(25,25,20,20)], h: 4 };
  assert.equal(footprintMatch(inside, host), null);
  assert.equal(footprintMatch({ ...host, mh: 10, h: 20 }, host), null);
  assert.equal(footprintMatch({ r: [box(100,0,10,10)] }, host), null);
  const strip = { id: 'strip', r: [box(0,0,120,10)] };
  const crossing = { id: 'cross', r: [box(96,-5,10,20)] };
  assert.equal(footprintMatch(crossing, strip).coverage, 0.5);
  const result = filterOvertureGapfill([inside, crossing], { b: [host, strip], a: [], l: [], w: [], r: [] }, 1);
  assert.deepEqual(result.kept, [inside]);
  assert.equal(result.dropped.osmOverlap, 1);
});


test('narrow gap-fill strips are rejected as imagery-verified detection artifacts with spatial evidence', () => {
  const box = (x, y, w, h) => [x,y,x+w,y,x+w,y+h,x,y+h];
  const host = { id: 'host', r: [box(0,0,20,20)], h: 6 };
  const attached = { id: 'ov_attach000', r: [box(21,4,2.5,12)], h: 4 };
  const isolated = { id: 'ov_isolated0', r: [box(35,4,2.5,12)], h: 4 };
  const tiny = { id: 'ov_tiny00000', r: [box(50,4,1.8,12)], h: 4 };
  const result = filterOvertureGapfill([attached, isolated, tiny], { b: [host], p: [], a: [], l: [], w: [], r: [] }, 1);
  assert.deepEqual(result.kept, []);
  assert.equal(result.dropped.sliver, 3);
});

test('canonical blockers use OSM min_level vertical semantics', () => {
  assert.match(fetcherSource, /level_count <= float\(min_level\)/, 'gap-fill blockers must distinguish valid min_level semantics from contradictory tags');
  assert.match(fetcherSource, /inferred_top = \(min_h \+ level_count \* 3\.5\) if conflict else \(level_count \* 3\.5\)/, 'gap-fill blocker repair must be explicit');
});

test('water polygon holes remain land and tunnel waterways do not suppress gap-fill buildings', () => {
  const box = (x, y, w, h) => [x,y,x+w,y,x+w,y+h,x,y+h];
  const pond = { t: 'wa', r: [box(0,0,100,100), box(40,40,20,20)] };
  const islandHouse = { id: 'ov_island000', r: [box(45,45,5,5)], h: 4 };
  const waterHouse = { id: 'ov_water0000', r: [box(5,5,5,5)], h: 4 };
  const first = filterOvertureGapfill([islandHouse, waterHouse], { b: [], p: [], a: [pond], l: [], w: [], r: [] }, 1);
  assert.deepEqual(first.kept.map(x => x.id), ['ov_island000']);
  assert.equal(first.dropped.water, 1);

  const tunnelRiver = { id: 'wTunnel', p: [0,0,100,0], w: 10 };
  const overTunnel = { id: 'ov_tunnel000', r: [box(48,-2,5,5)], h: 4 };
  const openResult = filterOvertureGapfill([overTunnel], { b: [], p: [], a: [], l: [], w: [tunnelRiver], r: [] }, 1);
  assert.equal(openResult.dropped.water, 1);
  const tunnelResult = filterOvertureGapfill([overTunnel], { b: [], p: [], a: [], l: [], w: [tunnelRiver], r: [] }, 1, () => {}, { waterwayTunnelIds: ['wTunnel'] });
  assert.deepEqual(tunnelResult.kept.map(x => x.id), ['ov_tunnel000']);
});
