import { rectsWithHoles } from './komdigi-site-plan.js';
import * as THREE from 'three';
import { kit, planter, buildPullmanCourtyard, table } from './thamrin-hotel-passes.js';
import { put3DText, measure3DText } from './text-3d.js';

// Thamrin 59. West is -X; north is -Z. Fit the two eras separately, not an
// OBB around the entire podium. Sources & inferred dimensions: docs/research/pullman-thamrin.md.
const LOBBY = 11.55, HOTEL = 44.7;
const FRONT = Math.atan2(82.5, 1.5);
const SIDES = [-1, 1];
export const PULLMAN_PALMS = [[-457.7,1044],[-456.95,1052],[-456.1,1062],
  [-455.2,1072],[-454.3,1082],[-453.5,1091],[-452.9,1098]];

// One contiguous reveal per room bay, no superimposed horizontal and
// vertical strips. Local +v points into the building and ends at glazing.
function roomWall(ctx,fid,mat,f,w,h,rows,cols,paneW,sill,paneH,depth) {
  const rect=(x,y,l,d)=>new THREE.Shape([
    new THREE.Vector2(x,y),new THREE.Vector2(x+l,y),
    new THREE.Vector2(x+l,y+d),new THREE.Vector2(x,y+d)]);
  const wall=rect(0,0,w,h);
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++)
    wall.holes.push(rect((i+.5)*w/cols-paneW*.5,j*h/rows+sill,paneW,paneH));
  const g=new THREE.ExtrudeGeometry(wall,{depth,bevelEnabled:false});
  ctx.LMK.put(mat,g.rotateY(f.ry).translate(f.cx,LOBBY,f.cz),fid);
}

function podium(ctx,b,k,m) {
  const { ext, safeInset, edges } = ctx.LK;
  const pour = (mat,r,y,h) => ctx.LMK.put(mat,ext([r],y,h),b.fid);
  const { ring } = b, glass = safeInset(ring,.62);
  pour(m.paving, ring, -.15,.21);
  pour(m.glass, glass, .21,10.6);
  pour(m.stone, ring, 10.6,LOBBY-.1);
  pour(m.roof, safeInset(ring,.31), LOBBY-.1, LOBBY);
  // Two-storey curtain wall. Deck aligns to Wisma's elevated glass link at
  // the south edge (-440.5..-433.5,1111.5); the cross-drive stays open.
  for (const {l,fr} of edges(ring,6)) {
    const n = Math.ceil(l/4.8);
    for (let i=0;i<n;i++) {
      const u=(i+.5)*l/n;
      k.box(m.stone,fr,u,0,.2,.25,10.4,.34);
    }
  }
  const f=k.frame(-441.25,1070.25,FRONT);
  k.box(m.metal,f,0,-.36,5.14,82.3,.30,.53);
  k.box(m.metal,f,0,-.48,8.23,82.1,.095,.33);
  k.box(m.metal,f,0,-.47,3.36,82.1,.095,.20);
  k.box(m.metal,f,0,.01,11.1,82.4,.10,.11);
  for(let j=-17;j<=17;j++)k.box(m.metal,f,j*2.30,-.565,.31,.073,10.18,.146);
  // The north shoulder in the operator view steps down into the original lobby.
  const nf=k.frame(-429.2,1027.8,0);
  k.box(m.glass,nf,.32,0,.11,22.44,10.42,2.57);
  k.box(m.stone,nf,.25,0,10.53,22.97,.98,2.04);
  k.box(m.glass,nf,-6.6,.14,11.51,11.72,3.24,2.55);
  k.box(m.stone,nf,-6.6,.14,14.75,12.15,.48,2.96);
  for(let i=-2;i<=2;i++)k.box(m.metal,nf,-6.6+2.1*i,1.42,11.55,.075,3.2,.13);
  // Low rectangular roof behind the slab. Avoid a made-up guest terrace on
  // this back-of-house roof: model parapets, set-back screened plant and vents.
  const rear=k.frame(-388,1072,Math.atan2(64.5,1));
  k.box(m.tile,rear,0,0,11.55,61.9,.30,16.2);
  for(const s of SIDES) {
    k.box(m.stone,rear,0,s*8.04,11.85,61.9,.54,.18);
    k.box(m.stone,rear,s*30.86,0,11.85,.18,.54,15.9);
    k.box(m.metal,rear,s*23,1.3,11.85,10.7,1.07,5.2);
    for(let i=-1;i<=1;i++){
      k.cyl(m.dark,rear,s*23+3.33*i,1.3,12.92,.18,1.25);
      k.cyl(m.metal,rear,s*23+3.33*i,1.3,13.1,.09,.72);
    }
  }
}

