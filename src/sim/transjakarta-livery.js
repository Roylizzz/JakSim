import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { assetManager } from '../core/asset-manager.js';

/**
 * TransJakarta Real Official Vector Fleet Livery, Route LED Matrix & Dwell Lighting System
 *
 * Uses ONE shared 2048x1536 official baked vector atlas (`public/logos/tj-bus-albedo.png` &
 * `tj-bus-emissive.png`) rasterized from verified Wikimedia Commons `TransJakarta_Logo.svg`
 * & `JakLingko.svg` across 6 authentic Jakarta BRT fleet liveries:
 *   Row 0: Classic Royal Blue-White Articulated BRT (Koridor 1 BLOK M - KOTA, Scania K320IA)
 *   Row 1: EV Bus Listrik Electric Blue-White (Koridor 2 PULOGADUNG - MONAS, Zhongtong EV)
 *   Row 2: Bus Pink Khusus Wanita (Koridor 1 BLOK M - KOTA, TJ-477)
 *   Row 3: Metrotrans Coral-Orange White (Koridor 9 PINANG RANTI - PLUIT, Laksana Cityline 2)
 *   Row 4: Classic Royal Blue-White West Corridor (Koridor 3 KALIDERES - MONAS, MYS-21308)
 *   Row 5: BYD K9 Mint-Teal EV Bus Listrik #INTEGRASI (Koridor 6 RAGUNAN - MONAS, MYS-22339)
 *
 * Tectonic Host Mapping:
 *   - Side livery sits cleanly on the solid painted lower waist (Y=0.65..1.71) BETWEEN real
 *     3D recessed BRT sliding doors and BELOW exposed 3D glossy panoramic windows!
 *   - Compact glowing amber/red LED side route box sits cleanly in the lower front window pane.
 *   - Large official TransJakarta branding strip sits flush on the aerodynamic roof cowling
 *     so elevated diorama views immediately display the real TransJakarta emblem & wordmark!
 */

const N_ROWS = 6;

export const TJ_FLEET_PALETTE = [
  new THREE.Color('#0E58BC'), // Row 0: Classic Royal Blue BRT
  new THREE.Color('#1168DB'), // Row 1: EV Bus Listrik Electric Blue
  new THREE.Color('#D94B9A'), // Row 2: Bus Pink Khusus Wanita
  new THREE.Color('#E64A28'), // Row 3: Metrotrans Coral Orange
  new THREE.Color('#0C4FA8'), // Row 4: Classic Royal Blue West Corridor
  new THREE.Color('#00C49A'), // Row 5: BYD K9 Mint-Teal EV Bus Listrik #INTEGRASI
];

/* Helper to build a UV-mapped quad with local v in [0,1] (mapped to row in shader) & doorMask in aDoor */
function makeDecalQuad(w, h, u0, u1, v0, v1, rx, ry, rz, tx, ty, tz, isDoor = 0) {
  const g = new THREE.PlaneGeometry(w, h).toNonIndexed();
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const lu = uv.getX(i), lv = uv.getY(i);
    uv.setXY(i, u0 + lu * (u1 - u0), v0 + lv * (v1 - v0));
  }
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  g.translate(tx, ty, tz);
  const n = g.attributes.position.count;
  const dm = new Float32Array(n);
  dm.fill(isDoor);
  g.setAttribute('aDoor', new THREE.BufferAttribute(dm, 1));
  return g;
}

/* Atlas horizontal UV regions (2048px wide):
   SIDE WAIST: [0.002 .. 0.498]  (0..1024px)
   FRONT:      [0.502 .. 0.686]  (1024..1408px) -> LED v:[0.665..0.960], Nose Logo v:[0.355..0.630], Plate v:[0.045..0.305]
   REAR:       [0.690 .. 0.872]  (1408..1792px) -> LED v:[0.680..0.955], Rear Logo v:[0.265..0.638], Plate v:[0.035..0.235]
   ROOF STRIP: [0.878 .. 0.958]  (1792..1968px) -> official TransJakarta logo rotated along bus length!
   DOOR GLOW:  [0.964 .. 0.996]  (1968..2048px)
*/

