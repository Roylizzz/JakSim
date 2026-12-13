import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';

import {
  CIVIC_KIND,
  GROUP_KIND,
  COMPOUND_ROLE,
  DISTRICT_ID_LIST,
  classifyCivicKind,
  isInstitutionalCivic,
  FRONT_ACCESS,
} from '../src/world/buildings/civic-taxonomy.js';
import {
  DISTRICT_ARCHITECTURAL_DNA,
  getDistrictArchitectureProfile,
} from '../src/world/buildings/regional-grammars/jakarta-districts.js';
import { ParcelStore } from '../src/world/buildings/parcel-loader.js';
import { solveParcelFrame } from '../src/world/buildings/parcel-composer.js';

test('classifyCivicKind resolves Indonesian civic typologies with strict precedence', () => {
  // Precedence disambiguation: "Pasar" in place names MUST NOT override police/hospital/school!
  assert.equal(classifyCivicKind({ n: 'Polsek Metro Pasar Baru' }), CIVIC_KIND.POLISI);
  assert.equal(classifyCivicKind({ n: 'Polres Metro Jakarta Pusat' }), CIVIC_KIND.POLISI);
  assert.equal(classifyCivicKind({ n: 'Polda Metro Jaya' }), CIVIC_KIND.POLISI);
  assert.equal(classifyCivicKind({ n: 'RSUD Pasar Minggu' }), CIVIC_KIND.RUMAH_SAKIT);
  assert.equal(classifyCivicKind({ n: 'Rumah Sakit Umum Daerah Tarakan' }), CIVIC_KIND.RUMAH_SAKIT);

  assert.equal(classifyCivicKind({ n: 'Pos Pemadam Kebakaran Sektor Gambir' }), CIVIC_KIND.DAMKAR);
  assert.equal(classifyCivicKind({ n: 'Sudin Gulkarmat Jakarta Pusat' }), CIVIC_KIND.DAMKAR);
  assert.equal(classifyCivicKind({ n: 'Puskesmas Kecamatan Menteng' }), CIVIC_KIND.PUSKESMAS);
  assert.equal(classifyCivicKind({ n: 'Klinik Pratama Kimia Farma' }), CIVIC_KIND.KLINIK_APOTEK);
  assert.equal(classifyCivicKind({ n: 'Kantor Kelurahan Kebon Kacang' }), CIVIC_KIND.KELURAHAN);
  assert.equal(classifyCivicKind({ n: 'Kementerian Pertahanan RI' }), CIVIC_KIND.KEMENTERIAN);
  assert.equal(classifyCivicKind({ n: 'SDN Menteng 01 Pagi' }), CIVIC_KIND.SEKOLAH);
  assert.equal(classifyCivicKind({ n: 'Universitas Trisakti' }), CIVIC_KIND.KAMPUS);
  assert.equal(classifyCivicKind({ n: 'Masjid Jami Al-Makmur' }), CIVIC_KIND.MASJID);
  assert.equal(classifyCivicKind({ n: 'Musholla Al-Ikhlas' }), CIVIC_KIND.MASJID);
  assert.equal(classifyCivicKind({ n: 'Gereja GPIB Immanuel' }), CIVIC_KIND.GEREJA);
  assert.equal(classifyCivicKind({ n: 'Vihara Dharma Bhakti' }), CIVIC_KIND.VIHARA_PURA);
  assert.equal(classifyCivicKind({ n: 'Pasar Tanah Abang Blok A' }), CIVIC_KIND.PASAR);
  assert.equal(classifyCivicKind({ n: 'SPBU Pertamina 31.10202' }), CIVIC_KIND.SPBU);
  assert.equal(classifyCivicKind({ n: 'Bank Mandiri KCP Cideng' }), CIVIC_KIND.BANK);
  assert.equal(classifyCivicKind({ n: 'Indomaret Petojo Utara' }), CIVIC_KIND.MINIMARKET);

  assert.equal(isInstitutionalCivic(CIVIC_KIND.POLISI), true);
  assert.equal(isInstitutionalCivic(CIVIC_KIND.DAMKAR), true);
  assert.equal(isInstitutionalCivic(CIVIC_KIND.MINIMARKET), false);
});

