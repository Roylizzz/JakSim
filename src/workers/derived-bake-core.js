/**
 * Shared deterministic procedural raster & wind-PDE bake kernels.
 * Executed identically in Web Workers (`derived-bake.worker.js`) for 0-byte network delivery
 * (persisted in L4 OPFS/IDB keyed by content/algorithm version) and in offline compiler/tests
 * for bit-exact equivalence verification.
 *
 * ZERO `Math.random()` calls, ZERO DOM dependencies.
 */

export const PBR_ALGO_VER = 'pbr-v1';
export const SITE_TRIM_ALGO_VER = 'trim-v1';
export const WIND_ALGO_VER = 'wind-v1';

function ph(ix, iy, p) {
  const x = ((ix % p) + p) % p;
  const y = ((iy % p) + p) % p;
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function pvn(u, v, p) {
  const fx = u * p, fy = v * p;
  const ix = Math.floor(fx), iy = Math.floor(fy);
  const tx = fx - ix, ty = fy - iy;
  const ux = tx * tx * (3 - 2 * tx), uy = ty * ty * (3 - 2 * ty);
  const a = ph(ix, iy, p), b = ph(ix + 1, iy, p);
  const c = ph(ix, iy + 1, p), d = ph(ix + 1, iy + 1, p);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function pfbm(u, v, p0) {
  return pvn(u, v, p0) * 0.5 + pvn(u, v, p0 * 2) * 0.28 + pvn(u, v, p0 * 4) * 0.14 + pvn(u, v, p0 * 8) * 0.08;
}

function trimFbm(u, v, p0) {
  return pvn(u, v, p0) * 0.52 + pvn(u, v, p0 * 2) * 0.28 + pvn(u, v, p0 * 4) * 0.13 + pvn(u, v, p0 * 8) * 0.07;
}

/**
 * Bake Wall (512x512) + Tile (256x256) + Water (256x256) RGBA8 procedural PBR buffers.
 * Exact bit-for-bit match to `scripts/compile-world.mjs` `bakePbrTextures()`.
 */
export function bakePbrTexturesBytes() {
  const mkBuf = (N, fn) => {
    const d = new Uint8Array(N * N * 4);
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const [r, g, b, a] = fn(x / N, y / N, x, y, N);
        const o = (y * N + x) * 4;
        d[o] = Math.max(0, Math.min(255, Math.round(r * 255)));
        d[o + 1] = Math.max(0, Math.min(255, Math.round(g * 255)));
        d[o + 2] = Math.max(0, Math.min(255, Math.round(b * 255)));
        d[o + 3] = Math.max(0, Math.min(255, Math.round(a * 255)));
      }
    }
    return d;
  };

  const wall = mkBuf(512, (u, v) => {
    const macro = pfbm(u, v, 6);
    const trowel = pfbm(u * 2 + 0.3, v * 2 + 0.7, 14);
    const grit = pvn(u, v, 56) * 0.62 + pvn(u, v, 112) * 0.38;
    const hJoint = Math.min(Math.abs(((v * 4) % 1) - 0.5), 0.5);
    const vJoint = Math.min(Math.abs(((u * 2 + Math.floor(v * 4) * 0.5) % 1) - 0.5), 0.5);
    const seam = (hJoint > 0.486 || vJoint > 0.492) ? 1 : 0;
    const tu = ((u * 4) % 1) - 0.5, tv = ((v * 4) % 1) - 0.5;
    const tieHole = Math.hypot(tu, tv) < 0.048 ? 1 : 0;
    const streak = pvn(u, v * 0.25, 24);
    const meso = Math.max(0, macro * 0.52 + trowel * 0.48 - seam * 0.28 - tieHole * 0.34);
    const micro = grit * 0.74 + trowel * 0.26;
    const ao = Math.max(0.45, 0.84 + 0.16 * macro - seam * 0.20 - tieHole * 0.26 - Math.max(0, 0.38 - grit) * 0.18 - (1 - streak) * 0.06);
    const rough = Math.min(0.98, 0.56 + 0.34 * (1 - macro) + 0.22 * (grit - 0.5) + seam * 0.14 + (1 - streak) * 0.08);
    return [meso, micro, ao, rough];
  });

  const tile = mkBuf(256, (u, v) => {
    const col = Math.floor(u * 10), row = Math.floor(v * 8);
    const fu = (u * 10) % 1, fv = (v * 8) % 1;
    const wave = 0.5 + 0.5 * Math.sin((fu - 0.15) * Math.PI * 2);
    const lip = Math.pow(fv, 0.65);
    const gapV = fv < 0.09 ? 1 - fv / 0.09 : 0;
    const gapU = (fu < 0.07 || fu > 0.93) ? 1 : 0;
    const n = pvn(u, v, 32), jitter = ph(col, row, 10) * 0.16;
    const meso = Math.max(0, (wave * 0.48 + lip * 0.52) * (1 - gapV * 0.55) * (1 - gapU * 0.25));
    const micro = pvn(u, v, 64) * 0.6 + n * 0.4;
    const ao = (0.72 + 0.28 * lip) * (1 - gapV * 0.38) * (0.88 + 0.12 * wave) * (0.9 + jitter);
    const rough = 0.52 + 0.34 * (1 - wave * 0.5) + (n - 0.5) * 0.2 + gapV * 0.2;
    return [meso, micro, ao, rough];
  });

  const WAVES = [
    [2, 1, 0.24, 0.3], [-1, 3, 0.20, 1.7], [3, -2, 0.16, 2.9], [4, 3, 0.13, 0.8],
    [-4, 2, 0.11, 4.1], [5, -4, 0.09, 2.2], [-6, -3, 0.08, 5.4], [7, 5, 0.07, 1.1],
    [-8, 6, 0.055, 3.6], [11, -7, 0.042, 0.5], [-13, -9, 0.035, 2.7], [17, 11, 0.026, 4.8],
  ];
  const water = mkBuf(256, (u, v) => {
    const TAU = Math.PI * 2;
    let h = 0, dhdu = 0, dhdv = 0, curv = 0;
    for (let i = 0; i < WAVES.length; i++) {
      const [kx, ky, amp, ph0] = WAVES[i];
      const th = TAU * (kx * u + ky * v) + ph0;
      const s = Math.sin(th), cs = Math.cos(th);
      h += amp * s + 0.18 * amp * Math.sin(2 * th);
      const dScale = amp * (cs + 0.36 * Math.cos(2 * th));
      dhdu += dScale * kx * 0.32;
      dhdv += dScale * ky * 0.32;
      curv += amp * Math.max(0, s);
    }
    const nx = Math.max(-1, Math.min(1, -dhdu * 0.42)) * 0.5 + 0.5;
    const ny = Math.max(-1, Math.min(1, -dhdv * 0.42)) * 0.5 + 0.5;
    const hn = Math.max(0, Math.min(1, h * 0.45 + 0.5));
    const fn = Math.max(0, Math.min(1, curv * 0.85));
    return [nx, ny, hn, fn];
  });

  const combined = new Uint8Array(wall.length + tile.length + water.length);
  combined.set(wall, 0);
  combined.set(tile, wall.length);
  combined.set(water, wall.length + tile.length);
  return combined;
}

