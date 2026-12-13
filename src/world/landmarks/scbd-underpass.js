import * as THREE from 'three';
import { createJakartaUrbanProps } from './jakarta-urban-props.js';

/**
 * SCBD Underpass (Jl. Underpass SCBD / Jl. Tulodong Atas 2) & Intersection Surface Markings Module:
 * Photo-verified against real SCBD streetscapes (06_sequis_kpf_real.jpg, 11_underpass_scbd_lot9.png,
 * 02_scbd_view_wiki.jpg, 03_ritz_pacific_place_2024.jpg) and Google Maps satellite imagery:
 *  1. Smooth off-white concrete U-trough retaining walls + beveled coping on West (Discovery/Equity)
 *     and East (Capital Residence/Electronic City) dive ramps.
 *  2. Continuous double-rail stainless steel tubular guardrails atop both retaining walls.
 *  3. Black-and-white painted kanstin curbs + sloped lane divider / edge markings inside ramps.
 *  4. West & East Box Tunnel Portals (24m dark interior throat + recessed linear ceiling LED strips),
 *     red-bordered white "KECEPATAN MAX 30KM" lintel signs, green "JL. WIDYA CHANDRA / JL. SENOPATI"
 *     wayfinding signs, and the signature Charcoal SCBD Civic Videotron Portal Header ([Batik] SCBD).
 *  5. 4 crisp Yellow Box Junction diagonal criss-cross grids (Pacific Place SW, Pacific Place SE,
 *     SCBD Northway Equity/Habitat, East SCBD / Widya Chandra), chevron gore hatching islands,
 *     stop-lines, lane directional arrows, and thermoplastic zebra crosswalks.
 */
