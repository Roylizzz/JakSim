import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';

import {
  createWorldStateStore,
  makeEntityHandle,
  getEntityType,
  getEntityIndex,
  TYPE_CITIZEN,
  TYPE_SEAT,
  TYPE_BUILDING,
  ACT_DINE,
  ACT_WORK,
  BLDG_ZONE_COUNT,
} from '../src/sim/world-state-store.js';
import {
  CitywideAffordanceRegistry,
  AFF_HOME,
  AFF_APARTMENT,
  AFF_OFFICE,
  AFF_MALL,
  AFF_CAFE,
  AFF_HOTEL,
  AFF_SCHOOL,
  AFF_UNIVERSITY,
  AFF_MOSQUE,
  AFF_PARK,
  isMosquePrayerWindow,
} from '../src/sim/citywide-world-intelligence.js';
import { createWorldContext } from '../src/sim/world-context.js';
import {
  createCitizenLedger,
  LIVING_DESKTOP_CITIZENS,
  LOC_INDOOR,
  FLAG_HOTEL_GUEST,
} from '../src/sim/citizen-ledger.js';
import { createBuildingOccupancyGpu } from '../src/sim/building-occupancy-gpu.js';
import {
  evaluateCitizenLifecycle,
  GOAP_QUEUE_ORDER,
  GOAP_SIT_DINE,
  GOAP_HOTEL_CHECKIN,
  GOAP_WALK_PET,
  integrateCitizenNeeds,
} from '../src/sim/unified-agent-kernel.js';
import {
  createVehicleLedger,
  VEH_PARKED,
  VEH_DRIVING_MESO,
  VEH_DRIVING_MICRO,
  NarrowAlleyArbiter,
  evalHermiteTurnInto,
  solveStanleySteer,
  stepKinematicBicycle,
  canVehicleUseRoad,
} from '../src/sim/vehicle-ledger.js';
import { buildVehicleGeometries } from '../src/sim/traffic-models.js';
import {
  TX_MODE_PRIVATE_VEH,
  TX_MODE_MIKRO,
} from '../src/sim/trip-transactions.js';
import {
  bakeHumanAnimationTexture,
  EXTENDED_JAKARTA_PROFILES,
  resolveDynamicWardrobe,
  sampleBatHandWorldInto,
  UPPER_DOG_LEASH,
  UPPER_LUGGAGE_PULL,
  UPPER_FOOD_DRINK,
  UPPER_GATE_DOOR,
  JAKARTA_PROFILES,
  UPPER_CLIP_COUNT,
  TOTAL_BAT_CLIPS,
  BAT_WIDTH,
  BAT_HEIGHT,
} from '../src/sim/human-rig-bat.js';
import {
  createAnimalLedger,
  stepLeashCoupling,
  buildQuadrupedGeometry,
  ANIMAL_CAT,
  ANIMAL_DOG,
  ANIMAL_ST_FLEE,
  ANIMAL_ST_COWER,
  MAX_LEASH_LENGTH_M,
} from '../src/sim/animal-ecology.js';
import {
  createTrafficEventDirector,
  CITY_EVENT_FAMILIES,
  EVT_LOCALIZED_POWER_OUTAGE,
} from '../src/sim/traffic-events.js';

function _buildSyntheticRegistry() {
  const reg = new CitywideAffordanceRegistry(1024);
  const kinds = [
    AFF_HOME, AFF_HOME, AFF_HOME, AFF_APARTMENT, AFF_OFFICE, AFF_OFFICE,
    AFF_MALL, AFF_CAFE, AFF_HOTEL, AFF_SCHOOL, AFF_UNIVERSITY, AFF_MOSQUE, AFF_PARK,
  ];
  const regions = [
    [0, 0], [-3600, -800], [900, 1200], [-2800, 4800], [1100, 3600],
  ];
  let idx = 0;
  for (let ri = 0; ri < regions.length; ri++) {
    const [rx, rz] = regions[ri];
    for (let j = 0; j < 26; j++) {
      const k = kinds[(ri * 7 + j) % kinds.length];
      reg.addAffordance({
        osmId: `syn_${idx++}`,
        x: rx + ((j % 6) - 2.5) * 85,
        z: rz + (Math.floor(j / 6) - 2) * 85,
        kind: k,
        name: k === AFF_HOTEL ? `Hotel Jakarta ${idx}` : `Site ${idx}`,
        area: k === AFF_MALL || k === AFF_HOTEL ? 3200 : 420,
        floors: k === AFF_OFFICE || k === AFF_HOTEL ? 14 : 3,
      });
    }
  }
  return reg;
}