function buildBusDecalGeoFront() {
  const parts = [];
  /* 1) Left & Right LOWER WAIST livery panels (X=[-2.62..+2.94], Y=[0.65..1.71]) cleanly BELOW 3D glass & BETWEEN 3D BRT doors! */
  parts.push(makeDecalQuad(5.56, 1.06, 0.002, 0.498, 0.01, 0.99, 0, 0, 0, 0.16, 1.18, 1.305, 0));
  parts.push(makeDecalQuad(5.56, 1.06, 0.002, 0.498, 0.01, 0.99, 0, Math.PI, 0, 0.16, 1.18, -1.305, 0));
  /* 2) Compact glowing amber/red side LED destination plaque nestled in lower glass pane (leaving 90% of 3D reflective glass exposed!) */
  parts.push(makeDecalQuad(1.68, 0.25, 0.507, 0.680, 0.668, 0.960, 0, 0, 0, 0.28, 1.98, 1.302, 0));
  parts.push(makeDecalQuad(1.68, 0.25, 0.507, 0.680, 0.668, 0.960, 0, Math.PI, 0, 0.28, 1.98, -1.302, 0));
  /* 3) Large official TransJakarta logo strip flush on top of aerodynamic roof cowling (Y=3.612) */
  parts.push(makeDecalQuad(1.30, 4.35, 0.878, 0.958, 0.02, 0.98, -Math.PI * 0.5, -Math.PI * 0.5, 0, 0.56, 3.612, 0, 0));
  /* 4) Front raked glowing LED destination brow (+X=4.73, tilted rz=0.13 matching glossy panoramic windshield!) */
  parts.push(makeDecalQuad(2.04, 0.34, 0.506, 0.682, 0.665, 0.960, 0, Math.PI * 0.5, 0.13, 4.735, 2.86, 0, 0));
  /* 5) Front charcoal nose fascia with crisp white official TransJakarta logo & fleet code (+X=4.875) */
  parts.push(makeDecalQuad(1.64, 0.32, 0.503, 0.685, 0.355, 0.630, 0, Math.PI * 0.5, 0, 4.875, 1.16, 0, 0));
  /* 6) Front yellow commercial license plate (+X=4.875) */
  parts.push(makeDecalQuad(0.72, 0.21, 0.535, 0.652, 0.045, 0.305, 0, Math.PI * 0.5, 0, 4.875, 0.72, 0, 0));
  return mergeGeometries(parts);
}

function buildBusDecalGeoRear() {
  const parts = [];
  /* 1) Left & Right LOWER WAIST livery panels (X=[-4.17..+2.25], Y=[0.65..1.71]) cleanly BELOW 3D glass & behind rear 3D BRT door! */
  parts.push(makeDecalQuad(6.42, 1.06, 0.002, 0.498, 0.01, 0.99, 0, 0, 0, -0.96, 1.18, 1.305, 0));
  parts.push(makeDecalQuad(6.42, 1.06, 0.002, 0.498, 0.01, 0.99, 0, Math.PI, 0, -0.96, 1.18, -1.305, 0));
  /* 2) Rear roof cowling official TransJakarta branding strip (Y=3.612) */
  parts.push(makeDecalQuad(1.26, 3.60, 0.878, 0.958, 0.02, 0.98, -Math.PI * 0.5, -Math.PI * 0.5, 0, 0.68, 3.612, 0, 0));
  /* 3) Rear upper glowing LED route display (-X=-4.645) */
  parts.push(makeDecalQuad(1.88, 0.32, 0.695, 0.868, 0.680, 0.955, 0, -Math.PI * 0.5, 0, -4.645, 2.84, 0, 0));
  /* 4) Rear deck HUGE official TransJakarta logo + Call Center 1500-102 (-X=-4.655) */
  parts.push(makeDecalQuad(1.96, 0.56, 0.690, 0.872, 0.265, 0.638, 0, -Math.PI * 0.5, 0, -4.655, 1.62, 0, 0));
  /* 5) Rear yellow commercial license plate (-X=-4.660) */
  parts.push(makeDecalQuad(0.68, 0.20, 0.728, 0.836, 0.035, 0.235, 0, -Math.PI * 0.5, 0, -4.660, 0.78, 0, 0));
  return mergeGeometries(parts);
}

function buildBusDoorGlowGeoFront() {
  const parts = [];
  /* Warm boarding doorway glow strips aligned exactly to exposed 3D BRT doors (dx=+3.68 & dx=-3.48)! */
  for (const sd of [-1, 1]) {
    parts.push(makeDecalQuad(0.98, 1.92, 0.964, 0.996, 0.05, 0.95, 0, sd > 0 ? 0 : Math.PI, 0, 3.68, 1.78, sd * 1.325, 1));
    parts.push(makeDecalQuad(1.36, 1.92, 0.964, 0.996, 0.05, 0.95, 0, sd > 0 ? 0 : Math.PI, 0, -3.48, 1.78, sd * 1.325, 1));
  }
  return mergeGeometries(parts);
}

