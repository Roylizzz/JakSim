import * as THREE from 'three';
import { CEL_BUILDING_GLSL } from '../../shaders/cel-shaders.js';
import { BLD_ALBEDO_GLSL } from './building-albedo.js';

export function initBuildingMat(ctx) {
  const {
    hoverable, patch, rep
  } = ctx;
function buildingMat() {
  /* Slope-free tiny positive units (+1.5, factor=0) keeps base OSM walls cleanly behind 3D facade-modules (-3.0..-5.4) without 1-4m zoom-out depth blowup! */
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0, shadowSide: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: 1.5 });
  return patch(m, 'bld', sh => {
    hoverable(sh);
    sh.vertexShader = rep(sh.vertexShader, '#include <common>', `#include <common>
      uniform sampler2D uBldgOccTex; uniform float uBldgOccOn;
      attribute vec4 aMeta; varying vec4 vMeta; flat varying vec4 vBldgOcc;
      attribute vec2 aUvW; attribute vec3 aTan; attribute vec4 aInfo; attribute float aFloor;
      varying vec2 vUvW; varying vec3 vTan; varying vec3 vWN; varying vec4 vInfo; varying float vFloor;`);
    sh.vertexShader = rep(sh.vertexShader, '#include <begin_vertex>', `#include <begin_vertex>
      vMeta = aMeta; vUvW = aUvW; vInfo = aInfo; vFloor = aFloor; vTan = normalize(mat3(modelMatrix) * aTan); vWN = normalize(mat3(modelMatrix) * normal);
      if (uBldgOccOn > 0.5) {
        int _ofid = clamp(int(floor(aMeta.x + 0.5)), 0, 262143);
        vBldgOcc = texelFetch(uBldgOccTex, ivec2(_ofid & 511, _ofid >> 9), 0);
      } else {
        vBldgOcc = vec4(0.55, 1.0, 0.68, 1.0);
      }`);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <common>', `#include <common>
      varying vec4 vMeta; flat varying vec4 vBldgOcc; varying vec2 vUvW; varying vec3 vTan; varying vec3 vWN; varying vec4 vInfo; varying float vFloor;
      vec3 srcCol(float hs){ return hs < 0.5 ? vec3(0.79,0.95,0.23) : hs < 1.5 ? vec3(0.25,0.78,0.85) : hs < 2.5 ? vec3(0.48,0.49,0.46) : vec3(0.94,0.54,0.24); }`);
    // After the shared FLIB (hash11, vnoise, srgb, PBR samplers): the canonical albedo needs them.
    sh.fragmentShader = sh.fragmentShader.replace(/void\s+main\s*\(\s*\)\s*\{/, m => BLD_ALBEDO_GLSL + '\n' + m);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <color_fragment>', `#include <color_fragment>
      vec4 bWin; vec3 bCol = bldWallBase(vInfo, vMeta.z, vWPos, bWin);
      float seed = vInfo.x; float isRoof = vInfo.z;
      bool marbleS = vInfo.y > 3.5 && vInfo.y < 4.5, ruko = vInfo.y > 6.5;
      float winMask = 0.0; vec3 interior = vec3(0.0); float glass = bWin.w; float isReveal = 0.0; vec3 revealN = vec3(0.0); float glassSun = 1.0; float frameMask = 0.0; float bumpH = 0.0;
      float pbrR = 0.5; float pbrAO = 1.0; vec2 paneTilt = vec2(0.0); float isZincR = 0.0;
      /* Uniform-flow screen derivatives computed unconditionally before all per-face branches (WGSL/mobile safe & Nyquist AA!) */
      vec2 uvWDx = dFdx(vUvW), uvWDy = dFdy(vUvW);
      vec2 fwUv = max(abs(uvWDx) + abs(uvWDy), vec2(1e-4));
      float fwW = max(max(fwidth(vWPos.x), fwidth(vWPos.z)), 1e-4);
      float fwU = max(fwUv.x, fwUv.y);
      float fwYb = fwUv.y;
      float ribAA = 1.0 - smoothstep(0.030, 0.100, fwW);
      float seamAA = 1.0 - smoothstep(0.045, 0.140, fwW);
      float roofNoiseAA = 1.0 - smoothstep(0.22, 0.65, fwW);
      float closeK = smoothstep(1.8, 7.5, uZoom); /* detail mikro PBR menguat mulus saat zoom dekat */
      bool isPartyWall = vFloor > 50.0;
      float effFloor = isPartyWall ? (vFloor - 100.0) : vFloor;
      if (isRoof > 0.5) {
        bldRoofSurf(seed, vInfo.y, isRoof, glass, marbleS, vWPos, fwW, ribAA, seamAA, roofNoiseAA, closeK, bCol, bumpH, pbrAO, pbrR, isZincR);
      } else if (marbleS) {
        vec2 jg = vec2(vUvW.x / 2.2, vUvW.y / 1.6); vec2 jf = abs(fract(jg) - 0.5); float jw = fwUv.y / 1.6 + fwUv.x / 2.2;
        vec4 wp = texture2D(uWallPBR, vUvW * 0.22);
        bCol *= (0.95 + 0.08 * wp.b) * (1.0 - 0.07 * (1.0 - smoothstep(0.47 - jw, 0.5, max(jf.x, jf.y))) * (1.0 - smoothstep(0.22, 0.42, jw)));
        bumpH = wp.r * 0.22 + wp.g * 0.15 * closeK; pbrR = 0.35 + 0.2 * wp.a;
      } else if (bWin.y > 0.0 && !isPartyWall) {
        // lantai dasar gedung > 18 m: etalase lebar / lobi double-height 5.6 m pada menara >= 28 m + garis bayangan kanopi
        float yb = vUvW.y - vMeta.w;
        float lobbyH = vInfo.w > 28.0 ? 5.6 : 4.6;
        bool store = (vInfo.w > 18.0 && yb < lobbyH && yb > 0.0) || (ruko && yb < 3.4 && yb > 0.0);
        vec2 cellSz = store ? vec2(vInfo.w > 28.0 ? 5.0 : 4.4, lobbyH) : vec2(bWin.x, effFloor);
        vec2 g = vec2(vUvW.x, store ? yb : vUvW.y) / cellSz; vec2 cid = floor(g); vec2 f = fract(g);
        vec2 fw = max(fwUv / cellSz, vec2(1e-4)); float aa = max(fw.x, fw.y); float lod = smoothstep(0.14, 0.33, aa);
        vec2 hw = store ? vec2(0.44, 0.38) : vec2(bWin.y, bWin.z) * 0.5;
        float lowB = step(vInfo.w, 8.0);
        float bBot = vInfo.w > 9.0 ? (vInfo.w > 18.0 ? lobbyH : 3.0) : mix(1.0, 0.65, lowB);
        float bTop = vInfo.w - mix(0.9, 0.35, lowB);
        float band = store ? 1.0 : smoothstep(bBot - fwYb, bBot + fwYb, yb) * (1.0 - smoothstep(bTop - fwYb, bTop + fwYb, vUvW.y));
        vec2 m2 = vec2(bldBoxPulse(g.x, 2.0 * hw.x, fw.x), bldBoxPulse(g.y, 2.0 * hw.y, fw.y));
        /* Analytical pixel-footprint filtering (bldBoxPulse) eliminates periodic window moire across pan/zoom while keeping crisp floor bands. */
        float farDet = 1.0;
        float lodX = smoothstep(0.16, 0.42, fw.x), lodY = smoothstep(0.16, 0.42, fw.y);
        float farDetA = 1.0;
        winMask = mix(m2.x, 2.0*hw.x, lodX) * mix(m2.y, 2.0*hw.y, lodY) * band;
        if (!store) bldMacroBands(vInfo.w, yb, vUvW.x, effFloor, fwUv, lodX, lodY, band, bCol);
        /* sedikit kemiringan normal per panel kaca (±1,5°): dipadamkan penuh sebelum sub-piksel agar nol shimmer kilap saat zoom out! */
        paneTilt = (vec2(hash12(cid * 1.9 + seed * 3.1), hash12(cid * 4.3 + seed * 7.7)) - 0.5) * (glass > 0.5 ? 0.040 : 0.024) * (1.0 - smoothstep(0.04, 0.16, aa)) * farDet;
        /* ruko: rolling door seng bergelombang dengan Nyquist AA */
        if (store && ruko && hash12(cid + seed * 5.1) < mix(0.25, 0.8, uNight)) {
          float dm = m2.x * m2.y;
          float rollRib = mix(0.5, smoothstep(0.5 - fwYb * 8.0, 0.5 + fwYb * 8.0, fract(yb * 8.0)), 1.0 - smoothstep(0.025, 0.075, fwYb));
          bCol = mix(bCol, srgb(mix(vec3(0.5,0.53,0.55), vec3(0.36,0.45,0.55), step(0.7, hash12(cid * 3.3 + seed)))) * (0.78 + 0.22 * rollRib), dm * (1.0 - lod) * farDet);
          winMask = 0.0;
        }
        if (store) { float cnF = fwYb; bCol *= 1.0 - 0.34 * mix(1.0 - smoothstep(0.0, 0.28 + cnF, abs(yb - 4.45)), 0.56 * 0.5, smoothstep(0.10, 0.32, cnF)); }
        /* Analytical pixel-footprint spandrel & pilaster (energy-conserving parity with overview proxy bldLod2) */
        float spRaw = bldBoxPulse(g.y + 0.5, 0.22, fw.y);
        float spandrel = mix(spRaw, 0.22, lodY) * band * farDetA;
        float pilCoord = vUvW.x / max(cellSz.x * 2.0, 5.2);
        float pilFw = max(fwUv.x / max(cellSz.x * 2.0, 5.2), 1e-4);
        float pilRaw = bldBoxPulse(pilCoord, 0.16, pilFw);
        float pilaster = mix(pilRaw, 0.16, smoothstep(0.16, 0.42, pilFw)) * band * farDetA;
        bCol *= (1.0 - 0.20 * spandrel) * (1.0 - 0.12 * pilaster);
        /* Pita mekanikal/cornice atas & gradasi kedalaman vertikal biar menara gak terasa kosong/flat */
        float hFracB = clamp(yb / max(vInfo.w - vMeta.w, 4.0), 0.0, 1.0);
        bCol *= mix(0.88, 1.03, hFracB);
        /* Shared Grade-A Jakarta Makro-Artikulasi v2 (identical function to bldLod2 so zoom-out causes zero tint/luma jump) */
        if (vInfo.w > 22.0 && !store && !marbleS) {
          bldMacroArtic(seed, vInfo.w, vMeta.w, yb, vUvW.x, effFloor, fwUv, normalize(vWN), normalize(vTan), bCol, winMask);
        }
        // ---- kusen menjorok (reveal) + bayangan matahari di dalamnya, dihitung di ruang tangent
        vec3 T = vTan * inversesqrt(max(dot(vTan, vTan), 1e-12)), N = vWN * inversesqrt(max(dot(vWN, vWN), 1e-12)), Bv = vec3(0.0,1.0,0.0);
        vec3 V = isOrthographic ? uCamBack : normalize(cameraPosition - vWPos);
        vec3 rd = -V; vec3 r = vec3(dot(rd,T), dot(rd,Bv), max(dot(rd,-N), 0.06));
        vec3 Lt = vec3(dot(uSunDir,T), dot(uSunDir,Bv), dot(uSunDir,N));
        vec2 half_ = hw * cellSz, pc = (f - 0.5) * cellSz;
        float dR = glass > 0.5 ? 0.08 : (store ? 0.20 : 0.34);
        vec2 pg = pc + r.xy / r.z * dR;
        vec2 pgEdge = half_ - abs(pg);
        float glassHit = smoothstep(-fwUv.x, fwUv.x, pgEdge.x) * smoothstep(-fwUv.y, fwUv.y, pgEdge.y);
        /* ANTI-FLICKER SMOOTH REVEAL & NYQUIST MULLIONS: smooth hitGlass over fwUv + fwidth-widened frame/mull/trans with energy conservation */
        float revFade = (1.0 - smoothstep(0.07, 0.24, aa)) * smoothstep(0.35, 0.75, m2.x * m2.y) * band;
        if (revFade > 0.01) {
          float revSide = (1.0 - glassHit) * revFade;
          if (revSide > 0.01) {
            float sxr = r.x < 0.0 ? -1.0 : 1.0, syr = r.y < 0.0 ? -1.0 : 1.0;
            float tx = (sxr * half_.x - pc.x) / (sxr * max(abs(r.x), 1e-4)), ty = (syr * half_.y - pc.y) / (syr * max(abs(r.y), 1e-4));
            vec3 nS = tx < ty ? -sxr * T : -syr * Bv;
            revealN = normalize(mix(N, nS, revSide * 0.65)); isReveal = revSide;
            winMask *= (1.0 - revSide); bCol *= mix(1.0, 0.86, revSide);
          }
          float revGlass = glassHit * revFade;
          if (revGlass > 0.01) {
            vec2 ps = pg + Lt.xy / max(Lt.z, 0.08) * dR;
            vec2 edgeS = half_ - abs(ps);
            float gSunS = smoothstep(-0.08 - fwU, 0.10 + fwU, min(edgeS.x, edgeS.y)) * smoothstep(0.0, 0.14, Lt.z);
            glassSun = mix(1.0, gSunS, revGlass);
            float fmFade = (1.0 - smoothstep(0.015, 0.045, fwU)) * revGlass;
            if (fmFade > 0.005) {
              float fwF = fwU * 1.25;
              float fW = max(0.040, fwF), mW = max(0.025, fwF), tW = max(0.020, fwF);
              float frame = (1.0 - smoothstep(fW * 0.55, fW * 1.35, min(pgEdge.x, pgEdge.y))) * min(1.0, 0.040 / fW);
              float mull = half_.x > 0.85 ? (1.0 - smoothstep(mW * 0.55, mW * 1.35, abs(pg.x))) * min(1.0, 0.025 / mW) : 0.0;
              float trans = (glass > 0.5 || half_.y > 0.9) ? (1.0 - smoothstep(tW * 0.55, tW * 1.35, abs(pg.y + half_.y * 0.18))) * min(1.0, 0.020 / tW) : 0.0;
              frameMask = max(max(frame, mull), trans * 0.85) * fmFade;
            }
          }
        }
        // ---- interior mapping v2 (3D parallax + 4x4 uInteriorAtlas + uniform-flow daytime fast-path!)
        float hh = uHour < 12.0 ? uHour + 24.0 : uHour;
        float _bKind = store ? 2.0 : ((glass > 0.5 || (vInfo.w > 32.0 && vInfo.y < 5.5)) ? 0.0 : ((vInfo.y > 5.5 && vInfo.y < 6.5 && vInfo.w < 12.0) ? 3.0 : 1.0));
        vec3 dayAmb = bldWindowDayAmb(glass, vInfo.w, glassSun);
        float _litRoom = 0.0;
        if (lod < 0.995) {
          vec2 _cellUv = clamp((pg + cellSz * 0.5) / cellSz, vec2(0.0), vec2(1.0));
          // Differentiate before fract, lobby changes and clamped parallax. Scale by this face's room size.
          interior = evalInteriorV2Occ(r, _cellUv, uvWDx / cellSz, uvWDy / cellSz, cellSz, cid, seed, vInfo.w, _bKind, uHour, uNight, lod, vBldgOcc, _litRoom);
          interior *= mix(0.65 + 0.35 * glassSun, 1.0, clamp(_litRoom * 1.4, 0.0, 1.0));
        }
        float _mStormS = smoothstep(0.10 + hash11(seed * 4.41) * 0.38, 0.34 + hash11(seed * 4.41) * 0.38, uStormDark);
        float _mDusk = max(max(uNight, _mStormS * 0.92), smoothstep(17.10, 17.90, hh) * (1.0 - smoothstep(29.70, 30.15, hh)));
        if (_mDusk > 0.005) {
          /* NYQUIST-SAFE ANTI-FLICKER MACRO NIGHT & STORM WINDOWS modulated by live building occupancy & evacuations! */
          vec3 _mNight = bldMacroNight(seed, _bKind, hh, _mStormS, vUvW, fwUv, cellSz.x, effFloor) * (0.28 + 1.05 * vBldgOcc.r) * vBldgOcc.a;
          interior = mix(interior, mix(dayAmb * 0.36, _mNight, _mDusk), lod);
        } else {
          interior = mix(interior, dayAmb * 0.36, lod);
        }
      } else if (isPartyWall && isRoof < 0.5) {
        // Blind party wall (abutting neighbor lot): zero windows, analytical Nyquist-safe plaster joint
        float ybP = max(0.0, vUvW.y - vMeta.w);
        float pFl = max(effFloor, 2.6);
        float pSeam = bldBoxPulse(ybP / pFl, 0.055, max(fwUv.y / pFl, 1e-4));
        bCol *= 0.96 * (1.0 - 0.06 * pSeam);
      }
      // Smooth continuous multi-scale wall PBR (uniform-flow texture reads + fast 2-octave grime)
      if (isRoof < 0.5 && !marbleS) {
        vec4 wp1 = texture2D(uWallPBR, vUvW * 0.16 + vec2(seed * 0.11, 0.0));
        float wallM0 = 1.0 - winMask;
        float zDet = smoothstep(0.55, 1.25, uPpm);
        float aoVal = wp1.b;
        float rVal = wp1.a;
        if (zDet > 0.005) {
          vec4 wp2 = texture2D(uWallPBR, vUvW * 0.72 + vec2(0.0, seed * 0.17));
          vec4 wp3 = closeK > 0.01 ? texture2D(uWallPBR, vUvW * 2.25) : wp2;
          aoVal = mix(wp1.b, mix(wp1.b, wp2.b * 0.7 + wp3.b * 0.3, 0.35 + 0.45 * closeK), zDet);
          rVal = mix(wp1.a, wp2.a * 0.55 + wp3.a * 0.45, (0.3 + 0.5 * closeK) * zDet);
          bumpH = (wp1.r * 0.42 + wp2.r * 0.38 + wp3.g * (0.22 + 0.38 * closeK)) * wallM0 * (1.0 - uCel * 0.92) * smoothstep(0.72, 1.35, uPpm);
        }
        pbrAO = mix(1.0, aoVal, wallM0 * 0.85 * (1.0 - uCel * 0.90));
        pbrR = rVal;
        bCol *= pbrAO;
        float _tsH = mix(1.25, 0.65, uCel);
        float _tsAA = smoothstep(1.4, 3.2, _tsH / max(fwYb, 1e-3));
        float topShade = 1.0 - mix(0.28, 0.34, uCel) * (1.0 - smoothstep(0.0, _tsH + fwYb * 1.8, vInfo.w - vUvW.y)) * _tsAA;
        bCol *= mix(1.0, topShade, wallM0);
        if (zDet > 0.005) {
          float _ybW = max(0.0, vUvW.y - vMeta.w);
          float _ageW = hash11(seed * 73.1 + 0.41) * mix(1.0, 0.42, smoothstep(26.0, 58.0, vInfo.w));
          /* Layer 6 Jakarta Tropical Weathering: parapet runoff, window-sill AC drips, basal capillary dampness, & sun-faded plaster */
          float streak = smoothstep(0.46, 0.86, vnoise(vec2(vUvW.x * 0.62, seed * 3.7))) * (1.0 - smoothstep(0.0, 5.5 + 3.5 * hash11(seed), vInfo.w - vUvW.y));
          float _sillS = max(bWin.x, 1.8);
          float _sillCol = bldBoxPulse(vUvW.x / _sillS + 0.22, 0.26, max(fwUv.x / _sillS, 1e-4));
          float _sillDrop = (1.0 - smoothstep(0.0, 0.42, fract(_ybW / max(effFloor, 2.8)))) * _sillCol * smoothstep(0.32, 0.88, _ageW) * (isPartyWall ? 0.0 : 1.0);
          vec2 _gpW = vec2(vUvW.x * 0.14, vUvW.y * 0.07) + seed;
          float grime = smoothstep(0.54, 0.90, vnoise(_gpW) * 0.68 + vnoise(_gpW * 2.1) * 0.32) * (0.24 + 0.20 * _ageW);
          float splash = (1.0 - smoothstep(0.14, 1.55 + 0.55 * _ageW, _ybW)) * (0.65 + 0.35 * vnoise(vec2(vUvW.x * 0.55, seed * 2.1)));
          float _dampAlgae = splash * smoothstep(0.35, 0.85, _ageW) * 0.14;
          /* Sun-bleached paint fading & patchy repaint on older mid/low-rise plaster walls */
          float _fadeK = smoothstep(0.52, 0.94, _ageW) * smoothstep(2.2, 8.5, _ybW) * wallM0 * (1.0 - glass) * 0.16;
          float _lumaW = dot(bCol, vec3(0.2126, 0.7152, 0.0722));
          bCol = mix(bCol, vec3(_lumaW * 1.06), _fadeK * zDet * (1.0 - uCel));
          bCol = mix(bCol, bCol * vec3(0.84, 0.90, 0.80), _dampAlgae * wallM0 * zDet * (1.0 - uCel));
          bCol *= 1.0 - (0.12 * max(max(streak, grime), _sillDrop * 0.55) * wallM0 + 0.11 * splash) * (1.0 - uCel * 0.88) * zDet;
          pbrR = clamp(pbrR + (0.06 * _fadeK + 0.08 * grime) * zDet, 0.12, 0.98);
        }
        float _bBev = archBevelMask(vWN, uZoom) * wallM0 * (1.0 - uCel);
        bCol *= (1.0 + 0.025 * _bBev);
        pbrR = clamp(pbrR - 0.04 * _bBev, 0.16, 0.98);
      }
      /* Zoom-invariant typology layer (macro colors & metalness stay consistent across ALL zooms; ONLY sub-pixel mortar/seams fade via fwidth!) */
      float mRough = -1.0, mMetal = 0.0;
      if (isRoof < 0.5 && !marbleS && glass < 0.5 && uSrcMode < 0.01) {
        bldWallTypology(seed, vInfo.y, vInfo.w, vMeta.w, vUvW, fwU, ruko, bCol, winMask, bumpH, mRough, mMetal);
      }
      float aoW = isRoof > 0.5 ? 1.0 : mix(0.78, 1.0, 1.0 - exp(-vWPos.y / 4.2));
      /* 6 warna kaca curtain wall Grade-A Jakarta (safir biru, zamrud teal, perak gletser, perunggu asap, biru kobalt, platinum!) */
      vec3 glassC = bldGlassTint(seed, glass);
      vec3 fcol = mix(bCol, glassC, winMask);
      if (uSrcMode > 0.0) { fcol = mix(fcol, srgb(srcCol(vMeta.y)), 0.72 * uSrcMode); winMask *= 1.0 - uSrcMode; interior *= 1.0 - uSrcMode; }
      fcol = mix(fcol, srgb(glass > 0.5 ? vec3(0.42,0.46,0.51) : vec3(0.74,0.70,0.64)), frameMask * winMask);
      #ifdef DAMAGE_ENVELOPE
      gDamageWin = winMask * (1.0 - frameMask); gDamageFacade = 1.0;
      #endif
      ${CEL_BUILDING_GLSL}
      vec4 _wLutB = (uRainOn >= 0.005 || uWet >= 0.005 || uOvercast >= 0.02) ? sampleWeatherLUT(vWPos.xz) : vec4(0.0);
      float _wBld = (uRainOn < 0.005 && uWet < 0.005 && uOvercast < 0.50) ? 0.0 : (uWeatherLUTOn > 0.5 ? _wLutB.g : wetAt(vWPos.xz));
      /* Atap, fasad, & kaca bangunan di bawah awan hujan langsung tampak lembap & menggelap alami sementara blok kering sebelahnya tetap cerah! */
      diffuseColor.rgb = fcol * aoW * (1.0 - mix(0.22, 0.28, step(0.5, isRoof)) * _wBld * (1.0 - winMask)) * (1.0 - 0.08 * _wBld * winMask * (1.0 - frameMask));`);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {
        /* Uniform-flow screen derivatives + smooth overview fadeout (uZoom 0.68..1.55) -> ZERO bump/reveal normal aliasing saat zoom out! */
        vec2 dBump = clamp(vec2(dFdx(bumpH), dFdy(bumpH)), vec2(-0.09), vec2(0.09));
        float nFade = smoothstep(0.68, 1.50, uZoom);
        if (nFade > 0.005) {
          vec3 baseN = normal;
          float bk = (isRoof > 1.5 ? 0.056 : 0.034) * (0.38 + 0.62 * closeK) * (1.0 - smoothstep(0.035, 0.16, fwU)) * (1.0 - uCel * 0.88) * smoothstep(0.0, 0.35, 1.0 - winMask) * smoothstep(0.68, 1.60, uZoom);
          vec3 wallN = bumpN(-vViewPosition, baseN, dBump * bk * 12.0, faceDirection);
          vec3 pN = normalize(vWN + vTan * (paneTilt.x * 0.50) + vec3(0.0, 1.0, 0.0) * (paneTilt.y * 0.50));
          vec3 glassN = normalize((viewMatrix * vec4(pN, 0.0)).xyz);
          vec3 outN = normalize(mix(wallN, glassN, clamp(winMask * (1.0 - frameMask) * nFade, 0.0, 1.0)));
          if (isReveal > 0.01 && dot(revealN, revealN) > 1e-6) {
            outN = normalize(mix(outN, normalize((viewMatrix * vec4(revealN, 0.0)).xyz), clamp(isReveal * nFade, 0.0, 1.0)));
          }
          normal = outN;
        }
      }`);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <opaque_fragment>', `float dayK = clamp(length(uSunCol) * 0.8, 0.0, 1.0);
      outgoingLight *= mix(1.0, mix(0.68, 1.0, glassSun), winMask * (1.0 - frameMask) * dayK);
      #include <opaque_fragment>`);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      float baseR = isRoof > 1.5 ? mix(0.36, 0.60, pbrR) : mix(0.72, 0.92, pbrR);
      if (isZincR > 0.5) baseR = mix(0.28, 0.60, pbrR);
      /* [UNIFIED TOKSVIG OVERVIEW PBR AA] Subtle anti-shimmer AA while preserving reflective glass, marble, ACP & metal life across all zooms! */
      float tokR = (1.0 - smoothstep(0.32, 1.25, uPpm)) * 0.14;
      float _farB = 1.0 - smoothstep(0.35, 1.15, uZoom);
      roughnessFactor = mix(baseR, mix(0.08, 0.04, glass) + tokR, winMask * (1.0 - frameMask * 0.65));
      roughnessFactor = mix(roughnessFactor, max(roughnessFactor, mix(0.16, 0.30, 1.0 - glass)), _farB * winMask * 0.55);
      if (marbleS) roughnessFactor = mix(0.20 + 0.16 * pbrR, 0.36, _farB * 0.50);
      if (mRough >= 0.0) roughnessFactor = mix(roughnessFactor, mRough + (pbrR - 0.5) * 0.1, 1.0 - winMask);
      /* Gentle overview smoothing for roofs & walls without erasing metallic/ACP contrast */
      if (isRoof > 0.5) roughnessFactor = mix(roughnessFactor, max(roughnessFactor, isZincR > 0.5 ? 0.38 : 0.56), _farB * 0.55);
      else roughnessFactor = mix(roughnessFactor, max(roughnessFactor, mix(0.36, 0.74, 1.0 - mMetal)), _farB * (1.0 - winMask) * 0.48);
      /* Roughness basah fisik: hanya dieksekusi saat permukaan benar-benar basah (_wBld > 0.005), 0 fetch / 0 vnoise di hari cerah! */
      if (_wBld > 0.005) {
        float _wRainB = uRainOn < 0.005 ? 0.0 : (uWeatherLUTOn > 0.5 ? _wLutB.b * 2.0 : rainAt(vWPos.xz));
        float _wRoughTgt = isZincR > 0.5 ? mix(0.22, 0.28, _wRainB) : (isRoof > 0.5 ? mix(0.28, 0.34, _wRainB) : 0.38);
        roughnessFactor = mix(roughnessFactor, min(roughnessFactor, _wRoughTgt), _wBld * (1.0 - winMask) * (isRoof > 0.5 ? 0.78 : 0.58));
        if (winMask > 0.005) {
          float _wGlassStreak = _wRainB > 0.005 ? (0.5 + 0.5 * vnoise(vec2(vUvW.x * 1.8, vUvW.y * 0.35 - uTime * 0.85))) : 0.5;
          float _wGlassTgt = mix(0.035, 0.115, _wRainB * _wGlassStreak);
          roughnessFactor = mix(roughnessFactor, _wGlassTgt, _wBld * winMask * (1.0 - frameMask) * (1.0 - _farB * 0.65) * 0.72);
          roughnessFactor = mix(roughnessFactor, min(roughnessFactor, 0.28), _wBld * winMask * frameMask * 0.60);
        }
      }`);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      /* Kaca arsitektural adalah dielektrik (F0 ~0.04..0.08, BUKAN logam 0.76!); hanya ACP & atap seng yang metalik */
      metalnessFactor = max(max(winMask * (0.04 + glass * 0.06), mMetal * (1.0 - winMask)), isZincR * 0.54);`);
    /* Kaca, genteng, & atap basah konservatif energi: diredam oleh skyOccAt(vWPos.xz) di bawah awan hujan agar atap & menara tidak silau putih! */
    sh.fragmentShader = rep(sh.fragmentShader, '#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      #if defined( RE_IndirectSpecular )
      {
        float _bOv = (uRainOn < 0.005 && uWet < 0.005 && uOvercast < 0.02) ? 0.0 : (uWeatherLUTOn > 0.5 ? max(uOvercast * 0.90, _wLutB.a) : overcastAt(vWPos.xz));
        float _bSkyOcc = mix(1.0, 0.44, clamp(_bOv, 0.0, 1.0));
        if (winMask > 0.005 || isRoof > 1.5 || isZincR > 0.5 || marbleS || mMetal > 0.25) {
          float ndvG = clamp(dot(geometryNormal, geometryViewDir), 0.0, 1.0);
          float fresG = 0.10 + 0.90 * pow(1.0 - ndvG, 3.2);
          float _specZoomK = (1.0 - smoothstep(0.10, 0.32, fwU * 0.42)) * smoothstep(0.32, 1.05, uZoom);
          float roofSpec = bldRoofSkySpec(isRoof, isZincR) * 1.45 * fresG * (0.45 + 0.55 * _specZoomK) * (1.0 - uCel * 0.75);
          float matSpec = (marbleS ? 0.36 : mMetal * 0.52) * (1.0 - winMask) * fresG * (0.50 + 0.50 * _specZoomK) * (1.0 - uCel * 0.75);
          float _winBoost = 0.0;
          if (winMask > 0.005) {
            float _aoReflG = mix(0.54 + 0.46 * textureLod(uHeightTex, mapUV(vWPos), 0.0).b, 1.0, smoothstep(14.0, 58.0, vWPos.y));
            _winBoost = winMask * (1.0 - frameMask) * (0.42 + 0.68 * glass) * (0.46 + 0.72 * fresG) * (0.64 + 0.36 * _specZoomK) * _aoReflG;
          }
          radiance *= clamp(1.0 + (_winBoost + roofSpec + matSpec) * _bSkyOcc, 1.0, 2.05);
        }
        if (_wBld > 0.005) radiance *= mix(1.0, 1.24, _wBld * (1.0 - winMask) * _bSkyOcc);
      }
      #endif`);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <aomap_fragment>', `#include <aomap_fragment>
      /* Kilau spekular matahari (Fresnel Glint kaca) & Raking Light seluruh Time-of-Day DIGERBANG bayangan nyata (_litB) & transmisi awan (_sunTrans) -> NOL glint palsu di tengah hujan! */
      { vec3 _V = normalize(vViewPosition), _N = normalize(normal), _Lv = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
        vec3 _H = normalize(_V + _Lv);
        float _ndH = max(dot(_N, _H), 0.0);
        float _albLb = max(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)), 0.04);
        /* Strict shadow-gated (_stylSh) solar specular -> zero fake sun glints on shadowed roofs/walls facing fillL! */
        float _litB = smoothstep(0.02, 0.22, dot(reflectedLight.directDiffuse, vec3(0.2126, 0.7152, 0.0722)) / _albLb) * _stylSh * _sunTrans;
        /* Matahari rendah (pagi Timur & sore Barat) -> Kaplanyan specVar Blinn-Phong AA + energy-conserving gain mencegah fireflies HDR! */
        float _lowSunB = (1.0 - smoothstep(0.18, 0.60, uSunDir.y)) * smoothstep(0.01, 0.08, uSunDir.y) * (1.0 - uMoonK) * (1.0 - uOvercast * 0.72) * _sunTrans;
        vec3 _dNdx = dFdx(_N), _dNdy = dFdy(_N);
        float _specVar = clamp(dot(_dNdx, _dNdx) + dot(_dNdy, _dNdy), 0.0, 0.5);
        float _spFade = 1.0 - smoothstep(0.06, 0.22, fwU * 0.48);
        float _spZ = smoothstep(0.35, 1.15, uZoom);
        float _spK = _spFade * _spZ;
        float _spExp0 = mix(20.0, mix(42.0, 118.0, glass), _spK);
        float _spExp = _spExp0 / (1.0 + _spExp0 * _specVar * 2.4);
        float _spGain = (_spExp + 2.0) / (_spExp0 + 2.0);
        float _spG = (pow(_ndH, _spExp) * _spGain * (1.45 + _lowSunB * 1.45) * (0.34 + 0.66 * _spK) + pow(_ndH, 16.0) * (0.32 + _lowSunB * 0.34) * (0.62 + 0.38 * _spZ)) * winMask * (1.0 - frameMask);
        float _spR = bldRoofGlint(isRoof, isZincR, _ndH, _specVar, ribAA, _spZ);
        vec3 _glintC = mix(uSunCol * (1.42 + _lowSunB * 0.44), uSunCol * 1.24 + uSkyHorCol * 0.16, uMoonK);
        float _fresRim = pow(1.0 - clamp(dot(_N, _V), 0.0, 1.0), 2.4);
        float _hTop = smoothstep(0.28, 1.0, clamp(vUvW.y / max(vInfo.w, 3.0), 0.0, 1.0));
        float _sunSide = smoothstep(0.04, 0.50, dot(_N, _Lv));
        float _varDamp = 1.0 / (1.0 + _specVar * 6.0);
        /* Material-aware smoothness mask + SINGLE _litB gating (fixes prior double _litB*_litB attenuation!) */
        float _matSmooth = clamp(1.0 - roughnessFactor, 0.05, 0.95);
        float _glassSun = winMask * (1.0 - frameMask) * _sunSide * (0.38 + 0.66 * glass) * (0.40 + 0.60 * _fresRim) * pow(_ndH, 4.5) * (1.0 + _lowSunB * 1.05) * (0.60 + 0.40 * _spZ) * (1.0 - uCel * 0.70) * _varDamp;
        float _opaqueSp = bldOpaqueSpec(isRoof, marbleS, mMetal, winMask, _spR, _fresRim, _hTop, _ndH, _sunSide, _matSmooth, _lowSunB, _spZ, _varDamp);
        vec3 _spAddB = _glintC * (_spG * (0.62 + 0.72 * glass) + _glassSun * 0.74 + _opaqueSp) * _litB * (1.0 - uCel * 0.65);
        /* Gentle specular headroom compression lets genuine glass/metal/marble sun glints kiss bloom cleanly without clipping! */
        reflectedLight.directSpecular += _spAddB / (vec3(1.0) + _spAddB * 0.16);
        /* Directional architectural raking light on sunlit vertical facades (strictly shadow-gated by _litB & _sunSide -> crisp dimensional relief without bleaching!) */
        float _rakingK = _litB * bldRakingK(isRoof, winMask, _sunSide, _lowSunB);
        reflectedLight.directDiffuse += diffuseColor.rgb * uSunCol * _rakingK; }
      /* Wet stone/roof surfaces reflect MORE sheen when hit by sunbreaks/moonlight (_sunTrans already gates overcast direct sun!) */
      reflectedLight.directSpecular *= mix(1.0, 1.24, _wBld * (1.0 - winMask) * _sunTrans) * mix(1.0, 0.78, uNight * (1.0 - winMask));`);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      /* Hukum Fresnel Transmisi + Shadow-Gated Daytime Interior (shaded windows never emit flat unshadowed daytime glow!) */
      float _ndvInt = clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
      float _cityDarkB = max(uNight, uStormDark * 0.90);
      float _dayShGate = mix(0.42, 1.0, clamp(_stylSh * _sunTrans, 0.0, 1.0));
      float _transInt = mix((0.45 + 0.55 * _ndvInt) * _dayShGate, 1.0, _cityDarkB);
      totalEmissiveRadiance += interior * winMask * (1.0 - 0.18 * glass * (1.0 - _cityDarkB)) * _transInt;
      /* LAMPU DEKORATIF ARSITEKTURAL SE-KOTA MALAM & BADAI GELAP (dilewati 100% di siang cerah!) */
      if (isRoof < 0.5 && (_cityDarkB > 0.005 || uHour > 17.0 || uHour < 6.2)) totalEmissiveRadiance += bldDecorNight(seed, vInfo.w, vUvW.y - vMeta.w, vUvW, fwUv, fwYb, ruko, winMask, diffuseColor.rgb);
      if (_cityDarkB > 0.005 && (marbleS || (vInfo.y > 3.15 && vInfo.y < 3.35 && isRoof < 0.5))) totalEmissiveRadiance += _cityDarkB * (1.0 - winMask) * floodLight(normalize((vec4(normal, 0.0) * viewMatrix).xyz), vWPos, diffuseColor.rgb);
      totalEmissiveRadiance = min(totalEmissiveRadiance, vec3(1.18));`);
  });
}

  Object.assign(ctx, {
    buildingMat
  });
}
