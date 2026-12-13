import * as THREE from 'three';

/**
 * City-wide merged meshes (flyover steel, JPO decks, haltes, river walls, fences) used to be one draw each.
 * Their bounding sphere covered the whole city, so the frustum never culled them: every frame, and every
 * shadow pass, pushed all of their triangles through the vertex stage no matter where the camera was.
 *
 * splitGeometryByGrid partitions a non-indexed triangle soup by triangle centroid into square cells and
 * returns one geometry per occupied cell. Triangles are copied whole, in order, so the rendered result is
 * identical; only culling granularity changes.
 */
export function splitGeometryByGrid(geometry, cell) {
  const pos = geometry.attributes.position;
  if (!pos || geometry.index || pos.count % 3 !== 0 || !(cell > 0) || !Number.isFinite(cell)) return null;
  // A partial draw range is expressed in source vertex order, not per-cell vertex order.
  if (geometry.drawRange.start !== 0 || geometry.drawRange.count < pos.count) return null;
  const p = pos.array, tris = pos.count / 3, keys = new Int32Array(tris), counts = [], columns = new Map();
  for (let t = 0; t < tris; t++) {
    const o = t * 9;
    const gx = Math.floor((p[o] + p[o + 3] + p[o + 6]) / (3 * cell)), gz = Math.floor((p[o + 2] + p[o + 5] + p[o + 8]) / (3 * cell));
    let column = columns.get(gx);
    if (!column) columns.set(gx, column = new Map());
    let id = column.get(gz);
    if (id === undefined) { id = counts.length; column.set(gz, id); counts.push(0); }
    keys[t] = id; counts[id]++;
  }
  if (counts.length < 2) return null;
  const parts = [];
  for (const n of counts) {
    const g = new THREE.BufferGeometry();
    for (const name in geometry.attributes) {
      const a = geometry.attributes[name];
      const len = n * 3 * a.itemSize;
      const b = a.isFloat16BufferAttribute ? new THREE.Float16BufferAttribute(len, a.itemSize, a.normalized)
        : new THREE.BufferAttribute(new a.array.constructor(len), a.itemSize, a.normalized);
      b.setUsage(a.usage); b.gpuType = a.gpuType; b.name = a.name;
      g.setAttribute(name, b);
    }
    parts.push(g);
  }
  // Consecutive triangles from one source primitive usually land together. Copy those
  // runs once per attribute, without map lookups or a subarray view for every triangle.
  const written = new Uint32Array(parts.length);
  for (let t = 0; t < tris;) {
    const id = keys[t];
    let end = t + 1;
    while (end < tris && keys[end] === id) end++;
    for (const name in geometry.attributes) {
      const a = geometry.attributes[name], sz = a.itemSize * 3;
      parts[id].attributes[name].array.set(a.array.subarray(t * sz, end * sz), written[id] * sz);
    }
    written[id] += end - t;
    t = end;
  }
  for (const g of parts) { g.computeBoundingBox(); g.computeBoundingSphere(); }
  return parts;
}

const PARKED = new THREE.Sphere(new THREE.Vector3(0, -1e9, 0), 1);

/**
 * Replace each not-yet-uploaded, city-spanning static mesh with per-cell children. The original object stays
 * in place as their parent (so code holding a reference can still toggle `.visible`), with an empty geometry.
 * Returns the number of meshes split. Safe to call repeatedly: each mesh is examined once.
 */
