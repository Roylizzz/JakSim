import * as THREE from 'three';

/**
 * Build-time architectural face cleaner & semantic coplanar deduplicator.
 *
 * Runs ONCE during LMK flush (0 per-frame GPU/CPU cost) grouped by building `fid`:
 *  1) Internal touching opposite-normal faces (`dot < -0.985`, `|d1 + d2| <= 0.02 m`, e.g. stacked
 *     floor/tier caps or column bases resting on a slab): strips completely hidden triangles.
 *  2) Coplanar / near-coplanar same-normal faces (`dot > 0.985`, `|d1 - d2| <= 0.022 m`): resolves
 *     deterministically by semantic material role priority (`signage > trim > facade > glass > ground/roof`)
 *     and outer plane offset, stripping occluded duplicate triangles before they ever reach WebGL.
 *
 * Uses exact 2D triangle-set coverage on the shared plane (4-point interior test per triangle:
 * centroid + 3 vertices shrunk 5% inward), so it works identically on convex boxes AND concave
 * L-shaped, T-shaped, U-shaped, and courtyard-hole footprints without false hole-punching.
 */

export const SEMANTIC_ROLE_RANK = Object.freeze({
  ground: 1,
  roof: 1,
  glass: 2,
  facade: 3,
  trim: 4,
  planter_fill: 4,
  marking: 5,
  signage: 6,
});

export function inferSemanticRoleRank(mat, auditMeta) {
  const role = auditMeta?.role || '';
  if (role === 'signage' || role === 'logo') return SEMANTIC_ROLE_RANK.signage;
  if (role === 'decal' || role === 'marking') return SEMANTIC_ROLE_RANK.marking;
  if (role === 'soil' || role === 'planter_fill') return SEMANTIC_ROLE_RANK.planter_fill;
  if (role === 'trim' || role === 'frame' || role === 'mullion' || role === 'parapet' || role === 'planter_rim') return SEMANTIC_ROLE_RANK.trim;
  if (role === 'glass') return SEMANTIC_ROLE_RANK.glass;
  if (role === 'ground' || role === 'roof' || role === 'road' || role === 'sidewalk' || role === 'apron') return SEMANTIC_ROLE_RANK.ground;
  if (role === 'facade') return SEMANTIC_ROLE_RANK.facade;

  const mKey = mat?.userData?.patchKey || mat?.name || '';
  const origKey = mat?.userData?.origKey || '';
  const key = origKey || mKey;
  if (mKey === 'chan3d_shared' || /sign|logo|3d|letter|glow|led/i.test(key)) return SEMANTIC_ROLE_RANK.signage;
  if (/(Stripe|Zebra|Mark|Zoss|Bike)/i.test(key)) return SEMANTIC_ROLE_RANK.marking;
  if (/(Soil|Mulch)/i.test(key)) return SEMANTIC_ROLE_RANK.planter_fill;
  if (/mull|trim|cornice|parapet|pilast|frame|rail|gold|brass|steel|alu|bronze/i.test(key)) return SEMANTIC_ROLE_RANK.trim;
  if (mKey === 'archGlassPBR_shared' || /glass|win[A-Z]/i.test(key)) return SEMANTIC_ROLE_RANK.glass;
  if (/(Roof|Pool|Lawn|Turf|Track|Plaza|Asph|Pad|Court|Apron|Deck)/i.test(key)) return SEMANTIC_ROLE_RANK.ground;
  return SEMANTIC_ROLE_RANK.facade;
}

const PLANE_STEP = 0.030; // 3.0 cm quantization bucket; compare bucket and bucket + 1

/* Plane keys are exact numbers instead of strings: a string per triangle was most of this pass's time and garbage.
   Normal components are ints in [-16, 16] (33 values each) and the bucket fits 21 bits, so the packing is exact.
   A non-finite or out-of-range bucket falls back to the old string key; strings and numbers never share a Map key.
   The neighbour bucket is always planeKey(..., dBkt + 1), so both sides of the number/string boundary agree. */
const D_OFF = 1 << 20;
export function planeKey(qx, qy, qz, dBkt) {
  if (dBkt > -D_OFF && dBkt < D_OFF) return (((qx + 16) * 33 + (qy + 16)) * 33 + (qz + 16)) * (D_OFF * 2) + (dBkt + D_OFF);
  return `${qx},${qy},${qz},${dBkt}`;
}

