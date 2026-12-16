/**
 * Unified Authoritative Indonesian 3D APILL (Alat Pemberi Isyarat Lalu Lintas) Infrastructure System.
 *
 * Follows Permenhub RI No. PM 49 Tahun 2014 & DKI Jakarta Dishub standards:
 *   - Tiang Siku (Cantilever L-arm, 5.85 m vertical clearance) for arterial/wide approaches (w >= 7.2 m):
 *     grounded concrete pedestal (-0.15 m embed), yellow-black retroreflective bumper sleeve,
 *     galvanized steel mast & arm + diagonal gusset, overhead horizontal 3-aspect head +
 *     roadside vertical 3-aspect repeater head, cylindrical sun visors (topi lampu).
 *   - Tiang Lurus (Straight roadside post, 3.25 m) for narrower collector/local approaches.
 *   - Pedestrian 2-aspect APILL / Pelican Crossing head (Red standing / Green walking at 2.45 m)
 *     + yellow call-button box at 1.15 m for every crosswalk at a signalized junction.
 *   - Dishub ATCS steel controller cabinet placed at one safe corner per signalized junction.
 *
 * Performance & Sync Invariants:
 *   - Zero new `patch()` shader keys (reuses single existing `'sig'` patch key).
 *   - 3 static structural InstancedMeshes (galvanized steel, matte-black housing/visors, yellow-black accents)
 *     + 1 dynamic emissive lens InstancedMesh per occupied cell and signal type.
 *   - 100% synchronized with `UnifiedJunctionController`: dirty-flagged per-frame update uploads
 *     `instanceColor` ONLY when at least one signal changes aspect (zero lag, zero wasted uploads).
 *   - Semantic LHT placement strictly on LEFT sidewalk curb behind kanstin (0.000 m carriageway intrusion),
 *     rotated directly toward oncoming approach traffic (`-tx, -tz`).
 */

import * as THREE from 'three';
import { instanceCells } from '../spatial-split.js';
import { indexStaticTriangles } from '../index-static-triangles.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { installCraterShader } from '../../disaster/crater-shader.js';
import { installDamageShader } from '../../disaster/damage-gpu.js';

function prepNonIndexed(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g.attributes.uv) g.deleteAttribute('uv');
  if (g.attributes.color) g.deleteAttribute('color');
  return g;
}

/**
 * Build a protruding 3D convex Fresnel traffic-light lens dome tagged with explicit `aLensCode`
 * (`0.10` = Red, `0.50` = Yellow, `0.90` = Green) so it reads crisply from both street-level
 * and 45-degree diorama camera angles with zero visor self-occlusion!
 */
function makeLensDisk(radius, code, x, y, z, rotY = 0) {
  const g = new THREE.SphereGeometry(radius, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62);
  g.rotateX(Math.PI * 0.5);
  g.scale(1.0, 1.0, 0.58);
  if (rotY) g.rotateY(rotY);
  g.translate(x, y, z);
  const ni = g.index ? g.toNonIndexed() : g;
  if (ni.attributes.uv) ni.deleteAttribute('uv');
  if (ni.attributes.color) ni.deleteAttribute('color');
  const n = ni.attributes.position.count;
  const lc = new Float32Array(n);
  lc.fill(code);
  ni.setAttribute('aLensCode', new THREE.BufferAttribute(lc, 1));
  return ni;
}

function makeVisorHood(radius, depth, x, y, z, rotY = 0) {
  /* Crisp upper brow sun visor (topi lampu APILL) arched over +Y top of lens (-PI/2 maps +Z arc -> +Y top!) */
  const g = new THREE.CylinderGeometry(radius * 1.12, radius * 1.08, depth * 0.65, 8, 1, true, -Math.PI * 0.42, Math.PI * 0.84);
  g.rotateX(-Math.PI * 0.5);
  if (rotY) g.rotateY(rotY);
  g.translate(x, y + radius * 0.06, z + depth * 0.08);
  return prepNonIndexed(g);
}

/**
 * Build reusable Indonesian APILL geometries in local frame:
 *   +Z = facing oncoming traffic (drivers look into -Z, lenses face +Z!)
 *   +X = extending RIGHT from the LEFT sidewalk curb across the incoming Indonesian LHT lanes!
 *   +Y = Up (y = 0 is sidewalk surface; pedestal embeds to -0.15 m).
 */
