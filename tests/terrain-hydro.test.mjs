import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { createTerrainEngine, TERRAIN_CONSTANTS } from '../src/world/terrain-engine.js';
import { decodeJKBK } from '../src/core/jkbk-format.js';
import { filterOvertureGapfill } from '../src/data/osm-loader.js';

const demJson = JSON.parse(fs.readFileSync('public/data/jakarta-dem.json', 'utf8'));
const coreBuf = zlib.gunzipSync(fs.readFileSync('public/compiled/core-bakes.bin.gz'));
const coreBakes = decodeJKBK(coreBuf.buffer.slice(coreBuf.byteOffset, coreBuf.byteOffset + coreBuf.byteLength)).entries;

test('Real Copernicus bare-earth Jakarta DEM exhibits authentic N->S fluvial fan elevation gradient', () => {
  const ter = createTerrainEngine({ slab: demJson.slab, demJson, mode: 'dem', demScale: 1.0 });
  const hMonas = ter.getDemASL(-36, -908);
  const hHI = ter.getDemASL(-580, 1260);
  const hSenayan = ter.getDemASL(-2700, 3800);
  const hBlokM = ter.getDemASL(-3200, 6700);

  assert.ok(hMonas >= 4.0 && hMonas <= 9.0, `Expected Monas 4..9m ASL, got ${hMonas}`);
  assert.ok(hHI >= 4.5 && hHI <= 11.0, `Expected HI 4.5..11m ASL, got ${hHI}`);
  assert.ok(hSenayan > hMonas + 6.0, `Senayan (${hSenayan}m) must sit significantly higher than Monas (${hMonas}m)`);
  assert.ok(hBlokM > hSenayan + 4.0, `Blok M (${hBlokM}m) must sit higher than Senayan (${hSenayan}m)`);
  assert.ok(ter.getDemSlope(-2700, 3800) > 0, 'DEM slope must be non-zero on Jakarta fluvial slope');
});

test('Compiled core-bakes.bin.gz contains valid terrainDem with carved rivers and non-carved architectural fountains', () => {
  assert.ok(coreBakes.terrainDem, 'core-bakes.bin.gz must include terrainDem entry');
  assert.ok(coreBakes.envSdf, 'core-bakes.bin.gz must include envSdf entry');
  const td = coreBakes.terrainDem;
  assert.ok(td.w > 1000 && td.h > 1500, `Unexpected terrainDem resolution ${td.w}x${td.h}`);
  assert.equal(td.data.length, td.w * td.h * 4);

  const ter = createTerrainEngine({
    slab: demJson.slab,
    demJson,
    terrainTex: td,
    envSdf: coreBakes.envSdf,
    mode: 'diorama',
  });

  // Count carved channel pixels across Jakarta (proves rivers/canals/waduk were actually carved!)
  let carvedPixels = 0;
  for (let k = 0; k < td.w * td.h; k++) {
    if (td.data[k * 4 + 2] > 180) carvedPixels++;
  }
  assert.ok(carvedPixels > 8000, `Expected > 8000 deeply carved hydro pixels across Jakarta canals/waduk, got ${carvedPixels}`);

  // Waduk Melati (-1044, 1435) must be carved below grade; Monas monument core (-36, -908) must NOT be carved!
  assert.ok(ter.getHydroCarve(-1044, 1435) <= -1.0, `Waduk Melati must be carved <= -1.0m, got ${ter.getHydroCarve(-1044, 1435)}`);
  assert.equal(ter.getHydroCarve(-36, -908), 0, 'Monas dry plaza must have 0 hydro carve');
  // Architectural fountain at Bundaran HI (-582, 1265) must stay uncarved!
  assert.equal(ter.getHydroCarve(-582, 1265), 0, 'Bundaran HI architectural fountain must NOT be carved into terrain');
});

