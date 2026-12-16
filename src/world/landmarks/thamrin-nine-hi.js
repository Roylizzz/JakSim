import { buildUna, buildPullmanCourtyard } from './thamrin-hotel-passes.js';
import * as THREE from 'three';
import { pickEdgeFacing } from './official-logos.js';
import { buildHotelIndonesia } from './hotel-indonesia.js';
import { put3DText, put3DTextOnRing, put3DStandingSign, mk3DChannelMat, measure3DText } from './text-3d.js';

/**
 * Curated metadata & real-world heights for Wave 2: Bundaran HI & Thamrin Nine Showcase.
 * Every tower is `own: true` (zero Stage-2 ghost wireframes, zero generic OSM boxes) and carries
 * true 3D beveled extruded architectural channel lettering embedded directly into walls/canopies.
 */
export const THAMRIN_NINE_HI_CURATION = {
  w120691276: { n: 'Hotel Indonesia Kempinski Jakarta', h: 52, st: 3, t: 'hotel', own: true, note: 'Sayap Ramayana 14 lantai dan Ganesha 8 lantai. Akses Sky Pool dari lantai 17 Ramayana ke atap Grand Indonesia. Posisi detail dek diperkirakan dari foto.' },
  w1340527906:{ n: 'Kempinski Private Residences', h: 215, st: 3, t: 'apartments', own: true, note: 'Kempinski Private Residences (57 lantai, 215 m): menara hunian ultra-mewah sampanye-kaca hangat di kompleks Grand Indonesia / Hotel Indonesia.' },
  w374263985: { n: 'Mandarin Oriental Jakarta', h: 114, st: 3, t: 'hotel', own: true, note: 'Mandarin Oriental Jakarta (27 lantai, 114 m, Bundaran HI): menara grid beton putih-krem 11-bay jendela gelap, kipas emas 3D 11 bilah & huruf timbul MANDARIN ORIENTAL, podium kisi diamond putih 3D, 3 panel LED sudut, & taman kolam tropis Level 5.' },
  w120691360: { n: 'Wisma Nusantara', h: 117.5, st: 3, t: 'office', own: true, note: 'Wisma Nusantara (1972, 30 lantai, 117,5 m): pencakar langit rangka baja pertama Jakarta berpanel komposit putih-krem bersih, dinding geser samping putih pejal, 3 modul bertingkat, & huruf berdiri 3D WISMA NUSANTARA.' },
  w120691230: { n: 'Pullman Jakarta Indonesia Thamrin CBD', h: 45, st: 3, t: 'hotel', own: true, note: 'Pullman Jakarta Indonesia (14 lantai, 45 m, Jl. M.H. Thamrin): fasad putih-perak berpita sunshade horizontal tipis, podium kaca lebar bertiang putih, & huruf timbul 3D PULLMAN di atap & kanopi.' },
  w851599141: { n: 'Autograph Tower · Thamrin Nine', h: 383, st: 3, t: 'office', own: true, note: 'Autograph Tower Thamrin Nine (KPF, 383 m, 75 lantai, gedung tertinggi di Indonesia & Belahan Bumi Selatan): fasad kaca Low-E biru-gelap ber-sirip vertikal & horizontal, kotak kaca observatorium kantilever UP at Thamrin Nine menjorok selatan, & mahkota puncak asimetris.' },
  w851599140: { n: 'Luminary Tower · Pan Pacific Jakarta / PARKROYAL Serviced Suites', h: 304, st: 3, t: 'office', own: true, note: 'Menara multifungsi Thamrin Nine: perkantoran, hotel Pan Pacific Jakarta dan PARKROYAL Serviced Suites. Kolam semi-terbuka di lantai 71, terpisah dari podium Agora.' },
  w851599137: { n: 'Le Parc Terrace · Thamrin Nine', h: 32, st: 3, t: 'residential', own: true, note: 'Le Parc Terrace at Thamrin Nine (WATG): hunian mewah berlanggam klasik Paris krem batu kapur, balkon besi tempa, atap mansard gelap, & taman halaman pribadi.' },
  w851599138: { n: 'Le Parc Mansion · Thamrin Nine', h: 28, st: 3, t: 'residential', own: true, note: 'Le Parc Mansion at Thamrin Nine (WATG): klaster mansion eksklusif batu kapur krem-sampanye & taman courtyard hijau di jantung Thamrin Nine.' },
  w851599139: { n: 'Le Parc Townhomes · Thamrin Nine', h: 42, st: 3, t: 'residential', own: true, note: 'Le Parc Townhomes at Thamrin Nine (WATG): townhome vertikal klasik batu kapur krem menghadap taman courtyard Le Parc.' },
  w120827509: { n: 'UOB Plaza · Thamrin Nine', h: 194, st: 3, t: 'office', own: true, note: 'UOB Plaza Thamrin Nine (42 lantai, 194 m): arsitektur ikonik tumpukan kubus kaca biru-toska bergeser (offset stacked cubes), sabuk mekanikal gelap, mahkota biru kobalt miring, & huruf timbul 3D putih UOB + 5 bilah merah.' },
  w120827474: { n: 'Chubb Square · Thamrin Nine', h: 60, st: 3, t: 'office', own: true, note: 'Chubb Square Thamrin Nine: menara podium kaca reflektif gelap berbingkai pilar batu terang, kanopi kisi atap kantilever, & huruf timbul 3D CHUBB.' },
  w120827489: { n: 'Thamrin Plaza', h: 52.5, st: 3, t: 'office', own: true, note: 'Thamrin Plaza (Jl. M.H. Thamrin No. 9): perkantoran modern kaca biru-perak dengan sabuk spandrel aluminium & kanopi drop-off Jl. Thamrin.' },
  w120691263: { n: 'The City Tower (ICBC Tower)', h: 150, st: 3, t: 'office', own: true, note: 'The City Tower / ICBC Tower (32 lantai, 150 m, Jl. M.H. Thamrin No. 81): fasad kaca biru-baja melengkung nautilus dengan garis spandrel putih, mahkota rangka space-frame perak miring diagonal ikonik, & huruf timbul 3D ICBC + koin merah.' },
  w120827503: { n: 'Graha Mandiri (Imam Bonjol)', h: 143, st: 3, t: 'office', own: true, note: 'Graha Mandiri (32 lantai, 143 m, Jl. Imam Bonjol No. 61): menara putih-biru berpita horizontal khas & huruf timbul 3D MANDIRI + pita emas.' },
  w120691223: { n: 'Deutsche Bank Building', h: 118, st: 3, t: 'office', own: true, note: 'Deutsche Bank Building (Jl. Imam Bonjol No. 80, belakang Mandarin Oriental): podium granit gelap-perak & menara kaca biru-perak 118 m berlogo timbul 3D kotak miring Deutsche Bank.' },
  w120827487: { n: 'Kedutaan Besar Republik Federal Jerman', h: 18, st: 3, t: 'embassy', own: true, note: 'Kedutaan Besar Jerman Jakarta (Jl. M.H. Thamrin No. 1): kompleks diplomatik modernis putih-baja bertingkat dengan tembok keamanan, taman teduh, & plakat diplomatik.' },
  w481919574: { n: 'Eks Kedutaan Besar Inggris Raya (Heritage 1962)', h: 14, st: 3, t: 'office', own: true, note: 'Eks Gedung Kedutaan Besar Inggris (1962, sudut NE Bundaran HI): paviliun modernis tropis putih ber-brise-soleil & taman hijau di tepi Bundaran HI.' },
};

