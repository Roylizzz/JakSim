/**
 * Single Authoritative Urban WorldContext & Legacy CITY_SCHED Compatibility Bridge (JakSim).
 *
 * Retires the 3 divergent time/weather/schedule clocks (`CITY_SCHED`, `_trWCtx`, `_wCtx`)
 * into ONE immutable-per-frame urban state snapshot updated once at the start of `frame-loop.js`
 * and shared read-only across traffic, junction control, pedestrians, transit, and disasters.
 *
 * Pure ES module (zero Three.js dependency, zero Math.random(), zero hot-loop allocations).
 */

import { clamp, smoothstep, evaluateWorldContext } from './unified-agent-kernel.js';

export const DAY_MODE_WORK   = 'work';
export const DAY_MODE_FRIDAY = 'friday';
export const DAY_MODE_CFD    = 'cfd';

export const EVENT_MODE_NONE          = 'none';
export const EVENT_MODE_RAMADAN       = 'ramadan';
export const EVENT_MODE_LEBARAN       = 'lebaran';
export const EVENT_MODE_GBK_MATCH     = 'gbk_match';
export const EVENT_MODE_GBK_CONCERT   = 'gbk_concert';
export const EVENT_MODE_SAT_NIGHTLIFE = 'sat_nightlife';

export function normalizeEventMode(raw) {
  if (!raw || raw === 0 || raw === 'none' || raw === 'normal') return EVENT_MODE_NONE;
  if (raw === 1 || raw === 'ramadan' || raw === 'puasa') return EVENT_MODE_RAMADAN;
  if (raw === 2 || raw === 'lebaran' || raw === 'eid' || raw === 'idulfitri') return EVENT_MODE_LEBARAN;
  if (raw === 3 || raw === 'gbk_match' || raw === 'gbk' || raw === 'match') return EVENT_MODE_GBK_MATCH;
  if (raw === 4 || raw === 'gbk_concert' || raw === 'concert') return EVENT_MODE_GBK_CONCERT;
  if (raw === 5 || raw === 'sat_nightlife' || raw === 'nightlife' || raw === 'satnight') return EVENT_MODE_SAT_NIGHTLIFE;
  return EVENT_MODE_NONE;
}

/**
 * Normalize numeric (`0 | 1 | 2`) or string (`'work' | 'friday' | 'jumat' | 'cfd' | 'weekend'`)
 * day modes into canonical `'work' | 'friday' | 'cfd'`.
 */
export function normalizeDayMode(raw) {
  if (raw === 2 || raw === 'cfd' || raw === 'weekend' || raw === 'sunday') return DAY_MODE_CFD;
  if (raw === 1 || raw === 'friday' || raw === 'jumat') return DAY_MODE_FRIDAY;
  return DAY_MODE_WORK;
}

export function dayModeToCode(mode) {
  const norm = normalizeDayMode(mode);
  if (norm === DAY_MODE_CFD) return 2;
  if (norm === DAY_MODE_FRIDAY) return 1;
  return 0;
}

/**
 * Reset a hazard-sample scratch object in place (zero GC) matching the Pillar 6
 * `src/disaster/hazard-field.js` contract.
 */