/**
 * Bake 1024x512 4x2 Tileable Jakarta Site Surface Trim Sheet (Albedo RGBA8 + PBR RGBA8).
 * Exact bit-for-bit match to `scripts/compile-parcels.mjs` `compileSiteTrimSheet()`.
 */
export function bakeSiteTrimBytes() {
  const W = 1024;
  const H = 512;
  const T = 256;
  const planeLen = W * H * 4;
  const combined = new Uint8Array(planeLen * 2);
  const alb = combined.subarray(0, planeLen);
  const pbr = combined.subarray(planeLen, planeLen * 2);

  const setPx = (x, y, r, g, b, a, bump, rough, metal, ao) => {
    const o = (y * W + x) * 4;
    alb[o] = Math.max(0, Math.min(255, Math.round(r * 255)));
    alb[o + 1] = Math.max(0, Math.min(255, Math.round(g * 255)));
    alb[o + 2] = Math.max(0, Math.min(255, Math.round(b * 255)));
    alb[o + 3] = Math.max(0, Math.min(255, Math.round(a * 255)));
    pbr[o] = Math.max(0, Math.min(255, Math.round(bump * 255)));
    pbr[o + 1] = Math.max(0, Math.min(255, Math.round(rough * 255)));
    pbr[o + 2] = Math.max(0, Math.min(255, Math.round(metal * 255)));
    pbr[o + 3] = Math.max(0, Math.min(255, Math.round(ao * 255)));
  };

  for (let ty = 0; ty < T; ty++) {
    const v = ty / T;
    for (let tx = 0; tx < T; tx++) {
      const u = tx / T;
      const grit = pvn(u, v, 64) * 0.6 + pvn(u, v, 128) * 0.4;
      const macro = trimFbm(u, v, 4);

      {
        const rows = 32, cols = 16;
        const ry = Math.floor(v * rows);
        const shift = (ry & 1) * 0.5;
        const fu = (u * cols + shift) % 1;
        const fv = (v * rows) % 1;
        const cx = Math.floor(u * cols + shift) % cols;
        const edgeU = Math.min(fu, 1 - fu) * (1 / cols) * 4.0;
        const edgeV = Math.min(fv, 1 - fv) * (1 / rows) * 4.0;
        const joint = Math.min(edgeU, edgeV);
        const isJoint = joint < 0.011 ? 1 - joint / 0.011 : 0;
        const bevel = Math.min(1, joint / 0.022);
        const bVar = ph(cx, ry, 32);
        const warm = bVar < 0.06 ? 1 : 0;
        const dirt = Math.max(0, (macro - 0.45) * 1.4);
        const moss = Math.max(0, (trimFbm(u + 0.3, v + 0.7, 6) - 0.62) * 2.2) * isJoint;
        let r = (warm ? 0.54 : 0.51) + (bVar - 0.5) * 0.08 + (grit - 0.5) * 0.06 - dirt * 0.08;
        let g = (warm ? 0.51 : 0.52) + (bVar - 0.5) * 0.08 + (grit - 0.5) * 0.06 - dirt * 0.08;
        let b = (warm ? 0.49 : 0.54) + (bVar - 0.5) * 0.07 + (grit - 0.5) * 0.05 - dirt * 0.07;
        r = r * (1 - isJoint * 0.48) + 0.24 * isJoint * 0.48 - moss * 0.12;
        g = g * (1 - isJoint * 0.48) + 0.25 * isJoint * 0.48 + moss * 0.05;
        b = b * (1 - isJoint * 0.48) + 0.23 * isJoint * 0.48 - moss * 0.12;
        const bump = Math.max(0, (0.68 + 0.22 * bevel + (grit - 0.5) * 0.18) * (1 - isJoint * 0.78));
        const rough = Math.min(0.96, 0.78 + isJoint * 0.16 + (grit - 0.5) * 0.12);
        const ao = Math.max(0.45, (0.90 + 0.10 * bevel) * (1 - isJoint * 0.44));
        setPx(tx, ty, r, g, b, 1, bump, rough, 0.02, ao);
      }

      {
        const expU = Math.min(Math.abs(((u * 2) % 1) - 0.5), 0.5);
        const expV = Math.min(Math.abs(((v * 2) % 1) - 0.5), 0.5);
        const seam = (expU > 0.488 || expV > 0.488) ? 1 : 0;
        const crackN = Math.abs(trimFbm(u * 2.1 + 0.17, v * 2.1 + 0.41, 6) - 0.5);
        const crack = crackN < 0.011 ? (1 - crackN / 0.011) * Math.max(0, macro - 0.38) * 1.6 : 0;
        const brush = pvn(u, v * 8, 48) * 0.5 + grit * 0.5;
        const oil = Math.max(0, (trimFbm(u + 0.6, v + 0.2, 4) - 0.66) * 2.8);
        let r = 0.58 + (macro - 0.5) * 0.10 + (brush - 0.5) * 0.06;
        let g = 0.59 + (macro - 0.5) * 0.10 + (brush - 0.5) * 0.06;
        let b = 0.60 + (macro - 0.5) * 0.09 + (brush - 0.5) * 0.05;
        const darkM = Math.min(0.75, seam * 0.42 + crack * 0.38 + oil * 0.38);
        r *= 1 - darkM; g *= 1 - darkM * 1.02; b *= 1 - darkM * 1.04;
        const bump = Math.max(0, 0.62 + (brush - 0.5) * 0.20 - seam * 0.46 - crack * 0.35);
        const rough = Math.max(0.32, Math.min(0.95, 0.80 + (brush - 0.5) * 0.12 - oil * 0.32 + seam * 0.12));
        const ao = Math.max(0.45, 0.92 - seam * 0.36 - crack * 0.28 - oil * 0.12);
        setPx(T + tx, ty, r, g, b, 1, bump, rough, 0.02, ao);
      }

      {
        const patch = trimFbm(u + 0.25, v + 0.55, 3);
        const isPatch = patch > 0.63 ? Math.min(1, (patch - 0.63) * 8.0) : 0;
        const agg = pvn(u, v, 96) * 0.65 + pvn(u, v, 192) * 0.35;
        const wear = Math.exp(-Math.pow((u - 0.28) * 6, 2)) + Math.exp(-Math.pow((u - 0.72) * 6, 2));
        const base = 0.23 + (macro - 0.5) * 0.06 + (agg - 0.5) * 0.08 - isPatch * 0.06 - wear * 0.03;
        const r = base * 0.99, g = base * 1.01, b = base * 1.06;
        const bump = Math.max(0, 0.52 + (agg - 0.5) * 0.34 - isPatch * 0.08);
        const rough = Math.max(0.42, Math.min(0.94, 0.78 - isPatch * 0.12 - wear * 0.14 + (agg - 0.5) * 0.12));
        const ao = Math.max(0.55, 0.88 - (0.5 - agg) * 0.16);
        setPx(T * 2 + tx, ty, r, g, b, 1, bump, rough, 0.02, ao);
      }

      {
        if (v > 0.76) {
          const lv = (v - 0.76) / 0.24;
          const border = lv < 0.12 || lv > 0.88 ? 1 : 0;
          const slotU = (u * 24) % 1;
          const isBar = border || slotU < 0.36 || (lv > 0.44 && lv < 0.56);
          const rust = Math.max(0, (trimFbm(u, v, 10) - 0.52) * 1.8);
          const r = isBar ? (0.28 + rust * 0.18 + (grit - 0.5) * 0.05) : 0.05;
          const g = isBar ? (0.29 + rust * 0.07 + (grit - 0.5) * 0.05) : 0.05;
          const b = isBar ? (0.31 - rust * 0.04 + (grit - 0.5) * 0.05) : 0.06;
          setPx(T * 3 + tx, ty, r, g, b, 1, isBar ? 0.78 : 0.08, isBar ? 0.44 + rust * 0.28 : 0.92, isBar ? 0.62 - rust * 0.25 : 0.0, isBar ? 0.88 : 0.25);
        } else {
          const rows = 20, cols = 20;
          const ry = Math.floor((v / 0.76) * rows);
          const shift = (ry & 1) * 0.5;
          const fu = (u * cols + shift) % 1;
          const fv = ((v / 0.76) * rows) % 1;
          const cx = Math.floor(u * cols + shift) % cols;
          const j = Math.min(Math.min(fu, 1 - fu), Math.min(fv, 1 - fv));
          const isJ = j < 0.07 ? 1 - j / 0.07 : 0;
          const cv = ph(cx, ry, 24);
          let val = 0.36 + (cv - 0.5) * 0.10 + (grit - 0.5) * 0.05;
          val *= 1 - isJ * 0.46;
          const r = val * 0.97, g = val * 1.00, b = val * 1.04;
          const bump = Math.max(0, 0.72 * (1 - isJ * 0.70) + (grit - 0.5) * 0.14);
          const rough = Math.min(0.92, 0.58 + isJ * 0.28 + (grit - 0.5) * 0.10);
          const ao = Math.max(0.45, 0.92 - isJ * 0.42);
          setPx(T * 3 + tx, ty, r, g, b, 1, bump, rough, 0.04, ao);
        }
      }

      {
        const clump = trimFbm(u + 0.13, v + 0.41, 6);
        const blades = pvn(u, v, 72) * 0.55 + pvn(u * 1.7, v * 1.7, 128) * 0.45;
        const drySpot = Math.max(0, (macro - 0.72) * 1.6);
        const r = 0.20 + clump * 0.13 + (blades - 0.5) * 0.08 + drySpot * 0.10;
        const g = 0.40 + clump * 0.17 + (blades - 0.5) * 0.11 + drySpot * 0.03;
        const b = 0.16 + clump * 0.07 + (blades - 0.5) * 0.05;
        const bump = Math.max(0.15, Math.min(0.98, 0.45 + blades * 0.48));
        const rough = Math.max(0.84, Math.min(0.96, 0.88 + (1 - blades) * 0.06));
        const ao = Math.max(0.55, 0.76 + blades * 0.24);
        setPx(tx, T + ty, r, g, b, 1, bump, rough, 0.0, ao);
      }

      {
        const humus = trimFbm(u + 0.71, v + 0.19, 8);
        const chip = pvn(u * 2.2, v * 0.9, 44);
        const speck = pvn(u, v, 112);
        const dark = Math.max(0, 0.5 - humus) * 0.35;
        const r = 0.33 + (humus - 0.5) * 0.11 + (chip - 0.5) * 0.09 - dark * 0.12;
        const g = 0.27 + (humus - 0.5) * 0.09 + (chip - 0.5) * 0.07 - dark * 0.10;
        const b = 0.19 + (humus - 0.5) * 0.07 + (chip - 0.5) * 0.05 - dark * 0.08;
        const bump = Math.max(0.10, Math.min(0.96, 0.38 + chip * 0.42 + (speck - 0.5) * 0.24));
        const rough = Math.max(0.86, Math.min(0.97, 0.90 + (1 - speck) * 0.06));
        const ao = Math.max(0.45, 0.70 + humus * 0.28);
        setPx(T + tx, T + ty, r, g, b, 1, bump, rough, 0.0, ao);
      }

      {
        const gx = u * 24, gy = v * 24;
        const ix = Math.floor(gx), iy = Math.floor(gy);
        let dMin = 9, stoneH = 0.5;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const cx = ix + dx, cy = iy + dy;
            const jx = cx + 0.2 + 0.6 * ph(cx, cy, 24);
            const jy = cy + 0.2 + 0.6 * ph(cy + 7, cx + 13, 24);
            const d = Math.hypot(gx - jx, gy - jy);
            if (d < dMin) { dMin = d; stoneH = ph(cx + 3, cy + 19, 24); }
          }
        }
        const facet = Math.max(0, 1 - dMin * 1.35);
        const shade = 0.41 + (stoneH - 0.5) * 0.18 + (grit - 0.5) * 0.06;
        const r = shade * (0.96 + 0.04 * stoneH) * (0.72 + 0.28 * facet);
        const g = shade * 0.98 * (0.72 + 0.28 * facet);
        const b = shade * (1.01 - 0.02 * stoneH) * (0.72 + 0.28 * facet);
        const bump = Math.max(0.12, 0.22 + facet * 0.72);
        const rough = Math.max(0.80, Math.min(0.94, 0.84 + (1 - facet) * 0.08));
        const ao = Math.max(0.42, 0.58 + facet * 0.40);
        setPx(T * 2 + tx, T + ty, r, g, b, 1, bump, rough, 0.02, ao);
      }

      {
        const cells = 8;
        const fu = (u * cells) % 1, fv = (v * cells) % 1;
        const cx = Math.floor(u * cells), cy = Math.floor(v * cells);
        const holeU = Math.abs(fu - 0.5), holeV = Math.abs(fv - 0.5);
        const inGrass = holeU < 0.26 && holeV < 0.26;
        if (inGrass) {
          const blades = pvn(u, v, 84);
          const r = 0.25 + (blades - 0.5) * 0.09;
          const g = 0.45 + (blades - 0.5) * 0.12;
          const b = 0.18 + (blades - 0.5) * 0.05;
          setPx(T * 3 + tx, T + ty, r, g, b, 1, 0.35 + blades * 0.25, 0.90, 0.0, 0.72);
        } else {
          const seam = Math.min(Math.min(fu, 1 - fu), Math.min(fv, 1 - fv)) < 0.045 ? 1 : 0;
          const tone = 0.58 + (ph(cx, cy, 8) - 0.5) * 0.08 + (grit - 0.5) * 0.06;
          const cVal = tone * (1 - seam * 0.35);
          setPx(T * 3 + tx, T + ty, cVal * 1.01, cVal, cVal * 0.96, 1, seam ? 0.35 : 0.78, seam ? 0.92 : 0.80, 0.02, seam ? 0.55 : 0.92);
        }
      }
    }
  }

  return combined;
}

