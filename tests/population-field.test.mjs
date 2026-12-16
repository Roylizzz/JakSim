import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { CitywideAffordanceRegistry, CANONICAL_RAIL_PORTALS } from '../src/sim/citywide-world-intelligence.js';
import { createPopulationField, censusOf, VEH_CLASSES } from '../src/sim/population-field.js';
import { evaluateWorldContext } from '../src/sim/unified-agent-kernel.js';

/* The real 51 km2 dataset with true footprint areas: the field must stand on world data alone. */
const RAW = JSON.parse(zlib.gunzipSync(fs.readFileSync('public/data/jakpus.json.gz')).toString());
const Q = RAW.find(f => f.k === 'meta').q || 0.5;
const dec = a => { const o = []; for (let i = 0; i + 1 < (a || []).length; i += 2) o.push([a[i] * Q, a[i + 1] * Q]); return o; };
const ringArea = r => { let s = 0; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s) / 2; };

function realRegistry(filter = null) {
  const reg = new CitywideAffordanceRegistry(256);
  const m = [];
  for (const b of RAW.filter(f => f.k === 'b')) {
    const ring = dec(b.r?.[0]);
    if (ring.length < 3 || (filter && !filter(ring[0]))) continue;
    m.push({ r: b, ring, A: ringArea(ring), top: b.h || 8 });
  }
  reg.ingestBuildings(m, null);
  reg.ingestParks(RAW.filter(f => f.k === 'p').map(p => ({ id: p.id, n: p.n, ring: dec(p.r?.[0]) })).filter(p => p.ring.length >= 3));
  const STOPS = RAW.find(f => f.k === 'stop')?.d || [];
  reg.ingestTransit([], CANONICAL_RAIL_PORTALS, STOPS.map(s => [s[0] * Q, s[1] * Q, s[2] || 'Halte']));
  return reg;
}
const ctxAt = (h, mode = 'work', rain = 0, dis = 0) => evaluateWorldContext(h, mode, rain, 0.4, {}, dis);
function ready(reg) { const pf = createPopulationField().build(reg); while (!pf.buildStep(1000)); return pf; }
function withPeak(pf) { while (!pf.referencePeak) pf.update(ctxAt(12)); return pf; }

const REG = realRegistry();
const PF = ready(REG);

test('logical population is millions of citizens in a few MB, not one object each', () => {
  const a = PF.getAudit();
  assert.ok(a.logicalCitizens >= 1_000_000 && a.logicalCitizens <= 10_000_000, `logical citizens ${a.logicalCitizens}`);
  assert.ok(a.residents > 500_000 && a.jobs > 300_000, `residents ${a.residents}, jobs ${a.jobs}`);
  assert.ok(a.memoryBytes < 16 * 1048576, `field memory ${(a.memoryBytes / 1048576).toFixed(1)} MB`);
  PF.update(ctxAt(7.5));
  const am = PF.getAudit();
  assert.ok(am.personTripsInProgress >= 100_000, `peak concurrent trips ${am.personTripsInProgress}`);
  /* Standalone 1-10 ms; the full suite runs ~50 files in parallel, so this only catches an
     order-of-magnitude regression (e.g. an O(cells^2) pass sneaking into the hourly update). */
  assert.ok(am.lastUpdateMs < 120, `hourly demand update ${am.lastUpdateMs} ms`);
  /* The weekday reference peak builds one half-hour per update and never touches live demand. */
  const live = Float32Array.from(PF.inProgress);
  withPeak(PF);
  PF.update(ctxAt(7.5));
  assert.deepEqual(Array.from(PF.inProgress), Array.from(live));
  assert.ok(PF.referencePeak.every((p, v) => p >= PF.inProgress[v] - 1e-3), 'reference peak bounds the morning load');
});

test('demand evolves through the day, the week and the weather', () => {
  const tph = (h, mode, rain) => { PF.update(ctxAt(h, mode, rain)); return { a: PF.getAudit(), car: PF.inProgress[0], moto: PF.inProgress[2], truck: PF.inProgress[6] }; };
  const am = tph(7.5, 'work', 0), noon = tph(12.5, 'work', 0), late = tph(2, 'work', 0), sun = tph(7.5, 'cfd', 0);
  const pm = tph(18, 'work', 0), pmRain = tph(18, 'work', 0.85);
  assert.ok(am.a.personTripsPerHour > noon.a.personTripsPerHour, 'morning rush beats midday');
  assert.ok(noon.a.personTripsPerHour > 10 * late.a.personTripsPerHour, 'the city sleeps at 02:00');
  assert.ok(sun.a.personTripsPerHour < 0.6 * am.a.personTripsPerHour, 'Sunday/CFD morning has no commute wave');
  assert.ok(late.truck > noon.truck, 'freight trucks run at night');
  assert.ok(pmRain.moto < 0.8 * pm.moto && pmRain.car > pm.car, 'rain moves riders from motorbikes into cars');
});

