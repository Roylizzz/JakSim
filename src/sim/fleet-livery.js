import * as THREE from 'three';
import { CAR_SPECS } from './car-bodies.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { assetManager } from '../core/asset-manager.js';

/**
 * Unified Jakarta Real-Brand Fleet Livery & Decal System
 *
 * Uses ONE shared 2048x2688 official vector atlas (`public/logos/fleet-livery-atlas.png`,
 * 21 authentic Indonesian fleet rows x 128px) and ONE shared PBR material (`fleetLivery`)
 * with per-instance row selection (`aFleetRow`) so thousands of moving Jakarta vehicles
 * display verified real logos & wraps at minimal draw-call & GPU cost:
 *   0: Pertamina Patra Niaga (truckTank)
 *   1: Pemprov DKI Dinas Lingkungan Hidup (truckSampah)
 *   2: Damkar Gulkarmat DKI Jakarta 112 (truckFire)
 *   3: Semen Indonesia SIG Dynamix Ready-Mix (truckMixer)
 *   4: JNE Express (truck / boxvan)
 *   5: J&T Express (truck / boxvan)
 *   6: Indomaret (truck / boxvan)
 *   7: Alfamart (truck / boxvan)
 *   8: Pos Indonesia POSIND (boxvan)
 *   9: Aqua (truck / boxvan)
 *  10: POLRI Korlantas Patwal 110 (patwal)
 *  11: Ambulans DKI Jakarta / PMI 119 + mirrored front ECNALUBMA (ambulance)
 *  12: Blue Bird Group Taxi (taxi)
 *  13: Jakarta Explorer TransJakarta Wisata Double-Decker BW4 (busDouble)
 *  14: PO Sinar Jaya Executive (busCoach)
 *  15: PO Rosalia Indah Executive Plus (busCoach)
 *  16: Perum DAMRI Bandara Soetta (busSingle)
 *  17: JakLingko Mikrotrans (mikro)
 *  18: Gojek GoSend/GoFood (motoOjol)
 *  19: Grab GrabFood/GrabExpress (motoOjol)
 *  20: ShopeeFood / SPX (motoOjol)
 */

const N_ROWS = 21;

/* Factory-matched body/chassis base colors per branded fleet row so surrounding paint never clashes with official wrap */
export const FLEET_BODY_COL = {
  3: new THREE.Color('#cc2028'),  // SIG Semen Indonesia Ready Mix
  4: new THREE.Color('#f2f4f7'),  // JNE Express
  5: new THREE.Color('#d62028'),  // J&T Express
  6: new THREE.Color('#f4f6f8'),  // Indomaret
  7: new THREE.Color('#d62228'),  // Alfamart
  8: new THREE.Color('#ec6814'),  // Pos Indonesia (POSIND)
  9: new THREE.Color('#eef6fc'),  // Aqua
  13: new THREE.Color('#d42228'), // Jakarta Explorer TransJakarta Wisata Double-Decker
  14: new THREE.Color('#f3f4f6'), // PO Sinar Jaya
  15: new THREE.Color('#b61e28'), // PO Rosalia Indah
  16: new THREE.Color('#103b7a'), // Perum DAMRI Bandara
};

function makeQuad(w, h, u0, u1, v0, v1, rx, ry, rz, tx, ty, tz) {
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
  return g;
}

