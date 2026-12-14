import { Group } from 'three';
import { rng } from './random.js';
import { createVfxView, DUST, FLAME, MIST, SMOKE, SPARK, SPRAY } from './vfx-view.js';

const TAU = Math.PI * 2;
const saturate = x => Math.min(1, Math.max(0, x));

// Keep the ledger arrays dense. A particle has exactly one owner, even at saturation.
function pool(live, capacity) {
  const free = Array.from({ length: capacity }, (_, slot) => ({
    slot, kind: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, wx: 0, wz: 0, rain: 0,
    radius: 0, age: 0, life: 0, seed: 0, intensity: 0, next: 0, event: null, entityId: null,
  }));
  function add() {
    const p = free.pop();
    if (p) {
      live.push(p);
      p.age = p.next = p.wx = p.wz = p.rain = 0;
    }
    return p;
  }
  function remove(i) {
    const p = live[i], last = live.pop();
    if (i < live.length) live[i] = last;
    p.event = p.entityId = null;
    free.push(p);
  }
  function reset() {
    while (live.length) remove(live.length - 1);
    // Restore the original stagger of weather samples on replay.
    free.sort((a, b) => a.slot - b.slot);
  }
  return { live, capacity, add, remove, reset };
}

export function createEffects(ctx, sim) {
  const scope = ctx.resources.createScope('disaster:effects');
  const root = new Group();
  root.name = 'disaster-effects';
  root.userData.dyn = true;
  const lite = ctx.CFG?.mobileLite;
  const clouds = pool(sim.ledger.smoke, lite ? 384 : 896);
  const motes = pool([], lite ? 448 : 1280);
  const fires = pool(sim.ledger.fires, lite ? 24 : 48);
  const fronts = pool([], 12);
  const capacity = clouds.capacity + motes.capacity + fires.capacity;
  const view = createVfxView(ctx, root, scope, capacity, fronts.capacity);
  ctx.scene.add(root);
  const wind = [0, 0];
  let tick = 0, serial = 0;

  function weather(p) {
    const U = ctx.U;
    const w = ctx.windAt?.(p.x, p.z, U?.uTime?.value ?? sim.time, wind);
    const base = U?.uWind?.value;
    const speed = U?.uWindMeta?.value.x ?? 4;
    const k = speed / Math.max(0.35, (base?.z ?? 1) * 0.85);
    p.wx = w ? w[0] * k : (base?.x ?? 0) * speed;
    p.wz = w ? w[1] * k : (base?.y ?? 0) * speed;
    p.rain = saturate(ctx.rainAtSafe?.(p.x, p.z) ?? U?.uRainOn?.value ?? 0);
  }

  function emit(kind, x, y, z, vx, vy, vz, radius, life, intensity) {
    const p = (kind === SPARK || kind === SPRAY ? motes : clouds).add();
    if (!p) return;
    p.kind = kind;
    p.x = x; p.y = y; p.z = z;
    p.vx = vx; p.vy = vy; p.vz = vz;
    p.radius = radius; p.life = life; p.intensity = intensity;
    p.seed = (++serial * 0.61803398875) % 1;
    if (kind !== SPARK && kind !== SPRAY) weather(p);
  }

  function ignite(x, y, z, radius, life, seed, entityId = null) {
    const p = fires.add();
    if (!p) return;
    p.kind = FLAME; p.x = x; p.y = y; p.z = z;
    p.radius = radius; p.life = life; p.intensity = 1;
    p.seed = seed; p.entityId = entityId;
    weather(p);
  }

  function impact(e) {
    const rand = rng(e.seed);
    const r = e.crater, force = Math.sqrt(r), wet = e.water;
    const n = Math.ceil((e.secondary ? 9 : 32 + r * 0.56) * (lite ? 0.56 : 1));
    const f = fronts.add();
    if (f) f.event = e;
    const bearing = Math.atan2(e.vz, e.vx);
    const skew = Math.hypot(e.vx, e.vz) / Math.max(1, Math.hypot(e.vx, e.vy, e.vz));
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996 + rand() * 0.36, dx = Math.cos(a), dz = Math.sin(a);
      const bias = 1 + 0.74 * skew * Math.cos(a - bearing);
      const jet = i % 3 === 0;
      const speed = (jet ? 0.6 : 4.8) * force * bias * (0.45 + rand());
      const lift = (jet ? 6 : 1.3) * force * (0.6 + rand());
      const d = r * (jet ? rand() * 0.24 : 0.25 + rand() * 0.68);
      const x = e.x + d * dx, z = e.z + d * dz;
      const radius = (0.09 + rand() * 0.16) * r;
      emit(wet ? MIST : jet ? SMOKE : DUST, x, e.y, z, dx * speed, lift, dz * speed,
        radius, (wet ? 3 : jet ? 14 : 8) * (0.65 + rand()), jet ? 1 : 0.83);
      for (let j = 0; j < 5; j++) {
        const v = force * (3 + rand() * 12) * bias;
        const vy = force * (1 + rand() * (wet ? 8 : 6));
        const dir = a + rand() * 0.12;
        emit(wet ? SPRAY : SPARK, x, e.y + 0.5, z, Math.cos(dir) * v, vy,
          Math.sin(dir) * v, force * (0.032 + rand() * 0.081),
          Math.min(vy / 5, (wet ? 1.9 : 0.6) + rand() * 2), 1);
      }
    }
    if (wet) return;
    // Hot ejecta land in downrange clusters. A road surface is not a fuel source.
    const count = e.secondary ? 1 : 1 + Math.ceil(r / 29);
    for (let i = 0; i < count; i++) {
      const a = bearing + (rand() - rand()) * Math.PI * (1.7 - skew);
      const d = r * (0.83 + rand() * (0.55 + skew));
      const cx = e.x + Math.cos(a) * d, cz = e.z + Math.sin(a) * d;
      const tongues = e.secondary ? 1 : 2 + Math.floor(rand() * 3);
      for (let j = 0; j < tongues; j++) {
        const x = cx + (rand() - .5) * force * 1.6, z = cz + (rand() - .5) * force;
        if (sim.terrain?.waterAt(x, z) || ctx.roadIntel?.isOnGroundCarriageway(x, z, .5)) continue;
        const radius = force * (j ? .13 + rand() * .25 : .38 + rand() * .43);
        ignite(x, ctx.getGroundY(x, z), z, radius, 34 + rand() * 63, rand());
      }
    }
  }

  function damage(record, e) {
    const { entity: b, state, pressure, cutY, seed, id } = record;
    if (!b || state < 2) return;
    const dx = b.x - e.x, dz = b.z - e.z;
    const k = 18 * pressure / Math.max(1, Math.hypot(dx, dz));
    const r = Math.min(12, Math.max(2, (b.x1 - b.x0 + b.z1 - b.z0) * 0.12));
    if (clouds.live.length < clouds.capacity * 0.8) {
      emit(DUST, b.x, cutY + 1, b.z, dx * k, 3 + state, dz * k, r, 4 + state, pressure);
    }
    if (!e.water && state >= 3 && pressure > 0.48 && seed % 13 === 0 &&
        fires.live.length < fires.capacity * 0.7 && !sim.terrain?.waterAt(b.x, b.z)) {
      ignite(b.x, cutY, b.z, r * 0.58, 25 + (seed % 52), (seed & 255) / 256, id);
    }
  }

  function trail(p) {
    // Continuous distance sampling on the swept segment, not on display frames.
    const dx = p.x - p.px, dy = p.y - p.py, dz = p.z - p.pz;
    const length = Math.hypot(dx, dy, dz), r = p.radius;
    const phase = (p.seed & 255) + tick * 2.39996;
    const stride = Math.max(p.secondary ? 4 : 1, Math.round(0.86 * r / Math.max(0.1, length)));
    const plume = (tick + p.seed) % stride === 0;
    if (p.secondary && !plume) return;
    const n = p.secondary ? 1 : Math.min(5, Math.max(1, Math.ceil(length / (r * 1.4))));
    for (let i = 0; i < n; i++) {
      const t = i / n, a = phase + 1.7 * i, c = Math.cos(a), s = Math.sin(a);
      const x = p.px + dx * t, y = p.py + dy * t, z = p.pz + dz * t;
      if (plume) emit(SMOKE, x, y, z, c * r * 0.64, 1 + s * r * 0.58, s * r * 0.64,
        r * (1.02 + 0.17 * c), p.secondary ? 1.4 : 3.7 + s, 0.27 + 0.45 * p.heat);
      emit(SPARK, x + c * r, y + s * r, z + s * r, p.vx * 0.45 + 13 * c,
        p.vy * 0.45 + 12 * s, p.vz * 0.45 + 13 * s, 0.095 * r, 0.45 + 0.23 * c, p.heat);
    }
  }

  function step(dt) {
    tick++;
    for (let i = fronts.live.length - 1; i >= 0; i--) {
      const f = fronts.live[i], e = f.event, radius = sim.wave(e);
      if (radius >= e.reach) { fronts.remove(i); continue; }
      if (radius < e.crater || radius < f.next || e.secondary) continue;
      f.next = radius + e.reach * 0.075;
      for (let j = 0; j < (lite ? 4 : 9); j++) {
        const a = j * 2.39996 + tick, dx = Math.cos(a), dz = Math.sin(a);
        const x = e.x + dx * radius, z = e.z + dz * radius;
        const water = sim.terrain?.waterY?.(x, z);
        emit(water != null || e.water ? MIST : DUST, x, water ?? ctx.getGroundY(x, z), z, dx * 12, 4, dz * 12,
          Math.sqrt(e.reach) * 0.55, 2.6, 0.54 * (1 - radius / e.reach));
      }
    }
    for (let i = clouds.live.length - 1; i >= 0; i--) {
      const p = clouds.live[i];
      if (((tick + p.slot) & 7) === 0) weather(p);
      p.age += dt * (1 + p.rain * 1.5);
      if (p.age >= p.life) { clouds.remove(i); continue; }
      const a = p.seed * TAU + p.age * 1.9, k = dt * (p.kind === DUST ? 1.3 : 0.76);
      const rise = p.kind === SMOKE ? 4 : p.kind === MIST ? 0.5 : 0.14;
      p.vx += k * (p.wx + 2 * Math.sin(a) - p.vx);
      p.vz += k * (p.wz + 2 * Math.cos(a) - p.vz);
      p.vy += k * (rise - p.vy);
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    }
    for (let i = motes.live.length - 1; i >= 0; i--) {
      const p = motes.live[i];
      p.age += dt;
      if (p.age >= p.life) { motes.remove(i); continue; }
      p.vy -= 9.81 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    }
    for (let i = fires.live.length - 1; i >= 0; i--) {
      const p = fires.live[i];
      if (((tick + p.slot) & 7) === 0) {
        weather(p);
        p.y = sim.ledger.entities?.get(p.entityId)?.cutY ?? ctx.getGroundY(p.x, p.z);
      }
      p.age += dt * (1 + p.rain * 5);
      if (p.age >= p.life) { fires.remove(i); continue; }
      p.intensity = saturate(1.55 * (1 - p.age / p.life)) * (1 - p.rain * 0.65);
      if (p.next > p.age) continue;
      const a = p.seed * TAU + p.age * 4, r = p.radius;
      p.next = p.age + (0.68 + p.seed * 0.41) * (1 + 5 * p.rain) / (0.3 + p.intensity);
      emit(SMOKE, p.x, p.y + r * 1.44, p.z, p.wx + Math.sin(a), 7, p.wz + Math.cos(a),
        r * 0.95, 8 + p.seed * 4, p.intensity * 0.79);
      emit(SPARK, p.x, p.y + r, p.z, p.wx * 0.35, 9 + r, p.wz * 0.35, r * 0.065, 1.17, p.intensity);
    }
    for (const p of sim.projectiles) trail(p);
  }

  function render(alpha = 1) {
    view.render(sim, alpha, clouds.live, motes.live, fires.live, fronts.live);
  }
  function reset() {
    tick = serial = 0;
    clouds.reset(); motes.reset(); fires.reset(); fronts.reset();
    view.reset();
  }
  scope.trackCleanup(() => { reset(); root.removeFromParent(); });
  function stats() {
    let spray = 0;
    for (const p of motes.live) if (p.kind === SPRAY) spray++;
    return {
      particles: clouds.live.length + motes.live.length + fires.live.length,
      capacity, smoke: clouds.live.length, sparks: motes.live.length - spray, spray, fires: fires.live.length,
      fronts: fronts.live.length,
    };
  }
  return { impact, damage, step, render, reset, dispose: scope.dispose, stats };
}
