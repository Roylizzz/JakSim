import { ShapeUtils, Vector2 } from 'three';
import { computeWallAlignedOBB, PLINTH_EMBED_Y } from '../world/arch/tectonic-kernel.js';
import { srgbToLinear } from '../world/arch/material-roles.js';
import { rng } from './random.js';

const floorColors = [0x746b62, 0x807469, 0x69625d];
const aggregate = [0xb8ad9c, 0xa3988a, 0xaaa193];
const edgeColors = { concrete: 0x888179, masonry: 0x995d46, timber: 0x815a3d, steel: 0x4b5258 };
const SOFFIT = 0x4b4642, IRON = 0x593627, SHADE = 0x393634;
const mix = (a, b, t) => a + (b - a) * t;
const at = (p, y) => [p.x, y, p.z];
const span = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const between = (a, b, t) => ({
  x: mix(a.x, b.x, t), z: mix(a.z, b.z, t), floor: mix(a.floor, b.floor, t),
  top: mix(a.top, b.top, t), side: mix(a.side, b.side, t),
});

// Non-indexed triangle stream. Hard creases are shaded from screen derivatives,
// so no normals, tangents, UVs or separate draw/material per exposed face.
function stream() {
  const positions = [], colors = [];
  function tri(a, b, c, tint) {
    const r = Math.round(255 * srgbToLinear((tint >> 16) / 255));
    const g = Math.round(255 * srgbToLinear(((tint >> 8) & 255) / 255));
    const blue = Math.round(255 * srgbToLinear((tint & 255) / 255));
    positions.push(...a, ...b, ...c);
    colors.push(r, g, blue, r, g, blue, r, g, blue);
  }
  function quad(a, b, c, d, tint) {
    tri(a, b, c, tint); tri(a, c, d, tint);
  }
  // Sweep a square section between two anchors, including bent bars and torn lintels.
  function member(a, b, width, tint, ux, uz) {
    const h = width * 0.5;
    const dx = b[0] - a[0], dz = b[2] - a[2], dy = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    const vertical = len < Math.abs(dy) * 0.7;
    if (!vertical && len < 0.001) return;
    const x = h * (vertical ? ux : -dz / len), z = h * (vertical ? uz : dx / len);
    const u = vertical ? -z : 0, v = vertical ? x : 0, y = vertical ? 0 : h;
    const face = ([px, py, pz]) => [
      [px + x + u, py + y, pz + z + v], [px - x + u, py + y, pz - z + v],
      [px - x - u, py - y, pz - z - v], [px + x - u, py - y, pz + z - v],
    ];
    const A = face(a), B = face(b);
    for (let i = 0; i < 4; i++) quad(A[i], A[(i + 1) % 4], B[(i + 1) % 4], B[i], tint);
    quad(...B, tint);
  }
  return { positions, colors, tri, quad, member };
}

// Wall-aligned room cuts using odd/even spans rather than filling the OBB.
// A span can terminate on an interior return or a courtyard, not just a facade.
function partitions(frame, rings, detail, emit) {
  for (let axis = 0; axis < 2; axis++) {
    const [tx, tz] = axis ? frame.v : frame.u;
    const nx = -tz, nz = tx;
    const width = axis ? frame.len : frame.wid;
    const count = Math.min(detail * 2, Math.max(1, Math.floor(width / 4)));
    const hits = [];
    for (let k = 0; k < count; k++) {
      const offset = width * ((k + 0.5) / count - 0.5);
      const x = frame.boxCx + nx * offset, z = frame.boxCz + nz * offset;
      hits.length = 0;
      for (const ring of rings) {
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
          const a = ring[j], b = ring[i];
          const p = (a[0] - x) * nx + (a[1] - z) * nz, q = (b[0] - x) * nx + (b[1] - z) * nz;
          if ((p < 0) === (q < 0)) continue;
          const t = p / (p - q);
          hits.push((mix(a[0], b[0], t) - x) * tx + (mix(a[1], b[1], t) - z) * tz);
        }
      }
      hits.sort((a, b) => a - b);
      for (let i = 1; i < hits.length; i += 2) {
        if (hits[i] - hits[i - 1] < 2.2) continue;
        if (emit(x, z, tx, tz, hits[i - 1] + 0.35, hits[i] - 0.35, axis)) break;
      }
    }
  }
}

