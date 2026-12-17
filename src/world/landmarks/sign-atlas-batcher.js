import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { attachCpuDropOnUpload } from '../tile-stream-manager.js';
import { stampDamageOwners } from '../../disaster/damage-gpu.js';

const ATLAS_SZ = 2048;
const PAD_PX = 2;
const MAX_PACK_W = 512;
const MAX_PACK_H = 256;
const CELL_M = 1024;

export function parseSignVec3(s) {
  const m = /vec3\s*\(\s*([^,]+),\s*([^,]+),\s*([^)]+)\)/.exec(s || '');
  return m
    ? [Number(m[1]) || 1.0, Number(m[2]) || 1.0, Number(m[3]) || 1.0]
    : [1.0, 0.98, 0.92];
}

function createCanvas2D(w, h) {
  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    return cv;
  }
  return {
    width: w,
    height: h,
    getContext: () => ({
      fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', textBaseline: '',
      clearRect() {}, fillRect() {}, strokeRect() {}, drawImage() {},
      beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, arc() {}, fill() {}, stroke() {},
      fillText() {}, strokeText() {}, save() {}, restore() {}, translate() {}, rotate() {}, scale() {},
      createLinearGradient() { return { addColorStop() {} }; },
      createRadialGradient() { return { addColorStop() {} }; },
    }),
  };
}

/**
 * Dynamic shelf-packing 2048x2048 atlas batcher for architectural signage (`mkArchSign`,
 * `mkCanvasPBR`, `mkGlowSignMat`, `putArchSign`, `placeSignOnEdge`, `addTexturedPanel`).
 *
 * Collapses ~860 standalone 2-triangle sign draw calls and ~250 individual CanvasTextures into
 * 2-5 shared 2048x2048 atlas pages rendered through ONE compiled WebGL2 program (`archSignAtlas_shared`),
 * spatially chunked per 640 m cell and registered into `LMK_DETAIL` with `minZ: 0.72` and `castShadow = false`.
 */
