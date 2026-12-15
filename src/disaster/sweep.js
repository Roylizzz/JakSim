import { arrival } from './energy.js';

// The ground surge is a density current carried behind the shock, not dust
// raised where the shock passes: its head slows as it spreads (r ~ t^0.55),
// so it visibly travels across the district for tens of seconds while the
// pressure front has long gone by.
export const SURGE_K = .55;
export const surgeTime = e => e.regional ? 24 : 16;
export const surgeRadius = (e, age) => e.reach*Math.min(1, Math.max(0, age/surgeTime(e))**SURGE_K);
export const surgeArrival = (e, d) => Math.max(arrival(e, d), surgeTime(e)*Math.min(1, d/e.reach)**(1/SURGE_K));


const lag = e => e.regional ? 1.25 : .68;
const fraction = e => e.regional ? .68 : .53;
export const innerSurge = (e, age) => surgeRadius(e, age-lag(e))*fraction(e);
export function sweepArrival(e, distance, inner = false) {
  if (!inner) return surgeArrival(e,distance);
  if (distance > e.reach*fraction(e)) return Infinity;
  return lag(e)+surgeArrival(e,distance/fraction(e));
}

// Reuse the sorted contact list. Each pass gets its own cursor and only
// visits the part of the city reached by that pass.
export function enqueueSweeps(queue, front) {
  queue.push(front);
  const e = front.event;
  if (!e.nuclear || e.secondary) return;
  for (const inner of [false,true]) {
    const reach = e.reach*(inner ? fraction(e) : 1);
    let end = front.hits.length;
    while (end && front.hits[end-1].distance > reach) end--;
    if (end) queue.push({ ...front, end, inner, gain: inner ? .66 : .84 });
  }
}
export function radiusAt(sim, f) {
  if (!f.gain) return sim.wave(f.event);
  const age = sim.time-f.event.time;
  if (f.inner && age <= lag(f.event)) return -1;
  return Math.min(sim.wave(f.event), (f.inner ? innerSurge : surgeRadius)(f.event,age));
}