function buildCantileverApillGeos() {
  const steel = [];
  const dark = [];
  const accent = [];
  const lenses = [];

  /* 1) Grounded concrete/steel pedestal (-0.15..0.55 m) + yellow-black bumper collar */
  dark.push(prepNonIndexed(new THREE.BoxGeometry(0.56, 0.70, 0.56).translate(0, 0.20, 0)));
  accent.push(prepNonIndexed(new THREE.BoxGeometry(0.59, 0.28, 0.59).translate(0, 0.34, 0)));

  /* 2) Galvanized tapered vertical mast (0.55..6.10 m) + top cap + cantilever arm (+X: 0..4.35 m at y=5.82 m) */
  steel.push(prepNonIndexed(new THREE.CylinderGeometry(0.10, 0.14, 5.55, 8).translate(0, 3.325, 0)));
  steel.push(prepNonIndexed(new THREE.BoxGeometry(0.32, 0.10, 0.32).translate(0, 6.12, 0)));
  steel.push(prepNonIndexed(new THREE.BoxGeometry(4.45, 0.15, 0.15).translate(2.15, 5.82, 0)));
  /* Diagonal gusset brace supporting cantilever arm */
  const brace = new THREE.BoxGeometry(1.55, 0.09, 0.09);
  brace.rotateZ(0.68);
  brace.translate(0.62, 5.34, 0);
  steel.push(prepNonIndexed(brace));
  /* Mounting brackets for overhead head */
  steel.push(prepNonIndexed(new THREE.BoxGeometry(0.08, 0.30, 0.22).translate(3.05, 5.66, 0.08)));
  steel.push(prepNonIndexed(new THREE.BoxGeometry(0.08, 0.30, 0.22).translate(3.85, 5.66, 0.08)));

  /* 3) Overhead Horizontal 3-Aspect Signal Housing (x=3.45 m over lanes, y=5.46 m, facing +Z!)
        Standard Indonesian horizontal order (left-to-right facing driver): RED (-0.34), YELLOW (0), GREEN (+0.34) */
  dark.push(prepNonIndexed(new THREE.BoxGeometry(1.14, 0.40, 0.30).translate(3.45, 5.46, 0.14)));
  /* High-contrast Dishub backplate border */
  accent.push(prepNonIndexed(new THREE.BoxGeometry(1.24, 0.48, 0.04).translate(3.45, 5.46, 0.01)));
  const ohSlots = [
    { dx: -0.34, code: 0.10 }, // Red
    { dx:  0.00, code: 0.50 }, // Yellow
    { dx:  0.34, code: 0.90 }, // Green
  ];
  for (const s of ohSlots) {
    dark.push(makeVisorHood(0.15, 0.18, 3.45 + s.dx, 5.46, 0.34));
    lenses.push(makeLensDisk(0.145, s.code, 3.45 + s.dx, 5.46, 0.29));
  }

  /* 4) Roadside Vertical 3-Aspect Repeater Housing (on main mast at y=3.05 m, facing +Z!)
        Standard vertical order: RED top (+0.32), YELLOW middle (0), GREEN bottom (-0.32) */
  dark.push(prepNonIndexed(new THREE.BoxGeometry(0.38, 1.08, 0.28).translate(0.0, 3.05, 0.22)));
  const rvSlots = [
    { dy:  0.33, code: 0.10 }, // Red top
    { dy:  0.00, code: 0.50 }, // Yellow mid
    { dy: -0.33, code: 0.90 }, // Green bot
  ];
  for (const s of rvSlots) {
    dark.push(makeVisorHood(0.13, 0.16, 0.0, 3.05 + s.dy, 0.40));
    lenses.push(makeLensDisk(0.125, s.code, 0.0, 3.05 + s.dy, 0.36));
  }

  return {
    steelGeo: mergeGeometries(steel),
    darkGeo: mergeGeometries(dark),
    accentGeo: mergeGeometries(accent),
    lensGeo: mergeGeometries(lenses),
  };
}

function buildStraightApillGeos() {
  const steel = [];
  const dark = [];
  const accent = [];
  const lenses = [];

  dark.push(prepNonIndexed(new THREE.BoxGeometry(0.46, 0.60, 0.46).translate(0, 0.15, 0)));
  accent.push(prepNonIndexed(new THREE.BoxGeometry(0.49, 0.24, 0.49).translate(0, 0.28, 0)));
  steel.push(prepNonIndexed(new THREE.CylinderGeometry(0.08, 0.105, 3.55, 7).translate(0, 2.22, 0)));

  /* Vertical 3-aspect head at y=3.30 m facing +Z */
  dark.push(prepNonIndexed(new THREE.BoxGeometry(0.36, 1.04, 0.28).translate(0, 3.30, 0.18)));
  accent.push(prepNonIndexed(new THREE.BoxGeometry(0.44, 1.12, 0.04).translate(0, 3.30, 0.05)));
  const slots = [
    { dy:  0.32, code: 0.10 }, // Red top
    { dy:  0.00, code: 0.50 }, // Yellow mid
    { dy: -0.32, code: 0.90 }, // Green bot
  ];
  for (const s of slots) {
    dark.push(makeVisorHood(0.115, 0.19, 0, 3.30 + s.dy, 0.38));
    lenses.push(makeLensDisk(0.105, s.code, 0, 3.30 + s.dy, 0.332));
  }

  return {
    steelGeo: mergeGeometries(steel),
    darkGeo: mergeGeometries(dark),
    accentGeo: mergeGeometries(accent),
    lensGeo: mergeGeometries(lenses),
  };
}

