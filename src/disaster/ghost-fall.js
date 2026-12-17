import { BackSide, BufferGeometry, Color, DataTexture, DoubleSide, FloatType, InstancedMesh, Matrix4, Mesh, MeshDepthMaterial, RGBADepthPacking, RGBAFormat, MeshStandardMaterial, OrthographicCamera, Points, Scene, ShaderMaterial, Sphere, WebGLRenderTarget } from 'three';
import { CRATER_HOLE_GLSL, craterUniforms, QUAKE_GLSL, VOID_SINK_VERT_GLSL, VOID_SINK_FRAG_GLSL } from './crater-shader.js';
import { FRACTURE_EDGE_GLSL } from './damage-gpu.js';
import { buildSubdividedOwnerGeometry, FFD_EVAL_GLSL } from './ffd-mesh.js';

// Bespoke architecture falls as itself. Every batch that draws the owner is
// drawn again through a wrapper geometry that shares the batch's attribute
// objects (no copy, no upload) with a material that keeps only that owner's
// triangles and moves them by the body's pose. The main pass keeps discarding
// the same fragments above the cut, so the halves meet at the fracture plane.
// Caps reuse the trick on the stump: its back faces seen through the opened
// top are shaded as the broken section, the classic clipped-solid cap.
// One pass serves up to SLOTS owners of a batch. The owner keys are sorted
// per pass and searched in log2 steps, so the per-vertex cost stays flat
// whether one building or a hundred fall out of the same city batch; the
// pose, span and crumble of every falling section live in one shared float
// table (ROWS rows of TEXELS texels), written once per frame.
export const SLOTS = 128;
export const ROWS = 512;
export const TEXELS = 12;
const FRACTURE = new Color(0x5d5852);
const packEdge = (edge, y) => edge?.state >= 2 && Math.abs(y - (edge.cutY ?? y)) < .01
  ? (edge.state << 6) + (edge.seed & 63) : 0;
const quantizeCut = y => Math.min(65535, Math.max(0, Math.round((y + 128) * 64))) / 64 - 128;

const VERT_HEAD = `
uniform int uFallCount;
uniform vec4 uFallKeys[${SLOTS / 4}];
uniform vec4 uFallRows[${SLOTS / 4}];
uniform highp sampler2D uFallBodies;
varying float vFallOrigY;
varying vec2 vFallSourceXZ;
flat varying float vFallEdges;
varying float vFallY;
varying float vFallCut;
varying float vFallTop;
varying float vFallFloor;
varying float vFallCrumble;
varying vec3 vFallWorld;
varying float vFallFfd;
${FFD_EVAL_GLSL}
float fallHash(float b) { return fract(sin(b * 12.9898 + 4.1) * 43758.5453); }
int fallFind(float owner) {
  int lo = 0, hi = uFallCount - 1;
  for (int k = 0; k < 8; k++) {
    if (lo > hi) break;
    int mid = (lo + hi) >> 1;
    float key = uFallKeys[mid >> 2][mid & 3];
    if (abs(key - owner) < 0.5) return int(uFallRows[mid >> 2][mid & 3] + 0.5);
    if (key < owner) lo = mid + 1; else hi = mid - 1;
  }
  return -1;
}
vec4 fallTexel(int row, int i) { return texelFetch(uFallBodies, ivec2(i, row), 0); }
`;

// Same owner rule as installDamageShader: GB/setMeta carry FT.x in aMeta,
// merged LMK batches carry fid + 1 in aDamageId, and (0,0,0,1) is unset.
const VERT_BODY = `#include <project_vertex>
  {
    float owner = aMeta == vec4(0.0, 0.0, 0.0, 1.0) ? dot(aDamageId, vec3(1.0, 256.0, 65536.0)) : aMeta.x + 1.0;
    int row = owner > 0.5 ? fallFind(owner) : -1;
    if (row < 0) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
    vec4 w = vec4(transformed, 1.0);
    #ifdef USE_INSTANCING
      w = instanceMatrix * w;
    #endif
    w = modelMatrix * w;
    vec4 info = fallTexel(row, 4), span = fallTexel(row, 5);
    vec4 _ffdO = fallTexel(row, 6), _ffdA = fallTexel(row, 7);
    float _ffdB = _ffdO.w > 1e-5 ? clamp(_ffdA.w, 0.0, 1.0) : 0.0;
    vFallOrigY = w.y;
    vFallSourceXZ = w.xz;
    vFallEdges = span.w;
    vFallCut = info.x;
    vFallFloor = _ffdB > 0.01 ? -1e5 : info.y;
    vFallCrumble = info.z;
    vFallTop = span.x;
    vFallFfd = _ffdB;
    // Courses separate as the mass breaks up for meteor/nuclear/quake falls; suppressed under FFD
    // so rift-pulled buildings stay cohesive and flow smoothly like stretched cloth into the horizon.
    float band = floor(max(0.0, w.y - info.x) / max(1.0, info.w));
    float hb = fallHash(band + owner * 0.013), c2 = info.z * info.z * (1.0 - _ffdB);
    vec4 f = mat4(fallTexel(row, 0), fallTexel(row, 1), fallTexel(row, 2), fallTexel(row, 3)) * w;
    f.xz += (span.yz * (0.6 + hb * 2.2) + vec2(hb - 0.5, 0.5 - fract(hb * 7.0)) * 3.0) * c2 * (1.0 + band * 0.25);
    f.y -= c2 * band * 0.7 * hb;
    if (_ffdB > 0.001) {
      vec4 _ffdQ;
      vec3 _ffdP = evalBezierFFD(w.xyz, _ffdO, _ffdA, fallTexel(row, 8), fallTexel(row, 9), fallTexel(row, 10), fallTexel(row, 11), _ffdQ);
      f.xyz = mix(f.xyz, _ffdP, _ffdB);
      #if defined(STANDARD) && !defined(FLAT_SHADED)
        vec3 _nW = normalize(mat3(modelMatrix) * objectNormal);
        vec3 _nF = normalize(mix(_nW, ffdApplyQ(_ffdQ, _nW), _ffdB));
        vNormal = normalize((viewMatrix * vec4(_nF, 0.0)).xyz);
      #endif
    } else {
      #ifdef HAS_VOID_SINK
      if (uVoidCount > 0 && uVoidCfg.x > 0.5) {
        float _hG = clamp((w.y - info.x) / max(4.0, span.x - info.x), 0.0, 1.0);
        f.xyz += voidSuctionOffset(f.xyz, 1.0) * (0.25 + 0.75 * _hG * _hG);
      }
      #endif
    }
    vFallWorld = f.xyz;
    vFallY = f.y;
    mvPosition = viewMatrix * f;
    gl_Position = projectionMatrix * mvPosition;
  }`;

