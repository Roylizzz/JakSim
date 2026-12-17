import { enqueueSweeps, radiusAt } from './sweep.js';
import { computeTreeInstanceScale } from '../world/vegetation/tree-clearance.js';
import { treeAspect } from '../world/vegetation/tree-wind.js';
import { hash, rng } from './random.js';
import { STEP } from './meteor.js';
import { meteorThermalRadius } from './energy.js';
import { createLastWave, isMeteorRoll, lastWaveGain, lastWaveTime } from './meteor-dust.js';
import { ALIEN_TUNING } from './alien-tuning.js';

const riftPullGain = () => Math.max(0.45, Math.min(5.2, (ALIEN_TUNING.pullGMul ?? 6.0) * 0.55));

// Gameplay thresholds, not surveyed root strengths. Trunk section and root
// volume resist overturning; narrow crowns spill wind and palms flex.
export function treeResponse(spec, pressure, scale, roof, anchorage, broken) {
  const roots = (roof ? .60 : 1) * (.80 + .40 * anchorage) * Math.sqrt(Math.max(.35, scale));
  const section = Math.sqrt(spec.r / .34);
  const spill = spec.bamboo ? 1.7 : spec.column ? 1.27 : spec.palm ? 1.18 : 1;
  const resistance = roots * spill * (.29 + .26 * section) * (broken ? .83 : 1);
  const load = pressure / resistance;
  return {
    fallen: load >= 1,
    broken: pressure >= .27 * spill * (.72 + .28 * section),
    bend: Math.min(.83, spec.flex * (.38 * load + .48 * pressure)),
  };
}

function scatter(sim, record, spec, scale, wood) {
  const { id, x, y, z, dx, dz, height, pressure, seed } = record;
  const random = rng(seed);
  const radius = Math.max(.055, spec.r * scale * .52);
  const kick = (wood ? 4 : 8) + pressure * (wood ? 9 : 15);
  const side = (random() - .5) * kick;
  const bark = spec.bark;
  const color = wood ? (Math.round(bark[0] * 255) << 16) | (Math.round(bark[1] * 255) << 8)
    | Math.round(bark[2] * 255) : (spec.palm ? 0x839842 : 0x567535);
  return sim.debris.spawn({
    x, y: y + height * (wood ? .53 : .82), z,
    vx: dx * kick - dz * side, vy: 1 + random() * 5, vz: dz * kick + dx * side,
    sx: wood ? Math.min(3.6, height * .25) : (spec.palm ? .89 : .45),
    sy: wood ? radius : .045, sz: wood ? radius : .24,
    angle: Math.atan2(-dz, dx) + random() - .5,
    material: wood ? 'wood' : 'foliage', color, seed: wood ? seed : seed ^ 0x734a, entityId: id,
  });
}

