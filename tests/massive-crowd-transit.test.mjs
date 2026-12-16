import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  CitywideAffordanceRegistry,
  classifyBuildingAffordance,
  AFF_CIVIC,
  AFF_HALTE,
  AFF_MARKET,
  AFF_OFFICE,
  AFF_HOME,
  AFF_STATION,
} from '../src/sim/citywide-world-intelligence.js';
import { createPopulationField, censusOf } from '../src/sim/population-field.js';
import {
  createMesoHumanGeometry,
  packHumanSeed24,
  packAgeBuildRain,
  packHumanTraitWord,
  generateContinuousHumanTraits,
} from '../src/sim/human-rig-bat.js';
import { initStationCommuterSim } from '../src/sim/station-commuter-sim.js';
import { createTransJakartaNpcController } from '../src/sim/transjakarta-npc-events.js';

test('1. Semantic classification hygiene & multi-floor market census (zero flood-pump false stations)', () => {
  // Flood pumping stations must NEVER classify as passenger rail stations
  assert.equal(classifyBuildingAffordance({ n: 'Stasiun Pompa Waduk Melati', t: 'pumping_station', h: 8 }), AFF_CIVIC);
  assert.equal(classifyBuildingAffordance({ n: 'Depo Lokomotif Tanah Abang', t: 'train_station', h: 12 }), AFF_CIVIC);
  // Transportation halte named Pasar Baru must remain AFF_HALTE
  assert.equal(classifyBuildingAffordance({ n: 'Pasar Baru', t: 'transportation', h: 5 }), AFF_HALTE);
  // Multi-block Tanah Abang wholesale markets classify as AFF_MARKET and scale census with floors
  assert.equal(classifyBuildingAffordance({ n: 'Blok A', t: 'commercial', h: 48 }), AFF_MARKET);
  assert.equal(classifyBuildingAffordance({ n: 'Metro Tanah Abang', t: 'commercial', h: 21 }), AFF_MARKET);
  const c1 = censusOf({ kind: AFF_MARKET, area: 4000, floors: 1 });
  const c10 = censusOf({ kind: AFF_MARKET, area: 4000, floors: 10 });
  assert.ok(c10.vis > c1.vis * 3.5, `10-floor market visitor census (${c10.vis}) must scale far above 1-floor (${c1.vis})`);
});

test('2. PopulationField credits PM return departures to attraction cells & computes walk/transit/feeder surges', () => {
  const reg = new CitywideAffordanceRegistry(256);
  // Residential kampung cell at (0, 0)
  for (let i = 0; i < 40; i++) {
    reg.addAffordance({ osmId: `h_${i}`, x: (i % 5) * 20, z: Math.floor(i / 5) * 20, kind: AFF_HOME, area: 90, floors: 2 });
  }
  // Distant CBD office + station hub cell at (1800, 0)
  for (let i = 0; i < 10; i++) {
    reg.addAffordance({ osmId: `o_${i}`, x: 1800 + (i % 4) * 35, z: Math.floor(i / 4) * 35, kind: AFF_OFFICE, area: 2400, floors: 24 });
  }
  reg.addAffordance({ osmId: 'stn_hub', x: 1820, z: 10, kind: AFF_STATION, area: 8000, floors: 2, name: 'Stasiun Utama' });

  const pf = createPopulationField().build(reg);
  while (!pf.ready) pf.buildStep(50);
  // Run PM rush (17:30)
  pf.update({ hour: 17.5, dayMode: 'work', rain: 0, disaster: 0 });
  const officeCell = pf.cellAt(1820, 10);
  assert.ok(officeCell >= 0, 'CBD station cell must exist');
  let officeVehDep = 0;
  for (let v = 0; v < 7; v++) officeVehDep += pf.depRate[officeCell * 7 + v];
  assert.ok(officeVehDep > 100, `PM rush CBD/office cell must emit real return departures, got ${officeVehDep}`);
  assert.ok(pf.cellWalkRate[officeCell] > 50, `CBD cell must emit non-zero cellWalkRate, got ${pf.cellWalkRate[officeCell]}`);
  const surge = pf.getCellTransitSurge(1820, 10);
  assert.ok(surge.board + surge.alight > 50, `transit hub must emit boarding/alighting surge, got ${JSON.stringify(surge)}`);
  assert.ok(surge.feeder > 1, `transit hub must generate last-mile feeder vehicle demand, got ${surge.feeder}`);
  assert.ok(pf.busDemandInProgress > 0, 'busDemandInProgress must be populated from M_TRANSIT');
  assert.ok(pf.getCellPedDensity(1820, 10) > 0.2, 'getCellPedDensity must return positive density');
});

