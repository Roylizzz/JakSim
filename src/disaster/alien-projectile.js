import * as THREE from 'three';

export const MAX_GRADE_PROJECTILES = 2;
const CORE_SCALE = 0.92;
const _Z = new THREE.Vector3(0, 0, 1);
const _DIR = new THREE.Vector3();

// Matches the asymmetric velocity-aligned teardrop SDF in pipeline.js renderSingularityProjectile.
// Keeps the opaque depth-writing proxy tucked strictly inside the analytic silhouette so 3D fluid
// and transparent VFX occlude cleanly with zero duplicate rim mesh or sphere-ball artifacts.
const PROXY_VERT = `
  uniform vec4 uMorph; // (stretch, transScale, taper, baseRadius * CORE_SCALE)
  void main() {
    float u = position.z; // [-1, +1], +1 = leading nose along velocity dir
    float stretch = max(0.35, uMorph.x);
    float trans = max(0.18, uMorph.y);
    float taper = clamp(uMorph.z, 0.0, 0.92);
    float r = max(0.01, uMorph.w);
    float asym = mix(1.0, (0.58 + 0.42 * u) * (1.0 - 0.22 * (1.0 - u)), taper);
    float zTail = u < 0.0 ? u * (1.0 + 0.28 * taper) : u;
    vec3 p = vec3(position.x * trans * asym, position.y * trans * asym, zTail * stretch) * r;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const PROXY_FRAG = `
  void main() {
    gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
  }
