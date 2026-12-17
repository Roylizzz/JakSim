import { openPemudaBusway } from '../pemuda-island-plan.js';
import { IRTI_PARKING } from '../landmarks/irti-site-plan.js';
import { theresiaEdge } from './theresia-edge.js';
import { WISMA_LOT } from './wisma-mandiri-access.js';
import { onSugbkPaving, sugbkNoThroughTraffic } from '../landmarks/sugbk-loop.js';
import { isPaninLot, paninLane } from './panin-plan.js';
import { GAMBIR_PJ_ID, gambirStopRecord } from './gambir-public-plan.js';
import { gambirStationKerbs } from './gambir-station-cuts.js';
import { melatiAvenue, melatiCourt, melatiKerbCuts } from './melati-edges.js';
import { PlacementPages } from './placement-pages.js';
import { APL_JPO, aplJpoApproachClear } from './apl-jpo.js';
import { tubunJpoClear } from './ks-tubun-public-plan.js';
import { SARINAH_JPO, buildSarinahLanding } from './sarinah-jpo.js';
import { isThamrinPromenade } from './thamrin-verge.js';
import { platformEdge } from './thamrin-frontage.js';
import { pacificArrivalReserve } from './pacific-frontage-plan.js';
import { clashesWithPacificArrival } from './pacific-clearance.js';
import { gunawarmanCuts, gunawarmanSection } from './gunawarman-verges.js';
import { gunawarmanFurniture } from './gunawarman-furniture.js';
import { senopatiCuts, senopatiSection } from './senopati-verges.js';
import { openLoopKerb } from './scbd-loop.js';
import { westwayRefuge } from '../vegetation/scbd-westway-refuge.js';
import { blocksParkApproach } from '../landmarks/scbd-promenade-plan.js';
import { gbkSouthNoStalls, gbkSouthKerbCuts, isGbkSouthLot } from './gbk-south-access.js';
import { SCBD_COURTS } from '../landmarks/scbd-court-ids.js';
import { EQUITY_WAY, crossingPlates, hasParkWalk } from './scbd-park-crossings.js';
import { openCidengKerb } from './cideng-network.js';
import { cutGambirKerb, GAMBIR_FRONTAGE } from './gambir-crossovers.js';
import * as THREE from 'three';
import { installCableCut } from '../../disaster/crater-shader.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildTransJakartaHaltes } from './transjakarta-haltes.js';
import { attachCpuDropOnUpload, wrapSharedGeometry } from '../tile-stream-manager.js';
import { getRoadCorridorIntel } from '../road-corridor-intel.js';
import { createLateShrubIntake } from '../vegetation/late-shrub-intake.js';
import { buildOsmSignageMeshes, buildJunctionRppjLines, selectRambuKindForRoadPoint, RAMBU_SLOT } from './osm-signage-atlas.js';
import { CIVIC_KIND, FRONT_ACCESS } from '../buildings/civic-taxonomy.js';
import { parcelApronStrips, parcelSterileStrips, privateClearOf } from '../arch/parcel-apron.js';
import { resolveJakartaDistrict, isEliteResidentialDistrict } from '../buildings/regional-grammars/jakarta-districts.js';
import { PKL_ROWS } from './pkl-rows.js';
import {
  classifyResidentialEntryRoads,
  solveRoadGatePlacement,
  solveCurbPropPlacement,
  solveCuldesacIslandPlacement,
} from './road-prop-solver.js';
import { emitResidentialAmenities } from './residential-amenities.js';
import { buildUnifiedApillSystem } from './apill-system.js';
import { installPropMotion } from '../../disaster/prop-motion.js';

function _buildStaticBandMesh(unitList, mat, streetDepthMat, CELL_S, C, uIdxArr, qBuf, count, nV, nI, bm, cx, cz) {
  const pos = new Float32Array(nV * 3);
  const nor = new Int8Array(nV * 3);
  const colA = new Uint8Array(nV * 3);
  const anc = new Int16Array(nV * 4);
  const idx = nV > 65535 ? new Uint32Array(nI) : new Uint16Array(nI);
  let vOff = 0, iOff = 0;
  for (let it = 0; it < count; it++) {
    const ud = unitList[uIdxArr[it]];
    const o = it * 10;
    const qx = qBuf[o], qy = qBuf[o + 1], qz = qBuf[o + 2], ang = qBuf[o + 3], sx = qBuf[o + 4], sy = qBuf[o + 5], sz = qBuf[o + 6];
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const isx = Math.abs(sx) > 1e-4 ? 1 / sx : 1, isy = Math.abs(sy) > 1e-4 ? 1 / sy : 1, isz = Math.abs(sz) > 1e-4 ? 1 / sz : 1;
    C.setRGB(qBuf[o + 7], qBuf[o + 8], qBuf[o + 9], THREE.SRGBColorSpace);
    const cr = C.r, cg = C.g, cb = C.b;
    const up = ud.p, un = ud.n, uc = ud.c, vc = ud.vCnt, mz = ud.mZ;
    const aqx = Math.max(-32767, Math.min(32767, Math.round(qx * 4)));
    const aqy = Math.max(-32767, Math.min(32767, Math.round(qy * 20)));
    const aqz = Math.max(-32767, Math.min(32767, Math.round(qz * 4)));
    const amz = Math.max(-32767, Math.min(32767, Math.round(mz * 100)));
    for (let v = 0; v < vc; v++) {
      const v3 = v * 3, d3 = (vOff + v) * 3, d4 = (vOff + v) * 4;
      const lx = up[v3] * sx, ly = up[v3 + 1] * sy, lz = up[v3 + 2] * sz;
      pos[d3] = qx + ca * lx + sa * lz;
      pos[d3 + 1] = qy + ly;
      pos[d3 + 2] = qz - sa * lx + ca * lz;
      const nlx = un[v3] * isx, nly = un[v3 + 1] * isy, nlz = un[v3 + 2] * isz;
      const wnx = ca * nlx + sa * nlz, wny = nly, wnz = -sa * nlx + ca * nlz;
      const invNl = 127 / (Math.hypot(wnx, wny, wnz) || 1);
      nor[d3] = Math.max(-127, Math.min(127, Math.round(wnx * invNl)));
      nor[d3 + 1] = Math.max(-127, Math.min(127, Math.round(wny * invNl)));
      nor[d3 + 2] = Math.max(-127, Math.min(127, Math.round(wnz * invNl)));
      const r8 = uc[v3] * cr * 255, g8 = uc[v3 + 1] * cg * 255, b8 = uc[v3 + 2] * cb * 255;
      colA[d3] = r8 >= 255 ? 255 : r8 <= 0 ? 0 : (r8 + 0.5) | 0;
      colA[d3 + 1] = g8 >= 255 ? 255 : g8 <= 0 ? 0 : (g8 + 0.5) | 0;
      colA[d3 + 2] = b8 >= 255 ? 255 : b8 <= 0 ? 0 : (b8 + 0.5) | 0;
      anc[d4] = aqx; anc[d4 + 1] = aqy; anc[d4 + 2] = aqz; anc[d4 + 3] = amz;
    }
    const ui = ud.idx;
    if (ui) {
      for (let j = 0; j < ui.length; j++) idx[iOff++] = vOff + ui[j];
    } else {
      for (let j = 0; j < vc; j++) idx[iOff++] = vOff + j;
    }
    vOff += vc;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3, true));
  g.setAttribute('color', new THREE.BufferAttribute(colA, 3, true));
  g.setAttribute('aStrAnchor', new THREE.BufferAttribute(anc, 4, false));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  attachCpuDropOnUpload(g, false);
  const mesh = new THREE.Mesh(g, mat);
  mesh.customDepthMaterial = streetDepthMat;
  mesh.castShadow = bm.cast;
  mesh.receiveShadow = true;
  mesh.visible = bm.minZ === 0;
  mesh.layers.set(bm.layer);
  mesh.matrixAutoUpdate = false;
  mesh.updateMatrix();
  mesh.userData = { minZ: bm.minZ, c: [cx, cz], cell: CELL_S, unit: bm.name, cast: bm.cast, castZ: bm.castZ };
  return mesh;
}

export function createStreetStreamer({ ctx, scene, streetStreamRoot, lazyCells, unitList, mat, streetDepthMat, SHRUB_CFG, CELL_S, maxResidentBytes }) {
  const _dropInstCpu = function dropStreetInstCpu() { this.array = null; };
  const C = new THREE.Color(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3(), Mx = new THREE.Matrix4();
  const _frust = new THREE.Frustum(), _vpM4 = new THREE.Matrix4(), _sph = new THREE.Sphere();
  const cellRad = CELL_S * 0.72 + 18;
  let mountedLazy = 0, visibleLazy = 0, builtLazy = 0, evictedLazy = 0, residentBytes = 0, streamVisible = true;
  const _wantCands = [], _evictCands = [], clearedShrubZones = [];
  const isShrubCleared = (x, z) => {
    for (let zi = 0; zi < clearedShrubZones.length; zi++) {
      const zc = clearedShrubZones[zi];
      const dx = x - zc.x, dz = z - zc.z;
      if (dx * dx + dz * dz <= zc.r2) return true;
    }
    return false;
  };
  const mountLazyCell = (entry, curFrame, castNow) => {
    if (entry.mesh) return false;
    let mesh = null;
    if (entry.kind === 'static') {
      mesh = _buildStaticBandMesh(unitList, mat, streetDepthMat, CELL_S, C, entry.uIdxArr, entry.qBuf, entry.cnt, entry.nV, entry.nI, entry.bm, entry.cx, entry.cz);
      ctx.disaster?.props?.bind(entry, mesh.geometry);
      mesh.userData.noCold = true;
      mesh.castShadow = castNow;
    } else {
      const cfg = entry.cfg, cnt = entry.cnt, qBuf = entry.qBuf;
      const matBuf = new Float32Array(cnt * 16);
      const colBuf = new Float32Array(cnt * 3);
      for (let i = 0; i < cnt; i++) {
        const o = i * 10;
        if (clearedShrubZones.length && isShrubCleared(qBuf[o], qBuf[o + 2])) {
          Mx.makeScale(0, 0, 0);
        } else {
          Q.setFromAxisAngle(Y, qBuf[o + 3]);
          Mx.compose(P.set(qBuf[o], qBuf[o + 1], qBuf[o + 2]), Q, S.set(qBuf[o + 4], qBuf[o + 5], qBuf[o + 6]));
        }
        matBuf.set(Mx.elements, i * 16);
        const gMax = Math.max(0.18, qBuf[o + 8]);
        C.setRGB(
          THREE.MathUtils.clamp(0.76 + (qBuf[o + 7] / gMax) * 0.42, 0.72, 1.16),
          THREE.MathUtils.clamp(0.88 + (qBuf[o + 8] - 0.25) * 0.85, 0.84, 1.18),
          THREE.MathUtils.clamp(0.72 + (qBuf[o + 9] / gMax) * 0.45, 0.68, 1.08),
        );
        colBuf[i * 3] = C.r; colBuf[i * 3 + 1] = C.g; colBuf[i * 3 + 2] = C.b;
      }
      mesh = new THREE.InstancedMesh(wrapSharedGeometry(cfg.geo), cfg.mat, cnt);
      mesh.instanceMatrix = new THREE.InstancedBufferAttribute(matBuf, 16);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(colBuf, 3);
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
      mesh.customDepthMaterial = cfg.dmat;
      mesh.castShadow = castNow;
      mesh.receiveShadow = true;
      mesh.layers.set(cfg.layer);
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      mesh.computeBoundingSphere();
      mesh.instanceMatrix.onUpload(_dropInstCpu);
      mesh.instanceColor.onUpload(_dropInstCpu);
      mesh.userData = { minZ: cfg.minZ, c: [entry.cx, entry.cz], cell: CELL_S, unit: cfg.key, cast: cfg.cast, castZ: cfg.castZ, isShrub: true, noCold: true, estBytes: entry.estBytes };
    }
    mesh.visible = true;
    mesh.updateMatrixWorld(true);
    streetStreamRoot.add(mesh);
    ctx.shadowRegistry?.publishCell?.(streetStreamRoot, mesh, true);
    entry.mesh = mesh;
    entry.lastFrame = curFrame;
    mountedLazy++;
    builtLazy++;
    residentBytes += entry.estBytes;
    return true;
  };
  const unmountLazyCell = (entry) => {
    const m = entry.mesh;
    if (!m) return;
    streetStreamRoot.remove(m);
    ctx.shadowRegistry?.publishCell?.(streetStreamRoot, m, false);
    if (typeof m.dispose === 'function') m.dispose(); // frees InstancedMesh GPU instanceMatrix/instanceColor buffers!
    m.geometry?.dispose?.();
    entry.mesh = null;
    mountedLazy--;
    evictedLazy++;
    residentBytes = Math.max(0, residentBytes - entry.estBytes);
  };
  const lateShrubs = createLateShrubIntake({
    cells: lazyCells, cfgs: SHRUB_CFG, cellSize: CELL_S,
    allow: (row,cfg,pcpRoof) => {
      const [x,,z,,sx,,sz] = row;
      if (!cfg.geo) return false;
      if (!cfg.geo.boundingBox) cfg.geo.computeBoundingBox();
      const bb=cfg.geo.boundingBox;
      if (!bb || bb.isEmpty()) return false;
      const rx=Math.max(Math.abs(bb.min.x),Math.abs(bb.max.x))*sx;
      const rz=Math.max(Math.abs(bb.min.z),Math.abs(bb.max.z))*sz;
      // Circumscribed horizontal footprint is independent of shrub yaw.
      const roadPad=Math.max(0.18, Math.hypot(rx,rz));
      if(row[1]<1.2 && (ctx.thamrinFrontage?.onPath?.(x,z,roadPad) ||
          ctx.thamrinFrontage?.reserved(x,z,roadPad)))return false;
      const roads=getRoadCorridorIntel(ctx);
      return !!roads && !roads.isOnGroundCarriageway(x,z,roadPad)
        && (pcpRoof || !ctx.inBld?.(x,z,Math.max(0.18, rx, rz)))
        && !ctx.isInOpenWater?.(x,z,roadPad);
    },
  });
  return {
    root: streetStreamRoot,
    visitFurniture(x, z, radius, visit) {
      const reach = radius + CELL_S * .5;
      for (const entry of lazyCells) {
        if (entry.kind !== 'static' || Math.abs(x - entry.cx) > reach || Math.abs(z - entry.cz) > reach) continue;
        let offset = 0;
        for (let i = 0; i < entry.cnt; i++) {
          const unit = unitList[entry.uIdxArr[i]], q = entry.qBuf;
          const d2 = (q[i * 10] - x) ** 2 + (q[i * 10 + 2] - z) ** 2;
          if (d2 < radius * radius) visit(entry, unit, i, offset, Math.sqrt(d2));
          offset += unit.vCnt;
        }
      }
    },
    releaseFurniture: unmountLazyCell,
    clearShrubsIn(x, z, r) {
      if (!(r > 0)) return;
      clearedShrubZones.push({ x, z, r2: r * r });
      const reach = r + CELL_S * .5;
      for (const entry of lazyCells) {
        if (entry.kind === 'shrub' && entry.mesh && Math.abs(x - entry.cx) <= reach && Math.abs(z - entry.cz) <= reach) {
          unmountLazyCell(entry);
        }
      }
    },
    clearShrubZones() {
      if (!clearedShrubZones.length) return;
      clearedShrubZones.length = 0;
      for (const entry of lazyCells) {
        if (entry.kind === 'shrub' && entry.mesh) unmountLazyCell(entry);
      }
    },
    reserveMotion(entry, enabled, bytes = 16) {
      const delta = entry.nV * bytes * (enabled ? 1 : -1);
      entry.estBytes += delta;
      if (entry.mesh) residentBytes += delta;
    },
    enqueueShrubs: lateShrubs.enqueue,
    setVisible(vis) {
      streamVisible = !!vis;
      streetStreamRoot.visible = streamVisible;
    },
    update(camX, camZ, ppmNow, curFrame, cam) {
      if (!streamVisible || !lazyCells.length) return 0;
      const tierMul = ctx.GPU?.tier ? 1 : 1.25;
      /* Early-out at overview zooms where zero street cells can be visible (avoids scanning thousands of cells across 51.48 km^2 every frame!) */
      if (ppmNow < 0.72 * tierMul) {
        if (visibleLazy > 0) {
          for (let i = 0; i < lazyCells.length; i++) {
            const m = lazyCells[i].mesh;
            if (m && m.visible) {
              m.visible = false;
              if (m.castShadow) { m.castShadow = false; if (ctx.state) ctx.state._staticVisDirty = true; }
            }
          }
          visibleLazy = 0;
        }
        return 0;
      }
      const vh = ctx.viewH ? Math.max(1, ctx.viewH(ctx.CAM?.cur?.zoom || 1.5)) : ((ctx.CFG?.frustumH || 900) / Math.max(0.18, ctx.CAM?.cur?.zoom || 1.5));
      const maxDist = vh * 1.15 + cellRad;
      const hasFrust = !!(cam && cam.projectionMatrix && cam.matrixWorldInverse);
      if (hasFrust) {
        _vpM4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
        _frust.setFromProjectionMatrix(_vpM4, cam.coordinateSystem, cam.reversedDepth);
      }
      _wantCands.length = 0;
      let visCnt = 0;
      for (let i = 0; i < lazyCells.length; i++) {
        const entry = lazyCells[i];
        const minPpm = entry.minZ * tierMul;
        const inZoom = entry.mesh?.visible ? (ppmNow >= minPpm * 0.88) : (ppmNow >= minPpm);
        let inView = false;
        if (inZoom && Math.abs(entry.cx - camX) <= maxDist && Math.abs(entry.cz - camZ) <= maxDist) {
          if (hasFrust) {
            _sph.center.set(entry.cx, 6, entry.cz);
            _sph.radius = cellRad;
            inView = _frust.intersectsSphere(_sph);
          } else {
            inView = true;
          }
        }
        if (entry.mesh) {
          entry.mesh.visible = inView;
          if (entry.cast) {
            const cast = inView && ppmNow >= entry.castZ * tierMul;
            if (ctx.state && entry.mesh.castShadow !== cast) ctx.state._staticVisDirty = true;
            entry.mesh.castShadow = cast;
          }
          if (inView) { entry.lastFrame = curFrame; visCnt++; }
        } else if (inView) {
          entry._d2 = (entry.cx - camX) ** 2 + (entry.cz - camZ) ** 2;
          _wantCands.push(entry);
        }
      }
      visibleLazy = visCnt;

      // Avoid a bare streetscape throughout a continuous pan. Start at most
      // one batch while moving and only from the remaining shared budget.
      const _ptrsBusy = !!(ctx.ptrs && ctx.ptrs.size > 0);
      const _camSpd = ctx.CAM ? Math.hypot(ctx.CAM.vel.x, ctx.CAM.vel.z) : 0;
      const _budgetLeft = ctx.state?._frameStreamBudgetMs ?? 2.4;
      let built = 0;
      const moving = (_ptrsBusy && _camSpd > 18) || _camSpd > 45;
      if (_wantCands.length && _budgetLeft > 0.35) {
        if (_wantCands.length > 1) _wantCands.sort((a, b) => a._d2 - b._d2);
        const t0 = performance.now();
        const capMs = Math.min(2.2, _budgetLeft);
        for (let i = 0; i < _wantCands.length && built < (moving ? 1 : 3); i++) {
          const cand = _wantCands[i];
          if (residentBytes + cand.estBytes > maxResidentBytes) continue;
          const castNow = Boolean(cand.cast && ppmNow >= cand.castZ * tierMul);
          if (mountLazyCell(cand, curFrame, castNow)) { built++; visibleLazy++; }
          if (performance.now() - t0 >= capMs) break;
        }
        if (ctx.state && typeof ctx.state._frameStreamBudgetMs === 'number') {
          ctx.state._frameStreamBudgetMs = Math.max(0, ctx.state._frameStreamBudgetMs - (performance.now() - t0));
        }
      }

      // Amortized LRU eviction (<= 2 cells/frame) prevents 6 MB single-frame disposal spikes while keeping VRAM bounded!
      if (residentBytes > maxResidentBytes * 0.85 && (curFrame & 3) === 0) {
        _evictCands.length = 0;
        for (let i = 0; i < lazyCells.length; i++) {
          const e = lazyCells[i];
          if (e.mesh && !e.mesh.visible) _evictCands.push(e);
        }
        _evictCands.sort((a, b) => a.lastFrame - b.lastFrame);
        const targetBytes = maxResidentBytes * 0.72;
        for (let i = 0; i < _evictCands.length && i < 2 && residentBytes > targetBytes; i++) {
          unmountLazyCell(_evictCands[i]);
        }
        _evictCands.length = 0;
      }
      return built;
    },
    getStats() {
      return {
        total: lazyCells.length,
        mounted: mountedLazy,
        visible: visibleLazy,
        built: builtLazy,
        evicted: evictedLazy,
        residentMB: +(residentBytes / 1048576).toFixed(2),
        budgetMB: +(maxResidentBytes / 1048576).toFixed(1),
        cellSize: CELL_S,
        ...lateShrubs.stats(),
      };
    },
    dispose() {
      for (let i = 0; i < lazyCells.length; i++) if (lazyCells[i].mesh) unmountLazyCell(lazyCells[i]);
      lazyCells.length = 0;
      lateShrubs.dispose();
      for (let i = 0; i < SHRUB_CFG.length; i++) SHRUB_CFG[i].geo?.dispose?.();
      scene.remove(streetStreamRoot);
    },
  };
}

export async function initStreetFurniture(ctx) {
  const {
    ARCH, ATLAS_N, BUS_E, Buckets, CELL, DRIVE, DX, GPU, HALTE_OSM, ISTANA_BOUND, JPO_CLEAR, LENGGANG, MA_BOUND, MODB, MODS, OCC, PIERS, PL, Qd, R, RAILPL, REC, ROADCLS, ROADS, SD, SIDEWALK, SIGNALS, SIGP, SW, SX0, SZ0, T3, TOMANG_UP_BUSWAY_ID, TOMANG_UP_GORE_ID, TREES, areaR, centroid, chunkInstanced, chunkKey, colorize, fillAttr, groundMat, hj, inRing, leafAtlas, loaderSet, nearParallelFly3D, orient, patch, pts2, rep, rr, scene, setMeta, sigState, tick0
  } = ctx;
  const roadIntel = getRoadCorridorIntel(ctx);
  const tactileRefuge = westwayRefuge(roadIntel);
  const _sfP = {}; let _sfT0 = performance.now();
  const _sfMark = (k) => { const n = performance.now(); _sfP[k] = Math.round(n - _sfT0); _sfT0 = n; };
  let _yt0 = performance.now(), _yCnt = 0;
  const maybeYield = async () => {
    const cam = ctx.CAM;
    const activeInput = !!(ctx.ptrs && ctx.ptrs.size > 0) || !!(cam && (Math.hypot(cam.vel.x, cam.vel.z) > 12 || Math.abs(cam.vel.lz) > 0.08));
    const budget = activeInput ? 12 : 28;
    if (performance.now() - _yt0 > budget) {
      if (ctx.loaderPipeline) {
        await ctx.loaderPipeline.yieldTask({ interactive: activeInput });
      } else if (activeInput || ((++_yCnt & 3) === 0)) {
        await tick0();
      } else {
        await new Promise(r => setTimeout(r, 0));
      }
      _yt0 = performance.now();
    }
  };
const _sk = (gx, gz) => ((gx + 32768) * 65536) + (gz + 32768);
const RSC = 24;
const _rGX0 = Math.floor((SX0 - 120) / RSC), _rGZ0 = Math.floor((SZ0 - 120) / RSC);
const _rNX = Math.ceil((SW + 240) / RSC) + 2, _rNZ = Math.ceil((SD + 240) / RSC) + 2;
let RSH_ARR = new Array(_rNX * _rNZ);
const rshGet = (cx, cz) => {
  if (!RSH_ARR) return undefined;
  const ix = cx - _rGX0, iz = cz - _rGZ0;
  if (ix < 0 || ix >= _rNX || iz < 0 || iz >= _rNZ) return undefined;
  return RSH_ARR[iz * _rNX + ix];
};
const RSH = {
  get(k) {
    if (typeof k === 'string') { const p = k.indexOf(','); return rshGet(+k.slice(0, p), +k.slice(p + 1)); }
    return undefined;
  },
};
const KERBC = new Set([...DRIVE, 'service', 'living_street']);
for (let ri = 0; ri < ROADS.length; ri++) {
  if ((ri & 511) === 0) await maybeYield();
  const rd = ROADS[ri];
  if (!KERBC.has(rd.r.c) || rd.r.tn || (rd.y0 < 0.16 && rd.r.c === 'service')) continue;
  const p = rd.pl.p, hw = rd.r.w * 0.5, my = rd.y0 + (rd.r.y || 0);
  for (let i = 0; i < p.length - 1; i++) {
    const ax = p[i][0], az = p[i][1], bx = p[i + 1][0], bz = p[i + 1][1], dx = bx - ax, dz = bz - az, invL2 = 1 / (dx * dx + dz * dz || 1);
    const minX = (ax < bx ? ax : bx) - hw, maxX = (ax > bx ? ax : bx) + hw, minZ = (az < bz ? az : bz) - hw, maxZ = (az > bz ? az : bz) + hw;
    const seg = [ax, az, bx, bz, hw, ri, my, minX, maxX, minZ, maxZ, dx, dz, invL2];
    const x0 = Math.max(_rGX0, Math.floor((minX - hw) / RSC)), x1 = Math.min(_rGX0 + _rNX - 1, Math.floor((maxX + hw) / RSC));
    const z0 = Math.max(_rGZ0, Math.floor((minZ - hw) / RSC)), z1 = Math.min(_rGZ0 + _rNZ - 1, Math.floor((maxZ + hw) / RSC));
    for (let cz = z0; cz <= z1; cz++) {
      const row = (cz - _rGZ0) * _rNX;
      for (let cx = x0; cx <= x1; cx++) {
        const slot = row + (cx - _rGX0);
        let arr = RSH_ARR[slot];
        if (!arr) { arr = []; RSH_ARR[slot] = arr; }
        arr.push(seg);
      }
    }
  }
}
/* [FIX roadNear]: Flat typed-index 2D grid (zero string allocs, zero Map hashing) + AABB early-reject + d2;
   falls back cleanly to live roadIntel post-hydration so runtime obstacle checks never go blind! */
function roadNear(x, z, skip, pad = 0.8, maxY = 1.6) {
  if (!RSH_ARR) {
    if (!roadIntel || maxY < 0.2) return null;
    return roadIntel.isOnGroundCarriageway(x, z, pad) ? true : null;
  }
  const cx0 = Math.floor(x / RSC) - _rGX0, cz0 = Math.floor(z / RSC) - _rGZ0, rng = pad > 2.2 ? 1 : 0;
  const zMin = cz0 - rng < 0 ? 0 : cz0 - rng, zMax = cz0 + rng >= _rNZ ? _rNZ - 1 : cz0 + rng;
  const xMin = cx0 - rng < 0 ? 0 : cx0 - rng, xMax = cx0 + rng >= _rNX ? _rNX - 1 : cx0 + rng;
  for (let iz = zMin; iz <= zMax; iz++) {
    const row = iz * _rNX;
    for (let ix = xMin; ix <= xMax; ix++) {
      const arr = RSH_ARR[row + ix]; if (!arr) continue;
      for (let i = 0; i < arr.length; i++) {
        const s = arr[i]; if (s[5] === skip || s[6] > maxY) continue;
        if (x < s[7] - pad || x > s[8] + pad || z < s[9] - pad || z > s[10] + pad) continue;
        const sx = s[11], sz = s[12];
        let u = ((x - s[0]) * sx + (z - s[1]) * sz) * s[13];
        if (u < 0) u = 0; else if (u > 1) u = 1;
        const ex = s[0] + sx * u - x, ez = s[1] + sz * u - z, lim = s[4] + pad;
        if (lim > 0 && ex * ex + ez * ez < lim * lim) return s;
      }
    }
  }
  return null;
}
/* Flat 2D array spatial index for ground railway corridors (RAILPL, y <= 1.2) — ZERO street clutter, tents, carts, signs, or poles on KRL tracks! */
let RAIL_ARR = new Array(_rNX * _rNZ);
for (let rli = 0; rli < RAILPL.length; rli++) {
  const rl = RAILPL[rli];
  if ((rl.y || 0) > 1.2 || (rl.y || 0) < -0.5 || rl.isTunnel || !rl.pl?.p) continue;
  const p = rl.pl.p;
  for (let i = 0; i < p.length - 1; i++) {
    const ax = p[i][0], az = p[i][1], bx = p[i + 1][0], bz = p[i + 1][1];
    const dx = bx - ax, dz = bz - az, invL2 = 1 / (dx * dx + dz * dz || 1);
    const minX = ax < bx ? ax : bx, maxX = ax > bx ? ax : bx;
    const minZ = az < bz ? az : bz, maxZ = az > bz ? az : bz;
    const seg = [ax, az, dx, dz, invL2, minX, maxX, minZ, maxZ];
    const x0 = Math.max(_rGX0, Math.floor((minX - 10) / RSC)), x1 = Math.min(_rGX0 + _rNX - 1, Math.floor((maxX + 10) / RSC));
    const z0 = Math.max(_rGZ0, Math.floor((minZ - 10) / RSC)), z1 = Math.min(_rGZ0 + _rNZ - 1, Math.floor((maxZ + 10) / RSC));
    for (let cz = z0; cz <= z1; cz++) {
      const row = (cz - _rGZ0) * _rNX;
      for (let cx = x0; cx <= x1; cx++) {
        const slot = row + (cx - _rGX0);
        let arr = RAIL_ARR[slot];
        if (!arr) { arr = []; RAIL_ARR[slot] = arr; }
        arr.push(seg);
      }
    }
  }
}
function railNear(x, z, pad = 6.5) {
  if (!RAIL_ARR) return false;
  const ix = Math.floor(x / RSC) - _rGX0, iz = Math.floor(z / RSC) - _rGZ0;
  if (ix < 0 || ix >= _rNX || iz < 0 || iz >= _rNZ) return false;
  const arr = RAIL_ARR[iz * _rNX + ix]; if (!arr) return false;
  const p2 = pad * pad;
  for (let i = 0; i < arr.length; i++) {
    const s = arr[i];
    if (x < s[5] - pad || x > s[6] + pad || z < s[7] - pad || z > s[8] + pad) continue;
    let u = ((x - s[0]) * s[2] + (z - s[1]) * s[3]) * s[4];
    if (u < 0) u = 0; else if (u > 1) u = 1;
    const ex = s[0] + s[2] * u - x, ez = s[1] + s[3] * u - z;
    if (ex * ex + ez * ez < p2) return true;
  }
  return false;
}
/* Flat 2D array spatial index for building footprints (zero string keys / Map lookups!) */
const OG_C = 20;
const _oGX0 = Math.floor((SX0 - 80) / OG_C), _oGZ0 = Math.floor((SZ0 - 80) / OG_C);
const _oNX = Math.ceil((SW + 160) / OG_C) + 2, _oNZ = Math.ceil((SD + 160) / OG_C) + 2;
let OCC_ARR = new Array(_oNX * _oNZ);
for (let oi = 0; oi < OCC.length; oi++) {
  if ((oi & 1023) === 0) await maybeYield();
  const rg = OCC[oi];
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let k = 0; k < rg.length; k++) { const x = rg[k][0], z = rg[k][1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
  const entry = [rg, x0, x1, z0, z1];
  const gx0 = Math.max(_oGX0, Math.floor((x0 - 2) / OG_C)), gx1 = Math.min(_oGX0 + _oNX - 1, Math.floor((x1 + 2) / OG_C));
  const gz0 = Math.max(_oGZ0, Math.floor((z0 - 2) / OG_C)), gz1 = Math.min(_oGZ0 + _oNZ - 1, Math.floor((z1 + 2) / OG_C));
  for (let gz = gz0; gz <= gz1; gz++) {
    const row = (gz - _oGZ0) * _oNX;
    for (let gx = gx0; gx <= gx1; gx++) {
      const slot = row + (gx - _oGX0);
      let arr = OCC_ARR[slot]; if (!arr) { arr = []; OCC_ARR[slot] = arr; }
      arr.push(entry);
    }
  }
}
/* Lightweight compact TypedArray CSR building index kept alive post-hydration (~2.8-6.5 MB, zero JS objects)
   so runtime LocalCrowdNavigator, late West/South regions & shrub intake never lose building obstacle queries! */
let _compactBld = null;
function _inFlatRing(x, z, xy, start, count) {
  let inside = false;
  for (let i = 0, j = count - 1; i < count; j = i++) {
    const xi = xy[(start + i) * 2], zi = xy[(start + i) * 2 + 1];
    const xj = xy[(start + j) * 2], zj = xy[(start + j) * 2 + 1];
    if (((zi > z) !== (zj > z)) && (x < ((xj - xi) * (z - zi)) / (zj - zi || 1e-9) + xi)) inside = !inside;
  }
  return inside;
}
function _buildCompactBldIndex(occList, keepPoly) {
  const n = occList ? occList.length : 0;
  if (!n) return null;
  const cell = 32;
  const gx0 = Math.floor((SX0 - 80) / cell), gz0 = Math.floor((SZ0 - 80) / cell);
  const nx = Math.ceil((SW + 160) / cell) + 2, nz = Math.ceil((SD + 160) / cell) + 2;
  const nCells = nx * nz;
  const aabb = new Float32Array(n * 4);
  const counts = new Uint32Array(nCells);
  let totalVerts = 0;
  for (let i = 0; i < n; i++) {
    const rg = occList[i];
    if (!rg || rg.length < 3) continue;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let k = 0; k < rg.length; k++) {
      const x = rg[k][0], z = rg[k][1];
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
    const o = i * 4;
    aabb[o] = x0; aabb[o + 1] = x1; aabb[o + 2] = z0; aabb[o + 3] = z1;
    if (keepPoly) totalVerts += rg.length;
    const cx0 = Math.max(0, Math.floor((x0 - 2) / cell) - gx0);
    const cx1 = Math.min(nx - 1, Math.floor((x1 + 2) / cell) - gx0);
    const cz0 = Math.max(0, Math.floor((z0 - 2) / cell) - gz0);
    const cz1 = Math.min(nz - 1, Math.floor((z1 + 2) / cell) - gz0);
    for (let cz = cz0; cz <= cz1; cz++) {
      const row = cz * nx;
      for (let cx = cx0; cx <= cx1; cx++) counts[row + cx]++;
    }
  }
  const cellOff = new Uint32Array(nCells + 1);
  for (let i = 0; i < nCells; i++) cellOff[i + 1] = cellOff[i] + counts[i];
  const cellIds = new Uint32Array(cellOff[nCells]);
  counts.fill(0);
  const ringOff = keepPoly ? new Uint32Array(n + 1) : null;
  const ringXY = keepPoly ? new Float32Array(totalVerts * 2) : null;
  let vCur = 0;
  for (let i = 0; i < n; i++) {
    const rg = occList[i];
    if (keepPoly) ringOff[i] = vCur;
    if (!rg || rg.length < 3) continue;
    if (keepPoly) {
      for (let k = 0; k < rg.length; k++) {
        ringXY[vCur * 2] = rg[k][0];
        ringXY[vCur * 2 + 1] = rg[k][1];
        vCur++;
      }
    }
    const o = i * 4;
    const cx0 = Math.max(0, Math.floor((aabb[o] - 2) / cell) - gx0);
    const cx1 = Math.min(nx - 1, Math.floor((aabb[o + 1] + 2) / cell) - gx0);
    const cz0 = Math.max(0, Math.floor((aabb[o + 2] - 2) / cell) - gz0);
    const cz1 = Math.min(nz - 1, Math.floor((aabb[o + 3] + 2) / cell) - gz0);
    for (let cz = cz0; cz <= cz1; cz++) {
      const row = cz * nx;
      for (let cx = cx0; cx <= cx1; cx++) {
        const sl = row + cx;
        cellIds[cellOff[sl] + counts[sl]++] = i;
      }
    }
  }
  if (keepPoly) ringOff[n] = vCur;
  return { n, cell, gx0, gz0, nx, nz, aabb, cellOff, cellIds, ringOff, ringXY };
}
const inBld = (x, z, pad = 0.8) => {
  if (OCC_ARR) {
    const ix = Math.floor(x / OG_C) - _oGX0, iz = Math.floor(z / OG_C) - _oGZ0;
    if (ix < 0 || ix >= _oNX || iz < 0 || iz >= _oNZ) return false;
    const arr = OCC_ARR[iz * _oNX + ix]; if (!arr) return false;
    for (let i = 0; i < arr.length; i++) {
      const b = arr[i];
      if (x < b[1] - pad || x > b[2] + pad || z < b[3] - pad || z > b[4] + pad) continue;
      const rg = b[0];
      if (inRing(x, z, rg) || inRing(x + pad, z, rg) || inRing(x - pad, z, rg) || inRing(x, z + pad, rg) || inRing(x, z - pad, rg)) return true;
    }
    return false;
  }
  const cb = _compactBld;
  if (!cb) return false;
  const ix = Math.floor(x / cb.cell) - cb.gx0, iz = Math.floor(z / cb.cell) - cb.gz0;
  if (ix < 0 || ix >= cb.nx || iz < 0 || iz >= cb.nz) return false;
  const sl = iz * cb.nx + ix;
  const s0 = cb.cellOff[sl], s1 = cb.cellOff[sl + 1];
  const aabb = cb.aabb, rOff = cb.ringOff, rXY = cb.ringXY;
  for (let k = s0; k < s1; k++) {
    const bi = cb.cellIds[k];
    const o = bi * 4;
    if (x < aabb[o] - pad || x > aabb[o + 1] + pad || z < aabb[o + 2] - pad || z > aabb[o + 3] + pad) continue;
    if (!rOff) return true;
    const rs = rOff[bi], cnt = rOff[bi + 1] - rs;
    if (cnt < 3) continue;
    if (
      _inFlatRing(x, z, rXY, rs, cnt) ||
      _inFlatRing(x + pad, z, rXY, rs, cnt) ||
      _inFlatRing(x - pad, z, rXY, rs, cnt) ||
      _inFlatRing(x, z + pad, rXY, rs, cnt) ||
      _inFlatRing(x, z - pad, rXY, rs, cnt)
    ) return true;
  }
  return false;
};
const obstacleIndex = {
  inBld,
  roadNear,
  isCompact: () => !!_compactBld,
  queryBuildings(x, z, radius, outAabbs, maxOut = 128) {
    let wrote = 0;
    const r = Math.max(1, radius);
    if (_compactBld) {
      const cb = _compactBld;
      const cx0 = Math.max(0, Math.floor((x - r) / cb.cell) - cb.gx0);
      const cx1 = Math.min(cb.nx - 1, Math.floor((x + r) / cb.cell) - cb.gx0);
      const cz0 = Math.max(0, Math.floor((z - r) / cb.cell) - cb.gz0);
      const cz1 = Math.min(cb.nz - 1, Math.floor((z + r) / cb.cell) - cb.gz0);
      const aabb = cb.aabb;
      const xMin = x - r, xMax = x + r, zMin = z - r, zMax = z + r;
      for (let cz = cz0; cz <= cz1 && wrote < maxOut; cz++) {
        const row = cz * cb.nx;
        for (let cx = cx0; cx <= cx1 && wrote < maxOut; cx++) {
          const sl = row + cx;
          const s0 = cb.cellOff[sl], s1 = cb.cellOff[sl + 1];
          for (let k = s0; k < s1 && wrote < maxOut; k++) {
            const o = cb.cellIds[k] * 4;
            if (aabb[o + 1] < xMin || aabb[o] > xMax || aabb[o + 3] < zMin || aabb[o + 2] > zMax) continue;
            const d = wrote * 4;
            outAabbs[d] = aabb[o]; outAabbs[d + 1] = aabb[o + 1];
            outAabbs[d + 2] = aabb[o + 2]; outAabbs[d + 3] = aabb[o + 3];
            wrote++;
          }
        }
      }
      return wrote;
    }
    if (OCC_ARR) {
      const cx0 = Math.max(0, Math.floor((x - r) / OG_C) - _oGX0);
      const cx1 = Math.min(_oNX - 1, Math.floor((x + r) / OG_C) - _oGX0);
      const cz0 = Math.max(0, Math.floor((z - r) / OG_C) - _oGZ0);
      const cz1 = Math.min(_oNZ - 1, Math.floor((z + r) / OG_C) - _oGZ0);
      const xMin = x - r, xMax = x + r, zMin = z - r, zMax = z + r;
      for (let cz = cz0; cz <= cz1 && wrote < maxOut; cz++) {
        const row = cz * _oNX;
        for (let cx = cx0; cx <= cx1 && wrote < maxOut; cx++) {
          const arr = OCC_ARR[row + cx];
          if (!arr) continue;
          for (let k = 0; k < arr.length && wrote < maxOut; k++) {
            const b = arr[k];
            if (b[2] < xMin || b[1] > xMax || b[4] < zMin || b[3] > zMax) continue;
            const d = wrote * 4;
            outAabbs[d] = b[1]; outAabbs[d + 1] = b[2];
            outAabbs[d + 2] = b[3]; outAabbs[d + 3] = b[4];
            wrote++;
          }
        }
      }
    }
    return wrote;
  },
};
ctx.obstacleIndex = obstacleIndex;
/* Preserve lightweight TypedArray building CSR index + live roadIntel post-hydration before dropping heavy boot JS grids! */
(ctx._bootCleanupsEarly || ctx._bootCleanups)?.push(() => {
  if (!_compactBld && OCC && OCC.length) {
    _compactBld = _buildCompactBldIndex(OCC, !ctx.CFG?.mobileLite);
  }
  RSH_ARR = null;
  RAIL_ARR = null;
  OCC_ARR = null;
});
/* Unified Authoritative Indonesian 3D APILL System (Permenhub PM 49/2014):
   Tiang Siku cantilever + Tiang Lurus + Pedestrian 2-aspect Pelican heads + ATCS cabinets,
   100% synced 1:1 with UnifiedJunctionController (zero decorative fake lights, zero asphalt/crosswalk overlap!). */
const _sigXwSegs = [];
for (const a of (DX.xw?.d || [])) {
  const p = pts2(a);
  for (let i = 0; i < p.length - 1; i++) _sigXwSegs.push([p[i][0], p[i][1], p[i + 1][0], p[i + 1][1]]);
}
const _nearSigXw = (x, z, pad = 2.8) => {
  for (let i = 0; i < _sigXwSegs.length; i++) {
    const s = _sigXwSegs[i];
    if (Math.abs(s[0] - x) > 45 && Math.abs(s[2] - x) > 45) continue;
    if (Math.abs(s[1] - z) > 45 && Math.abs(s[3] - z) > 45) continue;
    const dx = s[2] - s[0], dz = s[3] - s[1], l2 = dx * dx + dz * dz || 1;
    const u = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / l2));
    if (Math.hypot(s[0] + dx * u - x, s[1] + dz * u - z) < pad) return true;
  }
  return false;
};
const apillSystem = buildUnifiedApillSystem({
  ctx,
  scene,
  patch,
  rep,
  junctionController: ctx.junctionController,
  roadNear,
  nearSigXw: _nearSigXw,
  groundAt: 0.26,
});
const updateSignals = apillSystem.updateSignals;
ctx.updateSignals = updateSignals;
if (typeof window !== 'undefined') window.__apillAudit = () => apillSystem.getAudit();

/* ---------- kerb + EKSPOR TROTOAR BERSIH ASPAL & GEDUNG (WORLD_ANCHORS.sidewalks) ---------- */
loaderSet('Kerb & halte…', 0.74); await tick0();
const gunawarmanWays = [], senopatiShops = [];
{ const kerbChunks = new Map(), ST = 4.2;
  const swOut = ctx.WORLD_ANCHORS ? ctx.WORLD_ANCHORS.sidewalks : null;
  const SW_ROADS = new Set(['primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street', 'service', 'primary_link', 'secondary_link', 'tertiary_link']);
  let _kt0 = performance.now();
  for (let ri = 0; ri < ROADS.length; ri++) {
    if ((ri & 127) === 0) await maybeYield();
    const rd = ROADS[ri], r = rd.r, cls = (ROADCLS[r.c] || [0, 0])[1];
    const frontage = ctx.sudirmanFrontage;
    if (gunawarmanSection(r)) gunawarmanWays.push(rd);
    else if (senopatiSection(r)) senopatiShops.push(rd);
    const wantKerb = !r._garageApron && !ctx.CFG?.mobileLite && !sugbkNoThroughTraffic(r.id) && !paninLane(r.id) && DRIVE.has(r.c) && !r.y && !r.underpass && cls >= 2;
    const minSwLen = r.c === 'service' ? 8 : 10;
    const wantSw = swOut && (SW_ROADS.has(r.c) || r._precinctSw) && !r.y && !r.underpass && !/^motorway/.test(r.c || '') && rd.pl.L >= minSwLen;
    if (!wantKerb && !wantSw) continue;
    for (const sd of [1, -1]) {
      if (sd === -1 && (melatiAvenue(r) || r._biOuterWalk)) continue;
      if (sd === -1 && !wantKerb && r.c === 'service' && (r.w || 4) <= 4.6) continue;
      const pts = [], swPts = [];
      for (let s = 0; s <= rd.pl.L + 0.01; s += Math.min(ST, rd.pl.L)) {
        const [x, z, tx, tz] = rd.pl.at(s), nx = tz * sd, nz = -tx * sd;
        if (wantKerb) {
          /* Dorong kerb 4 cm bersih di LUAR tepi aspal (o = r.w/2 + 0.16, hw = 0.11 -> sisi dalam r.w/2 + 0.05) -> NOL z-flickering tepi jalan! */
          const o = r.w / 2 + 0.16, px = x + nx * o, pz = z + nz * o;
          const inHarmOpen = px > -785 && px < -668 && pz > -1822 && pz < -1718;
          const track = sd===1 && frontage?.owned.has(r.id) && frontage.reserved(px,pz,.36);
          pts.push((track || inHarmOpen || roadNear(px, pz, ri, 0.8)) ? null : [px, pz, nx, nz, s]);
        }
        if (wantSw) {
          /* Jalur pejalan kaki di tengah trotoar (r.w/2 + 1.05 m), DIJAMIN bebas badan jalan lain, busway, simpang, & gedung! */
          const isTightWalk = r.c === 'living_street' || r.c === 'service';
          const outsideBike = sd===1 && ctx.thamrinFrontage?.flanks?.has(r.id);
          const oSw = isTightWalk ? Math.max(0.55, r.w * 0.5 + 0.25) : (r.w * 0.5 + (outsideBike ? 3.8 : 1.05));
          const wx = x + nx * oSw, wz = z + nz * oSw;
          const padSw = isTightWalk ? 0.35 : 0.45;
          const bad = roadNear(wx, wz, isTightWalk ? ri : -1, padSw) || inBld(wx, wz, padSw);
          swPts.push(bad ? null : [wx, wz]);
        }
      }
      if (wantKerb) {
        let run = []; const flush = () => { if (run.length >= 2) {
            /* Decimate collinear straight kerb segments + direct typed chunk emit (0 temp BufferGeometries!) */
            const L0 = run[0][4], L1 = run[run.length - 1][4];
            const simp = [run[0]];
            let prev = run[0];
            let prevPaint = (prev[4] - L0 < 8 || L1 - prev[4] < 8) ? 1 : 0;
            for (let k = 1; k < run.length - 1; k++) {
              const cur = run[k], nxt = run[k + 1];
              const curPaint = (cur[4] - L0 < 8 || L1 - cur[4] < 8) ? 1 : 0;
              const nxtPaint = (nxt[4] - L0 < 8 || L1 - nxt[4] < 8) ? 1 : 0;
              const dotN = prev[2] * cur[2] + prev[3] * cur[3];
              const span = cur[4] - prev[4];
              if (curPaint !== prevPaint || curPaint !== nxtPaint || dotN < 0.9985 || span >= 28) {
                simp.push(cur);
                prev = cur;
                prevPaint = curPaint;
              }
            }
            simp.push(run[run.length - 1]);
            const ck = _sk(Math.floor((simp[0][0] - SX0) / 420), Math.floor((simp[0][1] - SZ0) / 420));
            let cd = kerbChunks.get(ck);
            if (!cd) { cd = { P: [], N: [], UV: [], RD: [], I: [], vCnt: 0 }; kerbChunks.set(ck, cd); }
            const { P, N, UV, RD, I } = cd;
            const vBase = cd.vCnt, yb = 0.08, yt = rd.y0 + 0.13;
            for (let k = 0; k < simp.length; k++) {
              const q = simp[k], x = q[0], z = q[1], nx = q[2], nz = q[3], s = q[4];
              const ix = x - nx * 0.11, iz = z - nz * 0.11, ox = x + nx * 0.11, oz = z + nz * 0.11;
              const paint = (s - L0 < 8 || L1 - s < 8) ? 1 : 0;
              const nxi = Math.max(-127, Math.min(127, Math.round(nx * 127)));
              const nzi = Math.max(-127, Math.min(127, Math.round(nz * 127)));
              P.push(
                ix, yb, iz, ix, yt, iz,
                ix, yt, iz, ox, yt, oz,
                ox, yt, oz, ox, yb, oz
              );
              N.push(
                -nxi, 0, -nzi, -nxi, 0, -nzi,
                0, 127, 0, 0, 127, 0,
                nxi, 0, nzi, nxi, 0, nzi
              );
              for (let m = 0; m < 6; m++) { UV.push(s, 0); RD.push(0.22, 1, paint); }
              if (k) {
                const b = vBase + (k - 1) * 6, c = vBase + k * 6;
                I.push(b, c, b + 1, b + 1, c, c + 1, b + 2, c + 2, b + 3, b + 3, c + 2, c + 3, b + 4, c + 4, b + 5, b + 5, c + 4, c + 5);
              }
            }
            cd.vCnt += simp.length * 6;
          } run = []; };
        const kerbPts = r.id === GAMBIR_FRONTAGE && sd === -1 ? cutGambirKerb(pts, rd, sd) :
          openLoopKerb(openLoopKerb(pts, ctx.scbdLoop?.cuts.get(r.id) ?? ctx.scbdLoop?.accessCuts?.get(r.id)), ctx.scbdLoop?.extraCuts?.get(r.id));
        // Reuse interval clipping: the mall sides are -normal, opposite to Cideng.
        const mall = openCidengKerb(kerbPts, ctx.pacificRoadEdges?.cuts.get(r.id), -sd);
        const opened = openCidengKerb(mall, frontage?.cuts.get(r.id), sd);
        const tt = openCidengKerb(opened, ctx.thamrinFrontage?.cuts.get(r.id)?.get(sd), sd);
        const clear = openCidengKerb(tt, senopatiCuts(rd,sd) ?? gunawarmanCuts(rd,sd), sd);
        const court = r.id === ctx.maFrontage?.id ? openCidengKerb(clear, ctx.maFrontage.cuts, sd) : clear;
        const south = openCidengKerb(court, gbkSouthKerbCuts(rd), sd);
        const melati = openCidengKerb(south, melatiKerbCuts(rd,sd), sd);
        const publicRamp = r.id===GAMBIR_PJ_ID && ctx.gambirPejambon;
        const gambirCuts = publicRamp ? [publicRamp.cut] : gambirStationKerbs(rd);
        const slipi = openCidengKerb(melati, ctx.slipiWalks?.cuts.get(r.id), sd);
        const station = openCidengKerb(slipi, gambirCuts, sd);
        for (const q of openCidengKerb(station, ctx.cidengCuts?.get(r.id), sd)) { if (q) run.push(q); else flush(); } flush();
      }
      if (wantSw) {
        let srun = [];
        const flushSw = () => {
          if (srun.length >= 3) {
            /* Subsample ringan setiap 2 titik + jaga ujung persis agar graf trotoar ringkas & super cepat */
            const keep = [srun[0]];
            for (let k = 2; k < srun.length - 1; k += 2) keep.push(srun[k]);
            keep.push(srun[srun.length - 1]);
            const plSw = new PL(keep);
            if (plSw.L >= 6.0) swOut.push({ pl: plSw, y: 0.235, rdId: r.id, c: r.c, n: r.n || '' });
          }
          srun = [];
        };
        for (const q of swPts) { if (q) srun.push(q); else flushSw(); } flushSw();
      }
    } }
  const kerbMat = groundMat(12, { side: THREE.FrontSide });
  let _kbCnt = 0;
  for (const cd of kerbChunks.values()) {
    if ((++_kbCnt & 7) === 0) await maybeYield();
    const nV = cd.vCnt;
    if (!nV || !cd.I.length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(cd.P), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(cd.N), 3, true));
    g.setAttribute('aUvW', new THREE.BufferAttribute(new Float32Array(cd.UV), 2));
    g.setAttribute('aRoad', new THREE.BufferAttribute(new Float32Array(cd.RD), 3));
    g.setAttribute('aRoad2', new THREE.BufferAttribute(new Float32Array(nV * 2), 2));
    const ma = new Float32Array(nV * 4);
    for (let i = 0; i < nV; i++) { ma[i * 4] = -1; ma[i * 4 + 2] = -1; }
    g.setAttribute('aMeta', new THREE.BufferAttribute(ma, 4));
    g.setIndex(new THREE.BufferAttribute(nV > 65535 ? new Uint32Array(cd.I) : new Uint16Array(cd.I), 1));
    ctx.sanitizeGeometry(g);
    g.computeBoundingSphere();
    attachCpuDropOnUpload(g, false);
    const km = new THREE.Mesh(g, kerbMat);
    km.receiveShadow = true; km.castShadow = false;
    km.matrixAutoUpdate = false; km.updateMatrix();
    km.visible = false;
    const bs = g.boundingSphere;
    km.userData = { minZ: 2.35, c: [bs ? bs.center.x : 0, bs ? bs.center.z : 0], cell: 420, unit: 'kerb', cast: false, castZ: 99 };
    scene.add(km);
    MODS.push(km);
  }
  kerbChunks.clear(); }