function _buildSyntheticRoadGraph(gridN = 10) {
  const edges = [];
  const edgeByKey = new Map();
  let id = 0;
  const step = 120;
  for (let gx = 0; gx < gridN; gx++) {
    for (let gz = 0; gz < gridN; gz++) {
      const x0 = (gx - gridN / 2) * step;
      const z0 = (gz - gridN / 2) * step;
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (const [dx, dz] of dirs) {
        const nx = gx + dx, nz = gz + dz;
        if (nx < 0 || nx >= gridN || nz < 0 || nz >= gridN) continue;
        const x1 = (nx - gridN / 2) * step;
        const z1 = (nz - gridN / 2) * step;
        const e = {
          i: id++,
          x0, z0, x1, z1,
          midX: (x0 + x1) * 0.5,
          midZ: (z0 + z1) * 0.5,
          L: step,
          spd: 11.5,
          w: (gx === 0 && dz !== 0) ? 3.4 : 7.2,
          nLanes: 2,
          bus: false,
          isToll: false,
          main: (gx % 3 === 0 || gz % 3 === 0),
          out: [],
          pl: { L: step, p: [[x0, z0], [x1, z1]] },
        };
        edges.push(e);
        edgeByKey.set(`${gx},${gz}->${nx},${nz}`, e);
      }
    }
  }
  for (let gx = 0; gx < gridN; gx++) {
    for (let gz = 0; gz < gridN; gz++) {
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = gx + dx, nz = gz + dz;
        const e = edgeByKey.get(`${gx},${gz}->${nx},${nz}`);
        if (!e) continue;
        for (const [dx2, dz2] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (dx2 === -dx && dz2 === -dz) continue;
          const nxt = edgeByKey.get(`${nx},${nz}->${nx + dx2},${nz + dz2}`);
          if (nxt) e.out.push(nxt);
        }
      }
    }
  }
  return edges;
}

