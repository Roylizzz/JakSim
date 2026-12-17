import * as THREE from 'three';
import { rng } from './random.js';
import { STEP, PROFILES, meteorCap } from './meteor.js';
import { vertexShader, fragmentShader } from './vfx-shader.js';

export const SMOKE = 0, DUST = 1, MIST = 2, FLAME = 3, SPARK = 4, SPRAY = 5, FIREBALL = 10, WAKE = 11, SURGE = 12, CROWN = 14;
const ROCK = 6, PLASMA = 7, FRONT = 8, HALO = 9, BOW = 13, LAST_WAVE = 15, FINES = 16;
const INITIAL_BODIES = 8 * (1 + Math.max(...Object.values(PROFILES).map(p => Math.max(p.fragments, p.fragmentsMax ?? 0))));
const SEGMENTS = 80, STRIDE = 12;
const fieldHidden = p => p.sheetFlash?.visual || !!p.sheet?.visual;

// Two-regime atmospheric turbulent dispersion for meteor wakes:
// early Fickian vortex diffusion (variance ~ t) preserves the coherent post-impact
// trail, then transitions after onset into scale-coupled inertial-subrange Richardson
// eddy dispersion so wind-drifted wakes physically widen 3x-9x before fading.
export const WAKE_SPREAD = Object.freeze({ k1: 3.2, k2: .028, onset: 16, k3: .18, k4: .042 });
export function wakeRadius(p) {
  const r0 = .85 * p.radius, a = p.age;
  const late = Math.max(0, a - WAKE_SPREAD.onset);
  const rich = late > 0 ? late * late * (WAKE_SPREAD.k3 + WAKE_SPREAD.k4 * r0 * Math.pow(late, .16)) : 0;
  return Math.sqrt(r0 * r0 + WAKE_SPREAD.k1 * a + WAKE_SPREAD.k2 * a * a + rich);
}

function stone() {
  const g = new THREE.IcosahedronGeometry(1, 14);
  const { position, uv } = g.attributes;
  const rand = rng(743);
  const scars = Array.from({ length: 31 }, (_, i) => {
    const angle = i * 2.39996, y = 1 - 2 * (i + 0.5) / 31, d = Math.sqrt(1 - y * y);
    const radius = 0.108 + 0.19 * rand();
    return { x: d * Math.cos(angle), y, z: d * Math.sin(angle), radius, depth: radius * (0.42 + rand() * 0.42) };
  });
  // Intersect radial rays with cleavage planes, then scour bowls with raised lips.
  // Shared edge vertices are evaluated from direction only, including at UV seams.
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    const facet = Math.max(1, (x + y * 0.27 - z * 0.26) / 0.74, (z - y * 0.68) / 0.93,
      (-y - x * 0.58 - z * 0.13) / 0.86, (y - z * 0.6) / 0.98, (-x + z * 0.45) / 0.93);
    let pit = 0, rim = 0;
    for (const s of scars) {
      const u = 2 * (1 - x * s.x - y * s.y - z * s.z) / (s.radius * s.radius);
      if (u > 1.6) continue;
      pit += s.depth * Math.max(0, 1 - u);
      rim += s.depth * 0.19 * Math.max(0, 1 - Math.abs(u - 1) * 2.5);
    }
    const r = 1 / facet - pit + rim + 0.088 * Math.sin(4 * y + z * 2) * Math.cos(x * 5 - z)
      + 0.043 * Math.cos(13 * z - 8 * y) * Math.sin(9 * x + 4 * y) + 0.018 * Math.sin(35 * x - 13 * y - z * 9);
    position.setXYZ(i, x * r * 1.08, y * r * 0.88, z * r);
    uv.setXY(i, pit, rim);
  }
  g.computeVertexNormals();
  return g;
}

function sheath() {
  // A single smooth taper. Any secondary maxima here produce luminous hoops.
  const profile = [];
  for (let i = 0; i <= 32; i++) {
    const f = i / 32;
    profile.push(new THREE.Vector2(1.31 * Math.pow(f, .66), -12 * (1 - f)));
  }
  for (let i = 1; i <= 10; i++) {
    const a = i * Math.PI / 20;
    profile.push(new THREE.Vector2(1.31 * Math.cos(a), 1.24 * Math.sin(a)));
  }
  return new THREE.LatheGeometry(profile, 24);
}

