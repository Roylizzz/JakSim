import { rng } from './random.js';
import { CROWN } from './vfx-view.js';
import { nuclearCloudOf, nuclearRoll } from './nuclear-tuning.js';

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
    dx: 0, dz: 0, heat: 1, rotation: 0, feed: 0, spread: 0,
    domeHold: 1, ringMass: 0, ringEvap: 0, ringSpread: 0, ringVel: 0,
    collarDX: 0, collarDZ: 0 };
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
    const R = e.crater * .72 + c.stemR * 2.2;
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
      const grow = c.collarGrow || 0, tube = c.ringTube || c.stemR * .3;
      az = angle + .05 * c.rotation + .046 * turn;
      // Spread over the band (a tight pileus cap before the punch, a vortex collar after).
      const across = (jitter + .5 * (1 + Math.sin(roll))) % 1;
      const inner = c.ringIn || 0, outer = Math.max(inner + 1, c.ringOut || c.stemR * 1.4);
      r = inner + (outer - inner) * (.15 + .7 * across);
      y = (c.ringY ?? c.collarY) + (c.ringBulge || 0) * Math.exp(-((r / Math.max(1, c.ringBulgeR || 1)) ** 2)) + tube * .35 * turn;
      p.radius = Math.max(tube * 1.5, (outer - inner) * .24) * width;
      // Thermodynamic vaporization: inner hot rim & outer thin skirt thin smoothly first.
      const edgeBias = across < .22 ? .24 * (1 - across / .22) : across > .72 ? .18 * ((across - .72) / .28) : 0;
      const evap = smooth(((c.ringEvap || 0) + edgeBias - .22 - .44 * jitter) / .42);
      p.intensity = (c.ringOn || 0) * (c.ringMass ?? 0) * c.source * (1 - .82 * evap) / (1 + .45 * grow);
      intake = .99 * (1 - (c.collarWhite ?? 1));
      shade = .82 + .16 * turn;
      heat = c.glow * .18 + c.ember * .12;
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
    // Before lift-off the head is an incandescent hemispherical detonation dome
    // sitting flush on ground zero; once buoyant lift-off begins, it curls into
    // the toroidal vortex cap.
    const ct = 1 - 2 * level, st = Math.sqrt(Math.max(0, 1 - ct * ct));
    const hemiY = Math.abs(ct);
    const ball = c.span * (core ? .28 : .48);
    const domeY = ball * hemiY * .82;
    r = (ball * st) * (1 - c.roll) + (core ? R * .55 * jitter : ringR) * c.roll;
    y = (c.capY * .35 + domeY) * (1 - c.roll) + (core ? c.capY + c.minor * .35 : ringY) * c.roll;
    // Fill the dome over the hollow of the ring so the head is never a donut.
    p.radius = (core ? c.minor * .87 + R * .13 : c.minor * (.53 + .22 * jitter)) * width + c.spread * .08;
    if (c.roll < 1) p.radius = p.radius * c.roll + c.span * width * (core ? .48 : .34) * (1 - c.roll);
    p.intensity = .92 - .35 * t / p.life;
    // Crest and outer rim catch the light; the rolled-under lip and the
    // inner fold are deep creases.
    const s = Math.sin(phi), co = Math.cos(phi);
    shade = core ? .62 : unit(.58 + .4 * s + .2 * co);
    // Blazing uniform incandescence across the detonation dome; once the cap
    // lifts off and rolls, embers retreat into the dark soot folds.
    const domeHeat = (c.domeHold || 0) * 1.45;
    heat = domeHeat + (core ? c.glow * 1.45 + c.ember * 1.2 : c.glow * (.95 + .35 * Math.sin(spin * 2)) + c.ember * 1.6 * unit(.55 - shade));
  }
  // Ring and head positions are around the head axis, which has drifted
  // downwind; lower layers lean less.
  const drift = Math.min(1, Math.max(0, y) / Math.max(1, c.top)) ** 1.6;
  p.vy = (c.x - e.x) * drift + c.footX*(1-drift);
  p.vz = (c.z - e.z) * drift + c.footZ*(1-drift);
  if (collar && role === 2) {
    p.vy = c.collarDX || 0;
    p.vz = c.collarDZ || 0;
  }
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
  const { e } = c, scale = e.altitude, K = nuclearCloudOf(e);
  // Re-rolled when the ranges are edited, so a ?dev replay shows the change.
  if (!c.dice || c.dice.k !== K.stemMin + 7 * K.stemMax + 13 * K.layerMin + 17 * K.layerMax)
    c.dice = { ...nuclearRoll(e), k: K.stemMin + 7 * K.stemMax + 13 * K.layerMin + 17 * K.layerMax };
  if (c.tick !== tick) {
    c.tick = tick;
    weather(c);
    c.heat *= Math.exp(-dt * (K.heatDecay + .04 * c.rain));
    // Phase 1: Blazing hemispherical detonation dome sits flush on ground zero
    // (~2.3s localized / ~3.2s regional) before buoyant lift-off draws up the
    // stem and rolls the cap into a toroidal mushroom.
    const domeDur = Math.max(.1, K.domeDur);
    c.domeHold = 1 - smooth((t - domeDur * .55) / (domeDur * 1.15));
    const liftDrive = .22 + .78 * smooth((t - domeDur * .35) / (domeDur * .95));
    // Buoyancy relative to the neutral level (height 1): momentum carries
    // the head past it (overshoot), the stable layer above pushes it back.
    const above = Math.max(0, c.height - 1);
    c.speed += dt * (K.lift * c.growth * c.heat * liftDrive * (1 - c.height) - .9 * above - .34 * c.speed - 2 * c.speed * Math.abs(c.speed));
    c.height = Math.min(1.16, c.height + c.speed * dt);
    // At the neutral level the plume can only go sideways: the umbrella.
    c.spread += dt * scale * K.umbrella * Math.exp(-c.spread/(scale*.24)) * smooth((c.height - .82) / .18) * (.4 + .6 * c.heat);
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
    // The ring spins fast while hot, then settles into steady residual vortex roll.
    c.rotation += dt * (.20 + 1.1 * c.heat) * K.spin;
    // Feeding: buoyant core keeps climbing the stem throat continuously (never
    // stalling or reversing when head overshoot makes c.speed briefly negative).
    c.feed += dt * (.16 + 1.05 * Math.max(0, c.speed) + .38 * c.heat + .22 * c.domeHold);
    c.source = (1 - unit((t / e.lifetime - .54) / .44)) * (1 - .38 * c.rain);
    // Sedov-like fireball dome growth (~t^0.42): snaps explosively to a massive
    // blazing hemisphere on ground zero before buoyancy lifts it off.
    const ignition = (e.radius || 24) * K.fireball * Math.pow(-Math.expm1(-t * K.fireballRate), .44);
    c.span = ignition + scale * (.51 * c.growth * c.height + .12 * Math.sqrt(t / e.lifetime));
    // Toroidal roll-up & stem suction start ONLY as the glowing dome detaches.
    c.roll = smooth((t - domeDur * .72) / Math.max(.1, K.roll));
    c.wide = c.span*(1+(c.breadth-1)*c.roll) + c.spread;
    c.flat = c.span / c.wide;
    // Head centre, minor (tube) radius of the ring, column radius.
    c.minor = c.span * (.31-(e.regional ? .041 : .072)*c.roll) * (.6 + .4 * c.flat);
    // During dome hold (roll=0), keep center low near ground zero so the fireball
    // reads as an incandescent hemisphere grounded on the city, then rise cleanly.
    c.capY = scale * c.height + c.span * (.12 - .02 * c.roll);
    c.top = c.capY + Math.max(c.minor, c.span * .46 * (1 - c.roll));
    c.stemR = c.span * (c.dice.stem + .055 * c.heat) * Math.pow(Math.max(0, c.roll), 1.05);
    // Keep this shoulder anchor in step with mushField in post/dust-wake.js.
    c.collarY = c.capY - .9*c.minor - c.stemR*(.72 + .08*Math.sin(c.phase+c.feed*2.2));
    // Condensation layer (tight pileus -> curled vortex collar -> thermodynamic vaporization).
    // 1) Stagnation pileus forms snugly over the rising head (~0.52..0.95 headR, never a
    //    giant saucer appearing ahead of the cloud).
    // 2) Head punches through, driving a bounded radial outflow that decays by air drag
    //    so the vortex collar stays proportional (~1.18..1.52 headR max).
    // 3) Once the head climbs clear, adiabatic subsidence + dry-air entrainment + fireball
    //    radiation re-warm the parcel above dew point so all liquid condensate vaporizes
    //    completely (faster in dry air, slower in humid/rainy air) while drifting downwind
    //    at true layer-altitude wind shear.
    const layer = scale * c.dice.layer;
    const headTop = c.capY + c.minor, headR = c.wide * .57 + .5 * c.minor;
    const near = headTop - (layer - 1.25 * c.minor);
    if (c.ringT0 == null && near > 0 && c.roll > .25) {
      c.ringT0 = t;
      c.ringY = layer;
      c.ringBaseR = headR;
      c.collarDX = c.x - e.x;
      c.collarDZ = c.z - e.z;
    }
    if (c.ringT0 == null) {
      c.ringY = layer;
      c.collarAge = 0;
      c.collarGrow = 0;
      c.collarWhite = 1;
      c.ringOn = 0;
      c.ringMass = 0;
      c.ringEvap = 0;
      c.ringHole = 0;
      c.ringIn = 0;
      c.ringTube = c.minor * .22;
      c.ringOut = Math.max(c.ringTube * 2, headR * .52);
      c.ringBulge = 0;
      c.ringBulgeR = Math.max(1, headR * .85);
      c.ringBand = c.ringBaseOut = undefined;
    } else {
      const rAge = Math.max(0, t - c.ringT0);
      const refR = Math.max(c.ringBaseR || headR, headR * .92);
      // Punch-through progress: 0 while head domes the pileus, 1 once cap clears layer.
      const pen = smooth((headTop - layer - .15 * c.minor) / (1.15 * c.minor));
      const cleared = smooth((c.capY - c.minor * .35 - layer) / (1.25 * c.minor));
      // Ambient humidity factor (Jakarta tropical air ~0.68 dry, up to 1.25 rainy/overcast).
      const hum = .68 + .57 * unit((c.rain || 0) * 2.4);
      // Real layer-altitude wind advection & subtle updraft lift -> adiabatic subsidence.
      const layerWind = shear(c.ringY ?? layer);
      c.collarDX += dt * layerWind * (c.wx - c.twist * c.wz * .5);
      c.collarDZ += dt * layerWind * (c.wz + c.twist * c.wx * .5);
      const liftY = (1 - cleared) * .22 * c.minor * smooth(rAge / 2.2) - cleared * .16 * c.minor * smooth((rAge - 4) / 14);
      c.ringY = layer + liftY;
      // Divergent vortex outflow: a push during punch-through that drag decays,
      // then the cleared ring keeps widening outward along the humid layer as
      // wind & turbulent mixing stretch, dilute and evaporate it continuously
      // until it dissolves cleanly into thin air.
      const outPush = pen * (1 - cleared * .85) * K.ringPush;
      c.ringVel = (c.ringVel || 0) * Math.exp(-dt * .48) + outPush * dt;
      const windSpd = Math.hypot(c.wx || 0, c.wz || 0);
      const windMix = 1 + .06 * Math.min(12, windSpd);
      const drift = K.ringGrow * cleared * (0.48 + 0.52 * (1 - .45 * (c.ringEvap || 0))) * windMix / (1 + rAge / 115);
      // Smoothly decelerate only as it approaches ringMax so widening stays continuous during fade-out.
      const room = Math.max(1, refR * Math.max(K.ringBase, K.ringMax) - refR * K.ringBase);
      const rem = Math.max(0, 1 - (c.ringSpread || 0) / room);
      c.ringSpread = Math.min(room, (c.ringSpread || 0) + (c.ringVel + drift) * dt * Math.pow(rem, .65));
      c.collarGrow = unit(c.ringSpread / Math.max(1, refR * .48));
      // Tight pileus before punch (~0.52..0.94 headR), widening vortex collar after.
      const pileusOut = headR * (.52 + .42 * smooth(rAge / 2.4));
      c.ringHole = Math.max(c.ringHole || 0, pen * headR * .86);
      c.ringTube = c.minor * (.19 + .07 * pen) * (1 - .32 * (c.ringEvap || 0)) * K.ringTube;
      // Band width is fixed at punch-through scale; the ring's radius keeps widening.
      let band = Math.max(c.ringTube * 2.4, refR * K.ringBand);
      if (cleared > .5) band = c.ringBand ??= band;
      const baseOut = c.ringBand ? (c.ringBaseOut ??= refR * K.ringBase) : refR * K.ringBase;
      const collarOut = baseOut + c.ringSpread;
      c.ringOut = pileusOut * (1 - pen) + collarOut * pen;
      // An unbroken pileus veil until the head punches through.
      c.ringIn = Math.max(c.ringHole * (1 - cleared), (c.ringOut - band) * pen);
      c.ringOut = Math.max(c.ringIn + Math.max(2, c.ringTube * 1.6), c.ringOut);
      // Thermodynamic condensation/vaporization balance coupled with radial dilution
      // and wind entrainment: widens + shifts downwind + thins continuously to 0.
      const condRate = (1 - cleared * .94) * (.85 + .45 * hum) * (.35 + .65 * smooth(rAge / .7));
      const evapTau = K.evapTau * hum;
      const evapRate = (cleared * (1.12 + .35 * c.glow) * windMix + .08 * pen) / Math.max(8, evapTau);
      const prevMass = c.ringMass || 0;
      if (cleared < .85) {
        c.ringMass = unit(prevMass * Math.exp(-dt * evapRate * .42) + dt * .72 * condRate * (1 - prevMass));
        c.ringEvap = unit((c.ringEvap || 0) + dt * evapRate * (cleared > .2 ? .45 : .10) * (1 - (c.ringEvap || 0)));
      } else {
        // Pure first-order exponential decay; ringEvap tracks the exact evaporated water
        // fraction (mass conservation: ringMass + ringEvap -> 1 smoothly with zero snap).
        c.ringMass = prevMass * Math.exp(-dt * evapRate * 1.55);
        c.ringEvap = unit(Math.max(c.ringEvap || 0, 1 - c.ringMass));
      }
      if (cleared > .5 && c.ringMass < .0004) c.ringMass = 0;
      c.collarAge = c.ringEvap;
      c.collarWhite = 1;
      const appear = smooth((rAge - K.ringDelay) / Math.max(.05, K.ringFade));
      // Mass conservation on a widening circumference: optical density falls continuously
      // as both circumference grows (baseOut / ringOut) AND liquid condensate evaporates!
      const spreadDilute = Math.min(1, baseOut / Math.max(1, c.ringOut));
      c.ringOn = appear * Math.pow(unit(c.ringMass), .68) * (.22 + .78 * spreadDilute);
      // Smooth upward dome bulge of the pileus while draped over the emerging head.
      c.ringBulge = Math.max(0, headTop + c.minor * .65 - layer) * (1 - pen);
      c.ringBulgeR = headR * .92;
    }
    // Incandescence: blazing plasma during dome hold, bright molten orange through lift-off,
    // lingering deep red embers inside occluded folds long after.
    c.glow = Math.max(c.domeHold, Math.exp(-Math.max(0, t - domeDur * .4) / Math.max(.1, K.glowTau)));
    c.ember = .38 * Math.exp(-t / Math.max(.1, K.emberTau));
  }
}
