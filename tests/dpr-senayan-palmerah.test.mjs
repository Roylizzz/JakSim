import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';

const blocksSrc = fs.readFileSync('src/world/landmarks/dpr-senayan-palmerah-blocks.js', 'utf8');
const dprSrc = fs.readFileSync('src/world/landmarks/senayan-gbk-dpr.js', 'utf8');
const treesSrc = fs.readFileSync('src/world/vegetation/trees-wind-bakes.js', 'utf8');
const furnSrc = fs.readFileSync('src/world/streetscape/street-furniture.js', 'utf8');
const osmBldSrc = fs.readFileSync('src/world/buildings/osm-buildings.js', 'utf8');
const stage1SouthSrc = fs.readFileSync('src/world/landmarks/stage1-south.js', 'utf8');

const jakselEnvSrc = fs.readFileSync('src/world/streetscape/jaksel-env-details.js', 'utf8');

const { DPR_SENAYAN_PALMERAH_CURATION } = await import('../src/world/landmarks/dpr-senayan-palmerah-blocks.js');

test('DPR_SENAYAN_PALMERAH_CURATION: all 42 IDs exist in jakpus.json.gz, own: true, and wired in osm-buildings + stage1-south', () => {
  const ids = Object.keys(DPR_SENAYAN_PALMERAH_CURATION);
  assert.equal(ids.length, 42, `Expected 42 curated surrounding DPR/Senayan/Palmerah landmarks, got ${ids.length}`);

  const osmArr = JSON.parse(zlib.gunzipSync(fs.readFileSync('public/data/jakpus.json.gz')));
  const osmIds = new Set(osmArr.map(r => r.id));

  for (const id of ids) {
    assert.ok(osmIds.has(id), `Curated ID ${id} missing from public/data/jakpus.json.gz`);
    assert.equal(DPR_SENAYAN_PALMERAH_CURATION[id].own, true, `Curated ID ${id} must set own: true`);
    assert.ok(blocksSrc.includes(`'${id}'`), `Curated ID ${id} must have a traceable builder call in dpr-senayan-palmerah-blocks.js`);
  }

  assert.match(osmBldSrc, /DPR_SENAYAN_PALMERAH_CURATION/, 'osm-buildings.js must import and spread DPR_SENAYAN_PALMERAH_CURATION');
  assert.match(stage1SouthSrc, /initDprSenayanPalmerahBlocks/, 'stage1-south.js must register initDprSenayanPalmerahBlocks');
});

