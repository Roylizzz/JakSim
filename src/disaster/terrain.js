import * as THREE from 'three';
import { craterUniforms, MAX_CRATERS } from './crater-shader.js';
import { rng } from './random.js';

// World-aligned metre lattice. One owner per quad, even when bowls intersect.
const SIDE = 40, ROW = SIDE + 1, COUNT = ROW * ROW;
const tileKey = (i, j) => i * 65536 + j;
const cell = x => Math.floor(x / SIDE);
const clamp = x => Math.max(0, Math.min(1, x));
const smooth = x => (x = clamp(x), x * x * (3 - 2 * x));

function soilMaterial(ctx) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .97 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, ctx.U);
    sh.vertexShader = 'attribute vec2 aCrust; varying vec2 vCrust; varying vec3 vRock;\n' + sh.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nvRock = position; vCrust = aCrust;');
    sh.fragmentShader = 'varying vec2 vCrust; varying vec3 vRock;\n' + sh.fragmentShader.replace(
      '#include <color_fragment>', `#include <color_fragment>
      float strata = vRock.y * 3.8 + 0.5*sin(vRock.x*0.65) + 0.9*cos(vRock.z*0.54);
      vec3 grit = fract(floor(vRock*7.0) * vec3(.1031,.1030,.0973));
      grit += dot(grit, grit.yzx+33.33);
      float grain = fract((grit.x+grit.y)*grit.z);
      float detail = 1.0-smoothstep(0.1,0.7,length(fwidth(vRock)));
      if (vCrust.x < 0.35 + grain*0.2) discard;
      diffuseColor.rgb *= 0.94 + 0.13*sin(strata) + detail*(grain-0.5)*0.46;
      if (vCrust.y > 0.1) {
        vec2 block = mat2(.85,.53,-.53,.85) * vRock.xz * .62 + .09*sin(vRock.zx*3.8);
        vec2 seam = abs(fract(block)-.5);
        float joint = max(seam.x, seam.y);
        float width = max(.02, fwidth(joint));
        float chip = 1.0 - smoothstep(.45-width,.45+width,joint);
        vec3 bitumen = mix(vec3(.012,.009,.008),vec3(.055,.058,.061),chip);
        diffuseColor.rgb = mix(diffuseColor.rgb, bitumen*(0.7+0.6*grain), smoothstep(.2,.85,vCrust.y));
      }`);
  };
  return m;
}

