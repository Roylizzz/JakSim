import { craterUniforms } from './crater-shader.js';
import { hash } from './random.js';
import { createLastWave, isMeteorRoll, lastWaveGain, lastWaveTime } from './meteor-dust.js';
import { riftAt } from './quake-rift.js';
import { createRoadSupport, roadBayStations, roadDeckCut, ROAD_PIER_SPACING as PIER, ROAD_DECK_HEIGHT } from './road-support.js';
import { createRailDamage } from './rail-damage.js';
import { createPedestrianEvacuation } from './npc-evacuation.js';
import { createVehicleWrecks } from './vehicle-wreck.js';
import { createHazardSample, HAZARD_THRESHOLDS } from './hazard-field.js';
// Keep actors in their real lane, tile and render pool. Only the damage and
// temporary route decisions belong to the disaster clock.
const BODIES = {
  moto: { w: 0.7, h: 1.1, throw: 19, loft: 1.2, spin: 0.55 },
  car: { w: 1.75, h: 1.5, throw: 13, loft: 1, spin: 0.32 },
  bus: { w: 2.5, h: 3.2, throw: 6, loft: 0.35, spin: 0.08 },
};
export function vehicleBody(type = 'car') {
  return /moto|bajaj/.test(type) ? BODIES.moto : /bus|container|truck|coach|semi/.test(type) ? BODIES.bus : BODIES.car;
}
// Height of the reference (bottom centre) above ground for a body of width w
// and height h rolled by r about its long axis.
export function rollLift(r, w, h) {
  return 0.5 * w * Math.abs(Math.sin(r)) - Math.min(0, h * Math.cos(r));
}
// Stable faces: wheels, either side, roof. Motorbikes always end on a side.
export function restingRoll(type, power, tilt) {
  if (/moto/.test(type)) return tilt * Math.PI / 2;
  if (/bus|container|truck|coach|semi/.test(type)) return power > 0.85 ? tilt * Math.PI / 2 : tilt * 0.12 * power;
  return power > 0.82 ? tilt * Math.PI : power > 0.6 ? tilt * Math.PI / 2 : tilt * 0.1 * power;
}

// Normalised overpressure at which the swept front takes a vehicle out: even
// a shove that leaves it upright ends the trip. Mapped from the usual blast
// rules of thumb (glazing ~1 psi, cars overturned ~5 psi) onto sim.pressure.
export const SWEEP = { moto: 0.1, car: 0.14, heavy: 0.22, road: 0.2, knock: 0.1, casualty: 0.42 };
export const sweepThreshold = type => type === 'moto' || /^moto/.test(type || '') ? SWEEP.moto
  : /bus|container|truck|coach|semi/.test(type || '') ? SWEEP.heavy : SWEEP.car;

const eventSpan = e => (e?.nuclear && e?.outer) ? e.outer : (e?.outer ?? e?.reach ?? 0);
const eventKeyOf = e => {
  if (!e) return 'evt:0';
  if (e.eventId != null) return String(e.eventId);
  if (e.quake) return `quake:${e.seed ?? e.id ?? 0}`;
  return e.id != null ? `evt:${e.id}` : `evt:${e.seed ?? 0}`;
};