// Custom owners can inherit the world displacement from their source
// material. The depth wrapper and standalone caps have no such hook.
const quakeBody = VERT_BODY.replace('mvPosition = viewMatrix * f;', `
    if (uQk.w > 0.) f.xyz += quakeOffset(w.xyz);
    mvPosition = viewMatrix * f;`);

const FRAG_HEAD = `
varying float vFallOrigY;
varying vec2 vFallSourceXZ;
flat varying float vFallEdges;
varying float vFallY;
varying float vFallCut;
varying float vFallTop;
varying float vFallFloor;
varying float vFallCrumble;
varying vec3 vFallWorld;
varying float vFallFfd;
uniform vec3 uFracture;
`;

const EDGE_FRAG = `
float fallEdge(float y, float e) {
  if (e < 0.5) return y;
  vec2 xz = vFallSourceXZ + mod(e, 64.0);
  return y + fractureLift(floor(e / 64.0), fractureCoarse(xz), fractureChip(xz), false);
}`;
const FALL_FRAG = `
  float fLower = mod(vFallEdges, 512.0);
  float fLo = fallEdge(vFallCut, fLower);
  float fHi = fallEdge(vFallTop, floor(vFallEdges / 512.0));
  if ((fLower > 0.5 ? vFallOrigY <= fLo : vFallOrigY < fLo) || vFallOrigY > fHi || vFallY < vFallFloor) discard;
  #ifdef HAS_VOID_SINK
  if (inVoidDome(vFallWorld) || outOfSlab(vFallWorld)) discard;
  #endif`;
const CAP_FRAG = `
  if (vFallOrigY > fallEdge(vFallCut, mod(vFallEdges, 512.0))) discard;`;
const addEdgeFragment = fragment => (fragment.includes('float fractureLift(') ? '' : FRACTURE_EDGE_GLSL) + EDGE_FRAG;

const FALL_SHADE = `
  // Inside faces read as broken section; the fresh face near the cut is dark.
  if (!gl_FrontFacing) outgoingLight = uFracture * (0.55 + 0.45 * fallFacingUp());
  outgoingLight *= 1.0 - 0.55 * (1.0 - smoothstep(0.0, 1.4, vFallOrigY - vFallCut)) * (1.0 - vFallFfd * 0.85);
  // Preserve authentic facade colors/textures during FFD singularity absorption (skip grey meteor-dust wash!)
  outgoingLight = mix(outgoingLight, vec3(dot(outgoingLight, vec3(0.33))) * vec3(1.05, 0.98, 0.9), 0.55 * vFallCrumble * (1.0 - vFallFfd));
  #include <opaque_fragment>`;
const CAP_SHADE = `
  outgoingLight = uFracture * (0.62 + 0.38 * fallFacingUp());
  #include <opaque_fragment>`;

const FACING_LIT = `
float fallFacingUp() {
  vec3 n = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
  return clamp(0.5 + 0.5 * dot(n, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)), 0.0, 1.0);
}`;
const FACING_FLAT = 'float fallFacingUp() { return 1.0; }';

// The shared table: TEXELS RGBA32F texels per row (pose columns 0..3, info 4, span 5, FFD origin/axis 6..7, FFD P0..P3 8..11).
export function fallTable() {
  const data = new Float32Array(ROWS * TEXELS * 4);
  const texture = new DataTexture(data, TEXELS, ROWS, RGBAFormat, FloatType);
  texture.name = 'Disaster falling sections';
  texture.needsUpdate = true;
  return { data, texture, uniform: { value: texture } };
}