function originalSlab(ctx,b,k,m) {
  const f=k.frame(-425.6,1069.7,FRONT);
  const n=21, span=75.8, depth=19.6, row=(HOTEL-LOBBY)/9;
  k.box(m.glass,f,0,0,LOBBY,span-.12,HOTEL-LOBBY,depth-1.12);
  for (const s of SIDES) {
    // Recessed glazing behind solid punched walls, not continuous office ribbons.
    const [x,z]=f.P(s*span*.5,s*9.8);
    roomWall(ctx,b.fid,m.stone,k.frame(x,z,f.a+(s>0?Math.PI:0)),
      span,HOTEL-LOBBY,9,n,1.93,1.25,1.49,.56);
    for (let j=0;j<9;j++) {
      const y=LOBBY+j*row;
      // Triplets on the original wing only. Deepest blade forms a lintel.
      for (let i=0;i<3;i++)
        k.box(i===0?m.stone:m.metal,f,0,s*10.21,y+2.78+i*.255,span+.08,.101,.91);
    }
    // Projecting stair cheeks and slim recessed joints on both ends.
    k.box(m.tile,f,s*38.65,0,LOBBY,1.62,HOTEL-LOBBY+1.28,depth+.76);
    k.box(m.stone,f,s*39.55,-2.29,LOBBY+.09,.18,HOTEL-LOBBY+.89,14.32);
    k.box(m.glass,f,s*39.48,5.4,LOBBY+.6,.13,HOTEL-LOBBY-.7,.83);
    k.box(m.metal,f,0,s*9.66,HOTEL,span,.79,.28);
  }
  k.box(m.roof,f,0,0,HOTEL,span,.12,18.95);
  // Screened services sit *behind* the freestanding sign in the west photo.
  k.box(m.tile,f,-.9,-1.1,HOTEL+.12,43,1.15,7.2);
  for (const [u,w] of [[-14,12.4],[1.5,13.5],[15,6.75]]) {
    k.box(m.metal,f,u,-1.1,HOTEL+1.27,w,1.22,5.88);
    k.box(m.paving,f,u,-1.1,HOTEL+2.49,w-.57,.09,5.34);
    for (let i=0;i<4;i++) k.box(m.stone,f,u,-3.1+1.27*i,HOTEL+2.58,w-.46,.12,.23);
  }
  for (let i=0;i<10;i++)k.box(m.metal,f,19+i*1.89,7.4,HOTEL+.12,.082,1.59,.09);
  k.box(m.metal,f,27.5,7.4,HOTEL+1.7,17.09,.082,.09);

  const h=2.28, track=.115, w=measure3DText('pullman',h,track);
  for(let i=-2;i<=2;i++)k.box(m.dark,f,i*w*.24,9.57,HOTEL+.73,.12,1.28,.13);
  k.box(m.dark,f,0,9.57,HOTEL+1.73,w,.25,.19);
  const [x,z]=f.P(0,9.73);
  put3DText(ctx.LMK,m.letters,'pullman',x,HOTEL+1.91,z,...f.v,h,.22,b.fid,track,.17);
}