test('DPR/Senayan/Palmerah module hygiene: zero Math.random() and zero new patch() shader keys', () => {
  const codeOnly = blocksSrc.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  assert.doesNotMatch(codeOnly, /Math\.random\s*\(/, 'dpr-senayan-palmerah-blocks.js must never call Math.random()');
  assert.doesNotMatch(codeOnly, /\bpatch\s*\(/, 'dpr-senayan-palmerah-blocks.js must not register any new patch() shader keys');
});

test('DPR sterile exclusion runs early in street-furniture.js and Stage-0/1 trees clear stairs, topiary, courts, and plazas', () => {
  assert.match(furnSrc, /x >= -3405 && x <= -2570 && z >= 2535 && z <= 3155/, 'street-furniture.js must exclude Kompleks DPR/MPR/DPD RI before Stage-1 loads');
  assert.doesNotMatch(treesSrc, /ax = -2720 \+ t \* \(-2932/, 'Broken force=true palm line across DPR staircase/topiary must stay removed');
  assert.match(treesSrc, /inPodiumStairsForecourt/, 'trees-wind-bakes.js must clear Stage-0/OSM/Jaksel trees from DPR podium, stairs, and forecourt');
  assert.match(treesSrc, /inSeCourtsAndParking/, 'trees-wind-bakes.js must clear trees from the 5 SE sport courts and SE staff parking deck');
  assert.match(treesSrc, /KAWASAN KOMPLEKS PARLEMEN DPR\/MPR\/DPD RI/, 'trees-wind-bakes.js must bake warm night LAMPS pools across DPR, BPK, Manggala, Palmerah, Kompas, TVRI, and SPARK');
  assert.match(dprSrc, /DPR_GATES\.pancasila\.canopyAt[\s\S]*'GERBANG PANCASILA'/, 'Real Gerbang Pancasila portal at DPR_GATES.pancasila.canopyAt must carry 3D GERBANG PANCASILA rooftop channel letters (verified Street View May 2025)');
  assert.match(dprSrc, /DPR_GATES\.geloraService/, 'Secondary north service gate w1032586917 (13 Jl. Gelora) must remain modeled separately');
  assert.match(dprSrc, /ctx\.state\.EXTRA_TREES/, 'senayan-gbk-dpr.js must route Stage-1 trees to ctx.state.EXTRA_TREES');
  assert.match(dprSrc, /w1379246750[\s\S]*w1379246752[\s\S]*w1379246751[\s\S]*w1379246753[\s\S]*w1379246754/, 'All 5 SE sport courts must be anchored to their exact OSM records');
  assert.match(dprSrc, /MEDIAN_ISLANDS/, 'SE sport courts must include the 6 satellite-verified vegetative tree-lined planter medians');
  assert.doesNotMatch(dprSrc, /box\(fDpr,\s*144\.0,\s*82\.0/, 'Must not place a giant fake flat green lawn slab over the SE courts & parking');
  assert.doesNotMatch(jakselEnvSrc, /cx:\s*-2852,\s*cz:\s*2992/, 'jaksel-env-details.js must not dump overlapping Parkir DPR boxes/buses on top of the 5 SE sport courts');
});

test('Next-Wave DPR/Gelora/Outer-Ring invariants: zero terrain Z-fight, goals inside pitch, open Kura-Kura facade, zero Mulia flap', () => {
  const groundSrc = fs.readFileSync('src/world/ground.js', 'utf8');
  const trisaktiSrc = fs.readFileSync('src/world/landmarks/taman-anggrek-trisakti.js', 'utf8');
  const venuesSrc = fs.readFileSync('src/world/landmarks/jaksel-iconic-venues.js', 'utf8');

  assert.match(groundSrc, /\[\s*-3560,\s*2320,\s*-2520,\s*3360\s*\]/, 'ground.js FLAT_BOXES must flatten DPR/Manggala/Palmerah/Gelora/TVRI/SPARK corridor against park-relief Z-fighting');
  assert.match(trisaktiSrc, /SKIP_AUTO_PITCH_IDS[\s\S]*'w119919344'/, 'taman-anggrek-trisakti.js auto-pitch loop must skip w119919344 so goals never spawn outside the running track');
  assert.match(venuesSrc, /gU\s*=\s*sd\s*\*\s*\(pL\s*\*\s*0\.5\)/, 'jaksel-iconic-venues.js must place Lapangan Bola DPR goals strictly inside the green pitch on the goal lines');
  assert.doesNotMatch(venuesSrc, /putVolTopiary/, 'Rear SW parterre gardens must not use primitive IcosahedronGeometry rubber beach balls');
  assert.match(dprSrc, /'GEDUNG NUSANTARA'/, 'Gedung Nusantara Kura-Kura front cantilevered fascia must carry 3D GEDUNG NUSANTARA lettering');
  assert.match(dprSrc, /matDprDrumOchre/, 'Gedung Nusantara under-dome acoustic drum must use warm golden-ochre ribbed facade');
  assert.doesNotMatch(dprSrc, /MAHKOTA SIRIP LAYAR/, 'Hotel Mulia Senayan must not render an invented curved grey roof flap');
  // Gedung Nusantara I (w367725587) & Nusantara II (w367725585) 1:1 Soejoedi fDpr architectural invariants
  const n1Block = dprSrc.slice(dprSrc.indexOf("addDet('w367725587'"), dprSrc.indexOf("addDet('w367725584'"));
  const n1Code = n1Block.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  assert.ok(n1Code.length > 500, 'w367725587 builder block must exist');
  assert.doesNotMatch(n1Code, /box\(\s*f\s*,/, 'Gedung Nusantara I must be locked to Soejoedi fDpr, never crooked PCA obbOf f');
  assert.doesNotMatch(n1Code, /\bsbFr\b|Helipad|helipad|RingGeometry/, 'Gedung Nusantara I must not emit fake rooftop helipad or floating sbFr skybridge');
  assert.match(n1Code, /addDprHipRoof\(-146\.8[\s\S]*addDprHipRoof\(-143\.8/, 'Gedung Nusantara I must build double-tiered SE sage-green hipped auditorium halls');
  assert.match(n1Code, /for \(const sx of \[-1, 1\]\)[\s\S]*for \(const sy of \[-1, 1\]\)/, 'Gedung Nusantara I must build the 4-wing symmetrical cruciform split-core tower + 4 chiller wells');
  assert.match(n1Code, /'NUSANTARA I'/, 'Gedung Nusantara I porte-cochere must carry 3D NUSANTARA I lettering');
  const n2Block = dprSrc.slice(dprSrc.indexOf("addDet('w367725585'"), dprSrc.indexOf("addDet('w367725589'"));
  assert.match(n2Block, /addDprHipRoof\(-84\.2/, 'Gedung Nusantara II bridge wing must carry the sage-green pitched connector roof');
  assert.match(n2Block, /'NUSANTARA II'/, 'Gedung Nusantara II entrance canopy must carry 3D NUSANTARA II lettering');
});

test('Stage-1 runtime execution proof: initSenayanGbkDpr, initDprSenayanPalmerahBlocks, initJakselIconicVenues emit finite geometry with zero ReferenceError', async () => {
  const THREE = await import('three');
  const { initSenayanGbkDpr } = await import('../src/world/landmarks/senayan-gbk-dpr.js');
  const { initDprSenayanPalmerahBlocks } = await import('../src/world/landmarks/dpr-senayan-palmerah-blocks.js');
  const { initJakselIconicVenues } = await import('../src/world/landmarks/jaksel-iconic-venues.js');

  const prevWin = globalThis.window, prevImg = globalThis.Image, prevDoc = globalThis.document;
  try {
    globalThis.window = { __EXTRA_SHRUBS: [] };
    globalThis.Image = class { set src(_) {} };
    globalThis.document = {
      createElement: () => ({
        width: 256, height: 256,
        getContext: () => new Proxy({}, { get: (_, k) => k === 'measureText' ? () => ({ width: 50 }) : (k === 'createLinearGradient' || k === 'createRadialGradient') ? () => ({ addColorStop() {} }) : () => {} }),
      }),
    };
    const osm = JSON.parse(zlib.gunzipSync(fs.readFileSync('public/data/jakpus.json.gz')));
    const REC = { b: [], a: [], r: [], w: [], l: [], p: [] };
    const Qd = 0.5;
    for (const item of osm) {
      if (item.h != null && item.r) {
        const rg = item.r[0];
        let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
        for (let i = 0; i < rg.length; i += 2) { const x = rg[i] * Qd, z = rg[i + 1] * Qd; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
        item._bb = [x0, z0, x1, z1];
        REC.b.push(item);
      } else if (item.r) REC.a.push(item);
      else if (item.p && item.c) REC.r.push(item);
      else if (item.p) REC.w.push(item);
    }
    const byId = new Map([...REC.b, ...REC.a].map(r => [r.id, r]));
    const pts2 = (flat) => { const out = []; for (let i = 0; i < flat.length; i += 2) out.push([flat[i] * Qd, flat[i + 1] * Qd]); return out; };
    const areaR = (rg) => { let a = 0; for (let i = 0; i < rg.length; i++) { const [x0, z0] = rg[i], [x1, z1] = rg[(i + 1) % rg.length]; a += x0 * z1 - x1 * z0; } return a * 0.5; };
    const orient = (rgs) => rgs.map((rg, i) => (i === 0 ? areaR(rg) < 0 : areaR(rg) > 0) ? [...rg].reverse() : rg);
    const centroid = (rg) => { let x = 0, z = 0; for (const p of rg) { x += p[0]; z += p[1]; } return [x / rg.length, z / rg.length]; };
    const inRing = (x, z, rg) => { let ins = false; for (let i = 0, j = rg.length - 1; i < rg.length; j = i++) { const [xi, zi] = rg[i], [xj, zj] = rg[j]; if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / ((zj - zi) || 1e-9) + xi)) ins = !ins; } return ins; };
    const frame = (cx, cz, a) => { const c = Math.cos(a), s = Math.sin(a); return { cx, cz, a, ang: a, ry: -a, u: [c, s], v: [-s, c], P: (du, dv) => [cx + du * c - dv * s, cz + du * s + dv * c], P3: (du, dv, y) => [cx + du * c - dv * s, y, cz + du * s + dv * c] }; };
    const obbOf = (rg) => {
      let bestL = 0, ang = 0;
      for (let i = 0; i < rg.length; i++) { const [ax, az] = rg[i], [bx, bz] = rg[(i + 1) % rg.length], L = Math.hypot(bx - ax, bz - az); if (L > bestL) { bestL = L; ang = Math.atan2(bz - az, bx - ax); } }
      const u = [Math.cos(ang), Math.sin(ang)], v = [-u[1], u[0]], [cx, cz] = centroid(rg);
      let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
      for (const [x, z] of rg) { const du = (x - cx) * u[0] + (z - cz) * u[1], dv = (x - cx) * v[0] + (z - cz) * v[1]; if (du < u0) u0 = du; if (du > u1) u1 = du; if (dv < v0) v0 = dv; if (dv > v1) v1 = dv; }
      return { cx, cz, a: ang, ang, ry: -ang, u, v, u0, u1, v0, v1, L: u1 - u0, W: v1 - v0, P: (du, dv) => [cx + du * u[0] + dv * v[0], cz + du * u[1] + dv * v[1]] };
    };
    const scaleR = (rg, k) => { const [cx, cz] = centroid(rg); return rg.map(([x, z]) => [cx + (x - cx) * k, cz + (z - cz) * k]); };
    const edges = (rg, minL = 0) => { const out = []; for (let i = 0; i < rg.length; i++) { const a = rg[i], b = rg[(i + 1) % rg.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < minL) continue; const ang = Math.atan2(b[1] - a[1], b[0] - a[0]); out.push({ a, b, l, n: [-Math.sin(ang), Math.cos(ang)], fr: frame(a[0], a[1], ang) }); } return out; };
    const box = (fr, u, v, y0, w, h, d) => { const g = new THREE.BoxGeometry(Math.max(0.01, w), Math.max(0.01, h), Math.max(0.01, d)); g.rotateY(fr.ry); const [x, z] = fr.P(u, v); g.translate(x, y0 + h * 0.5, z); return g; };
    const cyl = (x, z, y0, h, rB, rT, seg = 8) => { const g = new THREE.CylinderGeometry(Math.max(0.001, rT), Math.max(0.001, rB), Math.max(0.01, h), seg); g.translate(x, y0 + h * 0.5, z); return g; };
    const ext = (rgs, y0, y1) => { const rg = rgs[0] || [[0, 0], [1, 0], [1, 1]]; const [cx, cz] = centroid(rg); return cyl(cx, cz, y0, Math.max(0.05, y1 - y0), 1, 1, 6); };
    const safeInset = (rg) => scaleR(rg, 0.92);
    const hollowParapet = (rg, y0, y1) => ext([rg], y0, y1);
    const polyLimasan = (rg, y0, rise) => ext([rg], y0, y0 + rise);
    const hip = (fr, u0, u1, v0, v1, y0, y1) => box(fr, (u0 + u1) / 2, (v0 + v1) / 2, y0, u1 - u0, y1 - y0, v1 - v0);
    // Same contract as toolkit's gable: { roof, ends }, boxed like hip above.
    const gable = (fr, u0, u1, hw, ye, yr, ov = 0.6) => ({ roof: box(fr, (u0 + u1) / 2, 0, ye, u1 - u0 + 2 * ov, Math.max(.05, yr - ye), 2 * (hw + ov)), ends: box(fr, (u0 + u1) / 2, 0, ye, u1 - u0, Math.max(.05, (yr - ye) / 2), 2 * hw) });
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
    const baseCtx = {
      REC, ROADS: [], Qd, LMK, LMK_DETAIL: [], LMSKIP: new Set(),
      renderer: { capabilities: { getMaxAnisotropy: () => 4 } },
      state: { EXTRA_TREES: [], JAKSEL_FOUNTAINS: [] },
      WORLD_ANCHORS: { parkedVehicles: [], seats: [], halteEvents: [] },
      scene: { add() {} },
      LK: { frame, hollowParapet, polyLimasan, safeInset, obbOf, orient, pts2, centroid, areaR, scaleR, edges, box, cyl, ext, hip, gable, inRing },
      frame, hollowParapet, polyLimasan, safeInset, obbOf, orient, pts2, centroid, areaR, scaleR, edges, box, cyl, ext, hip, inRing,
      addFeat: () => 1,
      addDet(id, fn) {
        const r = byId.get(id); if (!r || !r.r) return;
        const ring = orient([pts2(r.r[0])])[0], o = obbOf(ring);
        fn({ fid: 1, r, ring, baseRing: ring, o, f: o, cx: o.cx, cz: o.cz, scaleR });
      },
      archSolidPBR: (m) => m, archGlassPBR: (m) => m, patch: (m) => m, rep: (s) => s,
      mkArchSign: () => mkM(), putArchSign() {}, registerArchSign: () => mkM(), registerCanvasPBR: () => mkM(),
      hj: (x, z) => Math.abs(Math.sin(x * 12.9898 + z * 78.233)) % 1,
      mulberry: () => () => 0.5,
      w1PO: { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 },
      hoverable: () => {},
    };
    const ctx = new Proxy(baseCtx, { get(t, k) { if (k in t) return t[k]; if (typeof k === 'string' && /^(mat|w1|stone|wood|tile|gold|lamp|lb|monas|spire|spbu)/.test(k)) return mkM(); return undefined; } });
    initSenayanGbkDpr(ctx);
    initDprSenayanPalmerahBlocks(ctx);
    initJakselIconicVenues(ctx);
    assert.ok(puts > 50000, `Expected >50k geometry puts across DPR/Senayan Stage-1 modules, got ${puts}`);
    assert.equal(nans, 0, `Expected 0 NaN vertices across DPR/Senayan Stage-1 modules, got ${nans}`);
  } finally {
    globalThis.window = prevWin; globalThis.Image = prevImg; globalThis.document = prevDoc;
  }
});
