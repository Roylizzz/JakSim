import { flowerKit } from './street-lots.js';
import * as THREE from 'three';
import { mkOfficialLogoMat, mountLogoOnFrame } from './official-logos.js';

/**
 * MULTI-BRAND JAKARTA SPBU ARCHITECTURAL SUITE + REAL TRAFFIC.JS NPC DOCKING SYSTEM
 * ---------------------------------------------------------------------------------
 * 1) Builds 29 authentic, richly varied SPBU complexes across Jakarta Pusat, Barat & Selatan:
 *    - 4 Real Brands: Pertamina Pasti Prima (16 sites), Shell (10 real OSM sites),
 *      BP-AKR (Tomang Raya w521437857), & VIVO (Cideng w1317971455 & Tendean w1317971450).
 *    - Zero cookie-cutter cloning: every SPBU carries a curated combination of real Jakarta
 *      complimentary buildings & props:
 *        * Minimarket / Cafe: Alfamart, FamilyMart, Indomaret Point, Bright Store,
 *          Shell Select / Deli2Go, KFC Shell Mampang, or Wild Bean Cafe / TUKU!
 *        * Musholla SPBU (cream-emerald tiled pavilion with pitched Tajug roof or dome,
 *          wudhu ablution alcove, warm lantern & backlit "MUSHOLLA" sign)
 *        * Restroom / Toilet Umum (separate tiled wing, louver vents, backlit M/F sign)
 *        * Kios Isi Angin Nitrogen & Tambal Ban (green canopy, compressor tank, gauge post)
 *        * ATM Center Gallery (BCA · BRI · MANDIRI · BNI backlit kiosk)
 *        * SPKLU EV Fast-Charging Bay (green EV stall + twin glowing cyan pedestals)
 *        * Forecourt Micro-Details: Tangki Pendam underground tank pit (4 steel manholes +
 *          safety rail + orange cones), dual-hose dispensers with backlit price screens,
 *          lubricant oil racks, red APAR cylinders + fire sand buckets, crash bollards,
 *          trash bins, & glowing "MASUK" / "KELUAR" directional driveway signs!
 * 2) ZERO FAKE SHOEBOX VEHICLES!
 *    Exposes `ctx.SPBU_DOCKS` so `src/sim/traffic.js` diverts REAL sculpted `traffic-models.js`
 *    NPC cars, Blue Bird taxis, and motorcycles off the adjacent road edge into the pump bays,
 *    queues them physically with glowing brake lights, stops them for fueling attended by
 *    brand-uniformed `petugas SPBU` (red Pertamina / yellow Shell / green BP / blue VIVO),
 *    then smoothly merges them back out onto live Jakarta traffic!
 */
