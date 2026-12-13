import { clipAxis } from '../ground-lattice.js';
import { computeWallAlignedOBB, offR, PLINTH_EMBED_Y, ringSignedArea, safeInset, strutBetween } from '../arch/tectonic-kernel.js';

/*
 * SCBD Park Lot 8 ≠ Fairgrounds Lot 14. Reviewed 2026-12-13.
 * VERIFIED: w228375706 + n12467064586 (SESA at west), w123422055 + w497634254
 * (Fairgrounds / west service drive). https://bengkelspace.id/about_us and
 * https://www.bottegaristorante.net/contact-us confirm both Lot 14 tenants.
 * https://www.google.com/maps/@-6.226478,106.807290,130m/data=!3m1!1e3
 * Terracotta hip + north service strip. NOT an inventory of rooftop amenities.
 * INFERRED: architectural module widths and heights, directory at common entry;
 * no reliable source for Bengkel's exact doorway or an exterior billboard.
 */

// Eastway service lane runs through the western edge of the mapped envelope.
// Keep the narrower apron open, not occupied by a plinth or roof-support posts.
export function fairgroundsPlan(ring) {
  const body = clipAxis(ring, 0, -2266.4, 1);
  const inner = safeInset(body, 0.65) || body;
  const west = clipAxis(inner, 0, -2249.4, -1);
  const east = clipAxis(inner, 0, -2248.9, 1);
  const main = clipAxis(east, 1, 4706.0, 1);
  const north = clipAxis(east, 1, 4705.6, -1);
  return { body, west, main, north };
}