test('3. Lossless 24-bit seed24 kills FP32 clone bug, continuous generative diversity & 80-tri 1-bone Meso rig', () => {
  // High Uint32 seeds (> 2^31) must pack cleanly into lossless 24-bit integers in Float32!
  const sA = packHumanSeed24(3987654321);
  const sB = packHumanSeed24(3987654322);
  assert.ok(sA <= 0xFFFFFF && sB <= 0xFFFFFF && sA !== sB, 'packHumanSeed24 must stay exact <= 2^24-1 and distinct');
  assert.equal(Math.fround(sA), sA, 'seed24 must survive Float32 without mantissa rounding');

  const ab = packAgeBuildRain(0.75, 0.4, 0.5);
  assert.ok(Math.floor(ab) > 0 && (ab - Math.floor(ab)) > 0.48 && (ab - Math.floor(ab)) < 0.51);
  const tw = packHumanTraitWord({ styleId: 5, patternId: 3, headgearId: 2, bottomStyle: 5, sleeveHem: 1, accMask: 5, ageBand: 1, mesoAutoPhase: true });
  assert.equal(Math.fround(tw), tw, '24-bit traitWord must survive Float32 losslessly');
  assert.ok((tw & 0x400000) !== 0, 'mesoAutoPhase flag must set bit 22');

  const heights = new Set(), traits = new Set(), colors = new Set();
  for (let i = 1; i <= 200; i++) {
    const t = generateContinuousHumanTraits(i * 2654435761, i % 9, i % 18, 0.5, i % 2 === 0, false);
    heights.add(Math.round(t.scaleY * 100));
    traits.add(t.traitWord);
    colors.add(`${Math.round(t.rgb[0] * 255)},${Math.round(t.rgb[1] * 255)},${Math.round(t.rgb[2] * 255)}`);
  }
  assert.ok(heights.size >= 25, `expected rich continuous height diversity, got ${heights.size}`);
  assert.ok(traits.size >= 80, `expected rich continuous trait diversity, got ${traits.size}`);
  assert.ok(colors.size >= 80, `expected rich continuous color diversity, got ${colors.size}`);

  // Sculpted 1-bone mid-LOD & DYN-shadow human geometry: <= 220 tris, 0 uv, 0 inverted faces, strict 1-bone weights!
  const mesoGeo = createMesoHumanGeometry();
  const triCount = mesoGeo.index.count / 3;
  assert.ok(triCount >= 100 && triCount <= 220, `expected 100..220 outward sculpted tris on mid-LOD rig, got ${triCount}`);
  assert.equal(mesoGeo.attributes.uv, undefined, 'Meso rig must omit uv');
  for (const attr of ['position', 'normal', 'color', 'aSkinIdx', 'aSkinWgt', 'aPaint']) {
    assert.ok(mesoGeo.attributes[attr], `Meso rig must carry ${attr} to share pedMat`);
  }
  const wgt = mesoGeo.attributes.aSkinWgt.array;
  for (let i = 0; i < wgt.length; i += 2) {
    assert.equal(wgt[i], 1.0);
    assert.equal(wgt[i + 1], 0.0, 'Meso rig must be strict 1-bone skinned (4 texelFetch/vert)');
  }
  mesoGeo.dispose();
});

