import * as THREE from 'three';
// Nov 2022 Google Street View (Jl. Tulodong Atas 2 and Jl. Underpass SCBD).
// West: https://www.google.com/maps/@?api=1&map_action=pano&pano=qIwZEbKXfVcev0-8AFb8lQ&heading=89
// East: https://www.google.com/maps/@?api=1&map_action=pano&pano=rFZJx2CEq0XbPWlLQDP2Bg&heading=269
// Real route, fascia lettering and exit asymmetry; widths and finish inferred.
export function initScbdUnderpass(ctx, H) {
  const { frame, box } = ctx.LK;
  const { LMK, SCBD_UP_DATA, addFeat, archSolidPBR, patch, rep } = ctx;
  const { matScbdDark, matScbdSilver } = H;
  if (!SCBD_UP_DATA?.west || !SCBD_UP_DATA.east) return;

  const fidUp = addFeat('m', {
    id: 'scbd_underpass_corridor',
    n: 'Underpass SCBD & Koridor Jl. Tulodong Atas 2',
    t: 'infrastructure',
    h: 9,
    note: 'Dua lajur ke timur di bawah ruas Northway dan Southway. Papan masuk: Gatot Subroto di kiri, Widya Chandra dan Senopati di kanan.',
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

  // The west lintel faces eastbound traffic; the exit has no reverse signs.
  const sign = (key,w,h,draw,gain=0.35) =>
    ctx.mkArchSign(w,h,key,draw,'vec3(1.0, 0.99, 0.96)',gain,0);
  const speed = sign('eastwaySpeed',768,84,(c,w,h)=>{
    c.fillStyle = '#f2f3f5'; c.fillRect(0,0,w,h);
    c.strokeStyle = '#c81e24'; c.lineWidth = 6; c.strokeRect(6,6,w-12,h-12);
    c.fillStyle = '#b1242c'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = 'bold 58px sans-serif';
    c.fillText('KECEPATAN   MAX   30KM',w/2,h/2,w-40);
  });
  const directions = [['JL. GATOT SUBROTO'], ['JL. WIDYA CHANDRA','JL. SENOPATI']];
  const plates = directions.map((lines,i)=>sign('eastwayLane'+i,300,180,(c,w,h)=>{
    c.fillStyle = '#167054'; c.fillRect(0,0,w,h);
    c.fillStyle = '#f3f4ea'; c.textAlign='center'; c.textBaseline='middle';
    c.font = 'bold 27px sans-serif';
    lines.forEach((text,j)=>c.fillText(text,w/2,lines.length===1?57:34+j*43,w-24));
    c.beginPath();
    [[-12,109],[12,109],[12,130],[43,130],[0,166],[-43,130],[-12,130]].forEach(([x,y],k)=>
      k ? c.lineTo(x+w/2,y) : c.moveTo(x+w/2,y));
    c.closePath(); c.fill();
  }));
  // Keep the dark SCBD crown; abstract warm display instead of freezing
  // the temporary event ad in the reference or inventing clearance values.
  const screen = sign('eastwayDisplay',640,404,(c,w,h)=>{
    c.fillStyle='#1c2025'; c.fillRect(0,0,w,h);
    c.strokeStyle='#dfd5c1'; c.lineWidth=3;
    c.save(); c.translate(28,29); c.rotate(Math.PI/4);
    c.strokeRect(-11,-11,22,22); c.strokeRect(-6,-6,12,12); c.restore();
    c.fillStyle='#f7f4ea'; c.textAlign='left'; c.textBaseline='middle';
    c.font='bold 34px serif'; c.fillText('SCBD',52,29);
    const light = c.createLinearGradient(20,h,580,40);
    for(const [p,col] of [[0,'#271624'],[0.43,'#7b253e'],[0.7,'#d55946'],[1,'#291623']])
      light.addColorStop(p,col);
    c.fillStyle=light; c.fillRect(12,56,w-24,h-68);
    c.strokeStyle='rgba(34,14,32,0.36)'; c.lineWidth=10;
    for(let x=24;x<w-80;x+=29) {
      c.beginPath(); c.moveTo(x,h-12); c.lineTo(x+64,56); c.stroke();
    }
  },0.85);

  /* ---------- Helper: Build SCBD Concrete U-Trough + Stainless Double-Rail + Kanstin Curbs ---------- */
  const buildScbdRamp = (upEntry, sStart, sEnd, isWest) => {
    if (!upEntry) return;
    const pl = upEntry.pl, yfn = upEntry.yfn, y0 = upEntry.y0, hw = upEntry.r.w * 0.5;
    const Lside = pl.offset(hw + 0.34), Rside = pl.offset(-(hw + 0.34));

    // White edges, dashed (entry) and solid (exit) dividers are analytical
    // in ground.js. The paired transverse approach bars are local to this ramp.
    if (isWest) for (const s of [sEnd-39, sEnd-37]) {
      const [x,z,tx,tz] = pl.at(s);
      const y = yfn(s);
      const strip = slopedPrism([x-tz*(hw-0.3),z+tx*(hw-0.3)],
        [x+tz*(hw-0.3),z-tx*(hw-0.3)], y+0.012,y+0.018,y+0.012,y+0.018,0.116);
      if (strip) LMK.put(matWhtMark,strip,fidUp);
    }
    /* Concrete retaining walls + coping + stainless steel double-rail guardrail + black-white base kanstin! */
    for (const side of [Lside, Rside]) {
      for (let i = 0; i < side.p.length - 1; i++) {
        const s0 = pl.c[i], s1 = pl.c[i + 1];
        if (s1 <= sStart || s0 >= sEnd) continue;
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
          const inward = side === Lside ? 1 : -1;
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
            // The old level blocks were almost entirely inside the wall.
            const t0 = k/nK, t1 = (k+1)/nK;
            const yA = ya+(yb-ya)*t0, yB = ya+(yb-ya)*t1;
            const kerb = slopedPrism(frK.P(t0*segL,0.30*inward),frK.P(t1*segL,0.30*inward),
              yA-0.04,yA+0.16,yB-0.04,yB+0.16,0.28);
            if (kerb) LMK.put((i*3+k)%2===0 ? matKerbWht : matKerbBlk,kerb,fidUp);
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
    const hw = wClear * 0.5, wallT = 0.65, roofY = -0.42, capTop = 0.96, thLen = 24.0;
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
    LMK.put(matTunIn, box(fr, thLen * 0.5, 0, roofY, thLen, 0.28, wClear + wallT * 2), fidUp);
    LMK.put(matTunIn, box(fr, thLen * 0.5, 0, yFloor - 0.38, thLen, 0.34, wClear + wallT * 2), fidUp);
    for (const sd of [-1, 1]) {
      LMK.put(matTunIn, box(fr, thLen * 0.5, sd * (hw + wallT * 0.5), yFloor - 0.2, thLen, roofY - yFloor + 0.28, wallT), fidUp);
    }
    for (let d = 2.2; d < thLen - 1.5; d += 3.4) {
      for (const sd of [-1.45, 1.45]) {
        LMK.put(matTunLed, box(fr, d, sd, roofY - 0.08, 2.2, 0.08, 0.26), fidUp);
      }
    }

    // Leave the full aperture physically open. An opaque black 'shadow'
    // across the carriageway used to bisect every passing vehicle.
    if (!isWestPortal) {
      // Native clipped shrubs on the planter cap; the global intake enforces
      // roadway / water / building exclusions and owns the vegetation LOD.
      ctx.streetStreamer?.enqueueShrubs?.('scbd-east-portal', Array.from({length:14},(_,i)=>{
        const [sx,sz] = fr.P(0.82, (i-6.5)*0.5);
        return [sx,capTop,sz,0,0.65,0.48,0.78,0.15,0.44,0.16,'shrub'];
      }));
      return;
    }
    const face = -Math.PI/2;
    ctx.putArchSign(speed,6.12,0.52,fr,-0.074,0,0.62,face);
    for (let i=0;i<2;i++)
      ctx.putArchSign(plates[i],1.32,0.69,fr,-0.075,(i-0.5)*wClear/2,-0.025,face);
    LMK.put(matScbdDark,box(fr,1.15,0,capTop,1.24,4.93,7.24),fidUp);
    LMK.put(matScbdSilver,box(fr,1.15,0,capTop+4.93,1.32,0.10,7.34),fidUp);
    ctx.putArchSign(screen,7.08,4.56,fr,0.51,0,capTop+2.58,face);
  };

  // Use the same stations as road elevation and slab cuts. The Eastway
  // medians are planted by the site kit, not duplicate box hedges.
  for (const [rd,west] of [[SCBD_UP_DATA.west,true],[SCBD_UP_DATA.east,false]]) {
    buildScbdRamp(rd,rd.from,rd.to,west);
    const station = west ? rd.to : rd.from;
    const [x,z,tx,tz] = rd.pl.at(station);
    buildScbdPortal(x,z,west?tx:-tx,west?tz:-tz,rd.yfn(station),rd.r.w,west);
  }

  // The two hatched junctions visible outside Pacific Place are at grade.
  // Restrict the decals to the rendered carrier lanes. All zebra crossings,
  // directional paint and curbs remain owned by the road renderer.
  const yMark = 0.467;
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

  addYellowBox(-2048.74,4656.0,0.015,7.1,16.0,3.35);
  addYellowBox(-1870.26,4655.0,0.04,6.72,13.8,3.35);
}
