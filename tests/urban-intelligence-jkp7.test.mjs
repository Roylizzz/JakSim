import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';

import {
  CIVIC_KIND,
  INFERRED_TYP,
  INFERRED_LU,
  classifyOvertureCategory,
} from '../src/world/buildings/civic-taxonomy.js';
import { ParcelStore } from '../src/world/buildings/parcel-loader.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { getBuildingSiteContext, queryZoneSiteContexts } from '../src/world/arch/site-context.js';

function orientCCW(ring) {
  let a = 0;
  for (let i = 0, n = ring.length; i < n; i++) {
    const p = ring[i], q = ring[(i + 1) % n];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a < 0 ? ring.slice().reverse() : ring;
}

test('1. Overture 2026-11-18 Jakarta enrichment sidecar exists with real places, heights & landuse polygons', () => {
  const enr = JSON.parse(zlib.gunzipSync(fs.readFileSync('public/data/overture-enrichment.json.gz')).toString('utf8'));
  assert.equal(enr.meta.release, '2026-11-18.0');
  assert.ok(enr.meta.placesJoined >= 10000, `expected >= 10000 joined Overture places, got ${enr.meta.placesJoined}`);
  assert.ok(enr.meta.uniqueBuildingsEnriched >= 8000, `expected >= 8000 unique enriched buildings, got ${enr.meta.uniqueBuildingsEnriched}`);
  assert.ok(enr.meta.heightsFilled >= 2000, `expected >= 2000 filled missing heights, got ${enr.meta.heightsFilled}`);
  assert.ok(enr.meta.landusePolys >= 500, `expected >= 500 Overture landuse polygons, got ${enr.meta.landusePolys}`);

  // Verify classifyOvertureCategory deterministic mapping
  assert.equal(classifyOvertureCategory('bank', '', 'Bank BCA KCP Menteng', 'BCA').civicKind, CIVIC_KIND.BANK);
  assert.equal(classifyOvertureCategory('college_university', '', 'Universitas Moestopo', '').civicKind, CIVIC_KIND.KAMPUS);
  assert.equal(classifyOvertureCategory('restaurant', '', 'Warung Kopi', '').typ, INFERRED_TYP.KOMERSIAL);
  assert.equal(classifyOvertureCategory('hotel', '', 'Hotel Jakarta', '').typ, INFERRED_TYP.HOTEL);
});

test('2. Compiled JKP7 parcels.bin.gz fuses Overture 2026 + ownership-index bespoke landmarks with 0 hash collisions', () => {
  const meta = JSON.parse(fs.readFileSync('public/compiled/parcels-meta.json', 'utf8'));
  assert.equal(meta.version, 7);
  assert.equal(meta.parcels.stride, 48);
  assert.equal(meta.parcels.collisions, 0);
  assert.ok(meta.parcels.stringTableEntries < 65534, `unified string table must stay below Uint16 cap (${meta.parcels.stringTableEntries})`);

  const rawBuf = zlib.gunzipSync(fs.readFileSync('public/compiled/parcels.bin.gz'));
  const ab = rawBuf.buffer.slice(rawBuf.byteOffset, rawBuf.byteOffset + rawBuf.byteLength);
  const store = new ParcelStore(ab, meta.parcels.count, meta.parcels.stride);

  const compiledWorld = JSON.parse(zlib.gunzipSync(fs.readFileSync('public/compiled/world.json.gz')));
  const bldgs = compiledWorld.filter(r => r && r.k === 'b' && r.r?.[0]?.length >= 6);
  const rec = {};

  let bespoke = 0, curated = 0, ovPlaces = 0, ovHeights = 0, withPlaceName = 0;
  let unknownTyp = 0, unknownLu = 0;

  for (let i = 0; i < bldgs.length; i++) {
    const ok = store.readInto(bldgs[i].id, rec);
    assert.ok(ok);
    if (rec.isBespokeOwned) bespoke++;
    if (rec.isCuratedIdentity) curated++;
    if (rec.hasOverturePlace) ovPlaces++;
    if (rec.hasOvertureHeight) ovHeights++;
    if (rec.placeName) withPlaceName++;
    if (rec.inferredTyp === INFERRED_TYP.UNKNOWN) unknownTyp++;
    if (rec.inferredLu === INFERRED_LU.UNKNOWN) unknownLu++;
  }

  assert.equal(unknownTyp, 0);
  assert.equal(unknownLu, 0);
  assert.ok(bespoke >= 1400, `expected >= 1400 bespoke-owned buildings in JKP7, got ${bespoke}`);
  assert.ok(curated >= 1400, `expected >= 1400 curated identities in JKP7, got ${curated}`);
  assert.ok(ovPlaces >= 8000, `expected >= 8000 Overture-place enriched buildings in JKP7, got ${ovPlaces}`);
  assert.ok(ovHeights >= 2000, `legacy A/B control must preserve its pre-canonical Overture height bindings for comparison, got ${ovHeights}`);
  assert.ok(withPlaceName >= 9500, `expected >= 9500 buildings carrying real placeName in JKP7, got ${withPlaceName}`);

  // Specific known bespoke landmark proof (JNE HQ Tomang w156926485)
  const jne = store.readInto('w156926485', {});
  assert.equal(jne.isBespokeOwned, true);
  assert.match(jne.placeName, /JNE/i);

  const canonicalMeta = JSON.parse(fs.readFileSync('public/compiled/parcels-meta-canonical.json', 'utf8'));
  assert.equal(canonicalMeta.parcels.overtureHeightsBound, 0, 'canonical parcels must not bind redundant or floor-only Overture heights over OSM provenance');
  assert.ok(canonicalMeta.parcels.overturePlacesBound >= 8000, 'canonical parcels must still bind non-height Overture place context');
});

test('a feature index alone cannot supply a parcel before its store loads', () => {
  const ctx = { BID: new Map([['w504917322', 42]]) };
  assert.equal(getBuildingSiteContext(ctx, 'w504917322'), null);
});

test('3. getBuildingSiteContext & queryZoneSiteContexts unify JKP7 identity, parcel frame, road intelligence & apron claiming', () => {
  const meta = JSON.parse(fs.readFileSync('public/compiled/parcels-meta.json', 'utf8'));
  const rawBuf = zlib.gunzipSync(fs.readFileSync('public/compiled/parcels.bin.gz'));
  const ab = rawBuf.buffer.slice(rawBuf.byteOffset, rawBuf.byteOffset + rawBuf.byteLength);
  const store = new ParcelStore(ab, meta.parcels.count, meta.parcels.stride);

  const rawOsm = JSON.parse(zlib.gunzipSync(fs.readFileSync('public/data/jakpus.json.gz')));
  const Qd = rawOsm[0].q;
  const roads = [];
  const sampleBldgs = [];
  for (let i = 1; i < rawOsm.length; i++) {
    const r = rawOsm[i];
    if (r.k === 'r' && r.p?.length >= 4) {
      const pts = [];
      for (let k = 0; k + 1 < r.p.length; k += 2) pts.push([r.p[k] * Qd, r.p[k + 1] * Qd]);
      roads.push({ id: r.id, c: r.c || '', w: r.w || 4.5, y: r.y || 0, n: r.n || '', pts });
    } else if (r.k === 'b' && r.id === 'w156926485' && r.r?.[0]?.length >= 6) {
      const rg = [];
      for (let k = 0; k + 1 < r.r[0].length; k += 2) rg.push([r.r[0][k] * Qd, r.r[0][k + 1] * Qd]);
      sampleBldgs.push({ r, ring: orientCCW(rg), mh: 0, A: 400, seed: 1, typ: 'kantor' });
    }
  }

  const roadIntel = createRoadCorridorIndex(roads);
  const ctx = {
    PARCEL_STORE: store,
    roadIntel,
    MODB: sampleBldgs,
    BID: new Map([['w156926485', 42]]),
    CUSTOM_STERILE_RECTS: [],
  };

  const sc = getBuildingSiteContext(ctx, 'w156926485');
  assert.ok(sc, 'getBuildingSiteContext must resolve real OSM ID from ctx.MODB');
  assert.equal(sc.identity.isBespokeOwned, true);
  assert.match(sc.identity.placeName, /JNE/i);
  assert.equal(sc.env.district, 'tomang_kemanggisan');
  assert.ok(sc.parcel.frame, 'must attach resolved ParcelFrame');
  assert.ok(sc.road.name.length > 0, 'must resolve real street name');
  assert.equal(typeof sc.road.isRoadClear, 'function');
  assert.equal(typeof sc.road.isSpanRoadClear, 'function');
  assert.ok(sc.env.allowedSidewalkSpecies.length >= 4);

  // claimApron must register sterile rect cleanly when setback exists
  const beforeLen = ctx.CUSTOM_STERILE_RECTS.length;
  const claimed = sc.env.claimApron(0.25, 'test_claim');
  if (sc.parcel.privateSetbackM >= 0.8) {
    assert.equal(claimed, true);
    assert.equal(ctx.CUSTOM_STERILE_RECTS.length, beforeLen + 1);
  }

  const list = queryZoneSiteContexts(ctx, { x0: sc.center[0] - 50, z0: sc.center[1] - 50, x1: sc.center[0] + 50, z1: sc.center[1] + 50 });
  assert.equal(list.length, 1);
  assert.equal(list[0].id, 'w156926485');
});

test('4. scripts/inspect-zone.mjs CLI emits valid structured JSON dossiers for --id and --district', () => {
  const outId = execFileSync('node', ['scripts/inspect-zone.mjs', '--id', 'w156926485', '--json'], { encoding: 'utf8' });
  const parsedId = JSON.parse(outId);
  assert.equal(parsedId.id, 'w156926485');
  assert.equal(parsedId.isBespokeOwned, true);
  assert.ok(parsedId.ownerModules.length >= 1);
  assert.ok(parsedId.road.streetName.length > 0);
  assert.ok(Array.isArray(parsedId.nearbyBuildings));

  const outDist = execFileSync('node', ['scripts/inspect-zone.mjs', '--district', 'kebayoran_elite', '--json', '--limit', '5'], { encoding: 'utf8' });
  const parsedDist = JSON.parse(outDist);
  assert.equal(parsedDist.parcelVersion, 7);
  assert.ok(parsedDist.totalBuildings >= 5000);
  assert.ok(parsedDist.coverage.overturePlacesBound >= 200);
  assert.equal(parsedDist.sampleBuildings.length, 5);
});