/* Exact duplicate-triangle set over 7 numbers per triangle. Equality matches the old `${...}` string key: -0 equals 0, NaN equals NaN. */
let dupRows = new Float64Array(7 * 1024);
let dupTable = new Int32Array(2048);
const sameNum = (a, b) => a === b || (a !== a && b !== b);
const DUP_KEEP_TRIS = 1 << 16;
/** Rows currently held by the duplicate-triangle scratch (for tests). */
export const dedupScratchTris = () => dupRows.length / 7;
function dupReset(nTris) {
  if (dupRows.length < nTris * 7) dupRows = new Float64Array(nTris * 7);
  let cap = 16;
  while (cap < nTris * 2) cap <<= 1;
  if (dupTable.length < cap) dupTable = new Int32Array(cap);
  dupTable.fill(0, 0, cap);
  return cap - 1;
}
/** Returns true if the row was already present; otherwise stores it under slot id `t`. */
function dupSeen(mask, t, a0, a1, a2, a3, a4, a5, a6) {
  let h = Math.imul(a0 | 0, 0x9E3779B1) ^ Math.imul(a1 | 0, 0x85EBCA77) ^ Math.imul(a2 | 0, 0xC2B2AE3D);
  h = Math.imul(h ^ (a3 | 0), 0x27D4EB2F) ^ Math.imul(a4 | 0, 0x165667B1);
  h = Math.imul(h ^ (a5 | 0), 0x9E3779B1) ^ Math.imul(a6 | 0, 0x85EBCA77);
  h ^= h >>> 15;
  for (let s = h & mask; ; s = (s + 1) & mask) {
    const e = dupTable[s];
    if (e === 0) {
      const o = t * 7;
      dupRows[o] = a0; dupRows[o + 1] = a1; dupRows[o + 2] = a2; dupRows[o + 3] = a3;
      dupRows[o + 4] = a4; dupRows[o + 5] = a5; dupRows[o + 6] = a6;
      dupTable[s] = t + 1;
      return false;
    }
    const o = (e - 1) * 7;
    if (sameNum(dupRows[o], a0) && sameNum(dupRows[o + 1], a1) && sameNum(dupRows[o + 2], a2) && sameNum(dupRows[o + 3], a3)
      && sameNum(dupRows[o + 4], a4) && sameNum(dupRows[o + 5], a5) && sameNum(dupRows[o + 6], a6)) return true;
  }
}

function dominantAxis(nx, ny, nz) {
  const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
  if (ay >= ax && ay >= az) return 1; // Y-normal -> project onto (X, Z)
  if (ax >= az) return 0;             // X-normal -> project onto (Z, Y)
  return 2;                           // Z-normal -> project onto (X, Y)
}

function canonicalNormalSign(qx, qy, qz) {
  if (qx !== 0) return qx > 0 ? 1 : -1;
  if (qy !== 0) return qy > 0 ? 1 : -1;
  return qz >= 0 ? 1 : -1;
}

function pointInTri2D(px, py, ax, ay, bx, by, cx, cy) {
  const v0x = cx - ax, v0y = cy - ay;
  const v1x = bx - ax, v1y = by - ay;
  const v2x = px - ax, v2y = py - ay;
  const dot00 = v0x * v0x + v0y * v0y;
  const dot01 = v0x * v1x + v0y * v1y;
  const dot02 = v0x * v2x + v0y * v2y;
  const dot11 = v1x * v1x + v1y * v1y;
  const dot12 = v1x * v2x + v1y * v2y;
  const denom = dot00 * dot11 - dot01 * dot01;
  if (Math.abs(denom) < 1e-10) return false;
  const inv = 1 / denom;
  const u = (dot11 * dot02 - dot01 * dot12) * inv;
  if (u < -1e-3 || u > 1.001) return false;
  const v = (dot00 * dot12 - dot01 * dot02) * inv;
  return v >= -1e-3 && (u + v) <= 1.001;
}

function pointCoveredByPatch(px, py, patch) {
  if (px < patch.u0 - 1e-3 || px > patch.u1 + 1e-3 || py < patch.v0 - 1e-3 || py > patch.v1 + 1e-3) return false;
  const tris = patch.tri2d;
  for (let i = 0; i < tris.length; i += 10) {
    if (px < tris[i + 6] - 1e-3 || px > tris[i + 7] + 1e-3 || py < tris[i + 8] - 1e-3 || py > tris[i + 9] + 1e-3) continue;
    if (pointInTri2D(px, py, tris[i], tris[i + 1], tris[i + 2], tris[i + 3], tris[i + 4], tris[i + 5])) return true;
  }
  return false;
}

