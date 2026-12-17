// One impact energy model, many response channels. Size (crater), impact
// steepness and surface set every channel, so a giant strike is not a small
// one with a longer radius: it hits harder at the same relative distance,
// holds its pressure longer, throws more and shakes deeper. Gameplay tuning,
// not a hydrocode.

const clamp01 = x => Math.min(1, Math.max(0, x));

// 0 for a kecil primary, 1 for a raksasa; fragments fall below 0.
export const sizeOf = e => e.nuclear ? (e.regional ? 1 : .62) : Number.isFinite(e.crater) ? clamp01((e.crater - 19) / 83) : .36;

// One footprint per meteor strike, shared by every responder so the city
// answers the sweep the same way at every size: whatever the ground sweep
// crosses is felled (GPU forest in damage-view.js, CPU records in
// vegetation.js); inside the thermal zone near the crater foliage browns to
// char and trees catch, standing or down.
export const meteorFellRadius = e => e.reach * .95;
export const meteorThermalRadius = e => Math.max((e.crater || 19) * 2.4, e.reach * (.42 + .30 * sizeOf(e)));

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
    travel: (e.implode && !e.emergenceOnly) ? Math.max(.18, Math.min(.55, (e.reach || 200) / 520)) : (1.9 + 3.6 * s ** .9),
  };
}

const energyOf = e => e.energy ??= impactEnergy(e);

// The front leaves violently and decelerates as it spreads: R grows with
// sqrt(t) (Sedov-like), not at a constant speed.
// Events without a crater size (bare fronts) keep a constant speed.
const sized = e => Number.isFinite(e.crater) && !e.chainDepth;

// Past the heavy zone (outer only) the shock has weakened toward an acoustic
// wave: it stops decelerating and runs on at the speed it reached the zone's
// edge, never below SHOCK_FLOOR, so the tail is reached seconds later, not
// minutes.
const SHOCK_FLOOR = 140;
const tailSpeed = e => Math.max(SHOCK_FLOOR, e.reach / (2 * energyOf(e).travel));
export function frontRadius(e, age) {
  if (!(age > 0)) return 0;
  if (!sized(e)) return age * e.speed;
  const T = energyOf(e).travel;
  if (!e.outer || age <= T) return e.reach * Math.sqrt(age / T);
  return e.reach + (age - T) * tailSpeed(e);
}

// Seconds after contact at which the pressure front reaches distance d.
export function arrival(e, d) {
  if (!sized(e)) return d / e.speed;
  const T = energyOf(e).travel;
  if (!e.outer || d <= e.reach) return T * (d / e.reach) ** 2;
  return T + (d - e.reach) / tailSpeed(e);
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
// Nuclear overpressure: the near-field shape inside TAIL_F of reach, then a
// power-law decay (~r^-1.5, the regime between the strong shock and the
// acoustic limit) that tapers to zero only at outer.
const TAIL_F = .6, TAIL_N = 1.5;
const nearNuclear = f => (1 - f) ** .75 * (1 + .9 * (1 - f) ** 3);
export function nuclearProfile(e, d) {
  const f = d / e.reach, F = (e.outer ?? e.reach) / e.reach;
  if (f >= F) return 0;
  if (f <= TAIL_F || !e.outer) return f >= 1 ? 0 : nearNuclear(f);
  const taper = 1 - clamp01((f - .78 * F) / (.22 * F)) ** 2;
  return nearNuclear(TAIL_F) * (TAIL_F / f) ** TAIL_N * taper;
}

export function peakPressure(e, x, z) {
  const dx = x - e.x, dz = z - e.z, d = Math.hypot(dx, dz);
  if (d >= (e.nuclear && e.outer ? e.outer : e.reach)) return 0;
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
    // Class II is a larger yield, not the same blast drawn bigger: higher
    // overpressure at the same relative distance, a longer heavy zone.
    return Math.min(1.4, E.peak*weight*nuclearProfile(e, d)*(e.regional ? 1.15 : 1));
  }
  return Math.min(1.4, E.peak * (1 - f) ** E.decay * (1 + (.24 + .3 * (1 - E.steep)) * f * alignment));
}
