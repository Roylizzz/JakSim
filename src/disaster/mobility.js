import { craterUniforms } from './crater-shader.js';
import { hash } from './random.js';
import { createLastWave, isMeteorRoll, lastWaveGain, lastWaveTime } from './meteor-dust.js';
import { riftAt } from './quake-rift.js';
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

export function createMobility(ctx, sim) {
  const { roads, wrecks } = sim.ledger;
  const rolls = new Map();
  const events = [], edges = [], parked = [], damaged = [], fleeing = new Set(), thrown = [], swept = [];
  const from = { x: 0, y: 0, z: 0 }, to = { x: 0, y: 0, z: 0 };
  // Earthquake: one live shaking source at a time (main shock, then each
  // aftershock). Never allocate per actor: one mutable threat record.
  let quake = null, quakeEdges = false;
  const qThreat = { quake: true, x: 0, z: 0, mmi: 0 };
  const edgeAt = [0, 0, 0, 0];
  const pendingCuts = [], brokenSpans = new Set();
  const decks = craterUniforms(ctx);
  const PIER = 30, CHUNK = 15;
  // A quake unseats the span over the rupture or the one that walked off its
  // bearings: the whole bay between its two piers falls, not a notch.
  function unseat(e, s, seed) {
    const key = e.r?.id ?? e.i;
    if (brokenSpans.has(key)) return;
    brokenSpans.add(key);
    const phase = (hash(String(key)) % 1000) / 1000 * PIER, L = e.pl.L;
    const a = Math.max(0, phase + Math.floor((s - phase) / PIER) * PIER);
    dropSpan(e, [a, Math.min(L, a + PIER)], seed);
  }
  function applyCuts() {
    while (pendingCuts.length && pendingCuts.at(-1).due <= sim.time) {
      const {e,s,reason,seed,span} = pendingCuts.pop();
      close(e,s,reason);
      if (!e._hazard) { e._hazard = true; edges.push(e); }
      if (reason === 'bridge') unseat(e,s,seed);
      if (reason === 'span') dropSpan(e,span,seed);
    }
  }

  // A deck is a chain of simply supported spans between piers. Where the
  // ground under a pier is excavated, or the blast lifts a span off its
  // bearings, that span has nothing to stand on: the whole length to the
  // next surviving pier comes down, never a cantilever hanging over the
  // hole. Piers are not mapped, so they are assumed every PIER metres
  // along the deck, phased by the road's own hash.
  function lostSpans(e, event) {
    const L = e.pl.L, key = String(e.r?.id ?? e.i);
    const phase = (hash(key) % 1000) / 1000 * PIER;
    const hole = event.crater > 0 ? event.crater * 1.04 : 0;
    const lift = event.nuclear ? .85 : .8;
    const out = [];
    // Pier stations along this edge, then each bay between two stations.
    const stations = [0];
    for (let p = phase; p < L; p += PIER) if (p > 1 && p < L - 1) stations.push(p);
    stations.push(L);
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
    const width = Math.min(12, Math.max(2.5, (e.lanes?.length || 1) * (e.lw || 3.4) * .6));
    const n = Math.max(1, Math.ceil((b - a) / CHUNK)), len = (b - a) / n;
    for (let i = 0; i < n; i++) {
      const s = a + (i + .5) * len;
      e.pl.atInto(s, edgeAt);
      const [x, z, tx, tz] = edgeAt, y = e.yat(s);
      if (!(y > 2.5)) continue;
      const slot = decks.uDeckCount.value;
      if (slot < decks.uDeckCut.value.length / 8) {
        decks.uDeckCut.value.set([x, y, z, width, tx, tz, len * .5 + .4, 0], slot * 8);
        decks.uDeckCount.value++;
      }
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
  }

  // Drivers brake and stop once the S wave reaches their street and stay
  // stopped for the strong phase; a rupture across the carriageway closes
  // it. Trains get a simulated early warning off the P wave (BMKG / UrEDAS
  // style, not an existing KRL or MRT system) and brake before the S wave.
  function shakeStreets(q, src, at) {
    ctx.disasterMobility = api;
    quakeEdges = true;
    let longest = 0;
    for (const tile of ctx.EDGE_TILES) for (const e of tile.edges) {
      const m = at(e.midX, e.midZ);
      if (!m || m.mmi < 5.5) continue;
      e._qkFrom = m.tS + .4;
      e._qkUntil = m.tS + m.td * .9 + 6 + 4 * (m.mmi - 5.5);
      longest = Math.max(longest, e._qkUntil);
      const crossing = src.main && q.surface ? crossRupture(q,e) : undefined;
      const s = crossing ?? e.pl.L*.5;
      const elevated = e.r?.y && !e.r.underpass && e.pl.L>10 && e.yat?.(s)>2.5;
      const weakness = (hash(String(e.r?.id ?? e.i))%1000)/1000;
      const unseated = elevated && (crossing != null || m.pga+.002*m.pgv+.3*m.liq > .42+weakness*.62);
      if (unseated || crossing != null) pendingCuts.push({ e, s, seed:src.seed,
        due:m.tS+(unseated ? m.td*(.13+.18*weakness) : .15), reason:unseated ? 'bridge' : 'rupture' });
    }
    if (src.main) riftSpans(q);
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
        if (!e.r?.y || e.r.underpass || e._spansDropped || !(e.pl.L > 4)) continue;
        const key = String(e.r?.id ?? e.i), L = e.pl.L;
        const phase = (hash(key) % 1000) / 1000 * PIER;
        const stations = [0];
        for (let p = phase; p < L; p += PIER) if (p > 1 && p < L - 1) stations.push(p);
        stations.push(L);
        for (let k = 1; k < stations.length; k++) {
          const a = stations[k - 1], b = stations[k];
          let open = Infinity;
          for (const t of [a, (a + b) / 2, b]) {
            e.pl.atInto(t, edgeAt);
            const r = riftAt(segs, edgeAt[0], edgeAt[1]);
            if (r && r.gap < 0) open = Math.min(open, r.tOpen);
          }
          if (!Number.isFinite(open) || !(e.yat?.((a + b) / 2) > 2.5)) continue;
          e._spansDropped = true;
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
      T._wreck = { event: { quake: true, x: T._headX + tz / l * 5, z: T._headZ - tx / l * 5 }, time: sim.time,
        power: Math.min(1, Math.max(.2, (m.pga - .25) * 1.6 + (T.v - 8) * .02)) };
      T.v = T.acc = T.doorOpen = 0;
      derailed++;
    }
  }
  function quakeFlee(p, dt, e) {
    if (!fleeing.has(p)) fleeing.add(p);
    p.mv = 0;
    // Drop, cover, hold on: down on the pavement until the strong phase passes.
    if (!p._knock) {
      p._knock = { left: 2.5 + Math.max(0, e.mmi - 5.5) * 1.6, vx: 0, vz: 0 };
      p._knocked = true;
      if (p._groundBefore == null) p._groundBefore = p.y;
    }
    p.y += (ctx.getGroundY(p.x, p.z) - 0.34 - p.y) * Math.min(1, dt * 10);
    p.sitK = 1 + dt * 5;
    if ((p._knock.left -= dt) <= 0) p._knock = null;
  }
  // Blocks that lost storeys onto the street: their approaches get the
  // same obstruction checks a blast zone does.
  function damage(record, event) {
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
    const ground = sim.terrain?.blocked(gx, gz, 0) ? ctx.getGroundY(gx, gz) : w.base;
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

  function blockedLane(lane, s, lat, pad) {
    lane.atInto(Math.max(0, Math.min(lane.L, s)), at);
    const x = at[0] + lat * at[3], z = at[1] - lat * at[2];
    return sim.blocked(x, z, pad);
  }

  function inspect(e) {
    if (e._cut) return;
    for (const lane of e.lanes) {
      const n = Math.max(1, Math.ceil(lane.L / 2));
      for (let i = 0; i <= n; i++) {
        const s = lane.L * i / n;
        if (blockedLane(lane, s, 0, 1.25)) {
          close(e, s, 'obstruction');
          return;
        }
      }
    }
  }

  function impact(event) {
    ctx.disasterMobility = api;
    events.push(event);
    if (isMeteorRoll(event)) rolls.set(event, { x: event.x, z: event.z, wave: createLastWave(event) });
    until = Math.max(until, event.time + sim.arrival(event, event.reach) + 0.65);
    for (const tile of ctx.EDGE_TILES) {
      if (Math.hypot(tile.cx - event.x, tile.cz - event.z) > tile.radius + event.reach + 40) continue;
      for (const e of tile.edges) {
        const distance = Math.hypot(e.midX - event.x, e.midZ - event.z) - e.pl.L * 0.5 - e.r.w;
        if (distance > event.reach + 40) continue;
        if (!e._hazard) {
          e._hazard = true;
          edges.push(e);
        }
        if (!event.secondary && e.r?.y && !e.r.underpass && e.pl.L > 4 && !e._spansDropped) {
          const lost = lostSpans(e, event);
          if (lost.length) {
            e._spansDropped = true;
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
    if (events.length === 1) parkedCount = anchors?.length || 0;
    for (let gx = Math.floor((event.x - event.reach) / 240); gx <= (event.x + event.reach) / 240; gx++) {
      for (let gz = Math.floor((event.z - event.reach) / 240); gz <= (event.z + event.reach) / 240; gz++) {
        const cell = grid.get(((gx + 1024) << 12) | (gz + 1024));
        if (!cell) continue;
        for (const p of cell) {
          const distance = Math.hypot(p.x - event.x, p.z - event.z);
          if (!p._wreck && distance <= event.reach) parked.push({ p, event, distance });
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
    const speed = power * body.throw;
    const dl = Math.hypot(dirX, dirZ);
    const base = (sim.terrain.blocked(x, z, 0) ? ctx.getGroundY(x, z) : y ?? 0.12);
    const damage = {
      id: stationary ? `park:${x}:${z}` : `vehicle:${v.uid}`, type, x, z,
      y: base, base, time: sim.time, power, roll: 0, yaw: 0, parked: stationary,
      ox: 0, oz: 0, lift: 0, vx: dl ? dirX / dl * speed : 0, vz: dl ? dirZ / dl * speed : 0,
      vy: speed * (0.22 + 0.3 * power) * body.loft, spin: tilt * speed * body.spin, yawRate: tilt * (0.4 + 1.6 * power),
      rest: restingRoll(type, power, tilt), w: body.w, h: body.h, moving: true,
    };
    const roll = rolls.get(source);
    if (roll && sim.time < lastWaveTime(roll.wave, Math.hypot(x - roll.x, z - roll.z)) &&
        sim.time < roll.wave.start + roll.wave.span) damage.rollFront = roll;
    v._wreck = damage;
    damaged.push(v);
    wrecks.push(damage);
    thrown.push(damage);
    if (!stationary) {
      v.v = v.acc = v.dwell = v.dwellGlow = 0;
      v.brake = -1;
      if (v.spbu) v.spbu.spd = 0;
      else close(v.e, v.s, 'wreck');
      ctx.trafficHazards.release(v);
    }
  }

  function strike(v, x, y, z) {
    if (v._wreck) return;
    const p = sim.field(x, z, pulse).p;
    if (p >= sweepThreshold(v.type) || (p > 0 && sim.terrain.blocked(x, z, 0))) {
      wreck(v, x, y, z, p, false, pulse.x, pulse.z, pulse.source);
    } else if (p > 0.02) {
      // Drivers at the edge of the swept zone stop and stay stopped a while.
      v._shockUntil = Math.max(v._shockUntil || 0, sim.time + 4 + p * 40);
    }
  }

  function step(dt = 1 / 60) {
    if (pendingCuts.length) applyCuts();
    if (quake) stepQuake();
    if (!events.length && !edges.length) return;
    for (let i = thrown.length - 1; i >= 0; i--) {
      if (!fly(thrown[i], dt)) { thrown[i] = thrown[thrown.length - 1]; thrown.pop(); }
    }
    // Settled rubble can cut an otherwise empty approach long after the wave.
    for (let i = 0; dirty > 0 && i < 6; i++, dirty--) {
      inspect(edges[cursor]);
      cursor = (cursor + 1) % edges.length;
    }
    // The shared obstruction index syncs at the end of this fixed tick.
    const obstacles = sim.ledger.debris.length + (sim.ledger.props?.size ?? 0);
    if (obstacles !== debrisCount) {
      debrisCount = obstacles;
      dirty = edges.length;
    }
    // Stage 1 appends parking after the disaster tools can already be used.
    const anchors = ctx.WORLD_ANCHORS?.parkedVehicles;
    if (anchors && anchors.length !== parkedCount) {
      ctx.trafficHazards.parkedGrid(anchors);
      for (let i = anchors.length < parkedCount ? 0 : parkedCount; i < anchors.length; i++) {
        const p = anchors[i];
        if (!p || p._wreck) continue;
        for (const event of events) {
          const distance = Math.hypot(p.x - event.x, p.z - event.z);
          if (distance <= event.reach) parked.push({ p, event, distance });
        }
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
    if (sim.time > until) return;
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
  }

  function roadGap(v, front, chooseNext) {
    const e = v.e;
    if (v.nx?._cut && !v._noExit) {
      const next = chooseNext(v);
      if (next) {
        v.nx = next;
        reroutes++;
      } else {
        // A null next edge normally means "continue out of the map".
        // Retain the closed edge for resumption after reset instead.
        v._noExit = true;
      }
    }
    if (!v.nx && !v._noExit) {
      if (e.uTurn?._cut) v._noExit = true;
      else for (const o of e.out) if (o._cut) { v._noExit = true; break; }
    }
    const noExit = v.nx?._cut || (!v.nx && v._noExit);
    let gap = noExit ? Math.max(0, e.pl.L - v.s - front - 1) : Infinity;
    if (!e._hazard) return gap;
    const lane = e.lanes[v.lane], lat = (v.lat || 0) + (v.laneSlide || 0);
    const look = Math.max(0, Math.min(e.pl.L - v.s, front + 7 + v.v * v.v / 6));
    const n = Math.max(1, Math.ceil(look / 1.5));
    for (let i = 0; i <= n; i++) {
      const d = i * look / n;
      if (blockedLane(lane, v.s + d, lat, 1.1)) {
        close(e, v.s + d, 'obstruction');
        gap = Math.min(gap, Math.max(0, d - front - 1.6));
        break;
      }
      // Temporary exclusion must not become a permanent rubble cut.
      if (sim.ledger.zones?.length && sim.contaminated(at[0], at[1])) {
        gap = Math.min(gap, Math.max(0, d - front - 1.6));
        break;
      }
    }
    return gap;
  }

  function clearPath(x, z, endX, endZ, pad) {
    const dx = endX - x, dz = endZ - z;
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (1.5 * pad)));
    for (let i = 1; i <= n; i++) if (sim.blocked(x + dx * i / n, z + dz * i / n, pad)) return false;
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
      for (const e of events) {
        const dist = Math.hypot(at[0] - e.x, at[1] - e.z);
        if (dist > e.reach || sim.wave(e) < dist) continue;
        const p = sim.pressure(e, at[0], at[1]);
        if (p < SWEEP.heavy && !sim.terrain.blocked(at[0], at[1], 0)) continue;
        train._wreck = { event: e, time: sim.time, power: p };
        train.v = train.acc = train.doorOpen = 0;
        derailed++;
        return true;
      }
    }
    return false;
  }

  function railGap(train, length) {
    if (train._wreck) return 0;
    const pl = train.c.pl;
    const look = 18 + train.v * 2 + train.v * train.v / 1.6;
    pl.atInto(Math.max(0, Math.min(train.h, pl.L)), at);
    if (!near(at[0], at[1], length + look)) return Infinity;
    if (sim.time <= until && derail(train, length)) return 0;
    let gap = Infinity;
    for (let d = -length; d <= look; d += 2) {
      const s = train.h + train.dir * d;
      if (s < 0 || s > pl.L) continue;
      pl.atInto(s, at);
      if (sim.blocked(at[0], at[1], 1.9)) {
        gap = Math.max(0, d - 5);
        break;
      }
      if (d <= 0 && sim.time <= until && sim.field(at[0], at[1], pulse).p > 0.12) {
        train._shockUntil = sim.time + 6;
      }
    }
    if (gap < Infinity && !train._braking) emergencyStops++;
    train._braking = gap < Infinity;
    return gap;
  }

  function near(x, z, pad) {
    if (quake && sim.time < quake.until) return true;
    for (let i = events.length - 1; i >= 0; i--) {
      const e = events[i];
      if ((x - e.x) ** 2 + (z - e.z) ** 2 <= (e.reach + 40 + pad) ** 2) return true;
    }
    return false;
  }

  function danger(x, z) {
    if (quake) {
      const mmi = sim.quake?.shakingAt?.(x, z) ?? 0;
      if (mmi >= 5.5) { qThreat.x = x; qThreat.z = z; qThreat.mmi = mmi; return qThreat; }
    }
    let threat = null, best = -Infinity;
    for (let i = events.length - 1; i >= 0; i--) {
      const e = events[i], d2 = (x - e.x) ** 2 + (z - e.z) ** 2;
      if (d2 > (e.reach + 40) ** 2) continue;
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
    return threat;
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

  function flee(p, dt, e, heightAt) {
    if (e.quake) return quakeFlee(p, dt, e);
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
      return;
    }
    const away = Math.hypot(p.x - e.x, p.z - e.z) || 1;
    // The front itself knocks people down and slides them outward before they run.
    if (!p._knocked && power > SWEEP.knock && sim.wave(e) >= away) {
      const s = Math.min(9, 2 + 10 * power);
      // Close to the strike nobody gets back up.
      const down = power > SWEEP.casualty;
      p._knock = { left: down ? Infinity : 1.1 + 4 * power, vx: (p.x - e.x) / away * s, vz: (p.z - e.z) / away * s };
      if (down) casualties++;
      p._knocked = true;
      if (p._groundBefore == null) p._groundBefore = p.y;
    }
    if (p._knock) {
      const k = p._knock, nx = p.x + k.vx * dt, nz = p.z + k.vz * dt, f = Math.exp(-4.5 * dt);
      k.vx *= f; k.vz *= f;
      if (clearPath(p.x, p.z, nx, nz, 0.3)) {
        // Keep the lane parameter on the slide so getting up does not walk back.
        pl.atInto(p.s, at);
        p.s = Math.max(0, Math.min(pl.L, p.s + (nx - p.x) * at[2] + (nz - p.z) * at[3]));
        p.x = nx; p.z = nz;
      } else k.vx = k.vz = 0;
      // Seated pose lowered to the ground: down, legs out, then back up to run.
      p.y += (ctx.getGroundY(p.x, p.z) - 0.34 - p.y) * Math.min(1, dt * 14);
      p.sitK = 1 + dt * 5;
      if ((k.left -= dt) <= 0) p._knock = null;
      return;
    }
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
  }

  function reset() {
    pendingCuts.length = decks.uDeckCount.value = 0;
    brokenSpans.clear();
    for (const e of edges) {
      e._hazard = e._cut = e._spansDropped = false;
      roads.delete(e.i);
    }
    for (const v of damaged) {
      if (!v._wreck.parked) {
        v.brake = 0;
        v._hasSnap = false;
      }
      v._wreck = null;
    }
    for (const v of ctx.VEH) {
      if (v._noExit && !v.nx) v.nx = ctx.trafficHazards.chooseNext(v);
      if (v._shockUntil) v._shockUntil = 0;
      if (v._noExit) v._noExit = false;
    }
    for (const t of ctx.TRAINS || []) { t._shockUntil = 0; t._braking = false; t._wreck = null; }
    if (quakeEdges) for (const tile of ctx.EDGE_TILES || []) for (const e of tile.edges) e._qkFrom = e._qkUntil = 0;
    quake = null;
    quakeEdges = false;
    thrown.length = 0;
    rolls.clear();
    for (const p of fleeing) {
      p._detour = null;
      p._knock = null;
      p._knocked = false;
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
    ctx.disasterMobility = null;
  }

  const api = {
    impact, step, reset, dispose: reset, roadGap, clearPath, railGap, near, danger, flee, damage, quake: shakeStreets,
    shocked: v => v._shockUntil > sim.time || (v.e?._qkUntil > sim.time && v.e._qkFrom <= sim.time),
    stats: () => ({ closedRoads: roads.size, wrecks: wrecks.length, reroutes, evacuations: fleeing.size, emergencyStops, casualties, derailed }),
  };
  return api;
}
