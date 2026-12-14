import * as THREE from 'three';
import { CIVIC_KIND } from '../buildings/civic-taxonomy.js';

/**
 * Relation-Bound Real Jakarta OSM Street Signage & Indonesian Traffic Rambu System.
 * Zero new `patch()` shader keys: uses 3 standard MeshStandardMaterials backed by
 * deterministic CanvasTexture atlases (Plang Nama Jalan DKI, RPPJ Highway Gantries,
 * and Dishub Rambu Lalu Lintas), chunked into 840m frustum-culled tiles.
 */

export const RAMBU_SLOT = Object.freeze({
  SEKOLAH: 0,
  RUMAH_SAKIT: 1,
  PERLINTASAN_KA: 2,
  MASJID: 3,
  DILARANG_PARKIR: 4,
  BATAS_40: 5,
  PERSIMPANGAN: 6,
  ZEBRA_CROSS: 7,
});

export function formatStreetPlateLabel(rawName) {
  let s = String(rawName || '').trim().replace(/\s+/g, ' ');
  if (!s) return '';
  s = s.replace(/^Jalan\s+/i, 'Jl. ').replace(/^Gang\s+/i, 'Gg. ');
  if (s.length > 26) {
    s = s.replace(/\bLetnan Jenderal\b/gi, 'Letjen')
      .replace(/\bMayor Jenderal\b/gi, 'Mayjen')
      .replace(/\bJenderal\b/gi, 'Jend.')
      .replace(/\bProfesor\b/gi, 'Prof.')
      .replace(/\bDokter\b/gi, 'Dr.')
      .replace(/\bKiai Haji\b/gi, 'K.H.');
  }
  if (s.length > 26) s = s.slice(0, 25).trim() + '.';
  return s.toUpperCase();
}

/**
 * Derive real left / straight / right RPPJ directional destinations from actual OSM
 * road ways meeting at a junction node (`nd.ro`) relative to incoming direction `(vx, vz)`.
 */
export function buildJunctionRppjLines(nodeRoads, approachRd, approachDirX, approachDirZ) {
  const dirs = { straight: '', left: '', right: '' };
  const selfName = formatStreetPlateLabel(approachRd?.r?.n || '');
  const seen = new Set();
  for (let i = 0; i < nodeRoads.length; i++) {
    const leg = nodeRoads[i];
    if (!leg || !leg.rd || leg.rd === approachRd) continue;
    const lbl = formatStreetPlateLabel(leg.rd.r?.n || '');
    if (!lbl || seen.has(lbl)) continue;
    // Outgoing tangent from junction along leg:
    const ox = leg.tx, oz = leg.tz;
    const dot = approachDirX * ox + approachDirZ * oz;
    // Cross product in XZ plane (+Y up): cross > 0 => right turn, cross < 0 => left turn
    const cross = approachDirX * oz - approachDirZ * ox;
    if (dot > 0.55) {
      if (!dirs.straight) { dirs.straight = lbl; seen.add(lbl); }
    } else if (cross < -0.25) {
      if (!dirs.left) { dirs.left = lbl; seen.add(lbl); }
    } else if (cross > 0.25) {
      if (!dirs.right) { dirs.right = lbl; seen.add(lbl); }
    }
  }
  const lines = [];
  if (dirs.straight) lines.push({ arrow: '↑', text: dirs.straight });
  if (dirs.left) lines.push({ arrow: '←', text: dirs.left });
  if (dirs.right) lines.push({ arrow: '→', text: dirs.right });
  if (!lines.length && selfName) lines.push({ arrow: '↑', text: selfName });
  return lines.slice(0, 3);
}

/**
 * Choose context-accurate Indonesian traffic sign (`RAMBU_SLOT`) for a roadside coordinate
 * based on nearby real OSM civic buildings, rail crossings, transit stops, or road hierarchy.
 */
