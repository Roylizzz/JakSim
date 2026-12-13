import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';

import {
  DISTRICT_ID_LIST,
  FRONT_ACCESS,
  FRONT_CONFIDENCE_MIN_STREET,
  INFERRED_TYP,
  INFERRED_LU,
  classifyStreetNameCue,
} from '../src/world/buildings/civic-taxonomy.js';
import {
  resolveJakartaDistrict,
  isEliteResidentialDistrict,
} from '../src/world/buildings/regional-grammars/jakarta-districts.js';
import { ParcelStore } from '../src/world/buildings/parcel-loader.js';
import { parcelApronStrips, parcelSterileStrips } from '../src/world/arch/parcel-apron.js';
import {
  solveParcelFrame,
  emitCommercialParcel,
  emitRukoStripParcel,
} from '../src/world/buildings/parcel-composer.js';
import { pickCommercialBrand, pickRukoBrand } from '../src/world/buildings/jakarta-retail-kits.js';
import { buildSurfAndHeight } from '../src/workers/surf-core.js';

const UNIT_RING = [[10, 0], [0, 0], [0, -10], [10, -10]];

test('JKP7 urban inference eliminates unknown buildings, unknown landuse, general_urban holes, and low-confidence aprons', () => {
  const meta = JSON.parse(fs.readFileSync('public/compiled/parcels-meta.json', 'utf8'));
  assert.equal(meta.version, 7);
  assert.equal(meta.parcels.stride, 48);

  const rawBuf = zlib.gunzipSync(fs.readFileSync('public/compiled/parcels.bin.gz'));
  const ab = rawBuf.buffer.slice(rawBuf.byteOffset, rawBuf.byteOffset + rawBuf.byteLength);
  const store = new ParcelStore(ab, meta.parcels.count, meta.parcels.stride);

  const compiledWorld = JSON.parse(zlib.gunzipSync(fs.readFileSync('public/compiled/world.json.gz')));
  const bldgs = compiledWorld.filter(r => r && r.k === 'b' && r.r?.[0]?.length >= 6);
  const rec = {};

  let unknownTyp = 0, unknownLu = 0, generalUrban = 0, cbdCount = 0, kebEliteCount = 0;
  let invalidOwnsApron = 0, pedCommercialStreet = 0;

  for (let i = 0; i < bldgs.length; i++) {
    const ok = store.readInto(bldgs[i].id, rec);
    assert.ok(ok);
    if (rec.inferredTyp === INFERRED_TYP.UNKNOWN) unknownTyp++;
    if (rec.inferredLu === INFERRED_LU.UNKNOWN) unknownLu++;
    const dist = DISTRICT_ID_LIST[rec.districtId];
    if (dist === 'general_urban') generalUrban++;
    if (dist === 'cbd_core') cbdCount++;
    if (dist === 'kebayoran_elite') kebEliteCount++;
    if (rec.ownsFullApron && (rec.roadClass === 0 || rec.frontConfidence < FRONT_CONFIDENCE_MIN_STREET || rec.frontAccess === FRONT_ACCESS.NONE)) {
      invalidOwnsApron++;
    }
    if (rec.isCommercialStreet && rec.frontAccess === FRONT_ACCESS.PED_ONLY) {
      pedCommercialStreet++;
    }
  }

  assert.equal(unknownTyp, 0, `expected 0 unknown inferredTyp, got ${unknownTyp}`);
  assert.equal(unknownLu, 0, `expected 0 unknown inferredLu, got ${unknownLu}`);
  assert.equal(generalUrban, 0, `expected 0 general_urban slab holes, got ${generalUrban}`);
  assert.ok(cbdCount >= 1500, `expected >= 1500 cbd_core buildings, got ${cbdCount}`);
  assert.ok(kebEliteCount >= 6000, `expected >= 6000 kebayoran_elite (incl. Pakubuwono/Hang Lekir), got ${kebEliteCount}`);
  assert.equal(invalidOwnsApron, 0, `low-confidence/roadless buildings must NEVER own full aprons (${invalidOwnsApron})`);
  assert.equal(pedCommercialStreet, 0, `PED_ONLY gang fronts must never be marked commercial streets (${pedCommercialStreet})`);
});

