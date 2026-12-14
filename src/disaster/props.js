import { BufferAttribute, DynamicDrawUsage } from 'three';
import { hash } from './random.js';
import { cableUniforms, MAX_CABLE_CUTS } from './crater-shader.js';

// Inferred resistance of the base, not a measured material strength.
const bases = {
  pole: ['concrete', .48], clusterLamp: ['steel', .31], convexMirror: ['steel', .26],
  fence: ['masonry', .43], rail: ['steel', .39], bollard: ['steel', .63],
  bench: ['timber', .32], bin: ['steel', .21], cabinet: ['steel', .41],
  cart: ['timber', .18], courtHoop: ['steel', .34], tent: ['steel', .16],
  planter: ['concrete', .67], parkBooth: ['steel', .56], shed: ['steel', .51],
};

// Project the original unit vertices onto the fall plane. This works even
// for an asymmetric lamp arm and does not read a CPU-dropped city mesh.
function support(unit, q, o, dx, dz, angle) {
  const c = Math.cos(q[o + 3]), s = Math.sin(q[o + 3]);
  const ax = (dx * c - dz * s) * q[o + 4], az = (dx * s + dz * c) * q[o + 6];
  const sin = Math.sin(angle), cos = Math.cos(angle), p = unit.p;
  let low = Infinity, end = 0;
  for (let j = 0; j < p.length; j += 3) {
    const along = p[j] * ax + p[j + 2] * az, up = p[j + 1] * q[o + 5];
    low = Math.min(low, up * cos - along * sin);
    end = Math.max(end, along * cos + up * sin);
  }
  return { lift: -low - .03, end };
}

export function createProps(ctx, sim) {
  const clock = ctx.propTime ??= { value: 0 };
  const cells = new Map(), fronts = [], records = sim.ledger.props;
  const cable = cableUniforms(ctx), cableSlot = new Map();
  let settleAt = 0;

  // Spans inside the crater go at once; beyond it they come down pole by pole.
  function cutCables(e, x, z, r) {
    let slot = cableSlot.get(e);
    if (slot === undefined) {
      if (cableSlot.size >= MAX_CABLE_CUTS) return;
      slot = cableSlot.size;
      cableSlot.set(e, slot);
      cable.uCableCuts.value.set([x, z, 0, 0], slot * 4);
      cable.uCableCount.value = cableSlot.size;
    }
    const v = cable.uCableCuts.value;
    v[slot * 4 + 2] = Math.max(v[slot * 4 + 2], r);
  }

  function write(geometry, record) {
    let a = geometry.attributes.aPropFall;
    if (!a) {
      a = new BufferAttribute(new Float32Array(geometry.attributes.position.count * 4), 4);
      geometry.setAttribute('aPropFall', a.setUsage(DynamicDrawUsage));
    }
    const { offset, count, dx, dz, angle, time, lift } = record;
    for (let i = offset; i < offset + count; i++) a.setXYZW(i, dx * angle, dz * angle, time, lift);
    a.addUpdateRange(offset * 4, count * 4);
    a.needsUpdate = true;
  }

  function bind(entry, geometry) {
    const affected = cells.get(entry);
    if (affected) for (const r of affected) write(geometry, r);
  }

  function impact(e) {
    if (e.crater > 0 && !e.water) cutCables(e, e.x, e.z, e.crater * 1.08);
    const hits = [];
    ctx.streetStreamer?.visitFurniture(e.x, e.z, e.reach, (entry, unit, i, offset, distance) => {
      const spec = bases[unit.kind];
      if (!spec) return;
      const o = i * 10, q = entry.qBuf, x = q[o], z = q[o + 2];
      const pressure = sim.pressure(e, x, z);
      if (pressure < spec[1] * .78) return;
      const id = `${entry.bm.name}:${entry.cx}:${entry.cz}:${i}`;
      const seed = hash(id);
      const resistance = spec[1] * (.85 + (seed & 255) / 850) * Math.max(.92, Math.cbrt(Math.abs(q[o + 4] * q[o + 6])));
      if (pressure < resistance || records.has(id)) return;
      hits.push({ id, entry, unit, offset, o, x, z, pressure, resistance, distance, time: e.time + sim.arrival(e, distance) });
    });
    if (hits.length) fronts.push({ hits: hits.sort((a, b) => a.time - b.time), cursor: 0, e });
  }

  function fall(hit, e) {
    const { id, entry, unit, offset, o, x, z, pressure, resistance, distance, time } = hit;
    if (records.has(id)) return;
    const dx = distance ? (x - e.x) / distance : 1, dz = distance ? (z - e.z) / distance : 0;
    const angle = Math.min(1.56, .38 + 2.6 * (pressure / resistance - 1));
    const { lift, end } = support(unit, entry.qBuf, o, dx, dz, angle);
    const record = { id, kind: unit.kind, material: bases[unit.kind][0], x, z, dx, dz, angle, pressure,
      offset, count: unit.vCnt, time, lift, obstacle: null };
    records.set(id, record);
    // A felled pole drops the spans to both neighbours (poles stand <= 42 m apart).
    if (unit.kind === 'pole') cutCables(e, e.x, e.z, distance + 24);
    if (!cells.has(entry)) {
      cells.set(entry, []);
      ctx.streetStreamer.reserveMotion(entry, true);
    }
    cells.get(entry).push(record);
    if (entry.mesh) write(entry.mesh.geometry, record);
    if (angle > 1 && end > .8 && !sim.terrain.blocked(x, z, 0)) {
      const half = end * .5, radius = unit.kind === 'pole' || unit.kind === 'clusterLamp' ? .19 : .44;
      record.obstacle = { x: x + dx * half, z: z + dz * half, dx, dz, half, radius,
        sx: end + 2 * radius, sz: end + 2 * radius };
      sim.obstruct(record.obstacle);
    }
    settleAt = Math.max(settleAt, time + .62);
  }

  function step() {
    clock.value = sim.time;
    for (let i = 0; i < fronts.length;) {
      const f = fronts[i];
      while (f.cursor < f.hits.length && f.hits[f.cursor].time <= sim.time) fall(f.hits[f.cursor++], f.e);
      if (f.cursor === f.hits.length) fronts.splice(i, 1);
      else i++;
    }
    if (settleAt && sim.time >= settleAt) {
      if (ctx.SH) ctx.SH.localCutDirty = true;
      settleAt = 0;
    }
  }

  function reset() {
    // The streamer owns the VAO and base buffers. Let it free both in one
    // disposal and reconstruct the unmodified descriptor on the next mount.
    for (const entry of cells.keys()) {
      if (entry.mesh) ctx.streetStreamer.releaseFurniture(entry);
      ctx.streetStreamer.reserveMotion(entry, false);
    }
    cells.clear();
    cableSlot.clear();
    cable.uCableCuts.value.fill(0);
    cable.uCableCount.value = 0;
    fronts.length = clock.value = settleAt = 0;
  }
  return { bind, impact, step, reset, onStreetReady() { for (const e of sim.ledger.impacts) impact(e); },
    stats: () => ({ cells: cells.size, fronts: fronts.length }) };
}