/**
 * Bake 8-sector 16m city wind PDE field from packed building rings & tree coordinates.
 * Exact bit-for-bit match to `scripts/compile-world.mjs` `bakeWind8Dir()`.
 */
export function bakeWind8DirBytes({ SX0, SZ0, SW, SD, bPts, bOff, bLen, bH, bCount, tXZ, tCount }) {
  const CS = 16, GW = Math.ceil(SW / CS), GH = Math.ceil(SD / CS), N = GW * GH;
  const H = new Float32Array(N), DR = new Float32Array(N), SOL = new Uint8Array(N);

  const inRingFlat = (x, z, pts, off, len) => {
    let ins = false;
    for (let i = 0, j = len - 1; i < len; j = i++) {
      const xi = pts[(off + i) * 2], zi = pts[(off + i) * 2 + 1];
      const xj = pts[(off + j) * 2], zj = pts[(off + j) * 2 + 1];
      if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi + 1e-12) + xi) ins = !ins;
    }
    return ins;
  };

  for (let bi = 0; bi < bCount; bi++) {
    const h = bH[bi];
    const len = bLen[bi];
    if (h < 7 || len < 3) continue;
    const off = bOff[bi];
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let k = 0; k < len; k++) {
      const px = bPts[(off + k) * 2], pz = bPts[(off + k) * 2 + 1];
      if (px < x0) x0 = px; if (px > x1) x1 = px;
      if (pz < z0) z0 = pz; if (pz > z1) z1 = pz;
    }
    const i0 = Math.floor((x0 - SX0) / CS), j0 = Math.floor((z0 - SZ0) / CS);
    const i1 = Math.floor((x1 - SX0) / CS), j1 = Math.floor((z1 - SZ0) / CS);
    let hit = 0;
    for (let j = Math.max(0, j0); j <= Math.min(GH - 1, j1); j++) {
      for (let i = Math.max(0, i0); i <= Math.min(GW - 1, i1); i++) {
        const cx = SX0 + (i + 0.5) * CS, cz = SZ0 + (j + 0.5) * CS;
        if (inRingFlat(cx, cz, bPts, off, len)) {
          const k = j * GW + i;
          SOL[k] = 1;
          if (h > H[k]) H[k] = h;
          hit = 1;
        }
      }
    }
    if (!hit) {
      const i = Math.floor(((x0 + x1) * 0.5 - SX0) / CS);
      const j = Math.floor(((z0 + z1) * 0.5 - SZ0) / CS);
      if (i >= 0 && j >= 0 && i < GW && j < GH) {
        const k = j * GW + i;
        if (h * 0.6 > H[k]) H[k] = h * 0.6;
      }
    }
  }

  for (let ti = 0; ti < tCount; ti++) {
    const i = Math.floor((tXZ[ti * 2] - SX0) / CS);
    const j = Math.floor((tXZ[ti * 2 + 1] - SZ0) / CS);
    if (i >= 0 && j >= 0 && i < GW && j < GH) DR[j * GW + i] += 0.09;
  }
  for (let k = 0; k < N; k++) DR[k] = Math.min(0.45, DR[k]);

  const ND = 8;
  const outAll = new Uint8Array(ND * N * 4);
  const u = new Float32Array(N), v = new Float32Array(N), p = new Float32Array(N), dv = new Float32Array(N);

  for (let di = 0; di < ND; di++) {
    const an = (di / ND) * Math.PI * 2, dx = Math.cos(an), dz = Math.sin(an);
    for (let k = 0; k < N; k++) { u[k] = SOL[k] ? 0 : dx; v[k] = SOL[k] ? 0 : dz; }
    for (let it = 0; it < 2; it++) {
      for (let k = 0; k < N; k++) {
        const f = 1 - DR[k] * 0.5;
        u[k] = u[k] * f + dx * (1 - f) * 0.15;
        v[k] = v[k] * f + dz * (1 - f) * 0.15;
      }
      for (let j = 1; j < GH - 1; j++) {
        for (let i = 1; i < GW - 1; i++) {
          const k = j * GW + i;
          dv[k] = SOL[k] ? 0 : 0.5 * (u[k + 1] - u[k - 1] + v[k + GW] - v[k - GW]);
        }
      }
      p.fill(0);
      for (let q = 0; q < 20; q++) {
        for (let j = 1; j < GH - 1; j++) {
          for (let i = 1; i < GW - 1; i++) {
            const k = j * GW + i;
            if (SOL[k]) continue;
            const c = p[k];
            p[k] = ((SOL[k - 1] ? c : p[k - 1]) + (SOL[k + 1] ? c : p[k + 1]) + (SOL[k - GW] ? c : p[k - GW]) + (SOL[k + GW] ? c : p[k + GW]) - dv[k]) * 0.25;
          }
        }
      }
      for (let j = 1; j < GH - 1; j++) {
        for (let i = 1; i < GW - 1; i++) {
          const k = j * GW + i;
          if (SOL[k]) { u[k] = v[k] = 0; continue; }
          const c = p[k];
          const L = SOL[k - 1] ? c : p[k - 1], Rr = SOL[k + 1] ? c : p[k + 1];
          const D = SOL[k - GW] ? c : p[k - GW], Uu = SOL[k + GW] ? c : p[k + GW];
          u[k] -= 0.5 * (Rr - L);
          v[k] -= 0.5 * (Uu - D);
        }
      }
    }

    const baseOff = di * N * 4;
    for (let j = 0; j < GH; j++) {
      for (let i = 0; i < GW; i++) {
        const k = j * GW + i;
        const fx = u[k], fz = v[k];
        let sh = 0;
        for (let st = 1; st <= 19; st++) {
          const ii = Math.round(i - dx * st), jj = Math.round(j - dz * st);
          if (ii < 0 || jj < 0 || ii >= GW || jj >= GH) break;
          const h = H[jj * GW + ii];
          if (h > 0) sh = Math.max(sh, Math.min(1, Math.max(0, (h / (st * CS) - 0.07) / 0.28)));
        }
        const m = Math.hypot(fx, fz), cap = m > 1.7 ? 1.7 / m : 1, slow = 1 - 0.62 * sh;
        const vx = fx * cap * slow;
        const vy = fz * cap * slow;
        const turb = SOL[k] ? 0 : Math.min(1, sh * 1.1 + DR[k] * 0.6);
        const o = baseOff + k * 4;
        outAll[o] = Math.max(0, Math.min(255, Math.round((vx / 1.75 * 0.5 + 0.5) * 255)));
        outAll[o + 1] = Math.max(0, Math.min(255, Math.round((vy / 1.75 * 0.5 + 0.5) * 255)));
        outAll[o + 2] = Math.max(0, Math.min(255, Math.round(turb * 255)));
        outAll[o + 3] = 255;
      }
    }
  }

  return { bytes: outAll, gw: GW, gh: GH, nd: ND, scale: 1.75 };
}
