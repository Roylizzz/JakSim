import { hash, rng } from './random.js';

export const STEP = 1 / 60;
// power scales the impact energy (pressure, blast wind, heat, ejecta, shake);
// fires scales the ignition rain (1 by default); sparks scales impact spark
// count (4.45 default for kecil/besar, 5 for raksasa).
// Every launch rolls its own fragment count in [fragments, fragmentsMax] and
// flight time in [flight, flightMax] from its seed (Alex, 2026-12-16: 3..8
// fragments, 8..10.05 s for every size).
const ROLL = { fragments: 3, fragmentsMax: 8, flight: 8, flightMax: 10.05 };
// shockBlur scales the blast-front refraction (the heat-shimmer blur of the
// shock), shockLife how many seconds it runs (optics.js).
// Alex, 2026-12-16: 2.6 for 18.4 s on every size.
const SHOCK = { shockBlur: 2.6, shockLife: 18.4 };
export const PROFILE_DEFAULTS = Object.freeze({
  kecil: Object.freeze({ radius: 8, crater: 19, depth: 6, reach: 105, speed: 76, ...ROLL, altitude: 1150, drag: .019, power: 1, fires: 1, sparks: 4.45, ...SHOCK }),
  besar: Object.freeze({ radius: 14, crater: 49, depth: 15, reach: 260, speed: 119, ...ROLL, altitude: 1580, drag: .014, power: 1, fires: 1, sparks: 4.45, ...SHOCK }),
  raksasa: Object.freeze({ radius: 31, crater: 102, depth: 33, reach: 540, speed: 158, ...ROLL, altitude: 2060, drag: .010, power: 1, fires: 1, sparks: 5, ...SHOCK }),
});
// Flight time the entry heating was tuned for. A slower, longer flight from the
// same altitude still glows, ablates and breaks up as that entry did.
const HEAT_FLIGHT = Object.freeze({ kecil: 3.6, besar: 4.35, raksasa: 5 });

// This launch's own fragment count and flight time, deterministic per seed.
export function meteorRoll(size, seed) {
  const spec = PROFILES[size], r = rng(hash(`roll/${seed}`));
  const lo = Math.max(0, Math.round(spec.fragments)), hi = Math.max(lo, Math.round(spec.fragmentsMax ?? lo));
  const fragments = lo + Math.min(hi - lo, Math.floor(r() * (hi - lo + 1)));
  const top = Math.max(spec.flight, spec.flightMax ?? spec.flight);
  return { fragments, flight: spec.flight + r() * (top - spec.flight) };
}
// The table itself is frozen; each size is a live copy the ?dev meteor panel
// edits (meteor-volume.js setMeteorTuning). DISASTERS shares these objects.
export const PROFILES = Object.freeze(Object.fromEntries(Object.entries(PROFILE_DEFAULTS).map(([k, v]) => [k, { ...v }])));

// Compressed atmosphere for the diorama. Density rises through the cloud deck.
// Integrate quadratic drag and gravity on the same clock for aiming and flight.
function integrate(p) {
  const density = Math.exp(-Math.max(0, p.y) / 620);
  const speed = Math.hypot(p.vx, p.vy, p.vz);
  const drag = 1 / (1 + STEP * p.drag * density * speed / 300);
  p.vx *= drag;
  p.vz *= drag;
  p.vy = p.vy * drag - 9.81 * STEP;
  p.x += p.vx * STEP;
  p.y += p.vy * STEP;
  p.z += p.vz * STEP;
  return density;
}

export function entryHeading(seed) {
  return rng(seed)() * Math.PI * 2;
}

