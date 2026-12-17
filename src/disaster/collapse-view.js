import { craterUniforms, QUAKE_GLSL, VOID_SINK_VERT_GLSL, VOID_SINK_FRAG_GLSL } from './crater-shader.js';
import { BufferAttribute, BufferGeometry, Color, Frustum, MeshDepthMaterial, Sphere, RGBADepthPacking, FrontSide, Matrix4, Mesh, MeshStandardMaterial, ShapeUtils, Vector2, Vector3, Vector4 } from 'three';
import { rng } from './random.js';
import { createGhostFalls } from './ghost-fall.js';
import { evalAnomalySDF } from './alien-vortex.js';
import { constitutiveOf, ENTITY_STAGE } from './multiphysics.js';
import { ALIEN_TUNING, evalGravityKinematics } from './alien-tuning.js';
import { createFfdLattice, FFD_EVAL_GLSL, stepFfdLattice } from './ffd-mesh.js';

// The supported cut moves at the instant of failure; the mass above it does not.
// That released volume is handed to a falling body that starts exactly where the
// cut geometry left it, tips about its leeward base edge and crushes into the
// stump under an effective gravity reduced by crushing resistance.
export const G = 9.81;
export const CRUSH = 0.55;
// A besar strike over a kampung fails ~170 roofs in two seconds; most are
// short-lived pancakes, so the pool is sized for that burst, not for towers.
export const MAX_BODIES = 128;
const LITE_BODIES = 40;
const RIFT_BODIES = 260;
const RIFT_LITE_BODIES = 96;
const MAX_BANDS = 14;
const FLOOR_EPS = 0.08;
// Fallen landmark shafts stay where they land; generic bodies sink and go.
export const MAX_RESTING = 6;
// A quake leaves many blocks standing out of true (soft storeys, tilted
// foundations): a separate allowance, still bounded.
export const QUAKE_RESTING = 32;
const QUAKE_RESTING_LITE = 10;

// sRGB. Plastered walls and exposed frames, not the dark glazing: the bay
// rhythm in the shader already supplies the voids.
const facadeTint = { glass: 0xa7aeb0, timber: 0x9b7a5f, masonry: 0xd3c1ab, steel: 0x8c9194, concrete: 0xc9c2b6 };
const ROOF_TILE = 0xb0603c, ROOF_SLAB = 0x9d978d, SOFFIT = 0x4a4541;

// Planar block toppling about a base edge: CoM radius R from the pivot,
// I = m (L^2 + w^2) / 3. Returns the angular acceleration for tilt theta.
export function toppleAccel(theta, L, w) {
  const R = 0.5 * Math.hypot(L, w), alpha = Math.atan2(w, L);
  return 3 * G * R * Math.sin(theta - alpha) / (L * L + w * w);
}

// Pick the failure mode from the solver's output, not the building's type.
export function collapseMode(record, loss, width) {
  if (record.state >= 3 && loss > 2.4 * width && record.pressure > 0.42) return 'topple';
  if (record.state === 2) return 'shed';
  return 'pancake';
}

// Advance one body. Pure, so tests can drive it without a renderer.
export function advanceBody(b, dt) {
  // Nothing may hang in the air: when what held the hinge goes (the stump
  // failed to the ground, the crater took it), the section drops in free fall
  // until it meets whatever is left, then crushes as before.
  const free = b.support != null && b.py - b.drop > b.support + 0.3;
  if (free) {
    b.rest = false;
    b.wait = 0;
    b.lag = Math.min(b.lag, b.t);
    if (b.persist) b.restDrop = Math.max(b.restDrop ?? 0, b.py - b.support);
  }
  if (b.rest) return b;
  // Curtain panes and dome drums go first; the main mass waits for them.
  if (b.wait > 0) { b.wait -= dt; return b; }
  b.t += dt;
  const mode = b.mode;
  if (mode !== 'pancake') {
    // The blast's angular kick plus gravity once the CoM passes the edge. The
    // crushed leeward base removes most of the restoring margin.
    const acc = toppleAccel(b.theta + b.alpha * 0.82, b.L, b.w);
    b.omega += Math.max(acc, 0) * dt;
    b.theta = Math.min(b.maxTheta, b.theta + b.omega * dt);
    if (b.theta >= b.maxTheta) b.omega = 0;
  }
  const crush = free ? 1 : mode === 'topple' ? Math.max(0, b.t - b.lag) : b.t;
  b.vy = Math.min(b.vy + G * (free ? 1 : CRUSH) * dt, free ? 60 : 38);
  if (crush > 0) b.drop += b.vy * dt;
  // Landing on the support ends the free fall; crushing resistance resumes.
  if (free && b.py - b.drop <= b.support) b.vy = Math.min(b.vy, 12);
  b.crumble = Math.min(1, b.t / b.duration);
  if (b.persist) {
    // Lie on the ground at the landing point; the courses break apart but
    // the length still reads as the structure it was.
    b.drop = Math.min(b.drop, b.restDrop);
    b.crumble = Math.min(b.crumble, b.crumbleMax ?? (b.lean ? 0.24 : 0.42));
    if (b.theta >= b.maxTheta && b.drop >= b.restDrop) { b.rest = true; b.vy = b.omega = 0; }
    b.done = false;
    return b;
  }
  b.done = b.drop > b.L + b.sink || b.t > b.duration * 1.35;
  return b;
}

function triangulate(rings) {
  const outer = rings[0].map(([x, z]) => new Vector2(x, z));
  const holes = rings.slice(1).map(r => r.map(([x, z]) => new Vector2(x, z)));
  try { return ShapeUtils.triangulateShape(outer, holes).map(t => t); } catch { return []; }
}

