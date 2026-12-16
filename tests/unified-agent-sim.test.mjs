import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  WALK_STRIDE_LEN_M,
  JOG_STRIDE_LEN_M,
  ARCH_COMMUTER,
  ARCH_OFFICE,
  ARCH_SHOPPER,
  ARCH_STAFF,
  LOD_NEAR,
  LOD_MID,
  LOD_FAR,
  wrapAngleDelta,
  lerpAngle,
  stepDampedYaw,
  evaluateWorldContext,
  assignAgentArchetype,
  computeArchetypeOutdoorActivity,
  isAgentScheduledIndoors,
  chooseContextualPedAction,
  classifySimLod,
  PedSeparationGrid,
  stepHumanKinematics,
  evaluateMotoSublaneFilter,
  HumanInterpPool,
  TrafficInterpPool,
} from '../src/sim/unified-agent-kernel.js';

test('Layer 1: shared WorldContext & Utility AI drive contextual Jakarta diurnal/rain behavior with zero roleScale shrinking', () => {
  const wAM = evaluateWorldContext(7.5, 'work', 0.0, 0.6);
  const wMid = evaluateWorldContext(12.5, 'work', 0.0, 0.3);
  const wPM = evaluateWorldContext(17.75, 'work', 0.0, 0.8);
  const wNight = evaluateWorldContext(20.5, 'work', 0.0, 0.35);
  const wLate = evaluateWorldContext(2.5, 'work', 0.0, 0.05);
  const wRain = evaluateWorldContext(17.5, 'work', 0.85, 0.75);

  assert.ok(wAM.morningCommute > 0.9, 'morning commute must peak at 07:30');
  assert.ok(wMid.middayCommercial > 0.9, 'midday commercial must peak at 12:30');
  assert.ok(wPM.eveningRush > 0.9, 'evening rush must peak at 17:45');
  assert.ok(wNight.nightLeisure > 0.85, 'night leisure must peak at 20:30');
  assert.ok(wLate.lateNight > 0.9, 'lateNight must peak at 02:30');

  /* Rain without umbrella near canopy shelter -> immediate shelter priority */
  const actRain = chooseContextualPedAction({
    archetype: ARCH_COMMUTER,
    wCtx: wRain,
    localRain: 0.85,
    hasUmb: false,
    nearShelter: true,
    nearPortalKind: 'station',
    hasSeat: true,
    canHail: true,
    roll01: 0.5,
  });
  assert.equal(actRain, 'shelter');

  /* Office workers active at 07:30/17:45, mostly indoors at 02:30; staff always active */
  assert.ok(computeArchetypeOutdoorActivity(ARCH_OFFICE, undefined, wAM) > 0.85);
  assert.ok(computeArchetypeOutdoorActivity(ARCH_OFFICE, undefined, wLate) < 0.15);
  assert.equal(computeArchetypeOutdoorActivity(ARCH_STAFF, 'petugas_tj', wLate), 1.0);
  assert.equal(isAgentScheduledIndoors(ARCH_OFFICE, undefined, wLate, 0.5), true);
  assert.equal(assignAgentArchetype('petugas_tj', 7), ARCH_STAFF);

  /* Source contract: zero roleScale dwarf-shrinking assignments & GPU 22-bone BAT rig wired in trains-peds-life.js */
  const pedSrc = fs.readFileSync('src/sim/trains-peds-life.js', 'utf8');
  const rigSrc = fs.readFileSync('src/sim/human-rig-bat.js', 'utf8');
  assert.equal(/\broleScale\s*=/.test(pedSrc), false, 'roleScale shrinking assignment must never return');
  assert.ok(pedSrc.includes("from './human-rig-bat.js'"), 'trains-peds-life.js must import GPU 22-bone BAT rig from human-rig-bat.js');
  assert.ok(pedSrc.includes('createHumanGeometry()') && pedSrc.includes('createHumanMaterials('), 'trains-peds-life.js must instantiate procedural BAT geometry & materials');
  assert.ok(pedSrc.includes("setAttribute('aAnim0'") && pedSrc.includes("setAttribute('aAnim1'") && pedSrc.includes("setAttribute('aMeta'"), 'pedMesh must bind instanced aAnim0/aAnim1/aMeta attributes');
  assert.ok(pedSrc.includes('pedMesh.customDepthMaterial = pedDepthMat'), 'pedMesh must attach animated customDepthMaterial for pose-accurate DYN shadows');
  assert.ok(rigSrc.includes('attribute vec4 aAnim0;') && rigSrc.includes('attribute vec4 aAnim1;') && rigSrc.includes('attribute vec4 aMeta;'), 'BAT shader must declare separate aAnim0/aAnim1/aMeta so aMeta.x clothing seed never strobes');
  assert.ok(rigSrc.includes("_pedFetchClipBone(cA, aAnim0.y") && rigSrc.includes("'ped3'") && rigSrc.includes("'pedUmb'") && rigSrc.includes("'pedDepth'"), 'BAT rig must drive phase from displacement-locked aAnim0.y and keep ped3/pedUmb/pedDepth material keys');
});