test('Hydro-recession hierarchy: open rivers/lakes/ponds sit strictly BELOW street grade, above riverbed, inside turap bounds', () => {
  const ter = createTerrainEngine({ slab: demJson.slab, demJson, mode: 'diorama' });
  const c = TERRAIN_CONSTANTS;
  const streetY = 0.20;

  assert.ok(c.RIVER_BED_Y < c.RIVER_WATER_Y - 0.5, 'Riverbed must sit at least 0.5m below river water surface');
  assert.ok(ter.getWaterY(0, 0, true) < streetY - 1.1, 'River ribbon must sit > 1.1m below street level');
  assert.ok(ter.getWaterY(0, 0, false) < streetY - 1.1, 'River polygon must sit > 1.1m below street level');
  assert.ok(ter.getWaterY(1, 0, false) < 0, 'Waduk/lake must sit below city grade');
  assert.ok(ter.getWaterY(2, 0, false) < 0, 'Park pond/situ must sit below city grade');
  assert.ok(ter.getWaterY(3, 0, false) > 0, 'Architectural fountain must remain elevated above plaza');

  assert.ok(c.TURAP_BASE_Y < c.RIVER_WATER_Y - 0.4, 'Concrete turap retaining wall must extend below waterline into bed');
  assert.ok(c.TURAP_TOP_Y > streetY, 'Turap coping lip must rise cleanly above street grade');
  assert.ok(c.RIVER_BOAT_Y >= c.RIVER_WATER_Y && c.RIVER_BOAT_Y <= c.RIVER_WATER_Y + 0.1, 'Riverboats must float on carved waterline');
  assert.ok(c.TRASH_BOOM_Y >= c.RIVER_WATER_Y && c.TRASH_BOOM_Y <= c.RIVER_WATER_Y + 0.1, 'Trash booms must float on carved waterline');

  // Mutation / mode control proof: flat mode preserves legacy > 0 waterline
  const flatTer = createTerrainEngine({ slab: demJson.slab, demJson, mode: 'flat' });
  assert.ok(flatTer.getWaterY(0, 0, true) > 0);
});

test('Building footprints & flat plaza boxes suppress park relief mounds (zero floating or buried buildings)', () => {
  const bGrid = new Map();
  bGrid.set('0,0', [[0, 0, 20, 20]]);
  const ter = createTerrainEngine({
    slab: demJson.slab,
    demJson,
    terrainTex: coreBakes.terrainDem,
    envSdf: coreBakes.envSdf,
    bGrid,
    flatBoxes: [[-510, -1355, 405, -360]],
    mode: 'diorama',
  });

  // Inside building box & Monas flat box -> strictly 0 park mound
  assert.equal(ter.getParkRelief(10, 10), 0);
  assert.equal(ter.getParkRelief(-36, -908), 0);
});

test('Heightfield raycastHeight converges within < 0.03m on sloped Copernicus DEM terrain', () => {
  const ter = createTerrainEngine({ slab: demJson.slab, demJson, mode: 'dem', demScale: 1.0 });
  // Cast oblique ray from high above Senayan/Blok M downward
  const hit = ter.raycastHeight(-2600, 400, 5000, -0.25, -0.92, 0.25);
  assert.ok(Array.isArray(hit) && hit.length === 3);
  const expectedY = ter.getGroundY(hit[0], hit[2]);
  assert.ok(Math.abs(hit[1] - expectedY) < 0.03, `Raycast Y=${hit[1]} diverged from terrain Y=${expectedY}`);
});