// Walls per band (inset so the body sinks behind the stump's walls), a roof and
// a floor cap; each vertex carries its band for per-floor crumble.
export function bodyGeometry(rings, cut, top, pitch, inset = 0.3, tints = [0xffffff, 0xffffff, 0xffffff], minBands = 1) {
  const bands = Math.max(minBands, Math.min(MAX_BANDS, Math.round((top - cut) / pitch)));
  const h = (top - cut) / bands;
  const pos = [], band = [], col = [];
  const lin = hex => { const c = new Color(hex); return [c.r, c.g, c.b]; };
  const [wall, roof, under] = tints.map(lin);
  let cx = 0, cz = 0, n = 0;
  for (const [x, z] of rings[0]) { cx += x; cz += z; n++; }
  cx /= n; cz /= n;
  const shrink = r => r.map(([x, z]) => {
    const dx = x - cx, dz = z - cz, l = Math.hypot(dx, dz) || 1;
    const k = Math.max(0, l - inset) / l;
    return [cx + dx * k, cz + dz * k];
  });
  const rs = rings.map(shrink);
  for (const ring of rs) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[j], c = ring[i];
      const segX = minBands >= 4 ? Math.max(1, Math.min(4, Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / 6))) : 1;
      for (let sx = 0; sx < segX; sx++) {
        const u0 = sx / segX, u1 = (sx + 1) / segX;
        const x0 = a[0] + (c[0] - a[0]) * u0, z0 = a[1] + (c[1] - a[1]) * u0;
        const x1 = a[0] + (c[0] - a[0]) * u1, z1 = a[1] + (c[1] - a[1]) * u1;
        for (let k = 0; k < bands; k++) {
          const y0 = cut + k * h, y1 = y0 + h;
          pos.push(x0, y0, z0, x1, y0, z1, x1, y1, z1, x0, y0, z0, x1, y1, z1, x0, y1, z0);
          for (let v = 0; v < 6; v++) { band.push(k); col.push(...wall); }
        }
      }
    }
  }
  const tris = rs[0].length >= 3 ? triangulate(rs) : [];
  const flat = rs.flat();
  for (const [y, b, c] of [[top, bands - 1, roof], [cut, 0, under]]) {
    for (const t of tris) for (const idx of t) { pos.push(flat[idx][0], y, flat[idx][1]); band.push(b); col.push(...c); }
  }
  // Ring orientation is not guaranteed; flip every face to point outward so
  // front-face lighting (and flat derivative normals) never go dark.
  const midY = (cut + top) / 2;
  for (let i = 0; i < pos.length; i += 9) {
    const ax = pos[i], ay = pos[i + 1], az = pos[i + 2];
    const ux = pos[i + 3] - ax, uy = pos[i + 4] - ay, uz = pos[i + 5] - az;
    const vx = pos[i + 6] - ax, vy = pos[i + 7] - ay, vz = pos[i + 8] - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const mx = (ax + pos[i + 3] + pos[i + 6]) / 3 - cx, my = (ay + pos[i + 4] + pos[i + 7]) / 3 - midY, mz = (az + pos[i + 5] + pos[i + 8]) / 3 - cz;
    const cap = Math.abs(ny) > Math.hypot(nx, nz);
    if ((cap ? ny * my : nx * mx + nz * mz) < 0) {
      for (let k = 0; k < 3; k++) { const s = pos[i + 3 + k]; pos[i + 3 + k] = pos[i + 6 + k]; pos[i + 6 + k] = s; }
      const v = i / 3 + 1;
      for (let k = 0; k < 3; k++) { const s = col[v * 3 + k]; col[v * 3 + k] = col[(v + 1) * 3 + k]; col[(v + 1) * 3 + k] = s; }
    }
  }
  return { positions: new Float32Array(pos), bands: new Float32Array(band), colors: new Float32Array(col), count: bands, cx, cz };
}

