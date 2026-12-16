import * as THREE from 'three';
import { craterUniforms, CRATER_COLUMN_TOP, CRATER_CUT_EDGE, MAX_CRATERS } from './crater-shader.js';
import { breachPoints, setDryBasins } from './fountain-basins.js';
import { PROFILES } from './meteor.js';
import { rng } from './random.js';

// World-aligned metre lattice. One owner per quad, even when bowls intersect.
const SIDE = 40, ROW = SIDE + 1, COUNT = ROW * ROW;
// Above this many tiles a crater mesh is built across frames.
const DEFER_TILES = 36;
// 1 - .047 - .033 is the smallest possible ragged-edge multiplier.
// A tile outside this conservative circle can only hold ejecta, never a cut.
const MIN_EDGE_FACTOR = .92;
const cutReach = (radius, pad = 0) => (radius * CRATER_CUT_EDGE + pad) / MIN_EDGE_FACTOR;
function meetsCut(i, j, c) {
  const dx = Math.max(0, Math.abs((i + .5) * SIDE - c.x) - SIDE / 2);
  const dz = Math.max(0, Math.abs((j + .5) * SIDE - c.z) - SIDE / 2);
  return dx * dx + dz * dz <= cutReach(c.radius) ** 2;
}
const tileKey = (i, j) => i * 65536 + j;
const cell = x => Math.floor(x / SIDE);
const clamp = x => Math.max(0, Math.min(1, x));
const smooth = x => (x = clamp(x), x * x * (3 - 2 * x));

function soilMaterial(ctx, clock) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .97 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, ctx.U);
    sh.uniforms.uSoilTime = clock;
    sh.vertexShader = 'attribute vec4 aCrust; varying vec4 vCrust; varying vec3 vRock;\n' + sh.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nvRock = position; vCrust = aCrust;');
    sh.fragmentShader = 'uniform float uSoilTime; varying vec4 vCrust; varying vec3 vRock;\n' + sh.fragmentShader.replace(
      '#include <color_fragment>', `#include <color_fragment>
      float strata = vRock.y * 3.8 + 0.5*sin(vRock.x*0.65) + 0.9*cos(vRock.z*0.54);
      vec3 grit = fract(floor(vRock*7.0) * vec3(.1031,.1030,.0973));
      grit += dot(grit, grit.yzx+33.33);
      float grain = fract((grit.x+grit.y)*grit.z);
      float detail = 1.0-smoothstep(0.1,0.7,length(fwidth(vRock)));
      if (vCrust.x < 0.35 + grain*0.2) discard;
      float broad = 0.5 + 0.5 * sin(vRock.x * 0.08 + cos(vRock.z * 0.07)) * cos(vRock.z * 0.09 - sin(vRock.x * 0.06));
      float scorchTex = 0.72 + 0.28 * sin(strata * 0.7 + broad * 4.2) + detail * (grain - 0.5) * 0.52;
      diffuseColor.rgb *= clamp(scorchTex, 0.35, 1.32);
      if (vCrust.y > 0.1) {
        vec2 block = mat2(.85,.53,-.53,.85) * vRock.xz * .62 + .09*sin(vRock.zx*3.8);
        vec2 seam = abs(fract(block)-.5);
        float joint = max(seam.x, seam.y);
        float width = max(.02, fwidth(joint));
        float chip = 1.0 - smoothstep(.45-width,.45+width,joint);
        vec3 bitumen = mix(vec3(.012,.009,.008),vec3(.055,.058,.061),chip);
        diffuseColor.rgb = mix(diffuseColor.rgb, bitumen*(0.7+0.6*grain), smoothstep(.2,.85,vCrust.y));
      }
      // Cooling seams follow the fractured rock strata, including at tile boundaries.
      float age = max(0., uSoilTime - vCrust.z);
      float fault = abs(sin(strata * .57 + 1.4*sin(vRock.z*.39) + .32*sin(vRock.x*1.7)));
      float line = 1. - smoothstep(.025, .085 + min(.2,fwidth(fault)), fault);
      diffuseColor.rgb *= 1. - .62 * line * (0.4 + 0.6 * detail);
      // Dark carbonized slag mottling on intensely scorched crater interiors.
      float charMottle = smoothstep(0.25, 0.85, vCrust.w) * (0.45 + 0.55 * broad);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.32, 0.29, 0.27), charMottle * 0.65);
      totalEmissiveRadiance += vec3(3.8,.47,.045) * vCrust.w * exp(-age*.085)
        * (.08 + line * (.28 + .72*detail)) * (.7 + .3*grain);`);
  };
  return m;
}

