import { BLACKOUT_RADII, MAX_CRATERS } from './crater-shader.js';

// Fixed architectural basins are not self-replenishing water bodies. Their
// water sheet and damage query share one registry, including bespoke basins.
export const BASIN_WORD_VECTORS = 8; // 1024 registered basins per map
const BASIN_LIMIT = BASIN_WORD_VECTORS * 128;

export function basinUniforms(ctx) {
  return ctx.basinUniforms ??= { uDryBasins: { value: new Uint32Array(BASIN_WORD_VECTORS * 4) } };
}

export const DRY_BASIN_GLSL = `
  uniform highp uvec4 uDryBasins[${BASIN_WORD_VECTORS}];
  bool dryBasin(float code) {
    int id = int(round(-code)) - 1;
    if (id < 0 || id >= ${BASIN_LIMIT}) return false;
    return (uDryBasins[id >> 7][(id >> 5) & 3] & (1u << (id & 31))) != 0u;
  }`;

export const FOUNTAIN_PUMP_GLSL = `uniform int uCraterCount; uniform vec4 uCraterCuts[${MAX_CRATERS}];
  float pumpPower(vec2 p) { float w = 1.0; for (int ci = 0; ci < uCraterCount; ci++) { vec4 c = uCraterCuts[ci];
    w = min(w, smoothstep(${(BLACKOUT_RADII - 0.6).toFixed(1)}, ${BLACKOUT_RADII.toFixed(1)}, length(p - c.xy) * c.z)); } return w; }`;

export function markBasinWater(geometry, code) {
  const a = geometry.attributes.aRoad2;
  if (a && code < 0) for (let i = 0; i < a.count; ++i) a.setX(i, code);
  return geometry;
}

export function addFountainBasin(ctx, rings, y, { foundation = true, id } = {}) {
  const rim = rings?.[0];
  if (!rim || rim.length < 3 || !Number.isFinite(y)) return 0;
  const basins = ctx.fountainBasins ??= [];
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const [x,z] of rim) {
    x0 = Math.min(x0, x); z0 = Math.min(z0, z);
    x1 = Math.max(x1, x); z1 = Math.max(z1, z);
  }
  if (!Number.isFinite(x0 + z0 + x1 + z1)) return 0;
  // Landmark meshes may stream out and be built again. Give the rebuilt
  // surface the same damage ID instead of indexing another overlapping pool.
  const ids = ctx.fountainBasinKeys ??= new Map();
  const key = JSON.stringify([id ?? null, y, rings]);
  const prior = ids.get(key);
  if (prior != null) {
    if (foundation) basins[prior].foundation = true;
    return -(prior + 1);
  }
  if (basins.length >= BASIN_LIMIT) return 0;
  const index = basins.length, basin = { index, id, rings, y, x0, z0, x1, z1, foundation };
  basins.push(basin);
  ids.set(key, index);
  (ctx.waterSurfaces ??= []).push(basin);
  return -(index + 1);
}

export function setDryBasins(ctx, indices) {
  const words = basinUniforms(ctx).uDryBasins.value;
  words.fill(0);
  for (const i of indices) if (i >= 0 && i < BASIN_LIMIT) words[i >> 5] |= 1 << (i & 31);
}

// Return actual foundation points in the excavation. The nearest point on
// each edge detects a cut through a long coping segment even if all its
// vertices survive. The impact point itself catches a cut through the floor.
export function breachPoints(basin, c, inRing, excavates) {
  const { x, z, radius } = c;
  if (x + radius * 1.14 < basin.x0 || x - radius * 1.14 > basin.x1 ||
      z + radius * 1.14 < basin.z0 || z - radius * 1.14 > basin.z1) return [];
  const hits = [];
  const r = basin.rings[0];
  for (let i = 0; i < r.length; ++i) {
    const [ax,az] = r[i], [bx,bz] = r[(i + 1) % r.length];
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
    if (!(len > .02)) continue;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (len * len)));
    const px = ax + dx * t, pz = az + dz * t;
    if (excavates(px, pz)) hits.push({ x: px, z: pz, angle: -Math.atan2(dz, dx), len });
  }
  let atImpact = false;
  for (const ring of basin.rings) if (inRing(x, z, ring)) atImpact = !atImpact;
  if (atImpact && !hits.length) hits.push({ x, z, angle: 0, len: Math.min(2, radius * .1) });
  return hits;
}