_sfMark('kerbAndIndex');

// halte: diikat ke ruas busway terdekat (BRT), atau ruas arteri/kolektor terdekat untuk Mikrotrans/non-BRT!
const STOPS = [];
const _curbEdgesForStops = (ctx.EDGES || []).filter(e => e && !e.bus && !e.isToll && e.r && e.r.c !== 'footway' && e.r.c !== 'service');
for (const [x2, z2, n] of (DX.stop?.d || [])) { const x = x2 * Qd, z = z2 * Qd; let best = null, bd = 16, bs = 0;
  for (const e of BUS_E.length ? BUS_E : []) { const p = e.pl.p; for (let i = 0; i < p.length - 1; i++) { const ax = p[i][0], az = p[i][1], dx = p[i + 1][0] - ax, dz = p[i + 1][1] - az, l2 = dx * dx + dz * dz || 1; let t = ((x - ax) * dx + (z - az) * dz) / l2; t = Math.max(0, Math.min(1, t));
    const d = Math.hypot(ax + dx * t - x, az + dz * t - z); if (d < bd) { bd = d; best = e; bs = e.pl.c[i] + Math.sqrt(l2) * t; } } }
  const gambirCurb = gambirStopRecord(x,z,n);
  if (gambirCurb) best = null;
  if (best) (best.stops ||= []).push(bs);
  let curbEdge = null, curbS = 0;
  if (!best) {
    let bdc = 18;
    for (let ei = 0; ei < _curbEdgesForStops.length; ei++) {
      const e = _curbEdgesForStops[ei];
      if (Math.abs(e.midX - x) > e.pl.L * 0.55 + 22 || Math.abs(e.midZ - z) > e.pl.L * 0.55 + 22) continue;
      const p = e.pl.p;
      for (let i = 0; i < p.length - 1; i++) {
        const ax = p[i][0], az = p[i][1], dx = p[i + 1][0] - ax, dz = p[i + 1][1] - az, l2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
        const d = Math.hypot(ax + dx * t - x, az + dz * t - z);
        if (d < bdc) { bdc = d; curbEdge = e; curbS = e.pl.c[i] + Math.sqrt(l2) * t; }
      }
    }
    if (curbEdge) (curbEdge.curbStops ||= []).push(curbS);
  }
  STOPS.push({ x, z, n, e: best, curbEdge, curbS, stopKind: best ? 'brt' : (curbEdge ? 'curb_bus' : 'shelter'), ...(gambirCurb && {gambirCurb:gambirCurb.key}) }); }

/* ---------- halte TransJakarta & shelter: modul arsitektur foto-akurat 30 halte + papan nama + totem + turnstile JakLingko ---------- */
const HSTAND = [];
await maybeYield();
buildTransJakartaHaltes(ctx, { RSH, rshGet, RSC, roadNear, HSTAND, STOPS });
_sfMark('haltes');
_yt0 = performance.now();

/* ---------- RUANG JALAN & PENGISI LAHAN: semua InstancedMesh per petak, LOD lewat MODS (zoom + jarak di perspektif).
   1) Flyover/viaduk: pilar = pile cap + kolom + hammerhead + bantalan + pipa talang; dek = pelat + 2 gelagar + sambungan muai tiap 36 m,
      W-beam di atas parapet, scupper. Kolong flyover: pot tanaman & tiang pembatas di sela pilar.
   2) JPO: anak tangga + stringer + pegangan di ujung ramp.
   3) Trotoar: grill inlet di kerb, tutup saluran beton di tepi luar, bollard (arteri), bangku, tong sampah, rambu, papan nama jalan.
   4) Busway: separator beton belang + tiang delineator.
   5) Lahan kosong (grid 5 m, sel yang tidak kena gedung/jalan/area/pohon): halaman parkir berisi mobil dekat gedung besar,
      pekarangan (semak, pot, motor, gudang kecil) dekat rumah/ruko/kampung, pagar tembok di sisi yang menghadap jalan, semak liar di lahan lepas.
   6) Pedagang kaki lima (gerobak + payung) & motor parkir di depan ruko ---------- */