test('1. 520k & 1M CitizenPopulationLedger: <80MB RAM, exact conservation, hotel guest/staff semantics & camera pan invariance', () => {
  const reg = _buildSyntheticRegistry();
  const store = createWorldStateStore({ maxLeases: 4096 });
  const wCtx = createWorldContext();
  wCtx.update({ dt: 0.1, simTimeSec: 100, hour: 12.25, dayMode: 'weekday' });

  /* Desktop 520,000 scale */
  const led520 = createCitizenLedger({ capacity: LIVING_DESKTOP_CITIZENS, maxActiveSlots: 1500, registry: reg, worldStore: store });
  led520.seedCitywide(reg, wCtx);
  const st520 = led520.getStats();
  assert.equal(st520.totalCitizens, LIVING_DESKTOP_CITIZENS);
  assert.equal(st520.indoorCount + st520.inTripCount + st520.casualtyCount, st520.totalCitizens, 'exact 520k population conservation');
  assert.ok(st520.memoryMB < 55, `520k SoA must stay < 55 MB (got ${st520.memoryMB} MB)`);

  /* Dedicated Hotel semantics: AFF_HOTEL is NEVER a permanent residential homeAffId */
  let hotelGuests = 0;
  for (let cid = 0; cid < 20000; cid++) {
    const hh = led520.householdId[cid];
    const hAff = reg.items[led520.households.homeAffId[hh]];
    if ((led520.flags[cid] & FLAG_HOTEL_GUEST) !== 0) {
      hotelGuests++;
    } else if (hAff) {
      assert.notEqual(hAff.kind, AFF_HOTEL, 'permanent resident household must never reside in AFF_HOTEL');
    }
  }
  assert.ok(hotelGuests > 50, `hotel guest cohort must populate transient stays (got ${hotelGuests})`);

  /* Strict camera-pan invariance across 5 distant districts */
  const beforeIndoor = led520.indoorCount;
  const beforeInTrip = led520.inTripCount;
  const cams = [[0, 0], [-3600, -800], [900, 1200], [-2800, 4800], [1100, 3600]];
  for (let i = 0; i < cams.length; i++) {
    led520.syncActiveWindow(cams[i][0], cams[i][1], 100 + i, {});
    assert.equal(led520.count, LIVING_DESKTOP_CITIZENS);
    assert.equal(led520.indoorCount, beforeIndoor, 'camera pan must NEVER evict indoor citizens');
    assert.equal(led520.inTripCount, beforeInTrip, 'camera pan must NEVER fabricate trips');
  }

  /* 1,000,000 logical scale memory & conservation ceiling (< 80 MB) */
  const led1M = createCitizenLedger({ capacity: 1000000, maxActiveSlots: 512, registry: reg });
  led1M.seedCitywide(reg, wCtx);
  const st1M = led1M.getStats();
  assert.equal(st1M.totalCitizens, 1000000);
  assert.equal(st1M.indoorCount + st1M.inTripCount + st1M.casualtyCount, 1000000, 'exact 1M population conservation');
  assert.ok(st1M.memoryMB < 80, `1,000,000 citizens SoA must fit < 80 MB RAM (got ${st1M.memoryMB} MB)`);
});

