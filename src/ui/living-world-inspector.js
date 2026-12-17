/**
 * JakSim Living World Intelligence Inspector & 3D Diagnostic Overlay (Dev-Only, Lazy Loaded).
 *
 * Loaded ONLY when `?inspector=1`, `Alt+Shift+I`, or `window.__toggleLivingInspector()` is invoked.
 * Inspects Humans (`PEDS`), Vehicles (`VEH` + parked bays), Animals (`animalLedger`),
 * Buildings (`CITY_INTEL` + `bldgOccGpu` + `worldStore.reservations`), and Active Events (`trafficEvents`).
 *
 * Zero new `patch()` keys (`SimDebugOverlay` uses unpatched `LineBasicMaterial` with `userData.dyn = true`).
 */

import * as THREE from 'three';
import { GOAL_NAMES, WAIT_REASON_NAMES } from '../sim/citizen-ledger.js';
import { STOP_REASON_NAMES } from '../sim/vehicle-ledger.js';
import { ANIMAL_STATE_NAMES, ANIMAL_DOG } from '../sim/animal-ecology.js';

const _projV = new THREE.Vector3();

function _projectToScreen(cam, x, y, z, w, h) {
  _projV.set(x, y, z).project(cam);
  if (_projV.z < -1 || _projV.z > 1) return null;
  return {
    sx: (_projV.x * 0.5 + 0.5) * w,
    sy: (-_projV.y * 0.5 + 0.5) * h,
    ndcZ: _projV.z,
  };
}

/**
 * Pick nearest living entity (Human -> Vehicle -> Animal -> Event -> Building) in screen space.
 */
export function pickLivingWorld(ctx, clientX, clientY) {
  const cam = ctx.state?.cam;
  const canvas = ctx.canvas;
  if (!cam || !canvas) return null;
  const rect = canvas.getBoundingClientRect();
  const sx = clientX - rect.left;
  const sy = clientY - rect.top;
  const w = Math.max(1, rect.width);
  const h = Math.max(1, rect.height);

  let best = null;
  let bestD = 34;

  /* 1) Active Micro/Meso Humans */
  const peds = ctx.PEDS || [];
  for (let i = 0; i < peds.length; i++) {
    const p = peds[i];
    if (!p || !p.active || p.st === 'inside_portal' || p.st === 'in_vehicle') continue;
    const pr = _projectToScreen(cam, p.x, (p.y || 0.2) + 0.9, p.z, w, h);
    if (!pr) continue;
    const d = Math.hypot(pr.sx - sx, pr.sy - sy);
    if (d < bestD) {
      bestD = d;
      best = { kind: 'human', ref: p, x: p.x, y: p.y || 0.2, z: p.z, distPx: d };
    }
  }

  /* 2) Active Vehicles */
  const vehs = ctx.VEH || [];
  for (let i = 0; i < vehs.length; i++) {
    const v = vehs[i];
    if (!v || !v.hasRp) continue;
    const pr = _projectToScreen(cam, v.rpx, (v._sY || 0.2) + 0.8, v.rpz, w, h);
    if (!pr) continue;
    const d = Math.hypot(pr.sx - sx, pr.sy - sy);
    if (d < bestD + 6) {
      bestD = Math.min(bestD, d);
      best = { kind: 'vehicle', ref: v, x: v.rpx, y: v._sY || 0.2, z: v.rpz, distPx: d };
    }
  }

  /* 3) Live Animals (Cats & Dogs) */
  const al = ctx.animalLedger;
  if (al && al.count > 0) {
    const camX = ctx.CAM?.cur?.x ?? 0, camZ = ctx.CAM?.cur?.z ?? 0;
    for (let i = 0; i < al.count; i++) {
      const ax = al.posX[i], az = al.posZ[i];
      if (Math.abs(ax - camX) > 300 || Math.abs(az - camZ) > 300) continue;
      const pr = _projectToScreen(cam, ax, (al.posY[i] || 0.2) + 0.35, az, w, h);
      if (!pr) continue;
      const d = Math.hypot(pr.sx - sx, pr.sy - sy);
      if (d < bestD) {
        bestD = d;
        best = { kind: 'animal', ref: i, x: ax, y: al.posY[i] || 0.2, z: az, distPx: d };
      }
    }
  }

  /* 4) Active Citywide Events */
  const evDir = ctx.trafficEvents;
  if (evDir) {
    const evs = evDir.getActiveCityEvents?.() || [];
    for (let i = 0; i < evs.length; i++) {
      const ev = evs[i];
      const pr = _projectToScreen(cam, ev.x, 2.0, ev.z, w, h);
      if (!pr) continue;
      const d = Math.hypot(pr.sx - sx, pr.sy - sy);
      if (d < 40 && (!best || d < bestD)) {
        bestD = d;
        best = { kind: 'event', ref: ev, x: ev.x, y: 2.0, z: ev.z, distPx: d };
      }
    }
  }

  /* 5) Semantic Buildings (fallback within 48 px) */
  const intel = ctx.CITY_INTEL;
  if (!best && intel && intel.items) {
    const camX = ctx.CAM?.cur?.x ?? 0, camZ = ctx.CAM?.cur?.z ?? 0;
    let bBest = null, bBestD = 54;
    for (let i = 0; i < intel.items.length; i++) {
      const a = intel.items[i];
      if (!a || Math.abs(a.x - camX) > 420 || Math.abs(a.z - camZ) > 420) continue;
      const pr = _projectToScreen(cam, a.x, (a.y || 0.2) + 4.0, a.z, w, h);
      if (!pr) continue;
      const d = Math.hypot(pr.sx - sx, pr.sy - sy);
      if (d < bBestD) {
        bBestD = d;
        bBest = { kind: 'building', ref: a, x: a.x, y: a.y || 0.2, z: a.z, distPx: d };
      }
    }
    best = bBest;
  }

  return best;
}

