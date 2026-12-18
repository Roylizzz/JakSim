import { buildPejomponganJdc } from './pejompongan-junction.js';
import { FESTIVAL_ROOFS } from './satrio-malls-plan.js';
import * as THREE from 'three';
import { mk3DChannelMat, put3DText } from './text-3d.js';
import { mkOfficialLogoMat, mountLogoOnFrame } from './official-logos.js';
import { createGroundGrammar } from './ground-grammar.js';
import {
  createArchPoolWaterMat,
  buildSpaceframeSkylight,
  buildLouveredMepYard,
  buildBmuAndRoofSafety,
  buildRecessedOrganicPool,
  buildResortPoolDeckFurniture,
  buildFencedTennisCourt,
  putProfiledHipRoof,
} from './tectonic-grammar.js';

/**
 * Satellite-verified bespoke `own: true` curation for 10 major Jakarta Pusat & Kuningan-Sudirman
 * notable malls that previously fell back to generic procedural extruded boxes.
 * Every rooftop feature, courtyard, skybridge, rotunda, helipad, tennis court & skylight is
 * verified against Esri World Imagery z18 satellite tiles (`scratch/mall_refs/`).
 */
export const JAKARTA_NOTABLE_MALLS_CURATION = {
  w125585295: { n: 'Plaza Festival Kuningan', h: 14.5, st: 3, t: 'mall', own: true, note: 'Plaza Festival Kuningan (Jl. H.R. Rasuna Said): mal olahraga & kuliner beratap piramida baja biru-abu ikonik + 2 paviliun piramida sekunder + promenade F&B terbuka berkanopi.' },
  w121158386: { n: 'ITC Kuningan', h: 24.5, st: 3, t: 'mall', own: true, note: 'ITC Kuningan (Jl. Prof. Dr. Satrio): kompleks podium ritel & parkir spiral silinder barat laut, 4 lantai parkir terbuka berkolonade barat, taman kolam laguna tropis atap, blok lapangan tenis bertingkat +6,5 m berparapet lengkung selatan, & rotunda kaca hijau-zamrud sudut tenggara ber-ring atap terbuka.' },
  w660496969: { n: 'Apartemen Ambassador II (ITC Kuningan)', h: 152.0, st: 3, t: 'apartments', own: true, note: 'Apartemen Ambassador II ITC Kuningan (38 lantai, 152 m): menara hunian precast putih berbentuk H dengan pita vertikal balkon-jendela hijau zamrud, penthouse mekanikal berundak, & menara antena telekomunikasi puncak.' },
  w660496971: { n: 'Skybridge ITC Kuningan · Mall Ambasador', h: 26.8, st: 3, t: 'mall', own: true, note: 'Jembatan penyeberangan ritel bertingkat 3 lantai beratap kubah lengkung metal hijau zamrud yang menyambungkan langsung ITC Kuningan dan Mall Ambasador di atas Jl. Prof. Dr. Satrio.' },
  w660496970: { n: 'ITC Kuningan · Annex Parkir & Servis Utara', h: 20.5, st: 3, t: 'commercial', own: true, note: 'Sayap penghubung parkir & servis berbentuk L di sisi utara yang mengintegrasikan sirkulasi belakang ITC Kuningan dan Mall Ambasador.' },
  w121158396: { n: 'Mall Ambasador', h: 24.5, st: 3, t: 'mall', own: true, note: 'Mall Ambasador (Jl. Prof. Dr. Satrio): pusat belanja teknologi & ritel berfasad krem-zamrud-marun, 2 skylight barrel-vault putih kembar, kolam renang dek resor atap, & chiller louver.' },
  w660496972: { n: 'Apartemen Ambasador Kuningan', h: 114.0, st: 3, t: 'apartments', own: true, note: 'Apartemen Ambasador Kuningan (30 lantai, 114 m): menara hunian precast putih dengan pita vertikal jendela-balkon hijau zamrud & penthouse mekanikal di sisi timur Mall Ambasador.' },
  w121129218: { n: 'Setiabudi One', h: 19.5, st: 3, t: 'mall', own: true, note: 'Setiabudi One (Jl. H.R. Rasuna Said): mal gaya hidup & bioskop memanjang dengan rangka tulang punggung baja terakota, 4 modul atap berundak, kanopi masuk setengah lingkaran, & pelataran parkir teduh.' },
  w120827484: { n: 'CityWalk Sudirman', h: 30.5, st: 3, t: 'mall', own: true, note: 'CityWalk Sudirman (Jl. K.H. Mas Mansyur): mal gaya hidup kaca-travertine modern dengan helipad kotak hijau ber-marka H di atap, layar kisi mekanikal, & promenade drop-off luas.' },
  w120908549: { n: 'Jakarta Design Center (JDC)', h: 28.0, st: 3, t: 'mall', own: true, note: 'Jakarta Design Center (Jl. Gatot Subroto / Slipi): fasad renovasi dengan lis gelap, tiga kotak merah JDC dan kanopi lebar.' },
  w122152128: { n: 'City Plaza · Wisma Mulia', h: 42.0, st: 3, t: 'mall', own: true, note: 'City Plaza (Jl. Gatot Subroto): podium komersial & menara fasad sampanye berlekuk S dengan dek atap ber-penthouse mekanikal, rel BMU, & atrium skylight gergaji biru.' },
  w481734017: { n: 'Menteng Huis', h: 14.0, st: 3, t: 'mall', own: true, note: 'Menteng Huis (Jl. Cikini Raya No. 2-4): mal butik modernis Menteng beratap gelap arang dengan pita skylight panjang di tengah, bingkai kornis putih, & pelataran parkir teduh.' },
  w293807197: { n: 'Menteng Central', h: 14.5, st: 3, t: 'mall', own: true, note: 'Menteng Central (Jl. H.O.S. Cokroaminoto): pusat kuliner & komersial Menteng dengan arkade kaca reses, atap pelana metal bertingkat, & dek chiller ber-kisi.' },
  w516775412: { n: 'Melawai Plaza Blok M', h: 15.5, st: 3, t: 'mall', own: true, note: 'Melawai Plaza (Jl. Melawai Raya, Blok M): pusat perbelanjaan klasik Blok M beratap limasan metal perak lebar, menara pendingin silinder kembar utara, & arkade etalase.' },
};

