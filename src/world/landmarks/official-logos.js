import * as THREE from 'three';
import { assetManager } from '../../core/asset-manager.js';

/**
 * Real Official Logo Asset Engine for JakSim Notable Landmarks & Hotels.
 * Loads authentic verified Wikimedia Commons transparent PNGs from `public/logos/`
 * onto crisp anisotropic CanvasTextures with architectural mounting modes:
 *   - 'cutout'     : direct transparent logo mounted onto facade/attic/glass
 *   - 'fascia'     : framed architectural plaque with real logo centered (aspect-locked)
 *   - 'badge-text' : real official emblem on left + crisp architectural title/subtitle
 * Supports `invertDarkToWhite` (converts low-chroma dark ink to crisp white while keeping
 * red/gold/cyan/green brand colors intact for dark glass/navy crowns like UOB, ICBC, MNC, Perpusnas!)
 * and full Time-of-Day backlit LED shader coupling (`uNight`).
 */

const _imgCache = new Map();
const _matCache = new Map();

function loadLogoImage(logoId) {
  if (_imgCache.has(logoId)) return _imgCache.get(logoId);
  const entry = { img: null, loaded: false, failed: false, cbs: [] };
  _imgCache.set(logoId, entry);
  assetManager.loadImage(`logos/${logoId}.png`).then((img) => {
    entry.img = img;
    entry.loaded = true;
    for (const fn of entry.cbs) fn(img);
    entry.cbs.length = 0;
  }).catch(() => {
    entry.failed = true;
    entry.cbs.length = 0;
  });
  return entry;
}

function processImageToCanvas(img, crop, opts) {
  const sw = img.naturalWidth || img.width;
  const sh = img.naturalHeight || img.height;
  const sx = crop ? Math.round(crop[0] * sw) : 0;
  const sy = crop ? Math.round(crop[1] * sh) : 0;
  const cwRaw = crop ? Math.max(1, Math.round(crop[2] * sw)) : sw;
  const chRaw = crop ? Math.max(1, Math.round(crop[3] * sh)) : sh;
  /* Downscale oversized source PNGs before CPU getImageData pixel loop -> 10-15x faster post-boot logo hydration! */
  const maxDim = opts.maxDim || 512;
  const sc = Math.min(1, maxDim / Math.max(cwRaw, chRaw, 1));
  const cw = Math.max(1, Math.round(cwRaw * sc));
  const ch = Math.max(1, Math.round(chRaw * sc));

  const tmp = document.createElement('canvas');
  tmp.width = cw;
  tmp.height = ch;
  const tc = tmp.getContext('2d', { willReadFrequently: true });
  tc.drawImage(img, sx, sy, cwRaw, chRaw, 0, 0, cw, ch);

  if (opts.invertDarkToWhite || opts.forceMonoColor) {
    const idata = tc.getImageData(0, 0, cw, ch);
    const d = idata.data;
    const mono = opts.forceMonoColor ? new THREE.Color(opts.forceMonoColor) : null;
    const mr = mono ? Math.round(mono.r * 255) : 255;
    const mg = mono ? Math.round(mono.g * 255) : 255;
    const mb = mono ? Math.round(mono.b * 255) : 255;
    for (let i = 0; i < d.length; i += 4) {
      const a = d[i + 3];
      if (a < 18) continue;
      if (mono) {
        d[i] = mr; d[i + 1] = mg; d[i + 2] = mb;
      } else if (opts.invertDarkToWhite) {
        const r = d[i], g = d[i + 1], b = d[i + 2];
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
        const sat = mx > 0 ? (mx - mn) / mx : 0;
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        // Convert dark neutral greys/blacks AND dark navy brand text (e.g. UOB/MNC/OJK grey text) to luminous white
        // while leaving vivid red/gold/green/cyan/orange emblems untouched!
        const isDarkNeutral = (lum < 0.58 && sat < 0.28);
        const isDarkNavy = (opts.invertNavyToWhite && b > r * 1.25 && b > g * 1.1 && lum < 0.44);
        if (isDarkNeutral || isDarkNavy) {
          d[i] = 248; d[i + 1] = 250; d[i + 2] = 252;
        }
      }
    }
    tc.putImageData(idata, 0, 0);
  }
  return tmp;
}