function arrival(ctx,b,k,m) {
  const f=k.frame(-441.25,1070.25,FRONT);
  const world=k.frame(0,0,0);
  const pour=(mat,r,a,h)=>ctx.LMK.put(mat,ctx.LK.ext([r],a,h),b.fid);
  // A branch off w452675874, NOT an overlay over the through road. Both ends
  // reach the eastern edge of that lane. The curb breaks beside the entrance.
  pour(m.paving,[[-464.42,1035.5],[-457,1035.5],[-449,1043.4],[-444.1,1051.3],
    [-443,1094.7],[-448.8,1106.1],[-454.1,1109.9],[-458.65,1109.95],
    [-459.06,1104.7],[-455.8,1104.6],[-452.3,1101.3],[-449.2,1093.9],
    [-450,1052.7],[-453.6,1047.6],[-459.1,1041],[-463.94,1041]],-.15,.115);
  k.box(m.tile,f,0,1.55,-.07,82.46,.27,3.05);
  k.box(m.stone,f,0,3.06,.20,81.91,.04,.135);
  for (let j=-9;j<=9;j++)k.box(m.metal,f,j*4.2,1.53,.20,.04,.043,2.78);
  for (const s of SIDES) {
    k.box(m.dark,f,5.8+s*4.46,-.14,.21,.46,4.08,.97);
    k.box(m.glass,f,5.8+s*2.06,-.1,.29,4.12,3.45,1.06);
    k.box(m.metal,f,5.8+s*.53,.37,.83,.073,1.47,.12);
    k.box(m.light,f,5.8+s*2.06,.45,3.59,4.06,.085,.13);
    for(const u of [5.8+s*10.7,5.8+s*14.8]) {
      k.cyl(m.stone,f,u,9.55,.115,5.22,.215);
      k.cyl(m.metal,f,u,9.55,.115,.35,.336);
    }
  }
  k.box(m.metal,f,5.8,5.08,5.32,32,.41,11.33);
  k.box(m.stone,f,5.8,10.82,5.24,32.1,.54,.15);
  k.box(m.glass,f,5.8,5.1,5.73,17.8,.36,6.51);
  for (const s of SIDES) k.box(m.stone,f,5.8,5.1+s*3.32,5.78,17.85,.42,.14);
  for(let i=-4;i<=4;i++)k.box(m.metal,f,5.8+i*2.2,5.1,6.09,.072,.045,6.64);
  for(const i of [-1,0,1]) {
    const u=12.84+i*2.85,h=i?10.6:12.23;
    k.cyl(m.metal,f,u,11.9,.09,h,.083);
    k.cyl(m.stone,f,u,11.9,-.15,.7,.27);
    k.box(i?m.dark:m.red,f,u-.97,11.9,h-1.0,1.96,.66,.062);
    k.box(i?m.dark:m.stone,f,u-.97,11.9,h-1.65,1.96,.65,.062);
  }
  // Slender native palms and clipped hedge on the narrow island between drives.
  const verge=k.frame(-455.31,1071,Math.atan2(55,4.9));
  for(const [u,w] of [[-18.7,18.6],[-2,14.8],[17.9,19.1]])
    planter(ctx,k,m.paving,m.leaf,verge,u,0,-.06,w,1.43,.64);
  // Enforce both stages: a generic palace palm used to come through the
  // skylight. Leave pockets only over actual beds for native wind instances.
  (ctx.CUSTOM_NO_TREE_RECTS??=[]).push(...rectsWithHoles(
    [-458.95,-440.2,1033,1110.8],PULLMAN_PALMS,.57));
  for (const [x,z] of PULLMAN_PALMS)
    (ctx.state.EXTRA_TREES??=[]).push([x,z,'palem',1.08+.075*Math.sin(z),.76,2,.58]);
  for (const z of [1032.5,1101.3]) {
    planter(ctx,k,m.tile,m.leaf,world,z<1050?-448.75:-445.7,z,-.019,3.1,1.35,.47);
  }
}

export function buildPullmanMain(ctx,b,m) {
  const k=kit(ctx,b.fid);
  podium(ctx,b,k,m);
  originalSlab(ctx,b,k,m);
  arrival(ctx,b,k,m);
  buildPullmanCourtyard(ctx,b,m);
  const ft=ctx.FT[b.fid];
  if(ft)Object.assign(ft,{top:48.9,hTxt:'44,7 m · 11 plantas',
    hSrc:'Pullman Jakarta Indonesia, gedung asli (1972). Lobi kaca terhubung ke Wisma Nusantara. Kolam Fit & Spa di dek lantai 2, sisi halaman.'});
}

// 2003 Pullman Tower. This is the north stair-stepped HOTEL on w120691255.
// Plaza Permata was the old name of Plaza Bank Index, on w120691348.
// These control points split the lower glazed link off the hotel footprint.
const TOWER = [[-464.5,985],[-430,985.5],[-430.5,1000],[-417,1000],[-417,1027],
  [-429.8,1027],[-429.8,1012],[-457.5,1012],[-457.5,1003.5],[-460.5,1003.5],
  [-460.5,995],[-464.5,995]];