export function ghostMaterial(source, mode = 'fall', crater = null, table = null) {
  const uniforms = {
    uFallCount: { value: 0 },
    uFallKeys: { value: new Float32Array(SLOTS) },
    uFallRows: { value: new Float32Array(SLOTS) },
    uFallBodies: table?.uniform ?? { value: null },
    uFracture: { value: FRACTURE },
  };
  // The falling half keeps the city's own compile hooks (facade windows,
  // emission, weathering) so it falls as the same building; DISASTER_GHOST
  // switches off the crater and fracture discards that would erase it.
  const m = mode === 'cap' ? new MeshStandardMaterial({ roughness: 1, metalness: 0 }) : source.clone();
  if (mode !== 'cap') {
    m.defines = { ...(source.defines || {}), DISASTER_GHOST: '' };
    // Reclaim texture units on cloned PBR city batches so adding uFallBodies stays within the 16-unit WebGL2 cap.
    m.aoMap = null;
    m.lightMap = null;
  }
  m.side = mode === 'cap' ? BackSide : DoubleSide;
  m.flatShading = true;
  m.transparent = false;
  m.depthWrite = true;
  if (mode === 'cap') {
    m.polygonOffset = true;
    m.polygonOffsetFactor = -1;
    m.polygonOffsetUnits = -4;
  }
  m.name = `disaster-ghost-${mode}`;
  const sourceKey = mode === 'cap' ? '' : String(source.customProgramCacheKey?.() ?? source.type);
  m.customProgramCacheKey = () => `disaster-ghost-${mode}-${sourceKey}`;
  m.onBeforeCompile = sh => {
    if (mode !== 'cap' && typeof source.onBeforeCompile === 'function') source.onBeforeCompile.call(source, sh);
    Object.assign(sh.uniforms, uniforms);
    if (mode === 'cap' && crater) Object.assign(sh.uniforms, crater);
    if (crater && mode !== 'cap') Object.assign(sh.uniforms, crater);
    if (!sh.vertexShader.includes('#include <project_vertex>') || !sh.fragmentShader.includes('#include <opaque_fragment>')) {
      // Unknown shader: draw nothing rather than the whole batch unfiltered.
      sh.vertexShader = sh.vertexShader.replace(/void\s+main\s*\(\s*\)\s*\{/, '$& gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return;');
      return;
    }
    const attrs = (sh.vertexShader.includes('attribute vec4 aMeta;') ? '' : 'attribute vec4 aMeta;\n')
      + (sh.vertexShader.includes('attribute vec3 aDamageId;') ? '' : 'attribute vec3 aDamageId;\n');
    // Released sections no longer stand in the source mesh's shake or
    // streaming-rise field. Both passes project the exact same body pose.
    const needsMotion = mode === 'cap' && crater && !sh.vertexShader.includes('vec3 quakeOffset(');
    if (needsMotion) Object.assign(sh.uniforms,crater);
    const addVoidV = crater && !sh.vertexShader.includes('vec3 voidSuctionOffset(');
    const addVoidF = crater && !sh.fragmentShader.includes('bool inVoidDome(');
    sh.vertexShader = (crater ? '#define HAS_VOID_SINK\n' : '') + attrs + VERT_HEAD + (needsMotion ? QUAKE_GLSL : '') + (addVoidV ? VOID_SINK_VERT_GLSL : '') +
      sh.vertexShader.replace('#include <project_vertex>', needsMotion ? quakeBody : VERT_BODY);
    const lit = sh.fragmentShader.includes('vViewPosition');
    const edge = addEdgeFragment(sh.fragmentShader);
    sh.fragmentShader = (crater ? '#define HAS_VOID_SINK\n' : '') + FRAG_HEAD + (addVoidF ? VOID_SINK_FRAG_GLSL : '') + sh.fragmentShader
      .replace(/void\s+main\s*\(\s*\)\s*\{/, `${edge}\n${lit ? FACING_LIT : FACING_FLAT}\n$&${mode === 'cap' ? CAP_FRAG : FALL_FRAG}`)
      .replace('#include <opaque_fragment>', mode === 'cap' ? CAP_SHADE : FALL_SHADE);
    if (mode === 'cap') {
      // The stump's section stays where the stump stands, so it is excavated
      // with it: without this the lid floats over the bowl after the strike.
      sh.vertexShader = 'varying vec3 vCapWorld;\n' + sh.vertexShader.replace('vFallOrigY = w.y;', 'vFallOrigY = w.y; vCapWorld = w.xyz;');
      sh.fragmentShader = 'varying vec3 vCapWorld;\n' + (crater ? CRATER_HOLE_GLSL : 'bool inCraterHole(vec3 p) { return false; }') + '\n' +
        sh.fragmentShader.replace(/void\s+main\s*\(\s*\)\s*\{/, '$&\n  if (inCraterHole(vCapWorld)) discard;');
    }
  };
  return { material: m, uniforms };
}

const supported = m => !!m && !m.isShaderMaterial && !m.isRawShaderMaterial &&
  !!(m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshBasicMaterial);

export function isOwnedBatch(o) {
  if (!(o.isMesh || o.isInstancedMesh) || o.userData.disasterGhost || o.isSkinnedMesh || o.isBatchedMesh) return false;
  const a = o.geometry?.attributes;
  if (!a?.position || !(a.aMeta || a.aDamageId)) return false;
  if (Object.keys(o.geometry.morphAttributes || {}).length) return false;
  const mats = Array.isArray(o.material) ? o.material : [o.material];
  return mats.every(supported);
}

// Parked or evicted batches have no GPU buffers; culling the wrapper with the
// source's own sphere keeps three from re-uploading arrays the store dropped.
export function wrap(source, pad) {
  const src = source.geometry, g = new BufferGeometry();
  for (const name in src.attributes) g.setAttribute(name, src.attributes[name]);
  if (src.index) g.setIndex(src.index);
  for (const grp of src.groups) g.addGroup(grp.start, grp.count, grp.materialIndex);
  g.setDrawRange(src.drawRange.start, src.drawRange.count);
  const sphere = new Sphere();
  Object.defineProperty(g, 'boundingSphere', {
    configurable: true,
    get() {
      const s = source.geometry.boundingSphere;
      if (!s || !(s.radius > 0) || s.center.y < -1e8) return s;
      return sphere.set(s.center, s.radius + pad);
    },
    set() {},
  });
  g.userData.noCold = true;
  return g;
}

// Release three's bookkeeping for the wrapper without deleting the buffers it
// borrowed from the live batch.
export function unwrap(g) {
  g.attributes = {};
  g.index = null;
  g.dispose();
}

// Which batches actually hold which owners. Probe one point per vertex,
// not a pseudo-triangle: a shared indexed mesh does not have consecutive
// gl_VertexIDs within each face. Either topology hits the owner's pixel in
// one column per batch. Read the result back asynchronously. A
// batch the size of a 1 km cell then costs nothing unless it holds the owner.
export const PROBE_ROWS = 16;
const PROBE_VERT = `
attribute vec4 aMeta;
attribute vec3 aDamageId;
uniform float uFid[${PROBE_ROWS}];
uniform int uCount;
void main() {
  float owner = aMeta == vec4(0.0, 0.0, 0.0, 1.0) ? dot(aDamageId, vec3(1.0, 256.0, 65536.0)) : aMeta.x + 1.0;
  int slot = -1;
  for (int i = 0; i < ${PROBE_ROWS}; i++) {
    if (i >= uCount) break;
    if (abs(uFid[i] - owner) < 0.5) { slot = i; break; }
  }
  if (slot < 0) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
  gl_PointSize = 1.0;
  gl_Position = vec4(0.0, -1.0 + 2.0 * (float(slot) + 0.5) / float(${PROBE_ROWS}), 0.0, 1.0);
}`;
const PROBE_FRAG = 'out vec4 probeColor; void main() { probeColor = vec4(1.0); }';

const resident = o => {
  const s = o.geometry?.boundingSphere;
  return !!s && s.radius > 0 && s.center.y > -1e8;
};

function inScene(o, scene, visible = false) {
  for (; o; o = o.parent) {
    if (visible && !o.visible) return false;
    if (o === scene) return true;
  }
  return false;
}

export function createGhostFalls(ctx) {
  let candidates = null, scope, table = null;
  // Rows of the shared table: a section keeps its row while any pass draws it.
  const freeRows = [];
  let nextRow = 0;
  const live = new Set(), bindings = new Map();
  // The GPU probe is opportunistic. A delayed result from an old mesh
  // generation must not prune bindings that were made after a rescan.
  let generation = 0, syncPending = false;
  function takeRow() { return freeRows.length ? freeRows.pop() : nextRow < ROWS ? nextRow++ : -1; }
  const ghosts = new Map();
  // source batch -> Set of fids it holds; absent means not probed yet.
  const holds = new Map();
  let probeKit = null, probing = 0, subdivActive = 0, subdivVerts = 0;
  const maxSubdiv = ctx.CFG?.mobileLite ? 20 : 64;
  const maxSubdivVerts = ctx.CFG?.mobileLite ? 60000 : 280000;
  const sphere = new Sphere();

  function overlaps(o, entity) {
    const s = o.geometry.boundingSphere;
    if (!s) return true;
    if (s.center.y < -1e8) return false;
    sphere.copy(s).applyMatrix4(o.matrixWorld);
    const cx = Math.max(entity.x0, Math.min(sphere.center.x, entity.x1));
    const cz = Math.max(entity.z0, Math.min(sphere.center.z, entity.z1));
    return Math.hypot(cx - sphere.center.x, cz - sphere.center.z) <= sphere.radius;
  }

  function ghostFor(source, key, fid) {
    let byMode = ghosts.get(source);
    if (!byMode) ghosts.set(source, byMode = { fall: [], cap: [] });
    const list = byMode[key];
    // The vertex pass selects a single transform per owner. Concurrent
    // sections of one tower must each get their own pass: selecting by
    // vertex height would tear triangles that span a fracture plane.
    let g = list.find(g => g.bodies.length < SLOTS && !g.bodies.some(b => b.fid === fid));
    if (g) return g;
    scope ??= ctx.resources.createScope('disaster-ghost-fall');
    const srcMats = Array.isArray(source.material) ? source.material : [source.material];
    if (!table) { table = fallTable(); scope.trackTexture(table.texture); }
    const made = srcMats.map(m => ghostMaterial(m, key, craterUniforms(ctx), table));
    for (const { material } of made) scope.trackMaterial(material);
    const geometry = wrap(source, key === 'cap' ? 2 : 680);
    const material = Array.isArray(source.material) ? made.map(x => x.material) : made[0].material;
    const mesh = source.isInstancedMesh
      ? new InstancedMesh(geometry, material, source.count)
      : new Mesh(geometry, material);
    if (source.isInstancedMesh) mesh.instanceMatrix = source.instanceMatrix;
    mesh.name = `disaster-ghost-${key}`;
    mesh.matrixAutoUpdate = false;
    mesh.castShadow = mesh.receiveShadow = key === 'fall';
    if (mesh.castShadow) {
      // Filter by owner in the shadow pass too. A plain depth material would
      // project every untouched tower in the shared source batch.
      const depth = mesh.customDepthMaterial = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
      depth.customProgramCacheKey = () => 'disaster-ghost-depth';
      depth.onBeforeCompile = sh => {
        Object.assign(sh.uniforms, made[0].uniforms, craterUniforms(ctx));
        sh.vertexShader = '#define HAS_VOID_SINK\nattribute vec4 aMeta; attribute vec3 aDamageId;\n' + VERT_HEAD + VOID_SINK_VERT_GLSL +
          sh.vertexShader.replace('#include <project_vertex>', VERT_BODY);
        const edge = addEdgeFragment(sh.fragmentShader);
        sh.fragmentShader = '#define HAS_VOID_SINK\n' + FRAG_HEAD + VOID_SINK_FRAG_GLSL +
          sh.fragmentShader.replace(/void\s+main\s*\(\s*\)\s*\{/, edge + '\n$&' + FALL_FRAG);
      };
    }
    mesh.layers.mask = source.layers.mask;
    mesh.renderOrder = source.renderOrder;
    mesh.userData.dyn = mesh.userData.noCold = mesh.userData.noSplit = mesh.userData.disasterGhost = true;
    ctx.scene.add(mesh);
    g = { source, sourceGeometry: source.geometry, mesh, made, geometry, bodies: [], mode: key };
    if (mesh.castShadow) ctx.shadowRegistry?.trackDynamic?.(mesh, { trackCleanup(fn) { g.untrack = fn; } });
    list.push(g);
    write(g);
    return g;
  }

  function scan() {
    // One traversal per strike burst, never per frame; reset() clears it.
    if (candidates) return;
    candidates = [];
    ctx.scene.traverse(o => { if (isOwnedBatch(o)) candidates.push(o); });
  }

  // Start the presence test for the bespoke owners a strike can reach.
  function probe(entities) {
    const renderer = ctx.renderer;
    if (!renderer?.readRenderTargetPixelsAsync || !ctx.scene || !entities.length) return false;
    scan();
    for (let k = 0; k < entities.length; k += PROBE_ROWS) {
      const chunk = entities.slice(k, k + PROBE_ROWS).filter(e => Number.isInteger(e.fid) && e.fid >= 0);
      const columns = candidates.filter(o => {
        if (!o.parent || o.isInstancedMesh || !resident(o) || !chunk.some(e => overlaps(o, e))) return false;
        const set = holds.get(o);
        return !set || chunk.some(e => !set.has(e.fid) && !set.has(-1 - e.fid));
      });
      if (!chunk.length || !columns.length) continue;
      run(renderer, chunk, columns.slice(0, 4096));
    }
    return true;
  }

  function run(renderer, chunk, columns) {
    if (!probeKit) {
      const material = new ShaderMaterial({
        glslVersion: '300 es', vertexShader: PROBE_VERT, fragmentShader: PROBE_FRAG,
        uniforms: { uFid: { value: new Float32Array(PROBE_ROWS) }, uCount: { value: 0 } },
        depthTest: false, depthWrite: false, side: DoubleSide,
      });
      probeKit = { material, scene: new Scene(), camera: new OrthographicCamera() };
    }
    const { material, scene, camera } = probeKit;
    const fids = material.uniforms.uFid.value;
    fids.fill(-1);
    chunk.forEach((e, i) => { fids[i] = e.fid + 1; });
    material.uniforms.uCount.value = chunk.length;
    const target = new WebGLRenderTarget(columns.length, PROBE_ROWS, { depthBuffer: false });
    const prior = renderer.getRenderTarget(), autoClear = renderer.autoClear;
    const clearColor = renderer.getClearColor?.(new Color()), clearAlpha = renderer.getClearAlpha?.();
    renderer.setRenderTarget(target);
    renderer.setClearColor?.(0x000000, 0);
    renderer.clear(true, false, false);
    renderer.autoClear = false;
    probing++;
    try {
      columns.forEach((source, i) => {
        // Residency was checked above in this same task; the store only
        // evicts inside its frame update, so the buffers are still live.
        const g = wrap(source, 0);
        const mesh = new Points(g, material);
        mesh.frustumCulled = false;
        scene.add(mesh);
        target.viewport.set(i, 0, 1, PROBE_ROWS);
        renderer.setRenderTarget(target);
        renderer.render(scene, camera);
        scene.remove(mesh);
        unwrap(g);
      });
    } finally {
      renderer.autoClear = autoClear;
      if (clearColor) renderer.setClearColor(clearColor, clearAlpha);
      renderer.setRenderTarget(prior);
    }
    const pixels = new Uint8Array(columns.length * PROBE_ROWS * 4);
    const gen = generation, geometries = columns.map(o => o.geometry);
    renderer.readRenderTargetPixelsAsync(target, 0, 0, columns.length, PROBE_ROWS, pixels).then(() => {
      if (gen !== generation) return;
      columns.forEach((source, i) => {
        if (source.geometry !== geometries[i] || !inScene(source, ctx.scene)) return;
        let set = holds.get(source);
        if (!set) holds.set(source, set = new Set());
        chunk.forEach((e, row) => {
          if (pixels[(row * columns.length + i) * 4]) set.add(e.fid); else set.add(-1 - e.fid);
        });
      });
      prune();
    }).catch(() => {}).finally(() => { target.dispose(); probing--; });
  }

  // fid known absent from this batch: stored as -1 - fid.
  const absent = (o, fid) => holds.get(o)?.has(-1 - fid) === true;

  function prune() {
    for (const [source, byMode] of [...ghosts]) {
      for (const g of [...byMode.fall, ...byMode.cap]) {
        const keep = g.bodies.filter(b => !absent(source, b.fid));
        if (keep.length === g.bodies.length) continue;
        for (const b of g.bodies) {
          if (keep.includes(b)) continue;
          const list = b[g.mode === 'cap' ? 'caps' : 'ghosts'];
          const i = list ? list.indexOf(g) : -1;
          if (i >= 0) list.splice(i, 1);
        }
        g.bodies = keep;
        if (!keep.length) release(g); else write(g);
      }
    }
  }

  function refresh(g) {
    const s = g.source;
    const visible = g.bodies.length > 0 && resident(s) && inScene(s, ctx.scene, true);
    const changed = g.mesh.visible !== visible;
    g.mesh.visible = visible;
    if (!visible) return changed;
    g.mesh.layers.mask = s.layers.mask;
    g.mesh.matrix.copy(s.matrixWorld);
    g.mesh.matrixWorld.copy(s.matrixWorld);
    if (s.isInstancedMesh) g.mesh.count = s.count;
    return changed;
  }

  function unbind(g, body) {
    const i = g.bodies.indexOf(body);
    if (i < 0) return;
    g.bodies.splice(i, 1);
    if (!g.bodies.length) release(g); else write(g);
  }

  function createSubdivMesh(source, body, subGeo) {
    scope ??= ctx.resources.createScope('disaster-ghost-fall');
    if (!table) { table = fallTable(); scope.trackTexture(table.texture); }
    const srcMats = Array.isArray(source.material) ? source.material : [source.material];
    const made = srcMats.map(m => ghostMaterial(m, 'fall', craterUniforms(ctx), table));
    for (const { uniforms: u } of made) {
      u.uFallCount.value = 1;
      u.uFallKeys.value.fill(1e9);
      u.uFallKeys.value[0] = body.fid + 1;
      u.uFallRows.value[0] = body.row;
    }
    const material = Array.isArray(source.material) ? made.map(x => x.material) : made[0].material;
    const mesh = new Mesh(subGeo, material);
    mesh.name = 'disaster-ghost-ffd';
    mesh.matrixAutoUpdate = false;
    mesh.matrix.copy(source.matrixWorld);
    mesh.matrixWorld.copy(source.matrixWorld);
    mesh.layers.mask = source.layers.mask;
    mesh.renderOrder = source.renderOrder;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    const depth = mesh.customDepthMaterial = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
    depth.customProgramCacheKey = () => 'disaster-ghost-depth';
    depth.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, made[0].uniforms, craterUniforms(ctx));
      sh.vertexShader = '#define HAS_VOID_SINK\nattribute vec4 aMeta; attribute vec3 aDamageId;\n' + VERT_HEAD + VOID_SINK_VERT_GLSL +
        sh.vertexShader.replace('#include <project_vertex>', VERT_BODY);
      const edge = addEdgeFragment(sh.fragmentShader);
      sh.fragmentShader = '#define HAS_VOID_SINK\n' + FRAG_HEAD + VOID_SINK_FRAG_GLSL +
        sh.fragmentShader.replace(/void\s+main\s*\(\s*\)\s*\{/, edge + '\n$&' + FALL_FRAG);
    };
    mesh.userData.dyn = mesh.userData.noCold = mesh.userData.noSplit = mesh.userData.disasterGhost = true;
    ctx.scene.add(mesh);
    const entry = { source, sourceGeometry: source.geometry, mesh, geo: subGeo, made, verts: subGeo.attributes.position?.count || 0 };
    ctx.shadowRegistry?.trackDynamic?.(mesh, { trackCleanup(fn) { entry.untrack = fn; } });
    subdivActive++;
    subdivVerts += entry.verts;
    return entry;
  }

  function freeSubEntry(s) {
    s.untrack?.();
    s.mesh.customDepthMaterial?.dispose();
    s.mesh.removeFromParent();
    for (const { material } of s.made) material.dispose();
    s.geo.dispose();
    subdivActive = Math.max(0, subdivActive - 1);
    subdivVerts = Math.max(0, subdivVerts - (s.verts || 0));
  }

  function freeSubdivMeshes(body) {
    if (!body.subMeshes?.length) return;
    for (const s of body.subMeshes) freeSubEntry(s);
    body.subMeshes.length = 0;
  }

  function refreshSubEntry(s) {
    const src = s.source;
    const visible = resident(src) && inScene(src, ctx.scene, true);
    const changed = s.mesh.visible !== visible;
    s.mesh.visible = visible;
    if (!visible) return changed;
    s.mesh.layers.mask = src.layers.mask;
    s.mesh.matrix.copy(src.matrixWorld);
    s.mesh.matrixWorld.copy(src.matrixWorld);
    return changed;
  }

  function bind(body, entity, key) {
    const list = body[key === 'cap' ? 'caps' : 'ghosts'] ?? [];
    const have = new Set(list.map(g => g.source));
    if (body.subMeshes) for (const s of body.subMeshes) have.add(s.source);
    const maxEdge = Math.max(3.8, Math.min(9.0, Math.max(body.L || 12, body.w || 10) / 5));
    for (const o of candidates) {
      if (have.has(o) || !inScene(o, ctx.scene) || !overlaps(o, entity) || absent(o, entity.fid)) continue;
      // One-shot localized edge subdivision for sparse FFD-advected buildings (0 per-frame copies; skips CPU-evicted buffers!)
      if (key === 'fall' && body.ffd && !o.isInstancedMesh && subdivActive < maxSubdiv && subdivVerts < maxSubdivVerts) {
        const posA = o.geometry?.attributes?.position;
        const hasPosCpu = !!(posA && (posA.isInterleavedBufferAttribute ? posA.data?.array?.length > 0 : posA.array?.length > 0));
        if (hasPosCpu) {
          const subGeo = buildSubdividedOwnerGeometry(o.geometry, body.fid, maxEdge, 1600);
          if (subGeo) {
            (body.subMeshes ??= []).push(createSubdivMesh(o, body, subGeo));
            continue;
          }
        }
      }
      const g = ghostFor(o, key, body.fid);
      g.bodies.push(body);
      list.push(g);
      write(g);
    }
    body[key === 'cap' ? 'caps' : 'ghosts'] = list;
    return list;
  }

  // Called from the frame loop *after* LOD visibility / streaming. The
  // same body row follows the new batch without replaying the simulation.
  function syncBindings(worldChanged = false) {
    if (!live.size) return false;
    let changed = false;
    for (const [source, modes] of [...ghosts]) {
      for (const g of [...modes.fall, ...modes.cap]) {
        if (inScene(source, ctx.scene) && g.sourceGeometry === source.geometry) {
          changed = refresh(g) || changed;
          continue;
        }
        worldChanged = changed = true;
        holds.delete(source);
        for (const b of g.bodies) {
          const list = b[g.mode === 'cap' ? 'caps' : 'ghosts'];
          const i = list?.indexOf(g) ?? -1;
          if (i >= 0) list.splice(i, 1);
        }
        release(g);
      }
    }
    for (const b of live) {
      if (!b.subMeshes?.length) continue;
      for (let i = b.subMeshes.length - 1; i >= 0; i--) {
        const s = b.subMeshes[i];
        if (inScene(s.source, ctx.scene) && s.sourceGeometry === s.source.geometry) {
          changed = refreshSubEntry(s) || changed;
          continue;
        }
        worldChanged = changed = true;
        holds.delete(s.source);
        freeSubEntry(s);
        b.subMeshes.splice(i, 1);
      }
    }
    if (!worldChanged && !syncPending && !changed) return false;
    if (worldChanged || changed) {
      candidates = null;
      ++generation;
    }
    scan();
    syncPending = false;
    for (const [b, modes] of bindings) {
      for (const [key, entity] of modes) {
        const n = b[key === 'cap' ? 'caps' : 'ghosts']?.length ?? 0;
        if (bind(b, entity, key).length !== n) changed = true;
      }
    }
    return changed;
  }

  // Returns true when at least one batch now draws this owner.
  function attach(body, entity, mode = 'fall') {
    if (!Number.isInteger(entity?.fid) || entity.fid < 0 || !ctx.scene) return false;
    scan();
    const key = mode === 'cap' ? 'cap' : 'fall';
    body.fid = entity.fid;
    body.pose ??= new Matrix4();
    if (!(body.row >= 0)) {
      body.row = takeRow();
      if (body.row < 0) { body.row = undefined; return false; }
    }
    const list = bind(body, entity, key);
    if (!list.length && !(key === 'fall' && body.subMeshes?.length)) {
      body[key === 'cap' ? 'caps' : 'ghosts'] = null;
      if (!live.has(body)) { freeRows.push(body.row); body.row = undefined; }
      return false;
    }
    let modes = bindings.get(body);
    if (!modes) bindings.set(body, modes = new Map());
    modes.set(key, entity);
    live.add(body);
    ctx.syncDisasterGhostSources = syncBindings;
    pack(body);
    if (table) table.texture.needsUpdate = true;
    return true;
  }

  // Per pass: owner keys sorted for the binary search, each with its row.
  function write(g) {
    g.bodies.sort((a, b) => a.fid - b.fid);
    const n = g.bodies.length;
    for (const { uniforms: u } of g.made) {
      u.uFallCount.value = n;
      const keys = u.uFallKeys.value, rows = u.uFallRows.value;
      for (let i = 0; i < n; i++) { keys[i] = g.bodies[i].fid + 1; rows[i] = g.bodies[i].row; }
      keys.fill(1e9, n);
    }
    refresh(g);
  }

  function pack(b) {
    if (!table || !(b.row >= 0)) return;
    const o = b.row * TEXELS * 4, d = table.data;
    d.set(b.pose.elements, o);
    const lo = packEdge(b.edgeLower, b.cut), hi = packEdge(b.edgeUpper, b.top);
    d[o + 16] = lo ? quantizeCut(b.cut) : b.cut;
    d[o + 17] = b.floor ?? -1e6; d[o + 18] = b.crumble ?? 0; d[o + 19] = b.pitch ?? 3.5;
    d[o + 20] = hi ? quantizeCut(b.top) : b.top ?? 1e6;
    d[o + 21] = (b.dx ?? 0) * (b.spread ?? 1); d[o + 22] = (b.dz ?? 0) * (b.spread ?? 1);
    d[o + 23] = lo + hi * 512;
    const ffd = b.ffd;
    if (ffd && ffd.blend > 0.001) {
      d[o + 24] = ffd.origin[0]; d[o + 25] = ffd.origin[1]; d[o + 26] = ffd.origin[2]; d[o + 27] = ffd.invSpan;
      d[o + 28] = ffd.axis[0]; d[o + 29] = ffd.axis[1]; d[o + 30] = ffd.axis[2]; d[o + 31] = ffd.blend;
      for (let k = 0; k < 4; k++) {
        const p = ffd.pts[k], pk = o + 32 + k * 4;
        d[pk] = p.x; d[pk + 1] = p.y; d[pk + 2] = p.z; d[pk + 3] = p.scale;
      }
    } else {
      d[o + 27] = 0; d[o + 31] = 0;
    }
  }

  // Poses change every frame: one small table upload, not a uniform write
  // per pass. Pass membership changes only on attach/detach.
  function update() {
    for (const b of live) {
      pack(b);
      if (b.subMeshes?.length) {
        for (const s of b.subMeshes) refreshSubEntry(s);
      }
    }
    if (table && live.size) table.texture.needsUpdate = true;
    // Membership and visibility are resolved together after the streamers.
    // Headless simulation and isolated views can still request an explicit rescan.
    if (syncPending) syncBindings();
  }

  function release(g) {
    g.untrack?.();
    g.mesh.customDepthMaterial?.dispose();
    g.mesh.removeFromParent();
    for (const { material } of g.made) material.dispose();
    unwrap(g.geometry);
    const byMode = ghosts.get(g.source);
    const list = byMode[g.mode];
    list.splice(list.indexOf(g), 1);
    if (!byMode.fall.length && !byMode.cap.length) ghosts.delete(g.source);
  }

  function detach(body, mode = 'fall') {
    const key = mode === 'cap' ? 'caps' : 'ghosts';
    for (const g of body[key] || []) unbind(g, body);
    body[key] = null;
    if (mode !== 'cap') freeSubdivMeshes(body);
    const modes = bindings.get(body);
    modes?.delete(mode === 'cap' ? 'cap' : 'fall');
    if (!modes?.size) bindings.delete(body);
    if (body.row >= 0 && !body.ghosts && !body.caps) { freeRows.push(body.row); body.row = undefined; live.delete(body); }
  }

  function reset() {
    for (const byMode of [...ghosts.values()]) for (const g of [...byMode.fall, ...byMode.cap]) release(g);
    ghosts.clear();
    for (const b of live) { freeSubdivMeshes(b); b.row = undefined; b.ghosts = b.caps = null; }
    subdivActive = 0;
    subdivVerts = 0;
    live.clear(); bindings.clear();
    if (ctx.syncDisasterGhostSources === syncBindings) ctx.syncDisasterGhostSources = undefined;
    ++generation; syncPending = false;
    freeRows.length = 0;
    nextRow = 0;
    scope?.dispose();
    scope = null;
    table = null;
    candidates = null;
    holds.clear();
  }

  function stats() {
    let fall = 0, cap = 0, vertices = 0;
    for (const byMode of ghosts.values()) {
      for (const g of byMode.fall) { fall++; vertices += g.source.geometry.attributes.position?.count || 0; }
      for (const g of byMode.cap) { cap++; vertices += g.source.geometry.attributes.position?.count || 0; }
    }
    let subVerts = 0;
    for (const b of live) if (b.subMeshes) for (const s of b.subMeshes) subVerts += s.geo.attributes.position?.count || 0;
    return { ghostBatches: fall, capBatches: cap, ghostVertices: vertices + subVerts };
  }
  // New strikes may land on batches streamed in since the last scan.
  const rescan = () => { candidates = null; holds.clear(); ++generation; syncPending = true; };
  const hasCandidates = () => !!candidates;
  const packOne = b => { pack(b); if (table && b?.row >= 0) table.texture.needsUpdate = true; };
  return { attach, update, pack: packOne, detach, reset, rescan, hasCandidates, probe, stats, syncBindings, probing: () => probing };
}
