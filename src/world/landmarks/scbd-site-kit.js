import { PARK_APPROACHES, PARK_WALK_BOUNDS } from './scbd-promenade-plan.js';
import { SCBD_COURTS } from './scbd-court-ids.js';
import { buildScbdCourt } from './scbd-courts.js';
import { scbdPlantingMask } from '../vegetation/scbd-planting-mask.js';
import { parkVerge } from './scbd-lot8-planting.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PLINTH_EMBED_Y } from '../arch/tectonic-kernel.js';
import { mkCutoutWordmarkMat, mountLogoOnFrame } from './official-logos.js';
import { onParkWalk, putParkStreetEdges } from './scbd-park-streets.js';
import { createJakartaUrbanProps } from './jakarta-urban-props.js';

/**
 * SCBD 5-Pillar Regional Site & Environment Support Kit + 5-Stratum GPU-Instanced Tropical Softscape:
 * Strictly collision-guarded against ALL 307 OSM buildings (OCC), ALL vehicular roads (ROADS),
 * both SCBD Underpass trenches, and all synthetic SCBD pavilions (Habitat Park, ASHTA, Arcade).
 *
 * - Live Spatial Collision Guard + 2D Hash Grid (ZERO overlapping buildings/trees/props!)
 * - 5-Stratum GPU-Instanced Botanical Engine:
 *     1A) Tall Royal Palms (Roystonea regia, 14 arched fronds)
 *     1B) Mature Sprawling Trembesi / Angsana Canopy Trees (20 layered umbrella clusters + varied tropical greens)
 *     2)  Mid-Height Multi-Stem Sealing-Wax / Areca Palms (plazas + landmark sky-gardens)
 *     3)  Lush Multi-Lobe Tropical Bushes & Shrub Beds (Teh-tehan, Philodendron, Pucuk Merah crimson-tip, Bougainvillea accents)
 *     4)  Broad-Leaf Heliconia Clumps, Clipped Topiaries, Black Steel Tree Collars & Raised Travertine Planters
 * - OSM-Road-Driven Boulevard Trees, Continuous Sidewalk Bush Strips, SCBD LED Lamps, Benches, Bins & Hydrants
 * - Full Regional Coverage: Habitat Park, SCBD Park Lot 6-8, Pacific Place Sky-Garden, Capital Residence,
 *   Electronic City, East SCBD / Elysee / Kusuma Candra / H Club, Lot 17 Forest Belt, PCP, Equity, Discovery,
 *   Sequis, The Energy, Fairgrounds / ZORA, Bundaran SCBD, GrandLucky, District 8, ASHTA & Office 8!
 */
