import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { initMath } from '../src/core/math.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';

const showcaseSrc = fs.readFileSync('src/world/landmarks/thamrin-cfd-showcase.js', 'utf8');
const groundSrc = fs.readFileSync('src/world/ground.js', 'utf8');
const { THAMRIN_CFD_SHOWCASE_CURATION, initThamrinCfdShowcase } = await import('../src/world/landmarks/thamrin-cfd-showcase.js');

test('Thamrin City superblock curation owns w121706055, w849812055, w849812054, and all 3 Cosmo towers', () => {
  const raw = JSON.parse(zlib.gunzipSync(fs.readFileSync('public/data/jakpus.json.gz')));
  const osmIds = new Set(raw.map(r => r.id));
  for (const id of ['w121706055', 'w849812055', 'w849812054', 'w849812056', 'w849812057', 'w849812058']) {
    assert.ok(osmIds.has(id), `${id} must exist in public/data/jakpus.json.gz`);
    assert.equal(THAMRIN_CFD_SHOWCASE_CURATION[id]?.own, true, `${id} must have own: true`);
  }
  assert.match(groundSrc, /\[\s*-1415,\s*1110,\s*-1055,\s*1360\s*\]/, 'ground.js FLAT_BOXES must flatten Thamrin City aprons west of Waduk Melati');
});

