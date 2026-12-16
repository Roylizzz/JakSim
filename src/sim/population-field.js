/**
 * Citywide logical population field (JakSim).
 *
 * The city's people are counted, scheduled and routed here from semantic world data alone
 * (building kind, footprint, floors, RDTR prior, transit access): no landmark names, no zone
 * registry, so every streamed or future region gets residents, jobs, visitors and traffic demand
 * the moment its buildings enter `CitywideAffordanceRegistry`.
 *
 * Layers (one identity chain, never parallel spawners):
 *   census      per building: residents, jobs, school seats, visitor capacity (Float32 SoA)
 *   cells       256 m aggregates + top-K gravity destination rows per trip purpose
 *   demand      hourly trip production by purpose x mode -> vehicle departures per cell & type
 *   consumers   citizen-ledger seeds its materialized citizens from `residentsOf`; traffic draws
 *               spawn cells and destinations from `sampleOriginCell` / `sampleDestination`
 *
 * Millions of logical citizens cost a few floats per building, not an object each. Deterministic:
 * no Math.random(), every draw takes caller-supplied uniforms.
 */

import {
  AFF_HOME, AFF_APARTMENT, AFF_RUKO, AFF_OFFICE, AFF_MALL, AFF_MARKET, AFF_CAFE,
  AFF_MINIMARKET, AFF_SCHOOL, AFF_HOSPITAL, AFF_MOSQUE, AFF_CIVIC, AFF_PARK,
  AFF_HALTE, AFF_STATION, AFF_PKL, AFF_SPBU,
} from './citywide-world-intelligence.js';

export const PF_CELL = 256;

/* Trip purposes (outbound from home; the return leg is scheduled from the same attraction). */
export const P_WORK = 0, P_SCHOOL = 1, P_SHOP = 2, P_EAT = 3, P_LEISURE = 4, P_WORSHIP = 5, P_HEALTH = 6;
export const N_PURPOSE = 7;
export const PURPOSE_NAMES = Object.freeze(['work', 'school', 'shop', 'eat', 'leisure', 'worship', 'health']);

/* Person-trip modes. */
export const M_WALK = 0, M_MOTO = 1, M_CAR = 2, M_OJOL_MOTO = 3, M_OJOL_CAR = 4, M_TRANSIT = 5, M_ANGKOT = 6, M_BAJAJ = 7;
export const N_MODE = 8;
export const MODE_NAMES = Object.freeze(['walk', 'moto', 'car', 'ojolMoto', 'ojolCar', 'transit', 'angkot', 'bajaj']);

/* Vehicle classes the traffic engine spawns (same names as traffic.js VEH_TYPES). */
export const VEH_CLASSES = Object.freeze(['car', 'taxi', 'moto', 'mikro', 'bajaj', 'boxvan', 'truck']);
const V_CAR = 0, V_TAXI = 1, V_MOTO = 2, V_MIKRO = 3, V_BAJAJ = 4, V_BOX = 5, V_TRUCK = 6;
const N_VEH = VEH_CLASSES.length;

/* Persons per vehicle trip (Jakarta averages; ride-hail counts the driver's own empty legs). */
const MODE_TO_VEH = [-1, V_MOTO, V_CAR, V_MOTO, V_TAXI, -1, V_MIKRO, V_BAJAJ];
const MODE_OCC = [1, 1.25, 1.55, 0.8, 0.9, 1, 9, 1.6];

/* Gravity distance decay (m) and mean door-to-door speed per mode (m/s) for trip duration. */
const PURPOSE_DECAY_M = [5200, 1400, 1900, 1000, 2600, 700, 3000];
const MODE_SPEED = [1.25, 6.5, 5.2, 6.0, 5.0, 4.2, 3.6, 4.6];

/* Daily outbound trip rate per resident by purpose (Jakarta ~2.4 person-trips/day incl. return). */
const DAILY_RATE = [0.47, 0.22, 0.24, 0.28, 0.14, 0.10, 0.03];

