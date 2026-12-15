import { hash } from './random.js';

export const ROAD_PIER_SPACING = 30;
export const ROAD_DECK_HEIGHT = 2.5;
const kind = 'roadDeck';
const mm = n => Math.round(n * 100);

function canon(e, s) {
  return e.rev ? (e.sEnd ?? e.pl.L) - s : (e.sStart ?? 0) + s;
}
function along(e, s) {
  return e.rev ? (e.sEnd ?? e.pl.L) - s : s - (e.sStart ?? 0);
}
function owner(e) {
  return e.r?.id ?? e.i;
}

// Use the full road's chainage, not the per-direction routing edge origin.
// Reversed edges and neighbouring chunks then share exact span boundaries.
export function roadBayStations(e) {
  const L = e.pl.L, phase = (hash(String(owner(e))) % 1000) / 1000 * ROAD_PIER_SPACING;
  const begin = Math.min(canon(e, 0), canon(e, L)), end = begin + L;
  const out = [0, L];
  const first = Math.ceil((begin - phase) / ROAD_PIER_SPACING);
  for (let t = phase + first * ROAD_PIER_SPACING; t < end; t += ROAD_PIER_SPACING) {
    const s = along(e, t);
    if (s > 1 && s < L - 1) out.push(s);
  }
  return out.sort((a, b) => a - b);
}

export function roadDeckCut(e, a, b, halfWidth) {
  const p = (s, out = [0, 0, 0, 0]) => { e.pl.atInto(s, out); return out; };
  const ca = canon(e, a), cb = canon(e, b);
  const level = Math.round(e.yat((a + b) * .5) * 2);
  // Source layer is part of the span key even when the way ID is reused.
  const key = `${mm(Math.min(ca, cb))}:${mm(Math.max(ca, cb))}:${level}`;
  const boxes = [];
  function add(s0, s1, depth) {
    const t = (s0 + s1) * .5, [x, z] = p(t), y = e.yat(t);
    if (!(y > ROAD_DECK_HEIGHT)) return;
    const start = p(s0), end = p(s1), y0 = e.yat(s0), y1 = e.yat(s1);
    const vx = end[0] - start[0], vz = end[1] - start[1], L = Math.hypot(vx, vz);
    if (L < .1) return;
    const tx = vx / L, tz = vz / L;
    const bend = Math.abs((x - start[0]) * tz - (z - start[1]) * tx);
    const slope = (y1 - y0) / L;
    // A long straight span consumes one GPU entry, regardless of how many
    // visual fragments fall. Only a curved/vertical-transition span splits.
    if (depth < 4 && (bend > .3 || Math.abs(y - (y0 + y1) * .5) > .2 || (y0 > ROAD_DECK_HEIGHT) !== (y1 > ROAD_DECK_HEIGHT))) {
      add(s0, t, depth + 1);
      add(t, s1, depth + 1);
    } else {
      boxes.push({ x, y, z, tx, tz, slope, halfWidth: halfWidth + bend, halfLength: L * .5 + .25 });
    }
  }
  add(a, b, 0);
  return { owner: owner(e), key, level, boxes };
}

function contains(box, x, y, z, pad) {
  const dx = x - box.x, dz = z - box.z, u = dx * box.tx + dz * box.tz;
  return Math.abs(u) < box.halfLength + pad && Math.abs(dx * box.tz - dz * box.tx) < box.halfWidth + pad
    && Math.abs(y - box.y - u * box.slope) < .8;
}

export function createRoadSupport(sim, uniforms) {
  const fallback = new Map();
  const cap = uniforms.uDeckCut.value.length / 8;
  let rejected = 0;
  function get(road) { return sim.worldDamage?.surfaces(kind, road) ?? fallback.get(road)?.values() ?? []; }
  function admit(span, at) {
    if (!span.boxes.length || sim.worldDamage?.surface(kind, span.owner, span.key) || fallback.get(span.owner)?.has(span.key)) return false;
    const count = uniforms.uDeckCount.value;
    // Keep support, visible geometry and routes atomic even at the GPU
    // limit: do not close a span or drop debris whose deck cannot be cut.
    if (count + span.boxes.length > cap) { rejected++; return false; }
    const state = { ...span, level: span.level, openedAt: at, lost: true };
    if (sim.worldDamage) sim.worldDamage.commitSurface(kind, span.owner, span.key, state);
    else {
      if (!fallback.has(span.owner)) fallback.set(span.owner, new Map());
      fallback.get(span.owner).set(span.key, state);
    }
    for (let i = 0; i < span.boxes.length; i++) {
      const b = span.boxes[i];
      uniforms.uDeckCut.value.set([b.x, b.y, b.z, b.halfWidth, b.tx, b.tz, b.halfLength, b.slope], (count + i) * 8);
      const x = Math.abs(b.tx) * b.halfLength + Math.abs(b.tz) * b.halfWidth;
      const z = Math.abs(b.tz) * b.halfLength + Math.abs(b.tx) * b.halfWidth;
      const bounds = uniforms.uDeckBounds.value;
      bounds[0] = Math.min(bounds[0], b.x - x);
      bounds[1] = Math.min(bounds[1], b.z - z);
      bounds[2] = Math.max(bounds[2], b.x + x);
      bounds[3] = Math.max(bounds[3], b.z + z);
    }
    uniforms.uDeckCount.value = count + span.boxes.length;
    return state;
  }
  function lost(e, x, y, z, pad = 0) {
    for (const span of get(owner(e))) {
      if (span.boxes?.some(b => contains(b, x, y, z, pad))) return true;
    }
    return false;
  }
  function reset() {
    fallback.clear();
    uniforms.uDeckCount.value = 0;
    uniforms.uDeckCut.value.fill(0);
    uniforms.uDeckBounds.value.set([Infinity, Infinity, -Infinity, -Infinity]);
    rejected = 0;
  }
  return { admit, lost, reset, stats: () => ({ masks: uniforms.uDeckCount.value, rejected, capacity: cap }) };
}
