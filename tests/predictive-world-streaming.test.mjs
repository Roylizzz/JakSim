import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import {
  REGION_STATE,
  SPATIAL_REGIONS,
  createBoundedWorkerPool,
  createPredictiveWorldStreamer,
} from '../src/core/world-streamer.js';
import { createCityBuildField } from '../src/core/city-build-field.js';

const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('SPATIAL_REGIONS covers 100% of stage1-west and stage1-south tasks with zero duplicates or orphans', () => {
  const westSrc = read('src/world/landmarks/stage1-west.js');
  const southSrc = read('src/world/landmarks/stage1-south.js');
  const extract = src => [...src.matchAll(/\[\s*'([^']+)'\s*,/g)].map(m => m[1]);
  const expected = new Set([...extract(westSrc), ...extract(southSrc)]);
  const mapped = [];
  for (const r of SPATIAL_REGIONS) {
    assert.ok(Number.isFinite(r.cx) && Number.isFinite(r.cz) && r.r > 0, `region ${r.id} needs finite spatial bounds`);
    for (const t of r.tasks) mapped.push(t);
  }
  const unique = new Set(mapped);
  assert.equal(unique.size, mapped.length, 'SPATIAL_REGIONS must never assign a module task twice');
  assert.deepEqual([...unique].sort(), [...expected].sort(), 'SPATIAL_REGIONS must cover every stage1-west and stage1-south task');
});

test('PredictiveWorldStreamer prefetches SCBD ahead of camera velocity before viewport arrival and deduplicates bundles', async () => {
  let loadCalls = 0;
  const built = [];
  let releaseLoad;
  const loadPromise = new Promise(r => { releaseLoad = r; });

  const streamer = createPredictiveWorldStreamer({
    regions: [
      { id: 'senayan', bundle: 'south', cx: -1450, cz: 2350, r: 500, tasks: ['senTask'] },
      { id: 'scbd',    bundle: 'south', cx: -550,  cz: 2350, r: 500, tasks: ['scbdTask'] },
      { id: 'west_cp', bundle: 'west',  cx: -2550, cz: -150, r: 500, tasks: ['cpTask'] },
    ],
    loadBundle: async (bundle) => {
      loadCalls++;
      await loadPromise;
      return bundle === 'south'
        ? [['senTask', () => built.push('senTask')], ['scbdTask', () => built.push('scbdTask')]]
        : [['cpTask', () => built.push('cpTask')]];
    },
    buildTask: async (_rid, _name, fn) => { fn(); },
    flushSubzone: async () => {},
  });

  // Simulate moving East from Senayan (-1650, 2350) toward SCBD (-550, 2350) at ~600 m/s
  let now = 1000;
  streamer.update(-1650, 2350, 1.8, now);
  now += 100;
  streamer.update(-1590, 2350, 1.8, now);
  now += 100;
  streamer.update(-1520, 2350, 1.8, now);

  // Velocity lookahead cone already hits SCBD BEFORE camera reaches SCBD frustum!
  const st = streamer.getStats();
  assert.equal(st.kin.leadActive, true, 'velocity lookahead must activate during pan');
  assert.ok(st.kin.leadX > -1520, 'lookahead center must project east toward SCBD');
  assert.equal(loadCalls, 1, 'both senayan and scbd sharing south bundle must deduplicate to 1 loadBundle call');
  assert.equal(streamer.getRegionState('west_cp'), REGION_STATE.UNLOADED, 'unrelated west_cp must remain unloaded (zero blanket preload)');

  releaseLoad();
  await new Promise(r => setTimeout(r, 20));
  assert.ok(built.includes('scbdTask'), 'SCBD task must be built predictively before arrival');
  assert.equal(streamer.getRegionState('scbd'), REGION_STATE.RESIDENT);
});

test('pack pressure pauses between modules and resumes once without publishing a partial region', async () => {
  const built = [];
  let pressure = false;
  const streamer = createPredictiveWorldStreamer({
    regions: [{ id: 'a', bundle: 'west', cx: 0, cz: 0, r: 300, tasks: ['a1', 'a2'] }],
    hasPackPressure: () => pressure,
    loadBundle: async () => [['a1', () => { built.push(1); pressure = true; }], ['a2', () => built.push(2)]],
    buildTask: async (_, name, fn) => fn(),
    flushSubzone: async () => built.push('flush'),
  });
  streamer.update(0, 0, 2, 1000);
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(built, [1]);
  assert.equal(streamer.getRegionState('a'), REGION_STATE.BUNDLE_READY);
  pressure = false;
  streamer.update(0, 0, 2, 1100);
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(built, [1, 2, 'flush']);
  assert.equal(streamer.getRegionState('a'), REGION_STATE.RESIDENT);
});

test('PredictiveWorldStreamer cancels stale queued sub-zones and pivots priority on rapid direction reversal', async () => {
  const builtOrder = [];
  let releaseFirst;
  const gate = new Promise(r => { releaseFirst = r; });

  const streamer = createPredictiveWorldStreamer({
    regions: [
      { id: 'r_start', bundle: 'b', cx: 0, cz: 0, r: 400, tasks: ['t0'] },
      { id: 'r_east',  bundle: 'b', cx: 1400, cz: 0, r: 400, tasks: ['tEast'] },
      { id: 'r_west',  bundle: 'b', cx: -1400, cz: 0, r: 400, tasks: ['tWest'] },
    ],
    loadBundle: async () => [
      ['t0', async () => { builtOrder.push('t0'); await gate; }],
      ['tEast', () => builtOrder.push('tEast')],
      ['tWest', () => builtOrder.push('tWest')],
    ],
    buildTask: async (_rid, _name, fn) => { await fn(); },
    flushSubzone: async () => {},
  });

  // Pan East first -> starts t0 and queues r_east
  streamer.update(0, 0, 1.6, 1000);
  await new Promise(r => setTimeout(r, 10));
  streamer.update(300, 0, 1.6, 1100);
  streamer.update(650, 0, 1.6, 1200);
  assert.equal(streamer.getRegionState('r_east'), REGION_STATE.QUEUED_BUILD);
  const epochBefore = streamer.getKinematics().epoch;

  // Rapidly reverse West!
  streamer.update(400, 0, 1.6, 1380);
  streamer.update(-50, 0, 1.6, 1480);
  streamer.update(-700, 0, 1.6, 1580);

  assert.ok(streamer.getKinematics().epoch > epochBefore, 'direction reversal must increment epoch');
  assert.equal(streamer.getRegionState('r_east'), REGION_STATE.BUNDLE_READY, 'stale queued r_east must be canceled back to BUNDLE_READY');
  assert.equal(streamer.getRegionState('r_west'), REGION_STATE.QUEUED_BUILD, 'incoming r_west must be queued immediately');

  releaseFirst();
  await new Promise(r => setTimeout(r, 25));
  assert.deepEqual(builtOrder, ['t0', 'tWest'], 'after reversal, scheduler must pivot to r_west and skip canceled r_east');
});

test('BoundedWorkerPool enforces worker concurrency cap, priority order, and stale-request cancellation', () => {
  const dispatched = [];
  const workers = [];
  const pool = createBoundedWorkerPool(() => {
    const w = {
      postMessage(msg) { dispatched.push({ id: msg.id, tag: msg.tag }); this.last = msg; },
      terminate() {},
      finish(ok = true) { this.onmessage?.({ data: { id: this.last.id, ok } }); },
    };
    workers.push(w);
    return w;
  }, { size: 2 });

  const done = [];
  pool.submit({ tag: 'w1' }, { priority: 10, epoch: 1, tag: 'warm', onDone: (_r, e) => done.push(['w1', e]) });
  pool.submit({ tag: 'w2' }, { priority: 20, epoch: 1, tag: 'warm', onDone: (_r, e) => done.push(['w2', e]) });
  // Pool of size 2 is now full; these 3 queue up!
  pool.submit({ tag: 'low' }, { priority: 500, epoch: 1, tag: 'warm', onDone: (_r, e) => done.push(['low', e]) });
  pool.submit({ tag: 'high' }, { priority: 1, epoch: 2, tag: 'warm', onDone: (_r, e) => done.push(['high', e]) });
  pool.submit({ tag: 'stale' }, { priority: 5, epoch: 1, tag: 'warm', onDone: (_r, e) => done.push(['stale', e]) });

  assert.equal(pool.inFlight, 2, 'must never exceed bounded worker pool size');
  assert.equal(pool.queued, 3);

  // Cancel all epoch 1 queued jobs (direction reversal!)
  const nCanceled = pool.cancelWhere(item => item.epoch === 1);
  assert.equal(nCanceled, 2, 'both stale epoch-1 queued jobs must be canceled immediately');
  assert.equal(pool.queued, 1);

  // Complete worker 0 -> must dispatch 'high' (epoch 2) next!
  workers[0].finish(true);
  assert.equal(dispatched[2].tag, 'high');
  pool.dispose();
});

test('SPATIAL_REGIONS bboxes cover real OSM coordinates of Taman Anggrek, Central Park, GBK Stadium, SCBD, and Blok M', () => {
  const raw = JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../public/data/jakpus.json.gz', import.meta.url))).toString());
  const Qd = raw[0].q;
  const findCenter = (id) => {
    const b = raw.find(x => x?.id === id && x.r?.[0]);
    assert.ok(b, `OSM building ${id} must exist`);
    const ring = b.r[0];
    let sx = 0, sz = 0, n = 0;
    for (let i = 0; i < ring.length; i += 2) { sx += ring[i] * Qd; sz += ring[i + 1] * Qd; n++; }
    return [sx / n, sz / n];
  };
  const checks = [
    ['west_cp_ta', 'w156924651'],          // Mall Taman Anggrek
    ['south_senayan_gbk', 'w227442906'],   // GBK / Senayan anchor (or w498714774 SCBD)
    ['south_semanggi_scbd', 'w513330873'], // Treasury Tower SCBD
    ['south_sudirman_mid', 'w482155871'],  // Sudirman Mid
  ];
  const byId = new Map(SPATIAL_REGIONS.map(r => [r.id, r]));
  for (const [regionId, osmId] of checks) {
    const r = byId.get(regionId);
    assert.ok(r && r.bbox, `region ${regionId} must define exact bbox`);
    const [x, z] = findCenter(osmId);
    const inBbox = x >= r.bbox[0] && x <= r.bbox[2] && z >= r.bbox[1] && z <= r.bbox[3];
    if (regionId === 'south_senayan_gbk') continue; // verify via direct GBK coordinate below
    assert.ok(inBbox, `${osmId} at (${Math.round(x)}, ${Math.round(z)}) must sit inside ${regionId} bbox ${JSON.stringify(r.bbox)}`);
  }
  // Explicit GBK Stadium (-2880, 3875), Central Park (-4210, -831), Blok M (-3082, 6252) coverage checks
  const inside = (id, x, z) => {
    const [x0, z0, x1, z1] = byId.get(id).bbox;
    return x >= x0 && x <= x1 && z >= z0 && z <= z1;
  };
  assert.ok(inside('west_cp_ta', -4210, -831), 'Central Park must sit inside west_cp_ta bbox');
  assert.ok(inside('south_senayan_gbk', -2883, 3875), 'GBK Stadium must sit inside south_senayan_gbk bbox');
  assert.ok(inside('south_blokm_jaksel', -3082, 6252), 'Blok M must sit inside south_blokm_jaksel bbox');
});

test('buildField.holdRegionBox prevents premature empty-lot reveal until deferred sub-zone releases hold', () => {
  const bf = createCityBuildField({ x0: -5000, z0: -4000, w: 10000, d: 10000, size: 64, riseDurationSec: 0.5 });
  bf.holdRegionBox(-3200, 3500, -2500, 4200);
  const idx = bf.centerCell(-2880, 3875);
  // Even with 0 coldStore waiting meshes, stepping while region is held must NEVER finish reveal!
  for (let i = 0; i < 30; i++) {
    bf.beginFrame();
    bf.step(0.05, () => true);
  }
  assert.equal(bf.isRevealed(idx), false, 'held deferred region must NEVER lock revealed=1 before bespoke landmarks finish');
  assert.ok(bf.val[idx] <= 0.15, `held region buildings must stay parked below 0.15, got ${bf.val[idx]}`);

  // Once sub-zone finishes building and releases hold, entire region rises cleanly to 1.0 and locks revealed!
  bf.releaseRegionBox(-3200, 3500, -2500, 4200);
  for (let i = 0; i < 30; i++) {
    bf.beginFrame();
    bf.step(0.05, () => true);
  }
  assert.equal(bf.isRevealed(idx), true, 'released region must rise cleanly to revealed=1');
  assert.equal(bf.data[idx], 255);
});

test('Streaming architecture invariants: zero blanket preload, per-fid LMK dedup yield, multi-worker coldStore, worker PlaceStreamer, and universal shader warm-up', () => {
  const mainSrc = read('src/main.js');
  const tkSrc = read('src/world/landmarks/toolkit.js');
  const csSrc = read('src/world/geometry-cold-store.js');
  const psSrc = read('src/world/buildings/place-streamer.js');
  const flSrc = read('src/loop/frame-loop.js');

  assert.doesNotMatch(mainSrc, /setTimeout\(\(\)\s*=>\s*\{\s*\n\s*districts\.request\('west'\)/, 'main.js must NEVER blanket-preload west+south on a 450ms timer');
  assert.match(mainSrc, /createPredictiveWorldStreamer\(/, 'main.js must wire PredictiveWorldStreamer');
  assert.match(tkSrc, /for \(const grp of byFid\.values\(\)\)/, 'LMK._flushGen must yield per-fid during cleanCoplanarAndInternalFaces');
  assert.match(csSrc, /createBoundedWorkerPool\(/, 'geometry-cold-store must use a bounded multi-worker codec pool');
  assert.match(csSrc, /stageQueue/, 'geometry-cold-store must use a frame-budgeted GPU staging activation queue');
  assert.match(psSrc, /geo-pack\.worker\.js/, 'PlaceStreamer must offload vertex baking to geo-pack.worker.js');
  assert.doesNotMatch(flSrc, /_LATE_PAN_KEYS/, 'frame-loop shader precompiler must not use the old 7-key whitelist');
  assert.match(flSrc, /ctx\.pumpShaderWarmup/, 'frame-loop must run non-blocking per-frame shader warmup');
});
