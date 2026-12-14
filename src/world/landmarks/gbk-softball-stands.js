import * as THREE from 'three';
import { GBK_SOFTBALL_FRAME, GBK_SOFTBALL_APRONS } from './gbk-softball-field-plan.js';
import { PLINTH_EMBED_Y, tubeBetween } from '../arch/tectonic-kernel.js';
import { put3DText } from './text-3d.js';

// These six Overture polygons all have missing_procedural_estimate heights.
// Two are ground strips, not buildings. Retain their IDs for ownership/picking.
// See docs/research/gbk-softball-stands.md for the oblique views and fit.
export const GBK_SOFTBALL_SUPPORT_CURATION = {
  ov_56bde4788d: { n: '', h: 3.4, st: 1, rf: 0, t: 'shelter', own: true, note: 'Selasar terbuka di tepi lapangan A. Tinggi perkiraan.' },
  ov_f2d060c11f: { n: '', h: 3.8, st: 1, rf: 0, t: 'service', own: true, note: 'Sayap rendah utara tribun. Fungsi ruang dan tinggi perkiraan.' },
  ov_130dfde4f5: { n: '', h: 3.4, st: 1, rf: 0, t: 'service', own: true, note: 'Paviliun kecil di utara tribun. Tinggi perkiraan.' },
  ov_d47424fbeb: { n: '', h: 4.4, st: 1, rf: 0, t: 'sports', own: true, note: 'Akses tribun diagonal dengan tangga dan pagar. Tinggi perkiraan.' },
  ov_9f1dfa2f14: { n: '', h: 0.30, st: 0, rf: 0, t: 'sports', own: true, note: 'Lajur latihan terbuka antara lapangan B dan C, bukan gedung.' },
  ov_45c935b621: { n: '', h: 0.30, st: 0, rf: 0, t: 'sports', own: true, note: 'Lanjutan lajur latihan terbuka B dan C, bukan gedung.' },
};

