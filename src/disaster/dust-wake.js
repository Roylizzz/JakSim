import { DataTexture, LinearFilter } from 'three';
import { arrival, impactEnergy } from './energy.js';
import { blastFlow, blastWeight, ambientWeight } from './nuclear-blast.js';
import { nuclearSweepOf } from './nuclear-tuning.js';

const unit = x => Math.max(0, Math.min(1, x));
const smooth = x => (x = unit(x), x*x*(3-2*x));
const slots = 4;
// Layer mid-heights (m): the ground surge, eddy-lifted debris, the high wake.
export const LAYER_H = [6, 26, 70];
// Grid half-size relative to the blast reach: room for the surge to run out.
export const SPAN = 1.18;
import { SURGE_K, surgeTime, surgeRadius, surgeArrival, innerSurge } from './sweep.js';
export { surgeTime, surgeRadius, surgeArrival, innerSurge };

// One continuous density field per surface burst, not particles. Three layers
// of a 2.5D grid carry the dust:
//   low   the ground-hugging surge, raised where the front has passed;
//   mid   material lifted by turbulence and forced up by buildings;
//   high  the trailing wake that mixes into the plume and leaves on the wind.
// Every update advects each layer semi-Lagrangian through
//   V = wb(t, h) * V_blast(r, t) + wa(t, h) * (shear(h) - shear(low)) * wind + V_turb,
// with the low layer's ambient drift carried by the grid frame itself, then
// exchanges density between layers (entrainment, forced ascent, buoyancy,
// settling). Buildings deflect and slow the flow and push it upward; their
// edges and lee add turbulence. The column draws the field in at its foot.
function sample(a, n, x, z) {
  if (x < 0 || z < 0 || x > n-1 || z > n-1) return 0;
  const i = Math.min(n-2, Math.floor(x)), j = Math.min(n-2, Math.floor(z)), k = j*n+i;
  x -= i; z -= j;
  return (a[k]*(1-x)+a[k+1]*x)*(1-z) + (a[k+n]*(1-x)+a[k+n+1]*x)*z;
}