export function initThamrinNineHI(ctx) {
  const { frame } = ctx.LK;
  const {
    BID, FT, LMK, LMSKIP, OCC, REC, ROADS, addFeat,
    addDet, archGlassPBR, archSolidPBR, box, centroid, cyl, edges, ext,
    goldM, hoverable, inRing, lbGlow, matAndesite, matDarkCharc, matLeafD, matLeafL,
    matWhiteClean, obbOf, orient, patch, pts2, rep, scene, spireM, stoneLM,
    w1Bronze, w1Champ, w1Green, w1PO, w1Pool, woodLM,
  } = ctx;

  /* ---- Bespoke Photo-Verified PBR Materials (Unified with City Shader Grammar!) ---- */
  const matCreamWhite = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xdad5c9, roughness: 0.48, metalness: 0.05 }), 'hiCreamW', { scale: 0.34, wetK: 0.18 });
  const matPureWhite  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe4e3dc, roughness: 0.42, metalness: 0.06 }), 'hiPureW',  { scale: 0.32, wetK: 0.16 });
  const matWarmStone  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xded5c4, roughness: 0.50, metalness: 0.06 }), 'hiWarmSt', { scale: 0.36, wetK: 0.20 });
  const matLeParcStone= archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe6dcc8, roughness: 0.48, metalness: 0.05 }), 'hiLpStn',  { scale: 0.34, wetK: 0.20 });
  const matAluSilver  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xcbd3dc, roughness: 0.26, metalness: 0.68 }), 'hiAluSil', { scale: 0.36, wetK: 0.14 });
  const matCobaltUob  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1653b5, roughness: 0.30, metalness: 0.24 }), 'hiUobCob', { scale: 0.36, wetK: 0.16 });
  const matDarkSteel  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x242a32, roughness: 0.36, metalness: 0.52 }), 'hiDkStl',  { scale: 0.40, wetK: 0.16 });
  const matCrimsonBar = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x6f1924, roughness: 0.34, metalness: 0.22 }), 'hiCrmBar', { scale: 0.38, wetK: 0.16 });
  const matTeakDeck   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x8b6744, roughness: 0.68, metalness: 0.04 }), 'hiTeak',   { scale: 0.44, wetK: 0.24 });
  const matSlateRoof  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x343a44, roughness: 0.62, metalness: 0.18 }), 'hiSltRf',  { scale: 0.38, wetK: 0.22 });
  const matPlazaPave  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x4b5058, roughness: 0.78, metalness: 0.06 }), 'hiPlzPv',  { scale: 0.44, wetK: 0.26 });

  const matKempTealG  = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x145e5c, roughness: 0.07, metalness: 0.16, ...w1PO }), 'hiKempG', { floorH: 3.4, bayW: 2.2, envBoost: 1.85, nightLit: 1.55, warmTint: true });
  const matMoDarkG    = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x162230, roughness: 0.06, metalness: 0.14, ...w1PO }), 'hiMoG',   { floorH: 3.5, bayW: 2.2, envBoost: 1.65, nightLit: 1.70, warmTint: true });
  const matWismaBlueG = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x1f3a54, roughness: 0.07, metalness: 0.16, ...w1PO }), 'hiWismaG',{ floorH: 3.5, bayW: 2.1, envBoost: 1.75, nightLit: 1.15 });
  const matAutoGlass  = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x26485e, roughness: 0.05, metalness: 0.26, ...w1PO }), 'hiAutoG', { floorH: 4.0, bayW: 2.0, envBoost: 2.15, nightLit: 1.15 });
  const matLumGlass   = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x245368, roughness: 0.05, metalness: 0.24, ...w1PO }), 'hiLumG',  { floorH: 3.8, bayW: 2.0, envBoost: 2.10, nightLit: 1.28, warmTint: true });
  const matUobTealG   = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x155b66, roughness: 0.05, metalness: 0.22, ...w1PO }), 'hiUobG',  { floorH: 3.8, bayW: 2.1, envBoost: 2.05, nightLit: 1.15 });
  const matIcbcBlueG  = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x1e3852, roughness: 0.05, metalness: 0.26, ...w1PO }), 'hiIcbcG', { floorH: 3.9, bayW: 2.0, envBoost: 2.12, nightLit: 1.15 });
  const matChubbDarkG = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x1c2b3a, roughness: 0.06, metalness: 0.18, ...w1PO }), 'hiChubG', { floorH: 3.8, bayW: 2.2, envBoost: 1.85, nightLit: 1.15 });
  const matSkyDeckG   = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x4a7b94, roughness: 0.04, metalness: 0.28, ...w1PO }), 'hiSkyDG', { floorH: 4.5, bayW: 2.4, envBoost: 2.25, nightLit: 1.45, warmTint: true });

  /* ---- True 3D Extruded Illuminated Channel Letter Materials (ZERO flat billboard slabs!) ---- */
  const mat3dWhite = mk3DChannelMat(patch, rep, 'hi3dWht', 0xf6f7fa, 'vec3(1.22, 1.20, 1.16)', { dayGlow: 0.22, nightGlow: 1.85 });
  const mat3dRed   = mk3DChannelMat(patch, rep, 'hi3dRed', 0xd61e26, 'vec3(1.45, 0.22, 0.20)', { dayGlow: 0.24, nightGlow: 1.95 });
  const mat3dGold  = mk3DChannelMat(patch, rep, 'hi3dGld', 0xe2bc5c, 'vec3(1.32, 1.04, 0.44)', { dayGlow: 0.20, nightGlow: 1.85, metalness: 0.56 });
  const mat3dNavy  = mk3DChannelMat(patch, rep, 'hi3dNvy', 0x123876, 'vec3(0.45, 0.85, 1.45)', { dayGlow: 0.16, nightGlow: 1.75 });
  const mat3dDark  = mk3DChannelMat(patch, rep, 'hi3dDrk', 0x1c2432, 'vec3(0.95, 1.02, 1.15)', { dayGlow: 0.08, nightGlow: 1.75 });

  const matCoolLed = patch(new THREE.MeshStandardMaterial({ color: 0xeaf6ff, roughness: 0.18, emissive: 0x90d2ff, emissiveIntensity: 0.08 }), 'hiCoolLed', sh => {
    hoverable(sh);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float _hhL = uHour < 12.0 ? uHour + 24.0 : uHour;
        float _ledOn = smoothstep(17.65, 17.95, _hhL) * (1.0 - smoothstep(29.45, 29.75, _hhL));
        totalEmissiveRadiance += vec3(0.75, 1.12, 1.55) * (0.03 + 1.35 * max(uNight * 0.5, _ledOn)); }`);
  });
  const matWarmLed = patch(new THREE.MeshStandardMaterial({ color: 0xfff0cc, roughness: 0.20, emissive: 0xffce72, emissiveIntensity: 0.08 }), 'hiWarmLed', sh => {
    hoverable(sh);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float _hhL = uHour < 12.0 ? uHour + 24.0 : uHour;
        float _ledOn = smoothstep(17.55, 17.85, _hhL) * (1.0 - smoothstep(29.55, 29.85, _hhL));
        totalEmissiveRadiance += vec3(1.25, 0.92, 0.45) * (0.03 + 1.30 * max(uNight * 0.5, _ledOn)); }`);
  });
  /* Animated Mandarin Oriental Bundaran HI Flush 3-Facet Architectural Digital Display Shader */
  const matMoVideotron = patch(new THREE.MeshStandardMaterial({ color: 0x16428a, roughness: 0.14, metalness: 0.12 }), 'moVtronMat', sh => {
    hoverable(sh);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <color_fragment>', `#include <color_fragment>
      { float _t = uTime * 0.18;
        float _cyc = fract(_t * 0.12);
        vec2 _uv = vec2((vWPos.x + vWPos.z) * 0.055, clamp((vWPos.y - 4.0) / 13.5, 0.0, 1.0));
        float _band = smoothstep(0.42, 0.58, 0.5 + 0.5 * sin(_uv.x * 3.8 + _t * 1.4 - _uv.y * 2.2));
        float _goldRibbon = (1.0 - smoothstep(0.0, 0.08, abs(_uv.y - (0.28 + 0.08 * sin(_uv.x * 2.2 + _t)))));
        vec3 _deepSky = mix(vec3(0.05, 0.24, 0.62), vec3(0.08, 0.48, 0.84), _uv.y);
        vec3 _accent  = mix(vec3(0.06, 0.62, 0.88), vec3(0.92, 0.72, 0.26), smoothstep(0.45, 0.85, _cyc));
        vec3 _col = mix(_deepSky, _accent, _band * 0.55);
        _col = mix(_col, vec3(0.96, 0.84, 0.44), _goldRibbon * 0.72);
        /* subtle LED pixel micro-grid so screen reads as real architectural media wall */
        float _px = 0.94 + 0.06 * sin(vWPos.y * 14.0) * sin((vWPos.x + vWPos.z) * 14.0);
        diffuseColor.rgb = _col * _px; }`);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += diffuseColor.rgb * mix(0.48, 1.48, smoothstep(0.05, 0.65, uNight));`);
  });
  const matMoFlagRed = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc81e24, roughness: 0.62, metalness: 0.04, side: THREE.DoubleSide }), 'moFlgR', { scale: 0.4, wetK: 0.18 });
  const matMoFlagGold = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb68b34, roughness: 0.48, metalness: 0.22, side: THREE.DoubleSide }), 'moFlgG', { scale: 0.4, wetK: 0.16 });
  const matMoParasol = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1aa69c, roughness: 0.54, metalness: 0.04, side: THREE.DoubleSide }), 'moPrsl', { scale: 0.42, wetK: 0.18 });

  const putCrownLed = (mat, fr, u0, v0, y, L, W, h = 0.28, fid = -1) => {
    const t = 0.52;
    LMK.put(mat, box(fr, u0, v0 + W * 0.5 - t * 0.5, y, L, h, t), fid);
    LMK.put(mat, box(fr, u0, v0 - W * 0.5 + t * 0.5, y, L, h, t), fid);
    LMK.put(mat, box(fr, u0 + L * 0.5 - t * 0.5, v0, y, t, h, Math.max(0.5, W - t * 2)), fid);
    LMK.put(mat, box(fr, u0 - L * 0.5 + t * 0.5, v0, y, t, h, Math.max(0.5, W - t * 2)), fid);
  };
  const addPalm = (x, z, y0, H, fid) => {
    LMK.put(stoneLM, cyl(x, z, y0, 0.45, 0.56, 0.48, 6), fid);
    LMK.put(woodLM,  cyl(x, z, y0 + 0.45, H, 0.22, 0.14, 7), fid);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const f = frame(x, z, a);
      LMK.put(k % 2 ? matLeafD : matLeafL, box(f, 1.45, 0, y0 + H + 0.14, 2.6, 0.20, 0.68), fid);
    }
  };
  const putHollowParapet = (mat, ring, y0, y1, fid, thick = 0.72) => {
    const c0 = centroid(ring);
    for (const e of edges(ring, 1.0)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - c0[0]) * e.n[0] + (mz - c0[1]) * e.n[1] >= 0) ? 1 : -1;
      LMK.put(mat, box(e.fr, e.l * 0.5, -thick * 0.5 * outS, y0, e.l + thick * 0.5, y1 - y0, thick), fid);
    }
  };
  /* Local-frame 3D text helper: converts frame-local (u, v) + local normal (lu, lv) to world (wx, wz, nx, nz) */
  const put3DTextInFrame = (mat, text, fr, u, v, y0, lu, lv, charH, depth, fid, track = 0.14, embed = 0.28) => {
    const [wx, wz] = fr.P(u, v);
    const nx = fr.u[0] * lu + fr.v[0] * lv;
    const nz = fr.u[1] * lu + fr.v[1] * lv;
    return put3DText(LMK, mat, text, wx, y0, wz, nx, nz, charH, depth, fid, track, embed);
  };
  /* Sculpted 3D Golden 11-Blade Mandarin Oriental Fan Emblem embedded flush into attic wall! */
  const putMo3DFan = (fr, u, v, yCenter, lu, lv, radius, fid) => {
    const [wx, wz] = fr.P(u, v);
    const nx = fr.u[0] * lu + fr.v[0] * lv;
    const nz = fr.u[1] * lu + fr.v[1] * lv;
    const nL = Math.hypot(nx, nz) || 1, ux = nx / nL, uz = nz / nL;
    const basis = new THREE.Matrix4().makeBasis(
      new THREE.Vector3(uz, 0, -ux),
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(ux, 0, uz)
    );
    for (let i = 0; i < 11; i++) {
      const ang = -1.22 + (i / 10) * 2.44;
      const bLen = radius * (0.86 + 0.14 * Math.cos(ang));
      const g = new THREE.BoxGeometry(radius * 0.105, bLen, 0.42);
      g.translate(0, bLen * 0.52, 0.06);
      g.rotateZ(-ang);
      g.applyMatrix4(basis);
      g.translate(wx, yCenter - radius * 0.22, wz);
      LMK.put(mat3dGold, g, fid);
    }
    const gHub = new THREE.CylinderGeometry(radius * 0.16, radius * 0.16, 0.46, 12);
    gHub.rotateX(Math.PI * 0.5);
    gHub.applyMatrix4(basis);
    gHub.translate(wx, yCenter - radius * 0.22, wz);
    LMK.put(mat3dGold, gHub, fid);
  };

  // Hotel Indonesia: two perpendicular wings + rooftop garden on Grand Indonesia.
  addDet('w120691276', ({ fid }) => {
    /* Massing, facades and roofs follow the OSM footprint and the satellite/street evidence recorded in hotel-indonesia-plan.js. */
    const { top } = buildHotelIndonesia(ctx, {
      glass: matKempTealG, lobbyGlass: matMoDarkG, white: matPureWhite, cream: matCreamWhite, stone: matWarmStone,
      dark: matDarkSteel, louver: matAluSilver, grating: matDarkSteel, letters: matAluSilver, deck: matTeakDeck,
      teal: matMoParasol, pool: w1Pool, blue: matCobaltUob, metal:matAluSilver, leaf:matLeafD, paving:matPlazaPave,
      railGlass: matSkyDeckG, warmLed: matWarmLed, skyGlass: matSkyDeckG,
    }, fid);
    if (fid >= 0) Object.assign(FT[fid], { top, hTxt: '52 m (Ramayana 14 lt · Ganesha 8 lt)', hSrc: 'Hotel Indonesia: Ramayana timur-barat, Ganesha utara-selatan. Foto operator, Setiap Gedung dan citra Esri; posisi balkon dan ukuran dek perkiraan.' });
  });

  addDet('w1340527906', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const H = 215, POD = 24;
    LMK.put(matWarmStone, ext([scaleR(ring, 1.004)], 0, POD), fid);
    LMK.put(matMoDarkG,   ext([scaleR(ring, 0.985)], POD, H - 10), fid);
    for (let y = POD + 4; y < H - 10; y += 7.2) {
      LMK.put(matWarmStone, ext([scaleR(ring, 1.002)], y, y + 0.72), fid);
    }
    for (const e of edges(ring, 10)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (const frac of [0.14, 0.50, 0.86]) {
        LMK.put(w1Champ, box(e.fr, e.l * frac, -0.35 * outS, POD, 1.45, H - POD - 6, 0.85), fid);
      }
    }
    LMK.put(matWarmStone, ext([scaleR(ring, 1.012)], H - 10.5, H - 8.5), fid);
    LMK.put(matMoDarkG,   ext([scaleR(ring, 0.88)], H - 8.5, H), fid);
    LMK.put(matDarkSteel, ext([scaleR(ring, 0.87)], H, H + 0.45), fid);
    for (const e of edges(scaleR(ring, 0.89), 3)) {
      LMK.put(matWarmLed, box(e.fr, e.l * 0.5, 0, H + 0.2, e.l + 0.12, 0.38, 0.42), fid);
    }
  });

  /* ============================================================================
     2) MANDARIN ORIENTAL JAKARTA (w374263985 + w374263986, 114 m — 1:1 REDESIGN!)
        - Exact OSM Chamfered Equilateral Triangular Tower Shaft (3 x 35m 11-bay faces + 3 x 10.5m fluted corner piers),
          100% grounded from y = 0..114m strictly INSIDE w374263985 podium (ZERO floating, ZERO overhang, ZERO Z-fighting!)
        - Sleek single horizontal row `[11-blade gold fan] MANDARIN ORIENTAL` centered cleanly on all 3 crown friezes (1:1 Photo!)
        - Grounded V-Prow Podium (y = 0..18.5m) with warm cream travertine base, 3D sculpted white diamond lattice wings,
          flush-embedded 3-facet Bundaran HI corner architectural display (zero floating boards!), and Level 5 V-Prow
          Rooftop Resort Pool Deck framed by white architectural pergola colonnade, turquoise pool, cabanas & palms!
        - Lush Bundaran HI crescent front garden, 3 ceremonial flagpoles, and Jl. Imam Bonjol / Menteng arrival!
     ============================================================================ */
  addDet('w374263985', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    LMSKIP.add('w374263986');
    const mp = REC.p.find(p => p.id === 'w374263986');
    const rShaft = mp ? orient(mp.r.map(pts2))[0] : scaleR(ring, 0.62);
    const sc = centroid(rShaft);
    const POD = 18.4, H = 114.0, ATTIC = 100.8;

    /* Helper: outward sign & unit normal for any polygon edge relative to its interior centroid */
    const edgeOut = (e, refX, refZ) => {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const dot = (mx - refX) * e.n[0] + (mz - refZ) * e.n[1];
      const s = dot >= 0 ? 1 : -1;
      const nx = e.n[0] * s, nz = e.n[1] * s;
      const snV = (e.fr.v[0] * nx + e.fr.v[1] * nz) >= 0 ? 1 : -1;
      return { mx, mz, nx, nz, snV };
    };

    /* Helper: 3D Sculpted White Geometric Diamond Lattice Screen (criss-cross diagonal fins over recessed dark shadow box) */
    const buildDiamondLattice = (e, u0, u1, y0, y1, snV, targetFid) => {
      const span = u1 - u0, h = y1 - y0;
      if (span < 2.0 || h < 2.0) return;
      const uMid = (u0 + u1) * 0.5;
      /* Recessed charcoal cavity backing (sits cleanly at +0.08m outward — disjoint from masonry wall at 0.0) */
      LMK.put(matDarkSteel, box(e.fr, uMid, snV * 0.14, y0, span, h, 0.14), targetFid);
      /* Crisp top, bottom & end white architectural surround rails */
      LMK.put(matPureWhite, box(e.fr, uMid, snV * 0.36, y0 - 0.12, span + 0.30, 0.44, 0.52), targetFid);
      LMK.put(matPureWhite, box(e.fr, uMid, snV * 0.36, y1 - 0.30, span + 0.30, 0.48, 0.52), targetFid);
      LMK.put(matPureWhite, box(e.fr, u0,   snV * 0.36, y0, 0.36, h, 0.52), targetFid);
      LMK.put(matPureWhite, box(e.fr, u1,   snV * 0.36, y0, 0.36, h, 0.52), targetFid);
      /* True 3D geometric diamond/chevron lattice fins (+45° & -45° criss-cross ribs + horizontal mid-transoms!) */
      const cell = 2.05;
      const nCols = Math.max(2, Math.round(span / cell));
      const nRows = Math.max(2, Math.round(h / cell));
      const cw = span / nCols, ch = h / nRows;
      const diagLen = Math.hypot(cw, ch) * 1.02;
      const angD = Math.atan2(ch, cw);
      for (let c = 0; c < nCols; c++) {
        for (let rr = 0; rr < nRows; rr++) {
          const uc = u0 + (c + 0.5) * cw;
          const yc = y0 + (rr + 0.5) * ch;
          const [wx, wz] = e.fr.P(uc, snV * 0.34);
          for (const sg of [-1, 1]) {
            const gBar = new THREE.BoxGeometry(diagLen, 0.19, 0.32);
            gBar.rotateZ(sg * angD);
            gBar.rotateY(e.fr.ry);
            gBar.translate(wx, yc, wz);
            LMK.put(matPureWhite, gBar, targetFid);
          }
        }
      }
      /* Crisp vertical structural mullions every 2 diamond bays */
      for (let c = 2; c < nCols; c += 2) {
        LMK.put(matPureWhite, box(e.fr, u0 + c * cw, snV * 0.38, y0, 0.22, h, 0.44), targetFid);
      }
    };

    /* Helper: Flush-embedded architectural digital display pocket (strictly flush onto wall plane, ZERO floating offset!) */
    const buildFlushMediaBay = (e, u0, u1, y0, y1, snV, targetFid) => {
      const span = u1 - u0, h = y1 - y0, uMid = (u0 + u1) * 0.5;
      /* Dark anodized steel wall recess housing embedded from -0.20m inside wall to +0.26m flush proud */
      LMK.put(matDarkSteel, box(e.fr, uMid, snV * 0.04, y0 - 0.24, span + 0.44, h + 0.48, 0.44), targetFid);
      /* Screen face strictly flush at +0.28m (zero gap between screen & steel pocket & masonry!) */
      LMK.put(matMoVideotron, box(e.fr, uMid, snV * 0.28, y0, span, h, 0.10), targetFid);
      /* Crisp white architectural crown cornice & base sill locking the screen into the V-prow stone fascia */
      LMK.put(matPureWhite, box(e.fr, uMid, snV * 0.30, y1 + 0.22, span + 0.65, 0.52, 0.58), targetFid);
      LMK.put(matWarmStone, box(e.fr, uMid, snV * 0.22, y0 - 0.56, span + 0.65, 0.34, 0.42), targetFid);
    };

    /* 1) SOLID 100%-GROUNDED V-PROW PODIUM (w374263985, y = 0..18.4m — strictly disjoint Y bands, ZERO shrinkage overhang!) */
    LMK.put(matAndesite,  ext([scaleR(ring, 1.004)], 0.00, 1.35), fid);
    LMK.put(matWarmStone, ext([ring],                1.39, 7.42), fid);
    LMK.put(matCreamWhite,ext([scaleR(ring, 1.002)], 7.46, POD - 0.14), fid);
    LMK.put(matDarkSteel, ext([scaleR(ring, 0.992)], POD - 0.10, POD + 0.08), fid);
    putHollowParapet(matPureWhite, scaleR(ring, 1.006), POD - 0.12, POD + 0.72, fid, 0.82);

    /* Identify the 3 iconic NW Bundaran HI V-prow edges directly by outward direction so geometry matches Photo 3 1:1! */
    const podEdges = edges(ring, 2.0);
    for (const e of podEdges) {
      const { mx, mz, nx, nz, snV } = edgeOut(e, cx, cz);
      const isCenterProw = e.l >= 7.5 && e.l <= 13.0 && nx < -0.35 && nz < -0.55;             // Edge [7]->[8]: 10.0m NW chamfer facing Bundaran HI!
      const isWestFlank  = e.l >= 28.0 && nx < -0.85 && Math.abs(nz) < 0.35;                  // Edge [6]->[7]: 35.0m West Jl. Thamrin wing!
      const isNorthFlank = e.l >= 28.0 && nz < -0.70 && nx > 0.20;                            // Edge [8]->[9]: 35.3m NE Jl. Imam Bonjol wing!

      if (isCenterProw) {
        /* Center Bundaran HI Prow: taller vertical flush display + sculpted white crown + warm travertine lower piers! */
        buildFlushMediaBay(e, 0.65, e.l - 0.65, 4.10, POD - 1.05, snV, fid);
        LMK.put(matWarmStone, box(e.fr, 0.32,       snV * 0.22, 1.40, 0.64, POD - 1.50, 0.42), fid);
        LMK.put(matWarmStone, box(e.fr, e.l - 0.32, snV * 0.22, 1.40, 0.64, POD - 1.50, 0.42), fid);
      } else if (isWestFlank) {
        /* West Thamrin V-Prow Wing: check which end is closer to Bundaran HI prow (-455, 1344) */
        const prowAtB = Math.hypot(e.b[0] + 455, e.b[1] - 1344) < Math.hypot(e.a[0] + 455, e.a[1] - 1344);
        const mediaU0 = prowAtB ? e.l - 16.4 : 0.7;
        const mediaU1 = prowAtB ? e.l - 0.7  : 16.4;
        const latU0   = prowAtB ? 0.9        : 17.2;
        const latU1   = prowAtB ? e.l - 17.2 : e.l - 0.9;
        buildFlushMediaBay(e, mediaU0, mediaU1, 7.65, POD - 1.05, snV, fid);
        buildDiamondLattice(e, latU0, latU1, 7.65, POD - 0.75, snV, fid);
        /* Recessed ground-floor travertine colonnade & dark glass lobby windows */
        LMK.put(matMoDarkG, box(e.fr, e.l * 0.5, snV * 0.08, 1.55, e.l - 4.0, 5.15, 0.16), fid);
        for (let u = 2.0; u <= e.l - 2.0; u += 4.4) {
          LMK.put(matWarmStone, box(e.fr, u, snV * 0.24, 1.38, 1.15, 6.04, 0.42), fid);
        }
      } else if (isNorthFlank) {
        /* NE Jl. Imam Bonjol V-Prow Wing: prow end (-447, 1338) carries flush screen, outer East end carries 3D Diamond Lattice! */
        const prowAtA = Math.hypot(e.a[0] + 447, e.a[1] - 1338) < Math.hypot(e.b[0] + 447, e.b[1] - 1338);
        const mediaU0 = prowAtA ? 0.7        : e.l - 16.4;
        const mediaU1 = prowAtA ? 16.4       : e.l - 0.7;
        const latU0   = prowAtA ? 17.2       : 0.9;
        const latU1   = prowAtA ? e.l - 0.9  : e.l - 17.2;
        buildFlushMediaBay(e, mediaU0, mediaU1, 7.65, POD - 1.05, snV, fid);
        buildDiamondLattice(e, latU0, latU1, 7.65, POD - 0.75, snV, fid);
        /* Ground floor Jl. Imam Bonjol lobby glazing + travertine columns + grand hotel arrival porte-cochère! */
        LMK.put(matMoDarkG, box(e.fr, e.l * 0.5, snV * 0.08, 1.55, e.l - 4.0, 5.15, 0.16), fid);
        for (let u = 2.0; u <= e.l - 2.0; u += 4.4) {
          LMK.put(matWarmStone, box(e.fr, u, snV * 0.24, 1.38, 1.15, 6.04, 0.42), fid);
        }
        /* Hotel Main Drop-Off Canopy on outer East end of Jl. Imam Bonjol flank */
        const capU = prowAtA ? e.l - 7.5 : 7.5;
        LMK.put(matPureWhite, box(e.fr, capU, snV * 3.2, 5.4, 12.0, 0.58, 6.4), fid);
        LMK.put(matWarmLed,   box(e.fr, capU, snV * 3.1, 5.18, 10.6, 0.14, 5.2), fid);
        for (const du of [-4.6, 4.6]) {
          LMK.put(matWarmStone, cyl(...e.fr.P(capU + du, snV * 5.6), 0.0, 5.42, 0.34, 0.30, 8), fid);
        }
      } else if (e.l >= 8.0) {
        /* Rear & side architectural podium elevations (Jl. Thamrin South / Menteng East): clean recessed windows + travertine ribs */
        LMK.put(matMoDarkG, box(e.fr, e.l * 0.5, snV * 0.08, 2.0, e.l - 2.4, 4.8, 0.16), fid);
        LMK.put(matMoDarkG, box(e.fr, e.l * 0.5, snV * 0.08, 9.2, e.l - 2.4, 3.2, 0.16), fid);
        LMK.put(matMoDarkG, box(e.fr, e.l * 0.5, snV * 0.08, 13.6, e.l - 2.4, 3.2, 0.16), fid);
        const step = Math.max(3.6, e.l / Math.max(2, Math.round(e.l / 4.2)));
        for (let u = 1.2; u <= e.l - 1.0; u += step) {
          LMK.put(matCreamWhite, box(e.fr, u, snV * 0.22, 1.38, 0.72, POD - 1.50, 0.38), fid);
        }
      }

      /* Level 5 Iconic White Architectural Perimeter Pergola Colonnade crowning ALL 3 NW V-Prow Edges (1:1 Photos 3 & 4!) */
      if (isCenterProw || isWestFlank || isNorthFlank) {
        const yPerg0 = POD + 0.72, yPerg1 = POD + 3.45;
        /* Continuous crisp white architectural fascia beam overhead + warm pergola cove glow at dusk */
        LMK.put(matPureWhite, box(e.fr, e.l * 0.5, -snV * 0.45, yPerg1, e.l + 0.50, 0.68, 1.45), fid);
        LMK.put(matWarmLed,   box(e.fr, e.l * 0.5, -snV * 0.75, yPerg1 - 0.14, e.l - 0.60, 0.14, 0.22), fid);
        /* Crisp square white pergola piers along the V-prow roof parapet */
        const nP = Math.max(2, Math.round(e.l / 4.2));
        for (let k = 0; k <= nP; k++) {
          const u = 0.55 + (k / nP) * (e.l - 1.10);
          LMK.put(matPureWhite, box(e.fr, u, -snV * 0.42, yPerg0, 0.42, yPerg1 - yPerg0, 0.46), fid);
        }
        /* Dark bronze glass balustrade railing between pergola posts */
        LMK.put(matMoDarkG, box(e.fr, e.l * 0.5, -snV * 0.42, yPerg0, e.l - 0.8, 1.05, 0.10), fid);
      }
    }

    /* 2) LEVEL 5 V-PROW ROOFTOP RESORT POOL DECK (strictly INSIDE the NW V-Prow triangle, 1:1 Photos 3, 4 & Satellite 4!) */
    {
      /* Prow center is (-438.5, 1360.5), aligned parallel to NW tower face (-32.8° = -0.573 rad) */
      const fPool = frame(-438.5, 1360.5, -0.573);
      /* Warm teak resort pool deck (disjoint above roof membrane at POD + 0.08) */
      LMK.put(matTeakDeck,  box(fPool, 0, -1.2, POD + 0.14, 24.0, 0.24, 14.5), fid);
      /* Travertine coping curb + glistening turquoise swimming pool (disjoint Y intervals -> ZERO Z-fighting!) */
      LMK.put(matWarmStone, box(fPool, -1.2, -1.0, POD + 0.38, 15.8, 0.18, 7.8), fid);
      LMK.put(w1Pool,       box(fPool, -1.2, -1.0, POD + 0.56, 14.4, 0.12, 6.4), fid);
      /* Iconic bright teal poolside parasols & sun loungers visible in Photo 3! */
      for (const du of [-5.2, -1.2, 2.8]) {
        const [px, pz] = fPool.P(du, -6.2);
        LMK.put(matPureWhite, cyl(px, pz, POD + 0.38, 2.55, 0.06, 0.06, 6), fid);
        LMK.put(matMoParasol, new THREE.ConeGeometry(1.75, 0.52, 8).translate(px, POD + 2.98, pz), fid);
        LMK.put(matPureWhite, box(fPool, du, -5.0, POD + 0.40, 0.85, 0.34, 1.95), fid);
      }
      /* Side shaded poolside pergola cabana lounge */
      LMK.put(matTeakDeck,  box(fPool,  9.2, -0.5, POD + 0.38, 4.8, 0.24, 6.2), fid);
      LMK.put(matPureWhite, box(fPool,  9.2, -0.5, POD + 3.05, 5.2, 0.22, 6.6), fid);
      for (const du of [7.1, 11.3]) for (const dv of [-3.3, 2.3]) {
        LMK.put(matPureWhite, cyl(...fPool.P(du, dv), POD + 0.62, 2.45, 0.11, 0.11, 6), fid);
      }
      /* Lush Level 5 tropical resort garden planters + rooftop palms + real wind-swaying shrubs! */
      if (!window.__EXTRA_SHRUBS) window.__EXTRA_SHRUBS = [];
      for (const [lu, lv] of [[-10.2, 3.2], [-11.5, -2.5], [10.4, 3.6], [7.8, -6.4], [-9.2, -6.8], [0.5, 4.2]]) {
        const [gx, gz] = fPool.P(lu, lv);
        if (inRing(gx, gz, ring)) {
          LMK.put(matWarmStone, cyl(gx, gz, POD + 0.18, 0.72, 1.45, 1.35, 8), fid);
          window.__EXTRA_SHRUBS.push([gx, POD + 0.88, gz, lu * 0.5, 1.55, 1.25, 1.55, 0.15, 0.48, 0.18]);
        }
      }
      for (const [lu, lv, ph] of [[-10.8, 1.2, 6.8], [10.8, 1.6, 6.5], [-4.5, 4.4, 5.8], [6.2, 4.2, 6.2]]) {
        const [px, pz] = fPool.P(lu, lv);
        if (inRing(px, pz, ring)) addPalm(px, pz, POD + 0.22, ph, fid);
      }
    }

    /* 3) 100%-GROUNDED CHAMFERED TRIANGULAR TOWER SHAFT (w374263986, y = 0..114m — ZERO OVERHANG, ZERO FLOATING!) */
    /* Structural shaft foundation from y = 0 up to POD so tower is physically locked to earth through podium */
    LMK.put(matCreamWhite, ext([scaleR(rShaft, 0.996)], 0.00, POD + 0.15), fid);
    /* Recessed dark-tinted window core (inset 0.990 inside precast grid from POD to ATTIC -> zero Z-fighting!) */
    LMK.put(matMoDarkG,    ext([scaleR(rShaft, 0.988)], POD + 0.18, ATTIC - 0.06), fid);
    /* Tall clean white crown frieze (y = ATTIC..H) + parapet + stepped mechanical penthouse (1:1 Photo 3!) */
    LMK.put(matCreamWhite, ext([rShaft],                ATTIC, H), fid);
    LMK.put(matPureWhite,  ext([scaleR(rShaft, 1.008)], H + 0.04, H + 0.72), fid);
    LMK.put(matDarkSteel,  ext([scaleR(rShaft, 0.94)],  H + 0.06, H + 0.28), fid);
    /* Centered white stepped mechanical penthouse on triangular shaft centroid */
    LMK.put(matCreamWhite, ext([scaleR(rShaft, 0.46)],  H + 0.30, H + 4.85), fid);
    LMK.put(matPureWhite,  ext([scaleR(rShaft, 0.48)],  H + 4.88, H + 5.35), fid);

    /* Detail every edge of the real 6-sided chamfered triangular shaft (3 x 35m 11-bay faces + 3 x 10.5m fluted corner piers!) */
    const shaftEdges = edges(rShaft, 2.0);
    for (const e of shaftEdges) {
      const { mx, mz, nx, nz, snV } = edgeOut(e, sc[0], sc[1]);
      if (e.l >= 22.0) {
        /* 35m Main Guestroom Elevation: 11 crisp recessed dark window bays x 22 floors (1:1 Photo 3!) */
        /* Wide solid corner framing piers at both ends of the 35m face */
        LMK.put(matCreamWhite, box(e.fr, 1.20,       snV * 0.22, POD, 2.40, ATTIC - POD + 0.12, 0.78), fid);
        LMK.put(matCreamWhite, box(e.fr, e.l - 1.20, snV * 0.22, POD, 2.40, ATTIC - POD + 0.12, 0.78), fid);
        /* 22 Crisp horizontal precast floor spandrels (POD..ATTIC) */
        for (let y = POD; y <= ATTIC - 1.6; y += 3.74) {
          LMK.put(matCreamWhite, box(e.fr, e.l * 0.5, snV * 0.20, y, e.l + 0.20, 1.44, 0.74), fid);
        }
        /* 11-Bay vertical precast window mullions (12 vertical piers across inner span -> 11 crisp dark window columns!) */
        const nBays = 11, padEnd = 2.40, innerSpan = e.l - padEnd * 2;
        for (let k = 0; k <= nBays; k++) {
          const u = padEnd + (k / nBays) * innerSpan;
          LMK.put(matCreamWhite, box(e.fr, u, snV * 0.24, POD, 0.82, ATTIC - POD + 0.12, 0.82), fid);
        }

        /* SLEEK HORIZONTAL CROWN LOGO `[11-Blade Gold Fan] MANDARIN ORIENTAL` IN ONE SINGLE BALANCED ROW (1:1 PHOTO 3!) */
        const charH = 1.54, track = 0.13;
        const textW = measure3DText('MANDARIN ORIENTAL', charH, track);
        const fanR = 1.88, fanW = fanR * 1.95, gap = 1.15;
        const totalW = fanW + gap + textW;
        /* In put3DText basis, viewer-left-to-right is right = (+nz, -nx) */
        const rx = nz, rz = -nx;
        const offFan  = -totalW * 0.5 + fanW * 0.5;
        const offText = -totalW * 0.5 + fanW + gap + textW * 0.5;
        const wallOut = 0.08;
        /* Place 11-blade gold fan on LEFT of text */
        const fx = mx + nx * wallOut + rx * offFan;
        const fz = mz + nz * wallOut + rz * offFan;
        const fFan = frame(fx, fz, Math.atan2(-nx, nz));
        const snFan = (fFan.v[0] * nx + fFan.v[1] * nz) >= 0 ? 1 : -1;
        putMo3DFan(fFan, 0, 0, ATTIC + 6.45, 0, snFan, fanR, fid);
        /* Place MANDARIN ORIENTAL channel letters cleanly to the RIGHT of fan on the exact same baseline! */
        const tx = mx + nx * wallOut + rx * offText;
        const tz = mz + nz * wallOut + rz * offText;
        put3DText(LMK, mat3dGold, 'MANDARIN ORIENTAL', tx, ATTIC + 5.75, tz, nx, nz, charH, 0.36, fid, track, 0.30);
      } else {
        /* 10.5m Solid Chamfered Corner Shear Pier with signature crisp vertical architectural fluting (1:1 Photo 3 sides!) */
        LMK.put(matCreamWhite, box(e.fr, e.l * 0.5, snV * 0.16, POD, e.l + 0.36, H - POD, 0.62), fid);
        for (let u = 0.9; u <= e.l - 0.8; u += 1.38) {
          LMK.put(matPureWhite, box(e.fr, u, snV * 0.42, POD, 0.36, H - POD, 0.34), fid);
        }
      }
    }

    /* 4) BUNDARAN HI CRESCENT FRONT GARDEN, 3 CEREMONIAL FLAGPOLES & SURROUNDING MENTENG / IMAM BONJOL / SUMENEP LANDSCAPING! */
    {
      /* 3 Ceremonial Flagpoles right at NW V-Prow Bundaran HI Garden (center Merah-Putih + 2 flanking hotel flags, 1:1 Photo 4!) */
      const fFlag = frame(-456.8, 1332.8, Math.atan2(-6.0, 8.0));
      LMK.put(matAndesite,  box(fFlag, 0, 0, 0.02, 11.5, 0.36, 3.2), fid);
      LMK.put(matWarmStone, box(fFlag, 0, 0, 0.38, 10.6, 0.24, 2.4), fid);
      for (const [du, fh, isRI] of [[-3.4, 10.8, false], [0.0, 12.8, true], [3.4, 10.8, false]]) {
        const [px, pz] = fFlag.P(du, 0);
        LMK.put(matAluSilver, cyl(px, pz, 0.55, fh, 0.09, 0.13, 8), fid);
        if (isRI) {
          LMK.put(matMoFlagRed, box(fFlag, du + 0.95, 0, fh - 0.45, 1.85, 0.62, 0.06), fid);
          LMK.put(matPureWhite, box(fFlag, du + 0.95, 0, fh - 1.07, 1.85, 0.62, 0.06), fid);
        } else {
          LMK.put(matMoFlagGold, box(fFlag, du + 0.82, 0, fh - 0.95, 1.60, 1.05, 0.06), fid);
        }
      }
      /* Curved front stone planter curbing & warm landscape bollard lights wrapping the Mandarin Oriental prow corner */
      for (const [bx, bz] of [
        [-460.2, 1344.5], [-460.4, 1356.0], [-460.0, 1368.0], [-459.0, 1378.5],
        [-449.5, 1331.5], [-439.5, 1334.5], [-429.0, 1339.5], [-419.0, 1344.8],
      ]) {
        LMK.put(matDarkSteel, cyl(bx, bz, 0.04, 0.92, 0.09, 0.11, 6), fid);
        LMK.put(matWarmLed,   cyl(bx, bz, 0.82, 0.18, 0.095, 0.095, 6), fid);
      }

      /* Push REAL wind-physical trees (ctx.state.EXTRA_TREES) & wind-swaying shrubs (window.__EXTRA_SHRUBS)
         around Mandarin Oriental, Deutsche Bank, German Embassy, Jl. Imam Bonjol, Jl. Kusuma Atmaja & Jl. Sumenep! */
      if (!ctx.state.EXTRA_TREES) ctx.state.EXTRA_TREES = [];
      if (!window.__EXTRA_SHRUBS) window.__EXTRA_SHRUBS = [];
      /* Local fast road & building exclusion filter so ZERO trees ever touch asphalt or buildings */
      const locOcc = [], locRd = [];
      if (Array.isArray(OCC)) {
        for (let i = 0; i < OCC.length; i++) {
          const rg = OCC[i]; if (!rg || rg.length < 3) continue;
          let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
          for (let k = 0; k < rg.length; k++) { const p = rg[k]; if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < z0) z0 = p[1]; if (p[1] > z1) z1 = p[1]; }
          if (x1 >= -485 && x0 <= -210 && z1 >= 1210 && z0 <= 1740) locOcc.push([rg, x0, x1, z0, z1]);
        }
      }
      if (Array.isArray(ROADS)) {
        for (let i = 0; i < ROADS.length; i++) {
          const rd = ROADS[i]; const pts = rd?.pl?.p || rd?.pts;
          if (!pts || pts.length < 2) continue;
          let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
          for (let k = 0; k < pts.length; k++) { const p = pts[k]; if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < z0) z0 = p[1]; if (p[1] > z1) z1 = p[1]; }
          if (x1 >= -485 && x0 <= -210 && z1 >= 1210 && z0 <= 1740) locRd.push([pts, (rd.r?.w || 6) * 0.5, x0, x1, z0, z1]);
        }
      }
      const dSeg2 = (px, pz, ax, az, bx, bz) => {
        const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
        let t = ((px - ax) * dx + (pz - az) * dz) / l2;
        if (t < 0) t = 0; else if (t > 1) t = 1;
        const ex = ax + dx * t - px, ez = az + dz * t - pz;
        return ex * ex + ez * ez;
      };
      const blockedSE = (x, z, bPad = 2.0, rPad = 2.2) => {
        if (Math.hypot(x + 496, z - 1264) < 73 + rPad) return true;
        const b2 = bPad * bPad;
        for (let i = 0; i < locOcc.length; i++) {
          const b = locOcc[i];
          if (x < b[1] - bPad || x > b[2] + bPad || z < b[3] - bPad || z > b[4] + bPad) continue;
          if (inRing(x, z, b[0])) return true;
          for (let k = 0; k < b[0].length; k++) {
            const p1 = b[0][k], p2 = b[0][(k + 1) % b[0].length];
            if (dSeg2(x, z, p1[0], p1[1], p2[0], p2[1]) < b2) return true;
          }
        }
        for (let i = 0; i < locRd.length; i++) {
          const rd = locRd[i], hw = rd[1] + rPad;
          if (x < rd[2] - hw || x > rd[3] + hw || z < rd[4] - hw || z > rd[5] + hw) continue;
          const hw2 = hw * hw, pts = rd[0];
          for (let k = 0; k < pts.length - 1; k++) {
            if (dSeg2(x, z, pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1]) < hw2) return true;
          }
        }
        return false;
      };
      const plantSE = (x, z, sp, sc = 1.0, addShrub = true, bPad = 1.8, rPad = 1.9) => {
        if (blockedSE(x, z, bPad, rPad)) return false;
        ctx.state.EXTRA_TREES.push([x, z, sp, sc, rPad, 2]);
        if (addShrub) {
          window.__EXTRA_SHRUBS.push([x + 1.1, 0.16, z - 0.8, x * 0.17, 1.35, 0.92, 1.25, 0.14, 0.46, 0.18]);
        }
        return true;
      };
      /* 4A) Curated Mandarin Oriental Bundaran HI Crescent Grove (dense lush emerald canopy hugging V-prow!) */
      const moGardenPts = [
        [-459.5, 1341.0, 3, 1.05], [-460.5, 1351.0, 11, 0.96], [-460.5, 1362.0, 7, 0.95], [-460.0, 1373.0, 3, 1.02], [-459.0, 1384.0, 11, 0.94],
        [-451.5, 1330.0, 3, 1.08], [-442.5, 1332.5, 11, 0.95], [-433.0, 1336.5, 7, 0.92], [-423.5, 1341.5, 3, 1.04], [-414.0, 1347.0, 11, 0.96],
        [-404.5, 1354.5, 7, 0.98], [-394.0, 1363.5, 3, 1.02], [-384.0, 1375.5, 11, 0.96], [-453.0, 1396.5, 7, 0.94], [-441.0, 1405.0, 11, 0.95],
        [-428.0, 1413.0, 3, 1.00], [-400.0, 1408.0, 7, 0.95],
      ];
      for (const [gx, gz, sp, scT] of moGardenPts) {
        plantSE(gx, gz, sp, scT, true, 1.4, 1.6);
        if (!blockedSE(gx, gz, 0.9, 1.1)) {
          window.__EXTRA_SHRUBS.push([gx, 0.16, gz, gx * 0.3, 1.65, 1.05, 1.55, 0.16, 0.50, 0.19]);
        }
      }
      /* Multi-tone lush tropical green shrub border along the Mandarin Oriental curved promenade (1:1 Photos 3 & 4!) */
      for (let k = 0; k < 18; k++) {
        const ang = -2.82 + (k / 17) * 1.95;
        const bx = -444.0 + Math.cos(ang) * 16.5, bz = 1352.0 + Math.sin(ang) * 16.5;
        if (!blockedSE(bx, bz, 0.9, 1.1)) {
          const isLime = (k % 3 === 1);
          window.__EXTRA_SHRUBS.push([bx, 0.15, bz, ang, 1.25, 0.82, 1.20, isLime ? 0.22 : 0.14, isLime ? 0.56 : 0.46, isLime ? 0.20 : 0.17]);
        }
      }
      /* 4B) Dense Tropical Canopy across Bundaran HI SE, Deutsche Bank, Ex-British Embassy, Jl. Imam Bonjol,
         German Embassy, Jl. Dr. Kusuma Atmaja & Jl. Sumenep (1:1 Satellite Photo 4!) */
      let _sM = 948271;
      const rnM = () => { _sM = (_sM * 1664525 + 1013904223) >>> 0; return _sM / 4294967296; };
      const fillGreenZone = (x0, x1, z0, z1, step = 11.5, palmP = 0.28) => {
        const pal = [11, 7, 8, 6, 2];
        for (let x = x0; x <= x1; x += step) {
          for (let z = z0; z <= z1; z += step) {
            const px = x + (rnM() - 0.5) * step * 0.44;
            const pz = z + (rnM() - 0.5) * step * 0.44;
            const sp = rnM() < palmP ? 3 : pal[(rnM() * pal.length) | 0];
            plantSE(px, pz, sp, 0.88 + rnM() * 0.28, rnM() < 0.72, 2.0, 2.1);
          }
        }
      };
      fillGreenZone(-466, -245, 1235, 1465, 11.2, 0.28); // Mandarin Oriental, Deutsche Bank, Ex-British Embassy & Jl. Imam Bonjol
      fillGreenZone(-466, -245, 1468, 1710, 11.0, 0.22); // German Embassy, Jl. Kusuma Atmaja & Jl. Sumenep thick Menteng green belt!
    }
    if (fid >= 0) Object.assign(FT[fid], { top: H + 8, hTxt: '114 m (27 lantai)', hSrc: 'Mandarin Oriental Jakarta: menara segitiga chamfer 11-bay tergrounded penuh + kipas emas 3D & MANDARIN ORIENTAL horizontal + podium V-prow kisi diamond 3D + layar sudut flush + kolam & pergola Level 5.' });
  });

  /* ============================================================================
     3) WISMA NUSANTARA (w120691360, 117.5 m, 1972)
        - Crisp off-white composite panels, solid side shear walls, 3 stepped modules
        - TRUE 3D STANDING CHANNEL LETTERS `WISMA NUSANTARA` bolted directly onto entrance canopy!
     ============================================================================ */
  addDet('w120691360', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const Lw = o.L, Ww = o.W, fWN = frame(o.cx, o.cz, o.a);
    const POD = 10.5, MIDH = 85.0, TOPH = 117.5;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.005)], 0, 1.0), fid);
    LMK.put(matWismaBlueG,ext([scaleR(ring, 0.965)], 1.0, POD - 1.2), fid);
    LMK.put(matPureWhite, ext([scaleR(ring, 1.015)], POD - 1.2, POD + 0.4), fid);
    for (const e of edges(ring, 12)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 2.0; s < e.l - 1.5; s += 5.0) {
        LMK.put(matPureWhite, box(e.fr, s, -0.35 * outS, 1.0, 0.48, POD - 2.0, 0.48), fid);
      }
    }
    const bodyL = Lw - 1.6, bodyW = Ww - 1.4, cL = bodyL * 0.48;
    LMK.put(matWismaBlueG, box(fWN, 0, 0, POD, bodyL - 0.6, MIDH - POD, bodyW - 0.4), fid);
    for (const su of [-1, 1]) {
      LMK.put(matPureWhite, box(fWN, su * (bodyL * 0.5 - bodyL * 0.13), 0, POD, bodyL * 0.26, MIDH - POD, bodyW + 0.25), fid);
    }
    for (const sv of [-1, 1]) {
      for (let y = POD + 3.2; y < MIDH; y += 3.35) {
        LMK.put(matCreamWhite, box(fWN, 0, sv * (bodyW * 0.5 + 0.12), y, cL + 0.8, 1.15, 0.46), fid);
      }
      for (let u = -cL * 0.44; u <= cL * 0.44; u += 3.2) {
        LMK.put(matPureWhite, box(fWN, u, sv * (bodyW * 0.5 + 0.18), POD, 0.34, MIDH - POD, 0.44), fid);
      }
    }
    LMK.put(matWismaBlueG, box(fWN, 0, 0, MIDH, cL - 0.4, TOPH - MIDH, bodyW - 0.4), fid);
    for (const sv of [-1, 1]) {
      for (let y = MIDH + 3.2; y < TOPH; y += 3.35) {
        LMK.put(matPureWhite, box(fWN, 0, sv * (bodyW * 0.5 + 0.12), y, cL + 0.6, 1.15, 0.46), fid);
      }
      for (let u = -cL * 0.44; u <= cL * 0.44; u += 3.0) {
        LMK.put(matPureWhite, box(fWN, u, sv * (bodyW * 0.5 + 0.18), MIDH, 0.34, TOPH - MIDH, 0.44), fid);
      }
    }
    /* Narrow end ribbon mullions on upper central shaft (1:1 Photo #4!) */
    for (const su of [-1, 1]) {
      for (let y = MIDH + 3.2; y < TOPH; y += 3.35) {
        LMK.put(matPureWhite, box(fWN, su * (cL * 0.5 + 0.10), 0, y, 0.46, 1.15, bodyW + 0.25), fid);
      }
      for (let v = -bodyW * 0.44; v <= bodyW * 0.44; v += 3.0) {
        LMK.put(matPureWhite, box(fWN, su * (cL * 0.5 + 0.16), v, MIDH, 0.44, TOPH - MIDH, 0.34), fid);
      }
    }
    /* Crisp vertical white structural ribs + recessed dark-slate roof wells & MEP caps on flanking 85m side core piers! */
    for (const su of [-1, 1]) {
      for (let v = -bodyW * 0.44; v <= bodyW * 0.44; v += 3.6) {
        LMK.put(matCreamWhite, box(fWN, su * (bodyL * 0.5 + 0.08), v, POD, 0.32, MIDH - POD, 0.28), fid);
      }
      const wCx = su * (bodyL * 0.5 - bodyL * 0.13), wLen = bodyL * 0.26;
      LMK.put(matSlateRoof,  box(fWN, wCx, 0, MIDH - 0.05, wLen - 1.2, 0.25, bodyW - 1.2), fid);
      for (const sv of [-(bodyW * 0.5 - 0.2), bodyW * 0.5 - 0.2]) LMK.put(matPureWhite, box(fWN, wCx, sv, MIDH, wLen + 0.2, 1.15, 0.55), fid);
      for (const du of [-(wLen * 0.5 - 0.2), wLen * 0.5 - 0.2]) LMK.put(matPureWhite, box(fWN, wCx + du, 0, MIDH, 0.55, 1.15, bodyW + 0.2), fid);
      LMK.put(matAluSilver,  box(fWN, wCx, 0, MIDH + 0.20, wLen * 0.58, 1.85, bodyW * 0.52), fid);
      LMK.put(matDarkSteel,  box(fWN, wCx, 0, MIDH + 2.05, wLen * 0.54, 0.20, bodyW * 0.48), fid);
    }
    /* Central 117.5m crown: hollow perimeter parapet, recessed dark-slate roof well, mechanical penthouse & twin chiller shrouds (ZERO bare white top!) */
    LMK.put(matSlateRoof, box(fWN, 0, 0, TOPH - 0.05, cL - 0.4, 0.28, bodyW - 0.4), fid);
    for (const sv of [-(bodyW * 0.5 + 0.05), bodyW * 0.5 + 0.05]) LMK.put(matPureWhite, box(fWN, 0, sv, TOPH, cL + 0.9, 1.35, 0.65), fid);
    for (const su of [-(cL * 0.5 + 0.05), cL * 0.5 + 0.05]) LMK.put(matPureWhite, box(fWN, su, 0, TOPH, 0.65, 1.35, bodyW + 0.7), fid);
    LMK.put(matCreamWhite, box(fWN, 0, 0, TOPH + 0.22, cL * 0.48, 2.45, bodyW * 0.52), fid);
    LMK.put(matDarkSteel,  box(fWN, 0, 0, TOPH + 2.67, cL * 0.44, 0.22, bodyW * 0.48), fid);
    for (const du of [-cL * 0.34, cL * 0.34]) {
      LMK.put(matAluSilver, cyl(...fWN.P(du, 0), TOPH + 0.22, 1.45, 1.65, 1.55, 12), fid);
      LMK.put(matDarkSteel, cyl(...fWN.P(du, 0), TOPH + 1.65, 0.16, 1.35, 1.35, 12), fid);
    }
    putCrownLed(matCoolLed, fWN, 0, 0, TOPH + 1.32, cL + 0.5, bodyW + 0.3, 0.28, fid);
    LMK.put(spireM, cyl(o.cx, o.cz, TOPH + 2.85, 15, 0.32, 0.12, 8), fid);
    const eWest = pickEdgeFacing(edges, ring, cx, cz, -1, 0, 14);
    if (eWest) {
      const fCan = frame(eWest.mx + eWest.ox * 2.6, eWest.mz + eWest.oz * 2.6, Math.atan2(-eWest.ox, eWest.oz));
      LMK.put(matPureWhite, box(fCan, 0, 0, 5.2, 20.0, 0.68, 7.2), fid);
      LMK.put(matWarmLed,   box(fCan, 0, 0, 4.98, 18.0, 0.14, 6.2), fid);
      for (const du of [-8.4, -2.8, 2.8, 8.4]) LMK.put(matPureWhite, cyl(...fCan.P(du, 2.8), -0.2, 5.45, 0.24, 0.22, 8), fid);
      const [wnX, wnZ] = fCan.P(0, 3.15);
      put3DStandingSign(LMK, mat3dWhite, matDarkSteel, 'WISMA NUSANTARA', wnX, 5.88, wnZ, eWest.ox, eWest.oz, 1.15, 0.28, fid, { track: 0.14 });
      for (const dk of [-14, -5, 5, 14]) {
        addPalm(eWest.mx + eWest.ox * 9.5 - eWest.oz * dk, eWest.mz + eWest.oz * 9.5 + eWest.ox * dk, 0.12, 10.5, fid);
      }
    }
    if (fid >= 0) Object.assign(FT[fid], { top: TOPH + 16, hTxt: '117,5 m (30 lantai, 1972)', hSrc: 'Wisma Nusantara (1972): panel komposit putih-krem bersih, dinding samping pejal putih, 3 modul bertingkat, & huruf timbul 3D WISMA NUSANTARA.' });
  });

  /* ============================================================================
     4) PULLMAN JAKARTA INDONESIA (w120691230, 45 m)
        - Crisp 14-story white hotel slab with horizontal aluminum sunshade bands
        - TRUE 3D EXTRUDED STANDING `PULLMAN` LETTERS bolted to roof cornice & entrance canopy!
     ============================================================================ */
  addDet('w120691230', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const fPM = frame(o.cx, o.cz, o.a), POD = 11.2, HPM = 45.0;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.004)], 0, 0.9), fid);
    LMK.put(matWismaBlueG,ext([scaleR(ring, 0.970)], 0.9, POD - 1.1), fid);
    LMK.put(matPureWhite, ext([scaleR(ring, 1.012)], POD - 1.1, POD + 0.35), fid);
    for (const e of edges(ring, 12)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 2.0; s < e.l - 1.5; s += 4.6) {
        LMK.put(matPureWhite, box(e.fr, s, -0.35 * outS, 0.9, 0.42, POD - 1.8, 0.42), fid);
      }
    }
    const pL = o.L * 0.86, pW = o.W * 0.54;
    LMK.put(matMoDarkG, box(fPM, 0, 0, POD, pL - 0.4, HPM - POD, pW - 0.4), fid);
    for (const sv of [-1, 1]) {
      for (let y = POD + 0.3; y < HPM; y += 2.95) {
        LMK.put(matCreamWhite, box(fPM, 0, sv * (pW * 0.5 + 0.14), y, pL + 0.8, 1.38, 0.55), fid);
        LMK.put(matAluSilver,  box(fPM, 0, sv * (pW * 0.5 + 0.42), y + 0.45, pL + 1.0, 0.24, 0.42), fid);
      }
      for (let u = -pL * 0.46; u <= pL * 0.46; u += 4.4) {
        LMK.put(matCreamWhite, box(fPM, u, sv * (pW * 0.5 + 0.08), POD, 0.72, HPM - POD, 0.42), fid);
      }
    }
    for (const su of [-1, 1]) LMK.put(matCreamWhite, box(fPM, su * (pL * 0.5 + 0.1), 0, POD, 1.2, HPM - POD + 0.6, pW + 0.6), fid);
    /* Hollow perimeter parapet + recessed dark slate roof deck + mechanical penthouse & cooling units on Pullman (nol slab putih polos!) */
    for (const sv of [-(pW * 0.5 + 0.25), pW * 0.5 + 0.25]) LMK.put(matPureWhite, box(fPM, 0, sv, HPM, pL + 1.2, 1.35, 0.65), fid);
    for (const su of [-(pL * 0.5 + 0.25), pL * 0.5 + 0.25]) LMK.put(matPureWhite, box(fPM, su, 0, HPM, 0.65, 1.35, pW + 1.1), fid);
    LMK.put(matSlateRoof, box(fPM, 0, 0, HPM - 0.05, pL - 0.2, 0.35, pW - 0.2), fid);
    const pullmanSite = { fid, ring, cx, cz };
    const pullmanMats = {
      stone: matPureWhite, dark: matDarkSteel, metal: matAluSilver,
      glass: matMoDarkG, light: matWarmLed, leaf: ctx.matLeafL, water: w1Pool,
      paving: matAndesite, deck: matTeakDeck,
    };
    buildUna(ctx, pullmanSite, pullmanMats, fPM, pL, pW, HPM);
    buildPullmanCourtyard(ctx, pullmanSite, pullmanMats);
    putCrownLed(matWarmLed, fPM, 0, 0, HPM + 1.35, pL + 0.8, pW + 0.6, 0.16, fid);
    const eWest = pickEdgeFacing(edges, ring, cx, cz, -1, 0, 14);
    if (eWest) {
      const fCan = frame(eWest.mx + eWest.ox * 2.6, eWest.mz + eWest.oz * 2.6, Math.atan2(-eWest.ox, eWest.oz));
      LMK.put(matPureWhite, box(fCan, 0, 0, 5.4, 24.0, 0.68, 7.2), fid);
      LMK.put(matWarmLed,   box(fCan, 0, 0, 5.18, 22.0, 0.14, 6.2), fid);
      for (const du of [-10, -3.5, 3.5, 10]) LMK.put(matPureWhite, cyl(...fCan.P(du, 2.8), -0.2, 5.65, 0.24, 0.22, 8), fid);
      const [pcX, pcZ] = fCan.P(0, 3.10);
      put3DStandingSign(LMK, mat3dDark, matDarkSteel, 'PULLMAN', pcX, 6.08, pcZ, eWest.ox, eWest.oz, 1.45, 0.34, fid, { track: 0.22 });
      for (const dk of [-22, -11, 0, 11, 22]) {
        addPalm(eWest.mx + eWest.ox * 9.8 - eWest.oz * dk, eWest.mz + eWest.oz * 9.8 + eWest.ox * dk, 0.12, 10.2, fid);
      }
    }
    /* Standing 3D extruded `PULLMAN` rooftop letters bolted directly onto tower cornice slab `fPM` (West Thamrin + South Bundaran HI!) */
    const vDotW = -fPM.v[0], uDotW = -fPM.u[0];
    if (Math.abs(vDotW) >= Math.abs(uDotW)) {
      const sgn = vDotW >= 0 ? 1 : -1;
      const [rx, rz] = fPM.P(0, sgn * (pW * 0.5 - 0.15));
      put3DStandingSign(LMK, mat3dNavy, matDarkSteel, 'PULLMAN', rx, HPM + 1.25, rz, fPM.v[0] * sgn, fPM.v[1] * sgn, 2.85, 0.58, fid, { track: 0.24 });
      const sgnS = fPM.u[1] >= 0 ? 1 : -1;
      const [sxR, szR] = fPM.P(sgnS * (pL * 0.5 - 0.25), 0);
      put3DStandingSign(LMK, mat3dNavy, matDarkSteel, 'PULLMAN', sxR, HPM + 1.25, szR, fPM.u[0] * sgnS, fPM.u[1] * sgnS, 2.55, 0.55, fid, { track: 0.22 });
    } else {
      const sgn = uDotW >= 0 ? 1 : -1;
      const [rx, rz] = fPM.P(sgn * (pL * 0.5 - 0.15), 0);
      put3DStandingSign(LMK, mat3dNavy, matDarkSteel, 'PULLMAN', rx, HPM + 1.25, rz, fPM.u[0] * sgn, fPM.u[1] * sgn, 2.85, 0.58, fid, { track: 0.24 });
    }
    if (fid >= 0) Object.assign(FT[fid], { top: HPM + 8, hTxt: '±45 m · teras UNA L15', hSrc: 'Pullman Jakarta Indonesia · UNA menghadap Bundaran HI di L15; kolam Fit & Spa L2 di dek sisi utara, bukan di rooftop.' });
  });

  /* ============================================================================
     5) AUTOGRAPH TOWER THAMRIN NINE (w851599141, 383 m — 1:1 ALEX PHOTO #4, KPF!)
        - Dark steel-teal Low-E glass supertall with bold vertical KPF pinwheel shadow reveals & silver ribs
        - Asymmetric upper setbacks (280 m shoulder -> 346 m upper shaft -> 383 m crown & off-center SE pinnacle!)
        - UNMISTAKABLE CANTILEVERED DARK-STEEL & GLASS OBSERVATORY BOX ("UP at Thamrin Nine") jutting SOUTH (+Z)!
     ============================================================================ */
  addDet('w851599141', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    /* Orient canonical Thamrin Nine local frame fA: +u = North (-Z), +v = East (+X), matching Photo #4 compass! */
    const fA = frame(cx, cz, -Math.PI * 0.5 + 0.105); // +u ≈ (0.10, -0.99) North, +v ≈ (0.99, 0.10) East!
    const L = 48.0, W = 46.0;
    const POD = 28, H1 = 278, H2 = 346, H3 = 383;

    /* Ground podium & vertical fin lobby skirt seamlessly tied into Agora Mall */
    LMK.put(matDarkSteel, ext([scaleR(ring, 1.006)], 0, 2.4), fid);
    LMK.put(matAutoGlass, ext([scaleR(ring, 0.992)], 2.4, POD), fid);
    for (let u = -22; u <= 22; u += 4.4) {
      LMK.put(matAluSilver, box(fA, u, W * 0.5 + 0.6, 2.0, 0.45, POD - 2.0, 0.85), fid);
    }

    /* Tier 1 (28 -> 278 m): Stepped KPF Pinwheel Dual-Volume Massing (South wing deeper + North wing shifted slightly East!) */
    LMK.put(matAutoGlass, box(fA, -8.5, -1.5, POD, 30.0, H1 - POD, 43.0), fid);
    LMK.put(matAutoGlass, box(fA,  12.0,  2.5, POD, 21.0, H1 - POD - 6, 38.0), fid);
    /* Crisp vertical aluminum mullions & corner crease fins matching Photo #4 vertical rhythm */
    for (let u = -23.0; u <= 22.0; u += 3.8) {
      for (const sv of [-1, 1]) LMK.put(matAluSilver, box(fA, u, sv * 20.2, POD, 0.34, H1 - POD - 6, 0.52), fid);
    }
    for (let v = -19.5; v <= 19.5; v += 3.9) {
      LMK.put(matAluSilver, box(fA, -23.6, v, POD, 0.52, H1 - POD, 0.34), fid);
      LMK.put(matAluSilver, box(fA,  22.6, v, POD, 0.52, H1 - POD - 6, 0.34), fid);
    }
    /* Deep dark mechanical reveal belts + fine horizontal mullions */
    for (const ym of [98, 178, 256]) {
      LMK.put(matDarkSteel, box(fA, 0, 0, ym, 46.8, 3.8, 43.6), fid);
    }
    for (let y = POD + 8; y < H1 - 4; y += 8.0) {
      LMK.put(matAluSilver, box(fA, -8.5, -1.5, y, 30.6, 0.34, 43.6), fid);
      LMK.put(matAluSilver, box(fA,  12.0,  2.5, y, 21.6, 0.34, 38.6), fid);
    }

    /* Tier 2 (278 -> 346 m): Recessed Upper Waldorf Astoria / Sky-Lobby Shaft */
    LMK.put(matDarkSteel, box(fA, -5.5, -1.0, H1 - 1.5, 34.0, 4.2, 36.5), fid);
    LMK.put(matAutoGlass, box(fA, -5.5, -1.0, H1 + 2.0, 32.5, H2 - H1 - 2.0, 35.0), fid);
    for (let y = H1 + 10; y < H2; y += 7.5) {
      LMK.put(matAluSilver, box(fA, -5.5, -1.0, y, 33.2, 0.36, 35.8), fid);
    }
    for (let u = -21; u <= 10; u += 4.4) {
      for (const sv of [-1, 1]) LMK.put(matAluSilver, box(fA, u, -1.0 + sv * 17.6, H1 + 2.0, 0.38, H2 - H1 - 2.0, 0.56), fid);
    }

    /* ICONIC CANTILEVERED DARK-STEEL & GLASS SKYGARDEN OBSERVATORY BOX ("UP at Thamrin Nine") jutting SOUTH (-u, 1:1 Photo #4!) */
    const obU = -23.5, obV = 1.0, obY = 296, obH = 22.5, obL = 17.5, obW = 19.5;
    LMK.put(matSkyDeckG,  box(fA, obU, obV, obY + 1.2, obL - 0.8, obH - 2.4, obW - 0.8), fid);
    LMK.put(matDarkSteel, box(fA, obU, obV, obY,       obL + 0.6, 1.35, obW + 0.6), fid);
    LMK.put(matDarkSteel, box(fA, obU, obV, obY + obH - 1.3, obL + 0.6, 1.45, obW + 0.6), fid);
    LMK.put(matDarkSteel, box(fA, obU, obV, obY + obH * 0.48, obL + 0.4, 0.72, obW + 0.4), fid);
    for (let k = -2; k <= 2; k++) {
      LMK.put(matDarkSteel, box(fA, obU + k * 3.8, obV - obW * 0.5, obY, 0.56, obH, 0.62), fid);
      LMK.put(matDarkSteel, box(fA, obU + k * 3.8, obV + obW * 0.5, obY, 0.56, obH, 0.62), fid);
    }
    LMK.put(matCoolLed, box(fA, obU, obV, obY - 0.35, obL + 0.4, 0.32, obW + 0.4), fid);

    /* Tier 3 (346 -> 383 m): Illuminated Glass Crown Cube + Authentic Off-Center South-East Pinnacle Spire (1:1 Photo #4!) */
    LMK.put(matSkyDeckG,  box(fA, -8.5, -1.5, H2, 26.5, H3 - H2, 31.0), fid);
    LMK.put(matDarkSteel, box(fA, -8.5, -1.5, H2 + 12.0, 27.2, 2.2, 31.8), fid);
    LMK.put(matAluSilver, box(fA, -8.5, -1.5, H3 - 1.4, 27.5, 1.5, 32.0), fid);
    for (const su of [-13.4, 13.4]) for (const sv of [-15.6, 15.6]) {
      LMK.put(matCoolLed, box(fA, -8.5 + su, -1.5 + sv, H2, 0.52, H3 - H2 + 0.4, 0.52), fid);
    }
    /* Asymmetric Stepped Corner Pinnacle on South-East (-u, +v) Crown Corner (1:1 Photo #4 top-left of Autograph!) */
    LMK.put(matAluSilver, box(fA, -18.8, 9.5, H3, 6.2, 11.5, 6.8), fid);
    LMK.put(matDarkSteel, box(fA, -18.8, 9.5, H3 + 11.5, 4.2, 7.5, 4.6), fid);
    LMK.put(matAluSilver, cyl(...fA.P(-18.8, 9.5), H3 + 19.0, 12.0, 0.45, 0.14, 8), fid);
    LMK.put(matCoolLed,   box(fA, -18.8, 13.0, H3, 0.42, 18.5, 0.42), fid);

    if (fid >= 0) Object.assign(FT[fid], { top: H3 + 31, hTxt: '383 m (75 lantai, Tertinggi di Indonesia)', hSrc: 'Autograph Tower Thamrin Nine (KPF): pencakar langit tertinggi di Indonesia & Belahan Bumi Selatan dengan kotak kaca kantilever UP at Thamrin Nine & puncak asimetris.' });
  });

  /* ============================================================================
     5B) LUMINARY TOWER THAMRIN NINE (w851599140, 304 m — `own: true`, 1:1 ALEX PHOTO #4 RIGHT!)
         - Full solid stepped KPF teal-steel supertall (ZERO ghost wireframe!)
         - Mid-upper setback with crimson architectural band holding TRUE 3D WHITE `PARKROYAL` LETTERS facing Thamrin/UOB!
         - Iconic dark-glass upper crown box (268 -> 304 m) + rooftop helipad/pool!
         - PLUS AGORA MALL PODIUM + ROOFTOP PARK + DUAL TURQUOISE POOLS + TRUE 3D RED `AGORA` LETTERS linking Autograph & Luminary!
     ============================================================================ */
  addDet('w851599140', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const fL = frame(cx, cz, -Math.PI * 0.5 + 0.105); // +u ≈ North (-Z), +v ≈ East (+X facing Thamrin/UOB!)
    const POD = 30, H1 = 216, H2 = 272, H3 = 304;

    /* Podium base & lower stepped KPF shaft (0 -> 216 m) */
    LMK.put(matDarkSteel, ext([scaleR(ring, 1.005)], 0, 2.6), fid);
    LMK.put(matLumGlass,  ext([scaleR(ring, 0.992)], 2.6, POD), fid);
    /* Stepped pinwheel dual-blade massing matching Photo #4 Luminary right tower */
    LMK.put(matLumGlass,  box(fL, -4.0,  1.5, POD, 46.0, H1 - POD, 42.0), fid);
    LMK.put(matLumGlass,  box(fL,  15.5, -4.5, POD, 24.0, H2 - POD - 4, 34.0), fid);
    /* Fine KPF vertical steel mullions & horizontal spandrel shadow lines */
    for (let u = -26.0; u <= 26.0; u += 3.8) {
      LMK.put(matAluSilver, box(fL, u,  22.7, POD, 0.34, H1 - POD, 0.50), fid);
      LMK.put(matAluSilver, box(fL, u, -19.7, POD, 0.34, H1 - POD, 0.50), fid);
    }
    for (let v = -18.5; v <= 18.5; v += 3.8) {
      LMK.put(matAluSilver, box(fL, -27.2, v, POD, 0.50, H1 - POD, 0.34), fid);
      LMK.put(matAluSilver, box(fL,  27.6, v, POD, 0.50, H2 - POD - 4, 0.34), fid);
    }
    for (let y = POD + 8; y < H1; y += 8.0) {
      LMK.put(matAluSilver, box(fL, -4.0, 1.5, y, 46.6, 0.34, 42.6), fid);
    }
    for (const ym of [94, 158]) {
      LMK.put(matDarkSteel, box(fL, -4.0, 1.5, ym, 47.0, 3.4, 43.0), fid);
    }

    /* Mid-Upper Setback & Crimson Architectural Band (y = 216 -> 225 m) holding TRUE 3D `PARKROYAL` LETTERS (1:1 Photo #4!) */
    LMK.put(matCrimsonBar, box(fL, -4.0, 1.5, H1 - 1.0, 46.8, 8.6, 42.8), fid);
    put3DTextInFrame(mat3dWhite, 'PARKROYAL', fL, -4.0, 23.0, H1 + 1.3, 0, 1, 3.35, 0.62, fid, 0.14, 0.34); // East face (+v) -> Thamrin/UOB!
    put3DTextInFrame(mat3dWhite, 'PARKROYAL', fL, -27.5, 1.5, H1 + 1.3, -1, 0, 3.05, 0.58, fid, 0.14, 0.34); // South face (-u) unobstructed!

    /* Upper Pan Pacific / Sky-Lounge Shaft (216 -> 272 m) */
    LMK.put(matLumGlass, box(fL, 1.5, -1.0, H1 + 7.4, 40.5, H2 - H1 - 7.4, 37.0), fid);
    for (let y = H1 + 14; y < H2; y += 7.5) {
      LMK.put(matAluSilver, box(fL, 1.5, -1.0, y, 41.2, 0.36, 37.8), fid);
    }
    for (let u = -18; u <= 20; u += 4.2) {
      for (const sv of [-1, 1]) LMK.put(matAluSilver, box(fL, u, -1.0 + sv * 18.6, H1 + 7.4, 0.36, H2 - H1 - 7.4, 0.54), fid);
    }

    /* Dark Glass & Steel Crown Block (272 -> 304 m, 1:1 Photo #4 top-right of Luminary!) + Rooftop Helipad */
    LMK.put(matDarkSteel, box(fL, 2.0, -1.5, H2, 36.5, 4.2, 33.5), fid);
    LMK.put(matChubbDarkG,box(fL, 2.0, -1.5, H2 + 4.2, 35.0, H3 - H2 - 5.2, 32.0), fid);
    for (let y = H2 + 10; y < H3 - 2; y += 5.5) {
      LMK.put(matDarkSteel, box(fL, 2.0, -1.5, y, 35.8, 0.55, 32.8), fid);
    }
    LMK.put(matDarkSteel, box(fL, 2.0, -1.5, H3 - 1.2, 36.2, 1.5, 33.2), fid);
    putCrownLed(matWarmLed, fL, 2.0, -1.5, H3 + 0.35, 35.6, 32.6, 0.34, fid);
    const [hlX, hlZ] = fL.P(2.0, -1.5);
    LMK.put(matSlateRoof, cyl(hlX, hlZ, H3 + 0.3, 0.35, 9.5, 9.5, 20), fid);
    LMK.put(mat3dGold,    new THREE.TorusGeometry(7.2, 0.28, 6, 20).rotateX(Math.PI * 0.5).translate(hlX, H3 + 0.70, hlZ), fid);

    /* ---- AGORA MALL PODIUM + ROOFTOP GREEN PARK + DUAL TURQUOISE POOLS + 3D RED `AGORA` (1:1 ALEX PHOTO #4 CENTER!) ---- */
    const fAg = frame(-661.0, 1663.5, -Math.PI * 0.5 + 0.105); // sits squarely between Autograph (-693,1705), Luminary (-682,1615) & UOB (-572,1698)!
    /* Landscaped granite arrival forecourt & sweeping drop-off plaza along Thamrin Nine internal drive */
    LMK.put(matPlazaPave, box(fAg, 0, 18.0, 0.04, 112.0, 0.18, 42.0), fid);
    LMK.put(matPureWhite, box(fAg, 0, 26.0, 0.16, 98.0, 0.24, 2.4), fid);
    /* Stepped multi-story glass & vertical-fin Agora Mall retail block (y = 0..32 m, strictly clear of UOB x=-612!) */
    LMK.put(matWarmStone, box(fAg, -2.0, 4.0, 0.0,  78.0, 8.5, 36.0), fid);
    LMK.put(matSkyDeckG,  box(fAg, -2.0, 2.0, 8.5,  76.0, 22.5, 34.0), fid);
    for (let y = 12.5; y <= 29.0; y += 4.2) {
      LMK.put(matAluSilver, box(fAg, -2.0, 2.0, y, 77.2, 0.48, 35.0), fid);
    }
    for (let u = -38.0; u <= 34.0; u += 3.6) {
      LMK.put(matAluSilver, box(fAg, u, 19.3, 8.5, 0.34, 22.8, 0.56), fid);
    }
    /* Lush vertical green living wall on SE retail flank (visible in Photo #4!) */
    LMK.put(matLeafD, box(fAg, -34.0, 19.6, 2.0, 14.0, 28.0, 0.65), fid);
    /* Grand glazed porte-cochere drop-off canopy facing East (+v) */
    LMK.put(matDarkSteel, box(fAg, -2.0, 24.5, 6.4, 34.0, 0.85, 11.5), fid);
    LMK.put(matWarmLed,   box(fAg, -2.0, 24.5, 6.22, 31.0, 0.16, 9.6), fid);
    for (const du of [-14, -4.5, 4.5, 14]) LMK.put(matAluSilver, cyl(...fAg.P(du - 2.0, 29.2), 0.1, 6.45, 0.32, 0.28, 8), fid);
    /* TRUE 3D EXTRUDED BRIGHT RED `AGORA` CHANNEL LETTERS embedded flush on Agora East facade (1:1 Photo #4!) */
    put3DTextInFrame(mat3dRed, 'AGORA', fAg, -10.0, 19.55, 22.8, 0, 1, 4.6, 0.65, fid, 0.18, 0.34);
    /* Rooftop Landscaped Green Park + Dual Turquoise Pools + Lounge Deck atop Agora Mall (y = 31.0 m, 1:1 Photo #4!) */
    LMK.put(matPureWhite, box(fAg, -2.0, 2.0, 31.0, 77.6, 0.95, 35.4), fid);
    LMK.put(matLeafL,     box(fAg, -18.0, 0.0, 31.85, 36.0, 0.72, 28.0), fid);
    LMK.put(matTeakDeck,  box(fAg,  16.0, 2.0, 31.88, 34.0, 0.36, 29.0), fid);
    LMK.put(w1Pool,       box(fAg,  16.0, 7.5, 32.16, 26.0, 0.28, 9.5), fid);
    LMK.put(w1Pool,       box(fAg,  16.0, -5.0, 32.16, 20.0, 0.28, 7.2), fid);
    for (const [pu, pv] of [[-28, 8], [-16, -6], [-4, 10], [4, -10]]) {
      addPalm(...fAg.P(pu, pv), 32.2, 6.2, fid);
    }
    /* Parked cars along Agora / Thamrin Nine arrival driveway */
    const carPal = [matPureWhite, matDarkSteel, matAluSilver, matSlateRoof];
    for (let k = 0; k < 10; k++) {
      const cu = -32 + k * 6.8;
      LMK.put(carPal[k % carPal.length], box(fAg, cu, 34.5, 0.22, 2.0, 0.88, 4.4), fid);
      LMK.put(matDarkSteel,              box(fAg, cu, 34.5, 1.08, 1.65, 0.52, 2.2), fid);
    }

    if (fid >= 0) Object.assign(FT[fid], { top: H3 + 6, hTxt: '304 m (Luminary Tower + Agora Mall)', hSrc: 'Pan Pacific Jakarta dan PARKROYAL Serviced Suites berbagi kolam semi-terbuka di lantai 71, bukan di atap menara.' });
  });

  /* ============================================================================
     5C) LE PARC AT THAMRIN NINE (w851599137 Terrace 32m, w851599138 Mansion 28m, w851599139 Townhomes 42m)
         1:1 ALEX PHOTO #4 BOTTOM-RIGHT: Classic Parisian-cream limestone low-rise luxury mansions!
     ============================================================================ */
  for (const [id, H, lbl] of [
    ['w851599137', 32.0, 'Le Parc Terrace'],
    ['w851599138', 28.0, 'Le Parc Mansion'],
    ['w851599139', 42.0, 'Le Parc Townhomes'],
  ]) {
    addDet(id, ({ r, fid, ring, cx, cz, scaleR }) => {
      LMK.put(matAndesite,    ext([scaleR(ring, 1.005)], 0, 2.2), fid);
      LMK.put(matMoDarkG,     ext([scaleR(ring, 0.968)], 2.2, H - 4.2), fid);
      for (let y = 2.2; y < H - 4.2; y += 3.6) {
        LMK.put(matLeParcStone, ext([scaleR(ring, 1.002)], y, y + 1.35), fid);
      }
      for (const e of edges(ring, 8)) {
        const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
        const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
        for (let s = 2.2; s < e.l - 1.8; s += 4.2) {
          LMK.put(matLeParcStone, box(e.fr, s, -0.34 * outS, 2.2, 0.85, H - 5.2, 0.72), fid);
        }
      }
      /* Classic stepped Parisian mansard roof cornice & dark slate penthouse trim (1:1 Photo #4!) */
      LMK.put(matLeParcStone, ext([scaleR(ring, 1.015)], H - 4.5, H - 3.2), fid);
      LMK.put(matSlateRoof,   ext([scaleR(ring, 0.96)],  H - 3.2, H), fid);
      putHollowParapet(matLeParcStone, scaleR(ring, 0.97), H - 0.6, H + 0.65, fid, 0.65);
      LMK.put(matLeafL, ext([scaleR(ring, 0.72)], H - 0.1, H + 0.55), fid);
      if (id === 'w851599138') {
        put3DTextOnRing(LMK, edges, mat3dGold, 'LE PARC', scaleR(ring, 1.004), cx, cz, 1, 0, 6.5, 1.8, 0.36, fid, { minL: 10, maxFrac: 0.55 });
      }
      if (fid >= 0) Object.assign(FT[fid], { top: H + 4, hTxt: `${H} m (${lbl})`, hSrc: `${lbl} at Thamrin Nine: hunian klasik batu kapur krem-sampanye, cornice mansard, & taman atap.` });
    });
  }

  /* ============================================================================
     6) UOB PLAZA THAMRIN NINE (w120827509, 194 m — 1:1 ALEX PHOTO #4 BOTTOM-LEFT!)
        - Offset stacked deep teal-emerald glass cubes + dark charcoal mid mechanical waist
        - BRIGHT COBALT-BLUE SLOPED CROWN FASCIA (#1653b5) + TRUE 3D EXTRUDED WHITE `UOB` + 3D RED 5-BAR EMBLEM!
     ============================================================================ */
  addDet('w120827509', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const uS = o.u1 - o.u0, vS = o.v1 - o.v0, uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
    const POD = 18, MID0 = 96, MID1 = 107, CROWN0 = 176, H = 194;
    LMK.put(matDarkSteel, ext([scaleR(ring, 1.004)], 0, POD), fid);
    LMK.put(matUobTealG,  ext([scaleR(ring, 0.990)], 2.5, POD - 1.5), fid);
    const lowTiers = [
      { y0: 18, y1: 37, du:  2.4, dv: -1.6, ku: 0.92, kv: 0.92 },
      { y0: 37, y1: 56, du: -2.2, dv:  1.4, ku: 0.94, kv: 0.90 },
      { y0: 56, y1: 76, du:  1.8, dv:  1.6, ku: 0.92, kv: 0.94 },
      { y0: 76, y1: 96, du: -1.6, dv: -1.4, ku: 0.94, kv: 0.90 },
    ];
    for (const T of lowTiers) {
      LMK.put(matUobTealG,  box(o, uM + T.du, vM + T.dv, T.y0, uS * T.ku, T.y1 - T.y0 - 0.35, vS * T.kv), fid);
      LMK.put(matDarkSteel, box(o, uM + T.du, vM + T.dv, T.y1 - 0.35, uS * T.ku + 0.3, 0.45, vS * T.kv + 0.3), fid);
    }
    LMK.put(matDarkSteel, box(o, uM, vM, MID0, uS * 0.88, MID1 - MID0, vS * 0.84), fid);
    const hiTiers = [
      { y0: 107, y1: 124, du:  2.8, dv:  1.5, ku: 0.94, kv: 0.94 },
      { y0: 124, y1: 141, du: -2.4, dv: -1.6, ku: 0.92, kv: 0.92 },
      { y0: 141, y1: 158, du:  3.0, dv: -1.2, ku: 0.96, kv: 0.94 },
      { y0: 158, y1: 176, du: -2.0, dv:  1.8, ku: 0.92, kv: 0.90 },
    ];
    for (const T of hiTiers) {
      LMK.put(matUobTealG,  box(o, uM + T.du, vM + T.dv, T.y0, uS * T.ku, T.y1 - T.y0 - 0.35, vS * T.kv), fid);
      LMK.put(matDarkSteel, box(o, uM + T.du, vM + T.dv, T.y1 - 0.35, uS * T.ku + 0.3, 0.45, vS * T.kv + 0.3), fid);
    }
    /* Mechanical collar + BRIGHT COBALT-BLUE UPPER CROWN FASCIA (1:1 Photo #4 bottom-left!) */
    LMK.put(matDarkSteel, box(o, uM, vM, CROWN0, uS * 0.86, 6.2, vS * 0.82), fid);
    LMK.put(matCobaltUob, box(o, uM, vM, CROWN0 + 6.2, uS * 0.86, H - CROWN0 - 6.2, vS * 0.80), fid);
    LMK.put(matAluSilver, box(o, uM, vM, H - 0.55, uS * 0.87, 0.75, vS * 0.81), fid);
    putCrownLed(matCoolLed, o, uM, vM, H + 0.18, uS * 0.86, vS * 0.80, 0.34, fid);
    /* TRUE 3D EXTRUDED WHITE `UOB` + 3D RED 5-BAR EMBLEM EMBEDDED FLUSH ON BOTH BROAD COBALT FACES! */
    for (const sv of [-1, 1]) {
      const vFace = vM + sv * (vS * 0.40);
      const yTxt = CROWN0 + 9.2;
      /* Text shifted right relative to viewer (+u when sv>0, -u when sv<0) so 5 red bars sit cleanly to the LEFT of `UOB`! */
      const leftSign = sv > 0 ? -1 : 1;
      put3DTextInFrame(mat3dWhite, 'UOB', o, uM - leftSign * 4.2, vFace, yTxt, 0, sv, 6.2, 0.72, fid, 0.16, 0.36);
      /* Iconic 5 vertical crimson UOB bars + horizontal tie bar embedded into cobalt crown */
      for (let b = 0; b < 5; b++) {
        const bu = uM + leftSign * (9.5 + b * 1.35);
        LMK.put(mat3dRed, box(o, bu, vFace + sv * 0.20, yTxt + 0.25, 0.72, 5.7, 0.85), fid);
      }
      LMK.put(mat3dRed, box(o, uM + leftSign * 12.2, vFace + sv * 0.22, yTxt + 2.55, 6.4, 0.78, 0.88), fid);
    }
    if (fid >= 0) Object.assign(FT[fid], { top: H + 6, hTxt: '194 m (42 lantai)', hSrc: 'UOB Plaza Thamrin Nine: tumpukan kubus kaca biru-toska bergeser + mahkota biru kobalt & huruf timbul 3D UOB + 5 bilah merah.' });
  });

  /* Chubb Square Thamrin Nine (w120827474, 60 m) — TRUE 3D `CHUBB` CHANNEL LETTERS! */
  addDet('w120827474', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const H = 60, uS = o.u1 - o.u0, vS = o.v1 - o.v0, uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
    LMK.put(matChubbDarkG, ext([scaleR(ring, 0.985)], 0, H), fid);
    LMK.put(matCreamWhite, box(o, uM - uS * 0.36, vM, 0, uS * 0.28, H + 2.4, vS * 1.02), fid);
    for (let y = 4.2; y < H; y += 4.2) LMK.put(matDarkSteel, ext([scaleR(ring, 0.996)], y, y + 0.32), fid);
    LMK.put(matDarkSteel, box(o, uM + uS * 0.08, vM, H, uS * 0.92, 0.85, vS * 1.08), fid);
    put3DTextOnRing(LMK, edges, mat3dWhite, 'CHUBB', scaleR(ring, 0.996), cx, cz, 0, -1, H - 5.4, 3.0, 0.48, fid, { minL: 10, maxFrac: 0.65 });
    put3DTextOnRing(LMK, edges, mat3dWhite, 'CHUBB', scaleR(ring, 0.996), cx, cz, 1,  0, H - 5.4, 2.8, 0.48, fid, { minL: 10, maxFrac: 0.65 });
  });

  /* Thamrin Plaza (w120827489, 52.5 m — `own: true` eliminating wireframe ghost right north of UOB!) */
  addDet('w120827489', ({ r, fid, ring, cx, cz, scaleR }) => {
    const H = 52.5;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.005)], 0, 2.4), fid);
    LMK.put(matWismaBlueG,ext([scaleR(ring, 0.982)], 2.4, H - 2.6), fid);
    for (let y = 5.4; y < H - 2.6; y += 3.6) LMK.put(matAluSilver, ext([scaleR(ring, 1.004)], y, y + 0.92), fid);
    for (const e of edges(ring, 10)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 3.0; s < e.l - 2.4; s += 4.8) LMK.put(matAluSilver, box(e.fr, s, -0.26 * outS, 2.4, 0.42, H - 4.8, 0.52), fid);
    }
    putHollowParapet(matCreamWhite, scaleR(ring, 1.010), H - 2.6, H + 0.6, fid, 0.62);
    put3DTextOnRing(LMK, edges, mat3dWhite, 'THAMRIN PLAZA', scaleR(ring, 1.004), cx, cz, 1, 0, H - 2.2, 1.65, 0.36, fid, { minL: 12, maxFrac: 0.68 });
  });

  /* ============================================================================
     7) THE CITY TOWER / ICBC TOWER (w120691263, 150 m — 1:1 ALEX PHOTO #3 RIGHT!)
        - Nautilus-curved dark steel-blue curtain wall with crisp white-silver spandrel stripes
        - Iconic diagonal open aluminum space-frame lattice crown rising 140 -> 160 m
        - TRUE 3D EXTRUDED WHITE `ICBC` + 3D RED COIN EMBLEM embedded flush on upper glass facade!
     ============================================================================ */
  addDet('w120691263', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const uS = o.u1 - o.u0;
    const POD = 16, H_BODY = 136, H_CROWN_LO = 144, H_CROWN_HI = 160;
    LMK.put(matAluSilver, ext([scaleR(ring, 1.005)], 0, POD), fid);
    LMK.put(matIcbcBlueG, ext([scaleR(ring, 0.992)], 3.0, H_BODY), fid);
    for (let y = POD + 3.8; y < H_BODY; y += 3.8) {
      LMK.put(matPureWhite, ext([scaleR(ring, 1.002)], y, y + 0.40), fid);
    }
    for (const e of edges(ring, 6)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 2.4; s < e.l - 1.8; s += 3.6) {
        LMK.put(matAluSilver, box(e.fr, s, -0.22 * outS, POD, 0.24, H_BODY - POD, 0.44), fid);
      }
    }
    const crRing = scaleR(ring, 0.975);
    const ca = Math.cos(o.a), sa = Math.sin(o.a);
    const slopeAt = (x, z) => {
      const u = (x - o.cx) * ca + (z - o.cz) * sa;
      const t = Math.max(0, Math.min(1, (u - o.u0) / Math.max(1, uS)));
      return H_CROWN_LO + t * (H_CROWN_HI - H_CROWN_LO);
    };
    const putBar = (mat, x1, y1, z1, x2, y2, z2, th = 0.46) => {
      const dx = x2 - x1, dy = y2 - y1, dz = z2 - z1;
      const len = Math.hypot(dx, dy, dz);
      if (len < 0.15) return;
      const g = new THREE.BoxGeometry(th, th, len);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(dx / len, dy / len, dz / len));
      g.applyQuaternion(q);
      g.translate((x1 + x2) * 0.5, (y1 + y2) * 0.5, (z1 + z2) * 0.5);
      LMK.put(mat, g, fid);
    };
    for (const e of edges(crRing, 1.2)) {
      const nSub = Math.max(1, Math.round(e.l / 4.2));
      for (let i = 0; i < nSub; i++) {
        const f0 = i / nSub, f1 = (i + 1) / nSub;
        const x0 = e.a[0] + (e.b[0] - e.a[0]) * f0, z0 = e.a[1] + (e.b[1] - e.a[1]) * f0;
        const x1 = e.a[0] + (e.b[0] - e.a[0]) * f1, z1 = e.a[1] + (e.b[1] - e.a[1]) * f1;
        const y0 = slopeAt(x0, z0), y1 = slopeAt(x1, z1);
        putBar(matAluSilver, x0, H_BODY, z0, x0, y0, z0, 0.44);
        putBar(matAluSilver, x0, y0, z0, x1, y1, z1, 0.58);
        putBar(matCoolLed,   x0, y0 + 0.36, z0, x1, y1 + 0.36, z1, 0.24);
        for (let yl = H_BODY + 3.4; yl < Math.min(y0, y1) - 1.2; yl += 3.4) {
          putBar(matAluSilver, x0, yl, z0, x1, yl, z1, 0.28);
        }
        if (i === 0 && e.l > 2.5) {
          const ix = cx + (x0 - cx) * 0.38, iz = cz + (z0 - cz) * 0.38;
          putBar(matAluSilver, x0, y0 - 0.3, z0, ix, slopeAt(ix, iz) - 0.3, iz, 0.36);
        }
      }
    }
    /* TRUE 3D EXTRUDED WHITE `ICBC` + 3D RED COIN RING EMBEDDED FLUSH ON BOTH PROMINENT UPPER FACES! */
    const rIcbc = scaleR(ring, 0.996);
    for (const [dx, dz] of [[0, 1], [-0.85, -0.52]]) {
      const m = put3DTextOnRing(LMK, edges, mat3dWhite, 'ICBC', rIcbc, cx, cz, dx, dz, H_BODY - 10.5, 4.4, 0.65, fid, { minL: 10, maxFrac: 0.55, embed: 0.36 });
      if (m) {
        const tx = m.oz, tz = -m.ox; // right-hand axis along facade
        const coinX = m.wx + tx * (m.wOut * 0.5 + 2.8) + m.ox * 0.16;
        const coinZ = m.wz + tz * (m.wOut * 0.5 + 2.8) + m.oz * 0.16;
        const coinB = new THREE.Matrix4().makeBasis(new THREE.Vector3(tx, 0, tz), new THREE.Vector3(0, 1, 0), new THREE.Vector3(m.ox, 0, m.oz));
        const gCoin = new THREE.TorusGeometry(1.95, 0.55, 8, 18);
        gCoin.applyMatrix4(coinB);
        gCoin.translate(coinX, H_BODY - 8.3, coinZ);
        LMK.put(mat3dRed, gCoin, fid);
        const gCore = new THREE.BoxGeometry(1.25, 1.25, 0.65);
        gCore.applyMatrix4(coinB);
        gCore.translate(coinX, H_BODY - 8.3, coinZ);
        LMK.put(mat3dRed, gCore, fid);
      }
    }
    if (fid >= 0) Object.assign(FT[fid], { top: H_CROWN_HI + 4, hTxt: '150 m (32 lantai)', hSrc: 'The City Tower / ICBC Tower: menara kaca biru-baja melengkung bermahkota rangka baja space-frame miring diagonal & huruf timbul 3D ICBC.' });
  });

  /* ============================================================================
     8) GRAHA MANDIRI (w120827503, 143 m) & DEUTSCHE BANK (w120691223 + w860284928, 118 m)
        & KEDUTAAN BESAR JERMAN (w120827487, 18 m) & EKS KEDUTAAN INGGRIS (w481919574, 14 m)
     ============================================================================ */
  addDet('w120827503', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    LMSKIP.add('w860284927');
    const mp = REC.p.find(p => p.id === 'w860284927');
    const rShaft = mp ? orient(mp.r.map(pts2))[0] : scaleR(ring, 0.36);
    const oS = obbOf(rShaft);
    const [sx, sz] = oS.P((oS.u0 + oS.u1) * 0.5, (oS.v0 + oS.v1) * 0.5);
    const fGM = frame(sx, sz, oS.a);
    const POD = 20, H = 143;

    LMK.put(matWismaBlueG, ext([scaleR(ring, 0.980)], 0, POD), fid);
    for (let y = 0; y < POD; y += 4.2) LMK.put(matCreamWhite, ext([scaleR(ring, 1.002)], y, Math.min(POD, y + 2.1)), fid);
    const tL = Math.max(30, oS.L), tW = Math.max(30, oS.W);
    LMK.put(matIcbcBlueG, box(fGM, 0, 0, POD, tL - 0.5, H - POD - 9.5, tW - 0.5), fid);
    for (let y = POD + 3.6; y < H - 10; y += 3.6) {
      LMK.put(matPureWhite, box(fGM, 0, 0, y, tL + 0.3, 0.95, tW + 0.3), fid);
    }
    for (const su of [-1, 1]) for (const sv of [-1, 1]) {
      LMK.put(matPureWhite, box(fGM, su * (tL * 0.46), sv * (tW * 0.46), POD, 3.6, H - POD, 3.6), fid);
    }
    LMK.put(matPureWhite, box(fGM, 0, 0, H - 9.5, tL + 0.6, 9.5, tW + 0.6), fid);
    LMK.put(matPureWhite, box(fGM, 0, 0, H, tL * 0.72, 4.8, tW * 0.72), fid);
    LMK.put(matDarkSteel, box(fGM, 0, 0, H + 0.8, tL * 0.68, 3.2, tW * 0.68), fid);
    LMK.put(matAluSilver, cyl(sx, sz, H + 4.8, 12.0, 0.34, 0.10, 6), fid);
    /* TRUE 3D EXTRUDED NAVY `MANDIRI` + 3D GOLDEN WAVE RIBBON EMBEDDED FLUSH ON NORTH & WEST ATTIC! */
    put3DTextInFrame(mat3dNavy, 'MANDIRI', fGM, 0, -tW * 0.5 - 0.30, H - 7.4, 0, -1, 3.4, 0.52, fid, 0.14, 0.32);
    LMK.put(mat3dGold, box(fGM, 0, -tW * 0.5 - 0.42, H - 3.2, tL * 0.62, 0.95, 0.44), fid);
    put3DTextInFrame(mat3dNavy, 'MANDIRI', fGM, -tL * 0.5 - 0.30, 0, H - 7.4, -1, 0, 3.4, 0.52, fid, 0.14, 0.32);
    LMK.put(mat3dGold, box(fGM, -tL * 0.5 - 0.42, 0, H - 3.2, 0.44, 0.95, tW * 0.62), fid);
    if (fid >= 0) Object.assign(FT[fid], { top: H + 16, hTxt: '143 m (32 lantai)', hSrc: 'Graha Mandiri (Jl. Imam Bonjol): menara putih-biru bergaris horizontal + mahkota huruf timbul 3D MANDIRI.' });
  });

  /* Deutsche Bank Building (w120691223 podium + w860284928 118m tower — 1:1 ALEX PHOTO #4 RIGHT & PHOTO #5 LEFT!)
     - Stepped silver-blue curtain-wall lower/mid wing + upper recessed shaft + crisp vertical/horizontal metallic mullions
     - Iconic twin-tier CYLINDRICAL CROWN DRUM + giant rooftop rotating 3-POINTED SILVER STAR-RING SPIRE (Photo #4 right!)
     - Flush 3D `DEUTSCHE BANK` lettering + 3D square-slash DB emblem! */
  addDet('w120691223', ({ r, fid, ring, cx, cz, scaleR }) => {
    LMSKIP.add('w860284928');
    const POD = 18.0, H_MID = 84.0, H = 118.0;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.005)], 0, 2.2), fid);
    LMK.put(matWismaBlueG,ext([scaleR(ring, 0.980)], 2.2, POD - 1.2), fid);
    LMK.put(matAluSilver, ext([scaleR(ring, 1.006)], POD - 1.2, POD + 0.4), fid);
    const dbPart = REC.p.find(p => p.id === 'w860284928');
    const rDB = dbPart ? orient(dbPart.r.map(pts2))[0] : scaleR(ring, 0.82);
    const oDB = obbOf(rDB);
    const [dx, dz] = oDB.P((oDB.u0 + oDB.u1) * 0.5, (oDB.v0 + oDB.v1) * 0.5);
    const fDB = frame(dx, dz, oDB.a);
    /* Stepped main shaft (full footprint 18..84 m -> recessed upper shaft 84..118 m, 1:1 Photo #4 right!) */
    LMK.put(matWismaBlueG, ext([rDB], POD, H_MID), fid);
    for (let y = POD + 3.6; y < H_MID; y += 3.6) LMK.put(matAluSilver, ext([scaleR(rDB, 1.004)], y, y + 0.44), fid);
    LMK.put(matAluSilver, ext([scaleR(rDB, 1.008)], H_MID - 3.6, H_MID + 0.5), fid);
    const rDBUp = scaleR(rDB, 0.78);
    LMK.put(matWismaBlueG, ext([rDBUp], H_MID, H - 3.5), fid);
    for (let y = H_MID + 3.6; y < H - 3.5; y += 3.6) LMK.put(matAluSilver, ext([scaleR(rDBUp, 1.006)], y, y + 0.44), fid);
    LMK.put(matAluSilver, ext([scaleR(rDBUp, 1.010)], H - 3.5, H), fid);
    /* Vertical mullions along lower shaft edges */
    for (const e of edges(rDB, 6)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - dx) * e.n[0] + (mz - dz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 2.0; s < e.l - 1.5; s += 3.8) {
        LMK.put(matAluSilver, box(e.fr, s, -0.22 * outS, POD, 0.24, H_MID - POD, 0.42), fid);
      }
    }
    /* Iconic Twin-Tier Cylindrical Glass & Silver Crown Drum (y = 118..127.5 m, 1:1 Photo #4 right & Photo #5 left!) */
    const dR = Math.min(oDB.L, oDB.W) * 0.30;
    LMK.put(matWismaBlueG, cyl(dx, dz, H, 7.2, dR, dR, 24), fid);
    LMK.put(matAluSilver,  new THREE.TorusGeometry(dR + 0.18, 0.36, 6, 24).rotateX(Math.PI * 0.5).translate(dx, H + 3.6, dz), fid);
    LMK.put(matAluSilver,  new THREE.TorusGeometry(dR + 0.22, 0.42, 6, 24).rotateX(Math.PI * 0.5).translate(dx, H + 7.2, dz), fid);
    LMK.put(matCoolLed,    new THREE.TorusGeometry(dR + 0.32, 0.22, 6, 24).rotateX(Math.PI * 0.5).translate(dx, H + 7.6, dz), fid);
    LMK.put(matAluSilver,  cyl(dx, dz, H + 7.2, 2.4, dR * 0.68, dR * 0.68, 20), fid);
    /* Iconic Giant Rooftop 3-Pointed Silver Star-Ring Emblem Spire atop Crown Drum (y = 129.6..138.8 m, Photo #4 right!) */
    const starY = H + 14.2, starR = 4.2;
    LMK.put(matAluSilver, cyl(dx, dz, H + 9.4, 1.8, 0.55, 0.42, 10), fid);
    const starG = new THREE.TorusGeometry(starR, 0.34, 8, 28);
    starG.rotateY(oDB.a + Math.PI * 0.25);
    starG.translate(dx, starY, dz);
    LMK.put(mat3dWhite, starG, fid);
    for (let sp = 0; sp < 3; sp++) {
      const angS = sp * (Math.PI * 2 / 3);
      const spGeo = new THREE.BoxGeometry(0.42, starR * 0.96, 0.32);
      spGeo.translate(0, starR * 0.46, 0);
      spGeo.rotateZ(angS);
      spGeo.rotateY(oDB.a + Math.PI * 0.25);
      spGeo.translate(dx, starY, dz);
      LMK.put(mat3dWhite, spGeo, fid);
    }
    /* Flush 3D `DEUTSCHE BANK` lettering on lower-mid stepped fascia facing Bundaran HI (NW & W) */
    put3DTextOnRing(LMK, edges, mat3dNavy, 'DEUTSCHE BANK', scaleR(rDB, 1.008), dx, dz, -0.78, -0.62, H_MID - 2.6, 1.75, 0.38, fid, { minL: 10, maxFrac: 0.72, embed: 0.32 });
    put3DTextOnRing(LMK, edges, mat3dNavy, 'DEUTSCHE BANK', scaleR(rDB, 1.008), dx, dz,  0.62, -0.78, H_MID - 2.6, 1.75, 0.38, fid, { minL: 10, maxFrac: 0.72, embed: 0.32 });
    if (fid >= 0) Object.assign(FT[fid], { top: H + 22, hTxt: '118 m (28 lantai + Crown Drum & Star Spire)', hSrc: 'Deutsche Bank Building (Jl. Imam Bonjol): menara bertingkat kaca biru-perak, drum mahkota silinder, puncak bintang cincin perak, & huruf timbul 3D DEUTSCHE BANK.', note: 'Aset arsitektural penuh Deutsche Bank Building + drum mahkota silinder & huruf timbul 3D DEUTSCHE BANK.' });
  });

  /* Kedutaan Besar Republik Federal Jerman (w120827487, 18 m — directly south of Mandarin Oriental on Jl. Thamrin!) */
  addDet('w120827487', ({ r, fid, ring, cx, cz, scaleR }) => {
    LMSKIP.add('w860284926'); // cegah part generik 31,5m menembus atap Kedubes Jerman!
    const H = 18.0;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.005)], 0, 1.8), fid);
    LMK.put(matMoDarkG,   ext([scaleR(ring, 0.968)], 1.8, H - 1.5), fid);
    for (let y = 1.8; y < H - 1.2; y += 3.8) LMK.put(matPureWhite, ext([scaleR(ring, 1.002)], y, y + 1.15), fid);
    for (const e of edges(ring, 8)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 2.0; s < e.l - 1.6; s += 3.4) LMK.put(matPureWhite, box(e.fr, s, -0.38 * outS, 1.8, 0.46, H - 3.2, 0.76), fid);
    }
    putHollowParapet(matPureWhite, scaleR(ring, 1.008), H - 1.5, H + 0.55, fid, 0.58);
    /* Subtle German tricolor diplomatic emblem facing Jl. M.H. Thamrin (-X) */
    const eW = pickEdgeFacing(edges, ring, cx, cz, -1, 0, 10);
    if (eW) {
      const fG = frame(eW.mx + eW.ox * 0.62, eW.mz + eW.oz * 0.62, Math.atan2(-eW.ox, eW.oz));
      LMK.put(matDarkSteel, box(fG, 0, 0, 7.6, 5.4, 0.85, 0.18), fid);
      LMK.put(mat3dRed,     box(fG, 0, 0, 6.75, 5.4, 0.85, 0.18), fid);
      LMK.put(mat3dGold,    box(fG, 0, 0, 5.90, 5.4, 0.85, 0.18), fid);
    }
  });

  /* Eks Kedutaan Besar Inggris Raya (w481919574, 14 m — 1962 modernist white pavilion at NE Bundaran HI!) */
  addDet('w481919574', ({ r, fid, ring, cx, cz, scaleR }) => {
    const H = 14.0;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.005)], 0, 1.2), fid);
    LMK.put(matWismaBlueG,ext([scaleR(ring, 0.965)], 1.2, H - 1.0), fid);
    for (let y = 1.2; y < H - 0.8; y += 3.2) LMK.put(matPureWhite, ext([scaleR(ring, 1.004)], y, y + 0.85), fid);
    for (const e of edges(ring, 8)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 1.8; s < e.l - 1.4; s += 2.6) LMK.put(matPureWhite, box(e.fr, s, -0.32 * outS, 1.2, 0.28, H - 2.2, 0.62), fid);
    }
    putHollowParapet(matPureWhite, scaleR(ring, 1.012), H - 1.0, H + 0.5, fid, 0.52);
  });
}
