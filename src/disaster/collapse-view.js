import { craterUniforms, QUAKE_GLSL } from './crater-shader.js';
import { BufferAttribute, BufferGeometry, Color, Frustum, MeshDepthMaterial, Sphere, RGBADepthPacking, FrontSide, Matrix4, Mesh, MeshStandardMaterial, ShapeUtils, Vector2, Vector3 } from 'three';
import { rng } from './random.js';
import { createGhostFalls } from './ghost-fall.js';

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
export function bodyGeometry(rings, cut, top, pitch, inset = 0.3, tints = [0xffffff, 0xffffff, 0xffffff]) {
  const bands = Math.max(1, Math.min(MAX_BANDS, Math.round((top - cut) / pitch)));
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
      for (let k = 0; k < bands; k++) {
        const y0 = cut + k * h, y1 = y0 + h;
        pos.push(a[0], y0, a[1], c[0], y0, c[1], c[0], y1, c[1], a[0], y0, a[1], c[0], y1, c[1], a[0], y1, a[1]);
        for (let v = 0; v < 6; v++) { band.push(k); col.push(...wall); }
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
  function priority(entity, L) {
    const cam = ctx.state?.cam;
    let { x0, x1, z0, z1 } = entity;
    if (!Number.isFinite(x0 + x1 + z0 + z1)) {
      x0 = z0 = Infinity; x1 = z1 = -Infinity;
      for (const [x, z] of entity.rings[0]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    }
    const w = Math.max(3, Math.sqrt(Math.max(1, (x1 - x0) * (z1 - z0))));
    if (!cam) return L * w;
    if (viewTime !== sim.time) {
      viewTime = sim.time;
      view.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      frustum.setFromProjectionMatrix(view);
    }
    ball.center.set((x0 + x1) / 2, (entity.y0 + entity.y1) / 2, (z0 + z1) / 2);
    ball.radius = Math.hypot(x1 - x0, entity.y1 - entity.y0, z1 - z0) / 2;
    const seen = frustum.intersectsSphere(ball) ? 1 : .06;
    return seen * L * w / (1 + cam.position.distanceTo(ball.center) / 400);
  }
  const mat = new Matrix4(), rot = new Matrix4(), axis = new Vector3(), tmp = new Matrix4();
  const tint = new Color();

  function material(b) {
    const u = {
      uFloor: { value: b.floor }, uCut: { value: b.cut }, uPitch: { value: b.pitch },
      uCrumble: { value: 0 }, uDir: { value: new Vector2(b.dx * b.spread, b.dz * b.spread) },
    };
    const m = scope.trackMaterial(new MeshStandardMaterial({ roughness: 0.93, flatShading: true, side: FrontSide, vertexColors: true }));
    tint.setRGB(1, 1, 1).offsetHSL(0, 0, (b.random() - 0.5) * 0.08);
    m.color.copy(tint);
    m.customProgramCacheKey = () => 'disaster-collapse';
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, craterUniforms(ctx), u);
      sh.vertexShader = QUAKE_GLSL + `attribute float aBand;
        uniform float uCrumble; uniform vec2 uDir; uniform float uCut;
        varying vec3 vCollapseWorld; varying float vLocalY;
        float bandHash(float b) { return fract(sin(b * 12.9898 + 4.1) * 43758.5453); }
      ` + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vLocalY = transformed.y - uCut;
        // Floors separate as they crush: each band shoves downwind and
        // twists on its own seed, growing with the square of crumble.
        float hb = bandHash(aBand), c2 = uCrumble * uCrumble;
        transformed.xz += (uDir * (0.6 + hb * 2.2) + vec2(hb - 0.5, 0.5 - fract(hb * 7.0)) * 3.0) * c2 * (1.0 + aBand * 0.35);
        transformed.y -= c2 * aBand * 0.9 * hb;`).replace('#include <project_vertex>', `#include <project_vertex>
        vCollapseWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
        if (uQk.w > 0.) {
          mvPosition.xyz += (viewMatrix * vec4(quakeOffset(vCollapseWorld),0.)).xyz;
          gl_Position = projectionMatrix * mvPosition;
        }`);
      sh.fragmentShader = `uniform float uFloor; uniform float uPitch; uniform float uCrumble;
        varying vec3 vCollapseWorld; varying float vLocalY;
      ` + sh.fragmentShader.replace(/void\s+main\s*\(\s*\)\s*\{/, `$&
        if (vCollapseWorld.y < uFloor) discard;
        float slit = fract(vLocalY / uPitch);`).replace('#include <opaque_fragment>', `
        // Slab edges and dark bay voids keep the floor rhythm readable while falling.
        outgoingLight *= slit < 0.16 ? 0.7 : (slit > 0.4 && slit < 0.84 ? 0.58 + 0.15 * (1.0 - uCrumble) : 1.0);
        // Dust coats the mass as it breaks up.
        outgoingLight = mix(outgoingLight, vec3(dot(outgoingLight, vec3(0.33))) * vec3(1.05, 0.98, 0.9), 0.55 * uCrumble);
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
    const rank = priority(entity, top - (record.state === 4 ? entity.y0 : record.cutY));
    if (bodies.length >= limit) {
      let low = -1;
      for (let i = 0; i < bodies.length; i++)
        if (!bodies[i].persist && (low < 0 || bodies[i].rank < bodies[low].rank)) low = i;
      if (low < 0 || bodies[low].rank >= rank) { dropped++; return null; }
      const old = bodies[low];
      sim.effects?.billow?.(old.px, Math.max(old.floor, old.cut - old.drop), old.pz, old.w, old.dx, old.dz, Math.min(1, .35 + old.L / 60));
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
    // solver; the blast still pushes radially away from the impact point.
    const ex = event ? cx - event.x : 0, ez = event ? cz - event.z : 0;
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
    // Lateral failure rotates released sections radially away from ground zero
    // under both nuclear and meteor blast waves. Broad low podiums still crush vertically.
    const blastPush = !!(event && !event.quake && !event.secondary && !event.water);
    const lateral = blastPush && radial && L > (event.nuclear ? 1.25 : 1.35) * w && record.pressure > .32 && record.state >= 3;
    const mode = lateral && !record.excavated && !arch.root && !arch.ground ? 'topple' :
      arch.mode && record.state >= 2 ? arch.mode :
      crushBase ? 'pancake' : collapseMode(record, L, w);
    const spread = arch.splay || 1;
    const b = {
      id: record.id, chainDepth: event?.chainDepth || 0, seed: record.seed, base: entity.y0, mode, t: 0, theta: 0, omega: 0, drop: 0, vy: 0, crumble: 0, done: false, rest: false,
      L, w, alpha: Math.atan2(w, L), cut, top, pitch: record.pitch || 3.4, facing: record.facing, random,
      // Topple keeps its base until it has rotated through; shed crowns tip a little.
      maxTheta: mode === 'topple' ? 1.42 : mode === 'shed' ? 0.22 + 0.3 * random() : 0.05 + 0.08 * random(),
      lag: mode === 'topple' ? 0.9 + 0.5 * random() : 0,
      sink: 2, floor: entity.y0 + FLOOR_EPS, dx, dz, spread, kind: arch.kind || 'block',
      px: cx + dx * far, pz: cz + dz * far, py: cut,
      duration: mode === 'topple' ? 4.6 + L * 0.03 : Math.sqrt(2 * (L + 2) / (G * CRUSH)) + 0.6,
      dust: 0, wait: arch.hold || 0,
    };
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
    b.floor = mode === 'pancake' ? cut - 0.1 : entity.y0 + FLOOR_EPS;
    if (record.state === 4) b.floor = Math.min(b.floor, record.cutY + FLOOR_EPS);
    // A slender block whose storey gave way on one side under a long nuclear
    // push hinges on its leeward edge and stays leaning: it settles into the
    // crushed storey and stops once the remaining columns take the load.
    const quakeLean = !!record.lean && resting < quakeResting;
    const leans = quakeLean || (event?.nuclear && !event.secondary && record.state === 3 && !arch.persist && !arch.section
      && L > 1.3 * w && record.pressure < .95 && resting < MAX_RESTING && random() < .45);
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
    if (!leans && !flattened && arch.persist && mode === 'topple' && resting < MAX_RESTING) {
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
    b.edgeLower = { state: record.state, seed: record.seed, cutY: record.cutY };
    if (previous && previous.cutY === top) {
      b.edgeUpper = { state: previous.state, seed: previous.seed, cutY: previous.cutY };
    }
    if (ghosts.attach(b, entity)) {
      b.ghost = true;
    } else {
      const tall = entity.y1 - entity.y0 > 12;
      const data = bodyGeometry(entity.rings, cut, top, b.pitch, 0.3,
        [facadeTint[record.facing] ?? facadeTint.concrete, tall ? ROOF_SLAB : ROOF_TILE, SOFFIT]);
      if (!data.positions.length) { if (b.persist) resting--; return null; }
      const geo = scope.trackGeometry(new BufferGeometry());
      geo.setAttribute('position', new BufferAttribute(data.positions, 3));
      geo.setAttribute('aBand', new BufferAttribute(data.bands, 1));
      geo.setAttribute('color', new BufferAttribute(data.colors, 3));
      geo.computeBoundingSphere();
      geo.boundingSphere.radius += L + 20;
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
    if (b.ghost) ghosts.update();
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
    // Rotate about the leeward base edge, tipping the top downwind, then drop.
    axis.set(b.dz, 0, -b.dx).normalize();
    rot.makeRotationAxis(axis, b.theta);
    mat.makeTranslation(b.px, b.py - b.drop, b.pz).multiply(rot).multiply(tmp.makeTranslation(-b.px, -b.py, -b.pz));
    if (b.ghost) { b.pose.copy(mat); return; }
    b.mesh.matrix.copy(mat);
    b.mesh.matrixWorldNeedsUpdate = true;
    b.u.uCrumble.value = b.crumble;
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
  function step(dt) {
    for (let i = bodies.length - 1; i >= 0; i--) {
      const b = bodies[i], was = b.rest;
      b.support = support(b);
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
    release, section, step, render, reset, bodies, rescan: ghosts.rescan, probe: ghosts.probe,
    canLean: (queued = 0) => resting + queued < quakeResting,
    stats: () => { const rested = bodies.reduce((n, b) => n + (b.rest ? 1 : 0), 0); return { falling: bodies.length - rested, resting: rested, spawned, dropped, evicted, sections: caps.size, ...ghosts.stats() }; },
  };
}
