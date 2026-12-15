import { rng } from './random.js';
import { CROWN } from './vfx-view.js';

const tau = Math.PI * 2;
// Live thermal columns by event, read by optics to light the city.
export const COLUMNS = new WeakMap();
const unit = x => Math.min(1, Math.max(0, x));
const smooth = x => (x = unit(x), x * x * (3 - 2 * x));

// One thermal per event, drawn as four coupled layers that share its
// buoyancy and displacement:
//   base      dirty, dense skirt of dust and debris converging on the foot;
//   stem      a thick rising column, fed continuously from the base;
//   shoulder  where the column flares and starts to roll into the head;
//   cap       a toroidal vortex ring: up through the middle, out over the
//             crest, down the outside and back in under the rim.
// Each billow also carries a column-scale occlusion (creases and the cap's
// underside dark, crests and rims bright), which the shader combines with
// its own per-billow self-shadowing.
const ROLES = [[.13, 0], [.27, 1], [.15, 2], [.45, 3]];
export function seedThermal(e, lite, emit, reserve) {
  const n = lite ? 104 : 208, random = rng(e.seed ^ 0x6729);
  const column = { e, tick: -1, x: e.x, z: e.z, height: 0, speed: 0,
    phase: random()*tau, twist: random()-.5, growth: .91+.18*random(),
    footX: 0, footZ: 0, footVX: 0, footVZ: 0, volume: false,
    dx: 0, dz: 0, heat: 1, rotation: 0, feed: 0, spread: 0 };
  const shape = rng(e.seed ^ 0x9845);
  // Class II has more overhang, not a different silhouette. Broadening the
  // ring and skewing its lobes too far opens gaps in the fallback billows.
  column.skew = e.regional ? .065+.055*shape() : .05;
  column.breadth = e.regional ? 1.11+.065*shape() : .98;
  column.growth *= e.regional ? 1.07+.14*shape() : 1;
  reserve(n);
  COLUMNS.set(e, column);
  let i = 0;
  for (const [share, role] of ROLES) {
    const m = Math.round(n * share);
    const rim = role === 2 ? Math.round(m * .64) : 0;
    for (let k = 0; k < m && i < n; k++, i++) {
      const p = emit(CROWN, e.x, e.y, e.z, 0, 0, 0, 1, e.lifetime, 0);
      if (!p) return column;
      const collar = k < rim;
      p.event = { column, role, stem: role < 3, core: k % 6 === 1, collar,
        angle: collar ? tau*k/rim : k * 2.39996, phase: tau * random(), level: (k + .5) / m, jitter: random(),
        width: (.8 + .4 * random()) * (lite ? 1.26 : 1) };
    }
  }
  return column;
}