export function createVegetation(ctx, sim) {
  const scope = ctx.resources.createScope('disaster-vegetation');
  const wind = ctx.treeWind, trees = sim.ledger.trees, fronts = [], quakeShakes = [], pulledTrees = [];
  let settleAt = 0, recoverAt = 0, emitted = 0;
  // Trees already set alight, per strike: a tree catches once, standing or down.
  const lit = new Set();

  function registerTreeObstacle(record, roof, trunkRadius) {
    if (!record || !record.fallen || record.obstacle || roof) return;
    if (sim.terrain?.blocked?.(record.x, record.z, 0)) return;
    const len = Math.min(12, Math.max(2.2, (record.height || 6) * 0.68));
    const half = len * 0.5;
    const radius = Math.max(0.28, (trunkRadius || 0.34) * 1.15);
    record.obstacle = {
      x: record.x + record.dx * half,
      y: (record.y || 0) + radius,
      z: record.z + record.dz * half,
      dx: record.dx,
      dz: record.dz,
      half,
      radius,
      sx: len + 2 * radius,
      sy: radius * 2.2,
      sz: len + 2 * radius,
      treeId: record.id,
    };
    sim.obstruct?.(record.obstacle);
  }

  // Thermal foliage & trunk ignition: trees inside a meteor/nuclear thermal
  // zone catch fire, standing or felled (clustered spatially via
  // effects.igniteFuel so parks and tree-lined boulevards burn as brush and
  // canopy fires). The zone is the one the GPU browns foliage in.
  function ignite(e, front, id, x, z, y, height, spec, scale, fallen, distance) {
    if (e.water || e.implode || front.quake || (e.secondary && !e.nuclear) || !sim.effects?.igniteFuel) return;
    const key = `${e.id}/${id}`;
    if (lit.has(key)) return;
    const sE = e.nuclear ? (e.regional ? 1 : .65) : Math.min(1, Math.max(0, ((e.crater || 19) - 19) / 83));
    const thermR = e.nuclear ? e.reach * .68 : meteorThermalRadius(e);
    if (distance >= thermR) return;
    lit.add(key);
    const fluence = 1 - distance / thermR;
    const seed = hash(`${e.seed}/${id}`);
    const roll = ((Math.imul(seed ^ 0x5bd1e995, 1597334677) >>> 0) % 1000) / 1000;
    // A standing crown dries and catches less readily than a felled, shattered one.
    const chance = (.32 + .52 * fluence) * (.55 + .45 * sE) * (fallen ? 1 : .7);
    if (roll >= chance) return;
    const fireR = Math.min(8.5, Math.max(2.2, spec.r * scale * 2.8 + height * .16));
    sim.effects.igniteFuel(x, y + height * (fallen ? .18 : .42), z, fireR, (48 + 115 * sE) * (.7 + .6 * roll), roll, 'tree');
  }

  function impact(event, first = 0) {
    const hits = [], r = event.reach * (event.secondary ? 1 : 1.22);
    for (const tile of ctx.TREE_TILES) {
      if (tile.minX > event.x + r || tile.maxX < event.x - r ||
          tile.minZ > event.z + r || tile.maxZ < event.z - r) continue;
      for (const batch of tile.wind.values()) {
        const slots = batch.slots;
        for (let i = 0; i < slots.length; i += 2) {
          const index = slots[i];
          if (index < first) continue;
          const tree = ctx.TREES[index], dx = tree[0] - event.x, dz = tree[1] - event.z;
          const d2 = dx * dx + dz * dz;
          if (d2 >= r * r || wind.culled.has(tree)) continue;
          hits.push({ index, batch, slot: i / 2, distance: Math.sqrt(d2) });
        }
      }
    }
    if (!hits.length) return;
    hits.sort((a, b) => a.distance - b.distance || a.index - b.index);
    const budget = event.secondary ? 4 : ctx.CFG?.mobileLite ? 16 : 48;
    const roll = isMeteorRoll(event) ? { wave: createLastWave(event), candidates: [], cursor: 0 } : null;
    enqueueSweeps(fronts, { event, hits, roll, next: 0, budget, stride: Math.max(1, Math.floor(hits.length / budget)) });
  }

  // One site sample per tile, resolved at the strong phase. Only individual
  // root failures allocate ledger entries; elastic motion stays on the GPU.
  function shake(src, at, first = 0) {
    if (first === 0) quakeShakes.push({ src, at });
    const hits = [];
    for (const tile of ctx.TREE_TILES) {
      const m = at((tile.minX+tile.maxX)/2,(tile.minZ+tile.maxZ)/2);
      if (m.pga < .12 && m.liq < .1) continue;
      for (const batch of tile.wind.values()) {
        for (let i=0;i<batch.slots.length;i+=2) {
          const index=batch.slots[i];
          if (index < first) continue;
          const tree=ctx.TREES[index];
          if (!tree || wind.culled.has(tree)) continue;
          const u = Math.imul(index^src.seed, 0x9e3779b1)>>>0;
          const pressure=(.65*m.pga+.38*m.liq)*(.6+(u&255)/255);
          if (pressure < .28) continue;
          const dx=tree[0]-src.x, dz=tree[1]-src.z;
          hits.push({index,batch,slot:i/2,distance:Math.hypot(dx,dz),pressure,
            due:m.tS+m.td*(.12+.45*(u>>>8)/16777216)});
        }
      }
    }
    if (hits.length) fronts.push({quake:true,event:src,hits:hits.sort((a,b)=>a.due-b.due),
      budget:24,next:0,stride:Math.max(1,Math.floor(hits.length/24))});
  }

  function strike(front, hit) {
    const { event: e } = front, { index, batch, slot, distance } = hit;
    const tree = ctx.TREES[index];
    if (wind.culled.has(tree)) return;
    const [x, z, sp, src, shr, , base = .08] = tree;
    const id = `tree:${index}`, old = trees.get(id);
    const pressure = hit.pressure ?? sim.pressure(e, x, z) * (front.gain ?? 1);
    const roof = base > 1;
    const ground = ctx.terrain.getBaseY(x, z);
    const drop = roof ? 0 : Math.min(0, ctx.getGroundY(x, z) - ground);
    const riftPullR = Math.max((e.domeRx || e.crater || 44) * 2.82, e.reach * 0.72);
    const riftPullZone = !!(e.implode && !e.emergenceOnly && distance <= riftPullR);
    if (old?.absorbed) return;
    if (old?.fallen) {
      if (riftPullZone && !old.riftPulled) {
        const len = distance || 1;
        old.dx = distance ? -(x - e.x) / len : -1;
        old.dz = distance ? -(z - e.z) / len : 0;
        old.riftPulled = true;
        old.obstacle = null;
        const speedTag = (0.72 + (ctx.hj(x * 1.3, z * 0.9) || 0.25) * 0.56) * riftPullGain();
        wind.pulse(batch, slot, old.dx * speedTag, old.dz * speedTag, sim.time, -1000.0 - Math.min(3500, Math.round(distance)));
        pulledTrees.push({ record: old, batch, slot, speedTag, d0: Math.max(1, distance), time: sim.time, clearR: riftPullR });
        settleAt = Math.max(settleAt, sim.time + 1.2);
        return;
      }
      if (drop < old.drop) {
        old.drop = drop;
        if (!old.riftPulled) wind.pulse(batch, slot, old.dx, old.dz, old.time, drop - 1);
        settleAt = Math.max(settleAt, sim.time);
      }
      return;
    }
    // Residual wind moves crowns outside the structural damage radius.
    const gust = front.quake || e.secondary ? 0 : e.strength * Math.sqrt(Math.max(0, 1 - distance / (1.22 * e.reach)));
    if (!riftPullZone && pressure < .025 && gust < .04 && drop > -.2) return;
    const spec = ctx.SPEC[sp], park = wind.isPark(x, z);
    const scale = computeTreeInstanceScale(src, ctx.hj(x, z), shr, park);
    const response = treeResponse(spec, pressure, scale, roof, ctx.hj(x + 3, z), !!old);
    const fallen = response.fallen || drop < -.2 || riftPullZone, broken = response.broken || !!old;
    const radial = distance || Math.hypot(e.vx || 0, e.vz || 0);
    let dx = distance ? (x - e.x) / distance : radial ? e.vx / radial : 1;
    let dz = distance ? (z - e.z) / distance : radial ? e.vz / radial : 0;
    if (e.implode) {
      dx = -dx; dz = -dz;
    }
    if (front.roll) {
      const hv = Math.hypot(e.vx || 0, e.vz || 0), v3 = Math.hypot(e.vx || 0, e.vy || 0, e.vz || 0);
      if (hv > 1e-3 && v3 > 0) {
        const skew = Math.min(1, hv / v3);
        const bx = dx + (e.vx / hv) * skew * .32, bz = dz + (e.vz / hv) * skew * .32;
        const bl = Math.hypot(bx, bz) || 1;
        dx = bx / bl; dz = bz / bl;
      }
    }
    if (front.quake) [dx,dz] = [-dz,dx];
    const time = front.gain || front.quake ? sim.time : e.time + sim.arrival(e, distance);
    if (!fallen && !broken && sim.time - time >= 4.2) return;
    const force = Math.max(.001, response.bend, Math.min(.78, .68 * gust * spec.flex));
    // A trailing shard must not restart a stronger primary gust.
    const prev = batch.attr;
    if (!fallen && !broken && prev && time - prev.getZ(slot) < 1.25 &&
        Math.hypot(prev.getX(slot), prev.getY(slot)) > force) return;
    const speedTag = riftPullZone ? (0.72 + (ctx.hj(x * 1.3, z * 0.9) || 0.25) * 0.56) * riftPullGain() : 1;
    if (riftPullZone) {
      wind.pulse(batch, slot, dx * speedTag, dz * speedTag, time, -1000.0 - Math.min(3500, Math.round(distance)));
    } else {
      wind.pulse(batch, slot, dx * force, dz * force, time, fallen ? drop - 1 : broken ? 2 : 1);
    }
    // A zoom-triggered bake can freeze an elastic bend. Recast after recovery.
    if (!fallen) recoverAt = Math.max(recoverAt, time + 4.2);
    if (fallen || broken) settleAt = Math.max(settleAt, time + 1.2);
    const height = spec.H * scale * treeAspect(ctx.hj(z, x), park);
    if (!fallen && (!broken || old)) {
      ignite(e, front, id, x, z, roof ? base : ground + base, height, spec, scale, false, distance);
      return;
    }
    const record = { id, x, z, y: roof ? base : ground + base, species: spec.name, height,
      fallen, broken: true, drop, time, pressure, dx, dz, seed: hash(`${e.seed}/${id}`),
      roof, trunkRadius: Math.max(0.18, spec.r * scale), obstacle: null, riftPulled: riftPullZone };
    trees.set(id, record);
    if (fallen && !riftPullZone) registerTreeObstacle(record, roof, record.trunkRadius);
    else if (riftPullZone) {
      pulledTrees.push({ record, batch, slot, speedTag, d0: Math.max(1, distance), time, clearR: riftPullR });
    }

    ignite(e, front, id, x, z, record.y, height, spec, scale, fallen, distance);

    // Only trunks weakened by this exact pulse can subsequently give way.
    // The sorted hit list also gives increasing times on the slower crest.
    if (front.roll && broken && !fallen && !drop) {
      const { wave, candidates } = front.roll;
      const roll = .74 * lastWaveGain(distance / wave.reach);
      if (roll > .05 && treeResponse(spec, Math.hypot(pressure, pressure * roll),
          scale, roof, ctx.hj(x + 3, z), true).fallen) {
        candidates.push({ record, batch, slot, force, at: lastWaveTime(wave, distance), roof });
      }
    }

    if (front.budget && sim.time - time < .1 && (front.next - 1) % front.stride === 0) {
      for (const wood of [true, false]) {
        if (!front.budget) break;
        if (scatter(sim, record, spec, scale, wood) !== false) emitted++;
        front.budget--;
      }
    }
  }

  function follow(roll) {
    while (roll.cursor < roll.candidates.length) {
      const { record, batch, slot, force, at } = roll.candidates[roll.cursor];
      if (at > sim.time) return false;
      roll.cursor++;
      if (trees.get(record.id) !== record || record.fallen || batch.attr?.getZ(slot) > record.time + .001) continue;
      record.fallen = true;
      record.lastWaveAt = at;
      registerTreeObstacle(record, record.roof, record.trunkRadius);
      // Keep the spring's phase and the stripped branches during the handoff.
      wind.pulse(batch, slot, record.dx * force, record.dz * force, record.time, 3 + at - record.time);
      settleAt = Math.max(settleAt, at + 1.2);
    }
    return true;
  }

  function invalidate(immediate) {
    if (ctx.SH) ctx.SH.needStatic = ctx.SH.damageDirty = true;
    if (immediate && ctx.U?.uCityOn) ctx.U.uCityOn.value = 0;
  }

  function step() {
    if (pulledTrees.length) {
      const wells = sim.gravityWells;
      for (let i = pulledTrees.length - 1; i >= 0; i--) {
        const it = pulledTrees[i];
        const rec = it.record;
        let bestW = null, bestD = Infinity;
        if (wells?.length) {
          for (let wi = 0; wi < wells.length; wi++) {
            const gw = wells[wi];
            if (!gw.active || !(gw.strength > 0.01) || !(gw.Rx > 0.2)) continue;
            const d = Math.hypot(gw.x - rec.x, gw.z - rec.z);
            if (d < bestD) { bestD = d; bestW = gw; }
          }
        }
        const age = Math.max(0, sim.time - it.time);
        if (bestW) {
          const d0 = Math.max(1, bestD);
          const prog = Math.pow(age * it.speedTag * (0.96 + 76 / Math.max(14, d0)), 1.42);
          if (prog >= 0.96 || d0 * (1 - prog) < bestW.Rx * 0.85) {
            rec.absorbed = true;
            wind.pulse(it.batch, it.slot, rec.dx, rec.dz, sim.time, -9000.0);
            bestW.notifyGulp?.(0.03);
            pulledTrees.splice(i, 1);
          }
        } else {
          const liveDrop = rec.roof ? 0 : Math.min(0, (ctx.getGroundY?.(rec.x, rec.z) ?? 0) - (ctx.terrain?.getBaseY?.(rec.x, rec.z) ?? 0));
          if (rec.absorbed || age > 0.8 || liveDrop < -0.15 || (it.clearR > 0 && it.d0 <= it.clearR)) {
            rec.absorbed = true;
            wind.pulse(it.batch, it.slot, rec.dx, rec.dz, sim.time, -9000.0);
          } else {
            rec.riftPulled = false;
            rec.drop = liveDrop;
            wind.pulse(it.batch, it.slot, rec.dx * 0.8, rec.dz * 0.8, it.time, liveDrop - 1);
            registerTreeObstacle(rec, rec.roof, rec.trunkRadius);
          }
          pulledTrees.splice(i, 1);
        }
      }
    }
    for (let i = 0; i < fronts.length;) {
      const front = fronts[i], radius = front.quake ? sim.time : radiusAt(sim, front);
      while (front.next < (front.end ?? front.hits.length) && (front.hits[front.next].due ?? front.hits[front.next].distance) <= radius) {
        strike(front, front.hits[front.next++]);
      }
      const caughtUp = !front.roll || follow(front.roll);
      if (caughtUp && front.next === (front.end ?? front.hits.length)) fronts.splice(i, 1);
      else i++;
    }
    if (recoverAt && sim.time >= recoverAt) {
      invalidate(false);
      recoverAt = 0;
    }
    if (settleAt && sim.time >= settleAt) {
      invalidate(false);
      settleAt = 0;
    }
  }

  function onRiftPinchOff(info) {
    if (!info || !(info.clearR > 0)) return;
    const { x: cx, z: cz } = info;
    const r = info.clearR * 1.02;
    const r2 = r * r;
    let cleared = 0;
    for (let i = pulledTrees.length - 1; i >= 0; i--) {
      const it = pulledTrees[i], rec = it.record;
      if ((rec.x - cx) ** 2 + (rec.z - cz) ** 2 <= r2 * 1.44 || it.d0 <= r) {
        rec.absorbed = true;
        wind.pulse(it.batch, it.slot, rec.dx, rec.dz, sim.time, -9000.0);
        pulledTrees.splice(i, 1);
        cleared++;
      }
    }
    for (const tile of ctx.TREE_TILES || []) {
      if (tile.minX > cx + r || tile.maxX < cx - r || tile.minZ > cz + r || tile.maxZ < cz - r) continue;
      for (const batch of tile.wind.values()) {
        const slots = batch.slots;
        for (let i = 0; i < slots.length; i += 2) {
          const index = slots[i];
          const tree = ctx.TREES?.[index];
          if (!tree || wind.culled?.has?.(tree)) continue;
          const dx = tree[0] - cx, dz = tree[1] - cz;
          if (dx * dx + dz * dz > r2) continue;
          const id = `tree:${index}`, old = trees.get(id);
          if (old?.absorbed) continue;
          const len = Math.hypot(dx, dz) || 1;
          const rec = old || { id, x: tree[0], z: tree[1], y: tree[6] ?? 0, fallen: true, broken: true, drop: 0, time: sim.time, dx: -dx / len, dz: -dz / len, roof: (tree[6] ?? 0) > 1, trunkRadius: 0.3 };
          rec.absorbed = true; rec.fallen = true; rec.riftPulled = true; rec.obstacle = null;
          trees.set(id, rec);
          wind.pulse(batch, i / 2, rec.dx, rec.dz, sim.time, -9000.0);
          cleared++;
        }
      }
    }
    for (let i = fronts.length - 1; i >= 0; i--) {
      const fe = fronts[i].event;
      if (fe && ((info.id != null && fe.riftId === info.id) || (fe.implode && !fe.emergenceOnly && Math.hypot(fe.x - cx, fe.z - cz) <= 4))) {
        fronts.splice(i, 1);
      }
    }
    if (cleared) invalidate(true);
  }

  function reset() {
    if (trees.size || settleAt || recoverAt) invalidate(true);
    fronts.length = quakeShakes.length = pulledTrees.length = settleAt = recoverAt = emitted = 0;
    lit.clear();
    wind.reset();
  }

  function replayLateRegion(regionBbox, newTrees) {
    const first = typeof newTrees === 'number' ? newTrees : 0;
    let replayed = 0;
    for (const event of sim.ledger.impacts) {
      if (regionBbox) {
        const r = event.reach * (event.secondary ? 1 : 1.22);
        if (event.x + r < regionBbox.x0 || event.x - r > regionBbox.x1 ||
            event.z + r < regionBbox.z0 || event.z - r > regionBbox.z1) continue;
      }
      impact(event, first);
      replayed++;
    }
    for (const q of quakeShakes) {
      shake(q.src, q.at, first);
      replayed++;
    }
    for (const cr of sim.clearedRifts || []) {
      onRiftPinchOff({ id: cr.id, x: cr.x, z: cr.z, clearR: cr.r });
      replayed++;
    }
    return replayed;
  }

  wind.onGrowth = first => {
    for (const event of sim.ledger.impacts) impact(event, first);
    for (const q of quakeShakes) shake(q.src, q.at, first);
    for (const cr of sim.clearedRifts || []) onRiftPinchOff({ id: cr.id, x: cr.x, z: cr.z, clearR: cr.r });
  };
  scope.trackCleanup(() => {
    wind.onGrowth = null;
    reset();
  });
  // Airburst pre-impact atmospheric gust: reversible canopy ripple under the
  // breakup point for besar/raksasa without allocating premature damage records.
  function airburst(p) {
    if (p.secondary || (p.size !== 'besar' && p.size !== 'raksasa')) return;
    const r = p.size === 'raksasa' ? 420 : 240;
    const arrivalBase = sim.time + Math.max(0, p.y) / 343;
    for (const tile of ctx.TREE_TILES) {
      if (tile.minX > p.x + r || tile.maxX < p.x - r || tile.minZ > p.z + r || tile.maxZ < p.z - r) continue;
      for (const batch of tile.wind.values()) {
        const slots = batch.slots;
        for (let i = 0; i < slots.length; i += 2) {
          const index = slots[i], tree = ctx.TREES[index];
          if (wind.culled.has(tree) || trees.has(`tree:${index}`)) continue;
          const dx = tree[0] - p.x, dz = tree[1] - p.z, d = Math.hypot(dx, dz);
          if (d >= r || d < 1) continue;
          const k = (1 - d / r) * (p.size === 'raksasa' ? .46 : .28);
          const at = arrivalBase + d / 343;
          wind.pulse(batch, i / 2, (dx / d) * k, (dz / d) * k, at, 1);
          recoverAt = Math.max(recoverAt, at + 4.2);
        }
      }
    }
  }

  return {
    impact, airburst, shake, onRiftPinchOff, step, reset, replayLateRegion,
    render(alpha = 0) { wind.clock.value = sim.time + alpha * STEP; },
    stats() {
      let fallen = 0;
      for (const tree of trees.values()) if (tree.fallen) fallen++;
      return { fallen, broken: trees.size - fallen, debris: emitted, fronts: fronts.length };
    },
    dispose() { scope.dispose(); },
  };
}
