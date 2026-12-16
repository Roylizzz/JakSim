import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  CitywideAffordanceRegistry,
  classifyBuildingAffordance,
  registerWorldSeat,
  registerWorldInteraction,
  registerWorldVenue,
  AFF_CAFE,
  AFF_OFFICE,
  AFF_HOME,
  AFF_APARTMENT,
  AFF_RUKO,
  AFF_MALL,
  AFF_MARKET,
  AFF_MINIMARKET,
  AFF_SCHOOL,
  AFF_HOSPITAL,
  AFF_MOSQUE,
  AFF_CIVIC,
  AFF_STATION,
} from '../src/sim/citywide-world-intelligence.js';
import {
  createWorldContext,
  EVENT_MODE_RAMADAN,
  EVENT_MODE_LEBARAN,
  EVENT_MODE_GBK_MATCH,
  EVENT_MODE_SAT_NIGHTLIFE,
} from '../src/sim/world-context.js';
import { computeBuildingOccTexel, createBuildingOccupancyGpu } from '../src/sim/building-occupancy-gpu.js';
import { bindSegments } from '../src/ui/hud-panels.js';
import {
  JAKARTA_PROFILES,
  resolveJakartaProfile,
  UPPER_DINE,
  UPPER_CARRY_TRAY,
  UPPER_WORK_GUARD,
  TOTAL_BAT_CLIPS,
  UPPER_CLIP_COUNT,
  createHumanPropGeometries,
} from '../src/sim/human-rig-bat.js';
import { CellGeometryBuilder } from '../src/world/buildings/place-streamer.js';

test('1. Affordance classification & bespoke/procedural anchor dedup (McD Thamrin + PlaceStreamer single source)', () => {
  assert.equal(
    classifyBuildingAffordance({ n: "Gedung Jaya Thamrin · McDonald's Thamrin Jaya (Perempatan Sarinah)", h: 46 }),
    AFF_CAFE,
    'McDonald\'s Thamrin Jaya must classify as AFF_CAFE (not hijacked by Perempatan Sarinah)',
  );

  // Idempotent spatial dedup for seats, interactions, and venues
  const ctx = { WORLD_ANCHORS: { seats: [], interactions: [], venues: [], pklSpots: [] } };
  assert.equal(registerWorldSeat(ctx, { x: -535, y: 0.62, z: 353, yaw: 1.5, kind: 'cafe_chair', tableId: 't0', venueOsmId: 'w155111929:mcd' }), true);
  assert.equal(registerWorldSeat(ctx, { x: -535.02, y: 0.62, z: 353.01, yaw: 1.5, kind: 'cafe_chair', tableId: 't0' }), false, 'duplicate seat within 0.25m grid must dedupe');
  assert.equal(registerWorldInteraction(ctx, { kind: 'guard_post', x: -520, y: 0.24, z: 340, yaw: 0 }), true);
  assert.equal(registerWorldInteraction(ctx, { kind: 'guard_post', x: -520.05, y: 0.24, z: 340.05, yaw: 0 }), false);
  assert.equal(registerWorldVenue(ctx, { osmId: 'w155111929:mcd', x: -519.38, y: 0.24, z: 338.07, kind: AFF_CAFE, openH: 0, closeH: 24 }), true);
  assert.equal(registerWorldVenue(ctx, { osmId: 'w155111929:mcd', x: -519.38, y: 0.24, z: 338.07, kind: AFF_CAFE }), false);

  // Single-source procedural anchor publication from PlaceStreamer CellGeometryBuilder.addPrim
  const pre = {
    byName: {
      cafePatioCluster: { id: 0, matIdx: 4, vCount: 1, iCount: 1 },
      wartegBenchTable: { id: 1, matIdx: 4, vCount: 1, iCount: 1 },
      guardBooth: { id: 2, matIdx: 0, vCount: 1, iCount: 1 },
      atmBooth: { id: 3, matIdx: 1, vCount: 1, iCount: 1 },
      cart: { id: 4, matIdx: 4, vCount: 1, iCount: 1 },
    },
    list: [],
  };
  const bld = new CellGeometryBuilder(pre, ctx);
  bld.addPrim('cafePatioCluster', 100, 0.24, 200, 0, 1, 1, 1, [1, 1, 1]);
  bld.addPrim('wartegBenchTable', 110, 0.24, 200, 0, 1, 1, 1, [1, 1, 1]);
  bld.addPrim('guardBooth', 120, 0.24, 200, 0, 1, 1, 1, [1, 1, 1]);
  bld.addPrim('atmBooth', 130, 0.24, 200, 0, 1, 1, 1, [1, 1, 1]);
  bld.addPrim('cart', 140, 0.24, 200, 0, 1, 1, 1, [1, 1, 1]);

  assert.equal(ctx.WORLD_ANCHORS.seats.length, 5, '1 manual + 2 cafePatioCluster + 2 wartegBenchTable seats');
  assert.equal(ctx.WORLD_ANCHORS.interactions.length, 4, '1 manual + guard_post + atm + pkl_cart interactions');
  assert.equal(ctx.WORLD_ANCHORS.pklSpots.length, 1, 'cart must also register into pklSpots');

  // Registry ingests venues & interactions with O(1) spatial query
  const reg = new CitywideAffordanceRegistry(256);
  assert.equal(reg.ingestWorldVenues(ctx.WORLD_ANCHORS.venues), 1);
  assert.equal(reg.ingestInteractions(ctx.WORLD_ANCHORS.interactions), 4);
  const nearGuards = reg.queryInteractionsNear(120, 200, 30, 'guard_post', []);
  assert.equal(nearGuards.length, 1);
});