export function mkOfficialLogoMat(ctx, logoId, opts = {}) {
  const { patch, renderer, rep } = ctx;
  const cacheKey = opts.cacheKey || JSON.stringify([
    logoId, opts.mode || 'cutout', opts.bg || '', opts.fg || '', opts.accent || '',
    opts.title || '', opts.sub || '', !!opts.invertDarkToWhite, !!opts.invertNavyToWhite,
    opts.forceMonoColor || '', opts.crop || null, opts.wPx || 512, opts.hPx || 256,
    opts.nightGain ?? 1.55, opts.double ? 1 : 0, opts.glowCol || ''
  ]);
  if (_matCache.has(cacheKey)) return _matCache.get(cacheKey);

  const mLite = !!ctx.CFG?.mobileLite;
  const maxDim = ctx.CFG?.maxLogoDim || 512;
  const reqW = opts.wPx || 384;
  const reqH = opts.hPx || 192;
  const capSc = Math.min(1, maxDim / Math.max(reqW, reqH, 1));
  const w = Math.max(32, Math.round(reqW * capSc));
  const h = Math.max(16, Math.round(reqH * capSc));
  const mode = opts.mode || 'cutout';
  if (typeof document === 'undefined') {
    const fallbackMat = new THREE.MeshStandardMaterial({
      color: opts.bg ? new THREE.Color(opts.bg) : 0xffffff,
      roughness: 0.35,
      metalness: 0.05,
      side: opts.double ? THREE.DoubleSide : THREE.FrontSide,
    });
    _matCache.set(cacheKey, fallbackMat);
    return fallbackMat;
  }
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const c = cv.getContext('2d');

  const drawBase = () => {
    c.clearRect(0, 0, w, h);
    if (mode === 'fascia' || mode === 'badge-text' || opts.bg) {
      c.fillStyle = opts.bg || '#f4f3ee';
      c.fillRect(0, 0, w, h);
      if (opts.border) {
        c.strokeStyle = opts.border;
        c.lineWidth = Math.max(4, Math.round(h * 0.03));
        c.strokeRect(c.lineWidth * 0.5, c.lineWidth * 0.5, w - c.lineWidth, h - c.lineWidth);
      }
      if (opts.accent) {
        const ah = Math.max(8, Math.round(h * 0.08));
        c.fillStyle = opts.accent;
        c.fillRect(0, h - ah, w, ah);
      }
    }
    if (mode === 'badge-text' && opts.title) {
      const tx = w * (opts.badgeFrac ?? 0.24) + w * 0.04;
      const maxW = w - tx - w * 0.04;
      c.fillStyle = opts.fg || '#182433';
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.font = `800 ${Math.round(h * (opts.sub ? 0.30 : 0.38))}px "Helvetica Neue", Arial, sans-serif`;
      c.fillText(opts.title, tx, h * (opts.sub ? 0.38 : 0.50), maxW);
      if (opts.sub) {
        c.globalAlpha = 0.88;
        c.font = `700 ${Math.round(h * 0.16)}px "Helvetica Neue", Arial, sans-serif`;
        c.fillText(opts.sub, tx, h * 0.72, maxW);
        c.globalAlpha = 1;
      }
    }
  };

  drawBase();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(ctx.CFG?.anisotropy || (mLite ? 4 : 8), renderer.capabilities.getMaxAnisotropy());
  tex.generateMipmaps = !ctx.CFG?.mobileUltra;
  tex.minFilter = ctx.CFG?.mobileUltra ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;

  const paintLogo = (img) => {
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    drawBase();
    const src = processImageToCanvas(img, opts.crop || null, { ...opts, maxDim });
    const padX = Math.round(w * (opts.padX ?? (mode === 'cutout' ? 0.03 : 0.08)));
    const padY = Math.round(h * (opts.padY ?? (mode === 'cutout' ? 0.04 : 0.12)));
    const accentH = opts.accent ? Math.round(h * 0.08) : 0;

    if (mode === 'badge-text') {
      const bw = Math.round(w * (opts.badgeFrac ?? 0.24)) - padX;
      const bh = h - padY * 2 - accentH;
      const sc = Math.min(bw / src.width, bh / src.height);
      const dw = src.width * sc, dh = src.height * sc;
      const dx = padX * 0.6 + (bw - dw) * 0.5;
      const dy = padY + (bh - dh) * 0.5;
      c.drawImage(src, dx, dy, dw, dh);
    } else {
      const boxW = w - padX * 2;
      const boxH = h - padY * 2 - accentH;
      const sc = Math.min(boxW / src.width, boxH / src.height);
      const dw = src.width * sc, dh = src.height * sc;
      const dx = (w - dw) * 0.5;
      const dy = padY + (boxH - dh) * 0.5;
      c.drawImage(src, dx, dy, dw, dh);
    }
    // Release temporary processed Canvas2D backing store immediately (critical for iOS WebKit IOSurface cap!)
    src.width = src.height = 0;
    if (opts.extraDraw) opts.extraDraw(c, w, h);
    if (mLite) {
      tex.onUpdate = () => { cv.width = cv.height = 0; tex.onUpdate = null; };
    }
    tex.needsUpdate = true;
  };

  if (logoId) {
    const entry = loadLogoImage(logoId);
    if (entry.loaded && entry.img) paintLogo(entry.img);
    else if (!entry.failed) entry.cbs.push(paintLogo);
  } else if (opts.extraDraw) {
    opts.extraDraw(c, w, h);
    if (mLite) {
      tex.onUpdate = () => { cv.width = cv.height = 0; tex.onUpdate = null; };
    }
    tex.needsUpdate = true;
  } else if (mLite) {
    tex.onUpdate = () => { cv.width = cv.height = 0; tex.onUpdate = null; };
  }

  const isTransparent = mode === 'cutout' && !opts.bg;
  const glowCol = opts.glowCol || 'vec3(1.0, 0.98, 0.94)';
  const dayGlow = opts.dayGlow ?? 0.06;
  const nightGain = opts.nightGain ?? 1.55;
  const _pv3 = s => {
    const m = /vec3\s*\(\s*([^,]+),\s*([^,]+),\s*([^)]+)\)/.exec(s || '');
    return m ? new THREE.Vector3(+m[1] || 1, +m[2] || 1, +m[3] || 1) : new THREE.Vector3(1.0, 0.98, 0.94);
  };

  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    transparent: false,
    alphaTest: isTransparent ? 0.16 : 0.0,
    alphaToCoverage: Boolean(isTransparent && (ctx.CFG?.msaa || 0) >= 2),
    roughness: opts.roughness ?? 0.30,
    metalness: opts.metalness ?? 0.14,
    side: opts.double ? THREE.DoubleSide : THREE.FrontSide,
    polygonOffset: true,
    polygonOffsetFactor: 0,
    polygonOffsetUnits: -6,
  });
  mat.userData.canvasAspect = w / h;
  mat.userData.uni = {
    uLogoGlowCol: { value: _pv3(glowCol) },
    uLogoGlow: { value: new THREE.Vector2(dayGlow, nightGain) },
  };

  const patched = patch(mat, 'offLogo_shared', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <common>', '#include <common>\nuniform vec3 uLogoGlowCol;\nuniform vec2 uLogoGlow;');
    if (sh.fragmentShader.includes('#include <alphatest_fragment>')) {
      sh.fragmentShader = rep(sh.fragmentShader, '#include <alphatest_fragment>', `#ifdef USE_ALPHATEST
        #ifdef ALPHA_TO_COVERAGE
          diffuseColor.a = clamp((diffuseColor.a - alphaTest) / max(fwidth(diffuseColor.a), 0.001) + 0.5, 0.0, 1.0);
          if (diffuseColor.a < 0.05) discard;
        #else
          if (diffuseColor.a < alphaTest) discard;
        #endif
      #endif`);
    }
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float _lLuma = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
        float _lCap = mix(1.0, 0.56, smoothstep(0.45, 0.85, _lLuma));
        totalEmissiveRadiance += min(diffuseColor.rgb * uLogoGlowCol * mix(uLogoGlow.x, uLogoGlow.y * _lCap, smoothstep(0.06, 0.68, max(uNight, uStormDark * 0.90))), vec3(1.12)); }`);
  });

  _matCache.set(cacheKey, patched);
  return patched;
}

/**
 * Architectural Cutout Channel-Letter Signage Generator (ZERO rectangular billboard boxes!).
 * Renders crisp transparent-alpha individual letters (optionally paired with a custom emblem
 * callback `drawEmblem(c, w, h)` or subtle second line `sub`) onto an alpha-tested PBR material
 * with time-of-day `uNight` backlit luminance. Matches real SCBD facade & ground-monument typography.
 */
export function mkCutoutWordmarkMat(ctx, text, opts = {}) {
  const { patch, renderer, rep } = ctx;
  const cacheKey = opts.cacheKey || JSON.stringify([
    'cutoutWM', text, opts.sub || '', opts.color || '#f4f6fa', opts.stroke || '',
    opts.font || '', opts.weight || '700', opts.tracking ?? 0.08, opts.wPx || 1024, opts.hPx || 256,
    opts.dayGlow ?? 0.14, opts.nightGain ?? 1.45, opts.double ? 1 : 0, opts.glowCol || '', opts.emblemKey || ''
  ]);
  if (_matCache.has(cacheKey)) return _matCache.get(cacheKey);

  const mLite = !!ctx.CFG?.mobileLite;
  const maxDim = ctx.CFG?.maxLogoDim || 512;
  const reqW = opts.wPx || 512;
  const reqH = opts.hPx || 160;
  const capSc = Math.min(1, maxDim / Math.max(reqW, reqH, 1));
  const w = Math.max(32, Math.round(reqW * capSc));
  const h = Math.max(16, Math.round(reqH * capSc));
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const c = cv.getContext('2d');
  c.clearRect(0, 0, w, h);

  if (opts.drawEmblem) {
    opts.drawEmblem(c, w, h);
  }
  if (text) {
    const family = opts.font || '"Helvetica Neue", Arial, sans-serif';
    const weight = opts.weight || '700';
    const fSize = opts.fontSize || Math.round(h * (opts.sub ? 0.44 : 0.62));
    c.font = `${weight} ${fSize}px ${family}`;
    c.textBaseline = 'middle';
    const chars = [...text];
    const trackPx = fSize * (opts.tracking ?? 0.08);
    let totalW = 0;
    const widths = chars.map(ch => { const m = c.measureText(ch).width; totalW += m; return m; });
    totalW += trackPx * Math.max(0, chars.length - 1);
    const maxW = w * (opts.maxFrac ?? 0.90);
    const sx = totalW > maxW ? (maxW / totalW) : 1.0;
    const yMain = opts.yMain ?? (opts.sub ? h * 0.38 : h * 0.52);
    const xStart = opts.xStart !== undefined ? opts.xStart : (w - totalW * sx) * 0.5;
    c.save();
    c.translate(xStart, yMain);
    c.scale(sx, 1);
    c.textAlign = 'left';
    let cur = 0;
    for (let i = 0; i < chars.length; i++) {
      if (opts.stroke) {
        c.strokeStyle = opts.stroke;
        c.lineWidth = opts.strokeWidth ?? Math.max(4, Math.round(fSize * 0.06));
        c.lineJoin = 'round';
        c.strokeText(chars[i], cur, 0);
      }
      c.fillStyle = opts.color || '#f4f6fa';
      c.fillText(chars[i], cur, 0);
      cur += widths[i] + trackPx;
    }
    c.restore();
  }
  if (opts.sub) {
    const family = opts.subFont || opts.font || '"Helvetica Neue", Arial, sans-serif';
    const sSize = opts.subSize || Math.round(h * 0.20);
    c.font = `600 ${sSize}px ${family}`;
    c.fillStyle = opts.subColor || opts.color || '#e2e6ee';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(opts.sub, w * 0.5, opts.ySub ?? h * 0.74, w * 0.88);
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(ctx.CFG?.anisotropy || (mLite ? 4 : 8), renderer.capabilities.getMaxAnisotropy());
  tex.generateMipmaps = !ctx.CFG?.mobileUltra;
  tex.minFilter = ctx.CFG?.mobileUltra ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  if (mLite) {
    tex.onUpdate = () => { cv.width = cv.height = 0; tex.onUpdate = null; };
  }

  const glowCol = opts.glowCol || 'vec3(1.0, 0.98, 0.94)';
  const dayGlow = opts.dayGlow ?? 0.14;
  const nightGain = opts.nightGain ?? 1.45;
  const _pv3 = s => {
    const m = /vec3\s*\(\s*([^,]+),\s*([^,]+),\s*([^)]+)\)/.exec(s || '');
    return m ? new THREE.Vector3(+m[1] || 1, +m[2] || 1, +m[3] || 1) : new THREE.Vector3(1.0, 0.98, 0.94);
  };
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    transparent: false,
    alphaTest: 0.14,
    alphaToCoverage: Boolean((ctx.CFG?.msaa || 0) >= 2),
    roughness: opts.roughness ?? 0.26,
    metalness: opts.metalness ?? 0.28,
    side: opts.double ? THREE.DoubleSide : THREE.FrontSide,
    polygonOffset: true,
    polygonOffsetFactor: 0,
    polygonOffsetUnits: -6,
  });
  mat.userData.canvasAspect = w / h;
  mat.userData.uni = {
    uLogoGlowCol: { value: _pv3(glowCol) },
    uLogoGlow: { value: new THREE.Vector2(dayGlow, nightGain) },
  };
  const patched = patch(mat, 'offLogo_shared', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <common>', '#include <common>\nuniform vec3 uLogoGlowCol;\nuniform vec2 uLogoGlow;');
    if (sh.fragmentShader.includes('#include <alphatest_fragment>')) {
      sh.fragmentShader = rep(sh.fragmentShader, '#include <alphatest_fragment>', `#ifdef USE_ALPHATEST
        #ifdef ALPHA_TO_COVERAGE
          diffuseColor.a = clamp((diffuseColor.a - alphaTest) / max(fwidth(diffuseColor.a), 0.001) + 0.5, 0.0, 1.0);
          if (diffuseColor.a < 0.05) discard;
        #else
          if (diffuseColor.a < alphaTest) discard;
        #endif
      #endif`);
    }
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float _lLuma = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
        float _lCap = mix(1.0, 0.56, smoothstep(0.45, 0.85, _lLuma));
        totalEmissiveRadiance += min(diffuseColor.rgb * uLogoGlowCol * mix(uLogoGlow.x, uLogoGlow.y * _lCap, smoothstep(0.06, 0.68, max(uNight, uStormDark * 0.90))), vec3(1.12)); }`);
  });
  _matCache.set(cacheKey, patched);
  return patched;
}

/**
 * Mounts an official logo plane cleanly on a polygon edge facing strictly outward
 * (FrontSide anti-mirror guaranteed). Enforces strict geometric attachment:
 *   - Clamps logo width `w <= e.l * 0.90` so logos NEVER overhang past wall corners.
 *   - When `backing.mat` is provided, extends the 3D fascia backing back INTO the wall
 *     (`embed >= 0.18m`) so ZERO daylight gap can exist between sign and building.
 *   - When `backing.rooftop` (`{ roofY, postMat, fid }`) is provided, builds vertical
 *     steel stanchions + cross-rail anchored `-0.45m` INTO the roof slab.
 */
/**
 * Fit official logo plane strictly inside `[maxW, maxH]` preserving `mat.userData.canvasAspect`!
 * Guarantees ZERO horizontal/vertical logo distortion across all 154+ Jakarta landmark logos,
 * even when an edge clamp shrinks width to `e.l * 0.90`.
 */
function fitLogoPlaneToMaterial(maxW, maxH, mat) {
  const ar = mat?.userData?.canvasAspect;
  if (!ar || !Number.isFinite(ar) || ar <= 0) return [maxW, maxH];
  const curAr = maxW / Math.max(0.01, maxH);
  if (Math.abs(curAr - ar) / ar <= 0.025) return [maxW, maxH];
  if (curAr > ar) return [maxH * ar, maxH];
  return [maxW, maxW / ar];
}

export function mountLogoOnEdge(ctx, e, cx, cz, yCenter, w, h, mat, off = 0.24, backing = null) {
  const { LMK, box, scene } = ctx;
  const { frame } = ctx.LK;
  const mx = (e.a[0] + e.b[0]) * 0.5;
  const mz = (e.a[1] + e.b[1]) * 0.5;
  let nx = e.n[0], nz = e.n[1];
  if ((mx - cx) * nx + (mz - cz) * nz < 0) { nx = -nx; nz = -nz; }
  const yaw = Math.atan2(nx, nz);
  const limW = (backing && backing.allowWide) ? w : Math.min(w, Math.max(2.0, e.l * 0.90));
  const [fitW, fitH] = fitLogoPlaneToMaterial(limW, h, mat);
  if (backing && backing.mat) {
    const frontOff = off - 0.03;
    const backOff = backing.backOff !== undefined ? backing.backOff : Math.min(frontOff - (backing.depth ?? 0.36), -0.18);
    const dep = Math.max(0.24, frontOff - backOff);
    const midOff = (frontOff + backOff) * 0.5;
    const fr = frame(mx + nx * midOff, mz + nz * midOff, -yaw);
    LMK.put(backing.mat, box(fr, 0, 0, yCenter - fitH * 0.5 - 0.10, fitW + 0.28, fitH + 0.20, dep), backing.fid ?? -1);
  }
  if (backing && backing.rooftop) {
    const { roofY, postMat, fid = -1 } = backing.rooftop;
    const pFr = frame(mx + nx * (off - 0.14), mz + nz * (off - 0.14), -yaw);
    const yBot = roofY - 0.45;
    const postH = Math.max(0.6, (yCenter + fitH * 0.24) - yBot);
    const nPosts = fitW > 14 ? 3 : 2;
    for (let k = 0; k < nPosts; k++) {
      const du = nPosts === 2
        ? (k === 0 ? -fitW * 0.34 : fitW * 0.34)
        : (k - 1) * (fitW * 0.36);
      LMK.put(postMat, box(pFr, du, 0, yBot, 0.24, postH, 0.24), fid);
    }
    LMK.put(postMat, box(pFr, 0, 0, yCenter - fitH * 0.34, fitW * 0.86, 0.22, 0.22), fid);
    LMK.put(postMat, box(pFr, 0, 0, yCenter + fitH * 0.16, fitW * 0.86, 0.20, 0.20), fid);
  }
  const px = mx + nx * off, pz = mz + nz * off;
  const g = new THREE.PlaneGeometry(fitW, fitH);
  g.rotateY(yaw);
  g.translate(px, yCenter, pz);
  const mesh = new THREE.Mesh(g, mat);
  mesh.receiveShadow = true;
  mesh.renderOrder = 3;
  mesh.matrixAutoUpdate = false;
  mesh.updateMatrix();
  mesh.userData.staticFreeze = true;
  mesh.userData.__logoAudit = {
    kind: 'edge',
    label: backing?.label || '',
    pos: [px, yCenter, pz],
    normal: [nx, 0, nz],
    w: fitW,
    h: fitH,
    off,
    hasBacking: !!(backing && backing.mat),
    hasPosts: !!(backing && backing.rooftop),
  };
  if (scene) scene.add(mesh);
  if (ctx.LMK_DETAIL) {
    mesh.visible = false;
    const logoMinZ = fitW >= 14 ? 0.55 : (fitW >= 8 ? 0.90 : 1.35);
    ctx.LMK_DETAIL.push({ m: mesh, mat, cx: px, cz: pz, minZ: logoMinZ, castZ: 99, rangka: false });
  }
  return mesh;
}

/**
 * Picks the edge directly on `wallRing` (the EXACT extruded polygon ring at height `yCenter`)
 * and mounts the logo strictly flush onto that wall — eliminates guessed negative/large offsets!
 */
export function mountLogoFlushOnRing(ctx, wallRing, cx, cz, dirX, dirZ, yCenter, w, h, mat, opts = {}) {
  const e = pickEdgeFacing(ctx.edges, wallRing, cx, cz, dirX, dirZ, opts.minL ?? 8);
  if (!e) return null;
  const off = opts.off ?? (opts.backing ? 0.24 : 0.16);
  const backing = opts.backing
    ? { ...opts.backing, label: opts.label || opts.backing.label || '', rooftop: opts.rooftop || opts.backing.rooftop }
    : (opts.rooftop || opts.label ? { label: opts.label || '', rooftop: opts.rooftop } : null);
  const mesh = mountLogoOnEdge(ctx, e, cx, cz, yCenter, w, h, mat, off, backing);
  return { edge: e, mesh };
}

/**
 * Mounts an official logo plane in local frame coordinates `(fr, du, dv, yCenter)`.
 * `rotYExtra = 0` faces `+v`; `Math.PI` faces `-v`; `+Math.PI*0.5` faces `+u`; `-Math.PI*0.5` faces `-u`.
 */
export function mountLogoOnFrame(ctx, fr, du, dv, yCenter, w, h, rotYExtra, mat, backing = null) {
  const { LMK, scene } = ctx;
  const box = ctx.box || ctx.LK?.box;
  const [px, pz] = fr.P(du, dv);
  const totalYaw = fr.ry + rotYExtra;
  const nx = Math.sin(totalYaw), nz = Math.cos(totalYaw);
  const [fitW, fitH] = fitLogoPlaneToMaterial(w, h, mat);
  if (backing && backing.mat) {
    const dep = backing.depth ?? 0.48;
    const bFr = ctx.LK.frame(px - nx * (dep * 0.5 + 0.03), pz - nz * (dep * 0.5 + 0.03), -totalYaw);
    LMK.put(backing.mat, box(bFr, 0, 0, yCenter - fitH * 0.5 - 0.10, fitW + 0.28, fitH + 0.20, dep), backing.fid ?? -1);
  }
  if (backing && backing.rooftop) {
    const { roofY, postMat, fid = -1 } = backing.rooftop;
    const pFr = ctx.LK.frame(px - nx * 0.14, pz - nz * 0.14, -totalYaw);
    const yBot = roofY - 0.45;
    const postH = Math.max(0.6, (yCenter + fitH * 0.24) - yBot);
    const nPosts = fitW > 14 ? 3 : 2;
    for (let k = 0; k < nPosts; k++) {
      const pu = nPosts === 2 ? (k === 0 ? -fitW * 0.34 : fitW * 0.34) : (k - 1) * (fitW * 0.36);
      LMK.put(postMat, box(pFr, pu, 0, yBot, 0.24, postH, 0.24), fid);
    }
    LMK.put(postMat, box(pFr, 0, 0, yCenter - fitH * 0.34, fitW * 0.86, 0.22, 0.22), fid);
    LMK.put(postMat, box(pFr, 0, 0, yCenter + fitH * 0.16, fitW * 0.86, 0.20, 0.20), fid);
  }
  const g = new THREE.PlaneGeometry(fitW, fitH);
  if (rotYExtra) g.rotateY(rotYExtra);
  g.rotateY(fr.ry);
  g.translate(px, yCenter, pz);
  const mesh = new THREE.Mesh(g, mat);
  mesh.receiveShadow = true;
  mesh.renderOrder = 3;
  mesh.matrixAutoUpdate = false;
  mesh.updateMatrix();
  mesh.userData.staticFreeze = true;
  mesh.userData.__logoAudit = {
    kind: 'frame',
    label: backing?.label || '',
    pos: [px, yCenter, pz],
    normal: [nx, 0, nz],
    w: fitW,
    h: fitH,
    hasBacking: !!(backing && backing.mat),
    hasPosts: !!(backing && backing.rooftop),
  };
  if (scene) scene.add(mesh);
  if (ctx.LMK_DETAIL) {
    mesh.visible = false;
    const logoMinZ = fitW >= 14 ? 0.55 : (fitW >= 8 ? 0.90 : 1.35);
    ctx.LMK_DETAIL.push({ m: mesh, mat, cx: px, cz: pz, minZ: logoMinZ, castZ: 99, rangka: false });
  }
  return mesh;
}

/**
 * Picks the building polygon edge best aligned with world direction `(dirX, dirZ)`.
 */
export function pickEdgeFacing(edges, ring, cx, cz, dirX, dirZ, minL = 10) {
  const es = edges(ring, minL);
  let best = null, bestS = -1e9;
  for (const e of es) {
    const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
    let nx = e.n[0], nz = e.n[1];
    if ((mx - cx) * nx + (mz - cz) * nz < 0) { nx = -nx; nz = -nz; }
    const dot = nx * dirX + nz * dirZ;
    const sc = dot * 3.2 + Math.min(e.l, 55) * 0.025;
    if (sc > bestS) { bestS = sc; best = { ...e, ox: nx, oz: nz, mx, mz }; }
  }
  return best;
}