// Both banks face outwards. Each row is one batched low, folded seat-back
// profile above a supported bench pan; no mesh, draw call or actor per chair.
export function gbkSeatRow(fr,east,x,v,y,width,count) {
  const pos=[];
  const p=(u,z,h)=>{
    const [px,pz]=east?fr.P(z,u):fr.P(u,z);
    return [px,h,pz];
  };
  const quad=(a,b,c,d)=>pos.push(...(east?[a,d,c,a,c,b]:[a,b,c,a,c,d]).flat());
  for(let i=0;i<count;i++){
    const mid=x+width*((i+.5)/count-.5), hw=width/count*.445;
    const left=mid-hw,right=mid+hw;
    const a=p(left,v-.18,y), b=p(right,v-.18,y);
    const c=p(right-.026,v-.252,y+.26), d=p(left+.026,v-.252,y+.26);
    const e=p(left+.026,v-.323,y+.26), g=p(right-.026,v-.323,y+.26);
    const h=p(left,v-.25,y), k=p(right,v-.25,y);
    quad(a,b,c,d);quad(d,c,g,e);quad(e,g,k,h);
    quad(a,d,e,h);quad(c,b,k,g);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.computeVertexNormals();
  return geo;
}

export function initGbkSoftballStand(ctx, m, label) {
  const { LMK, addDet, box, cyl, ext } = ctx;
  const { frame } = ctx.LK;
  // Fixed local axes from the two atlas variants. +u faces A, +v faces C.
  // Taking the longest edge on this near-square rotated the rake into a wall.
  const f = frame(...GBK_SOFTBALL_FRAME);
  function kit(fid, fr = f) {
    const put = (mat, g) => LMK.put(mat, g, fid);
    const block = (mat, ...args) => put(mat, box(fr, ...args));
    const point = (u, v, y) => {
      const [x, z] = fr.P(u, v);
      return [x, y, z];
    };
    const bar = (mat, a, b, r) => put(mat, tubeBetween(point(...a), point(...b), r, 5));
    return { put, block, bar, point };
  }

  // The two training rows are perpendicular. Keep their hardstanding, grass
  // strips and clay inside the space between the three mapped pitch outlines.
  function practice(fid, u, v, length, count, turn, greenCount) {
    const fr = frame(...f.P(u, v), f.a + turn);
    const { block } = kit(fid, fr);
    // Restrict only the hardstanding. Split the rotated run so the AABB
    // exclusions don't erase the adjoining verge or spectator lawn.
    for (let j = -1; j <= 1; j++) {
      const [x, z] = fr.P(length * j / 3, 0);
      const dx = Math.abs(fr.u[0])*length/6 + Math.abs(fr.v[0])*4.6;
      const dz = Math.abs(fr.u[1])*length/6 + Math.abs(fr.v[1])*4.6;
      (ctx.CUSTOM_NO_TREE_RECTS ||= []).push([x-dx, x+dx, z-dz, z+dz]);
    }
    block(m.clay, 0, 0, 0.11, length, 0.14, 9.2);
    block(m.stone, 0, 0, 0.25, length - 0.65, 0.032, 7.55);
    const step = (length - 0.65) / count;
    for (let i = 0; i < count; i++) {
      const x = step * (i + 0.5 - count / 2);
      block(i >= count - greenCount ? m.turf : m.clay, x, 0, 0.282, step * 0.55, 0.018, 6.85);
    }
  }

  addDet('w403720960', ({ fid, ring }) => {
    const { block, put, bar, point } = kit(fid);
    put(m.stone, ext([ring], PLINTH_EMBED_Y, 0.20));

    // A 5 m open north portal continues the Pintu Satu path into the concourse.
    // Service rooms are recessed behind the entrance; no curtain wall façade.
    for (const s of [-1, 1]) {
      // Recess concession bays into the outer rooms, not onto the access path.
      const x=s*7.8;
      block(m.white, x, -13.05, .20, 8.2, 2.96, 7.10);
      for (const side of [-1,1]){
        block(m.white, x+side*3.73, -17.32, .20, .74, 2.96, 1.44);
        block(m.silver,x+side*1.82,-16.85,1.12,.095,1.40,.16);
      }
      block(m.glass,x,-16.69,1.10,6.72,1.50,.16);
      block(m.dark,x,-17.04,.20,6.72,.87,.88);
      block(m.stone,x,-17.28,1.07,6.72,.12,1.36);
      block(m.teal,x,-17.32,2.59,6.72,.57,1.44);
      block(m.silver,x,-18.07,2.55,6.87,.08,.48);
      for(const j of [-1,0,1]){
        block(m.dark,x+1.75*j,-17.74,.20,.58,.60,.42);
        block(m.stone,x+1.75*j,-17.74,.80,.65,.08,.50);
      }
      block(m.white, s * 2.75, -18.2, 0.20, 0.50, 2.96, 0.52);
    }
    block(m.white, 0, -14.0, 3.16, 24.5, 0.24, 9.3);
    block(m.teal, 0, -18.66, 3.0, 10.2, 1.02, 0.25);
    // A drinking point and slatted waste cabinet flank the kiosk queue.
    block(m.silver,-12.84,-17.1,.20,.60,.87,.60);
    block(m.dark,-12.84,-17.1,1.07,.55,.055,.55);
    bar(m.silver,[-12.84,-16.91,1.10],[-12.84,-16.91,1.34],.039);
    bar(m.silver,[-12.84,-16.91,1.34],[-12.84,-17.1,1.34],.039);
    block(m.dark,12.95,-17.2,.20,.86,.95,.60);
    for(let i=-2;i<=2;i++)block(m.silver,12.95+i*.15,-17.51,.28,.058,.59,.055);

    const [sx, sz] = f.P(0, -18.785);
    put3DText(LMK, m.white, label, sx, 3.15, sz, -f.v[0], -f.v[1], 0.70, 0.11, fid, 0.13, 0.06);

    // Two raked seating faces and a continuous mid-level gallery. Leave the
    // lower banks in daylight and the upper seats under the steel canopy.
    for (const east of [false, true]) {
      const b = (mat, x, z, y, w, h, d) => east
        ? block(mat, z, x, y, d, h, w)
        : block(mat, x, z, y, w, h, d);
      b(m.white, -1.825, 10.825, 3.12, 21.55, 0.28, 3.75);
      for (const x of [-12.3, -5.6, 3.8, 8.85]) b(m.white, x, 10.85, 0.20, 0.40, 2.92, 0.50);
      for (const upper of [false, true]) {
        const rows = upper ? 5 : 6;
        const rise = upper ? 0.42 : 0.50;
        const base = upper ? 3.40 : 0.40;
        const end = upper ? 3.95 : 8.95;
        const start = upper ? -9.0 : -12.6;
        const mid = (start + end) / 2, width = end - start;
        // Stair-side guardrails rise with the exposed end of each seating bank.
        const stairEdge=start+.11, front=upper?8.92:18.65;
        const pt=(v,y)=>east?[v,stairEdge,y]:[stairEdge,v,y];
        for(let i=0;i<=rows;i++){
          const z=front-i, h=base+i*rise;
          b(m.dark,stairEdge,z,Math.max(.2,h-.12),.085,1.06,.085);
        }
        bar(m.dark,pt(front,base+.92),pt(front-rows,base+rows*rise+.92),.056);
        // Transverse service walls and an accessible walkway behind the risers.
        if (upper) {
          for (const x of [start + 0.16, end - 0.16]) b(m.white, x, 6.55, 0.20, 0.32, 2.96, 5.3);
        }
        for (let i = 0; i < rows; i++) {
          const v = (upper ? 8.45 : 18.2) - i;
          const y = base + (i + 1) * rise;
          b(m.stone, mid, v, upper ? 3.12 : 0.20, width, y - (upper ? 3.12 : 0.20), 1.0);
          // Keep a central stair open through both banks; low white seat pans
          // and backs read as unoccupied stands, not a teal stripe on a slab.
          for (const side of [-1, 1]) {
            const x = mid + side * (width / 4 + 0.28);
            b(m.white, x, v - 0.05, y, width / 2 - 0.91, 0.14, 0.50);
            put(m.white,gbkSeatRow(f,east,x,v,y+.14,width/2-.91,upper?11:20));
          }
          b(m.dark, mid, v - 0.23, y, 1.06, rise / 2, 0.46);
        }
      }
    }
    // Chamfer precisely at the connector deck, not a second slab under it.
    const join = 19.23 - 1 / Math.SQRT2;
    const cut = 2 * join - 19.584;
    const landing = [[8.95,8.95], [19.584,8.95], [19.584,cut], [cut,19.584], [8.95,19.584]];
    put(m.stone, ext([landing.map(([u,v]) => f.P(u,v))], 3.12, 3.40));
    for (const u of [10.6, 17.8]) for (const v of [10.6, 17.8]) {
      block(m.white, u, v, 0.20, 0.40, 2.92, 0.40);
    }
    for(const east of [true,false]){
      const at=(x,y)=>east?[19.45,x,y]:[x,19.45,y];
      for(const h of [3.87,4.42])bar(m.dark,at(9,h),at(17.5,h),.055);
      for(let k=0;k<=5;k++)bar(m.dark,at(9+k*1.7,3.38),at(9+k*1.7,4.42),.05);
    }
    // Access stair from the north entry to the upper cross-aisle.
    for (let i = 0; i < 18; i++) {
      block(m.stone, 0, -8.8 + i * 0.38, 0.20, 2.8, (i + 1) * 3.2 / 18, 0.38);
    }
    block(m.stone, 0, -1.70, 3.12, 2.8, 0.28, 0.9);
    for (let i = 0; i < 11; i++) {
      block(m.stone, 0, -1.10 + i * 0.30, 3.12, 2.8, 0.28 + (i + 1) * 2.1 / 11, 0.30);
    }
    block(m.stone, 0, 3.00, 5.22, 7.90, 0.28, 1.90);
    for (const x of [-3.4, 3.4]) block(m.white, x, 3.0, 0.20, 0.32, 5.02, 0.32);
    block(m.stone, 6.45, 6.45, 3.12, 5.0, 0.28, 5.0);
    block(m.white, 6.45, 6.45, 0.2, 0.48, 2.92, 0.48);

    // One tilted metal plane: the highest point is the corner over the
    // diagonal walkway. Shearing preserves the projected parcel limits.
    const roof = (u, v) => 12.10 + (u + v) * 0.107;
    const canopy = new THREE.BoxGeometry(32.4, 0.19, 32.4);
    canopy.applyMatrix4(new THREE.Matrix4().set(
      1, 0, 0, 0, 0.107, 1, 0.107, 0, 0, 0, 1, 0, 0, 0, 0, 1
    ));
    put(m.teal, canopy.rotateY(f.ry).translate(...point(-2.8, -2.8, roof(-2.8, -2.8))));
    for (let i = 0; i <= 14; i++) {
      const x = -18.95 + i * 32.30 / 14;
      bar(m.teal, [x,-19,roof(x,-19)+0.10], [x,13.4,roof(x,13.4)+0.10], 0.053);
    }
    for (const x of [-18.6, -8.4, 1.5, 10.6, 13.2]) {
      bar(m.dark, [x,-19,roof(x,-19)-0.73], [x,13.4,roof(x,13.4)-0.73], 0.11);
      for (let i = 0; i < 12; i++) {
        const z = -19 + i * 2.7;
        bar(m.dark, [x, z, roof(x,z) - (i%2 ? 0.73 : 0.085)],
          [x, z + 2.7, roof(x,z+2.7) - (i%2 ? 0.085 : 0.73)], 0.072);
      }
    }
    for (const z of [-18.8,-8.6,1.5,10.6,13.2]) {
      bar(m.dark, [-19,z,roof(-19,z)-0.29], [13.4,z,roof(13.4,z)-0.29], 0.16);
    }
    for (const x of [-18.6, 10.6]) for (const z of [-18.6, 10.6]) {
      put(m.silver, cyl(...f.P(x,z), 0.20, roof(x,z) - 0.79, 0.43, 0.37, 10));
    }

    // The gates, the toe of the stair and both perpendicular practice
    // strips stand on one branching clay court, not on islands of lawn.
    for(const ring of GBK_SOFTBALL_APRONS)put(m.clay,ext([ring],-.04,.19));
    // Field-facing white team benches at the two low fences. Preserve the
    // open cross aisle through the fork and both gates in each field.
    for (const east of [false,true]) {
      const fr=east?frame(...f.P(55.1,26.72),f.a):frame(...f.P(24.8,43.7),f.a+Math.PI/2);
      const {block:b}=kit(fid,fr);
      const s=east?1:-1;
      b(m.white,0,s*.72,.19,10.3,1.60,.16);
      b(m.white,0,s*.35,.19,10.1,.44,.53);
      for(const u of [-5.07,5.07])b(m.white,u,0,.19,.16,1.52,1.28);
      for(const u of [-3.5,0,3.5])b(m.silver,u,s*.33,.63,.54,.075,.51);
    }

    // Floodlight grids sit in the dead strips, not at arbitrary radial
    // offsets from the stand. No dynamic lights, no additional shader.
    for (const [u,v,tx,tz] of [[18.95,-34,40,7],[-16.6,23.3,6,43],
      [27,54.6,6,43],[45,32,52,55],[28,106,6,43],[103.5,31,40,7]]) {
      const head=frame(...f.P(u,v),f.a+Math.atan2(tz-v,tx-u)-Math.PI/2);
      const {block:b,bar:rod}=kit(fid,head);
      put(m.stone,cyl(...head.P(0,0),PLINTH_EMBED_Y,.97,.67,.62,8));
      put(m.silver,cyl(...head.P(0,0),.80,20.2,.27,.14,8));
      b(m.dark,0,-.3,19.58,3.52,.16,1.25);
      for(const x of [-1.6,1.6]){
        rod(m.silver,[0,0,18.35],[x,-.65,19.64],.065);
        rod(m.silver,[x,-.82,19.64],[x,.12,21.83],.051);
      }
      for(const y of [19.85,20.56,21.27]){
        b(m.silver,0,.14,y,3.36,.12,.13);
        for(let j=-2;j<=2;j++){
          b(m.dark,j*.61,.24,y+.02,.49,.45,.23);
          b(m.lamp,j*.61,.37,y+.07,.38,.34,.065);
        }
      }
      for(const x of [-1.6,0,1.6]) b(m.silver,x,.13,19.69,.11,2.2,.13);
      b(m.silver,0,.13,21.83,3.31,.08,.14);
    }
    practice(fid, 81, 30.9, 40, 12, 0, 6);
  });

  // Flat service wing and open team shelters along the north edge. Stop the
  // eastern overhang short of the pitch: the raw Overture roof crosses it.
  function wing(fid, u, v, w, d, top, open) {
    const { block } = kit(fid);
    block(m.stone, u, v, -0.06, w, 0.31, d);
    block(m.white, u, v, top - 0.23, w, 0.23, d);
    block(m.stone, u, v, top, w - 0.38, 0.045, d - 0.38);
    const bays = Math.round(d / 3.6);
    const dz = (d - 0.5) / bays;
    block(m.white, u-w/2+0.18, v, 0.25, 0.26, top-0.48, d-0.12);
    if (!open) {
      block(m.white, u-.88, v, .25, w-1.76, top-.48, d-.26);
      for (let k=0;k<bays;k++) {
        const z=v+(k+.5-bays/2)*dz;
        block(m.glass,u+w/2-1.66,z,.25,.14,2.32,dz-.22);
        block(m.silver,u+w/2-1.56,z,.25,.07,2.32,.12);
        block(m.dark,u+w/2-1.37,z,2.57,.77,top-2.8,dz-.22);
        block(m.stone,u+w/2-1.09,z,.25,.97,.07,dz-.25);
      }
    } else {
      block(m.stone, u-0.65, v, 0.25, 0.66, 0.46, d-1.4);
    }
    for (let i=0;i<=bays;i++) {
      block(m.white, u+w/2-0.22, v+(i-bays/2)*dz, 0.25, 0.25, top-0.48, 0.25);
    }
  }
  addDet('ov_56bde4788d', ({fid}) => wing(fid, 19.35, -48.58, 4.15, 20.1, 3.35, true));
  addDet('ov_f2d060c11f', ({fid}) => wing(fid, 9.85, -33.75, 4.6, 19.1, 3.75, false));
  addDet('ov_130dfde4f5', ({fid}) => wing(fid, 16.82, -26.30, 6.6, 6.05, 3.35, false));

  addDet('ov_d47424fbeb', ({fid}) => {
    const fr = frame(...f.P(19.23, 19.23), f.a + Math.PI / 4);
    const { block, bar } = kit(fid, fr);
    // Match a straight railed gallery above low bays, with a flight down to
    // the central fork. No red tile roof or house in the backstop corridor.
    block(m.white, 7.4, 0, 3.07, 16.8, 0.33, 3.0);
    block(m.stone,7.48,0,.02,15.5,.205,2.72);
    block(m.glass,7.48,0,.225,14.87,2.845,1.50);
    for(let i=0;i<5;i++){
      for(const side of [-1,1]){
        block(m.dark,1.5+i*3,side*.86,2.63,2.79,.44,.31);
        block(m.silver,1.5+i*3,side*.80,.225,.09,2.405,.08);
      }
    }
    for (let i = 0; i <= 5; i++) block(m.white, i * 3, 0, 0.14, 0.24, 2.93, 2.82);
    const run = 7.2;
    for (let i = 0; i < 18; i++) {
      block(m.stone, 15.8 + (i+0.5)*run/18, 0, 0.15, run/18, (18-i)*3.2/18+0.05, 2.9);
    }
    for (const side of [-1.4, 1.4]) {
      for (let i = 0; i <= 8; i++) block(m.dark, -1+i*2.1, side, 3.4, 0.075, 1, 0.075);
      for (const y of [3.86,4.4]) {
        bar(m.dark, [-1,side,y], [15.8,side,y], 0.054);
        bar(m.dark, [15.8,side,y], [23,side,y-3.20], 0.054);
      }
      for (let i=1;i<=4;i++) block(m.dark, 15.8+i*1.8, side, 3.4-i*0.80, 0.075, 1, 0.075);
    }
  });
  addDet('ov_9f1dfa2f14', ({fid}) => practice(fid, 28.35, 71.8, 25.7, 7, Math.PI / 2, 1));
  addDet('ov_45c935b621', ({fid}) => practice(fid, 28.35, 94.50, 19.7, 5, Math.PI / 2, 5));
}
