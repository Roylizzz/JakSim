import * as THREE from 'three';

// One RGBA8 texture. Directory entries address 256 consecutive feature IDs or
// a 16x16 patch of the slab. Zero means the page has never been touched.
export const WIDTH = 2048, FID_PAGES = 65536, CELL = 2;

// Alpha byte: 6 bits of seed, 2 bits of envelope class. The class decides how
// the shell answers overpressure before any floor fails: curtain glazing goes
// at ~1 psi, punched windows in masonry/concrete need more, light roofs strip.
export const ENVELOPE = { solid: 0, glass: 1, light: 2, steel: 3 };
export function envelopeClass(record) {
  if (record?.facing === 'glass') return ENVELOPE.glass;
  if (record?.material === 'steel') return ENVELOPE.steel;
  const h = (record?.entity?.y1 ?? 0) - (record?.entity?.y0 ?? 0);
  if (record?.material === 'timber' || (record?.material === 'masonry' && h <= 14)) return ENVELOPE.light;
  return ENVELOPE.solid;
}
export const packSeed = (seed, cls) => ((seed >>> 0) & 63) | ((cls & 3) << 6);


export function damageUniforms(ctx) {
  return ctx.damageUniforms ??= {
    uDamageAtlas: { value: null },
    uDamageGrid: { value: new THREE.Vector4() },
    uDamageOn: { value: false },
  };
}

// Stamp once AFTER merging. Don't retain per-part arrays or route new meshes
// through the CPU picking fallback (which treats aMeta as raycastable).
export function stampDamageOwners(merged, parts) {
  let max = -1;
  for (const g of parts) if (Number.isInteger(g.userData.fid)) max = Math.max(max, g.userData.fid);
  if (!(max >= 0)) return;
  // indexStaticTriangles accepts byte/float attributes, not Uint16. Missing
  // components read as zero, also allowing a scalar owner on overview meshes.
  const stride = max < 255 ? 1 : max < 65535 ? 2 : 3;
  const ids = new Uint8Array(merged.attributes.position.count * stride);
  let i = 0;
  for (const g of parts) {
    const end = i + g.attributes.position.count * stride;
    const id = (g.userData.fid ?? -1) + 1;
    if (Number.isInteger(id) && id > 0) {
      for (; i < end; i += stride) {
        ids[i] = id;
        if (stride >= 2) ids[i + 1] = id >> 8;
        if (stride >= 3) ids[i + 2] = id >> 16;
      }
    }
    i = end;
  }
  merged.setAttribute('aDamageId', new THREE.BufferAttribute(ids, stride));
}

// Vertex-stage lookup for the earthquake sway (crater-shader.js QUAKE_GLSL):
// the spatial pages only, so any building geometry finds its owner's class
// and state by world position. Declared before QUAKE_GLSL in the source.
const vertexLookup = `
#define QK_SWAY_CLASS
uniform sampler2D uDamageAtlas;
uniform vec4 uDamageGrid;
uniform bool uDamageOn;
vec4 qkDamageFetchV(int i) {
  return floor(texelFetch(uDamageAtlas, ivec2(i % ${WIDTH}, i / ${WIDTH}), 0) * 255.0 + 0.5);
}
vec4 qkDamageV(vec2 xz) {
  if (!uDamageOn) return vec4(0.0);
  ivec2 p = ivec2(floor((xz - uDamageGrid.xy) / ${CELL}.0));
  if (any(lessThan(p, ivec2(0))) || any(greaterThanEqual(p / 16, ivec2(uDamageGrid.zw)))) return vec4(0.0);
  int key = ${FID_PAGES} + p.x / 16 + p.y / 16 * int(uDamageGrid.z);
  int off = int(dot(qkDamageFetchV(key).rgb, vec3(1.0, 256.0, 65536.0)));
  return off == 0 ? vec4(0.0) : qkDamageFetchV(off * 256 + p.x % 16 + (p.y % 16) * 16);
}
`;

