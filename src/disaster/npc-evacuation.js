// Fictional pedestrian response on the existing pedestrian/CFD graph.
// Route decisions never move the actor across a junction or grant a traffic signal.
import { createHazardSample } from './hazard-field.js';

const PAD = 0.36, NODE_LIMIT = 14, LOOKAHEAD = 80, GOAL_CLEARANCE = 1.6;
const clampS = (s, length) => Math.max(0, Math.min(length, s));
export function createPedestrianEvacuation({ sim, danger, clearPath, react, queryDestroyedZone }) {
  const records = new Map();
  const counts = { reacting: 0, waiting: 0, moving: 0, trapped: 0, arrived: 0 };
  const a = [0, 0, 0, 0], b = [0, 0, 0, 0];
  const dzScratch = { reason: null, severity: 0, x: 0, z: 0 };
  const hzScratch = createHazardSample();
  const destroyedAt = (x, z, pad = 0) => {
    if (queryDestroyedZone) return queryDestroyedZone(x, z, pad, dzScratch);
    return sim.hazardField?.queryDestroyedZone?.(x, z, pad, dzScratch) ?? null;
  };
  function phase(r, next) {
    if (r.phase === next) return;
    if (r.phase) counts[r.phase]--;
    counts[r.phase = next]++;
  }
  const safe = (x, z) => !sim.blocked(x, z, GOAL_CLEARANCE) && !danger(x, z) && !destroyedAt(x, z, GOAL_CLEARANCE);
  const isGoalSafe = (x, z) => !sim.blocked(x, z, 0.8) && !danger(x, z) && !destroyedAt(x, z, 0.8);
  const blockedAhead = p => {
    const seg = p.cfdE || p.seg;
    if (!seg?.pl) return false;
    seg.pl.atInto(clampS(p.s + (p.d || 1) * 2, seg.pl.L), a);
    return !clearPath(p.x, p.z, a[0], a[1], PAD) || !!destroyedAt(a[0], a[1], PAD);
  };
  function nearDamage(x, z, radius) {
    if (sim.blocked(x, z, radius)) return true;
    // Broad-phase only; the actual footpath is checked against the open cut.
    return (sim.quake?.rifts?.() || []).some(r => {
      const pad = radius + r.hw * 1.5 + 4;
      return x >= Math.min(r.ax, r.bx) - pad && x <= Math.max(r.ax, r.bx) + pad &&
        z >= Math.min(r.az, r.bz) - pad && z <= Math.max(r.az, r.bz) + pad;
    });
  }
  function plan(p, threat) {
    const seg = p.cfdE || p.seg, cfd = !!p.cfdE;
    const nodes = [{ seg, start: p.s, d: p.d || 1, cost: 0, prior: null },
      { seg, start: p.s, d: -(p.d || 1), cost: 0, prior: null }];
    const seen = new Map();
    const radial = threat && !threat.quake && (!threat.fieldHazard || threat.hasRadial);
    const fieldGrad = !!(threat?.fieldHazard && !threat.hasRadial && sim.hazardField);
    const base = radial ? Math.hypot(p.x - threat.x, p.z - threat.z) : 0;
    const baseSev = fieldGrad ? sim.hazardField.sampleHazard(p.x, p.y ?? 0, p.z, hzScratch).severity : 0;
    let best = null, score = 2;
    for (let i = 0; i < nodes.length && i < NODE_LIMIT; i++) {
      const n = nodes[i], { pl } = n.seg, end = n.d > 0 ? 1 : 0;
      const key = 1 << end, flags = seen.get(n.seg) || 0;
      if (flags & key) continue;
      seen.set(n.seg, flags | key);
      const endS = end * pl.L, length = Math.min(Math.abs(endS - n.start), LOOKAHEAD - n.cost);
      if (length < 0) continue;
      const stops = n.seg.midXws?.filter(m => (m.s - n.start) * n.d >= 0 &&
        Math.abs(m.s - n.start) <= length).map(m => ({ s: m.s, mid: m })) || [];
      for (let d = 4; d < length; d += 4) stops.push({ s: n.start + d * n.d });
      stops.push({ s: n.start + length * n.d, end: Math.abs(endS - n.start) === length });
      stops.sort((u, v) => (u.s - v.s) * n.d);
      pl.atInto(n.start, a);
      for (const stop of stops) {
        pl.atInto(stop.s, b);
        if (!clearPath(a[0], a[1], b[0], b[1], PAD)) break;
        const cost = n.cost + Math.abs(stop.s - n.start);
        const step = { seg: n.seg, from: n.start, to: stop.s, prior: n.prior };
        if (n.seg.kind !== 'xw' && cost >= 6 && safe(b[0], b[1])) return unwind(step);
        let gain = 0;
        if (radial) gain = Math.hypot(b[0] - threat.x, b[1] - threat.z) - base;
        else if (fieldGrad) {
          const sev = sim.hazardField.sampleHazard(b[0], p.y ?? 0, b[1], hzScratch).severity;
          gain = (baseSev - sev) * 40;
        }
        if (n.seg.kind !== 'xw' && gain > 3 && gain - cost * 0.08 > score) {
          score = gain - cost * 0.08;
          best = step;
        }
        const add = (next, start, d) => {
          if (!next?.pl || cost >= LOOKAHEAD || nodes.length >= NODE_LIMIT) return;
          next.pl.atInto(start, a);
          if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 3.5 ||
              !clearPath(b[0], b[1], a[0], a[1], PAD)) return;
          nodes.push({ seg: next, start, d, cost: cost + Math.hypot(a[0] - b[0], a[1] - b[1]), prior: step });
        };
        if (stop.mid) {
          const { xwSeg, enterEnd } = stop.mid;
          add(xwSeg, enterEnd * xwSeg.pl.L, enterEnd ? -1 : 1);
        }
        if (stop.end) {
          for (const opt of (cfd ? (end ? n.seg.out : null) : n.seg.out?.[end]) || []) {
            const next = cfd ? opt : opt.seg, enter = !cfd && opt.enterEnd ? 1 : 0;
            if (!next?.pl || (cfd && (!next.cfdClosed || next._cut))) continue;
            add(next, enter * next.pl.L, enter ? -1 : 1);
          }
          const mid = n.seg.midExit?.[end];
          if (mid) { add(mid.seg, mid.s, 1); add(mid.seg, mid.s, -1); }
        }
        a[0] = b[0]; a[1] = b[1];
      }
    }
    return best ? unwind(best) : [];
  }
  function unwind(last) {
    const path = [];
    for (let node = last; node; node = node.prior) path.push({ seg: node.seg, from: node.from, to: node.to });
    return path.reverse();
  }
  const active = p => {
    const r = records.get(p);
    return !!r && (r.phase !== 'arrived' || sim.time < r.holdUntil);
  };
  function step(p, dt, threat, heightAt, permitCrossing) {
    let seg = p.cfdE || p.seg;
    if (!seg?.pl) return false;
    let r = records.get(p);
    if (p._casualty || p.healthState === 'CASUALTY') {
      if (!r) {
        r = { route: [], wait: 0, pause: 0, retry: 0, distance: 0 };
        records.set(p, r);
      }
      p.mv = 0;
      p.disasterPose = 'casualty';
      phase(r, 'reacting');
      return true;
    }
    if (Number.isFinite(p.goalX) && Number.isFinite(p.goalZ) && destroyedAt(p.goalX, p.goalZ, 0.8)) {
      p.goalX = p.goalZ = NaN;
      p.destPortal = null;
    }
    const inDestroyed = !!destroyedAt(p.x, p.z, 0.8);
    const unsafe = !!threat || inDestroyed || blockedAhead(p);
    if (!unsafe && r?.phase === 'arrived') {
      if (sim.time >= r.holdUntil) {
        if (!p._casualty) p.disasterPose = p._injured ? 'stumble' : 'none';
        return false;
      }
      p.mv = 0;
      return true;
    }
    if (!unsafe && !r) return false;
    if (!r || r.phase === 'arrived') {
      if (r) counts.arrived--;
      r = { route: [], wait: 0, pause: 0.18 + ((p.id || 0) % 7) * 0.047, retry: 0, distance: 0 };
      records.set(p, r);
      p.nextSeg = p.portal = null;
    }
    p.mv = 0;
    const occupiedCrossing = seg.kind === 'xw';
    if (occupiedCrossing && seg.xw) seg.xw.activePeds++;
    if (r.quaking && !threat?.quake) {
      if (p._knock && p._knock.vx === 0 && p._knock.vz === 0 && Number.isFinite(p._knock.left) && !p._casualty) {
        p._knock = null;
        if (!p._casualty) p.disasterPose = p._injured ? 'stumble' : 'none';
      }
      r.quaking = false;
    }
    if (threat?.quake) r.quaking = true;
    if (threat && !threat.quake) r.previousThreat = threat;
    if (threat && react(p, dt, threat, heightAt)) {
      r.route.length = 0;
      phase(r, !threat.quake && !p._knock && sim.terrain?.blocked(p.x, p.z, 0) ? 'trapped' : 'reacting');
      return true;
    }
    if (!threat && p._knock && r.previousThreat && react(p, dt, r.previousThreat, heightAt)) {
      phase(r, 'reacting');
      return true;
    }
    if ((r.pause -= dt) > 0) {
      if (!p._knock && !p._casualty) p.disasterPose = 'startled';
      phase(r, 'reacting');
      return true;
    }
    if (seg.kind !== 'xw' && r.distance >= 6 && safe(p.x, p.z) && !blockedAhead(p)) {
      phase(r, 'arrived');
      r.holdUntil = sim.time + 6;
      p.st = 'walk'; p.stT = 8;
      p.destPortal = null;
      p.goalX = p.goalZ = NaN;
      if (!p._casualty) p.disasterPose = p._injured ? 'stumble' : 'none';
      return true;
    }
    const revision = sim.worldDamage?.surfaceRevision || 0;
    if (r.revision !== revision && !occupiedCrossing) r.route.length = 0;
    if (!r.route.length) {
      if (sim.time < r.retry && r.revision === revision) { phase(r, 'trapped'); return true; }
      r.route = plan(p, threat);
      r.revision = revision;
      if (!r.route.length) {
        r.retry = sim.time + 0.75 + ((p.id || 0) % 13) * 0.023;
        phase(r, 'trapped');
        return true;
      }
    }
    // A route includes its start and end arclength per segment. Cross a seam by
    // walking its short connector under the same obstruction check.
    let target = r.route[0];
    const cfd = !!p.cfdE;
    const transitioning = target.seg !== seg;
    if (transitioning && target.seg.kind === 'xw') {
      r.wait += dt;
      if (!permitCrossing(target.seg, r.wait)) { phase(r, 'waiting'); return true; }
    }
    const next = target.seg;
    const start = transitioning ? target.from : p.s;
    const speed = seg.kind === 'xw' ? 2.1 : Math.min(4.8, Math.max(1.8, (p.v || 1.2) * 1.9));
    const stride = speed * dt;
    const s = start + Math.sign(target.to - start) * Math.min(stride, Math.abs(target.to - start));
    const lat = Math.max(-0.32, Math.min(0.32, p.lat || 0));
    next.pl.atInto(transitioning ? start : s, a);
    const dx = a[0] + a[3]*lat - p.x, dz = a[1] - a[2]*lat - p.z, gap = Math.hypot(dx, dz);
    const part = gap > stride + 1e-7 ? stride / gap : 1, x = p.x + dx * part, z = p.z + dz * part;
    if (!clearPath(p.x, p.z, x, z, PAD)) {
      r.route.length = 0; r.retry = sim.time + 0.2; r.wait = 0;
      phase(r, 'trapped');
      return true;
    }
    if (part === 1) {
      if (transitioning) {
        if (cfd) p.cfdE = next;
        else p.seg = next;
        p.st = next.kind === 'xw' ? 'cross_xw' : 'walk';
        r.wait = 0;
      }
      p.s = transitioning ? start : s;
      p.d = Math.sign(target.to - start) || p.d || 1;
      if (p.s === target.to) r.route.shift();
    }
    p.lat = lat;
    p.x = x; p.z = z;
    const y = cfd ? next.yat?.(s) : heightAt(next, transitioning ? start : s);
    if (Number.isFinite(y)) p.y += (y - p.y) * Math.min(1, dt * 8);
    if (!occupiedCrossing && next.kind === 'xw' && next.xw && p.seg === next) next.xw.activePeds++;
    r.distance += gap * part;
    p.mv = gap > 0.001 ? 1 : 0;
    if (!p._casualty && !p._knock) {
      p.disasterPose = (p._injured || (threat?.waterDepth >= 0.25)) ? 'stumble' : 'none';
    }
    phase(r, 'moving');
    return true;
  }
  return { active, nearDamage, isGoalSafe, step, status: p => records.get(p)?.phase,
    stats: () => ({ ...counts }),
    reset() {
      records.clear();
      for (const k of Object.keys(counts)) counts[k] = 0;
    } };
}
