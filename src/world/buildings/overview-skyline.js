import * as THREE from 'three';
import { emitFlatCapTriangles } from './flat-cap-triangles.js';
import { safeInset } from '../arch/tectonic-kernel.js';
import { BLD_ALBEDO_GLSL } from './building-albedo.js';

// Overview LOD2 skyline (zoom < 0.60 enter, > 0.66 exit): reduced geometry carrying the near
// shell's material identity, shaded by the near shell's own albedo functions (BLD_ALBEDO_GLSL).

/* aSkyMeta.x flags: bit 0 aSkyHex holds the OSM colour, bits 1-2 surface (0 wall, 1 flat roof, 2 pitched roof
   = the near shell's aInfo.z), bits 3-5 the far facade grammar. */
export const SKY_FLAT = 1 << 1, SKY_PITCH = 2 << 1;
export class SkyGB {
  constructor(initCap = 2048) {
    this._cap = initCap;
    this._cnt = 0;
    this._seed = 0; this._sty = 0;
    this.s = new Float32Array(initCap);
    this.y = new Uint16Array(initCap);
    this.p = new Float32Array(initCap * 3);
    this.n = new Int8Array(initCap * 3);
    this.c = new Uint8Array(initCap * 3);
    this.m = new Uint8Array(initCap * 4);
    this.owners = [];
  }
  _grow(need) {
    let nc = Math.max(this._cap + 1024, Math.ceil(this._cap * 1.5));
    while (nc < need) nc = Math.max(nc + 1024, Math.ceil(nc * 1.5));
    const p2 = new Float32Array(nc * 3); p2.set(this.p); this.p = p2;
    const n2 = new Int8Array(nc * 3); n2.set(this.n); this.n = n2;
    const c2 = new Uint8Array(nc * 3); c2.set(this.c); this.c = c2;
    const m2 = new Uint8Array(nc * 4); m2.set(this.m); this.m = m2;
    const s2 = new Float32Array(nc); s2.set(this.s); this.s = s2;
    const y2 = new Uint16Array(nc); y2.set(this.y); this.y = y2;
    this._cap = nc;
  }
  /** Identity of the vertices that follow: the near shell's seed (float32, like aInfo.x) and style code (x1000). */
  id(seed, sty) { this._seed = seed; this._sty = Math.max(0, Math.min(65535, Math.round(sty * 1000))); }
  v(x, y, z, nx, ny, nz, r8, g8, b8, m0, m1, m2, m3) {
    const idx = this._cnt++;
    if (idx >= this._cap) this._grow(idx + 1);
    const k = idx * 3, k4 = idx * 4;
    this.p[k] = x; this.p[k + 1] = y; this.p[k + 2] = z;
    this.n[k] = nx >= 1 ? 127 : nx <= -1 ? -127 : (nx * 127 + (nx >= 0 ? 0.5 : -0.5)) | 0;
    this.n[k + 1] = ny >= 1 ? 127 : ny <= -1 ? -127 : (ny * 127 + (ny >= 0 ? 0.5 : -0.5)) | 0;
    this.n[k + 2] = nz >= 1 ? 127 : nz <= -1 ? -127 : (nz * 127 + (nz >= 0 ? 0.5 : -0.5)) | 0;
    this.c[k] = r8; this.c[k + 1] = g8; this.c[k + 2] = b8;
    this.m[k4] = m0; this.m[k4 + 1] = m1; this.m[k4 + 2] = m2; this.m[k4 + 3] = m3;
    this.s[idx] = this._seed; this.y[idx] = this._sty;
  }
  triUp(a, b, c, r8, g8, b8, m0, m1, m2, m3) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-6) return;
    if (ny < 0) {
      nx = -nx; ny = -ny; nz = -nz;
      const tmp = b; b = c; c = tmp;
    }
    const inv = 1 / l;
    nx *= inv; ny *= inv; nz *= inv;
    this.v(a[0], a[1], a[2], nx, ny, nz, r8, g8, b8, m0, m1, m2, m3);
    this.v(b[0], b[1], b[2], nx, ny, nz, r8, g8, b8, m0, m1, m2, m3);
    this.v(c[0], c[1], c[2], nx, ny, nz, r8, g8, b8, m0, m1, m2, m3);
  }
  addWalls(ring, y0, y1, wR, wG, wB, m0, m1, m2, m3) {
    const len = ring.length;
    if (len < 3 || y1 <= y0 + 0.05) return;
    if (this._cnt + len * 6 > this._cap) this._grow(this._cnt + len * 6);
    for (let k = 0; k < len; k++) {
      const a = ring[k], b = ring[(k + 1) % len];
      const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
      if (l < 0.1) continue;
      const nx = dz / l, nz = -dx / l;
      const ax = a[0], az = a[1], bx = b[0], bz = b[1];
      this.v(ax, y0, az, nx, 0, nz, wR, wG, wB, m0, m1, m2, m3);
      this.v(ax, y1, az, nx, 0, nz, wR, wG, wB, m0, m1, m2, m3);
      this.v(bx, y1, bz, nx, 0, nz, wR, wG, wB, m0, m1, m2, m3);
      this.v(ax, y0, az, nx, 0, nz, wR, wG, wB, m0, m1, m2, m3);
      this.v(bx, y1, bz, nx, 0, nz, wR, wG, wB, m0, m1, m2, m3);
      this.v(bx, y0, bz, nx, 0, nz, wR, wG, wB, m0, m1, m2, m3);
    }
  }
  addFlatCap(rings, y1, rR, rG, rB, m0, m1, m2, m3) {
    emitFlatCapTriangles(rings, false, (a, b, c) => {
      this.v(a[0], y1, a[1], 0, 1, 0, rR, rG, rB, m0, m1, m2, m3);
      this.v(b[0], y1, b[1], 0, 1, 0, rR, rG, rB, m0, m1, m2, m3);
      this.v(c[0], y1, c[1], 0, 1, 0, rR, rG, rB, m0, m1, m2, m3);
    });
  }
  addPitchedRoof(obb, yEave, rise, rR, rG, rB, m1, m2, m3, isGable = false, ov = 0.06, gableWall = null) {
    const eOv = Math.max(0.06, ov || 0.06);
    const u0 = obb.u0 - eOv, u1 = obb.u1 + eOv, v0 = obb.v0 - eOv, v1 = obb.v1 + eOv;
    const L = u1 - u0, W = v1 - v0;
    if (L < 0.8 || W < 0.8 || rise < 0.25) return;
    const m0 = SKY_PITCH;
    const p00 = obb.P(u0, v0), p10 = obb.P(u1, v0), p11 = obb.P(u1, v1), p01 = obb.P(u0, v1);
    const A = [p00[0], yEave, p00[1]], B = [p10[0], yEave, p10[1]];
    const C = [p11[0], yEave, p11[1]], D = [p01[0], yEave, p01[1]];
    if (this._cnt + 24 > this._cap) this._grow(this._cnt + 24);
    const addGableTri = (pA, pB, pTop) => {
      const ux = pB[0] - pA[0], uy = pB[1] - pA[1], uz = pB[2] - pA[2];
      const vx = pTop[0] - pA[0], vy = pTop[1] - pA[1], vz = pTop[2] - pA[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz);
      if (l < 1e-6) return;
      nx /= l; ny /= l; nz /= l;
      const wR = gableWall ? gableWall[0] : rR, wG = gableWall ? gableWall[1] : rG, wB = gableWall ? gableWall[2] : rB;
      const wm0 = gableWall ? gableWall[3] : m0;
      const prevSeed = this._seed, prevSty = this._sty;
      if (gableWall) this.id(gableWall[4], gableWall[5]);
      this.v(pA[0], pA[1], pA[2], nx, ny, nz, wR, wG, wB, wm0, m1, m2, m3);
      this.v(pB[0], pB[1], pB[2], nx, ny, nz, wR, wG, wB, wm0, m1, m2, m3);
      this.v(pTop[0], pTop[1], pTop[2], nx, ny, nz, wR, wG, wB, wm0, m1, m2, m3);
      if (gableWall) { this._seed = prevSeed; this._sty = prevSty; }
    };
    if (L >= W * (isGable ? 1.0 : 1.18)) {
      const ins = isGable ? 0 : Math.min(L * 0.42, W * 0.44);
      const q0p = obb.P(u0 + ins, (v0 + v1) * 0.5), q1p = obb.P(u1 - ins, (v0 + v1) * 0.5);
      const Q0 = [q0p[0], yEave + rise, q0p[1]], Q1 = [q1p[0], yEave + rise, q1p[1]];
      this.triUp(A, B, Q1, rR, rG, rB, m0, m1, m2, m3);
      this.triUp(A, Q1, Q0, rR, rG, rB, m0, m1, m2, m3);
      this.triUp(C, D, Q0, rR, rG, rB, m0, m1, m2, m3);
      this.triUp(C, Q0, Q1, rR, rG, rB, m0, m1, m2, m3);
      if (isGable) {
        addGableTri(B, C, Q1);
        addGableTri(D, A, Q0);
      } else {
        this.triUp(B, C, Q1, rR, rG, rB, m0, m1, m2, m3);
        this.triUp(D, A, Q0, rR, rG, rB, m0, m1, m2, m3);
      }
    } else if (W > L * (isGable ? 1.0 : 1.18)) {
      const ins = isGable ? 0 : Math.min(W * 0.42, L * 0.44);
      const q0p = obb.P((u0 + u1) * 0.5, v0 + ins), q1p = obb.P((u0 + u1) * 0.5, v1 - ins);
      const Q0 = [q0p[0], yEave + rise, q0p[1]], Q1 = [q1p[0], yEave + rise, q1p[1]];
      this.triUp(D, A, Q0, rR, rG, rB, m0, m1, m2, m3);
      this.triUp(D, Q0, Q1, rR, rG, rB, m0, m1, m2, m3);
      this.triUp(B, C, Q1, rR, rG, rB, m0, m1, m2, m3);
      this.triUp(B, Q1, Q0, rR, rG, rB, m0, m1, m2, m3);
      if (isGable) {
        addGableTri(A, B, Q0);
        addGableTri(C, D, Q1);
      } else {
        this.triUp(A, B, Q0, rR, rG, rB, m0, m1, m2, m3);
        this.triUp(C, D, Q1, rR, rG, rB, m0, m1, m2, m3);
      }
    } else {
      const qp = obb.P((u0 + u1) * 0.5, (v0 + v1) * 0.5);
      const Q = [qp[0], yEave + rise, qp[1]];
      this.triUp(A, B, Q, rR, rG, rB, m0, m1, m2, m3);
      this.triUp(B, C, Q, rR, rG, rB, m0, m1, m2, m3);
      this.triUp(C, D, Q, rR, rG, rB, m0, m1, m2, m3);
      this.triUp(D, A, Q, rR, rG, rB, m0, m1, m2, m3);
    }
  }
  addPolygonHipRoof(ring, yEave, rise, minSpan, rR, rG, rB, m1, m2, m3, ov = 0) {
    /* Exact-footprint pitched roof for L/U/T/irregular buildings: preserves eaves overhang without bloating into a fat OBB! */
    const m0 = SKY_PITCH;
    const len = ring ? ring.length : 0;
    if (len < 3) return;
    let outR = ring;
    if (ov > 0.08 && len <= 12) {
      const expR = safeInset(ring, -Math.min(ov, 0.72));
      if (expR && expR.length === len) outR = expR;
    }
    const targetIns = Math.min(minSpan * 0.34, Math.max(0.9, rise * 1.25));
    let inR = null;
    for (const frac of [1.0, 0.70, 0.46]) {
      const dTry = Math.max(0.65, targetIns * frac);
      const cand = safeInset(outR, dTry);
      if (cand && cand.length === len) { inR = cand; break; }
    }
    if (!inR) {
      this.addFlatCap([outR], yEave + rise * 0.25, rR, rG, rB, m0, m1, m2, m3);
      return;
    }
    if (this._cnt + len * 6 > this._cap) this._grow(this._cnt + len * 6);
    const yTop = yEave + rise;
    for (let k = 0; k < len; k++) {
      const k2 = (k + 1) % len;
      const a = [outR[k][0], yEave, outR[k][1]];
      const b = [outR[k2][0], yEave, outR[k2][1]];
      const ib = [inR[k2][0], yTop, inR[k2][1]];
      const ia = [inR[k][0], yTop, inR[k][1]];
      this.triUp(a, b, ib, rR, rG, rB, m0, m1, m2, m3);
      this.triUp(a, ib, ia, rR, rG, rB, m0, m1, m2, m3);
    }
    this.addFlatCap([inR], yTop, rR, rG, rB, m0, m1, m2, m3);
  }
  build() {
    const n = this._cnt;
    if (!n) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(n === this._cap ? this.p : this.p.slice(0, n * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(n === this._cap ? this.n : this.n.slice(0, n * 3), 3, true));
    g.setAttribute('aSkyHex', new THREE.BufferAttribute(n === this._cap ? this.c : this.c.slice(0, n * 3), 3, true));
    g.setAttribute('aSkyMeta', new THREE.BufferAttribute(n === this._cap ? this.m : this.m.slice(0, n * 4), 4, true));
    g.setAttribute('aSkySeed', new THREE.BufferAttribute(n === this._cap ? this.s : this.s.slice(0, n), 1));
    g.setAttribute('aSkySty', new THREE.BufferAttribute(n === this._cap ? this.y : this.y.slice(0, n), 1));
    // Features arrive in FT order. Keep runs, not a second per-vertex builder buffer.
    const runs = this.owners;
    const ids = runs[runs.length - 1] <= 65535 ? new Uint16Array(n) : new Float32Array(n);
    for (let i = 0; i < runs.length; i += 2) ids.fill(runs[i + 1], runs[i], runs[i + 2] ?? n);
    g.setAttribute('aDamageId', new THREE.BufferAttribute(ids, 1));
    this.owners = null;
    this.p = this.n = this.c = this.m = this.s = this.y = null;
    this._cap = 0;
    g.computeBoundingSphere();
    return g;
  }
}


