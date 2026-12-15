/* The Gunawarman: street OSM tangent + photo-based service pavilion and courtyard.
   Local u points south, v west. Measurements under tree cover are approximate.
   See docs/research/gunawarman-hotel-grounds.md. */
import * as THREE from 'three';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { PLINTH_EMBED_Y, tubeBetween } from '../arch/tectonic-kernel.js';
import { put3DText } from './text-3d.js';

const owner = 'w124080185';

export function buildHotelGrounds(ctx,LMK,LK,M,fid,S,fr,sF,grade,planting) {
  const { box, cyl } = LK;
  const rect = F => (mat,u,v,y,w,h,d,role) =>
    LMK.put(mat,box(F,u,v,y,w,h,d),fid,{owner,role});
  const piece = rect(sF), side = rect(fr);
  const base = PLINTH_EMBED_Y, h = grade-base;
  // The existing 6.6 m street cut is offset to the south of the entrance.
  // Keep the service turn clear; do not paint speculative parking bays.
  const edge = 8.663, drive = S.driveU;
  const pave = (a,b,v0,v1,role='apron') =>
    piece(M.paver || M.stoneDark,(a+b)/2,(v0+v1)/2,base,b-a,h,v1-v0,role);
  pave(-27.4,drive-3.3,.15,7.46);
  pave(drive-3.3,drive+3.3,.15,edge,'forecourt');
  pave(drive+3.3,18.5,.15,7.46);
  for (const [a,b] of [[-27.4,drive-3.3],[drive+3.3,18.5]]) {
    piece(M.stone,(a+b)/2,7.35,grade-.03,b-a,.058,.19,'edging');
  }
  piece(M.steel,drive,edge-.48,grade-.025,6.38,.061,.19,'drain');
  registerParcelExclusion(ctx,...sF.P(drive,edge/2),4.4,edge/2,sF.a,'gunawarman-hotel-entry');

  // Low red brick pavilion to the left of the guest stair, facing the apron.
  side(M.stoneDark,-24,4.6,base,6.8,h,6.1,'apron');
  side(M.brick,-24,5.25,grade,4.8,3.1,4.62,'pavilion');
  side(M.stone,-24,5.25,grade+3.1,5.17,.31,5,'pavilion-cap');
  side(M.roof,-24,5.25,grade+3.41,4.8,.1,4.6,'pavilion-roof');
  for (const u of [-26.33,-21.67]) {
    for (const v of [3.1,7.4]) side(M.stone,u,v,grade,.36,3.1,.36,'quoin');
  }
  for (const du of [-.39,0,.39]) {
    side(M.glass,-24+du,7.58,grade+.93,.345,1.43,.13,'pavilion-light');
    side(M.glass,-21.57,6.02+du,grade+.93,.13,1.43,.345,'pavilion-light');
  }
  side(M.wood,-21.57,4.12,grade,.17,2.32,1.24,'pavilion-door');
  if (ctx.WORLD_ANCHORS) {
    const parked = ctx.WORLD_ANCHORS.parkedVehicles ||= [];
    for (const u of [-25.36,-24.09]) {
      const [x,z] = sF.P(u,1.77);
      if (!parked.some(p=>Math.hypot(p.x-x,p.z-z)<1.12))
        parked.push({x,z,y:grade,yaw:sF.ry+Math.PI/2,kind:'moto',r:.09,g:.11,b:.13});
    }
  }
  piece(M.wood,-19.35,2.96,grade,.81,1.06,.6,'valet');
  piece(M.metal,-19.35,2.96,grade+1.06,.95,.08,.74,'counter');
  piece(M.gold,-19.35,3.27,grade+.72,.48,.15,.038,'plate');

  // Black backlit tenant directory, not an invented freestanding billboard.
  piece(M.stoneDark,11.3,6.2,grade,1.82,.29,.67,'sign-foot');
  piece(M.steel,11.3,6.2,grade+.29,1.63,4.74,.35,'directory');
  const [tx,tz] = sF.P(11.3,6.375);
  for (const [word,y,size] of [['G',4.06,.55],['GUNAWARMAN',3.64,.133],['SOFIA',2.89,.26],['KITTE',2.21,.27],['&SONS',1.55,.25],['CSABA',.91,.224]]) {
    put3DText(LMK,M.gold,word,tx,grade+y,tz,...sF.v,size,.046,fid,.11,.025);
  }

  // Southern service seam. The paving now joins the apron instead of ending
  // in an inaccessible grass patch near the corner of the street block.
  side(M.stoneDark,20.85,-10,base,4.7,h,25,'service');
  side(M.stoneDark,17.5,-15,base,2,h,15,'service');
  side(M.stoneDark,20.85,8.73,base,4.7,h,12.46,'passage');
  side(M.stone,23.12,-7,base,.19,1.16,31,'kerb');
  side(M.steel,22.42,-8,grade-.04,.14,.095,29,'drain');
  side(M.stone,19.94,-26.14,base,6.54,3.75,7.22,'annex');
  side(M.wood,19.94,-22.48,grade,3.9,2.45,.16,'annex-door');
  side(M.roof,19.94,-26.04,3.58,6.81,.29,7.73,'low-roof');
  for(let j=0;j<6;j++) side(M.metal,17.25+j*1.07,-26.04,3.85,.083,.092,7.69,'standing-seam');

  // Narrow pale margins at the north and rear. Mature canopy, not parking,
  // occupies the triangle below Belitung I and behind the hotel on Belitung II.
  side(M.stone,-19.55,.075,base,2.1,h,15.15,'side-walk');
  side(M.stone,-18.55,-8.46,base,4.1,h,1.92,'side-walk');
  side(M.stone,-17.53,-19.71,base,2.06,h,20.58,'side-walk');
  side(M.stone,2.32,-30.83,base,41.76,h,1.66,'rear-walk');
  if (!ctx.ROADS.some(rd=>rd.r?.id==='w652015785') ||
      !ctx.ROADS.some(rd=>rd.r?.id==='w756604723')) return;
  const trees = ctx.state && (ctx.state.EXTRA_TREES ||= []);
  for (const [u,v,s,scale] of [[-33,6.5,7,.9],[-30,-4,11,.82],[-25,-13,0,.89],[-21.5,-20.5,7,.77],
      [-9,-41,7,.86],[-2,-44,11,.75],[9,-46,7,.71],[21,-44,11,.7]]) {
    const [x,z]=fr.P(u,v);
    if (trees && !trees.some(t=>t && Math.hypot(x-t[0],z-t[1])<3.6))
      trees.push([x,z,s,scale,.55,2,.09]);
  }
  for (const [u,v,du,dv,n] of [[-21.8,-10.1,.28,-1.1,10],[-16,-33.4,1.09,-.35,9],[-28.8,6.4,-.12,-1.1,5]]) {
    for (let k=0;k<n;k++) {
      const [x,z] = fr.P(u+du*k,v+dv*k);
      planting.push([x,.46,z,S.ang,1.1,1+.2*(k%3),1.3,.16,.32,.12,'shrub']);
    }
  }
}

