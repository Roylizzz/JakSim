import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { ParcelOccupancyLedger, VEHICLE_LEDGER_KINDS } from '../src/world/arch/parcel-ledger.js';
import {
  APRON_MAX_DEPTH_M, APRON_EDGE_GAP_M, apronDepth, apronFamilyOf, parcelApronStrips, privateClearOf,
} from '../src/world/arch/parcel-apron.js';
import { solveParcelFrame } from '../src/world/buildings/parcel-composer.js';
import { FRONT_ACCESS, MIN_CAR_ROAD_WIDTH_M, classifyRoadAccess } from '../src/world/buildings/civic-taxonomy.js';

// CCW square, edge 0 runs along z = 0 facing -Z (outward normal [dz, -dx] / l).
const RING = [[0, 0], [0, 10], [10, 10], [10, 0]];
const storeOf = (fields) => ({
  readInto(_id, out) {
    Object.assign(out, {
      frontEdge: 3, secondEdge: 255, frontClearM: 6, sideClearL: 3, sideClearR: 3, roadClass: 3,
      isCorner: false, touchRow: false, isStandalone: true, age: 0.5, secondClearM: 0,
      frontRunPrev: 0, frontRunNext: 0, publicStripM: 0, frontAccess: FRONT_ACCESS.VEHICLE, frontConfidence: 1,
      civicKind: 0, hasCompoundYard: false, ownsFullApron: true,
    }, fields);
    return out;
  },
});

test('classifyRoadAccess: tolls and busways give no access, footways and sub-car-width gangs are pedestrian-only', () => {
  assert.equal(classifyRoadAccess('motorway', 12), FRONT_ACCESS.NONE);
  assert.equal(classifyRoadAccess('busway', 4), FRONT_ACCESS.NONE);
  assert.equal(classifyRoadAccess('footway', 4), FRONT_ACCESS.PED_ONLY);
  assert.equal(classifyRoadAccess('living_street', MIN_CAR_ROAD_WIDTH_M - 0.1), FRONT_ACCESS.PED_ONLY);
  assert.equal(classifyRoadAccess('living_street', MIN_CAR_ROAD_WIDTH_M), FRONT_ACCESS.VEHICLE);
  assert.equal(classifyRoadAccess('primary', 10), FRONT_ACCESS.VEHICLE);
});

test('solveParcelFrame measures forecourt depth to the back of the public sidewalk, never to the asphalt', () => {
  const B = { r: { id: 'sw' }, ring: RING, mh: 0, seed: 1 };
  const bare = solveParcelFrame(B, storeOf({}), null);
  const walked = solveParcelFrame(B, storeOf({ publicStripM: 2.1 }), null);
  assert.equal(bare.frontClearM, 6);
  assert.ok(Math.abs(walked.frontClearM - 3.9) < 1e-9, `private clear must be 6 - 2.1, got ${walked.frontClearM}`);
  assert.equal(walked.roadClearM, 6);
  assert.ok(walked.maxOAt(5) <= 3.9, 'ledger depth limit must not reach into the sidewalk');
  // A strip wider than the whole gap leaves zero private depth, never a negative one
  assert.equal(solveParcelFrame(B, storeOf({ frontClearM: 1.5, publicStripM: 2.1 }), null).frontClearM, 0);
});

test('pedestrian-only frontage vetoes every vehicle reservation through the ledger', () => {
  const B = { r: { id: 'gang' }, ring: RING, mh: 0, seed: 1 };
  const gang = solveParcelFrame(B, storeOf({ frontAccess: FRONT_ACCESS.PED_ONLY }), null);
  const street = solveParcelFrame(B, storeOf({}), null);
  assert.equal(gang.vehicleAccess, false);
  for (const kind of VEHICLE_LEDGER_KINDS) {
    assert.equal(gang.ledger.tryReserve(1, 3, 1, 3, kind), false, `${kind} must be vetoed on a gang`);
    assert.equal(new ParcelOccupancyLedger(10, 6).tryReserve(1, 3, 1, 3, kind), true, `${kind} is legal by default`);
  }
  assert.equal(gang.ledger.tryReserve(1, 3, 1, 3, 'moto_bay'), false, 'physical fit does not prove motor access');
  assert.equal(gang.ledger.tryReserve(1, 3, 1, 3, 'door_corridor'), true);
  assert.equal(street.ledger.tryReserve(1, 3, 1, 3, 'car_bay'), true);
});