const lookup = `
uniform sampler2D uDamageAtlas;
uniform vec4 uDamageGrid;
uniform bool uDamageOn;
flat varying float vDamageId;
vec4 damageFetch(int i) {
  return floor(texelFetch(uDamageAtlas, ivec2(i % ${WIDTH}, i / ${WIDTH}), 0) * 255.0 + 0.5);
}
bool damageSpatial;
vec4 damageCell(int key, int cell) {
  vec3 page = damageFetch(key).rgb;
  int off = int(dot(page, vec3(1.0, 256.0, 65536.0)));
  return off == 0 ? vec4(0.0) : damageFetch(off * 256 + cell);
}
vec4 damageSpatialAt(vec2 xz) {
  damageSpatial = true;
  ivec2 p = ivec2(floor((xz - uDamageGrid.xy) / ${CELL}.0));
  if (any(lessThan(p, ivec2(0))) || any(greaterThanEqual(p / 16, ivec2(uDamageGrid.zw)))) return vec4(0.0);
  return damageCell(${FID_PAGES} + p.x / 16 + p.y / 16 * int(uDamageGrid.z), p.x % 16 + (p.y % 16) * 16);
}
vec4 damageAt(vec2 xz) {
  damageSpatial = false;
  if (vDamageId > 0.5) {
    int fid = int(vDamageId) - 1;
    vec4 d = damageCell(fid / 256, fid % 256);
    // An ensemble owner breaks patch by patch: follow the spatial cells.
    return d.b > 4.5 ? damageSpatialAt(xz) : d;
  }
  return damageSpatialAt(xz);
}
float fractureNoise(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float fractureAt(vec3 p) {
#ifdef DISASTER_GHOST
  return 0.0;
#endif
  if (!uDamageOn) return 0.0;
  vec4 d = damageAt(p.xz);
  if (d.b < 0.5) return 0.0;
  vec2 xz = p.xz + mod(d.a, 64.0);
  float coarse = fractureNoise(floor(xz * 0.56));
  float chip = fractureNoise(floor(xz * 3.8));
  float cut = (d.r + 256.0 * d.g) / 64.0 - 128.0;
  float rim = 0.0;
  if (d.b > 1.5) {
    // Torn wall stubs rise from the unsupported floor, not below it: the
    // exposed slab and members in fracture-geometry start at exactly cutY.
    if (d.b < 3.5) cut += (0.82 * coarse + 0.18 * chip) * (d.b - 1.0) * 0.58;
    // A total collapse still leaves its foundation and the ground storey's
    // broken wall stubs standing round the heap: ragged, patch by patch,
    // never the whole building erased to a clean slab.
    else if (!damageSpatial) cut += step(0.42, coarse) * (0.5 + 2.7 * coarse) + 0.25 * chip;
    if (p.y > cut) discard;
    rim = 1.0 - smoothstep(0.0, 1.9 + coarse, cut - p.y);
  }
  // Only the torn edge is dirty: broken concrete, exposed rebar, dust caught
  // on the fracture. The standing facade keeps its own material and keeps
  // answering the time of day; damage reads as form (lost floors, falling
  // sections, their dust and rubble). No per-pixel window or roof-course
  // patterns: a screen-derivative normal and a noise grid flicker under
  // motion and TAA, and a dark square is not a broken window.
  float soot = rim * (0.34 + 0.18 * coarse + 0.06 * chip);
  return soot;
}`;

export function installDamageShader(ctx, sh) {
  Object.assign(sh.uniforms, damageUniforms(ctx));
  // GB and bespoke setMeta geometry already carry FT.x. Absent attributes
  // read (0,0,0,1); unlike that sentinel, fid zero is a valid owner.
  const meta = sh.vertexShader.includes('attribute vec4 aMeta;') ? '' : 'attribute vec4 aMeta;';
  sh.vertexShader = `${meta}
    attribute vec3 aDamageId;
    flat varying float vDamageId;
    ${vertexLookup}
  ` + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
    vDamageId = aMeta == vec4(0.0, 0.0, 0.0, 1.0) ? dot(aDamageId, vec3(1.0, 256.0, 65536.0)) : aMeta.x + 1.0;`);
  // installCraterShader supplies the depth world position as well.
  const wp = sh.fragmentShader.includes('varying vec3 vWPos;') ? 'vWPos' : 'vCutWorld';
  // After the crater uniforms, so a damaged cell can find the blast side.
  sh.fragmentShader = sh.fragmentShader.replace(/void\s+main\s*\(\s*\)\s*\{/, m => lookup + '\n' + m)
    .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      float fracture = fractureAt(${wp});`)
    .replace('#include <opaque_fragment>', `
      outgoingLight *= mix(vec3(1.0), vec3(0.10, 0.073, 0.058), fracture);
      #include <opaque_fragment>`);
}
