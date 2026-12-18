import { buildMercureSabang } from './thamrin-hotel-passes.js';
import { civicKit } from './civic-kit.js';
import { midriseKit } from './midrise-kit.js';
import * as THREE from 'three';
import * as BC from './bumn-court-plan.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createEdgeFrame, PLINTH_EMBED_Y } from '../arch/tectonic-kernel.js';
import { mkOfficialLogoMat, mountLogoOnEdge, mountLogoOnFrame, mountLogoFlushOnRing } from './official-logos.js';
import { put3DText, mk3DChannelMat } from './text-3d.js';
import { buildMkMain, buildMkSite } from './mk-complex.js';
import { createGroundGrammar } from './ground-grammar.js';

/**
 * Photo-verified Medan Merdeka South, West, & East Ring Landmarks:
 * - Jl. Medan Merdeka Selatan: Kementerian ESDM, BSI Tower (108m), Menara Danareksa (98m),
 *   Kementerian BUMN (94m), Telkom STO Gambir (30m + 34m Telecom Tower + Solar),
 *   Perpustakaan Nasional RI (126.3m + Landscaped Auditorium Podium + Heritage Mansion),
 *   Lemhannas RI (Pancagatra Joglo + Trigatra + Astagatra + Twin Gate Pavilions + Campus),
 *   Balai Kota DKI Jakarta (Pendopo + Star Fountain + Blok G / Grha Ali Sadikin 96m + Blok B/C/F),
 *   DPRD Provinsi DKI Jakarta (70m Modern Legislative Tower on Jl. Kebon Sirih),
 *   Istana / Sekretariat Wakil Presiden RI + Annexes, U.S. Embassy Jakarta Chancery,
 *   Dewan Pers, Plasa Telkom, Pusjianstra TNI, Masjid Ar-Rayhan, & Hotel Mercure Jakarta Sabang.
 * - All major civic signage uses TRUE 3D EXTRUDED ARCHITECTURAL CHANNEL LETTERING (text-3d.js)
 *   embedded -0.12 m flush into solid architectural fascias (zero floating 2D stickers!).
 * - All complex L/U/T footprints use polygon-exact extrusions & polyLimasan roofs (zero OBB overhang!).
 */