// Smooth value noise on a coarse lattice: patchy supply at block scale.
function hash2(i, j, s) {
  let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(s, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function patch(x, z, s) {
  const i = Math.floor(x), j = Math.floor(z), u = x-i, v = z-j;
  const a = hash2(i,j,s), b = hash2(i+1,j,s), c = hash2(i,j+1,s), d = hash2(i+1,j+1,s);
  const su = u*u*(3-2*u), sv = v*v*(3-2*v);
  return (a*(1-su)+b*su)*(1-sv) + (c*(1-su)+d*su)*sv;
}

function makeField(e, n) {
  const layer = () => new Float32Array(n*n);
  const half = e.reach*SPAN, cell = 2*half/(n-1);
  // Site data lives on a grid anchored at ground zero, a little larger than
  // the drifting density grid, so crater, roads and blocks stay put while
  // the dust moves over them.
  const A = Math.ceil(2*half*1.45/cell)+1, anchor = () => new Float32Array(A*A);
  // Coherent block-scale drag varies by trigger. The same local travel
  // distance drives the head, its source and the trailing exchange.
  const shape = layer(), distance = layer();
  for (let j=0; j<n; j++) for (let i=0; i<n; i++) {
    const dx = i*cell-half, dz = j*cell-half;
    shape[j*n+i] = .77+.46*patch(dx/160,dz/160,e.seed);
  }
  return { e, n, half, cell, shape, distance, time: 0, ox: e.x, oz: e.z,
    layers: [layer(), layer(), layer()], next: [layer(), layer(), layer()],
    A, ax0: e.x-(A-1)/2*cell, az0: e.z-(A-1)/2*cell,
    known: new Uint8Array(A*A), ground: anchor(), supply: anchor(), tall: anchor(), lost: anchor(),
    at: new Int32Array(n*n), vx: layer(), vz: layer(), turb: layer(), wb: layer(), sx: layer(), sz: layer(),
    radial: new Float32Array(160), lift: new Float32Array(160),
    flowX: 0, flowZ: 0, built: -1, rebuilt: false };
}

export function createDustWake(ctx, sim, scope, weather, curl, shear = () => 1, release) {
  const u = ctx.GRADE?.uniforms, lite = !!ctx.CFG?.mobileLite, n = lite ? 65 : 129;
  const fields = [], flow = {}, swirl = [0,0], search = { driveOnly: true, maxDist: 9 };
  let texture, dirty = false;

  function start(e) {
    if (!e.nuclear || e.water) return;
    if (!texture && u?.tDustWake) {
      texture = scope.trackTexture(new DataTexture(new Uint8Array(n*n*4*slots), n, n*slots));
      texture.minFilter = texture.magFilter = LinearFilter;
      u.tDustWake.value = texture;
    }
    // Hand off suspended material to the pooled atmospheric particles.
    // The newest four wakes keep their full, independently advected grids.
    if (fields.length === slots) {
      const old = fields.shift();
      // A wake the GPU fluid drew never showed: nothing of it to hand on.
      if (!old.hidden) release?.(old);
    }
    const f = makeField(e, n);
    obstacles(f);
    fields.push(f);
    dirty = true;
    return f;
  }
  // The GPU fluid (meteor-field.js) draws this burst's sweep: the grid keeps
  // running for densityAt and the column's foot, but is not drawn.
  function hide(f, hidden) {
    if (!f || f.hidden === !!hidden) return;
    f.hidden = !!hidden;
    dirty = true;
  }

  // Rasterise building footprints (their standing height) onto the grid.
  // Fallen height becomes rubble supply: a collapsed block raises dust.
  function obstacles(f) {
    const { e, A: N, cell, tall, lost } = f, prev = f.built < 0 ? null : Float32Array.from(tall);
    tall.fill(0);
    const bodies = ctx.analyticalPicker?.buildingsInBox ? sim.query?.(e.x, e.z, f.half*1.45*1.42) || [] : [];
    const x0 = f.ax0, z0 = f.az0;
    for (const b of bodies) {
      const damage = sim.ledger?.entities?.get(b.id);
      const h = damage?.state === 4 ? 0 : (damage?.cutY ?? b.y1 ?? 0)-(b.y0 ?? 0);
      if (!(h > 2)) continue;
      const i0 = Math.max(0, Math.floor((b.x0-x0)/cell)), i1 = Math.min(N-1, Math.ceil((b.x1-x0)/cell));
      const j0 = Math.max(0, Math.floor((b.z0-z0)/cell)), j1 = Math.min(N-1, Math.ceil((b.z1-z0)/cell));
      const ring = b.rings?.[0];
      for (let j=j0; j<=j1; j++) for (let i=i0; i<=i1; i++) {
        const x = x0+i*cell, z = z0+j*cell;
        if (ring && ctx.inRing && i1-i0 > 1 && j1-j0 > 1) {
          if (!ctx.inRing(x,z,ring)) continue;
          let courtyard = false;
          for (let r=1; r<b.rings.length; r++) if (ctx.inRing(x,z,b.rings[r])) courtyard = true;
          if (courtyard) continue;
        }
        const k = j*N+i;
        if (h > tall[k]) tall[k] = h;
      }
    }
    if (prev) for (let k=0; k<N*N; k++) if (prev[k] > tall[k]+3) lost[k] = Math.min(3, lost[k]+(prev[k]-tall[k])/12);
    f.built = sim.time;
  }

  // Radial profiles of the blast flow for this instant: the flow depends
  // only on distance and time, so cells look it up instead of solving it.
  function profile(f, t) {
    const { e, radial, lift } = f, B = radial.length, rmax = f.half*1.45;
    for (let b=0; b<B; b++) {
      const d = (b+.5)/B*rmax;
      blastFlow(e, e.x+d, e.z, t, flow);
      radial[b] = flow.x; lift[b] = flow.y;
    }
    f.rmax = rmax;
  }

  function site(f, k) {
    const x = f.ax0+(k%f.A)*f.cell, z = f.az0+Math.floor(k/f.A)*f.cell;
    f.known[k] = 1;
    f.ground[k] = ctx.getGroundY(x, z)-f.e.y;
    const wet = sim.terrain?.waterAt?.(x, z);
    const road = !wet && ctx.roadIntel?.queryGroundRoad?.(x, z, search);
    const s = f.e.seed || 0;
    // Bare yards, roadway grit and the crater's ejecta raise the most;
    // water almost nothing. Block-scale variation breaks the sheet up.
    const grain = .35+.65*patch(x/95, z/95, s)*(.6+.4*patch(x/37, z/37, s+7));
    const d = Math.hypot(x-f.e.x, z-f.e.z), crater = Math.exp(-((d/(f.e.crater*1.1))**2));
    f.supply[k] = wet ? .04 : (road ? 1.1 : .8)*grain+1.4*crater;
  }

  function advance(f, t) {
    const { e, n: N, cell, layers, next, tall, vx, vz, turb, at, A } = f;
    e.energy ??= impactEnergy(e);
    const dt = t-f.time;
    f.time = t;
    f.x = f.ox; f.z = f.oz;
    weather(f);
    const wash = 1+3*(f.rain || 0);
    const behindFront = t-e.energy.travel;
    // The grid frame drifts with the surface wind once the blast has spent
    // itself: low dust travels with it, higher layers shear past it.
    const wa0 = ambientWeight(e, Math.max(0, behindFront), LAYER_H[0]);
    const blend = -Math.expm1(-dt*.5);
    f.flowX += ((f.wx || 0)*shear(LAYER_H[0])*wa0-f.flowX)*blend;
    f.flowZ += ((f.wz || 0)*shear(LAYER_H[0])*wa0-f.flowZ)*blend;
    // The foot is continually replenished. Let the suspended layers peel
    // away while the sampling window stays over the source throughout.
    f.ox += f.flowX*dt*.16; f.oz += f.flowZ*dt*.16;
    const offset = Math.hypot(f.ox-e.x,f.oz-e.z);
    if (offset > f.half*.16) {
      f.ox = e.x+(f.ox-e.x)*f.half*.16/offset;
      f.oz = e.z+(f.oz-e.z)*f.half*.16/offset;
    }
    if (!f.rebuilt && t > e.energy.travel+2) { obstacles(f); f.rebuilt = true; }
    profile(f, sim.time);
    const B = f.radial.length, rscale = B/f.rmax, x0 = f.ox-f.half, z0 = f.oz-f.half;
    // Moving cell -> anchored site cell (nearest), -1 outside.
    for (let j=0; j<N; j++) for (let i=0; i<N; i++) {
      const ai = Math.round((x0+i*cell-f.ax0)/cell), aj = Math.round((z0+j*cell-f.az0)/cell);
      at[j*N+i] = ai > 0 && aj > 0 && ai < A-1 && aj < A-1 ? aj*A+ai : -1;
    }
    const K = nuclearSweepOf(e);
    const stem = (e.radius || 24)*K.feed, life = t/e.lifetime;
    const feeding = 1-smooth((life-.5)/.45);
    const tkeBase = Math.exp(-Math.max(0, behindFront)/(e.energy.duration*8));
    const rs = surgeRadius(e, t), T = surgeTime(e), inner = innerSurge(e,t);
    const innerSpeed = (inner-innerSurge(e,t-dt))/dt;
    const vs = t < T ? Math.min(K.head, e.reach*SURGE_K/T*Math.max(.05, t/T)**(SURGE_K-1)) : 0;

    // Pass 1: velocities, turbulence and blast share per cell (shared by
    // the layers).
    for (let j=0; j<N; j++) for (let i=0; i<N; i++) {
      const k = j*N+i, x = x0+i*cell, z = z0+j*cell;
      const dx = x-e.x, dz = z-e.z, d = Math.hypot(dx, dz) || 1;
      const b = Math.min(B-1, Math.floor(d*rscale)), v = f.radial[b];
      const shape = f.shape[k];
      const path = f.distance[k] = d/(1+(shape-1)*.5);
      if (t < T*.78 && path > rs+cell*2.5) {
        vx[k] = vz[k] = turb[k] = f.sx[k] = f.sz[k] = 0;
        continue;
      }
      let ux = v*dx/d*shape, uz = v*dz/d*shape, g = 0, h = 0;
      // The head carries what it has scoured outward at its own speed.
      const sa = t-surgeArrival(e, path);
      const carry = rs > 0 && d < e.reach ? vs*Math.exp(-(((path-rs)/(e.reach*.07))**2))*smooth(sa/.4+1) : 0;
      const second = innerSpeed* Math.exp(-(((path-inner)/(cell+inner*.14))**2))*smooth(inner/65);
      ux += (carry+second)*shape*dx/d; uz += (carry+second)*shape*dz/d;
      const s = at[k];
      if (s >= 0) {
        // Building edges: drop the component driving into the taller side,
        // slow the flow over blocks.
        const gx = (tall[s+1]-tall[s-1])/(2*cell), gz = (tall[s+A]-tall[s-A])/(2*cell);
        g = Math.hypot(gx, gz); h = tall[s];
        if (g > 1e-3) {
          const nx = -gx/g, nz = -gz/g, into = ux*nx+uz*nz;
          if (into < 0) { ux -= into*nx; uz -= into*nz; }
        }
      }
      const drag = 1-.55*smooth(h/40);
      vx[k] = ux*drag; vz[k] = uz*drag;
      turb[k] = (tkeBase*K.turbulence+.8)*(1+Math.min(2.5, g*1.6));
      f.wb[k] = Math.max(blastWeight(e, Math.max(0, t-arrival(e, d))), .3);
      curl(x, z, t, turb[k], swirl);
      f.sx[k] = swirl[0]; f.sz[k] = swirl[1];
    }

    for (let L=0; L<3; L++) {
      const src = layers[L], dst = next[L], h = LAYER_H[L];
      const reach = L === 0 ? 1 : L === 1 ? .8 : .55;
      const amb = ambientWeight(e, Math.max(0, behindFront), h)*(shear(h)-shear(LAYER_H[0]));
      const advect = [.22,.58,.84][L];
      const ax = (f.wx || 0)*amb + f.flowX*advect, az = (f.wz || 0)*amb + f.flowZ*advect;
      // Each layer's eddies turn their own way: rotate the shared curl.
      const c = Math.cos(L*2.1), sn = Math.sin(L*2.1), gain = 1+.35*L;
      for (let j=0; j<N; j++) for (let i=0; i<N; i++) {
        const k = j*N+i, wb = f.wb[k];
        const tx = (c*f.sx[k]-sn*f.sz[k])*gain, tz = (sn*f.sx[k]+c*f.sz[k])*gain;
        const ux = wb*reach*vx[k]+ax+tx, uz = wb*reach*vz[k]+az+tz;
        dst[k] = sample(src, N, i-ux*dt/cell, j-uz*dt/cell);
      }
    }

    // Pass 3: sources and exchange between layers.
    const [low, mid, high] = next;
    for (let j=0; j<N; j++) for (let i=0; i<N; i++) {
      const k = j*N+i, x = x0+i*cell, z = z0+j*cell;
      const path = f.distance[k], d = Math.hypot(x-e.x, z-e.z), s = at[k];
      if (t < T*.78 && path > rs+cell*2.5) { low[k]=mid[k]=high[k]=0; continue; }
      const age = t-surgeArrival(e, path);
      const foot = 1-smooth((d-stem*.8)/(stem*1.1));
      if (s >= 0 && age >= 0 && d < e.reach && !f.known[s]) site(f, s);
      let a = low[k], m = mid[k], q = high[k];
      if (s >= 0 && age >= 0 && d < e.reach) {
        // Raised as the flow scours the surface: thin at the passing front,
        // building over the next seconds, strongest close in.
        const scour = smooth(age/.9)*Math.exp(-Math.max(0, age-3)/(e.energy.duration*5));
        const close = 1-.55*smooth(d/e.reach);
        const target = (f.supply[s]+f.lost[s])*close*feeding*K.dust;
        a += dt*Math.max(0,target-a)*(.21+1.6*scour+.34*foot);
      }
      const b = Math.min(B-1, Math.floor(d*rscale)), up = Math.max(0, f.lift[b]);
      const block = s >= 0 ? tall[s] : 0;
      // Entrainment by turbulence, forced ascent at blocks, buoyant updraft
      // near the column; settling back as the energy dies.
      const tke = turb[k]/8;
      // The surge head: right behind the shock the scoured layer rolls up
      // into a wall tens of metres high, then slumps back as it decelerates.
      const head = age > 0 && d < e.reach ? smooth(age/.3)*Math.exp(-age/1.8)*(1-foot) : 0;
      const rolling = innerSpeed>0 ? smooth(inner/65)*Math.exp(-(((path-inner)/(cell+inner*.14))**2)) : 0;
      const ent = dt*(rolling*(e.regional ? .95 : .57)+.05*tke+.12*smooth((block-LAYER_H[0])/14)+.04*up+1.1*head);
      const ent2 = dt*(.025*tke+.1*smooth((block-LAYER_H[1])/30)+.05*up);
      const settleLow = dt*.012*wash, settleMid = dt*(.035+.02*(1-tke))*wash;
      const am = a*Math.min(.5, ent), mq = m*Math.min(.5, ent2);
      a += -am+m*settleLow*2.5;
      m += am-mq-m*settleLow*2.5+q*settleMid*.5;
      q += mq-q*settleMid*.5;
      // Only the lofted fraction exits into the column. Never remove
      // all three layers at the inlet of the updraft.
      q *= Math.exp(-dt*.34*foot);
      // Interpolation on a coarse grid can leak a faint disc ahead of the
      // leading crest. Limit only the advancing phase, never late wind drift.
      const crest = 1-smooth((path-rs-cell*.25)/(cell*1.35));
      const decay = Math.exp(-dt*wash/e.lifetime)*(crest+(1-crest)*smooth((t/T-.78)/.22));
      low[k] = unit(a*decay); mid[k] = unit(m*decay); high[k] = unit(q*decay);
    }
    f.next = layers; f.layers = next;
    dirty = true;
  }

  function step() {
    for (let i=fields.length-1; i>=0; i--) {
      const f = fields[i], age = sim.time-f.e.time;
      if (age >= f.e.lifetime) { fields.splice(i,1); dirty = true; continue; }
      const period = age < 10 ? 1/20 : age < 40 ? 1/10 : .25;
      if (age-f.time >= period-1e-7) advance(f, age);
    }
  }

  function render() {
    if (!u?.uDustFlow) return;
    for (let i=0; i<fields.length; i++) {
      const f = fields[i], age = sim.time-f.e.time;
      u.uDustAge?.value.setComponent(i,age);
      u.uDustFlow.value[i].set(surgeRadius(f.e,age), innerSurge(f.e,age), 1-smooth((age/surgeTime(f.e)-.76)/.4), 1-smooth((age/f.e.lifetime-.5)/.5));
    }
    if (!dirty || !texture) return;
    dirty = false;
    const data = texture.image.data;
    u.uDustCount.value = fields.length;
    fields.forEach((f, index) => {
      const [low, mid, high] = f.layers, show = f.hidden ? 0 : 255;
      u.uDustBox.value[index].set(f.ox, f.e.y, f.oz, f.half);
      for (let k=0; k<n*n; k++) {
        const o = 4*(index*n*n+k);
        data[o] = Math.round(show*Math.sqrt(low[k]));
        data[o+1] = Math.round(show*Math.sqrt(mid[k]));
        data[o+2] = Math.round(show*Math.sqrt(high[k]));
        const s = f.at[k], g = s >= 0 && f.known[s] ? f.ground[s] : 0;
        data[o+3] = Math.round(255*unit(.5+g/(f.half*.42)));
      }
    });
    texture.needsUpdate = true;
  }

  // Density at a world point, per layer (tests and probes).
  function densityAt(x, z) {
    const out = [0, 0, 0];
    for (const f of fields) {
      const i = (x-(f.ox-f.half))/f.cell, j = (z-(f.oz-f.half))/f.cell;
      for (let L=0; L<3; L++) out[L] = Math.max(out[L], sample(f.layers[L], f.n, i, j));
    }
    return out;
  }

  function reset() {
    fields.length = 0;
    if (u?.uDustCount) u.uDustCount.value = 0;
    dirty = false;
  }
  scope.trackCleanup(() => { if (texture && u.tDustWake.value === texture) u.tDustWake.value = null; });
  return { start, hide, step, render, reset, densityAt, fields };
}