export function createSignAtlasBatcher(ctx) {
  const { LMK_DETAIL, patch, renderer, rep, scene } = ctx;
  const maxAniso = Math.min(ctx.CFG?.anisotropy || (ctx.CFG?.mobileLite ? 4 : 8), renderer?.capabilities?.getMaxAnisotropy?.() || 4);

  const opaquePages = [];
  const cutoutPages = [];
  const pendingCells = new Map();
  const createdSignMats = [];
  let packedCount = 0;
  let batchedQuadCount = 0;
  let flushedMeshCount = 0;

  const makeAtlasMaterial = (tex, isCutout) => {
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      alphaTest: isCutout ? 0.18 : 0,
      alphaToCoverage: Boolean(isCutout && (ctx.CFG?.msaa || 0) >= 2),
      side: THREE.DoubleSide,
      roughness: 0.34,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: 0,
      polygonOffsetUnits: isCutout ? -6 : -5,
    });
    if (typeof patch === 'function' && typeof rep === 'function') {
      return patch(mat, 'archSignAtlas_shared', sh => {
        sh.vertexShader = rep(sh.vertexShader, '#include <common>', `#include <common>
          attribute vec4 aSignGlow;
          attribute vec2 aSignCtrl;
          varying vec4 vSignGlow;
          varying vec2 vSignCtrl;`);
        sh.vertexShader = rep(sh.vertexShader, '#include <begin_vertex>', `#include <begin_vertex>
          vSignGlow = aSignGlow;
          vSignCtrl = aSignCtrl;`);
        sh.fragmentShader = rep(sh.fragmentShader, '#include <common>', `#include <common>
          varying vec4 vSignGlow;
          varying vec2 vSignCtrl;`);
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
          if (vSignCtrl.y > 1.5) {
            totalEmissiveRadiance += diffuseColor.rgb * vSignGlow.rgb * vSignGlow.w * mix(0.06, 1.55, smoothstep(0.04, 0.65, max(uNight, uStormDark * 0.90)));
          } else if (vSignCtrl.y > 0.5) {
            totalEmissiveRadiance += diffuseColor.rgb * vSignGlow.rgb * mix(vSignCtrl.x, vSignGlow.w, smoothstep(0.06, 0.72, max(uNight, uStormDark * 0.90)));
          } else if (vSignCtrl.x > 0.001) {
            totalEmissiveRadiance += diffuseColor.rgb * vSignGlow.rgb * vSignCtrl.x;
          }`);
      });
    }
    mat.userData.patchKey = 'archSignAtlas_shared';
    return mat;
  };

  const createPage = (isCutout) => {
    const pool = isCutout ? cutoutPages : opaquePages;
    const cv = createCanvas2D(ATLAS_SZ, ATLAS_SZ);
    const c2d = cv.getContext('2d');
    if (c2d && !isCutout) {
      c2d.fillStyle = '#20242a';
      c2d.fillRect(0, 0, ATLAS_SZ, ATLAS_SZ);
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    const page = {
      idx: pool.length,
      isCutout,
      canvas: cv,
      ctx2d: c2d,
      tex,
      mat: makeAtlasMaterial(tex, isCutout),
      curX: 0,
      curY: 0,
      shelfH: 0,
      dirty: false,
      slots: 0,
    };
    pool.push(page);
    return page;
  };

  const packIntoAtlas = (meta) => {
    if (meta.packed) return meta.packed;
    const src = meta.canvas;
    if (!src) return null;
    const scale = Math.min(1, MAX_PACK_W / Math.max(1, meta.w), MAX_PACK_H / Math.max(1, meta.h));
    const pw = Math.max(8, Math.round(meta.w * scale));
    const ph = Math.max(8, Math.round(meta.h * scale));
    const boxW = pw + PAD_PX * 2;
    const boxH = ph + PAD_PX * 2;
    const isCutout = meta.alphaTest > 0;
    const pool = isCutout ? cutoutPages : opaquePages;

    let page = null;
    for (let i = 0; i < pool.length; i++) {
      const p = pool[i];
      if (p.curX + boxW <= ATLAS_SZ && p.curY + Math.max(p.shelfH, boxH) <= ATLAS_SZ) {
        page = p;
        break;
      }
      if (p.curY + p.shelfH + boxH <= ATLAS_SZ) {
        p.curX = 0;
        p.curY += p.shelfH;
        p.shelfH = 0;
        page = p;
        break;
      }
    }
    if (!page) page = createPage(isCutout);

    const dx = page.curX + PAD_PX;
    const dy = page.curY + PAD_PX;
    page.curX += boxW;
    if (boxH > page.shelfH) page.shelfH = boxH;

    const c2d = page.ctx2d;
    if (c2d && typeof c2d.drawImage === 'function') {
      try {
        c2d.drawImage(src, 0, 0, meta.w, meta.h, dx, dy, pw, ph);
        // 2px border clamp extrusion prevents adjacent-sign bleed under mipmapping and anisotropic filtering.
        c2d.drawImage(src, 0, 0, meta.w, 1, dx, dy - PAD_PX, pw, PAD_PX);
        c2d.drawImage(src, 0, meta.h - 1, meta.w, 1, dx, dy + ph, pw, PAD_PX);
        c2d.drawImage(src, 0, 0, 1, meta.h, dx - PAD_PX, dy, PAD_PX, ph);
        c2d.drawImage(src, meta.w - 1, 0, 1, meta.h, dx + pw, dy, PAD_PX, ph);
      } catch (_) {
        // Headless test stub without real HTMLCanvasElement
      }
    }
    page.dirty = true;
    page.slots++;
    packedCount++;

    const u0 = (dx + 0.5) / ATLAS_SZ;
    const u1 = (dx + pw - 0.5) / ATLAS_SZ;
    // CanvasTexture flipY = true: v=1 samples canvas row 0 (top), v=0 samples canvas row ATLAS_SZ (bottom).
    const vTop = 1.0 - (dy + 0.5) / ATLAS_SZ;
    const vBot = 1.0 - (dy + ph - 0.5) / ATLAS_SZ;
    meta.packed = { page, isCutout, u0, u1, vBot, vTop };
    return meta.packed;
  };

  const makeMaterialToken = (meta, fallbackBuilder) => {
    let standaloneBuilt = false;
    const mat = new THREE.MeshStandardMaterial({
      alphaTest: meta.alphaTest,
      side: meta.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
      roughness: meta.roughness,
      metalness: meta.metalness,
      ...(meta.polygonOffset ? { polygonOffset: true, polygonOffsetFactor: meta.polygonOffsetFactor, polygonOffsetUnits: meta.polygonOffsetUnits } : {}),
    });
    const ensureStandaloneTex = () => {
      if (standaloneBuilt) return mat;
      standaloneBuilt = true;
      meta.standaloneUsed = true;
      const cv = meta.canvas || (() => {
        const c = createCanvas2D(meta.w, meta.h);
        if (meta.drawFn) meta.drawFn(c.getContext('2d'), meta.w, meta.h);
        return c;
      })();
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAniso;
      if (meta.repeat) {
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(meta.repeat[0], meta.repeat[1]);
      }
      mat.map = tex;
      if (meta.emissiveHex) {
        mat.emissive = new THREE.Color(meta.emissiveHex);
        mat.emissiveMap = tex;
        mat.emissiveIntensity = meta.emissiveIntensity;
      }
      if (fallbackBuilder) fallbackBuilder(mat);
      mat.needsUpdate = true;
      return mat;
    };
    mat.userData._signMeta = meta;
    mat.userData._ensureStandaloneTex = ensureStandaloneTex;
    if (meta.repeat) ensureStandaloneTex();
    createdSignMats.push(mat);
    return mat;
  };

  const registerArchSign = (w, h, key, drawFn, emitCol = 'vec3(1.0, 0.98, 0.92)', nightGain = 1.65, alphaTest = 0) => {
    const cv = createCanvas2D(w, h);
    drawFn(cv.getContext('2d'), w, h);
    if (emitCol && typeof emitCol === 'object') {
      const o = emitCol;
      emitCol = o.emitCol || 'vec3(1.0, 0.98, 0.92)';
      nightGain = o.nightGain ?? (Number.isFinite(o.emissiveIntensity) ? o.emissiveIntensity * 2.4 : nightGain);
      alphaTest = o.alphaTest ?? alphaTest;
    }
    const [gr, gg, gb] = parseSignVec3(emitCol);
    const meta = {
      key, w, h, canvas: cv, drawFn,
      glowR: gr, glowG: gg, glowB: gb,
      dayGain: 0.10, nightGain, todMode: 1,
      alphaTest: alphaTest || 0, doubleSided: true,
      roughness: 0.32, metalness: 0.08,
      polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -5,
      repeat: null, emissiveHex: 0, emissiveIntensity: 0,
      packed: null, batched: false, standaloneUsed: false,
    };
    return makeMaterialToken(meta, (m) => {
      m.userData.uni = {
        uSignGlowCol: { value: new THREE.Vector3(gr, gg, gb) },
        uSignGlow: { value: new THREE.Vector2(0.10, nightGain) },
      };
      if (typeof patch === 'function' && typeof rep === 'function') {
        patch(m, 'archSign_shared', sh => {
          sh.fragmentShader = rep(sh.fragmentShader, '#include <common>', '#include <common>\nuniform vec3 uSignGlowCol;\nuniform vec2 uSignGlow;');
          sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
            totalEmissiveRadiance += diffuseColor.rgb * uSignGlowCol * mix(uSignGlow.x, uSignGlow.y, smoothstep(0.06, 0.72, max(uNight, uStormDark * 0.90)));`);
        });
      }
    });
  };

  const registerCanvasPBR = (w, h, key, drawFn, opts = {}) => {
    const cv = createCanvas2D(w, h);
    drawFn(cv.getContext('2d'), w, h);
    const hasEmissive = !!opts.emissive;
    const eCol = hasEmissive ? new THREE.Color(opts.emissive) : null;
    const eInt = opts.emissiveIntensity ?? 0.5;
    const todMode = hasEmissive ? (opts.alwaysLit === true ? 0 : 2) : 0;
    const meta = {
      key, w, h, canvas: cv, drawFn,
      glowR: eCol ? eCol.r : 0, glowG: eCol ? eCol.g : 0, glowB: eCol ? eCol.b : 0,
      dayGain: (hasEmissive && opts.alwaysLit === true) ? eInt : 0,
      nightGain: hasEmissive ? eInt : 0,
      todMode,
      alphaTest: opts.alphaTest ?? 0,
      doubleSided: !!opts.double,
      roughness: opts.roughness ?? 0.46,
      metalness: opts.metalness ?? 0.08,
      polygonOffset: !!opts.polygonOffset,
      polygonOffsetFactor: opts.polygonOffsetFactor ?? 0,
      polygonOffsetUnits: opts.polygonOffsetUnits ?? 0,
      repeat: opts.repeat || null,
      isPreAtlas: w >= 1536 && h >= 768,
      emissiveHex: hasEmissive ? opts.emissive : 0,
      emissiveIntensity: eInt,
      packed: null, batched: false, standaloneUsed: false,
    };
    return makeMaterialToken(meta, (m) => {
      if (typeof patch === 'function' && typeof rep === 'function') {
        if (hasEmissive && opts.alwaysLit !== true) {
          patch(m, 'canvasSignTod', sh => {
            sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
              totalEmissiveRadiance *= mix(0.06, 1.55, smoothstep(0.04, 0.65, uNight));`);
          });
        } else {
          patch(m, 'canvasPBR_shared');
        }
      }
    });
  };

  const enqueueGeometry = (mat, geo, px, pz, minZ = 0.72, fid = -1) => {
    const meta = mat?.userData?._signMeta;
    let canPack = !!(meta && !meta.repeat && !meta.isPreAtlas);
    if (canPack && geo?.attributes?.uv) {
      const uvA = geo.attributes.uv.array;
      for (let i = 0; i < uvA.length; i++) {
        if (uvA[i] < -0.04 || uvA[i] > 1.04) { canPack = false; break; }
      }
    }
    if (!canPack) {
      if (mat?.userData?._ensureStandaloneTex) mat.userData._ensureStandaloneTex();
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = false;
      m.receiveShadow = true;
      m.matrixAutoUpdate = false;
      m.updateMatrix();
      scene.add(m);
      if (LMK_DETAIL) {
        m.visible = false;
        LMK_DETAIL.push({ m, mat, cx: px, cz: pz, cellR: 60, minZ, castZ: 99, rangka: false });
      }
      return m;
    }

    const slot = packIntoAtlas(meta);
    if (!slot) return null;
    meta.batched = true;

    const g = geo.index ? geo.toNonIndexed() : geo;
    g.userData.fid = fid;
    if (g !== geo) geo.dispose();
    const pos = g.attributes.position;
    const uv = g.attributes.uv;
    if (!pos || !uv) { g.dispose(); return null; }
    if (!g.attributes.normal) g.computeVertexNormals();
    for (const k of Object.keys(g.attributes)) {
      if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    }

    const n = pos.count;
    const uvArr = uv.array;
    const du = slot.u1 - slot.u0;
    const dv = slot.vTop - slot.vBot;
    for (let i = 0; i < n; i++) {
      uvArr[i * 2] = slot.u0 + uvArr[i * 2] * du;
      uvArr[i * 2 + 1] = slot.vBot + uvArr[i * 2 + 1] * dv;
    }
    uv.needsUpdate = true;

    const glowArr = new Float32Array(n * 4);
    const ctrlArr = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      glowArr[i * 4] = meta.glowR;
      glowArr[i * 4 + 1] = meta.glowG;
      glowArr[i * 4 + 2] = meta.glowB;
      glowArr[i * 4 + 3] = meta.nightGain;
      ctrlArr[i * 2] = meta.dayGain;
      ctrlArr[i * 2 + 1] = meta.todMode;
    }
    g.setAttribute('aSignGlow', new THREE.BufferAttribute(glowArr, 4));
    g.setAttribute('aSignCtrl', new THREE.BufferAttribute(ctrlArr, 2));

    const ix = Math.floor(px / CELL_M);
    const iz = Math.floor(pz / CELL_M);
    const bKey = `${slot.isCutout ? 1 : 0}:${slot.page.idx}:${ix},${iz}`;
    let bucket = pendingCells.get(bKey);
    if (!bucket) {
      bucket = { page: slot.page, ix, iz, minZ, geos: [] };
      pendingCells.set(bKey, bucket);
    } else if (minZ < bucket.minZ) {
      bucket.minZ = minZ;
    }
    bucket.geos.push(g);
    batchedQuadCount++;
    return null;
  };

  const flush = () => {
    // 1. Upload updated atlas pages once per batch (never mid-frame in tick())
    for (const p of opaquePages) { if (p.dirty) { p.tex.needsUpdate = true; p.dirty = false; } }
    for (const p of cutoutPages) { if (p.dirty) { p.tex.needsUpdate = true; p.dirty = false; } }

    // 2. Merge queued quads per (atlasPage, 640m spatial cell) into LMK_DETAIL
    for (const bucket of pendingCells.values()) {
      if (!bucket.geos.length) continue;
      const merged = mergeGeometries(bucket.geos);
      if (merged) stampDamageOwners(merged, bucket.geos);
      for (let i = 0; i < bucket.geos.length; i++) bucket.geos[i].dispose();
      bucket.geos.length = 0;
      if (!merged) continue;
      ctx.sanitizeGeometry?.(merged);
      merged.computeBoundingSphere();
      attachCpuDropOnUpload(merged, false);
      const m = new THREE.Mesh(merged, bucket.page.mat);
      m.castShadow = false;
      m.receiveShadow = true;
      m.renderOrder = bucket.page.isCutout ? 2 : 1;
      m.matrixAutoUpdate = false;
      m.updateMatrix();
      m.userData.unit = 'archSignAtlas';
      scene.add(m);
      if (LMK_DETAIL) {
        m.visible = false;
        LMK_DETAIL.push({
          m,
          mat: bucket.page.mat,
          cx: (bucket.ix + 0.5) * CELL_M,
          cz: (bucket.iz + 0.5) * CELL_M,
          cellR: CELL_M * 0.78,
          minZ: bucket.minZ,
          castZ: 99,
          rangka: false,
        });
      }
      flushedMeshCount++;
    }
    pendingCells.clear();

    // 3. Ensure any direct standalone `new THREE.Mesh(geo, mat)` in scene materializes its texture cleanly,
    //    and release temporary 2D canvas backing buffers for atlas-only signs so GC reclaims them immediately.
    if (scene && Array.isArray(scene.children)) {
      const scanDirect = (obj) => {
        if (!obj) return;
        const mat = obj.material;
        if (mat) {
          if (Array.isArray(mat)) {
            for (let i = 0; i < mat.length; i++) mat[i]?.userData?._ensureStandaloneTex?.();
          } else {
            mat.userData?._ensureStandaloneTex?.();
          }
        }
        if (obj.children && obj.children.length) {
          for (let i = 0; i < obj.children.length; i++) scanDirect(obj.children[i]);
        }
      };
      for (let i = 0; i < scene.children.length; i++) scanDirect(scene.children[i]);
    }
    for (let i = 0; i < createdSignMats.length; i++) {
      const meta = createdSignMats[i].userData?._signMeta;
      if (meta && meta.batched && !meta.standaloneUsed && meta.canvas) {
        meta.canvas = null;
      }
    }
  };

  const tryEnqueueLMK = (mat, geo, minZ = 0.72, fid = -1) => {
    const meta = mat?.userData?._signMeta;
    if (!meta || meta.repeat || meta.isPreAtlas) return false;
    const pos = geo?.attributes?.position;
    const uv = geo?.attributes?.uv;
    if (!pos || !uv || !pos.count) return false;
    const pArr = pos.array;
    for (let i = 0; i < pArr.length; i++) if (!Number.isFinite(pArr[i])) return false;
    const uvA = uv.array;
    for (let i = 0; i < uvA.length; i++) {
      if (uvA[i] < -0.04 || uvA[i] > 1.04) return false;
    }
    if (!geo.boundingBox) geo.computeBoundingBox();
    const bb = geo.boundingBox;
    const cx = bb ? (bb.min.x + bb.max.x) * 0.5 : 0;
    const cz = bb ? (bb.min.z + bb.max.z) * 0.5 : 0;
    const span = bb ? Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) : 0;
    enqueueGeometry(mat, geo, cx, cz, span >= 16 ? 0.58 : minZ, fid);
    return true;
  };

  const getStats = () => ({
    opaquePages: opaquePages.length,
    cutoutPages: cutoutPages.length,
    totalPages: opaquePages.length + cutoutPages.length,
    packedSigns: packedCount,
    batchedQuads: batchedQuadCount,
    flushedMeshes: flushedMeshCount,
  });

  return {
    registerArchSign,
    registerCanvasPBR,
    enqueueGeometry,
    tryEnqueueLMK,
    flush,
    getStats,
  };
}