/* Curved banner hugging elliptical tanker cylinder (centered along X, radius ry/rz) */
function makeCurvedTankBanner(len, cx, cy, ry, rz, ang0, ang1, sideSign, u0, u1, v0, v1, segs = 6) {
  const pos = [], uvs = [];
  const x0 = cx - len * 0.5, x1 = cx + len * 0.5;
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs, t1 = (i + 1) / segs;
    const a0 = ang0 + (ang1 - ang0) * t0;
    const a1 = ang0 + (ang1 - ang0) * t1;
    const y0 = cy + Math.sin(a0) * ry, z0 = sideSign * Math.cos(a0) * rz;
    const y1 = cy + Math.sin(a1) * ry, z1 = sideSign * Math.cos(a1) * rz;
    const vv0 = v0 + (v1 - v0) * t0, vv1 = v0 + (v1 - v0) * t1;
    if (sideSign > 0) {
      /* Facing +Z: left-to-right runs -X -> +X */
      pos.push(x0, y0, z0, x1, y0, z0, x1, y1, z1, x0, y0, z0, x1, y1, z1, x0, y1, z1);
      uvs.push(u0, vv0, u1, vv0, u1, vv1, u0, vv0, u1, vv1, u0, vv1);
    } else {
      /* Facing -Z: left-to-right runs +X -> -X */
      pos.push(x1, y0, z0, x0, y0, z0, x0, y1, z1, x1, y0, z0, x0, y1, z1, x1, y1, z1);
      uvs.push(u0, vv0, u1, vv0, u1, vv1, u0, vv0, u1, vv1, u0, vv1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.computeVertexNormals();
  return g;
}

/* Atlas horizontal UV slices per row:
   SIDE  = [0.002 .. 0.622]
   FRONT = [0.628 .. 0.809]
   REAR  = [0.816 .. 0.996]
*/
const U_SIDE  = [0.003, 0.622];
const U_FRONT = [0.628, 0.809];
const U_REAR  = [0.816, 0.996];

export function buildDecalGeos() {
  const G = {};

  /* 1. truckTank — Pertamina Patra Niaga curved elliptical tank banners + cab nose fascia + rear tank plate */
  {
    const p = [];
    for (const sd of [1, -1]) {
      p.push(makeCurvedTankBanner(4.76, -1.26, 2.08, 0.935, 1.172, -0.44, 0.56, sd, U_SIDE[0], U_SIDE[1], 0.04, 0.96, 6));
    }
    p.push(makeQuad(1.52, 0.28, U_FRONT[0], U_FRONT[1], 0.04, 0.96, 0, Math.PI * 0.5, 0, 3.93, 1.54, 0));
    p.push(makeQuad(1.22, 0.72, U_REAR[0], U_REAR[1], 0.04, 0.96, 0, -Math.PI * 0.5, 0, -4.24, 2.08, 0));
    G.truckTank = mergeGeometries(p);
  }

  /* 2. truckSampah — Pemprov DKI DLH compactor side panels + front cab fascia + sloped rear hopper */
  {
    const p = [];
    for (const sd of [1, -1]) {
      p.push(makeQuad(4.06, 0.78, U_SIDE[0], U_SIDE[1], 0.04, 0.96, 0, sd > 0 ? 0 : Math.PI, 0, -0.58, 2.12, sd * 1.215));
    }
    p.push(makeQuad(1.52, 0.28, U_FRONT[0], U_FRONT[1], 0.04, 0.96, 0, Math.PI * 0.5, 0, 3.93, 1.54, 0));
    p.push(makeQuad(1.72, 0.68, U_REAR[0], U_REAR[1], 0.04, 0.96, 0, -Math.PI * 0.5, -0.52, -3.84, 2.45, 0));
    G.truckSampah = mergeGeometries(p);
  }

  /* 3. truckFire — Damkar Gulkarmat DKI 112 rear apparatus header (zero overhang over pump bay!) + cab nose + rear 112 chevrons */
  {
    const p = [];
    for (const sd of [1, -1]) {
      p.push(makeQuad(3.94, 0.56, U_SIDE[0], U_SIDE[1], 0.04, 0.96, 0, sd > 0 ? 0 : Math.PI, 0, -1.91, 2.64, sd * 1.225));
    }
    p.push(makeQuad(1.56, 0.26, U_FRONT[0], U_FRONT[1], 0.04, 0.96, 0, Math.PI * 0.5, 0, 3.935, 1.58, 0));
    p.push(makeQuad(2.04, 0.78, U_REAR[0], U_REAR[1], 0.04, 0.96, 0, -Math.PI * 0.5, 0, -4.11, 2.18, 0));
    G.truckFire = mergeGeometries(p);
  }

  /* 4. truckMixer — SIG Dynamix Semen Indonesia curved drum wraps hugging inclined 16-seg drum + cab fascia */
  {
    const p = [];
    for (const sd of [1, -1]) {
      const cb = makeCurvedTankBanner(2.08, 0, 0, 1.225, 1.225, -0.26, 0.34, sd, U_SIDE[0], U_SIDE[1], 0.04, 0.96, 6);
      cb.rotateZ(-0.26);
      cb.translate(-0.78, 2.26, 0);
      p.push(cb);
    }
    p.push(makeQuad(1.52, 0.28, U_FRONT[0], U_FRONT[1], 0.04, 0.96, 0, Math.PI * 0.5, 0, 3.93, 1.54, 0));
    G.truckMixer = mergeGeometries(p);
  }

  /* 5. truck — Wingbox / Cargo Logistics (JNE / J&T / Indomaret / Alfamart / Aqua) */
  {
    const p = [];
    for (const sd of [1, -1]) {
      p.push(makeQuad(5.54, 1.56, U_SIDE[0], U_SIDE[1], 0.04, 0.96, 0, sd > 0 ? 0 : Math.PI, 0, -1.20, 2.24, sd * 1.268));
    }
    p.push(makeQuad(1.88, 0.44, U_FRONT[0], U_FRONT[1], 0.04, 0.96, 0, Math.PI * 0.5, 1.07, 2.66, 3.08, 0));
    p.push(makeQuad(2.24, 1.56, U_REAR[0], U_REAR[1], 0.04, 0.96, 0, -Math.PI * 0.5, 0, -4.135, 2.24, 0));
    G.truck = mergeGeometries(p);
  }

  /* 6. boxvan — Delivery Box Van (JNE / J&T / Indomaret / Alfamart / Pos Indonesia / Aqua) */
  {
    const p = [];
    for (const sd of [1, -1]) {
      p.push(makeQuad(3.16, 1.18, U_SIDE[0], U_SIDE[1], 0.04, 0.96, 0, sd > 0 ? 0 : Math.PI, 0, -0.82, 1.68, sd * 1.018));
    }
    p.push(makeQuad(1.42, 0.36, U_FRONT[0], U_FRONT[1], 0.04, 0.96, 0, Math.PI * 0.5, 1.00, 1.54, 2.30, 0));
    p.push(makeQuad(1.78, 1.24, U_REAR[0], U_REAR[1], 0.04, 0.96, 0, -Math.PI * 0.5, 0, -2.515, 1.68, 0));
    G.boxvan = mergeGeometries(p);
  }

  /* 7..9. Sedan patrol car, HiAce ambulance, taxi and ride-hailing cars: placed on the lofted bodies of car-bodies.js */
  const doors = (p, spec, w, h, x, y, u = U_SIDE, out = 0.008) => { for (const sd of [1, -1]) p.push(makeQuad(w, h, u[0], u[1], 0.04, 0.96, 0, sd > 0 ? 0 : Math.PI, 0, x, y, sd * (spec.side + out))); };
  const rearGlass = (p, spec, w, h, u) => {
    const i = spec.st.findIndex(q => q[5] === 'rg'), [x0, , y0] = spec.st[i], [x1, , y1] = spec.st[i + 1], a = Math.atan2(x1 - x0, y1 - y0);
    p.push(makeQuad(w, h, u[0], u[1], 0.04, 0.96, 0, -Math.PI * 0.5, -a, (x0 + x1) / 2 - Math.cos(a) * 0.02, (y0 + y1) / 2 + 0.035 + Math.sin(a) * 0.02, 0));
  };
  const hood = (p, w, h, x, y, u) => { const g = makeQuad(w, h, u[0], u[1], 0.04, 0.96, 0, 0, 0, 0, 0, 0); g.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0.14, 0), new THREE.Vector3(0.14, 1, 0))).translate(x, y, 0); p.push(g); };
  {
    const p = [], s = CAR_SPECS.patwal;
    doors(p, s, 2.06, 0.44, 0.0, 0.68); hood(p, 0.96, 0.34, 1.42, 1.0, U_FRONT);
    p.push(makeQuad(1.0, 0.24, U_REAR[0], U_REAR[1], 0.04, 0.96, 0, -Math.PI * 0.5, 0, -2.4, 0.9, 0));
    G.patwal = mergeGeometries(p);
  }
  {
    const p = [], s = CAR_SPECS.ambulance;
    doors(p, s, 2.5, 0.56, -0.2, 0.94, U_SIDE, 0.016); hood(p, 1.3, 0.34, 2.26, 1.17, U_FRONT);
    p.push(makeQuad(1.3, 0.42, U_REAR[0], U_REAR[1], 0.04, 0.96, 0, -Math.PI * 0.5, 0, -2.59, 1.08, 0));
    G.ambulance = mergeGeometries(p);
  }
  {
    const p = []; doors(p, CAR_SPECS.taxi, 1.7, 0.3, 0.0, 0.74);
    for (const [x, ry] of [[-0.052, Math.PI / 2], [-0.308, -Math.PI / 2]]) p.push(makeQuad(0.5, 0.15, U_FRONT[0], U_FRONT[1], 0.04, 0.96, 0, ry, 0, x, 1.81, 0));
    G.taxi = mergeGeometries(p);
  }
  for (const k of ['car', 'hatch']) { const p = [], s = CAR_SPECS[k]; doors(p, s, 0.84, 0.3, 0.42, 0.74, U_FRONT); rearGlass(p, s, 0.66, 0.24, U_REAR); G[k] = mergeGeometries(p); }

  /* 10. busDouble — Jakarta Explorer TransJakarta Wisata Double-Decker BW2/BW4 */
  {
    const p = [];
    for (const sd of [1, -1]) {
      p.push(makeQuad(10.60, 0.62, U_SIDE[0], U_SIDE[1], 0.04, 0.96, 0, sd > 0 ? 0 : Math.PI, 0, 0.0, 2.39, sd * 1.312));
    }
    p.push(makeQuad(2.08, 0.38, U_FRONT[0], U_FRONT[1], 0.04, 0.96, 0, Math.PI * 0.5, 0, 5.75, 2.38, 0));
    p.push(makeQuad(2.22, 0.96, U_REAR[0], U_REAR[1], 0.04, 0.96, 0, -Math.PI * 0.5, 0, -5.77, 2.12, 0));
    G.busDouble = mergeGeometries(p);
  }

  /* 11. busCoach — Indonesian Karoseri Jetbus SHD (PO Sinar Jaya / PO Rosalia Indah) */
  {
    const p = [];
    for (const sd of [1, -1]) {
      p.push(makeQuad(10.50, 1.12, U_SIDE[0], U_SIDE[1], 0.04, 0.96, 0, sd > 0 ? 0 : Math.PI, 0, -0.05, 1.56, sd * 1.325));
    }
    p.push(makeQuad(1.88, 0.30, U_FRONT[0], U_FRONT[1], 0.04, 0.96, 0, Math.PI * 0.5, 0.24, 5.60, 2.86, 0));
    p.push(makeQuad(2.16, 1.16, U_REAR[0], U_REAR[1], 0.04, 0.96, 0, -Math.PI * 0.5, 0, -5.77, 1.72, 0));
    G.busCoach = mergeGeometries(p);
  }

  /* 12. busSingle — Perum DAMRI Bandara Soetta / Low-Floor City Bus */
  {
    const p = [];
    for (const sd of [1, -1]) {
      p.push(makeQuad(10.50, 0.84, U_SIDE[0], U_SIDE[1], 0.04, 0.96, 0, sd > 0 ? 0 : Math.PI, 0, -0.04, 1.18, sd * 1.315));
    }
    p.push(makeQuad(1.88, 0.34, U_FRONT[0], U_FRONT[1], 0.04, 0.96, 0, Math.PI * 0.5, 0, 5.74, 2.94, 0));
    p.push(makeQuad(2.18, 0.98, U_REAR[0], U_REAR[1], 0.04, 0.96, 0, -Math.PI * 0.5, 0, -5.77, 1.62, 0));
    G.busSingle = mergeGeometries(p);
  }

  /* 13. mikro — JakLingko Mikrotrans */
  {
    const p = [];
    for (const sd of [1, -1]) {
      p.push(makeQuad(2.12, 0.48, U_SIDE[0], U_SIDE[1], 0.04, 0.96, 0, sd > 0 ? 0 : Math.PI, 0, 0.0, 0.86, sd * 0.925));
    }
    p.push(makeQuad(1.06, 0.24, U_FRONT[0], U_FRONT[1], 0.04, 0.96, 0, Math.PI * 0.5, 0, 0.69, 2.13, 0));
    p.push(makeQuad(1.36, 0.44, U_REAR[0], U_REAR[1], 0.04, 0.96, 0, -Math.PI * 0.5, 0, -2.37, 0.86, 0));
    G.mikro = mergeGeometries(p);
  }

  /* 14. motoOjol — Gojek / Grab / ShopeeFood Rear Insulated Thermal Delivery Box! */
  {
    const p = [];
    /* Left, right, back, and flat top lid faces of rear thermal box centered at (-0.64, 1.08, 0), size 0.46 x 0.46 x 0.48 */
    for (const sd of [1, -1]) {
      p.push(makeQuad(0.45, 0.36, U_REAR[0], U_REAR[1], 0.06, 0.94, 0, sd > 0 ? 0 : Math.PI, 0, -0.64, 1.09, sd * 0.256));
    }
    p.push(makeQuad(0.46, 0.36, U_REAR[0], U_REAR[1], 0.06, 0.94, 0, -Math.PI * 0.5, 0, -0.886, 1.09, 0));
    p.push(makeQuad(0.44, 0.42, U_FRONT[0], U_FRONT[1], 0.06, 0.94, -Math.PI * 0.5, Math.PI * 0.5, 0, -0.64, 1.368, 0));
    G.motoOjol = mergeGeometries(p);
  }

  return G;
}

