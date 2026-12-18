import { enqueueSweeps, radiusAt } from './sweep.js';
import { contact, solve } from './fracture-support.js';
import { createLastWave, isMeteorRoll, lastWaveGain, lastWaveTime } from './meteor-dust.js';
import { createFractures } from './fracture-view.js';
import { createCollapses } from './collapse-view.js';
import { rng } from './random.js';
import { isBespokeEntity } from './archetype.js';
import { hash } from './random.js';
import { reconcileStructure } from './world-damage.js';

const colors = { glass: 0x8db2bd, timber: 0x785542, masonry: 0xa76b55, steel: 0x515458, concrete: 0xb1a99d };
const TICK_WORK = 48;
const METEOR_SHEETS = { kecil: 1, besar: 2, raksasa: 3 };

// Gameplay silhouette beats for standard buildings that have ALREADY lost
// floors. Never create damage ahead of the wave, through a shelter or on a
// ground detail. Preserve the special collapse rules for landmarks.
function stageMeteor(result, hit, wave) {
  if (!wave.roll || result.state < 2 || result.state >= 4 || result.arch?.ground ||
      result.arch?.snap || result.arch?.soft || result.arch?.persist || result.arch?.mode) return;
  const size = wave.event.size;
  const band = size === 'raksasa' ? .56 : size === 'besar' ? .38 : 0;
  if (!band || hit.distance >= wave.event.reach * band || result.shield < .65) return;
  const { entity, pitch, seed } = result;
  const floors = Math.floor((entity.y1 - entity.y0) / pitch);
  if (floors < 3 || result.cutY >= entity.y1) return;
  // Stagger the skyline. Use the existing two-stage release and shared cut
  // plane so collision, shadows and parent-linked details follow the fall.
  const keep = (size === 'raksasa' ? .16 : .48) + (seed & 255) / 1536;
  const cut = entity.y0 + Math.max(1, Math.floor(floors * keep)) * pitch;
  if (cut < result.cutY) {
    result.cutY = cut;
    result.state = 3;
  }
}

function eject(sim, record, hit, top, wave) {
  const { entity, cutY, state, seed, dx, dz, pressure, pitch } = record;
  const random = rng(seed ^ state);
  // Curtain walls let their panes go over the whole exposed height first.
  const glassFirst = record.arch?.glass && state >= 2 ? record.arch.glass : 0;
  const count = Math.min(wave.pieces, (state === 1 ? 1 : 2 + state + Math.min(6, Math.floor((top - cutY) / pitch))) + glassFirst);
  const { x, z, tx, tz, along, length } = hit;
  const angle = -Math.atan2(tz, tx);
  // Reuse the existing debris budget, once at the original roofline. Keep at
  // least one piece of facing material for glazing / wall break-up.
  const sheets = wave.roll && state >= 2 && top === entity.y1 && cutY < top &&
    !record.arch?.ground && !record.arch?.snap && length > 2
    ? Math.min(count - 1, METEOR_SHEETS[wave.event.size]) : 0;
  for (let i = 0; i < count; i++) {
    const material = i === 0 || i < glassFirst ? record.facing : i % 4 === 0 && record.material === 'concrete' ? 'steel' : record.material;
    const pane = material === 'glass';
    const span = (pane ? 0.36 : 0.58) + random() * (state === 1 ? 0.48 : 1.4);
    // Glass strips fail across the exposed face before the frame moves.
    const depth = pane || state >= 3 ? top - entity.y0 : Math.min(top - entity.y0, Math.max(pitch, top - cutY));
    const y = top - depth * ((i + random()) / count);
    const s = Math.max(-along, Math.min(length - along, (random() - 0.5) * Math.min(22, length)));
    const impulse = pressure * (4 + random() * 13), side = (random() - 0.5) * 9;
    if (i < sheets) {
      const width = Math.min(length * .7, 2.2 + span * (1 + sheets * .48));
      const offset = Math.max(-along + width/2, Math.min(length-along-width/2, s));
      const clay = record.material === 'timber' || record.material === 'masonry';
      sim.debris.spawn({
        x: x + tx * offset, y: top + .08, z: z + tz * offset,
        vx: dx * impulse + tx * side, vy: 4 + random() * 5, vz: dz * impulse + tz * side,
        sx: width, sy: .075, sz: width * (.35 + .24 * random()), angle,
        color: clay ? 0xa85a41 : 0xc1c5c9, material: clay ? 'timber' : 'steel',
        entityId: entity.id, sheet: wave.roll, seed: (random() * 4294967296) >>> 0,
      });
      continue;
    }
    sim.debris.spawn({
      x: x + tx * s, y, z: z + tz * s, vx: dx * impulse + tx * side, vy: 1 + random() * (2 + 7 * pressure),
      vz: dz * impulse + tz * side, sx: span, sy: pane ? span * 1.34 : 0.14 + random() * 0.25,
      sz: pane ? 0.06 : material === 'steel' ? 0.14 : span * 0.56,
      material, color: colors[material], entityId: entity.id, chainDepth: wave.event.chainDepth ?? 0, angle, seed: (random() * 4294967296) >>> 0,
    });
  }
  wave.pieces -= count;
}

