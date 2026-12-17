import { computeWallAlignedOBB, pointInRing, ringSignedArea } from '../world/arch/tectonic-kernel.js';
import { sweepPrism } from './contact.js';
import { hash, rng } from './random.js';
import { archetype } from './archetype.js';

const clamp = x => Math.max(0, Math.min(1, x));

function nearest(ring, x, z, out) {
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[j], dx = ring[i][0] - a[0], dz = ring[i][1] - a[1];
    const l2 = dx * dx + dz * dz;
    if (l2 < 1e-6) continue;
    const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / l2);
    const px = a[0] + t * dx, pz = a[1] + t * dz;
    const dist = (px - x) ** 2 + (pz - z) ** 2;
    if (dist < out.d2) {
      out.d2 = dist; out.x = px; out.z = pz;
      out.length = Math.sqrt(l2); out.along = t * out.length;
      out.tx = dx / out.length; out.tz = dz / out.length;
    }
  }
}

// The wave touches an edge (including courtyard edges), not the feature's label point.
export function contact(entity, e) {
  const rings = entity.rings;
  if (!rings?.length || !(entity.y1 > entity.y0)) return null;
  const edge = { d2: Infinity };
  let inside = false;
  for (let h = 0; h < rings.length; h++) {
    const ring = rings[h];
    const area = ringSignedArea(ring);
    if (ring.length < 3 || !Number.isFinite(area) || Math.abs(area) < 0.01) return null;
    if (pointInRing(e.x, e.z, ring)) inside = h === 0;
    nearest(ring, e.x, e.z, edge);
  }
  const { d2, x, z, tx, tz, along, length } = edge;
  const direct = e.fid >= 0 && e.fid === entity.fid;
  const distance = inside || direct ? 0 : Math.sqrt(d2);
  if (!Number.isFinite(d2) || distance > (e.nuclear && e.outer ? e.outer : e.reach)) return null;
  const radial = distance || !(e.vx || e.vz);
  const vx = radial ? x - e.x : e.vx;
  const vz = radial ? z - e.z : e.vz;
  const len = Math.hypot(vx, vz);
  const dx = len ? vx / len : -tz, dz = len ? vz / len : tx;
  return { entity, distance, direct, x, z, dx, dz, tx, tz, along, length };
}

// March the existing picker grid in short chords. A single diagonal sweep on a
// 540 m front would inspect a district-sized AABB and resample terrain per ray.
function transmission(sim, e, hit) {
  if (hit.distance < 2) return 1;
  const { entity, x, z, dx, dz } = hit;
  const a = { x: e.x, z: e.z, y: e.y + 1.8 };
  const b = { x: x - dx * 0.2, z: z - dz * 0.2, y: entity.y0 + (entity.y1 - entity.y0) * 0.34 };
  const upper = { ...b, y: entity.y0 + (entity.y1 - entity.y0) * 0.92 };
  let low = false, high = false;
  for (let start = 0; start < hit.distance; start += 48) {
    const r = Math.min(48, hit.distance - start) / 2;
    const mx = e.x + dx * (start + r), mz = e.z + dz * (start + r);
    for (const body of sim.query(mx, mz, r)) {
      if (body.id === entity.id) continue;
      const top = sim.ledger.entities.get(body.id)?.cutY ?? body.y1;
      if (!low) low = sweepPrism(a, b, 0, body, top, pointInRing) <= 1;
      if (!high) high = sweepPrism(a, upper, 0, body, top, pointInRing) <= 1;
      if (low && high) return 0.39;
    }
  }
  return low || high ? 0.72 : 1;
}

export function construction(entity, height) {
  const r = entity.rec || {};
  const finish = String(r.m || r['building:material'] || r.material || '').toLowerCase();
  const type = r.typ || r.t || '';
  const light = /kampung|hut|shed/.test(type);
  const steel = /gudang|warehouse|kanopi|roof|industrial/.test(type);
  const frame = height > 14 || /concrete/.test(finish);
  const material = /steel|metal/.test(finish) ? 'steel' : /wood|timber|bamboo/.test(finish) ? 'timber' :
    frame ? 'concrete' : steel ? 'steel' : light ? 'timber' : 'masonry';
  const glass = /glass/.test(finish) || r.st === 2 || (height > 35 && /office|kantor|hotel/.test(type));
  const fl = r.fl || height / r.lv;
  const pitch = fl >= 2.2 && fl <= 6 ? fl : frame ? 3.7 : 3.2;
  return {
    material, materialSource: 'inferred', materialBasis: finish || type || 'height',
    facing: glass ? 'glass' : material, pitch, floors: Math.max(1, Math.round(height / pitch)),
  };
}

