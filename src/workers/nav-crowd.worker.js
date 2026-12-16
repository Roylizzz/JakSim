/**
 * Off-Thread Citywide Hierarchical A* & Local 2.5D ORCA Crowd Navigation Web Worker for JakSim.
 *
 * Driven by `createBoundedWorkerPool` (`src/core/world-streamer.js`) via `src/sim/local-crowd-nav.js`.
 * Transfers flat TypedArray results zero-copy back to the main thread. Zero Math.random().
 */

import { CrowdNavEngine } from '../sim/local-crowd-nav.js';

let engine = new CrowdNavEngine();

self.onmessage = (ev) => {
  const msg = ev.data;
  if (!msg || !msg.op) return;
  const id = msg.id | 0;

  try {
    if (msg.op === 'init') {
      engine.dispose();
      engine = new CrowdNavEngine(msg.config || {});
      if (id > 0) self.postMessage({ id, op: 'init', ok: true, stats: engine.getStats() });
      return;
    }

    if (msg.op === 'loadGraph') {
      const info = engine.loadNavGraph(msg.csr);
      if (id > 0) self.postMessage({ id, op: 'loadGraph', ok: true, info });
      return;
    }

    if (msg.op === 'loadStaticObstacles') {
      engine.obstacles.loadStaticBuffers(msg.snap);
      if (id > 0) self.postMessage({ id, op: 'loadStaticObstacles', ok: true, stats: engine.getStats().obstacles });
      return;
    }

    if (msg.op === 'syncObstacles') {
      if (msg.replace) engine.obstacles.clearStaticObstacles();
      if (msg.buildings) engine.obstacles.ingestBuildings(msg.buildings);
      if (msg.aabbBuf) engine.obstacles.ingestObstacleAabbs(msg.aabbBuf, msg.aabbCount ?? -1);
      if (msg.treeData || msg.extraTrees) engine.obstacles.ingestTreeData(msg.treeData, msg.extraTrees);
      if (msg.props) engine.obstacles.ingestStreetProps(msg.props);
      if (id > 0) self.postMessage({ id, op: 'syncObstacles', ok: true, stats: engine.getStats().obstacles });
      return;
    }

    if (msg.op === 'loadHazardBuffers') {
      engine.obstacles.loadHazardBuffers(msg.snap);
      if (id > 0) self.postMessage({ id, op: 'loadHazardBuffers', ok: true, stats: engine.getStats().obstacles });
      return;
    }

    if (msg.op === 'setHazards') {
      engine.obstacles.setDisasterHazards(msg.hazards || {});
      if (id > 0) self.postMessage({ id, op: 'setHazards', ok: true, stats: engine.getStats().obstacles });
      return;
    }

    if (msg.op === 'blockRadius') {
      const n = engine.blockDisasterRadius(msg.x, msg.z, msg.radius, msg.flag, msg.layerFilter ?? null);
      if (id > 0) self.postMessage({ id, op: 'blockRadius', ok: true, blocked: n });
      return;
    }

    if (msg.op === 'clearDisaster') {
      engine.clearDisasterState();
      if (id > 0) self.postMessage({ id, op: 'clearDisaster', ok: true });
      return;
    }

    if (msg.op === 'setVehicles') {
      engine.setVehicles(msg.vehBuf, msg.count);
      if (id > 0) self.postMessage({ id, op: 'setVehicles', ok: true });
      return;
    }

    if (msg.op === 'findPath') {
      const path = engine.findPath(msg.startId, msg.goalId, msg.opts || {});
      const copy = new Int32Array(path);
      self.postMessage({ id, op: 'findPath', ok: true, pathBuf: copy.buffer }, [copy.buffer]);
      return;
    }

    if (msg.op === 'stepCrowd') {
      const n = msg.count | 0;
      const soa = {
        count: n,
        posX: new Float32Array(msg.pX),
        posY: new Float32Array(msg.pY),
        posZ: new Float32Array(msg.pZ),
        velX: new Float32Array(msg.vX),
        velZ: new Float32Array(msg.vZ),
        prefVx: new Float32Array(msg.pfX),
        prefVz: new Float32Array(msg.pfZ),
        radius: new Float32Array(msg.rad),
        maxSpeed: new Float32Array(msg.mSp),
        flags: new Uint16Array(msg.flg),
      };
      const res = engine.stepCrowd(soa, msg.dt, msg.integrate !== false);
      const posX = res.posX.slice(0, res.count);
      const posY = res.posY.slice(0, res.count);
      const posZ = res.posZ.slice(0, res.count);
      const outVx = res.outVx.slice(0, res.count);
      const outVz = res.outVz.slice(0, res.count);
      self.postMessage(
        {
          id,
          op: 'stepCrowd',
          ok: true,
          count: res.count,
          posX: posX.buffer,
          posY: posY.buffer,
          posZ: posZ.buffer,
          outVx: outVx.buffer,
          outVz: outVz.buffer,
          stepMs: res.stepMs,
          penetrationsResolved: res.penetrationsResolved,
        },
        [posX.buffer, posY.buffer, posZ.buffer, outVx.buffer, outVz.buffer]
      );
      return;
    }

    if (msg.op === 'getStats') {
      self.postMessage({ id, op: 'getStats', ok: true, stats: engine.getStats() });
    }
  } catch (err) {
    if (id > 0) {
      self.postMessage({ id, op: msg.op, ok: false, error: err?.message || String(err) });
    }
  }
};