test('density is spatially heterogeneous and comes from buildings, not a landmark list', () => {
  PF.update(ctxAt(17.8));
  const v = VEH_CLASSES.indexOf('car');
  const rates = []; for (let c = 0; c < PF.nCells; c++) rates.push(PF.depRate[c * VEH_CLASSES.length + v]);
  rates.sort((a, b) => b - a);
  const tot = rates.reduce((s, x) => s + x, 0), top = rates.slice(0, Math.ceil(rates.length * 0.1)).reduce((s, x) => s + x, 0);
  assert.ok(top / tot > 0.25 && top / tot < 0.9, `top 10% cells carry ${(100 * top / tot).toFixed(0)}% of car departures`);
  const src = fs.readFileSync('src/sim/population-field.js', 'utf8');
  assert.doesNotMatch(src, /Monas|SCBD|Thamrin|Sudirman|Senayan|Grogol|Tanah Abang|Blok M|Kuningan|Menteng|OD_ZONES/, 'no named district in the field');
  /* A region streamed in later gets demand from its own buildings through the same code path. */
  const west = ready(realRegistry(p => p[0] < -2500));
  west.update(ctxAt(7.5));
  assert.ok(west.getAudit().residents > 50_000 && west.depTotal[v] > 0, 'a western-only registry is populated with no extra wiring');
});

test('origins and destinations are deterministic and gravity-shaped', () => {
  PF.update(ctxAt(7.5));
  const B = ready(REG); B.update(ctxAt(7.5));
  const out = {}, out2 = {};
  let dist = 0, work = 0;
  for (let i = 0; i < 1500; i++) {
    const r = (i + 0.5) / 1500;
    const oc = PF.sampleOriginCell('car', r);
    assert.equal(oc, B.sampleOriginCell('car', r));
    const d = PF.sampleDestination('car', PF.cellX[oc], PF.cellZ[oc], 7.5, (i * 0.618) % 1, (i * 0.414) % 1, (i * 0.732) % 1, out);
    B.sampleDestination('car', B.cellX[oc], B.cellZ[oc], 7.5, (i * 0.618) % 1, (i * 0.414) % 1, (i * 0.732) % 1, out2);
    assert.equal(d.affId, out2.affId);
    dist += Math.hypot(d.x - PF.cellX[oc], d.z - PF.cellZ[oc]);
    if (d.purpose === 0) work++;
  }
  const mean = dist / 1500;
  assert.ok(mean > 800 && mean < 9000, `mean car trip ${mean.toFixed(0)} m`);
  assert.ok(work / 1500 > 0.3, `morning car trips to work ${(100 * work / 1500).toFixed(0)}%`);
});

test('disaster damage persists through streaming and only resetDisasters restores it', () => {
  const pf = ready(realRegistry());
  pf.update(ctxAt(12));
  const before = pf.getAudit();
  const cell = pf.itemCell[REG.items.findIndex(it => it && it.kind === 'home')];
  const resCell0 = pf.cellRes[cell];
  for (let k = pf.cellStart[cell]; k < pf.cellStart[cell + 1]; k++) pf.onAffordanceDamaged(pf.cellItems[k], 3, 12, 0.1);
  pf.flushDamage();
  while (!pf.buildStep(1000));
  assert.ok(pf.cellRes[cell] < resCell0 * 0.05, 'collapsed cell has no resident demand left');
  const hit = pf.getAudit();
  assert.ok(hit.displaced > 0 && hit.casualties > 0 && hit.residents < before.residents);
  pf.onRegionLoaded();
  assert.equal(pf.getAudit().displaced, hit.displaced, 'a re-census after streaming keeps the displaced');
  pf.resetDisasters();
  assert.equal(pf.getAudit().displaced, 0);
  assert.equal(pf.getAudit().residents, before.residents);
});