export function meteor(id, size, target, seed, time) {
  const spec = { ...PROFILES[size], ...meteorRoll(size, seed) }, rand = rng(seed);
  const heading = entryHeading(seed), n = Math.round(spec.flight / STEP);
  const path = rng(hash(`approach/${seed}`));
  const height = spec.altitude * (1 + .17 * path());
  const slope = .19 + .64 * path();
  const x = target.x - Math.cos(heading) * height * slope;
  const z = target.z - Math.sin(heading) * height * slope;
  const y = target.y + height, endY = target.y + spec.radius * .92;
  let vx = (target.x - x) / spec.flight, vz = (target.z - z) / spec.flight;
  let vy = (endY - y) / spec.flight + 4.905 * spec.flight;
  // Correct launch velocity only. No steering or teleporting after release.
  const trial = { drag: spec.drag };
  for (let pass = 0; pass < 4; pass++) {
    Object.assign(trial, { x, y, z, vx, vy, vz });
    for (let j = 0; j < n; j++) integrate(trial);
    vx += (target.x - trial.x) / spec.flight;
    vy += (endY - trial.y) / spec.flight;
    vz += (target.z - trial.z) / spec.flight;
  }
  // Breakup stress is relative to the starting dynamic pressure.
  const pressure0 = Math.exp(-y / 620) * (vx*vx + vy*vy + vz*vz);
  const loads = [.30, .53].map(f => pressure0 * Math.exp(height * f / 620));
  const splits = [];
  for (let i = 0; i < spec.fragments; i++) {
    const first = Math.ceil(spec.fragments / 2);
    const stage = i < first ? 0 : 1;
    const spread = stage ? (i - first + rand()) / (spec.fragments - first) : (i + rand()) / first;
    splits.push({ stage, delay: .055 + spread * .17,
      direction: heading + (i % 2 ? -1 : 1) * (.7 + 1.7 * rand()),
      fraction: (.012 + .032 * rand()) * (i % 3 === 1 ? .14 : 1),
      lift: rand() * 28, kick: (30 + rand() * 65) * (1 + spec.radius * .026) });
  }
  return { id, seed, size, x, y, z, px: x, py: y, pz: z,
    vx, vy, vz, drag: spec.drag, loads, bursts: 0, burstTime: time,
    radius: spec.radius, mass: spec.radius ** 3,
    angle: heading, spin: (rand() + .7) * 1.25, flare: 0, heat: .08, born: time, secondary: false,
    splits, splitIndex: 0, flight: spec.flight, fragments: spec.fragments,
    heatGain: ((spec.flight / (HEAT_FLIGHT[size] ?? spec.flight)) ** 2) ** 1.5 };
}

// A brief sleeve of condensate, not a permanent glowing outline. Both the
// moving shell and the post pass sample the same burst and approach clock.
export function meteorCap(p, now) {
  if (p?.secondary || !PROFILES[p?.size]) return 0;
  const pulse = t => t > 0 && t < 1 ? Math.sin(Math.PI * t) ** 2 : 0;
  const burst = p.bursts ? pulse((now - p.burstTime + .05) / .78) : 0;
  const remaining = (p.flight ?? PROFILES[p.size].flight) - (now - p.born);
  return Math.max(burst, pulse((.88 - remaining) / .95));
}

function split(p, s, now) {
  const seed = hash(`${p.seed}/${p.splitIndex}`);
  const parentR = p.radius;
  const mass = p.mass * s.fraction;
  p.mass -= mass;
  p.radius = Math.cbrt(p.mass);
  const radius = Math.cbrt(mass);
  const ux = Math.cos(s.direction), uz = Math.sin(s.direction);
  const x = p.x + ux * (p.radius - radius), z = p.z + uz * (p.radius - radius);
  return { id: `${p.id}.${p.splitIndex}`, size: p.size, seed, x, y: p.y, z, px: x, py: p.y, pz: z,
    parentX: p.x, parentY: p.y, parentZ: p.z, parentR,
    vx: p.vx + ux * s.kick, vy: p.vy + s.lift, vz: p.vz + uz * s.kick,
    angle: p.angle, spin: (seed & 1 ? 1 : -1) * (3 + seed % 7), radius, bornR: radius, mass,
    born: now, secondary: true, heat: p.heat, drag: .18 + .36 / radius, heatGain: p.heatGain,
    colMass: 0, dark: false };
}

