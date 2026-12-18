import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import * as THREE from 'three';
import { put3DText } from './text-3d.js';

/*
 * Museum Nasional Indonesia, one atlas relation r9123397. Local U points to
 * Merdeka Barat. V follows the 2.65° skew of the south boundary.
 * Roof breaks and west return: Esri World Imagery (106.8205,-6.1768,
 * 106.8238,-6.1744); imagery is oblique and undated, not a height survey.
 * Monument and entry evidence: GNI "Ku Yakin Sampai Di Sana", ANTARA
 * 5328937 (31 Dec 2025), Wikimedia "Front facade - National Museum Indonesia"
 * and "King Chulalongkorn's Elephant Statue at National Museum".
 */
export function museumNasional(ctx, m) {
  const { LMK, FT, BID, REC, LK, orient, pts2 } = ctx;
  const r = REC.b.find(b => b.id === 'r9123397');
  if (!r) return;
  const fid = BID.get(r.id);
  const { frame, box, cyl, ext, tris, quad } = LK;
  const { ivory, shell, stone, slate, tile, silver, dark, windows, glass, black, bronze, red, maroon } = m;
  const F = frame(-578.5, -793, Math.atan2(5, 108));
  const W = frame(0, 0, 0);
  const put = (mat, g) => LMK.put(mat, g, fid);
  const at = (fr, mat, u, v, y, w, h, d) => put(mat, box(fr, u, v, y, w, h, d));
  const b = (mat, ...q) => at(F, mat, ...q);
  const site = (mat, ...q) => at(W, mat, ...q);
  const disk = (mat, ...q) => put(mat, cyl(...q));
  const slab = (mat, pts, y, top) => put(mat, ext(orient([pts]), y, top));
  const deck = (mat, pts, y, top) => slab(mat, pts.map(p => F.P(...p)), y, top);
  function beam(mat, from, to, w, h = w) {
    const a = new THREE.Vector3(...from), delta = new THREE.Vector3(...to).sub(a);
    const pos = a.clone().addScaledVector(delta, .5);
    const g = new THREE.BoxGeometry(delta.length(), h, w);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1,0,0), delta.normalize()));
    put(mat, g.translate(pos.x, pos.y, pos.z));
  }
  const ridge = (mat, a, c, w, h) => beam(mat, F.P3(...a), F.P3(...c), w, h);
  function word(mat, text, fr, x, z, y, size, depth) {
    const [wx, wz] = fr.P(x, z);
    put3DText(LMK, mat, text, wx, y, wz, ...fr.u, size, depth, fid, .13, .05);
  }
  const shrubs = (window.__EXTRA_SHRUBS ||= []);
  const trees = (ctx.state.EXTRA_TREES ||= []);
  const hedge = (x, z, y, size, h = .72) =>
    shrubs.push([x, y, z, x * .41 + z, size, h, size, .16, .40 + .06 * Math.sin(z), .105, 'shrub']);
  // Reserve only the two public art sight-lines, the portico, and the
  // curb stop. This leaves the existing roadside planting elsewhere intact.
  for (const [x,z,w,d] of [[-553,-792.8,5.45,6.4],[-565,-834.7,6.2,6.97],[-573,-793,5.9,7.6],[-541,-806.5,2,5.86]]) {
    registerParcelExclusion(ctx,x,z,w,d,0,'mni-public');
  }
  const rings = orient(r.r.map(pts2));
  // Keep the actual hole at Taman Arca; no full-size flat roof over the courtyard.
  for (const [mat, y0, y1] of [[stone, -.38, .68], [ivory, .68, 7.48], [shell, 7.48, 7.79]]) {
    put(mat, ext(rings, y0, y1));
  }

  // One continuous four-sided roof around the garden. Each hip shares vertices
  // with the adjacent slopes. The western return has paler replacement covers.
  const eaves = [[-108.65,-34.42],[.35,-34.42],[.35,29.81],[-108.65,29.81]];
  const hips = [[-87,-21.1],[-17,-21.1],[-17,18.65],[-87,18.65]];
  const voidRim = [[-69.5,-7.25],[-34.95,-8.4],[-34.72,7.14],[-69.27,8.3]];
  const vertex = (q, y) => F.P3(...q, y);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    const a = vertex(eaves[i], 8.04), d = vertex(eaves[j], 8.04);
    const p = vertex(hips[i], 12.8), q = vertex(hips[j], 12.8);
    const u = vertex(voidRim[i], 8.04), v = vertex(voidRim[j], 8.04);
    const clay = i === 3 ? silver : tile;
    put(clay, tris([...quad(a, p, q, d), ...quad(p, u, v, q)]));
    beam(ivory, a, d, .58, .56);
    beam(ivory, u, v, .52, .53);
    beam(clay, p, q, .38, .35);
    beam(clay, a, p, .32, .27);
    beam(clay, u, p, .26, .25);
  }
  // Ridge bands and the lower, stepped west service roofs.
  for (const [v0, v1] of [[-34.42,-21.1],[29.81,18.65]]) {
    for (const u of [-72, -45]) {
      ridge(shell, [u,v0,8.1], [u,v1,12.85], .37, .22);
      ridge(tile, [u - .4,v0,8.09], [u - .4,v1,12.82], .21);
    }
    for (let i = 1; i < 9; i++) {
      const t = i / 9, v = v0 + (v1 - v0) * t;
      ridge(tile, [-108 + 21.55*t,v,8.07 + 4.76*t], [-17.1*t,v,8.07 + 4.76*t], .11, .09);
    }
  }
  for (const [u0,u1,v0,v1] of [[-121.4,-108.4,-7.65,25],[-143.8,-108.65,-28,-8]]) {
    b(silver, (u0+u1)/2, (v0+v1)/2, 7.79, u1-u0, .39, v1-v0);
    for (let u = u0 + .45; u < u1; u += 2.35) b(shell, u, (v0+v1)/2, 8.16, .12, .12, v1-v0);
  }
  // North/south verandas, open colonnade and exhibition garden inside A.
  const court = frame(-630.55, -795.55, .015);
  at(court, stone, 0, 0, -.05, 35, .38, 15.65);
  at(court, m.lawn, 0, 0, .31, 26.8, .16, 10.7);
  for (const sd of [-1, 1]) {
    at(court, ivory, 0, 6.74*sd, 6.66, 34.6, .49, 2.22);
    put(tile, tris(quad(court.P3(-17.2, 7.75*sd, 8), court.P3(17.2, 7.75*sd, 8),
      court.P3(17.2, 5.5*sd, 7.13), court.P3(-17.2, 5.5*sd, 7.13))));
    for (let i = -5; i <= 5; i++) {
      const [x, z] = court.P(3.2*i, 5.97*sd);
      disk(ivory, x,z,.33,6.35,.22,.17,7);
      at(court, ivory, 3.2*i,5.97*sd,6.28,.65,.4,.65);
      if (i % 2 === 0) {
        const [px,pz] = court.P(3.2*i, 3.36*sd);
        at(court, slate, 3.2*i,3.36*sd,.39,1.4,.60,1.26);
        disk(stone, px,pz,.99,.82,.51,.34,7);
        disk(stone, px,pz,1.81,.39,.28,.18,7);
      }
    }
    for (let i = -2; i <= 2; i++) hedge(...court.P(sd * 12.7, i*1.95), .47, 1.32);
  }

  function shutterBay(fr, u, v, width) {
    at(fr, windows, u, v, 1.67, .43, 4.4, width);
    at(fr, silver, u+.18, v, 1.65, .14, 4.47, .115);
    for (const y of [1.46, 6.09]) at(fr, ivory, u+.07, v, y, .63, .22, width+.36);
    for (let y = 2.12; y < 6.05; y += .64) at(fr, windows, u+.23, v, y, .08, .09, width-.14);
  }
  const south = frame(...F.P(-.1, 29.48), F.a + Math.PI/2);
  for (let i = 0; i < 20; i++) shutterBay(south, -.013*i, i*5.15+3, 2.95);

  // A has an open drive-through under six columns. B stands on a stepped plinth.
  // Both tympana are closed from the back, without generic urns on the ridge.
  function portico(vc, arca) {
    const front = arca ? 6.38 : 9.59;
    const base = arca ? 1.16 : .21;
    const u = arca ? -.45 : .04;
    const half = arca ? 21.25 : 26.5;
    for (const side of [-1,1]) {
      for (let v = 9.7; v < half; v += 3.95) shutterBay(F, u - (arca ? .0095*v*side : 0), vc + v*side, 2.67);
      b(ivory, u+.15, vc + side*(half+1), .66, .68, 6.76, .88);
    }
    b(ivory, u+.15, vc, 7.02, .69, .5, half*2+2.75);
    if (arca) {
      b(stone, 2.9, vc, -.1, 8, 1.26, 16.6);
      for (let i = 0; i < 6; i++) b(shell, 7.15+i*.47, vc, 0, .47, 1.04-i*.15, 16.62+i*.32);
    }
    b(windows, u, vc, base, .49, 5.56, 11.87);
    for (const v of [-4, 0, 4]) {
      b(glass, u+.21, vc+v, base, .18, 4.74, 3.03);
      b(silver, u+.35, vc+v, base, .13, 4.74, .13);
    }
    for (let j = 0; j < 6; j++) {
      const v = vc + (j-2.5)*2.73;
      const [x,z] = F.P(front-.44,v);
      b(ivory,front-.44,v,-.1,1.06,base+.77,1.06);
      disk(ivory,x,z,base+.65,6.1-base,.432,.347,14);
      disk(ivory,x,z,6.72,.32,.36,.58,11);
      b(ivory,front-.44,v,7,1.16,.33,1.16);
      b(shell,front*.5,v,7.21,front,.18,.21);
    }
    const pediment = (back, face, y, hw, rise, high) => {
      const center = (back+face)/2, w = face-back;
      const { roof, ends } = LK.gable(frame(...F.P(0,vc), F.a),back,face,hw,y+1.15,y+1.15+rise,.12);
      put(tile, roof); put(ivory, ends);
      b(ivory,center,vc,y,w,.88,hw*2-.38);
      b(ivory,center,vc,y+.88,w+.46,.29,hw*2+.49);
      for (const side of [-1,1]) {
        ridge(ivory,[face+.07,vc+side*hw,y+1.16], [face+.07,vc,y+1.15+rise],.44,.30);
        ridge(ivory,[face+.02,vc+side*(hw-.75),y+1.16], [face+.02,vc,y+.89+rise],.22,.16);
      }
      if (high) word(black, 'MUSEUM', F, face+.04, vc, y+1.5,.89,.16);
      else if (!arca) {
        for (let j=0;j<4;j++) b(dark,face+.14,vc,y+1.52+j*.22,.15,.14,.65+.3*j);
        b(black,face+.17,vc,y+1.28,.18,1.36,.14);
      }
    };
    b(ivory,-8.2,vc,7.67,17.9,5.3,14.6);
    for (let i=-4;i<=4;i++) b(windows,.77,vc+1.38*i,10,.23,2.2,.87);
    pediment(-17.2,.98,12.95,7.51,2.6,true);
    pediment(u-.29,front,7.3,7.75,2.48,false);
  }
  portico(0,false);
  portico(-70.55,true);

  // B: the high front volume stops at the step of the footprint, not one
  // 114 m shoebox. A setback separates it from the tapered western mass.
  const mid = -71.2;
  b(shell,-40,mid,7.79,59.2,11.86,42);
  b(slate,-40,mid,19.65,59.47,6.1,42.18);
  b(silver,-40,mid,25.75,59.4,.24,42.03);
  for (const s of [-1,1]) {
    b(glass,-40,mid+s*21.03,9.7,54,7.3,.37);
    for (let i=-6;i<=6;i++) b(shell,-40+i*4.22,mid+s*21.28,8.2,.9,11.49,.67);
    b(dark,-40,mid+s*20.91,25.98,59.62,.91,.53);
    b(dark,-40+s*29.55,mid,25.98,.52,.91,41.24);
    b(slate,-40,mid+s*20.61,19.36,59.86,.45,1.32);
    for (let i=-3;i<=3;i++) b(windows,-40+i*7.9,mid+s*21.16,20.23,1.44,4.63,.29);
  }
  b(glass,-10.36,mid,12.65,.3,5.65,27.6);
  for (let i=-6;i<=6;i++) b(shell,-10.14,mid+i*2.2,12.48,.45,6.42,.34);
  // Recessed attachment for the museum programme board. No invented ad.
  b(dark,-9.81,mid,16.88,.36,3.3,16.65);
  b(m.board,-9.54,mid,17.04,.23,2.98,16.3);
  for (const v of [-15.6,-13,-2.8,0,2.8,13,15.6]) {
    b(maroon,-10.19,mid+v,20,.33,4.95,1.98);
    b(glass,-10.01,mid+v,20.13,.14,4.72,1.28);
  }
  // Raised service spine with two banks, parapet and a low west core.
  b(stone,-39,mid-2,25.99,54,.33,1.62);
  for (const offset of [-14.4,1]) {
    b(shell,-37+offset,mid-5,25.99,12.86,.64,3.45);
    for (let k=0;k<5;k++) {
      b(ivory,-42+offset+2.51*k,mid-5,26.63,2.29,1.15,2.87);
      disk(windows,...F.P(-42+offset+2.51*k,mid-5),27.78,.09,.86,.86,8);
    }
  }
  for (const [u,v,w,d,h] of [[-64,-84,8,8,2.1],[-53,-60,12,6,1.3],[-16,-85,7,5,1.96]]) {
    b(stone,u,v,25.99,w,h,d);
    b(shell,u,v,25.99+h,w+.37,.26,d+.34);
    b(windows,u+w*.5,v,26.15,.19,h*.6,d*.64);
  }
  const west = [[-155.54,-46.7],[-135.52,-87.18],[-70.34,-87.18],[-70.34,-56.03],[-105,-56.03],[-105,-46.7]];
  deck(shell,west,7.79,18.7);
  deck(silver,west,18.7,19.01);
  for (let j=0;j<west.length;j++) {
    const a = west[j], c = west[(j+1)%west.length], length = Math.hypot(a[0]-c[0],a[1]-c[1]);
    ridge(ivory,[...a,19.32],[...c,19.32],.59,.81);
    const f = frame(...F.P(...a), F.a+Math.atan2(c[1]-a[1], c[0]-a[0]));
    const n = Math.floor(length/4.69);
    for(let i=0;i<n;i++) for (const y of [9.15,13.65]) at(f,glass,(i+.5)*length/n,0,y,3.3,2.89,.33);
  }
  b(slate,-119,-72,19.01,23.1,2.64,12.42);
  b(stone,-119,-72,21.65,23.2,.26,12.52);
  b(shell,-101,-65,19.01,12.65,.73,9);
  for (let j=0;j<4;j++) {
    b(silver,-82,-81+j*4.63,19.01,5.9,1.73,3.93);
    for (const u of [-83.4,-80.58]) disk(windows,...F.P(u,-81+j*4.63),20.74,.09,1.1,1.1,9);
  }
  // Long covered link behind the glass atrium. East end remains see-through.
  b(glass,-91,-38.6,7.79,132,5.1,13.28);
  b(silver,-91,-38.6,12.84,132.7,.53,13.94);
  b(shell,-73,-38.64,13.35,101.82,.22,12.75);
  for (let u=-155;u< -25;u+=5) b(stone,u,-38.58,7.8,.47,5.07,13.8);

  // The public entrance is now Sunken, behind the sculpture between A and B.
  // Express the below-grade landing with a raised lip and a shadowed threshold;
  // the shared city terrain stays intact. Leave the through-axis unobstructed.
  const az = -834.69;
  site(glass,-581.62,az,.22,.6,14.86,13.4);
  for (let i=-3;i<=3;i++) if (i !== 0) site(silver,-581.19,az+i*1.98,.23,.31,14.72,.18);
  for (const y of [4.7,8.61,13.71]) site(silver,-581.25,az,y,.53,.36,14.7);
  site(dark,-581.11,az,.2,.49,3.95,5.34);
  site(glass,-580.8,az,.23,.22,3.64,4.84);
  site(silver,-580.65,az,.22,.1,3.69,.09);
  for (const s of [-1,1]) {
    for(let i=0;i<6;i++){
      const x=-580.4+i*4.08, y=17.23-i*.11;
      site(silver,x,az+s*6.78,-.1,.62,y+.12,.62);
      for(const level of [4.6,10.2]) site(dark,x,az+s*6.78,level,.66,.19,.66);
      if (s===1) site(silver,x,az,y-.1,.46,.44,14.32);
    }
    for (const y of [8.16,13.9]) site(silver,-570.2,az+s*6.78,y,20.8,.21,.21);
    site(shell,-576.47,az+s*4.12,.2,9,1.42,1.46);
    site(stone,-576.47,az+s*4.12,1.62,9.12,.14,1.6);
    for(let i=0;i<6;i++) hedge(-579.9+1.4*i,az+s*4.12,1.76,1.26,.89);
  }
  for(let j=-3;j<=3;j++) beam(silver,[-580.72,17.54,az+j*2.31],[-559.72,16.99,az+j*2.31],.21);
  // Reflective lites in an open steel lattice, rather than an opaque flat cap.
  for (let j=-3;j<3;j++) {
    const z=az+j*2.31;
    const pane = new THREE.BoxGeometry(20.6,.073,1.33).rotateZ(-.0261).translate(-570.15,17.17,z+.7);
    put(m.lite,pane);
  }
  site(slate,-575.55,az,.04,10.77,.19,6.84);
  for (let i=0;i<9;i++) site(stone,-576.8+i*.5,az,.22,.5,.09+i*.142,6.58);
  site(stone,-570.43,az,.1,4.24,1.342,6.58);
  for (let i=0;i<9;i++) site(shell,-570.43,az+3.53+i*.54,.19,3.88,1.19-i*.13,.54);
  for(const x of [-572.31,-568.55]) {
    beam(silver,[x,2.3,az+3.12],[x,1.15,az+8.18],.108);
    for (let i=0;i<3;i++) site(silver,x,az+3.2+i*2.35,1.38-i*.57,.095,1,.095);
  }
  // Ku Yakin Sampai Di Sana: individually curved, tapered metal lamellae
  // spiralling into a hollow core, not a solid wheel and not a stage.
  const sx=-565.08;
  site(slate,sx,az,.08,5.34,.54,11.25);
  site(dark,sx,az,.62,5.06,.21,10.98);
  const strands=[];
  for (let i=0;i<14;i++) {
    const trace = (t, side) => {
      const a = i*Math.PI/7 + 1.58*t + side*.219*(1-.68*t*t*t);
      const radius = 1.4+3.26*t-side*.23+.17*Math.cos(i*2.7)*t;
      return [sx-1.7+3.27*t - side*.19, 5.42+radius*Math.sin(a), az + radius*Math.cos(a)];
    };
    for (let j=0;j<14;j++) {
      const p=j/14, q=(j+1)/14;
      strands.push(...quad(trace(p,-1),trace(p,1),trace(q,1),trace(q,-1)));
    }
  }
  put(black,tris(strands,true));
  // Perforated fins in the reference have a deep cylindrical return. Separate
  // the runs so the void remains legible at normal city zoom and at night.
  for (let i=0;i<14;i++) {
    const theta=i*Math.PI/7;
    const atRadius = (u,rad,da) => [sx+u,5.42+rad*Math.sin(theta+da),az+rad*Math.cos(theta+da)];
    const start=atRadius(-1.56,1.55,0), end=atRadius(1.46,1.63,.27);
    const a=atRadius(-1.56,3.86,.69), c=atRadius(1.12,3.92,1.02);
    put(black,tris(quad(start,end,c,a),true));
    beam(black,start,a,.145);
  }
  for(const s of [-1,1]) beam(black,[sx+1,.82,az+s*3.2],[sx-.6,3.1,az+s*2.55],.34);
  site(stone,-562.06,az,.08,1.09,.51,10.76);
  for(let i=-4;i<=4;i++) hedge(-562.05,az+1.13*i,.59,1.2,.51);

  // King Chulalongkorn's elephant, at the atlas fountain w1472988296.
  // Keep the trunk and tusks visible in silhouette from the south.
  const basin = REC.a?.find(b => b.id === 'w1472988296');
  const [ex,ez] = basin ? ctx.centroid(pts2(basin.r[0])) : [-552.7,-792.8];
  const E = frame(ex,ez,0);
  const e = (mat,u,v,y,w,h,d) => at(E,mat,u,v,y,w,h,d);
  const body = (mat,u,v,y,w,h,d) =>
    put(mat,new THREE.SphereGeometry(1,10,7).scale(w,h,d).translate(ex+u,y,ez+v));
  const curve = (mat,path,radius) => put(mat,new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(path.map(([x,y,z])=>new THREE.Vector3(x+ex,y,z+ez))), 8,radius,7));
  e(dark,0,0,.02,8.4,.35,9.5);
  e(m.water,0,0,.37,7.88,.087,8.97);
  for (const s of [-1,1]) {
    e(slate,4.05*s,0,.37,.29,.2,9.49);
    e(slate,0,4.6*s,.37,7.82,.2,.27);
    for(let i=-2;i<=2;i++) disk(bronze,ex+i*1.42,ez+3.82*s,.45,.13,.07,.07,7);
  }
  e(black,0,0,.45,3.89,.15,3.89);
  for(let i=0;i<6;i++) e(ivory,0,0,.60+i*.122,3.45-i*.23,.122,3.45-i*.23);
  e(shell,0,0,1.332,2.02,1.18,2.02);
  e(stone,1.02,0,1.46,.07,.86,.72);
  for(const s of [-1,1]) for(const t of [-1,1]) {
    e(ivory,s*.902,t*.902,1.31,.33,1.24,.33);
    body(ivory,s*1.24,t*1.24,3.21,.325,.33,.325);
  }
  for (const [y,w,h] of [[2.51,2.47,.18],[2.69,2.2,.32],[3.01,2.83,.38],[3.39,2.06,.15]]) {
    e(ivory,0,0,y,w,h,w);
  }
  body(ivory,1.32,0,2.97,.24,.35,.41);
  body(m.patina,-.1,0,4.52,.93,.64,.51);
  body(m.patina,.74,0,4.71,.48,.53,.45);
  for(const s of [-1,1]) {
    body(m.patina,.63,s*.426,4.71,.33,.43,.183);
    for(const x of [-.63,.46]) disk(m.patina,ex+x,ez+s*.28,3.54,.98,.159,.207,7);
    curve(shell,[[1,4.55,s*.25],[1.23,4.25,s*.26],[1.5,4.16,s*.28]],.048);
  }
  curve(m.patina,[[1.04,4.7,0],[1.22,4.36,0],[1.23,3.87,0],[1.02,3.78,0],[.98,3.96,0]],.117);
  curve(m.patina,[[-.87,4.57,0],[-1.04,4.28,0],[-1.04,3.99,.1]],.054);
  disk(silver,ex-5.95,ez,.08,11.36,.088,.068,8);
  e(red,-5.95,1.21,10, .067,.78,2.42);
  e(ivory,-5.95,1.21,9.22,.067,.78,2.42);

  // Public side: keep the service loop, connecting walk and sidewalk alive.
  // Shape beds individually on either side instead of a slab over the drive.
  let surface = 0;
  const walk = (a,c,w,y=.17+.009*(surface++%4)) => {
    const dx=c[0]-a[0], dz=c[1]-a[1], length=Math.hypot(dx,dz);
    at(frame(...a,Math.atan2(dz,dx)),stone,length/2,0,-.06,length,y+.06,w);
  };
  walk([-537,-847.2],[-563.8,-847.2],3.4);
  walk([-563.8,-848.9],[-563.8,-840.1],3.44);
  walk([-562.1,-840.4],[-569.8,-840.4],2.5);
  walk([-537.4,-825],[-569,-825],3.5);
  walk([-569,-825],[-570.5,-827],3.1);
  walk([-538.2,-795.3],[-549.8,-800.7],2.25);
  walk([-557.7,-799.3],[-568.9,-799.3],2.7);
  walk([-557.7,-786.4],[-569,-786.4],2.7);
  walk([-559,-800.6],[-559,-785.1],2.59);
  walk([-547.24,-801.7],[-547.24,-785.1],2.03);
  walk([-548.24,-799.41],[-558.05,-799.41],2.37);
  walk([-548.24,-786.36],[-558.05,-786.36],2.33);
  walk([-566.3,-862],[-557.55,-862],3.4);
  walk([-557.55,-863.7],[-557.55,-846.77],3.13);
  walk([-568.72,-857.86],[-568.72,-847.28],3.23);
  walk([-572,-842.4],[-572,-847.31],2.21);
  walk([-563.84,-847.28],[-572.08,-847.28],2.43);
  walk([-563.8,-820.28],[-563.8,-825],2.54);
  const beds = [
    [[-567.3,-885],[-546,-884],[-546,-864.28],[-560.1,-864.28],[-560.1,-875],[-567.3,-875]],
    [[-555.4,-863.69],[-546,-863.69],[-546,-850.7],[-555.4,-850.7]],
    [[-565.55,-859.83],[-559.61,-859.83],[-559.61,-850.7],[-565.55,-850.7]],
    [[-550.3,-844.73],[-546,-844.73],[-546,-827.4],[-550.3,-827.4]],
    [[-560.23,-843.86],[-555.5,-843.86],[-555.5,-827.55],[-560.23,-827.55]],
    [[-574.8,-820.8],[-573.1,-820.8],[-568.44,-808.47],[-571.81,-806],[-575.82,-806]],
    [[-561.59,-822.55],[-555.36,-822.55],[-555.36,-817.89],[-561.59,-813.82]],
    [[-560.1,-808],[-552.95,-813.34],[-546,-814.98],[-546,-802.17],[-560.1,-802.17]],
    [[-568.62,-797.34],[-560.89,-797.34],[-560.89,-788.44],[-568.62,-788.44]],
    [[-560.65,-784.12],[-546.1,-784.12],[-546.1,-770.12],[-558.4,-773.89]],
    [[-577.77,-780.69],[-574.04,-780.69],[-564.91,-769.84],[-557.04,-766.29],[-576.8,-766.5]],
  ];
  for (const bed of beds) {
    slab(stone,bed,-.06,.244);
    slab(m.lawn,LK.safeInset(bed,.26),.244,.295);
  }
  for (const [x,z,k] of [[-564,-790.21,.66],[-565,-795.5,.68],[-557,-804,.72],[-549,-809,.94],[-551,-781,1],
    [-556,-778,.78],[-574,-770,.88],[-548,-838,.89],[-549,-878,1.08],[-554,-855,.89],[-563,-881,.81]]) {
    trees.push([x,z,'palem',k,.55,2,.295]);
  }
  for(const [x,z,n,ux,uz,y] of [[-549,-844,10,0,1.64,.295],[-558.45,-842.44,10,0,1.45,.295],
      [-557,-803,6,1.79,0,.295],[-558.32,-783,7,1.69,0,.295],[-548,-870,10,0,1.76,.295],
      [-567.25,-797,5,1.33,0,.295],[-567.25,-789,5,1.33,0,.295]]) {
    for(let i=0;i<n;i++) hedge(x+i*ux,z+i*uz,y,1.32);
  }
  // Fence panels stop at each actual drive or walk, including the current
  // Sunken route. Lettering is on its own plinth, not blocking an opening.
  for (const [z0,z1] of [[-884,-849.58],[-844.89,-827.5],[-822.43,-820.7],[-814.28,-800.61],[-795.21,-768.96]]) {
    const n=Math.ceil((z1-z0)/5.15), step=(z1-z0)/n;
    for(let j=0;j<=n;j++) {
      const z=z0+j*step;
      site(ivory,-545.22,z,0,.48,1.88,.48);
      site(shell,-545.22,z,1.88,.59,.14,.59);
      if(j===n)continue;
      site(stone,-545.22,z+step*.5,0,.29,.43,step-.45);
      for(const y of [.6,1.54]) site(dark,-545.22,z+step*.5,y,.117,.103,step-.46);
      const nBar=Math.ceil(step/.45);
      for(let i=1;i<nBar;i++) site(black,-545.22,z+i*step/nBar,.43,.073,1.32,.077);
    }
  }
  site(ivory,-544.73,-836.11,.02,.64,.75,14.84);
  word(red,'MUSEUM NASIONAL',W,-544.64,-836.11,.76,1.04,.25);
  // Preserve the existing wavy City Tour stop but clear the northern exit.
  const bx=-541,bz=-806.5;
  site(slate,bx,bz,.11,2.66,.2,11.17);
  site(silver,bx-.45,bz,.72,.58,.11,5.73);
  for (const z of [bz-2.25,bz,bz+2.25]) site(black,bx-.45,z,.31,.41,.41,.21);
  for(const dx of [-.92,0,.92]) {
    const path=Array.from({length:15},(_,i)=>new THREE.Vector3(bx+dx,3.1+Math.sin(i*3*Math.PI/14)*.31,bz-5.35+i*10.7/14));
    put(red,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path),18,.33,6));
  }
  for (const z of [bz-4.7,bz-1.62,bz+1.62,bz+4.7]) {
    for (const dx of [-.8,.8]) disk(m.gold,bx+dx,z,-.12,3.24,.125,.116,6);
    site(m.gold,bx,z,2.84,2.17,.14,.18);
  }
  if (fid>=0 && FT[fid]) Object.assign(FT[fid], {
    top:28.45, hTxt:'±28 m · complejo del Museo Nacional de Indonesia',
    hSrc:'Gedung Gajah, Taman Arca, Gedung Arca dan akses Sunken di balik Ku Yakin Sampai Di Sana. Patung Gajah perunggu di kolam depan. Geometri interpretasi foto dan tapak OSM.',
  });
}
