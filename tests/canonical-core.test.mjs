import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import crypto from 'node:crypto';

import { ParcelStore } from '../src/world/buildings/parcel-loader.js';

function loadGz(path) {
  return JSON.parse(zlib.gunzipSync(fs.readFileSync(path)).toString('utf8'));
}

function countRows(rows) {
  const out = new Map();
  for (const row of rows) if (row && typeof row === 'object' && row.k) out.set(row.k, (out.get(row.k) || 0) + 1);
  return out;
}

test('canonical compact core preserves topology ownership, provenance, tunnels, platforms, and deterministic ecological fill', () => {
  const fusion = loadGz('public/data/osm-fusion.json.gz');
  const canonical = loadGz('public/data/jakpus-canonical.json.gz');
  const audit = loadGz('public/data/jakpus-canonical-migration.json.gz');

  assert.equal(canonical[0].schema, 'jaksim-compact-canonical-v2');
  assert.equal(audit.meta.migration, 'canonical-core-v2');
  assert.match(audit.meta.inputSHA256, /^[0-9a-f]{64}$/);
  assert.ok(fusion.records.length > 150000);
  assert.ok(fusion.rejections.length >= 50, 'unsupported source classes must be explicit, not silently dropped');
  for (const rejection of fusion.rejections) {
    assert.ok(rejection.id && rejection.kind && rejection.reason, JSON.stringify(rejection));
    assert.ok(rejection.evidence && typeof rejection.evidence === 'object', `missing extraction evidence for ${rejection.id}`);
  }

  const rows = canonical.slice(1).filter(r => r && typeof r === 'object');
  const ids = new Set();
  for (const row of rows) {
    if (!row.id || !['b', 'p', 'r', 'l', 'w', 'a'].includes(row.k)) continue;
    assert.ok(!ids.has(row.id), `duplicate canonical output id ${row.id}`);
    ids.add(row.id);
  }

  const buildingLike = rows.filter(r => (r.k === 'b' || r.k === 'p') && r.id);
  const buildingIds = new Set(buildingLike.map(r => r.id));
  let orphanParts = 0;
  for (const row of buildingLike) {
    assert.ok(row.heightSource, `${row.k}/${row.id} lacks explicit heightSource`);
    if (row.k !== 'p' || !row.pid) {
      if (row.k === 'p') orphanParts++;
      continue;
    }
    assert.notEqual(row.pid, row.id, `self-referential part ${row.id}`);
    assert.ok(buildingIds.has(row.pid), `dangling part ownership ${row.id}->${row.pid}`);
  }
  const orphanWarnings = audit.warnings.filter(x => x.reason === 'orphan_part_retained').length;
  assert.equal(orphanParts, orphanWarnings);
  assert.equal(audit.holeLosses.length, 0, 'canonical holes were lost during compact compilation');

  const counts = countRows(rows);
  assert.ok((counts.get('b') || 0) > 100000);
  assert.ok((counts.get('p') || 0) >= 237);
  assert.ok(rows.reduce((n, r) => n + (r.k === 'b' ? Math.max(0, (r.r?.length || 0) - 1) : 0), 0) > 60, 'building courtyard holes missing');
  assert.ok(rows.reduce((n, r) => n + (r.k === 'a' ? Math.max(0, (r.r?.length || 0) - 1) : 0), 0) > 30, 'area holes missing');

  const railTunnelRows = rows.filter(r => r.k === 'l' && r.tn);
  assert.ok(railTunnelRows.length >= 10, 'rail tunnels must remain typed instead of becoming ghost viaducts');
  for (const row of railTunnelRows) assert.ok((row.y || 0) < 0, `rail tunnel ${row.id} has non-negative elevation`);
  const passages = rows.filter(r => r.k === 'r' && r.psg);
  assert.ok(passages.length >= 30, 'building passages must remain in the network');
  for (const row of passages) assert.equal(row.y ?? 0, 0, `building passage ${row.id} incorrectly became underground`);

  for (const row of buildingLike) {
    if (row.mh != null && row.h != null) assert.ok(row.h > row.mh, `${row.id} has an inverted vertical interval ${row.mh}..${row.h}`);
  }
  const cosmoPart = rows.find(r => r.id === 'w849812091');
  assert.equal(cosmoPart?.mh, 38.5);
  assert.equal(cosmoPart?.h, 49.0, 'contradictory levels <= min_level tags need explicit repair instead of an inverted interval');
  assert.equal(cosmoPart?.heightSource, 'inferred_osm_levels_minlevel_conflict_repaired');
  const skyBridge = rows.find(r => r.id === 'w168526553');
  assert.equal(skyBridge?.mh, 7.0);
  assert.equal(skyBridge?.h, 17.5, 'valid OSM building:levels already include skipped lower levels');
  const autograph = rows.find(r => r.id === 'w851599141');
  assert.equal(autograph?.h, 383.0, 'Autograph Tower exact OSM height must survive the sanity range');
  assert.equal(autograph?.heightSource, 'exact_osm_height');
  assert.equal(autograph?.hs, 0, 'exact measured heights must use the runtime-compatible hs=0 bucket');
  assert.equal(cosmoPart?.hs, 1, 'levels-derived heights must use the runtime-compatible hs=1 bucket');
  const heuristic = rows.find(r => (r.k === 'b' || r.k === 'p') && r.heightSource === 'heuristic_type_area_estimate');
  assert.equal(heuristic?.hs, 2, 'procedural fallback heights must not masquerade as measured hs=0 rows');

  for (const id of ['w1193274377', 'w1193274378', 'w1193274379']) {
    const part = rows.find(r => r.id === id);
    assert.equal(part?.k, 'p', `${id} must remain available as canonical source geometry`);
    assert.equal(part?.pid, 'w483595343', `${id} must attach to the US Embassy outline`);
  }
  const civicSource = fs.readFileSync('src/world/landmarks/merdeka-selatan-civic.js', 'utf8');
  assert.match(civicSource, /embassyPartRing\('w1193274377'/, 'US Embassy bespoke massing must consume live canonical part rings');

  const curatedPartIds = ['w1039442041', 'w1244589746', 'w1244589747', 'w1244589748', 'w660496969', 'w660496972', 'w849812056', 'w849812057', 'w849812058', 'w849812135'];
  for (const id of curatedPartIds) {
    assert.equal(rows.find(r => r.id === id)?.k, 'p', `${id} must remain a canonical building part`);
  }
  const getBSource = fs.readFileSync('src/world/landmarks/banteng-wave1.js', 'utf8');
  const buildingSource = fs.readFileSync('src/world/buildings/osm-buildings.js', 'utf8');
  const partLoopSource = fs.readFileSync('src/world/landmarks/monas-hi-plazas.js', 'utf8');
  assert.match(getBSource, /_recPById/, 'landmark getB cannot resolve canonical building parts');
  assert.match(buildingSource, /for \(const r of REC\.p\)[\s\S]{0,500}inferCuratedProvenance/, 'curated part metadata is not applied to REC.p');
  assert.match(partLoopSource, /p\.lm\?\.kind === 'own'/, 'generic part renderer can double-render bespoke-owned canonical parts');
  assert.match(partLoopSource, /SPATIAL_REGIONS/, 'generic part renderer must be aware of lazy regional landmark ownership');
  assert.match(partLoopSource, /flushDeferredBuildingParts/, 'deferred canonical parts need an explicit post-region flush path');
  assert.match(partLoopSource, /explicitlyConsumedAtBoot/, 'boot-time explicit part consumption must not remain pending behind lazy regions');
  assert.match(partLoopSource, /ctx\.state\._genericPartBuildingMat/, 'deferred part batches must not compile a fresh building material per region');
  assert.match(partLoopSource, /globalThis\.__genericPartStreaming = streamAudit/, 'deferred part lifecycle is not observable');
  assert.match(partLoopSource, /emittedIds/, 'part streaming ledger lacks concrete emitted IDs');
  assert.match(partLoopSource, /skippedExplicitIds/, 'part streaming ledger lacks concrete explicit-consumption IDs');
  assert.match(partLoopSource, /LMSKIP\.add\(p\.id\)/, 'Monas/Istiqlal hero parts are consumed without explicit registration');
  assert.doesNotMatch(partLoopSource, /hasCoveringDrawnB/, 'geometric parent coverage must not silently suppress unclaimed source parts');
  assert.doesNotMatch(partLoopSource, /p\._bespokeParentOwned\) continue/, 'parent own:true alone must not silently suppress source building parts');
  assert.match(buildingSource, /__bespokeParentOwnedParts/, 'parent-owned part overlap risk is not observable');
  assert.match(buildingSource, /curatedHeightSource = hs =>/, 'regex landmark overrides do not rewrite height provenance');
  assert.match(buildingSource, /Menara Mahkamah Agung RI'; r\.h = 52; r\.hs = 2; r\.heightSource = 'curated_levels_estimate'/, 'Menara Mahkamah Agung estimate must not inherit OSM height provenance');
  assert.match(buildingSource, /Hotel Indonesia Kempinski'\) \{ r\.h = 52; r\.hs = 3; r\.heightSource = 'curated_bespoke_override'/, 'Hotel Indonesia sourced override must be explicit before extrusion');
  assert.match(buildingSource, /procedural_roof_canopy_repair/, 'procedural roof height repairs must not masquerade as measured OSM heights');
  const mainSource = fs.readFileSync('src/main.js', 'utf8');
  assert.match(mainSource, /flushDeferredBuildingParts\?\.\(regionId\)/, 'world streamer does not flush deferred parts after regional ownership registration');
  assert.match(mainSource, /__failDeferredBuildingPartRegion/, 'deferred-part failure fallback is not externally exercisable');
  const sudirmanSource = fs.readFileSync('src/world/landmarks/sudirman-kuningan-gatsu.js', 'utf8');
  for (const id of ['w850317450', 'w850317451', 'w850317452', 'w125114664', 'w1337989634', 'w119918076']) {
    assert.ok(sudirmanSource.includes(`'${id}'`), `${id} is represented by a bespoke parent assembly but lacks explicit consumption evidence`);
  }
  assert.ok(fs.readFileSync('src/world/landmarks/semanggi-quadrant.js', 'utf8').includes("'w482128634'"), 'Menara Mulia part lacks explicit consumption evidence');

  const thamrinSource = fs.readFileSync('src/world/landmarks/thamrin-precinct-detail.js', 'utf8');
  assert.match(thamrinSource, /LMSKIP\?\.add\('w1244102880'\)/, 'JB Tower bespoke massing does not explicitly consume its canonical tower part');
  assert.match(thamrinSource, /h: 126\.0, hs: 1, heightSource: 'curated_levels_estimate'/, 'JB Tower height must remain an explicit levels-derived estimate, not a fake exact override');
  assert.doesNotMatch(thamrinSource, /h: 98\.0/, 'unsupported 98 m JB Tower screenshot estimate regressed');
  assert.match(fs.readFileSync('src/world/landmarks/mega-kuningan.js', 'utf8'), /ctx\.LMSKIP\?\.add\(id\)/, 'Ritz-Carlton tower parts are consumed through partRing without explicit registration');
  assert.match(buildingSource, /inferCuratedProvenance/, 'curated provenance must use honest evidence-based defaults');
  assert.match(buildingSource, /cur\.hs !== undefined \|\| cur\.heightSource/, 'explicit per-entry provenance must win over inferred defaults');
  assert.match(buildingSource, /n \* 3\.5 - h\) <= 2\.0\) return \{ hs: 1, heightSource: 'curated_levels_estimate' \}/, 'floor-count-derived curated heights must classify as levels estimates, not override certainty');
  assert.match(buildingSource, /return \{ hs: 2, heightSource: 'curated_bespoke_estimate' \}/, 'unsourced curated heights must never claim override provenance');

  const barriers = rows.find(r => r.k === 'bar')?.d || [];
  assert.ok(barriers.length >= 180);
  for (const barrier of barriers) assert.ok(!Number.isFinite(barrier.h) || barrier.h <= 8, `barrier ${barrier.id} kept absurd height ${barrier.h}`);

  const platforms = rows.find(r => r.k === 'platform')?.d || [];
  const corePlatformLines = fusion.records.filter(r => r.kind === 'platformLine' && r.zoneFlags?.core).length;
  assert.equal(platforms.length, corePlatformLines, 'core open railway platform lines missing from compact canonical output');
  for (const platform of platforms) {
    assert.ok(platform.p.length >= 4 && platform.w >= 1.5, `invalid platform line ${platform.id}`);
  }

  const trees = rows.find(r => r.k === 'trees')?.d || [];
  const src = new Map();
  for (let i = 0; i < trees.length; i += 4) src.set(trees[i + 3], (src.get(trees[i + 3]) || 0) + 1);
  assert.equal(src.get(2), audit.meta.treeFill.accepted, 'tree fill count diverges from overlap-aware audit ledger');
  assert.equal((src.get(0) || 0) + (src.get(1) || 0), rows.find(r => r.k === 'treeMeta')?.d.length);
  assert.ok((src.get(2) || 0) < 8000, 'ecological fill regressed into overlapping park/forest over-seeding');
  assert.ok(audit.meta.treeFill.surfaceCounts.w628537709 < 500, 'Taman Monas nested park polygons are still being double-seeded');
});

