import { createContacts } from './contact.js';
import { advance, entryHeading, meteor, PROFILES, STEP } from './meteor.js';
import { hash } from './random.js';
import { MAX_CRATERS } from './crater-shader.js';

import { arrival, frontRadius, impactEnergy, peakPressure } from './energy.js';

const pressure = peakPressure;

// Index only settled obstructions. Never walk the whole rubble pool per pedestrian.
function obstacles(ledger) {
  const cells = new Map();
  let indexed = 0, last;
  function reset() { cells.clear(); indexed = 0; last = null; }
  function add(d) {
    const radius = Math.max(d.sx, d.sz) * .5;
    if (!(radius > .55) || !Number.isFinite(radius)) return;
    for (let i = Math.floor((d.x - radius) / 16); i <= Math.floor((d.x + radius) / 16); i++) {
      for (let j = Math.floor((d.z - radius) / 16); j <= Math.floor((d.z + radius) / 16); j++) {
        const k = i * 65536 + j;
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push(d);
      }
    }
  }
  function sync() {
    const items = ledger.debris;
    if (indexed && items[indexed - 1] !== last) {
      reset();
      for (const prop of ledger.props.values()) if (prop.obstacle) add(prop.obstacle);
    }
    while (indexed < items.length) add(last = items[indexed++]);
  }
  function blocked(x, z, pad) {
    for (let i = Math.floor((x - pad) / 16); i <= Math.floor((x + pad) / 16); i++) {
      for (let j = Math.floor((z - pad) / 16); j <= Math.floor((z + pad) / 16); j++) {
        const list = cells.get(i * 65536 + j);
        if (!list) continue;
        for (const d of list) {
          const dx = x - d.x, dz = z - d.z;
          if (d.half) {
            const along = Math.max(-d.half, Math.min(d.half, dx * d.dx + dz * d.dz));
            if ((dx - along * d.dx) ** 2 + (dz - along * d.dz) ** 2 < (pad + d.radius) ** 2) return true;
          } else if (dx * dx + dz * dz < (pad + .5 * Math.max(d.sx, d.sz)) ** 2) return true;
        }
      }
    }
    return false;
  }
  return { reset, sync, blocked, add };
}