export function initScbdUnderpass(ctx, H) {
  const { frame } = ctx.LK;
  const { LMK, SCBD_UP_DATA, addFeat, archSolidPBR, box, cyl, patch, rep, renderer, scene } = ctx;
  const { matScbdDark, matScbdWhite, matScbdSilver } = H;

  const fidUp = addFeat('m', {
    id: 'scbd_underpass_corridor',
    n: 'Underpass SCBD & Koridor Jl. Tulodong Atas 2',
    t: 'infrastructure',
    h: 9,
    note: 'Underpass SCBD (Discovery SCBD / Equity Tower menuju Capital Residence / Electronic City) lengkap dinding beton U-trough, pagar pipa baja tahan karat ganda, portal videotron SCBD, lampu plafon LED, & 4 Yellow Box Junction.',
  }, [-1960, 4664.5], 12);

  /* ---------- Materials calibrated to real SCBD Underpass photography ---------- */
  const matUpWall   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd9dce0, roughness: 0.56, metalness: 0.04 }), 'scbdUpW',   { scale: 0.36, wetK: 0.24 });
  const matUpCoping = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe6e8eb, roughness: 0.48, metalness: 0.06 }), 'scbdUpCap', { scale: 0.34, wetK: 0.20 });
  const matSteelTub = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xcad0d6, roughness: 0.22, metalness: 0.86 }), 'scbdUpStl', { scale: 0.42, wetK: 0.14 });
  const matKerbBlk  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 0.72, metalness: 0.04 }), 'scbdKbB',   { scale: 0.40, wetK: 0.22 });
  const matKerbWht  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xebeae4, roughness: 0.62, metalness: 0.04 }), 'scbdKbW',   { scale: 0.40, wetK: 0.20 });
  const matTunIn    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1c2026, roughness: 0.86, metalness: 0.04 }), 'scbdTunI',  { scale: 0.44, wetK: 0.14 });
  const matTunLed   = patch(new THREE.MeshStandardMaterial({ color: 0xfff5dc, roughness: 0.16, emissive: 0xffe4a8, emissiveIntensity: 0.55 }), 'scbdTunL', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(1.85, 1.58, 1.12) * (0.65 + 1.45 * uNight);');
  });
  const matYelMark  = archSolidPBR(new THREE.MeshStandardMaterial({
    color: 0xe6be2e, roughness: 0.56, metalness: 0.04,
    polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -8,
  }), 'scbdYelM', { scale: 0.45, wetK: 0.16 });
  const matWhtMark  = archSolidPBR(new THREE.MeshStandardMaterial({
    color: 0xefeee8, roughness: 0.54, metalness: 0.04,
    polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -8,
  }), 'scbdWhtM', { scale: 0.45, wetK: 0.16 });
  const matConeOrg  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe8561a, roughness: 0.40, metalness: 0.06 }), 'scbdCnO', { scale: 0.45, wetK: 0.16 });
  const matJersGrn  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x20844a, roughness: 0.44, metalness: 0.06 }), 'scbdJrG', { scale: 0.44, wetK: 0.18 });
  const matPucukRed = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x9c3228, roughness: 0.72, metalness: 0.02 }), 'scbdPck', { scale: 0.56, wetK: 0.24 });
  const matHedgeGrn = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2f6e34, roughness: 0.80, metalness: 0.01 }), 'scbdHdg', { scale: 0.54, wetK: 0.26 });
  const upProps     = createJakartaUrbanProps(ctx);

  /* ---------- Helper: Sloped prism following exact ramp elevation yfn(s) ---------- */
  const slopedPrism = (a, b, ya0, ya1, yb0, yb1, w) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
    if (l < 0.08) return null;
    const nx = (-dz / l) * w * 0.5, nz = (dx / l) * w * 0.5;
    const p = [
      [a[0] - nx, ya0, a[1] - nz], [a[0] + nx, ya0, a[1] + nz],
      [a[0] + nx, ya1, a[1] + nz], [a[0] - nx, ya1, a[1] - nz],
      [b[0] - nx, yb0, b[1] - nz], [b[0] + nx, yb0, b[1] + nz],
      [b[0] + nx, yb1, b[1] + nz], [b[0] - nx, yb1, b[1] - nz],
    ];
    const P = [];
    const q = (i, j, k, m) => { P.push(...p[i], ...p[j], ...p[k], ...p[i], ...p[k], ...p[m]); };
    q(3, 2, 6, 7); // top
    q(0, 4, 5, 1); // bottom
    q(1, 5, 6, 2); // +n
    q(4, 0, 3, 7); // -n
    q(0, 1, 2, 3); // start
    q(5, 4, 7, 6); // end
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.computeVertexNormals();
    return g;
  };

  /* ---------- Helper: Crisp procedural CanvasTexture sign panels (batched through SignAtlasBatcher) ---------- */
  const mkSignMat = (wPx, hPx, drawFn, { nightGlow = 0.72 } = {}) =>
    ctx.mkArchSign(wPx, hPx, 'scbdSign', drawFn, 'vec3(1.0, 0.99, 0.96)', nightGlow, 0);

  const addPanel = (mat, w, h, fr, du, dv, yCenter, rotYExtra = 0) =>
    ctx.putArchSign(mat, w, h, fr, du, dv, yCenter, rotYExtra);

  /* 1) Red-bordered white "KECEPATAN MAX 30KM" lintel sign (exact ref 11_underpass_scbd_lot9.png!) */
  const matMax30 = mkSignMat(768, 128, (c, w, h) => {
    c.fillStyle = '#f2f3f5'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#c81e24'; c.lineWidth = 10; c.strokeRect(12, 12, w - 24, h - 24);
    c.fillStyle = '#c81e24'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '800 66px "Helvetica Neue", Arial, sans-serif';
    c.fillText('KECEPATAN  MAX  30KM', w * 0.5, h * 0.52);
  }, { glow: 0.06, nightGlow: 0.62 });

  /* 2) Green Indonesian wayfinding plate "JL. WIDYA CHANDRA / JL. SENOPATI" */
  const matGreenDir = mkSignMat(384, 192, (c, w, h) => {
    c.fillStyle = '#0e7346'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#edf1ee'; c.lineWidth = 8; c.strokeRect(10, 10, w - 20, h - 20);
    c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '800 34px "Helvetica Neue", Arial, sans-serif';
    c.fillText('JL. WIDYA CHANDRA', w * 0.5, h * 0.34);
    c.fillText('JL. SENOPATI', w * 0.5, h * 0.68);
  }, { glow: 0.05, nightGlow: 0.55 });

  /* 3) Charcoal-black SCBD Civic Architectural Videotron Header above West Portal (ref 11_underpass_scbd_lot9.png!) */
  const matScbdPortalHdr = mkSignMat(1024, 512, (c, w, h) => {
    // Sleek dark architectural casing with subtle top-left SCBD diamond + wordmark
    c.fillStyle = '#1b1f26'; c.fillRect(0, 0, w, h);
    // Top-left SCBD batik-diamond emblem + wordmark
    c.save();
    c.translate(58, 48);
    c.strokeStyle = '#c8cfd8'; c.lineWidth = 4;
    c.strokeRect(-22, -22, 44, 44);
    c.beginPath(); c.moveTo(0, -18); c.lineTo(18, 0); c.lineTo(0, 18); c.lineTo(-18, 0); c.closePath(); c.stroke();
    c.beginPath(); c.arc(0, 0, 7, 0, Math.PI * 2); c.stroke();
    c.restore();
    c.fillStyle = '#d4dae2'; c.textAlign = 'left'; c.textBaseline = 'middle';
    c.font = '600 44px "Helvetica Neue", Arial, sans-serif';
    c.fillText('SCBD', 96, 50);
    // Recessed dark-navy civic architectural LED screen (calm executive wayfinding, zero loud red ad spam)
    const sx = 34, sy = 94, sw = w - 68, sh = h - 122;
    const gr = c.createLinearGradient(sx, sy, sx + sw, sy + sh);
    gr.addColorStop(0, '#0a1829');
    gr.addColorStop(0.55, '#0f2842');
    gr.addColorStop(1, '#123850');
    c.fillStyle = gr; c.fillRect(sx, sy, sw, sh);
    // Subtle gold architectural rule & directional civic typography
    c.fillStyle = '#d8b464'; c.fillRect(sx + 40, sy + 52, 86, 5);
    c.fillStyle = '#f2f6fb'; c.font = '700 46px "Helvetica Neue", Arial, sans-serif';
    c.fillText('SUDIRMAN CENTRAL BUSINESS DISTRICT', sx + 40, sy + 112, sw - 80);
    c.fillStyle = '#8cc6e8'; c.font = '600 30px "Helvetica Neue", Arial, sans-serif';
    c.fillText('UNDERPASS SCBD  ·  ARAH GATOT SUBROTO  ·  WIDYA CHANDRA', sx + 40, sy + 178, sw - 80);
    // Clean bottom status strip
    c.fillStyle = 'rgba(255,255,255,0.08)'; c.fillRect(sx + 40, sy + 240, sw - 80, 108);
    c.fillStyle = '#e6c878'; c.font = '700 28px "Helvetica Neue", Arial, sans-serif';
    c.fillText('LOT 9 – LOT 28   ·   MAX SPEED 30 KM/H   ·   CLEARANCE 4.2 M', sx + 66, sy + 294, sw - 132);
  }, { glow: 0.22, nightGlow: 1.55 });

  /* ---------- Helper: Build SCBD Concrete U-Trough + Stainless Double-Rail + Kanstin Curbs ---------- */
  const buildScbdRamp = (upEntry, sStart, sEnd, isWest) => {
    if (!upEntry) return;
    const pl = upEntry.pl, yfn = upEntry.yfn, y0 = upEntry.y0, hw = upEntry.r.w * 0.5;
    const Lside = pl.offset(hw + 0.34), Rside = pl.offset(-(hw + 0.34));

    /* Sloped dashed center line + double edge stripes following exact ramp profile */
    const mkStripe = (off, sw, mat, dashed) => {
      const spl = off ? pl.offset(off) : pl;
      for (let i = 0; i < spl.p.length - 1; i++) {
        const s0 = pl.c[i], s1 = pl.c[i + 1];
        if (s1 < sStart - 10 || s0 > sEnd + 6) continue;
        if (dashed && i % 2 === 1) continue;
        const g = slopedPrism(spl.p[i], spl.p[i + 1], yfn(s0) + 0.024, yfn(s0) + 0.044, yfn(s1) + 0.024, yfn(s1) + 0.044, sw);
        if (g) LMK.put(mat, g, fidUp);
      }
    };
    mkStripe(0, 0.14, matWhtMark, true);
    mkStripe(hw - 0.26, 0.12, matYelMark, false);
    mkStripe(-(hw - 0.26), 0.12, matYelMark, false);

    /* Concrete retaining walls + coping + stainless steel double-rail guardrail + black-white base kanstin! */
    for (const side of [Lside, Rside]) {
      for (let i = 0; i < side.p.length - 1; i++) {
        const s0 = pl.c[i], s1 = pl.c[i + 1];
        if (s1 < sStart || s0 > sEnd) continue;
        const ya = yfn(s0), yb = yfn(s1);
        const riseA = isWest
          ? THREE.MathUtils.smoothstep(s0, sStart, sStart + 14)
          : (1 - THREE.MathUtils.smoothstep(s0, sEnd - 14, sEnd));
        const riseB = isWest
          ? THREE.MathUtils.smoothstep(s1, sStart, sStart + 14)
          : (1 - THREE.MathUtils.smoothstep(s1, sEnd - 14, sEnd));
        const topA = y0 + 0.18 + 0.36 * riseA;
        const topB = y0 + 0.18 + 0.36 * riseB;

        const gWall = slopedPrism(side.p[i], side.p[i + 1], ya - 0.45, topA, yb - 0.45, topB, 0.48);
        if (gWall) LMK.put(matUpWall, gWall, fidUp);
        const gCap = slopedPrism(side.p[i], side.p[i + 1], topA, topA + 0.10, topB, topB + 0.10, 0.56);
        if (gCap) LMK.put(matUpCoping, gCap, fidUp);

        /* Double-rail stainless steel tubular guardrail atop retaining wall (exact match to 06_sequis_kpf_real.jpg!) */
        if (Math.max(riseA, riseB) > 0.20) {
          const r1 = slopedPrism(side.p[i], side.p[i + 1], topA + 0.44, topA + 0.51, topB + 0.44, topB + 0.51, 0.08);
          const r2 = slopedPrism(side.p[i], side.p[i + 1], topA + 0.84, topA + 0.92, topB + 0.84, topB + 0.92, 0.09);
          if (r1) LMK.put(matSteelTub, r1, fidUp);
          if (r2) LMK.put(matSteelTub, r2, fidUp);
        }

        const a = side.p[i], b = side.p[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], segL = Math.hypot(dx, dz);
        if (segL > 0.25) {
          const frK = frame(a[0], a[1], Math.atan2(dz, dx));
          /* Vertical stainless railing posts every ~2.2 m */
          if (Math.max(riseA, riseB) > 0.25) {
            const nP = Math.max(1, Math.round(segL / 2.2));
            for (let k = 0; k < nP; k++) {
              const u = (k + 0.5) / nP;
              const topK = topA + (topB - topA) * u;
              LMK.put(matSteelTub, box(frK, u * segL, 0, topK + 0.08, 0.08, 0.86, 0.08), fidUp);
            }
          }
          /* Crisp black-and-white painted kanstin curb + ramp-bottom drainage grate + vertical wall expansion pilasters! */
          const nK = Math.max(1, Math.round(segL / 1.25));
          for (let k = 0; k < nK; k++) {
            const u = (k + 0.5) / nK;
            const yk = ya + (yb - ya) * u;
            LMK.put((i * 3 + k) % 2 === 0 ? matKerbWht : matKerbBlk, box(frK, u * segL, 0, yk - 0.04, segL / nK - 0.04, 0.26, 0.58), fidUp);
          }
          if (i % 3 === 0 && Math.max(riseA, riseB) > 0.35) {
            const topMid = (topA + topB) * 0.5, yMid = (ya + yb) * 0.5;
            LMK.put(matUpCoping, box(frK, segL * 0.5, 0, yMid, 0.28, Math.max(0.4, topMid - yMid + 0.05), 0.58), fidUp);
            LMK.put(matScbdDark, box(frK, segL * 0.5, 0, yMid + 0.02, 0.95, 0.05, 0.36), fidUp);
          }
        }
      }
    }
  };

  /* ---------- Helper: Build Tunnel Portal Headwall + 24m Dark Interior Throat + Linear Ceiling LEDs ---------- */
  const buildScbdPortal = (x, z, tx, tz, yFloor, wClear, isWestPortal) => {
    const fr = frame(x, z, Math.atan2(tz, tx));
    const hw = wClear * 0.5, wallT = 0.65, roofY = -0.22, capTop = 0.58, thLen = 24.0;
    /* Clean off-white concrete portal lintel + side piers flush with surface ground */
    LMK.put(matUpWall, box(fr, 0.9, 0, roofY, 1.9, capTop - roofY, wClear + wallT * 2 + 0.4), fidUp);
    for (const sd of [-1, 1]) {
      LMK.put(matUpWall, box(fr, 0.9, sd * (hw + wallT * 0.5), yFloor - 0.35, 1.9, capTop - (yFloor - 0.35), wallT), fidUp);
    }
    /* Stainless parapet rail across the top edge of the portal lintel */
    LMK.put(matSteelTub, box(fr, 0.25, 0, capTop + 0.48, 0.08, 0.08, wClear + wallT * 2), fidUp);
    LMK.put(matSteelTub, box(fr, 0.25, 0, capTop + 0.88, 0.08, 0.09, wClear + wallT * 2), fidUp);
    for (let dv = -hw; dv <= hw + 0.1; dv += 2.2) {
      LMK.put(matSteelTub, box(fr, 0.25, dv, capTop, 0.08, 0.90, 0.08), fidUp);
    }

    /* Dark acoustic tunnel interior box + recessed continuous ceiling LED light bars */
    LMK.put(matTunIn, box(fr, thLen * 0.5, 0, roofY - 0.28, thLen, 0.42, wClear + wallT * 2), fidUp);
    LMK.put(matTunIn, box(fr, thLen * 0.5, 0, yFloor - 0.38, thLen, 0.34, wClear + wallT * 2), fidUp);
    for (const sd of [-1, 1]) {
      LMK.put(matTunIn, box(fr, thLen * 0.5, sd * (hw + wallT * 0.5), yFloor - 0.2, thLen, roofY - yFloor + 0.28, wallT), fidUp);
    }
    for (let d = 2.2; d < thLen - 1.5; d += 3.4) {
      for (const sd of [-1.45, 1.45]) {
        LMK.put(matTunLed, box(fr, d, sd, roofY - 0.34, 2.2, 0.10, 0.26), fidUp);
      }
    }

    /* Front portal warning sign "KECEPATAN MAX 30KM" facing approaching drivers (-u direction -> rotY = -PI/2) */
    addPanel(matMax30, 5.8, 0.78, fr, -0.08, 0, 0.12, -Math.PI * 0.5);
    /* Crisp dark recessed tunnel shadow collar right inside the mouth so the subterranean opening reads unmistakably! */
    LMK.put(matTunIn, box(fr, 0.12, 0, yFloor, 0.26, roofY - yFloor, wClear + 0.1), fidUp);

    if (isWestPortal) {
      /* Green directional sign "JL. WIDYA CHANDRA / JL. SENOPATI" beside tunnel mouth */
      addPanel(matGreenDir, 2.2, 1.10, fr, -0.08, 2.2, -1.15, -Math.PI * 0.5);
      /* Iconic Charcoal-Black SCBD Civic Architectural Videotron Monument atop West Portal! (ref 11_underpass_scbd_lot9.png) */
      LMK.put(matScbdDark, box(fr, 1.15, 0, capTop, 1.25, 4.95, 8.80), fidUp);
      LMK.put(matScbdSilver, box(fr, 1.15, 0, capTop + 4.95, 1.32, 0.14, 8.92), fidUp);
      /* Front-facing civic LED display (westbound viewer looking east into underpass) & clean rear casing */
      addPanel(matScbdPortalHdr, 8.45, 4.45, fr, 0.49, 0, capTop + 2.52, -Math.PI * 0.5);
      addPanel(matScbdPortalHdr, 8.45, 4.45, fr, 1.81, 0, capTop + 2.52, +Math.PI * 0.5);
      /* Low landscaped planter lip right in front of the videotron base */
      LMK.put(matUpCoping, box(fr, 0.25, 0, capTop - 0.04, 0.72, 0.36, 8.85), fidUp);
      LMK.put(matHedgeGrn, box(fr, 0.25, 0, capTop + 0.30, 0.56, 0.42, 8.40), fidUp);
    } else {
      /* East Portal architectural overhead directional gantry + clearance warning bar + planted Pucuk Merah median parapet (step_75_shot_1!) */
      const [gxE, gzE] = fr.P(-1.2, 0);
      upProps.putWayfindingGantryRPPJ(gxE, gzE, fr.a + Math.PI * 0.5, wClear + 2.6, { clearH: 5.2, withClearanceBar: true, snap: false, fid: fidUp });
      addPanel(matGreenDir, 2.4, 1.15, fr, -0.08, -2.1, -1.10, -Math.PI * 0.5);
    }
  };

  /* Build West Ramp & West Portal (Discovery SCBD / Equity Tower) */
  if (SCBD_UP_DATA.west) {
    const W = SCBD_UP_DATA.west;
    buildScbdRamp(W, 76, W.pl.L, true);
    const [wpx, wpz, wtx, wtz] = W.pl.at(W.pl.L - 3.5);
    buildScbdPortal(wpx, wpz, wtx, wtz, -4.6, 6.9, true);

    /* West dive-split gore triangle cones & rubber delineators where center lanes peel away from slip roads */
    const [gx, gz, gtx, gtz] = W.pl.at(72);
    const fGore = frame(gx, gz, Math.atan2(gtz, gtx));
    for (const sd of [-1, 1]) {
      for (let d = -12; d <= 6; d += 3.6) {
        const [cxC, czC] = fGore.P(d, sd * (3.7 + (6 - d) * 0.08));
        LMK.put(matConeOrg, cyl(cxC, czC, W.y0, 0.68, 0.18, 0.05, 8), fidUp);
        LMK.put(matWhtMark, cyl(cxC, czC, W.y0 + 0.36, 0.14, 0.12, 0.09, 8), fidUp);
      }
    }
  }

  /* Build East Ramp & East Portal (Capital Residence / Electronic City) */
  if (SCBD_UP_DATA.east) {
    const E = SCBD_UP_DATA.east;
    buildScbdRamp(E, 0, 86, false);
    const [epx, epz, etx, etz] = E.pl.at(1.5);
    /* Throat extends WEST (-etx, -etz) underneath Pacific Place SE junction! */
    buildScbdPortal(epx, epz, -etx, -etz, -4.6, 6.8, false);
    /* Photo-verified East Ramp North Planted Pucuk Merah & Kanstin Median + "BUS STOP" Road Bay (Street View step_75_shot_1!) */
    for (let s = 12; s <= 76; s += 4.2) {
      const [px, pz, tx, tz] = E.pl.at(s);
      const nx = -tz, nz = tx;
      const mx = px + nx * (E.r.w * 0.5 + 1.05), mz = pz + nz * (E.r.w * 0.5 + 1.05);
      const fMed = frame(mx, mz, Math.atan2(tz, tx));
      LMK.put(matHedgeGrn, box(fMed, 0, 0, E.y0 + 0.14, 3.8, 0.42, 0.85), fidUp);
      LMK.put(matPucukRed, box(fMed, 0, 0, E.y0 + 0.54, 3.2, 0.22, 0.56), fidUp);
    }
    const [bsx, bsz, bstx, bstz] = E.pl.at(48);
    const fBs = frame(bsx - bstz * 7.6, bsz + bstx * 7.6, Math.atan2(bstz, bstx));
    for (const sd of [-1, 1]) LMK.put(matWhtMark, box(fBs, 0, sd * 1.45, E.y0 + 0.025, 11.5, 0.024, 0.22), fidUp);
    for (const su of [-5.65, +5.65]) LMK.put(matWhtMark, box(fBs, su, 0, E.y0 + 0.025, 0.22, 0.024, 3.1), fidUp);
    LMK.put(matWhtMark, box(fBs, 0, 0, E.y0 + 0.025, 7.2, 0.024, 0.65), fidUp);
  }
  /* Photo-verified Green Interlocking Plastic Jersey Traffic Barriers along Pacific Place SW / Discovery Gore (step_114_shot_1!) */
  for (let i = 0; i < 8; i++) {
    const jx = -2062.0 + i * 2.15, jz = 4645.2;
    LMK.put(i % 2 === 0 ? matJersGrn : matWhtMark, box(frame(jx, jz, 0.02), 0, 0, 0.10, 1.85, 0.84, 0.52), fidUp);
  }

  /* =========================================================================
     4 CRISP YELLOW BOX JUNCTION DIAGONAL CRISS-CROSS GRIDS + GORE CHEVRONS
     + THERMOPLASTIC STOP-LINES & ZEBRA CROSSWALKS (verified Sat 1-3 & ref 03!)
     ========================================================================= */
  const yMark = 0.506;
  const addYellowBox = (cx, cz, ang, lenU, lenV, pitch = 4.4) => {
    const fr = frame(cx, cz, ang);
    const hw = lenU * 0.5, hh = lenV * 0.5, tB = 0.34, tD = 0.26;
    /* Outer yellow perimeter frame */
    LMK.put(matYelMark, box(fr, 0, -hh, yMark, lenU + tB, 0.025, tB), fidUp);
    LMK.put(matYelMark, box(fr, 0, +hh, yMark, lenU + tB, 0.025, tB), fidUp);
    LMK.put(matYelMark, box(fr, -hw, 0, yMark, tB, 0.025, lenV + tB), fidUp);
    LMK.put(matYelMark, box(fr, +hw, 0, yMark, tB, 0.025, lenV + tB), fidUp);
    /* Crisp diagonal +45° & -45° criss-cross stripes clipped strictly inside box bounds! */
    const clipDiag = (k, sgn) => {
      // Line: v = sgn * u + k, clipped to [-hw, hw] x [-hh, hh]
      const pts = [];
      for (const u of [-hw, hw]) { const v = sgn * u + k; if (v >= -hh - 1e-4 && v <= hh + 1e-4) pts.push([u, v]); }
      for (const v of [-hh, hh]) { const u = (v - k) * sgn; if (u > -hw + 1e-4 && u < hw - 1e-4) pts.push([u, v]); }
      if (pts.length < 2) return;
      const a = pts[0], b = pts[1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 1.2) return;
      const midU = (a[0] + b[0]) * 0.5, midV = (a[1] + b[1]) * 0.5;
      const [wx, wz] = fr.P(midU, midV);
      const aWorld = fr.a + Math.atan2(b[1] - a[1], b[0] - a[0]);
      LMK.put(matYelMark, box(frame(wx, wz, aWorld), 0, 0, yMark, l, 0.024, tD), fidUp);
    };
    const kMax = hw + hh - 1.5;
    for (let k = -kMax; k <= kMax; k += pitch) {
      clipDiag(k, +1);
      clipDiag(k, -1);
    }
  };

  /* 1) Pacific Place SW Yellow Box (Cork&Screw / Discovery SCBD / Equity / Habitat Park NW) */
  addYellowBox(-2048.5, 4657.0, 0.02, 22.0, 22.0, 4.4);
  /* 2) Pacific Place SE Yellow Box (PAUL / Capital Res / Jl. Arah Gatot Subroto / Electronic City NW) */
  addYellowBox(-1873.5, 4653.5, 0.02, 23.0, 22.0, 4.4);
  /* 3) SCBD Northway Yellow Box (Equity South / PCP North / Habitat-SCBD Park) */
  addYellowBox(-2050.0, 4753.5, 0.02, 15.0, 15.0, 4.0);
  /* 4) East SCBD / Widya Chandra Yellow Box (tightly contained inside asphalt junction!) */
  addYellowBox(-1725.0, 4668.0, 0.35, 13.5, 12.5, 3.6);
  /* 5-8) Additional SCBD Key Corridor Yellow Boxes (District 8 / PCP, East Widya Chandra 4-Way, Bundaran SCBD, 18 Parc / Lot 17) */
  addYellowBox(-2124.5, 4809.0, 0.02, 14.0, 13.0, 3.8);
  addYellowBox(-1676.5, 4736.5, 0.42, 13.5, 12.5, 3.6);
  addYellowBox(-2300.0, 4722.5, 0.25, 14.0, 13.0, 3.8);
  addYellowBox(-2012.5, 5061.5, 0.15, 11.5, 10.5, 3.4);

  /* Crisp White Chevron Gore Median along Pacific Place East Avenue (x=-1873.5, z=4565..4634, exact match to Satellite Image 2!) */
  {
    const fChev = frame(-1873.5, 4600.0, Math.PI * 0.5);
    const lenC = 64.0, wC = 4.6;
    for (const sd of [-1, 1]) LMK.put(matWhtMark, box(fChev, 0, sd * wC * 0.5, yMark, lenC, 0.022, 0.22), fidUp);
    for (let u = -lenC * 0.46; u <= lenC * 0.46; u += 2.6) {
      for (const sd of [-1, 1]) {
        const [wx, wz] = fChev.P(u, sd * wC * 0.24);
        LMK.put(matWhtMark, box(frame(wx, wz, fChev.a + sd * 0.65), 0, 0, yMark, 2.75, 0.022, 0.36), fidUp);
      }
    }
  }

  /* High-Density Thermoplastic Zebra Crossings + Stop Lines flanking SCBD junctions */
  const scbdZebras = [
    [-2048.5, 4641.0, 0.02, 14.5], // Pacific Place SW North leg (Jl. Tulodong Atas 2)
    [-2048.5, 4674.0, 0.02, 14.5], // Pacific Place SW South leg (Equity <-> Habitat)
    [-2031.5, 4657.0, 1.59, 13.5], // Pacific Place SW East leg (Cork&Screw)
    [-1873.5, 4638.0, 0.02, 15.0], // Pacific Place SE North leg (Capital Res <-> Pacific Place)
    [-1873.5, 4671.5, 0.02, 14.5], // Pacific Place SE South leg (Habitat <-> Electronic City)
    [-1891.0, 4654.5, 1.59, 13.5], // Pacific Place SE West leg (PAUL)
    [-1962.0, 4663.5, 1.57, 10.5], // Mid Jl. Tulodong Atas 2 (PAUL <-> Habitat Park Gate)
    // Park approaches are 8m, one-way: 12.5m floating bars crossed both kerbs
    // and arrows pointed against Northway traffic. Leave paint to the road
    // renderer and the OSM crossing layer; no extra raised crosswalk here.
    [-2315.0, 5138.0, 0.28, 14.5], // ASHTA District 8 <-> Jl. Senopati
    [-2446.0, 4606.0, -0.67, 15.5], // SCBD Main Sudirman Entry Arch Crosswalk (step_60_shot_1!)
    [-2124.5, 4796.0, 0.02, 13.5], // District 8 / Revenue / PCP North Crossing
    [-2124.5, 4822.0, 0.02, 13.5], // District 8 / PCP South Crossing
    [-2229.0, 4672.0, 0.02, 14.0], // Sequis / Energy / Equity West Crossing
    [-1676.5, 4722.0, 0.42, 13.5], // East SCBD / Widya Chandra North Crossing
    [-1676.5, 4751.0, 0.42, 13.5], // East SCBD / Widya Chandra South Crossing
    [-2012.5, 5048.0, 0.15, 12.5], // Lot 17 South / 18 Parc Place Northway
    [-1927.0, 5062.5, 0.12, 12.5], // 18 Parc Place / SCBD Park Eastway
  ];
  for (const [zx, zz, zang, zspan] of scbdZebras) {
    const fZ = frame(zx, zz, zang);
    for (let u = -zspan * 0.44; u <= zspan * 0.44; u += 1.15) {
      LMK.put(matWhtMark, box(fZ, u, 0, yMark, 0.56, 0.024, 3.6), fidUp);
    }
    /* Crisp stop line 1.6 m outside zebra + white painted directional lane arrows ahead of stop line! */
    LMK.put(matWhtMark, box(fZ, 0, -2.6, yMark, zspan * 0.88, 0.024, 0.38), fidUp);
    for (const au of [-zspan * 0.22, +zspan * 0.22]) {
      LMK.put(matWhtMark, box(fZ, au, -6.2, yMark, 0.28, 0.024, 2.8), fidUp);
      LMK.put(matWhtMark, box(fZ, au, -4.6, yMark, 0.88, 0.024, 0.58), fidUp);
    }
  }
}
