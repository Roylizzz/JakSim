import { createContacts } from './contact.js';
import { advance, entryHeading, meteor, PROFILES, STEP } from './meteor.js';
import { hash } from './random.js';
import { createWorldDamage, standingHeight } from './world-damage.js';
import { NUCLEAR_PROFILES } from './nuclear-tuning.js';
import { ALIEN_PROFILES } from './alien-profiles.js';
import { createHazardField } from './hazard-field.js';

import { arrival, gustLag, frontRadius, impactEnergy, peakPressure } from './energy.js';

// Fictional diorama scales. Nuclear events start at the surface with no flight.
export const DISASTERS = Object.freeze({
  ...PROFILES,
  // Live tables, tuned by the ?dev panel (nuclear-tuning.js holds the defaults).
  ...NUCLEAR_PROFILES,
  // Earthquakes (quake.js). reach only sizes the aiming ring; the source
  // model decides where the energy goes. A crustal fault runs through the
  // picked point; the subduction sources sit where the plates put them and
  // the pick is where the viewer watches.
  crustal: Object.freeze({ quake: true, kind: 'crustal', reach: 1400, crater: 0, frame: 3600 }),
  megathrust: Object.freeze({ quake: true, kind: 'megathrust', reach: 700, crater: 0, frame: 5200 }),
  intraslab: Object.freeze({ quake: true, kind: 'intraslab', reach: 700, crater: 0, frame: 5200 }),
  // Alien Incursion: autonomous Void Tripods & Crimson Rift gravitational implosions.
  ...ALIEN_PROFILES,
});

const pressure = peakPressure;