test('canonical compiled world, coverage ledger, parcels, bakes, and gap-fill hash form one accountable chain', () => {
  for (const file of [
    'public/compiled/world-canonical.json.gz',
    'public/compiled/coverage-canonical.json.gz',
    'public/compiled/parcels-canonical.bin.gz',
    'public/compiled/parcels-meta-canonical.json',
    'public/compiled/manifest-canonical.json',
    'public/compiled/core-bakes-canonical.bin.gz',
    'public/compiled/surf-height-canonical.bin.gz',
  ]) assert.ok(fs.existsSync(file), `${file} missing; run canonical compile chain`);

  const compact = loadGz('public/data/jakpus-canonical.json.gz');
  const world = loadGz('public/compiled/world-canonical.json.gz');
  const coverage = loadGz('public/compiled/coverage-canonical.json.gz');
  const gf = loadGz('public/data/overture-gapfill.json.gz');
  const gfAudit = loadGz('public/data/overture-gapfill-rejections.json.gz');
  const meta = JSON.parse(fs.readFileSync('public/compiled/parcels-meta-canonical.json', 'utf8'));
  const manifest = JSON.parse(fs.readFileSync('public/compiled/manifest-canonical.json', 'utf8'));

  const fileHash = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  const canonicalHash = fileHash('public/data/osm-fusion.json.gz');
  const fetcherHash = fileHash('scripts/fetch-overture-gapfill.py');
  const inputHash = crypto.createHash('sha256');
  inputHash.update(canonicalHash);
  inputHash.update(fetcherHash);
  inputHash.update(gf.meta.release);
  assert.equal(gf.meta.inputSHA256, inputHash.digest('hex'), 'gap-fill artifact was generated against a stale canonical extraction or fetcher');
  assert.equal(gf.meta.inputFingerprintSHA256, gf.meta.inputSHA256);
  assert.equal(gf.meta.canonicalSHA256, canonicalHash, 'gap-fill canonical input hash must be independently auditable');
  assert.equal(gf.meta.fetcherSHA256, fetcherHash, 'gap-fill fetcher implementation hash must be independently auditable');
  assert.equal(gf.meta.prefiltered, 'canonical-quantized-v2');
  assert.equal(
    gf.meta.added,
    gf.meta.accounting.acceptedCandidatesBeforeContext - gf.meta.accounting.postAcceptanceRejections + gf.meta.accounting.multiPieceOutput,
    'gap-fill accepted-candidate-to-row accounting formula is broken',
  );

  const accepted = world.filter(r => r.k === 'b');
  const rejectedBuildings = coverage.rejected.filter(r => r.k === 'b');
  assert.equal(accepted.length, meta.parcels.count);
  assert.equal(accepted.length + rejectedBuildings.length, coverage.sourceCount);
  for (const [kind, acct] of Object.entries(coverage.entityAccounting || {})) {
    assert.equal(acct.retained + acct.rejected, acct.source, `${kind} source rows escaped accounting`);
    assert.equal(acct.accepted, acct.retained + acct.generated, `${kind} output rows escaped accounting`);
  }
  assert.deepEqual(coverage.entityAccounting?.a?.generatedIds, ['monas_pelataran_ring', 'monas_west_arm']);
  assert.equal(meta.parcels.collisions, 0);
  for (const reason of ['rail', 'road', 'water', 'osmOverlap']) {
    assert.equal(rejectedBuildings.filter(x => x.id?.startsWith('ov_') && x.reason === reason).length, 0,
      `canonical prefiltered artifact was re-rejected by divergent runtime ${reason} logic`);
  }
  /* bespokeCompound is not a heuristic: it is the curated phantom-suppression list (BESPOKE_COMPOUND_EXCL),
     applied consistently at compile time and runtime through the same fuseRecords path */
  for (const row of rejectedBuildings.filter(x => x.id?.startsWith('ov_') && x.reason === 'bespokeCompound')) {
    assert.ok(row.evidence?.zone, `curated suppression ${row.id} lacks zone evidence`);
  }
  assert.equal(rejectedBuildings.filter(x => x.reason === 'sliver').length, 0, 'narrow-strip artifacts must be rejected upstream, not rediscovered by runtime');
  const rejectedOvCount = rejectedBuildings.filter(x => x.id?.startsWith('ov_')).length;
  assert.equal(world[0].gapfill.count + rejectedOvCount, gf.buildings.length, 'accepted + ledgered rejections must account for every gap-fill source row');
  const upstreamSlivers = gfAudit.rejections.filter(x => x.reason === 'sliver');
  assert.ok(upstreamSlivers.length > 0, 'expected explicit upstream sliver rejection ledger');
  for (const row of upstreamSlivers) {
    assert.ok(Number.isFinite(row.x) && Number.isFinite(row.z), `sliver ${row.id} lacks centroid evidence`);
    assert.ok(Array.isArray(row.evidence?.ring) && row.evidence.ring.length >= 6, `sliver ${row.id} lacks polygon evidence`);
    assert.ok(Number.isFinite(row.evidence?.effectiveWidth), `sliver ${row.id} lacks width evidence`);
  }

  const canonicalWaterTunnels = compact.filter(r => r.k === 'w' && r.tn).length;
  for (const id of ['w1193274377', 'w1193274378', 'w1193274379']) {
    assert.ok(!coverage.rejected.some(r => r.id === id), `${id} must not be blanket-dropped from canonical input`);
  }
  const suppressedWaterTunnels = coverage.rejected.filter(r => r.k === 'w' && r.reason === 'curated:w' && r.evidence?.tunnel).length;
  assert.equal(suppressedWaterTunnels, canonicalWaterTunnels, 'tunnel waterways must be suppressed explicitly and exactly once');
  assert.equal(world.filter(r => r.k === 'w' && r.tn).length, 0, 'underground waterways leaked into visible compiled world');

  assert.ok(world.find(r => r.k === 'platform')?.d.length >= 8, 'compiled world lost open platform lines');
  assert.equal(world.find(r => r.k === 'trees')?.d.length, compact.find(r => r.k === 'trees')?.d.length);
  assert.ok(world.reduce((n, r) => n + (r.k === 'b' ? Math.max(0, (r.r?.length || 0) - 1) : 0), 0) > 60, 'compiled world lost building holes');
  assert.ok(manifest.cityBakes?.maps?.terrainDem && manifest.cityBakes.maps.lu && manifest.cityBakes.maps.height, 'canonical city bake manifest incomplete');

  const rawBuf = zlib.gunzipSync(fs.readFileSync('public/compiled/parcels-canonical.bin.gz'));
  const ab = rawBuf.buffer.slice(rawBuf.byteOffset, rawBuf.byteOffset + rawBuf.byteLength);
  const store = new ParcelStore(ab, meta.parcels.count, meta.parcels.stride);
  const rec = {};
  let overtureHeightBindings = 0;
  const enrichment = loadGz('public/data/overture-enrichment.json.gz').byId || {};
  for (const row of accepted) {
    assert.ok(store.readInto(row.id, rec), `missing canonical parcel ${row.id}`);
    if (rec.hasOvertureHeight) overtureHeightBindings++;
    const ov = enrichment[row.id];
    if (row.heightSource === 'inferred_osm_levels' && ov && !Number.isFinite(ov.h) && ov.fl === row.lv) {
      assert.equal(rec.hasOvertureHeight, false, `${row.id} must not be overridden by a redundant Overture copy of the same OSM floor count`);
    }
  }
  assert.equal(overtureHeightBindings, 0, 'current Overture release has no exact independent heights for weak canonical rows; floor-only guesses must never override canonical massing');
});
