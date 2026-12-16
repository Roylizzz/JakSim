import { aplJpoClear } from '../streetscape/apl-jpo.js';
import * as THREE from 'three';
import { mk3DChannelMat, put3DText } from './text-3d.js';

// Dimensions in metres; u runs along the 50.66 m APL lobby face toward the
// rotunda. v points over the drop-off toward the Tanjung Duren footbridge.
// Both atlas rings have these endpoints but start at different vertices.
export const aplFront = frame => frame(-3948, -815.75, Math.atan2(-33.5, -38));
export const lagunaOrigin = [-4006, -823];
const polar = (a, r) => [lagunaOrigin[0] + r * Math.cos(a), lagunaOrigin[1] + r * Math.sin(a)];

// Use JakSim's shared uNight channel shader, not the day/night multiplier on
// the old charcoal canvas (which lit the outline rather than the letter).
function channel(ctx, color, light, gain) {
  return mk3DChannelMat(ctx.patch, ctx.rep, 'chan3d_shared', color, light,
    { roughness: 0.43, metalness: 0.08, dayGlow: 0, nightGlow: gain });
}
export function arrivalMaterials(ctx) {
  return {
    jade: channel(ctx, 0x004430, 'vec3(0.12,1.00,0.47)', 0.68),
    mint: channel(ctx, 0x4b9035, 'vec3(0.63,1.00,0.77)', 1.02),
    trim: channel(ctx, 0xdac9a7, 'vec3(1.0,0.67,0.33)', 0.99),
  };
}

// P and the sweep of leaves share one outline. The bowl has an open counter;
// the stem curves under rather than ending in a serif. Stand-offs follow the
// sloping panel face, not a camera-aligned plane.
export function emitLagunaCrest(ctx, fid, colors, blade = null) {
  const { LMK, matDarkCharc, spbuRed, spbuYel } = ctx;
  const yaw = -1.036, y0 = 41.35;
  function mounted(mat, sh, offset, depth) {
    const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 5 });
    if (blade) {
      g.translate(0,0,offset).scale(0.32,0.32,0.18).rotateY(blade.yaw).translate(...blade.at);
      LMK.put(mat,g,fid);
      return;
    }
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = y0 + p.getY(i), a = yaw - p.getX(i) / 19;
      const h = 32.5 + 18 * Math.pow((0.28 - a) / 1.64, 0.72);
      const [x, z] = polar(a, 24 - 6.4 * (y - 5.5) / (h - 5.5) + offset + p.getZ(i));
      p.setXYZ(i, x, y, z);
    }
    g.computeVertexNormals();
    LMK.put(mat, g, fid);
  }
  const p = new THREE.Shape();
  p.moveTo(-0.38, 1.15); p.lineTo(1.06, 1.15);
  p.bezierCurveTo(3.88, 1.15, 3.72, -1.95, 0.78, -1.95);
  p.lineTo(0.69, -1.95); p.lineTo(0.69, -4.02);
  p.quadraticCurveTo(-0.38, -3.99, -0.38, -2.91); p.closePath();
  const cut = new THREE.Path();
  cut.moveTo(0.59, 0.55); cut.lineTo(0.59, -1.34);
  cut.bezierCurveTo(2.49, -1.34, 2.62, 0.55, 0.59, 0.55);
  p.holes.push(cut);
  mounted(matDarkCharc, p, -0.16, 0.62);
  mounted(colors.mint, p, 0.45, 0.16);

  const stem = new THREE.Shape();
  stem.moveTo(-0.31, -1.95);
  stem.bezierCurveTo(-4.64, -1.98, -4.18, 3.46, 1.10, 3.39);
  stem.bezierCurveTo(-3.60, 2.98, -4.02, -1.26, -0.31, -1.66);
  stem.closePath();
  mounted(colors.jade, stem, -0.06, 0.5);
  const leaf = (x, y, angle, size, mat) => {
    const shape = new THREE.Shape(), c = Math.cos(angle) * size, s = Math.sin(angle) * size;
    const v = (u, w) => [x + c * u - s * w, y + s * u + c * w];
    shape.moveTo(...v(-0.51, 0)); shape.quadraticCurveTo(...v(-0.08, 0.55), ...v(0.52, 0));
    shape.quadraticCurveTo(...v(0.05, -0.53), ...v(-0.51, 0));
    mounted(mat, shape, -0.03, 0.55);
  };
  for (let i = 0; i < 12; i++) {
    const t = i / 11, a = -1.98 - t * 2.96;
    const x = 0.06 + 2.83 * Math.cos(a), y = 0.75 + 2.54 * Math.sin(a);
    leaf(x + 0.30 * Math.cos(a), y + 0.37 * Math.sin(a), a - 0.75, i < 3 ? 0.68 : 1.07,
      i === 7 || i === 11 ? spbuRed : i === 9 ? spbuYel : colors.jade);
    if (i > 1) leaf(x - 0.33 * Math.cos(a), y - 0.37 * Math.sin(a), a - 2.25, 0.85, i % 3 ? colors.jade : colors.mint);
  }
}