export function createOverviewSkylineMaterial({ patch, rep }) {
  const skyMatRaw = new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0.06 });
  // Opt out of generic _uniArch/_isPlainLMK triplanar noise & far-roughness clamp (preserves crisp macro glass Fresnel + cuts fragment ALU!)
  skyMatRaw.userData.hasArchPBR = true;
  return patch(skyMatRaw, 'bldLod2', sh => {
    sh.vertexShader = rep(sh.vertexShader, '#include <common>', `#include <common>
      attribute vec4 aSkyMeta; attribute vec3 aSkyHex; attribute float aSkySeed; attribute float aSkySty;
      varying vec4 vSkyMeta;
      varying vec3 vSkyWN;
      flat varying vec2 vSkyId; flat varying float vSkyPacked;`);
    sh.vertexShader = rep(sh.vertexShader, '#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      vSkyMeta = aSkyMeta;
      vSkyId = vec2(aSkySeed, aSkySty * 0.001);
      /* Same R*65536+G*256+B packing as the near shell's aMeta.z; -1 = no OSM colour. */
      vSkyPacked = mod(floor(aSkyMeta.x * 255.0 + 0.5), 2.0) > 0.5 ? dot(floor(aSkyHex * 255.0 + 0.5), vec3(65536.0, 256.0, 1.0)) : -1.0;
      vec3 _skN0 = mat3(modelMatrix) * objectNormal;
      vSkyWN = dot(_skN0, _skN0) > 1e-8 ? normalize(_skN0) : vec3(0.0, 1.0, 0.0);`);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <common>', `#include <common>
      varying vec4 vSkyMeta;
      varying vec3 vSkyWN;
      flat varying vec2 vSkyId; flat varying float vSkyPacked;`);
    sh.fragmentShader = sh.fragmentShader.replace(/void\s+main\s*\(\s*\)\s*\{/, m => BLD_ALBEDO_GLSL + '\n' + m);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <color_fragment>', `#include <color_fragment>
      float _m0 = floor(vSkyMeta.x * 255.0 + 0.5);
      float _surf = mod(floor(_m0 / 2.0), 4.0);
      float _sty = floor(_m0 / 8.0);
      float _flH = 2.2 + vSkyMeta.y * 3.4;
      float _sd  = vSkyMeta.z;
      float _ext = vSkyMeta.w;
      float _winM = 0.0;
      float _glassK = 0.0;
      float _zincR = 0.0, _pbrR = 0.5, _mRough = -1.0, _mMetal = 0.0;
      float _hC = abs(vSkyWN.x) > abs(vSkyWN.z) ? vWPos.z : vWPos.x;
      float _fy = vWPos.y / _flH;
      float _fwY = max(fwidth(_fy), 1e-4);
      float _bayW = _sty > 1.5 && _sty < 2.5 ? 2.4 : (_sty > 2.5 && _sty < 4.5 ? 3.4 : 2.8);
      float _fx = _hC / _bayW;
      float _fwX = max(fwidth(_fx), 1e-4);
      float _fwR = max(max(fwidth(vWPos.x), fwidth(vWPos.z)), 1e-4);
      /* Canonical albedo: the near shell's own functions on the near shell's identity. */
      vec4 _bWin;
      diffuseColor.rgb = bldWallBase(vec4(vSkyId.x, vSkyId.y, _surf, _ext * 255.0), vSkyPacked, vWPos, _bWin);
      if (_surf > 0.5) {
        float _bumpH = 0.0, _pbrAO = 1.0;
        bldRoofSurf(vSkyId.x, vSkyId.y, _surf, _bWin.w, vSkyId.y > 3.5 && vSkyId.y < 4.5, vWPos, _fwR,
          1.0 - smoothstep(0.030, 0.100, _fwR), 1.0 - smoothstep(0.045, 0.140, _fwR), 1.0 - smoothstep(0.22, 0.65, _fwR),
          smoothstep(1.8, 7.5, uZoom), diffuseColor.rgb, _bumpH, _pbrAO, _pbrR, _zincR);
      } else {
        /* Walls at the near shell's far limit (building-mat.js): its window grid averages to bWin.y * bWin.z
           inside the window band, the typology layer and curtain-wall tint apply unchanged, then the same
           panel AO, spandrel/pilaster and height gradient. The far grammar below only adds floor rhythm
           around that mean, so the swap keeps the facade's reflectance. */
        float _seed = vSkyId.x, _H = _ext * 255.0, _y = vWPos.y;
        bool _ruko = vSkyId.y > 6.5, _marble = vSkyId.y > 3.5 && vSkyId.y < 4.5;
        float _glass = _bWin.w;
        float _fwU = max(max(_fwR, fwidth(_y)), 1e-4);
        float _lowB = step(_H, 8.0);
        float _lobbyH = _H > 28.0 ? 5.6 : 4.6;
        bool _store = (_H > 18.0 && _y < _lobbyH && _y > 0.0) || (_ruko && _y < 3.4 && _y > 0.0);
        float _bBot = _H > 9.0 ? (_H > 18.0 ? _lobbyH : 3.0) : mix(1.0, 0.65, _lowB);
        float _bTop = _H - mix(0.9, 0.35, _lowB);
        float _fwYm = max(fwidth(_y), 1e-4);
        float _inBand = _store ? 1.0 : smoothstep(_bBot - _fwYm, _bBot + _fwYm, _y) * (1.0 - smoothstep(_bTop - _fwYm, _bTop + _fwYm, _y));
        float _wMean = _bWin.y > 0.0 ? (_store ? 0.88 * 0.76 : _bWin.y * _bWin.z) * _inBand : 0.0;
        float _rib = bldBoxPulse(_fy, _bWin.z > 0.0 ? _bWin.z : 0.52, _fwY);
        float _ribDev = (_bWin.z > 0.0 ? (_rib - _bWin.z) : (_rib - 0.52));
        _winM = clamp(_wMean + _bWin.y * _ribDev * _inBand * (1.0 - smoothstep(0.18, 0.44, _fwY)), 0.0, 1.0);
        vec3 _bc = diffuseColor.rgb;
        float _bumpW = 0.0;
        vec2 _fwUvS = vec2(max(fwidth(_hC), 1e-4), _fwYm);
        vec3 _nW = normalize(vSkyWN);
        vec3 _tW = normalize(vec3(-_nW.z, 0.0, _nW.x) + vec3(1e-6, 0.0, 0.0));
        if (!_marble && _bWin.y > 0.0 && !_store) {
          bldMacroBands(_H, _y, _hC, _flH, _fwUvS, smoothstep(0.11, 0.30, _fwX), smoothstep(0.11, 0.30, _fwY), _inBand, _bc);
          bldMacroArtic(_seed, _H, 0.0, _y, _hC, _flH, _fwUvS, _nW, _tW, _bc, _winM);
        }
        if (!_marble && _glass < 0.5) bldWallTypology(_seed, vSkyId.y, _H, 0.0, vec2(_hC, _y), _fwU, _ruko, _bc, _winM, _bumpW, _mRough, _mMetal);
        if (!_marble) {
          vec4 _wp1 = texture2D(uWallPBR, vec2(_hC, _y) * 0.16 + vec2(_seed * 0.11, 0.0));
          _bc *= mix(1.0, _wp1.b, (1.0 - _winM) * 0.85);
          float _tsHS = mix(1.25, 0.65, uCel);
          float _tsAAS = smoothstep(1.4, 3.2, _tsHS / _fwYm);
          float _topShS = 1.0 - mix(0.28, 0.34, uCel) * (1.0 - smoothstep(0.0, _tsHS + _fwYm * 1.8, _H - _y)) * _tsAAS;
          _bc *= mix(1.0, _topShS, 1.0 - _winM);
          if (_bWin.y > 0.0) _bc *= (1.0 - 0.20 * 0.22 * _inBand) * (1.0 - 0.12 * 0.16 * _inBand) * mix(0.88, 1.03, clamp(_y / max(_H, 4.0), 0.0, 1.0));
        }
        float _gAo = mix(0.78, 1.0, 1.0 - exp(-max(_y, 0.0) / 4.2)); /* building-mat.js aoW */
        _glassK = _glass > 0.5 ? 1.0 : 0.45;
        diffuseColor.rgb = mix(_bc, bldGlassTint(_seed, _glass), _winM) * _gAo;
      }
      /* building-mat.js wetness: the same LUT and the same darkening, so a shower does not pop at the swap. */
      vec4 _wLutL2 = (uRainOn >= 0.005 || uWet >= 0.005 || uOvercast >= 0.02) ? sampleWeatherLUT(vWPos.xz) : vec4(0.0);
      float _wL2 = (uRainOn < 0.005 && uWet < 0.005 && uOvercast < 0.50) ? 0.0 : (uWeatherLUTOn > 0.5 ? _wLutL2.g : wetAt(vWPos.xz));
      diffuseColor.rgb *= (1.0 - mix(0.22, 0.28, step(0.5, _surf)) * _wL2 * (1.0 - _winM)) * (1.0 - 0.08 * _wL2 * _winM);`);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      /* Exact 1:1 PBR roughness & dielectric glass match with building-mat.js (zero dark/bright swap jump at zoom 0.60!) */
      float _tokRL2 = (1.0 - smoothstep(0.32, 1.25, uPpm)) * 0.14;
      float _farBL2 = 1.0 - smoothstep(0.35, 1.15, uZoom);
      if (_surf > 0.5) {
        /* building-mat.js roof roughness from the shared surface's pbrR */
        float _baseR = _surf > 1.5 ? mix(0.36, 0.60, _pbrR) : mix(0.72, 0.92, _pbrR);
        if (_zincR > 0.5) _baseR = mix(0.28, 0.60, _pbrR);
        roughnessFactor = mix(_baseR, max(_baseR, _zincR > 0.5 ? 0.38 : 0.56), _farBL2 * 0.55);
      } else {
        float _wallBaseR = mix(0.72, 0.92, _pbrR);
        roughnessFactor = mix(_wallBaseR, mix(0.08, 0.04, _bWin.w) + _tokRL2, _winM);
        roughnessFactor = mix(roughnessFactor, max(roughnessFactor, mix(0.16, 0.30, 1.0 - _bWin.w)), _farBL2 * _winM * 0.55);
        if (vSkyId.y > 3.5 && vSkyId.y < 4.5) roughnessFactor = mix(0.20 + 0.16 * _pbrR, 0.36, _farBL2 * 0.50);
        if (_mRough >= 0.0) roughnessFactor = mix(roughnessFactor, _mRough, 1.0 - _winM);
        roughnessFactor = mix(roughnessFactor, max(roughnessFactor, mix(0.36, 0.74, 1.0 - _mMetal)), _farBL2 * (1.0 - _winM) * 0.48);
      }
      roughnessFactor = mix(roughnessFactor, min(roughnessFactor, _surf > 0.5 ? (_zincR > 0.5 ? 0.25 : 0.31) : 0.38), _wL2 * (1.0 - _winM) * (_surf > 0.5 ? 0.78 : 0.58));`);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      /* Exact dielectric glass F0 match with building-mat.js (<0.25 keeps renderer.js maquette calibration aligned across swap!) */
      metalnessFactor = _surf > 0.5 ? _zincR * 0.54 : max(_winM * (0.04 + _bWin.w * 0.06), _mMetal * (1.0 - _winM));`);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      #if defined( RE_IndirectSpecular )
      {
        /* building-mat.js sky specular for glass, tile/zinc roofs, marble/ACP and wet sheen — exact parity across swap! */
        float _bOvL2 = (uRainOn < 0.005 && uWet < 0.005 && uOvercast < 0.02) ? 0.0 : (uWeatherLUTOn > 0.5 ? max(uOvercast * 0.90, _wLutL2.a) : overcastAt(vWPos.xz));
        float _skyOccL2 = mix(1.0, 0.44, clamp(_bOvL2, 0.0, 1.0));
        if (_winM > 0.005 || _surf > 1.5 || _zincR > 0.5 || (vSkyId.y > 3.5 && vSkyId.y < 4.5) || _mMetal > 0.25) {
          float _fresL2 = 0.10 + 0.90 * pow(1.0 - clamp(dot(geometryNormal, geometryViewDir), 0.0, 1.0), 3.2);
          float _szL2 = (1.0 - smoothstep(0.10, 0.32, _fwR * 0.42)) * smoothstep(0.32, 1.05, uZoom);
          float _roofSpL2 = bldRoofSkySpec(_surf, _zincR) * 1.45 * _fresL2 * (0.45 + 0.55 * _szL2) * (1.0 - uCel * 0.75);
          float _matSpL2 = ((vSkyId.y > 3.5 && vSkyId.y < 4.5) ? 0.36 : _mMetal * 0.52) * (1.0 - _winM) * _fresL2 * (0.50 + 0.50 * _szL2) * (1.0 - uCel * 0.75);
          float _winSpL2 = 0.0;
          if (_winM > 0.005) {
            float _aoRefL2 = mix(0.54 + 0.46 * textureLod(uHeightTex, mapUV(vWPos), 0.0).b, 1.0, smoothstep(14.0, 58.0, vWPos.y));
            _winSpL2 = _winM * (0.42 + 0.68 * _bWin.w) * (0.46 + 0.72 * _fresL2) * (0.64 + 0.36 * _szL2) * _aoRefL2;
          }
          radiance *= clamp(1.0 + (_winSpL2 + _roofSpL2 + _matSpL2) * _skyOccL2, 1.0, 2.05);
        }
        if (_wL2 > 0.005) radiance *= mix(1.0, 1.24, _wL2 * (1.0 - _winM) * _skyOccL2);
      }
      #endif`);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <aomap_fragment>', `#include <aomap_fragment>
      if (uCel < 0.99) {
        /* building-mat.js opaque sun response (roof glint, rim, wall sheen, raking light), shadow-gated the same way */
        vec3 _Vr = normalize(vViewPosition), _Nr = normalize(normal), _Lr = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
        float _ndHr = max(dot(_Nr, normalize(_Vr + _Lr)), 0.0);
        float _albR = max(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)), 0.04);
        float _litR = smoothstep(0.02, 0.22, dot(reflectedLight.directDiffuse, vec3(0.2126, 0.7152, 0.0722)) / _albR) * _stylSh * _sunTrans;
        float _lowR = (1.0 - smoothstep(0.18, 0.60, uSunDir.y)) * smoothstep(0.01, 0.08, uSunDir.y) * (1.0 - uMoonK) * (1.0 - uOvercast * 0.72) * _sunTrans;
        vec3 _dNxR = dFdx(_Nr), _dNyR = dFdy(_Nr);
        float _svR = clamp(dot(_dNxR, _dNxR) + dot(_dNyR, _dNyR), 0.0, 0.5);
        float _spZR = smoothstep(0.35, 1.15, uZoom);
        float _ssR = smoothstep(0.04, 0.50, dot(_Nr, _Lr));
        float _spRR = bldRoofGlint(_surf, _zincR, _ndHr, _svR, 1.0 - smoothstep(0.030, 0.100, _fwR), _spZR);
        float _opR = bldOpaqueSpec(_surf, vSkyId.y > 3.5 && vSkyId.y < 4.5, _mMetal, _winM, _spRR, pow(1.0 - clamp(dot(_Nr, _Vr), 0.0, 1.0), 2.4),
          smoothstep(0.28, 1.0, clamp(vWPos.y / max(_ext * 255.0, 3.0), 0.0, 1.0)), _ndHr, _ssR, clamp(1.0 - roughnessFactor, 0.05, 0.95), _lowR, _spZR, 1.0 / (1.0 + _svR * 6.0));
        vec3 _glR = mix(uSunCol * (1.42 + _lowR * 0.44), uSunCol * 1.24 + uSkyHorCol * 0.16, uMoonK);
        vec3 _addR = _glR * _opR * _litR * (1.0 - uCel * 0.65);
        reflectedLight.directSpecular += _addR / (vec3(1.0) + _addR * 0.16);
        reflectedLight.directDiffuse += diffuseColor.rgb * uSunCol * _litR * bldRakingK(_surf, _winM, _ssR, _lowR);
      }
      reflectedLight.directSpecular *= mix(1.0, 1.24, _wL2 * (1.0 - _winM) * _sunTrans) * mix(1.0, 0.78, uNight * (1.0 - _winM));
      if (_winM > 0.05 && uCel < 0.99) {
        vec3 _vL2 = normalize(vViewPosition);
        vec3 _nL2 = normalize(normal);
        float _1vL2 = 1.0 - clamp(dot(_nL2, _vL2), 0.0, 1.0);
        float _frL2 = 0.14 + 0.86 * (_1vL2 * _1vL2 * _1vL2);
        /* Ortho-accurate Sky-Ramp Glass + overcast & zoom-out specular AA damping */
        vec3 _nW2 = normalize((vec4(_nL2, 0.0) * viewMatrix).xyz);
        vec3 _vW2 = isOrthographic ? uCamBack : normalize(cameraPosition - vWPos);
        float _skyRampL2 = clamp(reflect(-_vW2, _nW2).y * 0.5 + 0.35, 0.0, 1.0);
        float _ovL2 = (uRainOn < 0.005 && uOvercast < 0.02) ? 0.0 : max(sampleWeatherLUT(vWPos.xz).a, uOvercast * 0.90);
        float _zSpecL2 = smoothstep(0.28, 0.72, uZoom);
        vec3 _skyR = mix(uSkyHorCol, uSkyZenCol, _skyRampL2) * (1.0 - _ovL2 * 0.65) * _frL2 * _winM * (0.16 + 0.22 * _glassK) * (0.55 + 0.45 * _zSpecL2) * (1.0 - uNight * 0.82);
        reflectedLight.indirectSpecular += _skyR;
        if (uNight < 0.85 && _ovL2 < 0.85 && _zSpecL2 > 0.02) {
          vec3 _dNL2x = dFdx(_nL2), _dNL2y = dFdy(_nL2);
          float _svL2 = clamp(dot(_dNL2x, _dNL2x) + dot(_dNL2y, _dNL2y), 0.0, 0.5);
          float _vdL2 = 1.0 / (1.0 + _svL2 * 24.0);
          float _albL2 = max(dot(max(diffuseColor.rgb, vec3(0.03)), vec3(0.2126, 0.7152, 0.0722)), 0.03);
          float _litL2 = smoothstep(0.03, 0.22, dot(reflectedLight.directDiffuse, vec3(0.2126, 0.7152, 0.0722)) / _albL2) * _stylSh * _sunTrans;
          vec3 _lL2 = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
          float _sfL2 = smoothstep(0.05, 0.50, dot(_nL2, _lL2)) * _litL2;
          float _ndH2 = max(dot(_nL2, normalize(_vL2 + _lL2)), 0.0);
          float _n2 = _ndH2 * _ndH2, _n4 = _n2 * _n2, _n8 = _n4 * _n4;
          float _glint = _n8 * _n8 * _n4 * _sfL2 * _winM * _glassK * 0.26 * _vdL2 * _zSpecL2 * (1.0 - uNight);
          reflectedLight.directSpecular += uSunCol * _glint;
        }
      }`);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if (_surf < 0.5) {
        /* Window light and architectural night lights from building-mat.js's own functions at its far limit
           (lod 1): daytime interior, staged dusk/storm macro windows, crown/rib/lobby/uplight, flood wash. */
        float _Hn = _ext * 255.0, _yn = vWPos.y, _sdN = vSkyId.x, _gN = _bWin.w;
        bool _rukoN = vSkyId.y > 6.5;
        bool _storeN = (_Hn > 18.0 && _yn < (_Hn > 28.0 ? 5.6 : 4.6) && _yn > 0.0) || (_rukoN && _yn < 3.4 && _yn > 0.0);
        float _bKindN = _storeN ? 2.0 : ((_gN > 0.5 || (_Hn > 32.0 && vSkyId.y < 5.5)) ? 0.0 : ((vSkyId.y > 5.5 && vSkyId.y < 6.5 && _Hn < 12.0) ? 3.0 : 1.0));
        float _hhN = uHour < 12.0 ? uHour + 24.0 : uHour;
        float _stN = smoothstep(0.10 + hash11(_sdN * 4.41) * 0.38, 0.34 + hash11(_sdN * 4.41) * 0.38, uStormDark);
        float _duskN = max(max(uNight, _stN * 0.92), smoothstep(17.10, 17.90, _hhN) * (1.0 - smoothstep(29.70, 30.15, _hhN)));
        float _cdN = max(uNight, uStormDark * 0.90);
        float _trN = mix((0.45 + 0.55 * clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0)) * mix(0.42, 1.0, clamp(_stylSh * _sunTrans, 0.0, 1.0)), 1.0, _cdN);
        vec2 _uvN = vec2(_hC, _yn);
        vec2 _fwN = max(abs(dFdx(_uvN)) + abs(dFdy(_uvN)), vec2(1e-4));
        if (_winM > 0.0) {
          vec3 _mNightN = _duskN > 0.005 ? bldMacroNight(_sdN, _bKindN, _hhN, _stN, _uvN, _fwN, _storeN ? (_Hn > 28.0 ? 5.0 : 4.4) : _bWin.x, _flH) : vec3(0.0);
          totalEmissiveRadiance += mix(bldWindowDayAmb(_gN, _Hn, 1.0) * 0.36, _mNightN, _duskN) * _winM * (1.0 - 0.18 * _gN * (1.0 - _cdN)) * _trN;
        }
        if (_cdN > 0.005 || uHour > 17.0 || uHour < 6.2) totalEmissiveRadiance += bldDecorNight(_sdN, _Hn, _yn, _uvN, _fwN, _fwN.y, _rukoN, _winM, diffuseColor.rgb);
      }
      if (max(uNight, uStormDark * 0.90) > 0.005 && ((vSkyId.y > 3.5 && vSkyId.y < 4.5) || (vSkyId.y > 3.15 && vSkyId.y < 3.35 && _surf < 0.5)))
        totalEmissiveRadiance += max(uNight, uStormDark * 0.90) * (1.0 - _winM) * floodLight(normalize((vec4(normal, 0.0) * viewMatrix).xyz), vWPos, diffuseColor.rgb);
      totalEmissiveRadiance = min(totalEmissiveRadiance, vec3(1.18));`);
  }, { noRk: true });
}
