import { buildBoulevard, buildPlazaSimas } from './fachrudin-sirih.js';
import * as THREE from 'three';
import { tubeBetween } from '../arch/tectonic-kernel.js';
import { put3DText } from './text-3d.js';

/**
 * Pasar Tanah Abang Core District & Underpass Tanah Abang Architectural Module
 * 1:1 Verified against 2025 Google Street View (panoid jt7OFNjuvKUOQWd7cHolaw + Jl. KH Mas Mansyur,
 * Jl. H. Fachrudin, Jl. Kebon Jati, Gg. Pocin), 2025 Google Satellite rooftops, and aerial photography:
 *  - Pasar Tanah Abang Blok A (w497048673, 54 m — visibly taller than Blok B):
 *      butter-cream fluted towers with twin circular emerald medallions & red-white Cordoba arches,
 *      monumental open white-and-dark-green interlocking arabesque diamond crown (y = 42..54 m),
 *      30°-rotated turquoise-teal/silver hipped NE roof pavilion, Masjid Al-Arqom terrace, west MEP courts,
 *      cantilevered Pintu Timur canopy & 3D extruded BLOK A channel lettering.
 *  - Pasar Tanah Abang Blok B (w497048672, 44 m):
 *      warm butter-cream massing, crenellated Islamic merlon cornice, two monumental projecting portals
 *      housing TRUE curved pointed Moorish arches of deep recessed mullioned blue glass, vivid emerald-lime
 *      arabesque relief panels, 2-row Islamic arcade frieze, dark-bronze top louver band,
 *      REAL 3D extruded emerald-green PUSAT GROSIR BLOK B & red ground-canopy BLOK B channel letters,
 *      fluted corner towers with red-white striped Cordoba pointed-arch windows & circular green medallions,
 *      true curved quarter-cylinder SE black LED videotron + BNI ATM, sweeping white/cream SW curved 4-level
 *      open concrete parking ramp, and clean zero-overhang rooftop (centered Masjid Fatahillah white terrace
 *      with 45° diamond star paving, golden-cream ribbed ogive dome & 4 turrets, 3 neat parallel skylights,
 *      and grouped NE HVAC yard).
 *  - JMTA Skybridge (E-W over Underpass): 3-story warm tan-ochre enclosed bridge with silver-mullioned
 *      sliding ribbon windows, stepped pilasters, upturned crimson-red traditional pavilion end roofs,
 *      rooftop mesh safety rail, twin green barrel-vaulted west canopies, 3D JMTA lettering, & 4 chevron piers.
 *  - Blok B-C Skybridge (w1489566143): 2-story pale mint-green & cream elevated bridge (y = 5.8..14.4 m,
 *      100% clear Jl. H. Fachrudin below) with ribbed silver roof & 3D BLOK B - C lettering.
 *  - Blok C (w155110264): sky-blue & crisp white market with dark-blue lower trim, blue-glass connector tower,
 *      3D BLOK C letters, awnings, clean rooftop penthouses & HVAC.
 *  - PGMTA (w155106922): golden-ochre tiled SW drum with vertical red-framed glass, twin-winged red steel
 *      roof crown & 3D METRO letters, vertical coral stripes on white facade, 6-level white louvered parking
 *      decks, reflective teal-glass wing, & pale sage-grey grooved concrete rooftop parking deck with cars.
 *  - Masjid Jami' Al-Ma'mur (w492944998): 3-tiered terracotta limasan roof, emerald ogive dome with gold ribs,
 *      twin octagonal minarets, 3 black-white ablaq portals, emerald-tiled perimeter fence & gate, palm BTS tower.
 *  - Underpass Tanah Abang (3 open cuts + 2 covered decks): vertical-panel precast concrete walls, red-brick
 *      sidewalks & center median with black-yellow kanstin curbs & twin-arm lamps, exact golden-ochre Betawi
 *      square-ring X-frame balustrades with alternating green center rings, black-yellow chevron portal beams,
 *      slatted silver-grey tunnel ceiling soffits with green trim & warm LEDs, height-limit bar, dual green bike lanes.
 *  - Contextual district (Blok F with 3D BLOK F letters, octagonal north lightwell, SW emerald pavilion & N-S monitor;
 *      Blok F1/F2 halls + Pos Polisi + Pos Damkar; Blok A north annex + Kapitan Lim; Ramayana, Masjid Al-Munawwarah,
 *      Menara Tekno, Bank Sinarmas, Boulevard) + dense living Tanah Abang streetscape & transit lay-bys.
 */