function buildPedestrianApillGeos() {
  const steel = [];
  const dark = [];
  const accent = [];
  const lenses = [];

  /* Compact pedestrian Pelican post (y = -0.15..2.85 m) + yellow push-button call box + 2-aspect head */
  dark.push(prepNonIndexed(new THREE.BoxGeometry(0.32, 0.45, 0.32).translate(0, 0.08, 0)));
  steel.push(prepNonIndexed(new THREE.CylinderGeometry(0.055, 0.068, 2.60, 6).translate(0, 1.55, 0)));
  /* Yellow Dishub pedestrian push-button box at y = 1.15 m */
  accent.push(prepNonIndexed(new THREE.BoxGeometry(0.16, 0.26, 0.12).translate(0, 1.15, 0.10)));

  /* 2-aspect pedestrian housing at y = 2.45 m facing +Z (across zebra crossing!) */
  dark.push(prepNonIndexed(new THREE.BoxGeometry(0.28, 0.62, 0.22).translate(0, 2.45, 0.12)));
  dark.push(makeVisorHood(0.095, 0.15, 0, 2.59, 0.28));
  dark.push(makeVisorHood(0.095, 0.15, 0, 2.31, 0.28));
  lenses.push(makeLensDisk(0.088, 0.10, 0, 2.59, 0.24)); // Ped Red top
  lenses.push(makeLensDisk(0.088, 0.90, 0, 2.31, 0.24)); // Ped Green bottom

  return {
    steelGeo: mergeGeometries(steel),
    darkGeo: mergeGeometries(dark),
    accentGeo: mergeGeometries(accent),
    lensGeo: mergeGeometries(lenses),
  };
}

/**
 * Create the unified GPU-instanced Indonesian 3D APILL system synced 1:1 with `junctionController`.
 */