test('2. WorldStateStore, ResourceReservationLedger, SemanticObject & Authoritative Zero-Glow GPU Occupancy', () => {
  const store = createWorldStateStore({ maxLeases: 128 });
  const hAgent1 = makeEntityHandle(TYPE_CITIZEN, 101);
  const hAgent2 = makeEntityHandle(TYPE_CITIZEN, 202);
  const hSeat = makeEntityHandle(TYPE_SEAT, 77);
  assert.equal(getEntityType(hAgent1), TYPE_CITIZEN);
  assert.equal(getEntityIndex(hAgent1), 101);

  /* Atomic capacity=1 exclusivity: second citizen cannot steal an occupied seat */
  const tx1 = store.reservations.reserve(hSeat, hAgent1, ACT_DINE, 1, 30, 10);
  const tx2 = store.reservations.reserve(hSeat, hAgent2, ACT_DINE, 1, 30, 10);
  assert.ok(tx1 > 0, 'first reservation must succeed');
  assert.equal(tx2, 0, 'second reservation on full seat must fail atomically (RESV_NONE = 0)');
  assert.ok(store.reservations.approach(tx1, 20, 11));
  assert.ok(store.reservations.commit(tx1, 12, 40));

  /* Expiry & damage invalidation */
  const hBldg = makeEntityHandle(TYPE_BUILDING, 5);
  const tx3 = store.reservations.reserve(hBldg, hAgent2, ACT_WORK, 4, 10, 10);
  assert.ok(tx3 > 0);
  store.reservations.sweepExpired(25, 64);
  assert.equal(store.reservations.isHeld(tx3), false, 'expired lease must be swept cleanly');
  store.reservations.invalidateEntity(hSeat, 5, 26);
  assert.equal(store.reservations.isHeld(tx1), false, 'destroyed entity must invalidate all leases');

  /* SemanticObject 16-field contract & 5-waktu mosque prayer windows */
  const reg = _buildSyntheticRegistry();
  const sem = reg.getSemanticObject(0);
  assert.ok(sem && sem.entityId > 0 && sem.supportedActions > 0 && sem.capacity >= 1);
  assert.ok(isMosquePrayerWindow(12.15, false) > 0.5, 'Dzuhur prayer window active');
  assert.ok(isMosquePrayerWindow(18.10, false) > 0.5, 'Maghrib prayer window active');
  assert.equal(isMosquePrayerWindow(9.30, false), 0, 'non-prayer morning outside window');

  /* Authoritative GPU Occupancy: 0 occupants -> 0 window glow; power outage -> 0 window glow! */
  const wCtx = createWorldContext();
  wCtx.update({ dt: 0.1, simTimeSec: 50, hour: 20.5, dayMode: 'weekday' });
  const led = createCitizenLedger({ capacity: 64, maxActiveSlots: 32, registry: reg, worldStore: store });
  led.seedCitywide(reg, wCtx);
  const mockBID = new Map(reg.items.map((a, i) => [a.osmId, i + 1]));
  const mockCtx = { BID: mockBID, ENV: { hour: 20.5 }, U: { uBldgOccTex: { value: null } }, worldContext: wCtx };
  const occGpu = createBuildingOccupancyGpu(mockCtx, reg);
  const texData = occGpu.texture.image.data;

  // Evict everyone from building #0 -> its authoritative occupancy MUST be 0 -> 0 window glow!
  const b0 = reg.items[0];
  for (let cid = 0; cid < led.count; cid++) {
    if (led.insideAffId[cid] === b0.id) led.exitBuilding(cid);
  }
  occGpu.markDirty();
  occGpu.update(wCtx, 1.0);
  assert.equal(texData[1 * 4], 0, 'empty building MUST have 0 authoritative window glow (no fake 0.62*schedOcc!)');

  // Populate building #1, confirm glow > 0, then trigger power outage -> glow drops to 0!
  const b1 = reg.items[1];
  for (let cid = 0; cid < 12; cid++) led.enterBuilding(cid, b1.id, 50, 300);
  occGpu.markDirty();
  occGpu.update(wCtx, 1.0);
  assert.ok(texData[2 * 4] > 0, 'occupied building at 20:30 must emit live window glow');
  wCtx.addOutageZone({ id: 'test_blackout', x: b1.x, z: b1.z, radius: 200, strength: 1.0 });
  occGpu.markDirty();
  occGpu.update(wCtx, 1.0);
  assert.equal(texData[2 * 4], 0, 'building inside localized power outage must go dark immediately');
});

test('3. Unified 9-Stage NPC AI Lifecycle & 4-Step Bounded GOAP', () => {
  const wCtx = createWorldContext();
  wCtx.update({ dt: 0.1, simTimeSec: 120, hour: 12.3, dayMode: 'weekday' });
  const outNeeds = {};
  integrateCitizenNeeds(0x4C7F4CB2, 120, 'work_shift', 12.3, outNeeds);
  assert.ok(outNeeds.hunger > 0.35, 'hunger need must increase during lunch work shift');

  /* Hungry resident/shopper at lunch (high hunger packed in byte 1 = 0xFF) -> GOAP dine_fnb */
  const hungryPacked = (0x40 << 24) | (0x30 << 16) | (0xF8 << 8) | 0xA0;
  const outPlan = {};
  evaluateCitizenLifecycle({ arch: 3, seed: 1234, needsPacked: hungryPacked, _distToGoalM: 120 }, { hour: 12.3, lunchK: 1.0, dayMode: 0 }, 0, outPlan);
  assert.equal(outPlan.goalKey, 'dine_fnb');
  assert.ok(outPlan.stepCount >= 3 && outPlan.stepCount <= 4, 'bounded GOAP plan must emit 3..4 steps');
  assert.equal(outPlan.steps[1], GOAP_QUEUE_ORDER, 'hungry diner queues & orders via GOAP');
  assert.equal(outPlan.steps[2], GOAP_SIT_DINE);

  /* Hotel guest at night -> GOAP hotel_stay + GOAP_HOTEL_CHECKIN */
  const hotelPlan = {};
  evaluateCitizenLifecycle({ arch: 3, seed: 777, isHotelGuest: true, needsPacked: 0x30302030 }, { hour: 22.0, lateNight: 0.8 }, 0, hotelPlan);
  assert.equal(hotelPlan.goalKey, 'hotel_stay');
  assert.equal(hotelPlan.steps[1], GOAP_HOTEL_CHECKIN, 'hotel guest must plan hotel check-in step');

  /* Morning dog owner -> GOAP walk_pet */
  const petPlan = {};
  evaluateCitizenLifecycle({ arch: 4, seed: 99, hasDog: true, needsPacked: 0x403020D0 }, { hour: 6.8, dayMode: 2, rain: 0 }, 0, petPlan);
  assert.equal(petPlan.goalKey, 'walk_pet');
  assert.equal(petPlan.steps[0], GOAP_WALK_PET, 'morning dog owner plans LEASH_WALK');
});

