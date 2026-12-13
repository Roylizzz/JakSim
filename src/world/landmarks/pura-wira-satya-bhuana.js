import * as THREE from 'three';
import * as P from './pura-site-plan.js';
import { put3DText, measure3DText } from './text-3d.js';

/* Pura Agung Wira Satya Bhuana: walled yard, Kori Agung, Padmasana, two bales, statues and the tile-roofed hall on OSM w1567013670
   (layout in pura-site-plan.js). Only the yard uses the street frame; the tiled hall remains on its OSM vertices. */
export function createPuraWiraSatyaBhuana(ctx) {
  const { LMK, box, cyl, ext, edges, archSolidPBR, archGlassPBR, lbGlow, matSolar } = ctx;
  const { frame, hip, polyLimasan } = ctx.LK;
  const solid = (color, key, roughness = 0.7, metalness = 0.05) =>
    archSolidPBR(new THREE.MeshStandardMaterial({ color, roughness, metalness }), key, { scale: 0.4, wetK: 0.24, floodK: 0.55 });
  const brick = solid(0xb4532e, 'prBrick', 0.82), paras = solid(0x8d8c88, 'prParas', 0.86), lava = solid(0x2b2a2c, 'prLava', 0.84);
  const ochre = solid(0xd9a43f, 'prOchre', 0.8), base = solid(0x5a3b2b, 'prBase', 0.85), gold = solid(0xdca834, 'prGold', 0.34, 0.6);
  const ijuk = solid(0x262322, 'prIjuk', 0.96), tile = solid(0x9a4a35, 'prTile', 0.78), hallTile = solid(0x7a3f2e, 'prHallTile', 0.8);
  const timber = solid(0x6b2f22, 'prTimber', 0.7), whiteTile = solid(0xe8e4dc, 'prWhiteTile', 0.5), cloth = solid(0xe2b32a, 'prCloth', 0.9);
  const pebble = solid(0xa9a79f, 'prPebble', 0.9), disc = solid(0xd2cfc6, 'prDisc', 0.9), lawn = solid(0x4f8a3a, 'prLawn', 0.95);
  const stair = solid(0xa4473b, 'prStair', 0.8), cream = solid(0xe7dcc2, 'prCream', 0.7), plaque = solid(0xc9ccd0, 'prPlaque', 0.4, 0.15);
  const frameRed = solid(0x6a3a2c, 'prFrameRed', 0.8), door = solid(0xb98a2a, 'prDoor', 0.45, 0.35), letter = solid(0x8a6a1e, 'prLetter', 0.4, 0.4);
  const glass = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x2c3a44, roughness: 0.08, metalness: 0.15 }), 'prGlass', { floorH: 3.2, bayW: 1.6, envBoost: 1.3, nightLit: 0.8 });
  const M = new THREE.Matrix4().makeRotationY(-P.YAW).setPosition(P.ORIGIN.x, 0, P.ORIGIN.z);
  const put = (mat, geom, fid) => LMK.put(mat, geom.applyMatrix4(M), fid);
  const F = frame(0, 0, 0);
  /* court-local box from x/z/y extents */
  const B = (mat, fid, x0, x1, z0, z1, y0, y1) => put(mat, box(F, (x0 + x1) / 2, (z0 + z1) / 2, y0, x1 - x0, y1 - y0, z1 - z0), fid);
  const sphere = (mat, fid, x, y, z, r, sy = 1) => put(mat, new THREE.SphereGeometry(r, 12, 8).scale(1, sy, 1).translate(x, y, z), fid);

  /* walled yard: lawn, pebble paths with mosaic discs, ochre penyengker wall on a dark plinth */
  function yard(fid) {
    const C = P.COURT;
    B(lawn, fid, C.x0, C.x1, C.z0, C.z1, -0.14, 0.03);
    for (const p of P.PATHS) B(pebble, fid, p.x0, p.x1, p.z0, p.z1, 0.0, 0.06);
    for (const [x, z] of P.PEBBLE_DISCS) put(disc, cyl(x, z, 0.05, 0.03, 0.32, 0.32, 14), fid);
    const wall = (x0, x1, z0, z1) => {
      B(base, fid, x0, x1, z0, z1, -0.12, 0.85);
      B(ochre, fid, x0 + 0.02, x1 - 0.02, z0 + 0.02, z1 - 0.02, 0.85, 2.05);
      B(paras, fid, x0 - 0.1, x1 + 0.1, z0 - 0.1, z1 + 0.1, 2.05, 2.25);
    };
    // Leave the foreground lawn open to the path. The photographed street boundary
    // already exists in the adjacent streetscape; a second front wall cuts it off.
    const t = 0.28;
    wall(C.x0, C.x1, C.z0 - t, C.z0);
    wall(C.x0 + 1.6, C.x1, C.z1, C.z1 + t);
    wall(C.x1, C.x1 + t, C.z0, C.z1);
    for (const [x, z] of P.LAMPS) {
      put(lava, cyl(x, z, 0, 2.5, 0.07, 0.05, 8), fid);
      put(lbGlow, new THREE.SphereGeometry(0.2, 10, 8).translate(x, 2.72, z), fid);
    }
  }

  /* Kori Agung: red-brick gate with a stepped tower, gilded door, red-tile stair and two stone guardians */
  function kori(fid) {
    const { x: cx, z: cz } = P.KORI, hw = P.KORI.width / 2, hd = P.KORI.depth / 2;
    B(paras, fid, cx - hd - 0.1, cx + hd + 0.1, cz - hw - 0.1, cz + hw + 0.1, -0.12, 0.55);
    for (const s of [-1, 1]) {
      const z0 = s < 0 ? cz - hw : cz + 0.75, z1 = s < 0 ? cz - 0.75 : cz + hw;
      B(brick, fid, cx - hd + 0.2, cx + hd - 0.2, z0, z1, 0.55, 3.3);
      B(paras, fid, cx - hd + 0.05, cx + hd - 0.05, z0 - 0.1, z1 + 0.1, 3.3, 3.5);
      for (let k = 0; k < 3; k++) {
        const zc = (z0 + z1) / 2 + (k - 1) * 0.55;
        B(paras, fid, cx - hd + 0.08, cx - hd + 0.22, zc - 0.22, zc + 0.22, 1.0 + k * 0.7, 1.45 + k * 0.7);
      }
      const wz0 = s < 0 ? P.COURT.z0 : cz + hw, wz1 = s < 0 ? cz - hw : P.COURT.z1;
      B(ochre, fid, cx - 0.4, cx + 0.4, wz0, wz1, 0.85, 2.05);
      B(base, fid, cx - 0.4, cx + 0.4, wz0, wz1, -0.12, 0.85);
      B(paras, fid, cx - 0.5, cx + 0.5, wz0, wz1, 2.05, 2.25);
      /* apit lawang: stepped brick wing either side of the gate */
      for (let k = 0; k < 3; k++) {
        const lo = s < 0 ? cz - hw - 0.55 * (k + 1) : cz + hw + 0.55 * k, hi = s < 0 ? cz - hw - 0.55 * k : cz + hw + 0.55 * (k + 1);
        B(brick, fid, cx - 0.6, cx + 0.6, lo, hi, 0.55, 2.1 - k * 0.28);
        B(paras, fid, cx - 0.66, cx + 0.66, lo, hi, 2.1 - k * 0.28, 2.2 - k * 0.28);
      }
    }
    B(brick, fid, cx - hd + 0.2, cx + hd - 0.2, cz - 0.75, cz + 0.75, 2.9, 3.3);
    B(door, fid, cx - 0.2, cx + 0.2, cz - 0.68, cz + 0.68, 0.55, 2.9);
    for (const dz of [-0.45, 0, 0.45]) B(letter, fid, cx - 0.24, cx - 0.185, cz + dz - 0.12, cz + dz + 0.12, 0.8, 2.7);
    // A continuous lintel supports the stepped head; dark cap mouldings frame the staircase.
    B(lava, fid, cx - hd, cx + hd, cz - hw, cz + hw, 3.3, 3.5);
    const tiers = [[4.2, 2.3, 0.8], [3.5, 1.95, 0.8], [2.85, 1.65, 0.8], [2.2, 1.4, 0.7], [1.6, 1.1, 0.7]];
    let y = 3.5;
    for (const [w, d, h] of tiers) {
      B(brick, fid, cx - d / 2, cx + d / 2, cz - w / 2, cz + w / 2, y, y + h);
      B(lava, fid, cx - d / 2 - 0.12, cx + d / 2 + 0.12, cz - w / 2 - 0.12, cz + w / 2 + 0.12, y + h, y + h + 0.16);
      for (const side of [-1, 1]) {
        const tip = cz + side * (w / 2 - 0.06);
        B(lava, fid, cx - d / 2 - 0.08, cx - d / 2 + 0.22, tip - 0.14, tip + 0.14, y + h + 0.16, y + h + 0.36);
      }
      for (const s of [-1, 1]) B(paras, fid, cx - d / 2 - 0.1, cx - d / 2 + 0.05, cz + s * (w / 2 - 0.35) - 0.2, cz + s * (w / 2 - 0.35) + 0.2, y + 0.15, y + h - 0.1);
      y += h + 0.16;
    }
    B(lava, fid, cx - 0.45, cx + 0.45, cz - 0.45, cz + 0.45, y, y + 0.9);
    put(gold, cyl(cx, cz, y + 0.9, 0.9, 0.16, 0.03, 8), fid);
    for (let k = 0; k < P.STEPS; k++) B(stair, fid, cx - hd - 0.1 - P.TREAD * (k + 1), cx - hd - 0.1 - P.TREAD * k, cz - 0.85, cz + 0.85, -0.1, 0.5 - 0.1 * k);
    for (const s of [-1, 1]) {
      const sx = cx - hd - 0.75, sz = cz + s * 1.35;
      B(brick, fid, sx - 0.38, sx + 0.38, sz - 0.38, sz + 0.38, -0.1, 0.8);
      B(paras, fid, sx - 0.44, sx + 0.44, sz - 0.44, sz + 0.44, 0.8, 0.92);
      put(paras, cyl(sx, sz, 0.92, 1.0, 0.3, 0.24, 8), fid);
      sphere(paras, fid, sx, 2.1, sz, 0.23);
      B(paras, fid, sx - 0.4, sx - 0.24, sz - 0.07, sz + 0.07, 0.95, 2.0);
    }
  }

  /* Padmasana: tall black volcanic-stone tower behind the Kori Agung */
  function padmasana(fid) {
    const { x: cx, z: cz } = P.PADMASANA;
    const tiers = [[3.0, 2.6, 0.9], [2.6, 2.2, 0.6], [2.3, 1.9, 0.75], [2.0, 1.65, 0.75], [1.7, 1.4, 0.75], [1.45, 1.2, 0.6]];
    let y = -0.12;
    for (const [w, d, h] of tiers) {
      B(lava, fid, cx - d / 2, cx + d / 2, cz - w / 2, cz + w / 2, y, y + h);
      B(paras, fid, cx - d / 2 - 0.06, cx + d / 2 + 0.06, cz - w / 2 - 0.06, cz + w / 2 + 0.06, y + h - 0.1, y + h + 0.06);
      y += h + 0.06;
    }
    B(lava, fid, cx + 0.2, cx + 0.7, cz - 0.95, cz + 0.95, y, y + 1.9);
    B(gold, fid, cx + 0.14, cx + 0.22, cz - 0.55, cz + 0.55, y + 0.5, y + 1.5);
    B(lava, fid, cx - 0.5, cx + 0.5, cz - 0.8, cz + 0.8, y, y + 0.35);
    y += 1.9;
    for (const [w, d, h] of [[1.3, 0.9, 0.5], [0.95, 0.7, 0.45], [0.6, 0.5, 0.4]]) {
      B(lava, fid, cx + 0.2 - d / 2 + 0.25, cx + 0.2 + d / 2 + 0.25, cz - w / 2, cz + w / 2, y, y + h);
      y += h;
    }
    put(gold, cyl(cx + 0.45, cz, y, 0.8, 0.12, 0.02, 8), fid);
  }

  /* Bale Peliksari: black batur, four timber posts, steep black ijuk roof */
  function peliksari(fid) {
    const { x: cx, z: cz, size: s } = P.PELIKSARI, h = s / 2;
    B(lava, fid, cx - h, cx + h, cz - h, cz + h, -0.12, 0.45);
    B(lava, fid, cx - h + 0.25, cx + h - 0.25, cz - h + 0.25, cz + h - 0.25, 0.45, 0.9);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      B(timber, fid, cx + sx * (h - 0.5) - 0.12, cx + sx * (h - 0.5) + 0.12, cz + sz * (h - 0.5) - 0.12, cz + sz * (h - 0.5) + 0.12, 0.9, 3.1);
      B(paras, fid, cx + sx * (h - 0.35) - 0.2, cx + sx * (h - 0.35) + 0.2, cz + sz * (h - 0.35) - 0.2, cz + sz * (h - 0.35) + 0.2, 0.45, 0.9);
    }
    B(gold, fid, cx - h + 0.3, cx + h - 0.3, cz - h + 0.3, cz + h - 0.3, 3.1, 3.4);
    put(ijuk, hip(F, cx - h - 0.55, cx + h + 0.55, cz - h - 0.55, cz + h + 0.55, 3.4, 5.5), fid);
    put(gold, cyl(cx, cz, 5.4, 0.9, 0.12, 0.02, 8), fid);
  }

  /* Bale Pawedan: white-tiled platform, brick columns, yellow drapes, red clay-tile roof */
  function pawedan(fid) {
    const { x: cx, z: cz, lenX: lx, lenZ: lz } = P.PAWEDAN, hx = lx / 2, hz = lz / 2;
    B(lava, fid, cx - hx, cx + hx, cz - hz, cz + hz, -0.12, 0.7);
    B(whiteTile, fid, cx - hx + 0.12, cx + hx - 0.12, cz - hz + 0.12, cz + hz - 0.12, 0.7, 0.76);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(brick, fid, cx + sx * (hx - 0.55) - 0.18, cx + sx * (hx - 0.55) + 0.18, cz + sz * (hz - 0.5) - 0.18, cz + sz * (hz - 0.5) + 0.18, 0.76, 3.0);
    B(frameRed, fid, cx - hx + 0.2, cx + hx - 0.2, cz - hz + 0.2, cz + hz - 0.2, 3.0, 3.28);
    for (const sz of [-1, 1]) B(cloth, fid, cx - hx + 0.9, cx + hx - 0.9, cz + sz * (hz - 0.52) - 0.04, cz + sz * (hz - 0.52) + 0.04, 2.35, 3.0);
    B(cloth, fid, cx - 1.0, cx + 1.0, cz - 0.6, cz + 0.6, 0.76, 1.2);
    put(tile, hip(F, cx - hx - 0.55, cx + hx + 0.55, cz - hz - 0.55, cz + hz + 0.55, 3.28, 5.3), fid);
    put(frameRed, hip(F, cx - hx - 0.6, cx + hx + 0.6, cz - hz - 0.6, cz + hz + 0.6, 3.2, 3.32), fid);
  }

  /* Ganesha on a black pedestal under a gold umbrella, and the prasasti plaque beside the stair */
  function statues(fid) {
    const { x: gx, z: gz } = P.GANESHA;
    B(lava, fid, gx - 0.75, gx + 0.75, gz - 0.75, gz + 0.75, -0.1, 0.3);
    B(lava, fid, gx - 0.55, gx + 0.55, gz - 0.55, gz + 0.55, 0.3, 1.0);
    B(lava, fid, gx - 0.65, gx + 0.65, gz - 0.65, gz + 0.65, 1.0, 1.12);
    put(lava, cyl(gx, gz, 1.12, 0.85, 0.4, 0.3, 8), fid);
    sphere(lava, fid, gx, 2.2, gz, 0.27);
    B(whiteTile, fid, gx - 0.45, gx + 0.45, gz - 0.45, gz + 0.45, 1.12, 1.5);
    B(cloth, fid, gx - 0.46, gx + 0.46, gz - 0.46, gz + 0.46, 1.5, 1.75);
    put(gold, cyl(gx, gz, 2.5, 0.07, 0.02, 0.02, 6), fid);
    put(gold, new THREE.ConeGeometry(0.7, 0.35, 10).translate(gx, 3.1, gz), fid);
    put(gold, cyl(gx, gz, 1.75, 1.35, 0.025, 0.025, 6), fid);
    const { x: px, z: pz } = P.PRASASTI;
    B(paras, fid, px - 0.3, px + 0.3, pz - 0.62, pz + 0.62, -0.1, 0.5);
    B(frameRed, fid, px - 0.2, px + 0.24, pz - 0.58, pz + 0.58, 0.5, 1.3);
    B(plaque, fid, px - 0.26, px - 0.18, pz - 0.46, pz + 0.46, 0.62, 1.2);
    const w = measure3DText(P.TEXT.line1, 0.06, 0.14), ch = w > 0.9 ? 0.06 * 0.9 / w : 0.06;
    { const [wx, wz] = P.world(px - 0.27, pz); put3DText(LMK, letter, P.TEXT.line1, wx, 1.02, wz, ...P.FRONT, ch, 0.015, fid, 0.14, 0.06); }
  }

  /* the tile-roofed hall on the OSM footprint: cream walls, dark glazing band, clay-tile hip, PV panels on the north slope */
  function hall(fid, ring, scaleR) {
    const H = 3.6, eave = 0.5, inset = 3.0, rise = 3.3;
    LMK.put(paras, ext([scaleR(ring, 1.012)], -0.15, 0.7), fid);
    LMK.put(cream, ext([ring], 0.7, 1.2), fid);
    LMK.put(cream, ext([ring], 3.0, H - 0.35), fid);
    // Inferred bay rhythm. Recess the glazing between supporting piers, rather than
    // wrapping one projecting dark slab around the entire OSM footprint.
    LMK.put(glass, ext([scaleR(ring, 0.972)], 1.2, 3.0), fid);
    const sides = edges(ring, 4);
    for (const e of sides) {
      const bays = Math.max(2, Math.round(e.l / 2.8));
      for (let i = 0; i <= bays; i++) {
        const u = 0.15 + (e.l - 0.3) * i / bays;
        LMK.put(cream, box(e.fr, u, 0.12, 1.2, 0.3, 1.8, 0.42), fid);
      }
      LMK.put(frameRed, box(e.fr, e.l / 2, 0, 1.12, e.l, 0.08, 0.22), fid);
    }
    LMK.put(cream, ext([scaleR(ring, 1.024)], H - 0.35, H + 0.1), fid);
    LMK.put(hallTile, polyLimasan(ring, H + 0.1, rise, eave, inset, 4), fid);
    const north = sides.filter(e => e.n[1] < -0.6).sort((a, b) => b.l - a.l)[0];
    if (north) {
      /* Local chord of the limasan slope: inset is measured from the overhanging eave, not from the wall. */
      const run = inset / 2, d = run - eave, height = rise * (run / inset) ** 0.88;
      const slope = Math.atan(0.88 * height / run), o = north.fr.P3(0, 0, 0), eu = north.fr.P3(1, 0, 0), ev = north.fr.P3(0, 1, 0);
      const U = new THREE.Vector3(eu[0] - o[0], 0, eu[2] - o[2]).normalize();
      const V = new THREE.Vector3(ev[0] - o[0], 0, ev[2] - o[2]).normalize();
      if (V.x * north.n[0] + V.z * north.n[1] > 0) V.negate();
      const Y = new THREE.Vector3(0, 1, 0);
      const S = V.clone().multiplyScalar(Math.cos(slope)).addScaledVector(Y, Math.sin(slope));
      const N = V.clone().multiplyScalar(-Math.sin(slope)).addScaledVector(Y, Math.cos(slope));
      if (new THREE.Vector3().crossVectors(U, N).dot(S) < 0) U.negate();
      const yc = H + 0.1 + height + 0.055;
      for (let t = 2.4; t + 2.8 < north.l - 1.2; t += 3.2) {
        const c = new THREE.Vector3(o[0], 0, o[2]).addScaledVector(U.dot(new THREE.Vector3(eu[0] - o[0], 0, eu[2] - o[2])) >= 0 ? U : U.clone().negate(), t + 1.4).addScaledVector(V, d);
        const m = new THREE.Matrix4().makeBasis(U, N, S).setPosition(c.x, yc, c.z);
        LMK.put(matSolar, new THREE.BoxGeometry(2.8, 0.07, 2.2).applyMatrix4(m), fid);
      }
    }
  }

  return {
    main({ fid, ring, scaleR }) {
      yard(fid); kori(fid); padmasana(fid); peliksari(fid); pawedan(fid); statues(fid); hall(fid, ring, scaleR);
      const rect = P.worldRect(P.COURT, 1);
      (ctx.CUSTOM_NO_TREE_RECTS ||= []).push(rect);
      (ctx.CUSTOM_STERILE_RECTS ||= []).push(rect);
      const trees = (ctx.state.EXTRA_TREES ||= []);
      for (const [x, z, sp, sc] of P.TREES) { const [wx, wz] = P.world(x, z); trees.push([wx, wz, sp, sc, 0, 2]); }
    },
  };
}