// Wave parameters are immutable per vertex. The clock also drives the CPU
// contact surface, so a pause or a frame-rate change never advances the water.
// Albedo of the city's lake/canal water (ground.js water4), linear.
export const FLOOD_ALBEDO = [0.012, 0.034, 0.042];
// Beyond this normalised edge the city's own water surface survives the cut.
export const CITY_WATER_EDGE = CRATER_CUT_EDGE;
function waterMaterial(ctx, clock) {
  const m = new THREE.MeshStandardMaterial({ roughness: .1, metalness: 0 });
  m.color.setRGB(...FLOOD_ALBEDO, THREE.LinearSRGBColorSpace);
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, ctx.U, craterUniforms(ctx));
    sh.uniforms.uFloodTime = clock;
    sh.vertexShader = `attribute vec4 aSurge;
      uniform float uFloodTime;
      varying vec2 vSurge;
      varying vec2 vFloodXZ;\n` + sh.vertexShader.replace(
      '#include <begin_vertex>', `#include <begin_vertex>
      float age = max(0.0, uFloodTime-aSurge.z);
      float wave = aSurge.y*exp(-age*0.95)*sin(aSurge.x-age*7.0-1.571);
      transformed.y += wave;
      vSurge = vec2(aSurge.w, wave);
      vFloodXZ = (modelMatrix * vec4(transformed, 1.0)).xz;`);
    sh.fragmentShader = `varying vec2 vSurge;
      varying vec2 vFloodXZ;
      uniform int uCraterCount;
      uniform vec4 uCraterCuts[${MAX_CRATERS}];\n` + sh.fragmentShader.replace(
      '#include <color_fragment>', `#include <color_fragment>
      if (vSurge.x < 0.5) discard;
      // Only fill the excavated bowl. Outside it the city's water is intact,
      // and a second sheet at the same level z-fights (speckle and flicker).
      float floodEdge = 2.0;
      for (int ci = 0; ci < uCraterCount; ci++) {
        vec4 cut = uCraterCuts[ci];
        vec2 d = (vFloodXZ - cut.xy) * cut.z;
        float e = length(d) * (1.0 + 0.047 * sin(9.0*d.x + 5.0*d.y + cut.w)
                                   + 0.033 * sin(19.0*d.y - 13.0*d.x + cut.w));
        floodEdge = min(floodEdge, e);
      }
      if (floodEdge >= ${CITY_WATER_EDGE.toFixed(2)}) discard;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8,.87,.83), smoothstep(.16,.78,vSurge.y));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize(cross(dFdx(-vViewPosition), dFdy(-vViewPosition)));`);
  };
  return m;
}

function waterHeight(pos, wave, k, time) {
  const i = k * 4, age = Math.max(0, time - wave[i + 2]);
  return pos[3 * k + 1] + wave[i + 1] * Math.exp(-age * .95) * Math.sin(wave[i] - age * 7 - 1.571);
}

function radiusAt(c, dx, dz) {
  return Math.sqrt(dx * dx + dz * dz) * (1 + .047 * Math.sin(9 * dx + 5 * dz + c.phase)
    + .033 * Math.sin(19 * dz - 13 * dx + c.phase));
}

