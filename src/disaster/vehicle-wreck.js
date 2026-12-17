// Shared game-world pose and layer-aware obstruction for both moving and parked wrecks.
import { riftAt } from './quake-rift.js';

const CELL = 16;
const near = (a, b) => Math.abs(a - b) < 1e-6;
const lengths = { moto: [1.05, 1.05], bajaj: [1.45, 1.45], bus: [4.95, 14.65],
  container: [3.05, 14.6], truck: [4.1, 4.2], coach: [5.8, 5.8], boxvan: [2.55, 2.55] };
const finite = (v, fallback) => Number.isFinite(v) ? v : fallback;

export function wreckRearPose(w, x, y, z, yaw, roll, out) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const r = Math.cos(roll), t = Math.sin(roll);
  const lateral = w.rearZ * r + w.rearY * t;
  out.x = x + w.rearX * c + lateral * s;
  out.y = y + w.rearY * r - w.rearZ * t;
  out.z = z - w.rearX * s + lateral * c;
  out.yaw = yaw + w.rearYaw;
  return out;
}

export function createVehicleWrecks(ctx, sim, records) {
  const cells = new Map(), changed = [], detach = [], traffic = [], parked = [];
  const at = new Float64Array(4);

  function unlink(item) {
    for (const k of item.keys) {
      const bin = cells.get(k);
      bin.delete(item);
      if (!bin.size) cells.delete(k);
    }
    item.keys.length = 0;
  }
  function place(w, actor, stationary) {
    const road = !stationary && !actor.spbu ? actor.e : null;
    const lane = road?.lanes?.[actor.lane];
    let heading = actor.yaw || 0;
    if (lane) {
      lane.atInto(actor.s, at);
      heading = Math.atan2(-at[3], at[2]);
    } else if (!stationary && actor.spbu && ctx.trafficHazards?.sample) {
      const sp = actor.spbu;
      ctx.trafficHazards.sample(sp.dock, sp.ln, sp.s, at);
      heading = Math.atan2(-at[3], at[2]);
    }
    w.heading = stationary ? heading : finite(actor.ry, heading);
    w.roadHeading = heading;
    w.road = road;
    w.roadS = actor.s || 0;
    const type = w.type?.startsWith('moto') ? 'moto' : w.type;
    const [front, rear] = lengths[type] || [2.4, 2.4];
    const x = w.x + (w.ox || 0), z = w.z + (w.oz || 0);
    if (type === 'bus' || type === 'container') {
      const c = Math.cos(w.heading), s = Math.sin(w.heading);
      const ox = (actor._hasRearSnap ? actor._sRX - x : NaN);
      const oz = (actor._hasRearSnap ? actor._sRZ - z : NaN);
      w.rearX = finite(c * ox - s * oz, -(type === 'bus' ? 9.8 : 8.35));
      w.rearZ = finite(s * ox + c * oz, 0);
      w.rearY = actor._hasRearSnap ? finite(actor._sRY - w.y, 0) : 0;
      w.rearYaw = actor._hasRearSnap ? finite(actor._sRYaw - w.heading, 0) : 0;
    }
    w._occupancy = { w, front, rear, keys: [], x: NaN, y: NaN, z: NaN, yaw: NaN, roll: NaN, queued: false };
    // Keep the traffic actor available for renderer/Reset, but release its
    // lane (or fuel queue) after the active disaster iteration completes.
    if (stationary) parked.push(actor);
    else {
      traffic.push(actor);
      detach.push(actor);
    }
    mark(w);
  }
  function mark(w) {
    const b = w._occupancy;
    if (b && !b.queued) { b.queued = true; changed.push(b); }
  }
  function sync() {
    for (const v of detach) ctx.trafficHazards?.detachBody?.(v);
    detach.length = 0;
    for (const b of changed) {
      b.queued = false;
      const w = b.w;
      if (w.absorbed) {
        unlink(b);
        b.x0 = b.x1 = b.z0 = b.z1 = NaN;
        continue;
      }
      const x = w.x + w.ox, z = w.z + w.oz, yaw = w.heading + w.yaw, roll = w.roll;
      if (near(x, b.x) && near(z, b.z) && near(w.y, b.y) && near(yaw, b.yaw) && near(roll, b.roll)) continue;
      b.x = x; b.y = w.y; b.z = z; b.yaw = yaw; b.roll = roll;
      b.c = Math.cos(yaw); b.s = Math.sin(yaw);
      const c = Math.cos(roll), s = Math.sin(roll);
      const a = Math.min(-w.w * .5 * c, w.w * .5 * c), d = w.h * s;
      b.left = a + Math.min(0, d);
      b.right = -a + Math.max(0, d);
      const hh = w.w * .5 * Math.abs(s);
      b.bottom = w.y - hh + Math.min(0, w.h * c);
      b.top = w.y + hh + Math.max(0, w.h * c);
      // Quantize only the broad phase. The contact query tests the oriented
      // footprint and height, so a wreck on a deck cannot block below it.
      const r = Math.max(b.front, b.rear) + Math.max(Math.abs(b.left), Math.abs(b.right));
      const x0 = Math.floor((x - r) / CELL), x1 = Math.floor((x + r) / CELL);
      const z0 = Math.floor((z - r) / CELL), z1 = Math.floor((z + r) / CELL);
      if (x0 === b.x0 && x1 === b.x1 && z0 === b.z0 && z1 === b.z1) continue;
      unlink(b);
      b.x0 = x0; b.x1 = x1; b.z0 = z0; b.z1 = z1;
      for (let i = x0; i <= x1; i++) {
        for (let j = z0; j <= z1; j++) {
          const k = i * 65536 + j;
          let bin = cells.get(k);
          if (!bin) cells.set(k, bin = new Set());
          b.keys.push(k);
          bin.add(b);
        }
      }
    }
    changed.length = 0;
  }

  function blocked(x, y, z, pad = 0, ignore = null) {
    if (!cells.size || !Number.isFinite(x + y + z)) return false;
    for (let i = Math.floor((x - pad) / CELL); i <= Math.floor((x + pad) / CELL); i++) {
      for (let j = Math.floor((z - pad) / CELL); j <= Math.floor((z + pad) / CELL); j++) {
        const bin = cells.get(i * 65536 + j);
        if (!bin) continue;
        for (const b of bin) {
          if (b.w === ignore || y + 1.5 < b.bottom || y + 0.1 > b.top) continue;
          const dx = x - b.x, dz = z - b.z;
          const along = dx * b.c - dz * b.s, lateral = dx * b.s + dz * b.c;
          if (along >= -b.rear - pad && along <= b.front + pad &&
              lateral >= b.left - pad && lateral <= b.right + pad) return true;
        }
      }
    }
    return false;
  }

  function terrainFloorAt(x, z) {
    const ground = ctx.getGroundY ? ctx.getGroundY(x, z) : 0;
    if (sim.quake?.blocked?.(x, z, 0)) {
      const segs = sim.quake.rifts?.();
      let drop = 3.5;
      if (segs?.length) {
        const since = sim.quake.main?.q ? (sim.time - sim.quake.main.q.time) : Infinity;
        const r = riftAt(segs, x, z, since, true);
        if (r && segs[r.seg]?.depth > 0) drop = Math.min(8, segs[r.seg].depth * 0.85);
      }
      return ground - drop;
    }
    return ground;
  }

  function groundAt(w, x, z) {
    const floor = terrainFloorAt(x, z);
    const e = w.road;
    if (e) {
      const dx = x - w.x, dz = z - w.z;
      const c = Math.cos(w.roadHeading), s = Math.sin(w.roadHeading);
      const along = dx * c - dz * s, lat = dx * s + dz * c;
      const nextS = w.roadS + along;
      const halfWidth = Math.max(2.2, (e.r?.w || 4) * .5 + .35);
      if (nextS >= 0 && nextS <= e.pl.L && Math.abs(lat) <= halfWidth) {
        const y = e.yat(nextS);
        if (y <= w.base + .35 && !sim.mobility?.supportLost?.(e, nextS, x, y, z, 0)) return y;
      }
      return floor;
    }
    return (w._wasVoidPulled || sim.terrain?.blocked?.(x, z, 0) || sim.quake?.blocked?.(x, z, 0)) ? floor : w.base;
  }

  let lastRecheck = -Infinity, lastCutScan = -Infinity;
  function recheck(wrecks, thrown) {
    if (sim.time - lastRecheck < .1) return;
    lastRecheck = sim.time;
    for (const w of wrecks) {
      if (w._activeWreck || w.absorbed) continue;
      const floor = groundAt(w, w.x + w.ox, w.z + w.oz);
      if (Math.abs(floor - w.base) <= .025) continue;
      w.lift = Math.max(0, w.base + w.lift - floor);
      w.base = floor;
      w._activeWreck = true;
      w.moving = true;
      thrown.push(w);
    }
  }

  function cutTraffic(edges, wreck) {
    if (sim.time - lastCutScan < .05) return;
    lastCutScan = sim.time;
    for (const e of edges) {
      if (!e._cut || !e._vehCnt) continue;
      for (let li = 0; li < e.veh.length; li++) for (const v of e.veh[li]) {
        if (v._wreck) continue;
        e.lanes[li].atInto(v.s, at);
        const lat = (v.lat || 0) + (v.laneSlide || 0);
        const x = at[0] + lat * at[3], z = at[1] - lat * at[2], y = e.yat(v.s);
        if (sim.mobility?.supportLost?.(e, v.s, x, y, z, 0)) wreck(v, x, y, z, at[2], at[3]);
      }
    }
  }

  function reset() {
    for (const v of traffic) ctx.trafficHazards?.restoreBody?.(v);
    cells.clear();
    changed.length = detach.length = traffic.length = parked.length = 0;
    lastRecheck = lastCutScan = -Infinity;
  }
  return { place, mark, sync, blocked, cutTraffic, groundAt, recheck, reset, traffic, parked };
}
