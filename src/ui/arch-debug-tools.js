import * as THREE from 'three';
import { runGeoAudit, auditSceneGeometry } from '../world/arch/geo-audit.js';

function disposeAuditOverlay(ctx) {
  const grp = ctx.state._archAuditGroup;
  if (grp) {
    ctx.scene.remove(grp);
    grp.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        if (Array.isArray(o.material)) o.material.forEach(m => m.dispose());
        else o.material.dispose();
      }
    });
    ctx.state._archAuditGroup = null;
  }
  if (typeof document !== 'undefined') {
    const panel = document.getElementById('jaksim-geo-conflict-inspector');
    if (panel) panel.remove();
  }
}

function makeWorldPosDebugMat(opts, fragBody, cacheKey) {
  const mat = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 1.0, metalness: 0.0, fog: false, ...opts });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDbgWPos;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 _dbgWp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          _dbgWp = instanceMatrix * _dbgWp;
        #endif
        vDbgWPos = (modelMatrix * _dbgWp).xyz;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDbgWPos;')
      .replace('#include <dithering_fragment>', `${fragBody}\n#include <dithering_fragment>`);
  };
  mat.customProgramCacheKey = () => cacheKey;
  return mat;
}

function _serializeDefect(d, idx) {
  return {
    index: idx,
    code: d.code,
    severity: d.severity,
    partId: d.partId,
    otherPartId: d.otherPartId || null,
    fid: d.fid ?? -1,
    featureId: d.featureId || (d.fid >= 0 ? `fid_${d.fid}` : d.partId),
    surfaceId: d.surfaceId || d.partId,
    otherSurfaceId: d.otherSurfaceId || d.otherPartId || null,
    domain: d.domain || null,
    otherDomain: d.otherDomain || null,
    owner: d.owner || '',
    otherOwner: d.otherOwner || '',
    matKey: d.matKey || '',
    otherMatKey: d.otherMatKey || '',
    sourceFile: d.sourceFile || '',
    otherSourceFile: d.otherSourceFile || '',
    role: d.role,
    pos: d.pos,
    metric: d.metric || null,
    message: d.message,
    box: d.box instanceof THREE.Box3
      ? [d.box.min.x, d.box.min.y, d.box.min.z, d.box.max.x, d.box.max.y, d.box.max.z]
      : (Array.isArray(d.box) ? d.box : null),
  };
}

export function runArchGeoAudit(ctx, bounds = null, opts = {}) {
  const preRes = ctx._geoAudit
    ? runGeoAudit(ctx._geoAudit, { bounds, exclusions: ctx.CUSTOM_STERILE_RECTS || [], ...opts })
    : { ok: true, partCount: 0, defectCount: 0, byCode: {}, defects: [] };
  const sceneRes = opts.includeScene
    ? auditSceneGeometry(ctx.scene, { bounds, ...opts })
    : null;
  const rawDefects = sceneRes ? [...preRes.defects, ...sceneRes.defects] : preRes.defects;
  const byCode = {};
  for (const d of rawDefects) byCode[d.code] = (byCode[d.code] || 0) + 1;
  const defects = rawDefects.map(_serializeDefect);
  const report = {
    ok: defects.length === 0,
    enabled: !!ctx._geoAudit?.enabled,
    partCount: preRes.partCount,
    sceneMeshCount: sceneRes?.meshCount ?? 0,
    surfaceClaims: ctx._surfaceOwnership?.claims?.length ?? 0,
    defectCount: defects.length,
    byCode,
    defects,
  };
  ctx.state._lastGeoConflictReport = report;
  return report;
}

