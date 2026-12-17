import * as THREE from 'three';
import {
  craterUniforms, craterEdgeJS, CRATER_EDGE_GLSL, CRATER_HOLE_GLSL, CRATER_COLUMN_TOP, CRATER_CUT_EDGE,
  MAX_CRATERS, MAX_SCORCH, RIFT_MAX, QUAKE_GLSL, VOID_SINK_VERT_GLSL, VOID_SINK_FRAG_GLSL,
} from './crater-shader.js';
import { breachPoints, setDryBasins } from './fountain-basins.js';
import { clipLine, createRiftMesh, packRifts } from './quake-rift.js';
import { PROFILES } from './meteor.js';
import { rng } from './random.js';

// World-aligned metre lattice. One owner per quad, even when bowls intersect.
const SIDE = 40, ROW = SIDE + 1, COUNT = ROW * ROW;
// Above this many tiles a crater mesh is built across frames.
const DEFER_TILES = 36;
// 1 - .047 - .033 is the smallest possible ragged-edge multiplier.
// A tile outside this conservative circle can only hold ejecta, never a cut.
const MIN_EDGE_FACTOR = .92;
const cutReach = (radius, pad = 0) => (radius * CRATER_CUT_EDGE + pad) / MIN_EDGE_FACTOR;
function meetsCut(i, j, c) {
  const dx = Math.max(0, Math.abs((i + .5) * SIDE - c.x) - SIDE / 2);
  const dz = Math.max(0, Math.abs((j + .5) * SIDE - c.z) - SIDE / 2);
  return dx * dx + dz * dz <= cutReach(c.radius) ** 2;
}
const tileKey = (i, j) => i * 65536 + j;
const cell = x => Math.floor(x / SIDE);
const clamp = x => Math.max(0, Math.min(1, x));
const smooth = x => (x = clamp(x), x * x * (3 - 2 * x));

function soilMaterial(ctx, clock) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .97 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, ctx.U, craterUniforms(ctx));
    sh.uniforms.uSoilTime = clock;
    sh.vertexShader = QUAKE_GLSL + VOID_SINK_VERT_GLSL +
      'attribute vec4 aCrust; varying vec4 vCrust; varying vec3 vRock; varying vec3 vSoilWorld;\n' +
      sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vRock = position;
      vCrust = aCrust;
      vec3 _sDisp = heaveOffset(position, position.y);
      if (uQk.w > 0.0) _sDisp += quakeOffset(position);
      transformed += _sDisp;
      vSoilWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    sh.fragmentShader = VOID_SINK_FRAG_GLSL + CRATER_EDGE_GLSL +
      `uniform float uSoilTime; uniform int uCraterCount; uniform vec4 uCraterCuts[${MAX_CRATERS}]; uniform vec4 uCraterShape[${MAX_CRATERS}]; varying vec4 vCrust; varying vec3 vRock; varying vec3 vSoilWorld;\n` +
      sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      if (inVoidDome(vSoilWorld) || outOfSlab(vSoilWorld)) discard;
      float strata = vRock.y * 3.8 + 0.5*sin(vRock.x*0.65) + 0.9*cos(vRock.z*0.54);
      vec3 grit = fract(floor(vRock*7.0) * vec3(.1031,.1030,.0973));
      grit += dot(grit, grit.yzx+33.33);
      float grain = fract((grit.x+grit.y)*grit.z);
      float detail = 1.0-smoothstep(0.1,0.7,length(fwidth(vRock)));
      if (vCrust.x < 0.35 + grain*0.2) discard;
      if (vCrust.x > 2.15 && uCraterCount > 0) {
        float soilEdge = 2.0;
        for (int ci = 0; ci < uCraterCount; ci++) {
          vec4 cut = uCraterCuts[ci];
          vec2 d = (vRock.xz - cut.xy) * cut.z;
          if (dot(d, d) > 2.89) continue;
          soilEdge = min(soilEdge, craterEdgeAt(d, cut.w, uCraterShape[ci]));
        }
        if (soilEdge >= ${(CRATER_CUT_EDGE + 0.012).toFixed(3)}) discard;
      }
      float broad = 0.5 + 0.5 * sin(vRock.x * 0.08 + cos(vRock.z * 0.07)) * cos(vRock.z * 0.09 - sin(vRock.x * 0.06));
      float scorchTex = 0.72 + 0.28 * sin(strata * 0.7 + broad * 4.2) + detail * (grain - 0.5) * 0.52;
      diffuseColor.rgb *= clamp(scorchTex, 0.35, 1.32);
      if (vCrust.y > 0.1) {
        vec2 block = mat2(.85,.53,-.53,.85) * vRock.xz * .62 + .09*sin(vRock.zx*3.8);
        vec2 seam = abs(fract(block)-.5);
        float joint = max(seam.x, seam.y);
        float width = max(.02, fwidth(joint));
        float chip = 1.0 - smoothstep(.45-width,.45+width,joint);
        vec3 bitumen = mix(vec3(.012,.009,.008),vec3(.055,.058,.061),chip);
        diffuseColor.rgb = mix(diffuseColor.rgb, bitumen*(0.7+0.6*grain), smoothstep(.2,.85,vCrust.y));
      }
      // Cooling seams follow the fractured rock strata, including at tile boundaries.
      float age = max(0., uSoilTime - vCrust.z);
      float fault = abs(sin(strata * .57 + 1.4*sin(vRock.z*.39) + .32*sin(vRock.x*1.7)));
      float line = 1. - smoothstep(.025, .085 + min(.2,fwidth(fault)), fault);
      diffuseColor.rgb *= 1. - .62 * line * (0.4 + 0.6 * detail);
      // Dark carbonized slag mottling on intensely scorched crater interiors.
      float charMottle = smoothstep(0.25, 0.85, abs(vCrust.w)) * (0.45 + 0.55 * broad);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.32, 0.29, 0.27), charMottle * 0.65);
      vec3 emberCol = vCrust.w < 0.0 ? vec3(3.1, 0.08, 0.22) : vec3(3.8, .47, .045);
      totalEmissiveRadiance += emberCol * abs(vCrust.w) * exp(-age*.085)
        * (.08 + line * (.28 + .72*detail)) * (.7 + .3*grain);`);
  };
  return m;
}

// Wave parameters are immutable per vertex. The clock also drives the CPU
// contact surface, so a pause or a frame-rate change never advances the water.
// Albedo of the city's lake/canal water (ground.js water4), linear.
export const FLOOD_ALBEDO = [0.012, 0.034, 0.042];
// Beyond this normalised edge the city's own water surface survives the cut.
export const CITY_WATER_EDGE = CRATER_CUT_EDGE;
function waterMaterial(ctx, clock) {
  const m = new THREE.MeshStandardMaterial({ roughness: .1, metalness: 0 });
  m.color.setRGB(...FLOOD_ALBEDO, THREE.LinearSRGBColorSpace);
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, ctx.U, craterUniforms(ctx));
    sh.uniforms.uFloodTime = clock;
    sh.vertexShader = VOID_SINK_VERT_GLSL + `attribute vec4 aSurge;
      uniform float uFloodTime;
      varying vec2 vSurge;
      varying vec3 vFloodW;\n` + sh.vertexShader.replace(
      '#include <begin_vertex>', `#include <begin_vertex>
      float age = max(0.0, uFloodTime-aSurge.z);
      float wave = aSurge.y*exp(-age*0.95)*sin(aSurge.x-age*7.0-1.571);
      transformed.y += wave;
      transformed += heaveOffset(transformed, transformed.y);
      vSurge = vec2(aSurge.w, wave);
      vFloodW = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    sh.fragmentShader = VOID_SINK_FRAG_GLSL + CRATER_EDGE_GLSL + `varying vec2 vSurge;
      varying vec3 vFloodW;
      uniform int uCraterCount;
      uniform vec4 uCraterCuts[${MAX_CRATERS}];
      uniform vec4 uCraterShape[${MAX_CRATERS}];\n` + sh.fragmentShader.replace(
      '#include <color_fragment>', `#include <color_fragment>
      if (vSurge.x < 0.5 || inVoidDome(vFloodW)) discard;
      // Only fill the excavated bowl using the exact multi-shape crater edge.
      float floodEdge = 2.0;
      for (int ci = 0; ci < uCraterCount; ci++) {
        vec4 cut = uCraterCuts[ci];
        vec2 d = (vFloodW.xz - cut.xy) * cut.z;
        float e = craterEdgeAt(d, cut.w, uCraterShape[ci]);
        floodEdge = min(floodEdge, e);
      }
      if (floodEdge >= ${CITY_WATER_EDGE.toFixed(2)}) discard;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8,.87,.83), smoothstep(.16,.78,vSurge.y));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize(cross(dFdx(-vViewPosition), dFdy(-vViewPosition)));`);
  };
  return m;
}

