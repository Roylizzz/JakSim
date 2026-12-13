import * as THREE from 'three';
import { put3DText, put3DTextOnRing, put3DStandingSign, measure3DText, mk3DChannelMat } from './text-3d.js';
import { putRecessedFacadeRing, buildAnchoredPorteCochere, buildCorporateMonolithTotem, buildLouveredMepYard, createArchPoolWaterMat } from './tectonic-grammar.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { getRoadCorridorIntel } from '../road-corridor-intel.js';
import { HOTEL_SITES, hotelFrontage, hotelArrival, neighbourBlocker, clipRingU } from './hotel-sites-plan.js';

const WALL = { mint: 0xa6d6cc, salmon: 0xd99a7c, granitePink: 0x9a7a6c, white: 0xf1eee6, cream: 0xe6dcc6, sand: 0xcdbb9b, beige: 0xd9cdb5, grey: 0x9aa0a6, slate: 0x5d646c, charcoal: 0x3b3e43, terracotta: 0xa8573a, brown: 0x6b4a36 };
const GLASS = { blue: 0x2f5f86, teal: 0x2d6b6f, bronze: 0x5a4632, grey: 0x3a4148, green: 0x35574a, dark: 0x22282e, silver: 0x6d7a86 };
const MODE = { punched: 'framed', ribbon: 'ribbon', curtain: 'ribbon', loggia: 'loggia' };

/** Researched hotel sites for one bundle region ('central' | 'south'); plan and evidence in hotel-sites-plan.js. */
export function initHotelSites(ctx, region) {
  const roads = getRoadCorridorIntel(ctx);
  if (!roads) return;
  const names = new Map();
  for (const it of ctx.ROADS || []) { const r = it.r || it; if (r.id) names.set(r.id, r.n || ''); }
  const kit = hotelKit(ctx);
  for (const s of HOTEL_SITES) {
    if (s.region !== region) continue;
    for (const part of s.parts || []) ctx.addDet(part.id, ({ fid, ring }) => kit.part(s, part, ring, fid));
    ctx.addDet(s.id, ({ fid, ring }) => {
      const own = new Set([s.id, ...(s.parts || []).map(p => p.id), ...(s.near || [])]);
      const c = centroid(ring);
      const blocked = neighbourBlocker(ctx.REC?.b, ctx.pts2, c, own);
      const front = hotelFrontage(ring, roads, { road: s.road ? new RegExp(s.road, 'i') : null, nameOf: id => names.get(id), blocked });
      const arrival = front && s.arrival !== false ? hotelArrival(front, roads, { blocked, entryAt: s.entryAt ?? 0.5, porte: s.porte !== false, totem: !!s.totem, flags: s.flags ?? 3, gate: s.gate || null }) : null;
      ctx.hotelSites = ctx.hotelSites || new Map();
      ctx.hotelSites.set(s.id, { front, arrival });
      kit.hotel(s, ring, fid, front, arrival);
    });
  }
}

function centroid(ring) { let x = 0, z = 0; for (const p of ring) { x += p[0] / ring.length; z += p[1] / ring.length; } return [x, z]; }
function inRing(x, z, p) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, zi] = p[i], [xj, zj] = p[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; }
  return c;
}