test('one population: ledger, traffic and HUD read the field; nobody spawns from a side pool', () => {
  const ledger = fs.readFileSync('src/sim/citizen-ledger.js', 'utf8');
  const traffic = fs.readFileSync('src/sim/traffic.js', 'utf8');
  const life = fs.readFileSync('src/sim/trains-peds-life.js', 'utf8');
  const main = fs.readFileSync('src/main.js', 'utf8');
  assert.match(ledger, /censusOf\(it, _census\)/, 'materialized citizens are seeded from the census');
  assert.match(traffic, /if \(!e && !forceRegion && !isBus\) e = pickDemandOriginEdge\(type\);/, 'spawn cells come from demand');
  assert.match(traffic, /pf\.sampleDestination\(v\.type, curEndX, curEndZ,/, 'destinations come from the gravity rows');
  assert.match(traffic, /pfD\.inProgress\[pfD\.vehicleClassIndex\(t\)\]/, 'fleet targets follow logical vehicles on the road');
  assert.doesNotMatch(traffic, /pfD\.update\(|pf\.update\(/, 'one owner updates the field (trains-peds-life), traffic only reads it');
  assert.match(traffic, /pfD\.ready && pfD\.referencePeak/, 'fleet waits for the reference peak, no boot stall');
  assert.doesNotMatch(traffic, /pickVehicleDestination|OD_ZONES/, 'no named-zone goals in traffic');
  assert.match(life, /const populationField = createPopulationField\(\)\.build\(CITY_INTEL\);/);
  assert.match(life, /populationField\.update\(wCtx\);/);
  assert.match(life, /populationField\.onAffordanceDamaged\(affId,/);
  assert.match(life, /populationField\.resetDisasters\(\);/);
  assert.match(main, /ctx\.populationField\?\.getAudit\(\)\.logicalCitizens/);
  const c = censusOf({ kind: 'home', area: 60, floors: 2, rdtrIdx: 2 });
  assert.ok(c.res > 8 && c.res < 12, 'dense kampung house of 120 m2 GFA holds about 10 people');
});

test('meso corridors: through traffic loads cells between origins and destinations', () => {
  PF.update(ctxAt(7.5));
  let through = 0, dep;
  for (let c = 0; c < PF.nCells; c++) {
    dep = 0; for (let v = 0; v < VEH_CLASSES.length; v++) dep += PF.depRate[c * VEH_CLASSES.length + v];
    if (PF.cellFlow[c] > 3 * dep) through++;
  }
  assert.ok(through > PF.nCells * 0.1, `${through} of ${PF.nCells} cells are through-traffic dominated`);
  const am = PF.meanCellFlow;
  PF.update(ctxAt(2));
  assert.ok(PF.meanCellFlow < am * 0.15, 'corridors empty out at night');
  assert.match(fs.readFileSync('src/sim/traffic.js', 'utf8'), /pf\.cellFlow\[ci\] \/ Math\.max\(1e-6, pf\.meanCellFlow/, 'visible ring density follows corridor flow');
});

test('building occupancy: one daily rhythm, damage from the field dims the GPU texel', () => {
  const pf = ready(realRegistry());
  const i = REG.items.findIndex(it => it && it.kind === 'office');
  const people = pf.res[i] + pf.jobs[i] + pf.stu[i] + pf.vis[i] * 0.35;
  pf.scheduleFn = (aff, w, out) => { out[0] = 128; return out; };
  assert.ok(Math.abs(pf.occupancyAt(i, { hour: 10 }) - people * 128 / 255) < 1e-3, 'field counts people with the injected window schedule');
  pf.onAffordanceDamaged(i, 2, { hour: 10 }, 0);
  assert.ok(pf.occupancyAt(i, { hour: 10 }) < people * 0.5 * 0.4, 'heavy damage removes most occupants');
  const gpu = fs.readFileSync('src/sim/building-occupancy-gpu.js', 'utf8');
  const life = fs.readFileSync('src/sim/trains-peds-life.js', 'utf8');
  assert.match(gpu, /const pfK = pf \? _pfPresenceK\(pf, aff\.id\) : 1;/);
  assert.match(gpu, /\(ctx\.populationField\?\._damageEpoch \|\| 0\) !== _lastPfEpoch/);
  assert.match(life, /populationField\.scheduleFn = computeBuildingOccTexel;/);
});