test('4. Source contracts: JPO midJpos, zero-jaywalking guards, transit door release, Meso crowd & 10k vehicle cap', () => {
  const pedsSrc = fs.readFileSync(new URL('../src/sim/trains-peds-life.js', import.meta.url), 'utf8');
  const tjSrc = fs.readFileSync(new URL('../src/sim/transjakarta-npc-events.js', import.meta.url), 'utf8');
  const railSrc = fs.readFileSync(new URL('../src/sim/station-commuter-sim.js', import.meta.url), 'utf8');
  const trSrc = fs.readFileSync(new URL('../src/sim/traffic.js', import.meta.url), 'utf8');

  assert.match(pedsSrc, /bestSw\.midJpos\.push/, 'JPO stairs must attach mid-block onto passing sidewalks via midJpos');
  assert.match(pedsSrc, /start\.jpoFarX = farX/, 'JPO stairs must precompute far-side bridge landing for goal-directed climbing');
  assert.match(pedsSrc, /pedMesh\.userData\.geoLo = pedGeoLo/, 'pedMesh must attach outward sculpted geoLo for DYN shadows');
  assert.doesNotMatch(pedsSrc, /function stepMesoCrowd/, 'Duplicate non-ledger _mesoCrowd spawner must NOT exist');
  assert.match(pedsSrc, /pedMesoMesh\.name = 'pedMesoUnifiedLod'/, 'pedMesoMesh must strictly be unified distance LOD of CitizenPopulationLedger PEDS');
  assert.match(pedsSrc, /createPedContactShadowResources/, 'Unified NPCs must render grounded contact shadows');
  assert.match(pedsSrc, /function _realizeNearbyTransitHubLife/, 'Transit hub realizer must populate TJ haltes & KRL/MRT/LRT stations');
  assert.match(pedsSrc, /bv\._macroRiders = Math\.min/, 'Demoting TJ riders must preserve macro riders on live bus');
  assert.match(pedsSrc, /tr\._macroRiders = Math\.min/, 'Demoting rail riders must preserve macro riders on live train');
  assert.match(tjSrc, /Math\.hypot\(p\.x - p\._alightDoorX, p\.z - p\._alightDoorZ\) >= 2\.4/, 'TJ alight must release door interlock at 2.4m threshold');
  assert.match(railSrc, /Math\.hypot\(p\.x - p\._railDoorX, p\.z - p\._railDoorZ\) >= 2\.6/, 'Rail alight must release door interlock at 2.6m threshold');
  assert.match(trSrc, /new TrafficInterpPool\(CFG\.mobileLite \? 3800 : 12000\)/, 'Desktop visible vehicle pool must scale to 12,000');
  assert.match(trSrc, /_bindSemanticFeederAndGateZones/, 'Traffic must bind citywide semantic feeder & mall/hospital/school/office gate zones');
  assert.match(trSrc, /for \(let bi = 0; bi < _STOP_EDGES\.length; bi\+\+\)/, 'BUS_DWELLS must publish from all stop-bearing edges, not BUS_E only');
});

test('5. Live hub realizer helpers (station + halte queue/alight placement) never throw undefined RNG', () => {
  const ctx = {
    R: () => 0.42,
    rr: (a, b) => a + 0.42 * (b - a),
    state: {},
    WORLD_ANCHORS: { halteDecks: [], halteEvents: { doors: [], gates: [], skydeck: [], attendants: [] } },
    RAIL_STATIONS: [],
  };
  const rCtrl = initStationCommuterSim(ctx);
  const ta = rCtrl.stations.find(s => /tanah abang/i.test(s.name || ''));
  assert.ok(ta, 'Tanah Abang station portal must exist');
  const pRail = { id: 101, goalX: -496, goalZ: 456 };
  assert.equal(rCtrl.placeWaitingCommuterOnStation(pRail, ta, 3), true);
  assert.equal(pRail.st, 'rail_wait');
  assert.ok(Number.isFinite(pRail.stT) && pRail.stT >= 90 && pRail.stT <= 160, `rail_wait stT=${pRail.stT}`);

  const pAlight = { id: 102 };
  assert.equal(rCtrl.placeAlightingCommuterFromTrain(pAlight, {
    station: ta,
    train: { id: 'krl_1', passengersCrossing: 0 },
    spots: [[ta.platX, ta.yPlat, ta.platZ]],
  }, 0), true);
  assert.equal(pAlight.st, 'rail_alight');

  const tjCtrl = createTransJakartaNpcController(ctx, {
    inHalteDeck: () => false, reserveNearestSeat: () => -1, releaseSeat: () => {}, SEATS: [],
    findNearestWalkSeg: () => null, projectOnSeg: () => null,
  });
  const pTj = { id: 201, goalX: -395, goalZ: 1340 };
  const dr = { deckId: 0, x: -495, y: 1.2, z: 456, outX: 1, outZ: 0 };
  assert.equal(tjCtrl.placeQueuedCommuterOnDeck(pTj, 0, dr), true);
  assert.equal(pTj.st, 'queue_door');
  assert.ok(Number.isFinite(pTj.stT) && pTj.stT >= 75 && pTj.stT <= 135, `queue_door stT=${pTj.stT}`);
  const pBusAlight = { id: 202 };
  assert.equal(tjCtrl.placeAlightingCommuterFromBus(pBusAlight, { door: dr, bus: { id: 'tj_1' } }), true);
  assert.equal(pBusAlight.st, 'alight_bus');
});