loaderSet('Ruang jalan & lahan…', 0.76); await tick0();
{
  const h1 = x => { x = Math.sin(x * 127.1) * 43758.5453; return x - Math.floor(x); };
  const vn = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), w = g * g * (3 - 2 * g), a = hj(i, j), b = hj(i + 1, j), c = hj(i, j + 1), d = hj(i + 1, j + 1); return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w; }; // value noise halus
  const bx = (w, h, d, x = 0, y = 0, z = 0) => { const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z); g.deleteAttribute('uv'); return (g.index ? g.toNonIndexed() : g); };
  const cy = (r0, r1, h, seg, x = 0, y = 0, z = 0) => { const g = new THREE.CylinderGeometry(r1, r0, h, seg).translate(x, y + h / 2, z); g.deleteAttribute('uv'); return (g.index ? g.toNonIndexed() : g); };
  const col = (g, c) => colorize(g, () => c), M = (parts) => mergeGeometries(parts);
  const W = [1, 1, 1], DK = [0.16, 0.17, 0.18], GL = [0.2, 0.26, 0.3];
  const mkClosedHipRoof = (hw, hd, yEave, rise, ridgeHalfX, cRoof, cSoffit = [0.24, 0.22, 0.20]) => {
    const pos = [], colA = [];
    const pushTri = (a, b, c, rgb) => {
      pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      for (let k = 0; k < 3; k++) colA.push(rgb[0], rgb[1], rgb[2]);
    };
    const fl = [-hw, yEave, hd], fr = [hw, yEave, hd], br = [hw, yEave, -hd], bl = [-hw, yEave, -hd];
    const rl = [-ridgeHalfX, yEave + rise, 0], rr = [ridgeHalfX, yEave + rise, 0];
    // 4 outward-CCW roof planes (limasan/hip)
    if (ridgeHalfX > 0.01) {
      pushTri(fl, fr, rr, cRoof); pushTri(fl, rr, rl, cRoof);
      pushTri(br, bl, rl, cRoof); pushTri(br, rl, rr, cRoof);
      pushTri(fr, br, rr, cRoof);
      pushTri(bl, fl, rl, cRoof);
    } else {
      pushTri(fl, fr, rl, cRoof); pushTri(fr, br, rl, cRoof);
      pushTri(br, bl, rl, cRoof); pushTri(bl, fl, rl, cRoof);
    }
    // Watertight closed underside soffit (-Y facing)
    pushTri(fl, bl, br, cSoffit); pushTri(fl, br, fr, cSoffit);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colA, 3));
    g.computeVertexNormals();
    return g;
  };
  const mkOctParasol = (rad, yEave, rise, cTop, cUnder = [0.26, 0.26, 0.28], cx = 0, cz = 0) => {
    const pos = [], colA = [], segs = 8;
    const pushTri = (a, b, c, rgb) => {
      pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      for (let k = 0; k < 3; k++) colA.push(rgb[0], rgb[1], rgb[2]);
    };
    const apex = [cx, yEave + rise, cz];
    const hub = [cx, yEave + 0.04, cz];
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2;
      const p0 = [cx + Math.cos(a0) * rad, yEave, cz + Math.sin(a0) * rad];
      const p1 = [cx + Math.cos(a1) * rad, yEave, cz + Math.sin(a1) * rad];
      const d0 = [p0[0], yEave - 0.14, p0[2]], d1 = [p1[0], yEave - 0.14, p1[2]];
      pushTri(p1, p0, apex, cTop);
      pushTri(p0, p1, hub, cUnder);
      pushTri(p1, d1, d0, cTop); pushTri(p1, d0, p0, cTop);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colA, 3));
    g.computeVertexNormals();
    return g;
  };
  /* Parked car & moto geometry retired: all parked vehicles now render through unified high-quality VGEO pool in traffic.js! */
  const U = {
    box: col(bx(1, 1, 1, 0, 0.5, 0), W), cyl: col(cy(0.5, 0.5, 1, 7), W), oct: col(cy(0.5, 0.5, 1, 6), W),
    car: null,
    roadCar: null,
    moto: null,
    roadMoto: null,
    /* tenda warung PKL Kebon Kacang (terpal warna-warni + spanduk depan krem + meja kayu + bangku plastik + 4 tiang besi) */
    pklTent: M([
      ...[[-1.55, -1.05], [1.55, -1.05], [-1.55, 1.05], [1.55, 1.05]].map(([x, z]) => col(cy(0.035, 0.035, 2.25, 6, x, 0, z), DK)),
      (() => { const g = new THREE.BoxGeometry(3.45, 0.08, 1.35).rotateX(0.24).translate(0, 2.38, -0.58); g.deleteAttribute('uv'); return colorize((g.index ? g.toNonIndexed() : g), () => W); })(),
      (() => { const g = new THREE.BoxGeometry(3.45, 0.08, 1.35).rotateX(-0.24).translate(0, 2.38, 0.58); g.deleteAttribute('uv'); return colorize((g.index ? g.toNonIndexed() : g), () => W); })(),
      col(bx(3.35, 0.52, 0.05, 0, 1.98, 1.12), [0.96, 0.92, 0.76]), // spanduk kuliner depan
      col(bx(3.35, 0.16, 0.03, 0, 2.3, 1.16), W),                   // valance terpal di atas spanduk
      col(bx(3.3, 1.35, 0.03, 0, 0.9, -1.08), W),                   // terpal belakang menutup sisi trotoar/pohon
      ...[-1.6, 1.6].map(x => col(bx(0.03, 1.1, 1.0, x, 1.15, -0.55), W)), // terpal samping separuh
      /* gerobak etalase: rangka baja, kabinet kaca, panci, dua roda */
      col(bx(1.2, 0.08, 0.62, 1.0, 0.86, 0.32), [0.72, 0.74, 0.76]),
      col(bx(1.2, 0.7, 0.62, 1.0, 0.16, 0.32), [0.82, 0.8, 0.74]),
      col(bx(1.1, 0.46, 0.5, 1.0, 1.14, 0.32), [0.74, 0.86, 0.9]),
      col(bx(1.16, 0.04, 0.56, 1.0, 1.39, 0.32), [0.72, 0.74, 0.76]),
      col(cy(0.17, 0.15, 0.22, 8, 0.72, 0.9, 0.3), [0.8, 0.8, 0.82]),
      ...[0.7, 1.3].map(x => col(cy(0.19, 0.19, 0.06, 10, 0, -0.03, 0).rotateX(Math.PI / 2).translate(x, 0.2, 0.66), DK)),
      col(cy(0.012, 0.012, 0.3, 4, -0.4, 1.8, 0.1), DK),
      col(bx(0.09, 0.12, 0.09, -0.4, 1.7, 0.1), [1.0, 0.92, 0.7]),    // bohlam gantung
      col(bx(1.8, 0.08, 0.72, -0.62, 0.76, 0.05), [0.58, 0.4, 0.24]), // meja makan panjang
      col(bx(1.7, 0.44, 0.34, -0.62, 0.22, 0.74), [0.22, 0.44, 0.74]), // bangku panjang depan
      col(bx(1.7, 0.44, 0.34, -0.62, 0.22, -0.68), [0.22, 0.44, 0.74]), // bangku panjang belakang
    ]),
    /* pangkalan ojol tektonik (rangka baja tertanam -0.15m, valance skirt, atap limas tertutup anti-ConeGeometry, bangku tunggu kayu bersandar) */
    ojolHub: M([
      ...[[-1.32, -1.05], [1.32, -1.05], [-1.32, 1.05], [1.32, 1.05]].flatMap(([x, z]) => [
        col(bx(0.22, 0.20, 0.22, x, -0.05, z), [0.38, 0.39, 0.41]),
        col(cy(0.038, 0.038, 2.30, 6, x, -0.10, z), DK),
      ]),
      col(bx(2.74, 0.07, 0.06, 0, 2.18, 1.05), DK), col(bx(2.74, 0.07, 0.06, 0, 2.18, -1.05), DK),
      col(bx(0.06, 0.07, 2.16, -1.32, 2.18, 0), DK), col(bx(0.06, 0.07, 2.16, 1.32, 2.18, 0), DK),
      col(bx(2.86, 0.24, 0.05, 0, 2.08, 1.12), W), col(bx(2.86, 0.24, 0.05, 0, 2.08, -1.12), W),
      col(bx(0.05, 0.24, 2.28, -1.42, 2.08, 0), W), col(bx(0.05, 0.24, 2.28, 1.42, 2.08, 0), W),
      mkClosedHipRoof(1.52, 1.24, 2.20, 0.62, 0.32, W, [0.84, 0.88, 0.84]),
      col(bx(0.68, 0.06, 0.08, 0, 2.83, 0), DK),
      ...[-0.14, 0.0, 0.14].map(z => col(bx(2.04, 0.05, 0.11, 0, 0.46, z), [0.56, 0.38, 0.22])),
      col(bx(2.04, 0.14, 0.05, 0, 0.78, -0.22), [0.56, 0.38, 0.22]),
      ...[-0.84, 0.84].flatMap(x => [col(bx(0.08, 0.56, 0.44, x, 0.18, 0), DK), col(bx(0.07, 0.44, 0.06, x, 0.64, -0.21), DK)]),
    ]),
    /* SEMAK DAUN FISIK BOTANI: 5 arketipe berangin (shrub dome, shrubBloom berbunga, shrubGrass rumput hias, shrubPucuk tajuk api bertingkat, shrubPalm palem/pakis kipas) */
    ...(() => {
      const mkShrubGeo = (buildFn) => {
        const pos = [], nrm = [], uv = [], colA = [], idx = [];
        const addCard = (cx, cy, cz, yaw, tilt, w, h, cell, ao, tint = [1, 1, 1]) => {
          const u0 = cell / ATLAS_N + 2 / (CELL * ATLAS_N), u1 = (cell + 1) / ATLAS_N - 2 / (CELL * ATLAS_N);
          const cyw = Math.cos(yaw), syw = Math.sin(yaw), ct = Math.cos(tilt), st = Math.sin(tilt);
          const rx = cyw, rz = -syw;
          const ux = syw * st, uy = ct, uz = cyw * st;
          const b = pos.length / 3;
          const corners = [[-w * 0.5, -h * 0.5, u0, 0], [w * 0.5, -h * 0.5, u1, 0], [w * 0.5, h * 0.5, u1, 1], [-w * 0.5, h * 0.5, u0, 1]];
          for (const [lx, ly, cu, cv] of corners) {
            const px = cx + rx * lx + ux * ly, py = Math.max(0.02, cy + uy * ly), pz = cz + rz * lx + uz * ly;
            pos.push(px, py, pz);
            let nx = px, ny = Math.max(0.18, py - 0.12), nz = pz;
            const nl = Math.hypot(nx, ny, nz) || 1;
            nrm.push(nx / nl, ny / nl, nz / nl);
            uv.push(cu, cv);
            const tipK = ao * (0.82 + 0.30 * Math.min(1, py / 0.85));
            colA.push(tipK * tint[0], tipK * tint[1], tipK * tint[2]);
          }
          idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
        };
        buildFn(addCard);
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        g.setAttribute('color', new THREE.Float32BufferAttribute(colA, 3));
        g.setIndex(idx);
        return g;
      };
      return {
        shrub: mkShrubGeo((addCard) => {
          for (let i = 0; i < 3; i++) {
            const a = i * 2.0944 + 0.35;
            addCard(Math.cos(a) * 0.24, 0.26, Math.sin(a) * 0.24, a + Math.PI * 0.5, 0.72, 0.86, 0.72, i % 2, 0.86);
          }
          for (let i = 0; i < 4; i++) {
            const a = i * 0.7854 + 0.22;
            addCard(Math.cos(a) * 0.12, 0.44, Math.sin(a) * 0.12, a, 0.28 * (i % 2 ? 1 : -1), 0.96, 0.82, (i + 1) % 2, 0.96);
          }
          addCard(0.05, 0.68, -0.04, 0.4, 1.24, 0.92, 0.88, 0, 1.06);
          addCard(-0.06, 0.62, 0.06, 2.0, 1.18, 0.86, 0.82, 1, 1.02);
        }),
        shrubBloom: mkShrubGeo((addCard) => {
          for (let i = 0; i < 4; i++) {
            const a = i * 1.5708 + 0.28;
            addCard(Math.cos(a) * 0.25, 0.28, Math.sin(a) * 0.25, a + Math.PI * 0.5, 0.78, 0.92, 0.74, 0, 0.84, [0.76, 0.94, 0.76]);
          }
          for (let i = 0; i < 4; i++) {
            const a = i * 0.7854 + 0.45;
            addCard(Math.cos(a) * 0.14, 0.52, Math.sin(a) * 0.14, a, 0.38 * (i % 2 ? 1 : -1), 0.96, 0.82, i % 2 ? 4 : 5, 1.04, [1.14, 0.96, 1.04]);
          }
          addCard(0.04, 0.74, -0.03, 0.6, 1.15, 0.88, 0.84, 4, 1.08, [1.16, 0.98, 1.04]);
        }),
        shrubGrass: mkShrubGeo((addCard) => {
          for (let i = 0; i < 6; i++) {
            const a = i * 1.0472 + 0.18;
            addCard(Math.cos(a) * 0.16, 0.34, Math.sin(a) * 0.16, a + Math.PI * 0.5, 0.52, 0.72, 0.78, 7, 0.88 + (i % 2) * 0.10, [0.88, 1.08, 0.76]);
          }
          for (let i = 0; i < 3; i++) {
            const a = i * 2.0944 + 0.5;
            addCard(Math.cos(a) * 0.06, 0.48, Math.sin(a) * 0.06, a, 0.18, 0.64, 0.90, 7, 1.04, [0.94, 1.10, 0.82]);
          }
        }),
        shrubPucuk: mkShrubGeo((addCard) => {
          for (let i = 0; i < 4; i++) {
            const a = i * 1.5708 + 0.2;
            addCard(Math.cos(a) * 0.18, 0.36, Math.sin(a) * 0.18, a + Math.PI * 0.5, 0.42, 0.78, 0.76, 2, 0.84, [0.78, 0.98, 0.72]);
          }
          for (let i = 0; i < 4; i++) {
            const a = i * 0.7854 + 0.55;
            addCard(Math.cos(a) * 0.10, 0.72, Math.sin(a) * 0.10, a, 0.24 * (i % 2 ? 1 : -1), 0.66, 0.76, 2, 0.94, [0.96, 0.94, 0.72]);
          }
          addCard(0.0, 1.08, 0.0, 0.45, 0.20, 0.52, 0.64, 9, 1.08, [1.22, 0.72, 0.58]);
          addCard(0.0, 1.06, 0.0, 2.02, 0.22, 0.50, 0.62, 9, 1.06, [1.20, 0.70, 0.56]);
        }),
        shrubPalm: mkShrubGeo((addCard) => {
          for (let i = 0; i < 6; i++) {
            const a = i * 1.0472 + 0.12;
            addCard(Math.cos(a) * 0.22, 0.48, Math.sin(a) * 0.22, a + Math.PI * 0.5, 0.84, 0.92, 0.96, 3, 0.92 + (i % 2) * 0.08, [0.88, 1.04, 0.80]);
          }
          for (let i = 0; i < 3; i++) {
            const a = i * 2.0944 + 0.65;
            addCard(Math.cos(a) * 0.08, 0.74, Math.sin(a) * 0.08, a + Math.PI * 0.5, 0.46, 0.78, 0.88, 3, 1.06, [0.95, 1.08, 0.84]);
          }
        }),
      };
    })(),
    planter: M([
      col(bx(0.92, 0.10, 0.92, 0, 0.05, 0), [0.30, 0.31, 0.33]),
      col(bx(1.02, 0.34, 1.02, 0, 0.27, 0), [0.64, 0.62, 0.58]),
      col(bx(1.10, 0.08, 1.10, 0, 0.48, 0), [0.76, 0.74, 0.70]),
      col(bx(0.88, 0.04, 0.88, 0, 0.505, 0), [0.30, 0.22, 0.15]),
    ]),
    /* Bangku trotoar DKI berbilah kayu jati + kaki besi cor tertanam -0.15m + sandaran tangan */
    bench: M([
      ...[-0.15, 0.0, 0.15].map(z => col(bx(1.86, 0.045, 0.11, 0, 0.45, z), W)),
      ...[0.64, 0.80].map(y => col(bx(1.86, 0.11, 0.04, 0, y, -0.23), W)),
      ...[-0.78, 0.78].flatMap(x => [
        col(bx(0.14, 0.18, 0.48, x, -0.06, 0), [0.34, 0.35, 0.37]),
        col(bx(0.07, 0.48, 0.44, x, 0.22, 0), DK),
        col(bx(0.07, 0.44, 0.06, x, 0.64, -0.22), DK),
        col(bx(0.06, 0.05, 0.38, x, 0.60, -0.02), DK),
      ]),
    ]),
    /* Tempat sampah pilah kembar Pemprov DKI (Organik Hijau + Anorganik Kuning berkanopi hujan) */
    bin: M([
      col(bx(0.92, 0.18, 0.44, 0, -0.06, 0), [0.42, 0.43, 0.45]),
      ...[-0.40, 0.40].map(x => col(cy(0.028, 0.028, 1.18, 6, x, -0.12, 0), DK)),
      col(cy(0.16, 0.18, 0.62, 6, -0.21, 0.24, 0), [0.14, 0.54, 0.28]),
      col(cy(0.16, 0.18, 0.62, 6,  0.21, 0.24, 0), [0.92, 0.72, 0.12]),
      col(bx(0.96, 0.05, 0.46, 0, 1.08, 0), DK),
    ]),
    /* Tiang & pelat belakang Rambu Dishub RI (galvanis + pondasi beton -0.15m + klem belakang; muka simbol di osm-signage-atlas.js!) */
    sign: M([
      col(cy(0.11, 0.13, 0.24, 6, 0, -0.15, 0), [0.56, 0.56, 0.54]),
      col(cy(0.038, 0.038, 2.82, 6, 0, -0.12, 0), [0.68, 0.70, 0.72]),
      col(bx(0.09, 0.09, 0.09, 0, 2.42, 0.02), DK),
      col(bx(0.66, 0.66, 0.04, 0, 2.42, 0.045), [0.74, 0.76, 0.78]),
    ]),
    /* Tiang & bingkai Plang Nama Jalan DKI Jakarta (pondasi -0.15m + klem + bingkai 1.32x0.34m; teks OSM di osm-signage-atlas.js!) */
    nameplate: M([
      col(cy(0.12, 0.14, 0.24, 6, 0, -0.15, 0), [0.56, 0.56, 0.54]),
      col(cy(0.048, 0.044, 3.28, 6, 0, -0.12, 0), [0.24, 0.27, 0.26]),
      col(cy(0.068, 0.042, 0.10, 6, 0, 3.16, 0), [0.24, 0.27, 0.26]),
      col(bx(0.14, 0.36, 0.12, 0.04, 2.86, 0), [0.24, 0.27, 0.26]),
      col(bx(1.34, 0.36, 0.055, 0.62, 2.86, 0), [0.06, 0.42, 0.23]),
    ]),
    /* Bollard besi cor trotoar DKI (collar granit tertanam -0.15m + pita reflektif kuning-putih + kubah atas) */
    bollard: M([
      col(cy(0.13, 0.14, 0.22, 6, 0, -0.15, 0), [0.58, 0.58, 0.56]),
      col(cy(0.075, 0.075, 0.84, 8, 0, -0.05, 0), [0.22, 0.24, 0.27]),
      col(cy(0.079, 0.079, 0.09, 8, 0, 0.62, 0), [0.94, 0.78, 0.12]),
      col(cy(0.078, 0.052, 0.08, 8, 0, 0.79, 0), [0.30, 0.32, 0.35]),
    ]),
    /* Pos loket & palang parkir tektonik (pengganti 2-kotak mentah pada lahan parkir OSM!) */
    parkBooth: M([
      col(bx(2.15, 0.28, 1.95, 0, -0.01, 0), [0.58, 0.58, 0.56]),
      col(bx(1.86, 1.02, 1.62, 0, 0.64, 0), W),
      col(bx(1.86, 0.40, 1.62, 0, 2.24, 0), W),
      ...[[-0.86, -0.74], [0.86, -0.74], [-0.86, 0.74], [0.86, 0.74]].map(([x, z]) => col(bx(0.14, 1.05, 0.14, x, 1.62, z), DK)),
      col(bx(1.66, 0.96, 1.44, 0, 1.62, 0), GL),
      col(bx(1.94, 0.07, 0.34, 0, 1.14, 0.84), [0.82, 0.83, 0.85]),
      col(bx(2.58, 0.18, 2.32, 0, 2.52, 0.06), [0.92, 0.93, 0.94]),
      col(bx(2.62, 0.06, 2.36, 0, 2.62, 0.06), [0.92, 0.68, 0.12]),
      col(bx(0.32, 1.08, 0.30, 1.48, 0.54, 0.55), [0.92, 0.68, 0.12]),
      col(bx(2.40, 0.09, 0.07, 2.68, 0.96, 0.55), [0.86, 0.16, 0.14]),
    ]),
    grate: col(bx(1, 1, 1, 0, 0.5, 0), W),
    /* gerobak kaki lima khas Indonesia (etalase kaca + panci stainless + roda + payung oktagonal berrusuk, nol ConeGeometry!) */
    cart: M([
      col(bx(1.58, 0.68, 0.78, 0, 0.72, 0), W),
      col(bx(1.68, 0.06, 0.88, 0, 1.08, 0), [0.88, 0.87, 0.84]),
      col(bx(0.86, 0.62, 0.64, -0.26, 1.42, 0), [0.68, 0.86, 0.92]),
      col(bx(0.92, 0.05, 0.7, -0.26, 1.74, 0), W),
      col(cy(0.19, 0.19, 0.28, 6, 0.45, 1.11, 0), [0.76, 0.78, 0.8]),
      ...[-0.44, 0.44].map(z => col(new THREE.CylinderGeometry(0.38, 0.38, 0.06, 7).rotateX(Math.PI / 2).translate(0.32, 0.38, z).toNonIndexed(), DK)),
      col(bx(0.1, 0.56, 0.08, -0.68, 0.28, -0.32), DK), col(bx(0.1, 0.56, 0.08, -0.68, 0.28, 0.32), DK),
      col(cy(0.032, 0.032, 1.65, 6, -0.15, 1.08, 0), DK),
      mkOctParasol(1.26, 2.58, 0.42, W, [0.34, 0.35, 0.37], -0.15, 0),
      col(cy(0.04, 0.02, 0.12, 6, -0.15, 2.98, 0), DK),
      col(bx(0.36, 0.42, 0.36, -0.55, 0.21, 0.92), [0.85, 0.18, 0.16]),
      col(bx(0.36, 0.42, 0.36, 0.25, 0.21, 0.96), [0.16, 0.42, 0.8]),
    ]),
    /* gapura gang kampung Betawi-Jakarta (pondasi batu tertanam -0.15m, pilar bertingkat berpanel, mahkota gigi balang + ornamen merah-putih) */
    gapura: M([
      ...[-2.15, 2.15].flatMap(z => [
        col(bx(0.66, 0.56, 0.66, 0, 0.13, z), [0.38, 0.39, 0.40]),
        col(bx(0.52, 0.22, 0.52, 0, 0.48, z), [0.76, 0.75, 0.72]),
        col(bx(0.42, 3.25, 0.42, 0, 2.18, z), W),
        col(bx(0.48, 0.14, 0.48, 0, 2.10, z), [0.86, 0.16, 0.14]),
        col(bx(0.54, 0.16, 0.54, 0, 3.84, z), [0.86, 0.16, 0.14]),
        col(bx(0.34, 0.34, 0.34, 0, 4.10, z), W),
        col(cy(0.06, 0.02, 0.42, 6, 0, 4.26, z), [0.92, 0.74, 0.16]),
      ]),
      col(bx(0.38, 0.58, 4.78, 0, 3.86, 0), W),
      col(bx(0.44, 0.14, 5.02, 0, 4.20, 0), [0.86, 0.14, 0.14]),
      col(bx(0.44, 0.12, 4.96, 0, 3.52, 0), [0.95, 0.95, 0.93]),
      // Gigi balang Betawi bawah balok portal
      ...[-1.65, -1.10, -0.55, 0, 0.55, 1.10, 1.65].map(z => col(bx(0.14, 0.22, 0.22, 0, 3.38, z), [0.92, 0.74, 0.16])),
      col(bx(0.40, 0.42, 1.48, 0, 4.46, 0), [0.86, 0.14, 0.14]),
      col(bx(0.42, 0.14, 1.56, 0, 4.68, 0), [0.95, 0.95, 0.93]),
    ]),
    /* pos kamling / gardu ronda sudut kampung tektonik (pondasi tertanam -0.15m, balai kayu, 4 tiang berskor, atap limasan genteng tertutup + bubungan, nol ConeGeometry!) */
    poskam: M([
      col(bx(2.55, 0.36, 2.35, 0, 0.03, 0), [0.46, 0.46, 0.44]),
      col(bx(2.38, 0.34, 2.18, 0, 0.36, 0), [0.54, 0.38, 0.24]),
      col(bx(2.26, 0.68, 0.14, 0, 0.84, -0.98), W),
      col(bx(0.14, 0.68, 1.92, -1.04, 0.84, 0), W), col(bx(0.14, 0.68, 1.92, 1.04, 0.84, 0), W),
      ...[[-1.04, -0.98], [1.04, -0.98], [-1.04, 0.98], [1.04, 0.98]].map(([x, z]) => col(bx(0.13, 2.32, 0.13, x, 1.24, z), [0.36, 0.24, 0.15])),
      // Balok ring & lisplang atap
      col(bx(2.42, 0.14, 0.10, 0, 2.36, 1.04), [0.34, 0.22, 0.14]), col(bx(2.42, 0.14, 0.10, 0, 2.36, -1.04), [0.34, 0.22, 0.14]),
      col(bx(0.10, 0.14, 2.18, -1.16, 2.36, 0), [0.34, 0.22, 0.14]), col(bx(0.10, 0.14, 2.18, 1.16, 2.36, 0), [0.34, 0.22, 0.14]),
      mkClosedHipRoof(1.56, 1.44, 2.40, 0.86, 0.48, [0.64, 0.29, 0.17], [0.36, 0.25, 0.17]),
      col(bx(1.04, 0.10, 0.14, 0, 3.27, 0), [0.54, 0.22, 0.13]),
      // Kentongan bambu & papan jadwal ronda RT
      col(cy(0.07, 0.07, 0.56, 6, 0.92, 1.56, 0.86), [0.58, 0.39, 0.20]),
      col(bx(0.76, 0.52, 0.05, 0, 1.66, -0.90), [0.16, 0.44, 0.28]),
    ]),
    /* gerobak sampah & tong sampah kembar RT/RW */
    trash: M([
      col(bx(1.32, 0.72, 0.84, 0, 0.72, 0), W),
      col(bx(1.38, 0.07, 0.9, 0, 1.1, 0), [0.22, 0.24, 0.26]),
      ...[-0.46, 0.46].map(z => col(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 6).rotateX(Math.PI / 2).translate(0.12, 0.32, z).toNonIndexed(), DK)),
      col(cy(0.22, 0.25, 0.72, 6, -0.98, 0, 0), [0.16, 0.48, 0.28]),
      col(cy(0.22, 0.25, 0.72, 6, -1.48, 0, 0), [0.88, 0.66, 0.14]),
    ]),
    shed: M([col(bx(2.4, 2.1, 2.0, 0, 1.05, 0), W), (() => { const g = new THREE.BoxGeometry(2.8, 0.05, 2.5).rotateZ(0.12).translate(0, 2.25, 0); g.deleteAttribute('uv'); return colorize((g.index ? g.toNonIndexed() : g), () => [0.62, 0.64, 0.65]); })(), col(bx(0.8, 1.8, 0.04, 0.6, 0.9, 1.01), DK)]),
    fence: M([col(bx(1, 1.5, 0.2, 0, 0.75, 0), W), col(bx(0.34, 1.9, 0.34, -0.5, 0.95, 0), W), col(bx(0.42, 0.1, 0.42, -0.5, 1.95, 0), W)]),
    rail: M([col(bx(1, 0.32, 0.08, 0, 1.08, 0), [0.75, 0.77, 0.78]), col(bx(0.1, 1.0, 0.1, -0.5, 0.5, -0.06), [0.5, 0.52, 0.54])]),
    stair: col(bx(1, 1, 1, 0, 0.5, 0), W), sep: col(bx(1, 1, 1, 0, 0.5, 0), W), turf: col(bx(1, 1, 1, 0, 0.5, 0), W),
    pierShaft: col((() => { const g = new THREE.CylinderGeometry(0.56, 0.46, 1, 8).translate(0, 0.5, 0); g.deleteAttribute('uv'); return (g.index ? g.toNonIndexed() : g); })(), W),
    pierHead: col((() => {
      const sh = new THREE.Shape();
      sh.moveTo(-0.5, -0.32); sh.lineTo(0.5, -0.32); sh.lineTo(0.5, 0.32); sh.lineTo(-0.5, 0.32); sh.closePath();
      const g = new THREE.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 1 });
      g.rotateX(-Math.PI / 2);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const t = Math.max(0, Math.min(1, p.getY(i)));
        p.setX(i, p.getX(i) * (0.58 + 0.42 * t));
        p.setZ(i, p.getZ(i) * (0.88 + 0.14 * t));
      }
      g.computeVertexNormals(); g.deleteAttribute('uv'); return (g.index ? g.toNonIndexed() : g);
    })(), W),
  };
  /* Shadow hanya untuk struktur besar (box/cyl/oct/shed/tent/pklTent/warung/gapura/poskam/car/roadCar/fence/stair/dirsign/cart/ojolHub); prop mikro pakai kontak GTAO (pangkas ~13.5M shadow tris!) */
  const idNum = id => {
    const s = String(id ?? '');
    let n = parseInt(s.slice(1), 10);
    if (!Number.isFinite(n)) {
      let h = 2166136261 >>> 0;
      for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
      n = h;
    }
    return Math.abs(n);
  };
  const LOD = { box: [1.2, 420, true], cyl: [1.4, 420, true], oct: [1.2, 420, true], car: [1.3, 420, true], roadCar: [1.2, 420, true], moto: [1.8, 420, false], roadMoto: [1.6, 420, false], pklTent: [1.0, 420, true], ojolHub: [1.3, 420, true], shrub: [0.95, 420, false], shrubBloom: [0.95, 420, false], shrubGrass: [0.95, 420, false], shrubPucuk: [0.95, 420, false], shrubPalm: [0.95, 420, false], planter: [1.8, 420, false],
    bench: [1.8, 420, false], bin: [2.0, 420, false], sign: [1.8, 420, false], nameplate: [2.0, 420, false], bollard: [2.2, 420, false], parkBooth: [1.2, 420, true], grate: [2.5, 420, false], cart: [1.2, 420, true], gapura: [0.85, 420, true], poskam: [0.95, 420, true], trash: [1.8, 420, false], shed: [1.1, 420, true], fence: [1.3, 420, true], rail: [1.8, 420, false], stair: [1.5, 420, true], sep: [2.0, 420, false], turf: [0, 840, false], pierShaft: [1.3, 420, true], pierHead: [1.3, 420, true] };
  const mLiteStr = !!ctx.CFG?.mobileLite;
  const mUltraStr = !!ctx.CFG?.mobileUltra;
  const CAP = mLiteStr ? (mUltraStr ? {
    car: 1200, roadCar: 800, moto: 0, roadMoto: 0, shrub: 2400, grate: 0, bollard: 0, fence: 1600, box: 4500,
    turf: 1800, planter: 600, bench: 400, bin: 0, sign: 0, nameplate: 0, trash: 0, rail: 0, sep: 400,
    pklTent: 320, ojolHub: 120, cart: 200, gapura: 240, poskam: 180, shed: 400, stair: 240, warung: 240, tent: 240, dirsign: 120, cyl: 600, oct: 400,
    clusterGate: 140, komplekPortal: 180, posSatpam: 160, culdesacIsland: 80, clusterLamp: 600, convexMirror: 160, courtHoop: 140, courtNet: 120, parkGazebo: 100, parkPlay: 80,
  } : {
    car: 2600, roadCar: 1600, moto: 1600, roadMoto: 1800, shrub: 4800, grate: 1200, bollard: 1200, fence: 3600, box: 10000,
    turf: 3600, planter: 1400, bench: 900, bin: 600, sign: 600, nameplate: 0, trash: 400, rail: 600, sep: 1000,
    pklTent: 650, ojolHub: 240, cart: 420, gapura: 480, poskam: 360, shed: 900, stair: 500, warung: 500, tent: 500, dirsign: 240, cyl: 1400, oct: 900,
    clusterGate: 280, komplekPortal: 360, posSatpam: 320, culdesacIsland: 160, clusterLamp: 1800, convexMirror: 320, courtHoop: 280, courtNet: 220, parkGazebo: 180, parkPlay: 140,
  }) : { car: T3(6000, 14000, 23500), roadCar: T3(4000, 8800, 14200), moto: T3(6000, 14000, 23000), roadMoto: T3(7400, 16200, 25500), shrub: T3(12000, 27000, 44000), grate: T3(6800, 17000, 27000), bollard: T3(5000, 12000, 20000), fence: T3(10000, 23500, 40000), box: T3(40000, 94000, 155000), clusterLamp: T3(3400, 8000, 13000) };
  const I = {}; for (const k in U) I[k] = new PlacementPages();
  const jpoGroundFurniture = new Set(['bench','bin','shrub','pklTent','warung','tent','cart','planter','dirsign','bollard','fence']);
  const add = (u, x, y, z, ang, sx, sy, sz, c) => {
    if(y<2 && x>-3948 && x<-3810 && z>-952 && z<-781 && jpoGroundFurniture.has(u) &&
       aplJpoApproachClear(x,z,Math.min(2,Math.max(sx,sz)*.5)))return;
    if(y<2 && jpoGroundFurniture.has(u) && tubunJpoClear(x,z,Math.min(1.5,Math.max(sx,sz)*.5))) return;
    I[u].add(x, y, z, ang, sx, sy, sz, c[0], c[1], c[2]);
  }; // cap diterapkan saat render dengan penipisan merata (bukan potong urutan → bias wilayah)
  const CON = [0.74, 0.72, 0.68], STEEL = [0.6, 0.62, 0.64], CARC = [[0.92, 0.92, 0.9], [0.12, 0.13, 0.14], [0.62, 0.64, 0.66], [0.55, 0.08, 0.08], [0.15, 0.25, 0.45], [0.75, 0.72, 0.66], [0.3, 0.32, 0.34]];

  /* ---- 1) pilar rinci arsitektural: pile cap tertanam, kolom oktagonal melebar ke atas, hammerhead trapesium, bantalan, talang ---- */
  for (const [x, z, a, h, w] of PIERS) {
    const wc = Math.min(w, 3.2), cw = Math.max(wc * 1.75, w * 1.18), c = Math.cos(a), s = Math.sin(a), ox = -s, oz = -c;
    const shaftH = Math.max(0.8, h - 1.56);
    add('box', x, -0.22, z, a, 2.5, 0.65, wc + 1.1, [0.58, 0.57, 0.54]);
    add('pierShaft', x, 0.43, z, a, 1.48, shaftH, wc * 0.62, CON);
    add('pierHead', x, 0.43 + shaftH, z, a, 2.05, 1.25, cw, CON);
    for (const sd of [-1, 1]) add('box', x + ox * sd * cw * 0.30, h + 0.04, z + oz * sd * cw * 0.30, a, 0.58, 0.14, 0.58, DK);
    add('cyl', x + ox * (wc * 0.28 + 0.10), 0.3, z + oz * (wc * 0.28 + 0.10), 0, 0.14, Math.max(0.5, shaftH + 0.1), 0.14, [0.3, 0.32, 0.34]);
  }

  /* ---- dek flyover & JPO (kanopi tangga mulus, bordes atas berkolom, lift kaca DKI, zero floating ends, hindari halte) ---- */
  const JPO_SG = [], JPO_SCAN = [], JPO_SLED = [], JM4 = new THREE.Matrix4(), JQ = new THREE.Quaternion(), JYv = new THREE.Vector3(0, 1, 0), JP = new THREE.Vector3(), JS1 = new THREE.Vector3(1, 1, 1);
  const jpoBox = (arr, w, h, d, cx, cy, cz, ang, rz = 0, rx = 0, col = [0.24, 0.27, 0.31]) => {
    const g = new THREE.BoxGeometry(w, h, d); g.deleteAttribute('uv'); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz);
    JQ.setFromAxisAngle(JYv, ang); JM4.compose(JP.set(cx, cy, cz), JQ, JS1); g.applyMatrix4(JM4);
    arr.push(colorize((g.index ? g.toNonIndexed() : g), () => col));
  };
  /* Kumpulkan seluruh ujung segmen JPO agar sambungan internal antar-way TIDAK memunculkan tangga/bordes ganda di tengah jembatan! */
  const jpoAllEnds = [];
  for (const r0 of ROADS) if (r0.r.bk === 'jpo' && r0.pl.p.length >= 2) {
    const p0 = r0.pl.p;
    jpoAllEnds.push([r0, p0[0][0], p0[0][1]], [r0, p0[p0.length - 1][0], p0[p0.length - 1][1]]);
  }
  const isJpoJoint = (rdSelf, x, z) => jpoAllEnds.some(([o, ox, oz]) => o !== rdSelf && Math.hypot(ox - x, oz - z) < 2.8);
  /* Indeks spasial O(1) ber-kunci integer untuk MODB & STOPS/HALTE */
  const _modbG = new Map(), _stopG = new Map(), _halG = new Map();
  for (const B of MODB) { const k = _sk(Math.floor(B.c[0] / 64), Math.floor(B.c[1] / 64)); let a = _modbG.get(k); if (!a) { a = []; _modbG.set(k, a); } a.push(B); }
  for (const st of STOPS) { const k = _sk(Math.floor(st.x / 32), Math.floor(st.z / 32)); let a = _stopG.get(k); if (!a) { a = []; _stopG.set(k, a); } a.push(st); }
  for (const h of HALTE_OSM) { const k = _sk(Math.floor(h.c[0] / 32), Math.floor(h.c[1] / 32)); let a = _halG.get(k); if (!a) { a = []; _halG.set(k, a); } a.push(h); }
  const fastOnModb = (x, z) => {
    const gx = Math.floor(x / 64), gz = Math.floor(z / 64);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      const arr = _modbG.get(_sk(gx + dx, gz + dz));
      if (!arr) continue;
      for (let i = 0; i < arr.length; i++) { const B = arr[i]; if (Math.abs(B.c[0] - x) < 60 && Math.abs(B.c[1] - z) < 60 && inRing(x, z, B.ring)) return true; }
    }
    return false;
  };
  const fastNearStop = (x, z, rStop = 7.8, rHal = 9.0) => {
    const gx = Math.floor(x / 32), gz = Math.floor(z / 32), rS2 = rStop * rStop, rH2 = rHal * rHal;
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      const k = _sk(gx + dx, gz + dz);
      const sa = _stopG.get(k);
      if (sa) for (let i = 0; i < sa.length; i++) { const ux = sa[i].x - x, uz = sa[i].z - z; if (ux * ux + uz * uz < rS2) return true; }
      const ha = _halG.get(k);
      if (ha) for (let i = 0; i < ha.length; i++) { const ux = ha[i].c[0] - x, uz = ha[i].c[1] - z; if (ux * ux + uz * uz < rH2) return true; }
    }
    return false;
  };

  for (const rd of ROADS) { const r = rd.r; if (!r.y) continue; const pl = rd.pl, L = pl.L, w = r.w, fly = r.bk === 'fly', jpo = r.bk === 'jpo';
    /* Dek box-girder trapesium, parapet, & pagar pipa baja miring kini 100% diekstrusi kontinu (nol tangga kotak 3 m!).
       Di sini hanya lampu PJU kobra di sisi luar parapet flyover & pot kolong di area kosong (bukan di kolong Simpang Tomang!) */
    if (fly) {
      for (let s = 14; s < L - 12; s += 26) {
        const [x, z, tx, tz] = pl.at(s), y = rd.yfn(s), a = Math.atan2(-tz, tx), nx = tz, nz = -tx;
        if (y > 3.5 + rd.y0) {
          for (const sd of [-1, 1]) {
            const lx = x + nx * sd * (w / 2 + 0.16), lz = z + nz * sd * (w / 2 + 0.16);
            if (nearParallelFly3D(lx, lz, y, r.id) || window.__elevDeckAbove?.(lx, lz, y, r.id, 2.6)) continue;
            add('cyl', lx, y + 0.82, lz, 0, 0.10, 6.1, 0.10, STEEL);
            add('box', lx - nx * sd * 0.85, y + 6.82, lz - nz * sd * 0.85, a, 0.16, 0.12, 1.75, STEEL);
          }
        }
        const inTomangX = x > -3610 && x < -3390 && z > -565 && z < -375;
        if (!inTomangX && y > 4.8 + rd.y0 && !roadNear(x, z, -1, 1.2) && !railNear(x, z, 7.5)) {
          add('planter', x, 0.02, z, a, 2.2, 1, 1.1, [1, 1, 1]); add('shrub', x, 0.5, z, h1(s) * 6, 1.8, 0.9, 0.9, [0.3, 0.5, 0.22]);
        }
      }
    }
    /* TANGGA & LIFT JPO 3 TIPOLOGI JAKARTA: bordes atas datar + kolom ganda + tangga lurus ATAU switchback lipat paralel (0 ujung mengambang!)
       + Lift Kaca Aksesibel Pemprov DKI pada JPO koridor 'dki' + hindari badan jalan, gedung, DAN shelter halte */
    if (jpo && r.id !== APL_JPO && !r._kotaBambuDeck) { const ri = ROADS.indexOf(rd), W = Math.max(w, 2.8), typ = r._jpoTyp || 'std';
      const onB2 = (x, z) => fastOnModb(x, z);
      const nearStop = (x, z) => fastNearStop(x, z, 7.8, 9.0);
      const _noStairBoxes = ctx.CUSTOM_NO_STAIR_BOXES || [];
      const inNoStair = (x, z, pad = 1.1) => {
        for (let k = 0; k < _noStairBoxes.length; k++) {
          const b = _noStairBoxes[k];
          if (x >= b[0] - pad && x <= b[1] + pad && z >= b[2] - pad && z <= b[3] + pad) return true;
        }
        return false;
      };
      const spotClear = (x, z, rPad = 1.05, bPad = 1.25) =>
        !roadNear(x, z, ri, rPad) && !nearStop(x, z) && !inNoStair(x, z, bPad) &&
        !onB2(x, z) && !onB2(x + bPad, z) && !onB2(x - bPad, z) && !onB2(x, z + bPad) && !onB2(x, z - bPad);
      const flightClear = (xA, zA, xB, zB, sW, rPad = 0.90, bPad = 1.05) => {
        const dx = xB - xA, dz = zB - zA, len = Math.hypot(dx, dz);
        if (len < 3.0) return false;
        const nx = dz / len, nz = -dx / len, hw = sW * 0.48;
        for (const f of [0.28, 0.52, 0.76, 1.0]) {
          const px = xA + dx * f, pz = zA + dz * f;
          if (!spotClear(px, pz, rPad, bPad)) return false;
          for (const sd of [-1, 1]) {
            const ex = px + nx * sd * hw, ez = pz + nz * sd * hw;
            if (onB2(ex, ez) || inNoStair(ex, ez, 0.55) || (f >= 0.5 && roadNear(ex, ez, ri, rPad * 0.75))) return false;
          }
        }
        return true;
      };
      const STL = typ === 'dki' ? [0.18, 0.20, 0.23] : [0.24, 0.27, 0.31];
      const WHT = typ === 'dki' && r.id !== SARINAH_JPO ? [0.74, 0.48, 0.26] : [0.90, 0.90, 0.89];
      const CRM = [0.93, 0.91, 0.87], GRY = [0.56, 0.58, 0.60], TEAK = [0.54, 0.37, 0.22], BLU_LIFT = [0.10, 0.32, 0.66];
      const CAN = typ === 'tol' ? [0.24, 0.29, 0.34] : (typ === 'dki' ? [0.76, 0.83, 0.86] : [0.68, 0.75, 0.80]);
      const TREAD_C = typ === 'dki' && r.id !== SARINAH_JPO ? TEAK : [0.62, 0.63, 0.63];

      const buildFlight = (xA, zA, yA, xB, zB, yB, sW) => {
        const dx = xB - xA, dz = zB - zA, len = Math.hypot(dx, dz), dy = yA - yB;
        if (len < 1.8 || dy < 0.6) return;
        const ang = Math.atan2(-dz, dx), nsx = dz / len, nsz = -dx / len, slopeL = Math.hypot(len, dy), pitch = -Math.atan2(dy, len);
        const mx = (xA + xB) * 0.5, mz = (zA + zB) * 0.5, my = (yA + yB) * 0.5;
        const N = Math.max(8, Math.round(dy / 0.19));
        for (let k = 0; k < N; k++) {
          const f = (k + 0.5) / N, x = xA + dx * f, z = zA + dz * f, y = yB + dy * (1 - (k + 1) / N);
          add('stair', x, y, z, ang, len / N + 0.04, dy / N + 0.04, sW, TREAD_C);
        }
        /* Kanopi miring mulus sesuai tipologi ('tol' atap datar metal putih, 'dki' skylight+portal, 'std' polikarbonat netral) */
        if (typ === 'tol') {
          jpoBox(JPO_SG, slopeL + 0.55, 0.10, sW + 0.92, mx, my + 2.74, mz, ang, pitch, 0, [0.90, 0.90, 0.89]);
          jpoBox(JPO_SG, slopeL + 0.58, 0.10, sW + 0.98, mx, my + 2.83, mz, ang, pitch, 0, GRY);
        } else {
          jpoBox(JPO_SCAN, slopeL + 0.55, 0.07, sW + 0.88, mx, my + 2.74, mz, ang, pitch, 0, CAN);
          jpoBox(JPO_SG, slopeL + 0.60, 0.11, 0.16, mx, my + 2.82, mz, ang, pitch, 0, STL);
        }
        for (const sd of [-1, 1]) {
          const ox = nsx * sd * (sW / 2 + 0.06), oz = nsz * sd * (sW / 2 + 0.06);
          jpoBox(JPO_SG, slopeL + 0.28, 0.34, 0.12, mx + ox, my - 0.12, mz + oz, ang, pitch, 0, WHT);
          jpoBox(JPO_SG, slopeL + 0.20, 0.06, 0.06, mx + ox, my + 1.04, mz + oz, ang, pitch, 0, STL);
          jpoBox(JPO_SCAN, slopeL + 0.10, typ === 'tol' ? 1.45 : 0.86, 0.04, mx + ox, my + (typ === 'tol' ? 0.86 : 0.58), mz + oz, ang, pitch, 0, CAN);
          if (typ === 'tol') {
            for (const ry of [0.36, 0.72, 1.08, 1.44]) jpoBox(JPO_SG, slopeL + 0.16, 0.07, 0.08, mx + ox, my + ry, mz + oz, ang, pitch, 0, [0.90, 0.90, 0.89]);
          }
          jpoBox(JPO_SG, slopeL + 0.55, 0.12, 0.10, mx + nsx * sd * (sW / 2 + 0.44), my + 2.72, mz + nsz * sd * (sW / 2 + 0.44), ang, pitch, 0, typ === 'dki' ? CRM : [0.90, 0.90, 0.89]);
          for (const f of [0.25, 0.5, 0.75, 0.96]) {
            const px = xA + dx * f + ox, pz = zA + dz * f + oz, py = yB + dy * (1 - f);
            add('cyl', px, py, pz, 0, 0.07, 2.70 * Math.cos(pitch) - 0.1, 0.07, typ === 'dki' ? CRM : STL);
            if (f === 0.5 && py > 1.2 && !roadNear(px, pz, ri, 0.35)) add('cyl', px, 0.2, pz, 0, 0.24, py - 0.2, 0.24, STL);
          }
        }
        return [ang, dx / len, dz / len];
      };

      for (const end of [0, 1]) {
        const sTop = end ? L : 0, yTop = rd.yfn(sTop);
        if (yTop < 2.5) continue;
        const [x0, z0, tx0, tz0] = pl.at(sTop);
        if (isJpoJoint(rd, x0, z0)) continue; // sambungan internal antar-segmen JPO, bukan ujung terminal!
        if (r.id === SARINAH_JPO) {
          buildSarinahLanding({east:x0>-497,x0,z0,yTop,jpoBox,solid:JPO_SG,glass:JPO_SCAN,
            led:JPO_SLED,buildFlight,anchors:ctx.WORLD_ANCHORS});
          continue;
        }
        const dir = end ? 1 : -1, ax = tx0 * dir, az = tz0 * dir, angSpan = Math.atan2(-az, ax);
        /* 1) bordes atas datar (2,4 m) + kolom baja ganda di atas umpak beton + atap bordes menyatu ke kanopi utama
              Tarik bordes mundur ke dalam jika ujung OSM terlalu mepet / menyentuh aspal jalan agar pilar & tangga selalu mendarat di rumput/trotoar! */
        let bOff = 1.0;
        for (const cand of [1.0, 0.2, -0.6, -1.4, -2.2, -3.0]) {
          const cxB = x0 + ax * cand, czB = z0 + az * cand;
          if (!roadNear(cxB, czB, ri, 1.05)) { bOff = cand; break; }
        }
        const bx = x0 + ax * bOff, bz = z0 + az * bOff;
        jpoBox(JPO_SG, 2.4, 0.48, W + 0.25, bx, yTop - 0.26, bz, angSpan, 0, 0, typ === 'dki' ? STL : GRY);
        jpoBox(JPO_SG, 2.48, 0.54, W + 0.35, bx, yTop - 0.20, bz, angSpan, 0, 0, WHT);
        if (typ === 'dki') jpoBox(JPO_SG, 2.34, 0.08, W - 0.04, bx, yTop + 0.02, bz, angSpan, 0, 0, TEAK);
        if (typ === 'tol') {
          jpoBox(JPO_SG, 2.6, 0.10, W + 1.05, bx, yTop + 2.90, bz, angSpan, 0, 0, [0.90, 0.90, 0.89]);
          jpoBox(JPO_SG, 2.64, 0.10, W + 1.10, bx, yTop + 3.00, bz, angSpan, 0, 0, GRY);
        } else {
          jpoBox(JPO_SCAN, 2.6, 0.08, W + 1.10, bx, yTop + 2.98, bz, angSpan, 0, 0, CAN);
          jpoBox(JPO_SG, 2.64, 0.14, 0.2, bx, yTop + 3.08, bz, angSpan, 0, 0, STL);
        }
        for (const sd of [-1, 1]) {
          const px = bx - az * sd * (W / 2 - 0.15), pz = bz + ax * sd * (W / 2 - 0.15);
          if (!roadNear(px, pz, ri, 0.35)) {
            add('cyl', px, 0.2, pz, 0, 0.34, yTop - 0.5, 0.34, STL);
            add('box', px, 0.2, pz, angSpan, 0.72, 0.42, 0.72, CON);
          }
          jpoBox(JPO_SG, 0.14, 2.95, 0.14, bx - az * sd * (W / 2 + 0.06), yTop + 1.46, bz + ax * sd * (W / 2 + 0.06), angSpan, 0, 0, typ === 'dki' ? CRM : STL);
        }

        /* 1B) Menara Lift Kaca Aksesibel Pemprov DKI di sisi trotoar bordes atas (khusus JPO 'dki', JANGAN tembus viaduk LRT di atasnya!) */
        let liftSd = 0;
        if (typ === 'dki' && !r._underLrt) {
          for (const sd of (ax > 0 ? [-1, 1] : [1, -1])) {
            const ex = bx - az * sd * (W * 0.5 + 1.55), ez = bz + ax * sd * (W * 0.5 + 1.55);
            if (spotClear(ex, ez, 1.15, 2.05)) {
              liftSd = sd;
              const liftH = yTop + 3.25;
              jpoBox(JPO_SG, 2.55, 0.55, 2.55, ex, 0.48, ez, angSpan, 0, 0, CON);
              for (const cu of [-1.15, 1.15]) for (const cv of [-1.15, 1.15]) {
                const cx2 = ex + ax * cu - az * cv, cz2 = ez + az * cu + ax * cv;
                jpoBox(JPO_SG, 0.18, liftH, 0.18, cx2, 0.2 + liftH * 0.5, cz2, angSpan, 0, 0, STL);
              }
              /* Dinding kaca transparan menara lift + kabin lift menyala hangat di malam hari + mahkota biru LIFT DKI */
              jpoBox(JPO_SCAN, 2.26, liftH - 0.7, 2.26, ex, 0.55 + (liftH - 0.7) * 0.5, ez, angSpan, 0, 0, CAN);
              jpoBox(JPO_SG, 2.66, 0.58, 2.66, ex, 0.2 + liftH + 0.28, ez, angSpan, 0, 0, BLU_LIFT);
              jpoBox(JPO_SG, 2.74, 0.18, 2.74, ex, 0.2 + liftH + 0.62, ez, angSpan, 0, 0, CRM);
              jpoBox(JPO_SLED, 1.55, 2.15, 1.55, ex, yTop * 0.55 + 0.8, ez, angSpan, 0, 0, [1.0, 0.88, 0.62]);
              /* Jembatan pintu pendek penghubung bordes atas ke pintu lift */
              jpoBox(JPO_SG, 2.1, 0.32, 0.9, bx - az * sd * (W * 0.5 + 0.35), yTop - 0.16, bz + ax * sd * (W * 0.5 + 0.35), angSpan, 0, 0, STL);
              break;
            }
          }
        }

        /* 2) Cari titik pendaratan tangga lurus / belok 90° sejajar trotoar yang 100% bebas jalan, gedung, MRT, & lift sepanjang koridor tangga! */
        const sx0 = x0 + ax * 1.8, sz0 = z0 + az * 1.8, run = Math.max(8.5, yTop * 1.55), sW = Math.min(W, 2.4);
        let land = null, landStart = [sx0, sz0];
        const latPref = liftSd ? [-liftSd, liftSd] : [1, -1];
        /* 2A) Prioritaskan tangga sejajar trotoar (belok 90° dari bordes atas, sangat bersih untuk koridor padat seperti Thamrin!) */
        for (const sgn of latPref) {
          for (const latAbs of [run * 0.95, run * 1.15, run * 0.80, run * 1.35]) {
            const lat = sgn * latAbs;
            for (const d of [0.2, 1.6, -0.6, 3.2]) {
              const stX = bx - az * sgn * (W * 0.45), stZ = bz + ax * sgn * (W * 0.45);
              const lx = stX + ax * d - az * lat, lz = stZ + az * d + ax * lat;
              if (flightClear(stX, stZ, lx, lz, sW, 0.95, 1.15) && spotClear(lx - az * sgn * 1.2, lz + ax * sgn * 1.2, 0.75, 0.85)) {
                land = [lx, lz]; landStart = [stX, stZ]; break;
              }
            }
            if (land) break;
          }
          if (land) break;
        }
        /* 2B) Jika tidak ada ruang sejajar trotoar, cari tangga lurus / diagonal ke depan */
        if (!land) {
          for (const lat of [0, 3, -3, 5, -5, 7, -7, 9, -9, 11, -11]) {
            for (let d = lat ? 2.5 : run * 0.82; d <= run + 8 && !land; d += 1.5) {
              const lx = sx0 + ax * d - az * lat, lz = sz0 + az * d + ax * lat;
              if (flightClear(sx0, sz0, lx, lz, sW, 0.95, 1.10) && spotClear(lx + ax * 1.2, lz + az * 1.2, 0.70, 0.80)) {
                land = [lx, lz]; landStart = [sx0, sz0];
              }
            }
            if (land) break;
          }
        }
        if (land) {
          const res = buildFlight(landStart[0], landStart[1], yTop, land[0], land[1], 0.2, sW);
          if (res) add('box', land[0] + res[1] * 0.75, 0.2, land[1] + res[2] * 0.75, res[0], 1.7, 0.14, sW + 0.7, [0.7, 0.69, 0.66]);
          if (ctx.WORLD_ANCHORS) {
            ctx.WORLD_ANCHORS.jpoStairs = ctx.WORLD_ANCHORS.jpoStairs || [];
            ctx.WORLD_ANCHORS.jpoStairs.push({
              gx: land[0], gy: 0.24, gz: land[1],
              tx: x0, ty: yTop, tz: z0,
              midX: landStart[0], midY: yTop, midZ: landStart[1],
              name: r.n || 'JPO', jpoId: r.id || `jpo_${ri}`
            });
          }
          continue;
        }

        /* 3) FALLBACK ZERO-FLOATING: Tangga lipat switchback 2-flight sejajar trotoar di koridor padat! */
        let swOk = false;
        const yMid = 0.2 + (yTop - 0.2) * 0.52;
        for (const lat of [3.2, -3.2, 4.6, -4.6, 2.2, -2.2, 6.0, -6.0]) {
          for (const dMid of [4.2, 5.6, 3.0, 7.0]) {
            const mxL = sx0 + ax * dMid - az * lat, mzL = sz0 + az * dMid + ax * lat;
            const fxL = sx0 + ax * 0.6 - az * (lat + Math.sign(lat) * 2.2), fzL = sz0 + az * 0.6 + ax * (lat + Math.sign(lat) * 2.2);
            if (flightClear(sx0, sz0, mxL, mzL, 2.0, 0.80, 0.95) && flightClear(mxL, mzL, fxL, fzL, 2.0, 0.80, 0.95)) {
              buildFlight(sx0, sz0, yTop, mxL, mzL, yMid, Math.min(sW, 2.0));
              jpoBox(JPO_SG, 2.3, 0.36, 2.3, mxL, yMid - 0.18, mzL, angSpan, 0, 0, WHT);
              add('cyl', mxL, 0.2, mzL, 0, 0.28, yMid - 0.3, 0.28, STL);
              const res2 = buildFlight(mxL, mzL, yMid, fxL, fzL, 0.2, Math.min(sW, 2.0));
              if (res2) add('box', fxL + res2[1] * 0.65, 0.2, fzL + res2[2] * 0.65, res2[0], 1.5, 0.14, 2.4, [0.7, 0.69, 0.66]);
              if (ctx.WORLD_ANCHORS) {
                ctx.WORLD_ANCHORS.jpoStairs = ctx.WORLD_ANCHORS.jpoStairs || [];
                ctx.WORLD_ANCHORS.jpoStairs.push({
                  gx: fxL, gy: 0.24, gz: fzL,
                  midX: mxL, midY: yMid, midZ: mzL,
                  tx: x0, ty: yTop, tz: z0,
                  name: r.n || 'JPO', jpoId: r.id || `jpo_${ri}`
                });
              }
              swOk = true;
              break;
            }
          }
          if (swOk) break;
        }
        /* 4) Fallback akhir: Menara tangga kompak vertikal menapak tanah, HANYA di titik bebas badan jalan (nol menara nyangkut di lajur aspal!) */
        if (!swOk) {
          let txF = null, tzF = null;
          for (const [du, dv] of [[1.4, 0], [0.2, 0], [-0.8, 0], [0.2, 1.8], [0.2, -1.8], [-1.6, 0]]) {
            const cxF = bx + ax * du - az * dv, czF = bz + az * du + ax * dv;
            if (!roadNear(cxF, czF, ri, 1.05) && !onB2(cxF, czF) && !inNoStair(cxF, czF, 0.8)) {
              txF = cxF; tzF = czF; break;
            }
          }
          if (txF !== null) {
            const twH = yTop + 2.8;
            jpoBox(JPO_SG, 2.6, 0.5, 2.8, txF, 0.45, tzF, angSpan, 0, 0, CON);
            jpoBox(JPO_SCAN, 2.3, twH - 0.6, 2.5, txF, 0.5 + (twH - 0.6) * 0.5, tzF, angSpan, 0, 0, CAN);
            jpoBox(JPO_SG, 2.75, 0.35, 2.95, txF, 0.2 + twH, tzF, angSpan, 0, 0, WHT);
            for (const cu of [-1.2, 1.2]) for (const cv of [-1.3, 1.3]) {
              jpoBox(JPO_SG, 0.18, twH, 0.18, txF + ax * cu - az * cv, 0.2 + twH * 0.5, tzF + az * cu + ax * cv, angSpan, 0, 0, STL);
            }
            if (ctx.WORLD_ANCHORS) {
              ctx.WORLD_ANCHORS.jpoStairs = ctx.WORLD_ANCHORS.jpoStairs || [];
              ctx.WORLD_ANCHORS.jpoStairs.push({
                gx: txF + ax * 1.35, gy: 0.24, gz: tzF + az * 1.35,
                midX: txF, midY: 0.24 + (yTop - 0.24) * 0.5, midZ: tzF,
                tx: x0, ty: yTop, tz: z0,
                tower: true,
                name: r.n || 'JPO', jpoId: r.id || `jpo_${ri}`,
              });
            }
          }
        }
      }
    }
  }
  if (JPO_SG.length) { const gSg = mergeGeometries(JPO_SG); attachCpuDropOnUpload(gSg, false); const m = new THREE.Mesh(gSg, patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.46, metalness: 0.38 }), 'jpoStair')); m.castShadow = m.receiveShadow = true; scene.add(m); JPO_SG.forEach(x => x.dispose()); JPO_SG.length = 0; }
  if (JPO_SCAN.length) {
    const canStairMat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.14, transparent: true, opacity: 0.56, depthWrite: false, side: THREE.DoubleSide }), 'jpoStairCan', sh => {
      sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          vec3 _jsN = normalize(normal);
          float _jsFr = pow(1.0 - max(dot(abs(_jsN), normalize(vViewPosition)), 0.0), 3.0);
          totalEmissiveRadiance += mix(uSkyHorCol, uSkyZenCol, 0.48) * (1.0 - uNight * 0.72) * _jsFr * 0.36;
        }`);
    });
    const gSc = mergeGeometries(JPO_SCAN); attachCpuDropOnUpload(gSc, false);
    const m = new THREE.Mesh(gSc, canStairMat); m.castShadow = true; m.receiveShadow = true; scene.add(m);
    JPO_SCAN.forEach(x => x.dispose()); JPO_SCAN.length = 0;
  }
  if (JPO_SLED.length) {
    const ledLiftMat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, emissive: 0xffffff, emissiveIntensity: 0.02 }), 'jpoLiftLed', sh => {
      sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * (0.05 + 1.85 * smoothstep(0.05, 0.65, uNight));');
    });
    const gSl = mergeGeometries(JPO_SLED); attachCpuDropOnUpload(gSl, false);
    scene.add(new THREE.Mesh(gSl, ledLiftMat));
    JPO_SLED.forEach(x => x.dispose()); JPO_SLED.length = 0;
  }
  /* ---- 3,4) trotoar & busway (SMART JUNCTION-AWARE SEPARATOR ENGINE SE-JAKARTA!) ---- */
  const SIGNC = [[0.85, 0.12, 0.1], [0.1, 0.3, 0.72], [0.95, 0.78, 0.1]];
  /* Indeks spasial pemutus separator busway (O(1) grid 24m integer-key untuk lampu merah, zebra cross, halte, & persimpangan!) */
  const _BSG = new Map(), _BXG = new Map(), _BHG = new Map(), _BSC = 24;
  const _putPtG = (map, x, z, val) => { const k = _sk(Math.floor(x / _BSC), Math.floor(z / _BSC)); let a = map.get(k); if (!a) { a = []; map.set(k, a); } a.push(val); };
  { const sd = DX.sig?.d || []; for (let i = 0; i < sd.length; i += 2) _putPtG(_BSG, sd[i] * Qd, sd[i + 1] * Qd, [sd[i] * Qd, sd[i + 1] * Qd]); }
  for (const a of (DX.xw?.d || [])) {
    const p = pts2(a);
    for (let i = 0; i < p.length - 1; i++) {
      const seg = [p[i][0], p[i][1], p[i + 1][0], p[i + 1][1]];
      for (let gx = Math.floor((Math.min(seg[0], seg[2]) - 5) / _BSC); gx <= Math.floor((Math.max(seg[0], seg[2]) + 5) / _BSC); gx++)
        for (let gz = Math.floor((Math.min(seg[1], seg[3]) - 5) / _BSC); gz <= Math.floor((Math.max(seg[1], seg[3]) + 5) / _BSC); gz++) {
          const k = _sk(gx, gz); let b = _BXG.get(k); if (!b) { b = []; _BXG.set(k, b); } b.push(seg);
        }
    }
  }
  for (const st of STOPS) _putPtG(_BHG, st.x, st.z, st);
  const BUS_HALTES = [];
  for (const h of HALTE_OSM) if (h.rings?.[0]) BUS_HALTES.push(h.rings[0]);
  const cutBusSep = (px, pz, selfRi, btx, btz) => {
    if (px > -795 && px < -690 && pz > -1835 && pz < -1720) return true;
    const gx = Math.floor(px / _BSC), gz = Math.floor(pz / _BSC);
    for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) {
      const k = _sk(gx + ox, gz + oz);
      const sg = _BSG.get(k);
      if (sg) for (let i = 0; i < sg.length; i++) if (Math.hypot(sg[i][0] - px, sg[i][1] - pz) < 13.5) return true;
      const stA = _BHG.get(k);
      if (stA) for (let i = 0; i < stA.length; i++) if (Math.hypot(stA[i].x - px, stA[i].z - pz) < 14) return true;
    }
    const xwA = _BXG.get(_sk(gx, gz));
    if (xwA) for (let i = 0; i < xwA.length; i++) {
      const [ax, az, bx, bz] = xwA[i], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, u = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
      if (Math.hypot(ax + dx * u - px, az + dz * u - pz) < 4.5) return true;
    }
    for (let i = 0; i < BUS_HALTES.length; i++) if (inRing(px, pz, BUS_HALTES[i])) return true;
    const cx0 = Math.floor(px / RSC), cz0 = Math.floor(pz / RSC);
    for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) {
      const sArr = rshGet(cx0 + ox, cz0 + oz);
      if (!sArr) continue;
      for (let i = 0; i < sArr.length; i++) {
        const s = sArr[i];
        if (s[5] === selfRi || s[6] > 1.2) continue;
        const dx = s[11], dz = s[12], invL2 = s[13], len = Math.sqrt(dx * dx + dz * dz) || 1;
        let u = ((px - s[0]) * dx + (pz - s[1]) * dz) * invL2;
        if (u < 0) u = 0; else if (u > 1) u = 1;
        const d = Math.hypot(s[0] + dx * u - px, s[1] + dz * u - pz);
        const crossAng = Math.abs((btx * dx + btz * dz) / len);
        if (crossAng < 0.84 && d < s[4] + 4.5) return true;
        if (d < s[4] + 0.15) return true;
      }
    }
    return false;
  };
  /* Indeks spasial lahan parkir OSM (t==='pa') & koridor modern bebas tiang/gapura kampung */
  const PA_AREAS = [], PA_G = new Map(), PA_C = 48;
  for (const r of REC.a) {
    if (r.t !== 'pa' || !r.r || !r.r[0]) continue;
    const rg = orient(r.r.map(pts2))[0];
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let k = 0; k < rg.length; k++) { const x = rg[k][0], z = rg[k][1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    const entry = { r, rg, x0, x1, z0, z1 };
    PA_AREAS.push(entry);
    for (let gx = Math.floor((x0 - 4) / PA_C); gx <= Math.floor((x1 + 4) / PA_C); gx++)
      for (let gz = Math.floor((z0 - 4) / PA_C); gz <= Math.floor((z1 + 4) / PA_C); gz++) {
        const k = _sk(gx, gz); let a = PA_G.get(k); if (!a) { a = []; PA_G.set(k, a); } a.push(entry);
      }
  }
  const inParkingArea = (x, z, authoredOnly = false) => {
    const arr = PA_G.get(_sk(Math.floor(x / PA_C), Math.floor(z / PA_C)));
    if (!arr) return false;
    for (let i = 0; i < arr.length; i++) {
      const p = arr[i];
      if (authoredOnly && !SCBD_COURTS[p.r.id] && !isGbkSouthLot(p.r.id) && !isPaninLot(p.r.id) && p.r.id!==WISMA_LOT && p.r.id!==IRTI_PARKING) continue;
      if (x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1 && inRing(x, z, p.rg)) return true;
    }
    return false;
  };
  /* Koridor protokol modern & kawasan hunian elit (Thamrin-Sudirman-SCBD, Senayan-DPR, Menteng, Kebayoran Baru/Pakubuwono/Senopati, Patra Kuningan):
     steril dari gapura RW, pos kamling, tenda PKL acak, & tiang kabel kampung! */
  const isModernCivicCorridor = (x, z) =>
    (x >= -2680 && x <= -1180 && z >= 2920 && z <= 5120) ||
    (x >= -3470 && x <= -2680 && z >= 4380 && z <= 4985) ||
    (x >= -1550 && x <= -420 && z >= 1200 && z <= 3950) ||
    (x >= -3405 && x <= -2570 && z >= 2535 && z <= 3155); // Kompleks Parlemen DPR/MPR/DPD RI
  const isFormalDistrictAt = (x, z) => {
    if (isModernCivicCorridor(x, z)) return true;
    const d = resolveJakartaDistrict(x, z, ctx.state.ZONEAT(x, z));
    return d === 'cbd_core' || isEliteResidentialDistrict(d);
  };

  /* Unified O(1) spatial exclusion index honoring BOTH legacy `[x0, x1, z0, z1]` tuples AND
     `registerParcelExclusion` `{ x0, x1, z0, z1, cx, cz, hx, hz, ang, tag }` OBB records PLUS
     pre-indexed commercial & ruko forecourt aprons from `ctx.PARCEL_STORE` */
  const _STERILE_G = new Map(), _ST_C = 32;
  const _sterileEntries = [];
  const _indexSterile = (x0, x1, z0, z1, cx = 0, cz = 0, hx = 0, hz = 0, cosA = 1, sinA = 0, isObb = false) => {
    if (!Number.isFinite(x0) || !Number.isFinite(x1) || !Number.isFinite(z0) || !Number.isFinite(z1)) return;
    const a0 = Math.min(x0, x1), a1 = Math.max(x0, x1), b0 = Math.min(z0, z1), b1 = Math.max(z0, z1);
    const rec = { x0: a0, x1: a1, z0: b0, z1: b1, cx, cz, hx, hz, cosA, sinA, isObb };
    _sterileEntries.push(rec);
    const gx0 = Math.floor((a0 - 2) / _ST_C), gx1 = Math.floor((a1 + 2) / _ST_C);
    const gz0 = Math.floor((b0 - 2) / _ST_C), gz1 = Math.floor((b1 + 2) / _ST_C);
    for (let gx = gx0; gx <= gx1; gx++) for (let gz = gz0; gz <= gz1; gz++) {
      const k = _sk(gx, gz);
      let arr = _STERILE_G.get(k);
      if (!arr) { arr = []; _STERILE_G.set(k, arr); }
      arr.push(rec);
    }
  };
  // Reserve the actual signed mouth, not the opposite pavement. A prop
  // emitted from an adjoining way must also respect these approaches.
  for (const rd of gunawarmanWays.concat(senopatiShops)) for (const side of [-1,1]) {
    const hz = gunawarmanSection(rd.r)==='lane' ? .69 : 1.3;
    for (const [a,b] of senopatiCuts(rd,side,true) ?? gunawarmanCuts(rd,side,true) ?? []) {
      const [x,z,tx,tz] = rd.pl.at((a+b)/2), d=side*(rd.r.w/2+hz);
      const cx=x+tz*d, cz=z-tx*d, hx=(b-a)/2+.1;
      const rx=hx*Math.abs(tx)+hz*Math.abs(tz), rz=hx*Math.abs(tz)+hz*Math.abs(tx);
      _indexSterile(cx-rx,cx+rx,cz-rz,cz+rz,cx,cz,hx,hz,tx,-tz,true);
    }
  }
  for (const rc of (ctx.CUSTOM_STERILE_RECTS || [])) {
    if (Array.isArray(rc) && rc.length >= 4) {
      _indexSterile(rc[0], rc[1], rc[2], rc[3]);
    } else if (rc && typeof rc === 'object') {
      const hasObb = Number.isFinite(rc.cx) && Number.isFinite(rc.cz) && rc.hx > 0 && rc.hz > 0;
      const ang = rc.ang || 0;
      _indexSterile(rc.x0, rc.x1, rc.z0, rc.z1, rc.cx || 0, rc.cz || 0, rc.hx || 0, rc.hz || 0, Math.cos(ang), Math.sin(ang), hasObb);
    }
  }
  if (ctx.PARCEL_STORE && MODB?.length) {
    const _tmpP = {}, _strips = [];
    for (let bi = 0; bi < MODB.length; bi++) {
      const B = MODB[bi];
      if (!B || B.mh > 0.5 || !B.ring || B.ring.length < 3) continue;
      const pr = ctx.PARCEL_STORE.readInto(B.r?.id, _tmpP);
      if (!pr) continue;
      // Reserve front aprons, corner side-streets, AND standalone public side yards deterministically at boot!
      parcelSterileStrips(B.ring, B.typ, pr, _strips);
      for (let si = 0; si < _strips.length; si++) {
        const st = _strips[si];
        const cx = st.ax + st.tx * st.l * 0.5 + st.nx * st.depth * 0.5;
        const cz = st.az + st.tz * st.l * 0.5 + st.nz * st.depth * 0.5;
        const hx = st.l * 0.5 + 0.25, hz = st.depth * 0.5 + 0.25;
        const ang = Math.atan2(st.nx, st.nz);
        const cosA = Math.cos(ang), sinA = Math.sin(ang);
        const rx = hx * Math.abs(cosA) + hz * Math.abs(sinA);
        const rz = hx * Math.abs(sinA) + hz * Math.abs(cosA);
        _indexSterile(cx - rx, cx + rx, cz - rz, cz + rz, cx, cz, hx, hz, cosA, sinA, true);
        // Protect vehicular driveway curb-cut across public sidewalk band so parked cars/benches don't block gates!
        if (!st.sec && pr.frontAccess === FRONT_ACCESS.VEHICLE && pr.ownsFullApron && st.l >= 7.0 && pr.publicStripM > 0.5) {
          const cutHalfW = Math.min(2.3, st.l * 0.22);
          const cutD = Math.min(2.4, pr.publicStripM + 0.35);
          const dcx = st.ax + st.tx * st.l * 0.5 + st.nx * (st.depth + cutD * 0.5);
          const dcz = st.az + st.tz * st.l * 0.5 + st.nz * (st.depth + cutD * 0.5);
          const drx = cutHalfW * Math.abs(cosA) + (cutD * 0.5) * Math.abs(sinA);
          const drz = cutHalfW * Math.abs(sinA) + (cutD * 0.5) * Math.abs(cosA);
          _indexSterile(dcx - drx, dcx + drx, dcz - drz, dcz + drz, dcx, dcz, cutHalfW, cutD * 0.5, cosA, sinA, true);
        }
      }
    }
  }
  const inCustomSterile = (x, z, pad = 0) => {
    if (onSugbkPaving(x,z) || pacificArrivalReserve(x, z, pad) || ctx.sudirmanFrontage?.reserved(x,z,pad) || ctx.thamrinFrontage?.reserved(x,z,pad) || ctx.thamrinFrontage?.onPath?.(x,z,pad)) return true;
    const arr = _STERILE_G.get(_sk(Math.floor(x / _ST_C), Math.floor(z / _ST_C)));
    if (!arr) return false;
    for (let i = 0; i < arr.length; i++) {
      const r = arr[i];
      if (x < r.x0 - pad || x > r.x1 + pad || z < r.z0 - pad || z > r.z1 + pad) continue;
      if (!r.isObb) return true;
      const dx = x - r.cx, dz = z - r.cz;
      const lx = dx * r.cosA - dz * r.sinA;
      const lz = dx * r.sinA + dz * r.cosA;
      if (Math.abs(lx) <= r.hx + pad && Math.abs(lz) <= r.hz + pad) return true;
    }
    return false;
  };

  /* Spatial index of JKP3 civic institutions (48m cells) for context-triggered Dishub rambu, ZOSS, & junction protection */
  const _CIVIC_G = new Map(), _CV_C = 48;
  if (ctx.PARCEL_STORE && MODB?.length) {
    const _tmpC = { civicKind: 0 };
    for (let bi = 0; bi < MODB.length; bi++) {
      const B = MODB[bi];
      if (!B || !B.c) continue;
      const pr = ctx.PARCEL_STORE.readInto(B.r?.id, _tmpC);
      const ck = pr?.civicKind || 0;
      if (!ck || ck === CIVIC_KIND.MINIMARKET || ck === CIVIC_KIND.BANK) continue;
      if (ck === CIVIC_KIND.MASJID && (B.A || 0) < 200) continue;
      const gk = _sk(Math.floor(B.c[0] / _CV_C), Math.floor(B.c[1] / _CV_C));
      let arr = _CIVIC_G.get(gk);
      if (!arr) { arr = []; _CIVIC_G.set(gk, arr); }
      arr.push([B.c[0], B.c[1], ck]);
    }
  }
  const civicNear = (x, z, rad = 50) => {
    const gx0 = Math.floor(x / _CV_C), gz0 = Math.floor(z / _CV_C);
    const r2 = rad * rad;
    let bestCk = 0, bestD2 = r2;
    for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) {
      const arr = _CIVIC_G.get(_sk(gx0 + ox, gz0 + oz));
      if (!arr) continue;
      for (let i = 0; i < arr.length; i++) {
        const dx = arr[i][0] - x, dz = arr[i][1] - z, d2 = dx * dx + dz * dz;
        if (d2 < bestD2) { bestD2 = d2; bestCk = arr[i][2]; }
      }
    }
    return bestCk;
  };
  const _osmNameplates = [];
  let priorityLamps=0;
  const _osmRppjSigns = [];
  const _osmRambuSigns = [];
  const _plateGrid = new Map();
  const nearPlate = (x, z, minDist = 34) => {
    const gx = Math.floor(x / 40), gz = Math.floor(z / 40), m2 = minDist * minDist;
    for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) {
      const arr = _plateGrid.get(_sk(gx + ox, gz + oz));
      if (!arr) continue;
      for (let i = 0; i < arr.length; i++) {
        const dx = arr[i][0] - x, dz = arr[i][1] - z;
        if (dx * dx + dz * dz < m2) return true;
      }
    }
    return false;
  };
  const markPlate = (x, z) => {
    const k = _sk(Math.floor(x / 40), Math.floor(z / 40));
    let arr = _plateGrid.get(k);
    if (!arr) { arr = []; _plateGrid.set(k, arr); }
    arr.push([x, z]);
  };

  for (let rdIdx = 0; rdIdx < ROADS.length; rdIdx++) {
    if ((rdIdx & 127) === 0) await maybeYield();
    const rd = ROADS[rdIdx], r = rd.r, pl = rd.pl, L = pl.L, w = r.w;
    const isArchBus = r.c === 'busway' && r.bk === 'arch';
    if ((r.y && !isArchBus) || r.underpass || r.id === TOMANG_UP_GORE_ID) continue;
    const side = SIDEWALK.has(r.c), isTrunk = r.c === 'trunk' || r.c === 'trunk_link', main = /primary|secondary|trunk/.test(r.c), bus = r.c === 'busway', seed = idNum(r.id) % 9973;
    if (bus) {
      /* Segmen busway pendek belokan simpang (<22 m) & tepi Underpass Tomang: tanpa separator (dibatasi dinding penahan beton underpass!) */
      if (L < 22 || r.id === TOMANG_UP_BUSWAY_ID) continue;
      const sPad = isArchBus ? 1.5 : 6.5;
      for (let s = sPad; s < L - sPad; s += 1.45) {
        const [x, z, tx, tz] = pl.at(s), a = Math.atan2(-tz, tx);
        const yCurb = (isArchBus && rd.yfn) ? rd.yfn(s) : rd.y0;
        for (const sd of [-1, 1]) {
          const px = x + tz * sd * (w / 2 + 0.14), pz = z - tx * sd * (w / 2 + 0.14);
          // Railings and boarding nosings own the *inside* station edge.
          if (platformEdge(r.id,sd,pz) || ctx.thamrinFrontage?.crossing?.(px,pz,.72)) continue;
          if (openPemudaBusway(r.id,px,pz)) continue; // keep the whole weaving zone open
          if (px > -3222.4 && px < -3210.6 && pz > 5502 && pz < 5630) continue;
          if (px > -785 && px < -692 && pz > -1822 && pz < -1732) continue; // Keep Simpang Harmoni open junction clear of busway separator islands
          if ((!isArchBus || yCurb < rd.y0 + 0.5) && cutBusSep(px, pz, rdIdx, tx, tz)) continue;
          const c = Math.round(s / 1.45) % 2 ? [0.92, 0.76, 0.12] : [0.14, 0.14, 0.15];
          add('sep', px, yCurb, pz, a, 1.25, 0.18, 0.24, c);
        }
      }
      continue;
    }
    // The Gunawarman verge builder owns its drainage, kerbside planting
    // and collector lighting. Scatter here used to reoccupy the tactile
    // strip and every signed driveway downstream of the kerb pass.
    if (!DRIVE.has(r.c) || gunawarmanSection(r) || melatiAvenue(r) || melatiCourt(r)) continue;
    for (let s = 6; s < L - 6; s += 15) for (const sd of [-1, 1]) { const [x, z, tx, tz] = pl.at(s), a = Math.atan2(-tz, tx), o = w / 2 - 0.35; if (roadNear(x + tz * sd * (o + 1.5), z - tx * sd * (o + 1.5), rd.ri ?? -2, 0.2)) continue;
      if (ctx.sudirmanFrontage?.cuts.get(r.id)?.some(([a,b])=>s>a-.45 && s<b+.45)) continue;
      if (ctx.pacificRoadEdges?.cuts.get(r.id)?.some(([a,b,both]) => both && s > a - .45 && s < b + .45)) continue;
      if (ctx.thamrinFrontage?.reserved(x + tz * sd * o, z - tx * sd * o, .54)) continue;
      add('grate', x + tz * sd * o, rd.y0 - 0.02, z - tx * sd * o, a, 0.9, 0.05, 0.45, [0.12, 0.12, 0.13]); }
    if (!side && !isTrunk) continue;
    // This pass uses (+tz,-tx), the reverse of the landmark frames. Keep
    // the public path, shelter approach and split free of random blockers.
    const park = hasParkWalk(r.id) && !r.y && r.o === 1;
    const equity = r.id === EQUITY_WAY && ctx.scbdParkCrossing;
    if (equity) {
      for (const {x,z,ang} of crossingPlates(equity)) {
        if (roadNear(x,z,-1,0.36) || inBld(x,z,0.6)) continue;
        add('sign', x, 0.205, z, ang, 1, 1, 1, [0.76, 0.78, 0.80]);
        _osmRambuSigns.push({x,y:0.205,z,ang,slot:RAMBU_SLOT.ZEBRA_CROSS});
      }
    }
    if (side) {
      for (let s = 2; s < L - 2; s += 4.1) for (const sd of [-1, 1]) { const [x, z, tx, tz] = pl.at(s), a = Math.atan2(-tz, tx), o = w / 2 + 1.75, px = x + tz * sd * o, pz = z - tx * sd * o; // tutup saluran
        if ((px > -785 && px < -692 && pz > -1822 && pz < -1732) || roadNear(px, pz, -1, -0.2)) continue;
        if (ctx.thamrinFrontage?.reserved(px,pz,2) || ctx.thamrinFrontage?.onPath?.(px,pz,.45)) continue;
        add('grate', px, 0.205, pz, a, 3.95, 0.05, 0.55, [0.6, 0.59, 0.56]); }
    }
    if (main) {
      for (let s = 3; s < L - 3; s += isTrunk ? 4.2 : 2.6) for (const sd of [-1, 1]) {
        if ((equity && s < 4.2) || (park && sd === -1 && pl.at(s)[1] < 4990)) continue;
        if (h1(seed + Math.floor(s / 40) * 7 + sd) > (isTrunk ? 0.42 : 0.55)) continue;
        const [x, z, tx, tz] = pl.at(s), o = w / 2 + (isTrunk ? 0.95 : 0.35), px = x + tz * sd * o, pz = z - tx * sd * o;
        if (!roadNear(px, pz, rdIdx, isTrunk ? 0.55 : 0.05) && !railNear(px, pz, 5.2) && !inBld(px, pz, 0.6) && !inCustomSterile(px, pz, 0.25)) add('bollard', px, 0.205, pz, 0, 1, 1, 1, [0.78, 0.79, 0.8]);
      }
      /* Jalur hijau & pot planter tepi koridor protokol (Gatot Subroto, Gerbang Pemuda, Sudirman, Thamrin, Rasuna Said!) */
      for (let s = 8 + h1(seed * 1.7) * 10; s < L - 8; s += 18) for (const sd of [-1, 1]) {
        const [x, z, tx, tz] = pl.at(s), a = Math.atan2(-tz, tx), o = w / 2 + (isTrunk ? 2.8 : 2.2), px = x + tz * sd * o, pz = z - tx * sd * o;
        if ((park && sd === -1 && z < 4990) || isThamrinPromenade(r,px,pz)) continue;
        if (roadNear(px, pz, rdIdx, 2.2) || railNear(px, pz, 6.2) || inBld(px, pz, 1.1) || inParkingArea(px, pz) || inCustomSterile(px, pz, 0.35) || fastNearStop(px, pz, 9.0, 11.0) || window.__elevDeckAt?.(px, pz, 6.0)) continue;
        const qP = h1(seed + s * 0.29 + sd * 3.1);
        if (qP < 0.55) {
          add('planter', px, 0.20, pz, a, 1.25, 0.95, 1.0, [0.78, 0.77, 0.73]);
          add('shrub', px, 0.52, pz, a + qP * 3, 1.15, 0.82, 1.05, qP < 0.14 ? [0.78, 0.22, 0.44] : [0.16 + qP * 0.12, 0.42 + qP * 0.14, 0.15]);
        } else if (qP < 0.82) {
          add('shrub', px, 0.14, pz, qP * 6.28, 1.45, 0.88, 1.35, [0.15 + qP * 0.08, 0.38 + qP * 0.10, 0.14]);
        }
      }
    }
    for (let s = 25 + h1(seed) * 26; s < L - 10; s += main ? 52 : 95) for (const sd of [-1, 1]) {
      const [x, z, tx, tz] = pl.at(s), a = Math.atan2(-tz, tx), promenade = isThamrinPromenade(r,x,z);
      // Keep poles off the Theresia centre walk. Match the curb-side band of the promenade.
      const o = w / 2 + (promenade || theresiaEdge(r.id,x,z) ? .48 : isTrunk ? 2.1 : 1.25), px = x + tz * sd * o, pz = z - tx * sd * o, q = h1(seed + s * 0.13 + sd);
      if (park && sd === -1 && z < 4990) continue;
      if (roadNear(px, pz, rdIdx, isTrunk ? 0.8 : 0.1) || railNear(px, pz, 6.2) || inBld(px, pz, 0.9) || inCustomSterile(px, pz, 0.45) || window.__elevDeckAt?.(px, pz, 2.5)) continue;
      const nearCk = civicNear(px, pz, 52);
      const nearRl = railNear(px, pz, 34);
      const nearSt = fastNearStop(px, pz, 20, 24);
      if (nearCk || nearRl || nearSt || (main && q >= 0.35 && q < 0.58)) {
        // Context-triggered authentic Indonesian Dishub traffic sign facing oncoming Indonesian LHD lane!
        const dirSign = sd > 0 ? 1 : -1;
        const vx = tx * dirSign, vz = tz * dirSign;
        const signYaw = Math.atan2(-vx, -vz);
        const slot = selectRambuKindForRoadPoint({ nearCivicKind: nearCk, nearRail: nearRl, nearStop: nearSt, isArterial: main, nearJunction: false });
        add('sign', px, 0.205, pz, signYaw, 1, 1, 1, [0.76, 0.78, 0.80]);
        _osmRambuSigns.push({ x: px, y: 0.205, z: pz, ang: signYaw, slot });
        // Red ZOSS (Zona Selamat Sekolah) carriageway strip strictly on collector/arterial roads beside real OSM schools (never narrow residential alleys!)
        if (slot === RAMBU_SLOT.SEKOLAH && sd === 1 && !isTrunk && (r.c === 'secondary' || r.c === 'tertiary') && L >= 45 && w >= 6.0 && w <= 11.5) {
          const zLen = Math.min(11.0, L * 0.22);
          const zWid = Math.max(3.6, w - 1.4);
          add('sep', x, rd.y0 + 0.015, z, a, zLen, 0.014, zWid, [0.54, 0.17, 0.15]);
          add('sep', x - tx * (zLen * 0.5 + 0.22), rd.y0 + 0.018, z - tz * (zLen * 0.5 + 0.22), a, 0.36, 0.014, zWid, [0.88, 0.88, 0.86]);
          add('sep', x + tx * (zLen * 0.5 + 0.22), rd.y0 + 0.018, z + tz * (zLen * 0.5 + 0.22), a, 0.36, 0.014, zWid, [0.88, 0.88, 0.86]);
        }
      } else if (!promenade && main && q < 0.32 && !inBld(px, pz, 1.5)) {
        add('bench', px, 0.205, pz, a + (sd > 0 ? Math.PI : 0), 1, 1, 1, [0.55, 0.4, 0.26]);
        add('bin', px + tx * 1.85, 0.205, pz + tz * 1.85, a, 1, 1, 1, [1, 1, 1]);
      } else if (!promenade && main && q < 0.70) {
        add('bin', px, 0.205, pz, a, 1, 1, 1, [1, 1, 1]);
      }
    }
    // Real OSM DKI Plang Nama Jalan ONLY on genuinely named streets (`r.n`) at clean street entries (zero blank green plates!)
    if ((side || main) && r.n && L >= 28) {
      for (const e of [0, 1]) {
        const s = e ? L - 5.0 : 5.0;
        const [x, z, tx, tz] = pl.at(s), o = w / 2 + (isThamrinPromenade(r,x,z) ? .46 : 1.55), nxP = x + tz * o, nzP = z - tx * o;
        if (railNear(nxP, nzP, 5.5) || roadNear(nxP, nzP, rdIdx, 0.25) || inBld(nxP, nzP, 0.8) || inCustomSterile(nxP, nzP, 0.35) || window.__elevDeckAt?.(nxP, nzP, 2.5) || nearPlate(nxP, nzP, 38)) continue;
        const pYaw = Math.atan2(-tz, tx);
        add('nameplate', nxP, 0.205, nzP, pYaw, 1, 1, 1, [1, 1, 1]);
        _osmNameplates.push({ x: nxP, y: 0.205, z: nzP, ang: pYaw, label: r.n });
        markPlate(nxP, nzP);
      }
    } }
  _sfMark('jpoAndSidewalks');

  /* ---- 5) lahan kosong: grid okupansi 5 m ---- */
  const G = 5, NX = Math.ceil(SW / G), NZ = Math.ceil(SD / G), OC = new Uint8Array(NX * NZ), ix = x => Math.floor((x - SX0) / G), iz = z => Math.floor((z - SZ0) / G);
  const mark = (x, z, v = 1) => { const i = ix(x), j = iz(z); if (i >= 0 && j >= 0 && i < NX && j < NZ) OC[j * NX + i] = Math.max(OC[j * NX + i], v); };
  const fillRing = (ring, v, bb) => {
    let x0, x1, z0, z1;
    if (bb) { [x0, z0, x1, z1] = bb; }
    else { x0 = 1e9; x1 = -1e9; z0 = 1e9; z1 = -1e9; for (let k = 0; k < ring.length; k++) { const x = ring[k][0], z = ring[k][1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; } }
    const i0 = Math.max(0, ix(x0)), i1 = Math.min(NX - 1, ix(x1)), j0 = Math.max(0, iz(z0)), j1 = Math.min(NZ - 1, iz(z1));
    /* Fast path untuk rumah/ruko kecil (<= 11m): langsung tandai sel bbox (nol 5x inRing pada 80rb bangunan kecil!) */
    if (x1 - x0 <= 11 && z1 - z0 <= 11) {
      for (let j = j0; j <= j1; j++) { const ro = j * NX; for (let i = i0; i <= i1; i++) if (OC[ro + i] < v) OC[ro + i] = v; }
      return;
    }
    const exact5 = v === 2;
    for (let j = j0; j <= j1; j++) {
      const ro = j * NX, cz = SZ0 + (j + 0.5) * G;
      for (let i = i0; i <= i1; i++) {
        if (OC[ro + i] >= v) continue;
        const cx = SX0 + (i + 0.5) * G;
        if (exact5
          ? (inRing(cx, cz, ring) || inRing(cx - 2, cz - 2, ring) || inRing(cx + 2, cz + 2, ring) || inRing(cx - 2, cz + 2, ring) || inRing(cx + 2, cz - 2, ring))
          : inRing(cx, cz, ring)) {
          OC[ro + i] = v;
        }
      }
    }
  };
  /* Flat 20m spatial grids + 5x5 coarse bitmasks (BTY_NEAR & ART_NEAR) -> eliminates ~84M string allocs & ~200M wasted hypot() calls! */
  const _bGX0 = Math.floor((SX0 - 80) / 20), _bGZ0 = Math.floor((SZ0 - 80) / 20);
  const _bNX = Math.ceil((SW + 160) / 20) + 2, _bNZ = Math.ceil((SD + 160) / 20) + 2;
  const BTY_ARR = new Array(_bNX * _bNZ);
  const BTY_NEAR = new Uint8Array(_bNX * _bNZ);
  const ART_NEAR = new Uint8Array(_bNX * _bNZ);
  for (let bi = 0; bi < MODB.length; bi++) {
    if ((bi & 511) === 0) await maybeYield();
    const B = MODB[bi];
    B._rHalf = Math.sqrt(B.A) * 0.5;
    fillRing(B.ring, 2, B.r?._bb);
    const gx = Math.floor(B.c[0] / 20) - _bGX0, gz = Math.floor(B.c[1] / 20) - _bGZ0;
    if (gx >= 0 && gx < _bNX && gz >= 0 && gz < _bNZ) {
      const slot = gz * _bNX + gx;
      let arr = BTY_ARR[slot]; if (!arr) { arr = []; BTY_ARR[slot] = arr; }
      arr.push(B);
      const z0 = gz - 2 < 0 ? 0 : gz - 2, z1 = gz + 2 >= _bNZ ? _bNZ - 1 : gz + 2;
      const x0 = gx - 2 < 0 ? 0 : gx - 2, x1 = gx + 2 >= _bNX ? _bNX - 1 : gx + 2;
      for (let nz = z0; nz <= z1; nz++) {
        const nr = nz * _bNX;
        for (let nx = x0; nx <= x1; nx++) BTY_NEAR[nr + nx] = 1;
      }
    }
  }
  for (let ri = 0; ri < ROADS.length; ri++) {
    if ((ri & 511) === 0) await maybeYield();
    const rd = ROADS[ri], rc = rd.r.c || '';
    if ((rd.y0 + (rd.r.y || 0)) > 1.6 || !/^(motorway|trunk|primary)/.test(rc)) continue;
    const p = rd.pl.p, padA = rd.r.w * 0.5 + 26;
    for (let k = 0; k < p.length - 1; k++) {
      const ax = p[k][0], az = p[k][1], bx = p[k + 1][0], bz = p[k + 1][1];
      const gx0 = Math.max(0, Math.floor((Math.min(ax, bx) - padA) / 20) - _bGX0);
      const gx1 = Math.min(_bNX - 1, Math.floor((Math.max(ax, bx) + padA) / 20) - _bGX0);
      const gz0 = Math.max(0, Math.floor((Math.min(az, bz) - padA) / 20) - _bGZ0);
      const gz1 = Math.min(_bNZ - 1, Math.floor((Math.max(az, bz) + padA) / 20) - _bGZ0);
      for (let gz = gz0; gz <= gz1; gz++) {
        const row = gz * _bNX;
        for (let gx = gx0; gx <= gx1; gx++) ART_NEAR[row + gx] = 1;
      }
    }
  }
  for (const r of REC.b) if (r.lm || r.hp || r.mon) fillRing(r._ring || orient(r.r.map(pts2))[0], 2, r._bb);
  /* Sterilkan langsung rect landmark non-OSM & parcel komersial (`CUSTOM_STERILE_RECTS` tuple + OBB object!) */
  for (let si = 0; si < _sterileEntries.length; si++) {
    const r = _sterileEntries[si];
    for (let x = r.x0; x <= r.x1; x += G) {
      for (let z = r.z0; z <= r.z1; z += G) {
        if (!r.isObb || inCustomSterile(x, z, 0.5)) mark(x, z, 4);
      }
    }
    mark((r.x0 + r.x1) * 0.5, (r.z0 + r.z1) * 0.5, 4);
  }
  for (const r of REC.a) fillRing(orient(r.r.map(pts2))[0], 3);
  if (ctx.state.HIREC) fillRing(orient(ctx.state.HIREC.r.map(pts2))[0], 3);
  for (const h of HALTE_OSM) fillRing(h.rings[0], 4);
  for (const L of LENGGANG) fillRing(L.rings[0], 4);
  if (ctx.state.MONAS) { const [mx, mz] = ctx.state.MONAS.c;
    const fillBox = (x0, x1, z0, z1) => { for (let x = x0; x <= x1; x += G) for (let z = z0; z <= z1; z += G) mark(x, z, 4); };
    fillBox(mx - 78, mx + 78, mz - 78, mz + 78); fillBox(mx - 12, mx + 12, mz - 266, mz + 266); fillBox(mx - 266, mx + 266, mz - 12, mz + 12); }
  fillRing(orient([ISTANA_BOUND])[0], 4); // sterilkan seluruh Kompleks Istana Kepresidenan dari mobil/semak/properti generik acak
  fillRing(orient([MA_BOUND])[0], 4); // sterilkan Kompleks Mahkamah Agung RI dari semak/mobil acak
  /* Sterilkan koridor Tol Jakarta–Merak / Kali Grogol / Tanjung Duren Selatan dari tenda & mobil acak di lahan kosong! */
  for (let x = -4450; x <= -3840; x += G) for (let z = -205; z <= 225; z += G) mark(x, z, 3);
  /* Sterilkan Simpang Susun Tomang, Taman Sudut NE, & koridor Underpass Tomang dari parkir liar/tenda PKL generik! */
  for (let x = -3605; x <= -3340; x += G) for (let z = -545; z <= -385; z += G) mark(x, z, 4);
  for (const [a, b] of JPO_CLEAR) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let s = 0; s <= l; s += 2) { const t = l ? s / l : 0; mark(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 4); } }
  for (let riO = 0; riO < ROADS.length; riO++) {
    if ((riO & 127) === 0) await maybeYield();
    const rd = ROADS[riO];
    const hw = rd.r.w / 2 + (SIDEWALK.has(rd.r.c) && !rd.r.y ? 3.2 : 1.4); if (rd.r.y && rd.yfn(rd.pl.L / 2) > 4) continue;
    for (let s = 0; s <= rd.pl.L; s += 3.5) { const [x, z, tx, tz] = rd.pl.at(s); for (let o = -hw; o <= hw; o += 3.5) mark(x + tz * o, z - tx * o, 4); } }
  await maybeYield();
  for (const R of RAILPL) for (let s = 0; s <= R.pl.L; s += 3.5) { const [x, z, tx, tz] = R.pl.at(s); for (let o = -6; o <= 6; o += 3.5) mark(x + tz * o, z - tx * o, 4); }
  const WAT = new Uint8Array(NX * NZ);
  for (let wi0 = 0; wi0 < REC.w.length; wi0++) { if ((wi0 & 31) === 0) await maybeYield(); const r = REC.w[wi0]; if (r.id === 'w330572240') continue; const p = pts2(r.p), pl = new PL(p); for (let s = 0; s <= pl.L; s += 3.5) { const [x, z, tx, tz] = pl.at(s); for (let o = -(r.w || 6) / 2 - 2.4; o <= (r.w || 6) / 2 + 2.4; o += 3.0) { const wx = x + tz * o, wz = z - tx * o; mark(wx, wz, 4); const wi = ix(wx), wj = iz(wz); if (wi >= 0 && wj >= 0 && wi < NX && wj < NZ) WAT[wj * NX + wi] = 1; } } }
  const onWater = (x, z) => { const wi = ix(x), wj = iz(z); return wi >= 0 && wj >= 0 && wi < NX && wj < NZ && WAT[wj * NX + wi] === 1; };
  for (const [x, z] of TREES) mark(x, z, 1);
  const _nbOut = [null, 0];
  const near = (x, z, R) => {
    const gx0 = Math.max(0, Math.floor((x - R) / 20) - _bGX0), gx1 = Math.min(_bNX - 1, Math.floor((x + R) / 20) - _bGX0);
    const gz0 = Math.max(0, Math.floor((z - R) / 20) - _bGZ0), gz1 = Math.min(_bNZ - 1, Math.floor((z + R) / 20) - _bGZ0);
    let best = null, bd = R;
    for (let gz = gz0; gz <= gz1; gz++) {
      const row = gz * _bNX;
      for (let gx = gx0; gx <= gx1; gx++) {
        const arr = BTY_ARR[row + gx]; if (!arr) continue;
        for (let k = 0; k < arr.length; k++) {
          const B = arr[k], rh = B._rHalf, maxD = bd + rh;
          const dx = B.c[0] - x, dz = B.c[1] - z, d2 = dx * dx + dz * dz;
          if (d2 >= maxD * maxD) continue;
          const d = Math.sqrt(d2) - rh;
          if (d < bd) { bd = d; best = B; }
        }
      }
    }
    if (!best) return null;
    _nbOut[0] = best; _nbOut[1] = bd;
    return _nbOut;
  };
  let nEmpty = 0, nPocketTree = 0, nPocketBed = 0, _oct0 = performance.now();
  const POCKET_TREES = ['mahoni', 'ketapang', 'ketapang_tier', 'pisang', 'angsana', 'tabebuya', 'palem'], POCKET_BLOOM = [[0.78, 0.2, 0.44], [0.9, 0.66, 0.14], [0.86, 0.34, 0.14], [0.6, 0.32, 0.7]];
  const getObbA = B => (B._obbA !== undefined ? B._obbA : (B._obbA = -ARCH.obb(B.ring).a));
  const _lotStep = mUltraStr ? 3 : 2;
  for (let j = 0; j < NZ; j += _lotStep) {
    if ((j & 15) === 0) await maybeYield();
    const rowOff = j * NX, z = SZ0 + (j + 0.5) * G;
    const bz20 = Math.floor(z / 20) - _bGZ0;
    const bRow = (bz20 >= 0 && bz20 < _bNZ) ? bz20 * _bNX : -1;
    for (let i = 0; i < NX; i += _lotStep) {
      const oc = OC[rowOff + i];
      if (oc > 1) continue;
      nEmpty++;
      if (oc) continue; // sel berpohon: lewati sebelum near()/roadNear()/ARCH.obb()!
      const x = SX0 + (i + 0.5) * G;
      const bx20 = Math.floor(x / 20) - _bGX0;
      const bSlot = (bRow >= 0 && bx20 >= 0 && bx20 < _bNX) ? (bRow + bx20) : -1;
      const hasBty = bSlot >= 0 && BTY_NEAR[bSlot] !== 0;
      const hasArt = bSlot >= 0 && ART_NEAR[bSlot] !== 0;
      if (!hasBty && !hasArt) continue;
      const q = h1(i * 131.7 + j * 71.3), q2 = h1(i * 17.1 + j * 191.3);
      const nb = hasBty ? near(x, z, 32) : null;
      if (!nb) {
        if (!hasArt) continue;
        /* RUANG PUBLIK PULAU JALAN, KOLONG RAMP, & SEPADAN ARTERI:
           Dulu dilewati total (tanah gundul!) bila > 32 m dari gedung MODB! Sekarang khusus di sepadan
           arteri/simpang susun (motorway/trunk/primary) dipasang hamparan rumput taman (turf), semak
           tropis rapat + bougainvillea, & pot planter beton — nol menipiskan budget shrub kampung! */
        const rsArt = (!onWater(x, z) && !roadNear(x, z, -1, 2.0)) ? roadNear(x, z, -1, 22.0) : null;
        const artCls = rsArt ? (ROADS[rsArt[5]]?.r?.c || '') : '';
        if (rsArt && /^(motorway|trunk|primary)/.test(artCls)) {
          const patchN = Math.sin(x * 0.055) * Math.cos(z * 0.055) + 0.55 * Math.sin((x + z) * 0.038);
          /* Ground grass/verge rendering is owned seamlessly by ground.js height-lerp splatting (zero 5.15m square turf boxes!). */
          if (patchN > -0.10 && q < 0.78) {
            const nCl = q < 0.42 ? 2 : 1;
            for (let k = 0; k < nCl; k++) {
              const sx = x + (h1(q + k * 2.1) - 0.5) * 3.2, sz = z + (h1(q2 + k * 3.3) - 0.5) * 3.2;
              if (roadNear(sx, sz, -1, 1.8) || (roadIntel && roadIntel.isOnGroundCarriageway(sx, sz, 1.6)) || inBld(sx, sz, 1.0) || onWater(sx, sz) || (ctx.terrain && ctx.terrain.getHydroCarve(sx, sz) < -0.12)) continue;
              const isFlw = h1(sx * 0.31 + sz * 0.73) < 0.18;
              const colS = isFlw
                ? (q2 < 0.5 ? [0.78, 0.20, 0.44] : [0.90, 0.66, 0.14])
                : [0.14 + 0.10 * h1(q + k), 0.36 + 0.16 * h1(q2 + k), 0.12 + 0.05 * h1(q * 3 + k)];
              add('shrub', sx, 0.12, sz, (q + k) * 6.28, 1.55 + h1(q * 7 + k) * 1.15, 0.78 + h1(q * 5 + k) * 0.62, 1.45 + h1(q * 2 + k) * 1.05, colS);
            }
          } else if (q2 < 0.28 && !roadNear(x, z, -1, 3.2) && !(roadIntel && roadIntel.isOnGroundCarriageway(x, z, 3.0)) && !window.__elevDeckAt?.(x, z, 3.0)) {
            add('planter', x, 0.14, z, q * 3.14, 1.40, 0.92, 1.05, [0.80, 0.78, 0.74]);
            add('shrub', x, 0.48, z, q * 6.28, 1.22, 0.82, 1.12, [0.18, 0.46, 0.16]);
          }
        }
        continue;
      }
      const B = nb[0], d = nb[1], typ = B.typ || '';
      /* Wave 2 Purge: killed blind 5m-grid random car/sep/shrub sprawl across private lawns & backyards!
         Parking lives strictly in OSM `pa` lots + building parcel composers; only genuine unsterile public verges get organic shrubs. */
      if (d >= 2.8 && d <= 22 && !onWater(x, z) && !inCustomSterile(x, z, 1.5) && !inParkingArea(x, z) && !roadNear(x, z, -1, 2.4) && !inBld(x, z, 1.5)) {
        const isPublicVerge = typ === 'institusi' || typ === 'kantor' || typ === 'hotel' || typ === 'apartemen';
        if (isPublicVerge && q < 0.34) {
          const sx = x + (q2 - 0.5) * 2.2, sz = z + (q - 0.5) * 2.2;
          if (!inCustomSterile(sx, sz, 1.2) && !roadNear(sx, sz, -1, 1.8) && !(roadIntel && roadIntel.isOnGroundCarriageway(sx, sz, 1.6)) && !(ctx.terrain && ctx.terrain.getHydroCarve(sx, sz) < -0.12)) {
            const isFlw = h1(x * 0.37 + z * 0.61) < 0.14;
            const colS = isFlw ? (q2 < 0.5 ? [0.78, 0.20, 0.44] : [0.90, 0.66, 0.14]) : [0.15 + q * 0.09, 0.38 + q2 * 0.14, 0.13];
            add('shrub', sx, 0.12, sz, q * 6.28, 1.38, 0.80, 1.28, colS);
          }
        }
        /* Open pockets between houses and shops: a tree, or a planted corner */
        if (!isPublicVerge && d >= 3.4 && !B.lm && !isFormalDistrictAt(x, z)) {
          if (q < 0.42) { (ctx.state.EXTRA_TREES ||= []).push([x + (q2 - 0.5) * 3, z + (q - 0.5) * 3, d < 5 ? (q2 < 0.5 ? 'palem' : 'glodokan') : POCKET_TREES[Math.floor(q2 * POCKET_TREES.length)], 0.62 + q * 0.6, 0.9, 2]); nPocketTree++; }
          else if (q < 0.74) for (let k = 0; k < 3; k++) {
            const a = k * 2.1 + q * 6.28, sx = x + Math.cos(a) * 1.1, sz = z + Math.sin(a) * 1.1;
            if (roadNear(sx, sz, -1, 1.8) || inBld(sx, sz, 0.8)) continue;
            add('shrub', sx, 0.12, sz, a, 0.95 + q2 * 0.5, 0.62 + q2 * 0.3, 0.9 + q * 0.4, k === 2 ? POCKET_BLOOM[Math.floor(q2 * POCKET_BLOOM.length)] : [0.15 + q2 * 0.08, 0.37 + q * 0.14, 0.13]); nPocketBed++;
          }
        }
      }
      continue;
    }
  }

  window.__pockets = { trees: nPocketTree, beds: nPocketBed };

  /* ---- 5B) TAMAN RAWA KEPA (w28931539): semak bintik acak dihapus & diganti border hedge rapi sejajar tepi jalan,
     pagar taman besi hijau DKI, kanstin hitam-putih, & hutan pohon peneduh rimbun di `tomang-bridge-corridor.js` + `trees-wind-bakes.js`! ---- */

  /* ---- 5C) POPULATOR SISTEMIK 196 LAHAN PARKIR OSM (t==='pa') + KLASTER PARKIR SERVICE (JCC/GBK/SENAYAN/DPR/MAL!):
     Mengisi lahan parkir kosong dengan barisan mobil 90°, marka stall putih, pagar semak tepi, bollard, & pos parkir! ---- */
  {
    let nPaCars = 0, nPaBooths = 0;
    const isPaSterile = (x, z) =>
      inRing(x, z, ISTANA_BOUND) || inRing(x, z, MA_BOUND) ||
      (ctx.state.MONAS && Math.abs(x - ctx.state.MONAS.c[0]) < 275 && Math.abs(z - ctx.state.MONAS.c[1]) < 275) ||
      (ctx.state.HIREC && Math.hypot(x - ctx.state.HI.c[0], z - ctx.state.HI.c[1]) < 66);
    for (let pi = 0; pi < PA_AREAS.length; pi++) {
      if ((pi & 15) === 0) await maybeYield();
      // South owns these bays. Still keep their polygons in the spatial index.
      if (SCBD_COURTS[PA_AREAS[pi].r.id]) continue;
      const { r: lot, rg, x0, x1, z0, z1 } = PA_AREAS[pi];
      // GBK's lazy landmark owns coherent pavement, paint and native vehicle
      // anchors. Never decimate its bays as a random city-wide roadside row.
      if (isGbkSouthLot(lot.id) || isPaninLot(lot.id) || lot.id===WISMA_LOT || lot.id===IRTI_PARKING || lot.id==='w203858825') continue;
      const wA = x1 - x0, dA = z1 - z0;
      if (wA < 10 || dA < 10) continue;
      const cxP = (x0 + x1) * 0.5, czP = (z0 + z1) * 0.5;
      if (isPaSterile(cxP, czP)) continue;
      const ob = ARCH.obb(rg);
      const ca = Math.cos(ob.a), sa = Math.sin(ob.a);
      const uLen = ob.u1 - ob.u0, vLen = ob.v1 - ob.v0;
      const angCar = -ob.a + Math.PI * 0.5;
      let boothPlaced = false;
      /* Baris parkir double-loaded 90° + pulau planter ujung + zona motor rapi mengikuti sumbu OBB lahan parkir! */
      let rowIdx = 0;
      for (let v = ob.v0 + 4.2; v <= ob.v1 - 4.2; v += 14.4, rowIdx++) {
        // Landscaped planter island end-caps at both ends of double-loaded parking rows
        for (const uEnd of [ob.u0 + 1.45, ob.u1 - 1.45]) {
          const [ix, iz] = ob.P(uEnd, v);
          if (inRing(ix, iz, rg) && !inBld(ix, iz, 1.3) && !roadNear(ix, iz, -1, 1.35) && !onWater(ix, iz) && !window.__elevDeckAt?.(ix, iz, 2.2)) {
            add('planter', ix, 0.04, iz, -ob.a, 1.55, 0.85, 2.6, [0.78, 0.77, 0.73]);
            add('shrub', ix, 0.36, iz, -ob.a + uEnd, 1.35, 0.85, 1.85, [0.16, 0.44, 0.16]);
          }
        }
        for (const rowOff of [-2.6, +2.6]) {
          const vv = v + rowOff;
          if (vv < ob.v0 + 2.4 || vv > ob.v1 - 2.4) continue;
          const isMotoRow = rowIdx === 0 && rowOff < 0 && uLen >= 18;
          if (isMotoRow) {
            for (let u = ob.u0 + 3.2; u <= ob.u1 - 3.2; u += 1.25) {
              const [mx, mz] = ob.P(u, vv);
              if (!inRing(mx, mz, rg) || inBld(mx, mz, 1.1) || roadNear(mx, mz, -1, 1.1) || onWater(mx, mz) || window.__elevDeckAt?.(mx, mz, 2.2)) continue;
              if (h1(mx * 0.61 + mz * 0.37) < 0.72) {
                add('moto', mx, 0.03, mz, angCar + (h1(u * 2.7) - 0.5) * 0.14, 1, 1, 1, CARC[Math.floor(h1(mx * 1.9 + mz * 3.1) * CARC.length)]);
              }
            }
            continue;
          }
          for (let u = ob.u0 + 3.0; u <= ob.u1 - 3.0; u += 2.85) {
            const [px, pz] = ob.P(u, vv);
            if (!inRing(px, pz, rg) || inBld(px, pz, 1.45) || roadNear(px, pz, -1, 1.25) || onWater(px, pz) || window.__elevDeckAt?.(px, pz, 2.2)) continue;
            const qC = h1(px * 0.73 + pz * 0.41);
            add('sep', px - ca * 1.4, 0.05, pz - sa * 1.4, angCar, 4.4, 0.014, 0.10, [0.92, 0.92, 0.90]);
            if (qC < 0.68) {
              const flip = rowOff > 0 ? Math.PI : 0;
              add('car', px, 0.03, pz, angCar + flip + (h1(qC * 19) - 0.5) * 0.08, 1, 1, 1, CARC[Math.floor(h1(px * 3.1 + pz * 1.7) * CARC.length)]);
              nPaCars++;
            } else if (!boothPlaced && qC > 0.84 && roadNear(px, pz, -1, 10.5)) {
              /* Pos loket & palang parkir tektonik di pintu masuk lahan parkir OSM */
              add('parkBooth', px, 0.02, pz, -ob.a, 1, 1, 1, [0.16, 0.34, 0.62]);
              boothPlaced = true; nPaBooths++;
            }
          }
        }
      }
      /* Kanstin pembatas tepi + semak + bollard rapi sekeliling batas lahan parkir OSM (bukaan otomatis di mulut jalan!) */
      for (let k = 0; k < rg.length; k++) {
        const a = rg[k], b = rg[(k + 1) % rg.length], el = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (el < 5.5) continue;
        const eAng = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
        let segI = 0;
        for (let s = 1.6; s < el - 1.4; s += 2.2, segI++) {
          const f = s / el, ex = a[0] + (b[0] - a[0]) * f, ez = a[1] + (b[1] - a[1]) * f;
          if (roadNear(ex, ez, -1, 1.35) || inBld(ex, ez, 0.9) || onWater(ex, ez)) continue;
          // Continuous black-white Jakarta kanstin border along parking lot perimeter
          add('sep', ex, 0.09, ez, eAng, 2.05, 0.18, 0.22, (segI & 1) ? [0.90, 0.90, 0.88] : [0.16, 0.17, 0.19]);
          if ((segI % 3) === 1) {
            const qE = h1(ex * 0.5 + ez * 0.9);
            if (qE < 0.64) add('shrub', ex, 0.08, ez, qE * 6.28, 1.38, 0.82, 1.22, [0.16 + qE * 0.08, 0.40 + qE * 0.12, 0.15]);
            else add('bollard', ex, 0.06, ez, 0, 1, 1, 1, [0.85, 0.72, 0.16]);
          }
        }
      }
    }
    /* B) Klaster jalur parkir `service` sejajar tanpa poligon `pa` (misal Parkir JCC/GBK w973474062..w973474066 di sudut Flyover Gerbang Pemuda!): */
    for (let ri = 0; ri < ROADS.length; ri++) {
      if ((ri & 127) === 0) await maybeYield();
      const rd = ROADS[ri], r = rd.r;
      if (r.y || r.c !== 'service' || (r.w || 4) > 4.2 || rd.pl.L < 14 || rd.pl.L > 95 || gbkSouthNoStalls(r.id) || sugbkNoThroughTraffic(r.id) || paninLane(r.id)) continue;
      const pMid = rd.pl.at(rd.pl.L * 0.5);
      if (isPaSterile(pMid[0], pMid[1]) || inParkingArea(pMid[0], pMid[1])) continue;
      if (!isModernCivicCorridor(pMid[0], pMid[1])) continue;
      const pl = rd.pl, L = pl.L;
      for (const sd of [-1, 1]) {
        for (let s = 3.2; s < L - 3.0; s += 3.0) {
          const [x, z, tx, tz] = pl.at(s);
          const px = x + tz * sd * ((r.w || 3.5) * 0.5 + 2.35), pz = z - tx * sd * ((r.w || 3.5) * 0.5 + 2.35);
          if (inBld(px, pz, 1.45) || roadNear(px, pz, ri, 0.95) || onWater(px, pz) || window.__elevDeckAt?.(px, pz, 2.2)) continue;
          // An approach may lie outside the lot even though its projected stall falls inside.
          if (inParkingArea(px, pz, true)) continue;
          if (blocksParkApproach(r.id, px, pz, tx, tz)) continue;
          const ang = Math.atan2(-tz, tx) + (sd > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
          const qP = h1(px * 0.67 + pz * 0.39);
          add('sep', px - tx * 1.45, 0.05, pz - tz * 1.45, ang, 4.3, 0.014, 0.10, [0.92, 0.92, 0.90]);
          if (qP < 0.66) {
            add('car', px, 0.03, pz, ang + (h1(qP * 13) - 0.5) * 0.07, 1, 1, 1, CARC[Math.floor(h1(px * 2.3 + pz * 5.1) * CARC.length)]);
            nPaCars++;
          }
        }
      }
    }
    window.__parkingPopAudit = { lots: PA_AREAS.length, cars: nPaCars, booths: nPaBooths };
  }
  _sfMark('lotsAndParking');

  /* ---- 6) depan ruko non-parcel: gunakan canonical frontEdge JKP3, lewati semua ruko yang sudah dimiliki emitRukoStripParcel! ---- */
  {
    const _tmpRk = {};
    for (let biR = 0; biR < MODB.length; biR++) {
      if ((biR & 511) === 0) await maybeYield();
      const B = MODB[biR];
      if (B.typ !== 'ruko' || !B.ring || B.ring.length < 3) continue;
      const pr = ctx.PARCEL_STORE ? ctx.PARCEL_STORE.readInto(B.r?.id, _tmpRk) : null;
      const clrRk = pr ? privateClearOf(pr) : 0;
      if (!pr || pr.ownsFullApron || pr.frontEdge >= B.ring.length || clrRk < 2.2) continue;
      const a = B.ring[pr.frontEdge], b = B.ring[(pr.frontEdge + 1) % B.ring.length];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 3.4) continue;
      const t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n = [t[1], -t[0]];
      const ang = Math.atan2(n[0], n[1]) - Math.PI / 2;
      const dO = Math.min(2.2, clrRk - 0.85);
      for (let u = 1.0; u < l - 1.0; u += 1.15) {
        const mx = a[0] + t[0] * u + n[0] * dO, mz = a[1] + t[1] * u + n[1] * dO;
        if (h1(B.seed + u * 3) < 0.42 && !inCustomSterile(mx, mz, 0.45) && !roadNear(mx, mz, -1, 0.55)) {
          add('moto', mx, 0.02, mz, ang + Math.PI / 2, 1, 1, 1, CARC[Math.floor(h1(B.seed * 2 + u) * CARC.length)]);
        }
      }
    }
  }

  /* ---- 6B) PARKIR TEPI JALAN ALA INDONESIA (motor berjajar serong & mobil parkir paralel di pinggir jalan luar / bahu jalan / sekitar mall & ruko):
     Hadir natural di Jl. Teluk Betung, Jl. H.M. Saleh Ishak (sekeliling Grand Indonesia & Plaza Indonesia), jalan sekunder/tersier/lokal & ruko;
     steril dari Kompleks Istana, Mahkamah Agung, pelataran Monas, Bundaran HI, halte TJ, jalur busway, parcel komersial, & dinding gedung! ---- */
  {
    const isSterile = (x, z) => inRing(x, z, ISTANA_BOUND) || inRing(x, z, MA_BOUND) || (ctx.state.MONAS && Math.abs(x - ctx.state.MONAS.c[0]) < 275 && Math.abs(z - ctx.state.MONAS.c[1]) < 275)
      || (ctx.state.HIREC && Math.hypot(x - ctx.state.HI.c[0], z - ctx.state.HI.c[1]) < 66)
      || inCustomSterile(x, z, 0.45)
      || railNear(x, z, 7.6)
      || !!window.__elevDeckAt?.(x, z, 2.8)
      || fastNearStop(x, z, 10, 14);
    const MOTOC = [[0.11, 0.12, 0.13], [0.92, 0.92, 0.9], [0.68, 0.12, 0.12], [0.14, 0.24, 0.46], [0.42, 0.44, 0.47], [0.16, 0.17, 0.19], [0.09, 0.56, 0.3], [0.82, 0.84, 0.85]];
    const TAXIC = [0.16, 0.44, 0.82];
    const PARK_ROAD = /^(secondary|tertiary|residential|unclassified|service)$/;
    for (let ri = 0; ri < ROADS.length; ri++) {
      if ((ri & 127) === 0) await maybeYield();
      const rd = ROADS[ri], r = rd.r;
      if (r.y || !PARK_ROAD.test(r.c || '') || sugbkNoThroughTraffic(r.id) || gunawarmanSection(r)) continue;
      const pl = rd.pl, L = pl.L, w = r.w || 5;
      if (L < 22) continue;
      const nm = r.n || '', nearGI = /Teluk Betung|Saleh Ishak|Kebon Kacang|Mashabi|Imam Bonjol|Sutan Syahrir/i.test(nm) || (pl.p[0][0] > -980 && pl.p[0][0] < -470 && pl.p[0][1] > 1140 && pl.p[0][1] < 1480);
      const midPt = pl.at(L * 0.5);
      const isFormalRoad = !nearGI && isFormalDistrictAt(midPt[0], midPt[1]);
      const rSeed = (idNum(r.id) % 9973) || (ri * 17 + 3);
      const hasSW = SIDEWALK.has(r.c);
      for (const sd of [-1, 1]) {
        /* pilih kantong parkir per ruas supaya organik, bukan penuh membosankan sepanjang kota */
        let s = 10 + h1(rSeed + sd * 3.1) * 9;
        while (s < L - 11) {
          const roll = h1(rSeed * 1.3 + s * 0.19 + sd * 7.7);
          const pMoto = nearGI ? 0.52 : isFormalRoad ? 0.08 : 0.30;
          const pCar = nearGI ? 0.86 : isFormalRoad ? 0.26 : 0.58;
          if (roll < pMoto) {
            /* DERET MOTOR PARKIR TEPI JALAN (5–11 unit serong ~72° khas parkir pinggir jalan & mangkal ojol Indonesia) */
            const cnt = (nearGI ? 6 : 4) + Math.floor(h1(rSeed + s * 0.71) * 6);
            const oM = hasSW ? (w / 2 + 1.15) : (w / 2 + 0.55);
            const yM = hasSW ? 0.21 : (rd.y0 + 0.01);
            for (let m = 0; m < cnt && s < L - 10; m++, s += 1.02) {
              const [x, z, tx, tz] = pl.at(s);
              const px = x + tz * sd * oM, pz = z - tx * sd * oM;
              if (isSterile(px, pz) || inBld(px, pz, 0.9) || roadNear(px, pz, ri, 0.15)) continue;
              const a = Math.atan2(-tz, tx) + (sd > 0 ? -1.24 : 1.90) + (h1(s * 9.3 + m) - 0.5) * 0.16;
              const isOjol = h1(rSeed + s * 2.1 + m) < (nearGI ? 0.26 : 0.14);
              const cM = isOjol ? [0.09, 0.56, 0.3] : MOTOC[Math.floor(h1(rSeed + s * 4.7 + m) * MOTOC.length)];
              add('roadMoto', px, yM, pz, a, 1, 1, 1, cM);
            }
            s += 9 + h1(rSeed + s * 0.43) * 18;
          } else if (roll < pCar && w >= 5.0) {
            /* DERET MOBIL PARKIR PARALEL DI BAHU / APRON TEPI JALAN (2–5 unit, termasuk antrean taksi biru di sekitar GI/HI) */
            const cnt = (nearGI ? 3 : 2) + Math.floor(h1(rSeed + s * 0.53) * 3);
            const onEdge = (w >= 7.2 && !hasSW) || (nearGI && w >= 6.0);
            const oC = onEdge ? (w / 2 - 0.65) : (w / 2 + 1.35);
            const yC = onEdge ? (rd.y0 + 0.01) : 0.205;
            for (let m = 0; m < cnt && s < L - 12; m++, s += 5.9 + h1(s * 1.7) * 0.9) {
              const [x, z, tx, tz] = pl.at(s);
              const px = x + tz * sd * oC, pz = z - tx * sd * oC;
              if (isSterile(px, pz) || inBld(px, pz, 1.5) || roadNear(px, pz, ri, 0.35)) continue;
              const a = Math.atan2(-tz, tx) + (sd < 0 ? Math.PI : 0) + (h1(s * 3.7 + m) - 0.5) * 0.06;
              const isTaxi = nearGI && h1(rSeed + s * 6.1 + m) < 0.28;
              const cC = isTaxi ? TAXIC : CARC[Math.floor(h1(rSeed + s * 5.3 + m) * CARC.length)];
              add('roadCar', px, yC, pz, a, 1, 1, 1, cC);
            }
            s += 12 + h1(rSeed + s * 0.61) * 22;
          } else {
            s += 14 + h1(rSeed + s * 0.89) * 20;
          }
        }
      }
    }
    /* klaster tambahan khusus drop-off / kantong parkir luar Grand Indonesia West Mall, East Mall & Jl. Teluk Betung (di tepi luar jalan, bebas gedung) */
    const giBays = [
      /* sepanjang Jl. Teluk Betung bawah Skybridge & tepi East/West Mall */
      [-757.5, 1236, 0, 1, 10, 'moto'], [-739.5, 1236, 0, 1, 8, 'moto'],
      [-760.5, 1306, -0.32, 0.95, 9, 'moto'], [-704.0, 1318, 0.42, 0.91, 9, 'moto'],
      /* tepi utara Jl. H.M. Saleh Ishak di depan East Mall & West Mall (antrean ojol & mobil drop-off) */
      [-648, 1205, 1, 0.14, 11, 'moto'], [-828, 1213, 1, 0.08, 10, 'moto'], [-888, 1216, 1, 0, 9, 'moto'],
      [-618, 1207, 1, 0.14, 3, 'car'], [-865, 1214, 1, 0.05, 4, 'car'], [-930, 1206, 1, 0, 3, 'car'],
      /* sisi Thamrin / Sudirman apron luar East Mall (antrean taksi & mobil jemputan) */
      [-517.5, 1412, -0.08, 0.996, 4, 'car'], [-519.2, 1444, -0.03, 0.999, 8, 'moto'],
      /* apron luar Plaza Indonesia (Jl. H.M. Saleh Ishak & sisi belakang Kebon Kacang) */
      [-645, 1172, -0.99, -0.14, 9, 'moto'], [-695, 1164, -0.99, -0.14, 4, 'car'],
    ];
    for (const [bx0, bz0, tx, tz, cnt, kind] of giBays) {
      const ang = Math.atan2(-tz, tx), step = kind === 'moto' ? 1.05 : 5.7;
      for (let k = 0; k < cnt; k++) {
        const px = bx0 + tx * k * step, pz = bz0 + tz * k * step;
        if (inBld(px, pz, kind === 'moto' ? 0.85 : 1.45) || roadNear(px, pz, -1, 0.15)) continue;
        if (kind === 'moto') {
          const isOjol = k % 3 === 0;
          add('roadMoto', px, 0.21, pz, ang + Math.PI / 2 - 0.25 + (h1(k * 7.1 + bx0) - 0.5) * 0.15, 1, 1, 1, isOjol ? [0.09, 0.56, 0.3] : MOTOC[k % MOTOC.length]);
        } else {
          const isTaxi = k % 2 === 0;
          add('roadCar', px, 0.205, pz, ang, 1, 1, 1, isTaxi ? TAXIC : CARC[k % CARC.length]);
        }
      }
    }

    /* ---- 6C) KEHIDUPAN JALANAN JAKARTA PUSAT SE-KOTA:
       Koridor kuliner Kebon Kacang & seluruh zona kampung/ruko/mixed/hub (Petojo, Cideng, Tanah Abang, Kwitang, Senen, Kramat, Kebon Sirih, Cikini):
       tenda PKL, gerobak bakso/mie ayam berpayung & lampu hangat, pangkalan ojol, gerobak sampah RT, plus parkir motor tepi gang rapat! ---- */
    const PKLC = [[0.16, 0.34, 0.56], [0.64, 0.36, 0.22], [0.16, 0.42, 0.28], [0.58, 0.22, 0.20]];
    const CARTC = [[0.18, 0.36, 0.56], [0.48, 0.34, 0.22], [0.58, 0.24, 0.20], [0.20, 0.42, 0.28], [0.62, 0.48, 0.24]];
    const PKL_BULBS = [], pklGrid = new Map(), PKL_C = 16;
    const addUsedPKL = (x, z) => { const k = _sk(Math.floor(x / PKL_C), Math.floor(z / PKL_C)); let a = pklGrid.get(k); if (!a) { a = []; pklGrid.set(k, a); } a.push([x, z]); };
    const freePKL = (x, z, r = 3.8) => {
      const gx = Math.floor(x / PKL_C), gz = Math.floor(z / PKL_C), rng = r > PKL_C ? 2 : 1, r2 = r * r;
      for (let ox = -rng; ox <= rng; ox++) for (let oz = -rng; oz <= rng; oz++) {
        const a = pklGrid.get(_sk(gx + ox, gz + oz)); if (!a) continue;
        for (let i = 0; i < a.length; i++) { const dx = a[i][0] - x, dz = a[i][1] - z; if (dx * dx + dz * dz < r2) return false; }
      }
      return true;
    };
    let _pt0 = performance.now();
    for (let ri = 0; ri < ROADS.length; ri++) {
      if ((ri & 127) === 0) await maybeYield();
      const rd = ROADS[ri], r = rd.r;
      if (r.y || !/^(tertiary|residential|living_street|unclassified|service)$/.test(r.c || '') || gunawarmanSection(r)) continue;
      const pl = rd.pl, L = pl.L, w = r.w || 3.5;
      if (L < 18) continue;
      const pMid = pl.at(L * 0.5), znR = ctx.state.ZONEAT(pMid[0], pMid[1]);
      if (inParkingArea(pMid[0], pMid[1]) || isFormalDistrictAt(pMid[0], pMid[1])) continue;
      const inKK = pMid[0] >= -1110 && pMid[0] <= -725 && pMid[1] >= 920 && pMid[1] <= 1450;
      const isKampOrRuko = inKK || znR === 'kampung' || znR === 'ruko' || znR === 'mixed' || znR === 'hub';
      if (!isKampOrRuko) continue;
      const rSeed = (idNum(r.id) % 9973) || (ri * 29 + 7);
      const isLiving = r.c === 'living_street' || r.c === 'service';
      const dens = inKK ? 1.0 : znR === 'kampung' ? 0.92 : znR === 'ruko' ? 0.78 : 0.55;
      for (const sd of [-1, 1]) {
        let s = 6 + h1(rSeed + sd * 5.1) * 7;
        while (s < L - 7) {
          const [x, z, tx, tz] = pl.at(s), a = Math.atan2(-tz, tx);
          const roll = h1(rSeed * 2.1 + s * 0.23 + sd * 11.3);
          if (!isLiving && roll < 0.22 * dens) {
            /* DERET TENDA PKL / WARUNG KULINER (2–3 tenda + lampu bohlam hangat malam + motor pembeli!) */
            const nT = inKK ? (2 + Math.floor(h1(rSeed + s * 0.41) * 2)) : (1 + Math.floor(h1(rSeed + s * 0.41) * 2));
            const oT = w / 2 + 1.55;
            for (let k = 0; k < nT && s < L - 8; k++, s += 3.9) {
              const [tx0, tz0, dtx, dtz] = pl.at(s);
              const px = tx0 + dtz * sd * oT, pz = tz0 - dtx * sd * oT;
              if (isSterile(px, pz) || inBld(px, pz, 1.55) || roadNear(px, pz, ri, 0.12, 99) || (roadIntel && roadIntel.isOnGroundCarriageway(px, pz, 4.2, { highwayOnly: true })) || !freePKL(px, pz, 3.4)) continue;
              const ta = Math.atan2(-dtz, dtx) + (sd > 0 ? Math.PI : 0);
              add('pklTent', px, 0.12, pz, ta, 1, 1, 1, PKLC[Math.floor(h1(rSeed + s + k * 3.7) * PKLC.length)]);
              PKL_BULBS.push([px, 2.08, pz]);
              addUsedPKL(px, pz);
              for (let m = 0; m < 3; m++) {
                const mx = px + dtx * (2.2 + m * 0.92) - dtz * sd * 0.45, mz = pz + dtz * (2.2 + m * 0.92) + dtx * sd * 0.45;
                if (!inBld(mx, mz, 0.85) && !roadNear(mx, mz, ri, 0.08)) add('roadMoto', mx, 0.12, mz, ta + 1.25 + (h1(mx + m) - 0.5) * 0.2, 1, 1, 1, MOTOC[Math.floor(h1(mx * 3 + m) * MOTOC.length)]);
              }
            }
            s += 13 + h1(rSeed + s) * 16;
          } else if (!isLiving && roll < 0.44 * dens) {
            /* GEROBAK JUALAN KAKI LIMA (strictly on real collector/local streets, NEVER spamming narrow gang or railway corridors!) */
            const oC = w / 2 + 1.18;
            const px = x + tz * sd * oC, pz = z - tx * sd * oC;
            if (!isSterile(px, pz) && !railNear(px, pz, 18.0) && !inBld(px, pz, 1.05) && !roadNear(px, pz, ri, 0.08, 99) && !(roadIntel && roadIntel.isOnGroundCarriageway(px, pz, 4.2, { highwayOnly: true })) && freePKL(px, pz, 7.5)) {
              const ca = a + (sd > 0 ? Math.PI : 0);
              add('cart', px, 0.08, pz, ca, 1, 1, 1, CARTC[Math.floor(h1(rSeed + s * 1.9) * CARTC.length)]);
              PKL_BULBS.push([px, 1.55, pz]);
              addUsedPKL(px, pz);
              s += 14 + h1(rSeed + s * 0.6) * 16;
            } else s += 9;
          } else if (roll < 0.60 * dens && !isLiving) {
            /* PANGKALAN OJOL (tenda hijau ojol + barisan motor ojol — HANYA di jalan tersier/lokal, BUKAN di gang buntu / rumput tepi rel!) */
            const oO = w / 2 + 1.35;
            const px = x + tz * sd * oO, pz = z - tx * sd * oO;
            if (!isSterile(px, pz) && !railNear(px, pz, 9.5) && !inBld(px, pz, 1.45) && !roadNear(px, pz, ri, 0.12, 99) && !(roadIntel && roadIntel.isOnGroundCarriageway(px, pz, 4.2, { highwayOnly: true })) && freePKL(px, pz, 11.0)) {
              add('ojolHub', px, 0.12, pz, a + (sd > 0 ? Math.PI : 0), 1, 1, 1, [0.08, 0.58, 0.3]);
              PKL_BULBS.push([px, 2.15, pz]);
              addUsedPKL(px, pz);
              for (let m = 0; m < 6; m++) {
                const ms = s + 2.2 + m * 0.96; if (ms >= L - 6) break;
                const [mx0, mz0, mtx, mtz] = pl.at(ms);
                const mx = mx0 + mtz * sd * (w / 2 + 0.72), mz = mz0 - mtx * sd * (w / 2 + 0.72);
                if (inBld(mx, mz, 0.8) || roadNear(mx, mz, ri, 0.08)) continue;
                const isOj = h1(rSeed + ms * 3.1 + m) < 0.58;
                add('roadMoto', mx, 0.12, mz, Math.atan2(-mtz, mtx) + (sd > 0 ? -1.25 : 1.9) + (h1(ms * 7) - 0.5) * 0.18, 1, 1, 1, isOj ? [0.09, 0.58, 0.3] : MOTOC[m % MOTOC.length]);
              }
              s += 22 + h1(rSeed + s * 0.7) * 20;
            } else s += 11;
          } else if (isLiving && roll < 0.84) {
            /* PARKIR MOTOR RAPAT KHAS GANG KAMPUNG JAKARTA (3–6 motor sejajar tepi gang + sesekali gerobak sampah RT!) */
            if (h1(rSeed + s * 4.3) < 0.18) {
              const gx = x + tz * sd * (w / 2 + 0.85), gz = z - tx * sd * (w / 2 + 0.85);
              if (!isSterile(gx, gz) && !inBld(gx, gz, 0.95) && !roadNear(gx, gz, ri, 0.08) && freePKL(gx, gz, 8)) {
                add('trash', gx, 0.06, gz, a + (sd > 0 ? Math.PI : 0), 1, 1, 1, [0.18, 0.44, 0.28]);
                addUsedPKL(gx, gz);
              }
            }
            const nM = 2 + Math.floor(h1(rSeed + s * 0.5) * 5);
            for (let m = 0; m < nM && s < L - 6; m++, s += 1.08) {
              const [mx0, mz0, mtx, mtz] = pl.at(s);
              const mx = mx0 + mtz * sd * (w / 2 + 0.45), mz = mz0 - mtx * sd * (w / 2 + 0.45);
              if (inBld(mx, mz, 0.78) || roadNear(mx, mz, ri, 0.05)) continue;
              const isOj = h1(rSeed + s * 2.7 + m) < 0.25;
              add('roadMoto', mx, 0.06, mz, Math.atan2(-mtz, mtx) + (sd > 0 ? -1.32 : 1.82) + (h1(s * 5.3) - 0.5) * 0.2, 1, 1, 1, isOj ? [0.09, 0.56, 0.3] : MOTOC[Math.floor(h1(s * 3.9 + m) * MOTOC.length)]);
            }
            s += 9 + h1(rSeed + s * 0.33) * 12;
          } else {
            s += 12 + h1(rSeed + s * 0.77) * 14;
          }
        }
      }
    }
    /* Evidence-anchored PKL rows (pkl-rows.js): placed on their named OSM road even where the generic pass skips it. */
    for (const row of PKL_ROWS) {
      const rd = ROADS.find(d => d.r.id === row.road);
      if (!rd) continue;
      const pl = rd.pl, w = rd.r.w || 3.2, oT = w / 2 + 1.55;
      const [, , t0x, t0z] = pl.at(pl.L * 0.5);
      const want = row.side === 'east' ? [1, 0] : row.side === 'west' ? [-1, 0] : row.side === 'south' ? [0, 1] : [0, -1];
      const sd = (t0z * want[0] - t0x * want[1]) >= 0 ? 1 : -1;
      let k = 0;
      for (let s = row.s0; s <= pl.L - row.s1End; s += row.pitch, k++) {
        const [x, z, tx, tz] = pl.at(s);
        const px = x + tz * sd * oT, pz = z - tx * sd * oT;
        if (inBld(px, pz, 1.55) || !freePKL(px, pz, row.pitch * 0.8)) continue;
        /* Front (spanduk, bench, cart) faces the kerb the customers arrive from. */
        const ta = Math.atan2(-tz, tx) + (sd > 0 ? 0 : Math.PI);
        add('pklTent', px, 0.12, pz, ta, 1, 1, 1, PKLC[Math.floor(h1(idNum(row.road) + k * 3.7) * PKLC.length)]);
        PKL_BULBS.push([px, 2.08, pz]);
        addUsedPKL(px, pz);
        if (k % row.motoEvery === 0) {
          const mx = x + tz * sd * (w / 2 - 0.35), mz = z - tx * sd * (w / 2 - 0.35);
          add('roadMoto', mx, 0.12, mz, ta + Math.PI / 2 + (h1(mx + k) - 0.5) * 0.3, 1, 1, 1, MOTOC[Math.floor(h1(mz * 3 + k) * MOTOC.length)]);
        }
      }
    }
    window.__pklBulbs = PKL_BULBS;
  }

  /* ---- 7) UTILITAS & AKTIVITAS JALAN JAKARTA (TIANG PLN + GULUNGAN KABEL SEMRAWUT + TRAFO + GAPURA GANG + POS KAMLING + WARUNG SIMPANG):
     Semua LOD diturunkan agar langsung terlihat di zoom jalan/lingkungan, bukan tersembunyi! ---- */
  {
    const W1 = [1, 1, 1], ZC = [0.72, 0.72, 0.7], PKL_BULBS = window.__pklBulbs || [];
    /* tiang listrik beton PLN + 2 palang isolator + gulungan kabel fiber hitam melingkar khas Jakarta + lengan lampu gang! */
    U.pole = M([
      col(cy(0.16, 0.10, 9.4, 6), W1),
      col(bx(1.8, 0.1, 0.1, 0, 8.75, 0), [0.46, 0.48, 0.5]),
      col(bx(1.3, 0.09, 0.09, 0, 7.85, 0), [0.46, 0.48, 0.5]),
      ...[-0.75, 0, 0.75].map(x => col(cy(0.05, 0.035, 0.22, 5, x, 8.82, 0), [0.75, 0.55, 0.45])),
      (() => { const g = new THREE.TorusGeometry(0.42, 0.065, 4, 8).rotateY(Math.PI / 2).translate(0.18, 6.25, 0); g.deleteAttribute('uv'); return colorize((g.index ? g.toNonIndexed() : g), () => [0.11, 0.12, 0.14]); })(),
      col(bx(0.08, 0.08, 1.35, 0, 7.35, 0.65), [0.5, 0.52, 0.54]), col(bx(0.24, 0.12, 0.42, 0, 7.3, 1.28), [0.85, 0.86, 0.84]),
    ]);
    U.trafo = M([col(bx(1.35, 0.09, 0.75, 0, 5.2, 0.35), [0.45, 0.47, 0.5]), ...[-0.32, 0.32].map(x => col(cy(0.26, 0.26, 0.82, 6, x, 5.28, 0.38), [0.60, 0.62, 0.64])), col(bx(0.54, 0.68, 0.32, 0, 1.25, 0.22), [0.58, 0.60, 0.62])]);
    U.cabinet = col(bx(0.9, 1.25, 0.45, 0, 0.625, 0), W1);
    U.manhole = col(cy(0.36, 0.36, 0.03, 6), W1);
    /* Warung / Warteg sudut gang & perumahan: dinding + etalase kaca makanan + rentengan sachet + galon Aqua & LPG 3kg + atap seng + bangku panjang! */
    U.warung = M([
      col(bx(2.75, 0.96, 1.48, 0, 0.48, 0), W1),
      col(bx(2.80, 0.06, 1.54, 0, 0.98, 0.02), [0.88, 0.87, 0.84]),
      col(bx(2.75, 2.38, 0.09, 0, 1.19, -0.72), W1),
      ...[-1.30, 1.30].map(x => col(bx(0.08, 2.42, 0.08, x, 1.21, 0.74), [0.26, 0.27, 0.30])),
      (() => { const g = new THREE.BoxGeometry(3.40, 0.06, 2.85).rotateX(0.14).translate(0, 2.50, 0.14); g.deleteAttribute('uv'); return colorize((g.index ? g.toNonIndexed() : g), () => ZC); })(),
      // Spanduk atas kuning-merah khas warung/warteg
      col(bx(2.68, 0.50, 0.06, 0, 2.18, 1.04), [0.96, 0.84, 0.14]),
      col(bx(2.60, 0.14, 0.07, 0, 1.98, 1.05), [0.84, 0.16, 0.14]),
      // Etalase kaca lauk/snack di atas meja kiri
      col(bx(1.26, 0.62, 0.56, -0.58, 1.32, 0.34), [0.82, 0.92, 0.95]),
      col(bx(1.30, 0.05, 0.60, -0.58, 1.64, 0.34), [0.62, 0.64, 0.68]),
      // Rentengan sachet warna-warni menggantung di sisi kanan
      ...[0.24, 0.58, 0.92].flatMap((x, k) => [
        col(bx(0.20, 0.24, 0.05, x, 1.72, 0.76), [[0.88,0.18,0.16],[0.16,0.48,0.84],[0.94,0.78,0.12]][k]),
        col(bx(0.20, 0.24, 0.05, x, 1.44, 0.76), [[0.20,0.64,0.32],[0.90,0.44,0.12],[0.88,0.18,0.16]][k]),
      ]),
      // Galon Aqua biru + tabung LPG 3kg hijau di sisi samping
      col(cy(0.14, 0.15, 0.44, 6, 1.56, 0.22, 0.32), [0.16, 0.56, 0.88]),
      col(cy(0.14, 0.15, 0.36, 6, 1.56, 0.18, -0.14), [0.22, 0.68, 0.28]),
      // Bangku panjang kayu depan warung
      col(bx(2.25, 0.06, 0.34, -0.08, 0.44, 1.30), [0.56, 0.38, 0.22]),
      ...[-0.95, 0.78].map(x => col(bx(0.07, 0.44, 0.30, x, 0.22, 1.30), [0.24, 0.25, 0.28])),
    ]);
    /* Polisi tidur / tanggul pengurang kecepatan bergaris hitam-kuning khas jalan perumahan & gang Jakarta */
    U.speedBump = M([
      col(bx(0.98, 0.065, 0.52, 0, 0.032, 0), [0.14, 0.15, 0.17]),
      ...[-0.32, 0.0, 0.32].map(x => col(bx(0.16, 0.072, 0.54, x, 0.036, 0), [0.94, 0.78, 0.10])),
    ]);
    /* Tenda lipat bazar/ojek tektonik (tiang besi tertanam -0.15m + rangka lisplang + valance skirt + atap hip tertutup, nol ConeGeometry!) */
    U.tent = M([
      ...[[-1.40, -1.40], [1.40, -1.40], [-1.40, 1.40], [1.40, 1.40]].flatMap(([x, z]) => [
        col(bx(0.18, 0.18, 0.18, x, -0.06, z), [0.34, 0.35, 0.37]),
        col(cy(0.032, 0.032, 2.34, 6, x, -0.10, z), [0.28, 0.29, 0.31]),
      ]),
      col(bx(2.88, 0.24, 0.05, 0, 2.12, 1.42), [1, 1, 1]), col(bx(2.88, 0.24, 0.05, 0, 2.12, -1.42), [1, 1, 1]),
      col(bx(0.05, 0.24, 2.88, -1.42, 2.12, 0), [1, 1, 1]), col(bx(0.05, 0.24, 2.88, 1.42, 2.12, 0), [1, 1, 1]),
      mkClosedHipRoof(1.50, 1.50, 2.24, 0.68, 0.0, [1, 1, 1], [0.84, 0.85, 0.86]),
      col(cy(0.035, 0.015, 0.14, 6, 0, 2.91, 0), [0.32, 0.33, 0.35]),
    ]);
    /* Gantry kantilever RPPJ Dishub (tiang galvanis + pondasi beton -0.15m + lengan rangka pipa ke +X + bingkai panel menghadap +Z; teks OSM di osm-signage-atlas.js!) */
    U.dirsign = M([
      col(bx(0.56, 0.42, 0.56, 0, 0.06, 0), [0.56, 0.56, 0.54]),
      col(cy(0.14, 0.11, 6.45, 8, 0, -0.12, 0), [0.64, 0.66, 0.68]),
      col(bx(3.45, 0.10, 0.10, 1.65, 5.95, 0), [0.62, 0.64, 0.66]),
      col(bx(3.45, 0.10, 0.10, 1.65, 4.45, 0), [0.62, 0.64, 0.66]),
      ...[0.90, 2.00, 3.10].map(x => col(bx(0.08, 1.52, 0.08, x, 5.20, -0.04), [0.56, 0.58, 0.60])),
      col(bx(2.94, 1.42, 0.09, 2.00, 5.20, 0), [0.06, 0.38, 0.21]),
    ]);
    /* Modern Jakarta one-gate housing cluster portal (twin stone/charcoal piers at z=±2.15, cantilevered flat canopy + wood-slat soffit, angled red-white boom barrier, grounded -0.15m) */
    U.clusterGate = M([
      ...[-2.15, 2.15].flatMap(z => [
        col(bx(0.76, 0.56, 0.72, 0, 0.13, z), [0.30, 0.31, 0.34]),
        col(bx(0.58, 3.35, 0.56, 0, 2.08, z), [0.24, 0.25, 0.28]),
        col(bx(0.62, 0.24, 0.60, 0, 3.68, z), [0.84, 0.80, 0.72]),
        col(bx(0.78, 0.34, 0.42, 0.56, 0.02, z), [0.46, 0.45, 0.42]),
        col(bx(0.68, 0.26, 0.32, 0.56, 0.30, z), [0.20, 0.46, 0.20]),
      ]),
      col(bx(1.85, 0.38, 5.15, 0, 3.92, 0), [0.22, 0.24, 0.27]),
      col(bx(1.56, 0.08, 4.78, 0, 3.70, 0), [0.56, 0.38, 0.22]),
      col(bx(0.14, 0.46, 3.20, 0.88, 3.94, 0), [0.88, 0.85, 0.78]),
      // Raised angled red-white automatic boom-gate arm anchored on right pier
      col(bx(0.24, 1.05, 0.24, 0.35, 0.38, 1.65), [0.86, 0.48, 0.10]),
      col(bx(0.08, 0.08, 1.55, 0.35, 1.48, 0.92), [0.88, 0.16, 0.14]),
      col(bx(0.08, 0.08, 1.55, 0.35, 1.48, -0.42), [0.94, 0.94, 0.92]),
    ]);
    /* Authentic Indonesian residential komplek steel portal (painted stone piers at z=±2.15, tubular height-limiter bar + striped warning beam + overhead block nameplate, grounded -0.15m) */
    U.komplekPortal = M([
      ...[-2.15, 2.15].flatMap(z => [
        col(bx(0.62, 0.52, 0.62, 0, 0.11, z), [0.44, 0.44, 0.42]),
        col(bx(0.46, 3.05, 0.46, 0, 1.88, z), W),
        col(bx(0.50, 0.22, 0.50, 0, 3.44, z), [0.16, 0.44, 0.26]),
        col(cy(0.06, 0.06, 3.25, 6, 0, -0.10, z * 0.92), [0.26, 0.28, 0.30]),
      ]),
      col(bx(0.16, 0.18, 4.46, 0, 3.12, 0), [0.92, 0.74, 0.12]),
      ...[-1.5, -0.5, 0.5, 1.5].map(z => col(bx(0.18, 0.19, 0.46, 0, 3.12, z), [0.16, 0.17, 0.19])),
      col(bx(0.10, 0.52, 2.55, 0, 3.58, 0), [0.12, 0.40, 0.24]),
      col(bx(0.12, 0.06, 2.60, 0, 3.85, 0), [0.94, 0.94, 0.92]),
    ]);
    /* Compact modern residential security guardhouse (pos satpam, 2.0m x 1.8m, grounded -0.15m, 3-sided dark glass observation band, cantilevered metal fascia roof) */
    U.posSatpam = M([
      col(bx(2.15, 0.34, 1.95, 0, 0.02, 0), [0.44, 0.45, 0.46]),
      col(bx(1.96, 1.05, 1.76, 0, 0.70, 0), W),
      col(bx(1.88, 0.98, 1.68, 0, 1.70, 0), [0.16, 0.24, 0.32]),
      ...[[-0.94, -0.84], [0.94, -0.84], [-0.94, 0.84], [0.94, 0.84]].map(([x, z]) => col(bx(0.12, 1.08, 0.12, x, 1.72, z), [0.24, 0.25, 0.28])),
      col(bx(2.58, 0.22, 2.38, 0, 2.34, 0), [0.22, 0.24, 0.27]),
      col(bx(2.34, 0.06, 2.14, 0, 2.21, 0), [0.58, 0.40, 0.24]),
    ]);
    /* Sleek 4.2m dark anthracite residential cluster / garden street lamp (grounded -0.15m; arm extends +Z toward carriageway) */
    U.clusterLamp = M([
      col(bx(0.32, 0.32, 0.32, 0, 0.01, 0), [0.36, 0.37, 0.38]),
      col(cy(0.055, 0.075, 4.18, 6, 0, -0.10, 0), [0.20, 0.22, 0.25]),
      col(bx(0.07, 0.07, 0.72, 0, 4.08, 0.32), [0.20, 0.22, 0.25]),
      col(bx(0.24, 0.07, 0.42, 0, 4.05, 0.58), [0.28, 0.30, 0.34]),
    ]);
    /* Roadside galvanized safety convex mirror at tight residential T-junctions (grounded -0.15m) */
    U.convexMirror = M([
      col(bx(0.26, 0.24, 0.26, 0, -0.03, 0), [0.46, 0.46, 0.44]),
      col(cy(0.04, 0.045, 2.65, 6, 0, -0.12, 0), [0.68, 0.70, 0.72]),
      col(new THREE.CylinderGeometry(0.34, 0.34, 0.06, 10).rotateZ(Math.PI / 2).translate(0.06, 2.45, 0).toNonIndexed(), [0.92, 0.36, 0.08]),
      col(new THREE.CylinderGeometry(0.27, 0.27, 0.07, 10).rotateZ(Math.PI / 2).translate(0.075, 2.45, 0).toNonIndexed(), [0.84, 0.88, 0.92]),
    ]);
    /* Dead-end cul-de-sac circular curbed tropical planter island (r=1.15m, embedded -0.15m) */
    U.culdesacIsland = M([
      col(cy(1.18, 1.24, 0.42, 12, 0, -0.15, 0), [0.58, 0.57, 0.54]),
      col(cy(1.04, 1.04, 0.14, 10, 0, 0.20, 0), [0.34, 0.26, 0.18]),
      col(cy(0.86, 0.98, 0.46, 10, 0, 0.30, 0), [0.22, 0.48, 0.22]),
      col(cy(0.46, 0.68, 0.44, 8, 0, 0.68, 0), [0.26, 0.54, 0.24]),
      col(cy(0.24, 0.32, 0.28, 7, 0.28, 0.78, 0.18), [0.84, 0.22, 0.42]),
    ]);
    /* Neighborhood sports court basketball hoop stanchion (grounded -0.15m) */
    U.courtHoop = M([
      col(bx(0.44, 0.38, 0.44, 0, 0.04, 0), [0.52, 0.52, 0.50]),
      col(bx(0.14, 3.25, 0.14, 0, 1.50, 0), [0.24, 0.26, 0.30]),
      col(bx(0.95, 0.10, 0.10, 0.46, 3.06, 0), [0.24, 0.26, 0.30]),
      col(bx(0.06, 0.96, 1.56, 0.92, 3.26, 0), [0.92, 0.94, 0.96]),
      col(bx(0.08, 0.44, 0.56, 0.95, 3.06, 0), [0.86, 0.22, 0.14]),
      col(bx(0.42, 0.05, 0.44, 1.15, 2.94, 0), [0.92, 0.36, 0.10]),
    ]);
    /* Neighborhood badminton / tennis / volleyball court net posts & net ribbon (grounded -0.15m) */
    U.courtNet = M([
      ...[-2.70, 2.70].flatMap(z => [
        col(bx(0.24, 0.24, 0.24, 0, -0.03, z), [0.46, 0.46, 0.44]),
        col(cy(0.035, 0.04, 1.72, 6, 0, -0.12, z), [0.24, 0.26, 0.30]),
      ]),
      col(bx(0.03, 0.72, 5.36, 0, 1.24, 0), [0.82, 0.84, 0.86]),
      col(bx(0.04, 0.07, 5.40, 0, 1.60, 0), [0.96, 0.96, 0.95]),
    ]);
    /* Neighborhood park timber gazebo / saung (2.8m x 2.8m, grounded -0.15m, closed terracotta hip roof) */
    U.parkGazebo = M([
      col(bx(2.85, 0.38, 2.85, 0, 0.04, 0), [0.54, 0.53, 0.50]),
      col(bx(2.68, 0.12, 2.68, 0, 0.28, 0), [0.56, 0.38, 0.22]),
      ...[-1.12, 1.12].map(z => col(bx(2.20, 0.10, 0.38, 0, 0.64, z), [0.50, 0.34, 0.20])),
      ...[[-1.20, -1.20], [1.20, -1.20], [-1.20, 1.20], [1.20, 1.20]].map(([x, z]) => col(bx(0.14, 2.25, 0.14, x, 1.40, z), [0.40, 0.26, 0.16])),
      mkClosedHipRoof(1.78, 1.78, 2.48, 0.94, 0.32, [0.68, 0.32, 0.18], [0.42, 0.28, 0.18]),
    ]);
    /* Neighborhood park compact kids playground frame (A-frame swing + slide, grounded -0.15m) */
    U.parkPlay = M([
      ...[[-1.4, -0.7], [-1.4, 0.7], [1.4, -0.7], [1.4, 0.7]].map(([x, z]) => col(bx(0.10, 2.25, 0.10, x, 0.98, z), [0.16, 0.46, 0.80])),
      col(bx(2.95, 0.10, 0.10, 0, 2.08, 0), [0.92, 0.72, 0.12]),
      ...[-0.55, 0.55].flatMap(x => [
        col(bx(0.03, 1.35, 0.03, x - 0.16, 1.38, 0), [0.62, 0.64, 0.66]),
        col(bx(0.03, 1.35, 0.03, x + 0.16, 1.38, 0), [0.62, 0.64, 0.66]),
        col(bx(0.42, 0.06, 0.24, x, 0.70, 0), [0.88, 0.22, 0.18]),
      ]),
      col(bx(1.10, 0.12, 0.96, 2.15, 1.15, 0), [0.92, 0.72, 0.12]),
      ...[[1.65, -0.44], [1.65, 0.44], [2.65, -0.44], [2.65, 0.44]].map(([x, z]) => col(bx(0.09, 1.32, 0.09, x, 0.51, z), [0.16, 0.46, 0.80])),
      (() => { const g = new THREE.BoxGeometry(1.55, 0.08, 0.56).rotateZ(-0.56).translate(3.22, 0.68, 0); g.deleteAttribute('uv'); return colorize((g.index ? g.toNonIndexed() : g), () => [0.88, 0.22, 0.18]); })(),
    ]);
    for (const k of ['pole', 'trafo', 'cabinet', 'manhole', 'warung', 'speedBump', 'tent', 'dirsign', 'clusterGate', 'komplekPortal', 'posSatpam', 'clusterLamp', 'convexMirror', 'culdesacIsland', 'courtHoop', 'courtNet', 'parkGazebo', 'parkPlay']) I[k] = new PlacementPages();
    Object.assign(LOD, {
      pole: [1.6, 420, false], trafo: [1.6, 420, false], cabinet: [1.8, 420, false], manhole: [2.6, 420, false],
      warung: [1.0, 420, true], speedBump: [2.4, 420, false], tent: [1.1, 420, true], dirsign: [1.5, 420, true],
      clusterGate: [0.85, 420, true], komplekPortal: [0.85, 420, true], posSatpam: [1.0, 420, true],
      clusterLamp: [1.65, 420, false], convexMirror: [2.0, 420, false], culdesacIsland: [1.2, 420, false],
      courtHoop: [1.1, 420, true], courtNet: [1.5, 420, false], parkGazebo: [0.95, 420, true], parkPlay: [1.1, 420, true],
    });
    const onB = (x, z) => { const i = ix(x), j = iz(z); return i >= 0 && j >= 0 && i < NX && j < NZ && OC[j * NX + i] === 2; };
    const POLEZ = new Set(['kampung', 'ruko', 'mixed', 'inst', 'hub']) /* civic & Menteng utama: kabel bawah tanah → tanpa tiang */, LOCAL = /^(residential|tertiary|unclassified|living_street|service)/;
    const CAB = [], DROP = []; let nPole = 0, nGap = 0, nPos = 0;
    for (let riP = 0; riP < ROADS.length; riP++) { if ((riP & 127) === 0) await maybeYield(); const rd = ROADS[riP]; const r = rd.r; if (r.y || !LOCAL.test(r.c || '')) continue; const pl = rd.pl, L = pl.L; if (L < 18) continue; const rN = idNum(r.id), sd = rN % 2 ? 1 : -1; let prev = null, k = 0;
      const isGang = r.c === 'living_street' || r.c === 'service';
      const stepP = isGang ? 22 : 28;
      for (let s = 5 + h1(rN) * 8; s < L - 3; s += stepP + h1(s) * 5) { const [x, z, tx, tz] = pl.at(s), o = r.w / 2 + (SIDEWALK.has(r.c) ? 2.4 : 0.48), px = x + tz * sd * o, pz = z - tx * sd * o, zn = ctx.state.ZONEAT(px, pz);
        const inIstanaRing1 = px >= -675 && px <= -205 && pz >= -1800 && pz <= -1355;
        if (inIstanaRing1 || !POLEZ.has(zn) || onB(px, pz) || railNear(px, pz, 7.2) || inParkingArea(px, pz) || isFormalDistrictAt(px, pz) || inCustomSterile(px, pz, 0.45) || roadNear(px, pz, -1, 0.25) || fastNearStop(px, pz, 9.0, 11.0) || window.__elevDeckAt?.(px, pz, 10.0) || (r.c === 'service' && roadIntel && roadIntel.isOnGroundCarriageway(px, pz, 14.0, { arterialOnly: true }))) { prev = null; continue; } const a = Math.atan2(-tz, tx);
        add('pole', px, 0, pz, a, 1, 1, 1, [0.76, 0.75, 0.72]); nPole++; const top = [px, 8.78, pz], arm = [tx, tz];
        if (prev && Math.hypot(prev[0][0] - px, prev[0][2] - pz) < 42 && !window.__segHitsElevDeck?.(prev[0][0], prev[0][2], top[0], top[2], 2.5)) {
          /* 3 kabel listrik atas + 2 kabel fiber/telkom semrawut menggantung lebih rendah khas Jakarta! */
          for (const off of [-0.72, 0, 0.72]) CAB.push([prev[0][0] + prev[1][0] * off, prev[0][1], prev[0][2] + prev[1][1] * off, top[0] + arm[0] * off, top[1], top[2] + arm[1] * off, 0.55 + h1(s + off) * 0.25]);
          for (const dy of [1.1, 1.9]) CAB.push([prev[0][0] + prev[1][0] * 0.2, prev[0][1] - dy, prev[0][2] + prev[1][1] * 0.2, top[0] + arm[0] * 0.2, top[1] - dy, top[2] + arm[1] * 0.2, 0.95 + h1(s + dy) * 0.45]);
        }
        if (++k % 5 === 2) add('trafo', px, 0, pz, a + (sd > 0 ? 0 : Math.PI), 1, 1, 1, [1, 1, 1]);
        if (zn === 'kampung' || zn === 'ruko' || zn === 'mixed') for (const d2 of [-1, 1]) { if (h1(s * 3 + d2) > 0.72) continue; const bx2 = px + tz * sd * 4.5 + tx * d2 * 3, bz2 = pz - tx * sd * 4.5 + tz * d2 * 3; if (onB(bx2, bz2) && !window.__segHitsElevDeck?.(top[0], top[2], bx2, bz2, 2.0)) DROP.push([top[0], 7.4, top[2], bx2 - tz * sd * 0.8, 3.6 + h1(s + d2) * 1.6, bz2 + tx * sd * 0.8, 0.35]); }
        prev = [top, arm]; }
      for (let s = 20; s < L - 10; s += 45) { const [x, z, tx, tz] = pl.at(s); add('manhole', x + tz * r.w * 0.18, rd.y0 + 0.005, z - tx * r.w * 0.18, 0, 1, 1, 1, [0.22, 0.22, 0.23]); }
      /* Polisi tidur bergaris hitam-kuning di jalan lingkungan perumahan & gang (strictly residential/living_street, bebas simpang & tol!) */
      if ((r.c === 'residential' || r.c === 'living_street') && L >= 36 && (r.w || 3) >= 2.2 && (r.w || 3) <= 6.5) {
        const sbStep = r.c === 'living_street' ? 38 : 52;
        for (let s = 16 + h1(rN * 3.7) * 10; s < L - 15; s += sbStep) {
          const [sx, sz, stx, stz] = pl.at(s);
          if (isModernCivicCorridor(sx, sz) || inCustomSterile(sx, sz, 0.45) || onWater(sx, sz)) continue;
          add('speedBump', sx, rd.y0 + 0.006, sz, Math.atan2(stx, stz), Math.max(1.8, (r.w || 3.4) * 0.82), 1, 1, [1, 1, 1]);
        }
      } }
    /* simpang: titik ujung ruas yang dipakai ≥ 3 ruas → warung/gerobak, POS KAMLING, & GAPURA GANG KAMPUNG! */
    const NODE = new Map(), nk = (x, z) => _sk(Math.round(x / 3), Math.round(z / 3));
    for (let riN = 0; riN < ROADS.length; riN++) { const rd = ROADS[riN]; if (rd.r.y) continue; for (const e of [0, 1]) { const [x, z, tx, tz] = rd.pl.at(e ? rd.pl.L : 0), k = nk(x, z); let nd = NODE.get(k); if (!nd) { nd = { x, z, ro: [] }; NODE.set(k, nd); } nd.ro.push({ rd, ri: riN, e, tx: e ? -tx : tx, tz: e ? -tz : tz }); } }
    let nW = 0, nSign = 0;
    const posGrid = new Map(), gapGrid = new Map(), PG_C = 48;
    const nearG = (map, x, z, lim) => {
      const gx = Math.floor(x / PG_C), gz = Math.floor(z / PG_C), l2 = lim * lim;
      for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) {
        const a = map.get(_sk(gx + ox, gz + oz)); if (!a) continue;
        for (let i = 0; i < a.length; i++) { const dx = a[i][0] - x, dz = a[i][1] - z; if (dx * dx + dz * dz < l2) return true; }
      }
      return false;
    };
    const putG = (map, x, z) => { const k = _sk(Math.floor(x / PG_C), Math.floor(z / PG_C)); let a = map.get(k); if (!a) { a = []; map.set(k, a); } a.push([x, z]); };
    // Intelligent Road-Aware Residential Cluster Gatehouses, Komplek Portals, Cluster Lamps, Convex Mirrors & Cul-de-Sac Islands!
    let nClusterGates = 0, nKomplekPortals = 0, nClusterLamps = 0, nConvexMirrors = 0, nCuldesacIslands = 0;
    const sampleCoords = { clusterGate: null, komplekPortal: null, culdesac: null };
    const solverChecks = {
      inBld: (x, z, pad = 0.6) => onB(x, z) || inBld(x, z, pad),
      onWater,
      railNear,
      fastNearStop,
      elevDeckAt: (x, z, pad = 12) => !!window.__elevDeckAt?.(x, z, pad),
      inCustomSterile,
      nearExistingGate: (x, z, lim = 36) => nearG(gapGrid, x, z, lim),
    };
    if (roadIntel) {
      const local = mLiteStr ? {plates:[],lamps:[]} : gunawarmanFurniture(gunawarmanWays, roadIntel, {
        ...solverChecks, nearPlate, crossing:(x,z)=>_nearSigXw(x,z,3.2)
      }, senopatiShops);
      // Persist only chainages: the South verge mesh streams in later.
      const posts = ctx.gunawarmanPosts = new Map();
      for (const {id,side,s} of [...local.plates,...local.lamps]) {
        if (!posts.has(id)) posts.set(id,[]);
        posts.get(id).push([side,s]);
      }
      for(const plate of local.plates) {
        add('nameplate',plate.x,plate.y,plate.z,plate.ang,1,1,1,[1,1,1]);
        _osmNameplates.push({...plate, authored:true, postMinZ: GPU.tier ? 3.3 : 4.1});
      }
      const resTopo = classifyResidentialEntryRoads(ROADS, {
        zoneAt: (x, z) => ctx.state.ZONEAT(x, z),
        isFormalDistrictAt,
        inParkingArea,
        isEliteAt: (x, z) => isEliteResidentialDistrict(resolveJakartaDistrict(x, z, ctx.state.ZONEAT(x, z))),
      });
      for (let ei = 0; ei < resTopo.entries.length; ei++) {
        if ((ei & 63) === 0) await maybeYield();
        const ent = resTopo.entries[ei];
        if (gunawarmanSection(ent.road.raw.r)) continue;
        const solved = solveRoadGatePlacement(ent.road, ent.atEnd, roadIntel, solverChecks, {
          minSpacing: ent.kind === 'one_gate_cluster' ? 42 : 36,
          wantBooth: true,
        });
        if (!solved) continue;
        if (ent.kind === 'one_gate_cluster') {
          add('clusterGate', solved.gx, 0.02, solved.gz, solved.yaw, 1, 1, solved.spanScale, [0.96, 0.95, 0.93]);
          PKL_BULBS.push([solved.gx, 3.66, solved.gz]);
          if (!sampleCoords.clusterGate) sampleCoords.clusterGate = [Math.round(solved.gx), Math.round(solved.gz), ent.road.n || ''];
          nClusterGates++;
        } else {
          add('komplekPortal', solved.gx, 0.02, solved.gz, solved.yaw, 1, 1, solved.spanScale, [0.94, 0.94, 0.92]);
          PKL_BULBS.push([solved.gx, 3.35, solved.gz]);
          if (!sampleCoords.komplekPortal || (!sampleCoords.komplekPortal[2] && ent.road.n)) sampleCoords.komplekPortal = [Math.round(solved.gx), Math.round(solved.gz), ent.road.n || ''];
          nKomplekPortals++;
        }
        if (solved.booth) {
          add('posSatpam', solved.booth.x, 0.02, solved.booth.z, solved.booth.yaw, 1, 1, 1, [0.92, 0.91, 0.88]);
          PKL_BULBS.push([solved.booth.x, 2.15, solved.booth.z]);
        }
        putG(gapGrid, solved.gx, solved.gz);
      }

      // Cul-de-sac planter islands ONLY in wide dead-end turnaround bulbs (w >= 5.5m, building/road clear)
      for (let di = 0; di < resTopo.deadEndBulbs.length; di++) {
        const bulb = resTopo.deadEndBulbs[di];
        if (gunawarmanSection(bulb.road.raw.r)) continue;
        const isl = solveCuldesacIslandPlacement(bulb.x, bulb.z, bulb.road, roadIntel, solverChecks);
        if (!isl) continue;
        add('culdesacIsland', isl.x, 0.02, isl.z, 0, 1, 1, 1, [1, 1, 1]);
        if (!sampleCoords.culdesac) sampleCoords.culdesac = [Math.round(isl.x), Math.round(isl.z)];
        nCuldesacIslands++;
      }

      // Convex safety mirrors at tight residential T-junctions
      const mirrorGrid = new Map();
      for (let ti = 0; ti < resTopo.tJunctions.length; ti++) {
        const tj = resTopo.tJunctions[ti];
        if (gunawarmanSection(tj.stemRoad.raw.r)) continue;
        if (nearG(mirrorGrid, tj.x, tj.z, 34)) continue;
        const sMir = tj.stemAtEnd ? Math.max(2.0, tj.stemRoad.L - 3.6) : Math.min(tj.stemRoad.L - 2.0, 3.6);
        const solvedM = solveCurbPropPlacement(tj.stemRoad, sMir, 1, 0.55, 0.25, 0.25, roadIntel, solverChecks)
          || solveCurbPropPlacement(tj.stemRoad, sMir, -1, 0.55, 0.25, 0.25, roadIntel, solverChecks);
        if (!solvedM) continue;
        const appTx = tj.stemAtEnd ? -solvedM.tx : solvedM.tx;
        const appTz = tj.stemAtEnd ? -solvedM.tz : solvedM.tz;
        const mirrorYaw = Math.atan2(-appTz, appTx);
        add('convexMirror', solvedM.x, 0.02, solvedM.z, mirrorYaw, 1, 1, 1, [1, 1, 1]);
        putG(mirrorGrid, solvedM.x, solvedM.z);
        nConvexMirrors++;
      }

      // Residential cluster / komplek warm-white pole lamps every 26m along residential streets
      const lampGrid = new Map();
      priorityLamps=local.lamps.length;
      for (const {x,y,z,ang} of local.lamps) {
        add('clusterLamp', x,y,z,ang,1,1,1,[0.24, 0.26, 0.30]);
        PKL_BULBS.push([x+Math.sin(ang)*.58,y+4,z+Math.cos(ang)*.58]);
        putG(lampGrid,x,z);
        nClusterLamps++;
      }
      for (let riL = 0; riL < ROADS.length; riL++) {
        if ((riL & 127) === 0) await maybeYield();
        const rd = ROADS[riL];
        const r = rd.r;
        if (r.y || r.underpass || (r.c !== 'residential' && r.c !== 'living_street') || gunawarmanSection(r)) continue;
        if ((r.w || 4) < 2.4 || (r.w || 4) > 8.8 || rd.pl.L < 22) continue;
        const stepL = 26;
        let sideFlip = (idNum(r.id) & 1) ? 1 : -1;
        for (let s = 10; s < rd.pl.L - 8; s += stepL) {
          const [lx0, lz0] = rd.pl.at(s);
          const znL = ctx.state.ZONEAT(lx0, lz0);
          if (znL === 'cbd' || znL === 'hub' || inParkingArea(lx0, lz0)) continue;
          sideFlip = -sideFlip;
          const solvedL = solveCurbPropPlacement(rd, s, sideFlip, SIDEWALK.has(r.c) ? 1.85 : 0.58, 0.24, 0.24, roadIntel, solverChecks)
            || solveCurbPropPlacement(rd, s, -sideFlip, SIDEWALK.has(r.c) ? 1.85 : 0.58, 0.24, 0.24, roadIntel, solverChecks);
          if (!solvedL || nearG(lampGrid, solvedL.x, solvedL.z, 18)) continue;
          add('clusterLamp', solvedL.x, 0.02, solvedL.z, solvedL.yaw, 1, 1, 1, [0.24, 0.26, 0.30]);
          PKL_BULBS.push([solvedL.x + Math.sin(solvedL.yaw) * 0.58, 4.02, solvedL.z + Math.cos(solvedL.yaw) * 0.58]);
          putG(lampGrid, solvedL.x, solvedL.z);
          nClusterLamps++;
        }
      }
    }
    let _ndCnt = 0;
    for (const nd of NODE.values()) { if ((++_ndCnt & 127) === 0) await maybeYield(); if (nd.ro.length < 3) continue; const zn = ctx.state.ZONEAT(nd.x, nd.z), q = h1(nd.x * 0.37 + nd.z * 0.11);
      if (nd.ro.some(leg=>gunawarmanSection(leg.rd.r))) continue;
      const hasArterial = nd.ro.some(R0 => /^(motorway|trunk|primary|busway)/.test(R0.rd.r.c || ''));
      if (!hasArterial && (zn === 'kampung' || zn === 'mixed') && !inParkingArea(nd.x, nd.z) && !isFormalDistrictAt(nd.x, nd.z) && !civicNear(nd.x, nd.z, 26) && q < 0.38) {
        const A0 = nd.ro[0], A1 = nd.ro[1], bis = [A0.tx + A1.tx, A0.tz + A1.tz], bl = Math.hypot(...bis) || 1, w = Math.max(A0.rd.r.w, A1.rd.r.w) / 2 + 2.8;
        const cx = nd.x + bis[0] / bl * w * 1.35, cz = nd.z + bis[1] / bl * w * 1.35; /* sudut di antara dua ruas lokal, di luar badan jalan, arteri & instansi sipil */
        if (!onB(cx, cz) && !railNear(cx, cz, 8.2) && !roadNear(cx, cz, -1, 1.80) && !fastNearStop(cx, cz, 14, 16) && !inCustomSterile(cx, cz, 0.85) && !civicNear(cx, cz, 22) && !window.__elevDeckAt?.(cx, cz, 12.0)) { const a = Math.atan2(-A0.tz, A0.tx);
          if ((zn === 'kampung' || zn === 'mixed') && q < 0.18 && !nearG(posGrid, cx, cz, 48)) {
            /* POS KAMLING / GARDU RONDA di sudut gang kampung! */
            add('poskam', cx, 0.02, cz, a, 1, 1, 1, [0.92, 0.90, 0.84]);
            PKL_BULBS.push([cx, 2.25, cz]); putG(posGrid, cx, cz); nPos++;
          } else {
            add(q < 0.29 ? 'warung' : 'cart', cx, 0.02, cz, a, 1, 1, 1, [[0.18, 0.36, 0.56], [0.48, 0.34, 0.22], [0.22, 0.42, 0.28]][Math.floor(q * 9) % 3]);
            PKL_BULBS.push([cx, 1.95, cz]);
          }
          for (let m2 = 0; m2 < 2 + Math.floor(q * 5); m2++) { const mx = cx - A1.tx * (2.8 + m2 * 0.95), mz = cz - A1.tz * (2.8 + m2 * 0.95); if (!onB(mx, mz) && !railNear(mx, mz, 7.2) && !inCustomSterile(mx, mz, 0.45) && !roadNear(mx, mz, -1, 0.45)) add('moto', mx, 0.02, mz, Math.atan2(-A1.tz, A1.tx) + Math.PI / 2, 1, 1, 1, CARC[Math.floor(h1(mx) * CARC.length)]); }
          nW++; } }
      /* GAPURA GANG KAMPUNG melengkung HANYA di mulut gang permukiman nyata (living_street / residential sempit di zona kampung/mixed — BUKAN kawasan elit/CBD/jalan servis mal!) */
      if ((zn === 'kampung' || zn === 'mixed') && !inParkingArea(nd.x, nd.z) && !isFormalDistrictAt(nd.x, nd.z)) {
        const hasWide = nd.ro.some(R0 => (R0.rd.r.w || 4) >= 5.0);
        for (const R0 of nd.ro) {
          const rw = R0.rd.r.w || 4, isNarrow = R0.rd.r.c === 'living_street' || (R0.rd.r.c === 'residential' && rw <= 5.5 && hasWide);
          if (!isNarrow || rw > 5.5 || R0.rd.pl.L < 16) continue;
          const sg = R0.e ? R0.rd.pl.L - 5.2 : 5.2;
          const [gx, gz, tx, tz] = R0.rd.pl.at(sg);
          if (onWater(gx, gz) || railNear(gx, gz, 9.5) || fastNearStop(gx, gz, 14, 16) || window.__elevDeckAt?.(gx, gz, 12.0) || nearG(gapGrid, gx, gz, 26)) continue;
          const span = Math.max(0.84, Math.min(1.22, (rw + 0.8) / 4.3));
          const p1x = gx + tz * 2.15 * span, p1z = gz - tx * 2.15 * span, p2x = gx - tz * 2.15 * span, p2z = gz + tx * 2.15 * span;
          if (!onB(p1x, p1z) && !onB(p2x, p2z) && !(roadIntel && (roadIntel.isOnGroundCarriageway(p1x, p1z, 0.15) || roadIntel.isOnGroundCarriageway(p2x, p2z, 0.15))) && !roadNear(gx, gz, R0.ri, 0.45) && !roadNear(p1x, p1z, R0.ri, 0.45) && !roadNear(p2x, p2z, R0.ri, 0.45) && !inCustomSterile(gx, gz, 0.65)) {
            const ga = Math.atan2(-tz, tx);
            const gCol = h1(gx + gz) < 0.62 ? [0.94, 0.94, 0.92] : [0.16, 0.56, 0.32]; // putih-merah atau hijau-kuning khas RW Jakarta
            add('gapura', gx, 0.02, gz, ga, 1, 1, span, gCol);
            putG(gapGrid, gx, gz); nGap++; break;
          }
        }
      }
      for (const R0 of nd.ro) {
        if (!/^(trunk|primary|secondary)/.test(R0.rd.r.c || '') || R0.rd.pl.L < 55 || h1(nd.x + R0.tx) > 0.55) continue;
        /* RPPJ hijau Dishub dgn nama jalan OSM nyata: 30 m sebelum simpang, sisi KIRI lajur (LHD Indonesia!), lengan menjorok ke kanan atas jalan */
        const s = R0.e ? R0.rd.pl.L - 30 : 30;
        const [x, z, tx, tz] = R0.rd.pl.at(s);
        const dir = R0.e ? 1 : -1;
        const vx = tx * dir, vz = tz * dir; // direction of approaching traffic
        const o = R0.rd.r.w / 2 + 1.45;
        // Left-hand curb of (vx, vz) in +X=East, +Z=South is (+vz, -vx)
        const px = x + vz * o, pz = z - vx * o;
        if (onB(px, pz) || roadNear(px, pz, -1, 0.30) || inCustomSterile(px, pz, 0.45) || window.__elevDeckAt?.(px, pz, 3.0)) continue;
        const lines = buildJunctionRppjLines(nd.ro, R0.rd, vx, vz);
        if (!lines.length) continue;
        const rppjYaw = Math.atan2(-vx, -vz);
        add('dirsign', px, 0, pz, rppjYaw, 1, 1, 1, [1, 1, 1]);
        _osmRppjSigns.push({ x: px, y: 0, z: pz, ang: rppjYaw, lines });
        nSign++;
      } }
    /* pangkalan ojek di zona hub: 2 deret motor + tenda di trotoar terdekat stasiun (steril total dari rel KRL, area custom hub, air, & kolong flyover!) */
    for (const st of REC.b.filter(r => r.t === 'train_station')) { const c = centroid(orient(st.r.map(pts2))[0]); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4, x = c[0] + Math.cos(a) * 45, z = c[1] + Math.sin(a) * 45, rs = roadNear(x, z, -1, 14); if (!rs || onB(x, z) || onWater(x, z) || railNear(x, z, 9.5) || inCustomSterile(x, z, 1.2) || window.__elevDeckAt?.(x, z, 3.0) || roadNear(x, z, -1, 0.35)) continue;
      const ang = Math.atan2(-(rs[3] - rs[1]), rs[2] - rs[0]), tx = Math.cos(-ang), tz = Math.sin(-ang); add('tent', x, 0.02, z, ang, 1, 1, 1, [0.1, 0.55, 0.3]); for (let m2 = -5; m2 <= 5; m2++) for (const rw of [-1.2, 1.2]) { const mx = x + tx * m2 * 0.85 - tz * rw, mz = z + tz * m2 * 0.85 + tx * rw; if (h1(m2 * 3 + rw + k) < 0.8 && !onB(mx, mz) && !railNear(mx, mz, 8.0) && !roadNear(mx, mz, -1, 0.25)) add('moto', mx, 0.02, mz, ang + Math.PI / 2, 1, 1, 1, h1(m2 + k) < 0.5 ? [0.1, 0.55, 0.3] : CARC[Math.floor(h1(m2 * 7 + k) * CARC.length)]); } } }
    /* Road- & landmark-aware residential amenities: neighborhood sports courts (`pi`) & local parks (`pk`, `gd`) */
    const amenStats = emitResidentialAmenities(REC, pts2, orient, roadIntel, solverChecks, add, PKL_BULBS);
    /* bohlam pijar hangat ringan (Icosahedron 20 tris + chunk 420m -> pangkas 130K tris & frustum-culled!) */
    if (PKL_BULBS.length) {
      const bg = new THREE.IcosahedronGeometry(0.15, 0); bg.deleteAttribute('uv');
      const bmPkl = patch(new THREE.MeshStandardMaterial({ color: 0xffe4a8, roughness: 0.2, emissive: 0xffa838, emissiveIntensity: 0.0 }), 'pklBulb', sh => {
        sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(2.4, 1.55, 0.58) * max(uNight, smoothstep(0.62, 0.92, uOvercast) * 0.55);'); });
      const bim = new THREE.InstancedMesh(bg, bmPkl, PKL_BULBS.length), bm4 = new THREE.Matrix4();
      PKL_BULBS.forEach(([bx, by, bz], i) => { bm4.makeTranslation(bx, by, bz); bim.setMatrixAt(i, bm4); });
      bim.layers.set(1); scene.add(bim);
      const bChunks = chunkInstanced(bim, 840);
      bChunks.forEach(c => { const p0 = new THREE.Vector3(); c.getMatrixAt(0, bm4); p0.setFromMatrixPosition(bm4); c.userData = { minZ: 2.2, c: [(Math.floor(p0.x / 840) + 0.5) * 840, (Math.floor(p0.z / 840) + 0.5) * 840], cell: 840, unit: 'pklBulb' }; MODS.push(c); });
    }
    /* kabel: garis bersag (katenari 6 ruas) — LineSegments per petak 840 m */
    const byC = new Map(); for (const c of [...CAB, ...DROP]) { const k = Math.floor(c[0] / 840) + ',' + Math.floor(c[2] / 840); if (!byC.has(k)) byC.set(k, []); byC.get(k).push(c); }
    const lm = new THREE.LineBasicMaterial({ color: 0x121417, transparent: true, opacity: 0.88, depthWrite: false });
    lm.onBeforeCompile = sh => installCableCut(ctx, sh);
    for (const [k, arr] of byC) { const P = []; for (const [x0, y0, z0, x1, y1, z1, sag] of arr) { const N = 6, L = Math.hypot(x1 - x0, z1 - z0); for (let i = 0; i < N; i++) for (const t of [i / N, (i + 1) / N]) P.push(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - 4 * sag * Math.min(1.5, L / 30) * t * (1 - t), z0 + (z1 - z0) * t); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeBoundingSphere(); attachCpuDropOnUpload(g, false); const ln = new THREE.LineSegments(g, lm); ln.matrixAutoUpdate = false; ln.updateMatrix(); const [ax, az] = k.split(',').map(Number); ln.userData = { minZ: 1.15, c: [(ax + 0.5) * 840, (az + 0.5) * 840], cell: 840, unit: 'cable' }; scene.add(ln); MODS.push(ln); }
    window.__util = {
      poles: nPole, cables: CAB.length, drops: DROP.length, warung: nW, gapura: nGap, poskam: nPos, signs: nSign,
      clusterGates: nClusterGates, komplekPortals: nKomplekPortals, clusterLamps: nClusterLamps,
      convexMirrors: nConvexMirrors, culdesacIslands: nCuldesacIslands,
      resCourts: amenStats.nCourts, resParks: amenStats.nParks,
      samples: { ...sampleCoords, court: amenStats.sampleCourt, park: amenStats.samplePark },
    };
  }
  _sfMark('pklAndUtil');
  /* Supports BOTH instanced units (car/moto/shrub via aStrMinZ) AND static merged 840m tile meshes (via aStrAnchor = [ax, ay, az, minZ]) -> collapses 6,249 draws to ~180! */
  const streetFadeV = sh => {
    installPropMotion(ctx, sh);
    sh.vertexShader = rep(sh.vertexShader, '#include <common>', '#include <common>\n#ifdef USE_INSTANCING\nattribute float aStrMinZ;\n#else\nattribute vec4 aStrAnchor;\n#endif');
    sh.vertexShader = rep(sh.vertexShader, '#include <begin_vertex>', `#include <begin_vertex>
      float _srf = 1.0;
      #ifdef USE_INSTANCING
      vec2 _sXZ = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xz;
      if (instanceMatrix[3].y < 1.5) {
        _srf *= (1.0 - smoothstep(uCullR * 0.78, uCullR * 1.04, length(_sXZ - uCamXZ)));
      }
      if (aStrMinZ > 0.05) {
        _srf *= smoothstep(aStrMinZ * 0.88, aStrMinZ * 1.48, uPpm);
      }
      if (_srf < 0.025) transformed = vec3(0.0);
      else if (_srf < 0.999) transformed *= _srf;
      #else
      vec4 _sa = aStrAnchor * vec4(0.25, 0.05, 0.25, 0.01);
      if (_sa.y < 1.5) {
        _srf *= (1.0 - smoothstep(uCullR * 0.78, uCullR * 1.04, length(_sa.xz - uCamXZ)));
      }
      if (_sa.w > 0.05) {
        _srf *= smoothstep(_sa.w * 0.88, _sa.w * 1.48, uPpm);
      }
      if (_srf < 0.025) transformed = _sa.xyz;
      else if (_srf < 0.999) transformed = _sa.xyz + (transformed - _sa.xyz) * _srf;
      #endif`);
    sh.vertexShader = rep(sh.vertexShader, '#include <logdepthbuf_vertex>', `if (_srf < 0.025) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }
      #include <logdepthbuf_vertex>`);
  };
  const mat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.56, metalness: 0.14 }), 'street', sh => {
    /* Smooth radial fade pada instanced street props -> NOL pop kotak 420m saat pan/zoom! */
    streetFadeV(sh);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = mix(roughnessFactor, max(roughnessFactor, 0.74), (1.0 - smoothstep(0.45, 1.35, uZoom)) * 0.70);`);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <aomap_fragment>', `#include <aomap_fragment>
      /* Opsi 1 Street Props & Tenda/Kanopi Backlit Translucency (strictly shadow-gated!) */
      {
        float _satS = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)) - min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));
        float _canopyM = smoothstep(0.14, 0.38, _satS) * smoothstep(1.2, 2.4, vWPos.y) * (1.0 - uNight * 0.92) * (1.0 - uCel);
        float _litS = smoothstep(0.02, 0.25, dot(reflectedLight.directDiffuse, vec3(0.2126, 0.7152, 0.0722)));
        vec3 _Vs = normalize(vViewPosition), _Ns = normalize(normal);
        float _rimS = pow(1.0 - clamp(dot(_Ns, _Vs), 0.0, 1.0), 2.4);
        reflectedLight.directDiffuse += diffuseColor.rgb * uSunCol * _canopyM * _litS * (0.42 + 0.58 * _rimS);
      }`);
  }, { tier: 'prop' }), Mx = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
  const streetDepthMat = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), 'streetD', streetFadeV);
  I.turf.clear();
  /* Shared shrub radial fade + true physical diurnal wind shader (used by BOTH shrubMat & shrubDepthMat so shadows match 1:1!) */
  const shrubWindV = sh => {
    sh.vertexShader = rep(sh.vertexShader, '#include <common>', '#include <common>\nattribute float aStrMinZ;');
    sh.vertexShader = rep(sh.vertexShader, '#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      vec2 _bXZ = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xz;
      float _brf = 1.0;
      if (instanceMatrix[3].y < 1.5) {
        _brf *= (1.0 - smoothstep(uCullR * 0.78, uCullR * 1.04, length(_bXZ - uCamXZ)));
      }
      if (aStrMinZ > 0.05) {
        _brf *= smoothstep(aStrMinZ * 0.88, aStrMinZ * 1.48, uPpm);
      }
      transformed *= mix(0.01, 1.0, _brf);
      float _sH = max(transformed.y, 0.0);
      if (_sH > 0.02 && _brf > 0.05) {
        /* Ultra-lean minimal macro wind for shrubs (zero vertex texture fetch, 1 sin!) */
        vec2 _swW = uWind.xy * (uWind.z / (1.0 + 0.25 * uWind.z)) + pushAt(_bXZ);
        float _sPh = (hash12(floor(_bXZ)) - 0.5) * 0.85;
        vec2 _sQ = _bXZ - uWindAdv.xy;
        float _sWave = sin(_sQ.x * 0.022 + _sQ.y * 0.018 + uWindPh.x + _sPh);
        vec2 _sDsp = _swW * ((0.65 + 0.25 * _sWave) * (_sH * _sH * 0.095));
        mat3 _sIm3 = mat3(instanceMatrix);
        float _sIsc2 = 1.0 / max(dot(_sIm3[0], _sIm3[0]), 1e-4);
        transformed += transpose(_sIm3) * vec3(_sDsp.x, 0.0, _sDsp.y) * _sIsc2;
      }
      #endif`);
  };
  /* Material khusus semak daun fisik botani (leafAtlas alphaTest + angin diurnal fisik + shadow-gated chlorophyll SSS + bayangan sinkron!) */
  const shrubMat = patch(new THREE.MeshStandardMaterial({ map: leafAtlas, alphaTest: 0.40, side: THREE.DoubleSide, vertexColors: true, roughness: 0.64, metalness: 0.0 }), 'shrubLeaf', sh => {
    shrubWindV(sh);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <aomap_fragment>', `#include <aomap_fragment>
      /* Shadow-gated backlit chlorophyll translucency pada daun semak fisik (seragam 1 bahasa dengan tajuk pohon!) */
      {
        float _bLit = smoothstep(0.03, 0.25, dot(reflectedLight.directDiffuse, vec3(0.2126, 0.7152, 0.0722)));
        float _bSunG = max(_bLit, _stylSh * 0.55) * (1.0 - uNight * 0.95) * (1.0 - uCel);
        vec3 _bN = normalize(normal), _bV = normalize(vViewPosition);
        float _bRim = pow(1.0 - clamp(dot(_bN, _bV), 0.0, 1.0), 2.2);
        reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.12, 1.36, 0.42) * uSunCol * (0.28 + 0.52 * _bRim) * _bSunG;
      }`);
  });
  const shrubDepthMat = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leafAtlas, alphaTest: 0.40, side: THREE.DoubleSide }), 'shrubD', shrubWindV);
  const RPAD = { bench: 0.25, bin: 0.2, sign: 0.05, nameplate: 0.05, bollard: 0, parkBooth: 0.9, pole: 0.1, trafo: 0.1, cabinet: 0.3, warung: 1.1, cart: 0.65, pklTent: 1.1, ojolHub: 1.1, poskam: 0.7, trash: 0.4, tent: 1.4, moto: 0.45, car: 1.1, shrub: 0.4, planter: 0.5, shed: 1.2, fence: 0.2, dirsign: 0.05 }; let nRoadDrop = 0;
  const curShrubCnt = { shrub: 0, shrubBloom: 0, shrubGrass: 0, shrubPucuk: 0, shrubPalm: 0 };
  if (window.__EXTRA_SHRUBS && window.__EXTRA_SHRUBS.length) {
    for (const q of window.__EXTRA_SHRUBS) {
      if (!q || q.length < 7 || !Number.isFinite(q[0]) || !Number.isFinite(q[2])) continue;
      /* Zero Ground-Shrub Building, Road & Open-Water Penetration: reject any non-elevated shrub clipping inside a solid building, ground carriageway, or river/canal */
      if (q[1] < 1.2) {
        const pathPad=Math.max(q[4]||1,q[6]||1)*.65;
        if(ctx.thamrinFrontage?.onPath?.(q[0],q[2],pathPad)||ctx.thamrinFrontage?.reserved(q[0],q[2],pathPad))continue;
        if (inBld(q[0], q[2], Math.max(0.75, (q[4] || 1) * 0.60))) continue;
        if (roadIntel ? roadIntel.isOnGroundCarriageway(q[0], q[2], 0.22) : roadNear(q[0], q[2], -1, 0.25)) continue;
        if (fastNearStop(q[0], q[2], 4.6, 6.5)) continue;
        if (ctx.isInOpenWater && ctx.isInOpenWater(q[0], q[2], 0.35)) continue;
      }
      const k = (q[10] && I[q[10]]) ? q[10] : (q[7] > q[8] + 0.14 ? 'shrubBloom' : 'shrub');
      I[k].add(q[0],q[1],q[2],q[3],q[4],q[5],q[6],q[7],q[8],q[9]);
      curShrubCnt[k]++;
    }
  }
  const nCurShrub = curShrubCnt.shrub;
  /* Phase 3 Hybrid 840m Tile Collapse:
     - 25 static mat-material units -> 3 HLOD-banded merged indexed BufferGeometries per 840m cell (~90 meshes vs 5,200!)
     - car+roadCar, moto+roadMoto, shrub archetypes -> unified 840m InstancedMeshes per cell (~100 meshes vs 1,050!)
     Total: 6,249 draw calls -> ~190 meshes city-wide (~15-22 visible), 0-alloc Float32Array buffers, instant CPU drop! */
  const CELL_S = 840;
  const LAZY_CELL_S = 280; // 9x smaller close-up cells -> 9x faster per-cell build & 9x tighter frustum culling!
  const PARKED_UNITS = new Set(['car', 'roadCar', 'moto', 'roadMoto']);
  const INST_UNITS = new Set(['shrub', 'shrubBloom', 'shrubGrass', 'shrubPucuk', 'shrubPalm']);
  const PIER_STATIC = new Set(['pierShaft', 'pierHead']);
  const MACRO_STATIC = new Set(['box', 'oct']);
  const MID_STATIC = new Set(['cyl', 'pklTent', 'ojolHub', 'cart', 'gapura', 'poskam', 'parkBooth', 'shed', 'fence', 'stair', 'warung', 'tent', 'dirsign', 'clusterGate', 'komplekPortal', 'posSatpam', 'culdesacIsland', 'parkGazebo', 'parkPlay', 'courtHoop']);
  const INST_MINZ = { shrub: 2.05, shrubBloom: 2.05, shrubGrass: 2.05, shrubPucuk: 2.05, shrubPalm: 2.05 };
  const unitData = {};
  const unitList = [];
  const unitIdxMap = new Map();
  for (const u in U) {
    if (!U[u] || PARKED_UNITS.has(u)) continue;
    if (INST_UNITS.has(u)) {
      if (!U[u].index) { const ig = mergeVertices(U[u]); U[u].dispose(); U[u] = ig; }
      /* Align shader fade-in start (aStrMinZ * 0.88) right at MODS minZ -> 0% harsh pop! */
      const mZ = Math.max(((LOD[u] && LOD[u][0]) || 0), (INST_MINZ[u] || 0) * 1.14) * (GPU.tier ? 1 : 1.25);
      const nV = U[u].attributes.position.count;
      U[u].setAttribute('aStrMinZ', new THREE.BufferAttribute(new Float32Array(nV).fill(mZ), 1));
    } else {
      const g = U[u].index ? U[u] : mergeVertices(U[u]);
      const p = g.attributes.position.array, n = g.attributes.normal.array, c = g.attributes.color.array;
      const idx = g.index ? g.index.array : null;
      const bMin = PIER_STATIC.has(u) ? 0 : MACRO_STATIC.has(u) ? 1.75 : MID_STATIC.has(u) ? 2.25 : 2.85;
      const mZ = PIER_STATIC.has(u) ? 0 : Math.max(((LOD[u] && LOD[u][0]) || 0), bMin * 1.14) * (GPU.tier ? 1 : 1.25);
      const ud = { kind: u, p, n, c, idx, vCnt: g.attributes.position.count, iCnt: idx ? idx.length : g.attributes.position.count, mZ };
      unitData[u] = ud;
      unitIdxMap.set(u, unitList.length);
      unitList.push(ud);
    }
  }
  /* Retire legacy low-poly street-furniture car/moto meshes: parked vehicles now route to unified high-quality VGEO pool! */
  if (U.car) { U.car.dispose(); U.car = null; }
  if (U.moto) { U.moto.dispose(); U.moto = null; }
  U.roadCar = null;
  U.roadMoto = null;

  const PKL_SPOTS_LOC = [];
  const staticBands = [new Map(), new Map(), new Map(), new Map()]; // 0=piers(always), 1=macro(1.75), 2=mid(2.25 lazy), 3=micro(2.85 lazy)
  const instMerged = { shrub: new Map(), shrubBloom: new Map(), shrubGrass: new Map(), shrubPucuk: new Map(), shrubPalm: new Map() };
  const seatsOut = ctx.WORLD_ANCHORS ? ctx.WORLD_ANCHORS.seats : null;
  if (ctx.WORLD_ANCHORS && !ctx.WORLD_ANCHORS.parkedVehicles) ctx.WORLD_ANCHORS.parkedVehicles = [];
  const parkedOut = ctx.WORLD_ANCHORS ? ctx.WORLD_ANCHORS.parkedVehicles : null;
  const maxStreetParkedCars = mLiteStr ? 260 : 1050;
  const maxStreetParkedMotos = mLiteStr ? 180 : 650;
  let nParkedCar = 0, nParkedMoto = 0;
  const addLocalSeat = (q, lx, lz, yawOff, kind) => {
    if (!seatsOut) return;
    const ca = Math.cos(q[3]), sa = Math.sin(q[3]);
    const sx = q[0] + ca * lx + sa * lz, sz = q[2] - sa * lx + ca * lz;
    if (roadNear(sx, sz, -1, 0.25)) return;
    seatsOut.push({ x: sx, y: q[1], z: sz, yaw: q[3] + yawOff, kind, occ: -1 });
  };

  const scratchPlacement = new Float64Array(10);
  const placements = [];
  for (const [unit, idx] of unitIdxMap) placements[idx] = I[unit];
  for (const u in I) {
    if (!I[u].length) continue;
    const capVal = CAP[u] ?? 1e9;
    if (capVal <= 0) continue;
    // Never thin out an authored lamp base while leaving its light above.
    const fixed = u==='clusterLamp' ? priorityLamps : 0;
    const keep = Math.min(1, (capVal-fixed) / Math.max(1,I[u].length-fixed));
    const curCut = curShrubCnt[u] !== undefined ? I[u].length - curShrubCnt[u] : 1e9;
    const isPklUnit = u === 'pklTent' || u === 'warung' || u === 'cart';
    const isParked = PARKED_UNITS.has(u);
    const isInst = INST_UNITS.has(u);
    const bandIdx = PIER_STATIC.has(u) ? 0 : MACRO_STATIC.has(u) ? 1 : MID_STATIC.has(u) ? 2 : 3;
    if (mLiteStr && !isInst && !isParked && bandIdx === 3) continue;
    const list = I[u];
    const clearRefuge = !!tactileRefuge && ['planter','bench','shrub','shrubBloom','shrubGrass'].includes(u);
    const parkKeep = isParked
      ? Math.min(1, ((u === 'car' || u === 'roadCar') ? maxStreetParkedCars : maxStreetParkedMotos) / Math.max(1, list.length))
      : 1;
    for (let n = 0; n < list.length; n++) {
      if ((n & 1023) === 0) await maybeYield();
      const q = list.copy(n, scratchPlacement);
      if (n < curCut && clashesWithPacificArrival(u, q)) continue;
      if (clearRefuge && q[1]<1 && tactileRefuge.blocksFurniture(q[0],q[2])) continue;
      if (n >= fixed && n < curCut && keep < 1 && h1(n * 0.618 + 0.13) > keep) continue;
      if (isParked && parkKeep < 1 && h1(n * 0.7548 + 0.31) > parkKeep) continue;
      const roadMaxY = (isPklUnit || u === 'ojolHub' || u === 'tent') ? 99 : 1.6;
      const railDropPad = (isPklUnit || u === 'ojolHub' || u === 'tent' || u === 'poskam') ? 12.5 : ((u === 'pole' || u === 'planter' || u === 'bench' || u === 'sign' || u === 'dirsign' || isParked) ? 6.8 : (RPAD[u] !== undefined ? 4.8 : 0));
      if (q[1] < 1 && ((RPAD[u] !== undefined && roadNear(q[0], q[2], -1, RPAD[u], roadMaxY)) || (railDropPad > 0 && railNear(q[0], q[2], railDropPad)) || ((RPAD[u] !== undefined || isParked) && onWater(q[0], q[2])))) { nRoadDrop++; continue; }
      if (isParked) {
        if (parkedOut) {
          const isMoto = (u === 'moto' || u === 'roadMoto');
          if (isMoto ? (nParkedMoto < maxStreetParkedMotos) : (nParkedCar < maxStreetParkedCars)) {
            if (isMoto) nParkedMoto++; else nParkedCar++;
            parkedOut.push({ x: q[0], y: q[1], z: q[2], yaw: q[3], kind: isMoto ? 'moto' : 'car', r: q[7], g: q[8], b: q[9] });
          }
        }
        continue;
      }
      if (isPklUnit && PKL_SPOTS_LOC.length < 720) {
        const spot = [q[0], q[1], q[2], u === 'pklTent' ? 1 : u === 'warung' ? 2 : 0, q[3]];
        PKL_SPOTS_LOC.push(spot);
        if (ctx.WORLD_ANCHORS?.pklSpots) ctx.WORLD_ANCHORS.pklSpots.push(spot);
      }
      if (seatsOut) {
        if (u === 'bench') { addLocalSeat(q, -0.48, 0.08, -Math.PI / 2, 'bench'); addLocalSeat(q, 0.48, 0.08, -Math.PI / 2, 'bench'); }
        else if (u === 'pklTent') { addLocalSeat(q, -1.1, 0.74, Math.PI / 2, 'pkl'); addLocalSeat(q, -0.2, 0.74, Math.PI / 2, 'pkl'); addLocalSeat(q, -0.62, -0.68, -Math.PI / 2, 'pkl'); }
        else if (u === 'warung') { addLocalSeat(q, -0.78, 1.32, Math.PI / 2, 'warung'); addLocalSeat(q, 0, 1.32, Math.PI / 2, 'warung'); addLocalSeat(q, 0.78, 1.32, Math.PI / 2, 'warung'); }
        else if (u === 'cart') { addLocalSeat(q, -0.55, 0.92, Math.PI / 2, 'pkl'); addLocalSeat(q, 0.25, 0.96, Math.PI / 2, 'pkl'); }
        else if (u === 'ojolHub') { addLocalSeat(q, -0.45, 0.04, -Math.PI / 2, 'ojol'); addLocalSeat(q, 0.45, 0.04, -Math.PI / 2, 'ojol'); }
      }
      const cellSz = (!isInst && bandIdx === 0) ? CELL_S : LAZY_CELL_S;
      const ax = Math.floor(q[0] / cellSz), az = Math.floor(q[2] / cellSz);
      const ck = ((ax + 1024) << 12) | (az + 1024);
      if (isInst) {
        const mMap = instMerged[u];
        let cell = mMap.get(ck);
        if (!cell) { cell = { ax, az, items: [] }; mMap.set(ck, cell); }
        cell.items.push(n);
      } else {
        const uIdx = unitIdxMap.get(u);
        if (uIdx === undefined) continue;
        const ud = unitList[uIdx];
        const bMap = staticBands[bandIdx];
        let cell = bMap.get(ck);
        if (!cell) { cell = { ax, az, vTotal: 0, iTotal: 0, items: [] }; bMap.set(ck, cell); }
        cell.vTotal += ud.vCnt;
        cell.iTotal += ud.iCnt;
        cell.items.push(uIdx, n);
      }
    }
  }

  /* 1) Build eager band (strPier minZ=0) & pack heavy close-up bands (strMacro 1.75, strMid 2.25, strMicro 2.85, shrubs 2.05)
     into compact typed descriptors (~5 MB total vs 810 MB upfront!) streamed on demand via ctx.streetStreamer with LRU disposal! */
  const BAND_META = [
    { minZ: 0,    cast: true,  castZ: 0,    layer: 0, name: 'strPier',  lazy: false },
    { minZ: 1.75, cast: true,  castZ: 2.05, layer: 0, name: 'strMacro', lazy: true  },
    { minZ: 2.25, cast: true,  castZ: 2.55, layer: 0, name: 'strMid',   lazy: true  },
    { minZ: 2.85, cast: false, castZ: 3.2,  layer: 1, name: 'strMicro', lazy: true  },
  ];
  const lazyCells = [];
  for (let bi = 0; bi < BAND_META.length; bi++) {
    const bm = BAND_META[bi];
    for (const cell of staticBands[bi].values()) {
      const nV = cell.vTotal, nI = cell.iTotal;
      if (!nV || !nI) continue;
      const items = cell.items, cnt = items.length >> 1;
      const uIdxArr = new Uint8Array(cnt);
      const qBuf = new Float32Array(cnt * 10);
      for (let it = 0; it < cnt; it++) {
        uIdxArr[it] = items[it * 2];
        placements[items[it * 2]].copy(items[it * 2 + 1], qBuf, it * 10);
      }
      const cellSz = bm.lazy ? LAZY_CELL_S : CELL_S;
      const cx = (cell.ax + 0.5) * cellSz, cz = (cell.az + 0.5) * cellSz;
      if (!bm.lazy) {
        await maybeYield();
        const mesh = _buildStaticBandMesh(unitList, mat, streetDepthMat, CELL_S, C, uIdxArr, qBuf, cnt, nV, nI, bm, cx, cz);
        scene.add(mesh);
        MODS.push(mesh);
      } else {
        const estBytes = nV * 34 + nI * (nV > 65535 ? 4 : 2);
        lazyCells.push({ kind: 'static', bm, uIdxArr, qBuf, cnt, nV, nI, cx, cz, minZ: bm.minZ, cast: bm.cast, castZ: bm.castZ, estBytes, mesh: null, lastFrame: 0 });
      }
    }
  }

  /* 2) Pack 5 botanical shrub pools into lazy streamed cells (zero upfront GPU/CPU spike; built only when zoomed in!) */
  const SHRUB_CFG = [
    { key: 'shrub',      geo: U.shrub,      mat: shrubMat, dmat: shrubDepthMat, minZ: 2.05, cast: false, castZ: 2.6, layer: 1 },
    { key: 'shrubBloom', geo: U.shrubBloom, mat: shrubMat, dmat: shrubDepthMat, minZ: 2.05, cast: false, castZ: 2.6, layer: 1 },
    { key: 'shrubGrass', geo: U.shrubGrass, mat: shrubMat, dmat: shrubDepthMat, minZ: 2.05, cast: false, castZ: 2.6, layer: 1 },
    { key: 'shrubPucuk', geo: U.shrubPucuk, mat: shrubMat, dmat: shrubDepthMat, minZ: 2.05, cast: false, castZ: 2.6, layer: 1 },
    { key: 'shrubPalm',  geo: U.shrubPalm,  mat: shrubMat, dmat: shrubDepthMat, minZ: 2.05, cast: false, castZ: 2.6, layer: 1 },
  ];
  for (let ci = 0; ci < SHRUB_CFG.length; ci++) {
    const cfg = SHRUB_CFG[ci];
    for (const cell of instMerged[cfg.key].values()) {
      const part = cell.items, cnt = part.length;
      if (!cnt) continue;
      const qBuf = new Float32Array(cnt * 10);
      for (let i = 0; i < cnt; i++) {
        I[cfg.key].copy(part[i], qBuf, i * 10);
      }
      lazyCells.push({
        kind: 'shrub', cfg, qBuf, cnt,
        cx: (cell.ax + 0.5) * LAZY_CELL_S, cz: (cell.az + 0.5) * LAZY_CELL_S,
        minZ: cfg.minZ, cast: cfg.cast, castZ: cfg.castZ, estBytes: cnt * 76, mesh: null, lastFrame: 0,
      });
    }
  }

  const streetStreamRoot = new THREE.Group();
  streetStreamRoot.name = 'StreetStreamRoot';
  streetStreamRoot.matrixAutoUpdate = false;
  streetStreamRoot.updateMatrix();
  scene.add(streetStreamRoot);
  const maxResidentBytes = (ctx.CFG?.memLean ? 12 : (mLiteStr ? 20 : 48)) * 1048576;
  const streetStreamer = createStreetStreamer({
    ctx, scene, streetStreamRoot, lazyCells, unitList, mat, streetDepthMat, SHRUB_CFG, CELL_S: LAZY_CELL_S, maxResidentBytes,
  });
  ctx.streetStreamer = streetStreamer;
  ctx.disaster?.props?.onStreetReady();
  window.__streetStreamer = streetStreamer;
  ctx.resources?.createScope?.('street-stream')?.trackCleanup?.(() => streetStreamer.dispose());

  window.__osmSignage = buildOsmSignageMeshes({
    nameplates: _osmNameplates,
    rppjSigns: _osmRppjSigns,
    rambuSigns: _osmRambuSigns,
    scene,
    MODS,
    cellSize: CELL_S,
    patch: ctx.patch,
  });
  window.__PKL_SPOTS = PKL_SPOTS_LOC;
  window.__roadDrop = nRoadDrop;
  window.__street = { counts: Object.fromEntries(Object.entries(I).map(([k, v]) => [k, v.length])), nEmpty, cells: NX * NZ, lazyCells: lazyCells.length, parkedRouted: nParkedCar + nParkedMoto };
  _sfMark('meshEmit');
  if (typeof window !== 'undefined') window.__sfProf = _sfP;
  /* Immediately release ~250k+ scratch placement arrays, sterile grid & cell maps so V8 GC reclaims ~350-550 MB right after build! */
  for (const k in I) I[k].clear();
  for (let bi = 0; bi < staticBands.length; bi++) staticBands[bi].clear();
  for (const k in instMerged) instMerged[k].clear();
  _STERILE_G.clear();
  _sterileEntries.length = 0;
  if (Array.isArray(window.__EXTRA_SHRUBS)) window.__EXTRA_SHRUBS.length = 0;
  window.__modKey = '';
}

  Object.assign(ctx, {
    HSTAND, STOPS, inBld, roadNear, updateSignals
  });
}