function waterHeight(pos, wave, k, time) {
  const i = k * 4, age = Math.max(0, time - wave[i + 2]);
  return pos[3 * k + 1] + wave[i + 1] * Math.exp(-age * .95) * Math.sin(wave[i] - age * 7 - 1.571);
}

function craterKind(c) {
  return c.footprint ? 1 : c.emergence ? 2 : 0;
}

function radiusAt(c, dx, dz) {
  return craterEdgeJS(dx, dz, c.phase, craterKind(c), c.yaw || 0);
}

// Deterministic lattice value noise in world metres, no sinusoidal banding.
function hash2(i, j, s) {
  let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(s | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x, z, s) {
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j;
  const a = hash2(i, j, s), b = hash2(i + 1, j, s), c = hash2(i, j + 1, s), d = hash2(i + 1, j + 1, s);
  const su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
  return (a + (b - a) * su) * (1 - sv) + (c + (d - c) * su) * sv;
}
export function fbm(x, z, s) {
  return (vnoise(x, z, s) * .55 + vnoise(x * 2.1, z * 2.1, s + 7) * .3 + vnoise(x * 4.3, z * 4.3, s + 13) * .15) * 2 - 1;
}
// Ejecta rays: a handful of narrow angular lobes per crater, seeded.
function rays(c, angle) {
  let best = 0;
  for (let i = 0; i < 9; i++) {
    const a = hash2(i, 17, c.seed) * Math.PI * 2, w = .05 + .09 * hash2(i, 29, c.seed);
    let d = Math.abs(angle - a) % (Math.PI * 2);
    if (d > Math.PI) d = Math.PI * 2 - d;
    best = Math.max(best, Math.exp(-((d / w) ** 2)) * (.5 + .5 * hash2(i, 41, c.seed)));
  }
  return best;
}
export const EJECTA_REACH = 2.0;

// Simple-crater morphology (depth ~ D/6): a breccia-floored bowl whose wall
// steepens toward a raised rim, then an ejecta blanket thinning as (r/R)^-3,
// thrown downrange of the incoming path and streaked by rays. Slumps and
// hummocks come from world-space noise, so neighbouring craters never share them.
// An excavation still wins over any overlapping deposit.
function relief(c, d, noise, dx, dz) {
  if (d >= EJECTA_REACH) return 0;
  const angle = Math.atan2(dz, dx) - c.bearing;
  const wx = c.x + dx * c.radius, wz = c.z + dz * c.radius;
  const n = fbm(wx / Math.max(4, c.radius * .22), wz / Math.max(4, c.radius * .22), c.seed);
  if (c.footprint) {
    // Compressed tri-lobe mechanical foot depression tucked cleanly below uncut paving (zero coplanar lip).
    if (d >= 1.22) return 0;
    const bowl = 1 - clamp((d - 0.56) / 0.48) ** 2.0;
    return -Math.max(0.14 * (1 - smooth((d - 1.04) / 0.16)), c.depth * bowl * (0.94 + 0.06 * n));
  }
  if (c.scorch) {
    if (d >= 1.18) return 0;
    return -c.depth * (1 - clamp(d / 1.02) ** 1.8) * (0.85 + 0.15 * n);
  }
  if (c.emergence) {
    // Irregular subterranean upheaval breach: fractured buckled slab rim + settled stepped pit
    if (d >= 1.65) return 0;
    const pit = 1 - clamp(d / 0.94) ** 1.9;
    const buckle = Math.exp(-(((d - 1.08) / 0.18) ** 2)) * (0.34 + 0.14 * n);
    const outerSlab = smooth((d - 0.95) / 0.18) * (1 - smooth((d - 1.25) / 0.40)) * 0.12 * (0.7 + 0.5 * n);
    return c.depth * (-pit + buckle + outerSlab + 0.05 * n * smooth(d * 3));
  }
  if (c.implosion) {
    // Gravitational implosion sinkhole: terraced inward subsidence with spiral
    // scour grooves and ZERO raised outward ejecta lip or meteor rays.
    if (d >= 1.24) return 0;
    const rClamped = clamp(d / 1.02);
    const bowl = (1 - rClamped ** 1.75) * 0.92 + 0.08 * (1 - smooth((d - 0.92) / 0.24));
    const theta = Math.atan2(dz, dx);
    const spiral = Math.sin(4.0 * theta + 8.5 * Math.log(d + 0.12) + c.phase);
    const stepShelf = Math.abs(Math.sin(rClamped * Math.PI * 3.0)) * smooth((d - 0.32) / 0.52) * (1 - smooth((d - 0.92) / 0.24));
    const outerFade = 1 - smooth((d - 0.88) / 0.34);
    const centerPin = smooth(d * 4.5);
    const reliefY = -c.depth * bowl + c.depth * (0.042 * spiral * centerPin * outerFade - 0.08 * stepShelf + 0.025 * (n + 0.2 * noise) * centerPin * outerFade);
    return Math.min(0, reliefY);
  }
  if (c.nuclear) {
    // A deep excavated bowl: flat-bottomed, walls steepening to a raised
    // ejecta lip, then a fused blanket. No entry bearing or meteor rays.
    // Keep the centre and outer seam exact.
    const bowl = 1 - clamp(d / .96) ** 2.4;
    const lip = Math.exp(-(((d - 1.0) / .11) ** 2));
    const blanket = smooth((d - .9) / .12) * (1 - smooth((d - 1.04) / .34));
    const ash = 1 - smooth((d - 1.08) / .36);
    return c.depth * ash * (-bowl + .15 * lip + .04 * blanket + .03 * (n + .2 * noise) * smooth(d * 4));
  }
  const downrange = .86 + .26 * Math.cos(angle) + .08 * n;
  const rim = c.depth * .22 * downrange;
  if (d >= 1) {
    const ray = rays(c, Math.atan2(dz, dx));
    const fade = 1 - smooth((d - 1.45) / (EJECTA_REACH - 1.45));
    const decay = d ** -(3 - .8 * ray);
    return rim * decay * (.62 + .38 * n + .9 * ray) * fade + .05 * noise * fade * Math.min(1, rim);
  }
  const inner = clamp((d - .28) / .72);
  const bowl = -c.depth * (1 - inner ** 1.6);
  const wall = smooth((d - .3) / .25) * (1 - smooth((d - .9) / .1));
  // Slumped blocks on the wall and a hummocky breccia lens on the floor,
  // both zero at the centre so the stated depth stays exact.
  const slump = wall * c.depth * .07 * n;
  const lens = (1 - smooth((d - .2) / .2)) * c.depth * .035 * fbm(wx * .31, wz * .31, c.seed + 3) * Math.min(1, d * 6);
  return bowl + rim * smooth((d - .66) / .34) + slump + lens + .04 * noise * Math.min(1, d * 3);
}

// Jakarta alluvium: dark topsoil over grey-brown clay and silt, a scorched
// breccia floor, and pale pulverised fill (concrete, sand, ash) as ejecta.
const SOIL = {
  floor: [.038, .032, .028], top: [.14, .10, .072], clay: [.25, .22, .18], silt: [.32, .29, .24],
  ejecta: [.36, .33, .29], bitumen: [.04, .038, .036],
  // Nuclear: carbonized black obsidian-trinitite glass floor, dark scorched
  // vitrified basaltic walls, and soot-blackened pulverized lip.
  glass: [.016, .018, .015], vitrified: [.046, .039, .034], lip: [.105, .092, .080],
  nukeEjecta: [.17, .15, .13],
  // Gravitational implosion sinkhole: dark abyssal floor, sheared concrete/clay foundation walls, asphalt edge.
  voidFloor: [.018, .014, .019], shearWall: [.19, .18, .17],
};
function soilColor(out, n, edge, y, grain, bitumen, c) {
  let col;
  if (bitumen) col = SOIL.bitumen;
  else if (c.scorch) col = edge < .62 ? mix3(SOIL.glass, SOIL.vitrified, smooth((edge - .25) / .37))
    : mix3(SOIL.vitrified, SOIL.bitumen, smooth((edge - .62) / .5));
  else if (c.footprint) col = edge < .82 ? mix3(SOIL.bitumen, SOIL.shearWall, smooth((edge - .35) / .47))
    : mix3(SOIL.shearWall, SOIL.top, clamp((edge - .82) * 3.5));
  else if (c.emergence) col = edge < .52 ? mix3(SOIL.floor, SOIL.clay, smooth((edge - .22) / .30))
    : edge < 1.08 ? mix3(SOIL.shearWall, SOIL.bitumen, smooth((edge - .65) / .43))
    : mix3(SOIL.ejecta, SOIL.top, clamp((edge - 1.08) * 1.8));
  else if (c.implosion) col = edge < .42 ? mix3(SOIL.voidFloor, SOIL.shearWall, smooth((edge - .18) / .24))
    : edge < .96 ? mix3(SOIL.shearWall, SOIL.clay, smooth((edge - .55) / .41))
    : mix3(SOIL.bitumen, SOIL.top, clamp((edge - .96) * 3.5));
  else if (c.nuclear) col = edge < .58 ? mix3(SOIL.glass, SOIL.vitrified, smooth((edge - .26) / .32))
    : edge < 1.04 ? mix3(SOIL.vitrified, SOIL.lip, smooth((edge - .66) / .38))
    : mix3(SOIL.lip, SOIL.nukeEjecta, smooth((edge - 1.04) / .38));
  else if (edge < .3) col = SOIL.floor;
  else if (edge < 1) {
    // Wall strata by depth below the original surface.
    const below = -y;
    col = below < 1.2 ? SOIL.top : (Math.floor(below / 2.6 + grain * .3) & 1) ? SOIL.clay : SOIL.silt;
    if (edge < .45) col = mix3(SOIL.floor, col, (edge - .3) / .15);
  } else col = mix3(SOIL.ejecta, SOIL.top, clamp((edge - 1) * 1.4) * .35);
  const k = .86 + .2 * grain;
  out[n] = col[0] * k; out[n + 1] = col[1] * k; out[n + 2] = col[2] * k;
}
const mix3 = (a, b, t) => (t = clamp(t), [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);

function mesh(scope, root, material, xyz, index, attr, array, size, crust, normals) {
  const g = scope.trackGeometry(new THREE.BufferGeometry());
  g.setAttribute('position', new THREE.BufferAttribute(xyz, 3));
  g.setAttribute(attr, new THREE.BufferAttribute(array, size));
  if (crust) g.setAttribute('aCrust', new THREE.BufferAttribute(crust, 4));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  if (normals) g.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  else g.computeVertexNormals();
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, material);
  m.name = 'disaster-terrain-tile';
  m.userData.dyn = m.userData.noCold = m.userData.noSplit = true;
  m.userData.noShadowCaster = true;
  m.receiveShadow = true;
  m.matrixAutoUpdate = false;
  root.add(m);
}

export function createTerrain(ctx, sim) {
  const engine = ctx.terrain, craters = sim.ledger.craters, queue = [], queued = new Map();
  const [west, north, east, south] = engine.slab;
  const uniforms = craterUniforms(ctx);
  const scope = ctx.resources.createScope('disaster:terrain');
  const clock = { value: sim.time };
  const soil = scope.trackMaterial(soilMaterial(ctx, clock)), water = scope.trackMaterial(waterMaterial(ctx, clock));
  const root = new THREE.Group();
  root.name = 'disaster:terrain';
  root.userData.dyn = true;
  const tiles = new Map(), polygons = new Map(), dryBasins = new Set();
  const heaves = []; // active subterranean emergence bulge slots (max 2)
  const scorches = []; // surface-conforming lightning scorch marks (max MAX_SCORCH)
  let heaveScope = null;
  let heaveMat = null;
  let heaveSlots = null; // lazy 2-slot polar dome meshes matching uHeave[2]
  const alienRifts = []; // persistent radial emergence fissure segments
  let alienRiftMesh = null;
  let alienRiftScope = null;
  let alienRiftT0 = -Infinity;
  let alienRiftBaseY = 0;
  let alienRiftShadowAt = -1;
  let lastPublishedCount = 0;
  const MAX_FOOTPRINTS = 10;
  let indexed = 0, waterSurfaces;
  let txGen = 0;
  let publishedCraters = [];
  const stagedTiles = new Map();
  let evictPending = 0;

  const HEAVE_RINGS = 28, HEAVE_SEGS = 64;
  function createHeaveMaterial() {
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94, metalness: 0.02 });
    m.customProgramCacheKey = () => 'disaster-terrain-heave';
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, ctx.U, craterUniforms(ctx));
      sh.vertexShader = VOID_SINK_VERT_GLSL +
        'attribute float aBaseY; varying vec3 vHeaveW; varying float vHeaveH;\n' +
        sh.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        {
          float _eps = 1.6;
          float _hL = heaveHeightAt(position.xz + vec2(-_eps, 0.0));
          float _hR = heaveHeightAt(position.xz + vec2(_eps, 0.0));
          float _hD = heaveHeightAt(position.xz + vec2(0.0, -_eps));
          float _hU = heaveHeightAt(position.xz + vec2(0.0, _eps));
          objectNormal = normalize(vec3(_hL - _hR, _eps * 2.0, _hD - _hU));
        }`).replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          float _h = heaveHeightAt(position.xz);
          float _y = aBaseY + _h - 0.44 * (1.0 - smoothstep(0.28, 1.15, _h));
          transformed = vec3(position.x, _y, position.z);
          vHeaveW = (modelMatrix * vec4(transformed, 1.0)).xyz;
          vHeaveH = _h;
        }`);
      sh.fragmentShader = VOID_SINK_FRAG_GLSL + CRATER_HOLE_GLSL +
        'varying vec3 vHeaveW; varying float vHeaveH;\n' +
        sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        if (vHeaveH < 0.14 || inVoidDome(vHeaveW) || outOfSlab(vHeaveW) || inCraterHole(vHeaveW)) discard;
        vec3 _gr = fract(floor(vHeaveW * 6.0) * vec3(.1031, .1030, .0973));
        _gr += dot(_gr, _gr.yzx + 33.33);
        float _gn = fract((_gr.x + _gr.y) * _gr.z);
        float _br = 0.5 + 0.5 * sin(vHeaveW.x * 0.11 + cos(vHeaveW.z * 0.09)) * cos(vHeaveW.z * 0.12 - sin(vHeaveW.x * 0.08));
        float _crk = 1.0 - smoothstep(0.02, 0.09, abs(sin(vHeaveW.x * 0.31 + 1.3 * sin(vHeaveW.z * 0.27)) * cos(vHeaveW.z * 0.29 - 1.1 * sin(vHeaveW.x * 0.23))));
        vec3 _clay = mix(vec3(.048, .042, .038), vec3(.16, .13, .098), smoothstep(0.25, 0.85, _br));
        vec3 _crust = mix(_clay, vec3(.032, .032, .035), smoothstep(0.5, 0.9, 1.0 - _br));
        diffuseColor.rgb = _crust * (0.76 + 0.42 * _gn) * (1.0 - 0.65 * _crk);
        float _glow = _crk * smoothstep(1.2, 6.0, vHeaveH) * (0.45 + 0.55 * _br);
        totalEmissiveRadiance += vec3(2.1, 0.14, 0.24) * _glow;`);
    };
    return m;
  }
  function ensureHeaveSlots() {
    if (heaveSlots || !ctx.scene) return heaveSlots;
    heaveScope = ctx.resources.createScope('disaster:heave');
    heaveMat = heaveScope.trackMaterial(createHeaveMaterial());
    const nVerts = 1 + HEAVE_RINGS * HEAVE_SEGS;
    const idx = [];
    for (let s = 0; s < HEAVE_SEGS; s++) idx.push(0, 1 + ((s + 1) % HEAVE_SEGS), 1 + s);
    for (let r = 0; r < HEAVE_RINGS - 1; r++) {
      const a0 = 1 + r * HEAVE_SEGS, b0 = a0 + HEAVE_SEGS;
      for (let s = 0; s < HEAVE_SEGS; s++) {
        const sn = (s + 1) % HEAVE_SEGS;
        idx.push(a0 + s, a0 + sn, b0 + s, a0 + sn, b0 + sn, b0 + s);
      }
    }
    const idxAttr = new THREE.Uint16BufferAttribute(idx, 1);
    heaveSlots = [];
    for (let slot = 0; slot < 2; slot++) {
      const pos = new Float32Array(nVerts * 3);
      const baseY = new Float32Array(nVerts);
      const g = heaveScope.trackGeometry(new THREE.BufferGeometry());
      const pAttr = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
      const bAttr = new THREE.BufferAttribute(baseY, 1).setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('position', pAttr);
      g.setAttribute('aBaseY', bAttr);
      g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nVerts * 3), 3));
      g.setIndex(idxAttr);
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
      const m = new THREE.Mesh(g, heaveMat);
      m.name = 'disaster-terrain-heave';
      m.userData.dyn = m.userData.noCold = m.userData.noSplit = m.userData.noShadowCaster = true;
      m.receiveShadow = true;
      m.castShadow = false;
      m.frustumCulled = false;
      m.visible = false;
      m.matrixAutoUpdate = false;
      root.add(m);
      heaveScope.trackCleanup(() => m.removeFromParent());
      heaveSlots.push({ mesh: m, pos, baseY, pAttr, bAttr, cx: NaN, cz: NaN, R: NaN });
    }
    return heaveSlots;
  }
  function updateHeaveSlotGeometry(sl, cx, cz, R) {
    if (Math.abs(sl.cx - cx) < 0.5 && Math.abs(sl.cz - cz) < 0.5 && Math.abs(sl.R - R) < 0.5) return;
    sl.cx = cx; sl.cz = cz; sl.R = R;
    const { pos, baseY } = sl;
    pos[0] = cx; pos[1] = 0; pos[2] = cz;
    baseY[0] = engine.getBaseY(cx, cz);
    let k = 1;
    for (let r = 1; r <= HEAVE_RINGS; r++) {
      const f = Math.pow(r / HEAVE_RINGS, 1.15) * R;
      for (let s = 0; s < HEAVE_SEGS; s++) {
        const a = (s / HEAVE_SEGS) * Math.PI * 2;
        const wx = cx + Math.cos(a) * f, wz = cz + Math.sin(a) * f;
        pos[k * 3] = wx; pos[k * 3 + 1] = 0; pos[k * 3 + 2] = wz;
        baseY[k] = engine.getBaseY(wx, wz);
        k++;
      }
    }
    sl.pAttr.needsUpdate = true;
    sl.bAttr.needsUpdate = true;
  }
  function syncHeaveUniforms() {
    const arr = uniforms.uHeave?.value;
    const arrY = uniforms.uHeaveY?.value;
    if (!arr) return;
    let anyActive = false;
    for (let i = 0; i < 2; i++) {
      const h = heaves[i];
      if (h && h.amp > 0.005 && h.R > 1) {
        arr[i * 4] = h.x; arr[i * 4 + 1] = h.z; arr[i * 4 + 2] = h.R; arr[i * 4 + 3] = h.amp;
        if (arrY) arrY[i] = h.baseY ?? 0;
        anyActive = true;
      } else {
        arr[i * 4 + 3] = 0;
        if (arrY) arrY[i] = 0;
      }
    }
    if (anyActive && ctx.scene) {
      const slots = ensureHeaveSlots();
      for (let i = 0; i < 2; i++) {
        const h = heaves[i];
        const on = !!(h && h.amp > 0.16 && h.R > 1);
        slots[i].mesh.visible = on;
        if (on) updateHeaveSlotGeometry(slots[i], h.x, h.z, h.R);
      }
      if (!root.parent) ctx.scene.add(root);
    } else if (heaveSlots) {
      for (let i = 0; i < 2; i++) heaveSlots[i].mesh.visible = false;
    }
  }
  function syncScorchUniforms() {
    const cnt = uniforms.uScorchCount;
    const arr = uniforms.uScorch?.value;
    const meta = uniforms.uScorchMeta?.value;
    const box = uniforms.uScorchBox?.value;
    if (!cnt || !arr || !meta) return;
    const n = Math.min(MAX_SCORCH, scorches.length);
    cnt.value = n;
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (let i = 0; i < n; i++) {
      const s = scorches[i];
      arr[i * 4] = s.x; arr[i * 4 + 1] = s.z; arr[i * 4 + 2] = 1 / s.R; arr[i * 4 + 3] = sim.time - s.born;
      meta[i * 4] = s.y; meta[i * 4 + 1] = (s.seed % 997) * 0.13; meta[i * 4 + 2] = s.primary; meta[i * 4 + 3] = 0;
      const pad = s.R * 1.28;
      x0 = Math.min(x0, s.x - pad); z0 = Math.min(z0, s.z - pad);
      x1 = Math.max(x1, s.x + pad); z1 = Math.max(z1, s.z + pad);
    }
    if (box) { box[0] = x0; box[1] = z0; box[2] = x1; box[3] = z1; }
  }
  function heaveDeltaAt(x, z) {
    let dh = 0;
    for (let i = 0; i < heaves.length; i++) {
      const h = heaves[i];
      if (!(h.amp > 0.005) || !(h.R > 1)) continue;
      const dx = x - h.x, dz = z - h.z;
      const r = Math.hypot(dx, dz);
      if (r >= h.R) continue;
      const q = r / h.R;
      const bell = (1 - q * q) * (1 - q * q);
      const ang = Math.atan2(dz, dx);
      const lobes = 0.80 + 0.20 * Math.sin(ang * 3 + h.x * 0.07) * Math.cos(ang * 2 - h.z * 0.07);
      dh += h.amp * bell * lobes;
    }
    return dh;
  }
  function heave(id, x, z, R, amp) {
    const idx = heaves.findIndex(h => h.id === id);
    if (!(amp > 0.005) || !(R > 1)) {
      if (idx >= 0) heaves.splice(idx, 1);
      syncHeaveUniforms();
      if (!craters.length && !heaves.length) engine.setDeformation(null);
      return;
    }
    if (!Number.isFinite(x + z) || x < west - R || x > east + R || z < north - R || z > south + R) return;
    const baseY = engine.getBaseY(x, z);
    if (idx >= 0) {
      heaves[idx].x = x; heaves[idx].z = z; heaves[idx].R = R; heaves[idx].amp = amp; heaves[idx].baseY = baseY;
    } else {
      if (heaves.length >= 2) heaves.shift();
      heaves.push({ id, x, z, R, amp, baseY });
    }
    engine.setDeformation(field);
    syncHeaveUniforms();
  }
  function syncAlienRiftUniforms() {
    if (!alienRifts.length || uniforms.uQk.value[3] > 0 || sim.quake?.active?.()) return;
    packRifts(alienRifts, uniforms.uQkRift.value, uniforms.uQkRiftBox?.value);
    const since = Math.max(0, sim.time - alienRiftT0);
    uniforms.uQkRiftM.value[0] = alienRifts.length;
    uniforms.uQkRiftM.value[1] = since;
    uniforms.uQkRiftM.value[2] = 0;
    uniforms.uQkRiftM.value[3] = 0;
    // Enable crisp beveled asphalt fracture shading strictly along alienRifts lipZone (baseI = 0 citywide!).
    uniforms.uQkGap.value[2] = 0.92;
    uniforms.uQkGap.value[3] = alienRiftBaseY;
    uniforms.uQkR.value[0] = 0;
    uniforms.uQkR.value[1] = 1;
    uniforms.uQkH.value[0] = 1e6;
    uniforms.uQkH.value[1] = 1e6;
    if (ctx.SH && since < 12 && sim.time - alienRiftShadowAt > 0.35) {
      alienRiftShadowAt = sim.time;
      ctx.SH.localCutDirty = ctx.SH.damageDirty = true;
    }
  }
  function fracture({ id, x, z, R = 40, seed = 1, count = 6, len, openDur = 2.2, footstep = false }) {
    if (scope.disposed || !Number.isFinite(x + z)) return;
    const totalLen = Math.max(R * (footstep ? 1.8 : 2.2), len || R * 3.4);
    if (x < west - totalLen || x > east + totalLen || z < north - totalLen || z > south + totalLen) return;
    const bounds = { x0: west + 1.5, z0: north + 1.5, x1: east - 1.5, z1: south - 1.5 };
    if (bounds.x0 >= bounds.x1 || bounds.z0 >= bounds.z1) return;
    const rand = rng((seed >>> 0) || 1);
    const nArms = Math.max(3, Math.min(footstep ? 5 : 8, count | 0));
    const perArm = footstep ? 1 : 2;
    const baseT = Math.max(0, sim.time - (alienRiftT0 > -1e8 ? alienRiftT0 : (alienRiftT0 = sim.time)));
    let added = 0;
    for (let a = 0; a < nArms; a++) {
      const baseAng = (a / nArms) * Math.PI * 2 + (rand() - 0.5) * 0.48;
      let sx = x + Math.cos(baseAng) * (R * (footstep ? 0.42 : 0.35));
      let sz = z + Math.sin(baseAng) * (R * (footstep ? 0.42 : 0.35));
      for (let s = 0; s < perArm; s++) {
        const segL = (totalLen / perArm) * (0.72 + 0.52 * rand());
        const ang = baseAng + (rand() - 0.5) * 0.34;
        const ex = sx + Math.cos(ang) * segL;
        const ez = sz + Math.sin(ang) * segL;
        const hw = footstep
          ? Math.max(0.32, Math.min(1.65, R * 0.055 * (0.7 + 0.6 * rand())))
          : Math.max(0.85, Math.min(4.8, R * (s === 0 ? 0.048 : 0.028) * (0.75 + 0.5 * rand())));
        const clipped = clipLine(sx, sz, ex, ez, bounds);
        if (clipped) {
          const dx = ex - sx, dz = ez - sz;
          const ax = sx + dx * clipped[0], az = sz + dz * clipped[0];
          const bx = sx + dx * clipped[1], bz = sz + dz * clipped[1];
          if (Math.hypot(bx - ax, bz - az) >= 1.2) {
            if (alienRifts.length >= RIFT_MAX) alienRifts.shift();
            const tA = baseT + s * (openDur * 0.42);
            const tB = tA + openDur * 0.55;
            alienRifts.push({ id, ax, az, bx, bz, hw, depth: hw * 1.3 + (footstep ? 0.85 : 1.8), tA, tB, taper: true });
            added++;
          }
        }
        sx = ex; sz = ez;
      }
    }
    if (!added) return;
    alienRiftBaseY = engine.getBaseY(x, z);
    syncAlienRiftUniforms();
    if (ctx.scene) {
      if (alienRiftMesh) {
        alienRiftMesh.removeFromParent();
        alienRiftMesh = null;
      }
      if (alienRiftScope) {
        alienRiftScope.dispose();
        alienRiftScope = null;
      }
      alienRiftScope = ctx.resources.createScope('disaster:alien-rifts');
      // Per-vertex DEM draping lives inside aRiftElev, so position.y stays 0 (zero floating over slopes).
      alienRiftMesh = createRiftMesh(ctx, alienRiftScope, alienRifts);
    }
  }
  function syncWaterSurfaces() {
    const list = ctx.waterSurfaces;
    if (list !== waterSurfaces || (list && indexed > list.length)) {
      polygons.clear();
      indexed = 0;
      waterSurfaces = list;
    }
    if (!list || indexed === list.length) return;
    let changed = false;
    for (; indexed < list.length; ++indexed) {
      const p = list[indexed];
      for (let j = cell(p.z0); j <= cell(p.z1); j++) for (let i = cell(p.x0); i <= cell(p.x1); i++) {
        const key = tileKey(i, j);
        if (!polygons.has(key)) polygons.set(key, []);
        polygons.get(key).push(p);
      }
      // If the chunk containing a bespoke fountain arrives after impact,
      // replay just its structural state, not debris or an impact effect.
      if (p.index != null && !dryBasins.has(p.index) && craters.some(c => basinBreak(p,c).length)) {
        dryBasins.add(p.index);
        changed = true;
      }
    }
    if (changed) setDryBasins(ctx, dryBasins);
  }
  syncWaterSurfaces();

  function basinBreak(basin, c) {
    if (c.nuclear || (c.impactY ?? basin.y) > Math.max(basin.y, engine.getBaseY(c.x,c.z)) + 2) return [];
    return breachPoints(basin, c, ctx.inRing, (px,pz) => radiusAt(c, (px-c.x)/c.radius, (pz-c.z)/c.radius) < .97);
  }

  function baseWater(x, z, excludeBasins = false, detectBasin = false) {
    const list = polygons.get(tileKey(cell(x), cell(z)));
    if (list) for (const p of list) {
      if (p.index == null ? detectBasin : !detectBasin && (excludeBasins || dryBasins.has(p.index))) continue;
      if (x < p.x0 || z < p.z0 || x > p.x1 || z > p.z1) continue;
      let wet = false;
      for (const ring of p.rings) if (ctx.inRing(x, z, ring)) wet = !wet;
      if (wet) return p.y;
    }
    if (detectBasin) return null;
    return engine.inRiver(x, z) ? engine.getWaterY(0, 0, true) : null;
  }

  function sample(x, z, wet) {
    if (x < west || x >= east || z < north || z >= south) return undefined;
    const i = cell(x), j = cell(z), key = tileKey(i, j), t = tiles.get(key);
    const u = x - i * SIDE, v = z - j * SIDE;
    const ix = Math.floor(u), iz = Math.floor(v);
    let a = iz * ROW + ix, b = a + 1, c = a + ROW, p = u - ix, q = v - iz;
    if (p + q > 1) { a += ROW + 1; p = 1 - p; q = 1 - q; const prev = b; b = c; c = prev; }
    const r = 1 - p - q;
    if (queued.has(key) && !wet) {
      // Same triangle, same vertices as the tile being built.
      const local = localTo(i * SIDE, j * SIDE), x0 = i * SIDE, z0 = j * SIDE;
      const at = k => latticeY(x0 + k % ROW, z0 + Math.floor(k / ROW), local);
      const ya = at(a), yb = at(b), yc = at(c);
      if (ya === undefined && yb === undefined && yc === undefined) return undefined;
      const g = (y, k) => y ?? Math.fround(engine.getBaseY(x0 + k % ROW, z0 + Math.floor(k / ROW)));
      return g(ya, a) * r + g(yb, b) * p + g(yc, c) * q;
    }
    if (!t) return undefined;
    if (!t.active[a] && !t.active[b] && !t.active[c]) return undefined;
    if (!wet) return t.pos[a * 3 + 1] * r + t.pos[b * 3 + 1] * p + t.pos[c * 3 + 1] * q;
    const w = t.wave;
    if (!w || w[a * 4 + 3] * r + w[b * 4 + 3] * p + w[c * 4 + 3] * q < .5) return null;
    return waterHeight(t.wpos, w, a, sim.time) * r + waterHeight(t.wpos, w, b, sim.time) * p
      + waterHeight(t.wpos, w, c, sim.time) * q;
  }
  const heightAt = (x, z) => {
    const h = sample(x, z, false);
    const dh = heaves.length ? heaveDeltaAt(x, z) : 0;
    if (dh > 0) return (h ?? engine.getBaseY(x, z)) + dh;
    return h;
  };
  function waterY(x, z) {
    syncWaterSurfaces();
    // The ejecta apron is wider than the visible cut. Outside it, the static
    // water mesh is still authoritative even when a terrain tile covers it.
    const cut = craters.some(c => {
      const dx = (x - c.x) / c.radius, dz = (z - c.z) / c.radius;
      return dx * dx + dz * dz < 1.3 && radiusAt(c, dx, dz) < CITY_WATER_EDGE;
    });
    if (!cut) return baseWater(x, z);
    const y = sample(x, z, true);
    if (y === undefined) return baseWater(x, z);
    return y != null && y > heightAt(x, z) ? y : null;
  }
  const waterAt = (x, z) => waterY(x, z) != null;
  const containedWaterAt = (x, z) => {
    syncWaterSurfaces();
    return baseWater(x, z, false, true) != null && baseWater(x, z, true) == null;
  };

  function blocked(x, z, pad = 0, cuts = craters) {
    for (let i = 0; i < cuts.length; i++) {
      const c = cuts[i], dx = x - c.x, dz = z - c.z, limit = cutReach(c.radius, pad);
      if (dx * dx + dz * dz <= limit * limit &&
          radiusAt(c, dx / c.radius, dz / c.radius) < CRATER_CUT_EDGE + pad / c.radius) return true;
    }
    return false;
  }

  // Walk the lattice, splitting each interval at both grid lines and the
  // NW/SE diagonal. Height is linear on each triangle, even on a steep lip.
  function rayTime(ox, oy, oz, dx, dy, dz, base) {
    let hit = base != null && heightAt(ox + dx * base, oz + dz * base) == null ? base : Infinity;
    if (!dx && !dz) {
      const t = (engine.getGroundY(ox, oz) - oy) / dy;
      return t > 0 && Number.isFinite(t) ? t : null;
    }
    for (const c of craters) {
      const r = c.extent + 2;
      if ((!dx && Math.abs(ox - c.x) > r) || (!dz && Math.abs(oz - c.z) > r)) continue;
      const tx = dx ? (c.x - ox) / dx : 0, tz = dz ? (c.z - oz) / dz : 0;
      let t = Math.max(0, tx - r / Math.abs(dx), tz - r / Math.abs(dz));
      const end = Math.min(hit, tx + r / Math.abs(dx), tz + r / Math.abs(dz));
      if (end <= t || Math.min(oy + dy * t, oy + dy * end) > 18) continue;
      let h = oy + dy * t - engine.getGroundY(ox + dx * t, oz + dz * t);
      while (t < end) {
        const x = ox + dx * t, z = oz + dz * t;
        const next = Math.min(end, t + gridStep(x, dx), t + gridStep(z, dz), t + gridStep(x + z, dx + dz));
        if (next <= t) break;
        const k = oy + dy * next - engine.getGroundY(ox + dx * next, oz + dz * next);
        if (h > 0 && k <= 0) { hit = t + (next - t) * h / (h - k); break; }
        t = next;
        h = k;
      }
    }
    return Number.isFinite(hit) ? hit : null;
  }
  const field = { heightAt, rayTime };

  // One lattice vertex: the crater that owns it and its relief. Shared by
  // the mesh build and by the analytic heights served while a large
  // crater's tiles are still queued, so both agree to the bit.
  const vtx = { owner: null, y: 0, edge: Infinity, level: null, grain: 0 };
  function shape(x, z, local, out) {
    let owner = null, y = 0, edge = Infinity, level = null;
    const grain = ((Math.imul(x, 73856093) ^ Math.imul(z, 19349663)) & 1023) / 512 - 1;
    for (const c of local) {
      const dx = (x - c.x) / c.radius, dz = (z - c.z) / c.radius;
      if (dx * dx + dz * dz > c.support2) continue;
      const d = radiusAt(c, dx, dz);
      if (d > c.support) continue;
      const delta = relief(c, d, grain, dx, dz);
      if (!owner || (delta < 0 ? delta < y : y >= 0 && delta > y)) {
        owner = c; y = delta; edge = d;
      }
      if (c.level != null) level = c.level;
    }
    out.owner = owner; out.y = y; out.edge = edge; out.level = level; out.grain = grain;
    return !!owner;
  }
  const paved = (x, z, edge, grain) => edge > .76 && edge < 1.15 && grain < .65 && !!ctx.roadIntel?.isOnGroundCarriageway(x, z, .7);
  const bump = (bitumen, edge, grain) => bitumen && edge < 1.08 ? .13 * (grain + 1) : 0;
  function localTo(x0, z0, includePending = true) {
    return craters.filter(c => (includePending || !((c.cutPending ?? 0) > 0)) &&
      Math.abs(c.x - x0 - SIDE / 2) <= c.extent + SIDE / 2 &&
      Math.abs(c.z - z0 - SIDE / 2) <= c.extent + SIDE / 2);
  }
  // Height of one lattice vertex as the finished tile will store it.
  function latticeY(x, z, local) {
    if (!shape(x, z, local, vtx)) return undefined;
    const { y, edge, grain } = vtx;
    return Math.fround(engine.getBaseY(x, z) + y + bump(paved(x, z, edge, grain), edge, grain));
  }

  function buildTileData(key, i, j, stageOnly = false) {
    const x0 = i * SIDE, z0 = j * SIDE;
    const local = localTo(x0, z0, stageOnly);
    if (!local.length) {
      if (stageOnly) stagedTiles.set(key, null);
      else tiles.get(key)?.scope.dispose();
      return;
    }
    const wetCandidate = engine.hasRiverInBox(x0, z0, x0 + SIDE, z0 + SIDE)
      || polygons.has(key) || polygons.has(tileKey(i + 1, j))
      || polygons.has(tileKey(i, j + 1)) || polygons.has(tileKey(i + 1, j + 1));
    const pos = new Float32Array(COUNT * 3), color = new Float32Array(COUNT * 3);
    const active = new Uint8Array(COUNT), crust = new Float32Array(COUNT * 4);
    let wpos, wave;
    for (let k = 0; k < COUNT; k++) {
      const x = x0 + k % ROW, z = z0 + Math.floor(k / ROW), n = k * 3;
      pos[n] = x;
      pos[n + 2] = z;
      if (!shape(x, z, local, vtx)) continue;
      const { owner, y, edge, grain } = vtx;
      let level = vtx.level;
      const base = engine.getBaseY(x, z);
      active[k] = 1;
      // Solid seal guaranteed strictly past CRATER_CUT_EDGE; cut-only craters tuck outside
      // vertices cleanly below base and discard past the cut edge in soilMaterial (zero z-fight).
      const sealEdge = CRATER_CUT_EDGE + Math.max(0.08, 1.8 / owner.radius);
      const sealed = edge < sealEdge;
      const noOuterBlanket = owner.footprint || owner.scorch || owner.implosion;
      let tileY = y;
      if (noOuterBlanket && edge >= CRATER_CUT_EDGE) {
        const tuck = Math.min(0.48, 0.32 + (edge - CRATER_CUT_EDGE) * owner.radius * 0.14);
        tileY = Math.min(tileY, -tuck);
      }
      const bitumen = (!noOuterBlanket || edge < CRATER_CUT_EDGE) && paved(x, z, edge, grain);
      const ejectaFloor = owner.emergence ? 0.26 : 0.06;
      crust[k * 4] = sealed ? (noOuterBlanket ? 2.5 : 1.5) : (noOuterBlanket ? 0 : clamp((tileY - ejectaFloor) / .22));
      crust[k * 4 + 1] = bitumen ? 1 : 0;
      pos[n + 1] = base + tileY + bump(bitumen, edge, grain);
      soilColor(color, n, edge, y, grain, bitumen, owner);
      level = owner.nuclear ? null : (wetCandidate ? baseWater(x, z, true) : null) ?? (edge < .88 ? level : null);
      crust[k * 4 + 2] = owner.time;
      crust[k * 4 + 3] = level == null ? (1 - smooth((edge - .32) / .59)) * (
        owner.footprint ? 0
        : owner.scorch ? -.55
        : owner.emergence ? -.28
        : owner.implosion ? -.75
        : owner.secondary ? .36 : 1) : 0;
      if (level == null) continue;
      wave ??= new Float32Array(COUNT * 4);
      wpos ??= new Float32Array(COUNT * 3);
      wpos[n + 1] = level;
      wave[k * 4] = edge * 12;
      wave[k * 4 + 1] = Math.min(owner.depth * .45, 4.5) * (1 - smooth(edge));
      wave[k * 4 + 2] = owner.time;
      wave[k * 4 + 3] = 1;
    }
    const index = [], wetIndex = [];
    for (let k = 0; k < COUNT - ROW; k++) {
      if (k % ROW === SIDE) continue;
      const b = k + 1, c = k + ROW, d = c + 1;
      if (!active[k] && !active[b] && !active[c] && !active[d]) continue;
      if (pos[3 * k] < west || pos[3 * k + 2] < north || pos[3 * d] > east || pos[3 * d + 2] > south) continue;
      index.push(k, c, b, b, c, d);
      let level;
      for (const v of [k, b, c, d]) {
        const n = 3 * v;
        if (!active[v]) pos[n + 1] = engine.getBaseY(pos[n], pos[n + 2]);
        if (wave?.[v * 4 + 3]) level = wpos[n + 1];
      }
      if (level == null) continue;
      wetIndex.push(k, c, b, b, c, d);
      for (const v of [k, b, c, d]) {
        const n = 3 * v;
        wpos[n] = pos[n]; wpos[n + 2] = pos[n + 2];
        if (!wave[v * 4 + 3]) wpos[n + 1] = level;
      }
    }
    if (!index.length) {
      if (stageOnly) stagedTiles.set(key, null);
      else tiles.get(key)?.scope.dispose();
      return;
    }
    // Cross-border central-difference normals eliminate lighting creases along 40 m tile boundaries.
    const normals = new Float32Array(COUNT * 3);
    const yAtGrid = (gx, gz) => {
      const ix = gx - x0, iz = gz - z0;
      if (ix >= 0 && ix <= SIDE && iz >= 0 && iz <= SIDE) {
        const kk = iz * ROW + ix;
        if (active[kk]) return pos[kk * 3 + 1];
      }
      const ly = latticeY(gx, gz, local);
      return ly !== undefined ? ly : engine.getBaseY(gx, gz);
    };
    for (let k = 0; k < COUNT; k++) {
      const ix = k % ROW, iz = Math.floor(k / ROW), n = k * 3;
      const gx = x0 + ix, gz = z0 + iz;
      const hL = yAtGrid(gx - 1, gz), hR = yAtGrid(gx + 1, gz);
      const hD = yAtGrid(gx, gz - 1), hU = yAtGrid(gx, gz + 1);
      const nx = hL - hR, ny = 2, nz = hD - hU;
      const inv = 1 / Math.hypot(nx, ny, nz);
      normals[n] = nx * inv; normals[n + 1] = ny * inv; normals[n + 2] = nz * inv;
    }
    const tileScope = ctx.resources.createScope(`disaster:terrain:${key}:g${txGen}`);
    const group = new THREE.Group();
    group.userData.dyn = true;
    mesh(tileScope, group, soil, pos, new Uint16Array(index), 'color', color, 3, crust, normals);
    if (wetIndex.length) mesh(tileScope, group, water, wpos, new Uint16Array(wetIndex), 'aSurge', wave, 4);
    const entry = { scope: tileScope, group, pos, active, wpos, wave, triangles: (index.length + wetIndex.length) / 3 };
    if (stageOnly) {
      const prevStaged = stagedTiles.get(key);
      if (prevStaged) prevStaged.scope.dispose();
      stagedTiles.set(key, entry);
      return;
    }
    tiles.get(key)?.scope.dispose();
    root.add(group);
    tiles.set(key, entry);
    tileScope.trackCleanup(() => { group.removeFromParent(); if (tiles.get(key) === entry) tiles.delete(key); });
  }

  function rebuild(key, i, j) {
    buildTileData(key, i, j, false);
  }

  function commitStagedTiles() {
    for (const [key, entry] of stagedTiles) {
      tiles.get(key)?.scope.dispose();
      if (entry) {
        root.add(entry.group);
        tiles.set(key, entry);
        entry.scope.trackCleanup(() => { entry.group.removeFromParent(); if (tiles.get(key) === entry) tiles.delete(key); });
      }
    }
    stagedTiles.clear();
  }

  function syncCuts() {
    const cuts = uniforms.uCraterCuts.value, box = uniforms.uCraterBox.value;
    const shapes = uniforms.uCraterShape?.value;
    cuts.fill(0);
    box.fill(0);
    if (shapes) shapes.fill(0);
    // Generation-fenced atomic publication: never expose a new cut or drop an evicted cut
    // before its replacement tiles are built and swapped cleanly into root.
    if (evictPending <= 0) {
      publishedCraters = craters.filter(c => !(c.cutPending ?? c.pending));
    }
    const ready = publishedCraters;
    uniforms.uCraterCount.value = ready.length;
    const clearedR = sim?.clearedRifts;
    const hasCuts = ready.length > 0 || !!(clearedR && clearedR.length);
    ctx.apillRegistry?.syncGroundCuts?.(hasCuts ? (x, z) => {
      if (ready.length && blocked(x, z, 0, ready)) return true;
      if (clearedR?.length) {
        for (let ri = 0; ri < clearedR.length; ri++) {
          const cr = clearedR[ri];
          if ((x - cr.x) ** 2 + (z - cr.z) ** 2 <= cr.r2) return true;
        }
      }
      return false;
    } : null);
    if (ctx.SH) ctx.SH.damageDirty = ctx.SH.localCutDirty = true;
    if (ready.length !== lastPublishedCount) {
      lastPublishedCount = ready.length;
      if (ctx.taa) ctx.taa._lodBoostFrames = Math.max(ctx.taa._lodBoostFrames || 0, 2);
    }
    uniforms.uCraterCeiling.value = ready.length ? CRATER_COLUMN_TOP : 2.2;
    for (let i = 0; i < ready.length; i++) {
      const c = ready[i], r = c.radius * 1.7;
      cuts.set([c.x, c.z, 1 / c.radius, c.phase], i * 4);
      const cutTopY = c.footprint ? Math.max(2.0, (c.impactY ?? 0) + 3.2) : 0;
      if (shapes) shapes.set([craterKind(c), c.yaw || 0, cutTopY, 0], i * 4);
      box[0] = i ? Math.min(box[0], c.x - r) : c.x - r;
      box[1] = i ? Math.min(box[1], c.z - r) : c.z - r;
      box[2] = i ? Math.max(box[2], c.x + r) : c.x + r;
      box[3] = i ? Math.max(box[3], c.z + r) : c.z + r;
    }
  }

  // Several rapid events can touch the same tile before the next render.
  // Rebuild its final surface once and notify every cut waiting for it.
  function enqueue(c,i,j) {
    const key = tileKey(i,j);
    let waiting = queued.get(key);
    if (!waiting) {
      queued.set(key, waiting=[]);
      queue.push([i,j]);
    }
    if (c) waiting.push(c);
  }

  function impact(e) {
    const { x, z, crater: radius, depth } = e;
    // Sanity bound only: cuts are float uniforms (regional crater 273 since
    // Alex's tuning; the ?dev slider reaches 500).
    if (scope.disposed || !(radius >= 1 && radius <= 512 && depth > 0)
      || !Number.isFinite(x + z + depth) || x < west || x > east || z < north || z > south) return;
    syncWaterSurfaces();
    // Collect evicted tiles so eviction swaps atomically with syncCuts (zero coplanar flicker!).
    txGen++;
    const evictTiles = [];
    if (e.footprint || e.scorch) {
      let fpCount = 0, oldestFp = -1;
      for (let k = 0; k < craters.length; k++) {
        if (craters[k].footprint || craters[k].scorch) {
          fpCount++;
          if (oldestFp < 0) oldestFp = k;
        }
      }
      if ((fpCount >= MAX_FOOTPRINTS || craters.length >= MAX_CRATERS - 6) && oldestFp >= 0) {
        const [old] = craters.splice(oldestFp, 1);
        for (let j = cell(old.z - old.extent); j <= cell(old.z + old.extent); j++) {
          for (let i = cell(old.x - old.extent); i <= cell(old.x + old.extent); i++) {
            evictTiles.push([i, j]);
          }
        }
      } else if (craters.length >= MAX_CRATERS - 6) {
        return;
      }
    } else if (craters.length >= MAX_CRATERS) {
      const fpIdx = craters.findIndex(c => c.footprint || c.scorch);
      const index = fpIdx >= 0 ? fpIdx : craters.findIndex(c => c.secondary);
      if (index < 0 && e.secondary) return;
      const [old] = craters.splice(Math.max(0,index),1);
      for (let j=cell(old.z-old.extent); j<=cell(old.z+old.extent); j++) {
        for (let i=cell(old.x-old.extent); i<=cell(old.x+old.extent); i++) {
          evictTiles.push([i, j]);
        }
      }
    }
    const isBasinHit = !e.nuclear && baseWater(x, z, false, true) != null;
    let level = e.nuclear ? null : baseWater(x, z, true) ?? (e.water && !isBasinHit ? engine.getWaterY() : null);
    // A bowl that cuts a canal or river off-centre is fed by it: the water
    // pours in and stands across the whole crater at the channel's level,
    // instead of a strip of channel left hanging over the excavation.
    if (level == null && !isBasinHit && !e.nuclear) {
      for (const f of [.25, .5, .72]) for (let a = 0; a < 16; a++) {
        const t = a * Math.PI / 8, y = baseWater(x + Math.cos(t) * radius * f, z + Math.sin(t) * radius * f, !e.nuclear);
        if (y != null) level = level == null ? y : Math.min(level, y);
      }
    }
    const c = { id: e.id, seed: e.seed, nuclear: !!e.nuclear, implosion: !!e.implode,
      emergence: !!e.emergence, footprint: !!e.footprint, scorch: !!e.scorch, yaw: e.yaw || 0,
      x, z, radius, depth, level, water: level != null,
      impactY: e.y, bearing: Math.atan2(e.vz || 0, e.vx || 0), time: e.time ?? sim.time, phase: rng(e.seed)() * Math.PI * 2, secondary: !!e.secondary };
    let debrisBudget = 18;
    const broken = [];
    if (!e.nuclear) for (const basin of ctx.fountainBasins || []) {
      const points = basinBreak(basin, c);
      if (!points.length) continue;
      if (!dryBasins.has(basin.index) && basin.foundation && debrisBudget) {
        const n = Math.min(points.length, 4, debrisBudget);
        debrisBudget -= n;
        for (let i = 0; i < n; ++i) {
          const p = points[Math.floor(i * points.length / n)];
          // The same fountain can have both an OSM water polygon and a
          // tagged fountain overlay. Don't spawn the same rim stone twice.
          if (!broken.some(([,q]) => (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < 1)) broken.push([basin, p]);
        }
      }
      dryBasins.add(basin.index);
    }
    setDryBasins(ctx, dryBasins);
    // Sub-two-metre fragments need a skirt at least half a cell wide. Without
    // it a subpixel shift of the centre can uncover the diagonal at the cut.
    c.support = Math.max(c.footprint ? 1.22 : c.scorch ? 1.18 : c.emergence ? 1.65 : c.implosion ? 1.24 : c.nuclear ? 1.44 : EJECTA_REACH, CRATER_CUT_EDGE + .75 / radius);
    c.support2 = (c.support / MIN_EDGE_FACTOR) ** 2;
    c.extent = radius * c.support / MIN_EDGE_FACTOR + 1;
    craters.push(c);
    const list = [];
    for (let j = cell(z - c.extent); j <= cell(z + c.extent); j++) {
      for (let i = cell(x - c.extent); i <= cell(x + c.extent); i++) list.push([i, j]);
    }
    // Always rebuild evicted tiles synchronously before syncCuts so old tile meshes NEVER
    // overlap newly uncut city roads on any frame!
    for (const [ei, ej] of evictTiles) buildQueued(ei, ej, false);
    if (!c.nuclear && !c.emergence && !c.footprint && list.length > DEFER_TILES && radius <= PROFILES.raksasa.crater) {
      for (const [i, j] of list) {
        if (meetsCut(i, j, c)) buildQueued(i, j, false);
        else if (!queued.has(tileKey(i, j))) enqueue(null, i, j);
      }
    } else if (list.length > DEFER_TILES) {
      const mid = (a, b) => Math.hypot((a + .5) * SIDE - x, (b + .5) * SIDE - z);
      list.sort((a, b) => {
        const ca = meetsCut(a[0], a[1], c) ? 1 : 0, cb = meetsCut(b[0], b[1], c) ? 1 : 0;
        return ca - cb || mid(b[0], b[1]) - mid(a[0], a[1]);
      });
      c.pending = list.length;
      c.cutPending = list.reduce((acc, [i, j]) => acc + (meetsCut(i, j, c) ? 1 : 0), 0);
      for (const [i, j] of list) enqueue(c, i, j);
    } else {
      for (const [i, j] of list) buildQueued(i, j, false);
    }
    engine.setDeformation(field);
    syncCuts();
    sim.multiphysics?.syncTerrainPatch?.(x, z, Math.max(32, radius * 1.35));
    for (let i = 0; i < broken.length; ++i) {
      const [basin, p] = broken[i], dist = Math.hypot(p.x - x, p.z - z);
      const angle = dist > .1 ? Math.atan2(p.z - z, p.x - x) : c.bearing + i;
      const speed = Math.min(14, Math.sqrt(depth) * 3.6), len = Math.min(2.8, Math.max(.65, p.len));
      sim.debris?.spawn?.({ x: p.x, y: basin.y + .16, z: p.z, sx: len, sy: .34, sz: .55,
        vx: Math.cos(angle) * speed, vy: speed * .43, vz: Math.sin(angle) * speed, angle: p.angle,
        material: 'masonry', color: 0x807c73, seed: (e.seed ^ Math.imul(basin.index + i, 31337)) >>> 0 });
    }
    clock.value = sim.time;
    if (!root.parent) ctx.scene.add(root);
  }

  // Atomic generation-fenced tile build: staged tiles commit in one frame with syncCuts().
  function buildQueued(i, j, stageOnly = false) {
    const key = tileKey(i, j), waiting = queued.get(key);
    buildTileData(key, i, j, stageOnly);
    if (!waiting) return false;
    let ready = false;
    for (const c of waiting) {
      const wasCut = (c.cutPending ?? 0) > 0;
      if (wasCut && meetsCut(i, j, c) && --c.cutPending === 0) ready = true;
      if (--c.pending === 0) ready = true;
    }
    queued.delete(key);
    return ready;
  }

  function drain(budget) {
    const until = performance.now() + budget;
    let anyReady = false;
    while (queue.length && (budget === Infinity || performance.now() < until)) {
      const [i, j] = queue.pop();
      const key = tileKey(i, j);
      if (!queued.has(key)) continue;
      const stage = craters.some(c => (c.cutPending ?? 0) > 0);
      if (buildQueued(i, j, stage)) anyReady = true;
    }
    if (anyReady || (stagedTiles.size > 0 && !craters.some(c => (c.cutPending ?? 0) > 0))) {
      commitStagedTiles();
      syncCuts();
    }
  }

  function emergenceBreach({ id, x, y, z, R = 48, depth = 12, seed = 1 }) {
    if (scope.disposed || !Number.isFinite(x + z) || x < west || x > east || z < north || z > south) return;
    const gy = Number.isFinite(y) ? y : engine.getBaseY(x, z);
    impact({
      id: id || `emerge-breach:${Math.round(sim.time * 100)}`,
      seed: (seed >>> 0) || 1,
      x, y: gy, z, vx: 0, vy: 12, vz: 0,
      crater: Math.min(115, Math.max(12, R * 0.52)),
      depth: Math.min(22, Math.max(5, depth)),
      emergence: true, secondary: false, time: sim.time,
    });
    // Spawn bounded tilted asphalt/concrete terrain slabs heaved upward from the breach (never a radial bomb!)
    if (sim.debris?.spawn) {
      const rand = rng((seed ^ 0x91e1) >>> 0);
      const count = ctx.CFG?.mobileLite ? 6 : 16;
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.4;
        const r = R * (0.18 + 0.38 * rand());
        const sx = x + Math.cos(ang) * r, sz = z + Math.sin(ang) * r;
        if (sx < west || sx > east || sz < north || sz > south) continue;
        const speedOut = 4 + rand() * 8;
        sim.debris.spawn({
          x: sx, y: gy + 0.5 + rand() * 1.1, z: sz,
          sx: 1.8 + rand() * 3.0, sy: 0.24 + rand() * 0.30, sz: 1.4 + rand() * 2.4,
          vx: Math.cos(ang) * speedOut, vy: 11 + rand() * 14, vz: Math.sin(ang) * speedOut,
          angle: ang + rand(), material: i % 3 === 0 ? 'concrete' : 'asphalt',
          color: i % 3 === 0 ? 0x6f6c66 : 0x2c2b2e,
          seed: (seed ^ Math.imul(i + 1, 2654435761)) >>> 0,
        });
      }
    }
  }

  function footprint(contact) {
    if (!contact || !Number.isFinite(contact.x + contact.z)) return;
    if (contact.x < west || contact.x > east || contact.z < north || contact.z > south) return;
    const matK = contact.material === 'soil' || contact.material === 'grass' ? 1.25 : contact.material === 'water' ? 0.5 : 0.85;
    const depth = Math.min(6.5, (0.55 + 2.5 * (contact.loadK ?? 0.6)) * matK);
    impact({
      id: `fp:${contact.unitId}:${contact.leg}:${Math.round((contact.time ?? sim.time) * 60)}`,
      seed: ((contact.seed ?? 1) ^ Math.imul((contact.leg | 0) + 1, 0x45d9f3b) ^ Math.round((contact.time ?? sim.time) * 60)) >>> 0,
      x: contact.x, y: contact.y, z: contact.z, vx: 0, vy: -8, vz: 0,
      crater: Math.max(4, (contact.padR || 12) * 1.06),
      depth,
      yaw: contact.yaw || 0,
      footprint: true,
      secondary: true,
      time: sim.time,
    });
  }

  function scorch({ x, y, z, R = 8, seed = 1, delay = 0, primary = false }) {
    if (scope.disposed || !Number.isFinite(x + z) || x < west || x > east || z < north || z > south) return;
    const gy = Number.isFinite(y) ? y : engine.getBaseY(x, z);
    if (scorches.length >= MAX_SCORCH) scorches.shift();
    scorches.push({
      x, y: gy, z,
      R: Math.max(3, Math.min(34, R)),
      born: sim.time + Math.max(0, delay || 0),
      seed: (seed >>> 0) || 1,
      primary: primary ? 1 : 0,
    });
    syncScorchUniforms();
  }

  function reset() {
    queue.length = 0;
    queued.clear();
    for (const entry of stagedTiles.values()) entry?.scope.dispose();
    stagedTiles.clear();
    for (const tile of tiles.values()) tile.scope.dispose();
    root.removeFromParent();
    heaves.length = 0;
    if (heaveScope) { heaveScope.dispose(); heaveScope = null; }
    heaveMat = null; heaveSlots = null;
    syncHeaveUniforms();
    scorches.length = 0;
    syncScorchUniforms();
    alienRifts.length = 0;
    alienRiftT0 = -Infinity;
    alienRiftBaseY = 0;
    alienRiftShadowAt = -1;
    lastPublishedCount = 0;
    if (alienRiftMesh) { alienRiftMesh.removeFromParent(); alienRiftMesh = null; }
    if (alienRiftScope) { alienRiftScope.dispose(); alienRiftScope = null; }
    if (uniforms.uQk.value[3] === 0 && !sim.quake?.active?.()) {
      uniforms.uQkRiftM.value[0] = 0;
      uniforms.uQkRiftM.value[1] = 0;
      uniforms.uQkRiftBox?.value?.set([1e9, 1e9, -1e9, -1e9]);
      uniforms.uQkGap.value[2] = 0;
      uniforms.uQkGap.value[3] = 0;
    }
    engine.setDeformation(null);
    craters.length = 0;
    publishedCraters = [];
    evictPending = 0;
    dryBasins.clear();
    setDryBasins(ctx, dryBasins);
    syncCuts();
  }
  scope.trackCleanup(reset);
  function stats() {
    let triangles = 0, wetTiles = 0;
    for (const tile of tiles.values()) {
      triangles += tile.triangles;
      if (tile.wave) wetTiles++;
    }
    return { craters: craters.length, publishedCraters: publishedCraters.length, txGen, tiles: tiles.size, wetTiles, triangles, heaves: heaves.length, alienRifts: alienRifts.length, scorches: scorches.length };
  }
  const hasAlienRifts = () => alienRifts.length > 0;
  return { impact, onRiftPinchOff: () => syncCuts(), heave, fracture, emergenceBreach, footprint, scorch, hasAlienRifts, blocked, waterAt, waterY, containedWaterAt, heightAt, reset, dispose: scope.dispose, stats,
    flush: () => drain(Infinity),
    render() {
      syncWaterSurfaces();
      syncAlienRiftUniforms();
      if (scorches.length) syncScorchUniforms();
      clock.value = sim.time;
      if (queue.length) drain(craters.some(c => c.cutPending > 0) ? 10 : 4);
    } };
}

function gridStep(x, dx) {
  if (!dx) return Infinity;
  return ((dx > 0 ? Math.floor(x + 1e-7) + 1 : Math.ceil(x - 1e-7) - 1) - x) / dx;
}
