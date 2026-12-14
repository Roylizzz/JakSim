import * as THREE from 'three';

// One RGBA8 texture. Directory entries address 256 consecutive feature IDs or
// a 16x16 patch of the slab. Zero means the page has never been touched.
export const WIDTH = 2048, FID_PAGES = 65536, CELL = 2;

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

const lookup = `
uniform sampler2D uDamageAtlas;
uniform vec4 uDamageGrid;
uniform bool uDamageOn;
flat varying float vDamageId;
vec4 damageFetch(int i) {
  return floor(texelFetch(uDamageAtlas, ivec2(i % ${WIDTH}, i / ${WIDTH}), 0) * 255.0 + 0.5);
}
vec4 damageAt(vec2 xz) {
  int key, cell;
  if (vDamageId > 0.5) {
    int fid = int(vDamageId) - 1;
    key = fid / 256;
    cell = fid % 256;
  } else {
    ivec2 p = ivec2(floor((xz - uDamageGrid.xy) / ${CELL}.0));
    if (any(lessThan(p, ivec2(0))) || any(greaterThanEqual(p / 16, ivec2(uDamageGrid.zw)))) return vec4(0.0);
    key = ${FID_PAGES} + p.x / 16 + p.y / 16 * int(uDamageGrid.z);
    cell = p.x % 16 + (p.y % 16) * 16;
  }
  vec3 page = damageFetch(key).rgb;
  int off = int(dot(page, vec3(1.0, 256.0, 65536.0)));
  return off == 0 ? vec4(0.0) : damageFetch(off * 256 + cell);
}
float fractureNoise(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float fractureAt(vec3 p) {
  if (!uDamageOn) return 0.0;
  vec4 d = damageAt(p.xz);
  if (d.b < 0.5) return 0.0;
  vec2 xz = p.xz + d.a;
  float coarse = fractureNoise(floor(xz * 0.56));
  float chip = fractureNoise(floor(xz * 3.8));
  float cut = (d.r + 256.0 * d.g) / 64.0 - 128.0;
  float rim = 0.0;
  if (d.b > 1.5) {
    // Torn wall stubs rise from the unsupported floor, not below it: the
    // exposed slab and members in fracture-geometry start at exactly cutY.
    if (d.b < 3.5) cut += (0.82 * coarse + 0.18 * chip) * (d.b - 1.0) * 0.58;
    if (p.y > cut) discard;
    rim = 1.0 - smoothstep(0.0, 1.9 + coarse, cut - p.y);
  }
  float bay = fractureNoise(floor(vec2(xz.x + xz.y, p.y) / vec2(2.6, 3.3)));
  return min(0.96, rim * 0.61 + d.b * (0.09 + 0.17 * bay + 0.055 * chip));
}`;

export function installDamageShader(ctx, sh) {
  Object.assign(sh.uniforms, damageUniforms(ctx));
  // GB and bespoke setMeta geometry already carry FT.x. Absent attributes
  // read (0,0,0,1); unlike that sentinel, fid zero is a valid owner.
  const meta = sh.vertexShader.includes('attribute vec4 aMeta;') ? '' : 'attribute vec4 aMeta;';
  sh.vertexShader = `${meta}
    attribute vec3 aDamageId;
    flat varying float vDamageId;
  ` + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
    vDamageId = aMeta == vec4(0.0, 0.0, 0.0, 1.0) ? dot(aDamageId, vec3(1.0, 256.0, 65536.0)) : aMeta.x + 1.0;`);
  // installCraterShader supplies the depth world position as well.
  const wp = sh.fragmentShader.includes('varying vec3 vWPos;') ? 'vWPos' : 'vCutWorld';
  sh.fragmentShader = lookup + '\n' + sh.fragmentShader
    .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      float fracture = fractureAt(${wp});`)
    .replace('#include <opaque_fragment>', `
      outgoingLight *= mix(vec3(1.0), vec3(0.10, 0.073, 0.058), fracture);
      #include <opaque_fragment>`);
}