// A compact load graph: each floor band inherits four perimeter paths and a core.
// A broken path stays broken above; its share passes to adjacent bays and the core.
const CORE = 16;
function foundationLoss(box, hit, event) {
  const { rings } = hit.entity;
  const radius = event.water ? 0 : (event.crater || 0) * (event.implode ? 1.28 : 0.84);
  if (hit.distance > radius) return 0;
  function undermined(u, v) {
    // Never put bearing points inside an atrium or outside a re-entrant wing.
    const x = box.boxCx + u * box.u[0] + v * box.v[0];
    const z = box.boxCz + u * box.u[1] + v * box.v[1];
    let px = x, pz = z;
    for (let h = 0; h < rings.length; h++) {
      const ring = rings[h];
      if (pointInRing(x, z, ring) === (h === 0)) continue;
      const edge = { d2: Infinity };
      nearest(ring, x, z, edge);
      px = edge.x; pz = edge.z;
      break;
    }
    return Math.hypot(px - event.x, pz - event.z) < radius;
  }
  let lost = undermined(0, 0) ? CORE : 0;
  for (let i = 0; i < 4; i++) {
    const a = (i === 0 || i === 3 ? -0.38 : 0.38) * box.len;
    const b = (i < 2 ? -0.38 : 0.38) * box.wid;
    if (undermined(a, b)) lost |= 1 << i;
  }
  return lost;
}

function supports(profile, box, hit, demand, random, roof, event, prior, baseLoad) {
  const bands = Math.min(12, profile.floors);
  const masks = [];
  let previous = 31, failedAt = -1;
  const u = (box.u[0] * hit.dx + box.u[1] * hit.dz) * box.len;
  const v = (box.v[0] * hit.dx + box.v[1] * hit.dz) * box.wid;
  const span = Math.abs(u) + Math.abs(v) || 1;
  const sides = [u + v, -u + v, -u - v, u - v];
  // Foundation paths sitting over the excavation lose bearing even for
  // rooftop contact. This also keeps short buildings off the crater void.
  const undermined = foundationLoss(box, hit, event) | (prior?.undermined ?? 0);
  previous &= ~undermined;
  for (let level = 0; level < bands; level++) {
    previous &= prior?.masks[level] ?? 31;
    const fraction = bands > 1 ? level / (bands - 1) : 0.5;
    // Reflected ground impulse and lost bearings load the lowest bands
    // even if the initial contact was high on another tower.
    const lateral = demand * (roof ? 0.51 + 0.83 * fraction : 0.88 + 0.38 * fraction);
    const load = Math.hypot(lateral, baseLoad * (1 - level / bands) ** 2);
    let mask = 0, intact = 0, lost = 0;
    for (let bay = 0; bay < 4; bay++) {
      const left = 1 << ((bay + 3) % 4), right = 1 << ((bay + 1) % 4);
      const transfer = (previous & left ? 0 : 0.1) + (previous & right ? 0 : 0.1);
      const resistance = 0.54 + random() * 0.24;
      if ((previous & (1 << bay)) && load * (1 + transfer + 0.32 * sides[bay] / span) < resistance) {
        mask |= 1 << bay;
        intact++;
      } else lost++;
    }
    if ((previous & CORE) && load * (1 + 0.08 * lost) < 0.93 + random() * 0.15) mask |= CORE;
    if (intact + (mask & CORE ? 2 : 0) < 3) {
      if (failedAt < 0) failedAt = Math.floor(level * profile.floors / bands);
      mask = 0;
    }
    masks.push(mask);
    previous = mask;
  }
  return { masks, failedAt, undermined, baseLoad };
}

const resistance = { concrete: 1.08, steel: 0.9, masonry: 0.81, timber: 0.66 };

