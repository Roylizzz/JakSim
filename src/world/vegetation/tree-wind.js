import { BufferGeometry, InstancedBufferAttribute } from 'three';

export function treeAspect(sample, park) {
  return park ? .88 + .25 * sample : .80 + .42 * sample;
}

// xy = horizontal impulse, z = arrival time. w: 1 elastic, 2 stripped,
// negative = uprooted, including vertical displacement into a crater.
// 3 + lag = stripped at z, roots give way at z + lag (no spring restart).
const vertex = `
  if (aTreePulse.w != 0.0 && (aTreePulse.w != 1.0 || uTreeTime - aTreePulse.z < 4.2)) {
    float age = max(0.0, uTreeTime - aTreePulse.z);
    bool delayed = aTreePulse.w >= 3.0;
    bool down = aTreePulse.w < 0.0 || delayed;
    float tip = down ? smoothstep(0.0, 1.12, age - max(0.0, aTreePulse.w - 3.0)) : 0.0;
    float spring = 0.0;
    if (age < 4.2) {
      float push = smoothstep(0.0, .24, age) * (1.0 - smoothstep(.32, 1.42, age));
      float rebound = max(0.0, age - .58);
      spring = (.94 * push - .54 * sin(5.8 * rebound) * exp(-1.02 * rebound))
        * (1.0 - smoothstep(3.4, 4.2, age));
    }
    vec3 p = mix(transformed, position, tip);
    if (down || aTreePulse.w > 1.5) {
      // Primary branch and its leaf cards share aPh.x. Trunks have phase 0.
      float failure = delayed ? tip : (down ? 1.0 : 0.0);
      bool snapped = aPh.x > 0.0 && fract(aPh.x * 0.73 + tp) < mix(0.26, 0.48, failure);
      #ifdef TREE_LEAF
        float loss = snapped ? 1.0 : mix(0.18, 0.42, failure);
      #else
        float loss = snapped ? 0.74 : 0.0;
      #endif
      p -= (position - aLeaf.xyz) * (loss * smoothstep(0.0, 0.36, age));
    }
    vec3 offset = im3 * p;
    // Rotate about the root instead of stretching the crown sideways.
    if (down || spring != 0.0) {
      float impulse = length(aTreePulse.xy);
      vec2 dir = aTreePulse.xy / max(impulse, .0001);
      float angle = mix(impulse * spring, 1.49, tip);
      float along = dot(dir, offset.xz);
      offset.xz += dir * ((cos(angle) - 1.0) * along + sin(angle) * offset.y);
      offset.y = cos(angle) * offset.y - sin(angle) * along;
      offset.y = mix(offset.y, max(0.04, offset.y), tip) + tip * min(0.0, aTreePulse.w + 1.0);
      #if defined(STANDARD) && !defined(FLAT_SHADED)
        vec3 n = transpose(mat3(viewMatrix)) * transformedNormal;
        float side = dot(dir, n.xz);
        n.xz += dir * ((cos(angle) - 1.0) * side + sin(angle) * n.y);
        n.y = cos(angle) * n.y - sin(angle) * side;
        transformedNormal = mat3(viewMatrix) * n;
        vNormal = normalize(transformedNormal);
      #endif
    }
    // Instance Y has an independent aspect scale. Undo each column separately.
    transformed = (transpose(im3) * offset) * vec3(isc2, 1.0 / max(dot(im3[1], im3[1]), 1e-4), isc2);
  }`;

// wrapSharedGeometry strips all shared VBOs on disposal. Only the pulse
// attribute belongs to these wrappers, not to the city-wide base geometry.
function disposePulse() {
  this.index = null;
  this.attributes = { aTreePulse: this.attributes.aTreePulse };
  BufferGeometry.prototype.dispose.call(this);
}

export function createTreeWind() {
  const clock = { value: 0 };
  const culled = new WeakSet(), city = new Map(), touched = new Set();
  const idle = new InstancedBufferAttribute(new Float32Array(4), 4, false, 1 << 24);

  function patch(shader) {
    shader.uniforms.uTreeTime = clock;
    shader.vertexShader = 'uniform float uTreeTime; attribute vec4 aTreePulse;\n' + shader.vertexShader;
  }

  // Tile and city buffers preserve append order through Stage 1. Keep two
  // integers per tree, never a second copy of transforms or species metadata.
  function add(tile, sp, id, citySlot) {
    tile.wind ??= new Map();
    if (!tile.wind.has(sp)) tile.wind.set(sp, { slots: [] });
    tile.wind.get(sp).slots.push(id, citySlot);
  }

  function allocate(batch) {
    const attr = new InstancedBufferAttribute(new Float32Array(batch.meshes[0].count * 4), 4);
    if (batch.attr) attr.array.set(batch.attr.array);
    batch.attr = attr;
    for (const mesh of batch.meshes) {
      mesh.geometry.setAttribute('aTreePulse', attr);
      mesh.geometry.userData.disposeIdle = mesh.geometry.dispose;
      mesh.geometry.dispose = disposePulse;
    }
    touched.add(batch);
  }

  function bind(batch, meshes) {
    batch.meshes = meshes;
    if (batch.attr) allocate(batch);
    else for (const mesh of meshes) mesh.geometry.setAttribute('aTreePulse', idle);
  }

  function bindCity(sp, meshes) {
    if (!city.has(sp)) city.set(sp, {});
    bind(city.get(sp), meshes);
  }

  function bindTile(tile, sp) {
    const batch = tile.wind.get(sp);
    batch.city = city.get(sp);
    bind(batch, [...tile.nearBySp.get(sp).meshes, ...tile.farBySp.get(sp).meshes]);
  }

  function write(batch, slot, x, z, time, mode) {
    if (!batch.attr) allocate(batch);
    const a = batch.attr;
    a.setXYZW(slot, x, z, time, mode);
    a.addUpdateRange(slot * 4, 4);
    a.needsUpdate = true;
  }

  function pulse(batch, slot, x, z, time, mode) {
    write(batch, slot, x, z, time, mode);
    write(batch.city, batch.slots[slot * 2 + 1], x, z, time, mode);
  }

  function reset() {
    clock.value = 0;
    for (const batch of touched) {
      for (const mesh of batch.meshes) {
        const g = mesh.geometry, { attributes, index } = g;
        g.dispose();
        g.attributes = attributes;
        g.index = index;
        g.dispose = g.userData.disposeIdle;
        g.userData.disposeIdle = undefined;
        g.setAttribute('aTreePulse', idle);
      }
      batch.attr = null;
    }
    touched.clear();
  }

  return { vertex, patch, add, bindTile, bindCity, culled, pulse, clock, reset };
}