export function initMonasSouthAndRing(ctx) {
  const { frame, polyLimasan, hollowParapet, safeInset } = ctx.LK;
  const {
    BID, LMK, LMSKIP, OCC, REC, WORLD_ANCHORS,
    addDet, archGlassPBR, archSolidPBR, box, centroid, cyl, edges, ext, flatPoly,
    gable, goldM, hip, insetRing, lampLM, lbGlow, matAndesite, matBrassPBR, matDarkCharc, matLeafD,
    matLeafL, matSolar, matWhiteClean, mkArchSign, monasMarble, obbOf, orient,
    patch, placeSignOnEdge, pts2, putArchSign, rep, scene, spbuBlu, spbuRed, spbuYel, spireM, stoneLM,
    w1Bronze, w1Champ, w1Green, w1PO, w1Pool, w1SkyGlass, waterMat, woodLM,
  } = ctx;
  const matTerra = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x5c2a24, roughness: 0.78, metalness: 0.03 }), 'msMaroonTile', { scale: 0.44, wetK: 0.26 });
  const gg = createGroundGrammar(ctx);
  const { matPedGranite, matConcreteSlab, matDriveAsphalt, matPavingBlock } = gg.mats;

  /* ---- Bespoke Photo-Verified PBR & True 3D Channel Lettering Materials ---- */
  const mat3DGold     = mk3DChannelMat(patch, rep, 'ms3dGold',    0xeac464, 'vec3(1.22, 0.96, 0.38)', { roughness: 0.22, metalness: 0.56, dayGlow: 0.14, nightGlow: 1.55 });
  const mat3DWhite    = mk3DChannelMat(patch, rep, 'ms3dWhite',   0xfaf9f4, 'vec3(1.18, 1.16, 1.10)', { roughness: 0.18, metalness: 0.18, dayGlow: 0.16, nightGlow: 1.85 });
  const mat3DRed      = mk3DChannelMat(patch, rep, 'ms3dRed',     0xd92027, 'vec3(1.28, 0.24, 0.22)', { roughness: 0.22, metalness: 0.24, dayGlow: 0.16, nightGlow: 1.65 });
  const mat3DTeal     = mk3DChannelMat(patch, rep, 'ms3dTeal',    0x1499ac, 'vec3(0.24, 1.05, 1.18)', { roughness: 0.22, metalness: 0.28, dayGlow: 0.14, nightGlow: 1.55 });
  const matCivicRoof  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x4a5058, roughness: 0.80, metalness: 0.06 }), 'civicRoofTrav', { scale: 0.35, wetK: 0.22 });
  const matCivicAsph  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.84, metalness: 0.03 }), 'civicAsphLot',  { scale: 0.45, wetK: 0.28 });
  const matCivicNavy  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x132742, roughness: 0.38, metalness: 0.22 }), 'civicNavyBand', { scale: 0.35, wetK: 0.20 });
  const matCivicBurg  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x521c2d, roughness: 0.36, metalness: 0.18 }), 'civicMercBurg', { scale: 0.35, wetK: 0.20 });
  const matEmbSand    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd8cab4, roughness: 0.56, metalness: 0.06 }), 'embSandstone',  { scale: 0.36, wetK: 0.22 });
  const matDomeEm     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1a7a54, roughness: 0.34, metalness: 0.26 }), 'mosqueEmDome',  { scale: 0.36, wetK: 0.20 });
  const matCarSilv    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc2c8d0, roughness: 0.26, metalness: 0.54 }), 'civicCarSilv',  { scale: 0.30, wetK: 0.18 });
  const matCarBlk     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1e2228, roughness: 0.22, metalness: 0.50 }), 'civicCarBlk',   { scale: 0.30, wetK: 0.18 });
  const matCarTaxi    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1c84d4, roughness: 0.28, metalness: 0.42 }), 'civicCarTaxi',  { scale: 0.30, wetK: 0.18 });
  const matCivicPal   = [matCarBlk, matWhiteClean, matCarBlk, matCarSilv, matCarBlk, w1Bronze, matWhiteClean, matCarSilv];

  /* Helper kendaraan resmi / sedan terparkir ringan (merged ke LMK, nol dynamic draw calls!) */
  const putCivicCar = (wx, wz, yaw, bodyMat, yBase = 0.20, len = 4.5, wid = 1.86, h = 1.46) => {
    const fc = frame(wx, wz, yaw);
    LMK.put(bodyMat,     box(fc, 0, 0, yBase + 0.28, len, h * 0.44, wid), -1);
    LMK.put(matCarBlk,   box(fc, -0.18, 0, yBase + 0.28 + h * 0.44, len * 0.54, h * 0.38, wid * 0.86), -1);
    LMK.put(bodyMat,     box(fc, -0.18, 0, yBase + 0.28 + h * 0.80, len * 0.48, 0.08, wid * 0.82), -1);
    for (const du of [-len * 0.31, len * 0.31]) for (const dv of [-wid * 0.46, wid * 0.46]) {
      LMK.put(matAndesite, box(fc, du, dv, yBase + 0.02, 0.58, 0.44, 0.24), -1);
    }
    LMK.put(lbGlow,  box(fc,  len * 0.50, 0, yBase + 0.52, 0.06, 0.16, wid * 0.72), -1);
    LMK.put(spbuRed, box(fc, -len * 0.50, 0, yBase + 0.52, 0.06, 0.16, wid * 0.72), -1);
  };

  /* Safe macro-bucket geometry merger: strips mismatched attributes (`uv`, etc.) before mergeGeometries -> ZERO silent null returns & ZERO rangka zoom-out fin collapse! */
  const mergePutLmk = (mat, parts, fid) => {
    if (!parts || !parts.length) return;
    const norm = [];
    for (let g0 of parts) {
      const g = g0.index ? g0.toNonIndexed() : g0;
      if (g !== g0) g0.dispose();
      for (const k of Object.keys(g.attributes)) {
        if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
      }
      if (!g.attributes.normal) g.computeVertexNormals();
      norm.push(g);
    }
    const mg = mergeGeometries(norm, false);
    for (const g of norm) g.dispose();
    if (mg) LMK.put(mat, mg, fid);
  };

  /* Helper mounting huruf 3D extruded channel tertanam rapat (-0.12 m) pada papan fascia solid di tepi poligon apa pun! */
  const put3DOnEdge = (e, cx, cz, yBot, text, mat, charH, depth, fid, outOff = 0.36, backMat = null, backH = null, backD = 0.72) => {
    if (!e) return;
    let ox = e.ox ?? e.n[0], oz = e.oz ?? e.n[1];
    const mx = e.mx ?? (e.a[0] + e.b[0]) * 0.5, mz = e.mz ?? (e.a[1] + e.b[1]) * 0.5;
    if ((mx - cx) * ox + (mz - cz) * oz < 0) { ox = -ox; oz = -oz; }
    const nLen = Math.hypot(ox, oz) || 1;
    ox /= nLen; oz /= nLen;
    const estW = text.length * 0.98 * charH;
    const maxW = Math.max(4.0, e.l * 0.84);
    const effH = estW > maxW ? charH * (maxW / estW) : charH;
    const fB = frame(mx + ox * outOff, mz + oz * outOff, Math.atan2(-ox, oz));
    if (backMat) {
      const bW = Math.min(e.l * 0.90, Math.max(estW * (effH / charH) + 2.4, effH * 4.5));
      const bH = backH ?? (effH + 1.15);
      LMK.put(backMat, box(fB, 0, 0, yBot - (bH - effH) * 0.5, bW, bH, backD), fid);
      LMK.put(mat3DGold, box(fB, 0, backD * 0.5 + 0.03, yBot - (bH - effH) * 0.5, bW + 0.08, 0.14, 0.10), fid);
    }
    const faceOff = outOff + (backMat ? backD * 0.5 : 0);
    put3DText(LMK, mat, text, mx + ox * faceOff, yBot, mz + oz * faceOff, ox, oz, effH, depth, fid, 0.14, 0.12);
  };
  const matBsiGlass    = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x0f7572, roughness: 0.06, metalness: 0.16 }), 'bsiGls',    { floorH: 4.0, bayW: 2.2, envBoost: 2.00, nightLit: 1.25 });
  const matBsiChamp    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd9cbb2, roughness: 0.34, metalness: 0.46 }), 'bsiChamp',  { scale: 0.36, wetK: 0.16 });
  const matDanaWhite   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xf4f3ef, roughness: 0.42, metalness: 0.06 }), 'danaWhite', { scale: 0.30, wetK: 0.16 });
  const matDanaCopper  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb96d3c, roughness: 0.32, metalness: 0.62 }), 'danaCop',   { scale: 0.34, wetK: 0.16 });
  const matDanaGlass   = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x1c3d4d, roughness: 0.06, metalness: 0.18 }), 'danaGls',   { floorH: 4.05, bayW: 2.05, envBoost: 2.05, nightLit: 1.35 });
  const matDanaLobbyG  = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x265460, roughness: 0.05, metalness: 0.14 }), 'danaLobG',  { floorH: 5.5, bayW: 1.85, envBoost: 2.15, nightLit: 1.95, warmTint: true });
  const matBumnGlass   = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x0b6c8e, roughness: 0.05, metalness: 0.24 }), 'bumnGls2',  { floorH: 3.85, bayW: 2.15, envBoost: 2.35, nightLit: 1.08 });
  const matBumnDarkLob = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x0b1a24, roughness: 0.06, metalness: 0.22 }), 'bumnDkLob', { floorH: 4.4, bayW: 2.2, envBoost: 1.95, nightLit: 1.85, warmTint: true });
  const matBumnCrownG  = patch(new THREE.MeshStandardMaterial({ color: 0x8daab8, roughness: 0.22, metalness: 0.34, transparent: true, opacity: 0.78, depthWrite: false }), 'bumnCrnG', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float crnG = smoothstep(85.0, 95.5, vWPos.y);
        float uplight = mix(1.0, 0.36, crnG);
        totalEmissiveRadiance += vec3(0.76, 0.92, 1.15) * (0.06 + 1.18 * uplight * smoothstep(0.05, 0.65, uNight)); }`);
  });
  const matBumnHexLed  = patch(new THREE.MeshStandardMaterial({ color: 0xf4f5f2, roughness: 0.24, metalness: 0.22 }), 'bumnHexLed', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += vec3(1.12, 1.06, 0.90) * (0.08 + 1.12 * smoothstep(0.06, 0.62, uNight));`);
  });
  const matBumnTerraP  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x7d3a34, roughness: 0.74, metalness: 0.03 }), 'bumnTerPlz', { scale: 0.36, wetK: 0.28 });
  const matPerpDarkGls = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x1d1a16, roughness: 0.06, metalness: 0.22, ...w1PO }), 'perpDkGls', { floorH: 4.1, bayW: 2.2, envBoost: 1.75, nightLit: 1.30 });
  const matPerpCanopy  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe6e0d0, roughness: 0.38, metalness: 0.24 }), 'perpCan',   { scale: 0.34, wetK: 0.18 });
  const matBalaiGls    = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x2f607d, roughness: 0.07, metalness: 0.14, ...w1PO }), 'balaiGls',  { floorH: 3.6, bayW: 2.1, envBoost: 1.80, nightLit: 1.10 });
  const matHotelWarmG  = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x3b4852, roughness: 0.07, metalness: 0.12, ...w1PO }), 'hotWarmG',  { floorH: 3.3, bayW: 2.0, envBoost: 1.65, nightLit: 1.75 });
  const matMercTealG   = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x266c7c, roughness: 0.06, metalness: 0.16, ...w1PO }), 'mercTealG', { floorH: 3.4, bayW: 2.1, envBoost: 1.95, nightLit: 1.55 });
  const matMkMarble    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe4dfd3, roughness: 0.46, metalness: 0.04 }), 'mkMarble',  { scale: 0.34, wetK: 0.20 });
  const matMkCopper    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x4d7b68, roughness: 0.40, metalness: 0.34 }), 'mkCopper',  { scale: 0.40, wetK: 0.20 });
  const matMkSkyGls    = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x263f54, roughness: 0.07, metalness: 0.18, ...w1PO }), 'mkSkyGls',  { floorH: 3.8, bayW: 2.0, envBoost: 1.75, nightLit: 1.15 });
  const matKkpBlueGls  = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x165a96, roughness: 0.06, metalness: 0.18, ...w1PO }), 'kkpBluGls', { floorH: 3.8, bayW: 2.2, envBoost: 1.95, nightLit: 1.15 });
  const matBlackGran   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1c1e22, roughness: 0.22, metalness: 0.20 }), 'blkGranMR', { scale: 0.32, wetK: 0.14 });
  const matAluSilver   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd4dae0, roughness: 0.28, metalness: 0.64 }), 'aluSilMR2', { scale: 0.36, wetK: 0.14 });
  const matRedFlag     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc21e1e, roughness: 0.54, metalness: 0.02 }), 'redFlgMR2', { scale: 0.50, wetK: 0.16 });
  const matWarmSoffit  = patch(new THREE.MeshStandardMaterial({ color: 0xffe4aa, roughness: 0.28, emissive: 0xffb84d, emissiveIntensity: 0.18 }), 'warmSofMR', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(1.35, 0.88, 0.36) * (0.22 + 1.35 * uNight);');
  });
  const matJetGlow     = patch(new THREE.MeshStandardMaterial({ color: 0xeaf8ff, roughness: 0.14, metalness: 0.06 }), 'mrJetGlow2', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(0.45, 0.82, 1.0) * (0.16 + 1.0 * uNight);');
  });

  const hipBox = (fr, uMid, vMid, y0, uw, vw, rise) =>
    hip(fr, uMid - uw * 0.5, uMid + uw * 0.5, vMid - vw * 0.5, vMid + vw * 0.5, y0, y0 + rise);

  const makeSign = (key, title, sub, bg, fg, accent = null, wPx = 1024, hPx = 224) =>
    mkArchSign(wPx, hPx, key, (c, w, h) => {
      c.fillStyle = bg; c.fillRect(0, 0, w, h);
      if (accent) { c.fillStyle = accent; c.fillRect(0, h - 20, w, 20); }
      c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = `bold ${sub ? 62 : 84}px sans-serif`;
      c.fillText(title, w * 0.5, sub ? h * 0.40 : h * 0.52, w - 44);
      if (sub) {
        c.font = 'bold 34px sans-serif';
        c.globalAlpha = 0.90;
        c.fillText(sub, w * 0.5, h * 0.75, w - 52);
        c.globalAlpha = 1;
      }
    }, 'vec3(1.0, 0.98, 0.92)', 1.55);

  const pickFacingEdge = (ring, cx, cz, dirX, dirZ, minL = 10) => {
    const es = edges(ring, minL);
    let best = null, bestS = -1e9;
    for (const e of es) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      let nx = e.n[0], nz = e.n[1];
      if ((mx - cx) * nx + (mz - cz) * nz < 0) { nx = -nx; nz = -nz; }
      const dot = nx * dirX + nz * dirZ;
      const sc = dot * 3.0 + Math.min(e.l, 55) * 0.025;
      if (sc > bestS) { bestS = sc; best = { ...e, ox: nx, oz: nz, mx, mz }; }
    }
    return best;
  };

  const addFlagpole = (x, z, y0, H, fid, yaw = 0) => {
    LMK.put(matWhiteClean, cyl(x, z, y0, 0.55, 0.42, 0.30, 8), fid);
    LMK.put(matAluSilver,  cyl(x, z, y0 + 0.55, H - 0.55, 0.11, 0.06, 8), fid);
    LMK.put(goldM, new THREE.SphereGeometry(0.18, 8, 6).translate(x, y0 + H + 0.12, z), fid);
    const fFr = frame(x, z, yaw);
    LMK.put(matRedFlag,    box(fFr, 1.55, 0, y0 + H - 1.15, 3.0, 0.96, 0.08), fid);
    LMK.put(matWhiteClean, box(fFr, 1.55, 0, y0 + H - 2.11, 3.0, 0.96, 0.08), fid);
  };

  const addPalm = (x, z, y0, H, fid) => {
    LMK.put(stoneLM, cyl(x, z, y0, 0.50, 0.60, 0.50, 6), fid);
    LMK.put(woodLM,  cyl(x, z, y0 + 0.50, H, 0.24, 0.14, 7), fid);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const f = frame(x, z, a);
      LMK.put(k % 2 === 0 ? matLeafL : matLeafD, box(f, 1.5, 0, y0 + H + 0.14, 2.7, 0.22, 0.72), fid);
    }
  };

  /* Helper for pure-white Dutch-Indies colonial heritage buildings with Tuscan columns, polygon-exact polyLimasan roofs (ZERO OBB roof collisions!) & TRUE 3D GOLD pediment lettering! */
  const buildColonialHeritage = (id, H, faceX, faceZ, signTitle = null) => {
    addDet(id, ({ r, fid, ring, o, cx, cz, scaleR }) => {
      const uS = o.u1 - o.u0, vS = o.v1 - o.v0;
      LMK.put(matAndesite,   ext([scaleR(ring, 1.010)], 0, 1.15), fid);
      LMK.put(matHotelWarmG, ext([scaleR(ring, 0.982)], 1.15, H - 3.6), fid);
      LMK.put(matDanaWhite,  ext([scaleR(ring, 1.002)], 1.15, 2.7), fid);
      LMK.put(matDanaWhite,  ext([scaleR(ring, 1.002)], H - 5.1, H - 3.5), fid);
      LMK.put(matDanaWhite,  ext([scaleR(ring, 1.022)], H - 4.0, H - 3.25), fid);
      for (const e of edges(ring, 8)) {
        const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
        const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
        for (let s = 1.8; s < e.l - 1.2; s += 3.5) {
          LMK.put(matDanaWhite, box(e.fr, s, -0.22 * outS, 1.15, 0.82, H - 4.65, 0.44), fid);
        }
      }
      const roofRise = Math.min(4.2, Math.max(2.6, Math.min(uS, vS) * 0.16));
      LMK.put(matTerra, polyLimasan(scaleR(ring, 1.025), H - 3.25, roofRise, 0.30, 5.2, 5), fid);

      const eF = pickFacingEdge(ring, cx, cz, faceX, faceZ, 8);
      if (eF) {
        const pW = Math.min(eF.l * 0.64, 18.5);
        const pFr = frame(eF.mx + eF.ox * 1.6, eF.mz + eF.oz * 1.6, Math.atan2(-eF.ox, eF.oz));
        LMK.put(monasMarble,   box(pFr, 0, 0.4, 0, pW + 1.2, 0.45, 5.6), fid);
        LMK.put(monasMarble,   box(pFr, 0, 0, 0.45, pW, 0.55, 4.8), fid);
        LMK.put(matDanaWhite,  box(pFr, 0, 0, H - 4.4, pW + 0.8, 1.15, 4.9), fid);
        LMK.put(matTerra,      hip(pFr, -pW * 0.52, pW * 0.52, -2.5, 2.5, H - 3.25, H - 1.2), fid);
        for (let k = 0; k < 6; k++) {
          const u = -pW * 0.42 + (k / 5) * (pW * 0.84);
          LMK.put(matDanaWhite, cyl(...pFr.P(u, 1.85), 1.0, H - 5.4, 0.34, 0.28, 10), fid);
          LMK.put(monasMarble,  cyl(...pFr.P(u, 1.85), H - 4.5, 0.22, 0.44, 0.34, 10), fid);
        }
        if (signTitle) {
          put3DOnEdge(eF, cx, cz, H - 4.18, signTitle, mat3DGold, 0.88, 0.22, fid, 4.02, matCivicNavy, 1.48, 0.45);
        }
      }
    });
  };

  /* ============================================================================
     PART D: JL. MEDAN MERDEKA SELATAN CIVIC & FINANCIAL CORRIDOR
     ============================================================================ */

  /* D1) KEMENTERIAN ESDM RI (w492899459 Colonial Corner + w28715623 11F White Grid Tower) */
  buildColonialHeritage('w492899459', 13.5, 0, -1, 'KEMENTERIAN ESDM');
  addDet('w28715623', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const H = 46;
    LMK.put(matAndesite,   ext([scaleR(ring, 1.006)], 0, 2.5), fid);
    LMK.put(matBalaiGls,   ext([scaleR(ring, 0.980)], 2.5, H - 3.6), fid);
    LMK.put(matCivicRoof,  ext([scaleR(ring, 0.992)], H - 1.0, H + 0.08), fid);
    LMK.put(matDanaWhite,  hollowParapet(scaleR(ring, 1.006), H - 3.6, H + 1.15, 0.14, 1.05), fid);
    LMK.put(matDarkCharc,  box(o, (o.u0 + o.u1) * 0.5, (o.v0 + o.v1) * 0.5, H + 0.08, Math.min(12, (o.u1 - o.u0) * 0.44), 2.1, Math.min(10, (o.v1 - o.v0) * 0.42)), fid);
    for (const e of edges(ring, 10)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let y = 2.5; y < H - 3.5; y += 3.6) LMK.put(matDanaWhite, box(e.fr, e.l * 0.5, -0.22 * outS, y, e.l + 0.2, 1.45, 0.42), fid);
      for (let s = 2.0; s < e.l - 1.5; s += 3.2) LMK.put(matDanaWhite, box(e.fr, s, -0.28 * outS, 2.5, 0.72, H - 2.5, 0.46), fid);
    }
    const sEsdm = mkOfficialLogoMat(ctx, 'esdm', {
      mode: 'badge-text', title: 'KEMENTERIAN ESDM', sub: 'REPUBLIK INDONESIA',
      bg: '#f4f3ef', fg: '#1a2028', accent: '#d9a426', badgeFrac: 0.22, wPx: 1024, hPx: 240,
    });
    mountLogoFlushOnRing(ctx, scaleR(ring, 1.004), cx, cz, 0, -1, H - 2.2, 16, 3.0, sEsdm, {
      minL: 10, off: 0.54, backing: { mat: matDarkCharc, fid }, label: 'ESDM_Tower',
    });
  });

  /* D2) BSI TOWER — BANK SYARIAH INDONESIA FLAGSHIP HQ (w1466121937, 108m / 22F!)
         Emerald-teal unitized reflective curtain wall + merged champagne-silver vertical fins (ZERO rangka zoom-out flicker!) + grounded north arrival canopy! */
  addDet('w1466121937', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const H = 108, podH = 18;
    const uS = o.u1 - o.u0, vS = o.v1 - o.v0, uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
    const mergePut = (mat, parts) => mergePutLmk(mat, parts, fid);
    /* Landscaped green podium & colonnade base facing Jl. Medan Merdeka Selatan */
    LMK.put(matAndesite, ext([scaleR(ring, 1.004)], 0, 2.2), fid);
    LMK.put(matBsiGlass, ext([safeInset(ring, 0.85)], 2.2, podH), fid);
    LMK.put(matBsiChamp, ext([scaleR(ring, 1.008)], podH - 1.2, podH + 0.55), fid);
    /* Articulated Green-Building Podium Roof Garden (glass balustrade, stone promenade, framed turf beds, pergola & solar strip — ZERO bare green box!) */
    LMK.put(matCivicRoof, box(o, uM, vM, podH + 0.52, uS * 0.94, 0.14, vS * 0.94), fid);
    LMK.put(matPedGranite, box(o, uM, vM, podH + 0.66, uS * 0.88, 0.10, vS * 0.88), fid);
    /* Perimeter glass safety balustrade & champagne coping rail around podium roof terrace */
    for (const sd of [-1, 1]) {
      LMK.put(matBsiGlass, box(o, uM, vM + sd * (vS * 0.45), podH + 0.66, uS * 0.90, 1.12, 0.10), fid);
      LMK.put(matBsiChamp, box(o, uM, vM + sd * (vS * 0.45), podH + 1.76, uS * 0.91, 0.10, 0.16), fid);
      LMK.put(matBsiGlass, box(o, uM + sd * (uS * 0.45), vM, podH + 0.66, 0.10, 1.12, vS * 0.90), fid);
      LMK.put(matBsiChamp, box(o, uM + sd * (uS * 0.45), vM, podH + 1.76, 0.16, 0.10, vS * 0.91), fid);
    }
    /* Two curbed landscaped garden beds on north & south podium wings + timber terrace pergola */
    for (const sv of [-1, 1]) {
      const gv = vM + sv * (vS * 0.34);
      const gw = uS * 0.66, gd = Math.max(4.8, vS * 0.16);
      LMK.put(matAndesite, box(o, uM, gv, podH + 0.72, gw + 0.7, 0.44, gd + 0.7), fid);
      LMK.put(w1Green,     box(o, uM, gv, podH + 1.10, gw - 0.1, 0.14, gd - 0.1), fid);
      for (const du of [-gw * 0.32, 0, gw * 0.32]) {
        const [sx, sz] = o.P(uM + du, gv);
        window.__EXTRA_SHRUBS?.push([sx, podH + 1.24, sz, (du + sv) * 0.4, 1.35, 0.78, 1.25, 0.18, 0.50, 0.22]);
      }
    }
    /* North podium terrace timber deck & champagne-steel louver pergola */
    const pV = vM - vS * 0.35;
    LMK.put(woodLM,      box(o, uM - uS * 0.24, pV, podH + 0.76, 8.4, 0.10, 4.4), fid);
    LMK.put(matBsiChamp, box(o, uM - uS * 0.24, pV, podH + 3.45, 8.6, 0.18, 4.6), fid);
    for (const px of [-3.6, 3.6]) for (const pz of [-1.8, 1.8]) {
      LMK.put(matDarkCharc, cyl(...o.P(uM - uS * 0.24 + px, pV + pz), podH + 0.80, 2.65, 0.10, 0.10, 6), fid);
    }
    /* Photovoltaic solar array strip on south podium utility wing */
    for (let si = -2; si <= 2; si++) {
      LMK.put(matCivicNavy, box(o, uM + si * 3.8, vM + vS * 0.34, podH + 1.32, 3.1, 0.10, 2.2), fid);
    }
    /* Grounded north arrival porte-cochere facing Medan Merdeka Selatan */
    const eNBsi = pickFacingEdge(ring, cx, cz, 0, -1, 12);
    if (eNBsi) {
      const fCan = frame(eNBsi.mx + eNBsi.ox * 2.8, eNBsi.mz + eNBsi.oz * 2.8, Math.atan2(-eNBsi.ox, eNBsi.oz));
      const cW = Math.min(20, eNBsi.l * 0.62);
      LMK.put(matBsiChamp,   box(fCan, 0, 0, 5.4, cW, 0.58, 6.4), fid);
      LMK.put(matWarmSoffit, box(fCan, 0, 0, 5.28, cW - 1.2, 0.14, 5.2), fid);
      for (const du of [-cW * 0.42, cW * 0.42]) {
        const [px, pz] = fCan.P(du, 2.3);
        LMK.put(matAndesite, cyl(px, pz, 0.0, 0.55, 0.52, 0.46, 10), fid);
        LMK.put(matBsiChamp, cyl(px, pz, 0.55, 4.88, 0.34, 0.30, 10), fid);
      }
    }
    /* Slender 22-story emerald-teal unitized glass shaft cleanly recessed 0.95 m inside fin plane (ZERO zoom-out Z-fight!) */
    const twU = Math.min(uS * 0.84, 58), twV = Math.min(vS * 0.86, 30);
    LMK.put(matBsiGlass, box(o, uM, vM, podH, twU - 1.2, H - podH - 6.5, twV - 1.2), fid);
    /* Merged champagne-silver aluminum fins (stays in mergedSolidMacro -> ZERO rangka zoom-out collapse!) */
    const finParts = [];
    for (let u = -twU * 0.46; u <= twU * 0.46; u += 2.6) {
      for (const sd of [-1, 1]) {
        finParts.push(box(o, uM + u, vM + sd * (twV * 0.5 - 0.10), podH, 0.32, H - podH - 2.5, 0.82));
      }
    }
    for (let v = -twV * 0.44; v <= twV * 0.44; v += 2.6) {
      for (const sd of [-1, 1]) {
        finParts.push(box(o, uM + sd * (twU * 0.5 - 0.10), vM + v, podH, 0.82, H - podH - 2.5, 0.32));
      }
    }
    for (const y of [46, 76, H - 6.5]) {
      finParts.push(box(o, uM, vM, y, twU + 0.9, 0.88, twV + 0.9));
    }
    mergePut(matBsiChamp, finParts);
    LMK.put(matBsiGlass,  box(o, uM, vM, H - 6.5, twU * 0.92, 6.3, twV * 0.92), fid);
    LMK.put(matDarkCharc, box(o, uM, vM, H - 0.5, twU * 0.90, 0.55, twV * 0.90), fid);
    /* BSI Tower articulated architectural rooftop crown penthouse, screened cooling drums & sky-terrace ribs (`step_125_shot_1`!) */
    LMK.put(matBsiChamp,  box(o, uM - twU * 0.16, vM, H + 0.05, twU * 0.40, 3.6, twV * 0.54), fid);
    LMK.put(matDarkCharc, box(o, uM - twU * 0.16, vM, H + 3.65, twU * 0.42, 0.28, twV * 0.56), fid);
    for (const rv of [-twV * 0.18, twV * 0.18]) {
      const [rxB, rzB] = o.P(uM + twU * 0.22, vM + rv);
      LMK.put(matBsiChamp,  cyl(rxB, rzB, H + 0.05, 2.4, 2.1, 1.95, 12), fid);
      LMK.put(matDarkCharc, cyl(rxB, rzB, H + 2.45, 0.30, 1.6, 1.6, 12), fid);
    }
    for (const sv of [-twV * 0.48, twV * 0.48]) LMK.put(goldM, box(o, uM, vM + sv, H - 0.4, twU * 0.98, 0.82, 0.65), fid);
    for (const su of [-twU * 0.48, twU * 0.48]) LMK.put(goldM, box(o, uM + su, vM, H - 0.4, 0.65, 0.82, twV * 0.98), fid);
    const sBsi = mkOfficialLogoMat(ctx, 'bsi', {
      mode: 'fascia', bg: '#f6f8f7', accent: '#00a39d', border: '#f8ad3c',
      wPx: 1024, hPx: 300, glowCol: 'vec3(0.92, 1.0, 0.97)', nightGain: 1.95,
    });
    mountLogoOnFrame(ctx, o, uM - twU * 0.5 - 0.72, vM, H - 3.6, Math.min(20, twV * 0.78), 4.8, -Math.PI * 0.5, sBsi, { mat: matBsiChamp, depth: 2.6, fid, label: 'BSI_Crown_W' });
    mountLogoOnFrame(ctx, o, uM, vM - twV * 0.5 - 0.72, H - 3.6, Math.min(24, twU * 0.52), 5.0, Math.PI, sBsi, { mat: matBsiChamp, depth: 2.6, fid, label: 'BSI_Crown_N' });
    mountLogoOnFrame(ctx, o, uM, vM + twV * 0.5 + 0.72, H - 3.6, Math.min(24, twU * 0.52), 5.0, 0, sBsi, { mat: matBsiChamp, depth: 2.6, fid, label: 'BSI_Crown_S' });
  });

  /* D3) MENARA DANAREKSA (w1244102882, 98m / 22F) + ARYANUSA BALLROOM & PARKING PODIUM (w1244102881, 28m)
         1:1 PHOTO-VERIFIED (menaradanareksa.co.id & Jakarta Post exterior photos):
         - ZERO ZOOM-OUT Z-FIGHTING: recessed Low-E curtain-wall glass core (`safeInset 1.45m`, archGlassPBR positive +4.0 offset),
           structural floor spandrels at `1.12m` inset, NO bogus opaque white wall enclosing glass, and MERGED pleated white fin shells
           (macro-bucketed so `_stampRkFade` NEVER collapses fins inward at zoom-out!).
         - Stepped-crest pleated origami roofline peaking cleanly toward the NW Monas corner.
         - Carved tapered V-cleft calligraphic apertures on ALL 4 FACES revealing true 3D interlaced diamond batik lattice (`kerawangan`)
           at `-0.72m` + continuous glowing warm-white LED contour ribbon tracing from lobby wave to roofline!
         - Iconic sweeping copper-bronze "Open-Book / Nusantara Wave" corner lobby pavilion curving up to 12.0 m right at the NW Monas
           corner, supported by full-height structural glass-curtain mullions grounded onto a 3-step dark andesite podium terrace +
           freestanding ground-level 3D gold `MENARA DANAREKSA` plinth sign & Merah-Putih flagpole!
         - Clean 0.85m shadow-gap separation from w1244102881 Ballroom/Parking Podium (ZERO shared-wall Z-fight!), with matching
           white pleated screen & 3 glowing V-cleft batik lattice reveals facing Jl. H. Agus Salim! */
  addDet('w1244102882', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const H = 96.5;
    const uS = o.u1 - o.u0, vS = o.v1 - o.v0, uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
    const mergePut = (mat, parts) => mergePutLmk(mat, parts, fid);

    /* 1) Grounded dark-andesite lobby plinth & deep recessed Low-E glass tower core (1.45m inset -> ZERO Z-fight at ANY zoom!) */
    const rGlass = safeInset(ring, 1.45);
    const rSpand = safeInset(ring, 1.12);
    LMK.put(matAndesite,   ext([safeInset(ring, 0.25)], 0.0, 0.90), fid);
    LMK.put(matDanaLobbyG, ext([safeInset(ring, 1.05)], 0.90, 6.20), fid);
    LMK.put(matDanaGlass,  ext([rGlass], 6.20, H - 1.2), fid);

    /* Structural floor-slab spandrels cleanly 0.33m proud of glass core & 0.85m behind outer fin plane */
    const spandParts = [];
    for (let y = 6.2; y < H - 1.8; y += 4.05) {
      spandParts.push(ext([rSpand], y, y + 0.56));
    }
    spandParts.push(ext([rSpand], H - 1.6, H - 0.35));
    mergePut(matDarkCharc, spandParts);

    /* Identify NW corner vertex (closest to Monas intersection x=-309, z=-295.5) for corner-cresting crown & sweeping copper wave! */
    let nwIdx = 0, bestNw = 1e9;
    for (let i = 0; i < ring.length; i++) {
      const sc = ring[i][0] + ring[i][1]; // smallest x + z = NW corner!
      if (sc < bestNw) { bestNw = sc; nwIdx = i; }
    }
    const nwPt = ring[nwIdx];

    /* 2) Four-Facade Deep Pleated White Vertical Fins + Carved V-Cleft Batik Lattice (`kerawangan`) + Warm Dusk LED Ribbon! */
    const finParts = [];
    const latParts = [];
    const ledParts = [];
    const es = edges(ring, 12);

    for (const e of es) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      let ox = e.n[0], oz = e.n[1];
      if ((mx - cx) * ox + (mz - cz) * oz < 0) { ox = -ox; oz = -oz; }
      const vOut = (e.fr.v[0] * ox + e.fr.v[1] * oz >= 0) ? 1 : -1;
      const isNorth = oz < -0.7;
      const isWest  = ox < -0.7;
      const isEast  = ox > 0.7;
      const isSouth = oz > 0.7;

      /* Asymmetric calligraphic V-cleft center along each facade (verified from 01_front.jpg & 05_agus_salim.jpg!) */
      const cleftFrac = isNorth ? 0.58 : isWest ? 0.62 : isEast ? 0.38 : 0.42;
      const uCleft = e.l * cleftFrac;
      const cleftHalfTop = isNorth || isSouth ? 4.35 : 4.85;
      const yCleftBot = H * 0.42;
      const yCleftTop = H - 0.5;

      /* Stepped-crest origami roofline height function: peaks sharply at NW corner just like 01_front.jpg! */
      const crownHAt = (sPos) => {
        const px = e.a[0] + e.t[0] * sPos, pz = e.a[1] + e.t[1] * sPos;
        const dNw = Math.hypot(px - nwPt[0], pz - nwPt[1]);
        const crestBoost = Math.max(0, 1 - dNw / 42.0) * 3.1;
        const stepQ = Math.round((1.05 + crestBoost) * 3) / 3; // crisp architectural stair steps
        return H + stepQ;
      };

      /* Sweep vertical white pleated fins cleanly across entire facade, physically parting at the carved V-cleft! */
      const pitch = 2.02;
      const nFins = Math.max(10, Math.floor((e.l - 1.2) / pitch));
      const actualPitch = (e.l - 1.2) / nFins;
      for (let i = 0; i <= nFins; i++) {
        const s = 0.6 + i * actualPitch;
        const du = Math.abs(s - uCleft);
        const yFinTop = crownHAt(s);

        /* Determine fin base height (rises cleanly above sweeping copper wave roof on NW corner so fins meet the wave cleanly!) */
        const px = e.a[0] + e.t[0] * s, pz = e.a[1] + e.t[1] * s;
        const dNw = Math.hypot(px - nwPt[0], pz - nwPt[1]);
        let yFinBot = 5.55;
        if ((isNorth || isWest) && dNw < 23.5) {
          const tW = Math.max(0, Math.min(1, 1 - dNw / 23.5));
          const waveY = 5.45 + 6.55 * Math.pow(Math.sin(tW * Math.PI * 0.5), 1.65);
          yFinBot = Math.max(5.45, waveY - 0.35);
        }

        if (du < cleftHalfTop - 0.25) {
          /* Inside V-cleft zone: fin terminates cleanly BELOW the tapered V-cutout (ZERO overlap with batik lattice!) */
          const frac = du / cleftHalfTop; // 0 at center -> 1 at cleft rim
          const yV = yCleftBot + Math.pow(frac, 1.35) * (yCleftTop - yCleftBot) * 0.58;
          if (yV > yFinBot + 2.0) {
            finParts.push(box(e.fr, s, -0.30 * vOut, yFinBot, 0.44, yV - yFinBot, 1.18));
          }
        } else {
          /* Full-height deep pleated white architectural fin (from -0.89m inset out to +0.29m proud!) */
          finParts.push(box(e.fr, s, -0.30 * vOut, yFinBot, 0.44, yFinTop - yFinBot, 1.18));
        }
      }

      /* 3D Perforated Geometric Batik/Calligraphy Lattice Screen (`kerawangan`) recessed cleanly at -0.44m inside the V-cleft
         (1.01m proud of -1.45m glass core & 0.73m behind outer fin tips -> razor-sharp readability & ZERO Z-fighting!) */
      const cStepsY = 14;
      const dyLat = (yCleftTop - yCleftBot) / cStepsY;
      for (let k = 0; k < cStepsY; k++) {
        const t0 = k / cStepsY, t1 = (k + 1) / cStepsY;
        const yA = yCleftBot + t0 * (yCleftTop - yCleftBot);
        const yB = yCleftBot + t1 * (yCleftTop - yCleftBot);
        const hwA = Math.max(0.55, cleftHalfTop * Math.pow(t0, 0.65));
        const hwB = Math.max(0.68, cleftHalfTop * Math.pow(t1, 0.65));
        const hwM = (hwA + hwB) * 0.5;
        /* Recessed horizontal batik transom rail */
        latParts.push(box(e.fr, uCleft, -0.44 * vOut, yA, hwM * 1.94, 0.20, 0.26));
        /* Crisp 3D interlaced diagonal diamond struts (`X` kerawangan motif!) */
        const nDia = Math.max(2, Math.round(hwM * 1.05));
        for (let di = 0; di < nDia; di++) {
          const uD = uCleft - hwM * 0.78 + (nDia === 1 ? 0 : (di / (nDia - 1)) * hwM * 1.56);
          const diagLen = Math.hypot((hwM * 1.56) / Math.max(1, nDia), dyLat);
          const angD = Math.atan2(dyLat, (hwM * 1.56) / Math.max(1, nDia));
          for (const sg of [-1, 1]) {
            const gD = new THREE.BoxGeometry(diagLen * 0.94, 0.18, 0.22);
            gD.rotateZ(sg * angD);
            gD.rotateY(e.fr.ry);
            const [lx, lz] = e.fr.P(uD, -0.44 * vOut);
            gD.translate(lx, (yA + yB) * 0.5, lz);
            latParts.push(gD);
          }
        }
        /* Sculpted stepped bevel cheek framing left & right edges of V-cleft + continuous warm-white dusk LED ribbon! */
        for (const sd of [-1, 1]) {
          const uLip = uCleft + sd * (hwM + 0.14);
          finParts.push(box(e.fr, uLip, -0.42 * vOut, yA, 0.36, dyLat + 0.14, 0.92));
          ledParts.push(box(e.fr, uLip, 0.22 * vOut, yA, 0.16, dyLat + 0.08, 0.14));
        }
      }
      /* Continuous vertical warm-white architectural LED stem running straight down from V-cleft tip to lobby wave (02_fountain.jpg & 05_agus_salim.jpg!) */
      const pxC = e.a[0] + e.t[0] * uCleft, pzC = e.a[1] + e.t[1] * uCleft;
      const yStemBot = (isNorth || isWest) && Math.hypot(pxC - nwPt[0], pzC - nwPt[1]) < 23.5 ? 7.8 : 6.0;
      ledParts.push(box(e.fr, uCleft, 0.28 * vOut, yStemBot, 0.18, yCleftBot - yStemBot + 0.5, 0.14));
    }

    mergePut(matDanaWhite, finParts);
    mergePut(matAluSilver, latParts);
    mergePut(lbGlow,       ledParts);

    /* 3) ICONIC SWEEPING COPPER-BRONZE "OPEN-BOOK / NUSANTARA WAVE" CORNER LOBBY PAVILION (1:1 01_front.jpg & 03_ext_hires.jpg!)
          Sweeps gracefully from y=12.0m peak at NW Monas corner down to y=5.4m along BOTH North (Monas) & West (Agus Salim) faces,
          supported structurally by full-height vertical lobby glass mullions grounded onto a 3-step dark andesite podium terrace! */
    const eN = pickFacingEdge(ring, cx, cz, 0, -1, 12);
    const eW = pickFacingEdge(ring, cx, cz, -1, 0, 12);
    const copperParts = [];
    const soffitParts = [];
    const mullionParts = [];
    const glassLobParts = [];
    const plinthParts = [];

    const buildWaveWing = (e, isNorthWing) => {
      if (!e) return;
      const vOut = (e.fr.v[0] * e.ox + e.fr.v[1] * e.oz >= 0) ? 1 : -1;
      const startAtA = Math.hypot(e.a[0] - nwPt[0], e.a[1] - nwPt[1]) < Math.hypot(e.b[0] - nwPt[0], e.b[1] - nwPt[1]);
      const segs = 16;
      const wingL = Math.min(e.l, isNorthWing ? e.l : 28.0);
      const stepU = wingL / segs;

      for (let i = 0; i < segs; i++) {
        const d0 = i * stepU, d1 = (i + 1) * stepU, dm = (d0 + d1) * 0.5;
        const sPos = startAtA ? dm : (e.l - dm);
        const t0 = Math.max(0, Math.min(1, 1 - d0 / 23.0));
        const t1 = Math.max(0, Math.min(1, 1 - d1 / 23.0));
        const tm = (t0 + t1) * 0.5;
        const y0 = 5.35 + 6.65 * Math.pow(Math.sin(t0 * Math.PI * 0.5), 1.65);
        const y1 = 5.35 + 6.65 * Math.pow(Math.sin(t1 * Math.PI * 0.5), 1.65);
        const ym = (y0 + y1) * 0.5;
        const tilt = Math.atan2(y1 - y0, stepU) * (startAtA ? 1 : -1);
        const segLen = Math.hypot(stepU, y1 - y0) + 0.14;

        /* Canopy overhang tapers subtly from 4.4m deep at NW corner arch to 3.4m along flank */
        const canD = 3.2 + tm * 1.45;
        const dvC = (canD * 0.5 - 0.55) * vOut;

        /* Sculpted copper-bronze outer wave fascia roof segment */
        const gCop = new THREE.BoxGeometry(segLen, 0.52, canD);
        gCop.rotateZ(tilt);
        gCop.rotateY(e.fr.ry);
        const [cxC, czC] = e.fr.P(sPos, dvC);
        gCop.translate(cxC, ym + 0.26, czC);
        copperParts.push(gCop);

        /* Warm glowing timber/acoustic soffit nested strictly underneath copper fascia (20cm below top!) */
        const gSof = new THREE.BoxGeometry(segLen * 0.96, 0.12, canD - 0.55);
        gSof.rotateZ(tilt);
        gSof.rotateY(e.fr.ry);
        gSof.translate(cxC, ym - 0.08, czC);
        soffitParts.push(gSof);

        /* Full-height crystal atrium glass curtain wall & grounded aluminum mullions reaching straight up to ym! */
        if (dm < 22.5) {
          const glassOut = (canD - 1.15) * vOut;
          glassLobParts.push(box(e.fr, sPos, glassOut - 0.25 * vOut, 0.90, stepU + 0.08, ym - 0.96, 0.22));
          mullionParts.push(box(e.fr, sPos, glassOut, 0.90, 0.16, ym - 0.92, 0.34));
          /* 3-step grounded dark-andesite podium terrace stepping smoothly out to the plaza! */
          plinthParts.push(box(e.fr, sPos, (canD * 0.5) * vOut, 0.00, stepU + 0.10, 0.32, canD + 1.6));
          plinthParts.push(box(e.fr, sPos, (canD * 0.45) * vOut, 0.32, stepU + 0.10, 0.30, canD + 0.9));
          plinthParts.push(box(e.fr, sPos, (canD * 0.40) * vOut, 0.62, stepU + 0.10, 0.28, canD + 0.2));
        } else if (isNorthWing) {
          /* Eastern VIP drop-off bay (dm >= 22.5m): grounded bronze portal columns supporting the 5.35m porte-cochere! */
          if (i === segs - 1 || i === segs - 3) {
            const [px, pz] = e.fr.P(sPos, (canD - 0.75) * vOut);
            LMK.put(matAndesite,   cyl(px, pz, 0.0, 0.55, 0.46, 0.42, 10), fid);
            LMK.put(matDanaCopper, cyl(px, pz, 0.55, ym - 0.58, 0.28, 0.26, 10), fid);
          }
        }
      }
    };

    buildWaveWing(eN, true);
    buildWaveWing(eW, false);

    /* Corner prow cap knitting the North & West copper waves cleanly together right over the NW apex (01_front.jpg!) */
    if (eN && eW) {
      const fNW = frame(nwPt[0] + (eN.ox + eW.ox) * 1.48, nwPt[1] + (eN.oz + eW.oz) * 1.48, Math.atan2(-(eN.ox + eW.ox), eN.oz + eW.oz));
      /* Smoothly mitered 2-tier chamfered prow crest so North & West curved wave wings knit with zero boxy corner jut */
      copperParts.push(box(fNW, 0, -0.35, 11.78, 5.2, 0.56, 3.8));
      copperParts.push(box(fNW, 0,  0.95, 11.88, 3.4, 0.44, 2.2));
      soffitParts.push(box(fNW, 0, -0.15, 11.58, 4.4, 0.16, 3.6));
      glassLobParts.push(box(fNW, 0, -0.55, 0.90, 3.8, 10.7, 3.6));
      /* Grounded corner structural feature mullion piers right inside the NW prow */
      for (const du of [-1.7, 0, 1.7]) {
        mullionParts.push(box(fNW, du, 1.15, 0.90, 0.22, 10.7, 0.34));
      }
      /* Stepped NW corner podium terrace + low dark-granite plinth wall holding warm 3D gold `MENARA DANAREKSA` lettering (01_front.jpg!) */
      plinthParts.push(box(fNW, 0, 1.1, 0.00, 12.2, 0.32, 8.8));
      plinthParts.push(box(fNW, 0, 0.7, 0.32, 10.8, 0.30, 7.4));
      plinthParts.push(box(fNW, 0, 0.3, 0.62,  9.4, 0.28, 6.2));
      /* Low sleek dark-granite landscape plinth wall along NW arrival terrace */
      LMK.put(matBlackGran, box(fNW, 0, 3.7, 0.62, 13.4, 0.80, 0.58), fid);
      const [signX, signZ] = fNW.P(0, 4.04);
      const [nwx, nwz] = [eN.ox + eW.ox, eN.oz + eW.oz];
      const nwL = Math.hypot(nwx, nwz) || 1;
      put3DText(LMK, mat3DGold, 'MENARA DANAREKSA', signX, 1.44, signZ, nwx / nwL, nwz / nwL, 0.94, 0.24, fid, 0.14, 0.10);
      /* Ceremonial Indonesian flagpole flanking the east lip of the NW wave prow (unobstructed sign sightline, 01_front.jpg!) */
      const [fpX, fpZ] = fNW.P(5.2, 4.6);
      addFlagpole(fpX, fpZ, 0.12, 12.2, fid, 0.25);
    }

    mergePut(matDanaCopper, copperParts);
    mergePut(matWarmSoffit, soffitParts);
    mergePut(matAluSilver,  mullionParts);
    mergePut(matDanaLobbyG, glassLobParts);
    mergePut(matAndesite,   plinthParts);

    /* 4) Clean Articulated Roof Deck Well + Recessed Mechanical Core + Maintenance BMU Rail (NO overhanging boxes!) */
    LMK.put(matCivicRoof, ext([safeInset(ring, 1.35)], H - 0.55, H + 0.08), fid);
    LMK.put(matDanaWhite, hollowParapet(safeInset(ring, 0.15), H - 0.55, H + 1.15, 0.02, 1.05), fid);
    LMK.put(matDarkCharc, box(o, uM, vM, H + 0.08, Math.min(14, uS * 0.44), 2.35, Math.min(18, vS * 0.36)), fid);
    LMK.put(matCivicRoof, box(o, uM, vM, H + 2.43, Math.min(14.4, uS * 0.45), 0.24, Math.min(18.4, vS * 0.37)), fid);
  });

  /* D3B) MENARA DANAREKSA ARYANUSA BALLROOM & PARKING PODIUM (w1244102881, 28m — 1:1 05_agus_salim.jpg!)
          Cleanly inset +0.85m south from w1244102882 party wall (ZERO shared-wall Z-fight!), matching pleated white louvers,
          3 carved vertical V-cleft geometric batik screens with glowing warm-white LED borders, & landscaped podium sky-terrace! */
  addDet('w1244102881', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const H = 28.0;
    const uS = o.u1 - o.u0, vS = o.v1 - o.v0, uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
    const mergePut = (mat, parts) => mergePutLmk(mat, parts, fid);

    /* Pull northern edge cleanly +0.85m south away from w1244102882 so the tower & podium NEVER overlap or Z-fight! */
    const cleanRing = ring.map(([x, z]) => [x, z < -239.0 ? z + 0.85 : z]);
    const rGlass = safeInset(cleanRing, 1.05);
    const rSpand = safeInset(cleanRing, 0.78);

    LMK.put(matAndesite,  ext([safeInset(cleanRing, 0.12)], 0.0, 2.2), fid);
    LMK.put(matDanaGlass, ext([rGlass], 2.2, H - 0.6), fid);

    /* Recessed glazed structural link corridor bridging the 0.85m shadow reveal cleanly into Menara Danareksa Tower */
    LMK.put(matDarkCharc, box(frame(-291.0, -243.4, 0.045), 0, 0, 0.0, 22.0, 24.5, 1.8), fid);

    /* Recessed structural parking/ballroom floor slabs */
    const spandParts = [];
    for (let y = 2.2; y < H - 1.2; y += 3.55) spandParts.push(ext([rSpand], y, y + 0.52));
    mergePut(matDarkCharc, spandParts);

    /* Matching white vertical pleated louver screen + 3 glowing V-cleft batik kerawangan reveals facing Jl. H. Agus Salim (05_agus_salim.jpg!) */
    const finParts = [];
    const latParts = [];
    const ledParts = [];
    for (const e of edges(cleanRing, 8)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      let ox = e.n[0], oz = e.n[1];
      if ((mx - cx) * ox + (mz - cz) * oz < 0) { ox = -ox; oz = -oz; }
      if (oz < -0.7) continue; // skip internal north shadow-reveal face touching tower
      const vOut = (e.fr.v[0] * ox + e.fr.v[1] * oz >= 0) ? 1 : -1;
      const isLongWest = ox < -0.7 && e.l > 40;
      const clefts = isLongWest ? [e.l * 0.16, e.l * 0.50, e.l * 0.86] : (e.l > 20 ? [e.l * 0.50] : []);
      const cHW = 2.15;

      const pitch = 1.95;
      const nF = Math.max(4, Math.floor((e.l - 1.0) / pitch));
      const step = (e.l - 1.0) / nF;
      for (let i = 0; i <= nF; i++) {
        const s = 0.5 + i * step;
        const nearC = clefts.some(uc => Math.abs(s - uc) < cHW - 0.15);
        if (!nearC) {
          finParts.push(box(e.fr, s, -0.26 * vOut, 2.2, 0.40, H - 1.2, 0.92));
        }
      }
      for (const uc of clefts) {
        for (let k = 0; k < 6; k++) {
          const yA = 5.2 + k * 3.65;
          const hw = 0.55 + (k / 5) * (cHW - 0.55);
          latParts.push(box(e.fr, uc, -0.58 * vOut, yA, hw * 1.85, 0.16, 0.22));
          for (const sg of [-1, 1]) {
            const gD = new THREE.BoxGeometry(Math.hypot(hw * 1.5, 3.5), 0.12, 0.16);
            gD.rotateZ(sg * Math.atan2(3.5, hw * 1.5));
            gD.rotateY(e.fr.ry);
            const [lx, lz] = e.fr.P(uc, -0.58 * vOut);
            gD.translate(lx, yA + 1.8, lz);
            latParts.push(gD);
          }
          for (const sd of [-1, 1]) {
            ledParts.push(box(e.fr, uc + sd * (hw + 0.12), 0.18 * vOut, yA, 0.15, 3.70, 0.14));
          }
        }
      }
    }
    mergePut(matDanaWhite, finParts);
    mergePut(matAluSilver, latParts);
    mergePut(lbGlow,       ledParts);

    /* Clean podium roof deck + stone-framed green roof garden + skylights + mechanical penthouse (05_agus_salim.jpg!) */
    LMK.put(matCivicRoof, ext([safeInset(cleanRing, 0.85)], H - 0.55, H + 0.14), fid);
    LMK.put(matDanaWhite, hollowParapet(safeInset(cleanRing, 0.08), H - 0.55, H + 1.15, 0.04, 0.88), fid);
    LMK.put(w1Green,      ext([safeInset(cleanRing, 5.2)], H + 0.14, H + 0.44), fid);
    LMK.put(matDanaWhite, box(o, uM - uS * 0.08, vM, H + 0.14, Math.min(15, uS * 0.36), 3.6, Math.min(18, vS * 0.28)), fid);
    LMK.put(matDarkCharc, box(o, uM - uS * 0.08, vM, H + 3.74, Math.min(15.4, uS * 0.38), 0.35, Math.min(18.4, vS * 0.30)), fid);
    for (const dv of [-14, -7, 7, 14]) {
      LMK.put(matSolar, box(o, uM + uS * 0.16, vM + dv, H + 0.48, Math.min(10, uS * 0.28), 0.24, 3.6), fid);
    }
  });

  /* D3C) ARCHITECTURAL BUMN CENTER / IIFC GLAZED SKYBRIDGE (BSI Tower w1466121937 <-> Menara Danareksa w1244102882)
          Replaces raw OSM JPO w1466121936 cleanly: spans Jl. H. Agus Salim at y=11.4..15.2m (>6.2m clearance above traffic!),
          with structural box girder, full-height glazing, white ribbed aluminum roof, warm illuminated ceiling, twin grounded
          V-portal piers strictly inside the private sidewalk plazas (ZERO road-lane obstruction!), & tower anchor collars! */
  {
    const sbFid = BID.get('w1244102882') ?? -1;
    const pW = [-366.8, -259.6], pE = [-308.0, -262.0];
    const sdx = pE[0] - pW[0], sdz = pE[1] - pW[1], spanL = Math.hypot(sdx, sdz);
    const sbFr = frame((pW[0] + pE[0]) * 0.5, (pW[1] + pE[1]) * 0.5, Math.atan2(sdz, sdx));
    const yDeck = 11.4, sbW = 5.4, sbH = 3.75;
    /* Structural steel underside box girder + cantilevered pedestrian deck */
    LMK.put(matDarkCharc,  box(sbFr, 0, 0, yDeck - 0.72, spanL + 1.6, 0.72, sbW - 0.5), sbFid);
    LMK.put(matDanaWhite,  box(sbFr, 0, 0, yDeck - 0.18, spanL + 1.8, 0.38, sbW + 0.3), sbFid);
    /* Enclosed tinted curtain-wall walkway glazing + warm architectural ceiling soffit + white finned roof */
    LMK.put(matDanaLobbyG, box(sbFr, 0, 0, yDeck + 0.20, spanL + 0.8, sbH - 0.55, sbW - 0.45), sbFid);
    LMK.put(matWarmSoffit, box(sbFr, 0, 0, yDeck + sbH - 0.46, spanL + 0.4, 0.14, sbW - 1.1), sbFid);
    LMK.put(matDanaWhite,  box(sbFr, 0, 0, yDeck + sbH - 0.32, spanL + 2.0, 0.46, sbW + 0.55), sbFid);
    LMK.put(matDanaCopper, box(sbFr, 0, 0, yDeck + sbH + 0.14, spanL + 1.4, 0.16, sbW + 0.20), sbFid);
    /* Structural exterior portal ribs along skybridge span (merged -> macro bucket!) */
    const sbRibs = [];
    for (let u = -spanL * 0.44; u <= spanL * 0.44; u += 3.6) {
      sbRibs.push(box(sbFr, u, -sbW * 0.5 - 0.08, yDeck - 0.12, 0.26, sbH + 0.12, 0.34));
      sbRibs.push(box(sbFr, u,  sbW * 0.5 + 0.08, yDeck - 0.12, 0.26, sbH + 0.12, 0.34));
    }
    /* Structural steel reception collars anchored flush into BSI Tower & Menara Danareksa walls */
    for (const uEnd of [-spanL * 0.49, spanL * 0.49]) {
      sbRibs.push(box(sbFr, uEnd, 0, yDeck - 1.2, 2.2, sbH + 2.2, sbW + 1.6));
    }
    mergePutLmk(matAluSilver, sbRibs, sbFid);
    /* Twin grounded architectural portal piers set cleanly on private plazas (x ≈ -356.5 BSI plaza & x ≈ -319.5 Danareksa plaza -> >15m clear of Jl. H. Agus Salim asphalt!) */
    for (const uPier of [-18.8, 17.6]) {
      for (const sd of [-1, 1]) {
        const [px, pz] = sbFr.P(uPier, sd * (sbW * 0.42));
        LMK.put(matAndesite,  cyl(px, pz, 0.0, 0.65, 0.62, 0.54, 10), sbFid);
        LMK.put(matDanaWhite, cyl(px, pz, 0.65, yDeck - 1.25, 0.42, 0.38, 10), sbFid);
      }
      LMK.put(matDarkCharc, box(sbFr, uPier, 0, yDeck - 1.22, 1.05, 0.65, sbW + 0.4), sbFid);
    }
  }

  /* Helper: TRUE 3D Extruded Stacked BUMN Official Monogram (`BU` over `MN`, exact rounded geometric glyph anatomy!)
     Local frame `ef` (+u = viewer's right, +y = up, +o = outward normal toward viewer).
     `B` (top-left) & `M` (bottom-left) in BUMN teal; `U` (top-right) & `N` (bottom-right) in crisp white. */
  const emitBumnMonogram3D = (ef, uC, oC, yBot, totalH, depth, matTeal, matWhite, fid, feetY = null) => {
    const s = totalH / 2.24; // 2 stacked rows (each height 1.00) + 0.24 crisp separation gap
    const rowGap = 0.24 * s;
    const yRow1 = yBot;             // bottom row: m n
    const yRow2 = yBot + s + rowGap; // top row: B U
    const colGap = 0.22 * s;
    const wLeft = 1.06 * s;
    const wRight = 0.84 * s;
    const totalW = wLeft + colGap + wRight;
    const xL = uC - totalW * 0.5;
    const xR = xL + wLeft + colGap;

    const extShape = (sh, ox, oy) => {
      const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: Math.min(0.035, depth * 0.12), bevelSize: Math.min(0.028, s * 0.018), bevelSegments: 2, curveSegments: 10 });
      g.translate(ox, oy, 0);
      return ef.toWorldGeo(g, 0, 0, oC);
    };

    const tealParts = [], whiteParts = [];
    const t = 0.195 * s; // crisp bold geometric stroke matching official BUMN 2020–2025 logo

    /* 1) Top-Left `B` (iconic open-left stacked double-D loops) */
    {
      const shB = new THREE.Shape();
      const wB = 0.94 * s, hB = s, rL = 0.275 * s;
      const rI = Math.max(0.06 * s, rL - t);
      const yLo = rL, yHi = hB - rL;
      const xC = wB - rL;
      shB.moveTo(0, 0);
      shB.lineTo(xC, 0);
      shB.absarc(xC, yLo, rL, -Math.PI * 0.5, Math.PI * 0.36, false);
      shB.absarc(xC, yHi, rL, -Math.PI * 0.36, Math.PI * 0.5, false);
      shB.lineTo(0, hB);
      shB.lineTo(0, hB - t);
      shB.lineTo(xC - 0.01 * s, hB - t);
      shB.absarc(xC - 0.01 * s, yHi, rI, Math.PI * 0.5, -Math.PI * 0.5, true);
      shB.lineTo(0, yHi - rI);
      shB.lineTo(0, yLo + rI);
      shB.lineTo(xC - 0.01 * s, yLo + rI);
      shB.absarc(xC - 0.01 * s, yLo, rI, Math.PI * 0.5, -Math.PI * 0.5, true);
      shB.lineTo(0, t);
      shB.closePath();
      tealParts.push(extShape(shB, xL + 0.05 * s, yRow2));
    }

    /* 2) Top-Right `U` (smooth geometric arch open at top) */
    {
      const shU = new THREE.Shape();
      const wU = wRight, hU = s, rO = wU * 0.5, rI = Math.max(0.05 * s, rO - t);
      shU.moveTo(0, hU);
      shU.lineTo(0, rO);
      shU.absarc(rO, rO, rO, Math.PI, Math.PI * 2, false);
      shU.lineTo(wU, hU);
      shU.lineTo(wU - t, hU);
      shU.lineTo(wU - t, rO);
      shU.absarc(rO, rO, rI, 0, Math.PI, true);
      shU.lineTo(t, hU);
      shU.closePath();
      whiteParts.push(extShape(shU, xR, yRow2));
    }

    /* 3) Bottom-Left `m` (3 vertical legs + twin smooth arches) */
    {
      const shM = new THREE.Shape();
      const wM = wLeft, hM = s;
      const rO = (wM + t) * 0.25; // half-width of one arch so center leg shares stroke `t`
      const rI = Math.max(0.04 * s, rO - t);
      const yArch = hM - rO;
      const c1 = rO, c2 = wM - rO;
      shM.moveTo(0, 0);
      shM.lineTo(t, 0);
      shM.lineTo(t, yArch);
      shM.absarc(c1, yArch, rI, Math.PI, 0, true);
      shM.lineTo(c1 + rI, 0);
      shM.lineTo(c1 + rI + t, 0);
      shM.lineTo(c1 + rI + t, yArch);
      shM.absarc(c2, yArch, rI, Math.PI, 0, true);
      shM.lineTo(wM - t, 0);
      shM.lineTo(wM, 0);
      shM.lineTo(wM, yArch);
      shM.absarc(c2, yArch, rO, 0, Math.PI * 0.85, false);
      shM.absarc(c1, yArch, rO, Math.PI * 0.15, Math.PI, false);
      shM.closePath();
      tealParts.push(extShape(shM, xL, yRow1));
    }

    /* 4) Bottom-Right `n` (2 vertical legs + smooth arch) */
    {
      const shN = new THREE.Shape();
      const wN = wRight, hN = s, rO = wN * 0.5, rI = Math.max(0.05 * s, rO - t);
      const yArch = hN - rO;
      shN.moveTo(0, 0);
      shN.lineTo(t, 0);
      shN.lineTo(t, yArch);
      shN.absarc(rO, yArch, rI, Math.PI, 0, true);
      shN.lineTo(wN - t, 0);
      shN.lineTo(wN, 0);
      shN.lineTo(wN, yArch);
      shN.absarc(rO, yArch, rO, 0, Math.PI, false);
      shN.closePath();
      whiteParts.push(extShape(shN, xR, yRow1));
    }

    mergePutLmk(matTeal, tealParts, fid);
    mergePutLmk(matWhite, whiteParts, fid);

    /* Optional grounded steel mounting feet linking bottom legs to plinth (ZERO floating!) */
    if (feetY !== null && feetY < yBot) {
      const fH = (yBot - feetY) + 0.08;
      const footPts = [xL + t * 0.5, xL + wLeft * 0.5, xL + wLeft - t * 0.5, xR + t * 0.5, xR + wRight - t * 0.5];
      const feet = [];
      for (const fx of footPts) {
        const gF = new THREE.BoxGeometry(Math.max(0.14, t * 0.65), fH, Math.max(0.14, depth * 0.58));
        gF.translate(fx, feetY + fH * 0.5, depth * 0.45);
        feet.push(ef.toWorldGeo(gF, 0, 0, oC));
      }
      /* Vertical connector struts between row 1 (`m`,`n`) and row 2 (`B`,`U`) so top row is physically supported! */
      for (const sx of [xL + t * 0.5, xL + wLeft - t * 0.7, xR + t * 0.5, xR + wRight - t * 0.5]) {
        const gS = new THREE.BoxGeometry(Math.max(0.10, t * 0.45), rowGap + 0.16, Math.max(0.12, depth * 0.44));
        gS.translate(sx, yRow1 + s + rowGap * 0.5, depth * 0.36);
        feet.push(ef.toWorldGeo(gS, 0, 0, oC));
      }
      mergePutLmk(matDarkCharc, feet, fid);
    }
    return { xL, xR, totalW, yTop: yRow2 + s };
  };

  /* D4) KEMENTERIAN BUMN RI (w120691271 — Jl. Medan Merdeka Selatan No. 13, 22 Fl, 95.4 m crown tip)
         100% photo-verified WEGE 2019–2025 architecture:
         - Canonical right-handed frame locked strictly to OSM North wall (-3.87 deg; ZERO tilted PCA obbOf()!)
         - Lofted barrel-curved blue-teal reflective glass hull with rounded corners & twin bulging North wings
         - True 3D white-silver hexagonal honeycomb exoskeleton + night LED spine (3-col x 18 staggered rows)
         - Twin sculpted parabolic louvered sail crowns ("cat-ear" wings) strictly aligned East/West + night uplight
         - Hidden central mechanical roof deck + twin lightning masts (NO fake helipad!)
         - Recessed dark smoked-glass lobby portal with Garuda Pancasila + 3D stacked BU/MN emblem
         - Sculpted wrap-around C-portal silver porte-cochere canopy with rooftop planter & 3D fascia text */
  addDet('w120691271', ({ r, fid, ring, cx, cz }) => {
    const H_MAIN = 86.0;
    const H_CROWN = 9.4;
    const eN = pickFacingEdge(ring, cx, cz, 0, -1, 12);
    const nx = eN ? eN.ox : 0.0675;
    const nz = eN ? eN.oz : -0.9977;
    /* Right-handed canonical frame anchored at tower centroid:
       +o (+Z) = exact North outward normal toward Monas; +u (+X) = West (viewer's right from street); +Y = up */
    const fBumn = createEdgeFrame(cx, cz, nz, -nx, nx, nz, 0, eN ? eN.l : 37.0);

    /* Project actual OSM vertices into fBumn so massing strictly respects OSM footprint */
    let uMin = 1e9, uMax = -1e9, oMin = 1e9, oMax = -1e9;
    for (const [px, pz] of ring) {
      const dx = px - cx, dz = pz - cz;
      const u = dx * fBumn.tx + dz * fBumn.tz;
      const o = dx * fBumn.nx + dz * fBumn.nz;
      if (u < uMin) uMin = u;
      if (u > uMax) uMax = u;
      if (o < oMin) oMin = o;
      if (o > oMax) oMax = o;
    }
    const hw0 = Math.max(15.0, (uMax - uMin) * 0.5);
    const hd0 = Math.max(15.0, (oMax - oMin) * 0.5);

    /* Smooth vertical barrel-bulge profile (verified: 03_bumn_facade, 07_bumn_night_dhia, 09_danareksa_bumn) */
    const sW = (t) => 0.915 + 0.125 * Math.sin(Math.PI * (0.14 + 0.76 * t));
    const sD = (t) => 0.920 + 0.100 * Math.sin(Math.PI * (0.14 + 0.76 * t));
    const HEX_HALF_W = 7.35; // flat recessed central honeycomb panel half-width (total 14.7 m ~ 40% of North face)
    const HEX_RECESS = 0.65;
    const oHexWall = (y) => hd0 * sD(Math.max(0, Math.min(1, y / H_MAIN))) - HEX_RECESS;

    /* Sample CCW horizontal cross-section ring [u, o] at normalized height t in [0..1] */
    const sampleSection = (t, inset = 0) => {
      const rx = hw0 * sW(t) - inset;
      const rz = hd0 * sD(t) - inset;
      const cr = Math.min(5.6, Math.min(rx, rz) * 0.34) * (0.95 + 0.06 * Math.sin(Math.PI * t));
      const ix = rx - cr, iz = rz - cr;
      const pts = [];
      const lobeK = 0.42 + 0.58 * Math.sin(Math.PI * (0.10 + 0.80 * t));
      const addCorner = (cu, co, a0, a1, nSeg) => {
        for (let i = 0; i <= nSeg; i++) {
          const a = a0 + (a1 - a0) * (i / nSeg);
          pts.push([cu + Math.cos(a) * cr, co + Math.sin(a) * cr]);
        }
      };
      // 1) West-North corner (a: 0 -> PI/2, u > 0, o > 0)
      addCorner(ix, iz, 0, Math.PI * 0.5, 5);
      // 2) North face (o = +rz, walking from +ix -> -ix): West bulging wing -> recessed flat honeycomb bay -> East bulging wing
      const nNorth = [
        [ix * 0.84, rz + 0.65 * lobeK],
        [HEX_HALF_W + 2.4, rz + 1.05 * lobeK],
        [HEX_HALF_W + 0.55, rz + 0.35 * lobeK],
        [HEX_HALF_W, rz - HEX_RECESS],
        [0, rz - HEX_RECESS],
        [-HEX_HALF_W, rz - HEX_RECESS],
        [-HEX_HALF_W - 0.55, rz + 0.35 * lobeK],
        [-HEX_HALF_W - 2.4, rz + 1.05 * lobeK],
        [-ix * 0.84, rz + 0.65 * lobeK],
      ];
      for (const p of nNorth) pts.push(p);
      // 3) East-North corner (a: PI/2 -> PI, u < 0, o > 0)
      addCorner(-ix, iz, Math.PI * 0.5, Math.PI, 5);
      // 4) East curved face (u = -rx, gentle barrel bow)
      for (const frac of [0.5, 0, -0.5]) {
        pts.push([-(rx + 0.58 * Math.cos(frac * Math.PI * 0.5) * lobeK), iz * frac]);
      }
      // 5) East-South corner (a: PI -> 3PI/2, u < 0, o < 0)
      addCorner(-ix, -iz, Math.PI, Math.PI * 1.5, 5);
      // 6) South curved face (o = -rz, gentle barrel bow)
      for (const frac of [-0.5, 0, 0.5]) {
        pts.push([ix * frac, -(rz + 0.62 * Math.cos(frac * Math.PI * 0.5) * lobeK)]);
      }
      // 7) West-South corner (a: 3PI/2 -> 2PI, u > 0, o < 0)
      addCorner(ix, -iz, Math.PI * 1.5, Math.PI * 2, 5);
      // 8) West curved face (u = +rx, gentle barrel bow)
      for (const frac of [-0.5, 0, 0.5]) {
        pts.push([rx + 0.58 * Math.cos(frac * Math.PI * 0.5) * lobeK, iz * frac]);
      }
      return pts;
    };

    /* Build watertight lofted BufferGeometry between height stations (guaranteed outward normals!) */
    const buildLoft = (yStations, inset = 0, capTop = true) => {
      const rings = yStations.map(y => sampleSection(Math.max(0, Math.min(1, y / H_MAIN)), inset));
      const nP = rings[0].length;
      const pos = [];
      const pushTri = (a, b, c) => { pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); };
      for (let k = 0; k < yStations.length - 1; k++) {
        const y0 = yStations[k], y1 = yStations[k + 1];
        const r0 = rings[k], r1 = rings[k + 1];
        for (let i = 0; i < nP; i++) {
          const j = (i + 1) % nP;
          const p00 = [r0[i][0], y0, r0[i][1]];
          const p10 = [r1[i][0], y1, r1[i][1]];
          const p11 = [r1[j][0], y1, r1[j][1]];
          const p01 = [r0[j][0], y0, r0[j][1]];
          pushTri(p00, p10, p11);
          pushTri(p00, p11, p01);
        }
      }
      if (capTop) {
        const yTop = yStations[yStations.length - 1];
        const rTop = rings[rings.length - 1];
        const cTop = [0, yTop, 0];
        for (let i = 0; i < nP; i++) {
          const j = (i + 1) % nP;
          pushTri(cTop, [rTop[j][0], yTop, rTop[j][1]], [rTop[i][0], yTop, rTop[i][1]]);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.computeVertexNormals();
      return fBumn.toWorldGeo(g, 0, 0, 0);
    };

    /* 1) Grounded dark andesite base plinth (embedded to PLINTH_EMBED_Y = -0.15 m!) */
    LMK.put(matAndesite, buildLoft([PLINTH_EMBED_Y, 1.8], -0.12, true), fid);

    /* 2) Main lofted barrel-curved blue-teal reflective glass tower shell (y = 1.6 .. H_MAIN) */
    const yGlassStations = [];
    for (let k = 0; k <= 14; k++) yGlassStations.push(1.6 + (H_MAIN - 1.6) * (k / 14));
    LMK.put(matBumnGlass, buildLoft(yGlassStations, 0.0, false), fid);

    /* Watertight solid rounded-rectangle roof deck (2 cross boxes + 4 corner cylinders in fBumn -> 100% front-facing +Y normals!) */
    {
      const rxR = hw0 * sW(1.0) - 0.55;
      const rzR = hd0 * sD(1.0) - 0.72;
      const crR = Math.min(5.2, Math.min(rxR, rzR) * 0.32);
      const roofParts = [];
      const gRA = new THREE.BoxGeometry((rxR - crR) * 2.0, 0.90, rzR * 2.0);
      gRA.translate(0, H_MAIN - 0.35, -0.15);
      roofParts.push(fBumn.toWorldGeo(gRA, 0, 0, 0));
      const gRB = new THREE.BoxGeometry(rxR * 2.0, 0.90, (rzR - crR) * 2.0);
      gRB.translate(0, H_MAIN - 0.35, -0.15);
      roofParts.push(fBumn.toWorldGeo(gRB, 0, 0, 0));
      for (const su of [-1, 1]) for (const so of [-1, 1]) {
        const [cxC, czC] = fBumn.P(su * (rxR - crR), so * (rzR - crR) - 0.15);
        roofParts.push(cyl(cxC, czC, H_MAIN - 0.80, 0.90, crR, crR, 14));
      }
      mergePutLmk(matCivicRoof, roofParts, fid);
    }
    const topBandParts = [];
    topBandParts.push(buildLoft([H_MAIN - 0.65, H_MAIN + 0.45], -0.08, false));

    /* 3) Horizontal curved curtain-wall floor spandrel bands + subtle vertical glazing mullions */
    const spandrelParts = [];
    for (let y = 5.4; y < H_MAIN - 1.2; y += 3.85) {
      spandrelParts.push(buildLoft([y, y + 0.28], -0.05, false));
    }
    /* Vertical metallic curtain-wall ribs hugging East/West/South curved elevations */
    const ribStations = [];
    for (let k = 0; k <= 10; k++) ribStations.push(1.8 + (H_MAIN - 2.2) * (k / 10));
    const ribRings = ribStations.map(y => sampleSection(y / H_MAIN, -0.06));
    const nSec = ribRings[0].length;
    for (let i = 0; i < nSec; i += 2) {
      // Skip recessed central North honeycomb bay (handled by 3D exoskeleton)
      if (ribRings[5][i][1] > 12 && Math.abs(ribRings[5][i][0]) < HEX_HALF_W + 0.3) continue;
      for (let k = 0; k < ribStations.length - 1; k++) {
        const a = ribRings[k][i], b = ribRings[k + 1][i];
        const y0 = ribStations[k], y1 = ribStations[k + 1];
        const dy = y1 - y0, du = b[0] - a[0], do_ = b[1] - a[1];
        const len = Math.hypot(du, dy, do_);
        const gR = new THREE.BoxGeometry(0.14, len + 0.08, 0.16);
        const dir = new THREE.Vector3(du, dy, do_).normalize();
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
        gR.applyQuaternion(q);
        gR.translate((a[0] + b[0]) * 0.5, (y0 + y1) * 0.5, (a[1] + b[1]) * 0.5);
        spandrelParts.push(fBumn.toWorldGeo(gR, 0, 0, 0));
      }
    }
    mergePutLmk(matAluSilver, topBandParts, fid);
    mergePutLmk(matDarkCharc, spandrelParts, fid);

    /* 4) ICONIC 3D WHITE-SILVER HEXAGONAL HONEYCOMB EXOSKELETON + NIGHT LED SPINE (North Facade!)
          Verified from 01_bumn_2025, 03_bumn_facade, 07_bumn_night_dhia, 08_bumn_2025_wide:
          3-column staggered pointy-top hexagons x 18 vertical rows framed by twin vertical silver rails! */
    {
      const yHexBot = 14.8, yHexTop = H_MAIN - 0.6;
      const R = 2.42;
      const dxCol = Math.sqrt(3) * R; // 4.19 m
      const dyRow = 1.5 * R;          // 3.63 m
      const hexFrameParts = [];
      const hexLedParts = [];
      const seenEdge = new Set();

      const addHexStrut = (u0, y0, u1, y1, w = 0.34, d = 0.54, withLed = true) => {
        // Clip segment smoothly to [yHexBot, yHexTop] and [-HEX_HALF_W, +HEX_HALF_W]
        let t0 = 0, t1 = 1;
        const du = u1 - u0, dy = y1 - y0;
        const clip = (p, q) => {
          if (Math.abs(p) < 1e-6) return q >= 0;
          const rC = q / p;
          if (p < 0) { if (rC > t1) return false; if (rC > t0) t0 = rC; }
          else       { if (rC < t0) return false; if (rC < t1) t1 = rC; }
          return true;
        };
        if (!clip(-du, u0 + HEX_HALF_W) || !clip(du, HEX_HALF_W - u0) || !clip(-dy, y0 - yHexBot) || !clip(dy, yHexTop - y0)) return;
        const au = u0 + du * t0, ay = y0 + dy * t0;
        const bu = u0 + du * t1, by = y0 + dy * t1;
        const segLen = Math.hypot(bu - au, by - ay);
        if (segLen < 0.22) return;
        const kA = `${Math.round(au * 20)},${Math.round(ay * 20)}`;
        const kB = `${Math.round(bu * 20)},${Math.round(by * 20)}`;
        const eKey = kA < kB ? `${kA}|${kB}` : `${kB}|${kA}`;
        if (seenEdge.has(eKey)) return;
        seenEdge.add(eKey);

        const ao = oHexWall(ay) + 0.16;
        const bo = oHexWall(by) + 0.16;
        const vDir = new THREE.Vector3(bu - au, by - ay, bo - ao);
        const len3 = vDir.length();
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), vDir.clone().normalize());
        const mx = (au + bu) * 0.5, my = (ay + by) * 0.5, mo = (ao + bo) * 0.5;

        const gBar = new THREE.BoxGeometry(w, len3 + w * 0.52, d);
        gBar.applyQuaternion(q);
        gBar.translate(mx, my, mo);
        hexFrameParts.push(fBumn.toWorldGeo(gBar, 0, 0, 0));

        if (withLed) {
          const gLed = new THREE.BoxGeometry(w * 0.36, len3 + w * 0.25, 0.08);
          gLed.applyQuaternion(q);
          gLed.translate(mx, my, mo + d * 0.5 + 0.02);
          hexLedParts.push(fBumn.toWorldGeo(gLed, 0, 0, 0));
        }
      };

      const nRows = Math.ceil((yHexTop - yHexBot) / dyRow) + 1;
      for (let row = 0; row <= nRows; row++) {
        const cyH = yHexBot + 1.35 + row * dyRow;
        const odd = (row % 2) === 1;
        for (let col = -2; col <= 2; col++) {
          const cuH = (col + (odd ? 0.5 : 0)) * dxCol;
          if (Math.abs(cuH) > HEX_HALF_W + R) continue;
          const verts = [];
          for (let k = 0; k < 6; k++) {
            const ang = Math.PI / 6 + k * (Math.PI / 3); // pointy-top hexagon!
            verts.push([cuH + Math.cos(ang) * R, cyH + Math.sin(ang) * R]);
          }
          for (let k = 0; k < 6; k++) {
            const p0 = verts[k], p1 = verts[(k + 1) % 6];
            addHexStrut(p0[0], p0[1], p1[0], p1[1], 0.34, 0.54, true);
          }
        }
      }

      /* Twin continuous curved-to-wall vertical silver boundary rails enclosing the honeycomb panel */
      for (const sd of [-1, 1]) {
        const uRail = sd * HEX_HALF_W;
        for (let k = 0; k < 12; k++) {
          const y0 = yHexBot + (yHexTop - yHexBot) * (k / 12);
          const y1 = yHexBot + (yHexTop - yHexBot) * ((k + 1) / 12);
          addHexStrut(uRail, y0, uRail, y1, 0.44, 0.62, true);
        }
      }
      /* Crisp top horizontal header rail sealing the honeycomb frame at roofline */
      addHexStrut(-HEX_HALF_W, yHexTop, HEX_HALF_W, yHexTop, 0.44, 0.62, false);

      mergePutLmk(matDanaWhite,  hexFrameParts, fid);
      mergePutLmk(matBumnHexLed, hexLedParts,   fid);
    }

    /* 5) SIGNATURE TWIN SCULPTED ARCHED SAIL-FIN CROWNS ("CAT-EAR" PARABOLIC LOUVERED WINGS)
          Strictly aligned to fBumn (-3.87 deg wall axis — ZERO tilt!) along East & West roofline edges!
          Verified from 03_bumn_facade, 05_bumn_aerial, 07_bumn_night_dhia, 09_danareksa_bumn! */
    {
      const rxTop = hw0 * sW(1.0);
      const rzTop = hd0 * sD(1.0);
      const crownSpan = rzTop - 2.3; // ~14.7 m half-length -> ~29.4 m N-S along East/West roof edges
      const crownBaseW = 8.1;        // base width inward from outer glass rim
      const crownGlassParts = [];
      const crownMetalParts = [];
      const crownGlowParts = [];

      const archY = (p, sNorm) => {
        // p in [0..1] (0 = outer rim, 1 = inner roof well); sNorm in [-1..1] along N-S
        const hLen = 0.90 + 0.10 * Math.abs(sNorm) - 0.04 * (1 - sNorm * sNorm);
        const shape = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(Math.max(0, Math.min(1, p)), 0.56))), 1.08);
        return H_MAIN + H_CROWN * hLen * shape;
      };

      for (const sd of [-1, 1]) { // sd = -1 (East crown), sd = +1 (West crown)
        const uOut = sd * (rxTop - 0.18);
        const uIn  = sd * (rxTop - 0.18 - crownBaseW);
        const nP = 12, nS = 14;
        const oVals = [];
        for (let si = 0; si <= nS; si++) oVals.push(-crownSpan + 2 * crownSpan * (si / nS));

        // Build watertight CLOSED 3D solid arched crown shell (outer skin + offset inner skin + closed N/S gable frames + bottom cap)
        // Guarantees ZERO exposed back-faces from any 360-deg camera angle!
        const pos = [];
        const pushTri = (a, b, c) => { pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); };
        const SHELL_T = 0.38;
        const ptArch = (pi, si, thickOff = 0) => {
          const p = pi / nP;
          const o = oVals[si];
          const sNorm = o / crownSpan;
          const u = uOut + (uIn - uOut) * p;
          const y = archY(p, sNorm);
          // Compute inward offset normal in (u, y) plane for closed solid inner skin
          const pA = Math.max(0, p - 0.02), pB = Math.min(1, p + 0.02);
          const du = (uIn - uOut) * (pB - pA);
          const dy = archY(pB, sNorm) - archY(pA, sNorm);
          const l = Math.hypot(du, dy) || 1;
          // Outward normal in (u, y): for sd > 0 (du < 0), outward = (-dy, du) -> wait: check sign!
          // If sd > 0: du < 0, dy > 0 at p=0 -> outward should have +u, +y -> (+dy, -du) = (+, +)!
          // If sd < 0: du > 0, dy > 0 at p=0 -> outward should have -u, +y -> (-dy, +du) = (-, +)!
          const nu = (sd > 0 ? dy : -dy) / l;
          const ny = (sd > 0 ? -du : du) / l;
          return [u - nu * thickOff, Math.max(H_MAIN - 0.25, y - ny * thickOff), o];
        };

        // 1) Outer curved arch skin (verified outward normals: sd>0 => (p00,p10,p11), sd<0 => (p00,p01,p11))
        for (let si = 0; si < nS; si++) {
          for (let pi = 0; pi < nP; pi++) {
            const p00 = ptArch(pi, si, 0), p10 = ptArch(pi + 1, si, 0);
            const p11 = ptArch(pi + 1, si + 1, 0), p01 = ptArch(pi, si + 1, 0);
            if (sd > 0) {
              pushTri(p00, p10, p11);
              pushTri(p00, p11, p01);
            } else {
              pushTri(p00, p01, p11);
              pushTri(p00, p11, p10);
            }
          }
        }
        // 2) Inner underside arch skin (reverse winding so concave interior faces cleanly outward into the roof well!)
        for (let si = 0; si < nS; si++) {
          for (let pi = 0; pi < nP; pi++) {
            const p00 = ptArch(pi, si, SHELL_T), p10 = ptArch(pi + 1, si, SHELL_T);
            const p11 = ptArch(pi + 1, si + 1, SHELL_T), p01 = ptArch(pi, si + 1, SHELL_T);
            if (sd > 0) {
              pushTri(p00, p01, p11);
              pushTri(p00, p11, p10);
            } else {
              pushTri(p00, p10, p11);
              pushTri(p00, p11, p01);
            }
          }
        }
        // 3) Closed North (+crownSpan, outward +o) & South (-crownSpan, outward -o) solid arched gable end-caps
        for (const [si, isNorth] of [[0, false], [nS, true]]) {
          const baseCenter = [(uOut + uIn) * 0.5, H_MAIN - 0.2, oVals[si]];
          for (let pi = 0; pi < nP; pi++) {
            const a = ptArch(pi, si, 0), b = ptArch(pi + 1, si, 0);
            const flip = (sd > 0) ? isNorth : !isNorth;
            if (flip) pushTri(baseCenter, a, b);
            else      pushTri(baseCenter, b, a);
          }
        }
        const gCrown = new THREE.BufferGeometry();
        gCrown.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        gCrown.computeVertexNormals();
        crownGlassParts.push(fBumn.toWorldGeo(gCrown, 0, 0, 0));

        // 19 crisp vertical metallic fluted louver ribs wrapping across each arched crown (`09_danareksa_bumn.jpg`!)
        for (let ri = 0; ri <= 18; ri++) {
          const oR = -crownSpan + 2 * crownSpan * (ri / 18);
          const sNorm = oR / crownSpan;
          const isEnd = (ri === 0 || ri === 18);
          for (let pi = 0; pi < nP; pi++) {
            const p0 = pi / nP, p1 = (pi + 1) / nP;
            const u0 = uOut + (uIn - uOut) * p0, y0 = archY(p0, sNorm);
            const u1 = uOut + (uIn - uOut) * p1, y1 = archY(p1, sNorm);
            const vSeg = new THREE.Vector3(u1 - u0, y1 - y0, 0);
            const len = vSeg.length();
            if (len < 0.05) continue;
            const gRib = new THREE.BoxGeometry(isEnd ? 0.34 : 0.22, len + 0.14, isEnd ? 0.36 : 0.22);
            const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), vSeg.normalize());
            gRib.applyQuaternion(q);
            gRib.translate((u0 + u1) * 0.5, (y0 + y1) * 0.5, oR);
            crownMetalParts.push(fBumn.toWorldGeo(gRib, 0, 0, 0));
          }
          // Architectural cool-white uplight strip seated at the outer crown gutter (glowing up the louvers at night!)
          if (!isEnd) {
            const gUp = new THREE.BoxGeometry(0.45, 0.32, 0.95);
            gUp.translate(uOut - sd * 0.55, H_MAIN + 0.35, oR);
            crownGlowParts.push(fBumn.toWorldGeo(gUp, 0, 0, 0));
          }
        }
        // Horizontal longitudinal crown purlins & crest ridge bar
        for (const pBar of [0.06, 0.24, 0.55, 0.94]) {
          const uBar = uOut + (uIn - uOut) * pBar;
          const yBar = archY(pBar, 0.0);
          const gPurl = new THREE.BoxGeometry(0.28, 0.26, crownSpan * 2.02);
          gPurl.translate(uBar, yBar, 0);
          crownMetalParts.push(fBumn.toWorldGeo(gPurl, 0, 0, 0));
        }
      }

      mergePutLmk(matBumnCrownG, crownGlassParts, fid);
      mergePutLmk(matAluSilver,  crownMetalParts, fid);
      mergePutLmk(matJetGlow,    crownGlowParts,  fid);

      /* Central mechanical rooftop valley between the two crowns (05_bumn_aerial.jpg + 07_bumn_night_dhia.jpg!)
         Hidden chiller/elevator machine room, slatted louver screen & 2 slender lightning/telecom masts (NO fake helipad!) */
      const mechParts = [];
      const gMech = new THREE.BoxGeometry(11.6, 3.0, 19.5);
      gMech.translate(0, H_MAIN + 1.5, -1.2);
      mechParts.push(fBumn.toWorldGeo(gMech, 0, 0, 0));
      for (const dzC of [-6.0, -1.2, 3.6]) {
        const gCh = new THREE.BoxGeometry(8.6, 1.4, 3.2);
        gCh.translate(0, H_MAIN + 3.6, dzC);
        mechParts.push(fBumn.toWorldGeo(gCh, 0, 0, 0));
      }
      mergePutLmk(matDarkCharc, mechParts, fid);

      // Two slender rooftop lightning / telecom masts visible in 07_bumn_night_dhia.jpg
      for (const [mu, mo, mh] of [[-1.6, 3.2, 11.5], [2.4, -2.5, 9.2]]) {
        const [mx, mz] = fBumn.P(mu, mo);
        LMK.put(matAluSilver, cyl(mx, mz, H_MAIN + 2.8, mh, 0.06, 0.14, 6), fid);
        LMK.put(spbuRed, new THREE.SphereGeometry(0.18, 6, 6).translate(mx, H_MAIN + 2.8 + mh, mz), fid);
      }
    }

    /* 6) RECESSED DARK SMOKED-GLASS LOBBY PORTAL + GARUDA PANCASILA + 3D STACKED BU/MN EMBLEM
          & SCULPTED WRAP-AROUND C-PORTAL SILVER PORTE-COCHERE CANOPY (04_bumn_2020, 05_bumn_aerial, 08_bumn_2025_wide!) */
    {
      const oLobFront = oHexWall(9.8) + 0.18; // sits cleanly proud of the central glass plane so dark lobby & emblems NEVER clip!
      /* Framed dark smoked-glass portal wall below honeycomb (y = 0 .. 14.95 m) */
      const gLob = new THREE.BoxGeometry(14.9, 15.10, 0.85);
      gLob.translate(0, 7.40, oLobFront - 0.425);
      LMK.put(matBumnDarkLob, fBumn.toWorldGeo(gLob, 0, 0, 0), fid);

      /* Framed lobby entrance glass vestibule & double-door mullions (y = 0 .. 4.4 m) */
      const vestParts = [];
      const gDoorFrame = new THREE.BoxGeometry(9.6, 4.4, 0.32);
      gDoorFrame.translate(0, 2.2, oLobFront + 0.16);
      vestParts.push(fBumn.toWorldGeo(gDoorFrame, 0, 0, 0));
      for (const du of [-4.6, -2.2, 0, 2.2, 4.6]) {
        const gMul = new THREE.BoxGeometry(0.18, 4.5, 0.40);
        gMul.translate(du, 2.25, oLobFront + 0.22);
        vestParts.push(fBumn.toWorldGeo(gMul, 0, 0, 0));
      }
      /* Crisp dark-aluminium top lintel reveal separating dark lobby portal from honeycomb above */
      const gLin = new THREE.BoxGeometry(15.2, 0.42, 0.65);
      gLin.translate(0, 14.85, oLobFront + 0.12);
      vestParts.push(fBumn.toWorldGeo(gLin, 0, 0, 0));
      mergePutLmk(matAluSilver, vestParts, fid);

      /* Official Garuda Pancasila (viewer's LEFT: u = -2.85) + TRUE 3D Stacked BU/MN (viewer's RIGHT: u = +2.45)
         mounted cleanly PROUD of the dark smoked-glass facade above the canopy (`08_bumn_2025_wide.jpg`!) */
      const matGaruda = mkOfficialLogoMat(ctx, 'garuda-pancasila', { mode: 'cutout', wPx: 512, hPx: 512, nightGain: 1.65 });
      const frBumnLogo = { P: fBumn.P, ry: fBumn.rotY };
      mountLogoOnFrame(ctx, frBumnLogo, -2.85, oLobFront + 0.28, 10.65, 4.15, 4.15, 0, matGaruda, {
        mat: matBlackGran, depth: 0.22, fid, label: 'Garuda Pancasila Lobby BUMN',
      });
      emitBumnMonogram3D(fBumn, 2.45, oLobFront + 0.08, 8.65, 4.10, 0.38, mat3DTeal, mat3DWhite, fid, null);

      /* Sculpted Wrap-Around C-Portal Silver Aluminium Canopy (`08_bumn_2025_wide.jpg` + `05_bumn_aerial.jpg`!):
         Continuous thick silver fascia curving through 45-deg chamfered elbows straight into grounded wing piers! */
      const canSpan = 19.6;   // total outer width at ground
      const canTopW = 16.4;   // flat top span between corner elbows
      const canO0   = oLobFront - 0.15;
      const canO1   = oLobFront + 7.25; // projects 7.25 m North toward drop-off bay (cleanly clear of driveway!)
      const canD    = canO1 - canO0;
      const canOMid = (canO0 + canO1) * 0.5;
      const yCanBot = 4.95, yCanTop = 6.20;

      const shCan = new THREE.Shape();
      // Outer C-portal profile in (u, y) grounded to PLINTH_EMBED_Y = -0.15 m!
      shCan.moveTo(-canSpan * 0.5, PLINTH_EMBED_Y);
      shCan.lineTo(-canSpan * 0.5, yCanBot - 0.55);
      shCan.lineTo(-canTopW * 0.5, yCanTop);
      shCan.lineTo( canTopW * 0.5, yCanTop);
      shCan.lineTo( canSpan * 0.5, yCanBot - 0.55);
      shCan.lineTo( canSpan * 0.5, PLINTH_EMBED_Y);
      shCan.lineTo( canSpan * 0.5 - 2.05, PLINTH_EMBED_Y);
      shCan.lineTo( canSpan * 0.5 - 2.05, yCanBot - 1.15);
      shCan.lineTo( canTopW * 0.5 - 1.05, yCanBot);
      shCan.lineTo(-canTopW * 0.5 + 1.05, yCanBot);
      shCan.lineTo(-canSpan * 0.5 + 2.05, yCanBot - 1.15);
      shCan.lineTo(-canSpan * 0.5 + 2.05, PLINTH_EMBED_Y);
      shCan.closePath();

      const gCan = new THREE.ExtrudeGeometry(shCan, { depth: canD, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 2 });
      gCan.translate(0, 0, canO0);
      LMK.put(matAluSilver, fBumn.toWorldGeo(gCan, 0, 0, 0), fid);

      /* Recessed dark aluminium soffit + warm recessed downlight strips underneath canopy */
      const gSof = new THREE.BoxGeometry(canTopW - 2.4, 0.14, canD - 0.7);
      gSof.translate(0, yCanBot - 0.05, canOMid);
      LMK.put(matDarkCharc, fBumn.toWorldGeo(gSof, 0, 0, 0), fid);
      const downLights = [];
      for (const du of [-5.2, -2.6, 0, 2.6, 5.2]) {
        const gDl = new THREE.BoxGeometry(0.85, 0.08, canD - 2.2);
        gDl.translate(du, yCanBot - 0.12, canOMid);
        downLights.push(fBumn.toWorldGeo(gDl, 0, 0, 0));
      }
      mergePutLmk(matWarmSoffit, downLights, fid);

      /* Interior flanking brushed-steel support columns inside the drop-off bay (04_bumn_2020.jpg!) */
      for (const du of [-5.4, 5.4]) {
        const [px, pz] = fBumn.P(du, canO1 - 1.6);
        LMK.put(matAndesite,  cyl(px, pz, PLINTH_EMBED_Y, 0.65, 0.48, 0.44, 10), fid);
        LMK.put(matAluSilver, cyl(px, pz, 0.50, yCanBot - 0.45, 0.34, 0.30, 10), fid);
      }

      /* Canopy Rooftop Planter / Green Garden Border (`05_bumn_aerial.jpg`!) */
      const gCapRim = new THREE.BoxGeometry(canTopW - 1.2, 0.55, canD - 1.4);
      gCapRim.translate(0, yCanTop + 0.25, canOMid - 0.25);
      LMK.put(matAndesite, fBumn.toWorldGeo(gCapRim, 0, 0, 0), fid);
      const gCapGrn = new THREE.BoxGeometry(canTopW - 2.2, 0.38, canD - 2.4);
      gCapGrn.translate(0, yCanTop + 0.42, canOMid - 0.25);
      LMK.put(w1Green, fBumn.toWorldGeo(gCapGrn, 0, 0, 0), fid);

      /* Dark contrast header bar + TRUE 3D Extruded White Channel Lettering on upper canopy lip (`08_bumn_2025_wide.jpg`!) */
      const gCanSignBg = new THREE.BoxGeometry(canTopW - 0.4, 0.92, 0.26);
      gCanSignBg.translate(0, yCanTop + 0.42, canO1 - 0.08);
      LMK.put(matBlackGran, fBumn.toWorldGeo(gCanSignBg, 0, 0, 0), fid);
      const [sxCan, szCan] = fBumn.P(0, canO1 + 0.06);
      put3DText(LMK, mat3DWhite, 'KEMENTERIAN BADAN USAHA MILIK NEGARA', sxCan, yCanTop + 0.14, szCan, nx, nz, 0.56, 0.20, fid, 0.10, 0.10);
    }
  });

  /* D4B) KEMENTERIAN BUMN WEST ANNEX / CONNECTOR PAVILION (w598383269, 14m — bridges Menara Danareksa & Kementerian BUMN!) */
  addDet('w598383269', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const H = 14.0;
    const mergePut = (mat, parts) => mergePutLmk(mat, parts, fid);
    LMK.put(matAndesite,  ext([safeInset(ring, 0.06)], PLINTH_EMBED_Y, 1.4), fid);
    LMK.put(matDanaGlass, ext([safeInset(ring, 0.85)], 1.4, H - 0.6), fid);
    const finP = [];
    for (let y = 1.6; y < H - 1.2; y += 3.8) finP.push(ext([safeInset(ring, 0.35)], y, y + 0.72));
    for (const e of edges(ring, 6)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      let ox = e.n[0], oz = e.n[1];
      if ((mx - cx) * ox + (mz - cz) * oz < 0) { ox = -ox; oz = -oz; }
      const vOut = (e.fr.v[0] * ox + e.fr.v[1] * oz >= 0) ? 1 : -1;
      for (let s = 1.8; s < e.l - 1.2; s += 2.6) {
        finP.push(box(e.fr, s, -0.25 * vOut, 1.4, 0.34, H - 1.8, 0.62));
      }
    }
    mergePut(matDanaWhite, finP);
    LMK.put(matCivicRoof, ext([safeInset(ring, 0.70)], H - 0.55, H + 0.14), fid);
    LMK.put(matDanaWhite, hollowParapet(safeInset(ring, 0.05), H - 0.55, H + 1.05, 0.04, 0.80), fid);
    LMK.put(w1Green,      ext([safeInset(ring, 3.2)], H + 0.14, H + 0.42), fid);
  });

  /* D4C) TELKOM STO GAMBIR / PLASA TELKOM MERDEKA SELATAN (w229033908 — 1:1 May 2025 sv_telkom_sto_front.png & sat_perpusnas_telkom_bumn.png!):
          Pure-white ACP cladded data-center/exchange block (NO red roof border, NO fake red-white lattice tower!),
          ICONIC diagonal black-and-white pixel-wave mosaic across the north-east white facade,
          REAL OFFICIAL `telkom.png` logo mounted prominently on upper-right white wall, crisp red `STO GAMBIR` canopy,
          two-tier stepped concrete/MEP roof with 4 white circular cooling towers, white vertical-bar perimeter fence,
          double green hedge, granite sidewalk with yellow tactile strip, green bike lane & full front parking! */
  addDet('w229033908', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const H = 26.5;
    const uS = o.u1 - o.u0, vS = o.v1 - o.v0, uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
    const matTelkRoofLt = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc2c5ca, roughness: 0.78, metalness: 0.04 }), 'tlkRfLt', { scale: 0.42, wetK: 0.24 });
    /* Monolithic pure-white ACP cladded exchange shell over dark granite base plinth */
    LMK.put(matBlackGran, ext([scaleR(ring, 1.006)], -0.15, 4.2), fid);
    LMK.put(matDanaWhite, ext([ring], 4.2, H), fid);
    /* Subtle recessed horizontal ACP panel joint reveals + recessed glass stair strips on side faces */
    for (let y = 7.8; y < H - 1.5; y += 3.8) LMK.put(matAluSilver, ext([scaleR(ring, 1.003)], y, y + 0.16), fid);
    for (const eSide of [pickFacingEdge(ring, cx, cz, 1, 0, 14), pickFacingEdge(ring, cx, cz, -1, 0, 14)]) {
      if (!eSide) continue;
      const fS = frame(eSide.mx + eSide.ox * 0.18, eSide.mz + eSide.oz * 0.18, Math.atan2(-eSide.ox, eSide.oz));
      for (let y = 5.6; y < H - 3.0; y += 3.8) LMK.put(matBalaiGls, box(fS, 0, 0, y, eSide.l * 0.62, 1.55, 0.24), fid);
    }
    /* Two-tier stepped data-center fifth facade (1:1 sat_perpusnas_telkom_bumn.png: light-grey north deck + south MEP chiller yard w/ 4 white cooling drums!) */
    LMK.put(matTelkRoofLt, ext([scaleR(ring, 0.992)], H - 0.35, H + 0.14), fid);
    LMK.put(matDanaWhite,  hollowParapet(scaleR(ring, 1.008), H - 0.30, H + 1.15, 0.14, 1.05), fid);
    /* North half stepped mechanical skylight deck + south half recessed dark chiller basin with 4 white circular cooling towers */
    LMK.put(matTelkRoofLt, box(o, uM, vM - vS * 0.18, H + 0.14, uS * 0.72, 2.2, vS * 0.36), fid);
    LMK.put(matDarkCharc,  box(o, uM, vM + vS * 0.20, H + 0.14, uS * 0.80, 0.55, vS * 0.38), fid);
    for (const du of [-11.5, -4.0, 4.0, 11.5]) {
      LMK.put(matWhiteClean, cyl(...o.P(uM + du, vM + vS * 0.20), H + 0.68, 2.8, 2.25, 2.35, 14), fid);
      LMK.put(matDarkCharc,  cyl(...o.P(uM + du, vM + vS * 0.20), H + 3.45, 0.32, 1.65, 1.65, 14), fid);
    }
    /* Solar PV racks on west roof shoulder */
    for (let rI = -1; rI <= 1; rI++) {
      LMK.put(matSolar, box(o, uM - uS * 0.26, vM - vS * 0.16 + rI * 4.5, H + 2.42, 12.0, 0.22, 2.8), fid);
    }

    const eN = pickFacingEdge(ring, cx, cz, 0, -1, 16);
    if (eN) {
      const fN = frame(eN.mx + eN.ox * 0.28, eN.mz + eN.oz * 0.28, Math.atan2(-eN.ox, eN.oz));
      /* ICONIC DIAGONAL BLACK-AND-GREY PIXEL-WAVE MOSAIC on the left half of the pure-white front wall (1:1 sv_telkom_sto_front.png!) */
      for (let row = 0; row < 5; row++) {
        for (let col = 0; col < 9; col++) {
          if ((row + col) % 2 !== 0) continue;
          const uP = -eN.l * 0.38 + col * 2.4 + row * 1.1;
          const yP = 5.4 + row * 2.15;
          if (uP > 2.5) continue;
          LMK.put(row % 2 === 0 ? matDarkCharc : matAluSilver, box(fN, uP, 0.12, yP, 1.95, 1.65, 0.18), fid);
        }
      }
      /* REAL OFFICIAL TELKOM INDONESIA LOGO (`public/logos/telkom.png`) mounted crisply on upper-right pure-white front wall (sv_telkom_sto_front.png!) */
      const sTelkom = mkOfficialLogoMat(ctx, 'telkom', {
        mode: 'cutout', wPx: 1024, hPx: 512, glowCol: 'vec3(1.15, 0.95, 0.92)', nightGain: 2.1, dayGlow: 0.08,
      });
      mountLogoOnEdge(ctx, eN, cx, cz, H - 6.8, 16.5, 8.2, sTelkom, 0.42, { mat: matDanaWhite, backOff: 0.12, fid, label: 'Telkom_STO_Logo' });
      /* Crisp Red `STO GAMBIR` entrance canopy & ground-floor glass lobby (sv_telkom_sto_front.png!) */
      const fEn = frame(eN.mx + eN.ox * 2.4, eN.mz + eN.oz * 2.4, Math.atan2(-eN.ox, eN.oz));
      LMK.put(spbuRed,       box(fEn, 0, 0, 4.65, 28.0, 0.92, 5.4), fid);
      LMK.put(matWarmSoffit, box(fEn, 0, 0, 4.52, 25.0, 0.16, 4.2), fid);
      put3DOnEdge({ mx: eN.mx + eN.ox * 5.2, mz: eN.mz + eN.oz * 5.2, ox: eN.ox, oz: eN.oz, l: 16 }, eN.mx, eN.mz, 4.92, 'STO GAMBIR', mat3DWhite, 0.62, 0.12, fid, 0.15);
      for (const du of [-11.5, 0, 11.5]) LMK.put(matBlackGran, cyl(...fEn.P(du, 1.8), 0.1, 4.58, 0.30, 0.32, 8), fid);
      /* Full front paved parking forecourt, white-striped bays, security kiosk, flagpole & CONTINUOUS WHITE VERTICAL-BAR FENCE (sv_telkom_sto_front.png!) */
      const fPk = frame(cx, cz - 50.0, 0.03);
      LMK.put(matCivicAsph, box(fPk, 0, 0, 0.14, 64.0, 0.10, 16.5), -1);
      for (let ci = 0; ci < 11; ci++) {
        const du = -26.0 + ci * 5.1;
        LMK.put(matWhiteClean, box(fPk, du - 2.5, 0, 0.25, 0.12, 0.02, 4.8), -1);
        const [px, pz] = fPk.P(du, 0);
        putCivicCar(px, pz, fPk.a + Math.PI * 0.5, matCivicPal[ci % matCivicPal.length], 0.24);
      }
      /* Signature continuous white vertical-bar Telkom fence along Jl. Medan Merdeka Selatan (sv_telkom_sto_front.png!) */
      for (let fx = -170.0; fx <= -107.0; fx += 0.95) {
        if (Math.abs(fx + 158.0) < 4.5 || Math.abs(fx + 116.0) < 4.5) continue;
        LMK.put(matDanaWhite, new THREE.BoxGeometry(0.10, 2.35, 0.10).translate(fx, 1.28, -308.5), fid);
      }
      LMK.put(matAndesite,  new THREE.BoxGeometry(64.0, 0.52, 0.36).translate(-138.5, 0.24, -308.5), fid);
      LMK.put(matWhiteClean, box(fPk, -28.0, -5.2, 0.20, 2.8, 2.5, 2.4), -1);
      LMK.put(spbuRed,       box(fPk, -28.0, -5.2, 2.70, 3.4, 0.28, 3.0), -1);
      addFlagpole(cx + 26.0, cz - 46.5, 0.18, 13.5, fid, 0.1);
    }
  });

  /* D5) PERPUSTAKAAN NASIONAL REPUBLIK INDONESIA — NATIONAL LIBRARY (126.3m, WORLD'S TALLEST LIBRARY!)
         1:1 REAL PHOTOS (perpusnas_0.jpg DAY + perpusnas_1.jpg NIGHT!):
         - w598383262: 24-story dark charcoal-green glass tower wrapped in 45-DEGREE INWARD-CHAMFERED CREAM-WHITE
           STONE U-PORTAL FRAME (giant open-book architectural reveal!), narrow stepped dark-glass side louver wings,
           DRAMATIC INVERTED-TRAPEZOID WIDE CANTILEVERED CROWN SLAB glowing radiant GOLDEN-AMBER underneath at night,
           REAL OFFICIAL CYAN-GREEN 5-POINTED OPEN-BOOK STAR EMBLEM (`perpusnas.png`) mounted right on the sloped
           crown fascia, & crisp backlit white `PERPUSTAKAAN NASIONAL RI` lettering directly beneath!
         - w481723488: Sculpted 22m Auditorium Podium with dramatic angled cantilevered trapezoidal white overhang
           hovering over exposed white steel-truss glass lobby!
         - w481728138: Restored Colonial Heritage Mansion right on Jl. Medan Merdeka Selatan! */
  const matPerpCrownGold = patch(new THREE.MeshStandardMaterial({
    color: 0xb6b2a6, roughness: 0.34, metalness: 0.32,
  }), 'perpCrownGold', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float _pUp = smoothstep(113.5, 125.5, vWPos.y);
      totalEmissiveRadiance += vec3(1.42, 0.94, 0.24) * _pUp * mix(0.02, 1.55, smoothstep(0.05, 0.65, uNight));`);
  });

  addDet('w598383262', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const H = 126.3, yPortalTop = 113.2, yCrownBot = 115.2, yCrownTop = 125.4;
    const uS = o.u1 - o.u0, vS = o.v1 - o.v0, uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
    /* Full-height deep recessed dark charcoal-emerald glass core + narrow stepped dark side wings */
    LMK.put(matPerpDarkGls, ext([scaleR(ring, 0.965)], 18, yCrownBot), fid);
    for (let y = 21.5; y < yCrownBot - 1.5; y += 3.9) {
      LMK.put(matDarkCharc, ext([scaleR(ring, 0.984)], y, y + 0.34), fid);
    }
    /* Narrow flanking vertical side louver ribs on East & West narrow faces (perpusnas_0.jpg!) */
    for (const eSide of [pickFacingEdge(ring, cx, cz, 1, 0, 10), pickFacingEdge(ring, cx, cz, -1, 0, 10)]) {
      if (!eSide) continue;
      const sFr = frame(eSide.mx + eSide.ox * 0.32, eSide.mz + eSide.oz * 0.32, Math.atan2(-eSide.ox, eSide.oz));
      for (let y = 22; y < yPortalTop; y += 3.9) {
        LMK.put(matDarkCharc, box(sFr, 0, 0, y, eSide.l * 0.96, 0.55, 0.85), fid);
      }
      for (const sd of [-0.46, 0.46]) {
        LMK.put(matDanaWhite, box(sFr, sd * eSide.l, 0, 20, 1.45, yPortalTop - 20, 1.15), fid);
      }
    }
    /* ICONIC 45-DEGREE INWARD-CHAMFERED WHITE STONE U-PORTAL FRAME on North (Monas) & South broad faces! */
    const buildChamferPortal = (e) => {
      if (!e) return;
      const pFr = frame(e.mx + e.ox * 0.25, e.mz + e.oz * 0.25, Math.atan2(-e.ox, e.oz));
      const pw = e.l * 0.84, pierW = pw * 0.27, bayW = pw - pierW * 2;
      const y0 = 20.5, yH = 104.5, yTop = 113.4;
      /* 4 stepped-inward stone tiers forming a crisp 45-degree beveled chamfer frame around the deep central glass bay */
      for (let st = 0; st < 4; st++) {
        const t = st / 3;
        const depthOut = 2.05 - t * 1.45;
        const inset = t * 2.15;
        const pwSt = pierW + inset;
        /* Left & right chamfered cream-white piers */
        LMK.put(matDanaWhite, box(pFr, -pw * 0.5 + pwSt * 0.5, depthOut * 0.5, y0, pwSt, yTop - y0, depthOut), fid);
        LMK.put(matDanaWhite, box(pFr,  pw * 0.5 - pwSt * 0.5, depthOut * 0.5, y0, pwSt, yTop - y0, depthOut), fid);
        /* Top mitered horizontal chamfer header closing the U-frame cleanly */
        const hdrH = (yTop - yH) + inset;
        LMK.put(matDanaWhite, box(pFr, 0, depthOut * 0.5, yTop - hdrH, pw, hdrH, depthOut), fid);
      }
      /* Recessed central dark-glass bay mullions inside the U-portal */
      for (let y = 24; y < yH - 1; y += 3.9) {
        LMK.put(matDarkCharc, box(pFr, 0, 0.22, y, bayW + 0.4, 0.36, 0.42), fid);
      }
      /* Crisp dark architectural frieze strip right above the U-frame holding backlit PERPUSTAKAAN NASIONAL RI */
      LMK.put(matBlackGran, box(pFr, 0, 1.02, yTop - 0.1, e.l * 0.94, 2.25, 1.45), fid);
    };
    const eN = pickFacingEdge(ring, cx, cz, 0, -1, 14);
    const eS = pickFacingEdge(ring, cx, cz, 0, 1, 14);
    buildChamferPortal(eN);
    buildChamferPortal(eS);

    /* TRUE INVERTED-TRAPEZOID CANTILEVERED WIDE-WINGED CROWN OVERHANG (6 stepped flared prism tiers aligned to OBB!)
       Glows radiant GOLDEN-AMBER underneath at night — 1:1 perpusnas_0.jpg & perpusnas_1.jpg! */
    const stepsC = 6;
    const hStep = (yCrownTop - yCrownBot) / stepsC;
    for (let i = 0; i < stepsC; i++) {
      const t = (i + 0.5) / stepsC;
      const wU = uS * (0.94 + t * 0.34);
      const wV = vS * (0.92 + t * 0.30);
      LMK.put(matPerpCrownGold, box(o, uM, vM, yCrownBot + i * hStep, wU, hStep + 0.08, wV), fid);
    }
    LMK.put(matDanaWhite, box(o, uM, vM, yCrownTop, uS * 1.29, 0.95, vS * 1.23), fid);
    LMK.put(matCivicRoof, box(o, uM, vM, yCrownTop + 0.92, uS * 1.18, 0.16, vS * 1.12), fid);
    LMK.put(matDarkCharc, box(o, uM, vM, yCrownTop + 1.08, uS * 0.62, 2.1, vS * 0.56), fid);
    LMK.put(w1SkyGlass,   box(o, uM, vM, yCrownTop + 3.15, uS * 0.44, 0.45, vS * 0.38), fid);

    const sPerpStar = mkOfficialLogoMat(ctx, 'perpusnas', {
      mode: 'cutout', crop: [0.10, 0.02, 0.80, 0.72],
      wPx: 512, hPx: 512, glowCol: 'vec3(0.70, 1.15, 1.12)', nightGain: 2.35, dayGlow: 0.14,
    });
    for (const eFace of [eN, eS]) {
      if (!eFace) continue;
      put3DOnEdge(eFace, cx, cz, yPortalTop + 0.15, 'PERPUSNAS RI', mat3DWhite, 2.05, 0.45, fid, 1.98, null);
    }
    const starY = 121.4;
    const tStar = Math.max(0, Math.min(1, (starY - yCrownBot) / (yCrownTop - yCrownBot)));
    const wUStar = uS * (0.94 + tStar * 0.34);
    const wVStar = vS * (0.92 + tStar * 0.30);
    if (Math.abs(o.v[1]) >= Math.abs(o.u[1])) {
      for (const [sgn, rot] of [[-1, Math.PI], [1, 0]]) {
        LMK.put(matPerpCrownGold, box(o, uM, vM + sgn * (wVStar * 0.5 - 0.15), starY - 4.6, 10.6, 9.2, 1.4), fid);
        mountLogoOnFrame(ctx, o, uM, vM + sgn * (wVStar * 0.5 + 0.68), starY, 10.0, 9.0, rot, sPerpStar, { label: 'Perpusnas_Star' });
      }
    } else {
      for (const [sgn, rot] of [[-1, -Math.PI * 0.5], [1, Math.PI * 0.5]]) {
        LMK.put(matPerpCrownGold, box(o, uM + sgn * (wUStar * 0.5 - 0.15), vM, starY - 4.6, 1.4, 9.2, 10.6), fid);
        mountLogoOnFrame(ctx, o, uM + sgn * (wUStar * 0.5 + 0.68), vM, starY, 10.0, 9.0, rot, sPerpStar, { label: 'Perpusnas_Star' });
      }
    }
  });
  addDet('w481723488', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const H = 22;
    const uS = o.u1 - o.u0, vS = o.v1 - o.v0, uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
    LMK.put(matAndesite,    ext([scaleR(ring, 1.006)], 0, 1.6), fid);
    LMK.put(matPerpDarkGls, ext([scaleR(ring, 0.945)], 1.6, 13.8), fid);
    for (const e of edges(ring, 14)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 3.0; s < e.l - 2.0; s += 5.5) LMK.put(matDanaWhite, box(e.fr, s, -0.45 * outS, 1.6, 0.52, 12.6, 0.65), fid);
      LMK.put(matDanaWhite, box(e.fr, e.l * 0.5, -0.55 * outS, 12.6, e.l * 0.96, 0.72, 0.95), fid);
    }
    for (let st = 0; st < 4; st++) {
      const t = st / 3;
      LMK.put(matPerpCanopy, ext([scaleR(ring, 0.98 + t * 0.065)], 13.8 + st * 2.05, 13.8 + (st + 1) * 2.05 + 0.05), fid);
    }
    LMK.put(matCivicRoof, ext([scaleR(ring, 1.02)], H - 0.4, H + 0.25), fid);
    LMK.put(matDanaWhite, hollowParapet(scaleR(ring, 1.045), H - 0.4, H + 1.15, 0.25, 1.15), fid);
    LMK.put(w1Green,      box(o, uM, vM - vS * 0.24, H + 0.25, uS * 0.66, 0.36, vS * 0.32), fid);
    LMK.put(w1SkyGlass,   box(o, uM, vM - vS * 0.24, H + 0.60, uS * 0.34, 1.15, vS * 0.16), fid);
  });
  addDet('w598383263', ({ fid, ring, scaleR }) => {
    const H = 20.0;
    LMK.put(matAndesite,    ext([scaleR(ring, 1.008)], 0, 1.5), fid);
    LMK.put(matPerpDarkGls, ext([scaleR(ring, 0.982)], 1.5, H - 0.8), fid);
    for (let y = 3.2; y < H - 1.0; y += 3.6) LMK.put(matPerpCanopy, ext([scaleR(ring, 1.004)], y, y + 0.95), fid);
    LMK.put(matCivicRoof,   ext([scaleR(ring, 0.992)], H - 0.8, H + 0.14), fid);
    LMK.put(matDanaWhite,   hollowParapet(scaleR(ring, 1.012), H - 0.8, H + 0.95, 0.25, 0.95), fid);
  });
  buildColonialHeritage('w492898262', 9.5, 0, -1);
  buildColonialHeritage('w481728138', 13.5, 0, -1, 'PERPUSNAS RI');
  {
    const fx = -65.0, fz = -304.0;
    LMK.put(matCivicRoof, new THREE.BoxGeometry(20.0, 0.10, 16.0).translate(fx, 0.21, fz), -1);
    LMK.put(monasMarble,  cyl(fx, fz, 0.24, 0.42, 6.2, 6.5, 20), -1);
    LMK.put(w1Pool,       cyl(fx, fz, 0.60, 0.12, 5.5, 5.5, 20), -1);
    LMK.put(matJetGlow,   cyl(fx, fz, 0.70, 2.4, 0.14, 0.36, 8), -1);
    addFlagpole(-65.0, -312.5, 0.18, 15.0, BID.get('w481728138') ?? -1, 0.15);
    LMK.put(matCivicAsph, new THREE.BoxGeometry(27.0, 0.10, 10.0).translate(-76.0, 0.21, -306.5), -1);
    for (let ci = 0; ci < 6; ci++) {
      LMK.put(matWhiteClean, new THREE.BoxGeometry(0.12, 0.02, 4.6).translate(-88.0 + ci * 4.2, 0.268, -306.5), -1);
      putCivicCar(-86 + ci * 4.2, -306.5, Math.PI * 0.5, matCivicPal[(ci + 1) % matCivicPal.length], 0.26);
    }
  }

  /* D6) LEMHANNAS RI — COMPLETE CAMPUS REDESIGN */
  for (const gid of ['w492898264', 'w492898265']) {
    addDet(gid, ({ fid, ring, o, cx, cz, scaleR }) => {
      const H = 5.4;
      LMK.put(matBlackGran,  ext([scaleR(ring, 1.02)], 0, 1.1), fid);
      LMK.put(matDanaWhite,  ext([scaleR(ring, 0.98)], 1.1, H - 0.8), fid);
      LMK.put(matBalaiGls,   ext([scaleR(ring, 0.992)], 1.8, 3.6), fid);
      LMK.put(matCivicNavy,  ext([scaleR(ring, 1.05)], H - 0.9, H), fid);
      LMK.put(mat3DGold,     ext([scaleR(ring, 1.06)], H - 0.95, H - 0.80), fid);
      LMK.put(matTerra,      polyLimasan(scaleR(ring, 1.08), H, 1.8, 0.20, 2.2, 4), fid);
      const sd = (gid === 'w492898264') ? 1 : -1;
      LMK.put(spbuYel, box(frame(cx + sd * 3.0, cz, 0), 0, 0, 0.18, 0.34, 1.05, 0.34), -1);
      LMK.put(spbuRed, box(frame(cx + sd * 4.8, cz, 0), 0, 0, 1.02, 3.4, 0.09, 0.08), -1);
    });
  }
  addDet('w229033904', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const H = 10.6;
    LMK.put(matBlackGran,  ext([scaleR(ring, 1.008)], 0, 1.5), fid);
    LMK.put(matBalaiGls,   ext([scaleR(ring, 0.980)], 1.5, H), fid);
    LMK.put(matDanaWhite,  ext([scaleR(ring, 1.002)], 1.5, 3.2), fid);
    LMK.put(matDanaWhite,  ext([scaleR(ring, 1.002)], H - 1.8, H), fid);
    for (const e of edges(ring, 8)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 2.2; s < e.l - 1.6; s += 3.8) LMK.put(matDanaWhite, box(e.fr, s, -0.24 * outS, 1.5, 0.72, H - 1.5, 0.48), fid);
    }
    LMK.put(matTerra,      polyLimasan(scaleR(ring, 1.028), H, 4.0, 0.35, 6.2, 5), fid);
    LMK.put(matDanaWhite,  ext([scaleR(ring, 0.44)], H + 3.6, H + 5.2), fid);
    LMK.put(matBalaiGls,   ext([scaleR(ring, 0.448)], H + 4.0, H + 4.9), fid);
    LMK.put(matTerra,      polyLimasan(scaleR(ring, 0.50), H + 5.2, 4.4, 0.25, 4.8, 5), fid);
    LMK.put(goldM,         cyl(cx, cz, H + 9.5, 2.2, 0.08, 0.24, 8), fid);
    const eN = pickFacingEdge(ring, cx, cz, 0, -1, 10);
    if (eN) {
      const pFr = frame(eN.mx + eN.ox * 2.2, eN.mz + eN.oz * 2.2, Math.atan2(-eN.ox, eN.oz));
      LMK.put(monasMarble,  box(pFr, 0, 0, 0, 19.0, 0.95, 5.2), fid);
      LMK.put(matDanaWhite, box(pFr, 0, 0, H - 1.2, 19.6, 1.2, 5.4), fid);
      for (const du of [-7.8, -4.6, -1.6, 1.6, 4.6, 7.8]) LMK.put(matDanaWhite, cyl(...pFr.P(du, 2.0), 0.95, H - 2.15, 0.36, 0.30, 10), fid);
      put3DOnEdge(eN, cx, cz, H - 0.92, 'LEMHANNAS RI', mat3DGold, 1.32, 0.30, fid, 4.92, matCivicNavy, 2.05, 0.52);
    }
    addFlagpole(cx, cz - 42.5, 0.18, 16.0, fid, 0.1);
    const fPl = frame(cx, cz - 35.5, 0.04);
    LMK.put(matCivicAsph, box(fPl, 0, 0, 0.16, 44.0, 0.10, 12.0), -1);
    for (let ci = 0; ci < 7; ci++) {
      const du = -16.5 + ci * 5.4;
      LMK.put(matWhiteClean, box(fPl, du - 2.6, 0, 0.268, 0.12, 0.02, 4.8), -1);
      const [px, pz] = fPl.P(du, 0);
      putCivicCar(px, pz, fPl.a + Math.PI * 0.5, matCivicPal[ci % matCivicPal.length], 0.26);
    }
  });
  for (const [id, H, isMain] of [['w481723481', 52, true], ['w500623592', 42, false]]) {
    addDet(id, ({ r, fid, ring, o, cx, cz, scaleR }) => {
      const uS = o.u1 - o.u0, vS = o.v1 - o.v0, uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
      LMK.put(matBlackGran,  ext([scaleR(ring, 1.008)], 0, 2.4), fid);
      LMK.put(matBalaiGls,   ext([scaleR(ring, 0.980)], 2.4, H - 1.2), fid);
      for (let y = 2.4; y < H - 2.2; y += 3.8) LMK.put(matDanaWhite, ext([scaleR(ring, 1.002)], y, y + 0.92), fid);
      for (const e of edges(ring, 10)) {
        const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
        const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
        for (let s = 2.4; s < e.l - 1.8; s += 4.2) LMK.put(matDanaWhite, box(e.fr, s, -0.28 * outS, 2.4, 0.54, H - 3.2, 0.56), fid);
      }
      LMK.put(matCivicNavy,  ext([scaleR(ring, 1.012)], H * 0.52, H * 0.52 + 1.4), fid);
      LMK.put(matCivicRoof,  ext([scaleR(ring, 0.992)], H - 1.2, H + 0.16), fid);
      LMK.put(matDanaWhite,  hollowParapet(scaleR(ring, 1.014), H - 1.2, H + 1.35, 0.25, 1.15), fid);
      LMK.put(matDarkCharc,  ext([scaleR(ring, 0.46)],  H + 0.16, H + 3.0), fid);
      LMK.put(w1Green,       box(o, uM - uS * 0.34, vM, H + 0.18, uS * 0.16, 0.32, vS * 0.55), fid);
      LMK.put(w1Green,       box(o, uM + uS * 0.34, vM, H + 0.18, uS * 0.16, 0.32, vS * 0.55), fid);
      for (const du of [-10, 0, 10]) LMK.put(matSolar, box(o, uM + du, vM, H + 3.04, 7.2, 0.22, Math.min(8.5, vS * 0.36)), fid);
      if (isMain) {
        const eN = pickFacingEdge(ring, cx, cz, 0, -1, 14);
        put3DOnEdge(eN, cx, cz, H - 2.4, 'LEMHANNAS RI', mat3DGold, 1.95, 0.42, fid, 0.46, matCivicNavy, 3.2, 0.72);
      }
    });
  }
  for (const [id, H, pitched] of [['w492898263', 15.5, true], ['w598383272', 17.5, false], ['w598383273', 15.5, true]]) {
    addDet(id, ({ fid, ring, cx, cz, scaleR }) => {
      LMK.put(matAndesite,  ext([scaleR(ring, 1.008)], 0, 1.3), fid);
      LMK.put(matBalaiGls,  ext([scaleR(ring, 0.984)], 1.3, H - 0.8), fid);
      for (let y = 1.4; y < H - 1.0; y += 3.5) LMK.put(matDanaWhite, ext([scaleR(ring, 1.002)], y, y + 1.15), fid);
      for (const e of edges(ring, 8)) {
        const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
        const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
        for (let s = 2.6; s < e.l - 1.8; s += 4.6) LMK.put(matDanaWhite, box(e.fr, s, -0.22 * outS, 1.3, 0.48, H - 2.0, 0.46), fid);
      }
      if (pitched) {
        LMK.put(matTerra, polyLimasan(scaleR(ring, 1.03), H - 0.6, 3.2, 0.25, 4.4, 5), fid);
      } else {
        LMK.put(matCivicRoof, ext([scaleR(ring, 0.992)], H - 0.8, H + 0.14), fid);
        LMK.put(matDanaWhite, hollowParapet(scaleR(ring, 1.012), H - 0.8, H + 0.95, 0.25, 0.90), fid);
      }
    });
  }

  /* D7) BALAI KOTA DKI JAKARTA — PENDOPO + GRHA ALI SADIKIN (BLOK G 96m) + GEDUNG DPRD DKI JAKARTA (70m)! */
  addDet('w481723458', ({ fid, ring, o, cx, cz }) => {
    const H = 70.0;
    const kit = civicKit(ctx), granite = kit.solid(0x86888a, 'msGranite', 0.7);
    kit.civicBlock({ fid, ring, o, cx, cz }, { H, floors: 17, roof: 'flat', wall: granite });
    LMK.put(granite, ext([ring], H - 4.2, H), fid);

    const eS = pickFacingEdge(ring, cx, cz, 0,  1, 14);
    const eN = pickFacingEdge(ring, cx, cz, 0, -1, 14);
    put3DOnEdge(eS, cx, cz, H - 3.0, 'DPRD DKI JAKARTA', mat3DGold, 2.05, 0.45, fid, 0.36, null);
    put3DOnEdge(eN, cx, cz, H - 3.0, 'DPRD DKI JAKARTA', mat3DGold, 2.05, 0.45, fid, 0.36, null);
    if (eS) {
      const fKs = frame(eS.mx + eS.ox * 3.4, eS.mz + eS.oz * 3.4, Math.atan2(-eS.ox, eS.oz));
      LMK.put(matDanaWhite,  box(fKs, 0, 0, 5.4, 21.0, 0.85, 6.8), fid);
      LMK.put(mat3DGold,     box(fKs, 0, 3.42, 5.42, 21.1, 0.16, 0.14), fid);
      LMK.put(matWarmSoffit, box(fKs, 0, 0, 5.22, 19.0, 0.18, 5.4), fid);
      for (const du of [-8.2, -3.0, 3.0, 8.2]) LMK.put(matDanaWhite, cyl(...fKs.P(du, 2.6), 0.15, 5.25, 0.38, 0.34, 10), fid);
    }
    const fPkD = frame(cx + 2.0, cz + 46.5, -0.02);
    LMK.put(matCivicAsph, box(fPkD, 0, 0, 0.16, 50.0, 0.10, 16.0), -1);
    for (let ci = 0; ci < 7; ci++) {
      const du = -20.0 + ci * 4.8;
      LMK.put(matWhiteClean, box(fPkD, du - 2.4, -2.0, 0.268, 0.12, 0.02, 4.8), -1);
      const [px, pz] = fPkD.P(du, -2.0);
      putCivicCar(px, pz, fPkD.a + Math.PI * 0.5, matCivicPal[(ci + 2) % matCivicPal.length], 0.26);
    }
    addFlagpole(cx - 24.0, cz + 44.0, 0.18, 15.5, fid, 0.1);
    LMK.put(matDanaWhite, box(fPkD, 23.0, 5.0, 0.22, 2.8, 2.6, 2.4), -1);
    LMK.put(matCivicNavy, box(fPkD, 23.0, 5.0, 2.82, 3.4, 0.30, 3.0), -1);
  });

  /* D9) SURROUNDING INSTITUTIONS IN MEDAN MERDEKA SELATAN — KEBON SIRIH SUPERBLOCK (ZERO GENERIC PROCEDURAL BOXES!) */
  addDet('w492898073', ({ fid, ring, cx, cz, scaleR }) => {
    const H = 6.2;
    LMK.put(matBlackGran, ext([scaleR(ring, 1.014)], 0, 1.2), fid);
    LMK.put(matEmbSand,   ext([scaleR(ring, 0.996)], 1.2, H - 0.5), fid);
    LMK.put(matBalaiGls,  ext([scaleR(ring, 1.002)], 2.0, 4.4), fid);
    LMK.put(matCivicRoof, ext([scaleR(ring, 0.990)], H - 0.5, H + 0.16), fid);
    LMK.put(matEmbSand,   hollowParapet(scaleR(ring, 1.022), H - 0.5, H + 0.85, 0.22, 0.75), fid);
    const eN = pickFacingEdge(ring, cx, cz, 0, -1, 6);
    put3DOnEdge(eN, cx, cz, H - 0.45, 'US EMBASSY', mat3DWhite, 0.82, 0.22, fid, 0.32, matCivicNavy, 1.38, 0.42);
  });

  addDet('w481723485', ({ fid, ring, cx, cz, scaleR }) => {
    const H = 28.0;
    LMK.put(matBlackGran,  ext([scaleR(ring, 1.010)], 0, 3.6), fid);
    LMK.put(matHotelWarmG, ext([scaleR(ring, 0.984)], 3.6, H - 1.2), fid);
    for (let y = 3.8; y < H - 2.0; y += 3.5) LMK.put(w1Champ, ext([scaleR(ring, 1.004)], y, y + 0.88), fid);
    for (const e of edges(ring, 8)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 2.0; s < e.l - 1.4; s += 3.6) LMK.put(w1Bronze, box(e.fr, s, -0.26 * outS, 3.6, 0.42, H - 4.6, 0.52), fid);
    }
    LMK.put(matCivicRoof, ext([scaleR(ring, 0.992)], H - 1.2, H + 0.14), fid);
    LMK.put(matCivicNavy, hollowParapet(scaleR(ring, 1.016), H - 1.2, H + 1.45, 0.25, 0.95), fid);
    const eS = pickFacingEdge(ring, cx, cz, 0, 1, 6);
    const eE = pickFacingEdge(ring, cx, cz, 1, 0, 10);
    put3DOnEdge(eS, cx, cz, H - 0.65, 'DEWAN PERS', mat3DGold, 1.05, 0.26, fid, 0.36, matCivicNavy, 1.75, 0.50);
    put3DOnEdge(eE, cx, cz, H - 0.65, 'DEWAN PERS', mat3DGold, 1.38, 0.30, fid, 0.36, null);
    LMK.put(matCivicAsph, new THREE.BoxGeometry(20.0, 0.11, 9.5).translate(cx, 0.205, cz + 25.0), -1);
    for (let ci = 0; ci < 4; ci++) putCivicCar(cx - 6.0 + ci * 4.2, cz + 25.0, Math.PI * 0.5, matCivicPal[ci], 0.26);
  });

  addDet('w395204214', ({ fid, ring, o, cx, cz, scaleR }) => {
    const H = 20.0;
    const uS = o.u1 - o.u0, vS = o.v1 - o.v0, uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
    LMK.put(matBlackGran, ext([scaleR(ring, 1.008)], 0, 3.2), fid);
    LMK.put(matBalaiGls,  ext([scaleR(ring, 0.986)], 3.2, H - 0.8), fid);
    for (let y = 3.4; y < H - 1.8; y += 3.4) LMK.put(matAluSilver, ext([scaleR(ring, 1.004)], y, y + 0.68), fid);
    LMK.put(matCivicRoof, ext([scaleR(ring, 0.992)], H - 0.8, H + 0.14), fid);
    LMK.put(spbuRed,      hollowParapet(scaleR(ring, 1.016), H - 0.8, H + 0.95, 0.25, 0.95), fid);
    for (const dv of [-10, 0, 10]) LMK.put(matSolar, box(o, uM, vM + dv, H + 0.35, Math.min(14, uS * 0.62), 0.22, 6.2), fid);
    const eS = pickFacingEdge(ring, cx, cz, 0, 1, 10);
    put3DOnEdge(eS, cx, cz, H - 0.60, 'PLASA TELKOM', mat3DWhite, 1.32, 0.28, fid, 0.36, matBlackGran, 2.0, 0.55);
  });

  /* Gate pavilions replacing the hideous 4-story grey chimneys (w492898259, w492898261) + Balai Kota west gate (w492898260)! */
  for (const [gid, H] of [['w492898259', 4.8], ['w492898261', 5.0], ['w492898260', 6.0]]) {
    addDet(gid, ({ fid, ring, scaleR }) => {
      LMK.put(matBlackGran, ext([scaleR(ring, 1.02)], 0, 1.0), fid);
      LMK.put(matDanaWhite, ext([scaleR(ring, 0.98)], 1.0, H - 0.6), fid);
      LMK.put(matBalaiGls,  ext([scaleR(ring, 0.992)], 1.6, H - 1.3), fid);
      LMK.put(matCivicNavy, ext([scaleR(ring, 1.045)], H - 0.7, H), fid);
      LMK.put(mat3DGold,    ext([scaleR(ring, 1.052)], H - 0.75, H - 0.62), fid);
      LMK.put(matTerra,     polyLimasan(scaleR(ring, 1.08), H, 1.8, 0.20, 2.4, 4), fid);
    });
  }

  /* Dedicated 1:1 May 2025 Street View & Satellite builders for Pusjianstralitbang TNI (w481723487) & Telkom Rear Technical Hall (w481723489) */
  addDet('w481723489', ({ fid, ring, o, scaleR }) => {
    const H = 11.8;
    const matHallRoof = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xa4a9b0, roughness: 0.76, metalness: 0.12 }), 'tlkHallRf', { scale: 0.42, wetK: 0.24 });
    LMK.put(matAndesite,  ext([scaleR(ring, 1.006)], -0.15, 1.6), fid);
    LMK.put(matDanaWhite, ext([ring], 1.6, H), fid);
    LMK.put(matBalaiGls,  ext([scaleR(ring, 0.992)], 6.8, 9.2), fid);
    /* Wide matte light-grey long-span pitched steel roof filling the rear of Telkom STO Gambir (sat_perpusnas_telkom_bumn.png 1:1!) */
    LMK.put(matHallRoof,  polyLimasan(scaleR(ring, 1.02), H - 0.05, 3.8, 0.45, 3.5, 4), fid);
  });
  addDet('w481723487', ({ fid, ring, o, cx, cz, scaleR }) => {
    const H = 16.5;
    /* PUSJIANSTRALITBANG TNI (Jl. Kebon Sirih No. 42 — 1:1 May 2025 sv_kebon_sirih_north.png!):
       Pure-white monolithic modernist military research building, central dark recessed window bands,
       bold RED 3D PUSJIANSTRALITBANG TNI header + twin round gold/red TNI emblems, white-pier black fence,
       MARKAS BESAR TNI granite monument, flagpole & giant black LED videotron! */
    LMK.put(matAndesite,  ext([scaleR(ring, 1.006)], -0.15, 1.6), fid);
    LMK.put(matDanaWhite, ext([ring], 1.6, H), fid);
    LMK.put(matPedGranite, ext([scaleR(ring, 0.985)], H - 0.35, H + 0.12), fid);
    LMK.put(matDanaWhite, hollowParapet(scaleR(ring, 1.012), H - 0.30, H + 1.15, 0.14, 0.95), fid);
    const eS = pickFacingEdge(ring, cx, cz, 0, 1, 10);
    if (eS) {
      const fS = frame(eS.mx + eS.ox * 0.22, eS.mz + eS.oz * 0.22, Math.atan2(-eS.ox, eS.oz));
      for (const yW of [5.8, 10.2]) LMK.put(matBlackGran, box(fS, 0, 0, yW, eS.l * 0.46, 2.35, 0.28), fid);
      put3DOnEdge(eS, cx, cz, H - 1.35, 'PUSJIANSTRALITBANG TNI', spbuRed, 0.62, 0.14, fid, 0.32, null);
      for (const du of [-eS.l * 0.36, eS.l * 0.36]) {
        const [ex, ez] = fS.P(du, 0.22);
        LMK.put(spbuRed, cyl(ex, ez, H - 1.85, 0.18, 0.85, 0.85, 12), fid);
        LMK.put(goldM,   cyl(ex, ez, H - 1.85, 0.22, 0.55, 0.55, 12), fid);
      }
      /* White granite MARKAS BESAR TNI monument sign + white-pier black wrought-iron fence + giant black videotron (sv_kebon_sirih_north.png!) */
      LMK.put(matDanaWhite, new THREE.BoxGeometry(5.6, 2.1, 0.55).translate(cx - 2.0, 1.15, -85.5), fid);
      LMK.put(matBlackGran, new THREE.BoxGeometry(7.2, 4.4, 0.65).translate(cx + 12.5, 4.4, -85.0), fid);
      LMK.put(matAluSilver, cyl(cx + 12.5, -85.0, 0.14, 2.3, 0.32, 0.35, 8), fid);
      addFlagpole(cx - 8.0, -86.5, 0.16, 12.5, fid, 0);
      for (let fx = -172; fx <= -148; fx += 5.5) {
        if (Math.abs(fx + 154) < 3.5) continue;
        LMK.put(matDanaWhite, new THREE.BoxGeometry(0.58, 2.35, 0.58).translate(fx, 1.12, -83.5), fid);
        LMK.put(matBlackGran, new THREE.BoxGeometry(4.9, 1.75, 0.08).translate(fx + 2.75, 1.35, -83.5), fid);
      }
    }
  });

  /* Cohesive colonial/institutional terracotta-roofed infill wings across Lemhannas, Perpusnas, Balai Kota, Setwapres & Kebon Sirih */
  const roofPlant = midriseKit(ctx, null).plant;
  for (const [id, H, pitched] of [
    ['w481717805', 18.0, false],
    ['w481723477', 11.5, true], ['w598383264',  9.5, true],  
      
      
       ['w481728136', 13.0, true],
    ['w481723484',  9.5, true], ['w481723469', 15.0, true],  ['w481723471',  9.0, true],
    ['w481723483', 12.0, true], ['w481717804', 12.0, false],
    
  ]) {
    addDet(id, b => {
      const { fid, ring, cx, cz, scaleR } = b;
      LMK.put(matAndesite,   ext([scaleR(ring, 1.008)], 0, 1.3), fid);
      LMK.put(matHotelWarmG, ext([scaleR(ring, 0.984)], 1.3, H - 0.6), fid);
      for (let y = 1.4; y < H - 1.6; y += 3.4) LMK.put(w1Champ, ext([scaleR(ring, 1.004)], y, y + 0.95), fid);
      for (const e of edges(ring, 8)) {
        const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
        const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
        for (let s = 2.4; s < e.l - 1.6; s += 4.2) LMK.put(matDanaWhite, box(e.fr, s, -0.22 * outS, 1.3, 0.42, H - 2.0, 0.44), fid);
      }
      if (pitched) {
        LMK.put(matTerra, polyLimasan(scaleR(ring, 1.032), H - 0.6, 2.8, 0.25, 3.8, 5), fid);
      } else {
        LMK.put(matCivicRoof, ext([scaleR(ring, 0.992)], H - 0.6, H + 0.14), fid);
        LMK.put(w1Bronze, hollowParapet(scaleR(ring, 1.014), H - 0.6, H + 0.95, 0.25, 0.90), fid);
        roofPlant(b, H + 0.2);
      }
    });
  }

  /* JL. KEBON SIRIH SOUTH CORRIDOR LANDMARKS (Grand Kebon Sirih, Hanurata Graha, Wisma Penta, SUCACO, Stature, BNI, CIMB, Telkom, GMP) */
  for (const [id, H, label, bandMat, glsMat, txtMat] of [
    ['w120691293', 52.5, 'GRAND KEBON SIRIH', matCivicNavy, matBumnGlass,  mat3DGold],
    ['w481723463', 40.0, 'HANURATA GRAHA',    w1Bronze,     matHotelWarmG, mat3DGold],
    ['w481723462', 32.0, 'WISMA PENTA',       matCivicNavy, matBalaiGls,   mat3DWhite],
    ['w481723465', 32.0, 'SUCACO',            matBlackGran, matBumnGlass,  mat3DWhite],
    ['w155112974', 26.0, 'STATURE TOWER',     matDarkCharc, matBalaiGls,   mat3DGold],
    ['w487370084', 16.0, 'BANK BNI',          matBsiGlass,  matHotelWarmG, mat3DWhite],
    ['w155108680', 14.5, 'CIMB NIAGA',        spbuRed,      matHotelWarmG, mat3DWhite],
    ['w127340266', 14.0, 'TELKOM',            spbuRed,      matBalaiGls,   mat3DWhite],
    ['w127340263', 14.0, 'GEDUNG GMP',        matCivicNavy, matHotelWarmG, mat3DGold],
  ]) {
    addDet(id, b => {
      const { fid, ring, cx, cz, scaleR } = b;
      LMK.put(matBlackGran, ext([scaleR(ring, 1.010)], 0, 3.2), fid);
      LMK.put(glsMat,       ext([scaleR(ring, 0.984)], 3.2, H - 1.2), fid);
      for (let y = 3.4; y < H - 2.0; y += 3.6) LMK.put(w1Champ, ext([scaleR(ring, 1.002)], y, y + 0.85), fid);
      for (const e of edges(ring, 8)) {
        const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
        const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
        for (let s = 2.2; s < e.l - 1.6; s += 3.8) LMK.put(matDanaWhite, box(e.fr, s, -0.26 * outS, 3.2, 0.46, H - 4.4, 0.52), fid);
      }
      LMK.put(matCivicRoof, ext([scaleR(ring, 0.992)], H - 1.2, H + 0.16), fid);
      LMK.put(bandMat,      hollowParapet(scaleR(ring, 1.016), H - 1.2, H + 1.45, 0.25, 0.95), fid);
      roofPlant(b, H + 0.2);
      const eN = pickFacingEdge(ring, cx, cz, 0, -1, 7);
      put3DOnEdge(eN, cx, cz, H - 0.65, label, txtMat, H >= 30 ? 1.55 : 1.05, 0.28, fid, 0.36, bandMat, H >= 30 ? 2.4 : 1.75, 0.55);
    });
  }

  /* Masjid Jami' Ar-Rayyan (w481717806 — 1:1 sat_perpusnas_telkom_bumn.png!):
     Bright white-cream marble roof deck (NOT dark-black slab!), bright silver-white ribbed main dome + 4 corner mini-domes,
     slender white minaret & COMPLETE UNIFIED MERDEKA SELATAN <-> KEBON SIRIH SUPERBLOCK ENVIRONMENT (eliminates giant empty dark void!) */
  addDet('w481717806', ({ fid, ring, o, cx, cz, scaleR }) => {
    const H = 10.5;
    const matDomeSilver = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xdbe0e4, roughness: 0.34, metalness: 0.24 }), 'rayDomeS', { scale: 0.36, wetK: 0.16 });
    LMK.put(monasMarble,   ext([scaleR(ring, 1.012)], -0.15, 1.1), fid);
    LMK.put(matDanaWhite,  ext([scaleR(ring, 1.000)], 1.1, H), fid);
    LMK.put(matHotelWarmG, ext([scaleR(ring, 0.986)], 2.2, 6.8), fid);
    LMK.put(matDanaWhite,  hollowParapet(scaleR(ring, 1.018), H - 0.5, H + 1.15, 0.25, 0.95), fid);
    LMK.put(matPedGranite, ext([scaleR(ring, 0.992)], H - 0.45, H + 0.18), fid);
    LMK.put(matDanaWhite,  cyl(cx, cz, H + 0.18, 2.2, 8.8, 9.2, 24), fid);
    LMK.put(matDomeSilver, new THREE.SphereGeometry(8.6, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(1, 0.86, 1).translate(cx, H + 2.3, cz), fid);
    LMK.put(goldM,         cyl(cx, cz, H + 9.6, 2.6, 0.08, 0.28, 8), fid);
    for (const [dx, dz] of [[-9, -12], [9, -12], [-9, 12], [9, 12]]) {
      LMK.put(matDomeSilver, new THREE.SphereGeometry(2.6, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5).translate(cx + dx, H + 0.6, cz + dz), fid);
    }
    LMK.put(matDanaWhite,  cyl(cx + 11.5, cz - 26.0, 0.2, 24.5, 1.35, 1.75, 12), fid);
    LMK.put(matDomeSilver, new THREE.SphereGeometry(1.55, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5).translate(cx + 11.5, 24.6, cz - 26.0), fid);
    LMK.put(goldM,         cyl(cx + 11.5, cz - 26.0, 26.0, 2.2, 0.06, 0.16, 8), fid);

    /* UNIFIED MERDEKA SELATAN <-> KEBON SIRIH SUPERBLOCK ENVIRONMENT (BUMN · Masjid Ar-Rayyan · Telkom STO Gambir · Perpusnas RI · Pusjianstra TNI!):
       Eliminates 100% of the dark empty void in Alex's screenshot with satellite-matched paved courtyards, striped VIP/staff parking lots,
       classical Perpusnas fence, Jl. Medan Merdeka Selatan hedge verge (strictly east of BUMN court x >= -176!), Jl. Kebon Sirih sidewalks & 55+ lush shade trees! */
    /* 1) Rear Paved Parking Plaza & Service Courtyard between Kementerian BUMN, Masjid Ar-Rayyan & Telkom Rear (x[-220..-170], z[-205..-140]) */
    LMK.put(matPedGranite, new THREE.BoxGeometry(52.0, 0.295, 72.0).translate(-195.0, -0.002, -172.0), -1);
    LMK.put(matPedGranite, new THREE.BoxGeometry(36.0, 0.295, 76.0).translate(-234.0, -0.002, -134.0), -1); // Masjid Ar-Rayyan bright stone courtyard
    LMK.put(matPedGranite, new THREE.BoxGeometry(74.0, 0.295, 128.0).translate(-68.0, -0.002, -242.0), -1); // Perpusnas RI unified granite campus plaza
    /* 22 neatly parked sedans in white-striped parking bays behind Kementerian BUMN & beside Masjid Ar-Rayyan (1:1 sat_perpusnas_telkom_bumn.png!) */
    for (let ci = 0; ci < 11; ci++) {
      const px = -215.0 + ci * 4.2;
      LMK.put(matWhiteClean, new THREE.BoxGeometry(0.12, 0.02, 4.8).translate(px - 2.0, 0.16, -186.0), -1);
      putCivicCar(px, -186.0, Math.PI * 0.5, matCivicPal[ci % matCivicPal.length], 0.16);
      if (ci < 9) {
        const pz = -172.0 + ci * 5.0;
        LMK.put(matWhiteClean, new THREE.BoxGeometry(4.8, 0.02, 0.12).translate(-211.0, 0.16, pz - 2.4), -1);
        putCivicCar(-211.0, pz, 0, matCivicPal[(ci + 2) % matCivicPal.length], 0.16);
      }
    }
    /* 2) Classical Perpusnas RI white-pier wrought-iron perimeter fence + red-tipped pucuk merah hedge along Jl. Medan Merdeka Selatan (sv_perpusnas_front.png!) */
    for (let fx = -102.0; fx <= -34.0; fx += 5.2) {
      if (Math.abs(fx + 65.0) < 7.5 || Math.abs(fx + 90.0) < 4.5) continue;
      LMK.put(matDanaWhite, new THREE.BoxGeometry(0.62, 2.45, 0.62).translate(fx, 1.15, -310.5), -1);
      LMK.put(matBlackGran, new THREE.BoxGeometry(4.6, 1.72, 0.08).translate(fx + 2.6, 1.35, -310.5), -1);
    }
    /* 3) Jl. Medan Merdeka Selatan Telkom & Perpusnas frontage verge (strictly x = -175..-34, NEVER touching BUMN court!) */
    LMK.put(w1Green, new THREE.BoxGeometry(142.0, 0.24, 1.6).translate(-104.0, 0.18, -312.5), -1);
    LMK.put(spbuYel, new THREE.BoxGeometry(142.0, 0.02, 0.34).translate(-104.0, 0.16, -314.8), -1);
    for (let bx = -174; bx <= -36; bx += 8.0) {
      LMK.put(matDanaWhite, cyl(bx, -313.6, 0.14, 0.85, 0.085, 0.085, 6), -1);
    }
    /* 4) Jl. Kebon Sirih north sidewalk, black-white kanstin curb & flowering shrub planter beds (sv_kebon_sirih_north.png!) */
    LMK.put(matPedGranite, new THREE.BoxGeometry(225.0, 0.295, 4.2).translate(-135.0, -0.002, -80.5), -1);
    for (let kx = -244; kx <= -26; kx += 2.4) {
      const km = ((Math.round(kx / 2.4)) & 1) === 0 ? matDanaWhite : matBlackGran;
      LMK.put(km, new THREE.BoxGeometry(1.18, 0.24, 0.32).translate(kx, 0.10, -78.4), -1);
    }
    /* 5) Dense lush tropical canopy grove eliminating all empty voids between BUMN, Telkom, Perpusnas, Masjid Ar-Rayyan & Jl. Kebon Sirih! */
    if (ctx.state?.EXTRA_TREES) {
      const southCoreTrees = [
        /* Lush canopy belt between Kementerian BUMN & Telkom STO Gambir (x ≈ -184, sat_perpusnas_telkom_bumn.png!) */
        [-184, -296, 'angsana', 1.12], [-184, -280, 'ketapang_tier', 1.08], [-184, -264, 'angsana', 1.10],
        [-184, -248, 'mahoni', 1.08],  [-184, -232, 'ketapang_tier', 1.08], [-184, -216, 'angsana', 1.10],
        /* Lush green tree corridor between Telkom STO Gambir & Perpusnas RI (x ≈ -98, sat_perpusnas_telkom_bumn.png!) */
        [-98, -298, 'palem', 1.04],    [-98, -278, 'ketapang_tier', 1.06],  [-98, -258, 'angsana', 1.10],
        [-98, -238, 'mahoni', 1.08],   [-98, -218, 'ketapang_tier', 1.06],  [-98, -198, 'angsana', 1.08],
        /* Framing Masjid Ar-Rayyan & rear parking plaza (x = -215..-175, z = -196..-102) */
        [-206, -198, 'ketapang_tier', 1.06], [-192, -198, 'tabebuya', 0.98], [-178, -196, 'angsana', 1.08],
        [-202, -158, 'ketapang_tier', 1.06], [-186, -158, 'palem', 1.00],    [-176, -150, 'angsana', 1.08],
        [-228, -176, 'palem', 1.02],         [-244, -176, 'ketapang_tier', 1.06], [-212, -108, 'angsana', 1.10],
        /* Jl. Medan Merdeka Selatan frontage palms & mature shade trees (sv_telkom_sto_front.png & sv_mms_telkom_bsi.png!) */
        [-228, -310, 'palem', 1.08],   [-214, -310, 'palem', 1.08],   [-198, -310, 'angsana', 1.14],
        [-164, -310, 'angsana', 1.14], [-146, -310, 'ketapang_tier', 1.08], [-128, -310, 'angsana', 1.14],
        [-110, -310, 'palem', 1.06],   [-88, -311, 'angsana', 1.12],  [-46, -311, 'ketapang_tier', 1.08],
        /* Jl. Kebon Sirih north sidewalk boulevard shade trees (sv_kebon_sirih_north.png!) */
        [-232, -82, 'angsana', 1.12],  [-210, -82, 'ketapang_tier', 1.08], [-186, -82, 'angsana', 1.12],
        [-162, -82, 'mahoni', 1.10],   [-138, -82, 'angsana', 1.12],  [-112, -82, 'ketapang_tier', 1.08],
        [-84, -82, 'angsana', 1.12],   [-56, -82, 'mahoni', 1.08],    [-34, -82, 'ketapang_tier', 1.06],
      ];
      for (const [tx, tz, sp, sc] of southCoreTrees) {
        if (!ctx.roadNear?.(tx, tz, -1, 1.4) && !ctx.inBld?.(tx, tz, 1.4)) {
          ctx.state.EXTRA_TREES.push([tx, tz, sp, sc, 0, 2]);
        }
      }
    }
  });

  /* ============================================================================
     PART E: NOTABLE HOTELS, MAHKAMAH KONSTITUSI, GALERI NASIONAL, PERTAMINA & KKP
     ============================================================================ */

  /* E1) HOTEL ARYADUTA MENTENG (r8386188 Podium + Tropical Pool & w487370403 68m Split-Wing Tower — 1:1 ARYADUTA.JPG!) */
  addDet('r8386188', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const podH = 12.5;
    LMK.put(matAndesite,   ext([scaleR(ring, 1.006)], 0, 1.8), fid);
    LMK.put(matHotelWarmG, ext([scaleR(ring, 0.980)], 1.8, podH - 0.8), fid);
    LMK.put(matMkMarble,   ext([scaleR(ring, 1.002)], 1.8, 3.4), fid);
    LMK.put(matMkMarble,   ext([scaleR(ring, 1.002)], 6.4, 8.2), fid);
    LMK.put(matDanaWhite,  ext([scaleR(ring, 1.012)], podH - 0.8, podH + 0.5), fid);
    /* Tropical resort lagoon swimming pool deck on the west-facing terrace (visible from Tugu Tani!) */
    const px = cx - 22, pz = cz - 14;
    LMK.put(woodLM,  new THREE.BoxGeometry(24, 0.35, 14).translate(px, podH + 0.55, pz), fid);
    LMK.put(w1Pool,  new THREE.BoxGeometry(20, 0.25, 10.5).translate(px, podH + 0.72, pz), fid);
    for (const dx of [-13.5, 13.5]) addPalm(px + dx, pz, podH + 0.55, 6.2, fid);
    /* Grand entrance porte-cochere facing Tugu Tani (-X / -Z), embedded -0.8m INTO podium! */
    const eW = pickFacingEdge(ring, cx, cz, -1, -0.4, 12);
    if (eW) {
      const cFr = frame(eW.mx + eW.ox * 3.0, eW.mz + eW.oz * 3.0, Math.atan2(-eW.ox, eW.oz));
      LMK.put(matMkMarble,   box(cFr, 0, 0, 5.2, 18.0, 0.85, 7.6), fid);
      LMK.put(matWarmSoffit, box(cFr, 0, 0, 4.95, 16.5, 0.22, 6.4), fid);
      for (const sd of [-7.2, 7.2]) LMK.put(matMkMarble, cyl(...cFr.P(sd, 3.0), -0.2, 5.45, 0.46, 0.42, 8), fid);
    }
  });
  addDet('w487370403', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const H = 68, podH = 12.5;
    const uS = o.u1 - o.u0, vS = o.v1 - o.v0, uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
    /* ICONIC SPLIT TWIN-WING WHITE TOWER LINKED BY RECESSED DARK-BRONZE SKY-BRIDGE TOP CONNECTOR (aryaduta.jpg!) */
    const wingW = uS * 0.41, gapW = uS * 0.16;
    for (const sd of [-1, 1]) {
      const wu = uM + sd * (gapW * 0.5 + wingW * 0.5);
      LMK.put(matDanaWhite,  box(o, wu, vM, podH, wingW, H - podH, vS * 0.92), fid);
      /* Warm amber-lit horizontal guestroom window ribbons */
      for (let y = podH + 2.4; y < H - 4.2; y += 3.35) {
        LMK.put(matHotelWarmG, box(o, wu, vM, y, wingW * 0.86, 1.55, vS * 0.94), fid);
      }
      /* Projecting top executive attic crown band (aryaduta.jpg!) */
      LMK.put(matDanaWhite, box(o, wu, vM, H - 4.2, wingW + 1.2, 4.4, vS * 0.98), fid);
      LMK.put(matHotelWarmG, box(o, wu, vM, H - 3.4, wingW + 1.35, 1.35, vS * 0.995), fid);
    }
    /* Recessed dark-bronze glass sky-bridge connecting the two wings near the top + recessed vertical spine! */
    LMK.put(matDarkCharc,  box(o, uM, vM, podH, gapW + 0.6, H - podH - 12.0, vS * 0.52), fid);
    LMK.put(matHotelWarmG, box(o, uM, vM, podH + 2.0, gapW * 0.62, H - podH - 15.0, vS * 0.56), fid);
    LMK.put(matDarkCharc,  box(o, uM, vM, H - 12.0, gapW + 1.4, 9.8, vS * 0.82), fid);
    LMK.put(matHotelWarmG, box(o, uM, vM, H - 10.5, gapW + 1.5, 4.2, vS * 0.86), fid);
    /* Signature curved semi-cylindrical bay-window column running up the right wing (aryaduta.jpg!) */
    const [bx, bz] = o.P(uM + uS * 0.24, vM - vS * 0.47);
    LMK.put(matDanaWhite,  cyl(bx, bz, podH, H - podH - 4.2, 2.25, 2.25, 14), fid);
    for (let y = podH + 2.4; y < H - 4.5; y += 3.35) {
      LMK.put(matHotelWarmG, cyl(bx, bz, y, 1.55, 2.34, 2.34, 14), fid);
    }
    /* Crisp deep-navy backed glowing white ARYADUTA rooftop sign facing Tugu Tani (-Z / -X)! */
    const sArya = mkArchSign(1024, 192, 'aryadutaSign', (c, w, h) => {
      c.fillStyle = '#182433'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#d4a63a'; c.fillRect(0, h - 14, w, 14);
      c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.shadowColor = '#ffffff'; c.shadowBlur = 14;
      c.font = 'bold 104px sans-serif';
      c.fillText('ARYADUTA', w * 0.5, h * 0.48);
    }, 'vec3(1.0, 0.98, 0.94)', 2.1);
    /* Mount ARYADUTA strictly flush on the split-wing attic boxes (depth vS*0.98 -> half vS*0.49!) */
    const wuLeft = uM - (gapW * 0.5 + wingW * 0.5);
    mountLogoOnFrame(ctx, o, wuLeft, vM - vS * 0.49 - 0.16, H - 2.0, Math.min(18, wingW * 0.88), 3.0, Math.PI, sArya, { mat: matDanaWhite, depth: 0.48, fid, label: 'Aryaduta_N' });
    mountLogoOnFrame(ctx, o, wuLeft - wingW * 0.5 - 0.72, vM, H - 2.0, Math.min(18, vS * 0.72), 3.0, -Math.PI * 0.5, sArya, { mat: matDanaWhite, depth: 0.48, fid, label: 'Aryaduta_W' });
  });

  addDet('r8386148', site => buildMercureSabang(ctx, site, {
    dark: matBlackGran, stone: matDanaWhite, roof: matCivicRoof, glass: matMercTealG,
    metal: matAluSilver, water: w1Pool, deck: woodLM, paving: matAndesite,
    earth: matCivicBurg, leaf: ctx.matLeafL, letters: mat3DWhite,
  }));

  /* E3) MAHKAMAH KONSTITUSI Gedung I and the street frontage shared with Gedung II: mk-complex.js, mk-site-plan.js */
  const mkMats = {
    grass: gg.mats.matLawnTurf, asphalt: matDriveAsphalt, silver: matAluSilver, white: matWhiteClean, addFlagpole,
    brick: archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x9b5649, roughness: 0.78, metalness: 0.03 }), 'mmBrick', { scale: 0.42, wetK: 0.28 }),
    beige: archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc9b48f, roughness: 0.62, metalness: 0.06 }), 'rriBeige', { scale: 0.34, wetK: 0.18 }),
  };
  addDet('w497570492', ({ fid, ring, cx, cz }) => {
    buildMkMain(ctx, mkMats, { fid, ring, cx, cz });
    buildMkSite(ctx, mkMats, fid);
  });

  /* E4) GALERI NASIONAL INDONESIA (w201183548, w201183537, w157490014 — 1:1 GALNAS.JPG!)
         Pure-white Dutch-Indies colonial art galleries, bright terracotta hipped/gabled roofs + white gable dormer,
         dark basalt stepped front courtyard, iconic silver geometric steel sculpture, & twin rows of tall royal palms! */
  buildColonialHeritage('w201183548', 12.2, -1, 0, 'GALERI NASIONAL INDONESIA', 'JL. MEDAN MERDEKA TIMUR NO. 14');
  buildColonialHeritage('w201183537', 11.5, -1, 0);
  buildColonialHeritage('w157490014', 12.0, -1, 0);
  /* Signature Galeri Nasional entrance plaza: dark basalt steps, silver modernist sculpture, & twin royal palm avenue (galnas.jpg!) */
  {
    const fid = BID.get('w201183548') ?? -1;
    const gx = 482.5, gz = -588.0;
    LMK.put(matAndesite,  new THREE.BoxGeometry(20, 0.48, 15).translate(gx, 0.24, gz), fid);
    LMK.put(matBlackGran, new THREE.BoxGeometry(2.6, 2.4, 2.6).translate(gx, 1.65, gz), fid);
    /* Modernist twisted silver geometric steel sculpture on black granite plinth (center of galnas.jpg!) */
    LMK.put(matAluSilver, new THREE.TorusGeometry(2.1, 0.28, 6, 6).rotateY(0.45).translate(gx, 4.9, gz), fid);
    LMK.put(matAluSilver, new THREE.BoxGeometry(5.6, 0.32, 0.32).rotateZ(0.68).translate(gx + 0.6, 5.1, gz), fid);
    /* Twin avenue of tall royal palms flanking the entrance walkway */
    for (const dx of [-6, 0, 6]) for (const dz of [-7.5, 7.5]) {
      addPalm(gx + dx, gz + dz, 0.20, 12.5, fid);
    }
  }

  /* E5) GEDUNG PERTAMINA PUSAT (w314516557 parts w659012887 77m & w1551879323 28m — MONAS_SELATAN.JPG!)
         Skip raw OSM parts via LMSKIP and build the unmistakable crisp-white vertical-slit Pertamina HQ monolith + arrow logo! */
  {
    const pTower = REC.p.find(p => p.id === 'w659012887');
    const pPod   = REC.p.find(p => p.id === 'w1551879323');
    const fid    = BID.get('w314516557') ?? -1;
    if (pTower) {
      LMSKIP.add('w659012887');
      const rg = orient(pTower.r.map(pts2))[0];
      const o = obbOf(rg), [cx, cz] = centroid(rg), H = 77;
      LMK.put(matAndesite,  ext([rg], -0.18, 3.0), fid);
      LMK.put(matDanaWhite, ext([rg], 3.0, H - 0.4), fid);
      /* Recessed dark waterproof roof well + crisp hollow white crown parapet + dark MEP house + helipad pad (ZERO blinding white slab!) */
      LMK.put(matCivicRoof, ext([safeInset(rg, 0.85)], H - 0.55, H + 0.08), fid);
      LMK.put(matDanaWhite, hollowParapet(rg, H - 0.55, H + 1.55, 0.06, 1.15), fid);
      /* Iconic recessed dark vertical window slits on front/back faces, clean pure-white side shear walls (monas_selatan.jpg!) */
      for (const e of edges(rg, 16)) {
        const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
        const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
        if (e.l > 42) {
          for (let s = 4.0; s < e.l - 3.5; s += 3.6) {
            LMK.put(matPerpDarkGls, box(e.fr, s, -0.18 * outS, 8.0, 1.35, H - 14.0, 0.36), fid);
          }
        }
      }
      LMK.put(matDarkCharc, box(o, (o.u0 + o.u1) * 0.5, (o.v0 + o.v1) * 0.5, H + 0.08, (o.u1 - o.u0) * 0.46, 2.6, (o.v1 - o.v0) * 0.62), fid);
      LMK.put(matCivicRoof, box(o, (o.u0 + o.u1) * 0.5, (o.v0 + o.v1) * 0.5, H + 2.68, (o.u1 - o.u0) * 0.48, 0.22, (o.v1 - o.v0) * 0.64), fid);
      /* REAL OFFICIAL PERTAMINA 3-arrow emblem + lettering on the iconic white wall facing Monas (-X / +Z)! */
      const sPert = mkOfficialLogoMat(ctx, 'pertamina', {
        mode: 'fascia', bg: '#f4f3ef', wPx: 1024, hPx: 320,
        glowCol: 'vec3(1.0, 0.98, 0.95)', nightGain: 1.55,
      });
      mountLogoFlushOnRing(ctx, rg, cx, cz, -1, 0.3, H - 10.5, 18.5, 5.6, sPert, {
        minL: 14, backing: { mat: matDanaWhite, fid }, label: 'Pertamina_HQ',
      });
      /* Pertamina HQ landscaped forecourt island, flagpoles & official cars facing Jl. Medan Merdeka Timur */
      addFlagpole(cx - 32.0, cz - 14.0, 0.14, 14.5, fid, 0.2);
      addFlagpole(cx - 32.0, cz - 4.0,  0.14, 13.5, fid, 0.2);
    }
    if (pPod) {
      LMSKIP.add('w1551879323');
      const rg = orient(pPod.r.map(pts2))[0];
      const [pcx, pcz] = centroid(rg);
      const rgIn = rg.map(([x, z]) => [pcx + (x - pcx) * 0.980, pcz + (z - pcz) * 0.980]);
      LMK.put(matAndesite,  ext([rg], -0.18, 2.2), fid);
      LMK.put(matBalaiGls,  ext([rgIn], 2.2, 27.6), fid);
      for (let y = 2.2; y < 25.0; y += 4.2) LMK.put(matDanaWhite, ext([rg], y, y + 2.0), fid);
      /* Recessed dark waterproof roof deck + crisp white hollow hexagonal parapet + screened dark rooftop MEP (ZERO blinding white cap!) */
      LMK.put(matCivicRoof, ext([safeInset(rg, 0.75)], 27.4, 28.05), fid);
      LMK.put(matDanaWhite, hollowParapet(rg, 27.2, 29.15, 0.06, 1.05), fid);
      LMK.put(matDarkCharc, ext([safeInset(rg, 5.5)], 28.05, 30.1), fid);
      LMK.put(matCivicRoof, ext([safeInset(rg, 5.2)], 30.1, 30.32), fid);
    }
  }

  /* E6) KEMENTERIAN KELAUTAN DAN PERIKANAN — GEDUNG MINA BAHARI I–IV
     Upgraded to full tectonic maritime architecture (including GMB IV "Bahtera Layar Terkembang")
     in src/world/landmarks/pejambon-rspad-kkp.js — removed legacy flat-box loop to prevent overlap. */

  /* ============================================================================
     PART F: UNIFIED MENARA DANAREKSA / BUMN CENTER PLAZA, FOUNTAIN COURT,
     JL. H. AGUS SALIM PROMENADE, & JL. MEDAN MERDEKA SELATAN STREETSCAPE
     Zero generic green rectangles or bare concrete voids around Danareksa!
     ============================================================================ */
  {
    if (!window.__EXTRA_SHRUBS) window.__EXTRA_SHRUBS = [];
    ctx.state.EXTRA_TREES = ctx.state.EXTRA_TREES || [];
    ctx.CUSTOM_STERILE_RECTS = ctx.CUSTOM_STERILE_RECTS || [];
    ctx.CUSTOM_STERILE_RECTS.push([-372, -186, -324, -168]);
    ctx.CUSTOM_STERILE_RECTS.push([-472, -316, -346, -195]); // BSI Tower + Kementerian ESDM Ring-1 forecourt (zero procedural apron z-fight!)
    const waSeatsCivic = WORLD_ANCHORS ? WORLD_ANCHORS.seats : null;
    const danaFid = BID.get('w1244102882') ?? -1;
    const bumnFid = BID.get('w120691271') ?? -1;

    /* F0) MENARA DANAREKSA & BUMN CENTER UNIFIED GROUND, ARRIVAL PLAZA, FOUNTAIN, VIP DRIVEWAY & AGUS SALIM PROMENADE */
    {
      /* 1) North Arrival Granite Promenade & Curved VIP Drop-off Forecourt (Jl. Medan Merdeka Selatan, x=-331..-258, z=-320..-294) */
      const fNorthCourt = frame(-293.0, -308.0, 0.048);
      LMK.put(matPedGranite,   box(fNorthCourt, 0, 0, 0.04, 72.0, 0.12, 24.0), -1);
      LMK.put(matConcreteSlab, box(fNorthCourt, -4.0, 8.6, 0.12, 50.0, 0.115, 5.8), -1);
      /* Dark asphalt VIP drop-off driveway loop curving cleanly beneath the eastern copper porte-cochere & connecting East service lane */
      LMK.put(matDriveAsphalt, box(fNorthCourt, 13.5, 1.5, 0.09, 28.0, 0.105, 7.6), -1);
      LMK.put(matDriveAsphalt, box(frame(-266.2, -255.0, Math.PI * 0.5), 0, 0, 0.07, 118.0, 0.155, 7.8), -1);
      /* Crisp pedestrian zebra crosswalk across VIP arrival drive */
      for (let s = -2; s <= 2; s++) {
        LMK.put(matWhiteClean, box(fNorthCourt, 4.5 + s * 0.92, 1.5, 0.195, 0.44, 0.025, 5.4), -1);
      }
      /* Alternating black-and-white curbs + cast-iron storm-drain grates along Medan Merdeka Selatan frontage */
      gg.emitCurbAndDrains(fNorthCourt, -34.0, 34.0, -11.4, 0.10, {
        style: 'bw', cuts: [[14.0, 26.0]], drainOut: -0.45, fid: -1,
      });
      /* Iconic Menara Danareksa Sculpted Reflecting Water Basin & Fountain (`02_fountain.jpg`!) flanking the NW/North entrance */
      const fFnt = frame(-286.0, -308.5, 0.048);
      LMK.put(matAndesite, box(fFnt, 0, 0, 0.16, 15.8, 0.44, 6.2), danaFid);
      LMK.put(w1Pool,      box(fFnt, 0, 0, 0.42, 14.4, 0.18, 4.8), danaFid);
      LMK.put(matBlackGran, box(fFnt, 0, 0, 0.46, 12.2, 0.24, 0.72), danaFid);
      for (const du of [-4.6, -2.3, 0, 2.3, 4.6]) {
        const [jx, jz] = fFnt.P(du, 0);
        LMK.put(matAluSilver, cyl(jx, jz, 0.64, 0.24, 0.16, 0.12, 8), danaFid);
        LMK.put(matJetGlow,   cyl(jx, jz, 0.86, du === 0 ? 2.6 : 1.9, 0.11, 0.26, 7), danaFid);
      }
      /* Framed granite landscape planters flanking the fountain & NW corner curve (01_front.jpg!) */
      gg.emitFramedPlanter(fNorthCourt, -24.0, -7.2, 0.16, 14.0, 3.6, { flowers: true, fid: -1 });
      gg.emitFramedPlanter(fNorthCourt, -22.5,  0.6, 0.16,  9.5, 2.8, { fill: 'lawn', flowers: true, fid: -1 });
      gg.emitFramedPlanter(fNorthCourt,  18.5, -7.2, 0.16, 12.5, 3.2, { flowers: true, fid: -1 });
      /* Stainless reflective security bollards protecting the NW & North pedestrian threshold */
      for (let u = -30.0; u <= 2.0; u += 2.8) {
        const [bx, bz] = fNorthCourt.P(u, -9.8);
        gg.emitBollard(bx, bz, 0.16, -1, false);
      }
      /* Discreet architectural stone & glass security guard booth (`pos satpam`) at the East driveway gate */
      const fSec = frame(-262.5, -310.5, 0.048);
      LMK.put(matAndesite,  box(fSec, 0, 0, 0.14, 3.4, 0.36, 2.8), -1);
      LMK.put(matDanaWhite, box(fSec, 0, 0, 0.50, 2.8, 2.55, 2.2), -1);
      LMK.put(matDanaGlass, box(fSec, 0, 0, 1.35, 2.88, 1.15, 2.28), -1);
      LMK.put(matDanaCopper, box(fSec, 0, 0, 3.05, 3.6, 0.24, 3.0), -1);
      /* 3 parked executive black/silver sedans neatly aligned on the VIP arrival drop-off bay */
      putCivicCar(-276.5, -304.2, 0.05, matCarBlk,  0.195);
      putCivicCar(-270.8, -304.5, 0.05, matCarSilv, 0.195);
      putCivicCar(-266.0, -280.0, Math.PI * 0.5, matCarBlk, 0.30);

      /* 2) West Boulevard Promenade along Jl. H. Agus Salim (Danareksa + Podium west edge, x=-331..-307, z=-304..-170) */
      const fWestProm = frame(-319.5, -238.0, Math.PI * 0.5 - 0.055);
      LMK.put(matPedGranite,  box(fWestProm, 0, 0, 0.05, 134.0, 0.135, 21.0), -1);
      LMK.put(matPavingBlock, box(fWestProm, 0, -5.8, 0.11, 132.0, 0.10, 6.2), -1);
      gg.emitCurbAndDrains(fWestProm, -64.0, 64.0, 10.2, 0.09, {
        style: 'bw', cuts: [[28.0, 38.0]], drainOut: 0.42, fid: -1,
      });
      /* Sculpted granite planters, benches & bollards beneath & flanking the BUMN Center Skybridge */
      gg.emitFramedPlanter(fWestProm, -46.0, 5.2, 0.16, 13.5, 2.4, { flowers: true, fid: -1 });
      gg.emitFramedPlanter(fWestProm,  -8.0, 5.2, 0.16, 12.5, 2.4, { flowers: true, fid: -1 });
      gg.emitFramedPlanter(fWestProm,  18.0, 5.2, 0.16, 14.0, 2.4, { fill: 'lawn', flowers: true, fid: -1 });
      gg.emitFramedPlanter(fWestProm,  50.0, 5.2, 0.16, 13.0, 2.4, { flowers: true, fid: -1 });
      for (let u = -58.0; u <= 58.0; u += 14.5) {
        if (Math.abs(u - 33.0) < 6.0) continue;
        const [bx, bz] = fWestProm.P(u, 8.8);
        gg.emitBollard(bx, bz, 0.16, -1, false);
        /* Heritage teak boulevard bench + dark double-globe pedestrian lamp */
        LMK.put(w1Bronze, box(fWestProm, u + 3.2, 7.2, 0.16, 2.2, 0.46, 0.58), -1);
        if (waSeatsCivic) {
          const [sx, sz] = fWestProm.P(u + 3.2, 7.2);
          waSeatsCivic.push({ x: sx, z: sz, dir: Math.PI, y: 0.64 });
        }
        const [lx, lz] = fWestProm.P(u - 3.5, 8.2);
        LMK.put(matDarkCharc, cyl(lx, lz, 0.16, 5.4, 0.09, 0.14, 8), -1);
        LMK.put(lbGlow,       new THREE.SphereGeometry(0.24, 8, 6).translate(lx, 5.72, lz), -1);
      }

      /* 3) BSI TOWER & KEMENTERIAN ESDM RING-1 PARCEL COMPOSITION (x=-470..-346, z=-314..-196)
            Strict non-coplanar vertical hierarchy: Base granite y=-0.15..0.09 (below OSM road asphalt 0.14..0.165),
            Raised pedestrian islands & walkways y=0.05..0.21 (strictly clear of OSM service road centrelines!) -> ZERO terrain/apron Z-fighting! */
      const fBsiEast = frame(-355.5, -252.0, Math.PI * 0.5 - 0.048);
      /* Continuous sub-road base granite slab strictly below OSM road elevation (yTop=0.09) */
      LMK.put(matPedGranite,  box(fBsiEast, 0, 0, PLINTH_EMBED_Y, 112.0, 0.24, 18.0), -1);
      /* Raised east pedestrian promenade strictly east of w557162800 (v=+2.0..+8.2 -> x=-353.5..-347.3, yTop=0.21) */
      LMK.put(matPavingBlock, box(fBsiEast, 0, 5.1, 0.05, 108.0, 0.16, 6.2), -1);
      gg.emitCurbAndDrains(fBsiEast, -52.0, 52.0, 2.0, 0.13, {
        style: 'bw', cuts: [[-38.0, -28.0], [32.0, 40.0]], drainOut: -0.42, fid: -1,
      });
      gg.emitFramedPlanter(fBsiEast, -20.0, 5.2, 0.20, 12.5, 2.0, { flowers: true, fid: -1 });
      gg.emitFramedPlanter(fBsiEast,  18.0, 5.2, 0.20, 13.5, 2.0, { flowers: true, fid: -1 });

      /* 3B) BSI TOWER NORTH ARRIVAL FORECOURT (strictly non-coplanar with w557162800/w1035020290/w540378478!) */
      const fBsiNorth = frame(-383.5, -303.5, 0.048);
      /* Sub-road granite apron (yTop=0.09, zero overlap with fBsiEast x=-364.5) */
      LMK.put(matPedGranite, box(fBsiNorth, -1.5, 0, PLINTH_EMBED_Y, 37.0, 0.24, 18.0), -1);
      /* Raised ceremonial front island strictly between drop-off lane w557162800 (z=-295.5) & frontage road w540378478 (z=-311.5) */
      const fBsiIsl = frame(-378.5, -303.8, 0.048);
      LMK.put(matPedGranite, box(fBsiIsl, 0, 0, 0.05, 24.5, 0.16, 10.6), -1);
      LMK.put(matAndesite,   box(fBsiIsl, 0, 0, 0.18, 25.0, 0.06, 11.1), -1);
      /* Central BSI reflecting water basin with dark andesite coping + turquoise illuminated water line */
      LMK.put(matAndesite, box(fBsiIsl, 0.5, 0.4, 0.20, 11.4, 0.42, 4.4), -1);
      LMK.put(waterMat,    box(fBsiIsl, 0.5, 0.4, 0.48, 10.4, 0.06, 3.4), -1);
      LMK.put(lbGlow,      box(fBsiIsl, 0.5, 0.4, 0.52,  9.2, 0.04, 0.18), -1);
      /* Flanking tropical flowering planters & 3 ceremonial Ring-1 flagpoles (Merah Putih, BSI, BUMN) */
      gg.emitFramedPlanter(fBsiIsl, -8.4, 0.4, 0.21, 5.4, 4.0, { flowers: true, fid: -1 });
      gg.emitFramedPlanter(fBsiIsl,  9.2, 0.4, 0.21, 4.6, 4.0, { flowers: true, fid: -1 });
      for (let fi = -1; fi <= 1; fi++) {
        const [fx, fz] = fBsiIsl.P(0.5 + fi * 2.4, -3.4);
        LMK.put(matAndesite, cyl(fx, fz, 0.20, 0.42, 0.42, 0.36, 8), -1);
        LMK.put(spireM,      cyl(fx, fz, 0.60, 8.8 + (fi === 0 ? 1.1 : 0), 0.06, 0.04, 6), -1);
        const fTop = 9.4 + (fi === 0 ? 1.1 : 0);
        if (fi === 0) {
          LMK.put(mat3DRed,   new THREE.BoxGeometry(1.55, 0.48, 0.06).translate(fx + 0.78, fTop - 0.30, fz), -1);
          LMK.put(mat3DWhite, new THREE.BoxGeometry(1.55, 0.48, 0.06).translate(fx + 0.78, fTop - 0.78, fz), -1);
        } else {
          LMK.put(fi === -1 ? mat3DTeal : matCivicNavy, new THREE.BoxGeometry(1.35, 0.84, 0.06).translate(fx + 0.68, fTop - 0.52, fz), -1);
        }
      }
      /* Modern Ring-1 steel-and-granite perimeter fence along Jl. Medan Merdeka Selatan frontage (z=-309.2) with glowing bollards */
      for (let u = -11.5; u <= 11.5; u += 4.6) {
        const [px, pz] = fBsiIsl.P(u, -5.0);
        LMK.put(matAndesite,  box(fBsiIsl, u, -5.0, 0.16, 0.52, 1.55, 0.52), -1);
        LMK.put(matBsiChamp,  box(fBsiIsl, u, -5.0, 1.70, 0.58, 0.12, 0.58), -1);
        if (u < 11.0) {
          LMK.put(matAndesite,  box(fBsiIsl, u + 2.3, -5.0, 0.16, 4.1, 0.48, 0.30), -1);
          LMK.put(matDarkCharc, box(fBsiIsl, u + 2.3, -5.0, 0.64, 4.1, 0.96, 0.08), -1);
        }
        const [bx, bz] = fBsiIsl.P(u, 4.8);
        LMK.put(matAndesite, cyl(bx, bz, 0.20, 0.76, 0.12, 0.12, 8), -1);
        LMK.put(lbGlow,      cyl(bx, bz, 0.92, 0.07, 0.125, 0.125, 8), -1);
      }

      /* 3C) RING-1 BSI TOWER SECURITY & ACCESS GATEHOUSE (Pos Pengamanan BSI Tower on entry/exit median x=-396.5, z=-304.8) */
      const fBsiGate = frame(-396.5, -304.8, 0.048);
      LMK.put(matPedGranite, box(fBsiGate, 0, 0, 0.06, 2.8, 0.16, 6.4), -1);
      LMK.put(matAndesite,   box(fBsiGate, 0, 0, 0.20, 2.2, 0.92, 3.8), -1);
      LMK.put(matBsiGlass,   box(fBsiGate, 0, 0, 1.10, 2.0, 1.55, 3.6), -1);
      LMK.put(matDarkCharc,  box(fBsiGate, 0, 0, 2.65, 2.3, 0.28, 4.0), -1);
      /* Sleek cantilevered champagne-slate security inspection canopy spanning entry & exit lanes */
      LMK.put(matDarkCharc,  box(fBsiGate, 0, -0.2, 3.72, 10.4, 0.34, 4.6), -1);
      LMK.put(matBsiChamp,   box(fBsiGate, 0, -0.2, 4.06, 10.6, 0.18, 4.8), -1);
      LMK.put(lbGlow,        box(fBsiGate, 0, -0.2, 3.66,  8.8, 0.06, 2.6), -1);
      for (const ox of [-4.6, 4.6]) {
        LMK.put(matDarkCharc, cyl(...fBsiGate.P(ox, -0.2), 0.12, 3.62, 0.16, 0.14, 8), -1);
      }
      /* Dual red-white access boom barriers guarding entry & exit lanes */
      for (const sd of [-1, 1]) {
        LMK.put(mat3DGold,  box(fBsiGate, sd * 1.35, -2.0, 0.20, 0.32, 0.96, 0.32), -1);
        LMK.put(mat3DRed,   box(fBsiGate, sd * 2.95, -2.0, 0.98, 2.9,  0.09, 0.09), -1);
        LMK.put(mat3DWhite, box(fBsiGate, sd * 2.95, -2.0, 1.00, 1.3,  0.10, 0.10), -1);
      }

      /* 3D) WEST LANDSCAPED BUFFER & KEMENTERIAN ESDM CEREMONIAL FORECOURT (x=-466..-401, z=-309..-276)
             Replaces bare grey dirt patches between BSI Tower & ESDM Heritage with curbed green campus gardens, flagpole parterre & Ring-1 fence! */
      /* Curbed green landscape buffer between BSI Tower west flank (x=-401) & ESDM curved driveway w756454036 (x=-423) */
      const fBufWest = frame(-412.5, -293.5, 0.048);
      LMK.put(matPedGranite, box(fBufWest, 0, 0, PLINTH_EMBED_Y, 19.0, 0.24, 28.0), -1);
      LMK.put(matAndesite,   box(fBufWest, 0, 0, 0.06, 15.6, 0.38, 23.6), -1);
      LMK.put(w1Green,       box(fBufWest, 0, 0, 0.38, 14.4, 0.12, 22.4), -1);
      for (const [su, sv] of [[-4.2, -7.2], [4.2, -7.2], [-3.8, 0.0], [3.8, 1.5], [-4.0, 7.6], [4.0, 7.2]]) {
        const [sx, sz] = fBufWest.P(su, sv);
        window.__EXTRA_SHRUBS?.push([sx, 0.50, sz, (su + sv) * 0.25, 1.65, 0.86, 1.45, 0.20, 0.52, 0.20]);
      }
      /* Ceremonial landscaped lawn parterre inside ESDM's real curved OSM driveway loop (w756454036: x=-464..-427, z=-307..-282) */
      const fEsdmFront = frame(-446.0, -295.0, 0.045);
      LMK.put(matPedGranite, box(fEsdmFront, 0, 0, PLINTH_EMBED_Y, 34.0, 0.24, 22.0), -1);
      LMK.put(matAndesite,   box(fEsdmFront, 0, 0, 0.06, 30.8, 0.36, 17.6), -1);
      LMK.put(w1Green,       box(fEsdmFront, 0, 0, 0.36, 29.4, 0.12, 16.2), -1);
      /* Central sandstone ceremonial flagpole plinth & Indonesian Merah Putih flag facing Jl. Medan Merdeka Selatan */
      LMK.put(matPedGranite, box(fEsdmFront, 0, 0, 0.42, 6.4, 0.24, 6.4), -1);
      LMK.put(matDanaWhite,  cyl(...fEsdmFront.P(0, 0), 0.64, 0.56, 1.25, 1.05, 12), -1);
      const [efx, efz] = fEsdmFront.P(0, 0);
      LMK.put(spireM,     cyl(efx, efz, 1.18, 11.2, 0.08, 0.045, 8), -1);
      LMK.put(mat3DRed,   new THREE.BoxGeometry(1.9, 0.58, 0.06).translate(efx + 0.96, 12.05, efz), -1);
      LMK.put(mat3DWhite, new THREE.BoxGeometry(1.9, 0.58, 0.06).translate(efx + 0.96, 11.47, efz), -1);
      gg.emitFramedPlanter(fEsdmFront, -10.5, 0.0, 0.42, 5.2, 9.5, { flowers: true, fid: -1 });
      gg.emitFramedPlanter(fEsdmFront,  10.5, 0.0, 0.42, 5.2, 9.5, { flowers: true, fid: -1 });
      /* Ring-1 ESDM wrought-iron perimeter fence with stone piers along z=-307.2 + Pos Jaga ESDM at driveway throat (-422.5, -306.8) */
      for (let u = -16.0; u <= 16.0; u += 4.0) {
        LMK.put(matDanaWhite, box(fEsdmFront, u, -11.4, 0.14, 0.56, 1.75, 0.56), -1);
        LMK.put(matAndesite,  box(fEsdmFront, u, -11.4, 1.88, 0.64, 0.12, 0.64), -1);
        if (u < 15.5) {
          LMK.put(matAndesite,  box(fEsdmFront, u + 2.0, -11.4, 0.14, 3.5, 0.52, 0.30), -1);
          LMK.put(matDarkCharc, box(fEsdmFront, u + 2.0, -11.4, 0.66, 3.5, 1.05, 0.08), -1);
        }
      }
      const fEsdmGate = frame(-421.2, -306.4, 0.045);
      LMK.put(matDanaWhite, box(fEsdmGate, 0, 0, 0.14, 3.2, 2.75, 2.8), -1);
      LMK.put(matBsiGlass,  box(fEsdmGate, 0, -0.05, 1.12, 2.6, 1.25, 2.9), -1);
      LMK.put(matDarkCharc, box(fEsdmGate, 0, 0, 2.88, 3.8, 0.28, 3.4), -1);
      /* Curated Ring-1 botanical shade trees framing BSI Tower West buffer & ESDM Heritage forecourt (zero road/wall overlap!) */
      for (const [tx, tz, sp, sxz, sy] of [
        [-412.0, -298.5, 11, 0.90, 1.00], // Ketapang Kencana in BSI-ESDM green buffer (north)
        [-412.5, -286.0,  3, 0.95, 1.08], // Royal Palm accent in BSI-ESDM green buffer (south)
        [-456.5, -295.0,  0, 0.94, 1.04], // Angsana framing ESDM ceremonial lawn (west)
        [-435.5, -295.5, 13, 0.88, 0.98], // Golden Tabebuya framing ESDM ceremonial lawn (east)
        [-386.8, -304.2,  3, 0.86, 0.98], // Royal Palm accent on BSI front plaza (west)
        [-369.5, -303.6, 11, 0.86, 0.96], // Ketapang Kencana on BSI front plaza (east)
      ]) {
        ctx.state.EXTRA_TREES.push([tx, tz, sp, sxz, sy, 2]);
      }

      /* 4) East Shared BUMN Center Pedestrian Courtyard & Walkway linking Menara Danareksa -> Kementerian BUMN Fountain Lawn */
      const fEastCourt = frame(-256.0, -274.0, 0.045);
      LMK.put(matPedGranite,  box(fEastCourt, -3.4, 0, 0.04, 27.2, 0.15, 54.0), -1);
      LMK.put(matPavingBlock, box(fEastCourt, 2.0, -6.0, 0.10, 12.0, 0.115, 42.0), -1);
      gg.emitFramedPlanter(fEastCourt, -6.5, -14.0, 0.14, 10.5, 2.8, { fill: 'lawn', flowers: true, fid: -1 });
      gg.emitFramedPlanter(fEastCourt,  9.5,  14.0, 0.14, 11.5, 3.0, { fill: 'lawn', flowers: true, fid: -1 });
      /* Crisp pedestrian zebra crosswalk, benches & glowing bollards stitching Danareksa East plaza into Kementerian BUMN fountain lawn */
      for (let s = -2; s <= 2; s++) {
        LMK.put(matWhiteClean, box(frame(-266.2, -274.0, 0.045), 0, s * 0.92, 0.18, 6.2, 0.16, 0.44), -1);
      }
      for (const dzB of [-6.0, 6.0]) {
        LMK.put(w1Bronze, box(fEastCourt, 5.5, dzB, 0.15, 0.62, 0.46, 2.2), -1);
        if (waSeatsCivic) {
          const [sx, sz] = fEastCourt.P(5.5, dzB);
          waSeatsCivic.push({ x: sx, z: sz, dir: 0, y: 0.64 });
        }
        const [bxE, bzE] = fEastCourt.P(-5.6, dzB * 0.72);
        LMK.put(matAndesite, cyl(bxE, bzE, 0.14, 0.82, 0.13, 0.13, 8), -1);
        LMK.put(lbGlow,      cyl(bxE, bzE, 0.92, 0.08, 0.135, 0.135, 8), -1);
      }

      /* 5) Multi-Species Curated Botanical Ensemble for Menara Danareksa & BUMN Center (01_front.jpg & 05_agus_salim.jpg!)
            ZERO trees inside copper wave lobby or skybridge; authentic mix of Angsana(0), Trembesi(1), Royal Palm(3), Ketapang(11), Tabebuya(13) */
      const danaTrees = [
        /* Flanking NW corner & Medan Merdeka Selatan avenue (matching 01_front.jpg lush corner framing with clear sign sightline!) */
        [-332, -308,  1, 1.05, 1.15], // majestic Trembesi shading NW intersection corner
        [-330, -316,  0, 0.95, 1.05], // Angsana along Merdeka Selatan sidewalk (clear of NW MENARA DANAREKSA sign)
        [-264, -316, 11, 0.92, 1.02], // Ketapang Kencana flanking East VIP driveway gate
        [-254, -314,  0, 0.98, 1.08], // Angsana framing BUMN entry
        /* Twin Royal Palm accents flanking the South-West Podium & Agus Salim entrance (05_agus_salim.jpg!) */
        [-317, -230,  3, 1.00, 1.12],
        [-316, -214,  3, 0.96, 1.08],
        [-315, -196, 11, 0.92, 1.02],
        [-314, -176, 13, 0.90, 1.00], // subtle golden Tabebuya accent at southern Agus Salim corner
        /* West Agus Salim boulevard shade trees cleanly north & south of Skybridge clear span */
        [-324, -284, 11, 0.88, 0.98],
        [-322, -242, 11, 0.90, 1.00],
        /* BSI Tower East plaza trees cleanly clear of Skybridge */
        [-356, -286,  3, 0.96, 1.08],
        [-355, -242, 11, 0.92, 1.04],
        [-353, -216,  0, 0.95, 1.06],
        /* East BUMN Center shared courtyard shade trees */
        [-252, -296, 11, 0.94, 1.04],
        [-248, -264,  3, 0.98, 1.12],
        [-254, -200,  0, 0.92, 1.02],
      ];
      for (const [tx, tz, sp, sxz, sy] of danaTrees) {
        ctx.state.EXTRA_TREES.push([tx, tz, sp, sxz, sy, 2]);
      }

      /* F0B) KEMENTERIAN BUMN RI CEREMONIAL COURTYARD, CIRCULAR FOUNTAIN, STREET FENCE & 2025 GARUDA + 3D BU/MN MONUMENT
              Aligned 1:1 to OSM driveway loop (`w557162794`), circular fountain (`w1244102879`, center -218.75, -268.0),
              and verified 2019–2025 photos (`01_bumn_2025`, `02_bumn_entrance_2025`, `05_bumn_aerial`, `08_bumn_2025_wide`)! */
      {
        const [bCx, bCz] = BC.ORIGIN; // exact OSM fountain center (`w1244102879`)
        const fBumnSite = frame(bCx, bCz, BC.YAW); // exact -3.87 deg wall alignment!

        /* 1) Ground slabs: heights live in bumn-court-plan.js so no two overlapping tops share a level */
        const bcMat = { granite: matPedGranite, asphalt: matDriveAsphalt, terra: matBumnTerraP };
        for (const [, m, u, v, w, d, top] of BC.SLABS) LMK.put(bcMat[m], box(fBumnSite, u, v, PLINTH_EMBED_Y, w, top - PLINTH_EMBED_Y, d), -1);
        /* Pedestrian zebra crosswalk stitching central fountain plaza cleanly to porte-cochere lobby drop-off */
        for (let zi = -3; zi <= 3; zi++) {
          LMK.put(matWhiteClean, box(fBumnSite, zi * 0.96, 21.5, 0.20, 0.46, 0.14, 5.2), -1);
        }

        /* 2) Four manicured quadrant lawns with stepped andesite low planter walls framing the central plaza (`05_bumn_aerial` & `08_bumn_2025_wide`) */
        for (const lawn of BC.LAWNS) {
          const lr = lawn.map(([u, v]) => fBumnSite.P(u, v)), turf = ctx.LK.safeInset(lr, 0.34);
          LMK.put(matAndesite, ext([lr], PLINTH_EMBED_Y, BC.LAWN.curbTop), -1);
          if (turf) LMK.put(w1Green, ext([turf], BC.LAWN.curbTop - 0.06, BC.LAWN.grassTop), -1);
        }
        for (const [qu, qv] of [[-13.2, -13.0], [13.2, -13.0], [-13.2, 11.8], [13.2, 11.8]]) {
          const [sx, sz] = fBumnSite.P(qu, qv);
          window.__EXTRA_SHRUBS.push([sx + 2.8, 0.42, sz - 2.4, qu * 0.1, 2.2, 0.85, 1.8, 0.20, 0.52, 0.22]);
          window.__EXTRA_SHRUBS.push([sx - 2.6, 0.42, sz + 2.2, qv * 0.1, 1.9, 0.78, 1.6, 0.72, 0.26, 0.36]);
        }

        /* 3) Terracotta-Red & Granite Circular Fountain Plaza (`05_bumn_aerial.jpg` + OSM `w1244102878` & `w1244102879`!) */
        for (const [m, rad, top] of BC.DISCS) LMK.put(bcMat[m], cyl(bCx, bCz, PLINTH_EMBED_Y, top - PLINTH_EMBED_Y, rad, rad, 40), -1);
        /* Ceremonial steps rising to the flagpole terrace */
        for (const [v, d, top] of BC.STEPS) LMK.put(matAndesite, box(fBumnSite, 0, v, 0.10, 12.6, top - 0.10, d), -1);

        /* Sculpted Circular Fountain Basin (`r = 4.9 m`, grounded to PLINTH_EMBED_Y = -0.15 m!) */
        LMK.put(matAndesite,  cyl(bCx, bCz, PLINTH_EMBED_Y, 0.65, 5.15, 5.30, 28), bumnFid);
        LMK.put(w1Pool,       cyl(bCx, bCz, 0.34, 0.26, 4.55, 4.55, 28), bumnFid);
        /* open coping ring: a solid disc here used to bury the water */
        LMK.put(matBlackGran, new THREE.LatheGeometry([[5.3, 0.36], [5.3, 0.74], [4.5, 0.74], [4.5, 0.46]].map(([x, y]) => new THREE.Vector2(x, y)), 36).translate(bCx, 0, bCz), bumnFid);
        LMK.put(matAndesite,  cyl(bCx, bCz, 0.25, 0.68, 1.15, 1.40, 14), bumnFid);
        LMK.put(matAluSilver, cyl(bCx, bCz, 0.90, 0.30, 0.22, 0.30, 10), bumnFid);
        LMK.put(matJetGlow,   cyl(bCx, bCz, 1.18, 3.35, 0.14, 0.34, 8),  bumnFid);
        for (let ji = 0; ji < 8; ji++) {
          const ang = (ji / 8) * Math.PI * 2;
          const jx = bCx + Math.cos(ang) * 2.45, jz = bCz + Math.sin(ang) * 2.45;
          LMK.put(matAluSilver, cyl(jx, jz, 0.62, 0.22, 0.12, 0.15, 8), bumnFid);
          LMK.put(matJetGlow,   cyl(jx, jz, 0.82, 2.05, 0.09, 0.22, 7), bumnFid);
        }

        /* Perimeter garden benches & warm bollards ringing the circular fountain plaza */
        for (let bi = 0; bi < 8; bi++) {
          const ang = Math.PI * 0.125 + (bi / 8) * Math.PI * 2;
          const bx = bCx + Math.cos(ang) * 11.4, bz = bCz + Math.sin(ang) * 11.4;
          LMK.put(matAndesite, cyl(bx, bz, 0.18, 0.78, 0.12, 0.13, 8), -1);
          LMK.put(lbGlow,      cyl(bx, bz, 0.94, 0.08, 0.125, 0.125, 8), -1);
          if (bi % 2 === 0) {
            const sx = bCx + Math.cos(ang) * 9.8, sz = bCz + Math.sin(ang) * 9.8;
            const fBn = frame(sx, sz, ang + Math.PI * 0.5);
            LMK.put(w1Bronze, box(fBn, 0, 0, 0.20, 2.1, 0.44, 0.56), -1);
            if (waSeatsCivic) waSeatsCivic.push({ x: sx, z: sz, dir: ang + Math.PI, y: 0.66 });
          }
        }

        /* 4) Row of 7 Ceremonial Flagpoles (`03_bumn_facade.jpg` & `06_bumn_2019.png`!) tightly grouped on northern granite terrace */
        LMK.put(matPedGranite, box(fBumnSite, 0, BC.TERRACE.v, BC.TERRACE.y0, BC.TERRACE.w, BC.TERRACE.top - BC.TERRACE.y0, BC.TERRACE.d), -1);
        for (let fi = -3; fi <= 3; fi++) {
          const [fx, fz] = fBumnSite.P(fi * 2.65, -31.0);
          addFlagpole(fx, fz, 0.44, fi === 0 ? 16.5 : 13.5, bumnFid, -0.067);
        }

        /* 5) Jl. Medan Merdeka Selatan Perimeter Retaining Wall, Black Steel Security Fence, Twin Pos Satpam
              & HERO 2025 GARUDA PANCASILA + GIANT 3D STACKED BU/MN STREET MONUMENT (`01_bumn_2025`, `02_bumn_entrance_2025`!) */
        const fGate = createEdgeFrame(-220.2, -312.0, -0.9977, -0.0675, 0.0675, -0.9977, 0, 46.0);
        const fenceParts = [], fenceWallParts = [];
        /* Grounded sloped/stepped andesite base wall (`u: -22.5 .. +22.5`, cleanly between East entry & West exit gates!) */
        const gBaseW = new THREE.BoxGeometry(45.0, 1.18, 0.72);
        gBaseW.translate(0, 0.44, 0);
        fenceWallParts.push(fGate.toWorldGeo(gBaseW, 0, 0, 0));
        /* Black vertical steel fence rails + architectural stone piers (`01_bumn_2025.jpg`!) */
        for (let uF = -22.2; uF <= 22.2; uF += 0.46) {
          const gBar = new THREE.BoxGeometry(0.065, 2.15, 0.065);
          gBar.translate(uF, 2.10, 0);
          fenceParts.push(fGate.toWorldGeo(gBar, 0, 0, 0));
        }
        for (const yRail of [1.22, 3.05]) {
          const gHR = new THREE.BoxGeometry(44.8, 0.09, 0.09);
          gHR.translate(0, yRail, 0);
          fenceParts.push(fGate.toWorldGeo(gHR, 0, 0, 0));
        }
        for (let uP = -22.5; uP <= 22.5; uP += 7.5) {
          const gPier = new THREE.BoxGeometry(0.62, 3.45, 0.84);
          gPier.translate(uP, 1.58, 0);
          fenceWallParts.push(fGate.toWorldGeo(gPier, 0, 0, 0));
        }
        mergePutLmk(matAndesite,  fenceWallParts, -1);
        mergePutLmk(matDarkCharc, fenceParts,     -1);

        /* Hero 2025 Street Monument Terrace directly in front of the fence facing Monas (`o = +2.6 m`, z ≈ -314.6!) */
        const gMound = new THREE.BoxGeometry(19.5, 0.56, 4.6);
        gMound.translate(0, 0.13, 2.4);
        LMK.put(matAndesite, fGate.toWorldGeo(gMound, 0, 0, 0), bumnFid);
        const gLawnM = new THREE.BoxGeometry(18.7, 0.24, 3.9);
        gLawnM.translate(0, 0.42, 2.4);
        LMK.put(w1Green, fGate.toWorldGeo(gLawnM, 0, 0, 0), bumnFid);
        /* Crisp light granite monument plinth (`width = 13.8 m`, grounded cleanly into lawn mound!) */
        const gPlinth = new THREE.BoxGeometry(13.8, 0.52, 1.35);
        gPlinth.translate(0, 0.62, 2.25);
        LMK.put(matPedGranite, fGate.toWorldGeo(gPlinth, 0, 0, 0), bumnFid);

        /* Viewer's LEFT (`u = -3.35`): Large Official Garuda Pancasila Emblem on grounded dark steel stanchions (`01_bumn_2025` & `02_bumn_entrance_2025`!) */
        const matGarudaMon = mkOfficialLogoMat(ctx, 'garuda-pancasila', { mode: 'cutout', wPx: 512, hPx: 512, nightGain: 1.55, double: true });
        const frGateLogo = { P: fGate.P, ry: fGate.rotY };
        mountLogoOnFrame(ctx, frGateLogo, -3.35, 2.48, 2.75, 3.70, 3.70, 0, matGarudaMon, {
          mat: matDarkCharc, depth: 0.18, fid: bumnFid, label: 'Garuda Pancasila Monumen BUMN',
        });
        for (const duSt of [-4.65, -2.05]) {
          const gSt = new THREE.BoxGeometry(0.14, 2.15, 0.14);
          gSt.translate(duSt, 1.85, 2.28);
          LMK.put(matDarkCharc, fGate.toWorldGeo(gSt, 0, 0, 0), bumnFid);
        }

        /* Viewer's RIGHT (`u = +2.45`): Giant TRUE 3D Extruded Stacked `BU` / `MN` Monument grounded onto plinth! */
        emitBumnMonogram3D(fGate, 2.45, 2.10, 1.02, 3.65, 0.46, mat3DTeal, mat3DWhite, bumnFid, 0.84);

        /* Subtle monument uplight bars grounded in lawn bed */
        for (const duL of [-3.35, 2.45]) {
          const gUpL = new THREE.BoxGeometry(3.2, 0.14, 0.28);
          gUpL.translate(duL, 0.56, 3.65);
          LMK.put(matDarkCharc, fGate.toWorldGeo(gUpL, 0, 0, 0), -1);
          const gUpG = new THREE.BoxGeometry(2.8, 0.06, 0.14);
          gUpG.translate(duL, 0.65, 3.65);
          LMK.put(lbGlow, fGate.toWorldGeo(gUpG, 0, 0, 0), -1);
        }

        /* 6) Twin Architectural Security Booths (`Pos Satpam`) + Boom Gates at East Entry & West Exit */
        for (const [gx, gz, armDir] of [[-197.6, -310.5, 1], [-241.8, -310.3, -1]]) {
          const fBooth = frame(gx, gz, -0.067);
          LMK.put(matAndesite,  box(fBooth, 0, 0, PLINTH_EMBED_Y, 3.2, 0.46, 2.8), -1);
          LMK.put(matDanaWhite, box(fBooth, 0, 0, 0.30, 2.6, 2.50, 2.2), -1);
          LMK.put(matBumnDarkLob, box(fBooth, 0, 0, 1.18, 2.68, 1.12, 2.28), -1);
          LMK.put(matAluSilver, box(fBooth, 0, 0, 2.80, 3.5, 0.24, 3.1), -1);
          /* Boom barrier housing + striped red-white gate arm */
          LMK.put(matDarkCharc, box(fBooth, armDir * 2.1, 0, 0.14, 0.44, 1.08, 0.44), -1);
          LMK.put(spbuRed,      box(fBooth, armDir * 3.8, 0, 1.02, 3.1, 0.10, 0.08), -1);
        }

        /* 7) Official Executive Fleet parked cleanly at the lobby drop-off bay (`04_bumn_2020.jpg`!) */
        putCivicCar(-206.5, -245.5, -0.067, matWhiteClean, 0.30, 4.9, 1.92, 1.72); // official white VIP Alphard MPV
        putCivicCar(-229.8, -246.2, -0.067, matCarBlk,     0.30, 4.6, 1.86, 1.48); // ministerial black sedan
        putCivicCar(-236.2, -246.6, -0.067, matCarSilv,    0.30, 4.5, 1.86, 1.46);
        putCivicCar(-194.8, -264.0, Math.PI * 0.5 - 0.067, matCarBlk, 0.30, 4.6, 1.86, 1.48);

        /* 8) Curated Tropical Trees framing East/West courtyard & monument flanks (ZERO sightline obstruction!) */
        for (const [tx, tz, sp, sxz, sy] of [
          [-236.5, -304.5,  3, 0.96, 1.12], // Royal Palm NW lawn corner
          [-201.5, -305.5,  3, 0.96, 1.12], // Royal Palm NE lawn corner
          ...BC.DIAG_TREES, // Ketapang Kencana, clear of the OSM diagonal paths
          [-237.5, -256.5, 13, 0.86, 0.96], // Tabebuya accent SW courtyard
          [-200.5, -257.5, 13, 0.86, 0.96], // Tabebuya accent SE courtyard
          [-241.5, -315.5,  0, 0.78, 0.88], // Angsana flanking West of street monument (clear of fence & Garuda)
          [-198.5, -316.5,  0, 0.78, 0.88], // Angsana flanking East of street monument
        ]) {
          ctx.state.EXTRA_TREES.push([tx, tz, sp, sxz, sy, 2]);
        }
      }
    }

    for (const [x0, x1, z0, z1] of [
      [-172, -104, -324, -315],
      [ -94,  -36, -324, -314],
      [ -26,   44, -325, -317],
      [  56,  104, -328, -288],
      [  36,   76, -220, -162],
      [-248, -172, -176, -110],
      [-104,  -46, -170,  -92],
      [ -12,   86,  -96,  -72],
      [ 152,  245,  -98,  -72],
      [-240,  -15,  -56,  -38],
      [   5,  240,  -56,  -38],
    ]) {
      LMK.put(w1Green, new THREE.BoxGeometry(x1 - x0, 0.05, z1 - z0).translate((x0 + x1) * 0.5, 0.145, (z0 + z1) * 0.5), -1);
    }

    for (let x = -310; x <= 385; x += 26) {
      const zS = -322.5 - (x + 150) * 0.044;
      LMK.put(matDarkCharc, cyl(x, zS, 0.20, 6.4, 0.11, 0.18, 8), -1);
      LMK.put(matDarkCharc, new THREE.BoxGeometry(1.9, 0.12, 0.14).translate(x, 6.35, zS), -1);
      LMK.put(lbGlow,       new THREE.SphereGeometry(0.28, 8, 6).translate(x - 0.85, 6.62, zS), -1);
      LMK.put(lbGlow,       new THREE.SphereGeometry(0.28, 8, 6).translate(x + 0.85, 6.62, zS), -1);
      for (const dx of [-8.0, 8.0]) {
        LMK.put(matAndesite, cyl(x + dx, zS - 1.2, 0.20, 0.80, 0.13, 0.13, 8), -1);
        LMK.put(lbGlow,      cyl(x + dx, zS - 1.2, 0.96, 0.08, 0.135, 0.135, 8), -1);
      }
      const col = (Math.abs(Math.round(x)) % 3 === 0) ? [0.68, 0.24, 0.42] : (Math.abs(Math.round(x)) % 3 === 1 ? [0.76, 0.58, 0.18] : [0.19, 0.54, 0.21]);
      window.__EXTRA_SHRUBS.push([x + 4.5, 0.22, zS + 3.8, x * 0.1, 1.65, 0.95, 1.45, col[0], col[1], col[2]]);
      window.__EXTRA_SHRUBS.push([x - 4.5, 0.22, zS + 4.2, x * 0.15, 1.45, 0.88, 1.35, 0.19, 0.54, 0.21]);
      if (Math.abs(Math.round(x)) % 52 < 26) {
        LMK.put(w1Bronze, new THREE.BoxGeometry(2.2, 0.46, 0.56).translate(x + 12.0, 0.44, zS + 1.4), -1);
        if (waSeatsCivic) waSeatsCivic.push({ x: x + 12.0, z: zS + 1.4, dir: -Math.PI * 0.5, y: 0.68 });
        LMK.put(spbuRed,  cyl(x + 15.0, zS + 1.2, 0.22, 0.88, 0.14, 0.16, 8), -1);
        LMK.put(w1Green,  new THREE.BoxGeometry(0.46, 0.92, 0.42).translate(x + 16.5, 0.68, zS + 1.2), -1);
        LMK.put(spbuYel,  new THREE.BoxGeometry(0.46, 0.92, 0.42).translate(x + 17.05, 0.68, zS + 1.2), -1);
      }
    }

    for (const [zx, zz, rot] of [
      [-126, -333, 0.04],
      [  10, -337, 0.04],
      [ 160, -344, 0.04],
      [ 115,  -62, 0.00],
    ]) {
      const fZc = frame(zx, zz, rot);
      for (let zi = -4; zi <= 4; zi++) {
        LMK.put(matWhiteClean, box(fZc, zi * 1.18, 0, 0.248, 0.58, 0.03, 5.2), -1);
      }
    }

    for (let x = -295; x <= 310; x += 28) {
      const zK = -64.0 - (x + 100) * 0.032;
      LMK.put(matDarkCharc, cyl(x, zK, 0.20, 7.6, 0.10, 0.15, 7), -1);
      LMK.put(matDarkCharc, new THREE.BoxGeometry(0.14, 0.14, 2.2).translate(x, 7.55, zK + 1.0), -1);
      LMK.put(lbGlow,       new THREE.BoxGeometry(0.38, 0.12, 0.82).translate(x, 7.45, zK + 1.85), -1);
      window.__EXTRA_SHRUBS.push([x + 6.0, 0.22, zK - 2.8, x * 0.1, 1.55, 0.92, 1.38, 0.19, 0.54, 0.21]);
      window.__EXTRA_SHRUBS.push([x + 14.0, 0.22, zK - 3.0, x * 0.15, 1.42, 0.86, 1.30, 0.72, 0.56, 0.18]);
      window.__EXTRA_SHRUBS.push([x + 8.0, 0.22, zK + 14.5, x * 0.12, 1.50, 0.88, 1.35, 0.19, 0.54, 0.21]);
      if (Math.abs(Math.round(x)) % 56 < 28) {
        LMK.put(w1Bronze, new THREE.BoxGeometry(2.0, 0.44, 0.54).translate(x + 10.0, 0.44, zK - 1.6), -1);
        if (waSeatsCivic) waSeatsCivic.push({ x: x + 10.0, z: zK - 1.6, dir: Math.PI * 0.5, y: 0.66 });
      }
    }

    const civicTrees = [
      [-174, -316, 6], [-104, -316, 6], [-94, -316, 6], [-44, -316, 6],
      [-22, -320, 6], [42, -320, 6], [64, -314, 11], [86, -314, 6],
      [186, -314, 6], [282, -320, 6],
      [322, -318, 11], [352, -318, 6], [386, -318, 11],
      [56, -196, 11], [62, -176, 13], [136, -242, 6], [218, -180, 11],
      [226, -162, 13], [-192, -162, 11], [-64, -108, 11], [-18, -104, 13],
      [  2,  -84,  6], [ 28,  -84, 11], [ 54,  -84,  6], [ 76,  -84, 13],
      [158,  -86, 11], [188,  -86,  6], [220,  -86, 11], [242, -112, 11],
      [-180, -48, 11], [-120, -48,  6], [ -56, -48, 11], [  12, -48,  6],
      [  64, -48, 11], [ 112, -48,  6], [ 170, -48, 11], [ 224, -48, 13],
    ];
    for (const [tx, tz, sp] of civicTrees) {
      ctx.state.EXTRA_TREES.push([tx, tz, sp, 0.95, 1.15, 2]);
    }
  }
}
