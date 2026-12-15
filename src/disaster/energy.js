// One impact energy model, many response channels. Size (crater), impact
// steepness and surface set every channel, so a giant strike is not a small
// one with a longer radius: it hits harder at the same relative distance,
// holds its pressure longer, throws more and shakes deeper. Gameplay tuning,
// not a hydrocode.

const clamp01 = x => Math.min(1, Math.max(0, x));

// 0 for a kecil primary, 1 for a raksasa; fragments fall below 0.
export const sizeOf = e => e.nuclear ? (e.regional ? 1 : .62) : Number.isFinite(e.crater) ? clamp01((e.crater - 19) / 83) : .36;

export function impactEnergy(e) {
  const s = sizeOf(e), base = e.strength ?? 1;
  const v = Math.hypot(e.vx || 0, e.vy || 0, e.vz || 0);
  // Share of the velocity driven into the ground. Oblique strikes spend more
  // of it downrange (see pressure()), steep ones couple into the rock.
  const steep = v > 0 ? Math.abs(e.vy || 0) / v : .7;
  const wet = !!e.water;
  return {
    s, steep,
    seismic: base * (.4 + .6 * s) * (wet ? .55 : 1) * (.6 + .4 * steep),
    peak: base * (.78 + .5 * s ** .8),          // kecil .78, besar ~1.0, raksasa 1.28
    decay: 1.55 - .75 * s,                       // falloff exponent: flatter when big
    duration: .45 + 1.6 * s ** .8,               // positive phase, seconds
    wind: base * (.6 + .7 * s) * (wet ? .8 : 1), // blast wind momentum behind the front
    thermal: wet ? 0 : base * (.5 + .5 * s) * (.7 + .3 * steep),
    ejecta: base * (.5 + .8 * s) * (wet ? .4 : 1) * (.5 + .5 * steep),
    travel: 1.9 + 3.6 * s ** .9,                 // seconds for the front to reach e.reach
  };
}

const energyOf = e => e.energy ??= impactEnergy(e);

// The front leaves violently and decelerates as it spreads: R grows with
// sqrt(t) (Sedov-like), not at a constant speed.
// Events without a crater size (bare fronts) keep a constant speed.
const sized = e => Number.isFinite(e.crater) && !e.chainDepth;

export function frontRadius(e, age) {
  if (!(age > 0)) return 0;
  return sized(e) ? e.reach * Math.sqrt(age / energyOf(e).travel) : age * e.speed;
}

// Seconds after contact at which the pressure front reaches distance d.
export function arrival(e, d) {
  return sized(e) ? energyOf(e).travel * (d / e.reach) ** 2 : d / e.speed;
}

// Animation clocks share the same expanding front. The wind trails the
// pressure pulse, then ground material lifts into the passing flow.
export function gustLag(e, d) {
  return e.nuclear ? .12 + .24 * clamp01(d / e.reach) : 0;
}

// The dust surge is heavier and slower: it leaves behind the front, keeps
// rolling after the pressure has passed, and lasts longest.
export function dustArrival(e, d) {
  if (e.nuclear) return arrival(e,d) + gustLag(e,d) + .22 + .65 * clamp01(d / e.reach);
  return 1.8 * arrival(e, d) + .35 + .4 * energyOf(e).s;
}

// Peak overpressure (normalised; >1 only for the heaviest strikes) at x,z.
export function peakPressure(e, x, z) {
  const dx = x - e.x, dz = z - e.z, d = Math.hypot(dx, dz);
  if (d >= e.reach) return 0;
  const E = energyOf(e);
  const vx = e.vx || 0, vz = e.vz || 0;
  const alignment = (dx * vx + dz * vz) / Math.max(1, d * Math.hypot(vx, vz));
  const f = d / e.reach;
  if (e.nuclear) {
    // Fictional gameplay weights. Class II varies the response of adjacent
    // blocks coherently while retaining the same bounded event footprint.
    const phase = ((e.seed ?? 0) % 997)*.061;
    const variation = Math.sin(phase+3*Math.atan2(dz,dx));
    const weight = e.regional ? 1.09+.065*variation : 1;
    return Math.min(1.4, E.peak*weight*(1-f)**.75*(1+.9*(1-f)**3));
  }
  return Math.min(1.4, E.peak * (1 - f) ** E.decay * (1 + (.24 + .3 * (1 - E.steep)) * f * alignment));
}
