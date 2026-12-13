import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import * as THREE from 'three';
import { initPetojoSchoolCluster, PETOJO_SCHOOL_CLUSTER_CURATION } from '../src/world/landmarks/petojo-school-cluster.js';

const src = fs.readFileSync('src/world/landmarks/petojo-school-cluster.js', 'utf8');
const osmSrc = fs.readFileSync('src/world/buildings/osm-buildings.js', 'utf8');
const stageSrc = fs.readFileSync('src/world/landmarks/stage1-west.js', 'utf8');
const streamerSrc = fs.readFileSync('src/core/world-streamer.js', 'utf8');
const roxySrc = fs.readFileSync('src/world/landmarks/roxy-grogol.js', 'utf8');

test('Petojo school cluster ownership, streaming, curation, and monolithic-shell ban are locked', () => {
  assert.deepEqual(Object.keys(PETOJO_SCHOOL_CLUSTER_CURATION).sort(), ['w501876123', 'w501876124', 'w501876125']);
  for (const [id, row] of Object.entries(PETOJO_SCHOOL_CLUSTER_CURATION)) {
    assert.equal(row.own, true, `${id} must suppress the generic shell`);
    assert.equal(row.t, 'school', `${id} remains a school typology`);
    assert.ok(row.note.includes('SBM') || row.note.includes('Bunda'), `${id} needs evidence-bearing curation note`);
  }
  assert.match(src, /addDet\('w492106148'/);
  assert.match(src, /buildBundaBlock\('w501876125'/);
  assert.match(src, /buildBundaBlock\('w501876124'/);
  assert.match(src, /buildBundaBlock\('w501876123'/);
  assert.match(osmSrc, /PETOJO_SCHOOL_CLUSTER_CURATION/);
  assert.match(stageSrc, /initPetojoSchoolCluster/);
  assert.match(streamerSrc, /petojoSchoolCluster/);
  assert.doesNotMatch(roxySrc, /w492106148/, 'legacy Roxy/Grogol owner must stay removed');

  const codeOnly = src.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  assert.doesNotMatch(codeOnly, /Math\.random\s*\(/);
  assert.doesNotMatch(codeOnly, /\bpatch\s*\(/, 'module must not create new shader patch keys');

  const smanBlock = src.slice(src.indexOf("addDet('w492106148'"), src.indexOf('  const putSmanCourtyard'));
  assert.doesNotMatch(smanBlock, /ext\(\[(?:scaleR|safeInset|ring)/, 'SMAN shell must never again extrude the whole amalgamated OSM L-polygon');
  assert.match(smanBlock, /putWing\(\{ u0: -30\.0[\s\S]*putWing\(\{ u0: -6\.5[\s\S]*putWing\(\{ u0: -30\.7[\s\S]*putWing\(\{ u0: -21\.5/, 'four separated classroom wings must remain explicit');
});

test('Petojo SMAN 25 / SMKS Bunda Mulia runtime emits finite semantic school-city geometry', () => {
  const raw = JSON.parse(zlib.gunzipSync(fs.readFileSync('public/data/jakpus.json.gz')).toString('utf8'));
  const REC = { b: [], r: [], a: [] };
  for (const it of raw) {
    if (it.k === 'b') REC.b.push(it);
    else if (it.k === 'r') REC.r.push(it);
    else if (it.k === 'a') REC.a.push(it);
  }
  const q = 0.5;
  const pts2 = flat => {
    const out = [];
    for (let i = 0; i < flat.length; i += 2) out.push([flat[i] * q, flat[i + 1] * q]);
    return out;
  };
  const centroid = ring => {
    let x = 0, z = 0;
    for (const p of ring) { x += p[0]; z += p[1]; }
    return [x / ring.length, z / ring.length];
  };
  const frame = (cx, cz, a) => {
    const c = Math.cos(a), s = Math.sin(a), u = [c, s], v = [-s, c];
    return {
      cx, cz, a, u, v, ry: -a,
      P: (du, dv) => [cx + du * u[0] + dv * v[0], cz + du * u[1] + dv * v[1]],
      P3: (du, dv, y) => [cx + du * u[0] + dv * v[0], y, cz + du * u[1] + dv * v[1]],
    };
  };
  const box = (fr, du, dv, y0, lu, h, lv) => {
    const [x, z] = fr.P(du, dv);
    return new THREE.BoxGeometry(Math.max(0.01, lu), Math.max(0.01, h), Math.max(0.01, lv)).rotateY(fr.ry).translate(x, y0 + h * 0.5, z);
  };
  const cyl = (x, z, y0, h, r0, r1, seg = 8) => new THREE.CylinderGeometry(Math.max(0.001, r1), Math.max(0.001, r0), Math.max(0.01, h), seg).translate(x, y0 + h * 0.5, z);
  const ext = (rings, y0, y1) => {
    const ring = rings[0];
    const shape = new THREE.Shape(ring.map(([x, z]) => new THREE.Vector2(x, -z)));
    return new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.01, y1 - y0), bevelEnabled: false, curveSegments: 1 }).rotateX(-Math.PI / 2).translate(0, y0, 0);
  };
  const tris = pts => {
    const arr = new Float32Array(pts.length * 3);
    pts.forEach((p, i) => { arr[i * 3] = p[0]; arr[i * 3 + 1] = p[1]; arr[i * 3 + 2] = p[2]; });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    g.computeVertexNormals();
    return g;
  };
  const edges = (ring, minL = 0.5) => {
    const out = [];
    for (let k = 0; k < ring.length; k++) {
      const a = ring[k], b = ring[(k + 1) % ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < minL) continue;
      const t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
      out.push({ a, b, l, t, n: [t[1], -t[0]], fr: frame(a[0], a[1], Math.atan2(t[1], t[0])) });
    }
    return out;
  };
  const scaleRing = (ring, k) => {
    const [cx, cz] = centroid(ring);
    return ring.map(([x, z]) => [cx + (x - cx) * k, cz + (z - cz) * k]);
  };
  const safeInset = ring => scaleRing(ring, 0.90);
  const hollowParapet = (ring, y0, y1) => ext([ring], y0, y1);
  const polyLimasan = (ring, y0, rise) => ext([ring], y0, y0 + rise);

  const matCache = new Map();
  const dummyMat = key => {
    if (!matCache.has(key)) {
      const m = new THREE.MeshStandardMaterial({ color: 0xcccccc, roughness: 0.55 });
      m.userData.archKey = String(key);
      matCache.set(key, m);
    }
    return matCache.get(key);
  };
  const wrapArch = key => (m, explicitKey) => {
    m.userData.archKey = explicitKey || key;
    return m;
  };

  const puts = [];
  const LMK = {
    put(mat, geo, fid = -1) {
      assert.ok(mat && typeof mat === 'object', 'LMK.put received null/undefined material');
      assert.ok(geo && geo.attributes?.position, 'LMK.put received invalid geometry');
      const arr = geo.attributes.position.array;
      assert.ok(arr.length >= 9, 'degenerate geometry emitted');
      let cx = 0, cy = 0, cz = 0;
      const n = arr.length / 3;
      for (let i = 0; i < arr.length; i += 3) {
        assert.ok(Number.isFinite(arr[i]) && Number.isFinite(arr[i + 1]) && Number.isFinite(arr[i + 2]), 'non-finite vertex');
        cx += arr[i]; cy += arr[i + 1]; cz += arr[i + 2];
      }
      puts.push({ fid, matKey: mat.userData?.archKey || '', cx: cx / n, cy: cy / n, cz: cz / n, verts: n });
    },
  };
  const fids = { w492106148: 101, w501876125: 125, w501876124: 124, w501876123: 123 };
  const bMap = new Map(REC.b.map(b => [b.id, b]));
  const addDet = (id, fn) => {
    const rec = bMap.get(id);
    assert.ok(rec, `${id} missing from OSM extract`);
    const ring = pts2(rec.r[0]);
    const [cx, cz] = centroid(ring);
    fn({ fid: fids[id] || 1, ring, cx, cz, scaleR: (rg, k) => scaleRing(rg, k) });
  };
  const extraTrees = [];
  const sterile = [];
  const occ = [];
  const base = {
    REC, pts2, LMK, OCC: occ, addDet, box, centroid, cyl, edges, ext,
    archSolidPBR: wrapArch('archSolid'), archGlassPBR: wrapArch('archGlass'),
    LK: { frame, hollowParapet, polyLimasan, safeInset, box, cyl, tris },
    w1PO: {}, state: { EXTRA_TREES: extraTrees }, CUSTOM_STERILE_RECTS: sterile,
  };
  const ctx = new Proxy(base, {
    get(target, prop) {
      if (prop in target) return target[prop];
      return dummyMat(prop);
    },
  });

  initPetojoSchoolCluster(ctx);

  assert.ok(puts.length >= 650, `expected dense school-cluster geometry, got ${puts.length}`);
  for (const [id, fid] of Object.entries(fids)) {
    const n = puts.filter(p => p.fid === fid).length;
    assert.ok(n >= 45, `${id} emitted only ${n} parts`);
  }
  const keyCount = key => puts.filter(p => p.matKey === key).length;
  for (const key of ['ptoSmanOrange', 'ptoSmanGreen', 'ptoCourtBlue', 'ptoTurf', 'ptoRoadRed', 'ptoGateYellow', 'ptoRoofMem', 'ptoCoreGlass', 'ptoTurfLight', 'ptoPebbleWash', 'ptoCanopyMetal', 'ptoWoodBench', 'ptoPondWater']) {
    assert.ok(keyCount(key) > 0, `missing semantic material evidence ${key}`);
  }
  assert.ok(sterile.length >= 2, 'courtyard and frontage exclusions must suppress random furniture');
  for (const key of ['ptoMembraneWhite', 'ptoSportsMesh']) {
    assert.equal(keyCount(key), 0, `do not restore the retired geometry material ${key}`);
  }
  const canopy = puts.filter(p => p.matKey === 'ptoCanopyMetal' && p.cy > 3 && p.cy < 5);
  assert.ok(canopy.some(p => p.verts === 72), 'the canopy must emit a sloped metal skin');
  const canopyLocal = p => {
    const x = p.cx + 1566.2, z = p.cz + 1794.5;
    const c = Math.cos(-0.2936437), s = Math.sin(-0.2936437);
    return [c * x + s * z, -s * x + c * z];
  };
  for (const dv of [-6.9, -3.2, 0.5, 4.2]) {
    const members = canopy.filter(p => {
      const [u, v] = canopyLocal(p);
      return Math.abs(u) < 4.3 && Math.abs(v - dv) < 0.03;
    });
    assert.equal(members.length, 7, `canopy truss must connect to the existing post frame at v=${dv}`);
  }
  const trees = extraTrees.filter(([x, z]) => x >= -1615 && x <= -1495 && z >= -1845 && z <= -1725);
  assert.ok(trees.length >= 20, `expected mature Sangaji/campus green tunnel trees, got ${trees.length}`);
  for (const [, , sp] of trees) {
    assert.ok(['ketapang_tier', 'tabebuya_yel', 'palem', 'semak_tropis'].includes(sp), `unsupported or overly wide species ${sp}`);
  }

  const inside = (x, z, ring) => {
    let ins = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, zi] = ring[i], [xj, zj] = ring[j];
      if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / ((zj - zi) || 1e-9) + xi) ins = !ins;
    }
    return ins;
  };
  const buildingRings = REC.b.map(b => [b.id, pts2(b.r[0])]);
  for (const [x, z, label] of [
    [-1552.0, -1787.5, 'SMAN courtyard court'],
    [-1526.7, -1810.5, 'SBM parking/drop-off'],
    [-1521.8, -1805.0, 'SBM gate'],
    [-1520.6, -1778.1, 'SMAN gate'],
  ]) {
    assert.equal(buildingRings.some(([, ring]) => inside(x, z, ring)), false, `${label} must remain collision-clear of building footprints`);
  }

  const c = Math.cos(-0.2936437), s = Math.sin(-0.2936437);
  // Maps locates both campuses west of Sangaji, with the No. 20 blocks
  // north of SMAN 25 No. 22–24. Test against the repo's actual OSM road.
  const sangaji = REC.r.find(r => r.id === 'w1001361831');
  assert.ok(sangaji && /Sangaji/.test(sangaji.n));
  const line = pts2(sangaji.p);
  const sangajiXAt = z => {
    for (let i = 1; i < line.length; i++) {
      const [ax, az] = line[i - 1], [bx, bz] = line[i];
      if (az <= z && z <= bz && bz > az) return ax + (bx - ax) * (z - az) / (bz - az);
    }
    return NaN;
  };
  const campusCenters = Object.fromEntries(Object.keys(fids).map(id => [id, centroid(pts2(bMap.get(id).r[0]))]));
  for (const [id, [x, z]] of Object.entries(campusCenters)) {
    assert.ok(x < sangajiXAt(z), `${id} must be west of Jalan A. M. Sangaji`);
  }
  for (const id of Object.keys(PETOJO_SCHOOL_CLUSTER_CURATION)) {
    assert.ok(campusCenters[id][1] < campusCenters.w492106148[1], `${id} must remain north of SMAN 25`);
  }

  const uv = (x, z) => {
    const dx = x + 1549, dz = z + 1769;
    return [dx * c + dz * s, dx * -s + dz * c];
  };
  assert.match(src, /slopedPanelGeo\(fm, -4\.85, 4\.85, -7\.75, 4\.75, 4\.92, 3\.58, 0\.13, 'u'\)/, 'motor canopy must slope outward from the attached classroom-wing edge');
  assert.match(src, /\[-1504\.0, -1782\.5, -1509\.5, -1781\.0, 5\.2\]/, 'SMAN service-lane curb-cut apron must remain aligned to the OSM access connector');

  const [mu, mv] = uv(-1566.2, -1794.5);
  assert.ok(mu > -14.8 && mu < -8.0 && mv > -33.5 && mv < -25.0, `motor canopy must sit in the open east strip, got u=${mu.toFixed(2)} v=${mv.toFixed(2)}`);
});
