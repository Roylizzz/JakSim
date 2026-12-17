import { Raycaster, Vector2, Vector3 } from 'three';
import { standingHeight } from './world-damage.js';

// Sweep a vertical cylinder against the footprint, including the courtyard edges.
// On each edge the possible contacts are with its side strip or either end cap.
export function sweepPrism(a, b, radius, body, top, inRing) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
  if (top <= body.y0 || Math.min(a.y, b.y) > top + radius || Math.max(a.y, b.y) < body.y0 - radius) return Infinity;
  let lo = 0, hi = 1;
  if (dy) {
    const t0 = (body.y0 - radius - a.y) / dy, t1 = (top + radius - a.y) / dy;
    lo = Math.max(lo, Math.min(t0, t1));
    hi = Math.min(hi, Math.max(t0, t1));
  }
  const x = a.x + lo * dx, z = a.z + lo * dz;
  const len2 = dx * dx + dz * dz;
  let inside = false, hit = Infinity;
  for (const ring of body.rings) {
    if (inRing(x, z, ring)) inside = !inside;
    for (let j = ring.length - 1, i = 0; i < ring.length; j = i++) {
      const u = ring[j], v = ring[i], ex = v[0] - u[0], ez = v[1] - u[1];
      const l = Math.hypot(ex, ez);
      if (l < 1e-6) continue;
      const rx = x - u[0], rz = z - u[1];
      const side = (rx * ez - rz * ex) / l, drift = (dx * ez - dz * ex) / l;
      const along = (rx * ex + rz * ez) / l;
      if (Math.abs(side) <= radius && along >= 0 && along <= l) return lo;
      if (side * drift < 0) {
        const t = (Math.sign(side) * radius - side) / drift;
        const s = along + t * (dx * ex + dz * ez) / l;
        if (t >= 0 && s >= 0 && s <= l) hit = Math.min(hit, lo + t);
      }
      const c = rx * rx + rz * rz - radius * radius;
      if (c <= 0) return lo;
      const dot = rx * dx + rz * dz, disc = dot * dot - len2 * c;
      if (dot < 0 && disc >= 0) hit = Math.min(hit, lo + (-dot - Math.sqrt(disc)) / len2);
    }
  }
  return inside ? lo : hit <= hi ? hit : Infinity;
}

