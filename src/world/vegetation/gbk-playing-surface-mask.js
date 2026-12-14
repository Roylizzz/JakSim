import { GBK_SOFTBALL_FIELDS, GBK_SOFTBALL_APRONS, inGbkField } from '../landmarks/gbk-softball-field-plan.js';

export function createGbkPlayingSurfaceMask(areas, decode, paths = []) {
  const rings = [];
  function add(ring) {
    if (!ring || ring.length < 3) return;
    const xs = ring.map(p => p[0]), zs = ring.map(p => p[1]);
    rings.push({ring, minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs)});
  }
  for (const record of areas) {
    if (!Object.hasOwn(GBK_SOFTBALL_FIELDS, record.id) || record.t !== 'pi' || !record.r?.[0]) continue;
    add(decode(record.r[0]));
  }
  const playingRings = rings.map(p => p.ring);
  for (const ring of [...GBK_SOFTBALL_APRONS, ...paths]) add(ring);
  const minX = Math.min(...rings.map(r => r.minX)), maxX = Math.max(...rings.map(r => r.maxX));
  const minZ = Math.min(...rings.map(r => r.minZ)), maxZ = Math.max(...rings.map(r => r.maxZ));
  function contains(x, z, pad = 0) {
    if (x < minX - pad || x > maxX + pad || z < minZ - pad || z > maxZ + pad) return false;
    for (const p of rings) {
      if (x < p.minX - pad || x > p.maxX + pad || z < p.minZ - pad || z > p.maxZ + pad) continue;
      if (inGbkField(x, z, p.ring)) return true;
      for (let i = 0, j = p.ring.length - 1; i < p.ring.length; j = i++) {
        const [ax, az] = p.ring[j], [bx, bz] = p.ring[i], dx = bx - ax, dz = bz - az;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
        if ((x - ax - t * dx) ** 2 + (z - az - t * dz) ** 2 <= pad * pad) return true;
      }
    }
    return false;
  }
  return {playingRings, rings: rings.map(p => p.ring), contains};
}