test('2. Orthogonal Jakarta Calendar eventModes (Ramadan, Lebaran, GBK, Sat Nightlife) + Living Building GPU Occupancy Texel', () => {
  const wCtx = createWorldContext({ hour: 10.5, dayMode: 'work', eventMode: 'none' });
  const offAff = { kind: AFF_OFFICE, x: -500, z: 340, capacity: 120, occCount: 90, destroyed: false, burning: false };
  const mcdAff = { kind: AFF_CAFE, x: -519, z: 338, capacity: 95, occCount: 45, openH: 0, closeH: 24, destroyed: false, burning: false };
  const homAff = { kind: AFF_HOME, x: 500, z: 500, capacity: 6, occCount: 4, destroyed: false, burning: false };
  const out = new Uint8Array(4);

  // Office busy at 10:30 weekday, dark late night, and completely dark when destroyed/blackout!
  computeBuildingOccTexel(offAff, wCtx, out);
  const offDayOcc = out[0];
  assert.ok(offDayOcc > 160, `office at 10:30 weekday should have high occ, got ${offDayOcc}`);
  assert.equal(out[3], 255);

  wCtx.update({ hour: 23.5, dayMode: 'work', eventMode: 'none' });
  computeBuildingOccTexel(offAff, wCtx, out);
  assert.ok(out[0] < offDayOcc, 'office occupancy must drop late at night');

  // 24h McD Thamrin stays warmly active at 02:30 AM!
  wCtx.update({ hour: 2.5, dayMode: 'work', eventMode: 'none' });
  computeBuildingOccTexel(mcdAff, wCtx, out);
  assert.ok(out[2] > 140 && out[3] === 255, `24h McD ground activity must stay lit at 02:30, got B=${out[2]} A=${out[3]}`);

  // Ramadan Sahur (03:30) boosts residential lighting; Iftar (18:15) peaks iftarK!
  wCtx.update({ hour: 3.5, dayMode: 'work', eventMode: EVENT_MODE_RAMADAN });
  assert.ok(wCtx.sahurK > 0.7, `Ramadan 03:30 must activate sahurK, got ${wCtx.sahurK}`);
  computeBuildingOccTexel(homAff, wCtx, out);
  const sahurHomeOcc = out[0];
  wCtx.update({ hour: 3.5, dayMode: 'work', eventMode: 'none' });
  computeBuildingOccTexel(homAff, wCtx, out);
  assert.ok(sahurHomeOcc > out[0], 'Ramadan Sahur must raise residential window occupancy over normal 03:30');

  wCtx.update({ hour: 18.2, dayMode: 'work', eventMode: EVENT_MODE_RAMADAN });
  assert.ok(wCtx.iftarK > 0.8);
  wCtx.update({ hour: 7.0, dayMode: 'work', eventMode: EVENT_MODE_LEBARAN });
  assert.ok(wCtx.eidPrayerK > 0.8 && wCtx.lebaranK === 1);
  wCtx.update({ hour: 18.0, dayMode: 'work', eventMode: EVENT_MODE_GBK_MATCH });
  assert.ok(wCtx.gbkIngressK > 0.8);
  wCtx.update({ hour: 21.5, dayMode: 'work', eventMode: EVENT_MODE_SAT_NIGHTLIFE });
  assert.ok(wCtx.satNightK > 0.8);

  // Disaster / blackout zeroes occupancy & open status!
  offAff.destroyed = true;
  computeBuildingOccTexel(offAff, wCtx, out);
  assert.deepEqual(Array.from(out), [0, 0, 0, 0], 'destroyed building must zero GPU occupancy texel');
});