test('Layer 2: 3-tier LOD classification and O(1) PedSeparationGrid avoid ghost overlaps with zero NaN', () => {
  assert.equal(classifySimLod(80 * 80, true), LOD_NEAR);
  assert.equal(classifySimLod(320 * 320, true), LOD_MID);
  assert.equal(classifySimLod(800 * 800, true), LOD_FAR);
  assert.equal(classifySimLod(20 * 20, false), LOD_FAR);

  const grid = new PedSeparationGrid(64, 128, 2.5);
  grid.insert(1, 10.0, 20.0);
  grid.insert(2, 10.35, 20.0); // 0.35 m apart (< 0.72 m personal space)
  grid.insert(3, 50.0, 50.0); // far away

  const out = [0, 0];
  const n1 = grid.computePush(1, 10.0, 20.0, out, 0.72);
  assert.equal(n1, 1);
  assert.ok(out[0] < -0.4 && Number.isFinite(out[0]) && Number.isFinite(out[1]), 'agent 1 must be pushed -X away from agent 2');

  const n3 = grid.computePush(3, 50.0, 50.0, out, 0.72);
  assert.equal(n3, 0);
  assert.equal(out[0], 0);
  assert.equal(out[1], 0);
});

test('Layer 3: stride-locked human kinematics prevent foot sliding and damped yaw prevents instant rotation snap', () => {
  /* Branch-cut shortest arc + rate limit check */
  const y0 = 3.08;
  const yTarget = -3.08; // only ~0.123 rad across +PI/-PI boundary!
  const y1 = stepDampedYaw(y0, yTarget, 0.05, 7.0, 5.4);
  assert.ok(Math.abs(wrapAngleDelta(y0, y1)) <= 5.4 * 0.05 + 1e-6);
  assert.ok(Math.abs(wrapAngleDelta(y1, yTarget)) < Math.abs(wrapAngleDelta(y0, yTarget)));

  /* 180-degree instant flip MUST NOT snap in one tick */
  const yFlip = stepDampedYaw(0, Math.PI, 0.05, 7.0, 5.4);
  assert.ok(Math.abs(wrapAngleDelta(0, yFlip)) <= 5.4 * 0.05 + 1e-6, '180 deg turn must respect maxYawRate');

  /* Exact displacement-to-stride phase lock (ZERO foot sliding) */
  const st = { speed: 0, yaw: 0, stridePh: 0, mvSmooth: 0, lean: 0 };
  let totalDisp = 0;
  for (let i = 0; i < 60; i++) {
    const ds = 1.25 * 0.05;
    totalDisp += ds;
    stepHumanKinematics(st, ds, 1.25, 0.4, 0.05, false);
  }
  const impliedDist = (st.stridePh / Math.PI) * WALK_STRIDE_LEN_M;
  assert.ok(Math.abs(impliedDist - totalDisp) < 1e-4, `foot sliding detected: implied=${impliedDist}, actual=${totalDisp}`);
  assert.ok(st.mvSmooth > 0.85 && st.mvSmooth <= 1.15);

  /* Jog stride lock */
  const jog = { speed: 0, yaw: 0, stridePh: 0, mvSmooth: 0, lean: 0 };
  stepHumanKinematics(jog, 0.48, 2.2, 0.0, 0.05, true);
  assert.ok(Math.abs((jog.stridePh / Math.PI) * JOG_STRIDE_LEN_M - 0.48) < 1e-5);
});

test('Layer 3: contextual motorcycle sublane filtering engages only with physical clearance and merges back in free flow', () => {
  const out = { split: false, side: 1, lat: 0, latVel: 0 };

  /* Boxed in on both sides behind slow car -> must NOT clip into adjacent vehicles */
  evaluateMotoSublaneFilter({
    curLat: 0, curSplit: false, curSide: 1, speed: 3.0, leadGap: 6.0, leadV: 1.5,
    leadIsMoto: false, canSplitRoad: true, laneIdx: 1, numLanes: 3,
    leftClear: false, rightClear: false, baseLaneLat: 0, dt: 0.05, out,
  });
  assert.equal(out.split, false, 'moto must stay centered when boxed in on both sides');

  /* Congested behind car with right sublane clear -> engages filtering smoothly */
  evaluateMotoSublaneFilter({
    curLat: 0, curSplit: false, curSide: 1, speed: 3.0, leadGap: 7.0, leadV: 1.8,
    leadIsMoto: false, canSplitRoad: true, laneIdx: 0, numLanes: 2,
    leftClear: false, rightClear: true, baseLaneLat: 0, dt: 0.05, out,
  });
  assert.equal(out.split, true);
  assert.equal(out.side, 1);
  assert.ok(out.lat > 0 && out.lat < 0.3, 'lateral filter movement must be smooth, not instant snap');
  assert.ok(out.latVel > 0 && out.latVel <= 1.85 + 1e-5);

  /* Free flow -> disengages filtering and drifts back toward lane center */
  evaluateMotoSublaneFilter({
    curLat: 1.4, curSplit: true, curSide: 1, speed: 11.0, leadGap: 32.0, leadV: 12.0,
    leadIsMoto: false, canSplitRoad: true, laneIdx: 0, numLanes: 2,
    leftClear: true, rightClear: true, baseLaneLat: 0, dt: 0.05, out,
  });
  assert.equal(out.split, false);
  assert.ok(out.lat < 1.4 && out.lat > 1.1, 'return to lane center must be smoothly damped');
});