export function initLivingWorldInspector(ctx) {
  if (ctx._livingInspector) return ctx._livingInspector;

  let open = true;
  let overlayOn = true;
  let selected = null;
  let timerId = null;

  /* 3D Diagnostic Vector Overlay (unpatched LineBasicMaterial, 0 new patch() keys!) */
  const maxLines = 64;
  const linePos = new Float32Array(maxLines * 2 * 3);
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.BufferAttribute(linePos, 3));
  lineGeo.setDrawRange(0, 0);
  const lineMat = new THREE.LineBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.9, depthTest: false });
  const overlayMesh = new THREE.LineSegments(lineGeo, lineMat);
  overlayMesh.name = 'livingWorldDebugOverlay';
  overlayMesh.frustumCulled = false;
  overlayMesh.renderOrder = 999;
  overlayMesh.userData.dyn = true;
  ctx.scene?.add(overlayMesh);

  /* Clean UI obeying Alex's design blacklist (Bricolage Grotesque + JetBrains Mono, 2 weights, 4 scales, 1 surface + 1 accent) */
  const panel = document.createElement('aside');
  panel.id = 'livingWorldInspector';
  panel.style.cssText = [
    'position:fixed;top:64px;right:12px;width:320px;max-height:76vh;overflow:auto;z-index:9990;',
    'background:rgba(15,18,24,0.92);color:#e5e7eb;border-radius:8px;padding:12px;',
    "font-family:'Bricolage Grotesque',system-ui,sans-serif;font-size:12px;line-height:1.45;",
    'backdrop-filter:blur(10px);pointer-events:auto;',
  ].join('');
  document.body.appendChild(panel);

  const header = document.createElement('div');
  header.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;';
  const title = document.createElement('div');
  title.textContent = 'Living World Inspector';
  title.style.cssText = 'font-size:14px;font-weight:700;color:#10b981;';
  const controls = document.createElement('div');
  controls.style.cssText = 'display:flex;gap:8px;';

  const mkBtn = (label, fn) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.style.cssText = "background:#232834;color:#e5e7eb;border:none;border-radius:8px;padding:4px 8px;font-family:'Bricolage Grotesque',system-ui,sans-serif;font-size:11px;font-weight:700;cursor:pointer;";
    b.onclick = fn;
    return b;
  };
  const ovBtn = mkBtn('Overlay: On', () => {
    overlayOn = !overlayOn;
    ovBtn.textContent = overlayOn ? 'Overlay: On' : 'Overlay: Off';
    overlayMesh.visible = open && overlayOn;
  });
  const closeBtn = mkBtn('Close', () => setOpen(false));
  controls.appendChild(ovBtn);
  controls.appendChild(closeBtn);
  header.appendChild(title);
  header.appendChild(controls);

  const body = document.createElement('div');
  body.style.cssText = "font-family:'JetBrains Mono',ui-monospace,monospace;font-size:11px;white-space:pre-wrap;color:#cbd5e1;";
  panel.appendChild(header);
  panel.appendChild(body);

  function _updateOverlay() {
    if (!open || !overlayOn || !selected) {
      lineGeo.setDrawRange(0, 0);
      overlayMesh.visible = false;
      return;
    }
    let segs = 0;
    const pushSeg = (ax, ay, az, bx, by, bz) => {
      if (segs >= maxLines) return;
      const o = segs * 6;
      linePos[o] = ax; linePos[o + 1] = ay; linePos[o + 2] = az;
      linePos[o + 3] = bx; linePos[o + 4] = by; linePos[o + 5] = bz;
      segs++;
    };

    if (selected.kind === 'human' && selected.ref) {
      const p = selected.ref;
      const py = (p.y || 0.2) + 1.2;
      if (Number.isFinite(p.goalX) && Number.isFinite(p.goalZ)) {
        pushSeg(p.x, py, p.z, p.goalX, 1.2, p.goalZ);
      }
      pushSeg(p.x, 0.2, p.z, p.x, py + 3.0, p.z);
    } else if (selected.kind === 'vehicle' && selected.ref) {
      const v = selected.ref;
      const vx = v.rpx ?? selected.x, vz = v.rpz ?? selected.z, vy = (v._sY || 0.2) + 1.4;
      if (v.dest && Number.isFinite(v.dest.x) && Number.isFinite(v.dest.z)) {
        pushSeg(vx, vy, vz, v.dest.x, 1.4, v.dest.z);
      }
      pushSeg(vx, 0.2, vz, vx, vy + 3.0, vz);
    } else if (selected.kind === 'animal' && ctx.animalLedger) {
      const ai = selected.ref;
      const al = ctx.animalLedger;
      pushSeg(al.posX[ai], 0.4, al.posZ[ai], al.homeX[ai], 0.4, al.homeZ[ai]);
    } else if (selected.kind === 'building' && selected.ref) {
      const b = selected.ref;
      pushSeg(b.x, 0.2, b.z, b.x, 18.0, b.z);
    }

    lineGeo.attributes.position.needsUpdate = true;
    lineGeo.setDrawRange(0, segs * 2);
    overlayMesh.visible = segs > 0;
  }

  function _renderPanel() {
    if (!open) return;
    const audit = typeof window !== 'undefined' && window.__livingWorldAudit ? window.__livingWorldAudit() : null;
    const lines = [];
    if (audit) {
      lines.push(`WORLD  pop=${audit.population.totalCitizens} (delta=${audit.population.conservationDelta})  veh=${audit.vehicles.count} (delta=${audit.vehicles.conservationDelta})`);
      lines.push(`FAUNA  cats=${audit.animals.cats} dogs=${audit.animals.dogs} leashed=${audit.animals.leashedWalks}  events=${audit.events.activeCityEvents}/${audit.events.eventFamilies}`);
      lines.push(`MACRO  peds=${audit.macroVisible.peds} veh=${audit.macroVisible.vehicles}  resv=${audit.reservations.activeLeases}`);
    }
    lines.push('');

    if (!selected) {
      lines.push('Click any human, vehicle, animal, event, or building to inspect persistent AI state.');
    } else if (selected.kind === 'human') {
      const p = selected.ref;
      const cid = p.citizenId ?? -1;
      const led = ctx.citizenLedger;
      const gCode = (cid >= 0 && led) ? led.goalCode[cid] : 0;
      const hhId = (cid >= 0 && led) ? led.householdId[cid] : -1;
      lines.push(`HUMAN #${cid >= 0 ? cid : p.id}  slot=${p.id}`);
      lines.push(`role=${p.arch} profile=${p.styleId} hh=${hhId}`);
      lines.push(`state=${p.st} goal=${GOAL_NAMES[gCode] || gCode}`);
      lines.push(`wait=${WAIT_REASON_NAMES[p.waitReason || 0] || 'none'} resTx=${p.resTxId ?? -1}`);
      lines.push(`pos=(${Math.round(p.x)}, ${Math.round(p.z)}) goal=(${Math.round(p.goalX || 0)}, ${Math.round(p.goalZ || 0)})`);
      if (cid >= 0 && led && led.needsPacked) {
        const np = led.needsPacked[cid] >>> 0;
        lines.push(`needs en=${np & 255} hun=${(np >>> 8) & 255} duty=${(np >>> 16) & 255} soc=${(np >>> 24) & 255}`);
      }
    } else if (selected.kind === 'vehicle') {
      const v = selected.ref;
      lines.push(`VEHICLE uid=${v.uid} type=${v.sub || v.type}`);
      lines.push(`speed=${(v.v * 3.6).toFixed(1)} km/h steer=${((v._steer || 0) * 57.3).toFixed(1)} deg`);
      lines.push(`stop=${STOP_REASON_NAMES[v.stopReason || 0] || 'moving'} hub=${v._hubTarget ?? -1}`);
      lines.push(`pax=${v.passengers ? v.passengers.size : (v.carryingPax ? 1 : 0)} edge=${v.e?.i ?? -1} lane=${v.lane}`);
      if (v.dest) lines.push(`dest=(${Math.round(v.dest.x)}, ${Math.round(v.dest.z)})`);
    } else if (selected.kind === 'animal') {
      const ai = selected.ref;
      const al = ctx.animalLedger;
      lines.push(`ANIMAL #${ai} species=${al.species[ai] === ANIMAL_DOG ? 'dog' : 'cat'}`);
      lines.push(`state=${ANIMAL_STATE_NAMES[al.state[ai]] || al.state[ai]} ownerCid=${al.ownerCid[ai]}`);
      lines.push(`leashSlot=${al.leashOwnerSlot[ai]} speed=${al.speed[ai].toFixed(2)} m/s`);
    } else if (selected.kind === 'event') {
      const ev = selected.ref;
      lines.push(`EVENT #${ev.id} family=${ev.family}`);
      lines.push(`elapsed=${ev.elapsed.toFixed(1)}s / ${ev.duration.toFixed(1)}s radius=${ev.radius}m`);
      lines.push(`pos=(${Math.round(ev.x)}, ${Math.round(ev.z)})`);
    } else if (selected.kind === 'building') {
      const b = selected.ref;
      const sem = ctx.CITY_INTEL?.getSemanticObject?.(b.id);
      lines.push(`BUILDING #${b.id} ${b.name || b.osmId || 'unnamed'}`);
      lines.push(`kind=${b.kind} floors=${b.floors || 1} occ=${sem ? (sem.occupancyState?.total ?? 0) : 0}/${sem ? sem.capacity : 0}`);
      lines.push(`pos=(${Math.round(b.x)}, ${Math.round(b.z)}) destroyed=${Boolean(b.destroyed)}`);
    }

    body.textContent = lines.join('\n');
    _updateOverlay();
  }

  function setOpen(next) {
    open = Boolean(next);
    panel.style.display = open ? 'block' : 'none';
    overlayMesh.visible = open && overlayOn;
    if (open) _renderPanel();
  }

  ctx.onSimInspectorClick = (clientX, clientY) => {
    if (!open) return false;
    const hit = pickLivingWorld(ctx, clientX, clientY);
    if (!hit) return false;
    selected = hit;
    _renderPanel();
    return true;
  };

  timerId = setInterval(_renderPanel, 450);
  _renderPanel();

  const api = {
    toggle: () => setOpen(!open),
    setOpen,
    isOpen: () => open,
    select: (hit) => { selected = hit; _renderPanel(); },
    pick: (sx, sy) => pickLivingWorld(ctx, sx, sy),
    dispose: () => {
      if (timerId) clearInterval(timerId);
      panel.remove();
      ctx.scene?.remove(overlayMesh);
      lineGeo.dispose();
      lineMat.dispose();
      ctx.onSimInspectorClick = null;
      ctx._livingInspector = null;
    },
  };
  ctx._livingInspector = api;
  return api;
}
