import * as THREE from 'three';
import { parkVehicle } from '../../sim/parked-cars.js';
import { put3DText } from './text-3d.js';

// One datum for the roofs, the compound and the road edges. u runs NE up
// Gelong Baru Utara, v runs SE parallel to S. Parman. See docs/research/gelong-baru.md.
export function gelongFrame(ctx) {
  return ctx.LK.frame(-3770, -900, -Math.PI / 4);
}

export function inGelongCourt(x, z) {
  const u = (x - z + 2870) * Math.SQRT1_2;
  const v = (x + z + 4670) * Math.SQRT1_2;
  return (u > -44 && u < 118 && v > -62 && v < 63) ||
    (u > -47 && u < -7 && v > -168 && v < -132);
}

export function createGelongBlock(ctx, m, shrubs) {
  const { LMK, box, cyl, ext, LK } = ctx;
  const site = gelongFrame(ctx);
  const at = (u,v,angle=0) => LK.frame(...site.P(u,v), site.a+angle);
  const west = Math.PI / 2, north = Math.PI, east = -west;
  const put = (mat, geo, fid) => LMK.put(mat, geo, fid);
  const slab = (mat, x0,x1,z0,z1,bottom,top,fid) =>
    put(mat, box(site,(x0+x1)/2,(z0+z1)/2,bottom,x1-x0,top-bottom,z1-z0),fid);
  const block = (fid,fr) => (mat,...args) => put(mat,box(fr,...args),fid);
  const column = (mat,u,v,y,h,r,fid=-1) => put(mat,cyl(...site.P(u,v),y,h,r,r,8),fid);
  const letters = (fr,u,v,y,text,mat,h,fid) => {
    const [x,z] = fr.P(u,v);
    put3DText(LMK,mat,text,x,y,z,...fr.v,h,.105,fid,.095,.047);
  };

  // Continuous backing, runs of glass under projecting sills, expressed ends.
  function bays(fid, face, length, levels, pitch, glass=m.glass, wall=m.white) {
    const b = block(fid,face);
    const n = Math.max(2,Math.round(length/pitch));
    const step = (length-.8)/n;
    for(let j=0;j<levels;j++) {
      const y = 1.12+j*3.45;
      b(glass,0,.055,y,length-.8,2.01,.17);
      b(wall,0,.19,y-.21,length-.52,.17,.43);
    }
    for(let i=0;i<=n;i++) b(wall,(i-n/2)*step,.13,.42,.35,levels*3.45,.32);
  }

  function ridge(fid,u0,u1,v0,v1,y,rise,mat) {
    const fr=at((u0+u1)/2,0,west);
    const {roof,ends}=LK.gable(fr,v0,v1,(u1-u0)/2,y,y+rise,.05);
    put(mat,roof,fid);
    put(m.cream,ends,fid);
    // The light sheets catch the sun as narrow changes of plane, with
    // separate valley gutters rather than one featureless flat material.
    const n=Math.max(1,Math.floor((u1-u0)/2.18));
    for(let j=1;j<n;j++){
      const t=j/n;
      if(Math.abs(t-.5)<.05) continue;
      const u=u0+(u1-u0)*t;
      const h=y+2*(rise+.05)*Math.min(t,1-t);
      slab(m.silver,u-.046,u+.046,v0,v1,h-.033,h+.068,fid);
    }
    slab(m.paver,u0-.068,u0+.068,v0,v1,y-.051,y+.063,fid);
    slab(m.silver,(u0+u1)/2-.11,(u0+u1)/2+.11,v0,v1,y+rise-.005,y+rise+.125,fid);
  }

  function rearWing({fid}) {
    // Neighbouring F plan. Preserve the mapped office identity without
    // asserting that a historic or current tenant has a roof sign.
    slab(m.white,-23.84,-5.74,-118.29,-62.61,-.12,14.03,fid);
    put(m.tile,LK.hip(at(-14.79,-90.45,west),-28.14,28.14,-9.42,9.42,14.02,16.61),fid);
    bays(fid,at(-23.84,-90.45,west),55.12,4,3.63,m.teal,m.cream);
    bays(fid,at(-14.79,-62.61),17.89,4,3.65);
    bays(fid,at(-14.79,-118.29,north),17.86,4,3.7);
    for(const [v0,v1,u] of [[-119.27,-107.99,12.43],[-93.12,-82.89,11.4]]){
      slab(m.cream,-5.75,u,v0,v1,-.11,10.73,fid);
      put(m.tile,LK.hip(site,-6.02,u+.31,v0-.28,v1+.28,10.72,12.63),fid);
      bays(fid,at((u-5.74)/2,v1),u+5.64,3,3.37);
      bays(fid,at((u-5.74)/2,v0,north),u+5.64,3,3.37);
      bays(fid,at(u,(v0+v1)/2,east),v1-v0-.1,3,3.29);
    }
    slab(m.beige,.37,10.22,-104.85,-93.13,-.1,7.33,fid);
    slab(m.paver,.56,10.03,-104.58,-93.19,7.33,7.54,fid);
    slab(m.silver,-26.36,-23.84,-92.13,-83.4,3.38,3.76,fid);
    slab(m.glass,-24.2,-23.82,-89.83,-85.65,.26,3.38,fid);
  }

  function telkom({fid}) {
    // Street pavilion, short recessed link, much lower exchange wing. Keep
    // the red blades & portal on the S. Parman side, not across the rear.
    slab(m.stone,-27,-6,-52.9,-26.7,-.1,1.01,fid);
    slab(m.glass,-27,-6,-52.9,-26.7,1.01,24.75,fid);
    const front=at(-27,-39.8,west);
    const face=block(fid,front);
    for(const [fr,len] of [[front,26.2],[at(-16.5,-26.7),21],[at(-16.5,-52.9,north),21]]) {
      const b=block(fid,fr);
      for(let j=0;j<7;j++) b(m.graphite,0,.11,3.72+j*3.37,len,.52,.32);
      for(let i=-5;i<=5;i++) b(m.silver,i*(len-.5)/10,.085,.64,.17,23.98,.27);
    }
    face(m.white,-10.34,.32,.3,5.32,24.45,.63);
    for(const u of [-4.73,1.42]) column(m.chrome,-27.48,-39.8+u,.29,24.52,.42,fid);
    for(let j=0;j<9;j++) face(m.red,3.63+j*1.04,.46,4.62,.23,19.86,.95);
    face(m.glass,-1.67,.31,.32,5.86,3.55,.44);
    face(m.red,-1.5,1.38,3.86,11.8,1.16,2.96);
    face(m.shadow,-1.5,1.6,3.71,11.53,.15,2.38);
    for(const v of [-46,-36.7]) column(m.chrome,-29.26,v,.27,3.47,.16,fid);
    letters(front,-1.5,2.86,4.07,'PLASA TELKOM',m.glow,.76,fid);
    face(m.white,-2.6,.66,21.55,10.8,2.66,.72);
    letters(front,-2.6,1.02,22.38,'TELKOM INDONESIA',m.graphite,.69,fid);
    slab(m.cream,-27.3,-5.85,-53.2,-26.4,24.75,25.16,fid);
    for(const u of [-27.2,-6]) slab(m.silver,u-.15,u+.15,-53.2,-26.4,25.16,25.83,fid);
    for(const v of [-53,-26.6]) slab(m.red,-27.04,-6.15,v-.14,v+.14,25.16,25.83,fid);
    ridge(fid,-25.95,-9.25,-51.68,-27.94,25.16,.92,m.beige);
    slab(m.graphite,-6.02,-2.95,-51.4,-30.7,-.1,10.84,fid);
    slab(m.teal,-5.96,-3.11,-30.75,-30.6,.42,10.1,fid);
    slab(m.cream,-3,17,-55.8,-29,-.1,13.92,fid);
    slab(m.white,17,47.42,-56.8,-32.2,-.1,11.11,fid);
    slab(m.beige,34.9,46.98,-61.39,-56.8,-.1,10.43,fid);
    bays(fid,at(7,-29),19.88,4,3.25,m.teal);
    bays(fid,at(32.21,-32.2),30.24,3,3.72,m.glass,m.beige);
    bays(fid,at(47.42,-44.5,east),24.37,3,3.55);
    bays(fid,at(7,-55.8,north),19.7,4,4.6,m.glass,m.beige);
    bays(fid,at(-6,-41.8,east),24.8,7,3.5,m.teal);
    slab(m.red,17.02,47.56,-32.89,-31.85,10.43,10.94,fid);
    slab(m.silver,3.5,11.33,-31,-26.84,3.74,4.06,fid);
    for (const u of [4,10.88]) column(m.chrome,u,-27.38,.26,3.52,.12,fid);
    ridge(fid,-2.97,10.1,-55.73,-29.04,13.91,.91,m.beige);
    ridge(fid,10.1,17,-44.5,-29.04,13.91,.57,m.white);
    slab(m.graphite,10.17,16.92,-55.7,-44.55,13.91,14.06,fid);
    ridge(fid,17.1,35,-56.69,-32.25,11.1,.96,m.cream);
    ridge(fid,35,47.4,-56.69,-32.25,11.1,.82,m.beige);
    for(const u of [11.4,13.7,15.91]){
      slab(m.silver,u-.76,u+.76,-54,-51.9,14.06,14.96,fid);
      column(m.graphite,u,-52.95,14.96,.09,.55,fid);
    }

    // The antenna is in the gap behind the exchange, not implanted into
    // the roof. Sloping legs share exact nodes with the diagonal bracing.
    function strut(a,b,r,mat) {
      const d=b.clone().sub(a);
      const c=new THREE.CylinderGeometry(r,r,d.length(),5);
      c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()));
      put(mat,c.translate(...a.clone().lerp(b,.5).toArray()),fid);
    }
    slab(m.stone,-3.3,2.3,-67.8,-62.2,-.1,.71,fid);
    const row=i=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([dx,dz])=>{
      const r=2.25-.217*i;
      return new THREE.Vector3(...site.P3(-.5+r*dx,-65+r*dz,.71+i*8.11));
    });
    for(let i=0;i<8;i++) {
      const lo=row(i), hi=row(i+1), paint=i%2?m.white:m.red;
      for(let j=0;j<4;j++){
        const k=(j+1)%4;
        strut(lo[j],hi[j],.143,paint);
        strut(hi[j],hi[k],.105,paint);
        strut(lo[j],hi[k],.078,paint);
        strut(lo[k],hi[j],.078,paint);
      }
    }
    for (const i of [5,7,8]) column(m.silver,-.5,-65,.51+i*8.11,.27,2.71-.21*i,fid);
    column(m.white,-.5,-65,65.59,5.4,.13,fid);
    column(m.red,-.5,-65,70.99,.49,.21,fid);
  }

  function garuda({fid}) {
    // w1313671178 passes the west hall's north end. w1029592085 and
    // w762932479 form a through service aisle at u=5.7..6.0. The old
    // solid 21m extrusion buried that aisle. Keep the two volumes apart.
    const hall=[[-26.8,21.8],[-5.7,21.8],[-5.7,27.85],[3.15,27.85],[3.15,59.92],[-26.8,59.92]];
    put(m.cream,ext([hall.map(p=>site.P(...p))],-.1,6.72),fid);
    slab(m.stone,-26.96,-26.6,21.8,59.93,.19,.85,fid);
    for(let j=0;j<4;j++) {
      const u=-26.8+j*5.275;
      ridge(fid,u,u+5.275,21.79,59.92,6.71,.5,j%2?m.cream:m.beige);
    }
    ridge(fid,-5.7,3.16,27.82,59.92,6.71,.61,m.cream);
    const frontage=at(-26.8,40.86,west);
    const b=block(fid,frontage);
    b(m.teal,0,.05,1.16,37.5,3.53,.25);
    b(m.graphite,0,.59,4.63,38,.32,1.64);
    b(m.beige,0,.1,5,37.98,1.18,.29);
    for(let j=-5;j<=5;j++) {
      b(m.white,j*3.73,.18,.36,.4,4.23,.51);
      b(m.silver,j*3.73,.21,5.02,.15,1.25,.15);
    }
    b(m.glass,-3,.23,.28,4.61,3.88,.28);
    for(const side of [-1,1]) b(m.silver,-3+side*1.1,.38,.31,.1,3.84,.13);
    for(const v of [21.8,59.92]) {
      const width=v===21.8?20.5:29.6;
      slab(m.teal,-26.47,-26.47+width,v-.13,v+.13,3.63,5.47,fid);
      for(let i=0;i<=width/3.4;i++) slab(m.white,-26.57+i*3.4,-26.27+i*3.4,
        v-.17,v+.17,.3,6.46,fid);
    }

    // The Garuda location is on the narrower eastern arm of No.109.
    slab(m.cream,10.52,20.14,22.7,61.03,-.1,7.2,fid);
    slab(m.beige,10.74,19.88,22.92,60.82,7.2,7.41,fid);
    for(const u of [10.65,20]) slab(m.white,u-.13,u+.13,22.7,61.03,7.2,7.91,fid);
    for(const v of [22.84,60.89]) slab(m.white,10.79,19.86,v-.14,v+.14,7.2,7.91,fid);
    const entry=at(10.52,37,west), e=block(fid,entry);
    e(m.glass,1,.04,.29,28.11,3.48,.23);
    for(const u of [-13,-8,-3,3,8,14]) e(m.beige,u,.24,.29,.42,3.68,.64);
    e(m.red,0,.81,3.74,12.5,1.37,1.92);
    letters(entry,0,1.77,4.04,'GARUDA',m.glow,.85,fid);
    e(m.teal,4,.065,5.47,30,1.1,.17);
    bays(fid,at(20.14,42,east),37.9,2,4.63,m.teal,m.beige);
    for(const v of [29,33,49,53]){
      slab(m.silver,16.2,18.8,v-1,v+1,7.41,8.41,fid);
      column(m.graphite,17.5,v,8.41,.08,.68,fid);
    }
    slab(m.graphite,11.8,14,40,48,7.41,8.19,fid);
  }

  function offices({fid}) {
    // Long Gelong block, not the CAR tower. The photo/plan supports
    // repeated shallow roof strips with a set-back leading bay.
    slab(m.cream,33.82,39.8,24.26,41.68,-.12,12.8,fid);
    bays(fid,at(33.82,32.97,west),17,3,4.4,m.teal,m.beige);
    slab(m.graphite,34.05,39.62,24.51,41.4,12.79,12.91,fid);
    for(let j=0;j<5;j++){
      const u=39.8+9*j, top=[14.45,14.36,14.9,14.45,14.36][j], v=22.99-j*.06;
      slab(j%2?m.white:m.cream,u,u+9,v,41.72,-.12,top,fid);
      ridge(fid,u+.05,u+8.95,v+.06,41.68,top-.01,.78,j%2?m.beige:m.cream);
      const a=at(u+4.5,v,north), b=block(fid,a);
      bays(fid,a,8.86,4,3,m.glass,j%2?m.beige:m.white);
      b(m.silver,0,.84,3.47,8.96,.24,1.9);
      b(m.teal,0,.25,.31,2.21,2.98,.19);
      b(m.beige,-4.29,.26,.32,.35,top-.32,.62);
      b(m.graphite,0,.03,top-.48,8.48,.29,.17);
      bays(fid,at(u+4.5,41.72),8.64,4,3.88,m.teal,m.white);
    }
    bays(fid,at(84.8,32.28,east),18.26,4,4.6);
    slab(m.beige,34.41,39.16,25.2,29.23,12.91,14.08,fid);
    for (const v of [33.8,37.6]) {
      slab(m.silver,35.36,38.2,v-1.4,v+1.4,12.91,13.8,fid);
      column(m.graphite,36.78,v,13.8,.13,.83,fid);
    }
  }

  function carLife({fid}) {
    // No.5–8. Tall left-hand stair/glass blade, lower wing and a planted
    // wall, read from the historical WISMA CAR LIFE street photograph.
    slab(m.white,95.6,104.8,20.6,40.96,-.1,15.63,fid);
    slab(m.cream,104.8,115.69,19.14,41.1,-.1,21.78,fid);
    const front=at(110.24,19.14,north), b=block(fid,front);
    b(m.beige,4.92,.31,.31,1.52,22.25,.93);
    b(m.teal,3.1,.18,4.3,2.34,16.27,.58);
    b(m.beige,-4.81,.2,.29,1.3,21.72,.77);
    b(m.graphite,0,.14,.32,8.34,3.43,.32);
    b(m.beige,0,1.11,3.82,11.65,.47,2.54);
    b(m.white,0,2.34,4.29,11.58,1.05,.24);
    letters(front,0,2.46,4.46,'WISMA CAR LIFE',m.navy,.67,fid);
    for(let j=0;j<5;j++) {
      for(const u of [-2.44,-.59,1.02]) b(m.glass,u,.1,5.54+j*3.08,u===-.59?.86:1.25,1.99,.24);
      b(m.silver,-.92,.49,5.4+j*3.08,5.41,.1,1.14);
    }
    for(const u of [6.75,13.65]) for(let j=0;j<3;j++) b(m.teal,u,-1.4,4.86+j*3.15,1.49,2.29,.48);
    b(m.glass,10.06,-1.35,.53,8.91,2.85,.31);
    b(m.beige,10.06,-.72,3.62,9.41,.3,1.71);
    bays(fid,at(95.6,30.76,west),19.74,4,4.8);
    bays(fid,at(115.69,30.12,east),20.9,6,4.52,m.teal,m.cream);
    bays(fid,at(110.24,41.1),10.48,6,3.47);
    bays(fid,at(100.2,40.96),8.92,4,3);
    slab(m.beige,95.1,104.8,19.56,41.29,15.63,16.09,fid);
    slab(m.white,104.5,116.35,18.03,41.66,21.78,22.26,fid);
    slab(m.beige,106.52,113.51,27.52,39.41,22.26,23.09,fid);
    slab(m.silver,97,100.1,34.06,38.43,16.09,17.41,fid);
  }

  const street=block(-1,site);
  const pad=(mat,h,points)=>put(mat,ext([points.map(p=>site.P(...p))],-.09,h),-1);
  const rect=(mat,h,u0,u1,v0,v1)=>slab(mat,u0,u1,v0,v1,-.08,h,-1);
  function line(mat,x0,z0,x1,z1,y,w,h){
    const fr=at((x0+x1)/2,(z0+z1)/2,Math.atan2(z1-z0,x1-x0));
    put(mat,box(fr,0,0,y,Math.hypot(x1-x0,z1-z0),h,w),-1);
  }
  function tree(x,z,sp,scale,y){
    // Only these avenue trees have observed overhanging crowns; the trunk,
    // buildings, JPO and bus-stop exclusion checks remain in force.
    const arch=z> -17 && z<16.5 && x<92;
    ctx.state.EXTRA_TREES.push([...site.P(x,z),sp,scale,.92,arch ? 4 : 2,y]);
  }
  function hedge(x0,z0,x1,z1,y,width) {
    const n=Math.ceil(Math.hypot(x1-x0,z1-z0)/1.08);
    const yaw=site.ry-Math.atan2(z1-z0,x1-x0);
    for(let i=0;i<n;i++){
      const t=(i+.5)/n;
      const [x,z]=site.P(x0+(x1-x0)*t,z0+(z1-z0)*t);
      const col=i%7===1?[.37,.49,.13]:i%3?[.14,.34,.096]:[.24,.43,.135];
      shrubs.push([x,y,z,yaw,1.25,.48+(i%3)*.08,width,...col,i%7?'shrub':'shrubPucuk']);
    }
  }
  function fence(u0,u1,v) {
    street(m.beige,(u0+u1)/2,v,.27,u1-u0,.49,.35);
    for(const y of [.86,1.79]) street(m.shadow,(u0+u1)/2,v,y,u1-u0,.087,.1);
    const count=Math.ceil((u1-u0)/2.7);
    for(let i=0;i<=count;i++){
      const u=u0+i*(u1-u0)/count;
      street(m.turquoise,u,v,.68,.2,1.35,.21);
      if(i<count) for(let k=1;k<4;k++)street(m.shadow,u+k*(u1-u0)/count/4,v,.75,.05,1.06,.06);
    }
  }
  function sidewalk(u0,v0,u1,v1,side) {
    const offset=side*2.43;
    const z0=v0+offset, z1=v1+offset;
    pad(m.beige,.454,[[u0,z0],[u1,z1],[u1,z1+side*2],[u0,z0+side*2]]);
    line(m.paver,u0,z0,u1,z1,.454,.24,.061);
    line(m.brick,u0,z0+side*1.36,u1,z1+side*1.36,.454,.63,.025);
  }
  function noStop(u,v) {
    const fr=at(u,v,west), b=block(-1,fr);
    column(m.silver,u,v,.28,2.63,.058);
    for(const [mat,d,r] of [[m.red,0,.4],[m.white,.039,.318]]) {
      const geo=new THREE.CylinderGeometry(r,r,.051,20).rotateX(Math.PI/2).rotateY(fr.ry);
      const [x,z]=fr.P(0,d);
      put(mat,geo.translate(x,2.92,z),-1);
    }
    letters(fr,0,.066,2.72,'S',m.graphite,.39,-1);
    const slash=new THREE.BoxGeometry(.71,.076,.047).rotateZ(-.81).rotateY(fr.ry);
    const [x,z]=fr.P(0,.188);
    put(m.red,slash.translate(x,2.92,z),-1);
    b(m.stone,0,0,.25,.29,.36,.29);
  }

  function avenue(){
    // S. Parman: leave the through lane, busway and JPO unaltered.
    // Paint only the lane edge, interrupt the stripe through openings.
    for(const [v0,v1,u0,u1] of [[-31,-5.7,-45.67,-44.91],[-5.7,9.2,-44.91,-44.91],
      [9.2,34.3,-44.91,-44.54],[34.3,63.3,-44.54,-43.83]]) {
      line(m.green,u0,v0,u1,v1,.553,1.14,.013);
      const n=Math.floor((v1-v0)/2.65);
      for(let i=0;i<n;i++){
        const t=(i+.5)/n;
        street(m.white,u0-.47+(u1-u0)*t,v0+(v1-v0)*t,.566,.102,.021,1.23);
      }
    }

    // Tree-lined fabric of Gelong Baru Utara. Walks split at each
    // driveway; the central strip is not a decorative parking island.
    sidewalk(-37,8.64,5.7,6.4,-1);
    sidewalk(5.7,6.4,27.9,5.3,-1);
    sidewalk(27.9,5.3,93.5,-.64,-1);
    sidewalk(-37,8.64,3.14,6.54,1);
    sidewalk(8.28,6.27,24.61,5.45,1);
    sidewalk(31.51,4.96,53,3.02,1);
    sidewalk(59.5,2.44,85.45,.09,1);
    sidewalk(92.5,-.55,101.4,-1.31,1);
    sidewalk(108.6,-1.96,116.4,-2.36,1);
    pad(m.beige,.421,[[-42.7,14.6],[-42.12,12.79],[-40.36,11.42],[-37,11.07],
      [-36.95,13.07],[-39.74,13.46],[-40.52,14.91],[-40.34,30.9],[-42.48,31.04]]);
    line(m.brick,-41.31,14.8,-41.13,30.8,.421,.58,.026);
    for(const [x,z] of [[-42.2,15],[-42.18,17.16],[-41.87,19.36],[-40.05,11.67],[-37.9,11.51],[-36,11.18]]){
      column(m.graphite,x,z,.416,.93,.106);
      column(m.silver,x,z,1.17,.09,.111);
    }
    noStop(-42.07,23.8);
    pad(m.paver,.259,[[-42,-55],[-27,-55],[-26,-26],[17,-27],[17,-32],[48,-32],[55,-35],
      [95,-35],[95,-14],[-37,-11],[-38,-25],[-42,-36]]);
    pad(m.stone,.27,[[-39.3,-52],[-25.95,-52],[-25.95,-26.1],[-37.34,-24.38]]);
    // Mixed-height canopy over the two sides of the avenue. Keep sight
    // lines at the corners, the deep planting behind the retaining wall.
    pad(m.soil,.304,[[-37.5,-16.4],[-19,-16],[31,-17.83],[85,-20.2],[95,-15.3],
      [93,-4.4],[27.7,1.42],[-35,5.1],[-38,2.83]]);
    hedge(-35,3.12,21,.38,.305,1.44);
    hedge(26,.17,64,-3.42,.305,1.61);
    fence(-34.3,-5.8,-15.96);
    fence(-1.4,28.2,-17.1);
    for(const [u,v,sp,s] of [[-34,-5,'angsana',1.32],[-26,-8.1,'mahoni',1.18],
      [-20,-1,'angsana',1.04],[-16,-12,'ketapang_tier',1.04],[-8,-5,'angsana',1.22],
      [1,-8,'mahoni',1.22],[9,-3.2,'ketapang_tier',1.13],[13,-12,'angsana',1.18],
      [20,-5,'mahoni',1.25],[29,-9,'angsana',1.14],[36,-14,'mahoni',1.03],
      [42,-7.9,'angsana',1.18],[50,-8,'mahoni',1.26],[61.5,-12.2,'angsana',1.08],
      [69,-10.1,'angsana',1.19],[78,-12.25,'mahoni',1.08],[86,-13.7,'angsana',1.1]])tree(u,v,sp,s,.304);
    pad(m.soil,.32,[[-40,14],[-37,13],[-1.33,11.24],[-1.16,15.58],[-32,16.54],[-37,21.6],[-37.7,29.9],[-40,30]]);
    hedge(-38.74,15.6,-4,12.62,.32,1.36);
    fence(-31.66,-1.8,16.08);
    for(const [u,v] of [[-38.63,21],[-31,14.86],[-24,14.8],[-15.1,14.47],[-5.12,13.72]]) tree(u,v,'angsana',1.01,.32);
    // Forecourt edge of the rear service wing, with wheel stops and
    // discrete bays off the access lane. Its ends stay open to shunt.
    for(let i=0;i<8;i++) {
      const u=20.1+i*2.8;
      street(m.white,u,-29.21,.259,.093,.023,4.78);
      if(i===7) break;
      street(m.beige,u+1.4,-31.12,.259,1.62,.13,.17);
      if(![1,4,5].includes(i))parkVehicle(ctx,...site.P(u+1.4,-29.23),site.ry+Math.PI/2,.26);
    }
  }

  function motorCourt(){
    pad(m.paver,.253,[[-42.4,36],[-39.6,35],[-39.6,31],[-36.9,20],[-31,17.22],
      [21.88,16],[22,61.94],[-37.61,62.43],[-41.69,59.6]]);
    rect(m.beige,.288,-28.61,-26.77,22.01,59.86);
    rect(m.beige,.286,8.43,10.52,22.48,60);
    // Keep both the turning apron at v=34 and the rear exit at v=63
    // free. A central walk leads to the glazed hall from the bike rows.
    for(const u of [-38.47,-35.91,-30.3]) {
      for(let j=0;j<20;j++){
        const v=39.2+j*1.045;
        street(m.cream,u,v-.51,.253,2.12,.018,.063);
        if((j+(u<-36?2:0))%11===0) continue;
        parkVehicle(ctx,...site.P(u,v),site.ry+(u<-36?Math.PI:0),.254,'moto');
      }
    }
    for(let j=0;j<7;j++)parkVehicle(ctx,...site.P(-30.35,23.87+j*1.04),site.ry,.254,'moto');
    line(m.white,-40.13,37.8,-28.81,37.8,.253,.1,.027);
    rect(m.beige,.401,-42.19,-40.24,37.36,60.85);
    rect(m.soil,.303,21.88,25.41,13.15,58.19);
    hedge(23.63,15,23.75,57,.303,1.7);
    for(const v of [16.15,27.38,41.96,55.13]) tree(23.58,v,'mahoni',.9,.303);
    for(const v of [42.68,57.3])tree(-41.28,v,'ketapang_tier',.86,.401);
    for(const u of [11,19.28]) tree(u,12.85,'angsana',.93,.302);
    rect(m.soil,.302,9.96,20.78,10.63,15.81);
    hedge(10.6,14.38,20,14.38,.302,1.25);
    line(m.beige,25.06,11.6,26.62,60,.03,1.38,.382);
  }

  function eastFrontage(){
    pad(m.paver,.277,[[30.61,9.2],[54,7.08],[54,4.46],[59.1,4.46],[59.1,6.62],
      [86.1,4.2],[86.1,1.98],[92.1,1.38],[92.1,3.67],[101.7,2.93],[101.7,.58],
      [108.34,-.17],[108.34,2.18],[116.1,1.39],[116.1,19.61],[94.1,19.65],
      [94.1,41.49],[85.14,41.7],[84.55,23.57],[39.8,23.6],[39.77,24.7],[31.53,24.78]]);
    line(m.beige,30.7,9.1,31.67,61,.09,1.26,.344);
    // Narrow planted frontage, two breaks for arrivals and an unbuilt
    // side yard at u=85..95. No unsupported commercial billboard.
    for(const [u0,v0,u1,v1] of [[33,10.15,51,8.43],[61.5,7.72,84,5.75],[93.6,4.92,100.9,4.25],[109.5,3.94,116,3.46]]){
      line(m.beige,u0,v0,u1,v1,.277,2.16,.34);
      line(m.soil,u0+.06,v0,u1-.06,v1,.617,1.84,.06);
      hedge(u0+.41,v0,u1-.41,v1,.678,1.18);
      const n=Math.ceil((u1-u0)/8);
      for(let j=0;j<n;j++){
        const t=(j+.5)/n;
        tree(u0+t*(u1-u0),v0+t*(v1-v0),'mahoni',j%2?.88:1.1,.678);
      }
    }
    for(const [u,n] of [[34.6,6],[62.4,7],[95.7,2],[109,2]]) {
      for(let j=0;j<=n;j++){
        const v=u>90?13.17:17.31, x=u+j*2.72;
        street(m.cream,x,v,.277,.094,.022,5.11);
        if(j<n&&j%4!==1)parkVehicle(ctx,...site.P(x+1.36,v),site.ry-Math.PI/2,.279);
      }
    }
    for(const u of [41.4,54.8,66.5,78.3]) street(m.beige,u,20.93,.277,7.04,.081,1.89);
    for(const u of [97.37,111.7])street(m.beige,u,17.47,.277,u>110?8.38:4.87,.082,2.21);
    for(const v of [23,30,37])tree(89.67,v,'angsana',.91,.313);
    rect(m.soil,.313,88.06,91.59,21.2,39.75);
  }

  function tennis() {
    // Same two courts as the earlier zone pass, reoriented down the
    // S. Parman axis instead of floating across the neighbouring lane.
    rect(m.green,.226,-45.75,-9.73,-166.92,-132.91);
    const courtV=-149.91;
    for(const x of [-36.52,-18.81]){
      const b=block(-1,at(x,courtV));
      b(m.blue,0,0,.226,10.98,.048,23.78);
      for(const du of [-5.47,-4.12,4.12,5.47]) b(m.white,du,0,.274,.088,.023,23.78);
      for(const dv of [-11.85,-6.4,6.4,11.85]) b(m.white,0,dv,.274,Math.abs(dv)>9?10.83:8.21,.027,.09);
      b(m.white,0,0,.274,.093,.02,12.7);
      b(m.graphite,0,0,.274,11.87,.78,.074);
      b(m.white,0,0,1.054,11.9,.08,.078);
      for(const dx of [-5.92,5.92])column(m.graphite,x+dx,courtV,.226,1.02,.092);
    }
    for(const v of [-166.44,-133.27]){
      for(let i=0;i<9;i++)column(m.green,-45.31+i*4.39,v,.226,3.63,.092);
      street(m.green,-27.75,v,3.77,35.15,.086,.12);
    }
    for(const u of [-45.31,-10.19]){
      for(const v of [-161.44,-156.37,-151.2,-145.88,-139.1])column(m.green,u,v,.226,3.63,.092);
      street(m.green,u,courtV,3.77,.11,.094,33.16);
    }
    for(const v of [-163.6,-156.45,-148.12,-139.8])tree(-47.43,v,'mahoni',1.01,.14);
    rect(m.paver,.259,-35.9,-6.84,-132.89,-129.39);
    pad(m.paver,.272,[[-31.47,-128.92],[-25.57,-128.92],[-25.57,-56.14],
      [-31.47,-56.14],[-31.47,-67],[-33.73,-67],[-33.73,-111.51],[-31.47,-111.51]]);
    for(const v of [-113,-103.1,-94.6,-82.31,-71.1])tree(-27.05,v,'mahoni',.93,.272);
    for(let j=0;j<7;j++) {
      const v=-107.82+j*2.78;
      street(m.white,-30.36,v,.272,5.14,.018,.091);
      if(j<6 && j!==2)parkVehicle(ctx,...site.P(-30.36,v+1.42),site.ry,.273);
    }
  }

  return { rearWing, telkom, garuda, offices, carLife, tennis, avenue, motorCourt, eastFrontage };
}