export function initTanahAbangCore(ctx, shared) {
  const {
    frame, gable, hip, offR, safeInset, hollowParapet, polyLimasan,
    dominantWallAngle, safeRoofBox, curvedCornerHousing,
  } = ctx.LK;
  /* These precincts were written for the retired safeRoofBox(ring, angle, inset) -> {L, W, a} API.
     Map onto the kernel box (largest inscribed rect, dominant-wall frame) so L/W/a are real numbers. */
  const roofRectLW = (rg, inset) => {
    const sb = safeRoofBox(rg, { margin: inset, maxW: 1e4, maxD: 1e4 });
    return sb ? { ...sb, L: sb.pw, W: sb.pd, a: sb.ang } : null;
  };
  const {
    LMK, OCC, addDet, archSolidPBR, box, cyl, edges, ext, goldM,
    lampLM, matAndesite, matBpGrn, matBrassPBR, matCoolGrey, matCyanGlass,
    matDarkCharc, matLeafD, matLeafL, matTerra, matWhiteClean, mkArchSign,
    placeSignOnEdge, putArchSign, spbuBlu, spbuRed, spbuYel, stoneLM, tileM,
    w1Champ, w1SkyGlass, woodLM,
  } = ctx;
  const {
    matTaCream, matTaOrange, matTaDarkBronze, matRusunCoral, matBlackMarble,
    matAluSilver, matHarkitTeal, matPeninPeach, matCemLawn, matWaterBasin,
    makeLabelSign, longestEdges, pushOccRect,
  } = shared;

  /* ---------- 1:1 Photo-Verified Tanah Abang PBR Materials (shared archSolidPBR -> 0 new patch() shader keys!) ---------- */
  const matTaButter   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xede0b8, roughness: 0.54, metalness: 0.03 }), 'taCoreButtr', { scale: 0.36, wetK: 0.22 });
  const matTaBrightGrn= archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x5db834, roughness: 0.48, metalness: 0.05 }), 'taCoreBGrn',  { scale: 0.44, wetK: 0.20 });
  const matTaSage     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x6f9e58, roughness: 0.54, metalness: 0.05 }), 'taCoreSage',  { scale: 0.44, wetK: 0.22 });
  const matTaDarkGrn  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x163826, roughness: 0.56, metalness: 0.08 }), 'taCoreDGrn',  { scale: 0.44, wetK: 0.20 });
  const matTaCrownTeal= archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x4ba59e, roughness: 0.46, metalness: 0.16 }), 'taCoreCTeal', { scale: 0.42, wetK: 0.20 });
  const matTaJmtaTan  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xdca66a, roughness: 0.56, metalness: 0.04 }), 'taCoreJTan',  { scale: 0.40, wetK: 0.22 });
  const matTaJmtaRed  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb53429, roughness: 0.46, metalness: 0.08 }), 'taCoreJRed',  { scale: 0.44, wetK: 0.20 });
  const matTaBlokCBlu = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x82b4dc, roughness: 0.52, metalness: 0.06 }), 'taCoreCBlu',  { scale: 0.40, wetK: 0.22 });
  const matTaBlokCNvy = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x26548a, roughness: 0.50, metalness: 0.08 }), 'taCoreCNvy',  { scale: 0.42, wetK: 0.20 });
  const matTaPgmtaRoof= archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x6e857e, roughness: 0.78, metalness: 0.05 }), 'taCorePRoof', { scale: 0.48, wetK: 0.26 });
  const matTaBataRed  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x9e4c3a, roughness: 0.82, metalness: 0.02 }), 'taCoreBata',  { scale: 0.46, wetK: 0.26 });
  const matTaMint     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb4d6c2, roughness: 0.48, metalness: 0.06 }), 'taCoreMint',  { scale: 0.38, wetK: 0.20 });
  const matTaSkyTrim  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x7ea6c2, roughness: 0.48, metalness: 0.14 }), 'taCoreSkyT',  { scale: 0.42, wetK: 0.20 });
  const matTaOchre    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd09e42, roughness: 0.56, metalness: 0.05 }), 'taCoreOchre', { scale: 0.40, wetK: 0.22 });
  const matTaSand     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd9c298, roughness: 0.60, metalness: 0.03 }), 'taCoreSand',  { scale: 0.38, wetK: 0.24 });
  const matTaCoral    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc9644d, roughness: 0.54, metalness: 0.05 }), 'taCoreCoral', { scale: 0.42, wetK: 0.22 });
  const matTaGoldLat  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xcba865, roughness: 0.44, metalness: 0.24 }), 'taCoreGoldL', { scale: 0.46, wetK: 0.18 });
  const matTaSlate    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x68707a, roughness: 0.56, metalness: 0.24 }), 'taCoreSlate', { scale: 0.44, wetK: 0.22 });
  const matTaEmerald  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x166b47, roughness: 0.42, metalness: 0.14 }), 'taCoreEmer',  { scale: 0.42, wetK: 0.20 });
  const matTaTurq     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x268c8a, roughness: 0.40, metalness: 0.12 }), 'taCoreTurq',  { scale: 0.42, wetK: 0.18 });
  const matTaRoofDeck = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x7a7770, roughness: 0.80, metalness: 0.05 }), 'taCoreDeck',  { scale: 0.50, wetK: 0.28 });
  const matTaPavSlate = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x52747a, roughness: 0.48, metalness: 0.24 }), 'taCorePavSl', { scale: 0.44, wetK: 0.22 });
  const matTaRoofBitumen = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3b3f44, roughness: 0.84, metalness: 0.06 }), 'taCoreBitum', { scale: 0.52, wetK: 0.30 });
  const matTaTerracottaPave = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc98b74, roughness: 0.72, metalness: 0.03 }), 'taCoreTPave', { scale: 0.42, wetK: 0.26 });
  const matTaLedBlk   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x11151d, roughness: 0.18, metalness: 0.36 }), 'taCoreLedB',  { scale: 0.36, wetK: 0.12 });
  const matTaBikeGrn  = archSolidPBR(new THREE.MeshStandardMaterial({
    color: 0x1e8f4e, roughness: 0.68, metalness: 0.02,
    polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -8,
  }), 'taCoreBike', { scale: 0.45, wetK: 0.20 });
  const matTaMarkWht  = archSolidPBR(new THREE.MeshStandardMaterial({
    color: 0xf0efe8, roughness: 0.58, metalness: 0.02,
    polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -8,
  }), 'taCoreMrkW', { scale: 0.45, wetK: 0.16 });
  const matTaBajajBlu = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1c64b0, roughness: 0.36, metalness: 0.32 }), 'taCoreBajaj', { scale: 0.40, wetK: 0.16 });
  const matTaMikroBlu = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x52a8d8, roughness: 0.38, metalness: 0.24 }), 'taCoreMikro', { scale: 0.40, wetK: 0.16 });
  const matTaPurp     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x5c3e8c, roughness: 0.58, metalness: 0.04 }), 'taCorePurp',  { scale: 0.44, wetK: 0.20 });

  const V3 = p => new THREE.Vector3(p[0], p[1], p[2]);
  const outSign = (e, cx, cz) => {
    const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
    return ((mx - cx) * e.fr.v[0] + (mz - cz) * e.fr.v[1]) >= 0 ? 1 : -1;
  };
  const h01 = (a, b = 0) => {
    const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };

  /* ---------- Architectural Geometry Helpers ---------- */
  const domeRadAt = (r, t) => {
    if (t >= 1) return 0.02;
    const swell = 1.0 + 0.08 * Math.sin(Math.min(1, t * 2.2) * Math.PI);
    return Math.max(0.02, r * 0.96 * swell * Math.pow(Math.cos(t * Math.PI * 0.5), 0.78));
  };
  const buildOnionDome = (x, z, y0, r, h, seg = 18) => {
    const prof = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      prof.push(new THREE.Vector2(domeRadAt(r, t), h * t));
    }
    return new THREE.LatheGeometry(prof, seg).translate(x, y0, z);
  };
  const putDomeRibs = (x, z, y0, r, h, mat, fid, nRib = 8, ribR = 0.11) => {
    for (let rk = 0; rk < nRib; rk++) {
      const ang = (rk / nRib) * Math.PI * 2;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      for (let s = 0; s < 6; s++) {
        const t0 = s / 6, t1 = (s + 1) / 6;
        const r0 = domeRadAt(r, t0) + ribR * 0.55, r1 = domeRadAt(r, t1) + ribR * 0.55;
        LMK.put(mat, tubeBetween(
          V3([x + ca * r0, y0 + h * t0, z + sa * r0]),
          V3([x + ca * r1, y0 + h * t1, z + sa * r1]),
          ribR, 4,
        ), fid);
      }
    }
  };
  const putMashrabiyaBay = (fr, s, dvOut, y0, w, h, d, panelMat, frameMat, fid, diagStep = 3.2) => {
    LMK.put(panelMat, box(fr, s, dvOut, y0, w, h, d), fid);
    const dvRib = dvOut + (dvOut < 0 ? -d * 0.52 : d * 0.52);
    const cols = Math.max(2, Math.round(w / diagStep)), rows = Math.max(2, Math.round(h / diagStep));
    for (let i = 0; i <= cols; i++) {
      const du = s - w * 0.5 + (i / cols) * w;
      LMK.put(frameMat, box(fr, du, dvRib, y0, 0.20, h, 0.16), fid);
    }
    for (let j = 0; j <= rows; j++) {
      const yy = y0 + (j / rows) * h;
      LMK.put(frameMat, box(fr, s, dvRib, yy - 0.09, w + 0.14, 0.18, 0.16), fid);
    }
    for (let j = 0; j < rows; j++) {
      const ya = y0 + (j / rows) * h, yb = y0 + ((j + 1) / rows) * h;
      for (let i = 0; i < cols; i++) {
        const xa = s - w * 0.5 + (i / cols) * w, xb = s - w * 0.5 + ((i + 1) / cols) * w;
        LMK.put(frameMat, tubeBetween(V3(fr.P3(xa + 0.10, dvRib, ya + 0.10)), V3(fr.P3(xb - 0.10, dvRib, yb - 0.10)), 0.06, 4), fid);
        LMK.put(frameMat, tubeBetween(V3(fr.P3(xb - 0.10, dvRib, ya + 0.10)), V3(fr.P3(xa + 0.10, dvRib, yb - 0.10)), 0.06, 4), fid);
      }
    }
  };
  /* TRUE 3D Extruded Pointed Moorish Arch Spandrel Surround (real curved ogive cutout over deep recessed mullioned glass!) */
  const putPointedArchPortal = (fr, sCenter, sOut, yBase, totalW, totalH, archW, archSpringH, archApexH, panelMat, trimMat, fid) => {
    const hw = totalW * 0.5, ahw = archW * 0.5;
    const sh = new THREE.Shape();
    sh.moveTo(-hw, 0); sh.lineTo(hw, 0); sh.lineTo(hw, totalH); sh.lineTo(-hw, totalH); sh.closePath();
    const hole = new THREE.Path();
    hole.moveTo(-ahw, 0);
    hole.lineTo(-ahw, archSpringH);
    hole.quadraticCurveTo(-ahw * 0.92, archSpringH + (archApexH - archSpringH) * 0.68, 0, archApexH);
    hole.quadraticCurveTo( ahw * 0.92, archSpringH + (archApexH - archSpringH) * 0.68, ahw, archSpringH);
    hole.lineTo(ahw, 0);
    hole.closePath();
    sh.holes.push(hole);

    const depth = 0.72;
    const gArch = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 14 });
    /* Local shape sits in XY with +Z extrusion. Map X -> fr.u, Y -> +Y, Z -> outward normal sOut*fr.v */
    const ox = fr.v[0] * sOut, oz = fr.v[1] * sOut;
    const basis = new THREE.Matrix4().makeBasis(
      new THREE.Vector3(oz, 0, -ox),
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(ox, 0, oz),
    );
    gArch.applyMatrix4(basis);
    const [px, pz] = fr.P(sCenter, sOut * 1.45);
    gArch.translate(px, yBase, pz);
    LMK.put(panelMat, gArch, fid);

    /* Crisp stepped butter-cream ogive arch molding outline around the pointed glass opening */
    const steps = 10;
    const archPt = (side, t) => {
      const p0x = side * ahw, p0y = archSpringH;
      const p1x = side * ahw * 0.92, p1y = archSpringH + (archApexH - archSpringH) * 0.68;
      const p2x = 0, p2y = archApexH;
      const mt = 1 - t;
      return [mt * mt * p0x + 2 * mt * t * p1x + t * t * p2x, mt * mt * p0y + 2 * mt * t * p1y + t * t * p2y];
    };
    const dvTrim = sOut * 2.18;
    for (const side of [-1, 1]) {
      LMK.put(trimMat, box(fr, sCenter + side * (ahw + 0.22), dvTrim, yBase, 0.46, archSpringH, 0.36), fid);
      for (let i = 0; i < steps; i++) {
        const [x0, y0] = archPt(side, i / steps), [x1, y1] = archPt(side, (i + 1) / steps);
        LMK.put(trimMat, tubeBetween(
          V3(fr.P3(sCenter + x0 * (sOut < 0 ? -1 : 1), dvTrim, yBase + y0)),
          V3(fr.P3(sCenter + x1 * (sOut < 0 ? -1 : 1), dvTrim, yBase + y1)),
          0.26, 6,
        ), fid);
      }
    }
    /* Deep recessed mullioned blue curtain glass strictly IN FRONT of backing wall (sOut*1.10) & RECESSED behind arch face (sOut*2.18)! */
    LMK.put(w1SkyGlass, box(fr, sCenter, sOut * 1.34, yBase, archW + 0.8, archApexH + 0.6, 0.32), fid);
    for (let c = -2; c <= 2; c++) {
      LMK.put(matAluSilver, box(fr, sCenter + c * (archW / 5), sOut * 1.54, yBase, 0.22, archApexH - 0.4, 0.20), fid);
    }
    for (let r = 1; r <= 6; r++) {
      LMK.put(matAluSilver, box(fr, sCenter, sOut * 1.54, yBase + r * 3.1, archW - 0.3, 0.18, 0.20), fid);
    }
  };
  /* Fluted butter-cream corner tower with narrow vertical glass shaft, red-white striped Cordoba arch & green star medallion! */
  const putTaCornerTower = (tx, tz, yaw, H, isBlokA, fid) => {
    const ft = frame(tx, tz, yaw);
    const tw = 6.8;
    LMK.put(matTaButter,    box(ft, 0, 0, -0.15, tw, H + 2.4, tw), fid);
    LMK.put(matBlackMarble, box(ft, 0, 0, -0.15, tw + 0.18, 5.4, tw + 0.18), fid);
    /* Crisp fluted corner pilasters + crenellated merlon battlement crown */
    for (const su of [-tw * 0.48, tw * 0.48]) for (const sv of [-tw * 0.48, tw * 0.48]) {
      LMK.put(matTaButter, box(ft, su, sv, 5.4, 0.72, H - 3.0, 0.72), fid);
    }
    LMK.put(matTaButter, box(ft, 0, 0, H + 2.1, tw + 0.55, 0.55, tw + 0.55), fid);
    for (let m = -3.0; m <= 3.0; m += 1.2) {
      for (const sd of [-1, 1]) {
        LMK.put(matTaButter, box(ft, m, sd * (tw * 0.5 + 0.12), H + 2.65, 0.52, 0.65, 0.38), fid);
        LMK.put(matTaButter, box(ft, sd * (tw * 0.5 + 0.12), m, H + 2.65, 0.38, 0.65, 0.52), fid);
      }
    }
    /* Narrow vertical blue-glass window shaft + authentic RED-AND-WHITE STRIPED CORDOBA POINTED ARCH WINDOW! */
    const yArch = H - 10.8;
    LMK.put(w1SkyGlass, box(ft, 0, 0, 6.2, 1.85, yArch - 5.4, tw + 0.24), fid);
    LMK.put(w1SkyGlass, box(ft, 0, 0, 6.2, tw + 0.24, yArch - 5.4, 1.85), fid);
    for (let fl = 0; fl < 7; fl++) {
      const yy = 8.4 + fl * 3.4;
      if (yy < yArch - 0.5) {
        LMK.put(matTaButter, box(ft, 0, 0, yy, 2.0, 0.24, tw + 0.32), fid);
        LMK.put(matTaButter, box(ft, 0, 0, yy, tw + 0.32, 0.24, 2.0), fid);
      }
    }
    /* Red-and-white striped Cordoba horseshoe arch voussoirs on both exposed tower faces */
    for (let a = 0; a <= 8; a++) {
      const ang = (a / 8) * Math.PI;
      const d = Math.cos(ang) * 1.15;
      const dy = Math.sin(ang) * 1.65;
      const vm = a % 2 === 0 ? matTaJmtaRed : matWhiteClean;
      LMK.put(vm, box(ft, d, 0, yArch + dy, 0.42, 0.46, tw + 0.48), fid);
      LMK.put(vm, box(ft, 0, d, yArch + dy, tw + 0.48, 0.46, 0.42), fid);
    }
    /* Iconic square-framed circular EMERALD-GREEN geometric medallions near tower top (2 stacked on taller Blok A!) */
    const medYs = isBlokA ? [H - 6.8, H - 2.4] : [H - 2.6];
    for (const my of medYs) {
      LMK.put(matWhiteClean,  box(ft, 0, 0, my, 3.3, 3.3, tw + 0.32), fid);
      LMK.put(matWhiteClean,  box(ft, 0, 0, my, tw + 0.32, 3.3, 3.3), fid);
      LMK.put(matTaBrightGrn, box(ft, 0, 0, my + 0.35, 2.6, 2.6, tw + 0.42), fid);
      LMK.put(matTaBrightGrn, box(ft, 0, 0, my + 0.35, tw + 0.42, 2.6, 2.6), fid);
    }
  };
  const putRoofHvacRow = (fr, u0, u1, v, y0, fid) => {
    const span = Math.abs(u1 - u0);
    const n = Math.max(2, Math.floor(span / 4.2));
    LMK.put(matDarkCharc, box(fr, (u0 + u1) * 0.5, v, y0, span + 1.0, 0.32, 3.4), fid);
    for (let i = 0; i < n; i++) {
      const u = u0 + ((i + 0.5) / n) * (u1 - u0);
      LMK.put(matWhiteClean, box(fr, u, v, y0 + 0.32, 2.4, 1.50, 2.1), fid);
      LMK.put(matDarkCharc,  cyl(...fr.P(u, v), y0 + 1.82, 0.22, 0.68, 0.68, 8), fid);
    }
  };
  const roofCarMats = [matWhiteClean, matAluSilver, matDarkCharc, matTaBajajBlu, spbuRed, matTaSlate];
  const putRoofCar = (fr, du, dv, y0, yawOff, idx, fid) => {
    const [px, pz] = fr.P(du, dv);
    const fc = frame(px, pz, fr.a + yawOff);
    const m = roofCarMats[idx % roofCarMats.length];
    LMK.put(m, box(fc, 0, 0, y0 + 0.16, 4.0, 0.58, 1.68), fid);
    LMK.put(m, box(fc, -0.15, 0, y0 + 0.74, 2.15, 0.46, 1.46), fid);
    LMK.put(w1SkyGlass, box(fc, -0.15, 0, y0 + 0.76, 2.0, 0.38, 1.50), fid);
  };
  const putNabawiCanopy = (fr, du, dv, y0, size, hCol, fid) => {
    const [px, pz] = fr.P(du, dv);
    const fc = frame(px, pz, fr.a);
    const hs = size * 0.5;
    LMK.put(matTaButter, box(fc, 0, 0, y0, 0.88, 0.32, 0.88), fid);
    LMK.put(matWhiteClean, cyl(px, pz, y0 + 0.30, hCol - 0.30, 0.22, 0.25, 8), fid);
    LMK.put(lampLM, cyl(px, pz, y0 + hCol - 0.58, 0.18, 0.28, 0.28, 8), fid);
    LMK.put(matTaSand, box(fc, 0, 0, y0 + hCol - 0.14, size * 0.92, 0.14, size * 0.92), fid);
    LMK.put(matWhiteClean, hip(fc, -hs, hs, -hs, hs, y0 + hCol, y0 + hCol + 1.05), fid);
    const apex = V3(fc.P3(0, 0, y0 + hCol + 1.07));
    for (const [cu, cv] of [[-hs, -hs], [hs, -hs], [hs, hs], [-hs, hs]]) {
      LMK.put(matTaGoldLat, tubeBetween(apex, V3(fc.P3(cu, cv, y0 + hCol + 0.02)), 0.08, 4), fid);
    }
    LMK.put(matTaButter, box(fc, 0, -hs + 0.06, y0 + hCol - 0.06, size, 0.18, 0.14), fid);
    LMK.put(matTaButter, box(fc, 0,  hs - 0.06, y0 + hCol - 0.06, size, 0.18, 0.14), fid);
    LMK.put(matTaButter, box(fc, -hs + 0.06, 0, y0 + hCol - 0.06, 0.14, 0.18, size), fid);
    LMK.put(matTaButter, box(fc,  hs - 0.06, 0, y0 + hCol - 0.06, 0.14, 0.18, size), fid);
    LMK.put(goldM, cyl(px, pz, y0 + hCol + 1.04, 0.58, 0.04, 0.11, 6), fid);
  };
  const putRibbedSkylight = (fr, du, dv, lenU, widV, y0, curbH, ridgeH, nRibs, fid) => {
    const [px, pz] = fr.P(du, dv);
    const fs = frame(px, pz, fr.a);
    const hu = lenU * 0.5, hv = widV * 0.5;
    LMK.put(matDarkCharc, box(fs, 0, 0, y0, lenU + 0.24, 0.14, widV + 0.24), fid);
    LMK.put(matTaButter,  box(fs, 0, 0, y0 + 0.12, lenU, curbH - 0.12, widV), fid);
    const ye = y0 + curbH, yr = ye + ridgeH;
    const sk = gable(fs, -hu, hu, hv + 0.15, ye, yr, 0.22);
    LMK.put(w1SkyGlass,  sk.roof, fid);
    LMK.put(matTaButter, sk.ends, fid);
    for (const su of [-hu - 0.04, hu + 0.04]) {
      LMK.put(matDarkCharc, box(fs, su, 0, ye + 0.18, 0.16, ridgeH * 0.55, widV * 0.55), fid);
    }
    const ribs = Math.max(2, nRibs);
    for (let i = 0; i <= ribs; i++) {
      const ru = -hu + (i / ribs) * lenU;
      const topPt = V3(fs.P3(ru, 0, yr + 0.07));
      LMK.put(matAluSilver, tubeBetween(topPt, V3(fs.P3(ru, -(hv + 0.22), ye - 0.02)), 0.09, 4), fid);
      LMK.put(matAluSilver, tubeBetween(topPt, V3(fs.P3(ru,  (hv + 0.22), ye - 0.02)), 0.09, 4), fid);
    }
    LMK.put(matAluSilver, box(fs, 0, 0, yr - 0.06, lenU + 0.45, 0.28, 0.48), fid);
  };
  const putChillerBank = (fr, du, dv, y0, lenU, widV, h, nFans, fid) => {
    LMK.put(matDarkCharc,  box(fr, du, dv, y0, lenU + 0.35, 0.26, widV + 0.35), fid);
    LMK.put(matWhiteClean, box(fr, du, dv, y0 + 0.26, lenU, h - 0.26, widV), fid);
    for (const sgn of [-1, 1]) {
      LMK.put(matTaSlate, box(fr, du, dv + sgn * (widV * 0.5 + 0.02), y0 + 0.46, lenU - 0.65, h - 0.72, 0.12), fid);
    }
    LMK.put(matAluSilver, box(fr, du, dv, y0 + h - 0.12, lenU + 0.14, 0.14, widV + 0.14), fid);
    const nf = Math.max(1, nFans);
    for (let i = 0; i < nf; i++) {
      const fu = du - lenU * 0.5 + ((i + 0.5) / nf) * lenU;
      const [fx, fz] = fr.P(fu, dv);
      const rad = Math.min(0.86, widV * 0.34);
      LMK.put(matAluSilver, cyl(fx, fz, y0 + h + 0.02, 0.20, rad + 0.10, rad + 0.12, 10), fid);
      LMK.put(matDarkCharc, cyl(fx, fz, y0 + h + 0.16, 0.14, rad, rad, 10), fid);
    }
  };
  const putPipeRack = (fr, u0, u1, v, y0, pipeH, fid) => {
    const span = Math.abs(u1 - u0);
    const nBents = Math.max(2, Math.round(span / 7.5));
    for (let i = 0; i <= nBents; i++) {
      const bu = u0 + (i / nBents) * (u1 - u0);
      LMK.put(matTaSlate, box(fr, bu, v - 0.75, y0, 0.22, pipeH + 0.24, 0.22), fid);
      LMK.put(matTaSlate, box(fr, bu, v + 0.75, y0, 0.22, pipeH + 0.24, 0.22), fid);
      LMK.put(matTaSlate, box(fr, bu, v, y0 + pipeH - 0.18, 0.22, 0.20, 1.72), fid);
    }
    LMK.put(matWhiteClean, tubeBetween(V3(fr.P3(u0, v - 0.48, y0 + pipeH + 0.08)), V3(fr.P3(u1, v - 0.48, y0 + pipeH + 0.08)), 0.17, 6), fid);
    LMK.put(matAluSilver,  tubeBetween(V3(fr.P3(u0, v + 0.48, y0 + pipeH + 0.08)), V3(fr.P3(u1, v + 0.48, y0 + pipeH + 0.08)), 0.17, 6), fid);
    LMK.put(matAluSilver,  tubeBetween(V3(fr.P3(u0, v,        y0 + pipeH + 0.04)), V3(fr.P3(u1, v,        y0 + pipeH + 0.04)), 0.12, 6), fid);
  };
  const putPlanterTrough = (fr, du, dv, y0, lu, lv, fid) => {
    LMK.put(matTaButter,  box(fr, du, dv, y0, lu, 0.66, lv), fid);
    LMK.put(matDarkCharc, box(fr, du, dv, y0 + 0.12, Math.max(0.4, lu - 0.36), 0.58, Math.max(0.4, lv - 0.36)), fid);
    const horizontal = lu >= lv;
    const len = horizontal ? lu : lv, wid = horizontal ? lv : lu;
    const nClust = Math.max(2, Math.round(len / 2.2));
    for (let i = 0; i < nClust; i++) {
      const off = -len * 0.5 + ((i + 0.5) / nClust) * len;
      const cu = horizontal ? du + off : du;
      const cv = horizontal ? dv : dv + off;
      const s = 0.72 + 0.28 * h01(cu + i * 3.1, cv + i * 7.3);
      const cw = Math.min(wid * 0.84, 1.25 * s), cl = Math.min(len / nClust * 0.92, 1.55 * s);
      const luB = horizontal ? cl : cw, lvB = horizontal ? cw : cl;
      LMK.put(matLeafD, box(fr, cu, cv, y0 + 0.62, luB, 0.64 * s, lvB), fid);
      LMK.put(matLeafL, box(fr, cu + (h01(cu, 1.7) - 0.5) * 0.22, cv + (h01(cv, 2.9) - 0.5) * 0.22, y0 + 0.62 + 0.52 * s, luB * 0.72, 0.48 * s, lvB * 0.72), fid);
    }
  };

  /* ============================================================================
     1. PASAR TANAH ABANG BLOK A (w497048673, 54 m) & BLOK B (w497048672, 44 m)
        1:1 Photo-Verified: butter-cream Islamic-modern massing, true pointed Moorish
        glass arches, vivid emerald-lime arabesque panels, 2-row Islamic arcade frieze,
        dark-bronze top louvers, REAL 3D extruded PUSAT GROSIR BLOK B & BLOK A logos,
        Blok A taller interlocking white-and-dark-green diamond crown + NE teal pavilion,
        Blok B centered zero-overhang Masjid Fatahillah & neat parallel skylight roof!
     ============================================================================ */
  const buildPasarBlokAB = (id, isBlokB) => {
    addDet(id, ({ r, fid, ring, cx, cz }) => {
      const H = isBlokB ? 44.0 : 54.0;
      const Hbase = 44.0; // Shared lower/mid Islamic facade height; Blok A rises +10 m higher with its diamond crown!
      const rCore = safeInset(ring, 0.55);
      const rPark = safeInset(ring, 1.05);

      /* Ground black granite arcade + butter-cream main mass + dark bronze top louver core + recessed deck + hollow parapet */
      LMK.put(matBlackMarble,  ext([offR(ring, 0.08)], -0.15, 5.6), fid);
      LMK.put(w1SkyGlass,      ext([safeInset(ring, 0.75)], 0.5, 5.4), fid);
      LMK.put(matTaButter,     ext([rCore], 5.6, 35.0), fid);
      LMK.put(matTaDarkBronze, ext([rPark], 35.0, Hbase - 1.6), fid);
      if (isBlokB) {
        LMK.put(matTaRoofDeck, ext([safeInset(ring, 0.35)], H - 1.6, H), fid);
        LMK.put(matTaButter,   hollowParapet(ring, H - 1.6, H + 1.45, 0.18, 0.72), fid);
      } else {
        /* Blok A rises 10 m taller (y = 42.4..54.0 m) with closely recessed dark-green louver backing behind framed butter-cream diamond crown */
        LMK.put(matTaButter,   hollowParapet(ring, Hbase - 1.6, Hbase + 0.5, 0.20, 0.65), fid);
        LMK.put(matTaDarkGrn,  ext([safeInset(ring, 0.48)], Hbase - 0.2, H - 0.6), fid);
        LMK.put(matTaRoofDeck, ext([safeInset(ring, 0.45)], H - 0.6, H), fid);
        LMK.put(matTaButter,   hollowParapet(ring, H - 1.0, H + 1.35, 0.16, 0.68), fid);
        LMK.put(matTaCoral,    hollowParapet(ring, H + 1.15, H + 1.42, 0.20, 0.36), fid);
      }

      /* Crisp horizontal butter-cream & emerald cornices separating the 3 authentic facade zones */
      for (const y of [5.4, 16.4, 27.4, 31.2, 34.8, 42.2]) {
        LMK.put(y === 27.4 ? matTaBrightGrn : matTaButter, hollowParapet(ring, y, y + 0.68, 0.24, 0.55), fid);
      }

      /* Exterior Elevations: skip hidden shared Blok A <-> Blok B wall ONLY below y = 44 m;
         for Blok A's taller upper crown (y = 43.2..54.0 m), build the iconic interlocking diamond lattice on ALL 4 sides! */
      const es = edges(ring, 14);
      for (const e of es) {
        const mz = (e.a[1] + e.b[1]) * 0.5;
        const sOut = outSign(e, cx, cz);
        const isSharedSeam = Math.abs(e.t[0]) > 0.85 && Math.abs(mz - 441.5) < 16.0;

        /* Blok A iconic upper framed butter-cream interlocking arabesque diamond screen crown (y = 43.2..53.75 m, ALL 4 sides!) */
        if (!isBlokB) {
          const mxCrown = (e.a[0] + e.b[0]) * 0.5;
          const isCrownEast = Math.abs(e.t[1]) > 0.85 && mxCrown > -1380;
          const padEnd = e.l > 55 ? 5.2 : 3.4;
          const netSpan = Math.max(12.0, e.l - padEnd * 2);
          const nDia = Math.max(4, Math.floor(netSpan / 4.6));
          const dStep = netSpan / nDia;
          const s0 = padEnd;
          const dvCrown = sOut * 0.14;
          const dvFin = -sOut * 0.14;
          for (let sf = s0; sf <= e.l - padEnd; sf += 2.6) {
            LMK.put(matTaSlate, box(e.fr, sf, dvFin, 43.6, 0.22, 9.6, 0.38), fid);
          }
          LMK.put(matTaButter,   box(e.fr, e.l * 0.5, dvCrown, 43.20, e.l - 1.2, 0.75, 0.62), fid);
          LMK.put(matTaBrightGrn,box(e.fr, e.l * 0.5, dvCrown + sOut * 0.08, 43.85, netSpan + 1.2, 0.40, 0.32), fid);
          LMK.put(matTaButter,   box(e.fr, e.l * 0.5, dvCrown, 48.20, netSpan + 1.4, 0.36, 0.48), fid);
          LMK.put(matTaButter,   box(e.fr, e.l * 0.5, dvCrown, 53.00, e.l - 1.2, 0.75, 0.62), fid);
          LMK.put(matTaButter,   box(e.fr, padEnd - 0.70, dvCrown, 43.20, 1.45, 10.4, 0.72), fid);
          LMK.put(matTaButter,   box(e.fr, e.l - padEnd + 0.70, dvCrown, 43.20, 1.45, 10.4, 0.72), fid);
          if (e.l > 55) {
            const nSec = Math.max(3, Math.round(netSpan / 20.0));
            for (let m = 1; m < nSec; m++) {
              const smP = s0 + (m / nSec) * netSpan;
              LMK.put(matTaButter, box(e.fr, smP, dvCrown, 43.20, 1.15, 10.4, 0.68), fid);
            }
          }
          for (let row = 0; row < 2; row++) {
            const ya = 43.8 + row * 4.65, yb = ya + 4.65;
            for (let k = 0; k < nDia; k++) {
              const sa = s0 + k * dStep, sb = sa + dStep, sm = (sa + sb) * 0.5;
              const ym = (ya + yb) * 0.5;
              LMK.put(matTaButter, tubeBetween(V3(e.fr.P3(sm, dvCrown, ya)), V3(e.fr.P3(sb, dvCrown, ym)), 0.22, 4), fid);
              LMK.put(matTaButter, tubeBetween(V3(e.fr.P3(sb, dvCrown, ym)), V3(e.fr.P3(sm, dvCrown, yb)), 0.22, 4), fid);
              LMK.put(matTaButter, tubeBetween(V3(e.fr.P3(sm, dvCrown, yb)), V3(e.fr.P3(sa, dvCrown, ym)), 0.22, 4), fid);
              LMK.put(matTaButter, tubeBetween(V3(e.fr.P3(sa, dvCrown, ym)), V3(e.fr.P3(sm, dvCrown, ya)), 0.22, 4), fid);
            }
          }
          if (isCrownEast) {
            /* Photo-verified green-and-cream scalloped sunburst arch pediment centered above BLOK A */
            const sSun = e.l * 0.52;
            const nRays = 9;
            for (let ri = 0; ri < nRays; ri++) {
              const ang = ((ri + 0.5) / nRays) * Math.PI;
              const du = Math.cos(ang) * 6.4;
              const hRay = 1.65 + Math.sin(ang) * 2.05;
              LMK.put(matTaBrightGrn, box(e.fr, sSun + du, dvCrown + sOut * 0.14, 43.85, 1.35, hRay, 0.34), fid);
              LMK.put(matTaButter,    box(e.fr, sSun + du, dvCrown + sOut * 0.22, 43.85 + hRay - 0.22, 1.48, 0.28, 0.26), fid);
            }
            LMK.put(matTaButter, box(e.fr, sSun, dvCrown + sOut * 0.16, 43.80, 14.2, 0.65, 0.42), fid);
          }
        }

        if (isSharedSeam) continue;

        /* Identify Blok B South sub-edges individually (OSM splits south wall into 3 collinear segments around Blok B-C bridge!):
           - East-South edge (mx > -1410, l ≈ 60 m): 1 monumental portal at s = 30 m with 3D PUSAT GROSIR BLOK B
           - Mid-South edge (-1448 < mx <= -1410, l ≈ 31 m, behind bridge): 0 portals (clean green arabesque bays!)
           - West-South edge (mx <= -1448, l ≈ 77 m): 1 monumental portal at s = 39 m (clean cream crown, exact 1:1 photo!) */
        const mxEdge = (e.a[0] + e.b[0]) * 0.5;
        const isBlokBSouth = isBlokB && Math.abs(e.t[0]) > 0.85 && mz > 480;
        const isSouthEastWing = isBlokBSouth && mxEdge > -1410 && e.l > 45;
        const isSouthWestWing = isBlokBSouth && mxEdge <= -1448 && e.l > 55;
        const isBlokBEast  = isBlokB && Math.abs(e.t[1]) > 0.85 && mxEdge > -1380;
        const isBlokAEast  = !isBlokB && Math.abs(e.t[1]) > 0.85 && mxEdge > -1380;

        const portalLocs = isSouthEastWing ? [e.l * 0.52] : (isSouthWestWing ? [e.l * 0.50] : []);
        const nearPortal = s => portalLocs.some(p => Math.abs(s - p) < 13.5);

        /* Rhythmic butter-cream pilasters + 2 stacked tiers of VIVID EMERALD-LIME arabesque relief panels + 2-row Islamic arcade frieze! */
        const nBay = Math.max(4, Math.floor(e.l / 11.4));
        const bw = e.l / nBay;
        for (let k = 0; k < nBay; k++) {
          const s = (k + 0.5) * bw;
          /* Structural cream pilaster */
          LMK.put(matTaButter, box(e.fr, k * bw, sOut * 0.20, -0.15, 1.15, Hbase + 0.4, 0.96), fid);
          if (k === nBay - 1) LMK.put(matTaButter, box(e.fr, e.l, sOut * 0.20, -0.15, 1.15, Hbase + 0.4, 0.96), fid);
          if (nearPortal(s)) continue;

          /* Lower & Upper vivid emerald-lime arabesque diamond relief wall panels (exact media_1796678874632_fe50a550.jpg!) */
          putMashrabiyaBay(e.fr, s, sOut * 0.14,  6.4, bw - 1.35, 9.6, 0.36, matTaBrightGrn, matTaButter, fid, 3.0);
          putMashrabiyaBay(e.fr, s, sOut * 0.14, 17.2, bw - 1.35, 9.6, 0.36, matTaBrightGrn, matTaButter, fid, 3.0);

          /* 2-row Islamic pointed-arch ornamental arcade frieze (y = 28.0..34.4 m) */
          for (const fy of [28.2, 31.6]) {
            const subN = 3, subW = (bw - 1.4) / subN;
            for (let m = 0; m < subN; m++) {
              const sm = s - (bw - 1.4) * 0.5 + (m + 0.5) * subW;
              LMK.put(matTaBrightGrn, box(e.fr, sm, sOut * 0.16, fy, subW - 0.55, 2.35, 0.32), fid);
              LMK.put(matTaButter,    box(e.fr, sm, sOut * 0.28, fy + 0.25, subW - 1.15, 1.65, 0.22), fid);
            }
          }
          /* Ground retail red-and-white Cordoba lower arcade arches + sleek dark entrance overhang */
          LMK.put(matTaJmtaRed,    box(e.fr, s, sOut * 0.18, 4.65, bw - 1.4, 0.55, 0.42), fid);
          LMK.put(matTaDarkBronze, box(e.fr, s, sOut * 1.15, 4.85, bw - 1.1, 0.28, 2.15), fid);
        }

        /* Recessed dark-bronze parking ventilation louvers at top band (y = 35.2..42.0 m) + crenellated merlon teeth along parapet! */
        for (let s = 3.0; s < e.l - 2.5; s += 2.2) {
          if (nearPortal(s)) continue;
          LMK.put(matTaButter, box(e.fr, s, sOut * 0.08, 35.2, 0.24, 7.0, 0.52), fid);
        }
        for (let s = 2.0; s < e.l - 1.5; s += 1.8) {
          LMK.put(matTaButter, box(e.fr, s, sOut * 0.24, Hbase + 1.4, 0.62, 0.58, 0.42), fid);
        }

        /* TWO MONUMENTAL PROJECTING PORTAL BAYS on Blok B South facade (1 on East-South wing, 1 on West-South wing!) */
        if (portalLocs.length > 0) {
          const ox = e.fr.v[0] * sOut, oz = e.fr.v[1] * sOut;
          for (const sP of portalLocs) {
            /* Projecting butter-cream portal framing: flanking side piers + recessed backing wall (stops at sOut*1.10 so glass shines!) */
            LMK.put(matTaButter, box(e.fr, sP, sOut * 0.55, -0.15, 25.0, H + 2.4, 1.10), fid);
            LMK.put(matTaButter, box(e.fr, sP - 11.4, sOut * 1.15, -0.15, 2.4, H + 2.4, 2.3), fid);
            LMK.put(matTaButter, box(e.fr, sP + 11.4, sOut * 1.15, -0.15, 2.4, H + 2.4, 2.3), fid);
            LMK.put(matTaButter, box(e.fr, sP, sOut * 1.15, 29.6, 25.4, 16.0, 2.3), fid);
            LMK.put(matTaBrightGrn, box(e.fr, sP, sOut * 2.22, 29.0, 25.6, 0.85, 0.36), fid);
            /* TRUE 3D CURVED POINTED MOORISH ARCH GLASS PORTAL! */
            putPointedArchPortal(e.fr, sP, sOut, 5.4, 21.0, 23.6, 13.8, 12.8, 20.8, matTaBrightGrn, matTaButter, fid);
            /* Ground portal canopy */
            LMK.put(matTaDarkBronze, box(e.fr, sP, sOut * 3.8, 5.1, 22.0, 0.65, 4.4), fid);
            for (const du of [-9.0, -3.0, 3.0, 9.0]) {
              LMK.put(matTaButter, cyl(...e.fr.P(sP + du, sOut * 5.6), -0.15, 5.25, 0.34, 0.32, 8), fid);
            }
            /* REAL 3D EXTRUDED EMERALD-GREEN CHANNEL LETTERMARK on East-South Monumental Portal (zero glyph overlap!) */
            if (isSouthEastWing) {
              const [lx, lz] = e.fr.P(sP, sOut * 2.36);
              const rx = oz, rz = -ox; // right-hand reading axis along wall
              put3DText(LMK, matTaBrightGrn, 'PUSAT',  lx - rx * 4.6, 37.8, lz - rz * 4.6, ox, oz, 1.95, 0.52, fid, 0.14, 0.14);
              put3DText(LMK, matTaBrightGrn, 'GROSIR', lx - rx * 4.6, 34.8, lz - rz * 4.6, ox, oz, 1.95, 0.52, fid, 0.14, 0.14);
              put3DText(LMK, matTaBrightGrn, 'BLOK',   lx + rx * 6.2, 40.1, lz + rz * 6.2, ox, oz, 1.32, 0.48, fid, 0.14, 0.14);
              put3DText(LMK, matTaBrightGrn, 'B',      lx + rx * 6.2, 33.4, lz + rz * 6.2, ox, oz, 5.80, 0.72, fid, 0.10, 0.14);
            }
          }
          if (isSouthEastWing) {
            /* Ground-level 3D RED `BLOK B` channel letters on SE entrance canopy + blue `BNI ATM` wall sign */
            const [cxB, czB] = e.fr.P(11.5, sOut * 3.4);
            LMK.put(matBlackMarble, box(e.fr, 11.5, sOut * 2.3, 4.9, 14.0, 0.72, 3.8), fid);
            put3DText(LMK, matTaJmtaRed, 'BLOK B', cxB, 5.65, czB, ox, oz, 1.45, 0.34, fid, 0.16, 0.08);
            const bniSign = makeLabelSign('taBniAtm25', 'BNI ATM', 'LAYANAN 24 JAM', '#005e6a', '#ffffff', '#f26522', 384, 256);
            const [bxB, bzB] = e.fr.P(13.5, sOut * 0.55);
            putArchSign(bniSign, 2.4, 1.7, frame(bxB, bzB, Math.atan2(oz, ox) - Math.PI * 0.5), 0, 0.08, 9.2, 0);
          }
        }

        if (isBlokBEast) {
          /* Blok B East projecting cream crown with 3D green BLOK B letters facing Underpass/PGMTA */
          const ox = e.fr.v[0] * sOut, oz = e.fr.v[1] * sOut;
          const [lx, lz] = e.fr.P(e.l * 0.5, sOut * 0.72);
          LMK.put(matTaButter, box(e.fr, e.l * 0.5, sOut * 0.38, 35.0, 22.0, 9.5, 0.85), fid);
          put3DText(LMK, matTaBrightGrn, 'BLOK B', lx, 38.2, lz, ox, oz, 3.10, 0.55, fid, 0.16, 0.14);
        }

        if (isBlokAEast) {
          /* Blok A East cantilevered Pintu Timur canopy + REAL 3D extruded RED `BLOK A` letters + upper 3D `BLOK A` crown! */
          const ox = e.fr.v[0] * sOut, oz = e.fr.v[1] * sOut;
          const sE = e.l * 0.52;
          LMK.put(matTaButter, box(e.fr, sE, sOut * 2.6, 5.3, 24.0, 0.82, 5.2), fid);
          LMK.put(matTaJmtaRed, box(e.fr, sE, sOut * 5.0, 5.7, 17.0, 0.52, 0.58), fid);
          for (const du of [-10.0, -3.3, 3.3, 10.0]) {
            LMK.put(matTaButter, cyl(...e.fr.P(sE + du, sOut * 4.6), -0.15, 5.55, 0.36, 0.34, 8), fid);
          }
          const [cxA, czA] = e.fr.P(sE, sOut * 5.25);
          put3DText(LMK, matTaJmtaRed, 'BLOK A', cxA, 6.25, czA, ox, oz, 1.85, 0.38, fid, 0.18, 0.10);
          const [txA, tzA] = e.fr.P(sE, sOut * 0.65);
          LMK.put(matTaButter, box(e.fr, sE, sOut * 0.35, 36.2, 24.0, 7.6, 0.75), fid);
          put3DText(LMK, matTaJmtaRed, 'BLOK A', txA, 38.6, tzA, ox, oz, 3.20, 0.56, fid, 0.16, 0.14);
        }
      }

      /* Fluted corner towers on ALL outer corners with red-white striped Cordoba arches & circular green medallions! */
      const corners = isBlokB
        ? [[-1356.0, 489.5], [-1522.5, 504.5]]
        : [[-1365.5, 385.5], [-1531.5, 408.0]];
      for (const [tx, tz] of corners) putTaCornerTower(tx, tz, -0.118, H, !isBlokB, fid);

      /* Compute exact polygon vertex-average centroid for fRoof so all local (u, v) coordinates match OSM containment 1:1 */
      let rcX = 0, rcZ = 0;
      for (const [rx, rz] of ring) { rcX += rx; rcZ += rz; }
      const fRoof = frame(rcX / ring.length, rcZ / ring.length, -0.118); // exact Blok A/B ridge axis (-6.75 deg)

      if (!isBlokB) {
        /* BLOK A FIFTH-FACADE ROOFTOP (1:1 Photo-Verified z20 Google Satellite & Aerial, strictly inside OSM polygon u in [-71.5..88.8], NW step v >= -6.8 for u < -41.5!):
           - Zone A0: Waterproofed bitumen roof deck bays, expansion ribs, central concrete maintenance catwalk & perimeter drainage
           - Zone A1: Full East pinkish-tan terracotta courtyard (63x40 m) with sculpted planters, bollards & 28°-CCW tilted standing-seam slate-teal GABLE pavilion
           - Zone A2: Central mechanical spine (N-S 9-fin louvered trench, N & S penthouses, gridded skylight + 3 vertical white water tanks on steel skid)
           - Zone A3: West/SW 6-cell louvered cooling tower enclosure, insulated E-W pipe rack, north 2-cell chiller & NW lift overrun core */

        /* Zone A0: Base deck zoning, maintenance catwalk & expansion ribs */
        LMK.put(matTaRoofBitumen, box(fRoof, -47.5, 11.75, H, 47.0, 0.08, 36.5), fid);
        LMK.put(matTaRoofBitumen, box(fRoof,   0.5,  9.75, H, 49.0, 0.08, 40.5), fid);
        LMK.put(matCoolGrey,      box(fRoof, -22.0,  8.50, H + 0.08, 92.0, 0.08, 2.4), fid);
        for (let eu = -64.0; eu <= 20.0; eu += 16.0) {
          const vMin = eu < -40.0 ? -6.2 : -10.2;
          const vLen = 29.8 - vMin;
          LMK.put(matAluSilver, box(fRoof, eu, (vMin + 29.8) * 0.5, H + 0.14, 0.24, 0.08, vLen), fid);
        }
        /* Catwalk safety rail along central maintenance corridor */
        for (const rv of [7.2, 9.8]) {
          LMK.put(matAluSilver, box(fRoof, -46.0, rv, H + 1.02, 40.0, 0.08, 0.08), fid);
          for (let pu = -66.0; pu <= -26.0; pu += 5.0) {
            LMK.put(matAluSilver, box(fRoof, pu, rv, H + 0.16, 0.09, 0.92, 0.09), fid);
          }
        }

        /* Zone A1: Full East Terracotta Courtyard Terrace (u in [25..88], v in [-10.5..29.5]) */
        LMK.put(matTaTerracottaPave, box(fRoof, 56.5, 9.5, H + 0.08, 63.0, 0.20, 40.0), fid);
        LMK.put(matTaSand,           box(fRoof, 56.5, 9.5, H + 0.28, 60.4, 0.05, 37.4), fid);
        LMK.put(matTaTerracottaPave, box(fRoof, 56.5, 9.5, H + 0.33, 56.2, 0.05, 33.2), fid);
        const courtRing = [fRoof.P(25.0, -10.5), fRoof.P(88.0, -10.5), fRoof.P(88.0, 29.5), fRoof.P(25.0, 29.5)];
        LMK.put(matTaButter, hollowParapet(courtRing, H + 0.26, H + 0.96, 0.10, 0.56), fid);
        /* Sculpted perimeter planter troughs & warm terrace bollards */
        putPlanterTrough(fRoof, 38.0, -8.8, H + 0.32, 18.0, 1.8, fid);
        putPlanterTrough(fRoof, 64.0, -8.8, H + 0.32, 22.0, 1.8, fid);
        putPlanterTrough(fRoof, 38.0, 27.8, H + 0.32, 18.0, 1.8, fid);
        putPlanterTrough(fRoof, 64.0, 27.8, H + 0.32, 20.0, 1.8, fid);
        putPlanterTrough(fRoof, 26.8,  9.5, H + 0.32, 1.8, 28.0, fid);
        putPlanterTrough(fRoof, 86.2,  9.0, H + 0.32, 1.8, 16.0, fid);
        for (const [bu, bv] of [[30, -6.8], [52, -6.8], [76, -6.8], [30, 25.8], [52, 25.8], [76, 25.8], [29.5, 9.5], [84.0, 9.5]]) {
          LMK.put(matDarkCharc, box(fRoof, bu, bv, H + 0.34, 0.26, 0.86, 0.26), fid);
          LMK.put(lampLM,       box(fRoof, bu, bv, H + 1.20, 0.30, 0.24, 0.30), fid);
        }

        /* Tilted Ribbed Slate-Teal Standing-Seam GABLE Pavilion (28° CCW from ridge, strictly inside courtyard!) */
        const [px, pz] = fRoof.P(57.5, 9.5);
        const fPav = frame(px, pz, -0.118 - 0.49);
        LMK.put(matTaButter,     box(fPav, 0, 0, H + 0.28, 26.6, 0.52, 17.8), fid);
        LMK.put(matTaDarkBronze, box(fPav, 0, 0, H + 0.80, 25.6, 2.65, 16.8), fid);
        LMK.put(w1SkyGlass,      box(fPav, 0, 0, H + 1.15, 25.8, 1.85, 17.0), fid);
        LMK.put(matTaButter,     box(fPav, 0, 0, H + 3.22, 27.0, 0.30, 18.2), fid);
        for (let ci = 0; ci < 6; ci++) {
          const cu = -12.6 + (ci / 5) * 25.2;
          LMK.put(matTaButter, box(fPav, cu, -8.65, H + 0.28, 0.62, 3.18, 0.62), fid);
          LMK.put(matTaButter, box(fPav, cu,  8.65, H + 0.28, 0.62, 3.18, 0.62), fid);
        }
        for (let ci = 1; ci < 3; ci++) {
          const cv = -8.65 + (ci / 3) * 17.3;
          LMK.put(matTaButter, box(fPav, -12.9, cv, H + 0.28, 0.62, 3.18, 0.62), fid);
          LMK.put(matTaButter, box(fPav,  12.9, cv, H + 0.28, 0.62, 3.18, 0.62), fid);
        }
        LMK.put(lampLM, box(fPav, 0, -8.95, H + 3.16, 24.0, 0.14, 0.16), fid);
        LMK.put(lampLM, box(fPav, 0,  8.95, H + 3.16, 24.0, 0.14, 0.16), fid);
        const pavG = gable(fPav, -14.2, 14.2, 9.8, H + 3.45, H + 8.65, 0.85);
        LMK.put(matTaPavSlate, pavG.roof, fid);
        LMK.put(matTaButter,   pavG.ends, fid);
        /* Recessed triangular ventilation louver blocks on both gable ends */
        for (const su of [-14.28, 14.28]) {
          LMK.put(matDarkCharc, box(fPav, su, 0, H + 4.35, 0.24, 2.35, 8.2), fid);
          LMK.put(matAluSilver, box(fPav, su, 0, H + 5.45, 0.30, 0.22, 8.4), fid);
        }
        /* 11 crisp standing-seam metal ribs running down BOTH pitched slopes + overhanging aluminum fascia + ventilated ridge monitor */
        for (let ri = 0; ri < 11; ri++) {
          const ru = -14.0 + (ri / 10) * 28.0;
          const rTop = V3(fPav.P3(ru, 0, H + 8.70));
          LMK.put(matAluSilver, tubeBetween(rTop, V3(fPav.P3(ru, -10.55, H + 3.04)), 0.11, 4), fid);
          LMK.put(matAluSilver, tubeBetween(rTop, V3(fPav.P3(ru,  10.55, H + 3.04)), 0.11, 4), fid);
        }
        LMK.put(matAluSilver, box(fPav, 0, -10.62, H + 2.92, 30.1, 0.34, 0.24), fid);
        LMK.put(matAluSilver, box(fPav, 0,  10.62, H + 2.92, 30.1, 0.34, 0.24), fid);
        LMK.put(matDarkCharc, box(fPav, 0, 0, H + 8.45, 28.2, 0.65, 1.35), fid);
        LMK.put(matAluSilver, box(fPav, 0, 0, H + 9.08, 28.8, 0.26, 1.78), fid);

        /* East courtyard service stair bulkhead & SE louvered shade pergola */
        LMK.put(matTaButter,   box(fRoof, 81.5, -4.2, H + 0.32, 6.2, 3.2, 5.8), fid);
        LMK.put(matTaRoofDeck, box(fRoof, 81.5, -4.2, H + 3.50, 5.8, 0.16, 5.4), fid);
        LMK.put(matDarkCharc,  box(fRoof, 78.38, -4.2, H + 0.36, 0.18, 2.2, 1.4), fid);
        for (const pu of [76.9, 85.1]) for (const pv of [18.1, 24.9]) {
          LMK.put(matTaDarkBronze, box(fRoof, pu, pv, H + 0.32, 0.32, 3.1, 0.32), fid);
        }
        LMK.put(matTaDarkBronze, box(fRoof, 81.0, 21.5, H + 3.28, 8.8, 0.22, 7.2), fid);
        for (let lu = 77.2; lu <= 84.8; lu += 0.95) {
          LMK.put(woodLM, box(fRoof, lu, 21.5, H + 3.44, 0.28, 0.14, 6.8), fid);
        }

        /* Zone A2: Central Mechanical Spine (u in [-24..24], v in [-10.5..29.5]) */
        /* N-S Dark Louvered Utility Trench with 9 transverse cream/silver louver fins */
        LMK.put(matTaSlate,   box(fRoof, -20.5, 9.5, H + 0.08, 6.6, 0.92, 36.2), fid);
        LMK.put(matDarkCharc, box(fRoof, -20.5, 9.5, H + 0.98, 5.6, 0.18, 35.0), fid);
        for (let tv = -6.5; tv <= 25.5; tv += 4.0) {
          LMK.put(matTaButter,  box(fRoof, -20.5, tv, H + 0.25, 6.4, 1.32, 0.44), fid);
          LMK.put(matAluSilver, box(fRoof, -20.5, tv, H + 1.56, 6.5, 0.14, 0.54), fid);
        }
        /* North-Central Cream Penthouse + adjacent equipment pad */
        LMK.put(matTaButter,   box(fRoof, -6.0, -4.5, H + 0.08, 13.0, 3.6, 8.0), fid);
        LMK.put(matTaSlate,    box(fRoof, -6.0, -0.46, H + 1.15, 9.5, 1.6, 0.18), fid);
        LMK.put(matDarkCharc,  box(fRoof,  0.54, -4.5, H + 0.12, 0.16, 2.2, 1.5), fid);
        LMK.put(matTaRoofDeck, box(fRoof, -6.0, -4.5, H + 3.66, 12.6, 0.18, 7.6), fid);
        LMK.put(matTaSlate,    hollowParapet([fRoof.P(-12.5, -8.5), fRoof.P(0.5, -8.5), fRoof.P(0.5, -0.5), fRoof.P(-12.5, -0.5)], H + 3.62, H + 3.92, 0.04, 0.32), fid);
        LMK.put(matCoolGrey,   box(fRoof,  6.5, -5.0, H + 0.08, 8.0, 1.8, 7.0), fid);
        LMK.put(matTaRoofDeck, box(fRoof,  6.5, -5.0, H + 1.86, 7.6, 0.16, 6.6), fid);
        /* Central Gridded Atrium Skylight + 3 White Cylindrical Vertical Water Tanks on Steel Skid */
        putRibbedSkylight(fRoof, 3.5, 8.5, 8.4, 8.4, H + 0.08, 0.92, 1.48, 4, fid);
        LMK.put(matDarkCharc, box(fRoof, 14.0, 18.2, H + 0.08, 4.0, 0.42, 11.4), fid);
        for (const tv of [14.5, 18.2, 21.9]) {
          const [wx, wz] = fRoof.P(14.0, tv);
          LMK.put(matWhiteClean, cyl(wx, wz, H + 0.50, 3.05, 1.35, 1.35, 14), fid);
          LMK.put(matAluSilver,  cyl(wx, wz, H + 1.55, 0.16, 1.39, 1.39, 14), fid);
          LMK.put(matAluSilver,  cyl(wx, wz, H + 2.65, 0.16, 1.39, 1.39, 14), fid);
          LMK.put(matAluSilver,  cyl(wx, wz, H + 3.55, 0.42, 0.18, 1.38, 14), fid);
        }
        LMK.put(matAluSilver, tubeBetween(V3(fRoof.P3(12.2, 14.2, H + 2.85)), V3(fRoof.P3(12.2, 22.2, H + 2.85)), 0.15, 6), fid);
        /* South-Central Utility Penthouse + East-Central Stepped Mechanical Pad */
        LMK.put(matTaButter,   box(fRoof, -6.0, 20.0, H + 0.08, 14.0, 3.8, 10.0), fid);
        LMK.put(matTaSlate,    box(fRoof, -6.0, 14.96, H + 1.15, 10.4, 1.85, 0.18), fid);
        LMK.put(matTaRoofDeck, box(fRoof, -6.0, 20.0, H + 3.86, 13.6, 0.18, 9.6), fid);
        LMK.put(matTaSlate,    hollowParapet([fRoof.P(-13.0, 15.0), fRoof.P(1.0, 15.0), fRoof.P(1.0, 25.0), fRoof.P(-13.0, 25.0)], H + 3.82, H + 4.12, 0.04, 0.34), fid);
        for (const eu of [-9.0, -3.0]) {
          LMK.put(matTaSlate, cyl(...fRoof.P(eu, 20.0), H + 4.04, 1.35, 0.55, 0.55, 10), fid);
        }
        LMK.put(matTaSand,     box(fRoof, 17.5, 0.5, H + 0.08, 9.5, 2.55, 15.0), fid);
        LMK.put(matTaRoofDeck, box(fRoof, 17.5, 0.5, H + 2.62, 9.1, 0.16, 14.6), fid);

        /* Zone A3: West / SW Cooling Tower & Chiller Yard (strictly inside NW step v >= -6.5!) */
        LMK.put(matDarkCharc, box(fRoof, -47.0, 14.0, H + 0.08, 32.4, 0.32, 12.4), fid);
        for (const sv of [8.0, 20.0]) {
          LMK.put(matTaSlate,   box(fRoof, -47.0, sv, H + 0.32, 32.2, 2.85, 0.42), fid);
          LMK.put(matAluSilver, box(fRoof, -47.0, sv, H + 3.16, 32.4, 0.16, 0.52), fid);
        }
        for (const su of [-63.0, -31.0]) {
          LMK.put(matTaSlate,   box(fRoof, su, 14.0, H + 0.32, 0.42, 2.85, 12.2), fid);
        }
        for (let ci = 0; ci < 6; ci++) {
          const cu = -60.0 + ci * 5.2;
          const [cxC, czC] = fRoof.P(cu, 14.0);
          LMK.put(matWhiteClean, box(fRoof, cu, 14.0, H + 0.38, 3.8, 2.55, 6.2), fid);
          LMK.put(matAluSilver,  cyl(cxC, czC, H + 2.93, 0.42, 1.38, 1.46, 12), fid);
          LMK.put(matDarkCharc,  cyl(cxC, czC, H + 3.25, 0.22, 1.24, 1.24, 12), fid);
        }
        /* South E-W White/Silver Insulated Chiller Pipe Rack */
        putPipeRack(fRoof, -64.0, -24.0, 24.0, H + 0.08, 1.85, fid);
        /* North Secondary 2-Cell Chiller Enclosure (v in [-3.75..4.75], >5 m clear of NW step wall!) */
        LMK.put(matCoolGrey, box(fRoof, -42.5, 0.5, H + 0.08, 16.0, 0.28, 8.5), fid);
        putChillerBank(fRoof, -46.2, 0.5, H + 0.36, 6.6, 4.6, 2.25, 2, fid);
        putChillerBank(fRoof, -38.8, 0.5, H + 0.36, 6.6, 4.6, 2.25, 2, fid);
        /* NW Elevator Overrun Penthouse & SW Gridded Skylight Pad */
        LMK.put(matTaButter,   box(fRoof, -62.5, 0.8, H + 0.08, 10.5, 4.2, 9.2), fid);
        LMK.put(matTaSlate,    box(fRoof, -62.5, 5.44, H + 1.45, 7.2, 1.75, 0.18), fid);
        LMK.put(matTaRoofDeck, box(fRoof, -62.5, 0.8, H + 4.26, 10.1, 0.18, 8.8), fid);
        LMK.put(matTaSlate,    hollowParapet([fRoof.P(-67.75, -3.8), fRoof.P(-57.25, -3.8), fRoof.P(-57.25, 5.4), fRoof.P(-67.75, 5.4)], H + 4.22, H + 4.52, 0.04, 0.30), fid);
        putRibbedSkylight(fRoof, -66.5, 14.0, 6.8, 9.0, H + 0.08, 0.78, 1.15, 3, fid);
      } else {
        /* BLOK B SE TRUE CURVED QUARTER-CYLINDER LED VIDEOTRON (step_423_shot_3 verified — live curved LED screen via __PI_VTRONS!) */
        const vtBlokB = curvedCornerHousing(LMK, -1356.0, 489.5, 7.2, 5.8, -0.15, Math.PI * 0.56, 4.8, {
          radialDepth: 1.35, segs: 14, chassisMat: matTaLedBlk, browMat: matAluSilver, fid,
        });
        (window.__PI_VTRONS = window.__PI_VTRONS || []).push({ ...vtBlokB, sd: 3.4, fid, nm: 'BlokB-SE-Curved-LED' });

        /* BLOK B SW 4-LEVEL SWEEPING WHITE/CREAM OPEN CONCRETE PARKING RAMP (1:1 media_1796678867546_854a55de.png & step_399_shot_3!) */
        {
          const rampPts = [
            [-1527.2, 486.0], [-1529.6, 495.5], [-1529.8, 504.2], [-1524.8, 509.4],
            [-1516.0, 510.2], [-1502.0, 508.6], [-1486.0, 506.8],
          ];
          const putRampTier = (yStart, yEnd, hasGroundCols) => {
            const N = rampPts.length - 1;
            for (let i = 0; i < N; i++) {
              const a = rampPts[i], b = rampPts[i + 1];
              const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
              const yaw = Math.atan2(dz, dx);
              const ya = yStart + (yEnd - yStart) * (i / N);
              const yb = yStart + (yEnd - yStart) * ((i + 1) / N);
              const ym = (ya + yb) * 0.5;
              const fr = frame((a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, yaw);
              /* Crisp white/cream slab + clean slatted white outer concrete parapet */
              LMK.put(matCoolGrey,   box(fr, 0, 0, ym, len + 0.65, 0.42, 5.4), fid);
              LMK.put(matWhiteClean, box(fr, 0, -2.54, ym + 0.32, len + 0.65, 1.32, 0.34), fid);
              LMK.put(matTaDarkBronze, box(fr, 0, -2.72, ym + 0.96, len + 0.60, 0.22, 0.14), fid);
              LMK.put(matWhiteClean, box(fr, 0,  2.54, ym + 0.32, len + 0.65, 1.08, 0.30), fid);
              if (hasGroundCols && i % 2 === 0) {
                LMK.put(matWhiteClean, cyl(a[0], a[1], -0.15, 13.4, 0.46, 0.46, 10), fid);
              }
            }
          };
          putRampTier(0.15, 4.2, true);
          putRampTier(4.2,  8.4, false);
          putRampTier(8.4, 12.6, false);
          /* Grounded entry security booth at east ramp mouth */
          const fBooth = frame(-1482.5, 507.0, -0.118);
          LMK.put(matWhiteClean, box(fBooth, 0, 0, -0.15, 2.8, 2.7, 2.2), fid);
          LMK.put(matTaJmtaRed,  box(fBooth, 0, 0, 2.55, 3.3, 0.35, 2.7), fid);
          LMK.put(w1SkyGlass,    box(fBooth, 0, 0, 1.15, 2.9, 1.05, 1.6), fid);
        }

        /* BLOK B FIFTH-FACADE ROOFTOP (1:1 Photo-Verified z20 Google Satellite & Aerial, strictly inside OSM polygon u in [-70.5..89.5], ZERO OVERHANG, ZERO STACKED GABLES!):
           - Zone B0: Continuous 157 m Blok A-B dark-teal glazed linear skylight corridor (28 transverse arch ribs)
           - Zone B1: MASJID FATAHILLAH safely inset at (-40.5, -7.0) + 15 iconic white Nabawi 4-ribbed tensile umbrella canopies
           - Zone B2: North-central D-shaped weathered concrete terrace with 9-segment curved clerestory parapet + 2 atrium skylights
           - Zone B3: South-central E-W modular chiller yard (2 rows x 6 chiller banks + overhead pipe rack + acoustic screen)
           - Zone B4: East/SE raised L-shaped dark-waterproofed roof mass + 3 centered ribbed skylight monitors + hollow 4-wall cream penthouse with recessed central shaft + east vent hoods */

        /* Zone B0: Continuous Blok A-B Linear Teal Skylight Seam (u in [-69..88], v = -34.0) */
        {
          const fSeam = frame(...fRoof.P(9.5, -34.0), -0.118);
          LMK.put(matTaButter, box(fSeam, 0, 0, H, 157.0, 0.95, 5.0), fid);
          const seamG = gable(fSeam, -78.2, 78.2, 2.55, H + 0.95, H + 2.35, 0.12);
          LMK.put(matTaTurq,   seamG.roof, fid);
          LMK.put(matTaButter, seamG.ends, fid);
          LMK.put(w1SkyGlass,  box(fSeam, 0, 0, H + 1.55, 155.0, 0.42, 3.2), fid);
          LMK.put(matAluSilver,box(fSeam, 0, 0, H + 2.30, 157.4, 0.26, 0.44), fid);
          for (let i = 0; i < 28; i++) {
            const su = -76.0 + (i / 27) * 152.0;
            const rTop = V3(fSeam.P3(su, 0, H + 2.42));
            LMK.put(matTaButter, tubeBetween(rTop, V3(fSeam.P3(su, -2.65, H + 0.94)), 0.13, 4), fid);
            LMK.put(matTaButter, tubeBetween(rTop, V3(fSeam.P3(su,  2.65, H + 0.94)), 0.13, 4), fid);
            if (i % 4 === 0) LMK.put(lampLM, box(fSeam, su, 0, H + 1.05, 1.8, 0.14, 4.4), fid);
          }
        }

        /* Zone B1: MASJID FATAHILLAH + 15 Iconic White Nabawi Tensile Umbrella Canopies */
        const [fx, fz] = fRoof.P(-40.5, -7.0);
        const fMasAlign = frame(fx, fz, -0.118);
        const fMasDiag  = frame(fx, fz, -0.118 + Math.PI * 0.25);
        LMK.put(matWhiteClean, box(fMasAlign, 0, 0, H, 31.0, 3.4, 28.0), fid);
        const masRing = [fMasAlign.P(-15.5, -14.0), fMasAlign.P(15.5, -14.0), fMasAlign.P(15.5, 14.0), fMasAlign.P(-15.5, 14.0)];
        LMK.put(matWhiteClean, hollowParapet(masRing, H + 3.35, H + 4.15, 0.12, 0.56), fid);
        LMK.put(matTaSage,     hollowParapet(masRing, H + 2.95, H + 3.35, 0.16, 0.30), fid);
        LMK.put(matTaSand,     box(fMasDiag, 0, 0, H + 3.40, 18.2, 0.16, 18.2), fid);
        for (const sgn of [-1, 1]) {
          LMK.put(w1SkyGlass, box(fMasAlign, 0, sgn * 14.08, H + 0.60, 19.5, 2.15, 0.24), fid);
          LMK.put(w1SkyGlass, box(fMasAlign, sgn * 15.58, 0, H + 0.60, 0.24, 2.15, 17.5), fid);
        }
        LMK.put(matWhiteClean, cyl(fx, fz, H + 3.5, 2.5, 9.4, 9.8, 8), fid);
        LMK.put(lampLM,        cyl(fx, fz, H + 5.65, 0.22, 9.65, 9.65, 8), fid);
        LMK.put(matTaGoldLat,  cyl(fx, fz, H + 5.9, 0.52, 9.6, 9.6, 8), fid);
        LMK.put(matTaGoldLat,  buildOnionDome(fx, fz, H + 6.3, 9.0, 9.4, 22), fid);
        putDomeRibs(fx, fz, H + 6.3, 9.0, 9.4, matWhiteClean, fid, 8, 0.12);
        LMK.put(goldM, cyl(fx, fz, H + 15.6, 2.5, 0.10, 0.24, 8), fid);
        LMK.put(goldM, new THREE.SphereGeometry(0.40, 10, 8).translate(fx, H + 18.2, fz), fid);
        for (const su of [-13.2, 13.2]) for (const sv of [-11.6, 11.6]) {
          const [kx, kz] = fMasAlign.P(su, sv);
          LMK.put(matWhiteClean, cyl(kx, kz, H + 3.5, 4.9, 1.28, 1.48, 8), fid);
          LMK.put(matTaGoldLat,  buildOnionDome(kx, kz, H + 8.3, 1.42, 2.3, 14), fid);
          LMK.put(goldM,         cyl(kx, kz, H + 10.5, 0.90, 0.05, 0.11, 6), fid);
        }
        /* Paved cream/sand mosque plaza deck + 15 Nabawi 4-ribbed square tensile umbrella canopies */
        LMK.put(matTaSand,     box(fRoof, -9.75, -19.85, H + 0.12, 29.5, 0.26, 20.7), fid);
        LMK.put(matTaSand,     box(fRoof, -39.50, -25.85, H + 0.12, 30.0, 0.26, 8.7), fid);
        LMK.put(matWhiteClean, box(fRoof,  5.05, -19.85, H + 0.36, 0.34, 0.92, 20.7), fid);
        LMK.put(matWhiteClean, box(fRoof, -9.75,  -9.55, H + 0.36, 29.5, 0.92, 0.34), fid);
        for (const nu of [-20.5, -13.5, -6.5, 0.5]) {
          for (const nv of [-27.0, -20.0, -13.0]) {
            putNabawiCanopy(fRoof, nu, nv, H + 0.38, 6.2, 4.4, fid);
          }
        }
        for (const nu of [-49.0, -40.5, -32.0]) {
          putNabawiCanopy(fRoof, nu, -26.5, H + 0.38, 6.2, 4.4, fid);
        }
        /* West-edge elevator & service core */
        LMK.put(matTaButter,   box(fRoof, -64.5, -7.0, H + 0.08, 10.5, 4.2, 22.0), fid);
        LMK.put(matTaSlate,    box(fRoof, -59.22, -7.0, H + 1.35, 0.18, 1.9, 16.0), fid);
        LMK.put(matTaRoofDeck, box(fRoof, -64.5, -7.0, H + 4.26, 10.1, 0.18, 21.6), fid);
        LMK.put(matTaSlate,    hollowParapet([fRoof.P(-69.75, -18.0), fRoof.P(-59.25, -18.0), fRoof.P(-59.25, 4.0), fRoof.P(-69.75, 4.0)], H + 4.22, H + 4.52, 0.04, 0.32), fid);

        /* Zone B2: North-Central D-Shaped Concrete Terrace (u in [7..52.5], v in [-30.2..-8.5]) */
        LMK.put(matCoolGrey, box(fRoof, 29.75, -19.35, H + 0.08, 45.5, 0.24, 21.7), fid);
        for (let eu = 13.0; eu <= 47.0; eu += 8.5) {
          LMK.put(matAluSilver, box(fRoof, eu, -19.35, H + 0.31, 0.18, 0.06, 21.0), fid);
        }
        /* 9-segment curved southern clerestory parapet rim */
        for (let si = 0; si < 9; si++) {
          const t0 = si / 9, t1 = (si + 1) / 9;
          const u0c = 8.5 + t0 * 43.0, u1c = 8.5 + t1 * 43.0;
          const v0c = -13.5 + 4.2 * Math.sin(t0 * Math.PI);
          const v1c = -13.5 + 4.2 * Math.sin(t1 * Math.PI);
          const segLen = Math.hypot(u1c - u0c, v1c - v0c);
          const segAng = Math.atan2(v1c - v0c, u1c - u0c);
          const [sx, sz] = fRoof.P((u0c + u1c) * 0.5, (v0c + v1c) * 0.5);
          const fSeg = frame(sx, sz, -0.118 + segAng);
          LMK.put(matTaButter,  box(fSeg, 0, 0, H + 0.32, segLen + 0.35, 2.05, 0.72), fid);
          LMK.put(matTaSlate,   box(fSeg, 0, 0.38, H + 0.85, segLen - 0.2, 0.92, 0.14), fid);
          LMK.put(matDarkCharc, box(fSeg, 0, 0, H + 2.35, segLen + 0.45, 0.26, 0.96), fid);
        }
        /* 2 Properly Centered Ribbed Atrium Skylights inside D-terrace */
        putRibbedSkylight(fRoof, 19.5, -21.5, 14.0, 6.2, H + 0.32, 0.85, 1.55, 5, fid);
        putRibbedSkylight(fRoof, 39.5, -21.5, 14.0, 6.2, H + 0.32, 0.85, 1.55, 5, fid);

        /* Zone B3: South-Central Long E-W Modular Chiller & Pipe Rack Yard (u in [-21..52.5], v in [-5.5..11.8]) */
        LMK.put(matTaRoofBitumen, box(fRoof, 15.75, 3.15, H + 0.08, 73.5, 0.16, 17.3), fid);
        LMK.put(matCoolGrey,      box(fRoof, 15.75, 2.70, H + 0.24, 71.0, 0.08, 2.2), fid);
        LMK.put(matTaSlate,       box(fRoof, 15.75, 11.80, H + 0.22, 73.5, 1.75, 0.38), fid);
        LMK.put(matAluSilver,     box(fRoof, 15.75, 11.80, H + 1.96, 73.7, 0.14, 0.46), fid);
        LMK.put(matTaSlate,       box(fRoof, -21.0,  3.15, H + 0.22, 0.38, 1.75, 17.3), fid);
        for (const cu of [-15.5, -3.5, 8.5, 20.5, 32.5, 44.5]) {
          putChillerBank(fRoof, cu, -1.6, H + 0.24, 8.6, 3.8, 2.15, 3, fid);
          putChillerBank(fRoof, cu,  7.0, H + 0.24, 8.6, 3.8, 2.15, 3, fid);
        }
        putPipeRack(fRoof, -19.0, 50.0, 2.7, H + 0.24, 1.95, fid);

        /* Zone B4: East / SE Raised L-Shaped Dark-Waterproofed Roof Mass & Hollow Central-Shaft Penthouse (u in [55..89.5], v in [-30.2..15.0]) */
        LMK.put(matAndesite,      box(fRoof, 72.25, -7.6, H,        34.5, 1.25, 45.2), fid);
        LMK.put(matTaRoofBitumen, box(fRoof, 72.25, -7.6, H + 1.25, 33.9, 0.12, 44.6), fid);
        const eastRoofRing = [fRoof.P(55.0, -30.2), fRoof.P(89.5, -30.2), fRoof.P(89.5, 15.0), fRoof.P(55.0, 15.0)];
        LMK.put(matAluSilver, hollowParapet(eastRoofRing, H + 1.28, H + 1.54, 0.06, 0.38), fid);
        for (let rv = -26.0; rv <= 12.0; rv += 9.5) {
          LMK.put(matTaSlate, box(fRoof, 72.25, rv, H + 1.36, 33.4, 0.08, 0.22), fid);
        }
        /* 3 Properly Positioned Parallel Ribbed Glass Atrium Skylight Monitors (each on its own centered frame!) */
        for (const dv of [-24.2, -15.2, -6.2]) {
          putRibbedSkylight(fRoof, 69.5, dv, 23.0, 5.4, H + 1.35, 0.90, 1.65, 7, fid);
        }
        /* Southern Hollow 4-Wall Cream Mechanical Penthouse with Recessed Dark Central Shaft (u = 67.5, v = 6.2, 16x12 m) */
        LMK.put(matDarkCharc, box(fRoof, 67.5, 6.2, H + 1.35, 15.6, 1.05, 11.6), fid);
        LMK.put(matTaButter,  box(fRoof, 67.5, 2.1, H + 1.35, 16.0, 3.90, 3.8), fid);
        LMK.put(matTaButter,  box(fRoof, 67.5, 10.3, H + 1.35, 16.0, 3.90, 3.8), fid);
        LMK.put(matTaButter,  box(fRoof, 62.4, 6.2, H + 1.35, 5.8, 3.90, 4.4), fid);
        LMK.put(matTaButter,  box(fRoof, 72.6, 6.2, H + 1.35, 5.8, 3.90, 4.4), fid);
        const phOutRing = [fRoof.P(59.5, 0.2), fRoof.P(75.5, 0.2), fRoof.P(75.5, 12.2), fRoof.P(59.5, 12.2)];
        const phShaftRing = [fRoof.P(65.3, 4.4), fRoof.P(69.7, 4.4), fRoof.P(69.7, 8.0), fRoof.P(65.3, 8.0)];
        LMK.put(matAluSilver, hollowParapet(phOutRing,   H + 5.18, H + 5.42, 0.08, 0.34), fid);
        LMK.put(matAluSilver, hollowParapet(phShaftRing, H + 5.16, H + 5.40, 0.04, 0.28), fid);
        LMK.put(matTaSlate,   box(fRoof, 75.54, 6.2, H + 2.45, 0.16, 1.95, 7.6), fid);
        LMK.put(matTaSlate,   box(fRoof, 59.46, 6.2, H + 2.45, 0.16, 1.95, 7.6), fid);
        LMK.put(matDarkCharc, box(fRoof, 67.5, 0.16, H + 1.42, 1.6, 2.2, 0.16), fid);
        for (const eu of [62.2, 72.8]) {
          LMK.put(matAluSilver, cyl(...fRoof.P(eu, 2.2), H + 5.25, 1.25, 0.52, 0.52, 10), fid);
        }
        /* East-Edge Service Walkway, 7 Spaced Roof Vent Hoods, SE Compact Chiller Cluster & Safety Rail */
        LMK.put(matCoolGrey, box(fRoof, 84.8, -7.6, H + 1.36, 3.2, 0.08, 42.0), fid);
        for (let vv = -25.0; vv <= 11.0; vv += 6.0) {
          LMK.put(matTaSlate,   box(fRoof, 85.0, vv, H + 1.44, 1.55, 0.95, 1.35), fid);
          LMK.put(matAluSilver, box(fRoof, 85.0, vv, H + 2.36, 1.85, 0.26, 1.65), fid);
        }
        putChillerBank(fRoof, 80.2, 6.5, H + 1.36, 5.4, 3.6, 1.95, 2, fid);
        LMK.put(matAluSilver, box(fRoof, 87.8, -7.6, H + 2.28, 0.08, 0.08, 41.0), fid);
        for (let rv = -27.5; rv <= 12.5; rv += 5.0) {
          LMK.put(matAluSilver, box(fRoof, 87.8, rv, H + 1.44, 0.09, 0.90, 0.09), fid);
        }
      }
    });
  };
  buildPasarBlokAB('w497048673', false);
  buildPasarBlokAB('w497048672', true);

  /* ============================================================================
     2. ELEVATED SKYBRIDGES (1:1 STREET VIEW VERIFIED!):
        (A) Jembatan Penghubung Blok B <-> Blok C (w1489566143 — pale mint-green, 100% OVER Jl. H. Fachrudin!)
        (B) JMTA — Jembatan Metro Tanah Abang (3-story WARM TAN-OCHRE + crimson pavilion roofs + 3D JMTA!)
        (C) Skybridge Blok A/B <-> Blok F
     ============================================================================ */
  const buildMintSkybridge = (fr, len, w, yClear, hBody, opts = {}) => {
    const { fid = -1, trimMat = matTaSkyTrim, text3D = null } = opts;
    LMK.put(matCoolGrey, box(fr, 0, 0, yClear, len, 0.68, w), fid);
    LMK.put(trimMat,     box(fr, 0, 0, yClear + 0.20, len + 0.3, 0.56, w + 0.42), fid);
    const yWall = yClear + 0.68;
    LMK.put(matTaMint,   box(fr, 0, 0, yWall, len, hBody, w - 0.18), fid);
    const yW1 = yWall + 1.05, yW2 = yWall + hBody * 0.54;
    LMK.put(w1SkyGlass,  box(fr, 0, 0, yW1, len - 1.2, 2.05, w + 0.04), fid);
    LMK.put(w1SkyGlass,  box(fr, 0, 0, yW2, len - 1.2, 2.05, w + 0.04), fid);
    LMK.put(matTaCream,  box(fr, 0, 0, yWall + hBody * 0.44, len + 0.25, 0.55, w + 0.28), fid);
    LMK.put(matTaCream,  box(fr, 0, 0, yWall + hBody - 0.10, len + 0.55, 0.62, w + 0.65), fid);
    const nRib = Math.max(4, Math.floor(len / 4.0));
    for (let i = 0; i <= nRib; i++) {
      const du = -len * 0.5 + (i / nRib) * len;
      LMK.put(matTaCream, box(fr, du, -(w * 0.5 + 0.08), yWall, 0.40, hBody, 0.32), fid);
      LMK.put(matTaCream, box(fr, du,  (w * 0.5 + 0.08), yWall, 0.40, hBody, 0.32), fid);
    }
    const yRoof = yWall + hBody + 0.52;
    LMK.put(matAluSilver, box(fr, 0, 0, yRoof, len - 0.3, 0.42, w - 0.3), fid);
    for (let ru = -len * 0.46; ru <= len * 0.46; ru += 4.5) {
      LMK.put(matCoolGrey, box(fr, ru, 0, yRoof + 0.40, 0.22, 0.14, w - 0.6), fid);
    }
    LMK.put(w1SkyGlass,   box(fr, 0, 0, yRoof + 0.42, len * 0.72, 0.85, w * 0.28), fid);
    LMK.put(matAluSilver, box(fr, 0, 0, yRoof + 1.25, len * 0.74, 0.18, w * 0.32), fid);
    if (text3D) {
      for (const sd of [-1, 1]) {
        const [px, pz] = fr.P(0, sd * (w * 0.5 + 0.36));
        put3DText(LMK, matTaEmerald, text3D, px, yWall + hBody - 0.12, pz, fr.v[0] * sd, fr.v[1] * sd, 1.25, 0.28, fid, 0.14, 0.08);
      }
    }
  };

  /* (A) Jembatan Penghubung Blok B <-> Blok C (OSM w1489566143 — 100% ELEVATED over Jl. H. Fachrudin!) */
  addDet('w1489566143', ({ fid }) => {
    const ax = -1430.75, az = 496.0, bx = -1424.75, bz = 530.5;
    const len = Math.hypot(bx - ax, bz - az) + 1.8;
    const yaw = Math.atan2(bz - az, bx - ax);
    const fr = frame((ax + bx) * 0.5, (az + bz) * 0.5, yaw);
    buildMintSkybridge(fr, len, 29.0, 5.8, 7.6, { fid, trimMat: matTaSkyTrim, text3D: 'BLOK B - C' });
    for (const du of [-15.8, 15.8]) {
      for (const dv of [-11.5, -4.0, 4.0, 11.5]) {
        LMK.put(matCoolGrey, box(fr, du, dv, -0.15, 1.15, 6.1, 1.15), fid);
        LMK.put(matTaCream,  box(fr, du, dv, 5.2, 1.55, 0.72, 1.55), fid);
      }
    }
  });

  /* (B) JMTA — Jembatan Metro Tanah Abang (1:1 step_406_shot_1 & media_1796678874632_fe50a550.jpg!):
         Warm tan-ochre 3-story enclosed bridge with silver-mullioned sliding ribbon windows,
         stepped concrete pilasters, UPTURNED CRIMSON-RED TRADITIONAL PAVILION END ROOFS,
         rooftop mesh safety rail, twin green barrel-vaulted west canopies, & 4 chevron median piers! */
  {
    const ax = -1361.5, az = 446.5, bx = -1290.5, bz = 447.5;
    const len = Math.hypot(bx - ax, bz - az); // 71.0 m
    const yaw = Math.atan2(bz - az, bx - ax);
    const frJ = frame((ax + bx) * 0.5, (az + bz) * 0.5, yaw);
    const wJ = 14.2, yC = 5.8, hJ = 8.8;

    /* Slatted metal soffit deck + warm tan-ochre structural box */
    LMK.put(matDarkCharc, box(frJ, 0, 0, yC, len, 0.65, wJ), -1);
    LMK.put(matTaJmtaTan, box(frJ, 0, 0, yC + 0.65, len, hJ, wJ - 0.16), -1);
    /* Two continuous horizontal bands of silver-mullioned sliding ribbon windows */
    for (const yW of [yC + 1.55, yC + 5.15]) {
      LMK.put(w1SkyGlass, box(frJ, 0, 0, yW, len - 1.5, 2.35, wJ + 0.04), -1);
      for (let du = -len * 0.47; du <= len * 0.47; du += 2.2) {
        LMK.put(matAluSilver, box(frJ, du, -(wJ * 0.5 + 0.06), yW, 0.14, 2.35, 0.16), -1);
        LMK.put(matAluSilver, box(frJ, du,  (wJ * 0.5 + 0.06), yW, 0.14, 2.35, 0.16), -1);
      }
    }
    /* Stepped projecting tan concrete pilasters dividing JMTA into 6 rhythmic bays + cornice */
    const nPil = 6;
    for (let i = 0; i <= nPil; i++) {
      const du = -len * 0.46 + (i / nPil) * (len * 0.92);
      for (const sd of [-1, 1]) {
        LMK.put(matTaJmtaTan, box(frJ, du, sd * (wJ * 0.5 + 0.18), yC + 0.55, 0.85, hJ + 0.6, 0.52), -1);
      }
    }
    LMK.put(matTaJmtaTan,  box(frJ, 0, 0, yC + hJ + 0.55, len + 0.6, 0.52, wJ + 0.68), -1);
    LMK.put(matTaRoofDeck, box(frJ, 0, 0, yC + hJ + 0.85, len - 0.8, 0.32, wJ - 0.6), -1);

    /* Open-mesh steel rooftop safety railing along JMTA parapet (exact step_406_shot_1!) */
    const yRail = yC + hJ + 1.15;
    for (const sd of [-1, 1]) {
      LMK.put(matDarkCharc, box(frJ, 0, sd * (wJ * 0.5 - 0.15), yRail + 1.55, len - 4.0, 0.12, 0.12), -1);
      LMK.put(matDarkCharc, box(frJ, 0, sd * (wJ * 0.5 - 0.15), yRail + 0.78, len - 4.0, 0.08, 0.08), -1);
      for (let du = -len * 0.45; du <= len * 0.45; du += 3.2) {
        LMK.put(matDarkCharc, cyl(...frJ.P(du, sd * (wJ * 0.5 - 0.15)), yRail, 1.65, 0.06, 0.06, 6), -1);
      }
    }
    /* Iconic upturned CRIMSON-RED traditional sweeping pavilion roofs crowning JMTA stairwell towers at BOTH ends (step_406_shot_1!) */
    for (const duEnd of [-len * 0.34, len * 0.34]) {
      LMK.put(matTaJmtaTan, box(frJ, duEnd, 0, yRail - 0.1, 11.2, 3.2, wJ + 0.2), -1);
      LMK.put(w1SkyGlass,   box(frJ, duEnd, 0, yRail + 1.0, 7.4, 1.35, wJ + 0.35), -1);
      /* Sweeping crimson upturned pagoda/Betawi pavilion roof */
      LMK.put(matTaJmtaRed, box(frJ, duEnd, 0, yRail + 3.05, 13.6, 0.55, wJ + 1.8), -1);
      LMK.put(matTaJmtaRed, hip(frJ, duEnd - 6.8, duEnd + 6.8, -wJ * 0.5 - 0.9, wJ * 0.5 + 0.9, yRail + 3.55, yRail + 5.65), -1);
      for (const sdU of [-6.6, 6.6]) {
        LMK.put(matTaJmtaRed, box(frJ, duEnd + sdU, 0, yRail + 3.45, 0.95, 1.05, wJ + 1.9), -1);
      }
    }
    /* Real 3D extruded JMTA channel letters on both south & north flanks */
    for (const sd of [-1, 1]) {
      const [px, pz] = frJ.P(0, sd * (wJ * 0.5 + 0.42));
      put3DText(LMK, matTaJmtaRed, 'JMTA', px, yC + hJ - 0.15, pz, frJ.v[0] * sd, frJ.v[1] * sd, 1.45, 0.32, -1, 0.18, 0.08);
    }
    /* Twin emerald-green barrel-vaulted pedestrian entrance canopies at West Blok A/B end (step_423_shot_1!) */
    for (const dvC of [-4.2, 4.2]) {
      const [cxC, czC] = frJ.P(-len * 0.44, dvC);
      LMK.put(matTaEmerald, new THREE.CylinderGeometry(2.1, 2.1, 5.2, 12, 1, false, 0, Math.PI).rotateZ(Math.PI * 0.5).rotateY(frJ.ry).translate(cxC, yRail + 0.3, czC), -1);
    }
    /* 4 Heavy Concrete Median Piers standing on Underpass Tanah Abang red-brick center divider (y = -4.35..+5.95 m) with yellow-black chevron collars! */
    for (const dv of [-4.8, -1.6, 1.6, 4.8]) {
      const [px, pz] = frJ.P(2.2, dv); // exact Underpass center median x ≈ -1324!
      LMK.put(matCoolGrey,  box(frame(px, pz, -0.10), 0, 0, -4.35, 1.10, 10.30, 1.10), -1);
      LMK.put(spbuYel,      box(frame(px, pz, -0.10), 0, 0, -4.10, 1.18, 0.55, 1.18), -1);
      LMK.put(matDarkCharc, box(frame(px, pz, -0.10), 0, 0, -3.55, 1.18, 0.48, 1.18), -1);
      LMK.put(spbuYel,      box(frame(px, pz, -0.10), 0, 0, -3.07, 1.18, 0.52, 1.18), -1);
    }
    for (const du of [-31.8, 31.8]) {
      for (const dv of [-5.4, 5.4]) LMK.put(matTaJmtaTan, box(frJ, du, dv, -0.15, 1.15, 6.1, 1.15), -1);
    }

    /* (C) Enclosed 2-level Skybridge linking Blok A/B West wall (-1528) <-> Blok F East wall (-1548) */
    const frBf = frame(-1538.0, 428.0, 0.06);
    buildMintSkybridge(frBf, 24.5, 8.2, 6.2, 6.8, { fid: -1, trimMat: matTaSage, text3D: null });
    for (const du of [-10.2, 10.2]) for (const dv of [-3.2, 3.2]) {
      LMK.put(matTaButter, box(frBf, du, dv, -0.15, 0.90, 6.5, 0.90), -1);
    }
  }

  /* ============================================================================
     3. PUSAT GROSIR METRO TANAH ABANG / PGMTA (w155106922, 44 m)
        1:1 Verified step_406_shot_2, step_423_shot_2 & step_404_shot_1:
        - Warm off-white precast lower-mid wall with VERTICAL terracotta-coral stripes
        - 6 crisp horizontal WHITE louvered open upper parking floors + teal curtain-wall wing
        - Golden-ochre tiled SW corner drum with vertical red-framed dark glass strip,
          twin-winged/horned red steel rooftop sculpture & REAL 3D extruded METRO letters
        - Pale sage-grey grooved concrete open-air rooftop parking deck with parked cars!
     ============================================================================ */
  addDet('w155106922', ({ r, fid, ring, cx, cz }) => {
    const H = r.h; // 44 m
    const rCore = safeInset(ring, 0.55), rPark = safeInset(ring, 1.05);
    /* Ground-floor open glazed retail arcade (dark granite dado y=-0.15..1.05 + upper beam y=4.65..5.65 -> open w1SkyGlass shopfronts in between!) */
    LMK.put(matBlackMarble,  ext([offR(ring, 0.08)], -0.15, 1.05), fid);
    LMK.put(matBlackMarble,  ext([offR(ring, 0.08)], 4.65, 5.65), fid);
    LMK.put(w1SkyGlass,      ext([safeInset(ring, 0.58)], 0.95, 4.85), fid);
    LMK.put(matWhiteClean,   ext([rCore], 5.6, 26.5), fid);
    LMK.put(matTaDarkBronze, ext([rPark], 26.5, H - 1.2), fid);
    LMK.put(matTaPgmtaRoof,  ext([safeInset(ring, 0.35)], H - 1.2, H), fid);
    LMK.put(matWhiteClean,   hollowParapet(ring, H - 1.2, H + 1.5, 0.16, 0.62), fid);

    /* 6–7 Crisp horizontal WHITE louvered open upper parking decks (exact step_423_shot_2!) */
    for (let fl = 0; fl < 6; fl++) {
      const y = 26.8 + fl * 2.75;
      LMK.put(matWhiteClean, hollowParapet(ring, y, y + 0.92, 0.22, 0.58), fid);
    }
    LMK.put(matTaCoral, hollowParapet(ring, 15.8, 16.5, 0.20, 0.45), fid);
    LMK.put(matTaDarkBronze, hollowParapet(ring, 25.8, 26.6, 0.22, 0.52), fid);

    /* Lower-mid facades: bold VERTICAL coral/pink architectural stripes + articulated ground retail shopfronts & canopies! */
    const es = longestEdges(ring, 16);
    for (const e of es.slice(0, 4)) {
      const sOut = outSign(e, cx, cz);
      const nBay = Math.max(4, Math.floor(e.l / 9.5));
      const bw = e.l / nBay;
      for (let k = 0; k < nBay; k++) {
        const s = (k + 0.5) * bw;
        if (k % 2 === 0) {
          LMK.put(matTaCoral, box(e.fr, s, sOut * 0.18, 16.5, 2.35, 9.6, 0.36), fid);
        } else {
          LMK.put(w1SkyGlass, box(e.fr, s, sOut * 0.12, 18.2, 3.2, 4.8, 0.32), fid);
        }
        /* Ground shopfront mullions, projecting entrance canopy & granite sidewalk planter box */
        LMK.put(matAluSilver, box(e.fr, s - bw * 0.22, sOut * -0.32, 1.0, 0.14, 3.65, 0.22), fid);
        LMK.put(matAluSilver, box(e.fr, s + bw * 0.22, sOut * -0.32, 1.0, 0.14, 3.65, 0.22), fid);
        LMK.put(k % 2 === 0 ? matTaCoral : matTaDarkBronze, box(e.fr, s, sOut * 1.15, 4.55, bw - 1.2, 0.26, 2.15), fid);
        if (k % 2 === 1) {
          LMK.put(stoneLM,  box(e.fr, s, sOut * 1.55, -0.10, 2.2, 0.58, 0.78), fid);
          LMK.put(matLeafD, box(e.fr, s, sOut * 1.55,  0.44, 1.9, 0.38, 0.58), fid);
        }
        LMK.put(matWhiteClean, box(e.fr, k * bw, sOut * 0.22, -0.15, 0.85, H + 0.6, 0.82), fid);
      }
      /* Tall vertical concrete fins along the upper parking floors — strictly below white parapet coping (top < 43.2 m!) */
      for (let s = 3.5; s < e.l - 2.5; s += 4.2) {
        LMK.put(matCoolGrey, box(e.fr, s, sOut * 0.36, 26.8, 0.34, H - 27.8, 0.44), fid);
      }
    }
    /* Reflective teal-blue curtain-wall wing with dark-grey vertical fins on NW face (clamped below roof parapet!) */
    const fWest = frame(-1290.8, 428.0, Math.PI * 0.5);
    LMK.put(matHarkitTeal, box(fWest, 0, -0.55, 5.8, 20.0, H - 6.8, 1.35), fid);
    for (let du = -9.0; du <= 9.0; du += 3.0) LMK.put(matTaSlate, box(fWest, du, -1.25, 5.8, 0.38, H - 6.8, 0.68), fid);

    /* ICONIC GOLDEN-OCHRE TILED SW CORNER DRUM ([-1288.2, 476.2]) + RED-FRAMED GLASS + TWIN-WINGED RED STEEL SCULPTURE + 3D METRO! */
    const dx = -1288.2, dz = 476.2;
    LMK.put(matTaOchre,     cyl(dx, dz, -0.15, H + 3.4, 6.4, 6.4, 24), fid);
    LMK.put(matBlackMarble, cyl(dx, dz, -0.15, 5.6, 6.65, 6.65, 24), fid);
    /* Cantilevered white concrete ground lobby canopy */
    LMK.put(matWhiteClean,  cyl(dx, dz, 5.3, 0.55, 9.2, 9.2, 20), fid);
    /* Horizontal tile shadow grooves up the golden-ochre drum */
    for (let y = 8.0; y < H + 2.5; y += 2.6) {
      LMK.put(matTaSand, cyl(dx, dz, y, 0.16, 6.48, 6.48, 24), fid);
    }
    /* Vertical red-framed dark glass strip facing SW (exact step_406_shot_2!) */
    const finF = frame(dx, dz, Math.PI * 0.36);
    LMK.put(matTaJmtaRed, box(finF, 0, 6.15, 5.8, 4.6, 12.6, 0.85), fid);
    LMK.put(w1SkyGlass,   box(finF, 0, 6.42, 6.2, 3.6, 11.8, 0.45), fid);
    for (const yy of [9.0, 12.0, 15.0]) LMK.put(matTaJmtaRed, box(finF, 0, 6.55, yy, 4.2, 0.28, 0.32), fid);
    /* Dramatic twin-winged / horned RED steel rooftop crown sculpture (step_406_shot_2!) */
    LMK.put(matWhiteClean, cyl(dx, dz, H + 3.2, 0.62, 6.8, 6.8, 24), fid);
    LMK.put(spbuRed,       box(finF, 0, 0, H + 3.6, 15.2, 4.4, 1.35), fid);
    LMK.put(spbuRed,       tubeBetween(V3(finF.P3(-7.6, 0, H + 7.6)), V3(finF.P3(0, 0, H + 10.6)), 0.75, 6), fid);
    LMK.put(spbuRed,       tubeBetween(V3(finF.P3( 7.6, 0, H + 7.6)), V3(finF.P3(0, 0, H + 10.6)), 0.75, 6), fid);
    /* REAL 3D EXTRUDED WHITE `METRO` CHANNEL LETTERS on BOTH faces of the red sculptural crown! */
    const [m1x, m1z] = finF.P(0,  0.76);
    const [m2x, m2z] = finF.P(0, -0.76);
    put3DText(LMK, matWhiteClean, 'METRO', m1x, H + 4.4, m1z,  finF.v[0],  finF.v[1], 2.55, 0.42, fid, 0.16, 0.10);
    put3DText(LMK, matWhiteClean, 'METRO', m2x, H + 4.4, m2z, -finF.v[0], -finF.v[1], 2.55, 0.42, fid, 0.16, 0.10);

    /* Fifth-facade open-air grooved sage-grey rooftop parking deck (exact step_404_shot_1!): crisp bays, parked cars, lift cores, chillers */
    const fM = frame(cx, cz, 0.02);
    for (let rv = -30; rv <= 28; rv += 3.2) {
      LMK.put(matTaMarkWht, box(fM, -15, rv, H + 0.03, 5.2, 0.05, 0.16), fid);
      LMK.put(matTaMarkWht, box(fM,  13, rv, H + 0.03, 5.2, 0.05, 0.16), fid);
    }
    let mCarIdx = 0;
    for (const rv of [-23.6, -14.0, -4.4, 5.2, 14.8, 24.4]) {
      putRoofCar(fM, -15, rv, H, 0, mCarIdx++, fid);
      if (rv > -12 && rv < 22) putRoofCar(fM, 13, rv, H, Math.PI, mCarIdx++, fid);
    }
    LMK.put(matWhiteClean, box(fM, 18, -24, H, 11.5, 4.4, 10.0), fid);
    LMK.put(matWhiteClean, box(fM, -10, 26, H, 10.5, 4.0, 8.5), fid);
    putRoofHvacRow(fM, -14, 10, -28, H, fid);
  });

  /* ============================================================================
     4. MASJID JAMI' AL-MA'MUR TANAH ABANG (w492944998, Cagar Budaya 1704/1917)
        Photo-verified step_300 & final_step_423: 3-tiered terracotta limasan roof,
        emerald ogive dome with gold ribs, twin octagonal tan-ochre minarets,
        3 black-white ablaq portals, emerald-tiled perimeter fence & gate!
     ============================================================================ */
  addDet('w492944998', ({ fid, ring, cx, cz }) => {
    const fx0 = -1382.5, fz0 = 583.0, fx1 = -1393.5, fz1 = 617.0;
    const flen = Math.hypot(fx1 - fx0, fz1 - fz0);
    const tvx = (fx1 - fx0) / flen, tvz = (fz1 - fz0) / flen;
    const tux = tvz, tuz = -tvx;
    const aM = Math.atan2(tuz, tux);
    const fM = frame(cx, cz, aM);
    const U = ring.map(p => (p[0] - cx) * fM.u[0] + (p[1] - cz) * fM.u[1]);
    const V = ring.map(p => (p[0] - cx) * fM.v[0] + (p[1] - cz) * fM.v[1]);
    const uMin = Math.min(...U), uMax = Math.max(...U), vMin = Math.min(...V), vMax = Math.max(...V);
    const uFront = uMax - 8.2;
    const vMid = (vMin + vMax) * 0.5;
    const hallL = uFront - (uMin + 1.2), hallW = (vMax - vMin) - 3.6;
    const uHallC = (uMin + 1.2 + uFront) * 0.5;

    /* 1) Enclosed paved courtyard slab & prominent emerald-green tiled perimeter fence facing Jl. KH Mas Mansyur */
    const uFence = uMax + 4.2;
    LMK.put(stoneLM, ext([offR(ring, 0.25)], -0.15, 0.28), fid);
    LMK.put(matWhiteClean, box(fM, (uFront + uFence) * 0.5, vMid, 0.24, (uFence - uFront) + 0.4, 0.12, hallW + 2.8), fid);
    const nPier = 7;
    for (let i = 0; i <= nPier; i++) {
      const pv = vMin + 0.8 + (i / nPier) * (vMax - vMin - 1.6);
      const isGateGap = Math.abs(pv - vMid) < 3.6;
      LMK.put(matTaEmerald,  box(fM, uFence, pv, -0.15, 0.88, isGateGap ? 3.55 : 2.55, 0.88), fid);
      LMK.put(matWhiteClean, box(fM, uFence, pv, isGateGap ? 3.40 : 2.40, 1.08, 0.28, 1.08), fid);
      if (i < nPier) {
        const pvNext = vMin + 0.8 + ((i + 1) / nPier) * (vMax - vMin - 1.6);
        const midV = (pv + pvNext) * 0.5;
        if (Math.abs(midV - vMid) >= 2.8) {
          const span = pvNext - pv - 0.88;
          LMK.put(matTaEmerald, box(fM, uFence, midV, -0.15, 0.42, 1.05, span), fid);
          LMK.put(matWhiteClean,box(fM, uFence, midV, 0.90, 0.52, 0.16, span), fid);
          LMK.put(matDarkCharc, box(fM, uFence, midV, 1.06, 0.16, 1.25, span), fid);
          LMK.put(matDarkCharc, box(fM, uFence, midV, 2.25, 0.24, 0.12, span), fid);
        }
      }
    }
    LMK.put(matTaEmerald, box(fM, uFence, vMid, 3.45, 0.92, 1.25, 6.8), fid);
    LMK.put(goldM,        box(fM, uFence, vMid, 4.70, 1.06, 0.24, 7.2), fid);
    const mGateSign = makeLabelSign('taAlMamurGate', 'MASJID JAMI\' AL-MA\'MUR', 'CAGAR BUDAYA TANAH ABANG · EST. 1704', '#145a3c', '#ffffff', '#e6c24a', 1024, 192);
    putArchSign(mGateSign, 6.2, 1.02, fM, uFence + 0.52, vMid, 4.08, Math.PI * 0.5);

    /* 2) Main Prayer Hall Volume (warm salmon/tan-ochre walls) */
    LMK.put(stoneLM,      box(fM, uHallC, vMid, -0.15, hallL + 0.6, 0.95, hallW + 0.6), fid);
    LMK.put(matTaSand,    box(fM, uHallC, vMid, 0.80, hallL, 8.4, hallW), fid);
    LMK.put(matTaOchre,   box(fM, uHallC, vMid, 8.75, hallL + 0.55, 0.65, hallW + 0.55), fid);
    LMK.put(matTaEmerald, box(fM, uHallC, vMid, 7.95, hallL + 0.22, 0.72, hallW + 0.22), fid);
    for (const sgn of [-1, 1]) {
      for (let k = 0; k < 5; k++) {
        const wu = uMin + 4.8 + k * ((hallL - 7.0) / 4);
        LMK.put(matTaOchre, box(fM, wu, vMid + sgn * (hallW * 0.5 + 0.14), 2.1, 2.8, 4.4, 0.34), fid);
        LMK.put(woodLM,     box(fM, wu, vMid + sgn * (hallW * 0.5 - 0.08), 2.2, 2.1, 3.9, 0.36), fid);
      }
    }

    /* 3) Three Black-and-White Ablaq Striped Pointed-Arch Portals & Turquoise/Coral Mosaic Spandrels */
    LMK.put(matTaOchre,    box(fM, uFront + 0.65, vMid, 0.80, 1.45, 9.6, hallW - 3.6), fid);
    LMK.put(matTaTurq,     box(fM, uFront + 1.32, vMid, 7.85, 0.26, 1.85, hallW - 4.4), fid);
    LMK.put(matRusunCoral, box(fM, uFront + 1.38, vMid, 9.65, 0.32, 0.65, hallW - 3.8), fid);
    for (const pvOff of [-7.4, 0.0, 7.4]) {
      const pv = vMid + pvOff;
      LMK.put(woodLM, box(fM, uFront + 0.95, pv, 0.80, 0.45, 5.8, 4.0), fid);
      for (const sd of [-2.45, 2.45]) {
        for (let b = 0; b < 8; b++) {
          LMK.put(b % 2 === 0 ? matWhiteClean : matBlackMarble,
            box(fM, uFront + 1.38, pv + sd, 0.90 + b * 0.72, 0.56, 0.68, 0.82), fid);
        }
      }
      for (let a = 0; a <= 8; a++) {
        const ang = (a / 8) * Math.PI;
        const dv = Math.cos(ang) * 2.45;
        const dy = Math.sin(ang) * 1.95 + (Math.sin(ang) > 0.75 ? 0.35 : 0);
        LMK.put(a % 2 === 0 ? matBlackMarble : matWhiteClean,
          box(fM, uFront + 1.42, pv + dv, 5.75 + dy, 0.52, 0.64, 0.64), fid);
      }
    }

    /* 4) Twin Octagonal Tan-Ochre Minarets */
    for (const sgn of [-1, 1]) {
      const [mx, mz] = fM.P(uFront + 0.95, vMid + sgn * (hallW * 0.5 - 1.2));
      LMK.put(matTaOchre,    cyl(mx, mz, -0.15, 14.8, 1.75, 1.92, 8), fid);
      LMK.put(matTaTurq,     cyl(mx, mz, 13.8, 1.15, 1.95, 1.95, 8), fid);
      LMK.put(matWhiteClean, cyl(mx, mz, 14.95, 0.75, 2.38, 2.05, 8), fid);
      LMK.put(matTaEmerald,  cyl(mx, mz, 15.70, 0.92, 2.35, 2.35, 8), fid);
      LMK.put(matTaSand,     cyl(mx, mz, 16.50, 3.1, 1.35, 1.35, 8), fid);
      LMK.put(matTaEmerald,  buildOnionDome(mx, mz, 19.50, 1.65, 2.75, 14), fid);
      LMK.put(goldM,         cyl(mx, mz, 22.2, 1.45, 0.05, 0.12, 6), fid);
    }

    /* 5) Three-Tiered Warm Terracotta Clay-Tile Limasan Roof */
    const uR0 = uMin + 0.6, uR1 = uFront + 1.0, vR0 = vMid - hallW * 0.5 - 0.9, vR1 = vMid + hallW * 0.5 + 0.9;
    LMK.put(tileM, hip(fM, uR0, uR1, vR0, vR1, 9.2, 12.8), fid);
    LMK.put(matWhiteClean, box(fM, uHallC - 1.5, vMid, 11.8, hallL * 0.68, 1.15, hallW * 0.68), fid);
    LMK.put(tileM, hip(fM, uR0 + 5.2, uR1 - 5.2, vR0 + 4.4, vR1 - 4.4, 12.8, 15.8), fid);
    LMK.put(matWhiteClean, box(fM, uHallC - 1.5, vMid, 14.9, hallL * 0.42, 0.95, hallW * 0.42), fid);
    LMK.put(tileM, hip(fM, uR0 + 10.5, uR1 - 10.5, vR0 + 8.6, vR1 - 8.6, 15.6, 18.2), fid);

    /* 6) Iconic Front-Center Deep Emerald-Green Ogive Dome on Turquoise-White Drum + Curved Gold Ribs */
    const [dx, dz] = fM.P(uFront - 4.2, vMid);
    LMK.put(matTaTurq,     cyl(dx, dz, 12.2, 2.4, 5.45, 5.55, 8), fid);
    LMK.put(matWhiteClean, cyl(dx, dz, 14.4, 0.72, 5.72, 5.72, 8), fid);
    LMK.put(matTaEmerald,  buildOnionDome(dx, dz, 14.9, 5.45, 6.6, 20), fid);
    putDomeRibs(dx, dz, 14.9, 5.45, 6.6, goldM, fid, 8, 0.08);
    LMK.put(goldM, cyl(dx, dz, 21.4, 2.2, 0.08, 0.22, 8), fid);
    LMK.put(goldM, new THREE.SphereGeometry(0.36, 10, 8).translate(dx, 23.7, dz), fid);
  });

  /* ============================================================================
     5. PASAR TANAH ABANG BLOK C (w155110264, SKY-BLUE & WHITE — 1:1 media_1796678867546_854a55de.png!)
        & TERAS PASAR SABENI (w495320681, cream Betawi heritage shophouse strip!)
     ============================================================================ */
  addDet('w155110264', ({ r, fid, ring, cx, cz }) => {
    const H = r.h; // 19 m
    const rCore = safeInset(ring, 0.55);
    LMK.put(matTaBlokCNvy, ext([offR(ring, 0.06)], -0.15, 3.8), fid);
    LMK.put(w1SkyGlass,    ext([safeInset(ring, 0.68)], 0.5, 3.6), fid);
    LMK.put(matTaBlokCBlu, ext([rCore], 3.8, H - 0.6), fid);
    LMK.put(matTaRoofDeck, ext([safeInset(ring, 0.35)], H - 0.6, H), fid);
    LMK.put(matWhiteClean, hollowParapet(ring, H - 0.6, H + 1.35, 0.16, 0.58), fid);
    LMK.put(matTaBlokCNvy, hollowParapet(ring, H - 1.5, H - 0.55, 0.20, 0.48), fid);

    /* Crisp white horizontal floor bands + dark recessed market windows + sky-blue spandrels */
    for (const y of [3.8, 7.6, 11.4, 15.2]) {
      LMK.put(matWhiteClean, hollowParapet(ring, y, y + 0.62, 0.22, 0.50), fid);
      LMK.put(w1SkyGlass,    ext([safeInset(ring, 0.42)], y + 1.45, y + 3.45), fid);
    }
    const es = longestEdges(ring, 14);
    for (const e of es.slice(0, 4)) {
      const sOut = outSign(e, cx, cz);
      const nBay = Math.max(4, Math.floor(e.l / 8.5));
      const bw = e.l / nBay;
      for (let k = 0; k < nBay; k++) {
        const s = (k + 0.5) * bw;
        LMK.put(matWhiteClean, box(e.fr, k * bw, sOut * 0.18, -0.15, 0.72, H + 0.5, 0.72), fid);
        const awnMat = k % 3 === 0 ? matTaBlokCNvy : (k % 3 === 1 ? matTaEmerald : matTaCoral);
        LMK.put(awnMat, box(e.fr, s, sOut * 1.15, 3.45, bw - 0.85, 0.28, 2.0), fid);
      }
    }
    /* Real 3D extruded white `BLOK C` channel letters facing Jl. H. Fachrudin & East Plaza */
    if (es[0]) {
      const e0 = es[0], sOut = outSign(e0, cx, cz);
      const ox = e0.fr.v[0] * sOut, oz = e0.fr.v[1] * sOut;
      const [lx, lz] = e0.fr.P(e0.l * 0.5, sOut * 0.58);
      LMK.put(matTaBlokCNvy, box(e0.fr, e0.l * 0.5, sOut * 0.26, H - 1.4, 16.5, 2.8, 0.55), fid);
      put3DText(LMK, matWhiteClean, 'BLOK C', lx, H - 0.85, lz, ox, oz, 1.75, 0.36, fid, 0.16, 0.10);
    }
    /* Blue glass stair/elevator connector tower on North wall meeting Blok B–C skybridge */
    const fn = frame(-1424.5, 530.5, -0.16);
    LMK.put(matCyanGlass, box(fn, 0, -0.8, -0.15, 11.5, H + 3.4, 4.2), fid);
    LMK.put(matAluSilver, box(fn, 0, -0.8, H + 3.25, 12.0, 0.42, 4.6), fid);
    /* Clean fifth-facade corrugated dark-grey penthouses, skylight & grouped white HVAC chillers (exact step_404_shot_1!) */
    const fC = frame(cx, cz, -0.16);
    LMK.put(matCoolGrey,  box(fC, -9.0, 0, H, 22.0, 2.4, 14.0), fid);
    const cG = gable(fC, -20.0, 2.0, 7.2, H + 2.4, H + 4.2, 0.35);
    LMK.put(matTaSlate,   cG.roof, fid);
    LMK.put(matWhiteClean,cG.ends, fid);
    LMK.put(w1SkyGlass,   box(fC, 15.0, 0, H, 13.0, 1.6, 8.5), fid);
    putRoofHvacRow(fC, -15, 16, 12.5, H, fid);
  });

  /* Teras Pasar Sabeni (w495320681 — cream 2-story Betawi commercial shophouse row between Blok C & Masjid Al-Ma'mur!) */
  addDet('w495320681', ({ fid, ring, cx, cz }) => {
    const H = 8.4;
    const a = dominantWallAngle(ring);
    const f = frame(cx, cz, a);
    const U = ring.map(p => (p[0] - cx) * f.u[0] + (p[1] - cz) * f.u[1]);
    const V = ring.map(p => (p[0] - cx) * f.v[0] + (p[1] - cz) * f.v[1]);
    const u0 = Math.min(...U), u1 = Math.max(...U), v0 = Math.min(...V), v1 = Math.max(...V);
    const len = u1 - u0, wid = v1 - v0;

    LMK.put(stoneLM,       ext([offR(ring, 0.05)], -0.15, 0.55), fid);
    LMK.put(matTaButter,   ext([ring], 0.55, H), fid);
    LMK.put(matWhiteClean, hollowParapet(ring, 4.1, 4.55, 0.14, 0.35), fid);
    LMK.put(matTaEmerald,  hollowParapet(ring, H - 0.55, H + 0.15, 0.26, 0.42), fid);
    LMK.put(tileM,         hip(f, u0 - 0.55, u1 + 0.55, v0 - 0.55, v1 + 0.55, H, H + 2.85), fid);
    const nShop = Math.max(4, Math.round(len / 6.2));
    const sw = len / nShop;
    for (let k = 0; k < nShop; k++) {
      const su = u0 + (k + 0.5) * sw;
      LMK.put(matTaButter, box(f, u0 + k * sw, 0, -0.15, 0.42, H, wid + 0.48), fid);
      for (const sgn of [-1, 1]) {
        const dv = sgn * (wid * 0.5);
        LMK.put(matDarkCharc, box(f, su, dv + sgn * 0.04, 0.55, sw - 0.85, 3.1, 0.24), fid);
        LMK.put(k === 0 ? spbuBlu : matTaEmerald, box(f, su, dv + sgn * 0.95, 3.65, sw - 0.55, 0.26, 1.85), fid);
        LMK.put(w1SkyGlass,   box(f, su, dv + sgn * 0.06, 5.15, sw * 0.55, 2.25, 0.22), fid);
      }
    }
  });

  /* ============================================================================
     6. PASAR TANAH ABANG BLOK F (w155111940, 24 m — with 3D BLOK F letters,
        octagonal north lightwell, SW emerald pavilion, N-S monitor & orange stair!)
     ============================================================================ */
  addDet('w155111940', ({ r, fid, ring, cx, cz }) => {
    const H = r.h; // 24 m
    const rCore = safeInset(ring, 0.62);
    LMK.put(matBlackMarble, ext([offR(ring, 0.08)], -0.15, 4.4), fid);
    LMK.put(w1SkyGlass,     ext([safeInset(ring, 0.72)], 0.5, 4.2), fid);
    LMK.put(matTaCoral,     ext([rCore], 4.4, H - 0.8), fid);
    LMK.put(matTaRoofDeck,  ext([safeInset(ring, 0.35)], H - 0.8, H), fid);
    LMK.put(matTaSlate,     hollowParapet(ring, H - 0.8, H + 1.35, 0.14, 0.62), fid);

    for (const y of [4.4, 9.0, 13.6, 18.2, 22.8]) {
      LMK.put(matWhiteClean, hollowParapet(ring, y, y + 0.52, 0.24, 0.55), fid);
      if (y < 22.0) LMK.put(w1SkyGlass, ext([safeInset(ring, 0.45)], y + 2.1, y + 4.0), fid);
    }

    const es = longestEdges(ring, 18);
    for (const e of es.slice(0, 4)) {
      const sOut = outSign(e, cx, cz);
      const nBay = Math.max(3, Math.floor(e.l / 9.2));
      const bw = e.l / nBay;
      for (let k = 0; k < nBay; k++) {
        const s = (k + 0.5) * bw;
        LMK.put(matTaSlate, box(e.fr, k * bw, sOut * 0.22, -0.15, 1.05, H + 0.8, 0.92), fid);
        if (k % 3 === 1) {
          putMashrabiyaBay(e.fr, s, sOut * 0.24, 4.8, Math.min(6.4, bw * 0.68), 18.2, 0.42, matTaGoldLat, matWhiteClean, fid, 3.0);
        }
        LMK.put(matDarkCharc, box(e.fr, s, sOut * 1.15, 3.85, bw - 1.1, 0.28, 2.2), fid);
      }
    }
    /* Real 3D extruded silver-white `BLOK F` channel letters on south & east facades */
    put3DText(LMK, matWhiteClean, 'BLOK F', -1577.5, H - 0.6, 523.4, 0, 1, 2.25, 0.42, fid, 0.16, 0.10);
    if (es[0]) {
      const fSign = makeLabelSign('blokFSign25', 'PASAR TANAH ABANG · BLOK F', 'PERUMDA PASAR JAYA · TERINTEGRASI JPM', '#155436', '#ffffff', '#cfd6dc');
      placeSignOnEdge(es[0], cx, cz, H - 0.4, 26.0, 3.0, fSign, 1.25);
    }

    /* Open ORANGE exterior steel staircase with bright GREEN handrails at SE corner */
    const fSt = frame(-1553.0, 514.0, 0);
    for (let fl = 0; fl < 4; fl++) {
      const y0 = 0.2 + fl * 4.5, y1 = y0 + 2.25;
      LMK.put(matTaOrange,  box(fSt, 1.4, -1.6, y0 + 2.1, 2.6, 0.28, 2.8), fid);
      LMK.put(matTaOrange,  tubeBetween(V3(fSt.P3(-0.2, 2.2, y0)), V3(fSt.P3(1.2, -1.4, y1)), 0.42, 4), fid);
      LMK.put(matTaOrange,  tubeBetween(V3(fSt.P3(1.6, -1.4, y1)), V3(fSt.P3(-0.2, 2.2, y0 + 4.5)), 0.42, 4), fid);
      LMK.put(matTaEmerald, box(fSt, 2.55, -1.6, y0 + 2.38, 0.14, 1.05, 2.8), fid);
    }
    for (const dv of [-2.8, 2.4]) LMK.put(matTaOrange, cyl(...fSt.P(2.4, dv), -0.15, 19.5, 0.18, 0.18, 8), fid);

    /* Fifth-facade: Octagonal open lightwell ring (north) + Emerald pyramidal pavilion (SW) + N-S ribbed monitor hall */
    {
      const ox = -1572.0, oz = 378.0;
      const outerOct = [], innerOct = [];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
        outerOct.push([ox + Math.cos(a) * 16.5, oz + Math.sin(a) * 16.5]);
        innerOct.push([ox + Math.cos(a) * 10.2, oz + Math.sin(a) * 10.2]);
      }
      innerOct.reverse();
      LMK.put(matTaSlate,    ext([outerOct, innerOct], H, H + 2.6), fid);
      LMK.put(w1SkyGlass,    cyl(ox, oz, H - 0.4, 0.6, 10.1, 10.1, 8), fid);
      LMK.put(matWhiteClean, hollowParapet(outerOct, H + 2.4, H + 3.0, 0.12, 0.55), fid);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
        LMK.put(matAluSilver, tubeBetween(
          V3([ox + Math.cos(a) * 16.2, H + 2.6, oz + Math.sin(a) * 16.2]),
          V3([ox + Math.cos(a) * 10.4, H + 3.4, oz + Math.sin(a) * 10.4]),
          0.18, 4,
        ), fid);
      }
    }
    const fSw = frame(-1577.5, 502.0, 0);
    LMK.put(matWhiteClean, box(fSw, 0, 0, H, 24.5, 2.2, 23.0), fid);
    LMK.put(matTaEmerald,  hip(fSw, -13.0, 13.0, -12.2, 12.2, H + 2.2, H + 8.4), fid);
    LMK.put(matWhiteClean, box(fSw, 0, 0, H + 8.2, 3.2, 0.55, 2.6), fid);

    const fMidF = frame(-1572.0, 444.0, Math.PI * 0.5 + 0.04);
    LMK.put(matTaSlate, box(fMidF, 0, 0, H, 68.0, 1.8, 22.0), fid);
    const mGf = gable(fMidF, -34.0, 34.0, 11.4, H + 1.8, H + 5.2, 0.4);
    LMK.put(matAluSilver, mGf.roof, fid);
    LMK.put(matTaCream,   mGf.ends, fid);
    for (let ru = -30; ru <= 30; ru += 6.0) {
      LMK.put(matTaSlate, tubeBetween(V3(fMidF.P3(ru, -11.4, H + 1.85)), V3(fMidF.P3(ru, 0, H + 5.25)), 0.12, 4), fid);
      LMK.put(matTaSlate, tubeBetween(V3(fMidF.P3(ru,  11.4, H + 1.85)), V3(fMidF.P3(ru, 0, H + 5.25)), 0.12, 4), fid);
    }
    LMK.put(w1SkyGlass, box(fMidF, 0, 0, H + 4.9, 52.0, 0.95, 2.6), fid);
    putRoofHvacRow(frame(-1572.0, 442.0, Math.PI * 0.5), -26, 26, -15.5, H, fid);
  });

  /* ============================================================================
     7. UNDERPASS TANAH ABANG ARCHITECTURAL ENCLOSURE (1:1 step_423_shot_3, step_423_shot_1,
        step_423_shot_2, step_412_shot_1, step_372_shot_1 & step_378!):
        - Vertical-panel precast grey concrete retaining walls with panel joint seams every 2.4 m
        - Red-brick narrow walkways + black-yellow kanstin curbs + red-brick center median w/ twin-arm lamps
        - EXACT Betawi golden-ochre pierced SQUARE-RING X-FRAME balustrades with ALTERNATING EMERALD-GREEN RINGS!
        - Black-and-yellow diagonal hazard portal beams + slatted silver-grey ceiling soffits + green trim + LEDs
        - White overhead height-limit bar gantry at South entrance + Landscaped North U-turn garden plaza!
     ============================================================================ */
  {
    const OPEN_CUTS = [
      { cx: -1316.7,  cz: 320.0, dx:  0.0290, dz: 0.9996, hl: 34.0, hw: 7.35, hasNorthPortal: false, hasSouthPortal: true,  kind: 'north' },
      { cx: -1324.0,  cz: 448.0, dx: -0.1025, dz: 0.9947, hl: 50.0, hw: 7.35, hasNorthPortal: true,  hasSouthPortal: true,  kind: 'mid'   },
      { cx: -1339.58, cz: 572.0, dx: -0.1533, dz: 0.9882, hl: 34.0, hw: 7.38, hasNorthPortal: true,  hasSouthPortal: false, kind: 'south' },
    ];
    const taRampY = z => {
      const mN = THREE.MathUtils.smoothstep(z, 286, 344);
      const mS = 1 - THREE.MathUtils.smoothstep(z, 546, 606);
      return THREE.MathUtils.lerp(0.42, -4.20, mN * mS);
    };
    const upSign = makeLabelSign('taUpMax42', 'UNDERPASS TANAH ABANG · MAX 4.2 M', 'NYALAKAN LAMPU UTAMA · MAX 40 KM/J', '#145a3c', '#ffffff', '#e6c24a', 1024, 160);
    const limSign = makeLabelSign('taUpLim42', 'BATAS TINGGI MAX 4.2 M', 'KHUSUS KENDARAAN KECIL · UNDERPASS', '#b82424', '#ffffff', '#ffffff', 1024, 192);

    for (const cut of OPEN_CUTS) {
      const a = Math.atan2(cut.dz, cut.dx);
      const fr = frame(cut.cx, cut.cz, a);
      const len = cut.hl * 2;

      /* Watertight concrete trench/ramp sub-base floor & smoothly tapered concrete/brick median following exact taRampY(z) -> ZERO void gaps or blocky ramp steps! */
      const nSub = cut.kind === 'mid' ? 4 : 16;
      const segL = len / nSub;
      for (let i = 0; i < nSub; i++) {
        const u0 = -cut.hl + i * segL, u1 = u0 + segL, uMid = (u0 + u1) * 0.5;
        const z0 = fr.P(u0, 0)[1], z1 = fr.P(u1, 0)[1], zM = fr.P(uMid, 0)[1];
        const yM = taRampY(zM);
        const yLo = Math.min(taRampY(z0), taRampY(z1));
        /* Solid dark-grey sub-base slab directly beneath sunken asphalt & center divider (watertight floor) */
        LMK.put(matDarkCharc, box(fr, uMid, 0, yLo - 0.85, segL + 0.65, 0.72, cut.hw * 2 + 1.15), -1);
        /* Taper raised curbs smoothly flush at ramp mouths (z=590..605 south, z=287..302 north) so ZERO orange step sticks above road grade! */
        const rampTaper = cut.kind === 'mid' ? 1.0
          : (cut.kind === 'south' ? (1 - THREE.MathUtils.smoothstep(zM, 588, 604)) : THREE.MathUtils.smoothstep(zM, 288, 304));
        if (rampTaper > 0.08) {
          const isDeepTrench = yM < -2.2;
          const medMat = isDeepTrench ? matTaBataRed : matCoolGrey;
          const curbH = 0.24 * rampTaper;
          LMK.put(medMat, box(fr, uMid, 0, yM - 0.04, segL + 0.25, curbH, 0.96), -1);
          for (const sd of [-1, 1]) {
            const dvW = sd * (cut.hw + 0.26);
            LMK.put(medMat, box(fr, uMid, dvW - sd * 0.62, yM - 0.04, segL + 0.22, curbH, 0.70), -1);
            if (isDeepTrench) {
              const isYel = i % 2 === 0;
              LMK.put(isYel ? spbuYel : matDarkCharc, box(fr, uMid, dvW - sd * 0.96, yM - 0.02, segL * 0.72, 0.18, 0.16), -1);
            }
          }
        }
      }

      for (const sd of [-1, 1]) {
        const dvW = sd * (cut.hw + 0.26);
        /* Precast vertical-panel grey concrete retaining wall + watertight stone coping */
        LMK.put(matCoolGrey, box(fr, 0, dvW, -4.35, len + 0.8, 4.69, 0.58), -1);
        LMK.put(stoneLM,     box(fr, 0, dvW,  0.30, len + 1.0, 0.24, 0.96), -1);
        /* Crisp vertical precast panel seam grooves */
        for (let u = -cut.hl + 1.2; u <= cut.hl - 1.2; u += 2.4) {
          LMK.put(matDarkCharc, box(fr, u, dvW - sd * 0.29, -4.2, 0.08, 4.5, 0.06), -1);
        }

        /* Photo-Exact Betawi Golden-Ochre Pierced SQUARE-RING X-FRAME Balustrade with ALTERNATING EMERALD-GREEN CENTER RINGS (step_423_shot_3!) */
        LMK.put(matTaOchre, box(fr, 0, dvW, 0.52, len + 0.6, 0.16, 0.26), -1);
        LMK.put(matTaOchre, box(fr, 0, dvW, 1.40, len + 0.6, 0.18, 0.30), -1);
        const stepB = 2.4;
        const nB = Math.floor(len / stepB);
        for (let k = 0; k <= nB; k++) {
          const u = -cut.hl + k * stepB;
          LMK.put(matTaOchre, box(fr, u, dvW, 0.52, 0.24, 1.06, 0.30), -1);
          if (k < nB) {
            const um = u + stepB * 0.5;
            const ringMat = k % 2 === 0 ? matTaEmerald : matTaOchre;
            /* 4 diagonal corner struts meeting hollow center square ring! */
            LMK.put(matTaOchre, tubeBetween(V3(fr.P3(u + 0.16, dvW, 0.62)), V3(fr.P3(um - 0.22, dvW, 0.84)), 0.065, 4), -1);
            LMK.put(matTaOchre, tubeBetween(V3(fr.P3(u + stepB - 0.16, dvW, 0.62)), V3(fr.P3(um + 0.22, dvW, 0.84)), 0.065, 4), -1);
            LMK.put(matTaOchre, tubeBetween(V3(fr.P3(u + 0.16, dvW, 1.34)), V3(fr.P3(um - 0.22, dvW, 1.14)), 0.065, 4), -1);
            LMK.put(matTaOchre, tubeBetween(V3(fr.P3(u + stepB - 0.16, dvW, 1.34)), V3(fr.P3(um + 0.22, dvW, 1.14)), 0.065, 4), -1);
            /* Hollow center square ring (4 crisp bars -> genuine pierced hole!) */
            LMK.put(ringMat, box(fr, um, dvW, 0.78, 0.52, 0.11, 0.26), -1);
            LMK.put(ringMat, box(fr, um, dvW, 1.13, 0.52, 0.11, 0.26), -1);
            LMK.put(ringMat, box(fr, um - 0.21, dvW, 0.78, 0.11, 0.46, 0.26), -1);
            LMK.put(ringMat, box(fr, um + 0.21, dvW, 0.78, 0.11, 0.46, 0.26), -1);
          }
        }
      }

      /* Twin-arm underpass streetlamps mounted cleanly on deep-trench median (skip shallow ramp mouths!) */
      for (let u = -cut.hl + 10.0; u <= cut.hl - 10.0; u += 18.0) {
        const [lx, lz] = fr.P(u, 0);
        const yBase = taRampY(lz);
        if (yBase > -2.4) continue;
        LMK.put(matAluSilver, cyl(lx, lz, yBase + 0.10, 5.1, 0.09, 0.11, 6), -1);
        for (const sd of [-1, 1]) {
          LMK.put(matAluSilver, box(fr, u, sd * 0.85, yBase + 5.12, 0.12, 0.10, 1.7), -1);
          LMK.put(lampLM,       box(fr, u, sd * 1.55, yBase + 5.04, 0.32, 0.10, 0.58), -1);
        }
      }

      /* Overpass Box Tunnel Portal Headwalls strictly FLUSH BELOW surface asphalt (top y = +0.10 m < 0.36 m road -> ZERO concrete wall cutting surface traffic!) */
      const putPortalFace = (uEdge, rotSign) => {
        LMK.put(matCoolGrey, box(fr, uEdge + rotSign * 0.65, 0, -1.08, 1.35, 1.18, cut.hw * 2 + 1.4), -1);
        /* Alternating black-yellow hazard stripe beam along underside portal lip facing trench drivers */
        for (let dv = -cut.hw + 0.6; dv <= cut.hw - 0.6; dv += 1.4) {
          const isYel = Math.floor((dv + 40) / 1.4) % 2 === 0;
          LMK.put(isYel ? spbuYel : matDarkCharc, box(fr, uEdge + rotSign * 0.08, dv, -1.12, 0.42, 0.52, 0.72), -1);
        }
        /* Central concrete support pier with black-yellow hazard collar at base */
        LMK.put(matCoolGrey,  box(fr, uEdge + rotSign * 0.7, 0, -4.35, 1.15, 3.35, 1.15), -1);
        LMK.put(spbuYel,      box(fr, uEdge + rotSign * 0.7, 0, -4.05, 1.22, 0.55, 1.22), -1);
        LMK.put(matDarkCharc, box(fr, uEdge + rotSign * 0.7, 0, -3.50, 1.22, 0.50, 1.22), -1);
        /* Clearance plaque tucked strictly below deck brow (y = -0.72..0.00 m) facing into sunken trench */
        putArchSign(upSign, 10.6, 0.72, fr, uEdge - rotSign * 0.06, 0, -0.36, rotSign > 0 ? -Math.PI * 0.5 : Math.PI * 0.5);
      };
      if (cut.hasSouthPortal) putPortalFace(cut.hl, 1);
      if (cut.hasNorthPortal) putPortalFace(-cut.hl, -1);

      /* White & Red Overhead Height-Limit Portal Bar bolted dead-center onto South retaining wall copings (u = +28.5 m -> z ≈ 600.2, 0% road encroachment!) */
      if (cut.kind === 'south') {
        const uLim = 28.5;
        const dvCop = cut.hw + 0.26; // exact stone coping centerline ±7.64 m
        const fLim = frame(...fr.P(uLim, 0), a - Math.PI * 0.5);
        const spanLim = dvCop * 2;
        for (const sd of [-1, 1]) {
          LMK.put(matDarkCharc,  box(fLim, sd * dvCop, 0, 0.52, 0.56, 0.12, 0.56), -1);
          LMK.put(matWhiteClean, cyl(...fLim.P(sd * dvCop, 0), 0.54, 4.70, 0.17, 0.19, 10), -1);
          LMK.put(matWhiteClean, box(fLim, sd * (dvCop - 0.45), 0, 4.65, 0.90, 0.24, 0.24), -1);
        }
        /* Red-and-white striped overhead clearance bar (y = 4.92..5.24 m) */
        LMK.put(matWhiteClean, box(fLim, 0, 0, 4.92, spanLim + 0.5, 0.34, 0.28), -1);
        for (let du = -6.4; du <= 6.4; du += 1.6) {
          LMK.put(spbuRed, box(fLim, du, 0, 4.91, 0.78, 0.36, 0.31), -1);
        }
        /* Solid framed double-sided BATAS TINGGI 4.2 M plaque suspended cleanly under bar center */
        LMK.put(matAluSilver, box(fLim, 0, 0, 4.02, 5.05, 0.92, 0.18), -1);
        putArchSign(limSign, 4.85, 0.80, fLim, 0,  0.11, 4.48, 0);
        putArchSign(limSign, 4.85, 0.80, fLim, 0, -0.11, 4.48, Math.PI);
      }
    }

    /* Covered Tunnel Box Ceilings: slatted light-grey metal soffits with green edge trim & recessed warm LED strips (step_423_shot_1!) */
    const COVERED_BOXES = [
      { cx: -1318.0, cz: 376.0, dx: -0.055, dz: 0.9985, len: 45.0, hw: 7.35 },
      { cx: -1332.0, cz: 518.0, dx: -0.145, dz: 0.9894, len: 41.0, hw: 7.35 },
    ];
    for (const cb of COVERED_BOXES) {
      const fB = frame(cb.cx, cb.cz, Math.atan2(cb.dz, cb.dx));
      LMK.put(matAluSilver, box(fB, 0, 0, -0.68, cb.len, 0.42, cb.hw * 2 + 0.8), -1);
      for (const sd of [-1, 1]) {
        LMK.put(matTaEmerald, box(fB, 0, sd * (cb.hw + 0.1), -0.82, cb.len, 0.34, 0.36), -1);
        LMK.put(matCoolGrey,  box(fB, 0, sd * (cb.hw + 0.25), -4.35, cb.len, 3.8, 0.48), -1);
        for (let u = -cb.len * 0.44; u <= cb.len * 0.44; u += 5.5) {
          LMK.put(lampLM, box(fB, u, sd * 3.4, -0.78, 3.2, 0.14, 0.34), -1);
        }
      }
    }

    /* Chamfered Car-Free North U-Turn Garden Plaza Island strictly inside clear envelope between w343646316 (N), w343915038 (E) & w18582645 (SW)! */
    {
      const uRing = [
        [-1323.2, 370.4], [-1312.8, 370.4], [-1312.6, 381.4], [-1317.8, 379.8], [-1322.6, 375.8],
      ];
      const uInner = safeInset(uRing, 0.55);
      LMK.put(stoneLM,     ext([uRing],  0.12, 0.56), -1);
      LMK.put(matCemLawn,  ext([uInner], 0.50, 0.64), -1);
      LMK.put(matTaOchre,  hollowParapet(uRing, 0.52, 0.84, 0.08, 0.28), -1);
      /* Central Betawi hexagonal planter sculpture + lush layered ornamental foliage */
      LMK.put(matTaEmerald, cyl(-1317.2, 375.0, 0.58, 0.44, 1.85, 2.05, 6), -1);
      LMK.put(stoneLM,      cyl(-1317.2, 375.0, 1.00, 0.12, 2.12, 2.12, 6), -1);
      LMK.put(matLeafD,     cyl(-1317.2, 375.0, 1.06, 0.55, 1.55, 1.15, 8), -1);
      LMK.put(matLeafL,     cyl(-1317.2, 375.0, 1.48, 0.42, 0.95, 0.45, 8), -1);
      for (const [px, pz] of [[-1320.2, 373.0], [-1314.6, 373.0], [-1314.8, 378.2]]) {
        LMK.put(stoneLM,  cyl(px, pz, 0.56, 0.34, 0.92, 0.98, 8), -1);
        LMK.put(matLeafD, cyl(px, pz, 0.86, 0.42, 0.80, 0.62, 8), -1);
        LMK.put(matLeafL, cyl(px, pz, 1.12, 0.30, 0.52, 0.28, 8), -1);
      }
      /* Paved Blok A East pocket promenade filling empty grass strip west of Underpass frontage (z=400..438) */
      const fPr = frame(-1352.0, 418.0, -0.10);
      LMK.put(stoneLM,     box(fPr, 0, 0, -0.05, 8.2, 0.34, 34.0), -1);
      LMK.put(matCoolGrey, box(fPr, 0, 0,  0.27, 7.2, 0.06, 32.5), -1);
      for (const dv of [-12.0, -4.0, 4.0, 12.0]) {
        LMK.put(stoneLM,  box(fPr, -2.2, dv, 0.28, 2.4, 0.48, 3.6), -1);
        LMK.put(matLeafD, box(fPr, -2.2, dv, 0.72, 2.0, 0.42, 3.1), -1);
        LMK.put(woodLM,   box(fPr,  1.6, dv, 0.52, 0.62, 0.14, 2.2), -1);
      }
    }
  }

  /* ============================================================================
     8. CONTEXTUAL SURROUNDING BUILDINGS & FIFTH-FACADE ROOFTOPS (ENTIRE DISTRICT!)
     ============================================================================ */
  const buildMarketHall = (id, opts = {}) => {
    const { wallMat = matTaCream, roofMat = matTaSlate, accentMat = matTaCoral, isOpenFrame = false, isKapitanLim = false } = opts;
    addDet(id, ({ r, fid, ring, cx, cz }) => {
      const H = r.h || 14;
      const a = dominantWallAngle(ring);
      const rb = roofRectLW(ring, 1.2);
      LMK.put(matAndesite, ext([offR(ring, 0.05)], -0.15, 0.65), fid);
      if (isOpenFrame) {
        LMK.put(matDarkCharc, ext([safeInset(ring, 0.75)], 0.65, H - 0.4), fid);
        for (let y = 4.2; y <= H - 0.5; y += 4.2) {
          LMK.put(matTaCoral,   hollowParapet(ring, y - 0.55, y, 0.14, 0.55), fid);
          LMK.put(matTaEmerald, hollowParapet(ring, y, y + 0.92, 0.18, 0.22), fid);
        }
      } else {
        LMK.put(wallMat, ext([safeInset(ring, 0.75)], 0.65, H - 0.4), fid);
        for (let y = 4.2; y < H - 1.5; y += 4.0) {
          LMK.put(w1SkyGlass, ext([safeInset(ring, 0.25)], y + 0.9, y + 2.65), fid);
          LMK.put(accentMat,  hollowParapet(ring, y, y + 0.65, 0.16, 0.42), fid);
        }
      }
      LMK.put(wallMat, hollowParapet(ring, H - 0.4, H + 0.75, 0.16, 0.48), fid);
      const es = longestEdges(ring, 12);
      for (const e of es.slice(0, 4)) {
        const sOut = outSign(e, cx, cz);
        const step = Math.max(6.5, e.l / Math.max(3, Math.round(e.l / 7.5)));
        for (let s = 0; s <= e.l + 0.1; s += step) {
          LMK.put(isOpenFrame ? matTaCoral : wallMat, box(e.fr, Math.min(e.l, s), sOut * 0.18, -0.15, 0.62, H + 0.4, 0.62), fid);
        }
        LMK.put(accentMat, box(e.fr, e.l * 0.5, sOut * 0.95, 3.6, e.l - 1.2, 0.26, 1.8), fid);
      }

      if (rb && rb.L > 10 && rb.W > 8) {
        const fR = frame(rb.cx, rb.cz, rb.a);
        const gM = gable(fR, -rb.L * 0.46, rb.L * 0.46, rb.W * 0.46, H + 0.25, H + Math.min(4.2, rb.W * 0.14), 0.35);
        LMK.put(roofMat, gM.roof, fid);
        LMK.put(wallMat, gM.ends, fid);
        const monY = H + Math.min(4.2, rb.W * 0.14);
        LMK.put(matDarkCharc, box(fR, 0, 0, monY - 0.2, rb.L * 0.72, 1.15, Math.min(4.2, rb.W * 0.22)), fid);
        LMK.put(matAluSilver, box(fR, 0, 0, monY + 0.95, rb.L * 0.76, 0.24, Math.min(4.8, rb.W * 0.26)), fid);
      } else {
        LMK.put(roofMat, polyLimasan(ring, H + 0.15, 2.8, 0.35, 6, 4), fid);
      }

      if (isKapitanLim) {
        const fK = frame(-1348.5, 364.5, -0.10);
        LMK.put(matWhiteClean, box(fK, 0, 0, -0.15, 14.5, 11.2, 21.5), fid);
        LMK.put(spbuRed,       box(fK, 7.1, 0, 3.6, 0.48, 0.95, 21.8), fid);
        LMK.put(spbuRed,       box(fK, 7.1, 0, 10.6, 0.52, 1.8, 16.5), fid);
        LMK.put(tileM,         hip(fK, -7.8, 7.8, -11.2, 11.2, 11.2, 14.8), fid);
        for (const dz of [-7.5, -2.5, 2.5, 7.5]) {
          LMK.put(woodLM,  box(fK, 7.25, dz, 5.4, 0.32, 3.2, 2.2), fid);
          LMK.put(spbuRed, new THREE.SphereGeometry(0.32, 8, 6).translate(...fK.P3(8.2, dz, 3.5)), fid);
        }
        const kSign = makeLabelSign('taKapitanLim', 'RESTORAN KAPITAN LIM', 'HERITAGE PERANAKAN · TANAH ABANG', '#a61c22', '#fff7dc', '#e6c24a', 768, 160);
        putArchSign(kSign, 11.5, 1.55, fK, 7.45, 0, 4.1, Math.PI * 0.5);
      }
    });
  };

  buildMarketHall('w497048674', { wallMat: matTaCream, roofMat: matTaSlate, accentMat: matTaSkyTrim });
  buildMarketHall('w497048675', { wallMat: matTaSand,  roofMat: matTaSlate, accentMat: matTaCoral });
  buildMarketHall('w497048676', { wallMat: matTaCream, roofMat: matAluSilver, accentMat: matTaEmerald });
  buildMarketHall('w497060228', { wallMat: matTaCream, roofMat: matTaSlate, accentMat: matTaCoral, isOpenFrame: true });
  buildMarketHall('w497060229', { wallMat: matTaSand,  roofMat: matTaCoral, accentMat: matTaEmerald, isOpenFrame: true });
  buildMarketHall('w497060231', { wallMat: matTaCream, roofMat: matTaSlate, accentMat: matTaCoral });
  buildMarketHall('w497060232', { wallMat: matTaSand,  roofMat: matTaSlate, accentMat: matTaSkyTrim });

  /* Elevated 2-level Blue/Black Steel Pos Polisi Guard Booths (Blok F2 [-1648, 526] & Blok B SE apron [-1354.6, 496.2], strictly behind curb!) + Pos Damkar */
  {
    const putElevatedPosPolisi = (px, pz, yaw = 0, compact = false) => {
      const fPol = frame(px, pz, yaw);
      const leg = compact ? 1.18 : 1.55;
      const cab = compact ? 3.15 : 3.85;
      const deck = cab + 0.30;
      const roofH = compact ? 2.05 : 2.45;
      for (const dx of [-leg, leg]) for (const dz of [-leg, leg]) {
        LMK.put(stoneLM,      box(fPol, dx, dz, -0.15, 0.48, 0.48, 0.48), -1);
        LMK.put(matDarkCharc, cyl(...fPol.P(dx, dz), 0.20, 3.65, 0.14, 0.14, 8), -1);
      }
      LMK.put(matDarkCharc, box(fPol, 0, 0, 3.65, deck, 0.32, deck), -1);
      LMK.put(spbuBlu,      box(fPol, 0, 0, 3.97, cab, 2.45, cab), -1);
      LMK.put(matWhiteClean,box(fPol, 0, 0, 4.75, cab + 0.08, 0.22, cab + 0.08), -1);
      LMK.put(w1SkyGlass,   box(fPol, 0, 0, 5.05, cab + 0.12, 1.05, cab - 0.72), -1);
      LMK.put(w1SkyGlass,   box(fPol, 0, 0, 5.05, cab - 0.72, 1.05, cab + 0.12), -1);
      LMK.put(matDarkCharc, hip(fPol, -roofH, roofH, -roofH, roofH, 6.42, 7.45), -1);
    };
    putElevatedPosPolisi(-1648.0, 526.0, 0, false);
    /* Crisp paved pedestrian corner apron beneath Blok B SE Pos Polisi (strictly inside curb, 2.2 m clear of w1085237646 asphalt!) */
    const fSePad = frame(-1355.2, 495.6, -0.22);
    LMK.put(stoneLM,      box(fSePad, 0, 0, -0.15, 5.4, 0.42, 5.4), -1);
    LMK.put(matCoolGrey,  box(fSePad, 0, 0,  0.24, 4.8, 0.08, 4.8), -1);
    putElevatedPosPolisi(-1354.6, 496.2, -0.22, true); // Verified step_406_shot_4, 100% on sidewalk behind curb!

    const fDam = frame(-1691.5, 513.5, 0.05);
    LMK.put(matTaSkyTrim, box(fDam, 0, 0, -0.15, 10.2, 7.2, 7.6), -1);
    LMK.put(matTaCoral,   box(fDam, 0, 0, 3.55, 10.5, 0.72, 7.9), -1);
    LMK.put(spbuRed,      box(fDam, 0, 3.85, 0.1, 6.4, 3.2, 0.35), -1);
    LMK.put(tileM,        hip(fDam, -5.6, 5.6, -4.4, 4.4, 7.0, 9.6), -1);
    LMK.put(matTaOchre,   box(fDam, 0, 5.2, -0.15, 11.4, 1.15, 0.32), -1);
    LMK.put(matTaEmerald, box(fDam, 0, 5.2,  0.95, 11.4, 0.28, 0.38), -1);
  }

  /* Blok A North Annex Commercial & Market Halls (w497048663..671) */
  buildMarketHall('w497048663', { wallMat: matTaCream, roofMat: tileM,      accentMat: matTaCoral });
  buildMarketHall('w497048664', { wallMat: matTaSand,  roofMat: matTaSlate, accentMat: matTaEmerald });
  buildMarketHall('w497048665', { wallMat: matTaCream, roofMat: tileM,      accentMat: matTaOchre });
  buildMarketHall('w497048666', { wallMat: matTaCream, roofMat: tileM,      accentMat: matTaCoral, isKapitanLim: true });
  buildMarketHall('w497048667', { wallMat: matTaSand,  roofMat: matTaSlate, accentMat: matTaSkyTrim });
  buildMarketHall('w497048668', { wallMat: matTaCream, roofMat: tileM,      accentMat: matTaCoral });
  buildMarketHall('w497048669', { wallMat: matTaCream, roofMat: matTaSlate, accentMat: matTaEmerald });
  buildMarketHall('w497048670', { wallMat: matTaSand,  roofMat: tileM,      accentMat: matTaOchre });
  buildMarketHall('w497048671', { wallMat: matTaCream, roofMat: matTaSlate, accentMat: matTaCoral });

  /* Ramayana / Kebon Kacang Commercial (w155111939, 22 m — true L-shaped footprint fifth facade, twin glass skylight monitors & 3D RAMAYANA!) */
  addDet('w155111939', ({ r, fid, ring, cx, cz }) => {
    const H = r.h;
    LMK.put(matAndesite,  ext([offR(ring, 0.06)], -0.15, 0.95), fid);
    LMK.put(w1SkyGlass,   ext([safeInset(ring, 0.55)], 0.85, 4.4), fid);
    LMK.put(matTaCream,   ext([safeInset(ring, 0.82)], 4.4, H - 0.6), fid);
    LMK.put(matTaRoofDeck,ext([safeInset(ring, 0.35)], H - 0.6, H), fid);
    LMK.put(spbuRed,      hollowParapet(ring, H - 2.8, H - 0.5, 0.24, 0.56), fid);
    LMK.put(matWhiteClean,hollowParapet(ring, H - 0.5, H + 1.35, 0.20, 0.62), fid);
    for (const y of [4.4, 9.2, 14.0]) {
      LMK.put(w1SkyGlass,    ext([safeInset(ring, 0.32)], y + 0.65, y + 3.15), fid);
      LMK.put(matWhiteClean, hollowParapet(ring, y, y + 0.58, 0.16, 0.46), fid);
    }
    const es = longestEdges(ring, 14);
    for (const e of es.slice(0, 6)) {
      const sOut = outSign(e, cx, cz);
      const step = Math.max(6.2, e.l / Math.max(3, Math.round(e.l / 7.0)));
      for (let s = 0; s <= e.l + 0.1; s += step) {
        /* Stop pilasters cleanly beneath the unbroken red RAMAYANA crown frieze (H - 2.8) so zero columns clip 3D letters! */
        LMK.put(matWhiteClean, box(e.fr, Math.min(e.l, s), sOut * 0.22, -0.15, 0.65, H - 2.65, 0.65), fid);
      }
      LMK.put(spbuRed, box(e.fr, e.l * 0.5, sOut * 1.15, 4.15, e.l - 1.4, 0.32, 2.2), fid);
    }
    /* Articulated L-shaped fifth facade strictly inside footprint (North wide block + South Wahid Hasyim wing, ZERO overhang!) */
    const fRamN = frame(-1130.0, 284.0, 0);
    LMK.put(matTaSlate,   box(fRamN, -4.0, 0, H, 32.0, 1.4, 18.0), fid);
    const rGn = gable(fRamN, -20.0, 12.0, 9.2, H + 1.4, H + 4.4, 0.35);
    LMK.put(w1SkyGlass,   rGn.roof, fid);
    LMK.put(matWhiteClean,rGn.ends, fid);
    for (let ru = -18; ru <= 10; ru += 4.0) {
      LMK.put(matAluSilver, tubeBetween(V3(fRamN.P3(ru, -9.2, H + 1.42)), V3(fRamN.P3(ru, 0, H + 4.45)), 0.11, 4), fid);
      LMK.put(matAluSilver, tubeBetween(V3(fRamN.P3(ru,  9.2, H + 1.42)), V3(fRamN.P3(ru, 0, H + 4.45)), 0.11, 4), fid);
    }
    /* Screened mechanical chiller & lift overrun penthouse on NE corner of North wing */
    LMK.put(matWhiteClean, box(fRamN, 20.5, -10.5, H, 10.5, 4.2, 9.5), fid);
    putRoofHvacRow(frame(-1110.0, 294.0, Math.PI * 0.5), -9, 9, 0, H, fid);

    /* South Wing clerestory monitor skylight + Wahid Hasyim entrance porte-cochere & 3D RAMAYANA letters! */
    const fRamS = frame(-1132.0, 338.0, Math.PI * 0.5);
    LMK.put(matCoolGrey,  box(fRamS, 0, 0, H, 36.0, 1.3, 14.5), fid);
    const rGs = gable(fRamS, -18.0, 18.0, 7.4, H + 1.3, H + 3.8, 0.35);
    LMK.put(matTaSlate,   rGs.roof, fid);
    LMK.put(matWhiteClean,rGs.ends, fid);
    LMK.put(w1SkyGlass,   box(fRamS, 0, 0, H + 3.5, 28.0, 0.85, 2.8), fid);
    LMK.put(matAluSilver, box(fRamS, 0, 0, H + 4.3, 29.0, 0.18, 3.2), fid);
    /* Projecting entrance porte-cochere + REAL 3D extruded WHITE `RAMAYANA` channel lettering on South Jl. KH Wahid Hasyim crown! */
    const fRamEnt = frame(-1132.0, 367.2, 0);
    LMK.put(spbuRed,       box(fRamEnt, 0, 2.4, 4.5, 18.5, 0.85, 4.8), fid);
    LMK.put(matWhiteClean, box(fRamEnt, 0, 2.4, 5.25, 18.8, 0.24, 5.0), fid);
    for (const du of [-7.5, -2.5, 2.5, 7.5]) LMK.put(matWhiteClean, cyl(...fRamEnt.P(du, 4.1), -0.15, 4.7, 0.30, 0.30, 8), fid);
    put3DText(LMK, matWhiteClean, 'RAMAYANA', -1132.0, H - 1.95, 368.15, 0, 1, 1.85, 0.36, fid, 0.16, 0.10);
    const rSign = makeLabelSign('taRamayana25', 'RAMAYANA TANAH ABANG', 'PUSAT BELANJA KEBON KACANG', '#b51d24', '#ffffff', '#f0c640');
    const eSideRam = es.find(e => (e.a[1] + e.b[1]) * 0.5 < 355) || es[0];
    if (eSideRam) placeSignOnEdge(eSideRam, cx, cz, H - 1.5, 20.0, 2.4, rSign, 0.95);
  });
  buildMarketHall('w497093155', { wallMat: matTaCream, roofMat: tileM, accentMat: spbuRed });

  /* Masjid Al-Munawwarah Kebon Kacang (w491571554, 13 m) */
  addDet('w491571554', ({ fid, ring, cx, cz }) => {
    const H = 8.6;
    LMK.put(stoneLM,       ext([offR(ring, 0.12)], -0.15, 0.8), fid);
    LMK.put(matWhiteClean, ext([ring], 0.8, H), fid);
    LMK.put(matTaEmerald,  hollowParapet(ring, H - 0.7, H + 0.3, 0.18, 0.45), fid);
    LMK.put(tileM,         polyLimasan(ring, H, 3.2, 0.45, 5, 4), fid);
    LMK.put(matWhiteClean, cyl(cx, cz, H + 2.4, 1.8, 4.4, 4.5, 10), fid);
    LMK.put(matTaEmerald,  buildOnionDome(cx, cz, H + 4.1, 4.3, 4.5, 16), fid);
    LMK.put(goldM,         cyl(cx, cz, H + 8.5, 1.5, 0.15, 0.06, 6), fid);
    LMK.put(matWhiteClean, cyl(cx - 14.5, cz + 6.5, -0.15, 15.5, 1.35, 1.25, 8), fid);
    LMK.put(matTaEmerald,  buildOnionDome(cx - 14.5, cz + 6.5, 15.2, 1.35, 2.0, 12), fid);
  });

  /* Menara Tekno (w506860507, 34 m — articulated louvered penthouse, vertical fins & entrance canopy!) */
  addDet('w506860507', ({ r, fid, ring, cx, cz }) => {
    const H = r.h;
    LMK.put(matBlackMarble, ext([offR(ring, 0.08)], -0.15, 1.1), fid);
    LMK.put(w1SkyGlass,     ext([safeInset(ring, 0.55)], 1.0, 4.8), fid);
    LMK.put(matHarkitTeal,  ext([safeInset(ring, 0.48)], 4.8, H - 0.8), fid);
    for (let y = 4.8; y < H - 1; y += 3.8) LMK.put(matPeninPeach, hollowParapet(ring, y, y + 0.92, 0.14, 0.56), fid);
    LMK.put(matTaRoofDeck,  ext([safeInset(ring, 0.35)], H - 0.8, H), fid);
    LMK.put(matPeninPeach,  hollowParapet(ring, H - 0.8, H + 2.4, 0.16, 0.62), fid);
    const es = longestEdges(ring, 14);
    for (const e of es.slice(0, 4)) {
      const sOut = outSign(e, cx, cz);
      for (let s = 3.0; s < e.l - 2.0; s += 5.5) LMK.put(matAluSilver, box(e.fr, s, sOut * 0.18, 4.8, 0.24, H - 4.4, 0.44), fid);
    }
    if (es[0]) {
      const e0 = es[0], sOut = outSign(e0, cx, cz);
      LMK.put(matDarkCharc, box(e0.fr, e0.l * 0.5, sOut * 2.4, 4.65, 11.5, 0.42, 4.6), fid);
      for (const du of [-4.6, 4.6]) LMK.put(matAluSilver, cyl(...e0.fr.P(e0.l * 0.5 + du, sOut * 4.2), -0.15, 4.8, 0.24, 0.24, 8), fid);
      const tSign = makeLabelSign('taTeknoSign', 'MENARA TEKNO', 'TANAH ABANG · FACHRUDIN', '#1a3846', '#ffffff', '#dfb99c', 768, 160);
      placeSignOnEdge(e0, cx, cz, H + 1.0, 14.5, 1.9, tSign, 0.85);
    }
    /* Articulated louvered mechanical crown + glazed skylight atrium + screened HVAC + corner antenna mast (replaces plain grey block!) */
    const fT = frame(cx, cz, dominantWallAngle(ring));
    LMK.put(matTaSlate,    box(fT, 0, -1.5, H, 16.5, 3.6, 11.5), fid);
    LMK.put(w1SkyGlass,    box(fT, 0, -1.5, H + 1.1, 17.0, 1.6, 8.2), fid);
    LMK.put(matAluSilver,  box(fT, 0, -1.5, H + 3.55, 17.8, 0.34, 12.6), fid);
    for (let du = -7.5; du <= 7.5; du += 2.5) LMK.put(matPeninPeach, box(fT, du, -1.5, H + 3.9, 0.24, 0.22, 12.0), fid);
    LMK.put(matAluSilver,  cyl(...fT.P(7.5, -6.2), H + 3.6, 8.5, 0.14, 0.06, 6), fid);
    putRoofHvacRow(fT, -8, 8, 9.0, H, fid);
  });
  const fachrudin = {
    glass:w1SkyGlass, ivory:matTaCream, white:matWhiteClean, dark:matDarkCharc,
    stone:stoneLM, bronze:matTaSand, teal:matTaTurq, blue:matTaSkyTrim, gold:goldM,
    terracotta:matTaBataRed, metal:matAluSilver, paving:matAndesite, leaf:matLeafD,
    roof:matTaRoofDeck, red:spbuRed, solar:matTaBlokCNvy,
  };
  addDet('w491571682', b => buildPlazaSimas(ctx,b,fachrudin));
  addDet('w497105903', b => buildBoulevard(ctx,b,fachrudin));

  /* ============================================================================
     9. LIVING TANAH ABANG STREETSCAPE, ENVIRONMENTAL PROPS, TRANSIT & FOLIAGE
        1:1 Verified against media_1796678874632_fe50a550.jpg, step_406_shot_1/2,
        step_372_shot_1..4, and final_step_423!
     ============================================================================ */
  {
    /* (A) Dual Green Bicycle Lanes along BOTH East & West frontage sidewalks of Jl. KH Mas Mansyur (y = 0.43 m cleanly above asphalt!) */
    const putBikeLane = pts => {
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const fb = frame((a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, Math.atan2(b[1] - a[1], b[0] - a[0]));
        LMK.put(matTaBikeGrn, box(fb, 0, 0, 0.42, len, 0.04, 1.75), -1);
        LMK.put(matTaMarkWht, box(fb, 0, -0.90, 0.43, len, 0.04, 0.14), -1);
        LMK.put(matTaMarkWht, box(fb, 0,  0.90, 0.43, len, 0.04, 0.14), -1);
      }
    };
    putBikeLane([[-1364.5, 548.0], [-1366.2, 583.5], [-1369.2, 620.0]]); // West curb (Masjid Al-Ma'mur side)
    putBikeLane([[-1318.2, 540.0], [-1325.8, 586.0], [-1331.4, 622.0]]); // East curb (Karpet / Sabeni side, verified step_372_shot_1!)

    /* (A2) Blok C East Corner Plaza ([-1377.5, 546.5]) & PGMTA SW Median Planter Island (step_406_shot_2 foreground!) */
    {
      const fCz = frame(-1377.5, 546.5, -0.18);
      LMK.put(stoneLM,     box(fCz, 0, 0, 0.12, 9.6, 0.45, 7.2), -1);
      LMK.put(matCemLawn,  box(fCz, 0, 0, 0.52, 8.6, 0.14, 6.2), -1);
      LMK.put(matTaEmerald,box(fCz, 0, -3.55, 0.48, 9.2, 0.26, 0.18), -1);
      const fSh = frame(-1383.5, 553.0, -0.18);
      LMK.put(matTaSkyTrim, box(fSh, 0, 0, 2.75, 5.4, 0.22, 2.2), -1);
      LMK.put(matDarkCharc, cyl(...fSh.P(-2.2, -0.7), -0.15, 2.95, 0.09, 0.09, 6), -1);
      LMK.put(matDarkCharc, cyl(...fSh.P( 2.2, -0.7), -0.15, 2.95, 0.09, 0.09, 6), -1);
      LMK.put(woodLM,       box(fSh, 0, -0.35, 0.42, 4.2, 0.14, 0.55), -1);

      /* PGMTA SW raised concrete shrub planter bed (exact step_406_shot_2 foreground!) */
      const fPgPl = frame(-1303.5, 486.0, 0.12);
      LMK.put(stoneLM,    box(fPgPl, 0, 0, 0.14, 3.2, 0.62, 16.5), -1);
      LMK.put(matLeafD,   box(fPgPl, 0, 0, 0.72, 2.5, 0.48, 15.6), -1);
      LMK.put(matLeafL,   box(fPgPl, 0, 0, 1.05, 1.8, 0.28, 14.2), -1);
    }

    /* (B) DKI Green Tubular Iron Pedestrian Barriers */
    const putPedFence = (ax, az, bx, bz) => {
      const len = Math.hypot(bx - ax, bz - az);
      const ff = frame((ax + bx) * 0.5, (az + bz) * 0.5, Math.atan2(bz - az, bx - ax));
      LMK.put(matTaEmerald, box(ff, 0, 0, 0.92, len, 0.09, 0.09), -1);
      LMK.put(matTaEmerald, box(ff, 0, 0, 0.52, len, 0.07, 0.07), -1);
      const nP = Math.max(2, Math.floor(len / 2.2));
      for (let i = 0; i <= nP; i++) {
        const [px, pz] = ff.P(-len * 0.5 + (i / nP) * len, 0);
        LMK.put(matTaEmerald, cyl(px, pz, -0.15, 1.15, 0.055, 0.055, 6), -1);
      }
    };
    putPedFence(-1406, 497.2, -1360, 492.0);
    putPedFence(-1350.6, 486.0, -1345.6, 452.0);
    putPedFence(-1358.5, 431.0, -1361.5, 396.0);
    putPedFence(-1385, 526.0, -1368, 528.5);
    putPedFence(-1544.5, 494.0, -1544.5, 445.0);

    /* (C) Dense, Authentic Tanah Abang Market Umbrella Clusters + Pushcarts ('gerobak dorong') + Textile Bale Pallets! */
    const umbMats = [spbuRed, spbuBlu, matTaOrange, matTaEmerald, matTaPurp, spbuYel, matTaCoral];
    const UMBRELLAS = [
      /* Bustling Blok B South apron (exact media_1796678874632_fe50a550.jpg foreground!) */
      [-1474, 503.2], [-1468, 502.6], [-1462, 502.1], [-1456, 501.6],
      [-1404, 498.2], [-1398, 497.5], [-1392, 496.8], [-1384, 495.8], [-1376, 494.8], [-1368, 494.0],
      /* Blok B East & PGMTA West vendor clusters (strictly inboard behind green pedestrian fence!) */
      [-1353.5, 481.0], [-1353.2, 473.5], [-1352.2, 464.5], [-1304.5, 468.0], [-1304.5, 475.5],
      /* Blok C & Sabeni sidewalk aprons */
      [-1446, 536.0], [-1432, 566.5], [-1424, 565.5], [-1390, 562.5], [-1384.5, 538.5], [-1383.0, 544.5],
      /* Blok F & Blok A north aprons */
      [-1544, 482.0], [-1544, 468.0], [-1544, 405.0], [-1544, 382.0],
      [-1554, 525.5], [-1564, 525.5], [-1586, 525.5],
      [-1474, 389.0], [-1438, 385.5], [-1402, 382.5],
    ];
    UMBRELLAS.forEach(([ux, uz], idx) => {
      const m = umbMats[idx % umbMats.length];
      LMK.put(matDarkCharc, cyl(ux, uz, 0.15, 2.45, 0.045, 0.045, 6), -1);
      LMK.put(m, cyl(ux, uz, 2.32, 0.58, 1.52, 0.08, 8), -1);
      if (idx % 2 === 0) {
        const fBale = frame(ux + 0.95, uz + (idx % 4 ? 0.55 : -0.55), h01(ux, uz) * 1.6);
        LMK.put(woodLM,        box(fBale, 0, 0, 0.16, 1.35, 0.14, 0.95), -1);
        LMK.put(matWhiteClean, box(fBale, -0.25, 0, 0.30, 0.62, 0.58, 0.78), -1);
        LMK.put(matTaSkyTrim,  box(fBale,  0.32, 0, 0.30, 0.56, 0.54, 0.76), -1);
        LMK.put(matTaSand,     box(fBale,  0.02, 0, 0.84, 0.92, 0.44, 0.68), -1);
      } else {
        /* Authentic green wooden pushcart ('gerobak dorong' — step_406_shot_1!) */
        const fCart = frame(ux - 1.1, uz + 0.65, h01(uz, ux) * 1.4);
        LMK.put(matTaEmerald, box(fCart, 0, 0, 0.55, 1.65, 0.95, 0.82), -1);
        LMK.put(w1SkyGlass,   box(fCart, 0, 0, 1.10, 1.45, 0.52, 0.76), -1);
        LMK.put(matTaEmerald, box(fCart, 0, 0, 1.62, 1.78, 0.14, 0.92), -1);
        LMK.put(matDarkCharc, cyl(...fCart.P(0, -0.45), 0.16, 0.12, 0.38, 0.38, 8), -1);
        LMK.put(matDarkCharc, cyl(...fCart.P(0,  0.45), 0.16, 0.12, 0.38, 0.38, 8), -1);
      }
    });

    /* (D) Iconic Parked Jakarta Transport Life (strictly inside lay-bys & drop-off bays, 0% carriageway blocking!) */
    const putBajaj = (x, z, yaw) => {
      const f = frame(x, z, yaw);
      LMK.put(matTaBajajBlu, box(f, 0, 0, 0.38, 2.25, 0.78, 1.28), -1);
      LMK.put(matDarkCharc,  box(f, -0.15, 0, 1.16, 1.65, 0.68, 1.24), -1);
      LMK.put(w1SkyGlass,    box(f, 0.78, 0, 1.16, 0.18, 0.52, 1.05), -1);
      LMK.put(matDarkCharc,  cyl(...f.P(0.92, 0), 0.16, 0.38, 0.24, 0.24, 8), -1);
      LMK.put(matDarkCharc,  cyl(...f.P(-0.78, -0.56), 0.16, 0.38, 0.24, 0.24, 8), -1);
      LMK.put(matDarkCharc,  cyl(...f.P(-0.78,  0.56), 0.16, 0.38, 0.24, 0.24, 8), -1);
    };
    const putMikrolet = (x, z, yaw) => {
      const f = frame(x, z, yaw);
      LMK.put(matTaMikroBlu, box(f, 0, 0, 0.42, 4.1, 1.45, 1.62), -1);
      LMK.put(matWhiteClean, box(f, 0, 0, 1.18, 4.14, 0.22, 1.66), -1);
      LMK.put(w1SkyGlass,    box(f, 0.1, 0, 1.28, 3.6, 0.48, 1.66), -1);
      for (const dx of [-1.25, 1.25]) for (const dz of [-0.76, 0.76]) {
        LMK.put(matDarkCharc, cyl(...f.P(dx, dz), 0.14, 0.46, 0.30, 0.30, 8), -1);
      }
    };
    const putBluebird = (x, z, yaw) => {
      const f = frame(x, z, yaw);
      LMK.put(matTaBajajBlu, box(f, 0, 0, 0.38, 4.4, 0.68, 1.72), -1);
      LMK.put(matTaBajajBlu, box(f, -0.15, 0, 1.04, 2.35, 0.52, 1.56), -1);
      LMK.put(w1SkyGlass,    box(f, -0.15, 0, 1.06, 2.22, 0.44, 1.60), -1);
      LMK.put(matWhiteClean, box(f, -0.10, 0, 1.56, 0.42, 0.18, 0.68), -1);
    };
    putBajaj(-1418, 567.5, -0.15); putBajaj(-1413, 568.5, -0.15);
    putBajaj(-1372.5, 558.5, 1.35); putBajaj(-1373.5, 562.5, 1.35);
    putBajaj(-1552, 527.0, 0.05);  putBajaj(-1558, 527.2, 0.05);
    putBajaj(-1355.5, 403.0, Math.PI * 0.5);
    putMikrolet(-1574, 527.8, 0.04); putMikrolet(-1583, 528.2, 0.04);
    putMikrolet(-1348.5, 444.5, Math.PI * 0.5 - 0.1);
    putMikrolet(-1368.0, 498.5, -0.12);
    putBluebird(-1354.5, 420.0, Math.PI * 0.5 - 0.1);
    putBluebird(-1353.8, 429.0, Math.PI * 0.5 - 0.1);
    putBluebird(-1295.0, 456.0, Math.PI * 0.5);

    /* (E) Bina Marga / DKI Green Overhead Steel Box-Truss RPPJ Wayfinding Gantries:
           - Dedicated makeRppjSign with white rounded reflective border + measureText() auto-fit (ZERO clipped text!)
           - Real 3D lattice steel box-truss strictly inside v ∈ [-0.30, +0.30] + separate solid anodized aluminum signboard
             cabinets mounted cleanly on standoff brackets at v = ±0.46 m (ZERO beam piercing through plaque!)
           - Exact perpendicular yaw & median/curb coordinates verified to ±0.05 m against OSM carriageways! */
    const makeRppjSign = (key, line1, line2, wPx = 1024, hPx = 304) =>
      mkArchSign(wPx, hPx, key, (c, w, h) => {
        c.fillStyle = '#0c6a3c';
        c.fillRect(0, 0, w, h);
        /* Crisp rounded reflective white outer border */
        const pad = 16, rad = 22;
        c.strokeStyle = '#ffffff';
        c.lineWidth = 9;
        c.beginPath();
        c.moveTo(pad + rad, pad);
        c.lineTo(w - pad - rad, pad);
        c.quadraticCurveTo(w - pad, pad, w - pad, pad + rad);
        c.lineTo(w - pad, h - pad - rad);
        c.quadraticCurveTo(w - pad, h - pad, w - pad - rad, h - pad);
        c.lineTo(pad + rad, h - pad);
        c.quadraticCurveTo(pad, h - pad, pad, h - pad - rad);
        c.lineTo(pad, pad + rad);
        c.quadraticCurveTo(pad, pad, pad + rad, pad);
        c.closePath();
        c.stroke();
        /* Subtle horizontal destination divider */
        c.strokeStyle = 'rgba(255,255,255,0.48)';
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(pad + 28, h * 0.54);
        c.lineTo(w - pad - 28, h * 0.54);
        c.stroke();
        /* Auto-fit typography with guaranteed side breathing room */
        const drawFitted = (txt, yPos, maxPx, minPx = 22) => {
          let sz = maxPx;
          while (sz > minPx) {
            c.font = `bold ${sz}px sans-serif`;
            if (c.measureText(txt).width <= w - 96) break;
            sz -= 2;
          }
          c.fillStyle = '#ffffff';
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(txt, w * 0.5, yPos);
        };
        drawFitted(line1, h * 0.31, 58, 26);
        drawFitted(line2, h * 0.74, 46, 22);
      }, 'vec3(0.95, 1.0, 0.96)', 1.15);

    const putRppjGantry = (cx, cz, yaw, span, key, line1, line2) => {
      const fg = frame(cx, cz, yaw);
      const half = span * 0.5;
      const signW = Math.min(11.4, Math.max(7.2, span - 4.4));
      const signH = 2.35;
      const yTrLo = 6.55, yTrHi = 7.65, ySignMid = 7.12;
      for (const sd of [-1, 1]) {
        /* Tapered concrete pedestal + bolted galvanized steel vertical lattice columns */
        LMK.put(matCoolGrey,  box(fg, sd * half, 0, -0.15, 0.92, 0.85, 0.92), -1);
        LMK.put(matDarkCharc, box(fg, sd * half, 0,  0.68, 0.72, 0.10, 0.72), -1);
        LMK.put(matAluSilver, cyl(...fg.P(sd * half, -0.22), 0.74, 7.25, 0.16, 0.19, 10), -1);
        LMK.put(matAluSilver, cyl(...fg.P(sd * half,  0.22), 0.74, 7.25, 0.16, 0.19, 10), -1);
        for (let yy = 1.6; yy <= 7.4; yy += 1.45) {
          LMK.put(matAluSilver, box(fg, sd * half, 0, yy, 0.14, 0.12, 0.48), -1);
        }
      }
      /* 3D overhead galvanized steel box-truss strictly inside v ∈ [-0.30, +0.30] */
      for (const dv of [-0.22, 0.22]) {
        LMK.put(matAluSilver, box(fg, 0, dv, yTrLo, span + 0.5, 0.18, 0.16), -1);
        LMK.put(matAluSilver, box(fg, 0, dv, yTrHi, span + 0.5, 0.18, 0.16), -1);
      }
      const nBay = Math.max(6, Math.round(span / 2.2));
      const stepU = span / nBay;
      for (let i = 0; i <= nBay; i++) {
        const u = -half + i * stepU;
        for (const dv of [-0.22, 0.22]) LMK.put(matAluSilver, box(fg, u, dv, yTrLo, 0.11, yTrHi - yTrLo + 0.18, 0.11), -1);
        LMK.put(matAluSilver, box(fg, u, 0, yTrLo + 0.04, 0.10, 0.10, 0.48), -1);
        LMK.put(matAluSilver, box(fg, u, 0, yTrHi + 0.04, 0.10, 0.10, 0.48), -1);
        if (i < nBay) {
          const uNext = u + stepU;
          LMK.put(matAluSilver, tubeBetween(V3(fg.P3(u, 0.22, yTrLo + 0.08)), V3(fg.P3(uNext, 0.22, yTrHi + 0.04)), 0.045, 4), -1);
          LMK.put(matAluSilver, tubeBetween(V3(fg.P3(u, -0.22, yTrHi + 0.04)), V3(fg.P3(uNext, -0.22, yTrLo + 0.08)), 0.045, 4), -1);
        }
      }
      /* Twin solid anodized aluminum signboard cabinets mounted cleanly proud of truss via standoff brackets (v = ±0.46 m -> ZERO piercing!) */
      const rSign = makeRppjSign(key, line1, line2, 1024, 304);
      for (const sdV of [-1, 1]) {
        /* Standoff bracket arms linking truss to signboard chassis */
        for (const duB of [-signW * 0.34, 0, signW * 0.34]) {
          LMK.put(matDarkCharc, box(fg, duB, sdV * 0.34, yTrLo + 0.10, 0.14, 0.14, 0.26), -1);
          LMK.put(matDarkCharc, box(fg, duB, sdV * 0.34, yTrHi - 0.06, 0.14, 0.14, 0.26), -1);
          /* Top floodlight arm illuminating RPPJ face */
          LMK.put(matAluSilver, box(fg, duB, sdV * 0.72, ySignMid + signH * 0.5 + 0.08, 0.08, 0.08, 0.52), -1);
          LMK.put(lampLM,       box(fg, duB, sdV * 0.94, ySignMid + signH * 0.5 + 0.02, 0.34, 0.10, 0.16), -1);
        }
        /* Solid silver aluminum cabinet backing + thin trim bezel */
        LMK.put(matAluSilver, box(fg, 0, sdV * 0.47, ySignMid - signH * 0.5 - 0.06, signW + 0.22, signH + 0.12, 0.16), -1);
        putArchSign(rSign, signW, signH, fg, 0, sdV * 0.57, ySignMid, sdV > 0 ? 0 : Math.PI);
      }
    };
    /* Exact OSM cross-section verified: West pole [-1359.4, 629.9] (5.8m grassy median center) <-> East pole [-1340.8, 633.4] (2.4m concrete median center), 90.0° perpendicular! */
    putRppjGantry(-1350.10, 631.65, 0.1860, 18.93, 'taRppjMansyur', '↑ CIDENG / HARMONI  |  ← PASAR TANAH ABANG', '→ THAMRIN / KEBON KACANG');
    /* Exact OSM cross-section verified at x=-1531.5 (10+ m clear of ALL buildings on both sides!): North pole [-1533.2, 531.4] <-> South pole [-1529.8, 553.0]! */
    putRppjGantry(-1531.5, 542.2, 1.414, 21.8, 'taRppjKebonJati', '← STASIUN TANAH ABANG  |  ↑ BLOK A / BLOK B', '→ KS TUBUN / SLIPI');

    /* (F) Tall Betawi Palm-Frond Decorative Streetlamp (Jl. Kebon Jati) + Camouflaged Palm-Tree BTS Telecom Monopole (final_step_423!) */
    const lpX = -1538.5, lpZ = 528.5;
    LMK.put(matTaEmerald, cyl(lpX, lpZ, -0.15, 9.2, 0.20, 0.26, 8), -1);
    LMK.put(goldM,        cyl(lpX, lpZ, 8.8, 0.65, 0.42, 0.22, 8), -1);
    for (let k = 0; k < 4; k++) {
      const ang = (k / 4) * Math.PI * 2 + Math.PI * 0.25;
      const tip = V3([lpX + Math.cos(ang) * 2.1, 9.4, lpZ + Math.sin(ang) * 2.1]);
      LMK.put(goldM,  tubeBetween(V3([lpX, 8.7, lpZ]), tip, 0.08, 5), -1);
      LMK.put(lampLM, new THREE.SphereGeometry(0.26, 8, 6).translate(tip.x, tip.y - 0.15, tip.z), -1);
    }
    /* Camouflaged Palm-Frond BTS Telecom Tower behind Masjid Jami' Al-Ma'mur (exact final_step_423!) */
    const btsX = -1373.0, btsZ = 572.0;
    LMK.put(woodLM, cyl(btsX, btsZ, -0.15, 22.5, 0.34, 0.48, 8), -1);
    for (let k = 0; k < 6; k++) {
      const ang = (k / 6) * Math.PI * 2;
      LMK.put(matWhiteClean, box(frame(btsX + Math.cos(ang) * 0.72, btsZ + Math.sin(ang) * 0.72, ang), 0, 0, 18.8, 0.26, 2.2, 0.32), -1);
      LMK.put(matLeafD, tubeBetween(V3([btsX, 21.8, btsZ]), V3([btsX + Math.cos(ang) * 3.2, 20.6, btsZ + Math.sin(ang) * 3.2]), 0.14, 4), -1);
    }

    /* (G) Curated Tropical Street Trees & Ornamental Palms (strictly road-clear & building-clear!) */
    ctx.state.EXTRA_TREES = ctx.state.EXTRA_TREES || [];
    const TA_TREES = [
      [-1375.5, 576.5, 'ketapang_tier', 0.96, 0.2, 3],
      [-1392.0, 623.0, 'ketapang_tier', 0.96, 0.8, 3],
      [-1404.0, 620.5, 'tabebuya_yel',  0.94, 1.4, 3],
      [-1438.0, 611.0, 'palem',         1.05, 0.5, 3],
      [-1378.0, 545.5, 'tabebuya_yel',  0.95, 0.6, 3],
      [-1375.0, 548.5, 'ketapang_tier', 0.92, 1.2, 3],
      [-1321.0, 372.5, 'tabebuya_yel',  0.92, 0.4, 3],
      [-1315.8, 377.5, 'ketapang_tier', 0.90, 1.1, 3],
      [-1321.5, 379.5, 'palem',         0.94, 0.9, 3],
      [-1329.5, 370.5, 'tabebuya_yel',  0.92, 0.7, 3],
      [-1326.0, 383.5, 'ketapang_tier', 0.90, 0.2, 3],
      [-1295.0, 416.0, 'palem',         1.00, 0.3, 3],
      [-1295.0, 427.0, 'palem',         1.02, 0.9, 3],
      [-1295.0, 488.0, 'ketapang_tier', 0.95, 0.5, 3],
      [-1260.0, 501.0, 'tabebuya_yel',  0.92, 1.2, 3],
      [-1236.0, 500.5, 'ketapang_tier', 0.95, 0.7, 3],
      [-1314.0, 558.0, 'ketapang_tier', 0.98, 0.4, 3],
      [-1320.0, 582.0, 'tabebuya_yel',  0.94, 1.5, 3],
      [-1325.0, 606.0, 'ketapang_tier', 0.96, 0.6, 3],
      [-1356.5, 388.0, 'palem',         0.96, 0.4, 3],
      [-1462.0, 552.0, 'ketapang_tier', 0.94, 0.8, 3],
      [-1541.5, 514.0, 'tabebuya_yel',  0.92, 0.2, 3],
      [-1542.0, 366.0, 'ketapang_tier', 0.96, 1.1, 3],
      [-1604.0, 526.0, 'ketapang_tier', 0.95, 0.7, 3],
      [-1658.0, 525.0, 'tabebuya_yel',  0.92, 0.4, 3],
      [-1306.0, 344.0, 'ketapang_tier', 0.98, 0.5, 3],
      [-1300.0, 318.0, 'tabebuya_yel',  0.94, 1.2, 3],
      [-1170.0, 302.0, 'ketapang_tier', 1.00, 0.9, 3],
      [-1170.0, 336.0, 'palem',         1.02, 0.3, 3],
    ];
    for (const t of TA_TREES) ctx.state.EXTRA_TREES.push(t);

    /* Broad sterile zone across entire Tanah Abang Core superblock: eliminates ALL stray procedural pole billboards & rogue tents! */
    ctx.CUSTOM_STERILE_RECTS = (ctx.CUSTOM_STERILE_RECTS || []).concat([
      [-1460, -1260, 365, 565], // Pasar Tanah Abang Core (Blok A/B/C, JMTA, PGMTA, Simpang Fachrudin)
      [-1444, -1370, 570, 624], // Masjid Jami' Al-Ma'mur Tanah Abang courtyard & entrance gate
      [-1365, -1305, 275, 642], // Underpass Tanah Abang trenches, U-turn deck & South RPPJ median approach
    ]);
    ctx.CUSTOM_NO_TREE_RECTS = (ctx.CUSTOM_NO_TREE_RECTS || []).concat([
      [-1350, -1308, 282, 355],
      [-1336, -1312, 396, 499],
      [-1354, -1326, 536, 610],
      [-1447, -1408, 494, 534],
    ]);

    void OCC; void matBpGrn; void matBrassPBR; void matTerra; void w1Champ; void pushOccRect;
  }
}