function compare(a, b) {
  return a.distance - b.distance || (a.entity.id < b.entity.id ? -1 : a.entity.id > b.entity.id ? 1 : 0);
}

export function createStructures(ctx, sim) {
  const view = createFractures(ctx);
  const falls = createCollapses(ctx, sim);
  const waves = [], failures = [], pending = new Map();
  let transitions = 0, skipped = 0, sinked = 0;
  // Earthquake failures, a min-heap on due time (quake.js schedules them
  // as each district is classified; they commit as the shaking reaches it).
  const seismicQ = [];
  let leansQueued = 0;
  const QUAKE_WORK = 64, QUAKE_SURGE = 12, QUAKE_MS = 6;
  let seismicLate = 0;
  function qpush(item) {
    seismicQ.push(item);
    for (let i = seismicQ.length - 1; i > 0;) {
      const p = (i - 1) >> 1;
      if (seismicQ[p].due <= seismicQ[i].due) break;
      [seismicQ[p], seismicQ[i]] = [seismicQ[i], seismicQ[p]]; i = p;
    }
  }
  function qpop() {
    const top = seismicQ[0], last = seismicQ.pop();
    if (seismicQ.length) {
      seismicQ[0] = last;
      for (let i = 0;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < seismicQ.length && seismicQ[l].due < seismicQ[m].due) m = l;
        if (r < seismicQ.length && seismicQ[r].due < seismicQ[m].due) m = r;
        if (m === i) break;
        [seismicQ[m], seismicQ[i]] = [seismicQ[i], seismicQ[m]]; i = m;
      }
    }
    return top;
  }

  // plan: { state, cutY, mode, lean, arch, profile, dx, dz, time, crack, seed, demand, tag }
  function seismic(entity, plan) {
    // A notional source upwind of the block along the shaking direction:
    // every downstream channel (fall side, dust, ejecta) reads it radially.
    const event = { quake: true, intensity: plan.intensity, lifetime: 160, x: entity.x - plan.dx * 60, z: entity.z - plan.dz * 60, y: entity.y0, time: plan.time,
      seed: plan.seed, chainDepth: 0, secondary: false, crater: 0, reach: 1e6, fid: -1, vx: plan.dx, vy: 0, vz: plan.dz, speed: 3500 };
    const hit = contact(entity, event);
    if (!hit) return;
    const pressure = .12 + .07 * plan.state;
    const failedAt = plan.state >= 3 && plan.cutY <= entity.y0 + .5 && !plan.lean ? 0 : -1;
    const arch = { ...plan.arch, mode: plan.lean ? null : plan.mode ?? plan.arch.mode,
      persist: plan.mode === 'topple' && !!plan.arch.persist, snap: plan.mode === 'topple' ? plan.arch.snap : null };
    const base = { id: entity.id, fid: entity.fid, entity, seed: hash(`${entity.id}:${plan.seed}`), arch, pressure, exposure: 1, shield: 1,
      demand: plan.demand, graph: { masks: [], failedAt, undermined: 0, baseLoad: 0 }, ...plan.profile, dx: plan.dx, dz: plan.dz,
      distance: hit.distance, quake: plan.tag };
    const pieces = [0, 0, 3, 5, 7][plan.state];
    if (plan.state >= 3) qpush({ due: plan.crack, record: { ...base, state: 2, cutY: entity.y1, lean: null }, hit, wave: { event, pieces: 3 } });
    if (plan.lean) leansQueued++;
    qpush({ due: plan.time, record: { ...base, state: plan.state, cutY: plan.cutY, lean: plan.lean }, hit, wave: { event, pieces } });
  }
  // A strong quake schedules tens of thousands of transitions in a few
  // seconds. A fixed budget lets the ledger fall minutes behind the shaking,
  // so blocks would fail long after the ground stopped. Grow the budget with
  // the backlog; past the base budget skip the debris burst (the sinking cut
  // and its dust still show the fall). Hard-capped in time per tick.
  function stepSeismic() {
    const lag = seismicQ[0].due <= sim.time ? sim.time - seismicQ[0].due : 0;
    const budget = QUAKE_WORK * (lag > .25 ? Math.min(QUAKE_SURGE, 1 + lag * 4) : 1);
    const start = performance.now();
    let spent = 0;
    while (seismicQ.length && seismicQ[0].due <= sim.time && spent < budget) {
      if (spent >= QUAKE_WORK && performance.now() - start > QUAKE_MS) break;
      const { record, hit, wave, due } = qpop();
      reconcileStructure(record);
      if (record.lean) leansQueued--;
      const old = sim.ledger.entities.get(record.id);
      if (old?.state === 4) continue;
      const top = old?.cutY ?? record.entity.y1;
      // A block already cut lower, or already leaning, keeps that state.
      if (old && ((old.lean && record.state < 4) || (record.state <= old.state && record.cutY >= top))) continue;
      if (record.lean && top < record.entity.y1 - .5) { record.lean = null; record.arch.mode = 'pancake'; }
      record.time = sim.time;
      record.cutY = Math.min(record.cutY, top);
      if (spent >= QUAKE_WORK) wave.pieces = 0;
      commit(record, hit, wave, top);
      spent += record.state === 1 ? 1 : 6;
      seismicLate = Math.max(seismicLate, sim.time - due);
    }
  }

  function impact(event) {
    const hits = [];
    for (const entity of sim.query(event.x, event.z, event.nuclear && event.outer ? event.outer : event.reach)) {
      if (entity.id === event.sourceId || (event.targetId != null && entity.id !== event.targetId)) continue;
      const hit = contact(entity, event);
      if (!hit) continue;
      if (hit.distance <= event.crater * 1.37 + 1 || sim.ledger.entities.get(entity.id)?.state !== 4) hits.push(hit);
    }
    if (hits.length && !event.chainDepth) {
      falls.rescan();
      // Find which batches hold each bespoke owner before the wave gets there.
      falls.probe(hits.filter(h => h.direct || isBespokeEntity(h.entity)).map(h => h.entity));
    }
    if (hits.length) {
      const meteor = isMeteorRoll(event);
      const roll = meteor ? { event, wave: createLastWave(event) } : null;
      enqueueSweeps(waves, { event, hits: hits.sort(compare), cursor: 0, pieces: event.secondary ? 22 : 192, roll });
    }
  }

  // Pre-impact airburst overpressure (besar/raksasa): when the overhead shock
  // reaches ground (t + y/343), it shatters exposed glass (state 1 only)
  // without collapsing floors or creating a ground impact ledger entry.
  function airburst(p) {
    if (p.secondary || (p.size !== 'besar' && p.size !== 'raksasa') || !(p.y < 1100)) return;
    const reach = p.size === 'raksasa' ? 380 : 210;
    const pressure = p.size === 'raksasa' ? .26 : .15;
    const e = { id: `airburst:${p.id}:${p.bursts}`, seed: p.seed ^ (p.bursts * 0x9e37), size: p.size,
      x: p.x, y: p.y, z: p.z, vx: p.vx, vy: p.vy, vz: p.vz,
      crater: 0, reach, speed: 343, strength: pressure, time: sim.time + Math.max(0, p.y) / 343,
      secondary: true, airburst: true, fid: -1 };
    const hits = [];
    for (const entity of sim.query(p.x, p.z, reach)) {
      if (sim.ledger.entities.get(entity.id)) continue;
      const hit = contact(entity, e);
      if (hit) hits.push(hit);
    }
    if (hits.length) waves.push({ event: e, hits: hits.sort(compare), cursor: 0, pieces: 18, maxState: 1 });
  }

  // Only explicit parent links transfer support failure. Independent towers
  // inside a mall footprint must still pass their own load test.
  function releaseChildren(record, wave) {
    const a = record.entity;
    if (ctx.analyticalPicker?.hasParts?.(a.id) === false) return;
    const x = (a.x0+a.x1)*.5, z = (a.z0+a.z1)*.5;
    const radius = Math.hypot(a.x1-a.x0, a.z1-a.z0)*.5;
    for (const child of sim.query(x,z,radius)) {
      if (child.rec?.pid == null || String(child.rec.pid) !== a.id || child.id === a.id ||
          child.y0 <= Math.max(a.y0, record.cutY) + .05 || child.y0 > a.y1 + 1) continue;
      const old = sim.ledger.entities.get(child.id);
      if (old?.state === 4) continue;
      const event = { ...wave.event, fid: child.fid, crater: 0, x: child.x, z: child.z, y: child.y0, energy: undefined };
      const hit = contact(child, event);
      if (!hit) continue;
      const result = solve(sim,event,hit,old);
      if (!result) continue;
      result.state = 4;
      result.cutY = ctx.getGroundY(child.x,child.z);
      failures.push({ hit, wave, result, parent: a.id, due: sim.time + .12 });
    }
  }

  function commit(record, hit, wave, top) {
    // Normalize before choosing either static cuts or moving floor ranges.
    reconcileStructure(record);
    record.time = sim.time;
    // Running out of decorative rubble cannot restore a failed support.
    // Intact roofs already have geometry. Never draw a second roof or
    // section cap during the pre-collapse crack phase.
    const ensemble = !!record.arch?.ensemble;
    const opened = !ensemble && (record.cutY < record.entity.y1-.01 || record.state === 4);
    if (opened && !view.replace(record)) skipped++;
    // Release first: a collapse the body pool cannot take still comes down,
    // as a sinking cut (damage-view.js), never as an instant disappearance.
    // An ensemble breaks patch by patch in the atlas; no body, no prism.
    const body = ensemble ? null : falls.release(record, top, wave.event);
    const lost = top - record.cutY;
    if (!body && !ensemble && record.state >= 3 && lost > 1.2 && !record.excavated) {
      record.sink = { from: top, t0: sim.time, dur: Math.sqrt(2 * lost / (9.81 * .55)) + .4 };
      sinked++;
    }
    sim.damage(record, wave.event);
    if (opened) falls.section(record);
    if (record.state >= 2 && record.cutY < top) releaseChildren(record, wave);
    eject(sim, record, hit, top, wave);
    transitions++;
  }

  function arrive(hit, wave) {
    const old = sim.ledger.entities.get(hit.entity.id);
    if (old?.state === 4) {
      if (wave.gain) return 1;
      // Follow later excavations without a second failure or another debris burst.
      if (hit.distance > wave.event.crater * 1.37 + 1) return 1;
      if (!view.replace(old)) skipped++;
      return 6;
    }
    // Subsequent fragments see the committed loss of bearing even while
    // the visible upper floors are still moving through the first stage.
    const queued = pending.get(hit.entity.id);
    const result = solve(sim, wave.event, hit, queued?.result ?? old, wave.gain);
    if (!result) return 1;
    if (wave.maxState && result.state > wave.maxState) {
      result.state = wave.maxState;
      result.cutY = hit.entity.y1;
    }
    stageMeteor(result, hit, wave);
    const top = old?.cutY ?? hit.entity.y1;
    if (queued && result.state <= queued.result.state && result.cutY >= queued.result.cutY) {
      queued.result.graph = result.graph;
      queued.result.demand = result.demand;
      return 1;
    }
    if (old && result.state <= old.state && result.cutY >= top) {
      old.graph = result.graph;
      old.demand = result.demand;
      return 1;
    }
    result.cutY = Math.min(result.cutY, top);
    if (result.state === 4) result.cutY = Math.min(result.cutY, ctx.getGroundY(hit.x, hit.z));
    result.state = Math.max(old?.state || 0, result.state);
    // The exposed crown sheds first. A disconnected floor band then drops after
    // a height-dependent lag; the ledger identity invalidates superseded falls.
    const loss = top - Math.max(result.cutY, hit.entity.y0);
    if (result.state >= 3 && loss > result.pitch * 1.2 && !result.arch?.snap) {
      const fraction = (result.graph.failedAt === 0 ? .33 : .58) + rng(result.seed ^ 0x31a7)() * .19;
      const drop = Math.min(Math.floor(loss / result.pitch), Math.max(1, Math.round(loss * (1 - fraction) / result.pitch)));
      const first = { ...result, state: Math.max(old?.state || 0, 2), cutY: top - drop * result.pitch };
      if (result.graph.failedAt === 0) {
        // Blow out the base as load paths fail, before floors stack up.
        sim.effects?.billow?.(hit.x, hit.entity.y0, hit.z, hit.length, result.dx, result.dz, result.pressure);
      }
      // A weakened band can still stand until the trailing crest reaches
      // its wall. Never hold up a direct hit or an unsupported foundation,
      // and never solve the whole structure a second time.
      let due = sim.time + Math.min(1.35, 0.11 + 0.12 * Math.sqrt(first.cutY - result.cutY));
      if (wave.roll && !hit.direct && !queued && result.state === 3 && result.graph.failedAt !== 0 &&
          result.shield >= .65 && lastWaveGain(hit.distance / wave.roll.wave.reach) > .2) {
        const crest = lastWaveTime(wave.roll.wave, hit.distance);
        if (crest > sim.time) due = result.lastWaveAt = crest;
      }
      commit(first, hit, wave, top);
      const failure = { hit, wave, first, result, due: Math.min(due, queued?.due ?? Infinity) };
      pending.set(result.id, failure);
      failures.push(failure);
    } else commit(result, hit, wave, top);
    return result.state === 1 ? 1 : 6;
  }

  function step(dt) {
    falls.step(dt);
    if (seismicQ.length) stepSeismic();
    let work = TICK_WORK;
    for (let i = 0; i < failures.length && work > 0;) {
      const f = failures[i];
      if (sim.time < f.due) { i++; continue; }
      failures.splice(i, 1);
      if (f.parent) {
        const old = sim.ledger.entities.get(f.result.id);
        if (old?.state !== 4) commit(f.result, f.hit, f.wave, old?.cutY ?? f.result.entity.y1);
        work -= 6;
        continue;
      }
      if (pending.get(f.result.id) !== f) continue;
      pending.delete(f.result.id);
      if (sim.ledger.entities.get(f.result.id) !== f.first) continue;
      commit(f.result, f.hit, f.wave, f.first.cutY);
      work -= 6;
    }
    // A nuclear front sweeps tens of thousands of contacts within seconds,
    // most of them cheap (glazing, or nothing at all). Grow the budget with
    // the backlog behind the front so the tail does not break panes half a
    // minute after the shock passed.
    let behind = 0;
    for (const wave of waves) {
      const radius = radiusAt(sim, wave), hits = wave.hits, end = wave.end ?? hits.length;
      let lo = wave.cursor, hi = end;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (hits[mid].distance <= radius) lo = mid + 1; else hi = mid; }
      behind += lo - wave.cursor;
    }
    if (behind > 200) work += Math.min(TICK_WORK * 9, behind * .12) | 0;
    for (let i = 0; i < waves.length && work > 0;) {
      const wave = waves[i], radius = radiusAt(sim, wave);
      while (work > 0 && wave.cursor < (wave.end ?? wave.hits.length) && wave.hits[wave.cursor].distance <= radius) {
        work -= arrive(wave.hits[wave.cursor++], wave);
      }
      if (wave.cursor === (wave.end ?? wave.hits.length)) waves.splice(i, 1);
      else i++;
    }
  }

  function reset() {
    waves.length = failures.length = transitions = skipped = seismicQ.length = leansQueued = sinked = seismicLate = 0;
    pending.clear();
    view.reset();
    falls.reset();
  }

  return {
    impact, airburst, step, reset, dispose: reset, render: falls.render, bodies: falls.bodies,
    seismic, prepareSeismic: falls.rescan, canLean: () => falls.canLean(leansQueued),
    stats: () => ({ waves: waves.length, pendingFailures: failures.length, seismicQueued: seismicQ.length, seismicLate: +seismicLate.toFixed(2), transitions, skipped, sinked, ...view.stats(), ...falls.stats() }),
  };
}