export function initScbdSiteKit(ctx, H) {
  const { frame, hollowParapet, edges } = ctx.LK;
  const {
    LMK, OCC = [], ROADS = [], REC = {}, addFeat, archSolidPBR,
    box, colorize, cyl, ext, inRing, patch, pts2, rep, scene,
  } = ctx;
  const {
    insetRing, matScbdDark, matScbdWhite, matScbdCream, matScbdSilver, matBlackGranite, matGreenTer,
    putFrame3DText, mat3DWhite, mat3DGold,
  } = H;
  const scbdSiteProps = createJakartaUrbanProps(ctx);

  ctx.CUSTOM_STERILE_RECTS = (ctx.CUSTOM_STERILE_RECTS || []).concat([
    [-2166, -2002, 4958, 5106], // Lot 17 North & South Mobility & Parking Hub
    [-1986, -1950, 5090, 5134], // 18 Parc Place Teardrop Roundabout
    [-2326, -2278, 4848, 4896], // District 8 Treasury/Langham Central Roundabout Plaza
    [-1700, -1626, 4584, 4708], // Lot 23 Surface Parking
  ]);
  ctx.state.EXTRA_TREES = ctx.state.EXTRA_TREES || [];
  const nativeBeds = scbdPlantingMask(ctx);
  const pushStage1Tree = (x, z, species = 'ketapang_tier', sc = 0.96, minDist = 7.2, { roadPad = 2.2, bldPad = 2.5, skipGuard = false, yBase = 0.08 } = {}) => {
    if (yBase <= 1 && (parkVerge(x,z) || nativeBeds.owns(x,z))) return false;
    if (!skipGuard) {
      if (hitsDrive(x, z, roadPad) || inBld(x, z, bldPad) || inParkingPoly(x, z, 1.8)) return false;
      if (!treeHash.tryInsert(x, z, minDist)) return false;
    }
    const r = h01(x, z, 77);
    const entry = [x, z, species, sc * (0.90 + r * 0.18), 0.9, yBase > 1.0 ? 3 : 2];
    if (yBase > 1.0) entry.push(yBase);
    ctx.state.EXTRA_TREES.push(entry);
    return true;
  };

  const fidKit = addFeat('m', {
    id: 'scbd_site_support_kit',
    n: 'SCBD Site & Environment Support Kit (Arkade BEJ, Gantry RPPJ, Pos Satpam, Planter & Lanskap Tropis Regional)',
    t: 'streetscape',
    h: 14,
    note: 'Ekosistem ruang publik SCBD 5-pilar regional: arkade pejalan kaki 145 m & Halte BEJ, 3 gantry RPPJ biru, pos satpam & kanopi membran, bollard berlampu, bangku & kafe alfresco, serta vegetasi tropis 5-lapis bebas tabrakan di seluruh kawasan SCBD.',
  }, [-2020, 4680], 16);

  /* =========================================================================
     0) MATHEMATICAL ZERO-OVERLAP COLLISION GUARD (ROADS + OCC + SYNTHETIC + HASH)
     ========================================================================= */
  const scbdDrives = ROADS.filter(rd => {
    const p0 = rd.pl?.p?.[0];
    return p0 && p0[0] >= -2600 && p0[0] <= -1600 && p0[1] >= 4340 && p0[1] <= 5220
      && !rd.r?.y && !/^(footway|steps|pedestrian|cycleway|path)$/.test(rd.r?.c || '');
  });

  const hitsDrive = (x, z, pad = 1.0) => {
    for (let ri = 0; ri < scbdDrives.length; ri++) {
      const rd = scbdDrives[ri], pts = rd.pl.p, hw = (rd.r.w || 6) * 0.5 + pad;
      const hw2 = hw * hw;
      for (let i = 0; i < pts.length - 1; i++) {
        const ax = pts[i][0], az = pts[i][1], bx = pts[i + 1][0], bz = pts[i + 1][1];
        const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
        let u = ((x - ax) * dx + (z - az) * dz) / l2;
        if (u < 0) u = 0; else if (u > 1) u = 1;
        const ex = ax + dx * u - x, ez = az + dz * u - z;
        if (ex * ex + ez * ez < hw2) return true;
      }
    }
    return false;
  };

  /* All OSM building footprints in SCBD (with edge-distance padding so canopies NEVER clip walls!) */
  const scbdOcc = [];
  for (let i = 0; i < OCC.length; i++) {
    const rg = OCC[i];
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let k = 0; k < rg.length; k++) {
      const x = rg[k][0], z = rg[k][1];
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
    if (x1 < -2580 || x0 > -1620 || z1 < 4360 || z0 > 5220) continue;
    scbdOcc.push([rg, x0, x1, z0, z1]);
  }

  /* Synthetic non-OSM footprints (Habitat Park 4 pavilions + koi pond, ASHTA wings, Underpass trenches, Arcade, etc.) */
  const synBoxes = [
    // Habitat Park pavilions + koi pond + entrance portal (matches rebuilt scbd-district-env.js 1:1!)
    [-1983.5, -1934.5, 4680.0, 4700.0], // Center-North 7-bay white tensile wave hall
    [-1915.5, -1896.5, 4683.0, 4703.0], // East courtyard cafe pavilion
    [-2004.0, -1984.0, 4713.5, 4730.5], // SW oval botanical pavilion
    [-1950.5, -1925.5, 4715.5, 4732.5], // SE curved organic shell pavilion
    [-1978.0, -1958.0, 4712.5, 4731.5], // Naturalistic koi pond
    [-1967.5, -1952.5, 4676.5, 4681.5], // Habitat Park entrance portal
    // Habitat Park main paved walkways (keep trees off pathways!)
    [-2011.0, -1909.0, 4704.5, 4708.5],
    [-1990.5, -1985.5, 4681.0, 4725.0],
    [-1934.0, -1930.0, 4686.0, 4726.0],
    ...PARK_WALK_BOUNDS, // Entries, pedestrian spine and south alley remain clear.
    // ASHTA District 8 synthesized wings & fountain plaza
    [-2316.0, -2246.0, 4970.0, 5012.0],
    [-2306.0, -2276.0, 5010.0, 5051.0],
    [-2322.5, -2297.5, 5114.0, 5121.5], // Senopati drive island water wall
    // SCBD Underpass West & East open trenches (NEVER drop trees/bushes inside trenches!)
    [-2162.0, -2058.0, 4657.8, 4672.2],
    [-1852.0, -1748.0, 4657.5, 4672.5],
    // 145 m Covered Pedestrian Arcade + Halte BEJ
    [-2074.5, -2046.0, 4425.0, 4599.0],
    // Cork&Screw & PAUL ground terraces
    [-2027.0, -2005.0, 4620.0, 4633.0],
    [-1976.0, -1940.0, 4630.0, 4638.5],
    // Electronic City west canopy & gatehouse
    [-1847.5, -1838.0, 4690.0, 4724.0],
    // One Pacific Place / Ritz-Carlton North Curved Canopy & Black Granite Monument Wall arrival forecourt
    [-1986.0, -1930.0, 4402.0, 4424.0],
    // 18 Parc Place Roundabout + District 8 Central Plaza (Lot 17 N & S are protected from stray trees/bushes by inParkingPoly — NEVER add them to synBoxes or inBld blocks their own painted stalls!)
    [-1978.0, -1958.0, 5098.0, 5124.0],
    [-2316.0, -2288.0, 4858.0, 4886.0],
  ];

  const distSeg2 = (px, pz, ax, az, bx, bz) => {
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
    let t = ((px - ax) * dx + (pz - az) * dz) / l2;
    if (t < 0) t = 0; else if (t > 1) t = 1;
    const ex = ax + dx * t - px, ez = az + dz * t - pz;
    return ex * ex + ez * ez;
  };

  const inBld = (x, z, pad = 0.9) => {
    for (let i = 0; i < synBoxes.length; i++) {
      const sb = synBoxes[i];
      if (x >= sb[0] - pad && x <= sb[1] + pad && z >= sb[2] - pad && z <= sb[3] + pad) return true;
    }
    const pad2 = pad * pad;
    for (let i = 0; i < scbdOcc.length; i++) {
      const b = scbdOcc[i];
      if (x < b[1] - pad || x > b[2] + pad || z < b[3] - pad || z > b[4] + pad) continue;
      const rg = b[0];
      if (inRing(x, z, rg)) return true;
      if (pad > 0.25) {
        for (let k = 0; k < rg.length; k++) {
          const p1 = rg[k], p2 = rg[(k + 1) % rg.length];
          if (distSeg2(x, z, p1[0], p1[1], p2[0], p2[1]) < pad2) return true;
        }
      }
    }
    return false;
  };

  /* Exact OSM parking polygons (REC.a) so zero stray bushes, trees, or lamps ever scatter onto paved parking bays! */
  const _osmAreaMap = new Map();
  for (const a of (REC.a || [])) {
    if (a?.id && a.r?.[0] && a.r[0].length >= 6) _osmAreaMap.set(a.id, a);
  }
  const getOsmAreaRing = (id) => {
    const a = _osmAreaMap.get(id);
    return a && pts2 ? pts2(a.r[0]) : null;
  };
  const scbdParkingPolys = [];
  for (const pid of [...Object.keys(SCBD_COURTS), 'w481956368', 'w457851944', 'w711024345', 'w457858649']) {
    const rg = getOsmAreaRing(pid);
    if (!rg || rg.length < 3) continue;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const [px, pz] of rg) { if (px < x0) x0 = px; if (px > x1) x1 = px; if (pz < z0) z0 = pz; if (pz > z1) z1 = pz; }
    scbdParkingPolys.push([rg, x0, x1, z0, z1]);
  }
  /* Trees stay out of the painted lots and synthetic halls only. A blanket rect over SCBD also deletes the curated
     planting: mode 2 is refused on entry and mode 3 is culled again by the next region's flushStage1Trees. */
  ctx.CUSTOM_NO_TREE_RECTS = (ctx.CUSTOM_NO_TREE_RECTS || []).concat(
    scbdParkingPolys.map(p => p.slice(1)),
    PARK_APPROACHES.map(p => p.bounds),
    [[-2162, -2058, 4657.8, 4672.2], [-1852, -1748, 4657.5, 4672.5]]); // underpass trenches
  const inParkingPoly = (x, z, pad = 0.0) => {
    const pad2 = pad * pad;
    for (let i = 0; i < scbdParkingPolys.length; i++) {
      const p = scbdParkingPolys[i];
      if (x < p[1] - pad || x > p[2] + pad || z < p[3] - pad || z > p[4] + pad) continue;
      const rg = p[0];
      if (inRing(x, z, rg)) return true;
      if (pad > 0.2) {
        for (let k = 0; k < rg.length; k++) {
          const a = rg[k], b = rg[(k + 1) % rg.length];
          if (distSeg2(x, z, a[0], a[1], b[0], b[1]) < pad2) return true;
        }
      }
    }
    return false;
  };

  /* Spatial hash prevents tree-on-tree & bush-on-bush stacking! */
  const mkSpatialHash = (cellSize) => {
    const map = new Map();
    const key = (ix, iz) => `${ix},${iz}`;
    return {
      tryInsert(x, z, minDist) {
        const ix = Math.floor(x / cellSize), iz = Math.floor(z / cellSize);
        const r = Math.ceil(minDist / cellSize), md2 = minDist * minDist;
        for (let dx = -r; dx <= r; dx++) {
          for (let dz = -r; dz <= r; dz++) {
            const arr = map.get(key(ix + dx, iz + dz));
            if (!arr) continue;
            for (let i = 0; i < arr.length; i += 2) {
              const ex = arr[i] - x, ez = arr[i + 1] - z;
              if (ex * ex + ez * ez < md2) return false;
            }
          }
        }
        const k0 = key(ix, iz);
        let bucket = map.get(k0);
        if (!bucket) { bucket = []; map.set(k0, bucket); }
        bucket.push(x, z);
        return true;
      },
    };
  };
  const treeHash = mkSpatialHash(6.0);
  const bushHash = mkSpatialHash(2.4);
  const lampHash = mkSpatialHash(14.0);

  /* Deterministic fast pseudo-random seeded by coordinates (ZERO flickering/random drift across reloads!) */
  const h01 = (x, z, s = 0) => {
    const n = Math.sin(x * 12.9898 + z * 78.233 + s * 37.719) * 43758.5453;
    return n - Math.floor(n);
  };

  /* =========================================================================
     1) MATERIALS & INSTANCED MESH HELPERS
     ========================================================================= */
  const matFlutedConc  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xbec2c6, roughness: 0.56, metalness: 0.06 }), 'scbdFlC', { scale: 0.34, wetK: 0.22 });
  const matTravPlanter = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe6dfd0, roughness: 0.46, metalness: 0.04 }), 'scbdTrP', { scale: 0.32, wetK: 0.20 });
  const matTimberDeck  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x7b5336, roughness: 0.64, metalness: 0.04 }), 'scbdTmD', { scale: 0.38, wetK: 0.22 });
  const matGranitePave = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc9c6be, roughness: 0.48, metalness: 0.06 }), 'scbdGrP', { scale: 0.30, wetK: 0.18 });
  const matTactileYel  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd9b82c, roughness: 0.52, metalness: 0.04 }), 'scbdTcY', { scale: 0.44, wetK: 0.18 });
  const matKerbBlk     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 0.72, metalness: 0.04 }), 'scbdSKB', { scale: 0.40, wetK: 0.22 });
  const matKerbWht     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xebeae4, roughness: 0.62, metalness: 0.04 }), 'scbdSKW', { scale: 0.40, wetK: 0.20 });
  const matKerbRed     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc42828, roughness: 0.62, metalness: 0.04 }), 'scbdSKR', { scale: 0.40, wetK: 0.20 });
  const matGateNavy    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x0f3b7d, roughness: 0.34, metalness: 0.22 }), 'scbdGtN', { scale: 0.34, wetK: 0.16 });
  const matTentWhite   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xf4f5f7, roughness: 0.36, metalness: 0.06 }), 'scbdTnW', { scale: 0.30, wetK: 0.14 });
  const matBoomRed     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd62626, roughness: 0.36, metalness: 0.12 }), 'scbdBmR', { scale: 0.42, wetK: 0.14 });
  const matHedgeDark   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x265422, roughness: 0.84, metalness: 0.0 }),  'scbdHdG', { scale: 0.46, wetK: 0.14 });
  const matSoilMulch   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3b2d22, roughness: 0.92, metalness: 0.0 }),  'scbdSol', { scale: 0.46, wetK: 0.18 });
  const matHaloLed     = patch(new THREE.MeshStandardMaterial({ color: 0xfff3d4, roughness: 0.18, emissive: 0xffd280, emissiveIntensity: 0.18 }), 'scbdHLd', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(1.65, 1.32, 0.76) * (0.08 + 1.85 * uNight);');
  });
  const matSigGreen    = patch(new THREE.MeshStandardMaterial({ color: 0x26e878, roughness: 0.18, emissive: 0x18e068, emissiveIntensity: 0.45 }), 'scbdSgG', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(0.22, 1.85, 0.72) * (0.45 + 1.55 * uNight);');
  });

  const bx = (w, h, d, x = 0, y = 0, z = 0) => { const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z); g.deleteAttribute('uv'); return (g.index ? g.toNonIndexed() : g); };
  const cy = (r0, r1, h, seg, x = 0, y = 0, z = 0) => { const g = new THREE.CylinderGeometry(r1, r0, h, seg).translate(x, y + h * 0.5, z); g.deleteAttribute('uv'); return (g.index ? g.toNonIndexed() : g); };
  const col = (g, c) => colorize(g, () => c);
  const M = parts => mergeGeometries(parts);
  const matVCol = archSolidPBR(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.50, metalness: 0.18 }), 'scbdVC1', { scale: 0.38, wetK: 0.18 });
  const matVColCar = archSolidPBR(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.24, metalness: 0.48 }), 'scbdVCC', { scale: 0.34, wetK: 0.12 });

  const _dropScbdInst = function dropScbdInst() { this.array = null; };
  const spawnInstanced = (geom, mat, items, { castShadow = false, receiveShadow = true, minZ = 0, unit = 'scbdSite' } = {}) => {
    if (!items.length) return null;
    if (!geom.boundingSphere) geom.computeBoundingSphere();
    const im = new THREE.InstancedMesh(geom, mat, items.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), scl = new THREE.Vector3();
    const yAxis = new THREE.Vector3(0, 1, 0), c3 = new THREE.Color();
    let hasCol = false;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      pos.set(it[0], it[1], it[2]);
      q.setFromAxisAngle(yAxis, it[3] || 0);
      scl.set(it[4] ?? 1, it[5] ?? 1, it[6] ?? 1);
      m4.compose(pos, q, scl);
      im.setMatrixAt(i, m4);
      if (it[7] !== undefined) {
        c3.setRGB(it[7], it[8], it[9]);
        im.setColorAt(i, c3);
        hasCol = true;
      }
    }
    im.instanceMatrix.needsUpdate = true;
    im.instanceMatrix.onUpload(_dropScbdInst);
    if (hasCol && im.instanceColor) { im.instanceColor.needsUpdate = true; im.instanceColor.onUpload(_dropScbdInst); }
    im.castShadow = castShadow;
    im.receiveShadow = receiveShadow;
    im.matrixAutoUpdate = false;
    im.updateMatrix();
    im.computeBoundingSphere();
    if (minZ > 0 && ctx.MODS) {
      const bs = im.boundingSphere;
      im.visible = false;
      im.userData = { minZ, c: [bs ? bs.center.x : -2050, bs ? bs.center.z : 4820], cell: Math.max(840, (bs?.radius || 420) * 1.8), unit, cast: castShadow, castZ: minZ + 0.35 };
      ctx.MODS.push(im);
    }
    scene.add(im);
    return im;
  };

  const mkGantryMat = (wPx, hPx, drawFn, { nightGlow = 0.65 } = {}) =>
    ctx.mkArchSign(wPx, hPx, 'scbdGnt', drawFn, 'vec3(1.0, 0.99, 0.96)', nightGlow, 0);
  const addFlatPanel = (mat, w, h, fr, du, dv, yCenter, rotYExtra = 0) =>
    ctx.putArchSign(mat, w, h, fr, du, dv, yCenter, rotYExtra);

  const osmParkedCars = [];
  /* =========================================================================
     2) PILLAR 3 & 4 SITE ASSETS FIRST (SO THEIR EXACT BOXES ENTER synBoxes!)
        - 145 m Curved Covered Pedestrian Arcade + Halte BEJ / IDX
        - White Tensioned-Membrane Security Canopies + Pos Satpam + Boom Gates
        - 3 Fluted Concrete SCBD Gateway Monoliths + Triple White Flagpoles
        - 4 Bespoke Tower Ground Plinths (Sequis, Equity, Capital Res, District 8)
        - PCP East Promenade Granite + Timber Terrace (FIXED: zero w943484447 overlap!)
     ========================================================================= */
  {
    /* 1) 145 m Curved White-Roofed Covered Pedestrian Arcade along west Jl. Tulodong Atas 2 */
    const arcadePts = [
      [-2057.0, 4442.0], [-2064.0, 4470.0], [-2069.0, 4504.0], [-2069.5, 4538.0], [-2064.5, 4572.0], [-2058.5, 4596.0],
    ];
    for (let i = 0; i < arcadePts.length - 1; i++) {
      const a = arcadePts[i], b = arcadePts[i + 1];
      const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
      const fr = frame((a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, Math.atan2(dz, dx));
      LMK.put(matGranitePave, box(fr, 0, 0, 0.16, L + 0.8, 0.14, 7.6), fidKit);
      LMK.put(matTactileYel,  box(fr, 0, 0, 0.30, L + 0.4, 0.02, 0.45), fidKit);
      LMK.put(matScbdWhite,   box(fr, 0, 0, 3.85, L + 1.0, 0.34, 7.4), fidKit);
      LMK.put(matScbdSilver,  box(fr, 0, 0, 4.18, L + 1.0, 0.12, 7.6), fidKit);
      LMK.put(matHaloLed,     box(fr, 0, 0, 3.76, L * 0.90, 0.08, 0.36), fidKit);
      const nCols = Math.max(2, Math.round(L / 6.5));
      for (let k = 0; k < nCols; k++) {
        const u = ((k + 0.5) / nCols - 0.5) * L;
        for (const sd of [-2.8, 2.8]) LMK.put(matScbdDark, box(fr, u, sd, 0.28, 0.24, 3.58, 0.24), fidKit);
      }
    }

    /* 2) HALTE BEJ / IDX Bus Shelter (-2050.5, 4432.0) */
    const fBej = frame(-2050.5, 4432.0, Math.PI * 0.5 + 0.18);
    LMK.put(matGranitePave, box(fBej, 0, 0, 0.14, 14.5, 0.24, 3.6), fidKit);
    LMK.put(matTactileYel,  box(fBej, 0, 1.35, 0.38, 13.8, 0.02, 0.36), fidKit);
    LMK.put(matScbdDark,    box(fBej, 0, 0, 3.25, 15.2, 0.32, 4.2), fidKit);
    LMK.put(matHaloLed,     box(fBej, 0, 0, 3.12, 13.2, 0.10, 0.50), fidKit);
    for (const du of [-6.4, -2.1, 2.1, 6.4]) LMK.put(matScbdDark, box(fBej, du, -1.4, 0.36, 0.22, 2.9, 0.22), fidKit);
    const matHalteBejSign = mkGantryMat(512, 128, (c, w, h) => {
      c.fillStyle = '#0e4884'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = '800 50px "Helvetica Neue", Arial, sans-serif';
      c.fillText('HALTE  BEJ  ·  SCBD', w * 0.5, h * 0.52);
    }, { glow: 0.14, nightGlow: 1.10 });
    addFlatPanel(matHalteBejSign, 6.2, 1.15, fBej, 0, 2.12, 3.42, 0);

    /* 3) Modern Cantilevered White-and-Navy SCBD Security Gatehouses + Pos Parkir + Boom Barriers
          (replaces ConeGeometry tents! Includes GrandLucky Lot 12 entry parking gatehouse!) */
    const securityPosts = [
      [-2159.0, 4872.0, Math.PI * 0.5], // PCP West driveway (clear of w943484447!)
      [-2073.5, 4722.0, Math.PI * 0.5], // Equity Tower East arrival
      [-1846.5, 4620.0, Math.PI * 0.5], // Capital Residence West driveway
      [-2294.0, 4802.0, 0.22],          // District 8 / Langham arrival
      [-1946.0, 4446.0, 0.0],           // Pacific Place North arrival
      [-2242.0, 4684.0, 0.18],          // Sequis / Energy East security drop-off
      [-2418.0, 4852.0, 0.46],          // GrandLucky Lot 12 Parking Plaza entry gatehouse & ticket kiosk!
    ];
    for (const [sx, sz, sang] of securityPosts) {
      if (hitsDrive(sx, sz, 0.45) || inBld(sx, sz, 0.5)) continue;
      synBoxes.push([sx - 4.4, sx + 4.4, sz - 4.0, sz + 4.0]);
      const fS = frame(sx, sz, sang);
      LMK.put(matGranitePave, box(fS, 0, 0, PLINTH_EMBED_Y, 6.8, 0.42, 3.3), fidKit);
      /* Guardhouse booth: grounded white architectural base + wraparound dark tinted observation glass */
      LMK.put(matScbdWhite,   box(fS, -1.65, 0, 0.26, 2.25, 1.05, 1.95), fidKit);
      LMK.put(matScbdDark,    box(fS, -1.65, 0, 1.31, 2.10, 1.25, 1.82), fidKit);
      LMK.put(matScbdWhite,   box(fS, -1.65, 0, 2.56, 2.30, 0.34, 2.02), fidKit);
      /* Sleek cantilevered modern flat aluminum-and-navy SCBD gatehouse canopy (replaces ConeGeometry tent!) */
      for (const [du, dv] of [[-2.95, -1.15], [-2.95, +1.15], [+0.25, -1.15], [+0.25, +1.15]]) {
        LMK.put(matScbdDark, box(fS, du, dv, 0.24, 0.18, 3.25, 0.18), fidKit);
      }
      LMK.put(matTentWhite,   box(fS, +0.25, 0, 3.45, 7.6, 0.44, 3.6), fidKit);
      LMK.put(matGateNavy,    box(fS, +0.25, 0, 3.74, 7.7, 0.22, 3.68), fidKit);
      LMK.put(matHaloLed,     box(fS, +0.25, 0, 3.36, 6.4, 0.08, 0.36), fidKit);
      /* Automated ticket dispenser kiosk + striped boom barrier arm */
      LMK.put(matGateNavy,    box(fS, +0.75, 0.85, 0.26, 0.46, 1.25, 0.38), fidKit);
      LMK.put(matHaloLed,     box(fS, +0.75, 1.05, 1.08, 0.26, 0.24, 0.06), fidKit);
      for (let k = 0; k < 5; k++) {
        LMK.put(k % 2 === 0 ? matBoomRed : matScbdWhite, box(fS, 1.25 + k * 0.72, 0.85, 0.96, 0.68, 0.11, 0.09), fidKit);
      }
    }

    /* 3B) AUTHENTIC SCBD DIGITAL LED MONOLITH BILLBOARDS WITH SILVER "SCBD" TOP-LEFT HEADER TAB
           (verified step_126_shot_3_scbd_totem_post.png photos #1, #4, #10, #11!) */
    const matScbdMonoScreen = mkGantryMat(512, 256, (c, w, h) => {
      const gr = c.createLinearGradient(0, 0, w, h);
      gr.addColorStop(0, '#0a1c38'); gr.addColorStop(0.55, '#12386c'); gr.addColorStop(1, '#184b84');
      c.fillStyle = gr; c.fillRect(0, 0, w, h);
      c.fillStyle = '#e6c258'; c.fillRect(28, 36, 84, 6);
      c.fillStyle = '#f8fafc'; c.textAlign = 'left'; c.textBaseline = 'middle';
      c.font = '800 44px "Helvetica Neue", Arial, sans-serif';
      c.fillText('SCBD  JAKARTA', 28, 86);
      c.fillStyle = '#9cd0f8'; c.font = '600 24px "Helvetica Neue", Arial, sans-serif';
      c.fillText('SUDIRMAN CENTRAL BUSINESS DISTRICT', 28, 134);
      c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(28, 168, w - 56, 56);
      c.fillStyle = '#f4df96'; c.font = '700 22px "Helvetica Neue", Arial, sans-serif';
      c.fillText('LOT 6-28  ·  PACIFIC PLACE  ·  ASHTA  ·  SCBD PARK', 44, 196);
    }, { glow: 0.24, nightGlow: 1.65 });
    const ledMonoliths = [
      [-2040.0, 4740.0, Math.PI * 0.5], // Equity / Northway corner
      [-1858.0, 4690.0, -0.35],         // Electronic City corner
      [-1936.0, 4436.0, 0.15],          // Pacific Place / Sudirman approach
      [-2356.0, 4778.0, 0.50],          // Bundaran / GrandLucky approach
      [-2240.0, 4956.0, 0.22],          // District 8 / ASHTA gateway
    ];
    for (const [mx, mz, mang] of ledMonoliths) {
      if (hitsDrive(mx, mz, 1.0) || inBld(mx, mz, 0.8)) continue;
      synBoxes.push([mx - 3.8, mx + 3.8, mz - 2.4, mz + 2.4]);
      const fL = frame(mx, mz, mang);
      /* Heavy dark charcoal steel pedestal + cantilevered T-pylon LED cabinet */
      LMK.put(matGranitePave, box(fL, 0, 0, PLINTH_EMBED_Y, 3.2, 0.48, 1.8), fidKit);
      LMK.put(matScbdDark,    box(fL, 0, 0, 0.30, 1.35, 3.8, 0.95), fidKit);
      LMK.put(matScbdDark,    box(fL, 0, 0, 3.85, 7.6, 4.15, 0.82), fidKit);
      /* Signature brushed-silver "SCBD" top-left header tab crowning the LED monolith! */
      LMK.put(matScbdSilver,  box(fL, -2.25, 0, 8.0, 3.1, 0.92, 0.84), fidKit);
      putFrame3DText(fL, -2.25, +0.44, 8.18, +1, 'SCBD', 0.52, 0.10, mat3DWhite, fidKit, { track: 0.14 });
      putFrame3DText(fL, -2.25, -0.44, 8.18, -1, 'SCBD', 0.52, 0.10, mat3DWhite, fidKit, { track: 0.14 });
      addFlatPanel(matScbdMonoScreen, 7.0, 3.55, fL, 0, +0.43, 5.92, 0);
      addFlatPanel(matScbdMonoScreen, 7.0, 3.55, fL, 0, -0.43, 5.92, Math.PI);
    }

    /* 3C) AUTHENTIC SCBD MATTE-BLACK DIRECTIONAL WAYFINDING TOTEMS (verified step_126_shot_3_scbd_totem_post.png bottom-left!) */
    const matWayTotem = mkGantryMat(256, 512, (c, w, h) => {
      c.fillStyle = '#181b20'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#d4dae2'; c.fillRect(24, 34, w - 48, 4);
      c.fillStyle = '#f8fafc'; c.textAlign = 'left'; c.textBaseline = 'middle';
      c.font = '800 32px "Helvetica Neue", Arial, sans-serif';
      c.fillText('SCBD', 24, 72);
      const rows = [['→', 'LOT 6-8', 'SCBD PARK'], ['↑', 'LOT 9-11', 'EQUITY · SEQUIS'], ['←', 'LOT 12-14', 'GRANDLUCKY'], ['↗', 'LOT 28', 'DISTRICT 8 · ASHTA']];
      rows.forEach(([arr, lot, nm], idx) => {
        const y = 148 + idx * 86;
        c.fillStyle = '#f8fafc'; c.font = '800 40px "Helvetica Neue", Arial, sans-serif';
        c.fillText(arr, 24, y);
        c.fillStyle = '#e2c268'; c.font = '700 20px "Helvetica Neue", Arial, sans-serif';
        c.fillText(lot, 76, y - 14);
        c.fillStyle = '#eef2f6'; c.font = '600 18px "Helvetica Neue", Arial, sans-serif';
        c.fillText(nm, 76, y + 14, w - 92);
        c.fillStyle = 'rgba(255,255,255,0.14)'; c.fillRect(24, y + 40, w - 48, 2);
      });
    }, { glow: 0.10, nightGlow: 0.88 });
    const wayTotems = [
      [-2362, 4764, 0.45],  // Bundaran / GrandLucky
      [-2212, 4740, 0.20],  // Fairgrounds / Energy
      [-2044, 4690, 1.57],  // Equity / Underpass W
      [-1962, 4742, 0.0],   // SCBD Park north entry
      [-1868, 4722, 1.57],  // Electronic City / Capital
      [-2050, 4882, 1.57],  // PCP / Lot 17
      [-2272, 4964, 0.20],  // District 8 / ASHTA north
      [-1948, 4634, 0.0],   // Pacific Place south promenade
    ];
    for (const [wx, wz, wang] of wayTotems) {
      if (hitsDrive(wx, wz, 0.65) || inBld(wx, wz, 0.55)) continue;
      synBoxes.push([wx - 1.0, wx + 1.0, wz - 1.0, wz + 1.0]);
      const fW = frame(wx, wz, wang);
      LMK.put(matGranitePave, box(fW, 0, 0, PLINTH_EMBED_Y, 1.15, 0.32, 0.65), fidKit);
      LMK.put(matScbdDark,    box(fW, 0, 0, 0.16, 0.88, 2.75, 0.24), fidKit);
      LMK.put(matScbdSilver,  box(fW, 0, 0, 2.91, 0.90, 0.08, 0.26), fidKit);
      addFlatPanel(matWayTotem, 0.82, 2.45, fW, 0, +0.135, 1.56, 0);
      addFlatPanel(matWayTotem, 0.82, 2.45, fW, 0, -0.135, 1.56, Math.PI);
    }

    /* 4) Fluted Concrete SCBD District Gateway Monolith Walls + Triple White Flagpoles */
    const cutScbdWall = mkCutoutWordmarkMat(ctx, 'SCBD', {
      color: '#1b2b42', weight: '700', tracking: 0.14, wPx: 512, hPx: 192, dayGlow: 0.06, nightGain: 0.72, emblemKey: 'scbdGateEmblem',
      xStart: 184,
      drawEmblem: (c, w, h) => {
        c.save(); c.translate(106, h * 0.52);
        c.strokeStyle = '#1b2b42'; c.lineWidth = 10; c.strokeRect(-44, -44, 88, 88);
        c.beginPath(); c.moveTo(0, -36); c.lineTo(36, 0); c.lineTo(0, 36); c.lineTo(-36, 0); c.closePath(); c.stroke();
        c.beginPath(); c.arc(0, 0, 14, 0, Math.PI * 2); c.stroke();
        c.restore();
      },
    });
    const scbdGateWalls = [
      [-2036.5, 4466.0, 0.18],
      [-2218.0, 4694.0, 0.30],
      [-2290.0, 4794.0, 0.22],
      [-1744.0, 4684.0, -0.30], // East SCBD / Widya Chandra gateway
    ];
    for (const [gx, gz, gang] of scbdGateWalls) {
      if (hitsDrive(gx, gz, 0.9) || inBld(gx, gz, 0.6)) continue;
      synBoxes.push([gx - 5.2, gx + 5.2, gz - 3.2, gz + 3.2]);
      const fG = frame(gx, gz, gang);
      LMK.put(matFlutedConc, box(fG, 0, 0, 0.10, 8.6, 2.85, 1.15), fidKit);
      for (let u = -3.8; u <= 3.81; u += 0.45) {
        LMK.put(matScbdSilver, box(fG, u, +0.58, 0.15, 0.10, 1.55, 0.08), fidKit);
      }
      mountLogoOnFrame(ctx, fG, 0, +0.62, 2.22, 5.4, 1.65, 0, cutScbdWall, { label: 'SCBD Concrete Monolith Cutout' });
      for (const du of [-2.6, 0, 2.6]) {
        const [fx, fz] = fG.P(du, -1.6);
        LMK.put(matScbdWhite, cyl(fx, fz, 0.14, 10.5, 0.08, 0.04, 6), fidKit);
        LMK.put(matScbdSilver, box(fG, du + 0.55, -1.6, 9.2, 1.1, 0.68, 0.04), fidKit);
      }
    }

    /* 5) Bespoke Ground-Level Tower Monument Plinths */
    const plinths = [
      [-2210.0, 4658.0, 0.20, 'SEQUIS TOWER', 'SCBD LOT 11B'],
      [-2072.0, 4724.0, Math.PI * 0.5, 'EQUITY TOWER', 'SCBD LOT 9'],
      [-1842.0, 4628.0, 0.25, 'THE CAPITAL RESIDENCE', 'SCBD LOT 24'],
      [-2268.0, 4812.0, 0.20, 'DISTRICT 8', 'TREASURY  ·  LANGHAM  ·  ASHTA'],
    ];
    for (const [px, pz, pang, title, sub] of plinths) {
      if (hitsDrive(px, pz, 0.7) || inBld(px, pz, 0.4)) continue;
      synBoxes.push([px - 2.2, px + 2.2, pz - 2.2, pz + 2.2]);
      const fM = frame(px, pz, pang);
      LMK.put(matGranitePave, box(fM, 0, 0, 0.08, 3.4, 0.34, 1.15), fidKit);
      LMK.put(matBlackGranite, box(fM, 0, 0, 0.42, 2.8, 4.1, 0.52), fidKit);
      LMK.put(matScbdSilver, box(fM, -1.42, 0, 0.42, 0.12, 4.1, 0.54), fidKit);
      const cutM = mkCutoutWordmarkMat(ctx, title, {
        sub, color: '#f4f6fa', subColor: '#dfc07a', weight: '700', tracking: 0.08, wPx: 512, hPx: 256, dayGlow: 0.22, nightGain: 1.55,
      });
      mountLogoOnFrame(ctx, fM, 0, +0.29, 2.85, 2.55, 1.25, 0, cutM, { label: `Plinth ${title} F` });
      mountLogoOnFrame(ctx, fM, 0, -0.29, 2.85, 2.55, 1.25, Math.PI, cutM, { label: `Plinth ${title} B` });
    }

    /* 6) PCP East Boulevard Granite + Timber Forecourt Deck (FIXED: clear of w1244589742 x1=-2084 & road x=-2055!) */
    const fPcpDeck = frame(-2075.5, 4872.0, Math.PI * 0.5);
    LMK.put(matGranitePave, box(fPcpDeck, 0, 0, 0.08, 56.0, 0.14, 10.0), fidKit);
    LMK.put(matTimberDeck,  box(fPcpDeck, -17.0, 0, 0.14, 15.0, 0.10, 4.4), fidKit);
    LMK.put(matTimberDeck,  box(fPcpDeck, +17.0, 0, 0.14, 15.0, 0.10, 4.4), fidKit);

    /* 7) POLYGON-EXACT OSM SURFACE PARKING COMPLEXES (Lot 17 N/S, Lot 23, GrandLucky, SCBD Park W/E, Electronic City W)
          + SCBD SPORTS / PADEL & TENNIS COURT COMPLEX (w457858649, OSM t='pi'!).
          Covers 100% of every OSM parking polygon edge-to-edge in clean weathered asphalt (zero procedural zebra triangles!),
          with every stall, wheel stop, grass tree-island & moto shelter strictly clipped against live OSM road lanes! */
    const matAsphLot = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2c2f34, roughness: 0.78, metalness: 0.04 }), 'scbdPkA', { scale: 0.36, wetK: 0.24 });
    const matCourtBlu = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x266c8e, roughness: 0.62, metalness: 0.04 }), 'scbdCtB', { scale: 0.34, wetK: 0.16 });
    const matLotBlue = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x0d5ca8, roughness: 0.36, metalness: 0.14 }), 'scbdLtB', { scale: 0.36, wetK: 0.16 });
    const hitsParkingRoad = (x, z, padMajor = 2.0, padService = 0.45) => {
      for (let ri = 0; ri < scbdDrives.length; ri++) {
        const rd = scbdDrives[ri], pts = rd.pl.p;
        const isSvc = /^(service|unclassified)$/.test(rd.r.c || '');
        const hw = (rd.r.w || 6) * 0.5 + (isSvc ? padService : padMajor);
        const hw2 = hw * hw;
        for (let i = 0; i < pts.length - 1; i++) {
          const ax = pts[i][0], az = pts[i][1], bx = pts[i + 1][0], bz = pts[i + 1][1];
          const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
          let u = ((x - ax) * dx + (z - az) * dz) / l2;
          if (u < 0) u = 0; else if (u > 1) u = 1;
          const ex = ax + dx * u - x, ez = az + dz * u - z;
          if (ex * ex + ez * ez < hw2) return true;
        }
      }
      return false;
    };
    const buildOsmExactParkingLot = (osmId, ang, { withMotoShelter = false, withIslands = true, withSlattedFence = false, rowStep = 12.6, stallStep = 2.85, autoOrient = true } = {}) => {
      const ring = getOsmAreaRing(osmId);
      if (!ring || ring.length < 3) return;
      // Mapped access takes priority over stall count. No continuous raised rim across a gate.
      if (SCBD_COURTS[osmId]) return buildScbdCourt(ctx, osmId, ring, fidKit, inBld, {
        asphalt: matAsphLot, paving: matGranitePave, paint: matScbdWhite, amber: matTactileYel,
        soil: matGreenTer, iron: matScbdDark, glass: H.matPewterGlass, navy: matGateNavy,
      });
      /* 1) Exact polygon-conforming dark asphalt surface raised cleanly ABOVE ground.js `pa` max (0.124 m)
            while staying 12 cm BELOW OSM service roads (y0 = 0.26..0.30 m) -> ZERO buried stall lines! */
      LMK.put(matAsphLot,     ext([ring], PLINTH_EMBED_Y, 0.138), fidKit);
      LMK.put(matGranitePave, hollowParapet(ring, 0.04, 0.22, 0.0, 0.48), fidKit);
      const inner = insetRing(ring, 1.25);
      const clipPoly = (inner && inner.length >= 3) ? inner : ring;
      let cx0 = 0, cz0 = 0;
      for (const [px, pz] of ring) { cx0 += px; cz0 += pz; }
      cx0 /= ring.length; cz0 /= ring.length;

      /* Auto-Orient + Auto-Phase Pocket Packer: solves exact stall orientation & phase against internal OSM aisles! */
      const tryAngles = autoOrient ? [ang, ang + Math.PI * 0.5] : [ang];
      let bestCfg = null;
      for (const candAng of tryAngles) {
        const fTry = frame(cx0, cz0, candAng);
        let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
        for (const [px, pz] of ring) {
          const dx = px - cx0, dz = pz - cz0;
          const lu = dx * fTry.u[0] + dz * fTry.u[1];
          const lv = dx * fTry.v[0] + dz * fTry.v[1];
          if (lu < u0) u0 = lu; if (lu > u1) u1 = lu;
          if (lv < v0) v0 = lv; if (lv > v1) v1 = lv;
        }
        const okTry = (u, v) => {
          const [wx, wz] = fTry.P(u, v);
          return inRing(wx, wz, clipPoly) && !hitsParkingRoad(wx, wz, 1.65, 0.36) && !inBld(wx, wz, 1.05);
        };
        for (let ph = 0; ph < 8; ph++) {
          const vOff = (ph / 8) * rowStep;
          let count = 0;
          for (let dv = v0 + 3.0 + vOff; dv <= v1 - 3.0; dv += rowStep) {
            for (let du = u0 + 2.2; du <= u1 - 2.2; du += stallStep) {
              if (okTry(du, dv + 0.2) && okTry(du, dv + 2.2) && okTry(du, dv + 4.3)) count++;
              if (okTry(du, dv - 0.2) && okTry(du, dv - 2.2) && okTry(du, dv - 4.3)) count++;
            }
          }
          if (!bestCfg || count > bestCfg.count) {
            bestCfg = { count, ang: candAng, fp: fTry, uMin: u0, uMax: u1, vMin: v0, vMax: v1, vOff };
          }
        }
      }
      if (!bestCfg) return;
      const { fp, uMin, uMax, vMin, vMax, vOff } = bestCfg;
      const bestAng = bestCfg.ang;
      const clearCell = (u, v, rPadSvc = 0.36) => {
        const [wx, wz] = fp.P(u, v);
        return inRing(wx, wz, clipPoly) && !hitsParkingRoad(wx, wz, 1.65, rPadSvc) && !inBld(wx, wz, 1.05);
      };
      /* 2) Strict road-clipped painted double-loaded parking stall rows + wheel stops + grass divider islands (proud at y=0.156 m!) */
      let rowIdx = 0;
      for (let dv = vMin + 3.0 + vOff; dv <= vMax - 3.0; dv += rowStep) {
        rowIdx++;
        let colIdx = 0;
        for (let du = uMin + 2.2; du <= uMax - 2.2; du += stallStep) {
          colIdx++;
          const okN = clearCell(du, dv + 2.2, 0.36) && clearCell(du, dv + 4.3, 0.32) && clearCell(du, dv + 0.2, 0.36);
          const okS = clearCell(du, dv - 2.2, 0.36) && clearCell(du, dv - 4.3, 0.32) && clearCell(du, dv - 0.2, 0.36);
          if (!okN && !okS) continue;
          /* Curbed grass-and-tree divider island every 8th stall (1:1 Satellite step_417.png!) */
          if (withIslands && colIdx % 8 === 0 && okN && okS && clearCell(du, dv, 1.35)) {
            LMK.put(matGranitePave, box(fp, du, dv, 0.136, 2.45, 0.18, 9.0), fidKit);
            LMK.put(matGreenTer,    box(fp, du, dv, 0.26,  2.05, 0.10, 8.5), fidKit);
            const [txI, tzI] = fp.P(du, dv);
            pushStage1Tree(txI, tzI, rowIdx % 2 === 0 ? 'ketapang_tier' : 'palem', 0.86, 6.5, { skipGuard: true });
            continue;
          }
          if (okN) {
            LMK.put(matScbdWhite,   box(fp, du - stallStep * 0.5, dv + 2.35, 0.156, 0.14, 0.024, 4.6), fidKit);
            LMK.put(matGranitePave, box(fp, du, dv + 0.55, 0.142, 1.75, 0.13, 0.22), fidKit); // precast wheel stop!
            if ((rowIdx * 5 + colIdx * 3) % 3 !== 0) {
              const [cxP, czP] = fp.P(du, dv + 2.45);
              osmParkedCars.push([cxP, 0.152, czP, fp.ry + Math.PI * 0.5]);
            }
          }
          if (okS) {
            LMK.put(matScbdWhite,   box(fp, du - stallStep * 0.5, dv - 2.35, 0.156, 0.14, 0.024, 4.6), fidKit);
            LMK.put(matGranitePave, box(fp, du, dv - 0.55, 0.142, 1.75, 0.13, 0.22), fidKit);
            if ((rowIdx * 7 + colIdx * 2) % 3 !== 0) {
              const [cxP, czP] = fp.P(du, dv - 2.45);
              osmParkedCars.push([cxP, 0.152, czP, fp.ry - Math.PI * 0.5]);
            }
          }
          if (okN || okS) {
            LMK.put(matTactileYel, box(fp, du, dv, 0.156, stallStep, 0.024, 0.18), fidKit);
          }
        }
        /* Clean single-arm parking floodlight along clear divider spine */
        for (let du = uMin + 10.0; du <= uMax - 10.0; du += 22.0) {
          if (clearCell(du, dv, 1.4)) {
            const [lx, lz] = fp.P(du, dv);
            scbdSiteProps.putHeritageLamp(lx, lz, 0.15, bestAng, fidKit);
          }
        }
      }
      /* 3) Verified road-free motorcycle shelter & parking booth (searches strictly inside road-free zone!) */
      if (withMotoShelter) {
        let placedMoto = false;
        for (let dv = vMax - 6.0; dv >= vMin + 6.0 && !placedMoto; dv -= 5.0) {
          for (let du = uMax - 8.0; du >= uMin + 8.0 && !placedMoto; du -= 5.0) {
            if (clearCell(du, dv, 1.9) && clearCell(du - 6.0, dv, 1.5) && clearCell(du + 6.0, dv, 1.5) && clearCell(du, dv + 2.5, 1.5) && clearCell(du, dv - 2.5, 1.5)) {
              const [mx, mz] = fp.P(du, dv);
              scbdSiteProps.putParkirGateAndMotoShelter(mx, mz, bestAng, { withMotoShelter: true, shelterLen: 13.5, fid: fidKit });
              placedMoto = true;
            }
          }
        }
      }
      /* 4) Photo-verified Lot 23 slatted concrete/steel perimeter fence + clipped box hedge along Jl. SCBD (step_417_shot_1!) */
      if (withSlattedFence && edges) {
        for (const e of edges(ring, 12.0)) {
          const [mx, mz] = [(e.a[0] + e.b[0]) * 0.5, (e.a[1] + e.b[1]) * 0.5];
          if (hitsDrive(mx, mz, 1.2)) continue;
          scbdSiteProps.putCompoundFenceSegment(e.a[0], e.a[1], e.b[0], e.b[1], {
            pierMat: matScbdSilver, railMat: matScbdDark, pierSpacing: 7.5, fenceH: 2.1, gateGapCenter: 0, gateGapW: 0, fid: fidKit,
          });
        }
      }
    };
    buildOsmExactParkingLot('w28191771');
    buildOsmExactParkingLot('w975651132');
    buildOsmExactParkingLot('w481956368',  0.22, { withMotoShelter: true,  withIslands: true, withSlattedFence: true }); // Lot 23 East SCBD (320 stalls!)
    buildOsmExactParkingLot('w457851944',  0.52, { withMotoShelter: false, withIslands: true });  // GrandLucky Lot 12 Forecourt (113 stalls!)
    buildOsmExactParkingLot('w1047090210');
    buildOsmExactParkingLot('w498977781');
    buildOsmExactParkingLot('w711024345',  0.02, { withMotoShelter: false, withIslands: false, rowStep: 11.2 }); // Electronic City West Bay (31 stalls!)

    /* SCBD Multi-Sport / Tennis & Padel Court Complex on EXACT rotated 25.0 x 25.5 m OSM t='pi' polygon w457858649 (-1742.5, 4822.6, ang = -0.446 rad -> 100% clear of curved secondary road w22093984!) */
    {
      const fCt = frame(-1742.5, 4822.6, -0.446);
      LMK.put(matGranitePave, box(fCt, 0, 0, PLINTH_EMBED_Y, 24.8, 0.37, 24.8), fidKit); // top y = 0.22 m, 100% inside rotated OSM polygon!
      for (const du of [-5.8, +5.8]) {
        LMK.put(matCourtBlu,  box(fCt, du, 0, 0.225, 10.2, 0.06, 20.6), fidKit);
        LMK.put(matScbdWhite, box(fCt, du, 0, 0.288, 9.2, 0.018, 0.12), fidKit); // center service line
        for (const dv of [-9.4, +9.4]) LMK.put(matScbdWhite, box(fCt, du, dv, 0.288, 9.2, 0.018, 0.12), fidKit);
        for (const sx of [-4.5, +4.5]) LMK.put(matScbdWhite, box(fCt, du + sx, 0, 0.288, 0.12, 0.018, 18.8), fidKit);
        LMK.put(matScbdDark,  box(fCt, du, 0, 0.285, 9.4, 0.92, 0.06), fidKit); // court net
        LMK.put(matScbdWhite, box(fCt, du, 0, 1.18,  9.4, 0.07, 0.08), fidKit);
      }
      /* Full perimeter black chain-link court fence posts + rails fitted strictly to ±12.1 m rotated boundary + 4 corner floodlights */
      for (const sd of [-1, 1]) {
        LMK.put(matScbdDark, box(fCt, 0, sd * 12.1, 3.35, 24.4, 0.09, 0.09), fidKit);
        LMK.put(matScbdDark, box(fCt, 0, sd * 12.1, 1.75, 24.4, 0.07, 0.07), fidKit);
        LMK.put(matScbdDark, box(fCt, sd * 12.1, 0, 3.35, 0.09, 0.09, 24.4), fidKit);
        LMK.put(matScbdDark, box(fCt, sd * 12.1, 0, 1.75, 0.07, 0.07, 24.4), fidKit);
        for (let k = -12.1; k <= 12.11; k += 4.03) {
          const [p1x, p1z] = fCt.P(k, sd * 12.1);
          const [p2x, p2z] = fCt.P(sd * 12.1, k);
          LMK.put(matScbdDark, cyl(p1x, p1z, 0.20, 3.25, 0.07, 0.06, 6), fidKit);
          LMK.put(matScbdDark, cyl(p2x, p2z, 0.20, 3.25, 0.07, 0.06, 6), fidKit);
        }
      }
      for (const [fx, fz] of [[-12.0, -12.0], [12.0, -12.0], [12.0, 12.0], [-12.0, 12.0]]) {
        const [wx, wz] = fCt.P(fx, fz);
        LMK.put(matScbdDark, cyl(wx, wz, 0.20, 7.2, 0.14, 0.10, 6), fidKit);
        LMK.put(matHaloLed,  box(frame(wx, wz, -0.446), 0, 0, 7.35, 0.86, 0.32, 0.42), fidKit);
      }
    }

    /* Photo-verified Angled Blue-on-White SCBD Lot Wayfinding Monoliths ("17 PARK", "LOT 6-8", "LOT 21", "LOT 23", "LOT 12") */
    for (const [lx, lz, lang, lotTitle, lotSub] of [
      [-2146.5, 4960.0,  0.02, '17 PARK',    'LOT 17 · IN ←'],
      [-2038.0, 4844.0,  1.57, 'SCBD PARK',  'LOT 6 – 8'],
      [-1642.0, 4695.0,  0.32, 'LOT 21',     'ELYSEE · AKASTA'],
      [-1700.0, 4656.0,  1.57, 'LOT 23',     'PARKING · SCBD'],
      [-2408.0, 4852.0, -0.52, 'LOT 12',     'GRANDLUCKY · IN'],
    ]) {
      if (hitsDrive(lx, lz, 0.85) || inBld(lx, lz, 0.85)) continue;
      const fLotM = frame(lx, lz, lang);
      LMK.put(matGranitePave, box(fLotM, 0, 0, PLINTH_EMBED_Y, 2.25, 0.42, 0.85), fidKit);
      LMK.put(matScbdWhite,   box(fLotM, 0, 0, 0.26, 1.85, 3.25, 0.34), fidKit);
      LMK.put(matLotBlue,     box(fLotM, 0, 0, 2.55, 1.88, 0.95, 0.36), fidKit);
      const cutL = mkCutoutWordmarkMat(ctx, lotTitle, {
        sub: lotSub, color: '#0c4f96', subColor: '#3a4658', weight: '800', tracking: 0.06, wPx: 512, hPx: 256, dayGlow: 0.14, nightGain: 1.35,
      });
      mountLogoOnFrame(ctx, fLotM, 0, +0.20, 1.48, 1.72, 1.10, 0, cutL, { label: `LotSign ${lotTitle} F` });
      mountLogoOnFrame(ctx, fLotM, 0, -0.20, 1.48, 1.72, 1.10, Math.PI, cutL, { label: `LotSign ${lotTitle} B` });
    }

    /* Photo-verified Street View Precast Concrete Street-Edge Canna Planter Boxes along Jl. Tulodong Atas 2 (step_550_shot_1!)
       + White Diagonal On-Street Curb Parking Bays along Widya Chandra V (step_653_shot_1 & step_628_shot_2!) */
    for (let z = 4778; z <= 4844; z += 4.2) {
      if (!hitsDrive(-2062.5, z, 0.7) && !inBld(-2062.5, z, 0.7)) {
        const fPb = frame(-2062.5, z, Math.PI * 0.5);
        LMK.put(matTravPlanter, box(fPb, 0, 0, 0.14, 3.6, 0.56, 0.95), fidKit);
        LMK.put(matGreenTer,    box(fPb, 0, 0, 0.68, 3.3, 0.24, 0.74), fidKit);
      }
    }
    for (const [ox, oz, oang, nBays] of [
      [-1654.0, 4786.0, 1.38,           8], // Jl. Widya Chandra V Kusuma Candra curb bays (step_628_shot_2!)
    ]) {
      const fOb = frame(ox, oz, oang);
      for (let k = 0; k < nBays; k++) {
        const u = (k - nBays * 0.5) * 3.1;
        const [bx0, bz0] = fOb.P(u, 0);
        if (!inBld(bx0, bz0, 0.8)) {
          LMK.put(matScbdWhite, box(frame(bx0, bz0, oang + 0.55), 0, 0, 0.265, 0.14, 0.022, 4.4), fidKit);
        }
      }
    }

    /* South residential boundary curb & pastel floral hedge along Lot 17 South outer edge (zero road crossings!) */
    scbdSiteProps.putCompoundFenceSegment(-2152.0, 5082.5, -2079.5, 5094.5, { pierMat: matScbdWhite, railMat: matScbdDark, pierSpacing: 8.5, fenceH: 1.65, fid: fidKit });
    /* Landscaped green pedestrian divider boulevard between Lot 17 North & Lot 17 South (z = 5024..5036) */
    scbdSiteProps.putBoulevardSidewalkSuite(-2148.0, 5025.0, -2050.0, 5025.0, { side: 1, walkW: 3.6, withPits: true, withBenches: true, fid: fidKit });
    scbdSiteProps.putFloralParterreBed(-2126.0, 5029.5, 0.02, 22.0, 2.8, { fid: fidKit });
    scbdSiteProps.putFloralParterreBed(-2080.0, 5029.5, 0.02, 22.0, 2.8, { fid: fidKit });

    /* Photo-verified Pacific Place NW Forecourt Angled Black LED Videotron + Rounded Turf Median Island (step_414_shot_1_pp_sudirman_front_close.png!) */
    {
      const fVid = frame(-2028.0, 4444.0, -0.45);
      if (!hitsDrive(fVid.cx, fVid.cz, 1.0)) {
        LMK.put(matBlackGranite, box(fVid, 0, 0, PLINTH_EMBED_Y, 1.8, 3.6, 1.6), fidKit);
        LMK.put(matBlackGranite, box(fVid, 0, 0, 3.4, 13.6, 6.8, 0.72), fidKit);
        LMK.put(matScbdSilver,   box(fVid, 0, 0, 10.2, 13.8, 0.18, 0.78), fidKit);
      }
      /* Rounded manicured turf island with lime groundcover & black-white kanstin along Pacific Place NW entry */
      const ixP = -2022.0, izP = 4428.0;
      if (!hitsDrive(ixP, izP, 1.0)) {
        LMK.put(matGreenTer, cyl(ixP, izP, PLINTH_EMBED_Y, 0.36, 7.6, 7.4, 22), fidKit);
        for (let k = 0; k < 24; k++) {
          const a = (k / 24) * Math.PI * 2;
          LMK.put(k % 2 === 0 ? matKerbBlk : matKerbWht, box(frame(ixP + Math.cos(a) * 7.8, izP + Math.sin(a) * 7.8, a + Math.PI * 0.5), 0, 0, PLINTH_EMBED_Y, 1.85, 0.42, 0.36), fidKit);
        }
      }
    }

    /* East SCBD / Widya Chandra Roundabout Landscaping (-1612.0, 4949.0 & -1618.0, 4893.0) + Senopati-Eternity Curbed Apron Planter (-2215, 5112) */
    for (const [rwx, rwz, radW] of [[-1612.0, 4949.0, 5.0], [-1618.0, 4893.0, 3.8]]) {
      const nK = Math.round(radW * 4);
      for (let k = 0; k < nK; k++) {
        const a = (k / nK) * Math.PI * 2;
        LMK.put(k % 2 === 0 ? matKerbBlk : matKerbWht, box(frame(rwx + Math.cos(a) * (radW + 0.2), rwz + Math.sin(a) * (radW + 0.2), a + Math.PI * 0.5), 0, 0, PLINTH_EMBED_Y, 1.50, 0.44, 0.38), fidKit);
      }
      LMK.put(matGreenTer,  cyl(rwx, rwz, PLINTH_EMBED_Y, 0.44, radW, radW - 0.2, 20), fidKit);
      LMK.put(matHedgeDark, cyl(rwx, rwz, 0.42, 0.52, radW * 0.72, radW * 0.65, 18), fidKit);
      scbdSiteProps.putFloralParterreBed(rwx, rwz, 0.0, radW * 0.84, radW * 0.42, { fid: fidKit });
    }
    if (!hitsDrive(-2212.0, 5112.0, 1.2)) {
      scbdSiteProps.putFloralParterreBed(-2212.0, 5112.0, 0.22, 18.0, 2.6, { fid: fidKit });
      scbdSiteProps.putBenchAndBins(-2200.0, 5115.0, 0.22, 0.16, fidKit);
    }

    /* 8) 18 PARC PLACE: w943464127 is a low planted teardrop, not
       a circular billboard. Ground owns the turf; scbd-mapped-gardens
       owns both the knot garden and w943464128 across the slip lane. */

    /* 9) DISTRICT 8 TREASURY / LANGHAM INTERNAL CIRCULAR LANDSCAPED ROUNDABOUT PLAZA (-2302.0, 4872.0 — 1:1 Satellite step_186_shot_1!) */
    {
      const dx8 = -2302.0, dz8 = 4872.0;
      LMK.put(matGranitePave, cyl(dx8, dz8, PLINTH_EMBED_Y, 0.36, 13.8, 13.5, 28), fidKit);
      LMK.put(matTravPlanter, cyl(dx8, dz8, 0.22, 0.34, 11.2, 11.0, 28), fidKit);
      LMK.put(matHedgeDark,   cyl(dx8, dz8, 0.42, 0.22, 10.2, 10.0, 28), fidKit);
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI + 0.20;
        LMK.put(matGranitePave, box(frame(dx8, dz8, a), 0, 0, 0.46, 22.8, 0.14, 2.4), fidKit);
      }
      LMK.put(matScbdCream, cyl(dx8, dz8, 0.56, 0.62, 3.8, 3.6, 20), fidKit);
      LMK.put(matScbdSilver, cyl(dx8, dz8, 1.18, 2.4, 0.42, 0.18, 10), fidKit);
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + 0.58;
        scbdSiteProps.putFloralParterreBed(dx8 + Math.cos(a) * 7.6, dz8 + Math.sin(a) * 7.6, a + Math.PI * 0.5, 5.2, 2.0, { fid: fidKit });
        scbdSiteProps.putHeritageLamp(dx8 + Math.cos(a) * 12.2, dz8 + Math.sin(a) * 12.2, 0.24, a, fidKit);
      }
    }

    /* 10) JL. SENOPATI ASHTA GREEN PAINTED BIKE LANE & GRANITE SIDEWALK PROMENADE (verified Street View Jun 2025 step_102_shot_1!) */
    {
      const fSeno = frame(-2298.0, 5138.0, 0.16);
      LMK.put(matGranitePave, box(fSeno, 0, 0, 0.08, 86.0, 0.14, 5.4), fidKit);
      LMK.put(matTactileYel,  box(fSeno, 0, -0.6, 0.22, 84.0, 0.02, 0.34), fidKit);
      LMK.put(matHedgeDark,   box(fSeno, 0, +3.6, 0.20, 84.0, 0.03, 1.85), fidKit); // signature Jakarta green painted bike lane!
      scbdSiteProps.putFloralParterreBed(-2326.0, 5130.5, 0.16, 18.0, 2.2, { fid: fidKit });
      scbdSiteProps.putFloralParterreBed(-2270.0, 5139.5, 0.16, 18.0, 2.2, { fid: fidKit });
    }

    /* 11) PHOTO-VERIFIED SCBD SUDIRMAN MAIN ENTRY TWIN CURVED SPACE-FRAME ARCH GATEHOUSE (-2448.0, 4603.0, step_60_shot_1_sudirman_scbd_arch.png!) */
    {
      const fGateS = frame(-2448.0, 4603.0, -0.67); // +u spans cleanly across w936169144 Sudirman entry carriageway!
      const gSpan = 20.5, clearH = 5.65;
      /* Brick-paved speed-table crosswalk strip under the twin arched space-frame gate canopies */
      LMK.put(matTravPlanter, box(fGateS, 0, 0, 0.03, gSpan, 0.05, 5.2), fidKit);
      for (const sd of [-1, 0, 1]) {
        const pu = sd * (gSpan * 0.46);
        const [px, pz] = fGateS.P(pu, 0);
        LMK.put(matBlackGranite, box(fGateS, pu, 0, PLINTH_EMBED_Y, 1.15, 0.72, 3.6), fidKit);
        for (const dv of [-1.45, +1.45]) {
          const [cxP, czP] = fGateS.P(pu, dv);
          LMK.put(matScbdSilver, cyl(cxP, czP, 0.55, clearH, 0.18, 0.16, 8), fidKit);
        }
      }
      /* Twin curved silver tubular space-frame arched canopies + clear translucent skylight barrel over left & right carriageways */
      for (const bayU of [-gSpan * 0.23, +gSpan * 0.23]) {
        const bayW = gSpan * 0.45;
        const [bx, bz] = fGateS.P(bayU, 0);
        const gArch = new THREE.CylinderGeometry(bayW * 0.54, bayW * 0.54, 4.4, 14, 1, false, 0, Math.PI)
          .rotateZ(Math.PI * 0.5).rotateY(fGateS.ry + Math.PI * 0.5).scale(1, 0.24, 1).translate(bx, clearH + 0.12, bz);
        LMK.put(matScbdSilver, (gArch.index ? gArch.toNonIndexed() : gArch), fidKit);
        LMK.put(matScbdDark, box(fGateS, bayU, 0, clearH - 0.06, bayW, 0.24, 4.6), fidKit);
      }
      /* Central security pos satpam booth & stainless pedestrian bollards flanking the SCBD Sudirman entry */
      LMK.put(matScbdDark,   box(fGateS, 0, 0, 0.55, 1.45, 2.55, 2.85), fidKit);
      LMK.put(matScbdSilver, box(fGateS, 0, 0, 3.10, 1.65, 0.16, 3.15), fidKit);
      putFrame3DText(fGateS, 0, -2.35, clearH + 0.25, -1, 'SCBD', 1.35, 0.24, mat3DWhite, fidKit, { track: 0.22, carrierMat: matBlackGranite });
      putFrame3DText(fGateS, 0, +2.35, clearH + 0.25, +1, 'SCBD', 1.35, 0.24, mat3DWhite, fidKit, { track: 0.22, carrierMat: matBlackGranite });
    }

    /* 12) 4 PHOTO-VERIFIED BLACK GRANITE SCBD BATIK-DIAMOND CORNER MONUMENTS (step_114_shot_1.png!) */
    for (const [mx, mz, mang] of [
      [-2063.5, 4648.5,  0.42], // Pacific Place SW / Discovery / Equity corner (exact photo spot step_114_shot_1!)
      [-2436.0, 4614.0, -0.67], // Jl. Jend. Sudirman SCBD main gateway
      [-2156.0, 5016.0,  0.18], // Jl. Senopati / District 8 / Lot 17 gateway
      [-1662.0, 4722.0,  0.45], // East SCBD / Jl. Widya Chandra gateway
    ]) {
      if (hitsDrive(mx, mz, 1.2) || inBld(mx, mz, 1.0)) continue;
      scbdSiteProps.putScbdCornerMonolith(mx, mz, mang, { width: 5.8, height: 3.85, fid: fidKit });
      const fMon3 = frame(mx, mz, mang);
      putFrame3DText(fMon3, 0, +0.42, 1.55, +1, 'SCBD', 0.88, 0.16, mat3DWhite, fidKit, { track: 0.20 });
      putFrame3DText(fMon3, 0, -0.42, 1.55, -1, 'SCBD', 0.88, 0.16, mat3DWhite, fidKit, { track: 0.20 });
    }

    /* 13) JAKARTA APILL TRAFFIC SIGNALS, OVERHEAD RPPJ WAYFINDING GANTRIES, SCBD SHUTTLE HALTES & DRAINAGE/UTILITY SUITES! */
    const apillSpots = [
      [-2060.0, 4668.0,  0.02], [-2037.0, 4644.0,  3.16], // Pacific Place SW / Equity / Discovery 4-way
      [-1885.0, 4666.0,  0.02], [-1861.5, 4641.0,  3.16], // Pacific Place SE / Electronic City / Capital Res
      [-2135.5, 4818.0,  0.02], [-2113.0, 4800.0,  3.16], // District 8 / Revenue / PCP Junction
      [-2240.0, 4695.0,  0.02], [-2218.0, 4674.0,  3.16], // Sequis / Energy / Equity West
      [-1688.0, 4748.0,  0.42], [-1665.0, 4725.0,  3.56], // East SCBD / Widya Chandra 4-way
      [-2023.0, 5070.0,  0.15], [-1916.0, 5054.0,  3.26], // Lot 17 South / 18 Parc Place Northway
      [-2252.0, 5168.0,  0.22], [-2230.0, 5182.0,  3.36], // Jl. Senopati / Gunawarman / ASHTA
      [-2458.0, 4594.0, -0.67],                           // Jl. Jend. Sudirman SCBD Entry
    ];
    for (const [ax, az, aang] of apillSpots) {
      if (hitsDrive(ax, az, 0.8) || inBld(ax, az, 0.8)) continue;
      scbdSiteProps.putJakartaApillSignal(ax, az, aang, { armLen: 5.0, poleH: 6.2, fid: fidKit });
    }
    // The Tulodong Atas 2 portal belongs upstream of the tunnel turn.
    // Its park-side walk also replaces the Eastway bars straddling the kerb.
    putParkStreetEdges(ctx, fidKit, inBld, {
      silver: matScbdSilver, dark: matScbdDark, white: matTentWhite,
      granite: matGranitePave, yellow: matTactileYel, teal: matGreenTer, blue: matLotBlue,
    });
    /* Other SCBD approaches still use the generic RPPJ. */
    const gantrySpots = [
      [-1872.0, 4796.0,  0.02, 12.8], // SCBD Eastway between SCBD Park & Electronic City
      [-2280.0, 4710.0,  0.22, 13.5], // Bundaran SCBD approaching Energy / Sequis
      [-1720.0, 4762.0,  0.42, 12.5], // East SCBD approaching Kusuma Candra / Widya Chandra
      [-2320.0, 5142.0,  0.20, 14.0], // Jl. Senopati approaching ASHTA District 8
    ];
    for (const [gx, gz, gang, gspan] of gantrySpots) {
      scbdSiteProps.putWayfindingGantryRPPJ(gx, gz, gang, gspan, { clearH: 5.5, fid: fidKit });
    }
    /* Curated SCBD Shuttle / TransJakarta Feeder Bus Haltes + Stormwater Drain Grates & PLN Utility Cabinets */
    for (const [hx, hz, hang] of [
      [-1962.0, 4642.0,  0.00], // Pacific Place South / PAUL SCBD Shuttle Halte
      [-2066.0, 4872.0,  1.57], // Pacific Century Place East SCBD Shuttle Halte
      [-2242.0, 4672.0, -0.24], // Sequis Tower / Energy SCBD Shuttle Halte
      [-1862.0, 4730.0,  1.57], // Electronic City West SCBD Shuttle Halte
      [-2344.0, 5126.0,  0.18], // ASHTA District 8 Jl. Senopati Halte
    ]) {
      if (!hitsDrive(hx, hz, 1.0) && !inBld(hx, hz, 1.0)) {
        scbdSiteProps.putHalteFeeder(hx, hz, hang, { fid: fidKit });
      }
    }
    for (const [ux, uz, uang, hasCctv] of [
      [-2040.0, 4680.0, 0.02, true],  [-1882.0, 4680.0, 0.02, true],
      [-2062.0, 4824.0, 1.57, false], [-2220.0, 4664.0, -0.20, true],
      [-1858.0, 4755.0, 1.57, false], [-2000.0, 5055.0, 0.15, true],
      [-2286.0, 5132.0, 0.18, true],  [-1695.0, 4748.0, 0.40, false],
    ]) {
      if (!hitsDrive(ux, uz, 0.6) && !inBld(ux, uz, 0.6)) {
        scbdSiteProps.putStreetDrainageAndUtility(ux, uz, uang, { withCabinet: true, withHydrant: true, withCctv: hasCctv, fid: fidKit });
      }
    }

    /* 14) Taman Widya Chandra and west SCBD pocket lighting */
    {
      /* A) Taman Widya Chandra (w28197413: -1590, 4909 — full neighborhood urban park with walkways, gazebo plaza, lamps, floral beds & volumetric trees!) */
      const fTwc = frame(-1590.0, 4909.0, 0.08);
      LMK.put(matGranitePave, cyl(-1590.0, 4909.0, 0.04, 0.18, 12.5, 12.2, 24), fidKit);
      LMK.put(matGranitePave, box(fTwc, 0, 0, 0.04, 3.2, 0.14, 96.0), fidKit);
      LMK.put(matGranitePave, box(fTwc, 0, 0, 0.04, 34.0, 0.14, 3.2), fidKit);
      LMK.put(matScbdCream,   cyl(-1590.0, 4909.0, 0.20, 0.24, 5.2, 5.0, 16), fidKit);
      for (const a of [0, 1.57, 3.14, 4.71]) {
        const [px, pz] = fTwc.P(Math.cos(a) * 3.6, Math.sin(a) * 3.6);
        LMK.put(matScbdDark, cyl(px, pz, 0.40, 3.1, 0.14, 0.12, 6), fidKit);
      }
      LMK.put(matTravPlanter, cyl(-1590.0, 4909.0, 3.50, 0.26, 5.4, 1.8, 12), fidKit);
      for (const dv of [-34, -18, +18, +34]) {
        for (const sd of [-1, 1]) {
          const [fx, fz] = fTwc.P(sd * 9.5, dv);
          if (!hitsDrive(fx, fz, 1.5) && !inBld(fx, fz, 1.5)) {
            scbdSiteProps.putFloralParterreBed(fx, fz, 0.08, 7.5, 2.4, { fid: fidKit });
            pushStage1Tree(fx + sd * 5.2, fz, dv % 36 === 0 ? 'tabebuya_yel' : 'ketapang_tier', 0.92, 6.5);
          }
        }
      }
      for (const dv of [-26, 0, +26]) {
        const [lx, lz] = fTwc.P(-2.8, dv);
        scbdSiteProps.putHeritageLamp(lx, lz, 0.18, 0.08, fidKit);
        const [bx, bz] = fTwc.P(+2.8, dv + 4.0);
        scbdSiteProps.putBenchAndBins(bx, bz, 0.08, 0.18, fidKit);
      }

      /* w943460509 narrows towards the road: keep both light points,
         not the former rectangular paver and parterre over the kerb. */
      scbdSiteProps.putScbdDoublePostLamp(-2182.0, 4809.9, 0.02, { height: 5.2, fid: fidKit });
      scbdSiteProps.putScbdDoublePostLamp(-2154.0, 4809.9, 0.02, { height: 5.2, fid: fidKit });
    }
  }

  /* =========================================================================
     3) SCULPTED 3D VOLUMETRIC TROPICAL SHRUB, HEDGE & LANDSCAPE ENGINE
        - Eliminates 100% of pitch-black 2D leaf-atlas billboard blobs (and saves 1 shader key!)
        - All trees & rooftop palms route to JakSim volumetric wind-baked EXTRA_TREES (TMAT.leaf SSS!)
        - All shrubs, manicured curb hedges, Heliconia & topiaries use sunlit 3D volumetric geometry!
     ========================================================================= */
  const matFoliageSolid = archSolidPBR(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.0 }), 'scbdVC1', { scale: 0.42, wetK: 0.14 });

  /* Stratum 3A: Sculpted 3D Multi-Tiered Cloud-Pruned Tropical Shrub Cluster (sunlit layered emerald-chartreuse crown!) */
  const gLushBush = M([
    col(cy(0.62, 0.56, 0.14, 9, 0, 0.00, 0), [0.22, 0.18, 0.14]),              // mulched soil collar
    col(cy(0.64, 0.54, 0.34, 9, 0.00, 0.10, 0.00), [0.16, 0.38, 0.13]),        // deep foliage skirt
    col(cy(0.56, 0.40, 0.32, 9, -0.26, 0.24, +0.16), [0.24, 0.52, 0.18]),      // lobe 1
    col(cy(0.52, 0.36, 0.30, 9, +0.28, 0.22, -0.14), [0.28, 0.58, 0.20]),      // lobe 2
    col(cy(0.46, 0.30, 0.28, 8, +0.06, 0.32, +0.24), [0.32, 0.62, 0.22]),      // lobe 3
    col(cy(0.44, 0.26, 0.26, 8, -0.12, 0.34, -0.22), [0.30, 0.60, 0.21]),      // lobe 4
    col(cy(0.38, 0.18, 0.24, 8, 0.02, 0.48, 0.02), [0.40, 0.70, 0.25]),        // sunlit top shoot crown
  ]);

  /* Stratum 3B: Street-View-Verified Continuous Clipped Box Hedge Module (step_391_shot_1, step_417_shot_1, step_414_shot_1!) */
  const gHedgeBlock = M([
    col(bx(2.86, 0.10, 0.84, 0, 0.05, 0), [0.24, 0.19, 0.14]),                 // dark soil/mulch toe
    col(bx(2.84, 0.42, 0.80, 0, 0.29, 0), [0.18, 0.44, 0.15]),                 // dense clipped box-hedge sides
    col(bx(2.74, 0.14, 0.72, 0, 0.56, 0), [0.34, 0.64, 0.22]),                 // sunlit clipped lime-green upper flush
    col(bx(0.86, 0.08, 0.58, -0.82, 0.65, 0.04), [0.44, 0.72, 0.24]),          // organic shoot relief 1
    col(bx(0.92, 0.09, 0.56, +0.06, 0.66, -0.04), [0.40, 0.68, 0.23]),         // organic shoot relief 2
    col(bx(0.84, 0.08, 0.58, +0.86, 0.65, 0.03), [0.46, 0.74, 0.25]),          // organic shoot relief 3
  ]);

  /* Stratum 4A: Architectural 3D Broad-Leaf Heliconia Clump with Crimson-Orange Flower Bracts */
  const gHeliconia = (() => {
    const parts = [col(cy(0.42, 0.36, 0.12, 8, 0, 0.0, 0), [0.22, 0.18, 0.14])];
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2 + 0.2;
      const gLeaf = new THREE.BoxGeometry(0.28, 1.15, 0.06).translate(0, 0.58, 0);
      gLeaf.rotateX(0.48 + (k % 2) * 0.14);
      gLeaf.rotateY(a);
      gLeaf.translate(Math.cos(a) * 0.14, 0.08, Math.sin(a) * 0.14);
      gLeaf.deleteAttribute('uv');
      parts.push(col((gLeaf.index ? gLeaf.toNonIndexed() : gLeaf), k % 2 === 0 ? [0.22, 0.56, 0.18] : [0.30, 0.64, 0.22]));
    }
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + 0.5;
      parts.push(col(cy(0.05, 0.09, 0.42, 6, Math.cos(a) * 0.16, 0.85, Math.sin(a) * 0.16), [0.88, 0.26, 0.14]));
    }
    return M(parts);
  })();

  /* Stratum 4B: Multi-tiered organic clipped tropical boxwood topiary + Black Steel Tree Collar + Bamboo Tree-Staking Frame */
  const gTopiary = M([
    col(cy(0.62, 0.48, 0.42, 9, 0, 0.02, 0), [0.22, 0.48, 0.17]),
    col(cy(0.50, 0.34, 0.38, 9, 0.06, 0.38, -0.04), [0.30, 0.58, 0.21]),
    col(cy(0.32, 0.18, 0.26, 8, -0.04, 0.70, 0.05), [0.38, 0.66, 0.24]),
  ]);
  const gTreeCollar = col(cy(0.58, 0.56, 0.72, 12, 0, 0, 0), [0.14, 0.16, 0.19]);
  /* Authentic SCBD 4-Post Dark-Timber/Steel Tree-Staking Frame (verified step_126_shot_3_scbd_totem_post.png!) */
  const gTreeStake = M([
    ...[[0.52, 0.52], [-0.52, 0.52], [0.52, -0.52], [-0.52, -0.52]].map(([dx, dz]) =>
      col(bx(0.08, 2.25, 0.08, dx, 1.12, dz), [0.26, 0.19, 0.14])),
    ...[0.72, 1.48, 2.12].flatMap(yy => [
      col(bx(1.12, 0.07, 0.07, 0, yy, 0.52), [0.28, 0.20, 0.15]),
      col(bx(1.12, 0.07, 0.07, 0, yy, -0.52), [0.28, 0.20, 0.15]),
      col(bx(0.07, 0.07, 1.12, 0.52, yy, 0), [0.28, 0.20, 0.15]),
      col(bx(0.07, 0.07, 1.12, -0.52, yy, 0), [0.28, 0.20, 0.15]),
    ]),
  ]);

  /* Sunlit SCBD Street-View-Verified Botanical Tints (1:1 to step_558_shot_1, step_628_shot_1/2, step_653_shot_1 — ZERO neon magenta!) */
  const BUSH_TINTS = [
    [0.92, 1.06, 0.84], // 0: lush emerald Teh-tehan hedge
    [1.14, 1.16, 0.70], // 1: sunlit chartreuse-lime Arachis/Duranta (step_558_shot_1!)
    [0.84, 1.00, 0.78], // 2: rich manicured tropical shrub
    [0.58, 0.30, 0.44], // 3: natural deep wine-burgundy Loropetalum / Tradescantia (step_558_shot_1 & step_628_shot_1!)
    [0.92, 0.42, 0.38], // 4: muted burgundy-red Cordyline / Pucuk Merah
    [0.94, 0.96, 0.84], // 5: cream-variegated Widya Chandra border shrub (step_628_shot_1/2!)
  ];

  const lushBushes = [], hedgeBlocks = [], heliconias = [], topiaries = [], treeCollars = [], treeStakes = [];

  const pushRoyal = (x, y, z, sc = 1.0, { skipGuard = false, minDist = 4.2 } = {}) => {
    /* Route ALL palms (both ground AND elevated rooftops!) to volumetric wind-baked Stage-1 EXTRA_TREES! */
    return pushStage1Tree(x, z, 'palem', sc * (y >= 2.0 ? 0.78 : 0.96), Math.max(minDist, 5.5), { skipGuard, yBase: y >= 2.0 ? y : 0.08 });
  };
  const pushCanopy = (x, y, z, sc = 1.0, { withCollar = false, skipGuard = false, minDist = 8.2, species = null } = {}) => {
    const r = h01(x, z, 2);
    const sp = species || (r < 0.48 ? 'ketapang_tier' : r < 0.72 ? 'glodokan' : r < 0.88 ? 'tabebuya' : 'tabebuya_yel');
    const ok = pushStage1Tree(x, z, sp, sc * 0.96, Math.max(minDist, 7.8), { skipGuard, roadPad: 2.3, bldPad: 2.6, yBase: y >= 2.0 ? y : 0.08 });
    if (ok && withCollar && y > 0.12) treeCollars.push([x, y, z, 0, 1, 1, 1]);
    return ok;
  };
  const pushMid = (x, y, z, sc = 1.0, { skipGuard = false } = {}) => {
    /* Route mid-height rooftop & plaza palms cleanly into compact volumetric Stage-1 EXTRA_TREES! */
    return pushStage1Tree(x, z, 'palem', sc * 0.56, 3.8, { skipGuard, roadPad: 1.8, bldPad: 1.6, yBase: y >= 2.0 ? y : 0.08 });
  };
  const pushBush = (x, y, z, sc = 1.0, { skipGuard = false, minDist = 2.0, accent = true } = {}) => {
    if (y <= 1 && (parkVerge(x,z) || nativeBeds.owns(x,z))) return false;
    if (!skipGuard) {
      if (hitsDrive(x, z, 1.35) || inBld(x, z, 1.25) || inParkingPoly(x, z, 1.2)) return false;
      if (!bushHash.tryInsert(x, z, minDist)) return false;
    }
    const r = h01(x, z, 4), r2 = h01(x, z, 5);
    let idx = Math.floor(r * 3);
    if (accent && r2 > 0.72) idx = 3;      // Purple Tradescantia / Ruellia
    else if (accent && r2 > 0.86) idx = 4; // Burgundy Cordyline / Pucuk Merah
    else if (accent && r2 > 0.94) idx = 5; // Pastel Bougainvillea
    const t = BUSH_TINTS[idx];
    lushBushes.push([x, y, z, r * 6.28, sc * (0.88 + r2 * 0.24), sc * (0.84 + r * 0.26), sc * (0.88 + r2 * 0.24), t[0], t[1], t[2]]);
    return true;
  };

  /* Helper: Fill curated park/buffer groves with volumetric Stage-1 trees ONLY (ZERO random scattered bush confetti on grass/asphalt!) */
  const populateGreenBelt = (x0, x1, z0, z1, { treeStep = 14.0, palmRatio = 0.28, canopyScale = 0.96, collar = false, withTrembesi = false } = {}) => {
    for (let x = x0; x <= x1; x += treeStep) {
      for (let z = z0; z <= z1; z += treeStep) {
        const jx = x + (h01(x, z, 11) - 0.5) * treeStep * 0.36;
        const jz = z + (h01(x, z, 12) - 0.5) * treeStep * 0.36;
        if (inParkingPoly(jx, jz, 2.2)) continue;
        const r = h01(jx, jz, 13);
        if (r < palmRatio) pushRoyal(jx, 0.14, jz, 0.92 + r * 0.22, { minDist: treeStep * 0.72 });
        else if (withTrembesi && r > 0.76 && !inBld(jx, jz, 7.5)) pushCanopy(jx, 0.14, jz, canopyScale, { withCollar: collar, minDist: 12.5, species: 'trembesi' });
        else pushCanopy(jx, 0.14, jz, canopyScale * (0.90 + r * 0.16), { withCollar: collar, minDist: treeStep * 0.74 });
      }
    }
  };

  /* =========================================================================
     4) BESPOKE LANDMARK ROOFTOP SKY-GARDENS & HERO PLANTING (1:1 TO SATELLITE!)
     ========================================================================= */
  /* A) Capital Residence Iconic North Retaining Wall: 14 Royal Palms + Continuous Bush Understorey! */
  for (let x = -1838; x <= -1754; x += 6.0) {
    pushRoyal(x, 3.0, 4645.5, 0.94, { skipGuard: true });
    pushBush(x + 1.8, 3.0, 4646.2, 0.95, { skipGuard: true, accent: true });
    pushBush(x - 1.8, 3.0, 4645.0, 0.85, { skipGuard: true, accent: false });
    heliconias.push([x + 3.0, 3.0, 4646.8, x * 0.2, 1.2, 0.95, 1.2]);
  }

  /* B) Pacific Place Rooftop Classical Scalloped Dome Sky-Garden, NW Freeform Lagoon & South Pool Terrace (ALL flush on y=30.65m, 1:1 Google Earth!) */
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2 + 0.10;
    const rx = -1949.5 + Math.cos(a) * 26.8, rz = 4542.0 + Math.sin(a) * 26.8;
    pushRoyal(rx, 30.65, rz, 0.68, { skipGuard: true });
    pushMid(-1949.5 + Math.cos(a + 0.19) * 31.8, 30.65, 4542.0 + Math.sin(a + 0.19) * 31.8, 0.78, { skipGuard: true });
  }
  for (let k = 0; k < 56; k++) {
    const a = (k / 56) * Math.PI * 2;
    const rad = (k % 2 === 0) ? 23.6 : 32.6;
    const bx0 = -1949.5 + Math.cos(a) * rad, bz0 = 4542.0 + Math.sin(a) * rad;
    if (bx0 < -1989 && bz0 > 4542 && bz0 < 4580) continue;
    pushBush(bx0, 30.65, bz0, 1.05, { skipGuard: true, accent: true });
  }
  /* Tennis court perimeter green bushes (exact w1505237986 borders) */
  for (let z = 4546; z <= 4576; z += 4.2) {
    pushBush(-1990.8, 30.65, z, 0.90, { skipGuard: true, accent: false });
    pushBush(-2008.8, 30.65, z, 0.90, { skipGuard: true, accent: false });
  }
  /* NW Organic Freeform Lagoon Resort Garden (-1993, 4505, y=30.65m — ZERO floating inside North Tower!) */
  for (const [px, pz] of [
    [-2007, 4494], [-2008, 4504], [-2006, 4515], [-1998, 4520],
    [-1986, 4520], [-1978, 4512], [-1978, 4496], [-1986, 4488], [-1998, 4489],
  ]) {
    pushMid(px, 30.65, pz, 0.80, { skipGuard: true });
    pushBush(px + 1.6, 30.65, pz + 1.2, 0.96, { skipGuard: true, accent: true });
    pushBush(px - 1.4, 30.65, pz - 1.2, 0.90, { skipGuard: true, accent: false });
  }
  /* South Resort Pool Garden (-1942, 4618, y=30.65m between Twin Ritz-Carlton Residences!) */
  for (const [px, pz] of [[-1960, 4614], [-1960, 4623], [-1924, 4614], [-1924, 4623], [-1948, 4625], [-1936, 4625]]) {
    pushMid(px, 30.65, pz, 0.76, { skipGuard: true });
    pushBush(px + 1.4, 30.65, pz, 0.94, { skipGuard: true, accent: true });
  }

  /* C) Discovery SCBD Twin-Pool Terrace (y=14.95m) */
  for (const dx of [-44, -36, -28, -20, -12]) {
    pushMid(-2111.8 + dx, 14.95, 4617.8, 0.78, { skipGuard: true });
    pushMid(-2111.8 + dx, 14.95, 4639.6, 0.78, { skipGuard: true });
    pushBush(-2111.8 + dx + 3.5, 14.95, 4617.8, 0.85, { skipGuard: true });
    pushBush(-2111.8 + dx + 3.5, 14.95, 4639.6, 0.85, { skipGuard: true });
  }

  /* D) Equity Tower South Podium Roof Sky-Garden (y=15.85m) */
  for (const [epx, epz] of [
    [-2124, 4755], [-2108, 4755], [-2092, 4755],
    [-2124, 4769], [-2092, 4769],
    [-2124, 4780], [-2108, 4780], [-2092, 4780],
  ]) {
    pushMid(epx, 15.85, epz, 0.84, { skipGuard: true });
    pushBush(epx + 2.2, 15.85, epz, 0.95, { skipGuard: true });
  }

  /* E) Office 8 Podium Pool Sky-Garden (y=16.0m), ASHTA Level 8 & North Wing Gardens (y=24.8m / 20.4m),
        The Energy & Sequis Green Podium Roofs! (Eliminates ALL bare flat green roof rectangles!) */
  for (let gx = -2366; gx <= -2332; gx += 6.5) {
    for (let gz = 5074; gz <= 5106; gz += 7.5) {
      if (Math.abs(gx + 2349) < 12 && Math.abs(gz - 5085) < 7) continue; // clear pool water
      pushBush(gx, 16.05, gz, 1.05, { skipGuard: true, accent: true });
      if ((Math.round(gx + gz) % 2) === 0) pushMid(gx + 1.5, 16.05, gz + 1.2, 0.78, { skipGuard: true });
    }
  }
  /* ASHTA North Wing rooftop garden (y=20.4m); w498714775 is the 138 m hotel tower, no roof planting on it */
  for (const [ax, ay, az] of [
    [-2298, 20.4, 4984], [-2298, 20.4, 4998], [-2266, 20.4, 4984], [-2266, 20.4, 4998],
  ]) {
    pushMid(ax, ay, az, 0.76, { skipGuard: true });
    pushBush(ax + 2.2, ay, az + 1.2, 1.0, { skipGuard: true });
    pushBush(ax - 2.2, ay, az - 1.2, 0.95, { skipGuard: true });
  }
  /* The Energy Building & Sequis Tower Green Terraced Podium Roofs */
  for (const [tx, ty, tz] of [
    [-2378, 16.2, 4620], [-2368, 16.2, 4634], [-2358, 16.2, 4646], [-2372, 16.2, 4648],
    [-2280, 11.7, 4602], [-2268, 11.7, 4614], [-2256, 11.7, 4626], [-2274, 11.7, 4630],
  ]) {
    pushMid(tx, ty, tz, 0.80, { skipGuard: true });
    pushBush(tx + 2.4, ty, tz + 1.6, 1.05, { skipGuard: true });
    pushBush(tx - 2.4, ty, tz - 1.6, 1.00, { skipGuard: true });
  }

  /* =========================================================================
     5) CURATED REGIONAL GREEN ZONES (VOLUMETRIC WIND-BAKED TREES, ZERO NOISE CARPET!)
     ========================================================================= */
  /* ZONE 1: Habitat lawn pockets are authored in scbd-mapped-gardens. */

  /* ZONE 2: promenade furnishings and in-seat vegetation belong to scbd-promenade.js. */
  populateGreenBelt(-2034, -1888, 4754, 4836, { treeStep: 15.0, bushStep: 6.2, palmRatio: 0.30, canopyScale: 0.94, bushScale: 0.96 });
  populateGreenBelt(-2032, -1892, 4974, 5046, { treeStep: 14.5, bushStep: 5.8, palmRatio: 0.26, canopyScale: 0.96, bushScale: 0.98 });

  /* ZONE 3: LOT 17 PERIMETER GREEN BELTS (strictly framing OUTSIDE the painted parking lots!) */
  populateGreenBelt(-2175, -2038, 4926, 4956, { treeStep: 13.0, bushStep: 5.4, palmRatio: 0.22, canopyScale: 1.00, bushScale: 1.02, withTrembesi: true });
  populateGreenBelt(-2176, -2152, 4960, 5112, { treeStep: 13.5, bushStep: 5.4, palmRatio: 0.24, canopyScale: 0.98, bushScale: 1.00 });
  populateGreenBelt(-2165, -2010, 5106, 5126, { treeStep: 13.5, bushStep: 5.4, palmRatio: 0.24, canopyScale: 0.98, bushScale: 1.00 });
  populateGreenBelt(-2068, -2032, 4960, 5018, { treeStep: 13.5, bushStep: 5.4, palmRatio: 0.26, canopyScale: 0.96, bushScale: 0.98 });

  /* ZONE 4: EAST SCBD EMERALD RIBBON (Capital East, Elysee, Electronic City, Kusuma Candra, H Club!) */
  populateGreenBelt(-1762, -1706, 4560, 4606, { treeStep: 13.5, bushStep: 5.5, palmRatio: 0.24, canopyScale: 0.98, bushScale: 1.00 });
  populateGreenBelt(-1762, -1706, 4674, 4760, { treeStep: 13.5, bushStep: 5.5, palmRatio: 0.24, canopyScale: 0.98, bushScale: 1.00, withTrembesi: true });
  populateGreenBelt(-1872, -1742, 4778, 4832, { treeStep: 14.5, bushStep: 5.8, palmRatio: 0.26, canopyScale: 0.96, bushScale: 0.98 });
  populateGreenBelt(-1872, -1768, 4836, 4924, { treeStep: 15.0, bushStep: 6.0, palmRatio: 0.26, canopyScale: 0.96, bushScale: 0.98 });

  /* ZONE 5: WEST SCBD, FAIRGROUNDS, BUNDARAN SCBD, ENERGY, SEQUIS, DISCOVERY & GRANDLUCKY */
  populateGreenBelt(-2395, -2165, 4580, 4815, { treeStep: 15.5, bushStep: 6.4, palmRatio: 0.28, canopyScale: 0.96, bushScale: 0.98 });
  /* Bundaran SCBD roundabout shrubs (palms routed cleanly to Stage-1 EXTRA_TREES inside scbd-district-env.js!) */
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    pushBush(-2335.0 + Math.cos(a + 0.5) * 9.5, 0.22, 4754.0 + Math.sin(a + 0.5) * 9.5, 1.06, { skipGuard: true, accent: true });
  }

  /* ZONE 6: DISTRICT 8, ASHTA SENOPATI, REVENUE & BLACK OWL COURTYARDS */
  populateGreenBelt(-2395, -2175, 4815, 5148, { treeStep: 15.5, bushStep: 6.2, palmRatio: 0.30, canopyScale: 0.96, bushScale: 0.98 });
  /* ASHTA Senopati drive: palms in the beds either side of the drive mouth (palms at the tower base come from ashta-district8.js) */
  for (const [rxP, rzP] of [[-2322, 5130.0], [-2313, 5131.3]]) {
    pushRoyal(rxP, 0.16, rzP, 0.94, { minDist: 5.0 });
    pushBush(rxP + 1.5, 0.14, rzP + 1.0, 0.96);
  }

  /* =========================================================================
     6) OSM-ROAD-DRIVEN REGIONAL BOULEVARD TREES, CONTINUOUS BUSH STRIPS,
        SCBD LED LAMPS, BENCHES, BINS & HYDRANTS (100% ALIGNED TO EVERY ROAD!)
     ========================================================================= */
  /* Authentic SCBD Sculptural Twin Cross-Arm Street Lamp (verified step_106_shot_4_str.png!) */
  const gScbdLamp = M([
    col(cy(0.12, 0.08, 9.6, 8, 0, 0, 0), [0.64, 0.67, 0.71]),
    col(bx(0.08, 0.08, 2.2, 0, 7.6, 0), [0.68, 0.71, 0.75]),       // mid architectural cross-spar
    col(bx(3.2, 0.09, 0.11, 0, 9.45, 0), [0.66, 0.69, 0.73]),      // twin top arms
    col(bx(0.90, 0.09, 0.36, +1.55, 9.42, 0), [0.96, 0.93, 0.82]), // luminaire head E
    col(bx(0.90, 0.09, 0.36, -1.55, 9.42, 0), [0.96, 0.93, 0.82]), // luminaire head W
  ]);
  /* Authentic SCBD Yellow-and-Black Striped Intersection Corner Bollard (verified step_4_shot_2.png!) */
  const gYelBlkBollard = M([
    col(cy(0.11, 0.11, 0.22, 10, 0, 0.00, 0), [0.11, 0.12, 0.14]),
    col(cy(0.11, 0.11, 0.22, 10, 0, 0.22, 0), [0.92, 0.76, 0.12]),
    col(cy(0.11, 0.11, 0.22, 10, 0, 0.44, 0), [0.11, 0.12, 0.14]),
    col(cy(0.11, 0.11, 0.22, 10, 0, 0.66, 0), [0.92, 0.76, 0.12]),
    col(cy(0.11, 0.10, 0.10, 10, 0, 0.88, 0), [0.11, 0.12, 0.14]),
  ]);
  const gBench = M([
    col(bx(2.0, 0.10, 0.52, 0, 0.46, 0), [0.60, 0.42, 0.26]),  // teak slat seat
    col(bx(2.0, 0.34, 0.08, 0, 0.72, -0.22), [0.56, 0.39, 0.24]), // backrest
    col(bx(0.14, 0.46, 0.48, -0.82, 0.23, 0), [0.18, 0.20, 0.24]),
    col(bx(0.14, 0.46, 0.48, +0.82, 0.23, 0), [0.18, 0.20, 0.24]),
  ]);
  const gBollard = M([
    col(cy(0.11, 0.11, 0.82, 10, 0, 0, 0), [0.11, 0.12, 0.14]),
    col(cy(0.115, 0.115, 0.07, 10, 0, 0.82, 0), [0.96, 0.90, 0.72]),
    col(cy(0.11, 0.11, 0.05, 10, 0, 0.89, 0), [0.14, 0.15, 0.18]),
  ]);
  const gHydrant = M([
    col(cy(0.12, 0.10, 0.76, 8, 0, 0, 0), [0.78, 0.14, 0.14]),
    col(cy(0.14, 0.12, 0.12, 8, 0, 0.74, 0), [0.82, 0.16, 0.16]),
  ]);
  const gSortBin = M([
    col(bx(0.95, 0.88, 0.42, 0, 0.44, 0), [0.20, 0.22, 0.25]),
    col(bx(0.38, 0.12, 0.34, -0.22, 0.88, 0), [0.18, 0.56, 0.28]),
    col(bx(0.38, 0.12, 0.34, +0.22, 0.88, 0), [0.86, 0.68, 0.16]),
  ]);

  const bollards = [], yelBlkBollards = [], scbdLamps = [], benches = [], hydrants = [], bins = [];

  /* Walk EVERY vehicular road across SCBD core (x:-2450..-1665, z:4425..5155) and dress BOTH curbs automatically! */
  const inOpenParkingLot = (x, z) =>
    (x > -2142 && x < -2075 && z > 4964 && z < 5016) || // Lot 17 North open parking bays
    (x > -2158 && x < -2016 && z > 5040 && z < 5094) || // Lot 17 South open parking bays
    (x > -2504 && x < -2416 && z > 4806 && z < 4870);   // GrandLucky open parking bays
  for (let ri = 0; ri < scbdDrives.length; ri++) {
    const rd = scbdDrives[ri], r = rd.r;
    if (r.underpass || r.y) continue;
    const pts = rd.pl.p, hw = (r.w || 6) * 0.5;
    const isMajor = /^(primary|secondary|tertiary|trunk|unclassified|residential)/.test(r.c || '');
    for (let i = 0; i < pts.length - 1; i++) {
      const ax = pts[i][0], az = pts[i][1], bx0 = pts[i + 1][0], bz0 = pts[i + 1][1];
      const mx = (ax + bx0) * 0.5, mz = (az + bz0) * 0.5;
      if (mx < -2455 || mx > -1660 || mz < 4420 || mz > 5160) continue;
      if (!isMajor && inOpenParkingLot(mx, mz)) continue;
      const dx = bx0 - ax, dz = bz0 - az, segL = Math.hypot(dx, dz);
      if (segL < 4.0) continue;
      const nx = -dz / segL, nz = dx / segL;
      const roadYaw = Math.atan2(-dz, dx);

      for (const sd of [-1, 1]) {
        /* 1) Photo-verified Multi-Tier Alternating Linear Clipped Box-Hedge Ribbons (step_558_shot_1 & step_628_shot_1/2:
              structured geometric alternating bands of chartreuse-lime + emerald Teh-tehan + wine-burgundy Loropetalum + cream-variegated border!) */
        if (isMajor && segL >= 12.0) {
          for (let s = 4.5; s < segL - 4.5; s += 3.0) {
            const sx = ax + (dx / segL) * s + nx * sd * (hw + 2.55);
            const sz = az + (dz / segL) * s + nz * sd * (hw + 2.55);
            if (!parkVerge(sx,sz) && !nativeBeds.owns(sx,sz) && !hitsDrive(sx, sz, 1.55) && !inBld(sx, sz, 1.45) && !inParkingPoly(sx, sz, 1.6) && bushHash.tryInsert(sx, sz, 2.5)) {
              const band = Math.floor(s / 6) % 4;
              const tH = band === 0 ? BUSH_TINTS[0] : band === 1 ? BUSH_TINTS[1] : band === 2 ? BUSH_TINTS[3] : BUSH_TINTS[5];
              hedgeBlocks.push([sx, 0.08, sz, roadYaw, 1.0, band === 1 || band === 3 ? 0.82 : 1.0, 1.0, tH[0], tH[1], tH[2]]);
            }
          }
        }

        /* 2) Formal Ketapang Kencana & Royal Palm boulevard allée (every 17.5 m along clear road verge, routed to volumetric Stage-1 EXTRA_TREES!) */
        for (let s = 6.0; s < segL - 5.0; s += 17.5) {
          const tx = ax + (dx / segL) * s + nx * sd * (hw + 3.25);
          const tz = az + (dz / segL) * s + nz * sd * (hw + 3.25);
          if (inParkingPoly(tx, tz, 2.0)) continue;
          const isPalmAve = (Math.abs(tx + 2050) < 35 && tz > 4450 && tz < 4920) || (tz > 4636 && tz < 4676 && tx > -2040 && tx < -1880) || (tx > -1985 && tx < -1895 && tz > 5020 && tz < 5180);
          if (isPalmAve && h01(tx, tz, 32) < 0.55) {
            pushRoyal(tx, 0.15, tz, 0.94, { minDist: 10.0 });
          } else {
            if (pushCanopy(tx, 0.15, tz, 0.94, { minDist: 11.5 }) && isMajor && h01(tx, tz, 39) < 0.30) {
              treeStakes.push([tx, 0.14, tz, roadYaw, 1, 1, 1]);
            }
          }
        }

        /* 3) Sleek SCBD LED street lamps + sidewalk benches, bins & hydrants strictly outside road lanes & parking lots */
        if (isMajor) {
          for (let s = 7.0; s < segL - 5.0; s += 24.0) {
            const lx = ax + (dx / segL) * s + nx * sd * (hw + 1.45);
            const lz = az + (dz / segL) * s + nz * sd * (hw + 1.45);
            if (nativeBeds.owns(lx,lz)) continue;
            if (r.id === 'w650564070' && Math.abs(lz - 4937.9) < 2.5) continue;
            if (!hitsDrive(lx, lz, 1.05) && !inBld(lx, lz, 0.75) && !inParkingPoly(lx, lz, 0.9) && lampHash.tryInsert(lx, lz, 18.0)) {
              const yawIn = roadYaw + (sd > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
              scbdLamps.push([lx, 0.14, lz, yawIn, 1, 1, 1]);
              if (onParkWalk(r.id, sd) && lz < 4990) continue; // leave the through path clear
              const rProp = h01(lx, lz, 33);
              const px = lx + nx * sd * 1.15, pz = lz + nz * sd * 1.15;
              if (!hitsDrive(px, pz, 1.1) && !inBld(px, pz, 0.85) && !inParkingPoly(px, pz, 1.0)) {
                if (rProp < 0.42) benches.push([px, 0.14, pz, yawIn - Math.PI * 0.5, 1, 1, 1]);
                else if (rProp < 0.76) bins.push([px, 0.14, pz, yawIn, 1, 1, 1]);
                else hydrants.push([px, 0.14, pz, 0, 1, 1, 1]);
              }
            }
          }
        }
      }
    }
  }

  /* =========================================================================
     7) PILLAR 5 (ANCILLARY): RAISED CREAM-TRAVERTINE PLANTERS & KANSTIN CURBS
     ========================================================================= */
  const addPlanterStrip = (x0, z0, x1, z1, width = 1.6, hWall = 0.42, { withHedge = true, withHeliconia = false, withTopiary = false, withKerb = true, redKerb = false } = {}) => {
    const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz);
    if (L < 1.5) return;
    const fr = frame((x0 + x1) * 0.5, (z0 + z1) * 0.5, Math.atan2(dz, dx));
    LMK.put(matTravPlanter, box(fr, 0, 0, 0.14, L, hWall, width), fidKit);
    LMK.put(matScbdCream,   box(fr, 0, 0, 0.14 + hWall, L + 0.12, 0.08, width + 0.14), fidKit);
    LMK.put(matSoilMulch,   box(fr, 0, 0, 0.14 + hWall - 0.04, L - 0.25, 0.06, Math.max(0.4, width - 0.32)), fidKit);
    if (withHedge) {
      LMK.put(matHedgeDark, box(fr, 0, 0, 0.14 + hWall, L - 0.30, 0.64, Math.max(0.45, width - 0.42)), fidKit);
      const nS = Math.max(2, Math.floor(L / 2.2));
      for (let k = 0; k < nS; k++) {
        const [sx, sz] = fr.P(((k + 0.5) / nS - 0.5) * (L - 0.8), 0);
        pushBush(sx, 0.14 + hWall, sz, 0.72, { skipGuard: true, accent: true });
      }
    }
    if (withHeliconia) {
      const nH = Math.max(2, Math.floor(L / 1.9));
      for (let k = 0; k < nH; k++) {
        const [hx, hz] = fr.P(((k + 0.5) / nH - 0.5) * (L - 0.8), 0);
        heliconias.push([hx, 0.14 + hWall, hz, fr.a + k * 0.9, 1.15, 0.95 + (k % 3) * 0.14, 1.15]);
      }
    }
    if (withTopiary) {
      const nT = Math.max(2, Math.floor(L / 2.8));
      for (let k = 0; k < nT; k++) {
        const [tx, tz] = fr.P(((k + 0.5) / nT - 0.5) * (L - 1.0), 0);
        topiaries.push([tx, 0.14 + hWall, tz, 0, 0.94, 0.94, 0.94]);
      }
    }
    if (withKerb) {
      const nK = Math.max(2, Math.round(L / 1.25));
      const altKerb = redKerb ? matKerbRed : matKerbBlk;
      for (let k = 0; k < nK; k++) {
        LMK.put(k % 2 === 0 ? matKerbWht : altKerb, box(fr, ((k + 0.5) / nK - 0.5) * L, width * 0.5 + 0.14, 0.14, L / nK - 0.04, 0.22, 0.24), fidKit);
      }
    }
  };

  /* Continuous manicured box-hedge & flowering planters along BOTH SCBD Underpass trenches + landmark plazas! */
  addPlanterStrip(-2144, 4660.1, -2074, 4660.1, 1.25, 0.34, { withHedge: true, withHeliconia: true, withKerb: true });
  addPlanterStrip(-2144, 4669.5, -2074, 4669.5, 1.25, 0.34, { withHedge: true, withHeliconia: true, withKerb: true });
  addPlanterStrip(-1843, 4660.1, -1764, 4660.9, 1.15, 0.34, { withHedge: true, withHeliconia: true, withKerb: true });
  addPlanterStrip(-1843, 4669.1, -1764, 4669.9, 1.15, 0.34, { withHedge: true, withHeliconia: true, withKerb: true });
  addPlanterStrip(-2068, 4834, -2068, 4862, 2.2, 0.48, { withHedge: true, withHeliconia: true, withKerb: true });
  addPlanterStrip(-2068, 4872, -2068, 4908, 2.2, 0.48, { withHedge: true, withHeliconia: true, withKerb: true });
  addPlanterStrip(-1906, 4642, -1886, 4628, 2.2, 0.42, { withHedge: true, withTopiary: true, withKerb: true });
  addPlanterStrip(-2074, 4698, -2074, 4742, 1.9, 0.46, { withHedge: true, withHeliconia: true, withKerb: true });
  addPlanterStrip(-2026, 4634, -1992, 4640, 1.6, 0.40, { withHedge: true, withTopiary: true, withKerb: true, redKerb: true });
  addPlanterStrip(-1984, 4424, -1926, 4424, 1.6, 0.40, { withHedge: true, withTopiary: true, withKerb: true, redKerb: true }); // Pacific Place / One PP North Red-White Kanstin Boulevard!
  addPlanterStrip(-2028, 4676, -1972, 4676, 1.5, 0.38, { withHedge: true, withHeliconia: true, withKerb: true }); // Habitat Park NW border planter
  addPlanterStrip(-1948, 4676, -1894, 4676, 1.5, 0.38, { withHedge: true, withHeliconia: true, withKerb: true }); // Habitat Park NE border planter
  addPlanterStrip(-2328, 5129.4, -2308, 5132.6, 1.8, 0.44, { withHedge: true, withTopiary: true, withKerb: true });   // ASHTA Senopati drive, west bed
  addPlanterStrip(-2290.0, 5135.0, -2285.0, 5135.6, 1.4, 0.44, { withHedge: true, withTopiary: true, withKerb: true }); // ASHTA Senopati drive, east bed
  addPlanterStrip(-2260, 4684, -2216, 4670, 1.8, 0.44, { withHedge: true, withHeliconia: true, withKerb: true }); // Energy / Sequis frontage planter

  /* =========================================================================
     8) PILLAR 1 (ENVIRONMENTAL PROPS): 3 RPPJ GANTRIES, SIGNALS & BOLLARDS
     ========================================================================= */
  {
    for (const [gx, gz] of [[-2194, 4674], [-1738, 4672]]) scbdSiteProps.putWayfindingGantryRPPJ(gx, gz, 0, 0, { clearH: 5.5, fid: fidKit });

    /* Traffic Signal Cantilevers with Green Countdown LEDs at all 4 Yellow Box Junctions */
    const sigCorners = [
      [-2061.5, 4645.0, 0.0], [-2035.5, 4668.5, Math.PI],
      [-1886.5, 4642.0, 0.0], [-1860.5, 4666.0, Math.PI],
      [-2060.5, 4744.0, 0.0], [-2040.5, 4762.5, Math.PI],
      [-1737.0, 4658.0, 0.3], [-1714.0, 4678.0, Math.PI + 0.3],
    ];
    for (const [tx, tz, tang] of sigCorners) {
      if (hitsDrive(tx, tz, 0.3)) continue;
      const fSig = frame(tx, tz, tang);
      /* Sync directly with authoritative GPU-instanced APILL system (zero permanently-stuck static green decorative lights!) */
      if (!ctx.apillRegistry || !ctx.apillRegistry.attachLandmarkApill(tx, tz, tang, { armLen: 4.4 })) {
        LMK.put(matScbdDark, cyl(tx, tz, 0.14, 6.2, 0.14, 0.10, 8), fidKit);
        LMK.put(matScbdDark, box(fSig, 2.2, 0, 5.95, 4.4, 0.18, 0.18), fidKit);
        LMK.put(matScbdDark, box(fSig, 3.8, 0, 5.45, 0.42, 1.15, 0.38), fidKit);
      }
      /* Authentic SCBD Yellow-and-Black Striped Corner Guard Bollards framing every traffic light pole (verified step_4_shot_2.png!) */
      for (const [du, dv] of [[-0.85, -0.55], [+0.85, -0.55], [-0.85, +0.55], [+0.85, +0.55]]) {
        const [bx0, bz0] = fSig.P(du, dv);
        if (!hitsDrive(bx0, bz0, 0.25)) yelBlkBollards.push([bx0, 0.14, bz0, 0, 1, 1, 1]);
      }
    }
  }

  const lineBollards = (x0, z0, x1, z1, step = 2.6) => {
    const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz), n = Math.max(2, Math.floor(L / step));
    for (let k = 0; k <= n; k++) {
      const bx0 = x0 + dx * (k / n), bz0 = z0 + dz * (k / n);
      if (!hitsDrive(bx0, bz0, 0.45) && !inBld(bx0, bz0, 0.35)) bollards.push([bx0, 0.20, bz0, 0, 1, 1, 1]);
    }
  };
  lineBollards(-2157, 4842, -2157, 4902, 2.8);
  lineBollards(-2071, 4836, -2071, 4908, 2.8);
  lineBollards(-2076, 4696, -2076, 4748, 3.0);
  lineBollards(-2026, 4632, -1898, 4640, 3.0);
  lineBollards(-2142, 4649, -2074, 4649, 3.0);
  lineBollards(-2320, 5126, -2278, 5134, 2.8);
  lineBollards(-1846, 4696, -1846, 4762, 3.2);
  lineBollards(-2262, 4688, -2212, 4672, 3.0);
  lineBollards(-2026, 4674, -1896, 4674, 3.4); // Habitat Park north sidewalk bollards

  /* =========================================================================
     9) PILLAR 2 (SET DRESSING): CAFE PARASOLS, PICNIC TABLES, BANNERS & PARKED CARS
     ========================================================================= */
  const gCafeSet = M([
    col(cy(0.04, 0.04, 2.55, 6, 0, 0, 0), [0.24, 0.22, 0.20]),
    (() => { const g = new THREE.ConeGeometry(1.55, 0.48, 8).translate(0, 2.58, 0); g.deleteAttribute('uv'); return col((g.index ? g.toNonIndexed() : g), [0.92, 0.89, 0.81]); })(),
    col(cy(0.48, 0.48, 0.06, 10, 0, 0.72, 0), [0.56, 0.39, 0.25]),
    col(cy(0.06, 0.06, 0.72, 6, 0, 0, 0), [0.18, 0.19, 0.22]),
    ...[-0.72, 0.72].map(dx => col(bx(0.42, 0.44, 0.42, dx, 0.22, 0), [0.44, 0.34, 0.26])),
  ]);
  const gPicnicTable = M([
    col(bx(2.4, 0.08, 0.85, 0, 0.74, 0), [0.58, 0.40, 0.24]),
    col(bx(2.4, 0.06, 0.34, 0, 0.42, -0.68), [0.54, 0.37, 0.22]),
    col(bx(2.4, 0.06, 0.34, 0, 0.42, +0.68), [0.54, 0.37, 0.22]),
    ...[-0.95, 0.95].map(dx => col(bx(0.08, 0.74, 1.55, dx, 0.37, 0), [0.15, 0.16, 0.18])),
  ]);
  const gBanner = M([
    col(cy(0.05, 0.05, 4.4, 6, 0, 0, 0), [0.68, 0.70, 0.74]),
    col(bx(0.05, 2.1, 0.72, 0, 2.95, 0.42), [0.84, 0.86, 0.90]),
  ]);

  const cafeSets = [], picnicTables = [], banners = [], parkedCars = [];
  for (const [cx0, cz0, ang] of [
    // Cork&Screw & PAUL Pacific Place terraces
    [-2020, 4628, 0.6], [-2016, 4624, 0.6], [-2011, 4628, 0.6],
    [-1970, 4635, 0.0], [-1964, 4635, 0.0], [-1958, 4635, 0.0], [-1952, 4635, 0.0], [-1946, 4635, 0.0],
    // Habitat Park outdoor courtyard cafe seating & shaded lawn lounges (step_658.png!)
    [-1975, 4702.5, 0.0], [-1968, 4702.5, 0.0], [-1952, 4702.5, 0.0], [-1945, 4702.5, 0.0],
    [-1986, 4712.0, 0.2], [-1948, 4712.0, 0.2], [-1924, 4716.0, 0.1], [-1978, 4730.0, 0.0],
    // ASHTA Level 8 Rooftop Cafe & PCP East Terrace
    [-2076, 4856, 0.0], [-2076, 4862, 0.0], [-2076, 4882, 0.0], [-2076, 4888, 0.0],
  ]) {
    if (!hitsDrive(cx0, cz0, 0.7)) cafeSets.push([cx0, 0.24, cz0, ang, 1, 1, 1]);
  }
  /* Habitat Park industrial communal picnic tables aligned strictly on stone terrace (ZERO pavilion/road overlap!) */
  for (let colI = 0; colI < 4; colI++) {
    picnicTables.push([-2016 + colI * 4.2, 0.22, 4703.2, 0.0, 1, 1, 1]);
    picnicTables.push([-1974 + colI * 4.6, 0.22, 4706.5, 0.0, 1, 1, 1]);
  }
  /* SCBD vertical white boulevard banners along Jl. Tulodong Atas 2 & SCBD Park East (verified Street View Apr 2025 step_653_shot_1!) */
  for (let z = 4765; z <= 4905; z += 14) {
    if (!hitsDrive(-2046, z, 0.3)) banners.push([-2046, 0.20, z, 0, 1, 1, 1]);
    if (!hitsDrive(-1882, z, 0.4)) banners.push([-1882, 0.20, z, 0, 1, 1, 1]);
  }

  /* Parked cars populated strictly from polygon-exact road-clipped parking bays above (ZERO stray cars on driveways!) */
  const CAR_PAL = [
    [0.90, 0.91, 0.92], [0.12, 0.13, 0.15], [0.64, 0.67, 0.70],
    [0.18, 0.22, 0.30], [0.46, 0.44, 0.42], [0.76, 0.72, 0.65], [0.52, 0.12, 0.12],
  ];
  for (let i = 0; i < osmParkedCars.length; i++) {
    const [cxP, cyP, czP, yawP] = osmParkedCars[i];
    const cc = CAR_PAL[i % CAR_PAL.length];
    parkedCars.push([cxP, cyP, czP, yawP, 1, 1, 1, cc[0], cc[1], cc[2]]);
  }

  /* =========================================================================
     10) FLUSH ALL GPU INSTANCED POOLS (sunlit 3D foliage + crisp streetscape LOD!)
         All trees & palms run 100% through volumetric wind-baked Stage-1 EXTRA_TREES!
     ========================================================================= */
  spawnInstanced(gLushBush,      matFoliageSolid, lushBushes,     { castShadow: false, minZ: 0.95, unit: 'scbdShrub' });
  spawnInstanced(gHedgeBlock,    matFoliageSolid, hedgeBlocks,    { castShadow: false, minZ: 0.85, unit: 'scbdShrub' });
  spawnInstanced(gHeliconia,     matFoliageSolid, heliconias,     { castShadow: false, minZ: 1.15, unit: 'scbdShrub' });
  spawnInstanced(gTopiary,       matFoliageSolid, topiaries,      { castShadow: false, minZ: 1.15, unit: 'scbdShrub' });
  spawnInstanced(gTreeCollar,    matVCol,         treeCollars,    { castShadow: false, minZ: 1.45, unit: 'scbdMicro' });
  spawnInstanced(gTreeStake,     matVCol,         treeStakes,     { castShadow: false, minZ: 1.45, unit: 'scbdMicro' });
  spawnInstanced(gBollard,       matVCol,         bollards,       { castShadow: false, minZ: 1.25, unit: 'scbdMicro' });
  spawnInstanced(gYelBlkBollard, matVCol,         yelBlkBollards, { castShadow: false, minZ: 1.25, unit: 'scbdMicro' });
  spawnInstanced(gScbdLamp,      matVCol,         scbdLamps,      { castShadow: true,  minZ: 1.05, unit: 'scbdLamp' });
  spawnInstanced(gBench,         matVCol,         benches,        { castShadow: false, minZ: 1.25, unit: 'scbdMicro' });
  spawnInstanced(gHydrant,       matVCol,         hydrants,       { castShadow: false, minZ: 1.45, unit: 'scbdMicro' });
  spawnInstanced(gSortBin,       matVCol,         bins,           { castShadow: false, minZ: 1.35, unit: 'scbdMicro' });
  spawnInstanced(gCafeSet,       matVCol,         cafeSets,       { castShadow: true,  minZ: 1.20, unit: 'scbdMicro' });
  spawnInstanced(gPicnicTable,   matVCol,         picnicTables,   { castShadow: false, minZ: 1.25, unit: 'scbdMicro' });
  spawnInstanced(gBanner,        matVCol,         banners,        { castShadow: false, minZ: 1.15, unit: 'scbdMicro' });
  /* Route SCBD parking-lot cars into unified high-quality VGEO parked pool (zero duplicate low-poly car geometry!) */
  if (ctx.WORLD_ANCHORS) {
    if (!ctx.WORLD_ANCHORS.parkedVehicles) ctx.WORLD_ANCHORS.parkedVehicles = [];
    for (let i = 0; i < parkedCars.length; i++) {
      const p = parkedCars[i];
      ctx.WORLD_ANCHORS.parkedVehicles.push({ x: p[0], y: p[1], z: p[2], yaw: p[3], kind: 'car', r: p[7], g: p[8], b: p[9] });
    }
  }
}
