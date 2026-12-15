import { Group } from 'three';
import { rng } from './random.js';
import { dustArrival } from './energy.js';
import { meteorDustPlan, meteorDustWind, createLastWave, advanceLastWave } from './meteor-dust.js';
import { createDustWake } from './dust-wake.js';
import { seedThermal, circulate, advanceColumn } from './nuclear-cloud.js';
import { writeScars } from './nuclear-blast.js';
import { craterUniforms } from './crater-shader.js';
import { createVfxView, CROWN, DUST, FIREBALL, FLAME, MIST, SMOKE, SPARK, SPRAY, WAKE, SURGE } from './vfx-view.js';

const TAU = Math.PI * 2;
// An entry wake is a column of soot and condensate kilometres long. It hangs,
// shears downwind and thins out over minutes, not seconds.
export const WAKE_LIFE = 70;
const WAKE_RESPONSE = .92; // relaxation rate toward the local air velocity, per second
// Fragment wakes hang for over half a minute, thinner than the main wake.
const WAKE_SECONDARY_LIFE = 36;
// Crater haze: settling dust and smoulder trapped below the rim.
export const HAZE_LIFE = 150;
const saturate = x => Math.min(1, Math.max(0, x));

// Keep the ledger arrays dense. A particle has exactly one owner, even at saturation.
function pool(live, capacity) {
  const free = Array.from({ length: capacity }, (_, slot) => ({
    slot, kind: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, wx: 0, wz: 0, rain: 0,
    heat: 0, radius: 0, age: 0, life: 0, seed: 0, intensity: 0, next: 0, event: null, entityId: null,
    sweep: null, lastWave: null, nx: 0, nz: 0,
    coarse: false, vent: false, birthX: 0, birthY: 0, birthZ: 0, haze: 0, cx: 0, cz: 0, spread: 0,
  }));
  function add() {
    const p = free.pop();
    if (p) {
      live.push(p);
      p.coarse = p.vent = false;
      p.birthX = p.birthY = p.birthZ = p.spread = 0;
      p.heat = p.age = p.next = p.wx = p.wz = p.rain = p.haze = p.cx = p.cz = 0;
    }
    return p;
  }
  function remove(i) {
    const p = live[i], last = live.pop();
    if (i < live.length) live[i] = last;
    p.event = p.entityId = p.sweep = p.lastWave = null;
    free.push(p);
  }
  function reset() {
    while (live.length) remove(live.length - 1);
    // Restore the original stagger of weather samples on replay.
    free.sort((a, b) => a.slot - b.slot);
  }
  return { live, capacity, add, remove, reset };
}

// Fuel load by structural archetype: timber roofs and shophouse contents burn,
// a glass tower burns from its floors, cast bronze and paving do not.
const FUEL = { heritage: 1, block: .8, canopy: .7, curtain: .55, dome: .5, monument: .1, statue: 0, plaza: 0,
  tower: .55, slab: .9, longspan: .85, civic: .75, frame: 1 };

// Chance that a damaged structure catches. Thermal fluence from the fireball
// falls with (crater / distance)^2, so a larger strike sets fires much
// further out; a collapse adds broken gas lines and wiring. Deterministic.
export function ignitionChance(record, e) {
  const b = record.entity;
  if (!b || e.water) return 0;
  const fuel = FUEL[record.arch?.kind] ?? .8;
  if (!fuel) return 0;
  if (e.quake) {
    // Utility failures follow actual structural loss. Pre-crack records
    // still have a full roof and must not start fires in mid-air.
    if (record.state < 3 || record.cutY >= b.y1) return 0;
    const severity = saturate(((e.intensity ?? 7)-5)/4);
    return fuel*(record.state === 4 ? .46 : .18)*(.35+.65*severity);
  }
  const d = Math.max(1, Math.hypot(b.x - e.x, b.z - e.z));
  const thermal = .7 * Math.min(1, ((e.nuclear ? .28 * e.reach : e.crater * 1.4) / d) ** 2);
  // Broken gas lines and wiring: more of them under a heavier strike.
  const scale = .35 + .65 * Math.min(1, e.crater / 70);
  const wreck = (record.state >= 3 ? .1 + .22 * Math.min(1, record.pressure) : record.state >= 2 ? .03 : 0) * scale;
  return Math.min(.92, fuel * (thermal * (e.secondary ? .35 : 1) + wreck));
}

// Air speed at 10 m (m/s) from the weather's effective wind strength.
export const ambientWind = strength => 1.2 + 2.2 * Math.min(2.8, Math.max(0, strength));

// Power-law shear over a city: about x1.4 at 100 m, x1.8 at 600 m. Never the
// meteor's doing: every size drifts in the same Jakarta air.
export const windShear = h => Math.min(1.85, Math.max(.7, (Math.max(4, h) / 10) ** .14));