export function buildSofiaCourt(LMK,LK,M,fid,fr,grade,mid,S) {
  const {box,cyl} = LK;
  const rect = (mat,u,v,y,w,h,d,role) => LMK.put(mat,box(fr,u,v,y,w,h,d),fid,{owner,role});
  for (const d of [-1,1]) {
    rect(M.stone,2.01*d,S.main.v0-.3,grade,3.13,S.yGF-grade,.6,'court-landing');
    rect(M.stone,2.01*d,S.main.v0-.8,grade,3.13,(S.yGF-grade)/2,.4,'court-step');
  }
  const floor=grade+.06;
  for (const u of [-3.25,3.25]) for (const v of [mid-2.25,mid+2.25]) {
    const [x,z] = fr.P(u,v);
    LMK.put(M.steel,cyl(x,z,floor,.72,.24,.08,8),fid,{owner,role:'table-leg'});
    LMK.put(M.paving,cyl(x,z,floor+.72,.06,.56,.56,12),fid,{owner,role:'bistro'});
    for (const d of [-1,1]) {
      for (const du of [-.219,.219]) rect(M.wood,u+du,v+d*.95,floor,.052,.39,.46,'chair-base');
      rect(M.leaf || M.stone,u,v+d*.95,floor+.39,.56,.12,.52,'chair-seat');
      rect(M.wood,u,v+d*1.18,floor+.48,.57,.5,.085,'chair-back');
    }
  }

  // The hotel's photographed external iron stair. Pack all wedges into one
  // geometry; each revolution ends on a bridge at the actual street-block sill.
  const u=-6.23, v=-10.92, radius=1.1, levels=[grade,S.yUp,S.yUp+S.floorH];
  const turn = (a,r,y)=>fr.P3(u+Math.sin(a)*r,v+Math.cos(a)*r,y);
  const metal = (g,role)=>LMK.put(M.steel,g,fid,{owner,role});
  metal(cyl(...fr.P(u,v),grade,levels.at(-1)+1-grade,.113,.113,10),'stair-mast');
  const wedges=[];
  for (let floor=1;floor<levels.length;floor++) {
    const y=levels[floor], low=levels[floor-1], steps=Math.ceil((y-low)/.21);
    const angle=i=>2*Math.PI*i/steps;
    const top=i=>low+(y-low)*i/steps;
    for (let i=0;i<steps;i++) {
      const h=top(i+1)-.042;
      const tread=dh=>[turn(angle(i),.09,h+dh),turn(angle(i),radius,h+dh),
        turn(angle(i+1),radius,h+dh),turn(angle(i+1),.09,h+dh)];
      const [a,b,c,d]=tread(0), [e,f,g,k]=tread(-.086);
      // Top, underside, leading/trailing lips and outer string. The stem covers the inner edge.
      for (const point of [a,b,c,a,c,d, e,g,f,e,k,g, a,e,f,a,f,b, d,c,g,d,g,k, b,f,g,b,g,c])
        wedges.push(...point);
      if (i<2 || i>=steps-2) continue; // opening from landing to stair
      const p=turn(angle(i),radius-.03,h);
      const q=turn(angle(i),radius-.03,h+.94);
      metal(tubeBetween(q,turn(angle(i+1),radius-.03,top(i+2)+.94),.031,4),'handrail');
      if (!(i%2) || i===steps-3) metal(tubeBetween(p,q,.025,4),'spindle');
    }
    rect(M.steel,u,-8.73,y-.13,1.42,.13,3.06,'bridge');
    for (const sd of [-1,1]) {
      const x=u+sd*.69;
      rect(M.steel,x,-8.73,y+.89,.061,.064,3.04,'bridge-rail');
      for (const z of [-10.2,-9,-7.7]) rect(M.steel,x,z,y,.052,.9,.055,'bridge-post');
    }
    rect(M.wood,u,-7.25,y,1.3,2.64,.66,'service-door');
    rect(M.glassRoof,u,-7.61,y+.78,1.04,1.6,.074,'service-light');
  }
  const stair = new THREE.BufferGeometry();
  stair.setAttribute('position',new THREE.Float32BufferAttribute(wedges,3));
  stair.computeVertexNormals();
  metal(stair,'spiral');
}