const UNA_Y=58.55;
export const UNA_TERRACE = {x:-444.8,z:1007.53,w:24.54,d:8.24};
export const PULLMAN_ROOF_PLANT = [[-423.4,1007,7.6,9.5],[-423.4,1020,7.6,8.9]];

function northRooms(ctx,b,k,m) {
  const {ext,safeInset,edges}=ctx.LK;
  const put=(mat,ring,y,h)=>ctx.LMK.put(mat,ext([ring],y,h),b.fid);
  put(m.paving,b.ring,-.15,.22);
  put(m.glass,safeInset(b.ring,.54),.22,10.6);
  put(m.stone,b.ring,10.6,LOBBY-.1);
  put(m.roof,safeInset(b.ring,.35),LOBBY-.10,LOBBY);
  put(m.glass,safeInset(TOWER,.5),LOBBY,UNA_Y);
  const height=UNA_Y-LOBBY, fh=height/11;
  // Read each vertical face independently: west bays are 2 + 2 + 2,
  // short returns are solid and the south cheek has a single louvre slot.
  for(const {a,b:end,fr,l} of edges(TOWER)) {
    const east=a[0]===-417&&end[0]===-417;
    const west=a[0]<-450&&a[0]===end[0];
    const south=a[1]===1012&&end[1]===1012;
    const north=a[1]===985&&end[1]===985.5;
    const count=west?2:(north?7:east?6:0);
    if(south) {
      const slot=12.12, half=.83; // measured from east to west
      k.box(m.stone,fr,(slot-half)/2,.22,LOBBY,slot-half,height,.50);
      k.box(m.stone,fr,(l+slot+half)/2-.24,.22,LOBBY,l-slot-half-.48,height,.50);
      for(let i=0;i<11;i++) {
        k.box(m.stone,fr,slot,.22,LOBBY+i*fh,2*half,1.84,.50);
        for(let j=0;j<5;j++)k.box(m.metal,fr,slot,.08,LOBBY+i*fh+2.1+j*.46,1.65,.111,.31);
      }
    } else if (count) {
      const trim = north||east ? .5 : 0;
      const [x,z]=fr.P(trim,0), width=l-2*trim;
      roomWall(ctx,b.fid,m.stone,k.frame(x,z,fr.a),
        width,height,11,count,width/count*(west ? .56 : .48),1.09,2.07,.50);
      for(let i=0;i<11;i++) {
        const y=LOBBY+i*fh;
        k.box(m.stone,fr,l/2,-.36,y+(north?3.24:3.28),l+.43,.18,.74);
        k.box(m.metal,fr,l/2,-.24,y+3.59,l-.06,.073,.52);
      }
      if(west) {
        for(const u of [.42,l/2,l-.42]){
          k.box(m.stone,fr,u,.26,.22,.83,3.93,.55);
          k.box(m.stone,fr,u,.26,6.05,.83,4.55,.55);
        }
        k.box(m.stone,fr,l/2,.27,4.15,l,1.9,.55);
      }
    } else {
      const clip=end[0]===-429.8&&end[1]===1027||a[1]===995||a[1]===1003.5;
      k.box(m.stone,fr,l/2-(clip ? .25 : 0),.25,LOBBY,l-(clip ? .50 : 0),height,.50);
    }
  }
  const f=k.frame(0,0,0);
  k.box(m.dark,f,-450.65,1012.16,53.47,12.4,4.32,.39);
  put3DText(ctx.LMK,m.letters,'pullman',-450.65,55.09,1012.39,0,1,1.90,.16,b.fid,.09,.12);
  put3DText(ctx.LMK,m.letters,'HOTELS',-450.65,54.15,1012.39,0,1,.52,.095,b.fid,.88,.12);
  // The glazing appears to continue through the bend into the 1972 wing.
  for(const z of [1012.2,1016.9,1021.6,1026.3])
    k.cyl(m.stone,f,-443.05,z,.12,10.48,.18);
  k.box(m.metal,f,-443,1019.5,5.14,.32,.36,15);
  k.box(m.tile,f,-449.45,1020.05,-.13,12.89,.3,16.1);
  k.box(m.stone,f,-447.1,1019.57,5.23,9.44,.41,11.51);
  k.box(m.glass,f,-447.1,1019.57,5.64,7.45,.17,8.45);
  for(const z of [1014.48,1024.64]) k.cyl(m.stone,f,-451.45,z,.17,5.06,.18);
  planter(ctx,k,m.paving,m.leaf,f,-458.5,1019.4,-.13,1.62,14,.57);
  (ctx.CUSTOM_NO_TREE_RECTS??=[]).push([-457.2,-442.9,1012,1032.9]);
  for(const z of [1015.4,1023.25])
    (ctx.state.EXTRA_TREES??=[]).push([-458.5,z,'palem',.92,.76,2,.44]);
}