// Spatially coherent turbulence: the curl of a slowly evolving stream
// function, so neighbouring smoke shares an eddy instead of each puff
// circling on its own. Divergence-free in plan; scaled by the local wind.
export function curlNoise(x, z, t, amp, out) {
  const L1 = 1 / 190, L2 = 1 / 83, w1 = .021, w2 = .047;
  // psi = sin(a)cos(b)/L + .45 sin(c)cos(d)/L'
  const a = x * L1 + t * w1, b = z * L1 * 1.13 - t * w1 * .7;
  const c = x * L2 * .9 - z * L2 * .4 + t * w2, d = z * L2 + x * L2 * .35 - t * w2 * 1.3;
  const dpdz = -Math.sin(a) * Math.sin(b) * 1.13 + .45 * (Math.cos(c) * -.4 * Math.cos(d) - Math.sin(c) * Math.sin(d));
  const dpdx = Math.cos(a) * Math.cos(b) + .45 * (Math.cos(c) * .9 * Math.cos(d) - Math.sin(c) * Math.sin(d) * .35);
  out[0] = amp * dpdz; out[1] = -amp * dpdx;
  return out;
}

export function createEffects(ctx, sim) {
  const scope = ctx.resources.createScope('disaster:effects');
  const root = new Group();
  root.name = 'disaster-effects';
  root.userData.dyn = true;
  const lite = ctx.CFG?.mobileLite;
  const clouds = pool(sim.ledger.smoke, lite ? 512 : 1280);
  const motes = pool([], lite ? 448 : 1280);
  const fires = pool(sim.ledger.fires, lite ? 32 : 80);
  const fronts = pool([], 12);
  const vents = pool([], lite ? 20 : 40);
  const capacity = clouds.capacity + motes.capacity + fires.capacity;
  const view = createVfxView(ctx, root, scope, capacity, fronts.capacity);
  ctx.scene.add(root);
  const wind = [0, 0], eddy = [0, 0], blast = {}, sweepWind = {};
  const groundProbeA = {}, groundProbeB = {}, groundPacket = {};
  const roadSearch = { driveOnly: true, maxDist: 4 };
  let tick = 0, serial = 0;
  const wake = createDustWake(ctx,sim,scope,weather,curlNoise,windShear,releaseWake);
  const burning = new Set(), exposed = new Map();

  function weather(p) {
    const U = ctx.U;
    const w = ctx.windAt?.(p.x, p.z, U?.uTime?.value ?? sim.time, wind);
    const base = U?.uWind?.value;
    // uWindMeta.x is the pattern advection speed, not air speed. Smoke moves
    // with the air: ~1.2 m/s calm to ~7.4 m/s in a storm at 10 m, with the
    // local field only bending the direction and modulating it by +-40%.
    const strength = U?.uWindMeta?.value.z ?? base?.z ?? 1;
    const speed = ambientWind(strength);
    const local = w ? Math.hypot(w[0], w[1]) : 0, mean = Math.max(.05, strength * .85);
    const m = w && local > 1e-4 ? speed * Math.min(1.4, Math.max(.6, local / mean)) / local : 0;
    p.wx = w ? w[0] * m : (base?.x ?? 0) * speed;
    p.wz = w ? w[1] * m : (base?.y ?? 0) * speed;
    p.rain = saturate(ctx.rainAtSafe?.(p.x, p.z) ?? U?.uRainOn?.value ?? 0);
  }

  function emit(kind, x, y, z, vx, vy, vz, radius, life, intensity) {
    const p = (kind === SPARK || kind === SPRAY ? motes : clouds).add();
    if (!p) return;
    p.kind = kind;
    p.x = x; p.y = y; p.z = z;
    if (kind === WAKE) { p.birthX = x; p.birthY = y; p.birthZ = z; }
    p.vx = vx; p.vy = vy; p.vz = vz;
    p.radius = radius; p.life = life; p.intensity = intensity;
    p.seed = (++serial * 0.61803398875) % 1;
    // Resolve the dense fraction separately from airborne fines. Keep the
    // split deterministic without another random draw per emission.
    p.coarse = kind === DUST && p.seed < .6;
    if (kind !== SPARK && kind !== SPRAY) weather(p);
    return p;
  }

  function ignite(x, y, z, radius, life, seed, entityId = null) {
    const p = fires.add();
    if (!p) return;
    p.kind = FLAME; p.x = x; p.y = y; p.z = z;
    p.radius = radius; p.life = life; p.intensity = 1;
    p.seed = seed; p.entityId = entityId;
    weather(p);
  }

  function releaseWake(f) {
    // Sample the outgoing field in world space, including its lee pockets,
    // local velocities and vertical distribution. No new radial emitter.
    const stride = Math.ceil(f.n/(lite ? 8 : 12));
    const life = Math.min(48,f.e.lifetime-f.time);
    if (life <= 0) return;
    const [low,mid,high] = f.layers;
    for (let j=1; j<f.n; j+=stride) for (let i=1; i<f.n; i+=stride) {
      const k = j*f.n+i, mass = low[k]+mid[k]+high[k];
      if (mass < .04) continue;
      const x = f.ox+i*f.cell-f.half, z = f.oz+j*f.cell-f.half;
      const y = ctx.getGroundY(x,z)+(5*low[k]+22*mid[k]+58*high[k])/mass;
      reserveClouds(1);
      emit(DUST,x,y,z,f.vx[k],.15,f.vz[k],stride*f.cell*.68,life,Math.min(.85,mass));
    }
  }

  function airburst(p) {
    const rand = rng(p.seed ^ (p.bursts * 0x45d9f3b));
    const r = p.radius;
    for (let i = 0; i < (lite ? 6 : 11); i++) {
      const a = i * 2.39996, dx = Math.cos(a), dz = Math.sin(a);
      const v = (2 + rand()*4) * r;
      emit(FIREBALL, p.x + dx*r, p.y + (rand()-.5)*r, p.z + dz*r, dx*v, p.vy*.21 + rand()*v,
        dz*v, r*(.65 + rand()*.81), .54 + rand()*.82, ctx.REDUCED ? .27 : .94);
      for (let j = 0; j < 4; j++) {
        const k = .24 + rand()*.56;
        emit(SPARK, p.x, p.y, p.z, p.vx*k + dx*v, p.vy*k, p.vz*k + dz*v,
          r*(.037 + rand()*.066), .42 + rand()*.72, 1);
      }
    }
  }

  function excavate(e) {
    const rand = rng(e.seed ^ 0x83f1), r = e.crater;
    // Rising hot core and peripheral jets originate at the excavation even for roof hits.
    for (let i = 0; i < (lite ? 9 : 17); i++) {
      const a = i * 2.39996, dx = Math.cos(a), dz = Math.sin(a);
      const d = rand() * r * .72, x = e.x + dx*d, z = e.z + dz*d;
      const speed = (.38 + rand()) * r;
      const y = Math.max(ctx.getGroundY(x,z), ctx.terrain?.getBaseY?.(x,z) ?? 0);
      const lobe = emit(FIREBALL, x, y + r*.09, z, dx*speed, (.55 + rand())*r, dz*speed,
        r*(.25 + rand()*.29), 6.5 + rand()*3.8, ctx.REDUCED ? .4 : 1);
      // The central flash leads. Peripheral jets break through in sequence.
      if (lobe) {
        lobe.next = i === 0 ? 0 : .045 + .42*d/r + .14*lobe.seed;
        lobe.heat = 1.2;
        if (lobe.next) lobe.intensity = 0;
      }
      if (i >= (lite ? 3 : 5) || sim.terrain?.waterAt(x,z)) continue;
      const vent = vents.add();
      if (!vent) continue;
      // Sample one contiguous hot bed. The peripheral explosion jets
      // above die away instead of becoming permanent chimney locations.
      vent.cx = e.x; vent.cz = e.z;
      vent.spread = .08*r + .25*d;
      vent.x = x; vent.z = z;
      vent.radius = r * (.205 + .045*rand());
      vent.life = 128 + .82*r + rand()*38;
      vent.seed = rand();
    }
    // A few low sources spread over the bowl keep it filled after the column lifts.
    const pools = lite ? 2 : 4;
    for (let i = 0; i < pools; i++) {
      const v = vents.add();
      if (!v) break;
      const a = i * 2.39996 + rand(), d = r * (.12 + .38 * rand());
      v.haze = 1;
      v.x = v.cx = e.x + Math.cos(a) * d;
      v.z = v.cz = e.z + Math.sin(a) * d;
      v.spread = r * .62;
      v.radius = r * (.2 + .06 * rand());
      v.life = HAZE_LIFE + r * .4 + rand() * 40;
      v.next = 1.2 + rand() * 1.5;
      v.seed = rand();
    }
  }

  // The pressure wave outruns the rolling dust. Sample a broken, downrange-
  // weighted curtain with a low skirt and higher ballistic lobes.
  function curtain(e, bearing, skew) {
    const rand = rng(e.seed ^ 0x52acd), count = lite ? 30 : 52;
    for (let i = 0; i < count; i++) {
      const a = bearing + TAU * (i + .42*rand()) / count;
      const dx = Math.cos(a), dz = Math.sin(a);
      const distance = e.reach * (.73 + .14*rand() + .16*skew*Math.cos(a-bearing));
      const r = e.reach * (.062 + .035*rand()) * (lite ? 1.24 : 1);
      const p = emit(SURGE, e.x, ctx.getGroundY(e.x,e.z), e.z, dx*distance,
        e.crater * (i%4 ? .15 + .22*rand() : .85 + rand()), dz*distance,
        r, 13 + 6*rand(), .86 + .14*rand());
      if (!p) break;
      p.event = e;
      // The surge rolls out slower than the front and keeps going after it.
      p.next = dustArrival(e, e.reach);
    }
  }

  // During saturation replace spent material before cutting holes into the
  // current entry path or starving the crater. The instance budget stays fixed.
  function reserveClouds(count) {
    while (clouds.live.length > Math.max(0, clouds.capacity - count)) {
      let oldest = 0, score = -Infinity;
      for (let i = 0; i < clouds.live.length; i++) {
        const p = clouds.live[i];
        const keep = p.kind === CROWN || (p.kind === WAKE && p.life >= 50 && p.age < p.life * .87) ||
          (p.kind === DUST && p.haze && p.age < p.life * .6) ||
          (p.sweep && p.age < p.life * .84) ||
          (p.kind === SURGE && p.event) || (p.kind === FIREBALL && p.age < 2);
        // Thin each cloud across all roles before removing its remaining
        // silhouette. A whole older cap must not disappear in one frame.
        const detail = p.kind === CROWN ? (p.event.jitter-.5)*.6 : 0;
        const faded = detail + p.age / p.life - (keep ? 3 : p.vent ? 2 : p.kind === WAKE ? 1 : 0) + (p.kind === DUST ? .3 : 0);
        if (faded > score) { score = faded; oldest = i; }
      }
      clouds.remove(oldest);
    }
  }

  function impact(e) {
    const rand = rng(e.seed);
    const r = e.crater, force = Math.sqrt(r), wet = e.water;
    const n = Math.ceil((e.secondary ? 9 : 32 + r * 0.56) * (lite ? 0.56 : 1));
    if (!e.secondary) reserveClouds(n + (wet ? 0 : lite ? 39 : 69));
    const f = fronts.add();
    if (f) {
      f.event = e;
      if (!e.secondary && !e.nuclear) {
        f.lastWave = createLastWave(e);
        if (!wet) f.sweep = meteorDustPlan(e, lite);
      }
    }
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
      const splash = wet || (e.basinWater && jet && i % 2 === 0 && d < 3.6);
      if (!e.nuclear || wet) {
        emit(splash ? MIST : jet ? SMOKE : DUST, x, e.y, z, dx * speed, lift, dz * speed,
          radius, (splash ? 3 : jet ? 14 : 8) * (0.65 + rand()), jet ? 1 : 0.83);
      }
      for (let j = 0; j < (e.nuclear ? (i%4 === 0 ? 3 : 0) : 5); j++) {
        const v = force * (3 + rand() * 12) * bias;
        const vy = force * (1 + rand() * (splash ? 8 : 6));
        const dir = a + rand() * 0.12;
        emit(splash ? SPRAY : SPARK, x, e.y + 0.5, z, Math.cos(dir) * v, vy,
          Math.sin(dir) * v, force * (0.032 + rand() * 0.081),
          Math.min(vy / 5, (splash ? 1.9 : 0.6) + rand() * 2), 1);
      }
    }
    if (e.nuclear) {
      const column = seedThermal(e, lite, emit, reserveClouds);
      column.volume = !!ctx.GRADE?.uniforms?.uMush && !lite;
      columns.push(column);
      const full = Math.floor((ctx.GRADE?.uniforms?.uMush?.value.length ?? 0)/8);
      if (columns.length > full) columns[columns.length-1-full].volume = false;
      wake.start(e);
    }
    if (wet) return;
    if (!e.secondary && !e.nuclear) {
      excavate(e);
      curtain(e, bearing, skew);
    }
    // Hot ejecta land in downrange clusters. A road surface is not a fuel source.
    // A surface burst ignites by its thermal pulse instead (see exposure).
    const count = e.nuclear ? 0 : e.secondary ? 1 : 1 + Math.ceil(r / 29);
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
    const roll = ((Math.imul(seed ^ 0x9e37, 2654435761) >>> 0) % 1000) / 1000;
    // A structure is re-solved as later fronts arrive: it catches at most once.
    if (roll < ignitionChance(record, e) && !burning.has(id) && fires.live.length < fires.capacity * 0.85 &&
        !sim.terrain?.waterAt(b.x, b.z)) {
      // Bigger, longer fires on bigger floor plates and deeper collapse.
      const size = r * (0.5 + 0.12 * state);
      ignite(b.x, e.quake ? Math.min(cutY,b.y0+2) : cutY, b.z, size, (e.nuclear ? e.lifetime * .56 : 30) + (seed % 52) + 25 * (state >= 3), (seed & 255) / 256, id);
      burning.add(id);
      exposed.delete(id);
    } else if ((e.regional || e.quake) && !burning.has(id) && exposed.size < 128 && ignitionChance(record,e) > 0) {
      exposed.set(id, { e, size: r, roll });
    }
  }

  // Revisit only damaged, combustible neighbours. A live upwind fire is
  // required and each new ignition must mature before spreading further.
  function spread() {
    for (const [id, candidate] of exposed) {
      const { e, size, roll } = candidate;
      const record = sim.ledger.entities.get(id), b = record?.entity;
      if (!b || sim.time >= e.time + e.lifetime || burning.has(id)) { exposed.delete(id); continue; }
      if (fires.live.length >= fires.capacity * .9) return;
      for (const f of fires.live) {
        if (f.age < 7 + 15 * roll || f.rain > .4 || f.intensity < .4) continue;
        const dx = b.x-f.x, dz = b.z-f.z;
        if (dx*dx + dz*dz > (size + f.radius*3)**2 || dx*f.wx + dz*f.wz < 0) continue;
        if (!sim.terrain?.waterAt(b.x,b.z)) {
          ignite(b.x, e.quake ? Math.min(record.cutY,b.y0+2) : record.cutY, b.z, size*.65, 60+90*roll, roll, id);
          burning.add(id);
        }
        exposed.delete(id);
        break;
      }
    }
  }

  // Collapse dust: a ground-hugging skirt pushed out of the crush plane,
  // heavier on the downwind side the body is falling toward.
  function billow(x, y, z, width, dx, dz, intensity) {
    if (clouds.live.length > clouds.capacity * 0.86) return;
    const n = lite ? 2 : 4, r = Math.min(14, 2.5 + width * 0.32);
    for (let i = 0; i < n; i++) {
      const a = (serial + i) * 2.39996, ox = Math.cos(a), oz = Math.sin(a);
      const lean = 0.5 + 0.5 * (ox * dx + oz * dz);
      const v = (3 + 5 * lean) * intensity;
      emit(DUST, x + ox * r * 0.6, y + 0.6, z + oz * r * 0.6, ox * v + dx * 2, 0.8 + 1.6 * intensity, oz * v + dz * 2,
        r * (0.7 + 0.4 * lean), 9 + 7 * intensity, 0.55 + 0.35 * intensity);
    }
  }

  function launch(p) {
    // The shot starts mid-flight. Extend the incoming tangent backwards,
    // including gravity, pre-age the deposit and feather the thin-air end.
    const speed = Math.hypot(p.vx, p.vy, p.vz);
    const span = Math.max(1.25, 24*p.radius/speed);
    const n = Math.ceil(speed*span / (1.02*p.radius));
    reserveClouds(n);
    p.wake = 0;
    for (let i = 1; i <= n; i++) {
      const f = i/n, age = span*f;
      const taper = 1 - f*f*(3 - 2*f);
      const w = emit(WAKE, p.x-p.vx*age, p.y-p.vy*age-4.905*age*age, p.z-p.vz*age,
        0, 2, 0, p.radius*(1.16 + .46*taper), WAKE_LIFE - 6 + 6*taper, .54*taper);
      if (!w) break;
      w.age = age;
      // Integrate the same relaxation as the fresh wake from rest.
      const blend = -Math.expm1(-WAKE_RESPONSE * age), shear = windShear(w.y);
      w.vx = w.wx * shear * blend;
      w.vz = w.wz * shear * blend;
      w.x += w.wx * shear * (age - blend / WAKE_RESPONSE);
      w.z += w.wz * shear * (age - blend / WAKE_RESPONSE);
      w.y += 2 * age;
    }
  }

  function trail(p, final = false) {
    // Continuous distance sampling on the swept segment, not on display frames.
    const dx = p.x - p.px, dy = p.y - p.py, dz = p.z - p.pz;
    const length = Math.hypot(dx, dy, dz), r = p.radius;
    const phase = (p.seed & 255) + tick * 2.39996;
    const spacing = (lite ? 1.16 : 1.02) * r;
    if (p.secondary) {
      // Fragments also lay their smoke by distance, each puff wider than the
      // gap, so a small strike leaves an unbroken ribbon rather than beads.
      // Puffs overlap by construction (radius >= 1.35 x gap), on every LOD.
      const gap = Math.max(r, lite ? 6 : 4);
      p.wake = (p.wake ?? 0);
      while (p.wake < length) {
        const f = p.wake / length, a = phase + 2.1*f, c = Math.cos(a), s = Math.sin(a);
        emit(WAKE, p.px + dx*f, p.py + dy*f, p.pz + dz*f, 0, 1 + s*.12, 0,
          Math.max(r*(1.25 + .17*c), gap*1.35), WAKE_SECONDARY_LIFE + 3*s, .44 + .4*p.heat);
        p.wake += gap;
      }
      p.wake -= length;
      if (final) emit(WAKE, p.x, p.y + r, p.z, 0, 1, 0, Math.max(r * 1.25, gap * .95), WAKE_SECONDARY_LIFE, .44 + .4 * p.heat);
    } else {
      // Carry remaining metres across ticks even as ablation changes radius.
      while (p.wake < length) {
        const f = p.wake / length, a = phase + 1.7*f;
        const c = Math.cos(a), s = Math.sin(a);
        reserveClouds(1);
        emit(WAKE, p.px + dx*f, p.py + dy*f, p.pz + dz*f,
          0, 1.7 + .12*s, 0, r*(1.64 + .06*c),
          WAKE_LIFE + 2*s, .48 + .43*p.heat);
        p.wake += spacing;
      }
      p.wake -= length;
    }
    if (p.secondary && (tick + p.seed) % (lite ? 12 : 6)) return;
    const n = p.secondary ? 1 : Math.min(5, Math.max(1, Math.ceil(length / (r * 1.4))));
    for (let i = 0; i < n; i++) {
      const t = i / n, a = phase + 1.7 * i, c = Math.cos(a), s = Math.sin(a);
      const x = p.px + dx * t, y = p.py + dy * t, z = p.pz + dz * t;
      emit(SPARK, x + c * r, y + s * r, z + s * r, p.vx * 0.45 + 13 * c,
        p.vy * 0.45 + 12 * s, p.vz * 0.45 + 13 * s, 0.095 * r, 0.45 + 0.23 * c, p.heat);
    }
  }

  // Cool, dense dust pooling on the crater floor: it rolls with the wind but the
  // rim holds it, so it lingers and drains out slowly instead of rising.
  function haze(v) {
    const fuel = 1 - v.age / v.life;
    v.next = v.age + (lite ? 1.6 : .95) + .6 * v.seed;
    const a = v.age * 1.7 + v.seed * TAU, d = v.spread * Math.sqrt((v.age * .37 + v.seed) % 1);
    const x = v.cx + Math.cos(a) * d, z = v.cz + Math.sin(a) * d;
    if (sim.terrain?.waterAt(x, z)) return;
    const p = emit(DUST, x, ctx.getGroundY(x, z) + v.radius * .35, z, v.wx * .1, .25, v.wz * .1,
      v.radius * (.75 + .35 * fuel), 26 + 10 * v.seed, (.5 + .4 * fuel) * (1 - .5 * v.rain));
    if (p) { p.haze = 1; p.cx = v.cx; p.cz = v.cz; p.spread = v.spread; }
  }

  // Raise a low packet of road grit or loose soil only when the local
  // gust has arrived. One road query and one short facade probe at birth.
  function liftMeteorDust(e, sample, lastWave) {
    const { x, z } = sample;
    if (!sim.inside(x, z) || sim.terrain?.waterAt?.(x, z) || sample.strength < .075) return;
    meteorDustWind(e, x, z, sim.time, sweepWind);
    let { x: vx, z: vz } = sweepWind;
    const groundY = ctx.getGroundY(x, z), speed = Math.hypot(vx, vz);
    const road = ctx.roadIntel?.queryGroundRoad?.(x, z, roadSearch);
    let nx = 0, nz = 0, loft = .45 + sample.rough * .8;
    if (speed > .1 && ctx.inRing) {
      groundProbeA.x = x; groundProbeA.y = groundY + 1.4; groundProbeA.z = z;
      const look = 2 + Math.min(16, speed * .55);
      groundProbeB.x = x + vx / speed * look; groundProbeB.y = groundProbeA.y; groundProbeB.z = z + vz / speed * look;
      const hit = sim.sweep?.(groundProbeA, groundProbeB, .05, groundPacket);
      if (hit && !hit.ny) {
        nx = hit.nx; nz = hit.nz;
        const into = Math.min(0, vx * nx + vz * nz);
        const curl = into * (.38 + .18 * sample.rough) * (sample.rough > .5 ? 1 : -1);
        vx -= nx * into + nz * curl; vz -= nz * into - nx * curl;
        loft -= into * .19;
      }
    }
    const strength = (.28 + .66 * Math.sqrt(sample.strength)) * (road ? .78 : 1) * (ctx.REDUCED ? .58 : 1);
    // A real flight can fill the pool with fragment trails before impact.
    // Reserve only packets that survived the terrain and water checks.
    reserveClouds(1);
    const p = emit(DUST, x, groundY + .26 * sample.radius, z, vx, loft, vz, sample.radius, sample.life, strength);
    if (!p) return;
    p.sweep = e; p.lastWave = lastWave; p.nx = nx; p.nz = nz;
    p.birthX = x; p.birthY = p.y; p.birthZ = z;
    p.coarse = false;
  }

  const columns = [];
  const scarU = craterUniforms(ctx);

  function step(dt) {
    writeScars(scarU, sim);
    tick++;
    for (let i=columns.length-1; i>=0; i--) {
      const c = columns[i], t = sim.time-c.e.time;
      if (t >= c.e.lifetime) columns.splice(i,1);
      else advanceColumn(c,t,dt,tick,weather,windShear);
    }
    wake.step();
    if (exposed.size && tick % 60 === 0) spread();
    for (let i = fronts.live.length - 1; i >= 0; i--) {
      const f = fronts.live[i], e = f.event, radius = sim.wave(e);
      if (f.lastWave) advanceLastWave(f.lastWave, sim.time);
      if (f.sweep) {
        const plan = f.sweep;
        while (plan.cursor < plan.samples.length && plan.samples[plan.cursor].time <= sim.time) {
          liftMeteorDust(e, plan.samples[plan.cursor++], f.lastWave);
        }
        if (plan.cursor === plan.samples.length) f.sweep = null;
      }
      if (radius >= e.reach) {
        if (!f.lastWave || f.lastWave.done) fronts.remove(i);
        continue;
      }
      if (radius < e.crater || radius < f.next || e.secondary) continue;
      f.next = radius + e.reach * .054;
      // Humid air behind the front briefly condenses into a Wilson shell.
      const wilson = e.reach * (e.nuclear ? .62 : .42);
      if (!e.nuclear && !e.water && radius < wilson && !ctx.REDUCED) {
        for (let j = 0; j < (lite ? 5 : 11); j++) {
          const a = j * 2.39996 + tick * .7, el = .25 + .9 * ((j * .618) % 1);
          const dx = Math.cos(a) * Math.cos(el), dz = Math.sin(a) * Math.cos(el);
          emit(MIST, e.x + dx * radius, ctx.getGroundY(e.x, e.z) + Math.sin(el) * radius * .8, e.z + dz * radius,
            dx * 9, 2, dz * 9, radius * .16, 1.1 + .5 * ((j * .37) % 1), .7 * (1 - radius / wilson));
        }
      }
      if (e.nuclear && !e.water) continue;
      for (let j = 0; j < (lite ? 7 : 15); j++) {
        const a = j * 2.39996 + tick, dx = Math.cos(a), dz = Math.sin(a);
        const x = e.x + dx * radius, z = e.z + dz * radius;
        const water = sim.terrain?.waterY?.(x, z);
        emit(water != null || e.water ? MIST : DUST, x, water ?? ctx.getGroundY(x, z), z, dx * 12, 4, dz * 12,
          Math.sqrt(e.reach) * 1.04, e.water ? 3.2 : 5.6, .96 * (1 - .73 * radius / e.reach));
      }
    }
    for (let i = vents.live.length - 1; i >= 0; i--) {
      const v = vents.live[i];
      v.age += dt;
      if (v.age >= v.life) { vents.remove(i); continue; }
      if (v.age < v.next) continue;
      if (v.haze) { weather(v); haze(v); continue; }
      // Slowly shifting updrafts feed the same core. The source radius
      // shrinks as the bed cools. Check terrain at the actual source.
      const angle = TAU*v.seed + .48*v.age + .32*Math.sin(v.age*.8 + v.seed*17);
      const spread = v.spread * (1 - .45*v.age/v.life);
      v.x = v.cx + Math.cos(angle)*spread;
      v.z = v.cz + Math.sin(angle)*spread;
      weather(v);
      const fuel = Math.sqrt(1 - v.age / v.life);
      v.next = v.age + (.54 + .39*v.seed) / (.46 + fuel);
      // Feed the rising column after the first ejecta have cleared the rim.
      const water = sim.terrain?.waterY?.(v.x, v.z);
      if (water == null && v.age < 8 && v.rain < .55) {
        const lift = 1 - v.age / 8;
        emit(FIREBALL, v.x, ctx.getGroundY(v.x,v.z) + v.radius, v.z,
          0, 8 + v.radius*2.6, 0, v.radius*(1.4 + lift),
          4 + 2*lift, lift*(ctx.REDUCED ? .24 : .8));
      }
      const steam = water != null || v.rain > .55;
      reserveClouds(1);
      const plume = emit(steam ? MIST : SMOKE, v.x, water ?? ctx.getGroundY(v.x,v.z), v.z,
        0, 3 + 2.1*Math.sqrt(v.radius)*fuel, 0, v.radius*(.94 + .32*fuel),
        steam ? 16 : 35 + v.seed*4, (lite ? .73 : .54)*fuel);
      if (plume) {
        plume.vent = true;
        plume.heat = fuel * (steam ? .52 : 1.45);
        // Offset relative to the moving column, not a tether to the ground.
        plume.cx = v.x - v.cx; plume.cz = v.z - v.cz;
        plume.spread = Math.max(5, v.radius * 1.4);
      }
    }
    for (let i = clouds.live.length - 1; i >= 0; i--) {
      const p = clouds.live[i];
      if (p.kind === CROWN) {
        p.age += dt;
        if (p.age >= p.life) clouds.remove(i);
        else circulate(p, dt, tick, weather, windShear, ctx.REDUCED);
        continue;
      }
      if (((tick + p.slot) & 7) === 0) weather(p);
      if (p.kind === FIREBALL && p.next > 0) {
        p.next -= dt;
        if (p.next > 0) continue;
        p.intensity = ctx.REDUCED ? .4 : 1;
      }
      if (p.kind === SURGE && p.event) {
        p.age += dt;
        const u = saturate(p.age / p.next), spread = u * (2 - u + .35 * (1 - u) ** 2);
        // The dense curtain travels on its launch momentum. Fine dust
        // stripped from the front is emitted separately in the front loop.
        p.x = p.event.x + p.vx * spread;
        p.z = p.event.z + p.vz * spread;
        p.y = (sim.terrain?.waterY?.(p.x,p.z) ?? ctx.getGroundY(p.x,p.z))
          + p.radius*.26 + p.vy*4*u*(1-u);
        if (u === 1) {
          p.event = null;
          p.vx = p.vz = p.vy = 0;
          p.next = p.age;
        }
        continue;
      }
      p.age += dt * (1 + p.rain * (p.kind === WAKE ? .38 : 1.5));
      if (p.age >= p.life) { clouds.remove(i); continue; }
      if (p.kind === SURGE) {
        // At maximum runout the radial speed is zero. The remaining
        // suspended material settles locally, including on sloping terrain.
        const floor = sim.terrain?.waterY?.(p.x,p.z) ?? ctx.getGroundY(p.x,p.z);
        p.y = floor + p.radius*.26 * saturate((p.life-p.age)/(p.life-p.next));
        continue;
      }
      const old = p.age / p.life;
      // Suspended grit gradually entrains in the weather, retaining its
      // velocity through the trailing roll. No instantaneous wind handoff.
      const mix = p.sweep ? saturate((p.age - .45) / (2.2 + .13 * p.life)) : 0;
      const drift = mix * mix * (3 - 2 * mix);
      const k = p.sweep ? -Math.expm1(-dt * (.82 + drift * .35))
        : dt * (p.kind === DUST ? .9 : p.kind === WAKE ? WAKE_RESPONSE : .55) * (1 + 1.6 * old);
      const rise = p.kind === SMOKE ? 2.6 : p.kind === WAKE ? .25 : p.kind === MIST ? 0.4 : p.haze ? .02 : 0.1;
      const h = Math.max(0, p.y - (p.kind === WAKE ? 0 : ctx.getGroundY(p.x, p.z)));
      // The rising jet entrains air over several source radii. Ground dust
      // stays sheltered until lofted. The sky wake keeps its own response.
      let coupling = 1;
      if (p.vent) coupling = saturate(h / Math.max(16, 3.2*p.radius));
      else if (p.kind === FIREBALL) coupling = .12 * old;
      else if (p.coarse) coupling = .065 * saturate(h / p.radius);
      else if (p.sweep) coupling = drift * (.74 + .26 * saturate(h / 8));
      else if (p.kind === DUST && !p.haze) coupling = (.12 + .88*saturate(h/10)) * saturate(p.age/1.8);
      else if (p.kind === SMOKE || p.kind === MIST) coupling = saturate(p.age/2.4);
      const shear = windShear(h) * coupling;
      let tx = p.wx * shear, tz = p.wz * shear;
      // Only entrained smoke follows the passing gust. Ballistic ejecta
      // and the advancing dust skirt already carry their own launch impulse.
      if ((p.kind === WAKE || p.vent || (p.kind === DUST && !p.haze && !p.sweep && sim.ledger.zones?.length)) && h < 100 && sim.field) {
        sim.field(p.x, p.z, blast);
        const impulse = (1 - h/100) * (p.kind === DUST && !blast.surfaceWind ? 0 : 22);
        tx += impulse * blast.wx;
        tz += impulse * blast.wz;
      }
      if (p.sweep) {
        meteorDustWind(p.sweep, p.x, p.z, sim.time, sweepWind, p.lastWave);
        // Fine grains remain ground-hugging; local weather takes over as
        // the contact gust decays, rather than moving the whole impact.
        const slip = 1 - saturate(h / 15);
        const wall = Math.min(0, sweepWind.x * p.nx + sweepWind.z * p.nz) * (1 - saturate(p.age / 1.25));
        tx += slip * (sweepWind.x - p.nx * wall - p.nz * wall * .36);
        tz += slip * (sweepWind.z - p.nz * wall + p.nx * wall * .36);
      }
      let swirl = p.sweep ? .8 + .45 * (p.nx !== 0 || p.nz !== 0) : coupling;
      if (p.haze) {
        // The bowl is sheltered: only a fraction of the wind reaches the floor,
        // and the rim turns back anything drifting past it.
        // As the floor cools the bowl stops holding it: the fine haze lifts over
        // the rim and drains downwind until it is gone.
        const release = p.coarse ? 0 : saturate((old - .35) / .4);
        const ox = p.x - p.cx, oz = p.z - p.cz, o = Math.hypot(ox, oz), back = Math.max(0, o - p.spread) * .25 * (1 - release);
        tx = tx * (.15 + .85 * release) - (o ? ox / o * back : 0);
        tz = tz * (.15 + .85 * release) - (o ? oz / o * back : 0);
        swirl *= .4;
      }
      curlNoise(p.x, p.z, sim.time, (p.sweep ? .6 : 0) + swirl * (.06 + .18 * Math.hypot(p.wx, p.wz)), eddy);
      p.vx += k * (tx + eddy[0] - p.vx);
      p.vz += k * (tz + eddy[1] - p.vz);
      if (p.heat > 0) {
        // Buoyant acceleration from excess temperature, opposed by
        // quadratic drag. Entrainment and rain cool the rising mixture.
        const drag = .063 / Math.max(1, Math.sqrt(p.radius));
        p.vy += dt * (9.81*p.heat/(1+p.heat) - drag*p.vy*Math.abs(p.vy));
        p.heat *= Math.exp(-dt * ((p.vent ? .095 : .075) + (p.vent ? .008 : .012)*Math.abs(p.vy) + .28*p.rain));
      } else {
        // Cool dust settles out (sedimentation); cool smoke drifts level.
        const settle = p.coarse ? -(1.8 + 2*p.seed) * (1 + p.rain) : p.kind === DUST && !p.haze ? -.35 * old : 0;
        const roll = p.sweep ? sweepWind.roll * (2.8 + .18 * p.radius) : 0;
        p.vy += k * (rise * (1 - old) + settle + roll - p.vy);
      }
      if (p.vent) {
        // Entrainment consumes the remaining lateral offset over the
        // first few metres of rise, preserving all advected displacement.
        const mix = -Math.expm1(-Math.max(0, p.vy) * dt / p.spread);
        p.x -= p.cx * mix; p.z -= p.cz * mix;
        p.cx *= 1 - mix; p.cz *= 1 - mix;
      }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.kind === DUST) {
        const ground = ctx.getGroundY(p.x, p.z);
        if (p.y <= ground) {
          p.y = ground;
          if (p.coarse) {
            p.vx = p.vy = p.vz = 0;
            p.intensity *= Math.exp(-dt * (p.haze ? .12 : .85));
          }
        }
      }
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
      // Fire smoke is buoyant: it climbs until entrainment cools it, then
      // leans over in the stronger wind aloft and spreads out.
      const s = emit(SMOKE, p.x, p.y + r * 1.44, p.z, p.wx*.12 + Math.sin(a), 7, p.wz*.12 + Math.cos(a),
        r * 0.95, 22 + p.seed * 10, p.intensity * 0.79);
      if (s) s.heat = .5 * p.intensity * (1 - p.rain * .6);
      emit(SPARK, p.x, p.y + r, p.z, p.wx * 0.35, 9 + r, p.wz * 0.35, r * 0.065, 1.17, p.intensity);
    }
    for (const p of sim.projectiles) trail(p);
  }

  function render(alpha = 1) {
    wake.render();
    view.render(sim, alpha, clouds.live, motes.live, fires.live, fronts.live);
  }
  function reset() {
    tick = serial = 0;
    columns.length = 0;
    wake.reset();
    burning.clear();
    exposed.clear();
    clouds.reset(); motes.reset(); fires.reset(); fronts.reset(); vents.reset();
    scarU.uScarCount.value = 0;
    view.reset();
  }
  scope.trackCleanup(() => { reset(); root.removeFromParent(); });
  function stats() {
    let spray = 0;
    for (const p of motes.live) if (p.kind === SPRAY) spray++;
    return {
      particles: clouds.live.length + motes.live.length + fires.live.length,
      capacity, smoke: clouds.live.length, sparks: motes.live.length - spray, spray, fires: fires.live.length,
      fronts: fronts.live.length, vents: vents.live.length,
    };
  }
  // A body removed on contact still owes its last segment of wake.
  function landed(p) { trail(p, true); }
  function lastWave(e) {
    for (const f of fronts.live) if (f.event === e) return f.lastWave;
  }
  return { launch, airburst, impact, damage, billow, landed, lastWave, step, render, reset, dispose: scope.dispose, stats, dustAt: wake.densityAt };
}
