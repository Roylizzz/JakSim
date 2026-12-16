// Live nuclear tables for the ?dev panel (src/ui/meteor-dev.js), the same
// pattern as the meteor ones: frozen defaults, a mutable live copy per size.
//
// PROFILE: the event itself (simulation.js DISASTERS shares these objects).
//   reach: the heavy-damage zone the front, surge and audio are scaled to.
//   outer: where overpressure has decayed to the light-damage tail (roofs,
//   glazing, infill). Blast overpressure falls smoothly with distance; it
//   has no edge at the zone it flattened (Glasstone and Dolan 1977: the
//   light-damage radius is several times the heavy-damage radius).
//   power scales the event energy (pressure, blast wind, heat, shake);
//   fires the share of the fire pool the mass fires may take (0..1).
//   shockBlur / shockLife: strength and duration of the shock refraction.
// CLOUD: the fireball and mushroom column (nuclear-cloud.js advanceColumn).
//   stem and layer are ranges: each detonation rolls its stem thickness and
//   condensation-layer height from its seed (Alex: .110-.160, .66-.76).
//   ringGrow: how fast the condensation ring keeps widening after the head
//   punches through (m/s), while it evaporates; its band does not thicken.
// SWEEP: the base surge and afterwind (nuclear-blast.js blastFlow, the
//   dust-wake.js ground field): out from ground zero, then drawn back in.
const PROFILE = Object.freeze({
  // Alex's tuning (2026-12-16): localized radius 38.5 with fireball 5.2,
  // reach 740, outer 2770, power 2.1, crater 223; regional crater 273,
  // reach 1530, outer 4460, power 2.75; every size shock blur 2.6 for 18.4 s.
  localized: Object.freeze({ nuclear: true, radius: 38.5, crater: 223, depth: 38, reach: 740, outer: 2770, speed: 138,
    fragments: 0, altitude: 520, lifetime: 180, power: 2.1, fires: 1, shockBlur: 2.6, shockLife: 18.4 }),
  regional: Object.freeze({ nuclear: true, regional: true, radius: 44, crater: 273, depth: 52, reach: 1530, outer: 4460, speed: 160,
    fragments: 0, altitude: 940, lifetime: 420, power: 2.75, fires: 1, shockBlur: 2.6, shockLife: 18.4 }),
});
// Condensation ring shape and timing (nuclear-cloud.js), Alex's ?dev knobs:
//   ringDelay/ringFade  seconds before it shows once the head reaches the
//                       layer, and how long it takes to come in;
//   ringBase/ringMax    collar radius at punch-through and the widest it
//                       spreads to, both x head radius;
//   ringBand/ringTube   band width (x head radius) and tube thickness (x).
const RING = Object.freeze({ ringDelay: 0, ringFade: 1.8, ringBase: 1.14, ringMax: 2.85, ringBand: .42, ringTube: 1 });
const CLOUD = Object.freeze({
  localized: Object.freeze({ domeDur: 2.3, fireball: 5.2, fireballRate: 3.1, lift: .088, heatDecay: .095,
    umbrella: .026, spin: 1, stemMin: .11, stemMax: .16, layerMin: .66, layerMax: .76, ringPush: 11, ringGrow: 11,
    evapTau: 28, glowTau: 18, emberTau: 65, roll: 4.8, ...RING }),
  regional: Object.freeze({ domeDur: 3.2, fireball: 4.2, fireballRate: 2.6, lift: .088, heatDecay: .095,
    umbrella: .026, spin: .78, stemMin: .11, stemMax: .16, layerMin: .66, layerMax: .76, ringPush: 15, ringGrow: 16,
    evapTau: 42, glowTau: 24, emberTau: 95, roll: 5.8 , ...RING }),
});
// With the GPU fluid (nuclear-volume.js, desktop) the same keys drive a
// solved flow: surge the blast-wind push, head its depth, turbulence the
// vorticity, lobes how unevenly bearings run, dust the scour, inflow the
// heat the stem foot injects (its buoyant rise is what pulls the afterwind
// back in), updraft that column's lift, feed its width, drawDelay/drawLife
// its timing. buoyancy, load, settle*, deposit, cool, life are the fluid's
// own (as meteor-volume.js). The 2.5D dust-wake.js grid stays the fallback.
// The street-level surge (surge-layer.js): reduced gravity (x g) of the
// dense current, drag, loft into the 3D air, coupling to that air, speed
// and depth limits, scour (x the 3D front scour) and drawn density.
const SURGE = Object.freeze({ surgeG: .35, surgeDrag: .35, surgeLoft: .04, surgeCouple: .9, surgeMaxV: 90,
  surgeMaxH: 45, surgeScour: 1.6, surgeDensity: 1.2 });
const SWEEP = Object.freeze({
  localized: Object.freeze({ surge: 80, lobes: .22, head: 110, turbulence: 7, dust: 1,
    inflow: 15, updraft: 13, drawDelay: 1.1, drawLife: 70, feed: 2.2,
    buoyancy: 1.1, load: 1.8, settleFine: .12, settleCoarse: 1.4, deposit: .8, cool: 45, life: 150, ...SURGE }),
  regional: Object.freeze({ surge: 110, lobes: .22, head: 140, turbulence: 9, dust: 1,
    inflow: 22, updraft: 18, drawDelay: 1.1, drawLife: 110, feed: 2.2,
    buoyancy: 1.1, load: 1.8, settleFine: .1, settleCoarse: 1.3, deposit: .7, cool: 70, life: 300, ...SURGE }),
});
const copy = table => Object.freeze(Object.fromEntries(Object.entries(table).map(([k, v]) => [k, { ...v }])));
export const NUCLEAR_PROFILE_DEFAULTS = PROFILE;
export const NUCLEAR_PROFILES = copy(PROFILE);
export const NUCLEAR_CLOUD_DEFAULTS = CLOUD;
export const NUCLEAR_CLOUD = copy(CLOUD);
export const NUCLEAR_SWEEP_DEFAULTS = SWEEP;
export const NUCLEAR_SWEEP = copy(SWEEP);
export const nuclearCloudOf = e => NUCLEAR_CLOUD[e.regional ? 'regional' : 'localized'];
export const nuclearSweepOf = e => NUCLEAR_SWEEP[e.regional ? 'regional' : 'localized'];
// This detonation's own stem thickness and condensation-layer height in
// [min, max], deterministic per seed. A reversed range reads as its bounds.
export function nuclearRoll(e) {
  const K = nuclearCloudOf(e);
  let h = Math.imul((e.seed ?? 0) ^ 0x2f6b9e1d, 2654435761) >>> 0;
  const r = () => (h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0, (h >>> 8) / 16777216);
  const pick = (a, b) => Math.min(a, b) + r() * Math.abs(b - a);
  return { stem: pick(K.stemMin, K.stemMax), layer: pick(K.layerMin, K.layerMax) };
}