test('solveParcelFrame.inFrontRun covers exactly the compiled run, wrapping around the ring', () => {
  const B = { r: { id: 'run' }, ring: RING, mh: 0, seed: 1 };
  const f = solveParcelFrame(B, storeOf({ frontEdge: 0, frontRunPrev: 1, frontRunNext: 1 }), null);
  assert.deepEqual([0, 1, 2, 3].map(k => f.inFrontRun(k)), [true, true, false, true]);
  const single = solveParcelFrame(B, storeOf({ frontEdge: 0 }), null);
  assert.deepEqual([0, 1, 2, 3].map(k => single.inFrontRun(k)), [true, false, false, false]);
});

test('parcelApronStrips: one shared strip per front-run edge, private depth only, capped per family', () => {
  const rec = {};
  storeOf({ frontEdge: 0, frontRunNext: 1, frontClearM: 30, publicStripM: 2.1 }).readInto('x', rec);
  assert.equal(apronFamilyOf('ruko', rec), 'ruko');
  assert.equal(apronFamilyOf('gudang', { ownsFullApron: false }), null);
  assert.equal(apronFamilyOf('rumah', { civicKind: 3 }), 'institutional');

  const strips = parcelApronStrips(RING, 'ruko', rec);
  assert.equal(strips.length, 2);
  assert.ok(strips.every(s => s.depth === APRON_MAX_DEPTH_M.ruko && !s.sec));

  rec.frontClearM = 5;
  const shallow = parcelApronStrips(RING, 'ruko', rec);
  assert.ok(Math.abs(shallow[0].depth - (5 - 2.1 - APRON_EDGE_GAP_M)) < 1e-9);
  assert.ok(shallow[0].depth <= privateClearOf(rec));

  // Building at the back of the sidewalk owns no forecourt at all
  rec.frontClearM = 2.6;
  assert.equal(parcelApronStrips(RING, 'ruko', rec).length, 0);
  assert.equal(apronDepth('ruko', 0.4), 0);
  assert.equal(apronDepth(null, 20), 0);
});

test('site-fidelity ratchet: compiled parcels keep agreeing with raw OSM geometry', async (t) => {
  const auditUrl = new URL('../scripts/audit-site-fidelity.mjs', import.meta.url);
  if (!fs.existsSync(auditUrl)) {
    t.skip('scripts/audit-site-fidelity.mjs not present in workspace');
    return;
  }
  const { auditSiteFidelity } = await import(auditUrl.href);
  const m = auditSiteFidelity();
  const N = m.buildings - m.missingRecord;
  assert.equal(m.missingRecord, 0);
  // Baseline JKP3 (2026-12-08): wrongFront 2605, apron over sidewalk 21347/36669, apron on carriageway 82.
  assert.ok(m.wrongFront / N < 0.020, `wrong-front rate regressed: ${m.wrongFront}/${N}`);
  assert.ok(m.frontage.blockedButTrusted / N < 0.012, `compiler trusts ${m.frontage.blockedButTrusted} fronts that face a neighbor wall`);
  assert.ok(m.frontOnNoAccessRoad / m.frontage.hitsRoad < 0.004, `fronts on toll/busway: ${m.frontOnNoAccessRoad}`);
  assert.ok(m.apron.overSidewalkBand / m.apron.count < 0.005, `aprons over public sidewalk: ${m.apron.overSidewalkBand}/${m.apron.count}`);
  assert.ok(m.apron.onCarriageway / m.apron.count < 0.005, `aprons on carriageway: ${m.apron.onCarriageway}/${m.apron.count}`);
  assert.ok(m.apron.contested / m.apron.count < 0.012, `contested aprons: ${m.apron.contested}/${m.apron.count}`);
});
