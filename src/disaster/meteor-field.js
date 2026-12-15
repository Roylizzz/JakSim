import { DataTexture, LinearFilter } from 'three';
import { isMeteorRoll } from './meteor-dust.js';
import { sizeOf } from './energy.js';

export const METEOR_FIELDS = 3;
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const sat = v => clamp(v,0,1);
const byte = v => Math.round(255*sat(v));
const smooth = v => { const t = sat(v); return t*t*(3-2*t); };

function bilinear(grid,n,x,z,layer) {
  if (x<0 || x>=n-1 || z<0 || z>=n-1) return 0;
  const i = Math.floor(x), j = Math.floor(z), k = layer+j*n+i;
  const u = x-i, v = z-j;
  const a = grid[k]+(grid[k+1]-grid[k])*u;
  const b = grid[k+n]+(grid[k+n+1]-grid[k+n])*u;
  return a+(b-a)*v;
}

// Scatter the existing deterministic air parcels into a single terrain-relative
// 2.5D field. The GPU sees interpolated density, not camera-facing particles.
// R: dense rolling lip, G: suspended dust, B: buoyant drift, A: terrain.
export function createMeteorField(ctx, sim, scope, weather) {
  const u = ctx.GRADE?.uniforms, lite = !!ctx.CFG?.mobileLite, n = lite ? 41 : 65;
  const slots = lite ? 2 : METEOR_FIELDS, fields = new Array(slots).fill(null);
  const support = !!u?.uMeteorFieldCount;
  const cells = n*n;
  const period = lite ? 1/20 : 1/30;
  let texture, serial = 0;
  const air = { x:0, z:0, wx:0, wz:0, rain:0 };

  function start(e, sheet) {
    if (!support || !sheet || !isMeteorRoll(e)) return;
    if (!texture) {
      texture = scope.trackTexture(new DataTexture(new Uint8Array(4*cells*slots*2), n, n*slots*2));
      texture.minFilter = texture.magFilter = LinearFilter;
      u.tMeteorField.value = texture;
    }
    let slot = fields.findIndex(f => !f);
    if (slot < 0) {
      slot = 0;
      for (let i=1;i<slots;i++) if (fields[i].order < fields[slot].order) slot = i;
      // Hand a displaced event back to the old soft sprites rather than
      // cutting its smoke out of the sky on a busy scene.
      fields[slot].sheet.visual = false;
    }
    const ground = ctx.getGroundY(e.x,e.z);
    const half = e.reach*1.12 + (70 + .9*sheet.life);
    const bin = fields[slot]?.bin ?? new Float32Array(3*cells);
    const floor = fields[slot]?.floor ?? new Float32Array(cells);
    const source = fields[slot]?.source ?? new Float32Array(cells);
    const carry = fields[slot]?.carry ?? new Float32Array(2*cells);
    const next = fields[slot]?.next ?? new Float32Array(2*cells);
    const wall = fields[slot]?.wall ?? new Float32Array(cells);
    carry.fill(0); next.fill(0); wall.fill(0);
    const hv = Math.hypot(e.vx || 0, e.vz || 0), v3 = Math.hypot(e.vx || 0, e.vy || 0, e.vz || 0);
    const skew = v3 > 0 ? Math.min(1, hv / v3) : 0;
    const f = { e, sheet, slot, order: ++serial, ground, half, bin, floor, source, carry, next, wall,
      hx: hv > 1e-3 ? e.vx / hv : 1, hz: hv > 1e-3 ? e.vz / hv : 0, skew,
      raySeed: ((e.seed ?? 0) % 360) * 0.0174532925,
      sample: e.time, ping: 0, span: sheet.life * 1.16, scale: sizeOf(e), windX: 0, windZ: 0, rain: 0,
      extent: Math.max(8,e.reach*.10), driftX: 0, driftZ: 0, refreshed: false };
    f.step = 2*half/(n-1);
    f.floorScale = Math.max(32,e.crater*.98);
    sheet.visual = true;
    fields[slot] = f;
    terrain(f);
    // Sample city building heightfield (ctx.WF) once into the 2.5D grid so
    // the dust sweep deflects around towers, channels down open streets, and
    // billows upward against blocking facades (O(1)/cell, zero raycasts).
    const wf = ctx.WF;
    if (wf?.H && wf.gw > 1 && wf.gh > 1 && Number.isFinite(ctx.SX0 + ctx.SZ0 + ctx.SW + ctx.SD)) {
      const invW = wf.gw / ctx.SW, invD = wf.gh / ctx.SD;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const wx = f.e.x - f.half + i * f.step, wz = f.e.z - f.half + j * f.step;
        const gx = Math.floor((wx - ctx.SX0) * invW), gz = Math.floor((wz - ctx.SZ0) * invD);
        if (gx >= 0 && gx < wf.gw && gz >= 0 && gz < wf.gh) {
          wall[j * n + i] = wf.H[gz * wf.gw + gx] || 0;
        }
      }
    }
    // On reusing a slot, both frames start transparent, never mix with a
    // different event's texture. The field is lazy allocated per disaster.
    const lo = slot*cells*8;
    texture.image.data.fill(0,lo,lo+cells*8);
    texture.needsUpdate = true;
  }

  function terrain(f) {
    for (let j=0; j<n; j++) for (let i=0; i<n; i++) {
      const x = f.e.x - f.half + i*f.step, z = f.e.z - f.half + j*f.step;
      f.floor[j*n+i] = (sim.terrain?.waterY?.(x,z) ?? ctx.getGroundY(x,z))-f.ground;
    }
  }

  function scatter(f,p) {
    const x = (p.x-f.e.x+f.half)/f.step, z = (p.z-f.e.z+f.half)/f.step;
    if (x < -3 || x > n+2 || z < -3 || z > n+2) return;
    const cx = clamp(Math.round(x),0,n-1), cz = clamp(Math.round(z),0,n-1);
    const h = Math.max(0,p.y-f.ground-f.floor[cz*n+cx]);
    const lead = .46 + .54 * sat(p.age / 1.15);
    const r = Math.max(1.35, (p.radius * f.sheet.scale * lead * (p.sweep ? 1.85 : 1.62)) / f.step);
    const rr = 1/(r*r);
    const swell = Math.max(5,.055*f.e.reach), loft = Math.max(9,.10*f.e.reach);
    const outer = !p.sweep;
    const above = sat((h-swell*.7)/loft);
    const material = p.intensity*f.sheet.density*(outer ? 1.92 : 1.26)*sat(p.age*8);
    const release = p.event ? 0 : smooth((p.age-(p.next??0))/3.4);
    const gain = material*(1-.80*release);
    const low = gain*(1-above)* (outer ? 1 : .75);
    const mid = gain*(.25+.42*above)*(outer ? .8 : 1);
    const high = gain*above*(outer ? .36 : .56);
    // Leave material on the actual moving trajectory. Skirt grains mostly
    // keep rolling; the slower interior carriers yield more fines.
    const shedding = material*(p.event ? (outer ? .40 : 1.40) : .077*(1-release));
    f.extent = Math.max(f.extent,h + 1.55*loft);
    const nx0 = Math.max(0,Math.ceil(x-r)), nx1 = Math.min(n-1,Math.floor(x+r));
    const nz0 = Math.max(0,Math.ceil(z-r)), nz1 = Math.min(n-1,Math.floor(z+r));
    for (let j=nz0; j<=nz1; j++) {
      const dz = (j-z)**2;
      for (let i=nx0; i<=nx1; i++) {
        const w = 1-((i-x)**2+dz)*rr;
        if (w <= 0) continue;
        const a = w*w, k = j*n+i;
        f.bin[k] += a*low; f.bin[k+cells] += a*mid; f.bin[k+cells*2] += a*high;
        f.source[k] += a*shedding;
      }
    }
  }

  // Coherent 4-stage dust transport ("geser dulu, baru buyar"):
  // 01 Initial pressure-driven sweep -> 02 Continuous radial transport ->
  // 03 Collective wind advection with shear -> 04 Turbulent diffusion & settling.
  function transport(f,age,dt) {
    const { carry, next, source, e, windX, windZ, rain, scale } = f;
    // Hand collective momentum from radial blast push to ambient wind once the surge clears.
    const ambient = .10 + .90 * smooth((age - (.45 + .35 * scale)) / (1.5 + .65 * scale));
    const speed = Math.hypot(windX,windZ);
    const ux = ambient*windX*dt/f.step, uz = ambient*windZ*dt/f.step;
    // Strong pressure-driven radial velocity field in stages 01-02 violently shoves
    // BOTH the outer surge front AND the entire inner dust mass outward from ground zero,
    // then decelerates cleanly so ambient wind takes over and sweeps the upwind side clear!
    const push = e.reach * (.145 + .048 * scale) * Math.exp(-age * (.72 - .18 * scale)) * dt / f.step;
    // Buoyant lofting: dust stays low in stage 01 under blast pressure, then thermal buoyancy
    // lifts fines into upper wind shear where ambient Jakarta wind carries & disperses them.
    const loftWindow = smooth((age - (.38 + .35 * scale)) / (1.5 + .85 * scale));
    const lift = -Math.expm1(-dt * (.115+.075*scale) * loftWindow * Math.exp(-age/(24+16*scale)) * (1-.57*rain));
    const settle = -Math.expm1(-dt * (.016 + .032 * smooth((age - (8 + 7 * scale)) / (9 + 8 * scale))) * (1 + .8 * rain));
    // Stage 04 turbulent diffusion spreads and thins the drifting cloud cleanly.
    const diffuse = .09 * smooth((age - (4.5 + 4.0 * scale)) / (6.0 + 5.0 * scale)) * Math.min(1, dt * 16);
    const dilute = Math.exp(-dt * (.058+.16*rain+.0032*ambient*speed));
    const thin = Math.exp(-dt * (.066+.12*rain+.0046*ambient*speed));
    const half = (n-1)*.5, inv = f.step/(Math.max(1,speed)*e.reach);
    const ax = windX*inv, az = windZ*inv;
    f.driftX += ambient*windX*dt;
    f.driftZ += ambient*windZ*dt;
    for (let j=0;j<n;j++) for (let i=0;i<n;i++) {
      const k = j*n+i, dx = i-half, dz = j-half;
      const r2 = .75+dx*dx+dz*dz, invR = 1 / Math.sqrt(r2);
      // Kinetic oblique butterfly momentum + radial crater-ray fingers:
      // surges aggressively downrange along (hx, hz), pinches uprange, and carves
      // ballistic ray streaks during stages 01-02 (reduces identically to radial when skew === 0).
      const align = (dx * f.hx + dz * f.hz) * invR;
      const butterfly = Math.max(.42, 1 + .82 * f.skew * align + .18 * f.skew * (1 - 2 * align * align));
      const rayAng = Math.atan2(dz, dx);
      const rayFade = Math.exp(-age * .52);
      const rayFinger = 1 + .26 * rayFade * (.58 * Math.sin(rayAng * (8 + Math.round(4 * scale)) + f.raySeed)
        + .42 * Math.sin(rayAng * (13 + Math.round(5 * scale)) - f.raySeed * 1.3));
      const radial = push * butterfly * rayFinger * invR;
      // Urban canyon deflection: tall buildings slow ground flow, channel dust
      // around facades into open streets, and force blocked dust upward.
      const hW = f.wall[k];
      const pass = hW > 6 ? 1 / (1 + .042 * (hW - 6)) : 1;
      let defX = 0, defZ = 0;
      if (hW > 6 && i > 0 && i < n - 1 && j > 0 && j < n - 1) {
        const gX = f.wall[k + 1] - f.wall[k - 1], gZ = f.wall[k + n] - f.wall[k - n];
        const gL = Math.hypot(gX, gZ);
        if (gL > 1) {
          // Tangential deflection along building wall toward lower-height street canyon.
          const nx = gX / gL, nz = gZ / gL;
          const vx = ux + dx * radial, vz = uz + dz * radial;
          const dotN = vx * nx + vz * nz;
          if (dotN > 0) { defX = -nx * dotN * (1 - pass) * .85; defZ = -nz * dotN * (1 - pass) * .85; }
        }
      }
      const stretch = 1.29+.40*clamp(dx*ax+dz*az,-.55,.70);
      const aloft = stretch*(1.40+.16*scale);
      const momX = f.hx * f.skew * push * .62, momZ = f.hz * f.skew * push * .62;
      const sx = i - (ux * stretch + dx * radial + momX) * pass - defX;
      const sz = j - (uz * stretch + dz * radial + momZ) * pass - defZ;
      const hx = i - ux * aloft - (dx * radial + momX) * .32;
      const hz = j - uz * aloft - (dz * radial + momZ) * .32;
      let lo = bilinear(carry,n,sx,sz,0)*dilute;
      let hi = bilinear(carry,n,hx,hz,cells)*thin;
      if (diffuse > .001 && i > 0 && i < n - 1 && j > 0 && j < n - 1) {
        const avgLo = (carry[k-1] + carry[k+1] + carry[k-n] + carry[k+n]) * .25 * dilute;
        const avgHi = (carry[cells+k-1] + carry[cells+k+1] + carry[cells+k-n] + carry[cells+k+n]) * .25 * thin;
        lo += (avgLo - lo) * diffuse;
        hi += (avgHi - hi) * diffuse;
      }
      const cellLift = Math.min(.75, lift * (1 + 1.5 * (1 - pass)));
      next[k] = lo*(1-cellLift) + hi*settle*.42 + dt*Math.min(2.5,source[k]);
      next[k+cells] = hi*(1-settle) + lo*cellLift;
    }
    f.carry = next;
    f.next = carry;
  }

  function step(clouds) {
    if (!texture) return;
    let changed = false;
    for (let i=0;i<slots;i++) {
      const f = fields[i];
      if (!f) continue;
      const age = sim.time-f.e.time;
      if (age >= f.span) { f.sheet.visual = false; fields[i] = null; continue; }
      const dt = sim.time-f.sample;
      if (dt < period-1e-6) continue;
      f.sample = sim.time;
      if (!f.refreshed && age >= .9) { terrain(f); f.refreshed = true; }
      f.bin.fill(0);
      f.source.fill(0);
      let wx = 0, wz = 0, rain = 0, count = 0;
      for (let j=0;j<clouds.length;j++) {
        const p = clouds[j];
        if (p.sheet !== f.sheet) continue;
        scatter(f,p);
        wx += p.wx ?? 0; wz += p.wz ?? 0; rain += p.rain ?? 0; count++;
      }
      if (!count && weather) {
        // Continue following changes in the world wind even after the last
        // carrier is recycled, instead of fading out at the old position.
        air.x = f.e.x+f.driftX; air.z = f.e.z+f.driftZ;
        weather(air);
        wx = air.wx; wz = air.wz; rain = air.rain; count = 1;
      }
      if (count) {
        const response = -Math.expm1(-dt*.89);
        f.windX += response*(wx/count-f.windX);
        f.windZ += response*(wz/count-f.windZ);
        f.rain += response*(rain/count-f.rain);
      }
      transport(f,age,dt);
      f.ping ^= 1;
      const data = texture.image.data, base = (i*2+f.ping)*cells*4;
      // Local transport and dilution do the visible work. Keep only a
      // safety feather on the last, already tenuous part before recycling.
      const safety = 1-smooth((age-f.span*.84)/(f.span*.16));
      for (let k=0;k<cells;k++) {
        const p = base+4*k, wake = f.carry[k]*safety, lift = f.carry[k+cells]*safety;
        // R still reads as the darker, low, fast head. The shed material
        // transitions in G/B so the interior has height without becoming a wall.
        data[p] = byte(Math.sqrt(f.bin[k]*.48 + wake*.125/(1+.30*wake)));
        data[p+1] = byte(Math.sqrt(f.bin[k+cells]*.60 + (.39*wake+.23*lift)/(1+.44*wake)));
        data[p+2] = byte(Math.sqrt(f.bin[k+2*cells]*.70 + .54*lift/(1+.38*lift)));
        data[p+3] = byte(.5 + .5*f.floor[k]/f.floorScale);
      }
      if (age <= period) data.copyWithin((i*2+1-f.ping)*cells*4,base,base+cells*4);
      changed = true;
    }
    if (changed) texture.needsUpdate = true;
  }

  function render() {
    if (!support) return;
    let nLive = 0;
    for (let i=0;i<slots;i++) {
      const f = fields[i];
      if (!f) continue;
      const age = sim.time-f.e.time;
      u.uMeteorFieldBox.value[nLive].set(f.e.x,f.ground,f.e.z,f.half);
      u.uMeteorFieldInfo.value[nLive].set(f.extent,f.floorScale,age,f.e.crater);
      u.uMeteorFieldFrame.value[nLive].set(i*2+1-f.ping,i*2+f.ping,sat((sim.time-f.sample)/period),slots*2);
      u.uMeteorFieldDrift.value[nLive].set(f.driftX,f.driftZ,ctx.REDUCED ? .58 : 1,(f.e.seed%997)*.019);
      u.uMeteorFieldDir?.value[nLive].set(f.hx, f.hz, f.skew, f.raySeed);
      u.uMeteorFieldAir?.value[nLive].set(f.windX,f.windZ);
      u.uMeteorContactY?.value.setComponent(nLive, (f.e.y ?? f.ground)-f.ground);
      nLive++;
    }
    u.uMeteorFieldCount.value = nLive;
  }

  function reset() {
    for (const f of fields) if (f) f.sheet.visual = false;
    fields.fill(null);
    serial = 0;
    if (support) u.uMeteorFieldCount.value = 0;
  }
  scope.trackCleanup(() => { reset(); if (support && u.tMeteorField.value === texture) u.tMeteorField.value = null; });
  return { start, step, render, reset };
}