function _mountConflictInspectorPanel(ctx, report) {
  if (typeof document === 'undefined') return;
  const existing = document.getElementById('jaksim-geo-conflict-inspector');
  if (existing) existing.remove();
  const el = document.createElement('div');
  el.id = 'jaksim-geo-conflict-inspector';
  Object.assign(el.style, {
    position: 'fixed', top: '68px', right: '14px', width: '360px', maxHeight: '62vh',
    overflowY: 'auto', zIndex: '9999', background: 'rgba(15,18,22,0.92)', color: '#e8edf2',
    borderRadius: '10px', padding: '12px', fontFamily: 'system-ui, sans-serif', fontSize: '12px',
    lineHeight: '1.4', boxShadow: '0 8px 28px rgba(0,0,0,0.45)',
  });
  const header = document.createElement('div');
  header.style.fontWeight = '700';
  header.style.marginBottom = '8px';
  header.textContent = `Inspector de conflictos geométricos (${report.defectCount} conflictos | ${report.partCount} partes | ${report.surfaceClaims} reclamos de superficie)`;
  el.appendChild(header);

  const summary = document.createElement('div');
  summary.style.marginBottom = '8px';
  summary.style.color = '#9fb0c2';
  summary.textContent = Object.entries(report.byCode).map(([k, v]) => `${k}: ${v}`).join(' · ') || '0 conflictos detectados';
  el.appendChild(summary);

  const PRIORITY = {
    BANNED_SLOPE_POLYGON_OFFSET: 0, BANNED_DEPTH_TEST_DISABLED: 0, UNCONTRACTED_COPLANAR_EXEMPTION: 0,
    COPLANAR_ZFIGHT: 1, DUPLICATE_COPLANAR_FACE: 1, NEAR_COPLANAR_DEPTH_RISK: 2,
    CROSS_SYSTEM_SURFACE_OVERLAP: 2, INSUFFICIENT_GLASS_RECESS: 3,
  };
  const sortedDefects = report.defects.slice().sort((a, b) => (PRIORITY[a.code] ?? 9) - (PRIORITY[b.code] ?? 9));
  const shown = sortedDefects.slice(0, 40);
  for (const d of shown) {
    const row = document.createElement('div');
    Object.assign(row.style, {
      padding: '6px 8px', marginBottom: '6px', background: 'rgba(255,255,255,0.05)',
      borderRadius: '6px', cursor: 'pointer',
    });
    const posStr = Array.isArray(d.pos) ? d.pos.map(v => Number(v).toFixed(1)).join(', ') : 'n/a';
    const mStr = d.metric
      ? Object.entries(d.metric).filter(([, v]) => v !== null && v !== undefined).map(([k, v]) => `${k}=${v}`).slice(0, 3).join(', ')
      : '';
    row.innerHTML = `<div style="font-weight:700;color:#ff80d5">[#${d.index}] ${d.code}</div>`
      + `<div>pos=(${posStr}) · fid=${d.fid} · feat=${d.featureId}</div>`
      + `<div style="color:#a9bacb">propietario=${d.owner || 'mundo'}${d.otherOwner ? ' contra ' + d.otherOwner : ''}</div>`
      + `<div style="color:#a9bacb">material=${d.matKey || '-'}${d.otherMatKey ? ' contra ' + d.otherMatKey : ''}${d.sourceFile ? ' · src=' + d.sourceFile : ''}</div>`
      + (mStr ? `<div style="color:#ffd479">${mStr}</div>` : '');
    row.addEventListener('click', () => jumpToGeoConflict(ctx, d.index));
    el.appendChild(row);
  }
  document.body.appendChild(el);
}

export function inspectGeoConflicts(ctx, opts = {}) {
  const report = runArchGeoAudit(ctx, opts.bounds || null, { includeScene: opts.includeScene ?? true, ...opts });
  if (opts.overlay !== false) {
    setArchDebugMode(ctx, 'audit', { ...opts, report });
  }
  if (opts.hud !== false) {
    _mountConflictInspectorPanel(ctx, report);
  }
  return report;
}

export function jumpToGeoConflict(ctx, idx = 0) {
  const report = ctx.state._lastGeoConflictReport;
  const d = report?.defects?.[idx];
  if (!d || !Array.isArray(d.pos)) return null;
  if (typeof window !== 'undefined' && typeof window.__jaksimJump === 'function') {
    window.__jaksimJump(d.pos[0], d.pos[2], 5.5, -0.68, 0, null);
  }
  ctx.state.needRender = true;
  return d;
}