export function hotelKit(ctx) {
  const { LMK, LK, archSolidPBR, archGlassPBR, patch, rep, w1PO, matLeafD, matLeafL, matTerra } = ctx;
  const { frame, box, cyl, ext, edges, safeInset, offR, hollowParapet, safeRoofBox, dominantWallAngle, polyLimasan } = LK;
  const cache = new Map();
  const memo = (k, make) => cache.get(k) || (cache.set(k, make()), cache.get(k));
  const solid = (hex, rough = 0.6, metal = 0.04, scale = 0.4, wetK = 0.24) => memo('s' + hex + rough + metal,
    () => archSolidPBR(new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: metal }), 'htl' + hex.toString(16), { scale, wetK }));
  const glass = (hex, floorH, bayW) => memo('g' + hex + floorH + bayW,
    () => archGlassPBR(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.07, metalness: 0.18, ...w1PO }), 'htlGlass' + hex.toString(16), { floorH, bayW, envBoost: 1.5, nightLit: 1.5 }));
  const letters = hex => memo('l' + hex, () => mk3DChannelMat(patch, rep, 'htlSign' + hex.toString(16), hex, 'vec3(1.15, 1.1, 1.0)', { metalness: 0.55, roughness: 0.32, dayGlow: 0.04, nightGlow: 1.1 }));
  const M = {
    granite: solid(0x2a2a2d, 0.28, 0.1), paver: solid(0xb9ae9c, 0.86, 0.02, 0.5, 0.32), kerb: solid(0xd9d6cf, 0.7),
    roof: solid(0x8d9196, 0.84, 0.02), steel: solid(0x2a2c30, 0.4, 0.55), metal: solid(0xb8bcc2, 0.32, 0.7),
    teak: solid(0x7b4f2e, 0.66), tile: solid(0x2b8aa3, 0.3), cushion: solid(0xf3f0e8, 0.9, 0), planter: solid(0x6e6a64, 0.82),
    soil: solid(0x3d2f24, 0.95, 0), railGlass: glass(0x9fb4bf, 1.1, 1.2), flagRed: solid(0xc8102e, 0.8, 0), flagWhite: solid(0xf4f4f2, 0.8, 0),
    yellow: solid(0xe2b81f, 0.62), tile: matTerra || solid(0xa4553a, 0.8, 0.02),
  };
  const water = createArchPoolWaterMat(ctx);
  const leaf = [matLeafD, matLeafL];
  const UP = new THREE.Vector3(0, 1, 0);

  function palette(s) {
    const t = s.tower || {};
    return {
      wall: solid(WALL[t.wall] ?? WALL.white, 0.6), trim: solid(WALL[t.trim] ?? WALL.grey, 0.5, 0.08),
      glass: glass(GLASS[t.glass] ?? GLASS.grey, s.floorH || 3.2, t.bayW || 3.6),
      accent: t.accent ? solid(WALL[t.accent] ?? t.accent, 0.5, 0.1) : null,
      brand: solid(s.sign?.hex ?? 0xffffff, 0.45, 0.1),
    };
  }

  /* Upper floors: projecting slab, glass balustrade, steel cap rail and party walls on each bay line. */
  function balconies(ring, cx, cz, y0, y1, floorH, spec, P, fid, frontN) {
    const d = spec.d ?? 1.3, bayW = spec.bayW ?? 3.6;
    const list = edges(ring, 6).map(e => {
      const mx = (e.a[0] + e.b[0]) / 2, mz = (e.a[1] + e.b[1]) / 2;
      const s = (mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0 ? 1 : -1;
      return { e, out: [e.n[0] * s, e.n[1] * s], sgn: s * 1 };
    });
    const maxL = Math.max(...list.map(x => x.e.l));
    const pick = ({ e, out }) => {
      const f = frontN ? out[0] * frontN[0] + out[1] * frontN[1] : 0;
      switch (spec.faces) {
        case 'front': return f > 0.7;
        case 'back': return f < -0.7;
        case 'frontback': return Math.abs(f) > 0.7;
        case 'long': return e.l >= maxL * 0.6;
        case 'all': return true;
        default: return false;
      }
    };
    for (const it of list.filter(pick)) {
      const { e } = it;
      const vs = e.n[0] * it.out[0] + e.n[1] * it.out[1] > 0 ? 1 : -1;
      const L = e.l - 1.6, uc = e.l / 2, nB = Math.max(1, Math.round(L / bayW));
      for (let y = y0; y < y1 - floorH * 0.6; y += floorH) {
        LMK.put(P.wall, box(e.fr, uc, vs * d / 2, y - 0.2, L, 0.2, d), fid);
        LMK.put(M.railGlass, box(e.fr, uc, vs * (d - 0.06), y, L, 1.02, 0.03), fid);
        LMK.put(M.metal, box(e.fr, uc, vs * (d - 0.06), y + 1.02, L, 0.06, 0.08), fid);
        for (let k = 0; k <= nB; k++) LMK.put(P.trim, box(e.fr, uc - L / 2 + k * L / nB, vs * d / 2, y, 0.14, floorH - 0.2, d), fid);
      }
    }
  }

  function rooftopPool(rb, y, fid, opts = {}) {
    const f = frame(rb.cx, rb.cz, rb.ang);
    const L = Math.min(rb.pw - 3, opts.L ?? 16), W = Math.min(rb.pd - 3.2, opts.W ?? 6);
    if (L < 5 || W < 2.4) return false;
    const u = opts.u ?? 0;
    LMK.put(M.teak, box(f, u, 0, y, Math.min(rb.pw, L + 4.4), 0.12, Math.min(rb.pd, W + 3.4)), fid);
    LMK.put(M.kerb, box(f, u, 0, y + 0.12, L + 0.9, 0.32, W + 0.9), fid);
    LMK.put(M.tile, box(f, u, 0, y + 0.13, L, 0.25, W), fid);
    LMK.put(water, box(f, u, 0, y + 0.36, L - 0.1, 0.04, W - 0.1), fid);
    for (let k = 0; k < Math.floor(L / 3); k++) {
      const lu = u - L / 2 + 1.5 + k * 3, lv = W / 2 + 1.25;
      if (Math.abs(lv) + 0.6 > rb.pd / 2) break;
      LMK.put(M.teak, box(f, lu, lv, y + 0.12, 0.8, 0.28, 1.9), fid);
      LMK.put(M.cushion, box(f, lu, lv + 0.1, y + 0.4, 0.74, 0.1, 1.5), fid);
    }
    return true;
  }

  function roofProgramme(s, tR, H, fid, P, roofY) {
    const rb = safeRoofBox(tR, { margin: 1.8 });
    LMK.put(M.roof, ext([safeInset(tR, 0.35)], roofY - 0.3, roofY + 0.02), fid);
    if (!rb) return;
    const f = frame(rb.cx, rb.cz, rb.ang);
    const r = s.roof || {};
    const accessible = r.pool || r.bar || r.garden;
    let uFree = -rb.pw / 2;
    if (r.helipad && rb.pw >= 16 && rb.pd >= 16) {
      const [hx, hz] = f.P(0, 0);
      LMK.put(M.steel, cyl(hx, hz, roofY, 1.2, 6.6, 6.6, 24), fid);
      LMK.put(M.roof, cyl(hx, hz, roofY + 1.2, 0.2, 7.4, 7.4, 32), fid);
      LMK.put(M.yellow, cyl(hx, hz, roofY + 1.4, 0.03, 6.9, 6.9, 32), fid);
      LMK.put(M.roof, cyl(hx, hz, roofY + 1.42, 0.03, 6.5, 6.5, 32), fid);
      for (const sg of [-1, 1]) LMK.put(M.flagWhite, box(f, sg * 1.4, 0, roofY + 1.45, 0.6, 0.03, 4.4), fid);
      LMK.put(M.flagWhite, box(f, 0, 0, roofY + 1.45, 2.3, 0.03, 0.6), fid);
      return;
    }
    const mepW = Math.min(12, rb.pw * (accessible ? 0.32 : 0.55));
    if (mepW >= 4) {
      buildLouveredMepYard(LMK, LK, f, { u: rb.pw / 2 - mepW / 2, v: 0, yRoof: roofY, w: mepW, d: Math.min(9, rb.pd - 1), h: 3.2, nFans: Math.max(1, Math.round(mepW / 4)) },
        { wall: P.trim, metal: M.metal, dark: M.steel, steel: M.steel, glass: M.railGlass, roof: M.roof }, fid);
      uFree = -rb.pw / 2;
    }
    const deckL = rb.pw - mepW - 1.2;
    if (r.pool) rooftopPool({ ...rb, pw: deckL, cx: f.P(uFree + deckL / 2, 0)[0], cz: f.P(uFree + deckL / 2, 0)[1] }, roofY, fid, { L: r.poolL ?? 14, W: r.poolW ?? 5 });
    if (r.bar && deckL > 8) {
      const bu = uFree + Math.min(5, deckL * 0.3), bw = Math.min(9, deckL * 0.45), bd = Math.min(7, rb.pd - 1.5);
      for (const cu of [-1, 1]) for (const cv of [-1, 1]) LMK.put(M.steel, box(f, bu + cu * (bw / 2 - 0.2), cv * (bd / 2 - 0.2), roofY, 0.18, 3.0, 0.18), fid);
      for (let k = 0; k <= Math.floor(bw / 0.6); k++) LMK.put(M.teak, box(f, bu - bw / 2 + k * 0.6, 0, roofY + 3.0, 0.1, 0.22, bd), fid);
      LMK.put(M.granite, box(f, bu, -bd / 2 + 1.0, roofY, bw * 0.7, 1.1, 0.7), fid);
    }
    if (r.garden) {
      for (const sv of [-1, 1]) {
        const pu = uFree + deckL / 2, pv = sv * (rb.pd / 2 - 0.6);
        LMK.put(M.planter, box(f, pu, pv, roofY, deckL * 0.8, 0.7, 0.9), fid);
        LMK.put(leaf[sv > 0 ? 0 : 1], box(f, pu, pv, roofY + 0.7, deckL * 0.78, 0.55, 0.8), fid);
      }
    }
    if (accessible) {
      const rail = safeInset(tR, 0.55);
      for (const e of edges(rail, 1.5)) {
        const mx = (e.a[0] + e.b[0]) / 2, mz = (e.a[1] + e.b[1]) / 2;
        LMK.put(M.railGlass, box(e.fr, e.l / 2, 0, roofY + 1.15, e.l, 1.1, 0.03), fid);
        void mx; void mz;
      }
    }
  }

  function crownSign(s, tR, cx, cz, dir, y, h, fid) {
    const sg = s.sign;
    if (!sg?.text) return null;
    const mat = letters(sg.hex ?? 0xffffff);
    const charH = Math.min(sg.charH ?? 2.6, h * 0.72);
    const dirs = sg.face === 'both' ? [dir, [-dir[0], -dir[1]]] : sg.face === 'back' ? [[-dir[0], -dir[1]]] : [dir];
    let first = null;
    for (const d of dirs) {
      const r = put3DTextOnRing(LMK, edges, mat, sg.text, tR, cx, cz, d[0], d[1], y + (h - charH) / 2, charH, Math.max(0.22, charH * 0.14), fid, { minL: 8, maxFrac: 0.72, wallOff: 0.03, embed: 0.12 });
      first = first || r;
    }
    return first;
  }

  function arrivalSite(s, front, arr, P, fid) {
    if (!front || !arr) return;
    const { t, n, l } = front;
    const F = frame(front.a[0], front.a[1], Math.atan2(t[1], t[0]));
    const vs = (-t[1]) * n[0] + t[0] * n[1] > 0 ? 1 : -1;
    const at = arr.at;
    const paveTop = 0.06;
    if (arr.paving) {
      const v1 = front.drive != null ? Math.min(arr.paving.v1, front.drive - 0.5) : arr.paving.v1;
      if (v1 > 1) {
        const ring = [at(arr.paving.u0, 0.05), at(arr.paving.u1, 0.05), at(arr.paving.u1, v1), at(arr.paving.u0, v1)];
        LMK.put(M.paver, ext([ring], -0.1, paveTop), fid);
        LMK.put(M.kerb, box(F, (arr.paving.u0 + arr.paving.u1) / 2, vs * (v1 - 0.09), -0.1, arr.paving.u1 - arr.paving.u0, 0.26, 0.18), fid);
      }
    }
    const e = arr.entry;
    if (e?.kind === 'porte') {
      const yBeam = 5.4;
      buildAnchoredPorteCochere(LMK, box, cyl, F, { u0: e.u, vWall: 0, outSign: vs, spanW: e.spanW, projD: e.projD, yBeam, nCols: e.spanW > 14 ? 3 : 2 },
        { dark: M.steel, metal: P.trim, glass: M.railGlass }, fid);
      if (s.canopyText !== false && s.sign?.text) {
        const [wx, wz] = at(e.u, e.projD - 0.4);
        const text = s.canopyText || s.sign.text;
        const ch = Math.min(0.62, (e.spanW - 2) / Math.max(0.1, measure3DText(text, 1)));
        put3DStandingSign(LMK, letters(s.sign.hex ?? 0xffffff), M.steel, text, wx, yBeam + 0.62, wz, n[0], n[1], ch, 0.16, fid);
      }
    } else if (e?.kind === 'canopy') {
      const y = 4.0;
      LMK.put(P.trim, box(F, e.u, vs * e.projD / 2, y, e.spanW, 0.42, e.projD), fid);
      LMK.put(M.steel, box(F, e.u, vs * e.projD / 2, y - 0.06, e.spanW - 0.3, 0.06, e.projD - 0.3), fid);
      for (const su of [-1, 1]) {
        const [x0, z0] = at(e.u + su * (e.spanW / 2 - 0.3), e.projD - 0.25), [x1, z1] = at(e.u + su * (e.spanW / 2 - 0.3), 0.05);
        LMK.put(M.metal, rod([x0, y + 0.42, z0], [x1, y + 2.6, z1], 0.04), fid);
      }
      if (s.sign?.text) {
        const [wx, wz] = at(e.u, e.projD + 0.01);
        const text = s.canopyText || s.sign.text;
        const ch = Math.min(0.34, (e.spanW - 1) / Math.max(0.1, measure3DText(text, 1)));
        put3DText(LMK, letters(s.sign.hex ?? 0xffffff), text, wx, y + 0.04, wz, n[0], n[1], ch, 0.08, fid, 0.14, 0.02);
      }
    }
    if (arr.gate) {
      const g = arr.gate, gr = [at(g.u - g.w / 2, g.v - g.d / 2), at(g.u + g.w / 2, g.v - g.d / 2), at(g.u + g.w / 2, g.v + g.d / 2), at(g.u - g.w / 2, g.v + g.d / 2)];
      for (const su of [-1, 1]) for (const sv of [-1, 1]) {
        const [x, z] = at(g.u + su * (g.w / 2 - 0.4), g.v + sv * (g.d / 2 - 0.4));
        LMK.put(M.granite, box(frame(x, z, Math.atan2(t[1], t[0])), 0, 0, -0.1, 0.9, 1.1, 0.9), fid);
        LMK.put(P.wall, box(frame(x, z, Math.atan2(t[1], t[0])), 0, 0, 1.0, 0.65, 3.1, 0.65), fid);
      }
      LMK.put(P.trim, ext([gr], 4.1, 4.55), fid);
      LMK.put(M.tile, polyLimasan(gr, 4.55, 2.4, 0.9, 3, 3), fid);
    }
    if (arr.totem && s.totem?.kind === 'monument') {
      const [x, z] = at(arr.totem.u, arr.totem.v);
      const fm = frame(x, z, Math.atan2(t[1], t[0]));
      LMK.put(M.granite, box(fm, 0, 0, -0.1, 4.6, 1.9, 0.8), fid);
      LMK.put(M.kerb, box(fm, 0, 0, -0.1, 5.2, 0.3, 1.4), fid);
      const gold = letters(s.totem.hex ?? 0xc9a24a);
      const [wx, wz] = [x + n[0] * 0.41, z + n[1] * 0.41];
      if (s.totem.mark) put3DText(LMK, gold, s.totem.mark, wx, 1.05, wz, n[0], n[1], 0.5, 0.06, fid, 0.02, 0.02);
      const lines = (s.totem.text || '').split('\n');
      lines.forEach((L, i) => put3DText(LMK, gold, L, wx, 0.62 - i * 0.3, wz, n[0], n[1], Math.min(0.24, 4.2 / measure3DText(L, 1)), 0.05, fid, 0.14, 0.02));
    } else if (arr.totem && s.totem) {
      const [x, z] = at(arr.totem.u, arr.totem.v);
      const ft = frame(x, z, Math.atan2(n[1], n[0]));
      const h = s.totem.h ?? 5.2, w = 1.7;
      buildCorporateMonolithTotem(LMK, box, ft, { u: 0, v: 0, yBase: 0, w: 0.55, h, d: w }, { plinth: M.granite, dark: M.steel, brand: P.brand, metal: M.metal }, fid);
      const text = s.totem.text || s.sign?.text || '';
      const lines = text.split('\n');
      const ch = Math.min(0.34, (w - 0.3) / Math.max(...lines.map(L => measure3DText(L, 1))));
      for (const sgn of [-1, 1]) {
        const nx = -sgn * t[0], nz = -sgn * t[1];
        lines.forEach((L, i) => {
          const wx = x + nx * 0.29, wz = z + nz * 0.29;
          put3DText(LMK, letters(s.totem.hex ?? 0xffffff), L, wx, h - 0.9 - i * ch * 1.5, wz, nx, nz, ch, 0.06, fid, 0.14, 0.02);
        });
      }
    }
    arr.flags.forEach((fl, i) => {
      const [x, z] = at(fl.u, fl.v);
      LMK.put(M.granite, cyl(x, z, -0.15, 0.45, 0.32, 0.36, 10), fid);
      LMK.put(M.metal, cyl(x, z, 0.3, 9.2, 0.05, 0.085, 8), fid);
      const ff = frame(x, z, Math.atan2(t[1], t[0]));
      if (i === 0) {
        LMK.put(M.flagRed, box(ff, 0.85, 0, 8.6, 1.6, 0.53, 0.02), fid);
        LMK.put(M.flagWhite, box(ff, 0.85, 0, 8.07, 1.6, 0.53, 0.02), fid);
      } else LMK.put(P.brand, box(ff, 0.85, 0, 8.07, 1.6, 1.06, 0.02), fid);
    });
    if (arr.satpam) {
      const [x, z] = at(arr.satpam.u, arr.satpam.v);
      const fs = frame(x, z, Math.atan2(t[1], t[0]));
      LMK.put(M.granite, box(fs, 0, 0, -0.1, 1.9, 0.35, 1.9), fid);
      LMK.put(P.wall, box(fs, 0, 0, 0.25, 1.7, 0.95, 1.7), fid);
      LMK.put(M.railGlass, box(fs, 0, 0, 1.2, 1.72, 1.05, 1.72), fid);
      LMK.put(P.trim, box(fs, 0, 0, 2.25, 2.3, 0.2, 2.3), fid);
    }
    for (const d of arr.drives) for (const su of d.posts || []) {
      const [x, z] = at(d.u + su * (d.w / 2 + 0.35), arr.depth - 0.4);
      LMK.put(M.yellow, cyl(x, z, -0.1, 0.95, 0.11, 0.12, 8), fid);
    }
    for (const p of arr.planters) {
      const uc = (p.u0 + p.u1) / 2, L = p.u1 - p.u0;
      LMK.put(M.planter, box(F, uc, vs * p.v, -0.1, L, 0.62, 0.8), fid);
      LMK.put(M.soil, box(F, uc, vs * p.v, 0.5, L - 0.16, 0.06, 0.64), fid);
      LMK.put(leaf[(Math.round(uc) & 1)], box(F, uc, vs * p.v, 0.56, L - 0.2, 0.62, 0.62), fid);
    }
    if (s.banner && arr.entry) {
      const yTop = Math.min((s.podium?.h ?? 8) - 0.8, 9);
      for (const su of [-1, 1]) {
        const u = arr.entry.u + su * (arr.entry.spanW / 2 + 1.8);
        if (u < 1 || u > l - 1) continue;
        LMK.put(M.steel, box(F, u, vs * 0.18, 1.6, 1.4, 0.08, 0.12), fid);
        LMK.put(solid(s.banner, 0.8, 0), box(F, u, vs * 0.2, 1.7, 1.2, yTop - 1.7, 0.04), fid);
      }
    }
    const pad = arr.entry?.kind === 'porte' ? arr.entry.projD : arr.depth;
    if (pad > 0.8) {
      const [qx, qz] = at(l / 2, pad / 2);
      registerParcelExclusion(ctx, qx, qz, l / 2, pad / 2 + 0.3, Math.atan2(t[1], t[0]), 'hotel-' + s.id);
      const noTree = ctx.CUSTOM_NO_TREE_RECTS || (ctx.CUSTOM_NO_TREE_RECTS = []);
      const cs = [at(0, 0), at(l, 0), at(l, pad + 0.6), at(0, pad + 0.6)];
      noTree.push({ x0: Math.min(...cs.map(c => c[0])), x1: Math.max(...cs.map(c => c[0])), z0: Math.min(...cs.map(c => c[1])), z1: Math.max(...cs.map(c => c[1])) });
    }
  }

  function rod(a, b, r) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length();
    const g = new THREE.CylinderGeometry(r, r, L, 6);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()));
    return g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
  }

  /* Long-axis frame of a footprint: u along the dominant wall, spans [u0,u1] x [v0,v1] about the centroid. */
  function axisOf(ring) {
    let a = dominantWallAngle(ring);
    const [cx, cz] = centroid(ring);
    const span = ang => { const u = [Math.cos(ang), Math.sin(ang)]; let lo = 1e9, hi = -1e9; for (const p of ring) { const d = (p[0] - cx) * u[0] + (p[1] - cz) * u[1]; lo = Math.min(lo, d); hi = Math.max(hi, d); } return [lo, hi]; };
    if (span(a + Math.PI / 2)[1] - span(a + Math.PI / 2)[0] > span(a)[1] - span(a)[0]) a += Math.PI / 2;
    const ax = [Math.cos(a), Math.sin(a)], [u0, u1] = span(a);
    return { a, ax, o: [cx, cz], u0, u1, f: frame(cx, cz, a) };
  }

  /* Tower + optional podium on one footprint. `tiers` stack volumes clipped along the long axis; a `recess`
     tier is an open amenity floor: glass pulled back 2.4 m behind a colonnade and a railed terrace edge. */
  function hotel(s, ring, fid, front, arr) {
    const P = palette(s);
    const [cx, cz] = centroid(ring);
    const H = s.H, fh = s.floorH || 3.2, pod = s.podium;
    const podH = pod ? pod.h : 0;
    const t = s.tower || {};
    const AX = axisOf(ring);
    const base = pod?.inset ? safeInset(ring, pod.inset) : ring;
    LMK.put(M.granite, ext([offR(ring, 0.22)], -0.15, 0.5), fid);
    if (pod) {
      const PP = pod.wall ? { ...P, wall: solid(WALL[pod.wall] ?? pod.wall, 0.5, 0.06) } : P;
      putRecessedFacadeRing(LMK, LK, { wall: PP.wall, glass: P.glass, slab: PP.wall, winFrame: P.trim, trim: P.trim }, ring, cx, cz, 0.5, podH, fid,
        { floorH: podH / Math.max(1, pod.floors || 2), bayW: pod.bayW || 7.2, recess: 0.6, spandrelH: 1.4, pierW: 0.9, cornerPierW: 1.6, openingMode: pod.grid ? MODE[pod.grid] : 'ribbon', minEdge: 4 });
      if (pod.inset) {
        LMK.put(M.roof, ext([safeInset(ring, 0.3)], podH - 0.3, podH + 0.02), fid);
        LMK.put(PP.wall, hollowParapet(ring, podH, podH + 1.1, 0, 0.32), fid);
        if (pod.garden) for (const e of edges(safeInset(ring, 0.9), 4)) {
          LMK.put(M.planter, box(e.fr, e.l / 2, 0, podH, Math.max(0.5, e.l - 1.2), 0.6, 0.9), fid);
          LMK.put(leaf[0], box(e.fr, e.l / 2, 0, podH + 0.6, Math.max(0.4, e.l - 1.4), 0.45, 0.8), fid);
        }
        if (pod.deck) podiumDeck(s, ring, base, podH, fid);
      }
    }
    const crownH = s.crown?.h ?? 4.2;
    const yTop = H - crownH;
    const tiers = s.tiers || [{ y1: yTop }];
    let y = pod ? podH : 0.5, top = base;
    for (const tier of tiers) {
      const y1 = Math.min(tier.y1 ?? yTop, yTop);
      let r = base;
      if (tier.clip) {
        const L = AX.u1 - AX.u0;
        r = clipRingU(base, AX.o, AX.ax, AX.u0 + tier.clip[0] * L, AX.u0 + tier.clip[1] * L);
        if (r.length < 3) continue;
      }
      if (tier.inset) r = safeInset(r, tier.inset);
      if (tier.recess) {
        LMK.put(P.glass, ext([safeInset(r, 2.4)], y, y1), fid);
        for (const e of edges(r, 3)) {
          const n = Math.max(1, Math.round(e.l / 7));
          for (let k = 0; k <= n; k++) LMK.put(P.trim, box(e.fr, k * e.l / n, 0, y, 0.9, y1 - y, 0.9), fid);
          LMK.put(M.railGlass, box(e.fr, e.l / 2, 0, y + 0.1, e.l, 1.05, 0.04), fid);
        }
        LMK.put(P.wall, ext([r], y - 0.45, y + 0.1), fid);
        LMK.put(P.wall, ext([r], y1 - 0.7, y1), fid);
      } else {
        putRecessedFacadeRing(LMK, LK, { wall: P.wall, glass: P.glass, slab: P.wall, winFrame: P.trim, trim: P.trim, rail: M.metal, accent: P.accent }, r, cx, cz, y, y1, fid,
          { floorH: fh, bayW: t.bayW || 3.6, recess: t.recess ?? 0.5, spandrelH: t.spandrelH ?? 1.1, pierW: t.pierW ?? 0.7, cornerPierW: t.cornerPierW ?? 1.3,
            openingMode: MODE[tier.grid || t.grid] || 'framed', accentEvery: t.accentEvery || 0, eyebrowEvery: t.eyebrow ? 1 : 0, minEdge: 3.5 });
      }
      /* A narrower tier above leaves an exposed roof: membrane, parapet, and the terrace programme it carries. */
      if (tier.terrace) {
        LMK.put(M.roof, ext([safeInset(r, 0.3)], y1 - 0.3, y1 + 0.02), fid);
        LMK.put(P.wall, hollowParapet(r, y1, y1 + 1.1, 0, 0.3), fid);
        if (tier.terrace.pool) {
          const next = tiers[tiers.indexOf(tier) + 1];
          const L = AX.u1 - AX.u0, upper = next?.clip ? clipRingU(base, AX.o, AX.ax, AX.u0 + next.clip[0] * L, AX.u0 + next.clip[1] * L) : null;
          const free = upper && upper.length >= 3 ? clipRingU(r, AX.o, AX.ax, AX.u0 + (next.clip[0] > 0.05 ? 0 : next.clip[1]) * L + 1, AX.u0 + (next.clip[0] > 0.05 ? next.clip[0] : 1) * L - 1) : r;
          const rb = free.length >= 3 && safeRoofBox(free, { margin: 1.4 });
          if (rb) rooftopPool(rb, y1, fid, { L: tier.terrace.pool.L ?? 12, W: tier.terrace.pool.W ?? 4.5 });
        }
      }
      if (tier.screen) {
        const es = edges(r, 6).map(e => ({ e, mx: (e.a[0] + e.b[0]) / 2, mz: (e.a[1] + e.b[1]) / 2 }));
        const side = es.sort((p, q) => Math.abs((q.e.t[0]) * AX.ax[0] + q.e.t[1] * AX.ax[1]) - Math.abs(p.e.t[0] * AX.ax[0] + p.e.t[1] * AX.ax[1]))[0];
        if (side) {
          const sgn = (side.mx - cx) * side.e.n[0] + (side.mz - cz) * side.e.n[1] >= 0 ? 1 : -1;
          LMK.put(M.steel, box(side.e.fr, side.e.l / 2, sgn * 0.35, y + (y1 - y) * 0.06, side.e.l * tier.screen, (y1 - y) * 0.9, 0.5), fid);
        }
      }
      y = y1; top = r;
    }
    const tR = top;
    if (s.balcony) {
      const from = Math.max(pod ? podH : 0.5, (s.balcony.from ?? 2) * fh);
      balconies(tR, cx, cz, from, yTop, fh, s.balcony, P, fid, front?.n);
    }
    if (s.tileBands) {
      for (let yy = (pod ? podH : 0) + s.tileBands.every * fh; yy < yTop - 1; yy += s.tileBands.every * fh) eave(tR, yy, s.tileBands.out ?? 1.1, fid);
    }
    if (s.crown?.cap === 'hip') {
      LMK.put(P.trim, ext([tR], yTop, H), fid);
      LMK.put(M.tile, polyLimasan(tR, H, s.crown.capH ?? 3.2, 0.9, 5, 4), fid);
    } else {
      LMK.put(s.crown?.glass ? P.glass : P.trim, ext([tR], yTop, H), fid);
      if (s.crown?.cornice) LMK.put(P.trim, ext([offR(tR, 0.45), [...tR].reverse()], yTop - 0.4, yTop), fid);
      LMK.put(P.wall, hollowParapet(tR, H, H + 1.15, 0, 0.35), fid);
      LMK.put(P.trim, hollowParapet(tR, H + 1.15, H + 1.25, 0.05, 0.45), fid);
      if (s.crown?.balustrade) for (const e of edges(tR, 2)) for (let k = 0.4; k < e.l - 0.2; k += 0.55) LMK.put(P.wall, box(e.fr, k, 0, H + 0.1, 0.16, 0.9, 0.16), fid);
      roofProgramme(s, tR, H, fid, P, H);
    }
    for (const rbk of s.roofBlocks || []) {
      const L = AX.u1 - AX.u0, rr = clipRingU(tR, AX.o, AX.ax, AX.u0 + rbk.at[0] * L, AX.u0 + rbk.at[1] * L);
      if (rr.length < 3) continue;
      const ri = safeInset(rr, rbk.inset ?? 1.2);
      LMK.put(P.wall, ext([ri], H, H + rbk.h), fid);
      LMK.put(P.trim, ext([offR(ri, 0.5)], H + rbk.h, H + rbk.h + 0.35), fid);
      if (rbk.cap) LMK.put(P.trim, polyLimasan(ri, H + rbk.h + 0.35, 1.4, 0.4, 3, 2), fid);
    }
    for (let k = 0; k < (s.antennas || 0); k++) {
      const [x, z] = AX.f.P((AX.u0 + (AX.u1 - AX.u0) * (0.2 + 0.6 * k / Math.max(1, s.antennas - 1))) * 0.9, 0);
      LMK.put(M.steel, cyl(x, z, H, 7.5, 0.08, 0.14, 6), fid);
      LMK.put(M.metal, box(frame(x, z, AX.a), 0, 0, H + 5.6, 0.25, 1.3, 0.12), fid);
    }
    if (s.core) coreTower(s, tR, front, H, P, fid);
    const dir = front ? front.n : [0, -1];
    if (s.sign?.standing) {
      const r = put3DTextOnRing({ put() {} }, edges, null, s.sign.text, tR, cx, cz, dir[0], dir[1], 0, 1, 0.1, -1, { minL: 8, maxFrac: 0.6 });
      if (r) {
        const ch = s.sign.charH ?? 1.4;
        const [wx, wz] = [r.wx - r.ox * 1.2, r.wz - r.oz * 1.2];
        LMK.put(M.steel, box(frame(wx, wz, Math.atan2(-r.ox, r.oz)), 0, -0.35, H + 1.2, measure3DText(s.sign.text, ch) + 1.2, ch + 0.8, 0.12), fid);
        put3DStandingSign(LMK, letters(s.sign.hex ?? 0xffffff), M.steel, s.sign.text, wx, H + 1.25, wz, r.ox, r.oz, ch, 0.2, fid);
      }
    } else if (!s.core && s.sign?.crown !== false) crownSign(s, tR, cx, cz, dir, yTop, crownH, fid);
    if (s.groundPool) groundPool(s, ring, front, fid);
    arrivalSite(s, front, arr, P, fid);
  }

  /* Tiled skirt around a floor line: the 1970s Kartika Chandra eaves (sloped tile band on a thin slab). */
  function eave(r, y, out, fid) {
    const o = offR(r, out), m = offR(r, 0.05);
    if (!o || !m) return;
    const pts = [];
    for (let i = 0; i < o.length; i++) {
      const j = (i + 1) % o.length;
      const a = [o[i][0], y, o[i][1]], b = [o[j][0], y, o[j][1]], c = [m[j][0], y + out * 0.5, m[j][1]], d = [m[i][0], y + out * 0.5, m[i][1]];
      pts.push(a, b, c, a, c, d);
    }
    LMK.put(M.tile, LK.tris(pts), fid);
    LMK.put(M.kerb, ext([o, [...m].reverse()], y - 0.18, y), fid);
  }

  /* Le Meridien's front core: a pale shaft standing proud of the slab, rising past the roof to a two-step cap. */
  function coreTower(s, tR, front, H, P, fid) {
    if (!front) return;
    let c = s.core;
    const { t, n } = front;
    const [cx, cz] = centroid(tR);
    let best = null;
    for (const e of edges(tR, c.w + 2)) {
      const mx = (e.a[0] + e.b[0]) / 2, mz = (e.a[1] + e.b[1]) / 2;
      const sg = (mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0 ? 1 : -1;
      const d = e.n[0] * sg * n[0] + e.n[1] * sg * n[1];
      if (!best || d > best.d) best = { e, sg, d, mx, mz };
    }
    if (!best || best.d < 0.6) return;
    const { e, sg } = best, ou = [e.n[0] * sg, e.n[1] * sg];
    /* The shaft stands proud of the slab only as far as the forecourt allows: never onto the drive. */
    const roads = getRoadCorridorIntel(ctx);
    const fits = out => [-1, 1].every(su => [0, out].every(v => roads.minGroundEdgeClearance(best.mx + e.t[0] * su * c.w / 2 + ou[0] * v, best.mz + e.t[1] * su * c.w / 2 + ou[1] * v, { driveOnly: true, maxDist: 6 }) > 0.6));
    const out = [c.out, 1.6, 0.9, 0.4].find(fits) ?? 0.4;
    c = { ...c, out };
    const vc = (c.out - c.depthIn) / 2;
    const fc = frame(best.mx + ou[0] * vc, best.mz + ou[1] * vc, Math.atan2(e.t[1], e.t[0]));
    const top = H + c.extra;
    LMK.put(P.accent || P.wall, box(fc, 0, 0, 0.5, c.w, top - 0.5, c.out + c.depthIn), fid);
    LMK.put(P.trim, box(fc, 0, 0, top, c.w + 1.2, 0.5, c.out + c.depthIn + 1.2), fid);
    LMK.put(M.steel, box(fc, 0, 0, top + 0.5, c.w - 0.6, 1.4, c.out + c.depthIn - 0.6), fid);
    LMK.put(P.trim, box(fc, 0, 0, top + 1.9, c.w + 0.6, 0.4, c.out + c.depthIn + 0.6), fid);
    LMK.put(M.steel, box(fc, 0, 0, top + 2.3, c.w - 2.2, 1.0, c.out + c.depthIn - 2.2), fid);
    LMK.put(P.trim, box(fc, 0, 0, top + 3.3, c.w - 1.6, 0.3, c.out + c.depthIn - 1.6), fid);
    if (c.text) {
      const ch = Math.min(c.charH ?? 1.6, (c.w - 1.2) / measure3DText(c.text, 1));
      const [wx, wz] = [fc.cx + ou[0] * ((c.out + c.depthIn) / 2 + 0.02), fc.cz + ou[1] * ((c.out + c.depthIn) / 2 + 0.02)];
      put3DText(LMK, letters(c.hex ?? 0x2a2c30), c.text, wx, top - ch - 2.2, wz, ou[0], ou[1], ch, 0.18, fid, 0.14, 0.06);
    }
    void t;
  }

  /* Garden pool behind the tower (Fraser Place: outdoor pool in landscaped grounds), only where the ground is free. */
  function groundPool(s, ring, front, fid) {
    if (!front) return;
    const blocked = neighbourBlocker(ctx.REC?.b, ctx.pts2, centroid(ring), new Set([s.id, ...(s.near || [])]));
    const roads = getRoadCorridorIntel(ctx);
    const { L = 18, W = 7 } = s.groundPool, n = front.n, t = front.t;
    let vMin = 0; for (const p of ring) vMin = Math.min(vMin, (p[0] - front.a[0]) * n[0] + (p[1] - front.a[1]) * n[1]);
    for (const du of [0.5, 0.3, 0.7]) for (const back of [4, 7, 10]) {
      const u = front.l * du, v = vMin - back - W / 2;
      const at = (uu, vv) => [front.a[0] + t[0] * uu + n[0] * vv, front.a[1] + t[1] * uu + n[1] * vv];
      let ok = true;
      for (let i = 0; i <= 6 && ok; i++) for (let j = 0; j <= 3 && ok; j++) {
        const [x, z] = at(u - L / 2 - 1.5 + (L + 3) * i / 6, v - W / 2 - 1.5 + (W + 3) * j / 3);
        if (inRing(x, z, ring) || blocked(x, z) || roads.minGroundEdgeClearance(x, z, { driveOnly: false, maxDist: 6 }) < 0.6) ok = false;
      }
      if (!ok) continue;
      const [px, pz] = at(u, v);
      rooftopPool({ cx: px, cz: pz, ang: Math.atan2(t[1], t[0]), pw: L + 4.4, pd: W + 3.4 }, 0, fid, { L, W });
      registerParcelExclusion(ctx, px, pz, L / 2 + 2.2, W / 2 + 1.7, Math.atan2(t[1], t[0]), 'hotel-pool-' + s.id);
      return;
    }
  }

  function podiumDeck(s, ring, tR, y, fid) {
    const rb = safeRoofBox(ring, { margin: 1.6 });
    if (!rb) return;
    const f = frame(rb.cx, rb.cz, rb.ang);
    const d = s.podium.deck;
    const L = Math.min(d.L ?? 18, rb.pw - 3), W = Math.min(d.W ?? 7, rb.pd - 3);
    for (const k of [0, -0.3, 0.3, -0.6, 0.6]) {
      const u = k * (rb.pw - L) / 1.2;
      const cs = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => f.P(u + a * (L / 2 + 1.5), b * (W / 2 + 1.5)));
      if (cs.some(([x, z]) => inRing(x, z, tR) || !inRing(x, z, ring))) continue;
      const [px, pz] = f.P(u, 0);
      if (d.pool) rooftopPool({ ...rb, cx: px, cz: pz, pw: L + 4, pd: W + 3.4 }, y, fid, { L, W });
      return;
    }
  }

  /* Secondary footprint of a site (podium wing, ballroom, annex): plain massing in the site palette. */
  function part(s, p, ring, fid) {
    const P = palette(s);
    const [cx, cz] = centroid(ring);
    LMK.put(M.granite, ext([offR(ring, 0.22)], -0.15, 0.5), fid);
    putRecessedFacadeRing(LMK, LK, { wall: P.wall, glass: P.glass, slab: P.trim, winFrame: P.trim, trim: P.trim }, ring, cx, cz, 0.5, p.h, fid,
      { floorH: p.h / Math.max(1, p.floors || 2), bayW: 7, recess: 0.55, spandrelH: 1.3, pierW: 0.9, openingMode: p.grid ? MODE[p.grid] : 'ribbon', minEdge: 4 });
    if (p.cap === 'hip') {
      LMK.put(M.tile, polyLimasan(ring, p.h, p.capH ?? 2.4, 0.9, 5, 3), fid);
      return;
    }
    LMK.put(M.roof, ext([safeInset(ring, 0.3)], p.h - 0.3, p.h + 0.02), fid);
    LMK.put(P.wall, hollowParapet(ring, p.h, p.h + 1.0, 0, 0.32), fid);
    if (p.pool) {
      const rb = safeRoofBox(ring, { margin: 1.6 });
      if (rb) rooftopPool(rb, p.h, fid, { L: p.pool.L ?? 16, W: p.pool.W ?? 6 });
    }
    if (p.garden) {
      const rb = safeRoofBox(ring, { margin: 1.6 });
      if (rb) { const f = frame(rb.cx, rb.cz, rb.ang); LMK.put(leaf[0], box(f, 0, 0, p.h, rb.pw * 0.7, 0.5, rb.pd * 0.6), fid); }
    }
  }

  return { hotel, part };
}