test('Full-res carveMap + exact riverGrid guarantees 0.0% terrain poke-through across all open Jakarta rivers & Banjir Kanal Barat', () => {
  const raw = JSON.parse(zlib.gunzipSync(fs.readFileSync('public/data/jakpus.json.gz')));
  const q = raw[0].q;
  const td = coreBakes.terrainDem;
  const carveBytes = new Uint8Array(td.w * td.h);
  for (let i = 0, o = 2; i < carveBytes.length; i++, o += 4) carveBytes[i] = td.data[o];

  const R_CELL = 48, riverGrid = new Map();
  const rivers = raw.filter(r => r.k === 'w' && r.p && r.p.length >= 4 && r.id !== 'w330572240' && (r.w || 0) >= 4.5);
  for (const wr of rivers) {
    const hw = wr.w * 0.5, pad = hw + 4.2;
    for (let k = 0; k < wr.p.length - 2; k += 2) {
      const ax = wr.p[k] * q, az = wr.p[k + 1] * q, bx = wr.p[k + 2] * q, bz = wr.p[k + 3] * q;
      const seg = [ax, az, bx, bz, hw];
      const gx0 = Math.floor((Math.min(ax, bx) - pad) / R_CELL), gx1 = Math.floor((Math.max(ax, bx) + pad) / R_CELL);
      const gz0 = Math.floor((Math.min(az, bz) - pad) / R_CELL), gz1 = Math.floor((Math.max(az, bz) + pad) / R_CELL);
      for (let gx = gx0; gx <= gx1; gx++) for (let gz = gz0; gz <= gz1; gz++) {
        const key = gx + ',' + gz;
        let arr = riverGrid.get(key); if (!arr) { arr = []; riverGrid.set(key, arr); }
        arr.push(seg);
      }
    }
  }
  const ter = createTerrainEngine({
    slab: demJson.slab, demJson, terrainTex: td,
    carveMap: { w: td.w, h: td.h, data: carveBytes },
    riverGrid, riverCell: R_CELL, mode: 'diorama',
  });
  let total = 0, poking = 0;
  for (const r of rivers) {
    const p = r.p, hw = r.w * 0.5;
    for (let i = 0; i < p.length - 2; i += 2) {
      const ax = p[i] * q, az = p[i + 1] * q, bx = p[i + 2] * q, bz = p[i + 3] * q;
      const L = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / (L || 1), tz = (bz - az) / (L || 1);
      const steps = Math.max(1, Math.ceil(L / 10));
      for (let s = 0; s <= steps; s++) {
        const cx = ax + (bx - ax) * (s / steps), cz = az + (bz - az) * (s / steps);
        for (const f of [-0.75, 0, 0.75]) {
          total++;
          if (ter.getGroundY(cx - tz * hw * f, cz + tx * hw * f) > TERRAIN_CONSTANTS.RIVER_WATER_Y) poking++;
        }
      }
    }
  }
  assert.ok(total > 5000, `Expected > 5000 river samples, got ${total}`);
  assert.equal(poking, 0, `Expected 0 terrain vertices poking above RIVER_WATER_Y, got ${poking}/${total}`);
});

test('canonical prefiltered gap-fill keeps valid infill while ov_5ab667eafb stays auditable as a narrow artifact', () => {
  const raw = JSON.parse(zlib.gunzipSync(fs.readFileSync('public/data/jakpus.json.gz')));
  const gap = JSON.parse(zlib.gunzipSync(fs.readFileSync('public/data/overture-gapfill.json.gz')));
  const audit = JSON.parse(zlib.gunzipSync(fs.readFileSync('public/data/overture-gapfill-rejections.json.gz')));
  const q = raw[0].q;
  const REC = { b: [], r: [], a: [], l: [], w: [] };
  for (let i = 1; i < raw.length; i++) if (REC[raw[i].k]) REC[raw[i].k].push(raw[i]);
  const { kept, dropped } = filterOvertureGapfill(gap.buildings, REC, q, () => {}, gap.meta || {});
  assert.ok(!gap.buildings.some(b => b.id === 'ov_5ab667eafb'), 'Razor-thin KRL detection ov_5ab667eafb must not enter runtime gap-fill');
  const railRej = audit.rejections.find(r => r.id === 'ov_5ab667eafb');
  assert.equal(railRej?.reason, 'sliver');
  assert.ok(Number.isFinite(railRej.evidence?.effectiveWidth), 'sliver rejection must carry width evidence');
  assert.deepEqual({ sliver: dropped.sliver, rail: dropped.rail, road: dropped.road, water: dropped.water, osmOverlap: dropped.osmOverlap }, { sliver: 0, rail: 0, road: 0, water: 0, osmOverlap: 0 });
  /* bespokeCompound is the curated phantom-suppression list applied in both compile and runtime fusion;
     everything else must pass the legacy safety-net unchanged */
  assert.equal(kept.length + (dropped.bespokeCompound || 0), gap.buildings.length, 'only curated compound suppressions may differ from the prefiltered source');
});

test('Stasiun BNI City floating over-track service ramps and rail-overlapping parking slabs are suppressed', () => {
  const roadsSrc = fs.readFileSync('src/world/roads.js', 'utf8');
  const groundSrc = fs.readFileSync('src/world/ground.js', 'utf8');
  for (const id of ['w1554283711', 'w1554283712', 'w1554283714', 'w1554283715', 'w1554283716', 'w565689904']) {
    assert.ok(roadsSrc.includes(id), `roads.js must suppress BNI City over-track/floating road ${id}`);
  }
  assert.ok(groundSrc.includes('w1554283719') && groundSrc.includes('w1554283720'), 'ground.js must suppress rail-overlapping BNI City parking polygons');
});