test('resolveJakartaDistrict covers all real Jakarta neighborhoods and CBD spines cleanly', () => {
  assert.equal(resolveJakartaDistrict(-500, 1100, 'cbd', { isHighRise: true }), 'cbd_core');
  assert.equal(resolveJakartaDistrict(-1955, 4551, 'mixed', { isHighRise: true }), 'cbd_core');
  assert.equal(resolveJakartaDistrict(350, 1450), 'menteng_elite');
  assert.equal(resolveJakartaDistrict(-4150, 5600), 'kebayoran_elite');
  assert.equal(resolveJakartaDistrict(-1630, 5504), 'kebayoran_senopati');
  assert.equal(resolveJakartaDistrict(500, 5000), 'patra_kuningan');
  assert.equal(resolveJakartaDistrict(-1400, -1300), 'tanah_abang_kampung');
  assert.equal(resolveJakartaDistrict(-200, 6600), 'benhil_setiabudi');

  assert.equal(isEliteResidentialDistrict('menteng_elite'), true);
  assert.equal(isEliteResidentialDistrict('kebayoran_elite'), true);
  assert.equal(isEliteResidentialDistrict('tanah_abang_kampung'), false);

  assert.equal(classifyStreetNameCue('Gang Pelita VI'), 'gang');
  assert.equal(classifyStreetNameCue('Jalan Jenderal Sudirman'), 'commercial_corridor');
  assert.equal(classifyStreetNameCue('Jalan Pakubuwono VI'), 'residential');
});

test('frontConfidence & frontAccess hard gates block fake aprons, Jersey dividers, parking gates, and pylons', () => {
  const mkStore = (overrides) => ({
    readInto(_id, out) {
      Object.assign(out, {
        frontEdge: 0, secondEdge: 255, frontClearM: 7.5, sideClearL: 4, sideClearR: 4,
        roadClass: 3, isCorner: false, touchRow: false, isStandalone: true, age: 0.4,
        secondClearM: 0, frontRunPrev: 0, frontRunNext: 0, publicStripM: 0,
        frontAccess: FRONT_ACCESS.VEHICLE, frontConfidence: 0.9, civicKind: 0,
        hasCompoundYard: false, ownsFullApron: true, isCommercialStreet: true, isResidentialBlock: false,
      }, overrides);
      return out;
    },
  });

  // 1) Obstructed frontage (frontConfidence < 0.45) MUST yield zero apron strips and zero commercial/ruko paving
  const obsRec = mkStore({ frontConfidence: 0.20 }).readInto('obs', {});
  assert.equal(parcelApronStrips(UNIT_RING, 'komersial', obsRec).length, 0);
  const roadlessRec = mkStore({ roadClass: 0, frontAccess: FRONT_ACCESS.NONE, frontConfidence: 0 }).readInto('rl', {});
  assert.equal(parcelApronStrips(UNIT_RING, 'ruko', roadlessRec).length, 0);

  // Positive control: trusted street front DOES produce apron + side-yard sterile strips
  const okRec = mkStore({}).readInto('ok', {});
  assert.equal(parcelApronStrips(UNIT_RING, 'komersial', okRec).length, 1);
  assert.ok(parcelSterileStrips(UNIT_RING, 'komersial', okRec).length >= 2);

  // 2) emitCommercialParcel & emitRukoStripParcel emit ZERO geometry on untrusted fronts
  const B = { r: { id: 'gate_test' }, ring: UNIT_RING, mh: 0, typ: 'komersial', A: 100, seed: 1 };
  const obsFrame = solveParcelFrame(B, mkStore({ frontConfidence: 0.20 }), null);
  assert.equal(obsFrame.trustedStreetFront, false);
  const emitted = { quads: 0, prims: 0, geos: 0 };
  const mockBld = {
    addSiteQuad: () => { emitted.quads++; },
    addPrim: () => { emitted.prims++; },
    addBox: () => { emitted.prims++; },
    addGeometry: () => { emitted.geos++; },
    addBrandSign: () => { emitted.prims++; },
  };
  emitCommercialParcel(obsFrame, { hs: () => 0.3, wantPylon: true, wantParkingGate: true, wantJerseyDividers: true }, mockBld);
  emitRukoStripParcel(obsFrame, () => 0.3, mockBld, {});
  assert.equal(emitted.quads, 0, 'obstructed front must emit zero roadside apron quads');
  assert.equal(emitted.prims, 0, 'obstructed front must emit zero roadside props');
  assert.equal(emitted.geos, 0, 'obstructed front must emit zero roadside meshes');

  // 3) PED_ONLY gang front MUST block parking gates, pylons, and Jersey dividers
  const gangFrame = solveParcelFrame(B, mkStore({ frontAccess: FRONT_ACCESS.PED_ONLY, roadClass: 1, isCommercialStreet: false }), null);
  assert.equal(gangFrame.vehicleAccess, false);
  emitCommercialParcel(gangFrame, { hs: () => 0.2, wantPylon: true, wantParkingGate: true, wantJerseyDividers: true }, mockBld);
  assert.equal(gangFrame.ledger.hasKind('parking_gate'), false, 'PED_ONLY gang must never get a parking gate');
  assert.equal(gangFrame.ledger.hasKind('pylon'), false, 'PED_ONLY gang must never get a commercial street pylon');
});

