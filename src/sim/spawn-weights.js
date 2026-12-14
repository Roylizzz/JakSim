// Static traffic pools retain order and weights for the life of initTraffic.
// One prefix every 16 edges costs 0.5 bytes/edge per pool. Dynamic camera
// candidates instead use the subtraction loop directly with their own total.
const BLOCK = 16;

export function indexSpawnWeights(edges) {
  const n = edges.length;
  const ends = n >= 128 ? new Float64Array(Math.floor(n / BLOCK)) : null;
  let total = 0, valid = true;
  for (let i = 0; i < n; i++) {
    const w = edges[i].w;
    if (!(w >= 0)) valid = false;
    total += w;
    if (ends && (i + 1) % BLOCK === 0) ends[(i + 1) / BLOCK - 1] = total;
  }
  // For nonnegative weights both prefix sums and legacy residuals have
  // magnitude <= ~total. Even summing n absolute rounding errors on each
  // path, 8*n*eps leaves margin for the block subtraction and local scan.
  const guard = 8 * n * Number.EPSILON * Math.max(1, total);
  return { total, ends: valid && Number.isFinite(total) ? ends : null, guard };
}

export function scanSpawnEdges(edges, t) {
  for (let i = 0; i < edges.length; i++) {
    t -= edges[i].w;
    if (t <= 0) return edges[i];
  }
  return edges[edges.length - 1] ?? null;
}

export function pickSpawnEdge(edges, index, random) {
  if (!edges?.length) return null;
  const { total, ends, guard } = index;
  const t = random() * total;
  if (!ends) return scanSpawnEdges(edges, t);
  let lo = 0, hi = ends.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (ends[mid] < t) lo = mid + 1;
    else hi = mid;
  }
  let residual = lo ? t - ends[lo - 1] : t;
  // Subtracting a prefix is not IEEE-754 equivalent to repeated subtraction.
  // If either adjacent boundary is ambiguous, replay with the SAME draw.
  if (residual > guard) {
    const stop = Math.min(edges.length, (lo + 1) * BLOCK);
    for (let i = lo * BLOCK; i < stop; i++) {
      residual -= edges[i].w;
      if (residual < -guard) return edges[i];
      if (residual <= guard) break;
    }
  }
  return scanSpawnEdges(edges, t);
}
