import { phaseClock, pDelay, sDelay, longDelay } from './quake-clock.js';
import * as THREE from 'three';
import { generateQuake, slipAt } from './quake-source.js';
import { directivity, envelope, eventSpectrum, jakartaSite, liquefaction, mmi, PERIODS,
  ruptureDistance, siteModel, siteMotion } from './quake-motion.js';
import { demand, fragility, QUAKE_CLASSES, quakeClass, sampleState } from './quake-fragility.js';
import { craterUniforms, installCraterShader, QUAKE_SLIP_BINS } from './crater-shader.js';
import { construction } from './fracture-support.js';
import { archetype } from './archetype.js';
import { hash, rng } from './random.js';
import { buildRifts, createRiftMesh, packRifts, riftAt } from './quake-rift.js';

// The earthquake disaster: one physical event per trigger, routed through
// the city's existing damage, debris, collapse, prop, traffic, audio and
// shader systems. Source (quake-source.js) -> wavefield and site response
// (quake-motion.js) -> building fragility (quake-fragility.js) -> the
// grammar here that turns a damage state into what the city does.

const GN = 64;                  // site grid cells per side
const WR = 192;                 // water raster cells per side
const BUILD_BUDGET = 700;       // buildings classified per fixed tick
const SURFACE_SPEED = 1100;     // m/s, long-period surface waves in the basin
const PATH_DURATION_K = 0.012;  // playable path spread (s/km) so shaking ends crisply
const SIM_STEP = 1 / 60;
const BOILS = 420;

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

// Playable duration & sparse aftershock choreography per source type.
// Pure seismological spectra (siteMotion) stay physical for fragility; visual
// shaking compresses onto crisp, tense, distinct playable envelopes instead of
// multi-minute nonstop marathons.
export const QUAKE_TIMING = Object.freeze({
  crustal:    Object.freeze({ tdMin: 11, tdMax: 17, afterMax: 2, afterGap: [12, 16], afterStep: [15, 20], afterDur: [5.5, 8.5], ringExtra: 2.8 }),
  megathrust: Object.freeze({ tdMin: 34, tdMax: 46, afterMax: 2, afterGap: [14, 18], afterStep: [18, 24], afterDur: [8.5, 12.0], ringExtra: 6.0 }),
  intraslab:  Object.freeze({ tdMin: 16, tdMax: 23, afterMax: 1, afterGap: [13, 16], afterStep: [16, 20], afterDur: [5.0, 7.5], ringExtra: 2.5 }),
});

export function playableDuration(q) {
  const t = QUAKE_TIMING[q.kind] ?? QUAKE_TIMING.crustal;
  const lo = q.kind === 'megathrust' ? 8.0 : q.kind === 'intraslab' ? 7.0 : 6.2;
  const span = q.kind === 'megathrust' ? 1.0 : q.kind === 'intraslab' ? 0.9 : 1.0;
  const u = clamp((q.Mw - lo) / span);
  return t.tdMin + (t.tdMax - t.tdMin) * u;
}

// Diorama exaggeration, by source type. Ground motion is metres in reality,
// far below a pixel at map scale. The ground itself keeps a small fixed gain
// (see crater-shader.js); the camera and the per-building 3-mode structure sway
// grow with the view span so the shaking reads at any zoom (physics and damage
// stay physical). Each type keeps a distinct mechanical & visual signature:
//   crustal     sudden, violent, directional: sharp jolts, jagged fault scarp
//   megathrust  prolonged, colossal, regional: slow basin roll, supertalls whip
//   intraslab   deep, broad: explosive vertical P-wave punch + city-wide rattle
export const QUAKE_STYLE = Object.freeze({
  crustal:    { sway: 1.05, jolt: 1.85, roll: 1.05, heave: .95, severity: 1.75, collapse: 3.2, mode: [1.42, 1.52, 0.85, 0.95] },
  megathrust: { sway: 1.60, jolt: .72,  roll: 1.75, heave: .88, severity: 2.20, collapse: 2.8, mode: [0.58, 1.12, 1.98, 0.88] },
  intraslab:  { sway: .92,  jolt: 1.15, roll: .82,  heave: 1.85, severity: 1.90, collapse: 2.6, mode: [1.58, 1.28, 0.48, 1.88] },
});
// Visible block offset across a surface rupture, times the physical slip.
export const SCARP_GAIN = 4;
export function quakeGains(kind, span, reduced) {
  const k = QUAKE_STYLE[kind] ?? QUAKE_STYLE.crustal, v = Math.max(1, span);
  if (reduced) return { ground: .35, sway: .35 };
  return { ground: 2.4, sway: clamp(.05 * v, 2.4, 40) * k.sway };
}