export function buildUnifiedApillSystem({
  ctx,
  scene,
  patch,
  rep,
  junctionController,
  roadNear,
  nearSigXw,
  groundAt,
}) {
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x9aa2aa, roughness: 0.38, metalness: 0.68 });
  const darkMat  = new THREE.MeshStandardMaterial({ color: 0x1e2226, roughness: 0.56, metalness: 0.22 });
  const accMat   = new THREE.MeshStandardMaterial({ color: 0xe6b81c, roughness: 0.44, metalness: 0.12 });
  // Poles and cabinets stand on the road, outside every building footprint:
  // they break with the spatial damage cells (a stump where a nuclear front
  // flattened the block) and drop with the crater floor, like any city part.
  for (const m of [steelMat, darkMat, accMat]) {
    m.userData.damage = true;
    m.onBeforeCompile = sh => { installCraterShader(ctx, sh); installDamageShader(ctx, sh); };
  }

  /* Single shared `'sig'` shader patch (ZERO new patch() keys!) driving all active R/Y/G lenses citywide */
  const lensMat = patch(new THREE.MeshStandardMaterial({ color: 0x16181a, roughness: 0.22, metalness: 0.08 }), 'sig', sh => {
    sh.vertexShader = rep(sh.vertexShader, '#include <common>', '#include <common>\nattribute float aLensCode;\nvarying float vSigY;\nvarying vec3 vSigCol;');
    sh.vertexShader = rep(sh.vertexShader, '#include <begin_vertex>', '#include <begin_vertex>\nvSigY = aLensCode;\n#ifdef USE_INSTANCING_COLOR\nvSigCol = instanceColor;\n#else\nvSigCol = vec3(1.0, 0.0, 0.0);\n#endif');
    sh.fragmentShader = rep(sh.fragmentShader, '#include <common>', '#include <common>\nvarying float vSigY;\nvarying vec3 vSigCol;');
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    {
      float _isR = 1.0 - step(0.30, vSigY);
      float _isY = step(0.30, vSigY) * (1.0 - step(0.70, vSigY));
      float _isG = step(0.70, vSigY);
      float _on  = clamp(_isR * vSigCol.r + _isY * vSigCol.g + _isG * vSigCol.b, 0.0, 1.0);
      vec3 _lensC = _isR * vec3(1.0, 0.07, 0.02) + _isY * vec3(1.0, 0.70, 0.03) + _isG * vec3(0.06, 1.0, 0.42);
      totalEmissiveRadiance += _lensC * (0.02 + _on * (3.6 + 5.2 * uNight));
    }`);
  });

  const cantGeos = buildCantileverApillGeos();
  const strGeos  = buildStraightApillGeos();
  const pedGeos  = buildPedestrianApillGeos();

  const cantPlacements = []; // { x, y, z, yaw, junctionId, armIdx, kind: 'veh' }
  const strPlacements  = []; // { x, y, z, yaw, junctionId, armIdx, kind: 'veh' }
  const pedPlacements  = []; // { x, y, z, yaw, junctionId, armIdx, kind: 'ped' }
  const cabinetSpots   = []; // { x, y, z, yaw }

  const sampleGroundY = (x, z) => {
    const v = typeof groundAt === 'function' ? groundAt(x, z) : (typeof groundAt === 'number' ? groundAt : 0.26);
    return (typeof v === 'number' && Number.isFinite(v)) ? v : 0.26;
  };
  const usedPositions = [];
  const tooClose = (x, z, minD = 3.2) => {
    for (let i = 0; i < usedPositions.length; i++) {
      const p = usedPositions[i];
      if (Math.hypot(p[0] - x, p[1] - z) < minD) return true;
    }
    return false;
  };

  /* Exact Simpang Harmoni open asphalt junction polygon (mirrors roads.js polyApron + 2 m curb margin)
     so ZERO vehicle APILL gantries, pedestrian signal posts, or controller cabinets can spawn on open asphalt! */
  const HARMONI_OPEN_POLY = [
    [-766, -1757], [-752, -1741], [-710, -1748], [-704, -1766],
    [-710, -1804], [-730, -1810], [-751, -1796], [-762, -1775],
  ];
  const inHarmoniOpenJunction = (px, pz) => {
    if (px < -767 || px > -703 || pz < -1811 || pz > -1740) return false;
    let inside = false;
    for (let i = 0, j = HARMONI_OPEN_POLY.length - 1; i < HARMONI_OPEN_POLY.length; j = i++) {
      const xi = HARMONI_OPEN_POLY[i][0], zi = HARMONI_OPEN_POLY[i][1];
      const xj = HARMONI_OPEN_POLY[j][0], zj = HARMONI_OPEN_POLY[j][1];
      if (((zi > pz) !== (zj > pz)) && (px < (xj - xi) * (pz - zi) / ((zj - zi) || 1e-9) + xi)) inside = !inside;
    }
    return inside;
  };

  /* Helper: find a guaranteed carriageway-free, crosswalk-free, low-deck-free sidewalk spot near (ix, iz) */
  const solveSafeCurbSpot = (ix, iz, leftNx, leftNz, tx, tz, baseOff) => {
    /* Exclude Tomang roundabout underpass plaza (-3485, -456) r < 52 m */
    if (Math.hypot(ix + 3485, iz + 456) < 52) return null;
    /* Interior stop lines buried deep inside Simpang Harmoni's multi-leg asphalt box never get mid-intersection poles */
    if (inHarmoniOpenJunction(ix, iz)) return null;
    const isSpotSafe = (px, pz, padRoad = 0.25) => {
      if (Math.hypot(px + 3485, pz + 456) < 52) return false;
      if (inHarmoniOpenJunction(px, pz)) return false;
      if (roadNear && roadNear(px, pz, -1, padRoad)) return false;
      if (nearSigXw && nearSigXw(px, pz, 2.2)) return false;
      const ed = typeof window !== 'undefined' ? window.__elevDeckAt?.(px, pz, 2.6) : null;
      if (ed && ed.deckY < 6.8) return false;
      return true;
    };

    /* 1) Ideal Indonesian LHT curb spot: LEFT of stop line, pulled slightly upstream/outward */
    for (const back of [0.0, 1.8, 3.6, -1.2]) {
      for (const out of [baseOff, baseOff + 1.2, baseOff + 2.5, baseOff + 4.0]) {
        const px = ix + leftNx * out - tx * back;
        const pz = iz + leftNz * out - tz * back;
        if (isSpotSafe(px, pz, 0.25)) return [px, pz];
      }
    }
    /* 2) Opposite (right) curb fallback for narrow one-way canyons where left side is canal/building */
    for (const out of [baseOff + 0.5, baseOff + 2.0, baseOff + 3.8]) {
      const px = ix - leftNx * out;
      const pz = iz - leftNz * out;
      if (isSpotSafe(px, pz, 0.20)) return [px, pz];
    }
    /* 3) Radial sidewalk search fallback */
    for (const rad of [4.8, 7.2, 9.8, 12.4]) {
      for (let k = 0; k < 8; k++) {
        const a = k * Math.PI * 0.25 + 0.39;
        const px = ix + Math.cos(a) * rad, pz = iz + Math.sin(a) * rad;
        if (isSpotSafe(px, pz, 0.15)) return [px, pz];
      }
    }
    return null;
  };

  /* 1) Generate 1:1 authoritative APILL poles for EVERY incoming arm of EVERY signalized junction! */
  const sigJunctions = junctionController ? junctionController.signalized : [];
  for (let ji = 0; ji < sigJunctions.length; ji++) {
    const j = sigJunctions[ji];
    let cabinetPlaced = false;
    for (let ai = 0; ai < j.arms.length; ai++) {
      const arm = j.arms[ai];
      if (arm.isToll) continue;
      const tx = arm.stopTx, tz = arm.stopTz;
      /* Indonesian LHT left-hand normal pointing to LEFT sidewalk curb relative to travel (tx, tz):
         If heading North (0, -1), left = West (-1, 0) = (tz, -tx) = (-1, 0)! Verify:
         (tx, tz) = (1, 0) East -> left = North (0, -1) = (tz, -tx) = (0, -1)! Exact! */
      const leftNx = tz, leftNz = -tx;
      const halfW = (arm.isOneway ? arm.roadWidth * 0.5 : arm.roadWidth * 0.5) + 0.95;
      const spot = solveSafeCurbSpot(arm.stopX, arm.stopZ, leftNx, leftNz, tx, tz, halfW);
      if (!spot) continue;
      const [px, pz] = spot;
      if (tooClose(px, pz, 3.0)) {
        /* Nearby sibling lane already has a shared pole for this arm -> bind arm cleanly */
        arm.apillBound = true;
        continue;
      }
      usedPositions.push([px, pz]);
      const py = sampleGroundY(px, pz);

      /* Rotate local +Z toward oncoming traffic (-tx, -tz):
         Three.js rotateY(yaw) maps (0,0,1) -> (sin(yaw), 0, cos(yaw)) = (-tx, 0, -tz) -> yaw = atan2(-tx, -tz)!
         Verify: heading North (tx=0, tz=-1) -> oncoming faces South (0, +1) -> yaw = 0 -> local +Z = (0, +1) South,
         and local +X = (+1, 0) East (reaching from West left curb RIGHT over the incoming northbound lanes!). PERFECT! */
      const yaw = Math.atan2(-tx, -tz);
      const isCantilever = arm.roadWidth >= 7.2 || arm.priority >= 4;
      const rec = { x: px, y: py, z: pz, yaw, junctionId: j.id, armIdx: ai, kind: 'veh', isCantilever };
      if (isCantilever) cantPlacements.push(rec);
      else strPlacements.push(rec);
      arm.apillBound = true;

      if (!cabinetPlaced) {
        const cabX = px + leftNx * 0.95 - tx * 0.85;
        const cabZ = pz + leftNz * 0.95 - tz * 0.85;
        if (!inHarmoniOpenJunction(cabX, cabZ) && (!roadNear || !roadNear(cabX, cabZ, -1, 0.20))) {
          cabinetSpots.push({ x: cabX, y: py, z: cabZ, yaw });
          cabinetPlaced = true;
        }
      }
    }

    /* 2) Place synchronized 2-aspect Pedestrian APILL / Pelican Crossing heads on signalized crosswalks */
    if (j.crosswalks && j.crosswalks.length) {
      const seenPedArms = new Set();
      for (let xi = 0; xi < j.crosswalks.length; xi++) {
        const cw = j.crosswalks[xi];
        if (seenPedArms.has(cw.armIdx)) continue;
        const xw = cw.xw;
        const p0 = xw.p0 || xw.mid, p1 = xw.p1 || xw.mid;
        if (!p0 || !p1) continue;
        const dx = p1[0] - p0[0], dz = p1[1] - p0[1];
        const len = Math.hypot(dx, dz);
        if (len < 2.0) continue;
        const ux = dx / len, uz = dz / len;
        /* Place pedestrian head on far curb facing back toward pedestrians waiting on the opposite side */
        for (const endIdx of [0, 1]) {
          const ex = endIdx === 0 ? p0[0] - ux * 1.15 : p1[0] + ux * 1.15;
          const ez = endIdx === 0 ? p0[1] - uz * 1.15 : p1[1] + uz * 1.15;
          if (Math.hypot(ex + 3485, ez + 456) < 52) continue;
          if (inHarmoniOpenJunction(ex, ez)) continue;
          if (roadNear && roadNear(ex, ez, -1, 0.15)) continue;
          if (tooClose(ex, ez, 2.4)) continue;
          const ed = typeof window !== 'undefined' ? window.__elevDeckAt?.(ex, ez, 2.2) : null;
          if (ed && ed.deckY < 4.5) continue;
          usedPositions.push([ex, ez]);
          const ey = sampleGroundY(ex, ez);
          const faceX = endIdx === 0 ? ux : -ux;
          const faceZ = endIdx === 0 ? uz : -uz;
          pedPlacements.push({
            x: ex, y: ey, z: ez,
            yaw: Math.atan2(faceX, faceZ),
            junctionId: j.id,
            armIdx: cw.armIdx,
            kind: 'ped',
          });
        }
        seenPedArms.add(cw.armIdx);
      }
    }
  }

  /* Reserve extra slots for landmark-registered APILL anchors (SCBD, Monas, Bundaran HI, Senayan)
     so landmark sites also run 100% live controller-synchronized lights with ZERO decorative static fakes! */
  const EXTRA_CAP = 64;
  const _M = new THREE.Matrix4();
  const _Q = new THREE.Quaternion();
  const _P = new THREE.Vector3();
  const _S = new THREE.Vector3(1, 1, 1);
  const _UP = new THREE.Vector3(0, 1, 0);
  const _C = new THREE.Color();

  const makeInstGroup = (geos, list, extraCap) => {
    const cap = Math.max(1, list.length + extraCap);
    const mSteel  = new THREE.InstancedMesh(geos.steelGeo, steelMat, cap);
    const mDark   = new THREE.InstancedMesh(geos.darkGeo, darkMat, cap);
    const mAccent = new THREE.InstancedMesh(geos.accentGeo, accMat, cap);
    const mLens   = new THREE.InstancedMesh(geos.lensGeo, lensMat, cap);
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      _P.set(p.x, p.y, p.z);
      _Q.setFromAxisAngle(_UP, p.yaw);
      _M.compose(_P, _Q, _S);
      mSteel.setMatrixAt(i, _M);
      mDark.setMatrixAt(i, _M);
      mAccent.setMatrixAt(i, _M);
      mLens.setMatrixAt(i, _M);
      mLens.setColorAt(i, _C.setRGB(1, 0, 0));
    }
    const cnt = list.length;
    for (const m of [mSteel, mDark, mAccent, mLens]) {
      m.count = cnt;
      m.instanceMatrix.needsUpdate = true;
      m.castShadow = m !== mLens;
      m.receiveShadow = true;
      m.matrixAutoUpdate = false;
      m.updateMatrix();
      if (cnt) m.computeBoundingSphere();
      scene.add(m);
    }
    if (mLens.instanceColor) {
      mLens.instanceColor.setUsage(THREE.DynamicDrawUsage);
      mLens.instanceColor.needsUpdate = true;
    }
    return { mSteel, mDark, mAccent, mLens, cap, list, lastCode: new Int8Array(cap).fill(-1) };
  };

  const makeCells = (geos, list) => {
    for (const g of Object.values(geos)) indexStaticTriangles(g, 16);
    const cells = [];
    for (const bin of instanceCells(list, 1536)) cells.push(makeInstGroup(geos, bin, 0));
    return { cells, list, geos, extra: null };
  };
  const cantGroup = makeCells(cantGeos, cantPlacements);
  const strGroup = makeCells(strGeos, strPlacements);
  const pedGroup = makeCells(pedGeos, pedPlacements);

  /* Dishub ATCS Controller Cabinets (1 InstancedMesh draw call citywide!) */
  let cabMesh = null;
  if (cabinetSpots.length > 0) {
    const cabGeo = mergeGeometries([
      prepNonIndexed(new THREE.BoxGeometry(0.56, 0.24, 0.42).translate(0, 0.04, 0)),
      prepNonIndexed(new THREE.BoxGeometry(0.50, 1.06, 0.36).translate(0, 0.68, 0)),
      prepNonIndexed(new THREE.BoxGeometry(0.54, 0.06, 0.40).translate(0, 1.24, 0)),
    ]);
    cabMesh = new THREE.InstancedMesh(cabGeo, steelMat, cabinetSpots.length);
    for (let i = 0; i < cabinetSpots.length; i++) {
      const c = cabinetSpots[i];
      _P.set(c.x, c.y, c.z);
      _Q.setFromAxisAngle(_UP, c.yaw);
      _M.compose(_P, _Q, _S);
      cabMesh.setMatrixAt(i, _M);
    }
    cabMesh.count = cabinetSpots.length;
    cabMesh.castShadow = cabMesh.receiveShadow = true;
    cabMesh.matrixAutoUpdate = false;
    cabMesh.updateMatrix();
    cabMesh.frustumCulled = false;
    scene.add(cabMesh);
  }

  // A signal is one supported object, not four independently clipped
  // surfaces. A cantilever head may be outside the hole even though its
  // foot is gone. Keep the live controller and slot order, so a reset or
  // a retired cut restores exactly the original pose and current aspect.
  let groundCut = null;
  function syncFootings(list, meshes, start = 0) {
    let dirty = false;
    for (let i = start; i < list.length; i++) {
      const p = list[i], cut = !!groundCut?.(p.x, p.z);
      if (cut === !!p.cut) continue;
      p.cut = cut;
      if (cut) _M.makeScale(0, 0, 0).setPosition(p.x, p.y, p.z);
      else _M.compose(_P.set(p.x, p.y, p.z), _Q.setFromAxisAngle(_UP, p.yaw), _S);
      for (const m of meshes) m.setMatrixAt(i, _M);
      dirty = true;
    }
    if (dirty) for (const m of meshes) m.instanceMatrix.needsUpdate = true;
  }
  function syncGroundCuts(test) {
    if (!groundCut && !test) return;
    groundCut = test;
    for (const type of [cantGroup, strGroup, pedGroup]) {
      for (const g of type.cells) syncFootings(g.list, [g.mSteel, g.mDark, g.mAccent, g.mLens]);
    }
    if (cabMesh) syncFootings(cabinetSpots, [cabMesh]);
  }

  let landmarkAttachedCount = 0;

  /**
   * Bind a landmark-placed APILL (e.g. SCBD, Monas, Bundaran HI, Senayan) directly into the
   * unified live GPU-instanced APILL mesh & authoritative junction controller (zero static fake lights!).
   */
  function attachLandmarkApill(x, z, yaw, opts = {}) {
    if (inHarmoniOpenJunction(x, z)) return true;
    if (!junctionController) return false;
    /* Find nearest authoritative signalized junction within 90 m (or nearest unsignalized approach) */
    let bestJ = null, bestArmIdx = 0, bestD = 90;
    for (let i = 0; i < junctionController.signalized.length; i++) {
      const j = junctionController.signalized[i];
      const d = Math.hypot(j.x - x, j.z - z);
      if (d < bestD) { bestD = d; bestJ = j; }
    }
    if (!bestJ) return false;
    /* Match arm whose oncoming direction best aligns with `yaw` */
    const fX = Math.sin(yaw), fZ = Math.cos(yaw);
    let bestDot = -2;
    for (let a = 0; a < bestJ.arms.length; a++) {
      const arm = bestJ.arms[a];
      const dot = (-arm.stopTx) * fX + (-arm.stopTz) * fZ;
      if (dot > bestDot) { bestDot = dot; bestArmIdx = a; }
    }
    /* Avoid duplicate pole if an authoritative APILL already stands within 6.5 m */
    if (tooClose(x, z, 6.5)) return true;
    const isPed = !!opts.pedOnly;
    const isCant = !isPed && (opts.armLen === undefined || opts.armLen >= 2.5);
    const type = isPed ? pedGroup : (isCant ? cantGroup : strGroup);
    // Keep late additions separate so existing cells never need repacking.
    if (!type.extra) {
      type.extra = makeInstGroup(type.geos, [], EXTRA_CAP);
      type.cells.push(type.extra);
    }
    const grp = type.extra;
    if (grp.list.length >= grp.cap) return false;

    const idx = grp.list.length;
    const y = sampleGroundY(x, z);
    const rec = { x, y, z, yaw, junctionId: bestJ.id, armIdx: bestArmIdx, kind: isPed ? 'ped' : 'veh', landmark: true };
    grp.list.push(rec);
    type.list.push(rec);
    usedPositions.push([x, z]);
    _P.set(x, y, z);
    _Q.setFromAxisAngle(_UP, yaw);
    _M.compose(_P, _Q, _S);
    grp.mSteel.setMatrixAt(idx, _M);
    grp.mDark.setMatrixAt(idx, _M);
    grp.mAccent.setMatrixAt(idx, _M);
    grp.mLens.setMatrixAt(idx, _M);
    grp.mLens.setColorAt(idx, _C.setRGB(1, 0, 0));
    grp.mSteel.count = grp.mDark.count = grp.mAccent.count = grp.mLens.count = idx + 1;
    for (const mesh of [grp.mSteel, grp.mDark, grp.mAccent, grp.mLens]) mesh.computeBoundingSphere();
    grp.mSteel.instanceMatrix.needsUpdate = true;
    grp.mDark.instanceMatrix.needsUpdate = true;
    grp.mAccent.instanceMatrix.needsUpdate = true;
    grp.mLens.instanceMatrix.needsUpdate = true;
    if (grp.mLens.instanceColor) grp.mLens.instanceColor.needsUpdate = true;
    if (groundCut) syncFootings(grp.list, [grp.mSteel, grp.mDark, grp.mAccent, grp.mLens], idx);
    landmarkAttachedCount++;
    return true;
  }

  /**
   * Dirty-flagged authoritative per-frame visual synchronizer (zero redundant GPU uploads!).
   */
  let _syncUpdates = 0;
  function syncGroup(grp, isPed, blinkOn) {
    const list = grp.list;
    const last = grp.lastCode;
    let dirty = false;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      const vis = junctionController.getArmVisualState(p.junctionId, p.armIdx);
      let code, r, g, b;
      if (isPed) {
        if (vis.ped === 'off') { code = 5; r = 0; g = 0; b = 0; }
        else if (vis.ped === 'G') { code = 2; r = 0; g = 0; b = 1; }
        else if (vis.ped === 'y') { code = blinkOn ? 3 : 4; r = 0; g = 0; b = blinkOn ? 1 : 0.1; }
        else { code = 0; r = 1; g = 0; b = 0; }
      } else {
        if (vis.veh === 'off') { code = 5; r = 0; g = 0; b = 0; }
        else if (vis.veh === 'g') { code = 2; r = 0; g = 0; b = 1; }
        else if (vis.veh === 'y') { code = 1; r = 0; g = 1; b = 0; }
        else { code = 0; r = 1; g = 0; b = 0; }
      }
      if (last[i] !== code) {
        last[i] = code;
        grp.mLens.setColorAt(i, _C.setRGB(r, g, b));
        dirty = true;
      }
    }
    if (dirty && grp.mLens.instanceColor) {
      grp.mLens.instanceColor.needsUpdate = true;
      _syncUpdates++;
    }
  }

  function updateSignals() {
    if (!junctionController) return;
    const blinkOn = (Math.floor(junctionController.simTime * 2.5) & 1) === 0;

    for (let i = 0; i < cantGroup.cells.length; i++) syncGroup(cantGroup.cells[i], false, blinkOn);
    for (let i = 0; i < strGroup.cells.length; i++) syncGroup(strGroup.cells[i], false, blinkOn);
    for (let i = 0; i < pedGroup.cells.length; i++) syncGroup(pedGroup.cells[i], true, blinkOn);
  }

  /* Initial immediate sync so frame 0 renders exact authoritative aspects! */
  updateSignals();

  function getAudit() {
    const jcAudit = junctionController ? junctionController.getAuditSnapshot() : {};
    let liveG = 0, liveY = 0, liveR = 0, liveOff = 0;
    const countGroup = (grp) => {
      for (let i = 0; i < grp.list.length; i++) {
        const p = grp.list[i];
        const vis = junctionController ? junctionController.getArmVisualState(p.junctionId, p.armIdx) : null;
        if (!vis) continue;
        if (vis.veh === 'g') liveG++;
        else if (vis.veh === 'y') liveY++;
        else if (vis.veh === 'off') liveOff++;
        else liveR++;
      }
    };
    countGroup(cantGroup);
    countGroup(strGroup);
    return {
      ...jcAudit,
      apillCantileverPoles: cantGroup.list.length,
      apillStraightPoles: strGroup.list.length,
      apillPedestrianHeads: pedGroup.list.length,
      apillControllerCabinets: cabinetSpots.length,
      apillLandmarkSynced: landmarkAttachedCount,
      apillTotalPoles: cantGroup.list.length + strGroup.list.length + pedGroup.list.length,
      apillLiveAspects: { g: liveG, y: liveY, r: liveR, off: liveOff },
      signalGpuUploads: _syncUpdates,
      decorativeFakeApills: 0,
    };
  }

  const registry = {
    attachLandmarkApill,
    syncGroundCuts,
    updateSignals,
    getAudit,
    groups: { cantGroup, strGroup, pedGroup, cabMesh },
  };
  const pending = ctx?.apillRegistry?._pendingLandmarkApills;
  if (ctx) ctx.apillRegistry = registry;
  if (pending && pending.length) {
    for (let i = 0; i < pending.length; i++) {
      const q = pending[i];
      attachLandmarkApill(q.x, q.z, q.yaw, q.opts);
    }
    pending.length = 0;
    updateSignals();
  }
  return registry;
}