export function circulate(p, dt, tick, weather, shear, reduced) {
  const { column: c, role, core, collar, angle, phase, level, jitter, width } = p.event;
  const { e } = c, t = p.age, scale = e.altitude;
  advanceColumn(c,t,dt,tick,weather,shear);
  const spin = phase + c.rotation * (.9 + .2 * jitter);
  const wob = .08 * Math.sin(angle * 3 + c.rotation * .5) + .05 * Math.sin(angle * 7 - c.rotation);
  let r, y, az = angle + .15 * Math.sin(spin), shade, heat, intake = 0;
  const neck = c.capY - c.minor * .9;
  if (role === 0) {
    // Base: dust spirals in toward the foot and starts to climb.
    const u = (level + c.feed * .6) % 1;
    const R = e.crater * .5 + c.stemR * 1.6;
    r = (R * (1.25 - .9 * u) + c.span * .06 * Math.sin(spin)) * (1 + wob);
    y = c.stemR * (.15 + .9 * u * u) + e.depth * -.3 * (1 - u);
    az += 1.6 * u;
    p.radius = c.span * width * (.24 + .1 * (1 - u)) + e.crater * .06;
    p.intensity = c.roll * unit(u * 20) * unit((1 - u) * 8) * c.source * .95;
    shade = .55 + .25 * u; heat = c.glow * .2 * (1 - u); intake = .85 - .4 * u;
  } else if (role === 1) {
    // Stem: a continuous, thick column; inner material rises fastest.
    const u = (level + c.feed * (core ? 1.3 : 1)) % 1;
    y = c.stemR * .8 + (neck - c.stemR * .8) * u;
    r = c.stemR * (core ? .25 : .55 + .45 * jitter) * (1 + .5 * wob) * (1 + .25 * u);
    az += 2.6 * u + .4 * c.rotation;
    p.radius = c.stemR * width * (core ? 1.1 : .95) + c.span * .05;
    p.intensity = c.roll * unit(u * 14) * unit((1 - u) * 10) * c.source;
    // Lit on the side facing out, shadowed in its own core and under the head.
    shade = (core ? .5 : .7 + .3 * Math.cos(spin)) * (1 - .45 * smooth((u - .6) / .4));
    heat = c.glow * (core ? .8 : .35) * (1 - .6 * u) + c.ember * .3;
    intake = .3 * (1 - u);
  } else if (role === 2) {
    // Shoulder: the column flares along a curved path into the ring's
    // inner underside, so stem and head read as one body.
    if (collar) {
      // Reuse shoulder billows for the pale roll under the lip. Its inside
      // always overlaps the stem; it never hangs halfway down the column.
      const roll = spin + angle, turn = Math.sin(roll);
      az = angle + .3 * c.rotation + .046 * turn;
      r = c.stemR * (1.74 + .14 * Math.cos(roll));
      y = c.collarY + c.stemR * .17 * turn;
      p.radius = c.stemR * .82 * width;
      p.intensity = c.roll * c.source;
      shade = .8 + .18 * turn;
      heat = c.glow * .29 + c.ember * .24;
    } else {
      const u = (level + c.feed * .8) % 1, f = u * u * (3 - 2 * u);
      const R = c.wide * .42;
      r = (c.stemR * .8 + (R - c.minor * .6 - c.stemR * .8) * f) * (1 + wob);
      y = neck + (c.capY - c.minor * .35 - neck) * Math.sqrt(u);
      az += 1.2 * u + .3 * c.rotation;
      p.radius = (c.stemR * .78 + c.minor * .34 * f) * width;
      p.intensity = c.roll * unit(u * 10) * unit((1-u) * 10) * c.source;
      shade = .32 + .25 * u;
      heat = c.glow * .49 + c.ember * .89 * (1 - u * .5);
      intake = .15 * (1 - u);
    }
  } else {
    // Cap: a vortex ring. phi turns so material rises through the centre
    // (inner side) and sinks on the outside.
    // Low-discrepancy angles cover the rim even with the lite budget.
    // Billboards have their own radius: keep the centres inside the cap
    // so the lower row cannot bury the collar when viewed from a street.
    const R = c.wide * .46;
    const phi = angle * .558 + .22 * Math.sin(phase) + c.rotation * (.96 + .08 * jitter);
    const tube = c.minor * (.78 + .21 * jitter) * (1 + .6 * wob);
    const ringR = R + Math.cos(phi) * tube;
    const ringY = c.capY + Math.sin(phi) * tube * (.42 + .19 * c.flat);
    // Before the ring forms the head is a fireball: points in a ball.
    const ct = 1 - 2 * level, st = Math.sqrt(Math.max(0, 1 - ct * ct));
    const ball = c.span * (core ? .25 : .5);
    r = (ball * st) * (1 - c.roll) + (core ? R * .55 * jitter : ringR) * c.roll;
    y = (c.capY + ball * ct * .8) * (1 - c.roll) + (core ? c.capY + c.minor * .35 : ringY) * c.roll;
    // Fill the dome over the hollow of the ring so the head is never a donut.
    p.radius = (core ? c.minor * .87 + R * .13 : c.minor * (.53 + .22 * jitter)) * width + c.spread * .08;
    if (c.roll < 1) p.radius = p.radius * c.roll + c.span * width * (core ? .5 : .36) * (1 - c.roll);
    p.intensity = .9 - .35 * t / p.life;
    // Crest and outer rim catch the light; the rolled-under lip and the
    // inner fold are deep creases.
    const s = Math.sin(phi), co = Math.cos(phi);
    shade = core ? .62 : unit(.58 + .4 * s + .2 * co);
    // Fresh incandescence everywhere at first; later the embers survive
    // only in the occluded folds, under soot.
    heat = core ? c.glow * 1.45 + c.ember * 1.2 : c.glow * (.95 + .35 * Math.sin(spin * 2)) + c.ember * 1.6 * unit(.55 - shade);
  }
  // Ring and head positions are around the head axis, which has drifted
  // downwind; lower layers lean less.
  const drift = Math.min(1, Math.max(0, y) / Math.max(1, c.top)) ** 1.6;
  p.vy = (c.x - e.x) * drift + c.footX*(1-drift);
  p.vz = (c.z - e.z) * drift + c.footZ*(1-drift);
  p.x = e.x + p.vy + Math.cos(az) * r;
  p.z = e.z + p.vz + Math.sin(az) * r;
  p.y = e.y + y;
  p.heat = (reduced ? .22 : .62) * (c.heat ** 3 * (role === 3 ? (core ? 1.45 : 1) : .46) + heat);
  if (role === 3) p.heat *= 1 - (e.regional ? .27 : .14) * c.roll;
  // CROWN: bit 6 selects the coarser Class II grain; bit 5 marks the
  // collar. The lower 5 bits are occlusion and the fraction is dirt.
  p.haze = (e.regional ? 64 : 0) + (collar ? 32 : 0) + Math.round(unit(shade) * 31) + Math.min(.99, intake);
}