function aplMark(ctx, fid, f, blue, red) {
  const { LMK, matDarkCharc, box } = ctx;
  const [x, z] = f.P(-2.1, 11.82);
  const w = put3DText(LMK, blue, 'APL TOWER', x, 7.37, z, ...f.v, 2.93, 0.38, fid, 0.075, 0.12);
  const du = -2.1 - w / 2 - 2.47;
  emitAplIcon(ctx, fid, f.P3(du,11.82,8.97), f.ry, blue, red, 1);
  // Dark steel stringer keeps the individual channel letters mounted.
  LMK.put(matDarkCharc, box(f, -2.1, 11.88, 7.22, w + 0.1, 0.18, 0.23), fid);
  for (let i = 0; i < 10; i++) LMK.put(matDarkCharc, box(f, -2.1 + (i / 9 - 0.5) * (w - 1), 11.88, 6.79, 0.14, 0.48, 0.18), fid);
}

export function emitAplIcon(ctx, fid, at, yaw, blue, red, k) {
  const { LMK, matDarkCharc } = ctx;
  const square = (s, r) => {
    const q = new THREE.Shape();
    q.moveTo(-s + r, s); q.lineTo(s - r, s); q.quadraticCurveTo(s, s, s, s - r);
    q.lineTo(s, -s + r); q.quadraticCurveTo(s, -s, s - r, -s);
    q.lineTo(-s + r, -s); q.quadraticCurveTo(-s, -s, -s, -s + r);
    q.lineTo(-s, s - r); q.quadraticCurveTo(-s, s, -s + r, s);
    return q;
  };
  const outer = square(1.95, 0.61);
  outer.holes.push(square(1.48, 0.34));
  const plate = new THREE.ExtrudeGeometry(outer, { depth: 0.47, bevelEnabled: false, curveSegments: 4 });
  const place = (mat, g) => LMK.put(mat, g.scale(k,k,k).rotateY(yaw).translate(...at), fid);
  place(blue, plate.translate(0, 0, -0.1));
  place(red, new THREE.BoxGeometry(0.77, 3.0, 0.46).rotateZ(0.65).translate(0, 0, 0.18));
  for (const s of [-1, 1]) place(blue, new THREE.CylinderGeometry(0.44, 0.44, 0.46, 14).rotateX(Math.PI/2).translate(s * 0.78, s * 0.76, 0.15));
  // Rear plate supports the two separate enamel dots.
  place(matDarkCharc,new THREE.BoxGeometry(3.22,3.24,0.20).translate(0,0,-0.15));
}

export const aplColumns = [[-24.7, 11.2], [-13.7, 11.6], [-4.8, 11.6], [4.8, 11.6], [13.4, 11.6], [22.8, 3.2]];
export const lagunaColumns = [
  [-0.34, 35.7], [-0.56, 35.6], [-0.79, 35.35], [-1.04, 35.35],
  [-1.26, 35.8], [-1.49, 34.65], [-1.69, 33], [-1.91, 37.6], [-2.13, 37.6], [-2.33, 37.6],
];
export const pondIsland = [
  [-18.2, 14.8], [-17.25, 13.15], [-15.7, 12.15], [-13.25, 11.12], [13.2, 11.12],
  [16.2, 12.5], [18, 13.7], [21.5, 14.05], [24, 14.62], [24.55, 15.46],
  [22, 16.9], [15, 20.55], [-13.5, 20.55], [-15.9, 19.9], [-17.6, 18.5], [-18.22, 16.75],
];
export const splitter = [[34, 20.0], [51.9, 18.73], [55.1, 19.24], [55.7, 20.1], [55, 20.62], [34, 20.62]];
export const pylonMount = [20.6, 15.48];