// Wave parameters are immutable per vertex. The clock also drives the CPU
// contact surface, so a pause or a frame-rate change never advances the water.
function waterMaterial(ctx, clock) {
  const m = new THREE.MeshStandardMaterial({ color: 0x426863, roughness: .24, metalness: .08 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, ctx.U);
    sh.uniforms.uFloodTime = clock;
    sh.vertexShader = `attribute vec4 aSurge;
      uniform float uFloodTime;
      varying vec2 vSurge;\n` + sh.vertexShader.replace(
      '#include <begin_vertex>', `#include <begin_vertex>
      float age = max(0.0, uFloodTime-aSurge.z);
      float wave = aSurge.y*exp(-age*0.95)*sin(aSurge.x-age*7.0-1.571);
      transformed.y += wave;
      vSurge = vec2(aSurge.w, wave);`);
    sh.fragmentShader = 'varying vec2 vSurge;\n' + sh.fragmentShader.replace(
      '#include <color_fragment>', `#include <color_fragment>
      if (vSurge.x < 0.5) discard;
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

// An excavation wins over any overlapping deposit. Replaying a hit cannot
// add another slab of soil or drive a well through the bottom of the world.
function relief(c, d, noise) {
  const bowl = -c.depth * (1 - smooth((d - .07) / .86));
  const lip = smooth((d - .75) / .19) * (1 - smooth((d - .94) / .31));
  const texture = noise * Math.min(1, 7 / c.depth);
  return bowl * (1 + .1 * texture * Math.min(1, d * 2)) + lip * c.depth * (.136 + texture * .065);
}

function mesh(scope, root, material, xyz, index, attr, array, size, crust) {
  const g = scope.trackGeometry(new THREE.BufferGeometry());
  g.setAttribute('position', new THREE.BufferAttribute(xyz, 3));
  g.setAttribute(attr, new THREE.BufferAttribute(array, size));
  if (crust) g.setAttribute('aCrust', new THREE.BufferAttribute(crust, 2));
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
  const engine = ctx.terrain, craters = sim.ledger.craters;
  const [west, north, east, south] = engine.slab;
  const uniforms = craterUniforms(ctx);
  const scope = ctx.resources.createScope('disaster:terrain');
  const clock = { value: sim.time };
  const soil = scope.trackMaterial(soilMaterial(ctx)), water = scope.trackMaterial(waterMaterial(ctx, clock));
  const root = new THREE.Group();
  root.name = 'disaster:terrain';
  root.userData.dyn = true;
  const tiles = new Map(), polygons = new Map();
  for (const p of ctx.waterSurfaces || []) {
    for (let j = cell(p.z0); j <= cell(p.z1); j++) for (let i = cell(p.x0); i <= cell(p.x1); i++) {
      const key = tileKey(i, j);
      if (!polygons.has(key)) polygons.set(key, []);
      polygons.get(key).push(p);
    }
  }

  function baseWater(x, z) {
    const list = polygons.get(tileKey(cell(x), cell(z)));
    if (list) for (const p of list) {
      if (x < p.x0 || z < p.z0 || x > p.x1 || z > p.z1) continue;
      let wet = false;
      for (const ring of p.rings) if (ctx.inRing(x, z, ring)) wet = !wet;
      if (wet) return p.y;
    }
    return engine.inRiver(x, z) ? engine.getWaterY(0, 0, true) : null;
  }

  function sample(x, z, wet) {
    if (x < west || x >= east || z < north || z >= south) return undefined;
    const i = cell(x), j = cell(z), t = tiles.get(tileKey(i, j));
    if (!t) return undefined;
    const u = x - i * SIDE, v = z - j * SIDE;
    const ix = Math.floor(u), iz = Math.floor(v);
    let a = iz * ROW + ix, b = a + 1, c = a + ROW, p = u - ix, q = v - iz;
    if (p + q > 1) { a += ROW + 1; p = 1 - p; q = 1 - q; const prev = b; b = c; c = prev; }
    const r = 1 - p - q;
    if (!t.active[a] && !t.active[b] && !t.active[c]) return undefined;
    if (!wet) return t.pos[a * 3 + 1] * r + t.pos[b * 3 + 1] * p + t.pos[c * 3 + 1] * q;
    const w = t.wave;
    if (!w || w[a * 4 + 3] * r + w[b * 4 + 3] * p + w[c * 4 + 3] * q < .5) return null;
    return waterHeight(t.wpos, w, a, sim.time) * r + waterHeight(t.wpos, w, b, sim.time) * p
      + waterHeight(t.wpos, w, c, sim.time) * q;
  }
  const heightAt = (x, z) => sample(x, z, false);
  function waterY(x, z) {
    const y = sample(x, z, true);
    if (y === undefined) return baseWater(x, z);
    return y != null && y > heightAt(x, z) ? y : null;
  }
  const waterAt = (x, z) => waterY(x, z) != null;

  function blocked(x, z, pad = 0) {
    for (let i = 0; i < craters.length; i++) {
      const c = craters[i], dx = x - c.x, dz = z - c.z, limit = c.radius * 1.12 + pad;
      if (dx * dx + dz * dz <= limit * limit &&
          radiusAt(c, dx / c.radius, dz / c.radius) <= 1.01 + pad / c.radius) return true;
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

  function rebuild(key, i, j) {
    tiles.get(key)?.scope.dispose();
    const x0 = i * SIDE, z0 = j * SIDE;
    const local = craters.filter(c => Math.abs(c.x - x0 - SIDE / 2) <= c.extent + SIDE / 2 &&
      Math.abs(c.z - z0 - SIDE / 2) <= c.extent + SIDE / 2);
    if (!local.length) return;
    const wetCandidate = engine.hasRiverInBox(x0, z0, x0 + SIDE, z0 + SIDE)
      || polygons.has(key) || polygons.has(tileKey(i + 1, j))
      || polygons.has(tileKey(i, j + 1)) || polygons.has(tileKey(i + 1, j + 1));
    const pos = new Float32Array(COUNT * 3), color = new Float32Array(COUNT * 3);
    const active = new Uint8Array(COUNT), crust = new Float32Array(COUNT * 2);
    let wpos, wave;
    for (let k = 0; k < COUNT; k++) {
      const x = x0 + k % ROW, z = z0 + Math.floor(k / ROW), n = k * 3;
      pos[n] = x;
      pos[n + 2] = z;
      let owner, y = 0, edge = Infinity, level = null;
      const grain = ((Math.imul(x, 73856093) ^ Math.imul(z, 19349663)) & 1023) / 512 - 1;
      for (const c of local) {
        const dx = (x - c.x) / c.radius, dz = (z - c.z) / c.radius;
        if (dx * dx + dz * dz > c.support2) continue;
        const d = radiusAt(c, dx, dz);
        if (d > c.support) continue;
        const delta = relief(c, d, grain);
        if (!owner || (delta < 0 ? delta < y : y >= 0 && delta > y)) {
          owner = c; y = delta; edge = d;
        }
        if (c.level != null) level = c.level;
      }
      if (!owner) continue;
      const base = engine.getBaseY(x, z);
      active[k] = 1;
      const light = (.74 + .28 * grain) * (.35 + .65 * smooth(edge / .7));
      const bitumen = edge > .76 && grain < .65 && ctx.roadIntel?.isOnGroundCarriageway(x, z, .7);
      crust[k * 2] = owner.radius < 10 ? 2 : 1 - smooth((edge - 1.12) / .13);
      crust[k * 2 + 1] = bitumen ? 1 : 0;
      pos[n + 1] = base + y + (bitumen && edge < 1.08 ? .13 * (grain + 1) : 0);
      const char = edge < .31 || (edge > .67 && edge < .85);
      color[n] = light * (bitumen ? .061 : char ? .095 : .295);
      color[n + 1] = light * (bitumen ? .059 : char ? .044 : .144);
      color[n + 2] = light * (bitumen ? .055 : char ? .026 : .071);
      level = (wetCandidate ? baseWater(x, z) : null) ?? (edge < .88 ? level : null);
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
    uniforms.uCraterCount.value = craters.length;
    uniforms.uCraterCeiling.value = craters.length && engine.mode === 'dem' ? 18 : 2.2;
    for (let i = 0; i < craters.length; i++) {
      const c = craters[i], r = c.radius * 1.7;
      cuts.set([c.x, c.z, 1 / c.radius, c.phase], i * 4);
      box[0] = i ? Math.min(box[0], c.x - r) : c.x - r;
      box[1] = i ? Math.min(box[1], c.z - r) : c.z - r;
      box[2] = i ? Math.max(box[2], c.x + r) : c.x + r;
      box[3] = i ? Math.max(box[3], c.z + r) : c.z + r;
    }
  }

  function impact(e) {
    const { x, z, crater: radius, depth } = e;
    if (scope.disposed || craters.length >= MAX_CRATERS || !(radius >= 1 && radius <= 128 && depth > 0)
      || !Number.isFinite(x + z + depth) || x < west || x > east || z < north || z > south) return;
    const level = baseWater(x, z) ?? (e.water ? engine.getWaterY() : null);
    const c = { id: e.id, seed: e.seed, x, z, radius, depth, level, water: level != null,
      time: e.time ?? sim.time, phase: rng(e.seed)() * Math.PI * 2, secondary: !!e.secondary };
    // Sub-two-metre fragments need a skirt at least half a cell wide. Without
    // it a subpixel shift of the centre can uncover the diagonal at the cut.
    c.support = Math.max(1.25, 1.04 + .75 / radius);
    c.support2 = (c.support / .92) ** 2;
    c.extent = radius * c.support / .92 + 1;
    craters.push(c);
    for (let j = cell(z - c.extent); j <= cell(z + c.extent); j++) {
      for (let i = cell(x - c.extent); i <= cell(x + c.extent); i++) {
        rebuild(tileKey(i, j), i, j);
      }
    }
    engine.setDeformation(field);
    syncCuts();
    clock.value = sim.time;
    if (!root.parent) ctx.scene.add(root);
  }

  function reset() {
    for (const tile of tiles.values()) tile.scope.dispose();
    root.removeFromParent();
    engine.setDeformation(null);
    craters.length = 0;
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
  return { impact, blocked, waterAt, waterY, reset, dispose: scope.dispose, stats,
    render() { clock.value = sim.time; } };
}

function gridStep(x, dx) {
  if (!dx) return Infinity;
  return ((dx > 0 ? Math.floor(x + 1e-7) + 1 : Math.ceil(x - 1e-7) - 1) - x) / dx;
}
