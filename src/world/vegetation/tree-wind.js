import { BufferGeometry, InstancedBufferAttribute } from 'three';

export function treeAspect(sample, park) {
  return park ? .88 + .25 * sample : .80 + .42 * sample;
}

// xy = horizontal impulse (or inward dir * speed when void-pulled), z = arrival time.
// w: 1 elastic, 2 stripped, negative (-1..-499) = uprooted with crater drop,
// -500..-4999 = GPU uproot+fly into active uVoidDome, <= -5000 = permanently absorbed,
// 3 + lag = stripped at z, roots give way at z + lag (no spring restart).
const vertex = `
  if (aTreePulse.w <= -5000.0) {
    transformed = vec3(0.0, -9999.0, 0.0);
  } else if (aTreePulse.w <= -500.0) {
    float _vAge = max(0.0, uTreeTime - aTreePulse.z);
    float _vSpd = clamp(length(aTreePulse.xy), 0.4, 8.0);
    vec2 _vDirFb = aTreePulse.xy / max(length(aTreePulse.xy), 1e-4);
    bool _vFound = false;
    vec3 _vCore = ip + vec3(_vDirFb.x * 80.0, 12.0, _vDirFb.y * 80.0);
    float _vRx = 18.0;
    float _vSwirl = 0.0;
    #ifdef TREE_VOID_PULL
    float _vBestD = 1e9;
    for (int _vi = 0; _vi < 2; _vi++) {
      if (_vi >= uVoidCount) break;
      vec4 _vd = uVoidDome[_vi], _vp = uVoidParam[_vi];
      if (_vd.w > 0.2 && _vp.y > 0.01) {
        float _dd = length(_vd.xz - ip.xz);
        if (_dd < _vBestD) {
          _vBestD = _dd;
          _vFound = true;
          _vCore = vec3(_vd.x, _vd.y + _vp.x * 0.44, _vd.z);
          _vRx = _vd.w;
          _vSwirl = _vp.z;
        }
      }
    }
    #endif
    if (_vFound) {
      vec3 _toD = _vCore - ip;
      float _d0 = max(1.0, length(_toD.xz));
      vec2 _dir = _toD.xz / _d0;
      float _prog = clamp(pow(_vAge * _vSpd * (0.96 + 76.0 / max(14.0, _d0)), 1.42), 0.0, 1.2);
      if (_prog >= 0.96 || _d0 * (1.0 - _prog) < _vRx * 0.90) {
        transformed = vec3(0.0, -9999.0, 0.0);
      } else {
        float _p01 = clamp(_prog, 0.0, 1.0);
        vec3 _off = im3 * position;
        float _ang = _p01 * (2.2 + 2.8 * fract(tp * 7.3 + 0.37));
        float _al = dot(_dir, _off.xz);
        float _ca = cos(_ang), _sa = sin(_ang);
        _off.xz += _dir * ((_ca - 1.0) * _al + _sa * _off.y);
        _off.y = _ca * _off.y - _sa * _al;
        vec3 _d3 = normalize(_toD + vec3(0.0, 6.0, 0.0));
        float _proj = dot(_off, _d3);
        vec3 _perp = _off - _d3 * _proj;
        float _stretch = 1.0 + 2.6 * _p01 * _p01;
        float _pinch = mix(1.0, 0.14, smoothstep(0.40, 0.98, _p01));
        _off = _d3 * (_proj * _stretch) + _perp * _pinch;
        float _arcY = sin(_p01 * 3.14159) * clamp(_d0 * 0.16, 4.5, 34.0);
        float _swAng = _p01 * (1.0 - 0.35 * _p01) * clamp(_vSwirl, -0.85, 0.85) * 2.6;
        float _sc = cos(_swAng), _ss = sin(_swAng);
        vec2 _rad = ip.xz - _vCore.xz;
        vec2 _rotR = vec2(_rad.x * _sc - _rad.y * _ss, _rad.x * _ss + _rad.y * _sc) * (1.0 - _p01);
        _off += vec3(_toD.x + _rotR.x, _toD.y * _p01 + _arcY, _toD.z + _rotR.y);
        transformed = (transpose(im3) * _off) * vec3(isc2, 1.0 / max(dot(im3[1], im3[1]), 1e-4), isc2);
      }
    } else if (_vAge > 0.25) {
      transformed = vec3(0.0, -9999.0, 0.0);
    } else {
      float _tipFb = smoothstep(0.0, 0.92, _vAge);
      vec3 _off = im3 * position;
      float _al = dot(_vDirFb, _off.xz);
      float _ca = cos(1.49 * _tipFb), _sa = sin(1.49 * _tipFb);
      _off.xz += _vDirFb * ((_ca - 1.0) * _al + _sa * _off.y);
      _off.y = max(0.04, _ca * _off.y - _sa * _al);
      transformed = (transpose(im3) * _off) * vec3(isc2, 1.0 / max(dot(im3[1], im3[1]), 1e-4), isc2);
    }
  } else if (aTreePulse.w != 0.0 && (aTreePulse.w != 1.0 || uTreeTime - aTreePulse.z < 4.2)) {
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