export function initSpbuPertaminaSim(ctx) {
  const { frame, hipOBB } = ctx.LK;
  const {
    LMK, REC, ROADS, addDet, archGlassPBR, archSolidPBR, box, cyl,
    lbGlow, matAndesite, matWhiteClean, mkArchSign, obbOf, orient,
    patch, pts2, putArchSign, rep, scene, spbuBlu, spbuRed, spbuYel,
    toXZ, woodLM,
  } = ctx;

  /* ---------- Brand & Complimentary PBR Materials ---------- */
  const matPertRed   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd42229, roughness: 0.34, metalness: 0.16 }), 'spPertR', { scale: 0.38, wetK: 0.16 });
  const matPertBlue  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x10519c, roughness: 0.36, metalness: 0.18 }), 'spPertB', { scale: 0.38, wetK: 0.16 });
  const matPertGreen = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2e8f3c, roughness: 0.40, metalness: 0.14 }), 'spPertG', { scale: 0.40, wetK: 0.18 });
  const matShellYel  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xf7c600, roughness: 0.32, metalness: 0.14 }), 'spShlY',  { scale: 0.38, wetK: 0.14 });
  const matBpGreen   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x008e3a, roughness: 0.36, metalness: 0.16 }), 'spBpG',   { scale: 0.38, wetK: 0.16 });
  const matBpSun     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe6d416, roughness: 0.34, metalness: 0.14 }), 'spBpY',   { scale: 0.38, wetK: 0.14 });
  const matVivoBlue  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x0a66c2, roughness: 0.34, metalness: 0.18 }), 'spVivB',  { scale: 0.38, wetK: 0.16 });
  const matVivoCyan  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1ea8e0, roughness: 0.34, metalness: 0.18 }), 'spVivC',  { scale: 0.38, wetK: 0.16 });
  const matFamGreen  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x18a34a, roughness: 0.38, metalness: 0.12 }), 'spFamG',  { scale: 0.38, wetK: 0.16 });
  const matMushCream = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xede4d0, roughness: 0.48, metalness: 0.04 }), 'spMushC', { scale: 0.34, wetK: 0.20 });
  const matMushRoof  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1f6b47, roughness: 0.44, metalness: 0.22 }), 'spMushR', { scale: 0.36, wetK: 0.18 });
  const matRestTile  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xdce4ec, roughness: 0.44, metalness: 0.08 }), 'spRstT',  { scale: 0.36, wetK: 0.18 });
  const matApron     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x5c626a, roughness: 0.84, metalness: 0.02 }), 'spApron', { scale: 0.28, wetK: 0.36, floodK: 0.55 });
  const matCurb      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb2b7be, roughness: 0.78, metalness: 0.02 }), 'spCurb',  { scale: 0.36, wetK: 0.24 });
  const matSteel     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.44, metalness: 0.56 }), 'spSteel', { scale: 0.44, wetK: 0.18 });
  const matSilver    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc9d0d8, roughness: 0.32, metalness: 0.64 }), 'spSlv',   { scale: 0.36, wetK: 0.16 });
  const matConeOrg   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xf26419, roughness: 0.44, metalness: 0.06 }), 'spConeO', { scale: 0.44, wetK: 0.14 });
  const matGold      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd9ae3e, roughness: 0.28, metalness: 0.78 }), 'spGold',  { scale: 0.42, wetK: 0.12 });
  const matSolarPv   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x16263f, roughness: 0.16, metalness: 0.62 }), 'spSolar', { scale: 0.25, wetK: 0.12 });
  const matTurf      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3b7a38, roughness: 0.88, metalness: 0.01 }), 'spTurf',  { scale: 0.30, wetK: 0.28 });
  const matShopGlass = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x2c4b64, roughness: 0.06, metalness: 0.14 }), 'spShopG', { floorH: 3.4, bayW: 1.8, envBoost: 1.85, nightLit: 3.60 });

  const mkNightLed = (opts, colVec, dayV, nightV, e1 = 0.52) => {
    const m = new THREE.MeshStandardMaterial(opts);
    m.userData.uni = {
      uNightEmiCol: { value: new THREE.Vector3(...colVec) },
      uNightEmiRange: { value: new THREE.Vector4(dayV, nightV, 0.02, e1) },
    };
    return patch(m, 'nightEmi_shared', sh => {
      sh.fragmentShader = rep(sh.fragmentShader, '#include <common>', '#include <common>\nuniform vec3 uNightEmiCol;\nuniform vec4 uNightEmiRange;');
      sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += uNightEmiCol * (uNightEmiRange.x + uNightEmiRange.y * smoothstep(uNightEmiRange.z, uNightEmiRange.w, uNight));`);
    });
  };
  const matCanopyLed = mkNightLed({ color: 0xffffff, roughness: 0.16, emissive: 0xfff8ec, emissiveIntensity: 0.32 }, [1.15, 1.10, 1.02], 0.28, 3.8, 0.52);
  const matEvLed     = mkNightLed({ color: 0x8ef6ff, roughness: 0.16, emissive: 0x24d6ee, emissiveIntensity: 0.36 }, [0.28, 1.65, 2.05], 0.30, 3.2, 0.52);
  const matWarmPorch = mkNightLed({ color: 0xffe4b0, roughness: 0.18, emissive: 0xffc055, emissiveIntensity: 0.24 }, [1.85, 1.32, 0.62], 0.14, 3.1, 0.52);
  const matFloodLed  = mkNightLed({ color: 0xfffaf0, roughness: 0.15, emissive: 0xfff2d6, emissiveIntensity: 0.25 }, [1.45, 1.38, 1.22], 0.12, 4.2, 0.50);

  /* ---------- Official & Authentic Brand Fascia + Price Totem Textures ---------- */
  const logoPertCanopy = mkOfficialLogoMat(ctx, 'pertamina', {
    mode: 'fascia', bg: '#ffffff', accent: '#d42229', wPx: 512, hPx: 144, padX: 0.10, padY: 0.14, nightGain: 1.65,
  });
  const logoPertRedBand = mkOfficialLogoMat(ctx, 'pertamina', {
    mode: 'badge-text', bg: '#d42229', fg: '#ffffff', title: 'PASTI PRIMA', sub: 'PERTAMINA · 24 JAM',
    accent: '#10519c', invertDarkToWhite: true, badgeFrac: 0.30, wPx: 512, hPx: 144, nightGain: 1.70,
  });
  const logoShellCanopy = mkArchSign(512, 144, 'spShellCan', (c, w, h) => {
    c.fillStyle = '#f7c600'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#dd1d21'; c.fillRect(0, h - 22, w, 22);
    /* Shell Pectin Emblem */
    c.save(); c.translate(108, 66);
    c.fillStyle = '#dd1d21';
    c.beginPath(); c.arc(0, 0, 44, Math.PI, 0, false); c.lineTo(28, 38); c.lineTo(-28, 38); c.closePath(); c.fill();
    c.fillStyle = '#f7c600';
    c.beginPath(); c.arc(0, 2, 32, Math.PI, 0, false); c.lineTo(18, 28); c.lineTo(-18, 28); c.closePath(); c.fill();
    c.strokeStyle = '#dd1d21'; c.lineWidth = 4;
    for (let a = -0.8; a <= 0.81; a += 0.4) { c.beginPath(); c.moveTo(0, 28); c.lineTo(Math.sin(a) * 34, -Math.cos(a) * 32); c.stroke(); }
    c.restore();
    c.fillStyle = '#1b1d22'; c.font = '900 58px "Helvetica Neue", Arial, sans-serif';
    c.textAlign = 'left'; c.textBaseline = 'middle';
    c.fillText('SHELL', 176, 62);
    c.fillStyle = '#dd1d21'; c.font = '800 22px "Helvetica Neue", Arial, sans-serif';
    c.fillText('V-POWER · SHELL SELECT', 178, 102);
  }, 'vec3(1.0, 0.96, 0.82)', 1.65);
  logoShellCanopy.side = THREE.FrontSide;

  const logoBpCanopy = mkArchSign(512, 144, 'spBpCan', (c, w, h) => {
    c.fillStyle = '#008e3a'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#e6d416'; c.fillRect(0, h - 18, w, 18);
    /* BP Helios Sunburst */
    c.save(); c.translate(96, 64);
    for (let k = 0; k < 12; k++) {
      c.rotate(Math.PI / 6);
      c.fillStyle = k % 2 ? '#e6d416' : '#7ac943';
      c.beginPath(); c.moveTo(0, -10); c.lineTo(8, -42); c.lineTo(-8, -42); c.closePath(); c.fill();
    }
    c.fillStyle = '#ffffff'; c.beginPath(); c.arc(0, 0, 14, 0, Math.PI * 2); c.fill();
    c.restore();
    c.fillStyle = '#ffffff'; c.font = '900 62px "Helvetica Neue", Arial, sans-serif';
    c.textAlign = 'left'; c.textBaseline = 'middle';
    c.fillText('bp', 158, 58);
    c.fillStyle = '#e6d416'; c.font = '800 24px "Helvetica Neue", Arial, sans-serif';
    c.fillText('ULTIMATE · ACTIVE TECHNOLOGY', 158, 102);
  }, 'vec3(0.92, 1.0, 0.86)', 1.65);
  logoBpCanopy.side = THREE.FrontSide;

  const logoVivoCanopy = mkArchSign(512, 144, 'spVivoCan', (c, w, h) => {
    c.fillStyle = '#0a66c2'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#1ea8e0'; c.fillRect(0, h - 20, w, 20);
    c.fillStyle = '#ffffff'; c.font = '900 66px "Helvetica Neue", Arial, sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('VIVO', w * 0.5, 58);
    c.fillStyle = '#dbeafe'; c.font = '800 22px "Helvetica Neue", Arial, sans-serif';
    c.fillText('SPBU REVVO 90 · 92 · 95', w * 0.5, 104);
  }, 'vec3(0.86, 0.96, 1.0)', 1.65);
  logoVivoCanopy.side = THREE.FrontSide;

  /* Brand Digital Price Totems */
  const mkPriceTotem = (key, bg, hdrBg, hdrFg, title, sub, rows) => {
    const m = mkArchSign(384, 768, key, (c, w, h) => {
      c.fillStyle = bg; c.fillRect(0, 0, w, h);
      c.fillStyle = hdrBg; c.fillRect(16, 18, w - 32, 148);
      c.fillStyle = hdrFg; c.font = '900 48px "Helvetica Neue", Arial, sans-serif';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(title, w * 0.5, 86);
      c.fillStyle = '#111827'; c.fillRect(18, 182, w - 36, 46);
      c.fillStyle = '#ffffff'; c.font = '800 22px "Helvetica Neue", Arial, sans-serif';
      c.fillText(sub, w * 0.5, 206);
      rows.forEach(([nm, pr, col], idx) => {
        const y = 248 + idx * 98;
        c.fillStyle = col; c.fillRect(18, y, w - 36, 82);
        c.fillStyle = '#0e131a'; c.fillRect(w - 166, y + 12, 134, 58);
        c.fillStyle = '#ffffff'; c.textAlign = 'left'; c.font = '800 22px "Helvetica Neue", Arial, sans-serif';
        c.fillText(nm, 30, y + 42);
        c.fillStyle = '#ffdf4d'; c.textAlign = 'right'; c.font = '900 30px monospace';
        c.fillText(pr, w - 42, y + 44);
      });
    }, 'vec3(1.0, 0.96, 0.88)', 1.75);
    m.side = THREE.FrontSide;
    return m;
  };
  const totemMats = {
    pertamina: mkPriceTotem('totPert', '#d42229', '#ffffff', '#d42229', 'PERTAMINA', 'PASTI PRIMA · 24 JAM', [
      ['Pertamax Turbo', '14.400', '#c81e24'], ['Pertamax', '12.950', '#1155a4'],
      ['Pertalite', '10.000', '#2d933a'], ['Dexlite', '14.550', '#5a5f66'], ['Pertamina Dex', '15.100', '#232830'],
    ]),
    shell: mkPriceTotem('totShell', '#dd1d21', '#f7c600', '#dd1d21', 'SHELL', 'SHELL SELECT · 24 JAM', [
      ['V-Power Nitro+', '14.980', '#b8171c'], ['V-Power', '14.530', '#d9282c'],
      ['Shell Super', '13.550', '#e3a800'], ['V-Power Diesel', '15.200', '#252a32'],
    ]),
    bp: mkPriceTotem('totBp', '#008e3a', '#ffffff', '#008e3a', 'bp - AKR', 'WILD BEAN CAFE · 24 JAM', [
      ['bp Ultimate', '14.520', '#006e2e'], ['bp 92', '13.450', '#1d9a42'],
      ['bp Ultimate Diesel', '15.180', '#252a32'], ['SPKLU EV', 'ACTIVE', '#0e7490'],
    ]),
    vivo: mkPriceTotem('totVivo', '#0a66c2', '#ffffff', '#0a66c2', 'VIVO', 'SPBU VIVO · 24 JAM', [
      ['Revvo 95', '14.320', '#0d4e96'], ['Revvo 92', '13.340', '#1477c8'],
      ['Revvo 90', '11.950', '#1ea8e0'], ['Primus Diesel', '14.900', '#2b3440'],
    ]),
  };

  /* Complimentary Store & Facility Signs */
  const mkSimpleSign = (key, title, sub, bg, fg, stripes = [], glowTint = 'vec3(1.0, 0.98, 0.94)') => {
    const m = mkArchSign(512, 128, key, (c, w, h) => {
      c.fillStyle = bg; c.fillRect(0, 0, w, h);
      stripes.forEach(([y, sh, col]) => { c.fillStyle = col; c.fillRect(0, y, w, sh); });
      c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = `900 ${sub ? 50 : 58}px "Helvetica Neue", Arial, sans-serif`;
      c.fillText(title, w * 0.5, sub ? h * 0.42 : h * 0.52);
      if (sub) {
        c.font = '800 20px "Helvetica Neue", Arial, sans-serif';
        c.globalAlpha = 0.94;
        c.fillText(sub, w * 0.5, h * 0.78);
        c.globalAlpha = 1.0;
      }
    }, glowTint, 1.70);
    m.side = THREE.FrontSide;
    return m;
  };
  const storeSigns = {
    alfamart:     mkSimpleSign('sgAlfa', 'Alfamart', 'BELANJA PUAS · HARGA PAS · 24 JAM', '#d81e28', '#ffffff', [[0, 14, '#1353a3'], [112, 16, '#f7c600']]),
    familymart:   mkSimpleSign('sgFam',  'FamilyMart', 'FAMICAFE · KOPI SUSU KELUARGA · 24 JAM', '#ffffff', '#0b4a8c', [[0, 22, '#18a34a'], [106, 22, '#1ea8e0']]),
    indomaret:    mkSimpleSign('sgIndo', 'Indomaret Point', 'POINT COFFEE · MINIMARKET · 24 JAM', '#1155a4', '#ffffff', [[0, 14, '#d81e28'], [112, 16, '#f7c600']]),
    bright:       mkSimpleSign('sgBrgt', 'bright store', 'PERTAMINA RETAIL · KOPI · SNACK', '#1353a3', '#ffffff', [[110, 18, '#f2b718']]),
    shell_select: mkSimpleSign('sgShSl', 'Shell Select', 'deli2go COFFEE · BAKERY · CONVENIENCE', '#f7c600', '#181c22', [[0, 16, '#dd1d21'], [112, 16, '#dd1d21']]),
    kfc_shell:    mkSimpleSign('sgKfcS', 'KFC · Shell Select', 'DRIVE-THRU · FRIED CHICKEN · COFFEE', '#c8102e', '#ffffff', [[0, 16, '#ffffff'], [112, 16, '#f7c600']]),
    wild_bean:    mkSimpleSign('sgWbc',  'wild bean cafe', 'KOPI TUKU · BAKERY · CONVENIENCE', '#007a33', '#ffffff', [[0, 14, '#e6d416'], [112, 16, '#5c3c24']]),
  };
  const signMusholla = mkSimpleSign('sgMush', 'MUSHOLLA', 'TEMPAT WUDHU & SHOLAT · BERSIH', '#145a3a', '#f8f3dc', [[112, 16, '#d9ae3e']], 'vec3(0.88, 1.0, 0.90)');
  const signRestroom = mkSimpleSign('sgRest', 'TOILET · RESTROOM', 'PRIA  |  WANITA  ·  GRATIS', '#1a4c7a', '#ffffff', [[0, 12, '#38bdf8'], [116, 12, '#f472b6']]);
  const signNitro    = mkSimpleSign('sgNitr', 'NITROGEN · ISI ANGIN', 'TAMBAL BAN TUBELESS', '#1b7a36', '#ffffff', [[112, 16, '#f7c600']]);
  const signAtm      = mkSimpleSign('sgAtm',  'ATM CENTER', 'BCA  ·  BRI  ·  MANDIRI  ·  BNI', '#162030', '#ffffff', [[0, 14, '#1d4ed8'], [14, 10, '#f59e0b'], [114, 14, '#10b981']]);
  const signEv       = mkSimpleSign('sgSpkl', 'SPKLU · EV CHARGER', 'FAST CHARGING CCS2 · 60 kW', '#0e7490', '#ecfeff', [[112, 16, '#22d3ee']], 'vec3(0.75, 0.98, 1.0)');
  const signMasuk    = mkSimpleSign('sgIn',   'MASUK  →', null, '#15803d', '#ffffff', [[112, 16, '#ffffff']]);
  const signKeluar   = mkSimpleSign('sgOut',  '←  KELUAR', null, '#b91c1c', '#ffffff', [[112, 16, '#ffffff']]);

  /* Radial warm-white night light pool under SPBU canopies (ZERO shader recompile!) */
  const _poolCv = document.createElement('canvas');
  _poolCv.width = 256; _poolCv.height = 256;
  const _pc = _poolCv.getContext('2d');
  const _pg = _pc.createRadialGradient(128, 128, 12, 128, 128, 124);
  _pg.addColorStop(0.0, 'rgba(255, 250, 236, 0.96)');
  _pg.addColorStop(0.42, 'rgba(255, 242, 212, 0.66)');
  _pg.addColorStop(0.76, 'rgba(255, 230, 184, 0.24)');
  _pg.addColorStop(1.0, 'rgba(255, 218, 165, 0.0)');
  _pc.fillStyle = _pg; _pc.fillRect(0, 0, 256, 256);
  const _poolTex = new THREE.CanvasTexture(_poolCv);
  _poolTex.colorSpace = THREE.SRGBColorSpace;
  _poolTex.onUpdate = () => { if (_poolCv.width) _poolCv.width = _poolCv.height = 0; _poolTex.onUpdate = null; };
  const matCanopyPool = new THREE.MeshBasicMaterial({
    map: _poolTex, color: new THREE.Color(1.42, 1.34, 1.18), transparent: true, opacity: 0.0, depthWrite: false,
    blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -4,
  });

  /* Helper: snap driveway orientation (-v) strictly toward the nearest public arterial/street (NEVER internal service loops!) */
  const findNearestRoadAxis = (cx, cz, fallbackYaw = 0) => {
    const MAIN_CLS = new Set(['trunk', 'primary', 'secondary', 'tertiary', 'unclassified']);
    let bestScore = 1e9, bestD2 = 1e9, bestTx = Math.cos(fallbackYaw), bestTz = Math.sin(fallbackYaw), bestRx = cx, bestRz = cz;
    for (let pass = 0; pass < 2; pass++) {
      for (const rd of (ROADS || [])) {
        const r = rd.r, p = rd.pl && rd.pl.p;
        if (!p || p.length < 2 || !r || r.y || r.underpass || r.c === 'motorway' || r.c === 'footway' || r.c === 'busway') continue;
        if (pass === 0 && (r.c === 'service' || r.c === 'living_street')) continue;
        const clsMul = MAIN_CLS.has(r.c) ? 0.42 : 1.0;
        for (let i = 0; i < p.length - 1; i++) {
          const ax = p[i][0], az = p[i][1], bx = p[i + 1][0], bz = p[i + 1][1];
          const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
          if (l2 < 4) continue;
          const t = Math.max(0, Math.min(1, ((cx - ax) * dx + (cz - az) * dz) / l2));
          const px = ax + t * dx, pz = az + t * dz;
          const d2 = (cx - px) * (cx - px) + (cz - pz) * (cz - pz);
          const sc = Math.sqrt(d2) * clsMul;
          if (sc < bestScore) {
            bestScore = sc; bestD2 = d2;
            const invL = 1 / Math.sqrt(l2);
            bestTx = dx * invL; bestTz = dz * invL;
            bestRx = px; bestRz = pz;
          }
        }
      }
      if (bestD2 < 5625) break; // found public street within 75 m on pass 0
    }
    let a = Math.atan2(bestTz, bestTx);
    const toRx = bestRx - cx, toRz = bestRz - cz;
    if (Math.sin(a) * toRx + (-Math.cos(a)) * toRz < 0) a += Math.PI;
    return { yaw: a, roadDist: Math.sqrt(bestD2), rx: bestRx, rz: bestRz };
  };

  /* Brand styling table */
  const BRAND_STYLE = {
    pertamina: {
      fascia: matPertRed, accent: matPertBlue, trim: matWhiteClean,
      pumps: [matPertRed, matPertBlue, matPertGreen],
      attCol: new THREE.Color(0xdf2027), capCol: new THREE.Color(0xd42229),
      frontLogo: logoPertCanopy, sideLogo: logoPertRedBand,
      totemMat: matPertRed, totemTop: matPertBlue,
    },
    shell: {
      fascia: matShellYel, accent: matPertRed, trim: matPertRed,
      pumps: [matShellYel, matPertRed, matShellYel],
      attCol: new THREE.Color(0xe6b800), capCol: new THREE.Color(0xdd1d21),
      frontLogo: logoShellCanopy, sideLogo: logoShellCanopy,
      totemMat: matShellYel, totemTop: matPertRed,
    },
    bp: {
      fascia: matBpGreen, accent: matBpSun, trim: matWhiteClean,
      pumps: [matBpGreen, matBpSun, matBpGreen],
      attCol: new THREE.Color(0x008e3a), capCol: new THREE.Color(0x00662a),
      frontLogo: logoBpCanopy, sideLogo: logoBpCanopy,
      totemMat: matBpGreen, totemTop: matBpSun,
    },
    vivo: {
      fascia: matVivoBlue, accent: matVivoCyan, trim: matWhiteClean,
      pumps: [matVivoBlue, matVivoCyan, matVivoBlue],
      attCol: new THREE.Color(0x0a66c2), capCol: new THREE.Color(0x1ea8e0),
      frontLogo: logoVivoCanopy, sideLogo: logoVivoCanopy,
      totemMat: matVivoBlue, totemTop: matVivoCyan,
    },
  };

  const STATIONS = [], blooms = flowerKit(ctx);
  ctx.SPBU_DOCKS = STATIONS;

  /**
   * Construct a richly detailed, non-repetitive Jakarta SPBU complex + register its
   * real-road entry/exit dock for `src/sim/traffic.js` NPC vehicles!
   */
  const buildSpbuStation = ({
    name, brand = 'pertamina', storeType = 'bright',
    hasMusholla = true, hasRestroom = true, hasNitrogen = true,
    hasAtm = true, hasEvCharger = false, mushollaDome = false,
    cx, cz, yaw, canL = 22.0, canW = 12.5, nIslands = 2,
    hasBackBuilding = true, roadDist = 18.0, busyBias = 1.0, isHero = false, fid = -1,
  }) => {
    const B = BRAND_STYLE[brand] || BRAND_STYLE.pertamina;
    const f = frame(cx, cz, yaw);
    const y0 = 0.14;
    const H = 6.1;
    const apronL = canL + (hasBackBuilding ? 22.0 : 17.0);
    const roadReach = isHero ? Math.min(22.0, Math.max(15.0, roadDist * 0.52)) : Math.min(16.0, Math.max(8.5, roadDist * 0.62));
    const backReach = hasBackBuilding ? (canW * 0.5 + 12.5) : (canW * 0.5 + 5.2);
    const frontReach = canW * 0.5 + roadReach;
    const apronW = backReach + frontReach;
    const apronV = (backReach - frontReach) * 0.5;

    /* 0) Clear stray trees cleanly from forecourt & driveway via REC.p + LMSKIP */
    if (REC.p && ctx.LMSKIP) {
      const cid = '__spbu_clear_' + STATIONS.length;
      ctx.LMSKIP.add(cid);
      const uH = apronL * 0.55, vMin = -frontReach - 2.5, vMax = backReach + 1.8;
      const p0 = f.P(-uH, vMin), p1 = f.P(uH, vMin), p2 = f.P(uH, vMax), p3 = f.P(-uH, vMax);
      REC.p.push({ id: cid, h: 10.0, mh: 0, lm: true, r: [[p0[0] * 2, p0[1] * 2, p1[0] * 2, p1[1] * 2, p2[0] * 2, p2[1] * 2, p3[0] * 2, p3[1] * 2]] });
    }

    /* 1) Rigid Concrete Forecourt + Landscaped Front Planter Islands + Perimeter Curbs + Floodlight Poles + Lane Markings */
    LMK.put(matApron, box(f, 0, apronV, y0, apronL, 0.10, apronW), fid);
    LMK.put(matCurb,  box(f, 0, backReach, y0 + 0.08, apronL + 0.5, 0.42, 0.48), fid);
    for (const su of [-apronL * 0.5, apronL * 0.5]) {
      LMK.put(matCurb, box(f, su, apronV + 2.4, y0 + 0.08, 0.48, 0.42, apronW - 4.8), fid);
    }
    /* Central landscaped street-front median planter between MASUK & KELUAR driveway mouths! */
    const planterL = Math.max(7.5, canL * 0.48);
    const planterV = -(frontReach - 1.5);
    LMK.put(matCurb, box(f, 0, planterV, y0 + 0.10, planterL + 0.6, 0.34, 2.4), fid);
    blooms.bed(f, 0, planterV, y0 + 0.4, planterL, 1.85, STATIONS.length, false);
    for (const s of [-1, 1]) {
      blooms.bed(f, s * (apronL * 0.5 - 0.75), backReach - 4.5, y0 + 0.1, 0.9, 5, STATIONS.length + 2);
      for (let i = 0; i < 3; i++) blooms.pot(...f.P(s * (apronL * 0.5 - 0.9), -frontReach + 4 + i * 2.2), y0 + 0.1, i + STATIONS.length);
    }
    if (!window.__EXTRA_SHRUBS) window.__EXTRA_SHRUBS = [];
    for (let pu = -planterL * 0.38; pu <= planterL * 0.38; pu += 3.2) {
      const [sx, sz] = f.P(pu, planterV);
      window.__EXTRA_SHRUBS.push([sx, 0.46, sz, yaw, 1.25, 0.78, 1.15, 0.20, 0.56, 0.22]);
    }
    /* 4 Sleek SPBU Forecourt Floodlight Poles (bright warm-white pools at night!) */
    for (const [lu, lv] of [[-apronL * 0.46, -frontReach + 2.2], [apronL * 0.46, -frontReach + 2.2], [-apronL * 0.46, backReach - 1.5], [apronL * 0.46, backReach - 1.5]]) {
      const [lx, lz] = f.P(lu, lv);
      LMK.put(matSteel,    cyl(lx, lz, y0 + 0.10, 6.4, 0.11, 0.08, 8), fid);
      LMK.put(matSteel,    box(f, lu, lv, y0 + 6.48, 0.95, 0.16, 0.42), fid);
      LMK.put(matFloodLed, box(f, lu, lv, y0 + 6.38, 0.82, 0.08, 0.34), fid);
    }
    /* Forecourt lane stripes & visitor parking bays in front of Minimarket/Musholla */
    for (const dv of [-canW * 0.28, canW * 0.28]) {
      for (const du of [-canL * 0.62, -canL * 0.34, 0, canL * 0.34, canL * 0.62]) {
        LMK.put(matWhiteClean, box(f, du, dv, y0 + 0.105, 2.6, 0.018, 0.20), fid);
      }
    }
    if (hasBackBuilding) {
      for (const pkU of [-canL * 0.34, -canL * 0.22, -canL * 0.10, canL * 0.02]) {
        LMK.put(matWhiteClean, box(f, pkU, canW * 0.5 + 1.8, y0 + 0.105, 0.16, 0.018, 3.6), fid);
      }
    }
    /* Illuminated "MASUK ->" & "<- KELUAR" signs flanking driveway mouth (Indonesian LHT curbside: enter +u, exit -u) */
    const dMouthV = -Math.min(frontReach - 1.4, canW * 0.5 + 8.5);
    const inU = +(canL * 0.5 + 4.0), outU = -(canL * 0.5 + 4.0);
    LMK.put(matPertGreen, box(f, inU,  dMouthV, y0 + 0.10, 2.2, 0.02, 0.55), fid);
    LMK.put(matPertRed,   box(f, outU, dMouthV, y0 + 0.10, 2.2, 0.02, 0.55), fid);
    for (const [duS, sMat, pMat] of [[inU + 1.8, signMasuk, matPertGreen], [outU - 1.8, signKeluar, matPertRed]]) {
      LMK.put(matSteel, box(f, duS, dMouthV, y0 + 0.10, 0.18, 2.15, 0.18), fid);
      LMK.put(pMat,     box(f, duS, dMouthV, y0 + 1.55, 1.95, 0.64, 0.22), fid);
      putArchSign(sMat, 1.82, 0.52, f, duS, dMouthV - 0.13, y0 + 1.86, Math.PI);
    }

    /* 2) Tangki Pendam (Underground Fuel Tank Pit: 4 steel manholes + hazard yellow curb + guard rail + 2 orange cones!) */
    {
      const tpU = (canL * 0.5 + 4.8), tpV = -1.6;
      LMK.put(matCurb,  box(f, tpU, tpV, y0 + 0.10, 4.4, 0.06, 6.2), fid);
      LMK.put(spbuYel,  box(f, tpU, tpV - 3.1, y0 + 0.10, 4.5, 0.08, 0.24), fid);
      LMK.put(spbuYel,  box(f, tpU, tpV + 3.1, y0 + 0.10, 4.5, 0.08, 0.24), fid);
      for (const [mu, mv] of [[-1.0, -1.6], [1.0, -1.6], [-1.0, 1.6], [1.0, 1.6]]) {
        const [mx, mz] = f.P(tpU + mu, tpV + mv);
        LMK.put(matSteel, cyl(mx, mz, y0 + 0.14, 0.08, 0.62, 0.62, 12), fid);
        LMK.put(matSilver, cyl(mx, mz, y0 + 0.21, 0.03, 0.44, 0.44, 12), fid);
      }
      for (const mv of [-2.8, 2.8]) {
        const [cxC, czC] = f.P(tpU - 2.2, tpV + mv);
        LMK.put(matConeOrg, cyl(cxC, czC, y0 + 0.12, 0.68, 0.22, 0.05, 8), fid);
      }
    }

    /* 3) Multi-Layer Branded Steel Canopy + Rooftop Brand Parapet + Solar PV Arrays (Rich Isometric Silhouette!) */
    LMK.put(matWhiteClean, box(f, 0, 0, H - 0.96, canL, 0.26, canW), fid);
    for (let bu = -canL * 0.42; bu <= canL * 0.42; bu += 4.2) {
      LMK.put(matSteel, box(f, bu, 0, H - 1.08, 0.22, 0.14, canW - 0.8), fid);
    }
    LMK.put(B.fascia,      box(f, 0, 0, H - 0.70, canL + 0.70, 1.24, canW + 0.70), fid);
    LMK.put(B.accent,      box(f, 0, 0, H - 0.74, canL + 0.78, 0.20, canW + 0.78), fid);
    LMK.put(B.trim,        box(f, 0, 0, H + 0.54, canL + 0.82, 0.20, canW + 0.82), fid);
    /* Raised perimeter parapet collar in brand fascia color so top-down diorama view IMMEDIATELY identifies the brand! */
    const pThick = 0.58;
    LMK.put(B.fascia, box(f, 0, -(canW * 0.5 + 0.12), H + 0.74, canL + 0.80, 0.38, pThick), fid);
    LMK.put(B.fascia, box(f, 0, +(canW * 0.5 + 0.12), H + 0.74, canL + 0.80, 0.38, pThick), fid);
    LMK.put(B.fascia, box(f, -(canL * 0.5 + 0.12), 0, H + 0.74, pThick, 0.38, canW - 0.40), fid);
    LMK.put(B.fascia, box(f, +(canL * 0.5 + 0.12), 0, H + 0.74, pThick, 0.38, canW - 0.40), fid);
    /* Recessed metal standing-seam roof deck + central brand stripe + Solar PV Green Energy arrays! */
    LMK.put(matSilver, box(f, 0, 0, H + 0.74, canL - 0.5, 0.14, canW - 0.5), fid);
    LMK.put(B.accent,  box(f, 0, 0, H + 0.88, canL - 1.6, 0.08, 1.15), fid);
    const pvCols = Math.max(2, Math.floor((canL - 3.6) / 3.8));
    const pvSpan = (canL - 3.8) / pvCols;
    for (const pvV of [-canW * 0.24, canW * 0.24]) {
      for (let pi = 0; pi < pvCols; pi++) {
        const pvU = -(canL - 3.8) * 0.5 + (pi + 0.5) * pvSpan;
        LMK.put(matSteel,   box(f, pvU, pvV, H + 0.89, pvSpan - 0.55, 0.12, canW * 0.30), fid);
        LMK.put(matSolarPv, box(f, pvU, pvV, H + 1.01, pvSpan - 0.72, 0.08, canW * 0.26), fid);
      }
    }
    /* Under-canopy bright LED troffers + bright additive night light pool on ALL 29 SPBUs! */
    for (let u = -canL * 0.36; u <= canL * 0.36; u += canL * 0.36) {
      for (const v of [-canW * 0.26, canW * 0.26]) {
        LMK.put(matCanopyLed, box(f, u, v, H - 1.04, 3.8, 0.08, 1.35), fid);
      }
    }
    let canopyPoolMesh = null;
    {
      const gPool = new THREE.PlaneGeometry(canL * 1.65, canW * 1.85);
      gPool.rotateX(-Math.PI * 0.5);
      gPool.rotateY(f.ry);
      gPool.translate(cx, y0 + 0.15, cz);
      canopyPoolMesh = new THREE.Mesh(gPool, matCanopyPool);
      canopyPoolMesh.renderOrder = 2;
      scene.add(canopyPoolMesh);
      if (hasBackBuilding) {
        const [bxP, bzP] = f.P(0, canW * 0.5 + 3.2);
        const gShopPool = new THREE.PlaneGeometry(canL * 1.25, 11.5);
        gShopPool.rotateX(-Math.PI * 0.5);
        gShopPool.rotateY(f.ry);
        gShopPool.translate(bxP, y0 + 0.155, bzP);
        const mShopPool = new THREE.Mesh(gShopPool, matCanopyPool);
        mShopPool.renderOrder = 2;
        scene.add(mShopPool);
      }
    }
    /* Perimeter canopy LED glow strip + 3-sided Brand Logos */
    LMK.put(lbGlow, box(f, 0, -(canW * 0.5 + 0.39), H - 0.68, canL * 0.92, 0.14, 0.10), fid);
    if (brand === 'pertamina') {
      mountLogoOnFrame(ctx, f, 0, -(canW * 0.5 + 0.40), H - 0.04, Math.min(13.5, canL * 0.52), 1.42, Math.PI, B.frontLogo, { mat: B.fascia, depth: 0.22, fid, label: name + ' Front' });
      mountLogoOnFrame(ctx, f, -(canL * 0.5 + 0.40), 0, H - 0.04, Math.min(8.2, canW * 0.62), 1.32, -Math.PI * 0.5, B.sideLogo, { mat: B.fascia, depth: 0.22, fid, label: name + ' Entry' });
      mountLogoOnFrame(ctx, f, +(canL * 0.5 + 0.40), 0, H - 0.04, Math.min(8.2, canW * 0.62), 1.32, +Math.PI * 0.5, B.sideLogo, { mat: B.fascia, depth: 0.22, fid, label: name + ' Exit' });
    } else {
      putArchSign(B.frontLogo, Math.min(12.5, canL * 0.52), 1.36, f, 0, -(canW * 0.5 + 0.42), H - 0.04, Math.PI);
      putArchSign(B.sideLogo,  Math.min(7.8, canW * 0.58),  1.28, f, -(canL * 0.5 + 0.42), 0, H - 0.04, -Math.PI * 0.5);
      putArchSign(B.sideLogo,  Math.min(7.8, canW * 0.58),  1.28, f, +(canL * 0.5 + 0.42), 0, H - 0.04, +Math.PI * 0.5);
    }

    /* 4) Detailed Fuel Dispenser Islands (Dual Hoses + Backlit Screens + Lubricant Oil Rack + APAR + Sand Bucket + Trash Bin + Crash Bollards!) */
    const lanes = [];
    const attendants = [];
    const islandVs = nIslands >= 3 ? [-canW * 0.32, 0.0, canW * 0.32] : [-canW * 0.24, canW * 0.24];

    for (let ii = 0; ii < islandVs.length; ii++) {
      const iv = islandVs[ii];
      const islL = Math.min(11.2, canL * 0.50);
      LMK.put(matCurb, box(f, 0, iv, y0 + 0.08, islL, 0.26, 1.46), fid);
      LMK.put(spbuYel, box(f, -islL * 0.5 - 0.38, iv, y0 + 0.08, 0.76, 0.28, 1.28), fid);
      LMK.put(spbuYel, box(f,  islL * 0.5 + 0.38, iv, y0 + 0.08, 0.76, 0.28, 1.28), fid);

      /* Canopy structural columns with protective bumper boots & top collars */
      for (const cu of [-islL * 0.38, islL * 0.38]) {
        const [px, pz] = f.P(cu, iv);
        LMK.put(B.fascia,      cyl(px, pz, y0 + 0.32, 1.18, 0.36, 0.34, 10), fid);
        LMK.put(matWhiteClean, cyl(px, pz, y0 + 1.50, H - 2.48, 0.28, 0.28, 10), fid);
        LMK.put(B.accent,      cyl(px, pz, H - 1.22,  0.26, 0.36, 0.32, 10), fid);
      }
      /* 2 Detailed Multi-Nozzle Fuel Dispensers with side fueling hoses & glowing price screens */
      const pMat = B.pumps[ii % B.pumps.length];
      for (const pu of [-islL * 0.15, islL * 0.15]) {
        LMK.put(matWhiteClean, box(f, pu, iv, y0 + 0.34, 0.96, 1.50, 0.68), fid);
        LMK.put(pMat,          box(f, pu, iv, y0 + 1.84, 1.04, 0.44, 0.74), fid);
        /* Hanging rubber fuel hoses on left/right sides of dispenser */
        for (const hsd of [-0.52, 0.52]) {
          LMK.put(matSteel, box(f, pu + hsd, iv, y0 + 0.96, 0.07, 0.95, 0.07), fid);
        }
        /* Dual backlit price LCDs */
        for (const lsd of [-1, 1]) {
          LMK.put(matSteel,     box(f, pu, iv + lsd * 0.35, y0 + 1.14, 0.68, 0.48, 0.06), fid);
          LMK.put(matCanopyLed, box(f, pu, iv + lsd * 0.39, y0 + 1.26, 0.52, 0.17, 0.03), fid);
        }
      }
      /* Lubricant Oil Display Rack + Red APAR Fire Extinguisher + Yellow Fire Sand Bucket + Trash Bin */
      LMK.put(matSteel,    box(f, 0, iv - 0.18, y0 + 0.34, 0.72, 1.12, 0.42), fid);
      LMK.put(B.accent,    box(f, 0, iv - 0.18, y0 + 1.46, 0.76, 0.18, 0.44), fid);
      const [ax, az] = f.P(0.55, iv + 0.38);
      LMK.put(spbuRed,     cyl(ax, az, y0 + 0.34, 0.78, 0.13, 0.13, 8), fid); // APAR
      const [sxB, szB] = f.P(-0.55, iv + 0.38);
      LMK.put(spbuYel,     cyl(sxB, szB, y0 + 0.34, 0.42, 0.16, 0.19, 8), fid); // Ember Pasir
      LMK.put(matPertGreen, box(f, islL * 0.48, iv + 0.36, y0 + 0.34, 0.44, 0.66, 0.38), fid); // Tempat Sampah

      /* Crash bollards kuning-hitam */
      for (const bu of [-islL * 0.5 - 1.0, islL * 0.5 + 1.0]) {
        const [bx, bz] = f.P(bu, iv);
        LMK.put(spbuYel,  cyl(bx, bz, y0 + 0.10, 0.88, 0.10, 0.10, 8), fid);
        LMK.put(matSteel, cyl(bx, bz, y0 + 0.64, 0.16, 0.105, 0.105, 8), fid);
      }

      /* Register Pump Lane & Brand-Uniformed Petugas SPBU (linked directly to real traffic.js NPCs!) */
      const isMotoLane = (ii === islandVs.length - 1);
      const laneV = iv - (ii === 0 ? 2.55 : (islandVs[ii] - islandVs[ii - 1]) * 0.5);
      const attSide = laneV < iv ? -0.98 : 0.98;
      const attIdx = attendants.length;
      attendants.push({
        uHome: -islL * 0.05,
        vHome: iv + attSide,
        faceSign: laneV < iv ? -1 : 1,
        islandV: iv,
        laneIdx: lanes.length,
        active: false,
        phase: ii * 2.1 + cx * 0.01,
        shirtCol: B.attCol,
        capCol: B.capCol,
      });
      lanes.push({
        laneV,
        pumpU: 0.3,
        isMoto: isMotoLane,
        attendantIdx: attIdx,
        queue: [],
        fuelingVeh: null,
        maxQueue: isMotoLane ? 5 : 3,
      });
    }

    /* 5) Brand Digital Price Totem Pylon (9.6 m) right at the street-side entry! */
    const totU = -(canL * 0.5 + 5.6), totV = isHero ? -(frontReach - 2.2) : -(canW * 0.5 + 2.6);
    LMK.put(B.totemMat, box(f, totU, totV, y0, 2.08, 9.2, 0.78), fid);
    LMK.put(B.totemTop, box(f, totU, totV, y0 + 9.2, 2.16, 0.48, 0.82), fid);
    LMK.put(matCurb,    box(f, totU, totV, y0, 2.9, 0.36, 1.55), fid);
    const tMat = totemMats[brand] || totemMats.pertamina;
    putArchSign(tMat, 1.94, 5.2, f, totU, totV - 0.43, y0 + 6.1, Math.PI);
    putArchSign(tMat, 1.94, 5.2, f, totU, totV + 0.43, y0 + 6.1, 0);

    /* 6) VARIED COMPLIMENTARY JAKARTA SPBU FACILITIES (Minimarket + Musholla + Restroom + Nitrogen + ATM + SPKLU!) */
    const walkTargets = [];
    if (hasBackBuilding) {
      const bsV = canW * 0.5 + 6.2;

      /* 6A) Minimarket / Café Store (Alfamart / FamilyMart / Indomaret Point / Bright / Shell Select / KFC / Wild Bean!) */
      const stL = Math.min(13.5, Math.max(9.5, canL * 0.48));
      const stU = -apronL * 0.16;
      const stMat = storeSigns[storeType] || storeSigns.bright;
      LMK.put(matWhiteClean, box(f, stU, bsV, y0 + 0.10, stL, 4.1, 6.2), fid);
      LMK.put(matShopGlass,  box(f, stU, bsV - 3.12, y0 + 0.35, stL * 0.84, 2.95, 0.16), fid);
      /* Authentic brand-specific multi-band fascia stripes! */
      if (storeType === 'alfamart') {
        LMK.put(matPertRed,  box(f, stU, bsV, y0 + 4.10, stL + 0.45, 0.52, 6.6), fid);
        LMK.put(spbuYel,     box(f, stU, bsV, y0 + 4.62, stL + 0.48, 0.24, 6.64), fid);
        LMK.put(matPertBlue, box(f, stU, bsV, y0 + 4.86, stL + 0.50, 0.28, 6.66), fid);
      } else if (storeType === 'familymart') {
        LMK.put(matFamGreen,  box(f, stU, bsV, y0 + 4.10, stL + 0.45, 0.34, 6.6), fid);
        LMK.put(matWhiteClean, box(f, stU, bsV, y0 + 4.44, stL + 0.48, 0.36, 6.64), fid);
        LMK.put(matVivoCyan,  box(f, stU, bsV, y0 + 4.80, stL + 0.50, 0.32, 6.66), fid);
      } else if (storeType === 'indomaret') {
        LMK.put(matPertBlue, box(f, stU, bsV, y0 + 4.10, stL + 0.45, 0.50, 6.6), fid);
        LMK.put(spbuYel,     box(f, stU, bsV, y0 + 4.60, stL + 0.48, 0.24, 6.64), fid);
        LMK.put(matPertRed,  box(f, stU, bsV, y0 + 4.84, stL + 0.50, 0.28, 6.66), fid);
      } else if (storeType === 'shell_select') {
        LMK.put(matShellYel, box(f, stU, bsV, y0 + 4.10, stL + 0.45, 0.72, 6.6), fid);
        LMK.put(matPertRed,  box(f, stU, bsV, y0 + 4.82, stL + 0.50, 0.30, 6.66), fid);
      } else if (storeType === 'kfc_shell') {
        LMK.put(matPertRed,   box(f, stU, bsV, y0 + 4.10, stL + 0.45, 0.78, 6.6), fid);
        LMK.put(matWhiteClean, box(f, stU, bsV, y0 + 4.88, stL + 0.50, 0.26, 6.66), fid);
      } else if (storeType === 'wild_bean') {
        LMK.put(matBpGreen,  box(f, stU, bsV, y0 + 4.10, stL + 0.45, 0.68, 6.6), fid);
        LMK.put(woodLM,      box(f, stU, bsV, y0 + 4.78, stL + 0.50, 0.32, 6.66), fid);
      } else {
        LMK.put(matPertBlue, box(f, stU, bsV, y0 + 4.10, stL + 0.45, 0.72, 6.6), fid);
        LMK.put(spbuYel,     box(f, stU, bsV, y0 + 4.82, stL + 0.50, 0.26, 6.66), fid);
      }
      LMK.put(matApron, box(f, stU, bsV, y0 + 5.14, stL - 0.6, 0.16, 5.6), fid);
      /* Rooftop AC condenser units & exhaust vents on Minimarket roof */
      for (const acU of [-stL * 0.28, stL * 0.24]) {
        LMK.put(matSilver, box(f, stU + acU, bsV + 0.6, y0 + 5.30, 1.35, 0.72, 1.05), fid);
        LMK.put(matSteel,  box(f, stU + acU, bsV + 0.6, y0 + 6.02, 0.95, 0.08, 0.75), fid);
      }
      putArchSign(stMat, Math.min(9.8, stL * 0.78), 1.15, f, stU, bsV - 3.38, y0 + 4.60, Math.PI);
      /* Outdoor minimarket seating & cafe parasol! */
      LMK.put(woodLM, box(f, stU - stL * 0.34, bsV - 4.1, y0 + 0.14, 2.2, 0.46, 0.62), fid);
      const [puX, puZ] = f.P(stU + stL * 0.34, bsV - 4.2);
      LMK.put(matSteel,      cyl(puX, puZ, y0 + 0.12, 2.45, 0.06, 0.05, 6), fid);
      LMK.put(matWhiteClean, cyl(puX, puZ, y0 + 2.45, 0.42, 1.45, 0.18, 8), fid);
      walkTargets.push([stU, bsV - 3.8]);

      /* 6B) MUSHOLLA SPBU (dedicated cream-emerald tiled prayer pavilion + wudhu ablution alcove + dome OR Tajug roof!) */
      if (hasMusholla) {
        const mU = stU + stL * 0.5 + 4.4;
        const mV = bsV + 0.2;
        LMK.put(matAndesite,  box(f, mU, mV, y0 + 0.10, 6.8, 0.28, 6.0), fid);
        LMK.put(matMushCream, box(f, mU, mV + 0.35, y0 + 0.38, 5.6, 3.45, 4.8), fid);
        LMK.put(woodLM,       box(f, mU, mV - 2.06, y0 + 0.50, 1.55, 2.35, 0.14), fid);
        LMK.put(matWarmPorch, box(f, mU, mV - 2.18, y0 + 3.15, 2.4, 0.18, 0.22), fid);
        /* Side Wudhu (Ablution) Ceramic Alcove + Canopy */
        LMK.put(matRestTile,  box(f, mU - 3.05, mV + 0.2, y0 + 0.38, 0.72, 1.45, 3.4), fid);
        LMK.put(matMushRoof,  box(f, mU - 3.15, mV + 0.2, y0 + 2.65, 1.25, 0.18, 3.6), fid);
        LMK.put(matMushCream, box(f, mU, mV, y0 + 3.82, 6.6, 0.32, 5.8), fid);
        if (mushollaDome) {
          const [mxD, mzD] = f.P(mU, mV + 0.35);
          LMK.put(matMushRoof, new THREE.SphereGeometry(2.15, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52).translate(mxD, y0 + 4.10, mzD), fid);
          LMK.put(matGold,     cyl(mxD, mzD, y0 + 6.20, 1.05, 0.10, 0.03, 6), fid);
        } else {
          const fM = frame(...f.P(mU, mV + 0.35), f.a);
          LMK.put(matMushRoof, hipOBB({ ...fM, u0: -3.2, u1: 3.2, v0: -2.8, v1: 2.8 }, y0 + 4.12, 2.1, 0.0), fid);
          const [mxD, mzD] = f.P(mU, mV + 0.35);
          LMK.put(matGold, cyl(mxD, mzD, y0 + 6.18, 0.95, 0.10, 0.03, 6), fid);
        }
        putArchSign(signMusholla, 4.2, 0.78, f, mU, mV - 2.95, y0 + 3.98, Math.PI);
        walkTargets.push([mU, mV - 3.2]);
      }

      /* 6C) RESTROOM / TOILET UMUM SPBU (clean separate tiled annex with frosted louvers & M/F backlit signboard!) */
      if (hasRestroom) {
        const rU = hasMusholla ? (stU + stL * 0.5 + 10.6) : (stU + stL * 0.5 + 4.8);
        const rV = bsV + 0.5;
        LMK.put(matRestTile,  box(f, rU, rV, y0 + 0.10, 5.2, 3.25, 4.6), fid);
        LMK.put(matPertBlue,  box(f, rU, rV, y0 + 3.35, 5.5, 0.38, 4.9), fid);
        LMK.put(matSilver,    box(f, rU, rV, y0 + 3.74, 4.8, 0.16, 4.2), fid);
        LMK.put(matSteel,     box(f, rU, rV - 2.32, y0 + 2.55, 3.8, 0.45, 0.12), fid);
        LMK.put(matAndesite,  box(f, rU, rV - 2.75, y0 + 0.12, 2.6, 2.1, 0.24), fid); // privacy baffle wall
        putArchSign(signRestroom, 3.8, 0.72, f, rU, rV - 2.48, y0 + 3.45, Math.PI);
      }

      /* 6D) ATM CENTER GALLERY (left side of minimarket — backlit glass cube!) */
      if (hasAtm) {
        const aU = stU - stL * 0.5 - 2.6;
        const aV = bsV + 0.4;
        LMK.put(matSteel,     box(f, aU, aV, y0 + 0.10, 3.8, 3.3, 3.4), fid);
        LMK.put(matShopGlass, box(f, aU, aV - 1.72, y0 + 0.35, 3.1, 2.45, 0.14), fid);
        LMK.put(matPertBlue,  box(f, aU, aV, y0 + 3.40, 4.0, 0.48, 3.6), fid);
        putArchSign(signAtm, 3.4, 0.68, f, aU, aV - 1.84, y0 + 3.60, Math.PI);
      }

      /* 6E) KIOS ISI ANGIN NITROGEN & TAMBAL BAN (front-right corner with green canopy, air tank & pressure gauge!) */
      if (hasNitrogen) {
        const nU = apronL * 0.42, nV = canW * 0.5 + 2.4;
        LMK.put(matPertGreen,  box(f, nU, nV, y0 + 0.10, 3.6, 2.75, 2.8), fid);
        LMK.put(matWhiteClean, box(f, nU, nV, y0 + 2.85, 4.1, 0.34, 3.2), fid);
        const [tkX, tkZ] = f.P(nU - 2.2, nV - 0.6);
        LMK.put(matConeOrg,    cyl(tkX, tkZ, y0 + 0.12, 1.35, 0.28, 0.28, 10), fid); // compressor tank
        const [gpX, gpZ] = f.P(nU - 2.2, nV - 1.6);
        LMK.put(matPertGreen,  box(frame(gpX, gpZ, f.a), 0, 0, y0 + 0.12, 0.42, 1.65, 0.32), fid); // digital gauge post
        putArchSign(signNitro, 3.3, 0.72, f, nU, nV - 1.64, y0 + 2.58, Math.PI);
      }

      /* 6F) SPKLU EV FAST-CHARGING BAY (Flagship stations — green EV bay + twin glowing cyan chargers!) */
      if (hasEvCharger) {
        const evU = -apronL * 0.41, evV = canW * 0.5 + 2.2;
        LMK.put(matFamGreen,   box(f, evU, evV - 2.0, y0 + 0.105, 5.8, 0.02, 4.6), fid);
        LMK.put(matWhiteClean, box(f, evU, evV + 0.8, y0 + 0.10, 6.2, 3.6, 0.32), fid);
        LMK.put(matVivoCyan,   box(f, evU, evV - 0.8, y0 + 3.65, 6.4, 0.28, 3.8), fid);
        for (const duE of [-1.4, 1.4]) {
          LMK.put(matWhiteClean, box(f, evU + duE, evV + 0.2, y0 + 0.14, 0.76, 2.05, 0.52), fid);
          LMK.put(matEvLed,      box(f, evU + duE, evV - 0.08, y0 + 1.25, 0.56, 0.78, 0.06), fid);
        }
        putArchSign(signEv, 5.2, 0.82, f, evU, evV - 2.72, y0 + 3.78, Math.PI);
      }

      /* Tropical landscape shrubs framing the rear SPBU compound */
      if (!window.__EXTRA_SHRUBS) window.__EXTRA_SHRUBS = [];
      for (const su of [-apronL * 0.46, apronL * 0.46]) {
        const [sx, sz] = f.P(su, bsV + 2.4);
        window.__EXTRA_SHRUBS.push([sx, 0.20, sz, yaw, 1.4, 0.88, 1.3, 0.19, 0.54, 0.21]);
      }
    } else if (hasNitrogen) {
      /* Compact lot SPBUs still get a crisp side Nitrogen booth + compact Restroom/Musholla box! */
      const nU = canL * 0.5 + 3.2, nV = canW * 0.5 + 2.2;
      LMK.put(matPertGreen,  box(f, nU, nV, y0 + 0.10, 3.2, 2.6, 2.4), fid);
      LMK.put(matWhiteClean, box(f, nU, nV, y0 + 2.70, 3.6, 0.30, 2.8), fid);
      putArchSign(signNitro, 2.9, 0.66, f, nU, nV - 1.44, y0 + 2.40, Math.PI);
      const rU = -canL * 0.35, rV = canW * 0.5 + 2.4;
      LMK.put(matRestTile, box(f, rU, rV, y0 + 0.10, 4.4, 2.9, 2.6), fid);
      LMK.put(matMushRoof, box(f, rU, rV, y0 + 3.00, 4.7, 0.32, 2.9), fid);
      putArchSign(hasMusholla ? signMusholla : signRestroom, 3.6, 0.66, f, rU, rV - 1.48, y0 + 2.98, Math.PI);
      walkTargets.push([rU, rV - 1.8]);
    }

    const roadV = isHero ? -(frontReach + 2.5) : -(canW * 0.5 + Math.min(12.0, Math.max(6.2, roadDist * 0.68)));
    const entryLocal = [+(canL * 0.5 + 9.0), roadV];
    const exitLocal  = [-(canL * 0.5 + 9.0), roadV];
    const st = {
      id: 'spbu_' + STATIONS.length,
      name, brand, storeType, hasMusholla, hasRestroom, hasNitrogen, hasAtm, hasEvCharger,
      cx, cz, yaw, f, canL, canW, roadV, busyBias, canopyPoolMesh,
      entryWorld: f.P(entryLocal[0], entryLocal[1]),
      exitWorld:  f.P(exitLocal[0],  exitLocal[1]),
      lanes, attendants,
      phaseSeed: Math.abs(cx * 0.013 + cz * 0.017) % 6.28,
      /* Bound dynamically by traffic.js bindDynamicRoadAnchors() to real adjacent road EDGES! */
      dock: null,
    };

    STATIONS.push(st);
    return st;
  };

  /* ============================================================================
     A) FLAGSHIP HERO SPBU (JL. TOMANG RAYA)
     ============================================================================ */
  {
    /* SPBU Pertamina COCO 31.114.05 (Jl. Tomang Raya No. 59):
       Fixed orientation (+Math.PI so -v driveway/totem opens cleanly SE onto Jl. Tomang Raya frontage
       and +v 2-story rear Bright/Office/Musholla hugs the NW boundary, 100% clear of CTP Line & Panorama!) */
    const [tx, tz] = toXZ(106.80326, -6.17421);
    buildSpbuStation({
      name: 'SPBU Pertamina 31.114.05 Tomang Raya',
      brand: 'pertamina', storeType: 'bright',
      hasMusholla: true, mushollaDome: false, hasRestroom: true, hasNitrogen: true, hasAtm: true, hasEvCharger: false,
      cx: tx, cz: tz, yaw: Math.atan2(-0.520, 0.854) + Math.PI,
      canL: 19.5, canW: 11.2, nIslands: 2,
      hasBackBuilding: true, roadDist: 16.5, busyBias: 1.35, isHero: true,
    });
  }

  /* ============================================================================
     B) ALL 27 REAL OSM SPBU STATIONS ACROSS JAKARTA (PERTAMINA + SHELL + BP-AKR + VIVO!)
        Each station assigned authentic brand + distinct varied complimentary facilities!
     ============================================================================ */
  const ALL_OSM_SPBUS = [
    /* Pertamina Pasti Prima / Pasti Pas (14 OSM sites — varied Alfamart / FamilyMart / Indomaret / Bright!) */
    { id: 'w762105880', name: 'SPBU Pertamina 31.114.04 Kyai Tapa / Roxy',    brand: 'pertamina', store: 'alfamart',     mush: true, dome: false, rest: true, ev: false, busy: 1.35 },
    { id: 'w757042422', name: 'SPBU Pertamina Slipi S. Parman',               brand: 'pertamina', store: 'familymart',   mush: true, dome: true,  rest: true, ev: true,  busy: 1.30 },
    { id: 'w762013752', name: 'SPBU Pertamina Palmerah',                      brand: 'pertamina', store: 'indomaret',    mush: true, dome: false, rest: true, ev: false, busy: 1.15 },
    { id: 'w759648346', name: 'SPBU Pertamina 34.103.01 Cikini',              brand: 'pertamina', store: 'familymart',   mush: true, dome: true,  rest: true, ev: true,  busy: 1.25 },
    { id: 'w498480777', name: 'SPBU Dinas Mabes POLRI Trunojoyo',             brand: 'pertamina', store: 'bright',       mush: true, dome: false, rest: true, ev: false, busy: 1.05 },
    { id: 'w759916848', name: 'SPBU Pertamina 34.102.06 Senayan / Hang Lekir', brand: 'pertamina', store: 'alfamart',    mush: true, dome: true,  rest: true, ev: true,  busy: 1.30 },
    { id: 'w529396756', name: 'SPBU Pertamina Kebayoran Baru Barat',          brand: 'pertamina', store: 'indomaret',    mush: true, dome: false, rest: true, ev: false, busy: 1.20 },
    { id: 'w760258359', name: 'SPBU Pertamina Gandaria',                      brand: 'pertamina', store: 'alfamart',     mush: true, dome: false, rest: true, ev: false, busy: 1.10 },
    { id: 'w761581084', name: 'SPBU Pertamina Tendean',                       brand: 'pertamina', store: 'bright',       mush: true, dome: true,  rest: true, ev: false, busy: 1.25 },
    { id: 'w659696949', name: 'SPBU Pertamina Gatot Subroto',                 brand: 'pertamina', store: 'familymart',   mush: true, dome: true,  rest: true, ev: true,  busy: 1.35 },
    { id: 'w760400332', name: 'SPBU Pertamina 34.102.01 Pejompongan',         brand: 'pertamina', store: 'alfamart',     mush: true, dome: false, rest: true, ev: false, busy: 1.30 },
    { id: 'w761787462', name: 'SPBU Pertamina Permata Hijau',                 brand: 'pertamina', store: 'indomaret',    mush: true, dome: false, rest: true, ev: false, busy: 1.15 },
    { id: 'w760615924', name: 'SPBU Pertamina Kuningan Rasuna Said',          brand: 'pertamina', store: 'familymart',   mush: true, dome: true,  rest: true, ev: true,  busy: 1.35 },
    { id: 'w487578120', name: 'SPBU Pertamina Mampang Prapatan',              brand: 'pertamina', store: 'bright',       mush: true, dome: false, rest: true, ev: false, busy: 1.20 },
    { id: 'w761841671', name: 'SPBU Pertamina COCO 31.102.02 Abdul Muis',     brand: 'pertamina', store: 'bright',       mush: true, dome: false, rest: true, ev: true,  busy: 1.35 },

    /* Shell (10 Real OSM Sites — Yellow-Red Pectin Canopy + Shell Select / Deli2Go / KFC!) */
    { id: 'w1319706058', name: 'SPBU Shell Kyai Tapa-1',          brand: 'shell', store: 'shell_select', mush: true, dome: false, rest: true, ev: false, busy: 1.30 },
    { id: 'w1319706064', name: 'SPBU Shell S. Parman-1',          brand: 'shell', store: 'shell_select', mush: true, dome: false, rest: true, ev: true,  busy: 1.25 },
    { id: 'w1319706062', name: 'SPBU Shell Kemanggisan-1',        brand: 'shell', store: 'shell_select', mush: true, dome: false, rest: true, ev: false, busy: 1.15, yawOverride: 3.105, roadDistOverride: 29.0 },
    { id: 'w1318966800', name: 'SPBU Shell RP Soeroso Menteng',   brand: 'shell', store: 'shell_select', mush: true, dome: false, rest: true, ev: true,  busy: 1.20 },
    { id: 'w1318966798', name: 'SPBU Shell Menteng-1',            brand: 'shell', store: 'shell_select', mush: true, dome: false, rest: true, ev: false, busy: 1.20 },
    { id: 'w1318966802', name: 'SPBU Shell Prof. Dr. Satrio',     brand: 'shell', store: 'shell_select', mush: true, dome: false, rest: true, ev: true,  busy: 1.30 },
    { id: 'w1319706046', name: 'SPBU Shell Tentara Pelajar',      brand: 'shell', store: 'shell_select', mush: true, dome: false, rest: true, ev: false, busy: 1.20 },
    { id: 'w1319706055', name: 'SPBU Shell Tendean-1',            brand: 'shell', store: 'shell_select', mush: true, dome: false, rest: true, ev: false, busy: 1.20 },
    { id: 'w1319706051', name: 'SPBU Shell Gatot Subroto-1',      brand: 'shell', store: 'shell_select', mush: true, dome: false, rest: true, ev: true,  busy: 1.30 },
    { id: 'w1319706053', name: 'SPBU Shell Mampang · KFC',        brand: 'shell', store: 'kfc_shell',    mush: true, dome: false, rest: true, ev: false, busy: 1.30 },

    /* BP-AKR (Tomang Raya w521437857 — Green-Gold Helios Canopy + Wild Bean Cafe / TUKU!) */
    { id: 'w521437857',  name: 'SPBU bp Ultimate & Wild Bean Cafe Tomang', brand: 'bp', store: 'wild_bean', mush: true, dome: false, rest: true, ev: true, busy: 1.35 },

    /* VIVO (2 Real OSM Sites — Blue-Cyan Canopy + Alfamart / FamilyMart!) */
    { id: 'w1317971455', name: 'SPBU VIVO Cideng · Balikpapan',   brand: 'vivo', store: 'alfamart',   mush: true, dome: false, rest: true, ev: false, busy: 1.25 },
    { id: 'w1317971450', name: 'SPBU VIVO Tendean',               brand: 'vivo', store: 'familymart', mush: true, dome: false, rest: true, ev: false, busy: 1.15 },
  ];

  for (const cfg of ALL_OSM_SPBUS) {
    const rec = REC.b.find(x => x.id === cfg.id);
    if (!rec || !rec.r || !rec.r[0]) continue;
    const rg = orient([pts2(rec.r[0])])[0];
    const ob = obbOf(rg);
    const autoAxis = findNearestRoadAxis(ob.cx, ob.cz, ob.a);
    const yaw = cfg.yawOverride !== undefined ? cfg.yawOverride : autoAxis.yaw;
    const roadDist = cfg.roadDistOverride !== undefined ? cfg.roadDistOverride : autoAxis.roadDist;
    const canL = Math.max(16.5, Math.min(27.0, Math.max(ob.L, ob.W) * 0.90));
    const canW = Math.max(10.5, Math.min(15.0, Math.min(ob.L, ob.W) * 0.88));
    const nIslands = canW >= 12.8 ? 3 : 2;
    const hasBack = Math.max(ob.L, ob.W) >= 18.0 || cfg.brand === 'shell' || cfg.brand === 'bp';
    let built = false;
    addDet(cfg.id, ({ fid }) => {
      built = true;
      buildSpbuStation({
        name: cfg.name, brand: cfg.brand, storeType: cfg.store,
        hasMusholla: cfg.mush, mushollaDome: cfg.dome, hasRestroom: cfg.rest,
        hasNitrogen: true, hasAtm: hasBack, hasEvCharger: cfg.ev,
        cx: ob.cx, cz: ob.cz, yaw, canL, canW, nIslands,
        hasBackBuilding: hasBack, roadDist, busyBias: cfg.busy, fid,
      });
    });
    if (!built) {
      buildSpbuStation({
        name: cfg.name, brand: cfg.brand, storeType: cfg.store,
        hasMusholla: cfg.mush, mushollaDome: cfg.dome, hasRestroom: cfg.rest,
        hasNitrogen: true, hasAtm: hasBack, hasEvCharger: cfg.ev,
        cx: ob.cx, cz: ob.cz, yaw, canL, canW, nIslands,
        hasBackBuilding: hasBack, roadDist, busyBias: cfg.busy, fid: -1,
      });
    }
  }

  /* ============================================================================
     C) REAL 12-JOINT HUMAN PETUGAS SPBU & CUSTOMERS ROUTED THROUGH SINGLE `ctx.extraPeds`!
        (ZERO low-poly BoxGeometry/SphereGeometry fake human InstancedMeshes, ZERO extra draw calls!)
     ============================================================================ */
  let maxAtts = 0, maxCusts = 0;
  for (const st of STATIONS) {
    maxAtts += st.attendants.length;
    maxCusts += st.lanes.length;
  }
  const maxSpbuPeds = Math.max(1, maxAtts + maxCusts);
  const _drvFallbackCol = new THREE.Color(0x2c4466);

  /* ============================================================================
     D) PER-FRAME TICK (`ctx.stepSpbuSim(dt, hour, t)`)
        Animates night canopy light pools & feeds brand-uniformed attendants, drivers
        & minimarket/musholla walkers directly into JakSim's real detailed 12-joint pedMesh!
     ============================================================================ */
  let _auditTicks = 0;
  ctx.stepSpbuSim = (rawDt, hour = 9.0, t = 0) => {
    const dt = Math.min(0.08, Math.max(0.001, rawDt || 0.016));
    const nightK = Math.max(0, Math.min(1, (hour >= 17.4 ? (hour - 17.4) / 1.4 : (hour <= 6.2 ? (6.2 - hour) / 1.4 : 0))));
    matCanopyPool.opacity = nightK * 0.92;

    const extraPeds = ctx.extraPeds;
    const slotBuf = extraPeds ? extraPeds.begin('spbu', maxSpbuPeds + 8) : null;

    let liveFueling = 0, liveQueued = 0, dockedCount = 0;
    const brandCounts = { pertamina: 0, shell: 0, bp: 0, vivo: 0 };
    const storeCounts = {};

    for (let si = 0; si < STATIONS.length; si++) {
      const st = STATIONS[si];
      brandCounts[st.brand] = (brandCounts[st.brand] || 0) + 1;
      storeCounts[st.storeType] = (storeCounts[st.storeType] || 0) + 1;
      if (st.dock) dockedCount++;

      for (let li = 0; li < st.lanes.length; li++) {
        const ln = st.lanes[li];
        const att = st.attendants[ln.attendantIdx];
        const fv = ln.fuelingVeh; // REAL traffic.js NPC vehicle currently stopped at this pump!
        att.active = !!fv;
        if (fv) liveFueling++;
        liveQueued += ln.queue ? ln.queue.length : 0;

        /* Only render SPBU fueling attendants & drivers actively servicing a REAL fueling vehicle (zero decorative statues or fake cosine ping-pong walkers!) */
        if (slotBuf && fv) {
          const au = att.uHome + 0.32;
          const av = att.vHome + att.faceSign * 0.52;
          const [ax, az] = st.f.P(au, av);
          const faceYaw = st.f.ry + (att.faceSign < 0 ? Math.PI : 0) - Math.PI * 0.5;
          extraPeds.push(
            slotBuf, ax, 0.24, az, faceYaw,
            0, 1, att.phase,
            att.shirtCol.r, att.shirtCol.g, att.shirtCol.b, 1.0
          );
          if (fv.type !== 'moto') {
            const [dx, dz] = st.f.P(-0.55, ln.laneV - att.faceSign * 1.48);
            const cYaw = st.f.ry + (att.faceSign < 0 ? 0 : Math.PI) - Math.PI * 0.5;
            extraPeds.push(
              slotBuf, dx, 0.24, dz, cYaw,
              0, 2, att.phase + 1.7,
              _drvFallbackCol.r, _drvFallbackCol.g, _drvFallbackCol.b, 1.0
            );
          }
        }
      }
    }

    _auditTicks++;
    if (_auditTicks <= 5 || _auditTicks % 30 === 0) {
      window.__spbuAudit = {
        stations: STATIONS.length,
        dockedStations: dockedCount,
        brands: brandCounts,
        stores: storeCounts,
        liveRealNpcFueling: liveFueling,
        liveRealNpcInSpbu: liveQueued,
        totalAttendants: maxAtts,
        ticks: _auditTicks,
        list: STATIONS.map(s => ({
          id: s.id, name: s.name, brand: s.brand, store: s.storeType,
          cx: Math.round(s.cx), cz: Math.round(s.cz), docked: !!s.dock,
          q: s.lanes.reduce((a, l) => a + l.queue.length, 0),
        })),
      };
    }
  };

  ctx.stepSpbuSim(0.016, 9.0, 0);
}
