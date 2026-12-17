import { sweepArrival } from './sweep.js';
import { createLastWave, isMeteorRoll, lastWaveGain, lastWaveTime } from './meteor-dust.js';
import { BufferAttribute, DynamicDrawUsage, Vector3, Quaternion, Box3 } from 'three';
import { hash } from './random.js';
import { cableUniforms, MAX_CABLE_CUTS } from './crater-shader.js';
import { ALIEN_TUNING, evalGravityKinematics } from './alien-tuning.js';

const _propKin = {};
const _propAxis = new Vector3(0, 1, 0);

// Inferred resistance of the base, not a measured material strength.
const bases = {
  pole: ['concrete', .48], clusterLamp: ['steel', .31], convexMirror: ['steel', .26],
  fence: ['masonry', .43], rail: ['steel', .39], bollard: ['steel', .63],
  bench: ['timber', .32], bin: ['steel', .21], cabinet: ['steel', .41],
  cart: ['timber', .18], courtHoop: ['steel', .34], tent: ['steel', .16],
  pklTent: ['steel', .14], ojolHub: ['steel', .28], warung: ['timber', .26],
  dirsign: ['steel', .25], trafo: ['steel', .52], courtNet: ['steel', .17],
  clusterGate: ['steel', .41], komplekPortal: ['steel', .32], gapura: ['masonry', .54],
  posSatpam: ['masonry', .52], poskam: ['timber', .38], parkGazebo: ['timber', .34],
  parkPlay: ['steel', .32],
  planter: ['concrete', .67], parkBooth: ['steel', .56], shed: ['steel', .51],
};

const loose = new Set(['bench','bin','cart','cabinet','planter','convexMirror','dirsign','rail','fence','courtNet','tent','pklTent']);
const COMBUSTIBLE_PROPS = new Set(['warung','pklTent','tent','cart','poskam','parkGazebo','ojolHub','parkBooth','bench']);
const ELECTRICAL_PROPS = new Set(['pole','clusterLamp','trafo']);

// Earthquake response. A free-standing block rocks about a base edge and
// overturns once the ground acceleration beats g·b/h AND the velocity pulse
// lasts long enough to carry it past the edge (Housner 1963): b/h per kind
// is an inferred slenderness. Masonry walls fail by a lognormal fragility on
// PGA. Anchored posts only lean where the ground itself goes (liquefaction).
const SLENDER = { bin: .5, cart: .55, cabinet: .32, convexMirror: .3, dirsign: .3, rail: .45, courtNet: .25,
  tent: .65, pklTent: .55, bench: .95, planter: 1.15 };
const MASONRY = new Set(['fence', 'gapura', 'posSatpam']);
const phi = x => 1 / (1 + Math.exp(-1.702 * x));

