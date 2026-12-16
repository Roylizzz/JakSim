import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import * as THREE from 'three';
import {
  buildJunctionTopology,
  UnifiedJunctionController,
  CTRL_SIGNALIZED,
} from '../src/sim/junction-control.js';
import { buildUnifiedApillSystem } from '../src/world/streetscape/apill-system.js';

function makeLinePL(pts) {
  const c = [0];
  for (let i = 1; i < pts.length; i++) {
    c.push(c[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  }
  const L = c[c.length - 1];
  return {
    p: pts, c, L,
    at(s) {
      const sc = Math.max(0, Math.min(L, s));
      for (let i = 0; i < pts.length - 1; i++) {
        if (sc <= c[i + 1] + 1e-6 || i === pts.length - 2) {
          const sl = Math.max(1e-6, c[i + 1] - c[i]);
          const u = (sc - c[i]) / sl;
          return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u, (pts[i + 1][0] - pts[i][0]) / sl, (pts[i + 1][1] - pts[i][1]) / sl];
        }
      }
      return [pts[0][0], pts[0][1], 1, 0];
    },
  };
}

test('APILL: 2-axis opposing phasing raises green duty (>=33%), 0 sigStateCompat mismatches, Thamrin×Kebon Sirih unified', () => {
  const raw = JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../public/data/jakpus.json.gz', import.meta.url))).toString());
  const Qd = raw.find(f => f.k === 'meta')?.q || 0.5;
  const DRIVE = new Set(['motorway','motorway_link','trunk','trunk_link','primary','primary_link','secondary','secondary_link','tertiary','tertiary_link','residential','unclassified','living_street','busway']);
  const roads = raw.filter(f => f.k === 'r' && DRIVE.has(f.c) && f.p && f.p.length >= 4);
  const sigRaw = raw.find(f => f.k === 'sig')?.d || [];
  const sigNodes = [];
  for (let i = 0; i < sigRaw.length; i += 2) sigNodes.push({ id: `osm_${i >> 1}`, x: sigRaw[i] * Qd, z: sigRaw[i + 1] * Qd });
  const nodeMap = new Map();
  const edges = [];
  const getNode = (x, z, y) => {
    const k = `${Math.round(x * 2)},${Math.round(z * 2)},${Math.round(y / 3.2)}`;
    let n = nodeMap.get(k);
    if (!n) { n = { id: nodeMap.size, x, z, y, inn: [], out: [] }; nodeMap.set(k, n); }
    return n;
  };
  for (const r of roads) {
    const pts = [];
    for (let i = 0; i < r.p.length; i += 2) pts.push([r.p[i] * Qd, r.p[i + 1] * Qd]);
    if (makeLinePL(pts).L < 2.2) continue;
    const y = r.y || 0.3;
    const add = (pArr, rev) => {
      const pl = makeLinePL(pArr);
      const a = getNode(pArr[0][0], pArr[0][1], y);
      const b = getNode(pArr[pArr.length - 1][0], pArr[pArr.length - 1][1], y);
      const e = { i: edges.length, r, pl, lanes: Array.from({ length: Math.max(1, r.ln || 1) }, () => pl), isToll: r.c === 'motorway' || r.c === 'motorway_link', isArtery: r.c === 'trunk' || r.c === 'primary' || r.c === 'secondary', bus: r.c === 'busway', rev, sStart: 0, out: [] };
      a.out.push(e); b.inn.push(e); edges.push(e);
    };
    add(pts, false);
    if (!r.o) add(pts.slice().reverse(), true);
  }
  for (const n of nodeMap.values()) for (const e of n.inn) e.out = n.out.filter(o => !(o.r === e.r && o.rev !== e.rev));

  const topo = buildJunctionTopology({ nodes: nodeMap, edges, sigNodes });
  const ctrl = new UnifiedJunctionController(topo);

  let greenSum = 0, armCnt = 0, compatMismatch = 0;
  for (const j of topo.signalizedJunctions) {
    for (const a of j.arms) {
      if (a.isToll) continue;
      armCnt++;
      const ph = j.plan.phases[a.phaseIdx];
      greenSum += ph.baseGreen / j.plan.totalCycle;
      const v1 = ctrl.getMovementSignal(j.id, a.armIdx, 0);
      const v2 = ctrl.sigStateCompat(a.edge.light.sig, a.edge.light.grp);
      if ((v1 === 'G' || v1 === 'g') !== (v2 === 'g')) compatMismatch++;
    }
  }
  const avgDuty = (greenSum / Math.max(1, armCnt)) * 100;
  assert.ok(avgDuty >= 33.0, `average green duty cycle must be >= 33%, got ${avgDuty.toFixed(1)}%`);
  assert.equal(compatMismatch, 0, `sigStateCompat must have 0 mismatches, got ${compatMismatch}`);
  const thamrinKs = topo.signalizedJunctions.find(j => Math.hypot(j.x + 497, j.z + 34) < 50);
  assert.ok(thamrinKs && thamrinKs.arms.length >= 4, 'Thamrin×Kebon Sirih must be a unified multi-arm signalized junction');
  assert.equal(ctrl.verifyIntergreenSafety(), 0);
});

test('APILL: blackout off aspect renders [0,0,0] (never red), visors arch above +Y, deferred queue drains, and 2-VIS hard red clamp exists', () => {
  const scene = new THREE.Scene();
  const pending = [{ x: 108, z: 20, yaw: 0, opts: { armLen: 3.5 } }];
  const ctx = { apillRegistry: { _pendingLandmarkApills: pending } };
  let curState = { veh: 'off', ped: 'off', blackout: true };
  const jc = {
    signalized: [{ id: 0, x: 100, z: 20, arms: [{ stopX: 100, stopZ: 20, stopTx: 0, stopTz: -1, roadWidth: 10 }] }],
    simTime: 0,
    getArmVisualState: () => curState,
    getAuditSnapshot: () => ({}),
  };
  const sys = buildUnifiedApillSystem({ ctx, scene, patch: m => m, junctionController: jc });
  // Deferred Stage-1 landmark pole must drain cleanly
  assert.equal(sys.getAudit().apillLandmarkSynced, 1);
  // Blackout 'off' must set RGB [0,0,0], NEVER red [1,0,0]!
  const col = sys.groups.cantGroup.cells[0].mLens.instanceColor.array;
  assert.deepEqual([col[0], col[1], col[2]], [0, 0, 0], 'blackout off aspect must be dark [0,0,0], not red');
  // Switching to green must upload [0,0,1] cleanly
  curState = { veh: 'g', ped: 'r', blackout: false };
  sys.updateSignals();
  assert.deepEqual([col[0], col[1], col[2]], [0, 0, 1], 'green aspect must upload [0,0,1]');
  assert.equal(sys.getAudit().apillLiveAspects.g, 2);

  // Source contracts: visor hood rotates -PI/2 (+Y brow), street-furniture assigns ctx.updateSignals immediately, traffic.js clamps 2-VIS redHardMaxS
  const apillSrc = fs.readFileSync(new URL('../src/world/streetscape/apill-system.js', import.meta.url), 'utf8');
  const sfSrc = fs.readFileSync(new URL('../src/world/streetscape/street-furniture.js', import.meta.url), 'utf8');
  const trSrc = fs.readFileSync(new URL('../src/sim/traffic.js', import.meta.url), 'utf8');
  assert.match(apillSrc, /g\.rotateX\(-Math\.PI \* 0\.5\)/, 'visor hood must rotate -PI/2 so brow arches over +Y top of lens');
  assert.match(apillSrc, /setUsage\(THREE\.DynamicDrawUsage\)/, 'APILL lens instanceColor must use DynamicDrawUsage');
  assert.match(sfSrc, /const updateSignals = apillSystem\.updateSignals;\s*ctx\.updateSignals = updateSignals;/, 'ctx.updateSignals must bind immediately after APILL build');
  assert.match(trSrc, /let redHardMaxS = Infinity;[\s\S]*if \(redHardMaxS < Infinity && me\.s > redHardMaxS\)/, '2-VIS must enforce redHardMaxS stop-line clamp');
});
