import * as THREE from 'three';
import { CELL, ENVELOPE, FID_PAGES, WIDTH, damageUniforms, envelopeClass, packSeed } from './damage-gpu.js';
import { meteorFellRadius, meteorThermalRadius } from './energy.js';

const PAGE = 16 * CELL;
const roundY = y => Math.max(0, Math.min(65535, Math.round((y + 128) * 64)));
const ascending = (a, b) => a - b;

export function createDamageView(ctx, sim) {
  const u = damageUniforms(ctx);
  const x0 = (ctx.SX0 ?? -8192) - PAGE, z0 = (ctx.SZ0 ?? -8192) - PAGE;
  const nx = Math.ceil(((ctx.SX1 ?? 8192) - x0) / PAGE) + 1;
  const nz = Math.ceil(((ctx.SZ1 ?? 8192) - z0) / PAGE) + 1;
  u.uDamageGrid.value.set(x0, z0, nx, nz);
  const first = Math.ceil((FID_PAGES + nx * nz) / 256);
  const maxRows = ctx.renderer?.capabilities?.maxTextureSize ?? 4096;
  const dirty = new Set();
  let next = first, data, scope, rows = 0, skipped = 0;
  let full = false, recast = false;

  function grow() {
    rows = Math.min(maxRows, Math.max(2 * rows, Math.ceil((first + 128) * 256 / WIDTH)));
    const enlarged = new Uint8Array(rows * WIDTH * 4);
    if (data) enlarged.set(data);
    data = enlarged;
    scope?.dispose();
    scope = ctx.resources.createScope('disaster-damage');
    const tex = new THREE.DataTexture(data, WIDTH, rows);
    tex.name = 'Disaster structural damage';
    u.uDamageAtlas.value = scope.trackTexture(tex);
    full = true;
  }

  function write(key, cell, cut, state, seed) {
    if (!data) grow();
    const p = key * 4;
    let page = data[p] | data[p + 1] << 8 | data[p + 2] << 16;
    if (!page) {
      if (next * 256 >= rows * WIDTH) {
        if (rows === maxRows) { skipped++; return; }
        grow();
      }
      page = next++;
      data[p] = page;
      data[p + 1] = page >> 8;
      data[p + 2] = page >> 16;
      dirty.add(Math.floor(key / WIDTH));
    }
    const i = (page * 256 + cell) * 4;
    // Adjacent pads and overlapping impacts must not repair a cut. Owned
    // geometry bypasses the spatial approximation and follows its ledger.
    if (key >= FID_PAGES && data[i + 2]) {
      const old = data[i] | data[i + 1] << 8;
      const previous = data[i + 2];
      if (previous > 1 && state === 1) return;
      if ((previous > 1 || state === 1) && (old < cut || (old === cut && previous >= state))) return;
    }
    data[i] = cut;
    data[i + 1] = cut >> 8;
    data[i + 2] = state;
    data[i + 3] = seed;
    dirty.add(Math.floor(i / (WIDTH * 4)));
    if (state > 1) recast = true;
  }

  // Scan-convert only the affected rings, using even/odd spans for courtyards.
  // The one-cell fringe catches projecting trim and untagged facade kit pieces.
  function span(z, a, b, cut, state, seed) {
    if (z < 0 || z >= nz * 16) return;
    const end = Math.min(nx * 16 - 1, Math.floor((b - x0) / CELL));
    const row = FID_PAGES + (z >> 4) * nx;
    for (let x = Math.max(0, Math.floor((a - x0) / CELL)); x <= end; x++) {
      write(row + (x >> 4), (z & 15) * 16 + (x & 15), cut, state, seed);
    }
  }

  // Collapses the body pool could not take: the cut itself comes down at the
  // crushing rate from the old roofline, so the block goes into its own dust
  // instead of vanishing in one frame. Thousands of these cost one texture.
  const sinks = [];
  const SINK_WRITE = .08, SINK_DUST = .4, DUST_PER_FRAME = 6;
  function damage(record) {
    if (record.sink && !(record.sink.from > record.cutY + .5)) record.sink = null;
    if (record.sink) {
      const s = record.sink;
      sinks.push({ record, from: s.from, to: record.cutY, t0: s.t0, dur: s.dur, last: -1, dust: s.t0 });
      paint(record, s.from);
      return;
    }
    paint(record, record.cutY);
  }
  // An ensemble owner (a realm of kerbs, kiosks, canopies, basins) defers
  // to the spatial cells (state DEFER on its fid), and every 4 m patch of
  // its ground gets its own broken height: a stub where the blast took it,
  // a torn top where it only lost the upper part, untouched in a lee.
  const DEFER = 5, ENSEMBLE_PAD = 12;
  function ensemble(record) {
    const { fid, entity, state } = record;
    if (Number.isInteger(fid) && fid >= 0 && fid < FID_PAGES * 256) write(fid >> 8, fid & 255, 0, DEFER, 0);
    const severe = state >= 4 ? 1 : state === 3 ? .7 : state === 2 ? .4 : 0;
    if (!severe) return;
    const x0e = entity.x0 - ENSEMBLE_PAD, x1e = entity.x1 + ENSEMBLE_PAD, z0e = entity.z0 - ENSEMBLE_PAD, z1e = entity.z1 + ENSEMBLE_PAD;
    const seed = packSeed(record.seed, ENVELOPE.light);
    for (let row = Math.max(0, Math.floor((z0e - z0) / CELL)); row <= Math.min(nz * 16 - 1, Math.floor((z1e - z0) / CELL)); row++) {
      const z = z0 + (row + .5) * CELL;
      for (let col = Math.max(0, Math.floor((x0e - x0) / CELL)); col <= Math.min(nx * 16 - 1, Math.floor((x1e - x0) / CELL)); col++) {
        const x = x0 + (col + .5) * CELL;
        const h = patchHash(record.seed, col >> 1, row >> 1);
        if (h > severe + .15) continue;
        const ground = ctx.getGroundY(x, z);
        const lift = h < severe * .6 ? .35 + 1.3 * h : 1.4 + 4.5 * h;
        write(FID_PAGES + (row >> 4) * nx + (col >> 4), (row & 15) * 16 + (col & 15), roundY(ground + lift), 3, seed);
      }
    }
    recast = true;
  }
  const patchHash = (seed, a, b) => {
    let h = (seed ^ Math.imul(a, 0x27d4eb2d) ^ Math.imul(b, 0x165667b1)) >>> 0;
    h = Math.imul(h ^ h >>> 15, 0x2c1b3c6d); h = Math.imul(h ^ h >>> 12, 0x297a2d39);
    return ((h ^ h >>> 15) >>> 0) / 4294967296;
  };
  function paint(record, cutY) {
    const { fid, entity, state } = record;
    if (record.arch?.ensemble) { if (state > 0) ensemble(record); return; }
    if (!(state > 0) || !Number.isFinite(cutY)) return;
    const seed = packSeed(record.seed, envelopeClass(record));
    const cut = roundY(cutY);
    if (Number.isInteger(fid) && fid >= 0 && fid < FID_PAGES * 256) {
      write(fid >> 8, fid & 255, cut, state, seed);
    }
    // Intact ground decks (plaza/podium) own their own fid cell; skip spatial-cell flood
    // so a low deck's cutY does not decapitate unowned (fid = -1) lamps/urns standing on it.
    if (record.arch?.ground && state <= 2 && cutY >= (entity?.y1 ?? cutY) - 0.01) return;
    if (!entity?.rings?.length) return;
    const hits = [];
    const end = Math.min(nz * 16 - 1, Math.floor((entity.z1 - z0) / CELL));
    for (let row = Math.max(0, Math.floor((entity.z0 - z0) / CELL)); row <= end; row++) {
      const z = Math.max(entity.z0 + 0.001, Math.min(entity.z1 - 0.001, z0 + (row + 0.5) * CELL));
      hits.length = 0;
      for (const ring of entity.rings) {
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
          const a = ring[j], b = ring[i];
          if ((a[1] > z) !== (b[1] > z)) hits.push(a[0] + (z - a[1]) * (b[0] - a[0]) / (b[1] - a[1]));
        }
      }
      hits.sort(ascending);
      for (let i = 1; i < hits.length; i += 2) {
        for (let r = row - 1; r <= row + 1; r++) span(r, hits[i - 1] - CELL, hits[i] + CELL, cut, state, seed);
      }
    }
  }

  function impact(e) {
    impactFront(e);
    const radius = Math.max(e.radius ?? 0, e.crater * 1.18);
    if (!(radius > 0) || !Number.isFinite(radius + e.x + e.z)) return;
    const cut = roundY(ctx.getGroundY(e.x, e.z));
    const end = Math.min(nz * 16 - 1, Math.floor((e.z + radius - z0) / CELL));
    for (let row = Math.max(0, Math.floor((e.z - radius - z0) / CELL)); row <= end; row++) {
      const dz = z0 + (row + 0.5) * CELL - e.z;
      const dx = Math.sqrt(Math.max(0, radius * radius - dz * dz));
      span(row, e.x - dx, e.x + dx, cut, 4, packSeed(e.seed, ENVELOPE.solid));
    }
    recast = true;
  }

  // Inside the total-destruction radius of a nuclear burst nothing stands,
  // whether or not the city registered it as a building: kiosks, bespoke
  // site pieces, masts, walls. The cells are painted FLATTENED as the front
  // passes (ring by ring, so the city goes down with the wave), cut a hand
  // above the ground so the street surface stays under its debris. Owned
  // geometry with its own record keeps that record; anything without one
  // follows these cells.
  const FLATTENED = 6, FLAT_LIFT = .6, FLAT_BUDGET = 60000;
  const fronts = new Map();
  const flatRadius = e => e.reach * (e.regional ? .78 : .7);
  function impactFront(e) {
    if (e.nuclear && !e.water && e.reach > 0) fronts.set(e, { done: 0, R: 0, row: -1 });
  }
  function flatSpan(row, zc, a, b, seed) {
    const c0 = Math.max(0, Math.floor((a - x0) / CELL)), c1 = Math.min(nx * 16 - 1, Math.floor((b - x0) / CELL));
    let ground = 0;
    for (let col = c0; col <= c1; col++) {
      if (((col - c0) & 3) === 0) ground = ctx.getGroundY(x0 + (col + .5) * CELL, zc);
      write(FID_PAGES + (row >> 4) * nx + (col >> 4), (row & 15) * 16 + (col & 15), roundY(ground + FLAT_LIFT), FLATTENED, seed);
    }
    return Math.max(0, c1 - c0 + 1);
  }
  function stepFronts() {
    let budget = FLAT_BUDGET;
    for (const [e, f] of fronts) {
      if (budget <= 0) break;
      const limit = flatRadius(e);
      // A pass paints one annulus at a fixed outer radius, row by row
      // within the frame budget; the next pass starts where it ended.
      if (f.row < 0) {
        const R = Math.min(limit, sim?.wave?.(e) ?? 0);
        if (!(R > f.done + CELL)) { if (f.done >= limit - CELL) fronts.delete(e); continue; }
        f.R = R; f.row = Math.max(0, Math.floor((e.z - R - z0) / CELL));
      }
      const R = f.R, seed = packSeed(e.seed ?? 0, ENVELOPE.solid);
      const r1 = Math.min(nz * 16 - 1, Math.floor((e.z + R - z0) / CELL));
      let row = f.row;
      for (; row <= r1 && budget > 0; row++) {
        const zc = z0 + (row + .5) * CELL, dz = zc - e.z;
        const outer = Math.sqrt(Math.max(0, R * R - dz * dz)), inner = Math.sqrt(Math.max(0, f.done * f.done - dz * dz));
        if (inner > 0) budget -= flatSpan(row, zc, e.x - outer, e.x - inner, seed) + flatSpan(row, zc, e.x + inner, e.x + outer, seed);
        else budget -= flatSpan(row, zc, e.x - outer, e.x + outer, seed);
      }
      recast = true;
      if (row > r1) { f.done = R; f.row = -1; } else f.row = row;
    }
  }

  function invalidate(immediate) {
    if (!ctx.SH) return;
    ctx.SH.localCutDirty = true;
    ctx.SH.damageDirty = true;
    if (immediate) {
      ctx.SH.needStatic = true;
      ctx.SH._forceImmediate = true;
      if (ctx.U?.uCityOn) ctx.U.uCityOn.value = 0;
    }
  }

  function stepSinks() {
    const now = sim?.time ?? 0;
    let dust = DUST_PER_FRAME;
    for (let i = sinks.length - 1; i >= 0; i--) {
      const k = sinks[i], r = k.record;
      // A later record for the same building owns its cut from here.
      if (sim?.ledger?.entities?.get(r.id) !== r) { sinks.splice(i, 1); continue; }
      const u = Math.min(1, Math.max(0, (now - k.t0) / k.dur));
      if (u >= 1) { paint(r, k.to); sinks.splice(i, 1); continue; }
      const y = k.from - (k.from - k.to) * u * u;
      if (now - k.last >= SINK_WRITE) { k.last = now; paint(r, y); }
      if (dust > 0 && now >= k.dust && r.arch?.mode !== 'implode') {
        dust--;
        k.dust = now + SINK_DUST;
        const e = r.entity, w = Math.max(3, Math.sqrt(Math.max(4, (e.x1 - e.x0) * (e.z1 - e.z0))));
        sim.effects?.billow?.((e.x0 + e.x1) / 2, y, (e.z0 + e.z1) / 2, w, r.dx || 0, r.dz || 0, Math.min(1, .3 + (k.from - k.to) / 60));
      }
    }
  }

  // The latest blasts, for the envelope's face-by-face response.
  const THERMAL_REACH = 1.7;
  const _seenRifts = new Set();
  function blasts() {
    const list = sim?.ledger?.impacts ?? [];
    _seenRifts.clear();
    let n = 0;
    for (let i = list.length - 1; i >= 0 && n < 4; i--) {
      let e = list[i];
      if (e.water || e.quake || !(e.reach > 0) || !Number.isFinite(e.x + e.z)) continue;
      if (e.riftId != null) {
        if (_seenRifts.has(e.riftId)) continue;
        _seenRifts.add(e.riftId);
        // Prefer the widest emitted stage for this rift so 4 stages never evict earlier disasters.
        for (let j = i - 1; j >= 0; j--) {
          const prev = list[j];
          if (prev.riftId === e.riftId && prev.reach > e.reach) e = prev;
        }
      }
      // Nuclear uses Fr.z >= 1.0 (thermal scorch + stump core + blanket flatten).
      // Primary meteors use 0.44..0.85 (directional kinetic blast push, topple & crater scorch).
      const strength = e.nuclear ? (e.regional ? 1.35 : 1)
        : e.implode ? .78
        : e.secondary ? .22 : e.size === 'raksasa' ? .85 : e.size === 'besar' ? .64 : .44;
      const flat = e.nuclear ? flatRadius(e) : e.implode ? e.reach * .48 : meteorFellRadius(e);
      const hv = Math.hypot(e.vx || 0, e.vz || 0), v3 = Math.hypot(e.vx || 0, e.vy || 0, e.vz || 0);
      const skew = !e.nuclear && !e.implode && v3 > 0 ? Math.min(1, hv / v3) : 0;
      // Negative Bd.w encodes inward gravitational implosion horizon radius for TREE_BLAST_VERT (0 extra uniforms).
      u.uBlastDir.value[n].set(hv > 1e-3 ? e.vx / hv : 1, hv > 1e-3 ? e.vz / hv : 0, skew, e.implode ? -Math.max(14, e.domeRx || e.crater || 58) : (e.crater || 0));
      u.uDamageFront.value[n].set(Math.max(0, sim?.wave?.(e) ?? 0), flat, strength, (sim?.time ?? 0) - (e.time ?? 0));
      // Thermal fluence outruns the blast: third-degree-burn range is ~1.6-1.7x
      // the 5 psi range for small to mid yields (Glasstone & Dolan 1977, ch. 7).
      // Alien singularities produce zero thermal burn halo.
      u.uDamageBlast.value[n++].set(e.x, e.z, e.reach, e.nuclear ? e.reach * THERMAL_REACH : e.implode ? 0 : meteorThermalRadius(e));
    }
    u.uDamageBlastN.value = n;
  }

  function render() {
    if (sinks.length) stepSinks();
    if (fronts.size) stepFronts();
    // The shock front moves every frame; four sources cost nothing.
    if (dirty.size || sim?.ledger?.impacts?.length) blasts();
    if (!dirty.size) return;
    const tex = u.uDamageAtlas.value;
    // Three r180 accepts component ranges only within a single RGBA row.
    // A resize needs the directory and all older pages in the new allocation.
    if (!full) for (const row of dirty) tex.addUpdateRange(row * WIDTH * 4, WIDTH * 4);
    tex.needsUpdate = true;
    u.uDamageOn.value = true;
    dirty.clear();
    if (recast) invalidate(false);
    full = recast = false;
  }

  function reset() {
    if (data) invalidate(true);
    u.uDamageOn.value = false;
    u.uDamageBlastN.value = 0;
    u.uDamageAtlas.value = null;
    scope?.dispose();
    scope = data = null;
    dirty.clear();
    sinks.length = 0;
    fronts.clear();
    next = first;
    rows = skipped = 0;
    full = recast = false;
  }

  const stats = () => ({ pages: next - first, bytes: data?.byteLength ?? 0, skipped, sinking: sinks.length });
  // Which world geometry can break. Every opaque mesh lands in one class:
  // owned (per-vertex fid), spatial (breaks only where a footprint or a
  // nuclear front paints its cells), gated (patched, but the gate excluded
  // it), unpatched (never compiled with the damage lookup). Actors, trees,
  // ground and water have their own systems and are counted apart.
  const OWN_SYSTEM = /^(veh|ped|krl|tjLivery|contLivery|trnDoor|tree|shrub|gnd|water|bird|jet|heli|flag)/;
  function coverage(root = ctx.scene) {
    const rows = new Map();
    root?.traverse(o => {
      if (!(o.isMesh || o.isInstancedMesh) || !o.visible || /^disaster[-:]/.test(o.name || '')) return;
      const g = o.geometry, tris = ((g?.index?.count ?? g?.attributes?.position?.count) || 0) / 3 * (o.count || 1);
      const owned = !!(g?.attributes?.aDamageId || g?.attributes?.aMeta);
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (!m || m.transparent && !m.depthWrite) continue;
        const key = m.userData?.patchKey || `${m.type}:${m.name || o.name || o.parent?.name || ''}`;
        const on = m.userData?.damage;
        const cls = OWN_SYSTEM.test(key) ? 'own-system' : on === undefined ? 'unpatched' : !on ? 'gated' : owned ? 'owned' : 'spatial';
        const id = cls + '|' + key, r = rows.get(id) ?? { cls, key, meshes: 0, tris: 0 };
        r.meshes++; r.tris += tris; rows.set(id, r);
      }
    });
    const list = [...rows.values()].sort((a, b) => b.tris - a.tris);
    const total = {};
    for (const r of list) total[r.cls] = (total[r.cls] || 0) + r.tris;
    return { total, list };
  }

  return { damage, impact, render, reset, dispose: reset, stats, coverage };
}