export function createMobility(ctx, sim) {
  const { roads, wrecks } = sim.ledger;
  const rolls = new Map();
  const events = [], edges = [], parked = [], quakeParked = [], quakeHistory = [], damaged = [], fleeing = new Set(), thrown = [], swept = [];
  const damagedBuildings = new Map(), seenIndoorCasualties = new Set();
  const hooks = {
    onBuildingDamaged: new Set(),
    onCasualty: new Set(),
    onVehicleWrecked: new Set(),
    onTrainDerailed: new Set(),
    onTransitEgress: new Set(),
    onEvacuate: new Set(),
  };
  const from = { x: 0, y: 0, z: 0 }, to = { x: 0, y: 0, z: 0 };
  const hzScratch = createHazardSample();
  const dzScratch = { reason: null, severity: 0, x: 0, z: 0 };
  // Earthquake: one live shaking source at a time (main shock, then each
  // aftershock). Never allocate per actor: one mutable threat record.
  let quake = null, quakeEdges = false;
  const qThreat = { quake: true, x: 0, z: 0, mmi: 0, seed: 0, eventId: 'quake:0' };
  const fieldThreat = {
    fieldHazard: true, id: 'field', eventId: 'field', x: 0, z: 0, hasRadial: false,
    severity: 0, overpressure: 0, windX: 0, windZ: 0, waterDepth: 0, waterVx: 0, waterVz: 0,
    fireHeat: 0, toxicLevel: 0, collapseRisk: 0, blocked: false,
  };
  const edgeAt = [0, 0, 0, 0];
  const pendingCuts = [];
  const decks = craterUniforms(ctx);
  const roadSupport = createRoadSupport(sim, decks);
  const railDamage = createRailDamage(ctx, sim);
  const bodies = sim.vehicleWrecks = createVehicleWrecks(ctx, sim, wrecks);
  const CHUNK = 15;

  function emitHook(name, payload) {
    const set = hooks[name];
    if (!set || !set.size) return;
    for (const fn of set) fn(payload);
  }
  function on(name, fn) {
    if (!hooks[name] || typeof fn !== 'function') return () => {};
    hooks[name].add(fn);
    return () => hooks[name].delete(fn);
  }
  function setHooks(map) {
    if (!map || typeof map !== 'object') return () => {};
    const unsubs = [];
    for (const [k, fn] of Object.entries(map)) {
      if (hooks[k] && typeof fn === 'function') unsubs.push(on(k, fn));
    }
    return () => { for (const u of unsubs) u(); };
  }
  const usesSkeletalRig = p => !!(p?._skeletalRig || ctx.humanRigBat || ctx.state?.humanRigBat);
  function hasKnockedEvent(p, evKey) {
    return !!p._knockEvents?.has(evKey);
  }
  function recordKnockedEvent(p, evKey) {
    if (!p._knockEvents) p._knockEvents = new Set();
    p._knockEvents.add(evKey);
    p._lastKnockEventId = evKey;
    p._knocked = true;
  }
  function markCasualty(p, source, reason = 'hazard') {
    if (!fleeing.has(p)) fleeing.add(p);
    if (!p._casualty) {
      p._casualty = true;
      casualties++;
      emitHook('onCasualty', { agent: p, source, reason, x: p.x, y: p.y, z: p.z });
    }
    p.healthState = 'CASUALTY';
    p.disasterPose = 'casualty';
    p._knocked = true;
    p.mv = 0;
  }
  // A quake unseats the span over the rupture or the one that walked off its
  // bearings: the whole bay between its two piers falls, not a notch.
  function unseat(e, s, seed) {
    const stations = roadBayStations(e);
    const b = stations.findIndex((p, i) => i > 0 && p >= s);
    return b > 0 && dropSpan(e, [stations[b - 1], stations[b]], seed);
  }
  function applyCuts() {
    while (pendingCuts.length && pendingCuts.at(-1).due <= sim.time) {
      const {e,s,reason,seed,span} = pendingCuts.pop();
      if (!e._hazard) { e._hazard = true; edges.push(e); }
      const ok = reason === 'bridge' ? unseat(e,s,seed) : reason === 'span' ? dropSpan(e,span,seed) : true;
      if (ok) close(e,s,reason);
    }
  }

  // A deck is a chain of simply supported spans between piers. Where the
  // ground under a pier is excavated, or the blast lifts a span off its
  // bearings, that span has nothing to stand on: the whole length to the
  // next surviving pier comes down, never a cantilever hanging over the
  // hole. Piers are not mapped, so they are assumed every PIER metres
  // along the deck, phased by the road's own hash.
  function lostSpans(e, event) {
    const key = String(e.r?.id ?? e.i);
    const hole = event.crater > 0 ? event.crater * 1.04 : 0;
    const lift = event.nuclear ? .85 : .8;
    const out = [];
    // Pier stations along this edge, then each bay between two stations.
    const stations = roadBayStations(e);
    for (let k = 1; k < stations.length; k++) {
      const a = stations[k - 1], b = stations[k];
      let lost = false, worst = 0;
      for (const t of [a, (a + b) / 2, b]) {
        e.pl.atInto(t, edgeAt);
        const d = Math.hypot(edgeAt[0] - event.x, edgeAt[1] - event.z);
        if (hole && d < hole) lost = true;
        worst = Math.max(worst, sim.pressure(event, edgeAt[0], edgeAt[1]));
      }
      const bay = hash(key + ':' + k + ':' + event.seed) % 1000 / 1000;
      // The uplifted rim and the ejecta blanket shear the bearings well
      // past the bowl's edge: certain to 1.3 R, fading out by 1.6 R.
      if (!lost && hole) {
        let near = Infinity;
        for (const t of [a, (a + b) / 2, b]) { e.pl.atInto(t, edgeAt); near = Math.min(near, Math.hypot(edgeAt[0] - event.x, edgeAt[1] - event.z)); }
        if (near < hole * 1.3 || (near < hole * 1.6 && bay < (hole * 1.6 - near) / (hole * .3))) lost = true;
      }
      if (!lost && worst >= lift && bay < .35 + .65 * Math.min(1, (worst - lift) / .3)) lost = true;
      if (lost) out.push([a, b]);
    }
    return out;
  }
  function dropSpan(e, [a, b], seed) {
    const key = String(e.r?.id ?? e.i);
    const width = Math.max(2.5, (e.r?.w ?? (e.lanes?.length || 1) * (e.lw || 3.4)) * .5 + 1.35);
    const cut = roadDeckCut(e, a, b, width);
    const mid = (a + b) * .5;
    e.pl.atInto(mid, edgeAt);
    if (!roadSupport.admit(cut, sim.time)) return roadSupport.lost(e, edgeAt[0], e.yat(mid), edgeAt[1]);
    const n = Math.max(1, Math.ceil((b - a) / CHUNK)), len = (b - a) / n;
    for (let i = 0; i < n; i++) {
      const s = a + (i + .5) * len;
      e.pl.atInto(s, edgeAt);
      const [x, z, tx, tz] = edgeAt, y = e.yat(s);
      if (!(y > ROAD_DECK_HEIGHT)) continue;
      // The span itself falls as one slab per chunk: hinged at the surviving
      // pier it tips, free at both ends it drops flat into the cut.
      const tip = i === 0 ? -1 : i === n - 1 ? 1 : 0;
      sim.debris?.spawn?.({
        x, y: y - .45, z, angle: -Math.atan2(tz, tx), sx: len * .96, sy: .9, sz: width * 1.8,
        vx: tx * tip * .8, vy: -1.5, vz: tz * tip * .8,
        seed: hash(key + ':span:' + seed + ':' + i), material: 'concrete', color: 0x8a8782,
      });
      if (i % 2 === 0) sim.effects?.billow?.(x, y, z, width * 2, tx, tz, .7);
    }
    if (ctx.SH) ctx.SH.localCutDirty = ctx.SH.damageDirty = true;
    return true;
  }

  function indexParkingQuake(q, src, at, list = ctx.WORLD_ANCHORS?.parkedVehicles) {
    if (!list?.length) return 0;
    const segs = sim.quake?.rifts?.() ?? [];
    let queued = 0;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      if (!p || p._wreck || p._quakeQueued === src.seed) continue;
      const rift = segs.length ? riftAt(segs, p.x, p.z) : null;
      const overRift = !!rift && rift.gap < 1.5;
      const m = at ? at(p.x, p.z) : null;
      const strong = !!m && (m.pga >= 0.45 || m.liq >= 0.35);
      if (!overRift && !strong) continue;
      p._quakeQueued = src.seed;
      const u = (hash(`qpark:${p.x}:${p.z}:${src.seed}`) % 1000) / 1000;
      const due = overRift
        ? (q.time ?? src.time ?? 0) + rift.tOpen + 0.15
        : m.tS + m.td * (0.18 + 0.42 * u);
      const dx = overRift ? rift.dx : (p.x - src.x);
      const dz = overRift ? rift.dz : (p.z - src.z);
      const power = overRift ? Math.max(0.45, Math.min(0.95, 0.55 + (m?.pga ?? 0.3) * 0.4))
        : Math.min(0.88, Math.max(0.24, (m.pga || 0) * 0.72 + (m.liq || 0) * 0.5));
      quakeParked.push({ p, due, dx, dz, power, overRift, pga: m?.pga ?? 0, liq: m?.liq ?? 0, u,
        event: { quake: true, x: src.x, z: src.z, seed: src.seed, time: src.time } });
      queued++;
    }
    return queued;
  }

  function processQuakeParked() {
    for (let i = quakeParked.length - 1; i >= 0; i--) {
      const item = quakeParked[i];
      if (sim.time < item.due) continue;
      const { p, dx, dz, power, overRift, pga, liq, u, event } = item;
      quakeParked[i] = quakeParked[quakeParked.length - 1];
      quakeParked.pop();
      if (p._wreck) continue;
      const inRift = overRift && (sim.quake?.blocked?.(p.x, p.z, 0.9) || !sim.quake?.blocked);
      const quakeHit = inRift || (pga >= 0.55 && u < Math.min(0.75, (pga - 0.45) * 1.4)) || (liq >= 0.45 && u < liq * 0.7);
      if (quakeHit) {
        wreck(p, p.x, p.y, p.z, power, true, dx, dz, event);
      }
    }
  }

  // Drivers brake and stop once the S wave reaches their street and stay
  // stopped for the strong phase; a rupture across the carriageway closes
  // it. Trains get a simulated early warning off the P wave (BMKG / UrEDAS
  // style, not an existing KRL or MRT system) and brake before the S wave.
  function shakeStreets(q, src, at) {
    ctx.disasterMobility = api;
    quakeEdges = true;
    quakeHistory.push({ q, src, at });
    let longest = 0;
    for (const tile of ctx.EDGE_TILES) for (const e of tile.edges) {
      const m = at(e.midX, e.midZ);
      if (!m || m.mmi < 5.5) continue;
      e._qkFrom = m.tS + .4;
      e._qkUntil = m.tS + m.td * .9 + 6 + 4 * (m.mmi - 5.5);
      longest = Math.max(longest, e._qkUntil);
      const crossing = src.main && q.surface ? crossRupture(q,e) : undefined;
      const s = crossing ?? e.pl.L*.5;
      const elevated = e.r?.y && !e.r.underpass && e.pl.L>10 && e.yat?.(s)>ROAD_DECK_HEIGHT;
      const weakness = (hash(String(e.r?.id ?? e.i))%1000)/1000;
      const unseated = elevated && (crossing != null || m.pga+.002*m.pgv+.3*m.liq > .42+weakness*.62);
      if (unseated || crossing != null) pendingCuts.push({ e, s, seed:src.seed,
        due:m.tS+(unseated ? m.td*(.13+.18*weakness) : .15), reason:unseated ? 'bridge' : 'rupture' });
    }
    if (src.main) riftSpans(q);
    indexParkingQuake(q, src, at);
    if (quakeHistory.length === 1 && !events.length) parkedCount = ctx.WORLD_ANCHORS?.parkedVehicles?.length || 0;
    pendingCuts.sort((a,b)=>b.due-a.due);
    const warn = src.time + Math.max(0,src.depth / q.vp - (src.clock?.p ?? 0)) + .45;
    quake = { q, src, at, warn, warned: false, until: Math.max(longest, src.time + 30) + 60 };
  }
  // A deck whose pier stands where a rift opens loses that bay when the
  // ground parts under it: the trench takes the pier, the span drops in.
  function riftSpans(q) {
    const segs = sim.quake?.rifts?.() ?? [];
    if (!segs.length) return;
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const r of segs) {
      const pad = Math.abs(r.hw) * 1.6 + PIER;
      x0 = Math.min(x0, r.ax - pad, r.bx - pad); x1 = Math.max(x1, r.ax + pad, r.bx + pad);
      z0 = Math.min(z0, r.az - pad, r.bz - pad); z1 = Math.max(z1, r.az + pad, r.bz + pad);
    }
    for (const tile of ctx.EDGE_TILES) {
      if (tile.cx + tile.radius < x0 || tile.cx - tile.radius > x1 || tile.cz + tile.radius < z0 || tile.cz - tile.radius > z1) continue;
      for (const e of tile.edges) {
        if (!e.r?.y || e.r.underpass || !(e.pl.L > 4)) continue;
        const stations = roadBayStations(e);
        for (let k = 1; k < stations.length; k++) {
          const a = stations[k - 1], b = stations[k];
          let open = Infinity;
          for (const t of [a, (a + b) / 2, b]) {
            e.pl.atInto(t, edgeAt);
            const r = riftAt(segs, edgeAt[0], edgeAt[1]);
            if (r && r.gap < 0) open = Math.min(open, r.tOpen);
          }
          if (!Number.isFinite(open) || !(e.yat?.((a + b) / 2) > ROAD_DECK_HEIGHT)) continue;
          if (!e._hazard) { e._hazard = true; edges.push(e); }
          pendingCuts.push({ e, s: (a + b) / 2, seed: q.seed ?? 0, span: [a, b], reason: 'span', due: (q.time ?? 0) + open + .4 });
        }
      }
    }
  }
  function crossRupture(q, e) {
    const f = q.fault, L = e.pl.L;
    let prev = null;
    for (let j = 0; j <= 12; j++) {
      const s = j*L/12;
      e.pl.atInto(s, edgeAt);
      const dx = edgeAt[0] - f.ax, dz = edgeAt[1] - f.az;
      const along = (dx * f.sx + dz * f.sz) / f.L, n = dx * f.dipX + dz * f.dipZ;
      if (prev != null && Math.sign(n) !== Math.sign(prev) && along > 0 && along < 1 && sim.quake?.slipAlong?.(along) > .15) {
        return s - (L/12)*Math.abs(n)/(Math.abs(prev)+Math.abs(n));
      }
      prev = n;
    }
  }
  function stepQuake() {
    if (!quake) return;
    if (sim.time > quake.until) { quake = null; return; }
    railDamage.stepQuake();
    if (!quake.warned && sim.time >= quake.warn) {
      quake.warned = true;
      for (const t of ctx.TRAINS || []) t._shockUntil = Math.max(t._shockUntil || 0, quake.until - 30);
    }
    for (const T of ctx.TRAINS || []) {
      if (T._wreck || !((T.v || 0) > 8) || T._headX == null) continue;
      const m = quake.at(T._headX, T._headZ);
      if (!m || sim.time < m.tS || sim.time > m.tS + m.td || m.pga < .3) continue;
      // Still at speed when the strong phase arrives: lateral rail motion
      // lifts the flanges off the head (Joetsu Shinkansen, 2004).
      const tx = quake.src.x - T._headX, tz = quake.src.z - T._headZ, l = Math.hypot(tx, tz) || 1;
      T._wreck = { event: { quake: true, x: T._headX + tz / l * 5, z: T._headZ - tx / l * 5, seed: quake.src.seed }, time: sim.time,
        power: Math.min(1, Math.max(.2, (m.pga - .25) * 1.6 + (T.v - 8) * .02)) };
      T.v = T.acc = T.doorOpen = 0;
      derailed++;
      emitHook('onTrainDerailed', { train: T, wreck: T._wreck });
    }
  }
  function quakeFlee(p, dt, e) {
    if (!fleeing.has(p)) fleeing.add(p);
    p.mv = 0;
    const evKey = eventKeyOf(e);
    const skeletal = usesSkeletalRig(p);
    const inRift = !!sim.quake?.blocked?.(p.x, p.z, 0.25);
    let collapseRisk = 0;
    if (sim.hazardField) {
      sim.hazardField.sampleHazard(p.x, p.y ?? 0, p.z, hzScratch);
      collapseRisk = hzScratch.collapseRisk;
    }
    if (p._casualty) {
      const ground = ctx.getGroundY(p.x, p.z) - (skeletal ? 0 : 0.34);
      p.y += (ground - p.y) * Math.min(1, dt * 10);
      if (!skeletal) p.sitK = 1 + dt * 5;
      else p.sitK = 0;
      p.disasterPose = 'casualty';
      return;
    }
    const lethalRoll = (hash(`qcas:${p.id ?? 0}:${Math.round(p.x)}:${Math.round(p.z)}:${evKey}`) % 1000) / 1000;
    const lethalQuake = inRift || collapseRisk >= HAZARD_THRESHOLDS.collapseCasualty ||
      (e.mmi >= HAZARD_THRESHOLDS.mmiCasualty && collapseRisk >= 0.45 && lethalRoll < 0.65);
    if (lethalQuake && !hasKnockedEvent(p, `${evKey}:cas`)) {
      recordKnockedEvent(p, `${evKey}:cas`);
      recordKnockedEvent(p, evKey);
      p._knock = { left: Infinity, vx: 0, vz: 0, pose: 'casualty' };
      if (p._groundBefore == null) p._groundBefore = p.y;
      markCasualty(p, e, inRift ? 'quake-rift' : 'quake-collapse');
    } else if (!p._knock) {
      const injured = (e.mmi >= 8.2 || collapseRisk >= 0.55) && lethalRoll < 0.35;
      if (injured) {
        p._injured = true;
        p.healthState = 'INJURED';
      }
      const pose = injured ? 'fall_prone' : 'duck_cover';
      p._knock = { left: 2.5 + Math.max(0, e.mmi - 5.5) * 1.6, vx: 0, vz: 0, pose };
      p.disasterPose = pose;
      recordKnockedEvent(p, evKey);
      if (p._groundBefore == null) p._groundBefore = p.y;
    }
    const ground = ctx.getGroundY(p.x, p.z) - (skeletal ? 0 : 0.34);
    p.y += (ground - p.y) * Math.min(1, dt * 10);
    if (skeletal) {
      p.sitK = 0;
      p.disasterPose = p._casualty ? 'casualty' : (p._knock?.pose || 'duck_cover');
    } else {
      p.sitK = 1 + dt * 5;
      p.disasterPose = p._casualty ? 'casualty' : (p._knock?.pose || 'duck_cover');
    }
    if (p._knock && Number.isFinite(p._knock.left) && (p._knock.left -= dt) <= 0) {
      p._knock = null;
      if (!p._casualty) p.disasterPose = p._injured ? 'stumble' : 'none';
    }
  }
  function onBuildingDamaged(osmId, state, causePos = null, record = null, event = null) {
    if (osmId == null || !(state >= 2)) return null;
    const key = String(osmId);
    const ent = record?.entity;
    const cx = ent?.x ?? causePos?.x ?? 0;
    const cz = ent?.z ?? causePos?.z ?? 0;
    const x0 = ent?.x0 ?? (cx - 8), x1 = ent?.x1 ?? (cx + 8);
    const z0 = ent?.z0 ?? (cz - 8), z1 = ent?.z1 ?? (cz + 8);
    const prev = damagedBuildings.get(key);
    const nextState = Math.max(prev?.state ?? 0, state);
    const info = {
      osmId: key, state: nextState, x: cx, z: cz, x0, x1, z0, z1,
      causePos: causePos ?? (event ? { x: event.x ?? cx, z: event.z ?? cz } : { x: cx, z: cz }),
      time: sim.time, eventId: event ? eventKeyOf(event) : (prev?.eventId ?? `bldg:${key}`),
    };
    damagedBuildings.set(key, info);
    if (nextState >= 3 && sim.hazardField) {
      sim.hazardField.onBuildingDamaged({ id: key, state: nextState, time: sim.time, entity: { id: key, x: cx, z: cz, x0, x1, z0, z1 } });
    }
    const occupants = [];
    const intel = ctx.CITY_INTEL;
    let doorway = null;
    if (intel) {
      const rawAff = intel.byOsmId?.get?.(key);
      const aff = typeof rawAff === 'number'
        ? (intel.items?.[rawAff] ?? null)
        : (rawAff ?? intel.affordances?.find?.(a => String(a.osmId ?? a.id) === key) ?? null);
      if (aff) {
        doorway = { x: aff.doorX ?? aff.x ?? cx, y: aff.y ?? (ctx.getGroundY?.(cx, cz) ?? 0), z: aff.doorZ ?? aff.z ?? cz };
      }
      if (nextState >= 3 && typeof intel.markDestroyed === 'function') {
        const displaced = intel.markDestroyed(key, nextState);
        if (Array.isArray(displaced)) occupants.push(...displaced);
      } else if (typeof intel.getOccupants === 'function') {
        const occ = intel.getOccupants(key);
        if (occ) for (const o of occ) occupants.push(o);
      }
    }
    if (Array.isArray(record?.occupants)) occupants.push(...record.occupants);
    if (Array.isArray(causePos?.occupants)) occupants.push(...causePos.occupants);
    if (!doorway) doorway = { x: cx, y: ctx.getGroundY?.(cx, cz) ?? 0, z: cz };

    const evacuated = [], injured = [], bldgCasualties = [];
    const seenOcc = new Set();
    for (let i = 0; i < occupants.length; i++) {
      const occ = occupants[i];
      const occId = typeof occ === 'object' ? (occ.id ?? i) : occ;
      const dedupKey = `${key}:${occId}`;
      if (seenOcc.has(dedupKey)) continue;
      seenOcc.add(dedupKey);
      const roll = (hash(`indoor:${dedupKey}:${info.eventId}`) % 1000) / 1000;
      let outcome = 'evacuate';
      if (nextState >= 4) {
        outcome = roll < 0.75 ? 'casualty' : 'injured';
      } else if (nextState === 3) {
        outcome = roll < 0.25 ? 'casualty' : roll < 0.55 ? 'injured' : 'evacuate';
      }
      if (outcome === 'casualty') {
        if (!seenIndoorCasualties.has(dedupKey)) {
          seenIndoorCasualties.add(dedupKey);
          casualties++;
        }
        if (occ && typeof occ === 'object') {
          occ._casualty = true;
          occ.healthState = 'CASUALTY';
          occ.disasterPose = 'casualty';
          occ.mv = 0;
          if (!fleeing.has(occ)) fleeing.add(occ);
        }
        bldgCasualties.push(occ);
      } else if (outcome === 'injured') {
        if (occ && typeof occ === 'object') {
          occ._injured = true;
          occ.healthState = 'INJURED';
          occ.disasterPose = nextState >= 4 ? 'fall_prone' : 'stumble';
          occ.x = doorway.x; occ.y = doorway.y; occ.z = doorway.z;
          occ.st = 'walk';
          if (!fleeing.has(occ)) fleeing.add(occ);
        }
        injured.push(occ);
      } else {
        if (occ && typeof occ === 'object') {
          occ.healthState = occ.healthState || 'ALIVE';
          occ.disasterPose = 'startled';
          occ.x = doorway.x; occ.y = doorway.y; occ.z = doorway.z;
          occ.st = 'walk';
          if (!fleeing.has(occ)) fleeing.add(occ);
        }
        evacuated.push(occ);
      }
    }
    const allDisplaced = evacuated.concat(injured, bldgCasualties);
    const result = {
      osmId: key, state: nextState, closed: nextState >= 3,
      causePos: info.causePos, doorway, evacuated, injured, casualties: bldgCasualties, allDisplaced,
    };
    emitHook('onBuildingDamaged', result);
    return result;
  }

  function queryDestroyedZone(x, z, pad = 0, out = null) {
    const res = sim.hazardField?.queryDestroyedZone?.(x, z, pad, out) ?? null;
    if (res) return res;
    for (const b of damagedBuildings.values()) {
      if (b.state < 3) continue;
      if (x >= b.x0 - pad && x <= b.x1 + pad && z >= b.z0 - pad && z <= b.z1 + pad) {
        if (out) {
          out.reason = 'collapsed';
          out.severity = b.state >= 4 ? 1 : 0.8;
          out.x = x;
          out.z = z;
          return out;
        }
        return { reason: 'collapsed', severity: b.state >= 4 ? 1 : 0.8, x, z };
      }
    }
    return null;
  }

  // Blocks that lost storeys onto the street: their approaches get the
  // same obstruction checks a blast zone does, and indoor occupants interrupt.
  function damage(record, event) {
    if (!record) return;
    if (record.state >= 2) {
      const cause = event ? { x: event.x ?? record.entity?.x ?? 0, z: event.z ?? record.entity?.z ?? 0 } : null;
      onBuildingDamaged(record.id ?? record.entity?.id, record.state, cause, record, event);
    }
    if (!event?.quake || record.state < 3 || !record.entity) return;
    const b = record.entity, pad = Math.hypot(b.x1 - b.x0, b.z1 - b.z0) * .5 + 30;
    for (const tile of ctx.EDGE_TILES) {
      if (Math.abs(tile.cx - b.x) > tile.radius + pad || Math.abs(tile.cz - b.z) > tile.radius + pad) continue;
      for (const e of tile.edges) {
        if (e._hazard || Math.hypot(e.midX - b.x, e.midZ - b.z) > pad + e.pl.L * .5) continue;
        e._hazard = true;
        edges.push(e);
        dirty = edges.length;
      }
    }
  }

  // Catch an already moving body at its current location, not at the
  // parking anchor. One kick, never a second wreck or lane release.
  function catchRoll(w, gx, gz) {
    const { x, z, wave } = w.rollFront;
    const dx = gx - x, dz = gz - z, distance = Math.hypot(dx, dz);
    if (sim.time < lastWaveTime(wave, distance) && sim.time < wave.start + wave.span) return;
    w.rollFront = null;
    const boost = .62 * w.power * lastWaveGain(distance / wave.reach);
    if (boost < .015 || distance < .01) return;
    const body = vehicleBody(w.type), kick = boost * body.throw;
    const tilt = Math.sign(w.yawRate);
    w.vx += kick * dx / distance;
    w.vz += kick * dz / distance;
    w.vy += kick * .56 * body.loft;
    w.spin += tilt * kick * body.spin;
    w.rest = restingRoll(w.type, Math.hypot(w.power, boost), tilt);
    w.lastWaveAt = sim.time;
  }

  // Ballistic flight, ground bounce with Coulomb friction, and walls. Returns
  // false once the body is at rest on one of its stable faces.
  function fly(w, dt) {
    const gx = w.x + w.ox, gz = w.z + w.oz;
    if (w.rollFront) catchRoll(w, gx, gz);
    const ground = bodies.groundAt(w, gx, gz);
    w.lift = Math.max(0, w.lift + w.base - ground);
    w.base = ground;
    const airborne = w.lift > 0.02 || w.vy > 0;
    if (airborne) {
      if (sim.ledger.zones?.length) {
        sim.field(gx, gz, pulse);
        if (pulse.surfaceWind) {
          w.vx += pulse.wx * dt * 6;
          w.vz += pulse.wz * dt * 6;
        }
      }
      w.vy -= 9.81 * dt;
      w.roll += w.spin * dt;
    } else {
      const v = Math.hypot(w.vx, w.vz), stop = 0.62 * 9.81 * dt;
      const k = v > stop ? (v - stop) / v : 0;
      w.vx *= k; w.vz *= k;
      // Settle onto the nearest resting face rather than freezing mid-roll.
      w.roll += (w.rest - w.roll) * Math.min(1, dt * 7);
      w.spin = 0;
    }
    const nx = w.ox + w.vx * dt, nz = w.oz + w.vz * dt;
    if (w.vx || w.vz) {
      from.x = gx; from.z = gz; from.y = to.y = ground + w.lift + 0.7;
      to.x = w.x + nx; to.z = w.z + nz;
      const hit = sim.sweep ? sim.sweep(from, to, 0.6) : null;
      if (hit && hit.fid >= 0) {
        // Crumple against the wall: lose the horizontal motion, keep falling.
        w.vx *= -0.12; w.vz *= -0.12;
        w.spin *= 0.4;
      } else { w.ox = nx; w.oz = nz; }
    }
    w.lift = Math.max(0, w.lift + w.vy * dt);
    if (w.lift === 0 && w.vy < 0) {
      w.vy = w.vy < -3 ? -w.vy * 0.22 : 0;
      w.spin *= 0.5;
    }
    w.yaw += w.yawRate * dt * (airborne ? 1 : Math.min(1, Math.hypot(w.vx, w.vz) / 3));
    w.y = ground + w.lift + rollLift(w.roll, w.w, w.h);
    bodies.mark(w);
    w.moving = airborne || Math.hypot(w.vx, w.vz) > 0.05 || Math.abs(w.rest - w.roll) > 0.01;
    return w.moving || !!w.rollFront;
  }
  const at = new Float64Array(4), pulse = { x: 0, z: 0, p: 0 };
  let until = 0, cursor = 0, reroutes = 0, emergencyStops = 0, casualties = 0, derailed = 0;
  let dirty = 0, debrisCount = 0, parkedCount = 0;

  function close(e, s, reason) {
    if (e._cut) return;
    e._cut = true;
    roads.set(e.i, { id: e.i, road: e.r?.id, s, reason, time: sim.time });
  }

  function supportLost(e, s, x, y, z, pad = 0) {
    if (e.r?.y && !e.r.underpass && y > ROAD_DECK_HEIGHT) return roadSupport.lost(e, x, y, z, pad);
    return !!sim.terrain?.blocked(x, z, pad) || !!sim.quake?.blocked?.(x, z, pad);
  }

  function blockedLane(e, lane, s, lat, pad) {
    lane.atInto(Math.max(0, Math.min(lane.L, s)), at);
    const x = at[0] + lat * at[3], z = at[1] - lat * at[2];
    const y = e.yat?.(s) ?? ctx.getGroundY(x, z);
    const elevated = e.r?.y && !e.r.underpass && y > ROAD_DECK_HEIGHT;
    return supportLost(e, s, x, y, z, pad) || !!sim.rubbleBlocked?.(x, y, z, pad)
      || (!elevated && !sim.rubbleBlocked && sim.blocked(x, z, pad));
  }

  function inspect(e) {
    if (e._cut) return;
    for (const lane of e.lanes) {
      const n = Math.max(1, Math.ceil(lane.L / 2));
      for (let i = 0; i <= n; i++) {
        const s = lane.L * i / n;
        if (blockedLane(e, lane, s, 0, 1.25)) {
          close(e, s, 'obstruction');
          return;
        }
      }
    }
  }

  function impact(event) {
    ctx.disasterMobility = api;
    railDamage.impact(event);
    events.push(event);
    if (isMeteorRoll(event)) rolls.set(event, { x: event.x, z: event.z, wave: createLastWave(event) });
    const span = eventSpan(event);
    const tailDur = event.nuclear && event.outer ? ((event.energy?.duration ?? 1) * 3) : 0;
    until = Math.max(until, event.time + sim.arrival(event, span) + tailDur + 0.65);
    for (const tile of ctx.EDGE_TILES) {
      if (Math.hypot(tile.cx - event.x, tile.cz - event.z) > tile.radius + span + 40) continue;
      for (const e of tile.edges) {
        const distance = Math.hypot(e.midX - event.x, e.midZ - event.z) - e.pl.L * 0.5 - e.r.w;
        if (distance > span + 40) continue;
        if (!e._hazard) {
          e._hazard = true;
          edges.push(e);
        }
        if (!event.secondary && e.r?.y && !e.r.underpass && e.pl.L > 4) {
          const lost = lostSpans(e, event);
          if (lost.length) {
            for (const span of lost) {
              e.pl.atInto((span[0] + span[1]) / 2, edgeAt);
              const d = Math.hypot(edgeAt[0] - event.x, edgeAt[1] - event.z);
              // The hole takes the pier at once; the blast lifts at the front.
              pendingCuts.push({ e, s: (span[0] + span[1]) / 2, seed: event.seed, span, reason: 'span',
                due: event.time + (event.crater > 0 && d < event.crater * 1.04 + PIER ? .25 : sim.arrival(event, d) + .1) });
            }
            pendingCuts.sort((a, b) => b.due - a.due);
          }
        }
        if (distance <= event.crater + 5) inspect(e);
        // Close when the front gets there, not before: debris, wrecks, glass.
        else if (sim.pressure(event, e.midX, e.midZ) >= SWEEP.road) {
          swept.push({ e, event, at: Math.max(0, Math.hypot(e.midX - event.x, e.midZ - event.z) - e.pl.L * 0.5) });
        }
      }
    }
    indexParking(event);
  }

  function indexParking(event) {
    const anchors = ctx.WORLD_ANCHORS?.parkedVehicles;
    const grid = ctx.trafficHazards.parkedGrid(anchors);
    if (events.length === 1 && !quakeHistory.length) parkedCount = anchors?.length || 0;
    const span = eventSpan(event);
    for (let gx = Math.floor((event.x - span) / 240); gx <= (event.x + span) / 240; gx++) {
      for (let gz = Math.floor((event.z - span) / 240); gz <= (event.z + span) / 240; gz++) {
        const cell = grid.get(((gx + 1024) << 12) | (gz + 1024));
        if (!cell) continue;
        for (const p of cell) {
          const distance = Math.hypot(p.x - event.x, p.z - event.z);
          if (!p._wreck && distance <= span) parked.push({ p, event, distance });
        }
      }
    }
  }

  function wreck(v, x, y, z, power, stationary, dirX, dirZ, source) {
    if (v._wreck) return;
    const type = stationary ? v.kind || 'car' : v.type;
    const tilt = Math.sin(x * 71 + z * 13) < 0 ? -1 : 1;
    const body = vehicleBody(type);
    // Light vehicles are thrown and tumble; heavy ones slide and tip.
    // Oblique meteor impacts add downrange entry momentum so vehicles fly along
    // the combined radial + entry vector throughout the sweep radius.
    let vxDir = dirX, vzDir = dirZ, dirGain = 1;
    if (source && !source.nuclear && !source.quake) {
      const hv = Math.hypot(source.vx || 0, source.vz || 0);
      const v3 = Math.hypot(source.vx || 0, source.vy || 0, source.vz || 0);
      const dl0 = Math.hypot(dirX, dirZ) || 1;
      if (hv > 1e-3 && v3 > 0) {
        const skew = Math.min(1, hv / v3), hx = source.vx / hv, hz = source.vz / hv;
        const align = (dirX / dl0) * hx + (dirZ / dl0) * hz;
        vxDir = dirX / dl0 + hx * skew * .35;
        vzDir = dirZ / dl0 + hz * skew * .35;
        dirGain = 1.24 + .38 * skew * Math.max(0, align);
      } else dirGain = 1.22;
    }
    const speed = source?.nuclear
      ? Math.min(body.throw * 3.2, power * body.throw * (1.4 + 2.6 * Math.min(1, power)))
      : power * body.throw * dirGain;
    const dl = Math.hypot(vxDir, vzDir);
    const base = y ?? 0.12;
    const damage = {
      id: stationary ? `park:${x}:${z}` : `vehicle:${v.uid}`, type, x, z,
      y: base, base, time: sim.time, power, roll: 0, yaw: 0, parked: stationary,
      ox: 0, oz: 0, lift: 0, vx: dl ? vxDir / dl * speed : 0, vz: dl ? vzDir / dl * speed : 0,
      vy: speed * (0.22 + 0.3 * power) * body.loft, spin: tilt * speed * body.spin, yawRate: tilt * (0.4 + 1.6 * power),
      rest: restingRoll(type, power, tilt), w: body.w, h: body.h, moving: true, _activeWreck: true,
    };
    const roll = rolls.get(source);
    if (roll && sim.time < lastWaveTime(roll.wave, Math.hypot(x - roll.x, z - roll.z)) &&
        sim.time < roll.wave.start + roll.wave.span) damage.rollFront = roll;
    bodies.place(damage, v, stationary);
    v._wreck = damage;
    damaged.push(v);
    wrecks.push(damage);
    thrown.push(damage);
    // Wrecked vehicles inside a dry thermal blast can suffer fuel-tank ignition
    // (higher probability on cars/buses/trucks than motorbikes), emitting diesel smoke & fire.
    if (source && !source.water && !source.quake && power >= .32 && sim.effects?.igniteFuel) {
      const h = (Math.imul(((x * 73) | 0) ^ ((z * 197) | 0) ^ (source.seed || 0), 2654435761) >>> 0) % 1000 / 1000;
      const fuelP = type === 'bus' || type === 'tj' || type === 'truck' ? .52 : type === 'moto' || type === 'bike' ? .14 : .34;
      if (h < fuelP * Math.min(1.2, power * 1.15)) {
        const rFire = type === 'bus' || type === 'tj' || type === 'truck' ? 4.2 : type === 'moto' ? 1.5 : 2.6;
        sim.effects.igniteFuel(x, base + .6, z, rFire, 55 + 75 * h, h, 'vehicle');
      }
    }
    if (!stationary) {
      v.v = v.acc = v.dwell = v.dwellGlow = 0;
      v.brake = -1;
      if (v.spbu) v.spbu.spd = 0;
      ctx.trafficHazards.release(v);
      emitHook('onVehicleWrecked', { vehicle: v, wreck: damage, source });
    }
  }

  function strike(v, x, y, z) {
    if (v._wreck) return;
    const p = sim.field(x, z, pulse).p;
    if (p >= sweepThreshold(v.type) || (p > 0 && (v.spbu ? sim.terrain.blocked(x, z, 0) : supportLost(v.e, v.s, x, y, z)))) {
      wreck(v, x, y, z, p, false, pulse.x, pulse.z, pulse.source);
    } else if (p > 0.02) {
      // Drivers at the edge of the swept zone stop and stay stopped a while.
      v._shockUntil = Math.max(v._shockUntil || 0, sim.time + 4 + p * 40);
    }
  }

  function step(dt = 1 / 60) {
    railDamage.step();
    if (pendingCuts.length) applyCuts();
    if (quake) stepQuake();
    if (quakeParked.length) processQuakeParked();
    if (!events.length && !edges.length && !wrecks.length && !quakeParked.length && !sim.hazardField?.hasSources?.()) return;
    bodies.recheck(wrecks, thrown);
    for (let i = thrown.length - 1; i >= 0; i--) {
      if (!fly(thrown[i], dt)) {
        thrown[i]._activeWreck = false;
        thrown[i] = thrown[thrown.length - 1];
        thrown.pop();
      }
    }
    // Settled rubble or fallen trees can cut an otherwise empty approach long after the wave.
    for (let i = 0; dirty > 0 && i < 6 && edges.length > 0; i++, dirty--) {
      inspect(edges[cursor]);
      cursor = (cursor + 1) % edges.length;
    }
    // The shared obstruction index syncs at the end of this fixed tick.
    const obstacles = sim.ledger.debris.length + (sim.ledger.props?.size ?? 0) + (sim.ledger.trees?.size ?? 0);
    if (obstacles !== debrisCount) {
      debrisCount = obstacles;
      dirty = edges.length;
    }
    // Stage 1 appends parking after the disaster tools can already be used.
    const anchors = ctx.WORLD_ANCHORS?.parkedVehicles;
    if (anchors && anchors.length !== parkedCount) {
      ctx.trafficHazards.parkedGrid(anchors);
      const startIdx = anchors.length < parkedCount ? 0 : parkedCount;
      const fresh = [];
      for (let i = startIdx; i < anchors.length; i++) {
        const p = anchors[i];
        if (!p || p._wreck) continue;
        fresh.push(p);
        for (const event of events) {
          const distance = Math.hypot(p.x - event.x, p.z - event.z);
          if (distance <= eventSpan(event)) parked.push({ p, event, distance });
        }
      }
      if (fresh.length && quakeHistory.length) {
        for (const qh of quakeHistory) indexParkingQuake(qh.q, qh.src, qh.at, fresh);
      }
      parkedCount = anchors.length;
    }
    for (let i = parked.length - 1; i >= 0; i--) {
      const { p, event, distance } = parked[i];
      if (sim.wave(event) < distance) continue;
      const power = sim.pressure(event, p.x, p.z);
      if (power >= sweepThreshold(p.kind || 'car') || sim.terrain.blocked(p.x, p.z, 0)) {
        wreck(p, p.x, p.y, p.z, power, true, p.x - event.x, p.z - event.z, event);
      }
      parked[i] = parked[parked.length - 1];
      parked.pop();
    }
    for (let i = swept.length - 1; i >= 0; i--) {
      const s = swept[i];
      if (sim.wave(s.event) < s.at) continue;
      close(s.e, s.e.pl.L * 0.5, 'blast');
      swept[i] = swept[swept.length - 1];
      swept.pop();
    }
    bodies.cutTraffic(edges, (v, x, y, z, dx, dz) => wreck(v, x, y, z, 0, false, dx, dz, null));
    if (sim.time > until) { bodies.sync(); return; }
    for (const e of edges) {
      if (!e._vehCnt) continue;
      for (let li = 0; li < e.veh.length; li++) {
        for (const v of e.veh[li]) {
          if (v._wreck) continue;
          e.lanes[li].atInto(v.s, at);
          const lat = (v.lat || 0) + (v.laneSlide || 0);
          strike(v, at[0] + lat * at[3], e.yat(v.s), at[1] - lat * at[2]);
        }
      }
    }
    for (const v of ctx.trafficHazards.forecourt) {
      const sp = v.spbu;
      const y = ctx.trafficHazards.sample(sp.dock, sp.ln, sp.s, at);
      strike(v, at[0], y, at[1]);
    }
    bodies.sync();
  }

  function isEdgeFieldBlocked(edge) {
    if (!edge?.pl || !sim.hazardField) return false;
    const L = edge.pl.L;
    for (let i = 0; i <= 2; i++) {
      const s = L * i * 0.5;
      edge.pl.atInto(s, edgeAt);
      const y = edge.yat ? edge.yat(s) : (ctx.getGroundY?.(edgeAt[0], edgeAt[1]) ?? 0);
      sim.hazardField.sampleHazard(edgeAt[0], y, edgeAt[1], hzScratch);
      if (hzScratch.blocked || hzScratch.waterDepth >= 0.45 || hzScratch.fireHeat >= 0.45) return true;
    }
    return false;
  }

  function roadGap(v, front, chooseNext) {
    const e = v.e;
    const hasFieldSources = !!(sim.hazardField?.hasSources?.() || sim.ledger.fires?.length);
    const nxFieldBlocked = hasFieldSources && v.nx && !v.nx._cut && isEdgeFieldBlocked(v.nx);
    if ((v.nx?._cut || nxFieldBlocked) && !v._noExit) {
      const next = chooseNext(v);
      if (next && !next._cut && !(hasFieldSources && isEdgeFieldBlocked(next))) {
        v.nx = next;
        reroutes++;
      } else if (v.nx?._cut) {
        // A null next edge normally means "continue out of the map".
        // Retain the closed edge for resumption after reset instead.
        v._noExit = true;
      } else {
        return Math.max(0, e.pl.L - v.s - front - 1);
      }
    }
    if (!v.nx && !v._noExit) {
      if (e.uTurn?._cut) v._noExit = true;
      else for (const o of e.out) if (o._cut) { v._noExit = true; break; }
    }
    const noExit = v.nx?._cut || (!v.nx && v._noExit);
    let gap = noExit ? Math.max(0, e.pl.L - v.s - front - 1) : Infinity;
    if (!e._hazard && !wrecks.length && !hasFieldSources) return gap;
    const lane = e.lanes[v.lane], lat = (v.lat || 0) + (v.laneSlide || 0);
    const look = Math.max(0, Math.min(e.pl.L - v.s, front + 7 + v.v * v.v / 6));
    const n = Math.max(1, Math.ceil(look / 1.5));
    for (let i = 0; i <= n; i++) {
      const d = i * look / n;
      if (e._hazard && blockedLane(e, lane, v.s + d, lat, 1.1)) {
        close(e, v.s + d, 'obstruction');
        gap = Math.min(gap, Math.max(0, d - front - 1.6));
        break;
      }
      if (wrecks.length || hasFieldSources || sim.ledger.zones?.length) {
        lane.atInto(Math.min(lane.L, v.s + d), at);
        const px = at[0] + lat * at[3], pz = at[1] - lat * at[2];
        const py = e.yat ? e.yat(v.s + d) : (ctx.getGroundY?.(px, pz) ?? 0);
        if (wrecks.length && bodies.blocked(px, py, pz, 1.1, v._wreck)) {
          gap = Math.min(gap, Math.max(0, d - front - 1.6));
          break;
        }
        // Temporary exclusion must not become a permanent rubble cut.
        if (sim.ledger.zones?.length && sim.contaminated(at[0], at[1])) {
          gap = Math.min(gap, Math.max(0, d - front - 1.6));
          break;
        }
        if (hasFieldSources && sim.hazardField) {
          sim.hazardField.sampleHazard(px, py, pz, hzScratch);
          if (hzScratch.blocked || hzScratch.waterDepth >= 0.45 || hzScratch.fireHeat >= 0.45) {
            gap = Math.min(gap, Math.max(0, d - front - 1.6));
            break;
          }
        }
      }
    }
    return gap;
  }

  function clearPath(x, z, endX, endZ, pad, y0, y1 = y0) {
    const dx = endX - x, dz = endZ - z;
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (1.5 * pad)));
    for (let i = 1; i <= n; i++) {
      const u = i / n, px = x + dx * u, pz = z + dz * u;
      const y = y0 == null ? ctx.getGroundY(px, pz) : y0 + (y1 - y0) * u;
      if (sim.blocked(px, pz, pad) || bodies.blocked(px, y, pz, pad)) return false;
    }
    return true;
  }

  // A train in the swept zone is a heavy vehicle like any other: the front
  // that throws buses derails it. It stays where it came off the rails.
  function derail(train, length) {
    const pl = train.c.pl;
    for (let d = -length; d <= 0; d += 6) {
      const s = train.h + train.dir * d;
      if (s < 0 || s > pl.L) continue;
      pl.atInto(s, at);
      const g = ctx.getGroundY?.(at[0], at[1]) ?? 0;
      const y = train.c.yAt?.(s) ?? g;
      if (y < g - 1.4) continue;
      for (const e of events) {
        const dist = Math.hypot(at[0] - e.x, at[1] - e.z);
        if (dist > eventSpan(e) || sim.wave(e) < dist) continue;
        const p = sim.pressure(e, at[0], at[1]);
        if (p < SWEEP.heavy && !(Math.abs(y - g) <= 2.5 && sim.terrain.blocked(at[0], at[1], 0))) continue;
        train._wreck = { event: e, time: sim.time, power: p };
        train.v = train.acc = train.doorOpen = 0;
        derailed++;
        emitHook('onTrainDerailed', { train, wreck: train._wreck });
        return true;
      }
    }
    return false;
  }

  function railGap(train, length) {
    return railDamage.gap(train, length, { near, active: sim.time <= until, derail, onBrake: () => emergencyStops++ });
  }

  function isRailBlackout(train) {
    if (!train || !sim.outageAt) return false;
    let x = train._headX, z = train._headZ;
    if (x == null && train.c?.pl) {
      train.c.pl.atInto(Math.max(0, Math.min(train.h ?? 0, train.c.pl.L)), at);
      x = at[0]; z = at[1];
    }
    return x != null && sim.outageAt(x, z) > 0;
  }

  function near(x, z, pad) {
    if (quake && sim.time < quake.until) return true;
    if (sim.hazardField?.hasSources?.()) return true;
    for (let i = events.length - 1; i >= 0; i--) {
      const e = events[i];
      if ((x - e.x) ** 2 + (z - e.z) ** 2 <= (eventSpan(e) + 40 + pad) ** 2) return true;
    }
    return false;
  }

  function danger(x, z) {
    if (quake) {
      const mmi = sim.quake?.shakingAt?.(x, z) ?? 0;
      if (mmi >= 5.5) {
        qThreat.x = x; qThreat.z = z; qThreat.mmi = mmi;
        qThreat.seed = quake.src?.seed ?? 0;
        qThreat.eventId = `quake:${qThreat.seed}`;
        return qThreat;
      }
    }
    let threat = null, best = -Infinity;
    for (let i = events.length - 1; i >= 0; i--) {
      const e = events[i], d2 = (x - e.x) ** 2 + (z - e.z) ** 2;
      const span = eventSpan(e);
      if (d2 > (span + 40) ** 2) continue;
      const d = Math.sqrt(d2), age = sim.time - e.time - sim.arrival(e, d);
      if (age < 0) {
        if (d <= e.crater * 1.12 + 2 && sim.blocked(x, z, 1.8)) return e;
        continue;
      }
      const p = sim.pressure(e, x, z);
      if (e.nuclear && d <= e.reach * .46 && sim.time < e.time + e.lifetime) return e;
      // Survivors keep clear of a devastated block for minutes, not seconds.
      if ((age > 40 + p * 400 || p < 0.025) && !sim.blocked(x, z, 12)) continue;
      const score = p - age * 0.003;
      if (score > best) { best = score; threat = e; }
    }
    if (threat) return threat;
    if (sim.hazardField?.hasActiveHazards?.()) {
      const y = ctx.getGroundY?.(x, z) ?? 0;
      sim.hazardField.sampleHazard(x, y, z, hzScratch);
      if (hzScratch.severity >= HAZARD_THRESHOLDS.severityDanger || hzScratch.blocked ||
          hzScratch.waterDepth >= HAZARD_THRESHOLDS.waterDanger ||
          hzScratch.fireHeat >= HAZARD_THRESHOLDS.fireDanger ||
          hzScratch.toxicLevel >= HAZARD_THRESHOLDS.toxicDanger ||
          hzScratch.collapseRisk >= HAZARD_THRESHOLDS.collapseDanger) {
        fieldThreat.id = hzScratch.eventId ?? 'field';
        fieldThreat.eventId = fieldThreat.id;
        fieldThreat.hasRadial = Number.isFinite(hzScratch.sourceX) && Number.isFinite(hzScratch.sourceZ);
        fieldThreat.x = fieldThreat.hasRadial ? hzScratch.sourceX : x;
        fieldThreat.z = fieldThreat.hasRadial ? hzScratch.sourceZ : z;
        fieldThreat.severity = hzScratch.severity;
        fieldThreat.overpressure = hzScratch.overpressure;
        fieldThreat.windX = hzScratch.windX;
        fieldThreat.windZ = hzScratch.windZ;
        fieldThreat.waterDepth = hzScratch.waterDepth;
        fieldThreat.waterVx = hzScratch.waterVx;
        fieldThreat.waterVz = hzScratch.waterVz;
        fieldThreat.fireHeat = hzScratch.fireHeat;
        fieldThreat.toxicLevel = hzScratch.toxicLevel;
        fieldThreat.collapseRisk = hzScratch.collapseRisk;
        fieldThreat.blocked = hzScratch.blocked;
        return fieldThreat;
      }
    }
    return null;
  }

  // Choose a connected exit, never a straight-line shortcut through a building.
  // New crosswalk entries still belong to the normal signal/yield controller.
  function escapeJunction(p, seg, end, e, cfd) {
    if (cfd && !end) return;
    const opts = cfd ? seg.out : seg.out[end];
    let best = -Infinity, chosen = null, enter = 0;
    for (const opt of opts) {
      const next = cfd ? opt : opt.seg, start = cfd ? 0 : opt.enterEnd;
      if (next.kind === 'xw' || (cfd && (!next.cfdClosed || next._cut))) continue;
      next.pl.atInto(start ? next.pl.L : 0, at);
      if (!clearPath(p.x, p.z, at[0] + at[3] * p.lat, at[1] - at[2] * p.lat, 0.42)) continue;
      next.pl.atInto(start ? Math.max(0, next.pl.L - 10) : Math.min(next.pl.L, 10), at);
      if (sim.blocked(at[0], at[1], 0.6)) continue;
      const score = Math.hypot(at[0] - e.x, at[1] - e.z) - (next === p.prevSeg ? 18 : 0);
      if (score > best) { best = score; chosen = next; enter = start; }
    }
    const exit = seg.midExit?.[end];
    if (!chosen && !exit) return;
    p.prevSeg = seg;
    const next = chosen || exit.seg;
    p._detour = null;
    if (cfd) p.cfdE = next;
    else p.seg = next;
    p.st = 'walk';
    p.d = enter ? -1 : 1;
    p.s = chosen ? (enter ? next.pl.L : 0) : exit.s;
  }

  function flee(p, dt, e, heightAt, impulseOnly = false) {
    if (e.quake) { quakeFlee(p, dt, e); return true; }
    const skeletal = usesSkeletalRig(p);
    if (p._casualty && !p._knock) {
      if (!fleeing.has(p)) fleeing.add(p);
      p.mv = 0;
      p.disasterPose = 'casualty';
      const ground = ctx.getGroundY(p.x, p.z) - (skeletal ? 0 : 0.34);
      p.y += (ground - p.y) * Math.min(1, dt * 14);
      if (!skeletal) p.sitK = 1 + dt * 5;
      else p.sitK = 0;
      return true;
    }
    if (e.fieldHazard) {
      if (!fleeing.has(p)) fleeing.add(p);
      const evKey = eventKeyOf(e);
      const wSpeed = Math.hypot(e.waterVx || 0, e.waterVz || 0);
      const lethalField = (e.waterDepth >= HAZARD_THRESHOLDS.waterCasualty) ||
        (e.fireHeat >= 0.95) || (e.collapseRisk >= 0.95);
      if (lethalField && !hasKnockedEvent(p, `${evKey}:cas`)) {
        recordKnockedEvent(p, `${evKey}:cas`);
        recordKnockedEvent(p, evKey);
        p._knock = { left: Infinity, vx: 0, vz: 0, pose: 'casualty' };
        if (p._groundBefore == null) p._groundBefore = p.y;
        markCasualty(p, e, 'field-hazard');
        return true;
      }
      const pushFlow = (e.waterDepth >= 0.55 && wSpeed >= 1.6) || (e.overpressure >= SWEEP.knock);
      if (pushFlow && !hasKnockedEvent(p, evKey)) {
        recordKnockedEvent(p, evKey);
        const vx = (e.waterVx || 0) * 0.8 + (e.windX || 0) * 0.4;
        const vz = (e.waterVz || 0) * 0.8 + (e.windZ || 0) * 0.4;
        p._knock = { left: 0.9, vx, vz, vy: 0, lift: 0, drag: 3.5, pose: 'stumble' };
        p.disasterPose = 'stumble';
        if (p._groundBefore == null) p._groundBefore = p.y;
      }
      if (p._knock) {
        const k = p._knock, nx = p.x + k.vx * dt, nz = p.z + k.vz * dt;
        const f = Math.exp(-(k.drag ?? 3.5) * dt);
        k.vx *= f; k.vz *= f;
        if (clearPath(p.x, p.z, nx, nz, 0.3)) { p.x = nx; p.z = nz; }
        else k.vx = k.vz = 0;
        p.disasterPose = p._casualty ? 'casualty' : (k.pose || 'stumble');
        if (Number.isFinite(k.left) && (k.left -= dt) <= 0) {
          p._knock = null;
          p.disasterPose = p._injured ? 'stumble' : 'none';
        }
        return true;
      }
      if (!p._casualty) p.disasterPose = e.waterDepth >= 0.25 ? 'stumble' : 'startled';
      return false;
    }
    const cfd = !!p.cfdE, seg = cfd ? p.cfdE : p.seg;
    const pl = seg.pl, lat = p.lat || 0;
    const crossing = seg.kind === 'xw';
    const power = sim.pressure(e, p.x, p.z);
    const step = dt * Math.min(5.2, (p.v || 1.2) * (1.65 + power * 1.65));
    if (!fleeing.has(p)) fleeing.add(p);
    p.mv = 0;
    if (sim.terrain.blocked(p.x, p.z, 0)) {
      if (p._groundBefore == null) p._groundBefore = p.y;
      p.y += (ctx.getGroundY(p.x, p.z) - p.y) * Math.min(1, dt * 6);
      return true;
    }
    const away = Math.hypot(p.x - e.x, p.z - e.z) || 1;
    const evKey = eventKeyOf(e);
    // The front itself knocks people down and slides them outward before they run.
    // Keyed per event so multi-strike disasters affect survivors again.
    if (!hasKnockedEvent(p, evKey) && power > SWEEP.knock && sim.wave(e) >= away) {
      // The blast wind behind a nuclear front throws a person bodily: the
      // speed follows the dynamic pressure, so the heavy zone flings people
      // tens of metres and a weak gust only shoves them over.
      const s = e.nuclear ? Math.min(38, 2 + 40 * power ** 1.2) : Math.min(9, 2 + 10 * power);
      // Close to the strike nobody gets back up.
      const down = power > SWEEP.casualty;
      const pose = down ? 'casualty' : power > 0.22 ? 'fall_prone' : 'stumble';
      p._knock = { left: down ? Infinity : 1.1 + 4 * power, vx: (p.x - e.x) / away * s, vz: (p.z - e.z) / away * s,
        vy: e.nuclear ? Math.min(9, 6 * power) : 0, lift: 0, drag: e.nuclear ? 1.6 : 4.5, pose };
      recordKnockedEvent(p, evKey);
      if (down) markCasualty(p, e, 'blast');
      else {
        if (power > 0.25) { p._injured = true; p.healthState = 'INJURED'; }
        p.disasterPose = pose;
      }
      if (p._groundBefore == null) p._groundBefore = p.y;
    }
    if (p._knock) {
      const k = p._knock, nx = p.x + k.vx * dt, nz = p.z + k.vz * dt;
      // Airborne: no ground friction, only air drag; sliding once down.
      const f = Math.exp(-(k.lift > 0 || k.vy > 0 ? .35 : k.drag ?? 4.5) * dt);
      k.vx *= f; k.vz *= f;
      if (clearPath(p.x, p.z, nx, nz, 0.3)) {
        // Keep the lane parameter on the slide so getting up does not walk back.
        pl.atInto(p.s, at);
        p.s = Math.max(0, Math.min(pl.L, p.s + (nx - p.x) * at[2] + (nz - p.z) * at[3]));
        p.x = nx; p.z = nz;
      } else k.vx = k.vz = k.vy = 0;
      const ground = ctx.getGroundY(p.x, p.z) - (skeletal ? 0 : 0.34);
      if (k.vy > 0 || k.lift > 0) {
        k.lift = Math.max(0, k.lift + k.vy * dt);
        k.vy -= 9.81 * dt;
        if (k.lift <= 0 && k.vy < 0) k.vy = k.lift = 0;
        p.y = ground + k.lift;
      } else {
        // Skeletal rig plays true stumble/fall_prone at ground level; legacy rig lowers sitK.
        p.y += (ground - p.y) * Math.min(1, dt * 14);
      }
      if (skeletal) {
        p.sitK = 0;
      } else {
        p.sitK = 1 + dt * 5;
      }
      p.disasterPose = p._casualty ? 'casualty' : (k.pose || 'fall_prone');
      if (Number.isFinite(k.left) && (k.left -= dt) <= 0) {
        p._knock = null;
        if (!p._casualty) p.disasterPose = p._injured ? 'stumble' : 'none';
      }
      return true;
    }
    if (impulseOnly) return false;
    if (crossing && seg.xw) seg.xw.activePeds++;
    if (sim.blocked(p.x, p.z, 0.28) || sim.wave(e) < Math.hypot(p.x - e.x, p.z - e.z)) return;
    pl.atInto(p.s, at);
    const outward = (p.x - e.x) * at[2] + (p.z - e.z) * at[3];
    if (!crossing && p._detour !== seg && Math.abs(outward) > 0.5) p.d = outward > 0 ? 1 : -1;
    // A seated passenger or a connector can be several metres from the lane.
    // Walk back to its projection before consuming any more arc length.
    const offset = Math.hypot(at[0] + at[3] * lat - p.x, at[1] - at[2] * lat - p.z);
    let s = p.s;
    if (offset < 0.08) {
      s = Math.max(0, Math.min(pl.L, p.s + step * p.d));
      if (s === p.s && step > 0) {
        escapeJunction(p, seg, p.d > 0 ? 1 : 0, e, cfd);
        return;
      }
      pl.atInto(s, at);
    }
    const dx = at[0] + at[3] * lat - p.x, dz = at[1] - at[2] * lat - p.z;
    const k = Math.min(1, step / Math.max(0.001, Math.hypot(dx, dz)));
    const x = p.x + dx * k, z = p.z + dz * k;
    if (!clearPath(p.x, p.z, x, z, 0.36)) {
      // Keep the reversal until the next junction rather than oscillating
      // against the same piece of rubble every pedestrian tick.
      p._detour = seg;
      p.d *= -1;
      return;
    }
    p.s = s;
    p.x = x; p.z = z;
    const y = cfd ? seg.yat(s) : heightAt(seg, s);
    p.y += (y - p.y) * Math.min(1, dt * 8);
    p.mv = k > 0 && dx * dx + dz * dz > 1e-8 ? 1 : 0;
    if (!p._casualty) p.disasterPose = p._injured ? 'stumble' : 'none';
  }

  // Emergency transit & ride-hail egress: wrecked TransJakarta buses, derailed
  // trains, and wrecked Gojek/GoCar release survivors cleanly at the actual
  // wreck door/position (NEVER teleporting to stations/origin) or mark lethal
  // casualties persistently.
  function resolveTransitHazard(p, vehicleOrTrain, hazard = null) {
    if (!p) return null;
    const v = vehicleOrTrain;
    const w = v?._wreck || null;
    const isTrain = !!(v && (v.c?.pl || v._headX != null || v.isMRT || v.isLRT || p.st === 'riding_rail'));
    const vType = isTrain ? 'train' : (w?.type || v?.type || v?.kind || 'car');
    const isBus = !isTrain && /bus|tj|coach/i.test(vType);
    const isMoto = !isTrain && /moto|ojol|bajaj/i.test(vType);

    let wx, wy, wz, heading = 0;
    if (w && Number.isFinite(w.x)) {
      wx = w.x + (w.ox || 0);
      wz = w.z + (w.oz || 0);
      wy = Number.isFinite(w.y) ? w.y : (ctx.getGroundY?.(wx, wz) ?? 0);
      heading = Number.isFinite(w.heading) ? (w.heading + (w.yaw || 0)) : (w.yaw || 0);
    } else if (isTrain && Number.isFinite(v._headX)) {
      wx = v._headX;
      wz = v._headZ;
      wy = Number.isFinite(v._headY) ? v._headY : (ctx.getGroundY?.(wx, wz) ?? 0);
      heading = v._headYaw || 0;
    } else if (v && Number.isFinite(v.x) && Number.isFinite(v.z)) {
      wx = v.x;
      wz = v.z;
      wy = Number.isFinite(v.y) ? v.y : (ctx.getGroundY?.(wx, wz) ?? 0);
      heading = v.yaw || v.ry || 0;
    } else if (v?.e?.lanes?.[v.lane ?? 0]) {
      v.e.lanes[v.lane ?? 0].atInto(Math.max(0, Math.min(v.e.pl.L, v.s || 0)), at);
      wx = at[0]; wz = at[1];
      wy = v.e.yat ? v.e.yat(v.s || 0) : (ctx.getGroundY?.(wx, wz) ?? 0);
      heading = Math.atan2(-at[3], at[2]);
    } else {
      wx = p.x ?? 0; wz = p.z ?? 0; wy = p.y ?? 0;
    }

    const hz = hazard ?? (sim.hazardField ? sim.hazardField.sampleHazard(wx, wy, wz, hzScratch) : null);
    const severe = !!(w || (hz && (hz.severity >= 0.45 || hz.blocked || hz.waterDepth >= 0.55 || hz.fireHeat >= 0.45)));
    if (!severe) return { action: 'none', x: wx, y: wy, z: wz };

    const rawPower = Math.max(
      w?.power || 0,
      hz?.overpressure || 0,
      (hz?.fireHeat || 0) * 0.72,
      (hz?.collapseRisk || 0) * 0.72,
      (hz?.waterDepth || 0) >= HAZARD_THRESHOLDS.waterCasualty ? 0.9 : 0
    );
    const shield = isTrain ? 0.58 : isBus ? 0.68 : isMoto ? 1.0 : 0.78;
    const effPower = rawPower * shield;
    const evKey = eventKeyOf(w?.event) || (hz?.eventId ?? 'transit');
    const roll = (hash(`egress:${p.id ?? 0}:${evKey}:${Math.round(wx)}`) % 1000) / 1000;
    const lethal = effPower >= SWEEP.casualty ||
      (effPower >= 0.28 && roll < (effPower - 0.22) * 1.4) ||
      ((hz?.waterDepth || 0) >= HAZARD_THRESHOLDS.waterCasualty);

    if (v?.passengers instanceof Set) v.passengers.delete(p.id);
    if (v && v.passengerId === p.id) v.passengerId = null;

    if (lethal) {
      p.x = wx; p.y = wy; p.z = wz;
      p._knock = { left: Infinity, vx: 0, vz: 0, pose: 'casualty' };
      recordKnockedEvent(p, evKey);
      markCasualty(p, w?.event ?? hz, isTrain ? 'rail-wreck' : 'vehicle-wreck');
      p.onDeck = false;
      p.railTrainId = null;
      p.tjBusId = null;
      p.hailReq = null;
      const res = { action: 'casualty', x: wx, y: wy, z: wz, pose: 'casualty', healthState: 'CASUALTY' };
      emitHook('onTransitEgress', { agent: p, vehicle: v, ...res });
      return res;
    }

    // Release survivor cleanly right outside the actual wreck door (never teleport!).
    const doorOffset = isTrain ? 1.9 : isBus ? 1.65 : isMoto ? 0.75 : 1.25;
    const nx = -Math.sin(heading), nz = Math.cos(heading);
    const cands = [
      [wx + nx * doorOffset, wz + nz * doorOffset],
      [wx - nx * doorOffset, wz - nz * doorOffset],
    ];
    let ex = wx, ez = wz, foundClear = false;
    for (const [cx, cz] of cands) {
      if (!sim.blocked(cx, cz, 0.35) && !queryDestroyedZone(cx, cz, 0.35, dzScratch)) {
        ex = cx; ez = cz; foundClear = true;
        break;
      }
    }
    const ey = Math.max(ctx.getGroundY?.(ex, ez) ?? wy, isTrain && wy > (ctx.getGroundY?.(ex, ez) ?? 0) + 2.5 ? wy : (ctx.getGroundY?.(ex, ez) ?? wy));
    p.x = ex; p.y = ey; p.z = ez;
    p.st = 'walk';
    p.onDeck = false;
    p.railTrainId = null;
    p.tjBusId = null;
    p.hailReq = null;
    p._egressedFrom = w?.id ?? v?.id ?? v?.uid ?? 'transit';
    if (!fleeing.has(p)) fleeing.add(p);
    if (!foundClear) {
      p.mv = 0;
      p.disasterPose = 'duck_cover';
      const res = { action: 'trapped', x: ex, y: ey, z: ez, pose: 'duck_cover', healthState: p.healthState || 'ALIVE' };
      emitHook('onTransitEgress', { agent: p, vehicle: v, ...res });
      return res;
    }
    if (effPower >= 0.16) {
      p._injured = true;
      p.healthState = 'INJURED';
      p.disasterPose = 'stumble';
    } else {
      p.healthState = p.healthState || 'ALIVE';
      p.disasterPose = 'startled';
    }
    const res = { action: 'egress', x: ex, y: ey, z: ez, pose: p.disasterPose, healthState: p.healthState };
    emitHook('onTransitEgress', { agent: p, vehicle: v, ...res });
    return res;
  }

  // Retroactively replay active/past impacts AND earthquakes onto late-streamed
  // West/South Jakarta regions (new edges, trees, props, parked vehicles, rail).
  function replayLateRegion(regionBbox = null, newTrees = null, newProps = null, newParked = null) {
    const inBox = (x, z, pad = 0) => !regionBbox || (
      x >= regionBbox.x0 - pad && x <= regionBbox.x1 + pad &&
      z >= regionBbox.z0 - pad && z <= regionBbox.z1 + pad
    );
    let edgesTouched = 0, parkedQueued = 0, propsReplayed = 0;
    if (events.length || quakeHistory.length) ctx.disasterMobility = api;

    // 1. Edges inside regionBbox
    for (const tile of ctx.EDGE_TILES || []) {
      if (regionBbox && (tile.cx + tile.radius < regionBbox.x0 || tile.cx - tile.radius > regionBbox.x1 ||
          tile.cz + tile.radius < regionBbox.z0 || tile.cz - tile.radius > regionBbox.z1)) continue;
      for (const e of tile.edges || []) {
        for (const event of events) {
          const span = eventSpan(event);
          const dist = Math.hypot(e.midX - event.x, e.midZ - event.z) - e.pl.L * 0.5 - (e.r?.w || 4);
          if (dist > span + 40) continue;
          if (!e._hazard) { e._hazard = true; edges.push(e); edgesTouched++; }
          if (dist <= event.crater + 5) inspect(e);
          else if (sim.pressure(event, e.midX, e.midZ) >= SWEEP.road) {
            if (sim.wave(event) >= Math.max(0, Math.hypot(e.midX - event.x, e.midZ - event.z) - e.pl.L * 0.5)) {
              close(e, e.pl.L * 0.5, 'blast');
            } else {
              swept.push({ e, event, at: Math.max(0, Math.hypot(e.midX - event.x, e.midZ - event.z) - e.pl.L * 0.5) });
            }
          }
        }
        for (const { q, src, at: qAt } of quakeHistory) {
          const m = qAt?.(e.midX, e.midZ);
          if (!m || m.mmi < 5.5) continue;
          e._qkFrom = m.tS + .4;
          e._qkUntil = m.tS + m.td * .9 + 6 + 4 * (m.mmi - 5.5);
          if (!e._hazard) { e._hazard = true; edges.push(e); edgesTouched++; }
        }
      }
    }

    // 2. Parked vehicles (explicit list or newly streamed anchors in regionBbox)
    const anchors = ctx.WORLD_ANCHORS?.parkedVehicles || [];
    const parkList = Array.isArray(newParked) && newParked.length
      ? newParked
      : anchors.filter(p => p && !p._wreck && inBox(p.x, p.z, 1));
    if (anchors.length) {
      ctx.trafficHazards?.parkedGrid?.(anchors);
      parkedCount = anchors.length;
    }
    for (const p of parkList) {
      if (!p || p._wreck) continue;
      for (const event of events) {
        const distance = Math.hypot(p.x - event.x, p.z - event.z);
        if (distance > eventSpan(event)) continue;
        if (sim.wave(event) >= distance) {
          const power = sim.pressure(event, p.x, p.z);
          if (power >= sweepThreshold(p.kind || 'car') || sim.terrain?.blocked?.(p.x, p.z, 0)) {
            wreck(p, p.x, p.y, p.z, power, true, p.x - event.x, p.z - event.z, event);
            parkedQueued++;
          }
        } else {
          parked.push({ p, event, distance });
          parkedQueued++;
        }
      }
    }
    for (const qh of quakeHistory) {
      parkedQueued += indexParkingQuake(qh.q, qh.src, qh.at, parkList);
    }
    if (quakeParked.length) processQuakeParked();

    // 3. Trees (impacts + active/past quakes)
    const treesReplayed = sim.vegetation?.replayLateRegion?.(regionBbox, newTrees) ?? 0;

    // 4. Props (impacts + active/past quakes)
    if (sim.props) {
      if (events.length) { sim.props.onStreetReady?.(); propsReplayed += events.length; }
      for (const qh of quakeHistory) {
        if (sim.props.shake) { sim.props.shake(qh.src, qh.at); propsReplayed++; }
      }
    }
    if (newProps && Array.isArray(newProps) && !sim.props) propsReplayed = 0;

    // 5. Rail tracks
    railDamage.replay?.();
    if (edgesTouched) dirty = edges.length;

    return {
      replayedEvents: events.length,
      replayedQuakes: quakeHistory.length,
      edgesTouched,
      parkedQueued,
      treesReplayed,
      propsReplayed,
    };
  }

  function reset() {
    pendingCuts.length = 0;
    roadSupport.reset();
    railDamage.reset();
    for (const e of edges) {
      e._hazard = e._cut = false;
      roads.delete(e.i);
    }
    for (const v of damaged) {
      if (!v._wreck.parked) {
        v.brake = 0;
        v._hasSnap = false;
      }
      v._wreck = null;
      if (v._quakeQueued !== undefined) v._quakeQueued = null;
    }
    for (const p of ctx.WORLD_ANCHORS?.parkedVehicles || []) {
      if (p && p._quakeQueued !== undefined) p._quakeQueued = null;
    }
    bodies.reset();
    for (const v of ctx.VEH) {
      if (v._noExit && !v.nx) v.nx = ctx.trafficHazards.chooseNext(v);
      if (v._shockUntil) v._shockUntil = 0;
      if (v._noExit) v._noExit = false;
    }
    for (const t of ctx.TRAINS || []) { t._shockUntil = 0; t._braking = false; t._wreck = null; }
    if (quakeEdges) for (const tile of ctx.EDGE_TILES || []) for (const e of tile.edges) e._qkFrom = e._qkUntil = 0;
    quake = null;
    quakeEdges = false;
    quakeHistory.length = 0;
    quakeParked.length = 0;
    damagedBuildings.clear();
    seenIndoorCasualties.clear();
    thrown.length = 0;
    rolls.clear();
    for (const p of fleeing) {
      p._detour = null;
      p._knock = null;
      p._knocked = false;
      p._knockEvents = null;
      p._lastKnockEventId = null;
      p._casualty = false;
      p._injured = false;
      p.disasterPose = 'none';
      p.healthState = 'ALIVE';
      if (p._groundBefore != null) {
        p.y = p._groundBefore;
        p._groundBefore = null;
        p._visSnap = false;
      }
    }
    events.length = edges.length = parked.length = damaged.length = wrecks.length = swept.length = 0;
    casualties = derailed = 0;
    until = cursor = reroutes = emergencyStops = dirty = debrisCount = parkedCount = 0;
    fleeing.clear();
    pedestrians.reset();
    ctx.disasterMobility = null;
  }

  // Pre-impact airburst panic: drivers beneath a besar/raksasa sky breakup
  // hit emergency brakes as the overhead pressure wave strikes the street.
  function airburst(p) {
    if (p.secondary || (p.size !== 'besar' && p.size !== 'raksasa')) return;
    const r = p.size === 'raksasa' ? 420 : 240;
    const arrival = sim.time + Math.max(0, p.y) / 343;
    for (const v of ctx.VEH || []) {
      if (v._wreck || !v.e) continue;
      const dx = (v.e.midX ?? 0) - p.x, dz = (v.e.midZ ?? 0) - p.z;
      if (dx * dx + dz * dz < r * r) {
        v._shockUntil = Math.max(v._shockUntil || 0, arrival + 4.5);
        emergencyStops++;
      }
    }
  }

  const pedestrians = createPedestrianEvacuation({ sim, danger, clearPath, queryDestroyedZone,
    react: (p, dt, threat, heightAt) => flee(p, dt, threat, heightAt, true) });
  const api = {
    impact, airburst, step, reset, dispose: reset, roadGap, clearPath, railGap, isRailBlackout,
    near, danger, flee, pedestrians, damage, quake: shakeStreets,
    onBuildingDamaged, queryDestroyedZone, resolveTransitHazard, replayLateRegion,
    on, setHooks, supportLost,
    shocked: v => v._shockUntil > sim.time || (v.e?._qkUntil > sim.time && v.e._qkFrom <= sim.time),
    stats: () => ({ closedRoads: roads.size, bridgeCuts: roadSupport.stats(), wrecks: wrecks.length, reroutes, evacuations: fleeing.size,
      pedestrianResponse: pedestrians.stats(), emergencyStops, casualties, derailed, damagedBuildings: damagedBuildings.size }),
  };
  return api;
}