function buildUna(ctx,b,k,m) {
  const f=k.frame(0,0,0),y=UNA_Y;
  const roof=(mat,ring,y0,h)=>ctx.LMK.put(mat,ctx.LK.ext([ring],y0,y0+h),b.fid);
  roof(m.tile,TOWER,y,.32);
  const D=y+.32,t=UNA_TERRACE;
  k.box(m.deck,f,t.x,t.z,D,t.w,.13,t.d);
  // PT LV15: a long rectangular outdoor deck off a dogleg indoor space;
  // the east service elbow is separate. Absolute orientation is inferred.
  const inner=[[-460.2,995.15],[-440.18,995.15],[-440.18,1003.41],[-460.2,1003.41]];
  roof(m.glass,inner,D,5.82);
  for(let i=0;i<10;i++)
    k.box(m.stone,f,-460+i*2.18,1003.42,D,.10,5.82,.175);
  k.box(m.glass,f,-447.45,990.35,D,33.67,2.53,9.59);
  k.box(m.stone,f,-447.45,990.35,D+2.53,33.67,7.36,9.59);
  k.box(m.roof,f,-447.45,990.35,D+9.89,32.58,.14,8.4);

  // Three different roof heights retain the stepped silhouette and the
  // long open slot beneath the lower projecting canopy facing the roundabout.
  k.box(m.stone,f,-445.55,999.35,D+5.82,32.2,.43,8.36);
  k.box(m.stone,f,-443.6,1007.78,D+3.88,30.4,.39,8.74);
  for(const x of [-456.73,-448.6,-440.2,-432.9]) {
    k.box(m.stone,f,x,1011.25,D+.13,.29,3.75,.34);
    k.box(m.metal,f,x,1003.82,D+.13,.19,3.75,.28);
  }
  for (const x of [-459.74,-440.6])k.box(m.stone,f,x,1003.71,D,.24,5.82,.32);
  k.box(m.dark,f,t.x,1011.4,D+.13,t.w-.56,1.04,.27);
  k.box(m.light,f,t.x,1011.56,D+1.07,t.w,.067,.105);
  k.box(m.stone,f,-457,1007.5,D+.13,.29,1.10,8.36);
  k.box(m.stone,f,-432.64,1007.5,D+.13,.29,1.10,8.36);
  for(const x of [-453.6,-446.35,-437.95])
    planter(ctx,k,m.dark,m.leaf,f,x,1010.97,D+.13,5.79,.56,.48);
  for(const x of [-454.2,-451.5,-448.8,-443.1,-440.4,-437.7])
    table(k,m.dark,m.deck,f,x,1007.94,D+.13);
  k.box(m.dark,f,-435.2,1006.4,D+.13,1.06,1.13,5.47);
  k.box(m.deck,f,-435.2,1006.4,D+1.26,1.34,.095,5.72);
  // Screened eastern roof. Keep machinery outside the lounge and off ledges.
  for(const [x,z,w,d] of PULLMAN_ROOF_PLANT) {
    k.box(m.metal,f,x,z,D,w,2.58,d);
    k.box(m.roof,f,x,z,D+2.58,w-.62,.18,d-.62);
    for(const s of SIDES) {
      k.cyl(m.metal,f,x,z+s*2.1,D+2.76,.34,1.57);
      k.cyl(m.dark,f,x,z+s*2.1,D+3.1,.1,1.15);
    }
  }
}

export function buildPullmanTower(ctx,b,m) {
  const k=kit(ctx,b.fid);
  northRooms(ctx,b,k,m);
  buildUna(ctx,b,k,m);
  const ft=ctx.FT[b.fid];
  if(ft)Object.assign(ft,{top:68.9,hTxt:'68,9 m · 14 plantas · UNA L15',
    hSrc:'Pullman Tower, sayap utara 2003 (Tange Associates). Hotel menamai teras atap UNA lantai 15. Tata letak dek disesuaikan dengan denah hotel.'});
}