// A collapsed concrete or masonry frame leaves a heap about a seventh of its
// height (slabs stacked with their voids crushed out). Light steel and timber
// frames leave a low tangle; a shaft or statue is not storeys of mass.
const HEAP = { concrete: .14, masonry: .13, steel: .03, timber: .04, glass: .1 };
export function heapRise(record) {
  const { entity, floors = 1, arch, material } = record;
  const legacy = Math.min(2.2, 0.56 + floors * 0.13);
  if (arch?.snap || arch?.kind === 'monument' || arch?.kind === 'statue') return legacy;
  const k = HEAP[material] ?? .1;
  return Math.max(legacy, Math.min(12, 0.6 + (entity.y1 - entity.y0) * k));
}
export function fractureGeometry(record, ground, detail = 2) {
  const { entity, cutY, seed, state, pitch, material, dx, dz } = record;
  const mesh = stream(), random = rng(seed ^ 0x97c4);
  const pick = palette => palette[Math.floor(random() * palette.length)];
  const rings = entity.rings.map(r => r.map(([x, z]) => new Vector2(x, z)));
  const indices = ShapeUtils.triangulateShape(rings[0], rings.slice(1));
  const points = rings.flat();
  const collapsed = state === 4;
  const frame = computeWallAlignedOBB(entity.rings[0]);
  const [ux, uz] = frame.u;
  const extent = Math.max(1, Math.abs(ux * dx + uz * dz) * frame.len + Math.abs(ux * dz - uz * dx) * frame.wid);
  const rise = collapsed ? heapRise(record) : Math.min(pitch, entity.y1 - cutY);
  const offset = (collapsed ? 0.01 : state === 3 ? 0.12 : -0.03) + random() * 0.12;
  const thickness = Math.min(0.29, rise * 0.18);
  const depth = detail > 0 && indices.length <= 8 ? detail : detail > 0 && indices.length <= 28 ? 1 : 0;
  const boundary = new Map();
  const edges = [];
  let next = 0;

  function sample(x, z) {
    const projection = ((x - frame.boxCx) * dx + (z - frame.boxCz) * dz) / extent;
    const side = projection - offset + (random() - 0.5) * 0.31;
    const floor = collapsed ? ground(x, z) + 0.07 + random() * rise * 0.32 : cutY;
    const top = floor + rise * (collapsed ? 0.26 + random() * 0.61 :
      0.74 + Math.min(0.23, side * 0.47) + 0.025 * random());
    return { x, z, floor, top, side, id: next++ };
  }

  // Cache edge samples across adjacent triangles. The same jagged seam must
  // meet on both sides even where Earcut bridged two courtyard boundaries.
  const samples = new Map();
  function shared(a, b, split) {
    const key = Math.min(a.id, b.id) * 1048576 + Math.max(a.id, b.id);
    let p = samples.get(key);
    if (!p) {
      if (split) p = sample((a.x + b.x) * 0.5, (a.z + b.z) * 0.5);
      else {
        p = between(a, b, a.side / (a.side - b.side));
        p.side = 0; p.id = next++;
      }
      samples.set(key, p);
    }
    return p;
  }

  function facet(a, b, c, level) {
    if (level > 0) {
      const ab = shared(a, b, true), bc = shared(b, c, true), ca = shared(c, a, true);
      facet(a, ab, ca, level - 1); facet(ab, b, bc, level - 1);
      facet(ca, bc, c, level - 1); facet(ab, bc, ca, level - 1);
      return;
    }
    const shadow = a.side + b.side + c.side > 0;
    mesh.tri(at(a, a.floor), at(c, c.floor), at(b, b.floor), shadow ? SOFFIT : pick(floorColors));
    if (detail < 0) return;
    const polygon = [];
    for (const [p, q] of [[a, b], [b, c], [c, a]]) {
      if (p.side >= 0) polygon.push(p);
      if ((p.side >= 0) !== (q.side >= 0)) polygon.push(shared(p, q, false));
    }
    if (!polygon.length) return;
    const color = pick(aggregate);
    for (let i = 2; i < polygon.length; i++) {
      const p = polygon[0], q = polygon[i - 1], r = polygon[i];
      mesh.tri(at(p, p.top), at(r, r.top), at(q, q.top), color);
      mesh.tri(at(p, p.top - thickness), at(q, q.top - thickness), at(r, r.top - thickness), SOFFIT);
    }
    for (let i = 0; i < polygon.length; i++) {
      const p = polygon[i], q = polygon[(i + 1) % polygon.length];
      const key = Math.min(p.id, q.id) * 1048576 + Math.max(p.id, q.id);
      if (boundary.delete(key)) edges.push([p, q]);
      else boundary.set(key, [p, q]);
    }
  }
  const vertices = points.map(p => sample(p.x, p.y));
  for (const [i, j, k] of indices) facet(vertices[i], vertices[j], vertices[k], depth);
  if (collapsed) {
    const skirt = (a, b, level) => {
      if (level) {
        const m = shared(a, b, true);
        skirt(a, m, level - 1); skirt(m, b, level - 1);
      } else {
        mesh.quad(at(a, a.floor), at(b, b.floor), at(b, ground(b.x, b.z) + PLINTH_EMBED_Y),
          at(a, ground(a.x, a.z) + PLINTH_EMBED_Y), SHADE);
      }
    };
    let index = 0;
    for (const ring of rings) {
      for (let i = 0; i < ring.length; i++) skirt(vertices[index + i], vertices[index + (i + 1) % ring.length], depth);
      index += ring.length;
    }
  }
  if (detail < 0) return mesh;

  const tie = (a, b, width, tint) => mesh.member(a, b, width, tint, ux, uz);
  const facing = edgeColors[material];
  const girder = material === 'steel' || material === 'timber' ? facing : 0x9c958a;
  const width = Math.min(rise * 0.23, material === 'concrete' ? 0.42 : 0.24);
  const seams = [], outside = [];
  for (const [p, q] of boundary.values()) {
    const torn = !p.side && !q.side;
    mesh.quad(at(p, p.top), at(q, q.top), at(q, q.top - thickness), at(p, p.top - thickness),
      torn ? pick(floorColors) : facing);
    if (span(p, q) > width * 1.5) (torn ? seams : outside).push([p, q]);
  }

  function post(p) {
    tie(at(p, p.floor), at(p, p.top - thickness * 0.6), width, girder);
  }
  const longest = ([a, b], [c, d]) => span(c, d) - span(a, b);
  outside.sort(longest);
  seams.sort(longest);
  if (!detail) {
    for (const [a, b] of outside.slice(0, 2)) post(between(a, b, 0.4));
    return mesh;
  }
  for (let i = 0; i < Math.min(outside.length, detail * 4); i++) {
    const [a, b] = outside[i];
    const p = between(a, b, 0.14), q = between(a, b, 0.86);
    post(p);
    if (i % 3 === 0 || collapsed) {
      const mid = between(p, q, 0.68);
      mesh.quad(at(p, p.floor), at(q, q.floor), at(mid, mid.floor + 0.26 * rise), at(p, p.top - thickness), facing);
    } else tie(at(a, a.top - thickness), at(b, b.top - thickness), width * 0.8, girder);
  }

  // Interior edges lie wholly within a surviving polygon, never across an atrium.
  edges.sort(longest);
  for (let i = 0; i < Math.min(edges.length, detail); i++) {
    const [a, b] = edges[i];
    if (span(a, b) < width * 3) break;
    post(between(a, b, 0.24));
    tie(at(a, a.top - thickness), at(b, b.top - thickness), width, girder);
  }

  for (let i = 0; i < Math.min(seams.length, detail); i++) {
    const [a, b] = seams[i];
    const p = between(a, b, 0.45), h = p.floor + rise * (0.18 + 0.24 * random());
    tie(at(p, p.floor), at(p, h), width, facing);
    if (material === 'timber' || detail === 1) continue;
    for (const side of [-1, 1]) {
      const x = p.x + ux * side * width * 0.26, z = p.z + uz * side * width * 0.26;
      const kink = [x, h + rise * 0.085, z];
      const bend = Math.min(0.6, rise * (0.1 + 0.13 * random()));
      tie([x, h, z], kink, 0.045, IRON);
      tie(kink, [x - dx * bend, kink[1] + 0.08, z - dz * bend], 0.045, IRON);
    }
  }

  partitions(frame, entity.rings, detail, (ox, oz, tx, tz, lo, hi, axis) => {
    const along = tx * dx + tz * dz;
    const center = (ox - frame.boxCx) * dx + (oz - frame.boxCz) * dz;
    const lip = offset * extent - center;
    if (Math.abs(along) < 0.001 && lip < 0) return false;
    if (along > 0.001) hi = Math.min(hi, lip / along);
    if (along < -0.001) lo = Math.max(lo, lip / along);
    if (hi - lo < 1.1) return false;
    const length = Math.min(hi - lo, 3.2 + 5.4 * random());
    const start = lo + random() * (hi - lo - length);
    const fall = collapsed || random() < 0.31;
    const lean = (fall ? 0.54 : 0.08) * (random() - 0.5);
    const thick = (axis ? 0.105 : 0.14) + (fall ? 0.15 : 0);
    const plaster = axis ? 0xafa18b : 0x8b837b;
    const high = rise * (fall ? 0.3 + random() * 0.62 : 0.63 + random() * 0.33);
    let last;
    for (let i = 0; i < 5; i++) {
      const t = start + length * i / 4;
      const x = ox + tx * t, z = oz + tz * t;
      const y = collapsed ? ground(x, z) : cutY;
      const h = high * (i === 0 ? 1 : i === 4 ? 0.12 : (4 - i) * 0.19 + 0.32 * random());
      const base = collapsed ? y + PLINTH_EMBED_Y : y;
      const a = [x - tz * thick, base, z + tx * thick], b = [x + tz * thick, base, z - tx * thick];
      const c = [x + tz * (thick + lean * h), y + h, z - tx * (thick + lean * h)];
      const d = [x + tz * (-thick + lean * h), y + h, z - tx * (-thick + lean * h)];
      if (last) {
        mesh.quad(last.a, a, d, last.d, plaster);
        mesh.quad(b, last.b, last.c, c, plaster);
        mesh.quad(last.d, d, c, last.c, pick(aggregate));
      }
      if (i === 0 || i === 4) mesh.quad(a, b, c, d, facing);
      if (i === 0 && detail > 1) {
        const tip = [c[0], c[1] + (rise - h) * 0.42, c[2]];
        tie(b, tip, width * 0.9, girder);
        if (material !== 'timber') {
          const bent = [tip[0] + tx * 0.23, tip[1] + (rise - h) * 0.26, tip[2] + tz * 0.23];
          tie(tip, bent, 0.064, IRON);
          tie(bent, [bent[0] + tx * 0.58, bent[1] - 0.13, bent[2] + tz * 0.58], 0.064, IRON);
        }
      }
      last = { a, b, c, d };
    }
    return true;
  });
  return mesh;
}
