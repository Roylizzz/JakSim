import { phaseClock, pDelay, sDelay, longDelay } from './quake-clock.js';
import * as THREE from 'three';
import { aftershockClock, generateQuake, slipAt } from './quake-source.js';
import { directivity, envelope, eventSpectrum, jakartaSite, liquefaction, mmi, PERIODS,
  ruptureDistance, siteModel, siteMotion } from './quake-motion.js';
import { demand, fragility, QUAKE_CLASSES, quakeClass, sampleState } from './quake-fragility.js';
import { craterUniforms, installCraterShader, QUAKE_SLIP_BINS } from './crater-shader.js';
import { construction } from './fracture-support.js';
import { archetype } from './archetype.js';
import { hash, rng } from './random.js';

// The earthquake disaster: one physical event per trigger, routed through
// the city's existing damage, debris, collapse, prop, traffic, audio and
// shader systems. Source (quake-source.js) -> wavefield and site response
// (quake-motion.js) -> building fragility (quake-fragility.js) -> the
// grammar here that turns a damage state into what the city does.

const GN = 64;                  // site grid cells per side
const WR = 192;                 // water raster cells per side
const BUILD_BUDGET = 700;       // buildings classified per fixed tick
const SURFACE_SPEED = 1100;     // m/s, long-period surface waves in the basin
const AFTER_START = 14;         // s after the main shaking ends
const AFTER_SPAN = 150;         // s of sim clock for three days of aftershocks
const BOILS = 360;

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