export function advance(sim, publish) {
  const all = sim.projectiles;
  for (let i = all.length - 1; i >= 0; i--) {
    const p = all[i], spec = PROFILES[p.size], age = sim.time - p.born;
    p.px = p.x; p.py = p.y; p.pz = p.z;
    const density = integrate(p);
    p.angle += p.spin * STEP;
    const speed2 = p.vx*p.vx + p.vy*p.vy + p.vz*p.vz;
    if (p.secondary) {
      // Scale-invariant Passey-Melosh column-mass ablation: small splinters decelerate and cool
      // out of the ablation regime high up (burning out below 0.42 m or entering cold dark flight).
      const dCol = density * Math.sqrt(speed2) * STEP;
      p.colMass = (p.colMass ?? 0) + dCol;
      const capCol = 104 * Math.pow(Math.max(.6, p.radius), .72);
      const u = Math.max(0, Math.min(1, (p.colMass / capCol - .42) / .58));
      const ablK = 1 - u * u * (3 - 2 * u);
      const targetH = Math.min(1, Math.sqrt(density) * ablK * 2.15);
      const rate = targetH < p.heat ? Math.min(1, Math.max(STEP * 3.8, dCol * .048)) : Math.min(1, STEP * 5);
      p.heat += (targetH - p.heat) * rate;
      if (!p.dark && p.heat < .14 && ablK < .15) p.dark = true;
      if (p.dark) p.heat = Math.max(0, p.heat - STEP * 1.4);
      else p.radius = Math.max(0, p.radius - dCol * p.heat * (.012 + .010 / Math.max(.7, p.radius)));
    } else {
      const flux = Math.sqrt(density) * (speed2 / 62500) ** 1.5 * (p.heatGain ?? 1);
      p.heat += (Math.min(1, flux * 1.45) - p.heat) * STEP * 5;
      p.radius = Math.max(0, p.radius - STEP * p.heat * .11);
    }
    p.mass = p.radius ** 3;
    if (p.radius < .42 || age > 40) {
      if (p.secondary && p.radius < .42) { p.burnout = true; sim.burnout?.(p); }
      all.splice(i, 1);
      continue;
    }
    const hit = sim.sweep({ x: p.px, y: p.py, z: p.pz }, p, p.radius);
    if (!hit) {
      if (p.secondary) continue;
      if (p.bursts < p.loads.length && density * speed2 >= p.loads[p.bursts]) {
        p.burstTime = sim.time;
        p.bursts++;
        sim.airburst?.(p);
      }
      const elapsed = sim.time - p.burstTime;
      p.flare = p.bursts ? Math.exp(-elapsed * 7) : 0;
      const s = p.splits[p.splitIndex];
      if (s && s.stage < p.bursts && elapsed >= s.delay) {
        p.splitIndex++;
        all.push(split(p, s, sim.time));
      }
      continue;
    }
    all.splice(i, 1);
    // The wake must reach the ground: close the last swept segment at the hit.
    p.x = hit.x; p.y = hit.y; p.z = hit.z;
    sim.landed?.(p);
    if (!sim.inside(hit.x, hit.z)) continue;
    const ratio = p.secondary ? Math.min(.32, p.radius / spec.radius * .8) : 1;
    publish({ ...hit, id: p.id, seed: p.seed, size: p.size, secondary: p.secondary,
      vx: p.vx, vy: p.vy, vz: p.vz, radius: p.radius, time: sim.time,
      crater: spec.crater * ratio, depth: spec.depth * ratio, reach: spec.reach * ratio,
      speed: spec.speed * (.55 + .45 * ratio), strength: (p.secondary ? .29 + .92 * ratio : 1) * (spec.power ?? 1) });
  }
}
