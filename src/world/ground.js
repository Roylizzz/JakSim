import { PEMUDA_POOL, PEMUDA_WATER_Y } from './pemuda-island-plan.js';
import { IRTI_PARKING } from './landmarks/irti-site-plan.js';
import { WISMA_LOT } from './streetscape/wisma-mandiri-access.js';
import { isPaninLot } from './streetscape/panin-plan.js';
import * as THREE from 'three';
import { installCraterShader } from '../disaster/crater-shader.js';
import { addFountainBasin, basinUniforms, DRY_BASIN_GLSL, markBasinWater } from '../disaster/fountain-basins.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { idxPortal } from './streetscape/scbd-gateways.js';
import { createGroundLattice } from './ground-lattice.js';
import { CEL_GROUND_PARK_GLSL, CEL_GROUND_SURFACE_GLSL, CEL_WATER_GLSL } from '../shaders/cel-shaders.js';
import { createTerrainEngine, RELIEF_FADE_M, HABITAT_LOT6_DATUM } from './terrain-engine.js';
import { attachCpuDropOnUpload, quantizeMobileGeometry } from './tile-stream-manager.js';

export async function initGround(ctx) {
  const {
    GB, PL, Qd, REC, SD, SW, SX0, SX1, SZ0, SZ1, addFeat, areaR, buildingMat, centroid, hoverable, inRing, loaderSet, orient, patch, pts2, rep, scene, setMeta, tick0
  } = ctx;
const preEnv = !/[?&]procedural=1/.test(location.search) ? ctx.PREBAKED?.cityBakes?.envSdf : null;
const preTerrainDem = !/[?&]procedural=1/.test(location.search) ? ctx.PREBAKED?.cityBakes?.terrainDem : null;
const downsampleRgbaCpu = (src, maxDim = 512) => {
  if (!src?.data || !(src.w > 0) || !(src.h > 0)) return null;
  if (src.w <= maxDim && src.h <= maxDim) {
    return { w: src.w, h: src.h, data: new Uint8Array(src.data), extra: src.extra };
  }
  const scale = maxDim / Math.max(src.w, src.h);
  const nw = Math.max(16, Math.round(src.w * scale));
  const nh = Math.max(16, Math.round(src.h * scale));
  const out = new Uint8Array(nw * nh * 4);
  const s = src.data, sw = src.w, sh = src.h;
  for (let y = 0; y < nh; y++) {
    const sy = Math.min(sh - 1, Math.floor(((y + 0.5) * sh) / nh));
    for (let x = 0; x < nw; x++) {
      const sx = Math.min(sw - 1, Math.floor(((x + 0.5) * sw) / nw));
      const si = (sy * sw + sx) * 4, di = (y * nw + x) * 4;
      out[di] = s[si]; out[di + 1] = s[si + 1]; out[di + 2] = s[si + 2]; out[di + 3] = s[si + 3];
    }
  }
  return { w: nw, h: nh, data: out, extra: src.extra };
};
const cpuEnvCopy = downsampleRgbaCpu(preEnv, ctx.CFG?.mobileLite ? 256 : 512);
const cpuDemCopy = downsampleRgbaCpu(preTerrainDem, ctx.CFG?.mobileLite ? 256 : 512);
const extractCarveChannel = (src, maxDim = 2560) => {
  if (!src?.data || !(src.w > 0) || !(src.h > 0)) return null;
  const sw = src.w, sh = src.h, s = src.data;
  if (sw <= maxDim && sh <= maxDim) {
    const out = new Uint8Array(sw * sh);
    for (let i = 0, o = 2; i < out.length; i++, o += 4) out[i] = s[o];
    return { w: sw, h: sh, data: out };
  }
  const scale = maxDim / Math.max(sw, sh);
  const nw = Math.max(16, Math.round(sw * scale));
  const nh = Math.max(16, Math.round(sh * scale));
  const out = new Uint8Array(nw * nh);
  for (let y = 0; y < nh; y++) {
    const sy0 = Math.floor((y * sh) / nh), sy1 = Math.max(sy0 + 1, Math.ceil(((y + 1) * sh) / nh));
    for (let x = 0; x < nw; x++) {
      const sx0 = Math.floor((x * sw) / nw), sx1 = Math.max(sx0 + 1, Math.ceil(((x + 1) * sw) / nw));
      let mx = 0;
      for (let sy = sy0; sy < sy1 && sy < sh; sy++) {
        for (let sx = sx0; sx < sx1 && sx < sw; sx++) {
          const v = s[(sy * sw + sx) * 4 + 2];
          if (v > mx) mx = v;
        }
      }
      out[y * nw + x] = mx;
    }
  }
  return { w: nw, h: nh, data: out };
};
const cpuCarveMap = extractCarveChannel(preTerrainDem, ctx.CFG?.mobileLite ? 1024 : 2560);
if (preEnv?.data && preEnv.w > 0 && preEnv.h > 0 && ctx.U?.uEnvSdfTex) {
  const _mLite = !!ctx.CFG?.mobileLite;
  const envTex = new THREE.DataTexture(preEnv.data, preEnv.w, preEnv.h, THREE.RGBAFormat, THREE.UnsignedByteType);
  envTex.flipY = false;
  envTex.colorSpace = THREE.NoColorSpace;
  envTex.generateMipmaps = !_mLite;
  envTex.minFilter = _mLite ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
  envTex.magFilter = THREE.LinearFilter;
  envTex.wrapS = envTex.wrapT = THREE.ClampToEdgeWrapping;
  envTex.anisotropy = Math.min(ctx.CFG?.anisotropy || 4, 4);
  envTex.onUpdate = () => { if (envTex.image?.data) envTex.image.data = null; envTex.onUpdate = null; };
  envTex.needsUpdate = true;
  const oldEnv = ctx.U.uEnvSdfTex.value;
  ctx.U.uEnvSdfTex.value = envTex;
  ctx.resources?.markShared?.(envTex);
  if (oldEnv && oldEnv._isPlaceholder) oldEnv.dispose();
}
if (preTerrainDem?.data && preTerrainDem.w > 0 && preTerrainDem.h > 0 && ctx.U?.uTerrainDemTex) {
  const _mLite = !!ctx.CFG?.mobileLite;
  const demTex = new THREE.DataTexture(preTerrainDem.data, preTerrainDem.w, preTerrainDem.h, THREE.RGBAFormat, THREE.UnsignedByteType);
  demTex.flipY = false;
  demTex.colorSpace = THREE.NoColorSpace;
  demTex.generateMipmaps = !_mLite;
  demTex.minFilter = _mLite ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
  demTex.magFilter = THREE.LinearFilter;
  demTex.wrapS = demTex.wrapT = THREE.ClampToEdgeWrapping;
  demTex.anisotropy = Math.min(ctx.CFG?.anisotropy || 4, 4);
  demTex.onUpdate = () => { if (demTex.image?.data) demTex.image.data = null; demTex.onUpdate = null; };
  demTex.needsUpdate = true;
  const oldDem = ctx.U.uTerrainDemTex.value;
  ctx.U.uTerrainDemTex.value = demTex;
  ctx.resources?.markShared?.(demTex);
  if (oldDem && oldDem._isPlaceholder) oldDem.dispose();
}
const terrain = (() => {
  const B_CELL = 32, bGrid = new Map();
  const addBBox = (x0, z0, x1, z1) => {
    const F = RELIEF_FADE_M, gx0 = Math.floor((x0 - F) / B_CELL), gx1 = Math.floor((x1 + F) / B_CELL);
    const gz0 = Math.floor((z0 - F) / B_CELL), gz1 = Math.floor((z1 + F) / B_CELL);
    const box = [x0, z0, x1, z1];
    for (let gx = gx0; gx <= gx1; gx++) for (let gz = gz0; gz <= gz1; gz++) {
      const k = gx + ',' + gz; let arr = bGrid.get(k); if (!arr) { arr = []; bGrid.set(k, arr); } arr.push(box);
    }
  };
  for (let i = 0; i < (REC.b?.length || 0); i++) {
    const r = REC.b[i];
    if (!r.r || !r.r[0] || r.r[0].length < 6) continue;
    const flat = r.r[0];
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let k = 0; k < flat.length; k += 2) {
      const px = flat[k] * Qd, pz = flat[k + 1] * Qd;
      if (px < x0) x0 = px; if (px > x1) x1 = px;
      if (pz < z0) z0 = pz; if (pz > z1) z1 = pz;
    }
    addBBox(x0 - 5, z0 - 5, x1 + 5, z1 + 5);
  }
  /* Flatten terrain under EVERY hardscape OSM area (plaza pv, platform pf, parking pa, sports pitch pi, water wa)
     with +20 m margin so <=26 m subdividedFlatPoly park hills NEVER bulge up through flat paved plazas/pools! */
  for (let i = 0; i < (REC.a?.length || 0); i++) {
    const r = REC.a[i];
    if (!r || (r.t !== 'pv' && r.t !== 'pf' && r.t !== 'pa' && r.t !== 'pi' && r.t !== 'wa')) continue;
    if (!r.r || !r.r[0] || r.r[0].length < 6) continue;
    const flat = r.r[0];
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let k = 0; k < flat.length; k += 2) {
      const px = flat[k] * Qd, pz = flat[k + 1] * Qd;
      if (px < x0) x0 = px; if (px > x1) x1 = px;
      if (pz < z0) z0 = pz; if (pz > z1) z1 = pz;
    }
    addBBox(x0 - 20, z0 - 20, x1 + 20, z1 + 20);
  }
  const FLAT_BOXES = [
    [-471, -27, -300, 181], // Wisma Mandiri I/II and Thamrin 10: keep grass below the paved alleys and MRT works.
    HABITAT_LOT6_DATUM, // Habitat Park boardwalk, viewing apron and pond (Lot 6)
    [-510, -1355, 405, -360], // Full Taman Monas (central plaza, cross-axes, Plaza Selatan, South Pool, IRTI, Galeri MRT, Taman Rusa)
    [-875, -1435, -635, -1175], // Petojo Selatan superblock (Grha PPI, Masjid Al Mubaarok, Aroem Resto, Kampung Kecil & w1434974438/439 parking lots)
    [-500, -1795, -50, -1375], // Istana & MA
    [245, -1745, 620, -1225],  // Masjid Istiqlal, Kolam Air Mancur w692558957, Taman Wijaya Kusuma, Ciliwung & Katedral civic corridor (hydro carve preserved!)
    [650, -1650, 940, -1320], // Lapangan Banteng full complex
    [-4260, -860, -3950, -560], // Central Park & Tribeca Park
    [-4325, -1870, -3860, -1540], // Grogol Campus Superblock (Universitas Trisakti Kampus A, UNTAR Kampus 1, Aston Kartika)
    [-3220, 3520, -2280, 4020], // GBK main stadiums
    [-3240, 4010, -2080, 4440], // GBK South (Plaza Tenggara, On Your Right, Plaza Selatan, Istora, Masjid Al-Bina, Taman Kota & Hutan Kota)
    [-2300, 3520, -2080, 4030], // GBK East (Parkir Timur Senayan & Kridaloka East)
    [-3560, 2320, -2520, 3360], // Kompleks Parlemen DPR/MPR/DPD RI (gardens, parterres, Lapangan Bola, parking), Manggala Wanabakti, BPK RI, Palmerah, Kompas, SMAN 24, PERBAKIN, Kemenpora, TVRI & SPARK
    [-3420, 3350, -2520, 3640], // Hotel Mulia Senayan, GBK Arena, GBK Basket Hall, Indonesia Arena, Lapangan Panahan & GBK Fields A-C
    [-2520, 2940, -2060, 3560], // Jl. Gerbang Pemuda / Gatot Subroto interchange, GBK Hockey A/B, JCC Plenary/Hall A/B, Graha Jalapuspita & Wisma Pati TNI AL
    [-3620, -560, -3330, -350], // Tomang underpass
    [-4098, -165, -3920, -6],   // Kompleks 5-Bay & yard beton PT Adimix RMC Tomang (0% rumput DEM menyembul!)
    [-2180, 4620, -1720, 4710], // SCBD underpass
    [-1390, 255, -1285, 650],   // Tanah Abang underpass (Jl. KH Mas Mansyur / Jl. Fachrudin)
    [-1415, 1110, -1055, 1360], // Thamrin City superblock & Jl. H.M. Saleh Ishak / Office Park arrival aprons (strictly west of Waduk Melati & Saluran Cideng!)
    [-1220, 2000, -255, 3190], // Sudirman Mid-Corridor (Kota BNI South, Menara Astra, MidPlaza, CityWalk, Sahid, Indofood, The Peak & Sudirman Park; hydro carve preserved!)
  ];
  const R_CELL = 48, riverGrid = new Map();
  const s01KG = (e0, e1, v) => { const t = Math.max(0, Math.min(1, (v - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const kgWidthAtZ = (z) => 18.0 - 5.6 * s01KG(-1105, -1068, z) * (1 - s01KG(-728, -688, z));
  for (let i = 0; i < (REC.w?.length || 0); i++) {
    const wr = REC.w[i];
    if (!wr || !wr.p || wr.p.length < 4 || wr.id === 'w330572240' || wr.id === 'w1243620241' || (wr.w || 0) < 4.5) continue;
    const isKG = wr.id === 'w28931504';
    const isMol = wr.id === 'w499233144';
    const wp = pts2(wr.p);
    for (let k = 0; k < wp.length - 1; k++) {
      const a = wp[k], b = wp[k + 1];
      const hw = (isKG ? kgWidthAtZ((a[1] + b[1]) * 0.5) : isMol ? 15.0 : wr.w) * 0.5;
      const pad = hw + 4.2;
      const gx0 = Math.floor((Math.min(a[0], b[0]) - pad) / R_CELL);
      const gx1 = Math.floor((Math.max(a[0], b[0]) + pad) / R_CELL);
      const gz0 = Math.floor((Math.min(a[1], b[1]) - pad) / R_CELL);
      const gz1 = Math.floor((Math.max(a[1], b[1]) + pad) / R_CELL);
      const seg = [a[0], a[1], b[0], b[1], hw];
      for (let gx = gx0; gx <= gx1; gx++) for (let gz = gz0; gz <= gz1; gz++) {
        const key = gx + ',' + gz;
        let arr = riverGrid.get(key);
        if (!arr) { arr = []; riverGrid.set(key, arr); }
        arr.push(seg);
      }
    }
  }
  const qsTerrain = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('terrain') : null;
  const mode = (qsTerrain === 'flat' || qsTerrain === 'dem' || qsTerrain === 'diorama') ? qsTerrain : 'diorama';
  return createTerrainEngine({
    slab: [SX0, SZ0, SX1, SZ1],
    demJson: preTerrainDem?.extra ? {
      minASL: preTerrainDem.extra.minASL,
      maxASL: preTerrainDem.extra.maxASL,
      monasASL: preTerrainDem.extra.monasASL,
    } : null,
    terrainTex: cpuDemCopy || null,
    carveMap: cpuCarveMap || null,
    riverGrid,
    riverCell: R_CELL,
    envSdf: cpuEnvCopy || null,
    bGrid,
    bCell: B_CELL,
    flatBoxes: FLAT_BOXES,
    mode,
  });
})();
const terrainH = terrain.getGroundY;
ctx.terrain = terrain;
ctx.getGroundY = terrainH;
ctx.terrainH = terrainH;
const GROUND_FRAG = {
  /* Lantai dasar urban Jakarta terkalibrasi PBR siang hari dengan Height-Lerp Multi-Material Splatting (0 kotak-kotak!) */
  0: `vec3 c = srgb(mix(vec3(0.36,0.37,0.38), vec3(0.45,0.45,0.44), vnoise(vWPos.xz*0.02)));
      wetMask = 0.5;
      float wGrass = 0.0, wSoil = 0.0, wGravel = 0.0, wAsph = 0.0, wHard = 0.0, wPlaza = 0.0, wAlley = 0.0, _fwP0 = 0.5;
      float _tuft = 0.5, _jnc = 1.0, _jng = 1.0, _agg = 0.5, _dampT = 0.0, _grvN = 0.5;
      {
        vec2 P = vWPos.xz;
        vec2 rawUv = (P - uMapXf.xy) / uMapXf.zw;
        vec4 sfRaw  = texture2D(uSurfTex, rawUv);
        vec4 envRaw = texture2D(uEnvSdfTex, rawUv);
        vec4 demRaw = texture2D(uTerrainDemTex, rawUv);
        float dRoad = envRaw.r * 32.0, dist = sfRaw.b * 63.75;
        float demElev = demRaw.r, demSlope = demRaw.g, demCarve = demRaw.b, demMoist = demRaw.a;

        float fwP = max(length(fwidth(P)) * 0.7071, 1e-4);
        _fwP0 = fwP;
        float det  = 1.0 - smoothstep(0.06, 0.24, fwP);
        float detM = 1.0 - smoothstep(0.24, 0.72, fwP);
        float detL = 1.0 - smoothstep(0.55, 1.55, fwP);
        float detX = 1.0 - smoothstep(1.20, 3.20, fwP);

        /* Batas tegas vs organik: hentikan domain-warp di tepi jalan/kavling & pada overview zoom jauh (sub-pixel warp -> skip 2x 2048px fetches!) */
        float hardEdgeMask = clamp(max(1.0 - smoothstep(0.8, 4.2, dRoad), 1.0 - smoothstep(0.6, 3.2, dist)) + smoothstep(0.54, 0.82, sfRaw.g) * 0.88, 0.0, 1.0);
        float warpScale = (1.0 - hardEdgeMask * 0.90) * detL;
        vec2 wMacro = vec2(0.0);
        if (warpScale > 0.12) {
          wMacro = (vec2(vnoise(P * 0.068), vnoise(P * 0.068 + 17.3)) - 0.5) * 2.2 * warpScale;
        }
        vec4 lu = texture2D(uLUTex, warpScale > 0.12 ? mapUV(vWPos + vec3(wMacro.x, 0.0, wMacro.y) * 0.72) : rawUv);
        float nP35 = vnoise(P * 0.35);
        c = mix(c, srgb(lu.rgb) * (0.9 + 0.2 * nP35), lu.a * 0.32);

        vec4 sf    = warpScale > 0.12 ? texture2D(uSurfTex, (P + wMacro * 0.55 - uMapXf.xy) / uMapXf.zw) : sfRaw;
        vec4 envW  = warpScale > 0.12 ? texture2D(uEnvSdfTex, (P + wMacro * 0.45 - uMapXf.xy) / uMapXf.zw) : envRaw;

        float surf = sf.r, prest = sf.g, lot = sf.a;
        float dRoadW = envW.r * 32.0;
        float sGreenW = (envW.g - 0.5) * 48.0;
        float dWaterW = envW.b * 32.0;
        float biome = envW.a;
        float gaoRaw = sampleAO2D(rawUv);

        float wCBD   = smoothstep(0.66, 0.86, max(prest, biome));
        float wInfra = smoothstep(0.86, 0.96, biome);
        wPlaza = smoothstep(0.62, 0.88, prest);
        wAlley = 1.0 - smoothstep(0.12, 0.38, prest);

        /* Shared 1-octave macro + nP35 meso masks + continuous lot tone (no cell hash: cells painted hard square patches) */
        float nZoneA = vnoise(P * 0.068 + 4.3);
        float nZoneB = vnoise(P * 0.082 + 17.8);
        float nBroad = vnoise(P * 0.019 + 2.7);
        float nMed   = nZoneA * 0.38 + nP35 * 0.62;
        float lotIdA = smoothstep(0.18, 0.82, nBroad * 0.55 + nZoneB * 0.45);
        float lotIdB = smoothstep(0.18, 0.82, vnoise(P * 0.027 + 31.4) * 0.70 + nZoneA * 0.30);
        vec2 Pr = mat2(0.9, -0.4359, 0.4359, 0.9) * P;

        /* Bobot 5 zona material fisik realistis Jakarta (seimbang, kontras tinggi, nol dominasi coklat/krem tunggal!):
           1) wGrass: taman/RTH OSM, bantaran sungai, halaman rumah/villa (typ=2 surf<0.38), jalur hijau tepi jalan non-CBD, & kantong hijau teduh.
           2) wAsph : aspal charcoal pekat di halaman parkir/akses ruko/komersial/CBD (surf>0.48), bahu/apron jalan, & lot servis.
           3) wHard : beton arsitektural abu-netral, conblock slate-grey, & plaza granit basalt (nol cast coklat lumpur!).
           4) wSoil : humus lembap gelap khusus bawah tajuk pohon, tepi rumput, & bantaran air.
           5) wGravel: batu pecah/ballast abu dingin khusus koridor rel/industri & bahu tipis. */
        float parkSpill = 1.0 - smoothstep(-0.6, 3.8, sGreenW);
        float yardG = (1.0 - smoothstep(0.20, 0.44, surf)) * smoothstep(1.3, 3.5, dRoadW) * (1.0 - wCBD * 0.78) * (0.72 + 0.28 * smoothstep(0.24, 0.72, nZoneA)) * 0.92;
        float vergeG = smoothstep(1.1, 2.2, dRoadW) * (1.0 - smoothstep(3.4, 5.8, dRoadW)) * (1.0 - wCBD * 0.76) * smoothstep(0.26, 0.68, nZoneA * 0.58 + lotIdA * 0.42) * 0.84;
        float openLotG = smoothstep(4.8, 13.5, dist) * smoothstep(2.0, 5.2, dRoadW) * (1.0 - wCBD * 0.70) * smoothstep(0.30, 0.70, nZoneB * 0.55 + lotIdA * 0.45) * 0.86;
        float underShadeG = (1.0 - smoothstep(0.50, 0.84, gaoRaw)) * smoothstep(1.1, 2.8, dRoad) * smoothstep(0.7, 2.2, dist) * (1.0 - wCBD * 0.68) * 0.74;
        float bankG = (1.0 - smoothstep(0.8, 7.8, dWaterW)) * (0.55 + 0.45 * smoothstep(0.24, 0.68, nZoneB)) * 0.92;
        wGrass = clamp(max(max(parkSpill, bankG), max(max(yardG, openLotG), max(vergeG, underShadeG))), 0.0, 1.0);
        wGrass *= smoothstep(0.35, 1.35, dist) * smoothstep(0.50, 1.55, dRoad);

        float gMargin = wGrass * (1.0 - wGrass) * 1.45;
        float treeShade = (1.0 - smoothstep(0.42, 0.76, gaoRaw)) * 0.58 * (0.15 + 0.85 * wGrass);
        float bankSoil = (1.0 - smoothstep(0.3, 3.6, dWaterW)) * 0.64;
        wSoil = clamp(max(max(gMargin, treeShade), bankSoil) * smoothstep(0.35, 1.4, dRoad), 0.0, 1.0);

        float roadEdgeG = (1.0 - smoothstep(0.0, 1.35, dRoadW)) * (1.0 - wCBD * 0.88) * (0.20 + 0.24 * nZoneA);
        float railBallast = wInfra * (1.0 - wGrass * 0.55) * 0.90;
        wGravel = clamp(max(railBallast, roadEdgeG), 0.0, 1.0);

        float rawAsph = smoothstep(0.48, 0.74, surf) * (1.0 - parkSpill * 0.96) * (1.0 - wGrass * 0.72) * 0.96;
        float roadApron = (1.0 - smoothstep(0.0, 2.4, dRoad)) * (1.0 - parkSpill * 0.92) * 0.86;
        float lotAsph = smoothstep(0.50, 0.92, lotIdB) * smoothstep(1.5, 6.5, dist) * (1.0 - parkSpill) * (1.0 - wGrass * 0.82) * 0.84;
        wAsph = clamp(max(max(rawAsph, roadApron), lotAsph), 0.0, 1.0);
        wHard = clamp(1.0 - max(wGrass, wAsph) * 0.92 - wSoil * 0.48 - wGravel * 0.52, 0.06, 1.0);

        /* Weight-gated material evaluation with per-parcel rotated anti-tiling & authentic cool-vs-lush Jakarta contrast */
        float clump = 0.5, soilN = nMed;
        vec3 sLawn = vec3(0.0), sSoil = vec3(0.0), sGravel = vec3(0.0), sHard = vec3(0.0), sAsph = vec3(0.0);
        if (wGrass > 0.005) {
          vec2 Pg = mat2(0.80, -0.60, 0.60, 0.80) * P;
          /* same palette and noise as the park shader (GROUND_FRAG[1]): a mapped lawn and the ground around it must read as one lawn */
          clump = vnoise(P * 0.18 + 3.0) * 0.58 + vnoise(P * 0.44 + 1.7) * 0.42;
          float mesoG = vnoise(P * 0.52 + 5.1) * 0.55 + vnoise(Pg * 0.96 + 11.4) * 0.45;
          _tuft = detL > 0.002 ? mix(mesoG, vnoise(P * 1.85) * 0.45 + vnoise(Pg * 3.7) * 0.25 + mesoG * 0.30, max(det, detM * 0.65)) : mesoG;
          vec3 lawnShade = vec3(0.22, 0.36, 0.18);
          vec3 lawnSun   = vec3(0.36, 0.48, 0.22);
          sLawn = srgb(mix(lawnShade, lawnSun, clump)) * (0.81 + 0.32 * _tuft);
          sLawn = mix(sLawn, srgb(vec3(0.38, 0.39, 0.22)), smoothstep(0.66, 0.86, vnoise(P * 0.07 + 7.0) * 0.65 + nP35 * 0.35) * 0.34);
        }
        if (wSoil > 0.005) {
          vec3 soilHumus = mix(vec3(0.20, 0.18, 0.14), vec3(0.30, 0.26, 0.20), soilN);
          vec3 soilDamp  = mix(vec3(0.24, 0.21, 0.16), vec3(0.35, 0.30, 0.22), soilN);
          sSoil = srgb(mix(soilHumus, soilDamp, smoothstep(0.20, 0.82, demElev) * (1.0 - demMoist * 0.50)));
        }
        if (wGravel > 0.005) {
          _grvN = detM > 0.002 ? mix(0.5, vnoise(Pr * 5.8), max(det, detM * 0.55)) : 0.5;
          sGravel = srgb(mix(vec3(0.37, 0.39, 0.41), vec3(0.49, 0.50, 0.52), nMed)) * (0.86 + 0.24 * _grvN);
        }
        if (wHard > 0.005) {
          float lotTone = 0.91 + 0.16 * lotIdB;
          float warmHeritage = smoothstep(0.78, 0.94, lotIdA) * (1.0 - wCBD) * 0.45;
          vec3 concCool = mix(vec3(0.47, 0.49, 0.51), vec3(0.59, 0.60, 0.61), nP35 * 0.65 + nBroad * 0.35);
          vec3 baseConc = srgb(mix(concCool, concCool * vec3(1.03, 1.01, 0.96), warmHeritage)) * lotTone;
          vec3 paveCool = mix(vec3(0.43, 0.45, 0.48), vec3(0.54, 0.56, 0.58), lot);
          vec3 basePave = srgb(mix(paveCool, paveCool * vec3(1.05, 1.01, 0.94), warmHeritage)) * lotTone * 0.92;
          if (detL > 0.005) {
            float slabSz = 3.0;
            vec2 qc = fract(Pr / slabSz); _jnc = min(min(qc.x, 1.0 - qc.x), min(qc.y, 1.0 - qc.y));
            baseConc *= (0.93 + 0.10 * hash12(floor(Pr / slabSz))) * (1.0 - 0.18 * (1.0 - smoothstep(0.0, 0.026 + fwP / slabSz, _jnc)) * detL);
          }
          if (detM > 0.005) {
            float row = floor(Pr.y / 0.26); vec2 bp = vec2(Pr.x / 0.50 + 0.5 * mod(row, 2.0), Pr.y / 0.26), fp = fract(bp);
            float jnp = min(min(fp.x, 1.0 - fp.x) * 0.50, min(fp.y, 1.0 - fp.y) * 0.26), bid = hash12(floor(bp));
            float pDet = max(det, detM * 0.65);
            basePave = srgb(mix(paveCool, paveCool * vec3(1.05, 1.01, 0.94), warmHeritage) * mix(0.97, 0.88 + 0.18 * bid, pDet)) * lotTone * mix(0.92, 0.80 + 0.20 * smoothstep(0.0, 0.024, jnp), pDet);
          }
          vec3 sPave = mix(baseConc, basePave, smoothstep(0.32, 0.68, lotIdB * 0.55 + nZoneB * 0.45));
          if (wAlley > 0.01) {
            float got = (1.0 - smoothstep(0.35, 1.6, dist)) * (0.45 + 0.45 * nMed);
            sPave = mix(sPave, sPave * 0.86 * mix(vec3(1.0), vec3(0.60, 0.64, 0.66), got * 0.55), wAlley * 0.65);
          }
          vec3 sPlaza = srgb(vec3(0.51, 0.53, 0.56)) * (0.94 + 0.10 * nBroad);
          if (wPlaza > 0.01 && detL > 0.005) {
            vec2 fg = fract(Pr / 1.5); _jng = min(min(fg.x, 1.0 - fg.x), min(fg.y, 1.0 - fg.y));
            sPlaza = srgb(mix(vec3(0.47, 0.49, 0.52), vec3(0.59, 0.61, 0.63), mix(0.5, hash12(floor(Pr / 1.5)), detL))) * (0.94 + 0.10 * nBroad);
            sPlaza *= 1.0 - 0.18 * (1.0 - smoothstep(0.0, 0.018 + fwP / 1.5, _jng)) * detL;
          }
          float mineralGrain = mix(0.92 + 0.16 * vnoise(Pr * 0.55 + 3.4), 0.90 + 0.12 * vnoise(Pr * 0.55 + 3.4) + 0.08 * vnoise(Pr * 2.8), detM);
          sHard = mix(sPave, sPlaza, wPlaza) * mineralGrain;
        }
        if (wAsph > 0.005) {
          float mesoA = vnoise(Pr * 0.65 + 2.3) * 0.55 + vnoise(P * 1.35 + 7.1) * 0.45;
          _agg = detL > 0.002 ? mix(mesoA, vnoise(Pr * 6.8) * 0.5 + vnoise(P * 2.1) * 0.3 + mesoA * 0.2, max(det, detM * 0.65)) : mesoA;
          sAsph = srgb(mix(vec3(0.21, 0.22, 0.25), vec3(0.31, 0.32, 0.35), nZoneA * 0.50 + nBroad * 0.30 + mesoA * 0.20)) * (0.86 + 0.24 * _agg);
          sAsph *= 1.0 - 0.18 * smoothstep(0.62, 0.86, nMed);
        }

        /* Height-Lerp Splats (pita transisi 0.38: rumput merayap di nat batu tanpa potongan tajam) */
        float hLawn = 0.52 + 0.28 * _tuft + 0.14 * clump;
        float hSoil = 0.42 + 0.28 * soilN;
        float hGrv  = 0.44 + 0.30 * _grvN;
        float hHard = mix(0.45, 0.52, wPlaza) - 0.24 * (1.0 - smoothstep(0.0, 0.026, mix(_jnc, _jng, wPlaza)));
        float hAsph = 0.46 + 0.18 * _agg;

        float k0 = max(wLawnWeight(wGrass, hLawn), 0.001);
        float k1 = max(wLawnWeight(wSoil, hSoil), 0.001);
        float k2 = max(wLawnWeight(wGravel, hGrv), 0.001);
        float k3 = max(wLawnWeight(wHard, hHard), 0.001);
        float k4 = max(wLawnWeight(wAsph, hAsph), 0.001);
        float maxH = max(max(k0, k1), max(k2, max(k3, k4))) - 0.38;
        float e0 = max(k0 - maxH, 0.0), e1 = max(k1 - maxH, 0.0), e2 = max(k2 - maxH, 0.0), e3 = max(k3 - maxH, 0.0), e4 = max(k4 - maxH, 0.0);
        float eSum = max(e0 + e1 + e2 + e3 + e4, 1e-4);
        wGrass = e0 / eSum; wSoil = e1 / eSum; wGravel = e2 / eSum; wHard = e3 / eSum; wAsph = e4 / eSum;

        vec3 s = sLawn * wGrass + sSoil * wSoil + sGravel * wGravel + sHard * wHard + sAsph * wAsph;

        /* Lapisan menengah 1-20 m: pelapukan kavling, jejak air dinding, tambalan aspal, noda oli, & area cekung lembap */
        { float stainN = nZoneB;
          s *= 0.94 + 0.12 * stainN;
          float drip = (1.0 - smoothstep(0.3, 3.6, dist)) * mix(0.3, smoothstep(0.45, 0.75, nMed), detM);
          s = mix(s, s * vec3(0.76, 0.80, 0.78), drip * 0.52 * (wHard + 0.4 * wAsph));
          if (wAsph > 0.02 && detX > 0.01) {
            vec2 pcl = floor(P / 4.5), pfl = fract(P / 4.5), hp = vec2(hash12(pcl + 3.1), hash12(pcl + 9.7)); float phl = hash12(pcl + 17.0), aaP = fwP / 4.5 * 1.5 + 0.01;
            float rx = smoothstep(0.12, 0.12 + aaP, pfl.x) * (1.0 - smoothstep(0.45 + 0.4 * hp.x, 0.45 + 0.4 * hp.x + aaP, pfl.x));
            float ry = smoothstep(0.15, 0.15 + aaP, pfl.y) * (1.0 - smoothstep(0.50 + 0.35 * hp.y, 0.50 + 0.35 * hp.y + aaP, pfl.y));
            s = mix(s, s * (phl > 0.86 ? 0.90 : 1.06), step(0.82, phl) * rx * ry * wAsph * 0.6 * detL);
            vec2 ocl = floor(P / 3.5), opl = (fract(P / 3.5) - 0.5 - (vec2(hash12(ocl + 1.3), hash12(ocl + 5.9)) - 0.5) * 0.5) * 3.5;
            s *= 1.0 - 0.30 * step(0.55, hash12(ocl + 11.0)) * (1.0 - smoothstep(0.25, 0.9 + fwP, length(opl * vec2(1.0, 1.6)))) * wAsph * (1.0 - smoothstep(0.35, 1.1, fwP));
          }
          float damp = smoothstep(0.62, 0.80, nZoneA) * (wHard + wAsph);
          s *= mix(vec3(1.0), vec3(0.84, 0.87, 0.92), damp * 0.55); _dampT = damp; }

        bh = (_tuft * wGrass + soilN * wSoil + _grvN * 0.85 * wGravel + mix(smoothstep(0.0, 0.026, _jnc), smoothstep(0.0, 0.018, _jng), wPlaza) * wHard + _agg * 0.55 * wAsph);
        bk = (0.82 * wGrass + 0.80 * wSoil + 0.82 * wGravel + mix(0.58, 0.40, wPlaza) * wHard + 0.62 * wAsph) * mix(0.45, 1.0, max(det, detM * 0.78));
        rv = -0.28 * wPlaza * wHard - 0.06 * wAsph + 0.07 * wGrass + 0.06 * wSoil + 0.05 * wGravel;
        isRoadF = 0.85 * wAsph;
        isOrg = clamp(wGrass + wSoil * 0.75, 0.0, 1.0);
        wetMask = max(clamp(0.28 * wGrass + 0.45 * wSoil + 0.58 * wGravel + 0.84 * wHard + 0.98 * wAsph, 0.24, 1.0), _dampT);
        /* Lereng tanggul & dasar kanal terukir (carved hydro-channel): batu kali/tanah lembap + dasar lumpur gelap (NOL rumput tembus bawah air!) */
        if (demCarve > 0.03 || vWPos.y < -0.05) {
          float bankMask = smoothstep(0.03, 0.35, max(demCarve, -vWPos.y * 0.65));
          float bedMask = (1.0 - smoothstep(-1.35, -0.75, vWPos.y));
          float bankStoneN = vnoise(P * 0.65 + 2.7);
          vec3 sBankRiprap = srgb(mix(vec3(0.34, 0.35, 0.34), vec3(0.45, 0.46, 0.44), bankStoneN)) * mix(1.0, 0.68, (1.0 - smoothstep(-1.05, -0.20, vWPos.y)));
          vec3 sRiverBed = srgb(vec3(0.14, 0.16, 0.14)) * (0.86 + 0.24 * bankStoneN);
          vec3 bankCol = mix(sBankRiprap, sRiverBed, bedMask);
          s = mix(s, bankCol, bankMask * 0.88);
          isOrg = mix(isOrg, 0.35, bankMask);
          wetMask = max(wetMask, bankMask * 0.92);
        }
        /* Kontur mikro diorama arsitektural (halus 3.5% pada gundukan taman & lereng alami agar relief terbaca bak maket kelas museum!) */
        if (vWPos.y > 0.06 && isOrg > 0.35) {
          float cStep = abs(fract(vWPos.y * 2.5) - 0.5);
          float cLine = (1.0 - smoothstep(0.0, 0.08, cStep)) * smoothstep(0.06, 0.28, vWPos.y) * (1.0 - smoothstep(0.12, 0.42, fwP));
          s *= 1.0 - 0.038 * cLine;
        }
        float wallAO = mix(0.74, 1.0, smoothstep(0.0, 2.2, dist)) * mix(0.80, 1.0, smoothstep(0.0, 1.25, dRoad));
        c = mix(c, s * (0.96 + 0.08 * lot), 0.96) * wallAO; }`,
  10: `if (vWPos.x > -785.0 && vWPos.x < -668.0 && vWPos.z > -1822.0 && vWPos.z < -1718.0) discard;
      float al = vUvW.x, ac = vUvW.y * vRoad.x, Lr = vRoad2.x;
      vec3 c = srgb(mix(vec3(0.27,0.28,0.29), vec3(0.34,0.34,0.35), fbm(vWPos.xz*0.08)));
      float zbFw = fwidth(al), zbFade = 1.0 - smoothstep(0.16, 0.52, zbFw);
      float zbRaw = smoothstep(0.45 - zbFw * 0.6, 0.45 + zbFw * 0.6, fract(al / 1.0));
      float bar = mix(0.52, zbRaw, zbFade) * step(0.35, al) * step(al, Lr - 0.35) * step(0.25, ac) * step(ac, vRoad.x - 0.25);
      c = mix(c, srgb(vec3(0.9,0.89,0.84)), bar * mix(0.62, 0.92, zbFade)); wetMask = 1.0; isRoadF = 1.0;`,
  11: `if (vWPos.x > -785.0 && vWPos.x < -668.0 && vWPos.z > -1822.0 && vWPos.z < -1718.0) discard;
      vec3 c = srgb(vec3(0.9,0.89,0.84)); wetMask = 1.0;`,
  1: `float stCoord = dot(vWPos.xz, vec2(0.7071,0.7071)) / 7.0; float stFw = fwidth(stCoord);
      float stRaw = smoothstep(0.5 - stFw, 0.5 + stFw, fract(stCoord)) * (1.0 - smoothstep(1.0 - stFw, 1.0, fract(stCoord)));
      float st = 0.98 + 0.02 * mix(0.5, stRaw, 1.0 - smoothstep(0.15, 0.36, stFw));
      float tuft = vnoise(vWPos.xz*1.7) * 0.52 + vnoise(vWPos.xz*3.5) * 0.23 + vnoise(vWPos.xz*0.62 + 4.1) * 0.25;
      float clump = vnoise(vWPos.xz*0.18 + 3.0) * 0.58 + vnoise(vWPos.xz*0.44 + 1.7) * 0.42;
      /* Rumput taman tropis seimbang secara fisik (selaras tajuk pohon tropis di AgX, kaya relief meso di zoom diorama, nol hijau neon!) */
      vec3 c = srgb(mix(vec3(0.22,0.36,0.18), vec3(0.36,0.48,0.22), clump)) * st * (0.82 + 0.32*tuft);
      c = mix(c, srgb(vec3(0.38,0.39,0.22)), smoothstep(0.66,0.86, vnoise(vWPos.xz*0.07+7.0)*0.65 + vnoise(vWPos.xz*0.35)*0.35)*0.34);
      #ifdef MOBILE_SHADER
      float edgeG = 0.0;
      #else
      float edgeG = 1.0 - smoothstep(0.45, 0.85, texture2D(uGreenBlur, mapUV(vWPos)).r);
      #endif
      float underT = 1.0 - smoothstep(0.52, 0.86, sampleAO2D(mapUV(vWPos)));
      float soil = clamp(max(edgeG * 0.24, underT * 0.30) * smoothstep(0.46, 0.86, vnoise(vWPos.xz*0.5) + 0.22*tuft), 0.0, 1.0);
      vec2 wEdgeP = (vec2(vnoise(vWPos.xz * 0.22 + 5.1), vnoise(vWPos.xz * 0.22 + 23.7)) - 0.5) * 1.6;
      float sGreenEdge = (texture2D(uEnvSdfTex, (vWPos.xz + wEdgeP - uMapXf.xy) / uMapXf.zw).g - 0.5) * 48.0;
      float mapped = 1.0 - smoothstep(0.8, 3.0, sGreenEdge); /* lawns added after the green bake have no rim */
      float rimG = smoothstep(-2.4, 0.6, sGreenEdge) * mapped;
      soil *= mapped;
      soil = max(soil, rimG * 0.20 * smoothstep(0.35, 0.78, vnoise(vWPos.xz * 0.45)));
      c = mix(c, srgb(mix(vec3(0.36,0.32,0.23), vec3(0.46,0.42,0.28), vnoise(vWPos.xz*2.0))), soil);
      /* Variasi angin rumput halus (tanpa menyuntik uSunCol tak terbayang ke albedo -> bayangan pohon/gedung tetap akurat 100%!) */
      { vec2 wD = normalize(uWind.xy + vec2(1e-4, 0.0));
        float gs = gustAt(vWPos.xz, uTime); float br = gs * (0.55 + 0.45 * vnoise(vWPos.xz * 0.35 - wD * uTime * 2.0)) * (1.0 - soil) * (1.0 - wetAt(vWPos.xz) * 0.7);
        c = mix(c, c * vec3(1.14, 1.18, 1.02), clamp(br * 0.85, 0.0, 0.52)); }
      ${CEL_GROUND_PARK_GLSL}
      bh = tuft * 0.8 + vnoise(vWPos.xz*6.0)*0.35; bk = 0.85 * (1.0 - soil*0.5); rv = 0.05; wetMask = 0.35 + soil*0.5; isOrg = 1.0 - soil * 0.65; lampK = 0.45;`,
  2: `float wR = vRoad.x, nL = max(vRoad.y, 1.0), ac = vUvW.y * wR, al = vUvW.x, lw = wR / nL, fl = vRoad.z, Lr = vRoad2.x;
      float isBus = mod(floor(fl/2.0), 2.0), isFoot = mod(floor(fl/4.0), 2.0), noZeb = mod(floor(fl/8.0), 2.0), noZebS = mod(floor(fl/16.0), 2.0), noZebE = mod(floor(fl/32.0), 2.0), noMark = mod(floor(fl/64.0), 2.0), colS = mod(floor(fl/128.0), 2.0), colE = mod(floor(fl/256.0), 2.0), muteNeg = mod(floor(fl/512.0), 2.0), mutePos = mod(floor(fl/1024.0), 2.0), two = mod(fl, 2.0), cls = vRoad2.y;
      // Lower 3 bits remain ROADCLS. Extra groups only on surveyed edges.
      float finish = floor((cls + 0.1) * 0.125);
      cls -= 8.0 * finish;
      float _rdN = vnoise(vWPos.xz * 0.08);
      vec3 c = srgb(mix(vec3(0.27,0.28,0.29), vec3(0.34,0.34,0.35), _rdN));
      float fwR = fwidth(vWPos.x) + fwidth(vWPos.z);
      float detR = 1.0 - smoothstep(0.18, 0.58, fwR); /* mikro (retak, agregat) */
      float detW = 1.0 - smoothstep(0.35, 1.00, fwR), detP = 1.0 - smoothstep(1.4, 3.6, fwR);
      if (detP > 0.01) {
        vec2 pc6 = floor(vWPos.xz / 7.0); float ph6 = hash12(pc6); vec2 pf6 = fract(vWPos.xz / 7.0);
        float aa6 = fwR / 7.0 + 0.004;
        float patchA = step(0.86, ph6) * smoothstep(0.12, 0.12 + aa6, pf6.x) * (1.0 - smoothstep(0.82, 0.82 + aa6, pf6.x)) * smoothstep(0.18, 0.18 + aa6, pf6.y) * (1.0 - smoothstep(0.9, 0.9 + aa6, pf6.y)) * detP;
        c *= mix(1.0, 0.84 + 0.30 * hash12(pc6 + 1.7), patchA);
      }
      if (detR > 0.002) {
        float crack = (1.0 - smoothstep(0.0, 0.025, abs(vnoise(vWPos.xz * 0.45) - 0.5))) * step(0.55, _rdN) * detR;
        float agg = vnoise(vWPos.xz * 9.0);
        c *= mix(0.965, 1.0 - 0.35 * crack, detR) * mix(1.0, 0.92 + 0.16 * agg, detR);
        bh = (agg * 0.5 + vnoise(vWPos.xz * 3.0) * 0.4 - crack * 0.8) * detR; bk = 0.55 * detR; rv = 0.10 * (agg - 0.5) * detR;
      } else {
        c *= 0.965;
      }
      float dashFw = fwidth(al / 9.0), acFw = fwidth(ac);
      if (finish > 0.5 && finish < 3.5) {
        // One continuous ribbon carries its finish, joints and native paint.
        if (finish < 1.5) {
          float gap = abs(fract(al / 3.2) - 0.5) * 3.2;
          float seam = (1.0 - smoothstep(0.01, 0.025 + fwR, gap)) * detW;
          c = srgb(mix(vec3(0.45,0.45,0.43),vec3(0.56,0.55,0.52),_rdN)) * (1.0 - 0.18 * seam);
        } else if (finish < 2.5) {
          vec2 bond = vec2(al * 2.5, ac * 5.0);
          bond.x += 0.5 * mod(floor(bond.y), 2.0);
          vec2 edge = abs(fract(bond) - 0.5);
          float grout = smoothstep(0.42 - fwR * 0.12, 0.5, max(edge.x, edge.y)) * (1.0 - smoothstep(0.04, 0.21, fwR));
          c = srgb(mix(vec3(0.38,0.36,0.34),vec3(0.50,0.46,0.41),_rdN)) * (1.0 - 0.20 * grout);
        } else c = srgb(mix(vec3(0.39,0.33,0.25),vec3(0.56,0.48,0.36),_rdN));
      }
      if (isBus > 0.5) {
        c = srgb(mix(vec3(0.42,0.24,0.22), vec3(0.50,0.30,0.27), _rdN));
        // HI's concrete running strip, inside the existing directional
        // busway (not a second mesh over the crossing or a new lane).
        if (finish > 9.5 && vWPos.z >= 1019.5) {
          float edge = smoothstep(0.30,0.40 + acFw,min(ac,wR-ac));
          c = mix(c, srgb(mix(vec3(0.46,0.45,0.43),vec3(0.55,0.54,0.52),_rdN)),edge);
        }
      }
      if (isFoot > 0.5 && finish > 8.5) {
        // Sudirman: ashlar set to the tangent. Integrate the 30 cm
        // tactile guide into the host ribbon, not a coincident decal.
        vec2 grid = abs(fract(vec2(al,ac)*vec2(1.25,2.0))-0.5);
        float joint = smoothstep(0.46 - fwR * 0.08, 0.5, max(grid.x, grid.y)) * detR;
        float lineDist = abs(ac-wR*0.5);
        float guide = (1.0-smoothstep(0.125,0.15+acFw*0.5,lineDist)) * detW;
        float ribs = cos(83.7758*lineDist) * (1.0-smoothstep(0.012,0.035,acFw));
        c = mix(srgb(mix(vec3(0.55,0.54,0.50),vec3(0.68,0.67,0.64),_rdN))*(1.0-0.24*joint),
                srgb(vec3(0.86,0.66,0.25))*(1.0-0.13*ribs),guide);
      } else if (isFoot > 0.5 && finish > 7.5) {
        // Two asphalt cycle tracks on Sudirman. The OSM ribbons exist,
        // so do not stack separate bikes, road slabs or curbs on top.
        float line = 1.0 - smoothstep(0.035,0.05 + acFw,abs(min(ac,wR-ac) - 0.14));
        c = mix(c,srgb(vec3(0.79,0.79,0.72)),line * 0.70 * detW);
      } else if (isFoot > 0.5) { vec2 tq = fract(vWPos.xz*1.1); float jt = min(min(tq.x,1.0-tq.x), min(tq.y,1.0-tq.y)); c = srgb(mix(vec3(0.64,0.60,0.54), vec3(0.72,0.68,0.60), vnoise(vWPos.xz*0.4))) * mix(0.95, 0.9 + 0.1*smoothstep(0.0,0.07,jt), detW); }
      else {
        /* O(1) analytical wheel tracks & lane dividers (replaces two 8-iteration loops per road pixel!) */
        float _lanePos = (fract(clamp(ac / lw, 0.0, nL - 1e-4)) - 0.5) * lw;
        c *= 1.0 - 0.09 * mix(0.30, 1.0 - smoothstep(0.4, 0.9, abs(abs(_lanePos) - 0.75)), detW);
        float endF = mix(smoothstep(4.0, 9.0, al), 1.0, colS) * mix(smoothstep(4.0, 9.0, Lr - al), 1.0, colE);
        /* Symmetric band-limited road stripe & dash AA (zero one-sided fract() wrap cliffs on pan/zoom-out!) */
        float aaAc = max(0.08, acFw * 1.05);
        float stripeW = 0.08 + min(0.26, acFw * 0.22);
        float dashFade = 1.0 - smoothstep(0.20, 0.56, dashFw);
        float dashSym = abs(fract(al / 9.0) - 0.5);
        float dashPat = mix(0.46, 1.0 - smoothstep(max(0.0, 0.23 - dashFw * 0.75), 0.23 + dashFw * 0.75, dashSym), dashFade);
        float mk = (1.0 - smoothstep(stripeW, stripeW + aaAc, abs(ac - 0.3))) * (1.0 - muteNeg) + (1.0 - smoothstep(stripeW, stripeW + aaAc, abs(ac - (wR - 0.3)))) * (1.0 - mutePos);
        if (finish > 11.5 && finish < 13.5) {
          // Saleh Ishak mall-side green edge. Keep it on this asphalt
          // triangle; the former second surface fought the painted dashes.
          float d = finish < 12.5 ? wR-ac : ac;
          float m = finish < 12.5 ? mutePos : muteNeg;
          float gap = abs(vWPos.x+641.8);
          gap = min(gap,min(abs(vWPos.x+708.7),min(abs(vWPos.x+628.9),abs(vWPos.x+606.3))));
          float run = smoothstep(2.0,3.4,gap) * endF * (1.0-m) * detP;
          float bike = smoothstep(0.24,0.3 + aaAc,d) * (1.0-smoothstep(1.02,1.13 + aaAc,d));
          c = mix(c,srgb(vec3(0.15,0.45,0.30)),0.79*bike*run);
          float bikeDash = 1.0 - smoothstep(0.054,0.054 + aaAc,abs(d-1.19));
          mk = max(mk,bikeDash*dashPat*run);
        }
        if (finish > 10.5 && finish < 11.5) {
          // Veteran I runs north. The east/canal edge is the negative
          // normal. Paint on the existing ribbon, never a second road.
          float run = smoothstep(8.0,12.0,al) * (1.0 - smoothstep(210.0,216.0,al));
          float band = 1.0 - smoothstep(0.45,0.49 + aaAc,abs(ac - 0.91));
          float paint = run * endF * (1.0 - muteNeg) * detP;
          c = mix(c, srgb(vec3(0.16,0.45,0.33)), 0.76 * band * paint);
          mk = max(mk, (1.0 - smoothstep(0.045,0.045 + aaAc,abs(ac-1.45))) * dashPat * paint);
        }
        if (finish > 3.5 && finish < 6.5) {
          // Positive normal = left kerb. Leave hospital gates and junctions clear.
          float d = wR - ac;
          float run = finish > 5.5 ? step(33.0,al) : finish < 4.5
            ? step(10.0,al)*step(al,110.0)*step(5.1,abs(al-37.4))*step(5.1,abs(al-70.6))
            : step(38.0,al)*step(al,138.0);
          float panel = 1.0 - smoothstep(0.30,0.35 + aaAc,abs(d - 0.84));
          float paint = run * endF * (1.0 - mutePos) * detP;
          c = mix(c, srgb(vec3(0.15,0.48,0.30)), 0.83 * panel * dashPat * paint);
          mk = max(mk, (1.0 - smoothstep(0.055,0.055 + aaAc,abs(d-1.27))) * dashPat * paint);
        }
        if (nL > 1.5) {
          float _li = clamp(floor(ac / lw + 0.5), 1.0, nL - 1.0);
          float _xL = _li * lw;
          float _ln = 1.0 - smoothstep(stripeW * 0.85, stripeW * 0.85 + aaAc, abs(ac - _xL));
          float _ctr = two > 0.5 && abs(_xL - wR * 0.5) < 0.05 ? 1.0 : dashPat;
          mk = max(mk, _ln * _ctr);
        }
        float _inHarmOpen = step(-785.0, vWPos.x) * step(vWPos.x, -668.0) * step(-1822.0, vWPos.z) * step(vWPos.z, -1718.0);
        if (finish > 6.5 && finish < 10.5 && (finish < 9.5 || vWPos.z >= 1019.5)) mk = 0.0; // unlined: preserve kerb and real crossings
        mk *= endF * step(1.5, cls) * (1.0 - noMark) * (1.0 - _inHarmOpen);
        float zeb = 0.0;
        if (cls > 3.5 && isBus < 0.5 && noZeb < 0.5 && noMark < 0.5 && Lr > 40.0) {
          float alFw = max(0.12, dashFw * 9.0);
          float zzS = smoothstep(2.5 - alFw, 2.5 + alFw, al) * (1.0 - smoothstep(6.5 - alFw, 6.5 + alFw, al));
          float zzE = smoothstep(Lr - 6.5 - alFw, Lr - 6.5 + alFw, al) * (1.0 - smoothstep(Lr - 2.5 - alFw, Lr - 2.5 + alFw, al));
          float zz = (noZebS < 0.5 ? zzS : 0.0) + (noZebE < 0.5 ? zzE : 0.0);
          float zFw = acFw / 1.1;
          float zSym = abs(fract(ac / 1.1) - 0.5);
          float zPat = mix(0.50, 1.0 - smoothstep(max(0.0, 0.25 - zFw * 0.75), 0.25 + zFw * 0.75, zSym), 1.0 - smoothstep(0.18, 0.48, zFw));
          float zBounds = smoothstep(0.6 - aaAc, 0.6 + aaAc, ac) * (1.0 - smoothstep(wR - 0.6 - aaAc, wR - 0.6 + aaAc, ac));
          zeb = zz * zPat * zBounds * (1.0 - smoothstep(0.55, 1.35, acFw));
        }
        mk = max(mk, zeb * (1.0 - _inHarmOpen));
        float mkCov = clamp(0.30 / max(0.30, acFw), 0.20, 1.0) * (1.0 - smoothstep(1.35, 2.80, acFw));
        c = mix(c, srgb(vec3(0.88,0.87,0.82)), clamp(mk, 0.0, 1.0) * mkCov * 0.85);
        /* kanstin hitam-putih Jakarta: symmetric band-limited box-filter (zero wrap-cliff shimmer!) */
        if (cls > 2.5 && isBus < 0.5 && noMark < 0.5) {
          float kEnd = mix(smoothstep(2.8, 7.2, al), 1.0, colS) * mix(smoothstep(2.8, 7.2, Lr - al), 1.0, colE) * (1.0 - _inHarmOpen);
          float kEdge = max((1.0 - smoothstep(0.18, 0.28 + acFw * 0.5, ac)) * (1.0 - muteNeg), (1.0 - smoothstep(0.18, 0.28 + acFw * 0.5, wR - ac)) * (1.0 - mutePos)) * kEnd;
          float kGut = max((1.0 - smoothstep(0.24, 0.62, ac)) * (1.0 - muteNeg), (1.0 - smoothstep(0.24, 0.62, wR - ac)) * (1.0 - mutePos)) * (1.0 - kEdge) * kEnd;
          float kFw = dashFw * (9.0 / 1.3);
          float kFade = 1.0 - smoothstep(0.10, 0.36, kFw);
          float kSym = abs(fract(al / 1.3) - 0.5);
          float kBlk = mix(0.5, 1.0 - smoothstep(max(0.0, 0.25 - kFw * 0.75), 0.25 + kFw * 0.75, kSym), kFade);
          vec3 kCol = mix(srgb(vec3(0.14, 0.14, 0.15)), srgb(vec3(0.84, 0.83, 0.80)), kBlk);
          c = mix(c, kCol, kEdge * (1.0 - smoothstep(0.22, 0.65, acFw)) * 0.85);
          c *= 1.0 - 0.22 * kGut * mix(0.48, 1.0, detR);
        }
        isRoadF = 1.0;
      }
      wetMask = 1.0;`,
  3: `float swFw = fwidth(vWPos.x) + fwidth(vWPos.z), swDet = 1.0 - smoothstep(0.28, 0.92, swFw);
      vec2 tq = fract(vWPos.xz * 0.9); float jt = min(min(tq.x,1.0-tq.x), min(tq.y,1.0-tq.y)); float tid = hash12(floor(vWPos.xz * 0.9));
      vec3 c = srgb(mix(vec3(0.53,0.54,0.55), vec3(0.63,0.64,0.64), vnoise(vWPos.xz*0.3))) * mix(0.96, 0.93 + 0.1*tid, swDet) * mix(0.92, 0.84 + 0.16*smoothstep(0.0,0.06,jt), swDet);
      float acSw = vUvW.y * vRoad.x;
      bool cidengEdge = vRoad2.y > 0.5 && vUvW.y > 0.5;
      if (cidengEdge) {
        c = srgb(mix(vec3(0.52,0.30,0.25), vec3(0.65,0.39,0.33), mix(0.5,tid,swDet)))
          * mix(0.94,0.78 + 0.22*smoothstep(0.0,0.06,jt),swDet);
      }
      if ((vRoad.x > 11.0 || cidengEdge) && vRoad.z > 3.5) {
        float dOuter = min(acSw, vRoad.x - acSw);
        float guideBand = (1.0 - smoothstep(0.0, 0.18, abs(dOuter - 1.02))) * swDet;
        c = mix(c, srgb(vec3(0.84, 0.69, 0.16)), guideBand * 0.78);
      }
      float curbEdge = 1.0 - smoothstep(0.0, 0.06, min(vUvW.y, 1.0 - vUvW.y));
      c *= mix(1.0, 0.84, curbEdge * 0.65);
      c *= mix(0.98, 0.94 + 0.08 * vnoise(vWPos.xz * 6.0), swDet); bh = (smoothstep(0.0, 0.06, jt) * 0.8 + vnoise(vWPos.xz*7.0)*0.2) * swDet; bk = 0.5 * swDet; rv = 0.08*(tid-0.5)*swDet; wetMask = 0.8;`,
  4: `float ac = (vUvW.y - 0.5) * vRoad.x, al = vUvW.x;
      float rFwL = fwidth(al / 0.65), rFwC = fwidth(ac);
      float slpFade = 1.0 - smoothstep(0.14, 0.45, rFwL), railFade = 1.0 - smoothstep(0.12, 0.55, rFwC);
      vec3 c = srgb(mix(vec3(0.38,0.35,0.32), vec3(0.50,0.46,0.41), vnoise(vWPos.xz*3.0)));
      float rail = 0.0, slp = 0.0;
      float slpPat = mix(0.38, (1.0 - smoothstep(0.38 - rFwL * 0.5, 0.38 + rFwL * 0.5, fract(al/0.65))), slpFade);
      if (vRoad.z > 1.5) {
        // Gambir: a single native track per mapped way, two real railhead
        // strips. The clipped ballast shader only paints its own sleepers.
        if (vRoad.z < 2.5) slp = (1.0-smoothstep(1.1,1.23,abs(ac))) * slpPat;
        else rail = 1.0;
      } else {
        for (int k=0;k<2;k++){ float tc = k==0 ? -2.1 : 2.1; float d = abs(ac - tc);
          slp = max(slp, step(d, 1.35) * slpPat); rail = max(rail, (1.0 - smoothstep(0.06, 0.12 + rFwC * 0.5, abs(d - 0.72))) * (0.28 + 0.72 * railFade)); }
      }
      c = mix(c, srgb(vec3(0.30,0.28,0.27)), slp*0.9); c = mix(c, srgb(vRoad.z>2.5 ? vec3(0.68,0.69,0.72) : vec3(0.74,0.74,0.76)), rail); wetMask = 0.6; isRoadF = rail*0.8;`,
  5: `vec2 q = vWPos.xz - uPlazaC; float an = atan(q.y, q.x), rd = length(q);
      float plFw = fwidth(rd / 3.0), anFw = min(fwidth(an * 8.0 / 3.14159), 1.0);
      float plFade = 1.0 - smoothstep(0.14, 0.38, max(plFw, anFw));
      float rPat = smoothstep(0.5 - plFw, 0.5 + plFw, fract(rd / 3.0)) * (1.0 - smoothstep(1.0 - plFw, 1.0, fract(rd / 3.0)));
      float aPat = smoothstep(0.5 - anFw, 0.5 + anFw, fract(an * 8.0 / 3.14159)) * (1.0 - smoothstep(1.0 - anFw, 1.0, fract(an * 8.0 / 3.14159)));
      float plPat = mix(0.25, aPat * rPat, plFade);
      vec3 c = srgb(mix(vec3(0.84,0.81,0.74), vec3(0.73,0.70,0.64), plPat)); wetMask = 1.0;`,
  6: `float y = -vWPos.y; float st = fbm(vec2(dot(vWPos.xz, vec2(0.01,0.013))*8.0, y*0.25));
      float strata = smoothstep(0.42, 0.58, fract(y / 5.2 + st * 0.45));
      vec3 topRim = srgb(vec3(0.46, 0.44, 0.39));
      vec3 deepStrata = srgb(mix(vec3(0.36, 0.27, 0.20), vec3(0.54, 0.41, 0.29), strata));
      vec3 c = mix(topRim, deepStrata, smoothstep(0.9, 2.4, y));
      c *= (0.86 + 0.14 * vnoise(vWPos.xz * 0.35 + y * 0.8)) * mix(1.0, 0.72, smoothstep(14.0, 26.0, y)); wetMask = 0.0;`,
  7: `float pFwS = fwidth(vWPos.x / 6.0);
      float pStrip = mix(0.5, smoothstep(0.5 - pFwS, 0.5 + pFwS, fract(vWPos.x / 6.0)), 1.0 - smoothstep(0.15, 0.36, pFwS));
      float pClump = fbm(vWPos.xz * 0.14 + 2.3);
      vec3 c = srgb(mix(vec3(0.31,0.50,0.23), vec3(0.41,0.57,0.26), pStrip * 0.24 + pClump * 0.76)); wetMask = 0.40; isOrg = 1.0;`,
  8: `float pkFw = fwidth(vWPos.x / 2.6), pkFade = 1.0 - smoothstep(0.16, 0.52, pkFw);
      float pkAgg = vnoise(vWPos.xz * 7.5);
      vec3 c = srgb(mix(vec3(0.31,0.32,0.33), vec3(0.38,0.38,0.39), fbm(vWPos.xz*0.1))) * mix(1.0, 0.90 + 0.18 * pkAgg, pkFade);
      float tireWear = smoothstep(0.32, 0.78, fbm(vWPos.xz * 0.25 + 4.1));
      c *= mix(1.0, 0.88, tireWear * 0.45);
      float st = (1.0 - smoothstep(0.0, 0.05 + pkFw * 0.4, abs(fract(vWPos.x/2.6) - 0.5) - 0.45)) * pkFade; c = mix(c, srgb(vec3(0.85)), st*0.5*step(0.5, fract(vWPos.z/11.0)+0.3));
      bh = pkAgg * 0.4 * pkFade; bk = 0.45 * pkFade; rv = 0.08 * (pkAgg - 0.5) * pkFade; wetMask = 1.0; isRoadF = 1.0;`,
  12: `if (vWPos.x > -785.0 && vWPos.x < -668.0 && vWPos.z > -1822.0 && vWPos.z < -1718.0) discard;
      float cFw = fwidth(vUvW.x), cFade = 1.0 - smoothstep(0.14, 0.48, cFw);
      vec3 c = srgb(mix(vec3(0.62,0.61,0.58), vec3(0.72,0.71,0.68), vnoise(vWPos.xz*1.7)));
      float stp = mix(0.5, smoothstep(0.46 - cFw * 0.5, 0.54 + cFw * 0.5, fract(vUvW.x / 1.0)), cFade);
      c = mix(c, mix(srgb(vec3(0.10)), srgb(vec3(0.84)), stp), vRoad.z * (0.45 + 0.55 * cFade)); c *= mix(0.95, 0.9 + 0.1 * vnoise(vWPos.xz * 9.0), cFade); wetMask = 0.7; bh = vnoise(vWPos.xz*6.0)*cFade; bk = 0.3*cFade;`,
  9: `float tuft9 = vnoise(vWPos.xz*1.7) * 0.52 + vnoise(vWPos.xz*3.5) * 0.23 + vnoise(vWPos.xz*0.62 + 4.1) * 0.25;
      float clump9 = vnoise(vWPos.xz*0.18 + 3.0) * 0.58 + vnoise(vWPos.xz*0.44 + 1.7) * 0.42;
      vec3 c = srgb(mix(vec3(0.22,0.36,0.18), vec3(0.36,0.48,0.22), clump9)) * (0.81 + 0.32 * tuft9);
      c = mix(c, srgb(vec3(0.38,0.39,0.22)), smoothstep(0.66,0.86, vnoise(vWPos.xz*0.07+7.0)*0.65 + vnoise(vWPos.xz*0.35)*0.35)*0.34);
      float litter9 = (1.0 - smoothstep(0.45, 0.85, sampleAO2D(mapUV(vWPos)))) * smoothstep(0.30, 0.72, fbm(vWPos.xz * 0.11 + 2.0));
      c = mix(c, srgb(mix(vec3(0.30,0.31,0.19), vec3(0.42,0.37,0.25), tuft9)), litter9 * 0.5);
      bh = tuft9; bk = 0.8; wetMask = 0.32 + litter9 * 0.3; isOrg = 0.95 - litter9 * 0.3;`,
};
/* PENTING: tangga polygonOffset pure-units (factor=0 -> 0.0m slope-scaled depth inversion di semua zoom & kemiringan!):
   slab6 (+16) < base0 (+12) < park1 (+6) < area7/8/9 (+4) < water (+2) < sidewalk3/5 (-2) < kerb12/roadDisk (-4) < road2 (-6) < rail4 (-8) < zebra10/11 (-10) */
const GND_POFF = { 6: [0, 16], 0: [0, 12], 1: [0, 6], 7: [0, 4], 8: [0, 4], 9: [0, 4], 3: [0, -2], 5: [0, -2], 12: [0, -4], 2: [0, -6], 4: [0, -8], 10: [0, -10], 11: [0, -10] };
/* ================= [GROUND v2] MATERIAL TANAH BERTEKSTUR (CC0 ambientCG, assets/ground) =================
   4 lapis 512² dalam texture array: 0 rumput A, 1 rumput B, 2 rumput aus/belang, 3 tanah. ground_data = (tinggi, roughness, AO).
   RATIO DETAIL: warna akhir = warna desain × (tekstur / rata-rata teksturnya [mip 1×1]) -> palet hasil tuning tetap sama secara rata-rata,
   dari jauh (mip) otomatis IDENTIK dengan sebelumnya (nol lompatan saat zoom), dari dekat struktur material nyata.
   Anti-tiling: 2 lookup dengan offset acak per varian noise frekuensi rendah (teknik "texture repetition" IQ), turunan UV eksplisit (textureGrad).
   Sebelum aset termuat (uGndOn = 0) jalur prosedural lama berjalan apa adanya. */
const GND_TEX_GLSL = ctx.CFG?.mobileShader ? `
float wLawnWeight(float w, float h){ return w > 0.002 ? (w + h * 0.42) : 0.0; }
` : `
uniform highp sampler2DArray uGndA; uniform highp sampler2DArray uGndD; uniform float uGndOn;
float wLawnWeight(float w, float h){ return w > 0.002 ? (w + h * 0.42) : 0.0; }
void gndS(float L, vec2 uv, out vec3 A, out vec3 D){
  vec2 dx = dFdx(uv), dy = dFdy(uv);
  /* When mip footprints span multiple texels (default/overview zoom), 1-tap hardware mip filtering is visually identical at 50% bandwidth! */
  if (max(abs(dx.x) + abs(dy.x), abs(dx.y) + abs(dy.y)) > 0.04) {
    A = textureGrad(uGndA, vec3(uv, L), dx, dy).rgb;
    D = textureGrad(uGndD, vec3(uv, L), dx, dy).rgb;
    return;
  }
  float k = vnoise(uv * 0.11 + L * 7.13) * 7.0, i = floor(k), f = fract(k);
  vec2 oA = fract(sin(vec2(3.1, 7.3) * (i + L * 5.0)) * 437.585), oB = fract(sin(vec2(3.1, 7.3) * (i + 1.0 + L * 5.0)) * 437.585);
  vec3 a = textureGrad(uGndA, vec3(uv + oA, L), dx, dy).rgb, b = textureGrad(uGndA, vec3(uv + oB, L), dx, dy).rgb;
  float w = smoothstep(0.2, 0.8, f - 0.1 * dot(a - b, vec3(1.0)));
  A = mix(a, b, w);
  D = mix(textureGrad(uGndD, vec3(uv + oA, L), dx, dy).rgb, textureGrad(uGndD, vec3(uv + oB, L), dx, dy).rgb, w);
}
vec3 gndRatio(vec3 A, float L){ return clamp(A / max(textureLod(uGndA, vec3(0.5, 0.5, L), 9.0).rgb, vec3(1e-3)), vec3(0.35), vec3(2.4)); }
`;
const GROUND_TEX = ctx.CFG?.mobileShader ? {} : {
  /* rumput taman: 2 varietas berpetak ±50 m + petak aus/injakan memakai selektif branch- & distance-gated gndS (cuts 12 textureGrad -> 0 at overview, 2-4 close-up!) */
  1: `float _gtFade1 = 1.0 - smoothstep(0.55, 1.35, max(fwidth(vWPos.x), fwidth(vWPos.z)));
      if (uGndOn > 0.001 && _gtFade1 > 0.01) { vec3 _c0 = c; float _bh0 = bh, _rv0 = rv; vec2 _tu = vWPos.xz / 2.4;
        float _gv = smoothstep(0.30, 0.70, vnoise(vWPos.xz * 0.021 + 11.0));
        float _wn = clamp(smoothstep(0.60, 0.82, vnoise(vWPos.xz * 0.045 + 4.0)) * 0.5 + soil * 0.35, 0.0, 0.8);
        vec3 _gR = vec3(1.0), _d = vec3(0.5, 0.55, 1.0);
        if (_gv < 0.04) { vec3 _a0, _d0; gndS(0.0, _tu, _a0, _d0); _gR = gndRatio(_a0, 0.0); _d = _d0; }
        else if (_gv > 0.96) { vec3 _a1, _d1; gndS(1.0, _tu * 0.93 + 0.41, _a1, _d1); _gR = gndRatio(_a1, 1.0); _d = _d1; }
        else { vec3 _a0, _d0, _a1, _d1; gndS(0.0, _tu, _a0, _d0); gndS(1.0, _tu * 0.93 + 0.41, _a1, _d1); _gR = mix(gndRatio(_a0, 0.0), gndRatio(_a1, 1.0), _gv); _d = mix(_d0, _d1, _gv); }
        c *= _gR;
        if (_wn > 0.02) { vec3 _a2, _d2; gndS(2.0, _tu * 0.8 + 0.17, _a2, _d2); c = mix(c, _a2 * 0.92, _wn); _d = mix(_d, _d2, _wn); }
        c *= mix(1.0, _d.b, 0.28);
        bh = mix(bh, _d.r * 1.4, 0.75); rv += (_d.g - 0.55) * 0.16;
        float _gtK1 = uGndOn * _gtFade1;
        c = mix(c, _c0, max(uCel, 1.0 - _gtK1)); bh = mix(_bh0, bh, _gtK1); rv = mix(_rv0, rv, _gtK1); }`,
  /* lapangan olahraga: pola pangkas & garis tetap, struktur rumput B */
  7: `if (uGndOn > 0.001) { vec3 _c0 = c, _a, _d; gndS(1.0, vWPos.xz / 2.0, _a, _d);
        c *= mix(vec3(1.0), gndRatio(_a, 1.0), 0.85); c *= mix(1.0, _d.b, 0.28); bh = mix(bh, _d.r, uGndOn); bk = mix(bk, 0.6, uGndOn); c = mix(c, _c0, max(uCel, 1.0 - uGndOn)); }`,
  /* lantai hutan/semak: serasah & rumput belang + bercak tanah, teduh tajuk */
  9: `if (uGndOn > 0.001) { vec3 _c0 = c, _a0, _d0, _a2, _d2; gndS(0.0, vWPos.xz / 2.4, _a0, _d0); gndS(2.0, vWPos.xz / 2.2, _a2, _d2);
        vec3 _d = mix(_d0, _d2, litter9);
        c = mix(c * gndRatio(_a0, 0.0), _a2 * vec3(0.78, 0.82, 0.72), litter9 * 0.55); c *= mix(1.0, _d.b, 0.28); bh = mix(bh, _d.r * 1.3, uGndOn); bk = mix(bk, 0.85, uGndOn); c = mix(c, _c0, max(uCel, 1.0 - uGndOn)); }`,
  /* lahan dasar (landuse): selective distance- & weight-gated CC0 ambientCG splatting extended to diorama camera zoom (zero soil-tint on concrete!) */
  0: `float _gtFade0 = 1.0 - smoothstep(0.55, 1.35, _fwP0);
      if (uGndOn > 0.001 && _gtFade0 > 0.01) {
        vec3 _c0 = c; float _bh0 = bh, _rv0 = rv;
        vec3 _gRat = vec3(1.0), _sRat = vec3(1.0);
        float _gBh = bh, _gRv = 0.0, _sBh = bh, _sRv = 0.0;
        if (wGrass > 0.10) {
          vec2 _tu0 = vWPos.xz / 2.4;
          float _gv0 = smoothstep(0.30, 0.70, vnoise(vWPos.xz * 0.021 + 11.0));
          vec3 _dg = vec3(0.5, 0.55, 1.0);
          if (_gv0 < 0.06) { vec3 _a0, _d0; gndS(0.0, _tu0, _a0, _d0); _gRat = gndRatio(_a0, 0.0); _dg = _d0; }
          else if (_gv0 > 0.94) { vec3 _a1, _d1; gndS(1.0, _tu0 * 0.93 + 0.41, _a1, _d1); _gRat = gndRatio(_a1, 1.0); _dg = _d1; }
          else { vec3 _a0, _d0, _a1, _d1; gndS(0.0, _tu0, _a0, _d0); gndS(1.0, _tu0 * 0.93 + 0.41, _a1, _d1); _gRat = mix(gndRatio(_a0, 0.0), gndRatio(_a1, 1.0), _gv0); _dg = mix(_d0, _d1, _gv0); }
          _gRat *= mix(1.0, _dg.b, 0.30);
          _gBh = _dg.r * 1.40; _gRv = (_dg.g - 0.55) * 0.18;
        }
        if (wSoil + wGravel > 0.14) {
          float _sw = wGravel / max(wSoil + wGravel, 1e-4);
          vec3 _aS, _dS;
          float _sL = _sw > 0.5 ? 3.0 : 2.0;
          gndS(_sL, vWPos.xz / (_sw > 0.5 ? 2.7 : 2.3), _aS, _dS);
          vec3 _rawS = gndRatio(_aS, _sL);
          float _lumS = dot(_rawS, vec3(0.2126, 0.7152, 0.0722));
          _sRat = mix(_rawS, vec3(_lumS), _sw * 0.85) * mix(1.0, _dS.b, 0.28);
          _sBh = _dS.r * 1.30; _sRv = (_dS.g - 0.55) * 0.16;
        }
        float _orgW = clamp(wGrass + wSoil + wGravel, 0.0, 1.0);
        vec3 _orgRat = mix(_sRat, _gRat, wGrass / max(_orgW, 1e-4));
        float _orgBh = mix(_sBh, _gBh, wGrass / max(_orgW, 1e-4));
        float _orgRv = mix(_sRv, _gRv, wGrass / max(_orgW, 1e-4));
        float _gtK = uGndOn * _gtFade0;
        c *= mix(vec3(1.0), _orgRat, _orgW);
        bh = mix(bh, _orgBh, _orgW * 0.75);
        rv += _orgRv * _orgW;
        c = mix(c, _c0, max(uCel, 1.0 - _gtK)); bh = mix(_bh0, bh, _gtK); rv = mix(_rv0, rv, _gtK);
      }`,
};
/* Split heavy textured ground shaders (0, 1, 2, 3, 9) so Metal/ANGLE compiles fast, while unifying 8 tiny procedural kinds into 1 lightweight gndLite program! */
const _GND_DEDICATED = new Set([0, 1, 2, 3, 9]);
const _GND_LITE_KINDS = [4, 5, 6, 7, 8, 10, 11, 12];
const _GND_LITE_BRANCHES = _GND_LITE_KINDS.map((k, idx) => {
  const frag = (GROUND_FRAG[k] || '').replace(/\bvec3\s+c\s*=/, 'c =');
  const cond = idx === 0 ? `if (uGndKind < ${k + 0.5})` : (idx === _GND_LITE_KINDS.length - 1 ? 'else' : `else if (uGndKind < ${k + 0.5})`);
  return `${cond} {\n${frag}\n}`;
}).join('\n');
function groundMat(kind, extra = {}) {
  const po = GND_POFF[kind];
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86, metalness: 0, ...(po ? { polygonOffset: true, polygonOffsetFactor: po[0], polygonOffsetUnits: po[1] } : {}), ...extra });
  const isDedicated = _GND_DEDICATED.has(kind);
  const pKey = isDedicated ? ('gnd' + kind) : 'gndLite';
  m.userData.uni = { uPlazaC: { value: new THREE.Vector2() }, uGndKind: { value: kind } };
  return patch(m, pKey, sh => {
    hoverable(sh);
    if (isDedicated && (GROUND_TEX[kind] || kind === 0)) sh.fragmentShader = rep(sh.fragmentShader, 'varying vec3 vWPos;\n', 'varying vec3 vWPos;\n' + GND_TEX_GLSL);
    sh.vertexShader = rep(sh.vertexShader, '#include <common>', `#include <common>
      attribute vec2 aUvW; attribute vec3 aRoad; attribute vec2 aRoad2; varying vec2 vUvW; varying vec3 vRoad; varying vec2 vRoad2;`);
    sh.vertexShader = rep(sh.vertexShader, '#include <begin_vertex>', `#include <begin_vertex>
      vUvW = aUvW; vRoad = aRoad; vRoad2 = aRoad2;`);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <common>', `#include <common>
      uniform vec2 uPlazaC; uniform float uGndKind; varying vec2 vUvW; varying vec3 vRoad; varying vec2 vRoad2;`);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <color_fragment>', `#include <color_fragment>
      float wetMask = 0.0; float isRoadF = 0.0; float isOrg = 0.0; float bh = 0.0, bk = 0.0, rv = 0.0; float lampK = 1.0;
      ${isDedicated ? `${GROUND_FRAG[kind]}\n${GROUND_TEX[kind] || ''}` : `vec3 c = vec3(0.5);\n${_GND_LITE_BRANCHES}`}
      vec2 muv = mapUV(vWPos);
      float gao = sampleAO2D(muv);
      /* [TIME-OF-DAY GENANGAN / URBAN PUDDLES] Siklus kelembapan & genangan realistis Jakarta sepanjang hari (scrub-safe via uHour):
         - Subuh/Pagi (04:00-08:30): embun pagi & sisa genangan semalam memantulkan fajar
         - Siang (09:30-15:00): aspal kering hangat, hanya tepi got teduh sedikit lembap
         - Sore / Golden Hour (15:30-18:45): genangan tropis pasca-gerimis sore memantulkan langit emas-jingga
         - Malam (18:30-04:30): genangan aspal lembap memantulkan lampu PJU & pendaran neon kota */
      float _todMorning = smoothstep(3.4, 5.4, uHour) * (1.0 - smoothstep(6.9, 9.4, uHour)) * 0.72;
      float _todSore    = smoothstep(15.2, 16.7, uHour) * (1.0 - smoothstep(18.5, 20.4, uHour)) * 0.86;
      float _todNight   = clamp(smoothstep(17.8, 20.0, uHour) + (1.0 - smoothstep(3.6, 5.8, uHour)), 0.0, 1.0) * 0.62;
      float _todBase    = max(max(_todMorning, _todSore), _todNight);
      float _todShade   = (_todBase > 0.01 || uRainOn >= 0.005 || uWet >= 0.005) ? (1.0 - gao) * 0.16 : 0.0;
      float _todAmt     = clamp(_todBase + _todShade, 0.0, 0.92);
      float puddle = 0.0, _pRim = 0.0, _pCore = 0.0, localRain = 0.0, _rainWet = 0.0;
      if (_todAmt > 0.02 || uRainOn >= 0.005 || uWet >= 0.005 || uOvercast >= 0.50) {
        float _pNoiseA    = vnoise(vWPos.xz * 0.044 + vec2(3.1, 1.7)) * 0.65 + vnoise(vWPos.xz * 0.091 + vec2(3.1, 1.7)) * 0.35;
        float _pNoiseB    = vnoise(vWPos.xz * 0.19 - vec2(2.4, 5.1));
        float _pBasin     = _pNoiseA * 0.78 + _pNoiseB * 0.22 + isRoadF * 0.10 + (1.0 - gao) * 0.08;
        puddle            = smoothstep(0.54, 0.65, _pBasin);
        _pRim             = smoothstep(0.47, 0.59, _pBasin) * _todAmt * wetMask * (1.0 - uCel);
        _pCore            = smoothstep(0.58, 0.66, _pBasin) * _todAmt * wetMask * (1.0 - uCel);
        localRain         = rainAt(vWPos.xz);
        _rainWet          = wetAt(vWPos.xz) * wetMask;
      }
      float _openAirG = smoothstep(-1.4, -0.4, vWPos.y);
      float wet         = clamp(max(_rainWet, _pRim * 0.56 + _pCore * 0.88), 0.0, 1.0) * _openAirG;
      /* Rumput/hutan & kolong underpass tidak membentuk cermin genangan hujan! */
      float _puddleSheet = clamp(max(_pCore, _rainWet * puddle * mix(0.88, 0.56, 1.0 - isRoadF)), 0.0, 1.0) * (1.0 - isOrg * 0.88) * (1.0 - uCel) * _openAirG;
      c *= mix(1.0, mix(0.52, 0.70, isOrg), clamp(wet * 0.88 + _puddleSheet * 0.20, 0.0, 0.94));
      ${CEL_GROUND_SURFACE_GLSL}
      #ifdef JAKSIM_CRATER_CUT
        if (craterEdge < 1.63) {
          float dust = vnoise(vWPos.xz * 0.72);
          float halo = 1.0 - smoothstep(1.06, 1.40 + 0.21*dust, craterEdge);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.062,0.033,0.019) * (0.55+dust), halo*0.80);
          if (isRoadF > 0.0 || uGndKind == 3.0 || uGndKind == 5.0) {
            float split = atan(craterDelta.y, craterDelta.x) * 18.0 + 1.7*dust;
            float fault = abs(sin(split)) * length(craterDelta);
            float crack = 1.0 - smoothstep(0.035, 0.10 + fwidth(fault), fault);
            diffuseColor.rgb *= 1.0 - 0.94 * halo * crack;
          }
        }
      #endif`);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      /* Kontras taktil fisik per permukaan: aspal kering kasar (0.78), aspal basah (0.24..0.32), genangan beriak saat hujan aktif (0.13..0.20) & tenang pasca-hujan (0.075..0.11), rumput basah tetap matte lembap (0.56..0.68)! */
      float _wetTargetR = mix(mix(0.32, 0.22, isRoadF), 0.62, isOrg);
      roughnessFactor = mix(roughnessFactor, mix(_wetTargetR, mix(0.22, 0.54, isOrg), puddle), wet);
      roughnessFactor = mix(roughnessFactor, 0.78, isRoadF * (1.0 - wet)) + rv * (1.0 - wet);
      float _pudR = mix(0.085, 0.185, clamp(localRain * 0.95, 0.0, 1.0));
      roughnessFactor = mix(roughnessFactor, max(_pudR, isOrg * 0.48), _puddleSheet);`);
    /* Genangan & refleksi basah konservatif energi: bebas silau putih/perak saat hujan aktif, kilau hangat HANYA pasca-hujan cerah & riak PJU/lampu malam! */
    sh.fragmentShader = rep(sh.fragmentShader, '#include <aomap_fragment>', `#include <aomap_fragment>
      vec4 _wlG = (uRainOn >= 0.005 || uWet >= 0.005 || uOvercast >= 0.02) ? sampleWeatherLUT(vWPos.xz) : vec4(0.0);
      float _ovG = max(uOvercast, max(_wlG.a, uOvercast * 0.90));
      float _sunVisG = clamp(_sunTrans * (1.0 - clamp(localRain * 1.10, 0.0, 0.95)), 0.0, 1.0);
      float _skyOccG = mix(1.0, 0.36, clamp(_ovG, 0.0, 1.0));
      float _postRainSun = wet * _sunVisG * (1.0 - uNight);
      reflectedLight.directSpecular *= mix(1.0, mix(0.45, 1.32, _postRainSun), wet) * mix(1.0, 0.68, uNight);
      reflectedLight.indirectSpecular *= mix(1.0, mix(0.92, 1.30, _postRainSun), wet * puddle) * mix(1.0, 0.94, uNight * wet);
      bool _needPudSpec = _puddleSheet > 0.01 || ((_postRainSun > 0.02 || (_puddleSheet > 0.02 && uNight < 0.85)) && _sunVisG > 0.06);
      if (_needPudSpec) {
        vec3 _Np = normalize(normal);
        vec3 _Vp = normalize(vViewPosition);
        float _ndVp = clamp(dot(_Np, _Vp), 0.0, 1.0);
        float _1v = 1.0 - _ndVp, _1v2 = _1v * _1v;
        float _pFres = clamp(0.025 + 0.975 * (_1v2 * _1v2 * sqrt(_1v)), 0.025, 0.90);
        if (_puddleSheet > 0.01) {
          #ifdef USE_FOG
            float _pClSh = cloudShade(vWPos);
          #else
            float _pClSh = 0.0;
          #endif
          float _lowSunP = (1.0 - smoothstep(0.14, 0.55, uSunDir.y)) * smoothstep(0.01, 0.08, uSunDir.y) * (1.0 - uMoonK) * _sunVisG;
          vec3 _pSky = mix(uSkyZenCol, uSkyHorCol, 0.45 + 0.40 * _pFres);
          _pSky = mix(_pSky, mix(uSkyHorCol, uSunCol * 0.95, 0.48), _lowSunP * 0.65);
          _pSky *= mix(1.0, 0.24, uNight) * _skyOccG * (1.0 - max(_pClSh * 0.55, _ovG * 0.48));
          float _pOpen = mix(0.32, 1.0, gao);
          reflectedLight.directDiffuse *= 1.0 - _puddleSheet * _pFres * 0.48;
          reflectedLight.indirectSpecular += _pSky * _pFres * _puddleSheet * _pOpen * (0.30 + 0.24 * isRoadF) * (1.0 - localRain * 0.16);
        }
        if ((_postRainSun > 0.02 || (_puddleSheet > 0.02 && uNight < 0.85)) && _sunVisG > 0.06) {
          float _svG = clamp(dot(dFdx(_Np), dFdx(_Np)) + dot(dFdy(_Np), dFdy(_Np)), 0.0, 0.5);
          vec3 _Lp = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
          vec3 _Hp = normalize(_Vp + _Lp);
          float _effG = mix(42.0, 108.0, _puddleSheet) / (1.0 + 48.0 * _svG * 2.2), _gainG = (_effG + 2.0) / (mix(44.0, 110.0, _puddleSheet));
          float _shGlint = pow(max(dot(_Np, _Hp), 0.0), _effG) * _gainG * (0.42 + 0.68 * max(puddle, _puddleSheet));
          float _shSunV = _stylSh * _sunVisG;
          float _glintAmt = max(_postRainSun * isRoadF, _puddleSheet * _sunVisG * (1.0 - uNight));
          reflectedLight.directSpecular += uSunCol * (_shGlint * 0.92 + _pFres * 0.18 * _puddleSheet) * _glintAmt * _shSunV;
        }
      }
      float _duskLampW = max(max(uNight, uStormDark * 0.88), _ovG * smoothstep(15.8, 17.8, uHour) * 0.42);
      if ((wet + _puddleSheet) * _duskLampW > 0.01) {
        /* Physically-aligned camera-axis wet-road PJU specular streaks (zero fake cyberpunk neon grid; 3-tap fast path on MOBILE_SHADER!) */
        vec2 cb = normalize(uCamBack.xz + vec2(1e-5)); float rs = 0.0;
        #ifdef MOBILE_SHADER
          for (int i = 0; i < 3; i++) { float d = 3.5 + float(i) * 4.5; float l = textureLod(uLampTex, mapUV(vWPos - vec3(cb.x, 0.0, cb.y) * d), 0.0).r; rs += l * l * (1.0 - float(i) / 3.2); }
          rs *= 1.6;
        #else
          for (int i = 0; i < 6; i++) { float d = 2.6 + float(i) * 2.6; float l = textureLod(uLampTex, mapUV(vWPos - vec3(cb.x, 0.0, cb.y) * d), 0.0).r; rs += l * l * (1.0 - float(i) / 6.0); }
        #endif
        float _gTierR = vRoad.x >= 10.5 ? 0.0 : 0.5;
        vec3 _streakCol = _gTierR < 0.25 ? vec3(0.90, 0.94, 1.00) : vec3(1.00, 0.76, 0.44);
        float _nwK = max(wet * mix(0.28, 0.92, puddle), _puddleSheet * 1.05) * (1.0 - isOrg * 0.80);
        reflectedLight.indirectSpecular += _streakCol * rs * 0.48 * _nwK * _duskLampW;
      }`);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      float bfade = 1.0 - smoothstep(0.03, 0.22, max(fwidth(vWPos.x), fwidth(vWPos.z)));
      if (bk > 0.001 && bfade > 0.01) {
        vec2 dBh = clamp(vec2(dFdx(bh), dFdy(bh)), vec2(-0.35), vec2(0.35));
        normal = bumpN(-vViewPosition, normal, dBh * bk * bfade * (1.0 - max(wet * 0.55, _puddleSheet * 0.90) * (1.0 - isOrg * 0.75)) * (1.0 - uCel * 0.90), faceDirection);
      }
      if ((_puddleSheet > 0.02 || (localRain > 0.06 && wet > 0.15)) && isOrg < 0.5 && bfade > 0.02) {
        float _pRip = (sin(vWPos.x * 1.8 + uTime * 1.6) * cos(vWPos.z * 1.7 - uTime * 1.3)) * 0.014 * _puddleSheet;
        float _drpX = 0.0, _drpZ = 0.0;
        if (localRain > 0.05) {
          vec2 _g1 = fract(vWPos.xz * 0.55) - 0.5, _g2 = fract(vWPos.xz * 0.83 + vec2(0.37, 0.61)) - 0.5;
          float _d1 = length(_g1), _d2 = length(_g2);
          float _r1 = sin(_d1 * 40.0 - uTime * 14.0) * (1.0 - smoothstep(0.05, 0.46, _d1));
          float _r2 = sin(_d2 * 36.0 - uTime * 11.5 + 2.3) * (1.0 - smoothstep(0.05, 0.46, _d2));
          float _rAmp = clamp(localRain, 0.0, 1.1) * max(_puddleSheet, wet * 0.45) * 0.055;
          _drpX = (_r1 * _g1.x / max(_d1, 0.04) + _r2 * _g2.x / max(_d2, 0.04)) * _rAmp;
          _drpZ = (_r1 * _g1.y / max(_d1, 0.04) + _r2 * _g2.y / max(_d2, 0.04)) * _rAmp;
        }
        normal = normalize(normal + (viewMatrix * vec4((_pRip + _drpX) * bfade, 0.0, (-_pRip * 0.8 + _drpZ) * bfade, 0.0)).xyz);
      }`);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      // [MALAM & BADAI STAGED PJU] Genangan cahaya PJU terkalibrasi (tidak meledakkan trotoar putih ke bloom oranye!)
      if (uNight > 0.005 || uStormDark > 0.08 || uHour > 17.4 || uHour < 6.5 || uOvercast > 0.55) {
        float _gTier = vRoad.x >= 10.5 ? 0.0 : (vRoad.x >= 5.5 || isRoadF > 0.5 ? 0.5 : 1.0);
        vec2 _pjuG = pjuCircuitState(vWPos.xz, uHour, _gTier);
        if (_pjuG.x > 0.005) {
          float lamp = texture2D(uLampTex, muv).r, lampW = texture2D(uLampTex, muv, 4.0).r;
          vec3 _cTol  = vec3(0.95, 0.94, 0.90);
          vec3 _cArt  = mix(vec3(1.0, 0.34, 0.08), vec3(1.0, 0.74, 0.40), _pjuG.y);
          vec3 _cKamp = vec3(1.0, 0.74, 0.40);
          vec3 lcol = _gTier < 0.25 ? _cTol : (_gTier < 0.75 ? _cArt : _cKamp);
          float poolCore = smoothstep(0.14, 0.85, lamp) * lamp;
          float lampUse = mix(poolCore * 1.55 + lampW * 0.52, floor(clamp(lamp * 1.25, 0.0, 1.0) * 3.0) / 3.0 * 1.35 + step(0.22, lampW) * 0.42, uCel);
          totalEmissiveRadiance += lcol * _pjuG.x * (diffuseColor.rgb * lampK * lampUse * (1.0 + wet * 0.32) + poolCore * (0.05 + wet * 0.14) * isRoadF);
        }
      }`);
  });
}
const fillAttr = (g, name, size, val) => { const n = g.attributes.position.count, a = new Float32Array(n * size); for (let i = 0; i < n; i++) a.set(val, i * size); g.setAttribute(name, new THREE.BufferAttribute(a, size)); };
const groundAttrs = (g, id = -1, wType = 0, wExtra = 0) => { fillAttr(g, 'aUvW', 2, [0, 0]); fillAttr(g, 'aRoad', 3, [1, 1, wType]); fillAttr(g, 'aRoad2', 2, [0, wExtra]); return g; };
function flatPoly(rings, y, id, wType = 0, wExtra = 0) {
  const sh = new THREE.Shape(rings[0].map(p => new THREE.Vector2(p[0], -p[1])));
  rings.slice(1).forEach(h => sh.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(p[0], -p[1])))));
  const g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI / 2); g.translate(0, y, 0); g.deleteAttribute('uv'); return groundAttrs(g, id, wType, wExtra);
}
/* sel per chunk 840m: 96 (8.75m, lereng curam dihaluskan lagi 3x) untuk kanal/waduk, 64 (13m) untuk taman berkontur, 16 untuk blok datar */
const pickChunkSub = (x0, x1, z0, z1) => {
  const mLite = !!ctx.CFG?.mobileLite;
  if (terrain.mode === 'flat') return mLite ? 8 : 16;
  const pad = 16;
  const px0 = x0 - pad, px1 = x1 + pad, pz0 = z0 - pad, pz1 = z1 + pad;
  let hasCarve = !!terrain.hasRiverInBox?.(px0, pz0, px1, pz1);
  let hasRelief = false;
  if (!hasCarve) {
    const S = 14;
    for (let j = 0; j <= S; j++) {
      const wz = pz0 + (pz1 - pz0) * (j / S);
      for (let i = 0; i <= S; i++) {
        const wx = px0 + (px1 - px0) * (i / S);
        const cv = terrain.getHydroCarve(wx, wz);
        if (cv < -0.05) { hasCarve = true; break; }
        if (!hasRelief && Math.abs(terrainH(wx, wz)) > 0.04) hasRelief = true;
      }
      if (hasCarve) break;
    }
  }
  return mLite
    ? (hasCarve ? 64 : (hasRelief ? 20 : 10))
    : (hasCarve ? 96 : (hasRelief ? 64 : 16));
};
let _lattice = null;
const groundLattice = () => _lattice ||= createGroundLattice({ slab: [SX0, SZ0, SX1, SZ1], chunk: GND_CH, height: terrainH, pickSub: pickChunkSub });
function subdividedFlatPoly(rings, yOff, id, wType = 0, wExtra = 0) {
  const sh = new THREE.Shape(rings[0].map(p => new THREE.Vector2(p[0], -p[1])));
  rings.slice(1).forEach(h => sh.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(p[0], -p[1])))));
  const src = new THREE.ShapeGeometry(sh), sp = src.attributes.position.array, order = src.index ? src.index.array : Uint32Array.from({ length: sp.length / 3 }, (_, i) => i), flat = [];
  for (const k of order) flat.push([sp[k * 3], -sp[k * 3 + 1]]);
  src.dispose();
  const pos = [], nor = [], idx = [];
  for (const piece of groundLattice().drape(flat)) {
    const base = pos.length / 3;
    for (const [vx, vy, vz] of piece) {
      const cv = terrain.mode === 'flat' ? 0 : terrain.getHydroCarve(vx, vz);
      pos.push(vx, vy + (yOff + 0.06) * (1 - Math.max(0, Math.min(1, (-cv - 0.15) / 0.40))) - 0.06, vz);
      if (cv === 0 && Math.abs(vy) < 1e-3) nor.push(0, 1, 0); else nor.push(...terrain.getNormal(vx, vz));
    }
    for (let k = 2; k < piece.length; k++) idx.push(base, base + k - 1, base + k);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setIndex(idx);
  return groundAttrs(out, id, wType, wExtra);
}
// pita jalan: y bisa naik (jembatan) dengan ramp mulus, lebar kontinu wfn(s), normal miter nOvr, & clamp asimetris asym=[hwPos, hwNeg]!
function ribbon(pl, w, y, road, road2, id, yfn, wfn, nOvr, asym = null) {
  const N = nOvr || pl.normals(), pts = pl.p, cs = pl.c, np = pts.length, nv = np * 2, nSeg = Math.max(0, np - 1);
  const P = new Float32Array(nv * 3), UV = new Float32Array(nv * 2), RD = new Float32Array(nv * 3), R2 = new Float32Array(nv * 2);
  const idx = nv > 65535 ? new Uint32Array(nSeg * 6) : new Uint16Array(nSeg * 6);
  const r1 = road[1], r2 = road[2], r20 = road2[0], r21 = road2[1];
  const hwPosArr = asym ? asym[0] : null, hwNegArr = asym ? asym[1] : null;
  for (let i = 0; i < np; i++) {
    const p = pts[i], n = N[i], ci = cs[i], wiBase = wfn ? wfn(ci) : w, hw = wiBase * 0.5, yy = yfn ? yfn(ci) : y;
    const hwP = hwPosArr ? hwPosArr[i] : hw;
    const hwN = hwNegArr ? hwNegArr[i] : hw;
    const wi = hwP + hwN;
    const p6 = i * 6, u4 = i * 4;
    P[p6] = p[0] + n[0] * hwP; P[p6 + 1] = yy; P[p6 + 2] = p[1] + n[1] * hwP;
    P[p6 + 3] = p[0] - n[0] * hwN; P[p6 + 4] = yy; P[p6 + 5] = p[1] - n[1] * hwN;
    UV[u4] = ci; UV[u4 + 1] = 1; UV[u4 + 2] = ci; UV[u4 + 3] = 0;
    RD[p6] = wi; RD[p6 + 1] = r1; RD[p6 + 2] = r2;
    RD[p6 + 3] = wi; RD[p6 + 4] = r1; RD[p6 + 5] = r2;
    R2[u4] = r20; R2[u4 + 1] = r21; R2[u4 + 2] = r20; R2[u4 + 3] = r21;
    if (i) {
      const a = (i - 1) * 2, io = (i - 1) * 6;
      idx[io] = a; idx[io + 1] = a + 2; idx[io + 2] = a + 1;
      idx[io + 3] = a + 1; idx[io + 4] = a + 2; idx[io + 5] = a + 3;
    }
  }
  if (idx.length) {
    const i0 = idx[0] * 3, i1 = idx[1] * 3, i2 = idx[2] * 3;
    const ux = P[i1] - P[i0], uz = P[i1 + 2] - P[i0 + 2], vx = P[i2] - P[i0], vz = P[i2 + 2] - P[i0 + 2];
    if (uz * vx - ux * vz < 0) {
      for (let i = 0; i < idx.length; i += 3) { const tmp = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = tmp; }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('aUvW', new THREE.BufferAttribute(UV, 2));
  g.setAttribute('aRoad', new THREE.BufferAttribute(RD, 3));
  g.setAttribute('aRoad2', new THREE.BufferAttribute(R2, 2));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  const nn = new Float32Array(P.length); for (let i = 1; i < nn.length; i += 3) nn[i] = 1;
  g.setAttribute('normal', new THREE.BufferAttribute(nn, 3));
  return g;
}
/* pengelompokan per chunk spasial: CH=420m untuk bangunan streaming, GND_CH=840m untuk permukaan tanah/air (4x lebih sedikit draw calls!) */
const CH = 420, chunkKey = (x, z) => Math.floor((x - SX0) / CH) + ',' + Math.floor((z - SZ0) / CH);
const GND_CH = 840, gndChunkKey = (x, z) => Math.floor((x - SX0) / GND_CH) + ',' + Math.floor((z - SZ0) / GND_CH);
const GND_LITE_CH = 1680, gndLiteChunkKey = (x, z) => Math.floor((x - SX0) / GND_LITE_CH) + ',' + Math.floor((z - SZ0) / GND_LITE_CH);
/* Hardware Early-Z front-to-back opaque ordering: buildings(0) -> roads/rails/zebra(1) -> parks/areas/water(2) -> base terrain gnd0(3)! */
const _gndRenderOrder = (mat) => {
  const gk = mat?.userData?.uni?.uGndKind?.value;
  if (gk === 0 || gk === 6) return 3;
  if (gk === 2 || gk === 4 || gk === 10 || gk === 11 || gk === 12) return 1;
  if (gk !== undefined || mat?.userData?.patchKey?.startsWith('water') || mat?.customProgramCacheKey?.()?.startsWith('water')) return 2;
  return 0;
};
class Buckets { constructor() { this.m = new Map(); } add(k, g) { if (!this.m.has(k)) this.m.set(k, []); this.m.get(k).push(g); }
  flush(mat, opts = {}) { const out = []; const isBld = !!mat?.customProgramCacheKey?.()?.includes('bld'); const rOrd = opts.renderOrder ?? _gndRenderOrder(mat); for (const [k, gs] of this.m) { const g = mergeGeometries(gs); if (!g) continue; ctx.sanitizeGeometry(g); quantizeMobileGeometry(g, { dropMeta: !isBld }); g.computeBoundingSphere(); attachCpuDropOnUpload(g, false); const m = new THREE.Mesh(g, mat);
    m.receiveShadow = opts.receive !== false; m.castShadow = !!opts.cast; if (rOrd) m.renderOrder = rOrd; m.matrixAutoUpdate = false; m.updateMatrix(); scene.add(m); out.push(m); for (let i = 0; i < gs.length; i++) gs[i].dispose(); gs.length = 0; } this.m.clear(); return out; } }

/* ================================================================
   MEMBANGUN DUNIA DARI DATA
   ================================================================ */
const PICK = [], REFL_HIDE = [], WATER_MESHES = [];
loaderSet('Menyusun slab…', 0.12); await tick0();
const slabDepth = 26;
{
  /* Slab geologis tanpa tutup atas (y=-1.2) agar ruang bawah tanah (Underpass Tomang y=-4.2 m) 100% terbuka bebas tanpa langit-langit palsu! */
  const rawBox = new THREE.BoxGeometry(SW, slabDepth, SD).toNonIndexed();
  rawBox.deleteAttribute('uv');
  const bp = rawBox.attributes.position.array, bn = rawBox.attributes.normal.array, fP = [], fN = [];
  for (let i = 0; i < bp.length; i += 9) {
    if (bn[i + 1] > 0.5 && bn[i + 4] > 0.5 && bn[i + 7] > 0.5) continue; // buang 2 segitiga tutup atas
    for (let k = 0; k < 9; k++) { fP.push(bp[i + k]); fN.push(bn[i + k]); }
  }
  const openBoxG = new THREE.BufferGeometry();
  openBoxG.setAttribute('position', new THREE.Float32BufferAttribute(fP, 3));
  openBoxG.setAttribute('normal', new THREE.Float32BufferAttribute(fN, 3));
  const box = new THREE.Mesh(groundAttrs(openBoxG), groundMat(6));
  box.position.set((SX0 + SX1) / 2, -slabDepth / 2 - 1.2, (SZ0 + SZ1) / 2); box.receiveShadow = true; box.renderOrder = 3; box.userData.noCold = true; box.matrixAutoUpdate = false; box.updateMatrix(); scene.add(box);
  REFL_HIDE.push(box);
  /* Potongan lubang fisik nyata di bidang tanah y=0 tepat di mulut timur & barat Underpass Tomang (aman di main pass, GTAO, depthCopy, shadow & TAA!) */
  const mkTrenchHole = (cx, cz, ux, uz, hl, hw) => {
    const px = -uz, pz = ux;
    const pts = [
      [cx - ux * hl - px * hw, cz - uz * hl - pz * hw],
      [cx + ux * hl - px * hw, cz + uz * hl - pz * hw],
      [cx + ux * hl + px * hw, cz + uz * hl + pz * hw],
      [cx - ux * hl + px * hw, cz - uz * hl + pz * hw],
    ];
    const v2 = pts.map(p => new THREE.Vector2(p[0], -p[1]));
    if (!THREE.ShapeUtils.isClockWise(v2)) pts.reverse();
    return pts;
  };
  const slabOuter = [[SX0, SZ0], [SX0, SZ1], [SX1, SZ1], [SX1, SZ0]];
  const upHoleEast = mkTrenchHole(-3394.5, -498.6, -0.8935, 0.4492, 46.2, 3.12);
  const upHoleWest = mkTrenchHole(-3568.4, -404.8, -0.8470, 0.5315, 29.8, 2.92);
  /* Potongan lubang fisik nyata di mulut barat (depan Discovery SCBD / Equity) & timur (depan Capital Res / Electronic City) Underpass SCBD! */
  const scbdUpHoleWest = mkTrenchHole(-2109.0, 4664.8, 1.0, 0.0, 38.0, 3.65);
  const scbdUpHoleEast = mkTrenchHole(-1803.5, 4664.7, 0.99987, 0.01596, 42.0, 3.55);
  /* Potongan lubang fisik nyata di 3 bukaan Underpass Tanah Abang (Jl. KH Mas Mansyur / Jl. Fachrudin: North Ramp z=286..354, Mid Open Cut z=398..498 di bawah JMTA, South Ramp z=538..606 tepat hingga mulut keluar aspal tanpa void!) */
  const taUpHoleNorth = mkTrenchHole(-1316.7, 320.0,  0.0290, 0.9996, 34.0, 7.35);
  const taUpHoleMid   = mkTrenchHole(-1324.0, 448.0, -0.1025, 0.9947, 50.0, 7.35);
  const taUpHoleSouth = mkTrenchHole(-1339.58, 572.0, -0.1533, 0.9882, 34.0, 7.38);
  const underpassHoles = [upHoleEast, upHoleWest, scbdUpHoleWest, scbdUpHoleEast, taUpHoleNorth, taUpHoleMid, taUpHoleSouth];
  // Only cut an opening if all three connected footway records are present.
  const idxOpening = idxPortal(REC.r, Qd);
  if (idxOpening) {
    const { cx, cz, ux, uz, L } = idxOpening;
    underpassHoles.push(mkTrenchHole(cx, cz, ux, uz, L / 2, 1.08));
  }
  const holeBounds = underpassHoles.map(pts => {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const [px, pz] of pts) { if (px < x0) x0 = px; if (px > x1) x1 = px; if (pz < z0) z0 = pz; if (pz > z1) z1 = pz; }
    return { pts, x0, x1, z0, z1 };
  });
  const baseGroundMat = groundMat(0);
  const EPS_N = 2.0;
  for (let x0 = SX0; x0 < SX1; x0 += GND_CH) {
    const x1 = Math.min(SX1, x0 + GND_CH);
    for (let z0 = SZ0; z0 < SZ1; z0 += GND_CH) {
      const z1 = Math.min(SZ1, z0 + GND_CH);
      const hitHoles = [];
      for (let hi = 0; hi < holeBounds.length; hi++) {
        const hb = holeBounds[hi];
        if (!(hb.x1 < x0 - 1 || hb.x0 > x1 + 1 || hb.z1 < z0 - 1 || hb.z0 > z1 + 1)) hitHoles.push(hb.pts);
      }
      if (hitHoles.length) {
        const chunkOuter = [[x0, z0], [x0, z1], [x1, z1], [x1, z0]];
        const gHole = subdividedFlatPoly([chunkOuter, ...hitHoles], 0, -1);
        quantizeMobileGeometry(gHole, { dropMeta: true });
        attachCpuDropOnUpload(gHole, false);
        const m = new THREE.Mesh(gHole, baseGroundMat);
        m.receiveShadow = true; m.castShadow = false; m.frustumCulled = true; m.renderOrder = 3; m.userData.noCold = true; m.matrixAutoUpdate = false; m.updateMatrix();
        scene.add(m);
        continue;
      }
      const { pos, idx } = groundLattice().mesh(Math.round((x0 - SX0) / GND_CH), Math.round((z0 - SZ0) / GND_CH)), nrm = new Float32Array(pos.length);
      for (let p = 0; p < pos.length; p += 3) {
        if (Math.abs(pos[p + 1]) < 1e-3 && terrain.mode !== 'dem') { nrm[p + 1] = 1; continue; }
        const [nx, ny, nz] = terrain.getNormal(pos[p], pos[p + 2], EPS_N); nrm[p] = nx; nrm[p + 1] = ny; nrm[p + 2] = nz;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
      g.setIndex(idx);
      groundAttrs(g, -1);
      quantizeMobileGeometry(g, { dropMeta: true });
      g.computeBoundingSphere();
      attachCpuDropOnUpload(g, false);
      const m = new THREE.Mesh(g, baseGroundMat);
      m.receiveShadow = true; m.castShadow = false; m.frustumCulled = true; m.renderOrder = 3; m.userData.noCold = true; m.matrixAutoUpdate = false; m.updateMatrix();
      scene.add(m);
    }
  }
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const cx = cv.getContext('2d');
  const gr = cx.createRadialGradient(64, 64, 20, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); cx.fillStyle = gr; cx.fillRect(0, 0, 128, 128);
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(SW * 1.5, SD * 1.35).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, fog: false }));
  // A raksasa bowl extends below both the slab and its translucent table shadow.
  sh.material.onBeforeCompile = shader => installCraterShader(ctx, shader);
  sh.position.set((SX0 + SX1) / 2, -slabDepth - 6, (SZ0 + SZ1) / 2); scene.add(sh);
  REFL_HIDE.push(sh);
}

/* ---------- area (taman, rumput, hutan kota, lapangan, parkir, paving, air) ---------- */
loaderSet('Area hijau dan air…', 0.18); await tick0();
const AREA_KIND = { pk: [1, 0.12], gd: [1, 0.12], gr: [1, 0.11], rg: [1, 0.12], fo: [9, 0.13], sc: [9, 0.13], pi: [7, 0.13], pa: [8, 0.1], pv: [3, 0.1], pf: [3, 0.9] };
const AREA_LBL = { pk: 'Taman', gd: 'Taman', gr: 'Rumput', rg: 'Ruang rekreasi', fo: 'Hutan kota', sc: 'Semak', pi: 'Lapangan olahraga', pa: 'Parkir', pv: 'Area pejalan kaki', pf: 'Peron', wa: 'Badan air' };
const GREEN = [], NON_GREEN = [], WATERP = [];
ctx.waterSurfaces = [];
ctx.fountainBasins = [];
ctx.fountainBasinKeys = new Map();
/* batas resmi Kompleks Istana Kepresidenan Jakarta (Jl. Medan Merdeka Utara – Jl. Veteran III – Jl. Veteran – sisi Setneg barat) + daftar pelataran keras */
const ISTANA_BOUND = [[-466.5, -1382.5], [-208.5, -1381.0], [-238.5, -1786.5], [-496.5, -1765.0]];
const ISTANA_PLAZAS = [
  [-401, -332, -1458, -1440], // teras depan & drop-off Istana Merdeka
  [-372, -361, -1445, -1382], // promenade sumbu upacara Istana Merdeka -> Gerbang Utama
  [-377, -356, -1429, -1409], // Pelataran Tiang Bendera 17 Agustus
  [-463, -415, -1501, -1450], // pelataran marmer Masjid Baiturrahim
  [-380, -372, -1650, -1526], // jalur aksial Halaman Tengah (Istana Merdeka <-> Istana Negara)
  [-405, -348, -1590, -1582], // jalur melintang Halaman Tengah
  [-388, -364, -1598, -1574], // bundaran air mancur Halaman Tengah
  [-432, -341, -1784, -1738], // pelataran depan Istana Negara (Jl. Veteran)
];
/* batas & pelataran keras Kompleks Mahkamah Agung RI (Jl. Medan Merdeka Utara No. 9–13, persis timur Istana Merdeka) */
const MA_BOUND = [[-196.0, -1380.0], [-54.0, -1379.5], [-56.0, -1618.0], [-209.0, -1618.0]];
const MA_PLAZAS = [
  [-166, -64, -1425, -1380], // pelataran upacara & drop-off depan Mahkamah Agung
  [-168, -62, -1550, -1514], // halaman tengah antara gedung utama & menara MA
  [-205, -176, -1542, -1514], // pelataran Masjid Al Mahkamah
];
const _waterRawMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.08, metalness: 0.0, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: 1.2 });
_waterRawMat.defines = { WATER_STABLE_SH: '' };
const waterMat = patch(_waterRawMat, 'water4', sh => {
  hoverable(sh);
  Object.assign(sh.uniforms, basinUniforms(ctx));
  sh.vertexShader = rep(sh.vertexShader, '#include <common>', `#include <common>
    attribute vec2 aUvW; attribute vec3 aRoad; attribute vec2 aRoad2;
    varying vec2 vWUv; varying vec3 vWRoad; varying vec2 vWRoad2;`);
  sh.vertexShader = rep(sh.vertexShader, '#include <begin_vertex>', `#include <begin_vertex>
    vWUv = aUvW; vWRoad = aRoad; vWRoad2 = aRoad2;`);
  sh.fragmentShader = rep(sh.fragmentShader, '#include <common>', `#include <common>
    ${DRY_BASIN_GLSL}
    varying vec2 vWUv; varying vec3 vWRoad; varying vec2 vWRoad2;`);
  sh.fragmentShader = rep(sh.fragmentShader, '#include <color_fragment>', `#include <color_fragment>
    if (vWRoad2.x < -0.5 && dryBasin(vWRoad2.x)) discard;
    /* [WATER ENGINE 4.0 — 4 BIOMA AIR JAKARTA + EXPOSURE FISIK TERKALIBRASI + FULL WORLD & TIME-OF-DAY COUPLING]
       wType (disimpan di vWRoad.z, atau otomatis 3 untuk air mancur landmark elevated y > 0.28 m):
         0 = Sungai & Kanal Kota (BKB, Ciliwung, Cideng, Grogol, Krukut): hijau-zaitun-slate sedimen tropis + arus hilir
         1 = Waduk & Danau Besar (Danau Senayan Park, Waduk Melati, Waduk Setiabudi): teal-emerald dalam + garis hembusan angin
         2 = Kolam Taman & Situ Teduh (Situ Lembang, Kolam Trembesi, Hutan Kota GBK): hijau-botani gelap tenang bak cermin tajuk
         3 = Kolam Arsitektural & Air Mancur (Bundaran HI, Pesona Monas, Patung Kuda, Istana, Plaza): toska-biru jernih + kaustik + uplight malam */
    float _wType = vWPos.y > 0.28 ? 3.0 : floor(vWRoad.z + 0.5);
    float _isRivRib = step(0.5, vWRoad2.y) * step(_wType, 0.5);
    float _isRiver  = 1.0 - step(0.5, _wType);
    float _isLake   = step(0.5, _wType) * (1.0 - step(1.5, _wType));
    float _isPond   = step(1.5, _wType) * (1.0 - step(2.5, _wType));
    float _isFount  = step(2.5, _wType);
    float _aoW = texture2D(uAOTex, mapUV(vWPos)).r;
    float _dBank = _isRivRib > 0.5 ? clamp(min(vWUv.y, 1.0 - vWUv.y) * 2.0, 0.0, 1.0) : clamp(smoothstep(0.18, 0.92, _aoW), 0.0, 1.0);
    float _depthK = smoothstep(0.05, 0.82, _dBank);
    float _flowPat = _isRivRib > 0.5
      ? vnoise(vec2(vWUv.x * 0.085 - uTime * 0.14, vWUv.y * max(vWRoad.x, 6.0) * 0.24))
      : vnoise(vWPos.xz * 0.055 + vec2(-uTime * 0.06, uTime * 0.04));
    float _macroVar = vnoise(vWPos.xz * 0.018 + vec2(uTime * 0.014, -uTime * 0.011)) * 0.65 + vnoise(vWPos.xz * 0.045) * 0.35;
    /* Albedo linear fisik terkalibrasi untuk sun.intensity = 6.85..8.10 (NOL air neon/overexposed!):
       directDiffuse di siang hari ~ 2.0x albedo linear -> rentang 0.006..0.085 linear duduk manis di AgX! */
    vec3 _cRiv   = mix(vec3(0.036, 0.062, 0.052) * (0.86 + 0.28 * _flowPat), vec3(0.014, 0.044, 0.046) * (0.90 + 0.20 * _macroVar), _depthK);
    vec3 _cLake  = mix(vec3(0.018, 0.046, 0.048), vec3(0.005, 0.020, 0.036), 0.32 + 0.52 * _depthK * (0.72 + 0.28 * _macroVar));
    vec3 _cPond  = mix(vec3(0.014, 0.042, 0.028), vec3(0.005, 0.024, 0.021), 0.35 + 0.45 * _macroVar);
    vec3 _cFount = mix(vec3(0.022, 0.088, 0.118), vec3(0.009, 0.048, 0.082), 0.28 + 0.44 * _macroVar);
    vec3 _wBody = _cRiv * _isRiver + _cLake * _isLake + _cPond * _isPond + _cFount * _isFount;
    /* Gelapkan tepi dekat turap/dinding/pohon secara alami (contact shoreline absorption) */
    float _shoreAO = mix(mix(0.54, 1.0, smoothstep(0.0, 0.22, _dBank)), 0.72 + 0.28 * _aoW, 1.0 - _isRivRib);
    /* Busa sangat halus hanya di bibir turap sungai & arus tipis (tidak pernah jadi garis putih kapur!) */
    float _foamN = vnoise(vec2(vWUv.x * 0.52 - uTime * 0.65, vWUv.y * 4.2)) * 0.60 + vnoise(vWPos.xz * 1.35 - uTime * 0.30) * 0.40;
    float _edgeFoam = _isRivRib * (1.0 - smoothstep(0.0, 0.09, _dBank)) * smoothstep(0.56, 0.86, _foamN) * 0.11 * (1.0 - uCel * 0.55);
    float _currLine = _isRiver * smoothstep(0.62, 0.90, _flowPat) * 0.014 * (1.0 - uNight * 0.75);
    diffuseColor.rgb = _wBody * _shoreAO + vec3(0.22, 0.26, 0.25) * _edgeFoam + vec3(0.04, 0.08, 0.08) * _currLine;`);
  sh.fragmentShader = rep(sh.fragmentShader, '#include <normal_fragment_maps>', `#include <normal_fragment_maps>
    vec2 WW = windAt(vWPos.xz, uTime); float ws = length(WW); vec2 wd = WW / max(ws, 1e-3);
    float fp = fwidth(vWPos.x) + fwidth(vWPos.z);
    float wg = gustAt(vWPos.xz, uTime);
    float _calmK = _isPond > 0.5 ? 0.45 : (_isFount > 0.5 ? 0.58 : (_isLake > 0.5 ? 1.08 : 0.92));
    float E = clamp((ws + length(pushAt(vWPos.xz)) * 0.8) / max(uWind.z, 0.2) * (0.36 + 0.64 * wg), 0.10, 1.45) * (0.72 + 0.28 * vnoise(vWPos.xz * 0.032 - wd * uTime * 0.30));
    float cap = clamp(E * 0.65 * _calmK, 0.0, 1.0);
    float locRainW = clamp(rainAt(vWPos.xz) * 1.25, 0.0, 1.35);
    float _nearAA = 1.0 - smoothstep(0.22, 1.10, fp);
    float _farMix = smoothstep(0.24, 1.40, fp);
    vec2 _wUv1 = _isRivRib > 0.5
      ? vec2(vWUv.x * 0.062 - uTime * 0.098, vWUv.y * max(vWRoad.x, 5.0) * 0.062) - wd * uTime * 0.015
      : (_isRiver > 0.5 ? (vWPos.xz * 0.062 + vec2(-uTime * 0.070, uTime * 0.048)) : (vWPos.xz * 0.050 - wd * uTime * 0.052));
    vec2 _wUv2 = mat2(0.819, -0.574, 0.574, 0.819) * (vWPos.xz * 0.108) - wd * uTime * 0.078 + vec2(0.37, 0.61);
    vec2 _wUv3 = vWPos.xz * 0.24 + vec2(uTime * 0.12, -uTime * 0.09);
    vec2 _wUvFarA = vWPos.xz * 0.015 - wd * uTime * 0.022;
    vec2 _wUvFarB = mat2(0.766, -0.643, 0.643, 0.766) * (vWPos.xz * 0.026) + wd * uTime * 0.018 + vec2(0.19, 0.73);
    vec4 _wt1 = texture2D(uWaterNormTex, _wUv1);
    vec4 _wt2 = texture2D(uWaterNormTex, _wUv2);
    vec4 _wt3 = texture2D(uWaterNormTex, _wUv3);
    vec4 _wtFA = texture2D(uWaterNormTex, _wUvFarA);
    vec4 _wtFB = texture2D(uWaterNormTex, _wUvFarB);
    float _wAmpNear = (0.14 + 0.11 * cap + 0.07 * locRainW) * _calmK * (0.25 + 0.75 * _nearAA);
    float _wAmpFar  = (mix(0.16, 0.22, _isLake) + 0.09 * cap) * _calmK * (0.38 + 0.62 * _farMix);
    vec2 _nearSlope = (_wt1.rg * 2.0 - 1.0) * _wAmpNear
                    + (_wt2.rg * 2.0 - 1.0) * (_wAmpNear * 0.74)
                    + (_wt3.rg * 2.0 - 1.0) * (_wAmpNear * 0.38 * _nearAA);
    vec2 _farSlope  = (_wtFA.rg * 2.0 - 1.0) * _wAmpFar
                    + (_wtFB.rg * 2.0 - 1.0) * (_wAmpFar * 0.68);
    vec3 _wn1 = normalize(vec3(_nearSlope, 1.0));
    vec3 _wn2 = normalize(vec3(_farSlope, 1.0));
    vec3 _tR = _wn1 + vec3(0.0, 0.0, 1.0);
    vec3 _uR = _wn2 * vec3(-1.0, -1.0, 1.0);
    vec3 _rnm = normalize(_tR * (dot(_tR, _uR) / max(_tR.z, 1e-4)) - _uR);
    float rN1 = _rnm.x, rN2 = _rnm.y;
    float _crestK = clamp(mix((_wt1.a + _wt2.a) * 0.5, (_wtFA.a + _wtFB.a) * 0.5, _farMix * 0.62), 0.0, 1.0);
    /* Riak konsentris lembut khusus kolam air mancur (wType 3) */
    float _fRing = 0.0;
    if (_isFount > 0.5 && _nearAA > 0.05) {
      vec2 _fc = fract(vWPos.xz * 0.14) - 0.5;
      _fRing = sin(length(_fc) * 28.0 - uTime * 5.2) * (1.0 - smoothstep(0.06, 0.46, length(_fc))) * 0.032 * _nearAA;
    }
    /* Cincin rintik hujan multi-fase saat hujan */
    vec2 _rc1 = fract(vWPos.xz * 0.48) - 0.5, _rc2 = fract(vWPos.xz * 0.71 + 0.37) - 0.5;
    float rain = locRainW * (0.55 * sin(length(_rc1) * 38.0 - uTime * 13.0) * (1.0 - smoothstep(0.08, 0.48, length(_rc1))) + 0.45 * sin(length(_rc2) * 34.0 - uTime * 11.0 + 2.1) * (1.0 - smoothstep(0.08, 0.48, length(_rc2))));
    float rainAA = 1.0 - smoothstep(0.20, 0.76, fp);
    float _rSlpX = _rnm.x * 0.42 + (0.055 * rain * rainAA) + _fRing;
    float _rSlpZ = _rnm.y * 0.42 + (0.038 * rain * rainAA) - _fRing * 0.8;
    normal = normalize(normal + (viewMatrix * vec4(_rSlpX, 0.0, _rSlpZ, 0.0)).xyz);
    /* Kekasaran spesifik bioma: sungai lebih pekat/keruh (0.11..0.22), danau berpola cat's-paw angin (0.045..0.15), kolam taman cermin tenang (0.038..0.08), air mancur bersih (0.035..0.07) */
    float _catPaw = _isLake * smoothstep(0.28, 0.86, wg * (0.55 + 0.45 * vnoise(vWPos.xz * 0.025 - wd * uTime * 0.18)));
    float _baseR = 0.115 * _isRiver + (0.048 + 0.072 * _catPaw) * _isLake + 0.040 * _isPond + 0.036 * _isFount;
    roughnessFactor = clamp(_baseR + 0.038 * E * _calmK + 0.095 * locRainW + _farMix * 0.028, 0.032, 0.32);
    ${CEL_WATER_GLSL}`);
  sh.fragmentShader = rep(sh.fragmentShader, '#include <lights_fragment_maps>', `#include <lights_fragment_maps>
    #if defined( RE_IndirectSpecular )
    /* Redam PMREM bawaan agar TIDAK menumpuk / memutihkan air; pantulan langit & lingkungan dikendalikan penuh secara fisik di bawah! */
    radiance *= 0.14 * (1.0 - uCel * 0.55);
    #endif`);
  sh.fragmentShader = rep(sh.fragmentShader, '#include <aomap_fragment>', `#include <aomap_fragment>
    { /* [WATER ENGINE 4.0 — TRUE EXPOSURE + SHADOW/CLOUD/SKYLINE/CANOPY/TIME-OF-DAY INTER-RELATIONSHIP] */
      vec3 _Vw = normalize(vViewPosition), _Nw = normalize(normal), _Lw = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
      vec3 _Hw = normalize(_Vw + _Lw);
      float _ndV = clamp(dot(_Nw, _Vw), 0.0, 1.0);
      float _ndH = max(dot(_Nw, _Hw), 0.0);
      /* True physical water Fresnel (F0 = 0.02, pangkat 5): pandang atas lihat kedalaman air gelap kaya, puncak gelombang & sudut miring pantulkan langit! */
      float _fresW = clamp(0.02 + 0.98 * pow(1.0 - _ndV, 5.0), 0.02, 0.90);
      #ifdef USE_FOG
        float _clShW = cloudShade(vWPos);
      #else
        float _clShW = 0.0;
      #endif
      float _ovW = max(uOvercast, overcastAt(vWPos.xz));
      float _wSunVis = _stylSh * _sunTrans * (1.0 - _clShW * 0.55);
      vec3 _Vworld = isOrthographic ? uCamBack : normalize(cameraPosition - vWPos);
      vec3 _Nworld = normalize(vec3(_rSlpX * 2.2, 1.0, _rSlpZ * 2.2));
      vec3 _Rworld = reflect(-_Vworld, _Nworld);
      vec2 _rDir = normalize(_Rworld.xz + vec2(1e-5));
      float _dayK = (1.0 - uNight) * smoothstep(0.01, 0.14, uSunDir.y);
      float _lowSunW = (1.0 - smoothstep(0.10, 0.50, uSunDir.y)) * smoothstep(0.005, 0.08, uSunDir.y) * (1.0 - uMoonK) * (1.0 - _ovW * 0.82);
      /* Energi pencahayaan langit terikat 1:1 ke dunia nyata (mendung lokal + awan badai -> air ikut meredup moody, nol menyala!) */
      float _skyLumScale = mix(0.28, 0.13, _ovW) * (1.0 - _clShW * 0.42) * mix(1.0, 0.32, uNight);
      float _sunAlign = pow(max(dot(normalize(_Rworld), normalize(uSunDir)), 0.0), 2.6);
      vec3 _skyZen = uSkyZenCol * _skyLumScale;
      vec3 _skyHor = uSkyHorCol * _skyLumScale;
      vec3 _skyMirr = mix(_skyZen, _skyHor, 0.30 + 0.55 * _fresW);
      /* Sore / Pagi: sisi gelombang menghadap matahari memantulkan emas-tembaga hangat, sisi belakang memantulkan zenit kobalt dalam! */
      vec3 _warmMirr = mix(vec3(0.42, 0.21, 0.08), uSunCol * 0.26, 0.50);
      _skyMirr = mix(_skyMirr, _warmMirr, _lowSunW * (0.22 + 0.65 * _sunAlign));
      _skyMirr = mix(_skyMirr, vec3(0.014, 0.026, 0.055), uNight * 0.80);
      /* Inter-relasi dunia nyata: pantulan siluet gedung (2-tap uHeightTex) + pantulan tajuk hijau taman (uGreenBlur)! */
      vec4 _hNear = textureLod(uHeightTex, mapUV(vWPos + vec3(_rDir.x * 16.0, 0.0, _rDir.y * 16.0)), 0.0);
      vec4 _hMid  = textureLod(uHeightTex, mapUV(vWPos + vec3(_rDir.x * 40.0, 0.0, _rDir.y * 40.0)), 0.0);
      float _bldgRefl = clamp((1.0 - min(_hNear.b, _hMid.b * 1.04)) * 1.35, 0.0, 0.85) * (1.0 - uCel);
      #ifdef MOBILE_SHADER
      float _greenRefl = 0.22 * (1.0 - _bldgRefl * 0.65);
      #else
      float _greenRefl = textureLod(uGreenBlur, mapUV(vWPos + vec3(_rDir.x * 12.0, 0.0, _rDir.y * 12.0)), 1.0).r * (1.0 - _bldgRefl * 0.65);
      #endif
      /* Bayangan gedung/jembatan di atas air (_stylSh) juga meredupkan pantulan langit lokal & memberi kontras tegas! */
      float _shReflDamp = mix(0.58, 1.0, _wSunVis);
      vec3 _canopyCol = mix(vec3(0.015, 0.042, 0.020), vec3(0.004, 0.012, 0.010), uNight) * (0.55 + 0.45 * _wSunVis);
      vec3 _bldgDarkCol = mix(vec3(0.018, 0.024, 0.032), vec3(0.008, 0.012, 0.022), uNight);
      vec3 _envRefl = mix(_skyMirr * _shReflDamp, _canopyCol, _greenRefl * mix(0.28, 0.62, _isPond + _isLake * 0.55));
      _envRefl = mix(_envRefl, _bldgDarkCol, _bldgRefl * 0.72);
      float _waveMod = mix(0.72 + 0.52 * _crestK, 0.80 + 0.36 * _crestK, _isRiver);
      /* Kaustik matahari HANYA di air jernih (air mancur & tepi kolam taman) dan 100% digerbang bayangan nyata + awan! */
      float _cAA = 1.0 - smoothstep(0.18, 0.75, fp);
      if (_cAA > 0.01 && (_isFount + _isPond * 0.45) > 0.05 && _wSunVis > 0.04 && uNight < 0.80) {
        vec2 _cw1 = vWPos.xz * 0.52 + vec2(uTime * 0.30, -uTime * 0.22) + _rnm.xy * 1.4;
        vec2 _cw2 = vWPos.xz * 0.78 * mat2(0.8, -0.6, 0.6, 0.8) + vec2(-uTime * 0.24, uTime * 0.32);
        float _ca1 = 1.0 - abs(sin(_cw1.x + sin(_cw1.y * 1.3 + uTime * 0.7)) * cos(_cw1.y + cos(_cw1.x * 1.2 - uTime * 0.6)));
        float _ca2 = 1.0 - abs(sin(_cw2.x + cos(_cw2.y * 1.4 - uTime * 0.8)) * cos(_cw2.y + sin(_cw2.x * 1.1 + uTime * 0.5)));
        float _caust = pow(clamp(_ca1 * _ca2, 0.0, 1.0), 3.0);
        vec3 _caCol = mix(vec3(0.04, 0.11, 0.09), vec3(0.08, 0.22, 0.26), _isFount);
        reflectedLight.directDiffuse += _caCol * _caust * _wSunVis * _cAA * (1.0 - uNight) * (1.0 - uOvercast * 0.75) * (1.0 - uCel * 0.6);
      }
      /* Malam hari: pendaran lampu PJU sirkit feeder + pantulan jendela menara tinggi di tepi kali/danau + uplight dasar kolam air mancur! */
      vec3 _nightWaterGlow = vec3(0.0);
      float _wDark = max(uNight, uStormDark * 0.85);
      if (_wDark > 0.01) {
        vec2 _wPju = pjuCircuitState(vWPos.xz, uHour, 0.5);
        float _wLamp0 = textureLod(uLampTex, mapUV(vWPos + vec3(_rDir.x * 8.0, 0.0, _rDir.y * 8.0)), 0.0).r;
        float _wLamp1 = textureLod(uLampTex, mapUV(vWPos + vec3(_rDir.x * 22.0, 0.0, _rDir.y * 22.0)), 1.0).r;
        float _shimmer = smoothstep(0.24, 0.82, _crestK);
        vec3 _wLCol = mix(vec3(0.95, 0.38, 0.10), vec3(1.05, 0.68, 0.32), _wPju.y);
        _nightWaterGlow += _wLCol * (_wLamp0 * 0.38 + _wLamp1 * 0.24) * (0.45 + 0.85 * _shimmer) * _wPju.x * (0.35 + 0.65 * _fresW);
        /* Pantulan cahaya jendela gedung tinggi (>18m) di tepi kanal/waduk/danau */
        float _tallBank = smoothstep(18.0, 75.0, max(_hNear.r, _hMid.r));
        float _winRip = smoothstep(0.38, 0.85, vnoise(vWPos.xz * vec2(0.45, 0.18) + vec2(uTime * 0.25, -uTime * 0.18)));
        _nightWaterGlow += vec3(0.75, 0.64, 0.48) * _tallBank * _winRip * (0.04 + 0.10 * _fresW) * _wDark;
        /* Uplight bawah air halus khusus kolam air mancur arsitektural (Bundaran HI, Pesona Monas, Istana, Lapangan Banteng) */
        if (_isFount > 0.5) {
          _nightWaterGlow += vec3(0.04, 0.15, 0.20) * (0.55 + 0.45 * _crestK) * _wDark;
        }
      }
      /* Skala refleksi per bioma: sungai/kanal terkalibrasi (0.72x agar air tetap terbaca jelas di bayangan menara), danau & kolam taman jernih (1.0x), air mancur (0.90x) */
      float _bioReflK = 0.72 * _isRiver + 1.00 * _isLake + 1.05 * _isPond + 0.88 * _isFount;
      float _reflStrength = clamp((0.12 + 0.78 * _fresW) * _bioReflK, 0.06, 0.86) * (1.0 - uCel);
      /* Kunci bayangan gedung/awan pada directDiffuse & directSpecular air agar bayangan jatuh tegas dan gelap alami! */
      reflectedLight.directDiffuse *= mix(0.84, 1.14, _crestK) * (1.0 - _clShW * 0.74) * (1.0 - _reflStrength * 0.32);
      reflectedLight.indirectDiffuse *= (1.0 - _clShW * 0.28) * mix(0.68, 1.0, _shoreAO);
      float _svW = clamp(dot(dFdx(_Nw), dFdx(_Nw)) + dot(dFdy(_Nw), dFdy(_Nw)), 0.0, 0.5);
      float _eBroad = 48.0 / (1.0 + 48.0 * _svW * 2.4), _gBroad = (_eBroad + 2.0) / 50.0;
      float _eSpark = 180.0 / (1.0 + 180.0 * _svW * 2.4), _gSpark = (_eSpark + 2.0) / 182.0;
      float _glitBroad = pow(_ndH, _eBroad) * _gBroad * (0.40 + 0.75 * smoothstep(0.36, 0.86, _crestK));
      float _glitSpark = pow(_ndH, _eSpark) * _gSpark * smoothstep(0.52, 0.88, _crestK) * (0.35 + 0.65 * _nearAA);
      vec3 _glitCol = mix(uSunCol * (1.15 + 0.58 * _lowSunW), vec3(0.54, 0.68, 1.0) * 0.64, uNight);
      float _glitAmt = (1.0 - _ovW * 0.88) * _sunTrans * mix(0.72, 1.0, 1.0 - _isRiver * 0.30);
      reflectedLight.directSpecular = min(reflectedLight.directSpecular * (0.48 * (1.0 - _clShW * 0.72)) + _glitCol * (_glitBroad * 0.30 + _glitSpark * 0.92) * _wSunVis * _glitAmt, vec3(2.65));
      reflectedLight.indirectSpecular = reflectedLight.indirectSpecular * 0.16 + _envRefl * _waveMod * _reflStrength + _nightWaterGlow;
    }`);
});
{
  const B = {};
  /* LAPISAN AREA: OSM menumpuk poligon (Taman Monas pk ⊃ Monas Utara pk ⊃ rumput gr ⊃ taman gd; parkir/paving di dalam taman). Dulu tinggi per jenis
     (pk 0,12 = gd 0,12, pa/pv 0,10 di BAWAH taman) → pk-di-atas-pk sebidang = z-fighting berkedip, paving/parkir di dalam taman tenggelam.
     Sekarang tinggi = kedalaman sarang (jumlah poligon lebih besar yang memuatnya) × 1,6 cm + bias jenis 3 mm untuk saudara yang hanya bersinggungan.
     Maks 0,176 m: tetap di bawah jalur pejalan 0,2 m */
  const AL = REC.a.filter(r => r.t !== 'wa').map(r => { const ring = orient(r.r.map(pts2))[0]; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of ring) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    let c = centroid(ring); if (!inRing(c[0], c[1], ring)) { for (let k = 0; k < ring.length; k++) { const a = ring[k], b = ring[(k + 2) % ring.length], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (inRing(m[0], m[1], ring)) { c = m; break; } } }
    return { r, ring, A: Math.abs(areaR(ring)), c, x0, x1, z0, z1 }; });
  const ADEPTH = new Map(), ADLV = new Map(), KRANK = { pk: 0, gd: 1, rg: 1, gr: 2, fo: 3, sc: 3, pi: 4, pa: 4, pv: 4, pf: 4 };
  /* jaga seluruh poligon taman/lahan ketat di 0,036–0,128 m (bebas Bbank 0,136 m & seluruh air 0,146–0,194 m -> NOL Z-fighting tepi air!) */
  for (const q of AL) { let d = 0; for (const o of AL) if (o !== q && o.A > q.A && q.c[0] > o.x0 && q.c[0] < o.x1 && q.c[1] > o.z0 && q.c[1] < o.z1 && inRing(q.c[0], q.c[1], o.ring)) d++;
    const aSeed = parseInt((q.r.id || '0').slice(1)) || 0;
    ADEPTH.set(q.r, 0.036 + 0.018 * Math.min(d, 4) + 0.004 * (KRANK[q.r.t] ?? 1) + ((aSeed % 17) / 17) * 0.0015); ADLV.set(q.r, Math.min(d, 4)); }
  /* Klasifikasi 4 bioma air OSM (0=sungai/kanal, 1=waduk/danau, 2=kolam taman/situ, 3=air mancur/pool) + graph-coloring elevasi anti-overlap! */
  const _wSegs = (REC.w || []).map(w => { const p = pts2(w.p); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of p) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; } return [x0, z0, x1, z1, p]; });
  const _pkBoxes = AL.filter(q => q.r.t === 'pk' || q.r.t === 'gd' || q.r.t === 'gr' || q.r.t === 'fo' || q.r.t === 'rg');
  const _waList = [];
  for (const r of REC.a) {
    if (r.t !== 'wa') continue;
    const rings = orient(r.r.map(pts2)), rg = rings[0], A = Math.abs(areaR(rg)), c = centroid(rg);
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, per = 0;
    for (let i = 0; i < rg.length; i++) {
      const a = rg[i], b = rg[(i + 1) % rg.length];
      if (a[0] < x0) x0 = a[0]; if (a[0] > x1) x1 = a[0]; if (a[1] < z0) z0 = a[1]; if (a[1] > z1) z1 = a[1];
      per += Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
    const comp = (4 * Math.PI * A) / (per * per || 1);
    const nm = r.n || '';
    const hitW = _wSegs.some(w => !(w[2] < x0 || x1 < w[0] || w[3] < z0 || z1 < w[1]) && w[4].some(([px, pz]) => px >= x0 && px <= x1 && pz >= z0 && pz <= z1 && inRing(px, pz, rg)));
    const inPark = _pkBoxes.some(p => p.A > A * 1.4 && c[0] > p.x0 && c[0] < p.x1 && c[1] > p.z0 && c[1] < p.z1 && inRing(c[0], c[1], p.ring));
    const isIstiqlalPond = r.id === 'w692558957';
    const namedFount = /air mancur|fountain|kolam renang|pool/i.test(nm) || ['w48128485', 'w748910299', 'w256807121', 'w119773144'].includes(r.id);
    const contained = !isIstiqlalPond && !hitW && (namedFount || r.id === 'w1155592733');
    const isFount = namedFount || (comp > 0.94 && A < 5500) || (A < 850 && comp > 0.62 && !hitW);
    const isSitu = /situ/i.test(nm) || isIstiqlalPond;
    const isWaduk = !isSitu && !isFount && (/waduk|danau/i.test(nm) || (A >= 5500 && comp >= 0.18));
    const isRiv = !isWaduk && !isSitu && !isFount && (comp < 0.22 || (hitW && comp < 0.38));
    const wType = isRiv ? 0 : isWaduk ? 1 : isFount ? 3 : (inPark || isSitu || A >= 1400 ? 2 : 3);
    _waList.push({ r, rings, A, c, x0, z0, x1, z1, wType, contained, layer: 0 });
  }
  /* Urutkan dari terbesar ke terkecil, lalu warnai graf overlap -> dua poligon air bertumpukan DIJAMIN beda elevasi >= 4.5 mm! */
  _waList.sort((a, b) => b.A - a.A);
  for (let i = 0; i < _waList.length; i++) {
    const a = _waList[i], used = new Set();
    for (let j = 0; j < i; j++) {
      const b = _waList[j];
      if (!(a.x1 < b.x0 - 2 || b.x1 < a.x0 - 2 || a.z1 < b.z0 - 2 || b.z1 < a.z0 - 2)) used.add(b.layer);
    }
    let lv = 0; while (used.has(lv)) lv++;
    a.layer = Math.min(lv, 4);
    const id = addFeat('a', a.r, a.c, 4);
    /* Kolam Air Mancur Masjid Istiqlal (w692558957): permukaan air +0.06 m di atas ground 0.0 m & -0.22 m di bawah coping +0.28 m
       -> 100% penuh dari bibir ke bibir tanpa lengkung tepi barat kering akibat lereng ukiran terrainDem! */
    const wy = a.r.id===PEMUDA_POOL ? PEMUDA_WATER_Y : a.r.id === 'w692558957'
      ? (terrain.mode === 'flat' ? 0.18 : 0.06)
      : terrain.getWaterY(a.wType, a.layer, false);
    const basin = a.contained ? addFountainBasin(ctx, a.rings, wy, { id: a.r.id, foundation: a.A >= 30 && a.A <= 60000 }) : 0;
    const surface = markBasinWater(flatPoly(a.rings, wy, id, a.wType, 0), basin);
    (B.wa ||= new Buckets()).add(gndChunkKey(...a.rings[0][0]), surface);
    if (!basin) ctx.waterSurfaces.push({ rings: a.rings, x0: a.x0, z0: a.z0, x1: a.x1, z1: a.z1, y: wy });
    if (a.r.id === 'w1155592733') a.rings.idSkip = 1;
    if (a.r.id === 'w692558957' || a.r.id===PEMUDA_POOL) a.rings.customCoping = 1;
    WATERP.push(a.rings); NON_GREEN.push(a.rings);
  }
  /* Suppress OSM 2nd-floor over-track parking slabs tagged as ground-level 'pa' at Stasiun BNI City (clipped directly across KRL tracks!). */
  const RAIL_OVERLAP_PA_IDS = new Set(['w1554283719', 'w1554283720']);
  for (const r of REC.a) {
    if (r.t === 'wa' || RAIL_OVERLAP_PA_IDS.has(r.id)) continue;
    const rings = orient(r.r.map(pts2)), id = addFeat('a', r, centroid(rings[0]), 4);
    let [k] = AREA_KIND[r.t] || [1, 0.08], y = ADEPTH.get(r) ?? 0.08;
    // Gambir has surveyed parcel bounds and individually fitted parking rows.
    // Do not paint the shader's world-aligned phantom stalls across the aisles.
    if (k===8 && (r.id==='w1160588289' || r.id===IRTI_PARKING || r.id===WISMA_LOT || isPaninLot(r.id))) k=3;
    /* 'pf' (platform) hanya peron bila dekat rel (≤ 25 m dari garis rel OSM). Di Taman Monas & plaza, tag yang sama dipakai untuk pelataran pejalan
       kaki → dulu jadi pelat beige 0,9 m dengan bayangan tajam di tengah taman. Di luar rel: paving rata tanah (seperti 'pv') */
    if (r.t === 'pf') { const c0 = centroid(rings[0]); let nearRail = false; for (const l of REC.l) { if (l.tn || (l.y || 0) < -0.5) continue; const P = l.p; for (let i = 0; i + 1 < P.length && !nearRail; i += 2) if (Math.hypot(P[i] * Qd - c0[0], P[i + 1] * Qd - c0[1]) < 25 + Math.sqrt(Math.abs(areaR(rings[0]))) / 2) nearRail = true; if (nearRail) break; } if (!nearRail) { k = 3; r.t = 'pv'; } else y = 0.9; }
    if (r.t === 'pf') { const gb = new GB(); gb.meta = [id, 0, -1, 0]; gb.prism(rings, 0.2, y, 3, 1, 3); (B.pfw ||= new Buckets()).add('x', gb.build()); }
    let touchesRiver = false;
    if (terrain.mode !== 'flat' && k !== 1 && k !== 9 && k !== 7) {
      let ax0 = 1e9, ax1 = -1e9, az0 = 1e9, az1 = -1e9;
      for (const [px, pz] of rings[0]) { if (px < ax0) ax0 = px; if (px > ax1) ax1 = px; if (pz < az0) az0 = pz; if (pz > az1) az1 = pz; }
      touchesRiver = !!terrain.hasRiverInBox?.(ax0, az0, ax1, az1);
    }
    const areaGeo = (terrain.mode !== 'flat' && (k === 1 || k === 9 || k === 7 || touchesRiver))
      ? subdividedFlatPoly(rings, y, id)
      : flatPoly(rings, y, id);
    const isDedicatedGnd = k === 0 || k === 1 || k === 2 || k === 9;
    const areaChunkKey = isDedicatedGnd ? gndChunkKey(...rings[0][0]) : gndLiteChunkKey(...rings[0][0]);
    const matLv = Math.min(ADLV.get(r) || 0, 1);
    (B[k + '|' + matLv] ||= new Buckets()).add(areaChunkKey, areaGeo); /* fisik Y sudah dipisah 18mm per level -> cukup 2 pita polygonOffset */
    if (k === 1 || k === 9) GREEN.push(rings); else NON_GREEN.push(rings);
  }
  for (const row of ctx.DX?.platform?.d || []) {
    if (!row.p || row.p.length < 4) continue;
    const pts = pts2(row.p), pl = new PL(pts);
    if (pl.L < 1.0) continue;
    const hw = Math.max(0.6, (row.w || 3) * 0.5), N = pl.normals(), left = [], right = [];
    for (let i = 0; i < pl.p.length; i++) {
      left.push([pl.p[i][0] + N[i][0] * hw, pl.p[i][1] + N[i][1] * hw]);
      right.push([pl.p[i][0] - N[i][0] * hw, pl.p[i][1] - N[i][1] * hw]);
    }
    const rings = orient([left.concat(right.reverse())]);
    if (!rings[0] || rings[0].length < 3 || Math.abs(areaR(rings[0])) < 2) continue;
    const rec = { k: 'a', t: 'pf', id: row.id, n: row.ref ? 'Peron ' + row.ref : 'Peron', r: [] };
    const id = addFeat('a', rec, centroid(rings[0]), 4);
    const gb = new GB(); gb.meta = [id, 0, -1, 0]; gb.prism(rings, 0.2, 0.9, 3, 1, 3);
    (B.pfw ||= new Buckets()).add('x', gb.build());
    NON_GREEN.push(rings);
  }
  /* hamparan rumput hijau terawat Kompleks Istana Kepresidenan (6,8 ha) + Kompleks Mahkamah Agung RI di timurnya */
  { const ir = orient([ISTANA_BOUND]); (B[1] ||= new Buckets()).add(gndChunkKey(-367, -1550), subdividedFlatPoly(ir, 0.040, -1)); GREEN.push(ir); }
  { const mr = orient([MA_BOUND]); (B[1] ||= new Buckets()).add(gndChunkKey(-116, -1490), subdividedFlatPoly(mr, 0.040, -1)); GREEN.push(mr); }
  /* Taman Kolam Air Mancur Masjid Istiqlal (sekeliling w692558957 antara viaduk KRL, Jl. Inspeksi Kereta, Jl. Perwira, Jl. Al Ikhlas, & Kali Ciliwung):
     poligon rumput berlubang tepat di kolam w692558957 -> mengganti pelat beton abu gelap & bercak barat laut dengan lanskap hijau alami 1:1 Satelit Google Maps! */
  {
    const wPond = REC.a.find(a => a.id === 'w692558957');
    if (wPond && wPond.r?.[0]) {
      const pondOuter = orient(wPond.r.map(pts2))[0];
      const pondHoleCW = pondOuter.slice().reverse();
      const parkOuter = orient([[
        [258.0, -1245.0], [278.0, -1220.0], [306.0, -1220.0], [362.0, -1248.5],
        [393.5, -1264.5], [402.0, -1281.0], [401.5, -1316.0], [386.5, -1331.5],
        [347.5, -1351.0], [312.5, -1366.0], [279.0, -1374.5], [262.0, -1342.0],
        [256.5, -1288.0],
      ]])[0];
      const rings = [parkOuter, pondHoleCW];
      (B[1] ||= new Buckets()).add(gndChunkKey(337, -1298), subdividedFlatPoly(rings, 0.044, -1));
      GREEN.push(rings);
    }
  }
  /* Ruang Hijau Terverifikasi Google Maps Satellite z19 (Koridor Tanjung Duren Selatan / Kali Grogol):
     HANYA 3 kantong hijau asli (NOL berm rumput palsu antara Tol & Jl. Arjuna, NOL lapangan rumput palsu di atas rumah/yard Adimix/parkir Pupuk Indonesia!):
     1) Rimbunan pohon sudut SW kompleks 5-bay Tanjung Duren Selatan (barat Jl. Tanjung Duren Timur III)
     2) Petak semak hijau tepat di selatan sayap selatan kompleks 5-bay (w1210306352)
     3) Segitiga bantaran rumput kasar di tepi barat Kali Grogol (sebelah timur Jl. Arjuna Utara, utara jembatan Tol Merak) */
  {
    const putGreen = (poly, y = 0.052) => {
      const rg = orient([poly]);
      const g = Math.abs(areaR(rg[0])) > 900 ? subdividedFlatPoly(rg, y, -1) : flatPoly(rg, y, -1);
      (B[1] ||= new Buckets()).add(gndChunkKey(poly[0][0], poly[0][1]), g);
      GREEN.push(rg);
    };
    /* 1) Grove pohon padat sudut barat-daya kompleks 5-bay (x=-4168..-4098, z=-30..+24) */
    putGreen([[-4168, -28], [-4105, -24], [-4098, 22], [-4152, 24], [-4172, 4]]);
    /* 2) Petak semak hijau di selatan kompleks 5-bay (x=-4102..-4012, z=-18..+22, persis citra satelit z19!) */
    putGreen([[-4100, -16], [-4020, -12], [-4012, 22], [-4098, 24]]);
    /* 3) Segitiga bantaran rumput tepi barat Kali Grogol (strictly timur Jl. Arjuna Utara & utara Tol!) */
    putGreen([[-3916, -138], [-3886, -142], [-3874, -84], [-3894, -36], [-3918, -32], [-3922, -88]]);
    /* 4) Ruang hijau terverifikasi satelit z19/z20 di Zona B: taman teduh Kompleks DPP Partai Golkar (barat Kali Grogol) & taman GOR Sasana Krida / Masjid Al-Amin */
    putGreen([[-3854, 212], [-3778, 224], [-3758, 520], [-3848, 530]], 0.048);
    putGreen([[-4162, 355], [-4090, 355], [-4090, 498], [-4162, 498]], 0.048);

    /* Perkerasan aspal/beton urban gelap alami terverifikasi Google Street View Apr 2025 (sv_02/sv_03/sv_10) di bawah blok pemukiman padat
       Tanjung Duren Selatan (Zona A) & Kemanggisan (Zona B): memakai groundMat(2) polos (cls=1 -> NOL garis jalan, NOL ubin kamar mandi putih,
       NOL shader key baru!) dalam 1 Buckets batch (1 draw call!) dan berhenti >= 20 m di sisi barat & timur Kali Grogol (w28931504)! */
    const matUrbanLot = groundMat(2, { polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: 10.6 });
    const urbanLotB = new Buckets();
    const putUrbanPad = (poly, y = 0.032) => {
      const rg = orient([poly]);
      const g = Math.abs(areaR(rg[0])) > 900 ? subdividedFlatPoly(rg, y, -1) : flatPoly(rg, y, -1);
      const aRd = g.attributes.aRoad, aRd2 = g.attributes.aRoad2;
      if (aRd) for (let i = 0; i < aRd.count; i++) aRd.setXYZ(i, 24, 1, 0);
      if (aRd2) for (let i = 0; i < aRd2.count; i++) aRd2.setXY(i, 100, 1);
      urbanLotB.add(gndChunkKey(poly[0][0], poly[0][1]), g);
      NON_GREEN.push(rg);
    };
    // Zona A — Tanjung Duren Selatan (barat Jl. Way Besay & kampung padat timur Gg. H. Sanip / Gg. Bacang, bebas grove & Pengairan Tennis Courts!)
    putUrbanPad([[-4448, -355], [-4368, -355], [-4368, 96], [-4448, 128]]);
    putUrbanPad([[-4368, -355], [-4245, -355], [-4245, -245], [-4368, -245]]);
    putUrbanPad([[-4368, -110], [-4176, -110], [-4176, 40], [-4368, 96]]);
    putUrbanPad([[-4245, -355], [-4072, -355], [-4072, -172], [-4176, -32], [-4245, -32]]);
    // Zona B — Kemanggisan / Komplek BI / Kemanggisan Jaya / Jl. Kemanggisan Utama (bebas Kompleks Setneg park, GOR Sasana Krida park, & lahan hijau barat Shell!)
    putUrbanPad([[-4448, 195], [-4166, 195], [-4166, 916], [-4448, 916]]);
    putUrbanPad([[-4166, 165], [-3896, 165], [-3896, 348], [-4166, 348]]);
    putUrbanPad([[-4086, 348], [-3896, 348], [-3896, 636], [-4086, 636]]);
    putUrbanPad([[-4166, 504], [-3896, 504], [-3896, 916], [-4166, 916]]);
    // Zona B Selatan-Tengah & Timur — dipisah tegas oleh tanggul Kali Grogol (w28931504) dengan jarak bebas >= 20 m di kedua tepi!
    putUrbanPad([[-3896, 618], [-3724, 618], [-3746, 702], [-3826, 765], [-3896, 860]]);
    putUrbanPad([[-3682, 618], [-3610, 618], [-3610, 916], [-3868, 916], [-3846, 858], [-3782, 765], [-3704, 702]]);
    putUrbanPad([[-3768, 165], [-3585, 165], [-3585, 618], [-3682, 618], [-3672, 548], [-3630, 489], [-3722, 343], [-3774, 240]]);
    urbanLotB.flush(matUrbanLot, { keepForPicking: false });
  }
  /* lapisan sarang dipisah tegas dalam pita polygonOffset [+10.5 .. +3.0]:
     base0 (+12) > park1 (+10..+6) > forest9 (+7.5..+4.5) > pitch/parking7/8 (+5.5..+3.5) > plaza/pv3 (+4.0..+2.8) > water (+2) > sidewalk (-2) > kerb (-4) > road (-6)! */
  const AREA_POFF_BASE = { 1: 10.0, 9: 7.5, 7: 5.5, 8: 5.5, 3: 4.0 };
  const MATL = new Map(); for (const key in B) { const [k, lv] = key.split('|'), kn = +k, lvN = (+lv || 0);
    const areaUnit = (AREA_POFF_BASE[kn] ?? (GND_POFF[kn]?.[1] ?? 4)) - lvN * (kn === 1 ? 0.9 : 0.45);
    const mat = k === 'wa' ? waterMat : k === 'pfw' ? buildingMat() : (MATL.get(key) || MATL.set(key, groundMat(kn, { polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: Math.max(2.6, areaUnit) })).get(key));
    B[key].flush(mat, { keepForPicking: true }).forEach(m => { PICK.push(m); if (k === 'wa') WATER_MESHES.push(m); }); }
}

  Object.assign(ctx, {
    AREA_LBL, Buckets, GREEN, ISTANA_BOUND, ISTANA_PLAZAS, MA_BOUND, MA_PLAZAS, NON_GREEN, PICK, REFL_HIDE, WATERP, WATER_MESHES, chunkKey, fillAttr, flatPoly, getGroundY: terrainH, groundAttrs, groundMat, ribbon, subdividedFlatPoly, terrain, terrainH, waterMat
  });
}