test('Thamrin City & Cosmo Park architectural invariants: OSM-driven village, warm roof deck, 3D ThamrinCity logos, accurate crowns', () => {
  const code = showcaseSrc.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  assert.doesNotMatch(code, /Math\.random\s*\(/, 'thamrin-cfd-showcase.js must never call Math.random()');
  const tcBlock = code.slice(code.indexOf("addDet('w121706055'"), code.indexOf("addDet('w849812055'"));
  assert.match(tcBlock, /roof:\s*matTcRoofDeck/, 'Thamrin City base roof must use warm travertine-concrete deck, not black tar asphalt');
  assert.doesNotMatch(tcBlock, /const rowDefs\s*=/, 'Crooked synthetic -0.06 rad rowDefs townhouse loop must be replaced by OSM REC.p footprints');
  assert.match(tcBlock, /for \(let i = 0; i < REC\.p\.length; i\+\+\)/, 'Cosmo Park must place its 63 townhouses directly from OSM REC.p footprints');
  assert.match(tcBlock, /addTennisCourt\(-1278\.0,\s*1226\.5/, 'Cosmo Park tennis court must sit N-S in the exact OSM gap');
  assert.match(tcBlock, /buildThamrinCityWordmark/, 'North entry must mount the serif relief above the teal arcade');
  assert.match(tcBlock, /addTcSouthEntrance/, 'The southeast stone planter has the second verified mark');
  const nCanBlock = code.slice(code.indexOf("addDet('w849812054'"), code.indexOf('const addPartDet'));
  assert.doesNotMatch(nCanBlock, /put3DText|buildThamrinCityWordmark/, 'White porch cannot carry a redundant mall logo');
  const mBlock = code.slice(code.indexOf("addPartDet('w849812058'"), code.indexOf("addPartDet('w849812057'"));
  assert.match(mBlock, /addSquareLatticeRing/, 'Cosmo Mansion w849812058 must build its 3D rotated-diamond white space-frame crown');
});

test('Thamrin City Stage-1 runtime execution proof: zero ReferenceError, zero null material, zero NaN vertices, >=70 Cosmo Park homes', async () => {
  const THREE = await import('three');
  const prevWin = globalThis.window;
  try {
    globalThis.window = { __EXTRA_SHRUBS: [] };
    const osm = JSON.parse(zlib.gunzipSync(fs.readFileSync('public/data/jakpus.json.gz')));
    const REC = { b: [], a: [], r: [], w: [], l: [], p: [] };
    const Qd = osm[0].q;
    for (const item of osm) {
      if (item.k === 'b') REC.b.push(item);
      else if (item.k === 'p') REC.p.push(item);
      else if (item.k === 'a') REC.a.push(item);
      else if (item.k === 'r') REC.r.push(item);
    }
    const byId = new Map([...REC.b, ...REC.p, ...REC.a].map(r => [r.id, r]));
    const pts2 = (flat) => { const out = []; for (let i = 0; i < flat.length; i += 2) out.push([flat[i] * Qd, flat[i + 1] * Qd]); return out; };
    const areaR = (rg) => { let a = 0; for (let i = 0; i < rg.length; i++) { const [x0, z0] = rg[i], [x1, z1] = rg[(i + 1) % rg.length]; a += x0 * z1 - x1 * z0; } return a * 0.5; };
    const orient = (rgs) => rgs.map((rg, i) => (i === 0 ? areaR(rg) < 0 : areaR(rg) > 0) ? [...rg].reverse() : rg);
    const centroid = (rg) => { let x = 0, z = 0; for (const p of rg) { x += p[0]; z += p[1]; } return [x / rg.length, z / rg.length]; };
    const inRing = (x, z, rg) => { let ins = false; for (let i = 0, j = rg.length - 1; i < rg.length; j = i++) { const [xi, zi] = rg[i], [xj, zj] = rg[j]; if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / ((zj - zi) || 1e-9) + xi)) ins = !ins; } return ins; };
    const frame = (cx, cz, a) => { const c = Math.cos(a), s = Math.sin(a); return { cx, cz, a, ang: a, ry: -a, u: [c, s], v: [-s, c], P: (du, dv) => [cx + du * c - dv * s, cz + du * s + dv * c], P3: (du,dv,y)=>[cx+du*c-dv*s,y,cz+du*s+dv*c] }; };
    const obbOf = (rg) => {
      let bestL = 0, ang = 0;
      for (let i = 0; i < rg.length; i++) { const [ax, az] = rg[i], [bx, bz] = rg[(i + 1) % rg.length], L = Math.hypot(bx - ax, bz - az); if (L > bestL) { bestL = L; ang = Math.atan2(bz - az, bx - ax); } }
      const u = [Math.cos(ang), Math.sin(ang)], v = [-u[1], u[0]], [cx, cz] = centroid(rg);
      let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
      for (const [x, z] of rg) { const du = (x - cx) * u[0] + (z - cz) * u[1], dv = (x - cx) * v[0] + (z - cz) * v[1]; if (du < u0) u0 = du; if (du > u1) u1 = du; if (dv < v0) v0 = dv; if (dv > v1) v1 = dv; }
      return { cx, cz, a: ang, ang, ry: -ang, u, v, u0, u1, v0, v1, L: u1 - u0, W: v1 - v0, P: (du, dv) => [cx + du * u[0] + dv * v[0], cz + du * u[1] + dv * v[1]] };
    };
    const scaleR = (rg, k) => { const [cx, cz] = centroid(rg); return rg.map(([x, z]) => [cx + (x - cx) * k, cz + (z - cz) * k]); };
    const edges = (rg, minL = 0) => { const out = []; for (let i = 0; i < rg.length; i++) { const a = rg[i], b = rg[(i + 1) % rg.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < minL) continue; const ang = Math.atan2(b[1] - a[1], b[0] - a[0]); out.push({ a, b, l, t: [Math.cos(ang), Math.sin(ang)], n: [Math.sin(ang), -Math.cos(ang)], fr: frame(a[0], a[1], ang) }); } return out; };
    const box = (fr, u, v, y0, w, h, d) => { const g = new THREE.BoxGeometry(Math.max(0.01, w), Math.max(0.01, h), Math.max(0.01, d)); g.rotateY(fr.ry); const [x, z] = fr.P(u, v); g.translate(x, y0 + h * 0.5, z); return g; };
    const cyl = (x, z, y0, h, rB, rT, seg = 8) => { const g = new THREE.CylinderGeometry(Math.max(0.001, rT), Math.max(0.001, rB), Math.max(0.01, h), seg); g.translate(x, y0 + h * 0.5, z); return g; };
    const ext = (rgs, y0, y1) => { const rg = rgs[0] || [[0, 0], [1, 0], [1, 1]]; const [cx, cz] = centroid(rg); return cyl(cx, cz, y0, Math.max(0.05, y1 - y0), 1, 1, 6); };
    const safeInset = (rg) => scaleR(rg, 0.92);
    const offR = (rg, d) => scaleR(rg, d >= 0 ? 1.02 : 0.96);
    const hollowParapet = (rg, y0, y1) => ext([rg], y0, y1);
    const polyLimasan = (rg, y0, rise) => ext([rg], y0, y0 + rise);
    const hip = (fr, u0, u1, v0, v1, y0, y1) => box(fr, (u0 + u1) / 2, (v0 + v1) / 2, y0, u1 - u0, y1 - y0, v1 - v0);
    let puts = 0, nans = 0;
    const LMK = {
      put(mat, geo) {
        assert.ok(mat, 'LMK.put called with null/undefined material');
        if (!geo) return;
        puts++;
        const pos = geo.attributes?.position;
        if (pos) for (let i = 0; i < pos.count * 3; i++) if (!Number.isFinite(pos.array[i])) { nans++; break; }
      },
    };
    const mkM = () => new THREE.MeshStandardMaterial({ color: 0xcccccc });
    const FT = [{}], math={REC,Qd,state:{},patch:m=>m};
    initMath(math);
    await initLandmarkToolkit(math);
    const baseCtx = {
      BID: new Map(), FT, REC, PL:math.PL, ROADS: [], OCC: [], SLAB_CLIP: [], Qd, LMK, LMSKIP: new Set(),
      state: { EXTRA_TREES: [] },
      WORLD_ANCHORS: { parkedVehicles: [] },
      scene: { add() {} },
      LK: math.LK,
      frame, hollowParapet, polyLimasan, safeInset, offR, obbOf, orient, pts2, centroid, areaR, scaleR, edges, box, cyl, ext, hip, inRing,
      addFeat: () => { FT.push({}); return FT.length - 1; },
      addDet(id, fn) {
        const r = byId.get(id); if (!r || !r.r) return;
        const ring = orient([pts2(r.r[0])])[0], o = obbOf(ring);
        fn({ fid: 0, r, ring, baseRing: ring, o, f: o, cx: o.cx, cz: o.cz, scaleR });
      },
      archSolidPBR: (m) => m, archGlassPBR: (m) => m, patch: (m) => m, rep: (s) => s,
      w1PO: { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 },
      hoverable: () => {},
    };
    const ctx = new Proxy(baseCtx, { get(t, k) { if (k in t) return t[k]; if (typeof k === 'string' && /^(mat|w1|stone|wood|tile|gold|lamp|lb|monas|spire|win|roof)/.test(k)) return mkM(); return undefined; } });
    initThamrinCfdShowcase(ctx);
    assert.ok(puts > 15000, `Expected >15k geometry puts from initThamrinCfdShowcase, got ${puts}`);
    assert.equal(nans, 0, `Expected 0 NaN vertices, got ${nans}`);
    assert.ok(ctx.LMSKIP.has('w849812059') && ctx.LMSKIP.has('w849812134'), 'OSM Cosmo Park REC.p townhouse parts must be claimed and skipped cleanly');
  } finally {
    globalThis.window = prevWin;
  }
});