/* Hourly departure share (0..23, sums to 1 per row). Outbound = home -> attraction. */
const OUT_PROFILE = [
  /* work    */ [0, 0, 0, 0, .01, .06, .2, .27, .2, .09, .04, .02, .02, .01, .01, .01, .01, .01, .01, .01, .01, .01, .01, .01],
  /* school  */ [0, 0, 0, 0, 0, .03, .52, .35, .04, .01, .01, .01, .02, .01, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  /* shop    */ [0, 0, 0, 0, 0, .01, .02, .03, .05, .08, .1, .1, .08, .07, .07, .07, .08, .08, .07, .05, .03, .01, 0, 0],
  /* eat     */ [.01, 0, 0, 0, .01, .03, .06, .05, .03, .03, .05, .14, .15, .05, .03, .03, .04, .07, .1, .08, .03, .01, .01, .01],
  /* leisure */ [.02, .01, 0, 0, 0, .04, .06, .03, .02, .02, .03, .03, .03, .03, .03, .05, .07, .09, .11, .11, .09, .06, .04, .03],
  /* worship */ [0, 0, 0, 0, .2, .02, 0, 0, 0, 0, 0, .06, .16, .02, 0, .14, .02, .02, .2, .14, .02, 0, 0, 0],
  /* health  */ [0, 0, 0, 0, 0, .02, .07, .14, .17, .15, .12, .08, .05, .05, .04, .04, .03, .03, .02, .01, 0, 0, 0, 0],
];
/* Hours spent at the attraction before the return leg (gives the return profile by convolution). */
const DWELL_H = [9, 6.5, 1.6, 1.0, 2.4, 0.7, 2.2];

function normalizeRows(rows) {
  for (const r of rows) { let s = 0; for (const v of r) s += v; for (let i = 0; i < r.length; i++) r[i] /= s || 1; }
  return rows;
}
normalizeRows(OUT_PROFILE);

function profileAt(row, hour) {
  const h = ((hour % 24) + 24) % 24, i = Math.floor(h), f = h - i;
  return row[i] * (1 - f) + row[(i + 1) % 24] * f;
}

function hashU32(a, b = 0) {
  let x = (a ^ Math.imul(b + 0x9e3779b9, 0x85ebca6b)) >>> 0;
  x ^= x >>> 16; x = Math.imul(x, 0x7feb352d) >>> 0; x ^= x >>> 15; x = Math.imul(x, 0x846ca68b) >>> 0; x ^= x >>> 16;
  return x >>> 0;
}

/**
 * Logical census of one building from what the world knows about it (kind, GFA, RDTR prior).
 * Floor area per resident follows Jakarta densities: dense kampung ~12 m2, landed ~22 m2,
 * apartments ~28 m2 net; office ~14 m2 per job. Returns `out` = { res, jobs, stu, vis }.
 */
export function censusOf(it, out = { res: 0, jobs: 0, stu: 0, vis: 0 }) {
  const area = Math.max(18, it.area || 80);
  const floors = Math.max(1, it.floors || 1);
  const gfa = area * floors;
  const rdtr = it.rdtrIdx || 0;
  let res = 0, jobs = 0, stu = 0, vis = 0;
  switch (it.kind) {
    case AFF_HOME: res = gfa / (rdtr >= 1 && rdtr <= 3 ? 12 : (floors <= 1 && area < 70 ? 14 : 22)); jobs = res * 0.04; break;
    case AFF_APARTMENT: res = gfa * 0.8 / 28; jobs = 2 + gfa / 1500; break;
    case AFF_RUKO: res = (floors - 1) * area * 0.85 / 24; jobs = 2 + area / 30; vis = area / 9; break;
    case AFF_OFFICE: jobs = gfa * 0.72 * 0.8 / 16; vis = gfa / 400; break; /* net efficiency 0.72, ~20% vacancy */
    case AFF_MALL: jobs = gfa / 32; vis = gfa / 7; break;
    case AFF_MARKET: jobs = Math.min(8000, gfa / 12); vis = Math.min(18000, gfa / 3.8); break;
    case AFF_CAFE: jobs = 3 + area / 22; vis = area / 2.6; break;
    case AFF_MINIMARKET: jobs = 6; vis = 28; break;
    case AFF_PKL: jobs = 2; vis = 14; break;
    case AFF_SCHOOL: stu = gfa / 6.5; jobs = stu / 16; break;
    case AFF_HOSPITAL: jobs = gfa / 28; vis = gfa / 45; break;
    case AFF_CIVIC: jobs = gfa / 22; vis = gfa / 120; break;
    case AFF_MOSQUE: jobs = 2; vis = area / 1.3; break;
    case AFF_PARK: vis = Math.min(4000, area / 45); break;
    case AFF_STATION: jobs = 12 + area / 200; vis = Math.min(6000, area / 3); break;
    case AFF_HALTE: jobs = 2; vis = 60; break;
    case AFF_SPBU: jobs = 10; vis = 18; break;
    default: res = gfa / 22;
  }
  out.res = res; out.jobs = jobs; out.stu = stu; out.vis = vis;
  return out;
}

/* Which share of a building's visitor capacity serves each discretionary purpose. */
function purposeAttraction(kind, c, p) {
  switch (p) {
    case P_WORK: return c.jobs;
    case P_SCHOOL: return c.stu;
    case P_SHOP: return kind === AFF_MALL || kind === AFF_MARKET || kind === AFF_MINIMARKET || kind === AFF_RUKO ? c.vis : 0;
    case P_EAT: return kind === AFF_CAFE || kind === AFF_PKL ? c.vis : kind === AFF_MALL ? c.vis * 0.35 : kind === AFF_RUKO ? c.vis * 0.3 : 0;
    case P_LEISURE: return kind === AFF_PARK ? c.vis : kind === AFF_MALL ? c.vis * 0.5 : kind === AFF_CAFE ? c.vis * 0.4 : 0;
    case P_WORSHIP: return kind === AFF_MOSQUE ? c.vis : 0;
    case P_HEALTH: return kind === AFF_HOSPITAL ? c.vis : 0;
  }
  return 0;
}

const TOPK = 32;

export class PopulationField {
  constructor({ cellSize = PF_CELL, seed = 20261216 } = {}) {
    this.cellSize = cellSize;
    this.inv = 1 / cellSize;
    this.seed = seed >>> 0;
    this.registry = null;
    this.nItems = 0;
    this.nCells = 0;
    this.ready = false;
    this._buildCursor = 0;
    this._hourKey = '';
    this.stats = { buildMs: 0, updates: 0, lastUpdateMs: 0 };
  }

  /** Census every building and aggregate cells. O(items); the gravity rows build incrementally. */
  build(registry) {
    const t0 = now();
    this.registry = registry;
    const items = registry.items, n = items.length;
    this.nItems = n;
    this.res = new Float32Array(n); this.jobs = new Float32Array(n); this.stu = new Float32Array(n); this.vis = new Float32Array(n);
    this.attr = new Float32Array(n * N_PURPOSE);
    this.alive = new Float32Array(n).fill(1);   // persistent structural availability (0 destroyed .. 1 intact)
    this.displaced = new Float32Array(n);        // residents who lost their home, never restored by streaming
    this.casualties = new Float32Array(n);
    this.itemCell = new Int32Array(n).fill(-1);
    const cellOf = new Map(), cx = [], cz = [], cnt = [];
    const c = { res: 0, jobs: 0, stu: 0, vis: 0 };
    for (let i = 0; i < n; i++) {
      const it = items[i];
      if (!it) continue;
      censusOf(it, c);
      this.res[i] = c.res; this.jobs[i] = c.jobs; this.stu[i] = c.stu; this.vis[i] = c.vis;
      for (let p = 0; p < N_PURPOSE; p++) this.attr[i * N_PURPOSE + p] = purposeAttraction(it.kind, c, p);
      if (it.destroyed) this.alive[i] = 0;
      const k = ((Math.floor(it.x * this.inv) + 2048) << 12) | ((Math.floor(it.z * this.inv) + 2048) & 0xfff);
      let ci = cellOf.get(k);
      if (ci === undefined) { ci = cx.length; cellOf.set(k, ci); cx.push((Math.floor(it.x * this.inv) + 0.5) * this.cellSize); cz.push((Math.floor(it.z * this.inv) + 0.5) * this.cellSize); cnt.push(0); }
      this.itemCell[i] = ci; cnt[ci]++;
    }
    const nc = cx.length;
    this.nCells = nc;
    this.cellKey = cellOf;
    this.cellX = Float32Array.from(cx); this.cellZ = Float32Array.from(cz);
    /* CSR item lists per cell, for picking the destination building inside a cell. */
    this.cellStart = new Int32Array(nc + 1);
    for (let i = 0; i < nc; i++) this.cellStart[i + 1] = this.cellStart[i] + cnt[i];
    this.cellItems = new Int32Array(this.cellStart[nc]);
    const fill = this.cellStart.slice(0, nc);
    for (let i = 0; i < n; i++) { const ci = this.itemCell[i]; if (ci >= 0) this.cellItems[fill[ci]++] = i; }
    this.cellRes = new Float32Array(nc); this.cellAttr = new Float32Array(nc * N_PURPOSE);
    this.cellTransit = new Float32Array(nc); this.cellIncome = new Float32Array(nc);
    this._aggregateCells();
    /* Gravity rows: per origin cell and purpose, the TOPK best destination cells as a CDF plus tail mass. */
    this.rowDest = new Int32Array(nc * N_PURPOSE * TOPK).fill(-1);
    this.rowCdf = new Float32Array(nc * N_PURPOSE * TOPK);
    this.rowLen = new Uint8Array(nc * N_PURPOSE);
    this.rowMeanDist = new Float32Array(nc * N_PURPOSE);
    /* Top-8 nearest strong residential cells per cell (kills O(nCells) Math.exp scan on homeward draws!). */
    this.resRowDest = new Int32Array(nc * 8).fill(-1);
    this.resRowCdf = new Float32Array(nc * 8);
    this.resRowLen = new Uint8Array(nc);
    /* Mode shares per row for dry and heavy rain (lerped by rain), and trip hours per mode: the hourly
       update then is multiply-adds only. */
    this.rowSplit = new Float32Array(nc * N_PURPOSE * N_MODE * 2);
    this.rowDur = new Float32Array(nc * N_PURPOSE * N_MODE);
    this._buildCursor = 0;
    this.ready = false;
    this.depRate = new Float32Array(nc * N_VEH);      // vehicle departures per hour by origin cell
    this.cellFlow = new Float32Array(nc);             // meso: vehicles per hour passing through each cell
    this.cellWalkRate = new Float32Array(nc);         // walking person-trips/hr per cell (drives Meso sidewalks/JPOs/crosswalks!)
    this.cellTransitBoard = new Float32Array(nc);     // transit boarding pax/hr per cell (stations + haltes + terminals)
    this.cellTransitAlight = new Float32Array(nc);    // transit alighting pax/hr per cell (AM/PM commuter discharge waves)
    this.cellFeederRate = new Float32Array(nc);       // last-mile feeder vehicles/hr (mikro/bajaj/ojol) around hubs/markets
    this.busDemandInProgress = 0;
    this.meanCellWalkRate = 1;
    this.maxCellWalkRate = 1;
    /* Dense grid index for O(1) corridor tracing (cell lookups without Map hashing). */
    let gx0 = Infinity, gz0 = Infinity, gx1 = -Infinity, gz1 = -Infinity;
    for (let ci = 0; ci < nc; ci++) {
      const gx = Math.floor(this.cellX[ci] * this.inv), gz = Math.floor(this.cellZ[ci] * this.inv);
      if (gx < gx0) gx0 = gx; if (gx > gx1) gx1 = gx; if (gz < gz0) gz0 = gz; if (gz > gz1) gz1 = gz;
    }
    this.gridX0 = gx0; this.gridZ0 = gz0; this.gridW = Math.max(1, gx1 - gx0 + 1); this.gridH = Math.max(1, gz1 - gz0 + 1);
    this.grid = new Int32Array(this.gridW * this.gridH).fill(-1);
    for (let ci = 0; ci < nc; ci++) {
      const gx = Math.floor(this.cellX[ci] * this.inv) - gx0, gz = Math.floor(this.cellZ[ci] * this.inv) - gz0;
      this.grid[gz * this.gridW + gx] = ci;
    }
    this.depCdf = new Float32Array(nc * N_VEH);       // per-class cumulative over cells
    this.depTotal = new Float32Array(N_VEH);
    this.inProgress = new Float32Array(N_VEH);         // Little's law: logical vehicles on the road
    this.personTripsInProgress = 0;
    this.personTripsPerHour = 0;
    this.modeShare = new Float32Array(N_MODE);
    this._hourKey = '';
    this.referencePeak = null;
    this.stats.buildMs = now() - t0;
    return this;
  }

  _aggregateCells() {
    const nc = this.nCells, items = this.registry.items;
    this.cellRes.fill(0); this.cellAttr.fill(0); this.cellTransit.fill(0); this.cellIncome.fill(0);
    const rich = new Float32Array(nc), all = new Float32Array(nc);
    for (let i = 0; i < this.nItems; i++) {
      const ci = this.itemCell[i]; if (ci < 0) continue;
      const it = items[i], a = this.alive[i];
      const r = Math.max(0, this.res[i] * a - this.displaced[i]);
      this.cellRes[ci] += r;
      for (let p = 0; p < N_PURPOSE; p++) this.cellAttr[ci * N_PURPOSE + p] += this.attr[i * N_PURPOSE + p] * a;
      if (it.kind === AFF_HALTE || it.kind === AFF_STATION) this.cellTransit[ci] += it.kind === AFF_STATION ? 2 : 1;
      all[ci] += r + this.jobs[i];
      if (it.kind === AFF_APARTMENT || it.kind === AFF_OFFICE || it.kind === AFF_MALL) rich[ci] += r + this.jobs[i];
    }
    /* Transit access spills one cell around a stop. */
    const tr = this.cellTransit.slice();
    for (let ci = 0; ci < nc; ci++) {
      if (!tr[ci]) continue;
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
        const k = ((Math.floor(this.cellX[ci] * this.inv) + dx + 2048) << 12) | ((Math.floor(this.cellZ[ci] * this.inv) + dz + 2048) & 0xfff);
        const cj = this.cellKey.get(k); if (cj !== undefined && cj !== ci) this.cellTransit[cj] += tr[ci] * 0.5;
      }
    }
    for (let ci = 0; ci < nc; ci++) this.cellIncome[ci] = all[ci] > 0 ? rich[ci] / all[ci] : 0;
    let resSum = 0;
    for (let ci = 0; ci < nc; ci++) resSum += this.cellRes[ci];
    this._resTotalVal = resSum;
    /* Commuter portals: cells on the map's open edge (road links to the rest of Jabodetabek) and capacity-weighted
       rail/terminal/BRT transit hubs. Derived purely from semantic world census (zero hardcoded station names). */
    this.portalW = new Float32Array(nc);
    this.hubWeight = new Float32Array(nc);
    let pTot = 0;
    for (let ci = 0; ci < nc; ci++) {
      const gx = Math.floor(this.cellX[ci] * this.inv), gz = Math.floor(this.cellZ[ci] * this.inv);
      let nb = 0;
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
        if (!dx && !dz) continue;
        if (this.cellKey.has(((gx + dx + 2048) << 12) | ((gz + dz + 2048) & 0xfff))) nb++;
      }
      const edge = nb <= 5 ? 1 : 0;
      let st = 0, ht = 0;
      for (let k = this.cellStart[ci]; k < this.cellStart[ci + 1]; k++) {
        const idx = this.cellItems[k], it = items[idx];
        if (it.kind === AFF_STATION) st += Math.max(2.2, Math.min(14, (this.vis[idx] || 600) / 420));
        else if (it.kind === AFF_HALTE) ht += 0.45;
      }
      /* Hubs adjacent to dense wholesale markets, offices, or malls naturally handle higher transfer throughput. */
      const localJobsShop = this.cellAttr[ci * N_PURPOSE + P_WORK] + this.cellAttr[ci * N_PURPOSE + P_SHOP];
      const hubBoost = st > 0 ? st * (1 + Math.min(1.6, localJobsShop / 14000)) : 0;
      this.hubWeight[ci] = hubBoost + ht;
      this.portalW[ci] = edge + hubBoost;
      pTot += this.portalW[ci];
    }
    this.portalTotal = pTot;
    this.portalCdf = new Float32Array(nc);
    let acc = 0; for (let ci = 0; ci < nc; ci++) { acc += this.portalW[ci]; this.portalCdf[ci] = acc; }
  }

  /** Build gravity rows within a time budget; returns true when every row is ready. */
  buildStep(budgetMs = 4) {
    if (this.ready) return true;
    const t0 = now(), nc = this.nCells;
    const topW = new Float32Array(TOPK), topJ = new Int32Array(TOPK);
    while (this._buildCursor < nc * N_PURPOSE) {
      const row = this._buildCursor++, oi = (row / N_PURPOSE) | 0, p = row - oi * N_PURPOSE;
      const L = PURPOSE_DECAY_M[p], ox = this.cellX[oi], oz = this.cellZ[oi];
      let k = 0, minI = 0, tail = 0, sumD = 0, sumW = 0;
      for (let j = 0; j < nc; j++) {
        const a = this.cellAttr[j * N_PURPOSE + p];
        if (a <= 0) continue;
        const d = Math.hypot(this.cellX[j] - ox, this.cellZ[j] - oz) + this.cellSize * 0.35;
        const w = a * Math.exp(-d / L);
        sumD += w * d; sumW += w;
        if (k < TOPK) { topW[k] = w; topJ[k] = j; if (k === 0 || w < topW[minI]) minI = k; k++; }
        else if (w > topW[minI]) {
          tail += topW[minI]; topW[minI] = w; topJ[minI] = j;
          minI = 0; for (let q = 1; q < TOPK; q++) if (topW[q] < topW[minI]) minI = q;
        } else tail += w;
      }
      const base = row * TOPK;
      let acc = 0;
      for (let q = 0; q < k; q++) { acc += topW[q]; this.rowDest[base + q] = topJ[q]; this.rowCdf[base + q] = acc; }
      /* The tail is folded into the kept rows proportionally: long trips stay represented by their nearest
         strong attractors instead of costing O(n) per sample. */
      if (acc > 0) for (let q = 0; q < k; q++) this.rowCdf[base + q] /= acc;
      this.rowLen[row] = k;
      this.rowMeanDist[row] = sumW > 0 ? sumD / sumW : 0;
      {
        const d = this.rowMeanDist[row] || L, di = k ? this.rowDest[base] : oi, sp = this._spl || (this._spl = new Float32Array(N_MODE));
        for (let w = 0; w < 2; w++) { this.modeSplit(d, oi, di, w, sp); for (let m = 0; m < N_MODE; m++) this.rowSplit[(row * N_MODE + m) * 2 + w] = sp[m]; }
        for (let m = 0; m < N_MODE; m++) this.rowDur[row * N_MODE + m] = d / MODE_SPEED[m] / 3600 + (m === M_TRANSIT ? 0.2 : m === M_OJOL_MOTO || m === M_OJOL_CAR ? 0.12 : 0.04);
      }
      /* On p===0 for each cell oi, also build top-8 nearest strong residential cells for O(1) homeward draws! */
      if (p === 0) {
        const RESK = 8, rW = this._resTopW || (this._resTopW = new Float32Array(RESK)), rJ = this._resTopJ || (this._resTopJ = new Int32Array(RESK));
        let rk = 0, rMin = 0;
        for (let j = 0; j < nc; j++) {
          const resJ = this.cellRes[j];
          if (resJ <= 0) continue;
          const d = Math.hypot(this.cellX[j] - ox, this.cellZ[j] - oz) + this.cellSize * 0.35;
          const w = resJ * Math.exp(-d / 4200);
          if (rk < RESK) { rW[rk] = w; rJ[rk] = j; if (rk === 0 || w < rW[rMin]) rMin = rk; rk++; }
          else if (w > rW[rMin]) {
            rW[rMin] = w; rJ[rMin] = j;
            rMin = 0; for (let q = 1; q < RESK; q++) if (rW[q] < rW[rMin]) rMin = q;
          }
        }
        const rb = oi * RESK;
        let racc = 0;
        for (let q = 0; q < rk; q++) { racc += rW[q]; this.resRowDest[rb + q] = rJ[q]; this.resRowCdf[rb + q] = racc; }
        if (racc > 0) for (let q = 0; q < rk; q++) this.resRowCdf[rb + q] /= racc;
        this.resRowLen[oi] = rk;
      }
      if ((this._buildCursor & 31) === 0 && now() - t0 > budgetMs) return false;
    }
    this.ready = true;
    this._hourKey = '';
    return true;
  }

  /** Mode shares for one trip of distance d (m) between two cells, written into `out`. */
  modeSplit(d, oi, di, rain, out) {
    const km = d / 1000;
    const acc = Math.min(1, this.cellTransit[oi] * 0.5) * Math.min(1, this.cellTransit[di] * 0.5);
    const inc = 0.5 * (this.cellIncome[oi] + this.cellIncome[di]);
    out[M_WALK] = 1.6 * Math.exp(-km / 0.55) * (1 - rain * 0.45);
    out[M_MOTO] = 0.48 * (1 - Math.exp(-km / 0.9)) * (1 - rain * 0.42) * (1 - inc * 0.45);
    out[M_CAR] = 0.17 * (1 - Math.exp(-km / 1.6)) * (1 + rain * 0.3) * (0.55 + inc * 1.6);
    out[M_OJOL_MOTO] = 0.08 * (1 - Math.exp(-km / 1.2)) * (1 - rain * 0.5);
    out[M_OJOL_CAR] = 0.035 * (1 - Math.exp(-km / 2.0)) * (1 + rain * 1.1) * (0.6 + inc);
    out[M_TRANSIT] = 0.22 * acc * (1 - Math.exp(-km / 2.6)) * (1 + rain * 0.12);
    out[M_ANGKOT] = 0.05 * (1 - Math.exp(-km / 1.4)) * Math.exp(-km / 9) * (1 - inc);
    out[M_BAJAJ] = 0.012 * Math.exp(-km / 2.5) * (1 - inc);
    let s = 0; for (let m = 0; m < N_MODE; m++) s += out[m];
    for (let m = 0; m < N_MODE; m++) out[m] /= s || 1;
    return out;
  }

  /**
   * Recompute hourly demand from WorldContext (hour, dayMode, rain, disaster, Ramadan/Lebaran flags).
   * Cheap: O(cells x purposes x TOPK) and skipped unless the 6-minute bucket or conditions change.
   */
  update(wCtx, sink = null) {
    if (!this.nCells) return false;
    if (!this.ready) this.buildStep(3);
    if (sink) return this._demand(wCtx, sink);
    this._lastCtx = wCtx;
    if (this.ready && !this.referencePeak) this._stepReferencePeak();
    const hour = wCtx?.hour ?? 12, rain = wCtx?.rain ?? 0, dis = wCtx?.disaster ?? 0;
    const mode = wCtx?.dayMode || 'work';
    const key = `${Math.floor(hour * 10)}|${mode}|${Math.round(rain * 10)}|${Math.round(dis * 20)}|${wCtx?.ramadan ? 1 : 0}|${wCtx?.lebaran ? 1 : 0}|${this._damageEpoch || 0}`;
    if (key === this._hourKey) return false;
    this._hourKey = key;
    const t0 = now();
    this._demand(wCtx, null);
    this.stats.updates++;
    this.stats.lastUpdateMs = now() - t0;
    return true;
  }

  /* Weekday peak of logical vehicles on the road per class, computed in 4 fast chunks (6h per call)
     so traffic scaling activates almost immediately at boot without any frame stall. */
  _stepReferencePeak() {
    const st = this._refStep || (this._refStep = { h: 0, peak: new Float32Array(N_VEH), sink: new Float32Array(N_VEH), w: {} });
    const w = st.w;
    w.dayMode = 'work'; w.rain = 0; w.disaster = 0;
    for (let step = 0; step < 12 && st.h < 24; step++) {
      w.hour = st.h;
      this._demand(w, st.sink);
      for (let v = 0; v < N_VEH; v++) st.peak[v] = Math.max(st.peak[v], st.sink[v]);
      st.h += 0.5;
    }
    if (st.h >= 24) { this.referencePeak = st.peak; this._refStep = null; }
  }

  _demand(wCtx, sink) {
    const hour = wCtx?.hour ?? 12, rain = Math.min(1, wCtx?.rain ?? 0), dis = wCtx?.disaster ?? 0;
    const mode = wCtx?.dayMode || 'work';
    const live = !sink, inProg = sink || this.inProgress;
    const weekend = mode === 'cfd' || mode === 'weekend', friday = mode === 'friday' || mode === 'jumat';
    const lebaran = wCtx?.lebaran ? 0.45 : 1, ramadan = !!wCtx?.ramadan;
    /* Purpose multipliers for the day type and conditions. */
    const pm = this._pm || (this._pm = new Float32Array(N_PURPOSE));
    pm[P_WORK] = (weekend ? 0.22 : 1) * (lebaran < 1 ? 0.2 : 1);
    pm[P_SCHOOL] = weekend || lebaran < 1 ? 0 : 1;
    pm[P_SHOP] = (weekend ? 1.55 : 1) * (1 - rain * 0.25);
    pm[P_EAT] = (weekend ? 1.3 : 1) * (ramadan ? 0.55 : 1) * (1 - rain * 0.2);
    pm[P_LEISURE] = (weekend ? 1.9 : 1) * (1 - rain * 0.55);
    pm[P_WORSHIP] = friday ? 2.8 : (ramadan ? 1.7 : 1);
    pm[P_HEALTH] = weekend ? 0.6 : 1;
    const disMul = 1 - dis * 0.55;

    if (live) {
      this.depRate.fill(0); this.modeShare.fill(0);
      this.cellWalkRate.fill(0); this.cellTransitBoard.fill(0); this.cellTransitAlight.fill(0); this.cellFeederRate.fill(0);
    }
    inProg.fill(0);
    let personPerHour = 0, personInProg = 0, transitInProg = 0;
    const nc = this.nCells;
    const RET_K = 6;
    for (let p = 0; p < N_PURPOSE; p++) {
      const outK = profileAt(OUT_PROFILE[p], hour);
      const retK = profileAt(OUT_PROFILE[p], hour - DWELL_H[p]);
      const rate = DAILY_RATE[p] * pm[p] * disMul * lebaran;
      if (rate <= 0) continue;
      for (let oi = 0; oi < nc; oi++) {
        const r = this.cellRes[oi];
        if (r <= 0) continue;
        const row = oi * N_PURPOSE + p, len = this.rowLen[row];
        if (!len) continue;
        /* Separate outbound (home -> attraction) from return (attraction -> home) so PM rush departures
           genuinely originate at offices, malls, schools & markets rather than residential kampungs! */
        const outTrips = r * rate * outK;
        const retTrips = r * rate * retK;
        const trips = outTrips + retTrips;
        if (trips <= 0) continue;
        personPerHour += trips;
        const sb = row * N_MODE;
        const base = row * TOPK;
        const retLen = Math.min(RET_K, len);
        const retNorm = retLen > 0 ? (this.rowCdf[base + retLen - 1] || 1) : 1;
        for (let m = 0; m < N_MODE; m++) {
          const sh = this.rowSplit[(sb + m) * 2] * (1 - rain) + this.rowSplit[(sb + m) * 2 + 1] * rain;
          const tOut = outTrips * sh;
          const tRet = retTrips * sh;
          const t = tOut + tRet;
          const dur = this.rowDur[sb + m];
          personInProg += t * dur;
          if (live) this.modeShare[m] += t;
          if (m === M_WALK) {
            if (live) {
              this.cellWalkRate[oi] += tOut;
              if (tRet > 0 && retLen > 0) {
                let prev = 0;
                for (let q = 0; q < retLen; q++) {
                  const c = this.rowCdf[base + q], wq = (c - prev) / retNorm; prev = c;
                  const di = this.rowDest[base + q];
                  if (di >= 0) this.cellWalkRate[di] += tRet * wq;
                }
              }
            }
            continue;
          }
          if (m === M_TRANSIT) {
            transitInProg += t * dur;
            if (live) {
              /* Transit riders walk/feed into origin stop (board) and alight/walk out at destination stop! */
              this.cellTransitBoard[oi] += tOut;
              this.cellTransitAlight[oi] += tRet;
              this.cellWalkRate[oi] += (tOut + tRet) * 0.75;
              if (retLen > 0 && (tOut > 0 || tRet > 0)) {
                let prev = 0;
                for (let q = 0; q < retLen; q++) {
                  const c = this.rowCdf[base + q], wq = (c - prev) / retNorm; prev = c;
                  const di = this.rowDest[base + q];
                  if (di >= 0) {
                    this.cellTransitAlight[di] += tOut * wq;
                    this.cellTransitBoard[di] += tRet * wq;
                    this.cellWalkRate[di] += (tOut + tRet) * wq * 0.75;
                  }
                }
              }
            }
            continue;
          }
          const v = MODE_TO_VEH[m];
          if (v < 0) continue;
          const vehOut = tOut / MODE_OCC[m];
          const vehRet = tRet / MODE_OCC[m];
          if (live) {
            this.depRate[oi * N_VEH + v] += vehOut;
            if (vehRet > 0 && retLen > 0) {
              let prev = 0;
              for (let q = 0; q < retLen; q++) {
                const c = this.rowCdf[base + q], wq = (c - prev) / retNorm; prev = c;
                const di = this.rowDest[base + q];
                if (di >= 0) this.depRate[di * N_VEH + v] += vehRet * wq;
              }
            } else if (vehRet > 0) {
              this.depRate[oi * N_VEH + v] += vehRet;
            }
          }
          inProg[v] += (vehOut + vehRet) * dur;
        }
      }
    }
    /* Inbound commuters (jobs beyond the local employed residents): portal -> workplace in the morning,
       workplace -> portal in the evening. Rail/BRT hubs carry real boarding/alighting waves AND last-mile feeders! */
    let jobsAlive = 0, resAlive = 0;
    for (let ci = 0; ci < nc; ci++) { jobsAlive += this.cellAttr[ci * N_PURPOSE + P_WORK]; resAlive += this.cellRes[ci]; }
    const commuters = Math.max(0, jobsAlive - resAlive * DAILY_RATE[P_WORK]);
    if (live) this.commuters = commuters;
    const cOut = profileAt(OUT_PROFILE[P_WORK], hour), cRet = profileAt(OUT_PROFILE[P_WORK], hour - DWELL_H[P_WORK]);
    const cRate = commuters * pm[P_WORK] * disMul * lebaran;
    if (live) this.commuterInShare = cOut + cRet > 0 ? cOut / (cOut + cRet) : 0.5;
    if (cRate > 0 && this.portalTotal > 0 && jobsAlive > 0) {
      const commuteKm = 11, railShare = 0.28 * (1 + rain * 0.15);
      for (let ci = 0; ci < nc; ci++) {
        /* Morning legs alight at station portals & walk/feed to offices; evening legs walk/feed from offices & board at portals! */
        const pShare = this.portalW[ci] / this.portalTotal;
        const wShare = this.cellAttr[ci * N_PURPOSE + P_WORK] / jobsAlive;
        const fromPortal = pShare * cRate * cOut;
        const toPortal = pShare * cRate * cRet;
        const fromWork = wShare * cRate * cRet;
        const toWork = wShare * cRate * cOut;
        const trips = fromPortal + fromWork;
        if (trips <= 0 && toPortal <= 0 && toWork <= 0) continue;
        personPerHour += trips;
        const road = trips * (1 - railShare);
        const moto = road * 0.52 * (1 - rain * 0.35), car = road - moto;
        const railAmAlight = fromPortal * railShare;
        const railPmBoard = toPortal * railShare;
        const railTrips = trips * railShare;
        if (live) {
          this.modeShare[M_TRANSIT] += railTrips; this.modeShare[M_MOTO] += moto; this.modeShare[M_CAR] += car;
          if (this.hubWeight && this.hubWeight[ci] > 0) {
            this.cellTransitAlight[ci] += railAmAlight;
            this.cellTransitBoard[ci] += railPmBoard;
            this.cellWalkRate[ci] += (railAmAlight + railPmBoard) * 0.9;
            /* Last-mile angkot/mikrotrans, bajaj, and ojol feeder demand erupting around busy rail/terminal hubs! */
            const feederPax = (railAmAlight + railPmBoard) * 0.42;
            const mikroF = feederPax * 0.42 / MODE_OCC[M_ANGKOT];
            const bajajF = feederPax * 0.16 / MODE_OCC[M_BAJAJ];
            const ojolF = feederPax * 0.42 / MODE_OCC[M_OJOL_MOTO];
            this.cellFeederRate[ci] += mikroF + bajajF + ojolF;
            this.depRate[ci * N_VEH + V_MIKRO] += mikroF;
            this.depRate[ci * N_VEH + V_BAJAJ] += bajajF;
            this.depRate[ci * N_VEH + V_MOTO] += ojolF;
          }
          /* Office corridor arrival/departure footfall along CBD sidewalks */
          this.cellWalkRate[ci] += (toWork + fromWork) * 0.38;
        }
        /* Only the in-map part of the trip is on JakSim roads: about 3.5 km of the 11 km. */
        const durIn = 3500 / MODE_SPEED[M_CAR] / 3600;
        const railDur = commuteKm * 1000 / MODE_SPEED[M_TRANSIT] / 3600;
        transitInProg += railTrips * railDur;
        personInProg += railTrips * railDur + (moto + car) * durIn;
        if (live) { this.depRate[ci * N_VEH + V_MOTO] += moto / MODE_OCC[M_MOTO]; this.depRate[ci * N_VEH + V_CAR] += car / MODE_OCC[M_CAR]; }
        inProg[V_MOTO] += moto / MODE_OCC[M_MOTO] * durIn;
        inProg[V_CAR] += car / MODE_OCC[M_CAR] * durIn;
      }
    }
    if (live) {
      this.busDemandInProgress = transitInProg / 34;
      let wSum = 0, wMax = 1;
      for (let ci = 0; ci < nc; ci++) {
        const w = this.cellWalkRate[ci];
        wSum += w;
        if (w > wMax) wMax = w;
      }
      this.meanCellWalkRate = Math.max(1, wSum / Math.max(1, nc));
      this.maxCellWalkRate = wMax;
    }
    /* Freight: deliveries to retail/F&B/markets, vans by day, trucks mostly at night. */
    const vanK = profileAt(OUT_PROFILE[P_SHOP], hour + 1.5) * 24, truckK = hour >= 21 || hour < 5 ? 2.4 : 0.45;
    for (let ci = 0; ci < nc; ci++) {
      const retail = this.cellAttr[ci * N_PURPOSE + P_SHOP] + this.cellAttr[ci * N_PURPOSE + P_EAT];
      if (retail <= 0) continue;
      const box = retail * 0.0009 * vanK * disMul, trk = retail * 0.00022 * truckK * disMul;
      if (live) { this.depRate[ci * N_VEH + V_BOX] += box; this.depRate[ci * N_VEH + V_TRUCK] += trk; }
      inProg[V_BOX] += box * 0.45; inProg[V_TRUCK] += trk * 0.6;
    }
    if (!live) return true;
    this._routeCorridors(hour);
    this.depTotal.fill(0);
    for (let v = 0; v < N_VEH; v++) {
      let acc = 0;
      for (let ci = 0; ci < nc; ci++) { acc += this.depRate[ci * N_VEH + v]; this.depCdf[ci * N_VEH + v] = acc; }
      this.depTotal[v] = acc;
    }
    let ms = 0; for (let m = 0; m < N_MODE; m++) ms += this.modeShare[m];
    for (let m = 0; m < N_MODE; m++) this.modeShare[m] /= ms || 1;
    this.personTripsPerHour = personPerHour;
    this.personTripsInProgress = personInProg;
    return true;
  }

  /**
   * Meso layer: each origin cell's vehicle departures follow its gravity rows (hourly purpose mix,
   * strongest MESO_K destinations) along the straight corridor between cell centres, so cells crossed
   * by many trips carry through traffic even with few trips of their own. Result: vehicles/hour per cell.
   */
  _routeCorridors(hour) {
    const nc = this.nCells, flow = this.cellFlow, MESO_K = 6;
    flow.fill(0);
    const pw = this._pwm || (this._pwm = new Float32Array(N_PURPOSE));
    let ps = 0;
    for (let p = 0; p < N_PURPOSE; p++) { pw[p] = DAILY_RATE[p] * (this._pm ? this._pm[p] : 1) * (profileAt(OUT_PROFILE[p], hour) + profileAt(OUT_PROFILE[p], hour - DWELL_H[p])); ps += pw[p]; }
    if (ps <= 0) return;
    const cs = this.cellSize, inv = this.inv, W = this.gridW, H = this.gridH, X0 = this.gridX0, Z0 = this.gridZ0;
    for (let oi = 0; oi < nc; oi++) {
      let dep = 0;
      for (let v = 0; v < N_VEH; v++) dep += this.depRate[oi * N_VEH + v];
      if (dep <= 0) continue;
      const ox = this.cellX[oi], oz = this.cellZ[oi];
      for (let p = 0; p < N_PURPOSE; p++) {
        if (pw[p] <= 0) continue;
        const row = oi * N_PURPOSE + p, len = Math.min(MESO_K, this.rowLen[row]);
        if (!len) continue;
        const base = row * TOPK, rowAll = this.rowCdf[base + this.rowLen[row] - 1] || 1;
        let prev = 0;
        for (let q = 0; q < len; q++) {
          const c = this.rowCdf[base + q], share = (c - prev) / rowAll; prev = c;
          const f = dep * (pw[p] / ps) * share;
          if (f <= 0) continue;
          const di = this.rowDest[base + q], dx = this.cellX[di] - ox, dz = this.cellZ[di] - oz;
          const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / cs));
          let last = -1;
          for (let k = 0; k <= steps; k++) {
            const gx = Math.floor((ox + dx * k / steps) * inv) - X0, gz = Math.floor((oz + dz * k / steps) * inv) - Z0;
            if (gx < 0 || gz < 0 || gx >= W || gz >= H) continue;
            const ci = this.grid[gz * W + gx];
            if (ci >= 0 && ci !== last) { flow[ci] += f; last = ci; }
          }
        }
      }
    }
    let tot = 0; for (let ci = 0; ci < nc; ci++) tot += flow[ci];
    this.meanCellFlow = tot / Math.max(1, nc);
  }

  vehicleClassIndex(type) { const i = VEH_CLASSES.indexOf(type); return i; }

  /** Origin cell for a new vehicle of `type`, proportional to its departures this hour (-1 if none). */
  sampleOriginCell(type, r01) {
    const v = typeof type === 'number' ? type : VEH_CLASSES.indexOf(type);
    if (v < 0 || !(this.depTotal[v] > 0)) return -1;
    const target = r01 * this.depTotal[v];
    let lo = 0, hi = this.nCells - 1;
    while (lo < hi) { const mid = (lo + hi) >>> 1; if (this.depCdf[mid * N_VEH + v] < target) lo = mid + 1; else hi = mid; }
    return lo;
  }

  cellAt(x, z) {
    const k = ((Math.floor(x * this.inv) + 2048) << 12) | ((Math.floor(z * this.inv) + 2048) & 0xfff);
    const c = this.cellKey.get(k);
    return c === undefined ? -1 : c;
  }

  _nearestCell(x, z) {
    const c = this.cellAt(x, z); if (c >= 0) return c;
    let best = 0, bd = Infinity;
    for (let i = 0; i < this.nCells; i++) { const d = (this.cellX[i] - x) ** 2 + (this.cellZ[i] - z) ** 2; if (d < bd) { bd = d; best = i; } }
    return best;
  }

  /** Purpose a vehicle of `type` is serving at this hour (freight and ride-hail have their own mix). */
  _purposeFor(type, hour, r) {
    if (type === 'boxvan' || type === 'truck' || type === 'container') return r < 0.7 ? P_SHOP : P_EAT;
    const w = this._pw || (this._pw = new Float32Array(N_PURPOSE));
    let s = 0;
    for (let p = 0; p < N_PURPOSE; p++) { w[p] = DAILY_RATE[p] * (this._pm ? this._pm[p] : 1) * (profileAt(OUT_PROFILE[p], hour) + profileAt(OUT_PROFILE[p], hour - DWELL_H[p])); s += w[p]; }
    let t = r * s;
    for (let p = 0; p < N_PURPOSE; p++) { t -= w[p]; if (t <= 0) return p; }
    return P_WORK;
  }

  /**
   * Destination building for a trip from (x, z): gravity row of the origin cell for the purpose this
   * vehicle serves, then a building inside that cell weighted by its live attraction. Writes
   * { x, z, affId, kind, purpose, cell } into `out`; returns null before the field is built.
   */
  sampleDestination(type, x, z, hour, r1, r2, r3, out = {}) {
    if (!this.nCells) return null;
    const oi = this._nearestCell(x, z);
    let p = this._purposeFor(type, hour, r1);
    /* Evening return legs go home: pick a residential destination by residents. */
    const homeward = (type === 'car' || type === 'moto' || type === 'taxi') && r3 < this._homewardShare(hour);
    let di = -1;
    if (!homeward) {
      const row = oi * N_PURPOSE + p, len = this.rowLen[row];
      if (len) {
        const base = row * TOPK;
        let q = 0; while (q < len - 1 && this.rowCdf[base + q] < r2) q++;
        di = this.rowDest[base + q];
      }
    }
    if (di < 0 && this.portalTotal > 0 && this.commuters > 0 && r2 < this.commuters / (this.commuters + Math.max(1, this._resTotal()))) {
      /* Outbound commuter leaving the map: a portal cell, then any building there as the exit anchor. */
      const t = (r2 / Math.max(1e-6, this.commuters / (this.commuters + this._resTotal()))) * this.portalTotal;
      let lo = 0, hi = this.nCells - 1;
      while (lo < hi) { const mid = (lo + hi) >>> 1; if (this.portalCdf[mid] < t) lo = mid + 1; else hi = mid; }
      di = lo; p = P_WORK;
    }
    if (di < 0) { di = this._residentialCellNear(oi, r2); p = -1; }
    const s = this.cellStart[di], e = this.cellStart[di + 1];
    let tot = 0;
    for (let k = s; k < e; k++) { const i = this.cellItems[k]; tot += this._destWeight(i, p); }
    let pick = this.cellItems[s], t = (hashU32(Math.floor(r3 * 4294967295), di) / 4294967296) * tot;
    for (let k = s; k < e && tot > 0; k++) { const i = this.cellItems[k]; t -= this._destWeight(i, p); if (t <= 0) { pick = i; break; } }
    const it = this.registry.items[pick];
    out.x = it.x; out.z = it.z; out.affId = pick; out.kind = it.kind; out.purpose = p; out.cell = di; out.id = `cell${di}`;
    return out;
  }

  _resTotal() { return this._resTotalVal || 0; }

  /** Normalized local pedestrian density [0.05..2.2] at world (x, z) from live cellWalkRate + transit activity. */
  getCellPedDensity(x, z) {
    const ci = this.cellAt(x, z);
    if (ci < 0 || !this.cellWalkRate) return 0.35;
    const raw = this.cellWalkRate[ci] + (this.cellTransitBoard[ci] + this.cellTransitAlight[ci]) * 0.65;
    const mean = this.meanCellWalkRate || 1;
    return Math.max(0.05, Math.min(2.2, Math.sqrt(raw / Math.max(25, mean))));
  }

  /** Live transit boarding + alighting surge (pax/hr) at world (x, z) for haltes, rail stations & terminals. */
  getCellTransitSurge(x, z, out = null) {
    const ci = this.cellAt(x, z);
    const board = ci >= 0 && this.cellTransitBoard ? this.cellTransitBoard[ci] : 0;
    const alight = ci >= 0 && this.cellTransitAlight ? this.cellTransitAlight[ci] : 0;
    const feeder = ci >= 0 && this.cellFeederRate ? this.cellFeederRate[ci] : 0;
    if (out) { out.board = board; out.alight = alight; out.feeder = feeder; return out; }
    return { board, alight, feeder };
  }

  _destWeight(i, p) {
    const a = this.alive[i];
    if (a <= 0) return 0;
    return p < 0 ? Math.max(0, this.res[i] * a - this.displaced[i]) : this.attr[i * N_PURPOSE + p] * a;
  }

  _homewardShare(hour) {
    let out = 0, ret = 0;
    for (let p = 0; p < N_PURPOSE; p++) { out += DAILY_RATE[p] * profileAt(OUT_PROFILE[p], hour); ret += DAILY_RATE[p] * profileAt(OUT_PROFILE[p], hour - DWELL_H[p]); }
    return ret / (out + ret || 1);
  }

  _residentialCellNear(oi, r) {
    /* O(1) lookup from precomputed top-8 nearest residential cells (zero O(nCells) Math.exp scan!). */
    const len = this.resRowLen ? this.resRowLen[oi] : 0;
    if (len > 0) {
      const rb = oi * 8;
      let q = 0; while (q < len - 1 && this.resRowCdf[rb + q] < r) q++;
      const di = this.resRowDest[rb + q];
      if (di >= 0) return di;
    }
    return oi;
  }

  /**
   * Logical people inside a building. With a WorldContext and `scheduleFn` (building-occupancy-gpu's
   * computeBuildingOccTexel, injected by trains-peds-life) the daily shape is the same one the windows
   * show; with an hour alone it falls back to the coarse curve below (Node tests, early boot).
   */
  occupancyAt(i, hourOrCtx) {
    const a = this.alive[i];
    if (a <= 0) return 0;
    const people = Math.max(0, this.res[i] * a - this.displaced[i]) + (this.jobs[i] + this.stu[i] + this.vis[i] * 0.35) * a;
    if (typeof hourOrCtx === 'object' && hourOrCtx && this.scheduleFn) {
      const t = this._occTmp || (this._occTmp = new Uint8Array(4));
      this.scheduleFn(this.registry.items[i], hourOrCtx, t);
      return people * t[0] / 255;
    }
    const hour = typeof hourOrCtx === 'object' ? (hourOrCtx?.hour ?? 12) : hourOrCtx;
    const h = ((hour % 24) + 24) % 24;
    const atWork = h >= 8 && h < 17 ? 1 : (h >= 7 && h < 19 ? 0.5 : 0.06);
    const atSchool = h >= 7 && h < 14 ? 1 : 0;
    const visitK = profileAt(OUT_PROFILE[P_SHOP], h - 0.8) * 9;
    const home = Math.max(0, this.res[i] * a - this.displaced[i]) * (h >= 8 && h < 17 ? 0.42 : 0.88);
    return home + this.jobs[i] * a * atWork + this.stu[i] * a * atSchool + this.vis[i] * a * Math.min(1, visitK) * 0.35;
  }

  /**
   * Persistent damage from any disaster: structural loss removes attraction and displaces residents;
   * `casualtyFrac` of the building's present occupants become logical casualties. Never undone by
   * camera moves or streaming, only by `resetDisasters()`.
   */
  onAffordanceDamaged(i, damageState = 2, hour = 12, casualtyFrac = 0) { /* hour: number or WorldContext */
    if (!(i >= 0 && i < this.nItems)) return;
    const a = damageState >= 3 ? 0 : damageState === 2 ? 0.35 : damageState === 1 ? 0.8 : 1;
    if (a >= this.alive[i] && casualtyFrac <= 0) return;
    const before = this.occupancyAt(i, hour);
    if (casualtyFrac > 0) this.casualties[i] += before * Math.min(1, casualtyFrac);
    if (a < this.alive[i]) {
      this.displaced[i] = Math.max(this.displaced[i], this.res[i] * (1 - a));
      this.alive[i] = a;
    }
    this._damageDirty = true;
  }

  /** Apply pending damage to cell aggregates and gravity rows (call from the frame loop, cheap when clean). */
  flushDamage() {
    if (!this._damageDirty || !this.nCells) return false;
    this._damageDirty = false;
    this._aggregateCells();
    this._buildCursor = 0; this.ready = false;
    this._damageEpoch = (this._damageEpoch || 0) + 1;
    return true;
  }

  resetDisasters() {
    if (!this.nItems) return;
    this.alive.fill(1); this.displaced.fill(0); this.casualties.fill(0);
    const items = this.registry.items;
    for (let i = 0; i < this.nItems; i++) if (items[i]?.destroyed) this.alive[i] = 0;
    this._damageDirty = true;
    this.flushDamage();
  }

  /** Re-census after a region streams in: new buildings join the same field (no regional special case). */
  onRegionLoaded() {
    if (!this.registry) return;
    const alive = this.alive, displaced = this.displaced, casualties = this.casualties, n0 = this.nItems;
    this.build(this.registry);
    this.alive.set(alive.subarray(0, Math.min(n0, this.nItems)));
    this.displaced.set(displaced.subarray(0, Math.min(n0, this.nItems)));
    this.casualties.set(casualties.subarray(0, Math.min(n0, this.nItems)));
    this._aggregateCells();
  }

  getAudit() {
    let res = 0, jobs = 0, stu = 0, vis = 0, displaced = 0, casualties = 0;
    for (let i = 0; i < this.nItems; i++) {
      res += this.res[i] * this.alive[i]; jobs += this.jobs[i] * this.alive[i]; stu += this.stu[i] * this.alive[i];
      vis += this.vis[i] * this.alive[i]; displaced += this.displaced[i]; casualties += this.casualties[i];
    }
    const employedLocal = res * 0.47;
    let vehInProg = 0; for (let v = 0; v < N_VEH; v++) vehInProg += this.inProgress[v];
    const byClass = {}; VEH_CLASSES.forEach((t, v) => { byClass[t] = Math.round(this.inProgress[v]); });
    const modes = {}; MODE_NAMES.forEach((m, i) => { modes[m] = +this.modeShare[i].toFixed(3); });
    /* On-demand only (audit): people indoors right now under the shared window schedule. */
    let indoor = 0;
    if (this._lastCtx) for (let i = 0; i < this.nItems; i++) indoor += this.occupancyAt(i, this._lastCtx);
    return {
      buildings: this.nItems, cells: this.nCells, ready: this.ready, scheduleShared: !!this.scheduleFn,
      peopleIndoorNow: Math.round(indoor),
      residents: Math.round(res), jobs: Math.round(jobs), schoolSeats: Math.round(stu), visitorCapacity: Math.round(vis),
      inboundCommuters: Math.round(this.commuters ?? Math.max(0, jobs - employedLocal)),
      logicalCitizens: Math.round(res + Math.max(0, jobs - employedLocal)),
      displaced: Math.round(displaced), casualties: Math.round(casualties),
      personTripsPerHour: Math.round(this.personTripsPerHour),
      personTripsInProgress: Math.round(this.personTripsInProgress),
      logicalVehiclesOnRoad: Math.round(vehInProg), vehiclesByClass: byClass, modeShare: modes,
      memoryBytes: this.getMemoryBytes(), buildMs: +this.stats.buildMs.toFixed(1), lastUpdateMs: +this.stats.lastUpdateMs.toFixed(2),
    };
  }

  getMemoryBytes() {
    let b = 0;
    for (const k of ['res', 'jobs', 'stu', 'vis', 'attr', 'alive', 'displaced', 'casualties', 'itemCell', 'cellX', 'cellZ', 'cellStart', 'cellItems',
      'cellRes', 'cellAttr', 'cellTransit', 'cellIncome', 'rowDest', 'rowCdf', 'rowLen', 'rowMeanDist', 'resRowDest', 'resRowCdf', 'resRowLen',
      'depRate', 'depCdf', 'cellFlow', 'cellWalkRate', 'cellTransitBoard', 'cellTransitAlight', 'cellFeederRate', 'hubWeight', 'grid', 'rowSplit', 'rowDur']) b += this[k]?.byteLength || 0;
    return b;
  }
}

function now() { return typeof performance !== 'undefined' ? performance.now() : Date.now(); }

export function createPopulationField(opts) { return new PopulationField(opts); }