export function initJakartaNotableMalls(ctx) {
  const {
    frame, hollowParapet, recessedBayGrid, tectonicCanopy,
    profiledParapet, dominantWallAngle, safeRoofBox, safeInset,
  } = ctx.LK;
  const {
    BID, FT, LMK, LMSKIP, REC,
    archGlassPBR, archSolidPBR, box, centroid, cyl, ext,
    inRing, orient, patch, pts2, rep, tris, w1PO,
  } = ctx;

  const gg = createGroundGrammar(ctx);
  const poolWater = createArchPoolWaterMat(ctx, { color: 0x1896bc, opacity: 0.90 });

  /* ---- Zero-New-Shader Shared PBR Material Library ---- */
  const mTrav      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe6decb, roughness: 0.46, metalness: 0.05 }), 'jnmTrav', { scale: 0.34, wetK: 0.20 });
  const mWhite     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xf0ede6, roughness: 0.42, metalness: 0.06 }), 'jnmWht',  { scale: 0.34, wetK: 0.18 });
  const mTan       = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd4be9c, roughness: 0.50, metalness: 0.06 }), 'jnmTan',  { scale: 0.36, wetK: 0.20 });
  const mSlate     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2c323a, roughness: 0.48, metalness: 0.32 }), 'jnmSlt',  { scale: 0.38, wetK: 0.22 });
  const mBlueRoof  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x5c7c98, roughness: 0.42, metalness: 0.28, side: THREE.DoubleSide }), 'jnmBluR', { scale: 0.36, wetK: 0.20 });
  const mSilver    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc2cad2, roughness: 0.30, metalness: 0.62, side: THREE.DoubleSide }), 'jnmSilv', { scale: 0.34, wetK: 0.16 });
  const mChamp     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd2b88c, roughness: 0.32, metalness: 0.56 }), 'jnmChmp', { scale: 0.34, wetK: 0.16 });
  const mTerra     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xae4c34, roughness: 0.54, metalness: 0.12 }), 'jnmTerr', { scale: 0.36, wetK: 0.20 });
  const mRoofDeck  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x7c7b75, roughness: 0.84, metalness: 0.04 }), 'jnmRfDk', { scale: 0.46, wetK: 0.26 });
  const mHeliGrn   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x4c8a48, roughness: 0.72, metalness: 0.04 }), 'jnmHlGr', { scale: 0.42, wetK: 0.22 });
  const mCourtGrn  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2f7d4a, roughness: 0.72, metalness: 0.03 }), 'jnmCtGr', { scale: 0.46, wetK: 0.20 });
  const mCourtRed  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb45640, roughness: 0.74, metalness: 0.03 }), 'jnmCtRd', { scale: 0.46, wetK: 0.20 });
  const mTeak      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x8f6640, roughness: 0.64, metalness: 0.04 }), 'jnmTeak', { scale: 0.46, wetK: 0.24 });
  const mBasin     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2e94b0, roughness: 0.38, metalness: 0.06 }), 'jnmBsn',  { scale: 0.50, wetK: 0.16 });
  const mGlassWarm = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x243442, roughness: 0.07, metalness: 0.18, ...w1PO }), 'jnmGWrm', { floorH: 4.2, bayW: 2.2, envBoost: 1.85, nightLit: 1.62, warmTint: true });
  const mGlassBlue = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x1e445e, roughness: 0.06, metalness: 0.24, ...w1PO }), 'jnmGBlu', { floorH: 4.2, bayW: 2.2, envBoost: 2.05, nightLit: 1.45 });
  const mItcCream  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xf1eee6, roughness: 0.44, metalness: 0.04 }), 'jnmItcC', { scale: 0.36, wetK: 0.18 });
  const mItcWeath  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc8c0b2, roughness: 0.62, metalness: 0.04 }), 'jnmItcW', { scale: 0.42, wetK: 0.24 });
  const mItcEmr    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1e6f60, roughness: 0.34, metalness: 0.26, side: THREE.DoubleSide }), 'jnmItcE', { scale: 0.36, wetK: 0.18 });
  const mItcTealG  = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x186e74, roughness: 0.05, metalness: 0.28, ...w1PO }), 'jnmItcG', { floorH: 3.8, bayW: 2.0, envBoost: 2.20, nightLit: 1.55 });
  const mItcResG   = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x205d56, roughness: 0.08, metalness: 0.20, ...w1PO }), 'jnmItcR', { floorH: 3.9, bayW: 1.9, envBoost: 1.75, nightLit: 1.72, warmTint: true });
  const mItcBurg   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x7c222a, roughness: 0.46, metalness: 0.10 }), 'jnmItcB', { scale: 0.36, wetK: 0.20 });
  const mGarVoid   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x171a1e, roughness: 0.90, metalness: 0.05 }), 'jnmGarV', { scale: 0.48, wetK: 0.15 });
  const mLawnRoof  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3b6e32, roughness: 0.86, metalness: 0.02 }), 'jnmLawn', { scale: 0.50, wetK: 0.22 });
  const mCushion   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.72, metalness: 0.02 }), 'jnmCush', { scale: 0.40, wetK: 0.18 });
  const mSkylight  = new THREE.MeshStandardMaterial({ color: 0x628ba6, roughness: 0.10, metalness: 0.16, transparent: true, opacity: 0.84, depthWrite: false, side: THREE.DoubleSide });
  const mFenceMesh = new THREE.MeshStandardMaterial({ color: 0x203828, roughness: 0.65, metalness: 0.35, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false });

  const m3dGold   = mk3DChannelMat(patch, rep, 't3dGold',  0xe8c474, 'vec3(1.28, 0.98, 0.42)', { dayGlow: 0.22, nightGlow: 1.92, metalness: 0.56 });
  const m3dWhite  = mk3DChannelMat(patch, rep, 'pi3dWht',  0xf8f9fc, 'vec3(1.40, 1.42, 1.48)', { dayGlow: 0.24, nightGlow: 2.05, metalness: 0.18 });
  const m3dRed    = mk3DChannelMat(patch, rep, 'tc3dRed',  0xd82226, 'vec3(1.48, 0.24, 0.20)', { dayGlow: 0.24, nightGlow: 1.98 });
  const m3dBlue   = mk3DChannelMat(patch, rep, 'tc3dBca',  0x1458c4, 'vec3(0.45, 0.92, 1.75)', { dayGlow: 0.26, nightGlow: 2.15 });
  const m3dOrange = mk3DChannelMat(patch, rep, 'sp3DOrg',  0xf28c18, 'vec3(1.25, 0.72, 0.14)', { dayGlow: 0.22, nightGlow: 1.65 });
  const m3dTeal   = mk3DChannelMat(patch, rep, 'ms3dTeal', 0x169aa6, 'vec3(0.24, 1.05, 1.18)', { dayGlow: 0.18, nightGlow: 1.65 });

  /* CityWalk Sudirman & Setiabudi One verified architectural materials + official tenant logos */
  const mCwTealG   = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x2d6e76, roughness: 0.05, metalness: 0.24, ...w1PO }), 'jnmCwTG', { floorH: 4.0, bayW: 2.0, envBoost: 2.15, nightLit: 1.55 });
  const mCwMarble  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x4e3b31, roughness: 0.34, metalness: 0.08 }), 'jnmCwMb', { scale: 0.38, wetK: 0.18 });
  const mCwNavy    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1b3664, roughness: 0.42, metalness: 0.16 }), 'jnmCwNv', { scale: 0.34, wetK: 0.18 });
  const mCwBlue    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1d4e9e, roughness: 0.38, metalness: 0.18 }), 'jnmCwBl', { scale: 0.34, wetK: 0.18 });
  const mCwMuralBl = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2682c8, roughness: 0.56, metalness: 0.06 }), 'jnmCwMr', { scale: 0.40, wetK: 0.20 });
  const logoXxiM   = mkOfficialLogoMat(ctx, 'xxi',           { mode: 'fascia', bg: '#13161e', accent: '#d4af37', wPx: 512, hPx: 160, padX: 0.10, padY: 0.12 });
  const logoSbxM   = mkOfficialLogoMat(ctx, 'starbucks',     { mode: 'fascia', bg: '#16382c', accent: '#00704a', wPx: 384, hPx: 160, padX: 0.12, padY: 0.10 });
  const logoJcoM   = mkOfficialLogoMat(ctx, 'jco',           { mode: 'fascia', bg: '#3a2218', accent: '#ea6c20', wPx: 384, hPx: 160, padX: 0.14, padY: 0.10 });
  const logoIdmM   = mkOfficialLogoMat(ctx, 'indomaret',     { mode: 'fascia', bg: '#ffffff', accent: '#0f56b8', wPx: 384, hPx: 144, padX: 0.08, padY: 0.14 });
  const logoLawM   = mkOfficialLogoMat(ctx, 'lawson',        { mode: 'fascia', bg: '#ffffff', accent: '#006bb6', wPx: 384, hPx: 144, padX: 0.08, padY: 0.14 });
  const logoKopiM  = mkOfficialLogoMat(ctx, 'kopi-kenangan', { mode: 'fascia', bg: '#f7f2e8', accent: '#5c3b2c', wPx: 384, hPx: 144, padX: 0.10, padY: 0.12 });
  const logoBcaM   = mkOfficialLogoMat(ctx, 'bca',           { mode: 'fascia', bg: '#ffffff', accent: '#00529c', wPx: 384, hPx: 144, padX: 0.10, padY: 0.14 });
  const logoBkM    = mkOfficialLogoMat(ctx, 'burger-king',   { mode: 'fascia', bg: '#f5ebdc', accent: '#502314', wPx: 384, hPx: 160, padX: 0.14, padY: 0.10 });
  const logoPhM    = mkOfficialLogoMat(ctx, 'pizza-hut',     { mode: 'fascia', bg: '#1e1f24', accent: '#d61c22', wPx: 384, hPx: 160, padX: 0.14, padY: 0.10 });
  const logoHokM   = mkOfficialLogoMat(ctx, 'hokben',        { mode: 'fascia', bg: '#ffde17', accent: '#d91e26', wPx: 384, hPx: 160, padX: 0.14, padY: 0.10 });
  const logoSolM   = mkOfficialLogoMat(ctx, 'solaria',       { mode: 'fascia', bg: '#6e1e54', accent: '#e8c474', invertDarkToWhite: true, wPx: 384, hPx: 160, padX: 0.10, padY: 0.12 });
  const logoSubM   = mkOfficialLogoMat(ctx, 'subway',        { mode: 'fascia', bg: '#ffffff', accent: '#008c15', wPx: 384, hPx: 144, padX: 0.08, padY: 0.14 });

  ctx.CUSTOM_STERILE_RECTS = ctx.CUSTOM_STERILE_RECTS || [];
  if (!window.__EXTRA_SHRUBS) window.__EXTRA_SHRUBS = [];
  ctx.state.EXTRA_TREES = ctx.state.EXTRA_TREES || [];

  const getRec = (id) => {
    const r = REC.b.find(b => b.id === id);
    if (!r) return null;
    const fid = BID.get(id) ?? -1;
    const ring = orient(r.r.map(pts2))[0];
    const [cx, cz] = centroid(ring);
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const [x, z] of ring) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    const ang = dominantWallAngle(ring);
    LMSKIP.add(id);
    ctx.CUSTOM_STERILE_RECTS.push([x0 - 8, x1 + 8, z0 - 8, z1 + 8]);
    return { r, fid, ring, cx, cz, x0, x1, z0, z1, ang };
  };

  /* 6) JAKARTA DESIGN CENTER / JDC, west forecourt facing Gatot Subroto. */
  {
    const m = getRec('w120908549');
    if (m) {
      buildPejomponganJdc(ctx, m, {
        matSlate: mSlate, matDarkGls: mGlassWarm, matLightGr: mWhite, matAlu: mSilver,
        matCoolGrey: mRoofDeck, matCream: mTrav, matWhite: m3dWhite, matIron: mGarVoid, matRed:m3dRed,
      });
      if (m.fid >= 0) Object.assign(FT[m.fid], { top: 30, hTxt: '28 m (6 plantas)', hSrc: 'Jakarta Design Center · fasad renovasi Hadiprana, 2025; dimensi perkiraan.' });
    }
  }

  /** Emit articulated recessed commercial facades + entrance canopy + grounded plinth + signage along perimeter edges. */
  const dressMallPerimeter = (info, H, opts = {}) => {
    const { ring, fid } = info;
    const {
      wallMat = mTrav, glassMat = mGlassWarm, accentMat = mChamp,
      signText = '', signMat = m3dWhite, preferDir = [1, 0], floors = 3,
      parH = 1.25, capMat = mWhite, deckMat = mRoofDeck,
    } = opts;
    // Grounded recessed structural core (-0.20 m embed, inset 0.58 m so perimeter glazing sits cleanly OUTSIDE the solid core!) + perimeter corner piers + hollow parapet roof well
    const coreRing = safeInset(ring, 0.58) || ring;
    LMK.put(wallMat, ext([coreRing], -0.20, H), fid);
    for (const [vx, vz] of ring) {
      LMK.put(wallMat, cyl(vx, vz, -0.20, H + 0.20, 0.68, 0.68, 8), fid);
    }
    profiledParapet(LMK, ring, H, { parH, wallT: 0.88, capOut: 0.22, deckMat, wallMat, capMat, fid });

    // Pick best street-facing entrance edge matching preferDir
    let bestEdge = null, bestScore = -1e9;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 8.0) continue;
      const tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l;
      let nx = tz, nz = -tx;
      const mx = (a[0] + b[0]) * 0.5, mz = (a[1] + b[1]) * 0.5;
      if (inRing(mx + nx * 0.4, mz + nz * 0.4, ring)) { nx = -nx; nz = -nz; }
      const fr = frame(a[0], a[1], Math.atan2(b[1] - a[1], b[0] - a[0]));
      const outDir = (fr.v[0] * nx + fr.v[1] * nz) >= 0 ? 1 : -1;

      // Plinth granite skirt + ground retail storefront + upper recessed bay grid (glass recessed cleanly 0.48 m behind piers, OUTSIDE coreRing!)
      LMK.put(gg.matGraniteCurb, box(fr, l * 0.5, outDir * 0.14, -0.15, l + 0.2, 0.85, 0.48), fid);
      LMK.put(glassMat, box(fr, l * 0.5, outDir * -0.28, 0.55, Math.max(2, l - 1.4), Math.min(5.2, H * 0.36), 0.24), fid);
      if (H >= 11.5) {
        recessedBayGrid(LMK, fr, {
          u0: 0.8, u1: l - 0.8, y0: Math.min(5.8, H * 0.36), y1: H - 1.2,
          vFace: outDir * 0.12, outDir,
          cols: Math.max(2, Math.round(l / 5.2)), floors: Math.max(2, floors),
          pierW: 0.68, spandrelH: 0.88, recessD: 0.48, sillD: 0.16,
          wallMat, glassMat, sillMat: accentMat, fid,
        });
      }
      const sc = (nx * preferDir[0] + nz * preferDir[1]) * Math.min(l, 55);
      if (sc > bestScore) { bestScore = sc; bestEdge = { a, b, l, mx, mz, nx, nz, fr, outDir }; }
    }

    // Grounded forecourt apron, tie-rod entrance canopy, bollards & 3D channel sign on main street facade
    if (bestEdge) {
      const e = bestEdge;
      const canW = Math.min(22.0, e.l * 0.48);
      // Granite entrance forecourt slab & drop-off apron seamlessly attached to building base
      LMK.put(gg.matPedGranite, box(e.fr, e.l * 0.5, e.outDir * 4.2, -0.05, Math.min(e.l, 52), 0.24, 8.2), fid);
      tectonicCanopy(LMK, e.fr, {
        uMid: e.l * 0.5, vWall: e.outDir * 0.26, outDir: e.outDir,
        yCanopy: Math.min(5.8, H * 0.40), width: canW, depth: 4.8, thick: 0.44,
        support: 'tie-rods', yAnchor: Math.min(9.4, H - 1.5), nSupports: 4, wallEmbed: 0.40,
        fasciaMat: accentMat, soffitMat: mSlate, glassMat: mSkylight, steelMat: mSilver, fid,
      });
      for (let du = -canW * 0.48; du <= canW * 0.48; du += 3.2) {
        const [bx, bz] = e.fr.P(e.l * 0.5 + du, e.outDir * 6.8);
        gg.emitBollard(bx, bz, 0.18, fid, false);
      }
      if (signText) {
        const [sx, sz] = e.fr.P(e.l * 0.5, e.outDir * 0.52);
        put3DText(LMK, signMat, signText, sx, H - 1.6, sz, e.nx, e.nz, Math.min(1.85, H * 0.11), 0.34, fid, 0.16, 0.24);
      }
    }
    return bestEdge;
  };

  /* 1) PLAZA FESTIVAL KUNINGAN (w125585295 — Iconic blue-grey pyramidal stadium-mall roof + 2 secondary pyramids + F&B arcade!) */
  {
    const m = getRec('w125585295');
    if (m) {
      const H = 14.5;
      dressMallPerimeter(m, H, { wallMat: mWhite, glassMat: mGlassWarm, accentMat: mBlueRoof, signText: 'PLAZA FESTIVAL', signMat: m3dWhite, preferDir: [-1, 0], floors: 2 });
      for (const [x, z, hu, hv, lift, rise] of FESTIVAL_ROOFS) {
        const fR = frame(x, z, -0.2);
        LMK.put(mWhite, box(fR, 0, 0, H - 0.3, hu * 2 - 1, 1.1 + lift, hv * 2 - 1), m.fid);
        putProfiledHipRoof(LMK, ctx.LK, { roof: mBlueRoof, fascia: mWhite, ridge: mSilver }, fR, -hu, hu, -hv, hv, H + 0.8 + lift, rise, m.fid, { overhang: 1.2, fasciaH: 0.45 });
        for (const s of [-1, 1]) LMK.put(mSilver, box(fR, 0, s * (hv - 1.4), H, hu * 1.6, 0.5, 0.4), m.fid);
      }
      buildLouveredMepYard(LMK, ctx.LK, frame(672, 4182, -0.2), { u: 0, v: 0, yRoof: H, w: 14, d: 8, h: 3.4, nFans: 3 }, { pad: gg.matConcreteSlab, screen: mSilver, dark: mSlate, pipe: mWhite }, m.fid);
      if (m.fid >= 0) Object.assign(FT[m.fid], { top: H + 15, hTxt: '14.5 m (+ pirámide 27 m)', hSrc: 'Plaza Festival Kuningan (terverifikasi satelit z18): atap piramida baja biru-abu ikonik, lentera puncak, & promenade kuliner.' });
    }
  }

  /* 2 & 3) ITC KUNINGAN + APARTEMEN AMBASSADOR II + ARCHED GREEN-ROOF SKYBRIDGE + REAR ANNEX + MALL AMBASADOR + APARTEMEN AMBASADOR I
     1:1 Photo-Verified 7-Tier Superblock Complex sharing ONE orthogonal structural frame `fITC` (zero generic boxes, zero floating meshes!). */
  {
    const itc  = getRec('w121158386');
    const amb  = getRec('w121158396');
    const sky  = getRec('w660496971');
    const anx  = getRec('w660496970');
    const tw2P = REC.p.find(p => p.id === 'w660496969');
    const twAP = REC.p.find(p => p.id === 'w660496972');
    LMSKIP.add('w660496969');
    LMSKIP.add('w660496972');
    LMSKIP.add('w660496971');
    LMSKIP.add('w660496970');

    // Register unified sterile zone across the entire 250 m superblock so zero stray city trees penetrate podiums/decks
    ctx.CUSTOM_STERILE_RECTS.push([-236, 22, 4296, 4508]);

    // Helper: guaranteed CCW circular polygon ring for watertight hollowParapet() drums
    const circleRing = (cx, cz, r, segs = 28) => {
      const pts = [];
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
      }
      return orient([pts])[0];
    };

    // Shared orthogonal superblock frame `fITC`:
    // Origin at NW straight West facade start [-185.0, 4315.5], +u -> SW Satrio corner [-223.0, 4428.0] (118.74 m),
    // +v -> OUTWARD West street, -v -> INWARD East across ITC (-60), Skybridge (-60..-93), Mall Ambasador (-93..-236)!
    const angITC = Math.atan2(4428.0 - 4315.5, -223.0 - (-185.0));
    const fITC = frame(-185.0, 4315.5, angITC);
    const H_POD = 24.5;

    if (itc) {
      const fid = itc.fid;

      // ---- A. LOWER SOLID RETAIL & GARAGE BASE (y = -0.20 .. 11.8 m, full exact OSM footprint) ----
      LMK.put(mItcCream, ext([itc.ring], -0.20, 11.8), fid);
      // Ground dark charcoal commercial skirt along West & South Satrio street frontages
      LMK.put(gg.matGraniteCurb, box(fITC, 59.3,  0.22, -0.18, 119.2, 0.90, 0.45), fid);
      LMK.put(mGarVoid,          box(fITC, 59.3,  0.04,  0.65, 118.4, 4.20, 0.36), fid);
      LMK.put(gg.matGraniteCurb, box(fITC, 118.9, -25.0, -0.18, 0.45, 0.90, 50.4), fid);
      LMK.put(mItcTealG,         box(fITC, 118.6, -24.5,  0.70, 0.35, 4.50, 46.5), fid);

      // ---- B. UPPER PODIUM MASSING WITH TRUE RECESSED WEST OPEN-DECK GARAGE VOIDS (y = 11.8 .. 24.5 m) ----
      // 1) Main recessed upper core split along exact OSM NE chamfer (u=10.5..74.5 full depth + u=0..11.0 inset to v=-42, ZERO cantilever overhang!)
      LMK.put(mItcCream, box(fITC, 42.5, -32.3, 11.6, 64.2, H_POD - 11.6, 55.8), fid);
      LMK.put(mItcCream, box(fITC,  5.5, -23.2, 11.6, 11.4, H_POD - 11.6, 37.6), fid);
      // Dark interior parking deck void backing wall at v = -3.8 so all 4 open garage levels read with crisp real shadow depth!
      LMK.put(mGarVoid,  box(fITC, 37.25, -4.10, 11.6, 73.8, H_POD - 11.6, 0.75), fid);
      // 3 Full-height horizontally-ribbed white structural shear piers framing the open West parking garage bays
      const westPiers = [[0.0, 11.5], [22.0, 29.5], [56.0, 63.5]];
      for (const [u0, u1] of westPiers) {
        const wP = u1 - u0, uM = (u0 + u1) * 0.5;
        LMK.put(mItcCream, box(fITC, uM, -1.95, -0.10, wP, H_POD + 0.85, 4.35), fid);
        // Vertical corner frame trims & crisp horizontal precast reveal grooves across each shear pier
        LMK.put(mItcWeath, box(fITC, u0 + 0.42, 0.26, 0.8, 0.52, H_POD - 0.6, 0.24), fid);
        LMK.put(mItcWeath, box(fITC, u1 - 0.42, 0.26, 0.8, 0.52, H_POD - 0.6, 0.24), fid);
        for (let gy = 5.4; gy <= H_POD - 0.8; gy += 2.35) {
          LMK.put(mItcWeath, box(fITC, uM, 0.24, gy, wP - 1.1, 0.22, 0.22), fid);
        }
      }
      // 3 Exposed 4-Level Open Parking Deck Bays (u = 11.5..22.0, 29.5..56.0, 63.5..74.5)
      const openGarBays = [[11.5, 22.0, 0], [29.5, 56.0, 2], [63.5, 74.5, 0]];
      for (const [u0, u1, nMidCols] of openGarBays) {
        const wB = u1 - u0, uM = (u0 + u1) * 0.5;
        // Solid horizontally-ribbed white lower precast wall (y = 4.6 .. 11.8 m) matching Photo 2
        LMK.put(mItcCream, box(fITC, uM, -0.12, 4.6, wB, 7.3, 0.65), fid);
        for (let gy = 6.0; gy <= 11.0; gy += 2.35) {
          LMK.put(mItcWeath, box(fITC, uM, 0.20, gy, wB - 0.5, 0.22, 0.20), fid);
        }
        // 4 Stacked cantilevered white concrete parking floor slabs + parapet guard walls (real open shadow bands!)
        for (let lv = 0; lv < 5; lv++) {
          const yS = 11.8 + lv * 3.12;
          LMK.put(mItcCream, box(fITC, uM, -1.90, yS, wB + 0.2, 0.68, 4.10), fid);
          // Crisp projecting white spandrel lip on the outer edge of each open parking level
          LMK.put(mWhite,    box(fITC, uM,  0.14, yS + 0.12, wB + 0.1, 0.86, 0.28), fid);
        }
        // Intermediate vertical structural white concrete columns dividing the wide 26.5 m central garage bay into 3 crisp sub-bays
        for (let c = 1; c <= nMidCols; c++) {
          const uc = u0 + (c / (nMidCols + 1)) * wB;
          LMK.put(mItcCream, box(fITC, uc, -1.75, 4.5, 0.72, H_POD - 4.3, 3.95), fid);
        }
      }
      // Iconic Open White Concrete Colonnade / Balustrade Parapet along West pool deck edge (u = 29.5..56.0, y = 24.5..28.6 m!)
      LMK.put(mItcCream, box(fITC, 42.75, -0.18, H_POD,       27.4, 1.05, 0.72), fid);
      LMK.put(mItcCream, box(fITC, 42.75, -0.18, H_POD + 3.45, 27.6, 0.65, 0.84), fid);
      LMK.put(mWhite,    box(fITC, 42.75, -0.18, H_POD + 4.10, 27.8, 0.22, 0.96), fid);
      for (let i = 0; i <= 8; i++) {
        const up = 29.6 + (i / 8) * 26.3;
        LMK.put(mItcCream, box(fITC, up, -0.18, H_POD + 1.0, 0.78, 2.50, 0.72), fid);
      }
      // Twin cantilevered steel-and-glass ground entrance canopies along the West parking facade (Photo 2!)
      for (const uCan of [25.5, 65.5]) {
        tectonicCanopy(LMK, fITC, {
          uMid: uCan, vWall: 0.24, outDir: 1, yCanopy: 4.85, width: 11.2, depth: 4.2, thick: 0.34,
          support: 'tie-rods', yAnchor: 7.8, nSupports: 3, wallEmbed: 0.45,
          fasciaMat: mWhite, soffitMat: mSlate, glassMat: mSkylight, steelMat: mSilver, fid,
        });
      }

      // ---- C. NW HELICAL CYLINDRICAL PARKING SPIRAL RAMP DRUM (u = -2.8, v = -17.6, R = 14.3 m, Photo 2 far left!) ----
      {
        const [sx, sz] = fITC.P(-2.8, -17.6);
        // Dark recessed interior garage core cylinder so open spiral lanes cast crisp shadows
        LMK.put(mGarVoid, cyl(sx, sz, -0.20, H_POD - 0.4, 11.6, 11.6, 28), fid);
        // 7 Stacked hollow curved white concrete parking ramp parapet rings (real open air lanes between every level!)
        const rampOuter = circleRing(sx, sz, 14.35, 32);
        const rampLip   = circleRing(sx, sz, 14.55, 32);
        for (let k = 0; k < 7; k++) {
          const yr = 1.45 + k * 3.15;
          LMK.put(mItcCream, hollowParapet(rampOuter, yr, yr + 1.48, 0.0, 2.55), fid);
          LMK.put(mWhite,    hollowParapet(rampLip,   yr + 1.32, yr + 1.56, 0.0, 0.42), fid);
        }
        // 16 Radial structural perimeter white columns tying all 7 helical ramp decks cleanly from ground to crown
        for (let s = 0; s < 16; s++) {
          const a = (s / 16) * Math.PI * 2;
          const px = sx + Math.cos(a) * 13.75, pz = sz + Math.sin(a) * 13.75;
          LMK.put(mItcCream, cyl(px, pz, -0.15, H_POD + 1.8, 0.34, 0.34, 8), fid);
        }
        // Top glazed clerestory drum ring (y = 23.6 .. 25.8 m) + open circular parapet roof well + MEP equipment (Photo 2!)
        LMK.put(mItcTealG, cyl(sx, sz, 23.5, 2.35, 13.95, 13.95, 28), fid);
        LMK.put(mItcCream, hollowParapet(circleRing(sx, sz, 14.55, 32), 25.75, 27.05, 0.0, 0.85), fid);
        LMK.put(mRoofDeck, cyl(sx, sz, 25.65, 0.25, 13.80, 13.80, 28), fid);
        // Small circular rooftop MEP units inside the spiral ramp crown well
        const fSp = frame(sx, sz, angITC);
        LMK.put(mItcWeath, box(fSp, -3.5, -2.0, 25.9, 5.2, 1.8, 4.2), fid);
        LMK.put(mSilver,   box(fSp,  3.2,  1.8, 25.9, 4.4, 1.4, 3.6), fid);
      }

      // ---- D. SW HORIZONTALLY-GROOVED WHITE PRECAST COMMERCIAL CORNER (u = 74.5 .. 118.7, v = -50.2 .. 0.0, Photo 1 & 2!) ----
      LMK.put(mItcCream, box(fITC, 96.6, -25.1, -0.20, 44.3, H_POD + 0.20, 50.3), fid);
      // Physical recessed horizontal precast shadow-groove bands wrapping BOTH West (v=0) and South Satrio (u=118.7) walls
      // plus stepped/notched SW corner ribs (1:1 Photo 1 & Photo 2!)
      for (let gy = 5.4; gy <= H_POD - 0.6; gy += 1.48) {
        // Projecting white ribbed panel course separated by dark shadow reveal line
        LMK.put(mWhite,    box(fITC, 96.6,  0.22, gy + 0.24, 44.0, 1.16, 0.34), fid);
        LMK.put(mItcWeath, box(fITC, 96.6,  0.14, gy,        44.1, 0.24, 0.26), fid);
        LMK.put(mWhite,    box(fITC, 118.88, -24.8, gy + 0.24, 0.34, 1.16, 49.4), fid);
        LMK.put(mItcWeath, box(fITC, 118.80, -24.8, gy,        0.26, 0.24, 49.5), fid);
      }
      // Subtle stepped curved/chamfered dark architectural corner ribs along SW corner (u=118.7, v=0)
      for (let gy = 6.2; gy <= 21.8; gy += 3.1) {
        LMK.put(mItcWeath, box(fITC, 118.75, 0.15, gy, 1.65, 0.32, 1.65), fid);
      }
      // Upper crown coping trim at y = 24.4 m wrapping SW commercial block
      LMK.put(mWhite, box(fITC, 96.6,  0.28, H_POD - 0.15, 44.6, 0.58, 0.52), fid);
      LMK.put(mWhite, box(fITC, 118.92, -24.8, H_POD - 0.15, 0.52, 0.58, 50.2), fid);

      // Flush-mounted Authentic ITC KUNINGAN 3D Signage + Framed Commercial Billboards (ZERO floating — backed by steel frames!)
      {
        const wNx = fITC.v[0], wNz = fITC.v[1];   // West outward normal (+v)
        const sNx = fITC.u[0], sNz = fITC.u[1];   // South Satrio outward normal (+u)
        // West face (v = +0.52): ITC + KUNINGAN + vertical framed billboard
        const [wx1, wz1] = fITC.P(107.0, 0.54);
        LMK.put(mWhite, box(fITC, 107.0, 0.42, 17.6, 10.6, 5.4, 0.20), fid);
        put3DText(LMK, m3dBlue,   'ITC',      wx1, 20.4, wz1, wNx, wNz, 2.35, 0.36, fid, 0.16, 0.24);
        put3DText(LMK, m3dOrange, 'KUNINGAN', wx1, 18.2, wz1, wNx, wNz, 1.02, 0.28, fid, 0.14, 0.16);
        // Emerald/teal modern hub emblem badge (Photo 2 West face)
        LMK.put(m3dTeal, box(fITC, 111.5, 0.50, 19.6, 2.2, 2.2, 0.24), fid);
        // Framed West commercial billboard box
        LMK.put(mItcWeath, box(fITC, 91.5, 0.48, 14.5, 9.8, 8.6, 0.30), fid);
        LMK.put(mCushion,  box(fITC, 91.5, 0.62, 14.8, 9.0, 8.0, 0.14), fid);

        // South Satrio face (u = 119.26): ITC + KUNINGAN + signature crimson-red framed billboard (Photo 1, 2, 4!)
        const [sx1, sz1] = fITC.P(119.26, -12.5);
        LMK.put(mWhite, box(fITC, 119.12, -12.5, 17.6, 0.22, 5.4, 11.4), fid);
        put3DText(LMK, m3dBlue,   'ITC',      sx1, 20.4, sz1, sNx, sNz, 2.40, 0.36, fid, 0.16, 0.24);
        put3DText(LMK, m3dOrange, 'KUNINGAN', sx1, 18.2, sz1, sNx, sNz, 1.05, 0.28, fid, 0.14, 0.16);
        // Iconic crimson-red framed billboard panel cleanly proud of horizontal wall ribs (anchored with steel struts! Photo 2 & 4!)
        LMK.put(mSlate,   box(fITC, 119.06, -30.0, 10.6, 0.36, 11.4, 9.0), fid);
        LMK.put(m3dRed,   box(fITC, 119.30, -30.0, 10.4, 0.30, 11.8, 9.4), fid);
        LMK.put(mCushion, box(fITC, 119.44, -30.0, 11.1, 0.14, 10.4, 8.0), fid);
        LMK.put(m3dOrange, box(fITC, 119.50, -30.0, 18.0, 0.08, 2.2, 6.8), fid);
        LMK.put(m3dBlue,   box(fITC, 119.50, -30.0, 13.5, 0.08, 3.2, 6.8), fid);

        // South Satrio Cantilevered Glass-and-Steel Spaceframe Main Entrance Canopy (Photo 2 bottom-right!)
        const fSat = frame(...fITC.P(118.8, -22.0), angITC - Math.PI * 0.5);
        tectonicCanopy(LMK, fSat, {
          uMid: 0, vWall: 0.22, outDir: 1, yCanopy: 5.5, width: 22.0, depth: 5.6, thick: 0.42,
          support: 'tie-rods', yAnchor: 9.2, nSupports: 5, wallEmbed: 0.45,
          fasciaMat: mSilver, soffitMat: mSlate, glassMat: mSkylight, steelMat: mSilver, fid,
        });
        // Grounded Jl. Prof. Dr. Satrio granite pedestrian promenade + safety bollards + freestanding blue LED pylon totem (Photo 2!)
        LMK.put(gg.matPedGranite, box(fITC, 122.4, -24.5, -0.06, 7.2, 0.24, 56.0), fid);
        for (let pv = -46; pv <= 2; pv += 4.0) {
          const [bx, bz] = fITC.P(125.0, pv);
          gg.emitBollard(bx, bz, 0.18, fid, false);
        }
        // Signature glowing blue vertical LED pylon sign right at SW Satrio corner (Photo 2 bottom-right!)
        LMK.put(mSlate,  box(fITC, 120.4, 3.2, -0.10, 1.35, 8.4, 3.15), fid);
        LMK.put(m3dBlue, box(fITC, 120.4, 3.2,  2.60, 1.48, 5.2, 2.72), fid);
        LMK.put(mWhite,  box(fITC, 120.4, 3.2,  7.95, 1.46, 0.36, 3.25), fid);
      }

      // ---- E. ELEVATED STEPPED TENNIS-COURT SUPERSTRUCTURE (y = 24.4 -> 31.0 m, u = 75.5..117.2, v = -47.2..-1.4, Photo 1-4!) ----
      {
        const yB = H_POD - 0.10;
        const yClerTop = 27.15;
        const yDeckTC = 30.25;
        const yParTop = 31.15;
        // 1) Recessed structural core supporting the elevated tennis block (+6.3 m above main podium roof!)
        LMK.put(mItcCream, box(fITC, 96.35, -24.3, yB, 40.4, yDeckTC - yB, 44.4), fid);
        // 2) Continuous recessed EMERALD-TEAL CLERESTORY RIBBON WINDOW BAND (y = 24.4 .. 27.15 m) + white mullions (Photo 1 & 2!)
        LMK.put(mItcTealG, box(fITC, 96.35, -1.55,  yB + 0.1, 41.2, 2.55, 0.35), fid);
        LMK.put(mItcTealG, box(fITC, 117.05, -24.3, yB + 0.1, 0.35, 2.55, 45.2), fid);
        LMK.put(mItcTealG, box(fITC, 75.65,  -24.3, yB + 0.1, 0.35, 2.55, 45.2), fid);
        for (let mu = 76.2; mu <= 116.8; mu += 2.70) {
          LMK.put(mWhite, box(fITC, mu, -1.42, yB + 0.1, 0.36, 2.65, 0.42), fid);
        }
        for (let mv = -46.4; mv <= -2.0; mv += 2.75) {
          LMK.put(mWhite, box(fITC, 117.16, mv, yB + 0.1, 0.42, 2.65, 0.36), fid);
        }
        // Projecting white horizontal brow cornice above emerald clerestory band
        LMK.put(mWhite, box(fITC, 96.35, -24.3, yClerTop - 0.05, 42.2, 0.45, 46.2), fid);
        // 3) Weathered limestone/travertine upper raised parapet retaining walls (y = 27.4 .. 31.15 m) wrapping the 2 courts!
        LMK.put(mItcWeath, box(fITC, 96.35, -1.55,  yClerTop + 0.35, 41.7, yParTop - (yClerTop + 0.35), 0.72), fid);
        LMK.put(mItcWeath, box(fITC, 96.35, -47.05, yClerTop + 0.35, 41.7, yParTop - (yClerTop + 0.35), 0.72), fid);
        LMK.put(mItcWeath, box(fITC, 75.65, -24.3,  yClerTop + 0.35, 0.72, yParTop - (yClerTop + 0.35), 45.8), fid);
        // SIGNATURE GENTLY ARCHED / CRESTED SOUTH PARAPET WALL facing Jl. Prof. Dr. Satrio (1:1 Photo 1 & Photo 4!)
        const nArch = 12;
        for (let k = 0; k < nArch; k++) {
          const f0 = (k + 0.5) / nArch;
          const vSeg = -47.0 + f0 * 45.6;
          const archRise = Math.sin(f0 * Math.PI) * 2.15; // smooth +2.15 m central crest arch!
          const segH = (yParTop + archRise) - (yClerTop + 0.35);
          LMK.put(mItcWeath, box(fITC, 117.05, vSeg, yClerTop + 0.35, 0.78, segH, 45.6 / nArch + 0.18), fid);
          LMK.put(mWhite,    box(fITC, 117.05, vSeg, yParTop + archRise, 0.92, 0.24, 45.6 / nArch + 0.22), fid);
        }
        // Dark asphalt/concrete elevated tennis deck recessed inside the parapet wall (zero overhang!)
        LMK.put(mRoofDeck, box(fITC, 96.35, -24.3, yDeckTC - 0.18, 40.8, 0.24, 44.8), fid);
        // 4) TWO Side-by-Side Regulation Terracotta-Red Apron + Emerald-Green Tennis Courts (long axis parallel to Satrio = along v!)
        const tcMats = { apron: mCourtRed, court: mCourtGrn, line: mWhite, post: mSlate, mesh: mFenceMesh, wood: mTeak, light: m3dWhite };
        buildFencedTennisCourt(LMK, ctx.LK, fITC, yDeckTC + 0.08, { u: 89.2,  v: -24.4, apronW: 16.4, apronL: 35.6, fenceH: 4.15, withLights: true }, tcMats, fid);
        buildFencedTennisCourt(LMK, ctx.LK, fITC, yDeckTC + 0.08, { u: 106.4, v: -24.4, apronW: 16.4, apronL: 35.6, fenceH: 4.15, withLights: true }, tcMats, fid);
        // Warm stadium floodlight night rim strips along the upper cage rail so both rooftop courts read vividly at night!
        for (const cu of [81.2, 97.6, 114.4]) {
          LMK.put(m3dWhite, box(fITC, cu, -24.4, yDeckTC + 4.35, 0.18, 0.16, 33.5), fid);
        }
        // 5) North White Concrete Clubhouse & Spectator Viewing Gallery terrace overlooking both courts (Photo 2!)
        LMK.put(mItcCream, box(fITC, 78.1, -24.3, yDeckTC,        4.6, 0.35, 42.6), fid);
        LMK.put(mItcCream, box(fITC, 78.1, -24.3, yDeckTC + 3.25, 4.9, 0.38, 43.2), fid);
        LMK.put(mItcTealG, box(fITC, 76.6, -24.3, yDeckTC + 0.35, 1.4, 2.90, 34.0), fid);
        for (let cv = -44.0; cv <= -4.5; cv += 5.6) {
          LMK.put(mWhite, box(fITC, 80.1, cv, yDeckTC + 0.35, 0.36, 2.95, 0.36), fid);
        }
        LMK.put(mSilver, box(fITC, 80.25, -24.3, yDeckTC + 1.15, 0.10, 0.14, 42.2), fid);
      }

      // ---- F. LUSH TROPICAL ROOFTOP LAGOON POOL SANCTUARY + NE MEP YARD (u = 30.5..74.0, v = -59.0..-2.2, y = 24.5 m, Photo 2!) ----
      {
        const yP = H_POD;
        // Raised resort garden slab + lush green tropical lawn perimeter + warm teak lounging deck
        LMK.put(mLawnRoof, box(fITC, 52.2, -24.0, yP - 0.05, 42.6, 0.34, 43.6), fid);
        LMK.put(mTeak,     box(fITC, 52.4, -22.5, yP + 0.25, 34.0, 0.32, 33.0), fid);
        // Sculpted Recessed Organic Turquoise Lagoon Pool strictly inside u=37..67, v=-38..-10 (ZERO overhang!)
        const poolCtrl = [
          fITC.P(40.5, -16.5), fITC.P(46.5, -11.0), fITC.P(57.5, -11.8), fITC.P(64.5, -18.5),
          fITC.P(63.5, -29.5), fITC.P(55.5, -35.8), fITC.P(44.5, -34.0), fITC.P(39.0, -25.5),
        ];
        const [br0x, br0z] = fITC.P(51.5, -13.0);
        const [br1x, br1z] = fITC.P(52.5, -21.0);
        buildRecessedOrganicPool(LMK, ctx.LK, poolCtrl, yP + 0.56, {
          samples: 36, copingW: 0.85, copingH: 0.24, basinDepth: 0.42,
          bridge: { x0: br0x, z0: br0z, x1: br1x, z1: br1z, width: 2.3, archRise: 0.58 },
        }, { coping: mWhite, copingLight: mItcCream, basin: mBasin, water: poolWater, wood: mTeak, dark: mSlate }, fid);
        // Sculpted poolside sun loungers with ribbed parasols + resort timber shade pergola
        const fDeckMats = { wood: mTeak, cushion: mCushion, canopy: mCushion, stone: mWhite, dark: mSlate };
        for (const [lu, lv] of [[42.5, -7.8], [50.0, -7.6], [58.0, -7.8], [67.8, -22.0]]) {
          buildResortPoolDeckFurniture(LMK, ctx.LK, fITC, { kind: 'loungerPair', u: lu, v: lv, yDeck: yP + 0.56 }, fDeckMats, fid);
        }
        buildResortPoolDeckFurniture(LMK, ctx.LK, fITC, { kind: 'pergola', u: 35.8, v: -34.0, yDeck: yP + 0.56, w: 6.4, d: 4.8, h: 2.9 }, fDeckMats, fid);
        // 22 Lush GPU Wind-Animated Tropical Palms & Canopy Trees framing the pool behind the white colonnade (Photo 2!)
        const roofPalms = [
          [32.5, -5.2, 3, 0.92], [36.5, -4.5, 0, 0.78], [41.0, -4.2, 3, 0.98], [46.5, -4.0, 1, 0.72],
          [52.0, -4.2, 3, 0.94], [57.5, -4.4, 3, 0.88], [63.5, -4.6, 0, 0.80], [69.0, -5.0, 3, 0.96],
          [72.2, -9.5, 1, 0.74], [72.0, -16.5, 3, 0.90], [71.8, -24.0, 0, 0.76], [71.5, -33.5, 3, 0.92],
          [66.5, -40.5, 1, 0.78], [59.0, -41.5, 3, 0.94], [51.0, -41.8, 0, 0.82], [43.5, -41.5, 3, 0.90],
          [35.5, -40.8, 1, 0.75], [32.2, -26.5, 3, 0.88], [32.2, -16.5, 0, 0.74], [48.5, -24.5, 3, 0.76],
        ];
        for (const [pu, pv, sp, sc] of roofPalms) {
          const [tx, tz] = fITC.P(pu, pv);
          LMK.put(mItcCream, cyl(tx, tz, yP + 0.28, 0.42, 0.95, 0.85, 8), fid);
          ctx.state.EXTRA_TREES.push([tx, tz, sp, sc, 0.5, 2, yP + 0.55]);
        }
        // NE Louvered Mechanical & Chiller Yard tucked behind the pool garden (Photo 2 upper-middle!)
        buildLouveredMepYard(LMK, ctx.LK, fITC, {
          u: 46.0, v: -52.8, yRoof: yP, w: 34.0, d: 11.2, h: 3.85, nFans: 4, withDucts: true,
        }, { pad: gg.matConcreteSlab, screen: mWhite, dark: mSlate, pipe: mSilver }, fid);
        LMK.put(mItcCream, box(fITC, 68.5, -52.8, yP, 9.5, 3.2, 10.5), fid);
        LMK.put(mWhite,    box(fITC, 68.5, -52.8, yP + 3.2, 9.8, 0.25, 10.8), fid);
      }

      // ---- G. SE EMERALD-TEAL REFLECTIVE GLASS CORNER ROTUNDA DRUM (u = 108.4, v = -49.6, R = 10.6 m, OPEN RING TOP — NO DOME! Photo 1, 2, 4!) ----
      {
        const [rx, rz] = fITC.P(108.4, -49.6);
        const yRotGlassTop = 33.8;
        const yRotCrownTop = 36.2;
        // Ground dark bronze rotunda base plinth
        LMK.put(mSlate,    cyl(rx, rz, -0.20, 3.80, 10.55, 10.55, 32), fid);
        // Reflective emerald-teal curved curtain-wall drum rising prominently above the tennis court superstructure!
        LMK.put(mItcTealG, cyl(rx, rz, 3.55, yRotGlassTop - 3.55, 10.42, 10.42, 32), fid);
        // 9 Crisp projecting white horizontal spandrel ring bands wrapping the drum (1:1 Photo 4!)
        for (let yBand = 4.2; yBand <= 33.6; yBand += 3.65) {
          LMK.put(mWhite, cyl(rx, rz, yBand, 0.46, 10.76, 10.76, 32), fid);
        }
        // 24 Slender vertical aluminum curtain-wall mullion ribs around drum perimeter
        for (let s = 0; s < 24; s++) {
          const a = (s / 24) * Math.PI * 2;
          LMK.put(mSilver, cyl(rx + Math.cos(a) * 10.48, rz + Math.sin(a) * 10.48, 3.6, yRotGlassTop - 3.6, 0.08, 0.08, 6), fid);
        }
        // OPEN HOLLOW CIRCULAR RING PARAPET CROWN (y = 33.8 .. 36.2 m — NO GLASS DOME! Matches Photo 2 & 4!)
        const rotOuter = circleRing(rx, rz, 10.78, 32);
        const rotCap   = circleRing(rx, rz, 10.98, 32);
        LMK.put(mItcWeath, hollowParapet(rotOuter, yRotGlassTop - 0.1, yRotCrownTop, 0.0, 1.15), fid);
        LMK.put(mChamp,    hollowParapet(rotCap,   yRotCrownTop - 0.25, yRotCrownTop + 0.16, 0.0, 1.35), fid);
        LMK.put(mChamp,    hollowParapet(rotCap,   yRotGlassTop + 0.70, yRotGlassTop + 0.94, 0.0, 0.38), fid);
        // Recessed mechanical roof deck inside the hollow open ring + structural maintenance cross-girders
        LMK.put(mRoofDeck, cyl(rx, rz, yRotGlassTop - 0.15, 0.30, 9.75, 9.75, 28), fid);
        const fRot = frame(rx, rz, angITC);
        LMK.put(mSlate,    box(fRot, 0, 0, yRotGlassTop + 0.15, 18.8, 0.28, 0.38), fid);
        LMK.put(mSlate,    box(fRot, 0, 0, yRotGlassTop + 0.15, 0.38, 0.28, 18.8), fid);
        LMK.put(mItcWeath, box(fRot, -2.5, 1.5, yRotGlassTop + 0.15, 4.6, 1.45, 3.8), fid);
        // Upper rotunda crown sign ('TRENZ' style backlit teal/white architectural band facing Satrio SW, Photo 1!)
        const [trx, trz] = fITC.P(116.4, -41.6);
        const dtn = Math.hypot(trx - rx, trz - rz) || 1;
        put3DText(LMK, m3dWhite, 'TRENZ', rx + ((trx - rx) / dtn) * 10.85, 32.0, rz + ((trz - rz) / dtn) * 10.85, (trx - rx) / dtn, (trz - rz) / dtn, 1.25, 0.24, fid, 0.12, 0.16);
      }

      if (fid >= 0) Object.assign(FT[fid], { top: 37, hTxt: '24.5 m (+ tenis 31 m & rotonda 36 m)', hSrc: 'ITC Kuningan (rekonstruksi 1:1 foto aktual): parkir spiral silinder NW, 4 dek parkir terbuka berkolonade, kolam laguna tropis atap, blok lapangan tenis +6,5 m berparapet lengkung, & rotunda kaca hijau zamrud ber-ring atap terbuka.' });
    }

    // ---- H. APARTEMEN AMBASSADOR II ITC KUNINGAN (p w660496969 — 152 m H-Notched White & Emerald-Green Tower, Photo 1-3!) ----
    {
      const twFid = BID.get('w660496969') ?? (itc ? itc.fid : -1);
      const twRing = tw2P ? orient(tw2P.r.map(pts2))[0] : [
        fITC.P(-0.5, -6.2), fITC.P(-0.5, -45.2), fITC.P(11.7, -45.1), fITC.P(11.9, -35.1),
        fITC.P(17.1, -35.3), fITC.P(17.1, -44.8), fITC.P(28.6, -45.0), fITC.P(29.1, -6.1),
        fITC.P(16.4, -6.1), fITC.P(16.7, -14.6), fITC.P(12.0, -14.6), fITC.P(12.2, -6.2),
      ];
      const H_TW2 = 152.0;
      const yTwStart = 24.5;
      // Grounded off-white concrete inner structural core INSET 0.72 m so ALL 4 elevations' recessed emerald-green windows & balconies sit cleanly OUTSIDE the core (zero solid-wall burial, full night window glow!)
      const twCore = safeInset(twRing, 0.72) || twRing;
      LMK.put(mItcCream, ext([twCore], -0.20, H_TW2), twFid);
      // Solid white structural corner & H-notch shear walls anchoring the exact outer perimeter from podium to parapet
      LMK.put(mItcCream, ext([twRing], -0.20, yTwStart + 1.2), twFid);
      for (const [vx, vz] of twRing) {
        LMK.put(mItcCream, cyl(vx, vz, yTwStart, H_TW2 - yTwStart + 0.2, 0.95, 0.95, 8), twFid);
      }
      // Solid white H-wing corner return bands wrapping the 4 outer tower corners cleanly
      for (const [cu, cv] of [[0.6, -7.2], [27.8, -7.2], [0.6, -44.0], [27.8, -44.0]]) {
        LMK.put(mItcCream, box(fITC, cu, cv, yTwStart, 2.6, H_TW2 - yTwStart, 2.6), twFid);
      }
      profiledParapet(LMK, twRing, H_TW2, { parH: 2.1, wallT: 0.95, capOut: 0.28, deckMat: mRoofDeck, wallMat: mItcCream, capMat: mWhite, fid: twFid });

      // Signature Emerald-Green Vertical Balcony & Bay-Window Stripes on ALL 4 elevations (32 visible floors above podium!)
      const nFl = 32;
      // 1) South Face (u = 29.05, v = -6.1 .. -45.0 — huge facade overlooking pool & Satrio, 6 green vertical columns!)
      const fTwS = frame(...fITC.P(29.05, -6.1), angITC - Math.PI * 0.5);
      recessedBayGrid(LMK, fTwS, {
        u0: 2.2, u1: 36.6, y0: yTwStart + 1.0, y1: H_TW2 - 2.0, vFace: 0.08, outDir: 1,
        cols: 6, floors: nFl, pierW: 1.45, spandrelH: 0.96, recessD: 0.56, sillD: 0.24,
        wallMat: mItcCream, glassMat: mItcResG, sillMat: mItcEmr, fid: twFid,
      });
      // 2) North Face (u = -0.55, v = -45.2 .. -6.2 — 6 green vertical columns!)
      const fTwN = frame(...fITC.P(-0.55, -45.2), angITC + Math.PI * 0.5);
      recessedBayGrid(LMK, fTwN, {
        u0: 2.2, u1: 36.6, y0: yTwStart + 1.0, y1: H_TW2 - 2.0, vFace: 0.08, outDir: 1,
        cols: 6, floors: nFl, pierW: 1.45, spandrelH: 0.96, recessD: 0.56, sillD: 0.24,
        wallMat: mItcCream, glassMat: mItcResG, sillMat: mItcEmr, fid: twFid,
      });
      // 3) West Twin H-Wing Faces (u = -0.5..12.2 & u = 16.4..29.1 at v = -6.1 — each wing has 1 crisp centered green bay stripe!)
      for (const [wu0, wu1] of [[1.8, 10.4], [18.2, 27.0]]) {
        recessedBayGrid(LMK, fITC, {
          u0: wu0, u1: wu1, y0: yTwStart + 1.0, y1: H_TW2 - 2.0, vFace: -6.02, outDir: 1,
          cols: 2, floors: nFl, pierW: 0.85, spandrelH: 0.96, recessD: 0.55, sillD: 0.22,
          wallMat: mItcCream, glassMat: mItcResG, sillMat: mItcEmr, fid: twFid,
        });
      }
      // 4) East Twin H-Wing Faces (u = -0.5..11.7 & u = 17.1..28.6 at v = -45.1)
      for (const [eu0, eu1] of [[1.8, 10.2], [18.4, 26.8]]) {
        recessedBayGrid(LMK, fITC, {
          u0: eu0, u1: eu1, y0: yTwStart + 1.0, y1: H_TW2 - 2.0, vFace: -45.18, outDir: -1,
          cols: 2, floors: nFl, pierW: 0.85, spandrelH: 0.96, recessD: 0.55, sillD: 0.22,
          wallMat: mItcCream, glassMat: mItcResG, sillMat: mItcEmr, fid: twFid,
        });
      }
      // Stepped White Rooftop Mechanical Penthouse + Louvered MEP + 6 Tall Telecom/Lightning Masts + Red Aviation Beacons (Photo 3!)
      LMK.put(mItcCream, box(fITC, 14.3, -25.6, H_TW2,       18.5, 6.4, 22.0), twFid);
      LMK.put(mWhite,    box(fITC, 14.3, -25.6, H_TW2 + 6.4, 19.0, 0.45, 22.5), twFid);
      LMK.put(mItcCream, box(fITC, 14.3, -25.6, H_TW2 + 6.8, 11.2, 4.2, 13.4), twFid);
      LMK.put(mWhite,    box(fITC, 14.3, -25.6, H_TW2 + 11.0, 11.6, 0.35, 13.8), twFid);
      buildLouveredMepYard(LMK, ctx.LK, fITC, { u: 14.3, v: -39.5, yRoof: H_TW2, w: 16.0, d: 6.8, h: 3.4, nFans: 3 }, { pad: gg.matConcreteSlab, screen: mSilver, dark: mSlate, pipe: mWhite }, twFid);
      // 6 Tall rooftop communication/lightning antenna masts matching Photo 3 skyline silhouette
      const mastsTw2 = [[4.0, -10.5, 13.5], [24.5, -10.5, 15.0], [5.0, -39.0, 14.0], [24.0, -39.0, 12.5], [11.5, -21.0, 19.5], [17.5, -29.5, 17.5]];
      for (const [mu, mv, mh] of mastsTw2) {
        const [mx, mz] = fITC.P(mu, mv);
        const yM0 = (mu > 8 && mu < 20 && mv < -18 && mv > -33) ? H_TW2 + 10.8 : H_TW2 + 1.2;
        LMK.put(mSilver, cyl(mx, mz, yM0, mh, 0.14, 0.34, 8), twFid);
        LMK.put(mWhite,  cyl(mx, mz, yM0 + mh * 0.45, 1.4, 0.48, 0.48, 8), twFid);
        LMK.put(m3dRed,  new THREE.SphereGeometry(0.32, 8, 6).translate(mx, yM0 + mh + 0.25, mz), twFid);
      }
      if (twFid >= 0 && FT[twFid]) Object.assign(FT[twFid], { top: H_TW2 + 24, hTxt: '152 m (38 plantas)', hSrc: 'Apartemen Ambassador II ITC Kuningan (1:1 foto aktual): menara putih berbentuk H berpita balkon hijau zamrud & mahkota menara antena.' });
    }

    // ---- I. ACTUAL OSM ARCHED EMERALD-GREEN ROOF SKYBRIDGE (w660496971, u = 75.7..103.1, v = -93.4..-60.0, Photo 4!) ----
    {
      const brFid = sky ? sky.fid : (itc ? itc.fid : -1);
      const uMid = 89.4, uW = 27.4;
      const v0 = -60.0, v1 = -93.4, vMid = (v0 + v1) * 0.5, spanV = v0 - v1; // 33.4 m span!
      // 1) Twin grounded bridge structural support piers flanking the street roadway below (clear underpass y = 0..8.4 m!)
      for (const vPier of [v0 - 1.4, v1 + 1.4]) {
        for (const uPier of [78.2, 89.4, 100.6]) {
          LMK.put(mItcWeath, box(fITC, uPier, vPier, -0.20, 2.2, 9.2, 2.2), brFid);
        }
      }
      // 2) Structural dark steel transfer belly deck (y = 8.4 .. 9.6 m) spanning cleanly over the street!
      LMK.put(mSlate, box(fITC, uMid, vMid, 8.4, uW + 0.4, 1.25, spanV + 2.4), brFid);
      // 3) 3-Level Enclosed Retail Skybridge Core (y = 9.6 .. 22.8 m) with alternating crisp white spandrels & emerald-teal ribbon windows (Photo 4!)
      LMK.put(mItcCream, box(fITC, uMid, vMid, 9.6, uW - 0.6, 13.2, spanV + 1.8), brFid);
      for (const uFace of [75.7, 103.1]) {
        const sDir = uFace > uMid ? 1 : -1;
        // Continuous emerald-teal ribbon window bands on 3 levels
        for (const yWin of [10.8, 14.8, 18.8]) {
          LMK.put(mItcTealG, box(fITC, uFace + sDir * 0.08, vMid, yWin, 0.32, 2.55, spanV - 1.4), brFid);
        }
        // Projecting crisp horizontal white concrete stripe bands dividing each bridge level (unmistakable in Photo 4!)
        for (const ySp of [9.6, 13.4, 17.4, 21.4]) {
          LMK.put(mWhite, box(fITC, uFace + sDir * 0.22, vMid, ySp, 0.54, 1.32, spanV + 1.4), brFid);
        }
        // Intermediate vertical dark pilasters along the bridge span
        for (let k = 0; k <= 4; k++) {
          const vp = v1 + 1.2 + (k / 4) * (spanV - 2.4);
          LMK.put(mItcCream, box(fITC, uFace + sDir * 0.16, vp, 9.6, 0.48, 13.2, 1.15), brFid);
        }
      }
      // 4) SIGNATURE SWEEPING CURVED EMERALD-GREEN ARCHED BARREL ROOF (y = 22.8 .. 27.0 m, arching across v from ITC to Ambasador! Photo 4!)
      const nArchSeg = 14;
      const archRise = 4.15;
      const roofPts = [];
      const gablePts = [];
      for (let k = 0; k < nArchSeg; k++) {
        const t0 = k / nArchSeg, t1 = (k + 1) / nArchSeg;
        const va = v1 - 0.6 + t0 * (spanV + 1.2);
        const vb = v1 - 0.6 + t1 * (spanV + 1.2);
        const ya = 22.75 + Math.sin(t0 * Math.PI) * archRise;
        const yb = 22.75 + Math.sin(t1 * Math.PI) * archRise;
        const pN0 = fITC.P3(75.2, va, ya), pS0 = fITC.P3(103.6, va, ya);
        const pS1 = fITC.P3(103.6, vb, yb), pN1 = fITC.P3(75.2, vb, yb);
        roofPts.push(pN0, pS0, pS1, pN0, pS1, pN1);
        // Arch side spandrel gables on North & South faces so zero open gap exists beneath the sweeping green roof!
        const bS0 = fITC.P3(103.2, va, 22.65), bS1 = fITC.P3(103.2, vb, 22.65);
        const bN0 = fITC.P3(75.6, va, 22.65),  bN1 = fITC.P3(75.6, vb, 22.65);
        gablePts.push(bS0, bS1, pS1, bS0, pS1, pS0);
        gablePts.push(bN0, pN0, pN1, bN0, pN1, bN1);
        // White arched fascia rib accents every 2 segments
        if (k % 2 === 0 || k === nArchSeg - 1) {
          LMK.put(mWhite, box(fITC, uMid, (va + vb) * 0.5, (ya + yb) * 0.5 - 0.08, uW + 1.1, 0.34, 0.42), brFid);
        }
      }
      LMK.put(mItcEmr,   tris(roofPts), brFid);
      LMK.put(mItcTealG, tris(gablePts), brFid);
      if (brFid >= 0 && FT[brFid]) Object.assign(FT[brFid], { top: 27.5, hTxt: '27 m (skybridge 3 plantas)', hSrc: 'Skybridge ITC Kuningan – Mall Ambasador (1:1 foto aktual): jembatan ritel bertingkat 3 lantai beratap kubah lengkung hijau zamrud.' });
    }

    // ---- J. ACTUAL OSM L-SHAPED REAR PARKING & SERVICE ANNEX (w660496970, y = -0.2 .. 20.5 m) ----
    if (anx) {
      const H_ANX = 20.5;
      LMK.put(mItcCream, ext([anx.ring], -0.20, H_ANX), anx.fid);
      profiledParapet(LMK, anx.ring, H_ANX, { parH: 1.25, wallT: 0.78, capOut: 0.20, deckMat: mRoofDeck, wallMat: mItcCream, capMat: mWhite, fid: anx.fid });
      // Recessed parking deck ventilation bands along perimeter edges
      for (let i = 0; i < anx.ring.length; i++) {
        const a = anx.ring[i], b = anx.ring[(i + 1) % anx.ring.length];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (l < 8.0) continue;
        const tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l;
        let nx = tz, nz = -tx;
        const mx = (a[0] + b[0]) * 0.5, mz = (a[1] + b[1]) * 0.5;
        if (inRing(mx + nx * 0.4, mz + nz * 0.4, anx.ring)) { nx = -nx; nz = -nz; }
        const fE = frame(a[0], a[1], Math.atan2(b[1] - a[1], b[0] - a[0]));
        const oDir = (fE.v[0] * nx + fE.v[1] * nz) >= 0 ? 1 : -1;
        for (let yl = 5.2; yl <= H_ANX - 2.6; yl += 3.2) {
          LMK.put(mGarVoid, box(fE, l * 0.5, oDir * 0.08, yl, l - 2.2, 1.35, 0.28), anx.fid);
          LMK.put(mWhite,   box(fE, l * 0.5, oDir * 0.16, yl - 0.25, l - 1.6, 0.28, 0.34), anx.fid);
        }
      }
      if (anx.fid >= 0) Object.assign(FT[anx.fid], { top: H_ANX + 2, hTxt: '20.5 m (anexo de aparcamiento 5 plantas)', hSrc: 'Annex Parkir & Servis Utara penghubung ITC Kuningan dan Mall Ambasador.' });
    }

    // ---- K. MALL AMBASADOR (w121158396 — Cream/Teal/Burgundy Satrio Facade + Twin White Vault Skylights + Resort Lap Pool + Chiller Yard!) ----
    if (amb) {
      const H = H_POD;
      const fid = amb.fid;
      dressMallPerimeter(amb, H, {
        wallMat: mItcCream, glassMat: mItcTealG, accentMat: mItcBurg,
        signText: 'MAL AMBASADOR', signMat: m3dWhite, preferDir: [0, 1], floors: 5,
        parH: 1.35, capMat: mWhite, deckMat: mRoofDeck,
      });
      // Photo 4 signature Satrio Burgundy-Red & Teal Retail Facade Signage Bays on Mall Ambasador West-South corner
      for (const mv of [-103.5, -122.0, -142.0, -162.0]) {
        LMK.put(mItcBurg, box(fITC, 116.75, mv, 14.5, 0.38, 4.8, 12.2), fid);
        LMK.put(mWhite,   box(fITC, 116.92, mv, 16.5, 0.14, 0.42, 10.6), fid);
      }
      // Twin Bright-White Arched Vault Spaceframe Skylights right next to ITC Rotunda & Skybridge (1:1 Photo 2 upper-right + z18 satellite!)
      const [s1x, s1z] = fITC.P(89.0, -114.5);
      const [s2x, s2z] = fITC.P(89.0, -131.5);
      buildSpaceframeSkylight(LMK, ctx.LK, { kind: 'barrel', cx: s1x, cz: s1z, yRoof: H, ang: angITC, len: 34.0, span: 12.5, rise: 3.4, curbH: 0.78, nRibs: 9 }, { curb: mWhite, frame: mWhite, glass: mCushion }, fid);
      buildSpaceframeSkylight(LMK, ctx.LK, { kind: 'barrel', cx: s2x, cz: s2z, yRoof: H, ang: angITC, len: 34.0, span: 12.5, rise: 3.4, curbH: 0.78, nRibs: 9 }, { curb: mWhite, frame: mWhite, glass: mCushion }, fid);
      // Sculpted Recessed Turquoise Resort Rooftop Pool + Teak Sun Deck + Sun Loungers + Wind-Animated Palms (Photo 2 upper-right!)
      LMK.put(mTeak, box(fITC, 89.5, -158.0, H + 0.12, 34.0, 0.42, 32.0), fid);
      const ambPoolCtrl = [
        fITC.P(77.5, -149.0), fITC.P(84.5, -145.5), fITC.P(96.5, -146.5), fITC.P(102.0, -154.0),
        fITC.P(101.0, -166.5), fITC.P(92.0, -170.0), fITC.P(81.0, -168.5), fITC.P(76.5, -159.0),
      ];
      buildRecessedOrganicPool(LMK, ctx.LK, ambPoolCtrl, H + 0.56, {
        samples: 32, copingW: 0.82, copingH: 0.24, basinDepth: 0.42,
      }, { coping: mWhite, copingLight: mItcCream, basin: mBasin, water: poolWater, wood: mTeak }, fid);
      const fDeckMats = { wood: mTeak, cushion: mCushion, canopy: mCushion, stone: mWhite, dark: mSlate };
      for (const [lu, lv] of [[104.5, -151.0], [104.5, -159.0], [104.5, -166.5]]) {
        buildResortPoolDeckFurniture(LMK, ctx.LK, fITC, { kind: 'loungerPair', u: lu, v: lv, yDeck: H + 0.56 }, fDeckMats, fid);
      }
      for (const [pu, pv, sp] of [[75.5, -146.0, 3], [75.5, -156.0, 0], [75.5, -168.0, 3], [90.0, -173.0, 3], [105.0, -173.0, 1], [106.5, -144.0, 3]]) {
        const [tx, tz] = fITC.P(pu, pv);
        LMK.put(mItcCream, cyl(tx, tz, H + 0.24, 0.42, 0.90, 0.82, 8), fid);
        ctx.state.EXTRA_TREES.push([tx, tz, sp, 0.88, 0.5, 2, H + 0.55]);
      }
      // 4-Fan Louvered Chiller & MEP Yard (clean 3 m parapet setback!) + BMU safety track
      buildLouveredMepYard(LMK, ctx.LK, fITC, { u: 71.0, v: -135.0, yRoof: H, w: 11.0, d: 34.0, h: 3.85, nFans: 4 }, { pad: gg.matConcreteSlab, screen: mSilver, dark: mSlate, pipe: mWhite }, fid);
      buildBmuAndRoofSafety(LMK, ctx.LK, amb.ring, H + 0.2, { inset: 2.0, withCrane: false, withBeacons: true, beaconH: 2.8 }, { steel: mSilver, dark: mSlate, beacon: m3dRed }, fid);
      if (fid >= 0) Object.assign(FT[fid], { top: H + 8, hTxt: '24.5 m (6 plantas)', hSrc: 'Mall Ambasador Kuningan (1:1 foto & satelit): fasad krem-zamrud-marun, 2 skylight barrel-vault putih kembar, kolam renang dek resor atap, & chiller yard.' });
    }

    // ---- L. APARTEMEN AMBASADOR KUNINGAN (p w660496972 — 114 m White & Emerald-Green Tower on East Mall Ambasador, Photo 1 & 3!) ----
    {
      const twAFid = BID.get('w660496972') ?? (amb ? amb.fid : -1);
      const twARing = twAP ? orient(twAP.r.map(pts2))[0] : [
        fITC.P(102.3, -190.8), fITC.P(101.4, -231.1), fITC.P(76.7, -230.7), fITC.P(77.7, -190.4),
      ];
      const H_TWA = 114.0;
      // Inset inner core by 0.72 m so ALL 4 elevations of Apartemen Ambasador I display deep recessed emerald-green windows & warm night glow!
      const twACore = safeInset(twARing, 0.72) || twARing;
      LMK.put(mItcCream, ext([twACore], -0.20, H_TWA), twAFid);
      LMK.put(mItcCream, ext([twARing], -0.20, H_POD + 1.2), twAFid);
      for (const [vx, vz] of twARing) {
        LMK.put(mItcCream, cyl(vx, vz, H_POD, H_TWA - H_POD + 0.2, 0.95, 0.95, 8), twAFid);
      }
      for (const [cu, cv] of [[78.2, -192.0], [101.0, -192.0], [78.2, -229.6], [101.0, -229.6]]) {
        LMK.put(mItcCream, box(fITC, cu, cv, H_POD, 2.8, H_TWA - H_POD, 2.8), twAFid);
      }
      profiledParapet(LMK, twARing, H_TWA, { parH: 2.0, wallT: 0.90, capOut: 0.26, deckMat: mRoofDeck, wallMat: mItcCream, capMat: mWhite, fid: twAFid });
      const nFlA = 24;
      // Articulated recessed emerald-green balcony/window grids on all 4 elevations of Apartemen Ambasador I
      const fAS = frame(...fITC.P(102.0, -190.6), angITC - Math.PI * 0.5);
      recessedBayGrid(LMK, fAS, {
        u0: 2.4, u1: 37.8, y0: H_POD + 1.0, y1: H_TWA - 2.0, vFace: 0.08, outDir: 1,
        cols: 6, floors: nFlA, pierW: 1.45, spandrelH: 0.96, recessD: 0.56, sillD: 0.22,
        wallMat: mItcCream, glassMat: mItcResG, sillMat: mItcEmr, fid: twAFid,
      });
      const fAN = frame(...fITC.P(77.2, -230.8), angITC + Math.PI * 0.5);
      recessedBayGrid(LMK, fAN, {
        u0: 2.4, u1: 37.8, y0: H_POD + 1.0, y1: H_TWA - 2.0, vFace: 0.08, outDir: 1,
        cols: 6, floors: nFlA, pierW: 1.45, spandrelH: 0.96, recessD: 0.56, sillD: 0.22,
        wallMat: mItcCream, glassMat: mItcResG, sillMat: mItcEmr, fid: twAFid,
      });
      recessedBayGrid(LMK, fITC, {
        u0: 79.4, u1: 100.0, y0: H_POD + 1.0, y1: H_TWA - 2.0, vFace: -190.50, outDir: 1,
        cols: 4, floors: nFlA, pierW: 1.25, spandrelH: 0.96, recessD: 0.54, sillD: 0.20,
        wallMat: mItcCream, glassMat: mItcResG, sillMat: mItcEmr, fid: twAFid,
      });
      recessedBayGrid(LMK, fITC, {
        u0: 79.4, u1: 100.0, y0: H_POD + 1.0, y1: H_TWA - 2.0, vFace: -231.02, outDir: -1,
        cols: 4, floors: nFlA, pierW: 1.25, spandrelH: 0.96, recessD: 0.54, sillD: 0.20,
        wallMat: mItcCream, glassMat: mItcResG, sillMat: mItcEmr, fid: twAFid,
      });
      // Stepped white rooftop penthouse crown + MEP louvers + telecom masts + aviation beacons
      LMK.put(mItcCream, box(fITC, 89.5, -210.8, H_TWA,       15.0, 5.4, 24.0), twAFid);
      LMK.put(mWhite,    box(fITC, 89.5, -210.8, H_TWA + 5.4, 15.5, 0.40, 24.5), twAFid);
      LMK.put(mItcCream, box(fITC, 89.5, -210.8, H_TWA + 5.8,  9.2, 3.4, 13.0), twAFid);
      for (const [mu, mv, mh] of [[81.0, -196.0, 11.5], [98.0, -196.0, 10.5], [81.0, -225.0, 12.0], [98.0, -225.0, 11.0]]) {
        const [mx, mz] = fITC.P(mu, mv);
        LMK.put(mSilver, cyl(mx, mz, H_TWA + 1.2, mh, 0.12, 0.28, 8), twAFid);
        LMK.put(m3dRed,  new THREE.SphereGeometry(0.28, 8, 6).translate(mx, H_TWA + 1.2 + mh + 0.2, mz), twAFid);
      }
      if (twAFid >= 0 && FT[twAFid]) Object.assign(FT[twAFid], { top: H_TWA + 16, hTxt: '114 m (30 plantas)', hSrc: 'Apartemen Ambasador Kuningan (1:1 foto aktual): menara hunian precast putih berpita balkon hijau zamrud & penthouse mekanikal.' });
    }
  }

  /* 4) SETIABUDI ONE (w121129218 — Linear Rasuna Said lifestyle mall w/ terracotta truss spine, 4 stepped roof bays & half-moon canopies!) */
  {
    const m = getRec('w121129218');
    if (m) {
      const H = 19.5;
      dressMallPerimeter(m, H, { wallMat: mTan, glassMat: mGlassWarm, accentMat: mTerra, signText: 'SETIABUDI ONE', signMat: m3dRed, preferDir: [1, 0], floors: 3 });
      const sb = safeRoofBox(m.ring, { margin: 2.0, maxW: 1e4, maxD: 1e4 });
      if (sb) {
        const fS = frame(sb.cx, sb.cz, sb.ang);
        const longAlongU = sb.pw >= sb.pd;
        const L = longAlongU ? sb.pw : sb.pd, W = longAlongU ? sb.pd : sb.pw;
        const fL = longAlongU ? fS : frame(sb.cx, sb.cz, sb.ang + Math.PI * 0.5);
        // Signature full-length terracotta architectural roof truss spine (1:1 w121129218_Setiabudi_One.jpg!)
        LMK.put(mTerra, box(fL, 0, -W * 0.10, H + 0.2, L - 4, 2.2, 2.4), m.fid);
        // 4 stepped warm-tan cinema/atrium skylight roof bays along west wing
        for (let k = -1.5; k <= 1.5; k += 1.0) {
          const du = k * (L * 0.22);
          LMK.put(mTan, box(fL, du, -W * 0.28, H + 0.15, L * 0.18, 2.4, W * 0.34), m.fid);
          LMK.put(mWhite, box(fL, du, -W * 0.28, H + 2.55, L * 0.185, 0.28, W * 0.35), m.fid);
        }
        buildLouveredMepYard(LMK, ctx.LK, fL, { u: 0, v: W * 0.22, yRoof: H, w: 22, d: 10, h: 3.2, nFans: 3 }, { pad: gg.matConcreteSlab, screen: mSilver, dark: mSlate, pipe: mWhite }, m.fid);
        /* Authentic Cinema XXI marquee & verified Setiabudi One real-world tenant storefronts + alfresco parasols! */
        mountLogoOnFrame(ctx, fL, 0, W * 0.5 + 0.35, H - 3.6, 11.5, 3.4, 0, logoXxiM, { mat: mSlate, depth: 0.30, fid: m.fid, label: 'Setiabudi XXI' });
        const [xx, xz] = fL.P(0, W * 0.5 + 0.55);
        put3DText(LMK, m3dGold, 'CINEMA XXI', xx, H - 0.8, xz, fL.v[0], fL.v[1], 1.25, 0.22, m.fid, 0.12, 0.08);
        const s1Tenants = [
          [-L * 0.34, logoSbxM, 'Starbucks Setiabudi One'],
          [-L * 0.20, logoBkM,  'Burger King Setiabudi One'],
          [-L * 0.06, logoPhM,  'Pizza Hut Setiabudi One'],
          [ L * 0.08, logoHokM, 'HokBen Setiabudi One'],
          [ L * 0.22, logoSolM, 'Solaria Setiabudi One'],
          [ L * 0.36, logoSubM, 'Subway Setiabudi One'],
        ];
        for (const [tu, tLogo, tLbl] of s1Tenants) {
          mountLogoOnFrame(ctx, fL, tu, W * 0.5 + 0.28, 4.4, 5.4, 1.65, 0, tLogo, { mat: mSlate, depth: 0.22, fid: m.fid, label: tLbl });
          /* Outdoor alfresco cafe patio umbrella + teak table along promenade */
          const [px, pz] = fL.P(tu, W * 0.5 + 3.4);
          LMK.put(mTeak,    cyl(px, pz, 0.05, 0.78, 0.55, 0.55, 8), m.fid);
          LMK.put(mSlate,   cyl(px, pz, 0.05, 2.55, 0.06, 0.05, 6), m.fid);
          LMK.put(mCushion, cyl(px, pz, 2.50, 0.38, 1.65, 0.14, 10), m.fid);
        }
      }
      if (m.fid >= 0) Object.assign(FT[m.fid], { top: H + 6, hTxt: '19.5 m (4 plantas)', hSrc: 'Setiabudi One Rasuna Said (terverifikasi satelit z18 + direktori): rangka baja terakota, 4 modul atap, Cinema XXI, Starbucks, Burger King, Pizza Hut, HokBen, Solaria & Subway.' });
    }
  }

  /* 5) CITYWALK SUDIRMAN (w120827484 — 1:1 Verified SV May 2025 & Mar 2026:
        Crisp white/beige concrete grid + blue-green/teal glass curtain wall (#2D6E76),
        West Lobby frosted-glass & tilted white structural-fin canopy + navy WEST LOBBY sign,
        dark-brown veined marble planter walls + tiered stone fountain + 3D CITYWALK/SUDIRMAN monument,
        real tenant logos (Starbucks, J.CO, Indomaret, Lawson, Kopi Kenangan, BCA),
        north-flank HALO/CIAO mural panels, & north-shifted helipad clear of CityLofts w155097883!) */
  {
    const m = getRec('w120827484');
    if (m) {
      const H = 30.5;
      dressMallPerimeter(m, H, { wallMat: mWhite, glassMat: mCwTealG, accentMat: mCwBlue, signText: 'CITYWALK SUDIRMAN', signMat: m3dWhite, preferDir: [-1, 0], floors: 6 });
      const fW = frame(m.cx, m.cz, m.ang);
      const cwW = m.x1 - m.x0, cwD = m.z1 - m.z0;

      /* Keep north roof helipad & MEP strictly north of CityLofts (w155097883 starts at z=2806!) -> ZERO roof overlap! */
      const fNorth = frame(m.cx - 8.0, 2786.5, m.ang);
      const hpS = 16.5;
      LMK.put(mSlate,   box(fNorth, 0, 0, H + 0.1, hpS + 1.8, 1.8, hpS + 1.8), m.fid);
      LMK.put(mHeliGrn, box(fNorth, 0, 0, H + 1.88, hpS, 0.22, hpS), m.fid);
      LMK.put(mWhite,   cyl(m.cx - 8.0, 2786.5, H + 2.10, 0.06, hpS * 0.34, hpS * 0.34, 24), m.fid);
      LMK.put(mHeliGrn, cyl(m.cx - 8.0, 2786.5, H + 2.13, 0.06, hpS * 0.28, hpS * 0.28, 24), m.fid);
      LMK.put(mWhite,   box(fNorth, -hpS * 0.11, 0, H + 2.16, 0.72, 0.06, hpS * 0.30), m.fid);
      LMK.put(mWhite,   box(fNorth,  hpS * 0.11, 0, H + 2.16, 0.72, 0.06, hpS * 0.30), m.fid);
      LMK.put(mWhite,   box(fNorth, 0, 0, H + 2.16, hpS * 0.22, 0.06, 0.72), m.fid);
      buildLouveredMepYard(LMK, ctx.LK, frame(m.cx + 26.0, 2787.0, m.ang), { u: 0, v: 0, yRoof: H, w: 18, d: 11, h: 3.4, nFans: 3 }, { pad: gg.matConcreteSlab, screen: mSilver, dark: mSlate, pipe: mWhite }, m.fid);

      /* Verified West Lobby Entrance (Jl. KH Mas Mansyur, x = m.x0): cantilevered frosted-glass & tilted white structural-fin canopy + navy WEST LOBBY fascia! */
      const fWest = frame(m.x0 - 3.6, m.cz - 3.0, 0);
      LMK.put(gg.matGraniteCurb, box(fWest, 0.4, 0, -0.15, 9.6, 0.32, 34.0), m.fid);
      LMK.put(mWhite,  box(fWest, 0, 0, 5.4, 8.2, 0.36, 22.0), m.fid);
      LMK.put(mSkylight, box(fWest, 0, 0, 5.76, 7.6, 0.12, 20.6), m.fid);
      LMK.put(mCwNavy, box(fWest, -4.05, 0, 5.2, 0.34, 1.05, 14.5), m.fid);
      put3DText(LMK, m3dWhite, 'WEST LOBBY', m.x0 - 7.82, 5.48, m.cz - 3.0, -1, 0, 0.56, 0.10, m.fid, 0.14, 0.06);
      for (let dz = -9.0; dz <= 9.0; dz += 4.5) {
        const gFin = new THREE.BoxGeometry(0.42, 6.2, 0.42);
        gFin.rotateZ(-0.22); gFin.translate(m.x0 - 6.8, 2.7, m.cz - 3.0 + dz);
        LMK.put(mWhite, gFin, m.fid);
      }
      /* Dark brown veined marble planter walls (#4E3B31) + tiered grey stone fountain + 3D CITYWALK / SUDIRMAN monument sign! */
      LMK.put(mCwMarble, box(fWest, -5.8, -11.5, -0.15, 2.8, 1.05, 10.5), m.fid);
      LMK.put(mLawnRoof, box(fWest, -5.8, -11.5,  0.88, 2.2, 0.45, 9.8),  m.fid);
      LMK.put(mCwMarble, box(fWest, -5.8,  11.5, -0.15, 2.8, 1.05, 10.5), m.fid);
      LMK.put(mLawnRoof, box(fWest, -5.8,  11.5,  0.88, 2.2, 0.45, 9.8),  m.fid);
      /* Tiered grey stone water fountain at West Lobby forecourt */
      LMK.put(mCwMarble, cyl(m.x0 - 7.4, m.cz + 11.2, -0.15, 0.68, 2.85, 2.75, 18), m.fid);
      LMK.put(poolWater, cyl(m.x0 - 7.4, m.cz + 11.2,  0.42, 0.18, 2.45, 2.45, 18), m.fid);
      LMK.put(mSilver,   cyl(m.x0 - 7.4, m.cz + 11.2,  0.45, 1.35, 1.05, 0.55, 14), m.fid);
      /* Iconic Street Monument: White 3D CITYWALK letters over royal-blue SUDIRMAN bar */
      const fMon = frame(m.x0 - 7.6, m.cz - 13.8, 0);
      LMK.put(mCwMarble, box(fMon, 0, 0, -0.15, 1.15, 0.65, 7.6), m.fid);
      LMK.put(mCwBlue,   box(fMon, 0, 0,  0.50, 0.72, 1.05, 6.8), m.fid);
      put3DText(LMK, m3dWhite, 'CITYWALK', m.x0 - 8.02, 1.72, m.cz - 13.8, -1, 0, 0.82, 0.18, m.fid, 0.14, 0.08);
      put3DText(LMK, m3dWhite, 'SUDIRMAN', m.x0 - 8.02, 0.82, m.cz - 13.8, -1, 0, 0.42, 0.10, m.fid, 0.18, 0.06);

      /* Verified Real-World CityWalk Sudirman Ground-Floor Retail Logos + Outdoor Dining Patios! */
      mountLogoOnFrame(ctx, frame(m.x0 - 0.15, m.cz - 3.0, 0), 0,  -9.5, 4.3, 5.4, 1.75, -Math.PI * 0.5, logoSbxM,  { mat: mSlate, depth: 0.22, fid: m.fid, label: 'Starbucks CityWalk Sudirman' });
      mountLogoOnFrame(ctx, frame(m.x0 - 0.15, m.cz - 3.0, 0), 0,   9.5, 4.3, 4.8, 1.60, -Math.PI * 0.5, logoJcoM,  { mat: mSlate, depth: 0.22, fid: m.fid, label: 'J.CO CityWalk Sudirman' });
      mountLogoOnFrame(ctx, frame(m.x0 - 0.15, m.cz - 3.0, 0), 0,  18.5, 4.3, 4.8, 1.50, -Math.PI * 0.5, logoBcaM,  { mat: mWhite, depth: 0.20, fid: m.fid, label: 'BCA CityWalk Sudirman' });
      /* Warm wood-slat Japanese dining facade (Gion Sushi / Sushi Tei) & outdoor dining parasols */
      LMK.put(mTeak, box(fWest, 2.8, 9.5, 0.2, 0.42, 3.8, 10.5), m.fid);
      for (const dz of [-15.5, -10.5, 4.5, 9.5, 15.5]) {
        const px = m.x0 - 5.2, pz = m.cz - 3.0 + dz;
        LMK.put(mTeak,    cyl(px, pz, 0.12, 0.76, 0.52, 0.52, 8), m.fid);
        LMK.put(mSlate,   cyl(px, pz, 0.12, 2.45, 0.05, 0.04, 6), m.fid);
        LMK.put(mCushion, cyl(px, pz, 2.42, 0.34, 1.45, 0.12, 10), m.fid);
      }
      /* North Flank (Jl. Karet Pasar Baru Timur 5, z = m.z0): Verified bright-blue HALO / CIAO murals + Lawson & Kopi Kenangan! */
      const fNorthWall = frame(m.cx, m.z0 - 0.18, 0);
      LMK.put(mCwMuralBl, box(fNorthWall, -24.0, 0, 1.2, 14.0, 5.4, 0.34), m.fid);
      put3DText(LMK, m3dWhite, 'HALO', m.cx - 24.0, 3.2, m.z0 - 0.42, 0, -1, 1.65, 0.16, m.fid, 0.16, 0.08);
      LMK.put(mCwMuralBl, box(fNorthWall,  18.0, 0, 1.2, 14.0, 5.4, 0.34), m.fid);
      put3DText(LMK, m3dWhite, 'CIAO', m.cx + 18.0, 3.2, m.z0 - 0.42, 0, -1, 1.65, 0.16, m.fid, 0.16, 0.08);
      mountLogoOnFrame(ctx, fNorthWall, -4.0,  -0.18, 4.3, 5.2, 1.60, Math.PI, logoLawM,  { mat: mWhite, depth: 0.22, fid: m.fid, label: 'Lawson CityWalk Sudirman' });
      mountLogoOnFrame(ctx, fNorthWall,  34.0, -0.18, 4.3, 5.2, 1.60, Math.PI, logoKopiM, { mat: mSlate, depth: 0.22, fid: m.fid, label: 'Kopi Kenangan CityWalk' });
      /* South Flank (CityLofts side): Verified ground-level Indomaret */
      mountLogoOnFrame(ctx, frame(m.cx - 26.0, m.z1 + 0.18, 0), 0, 0.18, 4.2, 5.4, 1.55, 0, logoIdmM, { mat: mWhite, depth: 0.22, fid: m.fid, label: 'Indomaret CityLofts Sudirman' });

      if (m.fid >= 0) Object.assign(FT[m.fid], { top: H + 7, hTxt: '30.5 m (6 plantas + helipad)', hSrc: 'CityWalk Sudirman (1:1 SV May 2025/Mar 2026): fasad grid putih & kaca toska, kanopi West Lobby bersirip miring, air mancur marmer gelap, Starbucks, J.CO, Indomaret, Lawson, BCA, mural HALO/CIAO & helipad utara.' });
    }
  }

  /* 7) CITY PLAZA WISMA MULIA (w122152128 — S-curved champagne commercial tower + stepped rooftop penthouses + BMU!) */
  {
    const m = getRec('w122152128');
    if (m) {
      const H = 42.0;
      dressMallPerimeter(m, H, { wallMat: mTan, glassMat: mGlassBlue, accentMat: mChamp, signText: 'CITY PLAZA', signMat: m3dGold, preferDir: [1, -1], floors: 9 });
      const sb = safeRoofBox(m.ring, { margin: 2.4, maxW: 1e4, maxD: 1e4 });
      if (sb) {
        const fP = frame(sb.cx, sb.cz, sb.ang);
        buildLouveredMepYard(LMK, ctx.LK, fP, { u: -sb.pw * 0.18, v: -sb.pd * 0.16, yRoof: H, w: 20, d: 14, h: 4.4, nFans: 3 }, { pad: gg.matConcreteSlab, screen: mTan, dark: mSlate, pipe: mSilver }, m.fid);
        buildLouveredMepYard(LMK, ctx.LK, fP, { u:  sb.pw * 0.18, v:  sb.pd * 0.18, yRoof: H, w: 18, d: 12, h: 3.8, nFans: 2 }, { pad: gg.matConcreteSlab, screen: mTan, dark: mSlate, pipe: mSilver }, m.fid);
        buildBmuAndRoofSafety(LMK, ctx.LK, m.ring, H + 0.15, { inset: 2.2, withCrane: true, withBeacons: true, beaconH: 3.2 }, { steel: mSilver, dark: mSlate }, m.fid);
      }
      if (m.fid >= 0) Object.assign(FT[m.fid], { top: H + 9, hTxt: '42 m (10 plantas)', hSrc: 'City Plaza Gatot Subroto (terverifikasi satelit z18): fasad batu sampanye berlekuk, penthouse chiller kembar, & rel BMU.' });
    }
  }

  /* 8) MENTENG HUIS (w481734017 — Dark charcoal modernist mall w/ central linear skylight strip & white cornice frame!) */
  {
    const m = getRec('w481734017');
    if (m) {
      const H = 14.0;
      dressMallPerimeter(m, H, { wallMat: mSlate, glassMat: mGlassWarm, accentMat: mWhite, signText: 'MENTENG HUIS', signMat: m3dWhite, preferDir: [1, 0], floors: 3, deckMat: mSlate });
      const sb = safeRoofBox(m.ring, { margin: 2.0, maxW: 1e4, maxD: 1e4 });
      if (sb) {
        const fM = frame(sb.cx, sb.cz, sb.ang);
        buildSpaceframeSkylight(LMK, ctx.LK, { kind: 'pitched', cx: sb.cx, cz: sb.cz, yRoof: H, ang: sb.ang, len: Math.min(34, sb.pw * 0.72), span: 7.5, rise: 1.8, curbH: 0.60, nRibs: 8 }, { curb: mWhite, frame: mSilver, glass: mSkylight }, m.fid);
        buildLouveredMepYard(LMK, ctx.LK, fM, { u: 0, v: sb.pd * 0.28, yRoof: H, w: 12, d: 8, h: 2.6, nFans: 2, withDucts: false }, { pad: gg.matConcreteSlab, screen: mWhite, dark: mSlate, pipe: mSilver }, m.fid);
      }
      if (m.fid >= 0) Object.assign(FT[m.fid], { top: H + 5, hTxt: '14 m (3 plantas)', hSrc: 'Menteng Huis Cikini (terverifikasi satelit z18): mal modernis arang berbingkai putih dengan pita skylight atrium tengah.' });
    }
  }

  /* 9) MENTENG CENTRAL (w293807197 — Boutique HOS Cokroaminoto mall w/ stepped metal pitched roof & chiller louvers!) */
  {
    const m = getRec('w293807197');
    if (m) {
      const H = 14.5;
      dressMallPerimeter(m, H, { wallMat: mTrav, glassMat: mGlassWarm, accentMat: mChamp, signText: 'MENTENG CENTRAL', signMat: m3dGold, preferDir: [-1, 0], floors: 3 });
      const sb = safeRoofBox(m.ring, { margin: 1.8, maxW: 1e4, maxD: 1e4 });
      if (sb) {
        const fM = frame(sb.cx, sb.cz, sb.ang);
        putProfiledHipRoof(LMK, ctx.LK, { roof: mSilver, fascia: mWhite, ridge: mSlate }, fM, -sb.pw * 0.36, sb.pw * 0.36, -sb.pd * 0.22, sb.pd * 0.22, H + 0.3, 3.2, m.fid, { overhang: 0.7, fasciaH: 0.25 });
        buildLouveredMepYard(LMK, ctx.LK, fM, { u: 0, v: sb.pd * 0.28, yRoof: H, w: 11, d: 7, h: 2.5, nFans: 2, withDucts: false }, { pad: gg.matConcreteSlab, screen: mSilver, dark: mSlate, pipe: mWhite }, m.fid);
      }
      if (m.fid >= 0) Object.assign(FT[m.fid], { top: H + 5, hTxt: '14.5 m (3 plantas)', hSrc: 'Menteng Central (terverifikasi satelit z18): mal butik Menteng berarkade kaca, atap pelana metal, & dek chiller ber-kisi.' });
    }
  }

  /* 10) MELAWAI PLAZA BLOK M (w516775412 — Classic Blok M mall w/ wide silver hipped atrium roof & twin north cooling towers!) */
  {
    const m = getRec('w516775412');
    if (m) {
      const H = 15.5;
      dressMallPerimeter(m, H, { wallMat: mTrav, glassMat: mGlassWarm, accentMat: mChamp, signText: 'MELAWAI PLAZA', signMat: m3dGold, preferDir: [0, 1], floors: 3 });
      const sb = safeRoofBox(m.ring, { margin: 2.0, maxW: 1e4, maxD: 1e4 });
      if (sb) {
        const fM = frame(sb.cx, sb.cz, sb.ang);
        putProfiledHipRoof(LMK, ctx.LK, { roof: mSilver, fascia: mWhite, ridge: mSlate }, fM, -sb.pw * 0.44, sb.pw * 0.44, -sb.pd * 0.32, sb.pd * 0.32, H + 0.3, 5.2, m.fid, { overhang: 0.9, fasciaH: 0.3 });
        // Twin white cylindrical cooling towers verified right along the north roof edge (`w516775412_Melawai_Plaza.jpg`!)
        for (const du of [-4.2, 4.2]) {
          const [cxC, czC] = fM.P(du, -sb.pd * 0.38);
          LMK.put(mWhite, cyl(cxC, czC, H, 3.2, 2.3, 2.1, 14), m.fid);
          LMK.put(mSlate, cyl(cxC, czC, H + 3.05, 0.25, 1.8, 1.8, 14), m.fid);
        }
      }
      if (m.fid >= 0) Object.assign(FT[m.fid], { top: H + 7, hTxt: '15.5 m (4 plantas)', hSrc: 'Melawai Plaza Blok M (terverifikasi satelit z18): atap limasan perak lebar & menara pendingin silinder kembar.' });
    }
  }
}