function landscape(ctx, fid, f, gg, apl) {
  const { LMK, ext } = ctx;
  const shrubs = [], trees = ctx.state.EXTRA_TREES ??= [];
  const m = gg.mats;
  const slab = (mat, pts, y0, y1) => LMK.put(mat, ext([pts.map(p => f.P(...p))], y0, y1), fid, {keepMacro:true});
  const tree = (u, v, sp, sc, y) => {
    const p=f.P(u,v);
    if (!aplJpoClear(...p, 4.8)) trees.push([...p, sp, sc, 0.75, 4, y]);
  };
  const line = (a, b, n, y, kind, ht, width, rgb) => {
    for (let i = 0; i <= n; ++i) {
      const t = i / n, [x, z] = f.P(a[0] + (b[0]-a[0])*t, a[1] + (b[1]-a[1])*t);
      const h = ht * (0.92 + 0.13 * Math.cos(i * 1.6));
      if(aplJpoClear(x,z,width*.55 + .15)) continue;
      shrubs.push([x, y, z, f.ry + Math.sin(3.7*i)*0.25, width, h, width*0.85, ...rgb, kind]);
    }
  };
  const leaf = [0.16, 0.37, 0.13], lime = [0.35, 0.53, 0.16], wine = [0.48, 0.12, 0.11];
  const hedge = (a,b,n,y) => line(a,b,n,y,'shrub',1.02,1.48,leaf);
  if (apl) {
    // Pool and perimeter planting share a single bounded finger between the
    // two branches of the loop. The water is recessed below the stone coping.
    slab(m.matGraniteCurb, pondIsland, -0.12, 0.48);
    slab(m.matSoilMulch, pondIsland.map(([u,v]) => [u * 0.979, 15.7 + (v-15.7)*0.94]), 0.46, 0.53);
    const oval = (a,b) => Array.from({length:28}, (_,i) => {
      const t = i * Math.PI / 14, c = Math.cos(t), s = Math.sin(t);
      return [a * Math.sign(c) * Math.pow(Math.abs(c),0.63), 15.87 + b * Math.sign(s) * Math.pow(Math.abs(s),0.63)];
    });
    const rim = [oval(10.1, 2.94), oval(9.74,2.58)].map(loop => loop.map(p=>f.P(...p)));
    LMK.put(ctx.stoneLM, ext(rim, 0.43, 0.74), fid);
    const water = new THREE.MeshStandardMaterial({ color:0x326c74, roughness:0.08, metalness:0.42 });
    LMK.put(water, ext([rim[1]], 0.47, 0.63), fid);
    for (const v of [12.15,19.56]) {
      hedge([-11.6,v],[11.6,v],19,0.53);
      line([-11, v+0.28],[11,v+0.28],14,0.55,'shrubBloom',0.54,0.77,[0.48,0.32,0.57]);
    }
    for (const side of [-1,1]) {
      hedge([side*11.05,13.2],[side*11.05,18.55],5,0.53);
      line([side*12.8,13.35],[side*12.8,18.6],4,0.53,'shrubPalm',1.46,1.64,lime);
      hedge([side*14.8,13.7],[side*14.8,18.12],4,0.53);
    }
    line([16.05,13.42],[16.05,18.72],5,0.53,'shrubBloom',0.9,1.13,wine);
    line([17.6,14.5],[17.6,18.15],4,0.53,'shrubGrass',1.05,1.2,lime);
    tree(15.1,15.65,3,0.79,0.53); // palm remains in the pond island, off the JPO approach
    // Entry-side verge stops before the footbridge stair foot and U-turn.
    const verge = [[-30.5,5.74],[-28.42,6.6],[-26.1,9.3],[-25.62,12.7],[-26.5,15.8],[-29.7,16.85],[-30.6,15.8]];
    slab(m.matSoilMulch, verge,-0.12,0.39);
    hedge([-29.37,7.7],[-29.37,15.68],7,0.39);
    line([-27.5,9.5],[-27.5,14.8],5,0.39,'shrubPalm',1.4,1.45,lime);
    tree(-28.8,10,11,0.68,0.37);
    slab(m.matPavingBlock,[[-32.6,2.4],[-30.9,3.5],[-30.92,15.9],[-27.0,17.6],[-27.4,19.6],[-32.9,17.95]], -0.14,0.28);
    for (const v of [6.35, 11.75, 16.48]) {
      LMK.put(ctx.matDarkCharc,ctx.cyl(...f.P(-30.84,v),0.13,0.94,0.108,0.108,8),fid);
      LMK.put(ctx.matWhiteClean,ctx.cyl(...f.P(-30.84,v),0.84,0.1,0.118,0.118,8),fid);
    }
  } else {
    // Low splitter between w1510396970 and w453251089. No change to the
    // traffic graph. Leave both U-turn radii and the inner curb clear.
    slab(m.matGraniteCurb,splitter,-0.12,0.48);
    line([35,20.27],[53.95,19.93],20,0.48,'shrubGrass',0.58,0.8,lime);
    line([41,19.99],[53,19.39],13,0.48,'shrub',0.93,0.91,leaf);
    // Short stone and louvre enclosure in the inner divider (it is not a
    // shop or parked bus). Width deliberately stops short of both lanes.
    LMK.put(ctx.stoneLM,ctx.box(f,34.7,9.19,0.10,4.8,2.3,0.90),fid);
    for (const side of [-1,1]) {
      LMK.put(ctx.matDarkCharc,ctx.box(f,34.7,9.19+side*0.46,0.75,3.96,1.38,0.09),fid);
      for (let i=0;i<5;i++) LMK.put(ctx.matCoolGrey,ctx.box(f,34.7,9.19+side*0.52,0.87+i*0.256,3.94,0.095,0.14),fid);
    }
    line([29.1,9.39],[31.83,9.35],4,0.31,'shrub',1.19,0.84,leaf);
    line([37.66,9.12],[43.64,8.86],7,0.31,'shrubGrass',0.77,0.74,lime);
    // Planted margin on the river side of the drive, beyond the JPO stairs.
    const strip = [[-6,27],[54,26.67],[64,26.85],[71,26.6],[78,25.4],[84,23.5],[86,25.5],[81,28.75],[69,30],[8,30.1],[-6,29.65]];
    slab(m.matSoilMulch,strip,-0.12,0.32);
    line([-5,27.65],[66,27.4],53,0.32,'shrubGrass',0.65,1.45,lime);
    line([2,28.78],[67.25,28.5],48,0.32,'shrubBloom',1.1,1.53,wine);
    hedge([68,28],[81,26.32],11,0.32);
    for (const [u,v,sp,sc] of [[-3,28.6,3,0.83],[7,28.6,11,0.66],[13,28.44,3,0.84],[27,28.3,11,0.62],
      [35,28.5,3,0.88],[44,28.1,3,0.82],[57,28.05,11,0.66],[65,28,3,0.86],[76.2,27.65,1,0.72]]) tree(u,v,sp,sc,0.31);
  }
  // Stage 1 west can mount after street-furniture drained the boot queue.
  // Queue the two owners separately, within the native 256 rows/owner limit.
  if (ctx.streetStreamer?.enqueueShrubs) ctx.streetStreamer.enqueueShrubs(apl ? 'apl-drive' : 'laguna-margin',shrubs);
  else (globalThis.__EXTRA_SHRUBS ??= []).push(...shrubs);
}

