import * as THREE from 'three';
import * as P from './paspampres-site-plan.js';
import { put3DText, measure3DText } from './text-3d.js';
import { mkOfficialLogoMat, mountLogoOnFrame } from './official-logos.js';
import { parkVehicle } from '../../sim/parked-cars.js';

/* Kompleks Mako Paspampres: per-building architecture on the OSM footprints, the blocks OSM lacks, and the grounds. */
export function createPaspampresCampus(ctx) {
  const { LMK, archSolidPBR, archGlassPBR, lbGlow } = ctx;
  const { frame, box, cyl, ext, gable, edges, hollowParapet, safeInset, polyLimasan } = ctx.LK;
  const solid = (color, key, roughness = 0.7, metalness = 0.05) =>
    archSolidPBR(new THREE.MeshStandardMaterial({ color, roughness, metalness }), key, { scale: 0.42, wetK: 0.22, floodK: 0.6 });
  const white = solid(0xeeeeea, 'psWhite', 0.55), cream = solid(0xe4ddc4, 'psCream'), stone = solid(0x8d8a83, 'psStone');
  const blue = solid(0x3f73b5, 'psBlue', 0.45, 0.2), red = solid(0xa9352b, 'psRed'), green = solid(0x2f8f55, 'psGreen', 0.5);
  const black = solid(0x17191d, 'psBlack', 0.45, 0.35), steel = solid(0x9aa0a6, 'psSteel', 0.4, 0.5), gold = solid(0xc99a35, 'psGold', 0.35, 0.6);
  const rfGrey = solid(0xb8b3a6, 'psRfGrey', 0.55, 0.25), rfSage = solid(0x7f9a72, 'psRfSage', 0.62, 0.15), rfTeal = solid(0x2f5f58, 'psRfTeal', 0.6, 0.12);
  const rfSea = solid(0x3f8272, 'psRfSea', 0.62, 0.12), rfGreen = solid(0x2c4f3a, 'psRfGreen', 0.6, 0.1), rfBrown = solid(0x7c4a37, 'psRfBrown', 0.75);
  const rfRust = solid(0x8a7462, 'psRfRust', 0.7, 0.2), rfOlive = solid(0x9a9a6e, 'psRfOlive', 0.62, 0.2), rfDark = solid(0x55585b, 'psRfDark', 0.8);
  const rfPale = solid(0xc9c5b8, 'psRfPale', 0.62, 0.15), rfMaroon = solid(0x6d2f2a, 'psRfMaroon', 0.74), rfRed = solid(0x8c4436, 'psRfRed', 0.74);
  const solar = solid(0x1b2740, 'psSolar', 0.18, 0.55);
  const asphalt = solid(0x303236, 'psAsphalt', 0.92), paint = solid(0xd9dbd4, 'psPaint', 0.8), paver = solid(0x8b857b, 'psPaver', 0.85);
  const yard = solid(0x595a5c, 'psYard', 0.93);
  const paverRed = solid(0x9c5347, 'psPaverRed', 0.82), pool = solid(0x2f9fc4, 'psPool', 0.06, 0.2), poolRim = solid(0xdcd9cf, 'psPoolRim', 0.6);
  const olive = solid(0x4f5a34, 'psOlive', 0.7), muralPink = solid(0xd9678a, 'psMuralPink'), muralBlue = solid(0x7fb4d6, 'psMuralBlue');
  const turf = solid(0x4c6b35, 'psTurf', 0.95), leaf = solid(0x3f7d3a, 'psLeaf'), timber = solid(0x8a4a2c, 'psTimber'), flagRed = solid(0xd1202c, 'psFlagRed');
  const glass = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x263a44, roughness: 0.08, metalness: 0.12 }), 'psGlass', { floorH: 3.4, bayW: 1.8, envBoost: 1.4, nightLit: 0.9 });
  const glassBlue = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x2c5578, roughness: 0.07, metalness: 0.18 }), 'psGlassB', { floorH: 3.4, bayW: 1.2, envBoost: 1.5, nightLit: 0.8 });

  const getB = ctx.getB;
  let anchorFid = -1;
  const W = frame(0, 0, 0);
  /* world-aligned box from x/z/y extents */
  const A = (mat, fid, x0, x1, z0, z1, y0, y1) => LMK.put(mat, box(W, (x0 + x1) / 2, (z0 + z1) / 2, y0, x1 - x0, y1 - y0, z1 - z0), fid);
  const C = (mat, fid, x, z, y0, h, r0, r1 = r0, seg = 8) => LMK.put(mat, cyl(x, z, y0, h, r0, r1, seg), fid);
  const text = (mat, fid, str, x, y, z, nx, nz, charH, maxW) => {
    const w = measure3DText(str, charH, 0.14);
    put3DText(LMK, mat, str, x, y, z, nx, nz, w > maxW ? charH * maxW / w : charH, 0.1, fid, 0.14, 0.06);
  };
  const logo = (id, fid, x, y, z, nx, nz, w, h) => {
    const mat = mkOfficialLogoMat(ctx, id, { mode: 'fascia', bg: '#f4f4f0', padX: 0.06, padY: 0.08, wPx: 512, hPx: Math.round(512 * h / w), nightGain: 1.1 });
    const fr = frame(x, z, 0);
    mountLogoOnFrame(ctx, fr, 0, 0, y, w, h, Math.atan2(nx, nz) - fr.ry, mat);
  };

  const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
  const blocked = [...P.NO_TREE_RECTS];
  const inPoly = (x, z, ring) => ring.reduce((hit, [ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length];
    return (az > z) !== (bz > z) && x < ax + (bx - ax) * (z - az) / (bz - az) ? !hit : hit;
  }, false);
  const free = (x, z, r) => !ctx.roadNear?.(x, z, -1, r) && !ctx.inBld?.(x, z, r) && !blocked.some(b => x > b[0] && x < b[1] && z > b[2] && z < b[3]);
  const tree = (x, z, sp, sc = 0.9) => { if (free(x, z, 1.6)) (ctx.state.EXTRA_TREES ||= []).push([x, z, sp, sc, 0, 2]); };
  const shrub = (x, z, sc, col = [0.2, 0.46, 0.18], y = 0.18) => {
    if (!ctx.roadNear?.(x, z, -1, 0.7) && !ctx.inBld?.(x, z, 0.6)) (window.__EXTRA_SHRUBS ||= []).push([x, y, z, hash(x, z) * 6.28, sc, sc * 0.8, sc, ...col]);
  };
  const PUCUK_MERAH = [0.58, 0.22, 0.1];

  /* ---------- shared building grammar ---------- */
  const centroid = ring => [ring.reduce((s, p) => s + p[0], 0) / ring.length, ring.reduce((s, p) => s + p[1], 0) / ring.length];
  /* frame centred on the ring, u along its longest edge (swapped if the ring is deeper than long) */
  const fit = ring => {
    let best = 0, a = 0;
    ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > best) { best = l; a = Math.atan2(q[1] - p[1], q[0] - p[0]); } });
    const extents = ang => {
      const c = Math.cos(ang), s = Math.sin(ang), [cx, cz] = centroid(ring);
      const us = ring.map(([x, z]) => (x - cx) * c + (z - cz) * s), vs = ring.map(([x, z]) => -(x - cx) * s + (z - cz) * c);
      const um = (Math.min(...us) + Math.max(...us)) / 2, vm = (Math.min(...vs) + Math.max(...vs)) / 2;
      return { fr: frame(cx + um * c - vm * s, cz + um * s + vm * c, ang), L: Math.max(...us) - Math.min(...us), D: Math.max(...vs) - Math.min(...vs) };
    };
    const f = extents(a);
    return f.L >= f.D ? f : extents(a + Math.PI / 2);
  };

  /* recessed glazing core, spandrel bands and pilasters following the footprint */
  const walls = (fid, ring, h, { wall = cream, pil = wall, fh = 3.4, bay = 3.6, base = stone } = {}) => {
    const floors = Math.max(1, Math.round(h / fh)), step = h / floors;
    LMK.put(glass, ext([safeInset(ring, 0.55)], -0.1, h - 0.1), fid);
    LMK.put(base, hollowParapet(ring, -0.15, 0.55, 0.06, 0.7), fid);
    for (let k = 0; k < floors; k++) LMK.put(wall, hollowParapet(ring, k * step + (k ? -0.35 : 0.55), k * step + 1.05, 0, 0.62), fid);
    LMK.put(wall, hollowParapet(ring, h - 0.55, h, 0.04, 0.66), fid);
    for (const e of edges(ring, 1.6)) {
      const n = Math.max(1, Math.round(e.l / bay));
      for (let k = 0; k <= n; k++) LMK.put(pil, box(e.fr, (k / n) * e.l, 0, -0.15, 0.5, h + 0.15, 0.42), fid);
    }
  };
  const hipRoof = (fid, ring, y, rise, mat, inset = 7) => LMK.put(mat, polyLimasan(ring, y, rise, 0.7, inset, 4), fid);
  const gableRoof = (fid, ring, y, rise, mat, wall = cream, bays = 1) => {
    const f = fit(ring), w = f.D / bays;
    for (let i = 0; i < bays; i++) {
      const [cx, cz] = f.fr.P(0, -f.D / 2 + w * (i + 0.5));
      const g = gable(frame(cx, cz, f.fr.a), -f.L / 2, f.L / 2, w / 2, y, y + rise, 0.6);
      LMK.put(mat, g.roof, fid); LMK.put(wall, g.ends, fid);
      for (let u = -f.L * 0.4; u <= f.L * 0.4; u += 6) LMK.put(steel, box(frame(cx, cz, f.fr.a), u, 0, y + rise - 0.05, 1.1, 0.45, 0.8), fid);
    }
    LMK.put(wall, ext([safeInset(ring, 0.5)], y - 0.25, y + 0.05), fid);
  };
  const flatRoof = (fid, ring, y, { deck = rfDark, parapet = white, units = 8 } = {}) => {
    LMK.put(deck, ext([safeInset(ring, 0.3)], y - 0.3, y + 0.02), fid);
    LMK.put(parapet, hollowParapet(ring, y - 0.05, y + 0.9, 0.05, 0.3), fid);
    const f = fit(ring), cols = Math.ceil(units / 2);
    for (let i = 0; i < units; i++) {
      const u = -f.L * 0.3 + (i % cols) * (f.L * 0.6 / Math.max(1, cols - 1)), v = (i < cols ? -1 : 1) * f.D * 0.17;
      LMK.put(steel, box(f.fr, u, v, y + 0.02, 1.5, 0.9, 1.1), fid);
      LMK.put(black, box(f.fr, u, v, y + 0.92, 0.9, 0.08, 0.8), fid);
    }
  };
  /* clipped hedge and shrubs hugging every wall that is not on a road */
  const planting = ring => {
    const [cx, cz] = centroid(ring);
    for (const e of edges(ring, 4)) {
      const out = ((e.a[0] + e.b[0]) / 2 - cx) * e.n[0] + ((e.a[1] + e.b[1]) / 2 - cz) * e.n[1] >= 0 ? 1 : -1;
      for (let s = 1.6; s < e.l - 1.2; s += 2.6) {
        const x = e.a[0] + e.t[0] * s + e.n[0] * out * 1.1, z = e.a[1] + e.t[1] * s + e.n[1] * out * 1.1;
        shrub(x, z, 0.75 + hash(x, z) * 0.4, hash(z, x) < 0.18 ? PUCUK_MERAH : undefined);
      }
    }
  };

  /* open-sided shed: columns, eave beam, corrugated gable */
  const shed = (fid, ring, h, roofMat) => {
    for (const e of edges(ring, 3)) {
      const n = Math.max(1, Math.round(e.l / 4.5));
      for (let k = 0; k <= n; k++) LMK.put(steel, box(e.fr, (k / n) * e.l, 0, -0.15, 0.22, h + 0.15, 0.22), fid);
    }
    LMK.put(white, hollowParapet(ring, h - 0.4, h, 0.02, 0.25), fid);
    gableRoof(fid, ring, h, 1.3, roofMat, white);
    LMK.put(paver, ext([ring], -0.15, 0.16), fid);
  };
  const tajug = (fid, ring) => {
    walls(fid, ring, 6, { wall: white, fh: 6, bay: 3.2, base: green });
    for (const e of edges(ring, 4)) {
      const n = Math.max(1, Math.round(e.l / 3.2));
      for (let k = 0; k < n; k++) {
        const u = (k + 0.5) * e.l / n;
        LMK.put(green, box(e.fr, u, 0, 4.1, e.l / n - 0.5, 0.18, 0.5), fid);
        const [x, z] = e.fr.P(u, 0);
        LMK.put(white, new THREE.TorusGeometry(e.l / n / 2 - 0.3, 0.16, 6, 14, Math.PI).rotateY(e.fr.ry).translate(x, 4.2, z), fid);
      }
    }
    LMK.put(rfGreen, polyLimasan(ring, 6, 3.4, 1.3, 6, 4), fid);
    const f = fit(ring), [cx, cz] = f.fr.P(0, 0), top = frame(cx, cz, f.fr.a);
    for (const [du, dv] of [[-2.6, -2.6], [2.6, -2.6], [2.6, 2.6], [-2.6, 2.6]]) LMK.put(white, box(top, du, dv, 8.2, 0.3, 2.1, 0.3), fid);
    const half = 3.4, upper = [top.P(-half, -half), top.P(half, -half), top.P(half, half), top.P(-half, half)];
    LMK.put(rfGreen, polyLimasan(upper, 10.2, 2.8, 0.8, 3.2, 4), fid);
    C(gold, fid, cx, cz, 12.8, 1.6, 0.16, 0.04);
    LMK.put(gold, new THREE.SphereGeometry(0.34, 10, 8).translate(cx, 13.4, cz), fid);
  };

  /* ---------- buildings that sit on OSM footprints ---------- */
  const block = (h, roof, o = {}) => (fid, ring) => {
    walls(fid, ring, h, o);
    if (roof.hip) hipRoof(fid, ring, h, roof.rise || 3, roof.hip, roof.inset);
    else if (roof.gable) gableRoof(fid, ring, h, roof.rise || 2.4, roof.gable, o.wall || cream, roof.bays);
    else flatRoof(fid, ring, h, roof);
    planting(ring);
  };
  const BUILDINGS = {
    w484269174: block(10.5, { gable: rfGrey, rise: 3 }, { wall: white }),
    w484269175: block(13.6, { gable: rfGrey, rise: 2.6, bays: 2 }, { wall: white, pil: cream }),
    w313773151: (fid, ring) => { walls(fid, ring, 7, { wall: cream, fh: 3.5 }); gableRoof(fid, ring, 7, 2.6, rfDark, cream); planting(ring); },
    w496643327: (fid, ring) => {
      walls(fid, ring, 7.5, { wall: cream, pil: green, fh: 3.75, bay: 3.4 });
      const o = frame(-1141.5, -1156.5, Math.atan2(10.5, 15.5));
      for (const [u0, u1, v0, v1] of [[0, 29, 0, 10.4], [0, 10.7, 10.4, 21.2], [18.6, 27, 10.4, 22], [18.7, 29, -9, 0]])
        hipRoof(fid, [o.P(u0, v0), o.P(u1, v0), o.P(u1, v1), o.P(u0, v1)], 7.5, 3, rfMaroon, 5);
      planting(ring);
    },
    w313773153: (fid, ring) => {
      block(12, { hip: rfSage, rise: 3.4 }, { wall: cream, pil: red })(fid, ring);
      const [x0, x1, z0, z1] = P.EXTRA.greenPavilion;
      A(glass, fid, x0 + 0.5, x1, z0 + 0.4, z1 - 0.4, 0.2, 3.5);
      A(green, fid, x0 - 0.3, x1, z0, z1, 3.5, 4.5);
      for (let z = z0; z <= z1 + 0.01; z += (z1 - z0) / 6) A(green, fid, x0, x0 + 0.5, z - 0.2, z + 0.2, -0.15, 3.5);
      const zc = (z0 + z1) / 2;
      A(blue, fid, x0 - 2.8, x0, zc - 3.2, zc + 3.2, 3.7, 4.05);
      for (const z of [zc - 3, zc + 3]) C(white, fid, x0 - 2.5, z, -0.15, 3.85, 0.13);
    },
    w131572405: (fid, ring) => {
      block(7.6, { hip: rfSage, rise: 3.6, inset: 9 }, { wall: white, fh: 3.8 })(fid, ring);
      A(rfSage, fid, -1201, -1178, -1078, -1073.5, 3.3, 3.6);
      for (let x = -1200; x <= -1178; x += 4.4) C(white, fid, x, -1074, -0.15, 3.45, 0.14);
    },
    w131572404: (fid, ring) => { tajug(fid, ring); planting(ring); },
    w313773152: block(10.5, { units: 14 }, { wall: white, bay: 4.2 }),
    w501876759: block(3.6, { hip: rfGrey, rise: 1 }, { wall: white }),
    w501876594: (fid, ring) => {
      block(5.6, { hip: rfBrown, rise: 3.2, inset: 5 }, { wall: white, fh: 5.6, bay: 2.6 })(fid, ring);
      const [cx, cz] = centroid(ring);
      C(white, fid, cx, cz, 8.4, 2.4, 0.11);
      A(white, fid, cx - 0.1, cx + 0.1, cz - 0.6, cz + 0.6, 9.8, 10.05);
    },
    w501876669: block(3.8, { gable: rfGrey, rise: 1.2 }, { wall: white, fh: 3.8 }),
    w501876715: block(3.8, { gable: rfGrey, rise: 1.2 }, { wall: white, fh: 3.8 }),
    w501876728: block(10.8, { units: 12 }, { wall: cream, bay: 3.2 }),
    w122152228: (fid, ring) => {
      const H = 17, open = 3.5;
      LMK.put(glass, ext([safeInset(ring, 0.6)], open, H - 0.2), fid);
      LMK.put(paver, ext([ring], -0.15, 0.16), fid);
      for (const e of edges(ring, 3)) {
        const n = Math.max(1, Math.round(e.l / 4));
        for (let k = 0; k <= n; k++) LMK.put(cream, box(e.fr, (k / n) * e.l, 0, -0.15, 0.5, H + 0.15, 0.5), fid);
      }
      for (let y = open; y < H - 1; y += 3.4) {
        LMK.put(cream, hollowParapet(ring, y - 0.3, y + 0.2, 0.55, 1.2), fid);
        LMK.put(white, hollowParapet(ring, y + 1.0, y + 1.14, 0.52, 0.09), fid);
        LMK.put(cream, hollowParapet(ring, y + 2.4, y + 3.1, 0.02, 0.6), fid);
      }
      flatRoof(fid, ring, H, { deck: rfDark, parapet: cream, units: 6 });
      const f = fit(ring), [cx, cz] = f.fr.P(0, 0);
      LMK.put(white, new THREE.ConeGeometry(6.5, 2.2, 4).rotateY(Math.PI / 4 + f.fr.ry).translate(cx, H + 1.1, cz), fid);
      for (let k = 0; k < 6; k++) parkVehicle(ctx, -1282 + k * 4.6, -975, Math.PI / 2, 0.18, 'car');
      planting(ring);
    },
    w501876683: block(6.4, { gable: rfGrey, rise: 2.4 }, { wall: white, fh: 6.4, bay: 4 }),
    w501876763: block(4, { hip: rfBrown, rise: 1.6 }, { wall: cream }),
    w501876671: block(4.2, { hip: rfRust, rise: 1.4 }, { wall: cream }),
    w496828073: block(7, { hip: rfSea, rise: 3, inset: 5 }, { wall: cream, fh: 3.5, bay: 3 }),
    w496828097: (fid, ring) => { walls(fid, ring, 7.4, { wall: cream, fh: 3.7 }); gableRoof(fid, ring, 7.4, 2.4, rfRust); },
    w501876627: (fid, ring) => shed(fid, ring, 5.2, rfOlive),
    w496828071: fid => {
      block(10.2, { units: 6, parapet: cream }, { wall: cream, fh: 3.4, bay: 4.4 })(fid, P.EXTRA.frontStrip);
      A(cream, fid, -1096, -1070, -904, -901.4, 3.2, 3.7);
      for (let x = -1095; x <= -1071; x += 4.8) A(cream, fid, x - 0.2, x + 0.2, -901.9, -901.5, -0.15, 3.2);
      block(8, { gable: rfPale, rise: 3 }, { wall: white, fh: 4, bay: 4 })(fid, P.EXTRA.oscarHall);
    },
    w313773150: (fid, ring) => {
      const H = 13.6;
      block(H, { units: 16, deck: rfPale, parapet: cream }, { wall: white, fh: 3.4, bay: 3.4 })(fid, ring);
      LMK.put(green, hollowParapet(ring, H - 1, H - 0.55, 0.12, 0.3), fid);
      /* raised skylight house on the roof */
      const sk = frame(-1036.6, -943.4, 0.076);
      LMK.put(cream, box(sk, 0, 0, H, 20, 1.3, 10), fid);
      LMK.put(glass, box(sk, 0, 0, H + 1.3, 18.6, 0.2, 8.8), fid);
      for (let u = -9.3; u <= 9.3; u += 1.55) LMK.put(steel, box(sk, u, 0, H + 1.48, 0.08, 0.08, 8.9), fid);
      /* ribbed drop-off canopy on the Tanah Abang II side */
      const [x0, x1, z0, z1] = P.EXTRA.dronkCanopy;
      for (let x = x0; x < x1 - 1; x += 2.3) A(white, fid, x, x + 1.7, z0, z1, 4.1, 4.55);
      A(cream, fid, x0, x1, z0 - 3, z0, 4.0, 4.4);
      for (const x of [x0 + 0.4, x1 - 0.4]) for (const z of [z0 + 0.5, z1 - 0.5]) C(white, fid, x, z, -0.15, 4.25, 0.24);
    },
    w496828120: block(7, { hip: rfTeal, rise: 2.8 }, { wall: white }),
    w496828143: block(6.6, { gable: rfRust, rise: 2.4 }, { wall: cream }),
    w496828182: block(9.8, { hip: rfSea, rise: 3 }, { wall: white }),
    w496828088: block(7, { hip: rfSea, rise: 2.6 }, { wall: white }),
    w496828124: block(7, { gable: rfGrey, rise: 1.8 }, { wall: white }),
    w496828159: block(10, { gable: rfGrey, rise: 1.8 }, { wall: white }),
    w496828153: (fid, ring) => {
      block(7, { units: 2, deck: rfPale }, { wall: white })(fid, ring);
      const f = fit(ring);
      for (let u = -f.L * 0.3; u <= f.L * 0.3; u += 2.6) for (const v of [-1.9, 0.1, 2.1]) {
        LMK.put(steel, box(f.fr, u, v, 7.05, 2.3, 0.35, 1.75), fid);
        LMK.put(solar, box(f.fr, u, v, 7.4, 2.2, 0.07, 1.65), fid);
      }
    },
    w496828085: block(10, { gable: rfGrey, rise: 1.8 }, { wall: white }),
    w496828177: block(10, { units: 4 }, { wall: cream }),
    w496828072: block(7, { hip: rfSea, rise: 2.4 }, { wall: white }),
  };
  const atmShop = (fid, ring) => {
    block(7.2, { units: 4, parapet: cream }, { wall: cream, fh: 3.6, bay: 4 })(fid, ring);
    A(white, fid, -1150, -1136, -909.5, -909.1, 3.3, 4.5);
    logo('bri', fid, -1146.5, 3.9, -909.05, 0, 1, 3.6, 1);
    logo('mandiri', fid, -1139.8, 3.9, -909.05, 0, 1, 3.8, 1);
    C(steel, fid, -1137, -916, 8.1, 0.35, 0.9, 0.3, 14);
    };
  /* OSM slivers inside the tower block: the tower below replaces them */
  const COVERED = ['w501876618', 'w501876692', 'w501876681', 'w501876649', 'w501876757'];

  /* ---------- 10-storey tower, curved west podium and rooftop helipad (no OSM footprint) ---------- */
  function tower(fid) {
    const FH = 3.4, H = 34;
    /* shell with punched, recessed windows on the four faces */
    const shell = ([x0, x1, z0, z1], h, y0 = 0) => {
      A(glass, fid, x0 + 0.5, x1 - 0.5, z0 + 0.5, z1 - 0.5, y0, h - 0.3);
      const floors = Math.round((h - y0) / FH);
      for (let k = 0; k <= floors; k++) {
        const y = y0 + k * FH, a = Math.max(y0, y - 0.6), b = Math.min(h, y + 1.1);
        A(white, fid, x0, x1, z1 - 0.6, z1, a, b); A(white, fid, x0, x1, z0, z0 + 0.6, a, b);
        A(white, fid, x0, x0 + 0.6, z0 + 0.6, z1 - 0.6, a, b); A(white, fid, x1 - 0.6, x1, z0 + 0.6, z1 - 0.6, a, b);
      }
      const nx = Math.max(2, Math.round((x1 - x0) / 3.6)), nz = Math.max(2, Math.round((z1 - z0) / 4));
      for (let i = 0; i <= nx; i++) {
        const x = x0 + (x1 - x0) * i / nx, a = Math.max(x0, x - 0.95), b = Math.min(x1, x + 0.95);
        A(white, fid, a, b, z1 - 0.6, z1 - 0.02, y0, h); A(white, fid, a, b, z0 + 0.02, z0 + 0.6, y0, h);
      }
      for (let i = 0; i <= nz; i++) {
        const z = z0 + (z1 - z0) * i / nz, a = Math.max(z0, z - 1.1), b = Math.min(z1, z + 1.1);
        A(white, fid, x0 + 0.02, x0 + 0.6, a, b, y0, h); A(white, fid, x1 - 0.6, x1 - 0.02, a, b, y0, h);
      }
      A(rfDark, fid, x0 + 0.6, x1 - 0.6, z0 + 0.6, z1 - 0.6, h - 0.3, h);
      A(white, fid, x0, x1, z1 - 0.3, z1, h, h + 1); A(white, fid, x0, x1, z0, z0 + 0.3, h, h + 1);
      A(white, fid, x0, x0 + 0.3, z0 + 0.3, z1 - 0.3, h, h + 1); A(white, fid, x1 - 0.3, x1, z0 + 0.3, z1 - 0.3, h, h + 1);
    };
    const { towerWest: TW, towerCore: TC, towerEast: TE } = P.EXTRA;
    shell(TW, H);
    /* east wing: blue two-storey skirt over an open parking undercroft */
    shell(TE, H, FH);
    for (let x = TE[0] + 0.4; x < TE[1]; x += 4.3) for (const z of [TE[3] - 0.4, TE[3] - 9]) A(blue, fid, x - 0.3, x + 0.3, z - 0.3, z + 0.3, -0.15, FH);
    A(blue, fid, TE[0], TE[1], TE[3] - 0.02, TE[3] + 0.12, FH, FH * 3 - 0.6);
    for (let x = TE[0] + 1.6; x < TE[1] - 1; x += 3.4) for (const y of [FH + 1, FH * 2 + 1]) A(glass, fid, x - 0.8, x + 0.8, TE[3] + 0.1, TE[3] + 0.18, y, y + 1.7);
    for (let k = 0; k < 5; k++) parkVehicle(ctx, TE[0] + 2.4 + k * 4.1, TE[3] - 3.5, Math.PI / 2, 0.18, 'car');
    shell(TC, H - 1);
    /* blue slots at the wing joints, slender blue fins framing the balcony bay */
    for (const x of [TC[0] + 1.5, TC[1] - 1.5]) {
      A(blue, fid, x - 1.6, x + 1.6, TC[3] - 0.5, TC[3] + 0.35, -0.15, H + 1.6);
      A(glassBlue, fid, x - 0.45, x + 0.45, TC[3] + 0.3, TC[3] + 0.42, 7, H - 1);
    }
    for (const x of [TC[0] + 1.5, TC[1] - 1.5]) A(blue, fid, x - 1.4, x + 1.4, TC[2] - 0.3, TC[2] + 0.4, -0.15, H + 1.2);
    for (const x of [-1220, -1215, -1210]) A(blue, fid, x - 0.22, x + 0.22, TC[3], TC[3] + 1.25, FH * 2, H + 0.6);
    for (let k = 2; k < 9; k++) {
      const y = k * FH;
      A(white, fid, -1222.5, -1207.5, TC[3], TC[3] + 1.15, y - 0.2, y);
      A(steel, fid, -1222.5, -1207.5, TC[3] + 1.06, TC[3] + 1.14, y + 0.98, y + 1.06);
      for (let x = -1222.4; x <= -1207.5; x += 0.62) A(steel, fid, x, x + 0.05, TC[3] + 1.07, TC[3] + 1.12, y, y + 1);
    }
    /* porte-cochere */
    A(white, fid, -1228.5, -1214, TC[3], -918.2, 6.1, 6.85);
    A(stone, fid, -1228.1, -1214.4, TC[3], -918.6, 5.95, 6.1);
    for (const x of [-1227.4, -1221.2, -1215.1]) C(white, fid, x, -919.5, -0.15, 6.15, 0.36, 0.32, 12);
    A(paver, fid, -1228.5, -1214, TC[3], -918.2, -0.15, 0.2);
    /* helipad on a steel frame above the roof */
    const [hx0, hx1, hz0, hz1] = [-1225, -1203, -950, -928];
    for (const x of [hx0 + 1, -1214, hx1 - 1]) for (const z of [hz0 + 1, hz1 - 1]) A(steel, fid, x - 0.22, x + 0.22, z - 0.22, z + 0.22, H - 1, 38.2);
    A(rfGreen, fid, hx0, hx1, hz0, hz1, 38.2, 38.6);
    A(steel, fid, hx0, hx1, hz1 - 0.2, hz1, 37.7, 38.2);
    const cx = (hx0 + hx1) / 2, cz = (hz0 + hz1) / 2;
    for (const [a, b, c, d] of [[-8, 8, -8, -7.6], [-8, 8, 7.6, 8], [-8, -7.6, -7.6, 7.6], [7.6, 8, -7.6, 7.6]]) A(paint, fid, cx + a, cx + b, cz + c, cz + d, 38.6, 38.63);
    LMK.put(gold, new THREE.RingGeometry(4.6, 5.2, 36).rotateX(-Math.PI / 2).translate(cx, 38.64, cz), fid);
    for (const x of [-1.9, 1.9]) A(paint, fid, cx + x - 0.45, cx + x + 0.45, cz - 2.8, cz + 2.8, 38.6, 38.64);
    A(paint, fid, cx - 1.45, cx + 1.45, cz - 0.45, cz + 0.45, 38.6, 38.64);
    for (let x = hx0 - 1; x <= hx1 + 1; x += 3) for (const z of [hz0 - 1, hz1 + 1]) A(steel, fid, x - 0.05, x + 0.05, z - 0.05, z + 0.05, 38.3, 39);
    for (const z of [hz0 - 1, hz1 + 1]) A(steel, fid, hx0 - 1, hx1 + 1, z - 0.06, z + 0.06, 38.95, 39.05);
    for (const x of [hx0 - 1, hx1 + 1]) A(steel, fid, x - 0.06, x + 0.06, hz0 - 1, hz1 + 1, 38.95, 39.05);

    /* west podium: white louvred cladding, curved street screen, blue glass slot */
    const ring = P.EXTRA.podium;
    LMK.put(glass, ext([safeInset(ring, 0.6)], -0.1, 15.6), fid);
    LMK.put(stone, hollowParapet(ring, -0.15, 0.7, 0.08, 0.7), fid);
    LMK.put(white, hollowParapet(ring, 3.6, 4.6, 0.5, 1.1), fid);
    for (let y = 5.1; y < 15.4; y += 1.3) LMK.put(white, hollowParapet(ring, y, y + 0.95, 0.04, 0.66), fid);
    LMK.put(white, hollowParapet(ring, 15.6, 17, 0.12, 0.45), fid);
    LMK.put(rfRust, ext([safeInset(ring, 0.4)], 15.5, 15.9), fid);
    const arc = [ring[3], ring[4], ring[5], ring[6], ring[0]];
    for (let i = 0; i < arc.length - 1; i++) {
      const [ax, az] = arc[i], [bx, bz] = arc[i + 1], l = Math.hypot(bx - ax, bz - az), fr = frame(ax, az, Math.atan2(bz - az, bx - ax));
      for (let s = 0.4; s < l; s += 1.5) LMK.put(white, box(fr, s, 0, 4.6, 0.16, 11.2, 1.1), fid);
    }
    A(glassBlue, fid, -1253, -1250.4, -921.05, -920.85, 4.8, 15.4);
    for (let x = -1270; x <= -1250; x += 3.8) C(white, fid, x, -921.2, -0.15, 3.9, 0.2);
    text(blue, fid, 'TK PERSADA', -1262, 9.3, -920.75, 0, 1, 1.5, 14);
    /* school boards and banner on the street fence, green direction sign on the kerb (Street View Apr 2025) */
    for (const [x, w, mat, str] of [[-1258, 3, white, 'TK PERSADA TANAH ABANG'], [-1250, 3, white, 'KB PERSADA TANAH ABANG'], [-1254, 4.4, blue, 'PENERIMAAN PESERTA DIDIK BARU']]) {
      const z = P.fenceZ(x) + 0.3, y = mat === blue ? 0.9 : 2.5;
      A(mat, fid, x - w / 2, x + w / 2, z, z + 0.1, y, y + 1.3);
      text(mat === blue ? white : black, fid, str, x, y + 0.65, z + 0.11, 0, 1, 0.3, w - 0.3);
    }
    const sz = P.tanahAbangZ(-1266) - 5.2;
    C(steel, -1, -1266, sz, -0.1, 4.2, 0.08);
    A(green, -1, -1267.6, -1264.4, sz, sz + 0.08, 3.5, 5.3);
    text(white, -1, 'HARMONI', -1266, 4.75, sz + 0.09, 0, 1, 0.4, 2.8);
    text(white, -1, 'TANAH ABANG', -1266, 4.0, sz + 0.09, 0, 1, 0.34, 2.8);
    planting(ring);
  }

  /* ---------- halls and sheds that OSM lacks ---------- */
  function extraBuildings(fid) {
    block(7.4, { hip: rfTeal, rise: 3, inset: 9 }, { wall: cream, fh: 3.7 })(fid, P.EXTRA.poolHall);
    block(3.4, { hip: rfDark, rise: 1.1 }, { wall: white })(fid, P.EXTRA.utility);
    atmShop(fid, P.EXTRA.atmShop);
    const E = P.EXTRA;
    block(10.4, { units: 10, parapet: cream }, { wall: cream, fh: 3.4 })(fid, E.northBlock);
    C(steel, fid, -1192.6, -1117.5, 10.4, 1.7, 1.5, 1.5, 16);
    C(steel, fid, -1199, -1124.5, 10.4, 9, 0.12, 0.05);
    for (const y of [15, 17.6]) A(white, fid, -1199.6, -1198.4, -1124.6, -1124.4, y, y + 1.1);
    block(6.6, { hip: rfRed, rise: 3.2, inset: 6 }, { wall: cream, fh: 3.3 })(fid, E.redHouse);
    block(4, { gable: rfPale, rise: 1.1 }, { wall: white, fh: 4 })(fid, E.whiteLong);
    block(6.8, { units: 4 }, { wall: cream })(fid, E.greyBlock);
    block(3.6, { gable: rfPale, rise: 0.9 }, { wall: white, fh: 3.6 })(fid, E.messAnnex);
    block(3.8, { gable: rfPale, rise: 1.7 }, { wall: white, fh: 3.8, bay: 3 })(fid, E.calistHouse);
    block(3.4, { hip: rfGrey, rise: 0.9 }, { wall: cream, fh: 3.4 })(fid, E.lowShed);
    const hall = P.EXTRA.hall;
    LMK.put(glass, ext([safeInset(hall, 0.6)], 5.6, 8.4), fid);
    LMK.put(cream, hollowParapet(hall, -0.15, 6, 0, 0.7), fid);
    LMK.put(cream, hollowParapet(hall, 8.2, 9.6, 0.02, 0.72), fid);
    for (const e of edges(hall, 3)) {
      const n = Math.max(1, Math.round(e.l / 4.6));
      for (let k = 0; k <= n; k++) LMK.put(white, box(e.fr, (k / n) * e.l, 0, -0.15, 0.55, 9.6, 0.9), fid);
    }
    LMK.put(rfGrey, ext([hall], 9.6, 9.95), fid);
    for (const x of [-1227, -1216, -1205]) A(rfDark, fid, x - 0.45, x + 0.45, -1062, -1033, 9.95, 10.5);
    for (let x = -1231; x <= -1201; x += 2.5) A(steel, fid, x, x + 0.09, -1064, -1031, 9.95, 10.03);
    planting(hall);

    for (const [a, b] of P.EXTRA.sheds) {
      const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), px = -dz / l * 3.1, pz = dx / l * 3.1;
      const ring = [[a[0] + px, a[1] + pz], [b[0] + px, b[1] + pz], [b[0] - px, b[1] - pz], [a[0] - px, a[1] - pz]];
      shed(fid, ring, 3.6, white);
      const fr = frame(a[0], a[1], Math.atan2(dz, dx));
      LMK.put(green, box(fr, l / 2, 3.35, 3.2, l, 0.35, 0.12), fid);
      for (let u = 4; u < l - 3; u += 8.5) truck(fid, ...fr.P(u, 0), Math.atan2(dz, dx));
    }
  }
  const truck = (fid, x, z, a) => {
    const fr = frame(x, z, a);
    LMK.put(olive, box(fr, 2.2, 0, 0.75, 1.7, 1.55, 2.25), fid);
    LMK.put(glass, box(fr, 3.0, 0, 1.55, 0.14, 0.65, 2.05), fid);
    LMK.put(olive, box(fr, -0.9, 0, 0.95, 4.1, 1.75, 2.35), fid);
    for (const u of [-2.2, -0.6, 2.2]) for (const v of [-1.1, 1.1]) LMK.put(black, box(fr, u, v, 0.18, 0.9, 0.9, 0.34), fid);
  };
  const bike = (fid, x, z) => {
    A(hash(x, z) < 0.5 ? black : red, fid, x - 0.18, x + 0.18, z - 0.75, z + 0.75, 0.45, 0.95);
    for (const dz of [-0.7, 0.7]) A(black, fid, x - 0.07, x + 0.07, z + dz - 0.3, z + dz + 0.3, 0.16, 0.76);
  };

  /* ---------- grounds ---------- */
  function parade(fid) {
    LMK.put(yard, ext([P.GROUND], -0.14, 0.15), fid);
    LMK.put(turf, ext([P.GROVE], -0.12, 0.17), fid);
    LMK.put(asphalt, ext([P.PARADE], -0.12, 0.19), fid);
    for (const e of edges(P.PARADE, 2)) LMK.put(paint, box(e.fr, e.l / 2, 0, 0.19, e.l, 0.012, 0.22), fid);
    for (let z = -1046; z <= -1014; z += 8) for (let x = -1136; x <= -1104; x += 4) A(paint, fid, x, x + 1.2, z, z + 0.14, 0.19, 0.202);
    const { x, z } = P.HELIPAD_MARK;
    for (const [a, b, c, d] of [[-5, 5, -5.5, -5], [-5, 5, 5, 5.5], [-5, -4.5, -5, 5], [4.5, 5, -5, 5], [-2.4, -1.7, -3, 3], [1.7, 2.4, -3, 3], [-1.7, 1.7, -0.35, 0.35]])
      A(paint, fid, x + a, x + b, z + c, z + d, 0.19, 0.204);
    /* flagpole and reviewing stand on the west side */
    C(steel, fid, -1143, -1037, 0.19, 17, 0.14, 0.07);
    A(flagRed, fid, -1142.9, -1139.8, -1037.04, -1036.96, 16, 17);
    A(paint, fid, -1142.9, -1139.8, -1037.04, -1036.96, 15, 16);
    A(paver, fid, -1146, -1141.5, -1033, -1025, -0.12, 1);
    A(red, fid, -1145.6, -1141.9, -1032.6, -1025.4, 1, 1.08);
    A(white, fid, -1146.4, -1141.2, -1033.4, -1024.6, 4, 4.3);
    for (const pz of [-1032.8, -1025.2]) C(steel, fid, -1145.8, pz, 1, 3, 0.1);
    for (let k = 0; k < 7; k++) parkVehicle(ctx, -1102 + k * 4.4, -1005.5, Math.PI / 2, 0.21, 'mpvLux', [0.04, 0.045, 0.055]);
  }

  function swimmingPool(fid) {
    const [x0, x1, z0, z1] = P.POOL.water, [X0, X1, Z0, Z1] = P.POOL.deck;
    A(poolRim, fid, X0, x0, Z0, Z1, -0.12, 0.45); A(poolRim, fid, x1, X1, Z0, Z1, -0.12, 0.45);
    A(poolRim, fid, x0, x1, Z0, z0, -0.12, 0.45); A(poolRim, fid, x0, x1, z1, Z1, -0.12, 0.45);
    A(pool, fid, x0, x1, z0, z1, -0.12, 0.34);
    for (let k = 1; k < 5; k++) {
      const x = x0 + (x1 - x0) * k / 5;
      for (let z = z0 + 0.4; z < z1 - 0.4; z += 0.8) A(k % 2 ? flagRed : paint, fid, x - 0.07, x + 0.07, z, z + 0.45, 0.34, 0.4);
    }
    for (let k = 0; k < 5; k++) { const x = x0 + (x1 - x0) * (k + 0.5) / 5; A(blue, fid, x - 0.35, x + 0.35, z0 - 0.75, z0 - 0.1, 0.45, 0.9); }
    for (const x of [x0 + 0.1, x1 - 0.1]) for (const z of [z1 - 2, z1 - 1.4]) C(steel, fid, x, z, 0.34, 1.1, 0.045);
    for (let x = X0 + 2.5; x < X1 - 1.5; x += 3.6) {
      A(white, fid, x - 0.35, x + 0.35, z1 + 0.25, z1 + 1.45, 0.45, 0.75);
      C(steel, fid, x + 0.9, z1 + 0.8, 0.45, 2.1, 0.04);
      LMK.put(flagRed, new THREE.ConeGeometry(1.25, 0.45, 8).translate(x + 0.9, 2.75, z1 + 0.8), fid);
    }
    for (let z = Z0; z <= Z1; z += 1.8) A(steel, fid, X1 - 0.1, X1, z, z + 0.08, 0.45, 1.6);
    A(steel, fid, X1 - 0.1, X1, Z0, Z1, 1.55, 1.63);
  }

  function fences(fid) {
    const run = (at, from, to, gaps, pt) => {
      const gapped = t => gaps.some(([a, b]) => t > a && t < b);
      for (let t = from; t < to - 0.1; t += 3.2) {
        const t1 = Math.min(to, t + 3.2), mid = (t + t1) / 2;
        if (gapped(mid)) continue;
        const a = pt(t, at(t)), b = pt(t1, at(t1)), l = Math.hypot(b[0] - a[0], b[1] - a[1]), fr = frame(a[0], a[1], Math.atan2(b[1] - a[1], b[0] - a[0]));
        LMK.put(white, box(fr, l / 2, 0, -0.15, l, 0.85, 0.3), fid);
        LMK.put(white, box(fr, 0, 0, -0.15, 0.55, 2.85, 0.55), fid);
        LMK.put(stone, box(fr, 0, 0, 2.7, 0.7, 0.2, 0.7), fid);
        for (const y of [1.0, 2.25]) LMK.put(black, box(fr, l / 2, 0, y, l - 0.55, 0.09, 0.09), fid);
        for (let s = 0.55; s < l - 0.3; s += 0.32) {
          LMK.put(black, box(fr, s, 0, 0.7, 0.055, 1.8, 0.055), fid);
          LMK.put(gold, box(fr, s, 0, 2.5, 0.08, 0.18, 0.08), fid);
        }
        const [mx, mz] = fr.P(l / 2, 0);
        if (Math.round((t - from) / 3.2) % 2 === 0) LMK.put(steel, new THREE.CylinderGeometry(0.46, 0.46, 0.14, 16).rotateX(Math.PI / 2).rotateY(fr.ry).translate(mx, 1.65, mz), fid);
      }
    };
    const WF = P.WEST_FENCE, SF = P.SOUTH_FENCE;
    run(P.fenceX, WF.z0, WF.z1, WF.gaps, (z, x) => [x, z]);
    run(P.fenceZ, SF.x0, SF.x1, SF.gaps, (x, z) => [x, z]);
    /* hedge and shade trees just inside both street fences */
    for (let x = SF.x0 + 3; x < SF.x1; x += 1.9) if (!SF.gaps.some(([a, b]) => x > a - 1 && x < b + 1)) shrub(x, P.fenceZ(x) - 1, 0.85, hash(x, 1) < 0.3 ? PUCUK_MERAH : undefined);
    for (let z = WF.z0 + 3; z < WF.z1; z += 1.9) if (!WF.gaps.some(([a, b]) => z > a - 1 && z < b + 1)) shrub(P.fenceX(z) + 1, z, 0.85);
    for (let x = SF.x0 + 6, i = 0; x < SF.x1; x += 9, i++) if (!SF.gaps.some(([a, b]) => x > a - 3 && x < b + 3)) tree(x, P.fenceZ(x) - 2.4, ['ketapang_tier', 'glodokan', 'ketapang_tier', 'tabebuya'][i % 4], 0.92);
    for (let z = WF.z0 + 5, i = 0; z < WF.z1; z += 8.5, i++) if (!WF.gaps.some(([a, b]) => z > a - 3 && z < b + 3)) tree(P.fenceX(z) + 3, z, ['ketapang_tier', 'tabebuya_yel', 'palem'][i % 3], 0.9);
    /* north sidewalk of Jl. Tanah Abang II: striped pavers, tactile strip, black-white kerb */
    for (let x = -1290; x < -1072; x += 2.4) {
      const z = P.tanahAbangZ(x) - 6.4, odd = Math.round(x / 2.4) & 1;
      A(odd ? paver : paverRed, -1, x, x + 2.4, z - 1.5, z + 1.6, -0.12, 0.23);
      A(gold, -1, x, x + 2.4, z - 0.15, z + 0.15, 0.23, 0.245);
      A(odd ? paint : black, -1, x + 0.6, x + 1.8, z + 1.6, z + 1.9, -0.1, 0.34);
    }
  }

  function gate(fid) {
    const { x, z, span } = P.GATE, half = span / 2;
    for (const s of [-1, 1]) {
      A(stone, fid, x - 1, x + 1, z + s * half - 1, z + s * half + 1, -0.15, 1.4);
      A(white, fid, x - 0.8, x + 0.8, z + s * half - 0.8, z + s * half + 0.8, 1.4, 5.8);
      logo('garuda-pancasila', fid, x - 0.82, 3.3, z + s * half, -1, 0, 1.1, 1.2);
    }
    /* arched lintel carrying the command name */
    for (let k = 0; k < 14; k++) {
      const z0 = z - half - 0.8 + k * (span + 1.6) / 14, z1 = z0 + (span + 1.6) / 14, rise = 1.1 * Math.sin(Math.PI * (k + 0.5) / 14);
      A(white, fid, x - 0.6, x + 0.6, z0, z1, 4.6 + rise, 7 + rise);
      A(black, fid, x - 0.72, x + 0.72, z0, z1, 7 + rise, 7.25 + rise);
    }
    text(black, fid, 'MARKAS KOMANDO', x - 0.62, 6.75, z, -1, 0, 0.62, 7);
    text(black, fid, 'PASUKAN PENGAMANAN PRESIDEN', x - 0.62, 5.95, z, -1, 0, 0.55, 8.6);
    logo('garuda-pancasila', fid, x - 0.75, 8.85, z, -1, 0, 1.3, 1.4);
    for (let dz = -half + 1; dz <= half - 1; dz += 0.28) A(black, fid, x - 0.04, x + 0.04, z + dz, z + dz + 0.07, 0.3, 2.9);
    for (const y of [0.5, 2.6]) A(black, fid, x - 0.07, x + 0.07, z - half + 0.8, z + half - 0.8, y, y + 0.14);
    A(glass, fid, x + 3, x + 5.6, z + half + 0.6, z + half + 3.2, 0.9, 2.8);
    A(white, fid, x + 3, x + 5.6, z + half + 0.6, z + half + 3.2, -0.15, 0.9);
    A(rfSage, fid, x + 2.6, x + 6, z + half + 0.2, z + half + 3.6, 2.8, 3.15);
    for (const [vx, vz] of [[x + 6, z - 8], [x + 6, z + 14]]) parkVehicle(ctx, vx, vz, Math.PI, 0.2, 'patwal');
    for (const s of [-1, 1]) for (const d of [2.5, 4.5]) tree(x + 3, z + s * (half + d), 'palem', 0.95);
  }

  function masts(fid) {
    for (const [x, z, h] of P.MASTS) {
      const seg = 3, n = Math.round(h / seg);
      for (let k = 0; k < n; k++) {
        const y = k * h / n, r = 1.5 - 1.1 * k / n, r1 = 1.5 - 1.1 * (k + 1) / n, mat = k % 2 ? paint : flagRed;
        for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          const leg = new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(x + sx * r, y, z + sz * r), new THREE.Vector3(x + sx * r1, y + h / n, z + sz * r1)), 1, 0.07, 4);
          LMK.put(mat, leg, fid);
        }
        for (const [a, b] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) {
          const brace = new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(x + a[0] * r, y, z + a[1] * r), new THREE.Vector3(x + b[0] * r1, y + h / n, z + b[1] * r1)), 1, 0.035, 3);
          LMK.put(mat, brace, fid);
        }
      }
      C(steel, fid, x, z, h, 3, 0.05);
      for (const y of [h - 1.5, h - 4]) for (const a of [0, 2.1, 4.2]) A(white, fid, x + Math.cos(a) * 0.55 - 0.14, x + Math.cos(a) * 0.55 + 0.14, z + Math.sin(a) * 0.55 - 0.14, z + Math.sin(a) * 0.55 + 0.14, y, y + 1.3);
    }
  }

  /* kampung mural wall on the Enclek XIV edge of the compound, with benches and pots */
  function mural(fid) {
    const { x0, x1, z: [z0, z1] } = P.MURAL, l = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(z1 - z0, x1 - x0), fr = frame(x0, z0, a);
    for (let k = 0, u = 0; u < l - 0.1; k++, u += 5.5) {
      const w = Math.min(5.5, l - u);
      LMK.put(k % 3 === 0 ? muralPink : k % 3 === 1 ? muralBlue : white, box(fr, u + w / 2, 0, -0.15, w, 2.35, 0.25), fid);
      for (let s = 0.8; s < w; s += 1.5) { const [bx, bz] = fr.P(u + s, -0.14); LMK.put(leaf, new THREE.CircleGeometry(0.7, 10, 0, Math.PI).rotateY(fr.ry + Math.PI).translate(bx, 0.2, bz), fid); }
    }
    LMK.put(stone, box(fr, l / 2, 0, 2.2, l, 0.12, 0.34), fid);
    const [tx, tz] = fr.P(l / 2, -0.14);
    text(white, fid, 'KEBERSIHAN DAN KEINDAHAN', tx, 1.75, tz, Math.sin(a), -Math.cos(a), 0.42, 9);
    for (let u = 4; u < l - 3; u += 9) {
      LMK.put(timber, box(fr, u, -0.75, 0.55, 2.2, 0.12, 0.45), fid);
      for (const d of [-0.9, 0.9]) LMK.put(timber, box(fr, u + d, -0.75, 0, 0.12, 0.55, 0.4), fid);
      for (const d of [2, 2.8]) { const [px, pz] = fr.P(u + d, -0.6); C(rfBrown, fid, px, pz, 0, 0.45, 0.22, 0.3); shrub(px, pz, 0.55, undefined, 0.45); }
    }
  }

  function vegetation(fid) {
    const species = ['ketapang_tier', 'ketapang_tier', 'ketapang_tier', 'glodokan', 'angsana', 'glodokan', 'palem', 'tabebuya'];
    for (const [x0, x1, z0, z1] of P.CANOPY) for (let x = x0; x <= x1; x += 4.8) for (let z = z0; z <= z1; z += 4.8) {
      const jx = x + (hash(x, z) - 0.5) * 2.6, jz = z + (hash(z, x) - 0.5) * 2.6;
      tree(jx, jz, species[Math.floor(hash(jx, jz) * species.length)], 0.9 + hash(jz, jx) * 0.35);
    }
    for (let x = -1146; x < -1050; x += 4.4) for (let z = -996; z < -956; z += 4.4) if (inPoly(x, z, P.GROVE)) shrub(x + hash(x, z) * 2, z + hash(z, x) * 2, 0.8 + hash(x, z) * 0.5);
    for (let z = -1058; z <= -1022; z += 4.6) { tree(-1152.5, z, z % 9.2 < 4.6 ? 'glodokan' : 'ketapang_tier', 0.85); shrub(-1154.5, z + 2, 0.9); }
    for (let x = -1140; x <= -1060; x += 11) tree(x, -1001 + (x + 1140) * 0.02, 'palem', 0.9);
    for (let x = -1274; x <= -1192; x += 9) tree(x, -962, x % 18 ? 'ketapang_tier' : 'glodokan', 0.85);
    for (let x = -1232; x <= -1200; x += 6) { tree(x, -1022, 'glodokan', 0.8); shrub(x + 3, -1022.5, 1); }
    /* shade trees wherever the paved compound is not built on, as dense as the satellite view */
    for (let x = -1294; x < -940; x += 8.2) for (let z = -1108; z < -912; z += 8.2) {
      const jx = x + (hash(x, z) - 0.5) * 5, jz = z + (hash(z, x) - 0.5) * 5;
      if (hash(jx, jz) > 0.62 || !inPoly(jx, jz, P.GROUND) || inPoly(jx, jz, P.GROVE) || ctx.inBld?.(jx, jz, 3.2)) continue;
      tree(jx, jz, species[Math.floor(hash(jz, jx) * species.length)], 0.78 + hash(jx + 1, jz) * 0.3);
      shrub(jx - 1.8, jz + 1.4, 0.9);
    }
    /* calisthenics bars in the grove */
    for (let k = 0; k < 5; k++) {
      const x = -1108 + k * 3.4, z = -953, h = 1.9 + (k % 3) * 0.35;
      for (const dx of [0, 1.8]) C(steel, fid, x + dx, z, 0, h, 0.06);
      A(gold, fid, x, x + 1.8, z - 0.04, z + 0.04, h - 0.08, h);
    }
    A(rfDark, fid, -1111, -1090, -955.5, -950.5, -0.14, 0.14);
  }

  return {
    ids: [...Object.keys(BUILDINGS), ...COVERED],
    build() {
      (ctx.CUSTOM_NO_TREE_RECTS ||= []).push(...P.NO_TREE_RECTS);
      (ctx.CUSTOM_STERILE_RECTS ||= []).push([-1296, -1000, -1118, -901], [-1224, -1147, -1134, -1103]);
      for (const [id, fn] of Object.entries(BUILDINGS)) { const b = getB(id); if (b) fn(b.fid, P.RING[id] || b.ring); }
      anchorFid = getB('w501876618')?.fid ?? -1;
      tower(anchorFid);
      extraBuildings(anchorFid);
      parade(anchorFid);
      swimmingPool(anchorFid);
      fences(anchorFid);
      gate(anchorFid);
      masts(anchorFid);
      mural(anchorFid);
      vegetation(anchorFid);
      for (let x = -1090; x <= -1076; x += 1.1) bike(anchorFid, x, -902.5 - 4);
    },
  };
}