`;

// GRADE layout per slot:
//   uRiftProj[2i]     = [x, y, z, radius] (radius 0 = inactive or post-impact wake-only)
//   uRiftProj[2i + 1] = [dirX, dirY, dirZ, wakeLen]
//   uRiftProjMorph[i] = [stretch, transScale, taperOrBaseR, wakeEnv]
// GRADE draws the single authoritative anti-aliased asymmetric teardrop SDF, crimson Fresnel rim,
// anisotropic lensing, and swept spatial distortion wake.
export function createSingularityProjectiles(ctx, scope) {
  const coreGeo = scope.trackGeometry(new THREE.SphereGeometry(1, 24, 16));
  const group = new THREE.Group();
  group.name = 'disaster-alien-projectiles';
  group.userData.dyn = true;

  const slots = [];
  for (let i = 0; i < MAX_GRADE_PROJECTILES; i++) {
    const uniforms = { uMorph: { value: new THREE.Vector4(1, 1, 0, 0) } };
    const coreMat = scope.trackMaterial(new THREE.ShaderMaterial({
      name: 'disaster-alien-projectile-core-mat',
      uniforms,
      vertexShader: PROXY_VERT,
      fragmentShader: PROXY_FRAG,
      depthWrite: true,
      depthTest: true,
      toneMapped: false,
      fog: false,
    }));
    const core = new THREE.Mesh(coreGeo, coreMat);
    core.name = 'disaster-alien-projectile';
    core.userData.dyn = true;
    core.castShadow = false;
    core.receiveShadow = false;
    core.frustumCulled = false;
    core.renderOrder = 37;
    core.visible = false;
    group.add(core);
    slots.push({ core, uniforms });
  }

  if (ctx.scene) {
    ctx.scene.add(group);
    scope.trackCleanup(() => group.removeFromParent());
  }

  function gradeUniforms() {
    const u = ctx.GRADE?.uniforms;
    return {
      proj: u?.uRiftProj?.value || null,
      morph: u?.uRiftProjMorph?.value || null,
    };
  }

  function clearSlot(proj, morph, i) {
    if (proj) {
      proj[i * 2].set(0, 0, 0, 0);
      proj[i * 2 + 1].set(0, 0, 0, 0);
    }
    if (morph && morph[i]) morph[i].set(1, 1, 0, 0);
    const s = slots[i];
    s.core.visible = false;
    s.uniforms.uMorph.value.set(1, 1, 0, 0);
  }

  function resolveDir(p, st, fallbackTx, fallbackTy, fallbackTz) {
    let dx = Number.isFinite(p.dirX) ? p.dirX : (p.vx || 0);
    let dy = Number.isFinite(p.dirY) ? p.dirY : (p.vy || 0);
    let dz = Number.isFinite(p.dirZ) ? p.dirZ : (p.vz || 0);
    let len = Math.hypot(dx, dy, dz);
    if (!(len > 1e-4)) {
      dx = p.vx || 0; dy = p.vy || 0; dz = p.vz || 0;
      len = Math.hypot(dx, dy, dz);
    }
    if (!(len > 1e-4)) {
      const ox = st?.muzzle?.x ?? p.x ?? 0;
      const oy = st?.muzzle?.y ?? p.y ?? 0;
      const oz = st?.muzzle?.z ?? p.z ?? 0;
      dx = (p.tx ?? fallbackTx ?? ox) - ox;
      dy = (p.ty ?? fallbackTy ?? oy) - oy;
      dz = (p.tz ?? fallbackTz ?? oz) - oz;
      len = Math.hypot(dx, dy, dz);
    }
    if (len > 1e-4 && Number.isFinite(len)) return [dx / len, dy / len, dz / len];
    return [0, -1, 0];
  }

  function sync(units) {
    const { proj, morph } = gradeUniforms();
    let slot = 0;
    const n = units ? units.length : 0;
    for (let i = 0; i < n && slot < MAX_GRADE_PROJECTILES; i++) {
      const u = units[i];
      const st = u?.rig?.state ?? u?.state ?? u;
      const p = st?.projectile;
      if (!p) continue;
      const compressing = !p.active && st?.phase === 'CHARGING' && (st.coreCompressK || 0) > 0.01;
      const wakeOnly = !p.active && !compressing && (p.wakeEnv || 0) > 0.005 && (p.wakeLen || 0) > 0.5;
      if (!p.active && !compressing && !wakeOnly) continue;

      const r = wakeOnly ? 0 : p.radius;
      const px = compressing ? (st.muzzle?.x ?? p.x) : p.x;
      const py = compressing ? (st.muzzle?.y ?? p.y) : p.y;
      const pz = compressing ? (st.muzzle?.z ?? p.z) : p.z;
      if ((!wakeOnly && !(r > 0)) || !Number.isFinite(px + py + pz)) continue;

      const [dx, dy, dz] = resolveDir(p, st, st?.attackPoint?.x, st?.attackPoint?.y, st?.attackPoint?.z);
      const wake = !compressing && Number.isFinite(p.wakeLen) && p.wakeLen > 0 ? p.wakeLen : 0;
      const stretch = Number.isFinite(p.stretch) && p.stretch > 0 ? p.stretch : (p.active ? 1.0 : 1.0);
      const trans = Number.isFinite(p.transScale) && p.transScale > 0 ? p.transScale : 1.0;
      const taper = Number.isFinite(p.taper) ? p.taper : 0.0;
      const wakeEnv = Number.isFinite(p.wakeEnv) ? p.wakeEnv : (p.active && wake > 0 ? 1.0 : 0.0);
      const baseR = Number.isFinite(p.baseRadius) && p.baseRadius > 0 ? p.baseRadius : Math.max(2.0, r || 4.0);

      if (proj) {
        proj[slot * 2].set(px, py, pz, r);
        proj[slot * 2 + 1].set(dx, dy, dz, wake);
      }
      if (morph && morph[slot]) {
        // When wakeOnly (r == 0), z carries baseR so the snapping wake preserves exact capsule width.
        morph[slot].set(stretch, trans, wakeOnly ? baseR : taper, wakeEnv);
      }
      const s = slots[slot];
      if (!wakeOnly) {
        s.core.position.set(px, py, pz);
        _DIR.set(dx, dy, dz);
        s.core.quaternion.setFromUnitVectors(_Z, _DIR);
        s.uniforms.uMorph.value.set(stretch, trans, taper, r * CORE_SCALE);
        s.core.visible = true;
      } else {
        s.core.visible = false;
        s.uniforms.uMorph.value.set(1, 1, 0, 0);
      }
      slot++;
    }
    for (let i = slot; i < MAX_GRADE_PROJECTILES; i++) clearSlot(proj, morph, i);
    return slot;
  }

  function reset() {
    const { proj, morph } = gradeUniforms();
    for (let i = 0; i < MAX_GRADE_PROJECTILES; i++) clearSlot(proj, morph, i);
  }

  scope.trackCleanup(reset);

  return { sync, reset, group, slots };
}