function buildBusDoorGlowGeoRear() {
  const parts = [];
  for (const sd of [-1, 1]) {
    parts.push(makeDecalQuad(1.36, 1.92, 0.964, 0.996, 0.05, 0.95, 0, sd > 0 ? 0 : Math.PI, 0, 3.28, 1.78, sd * 1.325, 1));
  }
  return mergeGeometries(parts);
}

export function createTransJakartaLiverySystem(ctx, maxBuses, slabClip) {
  const { patch, renderer, rep, scene } = ctx;
  const SLAB_CLIP = slabClip || ctx.SLAB_CLIP;
  const loader = new THREE.TextureLoader();
  const maxAniso = renderer ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 8;
  const albedoTex = loader.load(assetManager.resolveUrl('logos/tj-bus-albedo.png'));
  albedoTex.colorSpace = THREE.SRGBColorSpace;
  albedoTex.anisotropy = maxAniso;
  albedoTex.needsUpdate = true;

  const emissiveTex = loader.load(assetManager.resolveUrl('logos/tj-bus-emissive.png'));
  emissiveTex.anisotropy = Math.min(4, maxAniso);
  emissiveTex.needsUpdate = true;

  /* 1) Strictly OPAQUE PBR livery wrap (zero transparent queue sorting bugs, zero depth z-fighting!) */
  const mat = patch(new THREE.MeshStandardMaterial({
    map: albedoTex,
    emissiveMap: emissiveTex,
    emissive: new THREE.Color('#000000'),
    emissiveIntensity: 1.0,
    roughness: 0.24,
    metalness: 0.10,
    transparent: false,
    depthWrite: true,
    polygonOffset: true,
    polygonOffsetFactor: 0,
    polygonOffsetUnits: -5,
    clippingPlanes: SLAB_CLIP,
    clipShadows: false,
  }), 'tjLivery', sh => {
    sh.vertexShader = rep(sh.vertexShader, '#include <common>', `#include <common>
      attribute vec2 aLivery;
      varying vec2 vAtlasUv;
      varying float vBusY;`);
    sh.vertexShader = rep(sh.vertexShader, '#include <uv_vertex>', `#include <uv_vertex>
      vBusY = position.y;
      float _row = clamp(floor(aLivery.x + 0.5), 0.0, ${(N_ROWS - 1).toFixed(1)});
      float _vIn = mix(0.008, 0.992, uv.y);
      vAtlasUv = vec2(uv.x, (1.0 - (_row + 1.0) / ${N_ROWS.toFixed(1)}) + _vIn / ${N_ROWS.toFixed(1)});`);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <common>', `#include <common>
      varying vec2 vAtlasUv;
      varying float vBusY;`);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <map_fragment>', `#ifdef USE_MAP
      vec4 sampledDiffuseColor = texture2D( map, vAtlasUv );
      diffuseColor *= sampledDiffuseColor;
      #endif
      float _tjWet = wetAt(vWPos.xz);
      float _tjSpray = (1.0 - smoothstep(0.35, 1.15, vBusY)) * _tjWet * 0.14;
      diffuseColor.rgb *= (1.0 - 0.13 * _tjWet - _tjSpray);`);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      float _tjRain = rainAt(vWPos.xz);
      roughnessFactor = mix(roughnessFactor, mix(0.13, 0.19, clamp(_tjRain, 0.0, 1.0)), _tjWet * 0.72);`);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#ifdef USE_EMISSIVEMAP
      vec4 emissiveColor = texture2D( emissiveMap, vAtlasUv );
      /* ONLY glowing dot-matrix LED destinations emit; calibrated so white bus body never blows out at night! */
      float _tjLed = max(smoothstep(0.05, 0.65, uNight), overcastAt(vWPos.xz) * 0.45);
      totalEmissiveRadiance = emissiveColor.rgb * mix(0.55, 3.00, _tjLed) + diffuseColor.rgb * (0.01 + 0.12 * uNight);
      #endif`);
  });

  /* 2) Separate depthWrite:false semi-transparent warm boarding glow (rendered ONLY for actively dwelling buses!) */
  const doorMat = patch(new THREE.MeshStandardMaterial({
    map: albedoTex,
    emissiveMap: emissiveTex,
    emissive: new THREE.Color('#000000'),
    emissiveIntensity: 1.0,
    roughness: 0.4,
    metalness: 0.0,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: 0,
    polygonOffsetUnits: -6,
    clippingPlanes: SLAB_CLIP,
    clipShadows: false,
  }), 'tjDoorGlow', sh => {
    sh.vertexShader = rep(sh.vertexShader, '#include <common>', `#include <common>
      attribute vec2 aLivery;
      varying float vDwell;
      varying vec2 vAtlasUv;`);
    sh.vertexShader = rep(sh.vertexShader, '#include <uv_vertex>', `#include <uv_vertex>
      vDwell = aLivery.y;
      float _row = clamp(floor(aLivery.x + 0.5), 0.0, ${(N_ROWS - 1).toFixed(1)});
      float _vIn = mix(0.008, 0.992, uv.y);
      vAtlasUv = vec2(uv.x, (1.0 - (_row + 1.0) / ${N_ROWS.toFixed(1)}) + _vIn / ${N_ROWS.toFixed(1)});`);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <common>', `#include <common>
      varying float vDwell;
      varying vec2 vAtlasUv;`);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <map_fragment>', `#ifdef USE_MAP
      if (vDwell < 0.03) discard;
      vec4 sampledDiffuseColor = texture2D( map, vAtlasUv );
      diffuseColor *= sampledDiffuseColor;
      diffuseColor.a *= vDwell * 0.72;
      #endif`);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#ifdef USE_EMISSIVEMAP
      vec4 emissiveColor = texture2D( emissiveMap, vAtlasUv );
      totalEmissiveRadiance = emissiveColor.rgb * vDwell * (0.95 + 2.1 * uNight);
      #endif`);
  });

  const geoF = buildBusDecalGeoFront();
  const geoR = buildBusDecalGeoRear();
  const geoDF = buildBusDoorGlowGeoFront();
  const geoDR = buildBusDoorGlowGeoRear();
  const attrF = new THREE.InstancedBufferAttribute(new Float32Array(maxBuses * 2), 2);
  const attrR = new THREE.InstancedBufferAttribute(new Float32Array(maxBuses * 2), 2);
  const attrDF = new THREE.InstancedBufferAttribute(new Float32Array(maxBuses * 2), 2);
  const attrDR = new THREE.InstancedBufferAttribute(new Float32Array(maxBuses * 2), 2);
  attrF.setUsage(THREE.DynamicDrawUsage);
  attrR.setUsage(THREE.DynamicDrawUsage);
  attrDF.setUsage(THREE.DynamicDrawUsage);
  attrDR.setUsage(THREE.DynamicDrawUsage);
  geoF.setAttribute('aLivery', attrF);
  geoR.setAttribute('aLivery', attrR);
  geoDF.setAttribute('aLivery', attrDF);
  geoDR.setAttribute('aLivery', attrDR);

  const frontMesh = new THREE.InstancedMesh(geoF, mat, maxBuses);
  const rearMesh = new THREE.InstancedMesh(geoR, mat, maxBuses);
  const frontDoorMesh = new THREE.InstancedMesh(geoDF, doorMat, maxBuses);
  const rearDoorMesh = new THREE.InstancedMesh(geoDR, doorMat, maxBuses);
  for (const m of [frontMesh, rearMesh]) {
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.count = 0;
    m.frustumCulled = false;
    m.castShadow = false;
    m.receiveShadow = true;
    m.userData.dyn = true;
    scene.add(m);
  }
  for (const m of [frontDoorMesh, rearDoorMesh]) {
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.count = 0;
    m.frustumCulled = false;
    m.castShadow = false;
    m.receiveShadow = false;
    m.userData.dyn = true;
    m.renderOrder = 2;
    scene.add(m);
  }

  let _nDF = 0;
  let _nDR = 0;

  /* Geographically authentic TransJakarta fleet distribution by corridor/zone (6 real liveries!) */
  function pickLiveryForPos(x, z, rng) {
    const r = rng();
    /* South / SCBD / Kuningan / Ragunan axis (z > 2200) -> BYD Mint EV + Classic Blue + Metrotrans */
    if (z > 2200) {
      if (r < 0.34) return 0; // Classic Royal Blue 1 BLOK M - KOTA
      if (r < 0.60) return 5; // BYD K9 Mint-Teal EV #INTEGRASI (Koridor 6 / 1)
      if (r < 0.78) return 1; // EV Bus Listrik Electric Blue
      if (r < 0.90) return 2; // Bus Pink Wanita
      return 3;               // Metrotrans
    }
    /* West corridors (Grogol / Tanjung Duren / Roxy / Tomang: x < -1400) -> Koridor 3 & Koridor 9 heavy */
    if (x < -1400) {
      if (r < 0.36) return 4; // Classic Blue Koridor 3 KALIDERES - MONAS
      if (r < 0.64) return 3; // Metrotrans Koridor 9 PINANG RANTI - PLUIT
      if (r < 0.80) return 1; // EV Bus Listrik
      if (r < 0.92) return 5; // BYD K9 Mint EV
      return 0;               // Classic Blue Koridor 1
    }
    /* East corridors (Gambir / Juanda / Balai Kota / Istiqlal: x > -220) -> Koridor 2 EV + Classic heavy */
    if (x > -220) {
      if (r < 0.36) return 1; // EV Bus Listrik Koridor 2 PULOGADUNG - MONAS
      if (r < 0.64) return 0; // Classic Blue
      if (r < 0.80) return 5; // BYD K9 Mint EV #INTEGRASI
      if (r < 0.90) return 3; // Metrotrans
      return 2;               // Bus Pink
    }
    /* Central Thamrin - Monas - Bundaran HI spine -> Koridor 1 Classic + EV Bus Listrik + BYD Mint + Bus Pink! */
    if (r < 0.36) return 0; // Classic Royal Blue 1 BLOK M - KOTA
    if (r < 0.58) return 1; // EV Bus Listrik
    if (r < 0.74) return 5; // BYD K9 Mint-Teal EV #INTEGRASI
    if (r < 0.86) return 2; // Bus Pink Khusus Wanita
    if (r < 0.94) return 3; // Metrotrans
    return 4;               // Classic Blue Koridor 3
  }

  function updateBusFront(idx, mat4, rowIdx, dwellGlow) {
    if (idx < 0 || idx >= maxBuses) return;
    frontMesh.setMatrixAt(idx, mat4);
    attrF.array[idx * 2] = rowIdx;
    attrF.array[idx * 2 + 1] = dwellGlow;
    if (dwellGlow > 0.03 && _nDF < maxBuses) {
      frontDoorMesh.setMatrixAt(_nDF, mat4);
      attrDF.array[_nDF * 2] = rowIdx;
      attrDF.array[_nDF * 2 + 1] = dwellGlow;
      _nDF++;
    }
  }

  function updateBusRear(idx, mat4, rowIdx, dwellGlow) {
    if (idx < 0 || idx >= maxBuses) return;
    rearMesh.setMatrixAt(idx, mat4);
    attrR.array[idx * 2] = rowIdx;
    attrR.array[idx * 2 + 1] = dwellGlow;
    if (dwellGlow > 0.03 && _nDR < maxBuses) {
      rearDoorMesh.setMatrixAt(_nDR, mat4);
      attrDR.array[_nDR * 2] = rowIdx;
      attrDR.array[_nDR * 2 + 1] = dwellGlow;
      _nDR++;
    }
  }

  function _upload(attr, count) {
    attr.clearUpdateRanges();
    attr.addUpdateRange(0, count * attr.itemSize);
    attr.needsUpdate = true;
  }

  function finalize(nF, nR, show) {
    const cf = show ? Math.min(nF, maxBuses) : 0;
    const cr = show ? Math.min(nR, maxBuses) : 0;
    const cdf = show ? Math.min(_nDF, maxBuses) : 0;
    const cdr = show ? Math.min(_nDR, maxBuses) : 0;
    _nDF = 0;
    _nDR = 0;

    frontMesh.count = cf;
    rearMesh.count = cr;
    frontMesh.visible = cf > 0;
    rearMesh.visible = cr > 0;
    if (cf > 0) {
      _upload(frontMesh.instanceMatrix, cf);
      _upload(attrF, cf);
    }
    if (cr > 0) {
      _upload(rearMesh.instanceMatrix, cr);
      _upload(attrR, cr);
    }

    frontDoorMesh.count = cdf;
    rearDoorMesh.count = cdr;
    frontDoorMesh.visible = cdf > 0;
    rearDoorMesh.visible = cdr > 0;
    if (cdf > 0) {
      _upload(frontDoorMesh.instanceMatrix, cdf);
      _upload(attrDF, cdf);
    }
    if (cdr > 0) {
      _upload(rearDoorMesh.instanceMatrix, cdr);
      _upload(attrDR, cdr);
    }
  }

  return { frontMesh, rearMesh, frontDoorMesh, rearDoorMesh, pickLiveryForPos, updateBusFront, updateBusRear, finalize };
}
