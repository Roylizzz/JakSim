import { createTripodEntity, DEATH_VARIANTS } from './tripod-rig.js';
import { createTripodVisual } from './tripod-mesh.js';
import { createEmergenceLightning } from './alien-emergence.js';
import { createSingularityProjectiles } from './alien-projectile.js';
import { createAlienVortex } from './alien-vortex.js';
import { dispatchFootContact, surfaceMaterial } from './alien-foot-contact.js';
import { ALIEN_PROFILES } from './alien-profiles.js';
import { ALIEN_TUNING } from './alien-tuning.js';
import { rng } from './random.js';
import { SPATIAL_REGIONS } from '../core/world-streamer.js';

const MAX_GRADE_RIFTS = 2;
const MAX_UNITS = 3;
const RECENT_CONTACTS = 6;

/**
 * Independent Alien Incursion encounter controller (sim.alien).
 * Owns unit lifecycles, routes every rig callback to the shared world responders
 * (terrain, structures, vegetation, props, mobility, debris, fluid, optics, acoustics,
 * hazard field / NPCs) and publishes GRADE singularity descriptors. Never touches the
 * meteor/nuclear impact path.
 */
export function createAlienIncursion(ctx, sim) {
  const scope = ctx.resources.createScope('disaster-alien');
  const vortex = createAlienVortex(ctx, sim, scope);
  const emergence = createEmergenceLightning(ctx, scope);
  const projectiles = ctx.scene ? createSingularityProjectiles(ctx, scope) : null;
  const units = [];
  let nextUnit = 1;
  const regionWaypoints = [
    { id: 'central_monas_thamrin', x: -39, z: -908 },
    { id: 'central_hi_menteng', x: -780, z: 1200 },
    { id: 'central_senayan', x: -2450, z: 3200 },
    ...SPATIAL_REGIONS.map(r => ({ id: r.id, x: r.cx, z: r.cz })),
  ];

  // Authoritative deformed terrain query so anchor feet sit flush inside footprints, pits & craters!
  const groundAt = (x, z) => sim.terrain?.heightAt?.(x, z) ?? ctx.getGroundY?.(x, z) ?? 0;

  function queryBuildings(x, z, r) {
    const out = [];
    if (!sim.query) return out;
    for (const b of sim.query(x, z, r)) {
      const rec = sim.ledger?.entities?.get(b.id);
      if (rec?.state >= 4) continue;
      out.push(b);
    }
    return out;
  }

  function scoreTarget(x, z, st) {
    let score = 0.25;
    const pref = st?.personality?.targetPref || 'towers';
    if (sim.query) {
      for (const b of sim.query(x, z, 60 + 0.12 * (st?.H || 200))) {
        const rec = sim.ledger?.entities?.get(b.id);
        if (rec?.state >= 3) continue;
        const area = Math.max(4, (b.x1 - b.x0) * (b.z1 - b.z0));
        const h = Math.max(3, b.y1 - b.y0);
        const towerK = pref === 'towers' ? 1.6 : pref === 'landmark' && b.rec?.hp ? 2.4 : 1;
        score += Math.min(10, (area * h) / 4500) * towerK;
      }
    }
    if (ctx.roadIntel?.isOnGroundCarriageway?.(x, z, 4)) score += pref === 'boulevard' ? 3.2 : 1.2;
    return score;
  }

  function unitById(id) {
    for (let i = 0; i < units.length; i++) if (units[i].id === id) return units[i];
    return null;
  }

  function registerUnitHazard(u) {
    u.unsubHazard = sim.hazardField?.registerFieldSource?.(`alien-unit:${u.id}`, (px, _py, pz, time, out) => {
      const st = u.rig.state;
      const H = st.H || u.spec.tripodHeight;
      if (st.dead) {
        const dP = Math.hypot(px - st.pelvis.x, pz - st.pelvis.z);
        const ip = st.deathImpactPos;
        const dH = ip ? Math.hypot(px - ip.x, pz - ip.z) : Infinity;
        const wR = Math.max(12, st.scaleK * 3.8);
        if (dP < wR || dH < wR) out.blocked = true;
        return out;
      }
      // Emergence site: violent ground failure and blocked access around the pit.
      const es = st.emergeSite;
      if (es && (st.phase === 'ATMOSPHERIC_ANOMALY' || st.phase === 'LIGHTNING' || st.phase === 'EMERGENCE' || st.phase === 'AWAKENING')) {
        const d = Math.hypot(px - es.x, pz - es.z);
        const R = es.R || H * 0.35;
        if (d < R * 3.2) {
          const k = 1 - d / (R * 3.2);
          out.severity = Math.max(out.severity, 0.35 + 0.6 * k);
          out.collapseRisk = Math.max(out.collapseRisk, k * 0.8);
          out.mmi = Math.max(out.mmi, 5 + 3.4 * k);
          if (d < R * 1.1) out.blocked = true;
        }
      }
      if (st.submerged) return out;
      // Presence: everyone within ~1.2 H of the body flees; under the body is lethal ground.
      const dB = Math.hypot(px - st.pelvis.x, pz - st.pelvis.z);
      const fearR = H * 1.25;
      if (dB < fearR) out.severity = Math.max(out.severity, 0.3 + 0.55 * (1 - dB / fearR));
      // Recent footfalls: decaying ground motion + local collapse risk + blocked pads.
      for (let i = 0; i < u.contacts.length; i++) {
        const c = u.contacts[i];
        const age = time - (c.simTime ?? c.time);
        if (age < 0 || age > 9) continue;
        const d = Math.hypot(px - c.x, pz - c.z);
        const span = c.padR * 9;
        if (d > span) continue;
        const k = (1 - d / span) * Math.exp(-age * 0.55) * (0.5 + 0.5 * c.loadK);
        out.groundPga = Math.max(out.groundPga, 0.9 * k);
        out.mmi = Math.max(out.mmi, 4.5 + 4.2 * k);
        out.collapseRisk = Math.max(out.collapseRisk, 0.7 * k);
        out.severity = Math.max(out.severity, 0.28 + 0.6 * k);
        if (d < c.padR * 1.1) out.blocked = true;
      }
      return out;
    }, { kind: 'alien-tripod', x: u.rig.state.pelvis?.x ?? 0, z: u.rig.state.pelvis?.z ?? 0 });
  }

  function makeHelpers(u) {
    const spec = u.spec;
    return {
      groundAt,
      queryBuildings,
      inside: (x, z) => (sim.inside ? sim.inside(x, z) : true),
      clampInside: (x, z, m = 0) => (sim.clampInside ? sim.clampInside(x, z, m) : { x, z }),
      regionWaypoints,
      isRiftVoid: vortex.isRiftVoid,
      waterAt: (x, z) => !!sim.terrain?.waterAt?.(x, z),
      scoreTarget,
      surfaceAt: (x, z) => surfaceMaterial(ctx, sim, x, z, null),
      peers: () => {
        u.peerBuf.length = 0;
        for (let i = 0; i < units.length; i++) if (units[i] !== u) u.peerBuf.push(units[i].rig.state);
        return u.peerBuf;
      },
      onPhase: (st, from, to) => {
        if (to === 'EMERGENCE') sim.acoustics?.alienEmergeStage?.('pressure', st.emergeSite.x, st.emergeSite.y, st.emergeSite.z, st.scaleK);
      },
      onAnomaly: (st, x, y, z, R) => {
        u.anomaly = { x, y, z, R, H: st.H || spec.tripodHeight, k: 0, born: sim.time, dur: spec.arrivalDur || 3.4 };
        sim.acoustics?.alienArrival?.(x, y, z, Math.min(1.4, st.scaleK / 6));
      },
      onLightningStrike: (st, bolt) => {
        bolt.scaleK = st.scaleK;
        bolt.H = st.H || spec.tripodHeight;
        bolt.simTime = sim.time;
        const imp = emergence.triggerStrike(bolt, groundAt);
        sim.terrain?.scorch?.({ x: bolt.x, y: bolt.y, z: bolt.z, R: (bolt.primary ? 9 : 4) * Math.sqrt(st.scaleK), seed: bolt.seed, delay: imp?.delay || 0, primary: !!bolt.primary });
        sim.acoustics?.alienLightning?.(bolt);
        sim.optics?.addTremor?.(imp || {
          x: bolt.x, y: bolt.y, z: bolt.z,
          amp: bolt.primary ? 0.0045 : 0.0020 * (bolt.intensity || 1),
          hz: bolt.primary ? 14 : 16, dur: bolt.primary ? 0.85 : 0.45,
          reach: 600 + st.H * 2.5,
          kind: 'tremble', delay: 0,
        });
      },
      onHeave: (st, x, z, R, amp) => {
        sim.terrain?.heave?.(`emerge:${u.id}`, x, z, R, amp);
        if (sim.time - u.lastHeaveTremor > 0.45 && amp > 0.05) {
          u.lastHeaveTremor = sim.time;
          sim.optics?.addTremor?.({
            x, y: groundAt(x, z), z,
            amp: 0.0022 + 0.0028 * Math.min(1, amp / (0.08 * st.H)),
            hz: 10.5, dur: 0.95, reach: 650 + st.H * 2.8, kind: 'tremble', delay: 0,
          });
        }
      },
      onFracture: (st, x, z, R, seed) => {
        const gy = groundAt(x, z);
        sim.terrain?.fracture?.({ id: `emerge:${u.id}`, x, z, R, seed, count: 6 + (seed % 3), len: R * (3.2 + (seed % 2)), openDur: 2.2 * Math.sqrt(st.scaleK / 5) });
        sim.lattice?.spawnLattice?.(u.id, x, gy, z, R, seed);
        if (ALIEN_TUNING.mpmEnabled > 0.5) sim.granular?.activateAt?.(x, gy, z, R * 1.15, 'emergence', st);
        sim.effects?.injectFluidBurst?.({
          x, y: gy + 1.5, z, vx: 0, vy: 3.5, vz: 0,
          r: Math.max(10, R * 0.34), fine: 1.35, coarse: 0.95, soot: 0.35,
          dur: 1.8, material: 'soil', emergence: true,
          H: st.H, domainL: Math.max(260, st.H * 1.25), domainH: Math.max(36, st.H * 0.22), time: sim.time,
        });
        sim.acoustics?.alienEmergeStage?.('fracture', x, gy, z, st.scaleK);
      },
      onSubsurfaceStep: (st, proxies, dt) => {
        sim.granular?.setEmergenceColliders?.(proxies, u.id);
        return sim.lattice?.solveSubsurfaceContacts?.(u.id, proxies, dt) || null;
      },
      onLegBreach: (st, legIdx, x, y, z) => {
        sim.terrain?.fracture?.({ id: `leg-breach:${u.id}:${legIdx}`, x, z, R: spec.footPadR * 1.4, seed: (st.seed ^ (legIdx * 0x51a7)) >>> 0, count: 4, len: spec.footPadR * 3.0, openDur: 1.4 });
        if (ALIEN_TUNING.mpmEnabled > 0.5) sim.granular?.injectBreakthroughSoil?.(x, y + 1.2, z, 0, 11, 0, spec.footPadR * 0.72);
        sim.multiphysics?.emitFractureBurst?.(x, y + 2, z, 0, 10, 0, 'asphalt', spec.footPadR * 0.68);
        sim.effects?.injectFluidBurst?.({
          x, y: y + 2.5, z, centerX: st.emergeSite.x, centerZ: st.emergeSite.z,
          vx: (x - st.emergeSite.x) * 0.14, vy: 9.5 * Math.sqrt(st.scaleK / 5), vz: (z - st.emergeSite.z) * 0.14,
          r: Math.max(9, spec.footPadR * 1.45), fine: 2.6, coarse: 1.8, soot: 0.65,
          dur: 1.75, material: 'soil', emergence: true, H: st.H, time: sim.time,
        });
        sim.effects?.footContactFluid?.({
          x, y, z, bodyX: st.emergeSite.x, bodyZ: st.emergeSite.z,
          padR: spec.footPadR * 1.05, H: st.H, loadK: 0.82, vy: -10,
          material: 'soil', yaw: legIdx * 2.094,
          seed: (st.seed ^ (legIdx * 0x51a7)) >>> 0, emergence: true, time: sim.time,
        });
        sim.applyAlienGravityStage?.({
          id: `alien-claw:${u.id}:${legIdx}`, size: spec.kind, seed: (st.seed ^ (legIdx * 0x51a7)) >>> 0,
          time: sim.time, x, y, z, vx: 0, vy: 12, vz: 0, fid: -1, alien: true, emergenceOnly: true,
          secondary: true, water: false, crater: 0, depth: 0, reach: spec.footPadR * 2.5,
          outer: spec.footPadR * 3.2, speed: 140, strength: 0.72, radius: spec.footPadR,
        });
        sim.acoustics?.alienEmergeStage?.('struggle', x, y, z, st.scaleK);
        sim.optics?.addTremor?.({ x, y, z, amp: 0.0048, hz: 11.5, dur: 0.75, reach: 650 + st.H * 3.0, kind: 'tremble', delay: 0 });
      },
      onBodyBreach: (st, x, y, z, R) => {
        sim.terrain?.emergenceBreach?.({ id: `emerge:${u.id}`, x, y, z, R, depth: Math.max(8, 0.072 * st.H), seed: st.seed ^ 0x2e11 });
        sim.multiphysics?.spawnEmergenceSlabs?.(x, y, z, R, st.seed ^ 0x2e11);
        if (ALIEN_TUNING.mpmEnabled > 0.5) sim.granular?.injectBreakthroughSoil?.(x, y + 2.5, z, 0, 14, 0, R * 0.45);
        const bMat = 'soil';
        const massK = Math.cbrt((spec.massKt || 42) / 42);
        sim.effects?.injectFluidBurst?.({
          x, y: y + 4, z, vx: 0, vy: 13 * Math.sqrt(massK), vz: 0,
          r: Math.max(14, R * 0.48), fine: 3.4 * massK, coarse: 2.4 * massK, soot: 0.9 * massK,
          dur: 2.2, priority: true, material: bMat, emergence: true, H: st.H,
          domainL: Math.max(280, st.H * 1.45), domainH: Math.max(58, st.H * 0.34), time: sim.time,
        });
        for (let bi = 0; bi < 3; bi++) {
          const ba = (bi / 3) * Math.PI * 2 + (st.seed & 15) * 0.12;
          sim.effects?.injectFluidBurst?.({
            x: x + Math.cos(ba) * R * 0.42, y: y + 2.5, z: z + Math.sin(ba) * R * 0.42,
            centerX: x, centerZ: z,
            vx: Math.cos(ba) * 11 * Math.sqrt(massK), vy: 7.5, vz: Math.sin(ba) * 11 * Math.sqrt(massK),
            r: Math.max(10, R * 0.30), fine: 2.4 * massK, coarse: 1.7 * massK, soot: 0.65 * massK,
            dur: 1.8, material: bMat, emergence: true, H: st.H, time: sim.time,
          });
        }
        sim.effects?.footContactFluid?.({
          x, y, z, bodyX: x, bodyZ: z, padR: R * 0.42, H: st.H, loadK: 1.0, vy: -14,
          material: bMat, yaw: st.yaw || 0, seed: st.seed ^ 0x2e11,
          emergence: true, massScale: Math.max(1.0, massK * 0.95), priority: true, time: sim.time,
        });
        sim.applyAlienGravityStage?.({
          id: `alien-breach:${u.id}`, size: spec.kind, seed: (st.seed ^ 0x6b43) >>> 0,
          time: sim.time, x, y, z, vx: 0, vy: 10, vz: 0, fid: -1, alien: true, emergenceOnly: false,
          secondary: true, water: false, crater: 0, depth: 0, reach: R * 1.6, outer: R * 2.1,
          speed: 160, strength: 0.95, radius: R,
        });
        sim.acoustics?.alienEmergeStage?.('breach', x, y, z, st.scaleK);
        sim.optics?.addTremor?.({ x, y, z, amp: 0.0068, hz: 9.5, dur: 1.8, reach: 900 + st.H * 3.5, kind: 'tremble', delay: 0 });
      },
      onSettle: (st, x, y, z, R) => {
        sim.terrain?.heave?.(`emerge:${u.id}`, x, z, R, 0);
        sim.granular?.setEmergenceColliders?.(null, u.id);
        sim.effects?.injectFluidBurst?.({
          x, y: y + 2, z, vx: 0, vy: 5.5, vz: 0,
          r: Math.max(12, R * 0.42), fine: 1.85, coarse: 1.25, soot: 0.45,
          dur: 1.5, material: 'soil', emergence: true, H: st.H, time: sim.time,
        });
        sim.acoustics?.alienEmergeStage?.('settle', x, y, z, st.scaleK);
        sim.optics?.addTremor?.({ x, y, z, amp: 0.0030, hz: 8.5, dur: 1.0, reach: 700 + st.H * 2.8, kind: 'tremble', delay: 0 });
      },
      onFootContact: contact => {
        contact.kind = spec.kind;
        contact.crushH = spec.crushH;
        contact.H = u.rig.state.H;
        contact.scaleK = u.rig.state.scaleK;
        contact.simTime = sim.time;
        contact.bodyX = contact.bodyX ?? u.rig.state.pelvis.x;
        contact.bodyZ = contact.bodyZ ?? u.rig.state.pelvis.z;
        if (!contact.material) contact.material = surfaceMaterial(ctx, sim, contact.x, contact.z, null);
        dispatchFootContact(ctx, sim, contact);
        u.contacts[u.contactHead] = contact;
        u.contactHead = (u.contactHead + 1) % RECENT_CONTACTS;
        u.rig.state.metrics.crushed = (u.rig.state.metrics.crushed || 0) + contact.crushed.length;
      },
      onLegSweep: (st, leg) => {
        sim.multiphysics?.sweepLegContact?.(st, leg);
      },
      onLegLift: (st, legIdx, x, y, z) => {
        sim.acoustics?.alienLegLift?.(u.id, legIdx, x, y, z, st.scaleK);
        if (surfaceMaterial(ctx, sim, x, z, null) === 'water') {
          sim.effects?.footWaterSplash?.({
            x, y, z, waterY: sim.terrain?.waterY?.(x, z) ?? y,
            padR: spec.footPadR * 0.72, loadK: 0.45, vy: -5, leg: legIdx, seed: st.seed, time: sim.time,
          }, 0.55);
        }
      },
      onHorn: st => sim.acoustics?.alienHorn?.(st),
      onChargeStart: (st, dur) => sim.acoustics?.alienCharge?.(u.id, st.muzzle.x, st.muzzle.y, st.muzzle.z, dur, st.scaleK),
      onProjectileLaunch: (st, proj) => {
        sim.acoustics?.alienProjectile?.(proj.id, proj);
        sim.optics?.addTremor?.({ x: st.muzzle.x, y: st.muzzle.y, z: st.muzzle.z, amp: 0.011, hz: 5, dur: 1.4, reach: 600 + st.H * 2.4, kind: 'recoil', delay: 0 });
      },
      onProjectileImpact: (st, x, y, z, handoff) => {
        const baseGy = ctx.terrain?.getBaseY?.(x, z);
        const ry = Number.isFinite(baseGy) ? baseGy : y;
        const rid = vortex.openRift(spec, x, ry, z, (st.seed ^ Math.imul(st.attacksDone + 1, 0x45d9f3b)) >>> 0, st, handoff);
        const r = vortex.rifts.find(it => it.id === rid);
        sim.acoustics?.alienRiftOpen?.(rid, x, y, z, spec.power || 1, r?.targetRx || spec.domeRx);
        sim.optics?.addTremor?.({ x, y, z, amp: 0.022, hz: 3.8, dur: 3.2, reach: 800 + st.H * 3.0, kind: 'rift', delay: 0 });
        return rid;
      },
      onRiftCollapse: (st, rid) => {
        if (rid == null) return;
        const r = vortex.rifts.find(it => it.id === rid);
        vortex.triggerCollapse(rid);
        const px = r?.x ?? st.attackPoint.x, py = r?.groundY ?? st.attackPoint.y, pz = r?.z ?? st.attackPoint.z;
        const waitPinch = (ALIEN_TUNING.terminalDur ?? 0.24) + (spec.collapseDur || 0.22) * 0.85;
        sim.optics?.addTremor?.({ x: px, y: py, z: pz, amp: 0.016, hz: 9, dur: 1.0, reach: 750 + st.H * 2.8, kind: 'vacuum', delay: waitPinch });
      },
      onDeathStart: st => {
        u.anomaly = null;
        sim.acoustics?.alienRemoveUnit?.(u.id);
        sim.acoustics?.alienDeath?.('start', st.pelvis.x, st.pelvis.y, st.pelvis.z, st.scaleK, 1.0);
      },
      onDeathAudioCue: (st, cue, x, y, z, intensity = 1.0) => {
        sim.acoustics?.alienDeath?.(cue, x, y, z, st.scaleK, intensity);
      },
      onDeathPartImpact: (st, imp) => {
        if (!imp || (sim.inside && !sim.inside(imp.x, imp.z))) return;
        const mf = Math.max(0.2, Math.min(1, imp.massFrac || 0.35));
        sim.acoustics?.alienDeath?.('part', imp.x, imp.y, imp.z, st.scaleK, mf);
        sim.optics?.addTremor?.({ x: imp.x, y: imp.y, z: imp.z, amp: 0.012 * mf, hz: 4.8, dur: 1.2, reach: 650 + st.H * 2.4, kind: 'footfall', delay: 0 });
        const dGain = ALIEN_TUNING.deathSmokeGain ?? 0.82;
        const dRad = ALIEN_TUNING.deathSmokeRadius ?? 1.05;
        const dLife = ALIEN_TUNING.deathSmokeLife ?? 44.0;
        const massKt = spec.massKt || Math.max(12, 42 * Math.pow(st.H / 200, 2.4));
        const massK = Math.cbrt(massKt / 42);
        const densK = Math.pow(massK, 0.35) * dGain;
        const domL = Math.min(680, Math.max(320, st.H * 1.50 * dRad));
        const domH = Math.min(156, Math.max(72, st.H * 0.34));
        const fdx = st.deathFallDir?.x || 0, fdz = st.deathFallDir?.z || 1;
        const rawMat = surfaceMaterial(ctx, sim, imp.x, imp.z, null);
        const mat = rawMat === 'water' ? 'soil' : rawMat;
        // Skip solid plug for 'helmet': onDeathImpact emits the dedicated hollow radial collar & pressure piston centered on the head.
        if (imp.part !== 'helmet') {
          let bx = imp.x, bz = imp.z;
          if (imp.part === 'pods') {
            const headR = Math.max(14, st.scaleK * 4.2);
            bx += -fdz * headR * 1.15;
            bz += fdx * headR * 1.15;
          }
          sim.effects?.injectFluidBurst?.({
            unitId: st.id,
            x: bx, y: imp.y + 2.0, z: bz,
            centerX: st.pelvis.x + fdx * st.H * 0.14, centerZ: st.pelvis.z + fdz * st.H * 0.14,
            vx: fdx * 10 * mf, vy: (4.5 + 4.5 * mf) * Math.sqrt(massK), vz: fdz * 10 * mf,
            r: Math.max(9, st.H * 0.072 * mf * dRad),
            fine: 0.50 * mf * densK, coarse: 0.30 * mf * densK, soot: 0.11 * mf * densK,
            dur: 1.25 + 0.30 * mf, priority: true, aftermath: true, deathLife: dLife,
            material: mat,
            H: st.H, domainL: domL, domainH: domH,
            seed: (st.seed ^ Math.imul(Math.round(imp.x), 0x45d9f3b)) >>> 0, time: sim.time,
          });
        }
        if (imp.part === 'pelvis' || imp.part === 'knee' || imp.part === 'upper_leg' || imp.part.startsWith('foot_')) {
          const hitR = Math.max(7, st.scaleK * (1.8 + 1.8 * mf));
          dispatchFootContact(ctx, sim, {
            unitId: st.id, seed: (st.seed ^ Math.imul(Math.round(imp.x + imp.z), 0x27d4eb2d)) >>> 0,
            leg: imp.part.startsWith('foot_') ? Number(imp.part.slice(5)) || 0 : 0, time: sim.time,
            x: imp.x, y: imp.y, z: imp.z, bodyX: st.pelvis.x, bodyZ: st.pelvis.z,
            nx: 0, ny: 1, nz: 0, yaw: st.deathStartYaw, padR: hitR, lobes: 3, vy: -12 * Math.sqrt(massK),
            load: massKt * 1000 * mf, loadK: Math.min(1.0, 0.45 + 0.55 * mf),
            massScale: massK * (0.75 + 0.55 * mf), priority: true, material: mat,
            duration: 1.1, crushed: [], scaleK: st.scaleK, H: st.H, kind: spec.kind, crushH: spec.crushH,
          }, { silentAudio: true, silentFluid: true });
          sim.multiphysics?.emitFractureBurst?.(imp.x, imp.y + 1.8, imp.z, fdx * 5 * mf, 6.5, fdz * 5 * mf, 'concrete', hitR * 0.55);
        }
      },
      onDeathImpact: (st, imp) => {
        sim.acoustics?.alienDeath?.('impact', imp.headX, imp.y, imp.headZ, st.scaleK);
        sim.optics?.addTremor?.({ x: imp.headX, y: imp.y, z: imp.headZ, amp: 0.022, hz: 3.4, dur: 2.8, reach: 900 + st.H * 3.5, kind: 'breach', delay: 0 });
        // Head-centered hollow pressure-driven collar: 2 hollow wall-jets (head + light pelvis skirt) +
        // 6 seeded radial rim lobes = 8 exact solver slots (zero solid plug over the head, zero eviction!).
        const dGain = ALIEN_TUNING.deathSmokeGain ?? 0.82;
        const dRad = ALIEN_TUNING.deathSmokeRadius ?? 1.05;
        const dJet = ALIEN_TUNING.deathSmokeJetSpeed ?? 1.85;
        const dLife = ALIEN_TUNING.deathSmokeLife ?? 44.0;
        const massKt = spec.massKt || Math.max(12, 42 * Math.pow(st.H / 200, 2.4));
        const massK = Math.cbrt(massKt / 42);
        const densK = Math.pow(massK, 0.35) * dGain;
        const hx = imp.headX, hz = imp.headZ;
        const midX = (imp.pelvisX + hx) * 0.5;
        const midZ = (imp.pelvisZ + hz) * 0.5;
        const domL = Math.min(680, Math.max(320, st.H * 1.50 * dRad));
        const domH = Math.min(156, Math.max(72, st.H * 0.34));
        const fdx = imp.fallDirX || 0, fdz = imp.fallDirZ || 1;
        const perpYaw = Math.atan2(fdx, -fdz);
        const headYaw = Math.atan2(fdz, fdx);
        const headR = Math.max(14, st.scaleK * 4.2);
        const innerEyeR = headR * 1.25 * dRad;
        const collarR = headR * 1.72 * dRad;
        const impactPush = {
          x: hx, z: hz, coreR: innerEyeR, innerCut: innerEyeR * 0.92,
          strength: 1.05 * Math.pow(massK, 0.20) * Math.max(0.4, dJet / 1.85),
          rMax: Math.min(domL * 0.42, collarR * 3.1),
        };
        // 1) 2 hollow gravity-current wall-jets (kind=2, zero corePuff) radiating cleanly from the head & pelvis
        const jets = [
          { x: hx, z: hz, r: innerEyeR, w: 0.48, spd: 1.85, run: 2.15, lobe: 0.42, life: 3.4, push: impactPush, yaw: headYaw },
          { x: imp.pelvisX, z: imp.pelvisZ, r: Math.max(10, headR * 0.72), w: 0.24, spd: 1.15, run: 1.35, lobe: 0.55, life: 2.2, push: null, yaw: perpYaw },
        ];
        for (let ji = 0; ji < jets.length; ji++) {
          const j = jets[ji];
          if (sim.inside && !sim.inside(j.x, j.z)) continue;
          const gy = groundAt(j.x, j.z);
          const jMat = surfaceMaterial(ctx, sim, j.x, j.z, null);
          sim.effects?.footContactFluid?.({
            unitId: st.id, seed: (st.seed ^ Math.imul(ji + 11, 0x27d4eb2d)) >>> 0, leg: ji, time: sim.time,
            x: j.x, y: gy, z: j.z, bodyX: hx, bodyZ: hz, centerX: hx, centerZ: hz,
            nx: 0, ny: 1, nz: 0, yaw: j.yaw, padR: j.r, lobes: 3, vy: -14 * Math.sqrt(massK),
            loadK: 1.0, massScale: Math.pow(massK, 0.35), hollow: true, impactPush: j.push,
            priority: true, aftermath: true, domainL: domL, domainH: domH,
            jetSpeedMul: dJet * j.spd, jetRunMul: dRad * j.run,
            gainMul: dGain * j.w, lobeAmp: j.lobe, lifeSec: j.life, deathLife: dLife,
            material: jMat === 'water' ? 'soil' : jMat, H: st.H,
          });
        }
        // 2) 6 airy radial rim collar lobes strictly outside the head's hollow eye, blasted outward by head impact pressure
        const lobeWeights = [0.88, 1.00, 0.94, 1.12, 0.90, 1.04];
        const lobeRads = [0.095, 0.112, 0.100, 0.124, 0.092, 0.108];
        const lobeRand = rng(((st.seed >>> 0) ^ 0x6c8e9cf5) >>> 0);
        for (let li = 0; li < 6; li++) {
          const jitA = (lobeRand() - 0.5) * 0.52;
          const jitR = 0.94 + lobeRand() * 0.26;
          const jitV = 0.88 + lobeRand() * 0.28;
          const ang = headYaw + (li / 6) * Math.PI * 2 + jitA;
          const dx = Math.cos(ang), dz = Math.sin(ang);
          const fwdBias = 1.0 + 0.22 * (dx * fdx + dz * fdz);
          const dist = collarR * jitR * fwdBias;
          const sx = hx + dx * dist;
          const sz = hz + dz * dist;
          if (sim.inside && !sim.inside(sx, sz)) continue;
          const gy = groundAt(sx, sz);
          const rawMat = surfaceMaterial(ctx, sim, sx, sz, null);
          const wScale = lobeWeights[li];
          const outSpd = (34 + 14 * wScale) * jitV * dJet * Math.sqrt(massK) * fwdBias;
          const upSpd = (9.5 + 6.0 * wScale) * Math.sqrt(massK);
          sim.effects?.injectFluidBurst?.({
            unitId: st.id,
            x: sx, y: gy + 2.5, z: sz, centerX: hx, centerZ: hz,
            vx: dx * outSpd, vy: upSpd, vz: dz * outSpd,
            r: Math.max(12, st.H * lobeRads[li] * dRad * Math.pow(massK, 0.22)),
            fine: 0.72 * wScale * densK,
            coarse: 0.44 * wScale * densK,
            soot: 0.14 * wScale * densK,
            dur: (1.28 + 0.18 * wScale) * Math.pow(massK, 0.16),
            priority: true, aftermath: true, impactPush: li === 0 ? impactPush : null,
            material: rawMat === 'water' ? 'soil' : rawMat, H: st.H, domainL: domL, domainH: domH,
            deathLife: dLife,
            seed: (st.seed ^ Math.imul(li + 1, 0x9e3779b1)) >>> 0, time: sim.time,
          });
        }
        // 2) Mass-scaled structural/terrain contacts & rolling ground-effect wall jets along pelvis -> head
        const pts = [
          { x: imp.pelvisX, z: imp.pelvisZ, r: Math.max(8, st.scaleK * 2.2) },
          { x: midX, z: midZ, r: Math.max(10, st.scaleK * 2.6) },
          { x: imp.headX, z: imp.headZ, r: Math.max(14, st.scaleK * 3.8) },
        ];
        for (let pi = 0; pi < pts.length; pi++) {
          const p = pts[pi];
          if (sim.inside && !sim.inside(p.x, p.z)) continue;
          const gy = groundAt(p.x, p.z);
          dispatchFootContact(ctx, sim, {
            unitId: st.id, seed: (st.seed ^ (pi * 0x9e37)) >>> 0, leg: pi, time: sim.time,
            x: p.x, y: gy, z: p.z, bodyX: midX, bodyZ: midZ,
            nx: 0, ny: 1, nz: 0, yaw: st.deathStartYaw, padR: p.r, lobes: 3, vy: -14 * Math.sqrt(massK),
            load: massKt * 1000, loadK: Math.min(1.0, 0.72 + 0.28 * massK),
            massScale: massK * (1.15 + 0.35 * pi), priority: true,
            material: surfaceMaterial(ctx, sim, p.x, p.z, null),
            duration: 1.5, crushed: [], scaleK: st.scaleK, H: st.H, kind: spec.kind, crushH: spec.crushH,
          }, { silentAudio: true, silentFluid: true });
          sim.multiphysics?.emitFractureBurst?.(p.x, gy + 2, p.z, imp.fallDirX * 6, 8, imp.fallDirZ * 6, 'concrete', p.r * 0.65);
        }
      },
      onDeathSettled: () => {
        if (!u.collidersFreed) {
          u.collidersFreed = true;
          sim.multiphysics?.removeTripodColliders?.(u.id);
        }
      },
    };
  }

  function spawnOne(spec, target, seed, startTime) {
    const id = nextUnit++;
    const unitScope = ctx.resources.createScope(`disaster-tripod-${id}`);
    const u = {
      id, spec, scope: unitScope, rig: null, visual: null, unsubHazard: null,
      contacts: [], contactHead: 0, peerBuf: [], anomaly: null, lastHeaveTremor: -Infinity,
    };
    u.rig = createTripodEntity(spec, target, seed, startTime, makeHelpers(u));
    u.rig.state.id = id;
    u.visual = ctx.scene ? createTripodVisual(ctx, unitScope, u.rig) : null;
    registerUnitHazard(u);
    units.push(u);
    return u;
  }

  function disposeUnit(u) {
    const rid = u.rig?.state?.activeRiftId;
    if (rid != null) {
      vortex.triggerCollapse(rid);
      u.rig.state.activeRiftId = null;
    }
    u.anomaly = null;
    u.unsubHazard?.();
    sim.multiphysics?.removeTripodColliders?.(u.id);
    sim.lattice?.removeLattice?.(u.id);
    sim.granular?.setEmergenceColliders?.(null, u.id);
    sim.terrain?.heave?.(`emerge:${u.id}`, 0, 0, 0, 0);
    sim.acoustics?.alienRemoveUnit?.(u.id);
    u.scope?.dispose?.();
  }

  function trigger(spec, target, seed, startTime) {
    if (!target || !Number.isFinite(target.x + target.z)) return false;
    sim.debris?.ensurePhysics?.();
    const count = Math.max(1, Math.min(MAX_UNITS, spec.tripodCount || 1));
    const rand = rng(seed >>> 0);
    while (units.length + count > MAX_UNITS) {
      const deadIdx = units.findIndex(x => x.rig?.state?.dead);
      disposeUnit(units.splice(deadIdx >= 0 ? deadIdx : 0, 1)[0]);
    }
    const margin = Math.min(480, Math.max(95, (spec.tripodHeight || 200) * 0.65));
    const baseT = sim.clampInside ? sim.clampInside(target.x, target.z, margin) : { x: target.x, z: target.z };
    if (count === 1) {
      let chosenSpec = spec;
      if (!spec.deathVariant && units.length > 0) {
        const used = new Set(units.map(x => x.rig?.state?.deathVariant).filter(Boolean));
        const base = (seed >>> 0) % DEATH_VARIANTS.length;
        for (let k = 0; k < DEATH_VARIANTS.length; k++) {
          const cand = DEATH_VARIANTS[(base + k) % DEATH_VARIANTS.length];
          if (!used.has(cand)) { chosenSpec = { ...spec, preferredDeathVariant: cand }; break; }
        }
      }
      spawnOne(chosenSpec, { x: baseT.x, y: groundAt(baseT.x, baseT.z), z: baseT.z }, seed, startTime);
      return true;
    }
    // Seeded Fisher-Yates shuffle so every unit in a Titan Incursion pack performs a distinct death choreography.
    const variantOrder = [...DEATH_VARIANTS];
    for (let vi = variantOrder.length - 1; vi > 0; vi--) {
      const vj = Math.floor(rand() * (vi + 1));
      const tmp = variantOrder[vi]; variantOrder[vi] = variantOrder[vj]; variantOrder[vj] = tmp;
    }
    const baseAng = rand() * Math.PI * 2;
    const spacing = spec.groupSpacing || 820;
    let delay = 0;
    const placed = [];
    for (let i = 0; i < count; i++) {
      const H = spec.tripodHeight * (0.94 + rand() * 0.12);
      const subMargin = Math.min(520, Math.max(110, H * 0.65));
      let tx = baseT.x, tz = baseT.z, bestSep = -1;
      for (let attempt = 0; attempt < 6; attempt++) {
        const ang = baseAng + (i * Math.PI * 2) / count + (rand() - 0.5) * 0.7 + attempt * 0.52;
        const rad = spacing * (0.55 + rand() * 0.3) * (attempt === 0 ? 1 : 0.75);
        const cand = sim.clampInside
          ? sim.clampInside(baseT.x + Math.cos(ang) * rad, baseT.z + Math.sin(ang) * rad, subMargin)
          : { x: baseT.x + Math.cos(ang) * rad, z: baseT.z + Math.sin(ang) * rad };
        let minSep = Infinity;
        for (const q of placed) minSep = Math.min(minSep, Math.hypot(cand.x - q.x, cand.z - q.z));
        if (minSep > bestSep) { bestSep = minSep; tx = cand.x; tz = cand.z; }
        if (minSep >= spacing * 0.6) break;
      }
      placed.push({ x: tx, z: tz });
      const subSpec = { ...spec, tripodCount: 1, tripodHeight: H, preferredDeathVariant: variantOrder[i % variantOrder.length] };
      spawnOne(subSpec, { x: tx, y: groundAt(tx, tz), z: tz }, (seed ^ Math.imul(i + 1, 0x9e3779b1)) >>> 0, startTime + delay);
      delay += 1.6 + rand() * 3.4;
    }
    return true;
  }

  function step(dt) {
    for (let i = units.length - 1; i >= 0; i--) {
      const u = units[i];
      u.rig.step(dt, sim.time);
      const a = u.anomaly;
      if (a) {
        const st = u.rig.state;
        const inArrival = st.phase === 'ATMOSPHERIC_ANOMALY' || st.phase === 'LIGHTNING' || st.phase === 'EMERGENCE';
        const age = Math.max(0, sim.time - a.born);
        a.k = inArrival ? Math.min(1, age / Math.max(0.5, a.dur * 0.6)) : Math.max(0, a.k - dt * 1.2);
        if (a.k <= 0.001 && !inArrival) u.anomaly = null;
      }
      if (!u.rig.state.dead) sim.multiphysics?.syncTripodColliders?.(u.id, u.rig.state);
      else if (!u.collidersFreed) {
        u.collidersFreed = true;
        sim.multiphysics?.removeTripodColliders?.(u.id);
      }
      if (u.rig.state.done) {
        disposeUnit(u);
        units.splice(i, 1);
      }
    }
    emergence.step(dt, sim.time);
    vortex.step(dt);
  }

  function syncAtmosphere() {
    // Local anomaly darkening + lightning flash into the shared optics/volumetric path (a.k integrated in step(dt)).
    let best = null;
    for (let i = 0; i < units.length; i++) {
      const a = units[i].anomaly;
      if (!a || !(a.k > 0.001)) continue;
      if (!best || a.k > best.k) best = a;
    }
    if (best) {
      emergence.setAnomaly?.({ x: best.x, y: best.y, z: best.z, R: best.R, H: best.H, k: best.k });
      sim.optics?.setAnomaly?.(0, { x: best.x, z: best.z, R: best.R, k: best.k });
    } else {
      emergence.setAnomaly?.({ x: 0, y: 0, z: 0, R: 1, k: 0 });
      sim.optics?.setAnomaly?.(0, { x: 0, z: 0, R: 1, k: 0 });
    }
    const fl = emergence.getFlashLight();
    sim.optics?.setExternalFlash?.(0, fl ? { x: fl.x, y: fl.y, z: fl.z, reach: fl.reach, k: fl.k, col: fl.col } : { x: 0, y: 0, z: 0, reach: 1, k: 0 });
  }

  function syncGradeUniforms() {
    const gradeU = ctx.GRADE?.uniforms;
    if (!gradeU?.uRift || !gradeU?.uRiftCount) return;
    gradeU.uAlienDbgA?.value?.set(
      ALIEN_TUNING.dbgLensing > 0.5 ? 1 : 0,
      ALIEN_TUNING.dbgSuctionBlur > 0.5 ? 1 : 0,
      ALIEN_TUNING.dbgEmissive > 0.5 ? 1 : 0,
      ALIEN_TUNING.dbgClip > 0.5 ? 1 : 0
    );
    gradeU.uAlienOpt?.value?.set(
      ALIEN_TUNING.lensStrength,
      ALIEN_TUNING.lensRadiusMul,
      ALIEN_TUNING.blurStrength,
      ALIEN_TUNING.blurMaxPx
    );
    gradeU.uAlienOpt2?.value?.set(
      ALIEN_TUNING.blurRadiusMul,
      ALIEN_TUNING.blurDispPx,
      ALIEN_TUNING.ringGlowMul,
      ALIEN_TUNING.fluidExtMul
    );
    gradeU.uAlienOpt3?.value?.set(
      ALIEN_TUNING.lensMaxRatio,
      ALIEN_TUNING.blurSwirlMix,
      ALIEN_TUNING.nightLightMul,
      ALIEN_TUNING.dbgFluid > 0.5 ? 1 : 0
    );
    gradeU.uAlienSmoke?.value?.set(
      ALIEN_TUNING.reboundOpacity ?? 0.4,
      ALIEN_TUNING.strideOpacity ?? 0.44,
      ALIEN_TUNING.deathSmokeOpacity ?? 0.56,
      ALIEN_TUNING.deathAshBlend ?? 0.72
    );
    gradeU.uAlienSmoke2?.value?.set(
      ALIEN_TUNING.reboundFadeErosion ?? 0.56,
      0, 0, 0
    );
    const arr = gradeU.uRift.value;
    const wArr = gradeU.uRiftWave?.value;
    const mArr = gradeU.uRiftMeta?.value;
    const reducedScale = ctx.REDUCED ? 0.35 : 1.0;
    let slot = 0;
    for (let i = 0; i < vortex.rifts.length && slot < MAX_GRADE_RIFTS; i++) {
      const r = vortex.rifts[i];
      if (!(r.strength > 0.005)) continue;
      const k = slot * 4;
      const lightReach = Math.max(28, (r.ringOuterR || r.Rx * 2.1) * 1.42) * r.strength;
      arr[k].set(r.x, r.groundY, r.z, r.Rx);
      arr[k + 1].set(r.Ry, r.ringOuterR, r.wavePhase || (sim.time * 2.4 * r.spinSign), r.distortionEnv * reducedScale);
      arr[k + 2].set(r.dimple, r.collapsePinch, r.spinSign, r.strength);
      arr[k + 3].set(r.x, r.groundY + Math.max(2.0, r.Ry * 0.45), r.z, lightReach);
      if (wArr) wArr[slot].set(r.Rz || r.Rx, r.tiltX || 0, r.tiltZ || 0, r.waveAmp || 0);
      if (mArr) mArr[slot].set(r.wavePhase || 0, r.gulpEnv || 0, r.terminalK || 0, ALIEN_TUNING.domeSoftness ?? 0.25);
      slot++;
    }
    // Weapon core glow while charging: menacing crimson light + air pre-distortion at the muzzle.
    for (let i = 0; i < units.length && slot < MAX_GRADE_RIFTS; i++) {
      const st = units[i].rig.state;
      if (st.phase !== 'CHARGING' && st.phase !== 'SINGULARITY_DISCHARGE') continue;
      if (!(st.chargeK > 0.08)) continue;
      const k = slot * 4;
      const reach = 70 * st.scaleK ** 0.6 * st.chargeK;
      arr[k].set(st.muzzle.x, st.muzzle.y, st.muzzle.z, 0);
      arr[k + 1].set(0, 0, sim.time * 4.5, st.chargeK * reducedScale);
      arr[k + 2].set(0, 0, 1, st.chargeK);
      arr[k + 3].set(st.muzzle.x, st.muzzle.y, st.muzzle.z, reach);
      if (wArr) wArr[slot].set(0, 0, 0, 0);
      if (mArr) mArr[slot].set(0, 0, 0, 0);
      slot++;
    }
    gradeU.uRiftCount.value = slot;
    for (let i = slot; i < MAX_GRADE_RIFTS; i++) {
      if (wArr) wArr[i].set(0, 0, 0, 0);
      if (mArr) mArr[i].set(0, 0, 0, 0);
    }

    const rbPos = gradeU.uRiftRebound?.value;
    const rbK = gradeU.uRiftReboundK?.value;
    if (rbPos && rbK) {
      const opticK = Math.max(0, ALIEN_TUNING.reboundOpticPulse ?? 0.65) * reducedScale;
      const termBlurMul = Math.max(1.0, ALIEN_TUNING.terminalBlurMul ?? 2.05);
      for (let i = 0; i < MAX_GRADE_RIFTS; i++) {
        const rb = vortex.rebounds[i];
        const ageNorm = rb ? Math.max(0, Math.min(1, rb.age / Math.max(0.12, rb.dur))) : 1;
        if (rb && ageNorm < 1 && opticK > 0.002) {
          const easeOut = 1 - Math.pow(1 - ageNorm, 2.2);
          const curR = rb.refRx * (0.28 + easeOut * (rb.radiusMul - 0.28));
          const ringW = Math.max(12, rb.refRx * (0.48 + 0.72 * easeOut));
          rbPos[i].set(rb.x, rb.y + rb.refRy * 0.30, rb.z, curR);
          rbK[i].set(ageNorm, rb.strength * opticK, ringW, termBlurMul);
        } else {
          rbPos[i].set(0, 0, 0, 0);
          rbK[i].set(1, 0, 1, termBlurMul);
        }
      }
    }

    const airKeep = gradeU.uAirKeep?.value;
    if (airKeep && (slot > 0 || units.length > 0 || vortex.rebounds.length > 0)) {
      let ak = 0;
      const optMul = Math.max(ALIEN_TUNING.lensRadiusMul || 4.30, ALIEN_TUNING.blurRadiusMul || 4.8, 2.8);
      for (let i = 0; i < vortex.rifts.length && ak < airKeep.length; i++) {
        const r = vortex.rifts[i];
        airKeep[ak++].set(r.x, r.groundY + r.Ry * 0.5, r.z, Math.max(92, Math.max(r.Rx, r.Rz) * optMul * 1.25));
      }
      for (let i = 0; i < vortex.rebounds.length && ak < airKeep.length; i++) {
        const rb = vortex.rebounds[i];
        if (rb.age < rb.dur * 1.25) {
          airKeep[ak++].set(rb.x, rb.y + rb.refRy * 0.35, rb.z, Math.max(110, rb.refRx * rb.radiusMul * 1.35));
        }
      }
      for (let i = 0; i < units.length && ak < airKeep.length; i++) {
        const st = units[i].rig.state;
        if (st.submerged || st.dead) continue;
        airKeep[ak++].set(st.pelvis.x, st.pelvis.y, st.pelvis.z, 0.62 * (st.H || 200));
      }
    }
  }

  function render() {
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      u.visual?.sync(sim.time);
      if (!u.rig.state.dead) sim.acoustics?.alienGait?.(u.id, u.rig.state);
      const p = u.rig.state.projectile;
      if (p?.active) sim.acoustics?.alienProjectile?.(p.id, p);
    }
    for (let i = 0; i < vortex.rifts.length; i++) {
      const r = vortex.rifts[i];
      sim.acoustics?.alienRiftUpdate?.(r.id, r.strength, r.Rx, r.phase, r.gulpEnv || 0);
    }
    projectiles?.sync(units, sim.time);
    vortex.render();
    syncAtmosphere();
    syncGradeUniforms();
  }

  function reset() {
    for (const u of units) disposeUnit(u);
    units.length = 0;
    nextUnit = 1;
    emergence.reset();
    projectiles?.reset();
    vortex.reset();
    sim.optics?.setExternalFlash?.(0, { x: 0, y: 0, z: 0, reach: 1, k: 0 });
    sim.optics?.setAnomaly?.(0, { x: 0, z: 0, R: 1, k: 0 });
    const gradeU = ctx.GRADE?.uniforms;
    if (gradeU?.uRiftCount) gradeU.uRiftCount.value = 0;
    if (gradeU?.uRiftWave) for (const v of gradeU.uRiftWave.value) v.set(0, 0, 0, 0);
    if (gradeU?.uRiftMeta) for (const v of gradeU.uRiftMeta.value) v.set(0, 0, 0, 0);
    if (gradeU?.uRiftProj) for (const v of gradeU.uRiftProj.value) v.set(0, 0, 0, 0);
    if (gradeU?.uRiftProjMorph) for (const v of gradeU.uRiftProjMorph.value) v.set(1, 1, 0, 0);
    if (gradeU?.uRiftRebound) for (const v of gradeU.uRiftRebound.value) v.set(0, 0, 0, 0);
    if (gradeU?.uRiftReboundK) for (const v of gradeU.uRiftReboundK.value) v.set(1, 0, 1, 0);
    if (gradeU?.uAirKeep) for (const v of gradeU.uAirKeep.value) v.set(0, 0, 0, 0);
  }

  function openDebugRift(kind = 'colossus', x = 0, z = 0, seed = 4242) {
    sim.debris?.ensurePhysics?.();
    const spec = ALIEN_PROFILES[kind] || ALIEN_PROFILES.colossus;
    if (sim.clampInside) {
      const margin = Math.min(260, Math.max(40, (spec.domeRx || 44) * 1.15));
      const c = sim.clampInside(x, z, margin);
      x = c.x; z = c.z;
    }
    const baseGy = ctx.terrain?.getBaseY?.(x, z);
    const gy = Number.isFinite(baseGy) ? baseGy : groundAt(x, z);
    const rid = vortex.openRift(spec, x, gy, z, seed >>> 0, null);
    const r = vortex.rifts.find(it => it.id === rid);
    sim.acoustics?.alienRiftOpen?.(rid, x, gy, z, spec.power || 1, r?.targetRx || spec.domeRx);
    return rid;
  }

  function collapseAllRifts() {
    for (const r of vortex.rifts) vortex.triggerCollapse(r.id);
  }

  scope.trackCleanup(reset);

  return {
    trigger,
    openDebugRift,
    collapseAllRifts,
    step,
    render,
    reset,
    dispose: scope.dispose,
    hasActive: () => units.some(u => !u.rig.state.dead && !u.rig.state.done) || vortex.hasActive(),
    units,
    rifts: vortex.rifts,
    rebounds: vortex.rebounds,
    unitById,
    stats: () => ({
      tripods: units.length,
      activeRifts: vortex.rifts.length,
      phases: units.map(u => u.rig.state.phase),
      crushed: units.reduce((s, u) => s + (u.rig.state.metrics?.crushed || 0), 0),
    }),
  };
}
