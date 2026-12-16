import { createGelongBlock, inGelongCourt } from './gelong-baru.js';
import { parkVehicle } from '../../sim/parked-cars.js';
import * as THREE from 'three';
import { mk3DChannelMat, put3DText, put3DTextOnRing, put3DStackedText } from './text-3d.js';
import { createGroundGrammar } from './ground-grammar.js';
import { getRoadCorridorIntel } from '../road-corridor-intel.js';

/**
 * Regional Architectural & Environmental Refinement:
 * Jl. Letjen S. Parman (East) - Mandiri Digital Tower - Telkom - Sucofindo - PPEJP/IDDC - Total Building - Gelong Baru / Tomang
 */
export function initSparmanTomangZone(ctx) {
  const {
    LMK, REC, ROADS, addDet, archGlassPBR, archSolidPBR, box, cyl, edges, ext,
    lbGlow, matAndesite, matLeafD, matLeafL, matSolar, matTerra, matWhiteClean,
    mkCanvasPBR, patch, rep, spbuBlu, spbuRed, spbuYel, stoneLM, w1Bronze,
    w1Champ, w1Green, w1PO, w1SkyGlass, woodLM,
  } = ctx;
  const {
    frame, hollowParapet, polyLimasan, safeInset, offR,
    recessedBayGrid, tectonicCanopy, profiledParapet,
  } = ctx.LK;
  const gg = createGroundGrammar(ctx);

  /* =========================================================================
     0) SHARED TECTONIC, GEOMETRY & COLLISION HELPERS
     ========================================================================= */
  const outNormal = (e, cx, cz) => {
    const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
    let nx = e.n[0], nz = e.n[1];
    if ((mx - cx) * nx + (mz - cz) * nz < 0) { nx = -nx; nz = -nz; }
    return [nx, nz];
  };

  const dominantWallAngle = (rg) => {
    const bins = new Float64Array(90);
    for (let i = 0; i < rg.length; i++) {
      const a = rg[i], b = rg[(i + 1) % rg.length];
      const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
      if (len < 1.0) continue;
      let th = Math.atan2(dz, dx) % (Math.PI * 0.5);
      if (th < 0) th += Math.PI * 0.5;
      const bi = Math.min(89, Math.floor((th / (Math.PI * 0.5)) * 90));
      bins[bi] += len * len;
    }
    let bestI = 0;
    for (let i = 1; i < 90; i++) if (bins[i] > bins[bestI]) bestI = i;
    return ((bestI + 0.5) / 90) * (Math.PI * 0.5);
  };

  /* Dedupe micro-edges (< minLen) and fillet polygon corners smoothly (G1/G2) */
  const cleanDedupeRing = (rg, minLen = 4.0) => {
    const out = [];
    for (let i = 0; i < rg.length; i++) {
      const p = rg[i];
      if (!out.length || Math.hypot(p[0] - out[out.length - 1][0], p[1] - out[out.length - 1][1]) >= minLen) {
        out.push([p[0], p[1]]);
      }
    }
    if (out.length > 2 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) < minLen) {
      out.pop();
    }
    return out;
  };

  const roundRing = (rg, radius = 4.5, segs = 4) => {
    const base = cleanDedupeRing(rg, 3.8);
    if (base.length < 3) return rg;
    const out = [];
    for (let i = 0; i < base.length; i++) {
      const prev = base[(i - 1 + base.length) % base.length];
      const curr = base[i];
      const next = base[(i + 1) % base.length];
      const v1x = prev[0] - curr[0], v1z = prev[1] - curr[1];
      const v2x = next[0] - curr[0], v2z = next[1] - curr[1];
      const l1 = Math.hypot(v1x, v1z) || 1, l2 = Math.hypot(v2x, v2z) || 1;
      const r = Math.min(radius, l1 * 0.34, l2 * 0.34);
      const pA = [curr[0] + (v1x / l1) * r, curr[1] + (v1z / l1) * r];
      const pB = [curr[0] + (v2x / l2) * r, curr[1] + (v2z / l2) * r];
      for (let s = 0; s <= segs; s++) {
        const t = s / segs, u = 1 - t;
        out.push([
          u * u * pA[0] + 2 * u * t * curr[0] + t * t * pB[0],
          u * u * pA[1] + 2 * u * t * curr[1] + t * t * pB[1],
        ]);
      }
    }
    return out;
  };

  /* Loft a continuous non-indexed BufferGeometry shell across vertically sampled [ring, y] slices */
  const loftRoundedShell = (slices, mat, fid) => {
    const pos = [], idx = [];
    const q = (a, b, c, d) => {
      const i = pos.length / 3;
      pos.push(...a, ...b, ...c, ...d);
      idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
    };
    for (let s = 0; s < slices.length - 1; s++) {
      const [r0, y0] = slices[s], [r1, y1] = slices[s + 1];
      const n = Math.min(r0.length, r1.length);
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        q([r0[i][0], y0, r0[i][1]], [r0[j][0], y0, r0[j][1]], [r1[j][0], y1, r1[j][1]], [r1[i][0], y1, r1[i][1]]);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    const gn = (g.index ? g.toNonIndexed() : g);
    gn.computeVertexNormals();
    LMK.put(mat, gn, fid);
  };

  /* Build custom 3D extruded emblem/accent geometry oriented flush to outward normal (nx, nz) */
  const putExtrudedShapeOnFace = (mat, shapes, wx, y0, wz, nx, nz, depth, scale = 1.0, fid = -1) => {
    const arr = Array.isArray(shapes) ? shapes : [shapes];
    const g = new THREE.ExtrudeGeometry(arr, {
      depth, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 2, curveSegments: 10,
    });
    g.scale(scale, scale, 1);
    const yaw = Math.atan2(nx, nz);
    g.rotateY(yaw);
    g.translate(wx, y0, wz);
    LMK.put(mat, (g.index ? g.toNonIndexed() : g), fid);
  };

  const putFaceBand = (fr, uMid, vFace, outDir, y0, len, thickH, depth, mat, fid) => {
    LMK.put(mat, box(fr, uMid, vFace + outDir * (depth * 0.5 - 0.06), y0, len, thickH, depth), fid);
  };

  const putPitchedCapRoof = (ring, H, wallMat, roofMat, fid, eaveOut = 0.45, hPeak = 2.6) => {
    LMK.put(wallMat, hollowParapet(ring, H - 0.5, H + 0.35, 0.04, 0.85), fid);
    LMK.put(roofMat, polyLimasan(offR(ring, eaveOut), H + 0.15, hPeak, 0.30, 5.5, 4), fid);
  };

  /* Zone collision tables (exact SDF vs all OSM buildings & roads in [-4220..-3520, -1350..-700]) */
  const zBldgs = (REC?.b || []).filter(b => b._bb && b._bb[2] > -4220 && b._bb[0] < -3520 && b._bb[3] > -1350 && b._bb[1] < -700);
  const zRoads = (ROADS || []).filter(rd => {
    const p0 = rd.pl?.p?.[0];
    return p0 && p0[0] > -4220 && p0[0] < -3520 && p0[1] > -1350 && p0[1] < -700;
  });
  const distToAnyBuilding = (x, z) => {
    let md = 1e9;
    for (const b of zBldgs) {
      const bb = b._bb;
      const dx = Math.max(bb[0] - x, 0, x - bb[2]);
      const dz = Math.max(bb[1] - z, 0, z - bb[3]);
      const d = Math.hypot(dx, dz);
      if (d < md) md = d;
    }
    return md;
  };
  const distToAnyRoad = (x, z) => {
    let md = 1e9;
    for (const rd of zRoads) {
      const pts = rd.pl.p, hw = (rd.r.w || 6) * 0.5;
      for (let i = 0; i < pts.length - 1; i++) {
        const ax = pts[i][0], az = pts[i][1], bx = pts[i + 1][0], bz = pts[i + 1][1];
        const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
        const u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
        const d = Math.hypot(ax + dx * u - x, az + dz * u - z) - hw;
        if (d < md) md = d;
      }
    }
    return md;
  };

  /* Register sterile rects so generic street-furniture.js never collides with custom site kits */
  ctx.CUSTOM_STERILE_RECTS = ctx.CUSTOM_STERILE_RECTS || [];
  ctx.CUSTOM_STERILE_RECTS.push(
    [-4155, -1265, -4020, -1140], // PPEJP / IDDC & Cluster Oase
    [-4050, -1175, -3880, -985],  // Mandiri Campus + Tennis Courts
    [-3885, -1005, -3725, -895],  // Sucofindo + Telkom + Annex
    [-3780, -950, -3585, -740],   // Commercial + Total Building
    [-3795, -1095, -3740, -1040]  // Lapangan Futsal Mandiri & Taman Warga
  );

  /* =========================================================================
     1) REGIONAL PBR MATERIALS & 3D CHANNEL SIGNAGE MATERIALS
     ========================================================================= */
  const matMandiriGlass = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x16415c, roughness: 0.06, metalness: 0.24, ...w1PO }), 'spMandiriGls', { floorH: 3.9, bayW: 2.2, envBoost: 1.95, nightLit: 1.28 });
  const matMandiriGold  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc99c4e, roughness: 0.26, metalness: 0.72 }), 'spMandiriGld', { scale: 0.25, wetK: 0.14 });
  const matMandiriDeck  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x353b42, roughness: 0.76, metalness: 0.08 }), 'spMandiriDk', { scale: 0.42, wetK: 0.25 });
  const matDarkCharc    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x262b32, roughness: 0.62, metalness: 0.18 }), 'spDarkCharc', { scale: 0.36, wetK: 0.22 });
  const matCoolSilver   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xcfd5dd, roughness: 0.30, metalness: 0.48 }), 'spCoolSilv', { scale: 0.32, wetK: 0.16 });
  const matWarmCream    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe6dfd0, roughness: 0.50, metalness: 0.04 }), 'spWarmCrm', { scale: 0.32, wetK: 0.20 });
  const matBeigeGranite = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd0c4b4, roughness: 0.44, metalness: 0.08 }), 'spBeigeGr', { scale: 0.28, wetK: 0.18 });
  const matMaroonGranite= archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x5c2228, roughness: 0.34, metalness: 0.16 }), 'spMaroonGr', { scale: 0.28, wetK: 0.16 });
  const matTelkomRed    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd42228, roughness: 0.32, metalness: 0.22 }), 'spTelkomRed', { scale: 0.26, wetK: 0.16 });
  const matChromeCol    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe4e9ef, roughness: 0.14, metalness: 0.88 }), 'spChrome', { scale: 0.20, wetK: 0.10 });
  const matDeepTealGls  = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x183c48, roughness: 0.08, metalness: 0.22 }), 'spDeepTealG', { floorH: 3.6, bayW: 2.0, envBoost: 1.75, nightLit: 1.24 });
  const matDarkSlateGls = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x16222c, roughness: 0.08, metalness: 0.20 }), 'spDarkSlateG', { floorH: 3.5, bayW: 2.0, envBoost: 1.65, nightLit: 1.22 });
  const matConblock     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x6c7178, roughness: 0.86, metalness: 0.04 }), 'spConblock', { scale: 0.52, wetK: 0.30 });
  const matCourtGreen   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2c6b42, roughness: 0.78, metalness: 0.02 }), 'spCourtGrn', { scale: 0.40, wetK: 0.24 });
  const matCourtBlue    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x245a9e, roughness: 0.72, metalness: 0.04 }), 'spCourtBlu', { scale: 0.40, wetK: 0.24 });
  const matCourtTerra   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xa64b34, roughness: 0.76, metalness: 0.03 }), 'spCourtTer', { scale: 0.40, wetK: 0.24 });
  const matCarSilv      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc2c8d0, roughness: 0.26, metalness: 0.52 }), 'spCarSilv', { scale: 0.30, wetK: 0.16 });
  const matCarBlk       = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.24, metalness: 0.46 }), 'spCarBlk', { scale: 0.30, wetK: 0.16 });
  const matCarWht       = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xedf0f4, roughness: 0.28, metalness: 0.32 }), 'spCarWht', { scale: 0.30, wetK: 0.16 });
  const matCarNavy      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1e3554, roughness: 0.26, metalness: 0.46 }), 'spCarNvy', { scale: 0.30, wetK: 0.16 });
  const matCarMaroon    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x6b1e24, roughness: 0.28, metalness: 0.42 }), 'spCarMrn', { scale: 0.30, wetK: 0.16 });
  const matTarpBlue     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1d68b2, roughness: 0.72, metalness: 0.04 }), 'spTarpBlu', { scale: 0.42, wetK: 0.24 });
  const matLpgGreen     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x4ca64a, roughness: 0.46, metalness: 0.22 }), 'spLpgGrn', { scale: 0.30, wetK: 0.16 });

  /* Custom Batik-Kawung bronze perforated lattice texture for IDDC PPEJP (ppejp_yt.jpg) */
  const matIddcKawung = mkCanvasPBR(256, 256, 'iddcKawungBronze', (c, w, h) => {
    c.fillStyle = '#3a2b24';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#9e7454';
    c.lineWidth = 4;
    const step = 32;
    for (let y = 0; y <= h; y += step) {
      for (let x = 0; x <= w; x += step) {
        c.beginPath(); c.ellipse(x + step * 0.5, y + step * 0.25, 6, 10, 0, 0, Math.PI * 2); c.stroke();
        c.beginPath(); c.ellipse(x + step * 0.5, y + step * 0.75, 6, 10, 0, 0, Math.PI * 2); c.stroke();
        c.beginPath(); c.ellipse(x + step * 0.25, y + step * 0.5, 10, 6, 0, 0, Math.PI * 2); c.stroke();
        c.beginPath(); c.ellipse(x + step * 0.75, y + step * 0.5, 10, 6, 0, 0, Math.PI * 2); c.stroke();
      }
    }
  }, { roughness: 0.46, metalness: 0.45 });

  /* True 3D Channel Lettering Materials (calibrated nightGlow to avoid bloom washout) */
  const mat3DWhiteGlow = mk3DChannelMat(patch, rep, 'sp3DWht', 0xf6f8fc, 'vec3(1.12, 1.14, 1.18)', { roughness: 0.20, metalness: 0.18, dayGlow: 0.14, nightGlow: 1.05 });
  const mat3DGoldGlow  = mk3DChannelMat(patch, rep, 'sp3DGld', 0xf8c316, 'vec3(1.22, 0.96, 0.22)', { roughness: 0.22, metalness: 0.28, dayGlow: 0.16, nightGlow: 1.05 });
  const mat3DOrangeG   = mk3DChannelMat(patch, rep, 'sp3DOrg', 0xf59e18, 'vec3(1.25, 0.72, 0.14)', { roughness: 0.22, metalness: 0.24, dayGlow: 0.16, nightGlow: 1.05 });
  const mat3DNavy      = mk3DChannelMat(patch, rep, 'sp3DNvy', 0x102a56, 'vec3(0.45, 0.70, 1.15)', { roughness: 0.24, metalness: 0.26, dayGlow: 0.04, nightGlow: 0.85 });
  const mat3DRed       = mk3DChannelMat(patch, rep, 'sp3DRed', 0xd62428, 'vec3(1.25, 0.28, 0.25)', { roughness: 0.24, metalness: 0.22, dayGlow: 0.10, nightGlow: 1.05 });

  /* Site Kit Helpers: Vehicles, Motorcycles, Parking Shelters, Carports, Sub-Buildings, Lamps, Fences, AC Units */
  const hDet = (a, b) => {
    const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const isBlocked = (x, z, padB = 2.4, padR = 1.1) => (
    distToAnyBuilding(x, z) < padB || distToAnyRoad(x, z) < padR
  );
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
  const treeHash = mkSpatialHash(6.5);
  const shrubHash = mkSpatialHash(1.8);

  const carPalette = [matCarWht, matCarSilv, matCarBlk, matCarNavy, matCarMaroon];
  const putVehicle = (wx, wz, yaw, variant = 'sedan', bodyMat = matCarSilv, yBase = 0.28) => {
    if (variant !== 'van') return parkVehicle(ctx, wx, wz, -yaw, yBase);
    const fc = frame(wx, wz, yaw);
    const isVan = variant === 'van';
    const isSuv = variant === 'suv' || variant === 'mpv';
    const len = isVan ? 4.55 : isSuv ? 4.45 : 4.25;
    const wid = isVan ? 1.88 : 1.82;
    const bodyH = isVan ? 0.92 : isSuv ? 0.72 : 0.62;
    const cabH = isVan ? 0.86 : isSuv ? 0.62 : 0.52;
    const cabLen = isVan ? 3.55 : isSuv ? 2.75 : 2.25;
    const cabOff = isVan ? -0.18 : isSuv ? -0.22 : -0.16;

    LMK.put(bodyMat, box(fc, 0, 0, yBase + 0.24, len, bodyH, wid), -1);
    LMK.put(matDarkCharc, box(fc, cabOff, 0, yBase + 0.24 + bodyH, cabLen, cabH, wid * 0.84), -1);
    LMK.put(bodyMat, box(fc, cabOff, 0, yBase + 0.24 + bodyH + cabH, cabLen * 0.88, 0.08, wid * 0.80), -1);
    if (isVan) {
      // Telkom Akses / corporate service van side red stripe & roof ladder rack
      LMK.put(matTelkomRed, box(fc, -0.35, 0, yBase + 0.42, len * 0.76, 0.24, wid + 0.04), -1);
      LMK.put(matCoolSilver, box(fc, -0.20, 0, yBase + 0.34 + bodyH + cabH, 2.4, 0.08, 1.15), -1);
    }
    // Headlights & taillights
    LMK.put(lbGlow,  box(fc, len * 0.5 + 0.02, 0, yBase + 0.46, 0.04, 0.14, wid * 0.72), -1);
    LMK.put(spbuRed, box(fc, -len * 0.5 - 0.02, 0, yBase + 0.46, 0.04, 0.14, wid * 0.72), -1);
    for (const du of [-len * 0.30, len * 0.30]) for (const dv of [-wid * 0.46, wid * 0.46]) {
      LMK.put(matAndesite, box(fc, du, dv, yBase, 0.54, 0.42, 0.22), -1);
    }
  };
  const putParkedCar = (wx, wz, yaw, bodyMat, yBase = 0.30) => parkVehicle(ctx, wx, wz, -yaw, yBase);

  const putCarParkingRow = (fr, u0, vC, count, spacing = 2.75, carYawOff = Math.PI * 0.5, yBase = 0.30, opts = {}) => {
    const startU = u0 - ((count - 1) * spacing) * 0.5;
    const baseYaw = Math.atan2(fr.u[1], fr.u[0]) + carYawOff;
    for (let i = 0; i <= count; i++) {
      const lu = startU + (i - 0.5) * spacing;
      LMK.put(matWhiteClean, box(fr, lu, vC, yBase + 0.015, 0.12, 0.015, 4.6), -1);
    }
    for (let i = 0; i < count; i++) {
      const lu = startU + i * spacing;
      LMK.put(gg.mats.matGraniteCurb, box(fr, lu, vC + 1.85, yBase + 0.02, 1.75, 0.11, 0.18), -1);
      const [px, pz] = fr.P(lu, vC);
      const h = hDet(px, pz);
      if (h > (opts.fillProb ?? 0.80)) continue;
      const mat = opts.forceVan && i < 2 ? matCarWht : carPalette[Math.floor(h * 17) % carPalette.length];
      const vType = opts.forceVan && i < 2 ? 'van' : (i % 3 === 0 ? 'suv' : i % 3 === 1 ? 'sedan' : 'mpv');
      putVehicle(px, pz, baseYaw + (i % 2 === 0 ? 0 : 0.04), vType, mat, yBase + 0.02);
    }
  };

  const putMotorcycle = (wx, wz, yaw, bodyMat = matCarBlk, yBase = 0.16) => {
    const fm = frame(wx, wz, yaw);
    LMK.put(matAndesite, box(fm, -0.58, 0, yBase, 0.44, 0.44, 0.14), -1);
    LMK.put(matAndesite, box(fm,  0.58, 0, yBase, 0.44, 0.44, 0.14), -1);
    LMK.put(bodyMat,     box(fm,  0.04, 0, yBase + 0.28, 1.18, 0.34, 0.36), -1);
    LMK.put(matDarkCharc,box(fm, -0.22, 0, yBase + 0.62, 0.66, 0.14, 0.30), -1);
    LMK.put(matCoolSilver, box(fm, 0.48, 0, yBase + 0.72, 0.14, 0.26, 0.64), -1);
    LMK.put(lbGlow,      box(fm,  0.58, 0, yBase + 0.68, 0.06, 0.12, 0.16), -1);
  };

  const putMotoParkingShelter = (fr, uC, vC, len = 10.0, wid = 4.2, yBase = 0.28, opts = {}) => {
    const yaw = Math.atan2(fr.u[1], fr.u[0]);
    const roofM = opts.roofMat || matTarpBlue;
    const nRows = wid >= 4.0 ? 2 : 1;
    LMK.put(gg.mats.matConcreteSlab, box(fr, uC, vC, yBase - 0.06, len + 0.8, 0.14, wid + 0.8), -1);
    LMK.put(matAndesite, box(fr, uC, vC, yBase + 0.02, len, 0.08, wid), -1);
    // Steel posts (grounded -0.15m) + sloped corrugated shelter canopy
    const nCols = Math.max(2, Math.round(len / 4.2) + 1);
    for (let c = 0; c < nCols; c++) {
      const pu = uC - len * 0.46 + (c / Math.max(1, nCols - 1)) * (len * 0.92);
      for (const pv of [vC - wid * 0.44, vC + wid * 0.44]) {
        const [px, pz] = fr.P(pu, pv);
        LMK.put(matDarkCharc, cyl(px, pz, -0.15, 2.75, 0.07, 0.07, 6), -1);
      }
    }
    LMK.put(matDarkCharc, box(fr, uC, vC, yBase + 2.52, len + 0.4, 0.12, wid + 0.4), -1);
    LMK.put(roofM,        box(fr, uC, vC, yBase + 2.64, len + 0.7, 0.08, wid + 0.7), -1);
    LMK.put(lbGlow,       box(fr, uC, vC, yBase + 2.48, len * 0.72, 0.05, 0.18), -1);
    // Compact motorcycle stalls & parked bikes
    const nSlots = Math.max(4, Math.floor((len - 0.8) / 1.05));
    const motoCols = [matCarBlk, matTelkomRed, matCarNavy, matCarWht, matCarSilv];
    for (let r = 0; r < nRows; r++) {
      const rv = nRows === 1 ? vC : vC + (r === 0 ? -wid * 0.24 : wid * 0.24);
      for (let s = 0; s < nSlots; s++) {
        const su = uC - (len - 1.2) * 0.5 + (s / Math.max(1, nSlots - 1)) * (len - 1.2);
        LMK.put(matWhiteClean, box(fr, su - 0.48, rv, yBase + 0.068, 0.07, 0.015, 1.75), -1);
        const [mx, mz] = fr.P(su, rv);
        const h = hDet(mx, mz);
        if (h < 0.84) {
          putMotorcycle(mx, mz, yaw + (r === 0 ? Math.PI * 0.5 : -Math.PI * 0.5), motoCols[Math.floor(h * 23) % motoCols.length], yBase + 0.08);
        }
      }
    }
  };

  const putCarportCanopyRow = (fr, uC, vC, nCars = 4, yBase = 0.28, roofMat = matCoolSilver) => {
    const len = nCars * 2.85 + 1.2, wid = 5.2;
    const yaw = Math.atan2(fr.u[1], fr.u[0]);
    LMK.put(matDarkCharc, box(fr, uC, vC, yBase + 2.85, len, 0.16, wid), -1);
    LMK.put(roofMat,      box(fr, uC, vC, yBase + 3.00, len - 0.2, 0.08, wid - 0.2), -1);
    for (let c = 0; c <= nCars; c += 2) {
      const pu = uC - len * 0.46 + (c / Math.max(1, nCars)) * (len * 0.92);
      const [px, pz] = fr.P(pu, vC + wid * 0.44);
      LMK.put(matDarkCharc, cyl(px, pz, -0.15, 3.05, 0.11, 0.11, 8), -1);
    }
    putCarParkingRow(fr, uC, vC, nCars, 2.80, Math.PI * 0.5, yBase, { fillProb: 0.85 });
  };

  const putCourtyardLamp = (wx, wz, yBase = 0.10, h = 5.6) => {
    LMK.put(matAndesite,  cyl(wx, wz, yBase - 0.12, 0.35, 0.20, 0.24, 8), -1);
    LMK.put(matDarkCharc, cyl(wx, wz, yBase + 0.22, h, 0.07, 0.10, 8), -1);
    const fl = frame(wx, wz, 0);
    LMK.put(matDarkCharc, box(fl, 0.42, 0, yBase + h + 0.14, 0.95, 0.10, 0.14), -1);
    LMK.put(lbGlow,       box(fl, 0.65, 0, yBase + h + 0.08, 0.48, 0.08, 0.26), -1);
  };

  const putPerimeterFence = (fr, u0, u1, vEdge, yBase = 0.26, opts = {}) => {
    const len = u1 - u0;
    if (len < 1.5) return;
    const uM = (u0 + u1) * 0.5;
    const wallM = opts.wallMat || matAndesite;
    LMK.put(wallM,        box(fr, uM, vEdge, yBase - 0.10, len, 0.95, 0.26), -1);
    LMK.put(matDarkCharc, box(fr, uM, vEdge, yBase + 0.85, len, 0.88, 0.08), -1);
    const nPiers = Math.max(2, Math.floor(len / 3.8) + 1);
    for (let i = 0; i < nPiers; i++) {
      const pu = u0 + (i / Math.max(1, nPiers - 1)) * len;
      LMK.put(wallM, box(fr, pu, vEdge, yBase - 0.10, 0.38, 1.85, 0.38), -1);
    }
    if (opts.planter) {
      gg.emitFramedPlanter(fr, uM, vEdge - (opts.planterOut ?? 0.95), yBase + 0.02, Math.max(1.2, len - 0.6), 1.35, { wallH: 0.22, flowers: true, fid: -1 });
    }
  };

  const putWallAcUnits = (fr, u0, u1, vWall, outDir, yList = [2.6, 6.0]) => {
    const n = Math.max(1, Math.floor((u1 - u0) / 5.5));
    for (const yA of yList) {
      for (let i = 0; i < n; i++) {
        const u = u0 + ((i + 0.5) / n) * (u1 - u0);
        LMK.put(matDarkCharc,  box(fr, u, vWall + outDir * 0.16, yA - 0.08, 0.82, 0.08, 0.42), -1);
        LMK.put(matWhiteClean, box(fr, u, vWall + outDir * 0.24, yA, 0.78, 0.56, 0.32), -1);
        LMK.put(matDarkCharc,  box(fr, u - 0.14, vWall + outDir * 0.40, yA + 0.06, 0.38, 0.40, 0.05), -1);
      }
    }
  };

  const putSubBuilding = (kind, fr, yBase = 0.28, opts = {}) => {
    const yaw = Math.atan2(fr.u[1], fr.u[0]);
    if (kind === 'musholla') {
      // Grounded corporate/campus Musholla pavilion (matches Musholla Nurul Ilmi in ppejp_front.jpg!)
      LMK.put(matAndesite,     box(fr, 0, 0, yBase - 0.12, 9.6, 0.36, 6.2), -1);
      LMK.put(matDarkCharc,    box(fr, 0, 0, yBase + 0.24, 8.8, 3.2, 5.4), -1);
      LMK.put(matDeepTealGls,  box(fr, 0, 0, yBase + 0.85, 8.92, 2.0, 4.6), -1);
      LMK.put(matDarkCharc,    box(fr, 0, 0, yBase + 3.44, 10.4, 0.35, 6.8), -1);
      LMK.put(matCoolSilver,   box(fr, 0, 0, yBase + 3.79, 10.5, 0.14, 6.9), -1);
      LMK.put(lbGlow,          box(fr, 0, 2.74, yBase + 2.85, 4.8, 0.32, 0.08), -1);
      for (const du of [-4.2, 4.2]) for (const dv of [-2.6, 2.6]) {
        LMK.put(matCoolSilver, cyl(...fr.P(du, dv), yBase + 0.24, 3.2, 0.14, 0.14, 8), -1);
      }
      return;
    }
    if (kind === 'genset') {
      LMK.put(matAndesite,  box(fr, 0, 0, yBase - 0.12, 6.4, 0.28, 4.6), -1);
      LMK.put(matCoolSilver,box(fr, -0.8, 0, yBase + 0.16, 4.0, 2.4, 3.2), -1);
      LMK.put(matDarkCharc, box(fr, -0.8, 1.62, yBase + 0.55, 2.6, 1.6, 0.08), -1);
      LMK.put(spbuYel,      box(fr, -0.8, 0, yBase + 2.50, 4.1, 0.16, 3.3), -1);
      LMK.put(matCoolSilver,box(fr, 2.0, 0, yBase + 0.16, 1.5, 1.85, 1.8), -1); // Trafo PLN
      LMK.put(matDarkCharc, cyl(...fr.P(-2.1, -1.0), yBase + 2.55, 1.45, 0.12, 0.12, 8), -1);
      for (const du of [-2.9, 2.9]) gg.emitBollard(...fr.P(du, 2.15), yBase + 0.16, -1, true);
      return;
    }
    if (kind === 'atm') {
      const acc = opts.accentMat || mat3DGoldGlow;
      const head = opts.headerMat || mat3DNavy;
      LMK.put(matAndesite,    box(fr, 0, 0, yBase - 0.12, 5.8, 0.28, 3.1), -1);
      LMK.put(matCoolSilver,  box(fr, 0, 0, yBase + 0.16, 5.4, 2.85, 2.7), -1);
      LMK.put(matDeepTealGls, box(fr, 0, 0.10, yBase + 0.26, 4.8, 2.25, 2.65), -1);
      LMK.put(head,           box(fr, 0, 0, yBase + 2.65, 5.6, 0.65, 2.9), -1);
      LMK.put(acc,            box(fr, 0, 1.46, yBase + 2.72, 5.2, 0.18, 0.08), -1);
      for (const du of [-1.4, 0, 1.4]) LMK.put(lbGlow, box(fr, du, 0.2, yBase + 0.95, 0.58, 0.85, 0.45), -1);
      return;
    }
    if (kind === 'warung') {
      // Jakarta Warkop / Kantin Karyawan + blue tarp awning + galon rack + LPG + customer motos
      LMK.put(gg.mats.matConcreteSlab, box(fr, 0, 0, yBase - 0.08, 7.6, 0.14, 5.4), -1);
      LMK.put(matWarmCream, box(fr, 0, -0.8, yBase + 0.06, 6.4, 2.6, 2.8), -1);
      LMK.put(matTarpBlue,  box(fr, 0, 0.95, yBase + 2.45, 7.2, 0.12, 3.6), -1);
      LMK.put(woodLM,       box(fr, 0, 0.85, yBase + 0.06, 5.2, 0.95, 0.72), -1);
      LMK.put(woodLM,       box(fr, -0.6, 2.05, yBase + 0.06, 3.8, 0.46, 0.52), -1);
      // Blue water gallon rack & green 3kg LPG cylinders
      for (const du of [2.4, 2.85]) LMK.put(spbuBlu, cyl(...fr.P(du, 0.95), yBase + 0.06, 0.55, 0.16, 0.16, 8), -1);
      for (const du of [-2.4, -2.0]) LMK.put(matLpgGreen, cyl(...fr.P(du, 0.95), yBase + 0.06, 0.42, 0.15, 0.15, 8), -1);
      for (let m = 0; m < 4; m++) putMotorcycle(...fr.P(-2.2 + m * 1.35, 3.1), yaw + Math.PI * 0.5, m % 2 ? matTelkomRed : matCarBlk, yBase + 0.06);
      return;
    }
    if (kind === 'pos_kamling') {
      // Pos Kamling / Pos RT + Portal Gang Komplek (striped barrier bar spanning alley edge)
      LMK.put(matAndesite,  box(fr, 0, 0, yBase - 0.10, 3.2, 0.24, 2.6), -1);
      LMK.put(matWarmCream, box(fr, 0, 0, yBase + 0.14, 2.8, 1.05, 2.2), -1);
      LMK.put(matDarkCharc, box(fr, 0, 0, yBase + 1.19, 2.7, 1.15, 2.1), -1);
      LMK.put(matTerra,     ctx.LK.hip(fr, -1.75, 1.75, -1.45, 1.45, yBase + 2.34, yBase + 3.25), -1);
      // Portal Gang Komplek piers & striped steel barrier bar
      LMK.put(matWarmCream, box(fr, 2.4, 1.4, yBase - 0.10, 0.48, 1.65, 0.48), -1);
      LMK.put(matWarmCream, box(fr, 2.4, 5.4, yBase - 0.10, 0.48, 1.65, 0.48), -1);
      LMK.put(matWhiteClean,box(fr, 2.4, 3.4, yBase + 1.18, 0.10, 0.10, 4.1), -1);
      LMK.put(spbuRed,      box(fr, 2.4, 2.6, yBase + 1.18, 0.12, 0.12, 1.2), -1);
      LMK.put(spbuRed,      box(fr, 2.4, 4.4, yBase + 1.18, 0.12, 0.12, 1.2), -1);
    }
  };

  const putGuardBooth = (wx, wz, yaw, wallM = matWarmCream, roofM = matTerra, yBase = 0.20) => {
    const fg = frame(wx, wz, yaw);
    LMK.put(matAndesite, box(fg, 0, 0, yBase - 0.15, 2.5, 0.35, 2.3), -1);
    LMK.put(wallM, box(fg, 0, 0, yBase + 0.20, 2.2, 1.0, 2.0), -1);
    LMK.put(matDarkSlateGls, box(fg, 0, 0, yBase + 1.20, 2.1, 1.15, 1.9), -1);
    LMK.put(wallM, box(fg, 0, 0, yBase + 2.35, 2.3, 0.32, 2.1), -1);
    LMK.put(roofM, ctx.LK.hip(fg, -1.45, 1.45, -1.35, 1.35, yBase + 2.65, yBase + 3.55), -1);
  };

  /* =========================================================================
     2) MANDIRI DIGITAL TOWER (w521474163, 150 m) — 1:1 ALIEN DC URBAN TREE
     ========================================================================= */
  addDet('w521474163', ({ r, fid, ring, scaleR, cx, cz }) => {
    const H = r.h || 150;
    const rRound = roundRing(ring, 4.6, 4);

    /* A) Continuous Concave "Urban Tree" Lower Waist (y = -0.2 -> 63.5 m) */
    const waistSlices = [];
    const nW = 12;
    for (let i = 0; i <= nW; i++) {
      const t = i / nW;
      const sc = 0.80 + 0.20 * Math.pow(t, 1.80);
      waistSlices.push([scaleR(rRound, sc), -0.2 + t * 63.7]);
    }
    loftRoundedShell(waistSlices, matMandiriGlass, fid);
    for (let y = 4.0; y < 62.5; y += 4.0) {
      const t = y / 63.5;
      const sc = 0.80 + 0.20 * Math.pow(t, 1.80) + 0.006;
      LMK.put(matDarkCharc, ext([scaleR(rRound, sc)], y, y + 0.34), fid);
    }

    /* B) Mid-Tower Recessed Horizontal Sky-Belt (y = 63.5 -> 66.2 m) */
    LMK.put(matDarkCharc,   ext([scaleR(rRound, 0.945)], 63.5, 66.2), fid);
    LMK.put(matMandiriGold, ext([scaleR(rRound, 1.014)], 63.2, 63.85), fid);
    LMK.put(matMandiriGold, ext([scaleR(rRound, 1.014)], 65.85, 66.5), fid);

    /* C) Upper Tower Shaft (y = 66.2 -> 139.5 m) */
    LMK.put(matMandiriGlass, ext([scaleR(rRound, 0.992)], 66.2, 139.5), fid);
    for (let y = 70.0; y < 137.8; y += 3.9) {
      LMK.put(matDarkCharc, ext([scaleR(rRound, 1.003)], y, y + 0.30), fid);
    }

    /* D) Continuous Curved Lower + Vertical Upper Champagne-Gold Fins around full filleted ring! */
    const perimEdges = edges(rRound, 0.5);
    const totalPerim = perimEdges.reduce((a, e) => a + e.l, 0);
    const finSpacing = 2.25;
    let accum = 0, nextFin = 0;
    for (const e of perimEdges) {
      const [nx, nz] = outNormal(e, cx, cz);
      while (nextFin <= accum + e.l) {
        const u = nextFin - accum;
        const px = e.a[0] + e.t[0] * u, pz = e.a[1] + e.t[1] * u;
        const dx = px - cx, dz = pz - cz;
        // Swept concave lower waist fin segments (10 linked prisms following sc(t))
        for (let s = 0; s < 10; s++) {
          const t0 = s / 10, t1 = (s + 1) / 10;
          const sc0 = 0.80 + 0.20 * Math.pow(t0, 1.80) + 0.008;
          const sc1 = 0.80 + 0.20 * Math.pow(t1, 1.80) + 0.008;
          const p0 = [cx + dx * sc0, -0.1 + t0 * 63.6, cz + dz * sc0];
          const p1 = [cx + dx * sc1, -0.1 + t1 * 63.6, cz + dz * sc1];
          const mx = (p0[0] + p1[0]) * 0.5, my = (p0[1] + p1[1]) * 0.5, mz = (p0[2] + p1[2]) * 0.5;
          const vx = p1[0] - p0[0], vy = p1[1] - p0[1], vz = p1[2] - p0[2];
          const segLen = Math.hypot(vx, vy, vz) || 1;
          const finG = new THREE.BoxGeometry(0.22, segLen + 0.14, 0.54);
          finG.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(vx / segLen, vy / segLen, vz / segLen)));
          // Orient depth along outward normal
          const fRot = Math.atan2(nx, nz);
          const qY = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), fRot);
          const finG2 = new THREE.BoxGeometry(0.22, segLen + 0.14, 0.56);
          finG2.applyQuaternion(qY);
          const tiltAxis = new THREE.Vector3(vx, 0, vz);
          if (tiltAxis.lengthSq() > 1e-6) {
            const qT = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(vx / segLen, vy / segLen, vz / segLen));
            const finG3 = new THREE.BoxGeometry(0.22, segLen + 0.16, 0.56);
            finG3.rotateY(fRot);
            finG3.applyQuaternion(qT);
            finG3.translate(mx + nx * 0.16, my, mz + nz * 0.16);
            LMK.put(matMandiriGold, finG3, fid);
          } else {
            finG.rotateY(fRot);
            finG.translate(mx + nx * 0.16, my, mz + nz * 0.16);
            LMK.put(matMandiriGold, finG, fid);
          }
        }
        // Continuous vertical upper shaft fin (y = 66.2 -> 139.6 m)
        const fFin = frame(px, pz, Math.atan2(nz, nx));
        LMK.put(matMandiriGold, box(fFin, 0.16, 0, 66.2, 0.56, 73.4, 0.22), fid);
        nextFin += finSpacing;
      }
      accum += e.l;
    }

    /* E) Alien DC Signature "AKHLAK" Converging Diagonal Golden Fin Split (y = 66.5 -> 110.5 m) on broad facades */
    const baseEdges = edges(cleanDedupeRing(ring, 5.0), 16);
    for (const e of baseEdges) {
      const [nx, nz] = outNormal(e, cx, cz);
      const midX = (e.a[0] + e.b[0]) * 0.5, midZ = (e.a[1] + e.b[1]) * 0.5;
      for (const side of [-1, 1]) {
        for (let b = 0; b < 2; b++) {
          const uOff = side * (3.2 + b * 2.1);
          const pBot = [midX + e.t[0] * uOff + nx * 0.35, 66.5, midZ + e.t[1] * uOff + nz * 0.35];
          const pTop = [midX + e.t[0] * (side * 0.45) + nx * 0.42, 108.0 + b * 3.5, midZ + e.t[1] * (side * 0.45) + nz * 0.42];
          const dx = pTop[0] - pBot[0], dy = pTop[1] - pBot[1], dz = pTop[2] - pBot[2];
          const len = Math.hypot(dx, dy, dz) || 1;
          const gBlade = new THREE.BoxGeometry(0.28, len, 0.65);
          gBlade.rotateY(Math.atan2(nx, nz));
          gBlade.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / len, dy / len, dz / len)));
          gBlade.translate((pBot[0] + pTop[0]) * 0.5, (pBot[1] + pTop[1]) * 0.5, (pBot[2] + pTop[2]) * 0.5);
          LMK.put(matMandiriGold, gBlade, fid);
        }
      }
    }

    /* F) Stepped Set-Back Folded Zig-Zag Glass Crown (y = 139.5 -> 150.5 m, 1:1 mandiri_midea.jpg) */
    LMK.put(matMandiriDeck, ext([safeInset(rRound, 0.30)], 139.0, 139.7), fid);
    LMK.put(matMandiriGold, hollowParapet(rRound, 139.4, 140.2, 0.14, 0.65), fid);
    const rCrown = safeInset(rRound, 2.4);
    for (const e of edges(rCrown, 3.0)) {
      const [nx, nz] = outNormal(e, cx, cz);
      const nZig = Math.max(4, Math.floor(e.l / 2.2) * 2);
      const fCr = frame(e.a[0], e.a[1], Math.atan2(e.t[1], e.t[0]));
      const sOut = (fCr.v[0] * nx + fCr.v[1] * nz) >= 0 ? 1 : -1;
      const segU = e.l / nZig;
      for (let k = 0; k < nZig; k++) {
        const u0 = k * segU, u1 = (k + 1) * segU;
        const v0 = (k % 2 === 0 ? 0.55 : -0.55) * sOut;
        const v1 = (k % 2 === 0 ? -0.55 : 0.55) * sOut;
        const pA = fCr.P(u0, v0), pB = fCr.P(u1, v1);
        const pmx = (pA[0] + pB[0]) * 0.5, pmz = (pA[1] + pB[1]) * 0.5;
        const panAng = Math.atan2(pB[1] - pA[1], pB[0] - pA[0]);
        const panL = Math.hypot(pB[0] - pA[0], pB[1] - pA[1]);
        const fPan = frame(pmx, pmz, panAng);
        LMK.put(matMandiriGlass, box(fPan, 0, 0, 139.6, panL + 0.08, 10.2, 0.24), fid);
        LMK.put(matMandiriGold,  box(fPan, 0, 0, 149.7, panL + 0.16, 0.36, 0.38), fid);
        LMK.put(matMandiriGold,  box(frame(pA[0], pA[1], panAng), 0, 0, 139.6, 0.22, 10.4, 0.30), fid);
      }
    }

    /* G) Rooftop Mechanical L-Penthouse + Solar PV Array + 2 Blue Midea/Clivet Chillers (aligned to dominantWallAngle!) */
    const wallAng = dominantWallAngle(cleanDedupeRing(ring, 5.0));
    const fM = frame(cx, cz, wallAng);
    LMK.put(matWhiteClean, box(fM, -2.4, -1.6, 139.6, 17.5, 4.9, 12.8), fid);
    LMK.put(matDarkCharc,  box(fM, -2.4, -1.6, 144.45, 17.7, 0.25, 13.0), fid);
    // Tilted Solar PV rows on aluminum frames
    for (const du of [-5.8, -1.8, 2.2]) {
      const gPv = new THREE.BoxGeometry(3.2, 0.16, 10.6);
      gPv.rotateZ(0.18);
      gPv.rotateY(-wallAng);
      const [px, pz] = fM.P(du - 1.2, -1.6);
      gPv.translate(px, 144.95, pz);
      LMK.put(matSolar, gPv, fid);
    }
    // 2 Blue Clivet/Midea Rooftop Chillers + white piping manifold
    for (const dzC of [-2.2, 1.9]) {
      LMK.put(spbuBlu,      box(fM, 9.2, dzC, 139.6, 5.0, 3.1, 3.2), fid);
      LMK.put(matDarkCharc, box(fM, 9.2, dzC, 142.65, 4.6, 0.22, 2.8), fid);
    }
    LMK.put(matCoolSilver, box(fM, 6.2, 0, 140.2, 1.8, 0.45, 6.2), fid);

    /* H) TRUE 3D EXTRUDED ARCHITECTURAL SIGNAGE: "livin' by mandiri" & "kopra by mandiri" (ZERO flat stickers!) */
    for (const e of baseEdges) {
      const [nx, nz] = outNormal(e, cx, cz);
      const mx = (e.a[0] + e.b[0]) * 0.5 + nx * 0.58;
      const mz = (e.a[1] + e.b[1]) * 0.5 + nz * 0.58;
      const isLivin = (nz > 0.18 || nz < -0.18);
      // Twin dark-steel horizontal carrier rails bolted into the golden fins
      const fRail = frame(mx - nx * 0.22, mz - nz * 0.22, Math.atan2(e.t[1], e.t[0]));
      LMK.put(matDarkCharc, box(fRail, 0, 0, 121.2, Math.min(e.l * 0.72, 24.0), 0.22, 0.35), fid);
      LMK.put(matDarkCharc, box(fRail, 0, 0, 126.4, Math.min(e.l * 0.72, 24.0), 0.22, 0.35), fid);

      if (isLivin) {
        put3DText(LMK, mat3DWhiteGlow, "livin'", mx, 123.4, mz, nx, nz, 5.8, 0.62, fid, 0.12, 0.04, { italic: true });
        // 3D golden dot at upper-right of livin'
        const dotS = new THREE.Shape();
        dotS.absarc(0, 0, 0.95, 0, Math.PI * 2, false);
        const dotX = mx + e.t[0] * 8.6, dotZ = mz + e.t[1] * 8.6;
        putExtrudedShapeOnFace(mat3DGoldGlow, dotS, dotX, 128.6, dotZ, nx, nz, 0.62, 1.0, fid);
        put3DText(LMK, mat3DWhiteGlow, 'by mandiri', mx + e.t[0] * 2.2, 117.6, mz + e.t[1] * 2.2, nx, nz, 2.0, 0.45, fid, 0.14, 0.04);
      } else {
        put3DText(LMK, mat3DWhiteGlow, 'kopra', mx, 123.4, mz, nx, nz, 5.5, 0.62, fid, 0.12, 0.04, { italic: true });
        // 3D golden-orange leaf accent above 'o'
        const leafS = new THREE.Shape();
        leafS.moveTo(0, 0);
        leafS.quadraticCurveTo(0.85, 0.7, 0.45, 1.85);
        leafS.quadraticCurveTo(-0.45, 1.15, 0, 0);
        const leafX = mx - e.t[0] * 3.1, leafZ = mz - e.t[1] * 3.1;
        putExtrudedShapeOnFace(mat3DOrangeG, leafS, leafX, 128.8, leafZ, nx, nz, 0.62, 1.0, fid);
        put3DText(LMK, mat3DWhiteGlow, 'by mandiri', mx + e.t[0] * 1.4, 117.6, mz + e.t[1] * 1.4, nx, nz, 2.0, 0.45, fid, 0.14, 0.04);
      }
    }
  });

  /* =========================================================================
     3) MANDIRI PODIUMS (w1396568460, w1396568457), PARKING/SKYBRIDGE (w1396568459),
        COLLISION-FREE TENNIS COURTS + PAVILION (w521474172)
     ========================================================================= */
  ctx.state.EXTRA_TREES = ctx.state.EXTRA_TREES || [];
  if (!window.__EXTRA_SHRUBS) window.__EXTRA_SHRUBS = [];
  const addRoofGarden = (pts, yRoof, fid) => {
    for (let i = 0; i < pts.length; i++) {
      const [px, pz, sp, sc] = pts[i];
      ctx.state.EXTRA_TREES.push([px, pz, sp, sc || 0.74, 0.75, 2, yRoof]);
      window.__EXTRA_SHRUBS.push([px + 1.1, yRoof + 0.08, pz + 0.8, i * 0.7, 1.25, 0.75, 1.15, 0.19, 0.54, 0.21]);
    }
  };

  /* Podium Barat (w1396568460, 12 m) & Podium Selatan (w1396568457, 14 m) */
  for (const [pid, H, roofTrees] of [
    ['w1396568460', 12.0, [[-3986, -1084, 6, 0.72], [-3980, -1096, 11, 0.68], [-3972, -1068, 3, 0.70], [-3976, -1088, 6, 0.72]]],
    ['w1396568457', 14.0, [[-3946, -1052, 6, 0.72], [-3938, -1064, 11, 0.68], [-3956, -1046, 3, 0.70]]],
  ]) {
    addDet(pid, ({ fid, ring, scaleR, cx, cz }) => {
      const rR = roundRing(ring, 3.2, 3);
      LMK.put(matAndesite,     ext([scaleR(rR, 1.015)], -0.15, 0.90), fid);
      LMK.put(matMandiriGlass, ext([scaleR(rR, 0.992)], 0.90, H - 0.85), fid);
      for (let y = 4.2; y < H - 1.4; y += 3.8) LMK.put(matDarkCharc, ext([scaleR(rR, 1.006)], y, y + 0.36), fid);
      for (const e of edges(rR, 2.2)) {
        const nF = Math.max(2, Math.floor(e.l / 2.6));
        const [nx, nz] = outNormal(e, cx, cz);
        const fP = frame(e.a[0], e.a[1], Math.atan2(e.t[1], e.t[0]));
        const sOut = (fP.v[0] * nx + fP.v[1] * nz) >= 0 ? 1 : -1;
        for (let k = 0; k <= nF; k++) LMK.put(matMandiriGold, box(fP, (k / nF) * e.l, sOut * 0.24, 0.90, 0.18, H - 1.5, 0.42), fid);
      }
      profiledParapet(LMK, rR, H - 0.6, {
        parH: 0.95, wallT: 0.80, capOut: 0.16, capH: 0.18,
        deckMat: matMandiriDeck, wallMat: matCoolSilver, capMat: matMandiriGold, fid,
      });
      // Elevated green planter islands + rooftop wind-animated trees!
      LMK.put(w1Green, ext([scaleR(rR, 0.66)], H - 0.54, H - 0.15), fid);
      addRoofGarden(roofTrees, H - 0.15, fid);
      // Grounded tie-rod porte-cochere facing SW/S. Parman
      const frontE = edges(cleanDedupeRing(ring, 5.0), 10).sort((a, b) => b.l - a.l)[0];
      if (frontE) {
        const [nx, nz] = outNormal(frontE, cx, cz);
        const fCan = frame(frontE.a[0], frontE.a[1], Math.atan2(frontE.t[1], frontE.t[0]));
        const sOut = (fCan.v[0] * nx + fCan.v[1] * nz) >= 0 ? 1 : -1;
        tectonicCanopy(LMK, fCan, {
          uMid: frontE.l * 0.5, vWall: 0, outDir: sOut, yCanopy: 4.8,
          width: Math.min(frontE.l * 0.58, 16.0), depth: 4.4, thick: 0.42,
          support: 'tie-rods', yAnchor: 7.8, nSupports: 4,
          fasciaMat: matCoolSilver, soffitMat: matDarkCharc, glassMat: w1SkyGlass, steelMat: matMandiriGold, fid,
        });
      }
    });
  }

  /* Gedung Parkir & Serbaguna 6F (w1396568459, 21 m) + Structural Skybridge -> Mandiri Tower */
  addDet('w1396568459', ({ fid, ring, scaleR, cx, cz }) => {
    const H = 21.0;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.012)], -0.15, 0.80), fid);
    LMK.put(matDarkCharc, ext([safeInset(ring, 0.55)], 0.80, H - 0.9), fid);
    // Ground floor commercial/canteen storefront + 5 upper ventilated parking louver tiers
    for (const e of edges(ring, 8.0)) {
      const [nx, nz] = outNormal(e, cx, cz);
      const fE = frame(e.a[0], e.a[1], Math.atan2(e.t[1], e.t[0]));
      const sOut = (fE.v[0] * nx + fE.v[1] * nz) >= 0 ? 1 : -1;
      recessedBayGrid(LMK, fE, {
        u0: 0.6, u1: e.l - 0.6, y0: 0.80, y1: 4.2, vFace: 0, outDir: sOut,
        cols: Math.max(2, Math.floor(e.l / 6.5)), floors: 1, pierW: 0.65, spandrelH: 0.55,
        recessD: 0.55, wallMat: matCoolSilver, glassMat: matDeepTealGls, fid,
      });
      for (let y = 4.2; y < H - 1.8; y += 3.2) {
        LMK.put(matCoolSilver, box(fE, e.l * 0.5, sOut * 0.12, y, e.l + 0.35, 0.62, 0.55), fid);
      }
      const nF = Math.max(4, Math.floor(e.l / 2.8));
      for (let k = 0; k <= nF; k++) {
        LMK.put(matMandiriGold, box(fE, (k / nF) * e.l, sOut * 0.28, 4.2, 0.16, H - 5.1, 0.36), fid);
      }
    }
    profiledParapet(LMK, ring, H - 0.6, {
      parH: 1.05, wallT: 0.90, capOut: 0.18, capH: 0.20,
      deckMat: matMandiriDeck, wallMat: matCoolSilver, capMat: matMandiriGold, fid,
    });
    // Articulated stone-paver rooftop terrace + timber pergola + framed green planter islands (zero flat green pancake!)
    LMK.put(matWarmCream, ext([safeInset(ring, 3.2)], H - 0.56, H - 0.36), fid);
    LMK.put(w1Green,      ext([safeInset(ring, 8.5)], H - 0.38, H - 0.16), fid);
    const fPerg = frame(cx, cz, dominantWallAngle(ring));
    LMK.put(woodLM, box(fPerg, 0, 0, H + 2.2, 14.0, 0.22, 6.0), fid);
    for (const du of [-6.0, 0, 6.0]) for (const dv of [-2.6, 2.6]) {
      LMK.put(matDarkCharc, box(fPerg, du, dv, H - 0.35, 0.28, 2.6, 0.28), fid);
    }
    addRoofGarden([
      [-4024, -1128, 11, 0.72], [-4014, -1136, 6, 0.70], [-4004, -1122, 3, 0.74],
      [-4006, -1112, 6, 0.70], [-4018, -1112, 11, 0.68], [-4030, -1118, 3, 0.68],
    ], H - 0.16, fid);
    // Structural Glass & Champagne-Gold Truss Skybridge (y = 8.6 -> 12.2 m) linking Parking Annex to Mandiri Podium!
    const sbA = [-3997, -1115], sbB = [-3976, -1096];
    const sbDx = sbB[0] - sbA[0], sbDz = sbB[1] - sbA[1], sbL = Math.hypot(sbDx, sbDz);
    const fSb = frame((sbA[0] + sbB[0]) * 0.5, (sbA[1] + sbB[1]) * 0.5, Math.atan2(sbDz, sbDx));
    LMK.put(matDarkCharc,    box(fSb, 0, 0, 8.6, sbL + 2.5, 0.65, 5.4), fid);
    LMK.put(matMandiriGlass, box(fSb, 0, 0, 9.25, sbL + 2.0, 3.1, 4.8), fid);
    LMK.put(matMandiriGold,  box(fSb, 0, 0, 12.35, sbL + 2.6, 0.45, 5.5), fid);
  });

  const gelongShrubs = [];
  const gelong = createGelongBlock(ctx, {
    white: matWhiteClean, cream: matWarmCream, beige: matBeigeGranite,
    teal: matDeepTealGls, glass: matDarkSlateGls, graphite: matDarkCharc,
    silver: matCoolSilver, chrome: matChromeCol, stone: matAndesite, paver: matConblock,
    green: matCourtGreen, blue: matCourtBlue, brick: matCourtTerra, soil: w1Green,
    turquoise: matLpgGreen, red: matTelkomRed, navy: mat3DNavy, glow: mat3DWhiteGlow,
    shadow: matCarBlk, tile: matTerra,
  }, gelongShrubs);
  gelong.tennis();
  {
    const tcAng = Math.atan2(145.5, 167.2);
    // EV Charging bay, Mandiri Entry/Exit Gates, Grand Forecourt, Ojol/Smoking Shelter, ATM Booth, Motorcycle Shelter & Loading Dock!
    const fEv = frame(-3935.0, -1036.0, tcAng);
    LMK.put(matConblock, box(fEv, 0, 0, 0.24, 18.0, 0.14, 12.0), -1);
    for (const du of [-4.5, -1.5, 1.5, 4.5]) {
      LMK.put(matDarkCharc, box(fEv, du, -4.6, 0.34, 0.48, 1.45, 0.38), -1);
      LMK.put(w1Green,      box(fEv, du, -4.6, 1.59, 0.50, 0.22, 0.40), -1);
    }
    putCarParkingRow(fEv, 0, -1.8, 5, 2.75, Math.PI * 0.5, 0.32, { fillProb: 0.90 });

    // Mandiri Main Entry Gate Complex (2 Car Lanes + Fenced Motorcycle Lane + Karcis/E-Money Dispensers + ANPR + Guardhouse + Height Gantry)
    gg.emitMallEntryGateComplex(frame(-4026.0, -1084.0, tcAng - Math.PI * 0.5), {
      mode: 'entry', y0: 0.26, carLanes: 2, motoLane: true, canopyLen: 11.5, clearH: 4.35, accentMat: matMandiriGold, withHeightGantry: true,
    });
    // Mandiri SE Exit Gate Complex
    gg.emitMallEntryGateComplex(frame(-3972.0, -1032.0, tcAng + Math.PI * 0.5), {
      mode: 'exit', y0: 0.26, carLanes: 1, motoLane: true, canopyLen: 9.0, clearH: 4.2, accentMat: matMandiriGold, withHeightGantry: false,
    });
    // Mandiri Arrival Commercial Forecourt + Lobby Drop-Off + Ojol & Smoking Shelters
    const fMFront = frame(-3998.0, -1060.0, tcAng);
    gg.composeCommercialForecourt(fMFront, { y0: 0.26, len: 42, depth: 15, pedDepth: 5.2, parkingBays: true, curbStyle: 'bw', totem: true });
    gg.emitLobbyDropOffKit(frame(-3992.0, -1064.0, tcAng), {
      y0: 0.28, accentMat: matMandiriGold, withSecurity: true, withSmokingShelter: true, withOjolShelter: true,
    });
    // Mandiri ATM Center Booth + Large 22-Bike Employee Motorcycle Shelter + Rear Loading Dock & Service Yard
    putSubBuilding('atm', frame(-3954.0, -1028.0, tcAng), 0.28, { accentMat: mat3DGoldGlow, headerMat: mat3DNavy });
    putMotoParkingShelter(frame(-4010.0, -1104.0, tcAng), 0, 0, 12.5, 4.4, 0.28, { roofMat: matDarkCharc });
    gg.emitLoadingDockBay(frame(-4006.0, -1148.0, tcAng), { y0: 0.26, nBays: 2, trucks: 1 });
    gg.composeServiceAndLoadingZone(frame(-4018.0, -1158.0, tcAng), { y0: 0.26, len: 18, wid: 10 });
    putPerimeterFence(frame(-3985.0, -1042.0, tcAng), -28, 28, 13.5, 0.26, { planter: true, planterOut: -0.95 });
    for (const [lx, lz] of [[-4015, -1072], [-3984, -1042], [-3952, -1012], [-3924, -1006]]) {
      putCourtyardLamp(lx, lz, 0.10, 5.8);
    }
    gg.plantBiodiverseGrove([[-4008, -1072, 3], [-3996, -1060, 3], [-3982, -1048, 3], [-3968, -1034, 3]], { species: [3], scale: 1.05, flowers: true, isBlocked });
  }
  addDet('w521474172', ({ fid, ring, scaleR }) => {
    const H = 6.8;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.02)], -0.15, 0.45), fid);
    LMK.put(matWhiteClean,ext([safeInset(ring, 0.15)], 0.45, H - 0.4), fid);
    LMK.put(matDeepTealGls, ext([safeInset(ring, 0.08)], 1.1, H - 1.2), fid);
    putPitchedCapRoof(ring, H - 0.3, matWhiteClean, matCoolSilver, fid, 0.65, 2.5);
  });

  /* =========================================================================
     4) PPEJP / IDDC KEMENDAG RI (w156926462 + w156926466) & CLUSTER OASE (w156926487)
     ========================================================================= */
  addDet('w156926462', ({ fid, ring, scaleR, cx, cz }) => {
    const H = 14.5;
    LMK.put(matAndesite,     ext([scaleR(ring, 1.015)], -0.15, 0.85), fid);
    LMK.put(matDarkSlateGls, ext([safeInset(ring, 0.65)], 0.85, H - 0.8), fid);
    LMK.put(matIddcKawung,   ext([safeInset(ring, 0.48)], 2.4, H - 1.2), fid);
    // Angled trapezoidal off-white ACP facade blades (HAEAHN Architecture, 1:1 ppejp_yt.jpg!)
    for (const e of edges(ring, 18)) {
      const [nx, nz] = outNormal(e, cx, cz);
      const fE = frame(e.a[0], e.a[1], Math.atan2(e.t[1], e.t[0]));
      const sOut = (fE.v[0] * nx + fE.v[1] * nz) >= 0 ? 1 : -1;
      const nBlades = 4;
      for (let k = 0; k < nBlades; k++) {
        const u = ((k + 0.5) / nBlades) * e.l;
        const lean = (k % 2 === 0 ? 1 : -1) * 1.45;
        const pBot = fE.P3(u - lean, sOut * 0.25, 0.85);
        const pTop = fE.P3(u + lean, sOut * 0.25, H + 0.25);
        const dx = pTop[0] - pBot[0], dy = pTop[1] - pBot[1], dz = pTop[2] - pBot[2];
        const len = Math.hypot(dx, dy, dz) || 1;
        const gBl = new THREE.BoxGeometry(3.2, len, 0.72);
        gBl.rotateY(Math.atan2(nx, nz));
        gBl.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / len, dy / len, dz / len)));
        gBl.translate((pBot[0] + pTop[0]) * 0.5, (pBot[1] + pTop[1]) * 0.5, (pBot[2] + pTop[2]) * 0.5);
        LMK.put(matWarmCream, gBl, fid);
      }
    }
    profiledParapet(LMK, ring, H - 0.5, {
      parH: 1.0, wallT: 0.90, capOut: 0.18, capH: 0.20,
      deckMat: matDarkCharc, wallMat: matWarmCream, capMat: matCoolSilver, fid,
    });
    LMK.put(w1SkyGlass, box(frame(cx, cz, dominantWallAngle(ring)), 0, 0, H - 0.4, 16.0, 0.9, 12.0), fid);

    // PPEJP Entry Gate Complex + Forecourt + Drop-Off + 2 Steel Carports + Moto Shelter + Musholla Nurul Ilmi + Genset!
    const pAng = Math.atan2(145.5, 167.2);
    gg.emitMallEntryGateComplex(frame(-4121.0, -1179.0, pAng - Math.PI * 0.5), {
      mode: 'entry', y0: 0.26, carLanes: 1, motoLane: true, canopyLen: 10.5, clearH: 4.25, accentMat: mat3DNavy,
    });
    const fYd = frame(-4095.0, -1192.0, pAng);
    LMK.put(matConblock, box(fYd, 0, 0, 0.22, 34.0, 0.14, 22.0), -1);
    gg.composeCommercialForecourt(frame(-4108.0, -1178.0, pAng), { y0: 0.26, len: 30, depth: 13, pedDepth: 4.8, parkingBays: true, curbStyle: 'bw' });
    gg.emitLobbyDropOffKit(frame(-4102.0, -1184.0, pAng), { y0: 0.28, accentMat: mat3DNavy, withSecurity: true });
    putCarportCanopyRow(fYd, -5.0, 4.0, 4, 0.30, matCoolSilver);
    putCarportCanopyRow(fYd,  8.5, 4.0, 4, 0.30, matCoolSilver);
    putMotoParkingShelter(fYd, 12.5, -5.5, 8.5, 4.0, 0.28, { roofMat: matDarkCharc });
    putSubBuilding('musholla', frame(-4080.0, -1202.0, pAng), 0.28);
    putSubBuilding('genset',   frame(-4046.0, -1206.0, pAng), 0.28);
    putCourtyardLamp(-4112, -1182, 0.10, 5.6);
    putCourtyardLamp(-4086, -1188, 0.10, 5.6);
    // 3-tier vertical entrance totem pylon facing S. Parman
    const fTot = frame(-4116.0, -1188.0, pAng);
    LMK.put(matAndesite,   box(fTot, 0, 0, -0.10, 2.8, 0.50, 1.4), -1);
    LMK.put(matWarmCream,  box(fTot, 0, 0, 0.40, 2.4, 7.6, 0.95), -1);
    LMK.put(mat3DRed,      box(fTot, 0, 0.52, 4.3, 1.8, 1.2, 0.22), -1);
    put3DText(LMK, mat3DNavy, 'PPEJP', ...fTot.P(-0.9, 0.54), 6.2, -Math.sin(pAng), Math.cos(pAng), 0.72, 0.16, -1);
    put3DText(LMK, mat3DRed,  'IDDC',  ...fTot.P(-0.8, 0.54), 4.5, -Math.sin(pAng), Math.cos(pAng), 0.78, 0.18, -1);
    // Monument entry sign wall
    LMK.put(matWarmCream, box(fTot, 5.5, 0, 0.0, 8.2, 2.2, 0.55), -1);
    put3DText(LMK, mat3DNavy, 'PPEJP', ...fTot.P(5.5, 0.34), 1.15, -Math.sin(pAng), Math.cos(pAng), 0.65, 0.14, -1);
  });

  addDet('w156926466', ({ fid, ring, scaleR, cx, cz }) => {
    const H = 35.0;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.015)], -0.15, 4.0), fid);
    LMK.put(matWarmCream, ext([safeInset(ring, 0.85)], 4.0, H - 1.0), fid);
    for (const e of edges(ring, 14)) {
      const [nx, nz] = outNormal(e, cx, cz);
      const fE = frame(e.a[0], e.a[1], Math.atan2(e.t[1], e.t[0]));
      const sOut = (fE.v[0] * nx + fE.v[1] * nz) >= 0 ? 1 : -1;
      recessedBayGrid(LMK, fE, {
        u0: 1.4, u1: e.l - 1.4, y0: 4.2, y1: H - 1.4, vFace: sOut * 0.25, outDir: sOut,
        cols: Math.max(4, Math.floor(e.l / 5.2)), floors: 8, pierW: 0.72, spandrelH: 0.85,
        recessD: 0.80, wallMat: matWarmCream, glassMat: matDeepTealGls, sillMat: matCoolSilver, fid,
      });
    }
    profiledParapet(LMK, ring, H - 0.6, {
      parH: 1.25, wallT: 1.1, capOut: 0.20, capH: 0.22,
      deckMat: matDarkCharc, wallMat: matWarmCream, capMat: matCoolSilver, fid,
    });
    // Rooftop steel billboard truss carrying 3D "PPEJP" (ppejp_yt.jpg)
    const eFront = edges(ring, 14).sort((a, b) => b.l - a.l)[0];
    if (eFront) {
      const [nx, nz] = outNormal(eFront, cx, cz);
      const fTr = frame((eFront.a[0] + eFront.b[0]) * 0.5, (eFront.a[1] + eFront.b[1]) * 0.5, Math.atan2(eFront.t[1], eFront.t[0]));
      LMK.put(matWarmCream, box(fTr, 0, 0, H + 0.6, 16.0, 3.2, 0.45), fid);
      put3DTextOnRing(LMK, edges, mat3DNavy, 'PPEJP · KEMENDAG RI', ring, cx, cz, nx, nz, H + 1.4, 1.85, 0.35, fid);
    }
  });

  addDet('w156926487', ({ fid, ring, scaleR, cx, cz }) => {
    const H = 21.0;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.014)], -0.15, 3.6), fid);
    LMK.put(matWarmCream, ext([safeInset(ring, 0.85)], 3.6, H - 0.8), fid);
    for (const e of edges(ring, 10)) {
      const [nx, nz] = outNormal(e, cx, cz);
      const fE = frame(e.a[0], e.a[1], Math.atan2(e.t[1], e.t[0]));
      const sOut = (fE.v[0] * nx + fE.v[1] * nz) >= 0 ? 1 : -1;
      recessedBayGrid(LMK, fE, {
        u0: 1.0, u1: e.l - 1.0, y0: 3.8, y1: H - 1.2, vFace: sOut * 0.25, outDir: sOut,
        cols: Math.max(3, Math.floor(e.l / 5.5)), floors: 4, pierW: 0.72, spandrelH: 0.82,
        recessD: 0.78, wallMat: matWarmCream, glassMat: matDarkSlateGls, sillMat: w1Bronze, fid,
      });
    }
    profiledParapet(LMK, ring, H - 0.5, {
      parH: 1.05, wallT: 0.95, capOut: 0.18, capH: 0.20,
      deckMat: matDarkCharc, wallMat: matWarmCream, capMat: w1Bronze, fid,
    });
  });

  /* =========================================================================
     5) SUCOFINDO (w156926497), TELKOM HQ + PLASA TELKOM (w156926468),
        GABLED HALL (w521466384), & OPERATIONAL ANNEX (w1396568462)
     ========================================================================= */
  addDet('w156926497', gelong.rearWing);
  addDet('w156926468', gelong.telkom);
  gelong.avenue();

  /* Gabled Hall Pavilion (w521466384) & Telkom Rear Annex (w1396568462) */
  addDet('w521466384', ({ fid, ring, scaleR }) => {
    const H = 8.4;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.015)], -0.15, 0.8), fid);
    LMK.put(matWarmCream, ext([safeInset(ring, 0.22)], 0.8, H - 0.3), fid);
    LMK.put(matDeepTealGls, ext([safeInset(ring, 0.10)], 2.2, H - 1.4), fid);
    putPitchedCapRoof(ring, H - 0.2, matWarmCream, matTerra, fid, 0.55, 3.6);
  });
  addDet('w1396568462', ({ fid, ring, scaleR, cx, cz }) => {
    const H = 15.0;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.012)], -0.15, 1.2), fid);
    LMK.put(matCoolSilver,ext([safeInset(ring, 0.80)], 1.2, H - 0.8), fid);
    for (const e of edges(ring, 12)) {
      const [nx, nz] = outNormal(e, cx, cz);
      const fE = frame(e.a[0], e.a[1], Math.atan2(e.t[1], e.t[0]));
      const sOut = (fE.v[0] * nx + fE.v[1] * nz) >= 0 ? 1 : -1;
      recessedBayGrid(LMK, fE, {
        u0: 1.0, u1: e.l - 1.0, y0: 1.6, y1: H - 1.2, vFace: sOut * 0.22, outDir: sOut,
        cols: Math.max(3, Math.floor(e.l / 4.8)), floors: 3, pierW: 0.72, spandrelH: 0.78,
        recessD: 0.72, wallMat: matCoolSilver, glassMat: matDeepTealGls, fid,
      });
    }
    profiledParapet(LMK, ring, H - 0.5, {
      parH: 0.95, wallT: 0.85, capOut: 0.16, capH: 0.18,
      deckMat: matDarkCharc, wallMat: matCoolSilver, capMat: matWhiteClean, fid,
    });
  });

  /* =========================================================================
     6) S. PARMAN 109 / GELONG BARU UTARA / TOTAL BUILDING
     ========================================================================= */
  addDet('w156926494', gelong.garuda);
  addDet('w521466489', gelong.offices);
  addDet('w521466487', gelong.carLife);
  gelong.motorCourt();
  gelong.eastFrontage();
  if (ctx.streetStreamer?.enqueueShrubs) ctx.streetStreamer.enqueueShrubs('gelong-baru-utara',gelongShrubs);
  else window.__EXTRA_SHRUBS.push(...gelongShrubs);

  /* TOTAL BUILDING (w521422055, 44 m — 1:1 verified total_real.jpg!) */
  addDet('w521422055', ({ fid, ring, scaleR, cx, cz }) => {
    const ang = dominantWallAngle(ring);
    const fT = frame(cx, cz, ang);
    // Ground podium (-0.15 -> 5.5 m)
    LMK.put(matBeigeGranite, ext([scaleR(ring, 1.02)], -0.15, 5.5), fid);
    // Mid-shaft (5.5 -> 29.5 m): recessed emerald-teal curtain wall + 4 maroon granite corner drums!
    LMK.put(matDeepTealGls,  ext([safeInset(ring, 0.55)], 5.5, 29.5), fid);
    LMK.put(matBeigeGranite, ext([safeInset(ring, 0.35)], 5.5, 29.5), fid);
    for (const e of edges(ring, 12)) {
      const [nx, nz] = outNormal(e, cx, cz);
      const fE = frame(e.a[0], e.a[1], Math.atan2(e.t[1], e.t[0]));
      const sOut = (fE.v[0] * nx + fE.v[1] * nz) >= 0 ? 1 : -1;
      recessedBayGrid(LMK, fE, {
        u0: e.l * 0.24, u1: e.l * 0.76, y0: 5.5, y1: 29.2, vFace: sOut * 0.25, outDir: sOut,
        cols: 3, floors: 6, pierW: 0.58, spandrelH: 0.52,
        recessD: 0.75, wallMat: matBeigeGranite, glassMat: matDeepTealGls, fid,
      });
    }
    for (const p of ring) {
      LMK.put(matMaroonGranite, cyl(p[0], p[1], 5.5, 24.0, 2.45, 2.45, 14), fid);
    }
    // Cantilevered upper beige granite head block (29.5 -> 43.0 m, +0.85 m corbel overhang!)
    const rCrown = offR(ring, 0.85);
    LMK.put(matBeigeGranite, ext([safeInset(rCrown, 0.75)], 29.5, 43.0), fid);
    for (const e of edges(rCrown, 12)) {
      const [nx, nz] = outNormal(e, cx, cz);
      const fE = frame(e.a[0], e.a[1], Math.atan2(e.t[1], e.t[0]));
      const sOut = (fE.v[0] * nx + fE.v[1] * nz) >= 0 ? 1 : -1;
      recessedBayGrid(LMK, fE, {
        u0: 1.0, u1: e.l - 1.0, y0: 29.6, y1: 42.8, vFace: sOut * 0.18, outDir: sOut,
        cols: Math.max(3, Math.floor(e.l / 4.0)), floors: 3, pierW: 0.92, spandrelH: 1.35,
        recessD: 0.65, wallMat: matBeigeGranite, glassMat: matDeepTealGls, fid,
      });
    }
    // Stepped postmodernist triangular/gabled granite pediment (43.0 -> 48.6 m)
    LMK.put(matBeigeGranite, ext([safeInset(rCrown, 1.5)], 43.0, 44.8), fid);
    LMK.put(matBeigeGranite, ext([safeInset(rCrown, 3.2)], 44.8, 46.6), fid);
    LMK.put(matBeigeGranite, ext([safeInset(rCrown, 5.2)], 46.6, 48.2), fid);
    // True 3D TOTAL & DBS Signage on broad facades (total_real.jpg)
    const broadEs = edges(rCrown, 24);
    for (const e of broadEs) {
      const [nx, nz] = outNormal(e, cx, cz);
      const mx = (e.a[0] + e.b[0]) * 0.5 + nx * 0.35, mz = (e.a[1] + e.b[1]) * 0.5 + nz * 0.35;
      const fS = frame(mx, mz, Math.atan2(e.t[1], e.t[0]));
      LMK.put(mat3DNavy,    box(fS, 0, 0, 40.2, 11.2, 2.8, 0.45), fid);
      put3DText(LMK, mat3DWhiteGlow, 'TOTAL', mx + nx * 0.28, 40.6, mz + nz * 0.28, nx, nz, 2.1, 0.24, fid, 0.14, 0.04);
      LMK.put(matDarkCharc, box(fS, 0, 0, 34.0, 12.0, 2.6, 0.45), fid);
      // 3D Red DBS Star Emblem + 3D White "DBS"
      const starS = new THREE.Shape();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const rS = (i % 2 === 0) ? 0.85 : 0.32;
        if (i === 0) starS.moveTo(Math.cos(a) * rS, Math.sin(a) * rS);
        else starS.lineTo(Math.cos(a) * rS, Math.sin(a) * rS);
      }
      starS.closePath();
      putExtrudedShapeOnFace(mat3DRed, starS, mx - e.t[0] * 3.2 + nx * 0.28, 35.2, mz - e.t[1] * 3.2 + nz * 0.28, nx, nz, 0.22, 1.0, fid);
      put3DText(LMK, mat3DWhiteGlow, 'DBS', mx + e.t[0] * 0.9 + nx * 0.28, 34.3, mz + e.t[1] * 0.9 + nz * 0.28, nx, nz, 1.9, 0.22, fid, 0.16, 0.04);
    }
    const totAng = 0.72;
    gg.emitMallEntryGateComplex(frame(-3676.0, -760.0, totAng - Math.PI * 0.5), {
      mode: 'entry', y0: 0.26, carLanes: 1, motoLane: true, canopyLen: 10.0, clearH: 4.25, accentMat: mat3DNavy,
    });
    gg.composeCommercialForecourt(frame(cx - 16, cz + 16, totAng), { y0: 0.26, len: 28, depth: 12, pedDepth: 4.5, parkingBays: true, totem: true });
    gg.emitLobbyDropOffKit(frame(cx - 14, cz + 14, totAng), { y0: 0.28, accentMat: mat3DNavy, withSmokingShelter: true });
    putSubBuilding('atm', frame(cx - 8, cz + 22, totAng), 0.28, { accentMat: mat3DRed, headerMat: matDarkCharc });
    putCarParkingRow(frame(cx - 20, cz + 22, totAng), 0, 2.2, 7, 2.75, Math.PI * 0.5, 0.30, { fillProb: 0.85 });
    putMotoParkingShelter(frame(cx + 14, cz - 14, totAng), 0, 0, 8.5, 4.0, 0.28, { roofMat: matDarkCharc });
    gg.plantBiodiverseGrove([[cx - 22, cz + 6, 3], [cx - 14, cz + 18, 3], [cx - 6, cz + 26, 3]], { species: [3], scale: 1.05, flowers: true, isBlocked });
    putCourtyardLamp(cx - 20, cz + 12, 0.24, 5.6);
  });

  addDet('w521422054', ({ fid, ring, scaleR, cx, cz }) => {
    const H = 22.0;
    LMK.put(matBeigeGranite, ext([scaleR(ring, 1.014)], -0.15, 3.8), fid);
    LMK.put(matWarmCream,    ext([safeInset(ring, 0.80)], 3.8, H - 0.8), fid);
    for (const e of edges(ring, 12)) {
      const [nx, nz] = outNormal(e, cx, cz);
      const fE = frame(e.a[0], e.a[1], Math.atan2(e.t[1], e.t[0]));
      const sOut = (fE.v[0] * nx + fE.v[1] * nz) >= 0 ? 1 : -1;
      recessedBayGrid(LMK, fE, {
        u0: 1.0, u1: e.l - 1.0, y0: 4.0, y1: H - 1.2, vFace: sOut * 0.24, outDir: sOut,
        cols: Math.max(3, Math.floor(e.l / 5.0)), floors: 4, pierW: 0.72, spandrelH: 0.82,
        recessD: 0.75, wallMat: matWarmCream, glassMat: matDeepTealGls, sillMat: w1Bronze, fid,
      });
    }
    profiledParapet(LMK, ring, H - 0.5, {
      parH: 1.05, wallT: 0.90, capOut: 0.18, capH: 0.20,
      deckMat: matDarkCharc, wallMat: matWarmCream, capMat: matBeigeGranite, fid,
    });
  });

  /* =========================================================================
     7) SUBZONE B & C: 10 CURATED GELONG BARU / TOMANG RESIDENTIAL, KOST & RUKO
        + LAPANGAN FUTSAL MANDIRI POCKET PARK + BOTANICAL ECOSYSTEM
     ========================================================================= */
  const resEntries = [
    ['w521466388', 11.5, 'kost', matWhiteClean, matDarkCharc],
    ['w521466379', 10.8, 'kost', matWarmCream,  matTerra],
    ['w521466366', 10.5, 'kost', matWhiteClean, matDarkCharc],
    ['w521474149', 10.5, 'kost', matBeigeGranite, matTerra],
    ['w521466383', 10.5, 'ruko', matWarmCream,  matTerra],
    ['w521474151',  7.6, 'villa', matWarmCream, matTerra],
    ['w521466381', 10.2, 'villa', matBeigeGranite, matTerra],
    ['w521466476', 10.2, 'villa', matWarmCream, matDarkCharc],
    ['w521466475', 10.2, 'villa', matWhiteClean, matTerra],
    ['w521466474', 10.2, 'villa', matWarmCream, matTerra],
  ];
  for (const [rid, H, typ, wallM, roofM] of resEntries) {
    addDet(rid, ({ fid, ring, scaleR, cx, cz }) => {
      LMK.put(matAndesite, ext([scaleR(ring, 1.015)], -0.15, 0.55), fid);
      LMK.put(wallM,       ext([safeInset(ring, 0.65)], 0.55, H - 0.4), fid);
      for (const e of edges(ring, 8.0)) {
        const [nx, nz] = outNormal(e, cx, cz);
        const fE = frame(e.a[0], e.a[1], Math.atan2(e.t[1], e.t[0]));
        const sOut = (fE.v[0] * nx + fE.v[1] * nz) >= 0 ? 1 : -1;
        const nFl = H > 9.0 ? 3 : 2;
        recessedBayGrid(LMK, fE, {
          u0: 0.9, u1: e.l - 0.9, y0: typ === 'ruko' ? 0.6 : 1.0, y1: H - 0.6,
          vFace: sOut * 0.20, outDir: sOut,
          cols: Math.max(2, Math.floor(e.l / 4.2)), floors: nFl,
          pierW: 0.58, spandrelH: 0.68, recessD: 0.62,
          wallMat: wallM, glassMat: matDeepTealGls, sillMat: typ === 'kost' ? woodLM : matCoolSilver, fid,
        });
        if (typ === 'ruko' && e.l > 12) {
          tectonicCanopy(LMK, fE, {
            uMid: e.l * 0.5, vWall: 0, outDir: sOut, yCanopy: 3.6,
            width: e.l * 0.76, depth: 2.6, thick: 0.32, support: 'tie-rods', yAnchor: 5.4, nSupports: 3,
            fasciaMat: matDarkCharc, soffitMat: matWhiteClean, steelMat: matCoolSilver, fid,
          });
        }
      }
      putPitchedCapRoof(ring, H - 0.3, wallM, roofM, fid, 0.55, 2.7);
      // Residential/Kost/Ruko Frontage Site Detailing: Perimeter Fence, Gate Piers, Driveway, AC Outdoor Units & Parked Vehicles/Motos!
      const frontE = edges(ring, 8.0).sort((a, b) => b.l - a.l)[0];
      if (frontE) {
        const [nx, nz] = outNormal(frontE, cx, cz);
        const fFr = frame((frontE.a[0] + frontE.b[0]) * 0.5, (frontE.a[1] + frontE.b[1]) * 0.5, Math.atan2(frontE.t[1], frontE.t[0]));
        const sOut = (fFr.v[0] * nx + fFr.v[1] * nz) >= 0 ? 1 : -1;
        putWallAcUnits(fFr, -frontE.l * 0.36, frontE.l * 0.36, 0, sOut, H > 9.0 ? [2.8, 6.2] : [2.8]);
        const fx = (frontE.a[0] + frontE.b[0]) * 0.5 + nx * 5.2, fz = (frontE.a[1] + frontE.b[1]) * 0.5 + nz * 5.2;
        if (!isBlocked(fx, fz, 1.5, 1.2)) {
          const fLot = frame(fx, fz, Math.atan2(frontE.t[1], frontE.t[0]));
          gg.composeResidentialFrontage(fLot, { y0: 0.24, len: Math.min(24, frontE.l + 2), depth: 7.2, gateW: 5.4, fid: -1 });
          if (typ === 'kost' || typ === 'ruko') {
            for (let m = 0; m < 5; m++) {
              const [mx, mz] = fLot.P(-5.0 + m * 1.15, 2.2);
              if (!isBlocked(mx, mz, 0.8, 0.8)) putMotorcycle(mx, mz, Math.atan2(frontE.t[1], frontE.t[0]) + Math.PI * 0.5, m % 2 ? matTelkomRed : matCarBlk, 0.28);
            }
          } else {
            const [cxP, czP] = fLot.P(0, 2.5);
            if (!isBlocked(cxP, czP, 0.8, 0.8)) putVehicle(cxP, czP, Math.atan2(frontE.t[1], frontE.t[0]), 'mpv', matCarSilv, 0.28);
          }
        }
      }
    });
  }

  /* Lapangan Futsal Mandiri & Taman Warga Gelong Baru (verified free yard around -3765, -1065) */
  {
    const fPk = frame(-3765.0, -1065.0, 0.72);
    LMK.put(matConblock,   box(fPk, 0, 0, 0.20, 28.0, 0.14, 22.0), -1);
    LMK.put(matCourtGreen, box(fPk, -2.5, 0, 0.30, 20.0, 0.10, 12.6), -1);
    LMK.put(matCourtTerra, box(fPk, -2.5, 0, 0.36, 17.6, 0.06, 10.6), -1);
    LMK.put(matWhiteClean, box(fPk, -2.5, 0, 0.40, 0.16, 0.05, 10.6), -1);
    for (const du of [-11.3, 6.3]) {
      LMK.put(matWhiteClean, box(fPk, du, 0, 0.42, 0.14, 2.0, 3.0), -1);
    }
    for (const du of [-12.2, -7.5, -2.5, 2.5, 7.2]) for (const dv of [-6.1, 6.1]) {
      LMK.put(matDarkCharc, cyl(...fPk.P(du, dv), 0.28, 3.2, 0.07, 0.07, 6), -1);
    }
    for (const dv of [-4.0, 0.0, 4.0]) {
      LMK.put(woodLM, box(fPk, 9.6, dv, 0.32, 0.65, 0.48, 2.2), -1);
    }
    gg.emitFramedPlanter(fPk, 10.5, -8.2, 0.28, 6.5, 1.5, { wallH: 0.28, flowers: true });
    gg.emitFramedPlanter(fPk, 10.5,  8.2, 0.28, 6.5, 1.5, { wallH: 0.28, flowers: true });
    putMotoParkingShelter(fPk, 10.5, 4.5, 6.0, 3.2, 0.28, { roofMat: matCoolSilver });
    for (const [lx, lz] of [fPk.P(-13, -9), fPk.P(13, -9), fPk.P(-13, 9), fPk.P(13, 9)]) {
      putCourtyardLamp(lx, lz, 0.24, 5.2);
    }
  }

  /* Neighborhood Sub-Buildings: 2 Portal Gang Komplek + Pos Kamling & Employee Warung / Warkop */
  putSubBuilding('pos_kamling', frame(-3938.0, -1018.0, 0.72), 0.26); // Portal Gang Jl. Gelong Baru Utara II
  putSubBuilding('warung',      frame(-3849.0, -1087.5, 0.72), 0.28); // Warung / Kantin Karyawan behind Mandiri/Sucofindo

  /* Vacant Setback Parcels: layered soil, turf, crushed gravel, stepping stones, boundary posts & natural scrub */
  for (const [yx, yz, yw, yd, yang] of [
    [-3806.0, -1076.0, 18.0, 12.0, 0.72],
    [-3713.0,  -969.0, 18.0, 14.0, 0.72],
    [-3687.0,  -999.0, 16.0, 12.0, 0.72],
  ]) {
    if (distToAnyBuilding(yx, yz) < 6.0 || distToAnyRoad(yx, yz) < 3.5) continue;
    gg.composeVacantSetbackParcel(frame(yx, yz, yang), { y0: 0.24, len: yw, wid: yd, treeCount: 3, isBlocked });
  }

  /* =========================================================================
     8) CONTINUOUS JL. S. PARMAN EAST VERGE (OSM-DERIVED OUTER CURB!), ROAD DIVIDERS & VARIED FLORA
     ========================================================================= */
  const roadIntel = getRoadCorridorIntel(ctx);
  if (roadIntel) {
    const eastVergeRuns = roadIntel.extractOuterRoadsideRibbon({
      wayIds: ['w687482122', 'w687482121', 'w687482120', 'w761841242'],
      towardXZ: [0.70, -0.70], // strictly NE onto the actual sidewalk behind the East S. Parman curb!
      offsetFromEdge: 3.1,
      step: 6.5,
      minOtherRoadClear: 1.4,
      minSelfClear: 2.2,
      minRunLength: 10.0,
    });
    for (const run of eastVergeRuns) {
      const pts = run.samples.map(s => [s.x, s.z]);
      gg.composeRoadsideVerge(pts, {
        y0: 0.24, sidewalkW: 2.6, plantW: 2.2, curbStyle: 'bw', flowers: true,
        treeEvery: 2, species: [11, 3, 2, 11, 3, 2, 13, 4], isBlocked: (x, z) => isBlocked(x, z, 2.2, 0.9),
      });
      for (let k = 1; k < run.samples.length; k += 4) {
        const s = run.samples[k];
        const lx = s.x + s.nx * 0.4, lz = s.z + s.nz * 0.4;
        if (!roadIntel.isOnGroundCarriageway(lx, lz, 0.95) && !isBlocked(lx, lz, 1.6, 0.95)) {
          putCourtyardLamp(lx, lz, 0.24, 6.2);
        }
      }
    }
  }

  // Road Dividers & Channelization Barriers along S. Parman East Frontage (automatically guarded against carriageways!)
  gg.emitRoadDividerStrip([[-4038, -1096], [-4008, -1066], [-3976, -1034]], { y0: 0.24, kind: 'water' });
  gg.emitRoadDividerStrip([[-3958, -1012], [-3925,  -980]], { y0: 0.24, kind: 'guardrail' });
  gg.emitRoadDividerStrip([[-3848,  -922], [-3815,  -889]], { y0: 0.24, kind: 'delineator' });
  gg.emitRoadDividerStrip([[-3692,  -774], [-3660,  -742]], { y0: 0.24, kind: 'jersey' });

  // Multi-Stratum Spatial-Hashed Botanical Ecosystem (7 Species + 6 Tropical Shrub/Flower Palettes)
  const spList = [11, 3, 6, 1, 7, 2, 13, 4, 11, 6, 1, 3];
  const shrubCols = [
    [0.16, 0.44, 0.15], // Deep emerald Teh-tehan
    [0.28, 0.58, 0.20], // Bright lime Lili Paris
    [0.58, 0.18, 0.18], // Crimson Pucuk Merah
    [0.76, 0.18, 0.34], // Magenta Bougainvillea
    [0.82, 0.62, 0.16], // Golden Alamanda
    [0.86, 0.34, 0.16], // Coral Ixora
  ];
  let spIdx = 0;
  for (let x = -4135; x <= -3570; x += 19) {
    for (let z = -1285; z <= -745; z += 19) {
      const h1 = hDet(x, z), h2 = hDet(z, x);
      const px = x + (h1 - 0.5) * 10, pz = z + (h2 - 0.5) * 10;
      /* Strictly keep East S. Parman zone trees on the NE/East side of Tol Dalam Kota (never spill onto Tol/Central Park/Neo Soho!) */
      if (px - pz <= -2965 || inGelongCourt(px, pz)) continue;
      if (isBlocked(px, pz, 3.0, 1.5)) continue;
      if (!treeHash.tryInsert(px, pz, 7.5)) continue;
      const sp = spList[(spIdx++) % spList.length];
      ctx.state.EXTRA_TREES.push([px, pz, sp, 0.86 + h1 * 0.28, 1.05, 2]);
      for (let s = 0; s < 2; s++) {
        const angS = h2 * 6.28 + s * 2.5;
        const sx = px + Math.cos(angS) * 1.45, sz = pz + Math.sin(angS) * 1.45;
        if (!isBlocked(sx, sz, 1.2, 0.8) && shrubHash.tryInsert(sx, sz, 1.5)) {
          const col = shrubCols[(spIdx + s) % shrubCols.length];
          window.__EXTRA_SHRUBS.push([sx, 0.20, sz, angS, 1.2 + h1 * 0.4, 0.78 + h2 * 0.32, 1.15 + h1 * 0.4, col[0], col[1], col[2]]);
        }
      }
    }
  }
}