test('4. PersistentVehicleLedger, 64-Hub Router, 1:1 Surface Bays, Ackermann aWheelPivot, Kinematic Bicycle & NarrowAlleyArbiter', () => {
  const edges = _buildSyntheticRoadGraph(10);
  const bays = Array.from({ length: 400 }, (_, i) => ({
    x: ((i % 20) - 10) * 50,
    z: (Math.floor(i / 20) - 10) * 50,
    yaw: 0,
    kind: i % 3 === 0 ? 'moto' : 'car',
  }));
  const vLed = createVehicleLedger({ capacity: 12000 });
  const seedRes = vLed.seedCitywide({ edges, parkedBays: bays, targetCount: 12000 });
  assert.equal(seedRes.count, 12000);
  assert.equal(seedRes.parkedCount + seedRes.mesoCount + seedRes.microCount, 12000, 'exact vehicle conservation at seed');
  assert.ok(seedRes.hubCount > 0 && seedRes.hubBuildMs < 150, `64-hub table built fast (${seedRes.hubBuildMs.toFixed(1)} ms)`);

  /* 1:1 surface bay departure clears bay, return re-occupies bay */
  let parkedBayVid = -1;
  for (let i = 0; i < 400; i++) {
    if (vLed.vehState[i] === VEH_PARKED) { parkedBayVid = i; break; }
  }
  assert.ok(parkedBayVid >= 0);
  vLed.consumeDirtyBays(() => {});
  assert.equal(vLed.departVehicle(parkedBayVid, 0, 100), true);
  assert.equal(vLed.vehState[parkedBayVid], VEH_DRIVING_MESO);
  let sawEmpty = false;
  vLed.consumeDirtyBays((bi, occ) => { if (bi === parkedBayVid && !occ) sawEmpty = true; });
  assert.equal(sawEmpty, true, 'departing vehicle must emit 1:1 empty surface bay update');

  vLed.parkVehicle(parkedBayVid, 300, 120);
  let sawRestored = false;
  vLed.consumeDirtyBays((bi, occ) => { if (bi === parkedBayVid && occ) sawRestored = true; });
  assert.equal(sawRestored, true, 'parking vehicle must restore 1:1 surface bay occupancy');

  /* Step Meso 20 ticks -> exact conservation */
  for (let t = 0; t < 20; t++) vLed.stepMeso(100 + t * 0.5, 0.5, { hour: 8.2, morningCommute: 0.9, rain: 0 });
  const vAud = vLed.getAudit();
  assert.equal(vAud.conservationDelta, 0, 'Meso traffic ticks must strictly conserve vehicle count');

  /* Road-width feasibility & NarrowAlleyArbiter */
  assert.equal(canVehicleUseRoad('car', 2.2, false, false), false, '4-wheel car must be barred from <2.6m motor-only gang');
  assert.equal(canVehicleUseRoad('moto', 2.2, false, false), true, 'motorcycle can use 2.2m gang');
  const arbiter = new NarrowAlleyArbiter(4.3);
  const alleyA = { w: 3.4, oneway: false, pl: { p: [[0, 0], [80, 0]] } };
  const alleyB = { w: 3.4, oneway: false, pl: { p: [[80, 0], [0, 0]] } };
  assert.equal(arbiter.requestEntry(alleyA, 10, 1.0, false), true);
  assert.equal(arbiter.requestEntry(alleyB, 20, 1.1, false), false, 'opposing car must yield in narrow 3.4m two-way gang');
  arbiter.release(alleyA, 10, 2.0);
  assert.equal(arbiter.requestEntry(alleyB, 20, 2.1, false), true, 'opposing car proceeds once alley clears');

  /* Nonholonomic Kinematic Bicycle + C1 Hermite turn connector */
  const st = { x: 0, z: 0, yaw: 0, steer: 0, wheelPhase: 0 };
  stepKinematicBicycle(st, 0, 0.45, 0.25, 2.68, 0.52, 0.32);
  assert.equal(st.x, 0); assert.equal(st.z, 0); assert.equal(st.yaw, 0, 'stationary vehicle must NEVER rotate or slide laterally');
  for (let k = 0; k < 20; k++) {
    const cmd = solveStanleySteer(st.x, st.z, st.yaw, 6.0, 20, -10, 0, -1, 0.52, 1.6);
    stepKinematicBicycle(st, 6.0, cmd, 0.05, 2.68, 0.52, 0.32);
  }
  assert.ok(st.yaw > 0.2 && st.wheelPhase > 15, 'moving bicycle must turn smoothly with wheelPhase spin');
  const hOut = [0, 0, 0, 0];
  evalHermiteTurnInto(0, 0, 1, 0, 12, -12, 0, -1, 16, 0.5, hOut);
  assert.ok(Number.isFinite(hOut[0]) && Math.abs(Math.hypot(hOut[2], hOut[3]) - 1) < 1e-4);

  /* Ackermann aWheelPivot baked across ALL 86 VGEO geometries */
  const fillAttr = (g, n, sz, v) => {
    const c = g.attributes.position.count, a = new Float32Array(c * sz);
    for (let i = 0; i < c; i++) for (let k = 0; k < sz; k++) a[i * sz + k] = v[k];
    g.setAttribute(n, new THREE.BufferAttribute(a, sz));
  };
  const colorize = (g, fn) => fillAttr(g, 'color', 3, fn());
  const vgeo = buildVehicleGeometries({ colorize, fillAttr });
  let totalG = 0, steeredG = 0;
  for (const g of Object.values(vgeo)) {
    if (!g?.attributes?.position) continue;
    totalG++;
    const p = g.attributes.aWheelPivot;
    assert.ok(p && p.itemSize === 4, 'every VGEO geometry must carry vec4 aWheelPivot');
    for (let i = 3; i < p.array.length; i += 4) if (p.array[i] > 1.5) { steeredG++; break; }
  }
  assert.ok(totalG >= 80 && steeredG >= 50, `expected >=80 VGEO & >=50 front-steered (got ${totalG}/${steeredG})`);
});