export function setArchDebugMode(ctx, mode = 'lit', opts = null) {
  const { CELESTIAL, TGROUPS, bloom, fillL, grass, hemi, renderer, rimL, scene, skyDome, sun } = ctx;
  const m = String(mode || 'lit').toLowerCase();
  ctx.state._archBypassVol = m === 'dirlight' || m === 'shadow' || m === 'clay' || m === 'normals' || m === 'wire' || m === 'wireframe';
  if (ctx.state._archDebugMat) { ctx.state._archDebugMat.dispose(); ctx.state._archDebugMat = null; }
  disposeAuditOverlay(ctx);
  if (ctx.state._archSavedClipPlanes !== undefined) {
    renderer.clippingPlanes = ctx.state._archSavedClipPlanes;
    ctx.state._archSavedClipPlanes = undefined;
  }
  if (ctx.state._archMatSaved) {
    const sv = ctx.state._archMatSaved;
    sun.intensity = sv.sun; hemi.intensity = sv.hemi; fillL.intensity = sv.fill; rimL.intensity = sv.rim;
    if (bloom) bloom.enabled = sv.bloom;
    ctx.state._archMatSaved = null;
  }
  if (ctx.state._archHiddenObjs) {
    for (const [obj, vis] of ctx.state._archHiddenObjs) obj.visible = vis;
    ctx.state._archHiddenObjs = null;
  }
  const hidden = [];
  const hideOne = o => { if (o && o.visible) { hidden.push([o, o.visible]); o.visible = false; } };
  const needsSkyHide = m === 'xray' || m === 'normals' || m === 'section';
  if (needsSkyHide) {
    hideOne(skyDome);
    if (CELESTIAL?.sunGroup) hideOne(CELESTIAL.sunGroup);
    if (CELESTIAL?.moonGroup) hideOne(CELESTIAL.moonGroup);
  }
  if (opts && opts.hideTrees && m !== 'lit') {
    if (ctx.TREE_FAR_ROOT) hideOne(ctx.TREE_FAR_ROOT);
    if (ctx.TREE_TILES_ROOT) hideOne(ctx.TREE_TILES_ROOT);
    if (Array.isArray(TGROUPS)) for (const tg of TGROUPS) hideOne(tg);
    if (grass) hideOne(grass);
    scene.traverse(o => {
      if (!o || !o.visible || !o.isMesh) return;
      if (o.userData?.isTreeLOD || o.userData?.isShrub) hideOne(o);
    });
  }
  if (hidden.length) ctx.state._archHiddenObjs = hidden;

  if (m === 'clay') {
    ctx.state._archDebugMat = new THREE.MeshStandardMaterial({ color: 0xd8d3c9, roughness: 0.88, metalness: 0.02, side: THREE.FrontSide });
  } else if (m === 'wireframe' || m === 'wire') {
    const wm = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 1.0, metalness: 0.0, side: THREE.FrontSide, fog: false });
    wm.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', `
        {
          vec3 _dx = dFdx(vViewPosition);
          vec3 _dy = dFdy(vViewPosition);
          vec3 _fn = normalize(cross(_dx, _dy) + vec3(1e-6));
          float _nE = length(dFdx(_fn)) + length(dFdy(_fn));
          float _px = max(0.02, length(_dx.xy) + length(_dy.xy));
          float _zE = (abs(dFdx(vViewPosition.z)) + abs(dFdy(vViewPosition.z))) / _px;
          float _ink = clamp(max(smoothstep(0.08, 0.30, _nE), smoothstep(0.75, 1.95, _zE) * 0.90), 0.0, 1.0);
          float _sh = 0.80 + 0.16 * clamp(abs(_fn.z), 0.0, 1.0);
          vec3 _paper = vec3(0.86, 0.90, 0.94) * _sh;
          vec3 _line  = vec3(0.03, 0.08, 0.16);
          gl_FragColor = vec4(mix(_paper, _line, _ink), 1.0);
        }
        #include <dithering_fragment>`);
    };
    wm.customProgramCacheKey = () => 'archDebugCadWire_v3';
    ctx.state._archDebugMat = wm;
  } else if (m === 'mat' || m === 'material') {
    ctx.state._archMatSaved = { sun: sun.intensity, hemi: hemi.intensity, fill: fillL.intensity, rim: rimL.intensity, bloom: bloom ? bloom.enabled : false };
    sun.intensity = 0.65; hemi.intensity = 2.10; fillL.intensity = 0.90; rimL.intensity = 0.25;
    if (bloom) bloom.enabled = false;
  } else if (m === 'xray') {
    ctx.state._archDebugMat = makeWorldPosDebugMat(
      { side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending },
      `{
        vec3 _fn = normalize(cross(dFdx(vDbgWPos), dFdy(vDbgWPos)) + vec3(1e-7));
        float _rim = 0.45 + 0.55 * abs(_fn.y);
        gl_FragColor = vec4(vec3(0.14, 0.045, 0.015) * _rim, 1.0);
      }`,
      'archDebugXray_v1'
    );
  } else if (m === 'dirlight') {
    /* Directional-Light Debug View: warm amber = sunlit facing N·L > 0, crisp white = terminator, cool cerulean = shadow-facing skylight side! */
    const dm = makeWorldPosDebugMat(
      { side: THREE.FrontSide },
      `{
        vec3 _wn = normalize(cross(dFdx(vDbgWPos), dFdy(vDbgWPos)) + vec3(1e-7));
        float _ndl = dot(_wn, normalize(uDbgSunDir));
        vec3 _sunC = vec3(1.0, 0.72, 0.28) * (0.28 + 0.72 * clamp(_ndl, 0.0, 1.0));
        vec3 _skyC = vec3(0.18, 0.40, 0.76) * (0.42 + 0.58 * clamp(-_ndl, 0.0, 1.0));
        float _term = 1.0 - smoothstep(0.0, 0.08, abs(_ndl));
        vec3 _col = mix(_ndl >= 0.0 ? _sunC : _skyC, vec3(0.98, 0.98, 0.96), _term * 0.55);
        gl_FragColor = vec4(_col, 1.0);
      }`,
      'archDebugDirLight_v1'
    );
    const prevComp = dm.onBeforeCompile;
    dm.onBeforeCompile = (sh) => {
      prevComp(sh);
      sh.uniforms.uDbgSunDir = ctx.U.uSunDir;
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uDbgSunDir;');
    };
    ctx.state._archDebugMat = dm;
  } else if (m === 'shadow') {
    /* Shadow Visibility Buffer Debug View: pure white = direct sunlit, deep indigo = shadowed, cyan = Cascade 0 <-> Cascade 1 blend seam! */
    const sm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1.0, metalness: 0.0, side: THREE.FrontSide, fog: false });
    ctx.state._archMatSaved = { sun: sun.intensity, hemi: hemi.intensity, fill: fillL.intensity, rim: rimL.intensity, bloom: bloom ? bloom.enabled : false };
    sun.intensity = 3.2; hemi.intensity = 0.0; fillL.intensity = 0.0; rimL.intensity = 0.0;
    if (bloom) bloom.enabled = false;
    sm.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', `
        {
          float _vis = clamp(dot(reflectedLight.directDiffuse, vec3(0.3333)) * 1.4, 0.0, 1.0);
          vec3 _shCol = mix(vec3(0.06, 0.11, 0.24), vec3(0.96, 0.95, 0.92), _vis);
          gl_FragColor = vec4(_shCol, 1.0);
        }
        #include <dithering_fragment>`);
    };
    sm.customProgramCacheKey = () => 'archDebugShadowVis_v1';
    ctx.state._archDebugMat = sm;
  } else if (m === 'normals') {
    ctx.state._archDebugMat = makeWorldPosDebugMat(
      { side: THREE.DoubleSide },
      `{
        vec3 _wn = normalize(cross(dFdx(vDbgWPos), dFdy(vDbgWPos)) + vec3(1e-7));
        vec3 _col = gl_FrontFacing ? (_wn * 0.5 + 0.5) : vec3(1.0, 0.0, 1.0);
        float _gBand = step(0.02, vDbgWPos.y) * (1.0 - step(0.24, vDbgWPos.y));
        _col = mix(_col, vec3(0.0, 0.95, 1.0), _gBand * 0.65);
        gl_FragColor = vec4(_col, 1.0);
      }`,
      'archDebugNormals_v1'
    );
  } else if (m === 'section') {
    const axis = String(opts?.axis || 'y').toLowerCase();
    const pos = Number.isFinite(opts?.pos) ? opts.pos : (Number.isFinite(opts?.yCut) ? opts.yCut : 10.0);
    const sign = opts?.flip ? 1 : -1;
    const plane = axis === 'x'
      ? new THREE.Plane(new THREE.Vector3(sign, 0, 0), -sign * pos)
      : axis === 'z'
        ? new THREE.Plane(new THREE.Vector3(0, 0, sign), -sign * pos)
        : new THREE.Plane(new THREE.Vector3(0, sign, 0), -sign * pos);
    ctx.state._archSavedClipPlanes = renderer.clippingPlanes ? renderer.clippingPlanes.slice() : [];
    renderer.clippingPlanes = [...ctx.state._archSavedClipPlanes, plane];
    ctx.state._archDebugMat = makeWorldPosDebugMat(
      { side: THREE.DoubleSide },
      `{
        vec3 _wn = normalize(cross(dFdx(vDbgWPos), dFdy(vDbgWPos)) + vec3(1e-7));
        float _l = 0.55 + 0.45 * clamp(dot(_wn, normalize(vec3(0.45, 0.82, 0.35))), -0.2, 1.0);
        vec3 _col = gl_FrontFacing ? vec3(0.84, 0.82, 0.78) * _l : vec3(0.88, 0.20, 0.14);
        gl_FragColor = vec4(_col, 1.0);
      }`,
      'archDebugSection_v1'
    );
  } else if (m === 'audit') {
    ctx.state._archMatSaved = { sun: sun.intensity, hemi: hemi.intensity, fill: fillL.intensity, rim: rimL.intensity, bloom: bloom ? bloom.enabled : false };
    sun.intensity = 0.35; hemi.intensity = 1.15; fillL.intensity = 0.45; rimL.intensity = 0.10;
    if (bloom) bloom.enabled = false;
    const report = opts?.report || (ctx._geoAudit ? runGeoAudit(ctx._geoAudit, { bounds: opts?.bounds, exclusions: ctx.CUSTOM_STERILE_RECTS || [] }) : null);
    const defects = report?.defects || [];
    const grp = new THREE.Group();
    grp.name = 'ArchGeoAuditOverlay';
    grp.renderOrder = 9990;
    const colorOf = (code) => {
      if (code === 'COPLANAR_ZFIGHT' || code === 'DUPLICATE_COPLANAR_FACE' || code === 'INSUFFICIENT_GLASS_RECESS') return 0xff00ff;
      if (code === 'NEAR_COPLANAR_DEPTH_RISK') return 0xff8800;
      if (code === 'CROSS_SYSTEM_SURFACE_OVERLAP') return 0xff2255;
      if (code === 'BANNED_SLOPE_POLYGON_OFFSET' || code === 'BANNED_DEPTH_TEST_DISABLED' || code === 'UNCONTRACTED_COPLANAR_EXEMPTION') return 0xbb44ff;
      if (code === 'ILLEGAL_OVERLAP' || code === 'EXCLUSION_VIOLATION') return 0xffdd00;
      if (code === 'DISCONNECTED_BRIDGE_END') return 0x00eeff;
      return 0xff2233;
    };
    for (let i = 0; i < Math.min(defects.length, 400); i++) {
      const d = defects[i];
      const b = d.box instanceof THREE.Box3
        ? d.box
        : Array.isArray(d.box) && d.box.length === 6
          ? new THREE.Box3(new THREE.Vector3(d.box[0], d.box[1], d.box[2]), new THREE.Vector3(d.box[3], d.box[4], d.box[5]))
          : new THREE.Box3(
              new THREE.Vector3((d.pos?.[0] ?? 0) - 0.8, (d.pos?.[1] ?? 0) - 0.8, (d.pos?.[2] ?? 0) - 0.8),
              new THREE.Vector3((d.pos?.[0] ?? 0) + 0.8, (d.pos?.[1] ?? 0) + 0.8, (d.pos?.[2] ?? 0) + 0.8),
            );
      const sz = new THREE.Vector3();
      const ct = new THREE.Vector3();
      b.getSize(sz); b.getCenter(ct);
      const tmpBox = new THREE.BoxGeometry(Math.max(0.6, sz.x), Math.max(0.6, sz.y), Math.max(0.6, sz.z));
      const wg = new THREE.EdgesGeometry(tmpBox);
      tmpBox.dispose();
      const wm = new THREE.LineBasicMaterial({ color: colorOf(d.code), depthTest: false, depthWrite: false, transparent: true, opacity: 0.95 });
      const lines = new THREE.LineSegments(wg, wm);
      lines.position.copy(ct);
      lines.renderOrder = 9991;
      grp.add(lines);
    }
    scene.add(grp);
    ctx.state._archAuditGroup = grp;
  }
  ctx.state.needRender = true;
}