export function emitAplEntrance(ctx, fid, f, gg) {
  const { LMK, matWhiteClean: white, matCoolGrey: silver, matAndesite: stone, matDarkCharc: dark, matCyanGlass: glass, cyl, box, ext } = ctx;
  const b = (mat,...p) => LMK.put(mat,box(f,...p),fid);
  const blue = channel(ctx,0x0139ae,'vec3(0.16,0.41,1.0)',0.76);
  const red = channel(ctx,0xde3526,'vec3(1.0,0.13,0.09)',0.6);
  const trim = channel(ctx,0xdac9a7,'vec3(1.0,0.67,0.33)',0.99);
  const apron = [[-24,0],[-19.6,3.9],[-16.65,5.5],[15.46,5.5],[27.35,4.3],[27.35,-0.85],[25,-0.12]];
  LMK.put(gg.matPedGranite,ext([apron.map(p => f.P(...p))],-0.19,0.39),fid,{keepMacro:true,role:'sidewalk',domain:'sidewalk'});
  for (let u=-16;u<=16;u+=2.7) b(stone,u,2.92,0.378,0.047,0.042,4.8);
  // Full-height recessed glazing with three double leaves and a continuous transom.
  b(glass,0,0.23,0.27,50,8.3,0.43);
  for (let u=-24; u<=24; u+=3) b(silver,u,0.48,0.26,0.122,8.3,0.11);
  b(stone,0,0.55,4.22,49.8,0.22,0.32);
  for (const u of [-4,0,4]) {
    b(dark,u,0.64,0.37,3.92,3.98,0.32);
    b(glass,u,0.84,0.47,3.65,3.62,0.16);
    for (const side of [-1,1]) b(silver,u+side*0.10,0.96,0.47,0.082,3.6,0.12);
  }
  b(white,0,1.22,4.35,13,0.2,2.31);
  for (const u of [-15,-10,-6,6,10,15]) {
    const [x,z] = f.P(u,3.14);
    LMK.put(white, new THREE.SphereGeometry(0.43,10,6).translate(x,0.79,z),fid);
  }
  // Curved outer corner meets the mall approach without a second slab over it.
  const roof = [[-26,-0.5],[-26,10.5],[-25.54,11.7],[-24.25,12.24],[17,12.24],[20,11.62],[23,10.05],[25.6,7.49],[27.35,4.1],[27.35,-0.64]];
  const deck = roof.map(p=>f.P(...p));
  LMK.put(white,ext([deck],5.98,6.83),fid);
  LMK.put(trim,ext([deck.map(([x,z])=>[x+f.v[0]*0.065,z+f.v[1]*0.065])],6.14,6.31),fid);
  b(silver,-3.6,5.6,6.80,41.8,0.095,9.8);
  for (let u=-23.6; u<17; u+=3.6) {
    b(white,u,5.65,6.88,0.105,0.10,9.83);
    b(silver,u,6,5.88,0.09,0.12,11.8);
    for (const v of [4.25,9.4]) b(trim,u,v,5.84,0.82,0.16,0.21);
  }
  for (const [u,v] of aplColumns) {
    LMK.put(white,cyl(...f.P(u,v),-0.13,6.18,0.43,0.39,12),fid);
    LMK.put(stone,cyl(...f.P(u,v),0.29,0.31,0.5,0.46,12),fid);
  }
  aplMark(ctx,fid,f,blue,red);
  landscape(ctx,fid,f,gg,true);
}