export function solve(sim, e, hit, old, gain = 1) {
  const { entity, distance, direct, dx, dz, tx, tz } = hit;
  const pressure = sim.pressure(e, distance ? hit.x : e.x, distance ? hit.z : e.z) * gain;
  const implodeRift = !!(e.implode && !e.emergenceOnly);
  if (pressure < 0.07 && !direct && !(implodeRift && distance <= (e.reach || 0))) return null;
  const height = entity.y1 - entity.y0;
  const profile = construction(entity, height);
  const box = computeWallAlignedOBB(entity.rings[0]);
  const arch = archetype(entity, height, box.len * box.wid, profile);
  if (arch.pitch) {
    profile.pitch = arch.pitch;
    profile.floors = Math.max(1, Math.round(height / arch.pitch));
  }
  const seed = hash(`${entity.id}:${e.seed}`);
  if (implodeRift) {
    // Dedicated Alien singularity extraction: pull above-ground structures into FFD without
    // meteor/nuclear shielding, arch.resist, or persist=true topples, while preserving embedded
    // monument/statue footings (arch.root / statue plinth) and arch.section so shafts shear off
    // their anchored foundations instead of ripping the base slab out as one block.
    const rdx = -dx, rdz = -dz;
    const reach = Math.max(1, e.reach || 1);
    const effPressure = Math.max(pressure, 0.35 + 0.65 * clamp(1 - distance / reach));
    if (arch.ground) {
      const final = distance <= reach * 0.55 ? 2 : 1;
      return {
        id: entity.id, fid: entity.fid, entity, seed, state: final, cutY: entity.y1,
        pressure: effPressure, exposure: 1, shield: 1,
        arch: { ...arch, persist: false, mode: 'implode' },
        demand: Math.max(old?.demand || 0, effPressure),
        graph: { masks: [], failedAt: -1, undermined: 0, baseLoad: effPressure },
        ...profile, dx: rdx, dz: rdz, distance, time: sim.time,
      };
    }
    const plinthFrac = arch.root > 0 ? arch.root : (arch.kind === 'statue' && arch.snap ? arch.snap[0] : 0);
    const minCutY = plinthFrac > 0 ? entity.y0 + height * plinthFrac : entity.y0;
    const fullPull = distance <= reach && (distance <= reach * 0.78 || height < 25 || (e.strength || 0) >= 1.1);
    const rawCutY = fullPull ? entity.y0 : distance <= reach ? entity.y0 + height * 0.25 : entity.y1;
    const cutY = Math.min(entity.y1, Math.max(minCutY, rawCutY));
    const rooted = plinthFrac > 0 && cutY > entity.y0 + 0.01;
    const final = cutY >= entity.y1 - 0.01 ? 2 : fullPull && !rooted ? 4 : 3;
    const failedAt = final === 4 ? 0 : final === 3 ? Math.max(0, Math.floor((cutY - entity.y0) / Math.max(1, profile.pitch))) : -1;
    return {
      id: entity.id, fid: entity.fid, entity, seed, state: final, cutY,
      pressure: effPressure, exposure: 1, shield: 1,
      arch: { ...arch, persist: false, snap: null, root: arch.root || 0, section: arch.section || 0, hold: 0, mode: 'implode' },
      demand: Math.max(old?.demand || 0, final >= 4 ? 1.2 : 0.85),
      graph: { masks: [], failedAt, undermined: final === 4 ? 1 : 0, baseLoad: 1 },
      ...profile, dx: rdx, dz: rdz, distance, time: sim.time,
    };
  }
  const random = rng(seed);
  const incidence = distance ? Math.abs(dx * tz - dz * tx) : 1;
  const wind = (dx * e.vx + dz * e.vz) / (Math.hypot(e.vx, e.vz) || 1);
  const facing = (0.77 + 0.23 * incidence) * (distance ? 1 + 0.13 * wind : 1);
  const roof = direct && e.y > entity.y0 + height * 0.65;
  const coupling = 0.72 + 0.28 * clamp(2 * e.crater / Math.sqrt(box.len * box.wid));
  // A nuclear positive phase lasts far longer than a building's natural
  // period, so the frame sees a step load (DLF ~1.9). Larger meteors hold
  // overpressure longer too (kecil ~1.04, besar ~1.28, raksasa ~1.55).
  const dlf = e.nuclear ? 1.9 : e.secondary ? 1 : e.size === 'raksasa' ? 1.55 : e.size === 'besar' ? 1.28 : 1.04;
  // A frame already cracked by an earlier pass has lost stiffness and
  // anchorage: the trailing blast wind (drag phase, the surge passes) meets
  // a weaker structure, and the passes add up rather than in quadrature.
  const worn = old?.state >= 2 && gain < 1 ? 1 - .16 * Math.min(3, old.state - 1) : 1;
  const unit = dlf * pressure * facing * coupling * (0.94 + random() * 0.18) / (resistance[profile.material] * arch.resist * worn);
  // Shielding only matters while the wave is weak: a strong shock diffracts
  // round a low neighbour and loads the hidden wall almost in full. The ray
  // test is skipped when even an unshielded wall would stand.
  const floor = profile.facing === 'glass' ? 0.09 : 0.125;
  if (Math.hypot(old?.demand || 0, unit) < floor && !direct) return null;
  const shield = transmission(sim, e, hit);
  const shieldK = shield + (1 - shield) * clamp((pressure - .3) / .5);
  const exposure = shieldK * facing;
  const load = unit * shieldK;
  const own = direct && e.targetId == null ? Math.max(0.55, load * 1.21) : load;
  const demand = worn < 1 ? (old.demand || 0) + own * .7 : Math.hypot(old?.demand || 0, own);
  if (demand < floor) return null;
  // The excavation couples through the ground even behind a shielding
  // facade. Use actual edge distance, not the owner's label or roof height.
  const radius = e.water ? 0 : e.crater || 0;
  const proximity = radius ? clamp(1 - distance / (1.55 * radius)) : 0;
  const footprint = Math.sqrt(Math.max(1, box.len * box.wid));
  const bearing = clamp(2.4 * radius / footprint);
  const ground = pressure * clamp(radius / 15) * proximity * (.18 + 1.32 * bearing) / (arch.resist * resistance[profile.material]);
  const baseLoad = Math.hypot(old?.graph?.baseLoad || 0, ground);
  const graph = supports(profile, box, hit, demand, random, roof, e, old?.graph, baseLoad);
  const failed = graph.failedAt;
  const collapse = failed === 0;
  const state = collapse ? 4 : failed >= 0 && failed < profile.floors * 0.7 ? 3 :
    failed >= 0 || demand >= 0.36 ? 2 : 1;
  const broken = failed >= 0 ? failed : Math.floor(profile.floors * (0.94 - 0.37 * demand));
  const supported = Math.max(0.38, Math.min(profile.floors - 0.27, broken));
  let cutY = state === 4 ? entity.y0 : state === 1 ? entity.y1 :
    entity.y0 + Math.min(height * 0.94, supported * Math.min(profile.pitch, height / profile.floors));
  let final = state;
  // Ground-level works (plaza deck, pool basin) crack and scorch in place.
  if (arch.ground) {
    final = Math.min(state, 2);
    cutY = entity.y1;
  }
  // A shaft does not lose floors one by one: once its section yields, the
  // whole length above the weakest course goes in one piece.
  // A figure's anchorage yields at a low demand, without any floor failing.
  // A soft storey has no partial state: lose it and everything above drops.
  if (arch.soft && state === 3) { final = 4; cutY = entity.y0; }
  // Whatever stands over the bowl goes with the ground under it: a
  // monument inside the crater is excavated, not left lying in it.
  // Only a surface burst digs, and only a footprint the bowl can swallow:
  // a strike high on a shaft, or a plaza wider than the crater, does not.
  const halfDiag = Math.hypot(entity.x1 - entity.x0, entity.z1 - entity.z0) / 2;
  const effHalfDiag = entity.structuralHalfDiag > 0 ? entity.structuralHalfDiag : halfDiag;
  const excavated = radius > 0 && (!e.secondary || (e.y ?? 0) <= entity.y0 + 2) && effHalfDiag < radius * .6
    && Math.hypot(entity.x - e.x, entity.z - e.z) < radius * .9 && Number.isFinite(entity.x + entity.z);
  const dirSign = e.implode ? -1 : 1;
  const rdx = dx * dirSign, rdz = dz * dirSign;
  // Swallowed straight down with the ground: a foundation does not tip.
  if (excavated) return {
    id: entity.id, fid: entity.fid, entity, seed, state: 4, cutY: entity.y0, pressure, exposure, shield,
    arch: { ...arch, persist: false, mode: 'pancake', snap: null, section: 0 },
    demand: Math.max(demand, 1), graph, ...profile, dx: rdx, dz: rdz, distance, time: sim.time, excavated: true,
  };
  // A shaft's footing is a mass of embedded masonry: it never rotates. When
  // the base fails, the bending moment peaks at the root of the shaft (the
  // top of the plinth), so the shaft breaks there and falls; the plinth and
  // foundation stay where they were built.
  if (arch.snap && arch.root && state === 4) {
    final = 3;
    cutY = Math.min(old?.cutY ?? entity.y1, entity.y0 + height * arch.root);
  }
  const yielded = arch.yields && demand >= arch.yields && state < 4;
  if (arch.snap && (yielded || (state >= 2 && state < 4))) {
    const [lo, hi] = arch.snap;
    cutY = Math.min(old?.cutY ?? entity.y1, entity.y0 + height * (lo + (hi - lo) * random()));
    final = 3;
  }
  return {
    id: entity.id, fid: entity.fid, entity, seed, state: final, cutY, pressure, exposure, shield, arch,
    demand, graph, ...profile, dx: rdx, dz: rdz, distance, time: sim.time,
  };
}