// Deterministic lattice value noise in world metres, no sinusoidal banding.
function hash2(i, j, s) {
  let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(s | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x, z, s) {
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j;
  const a = hash2(i, j, s), b = hash2(i + 1, j, s), c = hash2(i, j + 1, s), d = hash2(i + 1, j + 1, s);
  const su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
  return (a + (b - a) * su) * (1 - sv) + (c + (d - c) * su) * sv;
}
export function fbm(x, z, s) {
  return (vnoise(x, z, s) * .55 + vnoise(x * 2.1, z * 2.1, s + 7) * .3 + vnoise(x * 4.3, z * 4.3, s + 13) * .15) * 2 - 1;
}
// Ejecta rays: a handful of narrow angular lobes per crater, seeded.
function rays(c, angle) {
  let best = 0;
  for (let i = 0; i < 9; i++) {
    const a = hash2(i, 17, c.seed) * Math.PI * 2, w = .05 + .09 * hash2(i, 29, c.seed);
    let d = Math.abs(angle - a) % (Math.PI * 2);
    if (d > Math.PI) d = Math.PI * 2 - d;
    best = Math.max(best, Math.exp(-((d / w) ** 2)) * (.5 + .5 * hash2(i, 41, c.seed)));
  }
  return best;
}
export const EJECTA_REACH = 2.0;

// Simple-crater morphology (depth ~ D/6): a breccia-floored bowl whose wall
// steepens toward a raised rim, then an ejecta blanket thinning as (r/R)^-3,
// thrown downrange of the incoming path and streaked by rays. Slumps and
// hummocks come from world-space noise, so neighbouring craters never share them.
// An excavation still wins over any overlapping deposit.
function relief(c, d, noise, dx, dz) {
  if (d >= EJECTA_REACH) return 0;
  const angle = Math.atan2(dz, dx) - c.bearing;
  const wx = c.x + dx * c.radius, wz = c.z + dz * c.radius;
  const n = fbm(wx / Math.max(4, c.radius * .22), wz / Math.max(4, c.radius * .22), c.seed);
  if (c.nuclear) {
    // A deep excavated bowl: flat-bottomed, walls steepening to a raised
    // ejecta lip, then a fused blanket. No entry bearing or meteor rays.
    // Keep the centre and outer seam exact.
    const bowl = 1 - clamp(d / .96) ** 2.4;
    const lip = Math.exp(-(((d - 1.0) / .11) ** 2));
    const blanket = smooth((d - .9) / .12) * (1 - smooth((d - 1.04) / .34));
    const ash = 1 - smooth((d - 1.08) / .36);
    return c.depth * ash * (-bowl + .15 * lip + .04 * blanket + .03 * (n + .2 * noise) * smooth(d * 4));
  }
  const downrange = .86 + .26 * Math.cos(angle) + .08 * n;
  const rim = c.depth * .22 * downrange;
  if (d >= 1) {
    const ray = rays(c, Math.atan2(dz, dx));
    const fade = 1 - smooth((d - 1.45) / (EJECTA_REACH - 1.45));
    const decay = d ** -(3 - .8 * ray);
    return rim * decay * (.62 + .38 * n + .9 * ray) * fade + .05 * noise * fade * Math.min(1, rim);
  }
  const inner = clamp((d - .28) / .72);
  const bowl = -c.depth * (1 - inner ** 1.6);
  const wall = smooth((d - .3) / .25) * (1 - smooth((d - .9) / .1));
  // Slumped blocks on the wall and a hummocky breccia lens on the floor,
  // both zero at the centre so the stated depth stays exact.
  const slump = wall * c.depth * .07 * n;
  const lens = (1 - smooth((d - .2) / .2)) * c.depth * .035 * fbm(wx * .31, wz * .31, c.seed + 3) * Math.min(1, d * 6);
  return bowl + rim * smooth((d - .66) / .34) + slump + lens + .04 * noise * Math.min(1, d * 3);
}

// Jakarta alluvium: dark topsoil over grey-brown clay and silt, a scorched
// breccia floor, and pale pulverised fill (concrete, sand, ash) as ejecta.
const SOIL = {
  floor: [.038, .032, .028], top: [.14, .10, .072], clay: [.25, .22, .18], silt: [.32, .29, .24],
  ejecta: [.36, .33, .29], bitumen: [.04, .038, .036],
  // Nuclear: carbonized black obsidian-trinitite glass floor, dark scorched
  // vitrified basaltic walls, and soot-blackened pulverized lip.
  glass: [.016, .018, .015], vitrified: [.046, .039, .034], lip: [.105, .092, .080],
  nukeEjecta: [.17, .15, .13],
};
function soilColor(out, n, edge, y, grain, bitumen, c) {
  let col;
  if (bitumen) col = SOIL.bitumen;
  else if (c.nuclear) col = edge < .58 ? mix3(SOIL.glass, SOIL.vitrified, smooth((edge - .26) / .32))
    : edge < 1.04 ? mix3(SOIL.vitrified, SOIL.lip, smooth((edge - .66) / .38))
    : mix3(SOIL.lip, SOIL.nukeEjecta, smooth((edge - 1.04) / .38));
  else if (edge < .3) col = SOIL.floor;
  else if (edge < 1) {
    // Wall strata by depth below the original surface.
    const below = -y;
    col = below < 1.2 ? SOIL.top : (Math.floor(below / 2.6 + grain * .3) & 1) ? SOIL.clay : SOIL.silt;
    if (edge < .45) col = mix3(SOIL.floor, col, (edge - .3) / .15);
  } else col = mix3(SOIL.ejecta, SOIL.top, clamp((edge - 1) * 1.4) * .35);
  const k = .86 + .2 * grain;
  out[n] = col[0] * k; out[n + 1] = col[1] * k; out[n + 2] = col[2] * k;
}
const mix3 = (a, b, t) => (t = clamp(t), [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);

function mesh(scope, root, material, xyz, index, attr, array, size, crust) {
  const g = scope.trackGeometry(new THREE.BufferGeometry());
  g.setAttribute('position', new THREE.BufferAttribute(xyz, 3));
  g.setAttribute(attr, new THREE.BufferAttribute(array, size));
  if (crust) g.setAttribute('aCrust', new THREE.BufferAttribute(crust, 4));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, material);
  m.userData.dyn = m.userData.noCold = m.userData.noSplit = true;
  m.userData.noShadowCaster = true;
  m.receiveShadow = true;
  m.matrixAutoUpdate = false;
  root.add(m);
}

export function createTerrain(ctx, sim) {
  const engine = ctx.terrain, craters = sim.ledger.craters, queue = [], queued = new Map();
  const [west, north, east, south] = engine.slab;
  const uniforms = craterUniforms(ctx);
  const scope = ctx.resources.createScope('disaster:terrain');
  const clock = { value: sim.time };
  const soil = scope.trackMaterial(soilMaterial(ctx, clock)), water = scope.trackMaterial(waterMaterial(ctx, clock));
  const root = new THREE.Group();
  root.name = 'disaster:terrain';
  root.userData.dyn = true;
  const tiles = new Map(), polygons = new Map(), dryBasins = new Set();
  let indexed = 0, waterSurfaces;
  function syncWaterSurfaces() {
    const list = ctx.waterSurfaces;
    if (list !== waterSurfaces || (list && indexed > list.length)) {
      polygons.clear();
      indexed = 0;
      waterSurfaces = list;
    }
    if (!list || indexed === list.length) return;
    let changed = false;
    for (; indexed < list.length; ++indexed) {
      const p = list[indexed];
      for (let j = cell(p.z0); j <= cell(p.z1); j++) for (let i = cell(p.x0); i <= cell(p.x1); i++) {
        const key = tileKey(i, j);
        if (!polygons.has(key)) polygons.set(key, []);
        polygons.get(key).push(p);
      }
      // If the chunk containing a bespoke fountain arrives after impact,
      // replay just its structural state, not debris or an impact effect.
      if (p.index != null && !dryBasins.has(p.index) && craters.some(c => basinBreak(p,c).length)) {
        dryBasins.add(p.index);
        changed = true;
      }
    }
    if (changed) setDryBasins(ctx, dryBasins);
  }
  syncWaterSurfaces();

  function basinBreak(basin, c) {
    if (c.nuclear || (c.impactY ?? basin.y) > Math.max(basin.y, engine.getBaseY(c.x,c.z)) + 2) return [];
    return breachPoints(basin, c, ctx.inRing, (px,pz) => radiusAt(c, (px-c.x)/c.radius, (pz-c.z)/c.radius) < .97);
  }

  function baseWater(x, z, excludeBasins = false, detectBasin = false) {
    const list = polygons.get(tileKey(cell(x), cell(z)));
    if (list) for (const p of list) {
      if (p.index == null ? detectBasin : !detectBasin && (excludeBasins || dryBasins.has(p.index))) continue;
      if (x < p.x0 || z < p.z0 || x > p.x1 || z > p.z1) continue;
      let wet = false;
      for (const ring of p.rings) if (ctx.inRing(x, z, ring)) wet = !wet;
      if (wet) return p.y;
    }
    if (detectBasin) return null;
    return engine.inRiver(x, z) ? engine.getWaterY(0, 0, true) : null;
  }

  function sample(x, z, wet) {
    if (x < west || x >= east || z < north || z >= south) return undefined;
    const i = cell(x), j = cell(z), key = tileKey(i, j), t = tiles.get(key);
    const u = x - i * SIDE, v = z - j * SIDE;
    const ix = Math.floor(u), iz = Math.floor(v);
    let a = iz * ROW + ix, b = a + 1, c = a + ROW, p = u - ix, q = v - iz;
    if (p + q > 1) { a += ROW + 1; p = 1 - p; q = 1 - q; const prev = b; b = c; c = prev; }
    const r = 1 - p - q;
    if (queued.has(key) && !wet) {
      // Same triangle, same vertices as the tile being built.
      const local = localTo(i * SIDE, j * SIDE), x0 = i * SIDE, z0 = j * SIDE;
      const at = k => latticeY(x0 + k % ROW, z0 + Math.floor(k / ROW), local);
      const ya = at(a), yb = at(b), yc = at(c);
      if (ya === undefined && yb === undefined && yc === undefined) return undefined;
      const g = (y, k) => y ?? Math.fround(engine.getBaseY(x0 + k % ROW, z0 + Math.floor(k / ROW)));
      return g(ya, a) * r + g(yb, b) * p + g(yc, c) * q;
    }
    if (!t) return undefined;
    if (!t.active[a] && !t.active[b] && !t.active[c]) return undefined;
    if (!wet) return t.pos[a * 3 + 1] * r + t.pos[b * 3 + 1] * p + t.pos[c * 3 + 1] * q;
    const w = t.wave;
    if (!w || w[a * 4 + 3] * r + w[b * 4 + 3] * p + w[c * 4 + 3] * q < .5) return null;
    return waterHeight(t.wpos, w, a, sim.time) * r + waterHeight(t.wpos, w, b, sim.time) * p
      + waterHeight(t.wpos, w, c, sim.time) * q;
  }
  const heightAt = (x, z) => sample(x, z, false);
  function waterY(x, z) {
    syncWaterSurfaces();
    // The ejecta apron is wider than the visible cut. Outside it, the static
    // water mesh is still authoritative even when a terrain tile covers it.
    const cut = craters.some(c => {
      const dx = (x - c.x) / c.radius, dz = (z - c.z) / c.radius;
      return dx * dx + dz * dz < 1.3 && radiusAt(c, dx, dz) < CITY_WATER_EDGE;
    });
    if (!cut) return baseWater(x, z);
    const y = sample(x, z, true);
    if (y === undefined) return baseWater(x, z);
    return y != null && y > heightAt(x, z) ? y : null;
  }
  const waterAt = (x, z) => waterY(x, z) != null;
  const containedWaterAt = (x, z) => {
    syncWaterSurfaces();
    return baseWater(x, z, false, true) != null && baseWater(x, z, true) == null;
  };

  function blocked(x, z, pad = 0, cuts = craters) {
    for (let i = 0; i < cuts.length; i++) {
      const c = cuts[i], dx = x - c.x, dz = z - c.z, limit = cutReach(c.radius, pad);
      if (dx * dx + dz * dz <= limit * limit &&
          radiusAt(c, dx / c.radius, dz / c.radius) < CRATER_CUT_EDGE + pad / c.radius) return true;
    }
    return false;
  }

  // Walk the lattice, splitting each interval at both grid lines and the
  // NW/SE diagonal. Height is linear on each triangle, even on a steep lip.
  function rayTime(ox, oy, oz, dx, dy, dz, base) {
    let hit = base != null && heightAt(ox + dx * base, oz + dz * base) == null ? base : Infinity;
    if (!dx && !dz) {
      const t = (engine.getGroundY(ox, oz) - oy) / dy;
      return t > 0 && Number.isFinite(t) ? t : null;
    }
    for (const c of craters) {
      const r = c.extent + 2;
      if ((!dx && Math.abs(ox - c.x) > r) || (!dz && Math.abs(oz - c.z) > r)) continue;
      const tx = dx ? (c.x - ox) / dx : 0, tz = dz ? (c.z - oz) / dz : 0;
      let t = Math.max(0, tx - r / Math.abs(dx), tz - r / Math.abs(dz));
      const end = Math.min(hit, tx + r / Math.abs(dx), tz + r / Math.abs(dz));
      if (end <= t || Math.min(oy + dy * t, oy + dy * end) > 18) continue;
      let h = oy + dy * t - engine.getGroundY(ox + dx * t, oz + dz * t);
      while (t < end) {
        const x = ox + dx * t, z = oz + dz * t;
        const next = Math.min(end, t + gridStep(x, dx), t + gridStep(z, dz), t + gridStep(x + z, dx + dz));
        if (next <= t) break;
        const k = oy + dy * next - engine.getGroundY(ox + dx * next, oz + dz * next);
        if (h > 0 && k <= 0) { hit = t + (next - t) * h / (h - k); break; }
        t = next;
        h = k;
      }
    }
    return Number.isFinite(hit) ? hit : null;
  }
  const field = { heightAt, rayTime };

  // One lattice vertex: the crater that owns it and its relief. Shared by
  // the mesh build and by the analytic heights served while a large
  // crater's tiles are still queued, so both agree to the bit.
  const vtx = { owner: null, y: 0, edge: Infinity, level: null, grain: 0 };
  function shape(x, z, local, out) {
    let owner = null, y = 0, edge = Infinity, level = null;
    const grain = ((Math.imul(x, 73856093) ^ Math.imul(z, 19349663)) & 1023) / 512 - 1;
    for (const c of local) {
      const dx = (x - c.x) / c.radius, dz = (z - c.z) / c.radius;
      if (dx * dx + dz * dz > c.support2) continue;
      const d = radiusAt(c, dx, dz);
      if (d > c.support) continue;
      const delta = relief(c, d, grain, dx, dz);
      if (!owner || (delta < 0 ? delta < y : y >= 0 && delta > y)) {
        owner = c; y = delta; edge = d;
      }
      if (c.level != null) level = c.level;
    }
    out.owner = owner; out.y = y; out.edge = edge; out.level = level; out.grain = grain;
    return !!owner;
  }
  const paved = (x, z, edge, grain) => edge > .76 && edge < 1.15 && grain < .65 && !!ctx.roadIntel?.isOnGroundCarriageway(x, z, .7);
  const bump = (bitumen, edge, grain) => bitumen && edge < 1.08 ? .13 * (grain + 1) : 0;
  function localTo(x0, z0) {
    return craters.filter(c => Math.abs(c.x - x0 - SIDE / 2) <= c.extent + SIDE / 2 &&
      Math.abs(c.z - z0 - SIDE / 2) <= c.extent + SIDE / 2);
  }
  // Height of one lattice vertex as the finished tile will store it.
  function latticeY(x, z, local) {
    if (!shape(x, z, local, vtx)) return undefined;
    const { y, edge, grain } = vtx;
    return Math.fround(engine.getBaseY(x, z) + y + bump(paved(x, z, edge, grain), edge, grain));
  }

  function rebuild(key, i, j) {
    tiles.get(key)?.scope.dispose();
    const x0 = i * SIDE, z0 = j * SIDE;
    const local = localTo(x0, z0);
    if (!local.length) return;
    const wetCandidate = engine.hasRiverInBox(x0, z0, x0 + SIDE, z0 + SIDE)
      || polygons.has(key) || polygons.has(tileKey(i + 1, j))
      || polygons.has(tileKey(i, j + 1)) || polygons.has(tileKey(i + 1, j + 1));
    const pos = new Float32Array(COUNT * 3), color = new Float32Array(COUNT * 3);
    const active = new Uint8Array(COUNT), crust = new Float32Array(COUNT * 4);
    let wpos, wave;
    for (let k = 0; k < COUNT; k++) {
      const x = x0 + k % ROW, z = z0 + Math.floor(k / ROW), n = k * 3;
      pos[n] = x;
      pos[n + 2] = z;
      if (!shape(x, z, local, vtx)) continue;
      const { owner, y, edge, grain } = vtx;
      let level = vtx.level;
      const base = engine.getBaseY(x, z);
      active[k] = 1;
      const bitumen = paved(x, z, edge, grain);
      // Outside the rim the deposit must be thicker than the paving it buries;
      // thinner blanket dissolves into the ground instead of z-fighting it.
      // Solid out to one lattice diagonal past the city cut (edge 1.04), so a
      // triangle straddling the cut never dissolves over the hole it closes.
      const sealed = edge < CRATER_CUT_EDGE + 1.5 / owner.radius;
      crust[k * 4] = sealed ? (owner.radius < 10 ? 2 : 1) : clamp((y - .06) / .22);
      crust[k * 4 + 1] = bitumen ? 1 : 0;
      pos[n + 1] = base + y + bump(bitumen, edge, grain);
      soilColor(color, n, edge, y, grain, bitumen, owner);
      // An excavated fountain is a broken container. Only open water can
      // feed a lasting replacement sheet at its pre-impact elevation.
      // A nuclear fireball boils off any water it excavates: the bowl stays dry.
      level = owner.nuclear ? null : (wetCandidate ? baseWater(x, z, true) : null) ?? (edge < .88 ? level : null);
      crust[k * 4 + 2] = owner.time;
      crust[k * 4 + 3] = level == null ? (1 - smooth((edge - .32) / .59)) * (owner.secondary ? .36 : 1) : 0;
      if (level == null) continue;
      wave ??= new Float32Array(COUNT * 4);
      wpos ??= new Float32Array(COUNT * 3);
      wpos[n + 1] = level;
      wave[k * 4] = edge * 12;
      wave[k * 4 + 1] = Math.min(owner.depth * .45, 4.5) * (1 - smooth(edge));
      wave[k * 4 + 2] = owner.time;
      wave[k * 4 + 3] = 1;
    }
    const index = [], wetIndex = [];
    for (let k = 0; k < COUNT - ROW; k++) {
      if (k % ROW === SIDE) continue;
      const b = k + 1, c = k + ROW, d = c + 1;
      if (!active[k] && !active[b] && !active[c] && !active[d]) continue;
      if (pos[3 * k] < west || pos[3 * k + 2] < north || pos[3 * d] > east || pos[3 * d + 2] > south) continue;
      index.push(k, c, b, b, c, d);
      let level;
      for (const v of [k, b, c, d]) {
        const n = 3 * v;
        if (!active[v]) pos[n + 1] = engine.getBaseY(pos[n], pos[n + 2]);
        if (wave?.[v * 4 + 3]) level = wpos[n + 1];
      }
      if (level == null) continue;
      wetIndex.push(k, c, b, b, c, d);
      for (const v of [k, b, c, d]) {
        const n = 3 * v;
        wpos[n] = pos[n]; wpos[n + 2] = pos[n + 2];
        if (!wave[v * 4 + 3]) wpos[n + 1] = level;
      }
    }
    if (!index.length) return;
    const tileScope = ctx.resources.createScope(`disaster:terrain:${key}`);
    const group = new THREE.Group();
    group.userData.dyn = true;
    root.add(group);
    mesh(tileScope, group, soil, pos, new Uint16Array(index), 'color', color, 3, crust);
    if (wetIndex.length) mesh(tileScope, group, water, wpos, new Uint16Array(wetIndex), 'aSurge', wave, 4);
    tiles.set(key, { scope: tileScope, pos, active, wpos, wave, triangles: (index.length + wetIndex.length) / 3 });
    tileScope.trackCleanup(() => { group.removeFromParent(); tiles.delete(key); });
  }

  function syncCuts() {
    const cuts = uniforms.uCraterCuts.value, box = uniforms.uCraterBox.value;
    cuts.fill(0);
    box.fill(0);
    const ready = craters.filter(c => !(c.cutPending ?? c.pending));
    uniforms.uCraterCount.value = ready.length;
    ctx.apillRegistry?.syncGroundCuts?.(ready.length ? (x, z) => blocked(x, z, 0, ready) : null);
    if (ctx.SH) ctx.SH.damageDirty = ctx.SH.localCutDirty = true;
    // Excavation is a column: masts, poles, decks and signs above the bowl go
    // with it. Debris rigid bodies use their own material and keep flying.
    uniforms.uCraterCeiling.value = ready.length ? CRATER_COLUMN_TOP : 2.2;
    for (let i = 0; i < ready.length; i++) {
      const c = ready[i], r = c.radius * 1.7;
      cuts.set([c.x, c.z, 1 / c.radius, c.phase], i * 4);
      box[0] = i ? Math.min(box[0], c.x - r) : c.x - r;
      box[1] = i ? Math.min(box[1], c.z - r) : c.z - r;
      box[2] = i ? Math.max(box[2], c.x + r) : c.x + r;
      box[3] = i ? Math.max(box[3], c.z + r) : c.z + r;
    }
  }

  // Several rapid events can touch the same tile before the next render.
  // Rebuild its final surface once and notify every cut waiting for it.
  function enqueue(c,i,j) {
    const key = tileKey(i,j);
    let waiting = queued.get(key);
    if (!waiting) {
      queued.set(key, waiting=[]);
      queue.push([i,j]);
    }
    if (c) waiting.push(c);
  }

  function impact(e) {
    const { x, z, crater: radius, depth } = e;
    // Sanity bound only: cuts are float uniforms (regional crater 273 since
    // Alex's tuning; the ?dev slider reaches 500).
    if (scope.disposed || !(radius >= 1 && radius <= 512 && depth > 0)
      || !Number.isFinite(x + z + depth) || x < west || x > east || z < north || z > south) return;
    syncWaterSurfaces();
    // The GPU cut list is bounded, the launch history is not. Retire
    // satellite pits before primary cuts and refresh their old mesh tiles.
    if (craters.length >= MAX_CRATERS) {
      const index = craters.findIndex(c => c.secondary);
      if (index < 0 && e.secondary) return;
      const [old] = craters.splice(Math.max(0,index),1);
      for (let j=cell(old.z-old.extent); j<=cell(old.z+old.extent); j++) {
        for (let i=cell(old.x-old.extent); i<=cell(old.x+old.extent); i++) {
          const key = tileKey(i,j);
          if (queued.has(key)) continue;
          enqueue(null,i,j);
        }
      }
    }
    const isBasinHit = !e.nuclear && baseWater(x, z, false, true) != null;
    let level = e.nuclear ? null : baseWater(x, z, true) ?? (e.water && !isBasinHit ? engine.getWaterY() : null);
    // A bowl that cuts a canal or river off-centre is fed by it: the water
    // pours in and stands across the whole crater at the channel's level,
    // instead of a strip of channel left hanging over the excavation.
    if (level == null && !isBasinHit && !e.nuclear) {
      for (const f of [.25, .5, .72]) for (let a = 0; a < 16; a++) {
        const t = a * Math.PI / 8, y = baseWater(x + Math.cos(t) * radius * f, z + Math.sin(t) * radius * f, !e.nuclear);
        if (y != null) level = level == null ? y : Math.min(level, y);
      }
    }
    const c = { id: e.id, seed: e.seed, nuclear: !!e.nuclear, x, z, radius, depth, level, water: level != null,
      impactY: e.y, bearing: Math.atan2(e.vz || 0, e.vx || 0), time: e.time ?? sim.time, phase: rng(e.seed)() * Math.PI * 2, secondary: !!e.secondary };
    let debrisBudget = 18;
    const broken = [];
    if (!e.nuclear) for (const basin of ctx.fountainBasins || []) {
      const points = basinBreak(basin, c);
      if (!points.length) continue;
      if (!dryBasins.has(basin.index) && basin.foundation && debrisBudget) {
        const n = Math.min(points.length, 4, debrisBudget);
        debrisBudget -= n;
        for (let i = 0; i < n; ++i) {
          const p = points[Math.floor(i * points.length / n)];
          // The same fountain can have both an OSM water polygon and a
          // tagged fountain overlay. Don't spawn the same rim stone twice.
          if (!broken.some(([,q]) => (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < 1)) broken.push([basin, p]);
        }
      }
      dryBasins.add(basin.index);
    }
    setDryBasins(ctx, dryBasins);
    // Sub-two-metre fragments need a skirt at least half a cell wide. Without
    // it a subpixel shift of the centre can uncover the diagonal at the cut.
    c.support = Math.max(c.nuclear ? 1.44 : EJECTA_REACH, CRATER_CUT_EDGE + .75 / radius);
    c.support2 = (c.support / MIN_EDGE_FACTOR) ** 2;
    c.extent = radius * c.support / MIN_EDGE_FACTOR + 1;
    craters.push(c);
    const list = [];
    for (let j = cell(z - c.extent); j <= cell(z + c.extent); j++) {
      for (let i = cell(x - c.extent); i <= cell(x + c.extent); i++) list.push([i, j]);
    }
    // Open every in-game meteor cut in the impact frame. Asphalt, markings
    // and their shadows must not cap a sunken road while distant dust tiles
    // wait for the 4ms render budget. Keep oversized events on the lazy path.
    if (!c.nuclear && list.length > DEFER_TILES && radius <= PROFILES.raksasa.crater) {
      for (const [i, j] of list) {
        if (meetsCut(i, j, c)) buildQueued(i, j);
        else if (!queued.has(tileKey(i, j))) enqueue(null, i, j);
      }
    } else if (list.length > DEFER_TILES) {
      // Prioritize bowl tiles (meetsCut) at the top of the LIFO queue so the
      // excavated crater opens within a few frames instead of waiting for
      // outer ejecta tiles, while keeping the impact frame fast.
      const mid = (a, b) => Math.hypot((a + .5) * SIDE - x, (b + .5) * SIDE - z);
      list.sort((a, b) => {
        const ca = meetsCut(a[0], a[1], c) ? 1 : 0, cb = meetsCut(b[0], b[1], c) ? 1 : 0;
        return ca - cb || mid(b[0], b[1]) - mid(a[0], a[1]);
      });
      c.pending = list.length;
      c.cutPending = list.reduce((acc, [i, j]) => acc + (meetsCut(i, j, c) ? 1 : 0), 0);
      for (const [i, j] of list) enqueue(c,i,j);
    } else for (const [i, j] of list) buildQueued(i, j);
    engine.setDeformation(field);
    syncCuts();
    for (let i = 0; i < broken.length; ++i) {
      const [basin, p] = broken[i], dist = Math.hypot(p.x - x, p.z - z);
      const angle = dist > .1 ? Math.atan2(p.z - z, p.x - x) : c.bearing + i;
      const speed = Math.min(14, Math.sqrt(depth) * 3.6), len = Math.min(2.8, Math.max(.65, p.len));
      sim.debris?.spawn?.({ x: p.x, y: basin.y + .16, z: p.z, sx: len, sy: .34, sz: .55,
        vx: Math.cos(angle) * speed, vy: speed * .43, vz: Math.sin(angle) * speed, angle: p.angle,
        material: 'masonry', color: 0x807c73, seed: (e.seed ^ Math.imul(basin.index + i, 31337)) >>> 0 });
    }
    clock.value = sim.time;
    if (!root.parent) ctx.scene.add(root);
  }

  // An immediate road cut can consume a tile queued by an older impact.
  // Wake its waiters once; the stale queue entry later costs only a lookup.
  function buildQueued(i, j) {
    const key = tileKey(i, j), waiting = queued.get(key);
    rebuild(key, i, j);
    if (!waiting) return false;
    let ready = false;
    for (const c of waiting) {
      const wasCut = (c.cutPending ?? 0) > 0;
      if (wasCut && meetsCut(i, j, c) && --c.cutPending === 0) ready = true;
      if (--c.pending === 0) ready = true;
    }
    queued.delete(key);
    return ready;
  }

  function drain(budget) {
    const until = performance.now() + budget;
    while (queue.length && (budget === Infinity || performance.now() < until)) {
      const [i, j] = queue.pop();
      if (queued.has(tileKey(i, j)) && buildQueued(i, j)) syncCuts();
    }
  }

  function reset() {
    queue.length = 0;
    queued.clear();
    for (const tile of tiles.values()) tile.scope.dispose();
    root.removeFromParent();
    engine.setDeformation(null);
    craters.length = 0;
    dryBasins.clear();
    setDryBasins(ctx, dryBasins);
    syncCuts();
  }
  scope.trackCleanup(reset);
  function stats() {
    let triangles = 0, wetTiles = 0;
    for (const tile of tiles.values()) {
      triangles += tile.triangles;
      if (tile.wave) wetTiles++;
    }
    return { craters: craters.length, tiles: tiles.size, wetTiles, triangles };
  }
  return { impact, blocked, waterAt, waterY, containedWaterAt, heightAt, reset, dispose: scope.dispose, stats,
    flush: () => drain(Infinity),
    render() {
      syncWaterSurfaces();
      clock.value = sim.time;
      if (queue.length) drain(craters.some(c => c.cutPending > 0) ? 10 : 4);
    } };
}

function gridStep(x, dx) {
  if (!dx) return Infinity;
  return ((dx > 0 ? Math.floor(x + 1e-7) + 1 : Math.ceil(x - 1e-7) - 1) - x) / dx;
}