test('3. 18 Jakarta Profiles, 20-Slot BAT, Held Prop Geos, and Strict Vertex-Only uBldgOccTex Sampler Budget', () => {
  assert.equal(JAKARTA_PROFILES.length, 18);
  assert.equal(UPPER_DINE, 6);
  assert.equal(UPPER_CARRY_TRAY, 7);
  assert.equal(UPPER_WORK_GUARD, 8);
  assert.equal(UPPER_CLIP_COUNT, 8);
  assert.equal(TOTAL_BAT_CLIPS, 20);

  const seen = new Set();
  for (let arch = 0; arch <= 8; arch++) {
    for (let s = 1; s <= 120; s++) seen.add(resolveJakartaProfile(s * 17, arch).key);
  }
  assert.equal(seen.size, 18, `all 18 Jakarta profiles must be reachable deterministically, got ${seen.size}`);

  const props = createHumanPropGeometries();
  for (const g of [props.bagGeo, props.trayGeo, props.gearGeo]) {
    assert.ok(g.index && g.attributes.position.count > 0);
    assert.equal(g.attributes.uv, undefined, 'held prop geos must omit uv for light footprint');
    g.dispose();
  }

  // Hardware invariant: uBldgOccTex MUST NEVER be declared in fragmentShader (keeps buildingMat at 15/16 samplers!)
  const bldMatSrc = fs.readFileSync(new URL('../src/world/buildings/building-mat.js', import.meta.url), 'utf8');
  const tkSrc = fs.readFileSync(new URL('../src/world/landmarks/toolkit.js', import.meta.url), 'utf8');
  const osmSrc = fs.readFileSync(new URL('../src/world/buildings/osm-buildings.js', import.meta.url), 'utf8');
  const tjSrc = fs.readFileSync(new URL('../src/world/landmarks/thamrin-jaya.js', import.meta.url), 'utf8');
  const pedsSrc = fs.readFileSync(new URL('../src/sim/trains-peds-life.js', import.meta.url), 'utf8');

  const agBlockStart = tkSrc.indexOf("patch(m, 'archGlassMerged'");
  assert.ok(agBlockStart > 0, 'archGlassMerged material block must exist in toolkit.js');
  const agBlock = tkSrc.slice(agBlockStart, agBlockStart + 4500);
  const agFragIdx = agBlock.indexOf('sh.fragmentShader');
  assert.ok(agFragIdx > 0, 'archGlassMerged must have fragmentShader section');
  const agVertPart = agBlock.slice(0, agFragIdx);
  const agFragPart = agBlock.slice(agFragIdx);

  assert.match(bldMatSrc, /vertexShader[\s\S]*uniform sampler2D uBldgOccTex;[\s\S]*flat varying vec4 vBldgOcc;/);
  assert.doesNotMatch(bldMatSrc, /fragmentShader[\s\S]*sampler2D uBldgOccTex/, 'buildingMat must NOT add a fragment sampler');
  assert.match(agVertPart, /uniform sampler2D uBldgOccTex;[\s\S]*flat varying vec4 vBldgOcc;/, 'archGlassMerged vertexShader must sample uBldgOccTex');
  assert.doesNotMatch(agFragPart, /sampler2D uBldgOccTex/, 'archGlassMerged must NOT add a fragment sampler');
  assert.match(osmSrc, /r\.lm\?\.kind === 'own'[\s\S]*WORLD_B_EXTRA_BLDG\.push/, 'own:true bespoke landmarks must register into WORLD_B_EXTRA_BLDG');
  assert.match(osmSrc, /BESPOKE_DET_IDS/, 'osm-buildings.js must export BESPOKE_DET_IDS');
  assert.match(tjSrc, /w155111929:mcd/, 'thamrin-jaya.js must register McDonald\'s Thamrin Jaya sub-venue & seats');
  assert.match(pedsSrc, /ingestBespokeBuildings\(ctx\.WORLD_B_EXTRA_BLDG \|\| \[\], ctx\.PARCEL_STORE \|\| null/, 'trains-peds-life.js must pass PARCEL_STORE as 2nd arg to ingestBespokeBuildings');
});

test('4. bindSegments preserves string eventMode values & bldgOccGpu LUT is bit-exact and fast', () => {
  // 1) bindSegments must preserve both string ('ramadan', 'gbk_match') and numeric ('0', '1', '2') data-v values!
  const listeners = new Map();
  const makeBtn = (v, pressed = false) => {
    const attrs = { 'aria-pressed': String(pressed) };
    return {
      dataset: { v },
      getAttribute: (k) => attrs[k] ?? null,
      setAttribute: (k, val) => { attrs[k] = String(val); },
    };
  };
  const btns = [makeBtn('none', true), makeBtn('ramadan'), makeBtn('gbk_match'), makeBtn('2')];
  const fakeEl = {
    querySelectorAll: () => btns,
    style: { props: {}, setProperty(k, v) { this.props[k] = v; } },
  };
  const picked = [];
  const fakeCtx = {
    $: () => fakeEl,
    resources: { getScope: () => ({ trackListener: (el, ev, fn) => listeners.set(el, fn) }) },
  };
  bindSegments(fakeCtx, '#evtm', (val) => picked.push(val));
  listeners.get(btns[1])();
  listeners.get(btns[2])();
  listeners.get(btns[3])();
  assert.deepEqual(picked, ['ramadan', 'gbk_match', 2], 'bindSegments must pass strings as strings and numbers as numbers');

  // 2) bldgOccGpu LUT fast path must match computeBuildingOccTexel bit-for-bit across all 13 string AFF_* kinds + 20k scale!
  const allKinds = [
    AFF_HOME, AFF_APARTMENT, AFF_RUKO, AFF_OFFICE, AFF_MALL, AFF_MARKET,
    AFF_CAFE, AFF_MINIMARKET, AFF_SCHOOL, AFF_HOSPITAL, AFF_MOSQUE, AFF_CIVIC, AFF_STATION,
  ];
  const items = [];
  const bid = new Map();
  const N = 20000;
  for (let i = 0; i < N; i++) {
    const osmId = `w${i}`;
    bid.set(osmId, i);
    items.push({
      osmId,
      kind: allKinds[i % allKinds.length],
      capacity: 12,
      occCount: i % 97 === 0 ? 5 : 0,
      openH: i === 6 ? 0 : -1,
      closeH: i === 6 ? 24 : -1,
      destroyed: false,
      burning: false,
      x: 0,
      z: 0,
    });
  }
  const gpu = createBuildingOccupancyGpu({ BID: bid, U: { uBldgOccTex: { value: null }, uBldgOccOn: { value: 0 } } }, { items });
  const wCtx = createWorldContext();
  wCtx.update({ hour: 20.2, dayMode: 1, eventMode: EVENT_MODE_RAMADAN });
  gpu.update(wCtx, 1.0);
  const exact = new Uint8Array(4);
  const texData = gpu.texture.image.data;
  for (let i = 0; i < 400; i++) {
    computeBuildingOccTexel(items[i], wCtx, exact);
    const o = i * 4;
    assert.deepEqual(
      [texData[o], texData[o + 1], texData[o + 2], texData[o + 3]],
      Array.from(exact),
      `fid=${i} kind=${items[i].kind} fast-path LUT texel must match computeBuildingOccTexel bit-for-bit`,
    );
  }
  const audGlobal = gpu.getAudit();
  assert.ok(audGlobal.avgOfficeOcc > 0.05 && audGlobal.avgOfficeOcc < 0.6, `avgOfficeOcc at 20:12 must be non-zero realistic evening level, got ${audGlobal.avgOfficeOcc}`);
  assert.ok(audGlobal.avgRetailOcc > 0.25, `avgRetailOcc at 20:12 Ramadan must be active, got ${audGlobal.avgRetailOcc}`);
  assert.ok(audGlobal.avgHomeOcc > 0.45, `avgHomeOcc at 20:12 must be warm residential evening, got ${audGlobal.avgHomeOcc}`);
  assert.ok(audGlobal.avgHomeOcc > audGlobal.avgOfficeOcc, 'at 20:12 residential occupancy must exceed office occupancy');
  // Steady-state update (only 1 building occCount changes) must be ultra-fast (< 5 ms)!
  items[10].occCount = 8;
  gpu.update(wCtx, 0.8);
  const aud = gpu.getAudit();
  assert.ok(aud.lastUpdateMs < 5.0, `steady-state incremental bldgOccGpu update must be fast, got ${aud.lastUpdateMs}ms`);
  gpu.dispose();
});