/** True if triangle `idx` of patch `src` (centroid + 3 slightly-inset corners) is 100% covered by `occ`. */
function triCoveredByPatch(src, triOffset, occ) {
  const t = src.tri2d;
  const ax = t[triOffset], ay = t[triOffset + 1];
  const bx = t[triOffset + 2], by = t[triOffset + 3];
  const cx = t[triOffset + 4], cy = t[triOffset + 5];
  const mx = (ax + bx + cx) / 3, my = (ay + by + cy) / 3;
  if (!pointCoveredByPatch(mx, my, occ)) return false;
  if (!pointCoveredByPatch(ax + (mx - ax) * 0.06, ay + (my - ay) * 0.06, occ)) return false;
  if (!pointCoveredByPatch(bx + (mx - bx) * 0.06, by + (my - by) * 0.06, occ)) return false;
  if (!pointCoveredByPatch(cx + (mx - cx) * 0.06, cy + (my - cy) * 0.06, occ)) return false;
  return true;
}

function compactGeometry(geo, deadTris) {
  const pos = geo.attributes.position;
  const vCount = pos.count;
  const nTris = (vCount / 3) | 0;
  let keepTris = 0;
  for (let t = 0; t < nTris; t++) if (!deadTris[t]) keepTris++;
  if (keepTris === nTris) return 0;
  const removed = nTris - keepTris;
  if (keepTris === 0) {
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(0), 3));
    geo.boundingBox = new THREE.Box3();
    return removed;
  }
  const newVerts = keepTris * 3;
  for (const name of Object.keys(geo.attributes)) {
    const attr = geo.attributes[name];
    const itemSize = attr.itemSize;
    const src = attr.array;
    const Ctor = src.constructor;
    const dst = new Ctor(newVerts * itemSize);
    const triStride = itemSize * 3;
    let wi = 0;
    for (let t = 0; t < nTris; t++) {
      if (deadTris[t]) continue;
      const srcOff = t * triStride;
      dst.set(src.subarray(srcOff, srcOff + triStride), wi);
      wi += triStride;
    }
    const nextAttr = attr.isFloat16BufferAttribute
      ? new THREE.Float16BufferAttribute(dst, itemSize, attr.normalized)
      : new THREE.BufferAttribute(dst, itemSize, attr.normalized);
    geo.setAttribute(name, nextAttr);
  }
  geo.computeBoundingBox();
  return removed;
}

/**
 * Clean coplanar & internal touching faces across opaque parts sharing the same `fid`.
 * Mutates geometries in-place (compacting removed triangles) and returns removal statistics.
 *
 * @param {Array<{ geo: THREE.BufferGeometry, roleRank: number, fid: number, isTransparent?: boolean }>} items
 */