function edgeFacing(ctx, ring, nx, nz) {
  const sign = Math.sign(ringSignedArea(ring));
  let best, score = 0;
  for (const e of ctx.LK.edges(ring)) {
    const align = (e.n[0] * nx + e.n[1] * nz) * sign;
    if (align < 0.85 || align * e.l <= score) continue;
    score = align * e.l;
    best = ctx.LK.frame((e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2,
      Math.atan2(-e.n[0] * sign, e.n[1] * sign));
  }
  return best;
}

// Low eaves cap the wall ring. The matching slab under each slope closes
// the soffit, and every raised hip cap actually meets the same apex.
function tiledRoof(ctx, fid, footprint, eave, rise, shift, ridgeMat) {
  if (footprint.length < 3) return;
  const { LMK, ext, matTerra, LK } = ctx;
  const { boxCx, boxCz, len } = computeWallAlignedOBB(footprint);
  const apex = [boxCx + shift * len, eave + rise, boxCz];
  LMK.put(ridgeMat, ext([footprint], eave - 0.24, eave), fid);
  const faces = [];
  for (let i = 0; i < footprint.length; i++) {
    const [x, z] = footprint[i], [bx, bz] = footprint[(i + 1) % footprint.length];
    const a = [x, eave, z], b = [bx, eave, bz];
    faces.push(a, b, apex);
    const [px, pz] = footprint[(i + footprint.length - 1) % footprint.length];
    // Ignore intermediate survey points on a straight wall.
    if (Math.abs((x - px) * (bz - z) - (z - pz) * (bx - x)) > 4) {
      LMK.put(ridgeMat, strutBetween(a, apex, 0.31, 0.33), fid);
    }
  }
  LMK.put(matTerra, LK.tris(faces), fid);
}

export function buildFairgrounds(ctx, H, M, { fid, ring }, northTenant) {
  const { LMK, ext, box, matAndesite } = ctx;
  const { matScbdDark: frame, matScbdWhite: pale, mat3DWhite, mat3DGold, hollowRimMiter, recessedShell, putFrame3DText } = H;
  const { body, main, west, north } = fairgroundsPlan(ring);
  const put = (mat, geo) => LMK.put(mat, geo, fid);
  put(matAndesite, ext([body], PLINTH_EMBED_Y, 0.21));
  recessedShell(body, 0.2, 4.12, frame, M.glass, fid, {
    recess: 0.94, baseH: 0.12, topBand: 0.42, spandrels: false, finSpacing: 5.4, finMat: M.wood, finThick: 0.3, finProj: 1.01,
  });
  put(M.wood, ext([offR(body, 0.45)], 4.03, 4.36));
  put(frame, hollowRimMiter(body, 4.34, 4.55, 0.38, 0.21));
  put(frame, hollowRimMiter(body, 5.29, 5.4, 0.38, 0.16));
  const outside = -Math.sign(ringSignedArea(body));
  for (const e of ctx.LK.edges(body, 1.0)) {
    const count = Math.ceil(e.l / 2.75);
    for (let i = 0; i < count; i++) {
      const [x, z] = e.fr.P(i * e.l / count, 0.29 * outside);
      put(frame, ctx.cyl(x, z, 4.35, 1.04, 0.065, 0.065, 5));
    }
  }
  const floor = safeInset(body, 1.65) || body;
  recessedShell(floor, 4.34, 8.24, frame, M.glass, fid, {
    recess: 0.58, baseH: 0.18, topBand: 0.7, spandrels: false, finSpacing: 5, finMat: frame, finThick: 0.22,
  });
  put(frame, ext([offR(body, 0.48)], 8.11, 8.52));
  tiledRoof(ctx, fid, main, 8.71, 3.55, 0.075, M.brick);
  tiledRoof(ctx, fid, west, 8.68, 1.68, 0.05, M.brick);
  const rear = safeInset(north, 0.55);
  if (rear) {
    put(matAndesite, ext([north], 8.47, 8.86));
    put(frame, hollowRimMiter(north, 8.83, 9.12, 0, 0.22));
    const annex = clipAxis(rear, 0, -2205, 1);
    if (annex.length > 2) put(pale, ext([annex], 8.84, 9.37));
  }
  const n = edgeFacing(ctx, body, 0, -1);
  if (!n) return;
  // Bottega and a single shared directory, not 3 copies around the block.
  put(frame, box(n, -12.5, 0.94, 3.56, 15.1, 0.4, 3.78));
  put(M.wood, box(n, -12.5, 2.72, 3.92, 15.15, 1.41, 0.23));
  putFrame3DText(n, -12.5, 2.85, 4.18, 1, northTenant, 0.95, 0.17, mat3DGold, fid);
  put(frame, box(n, 10, 1.36, 3.47, 17.5, 0.39, 4.6));
  put(frame, box(n, 10, 3.54, 3.73, 17.54, 2.34, 0.32));
  putFrame3DText(n, 10, 3.72, 4.83, 1, 'FAIRGROUNDS', 0.93, 0.16, mat3DWhite, fid);
  putFrame3DText(n, 10, 3.72, 3.97, 1, 'BENGKEL SPACE', 0.59, 0.12, mat3DWhite, fid);
  for (const du of [2, 18]) {
    put(frame, box(n, du, 2.96, PLINTH_EMBED_Y, 0.28, 3.68, 0.33));
    put(M.wood, box(n, du, 3.15, 0.19, 0.25, 3.35, 0.10));
  }
  put(matAndesite, box(n, 10, 1.84, PLINTH_EMBED_Y, 17.34, 0.345, 3.73));
  put(M.warm, box(n, 10, 3.34, 3.39, 15.65, 0.11, 0.11));
}

/*
 * https://jihd.co.id/storage/filemanager/JIHD%20-%20AR%20%26%20SR%202025%20-%20WEB.pdf#page=68
 * https://mediaindonesia.com/ekonomi/628794/sesa-organic-market-hadirkan-produk-organik-untuk-penuhi-konsumen
 * https://ameblo.jp/eriko-spis-mix/entry-12829872125.html (SESA storefront)
 * https://www.google.com/maps/@-6.228289,106.809789,175m/data=!3m1!1e3
 * https://reset-social-club.sab.id/about (covered activities in Lot 8).
 * VERIFIED: SESA west (n12467064586), commercial + recreation at Lot 8.
 * INFERRED: working subdivisions within one legacy outline, roof levels, shared
 * entrance opposite the north promenade, shutter bays on the south service lane.
 * Exact gym/club tenancy by bay unknown; no invented brands on the other doors.
 */

export function lot8Plan(ring) {
  const site = computeWallAlignedOBB(ring);
  const along = (x, z) => (x - site.cx) * site.u[0] + (z - site.cz) * site.u[1];
  // Pair of existing footway endpoints w777631607 + w557560308.
  const walk = (along(-1972.5, 4902) + along(-1964, 4902.5)) / 2;
  const sesa = (-2015.5 - site.cx) * site.v[0] + (4938 - site.cz) * site.v[1];
  const { u0, u1, v0, v1 } = site;
  // Leave a service reveal beside the adjoining w528667325 south-west corner.
  const wings = [
    { role: 'market', left: u0 + 2.2, right: walk - 6.4, front: v0 + 1.55, back: v1 - 1.85, h: 7.1 },
    { role: 'link', left: walk - 6.4, right: walk + 6.4, front: v0 + 4.5, back: v1 - 4.3, h: 5.85 },
    { role: 'hall', left: walk + 6.4, right: u1 - 1.72, front: v0 + 1.64, back: v1 - 1.6, h: 8.55 },
  ];
  return { site, walk, sesa, wings };
}

export function buildLot8(ctx, H, M, { fid, ring }) {
  const { LMK, LK, ext, box, matAndesite } = ctx;
  const { matScbdDark: steel, matScbdWhite: ivory, matScbdSilver: silver, mat3DWhite, putFrame3DText, hollowRimMiter } = H;
  const { site, walk, sesa, wings } = lot8Plan(ring);
  const put = (mat, geo) => LMK.put(mat, geo, fid);
  const member = (mat, f, u, v, y, w, h, d) => put(mat, box(f, u, v, y, w, h, d));
  const base = LK.frame(site.cx, site.cz, site.a);
  const face = (u, v, turn) => LK.frame(...site.P(u, v), site.a + turn * Math.PI / 2);
  const shell = safeInset(ring, 0.46);
  if (shell) put(matAndesite, ext([shell], PLINTH_EMBED_Y, 0.185));

  // All shop fronts have a recessed body and an occupied five-metre rhythm.
  // The chord is solid except at the central cut-in, so no full-length false
  // arcade or fake two-storey glass curtain on the service side.
  for (const wing of wings) {
    const { role, left, right, front, back, h } = wing;
    const w = right - left, u = (left + right) / 2;
    const isLink = role === 'link', isMarket = role === 'market';
    const fascia = isLink ? M.wood : isMarket ? steel : M.brick;
    const outline = LK.rect(base, left + 0.05, right - 0.05, front, back);
    put(M.glass, ext([LK.rect(base, left + (isMarket ? 0.78 : 0.02),
      right - (role === 'hall' ? 0.78 : 0.02), front + 0.78, back - 0.63)], 0.17, 4.41));
    put(fascia, ext([outline], 4.36, h - 0.25));
    put(steel, ext([offR(outline, 0.035)], h - 0.29, h));
    put(fascia, hollowRimMiter(outline, h - 0.03, h + 0.47, 0, 0.24));
    put(steel, hollowRimMiter(outline, h + 0.44, h + 0.54, 0.042, 0.31));
    if (isLink) {
      for (const x of [left, right]) member(steel, base, x, (front + back) / 2, 0.18, 0.17, h - 0.19, back - front);
      continue;
    }

    const n = face(u, front, 2), s = face(u, back, 0);
    member(M.wood, n, 0, 0.14, 3.69, w - 0.2, 0.32, 2.04);
    member(steel, n, 0, 1.15, 3.71, w - 0.16, 0.37, 0.19);
    member(M.warm, n, 0, 0.85, 3.61, w - 0.52, 0.1, 0.12);
    member(steel, n, 0, -0.07, 4.08, w - 0.2, 0.38, 1.48);
    const bays = Math.round(w / (isMarket ? 5.7 : 7.0)), bay = (w - 0.62) / bays;
    for (let i = 0; i <= bays; i++) {
      const x = i * bay - (w - 0.62) / 2;
      member(isMarket ? M.wood : ivory, n, x, -0.26, 0.17, 0.38, 4.33, 1.11);
      if (i < bays) {
        member(steel, n, x + bay / 2, -0.69, 0.22, 0.11, 3.52, 0.22);
        if (!isMarket) {
          member(steel, n, x + bay / 2, 0.04, 5.03, bay - 0.6, 2.3, 0.15);
          for (let j = 0; j < 3; j++) member(M.brick, n, x + bay / 2, 0.2, 5.39 + j * 0.69, bay - 0.46, 0.19, 0.32);
        }
      }
    }

    // Non-public elevation. Keep the south-west neighbour and doorway clear.
    member(matAndesite, s, 0, -0.31, 0.18, w - 0.26, 4.25, 0.71);
    for (const x of (isMarket ? [w * 0.28] : [-w * 0.22, -w * 0.06])) {
      member(steel, s, x, 0.11, 0.19, 5.32, 3.95, 0.26);
      for (let j = 0; j < 6; j++) member(matAndesite, s, x, 0.28, 0.46 + j * 0.52, 4.84, 0.43, 0.14);
      member(steel, s, x, 0.79, 4.08, 5.95, 0.26, 1.86);
      for (const side of [-1, 1]) member(ivory, s, x + 2.29 * side, 0.82, 0.15, 0.22, 0.98, 0.24);
    }

    // Distinct inset roof fields supported by the plate below. The east
    // recreation hall has two high bays with narrow daylight strips; the
    // west market a lower metal roof and a screened service recess.
    const gap = isMarket ? 3.7 : 1.3;
    const stop = back - (isMarket ? 9.9 : 3.4);
    const mid = left + w * (isMarket ? 0.62 : 0.5);
    const d = stop - front - 2.1, v = stop - d / 2;
    for (const [a, b] of [[left + 2.1, mid - gap / 2], [mid + gap / 2, right - 2.1]]) {
      const span = b - a, x = (a + b) / 2;
      const rise = isMarket ? (a < mid ? 0.64 : 0.33) : 1.0;
      member(steel, base, x, v, h - 0.04, span, rise, d);
      member(isMarket ? M.metal : M.roof, base, x, v, h + rise - 0.08, span + 0.18, 0.21, d + 0.18);
      for (let q = a + 2.4; q < b - 0.8; q += 3.22) {
        member(isMarket ? M.roof : matAndesite, base, q, v, h + rise + 0.11, 0.1, 0.085, d - 0.36);
      }
      if (!isMarket) {
        member(steel, base, x, v, h + 1.1, 2.12, 0.29, d - 4.4);
        member(M.metal, base, x, v, h + 1.36, 1.82, 0.12, d - 4.74);
      }
    }
    if (isMarket) {
      const run = LK.rect(base, left + 3, left + 19, back - 8.6, back - 2.5);
      put(matAndesite, hollowRimMiter(run, h - 0.05, h + 1.1, 0, 0.18));
      for (let i = 0; i < 4; i++) {
        const x = left + 5.7 + i * 3.48;
        member(steel, base, x, back - 5.55, h - 0.02, 2.58, 0.22, 3.1);
        member(silver, base, x, back - 5.55, h + 0.18, 2.37, 0.95, 2.73);
        put(steel, ctx.cyl(...base.P(x, back - 5.55), h + 1.11, 0.13, 0.81, 0.83, 10));
      }
    }
  }

  const [market, link, hall] = wings;
  const west = face(market.left, sesa, 1), east = face(hall.right, 0, -1);
  const porch = face(walk, link.front, 2);
  // The west recessed shutter wall switches to glass at the market doorway.
  for (const sign of [-1, 1]) {
    for (let j = 0; j < 5; j++) {
      const u = sign * (7.7 + j * 4.96);
      member(M.wood, west, u, -0.29, 0.17, 0.32, 4.28, 1.08);
      member(steel, east, u, -0.26, 0.17, 0.41, 4.32, 1.22);
      member(M.brick, east, u, 0.2, 4.37, 0.38, 4.32, 0.49);
    }
    member(steel, west, sign * 6.2, 0.55, 0.17, 0.43, 3.95, 0.42);
    member(steel, porch, sign * 5.95, 1.4, 0.18, 0.47, 4.24, 0.52);
    member(M.wood, east, sign * 4.95, 0.2, 0.185, 0.52, 4.16, 0.59);
    for (const door of [west, porch, east]) {
      member(steel, door, sign * 2.7, -0.59, 0.19, 0.22, 3.25, 0.52);
      member(silver, door, sign * 0.22, -0.69, 1.08, 0.07, 1.1, 0.22);
    }
  }
  for (const door of [west, porch, east]) {
    member(steel, door, 0, -0.59, 3.32, 5.56, 0.19, 0.52);
    member(steel, door, 0, -0.68, 0.19, 0.14, 3.24, 0.23);
  }
  member(steel, east, 0, 0.43, 3.68, 13.2, 0.41, 2.52);
  member(M.wood, east, 0, 1.63, 3.74, 13.22, 0.42, 0.18);
  member(M.wood, porch, 0, 1.45, 3.99, 12.65, 0.35, 4.55);
  member(steel, porch, 0, 3.59, 4.1, 12.62, 1.62, 0.42);
  putFrame3DText(porch, 0, 3.82, 4.43, 1, 'SCBD PARK', 0.99, 0.15, mat3DWhite, fid);
  member(M.metal, west, 0, 0.77, 3.89, 21.6, 0.35, 3.18);
  member(steel, west, 0, 2.21, 4.05, 21.65, 2.18, 0.32);
  for (let i = -17; i <= 17; i++) member(M.roof, west, i * 0.6, 2.38, 4.15, 0.155, 2, 0.12);
  putFrame3DText(west, 0, 2.48, 4.64, 1, 'SESA', 1.18, 0.19, mat3DWhite, fid);
  member(M.warm, west, 0, 2.03, 3.79, 15.2, 0.11, 0.14);
}