export function emitLagunaArrival(ctx, fid, gg, colors, arc) {
  const { LMK, box, cyl, ext, matDarkCharc:dark, matWhiteClean:white, matCoolGrey:metal, matCyanGlass:glass } = ctx;
  const put = (mat, geo) => LMK.put(mat,geo,fid);
  const f = aplFront(ctx.LK.frame);
  const radial = (a,r) => ctx.LK.frame(...polar(a,r),a-Math.PI/2);
  // A continuous public walk follows the inner road edge; only the canopy,
  // never its piers, can project over the turning radius at the Skywalk end.
  const curb = [[-0.28,38.45],[-0.48,38.08],[-0.72,36.53],[-0.88,36.48],[-1.12,37.45],[-1.27,37.85],
    [-1.45,36.2],[-1.59,35.25],[-1.74,33.55],[-1.83,31.05],[-1.97,29.65],[-2.21,29.19],[-2.38,30.0]];
  const face = curb.map(([a,r])=>polar(a,r));
  const walk = [f.P(27.35,4.3),...face,...curb.slice().reverse().map(([a])=>polar(a,27.5)),f.P(27.35,-0.85)];
  LMK.put(gg.matPedGranite,ext([walk],-0.15,0.37),fid,{keepMacro:true,role:'sidewalk',domain:'sidewalk'});
  for (let i = 1; i < face.length; i++) {
    const [x,z] = face[i-1], [x1,z1] = face[i], L = Math.hypot(x1-x,z1-z);
    const fr = ctx.LK.frame(x,z,Math.atan2(z1-z,x1-x));
    put(gg.matGraniteCurb,box(fr,L/2,0,0.22,L,0.20,0.18));
  }
  put(glass,arc(21.48,28.53,-0.26,11.19,-1.414,-1.0,18));
  put(white,arc(21.54,29.26,11.01,11.77,-1.439,-0.97,18));
  for (let j=0; j<24; ++j) {
    const angle = -0.22-j*0.091, fr = radial(angle,28.59);
    put(metal,box(fr,0,0,0.26,0.11,10.7,0.24));
  }
  for (const a of [-0.65,-1.35]) {
    const door = radial(a,28.63);
    put(dark,box(door,0,0.06,0.35,6.73,4.42,0.38));
    for (const x of [-2.36,-0.79,0.79,2.36]) put(glass,box(door,x,0.30,0.44,1.43,3.84,0.17));
    put(white,box(door,0,0.99,4.57,7.4,0.24,2.6));
    put(colors.trim,box(door,0,2.24,4.57,7.34,0.09,0.14));
  }
  for (const [a,r] of lagunaColumns) {
    const [x,z] = polar(a,r);
    put(white,cyl(x,z,-0.22,6.08,0.36,0.33,12));
    put(metal,cyl(x,z,5.43,0.29,0.41,0.5,12));
    put(dark,cyl(x,z,0.23,0.34,0.42,0.39,12));
  }
  // Align joints to the bays. Warm strip light belongs to the soffit edge,
  // not the roof surface. The interior of the glazed band stays unlit.
  put(colors.trim,arc(38.62,38.88,5.82,5.98,-0.282,-2.12,40));
  put(colors.trim,arc(29.16,29.4,11.05,11.22,-0.095,-2.28,32));
  for (let i=0; i<=21; ++i) {
    const fr = radial(-0.294 - i * 0.0995,32.3);
    put(metal,box(fr,0,0,6.17,0.10,0.14,7.1));
    put(colors.trim,box(fr,0,4.3,5.58,0.51,0.11,0.25));
  }
  // The short wing between the office and mall canopies is not an extra drive.
  const wing = [f.P(25.4,-0.6), f.P(27.35,4.1), f.P(29.6,1.64),polar(-0.28,38.78),polar(-0.28,28.1),f.P(25.4,-9.25)];
  put(white,ext([wing],5.74,6.52));
  // Freestanding directory: the operator photograph shows a lit vertical
  // blade on a black CP plinth. Do not invent a current tenant list or ad.
  const [u,v] = pylonMount;
  const pylon = (m,h,d,w,t) => put(m,box(f,u,v,h,w,d,t));
  pylon(ctx.matAndesite,0.31,0.56,3.45,1.26);
  pylon(dark,0.82,15.35,3.03,0.86);
  pylon(colors.jade,16.16,0.23,3.09,0.91);
  const blade = channel(ctx,0x0c392d,'vec3(0.09,0.36,0.21)',0.54);
  for (const side of [-1,1]) {
    const front = v+side*0.46;
    put(blade,box(f,u,front,5,2.71,10.97,0.08));
    emitLagunaCrest(ctx,fid,colors,{at:f.P3(u,front+side*0.05,12.46),yaw:f.ry+(side<0?Math.PI:0)});
    const [x,z] = f.P(u,v+side*0.45);
    for(const [label,h] of [['Central',3.18],['Park',2.51]])
      put3DText(LMK,colors.trim,label,x,h,z,side*f.v[0],side*f.v[1],0.47,0.08,fid,0.04,0.04);
  }
  landscape(ctx,fid,f,gg,false);
}