function turbulence() {
  const rand = rng(1927), n = 32;
  const data = new Uint8Array(n ** 3);
  for (let i = 0; i < data.length; i++) data[i] = rand() * 256;
  const texture = new THREE.Data3DTexture(data, n, n, n);
  texture.format = THREE.RedFormat;
  texture.wrapS = texture.wrapT = texture.wrapR = THREE.RepeatWrapping;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function batch(root, name, base, mat, limit) {
  const g = new THREE.InstancedBufferGeometry();
  g.index = base.index;
  for (const key in base.attributes) g.setAttribute(key, base.attributes[key]);
  let instances;
  function ensure(count) {
    if (instances && count <= instances.count) return;
    // Retire the previous GPU attributes before the batch grows. Every
    // active instance is rewritten from its simulation state below.
    if (instances) g.dispose();
    const n = Math.max(limit,THREE.MathUtils.ceilPowerOfTwo(count));
    instances = new THREE.InstancedInterleavedBuffer(new Float32Array(n*STRIDE),STRIDE)
      .setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('origin', new THREE.InterleavedBufferAttribute(instances,4,0));
    g.setAttribute('motion', new THREE.InterleavedBufferAttribute(instances,4,4));
    g.setAttribute('effect', new THREE.InterleavedBufferAttribute(instances,4,8));
  }
  ensure(limit);
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = name;
  mesh.userData.dyn = true;
  mesh.frustumCulled = false;
  root.add(mesh);
  const range = { start: 0, count: 0 };
  function submit(count) {
    g.instanceCount = count;
    mesh.visible = count > 0;
    if (!count) return;
    range.count = count * STRIDE;
    instances.clearUpdateRanges();
    instances.updateRanges.push(range);
    instances.needsUpdate = true;
  }
  function shrink() {
    if (!instances || instances.count <= limit) return 0;
    const freed = (instances.count - limit) * STRIDE * 4;
    g.dispose();
    instances = null;
    ensure(limit);
    return freed;
  }
  return { get data() { return instances.array; }, ensure, submit, shrink, mesh };
}

function write(data, i, x, y, z, r, vx, vy, vz, w, kind, intensity, t, seed) {
  let j = i * STRIDE;
  data[j++] = x; data[j++] = y; data[j++] = z; data[j++] = r;
  data[j++] = vx; data[j++] = vy; data[j++] = vz; data[j++] = w;
  data[j++] = kind; data[j++] = intensity; data[j++] = t; data[j] = seed;
}

export function createVfxView(ctx, root, scope, capacity, frontCount) {
  const U = ctx.U;
  const uniforms = {
    clock: { value: 0 },
    volume: { value: scope.trackTexture(turbulence()) },
    sunDir: U?.uSunDir ?? { value: new THREE.Vector3(0.4, 0.85, -0.35) },
    sunCol: U?.uSunCol ?? { value: new THREE.Color(1, 1, 1) },
    skyCol: U?.uAmbCol ?? { value: new THREE.Color(0.3, 0.3, 0.3) },
    horCol: U?.uSkyHorCol ?? { value: new THREE.Color(0.55, 0.65, 0.78) },
    overcast: U?.uOvercast ?? { value: 0 },
    ppm: U?.uPpm ?? { value: 1 },
    chordSteps: { value: 4 },
    fireLights: ctx.GRADE?.uniforms?.uFireLights ?? { value: Array.from({ length: 8 }, () => new THREE.Vector4()) },
    fireHeat: ctx.GRADE?.uniforms?.uFireHeat ?? { value: new Float32Array(8) },
    flashLight: ctx.GRADE?.uniforms?.uFlashLight ?? { value: new THREE.Vector4() },
    flashK: ctx.GRADE?.uniforms?.uFlashK ?? { value: 0 },
    night: U?.uNight ?? { value: 0 },
  };
  // Identical program for both depth policies. No per-size, weather or light defines.
  const shader = { uniforms, vertexShader, fragmentShader, premultipliedAlpha: true, toneMapped: false };
  const solid = new THREE.ShaderMaterial({ ...shader, blending: THREE.NoBlending });
  const translucent = new THREE.ShaderMaterial({ ...shader, transparent: true, depthWrite: false });
  const bodies = batch(root, 'meteor-rock', stone(), solid, INITIAL_BODIES);
  const rings = batch(root, 'shock-front', new THREE.PlaneGeometry(2, 2, 1, 4), translucent, frontCount * SEGMENTS * 2);
  const sprites = batch(root, 'ejecta-plumes', new THREE.PlaneGeometry(2, 2), translucent, capacity);
  const plasma = batch(root, 'meteor-plasma', sheath(), translucent, INITIAL_BODIES * 2);
  // Smoke and dust draw after every other translucent layer in the city
  // (glass pools, halos use renderOrder <= 5), never under them.
  sprites.mesh.renderOrder = rings.mesh.renderOrder = plasma.mesh.renderOrder = 50;
  scope.trackObject(root);

  // Bucket sort alpha volumes without mutating the simulation's emitter order.
  const heads = new Int32Array(256), next = new Int32Array(capacity);
  const items = new Array(capacity), depths = new Float32Array(capacity);
  let n = 0, near = 0, far = 0, hideWake = false;
  function gather(list, m) {
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      if (fieldHidden(p) || (hideWake && p.kind === WAKE) || (p.kind === CROWN && p.event.column.volume)) continue;
      const depth = m ? p.x * m[2] + p.y * m[6] + p.z * m[10] : 0;
      if (!n || depth < near) near = depth;
      if (!n || depth > far) far = depth;
      depths[n] = depth;
      items[n++] = p;
    }
  }

  // Both passes share the fixed instance buffer, material and draw.
  function band(sim, e, radius, width, kind, gain, first) {
    const arc = Math.PI * 2 / SEGMENTS, water = sim.terrain?.waterY;
    let y = water?.(e.x + radius, e.z) ?? ctx.getGroundY(e.x + radius, e.z);
    for (let j = 0; j < SEGMENTS; j++) {
      const a = (j + 1) * arc;
      const x = e.x + Math.cos(a) * radius, z = e.z + Math.sin(a) * radius;
      const y1 = water?.(x, z) ?? ctx.getGroundY(x, z);
      write(rings.data, first++, e.x, y, e.z, radius, arc * j, arc, y1, width,
        kind, gain, radius / e.reach, e.water ? 1 : 0);
      y = y1;
    }
    return first;
  }

  function render(sim, alpha, clouds, motes, fires, fronts, volumetricWake = false) {
    hideWake = Boolean(volumetricWake);
    uniforms.clock.value = sim.time;
    const count = sim.projectiles.length;
    bodies.ensure(count);
    plasma.ensure(count*2);
    let shells = count;
    for (let i = 0; i < count; i++) {
      const p = sim.projectiles[i];
      const x = p.px + alpha * (p.x - p.px), y = p.py + alpha * (p.y - p.py), z = p.pz + alpha * (p.z - p.pz);
      const seed = (p.seed & 65535) / 65536;
      const angle = p.angle - (1 - alpha) * p.spin * STEP;
      write(bodies.data, i, x, y, z, p.radius, p.vx, p.vy, p.vz, angle, ROCK, p.heat, 0, seed);
      write(plasma.data, i, x, y, z, p.radius, p.vx, p.vy, p.vz, angle, PLASMA, p.heat, ctx.REDUCED ? 0 : p.flare || 0, seed);
      if (!p.secondary) {
        write(plasma.data, shells++, x, y, z, p.radius, p.vx, p.vy, p.vz, angle,
          BOW, meteorCap(p, sim.time) * (ctx.REDUCED ? .25 : 1), 0, seed);
      }
    }
    bodies.submit(count);
    plasma.submit(shells);
    let segments = 0;
    for (const f of fronts) {
      const e = f.event, radius = sim.wave(e);
      if (radius <= 0 || e.nuclear) continue;
      if (radius < e.reach) {
        const width = Math.min(radius * .53, 4 + e.reach * .038);
        segments = band(sim, e, radius, width, FRONT, e.strength, segments);
      }
      const w = f.lastWave;
      if (w?.gain > 0) {
        const gain = e.strength * w.gain * (ctx.REDUCED ? .34 : 1);
        segments = band(sim, e, w.radius, w.width, LAST_WAVE, gain, segments);
      }
    }
    rings.submit(segments);
    const m = ctx.state?.cam?.matrixWorldInverse?.elements;
    n = 0;
    // Limit density lookups when zooming into overlapping plumes. Never
    // discard particles or change the lifetime of a ledger entry for LOD.
    let area = 0;
    for (const p of clouds) {
      if (fieldHidden(p) || (hideWake && p.kind === WAKE) || (p.kind === CROWN && p.event.column.volume)) continue;
      const radius = p.sheet ? p.radius * p.sheet.scale : p.kind === WAKE ? wakeRadius(p)
        : p.kind === CROWN ? p.radius
        : p.kind === SMOKE ? p.radius * (0.86 + 2.25 * Math.sqrt(p.age / p.life))
        : p.radius * (0.74 + 2.5 * Math.sqrt(p.age / p.life));
      area += (p.kind === WAKE ? 0.35 : 1) * radius * radius;
    }
    const cover = Math.PI * area * uniforms.ppm.value ** 2;
    const budget = ctx.CFG?.mobileLite ? 520000 : 2200000;
    uniforms.chordSteps.value = cover > budget * 3 ? 1 : cover > budget ? 2 : 4;
    gather(clouds, m); gather(motes, m); gather(fires, m);
    heads.fill(-1);
    const scale = 255 / Math.max(1, far - near);
    for (let i = 0; i < n; i++) {
      const b = Math.min(255, Math.max(0, (depths[i] - near) * scale | 0));
      next[i] = heads[b]; heads[b] = i;
    }
    let out = 0;
    for (let b = 0; b < heads.length; b++) {
      for (let j = heads[b]; j >= 0; j = next[j]) {
        const p = items[j], t = p.age / p.life, flame = p.kind === FLAME;
        if (p.kind === WAKE || p.sheet) {
          // Reuse the motion lanes for material coordinates. The texture
          // travels with the air parcel, even when wind reverses.
          const sheet = p.sheet;
          write(sprites.data, out++, p.x,p.y,p.z, sheet ? p.radius * sheet.scale : wakeRadius(p), p.birthX,p.birthY,p.birthZ,
            p.age, p.sweep ? FINES : p.kind, sheet ? p.intensity * sheet.density * (sheet.visual ? .12 : 1) : p.intensity,
            sheet ? sheet.phase : t, p.seed);
          continue;
        }
        write(sprites.data, out++, p.x, p.y, p.z, p.radius, flame ? p.wx : p.kind === CROWN ? p.heat : p.vx, p.vy,
          flame ? p.wz : p.vz, p.age, p.kind, p.intensity, t, p.kind === CROWN ? p.haze : p.seed);
      }
    }
    // Additive, depth-tested halation shares the particle buffer and draw.
    for (let i = 0; i < count && out < capacity; i++) {
      const p = sim.projectiles[i], flare = ctx.REDUCED ? 0 : p.flare || 0;
      write(sprites.data, out++, p.px + alpha * (p.x - p.px), p.py + alpha * (p.y - p.py),
        p.pz + alpha * (p.z - p.pz), p.radius * (5.8 + 6 * flare),
        0, 0, 0, 0, HALO, p.heat * (1.16 + 3.1 * flare), flare, 0);
    }
    if (!ctx.REDUCED) for (const f of fronts) {
      if (out === capacity) break;
      const e = f.event, age = sim.time - e.time;
      if (f.sheet?.visual) continue; // the field owns the primary contact glow
      const span = e.nuclear ? 4.5 : 1.35;
      if (age < 0 || age >= span || e.water) continue;
      write(sprites.data, out++, e.x, e.y + e.crater * (.16 + (e.nuclear ? .45 * age / span : 0)), e.z,
        e.crater * (e.nuclear ? .9 + .55 * age : 1.65 + age * 2.4),
        0, 0, 0, 0, HALO, e.strength * 4 * (1 - age / span) ** (e.nuclear ? 2 : 3), .5, 0);
    }
    sprites.submit(out);
    root.visible = !!(count || n || segments);
  }

  function reset() {
    root.visible = false;
    bodies.shrink(); plasma.shrink(); rings.shrink(); sprites.shrink();
    bodies.submit(0); plasma.submit(0); rings.submit(0); sprites.submit(0);
  }
  reset();
  return { render, reset };
}