test('Layer 4: HumanInterpPool, TrafficInterpPool & frame-loop deliver shortest-arc 60/120Hz render interpolation', () => {
  /* Shortest-arc lerp across +-PI branch cut */
  const midAng = lerpAngle(3.04, -3.04, 0.5);
  assert.ok(Math.abs(Math.abs(midAng) - Math.PI) < 0.02, `expected ~PI midpoint across branch cut, got ${midAng}`);

  const hp = new HumanInterpPool(16);
  hp.push(
    0, 0.2, 0, 3.04, 0.5, 1.0, 0.0, 0.0, 0.0, 1.05,
    2, 0.2, 4, -3.04, 1.0, 3.0, 0.5, 0.8, 0.1, 1.05,
    12.3, 0, 0.4, 0.8, 0.2, 0.2, 0.1, 0.4, 0.9
  );
  const hs = {};
  hp.sampleInto(0, 0.5, hs);
  assert.ok(Math.abs(hs.x - 1.0) < 1e-5 && Math.abs(hs.z - 2.0) < 1e-5);
  assert.ok(Math.abs(hs.ph - 2.0) < 1e-5 && Math.abs(hs.mv - 0.75) < 1e-5);
  assert.ok(Math.abs(Math.abs(hs.yaw) - Math.PI) < 0.02);

  const tp = new TrafficInterpPool(16);
  tp.pX[0] = 10; tp.pY[0] = 0; tp.pZ[0] = 20; tp.pYaw[0] = 0.0; tp.pPit[0] = 0.0; tp.pRol[0] = 0.0; tp.pBrk[0] = 0.0;
  tp.cX[0] = 14; tp.cY[0] = 0; tp.cZ[0] = 28; tp.cYaw[0] = 0.4; tp.cPit[0] = 0.02; tp.cRol[0] = -0.1; tp.cBrk[0] = 1.0;
  tp.count = 1;
  const ts = {};
  tp.sampleFrontInto(0, 0.25, ts);
  assert.ok(Math.abs(ts.x - 11.0) < 1e-5 && Math.abs(ts.z - 22.0) < 1e-5);
  assert.ok(Math.abs(ts.yaw - 0.1) < 1e-5 && Math.abs(ts.brk - 0.25) < 1e-5);

  /* Verify frame-loop wires BOTH 60/120Hz render interpolators decoupled from fixed-timestep accumulators */
  const loopSrc = fs.readFileSync('src/loop/frame-loop.js', 'utf8');
  assert.ok(loopSrc.includes('ctx.interpolateTraffic(trAlpha)'), 'frame-loop must call interpolateTraffic every render frame');
  assert.ok(loopSrc.includes('ctx.interpolatePeds(pedAlpha)'), 'frame-loop must call interpolatePeds every render frame');
});

test('Traffic non-overlap, zero-drift steering, and zoom-out road stripe visibility invariants', () => {
  const trSrc = fs.readFileSync('src/sim/traffic.js', 'utf8');
  assert.ok(trSrc.includes('const _sameLaneBlocks ='), 'same-lane leader check must use physical half-width lateral clearance, not boolean split');
  assert.ok(trSrc.includes('let hardCrossBlock = false;'), 'intersection conflict avoidance must enforce hard non-penetration stop clamp');
  assert.equal(trSrc.includes('if (eVis && !atGreenLight &&'), false, 'green lights must never disable physical cross-traffic occupancy guard');
  assert.ok(trSrc.includes('let targetSteerYaw = yaw;'), 'chassis heading must align with real travel vector to eliminate sideways crab-drifting');

  const gndSrc = fs.readFileSync('src/world/ground.js', 'utf8');
  assert.equal(gndSrc.includes('mk *= 1.0 - smoothstep(0.06, 0.18, acFw);'), false, 'road markings must not vanish at moderate zoom-out (acFw=0.18)');
  assert.ok(gndSrc.includes('float mkCov = clamp(0.30 / max(0.30, acFw), 0.20, 1.0)'), 'road markings must use energy-conserving screen-space coverage AA without altering asphalt color');
});