export function createContacts(ctx, sim) {
  const picker = ctx.analyticalPicker, ray = new Raycaster(), ndc = new Vector2(), ground = new Vector3();
  const hasSlab = Number.isFinite(ctx.SX0) && Number.isFinite(ctx.SX1) && Number.isFinite(ctx.SZ0) && Number.isFinite(ctx.SZ1);
  const inside = (x, z, margin = 0) => {
    if (!Number.isFinite(x + z)) return false;
    if (!hasSlab) return true;
    const mx = Math.min(Math.max(0, margin), Math.max(0, (ctx.SX1 - ctx.SX0) * 0.48));
    const mz = Math.min(Math.max(0, margin), Math.max(0, (ctx.SZ1 - ctx.SZ0) * 0.48));
    return x >= ctx.SX0 + mx && x <= ctx.SX1 - mx && z >= ctx.SZ0 + mz && z <= ctx.SZ1 - mz;
  };
  const clampInside = (x, z, margin = 0, out = { x: 0, z: 0 }) => {
    if (!hasSlab) { out.x = x; out.z = z; return out; }
    const mx = Math.min(Math.max(0, margin), Math.max(0, (ctx.SX1 - ctx.SX0) * 0.48));
    const mz = Math.min(Math.max(0, margin), Math.max(0, (ctx.SZ1 - ctx.SZ0) * 0.48));
    out.x = Math.min(ctx.SX1 - mx, Math.max(ctx.SX0 + mx, x));
    out.z = Math.min(ctx.SZ1 - mz, Math.max(ctx.SZ0 + mz, z));
    return out;
  };
  const slab = hasSlab ? Object.freeze([ctx.SX0, ctx.SZ0, ctx.SX1, ctx.SZ1]) : null;
  function query(x, z, r) {
    const found = [];
    picker.buildingsInBox(x - r, z - r, x + r, z + r, -Infinity, body => {
      const dx = Math.max(0, body.x0 - x, x - body.x1), dz = Math.max(0, body.z0 - z, z - body.z1);
      if (dx * dx + dz * dz <= r * r) found.push(body);
    });
    return found;
  }

  function pick(sx, sy) {
    const box = ctx.renderer.domElement.getBoundingClientRect();
    ndc.set(2 * (sx - box.left) / box.width - 1, 1 - 2 * (sy - box.top) / box.height);
    ray.setFromCamera(ndc, ctx.state.cam);
    const { origin: o, direction: d } = ray.ray;
    if (d.y >= -1e-5) return null;
    const g = ctx.terrain.raycastHeight(o.x, o.y, o.z, d.x, d.y, d.z, ground);
    let best = g ? o.distanceTo(g) : Infinity, fid = -1;
    if (g && sim.terrain?.waterY) {
      const surface = sim.terrain.waterY(g.x, g.z);
      if (surface != null) {
        const t = (surface - o.y) / d.y;
        if (t > 0 && t < best && sim.terrain.waterAt(o.x + d.x*t, o.z + d.z*t)) best = t;
      }
    }
    for (const h of picker.pickRay(o, d, 16)) {
      if (h.d >= best || ctx.FT[h.id]?.kind !== 'b') continue;
      best = h.d;
      fid = h.id;
    }
    if (!Number.isFinite(best)) return null;
    ray.ray.at(best, ground);
    return inside(ground.x, ground.z) ? { x: ground.x, y: ground.y, z: ground.z, fid } : null;
  }

  function sweep(a, b, r, piece) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    const yMin = Math.min(a.y, b.y) - r;
    let hit = Infinity, fid = -1, top = Infinity, struck;
    picker.buildingsInBox(Math.min(a.x,b.x)-r, Math.min(a.z,b.z)-r, Math.max(a.x,b.x)+r, Math.max(a.z,b.z)+r, yMin, body => {
      const record = sim.ledger.entities.get(body.id);
      if (piece && (body.id === piece.entityId || (piece.hostFid >= 0 && body.fid === piece.hostFid))) return;
      const h = standingHeight(record) ?? body.y1;
      if (h <= body.y0) return;
      const t = sweepPrism(a, b, r, body, h, ctx.inRing);
      if (t < hit && (!piece || t > 0)) { hit = t; fid = body.fid; top = h; struck = body; }
    });
    // Rubble has its own terrain solver. Return the actual wall or roof
    // normal so a glancing impact retains its tangential motion.
    if (piece) {
      if (!struck) return null;
      const x = a.x+dx*hit, y = a.y+dy*hit, z = a.z+dz*hit;
      const contact = { x, y, z, fid, targetId: struck.id, nx: 0, ny: 0, nz: 0 };
      if (dy < 0 && y >= top+r-.001) contact.ny = 1;
      else {
        let nearest = Infinity;
        for (const ring of struck.rings) for (let i=0,j=ring.length-1; i<ring.length; j=i++) {
          const [px,pz] = ring[j], ex = ring[i][0]-px, ez = ring[i][1]-pz;
          const u = Math.max(0,Math.min(1,((x-px)*ex+(z-pz)*ez)/(ex*ex+ez*ez || 1)));
          const nx = x-px-u*ex, nz = z-pz-u*ez, d = Math.hypot(nx,nz);
          if (d < nearest && d > .00001) {
            nearest = d; contact.nx = nx/d; contact.nz = nz/d;
          }
        }
      }
      return contact;
    }
    const height = (x, z) => sim.terrain.waterY?.(x, z) ?? ctx.getGroundY(x, z);
    const above = t => a.y + dy * t - r > height(a.x + t * dx, a.z + t * dz);
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 1.5));
    for (let i = 0; i <= n; i++) {
      if (above(i / n)) continue;
      let lo = Math.max(0, (i - 1) / n), hi = i / n;
      for (let j = 0; j < 12; j++) {
        const m = (lo + hi) * .5;
        if (above(m)) lo = m; else hi = m;
      }
      if (hi < hit) { hit = hi; fid = -1; }
      break;
    }
    if (hit > 1) return null;
    const x = a.x + hit * dx, z = a.z + hit * dz;
    return { x, z, y: fid < 0 ? height(x, z) : Math.min(top, a.y + hit * dy), fid,
      water: fid < 0 && sim.terrain.waterAt(x, z) };
  }
  return { query, pick, sweep, inside, clampInside, slab };
}