test('compiled JKP7 parcels.bin.gz decodes via ParcelStore with full urban graph invariants', () => {
  const meta = JSON.parse(fs.readFileSync('public/compiled/parcels-meta.json', 'utf8'));
  assert.equal(meta.version, 7);
  assert.equal(meta.parcels.stride, 48);
  assert.equal(meta.parcels.collisions, 0);
  assert.ok(meta.parcels.count > 90000);
  assert.ok(meta.parcels.roadNames >= 2000);
  assert.ok(meta.parcels.namedStreetBindings >= 80000);
  assert.ok(meta.parcels.rukoStrips >= 400);
  assert.ok(meta.parcels.civicCompounds >= 200);
  assert.ok(meta.parcels.ownsFullApron >= 20000);
  assert.ok(meta.parcels.residentialBlocks >= 70000);
  assert.ok(meta.parcels.commercialStreets >= 10000);

  for (const key of ['polisi', 'damkar', 'puskesmas', 'klinik_apotek', 'rumah_sakit', 'kelurahan', 'kementerian', 'sekolah', 'kampus', 'masjid', 'gereja', 'vihara_pura', 'pasar', 'spbu']) {
    assert.ok((meta.parcels.civicCounts?.[key] || 0) >= 5, `expected >= 5 ${key} civic records, got ${meta.parcels.civicCounts?.[key]}`);
  }

  const gz = fs.readFileSync('public/compiled/parcels.bin.gz');
  const rawBuf = zlib.gunzipSync(gz);
  const ab = rawBuf.buffer.slice(rawBuf.byteOffset, rawBuf.byteOffset + rawBuf.byteLength);
  const store = new ParcelStore(ab, meta.parcels.count, meta.parcels.stride);
  assert.equal(store.count, meta.parcels.count);
  assert.equal(store.roadNames.length - 1, meta.parcels.roadNames);
  assert.equal(store.getRoadName(0), '');

  const compiledWorld = JSON.parse(zlib.gunzipSync(fs.readFileSync('public/compiled/world.json.gz')));
  const bldgs = compiledWorld.filter(r => r && r.k === 'b' && r.r?.[0]?.length >= 6);
  const out = {};
  let namedRoadHits = 0;
  let rukoEndcaps = 0, rukoMids = 0;
  const compoundPrimaries = new Map();
  let sampleRec = null;
  let sampleB = null;

  for (let i = 0; i < bldgs.length; i++) {
    const r = bldgs[i];
    const rec = store.readInto(r.id, out);
    assert.ok(rec, `missing JKP4 record for ${r.id}`);
    const nEdges = r.r[0].length >> 1;
    assert.ok(rec.frontRunPrev + rec.frontRunNext < nEdges, `front run of ${r.id} wraps the whole ring`);
    assert.ok(rec.publicStripM <= rec.frontClearM + 0.051, `public strip of ${r.id} exceeds its road clearance`);
    assert.ok(rec.frontConfidence >= 0 && rec.frontConfidence <= 1);
    if (rec.roadClass === 0) {
      assert.equal(rec.frontAccess, FRONT_ACCESS.NONE, `${r.id} has no frontage road but claims access`);
      assert.equal(rec.frontConfidence, 0);
      assert.equal(rec.frontRunPrev + rec.frontRunNext, 0);
    } else {
      assert.notEqual(rec.frontAccess, FRONT_ACCESS.NONE, `${r.id} fronts a road nobody can enter from`);
    }
    if (rec.roadName.length > 0) namedRoadHits++;
    if (rec.groupKind === GROUP_KIND.RUKO_STRIP) {
      assert.ok(rec.groupId > 0 && rec.groupSize >= 2);
      if (rec.compoundRole === COMPOUND_ROLE.STRIP_ENDCAP) rukoEndcaps++;
      if (rec.compoundRole === COMPOUND_ROLE.STRIP_MID) rukoMids++;
    } else if (rec.groupKind === GROUP_KIND.CIVIC_COMPOUND) {
      assert.ok(rec.groupId > 0 && rec.groupSize >= 2);
      if (rec.compoundRole === COMPOUND_ROLE.PRIMARY_FRONT) {
        compoundPrimaries.set(rec.groupId, (compoundPrimaries.get(rec.groupId) || 0) + 1);
      }
    }
    if (!sampleRec && rec.roadName.length > 0 && rec.civicKind === CIVIC_KIND.POLISI && rec.frontEdge < (r.r[0].length >> 1)) {
      sampleRec = { ...rec };
      sampleB = r;
    }
  }

  assert.ok(namedRoadHits >= 80000, `expected >= 80k buildings bound to real OSM street names, got ${namedRoadHits}`);
  assert.ok(rukoEndcaps >= 800 && rukoMids >= 300, `expected balanced ruko endcaps (${rukoEndcaps}) and mids (${rukoMids})`);
  assert.ok(compoundPrimaries.size >= 200);
  for (const [gid, count] of compoundPrimaries) {
    assert.equal(count, 1, `civic compound ${gid} must have exactly 1 PRIMARY_FRONT, got ${count}`);
  }

  // Verify solveParcelFrame hydrates JKP3 fields cleanly
  assert.ok(sampleB, 'expected at least one named-street POLISI building in OSM data');
  const q = compiledWorld[0].q;
  const flat = sampleB.r[0];
  const ring = [];
  for (let k = 0; k < flat.length; k += 2) ring.push([flat[k] * q, flat[k + 1] * q]);
  const pf = solveParcelFrame({ r: sampleB, ring, mh: 0, seed: 0.5 }, store, null);
  assert.ok(pf);
  assert.equal(pf.civicKind, CIVIC_KIND.POLISI);
  assert.equal(pf.roadName, sampleRec.roadName);
  assert.ok(pf.roadName.length > 0);
  assert.equal(pf.ownsFullApron, sampleRec.ownsFullApron);

  // Verify graceful fallback when parcelStore is null
  const pfFallback = solveParcelFrame({ r: sampleB, ring, mh: 0, seed: 0.5 }, null, null);
  assert.ok(pfFallback);
  assert.equal(pfFallback.roadName, '');
  assert.equal(pfFallback.civicKind, CIVIC_KIND.NONE);
});