export function inspectArchTarget(ctx, cx, cz, radius = 90, view = 'plan', opts = {}) {
  const r = Math.max(15, Number(radius) || 90);
  const v = String(view || 'plan').toLowerCase();
  const baseZ = THREE.MathUtils.clamp(620 / r, 0.8, 12.0);
  const presets = {
    plan:        [cx, cz, baseZ * 0.95, 0.0, 0],
    obliquene:   [cx, cz, baseZ * 1.15, Math.PI * 0.25, 0],
    obliquesw:   [cx, cz, baseZ * 1.15, Math.PI * 1.25, 0],
    grazingn:    [cx, cz, baseZ * 1.65, 0.0, 1],
    grazinge:    [cx, cz, baseZ * 1.65, Math.PI * 0.5, 1],
    grazings:    [cx, cz, baseZ * 1.65, Math.PI, 1],
    grazingw:    [cx, cz, baseZ * 1.65, Math.PI * 1.5, 1],
    courtyardup: [cx, cz, Math.max(5.5, baseZ * 2.2), Math.PI * 0.25, 1],
  };
  const [tx, tz, zoom, yaw, proj] = presets[v] || presets.plan;
  if (typeof window.__jaksimJump === 'function') {
    window.__jaksimJump(tx, tz, zoom, yaw, proj, opts.hour ?? null);
  }
  if (opts.mode) {
    setArchDebugMode(ctx, opts.mode, opts);
  }
  ctx.state.needRender = true;
  return { view: v, cx: tx, cz: tz, zoom: +zoom.toFixed(2), yaw: +yaw.toFixed(3), proj, mode: opts.mode || null };
}
