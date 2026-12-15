import { BufferGeometry, Float32BufferAttribute, ShapeUtils, Vector2, Vector3 } from 'three';
import { distToRingBoundary, offR, ringSignedArea, safeInset } from '../arch/tectonic-kernel.js';

/**
 * A continuous hip on narrow L/U wings and around open courts. Offsetting the entire
 * building until a single ridge remains folds short corners back through the roof.
 * Instead pitch each point from its nearest eave, including the inner eaves. The
 * footprint triangulation stays fixed in plan; only heights and subdivisions change.
 * Input rings use the same outer/holes convention as LK.ext.
 */
export function wingRoof(rings, eave, rise, lip = 0.32) {
  const walls = rings.map((r, i) => {
    return (ringSignedArea(r) > 0) === (i === 0) ? r : [...r].reverse();
  });
  const outline = walls.map((loop, i) => i ? safeInset(loop, lip) || loop : offR(loop, lip));
  const loops = outline.map(r => r.map(([x, z]) => new Vector2(x, z)));
  const faces = ShapeUtils.triangulateShape(loops[0], loops.slice(1));
  const holes = outline.slice(1), rim = eave + 0.12;
  const pos = [];
  const vertices = outline.flatMap(r => r.map(([x, z]) => [x, rim, z]));

  // Adjacent faces use the very same 4.5 m subdivision threshold: no T-junctions.
  // Long chords need a sample even when equal endpoint heights mask a valley.
  function pitch(a, b, c) {
    const tri = [a, b, c];
    let side = -1, longest = 4.5 * 4.5;
    for (let k = 0; k < 3; k++) {
      const p = tri[k], q = tri[(k + 1) % 3];
      const d2 = (p[0] - q[0]) ** 2 + (p[2] - q[2]) ** 2;
      if (d2 > longest) { side = k; longest = d2; }
    }
    if (side < 0) {
      pos.push(...a, ...b, ...c);
      return;
    }
    const p = tri[side], q = tri[(side + 1) % 3], r = tri[(side + 2) % 3];
    const x = (p[0] + q[0]) / 2, z = (p[2] + q[2]) / 2;
    const mid = [x, rim + Math.min(rise, 0.48 * distToRingBoundary(x, z, outline[0], holes)), z];
    pitch(p, mid, r);
    pitch(mid, q, r);
  }
  for (const [a, b, c] of faces) {
    // Earcut's CCW XY faces become downward-facing in XZ.
    pitch(vertices[a], vertices[c], vertices[b]);
  }

  const pitchEnd = pos.length / 3;
  // Close the fascia and soffit back to the host walls, never a slab over a court.
  for (const [k, loop] of outline.entries()) {
    const base = walls[k];
    const bottom = eave - 0.12;
    for (let i = 0; i < loop.length; i++) {
      const j = (i + 1) % loop.length;
      const a = [loop[i][0], bottom, loop[i][1]], b = [loop[j][0], bottom, loop[j][1]];
      const c = [b[0], rim, b[2]], d = [a[0], rim, a[2]];
      pos.push(...a, ...d, ...c, ...a, ...c, ...b);
      if (loop !== base) {
        const u = [base[i][0], bottom, base[i][1]], v = [base[j][0], bottom, base[j][1]];
        pos.push(...a, ...b, ...v, ...a, ...v, ...u);
      }
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  // A long, thin triangle crossing the ridge can have an almost vertical face
  // normal. Share the area-weighted normal on the pitch only, not the fascia.
  const { position, normal } = geo.attributes;
  const smooth = new Map(), shared = [];
  const a = new Vector3(), b = new Vector3(), c = new Vector3();
  for (let i = 0; i < pitchEnd; i += 3) {
    a.fromBufferAttribute(position, i);
    b.fromBufferAttribute(position, i + 1).sub(a);
    c.fromBufferAttribute(position, i + 2).sub(a);
    b.cross(c);
    for (let j = i; j < i + 3; j++) {
      const key = position.getX(j) + ',' + position.getZ(j);
      if (!smooth.has(key)) smooth.set(key, new Vector3());
      shared[j] = smooth.get(key).add(b);
    }
  }
  for (const n of smooth.values()) n.normalize();
  shared.forEach((n, i) => normal.setXYZ(i, n.x, n.y, n.z));
  return geo;
}
