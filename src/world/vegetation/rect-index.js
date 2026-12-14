/**
 * Same answer as rects.some(b => x >= b[0] && x <= b[1] && z >= b[2] && z <= b[3]) for [x0, x1, z0, z1] rects,
 * without scanning every rect. Rects are bucketed by the grid cells their closed box covers; a rect spanning more
 * than maxCells cells is tested linearly instead. NaN-bounded rects can never match and are skipped.
 * The index is a snapshot: rects pushed after construction are not seen.
 */
export function rectIndex(rects, C = 64, maxCells = 256) {
  const grid = new Map(), big = [], key = (i, j) => i * 1048576 + j;
  for (const b of rects) {
    const x0 = b[0], x1 = b[1], z0 = b[2], z1 = b[3];
    if (!(x0 <= x1 && z0 <= z1)) continue; // empty or NaN: the closed-box test is false for every point
    const i0 = Math.floor(x0 / C), i1 = Math.floor(x1 / C), j0 = Math.floor(z0 / C), j1 = Math.floor(z1 / C);
    if (!Number.isFinite(i0 + i1 + j0 + j1) || (i1 - i0 + 1) * (j1 - j0 + 1) > maxCells) { big.push(b); continue; }
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = key(i, j); (grid.get(k) || grid.set(k, []).get(k)).push(b); }
  }
  const hit = (b, x, z) => x >= b[0] && x <= b[1] && z >= b[2] && z <= b[3];
  return (x, z) => {
    for (let r = 0; r < big.length; r++) if (hit(big[r], x, z)) return true;
    const cell = grid.get(key(Math.floor(x / C), Math.floor(z / C)));
    if (cell) for (let r = 0; r < cell.length; r++) if (hit(cell[r], x, z)) return true;
    return false;
  };
}
