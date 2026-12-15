import * as THREE from 'three';
import { installCraterShader, RIFT_MAX, RIFT_OPEN } from './crater-shader.js';
import { slipAt } from './quake-source.js';
import { rng } from './random.js';

// Earthquake ground rupture as excavations: long recesses that split the
// ground between districts, opened as the rupture and the strong shaking
// reach them. One shape definition serves three consumers that must agree:
// the ground discard (crater-shader.js), the trench mesh below (vertex shader
// built from the same uniforms) and the CPU queries for buildings, traffic
// and props (riftAt). A segment is a straight strip, its two long edges
// jittered, extended by its half-width at both ends so a chain stays closed.
//
//   crustal (surface rupture)  a rift chain on the trace, slip-scaled, with
//                              splays into the hanging wall
//   megathrust                 long en-echelon lateral-spreading fissures in
//                              the strongest, softest districts (regional)
//   intraslab, buried crustal  fewer, narrower fissure sets

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export const riftJit = (s, side, k) => 1 + .18 * Math.sin(s * .071 + k + side * 2.3) + .09 * Math.sin(s * .23 + 2 * k - side);

const FISSURES = {
  megathrust: { sets: 5, thr: 7.0, len: [500, 1300], hw: [3.5, 6.5] },
  intraslab: { sets: 3, thr: 7.4, len: [250, 650], hw: [2.5, 4.5] },
  crustal: { sets: 3, thr: 7.2, len: [300, 800], hw: [3, 5.5] },
};

// Parameter range [t0, t1] of a->b inside the rectangle, or null.
function clipLine(ax, az, bx, bz, b) {
  let t0 = 0, t1 = 1;
  const dx = bx - ax, dz = bz - az;
  for (const [p, q] of [[-dx, ax - b.x0], [dx, b.x1 - ax], [-dz, az - b.z0], [dz, b.z1 - az]]) {
    if (p === 0) { if (q < 0) return null; continue; }
    const r = q / p;
    if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r);
    if (t0 > t1) return null;
  }
  return [t0, t1];
}

function push(segs, ax, az, bx, bz, hw, depth, tA, tB, taper, bounds) {
  if (segs.length >= RIFT_MAX) return;
  const c = clipLine(ax, az, bx, bz, bounds);
  if (!c) return;
  const dx = bx - ax, dz = bz - az;
  const s = { ax: ax + dx * c[0], az: az + dz * c[0], bx: ax + dx * c[1], bz: az + dz * c[1],
    hw, depth, tA: tA + (tB - tA) * c[0], tB: tA + (tB - tA) * c[1], taper };
  if (Math.hypot(s.bx - s.ax, s.bz - s.az) > 40) segs.push(s);
}