test('all 11 Jakarta districts have distinct District Architectural DNA and arterial road-class modulation', () => {
  assert.equal(DISTRICT_ID_LIST.length, 11);
  for (const dist of DISTRICT_ID_LIST) {
    const localProf = getDistrictArchitectureProfile(dist, 1);
    const artProf = getDistrictArchitectureProfile(dist, 4);
    assert.ok(DISTRICT_ARCHITECTURAL_DNA[dist], `missing DISTRICT_ARCHITECTURAL_DNA for ${dist}`);
    assert.ok(localProf.rukoPaletteIdx.length >= 3, `district ${dist} needs >= 3 harmonic ruko palette slots`);
    assert.ok(artProf.canopyMaxD >= localProf.canopyMaxD, `arterial roadClass must elevate canopy depth for ${dist}`);
    assert.equal(artProf.parcel.wantGuardBooth, true, `arterial roadClass must enable formal guardhouse eligibility for ${dist}`);
  }
  assert.notEqual(
    DISTRICT_ARCHITECTURAL_DNA.menteng_elite.parcel.weathering,
    DISTRICT_ARCHITECTURAL_DNA.tanah_abang_kampung.parcel.weathering
  );
  assert.notEqual(
    DISTRICT_ARCHITECTURAL_DNA.menteng_elite.officeStyle,
    DISTRICT_ARCHITECTURAL_DNA.cikini_sabang.officeStyle
  );
});
