import { hash, rng } from './random.js';

export const STEP = 1 / 60;
export const PROFILES = Object.freeze({
  kecil: Object.freeze({ radius: 6, crater: 19, depth: 6, reach: 105, speed: 76, fragments: 3, flight: 2.7, drag: .115, slope: .49 }),
  besar: Object.freeze({ radius: 14, crater: 49, depth: 15, reach: 260, speed: 119, fragments: 6, flight: 3.6, drag: .082, slope: .36 }),
  raksasa: Object.freeze({ radius: 31, crater: 102, depth: 33, reach: 540, speed: 158, fragments: 11, flight: 4.5, drag: .051, slope: .25 }),
});

// Solve the same discrete drag/gravity recurrence as advance(), not a camera tween.
export function meteor(id, size, target, seed, time) {
  const spec = PROFILES[size], rand = rng(seed);
  const heading = rand() * Math.PI * 2, n = Math.round(spec.flight / STEP);
  const height = 166 * spec.flight + spec.radius * 2;
  const x = target.x - Math.cos(heading) * height * spec.slope;
  const z = target.z - Math.sin(heading) * height * spec.slope;
  const y = target.y + height, decay = Math.exp(-spec.drag * STEP);
  const travel = STEP * decay * (1 - decay ** n) / (1 - decay);
  const drop = 9.81 * STEP * (spec.flight - travel) / (1 - decay);
  const splits = [];
  for (let i = 0; i < spec.fragments; i++) {
    splits.push({ age: (.29 + .48 * (i + rand()) / spec.fragments) * spec.flight,
      direction: heading + (i % 2 ? -1 : 1) * (.7 + 1.7 * rand()),
      fraction: (.012 + .032 * rand()) * (i % 3 === 1 ? .14 : 1),
      lift: rand() * 47, kick: (30 + rand() * 65) * (1 + spec.radius * .026) });
  }
  return { id, seed, size, x, y, z, px: x, py: y, pz: z,
    vx: (target.x - x) / travel, vy: (target.y + spec.radius * .92 - y + drop) / travel,
    vz: (target.z - z) / travel, radius: spec.radius, mass: spec.radius ** 3,
    angle: heading, spin: (rand() + .7) * 2.2, heat: .08, born: time, secondary: false,
    splits, splitIndex: 0, decay };
}

function split(p, s, now) {
  const seed = hash(`${p.seed}/${p.splitIndex}`);
  const mass = p.mass * s.fraction;
  p.mass -= mass;
  p.radius = Math.cbrt(p.mass);
  const radius = Math.cbrt(mass);
  const ux = Math.cos(s.direction), uz = Math.sin(s.direction);
  const x = p.x + ux * (p.radius - radius), z = p.z + uz * (p.radius - radius);
  return { id: `${p.id}.${p.splitIndex}`, size: p.size, seed, x, y: p.y, z, px: x, py: p.y, pz: z,
    vx: p.vx + ux * s.kick, vy: p.vy + s.lift, vz: p.vz + uz * s.kick,
    angle: p.angle, spin: (seed & 1 ? 1 : -1) * (3 + seed % 7), radius, mass,
    born: now, secondary: true, heat: p.heat, decay: Math.exp(-STEP * (.18 + .15 / radius)) };
}

export function advance(sim, publish) {
  const all = sim.projectiles;
  for (let i = all.length - 1; i >= 0; i--) {
    const p = all[i], spec = PROFILES[p.size], age = sim.time - p.born;
    p.px = p.x; p.py = p.y; p.pz = p.z;
    p.vx *= p.decay; p.vz *= p.decay; p.vy = p.vy * p.decay - 9.81 * STEP;
    p.x += p.vx * STEP; p.y += p.vy * STEP; p.z += p.vz * STEP;
    p.angle += p.spin * STEP;
    const flow = Math.hypot(p.vx, p.vy, p.vz) / 190;
    p.heat += (Math.min(1, flow ** 3 * 1.65) - p.heat) * STEP * 3;
    p.radius = Math.max(0, p.radius - STEP * p.heat * (p.secondary ? .39 : .11));
    p.mass = p.radius ** 3;
    if (p.radius < .42 || age > 12) { all.splice(i, 1); continue; }
    const hit = sim.sweep({ x: p.px, y: p.py, z: p.pz }, p, p.radius);
    if (!hit) {
      const s = p.splits?.[p.splitIndex];
      if (s && age >= s.age) {
        p.splitIndex++;
        all.push(split(p, s, sim.time));
      }
      continue;
    }
    all.splice(i, 1);
    if (!sim.inside(hit.x, hit.z)) continue;
    const ratio = p.secondary ? Math.min(.32, p.radius / spec.radius * .8) : 1;
    publish({ ...hit, id: p.id, seed: p.seed, size: p.size, secondary: p.secondary,
      vx: p.vx, vy: p.vy, vz: p.vz, radius: p.radius, time: sim.time,
      crater: spec.crater * ratio, depth: spec.depth * ratio, reach: spec.reach * ratio,
      speed: spec.speed * (.55 + .45 * ratio), strength: p.secondary ? .29 + .92 * ratio : 1 });
  }
}