export function createCollapses(ctx, sim) {
  const bodies = [];
  const ghosts = createGhostFalls(ctx);
  const caps = new Map();
  let resting = 0;
  const limit = ctx.CFG?.mobileLite ? LITE_BODIES : MAX_BODIES;
  const quakeResting = ctx.CFG?.mobileLite ? QUAKE_RESTING_LITE : QUAKE_RESTING;
  let scope, spawned = 0, dropped = 0, evicted = 0;
  const frustum = new Frustum(), view = new Matrix4(), ball = new Sphere();
  let viewTime = -1;
  function priority(entity, L, event = null) {
    const cam = ctx.state?.cam;
    let { x0, x1, z0, z1 } = entity;
    if (!Number.isFinite(x0 + x1 + z0 + z1)) {
      x0 = z0 = Infinity; x1 = z1 = -Infinity;
      for (const [x, z] of entity.rings[0]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    }
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const w = Math.max(3, Math.sqrt(Math.max(1, (x1 - x0) * (z1 - z0))));
    const riftK = event?.implode && Number.isFinite(event.x + event.z)
      ? 1 / (1 + Math.hypot(cx - event.x, cz - event.z) / Math.max(40, event.domeRx || event.crater || 60))
      : 1;
    if (!cam) return L * w * riftK;
    if (viewTime !== sim.time) {
      viewTime = sim.time;
      view.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      frustum.setFromProjectionMatrix(view);
    }
    ball.center.set(cx, (entity.y0 + entity.y1) / 2, cz);
    ball.radius = Math.hypot(x1 - x0, entity.y1 - entity.y0, z1 - z0) / 2;
    const seen = frustum.intersectsSphere(ball) ? 1 : .06;
    return seen * L * w * riftK / (1 + cam.position.distanceTo(ball.center) / 400);
  }
  function isBodySeen(b) {
    const cam = ctx.state?.cam;
    if (!cam) return true;
    if (viewTime !== sim.time) {
      viewTime = sim.time;
      view.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      frustum.setFromProjectionMatrix(view);
    }
    const bx = (b.cx ?? b.px) + (b.pullOx || 0);
    const by = b.cut + b.L * 0.5 + (b.pullOy || 0);
    const bz = (b.cz ?? b.pz) + (b.pullOz || 0);
    ball.center.set(bx, by, bz);
    ball.radius = Math.max(6, Math.hypot(b.w || 10, b.L || 12) * 0.65);
    return frustum.intersectsSphere(ball);
  }
  const mat = new Matrix4(), rot = new Matrix4(), axis = new Vector3(), tmp = new Matrix4();
  const tint = new Color();

  function material(b) {
    const u = {
      uFloor: { value: b.floor }, uCut: { value: b.cut }, uPitch: { value: b.pitch },
      uCrumble: { value: 0 }, uDir: { value: new Vector2(b.dx * b.spread, b.dz * b.spread) },
      uCage0: { value: new Vector4(0, 0, 0, 0) },
      uCage1: { value: new Vector4(0, 0, 0, 0) },
      uCage2: { value: new Vector4(b.cut, 1 / Math.max(1, b.L), b.cx ?? b.px, b.cz ?? b.pz) },
      uFfdO: { value: new Vector4(0, 0, 0, 0) },
      uFfdA: { value: new Vector4(0, 1, 0, 0) },
      uFfdP0: { value: new Vector4(0, 0, 0, 1) },
      uFfdP1: { value: new Vector4(0, 0, 0, 1) },
      uFfdP2: { value: new Vector4(0, 0, 0, 1) },
      uFfdP3: { value: new Vector4(0, 0, 0, 1) },
    };
    const m = scope.trackMaterial(new MeshStandardMaterial({ roughness: 0.93, flatShading: true, side: FrontSide, vertexColors: true }));
    tint.setRGB(1, 1, 1).offsetHSL(0, 0, (b.random() - 0.5) * 0.08);
    m.color.copy(tint);
    m.customProgramCacheKey = () => 'disaster-collapse';
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, craterUniforms(ctx), u);
      sh.vertexShader = QUAKE_GLSL + VOID_SINK_VERT_GLSL + FFD_EVAL_GLSL + `attribute float aBand;
        uniform float uCrumble; uniform vec2 uDir; uniform float uCut;
        uniform vec4 uCage0; uniform vec4 uCage1; uniform vec4 uCage2;
        uniform vec4 uFfdO; uniform vec4 uFfdA; uniform vec4 uFfdP0; uniform vec4 uFfdP1; uniform vec4 uFfdP2; uniform vec4 uFfdP3;
        varying vec3 vCollapseWorld; varying float vLocalY; varying float vFfd;
        float bandHash(float b) { return fract(sin(b * 12.9898 + 4.1) * 43758.5453); }
      ` + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vLocalY = transformed.y - uCut;
        vec3 _restPos = transformed;
        float _ffdB = uFfdO.w > 1e-5 ? clamp(uFfdA.w, 0.0, 1.0) : 0.0;
        vFfd = _ffdB;
        if (_ffdB < 0.999) {
          float _hCage = clamp((transformed.y - uCage2.x) * uCage2.y, 0.0, 1.0);
          float _tw = uCage0.w * _hCage;
          if (abs(_tw) > 0.001) {
            float _ct = cos(_tw), _st = sin(_tw);
            vec2 _relC = transformed.xz - uCage2.zw;
            transformed.xz = uCage2.zw + vec2(_relC.x * _ct - _relC.y * _st, _relC.x * _st + _relC.y * _ct);
          }
          float _wMid = 2.0 * _hCage * (1.0 - _hCage);
          float _wTop = _hCage * _hCage;
          transformed += (uCage0.xyz * _wMid + uCage1.xyz * _wTop) * (1.0 - _ffdB);
          transformed.y += uCage1.w * _wTop * 0.55 * (1.0 - _ffdB);
          float hb = bandHash(aBand), c2 = uCrumble * uCrumble * (1.0 - _ffdB);
          transformed.xz += (uDir * (0.6 + hb * 2.2) + vec2(hb - 0.5, 0.5 - fract(hb * 7.0)) * 3.0) * c2 * (1.0 + aBand * 0.35);
          transformed.y -= c2 * aBand * 0.9 * hb;
        }`).replace('#include <project_vertex>', `#include <project_vertex>
        vCollapseWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
        if (uFfdO.w > 1e-5 && uFfdA.w > 0.001) {
          vec4 _fq;
          vec3 _fp = evalBezierFFD(_restPos, uFfdO, uFfdA, uFfdP0, uFfdP1, uFfdP2, uFfdP3, _fq);
          vCollapseWorld = mix(vCollapseWorld, _fp, clamp(uFfdA.w, 0.0, 1.0));
          mvPosition = viewMatrix * vec4(vCollapseWorld, 1.0);
          gl_Position = projectionMatrix * mvPosition;
        } else if (uVoidCount > 0 && uVoidCfg.x > 0.5 && uVoidCfg.w > 0.001 && uCage1.w > 0.001) {
          float _hSpan = 1.0 / max(1e-4, uCage2.y);
          vec3 _cObj = (modelMatrix * vec4(uCage2.z, uCage2.x + 0.5 * _hSpan, uCage2.w, 1.0)).xyz;
          vCollapseWorld = voidTidalDeform(vCollapseWorld, _cObj, max(4.0, 0.65 * _hSpan), clamp(uCage1.w, 0.0, 1.0));
          mvPosition = viewMatrix * vec4(vCollapseWorld, 1.0);
          gl_Position = projectionMatrix * mvPosition;
        }
        if (uQk.w > 0.) {
          mvPosition.xyz += (viewMatrix * vec4(quakeOffset(vCollapseWorld),0.)).xyz;
          gl_Position = projectionMatrix * mvPosition;
        }`);
      sh.fragmentShader = VOID_SINK_FRAG_GLSL + `uniform float uFloor; uniform float uPitch; uniform float uCrumble;
        varying vec3 vCollapseWorld; varying float vLocalY; varying float vFfd;
      ` + sh.fragmentShader.replace(/void\s+main\s*\(\s*\)\s*\{/, `$&
        if (vCollapseWorld.y < (vFfd > 0.01 ? -1e5 : uFloor) || inVoidDome(vCollapseWorld) || outOfSlab(vCollapseWorld)) discard;
        float slit = fract(vLocalY / uPitch);`).replace('#include <opaque_fragment>', `
        outgoingLight *= slit < 0.16 ? 0.7 : (slit > 0.4 && slit < 0.84 ? 0.58 + 0.15 * (1.0 - uCrumble * (1.0 - vFfd)) : 1.0);
        outgoingLight = mix(outgoingLight, vec3(dot(outgoingLight, vec3(0.33))) * vec3(1.05, 0.98, 0.9), 0.55 * uCrumble * (1.0 - vFfd));
        #include <opaque_fragment>`);
    };
    return { m, u };
  }

  // record: the committed state; top: height it was supported to before.
  // event: the strike, so the mass is pushed away from where it actually hit.
  function release(record, top, event) {
    const entity = record.entity;
    if (record.state === 4) {
      for (let i=bodies.length-1;i>=0;i--) {
        const b = bodies[i];
        if (b.id !== record.id || !b.lean) continue;
        // The upper section already exists. Resume it where it came to
        // rest rather than leaving a second floating copy over the cut.
        b.lean = b.persist = b.rest = false;
        resting--;
        b.mode = 'pancake';
        b.t = 0;
        b.floor = record.cutY-.1;
        b.sink = 2+Math.max(0,b.cut-record.cutY);
        b.duration = Math.sqrt(2*(b.L+b.sink)/(G*CRUSH))+.6;
        if (b.u) b.u.uFloor.value = b.floor;
      }
    }
    if (!entity?.rings?.length || !(top - record.cutY > 1.2)) return null;
    // A lower failure removes the landing plane under an already
    // falling section. Keep its momentum and extend its path to the new cut.
    for (const upper of bodies) {
      if (upper.id !== record.id || upper.persist || upper.floor <= record.cutY) continue;
      upper.floor = record.cutY - .1;
      upper.sink = 2 + Math.max(0, upper.cut - record.cutY);
      upper.duration = Math.max(upper.duration, Math.sqrt(2 * (upper.L + upper.sink) / (G * CRUSH)) + .6);
      if (upper.u) upper.u.uFloor.value = upper.floor;
    }
    // A full pool gives its slot to what the viewer can see best: a falling
    // tower in frame outranks a shed behind the camera, which finishes as
    // rubble (its stump already stands) under a puff of dust.
    const rank = priority(entity, top - (record.state === 4 ? entity.y0 : record.cutY), event);
    const cap = event?.implode ? (ctx.CFG?.mobileLite ? RIFT_LITE_BODIES : RIFT_BODIES) : limit;
    if (bodies.length >= cap) {
      let low = -1;
      for (let i = 0; i < bodies.length; i++) {
        const cand = bodies[i];
        if (cand.persist) continue;
        if (event?.implode && cand.ffd) {
          // Never evict a building actively being swallowed in-frame; only recycle off-frustum or distant outer bodies.
          if (cand.ffd.absorption > 0.25) continue;
          if (isBodySeen(cand) && !(cand.ffd.meanRho > 3.2)) continue;
        }
        const cr = cand.rank ?? 0;
        if (low < 0 || cr < (bodies[low].rank ?? 0)) low = i;
      }
      if (low < 0 || (bodies[low].rank ?? 0) >= rank) { dropped++; return null; }
      const old = bodies[low];
      if (!old.ffd || (old.ffd.meanRho > 1.5)) {
        sim.effects?.billow?.(old.px, Math.max(old.floor, old.cut - old.drop), old.pz, old.w, old.dx, old.dz, Math.min(1, .35 + old.L / 60));
      } else {
        sim.multiphysics?.transition?.(old.id, ENTITY_STAGE.ABSORBED, { well: old.implodeWell, massNorm: Math.min(0.95, Math.max(0.2, old.L / 68)) });
      }
      free(low);
      evicted++;
    }
    scope ??= ctx.resources.createScope('disaster-collapse');
    const arch = record.arch || {};
    const cut = record.state === 4 ? entity.y0 : record.cutY;
    const random = rng(record.seed ^ 0x5eed);
    let cx = 0, cz = 0;
    for (const [x, z] of entity.rings[0]) { cx += x; cz += z; }
    cx /= entity.rings[0].length; cz /= entity.rings[0].length;
    // A strike inside a wide plaza footprint gets the meteor's heading from the
    // solver; explosions push radially outward while gravitational implosions pull inward.
    const sign = event?.implode ? -1 : 1;
    const ex = event ? sign * (cx - event.x) : 0, ez = event ? sign * (cz - event.z) : 0;
    const radial = Math.hypot(ex, ez) > 2;
    const rx = radial ? ex : record.dx || 0, rz = radial ? ez : record.dz || 0;
    const dl = Math.hypot(rx, rz);
    const dx = dl ? rx / dl : 0, dz = dl ? rz / dl : 1;
    // Leeward base edge: furthest footprint point along the blast direction.
    let far = -Infinity, near = Infinity;
    for (const [x, z] of entity.rings[0]) {
      const s = (x - cx) * dx + (z - cz) * dz;
      far = Math.max(far, s); near = Math.min(near, s);
    }
    let w = Math.max(2, far - near);
    const L = top - cut;
    if (arch.section) {
      // A shaft pivots on its own section, not on the plinth's footprint:
      // about a tenth of its height at the base, tapering to half at the top.
      const H = Math.max(1, entity.y1 - entity.y0), up = Math.min(1, Math.max(0, (cut - entity.y0) / H));
      const plinth = Math.sqrt(Math.max(4, (entity.x1 - entity.x0) * (entity.z1 - entity.z0))) * arch.section;
      w = Math.max(2, Math.min(w, plinth, 0.1 * H * (1 - 0.5 * up)));
      far = w / 2;
    }
    const crushBase = record.graph?.failedAt === 0 && !arch.snap;
    // Lateral failure rotates released sections radially away from blast zero,
    // or INWARD toward a gravitational singularity when event.implode is set.
    const blastPush = !!(event && !event.quake && !event.secondary && !event.water);
    const lateral = blastPush && radial && L > (event.implode ? 0.95 : event.nuclear ? 1.25 : 1.35) * w &&
      record.pressure > (event.implode ? .24 : .32) && record.state >= 3;
    const mode = lateral && !record.excavated && !arch.root && !arch.ground ? 'topple' :
      arch.mode && record.state >= 2 ? arch.mode :
      crushBase ? 'pancake' : collapseMode(record, L, w);
    const spread = arch.splay || 1;
    const matConst = constitutiveOf(record.material || record.facing);
    const implodeActive = !!(event?.implode && sim.gravityWells?.length);
    let nearestWell = null;
    if (implodeActive) {
      let bestD = Infinity;
      for (const gw of sim.gravityWells) {
        if (!gw.active) continue;
        const dd = Math.hypot(gw.x - cx, gw.z - cz);
        if (dd < bestD) { bestD = dd; nearestWell = gw; }
      }
    }
    if (event?.implode && event.riftId != null && !nearestWell) return null;
    // Tall/hero buildings (Monas, towers) shear into 2-3 stacked vertical FFD sections (crown tears free first)
    // so they peel cleanly into the singularity instead of stretching into a single flat needle ribbon.
    if (nearestWell && !event._subSlice && !arch.ensemble && L > 34 && bodies.length < cap - 20) {
      const seams = Array.isArray(entity.rec?.sliceY)
        ? entity.rec.sliceY.filter(y => Number.isFinite(y) && y > cut + 2.5 && y < top - 2.5).sort((a, b) => a - b)
        : [];
      const nUniform = L > 95 ? 3 : 2;
      const bounds = seams.length
        ? [cut, ...seams, top]
        : Array.from({ length: nUniform + 1 }, (_, i) => (i === nUniform ? top : cut + (L * i) / nUniform));
      const nSlices = bounds.length - 1;
      let head = null;
      for (let si = nSlices - 1; si >= 0; si--) {
        const sCut = bounds[si], sTop = bounds[si + 1];
        const subRec = si === 0 ? record : { ...record, state: Math.max(3, record.state), cutY: sCut };
        const subEv = { ...event, _subSlice: true, _sliceIdx: si, _sliceLag: (nSlices - 1 - si) * 0.09 };
        const part = release(subRec, sTop, subEv);
        if (!head && part) head = part;
      }
      if (head) return head;
    }
    const b = {
      id: record.id, rank, chainDepth: event?.chainDepth || 0, seed: record.seed, base: entity.y0, mode, t: 0, theta: 0, omega: 0, drop: 0, vy: 0, crumble: 0, done: false, rest: false,
      L, w, alpha: Math.atan2(w, L), cut, top, pitch: record.pitch || 3.4, facing: record.facing, material: record.material || record.facing || 'concrete', random,
      cx, cz,
      // Topple keeps its base until it has rotated through; shed crowns tip a little.
      maxTheta: mode === 'topple' ? 1.42 : mode === 'shed' ? 0.22 + 0.3 * random() : 0.05 + 0.08 * random(),
      lag: mode === 'topple' ? 0.9 + 0.5 * random() : 0,
      sink: 2, floor: entity.y0 + FLOOR_EPS, dx, dz, spread, kind: arch.kind || 'block',
      px: cx + dx * far, pz: cz + dz * far, py: cut,
      pullOx: 0, pullOy: 0, pullOz: 0, pullVx: 0, pullVy: 0, pullVz: 0,
      implodeWell: nearestWell,
      cageMode: !!nearestWell,
      cageDetached: false,
      cageFractureAt: nearestWell ? (0.05 + matConst.ductility * 0.12 + random() * 0.05 + (event._sliceLag || 0)) : Infinity,
      cageMaxBend: matConst.maxBendRad,
      cageDuctility: matConst.ductility,
      cageMidX: 0, cageMidY: 0, cageMidZ: 0,
      cageTopX: 0, cageTopY: 0, cageTopZ: 0,
      cageTwist: 0, cageSpag: 0, tidalBlend: 0,
      duration: mode === 'topple' ? 4.6 + L * 0.03 : Math.sqrt(2 * (L + 2) / (G * CRUSH)) + 0.6,
      dust: 0, wait: nearestWell ? 0 : (arch.hold || 0),
    };
    if (nearestWell) {
      b.mode = 'implode';
      b.ffd = createFfdLattice(b, nearestWell, matConst);
      b.floor = -1e5;
      b.lastWellX = nearestWell.x;
      b.lastWellY = (nearestWell.groundY ?? nearestWell.baseY ?? 0) + Math.max(0.5, (nearestWell.Ry || 8) * 0.22);
      b.lastWellZ = nearestWell.z;
      b.lastWellRx = Math.max(12, nearestWell.targetRx || nearestWell.Rx || 50);
      sim.multiphysics?.transition?.(record.id, ENTITY_STAGE.DEFORMED);
    }
    if (arch.fold && mode === 'shed') b.maxTheta = arch.fold[0] + (arch.fold[1] - arch.fold[0]) * random();
    if (arch.crush) b.duration /= arch.crush;
    // Blast impulse grows with the face (~L) but inertia with L^3, so the
    // kick a tall mass gets falls off as 1/L; gravity does the rest.
    const blastKick = blastPush && mode === 'topple' ? 1.38 : 1;
    b.omega = Math.min(1.45, (0.18 + record.pressure * 0.98) * blastKick * (mode === 'pancake' ? 0.15 : 1) * Math.min(1, 16 / L));
    if (record.state === 4 && entity.y0 > record.cutY + 1) {
      b.sink += entity.y0 - record.cutY;
      b.duration += Math.sqrt(2 * (entity.y0 - record.cutY) / (G * CRUSH));
    }
    if (!nearestWell) {
      b.floor = mode === 'pancake' ? cut - 0.1 : entity.y0 + FLOOR_EPS;
      if (record.state === 4) b.floor = Math.min(b.floor, record.cutY + FLOOR_EPS);
    }
    // A slender block whose storey gave way on one side under a long nuclear
    // push hinges on its leeward edge and stays leaning: it settles into the
    // crushed storey and stops once the remaining columns take the load.
    const quakeLean = !!record.lean && resting < quakeResting;
    const leans = !nearestWell && (quakeLean || (event?.nuclear && !event.secondary && record.state === 3 && !arch.persist && !arch.section
      && L > 1.3 * w && record.pressure < .95 && resting < MAX_RESTING && random() < .45));
    if (leans) {
      b.mode = 'lean';
      b.lean = b.persist = true;
      b.maxTheta = 0.07 + 0.19 * random();
      b.restDrop = Math.min(3, (record.pitch || 3.4) * (.35 + .5 * random()));
      b.omega = Math.max(.12, Math.min(b.omega / (mode === 'pancake' ? .15 : 1), .35));
      b.floor = entity.y0 + FLOOR_EPS;
      b.lag = 0;
      if (quakeLean) {
        // The plan fixes the residual tilt and settlement; the hinge only
        // gets there. Liquefaction tilts a sound block: it barely cracks.
        b.maxTheta = record.lean.theta;
        b.restDrop = record.lean.drop;
        b.omega = .05 + .25 * record.lean.theta;
        b.crumbleMax = record.lean.crumble ?? .2;
      }
      resting++;
    }
    // Inside a nuclear flattened zone nothing survives whole to lie on the
    // ground: a toppled monument breaks up into the rubble like the rest.
    const flattened = !!event?.nuclear && !event.secondary && Math.hypot(cx - event.x, cz - event.z) < event.reach * .7;
    if (!leans && !flattened && arch.persist && mode === 'topple' && resting < MAX_RESTING && !nearestWell) {
      const ground = ctx.getGroundY?.(b.px + dx * L * 0.5, b.pz + dz * L * 0.5) ?? entity.y0;
      b.persist = true;
      b.maxTheta = Math.PI / 2;
      b.restDrop = Math.max(0, cut - ground);
      b.floor = ground - 0.6;
      resting++;
    }
    // Every owned building falls as its own geometry (facade, windows, roof,
    // signage): the batch is drawn again for that owner only. The banded
    // prism remains only for a body no resident batch draws.
    const previous = sim.ledger?.entities?.get(record.id);
    b.edgeLower = event?._subSlice && event._sliceIdx > 0 ? null : { state: record.state, seed: record.seed, cutY: record.cutY };
    if (previous && previous.cutY === top) {
      b.edgeUpper = { state: previous.state, seed: previous.seed, cutY: previous.cutY };
    }
    if (ghosts.attach(b, entity)) {
      b.ghost = true;
    } else {
      const tall = entity.y1 - entity.y0 > 12;
      const data = bodyGeometry(entity.rings, cut, top, b.pitch, 0.3,
        [facadeTint[record.facing] ?? facadeTint.concrete, tall ? ROOF_SLAB : ROOF_TILE, SOFFIT],
        event?.implode ? 8 : 1);
      if (!data.positions.length) { if (b.persist) resting--; return null; }
      const geo = scope.trackGeometry(new BufferGeometry());
      geo.setAttribute('position', new BufferAttribute(data.positions, 3));
      geo.setAttribute('aBand', new BufferAttribute(data.bands, 1));
      geo.setAttribute('color', new BufferAttribute(data.colors, 3));
      geo.computeBoundingSphere();
      geo.boundingSphere.radius += L + (event?.implode ? 680 : 20);
      const { m, u } = material(b);
      u.uFloor.value = b.floor;
      const mesh = new Mesh(geo, m);
      mesh.name = `disaster-collapse-${record.id}`;
      mesh.matrixAutoUpdate = false;
      mesh.userData.dyn = mesh.userData.noCold = mesh.userData.noSplit = true;
      mesh.castShadow = mesh.receiveShadow = true;
      // The depth pass must use the same crushing offsets and floor cut.
      mesh.customDepthMaterial = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
      mesh.customDepthMaterial.onBeforeCompile = m.onBeforeCompile;
      mesh.customDepthMaterial.customProgramCacheKey = () => 'disaster-collapse-depth';
      ctx.scene.add(mesh);
      ctx.shadowRegistry?.trackDynamic?.(mesh, { trackCleanup(fn) { b.untrack = fn; } });
      b.mesh = mesh; b.u = u; b.geo = geo; b.mat = m;
    }
    b.rank = rank;
    bodies.push(b);
    spawned++;
    pose(b);
    if (b.ghost) ghosts.pack?.(b);
    return b;
  }

  // The stump of bespoke architecture keeps its real geometry below the cut;
  // its opened section is capped until the structure goes entirely.
  function section(record) {
    if (!record.arch?.bespoke) return;
    let c = caps.get(record.id);
    if (record.state < 2 || record.state === 4) {
      if (c) { ghosts.detach(c, 'cap'); caps.delete(record.id); }
      return;
    }
    if (!c) {
      c = { cut: record.cutY, floor: -1e6, crumble: 0, pitch: 3.5, top: 1e6, dx: 0, dz: 0, pose: new Matrix4() };
      if (!ghosts.attach(c, record.entity, 'cap')) return;
      caps.set(record.id, c);
    }
    c.cut = record.cutY;
    c.edgeLower = { state: record.state, seed: record.seed, cutY: record.cutY };
    ghosts.update();
  }

  function pose(b) {
    // Rotate about the leeward base edge, tipping the top downwind, then drop (plus 3D inward cage lift/flight if imploding).
    axis.set(b.dz, 0, -b.dx).normalize();
    rot.makeRotationAxis(axis, b.theta);
    mat.makeTranslation(b.px + (b.pullOx || 0), b.py - b.drop + (b.pullOy || 0), b.pz + (b.pullOz || 0)).multiply(rot).multiply(tmp.makeTranslation(-b.px, -b.py, -b.pz));
    if (b.ghost) { b.pose.copy(mat); return; }
    b.mesh.matrix.copy(mat);
    b.mesh.matrixWorldNeedsUpdate = true;
    b.u.uCrumble.value = b.crumble;
    if (b.u.uCage0) {
      b.u.uCage0.value.set(b.cageMidX || 0, b.cageMidY || 0, b.cageMidZ || 0, b.cageTwist || 0);
      b.u.uCage1.value.set(b.cageTopX || 0, b.cageTopY || 0, b.cageTopZ || 0, b.cageSpag || 0);
    }
    if (b.u.uFfdO) {
      const ffd = b.ffd;
      if (ffd && ffd.blend > 0.001) {
        b.u.uFfdO.value.set(ffd.origin[0], ffd.origin[1], ffd.origin[2], ffd.invSpan);
        b.u.uFfdA.value.set(ffd.axis[0], ffd.axis[1], ffd.axis[2], ffd.blend);
        b.u.uFfdP0.value.set(ffd.pts[0].x, ffd.pts[0].y, ffd.pts[0].z, ffd.pts[0].scale);
        b.u.uFfdP1.value.set(ffd.pts[1].x, ffd.pts[1].y, ffd.pts[1].z, ffd.pts[1].scale);
        b.u.uFfdP2.value.set(ffd.pts[2].x, ffd.pts[2].y, ffd.pts[2].z, ffd.pts[2].scale);
        b.u.uFfdP3.value.set(ffd.pts[3].x, ffd.pts[3].y, ffd.pts[3].z, ffd.pts[3].scale);
      } else {
        b.u.uFfdO.value.w = 0;
        b.u.uFfdA.value.w = 0;
      }
    }
  }

  function free(i) {
    const b = bodies[i];
    if (b.ghost) ghosts.detach(b);
    else { b.untrack?.(); b.mesh.customDepthMaterial.dispose(); b.mesh.removeFromParent(); b.geo.dispose(); b.mat.dispose(); }
    if (b.persist) resting--;
    bodies.splice(i, 1);
  }

  // Trace the free end of a toppling shaft against live neighbouring
  // footprints. A side contact bleeds angular momentum before ground contact.
  function tip(b, out) {
    const arm = b.L*Math.sin(b.theta)-.5*b.w*Math.cos(b.theta);
    out.set(b.px+b.dx*arm,b.py-b.drop+b.L*Math.cos(b.theta)+.5*b.w*Math.sin(b.theta),b.pz+b.dz*arm);
  }
  const before = new Vector3(), after = new Vector3();
  // Highest surface under a body's hinge: its own stump while that stands,
  // else the ground there (crater floors included).
  function support(b) {
    const rec = sim.ledger?.entities?.get(b.id);
    // No committed record: nothing is known to have failed under it.
    if (!rec) return null;
    const ground = sim.terrain?.heightAt?.(b.px, b.pz) ?? ctx.getGroundY?.(b.px, b.pz) ?? b.base;
    const stump = rec.state < 4 && !rec.excavated ? Math.min(rec.cutY, b.cut) : -Infinity;
    return Math.max(ground, stump);
  }
  const _colKin = {};
  function step(dt) {
    for (let i = bodies.length - 1; i >= 0; i--) {
      const b = bodies[i], was = b.rest;
      b.support = (b.implodeWell || b.ffd) ? -1e5 : support(b);
      if (b.persist && !b.lean && ctx.getGroundY) {
        const y = ctx.getGroundY(b.px+b.dx*b.L*.5,b.pz+b.dz*b.L*.5);
        b.restDrop = Math.max(0,b.py-y);
        if (b.drop < b.restDrop-.02) b.rest = false;
        b.drop = Math.min(b.drop,b.restDrop);
        b.floor = y-.6;
        if (b.u) b.u.uFloor.value = b.floor;
      }
      const trace = !b.rest && !b.struck && b.mode === 'topple' && b.theta > .04 &&
        b.chainDepth < 2 && ctx.analyticalPicker?.buildingsInBox && sim.sweep && sim.fragmentContact;
      if (trace) tip(b,before);
      // Dedicated Flow-Driven FFD (Sederberg-Parry) + Lagrangian Advection + Progressive Event-Horizon Absorption:
      // NEVER deletes when centroid crosses rim; keeps streaming front-to-tail until all 4 stations cross the SDF.
      // Survivors that did not reach the boundary before pinch-off fall to the ground as real warped wreckage!
      if ((b.implodeWell || b.ffd) && dt > 0) {
        const gw = b.implodeWell;
        const ffd = b.ffd;
        if (!gw || !gw.active) {
          if (!ffd && ALIEN_TUNING.dbgClip > 0.5) {
            sim.multiphysics?.transition?.(b.id, ENTITY_STAGE.ABSORBED, {
              well: gw, massNorm: Math.min(0.95, Math.max(0.20, b.L / 68)),
            });
            free(i);
            continue;
          }
          if (ffd && ffd.absorption >= 0.99 && ALIEN_TUNING.dbgClip > 0.5) {
            sim.multiphysics?.transition?.(b.id, ENTITY_STAGE.ABSORBED, {
              well: gw, massNorm: Math.min(0.95, Math.max(0.20, b.L / 68)),
            });
            free(i);
            continue;
          }
          const wx = b.lastWellX ?? gw?.x;
          const wy = b.lastWellY ?? ((gw?.groundY ?? gw?.baseY ?? 0) + Math.max(0.5, (gw?.Ry || 8) * 0.22));
          const wz = b.lastWellZ ?? gw?.z;
          const wrx = b.lastWellRx ?? (gw ? Math.max(12, gw.targetRx || gw.Rx || 50) : 0);
          const wcr = b.lastWellClearR || (gw?.clearR || 0);
          const engaged = !!(ffd && wx != null && ALIEN_TUNING.dbgClip > 0.5 && (
            b.gulpActive || ffd.absorption >= 0.08 || b.cageDetached ||
            (wrx > 0 && Math.hypot(ffd.pts[2].x - wx, ffd.pts[2].z - wz) < Math.max(wrx * 6.8, wcr * 1.25))
          ));
          if (engaged) {
            if (!b.gulpActive) {
              b.gulpActive = true;
              b.gulpT = 0;
              b.gulpDur = 0.24 + (1 - Math.min(0.95, ffd.absorption || 0)) * 0.22;
              for (let k = 0; k < 4; k++) {
                const pt = ffd.pts[k];
                pt._gx = pt.x; pt._gy = pt.y; pt._gz = pt.z; pt._gs = pt.scale;
              }
            }
            b.implodeWell = null;
            b.gulpT += dt / Math.max(0.18, b.gulpDur || 0.42);
            ffd.blend = 1;
            const t = b.gulpT;
            for (let k = 0; k < 4; k++) {
              const pt = ffd.pts[k];
              const ku = Math.max(0, Math.min(1, (t - (3 - k) * 0.10) / 0.70));
              const e = ku * ku * ku;
              pt.x = pt._gx + (wx - pt._gx) * e;
              pt.y = pt._gy + (wy - pt._gy) * e;
              pt.z = pt._gz + (wz - pt._gz) * e;
              pt.scale = Math.max(0.05, pt._gs * (1 - 0.94 * e));
              if (ku >= 0.99) pt.absorbed = true;
            }
            ffd.absorption = Math.max(ffd.absorption || 0, Math.min(1, t));
            if (b.gulpT >= 1) {
              sim.multiphysics?.transition?.(b.id, ENTITY_STAGE.ABSORBED, {
                well: gw, massNorm: Math.min(0.95, Math.max(0.20, b.L / 68)),
              });
              free(i);
            }
            continue;
          }
          b.implodeWell = null;
          if (ffd) {
            const safeGround = (gx, gz) => (!sim.inside || sim.inside(gx, gz)) ? (ctx.getGroundY?.(gx, gz) ?? 0) : -120;
            const doneFall = stepFfdLattice(ffd, b, null, evalAnomalySDF, dt, safeGround);
            const anyOffSlab = sim.inside && ffd.pts.some(pt => !pt.absorbed && !sim.inside(pt.x, pt.z));
            if (doneFall || anyOffSlab) {
              if (!b.rubbleDropped && !anyOffSlab && sim.debris?.spawn) {
                b.rubbleDropped = true;
                tint.setHex(facadeTint[b.facing] ?? facadeTint.concrete);
                for (let k = 0; k < 4; k++) {
                  const pt = ffd.pts[k];
                  if (pt.absorbed) continue;
                  const sK = (b.seed ^ Math.imul(k + 1, 2654435761)) >>> 0;
                  const rr = rng(sK);
                  const ang = rr() * Math.PI * 2;
                  const spreadR = 0.8 + rr() * Math.min(8.5, Math.max(2.0, b.w * 0.34));
                  const shade = 0.46 + rr() * 0.22;
                  const hex = (Math.round(tint.r * shade * 255) << 16) | (Math.round(tint.g * shade * 255) << 8) | Math.round(tint.b * shade * 255);
                  sim.debris.spawn({
                    x: pt.x + Math.cos(ang) * spreadR,
                    y: pt.y + 0.35 + rr() * 0.6,
                    z: pt.z + Math.sin(ang) * spreadR,
                    vx: pt.vx * 0.14 + Math.cos(ang) * (1.2 + rr() * 3.0),
                    vy: 1.0 + rr() * 2.4,
                    vz: pt.vz * 0.14 + Math.sin(ang) * (1.2 + rr() * 3.0),
                    sx: 1.15 + rr() * Math.min(2.1, Math.max(0.8, b.w * 0.13)),
                    sy: 0.14 + rr() * 0.26,
                    sz: 0.72 + rr() * Math.min(1.4, Math.max(0.5, b.w * 0.09)),
                    angle: rr() * Math.PI * 2,
                    material: b.material, color: hex, entityId: b.id, seed: sK,
                  });
                }
              }
              free(i);
            }
            continue;
          }
        } else {
          b.lastWellX = gw.x;
          b.lastWellY = (gw.groundY ?? gw.baseY ?? 0) + Math.max(0.5, (gw.Ry || 8) * 0.22);
          b.lastWellZ = gw.z;
          b.lastWellRx = Math.max(12, gw.targetRx || gw.Rx || 50);
          b.lastWellClearR = gw.clearR || 0;
          if (ALIEN_TUNING.dbgAttraction < 0.5) continue;
          const deformOn = ALIEN_TUNING.dbgMeshDeform > 0.5;
          const bendMul = deformOn ? ALIEN_TUNING.maxBendMul : 0;
          b.t += dt;
          const bx = (b.cx ?? b.px) + (b.pullOx || 0);
          const by = b.cut + b.L * 0.5 - b.drop + (b.pullOy || 0);
          const bz = (b.cz ?? b.pz) + (b.pullOz || 0);
          const kin = evalGravityKinematics(bx, by, bz, b.pullVx || 0, b.pullVy || 0, b.pullVz || 0, gw, 1.0, dt, _colKin);
          if (kin.collapsing || kin.terminal) b.wasCollapsing = true;

          if (!b.cageDetached) {
            const fracAt = (kin.collapsing || kin.terminal) ? Math.min(b.cageFractureAt, 0.08) : b.cageFractureAt;
            const fracK = Math.min(1, b.t / Math.max(0.05, fracAt));
            const maxBendM = Math.min(b.L * (0.08 + 0.12 * b.cageDuctility), 9.0) * bendMul;
            const bendAmp = maxBendM * fracK * (0.65 + 0.35 * gw.strength);
            b.cageMidX = kin.ux * bendAmp * 0.38; b.cageMidZ = kin.uz * bendAmp * 0.38;
            b.cageTopX = kin.ux * bendAmp; b.cageTopZ = kin.uz * bendAmp;
            b.cageSpag = 0;
            if (b.t >= fracAt) {
              b.cageDetached = true;
              b.lean = b.persist = b.rest = false;
              b.floor = -1e5;
              if (b.u) b.u.uFloor.value = -1e5;
              sim.multiphysics?.transition?.(b.id, ENTITY_STAGE.FRACTURED, {
                x: bx, y: by, z: bz, vx: kin.ux * 16, vy: 5, vz: kin.uz * 16, material: b.material, scale: b.L,
              });
              sim.multiphysics?.transition?.(b.id, ENTITY_STAGE.DETACHED);
            }
          } else {
            sim.multiphysics?.transition?.(b.id, ENTITY_STAGE.TRANSPORTED);
            const rampRate = (kin.collapsing || kin.terminal) ? 12.0 : 4.5;
            b.tidalBlend = Math.min(1.0, (b.tidalBlend || 0) + dt * rampRate);
            const sdf = ffd ? null : evalAnomalySDF(bx, by, bz, gw);
            const proximity = sdf == null
              ? Math.max(0, Math.min(1, 1 - kin.dH / Math.max(40, gw.pullRadius || 160)))
              : Math.max(0, Math.min(1, (2.2 - Math.max(0, sdf)) / 2.2));
            const flyBend = Math.min(b.L * (0.10 + 0.14 * b.cageDuctility), 11.5) * proximity * bendMul * gw.strength;
            b.cageMidX = kin.ux * flyBend * 0.42; b.cageMidZ = kin.uz * flyBend * 0.42;
            b.cageTopX = kin.ux * flyBend; b.cageTopZ = kin.uz * flyBend;
            b.cageSpag = b.tidalBlend * gw.strength;
          }

          if (ffd) {
            const fullyAbsorbed = stepFfdLattice(ffd, b, gw, evalAnomalySDF, dt, ctx.getGroundY);
            if (ffd.absorption > 0) sim.multiphysics?.transition?.(b.id, ENTITY_STAGE.VOID_INTERSECTION);
            if (fullyAbsorbed) {
              sim.multiphysics?.transition?.(b.id, ENTITY_STAGE.ABSORBED, {
                well: gw, massNorm: Math.min(0.95, Math.max(0.20, b.L / 68)),
              });
              b.done = true;
            }
          }
          if (b.done) free(i);
          continue;
        }
      }
      advanceBody(b,dt);
      if (trace && dt>0) {
        tip(b,after);
        const hit = sim.sweep(before,after,Math.min(4,b.w*.3),{entityId:b.id});
        if (hit) {
          b.struck = true;
          b.omega *= .55;
          const speed = after.clone().sub(before).multiplyScalar(1/dt);
          const power = Math.min(.95,speed.length()*.04)*(.65**b.chainDepth);
          if (power>.12) sim.fragmentContact({speed,entityId:b.id,chainDepth:b.chainDepth,
            seed:b.seed,radius:b.w*.5,scale:{x:b.w,z:b.w},material:'masonry'},hit,power);
        }
      }
      if (!was && !b.landed && (b.rest || b.done) && b.cut <= b.base + .5) {
        b.landed = true;
        sim.landing?.(b);
      }
      if (b.rest) {
        if (!was) b.lean ? sim.effects?.billow?.(b.px, b.cut - b.drop, b.pz, b.w, b.dx, b.dz, .6) : land(b);
        continue;
      }
      // Dust jets out of the crush plane while the body is still going in.
      if (!b.done && b.t >= b.dust) {
        b.dust = b.t + 0.22;
        const crushY = Math.max(b.floor, b.cut - b.drop) + Math.min(3, b.drop * .1);
        sim.effects?.billow?.(b.px - b.dx * b.w * 0.5, crushY, b.pz - b.dz * b.w * 0.5, b.w, b.dx, b.dz, Math.min(1, 0.35 + b.L / 60));
      }
      if (b.done) free(i);
    }
  }

  // A shaft hitting the ground along its whole length: a line of dust and a
  // deep thud, once.
  function land(b) {
    const y = b.py - b.drop;
    // Light enough that the fallen length still reads through it.
    for (let k = 1; k <= 3; k++) {
      const s = b.L * k / 4;
      sim.effects?.billow?.(b.px + b.dx * s, y, b.pz + b.dz * s, b.w, b.dx, b.dz, 0.5);
    }
    sim.acoustics?.collision?.({
      x: b.px + b.dx * b.L * 0.5, y, z: b.pz + b.dz * b.L * 0.5, material: 'masonry',
      sx: b.L, sz: b.w, power: 1, id: b.id, time: sim.time,
    });
  }

  function render() {
    for (const b of bodies) pose(b);
    ghosts.update();
  }

  function reset() {
    while (bodies.length) free(bodies.length - 1);
    caps.clear();
    ghosts.reset();
    resting = 0;
    scope?.dispose();
    scope = null;
    spawned = dropped = evicted = 0;
  }

  return {
    release, section, step, render, reset, bodies, rescan: ghosts.rescan, hasCandidates: ghosts.hasCandidates, probe: ghosts.probe,
    canLean: (queued = 0) => resting + queued < quakeResting,
    stats: () => { const rested = bodies.reduce((n, b) => n + (b.rest ? 1 : 0), 0); return { falling: bodies.length - rested, resting: rested, spawned, dropped, evicted, sections: caps.size, ...ghosts.stats() }; },
  };
}