test('pickCommercialBrand & pickRukoBrand refuse random national franchises on interior residential lots and gangs', () => {
  const resMeta = {
    district: 'menteng_elite', roadClass: 2, trustedStreetFront: true,
    vehicleAccess: true, isCommercialStreet: false, isResidentialBlock: true,
  };
  assert.equal(pickCommercialBrand('', 0.12, 12, 8, 220, 0, '', resMeta), null, 'interior residential lot must not spawn random franchise');

  const gangMeta = { ...resMeta, roadClass: 1, vehicleAccess: false, isResidentialBlock: false };
  assert.equal(pickCommercialBrand('', 0.12, 12, 8, 220, 0, '', gangMeta), null, 'PED_ONLY gang must not spawn random franchise');

  const obsMeta = { ...resMeta, trustedStreetFront: false, isResidentialBlock: false, isCommercialStreet: true, roadClass: 4 };
  assert.equal(pickCommercialBrand('', 0.12, 12, 8, 220, 0, '', obsMeta), null, 'obstructed frontage must not spawn random franchise');
  assert.equal(pickRukoBrand('', 0.12, 'ruko', obsMeta), null, 'obstructed ruko wall must not spawn random brand fascia');

  // Positive proofs: explicit OSM name still matches, and arterial commercial lot still gets a brand
  assert.ok(pickCommercialBrand('Indomaret Menteng', 0.99, 12, 8, 220, 0, '', resMeta), 'explicit OSM brand name must always be honored');
  const artMeta = { district: 'benhil_setiabudi', roadClass: 4, trustedStreetFront: true, vehicleAccess: true, isCommercialStreet: true, isResidentialBlock: false };
  assert.equal(pickCommercialBrand('', 0.12, 14, 8, 260, 0, '', artMeta), null, 'an unnamed arterial lot gets no invented franchise; ruko trades fill it');
  assert.equal(pickCommercialBrand('', 0.12, 14, 8, 260, 0, 'bank', artMeta)?.kit, 'bank_branch', 'a lot tagged bank still gets a bank branch');
});

test('buildSurfAndHeight uses frontEdge normal to distinguish front driveway paving from rear residential lawn', () => {
  // Single villa centered at (0, 0), 10x10m, street front normal pointing +Z (0, 1)
  const res = buildSurfAndHeight({
    SX0: -20, SZ0: -20, SW: 40, SD: 40, G2: 2,
    bPts: new Float32Array([-5, -5, 5, -5, 5, 5, -5, 5]),
    bOff: new Uint32Array([0]),
    bLen: new Uint16Array([4]),
    bTyp: new Uint8Array([2]),
    bIsVilla: new Uint8Array([1]),
    bCX: new Float32Array([0]),
    bCZ: new Float32Array([0]),
    bH: new Float32Array([8]),
    bFrontNX: new Float32Array([0]),
    bFrontNZ: new Float32Array([1]),
    bLu: new Uint8Array([INFERRED_LU.RES_ELITE]),
    bCount: 1,
    lmPts: new Float32Array(0), lmOff: new Uint32Array(0), lmLen: new Uint16Array(0), lmH: new Float32Array(0), lmCount: 0,
    monas: null,
    linePts: new Float32Array(0), lineOff: new Uint32Array(0), lineLen: new Uint16Array(0), lineHW: new Float32Array(0), lineH: new Float32Array(0), lineCount: 0,
    tXY: new Float32Array(0), tRad: new Float32Array(0), tH: new Float32Array(0), tCount: 0,
  });
  const sampleS = (wx, wz) => {
    const ix = Math.floor((wx - (-20)) / 2);
    const iz = Math.floor((wz - (-20)) / 2);
    return res.data[(iz * res.NX + ix) * 4] / 255;
  };
  const frontHard = sampleS(0, 9.5);  // 4.5m in front of street wall (+Z) -> paved driveway
  const rearLawn = sampleS(0, -9.5);  // 4.5m behind rear wall (-Z) -> green garden lawn
  assert.ok(frontHard > rearLawn + 0.08, `expected front driveway (${frontHard.toFixed(3)}) to be harder than rear garden (${rearLawn.toFixed(3)})`);
});