export function selectRambuKindForRoadPoint({ nearCivicKind = 0, nearRail = false, nearStop = false, isArterial = false, nearJunction = false }) {
  if (nearRail) return RAMBU_SLOT.PERLINTASAN_KA;
  if (nearCivicKind === CIVIC_KIND.SEKOLAH || nearCivicKind === CIVIC_KIND.KAMPUS) return RAMBU_SLOT.SEKOLAH;
  if (nearCivicKind === CIVIC_KIND.RUMAH_SAKIT || nearCivicKind === CIVIC_KIND.PUSKESMAS) return RAMBU_SLOT.RUMAH_SAKIT;
  if (nearCivicKind === CIVIC_KIND.MASJID) return RAMBU_SLOT.MASJID;
  if (nearStop) return RAMBU_SLOT.ZEBRA_CROSS;
  if (nearJunction && !isArterial) return RAMBU_SLOT.PERSIMPANGAN;
  if (isArterial) return RAMBU_SLOT.DILARANG_PARKIR;
  return RAMBU_SLOT.BATAS_40;
}

function makeCanvas(w, h) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function buildNameplateAtlas(uniqueLabels) {
  // Three optional rows for curated streets appended after the generic
  // set. Do not evict existing labels or grow the 2048² texture budget.
  const COLS = 8, ROWS = Math.max(32,Math.ceil(uniqueLabels.length/COLS));
  const CW = 256, CH = Math.floor(2048/ROWS);
  const canvas = makeCanvas(COLS * CW, ROWS * CH);
  if (!canvas) return { tex: null, cols: COLS, rows: ROWS };
  const g = canvas.getContext('2d');
  g.fillStyle = '#0b6b3a';
  g.fillRect(0, 0, canvas.width, canvas.height);

  const count = Math.min(uniqueLabels.length, COLS * ROWS);
  for (let i = 0; i < count; i++) {
    const col = i % COLS, row = (i / COLS) | 0;
    const x0 = col * CW, y0 = row * CH;
    // DKI Jakarta green street plate + crisp white frame + top accent rule
    g.fillStyle = '#0a6a38';
    g.fillRect(x0, y0, CW, CH);
    g.strokeStyle = '#f4f7f5';
    g.lineWidth = 4;
    g.strokeRect(x0 + 5, y0 + 5, CW - 10, CH - 10);
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const text = uniqueLabels[i];
    const fontSize = text.length > 21 ? 16 : (text.length > 16 ? 19 : 22);
    g.font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`;
    g.fillText(text, x0 + CW * 0.5, y0 + CH * 0.52, CW - 22);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return { tex, cols: COLS, rows: ROWS };
}

function buildRppjAtlas(uniqueSigns) {
  const COLS = 8, ROWS = 8, CW = 256, CH = 128;
  const canvas = makeCanvas(COLS * CW, ROWS * CH);
  if (!canvas) return { tex: null, cols: COLS, rows: ROWS };
  const g = canvas.getContext('2d');
  g.fillStyle = '#0a6234';
  g.fillRect(0, 0, canvas.width, canvas.height);

  const count = Math.min(uniqueSigns.length, COLS * ROWS);
  for (let i = 0; i < count; i++) {
    const col = i % COLS, row = (i / COLS) | 0;
    const x0 = col * CW, y0 = row * CH;
    const lines = uniqueSigns[i];
    g.fillStyle = '#096334';
    g.fillRect(x0, y0, CW, CH);
    g.strokeStyle = '#f5f8f6';
    g.lineWidth = 5;
    g.strokeRect(x0 + 6, y0 + 6, CW - 12, CH - 12);

    const nL = Math.max(1, Math.min(3, lines.length));
    const rowH = (CH - 24) / nL;
    for (let li = 0; li < nL; li++) {
      const cy = y0 + 12 + rowH * (li + 0.5);
      if (li > 0) {
        g.fillStyle = 'rgba(245,248,246,0.55)';
        g.fillRect(x0 + 14, y0 + 12 + rowH * li - 1, CW - 28, 2);
      }
      g.fillStyle = '#ffffff';
      g.textBaseline = 'middle';
      g.textAlign = 'left';
      g.font = '700 22px system-ui, -apple-system, sans-serif';
      g.fillText(lines[li].arrow, x0 + 18, cy);
      const txt = lines[li].text;
      const fs = nL >= 3 ? (txt.length > 18 ? 14 : 16) : (txt.length > 18 ? 17 : 20);
      g.font = `700 ${fs}px system-ui, -apple-system, sans-serif`;
      g.fillText(txt, x0 + 46, cy, CW - 60);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return { tex, cols: COLS, rows: ROWS };
}

function buildRambuAtlas() {
  const COLS = 4, ROWS = 2, CW = 128, CH = 128;
  const canvas = makeCanvas(COLS * CW, ROWS * CH);
  if (!canvas) return { tex: null, cols: COLS, rows: ROWS };
  const g = canvas.getContext('2d');
  g.clearRect(0, 0, canvas.width, canvas.height);

  const cellOrigin = (slot) => [(slot % COLS) * CW, ((slot / COLS) | 0) * CH];

  // Helper: Indonesian yellow warning diamond
  const drawDiamond = (x0, y0) => {
    g.fillStyle = '#f2be00';
    g.beginPath();
    g.moveTo(x0 + 64, y0 + 8); g.lineTo(x0 + 120, y0 + 64);
    g.lineTo(x0 + 64, y0 + 120); g.lineTo(x0 + 8, y0 + 64);
    g.closePath(); g.fill();
    g.strokeStyle = '#141517'; g.lineWidth = 7; g.stroke();
  };

  // Helper: Blue Indonesian informational square
  const drawBlueSquare = (x0, y0) => {
    g.fillStyle = '#0e4fa3';
    g.fillRect(x0 + 10, y0 + 10, 108, 108);
    g.strokeStyle = '#ffffff'; g.lineWidth = 6;
    g.strokeRect(x0 + 14, y0 + 14, 100, 100);
  };

  // Slot 0: SEKOLAH (Yellow diamond + student crossing silhouette)
  {
    const [x0, y0] = cellOrigin(RAMBU_SLOT.SEKOLAH);
    drawDiamond(x0, y0);
    g.fillStyle = '#141517';
    // Taller figure + child figure
    g.beginPath(); g.arc(x0 + 54, y0 + 44, 7, 0, Math.PI * 2); g.fill();
    g.fillRect(x0 + 49, y0 + 52, 10, 22);
    g.fillRect(x0 + 47, y0 + 74, 5, 18); g.fillRect(x0 + 55, y0 + 74, 5, 18);
    g.beginPath(); g.arc(x0 + 75, y0 + 52, 6, 0, Math.PI * 2); g.fill();
    g.fillRect(x0 + 71, y0 + 59, 8, 17);
    g.fillRect(x0 + 70, y0 + 76, 4, 15); g.fillRect(x0 + 76, y0 + 76, 4, 15);
  }

  // Slot 1: RUMAH SAKIT / PUSKESMAS (Blue square + white H + red cross)
  {
    const [x0, y0] = cellOrigin(RAMBU_SLOT.RUMAH_SAKIT);
    drawBlueSquare(x0, y0);
    g.fillStyle = '#ffffff';
    g.fillRect(x0 + 28, y0 + 28, 72, 72);
    g.fillStyle = '#d61c1c';
    g.fillRect(x0 + 55, y0 + 36, 18, 56);
    g.fillRect(x0 + 36, y0 + 55, 56, 18);
  }

  // Slot 2: PERLINTASAN KA (Yellow diamond + track crossbars)
  {
    const [x0, y0] = cellOrigin(RAMBU_SLOT.PERLINTASAN_KA);
    drawDiamond(x0, y0);
    g.fillStyle = '#141517';
    g.fillRect(x0 + 48, y0 + 34, 6, 60);
    g.fillRect(x0 + 74, y0 + 34, 6, 60);
    for (let r = 0; r < 5; r++) g.fillRect(x0 + 40, y0 + 38 + r * 12, 48, 5);
  }

  // Slot 3: MASJID (Blue square + white dome + crescent)
  {
    const [x0, y0] = cellOrigin(RAMBU_SLOT.MASJID);
    drawBlueSquare(x0, y0);
    g.fillStyle = '#ffffff';
    g.fillRect(x0 + 34, y0 + 72, 60, 26);
    g.beginPath(); g.arc(x0 + 64, y0 + 72, 24, Math.PI, 0); g.fill();
    g.fillRect(x0 + 62, y0 + 34, 4, 16);
  }

  // Slot 4: DILARANG PARKIR (Red ring + blue fill + white P + red slash)
  {
    const [x0, y0] = cellOrigin(RAMBU_SLOT.DILARANG_PARKIR);
    g.fillStyle = '#124fa3';
    g.beginPath(); g.arc(x0 + 64, y0 + 64, 52, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#d61b1b'; g.lineWidth = 14;
    g.beginPath(); g.arc(x0 + 64, y0 + 64, 46, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#ffffff';
    g.font = '700 58px system-ui, -apple-system, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('P', x0 + 64, y0 + 67);
    g.strokeStyle = '#d61b1b'; g.lineWidth = 10;
    g.beginPath(); g.moveTo(x0 + 30, y0 + 30); g.lineTo(x0 + 98, y0 + 98); g.stroke();
  }

  // Slot 5: BATAS KECEPATAN 40 (Red ring + white disc + 40)
  {
    const [x0, y0] = cellOrigin(RAMBU_SLOT.BATAS_40);
    g.fillStyle = '#f8f8f6';
    g.beginPath(); g.arc(x0 + 64, y0 + 64, 52, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#d61b1b'; g.lineWidth = 14;
    g.beginPath(); g.arc(x0 + 64, y0 + 64, 46, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#141517';
    g.font = '700 46px system-ui, -apple-system, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('40', x0 + 64, y0 + 67);
  }

  // Slot 6: PERSIMPANGAN (Yellow diamond + black crossroad +)
  {
    const [x0, y0] = cellOrigin(RAMBU_SLOT.PERSIMPANGAN);
    drawDiamond(x0, y0);
    g.fillStyle = '#141517';
    g.fillRect(x0 + 57, y0 + 34, 14, 60);
    g.fillRect(x0 + 34, y0 + 57, 60, 14);
  }

  // Slot 7: ZEBRA CROSS (Blue square + white triangle + crosswalk)
  {
    const [x0, y0] = cellOrigin(RAMBU_SLOT.ZEBRA_CROSS);
    drawBlueSquare(x0, y0);
    g.fillStyle = '#ffffff';
    g.beginPath(); g.moveTo(x0 + 64, y0 + 24); g.lineTo(x0 + 104, y0 + 102); g.lineTo(x0 + 24, y0 + 102); g.closePath(); g.fill();
    g.fillStyle = '#141517';
    g.beginPath(); g.arc(x0 + 64, y0 + 48, 6, 0, Math.PI * 2); g.fill();
    g.fillRect(x0 + 60, y0 + 55, 8, 22);
    for (let s = 0; s < 5; s++) g.fillRect(x0 + 38 + s * 11, y0 + 88, 6, 8);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return { tex, cols: COLS, rows: ROWS };
}

function appendTexturedQuad(buf, cx, cy, cz, yaw, halfW, halfH, normalSign, u0, v0, u1, v1, offZ = 0.032) {
  const ca = Math.cos(yaw), sa = Math.sin(yaw);
  // Local +X = right, local +Y = up, local +Z = forward (facing sign normal)
  const rx = ca, rz = -sa;
  const nx = sa * normalSign, nz = ca * normalSign;
  const ox = cx + nx * offZ, oz = cz + nz * offZ;
  const s = normalSign >= 0 ? 1 : -1;
  const base = buf.pos.length / 3;
  const pts = [
    [-halfW * s, -halfH, u0, v0],
    [ halfW * s, -halfH, u1, v0],
    [ halfW * s,  halfH, u1, v1],
    [-halfW * s,  halfH, u0, v1],
  ];
  for (let i = 0; i < 4; i++) {
    const [lx, ly, cu, cv] = pts[i];
    buf.pos.push(ox + rx * lx, cy + ly, oz + rz * lx);
    buf.nrm.push(nx, 0, nz);
    buf.uv.push(cu, cv);
  }
  buf.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

function flushCellAtlasMeshes(cellMap, mat, unitName, minZ, scene, MODS, CELL_S = 840) {
  let meshCount = 0;
  for (const cell of cellMap.values()) {
    if (!cell.idx.length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(cell.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(cell.nrm, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(cell.uv, 2));
    g.setIndex(new THREE.BufferAttribute(cell.pos.length / 3 > 65535 ? new Uint32Array(cell.idx) : new Uint16Array(cell.idx), 1));
    g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, mat);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.visible = false;
    mesh.layers.set(1);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    mesh.userData = { minZ:cell.postMinZ || minZ, c: [(cell.ax + 0.5) * CELL_S, (cell.az + 0.5) * CELL_S], cell: CELL_S, unit: unitName, cast: false, castZ: 99 };
    scene.add(mesh);
    MODS.push(mesh);
    meshCount++;
  }
  return meshCount;
}

/**
 * Emit all batched real-text OSM street plates, RPPJ directional faces, and Dishub Rambu
 * faces using 3 shared CanvasTexture MeshStandardMaterials (0 new shader keys!).
 */
export function buildOsmSignageMeshes({ nameplates, rppjSigns, rambuSigns, scene, MODS, cellSize = 840, patch = null }) {
  const stats = { nameplates: 0, rppj: 0, rambu: 0, meshes: 0 };
  if (!scene || !MODS) return stats;
  const wrapSignMat = (m) => (typeof patch === 'function' ? patch(m, 'fenceBar', null, { tier: 'prop' }) : m);

  const getCell = (map, x, z, postMinZ=0) => {
    const ax = Math.floor(x / cellSize), az = Math.floor(z / cellSize);
    const k = `${ax},${az},${postMinZ}`;
    let c = map.get(k);
    if (!c) { c = { ax, az, postMinZ, pos: [], nrm: [], uv: [], idx: [] }; map.set(k, c); }
    return c;
  };

  // 1) Real OSM DKI Street Nameplates (double-sided 1.32 x 0.33 m mounted at y + 2.86 m)
  if (nameplates && nameplates.length) {
    const labelMap = new Map();
    const uniqueLabels = [];
    const items = [];
    for (let i = 0; i < nameplates.length; i++) {
      const it = nameplates[i];
      const lbl = formatStreetPlateLabel(it.label);
      if (!lbl) continue;
      let slot = labelMap.get(lbl);
      if (slot === undefined) {
        if (uniqueLabels.length >= (it.authored ? 280 : 256)) continue;
        slot = uniqueLabels.length;
        uniqueLabels.push(lbl);
        labelMap.set(lbl, slot);
      }
      items.push({ ...it, slot });
    }
    const { tex, cols, rows } = buildNameplateAtlas(uniqueLabels);
    if (tex && items.length) {
      const mat = wrapSignMat(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42, metalness: 0.10 }));
      const cells = new Map();
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const col = it.slot % cols, row = (it.slot / cols) | 0;
        const u0 = (col + 0.015) / cols, u1 = (col + 0.985) / cols;
        // Canvas row 0 is at top -> V=1
        const v1 = 1 - (row + 0.02) / rows, v0 = 1 - (row + 0.98) / rows;
        const cell = getCell(cells, it.x, it.z, it.postMinZ);
        // Panel center is offset +0.58 m along local +X of pole (matching structural nameplate frame!)
        const ca = Math.cos(it.ang), sa = Math.sin(it.ang);
        const px = it.x + ca * 0.62, pz = it.z - sa * 0.62;
        appendTexturedQuad(cell, px, it.y + 2.86, pz, it.ang, 0.64, 0.16,  1, u0, v0, u1, v1, 0.036);
        appendTexturedQuad(cell, px, it.y + 2.86, pz, it.ang, 0.64, 0.16, -1, u0, v0, u1, v1, 0.036);
        stats.nameplates++;
      }
      stats.meshes += flushCellAtlasMeshes(cells, mat, 'osmNameplateFace', 1.85, scene, MODS, cellSize);
    }
  }

  // 2) Real OSM RPPJ Cantilever Highway Signs (2.84 x 1.38 m mounted on cantilever arm at y + 5.20 m)
  if (rppjSigns && rppjSigns.length) {
    const keyMap = new Map();
    const uniqueSigns = [];
    const items = [];
    for (let i = 0; i < rppjSigns.length; i++) {
      const it = rppjSigns[i];
      if (!it.lines || !it.lines.length) continue;
      const key = it.lines.map(l => `${l.arrow}${l.text}`).join('|');
      let slot = keyMap.get(key);
      if (slot === undefined) {
        if (uniqueSigns.length >= 64) continue;
        slot = uniqueSigns.length;
        uniqueSigns.push(it.lines);
        keyMap.set(key, slot);
      }
      items.push({ ...it, slot });
    }
    const { tex, cols, rows } = buildRppjAtlas(uniqueSigns);
    if (tex && items.length) {
      const mat = wrapSignMat(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.38, metalness: 0.12 }));
      const cells = new Map();
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const col = it.slot % cols, row = (it.slot / cols) | 0;
        const u0 = (col + 0.01) / cols, u1 = (col + 0.99) / cols;
        const v1 = 1 - (row + 0.015) / rows, v0 = 1 - (row + 0.985) / rows;
        const cell = getCell(cells, it.x, it.z);
        // Dirsign cantilever arm extends along local +X (+2.0 m) across lane, front face on local +Z facing oncoming traffic!
        const ca = Math.cos(it.ang), sa = Math.sin(it.ang);
        const px = it.x + ca * 2.0, pz = it.z - sa * 2.0;
        appendTexturedQuad(cell, px, it.y + 5.20, pz, it.ang, 1.42, 0.66, 1, u0, v0, u1, v1, 0.068);
        stats.rppj++;
      }
      stats.meshes += flushCellAtlasMeshes(cells, mat, 'osmRppjFace', 1.25, scene, MODS, cellSize);
    }
  }

  // 3) Context-Triggered Indonesian Dishub Traffic Signs (0.64 x 0.64 m mounted at y + 2.42 m)
  if (rambuSigns && rambuSigns.length) {
    const { tex, cols, rows } = buildRambuAtlas();
    if (tex) {
      const mat = wrapSignMat(new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.25, transparent: false, roughness: 0.38, metalness: 0.10 }));
      const cells = new Map();
      for (let i = 0; i < rambuSigns.length; i++) {
        const it = rambuSigns[i];
        const slot = Math.max(0, Math.min(7, it.slot | 0));
        const col = slot % cols, row = (slot / cols) | 0;
        const u0 = (col + 0.02) / cols, u1 = (col + 0.98) / cols;
        const v1 = 1 - (row + 0.02) / rows, v0 = 1 - (row + 0.98) / rows;
        const cell = getCell(cells, it.x, it.z);
        appendTexturedQuad(cell, it.x, it.y + 2.42, it.z, it.ang, 0.34, 0.34, 1, u0, v0, u1, v1, 0.068);
        stats.rambu++;
      }
      stats.meshes += flushCellAtlasMeshes(cells, mat, 'osmRambuFace', 1.95, scene, MODS, cellSize);
    }
  }

  return stats;
}