export function buildRifts(q, { bounds, cells, field }) {
  const segs = [];
  const random = rng((q.seed ^ 0x51f7a) >>> 0);
  const t0 = q.time;
  if (q.surface && q.kind === 'crustal') {
    const f = q.fault, peak = Math.max(...q.slip);
    const visSlip = s => Math.max(slipAt(q, s), .5 * peak * smooth(0, .06, s) * (1 - smooth(.94, 1, s)));
    const hwAt = s => 5 + 6.5 * visSlip(s);
    const tAt = s => Math.abs(s - q.along) * f.L / q.vr + .3;
    const c = clipLine(f.ax, f.az, f.bx, f.bz, bounds);
    if (c && (c[1] - c[0]) * f.L > 60) {
      // Normal to strike, the same as uQkF1.xy and the scarp offset.
      const nx = -f.sz, nz = f.sx, len = (c[1] - c[0]) * f.L;
      const n = Math.max(2, Math.min(6, Math.ceil(len / 800)));
      const pts = [];
      for (let k = 0; k <= n; k++) {
        const s = c[0] + (c[1] - c[0]) * k / n;
        const o = k === 0 || k === n ? 0 : (random() - .5) * .7 * hwAt(s);
        pts.push({ s, x: f.ax + f.sx * f.L * s + nx * o, z: f.az + f.sz * f.L * s + nz * o });
      }
      for (let k = 0; k < n; k++) {
        const a = pts[k], b = pts[k + 1], hw = (hwAt(a.s) + hwAt(b.s)) / 2;
        push(segs, a.x, a.z, b.x, b.z, hw, 2.6 * hw + 6, tAt(a.s), tAt(b.s), false, bounds);
      }
      // Splays branch off into the hanging wall (the dip side), some back.
      const chain = segs.slice();
      const branches = Math.min(RIFT_MAX - segs.length, 3 + Math.floor(random() * 4));
      for (let i = 0; i < branches && chain.length; i++) {
        const m = chain[Math.floor(random() * chain.length)], u = .1 + .8 * random();
        const x = m.ax + (m.bx - m.ax) * u, z = m.az + (m.bz - m.az) * u, tA = m.tA + (m.tB - m.tA) * u + .2;
        const side = random() < .7 ? 1 : -1, fwd = random() < .5 ? 1 : -1;
        const ang = side * (20 + 25 * random()) * Math.PI / 180;
        const dx = f.sx * fwd, dz = f.sz * fwd;
        const bx = dx * Math.cos(ang) - dz * Math.sin(ang), bz = dx * Math.sin(ang) + dz * Math.cos(ang);
        const L = (180 + 700 * random()) * (.6 + .4 * Math.max(0, q.Mw - 6));
        const hw = m.hw * (.35 + .2 * random());
        push(segs, x, z, x + bx * L, z + bz * L, hw, 2.2 * hw + 3, tA, tA + 1.5 + L / 400, true, bounds);
      }
    }
  }
  // Ground failure where the shaking is strongest on the softest ground:
  // lateral spreading opens sets of parallel fissures across the district.
  const spec = FISSURES[q.kind] ?? FISSURES.crustal;
  const sets = q.surface && q.kind === 'crustal' ? Math.min(2, RIFT_MAX - segs.length) : spec.sets;
  // The ground fails where this event shakes hardest; a distant source
  // still splits its own strongest, softest districts.
  let peak = 0;
  for (const m of field) peak = Math.max(peak, m.mmi);
  const thr = Math.min(spec.thr, peak - .9);
  const ranked = [];
  for (let k = 0; k < cells.length; k++) {
    const m = field[k];
    if (m.mmi < thr) continue;
    ranked.push([(m.mmi - thr + .2) * (.4 + 2 * (m.liq || 0)), k]);
  }
  ranked.sort((a, b) => b[0] - a[0]);
  const centres = [];
  for (const [, k] of ranked) {
    if (centres.length >= sets) break;
    const c = cells[k];
    if (centres.some(o => Math.hypot(o.x - c.x, o.z - c.z) < 1500)) continue;
    centres.push({ x: c.x, z: c.z, m: field[k] });
  }
  for (const c of centres) {
    // The ground is pulled apart across the direction to the source.
    const away = Math.atan2(c.z - q.hypo.z, c.x - q.hypo.x);
    const th = away + Math.PI / 2 + (random() - .5) * .8;
    const dx = Math.cos(th), dz = Math.sin(th), nx = -dz, nz = dx;
    const L = spec.len[0] + (spec.len[1] - spec.len[0]) * random();
    const tA = c.m.tS - t0 + 2 + .3 * (c.m.td || 6) * random();
    for (let i = -1; i <= 1 && segs.length < RIFT_MAX; i++) {
      const hw = spec.hw[0] + (spec.hw[1] - spec.hw[0]) * random();
      const gap = (30 + 40 * random()) * i, stagger = L * .25 * i, l = L * (.75 + .25 * random());
      const x = c.x + nx * gap + dx * (stagger - l / 2), z = c.z + nz * gap + dz * (stagger - l / 2);
      push(segs, x, z, x + dx * l, z + dz * l, hw, 2 * hw + 2, tA, tA + l / 300, true, bounds);
    }
  }
  return segs;
}

export function packRifts(segs, out) {
  out.fill(0);
  segs.forEach((s, i) => out.set([s.ax, s.az, s.bx, s.bz, s.taper ? -s.hw : s.hw, s.depth, s.tA, s.tB], i * 8));
}

// Mirrors qkRiftGap in crater-shader.js. t: seconds since the main shock
// (Infinity: the final shape). gap < 0 inside; (dx, dz) points at the rift.
export function riftAt(segs, x, z, t = Infinity, openOnly = false) {
  let best = null;
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i], ex = s.bx - s.ax, ez = s.bz - s.az, L = Math.max(1, Math.hypot(ex, ez));
    const ux = ex / L, uz = ez / L, nx = -uz, nz = ux;
    const along = (x - s.ax) * ux + (z - s.az) * uz, u = along / L, e = s.hw / L;
    if (u < -e || u > 1 + e) continue;
    const uc = clamp(u), lat = (x - s.ax) * nx + (z - s.az) * nz, side = lat >= 0 ? 1 : -1;
    const tOpen = s.tA + (s.tB - s.tA) * uc;
    const open = t === Infinity ? 1 : smooth(tOpen, tOpen + RIFT_OPEN, t);
    const taper = s.taper ? Math.sqrt(Math.max(0, Math.sin(Math.PI * uc))) : 1;
    const hw = s.hw * open * taper * riftJit(along, side, i * 1.7);
    if (openOnly && !(hw > 0)) continue;
    const gap = Math.abs(lat) - hw;
    if (!best || gap < best.gap) best = { gap, hw, tOpen, dx: -nx * side, dz: -nz * side, seg: i };
  }
  return best;
}