export function createSimulation(ctx) {
  const ledger = {
    launches: [], impacts: [], entities: new Map(), craters: [], trees: new Map(),
    debris: [], fires: [], wrecks: [], smoke: [], roads: new Map(), props: new Map(),
  };
  const projectiles = [], fronts = [], modules = new Map(), cuts = new Map();
  const rubble = obstacles(ledger);
  let ticks = 0, remainder = 0, ready = false;
  const sim = { time: 0, ledger, projectiles, profiles: PROFILES, pressure, field, advanceFrame,
    launch, reset, stats, damage, dispose, install, airburst, landed, obstruct: rubble.add, wave: e => frontRadius(e, sim.time - e.time), arrival,
    blocked: (x, z, pad = 0) => !!sim.terrain?.blocked(x, z, pad) || rubble.blocked(x, z, pad) };
  Object.assign(sim, createContacts(ctx, sim));

  function install(name, module) {
    modules.set(name, module);
    sim[name] = module;
    ready = !!sim.terrain && !!sim.debris;
  }
  function field(x, z, out) {
    out.x = out.z = out.p = out.wind = out.wx = out.wz = 0;
    for (let i = 0; i < fronts.length; i++) {
      const e = fronts[i], dx = x - e.x, dz = z - e.z;
      if (Math.abs(dx) > e.reach || Math.abs(dz) > e.reach) continue;
      const dist = Math.hypot(dx, dz), E = e.energy ??= impactEnergy(e);
      // Pressure holds for the positive phase; the blast wind it drives keeps
      // pushing for longer, weaker, behind it.
      const behind = sim.time - e.time - arrival(e, dist);
      if (behind < 0 || behind >= E.duration * 3) continue;
      const peak = pressure(e, x, z);
      const p = behind < E.duration ? peak * (1 - behind / E.duration) ** 2 : 0;
      const wind = peak * E.wind * Math.exp(-behind / (E.duration * 1.2)) * Math.min(1, behind * 8);
      if (Math.max(p, wind * .5) <= Math.max(out.p, (out.wind || 0) * .5)) continue;
      out.x = p * dx / Math.max(.01, dist);
      out.z = p * dz / Math.max(.01, dist);
      out.p = p;
      out.wind = wind;
      out.wx = wind * dx / Math.max(.01, dist);
      out.wz = wind * dz / Math.max(.01, dist);
    }
    return out;
  }
  // Interactive attempts survive a city reset. Explicit replay seeds bypass
  // the heading guard and reconstruct exactly the recorded approach.
  let attempt = 0, lastHeading = NaN;
  function launch(size, target, seed) {
    if (!ready || !Object.hasOwn(PROFILES, size) || !target || !sim.inside(target.x, target.z)
        || !Number.isFinite(target.y) || projectiles.length || ledger.craters.length + 1 + PROFILES[size].fragments > MAX_CRATERS) return false;
    const id = ledger.launches.length + 1;
    if (seed == null) {
      do {
        seed = hash(`${size}:${target.x}:${target.z}:${++attempt}`);
      } while (Math.cos(entryHeading(seed) - lastHeading) > .45);
    } else seed >>>= 0;
    lastHeading = entryHeading(seed);
    const p = meteor(id, size, target, seed, sim.time);
    ledger.launches.push({ id, size, target: { ...target }, seed, tick: ticks });
    projectiles.push(p);
    for (const mod of modules.values()) mod.launch?.(p);
    return true;
  }
  // Atmospheric events are transient. They never create a ground damage record.
  function airburst(p) {
    for (const mod of modules.values()) mod.airburst?.(p);
  }
  function landed(p) {
    for (const mod of modules.values()) mod.landed?.(p);
  }
  function publish(e) {
    e.energy = impactEnergy(e);
    ledger.impacts.push(e);
    fronts.push(e);
    for (const mod of modules.values()) mod.impact?.(e);
  }
  function damage(record, event) {
    ledger.entities.set(record.id, record);
    cuts.set(record.fid, record.state === 4 ? -Infinity : record.cutY);
    for (const mod of modules.values()) mod.damage?.(record, event);
  }
  function advanceFrame(dt) {
    if (!ledger.launches.length) return;
    remainder += dt;
    while (remainder + 1e-10 >= STEP) {
      sim.time = ++ticks * STEP;
      remainder -= STEP;
      if (projectiles.length) advance(sim, publish);
      for (let i = fronts.length - 1; i >= 0; i--) {
        const e = fronts[i];
        if (sim.time - e.time > arrival(e, e.reach) + (e.energy ??= impactEnergy(e)).duration * 3) fronts.splice(i, 1);
      }
      for (const mod of modules.values()) mod.step?.(STEP);
      rubble.sync();
    }
    for (const mod of modules.values()) mod.render?.(Math.max(0, remainder / STEP));
  }
  function reset() {
    for (const mod of [...modules.values()].reverse()) mod.reset?.();
    for (const value of Object.values(ledger)) {
      if (Array.isArray(value)) value.length = 0;
      else value.clear();
    }
    cuts.clear();
    rubble.reset();
    ticks = remainder = sim.time = projectiles.length = fronts.length = 0;
    if (ctx.SH) ctx.SH.needStatic = ctx.SH._forceImmediate = true;
    if (ctx.taa) ctx.taa.valid = false;
    sim.ui?.reset?.();
  }
  function dispose() {
    reset();
    for (const [name, mod] of [...modules].reverse()) {
      mod.dispose?.();
      sim[name] = undefined;
    }
    modules.clear();
    ready = false;
    ctx.analyticalPicker.setSupportedHeight(null);
    sim.ui?.dispose?.();
  }
  function stats() {
    const out = { ready, time: sim.time, tick: ticks, flying: projectiles.length, fronts: fronts.length,
      faults: ctx.state._loopFaultCount || 0, ledger: {} };
    for (const [key, val] of Object.entries(ledger)) out.ledger[key] = val.size ?? val.length;
    for (const [name, mod] of modules) out[name] = mod.stats?.();
    return out;
  }
  ctx.analyticalPicker.setSupportedHeight(fid => cuts.get(fid));
  return sim;
}
