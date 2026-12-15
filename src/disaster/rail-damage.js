// Persistent damage to fictional JakSim track owners. The only spatial inputs
// are the rendered track segments and losses already published by the game.
export const RAIL_SPAN = 4;
const CELL = 32;
const gradeAt = (t, y, ground) => t.isTunnel || y < ground - 1.4 ? -1 : y > ground + 2.5 ? 1 : 0;
const key = (x, z) => Math.floor(x / CELL) + ',' + Math.floor(z / CELL);

export function createRailDamage(ctx, sim) {
  const grid = new Map(), pending = new Set(), stored = new Map();
  let boundSource, view;
  const anonymous = new WeakMap(), scratch = [];
  let boundTracks = 0, fallbackId = 0, nextRiftScan = 0;
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  const groundAt = (x, z) => ctx.getGroundY?.(x, z) ?? 0;

  const stateAt = (owner, span) =>
    sim.worldDamage?.surface('rail', owner, span) ?? stored.get(owner)?.get(span);
  function save(piece, cause) {
    const { owner, span, a, b, y, grade, ax, az, bx, bz, slot } = piece;
    if (stateAt(owner, span)) return;
    const change = { owner, span, a, b, y, grade, ax, az, bx, bz, slot, cause };
    sim.worldDamage?.commitSurface('rail', owner, span, change);
    if (!stored.has(owner)) stored.set(owner, new Map());
    stored.get(owner).set(span, change);
    minX = Math.min(minX, ax, bx); maxX = Math.max(maxX, ax, bx);
    minZ = Math.min(minZ, az, bz); maxZ = Math.max(maxZ, az, bz);
    ctx.railCutView?.cut(slot);
  }
  function bind() {
    const tracks = ctx.RAILPL;
    if (!tracks) return;
    if (tracks !== boundSource) {
      boundSource = tracks;
      boundTracks = 0;
      grid.clear();
    }
    const replay = view !== ctx.railCutView;
    view = ctx.railCutView;
    for (; boundTracks < tracks.length; boundTracks++) {
      const t = tracks[boundTracks], pl = t.pl;
      const owner = t.r?.id;
      if (!owner || !(pl?.L > 0)) continue;
      const first = pl.at(0);
      const yAt = s => t.yfn?.(s) ?? t.y ?? 0;
      const trackKey = t.damageKey ?? [owner, first[0], first[1], yAt(0)].join(':');
      for (let a = 0, span = 0; a < pl.L; a += RAIL_SPAN, span++) {
        const b = Math.min(pl.L, a + RAIL_SPAN), [ax, az] = pl.at(a), [bx, bz] = pl.at(b);
        const [x, z] = pl.at((a + b) * .5), y = yAt((a + b) * .5);
        const item = { a, b, owner: trackKey, span, ax, az, bx, bz, x, z, y,
          grade: gradeAt(t, y, groundAt(x, z)), slot: t.damageSlot == null ? null : t.damageSlot + span };
        if (stateAt(trackKey, span)) view?.cut(item.slot);
        for (let ix = Math.floor((Math.min(ax, bx) - 2) / CELL); ix <= Math.floor((Math.max(ax, bx) + 2) / CELL); ix++) {
          for (let iz = Math.floor((Math.min(az, bz) - 2) / CELL); iz <= Math.floor((Math.max(az, bz) + 2) / CELL); iz++) {
            const k = ix + ',' + iz;
            if (!grid.has(k)) grid.set(k, []);
            grid.get(k).push(item);
          }
        }
      }
    }
    if (replay && view) {
      // The rail draw atlas can be replaced without changing gameplay state.
      const visited = new Set();
      for (const items of grid.values()) for (const item of items) {
        if (visited.has(item)) continue;
        visited.add(item);
        if (stateAt(item.owner, item.span)) view.cut(item.slot);
      }
    }
  }
  function inBox(x0, z0, x1, z1) {
    const items = new Set();
    for (let ix = Math.floor(x0 / CELL); ix <= Math.floor(x1 / CELL); ix++) {
      for (let iz = Math.floor(z0 / CELL); iz <= Math.floor(z1 / CELL); iz++) {
        for (const item of grid.get(ix + ',' + iz) || []) items.add(item);
      }
    }
    return items;
  }
  function touches(piece, blocked) {
    const { grade, ax, az, x, z, bx, bz } = piece;
    return grade === 0 && (blocked(ax, az) || blocked(x, z) || blocked(bx, bz));
  }
  function impact(event) {
    if (!event || event.secondary || !(event.crater > 0)) return;
    pending.add(event);
  }
  function step() {
    if (!pending.size) return;
    bind();
    if (!boundTracks) return;
    for (const event of pending.keys()) {
      const { x, z, crater } = event, r = crater * 2 + RAIL_SPAN;
      for (const item of inBox(x - r, z - r, x + r, z + r)) {
        if (touches(item, (px, pz) => (px - x)**2 + (pz - z)**2 < r*r &&
          sim.terrain?.blocked?.(px, pz, .25))) save(item, 'ground');
      }
      pending.delete(event);
    }
  }
  function stepQuake() {
    if (sim.time < nextRiftScan) return;
    nextRiftScan = sim.time + .25;
    const rs = sim.quake?.rifts?.() || [];
    if (!rs.length) return;
    bind();
    for (const r of rs) {
      const p = r.hw + RAIL_SPAN;
      const near = inBox(Math.min(r.ax, r.bx) - p, Math.min(r.az, r.bz) - p,
        Math.max(r.ax, r.bx) + p, Math.max(r.az, r.bz) + p);
      for (const item of near) {
        if (!stateAt(item.owner, item.span) && touches(item, (x, z) => sim.quake.blocked(x, z))) save(item, 'rift');
      }
    }
  }
  function atTrack(x, y, z) {
    let best = null, score = 1.6 ** 2;
    const ground = groundAt(x, z), grade = gradeAt({}, y, ground);
    for (const p of grid.get(key(x, z)) || []) {
      // Use the closest physical track, not the closest damaged track.
      if (grade !== p.grade || Math.abs(y - p.y) > 1.25) continue;
      const u = p.bx - p.ax, v = p.bz - p.az;
      const t = Math.max(0, Math.min(1, ((x - p.ax) * u + (z - p.az) * v) / (u*u + v*v || 1)));
      const d = (x - p.ax - u*t)**2 + (z - p.az - v*t)**2 + (y - p.y)**2;
      if (d < score) { best = p; score = d; }
    }
    return best;
  }

  function gap(train, length, { near, active, derail, onBrake }) {
    if (train._wreck) return 0;
    const pl = train.c.pl, look = 18 + train.v * 2 + train.v * train.v / 1.6;
    pl.atInto(Math.max(0, Math.min(train.h, pl.L)), scratch);
    const reach = length + look + RAIL_SPAN + 2;
    const close = near(scratch[0], scratch[1], reach);
    const inDamageBounds = stored.size && scratch[0] >= minX - reach && scratch[0] <= maxX + reach &&
      scratch[1] >= minZ - reach && scratch[1] <= maxZ + reach;
    if (!close && !inDamageBounds) { train._braking = false; return Infinity; }
    bind();
    if (close && active && derail(train, length)) return 0;
    let dist = Infinity;
    for (let d = -length; d <= look; d += 2) {
      const s = train.h + train.dir * d;
      if (s < 0 || s > pl.L) continue;
      pl.atInto(s, scratch);
      const [x, z] = scratch, ground = groundAt(x, z);
      const y = train.c.yAt?.(s) ?? ground, grade = gradeAt(train.c, y, ground);
      const piece = atTrack(x, y, z);
      if (!piece && !boundTracks && grade === 0) {
        // Minimal headless scenes can omit the track build. Preserve the
        // synthetic obstruction with a grade-specific local owner.
        if (!anonymous.has(pl)) anonymous.set(pl, 'synthetic-' + fallbackId++);
        const owner = anonymous.get(pl), span = Math.floor(s / RAIL_SPAN);
        if (close && sim.blocked(x, z, .25)) save({ owner, span, a: span*RAIL_SPAN, b: (span+1)*RAIL_SPAN, y, grade, ax:x, az:z, bx:x, bz:z }, 'ground');
        if (stateAt(owner, span)) { dist = Math.max(0, d - 5); break; }
      }
      if ((piece && stateAt(piece.owner, piece.span)) ||
        (grade === 0 && close && sim.blocked(x, z, 1.9))) {
        dist = Math.max(0, d - 5);
        break;
      }
    }
    if (dist < Infinity && !train._braking) onBrake();
    train._braking = dist < Infinity;
    return dist;
  }
  function reset() {
    stored.clear();
    pending.clear();
    nextRiftScan = 0;
    minX = minZ = Infinity; maxX = maxZ = -Infinity;
    ctx.railCutView?.reset();
  }
  return { impact, step, stepQuake, gap, reset };
}

