import { meteorThermalRadius } from './energy.js';

const clamp01 = x => (x < 0 ? 0 : x > 1 ? 1 : x);
const COLLAPSE_CELL = 32;

export const HAZARD_THRESHOLDS = Object.freeze({
  overpressureDanger: 0.025,
  overpressureKnock: 0.1,
  overpressureCasualty: 0.42,
  thermalDanger: 0.18,
  fireDanger: 0.25,
  fireBlock: 0.55,
  mmiDanger: 5.5,
  mmiCasualty: 8.6,
  waterDanger: 0.25,
  waterBlock: 0.6,
  waterFlowBlock: 2.2,
  waterCasualty: 1.75,
  toxicDanger: 0.28,
  toxicBlock: 0.88,
  collapseDanger: 0.35,
  collapseCasualty: 0.85,
  severityDanger: 0.25,
});

export function createHazardSample() {
  return {
    overpressure: 0,
    windX: 0,
    windZ: 0,
    thermalFlux: 0,
    fireHeat: 0,
    groundPga: 0,
    mmi: 0,
    waterDepth: 0,
    waterVx: 0,
    waterVz: 0,
    toxicLevel: 0,
    collapseRisk: 0,
    outage: 0,
    blocked: false,
    severity: 0,
    eventId: null,
    sourceX: NaN,
    sourceZ: NaN,
  };
}

function resetSample(out) {
  out.overpressure = 0;
  out.windX = 0;
  out.windZ = 0;
  out.thermalFlux = 0;
  out.fireHeat = 0;
  out.groundPga = 0;
  out.mmi = 0;
  out.waterDepth = 0;
  out.waterVx = 0;
  out.waterVz = 0;
  out.toxicLevel = 0;
  out.collapseRisk = 0;
  out.outage = 0;
  out.blocked = false;
  out.severity = 0;
  out.eventId = null;
  out.sourceX = NaN;
  out.sourceZ = NaN;
  return out;
}

function pgaFromMmi(mmi) {
  if (!(mmi > 2)) return 0;
  return Math.min(2.2, 0.008 * (10 ** ((mmi - 3) * 0.36)));
}

function eventSpanOf(e) {
  if (!e) return 0;
  return e.nuclear && e.outer ? e.outer : (e.outer ?? e.reach ?? 0);
}