// Diorama exaggeration, by source type. Ground motion is metres in reality,
// far below a pixel at map scale. The ground itself keeps a small fixed gain
// (see crater-shader.js); the camera and the structure sway grow with the
// view span so the shaking reads at any zoom (physics, timing and damage
// stay physical). Each type keeps its own character:
//   crustal     sudden, violent, directional: sharp jolts, hardest damage
//   megathrust  prolonged, massive, regional: long rolling, towers sway most
//   intraslab   deep, broad: strong vertical, even shaking over a wide area
export const QUAKE_STYLE = Object.freeze({
  crustal:    { sway: 1.0, jolt: 1.6, roll: 1.0, heave: .8, severity: 1.45 },
  megathrust: { sway: 1.5, jolt: .55, roll: 1.6, heave: .7, severity: 1.35 },
  intraslab:  { sway: .9,  jolt: .9,  roll: .8,  heave: 1.5, severity: 1.3 },
});
// Visible fissure opening per metre of slip, on top of the physical slip.
const FISSURE_GAIN = 2.5;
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

  // Same ground term as QUAKE_GLSL (crater-shader.js), for the camera,
  // the listener and tests. Metres east, up, south.
  function groundMotion(x, z, out) {
    out.x = out.y = out.z = 0;
    const s = main?.shaking;
    if (!s) return out;
    const m = main.F.field[(clamp(Math.floor((z - z0) / ch), 0, GN - 1)) * GN + clamp(Math.floor((x - x0) / cw), 0, GN - 1)];
    const dx = x - s.x, dz = z - s.z, e = Math.hypot(dx, dz), R = Math.hypot(e, s.depth);
    const rx = e > 1 ? dx / e : 1, rz = e > 1 ? dz / e : 0, tx = -rz, tz = rx;
    const age = sim.time - s.time, Td = s.Ts + .05 * R / 1000;
    const delay = sDelay(s,R,s.vs);
    const tS = age-delay, tP = age-pDelay(s,R,s.vp), tL = age-longDelay(s,e,delay);
    const aS0 = (m.pgv / 100) / (2 * Math.PI * m.fS), w = 2 * Math.PI * m.fS, wl = 2 * Math.PI * main.F.fL, ph = s.phase;
    const aS = aS0 * s.scale * envelope(tS, Td), aL = (m.pgd / 100) * (.25 + .75 * main.F.ev.surface) * s.scale * envelope(tL, Td * 1.5 + 4);
    const eP = aS0 * s.scale * envelope(tP, Math.max(1.5, R / s.vs - R / s.vp));
    const cS = (.55 * Math.sin(w * .62 * tS + ph) + Math.sin(w * tS + 1.7 * ph) + .45 * Math.sin(w * 1.55 * tS + 2.3 * ph)) * .625;
    const cR = Math.sin(w * .8 * tS + 3.1 * ph), lt = Math.sin(wl * tL + ph), lr = Math.cos(wl * .94 * tL + ph);
    const pr = .4 * eP * Math.sin(1.7 * w * tP + 2 * ph);
    out.x = (tx * cS + rx * .45 * cR) * aS + (tx * lt + rx * .55 * lr) * aL + rx * pr;
    out.z = (tz * cS + rz * .45 * cR) * aS + (tz * lt + rz * .55 * lr) * aL + rz * pr;
    out.y = aL * .62 * Math.sin(wl * .94 * tL + ph) + .3 * eP * Math.sin(2 * w * tP + ph);
    return out;
  }

  // ---- shaking state (main shock, then each aftershock) -------------------
  function shake(source, time, scale, Ts) {
    source.clock = phaseClock(main.q,source);
    main.prev = main.prevT = null;
    main.shaking = { clock:source.clock, x: source.x, z: source.z, depth: source.depth, time, scale, Ts, phase: (source.seed % 997) * .013,
      vs: main.q.vs, vp: main.q.vp, until: time + 1.3 * (Ts + .05 * main.maxR / 1000) + sDelay(source,main.maxR,main.q.vs) + 18 };
  }
  function writeUniforms() {
    const s = main?.shaking, q = main?.q;
    if (!q) { U.uQk.value[3] = 0; U.uQkL.value[3] = 0; U.uQkF2.value[3] = 0; U.uQkGap.value[2] = U.uQkGap.value[3] = 0; return; }
    const live = !!s && sim.time < s.until;
    if (s && !live) {
      main.shaking = null;
      if (ctx.SH) ctx.SH.needStatic = ctx.SH.localCutDirty = ctx.SH.damageDirty = true;
    }
    U.uQk.value.set([s?.x ?? q.hypo.x, s?.z ?? q.hypo.z, s ? sim.time - s.time : 0, live || q.surface ? 1 : 0]);
    if (s) U.uQkClock.value.set([s.clock.p,s.clock.s,s.clock.l,0]);
    U.uQkP.value.set([s?.depth ?? q.hypo.depth, q.vs, q.vp, SURFACE_SPEED]);
    const gain = quakeGains(q.kind, viewSpan, ctx.REDUCED);
    U.uQkT.value.set([s?.Ts ?? 1, .05, s?.phase ?? 0, gain.ground]);
    U.uQkL.value.set([main.F.fL, s?.scale ?? 0, sim.time - q.time, live && !ctx.REDUCED ? 1 : 0]);
    U.uQkF2.value[2] = gain.sway;
    // Cracks and the fissure stay after the shaking: the ground is broken.
    U.uQkGap.value.set([FISSURE_GAIN, q.wigPhase, 1, q.surface ? 1 : 0]);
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

  // ---- surface rupture fissure --------------------------------------------
  // The trench the ground opens into along the trace. Vertices sit on the
  // trace; the vertex shader opens them to the same half-width, wiggle and
  // rupture timing the ground shader discards (crater-shader.js), so the
  // walls always meet the torn ground edge. Strata bands down the walls.
  function buildFissure(q) {
    const f = q.fault, pos = [], side = [], depth = [], along = [], idx = [];
    const step = 3;
    let row = 0;
    for (let sm = 0; sm <= f.L; sm += step) {
      const x = f.ax + f.sx * sm, z = f.az + f.sz * sm;
      if (x < ctx.SX0 || x > ctx.SX1 || z < ctx.SZ0 || z > ctx.SZ1 || sm < f.L * .01 || sm > f.L * .99) { row = 0; continue; }
      const y = ctx.getGroundY?.(x, z) ?? 0;
      // left top, left bottom, right bottom, right top
      for (const [k, d] of [[-1, 0], [-1, 1], [1, 1], [1, 0]]) { pos.push(x, y + .05, z); side.push(k); depth.push(d); along.push(sm); }
      const n = pos.length / 3 - 4;
      if (row > 0) for (let c = 0; c < 3; c++) idx.push(n - 4 + c, n + c, n - 4 + c + 1, n - 4 + c + 1, n + c, n + c + 1);
      row++;
    }
    if (idx.length < 6) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 1));
    g.setAttribute('aDepth', new THREE.Float32BufferAttribute(depth, 1));
    g.setAttribute('aAlong', new THREE.Float32BufferAttribute(along, 1));
    g.setIndex(idx);
    // Normals come from screen derivatives (flat shading): the rest pose is
    // a line, so vertex normals would be undefined.
    const mat = new THREE.MeshStandardMaterial({ color: 0x5a4636, roughness: .97, metalness: 0, side: THREE.DoubleSide, flatShading: true });
    mat.onBeforeCompile = sh => {
      installCraterShader(ctx, sh);
      sh.vertexShader = 'attribute float aSide, aDepth, aAlong;\nvarying float vDepth;\n' +
        sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          float sc = aAlong / uQkF1.z;
          float tr = clamp((uQkL.z - abs(sc - uQkF2.x) * uQkF1.z / uQkF2.y) / 1.6, 0.0, 1.0);
          tr = tr * tr * (3.0 - 2.0 * tr);
          float D = qkSlipVis(sc);
          float hw = (0.4 + 2.2 * D) * uQkGap.x * tr;
          float wig = sin(aAlong * .11 + uQkGap.y) * .6 + sin(aAlong * .037 + uQkGap.y * .3) * 1.3;
          // V-shaped: the walls lean in toward a rubble-choked floor.
          float n = wig + aSide * hw * (1.0 - .45 * aDepth);
          transformed.xz += uQkF1.xy * n;
          transformed.y -= aDepth * (4.0 + 6.0 * D * uQkGap.x) * tr;
          vDepth = aDepth;
        }`);
      sh.fragmentShader = '#define QUAKE_FISSURE_WALL\nvarying float vDepth;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        {
          // Topsoil, then alternating silt and clay bands, wet and dark below.
          float band = fract(vDepth * 7.0 + .13 * sin(vDepth * 31.0));
          vec3 soil = mix(vec3(.30, .23, .16), vec3(.46, .38, .28), smoothstep(.45, .55, band));
          soil = mix(vec3(.22, .2, .17), soil, smoothstep(.0, .08, vDepth));
          diffuseColor.rgb = soil * mix(1.0, .28, smoothstep(.35, 1.0, vDepth));
        }`);
    };
    const mesh = new THREE.Mesh(g, mat);
    mesh.name = 'disaster:fissure';
    mesh.userData.dyn = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    scope.trackObject?.(mesh);
    scope.trackGeometry?.(g);
    scope.trackMaterial?.(mat);
    ctx.scene.add(mesh);
    return mesh;
  }

  // ---- liquefaction sand boils -------------------------------------------
  function buildBoils(q, F) {
    const geo = new THREE.CircleGeometry(1, 14);
    geo.rotateX(-Math.PI / 2);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const r = Math.hypot(p.getX(i), p.getZ(i));
      p.setY(i, .22 * (1 - r * r) + (r < .25 ? -.05 : 0));
    }
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ color: 0x8d8170, roughness: .82, metalness: 0 });
    mat.onBeforeCompile = sh => installCraterShader(ctx, sh);
    const mesh = new THREE.InstancedMesh(geo, mat, BOILS);
    mesh.name = 'disaster:sand-boils';
    mesh.userData.dyn = true;
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    const list = [], random = rng(q.seed ^ 0xb011);
    const cand = F.field.map((m, k) => [m.liq * (m.pga > .08 ? 1 : 0), k]).filter(v => v[0] > .02).sort((a, b) => b[0] - a[0]);
    for (const [liq, k] of cand) {
      const c = site.cells[k], n = Math.round(liq * 28 * random());
      for (let t = 0; t < n && list.length < BOILS; t++) {
        const x = c.x + (random() - .5) * cw, z = c.z + (random() - .5) * ch;
        if (sim.terrain?.waterAt?.(x, z) || sim.query(x, z, 3).length) continue;
        const m = F.field[k];
        list.push({ x, z, y: ctx.getGroundY?.(x, z) ?? 0, r: 1.2 + 4.5 * random() * liq, born: m.tS + m.td * (.45 + .5 * random()), grow: 18 + 40 * random() });
      }
    }
    mesh.count = list.length;
    const mtx = new THREE.Matrix4();
    for (let i = 0; i < list.length; i++) mesh.setMatrixAt(i, mtx.makeScale(1e-3, 1e-3, 1e-3).setPosition(list[i].x, list[i].y, list[i].z));
    scope.trackObject?.(mesh);
    scope.trackGeometry?.(geo);
    scope.trackMaterial?.(mat);
    ctx.scene.add(mesh);
    return { mesh, list, mtx, done: false };
  }
  function growBoils() {
    if (!boils || boils.done) return;
    let open = 0;
    for (let i = 0; i < boils.list.length; i++) {
      const b = boils.list[i], k = clamp((sim.time - b.born) / b.grow);
      if (k < 1) open++;
      const r = b.r * Math.sqrt(k) + 1e-3;
      boils.mesh.setMatrixAt(i, boils.mtx.makeScale(r, Math.max(1e-3, k), r).setPosition(b.x, b.y, b.z));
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
    const collapsed = state === 4 && random() < QUAKE_CLASSES[cls].collapse;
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
        plan.cutY = Math.max(y0, y1 - pitch * (1 + Math.floor(random() * 2))); plan.mode = 'shed'; plan.tag = 'crown-shed';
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

  function onTrace(q, entity) {
    if (!q.surface) return 0;
    const f = q.fault, dx = entity.x - f.ax, dz = entity.z - f.az;
    const s = (dx * f.sx + dz * f.sz) / f.L, n = Math.abs(dx * f.dipX + dz * f.dipZ);
    if (s < 0 || s > 1) return 0;
    const half = .5 * Math.hypot(entity.x1 - entity.x0, entity.z1 - entity.z0);
    return n < half + 1.5 ? slipAt(q, s) : 0;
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
    const slip = scale === 1 ? onTrace(main.q, entity) : 0;
    if (slip > .15) { state = Math.max(state, slip > .7 ? 4 : 3); sheared++; }
    const shallow = H < 24 && cls !== 'c2' && cls !== 's1';
    // Only part of a liquefied footprint fails in bearing; deep piles ride it out.
    const liquefied = liqAllowed && shallow && m.pga > .07 && random() < m.liq * .25 && !old?.lean;
    if (!state && !liquefied) return;
    if (old && state <= old.state && !liquefied) return;
    const plan = grammar(entity, cls, state, H, profile, arch, random, motion, liquefied);
    // A severed footing or a second loss of bearing can bring down a
    // structure that survived the first shaking with a permanent lean.
    if (!arch.ground && !arch.root && (slip > .7 || (old?.lean && state === 4) ||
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
    const [dx, dz] = shakeDir(entity, src, random);
    // Damage accumulates through the strong phase: the most fragile go first.
    const margin = p[Math.max(0, state - 1)] ?? .5;
    const arrive = src.time + sDelay(src,Math.hypot(entity.x-src.x,entity.z-src.z,src.depth),main.q.vs);
    const t = arrive + motion.td * (.1 + .55 * (1 - margin) * random());
    const crack = plan.state >= 3 ? Math.max(arrive, t - .3 * motion.td * random() - .6) : t;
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
    shake(src, sim.time, k.mid, Math.max(.6, main.F.ev.Ts * 10 ** (.5 * dM)));
    main.current = { ...src, Mw: a.Mw, scale: k };
    queueBuildings(src, k, a.seed, false);
    propsAndTraffic(src, k);
    listen(src, clamp(.35 + .2 * (a.Mw - 4.5)), main.shaking.Ts);
  }

  // The ground under the listener roars from P arrival through the strong phase.
  function listen(src, level, Ts) {
    const f = ctx.CAM?.cur ?? main.q.target;
    const R = Math.hypot(f.x - src.x, f.z - src.z, src.depth);
    sim.acoustics?.quake?.({ tP: src.time + pDelay(src,R,main.q.vp), tS: src.time + sDelay(src,R,main.q.vs), td: Ts + .05 * R / 1000, level, seed: src.seed });
  }
  const cellIndex = (x, z) => clamp(Math.floor((z - z0) / ch), 0, GN - 1) * GN + clamp(Math.floor((x - x0) / cw), 0, GN - 1);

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
    q.wigPhase = (q.seed % 997) * .37;
    const F = computeField(q);
    const t2 = performance.now();
    let maxR = 0;
    for (const m of F.field) maxR = Math.max(maxR, m.R);
    reset(true);
    main = { q, F, maxR, current: null, after: q.aftershocks.list.slice(), ms: { site: Math.round(t1 - t0), field: Math.round(t2 - t1) } };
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
    shake(src, time, 1, F.ev.Ts);
    main.current = { ...src, Mw: q.Mw, scale: 1 };
    const end = main.shaking.until;
    for (const a of main.after) a.time = aftershockClock(a.days, end + AFTER_START, AFTER_SPAN, q.aftershocks.window);
    quakes.push(q);
    queueBuildings(src, 1, q.seed, true);
    propsAndTraffic(src, 1);
    blackout(src, 1);
    if (q.surface) ribbon = buildFissure(q);
    boils = buildBoils(q, F);
    listen(src, clamp(.5 + .5 * (F.field[cellIndex(ctx.CAM?.cur?.x ?? q.target.x, ctx.CAM?.cur?.z ?? q.target.z)].mmi - 4) / 5), F.ev.Ts);
    if (ctx.SH) ctx.SH.needStatic = true;
    writeUniforms();
    return q;
  }

  function step() {
    if (!main) return;
    runJobs();
    // Queued aftershocks cannot erase a still-moving main shock.
    if ((!main.shaking || sim.time >= main.shaking.until) && main.after[0]?.time <= sim.time)
      aftershock(main.after.shift());
    growBoils();
  }

  function render() {
    const cam = ctx.state?.cam, focus = ctx.CAM?.cur;
    if (cam && focus) {
      const v = cam.position;
      viewSpan = cam.isOrthographicCamera ? (cam.top - cam.bottom) / cam.zoom
        : 2 * Math.tan(cam.fov * Math.PI / 360) * Math.hypot(v.x - focus.x, v.y - (ctx.getGroundY?.(focus.x, focus.z) ?? 0), v.z - focus.z);
    }
    writeUniforms();
    camFelt = 0;
    if (!main?.shaking || ctx.REDUCED || !cam || !focus) return;
    shakeCamera(cam, focus);
  }

  // The camera rides the ground under the orbit focus. Motion is normalised
  // by the local peak (so the waveform's own envelope and carrier drive it)
  // and scaled by the local intensity and the view span, so MMI VIII is a
  // violent shake at street level and at city scale alike.
  function shakeCamera(cam, focus) {
    const style = QUAKE_STYLE[main.q.kind] ?? QUAKE_STYLE.crustal;
    const s = main.shaking, m = main.F.field[cellIndex(focus.x, focus.z)];
    const a = groundMotion(focus.x, focus.z, { x: 0, y: 0, z: 0 });
    const prev = main.prev ?? a;
    const dt = Math.max(1 / 240, sim.time - (main.prevT ?? sim.time - 1 / 60));
    main.prev = a; main.prevT = sim.time;
    const scale = s.scale === 1 ? 1 : s.scale;
    const D0 = Math.max(1e-4, ((m.pgv / 100) / (2 * Math.PI * m.fS) + .35 * m.pgd / 100) * scale);
    const V0 = Math.max(1e-4, (m.pgv / 100) * scale);
    const mmiNow = s.scale === 1 ? m.mmi : m.mmi + 2 * Math.log10(Math.max(1e-3, s.scale));
    const felt = camFelt = clamp((mmiNow - 3.2) / 5.3);
    if (!(felt > 0)) return;
    right.set(1, 0, 0).applyQuaternion(cam.quaternion);
    up.set(0, 1, 0).applyQuaternion(cam.quaternion);
    const nx = clamp(a.x / D0, -1.6, 1.6), nz = clamp(a.z / D0, -1.6, 1.6), ny = clamp(a.y / D0, -1.6, 1.6);
    const vx = clamp((a.x - prev.x) / dt / V0, -2, 2), vz = clamp((a.z - prev.z) / dt / V0, -2, 2), vy = clamp((a.y - prev.y) / dt / V0, -2, 2);
    const dr = nx * right.x + nz * right.z, vr = vx * right.x + vz * right.z;
    const du = ny * style.heave + .3 * (nx * up.x + nz * up.z);
    // Peak about 3% of the view across and 2% up, a few degrees of roll:
    // the frame is thrown around, the city stays readable.
    camShake.a = clamp((dr * .55 + vr * .45 * style.jolt) * felt * .045, -.035, .035);
    camShake.b = clamp((du * .6 + vy * .4 * style.jolt * style.heave) * felt * .03, -.022, .022);
    camShake.roll = clamp((dr * .6 + vr * .25 * style.jolt) * felt * .045 * style.roll, -.06, .06);
    camShake.pitch = clamp((ny * .5 + vy * .2) * felt * .02 * style.heave, -.03, .03);
    const span = Math.min(viewSpan, 6000);
    cam.position.addScaledVector(right, camShake.a * span).addScaledVector(up, camShake.b * span);
    cam.rotateZ(camShake.roll);
    cam.rotateX(camShake.pitch);
  }

  function reset(keepSite) {
    jobs.length = 0;
    main = null;
    evaluated = tilted = sheared = 0;
    modes.clear();
    damaged = [0, 0, 0, 0, 0];
    if (ribbon) { ribbon.removeFromParent(); ribbon.geometry.dispose(); ribbon.material.dispose(); ribbon = null; }
    if (boils) { boils.mesh.removeFromParent(); boils.mesh.geometry.dispose(); boils.mesh.material.dispose(); boils = null; }
    U.uQk.value[3] = 0; U.uQkL.value[3] = 0; U.uQkF2.value[3] = 0; U.uQkGap.value[2] = U.uQkGap.value[3] = 0;
    if (!keepSite) quakes.length = 0;
  }

  // Intensity being felt at x, z right now (0 outside the strong phase).
  // Allocation-free: pedestrians query it every tick.
  function shakingAt(x, z) {
    const s = main?.current;
    if (!s || !main.shaking) return 0;
    const m = main.F.field[clamp(Math.floor((z - z0) / ch), 0, GN - 1) * GN + clamp(Math.floor((x - x0) / cw), 0, GN - 1)];
    const tS = s.time + sDelay(s,Math.hypot(x-s.x,z-s.z,s.depth),main.q.vs);
    const td = m.td * (s.scale === 1 ? 1 : s.scale.dur);
    if (sim.time < tS || sim.time > tS + td + 3) return 0;
    return s.scale === 1 ? m.mmi : m.mmi + 2 * Math.log10(s.scale.mid);
  }

  function at(x, z) {
    if (!main) return null;
    const c = cellAt(x, z), m = main.F.field[c.j * GN + c.i];
    return { ...m, site: c };
  }

  return {
    trigger, step, render, reset: () => reset(false), dispose: () => { reset(false); scope.dispose(); },
    at, groundMotion, shakingAt, slipAlong: s => main ? slipAt(main.q, s) : 0, get main() { return main; }, quakes,
    stats: () => main ? {
      kind: main.q.kind, Mw: +main.q.Mw.toFixed(2), depthKm: +(main.q.hypo.depth / 1000).toFixed(1), mechanism: main.q.mechanism,
      surface: main.q.surface, evaluated, damaged: damaged.slice(), tilted, sheared, modes: Object.fromEntries(modes), jobs: jobs.length,
      aftershocksLeft: main.after.length, shaking: !!main.shaking, ms: main.ms,
      view: { span: Math.round(viewSpan), ...camShake, felt: camFelt },
    } : { evaluated: 0 },
  };
}