// Project the original unit vertices onto the fall plane. This works even
// for an asymmetric lamp arm and does not read a CPU-dropped city mesh.
function support(unit, q, o, dx, dz, angle) {
  const p = unit.p;
  if (!p?.length) return { lift: 0, end: 0 };
  const c = Math.cos(q[o + 3]), s = Math.sin(q[o + 3]);
  const ax = (dx * c - dz * s) * q[o + 4], az = (dx * s + dz * c) * q[o + 6];
  const sin = Math.sin(angle), cos = Math.cos(angle);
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
  const cells = new Map(), fronts = [], pulledProps = [], records = sim.ledger.props;
  const cable = cableUniforms(ctx), cableSlot = new Map();
  let settleAt = 0;

  // Spans inside the crater go at once; beyond it they come down pole by pole.
  function cutCables(e, x, z, r) {
    const key = e?.riftId != null ? `rift:${e.riftId}` : (e?.clearR > 0 && e?.id != null ? `rift:${e.id}` : e);
    let slot = cableSlot.get(key);
    if (slot === undefined) {
      if (cableSlot.size >= MAX_CABLE_CUTS) return;
      slot = cableSlot.size;
      cableSlot.set(key, slot);
      cable.uCableCuts.value.set([x, z, 0, 0], slot * 4);
      cable.uCableCount.value = cableSlot.size;
    }
    const v = cable.uCableCuts.value;
    v[slot * 4 + 2] = Math.max(v[slot * 4 + 2], r);
  }

  function hidePropRecord(r, entry) {
    r.hidden = true;
    r._pulled = false;
    r.obstacle = null;
    if (!r.rotation) r.rotation = new Quaternion();
    if (!r.translation) r.translation = new Vector3();
    r.translation.set(0, -1e5, 0);
    if (!entry) return;
    let list = cells.get(entry);
    if (!list) {
      list = [];
      cells.set(entry, list);
      ctx.streetStreamer?.reserveMotion?.(entry, true);
    }
    if (!r._inCell) { r._inCell = true; list.push(r); }
    if (!entry.propSpin) {
      entry.propSpin = true;
      ctx.streetStreamer?.reserveMotion?.(entry, true, 8);
    }
    if (entry.mesh) write(entry.mesh.geometry, r);
  }

  function write(geometry, record) {
    let a = geometry.attributes.aPropFall;
    if (!a) {
      a = new BufferAttribute(new Float32Array(geometry.attributes.position.count * 4), 4);
      geometry.setAttribute('aPropFall', a.setUsage(DynamicDrawUsage));
    }
    const { offset, count, dx, dz, angle, time, lift } = record;
    if (record.rotation) {
      let spin = geometry.attributes.aPropSpin;
      if (!spin) {
        spin = new BufferAttribute(new Int16Array(a.count*4),4,true);
        geometry.setAttribute('aPropSpin',spin.setUsage(DynamicDrawUsage));
      }
      const q = record.rotation, v = record.translation;
      for (let i=offset; i<offset+count; i++) {
        a.setXYZW(i,v.x,v.y,v.z,-1e6);
        spin.setXYZW(i,q.x,q.y,q.z,q.w);
      }
      spin.addUpdateRange(offset*4,count*4);
      spin.needsUpdate = true;
    } else {
      // Negative z stores an elastic lead-in without a second GPU attribute.
      const start = record.releaseAt ? -1 - time : time;
      const height = record.releaseAt ? record.releaseAt - time : lift;
      for (let i = offset; i < offset + count; i++) a.setXYZW(i, dx * angle, dz * angle, start, height);
    }
    a.addUpdateRange(offset * 4, count * 4);
    a.needsUpdate = true;
  }

  function bind(entry, geometry) {
    const affected = cells.get(entry);
    if (affected) for (const r of affected) write(geometry, r);
  }

  function recast() {
    if (ctx.SH) ctx.SH.damageDirty = ctx.SH.localCutDirty = true;
  }

  function detach(unit, e, pressure) {
    const { id, kind, x, y, z, tx, tz, w, h } = unit;
    if (records.has(id)) return;
    records.set(id, { id, kind, x, z, time: sim.time, pressure });
    unit.setBroken(true);
    recast();
    const len = Math.hypot(x - e.x, z - e.z) || 1;
    const dirSign = e?.implode ? -1 : 1;
    const sw = 0;
    const ux = ((x - e.x) / len) * dirSign, uz = ((z - e.z) / len) * dirSign;
    const speed = 2 + 9 * pressure, pieces = [];
    for (let i = 0; i < 5; i++) {
      const along = (i - 2) * w * .19;
      const glass = i % 2 === 1;
      pieces.push({ x: x + tx*along, y: y + h*.5, z: z + tz*along,
        vx: (ux - uz * sw) * speed + tx*(i-2), vy: e?.implode ? 2.4 + i*.55 : i*.6, vz: (uz + ux * sw) * speed + tz*(i-2),
        sx: Math.min(3,w*.18), sy: Math.min(2,h*.6), sz: glass ? .06 : .2,
        angle: -Math.atan2(tz,tx), material: glass ? 'glass' : 'steel',
        hostFid: unit.fid, chainDepth: e.chainDepth ?? 0, color: glass ? 0x839ba5 : 0x282835, seed: hash(id + i) });
    }
    if (sim.debris?.panels) sim.debris.panels(pieces);
    else for (const piece of pieces) sim.debris?.spawn?.(piece);
  }

  function damage(record, event) {
    if (record.state < 2 || !(record.fid >= 0)) return;
    for (const unit of ctx.damageAttachments ?? []) {
      if (unit.fid === record.fid && (record.state === 4 || unit.y + unit.h > record.cutY))
        detach(unit, event, record.pressure);
    }
  }

  function attachmentsReady() {
    for (const record of sim.ledger.entities.values()) damage(record, record.entity);
    for (const e of sim.ledger.impacts) impact(e, true);
  }

  function impact(e, attachmentsOnly = false) {
    const isRift = !!(e.implode && !e.emergenceOnly);
    const riftCutR = isRift ? Math.max((e.crater || 0) * 1.15, (e.domeRx || 0) * 2.8) : 0;
    if (isRift && riftCutR > 0) cutCables(e, e.x, e.z, riftCutR);
    else if (e.crater > 0 && !e.water) cutCables(e, e.x, e.z, e.crater * 1.08);
    // Re-seat previously fallen furniture if another cut removes its support.
    if (e.crater > 0 && ctx.getGroundY) for (const [entry, batch] of cells) {
      for (const r of batch) {
        if (r.rotation || r.hidden) continue; // debris owns support or prop already absorbed
        if (Math.hypot(r.x-e.x,r.z-e.z) > e.crater*1.6) continue;
        r.lift = r.offsetY + ctx.getGroundY(r.x,r.z);
        if (entry.mesh) write(entry.mesh.geometry, r);
      }
    }
    const hits = [];
    const wave = isMeteorRoll(e) ? createLastWave(e) : null;
    for (const unit of ctx.damageAttachments ?? []) {
      if (records.has(unit.id)) continue;
      const distance = Math.hypot(unit.x-e.x, unit.z-e.z, unit.y-(e.y ?? 0));
      if (distance >= e.reach) continue;
      const pressure = sim.pressure(e,unit.x,unit.z) * (1 - Math.abs(unit.y-(e.y ?? 0))/e.reach);
      if (isRift || pressure > .23) hits.push({ attachment: unit, pressure: isRift ? Math.max(.6, pressure) : pressure, time: e.time + sim.arrival(e,distance) });
    }
    if (!attachmentsOnly) ctx.streetStreamer?.visitFurniture(e.x, e.z, e.reach, (entry, unit, i, offset, distance) => {
      const spec = bases[unit.kind] || (isRift ? ['steel', .25] : null);
      if (!spec) return;
      const o = i * 10, q = entry.qBuf, x = q[o], z = q[o + 2];
      const pressure = sim.pressure(e, x, z);
      if (!isRift && pressure < spec[1] * (e.nuclear ? .62 : wave ? .52 : .78)) return;
      const id = `${entry.bm.name}:${entry.cx}:${entry.cz}:${i}`;
      const seed = hash(id);
      const resistance = spec[1] * (.85 + (seed & 255) / 850) * Math.max(.92, Math.cbrt(Math.abs(q[o + 4] * q[o + 6]))) * (wave ? .74 : 1);
      const prev = records.get(id);
      if (prev && !(isRift && !prev.rotation && !prev.hidden)) return;
      let delay = sim.arrival(e,distance), demand = pressure;
      if (e.nuclear) {
        // Failure of loose mounts follows the moving ground current.
        if (loose.has(unit.kind) || demand < resistance) {
          delay = sweepArrival(e,distance);
          demand = Math.hypot(pressure,pressure*.84);
          if (demand < resistance) {
            delay = sweepArrival(e,distance,true);
            demand = Math.hypot(demand,pressure*.66);
          }
        }
      }
      // Overloaded mounts go at once. Near their threshold, a first
      // outward flex can be followed by release on the visible crest.
      if (wave && pressure < resistance * 1.4 && distance > e.crater * 1.14) {
        const roll = .62 * lastWaveGain(distance / wave.reach);
        const combined = Math.hypot(pressure, pressure * roll);
        const releaseAt = lastWaveTime(wave, distance);
        if (roll > .08 && combined >= resistance && releaseAt > e.time + delay) {
          const hit = { id, entry, unit, offset, o, x, z, pressure, resistance, distance, time: e.time + delay };
          hits.push({ ...hit, releaseAt }, { ...hit, time: releaseAt, pressure: combined, release: true });
          return;
        }
      }
      if (!isRift && (demand < resistance || !Number.isFinite(delay))) return;
      const effDelay = Number.isFinite(delay) ? delay : 0;
      const effDemand = isRift ? Math.max(demand, resistance * 1.4, .8) : demand;
      hits.push({ id, entry, unit, offset, o, x, z, pressure: effDemand, resistance, distance, time: e.time + effDelay });
    });
    if (hits.length) fronts.push({ hits: hits.sort((a, b) => a.time - b.time), cursor: 0, e });
  }

  function shake(src, at) {
    const hits = [];
    const cx = (ctx.SX0 + ctx.SX1) / 2, cz = (ctx.SZ0 + ctx.SZ1) / 2;
    const reach = Math.hypot(ctx.SX1 - ctx.SX0, ctx.SZ1 - ctx.SZ0) / 2;
    ctx.streetStreamer?.visitFurniture(cx, cz, reach, (entry, unit, i, offset) => {
      const spec = bases[unit.kind];
      if (!spec) return;
      const o = i * 10, q = entry.qBuf, x = q[o], z = q[o + 2];
      const id = `${entry.bm.name}:${entry.cx}:${entry.cz}:${i}`;
      if (records.has(id)) return;
      const m = at(x, z);
      if (!m || !(m.pga > .06)) return;
      const seed = hash(id + ':' + src.seed), u = (seed & 1023) / 1024, u2 = ((seed >>> 10) & 1023) / 1024;
      let angle = 0;
      const a = SLENDER[unit.kind];
      if (a != null && loose.has(unit.kind)) {
        const size = Math.max(.4, Math.cbrt(Math.abs(q[o + 4] * q[o + 5] * q[o + 6])));
        const start = phi((m.pga / a - 1) / .25);
        const carry = phi(((m.pgv / 100) / (.4 * a * Math.sqrt(9.81 * size)) - 1) / .3);
        if (u < start * carry) angle = 1.56;
      } else if (MASONRY.has(unit.kind)) {
        if (u < phi(Math.log(m.pga / .38) / .45)) angle = 1.2 + .3 * u2;
      } else if (m.liq > 0 && u < m.liq * .55) angle = .12 + .45 * u2;
      if (!angle) return;
      const dx = x - src.x, dz = z - src.z, l = Math.hypot(dx, dz) || 1, s = u2 < .5 ? 1 : -1;
      const tx = -dz / l * s, tz = dx / l * s;
      const resistance = spec[1];
      hits.push({ id, entry, unit, offset, o, x, z, distance: 1, resistance, pressure: resistance * (1 + (angle - .38) / 2.6),
        time: m.tS + m.td * (.12 + .55 * u2), e: { x: x - tx, z: z - tz, y: 0, quake: true, seed: src.seed, chainDepth: 0, crater: 0 } });
    });
    if (hits.length) fronts.push({ hits: hits.sort((a, b) => a.time - b.time), cursor: 0, e: hits[0].e });
    return hits.length;
  }

  // Let the debris solver carry the original streamed vertices. A failed
  // allocation leaves the normal hinged fall available, even on lite.
  function launchProp(r, entry, unit, o, e) {
    if (!unit.p?.length) return false;
    const q = entry.qBuf, box = new Box3(), v = new Vector3();
    for (let j=0; j<unit.p.length; j+=3) {
      box.expandByPoint(v.set(
        unit.p[j]*q[o+4],unit.p[j+1]*q[o+5],unit.p[j+2]*q[o+6]));
    }
    const size = box.getSize(new Vector3()).max(new Vector3(.1,.1,.1));
    if (size.length() > (e.implode ? 18 : 9)) return false;
    const yaw = new Quaternion().setFromAxisAngle(new Vector3(0,1,0),q[o+3]);
    const anchor = new Vector3(Math.round(r.x*4)/4,Math.round(q[o+1]*20)/20,Math.round(r.z*4)/4);
    const center = box.getCenter(new Vector3()).applyQuaternion(yaw).add(new Vector3(r.x,q[o+1],r.z));
    const local = center.clone().sub(anchor), inverse = yaw.clone().invert();
    const rotation = new Quaternion(), translation = new Vector3();
    let lastY = center.y;
    const pose = (pos,rot) => {
      if (r.hidden) return;
      if (sim.inside && !sim.inside(pos.x, pos.z)) { pose.hide(); return; }
      lastY = pos.y;
      rotation.copy(rot).multiply(inverse);
      translation.copy(local).applyQuaternion(rotation).negate().add(pos).sub(anchor);
      if (entry.mesh) write(entry.mesh.geometry,r);
    };
    pose.moveY = y => {
      if (r.hidden) return;
      translation.y += y-lastY;
      lastY = y;
      if (entry.mesh) write(entry.mesh.geometry,r);
    };
    pose.hide = () => {
      r.hidden = true;
      translation.set(0, -1e5, 0);
      if (entry.mesh) write(entry.mesh.geometry,r);
    };
    const speed = (e.quake ? 6 : e.regional ? 16 : e.implode ? 13.5 : 12)*r.pressure/Math.max(1,Math.sqrt(size.length()));
    const sw = 0;
    const ivx = (r.dx - r.dz * sw) * speed, ivz = (r.dz + r.dx * sw) * speed;
    if (!sim.debris?.spawn?.({ ...center, sx:size.x, sy:size.y, sz:size.z,
      vx:ivx, vy:speed*(e.implode ? .72 : .58), vz:ivz, angle:q[o+3],
      seed:hash(r.id)^e.seed, color:0x817568, material:r.material, pose })) return false;
    r.rotation = rotation;
    r.translation = translation;
    return true;
  }

  function fall(hit, e) {
    e = hit.e ?? e;
    if (hit.attachment) return detach(hit.attachment, e, hit.pressure);
    const { id, entry, unit, offset, o, x, z, pressure, resistance, distance, time } = hit;
    const isRift = !!(e.implode && !e.emergenceOnly);
    const previous = records.get(id);
    if (previous?.hidden) return;
    if (hit.release ? previous?.releaseAt !== time : (previous && !(isRift && !previous.rotation))) return;
    const dirSign = e.implode ? -1 : 1;
    const rx = distance ? ((x - e.x) / distance) * dirSign : dirSign, rz = distance ? ((z - e.z) / distance) * dirSign : 0;
    const hv = !e.nuclear && !e.quake && !e.implode ? Math.hypot(e.vx || 0, e.vz || 0) : 0;
    const v3 = hv > 0 ? Math.hypot(e.vx || 0, e.vy || 0, e.vz || 0) : 0;
    const skew = v3 > 0 ? Math.min(1, hv / v3) : 0;
    const bx = rx + (hv > 1e-3 ? (e.vx / hv) * skew * .34 : 0);
    const bz = rz + (hv > 1e-3 ? (e.vz / hv) * skew * .34 : 0);
    const bl = Math.hypot(bx, bz) || 1;
    const dx = bx / bl, dz = bz / bl;
    const angle = hit.releaseAt ? .16 * pressure / resistance : Math.min(1.56, .38 + 2.6 * (pressure / resistance - 1));
    const { lift, end } = support(unit, entry.qBuf, o, dx, dz, angle);
    const record = Object.assign(previous ?? {}, { id, kind: unit.kind, material: bases[unit.kind]?.[0] ?? 'steel', x, z, dx, dz, angle, pressure,
      offset, count: unit.vCnt, time, offsetY: lift-entry.qBuf[o+1],
      lift: lift+(ctx.getGroundY?.(x,z) ?? entry.qBuf[o+1])-entry.qBuf[o+1], obstacle: null });
    records.set(id, record);
    if (!cells.has(entry)) {
      cells.set(entry, []);
      ctx.streetStreamer.reserveMotion(entry, true);
    }
    if (!record._inCell) { record._inCell = true; cells.get(entry).push(record); }
    if (hit.releaseAt) {
      record.releaseAt = hit.releaseAt;
      if (entry.mesh) write(entry.mesh.geometry, record);
      return;
    }
    if (hit.release) {
      record.lastWaveAt = time;
      record.releaseAt = null;
    }
    // A felled pole drops the spans to both neighbours (poles stand <= 42 m apart).
    if (unit.kind === 'pole' && (!e.quake || angle > 1)) cutCables(e, e.x, e.z, distance + 24);
    // Thermal & electrical world response: downed transformers/poles spark & arc,
    // combustible Jakarta street stalls/gazebos/tents catch fire inside dry blasts (never Alien implosions).
    if (!e.water && !e.implode && !e.alien && !previous) {
      const py = ctx.getGroundY?.(x, z) ?? entry.qBuf[o + 1];
      const uSeed = (hash(id) & 1023) / 1024;
      if (ELECTRICAL_PROPS.has(unit.kind) && angle > .65) {
        sim.effects?.emitSparks?.(x, py + (unit.kind === 'trafo' ? 2.2 : 5.5), z, unit.kind === 'trafo' ? 8 : 5, 9, uSeed);
        if (unit.kind === 'trafo' && !e.quake && uSeed < .62) {
          sim.effects?.igniteFuel?.(x, py + .6, z, 3.2, 75 + 65 * uSeed, uSeed, 'prop');
        }
      } else if (!e.quake && COMBUSTIBLE_PROPS.has(unit.kind) && pressure > .24 && uSeed < .45) {
        const rP = unit.kind === 'warung' || unit.kind === 'parkGazebo' ? 3.2 : 2.1;
        sim.effects?.igniteFuel?.(x, py + .4, z, rP, 42 + 65 * uSeed, uSeed, 'prop');
      }
    }
    const meteor = isMeteorRoll(e);
    if ((e.nuclear || meteor || e.implode || (e.quake && angle > 1)) && (e.implode || loose.has(unit.kind)) && launchProp(record,entry,unit,o,e)) {
      if (!entry.propSpin) {
        entry.propSpin = true;
        ctx.streetStreamer.reserveMotion(entry,true,8);
      }
      recast();
      return;
    }
    if (isRift) {
      const q = entry.qBuf;
      const py0 = ctx.getGroundY?.(x, z) ?? q[o + 1];
      const ax = Math.round(x * 4) / 4, ay = Math.round(q[o + 1] * 20) / 20, az = Math.round(z * 4) / 4;
      if (!record.rotation) record.rotation = new Quaternion();
      if (!record.translation) record.translation = new Vector3();
      record._pulled = true;
      record.obstacle = null;
      if (!entry.propSpin) {
        entry.propSpin = true;
        ctx.streetStreamer?.reserveMotion?.(entry, true, 8);
      }
      pulledProps.push({
        r: record, entry, ax, ay, az,
        px: x, py: py0 + .25, pz: z,
        vx: dx * 12, vy: 5.5, vz: dz * 12,
        spin: 0, spinRate: ((hash(id) & 1) ? 1 : -1) * 2.8,
        clearR: Math.max((e.crater || 0) * 1.4, (e.domeRx || 0) * 2.8, (e.reach || 0) * .72),
        rx: e.x, rz: e.z,
      });
      if (entry.mesh) write(entry.mesh.geometry, record);
      recast();
      return;
    }
    if (entry.mesh) write(entry.mesh.geometry, record);
    if (angle > 1 && end > .8 && !sim.terrain.blocked(x, z, 0)) {
      const half = end * .5, radius = unit.kind === 'pole' || unit.kind === 'clusterLamp' ? .19 : .44;
      record.obstacle = { x: x + dx * half, z: z + dz * half, dx, dz, half, radius,
        sx: end + 2 * radius, sz: end + 2 * radius };
      sim.obstruct(record.obstacle);
    }
    settleAt = Math.max(settleAt, time + .93);
  }

  function step(dt = 1 / 60) {
    clock.value = sim.time;
    for (let i = 0; i < fronts.length;) {
      const f = fronts[i];
      while (f.cursor < f.hits.length && f.hits[f.cursor].time <= sim.time) fall(f.hits[f.cursor++], f.e);
      if (f.cursor === f.hits.length) fronts.splice(i, 1);
      else i++;
    }
    if (pulledProps.length) {
      const wells = sim.gravityWells;
      const clipOn = ALIEN_TUNING.dbgClip > 0.5;
      for (let i = pulledProps.length - 1; i >= 0; i--) {
        const pp = pulledProps[i];
        if (pp.r.hidden) { pulledProps.splice(i, 1); continue; }
        let best = null, bestD2 = Infinity;
        if (wells?.length && ALIEN_TUNING.dbgAttraction > 0.5) {
          for (let wi = 0; wi < wells.length; wi++) {
            const gw = wells[wi];
            if (!gw.active || !(gw.strength > 0.02)) continue;
            const pr = gw.pullRadius || 160;
            const d2 = (pp.px - gw.x) ** 2 + (pp.pz - gw.z) ** 2;
            if (d2 <= pr * pr && d2 < bestD2) { bestD2 = d2; best = gw; }
          }
        }
        if (!best) {
          const gY = ctx.getGroundY?.(pp.px, pp.pz) ?? pp.ay;
          const inClear = (pp.px - pp.rx) ** 2 + (pp.pz - pp.rz) ** 2 <= pp.clearR * pp.clearR;
          if (clipOn && (inClear || pp.py > gY + 1.5)) {
            hidePropRecord(pp.r, pp.entry);
            pulledProps.splice(i, 1);
            continue;
          }
          pp.vy -= 9.81 * dt;
          pp.px += pp.vx * dt; pp.py += pp.vy * dt; pp.pz += pp.vz * dt;
          if (pp.py <= gY) {
            pp.py = gY; pp.vx = pp.vy = pp.vz = 0; pp.r._pulled = false;
            pp.r.translation.set(pp.px - pp.ax, pp.py - pp.ay, pp.pz - pp.az);
            if (pp.entry.mesh) write(pp.entry.mesh.geometry, pp.r);
            pulledProps.splice(i, 1);
          } else {
            pp.r.translation.set(pp.px - pp.ax, pp.py - pp.ay, pp.pz - pp.az);
            if (pp.entry.mesh) write(pp.entry.mesh.geometry, pp.r);
          }
          continue;
        }
        const Rx = Math.max(1.5, best.Rx || best.horizonR || 8);
        const dH = Math.sqrt(bestD2);
        if (clipOn && (dH < Math.max(Rx * 1.15, 6) || (sim.inside && !sim.inside(pp.px, pp.pz)))) {
          hidePropRecord(pp.r, pp.entry);
          pulledProps.splice(i, 1);
          continue;
        }
        const kin = evalGravityKinematics(pp.px, pp.py, pp.pz, pp.vx, pp.vy, pp.vz, best, 1.05, dt, _propKin);
        pp.vx += kin.ax * dt; pp.vy += (kin.ay - 3.0) * dt; pp.vz += kin.az * dt;
        const spd = Math.hypot(pp.vx, pp.vy, pp.vz);
        if (spd > kin.maxSpeed) { const sk = kin.maxSpeed / spd; pp.vx *= sk; pp.vy *= sk; pp.vz *= sk; }
        pp.px += pp.vx * dt; pp.py += pp.vy * dt; pp.pz += pp.vz * dt;
        pp.spin += pp.spinRate * dt;
        pp.r.rotation.setFromAxisAngle(_propAxis, pp.spin);
        pp.r.translation.set(pp.px - pp.ax, pp.py - pp.ay, pp.pz - pp.az);
        if (pp.entry.mesh) write(pp.entry.mesh.geometry, pp.r);
      }
    }
    if (settleAt && sim.time >= settleAt) {
      recast();
      settleAt = 0;
    }
  }

  function onRiftPinchOff(info) {
    if (!info || !(info.clearR > 0)) return;
    const { x: cx, z: cz, clearR: r } = info;
    const r2 = r * r, airR2 = (r * 1.6) * (r * 1.6);
    let changed = false;
    for (let i = pulledProps.length - 1; i >= 0; i--) {
      const pp = pulledProps[i];
      if (pp.r.hidden) { pulledProps.splice(i, 1); continue; }
      const d2 = (pp.px - cx) ** 2 + (pp.pz - cz) ** 2;
      const gY = ctx.getGroundY?.(pp.px, pp.pz) ?? pp.ay;
      if (d2 <= r2 || (pp.py > gY + 1.5 && d2 <= airR2)) {
        hidePropRecord(pp.r, pp.entry);
        pulledProps.splice(i, 1);
        changed = true;
      }
    }
    for (const [entry, batch] of cells) {
      for (const rec of batch) {
        if (rec.hidden) continue;
        if ((rec.x - cx) ** 2 + (rec.z - cz) ** 2 <= r2) {
          hidePropRecord(rec, entry);
          changed = true;
        }
      }
    }
    ctx.streetStreamer?.visitFurniture?.(cx, cz, r, (entry, unit, i, offset) => {
      const o = i * 10, q = entry.qBuf, x = q[o], z = q[o + 2];
      if ((x - cx) ** 2 + (z - cz) ** 2 > r2) return;
      const id = `${entry.bm.name}:${entry.cx}:${entry.cz}:${i}`;
      let rec = records.get(id);
      if (rec?.hidden) return;
      if (!rec) {
        rec = { id, kind: unit.kind, material: bases[unit.kind]?.[0] ?? 'steel', x, z, dx: 0, dz: 1, angle: 0, pressure: 1,
          offset, count: unit.vCnt, time: sim.time, offsetY: 0, lift: 0, obstacle: null };
        records.set(id, rec);
      }
      hidePropRecord(rec, entry);
      changed = true;
    });
    for (const unit of ctx.damageAttachments ?? []) {
      if (records.has(unit.id)) continue;
      if ((unit.x - cx) ** 2 + (unit.z - cz) ** 2 > r2) continue;
      records.set(unit.id, { id: unit.id, kind: unit.kind, x: unit.x, z: unit.z, time: sim.time, pressure: 1 });
      unit.setBroken?.(true);
      changed = true;
    }
    for (let i = fronts.length - 1; i >= 0; i--) {
      const fe = fronts[i].e;
      if (!fe) continue;
      if ((info.id != null && fe.riftId === info.id) || (fe.implode && !fe.emergenceOnly && Math.hypot(fe.x - cx, fe.z - cz) <= 4)) {
        fronts.splice(i, 1);
      }
    }
    cutCables(info, cx, cz, r);
    ctx.streetStreamer?.clearShrubsIn?.(cx, cz, r);
    if (changed) recast();
  }

  function reset() {
    // The streamer owns the VAO and base buffers. Let it free both in one
    // disposal and reconstruct the unmodified descriptor on the next mount.
    for (const entry of cells.keys()) {
      if (entry.mesh) ctx.streetStreamer.releaseFurniture(entry);
      ctx.streetStreamer.reserveMotion(entry, false);
      if (entry.propSpin) {
        ctx.streetStreamer.reserveMotion(entry,false,8);
        entry.propSpin = false;
      }
    }
    for (const unit of ctx.damageAttachments ?? []) if (records.has(unit.id)) unit.setBroken(false);
    if (records.size) recast();
    cells.clear();
    cableSlot.clear();
    cable.uCableCuts.value.fill(0);
    cable.uCableCount.value = 0;
    fronts.length = pulledProps.length = clock.value = settleAt = 0;
    ctx.streetStreamer?.clearShrubZones?.();
  }
  return { bind, damage, impact, shake, onRiftPinchOff, attachmentsReady, step, reset, onStreetReady() { for (const e of sim.ledger.impacts) impact(e); },
    stats: () => ({ cells: cells.size, fronts: fronts.length, pulled: pulledProps.length }) };
}