// Index only settled obstructions. Never walk the whole rubble pool per pedestrian.
function obstacles(ledger, groundAt) {
  const cells = new Map();
  let indexed = 0, last;
  function reset() { cells.clear(); indexed = 0; last = null; }
  function add(d) {
    if (d.cosmetic) return;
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
      for (const tree of ledger.trees.values()) if (tree.obstacle) add(tree.obstacle);
    }
    while (indexed < items.length) add(last = items[indexed++]);
  }
  function blocked(x, z, pad, deckY) {
    for (let i = Math.floor((x - pad) / 16); i <= Math.floor((x + pad) / 16); i++) {
      for (let j = Math.floor((z - pad) / 16); j <= Math.floor((z + pad) / 16); j++) {
        const list = cells.get(i * 65536 + j);
        if (!list) continue;
        for (const d of list) {
          if (Number.isFinite(deckY)) {
            const half = Math.max(.1, (d.sy || .5) * .5);
            const y = Number.isFinite(d.y) ? d.y : groundAt(d.x, d.z) + half;
            if (y + half < deckY - .18 || y - half > deckY + 1.5) continue;
          }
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
    zones: [], launches: [], impacts: [], entities: new Map(), craters: [], trees: new Map(),
    debris: [], fires: [], wrecks: [], smoke: [], roads: new Map(), props: new Map(),
  };
  const projectiles = [], fronts = [], gravityWells = [], clearedRifts = [], modules = new Map(), worldDamage = createWorldDamage(ledger.entities);
  const rubble = obstacles(ledger, ctx.getGroundY);
  let ticks = 0, remainder = 0, ready = false;
  const sim = { time: 0, ledger, worldDamage, projectiles, gravityWells, clearedRifts, profiles: DISASTERS,
    contaminated(x, z) {
      return ledger.zones.some(({ event, radius, until, quake }) => !quake && sim.time < until &&
        (x-event.x)**2 + (z-event.z)**2 <= Math.min(radius, sim.wave(event))**2);
    }, pressure, field, advanceFrame, applyAlienGravityStage,
    launch, reset, stats, damage, landing, fragmentContact, dispose, install, airburst, burnout, landed, onRiftPinchOff, obstruct: rubble.add, wave: e => frontRadius(e, sim.time - e.time), arrival,
    rubbleBlocked: (x, y, z, pad = 0) => rubble.blocked(x, z, pad, y),
    blocked: (x, z, pad = 0) => !!sim.terrain?.blocked(x, z, pad) || rubble.blocked(x, z, pad) ||
      !!sim.quake?.blocked?.(x, z, pad) || !!sim.hazardField?.fieldBlockedAt?.(x, z, pad),
    outageAt: (x, z) => sim.hazardField ? sim.hazardField.outageAt(x, z) : 0,
    replayLateRegion: (regionBbox, newTrees, newProps, newParked) =>
      sim.mobility?.replayLateRegion?.(regionBbox, newTrees, newProps, newParked) ?? null };
  sim.hazardField = createHazardField(sim);
  sim.hazardField.setSourceListener((_id, active) => {
    if (active && sim.mobility) ctx.disasterMobility = sim.mobility;
  });
  Object.assign(sim, createContacts(ctx, sim));

  function install(name, module) {
    modules.set(name, module);
    sim[name] = module;
    if (name === 'mobility' && sim.hazardField?.hasSources?.()) ctx.disasterMobility = module;
    ready = !!sim.terrain && !!sim.debris;
  }
  function field(x, z, out) {
    out.source = null;
    out.surfaceWind = false;
    out.implode = false;
    out.x = out.z = out.p = out.wind = out.wx = out.wz = 0;
    for (let i = 0; i < fronts.length; i++) {
      const e = fronts[i], dx = x - e.x, dz = z - e.z;
      const span = e.outer ?? e.reach;
      if (Math.abs(dx) > span || Math.abs(dz) > span) continue;
      const dist = Math.hypot(dx, dz), E = e.energy ??= impactEnergy(e);
      // Pressure holds for the positive phase; the blast wind it drives keeps
      // pushing for longer, weaker, behind it.
      const behind = sim.time - e.time - arrival(e, dist);
      if (behind < 0 || behind >= E.duration * 3) continue;
      const peak = pressure(e, x, z);
      const p = behind < E.duration ? peak * (1 - behind / E.duration) ** 2 : 0;
      const trailing = Math.max(0, behind - gustLag(e, dist));
      const wind = peak * E.wind * Math.exp(-trailing / (E.duration * 1.2)) * Math.min(1, trailing * 8);
      // A later wave can overtake an earlier gust. Select each independently.
      const invD = 1 / Math.max(.01, dist);
      const rx = dx * invD, rz = dz * invD;
      if (p > out.p) {
        out.x = p * rx;
        out.z = p * rz;
        out.p = p;
        out.source = e;
      }
      if (wind <= out.wind) continue;
      out.surfaceWind = !!e.nuclear;
      out.wind = wind;
      out.wx = wind * rx;
      out.wz = wind * rz;
    }
    // Authoritative world-space Alien gravitational suction wells (inward radial + tangential vortex).
    for (let i = 0; i < gravityWells.length; i++) {
      const w = gravityWells[i];
      if (!w.active || !(w.strength > 0.01)) continue;
      const rx = w.x - x, rz = w.z - z;
      const pullR = w.pullRadius || 160;
      if (Math.abs(rx) > pullR || Math.abs(rz) > pullR) continue;
      const dist = Math.hypot(rx, rz);
      if (dist > pullR) continue;
      const invD = 1 / Math.max(1.2, dist);
      const ux = rx * invD, uz = rz * invD;
      const fall = Math.max(0, 1 - dist / pullR);
      const p = w.strength * (fall ** 1.35) * 0.92;
      const wind = (w.pullG || 62) * 0.85 * w.strength * (fall ** 1.15);
      const sw = w.spinSign ?? 1;
      if (p > out.p) {
        out.p = p;
        out.x = p * ux;
        out.z = p * uz;
        out.source = w;
        out.implode = true;
      }
      if (wind > out.wind) {
        out.wind = wind;
        out.wx = wind * (ux * 0.82 - uz * 0.57 * sw);
        out.wz = wind * (uz * 0.82 + ux * 0.57 * sw);
        out.implode = true;
      }
    }
    return out;
  }
  // Interactive attempts survive a city reset. Explicit replay seeds bypass
  // the heading guard and reconstruct exactly the recorded approach.
  let attempt = 0, lastHeading = NaN;
  function launch(size, target, seed) {
    if (!ready || !Object.hasOwn(DISASTERS, size) || !target || !sim.inside(target.x, target.z)
        || !Number.isFinite(target.y)) return false;
    const id = ledger.launches.length + 1;
    const spec = DISASTERS[size];
    if (spec.quake) {
      if (!sim.quake) return false;
      seed = seed == null ? hash([size, target.x, target.z, ++attempt].join(':')) : seed >>> 0;
      ledger.launches.push({ id, size, target: { ...target }, seed, tick: ticks });
      return !!sim.quake.trigger(spec, target, seed, sim.time);
    }
    if (spec.alien) {
      if (!sim.alien) return false;
      seed = seed == null ? hash([size, target.x, target.z, ++attempt].join(':')) : seed >>> 0;
      ledger.launches.push({ id, size, target: { ...target }, seed, tick: ticks });
      return !!sim.alien.trigger(spec, target, seed, sim.time);
    }
    if (spec.nuclear) {
      const { x, z } = target;
      seed = seed == null ? hash([size, x, z, ++attempt].join(':')) : seed >>> 0;
      ledger.launches.push({ id, size, target: { ...target }, seed, tick: ticks });
      const water = !!sim.terrain.waterAt?.(x, z);
      const e = { ...spec, id, size, seed, time: sim.time, x, z, water,
        y: sim.terrain.waterY?.(x,z) ?? ctx.getGroundY?.(x,z) ?? target.y,
        fid: target.fid ?? -1, secondary: false, vx: 0, vy: 0, vz: 0, strength: spec.power ?? 1 };
      ledger.zones.push({ event: e, radius: spec.reach * .46, until: sim.time + spec.lifetime, outage: false });
      publish(e);
      return true;
    }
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
  function burnout(p) {
    for (const mod of modules.values()) mod.burnout?.(p);
  }
  function landed(p) {
    for (const mod of modules.values()) mod.landed?.(p);
  }
  function onRiftPinchOff(info) {
    if (!info || !(info.clearR > 0)) return;
    clearedRifts.push({ id: info.id, x: info.x, z: info.z, r: info.clearR, r2: info.clearR * info.clearR, crater: info.crater || 0 });
    for (const mod of modules.values()) mod.onRiftPinchOff?.(info);
  }
  function publish(e) {
    // A fountain has water at first contact but no continuing supply. Keep
    // its splash and couple the same impact to the ground below the basin.
    if (!e.nuclear && e.water && e.crater >= 1 && sim.terrain?.containedWaterAt?.(e.x, e.z)) {
      e.basinWater = true;
      e.water = false;
    }
    e.energy = impactEnergy(e);
    ledger.impacts.push(e);
    fronts.push(e);
    for (const mod of modules.values()) mod.impact?.(e);
  }
  // Independent Alien gravitational stage dispatch: drives terrain subsidence,
  // structural/prop/vegetation/mobility inward responders and persistent damage ledger
  // WITHOUT firing outward meteor/nuclear blast fronts, fires, vents, or shock flashes.
  function applyAlienGravityStage(e) {
    e.energy = impactEnergy(e);
    ledger.impacts.push(e);
    if (e.crater > 0) sim.terrain?.impact?.(e);
    if (e.emergenceOnly) {
      sim.debris?.impact?.(e);
      return;
    }
    sim.debris?.impact?.(e);
    sim.structures?.impact?.(e);
    sim.damageView?.impact?.(e);
    sim.vegetation?.impact?.(e);
    sim.props?.impact?.(e);
    sim.mobility?.impact?.(e);
  }
  // Transfer a fraction of lost gravitational potential to nearby supports.
  // Only ground contacts couple into the street. No new crater or ignition.
  function landing(b) {
    if (b.chainDepth >= 2 || b.L < 5 || !(b.drop > 0 || b.theta > .5)) return;
    const arm = .62 * b.L * Math.sin(b.theta) - .5 * b.w * Math.cos(b.theta);
    const x = b.px + b.dx * arm, z = b.pz + b.dz * arm;
    const loss = Math.min(b.L * .5, b.drop + .5 * b.L * (1 - Math.cos(b.theta)));
    const scale = Math.cbrt(Math.min(40,b.w) ** 2 * b.L * loss / 8000);
    const strength = Math.min(.95, .31 * scale) * (.58 ** b.chainDepth);
    if (strength < .14) return;
    const y = ctx.getGroundY(x,z);
    const e = { sourceId: b.id, chainDepth: b.chainDepth + 1, secondary: true, seed: b.seed ^ 0x47e1,
      fid: -1, x, y, z, vx: b.dx, vy: -Math.sqrt(19.62 * loss), vz: b.dz,
      crater: 0, time: sim.time, speed: 65, strength, reach: Math.min(55, 6 + 12 * scale) };
    sim.structures?.impact(e);
    sim.props?.impact(e);
    sim.vegetation?.impact(e);
    if (!b.rest) {
      sim.effects?.billow?.(x,y,z,b.w,b.dx,b.dz,strength);
      sim.acoustics?.collision?.({ ...e, id: b.id, material: 'masonry', power: strength, sx: b.w, sz: b.w });
    }
  }
  function fragmentContact(p, hit, power) {
    const { x,y,z,fid,targetId } = hit;
    const { x:vx, y:vy, z:vz } = p.speed;
    const e = { x,y,z,fid,targetId,vx,vy,vz,sourceId:p.entityId,seed:p.seed,secondary:true,
      chainDepth:p.chainDepth+1,crater:0,time:sim.time,speed:40,reach:2+p.radius,strength:power };
    sim.effects?.billow?.(x,y,z,p.radius*2,hit.nx,hit.nz,power);
    sim.acoustics?.collision?.({ ...e, id:p.seed, material:p.material, power, sx:p.scale.x, sz:p.scale.z });
    if (p.chainDepth >= 2 || power < .22) return;
    sim.structures?.impact(e);
    sim.props?.impact(e);
    if (y < ctx.getGroundY(x,z)+4) sim.vegetation?.impact(e);
  }

  function damage(record, event) {
    if (event?.nuclear && record.state >= 2) {
      const zone = ledger.zones.find(z => z.event.id === event.id);
      if (zone) zone.outage = true;
    }
    worldDamage.commitBuilding(record);
    sim.hazardField?.onBuildingDamaged?.(record, event);
    for (const mod of modules.values()) mod.damage?.(record, event);
  }
  function advanceFrame(dt) {
    if (!ledger.launches.length && !sim.hazardField?.hasSources?.() && !sim.alien?.hasActive?.()) return;
    remainder += dt;
    while (remainder + 1e-10 >= STEP) {
      sim.time = ++ticks * STEP;
      remainder -= STEP;
      if (projectiles.length) advance(sim, publish);
      for (let i = fronts.length - 1; i >= 0; i--) {
        const e = fronts[i];
        if (sim.time - e.time > arrival(e, e.outer ?? e.reach) + (e.energy ??= impactEnergy(e)).duration * 3) fronts.splice(i, 1);
      }
      for (const mod of modules.values()) mod.step?.(STEP);
      rubble.sync();
    }
    for (const mod of modules.values()) mod.render?.(Math.max(0, remainder / STEP));
  }
  function reset(opt) {
    for (const mod of [...modules.values()].reverse()) mod.reset?.();
    for (const value of Object.values(ledger)) {
      if (Array.isArray(value)) value.length = 0;
      else value.clear();
    }
    worldDamage.reset();
    sim.hazardField?.reset?.();
    rubble.reset();
    ticks = remainder = sim.time = projectiles.length = fronts.length = gravityWells.length = clearedRifts.length = 0;
    if (ctx.SH) ctx.SH.needStatic = ctx.SH._forceImmediate = true;
    if (ctx.taa) ctx.taa.valid = false;
    if (opt?.keepOpen) sim.ui?.onCityReset?.();
    else sim.ui?.reset?.();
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
  ctx.analyticalPicker.setSupportedHeight((fid, owner) => standingHeight(worldDamage.building(owner ?? ctx.FT?.[fid]?.rec?.id)));
  return sim;
}