test('5. Multimodal, Extended 12-Bone BAT, Animal Ecology (LEASH_WALK <= 1.65m), 11-Family Event Director & Alien Tripod Coupling', () => {
  assert.equal(TX_MODE_PRIVATE_VEH, 4);
  assert.equal(TX_MODE_MIKRO, 5);

  /* Extended 4x 12-bone BAT overlays packed inside exact 256x128 RGBA16F texture (0 extra VRAM!) */
  assert.equal(JAKARTA_PROFILES.length, 18);
  assert.equal(EXTENDED_JAKARTA_PROFILES.length, 8);
  assert.equal(UPPER_CLIP_COUNT, 8);
  assert.equal(TOTAL_BAT_CLIPS, 20);
  const bat = bakeHumanAnimationTexture();
  assert.equal(bat.byteLength, BAT_WIDTH * BAT_HEIGHT * 4 * 2);
  const handPos = [0, 0, 0];
  sampleBatHandWorldInto(bat.halfData, 1, 0.25, 10, 0.2, 20, 0, 1.0, true, handPos);
  assert.ok(Number.isFinite(handPos[0]) && handPos[1] > 0.5 && handPos[1] < 1.8);
  const wd = resolveDynamicWardrobe(13, 12, 0.4, false);
  assert.equal(wd.upperOverlay, UPPER_DOG_LEASH);
  assert.equal(wd.wearRainGear, true);
  assert.equal(UPPER_LUGGAGE_PULL, 10);
  assert.equal(UPPER_FOOD_DRINK, 11);
  assert.equal(UPPER_GATE_DOOR, 12);

  /* Animal Ecology: 2,400 cats+dogs, LEASH_WALK <= 1.65m, sculpted quadruped geo, Alien Tripod pre-rift flee! */
  const reg = _buildSyntheticRegistry();
  const ani = createAnimalLedger({ capacity: 2400 });
  const aSeed = ani.seedCitywide(reg, null);
  assert.equal(aSeed.count, 2400);
  assert.ok(aSeed.cats > 800 && aSeed.dogs > 500, `must seed both cats & dogs (cats=${aSeed.cats}, dogs=${aSeed.dogs})`);

  const lOut = { x: 0, z: 0, yaw: 0, speed: 0, dist: 0 };
  stepLeashCoupling(10, 0, 0, 0, 0, 0, 1.3, 0.1, false, lOut);
  assert.ok(lOut.dist <= MAX_LEASH_LENGTH_M + 1e-4, `leash inextensibility <= 1.65m (got ${lOut.dist})`);

  const qGeo = buildQuadrupedGeometry();
  assert.ok(qGeo.attributes.position.count > 60 && qGeo.attributes.aPart, 'sculpted quadruped geometry must have aPart');

  /* Alien Tripod pre-rift reaction: nearby animals immediately flee/cower! */
  ani.posX[0] = 100; ani.posZ[0] = 100;
  ani.step(0.1, 10, { hour: 8, rain: 0 }, { tripods: [{ alive: true, x: 115, z: 100 }], camX: 100, camZ: 100 });
  assert.ok(ani.state[0] === ANIMAL_ST_FLEE || ani.state[0] === ANIMAL_ST_COWER, 'animal near 38m Alien Tripod must bolt or cower');

  /* 11-Family Citywide Procedural Event Director + Localized Power Outage WorldContext coupling */
  assert.equal(CITY_EVENT_FAMILIES.length, 11);
  const wCtx = createWorldContext();
  wCtx.update({ dt: 0.1, simTimeSec: 10, hour: 20.0, dayMode: 'weekday' });
  const evDir = createTrafficEventDirector({ edges: _buildSyntheticRoadGraph(4), enabled: true });
  const outEv = evDir.triggerCityEvent(EVT_LOCALIZED_POWER_OUTAGE, { x: 50, z: 50, radius: 180, duration: 60, wCtx });
  assert.ok(outEv && outEv.active);
  assert.equal(wCtx.isOutageAt(50, 50), true, 'LOCALIZED_POWER_OUTAGE event must black out WorldContext at target block');

  /* Source-level verification: retired shortcuts stay dead! */
  const trSrc = fs.readFileSync(new URL('../src/sim/traffic.js', import.meta.url), 'utf8');
  const scsSrc = fs.readFileSync(new URL('../src/sim/station-commuter-sim.js', import.meta.url), 'utf8');
  const flSrc = fs.readFileSync(new URL('../src/loop/frame-loop.js', import.meta.url), 'utf8');
  assert.ok(!trSrc.includes('_camRingRebalAcc'), 'legacy 0.5s camera-ring vehicle rebalancer must stay purged');
  assert.ok(!scsSrc.includes('railTrainId = -2'), 'legacy underground MRT -2 hack must stay replaced by Ratangga schedule');
  assert.ok(!flSrc.includes('quake?.active?.()'), 'dead quake.active() check in frame-loop.js must stay fixed');
});
