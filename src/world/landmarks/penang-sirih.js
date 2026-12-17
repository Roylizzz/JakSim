// Jl. Kebon Sirih 59: four levels (Arena's Maison Tatsuya sales kit), not three balconies under one red hip.
// The restaurant occupies the upper floor(s) above open parking. The north screen and round emblem follow
// the dated branch exterior; the multi-part roof is registered to Esri z19 tile 271166/417722, not surveyed.
// https://arenagourmet.com/userfiles/post/mt_event_May24-2311146552F6FC319E40.pdf
// https://kulampah.com/wp-content/uploads/2022/10/Penang-Bistro-Kebon-Sirih-Instagram-683x1024.jpg.webp
import * as THREE from 'three';
import { put3DText } from './text-3d.js';
import { MAT_ROLE as R } from '../arch/material-roles.js';
export const PENANG_ID='w481723454';
export function penangSite(ctx,b,m){
  const {ext,frame,box,polyLimasan}=ctx.LK;
  const ordered=b.ring.slice().sort((a,c)=>a[1]-c[1]);
  const [nw,ne]=ordered.slice(0,2).sort((a,c)=>a[0]-c[0]);
  const [sw,se]=ordered.slice(-2).sort((a,c)=>a[0]-c[0]);
  // The NE mapping corner falls into the 5 m street at the side. Taper
  // the road-facing end behind the kerb without moving the rear court.
  const p=(u,v)=>{v=.027+.973*v;u*=1-.060*(1-v);return [0,1].map(i=>(1-v)*(nw[i]*(1-u)+ne[i]*u)+v*(sw[i]*(1-u)+se[i]*u));};
  const ring=(l,t,r,bot)=>[p(l,t),p(r,t),p(r,bot),p(l,bot)];
  const put=(mat,g,role)=>ctx.LMK.put(mat,g,b.fid,{role});
  const plate=(mat,u,v,uu,vv,lo,hi,role)=>put(mat,ext([ring(u,v,uu,vv)],lo,hi),role);
  const {concrete,glass,steel,timber,ivory,stone,deck,tile,bronze}=m;
  // Car park at grade: leave usable passages between structure, including the north drive.
  plate(stone,.02,.025,.975,.97,-.15,.10,'bistro-floor');
  const yaw=Math.atan2(ne[1]-nw[1],ne[0]-nw[0]);
  const F=frame(...p(0,0),yaw);
  const beam=(mat,u,v,y,w,h,d,role)=>put(mat,box(frame(...p(u,v),yaw),0,0,y,w,h,d),role);
  for(const u of [.035,.45,.955])for(const v of [.055,.485,.955])
    beam(concrete,u,v,-.15,.56,3.72,.65,'parking-column');
  plate(concrete,.012,.012,.982,.982,3.54,3.90,'bistro-structural-deck');
  // Main hall and narrower east wing have independent roof levels around the service/terrace strip.
  plate(glass,.035,.044,.54,.908,3.90,13.72,'bistro-hall');
  plate(concrete,.54,.056,.94,.94,3.90,12.3,'bistro-east-wing');
  // Open two-storey dining atrium below the glass ridge, with two raised
  // galleries on its sides rather than opaque slabs through the skylit void.
  for(const level of [7.36,10.62]){
    plate(concrete,.022,.055,.125,.905,level,level+.22,'dining-gallery');
    plate(concrete,.455,.055,.548,.905,level,level+.22,'dining-gallery');
    plate(concrete,.126,.799,.454,.906,level,level+.22,'rear-gallery');
  }
  plate(deck,.017,.02,.55,.932,13.72,14.04,'bistro-west-roof');
  plate(stone,.55,.037,.96,.957,12.3,12.55,'bistro-east-roof');
  // Skylit west dining spine and a pale folded roof over the eastern return; no orange all-block tile tent.
  for(const [l,t,r,bt,y,rise,mat,role] of [[.09,.27,.48,.79,14.04,1.65,glass,'bistro-glass-ridge'],
    [.645,.155,.913,.705,12.55,1.20,ivory,'bistro-pale-ridge'],[.596,.795,.94,.925,12.55,.85,tile,'bistro-rear-cap']])
    put(mat,polyLimasan(ring(l,t,r,bt),y,rise,0,2.3,3),role);
  // Front elevation faces Kebon Sirih to the NORTH, not the side lane. Each screen leaf is physically held
  // between the floor-edge rails, alternating projection for the ribbed, scalloped public face in the photo.
  const base=3.90, top=14.04;
  for(const y of [base+0.13,8.65,top-.18])beam(steel,.49,.027,y,28.1,.17,.22,'screen-rail');
  for(let i=0;i<63;i++){
    const u=.035+i*.91/62;
    const f=frame(...p(u,.018),yaw);
    const d=.20+.42*(.5+.5*Math.cos(i*Math.PI/6));
    put(timber,box(f,0,-d/2+.019,base+.11,.155,top-base-.23,d),'timber-fin');
  }
  // Physical badge: teal disc, thin bronze rim and ivory monogram. Simplified, not an official vector.
  const north=[F.u[1],-F.u[0]], center=p(.32,.011), nx=north[0],nz=north[1];
  const disc=(mat,rad,depth,off,role)=>put(mat,new THREE.CylinderGeometry(rad,rad,depth,40)
    .rotateX(Math.PI/2).rotateY(Math.atan2(nx,nz)).translate(center[0]+nx*off,9.2,center[1]+nz*off),role);
  beam(steel,.32,.022,8.8,1.15,.8,1.30,'badge-mount');
  disc(bronze,1.39,.26,.56,'badge-rim');disc(m.darkGreen,1.315,.07,.72,'badge-inset');
  put3DText({put:(_,g)=>put(ivory,g,'badge-letters')},ivory,'PB',
    center[0]+nx*.759,8.73,center[1]+nz*.759,nx,nz,.84,.06,b.fid,0.05,.005);
}

export function penangPalette(ctx,kit,civic){
  const roles={ [R.CONCRETE]:civic.cream,[R.ARCH_GLASS]:civic.glass,
    [R.WOOD]:kit.M.wood,[R.PAINTED_STEEL]:kit.M.slate };
  return {concrete:roles[R.CONCRETE],glass:roles[R.ARCH_GLASS],timber:roles[R.WOOD],steel:roles[R.PAINTED_STEEL],
    ivory:civic.white,stone:civic.pave,deck:civic.deck,tile:kit.tile.terra,bronze:ctx.w1Bronze,darkGreen:kit.M.green};
}