export function createQuake(ctx, sim) {
  const U = craterUniforms(ctx);
  const scope = ctx.resources.createScope('disaster-quake');
  const x0 = ctx.SX0, z0 = ctx.SZ0, cw = (ctx.SX1 - ctx.SX0) / GN, ch = (ctx.SZ1 - ctx.SZ0) / GN;
  let site = null, main = null, tex = null, ribbon = null, boils = null;
  const quakes = [], jobs = [];
  let evaluated = 0, damaged = [0, 0, 0, 0, 0], tilted = 0, sheared = 0;
  // Failure modes seen this event, by grammar tag (bespoke systems included).
  const modes = new Map();
  const camShake = { a: 0, b: 0, roll: 0, pitch: 0 };
  const collapseJolts = []; // active nearby-collapse shock bursts { at, amp, freq, dir }
  const _gNow = { x: 0, y: 0, z: 0 }, _gPrev = { x: 0, y: 0, z: 0 };
  let viewSpan = 400, camFelt = 0;
  const right = new THREE.Vector3(), up = new THREE.Vector3();

  // ---- site grid (static per city, built on the first trigger) ----------
  function waterDistance() {
    const wx = (ctx.SX1 - ctx.SX0) / WR, wz = (ctx.SZ1 - ctx.SZ0) / WR;
    const d = new Float32Array(WR * WR).fill(1e9);
    for (let j = 0; j < WR; j++) for (let i = 0; i < WR; i++) {
      if (sim.terrain?.waterAt?.(x0 + (i + .5) * wx, z0 + (j + .5) * wz)) d[j * WR + i] = 0;
    }
    // Narrow canals fall between samples: their bank vertices do not.
    for (const p of ctx.waterSurfaces || []) for (const ring of p.rings || []) for (const [x, z] of ring) {
      const i = Math.floor((x - x0) / wx), j = Math.floor((z - z0) / wz);
      if (i >= 0 && j >= 0 && i < WR && j < WR) d[j * WR + i] = 0;
    }
    // Two-pass chamfer distance (3-4 weights), in metres.
    const a = Math.min(wx, wz), b = Math.hypot(wx, wz);
    for (let j = 0; j < WR; j++) for (let i = 0; i < WR; i++) {
      const k = j * WR + i; let v = d[k];
      if (i > 0) v = Math.min(v, d[k - 1] + a);
      if (j > 0) { v = Math.min(v, d[k - WR] + a); if (i > 0) v = Math.min(v, d[k - WR - 1] + b); if (i < WR - 1) v = Math.min(v, d[k - WR + 1] + b); }
      d[k] = v;
    }
    for (let j = WR - 1; j >= 0; j--) for (let i = WR - 1; i >= 0; i--) {
      const k = j * WR + i; let v = d[k];
      if (i < WR - 1) v = Math.min(v, d[k + 1] + a);
      if (j < WR - 1) { v = Math.min(v, d[k + WR] + a); if (i < WR - 1) v = Math.min(v, d[k + WR + 1] + b); if (i > 0) v = Math.min(v, d[k + WR - 1] + b); }
      d[k] = v;
    }
    return (x, z) => d[clamp(Math.floor((z - z0) / wz), 0, WR - 1) * WR + clamp(Math.floor((x - x0) / wx), 0, WR - 1)];
  }

  function buildSite() {
    const water = waterDistance(), models = new Map(), cells = [];
    for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
      const x = x0 + (i + .5) * cw, z = z0 + (j + .5) * ch;
      const elev = Math.max(0, ctx.getGroundY?.(x, z) ?? 0);
      const lat = ctx.toLL ? ctx.toLL(x, z)[1] : -6.18;
      const s = jakartaSite(lat, elev, Math.min(5, water(x, z) / 1000));
      const key = `${Math.round(s.vs30 / 8)}:${Math.round(s.H / 40)}`;
      if (!models.has(key)) models.set(key, siteModel(Math.round(s.vs30 / 8) * 8, Math.round(s.H / 40) * 40));
      cells.push({ i, j, x, z, elev, ...s, model: models.get(key) });
    }
    return { cells, water };
  }
  const cellAt = (x, z) => site.cells[clamp(Math.floor((z - z0) / ch), 0, GN - 1) * GN + clamp(Math.floor((x - x0) / cw), 0, GN - 1)];

  // ---- event field -------------------------------------------------------
  function computeField(q) {
    const ev = eventSpectrum(q), field = new Array(site.cells.length);
    let fL = 0, nL = 0;
    for (let k = 0; k < site.cells.length; k++) {
      const c = site.cells[k];
      const m = siteMotion(ev, c.model, ruptureDistance(q, c.x, c.z), directivity(q, c.x, c.z));
      m.mmi = mmi(m.pga, m.pgv);
      m.liq = liquefaction(m.pgv, c.vs30, c.waterKm, c.wtd, c.sand);
      m.R = Math.hypot(c.x - q.hypo.x, c.z - q.hypo.z, q.hypo.depth);
      m.tS = q.time + sDelay(q,m.R,q.vs);
      field[k] = m;
      fL += 1 / c.model.T0; nL++;
    }
    return { ev, field, fL: clamp(fL / nL, .1, .5) };
  }

  function uploadField(q, F) {
    const data = new Uint16Array(GN * GN * 4), h = THREE.DataUtils.toHalfFloat;
    for (let k = 0; k < F.field.length; k++) {
      const m = F.field[k], c = site.cells[k];
      data[k * 4] = h((m.pgv / 100) / (2 * Math.PI * m.fS));
      data[k * 4 + 1] = h(m.fS);
      data[k * 4 + 2] = h((m.pgd / 100) * (.25 + .75 * F.ev.surface));
      data[k * 4 + 3] = h(c.elev);
    }
    if (!tex) {
      tex = new THREE.DataTexture(data, GN, GN, THREE.RGBAFormat, THREE.HalfFloatType);
      tex.magFilter = tex.minFilter = THREE.LinearFilter;
      tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
      scope.trackTexture?.(tex);
    } else tex.image.data.set(data);
    tex.needsUpdate = true;
    U.uQkTex.value = tex;
    U.uQkBox.value.set([x0, z0, 1 / (ctx.SX1 - ctx.SX0), 1 / (ctx.SZ1 - ctx.SZ0)]);
  }

  function fadeOf(s, tNow) {
    if (!s || tNow >= s.until) return 0;
    if (tNow <= s.fadeAt) return 1;
    const u = clamp(1 - (tNow - s.fadeAt) / Math.max(0.5, s.until - s.fadeAt));
    // Smooth C2 quintic ring-down: decays organically to exact 0.0000 with zero snap-back!
    return u * u * u * (10 + u * (-15 + 6 * u));
  }

  // Same ground term as QUAKE_GLSL (crater-shader.js), for the camera,
  // the listener and tests. Metres east, up, south. Accepts optional tNow for
  // continuous sub-tick interpolation on 120Hz+ displays.
  function groundMotion(x, z, out, tNow = sim.time) {
    out.x = out.y = out.z = 0;
    const s = main?.shaking;
    if (!s) return out;
    const fade = fadeOf(s, tNow);
    if (!(fade > 1e-4)) return out;
    const style = QUAKE_STYLE[main.q.kind] ?? QUAKE_STYLE.crustal;
    const m = main.F.field[(clamp(Math.floor((z - z0) / ch), 0, GN - 1)) * GN + clamp(Math.floor((x - x0) / cw), 0, GN - 1)];
    const dx = x - s.x, dz = z - s.z, e = Math.hypot(dx, dz), R = Math.hypot(e, s.depth);
    const rx = e > 1 ? dx / e : 1, rz = e > 1 ? dz / e : 0, tx = -rz, tz = rx;
    const age = tNow - s.time, Td = s.Ts + s.pathK * R / 1000;
    const delay = sDelay(s,R,s.vs);
    const tS = age-delay, tP = age-pDelay(s,R,s.vp), tL = age-longDelay(s,e,delay);
    const aS0 = (m.pgv / 100) / (2 * Math.PI * m.fS), w = 2 * Math.PI * m.fS, wl = 2 * Math.PI * main.F.fL, ph = s.phase;
    const sc = s.scale * fade;
    const aS = aS0 * sc * envelope(tS, Td), aL = (m.pgd / 100) * (.25 + .75 * main.F.ev.surface) * sc * envelope(tL, Td * 1.15 + 2.4);
    const eP = aS0 * sc * envelope(tP, Math.max(1.4, Math.min(4.2, R / s.vs - R / s.vp)));
    const cS = (.55 * Math.sin(w * .62 * tS + ph) + Math.sin(w * tS + 1.7 * ph) + .45 * Math.sin(w * 1.55 * tS + 2.3 * ph)) * .625;
    const cR = Math.sin(w * .8 * tS + 3.1 * ph), lt = Math.sin(wl * tL + ph), lr = Math.cos(wl * .94 * tL + ph);
    const pr = .4 * eP * Math.sin(1.7 * w * tP + 2 * ph);
    out.x = (tx * cS + rx * .45 * cR) * aS + (tx * lt + rx * .55 * lr) * aL + rx * pr;
    out.z = (tz * cS + rz * .45 * cR) * aS + (tz * lt + rz * .55 * lr) * aL + rz * pr;
    out.y = aL * .62 * Math.sin(wl * .94 * tL + ph) + .38 * style.mode[3] * eP * Math.sin(2.2 * w * tP + ph)
      + .28 * style.mode[3] * aS * Math.sin(w * 1.32 * tS + 1.1 * ph);
    return out;
  }

  // ---- shaking state (main shock, then sparse tense aftershocks) ----------
  function shake(source, time, scale, tdPlay, isMain = false) {
    source.clock = phaseClock(main.q, source);
    const timing = QUAKE_TIMING[main.q.kind] ?? QUAKE_TIMING.crustal;
    const kind = main.q.kind;
    const focus = ctx.CAM?.cur ?? main.q.target;
    const rFocus = Math.hypot(focus.x - source.x, focus.z - source.z, source.depth);
    const sAtFocus = sDelay(source, rFocus, main.q.vs);
    const fadeDur = isMain ? (kind === 'megathrust' ? 6.8 : 4.4) : 2.8;
    const fadeAt = time + sAtFocus + tdPlay * 0.96 + (isMain ? timing.ringExtra * 0.35 : 0.6);
    const until = fadeAt + fadeDur;
    // Deterministic impulsive asperity rupture slams spanning the ENTIRE strong phase up to fadeAt
    // so tactile bursts keep pulsing all the way until ring-down begins.
    const kRng = rng((source.seed ^ 0x51a7c) >>> 0);
    const kicks = [];
    const spanStrong = Math.max(2.0, fadeAt - (time + sAtFocus));
    let kt = sAtFocus + (kind === 'intraslab' ? 0.12 : 0.25);
    while (kt < sAtFocus + spanStrong && kicks.length < 48) {
      const u = (kt - sAtFocus) / Math.max(1, spanStrong);
      // Keep burst energy alive across the whole plateau (never zeroing out halfway through!).
      const envK = (0.55 + 0.45 * Math.sin(Math.PI * clamp(u))) * (0.72 + 0.48 * kRng());
      const ang = kRng() * Math.PI * 2;
      const vertBias = kind === 'intraslab' ? 1.55 : kind === 'crustal' ? 1.05 : 0.72;
      kicks.push({
        t: time + kt,
        ax: Math.cos(ang) * envK,
        ay: (kRng() < 0.5 ? -1 : 1) * (0.45 + 0.55 * kRng()) * envK * vertBias,
        roll: (kRng() < 0.5 ? -1 : 1) * (0.5 + 0.5 * kRng()) * envK,
        pitch: 0,
        freq: kind === 'megathrust' ? (10 + 9 * kRng()) : (18 + 18 * kRng()),
      });
      kt += kind === 'megathrust' ? (0.85 + 1.15 * kRng()) : (0.40 + 0.75 * kRng());
    }
    main.shaking = {
      clock: source.clock, x: source.x, z: source.z, depth: source.depth, time, scale,
      Ts: tdPlay, pathK: PATH_DURATION_K, phase: (source.seed % 997) * .013,
      vs: main.q.vs, vp: main.q.vp, fadeAt, fadeDur, until, kicks,
    };
  }
  function writeUniforms(tNow = sim.time) {
    const s = main?.shaking, q = main?.q;
    if (!q) {
      U.uQk.value[3] = 0; U.uQkL.value[3] = 0; U.uQkF2.value[3] = 0;
      if (!sim.terrain?.hasAlienRifts?.()) {
        U.uQkGap.value[2] = 0; U.uQkGap.value[3] = 0;
        U.uQkRiftM.value[0] = 0;
        U.uQkRiftBox?.value?.set([1e9, 1e9, -1e9, -1e9]);
      }
      return;
    }
    const live = !!s && sim.time < s.until;
    if (s && !live) {
      main.shaking = null;
      if (ctx.SH) ctx.SH.needStatic = ctx.SH.localCutDirty = ctx.SH.damageDirty = true;
    }
    const fade = live ? fadeOf(s, tNow) : 0;
    const style = QUAKE_STYLE[q.kind] ?? QUAKE_STYLE.crustal;
    U.uQk.value.set([s?.x ?? q.hypo.x, s?.z ?? q.hypo.z, s ? Math.max(0, tNow - s.time) : 0, (live && fade > 1e-4) || q.surface ? 1 : 0]);
    if (s) U.uQkClock.value.set([s.clock.p,s.clock.s,s.clock.l,0]);
    U.uQkP.value.set([s?.depth ?? q.hypo.depth, q.vs, q.vp, SURFACE_SPEED]);
    const gain = quakeGains(q.kind, viewSpan, ctx.REDUCED);
    U.uQkT.value.set([s?.Ts ?? 1, s?.pathK ?? PATH_DURATION_K, s?.phase ?? 0, gain.ground]);
    U.uQkL.value.set([main.F.fL, (s?.scale ?? 0) * fade, Math.max(0, tNow - q.time), live && fade > 1e-4 && !ctx.REDUCED ? 1 : 0]);
    U.uQkMode.value.set(style.mode);
    U.uQkF2.value[2] = gain.sway;
    // Cracks and rifts stay after the shaking: the ground is broken.
    U.uQkGap.value.set([0, 0, 1, 0]);
    const since = Math.max(0, tNow - q.time);
    const kindCode = q.kind === 'megathrust' ? 1 : q.kind === 'intraslab' ? 2 : 0;
    const wetK = q.kind === 'megathrust' ? .85 : q.kind === 'crustal' ? .18 : .08;
    U.uQkRiftM.value.set([main.rifts.length, since, kindCode, wetK]);
    // The cached city shadow must follow the ground as the rifts open.
    if (since < main.riftsOpen + 1 && sim.time - (main.riftShadowAt ?? -1) > .3 && ctx.SH) {
      main.riftShadowAt = sim.time;
      ctx.SH.localCutDirty = ctx.SH.damageDirty = true;
    }
    U.uQkH.value.set([q.hypo.x, q.hypo.z, q.hypo.depth, q.vs]);
    U.uQkR.value.set([main.crackR[0], main.crackR[1], ctx.REDUCED ? 1 : SCARP_GAIN, .5 * Math.max(...q.slip)]);
  }
  function writeFault(q) {
    const f = q.fault, r = q.rake * Math.PI / 180, d = q.dip * Math.PI / 180;
    U.uQkF0.value.set([f.ax, f.az, f.sx, f.sz]);
    U.uQkF1.value.set([f.dipX, f.dipZ, f.L, f.W * Math.sin(d)]);
    U.uQkF2.value.set([q.along, q.vr, 0, q.surface]);
    U.uQkF3.value.set([Math.cos(r), Math.sin(r), Math.sin(d), Math.cos(d)]);
    const slip = U.uQkSlip.value;
    for (let i = 0; i < QUAKE_SLIP_BINS; i++) slip[i] = slipAt(q, (i + .5) / QUAKE_SLIP_BINS);
  }

  // ---- liquefaction sand boils -------------------------------------------
  function buildBoils(q, F) {
    const geo = new THREE.CircleGeometry(1, 18);
    geo.rotateX(-Math.PI / 2);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z), a = Math.atan2(z, x);
      const lobe = 1 + .22 * Math.sin(a * 3 + .7) + .14 * Math.cos(a * 5 - 1.1);
      p.setX(i, x * lobe); p.setZ(i, z * lobe);
      p.setY(i, .28 * (1 - r * r) + (r < .24 ? -.09 : 0));
    }
    geo.computeVertexNormals();
    const isMega = q.kind === 'megathrust';
    const mat = new THREE.MeshStandardMaterial({ color: isMega ? 0x6b6050 : 0x857867, roughness: isMega ? .48 : .76, metalness: 0 });
    mat.onBeforeCompile = sh => installCraterShader(ctx, sh);
    const mesh = new THREE.InstancedMesh(geo, mat, BOILS);
    mesh.name = 'disaster:sand-boils';
    mesh.userData.dyn = true;
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    const list = [], random = rng(q.seed ^ 0xb011);
    const cand = F.field.map((m, k) => [m.liq * (m.pga > .06 ? 1 : 0) * (site.cells[k].waterKm < .45 ? 1.8 : 1), k]).filter(v => v[0] > .018).sort((a, b) => b[0] - a[0]);
    for (const [liq, k] of cand) {
      const c = site.cells[k], n = Math.round(liq * (isMega ? 36 : 24) * random());
      for (let t = 0; t < n && list.length < BOILS; t++) {
        const x = c.x + (random() - .5) * cw, z = c.z + (random() - .5) * ch;
        if (sim.terrain?.waterAt?.(x, z) || sim.query(x, z, 3).length) continue;
        const m = F.field[k];
        const tdUse = Math.min(m.td, main.tdPlay || 20);
        list.push({ x, z, y: ctx.getGroundY?.(x, z) ?? 0, rot: random() * Math.PI * 2, r: 1.4 + 5.2 * random() * Math.min(1.2, liq), born: m.tS + tdUse * (.35 + .45 * random()), grow: 10 + 22 * random() });
      }
    }
    mesh.count = list.length;
    const mtx = new THREE.Matrix4(), qRot = new THREE.Quaternion(), vPos = new THREE.Vector3(), vSc = new THREE.Vector3(), yAxis = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < list.length; i++) mesh.setMatrixAt(i, mtx.makeScale(1e-3, 1e-3, 1e-3).setPosition(list[i].x, list[i].y, list[i].z));
    scope.trackObject?.(mesh);
    scope.trackGeometry?.(geo);
    scope.trackMaterial?.(mat);
    ctx.scene.add(mesh);
    return { mesh, list, mtx, qRot, vPos, vSc, yAxis, done: false };
  }
  function growBoils() {
    if (!boils || boils.done) return;
    let open = 0;
    for (let i = 0; i < boils.list.length; i++) {
      const b = boils.list[i], k = clamp((sim.time - b.born) / b.grow);
      if (k < 1) open++;
      const r = b.r * Math.sqrt(k) + 1e-3;
      boils.qRot.setFromAxisAngle(boils.yAxis, b.rot);
      boils.mtx.compose(boils.vPos.set(b.x, b.y, b.z), boils.qRot, boils.vSc.set(r, Math.max(1e-3, k), r));
      boils.mesh.setMatrixAt(i, boils.mtx);
    }
    boils.mesh.instanceMatrix.needsUpdate = true;
    if (!open) boils.done = true;
  }

  // ---- damage grammar -----------------------------------------------------
  // Shaking direction at a building: the S wave's transverse polarization.
  function shakeDir(entity, src, random) {
    const dx = entity.x - src.x, dz = entity.z - src.z, l = Math.hypot(dx, dz) || 1, s = random() < .5 ? 1 : -1;
    return [-dz / l * s, dx / l * s];
  }

  function grammar(entity, cls, state, H, profile, arch, random, m, onLiquefied) {
    const pitch = arch.pitch || profile.pitch, floors = Math.max(1, Math.round(H / pitch));
    const y0 = entity.y0, y1 = entity.y1, g = QUAKE_CLASSES[cls].grammar;
    const plan = { state, cutY: y1, mode: null, lean: null, splay: arch.splay };
    if (onLiquefied) {
      // Bearing failure under a shallow foundation: the whole block tilts
      // and sinks into the liquefied layer (Niigata 1964, Adapazari 1999).
      plan.state = Math.max(state, 3);
      plan.cutY = y0;
      plan.lean = { theta: (1.5 + 7.5 * random()) * Math.PI / 180 * (H < 12 ? 1 : .7), drop: .3 + 1.1 * random(), crumble: .04 };
      plan.tag = 'liquefaction';
      return plan;
    }
    if (state <= 2) return plan;
    // Share of complete-damage cases that collapse (HAZUS), scaled up for
    // the sim: a strong event must bring whole blocks down, not crack them.
    const collapsed = state === 4 && random() < Math.min(.95, QUAKE_CLASSES[cls].collapse * (QUAKE_STYLE[main.q.kind]?.collapse ?? 1));
    // Bespoke structural systems fail the way their system fails under
    // cyclic shaking, which is not how they fail to a blast.
    const kind = arch.kind;
    if (kind === 'dome') {
      // Shell domes ride on the drum; the drum and squinches crack first,
      // and only a collapsed drum lets the shell drop in (Bam 2003, Kahramanmaras 2023).
      if (!collapsed) { plan.state = 3; plan.tag = 'drum-cracked'; return plan; }
      plan.state = 3; plan.cutY = Math.max(y0, y1 - H * (.32 + .12 * random())); plan.mode = 'pancake'; plan.splay = 1.2; plan.tag = 'dome-drop';
      return plan;
    }
    if (kind === 'longspan') {
      // Long-span roofs unseat from their bearings; the walls stay.
      plan.state = 3; plan.cutY = Math.max(y0, y1 - Math.min(H * .3, (arch.pitch || pitch) * 1.2)); plan.mode = 'pancake'; plan.splay = arch.splay ?? 1.6; plan.tag = 'span-unseat';
      return plan;
    }
    if (kind === 'tower' || kind === 'slab') {
      // Core-wall high-rise: cladding and the crown shed; only a collapsed
      // case loses one mid-height storey and settles on it (Kobe 1995,
      // Hualien 2018 lean). It never snaps and topples whole.
      if (!collapsed) {
        plan.state = 3;
        plan.cutY = Math.max(y0, y1 - pitch * (1 + Math.floor(random() * 2))); plan.mode = 'shed'; plan.tag = 'crown-shed';
        return plan;
      }
      if (random() < .45) {
        // Progressive collapse: a failed lower storey takes every floor above
        // down through the frame (Antakya 2023, Rana Plaza 2013).
        plan.cutY = y0; plan.mode = 'pancake'; plan.splay = 2.2; plan.tag = 'progressive-collapse';
        return plan;
      }
      plan.state = 3; plan.cutY = y0 + Math.max(2, Math.floor(floors * (.25 + .35 * random()))) * pitch;
      plan.lean = { theta: (.4 + 1.8 * random()) * Math.PI / 180, drop: pitch * .9, crumble: .12 };
      plan.tag = 'tower-mid-storey';
      return plan;
    }
    if (kind === 'heritage') {
      // Unreinforced masonry: the facade and gables peel out of plane first.
      plan.state = 3;
      plan.cutY = Math.max(y0, y0 + H * (collapsed ? .2 + .2 * random() : .55 + .25 * random()));
      plan.mode = 'pancake'; plan.splay = Math.max(arch.splay ?? 1.8, 2.1); plan.tag = collapsed ? 'urm-collapse' : 'facade-peel';
      return plan;
    }
    if (arch.snap && plan.state >= 3 && (kind === 'monument' || kind === 'statue')) {
      // Shafts and statues break at their own section and topple whole.
      const [lo, hi] = arch.snap;
      plan.state = 3;
      plan.cutY = y0 + H * (state === 4 && arch.root ? arch.root : lo + (hi - lo) * random());
      plan.mode = 'topple';
      plan.tag = 'snap';
      return plan;
    }
    if (state === 4 && !collapsed) {
      // Complete damage still standing: a racked frame with residual drift.
      plan.state = 3; plan.cutY = y0;
      plan.lean = { theta: (.6 + 1.6 * random()) * Math.PI / 180, drop: .05 + .2 * random(), crumble: .1 };
      plan.tag = 'racked';
      return plan;
    }
    if (state === 4) { plan.cutY = y0; plan.mode = 'pancake'; plan.tag = g === 'soft' ? 'soft-collapse' : 'collapse'; return plan; }
    if (g === 'soft') {
      // Ruko soft storey: the open shopfront storey goes, the rest drops
      // onto it almost intact.
      plan.cutY = y0; plan.lean = { theta: (.8 + 4 * random()) * Math.PI / 180, drop: Math.min(H * .45, pitch * .85), crumble: .22 };
      plan.tag = 'soft-storey';
    } else if (g === 'midstorey' || g === 'glass') {
      if (floors >= 6) {
        // Mid-height storey collapse (Kobe 1995): the band above drops one
        // storey and stays on top of the crushed level.
        const k = Math.max(2, Math.floor(floors * (.3 + .4 * random())));
        plan.cutY = y0 + k * pitch;
        plan.lean = { theta: (.3 + 2.2 * random()) * Math.PI / 180, drop: pitch * .9, crumble: .18 };
        plan.tag = 'mid-storey';
      } else {
        plan.cutY = y1 - pitch * (1 + Math.floor(random() * 2)); plan.mode = 'pancake'; plan.tag = 'top-storey';
      }
    } else if (g === 'walls') {
      plan.cutY = y0 + Math.max(pitch * .6, H * (.35 + .35 * random())); plan.mode = 'pancake'; plan.splay = 1.9; plan.tag = 'wall-failure';
    } else if (g === 'roof') {
      plan.cutY = y1 - Math.min(H * .35, pitch * 1.3); plan.mode = 'pancake'; plan.splay = 1.4; plan.tag = 'roof-unseat';
    } else {
      plan.cutY = y1 - Math.min(H * .5, pitch); plan.mode = 'shed'; plan.tag = 'racked';
    }
    plan.cutY = Math.max(y0, plan.cutY);
    return plan;
  }

  // Evaluate one building for one shaking event and schedule its failure.
  function evaluate(entity, m, src, scale, seed, liqAllowed) {
    const H = entity.y1 - entity.y0;
    if (!(H > 2.2) || !entity.rings?.length) return;
    const profile = construction(entity, H);
    const area = Math.max(4, (entity.x1 - entity.x0) * (entity.z1 - entity.z0) * .7);
    const arch = archetype(entity, H, area, profile);
    const cls = quakeClass(arch, profile, H);
    if (!cls) return;
    const old = sim.ledger.entities.get(entity.id);
    if (old?.state === 4) return;
    const motion = scale === 1 ? m : scaled(m, scale);
    const d = demand(cls, H, motion);
    // Gameplay vulnerability distribution. Keep site spectra intact:
    // construction quality is fixed for the owner across all aftershocks.
    const quality = rng(hash(entity.id + ':stock'))();
    const cycles = Math.sqrt(motion.td / Math.max(.1,d.T));
    const fatigue = 1 + .055*Math.min(12,cycles);
    const basin = clamp(1-Math.abs(Math.log(d.T / cellAt(entity.x,entity.z).model.T0)));
    const weak = quality < .18 ? 2.45 : 1.04 + .52*(1-quality);
    const drift = d.sd * weak * fatigue * (1+.52*basin) * (QUAKE_STYLE[main.q.kind]?.severity ?? 1);
    const p = fragility(cls, H, drift, old?.state ?? 0);
    const random = rng(hash(`${entity.id}:${seed}`));
    let state = sampleState(p, random());
    // Very strong shaking turns extensive damage into collapse.
    if (state === 3 && motion.mmi >= 8.3 && random() < clamp((motion.mmi - 8.3) / 1.2) * .7) state = 4;
    // Ground opening under or beside the footprint (quake-rift.js).
    const half = .5 * Math.hypot(entity.x1 - entity.x0, entity.z1 - entity.z0);
    const rift = scale === 1 && main.rifts.length ? riftAt(main.rifts, entity.x, entity.z) : null;
    const swallowed = !!rift && rift.gap < half * .55;
    const onLip = !!rift && !swallowed && rift.gap < rift.hw * 1.2 + half;
    if (swallowed) { state = 4; sheared++; } else if (onLip) state = Math.max(state, 3);
    const shallow = H < 24 && cls !== 'c2' && cls !== 's1';
    // Only part of a liquefied footprint fails in bearing; deep piles ride it out.
    const liquefied = liqAllowed && shallow && m.pga > .07 && random() < m.liq * .25 && !old?.lean;
    if (!state && !liquefied) return;
    if (old && state <= old.state && !liquefied) return;
    const plan = grammar(entity, cls, state, H, profile, arch, random, motion, liquefied);
    // A severed footing or a second loss of bearing can bring down a
    // structure that survived the first shaking with a permanent lean.
    if (!arch.ground && !arch.root && (swallowed || (old?.lean && state === 4) ||
        (state === 4 && quality < .18 && drift/H > .026))) {
      plan.state = 4;
      plan.lean = null;
      plan.cutY = entity.y0;
      plan.mode = H > 1.8*Math.sqrt(area) ? 'topple' : 'pancake';
      plan.tag = 'foundation-loss';
    }
    if (plan.lean && !sim.structures.canLean?.()) {
      // No pool slot for a standing body. A lost storey still shows as
      // crushed floors, with settlement for a failed footing.
      if (plan.tag === 'soft-storey' || plan.tag.includes('mid-storey')) {
        plan.lean = null; plan.mode = 'pancake'; plan.cutY = Math.max(entity.y0, entity.y1 - (arch.pitch || profile.pitch));
      } else {
        plan.lean = null;
        plan.mode = 'pancake';
        plan.cutY = Math.max(entity.y0,entity.y1-Math.max(profile.pitch,H*.28));
        plan.tag += '-settlement';
      }
    }
    if (plan.tag) modes.set(plan.tag, (modes.get(plan.tag) || 0) + 1);
    if (plan.lean) tilted++;
    damaged[plan.state]++;
    if (swallowed) plan.tag = 'rift-swallowed';
    let [dx, dz] = shakeDir(entity, src, random);
    // Lost ground falls into the rift: that side gives way.
    if (rift && (swallowed || onLip)) { dx = rift.dx; dz = rift.dz; if (plan.state >= 3 && !plan.lean && plan.mode !== 'shed') plan.mode = H > 1.6 * Math.sqrt(area) ? 'topple' : plan.mode ?? 'pancake'; }
    // Damage accumulates inside the playable strong phase (never straggling
    // minutes after shaking ends): the most fragile structures go first.
    const margin = p[Math.max(0, state - 1)] ?? .5;
    const arrive = src.time + sDelay(src,Math.hypot(entity.x-src.x,entity.z-src.z,src.depth),main.q.vs);
    const tdCollapse = Math.min(motion.td, (scale === 1 ? main.tdPlay : (main.shaking?.Ts ?? 7)) * .86);
    let t = arrive + tdCollapse * (.08 + .58 * (1 - margin) * random());
    // A footprint over a rift goes when the ground under it opens.
    if (rift && (swallowed || onLip)) t = Math.max(t, main.q.time + rift.tOpen + (swallowed ? .35 : .9) + .6 * random());
    const crack = plan.state >= 3 ? Math.max(arrive, t - .28 * tdCollapse * random() - .55) : t;
    sim.structures.seismic(entity, { ...plan, cls, arch: { ...arch, splay: plan.splay ?? arch.splay }, profile, dx, dz,
      demand: drift, time: t, crack, seed, intensity: motion.mmi });
  }
  function scaled(m, k) {
    const out = { ...m, pga: m.pga * k.short, pgv: m.pgv * k.mid, sa: m.sa.map((v, i) => v * (PERIODS[i] < .6 ? k.short : PERIODS[i] < 2 ? k.mid : k.long)) };
    out.mmi = mmi(out.pga,out.pgv);
    out.td = m.td * k.dur;
    return out;
  }

  // Classify the city progressively, nearest the source first.
  function queueBuildings(src, scale, seed, liq) {
    const order = site.cells.map((c, k) => [main.F.field[k].tS, k]).sort((a, b) => a[0] - b[0]).map(v => v[1]);
    jobs.push({ order, cursor: 0, seen: new Set(), src, scale, seed, liq });
  }
  function runJobs() {
    let budget = BUILD_BUDGET;
    while (jobs.length && budget > 0) {
      const job = jobs[0];
      if (job.cursor >= job.order.length) { jobs.shift(); continue; }
      const k = job.order[job.cursor++], c = site.cells[k], m = main.F.field[k];
      if (job.scale !== 1 && m.mmi * (job.scale.mid ** .5) < 4.5) continue;
      ctx.analyticalPicker.buildingsInBox(c.x - cw / 2, c.z - ch / 2, c.x + cw / 2, c.z + ch / 2, -Infinity, body => {
        if (job.seen.has(body.id)) return;
        job.seen.add(body.id);
        if (body.x < c.x - cw / 2 || body.x >= c.x + cw / 2 || body.z < c.z - ch / 2 || body.z >= c.z + ch / 2) { job.seen.delete(body.id); return; }
        budget--;
        evaluated++;
        evaluate(body, m, job.src, job.scale, job.seed, job.liq);
      });
    }
  }

  // ---- other channels ------------------------------------------------------
  function propsAndTraffic(src, scale) {
    const at = (x, z) => {
      const c = cellAt(x, z), m = main.F.field[c.j * GN + c.i];
      return { pga: m.pga * (scale === 1 ? 1 : scale.short), pgv: m.pgv * (scale === 1 ? 1 : scale.mid), liq: scale === 1 ? m.liq : 0,
        tS: src.time + sDelay(src,Math.hypot(x-src.x,z-src.z,src.depth),main.q.vs), td: m.td * (scale === 1 ? 1 : scale.dur), mmi: scale === 1 ? m.mmi : m.mmi + 2 * Math.log10(scale.mid) };
    };
    sim.props?.shake?.(src, at);
    sim.vegetation?.shake?.(src, at);
    sim.mobility?.quake?.(main.q, src, at);
  }

  function blackout(src, scale) {
    let n = 0, sx = 0, sz = 0;
    for (let k = 0; k < site.cells.length; k++) {
      if (main.F.field[k].pga * (scale === 1 ? 1 : scale.short) < .1) continue;
      n++; sx += site.cells[k].x; sz += site.cells[k].z;
    }
    if (n < 3) return;
    const cx = sx / n, cz = sz / n;
    let r = 0;
    for (let k = 0; k < site.cells.length; k++) {
      if (main.F.field[k].pga * (scale === 1 ? 1 : scale.short) < .1) continue;
      r = Math.max(r, Math.hypot(site.cells[k].x - cx, site.cells[k].z - cz) + cw);
    }
    // Substation insulators trip as the S wave passes; the front grows at Vs.
    const R0 = Math.hypot(cx - src.x, cz - src.z, src.depth);
    const event = { x: cx, z: cz, y: 0, quake: true, time: src.time + sDelay(src,R0,main.q.vs), speed: main.q.vs, reach: r, id: -1, seed: src.seed };
    sim.ledger.zones.push({ event, radius: r, until: sim.time + 600, outage: true, quake: true });
  }

  function aftershock(a) {
    const dM = a.Mw - main.q.Mw;
    const k = { short: 10 ** (.5 * dM), mid: 10 ** (.62 * dM), long: 10 ** (.85 * dM), dur: Math.max(.25, 10 ** (.33 * dM)) };
    const src = { x: a.x, z: a.z, depth: a.depth, time: sim.time, seed: a.seed };
    const timing = QUAKE_TIMING[main.q.kind] ?? QUAKE_TIMING.crustal;
    const tdA = a.playDur ?? clamp(timing.afterDur[0] + (timing.afterDur[1] - timing.afterDur[0]) * clamp((a.Mw - (main.q.Mw - 2.0)) / 1.4), timing.afterDur[0], timing.afterDur[1]);
    shake(src, sim.time, Math.max(.36, k.mid), tdA, false);
    main.current = { ...src, Mw: a.Mw, scale: k };
    queueBuildings(src, k, a.seed, false);
    propsAndTraffic(src, k);
    listen(src, clamp(.38 + .22 * (a.Mw - 4.5)), tdA);
  }

  // The ground under the listener roars from P arrival through the strong phase.
  function listen(src, level, tdPlay) {
    const f = ctx.CAM?.cur ?? main.q.target;
    const R = Math.hypot(f.x - src.x, f.z - src.z, src.depth);
    sim.acoustics?.quake?.({
      kind: main.q.kind,
      tP: src.time + pDelay(src, R, main.q.vp),
      tS: src.time + sDelay(src, R, main.q.vs),
      td: tdPlay,
      level,
      seed: src.seed,
    });
  }
  const cellIndex = (x, z) => clamp(Math.floor((z - z0) / ch), 0, GN - 1) * GN + clamp(Math.floor((x - x0) / cw), 0, GN - 1);

  // Nearby structural collapses inject a tactile shock thump into the camera!
  function damage(record) {
    if (!main || !record?.entity || record.state < 3 || ctx.REDUCED) return;
    const focus = ctx.CAM?.cur;
    if (!focus) return;
    const e = record.entity;
    const d = Math.hypot(e.x - focus.x, e.z - focus.z);
    if (d > 480) return;
    const h = Math.max(4, (e.y1 ?? 10) - (e.y0 ?? 0));
    const amp = clamp(((1 - d / 480) ** 1.55) * Math.min(1.35, Math.sqrt(h) / 9.5) * (record.state >= 4 ? 1.0 : 0.62), 0.05, 1.25);
    if (collapseJolts.length >= 6) collapseJolts.shift();
    collapseJolts.push({ at: sim.time, amp, freq: 115 + (record.seed % 67), dir: (record.seed & 1) ? 1 : -1 });
  }

  // ---- lifecycle -----------------------------------------------------------
  // Not named launch: that is the meteor hook every module receives.
  function trigger(spec, target, seed, time) {
    const t0 = performance.now();
    site ??= buildSite();
    const t1 = performance.now();
    const q = generateQuake(spec.kind, target, seed);
    q.time = time;
    q.target = { ...target };
    q.clock = phaseClock(q,q.hypo);
    const F = computeField(q);
    const t2 = performance.now();
    let maxR = 0;
    for (const m of F.field) maxR = Math.max(maxR, m.R);
    reset(true);
    const tdPlay = playableDuration(q);
    const timing = QUAKE_TIMING[q.kind] ?? QUAKE_TIMING.crustal;
    const aRng = rng((q.seed ^ 0xa7f3) >>> 0);
    // Select only the 0..2 strongest felt aftershocks with real quiet tension
    // between them instead of firing 18 continuous tremors for 5+ minutes!
    const pickedAfter = q.aftershocks.list
      .slice()
      .sort((a, b) => b.Mw - a.Mw)
      .slice(0, timing.afterMax)
      .sort((a, b) => a.days - b.days);
    main = { q, F, maxR, tdPlay, current: null, after: pickedAfter, ms: { site: Math.round(t1 - t0), field: Math.round(t2 - t1) } };
    uploadField(q, F);
    // Where the ground visibly cracks: MMI VIII+ fully, fading out by VI.5.
    let r8 = 0, r65 = 1;
    for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
      const m = F.field[j * GN + i].mmi, r = Math.hypot(x0 + (i + .5) * cw - q.hypo.x, z0 + (j + .5) * ch - q.hypo.z);
      if (m >= 8) r8 = Math.max(r8, r);
      if (m >= 6.5) r65 = Math.max(r65, r);
    }
    main.crackR = [Math.min(r8, r65 * .9), Math.max(r65, r8 + 1)];
    writeFault(q);
    sim.structures?.prepareSeismic?.();
    const src = { x: q.hypo.x, z: q.hypo.z, depth: q.hypo.depth, time, seed: q.seed, main: true };
    shake(src, time, 1, tdPlay, true);
    main.current = { ...src, Mw: q.Mw, scale: 1 };
    let cursorT = main.shaking.until + timing.afterGap[0] + (timing.afterGap[1] - timing.afterGap[0]) * aRng();
    for (const a of main.after) {
      a.time = cursorT;
      a.playDur = timing.afterDur[0] + (timing.afterDur[1] - timing.afterDur[0]) * aRng();
      cursorT += a.playDur + timing.afterStep[0] + (timing.afterStep[1] - timing.afterStep[0]) * aRng();
    }
    quakes.push(q);
    main.rifts = buildRifts(q, { bounds: { x0: ctx.SX0, z0: ctx.SZ0, x1: ctx.SX1, z1: ctx.SZ1 }, cells: site.cells, field: F.field });
    main.riftsOpen = main.rifts.reduce((t, r) => Math.max(t, r.tA, r.tB), 0) + 3;
    packRifts(main.rifts, U.uQkRift.value, U.uQkRiftBox?.value);
    ribbon = createRiftMesh(ctx, scope, main.rifts);
    // Publish span/rift support before any entity asks about the ground.
    queueBuildings(src, 1, q.seed, true);
    propsAndTraffic(src, 1);
    blackout(src, 1);
    boils = buildBoils(q, F);
    listen(src, clamp(.52 + .48 * (F.field[cellIndex(ctx.CAM?.cur?.x ?? q.target.x, ctx.CAM?.cur?.z ?? q.target.z)].mmi - 4) / 5), tdPlay);
    if (ctx.SH) ctx.SH.needStatic = true;
    writeUniforms(time);
    return q;
  }

  function step() {
    if (!main) return;
    runJobs();
    // Queued aftershocks fire cleanly after the quiet gap following the previous shock.
    if ((!main.shaking || sim.time >= main.shaking.until) && main.after[0]?.time <= sim.time)
      aftershock(main.after.shift());
    growBoils();
  }

  function render(alpha = 0) {
    const cam = ctx.state?.cam, focus = ctx.CAM?.cur;
    if (cam && focus) {
      const v = cam.position;
      viewSpan = cam.isOrthographicCamera ? (cam.top - cam.bottom) / cam.zoom
        : 2 * Math.tan(cam.fov * Math.PI / 360) * Math.hypot(v.x - focus.x, v.y - (ctx.getGroundY?.(focus.x, focus.z) ?? 0), v.z - focus.z);
    }
    const tNow = sim.time + clamp(alpha, 0, 1) * SIM_STEP;
    writeUniforms(tNow);
    camFelt = 0;
    if ((!main?.shaking && !collapseJolts.length) || ctx.REDUCED || !cam || !focus) {
      camShake.a = camShake.b = camShake.roll = camShake.pitch = 0;
      return;
    }
    shakeCamera(cam, focus, tNow);
  }

  // 120Hz-smooth archetype-specific sustained seismic TREMBLE rig:
  // Keeps the user's exact camera framing 100% locked on target (NEVER calls
  // cam.rotateX(pitch) on a 6km ortho/dolly ray!). Uses a single linear sustained
  // wave-packet envelope synced 1:1 with the full earthquake duration (P-wave ->
  // sustained strong-motion plateau -> C2 quintic ring-down -> aftershocks) so the
  // camera NEVER dies early while buildings & audio are still violently shaking!
  function shakeCamera(cam, focus, tNow) {
    const kind = main?.q?.kind ?? 'crustal';
    const s = main?.shaking;
    right.set(1, 0, 0).applyQuaternion(cam.quaternion);
    up.set(0, 1, 0).applyQuaternion(cam.quaternion);
    let ax = 0, ay = 0, roll = 0;

    const fade = s ? fadeOf(s, tNow) : 0;
    if (s && fade > 1e-4) {
      const m = main.F.field[cellIndex(focus.x, focus.z)];
      const dx = focus.x - s.x, dz = focus.z - s.z, e = Math.hypot(dx, dz), R = Math.hypot(e, s.depth);
      const age = tNow - s.time, Td = s.Ts + s.pathK * R / 1000;
      const dP = pDelay(s, R, s.vp), dS = sDelay(s, R, s.vs);
      const tP = age - dP, tS = age - dS;
      const envP = envelope(tP, Math.max(1.4, Math.min(4.2, R / s.vs - R / s.vp)));
      const envS = envelope(tS, Td);
      const envL = envelope(age - longDelay(s, e, dS), Td * 1.15 + 2.4) * (.25 + .75 * main.F.ev.surface);
      const mmiNow = s.scale === 1 ? m.mmi : m.mmi + 2 * Math.log10(Math.max(1e-3, s.scale));
      // Sustained seismic drive across the ENTIRE active duration (s.time + dP -> s.fadeAt -> s.until).
      // Zero envelope-squaring! Undulating wave packets keep shaking visceral until C2 ring-down completes.
      let drive = 0;
      if (tP > 0) {
        const ph = s.phase;
        const pOnset = clamp(tP / 0.22) * (0.46 + 0.34 * envP);
        const sRamp = tS > 0 ? clamp(tS / 0.42) : 0;
        const strongSpan = Math.max(1.5, s.fadeAt - (s.time + dS));
        const uLife = clamp(tS / strongSpan);
        const wRate = kind === 'megathrust' ? 1.65 : kind === 'intraslab' ? 3.2 : 2.6;
        const wavePack = 0.66 + 0.34 * (0.62 * Math.sin(tNow * wRate + ph) + 0.38 * Math.cos(tNow * (wRate * 1.63) + 1.4));
        const plateau = (1.0 - 0.30 * uLife) * wavePack;
        const sDrive = sRamp * Math.max(Math.max(envS, envL), plateau);
        drive = Math.max(pOnset * (kind === 'intraslab' ? 0.90 : 0.56), sDrive);
      }
      const mmiScale = clamp((mmiNow - 2.2) / 3.8, 0.24, 1.0) * (s.scale === 1 ? 1.0 : clamp(0.55 + 0.55 * s.scale, 0.48, 0.95));
      const felt = camFelt = mmiScale * drive * fade;

      if (felt > 1e-4) {
        const ph = s.phase;
        // Organic non-periodic modulation (never drops flat or buzzes mechanically).
        const burst = 0.72 + 0.28 * Math.sin(tNow * 6.3 + ph) * Math.cos(tNow * 10.9 + 1.7);

        // Short crisp micro-impulses during asperity slips across the full strong phase.
        let kAmpX = 0, kAmpY = 0, kRoll = 0;
        for (let i = 0; i < s.kicks.length; i++) {
          const k = s.kicks[i];
          const dtK = tNow - k.t;
          if (dtK < 0 || dtK > 0.46) continue;
          const imp = Math.exp(-dtK * 8.5) * Math.sin(dtK * (k.freq * 2.1));
          kAmpX += k.ax * imp;
          kAmpY += k.ay * imp;
          kRoll += k.roll * imp;
        }

        if (kind === 'crustal') {
          // Sharp, violent, snappy horizontal/diagonal fault rattle (12..36 Hz).
          const tx = Math.sin(tNow * 88.7 + ph) * .38 + Math.sin(tNow * 141.3 + 1.9) * .34 + Math.sin(tNow * 213.1 + 0.6) * .28;
          const ty = Math.sin(tNow * 97.1 + 2.3) * .38 + Math.sin(tNow * 163.7 + 0.8) * .34 + Math.sin(tNow * 239.3 + 1.4) * .28;
          ax += (tx * 0.0135 * burst + kAmpX * 0.0080) * felt;
          ay += (ty * 0.0076 * burst + kAmpY * 0.0046) * felt;
          roll += (tx * 0.0076 * burst + kRoll * 0.0048) * felt;
        } else if (kind === 'megathrust') {
          // Heavy, deep, ominous low-mid ground shudder (3.5..15 Hz) + sustained rhythmic basin roll.
          const loX = Math.sin(tNow * 24.5 + ph) * .52 + Math.sin(tNow * 43.1 + 1.3) * .30 + Math.sin(tNow * 79.3 + 2.7) * .18;
          const loY = Math.sin(tNow * 29.3 + 2.1) * .48 + Math.sin(tNow * 51.7 + 0.5) * .32 + Math.sin(tNow * 89.1 + 1.6) * .20;
          const swell = Math.sin(tNow * 5.6 + ph) * .65 + Math.cos(tNow * 3.7 + 1.1) * .35;
          ax += (loX * 0.0112 * burst + swell * 0.0066 + kAmpX * 0.0052) * felt;
          ay += (loY * 0.0066 * burst + Math.cos(tNow * 4.9 + ph) * 0.0036 + kAmpY * 0.0034) * felt;
          roll += (swell * 0.0102 + loX * 0.0056 * burst + kRoll * 0.0038) * felt;
        } else {
          // Intraslab: tight, percussive vertical-dominant hammering tremor from straight underneath (16..42 Hz).
          const vy = Math.sin(tNow * 114.3 + ph) * .38 + Math.sin(tNow * 179.7 + 1.2) * .34 + Math.sin(tNow * 267.1 + 2.5) * .28;
          const vx = Math.sin(tNow * 101.9 + 0.9) * .40 + Math.sin(tNow * 167.3 + 2.1) * .35 + Math.sin(tNow * 241.7 + 0.4) * .25;
          const pBoost = 1 + 0.35 * envP;
          ax += (vx * 0.0066 * burst + kAmpX * 0.0040) * felt;
          ay += (vy * 0.0138 * burst * pBoost + kAmpY * 0.0074) * felt;
          roll += (vx * 0.0038 * burst + kRoll * 0.0026) * felt;
        }
      }
    }

    // Tight nearby-collapse downward tremble thump (never moves view framing).
    for (let i = collapseJolts.length - 1; i >= 0; i--) {
      const j = collapseJolts[i];
      const age = tNow - j.at;
      if (age < 0) continue;
      if (age > 0.36) { collapseJolts.splice(i, 1); continue; }
      const k = j.amp * Math.exp(-age * 11.0) * Math.sin(age * j.freq * 1.4);
      ay += k * 0.0052;
      ax += k * 0.0028 * j.dir;
      roll += k * 0.0032 * j.dir;
      camFelt = Math.max(camFelt, j.amp * Math.exp(-age * 7.5) * 0.45);
    }

    // Strict framing-locked tremble clamps (~2.0% viewport max = ~16px on 800p, <= 0.9 deg roll, 0 pitch swing!).
    camShake.a = clamp(ax, -.022, .022);
    camShake.b = clamp(ay, -.020, .020);
    camShake.roll = clamp(roll, -.016, .016);
    camShake.pitch = 0;
    const span = Math.min(viewSpan, 6000);
    cam.position.addScaledVector(right, camShake.a * span).addScaledVector(up, camShake.b * span);
    cam.rotateZ(camShake.roll);
  }

  function reset(keepSite) {
    jobs.length = 0;
    collapseJolts.length = 0;
    main = null;
    evaluated = tilted = sheared = 0;
    modes.clear();
    damaged = [0, 0, 0, 0, 0];
    if (ribbon) { ribbon.removeFromParent(); ribbon.geometry.dispose(); ribbon.material.dispose(); ribbon = null; }
    if (boils) { boils.mesh.removeFromParent(); boils.mesh.geometry.dispose(); boils.mesh.material.dispose(); boils = null; }
    U.uQk.value[3] = 0; U.uQkL.value[3] = 0; U.uQkF2.value[3] = 0;
    if (!sim.terrain?.hasAlienRifts?.()) {
      U.uQkGap.value[2] = 0; U.uQkGap.value[3] = 0;
      U.uQkRiftM.value[0] = 0;
      U.uQkRiftBox?.value?.set([1e9, 1e9, -1e9, -1e9]);
    }
    if (!keepSite) quakes.length = 0;
  }

  // Intensity being felt at x, z right now (0 outside the strong phase).
  // Allocation-free: pedestrians query it every tick.
  function shakingAt(x, z) {
    const s = main?.current;
    if (!s || !main.shaking) return 0;
    const m = main.F.field[clamp(Math.floor((z - z0) / ch), 0, GN - 1) * GN + clamp(Math.floor((x - x0) / cw), 0, GN - 1)];
    const tS = s.time + sDelay(s,Math.hypot(x-s.x,z-s.z,s.depth),main.q.vs);
    const td = main.shaking.Ts + main.shaking.pathK * m.R / 1000;
    if (sim.time < tS || sim.time > tS + td + 3) return 0;
    return s.scale === 1 ? m.mmi : m.mmi + 2 * Math.log10(s.scale.mid);
  }

  function at(x, z) {
    if (!main) return null;
    const c = cellAt(x, z), m = main.F.field[c.j * GN + c.i];
    return { ...m, site: c };
  }

  return {
    trigger, step, render, damage, reset: () => reset(false), dispose: () => { reset(false); scope.dispose(); },
    // An open rift closes roads and paths across it.
    blocked: (x, z, pad = 0) => {
      if (!main?.rifts?.length) return false;
      const r = riftAt(main.rifts, x, z, sim.time - main.q.time, true);
      return !!r && r.gap < pad;
    },
    rifts: () => main?.rifts ?? [],
    at, groundMotion, shakingAt, slipAlong: s => main ? slipAt(main.q, s) : 0, get main() { return main; }, quakes,
    stats: () => main ? {
      kind: main.q.kind, Mw: +main.q.Mw.toFixed(2), depthKm: +(main.q.hypo.depth / 1000).toFixed(1), mechanism: main.q.mechanism,
      surface: main.q.surface, evaluated, damaged: damaged.slice(), tilted, sheared, modes: Object.fromEntries(modes), jobs: jobs.length,
      aftershocksLeft: main.after.length, shaking: !!main.shaking, ms: main.ms,
      view: { span: Math.round(viewSpan), ...camShake, felt: camFelt },
    } : { evaluated: 0 },
  };
}