export function resetHazardSample(out, windX = 0, windZ = 0) {
  out.overpressure = 0;
  out.windX = windX;
  out.windZ = windZ;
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

/**
 * Single authoritative urban context updated once per simulation frame.
 * All scalar properties are updated in place (zero per-frame allocations) and remain
 * coherent across every simulation consumer during the frame.
 */
export class WorldContext {
  constructor(initial = null) {
    /* Clock & Calendar */
    this.hour = 9.0;
    this.dayMode = DAY_MODE_WORK;
    this.dayModeCode = 0;
    this.eventMode = EVENT_MODE_NONE;
    this.isWeekend = false;
    this.isFriday = false;
    this.simTimeSec = 0;
    this.dt = 0;
    this.frame = 0;
    this.scrubBurst = 0;
    this._lastHour = -1;

    /* Diurnal & Cultural Curves (0..1) */
    this.morningCommute = 0;
    this.eveningRush = 0;
    this.pulangKerja = 0;
    this.rush = 0;
    this.middayCommercial = 0;
    this.workK = 0;
    this.lunchK = 0;
    this.retailK = 0;
    this.nightlifeK = 0;
    this.schoolWindow = 0;
    this.schoolMorning = 0;
    this.jumatWindow = 0;
    this.jumatK = 0;
    this.cfdActive = 0;
    this.cfdK = 0;
    this.gbkJogK = 0;
    this.nightLeisure = 0;
    this.nightPKL = 0;
    this.lateNight = 0;
    this.transitServiceK = 0.5;
    this.ojolK = 0.5;
    /* Jakarta Calendar Event Curves (orthogonal to dayMode, 0..1) */
    this.ramadanK = 0;
    this.sahurK = 0;
    this.ngabuburitK = 0;
    this.iftarK = 0;
    this.tarawihK = 0;
    this.lebaranK = 0;
    this.eidPrayerK = 0;
    this.gbkEventK = 0;
    this.gbkIngressK = 0;
    this.gbkEgressK = 0;
    this.satNightK = 0;

    /* Weather & Atmosphere */
    this.rainIntensity = 0;
    this.rain = 0;
    this.stormIntensity = 0;
    this.windX = 0;
    this.windZ = 0;
    this.windSpeed = 0;

    /* Traffic & Infrastructure */
    this.jamK = 0.35;
    this.trafficEventStress = 0;
    this.outageZones = [];

    /* Disasters & Universal Hazard Field */
    this.disasterSeverity = 0;
    this.disaster = 0;
    this.activeDisasterCount = 0;

    /* Bound Delegates (zero-allocation runtime wiring) */
    this._boundHazardField = null;
    this._hazardSampler = null;
    this._outageSampler = null;
    this._evalScratch = {};
    this._hazardScratch = resetHazardSample({});
    this._frozenSnapshot = null;

    if (initial) this.update(initial);
    else this.update({ hour: 9.0, dayMode: DAY_MODE_WORK });
  }

  /**
   * Bind the authoritative disaster-agnostic hazard field sampler (`sim.hazardField.sampleHazard`).
   */
  setHazardSampler(fn) {
    this._boundHazardField = null;
    this._hazardSampler = typeof fn === 'function' ? fn : null;
    return this;
  }

  /**
   * Bind an optional grid-blackout query delegate (`sim.outageAt`).
   */
  setOutageSampler(fn) {
    this._outageSampler = typeof fn === 'function' ? fn : null;
    return this;
  }

  /**
   * Replace active power-outage zones in place without reallocating the backing array.
   */
  setOutageZones(zones) {
    this.outageZones.length = 0;
    if (Array.isArray(zones)) {
      for (let i = 0; i < zones.length; i++) {
        const z = zones[i];
        if (!z || !Number.isFinite(z.x) || !Number.isFinite(z.z)) continue;
        this.outageZones.push(z);
      }
    }
    this._frozenSnapshot = null;
    return this;
  }

  addOutageZone(zone) {
    if (!zone || !Number.isFinite(zone.x) || !Number.isFinite(zone.z)) return false;
    for (let i = 0; i < this.outageZones.length; i++) {
      if (zone.id !== undefined && this.outageZones[i].id === zone.id) {
        this.outageZones[i] = zone;
        this._frozenSnapshot = null;
        return true;
      }
    }
    this.outageZones.push(zone);
    this._frozenSnapshot = null;
    return true;
  }

  clearOutageZones() {
    this.outageZones.length = 0;
    this._frozenSnapshot = null;
    return this;
  }

  /**
   * Authoritative blackout intensity (`0..1`) query for junction APILL controllers,
   * KRL/MRT/LRT traction, and JPL crossings.
   */
  outageAt(x, z) {
    let level = 0;
    if (this._outageSampler) {
      const s = this._outageSampler(x, z);
      if (typeof s === 'number' && Number.isFinite(s)) level = Math.max(level, clamp(s, 0, 1));
      else if (s) level = 1;
    }
    const zones = this.outageZones;
    for (let i = 0; i < zones.length; i++) {
      const zn = zones[i];
      const r = zn.radius ?? zn.r ?? 0;
      if (r <= 0) continue;
      const dx = x - zn.x, dz = z - zn.z;
      if (dx * dx + dz * dz <= r * r) {
        level = Math.max(level, clamp(zn.severity ?? 1, 0, 1));
      }
    }
    return level;
  }

  /**
   * Boolean blackout convenience query (`outageAt(x, z) > 0.05`).
   */
  isOutageAt(x, z) {
    return this.outageAt(x, z) > 0.05;
  }

  /**
   * Authoritative per-point disaster-agnostic hazard query delegate.
   * Writes into caller-supplied `out` (zero GC) or internal scratch buffer if omitted.
   */
  sampleHazard(x, y, z, out = null) {
    const target = out || this._hazardScratch;
    resetHazardSample(target, this.windX, this.windZ);
    if (this._hazardSampler) {
      const res = this._hazardSampler(x, y, z, target);
      if (res && res !== target) {
        target.overpressure = res.overpressure || 0;
        target.windX = Number.isFinite(res.windX) ? res.windX : this.windX;
        target.windZ = Number.isFinite(res.windZ) ? res.windZ : this.windZ;
        target.thermalFlux = res.thermalFlux || 0;
        target.fireHeat = res.fireHeat || 0;
        target.groundPga = res.groundPga || 0;
        target.mmi = res.mmi || 0;
        target.waterDepth = res.waterDepth || 0;
        target.waterVx = res.waterVx || 0;
        target.waterVz = res.waterVz || 0;
        target.toxicLevel = res.toxicLevel || 0;
        target.collapseRisk = res.collapseRisk || 0;
        target.outage = res.outage || 0;
        target.blocked = !!res.blocked;
        target.severity = clamp(res.severity || 0, 0, 1);
        target.eventId = res.eventId ?? null;
        target.sourceX = Number.isFinite(res.sourceX) ? res.sourceX : NaN;
        target.sourceZ = Number.isFinite(res.sourceZ) ? res.sourceZ : NaN;
      }
      return target;
    }
    /* No active disaster sampler: expose severe storm ambient severity only above extreme threshold */
    if (this.disasterSeverity > 0) {
      target.severity = this.disasterSeverity;
    }
    return target;
  }

  /**
   * Authoritative once-per-frame update called at the top of `frame-loop.js`.
   * Zero heap allocations in steady state.
   */
  update(params = {}) {
    const dt = Number.isFinite(params.dt) ? Math.max(0, params.dt) : 0;
    const rawHour = Number.isFinite(params.hour) ? params.hour : this.hour;
    const h = ((rawHour % 24) + 24) % 24;

    if (params.dayMode !== undefined) {
      this.dayMode = normalizeDayMode(params.dayMode);
    }
    if (params.eventMode !== undefined) {
      this.eventMode = normalizeEventMode(params.eventMode);
    }
    const dayMode = this.dayMode;
    const eventMode = this.eventMode;
    this.dayModeCode = dayModeToCode(dayMode);
    this.isWeekend = dayMode === DAY_MODE_CFD;
    this.isFriday = dayMode === DAY_MODE_FRIDAY;

    /* Detect user time-slider scrub while decaying active burst smoothly */
    if (this._lastHour >= 0) {
      let dh = Math.abs(h - this._lastHour);
      if (dh > 12) dh = 24 - dh;
      if (dh > 0.25) this.scrubBurst = Math.max(this.scrubBurst, 2.8);
    }
    if (Number.isFinite(params.scrubBurst)) {
      this.scrubBurst = Math.max(this.scrubBurst, params.scrubBurst);
    } else if (dt > 0 && this.scrubBurst > 0) {
      this.scrubBurst = Math.max(0, this.scrubBurst - dt);
    }
    this._lastHour = h;

    const rain = clamp(
      Number.isFinite(params.rainIntensity) ? params.rainIntensity
        : (Number.isFinite(params.rain) ? params.rain : this.rainIntensity),
      0,
      1,
    );
    const storm = clamp(
      Number.isFinite(params.stormIntensity) ? params.stormIntensity
        : (Number.isFinite(params.storm) ? params.storm : this.stormIntensity),
      0,
      1,
    );
    const windX = Number.isFinite(params.windX) ? params.windX : this.windX;
    const windZ = Number.isFinite(params.windZ) ? params.windZ : this.windZ;
    const trafficEventStress = clamp(
      Number.isFinite(params.trafficEventStress) ? params.trafficEventStress : this.trafficEventStress,
      0,
      1,
    );

    if (params.hazardField && typeof params.hazardField.sampleHazard === 'function') {
      if (this._boundHazardField !== params.hazardField) {
        this._boundHazardField = params.hazardField;
        this._hazardSampler = params.hazardField.sampleHazard.bind(params.hazardField);
      }
    } else if (typeof params.sampleHazard === 'function') {
      this._boundHazardField = null;
      this._hazardSampler = params.sampleHazard;
    }
    if (typeof params.outageAt === 'function') {
      this._outageSampler = params.outageAt;
    }
    if (Array.isArray(params.outageZones)) {
      this.setOutageZones(params.outageZones);
    }

    const explicitDisaster = Number.isFinite(params.disasterSeverity)
      ? params.disasterSeverity
      : (Number.isFinite(params.disaster) ? params.disaster : 0);
    const stormDis = storm > 0.85 ? ((storm - 0.85) / 0.15) * 0.72 : 0;
    const disasterSeverity = clamp(Math.max(explicitDisaster, stormDis), 0, 1);

    /* Evaluate unified diurnal curves via single-source kernel formula */
    const base = evaluateWorldContext(h, dayMode, rain, 0, this._evalScratch, disasterSeverity);

    const dayBase = smoothstep(h, 5.4, 6.8) * (1 - smoothstep(h, 21.8, 23.8)) * (1 - base.cfdK * 0.65);
    const computedJam = clamp(
      dayBase * 0.28
        + Math.max(base.morningCommute * 0.74, base.eveningRush * 0.84)
        + rain * 0.14
        + trafficEventStress * 0.32,
      0.04,
      1.0,
    );
    const jamK = Number.isFinite(params.jamK)
      ? clamp(Math.max(params.jamK, trafficEventStress * 0.35), 0.04, 1.0)
      : computedJam;

    const pulangKerja = this.isWeekend
      ? 0
      : clamp(smoothstep(h, 16.55, 17.05) * (1 - smoothstep(h, 19.25, 20.25)), 0, 1);
    const schoolWindow = this.isWeekend
      ? 0
      : clamp(smoothstep(h, 5.9, 6.7) * (1 - smoothstep(h, 14.5, 16.0)) * (1 - disasterSeverity * 0.9), 0, 1);
    const nightPKL = clamp(
      Math.max(smoothstep(h, 17.2, 18.4), 1 - smoothstep(h, 0.4, 2.2)) * (1 - disasterSeverity * 0.85),
      0,
      1,
    );
    const ojolK = clamp(
      (0.18 + dayBase * 0.48 + base.rush * 0.46 + nightPKL * 0.24 - base.lateNight * 0.25) * (1 - disasterSeverity * 0.7),
      0.12,
      1.0,
    );

    /* Orthogonal Jakarta Calendar Event Curves (Ramadan, Lebaran, GBK Match/Concert, Sat Nightlife) */
    const disCalm = 1 - disasterSeverity * 0.85;
    const isRamadan = eventMode === EVENT_MODE_RAMADAN;
    const isLebaran = eventMode === EVENT_MODE_LEBARAN;
    const isGbk = eventMode === EVENT_MODE_GBK_MATCH || eventMode === EVENT_MODE_GBK_CONCERT;
    const isSatNight = eventMode === EVENT_MODE_SAT_NIGHTLIFE;

    const ramadanK = isRamadan ? 1 : 0;
    const sahurK = isRamadan ? smoothstep(h, 2.4, 3.1) * (1 - smoothstep(h, 4.35, 5.0)) * disCalm : 0;
    const ngabuburitK = isRamadan ? smoothstep(h, 15.6, 16.5) * (1 - smoothstep(h, 17.85, 18.3)) * disCalm : 0;
    const iftarK = isRamadan ? smoothstep(h, 17.6, 18.05) * (1 - smoothstep(h, 19.25, 20.1)) * disCalm : 0;
    const tarawihK = isRamadan ? smoothstep(h, 19.0, 19.4) * (1 - smoothstep(h, 20.7, 21.4)) * disCalm : 0;
    const lebaranK = isLebaran ? 1 : 0;
    const eidPrayerK = isLebaran ? smoothstep(h, 5.7, 6.4) * (1 - smoothstep(h, 8.0, 8.8)) * disCalm : 0;
    const gbkIngressK = isGbk ? Math.max(
      smoothstep(h, 6.2, 7.6) * (1 - smoothstep(h, 9.4, 10.4)),
      smoothstep(h, 16.0, 17.4) * (1 - smoothstep(h, 19.1, 19.9))
    ) * disCalm : 0;
    const gbkEgressK = isGbk ? Math.max(
      smoothstep(h, 10.2, 11.0) * (1 - smoothstep(h, 12.0, 13.0)),
      smoothstep(h, 21.0, 21.6) * (1 - smoothstep(h, 22.8, 23.8))
    ) * disCalm : 0;
    const gbkEventK = isGbk ? clamp(Math.max(
      gbkIngressK,
      gbkEgressK,
      smoothstep(h, 7.2, 8.2) * (1 - smoothstep(h, 11.0, 12.2)) * 0.90 * disCalm,
      smoothstep(h, 17.5, 19.0) * (1 - smoothstep(h, 21.8, 23.0)) * 0.85 * disCalm
    ), 0, 1) : 0;
    const satNightK = isSatNight
      ? clamp(Math.max(smoothstep(h, 18.5, 20.2) * (1 - smoothstep(h, 23.6, 24.0)), (1 - smoothstep(h, 0.5, 2.8)) * 0.85) * disCalm, 0, 1)
      : 0;

    const workK = clamp((this.isWeekend ? 0.16 : 1.0) * (1 - lebaranK * 0.72) * smoothstep(h, 6.6, 9.0) * (1 - smoothstep(h, 17.5, 20.2)), 0, 1);
    const lunchK = clamp(smoothstep(h, 11.2, 11.9) * (1 - smoothstep(h, 13.6, 14.5)) * (1 - ramadanK * 0.45) * (1 - disasterSeverity * 0.8), 0, 1);
    const retailK = clamp(Math.max(base.middayCommercial, smoothstep(h, 10.0, 11.2) * (1 - smoothstep(h, 21.0, 22.4)) * 0.82, ngabuburitK * 0.95, iftarK * 1.0, satNightK * 0.95) * (1 - disasterSeverity * 0.85), 0, 1);
    const nightlifeK = clamp(Math.max(base.nightLeisure, satNightK * 1.0, gbkEgressK * 0.85, iftarK * 0.75) * (1 - disasterSeverity * 0.85), 0, 1);
    const effectiveJamK = clamp(jamK * (1 - lebaranK * 0.58) + ngabuburitK * 0.16 + gbkIngressK * 0.20 + gbkEgressK * 0.22 + satNightK * 0.12, 0.04, 1.0);
    const effectiveOjolK = clamp(ojolK + lunchK * 0.22 + iftarK * 0.35 + sahurK * 0.24 + rain * 0.20 + satNightK * 0.18, 0.12, 1.0);

    this.hour = h;
    this.dt = dt;
    this.simTimeSec = Number.isFinite(params.simTimeSec) ? params.simTimeSec : (this.simTimeSec + dt);
    this.frame = Number.isFinite(params.frame) ? params.frame : (this.frame + 1);

    this.morningCommute = base.morningCommute;
    this.eveningRush = base.eveningRush;
    this.pulangKerja = pulangKerja;
    this.rush = base.rush;
    this.middayCommercial = base.middayCommercial;
    this.workK = workK;
    this.lunchK = lunchK;
    this.retailK = retailK;
    this.nightlifeK = nightlifeK;
    this.schoolWindow = schoolWindow;
    this.schoolMorning = base.schoolMorning;
    this.jumatWindow = base.jumatK;
    this.jumatK = base.jumatK;
    this.cfdActive = base.cfdK;
    this.cfdK = base.cfdK;
    this.gbkJogK = base.gbkJogK;
    this.nightLeisure = Math.max(base.nightLeisure, satNightK);
    this.nightPKL = Math.max(nightPKL, ngabuburitK * 0.95, iftarK * 0.95, sahurK * 0.72, satNightK * 0.9);
    this.lateNight = base.lateNight;
    this.transitServiceK = base.transitServiceK;
    this.ojolK = effectiveOjolK;

    this.ramadanK = ramadanK;
    this.sahurK = sahurK;
    this.ngabuburitK = ngabuburitK;
    this.iftarK = iftarK;
    this.tarawihK = tarawihK;
    this.lebaranK = lebaranK;
    this.eidPrayerK = eidPrayerK;
    this.gbkEventK = gbkEventK;
    this.gbkIngressK = gbkIngressK;
    this.gbkEgressK = gbkEgressK;
    this.satNightK = satNightK;

    this.rainIntensity = rain;
    this.rain = rain;
    this.stormIntensity = storm;
    this.windX = windX;
    this.windZ = windZ;
    this.windSpeed = Math.hypot(windX, windZ);

    this.jamK = effectiveJamK;
    this.trafficEventStress = trafficEventStress;

    this.disasterSeverity = disasterSeverity;
    this.disaster = disasterSeverity;
    this.activeDisasterCount = Number.isFinite(params.activeDisasterCount)
      ? Math.max(0, params.activeDisasterCount | 0)
      : (disasterSeverity > 0.05 ? 1 : 0);

    this._frozenSnapshot = null;
    return this;
  }

  /** Alias for frame-loop readability */
  beginFrame(params) {
    return this.update(params);
  }

  /**
   * Returns a frozen immutable snapshot of the current frame state for inspection,
   * tests, or worker synchronization (cached per frame).
   */
  snapshot() {
    if (!this._frozenSnapshot) {
      this._frozenSnapshot = Object.freeze({
        hour: this.hour,
        dayMode: this.dayMode,
        dayModeCode: this.dayModeCode,
        eventMode: this.eventMode,
        isWeekend: this.isWeekend,
        isFriday: this.isFriday,
        simTimeSec: this.simTimeSec,
        dt: this.dt,
        frame: this.frame,
        scrubBurst: this.scrubBurst,
        morningCommute: this.morningCommute,
        eveningRush: this.eveningRush,
        pulangKerja: this.pulangKerja,
        rush: this.rush,
        middayCommercial: this.middayCommercial,
        workK: this.workK,
        lunchK: this.lunchK,
        retailK: this.retailK,
        nightlifeK: this.nightlifeK,
        ramadanK: this.ramadanK,
        sahurK: this.sahurK,
        ngabuburitK: this.ngabuburitK,
        iftarK: this.iftarK,
        tarawihK: this.tarawihK,
        lebaranK: this.lebaranK,
        eidPrayerK: this.eidPrayerK,
        gbkEventK: this.gbkEventK,
        gbkIngressK: this.gbkIngressK,
        gbkEgressK: this.gbkEgressK,
        satNightK: this.satNightK,
        schoolWindow: this.schoolWindow,
        schoolMorning: this.schoolMorning,
        jumatWindow: this.jumatWindow,
        jumatK: this.jumatK,
        cfdActive: this.cfdActive,
        cfdK: this.cfdK,
        gbkJogK: this.gbkJogK,
        nightLeisure: this.nightLeisure,
        nightPKL: this.nightPKL,
        lateNight: this.lateNight,
        transitServiceK: this.transitServiceK,
        ojolK: this.ojolK,
        rainIntensity: this.rainIntensity,
        rain: this.rain,
        stormIntensity: this.stormIntensity,
        windX: this.windX,
        windZ: this.windZ,
        windSpeed: this.windSpeed,
        jamK: this.jamK,
        trafficEventStress: this.trafficEventStress,
        outageZones: Object.freeze(this.outageZones.slice()),
        disasterSeverity: this.disasterSeverity,
        disaster: this.disaster,
        activeDisasterCount: this.activeDisasterCount,
      });
    }
    return this._frozenSnapshot;
  }

  syncToCitySched(citySched) {
    return syncCitySchedBridge(citySched, this);
  }
}

export function createWorldContext(initial = null) {
  return new WorldContext(initial);
}

/**
 * Project authoritative `WorldContext` values onto legacy `CITY_SCHED` so existing HUD,
 * audio, and traffic callers stay 100% compatible without maintaining diverging clocks.
 */
export function syncCitySchedBridge(citySched, wCtx) {
  if (!citySched || !wCtx) return citySched;
  citySched.dayMode = wCtx.dayModeCode;
  citySched.eventMode = wCtx.eventMode;
  citySched.rushAM = wCtx.morningCommute;
  citySched.rushPM = wCtx.eveningRush;
  citySched.pulangKerja = wCtx.pulangKerja;
  citySched.rush = wCtx.rush;
  citySched.midday = wCtx.middayCommercial;
  citySched.nightPKL = wCtx.nightPKL;
  citySched.lateNight = wCtx.lateNight;
  citySched.jumat = wCtx.jumatWindow;
  citySched.cfd = wCtx.cfdActive;
  citySched.jamK = wCtx.jamK;
  citySched.ojolK = wCtx.ojolK;
  citySched.scrubBurst = wCtx.scrubBurst;
  citySched.lastH = wCtx.hour;
  citySched.disaster = wCtx.disasterSeverity;
  return citySched;
}

/**
 * Bind legacy `CITY_SCHED.update(h)` directly to `WorldContext` so UI sliders and
 * dayMode buttons always drive the single authoritative clock instead of diverging.
 */
export function bindCitySchedBridge(citySched, wCtx) {
  if (!citySched || !wCtx) return citySched;
  citySched.update = function bridgedUpdate(h) {
    wCtx.update({
      hour: Number.isFinite(h) ? h : wCtx.hour,
      dayMode: this.dayMode,
      eventMode: this.eventMode,
      scrubBurst: this.scrubBurst > wCtx.scrubBurst ? this.scrubBurst : undefined,
    });
    return syncCitySchedBridge(this, wCtx);
  };
  return syncCitySchedBridge(citySched, wCtx);
}