export function createGiantMeshSplitter(ctx, opts = {}) {
  const cell = opts.cell ?? 1024, minRadius = opts.minRadius ?? 1200, minVerts = opts.minVerts ?? 45000;
  const seen = new WeakSet();
  const stats = { split: 0, children: 0, verts: 0 };
  const EMPTY = new THREE.BufferGeometry();
  EMPTY.setAttribute('position', new THREE.BufferAttribute(new Float32Array(0), 3));
  EMPTY.boundingSphere = PARKED; EMPTY.boundingBox = new THREE.Box3();

  function eligible(o) {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.isBatchedMesh || !o.frustumCulled || o.userData?.dyn || o.userData?.noSplit) return false;
    const g = o.geometry;
    if (!g || g.index || Array.isArray(o.material) || g.groups.length || Object.keys(g.morphAttributes || {}).length) return false;
    const pos = g.attributes.position;
    if (!pos || pos.count < minVerts || pos.count % 3 !== 0 || !(pos.array instanceof Float32Array)) return false;
    for (const name in g.attributes) { const a = g.attributes[name]; if (!a.array || a.isInterleavedBufferAttribute || a.usage !== THREE.StaticDrawUsage || a.count !== pos.count) return false; }
    if (!g.boundingSphere) g.computeBoundingSphere();
    return g.boundingSphere.radius >= minRadius;
  }

  function split(o) {
    const src = o.geometry, parts = splitGeometryByGrid(src, cell);
    if (!parts) return false;
    const pickable = ctx.PICK ? ctx.PICK.includes(o) : false;
    for (const g of parts) {
      for (const name in g.attributes) {
        const a = src.attributes[name];
        if (a._cpuDropBound) { const b = g.attributes[name]; b._cpuDropBound = true; b.onUpload(function dropAfterUpload() { this.array = null; }); }
      }
      const m = new THREE.Mesh(g, o.material);
      m.castShadow = o.castShadow; m.receiveShadow = o.receiveShadow; m.renderOrder = o.renderOrder; m.layers.mask = o.layers.mask;
      m.name = o.name; m.userData = Object.assign({}, o.userData);
      if (o.customDepthMaterial) m.customDepthMaterial = o.customDepthMaterial;
      if (o.customDistanceMaterial) m.customDistanceMaterial = o.customDistanceMaterial;
      m.matrixAutoUpdate = false; m.updateMatrix();
      o.add(m);
      if (pickable) ctx.PICK.push(m);
      stats.children++;
    }
    stats.split++; stats.verts += src.attributes.position.count;
    o.geometry = EMPTY;
    src.dispose();
    o.updateMatrixWorld(true);
    return true;
  }

  function run(budgetMs = Infinity) {
    const t0 = budgetMs < Infinity ? performance.now() : 0;
    let n = 0;
    let stopped = false;
    const visit = o => {
      if (stopped) return;
      if (o.isMesh && !seen.has(o)) {
        seen.add(o);
        if (eligible(o) && split(o)) {
          n++;
          if (budgetMs < Infinity && (performance.now() - t0) >= budgetMs) stopped = true;
          return;
        }
      }
      const ch = o.children;
      for (let i = 0; i < ch.length && !stopped; i++) visit(ch[i]);
    };
    visit(ctx.scene);
    if (n) { ctx.state._rescanShadows = true; ctx.state._staticVisDirty = true; if (ctx.SH) ctx.SH.needStatic = true; ctx.rebuildPickIndex?.(); }
    return n;
  }

  return { run, stats };
}

// Split dense opaque landmark batches before merging, while primitive bounds
// still exist. Keep each primitive intact and preserve source order in a bin.
// The original key still owns LOD and streaming. Only draw bounds get tighter.
export function* landmarkDrawGroups(cells, enabled = true) {
  for (const entry of cells) {
    const [key, part] = entry;
    if (!enabled || part.length < 2) { yield entry; continue; }
    let vertices = 0, x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const g of part) {
      const { min, max } = g.boundingBox;
      const x = (min.x + max.x) * 0.5, z = (min.z + max.z) * 0.5;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x);
      z0 = Math.min(z0, z); z1 = Math.max(z1, z);
      vertices += g.attributes.position.count;
    }
    if (vertices < 36000 || Math.max(x1-x0, z1-z0) < 320) { yield entry; continue; }
    const xm = x1-x0 >= 320 ? (x1+x0)*0.5 : Infinity;
    const zm = z1-z0 >= 320 ? (z1+z0)*0.5 : Infinity;
    const bins = [[], [], [], []];
    for (const g of part) {
      const { min, max } = g.boundingBox;
      const ix = (min.x + max.x) * 0.5 >= xm ? 1 : 0;
      const iz = (min.z + max.z) * 0.5 >= zm ? 2 : 0;
      bins[ix + iz].push(g);
    }
    part.length = 0;
    for (const bin of bins) if (bin.length) yield [key, bin];
  }
}

// Bucket complete instances once at build time. Each draw can then use
// Three's native bounds for the viewing camera and each shadow camera.
export function instanceCells(placements, size) {
  const bins = new Map();
  for (const p of placements) {
    const key = Math.floor(p.x / size) + ',' + Math.floor(p.z / size);
    let bin = bins.get(key);
    if (!bin) bins.set(key, bin = []);
    bin.push(p);
  }
  return bins.values();
}
