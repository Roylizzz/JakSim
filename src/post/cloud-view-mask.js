// Conservative side-plane test for CloudOverlayPass. Never cull near/far:
// the shader can march out to infinity on sky rays. Bounds contain every
// cloudBounds() AABB, including storm coalescence. No historical samples.
const ALL = 0xfff;

export function cloudViewMask(camera, centers, meta, states, scratchVP) {
  if (!camera.isOrthographicCamera) return ALL;
  const e = scratchVP.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements;
  if (e[3] !== 0 || e[7] !== 0 || e[11] !== 0 || e[15] !== 1) return ALL;
  let mask = ALL;
  for (let i = 0; i < 12; i++) {
    const c = centers[i], m = meta[i], ws = states[i].y;
    const ca = m.z, sa = m.w;
    // Fail open on non-unit local frames or out-of-contract storm weights.
    if (!(ws >= 0 && ws <= 1 && Math.abs(ca * ca + sa * sa - 1) < 1e-5)) continue;
    const s = Math.max(c.z / 18, 1);
    // Local box [-56,56] × [0.6,48] × [-40,40] in ray coordinates,
    // offset by +4.2 in roL. Round half-height up and expand all sides
    // for float32 inverse-projection and boxHit's near-parallel guard.
    const cy = m.x + 20.1 * s;
    for (let j = 0; j < 2; j++) {
      const x = e[j], y = e[j + 4], z = e[j + 8];
      const center = x * c.x + y * cy + z * c.y + e[j + 12];
      const reach = s * (57 * Math.abs(x * ca + z * sa) +
        25 * Math.abs(y) + 41 * Math.abs(z * ca - x * sa));
      if (Math.abs(center) > 1 + reach) {
        mask &= ~(1 << i);
        break;
      }
    }
  }
  return mask;
}