export function createFleetLiverySystem(ctx, capacities, slabClip) {
  const { patch, rep, renderer, scene } = ctx;
  const SLAB_CLIP = slabClip || ctx.SLAB_CLIP;
  const albedoTex = new THREE.TextureLoader().load(assetManager.resolveUrl('logos/fleet-livery-atlas.png'));
  albedoTex.colorSpace = THREE.SRGBColorSpace;
  albedoTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  albedoTex.needsUpdate = true;

  /* ONE shared opaque PBR livery shader across all 14 Jakarta fleet classes! */
  const mat = patch(new THREE.MeshStandardMaterial({
    map: albedoTex,
    roughness: 0.28,
    metalness: 0.10,
    polygonOffset: true,
    polygonOffsetFactor: 0,
    polygonOffsetUnits: -6,
    clippingPlanes: SLAB_CLIP,
    clipShadows: false,
  }), 'fleetLivery', sh => {
    sh.vertexShader = rep(sh.vertexShader, '#include <common>', `#include <common>
      attribute float aFleetRow;
      varying vec2 vFleetUv;`);
    sh.vertexShader = rep(sh.vertexShader, '#include <uv_vertex>', `#include <uv_vertex>
      float _frow = clamp(floor(aFleetRow + 0.5), 0.0, ${(N_ROWS - 1).toFixed(1)});
      float _fv = mix(0.015, 0.985, uv.y);
      vFleetUv = vec2(uv.x, (1.0 - (_frow + 1.0) / ${N_ROWS.toFixed(1)}) + _fv / ${N_ROWS.toFixed(1)});`);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <common>', `#include <common>
      varying vec2 vFleetUv;`);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <map_fragment>', `#ifdef USE_MAP
      vec4 sampledDiffuseColor = texture2D( map, vFleetUv );
      diffuseColor *= sampledDiffuseColor;
      #endif
      float _flWet = wetAt(vWPos.xz);
      diffuseColor.rgb *= (1.0 - 0.14 * _flWet);`);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      float _flRain = rainAt(vWPos.xz);
      roughnessFactor = mix(roughnessFactor, mix(0.14, 0.22, clamp(_flRain, 0.0, 1.0)), _flWet * 0.72);`);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += diffuseColor.rgb * (0.02 + 0.14 * uNight);`);
  });

  const geos = buildDecalGeos();
  const keys = Object.keys(geos);
  const pools = {};
  for (const k of keys) {
    const cap = Math.max(8, capacities[k] || 64);
    const geo = geos[k];
    const rowAttr = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1);
    rowAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aFleetRow', rowAttr);
    const im = new THREE.InstancedMesh(geo, mat, cap);
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.count = 0;
    im.visible = false;
    im.frustumCulled = false;
    im.castShadow = false;
    im.receiveShadow = true;
    im.userData.dyn = true;
    im.renderOrder = 1;
    scene.add(im);
    pools[k] = { im, rowAttr, cap, n: 0 };
  }

  function pickFleetRow(sub, colHex, rng) {
    if (sub === 'truckTank') return 0;      // Pertamina Patra Niaga
    if (sub === 'truckSampah') return 1;    // Pemprov DKI DLH
    if (sub === 'truckFire') return 2;      // Damkar Gulkarmat DKI 112
    if (sub === 'truckMixer') return 3;     // SIG Semen Indonesia Ready Mix
    if (sub === 'patwal') return 10;        // POLRI Patwal 110
    if (sub === 'ambulance') return 11;     // Ambulans DKI / PMI 119
    if (sub === 'busDouble') return 13;     // Jakarta Explorer TransJakarta Wisata
    if (sub === 'busCoach') return rng() < 0.55 ? 14 : 15; // Sinar Jaya / Rosalia Indah
    if (sub === 'busSingle') return 16;     // Perum DAMRI Bandara
    if (sub === 'mikro') return 17;         // JakLingko Mikrotrans
    if (sub === 'taxi') {
      /* Only apply Bluebird wrap to Bluebird blue taxis (#1982d8); keep Green SM / Silverbird clean! */
      return colHex === '#1982d8' ? 12 : -1;
    }
    if (sub === 'car' || sub === 'hatch') { const r = rng(); return r < 0.12 ? 18 : r < 0.21 ? 19 : -1; } // GoCar / GrabCar door and rear-glass stickers
    if (sub === 'motoOjol') {
      /* Match real delivery brand to jacket color (orange -> ShopeeFood, green -> Gojek / Grab)! */
      if (colHex === '#ee4d2d' || colHex === '#f4b400') return 20;
      return rng() < 0.55 ? 18 : 19;
    }
    if (sub === 'truck') {
      const r = rng();
      if (r < 0.24) return 4; // JNE Express
      if (r < 0.46) return 5; // J&T Express
      if (r < 0.66) return 6; // Indomaret
      if (r < 0.84) return 7; // Alfamart
      return 9;               // Aqua
    }
    if (sub === 'boxvan') {
      const r = rng();
      if (r < 0.22) return 4; // JNE Express
      if (r < 0.42) return 5; // J&T Express
      if (r < 0.60) return 6; // Indomaret
      if (r < 0.76) return 7; // Alfamart
      if (r < 0.88) return 8; // Pos Indonesia
      return 9;               // Aqua
    }
    return -1;
  }

  function reset() {
    for (let i = 0; i < keys.length; i++) pools[keys[i]].n = 0;
  }

  function push(sub, mat4, rowIdx) {
    if (rowIdx < 0) return;
    const p = pools[sub];
    if (!p || p.n >= p.cap) return;
    p.im.setMatrixAt(p.n, mat4);
    p.rowAttr.array[p.n] = rowIdx;
    p.n++;
  }

  function finalize(show) {
    for (let i = 0; i < keys.length; i++) {
      const p = pools[keys[i]];
      const c = show ? p.n : 0;
      p.im.count = c;
      p.im.visible = c > 0;
      if (c > 0) {
        p.im.instanceMatrix.clearUpdateRanges();
        p.im.instanceMatrix.addUpdateRange(0, c * 16);
        p.im.instanceMatrix.needsUpdate = true;
        p.rowAttr.clearUpdateRanges();
        p.rowAttr.addUpdateRange(0, c);
        p.rowAttr.needsUpdate = true;
      }
    }
  }

  return { pools, pickFleetRow, reset, push, finalize };
}