// Universal, disaster-agnostic physical hazard field query.
// Aggregates built-in disasters (meteor, nuclear out to e.outer, earthquake
// PGA/MMI + rifts, active fires, craters, fallout/outage zones, rubble, fallen
// trees, wrecks, collapsed buildings) plus any custom registered field sources.
export function createHazardField(sim) {
  const sources = new Map();
  const collapsedById = new Map();
  const collapsedCells = new Map();
  const blast = { x: 0, z: 0, p: 0, wind: 0, wx: 0, wz: 0, source: null, surfaceWind: false };
  const acc = createHazardSample();
  const probe = createHazardSample();
  let lastEntitiesSize = 0;
  let onSourceChanged = null;

  function clearCollapsedGrid() {
    collapsedById.clear();
    collapsedCells.clear();
    lastEntitiesSize = 0;
  }

  function indexCollapsedRecord(record) {
    if (!record || record.state < 3 || !record.entity) return;
    const id = String(record.id ?? record.entity.id);
    const e = record.entity;
    const x0 = Number.isFinite(e.x0) ? e.x0 : (e.x ?? 0) - 6;
    const x1 = Number.isFinite(e.x1) ? e.x1 : (e.x ?? 0) + 6;
    const z0 = Number.isFinite(e.z0) ? e.z0 : (e.z ?? 0) - 6;
    const z1 = Number.isFinite(e.z1) ? e.z1 : (e.z ?? 0) + 6;
    const cx = Number.isFinite(e.x) ? e.x : (x0 + x1) * 0.5;
    const cz = Number.isFinite(e.z) ? e.z : (z0 + z1) * 0.5;
    const radius = Math.max(4, Math.hypot(x1 - x0, z1 - z0) * 0.5);
    const existing = collapsedById.get(id);
    if (existing) {
      existing.state = Math.max(existing.state, record.state);
      existing.time = record.time ?? sim.time;
      return;
    }
    const entry = { id, state: record.state, x: cx, z: cz, x0, x1, z0, z1, radius, time: record.time ?? sim.time };
    collapsedById.set(id, entry);
    const pad = 8;
    const ix0 = Math.floor((x0 - pad) / COLLAPSE_CELL);
    const ix1 = Math.floor((x1 + pad) / COLLAPSE_CELL);
    const iz0 = Math.floor((z0 - pad) / COLLAPSE_CELL);
    const iz1 = Math.floor((z1 + pad) / COLLAPSE_CELL);
    for (let ix = ix0; ix <= ix1; ix++) {
      for (let iz = iz0; iz <= iz1; iz++) {
        const k = ix * 65536 + iz;
        let list = collapsedCells.get(k);
        if (!list) collapsedCells.set(k, list = []);
        list.push(entry);
      }
    }
  }

  function syncCollapsedEntities() {
    const entities = sim.ledger?.entities;
    if (!entities) return;
    if (entities.size === lastEntitiesSize) return;
    if (entities.size < lastEntitiesSize) clearCollapsedGrid();
    for (const record of entities.values()) {
      if (record && record.state >= 3) indexCollapsedRecord(record);
    }
    lastEntitiesSize = entities.size;
  }

  function collapsedRiskAt(x, z, pad = 0) {
    syncCollapsedEntities();
    if (!collapsedCells.size) return 0;
    const ix = Math.floor(x / COLLAPSE_CELL);
    const iz = Math.floor(z / COLLAPSE_CELL);
    let risk = 0;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const list = collapsedCells.get((ix + dx) * 65536 + (iz + dz));
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const b = list[i];
          const mx = Math.max(b.x0 - x, 0, x - b.x1);
          const mz = Math.max(b.z0 - z, 0, z - b.z1);
          const dist = Math.hypot(mx, mz);
          if (dist <= pad) {
            risk = Math.max(risk, b.state >= 4 ? 1.0 : 0.78);
          } else if (dist <= 8 + pad) {
            const falloff = 1 - (dist - pad) / 8;
            risk = Math.max(risk, falloff * (b.state >= 4 ? 0.72 : 0.48));
          }
        }
      }
    }
    return risk;
  }

  function hasSources() {
    return sources.size > 0;
  }

  function hasActiveHazards() {
    if (sources.size > 0) return true;
    const L = sim.ledger;
    if (!L) return false;
    if (L.impacts?.length || L.craters?.length || L.fires?.length || L.zones?.length ||
        L.debris?.length || L.wrecks?.length || L.trees?.size || L.props?.size || L.entities?.size) {
      return true;
    }
    if (sim.quake?.main) return true;
    return false;
  }

  function registerFieldSource(id, fn, meta = null) {
    if (!id || typeof fn !== 'function') {
      throw new TypeError('registerFieldSource(id, fn) requires a non-empty id and function');
    }
    const key = String(id);
    sources.set(key, { id: key, fn, meta });
    onSourceChanged?.(key, true);
    return () => unregisterFieldSource(key);
  }

  function unregisterFieldSource(id) {
    const key = String(id);
    const removed = sources.delete(key);
    if (removed) onSourceChanged?.(key, false);
    return removed;
  }

  function outageAt(x, z) {
    let strength = 0;
    const zones = sim.ledger?.zones;
    if (zones?.length) {
      for (let i = zones.length - 1; i >= 0; i--) {
        const zObj = zones[i];
        if (!zObj.outage || sim.time >= zObj.until) continue;
        const r = Math.min(sim.wave ? sim.wave(zObj.event) : zObj.radius, zObj.radius);
        const d = Math.hypot(x - zObj.event.x, z - zObj.event.z);
        if (d <= r) {
          strength = Math.max(strength, Math.min(1, (zObj.until - sim.time) / 6));
        }
      }
    }
    if (sources.size) {
      for (const src of sources.values()) {
        resetSample(acc);
        const res = src.fn(x, 0, z, sim.time, acc);
        const v = res && typeof res === 'object' ? (res.outage ?? acc.outage) : acc.outage;
        if (v > strength) strength = clamp01(v);
      }
    }
    return strength;
  }

  // Fast check for sim.blocked(): fires + custom field sources (never recurses into sim.blocked).
  function fieldBlockedAt(x, z, pad = 0, y = 0) {
    const fires = sim.ledger?.fires;
    if (fires?.length) {
      for (let i = 0; i < fires.length; i++) {
        const f = fires[i];
        const coreR = Math.max(1.5, f.radius || 3) * 1.15 + 1.0 + pad;
        if (Math.abs(x - f.x) > coreR || Math.abs(z - f.z) > coreR) continue;
        const dx = x - f.x, dz = z - f.z;
        if (dx * dx + dz * dz <= coreR * coreR) return true;
      }
    }
    if (sources.size) {
      for (const src of sources.values()) {
        resetSample(acc);
        const res = src.fn(x, y, z, sim.time, acc);
        const data = res && typeof res === 'object' ? res : acc;
        if (data.blocked) return true;
        const wd = data.waterDepth ?? acc.waterDepth ?? 0;
        const wv = Math.hypot(data.waterVx ?? acc.waterVx ?? 0, data.waterVz ?? acc.waterVz ?? 0);
        const fh = data.fireHeat ?? acc.fireHeat ?? 0;
        const tx = data.toxicLevel ?? acc.toxicLevel ?? 0;
        if (wd >= HAZARD_THRESHOLDS.waterBlock || wv >= HAZARD_THRESHOLDS.waterFlowBlock ||
            fh >= HAZARD_THRESHOLDS.fireBlock || tx >= HAZARD_THRESHOLDS.toxicBlock) {
          return true;
        }
      }
    }
    return false;
  }

  function sampleHazard(x, y = 0, z = 0, out = null) {
    const res = resetSample(out ?? createHazardSample());
    let dominantScore = 0;
    const setDominant = (score, evId, sx, sz) => {
      if (score > dominantScore) {
        dominantScore = score;
        res.eventId = evId;
        res.sourceX = sx;
        res.sourceZ = sz;
      }
    };

    // 1. Live blast wave & trailing wind (Meteor + Nuclear extending cleanly to e.outer)
    if (sim.field) {
      sim.field(x, z, blast);
      if (blast.p > 0) {
        res.overpressure = blast.p;
        const ev = blast.source;
        const evId = ev ? (ev.id != null ? `impact:${ev.id}` : 'impact') : 'impact';
        setDominant(clamp01(blast.p / 0.45), evId, ev?.x ?? NaN, ev?.z ?? NaN);
      }
      if (blast.wind > 0) {
        res.windX += blast.wx;
        res.windZ += blast.wz;
      }
    }

    // 2. Impact thermal radiation & post-passage nuclear/meteor outer envelope
    const impacts = sim.ledger?.impacts;
    if (impacts?.length) {
      for (let i = 0; i < impacts.length; i++) {
        const e = impacts[i];
        const span = eventSpanOf(e);
        const dx = x - e.x, dz = z - e.z;
        if (Math.abs(dx) > span && Math.abs(dz) > span) continue;
        const d = Math.hypot(dx, dz);
        const age = sim.time - (e.time ?? 0);
        if (age < 0) continue;

        // Peak pressure still felt if wave already passed within recent hazard window (e.g. nuclear outer annulus)
        if (e.nuclear && d < span && sim.wave && sim.wave(e) >= d && sim.pressure) {
          const arrivalAge = age - (sim.arrival ? sim.arrival(e, d) : 0);
          if (arrivalAge >= 0 && arrivalAge < 4) {
            const tailP = sim.pressure(e, x, z) * Math.exp(-arrivalAge * 1.1);
            if (tailP > res.overpressure) {
              res.overpressure = tailP;
              setDominant(clamp01(tailP / 0.45), e.id != null ? `impact:${e.id}` : 'nuclear', e.x, e.z);
            }
          }
        }

        // Thermal radiation flash & fireball/crater residual heat
        if (!e.water && !e.secondary) {
          const thermR = e.nuclear ? e.reach * 1.36 : meteorThermalRadius(e);
          if (d < thermR) {
            const tau = e.nuclear ? (e.regional ? 14 : 9) : 6;
            let flux = ((1 - d / thermR) ** 1.5) * Math.exp(-age / tau) * (e.nuclear ? 1.2 : 0.85);
            if (e.crater > 0 && d < e.crater * 1.2 && age < 45) {
              flux = Math.max(flux, (1 - d / (e.crater * 1.2)) * Math.exp(-age / 30));
            }
            if (flux > res.thermalFlux) {
              res.thermalFlux = flux;
              setDominant(clamp01(flux), e.id != null ? `impact:${e.id}` : 'thermal', e.x, e.z);
            }
          }
        }
      }
    }

    // 3. Nuclear fallout / contamination & grid blackout zones
    const zones = sim.ledger?.zones;
    if (zones?.length) {
      for (let i = 0; i < zones.length; i++) {
        const zObj = zones[i];
        if (sim.time >= zObj.until) continue;
        const d = Math.hypot(x - zObj.event.x, z - zObj.event.z);
        const rNow = Math.min(zObj.radius, sim.wave ? sim.wave(zObj.event) : zObj.radius);
        if (d > rNow) continue;
        const lifeFade = Math.min(1, (zObj.until - sim.time) / 10);
        if (!zObj.quake) {
          const tox = Math.max(0.35, 1 - 0.65 * (d / Math.max(1, zObj.radius))) * lifeFade;
          if (tox > res.toxicLevel) {
            res.toxicLevel = tox;
            setDominant(clamp01(tox), zObj.event?.id != null ? `fallout:${zObj.event.id}` : 'fallout', zObj.event.x, zObj.event.z);
          }
        }
        if (zObj.outage) {
          res.outage = Math.max(res.outage, Math.min(1, (zObj.until - sim.time) / 6));
        }
      }
    }

    // 4. Earthquake PGA / MMI & surface rifts
    if (sim.quake) {
      const mmiNow = sim.quake.shakingAt?.(x, z) ?? 0;
      if (mmiNow > 0) {
        res.mmi = Math.max(res.mmi, mmiNow);
        const pga = sim.quake.pgaAt?.(x, z) ?? pgaFromMmi(mmiNow);
        res.groundPga = Math.max(res.groundPga, pga);
        const qScore = mmiNow >= 5.0 ? clamp01((mmiNow - 4.5) / 4.5) : clamp01(pga / 0.6);
        const qSeed = sim.quake.main?.q?.seed ?? 0;
        const qSrc = sim.quake.main?.current ?? sim.quake.main?.q?.hypo;
        setDominant(qScore, `quake:${qSeed}`, qSrc?.x ?? NaN, qSrc?.z ?? NaN);
      }
      if (sim.quake.blocked?.(x, z, 0.35)) {
        res.blocked = true;
        res.collapseRisk = Math.max(res.collapseRisk, 0.92);
        const qSeed = sim.quake.main?.q?.seed ?? 0;
        setDominant(0.92, `rift:${qSeed}`, NaN, NaN);
      } else if (sim.quake.blocked?.(x, z, 3.5)) {
        res.collapseRisk = Math.max(res.collapseRisk, 0.5);
      }
    }

    // 5. Active fires (sim.ledger.fires)
    const fires = sim.ledger?.fires;
    if (fires?.length) {
      for (let i = 0; i < fires.length; i++) {
        const f = fires[i];
        const r = Math.max(1.5, f.radius || 3);
        const heatR = r * 3.2 + 4;
        if (Math.abs(x - f.x) > heatR || Math.abs(z - f.z) > heatR) continue;
        const d = Math.hypot(x - f.x, z - f.z);
        if (d >= heatR) continue;
        const heat = (1 - d / heatR) * (f.intensity ?? 1);
        if (heat > res.fireHeat) {
          res.fireHeat = heat;
          setDominant(clamp01(heat), 'fire', f.x, f.z);
        }
        if (d <= r * 1.15 + 1.0) res.blocked = true;
      }
    }

    // 6. Craters, rubble, fallen trees, wrecks, and collapsed buildings
    if (sim.terrain?.blocked?.(x, z, 0.35)) {
      res.blocked = true;
      res.collapseRisk = Math.max(res.collapseRisk, 0.95);
      setDominant(0.95, 'crater', NaN, NaN);
    }
    if (sim.rubbleBlocked?.(x, y, z, 0.35)) {
      res.blocked = true;
      res.collapseRisk = Math.max(res.collapseRisk, 0.45);
    }
    if (sim.vehicleWrecks?.blocked?.(x, y, z, 0.35)) {
      res.blocked = true;
    }
    const cRisk = collapsedRiskAt(x, z, 0.5);
    if (cRisk > res.collapseRisk) {
      res.collapseRisk = cRisk;
      if (cRisk >= 0.78) res.blocked = true;
      setDominant(cRisk, 'collapse', NaN, NaN);
    }

    // 7. Custom registered disaster-agnostic field sources (flood, tsunami, ash, vortex, etc.)
    if (sources.size) {
      for (const src of sources.values()) {
        resetSample(acc);
        const ret = src.fn(x, y, z, sim.time, acc);
        const d = ret && typeof ret === 'object' ? ret : acc;
        const ovp = d.overpressure ?? acc.overpressure ?? 0;
        const wx = d.windX ?? acc.windX ?? 0;
        const wz = d.windZ ?? acc.windZ ?? 0;
        const thf = d.thermalFlux ?? acc.thermalFlux ?? 0;
        const fht = d.fireHeat ?? acc.fireHeat ?? 0;
        const pga = d.groundPga ?? acc.groundPga ?? 0;
        const mmi = d.mmi ?? acc.mmi ?? 0;
        const wd = d.waterDepth ?? acc.waterDepth ?? 0;
        const wvx = d.waterVx ?? acc.waterVx ?? 0;
        const wvz = d.waterVz ?? acc.waterVz ?? 0;
        const tox = d.toxicLevel ?? acc.toxicLevel ?? 0;
        const col = d.collapseRisk ?? acc.collapseRisk ?? 0;
        const outg = d.outage ?? acc.outage ?? 0;
        const blk = !!(d.blocked ?? acc.blocked);
        const sevIn = d.severity ?? acc.severity ?? 0;

        if (ovp > res.overpressure) res.overpressure = ovp;
        res.windX += wx;
        res.windZ += wz;
        if (thf > res.thermalFlux) res.thermalFlux = thf;
        if (fht > res.fireHeat) res.fireHeat = fht;
        if (pga > res.groundPga) res.groundPga = pga;
        if (mmi > res.mmi) res.mmi = mmi;
        if (wd > res.waterDepth) res.waterDepth = wd;
        res.waterVx += wvx;
        res.waterVz += wvz;
        if (tox > res.toxicLevel) res.toxicLevel = tox;
        if (col > res.collapseRisk) res.collapseRisk = col;
        if (outg > res.outage) res.outage = outg;
        if (blk) res.blocked = true;

        const srcSev = Math.max(
          sevIn,
          clamp01(ovp / 0.45),
          clamp01(Math.max(thf, fht)),
          mmi >= 5.0 ? clamp01((mmi - 4.5) / 4.5) : clamp01(pga / 0.6),
          clamp01(wd / 1.0 + Math.hypot(wvx, wvz) / 3.5),
          clamp01(tox),
          clamp01(col),
          blk ? 0.55 : 0
        );
        if (srcSev > 0) {
          res.severity = Math.max(res.severity, srcSev);
          const evId = d.eventId ?? acc.eventId ?? src.id;
          const sx = Number.isFinite(d.sourceX) ? d.sourceX : acc.sourceX;
          const sz = Number.isFinite(d.sourceZ) ? d.sourceZ : acc.sourceZ;
          setDominant(srcSev, evId, sx, sz);
        }
      }
    }

    // Derive physical blocking and unified 0..1 severity
    const wSpeed = Math.hypot(res.waterVx, res.waterVz);
    if (res.waterDepth >= HAZARD_THRESHOLDS.waterBlock ||
        wSpeed >= HAZARD_THRESHOLDS.waterFlowBlock ||
        res.fireHeat >= HAZARD_THRESHOLDS.fireBlock ||
        res.toxicLevel >= HAZARD_THRESHOLDS.toxicBlock) {
      res.blocked = true;
    }

    const sBlast = clamp01(res.overpressure / 0.45);
    const sTherm = clamp01(Math.max(res.thermalFlux, res.fireHeat));
    const sQuake = res.mmi >= 5.0 ? clamp01((res.mmi - 4.5) / 4.5) : clamp01(res.groundPga / 0.6);
    const sWater = clamp01(res.waterDepth / 1.0 + wSpeed / 3.5);
    const sToxic = clamp01(res.toxicLevel);
    const sCol = clamp01(res.collapseRisk);
    res.severity = clamp01(Math.max(res.severity, sBlast, sTherm, sQuake, sWater, sToxic, sCol, res.blocked ? 0.5 : 0));

    return res;
  }

  // Checks if (x, z) lies inside a ruined or hazardous aftermath zone (crater,
  // rift, active fire, contamination, collapsed building, rubble/fallen tree,
  // wreck, or active custom hazard source). Zero-alloc when `out` is provided.
  function queryDestroyedZone(x, z, pad = 0, out = null) {
    if (!hasActiveHazards()) return null;
    const fill = (reason, severity) => {
      if (out) {
        out.reason = reason;
        out.severity = severity;
        out.x = x;
        out.z = z;
        return out;
      }
      return { reason, severity, x, z };
    };
    if (sim.terrain?.blocked?.(x, z, pad)) return fill('crater', 1);
    if (sim.quake?.blocked?.(x, z, pad)) return fill('rift', 1);
    const fires = sim.ledger?.fires;
    if (fires?.length) {
      for (let i = 0; i < fires.length; i++) {
        const f = fires[i];
        const fireR = Math.max(1.5, f.radius || 3) * 2.2 + 3 + pad;
        if (Math.abs(x - f.x) > fireR || Math.abs(z - f.z) > fireR) continue;
        const d = Math.hypot(x - f.x, z - f.z);
        if (d <= fireR) return fill('fire', clamp01((1 - d / fireR) * (f.intensity ?? 1)));
      }
    }
    if (sim.contaminated?.(x, z)) return fill('contaminated', 0.85);
    const cRisk = collapsedRiskAt(x, z, pad);
    if (cRisk >= 0.78) return fill('collapsed', cRisk);
    if (sim.rubbleBlocked?.(x, 0, z, pad)) return fill('rubble', 0.6);
    if (sim.vehicleWrecks?.blocked?.(x, 0, z, pad)) return fill('wreck', 0.55);
    if (sources.size) {
      sampleHazard(x, 0, z, probe);
      if (probe.blocked || probe.severity >= HAZARD_THRESHOLDS.severityDanger) {
        const reason = probe.waterDepth >= HAZARD_THRESHOLDS.waterDanger ? 'flood'
          : probe.toxicLevel >= HAZARD_THRESHOLDS.toxicDanger ? 'contaminated'
          : probe.fireHeat >= HAZARD_THRESHOLDS.fireDanger ? 'fire'
          : 'hazard';
        return fill(reason, probe.severity);
      }
    }
    return null;
  }

  // Citywide scalar severity (0..1) for WorldContext.disasterSeverity.
  function citySeverity() {
    if (!hasActiveHazards()) return 0;
    let sev = 0;
    const L = sim.ledger;
    if (sim.quake?.main) {
      sev = Math.max(sev, sim.quake.main.shaking ? 0.95 : 0.45);
    }
    if (L?.impacts?.length) {
      for (let i = L.impacts.length - 1; i >= 0; i--) {
        const e = L.impacts[i];
        const age = Math.max(0, sim.time - (e.time ?? 0));
        const activeDur = e.nuclear ? (e.lifetime ?? 180) : 90;
        if (age < activeDur) {
          sev = Math.max(sev, e.nuclear ? 1.0 : clamp01(0.55 + 0.45 * (1 - age / activeDur)));
        } else {
          sev = Math.max(sev, 0.35);
        }
      }
    }
    if (L?.fires?.length) sev = Math.max(sev, clamp01(0.35 + L.fires.length * 0.02));
    if (L?.craters?.length) sev = Math.max(sev, 0.45);
    if (L?.zones?.some(z => sim.time < z.until)) sev = Math.max(sev, 0.75);
    if (sources.size) {
      for (const src of sources.values()) {
        if (typeof src.meta?.severity === 'function') {
          sev = Math.max(sev, clamp01(src.meta.severity(sim.time)));
        } else if (typeof src.meta?.severity === 'number') {
          sev = Math.max(sev, clamp01(src.meta.severity));
        } else {
          sev = Math.max(sev, 0.65);
        }
      }
    }
    return clamp01(sev);
  }

  function reset() {
    sources.clear();
    clearCollapsedGrid();
  }

  return {
    sampleHazard,
    registerFieldSource,
    unregisterFieldSource,
    hasSources,
    hasActiveHazards,
    outageAt,
    fieldBlockedAt,
    queryDestroyedZone,
    citySeverity,
    onBuildingDamaged: record => indexCollapsedRecord(record),
    setSourceListener(fn) { onSourceChanged = fn; },
    listSources: () => [...sources.keys()],
    reset,
  };
}