// Advance independently of sprite-pool eviction so a later event cannot
// freeze an older raymarched cloud.
export function advanceColumn(c,t,dt,tick,weather,shear) {
  const { e } = c, scale = e.altitude;
  if (c.tick !== tick) {
    c.tick = tick;
    weather(c);
    c.heat *= Math.exp(-dt * (.095 + .04 * c.rain));
    // Buoyancy relative to the neutral level (height 1): momentum carries
    // the head past it (overshoot), the stable layer above pushes it back.
    const above = Math.max(0, c.height - 1);
    c.speed += dt * (.081 * c.growth * c.heat * (1 - c.height) - .9 * above - .34 * c.speed - 2 * c.speed * Math.abs(c.speed));
    c.height = Math.min(1.16, c.height + c.speed * dt);
    // At the neutral level the plume can only go sideways: the umbrella.
    c.spread += dt * scale * .026 * Math.exp(-c.spread/(scale*.24)) * smooth((c.height - .82) / .18) * (.4 + .6 * c.heat);
    // A continuously fed base relaxes toward the moving air, while the
    // older material above it integrates the full wind history.
    const spin = c.phase + t*.36;
    const vx = c.wx + Math.sin(spin)*1.7, vz = c.wz + Math.cos(spin*.8)*1.7;
    const drag = -Math.expm1(-dt*.56);
    c.footVX += (vx-c.footVX)*drag; c.footVZ += (vz-c.footVZ)*drag;
    c.footX += dt*(c.footVX-.08*c.footX);
    c.footZ += dt*(c.footVZ-.08*c.footZ);
    const wind = shear(scale * c.height) * (1 - c.heat);
    const blend = -Math.expm1(-dt * .36);
    c.dx += (wind * (c.wx-c.twist*c.wz) - c.dx) * blend;
    c.dz += (wind * (c.wz+c.twist*c.wx) - c.dz) * blend;
    c.x += c.dx * dt;
    c.z += c.dz * dt;
    // The ring spins fast while hot, then slows as it cools and mixes.
    c.rotation += dt * (.12 + 1.1 * c.heat) * (e.regional ? .78 : 1);
    // Feeding: material keeps climbing the stem, fastest while it is hot.
    c.feed += dt * (.035 + .9 * c.speed + .05 * c.heat);
    c.source = (1 - unit((t / e.lifetime - .54) / .44)) * (1 - .38 * c.rain);
    const ignition = (e.radius || 24) * 2.4 * Math.sqrt(-Math.expm1(-t * 3.4));
    c.span = ignition + scale * (.51 * c.growth * c.height + .12 * Math.sqrt(t / e.lifetime));
    c.roll = unit((t - .68) / 5);
    c.wide = c.span*(1+(c.breadth-1)*c.roll) + c.spread;
    c.flat = c.span / c.wide;
    // Head centre, minor (tube) radius of the ring, column radius.
    c.minor = c.span * (.31-(e.regional ? .041 : .072)*c.roll) * (.6 + .4 * c.flat);
    c.capY = scale * c.height + c.span * (.32 - .22*c.roll);
    c.top = c.capY + c.minor;
    c.stemR = c.span * ((e.regional ? .19 : .168) + .055 * c.heat) * Math.sqrt(c.roll);
    // Keep this shoulder anchor in step with mushField in post/dust-wake.js.
    c.collarY = c.capY - .9*c.minor - c.stemR*(.72 + .08*Math.sin(c.phase+c.feed*2.2));
    // Incandescence: white-hot at ignition, orange by 3 s, dull red by 10 s;
    // a residual glow survives deep inside the ring long after.
    c.glow = Math.exp(-t / (e.regional ? 22 : 16));
    c.ember = .35 * Math.exp(-t / (e.regional ? 90 : 60));
  }
}