// Trench below the torn ground: raised lips, V walls with strata, a rubble
// floor. Vertices carry (segment, u, lateral factor, level); the vertex
// shader builds the shape from the live uniforms, so the walls open with
// the ground discard and follow the same jitter, ground motion and scarp.
const LATS = [-1.3, -1, -.3, .3, 1, 1.3], LEVELS = [0, 1, 2, 2, 1, 0];
export function createRiftMesh(ctx, scope, segs) {
  if (!segs.length) return null;
  const rift = [], idx = [];
  let base = 0;
  segs.forEach((s, i) => {
    const L = Math.hypot(s.bx - s.ax, s.bz - s.az), e = s.hw / L;
    const rows = Math.max(2, Math.ceil(L * (1 + 2 * e) / 3));
    for (let r = 0; r <= rows; r++) {
      const u = -e + (1 + 2 * e) * r / rows;
      for (let c = 0; c < 6; c++) rift.push(i, u, LATS[c], LEVELS[c]);
      if (r) for (let c = 0; c < 5; c++) {
        const a = base + (r - 1) * 6 + c, b = base + r * 6 + c;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
    base += (rows + 1) * 6;
  });
  const g = new THREE.BufferGeometry();
  // Positions come from the shader; the attribute only sizes the draw.
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(rift.length / 4 * 3), 3));
  g.setAttribute('aRift', new THREE.Float32BufferAttribute(rift, 4));
  g.setIndex(idx);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .97, metalness: 0, side: THREE.DoubleSide, flatShading: true });
  mat.onBeforeCompile = sh => {
    installCraterShader(ctx, sh);
    sh.vertexShader = 'attribute vec4 aRift;\nvarying vec3 vRift;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      {
        int ri = int(aRift.x + .5);
        vec4 A = uQkRift[2 * ri], B = uQkRift[2 * ri + 1];
        vec2 ab = A.zw - A.xy;
        float L = max(1.0, length(ab));
        vec2 dir = ab / L, nrm = vec2(-dir.y, dir.x);
        float uc = clamp(aRift.y, 0.0, 1.0);
        float tOpen = mix(B.z, B.w, uc);
        float open = smoothstep(tOpen, tOpen + ${RIFT_OPEN.toFixed(1)}, uQkRiftM.y);
        float taper = B.x < 0.0 ? sqrt(max(0.0, sin(3.14159265 * uc))) : 1.0;
        float side = sign(aRift.z), lat = abs(aRift.z);
        float hw = abs(B.x) * open * taper * qkRiftJit(aRift.y * L, side, float(ri) * 1.7);
        vec2 xz = A.xy + dir * (aRift.y * L) + nrm * side * hw * lat;
        float elev = texture2D(uQkTex, clamp((xz - uQkBox.xy) * uQkBox.zw, 0.0, 1.0)).a;
        float lip = .12 * abs(B.x) * open * taper;
        float y = aRift.w < .5 ? elev + .03 : aRift.w < 1.5 ? elev + lip : elev - B.y * open * taper;
        transformed = vec3(xz.x, y, xz.y);
        vRift = vec3(aRift.w, (elev - y) / max(1.0, B.y), open * taper);
      }`);
    sh.fragmentShader = '#define QUAKE_RIFT_WALL\nvarying vec3 vRift;\nvarying vec3 vWPos2;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      {
        // Lip: heaved topsoil. Walls: topsoil over silt and clay bands, wet
        // and dark with depth. Floor: broken slabs and soil in shadow.
        float d = clamp(vRift.y, 0.0, 1.0);
        float band = fract(d * 7.0 + .13 * sin(d * 31.0));
        vec3 soil = mix(vec3(.30, .23, .16), vec3(.46, .38, .28), smoothstep(.45, .55, band));
        soil = mix(vec3(.36, .31, .25), soil, smoothstep(.0, .08, d));
        float rubble = scarNoise(vWPos2.xz * .9);
        vec3 floorC = mix(vec3(.10, .085, .07), vec3(.22, .2, .18), rubble);
        // Little sky reaches into a narrow recess: the walls darken quickly
        // with depth whatever the sun does, the floor sits in near black.
        vec3 c = vRift.x < .5 ? mix(vec3(.3, .25, .2), vec3(.22, .19, .15), rubble) : soil * mix(.85, .07, smoothstep(.04, .75, d));
        if (d > .97) c = floorC * .45;
        diffuseColor.rgb = c;
      }`).replace('#include <opaque_fragment>', `
      // Sky occlusion: a recess deeper than it is wide sees little sky and
      // only a sliver of sun, whatever the time of day. Lights the lips as
      // the ground, then falls off down the walls to a near-black floor.
      outgoingLight *= mix(1.0, .06, smoothstep(.03, .6, clamp(vRift.y, 0.0, 1.0)));
      #include <opaque_fragment>`);
    sh.vertexShader = sh.vertexShader.replace('varying vec3 vRift;', 'varying vec3 vRift;\nvarying vec3 vWPos2;')
      .replace('vRift = vec3(', 'vWPos2 = transformed;\n        vRift = vec3(');
  };
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'disaster:rift';
  mesh.userData.dyn = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  scope.trackGeometry?.(g);
  scope.trackMaterial?.(mat);
  ctx.scene.add(mesh);
  return mesh;
}