export function cleanCoplanarAndInternalFaces(items) {
  const stats = { buildings: 0, internalCulled: 0, coplanarCulled: 0, selfDupCulled: 0, trisRemoved: 0 };
  if (!items || items.length === 0) return stats;

  // Group BOTH `fid >= 0` (per-building) AND `fid < 0` (streetscape, corridors, plazas, planters via 32m spatial cells!)
  const groups = new Map();
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (!it || it.isTransparent || !it.geo?.attributes?.position) continue;
    if (it.geo.index) continue;
    let gKey;
    if (it.fid >= 0) {
      gKey = `f_${it.fid}`;
    } else {
      if (!it.geo.boundingBox) it.geo.computeBoundingBox();
      const bb = it.geo.boundingBox;
      if (!bb || bb.isEmpty()) continue;
      const cx = (bb.min.x + bb.max.x) * 0.5;
      const cz = (bb.min.z + bb.max.z) * 0.5;
      gKey = `c_${Math.floor(cx / 32)},${Math.floor(cz / 32)}`;
    }
    let arr = groups.get(gKey);
    if (!arr) { arr = []; groups.set(gKey, arr); }
    arr.push(it);
  }

  for (const parts of groups.values()) {
    stats.buildings++;

    const planeBuckets = new Map();
    const deadByPart = new Array(parts.length);

    const markTriDead = (patch, localIdx, kind) => {
      if (!patch.triDead) patch.triDead = new Uint8Array(patch.tris.length);
      if (patch.triDead[localIdx]) return;
      patch.triDead[localIdx] = 1;
      const pi = patch.partIdx;
      let flags = deadByPart[pi];
      if (!flags) {
        const nTris = (parts[pi].geo.attributes.position.array.length / 9) | 0;
        flags = new Uint8Array(nTris);
        deadByPart[pi] = flags;
      }
      flags[patch.tris[localIdx]] = 1;
      if (kind === 'internal') stats.internalCulled++;
      else if (kind === 'self') stats.selfDupCulled++;
      else stats.coplanarCulled++;
    };

    for (let pi = 0; pi < parts.length; pi++) {
      const geo = parts[pi].geo;
      const pos = geo.attributes.position.array;
      const nTris = (pos.length / 9) | 0;
      if (nTris === 0) continue;
      const partPatchMap = new Map();
      // Intra-part exact/coplanar duplicate triangle table (strips duplicate roof/slab caps inside a single BufferGeometry!)
      const dupMask = dupReset(nTris);

      for (let t = 0; t < nTris; t++) {
        const o = t * 9;
        const x0 = pos[o], y0 = pos[o + 1], z0 = pos[o + 2];
        const x1 = pos[o + 3], y1 = pos[o + 4], z1 = pos[o + 5];
        const x2 = pos[o + 6], y2 = pos[o + 7], z2 = pos[o + 8];
        const e1x = x1 - x0, e1y = y1 - y0, e1z = z1 - z0;
        const e2x = x2 - x0, e2y = y2 - y0, e2z = z2 - z0;
        const cx = e1y * e2z - e1z * e2y;
        const cy = e1z * e2x - e1x * e2z;
        const cz = e1x * e2y - e1y * e2x;
        const len = Math.hypot(cx, cy, cz);
        if (len < 1e-5) continue;
        const invL = 1 / len;
        const nx = cx * invL, ny = cy * invL, nz = cz * invL;
        const d = nx * x0 + ny * y0 + nz * z0;

        // Deduplicate identical same-normal triangles within the same part (quantized to 5mm)
        const qx0 = Math.round(nx * 16), qy0 = Math.round(ny * 16), qz0 = Math.round(nz * 16);
        const mx = Math.round((x0 + x1 + x2) * 66.7);
        const my = Math.round((y0 + y1 + y2) * 66.7);
        const mz = Math.round((z0 + z1 + z2) * 66.7);
        const arQ = Math.round(len * 50);
        if (dupSeen(dupMask, t, qx0, qy0, qz0, mx, my, mz, arQ)) {
          let flags = deadByPart[pi];
          if (!flags) { flags = new Uint8Array(nTris); deadByPart[pi] = flags; }
          flags[t] = 1;
          stats.selfDupCulled++;
          continue;
        }

        const sgn = canonicalNormalSign(qx0, qy0, qz0);
        const cqx = qx0 * sgn, cqy = qy0 * sgn, cqz = qz0 * sgn;
        const dCanon = d * sgn;
        const dBkt = Math.round(dCanon / PLANE_STEP);

        const axis = dominantAxis(nx, ny, nz);
        let u0, v0, u1, v1, u2, v2;
        if (axis === 1) { u0 = x0; v0 = z0; u1 = x1; v1 = z1; u2 = x2; v2 = z2; }
        else if (axis === 0) { u0 = z0; v0 = y0; u1 = z1; v1 = y1; u2 = z2; v2 = y2; }
        else { u0 = x0; v0 = y0; u1 = x1; v1 = y1; u2 = x2; v2 = y2; }
        const pu0 = Math.min(u0, u1, u2), pu1 = Math.max(u0, u1, u2);
        const pv0 = Math.min(v0, v1, v2), pv1 = Math.max(v0, v1, v2);

        const patchKey = planeKey(qx0, qy0, qz0, dBkt);
        let patch = partPatchMap.get(patchKey);
        if (!patch) {
          patch = {
            partIdx: pi,
            roleRank: parts[pi].roleRank,
            nx, ny, nz, d,
            cqx, cqy, cqz, dBkt, bKey: planeKey(cqx, cqy, cqz, dBkt),
            u0: pu0, u1: pu1, v0: pv0, v1: pv1,
            tris: [],
            tri2d: [],
            triDead: null,
          };
          partPatchMap.set(patchKey, patch);
          let bArr = planeBuckets.get(patch.bKey);
          if (!bArr) { bArr = []; planeBuckets.set(patch.bKey, bArr); }
          bArr.push(patch);
        } else {
          if (pu0 < patch.u0) patch.u0 = pu0;
          if (pu1 > patch.u1) patch.u1 = pu1;
          if (pv0 < patch.v0) patch.v0 = pv0;
          if (pv1 > patch.v1) patch.v1 = pv1;
        }
        patch.tris.push(t);
        patch.tri2d.push(u0, v0, u1, v1, u2, v2, pu0, pu1, pv0, pv1);
      }
    }

    const cullCoveredTris = (victim, occluder, kind) => {
      const n = victim.tris.length;
      for (let ti = 0; ti < n; ti++) {
        if (victim.triDead && victim.triDead[ti]) continue;
        const off = ti * 10;
        const t2 = victim.tri2d;
        // Quick AABB reject against occluder patch
        if (t2[off + 6] < occluder.u0 - 1e-3 || t2[off + 7] > occluder.u1 + 1e-3 ||
            t2[off + 8] < occluder.v0 - 1e-3 || t2[off + 9] > occluder.v1 + 1e-3) continue;
        if (triCoveredByPatch(victim, off, occluder)) {
          markTriDead(victim, ti, kind);
        }
      }
    };

    if (parts.length >= 2) {
      for (const patches of planeBuckets.values()) {
        const sample = patches[0];
        const nextKey = planeKey(sample.cqx, sample.cqy, sample.cqz, sample.dBkt + 1);
        const nextPatches = planeBuckets.get(nextKey);

        const comparePair = (A, B) => {
          if (A.partIdx === B.partIdx) return;
          const dotN = A.nx * B.nx + A.ny * B.ny + A.nz * B.nz;
          const isOpp = dotN < -0.985;
          const isSame = dotN > 0.985;
          if (!isOpp && !isSame) return;

          const dDiff = isOpp ? Math.abs(A.d + B.d) : Math.abs(A.d - B.d);
          if (dDiff > (isOpp ? 0.022 : 0.028)) return;

          // 2D AABB overlap guard
          const ovU = Math.min(A.u1, B.u1) - Math.max(A.u0, B.u0);
          if (ovU <= 0.02) return;
          const ovV = Math.min(A.v1, B.v1) - Math.max(A.v0, B.v0);
          if (ovV <= 0.02) return;

          if (isOpp) {
            // Internal touching opposite-normal faces: any triangle of A 100% covered by B is hidden inside B (and vice-versa!)
            // Evaluate BOTH before marking so mutually identical stacked caps both get culled cleanly!
            const aKill = [], bKill = [];
            for (let ti = 0; ti < A.tris.length; ti++) {
              if (A.triDead && A.triDead[ti]) continue;
              if (triCoveredByPatch(A, ti * 10, B)) aKill.push(ti);
            }
            for (let ti = 0; ti < B.tris.length; ti++) {
              if (B.triDead && B.triDead[ti]) continue;
              if (triCoveredByPatch(B, ti * 10, A)) bKill.push(ti);
            }
            for (let i = 0; i < aKill.length; i++) markTriDead(A, aKill[i], 'internal');
            for (let i = 0; i < bKill.length; i++) markTriDead(B, bKill[i], 'internal');
          } else {
            // Same-normal coplanar z-fight: winner determined by semantic role priority, then outer plane offset `d`!
            const aWins = A.roleRank !== B.roleRank
              ? A.roleRank > B.roleRank
              : (Math.abs(A.d - B.d) > 0.002 ? A.d > B.d : A.partIdx < B.partIdx);
            if (aWins) cullCoveredTris(B, A, 'coplanar');
            else cullCoveredTris(A, B, 'coplanar');
          }
        };

        for (let i = 0; i < patches.length; i++) {
          for (let j = i + 1; j < patches.length; j++) comparePair(patches[i], patches[j]);
          if (nextPatches) {
            for (let j = 0; j < nextPatches.length; j++) comparePair(patches[i], nextPatches[j]);
          }
        }
      }
    }

    for (let pi = 0; pi < parts.length; pi++) {
      const flags = deadByPart[pi];
      if (!flags) continue;
      stats.trisRemoved += compactGeometry(parts[pi].geo, flags);
    }
  }

  // Scratch sized for one huge part must not stay pinned for the session.
  if (dupRows.length > DUP_KEEP_TRIS * 7) dupRows = new Float64Array(7 * 1024);
  if (dupTable.length > DUP_KEEP_TRIS * 2) dupTable = new Int32Array(2048);
  return stats;
}
