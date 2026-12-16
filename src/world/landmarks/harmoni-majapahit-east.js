import { pointInRing, distToRingBoundary, PLINTH_EMBED_Y } from '../arch/tectonic-kernel.js';
import { distToPolyline } from './monas-park-plan.js';
import { rectsWithHoles } from './komdigi-site-plan.js';

// Suryopranoto/Majapahit: no reuse of the Thamrin Sarinah mall facade or its logo.
export const HARMONI_EAST_REFS={
  w121986306:{levels:7,roof:'blue',tenant:'Wisma Sarinah Majapahit'},
  w493626347:{levels:3,roof:'stepped'},
  w493626389:{levels:3,roof:'split'},
  w493626390:{levels:3,roof:'dark'},
  w493626393:{levels:3,roof:'pitched'},
};
const trees=[
  [-829,-1698,'ketapang_tier',.94],[-839,-1689,'angsana',.95],[-849,-1681,'ketapang_tier',.88],
  [-844.3,-1677.4,'ketapang_tier',.78],[-835.7,-1635.3,'ketapang_tier',.88],
  [-817.2,-1660.5,'angsana',.93],[-823.5,-1655.2,'ketapang_tier',.78],
  [-796.7,-1631.9,'ketapang_tier',.87],[-789.0,-1632.3,'glodokan',.78],
  [-777.6,-1681.3,'ketapang_tier',.88],[-761.5,-1688.8,'angsana',.98],
  [-828.0,-1645.9,'ketapang_tier',1.02],[-813.7,-1650.8,'angsana',.94],
  [-822.3,-1632.8,'ketapang_tier',.98],[-843.7,-1625.8,'angsana',1.02],
  [-853.8,-1615.4,'ketapang_tier',1.10],[-850.3,-1607.3,'glodokan',.85],
  [-823.1,-1615.6,'angsana',.84],[-814.1,-1618.8,'ketapang_tier',.89],
  [-802.7,-1624.4,'ketapang_tier',.71],[-751.1,-1675.6,'glodokan',.77],
  [-736.4,-1665.61,'glodokan',.82],[-748.0,-1643.1,'ketapang_tier',.83],
  [-725.55,-1650.2,'glodokan',.73],[-747.1,-1600.1,'glodokan',.80],
];
const PROTECTED_EAST_SITE=[-867.4,-725,-1677,-1599];
const ROOF_PANELS = {
  stepped:[[0.20,0.44,.31,.59,'slab'],[.55,.8,.43,.82,'warm'],[.72,.8,.32,.43,'metal']],
  split:[[0.04,.42,.13,.93,'pale'],[.44,.96,.08,.95,'dark'],[.85,.96,.73,.925,'slab']],
  dark:[[.03,.45,.16,.85,'dark'],[.46,.68,.03,.90,'slab'],[.71,.96,.12,.85,'pale']],
};
const paver = [[[-846.34,-1621.7],[-826.5,-1633.3],[-825.6,-1631.9],[-845.9,-1620.2]],
  [[-817.49,-1649.27],[-808.37,-1652.3],[-807.79,-1650.79],[-817.08,-1647.85]],
  [[-790.26,-1607.0],[-768.33,-1612.3],[-767.88,-1610.96],[-789.95,-1605.56]],
  [[-757.65,-1615.17],[-736.14,-1620.96],[-735.88,-1619.58],[-757.38,-1613.9]],
  [[-747.5,-1668.6],[-742.48,-1670.14],[-741.92,-1668.73],[-747.25,-1667.20]],
  [[-744.81,-1658.76],[-736.23,-1660.57],[-735.97,-1659.26],[-744.62,-1657.43]]];
const pocket = [
  [[-825.0,-1658.17],[-812.4,-1661.22],[-812.01,-1659.14],[-823.98,-1656.12]],
  [[-802.7,-1631.89],[-789.06,-1634.25],[-788.48,-1631.82],[-802.41,-1629.38]],
  [[-854.05,-1681.34],[-845.7,-1683.77],[-845.16,-1681.29],[-853.82,-1679.21]],

  [[-833.00,-1639.5],[-818.16,-1648.36],[-816.5,-1642.8],[-836.41,-1630.05],[-837.98,-1634.4]],
  [[-846.66,-1613.62],[-836.76,-1625.78],[-831.0,-1624.35],[-835.7,-1617.89],[-842.31,-1608.10]],
  [[-741.22,-1658.45],[-734.98,-1660.60],[-733.81,-1657.68],[-738.63,-1656.33]],
];

// Preserve north/west light wells; unlike a global OBB this derives winding/facing
// from the individual footprint in the current atlas.
function roofAxes(LK,ring){
  const e=LK.edges(ring,5).sort((a,b)=>b.l-a.l||a.a[0]-b.a[0])[0];
  const s=e.t[0]<0?-1:1, a=Math.atan2(e.t[1]*s,e.t[0]*s);
  const f=LK.frame(0,0,a), proj=([x,z],[u,v])=>x*u+z*v;
  const us=ring.map(p=>proj(p,f.u)),vs=ring.map(p=>proj(p,f.v));
  const u0=Math.min(...us),v0=Math.min(...vs),w=Math.max(...us)-u0,d=Math.max(...vs)-v0;
  return {f:LK.frame(...f.P(u0,v0),a),w,d};
}
function shopfront(ctx,b,m,ring,levels){
  const {LK,LMK}=ctx, {edges,ext,box,safeInset}=LK;
  const bar=(mat,f,u,v,y,w,h,d,role)=>LMK.put(mat,box(f,u,v,y,w,h,d),b.fid,{role});
  const slab=(mat,r,y0,y1,role)=>LMK.put(mat,ext([r],y0,y1),b.fid,{role});
  const h=b.r.h, foot=safeInset(ring,.11), curtain=safeInset(ring,.38);
  slab(m.plinth,foot,PLINTH_EMBED_Y,.36,'anchored-plinth');
  const fl=(h-.88)/levels;
  for(let i=0;i<levels;i++) {
    const y=.36+i*fl, winH=fl*(i===0?.79:.58);
    slab(i===0?m.dark:m.glass,curtain,y,y+winH,'glazed-recess');
    slab(m.wall,foot,y+winH,y+fl,'body-spandrel');
    for(const {fr,l,t} of edges(ring,4)){
      const n=Math.max(2,Math.round(l/(levels===7?3.56:4.25))), step=l/n;
      const depth=i===0?.42:.35;
      for(let j=0;j<n;j++){
        const u=(j+.5)*step;
        bar(i===0?m.wall:(j%4===1?m.wall:m.trim),fr,u,.23,y+.039,.132,winH-.074,.241,'facade-fin');
        if(i===0)bar(m.glass,fr,u+.27,.342,y+.19,step-1.10,winH-.37,.032,'visible-shop-glass');
      }
      if(i>0)
        bar(m.trim,fr,l*.5,.040,y+winH+.099,l-.32,.127,depth,'reveal-lip');
    }
  }
  slab(m.slab,safeInset(ring,.12),h-.52,h-.08,'roof-slab');
  return {bar,slab,h};
}
const ROOF_CORE={x:-758.86,z:-1664.98,w:4.41,d:3.71};

export function buildHarmoniEast(ctx,b,m,id){
  const {LK,LMK}=ctx, {ext,box,edges,frame,hollowParapet,safeInset}=LK;
  const cfg=HARMONI_EAST_REFS[id], isWisma=cfg.roof==='blue';
  const ring=safeInset(b.ring,id==='w493626393'?.68:id==='w493626347'?.47:.46);
  const {bar,slab,h}=shopfront(ctx,b,m,ring,cfg.levels);
  const {f,w,d}=roofAxes(LK,ring);
  if(isWisma){
    // Bluish roof plane with a pale edge, darker duct channels and a compact
    // white service core at the Majapahit end visible in overhead imagery.
    slab(m.blue,safeInset(ring,.39),h-.072,h+.06,'wisma-blue-roof');
    LMK.put(m.trim,hollowParapet(ring,h-.024,h+.74,-.059,.22),b.fid,{role:'parapet'});
    for(let i=1;i<19;i++)bar(m.blueRib,f,i*w/19,d*.5,h+.06,.045,.074,d-1.41,'blue-seam');
    for(const q of [.18,.38,.60])bar(m.blueRib,f,w*q,d*.23,h+.082,2.55,.30,.72,'low-roof-vent');
    const core=frame(ROOF_CORE.x,ROOF_CORE.z,f.a);
    bar(m.wall,core,0,0,h+.06,ROOF_CORE.w,1.92,ROOF_CORE.d,'wisma-roof-core');
    bar(m.pale,core,0,0,h+1.98,4.59,.143,3.88,'core-cap');
    for(const j of [-2,-1,0,1,2])bar(m.dark,core,j*.34,1.863,h+.42,.114,1.09,.048,'core-louver');

    const east=edges(ring,5).sort((a,b)=>b.n[0]-a.n[0])[0];
    const fr=east.fr, u=east.l*.58;
    // Working visual threshold, kept on building side of the curb and bowed
    // around road portals. No invented storefront badges or advertising.
    bar(m.pave,fr,u,-.67,.042,6.44,.146,1.42,'entrance-step');
    bar(m.glass,fr,u,-.045,.19,5.2,2.99,.103,'main-entry-glass');
    for(const s of [-1,1])bar(m.trim,fr,u+s*2.55,-.26,.189,.218,2.99,.341,'entry-post');
    bar(m.metal,fr,u,-.76,3.29,6.48,.26,1.71,'entry-cover');
    bar(m.dark,fr,u,-1.607,3.255,6.55,.53,.10,'entry-fascia');
    // Operator listings verify the picked name/address, but not exterior sign artwork.
    // Keep the entrance trim without inventing signage or copying the Thamrin mall mark.
  }else{
    if(cfg.roof==='pitched'){
      LMK.put(m.warm,LK.polyLimasan(ring,h+.024,2.27,.05,4.2,4),b.fid,{role:'small-pitched-roof'});
      return;
    }
    slab(m.dark,safeInset(ring,.28),h-.066,h+.055,'individual-roof-deck');
    LMK.put(m.trim,hollowParapet(ring,h-.035,h+.56,-.06,.175),b.fid,{role:'parapet'});
    for(const [u0,u1,v0,v1,material] of ROOF_PANELS[cfg.roof]){
      const rect=LK.rect(f,u0*w,u1*w,v0*d,v1*d);
      if(!rect.every(([x,z])=>pointInRing(x,z,ring)&&distToRingBoundary(x,z,ring)>.18))continue;
      const u=(u0+u1)*w*.5,v=(v0+v1)*d*.5;
      bar(m[material],f,u,v,h+.055,(u1-u0)*w,.20,(v1-v0)*d,'split-roof-cover');
      if(material==='pale'||material==='warm')for(let j=1;j<9;j++)
        bar(m.metal,f,(u0+(u1-u0)*j/9)*w,v,h+.255,.044,.038,(v1-v0)*d-.08,'standing-seam');
    }
  }
}

function outside(x,z,footprints,margin=.27){
  return footprints.every(r=>!pointInRing(x,z,r)&&distToRingBoundary(x,z,r)>margin);
}
export function planHarmoniEastParcel(footprints,road,wet) {
  const dry=(x,z,pad)=>outside(x,z,footprints,pad)&&road(x,z)>pad&&wet(x,z)>pad;
  const polygon = (r,pad)=>r.every((p,i)=>[0,.25,.5,.75].every(t=>{
    const q=r[(i+1)%r.length]; return dry(p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1]),pad);
  }));
  return {
    planters:pocket.filter(r=>polygon(r,.52)),
    walks:paver.filter(r=>polygon(r,.22)),
    trees:trees.filter(([x,z])=>dry(x,z,1.45)),
  };
}
export function dressHarmoniEastParcel(ctx,m){
  const {REC,pts2,LK,LMK}=ctx;
  const near = (x,z)=>x>-898&&x<-708&&z>-1740&&z<-1572;
  const ringOf=p=>p.r?.[0]?.length>4?pts2(p.r[0]):[];
  const q=ctx.Qd??.5;
  // Never decode/map every building in the city for a single frontage.
  const local=p=>p.r?.[0]?.some((x,i,a)=>i%2===0&&near(x*q,a[i+1]*q));
  const footprints=REC.b.filter(p=>!p._skipOverlap&&local(p)).map(ringOf);
  const rivers=(REC.w||[]).filter(r=>['w31295276','w562357832','w562357833'].includes(r.id))
    .map(r=>({ln:r.p?pts2(r.p):[],w:r.w||0}));
  const wet=(x,z)=>Math.min(Infinity,...rivers.map(r=>distToPolyline(x,z,r.ln)-r.w*.5));
  const road=(x,z)=>ctx.roadIntel?.minGroundEdgeClearance?.(x,z,{driveOnly:true,maxDist:32})??Infinity;
  const plan=planHarmoniEastParcel(footprints,road,wet);
  const links=(REC.r||[]).find(r=>r.id==='w556948842');
  if(links){
    // Align small paved segments to the existing service road, north edge
    // only. Joining access road and the road's own kerb/paint stay intact.
    const line=pts2(links.p), half=(links.w||3.2)*.5;
    for(let i=1;i<line.length;i++){
      const [x0,z0]=line[i-1],[x1,z1]=line[i], len=Math.hypot(x1-x0,z1-z0);
      if(len<9)continue;
      const f=LK.frame(x0,z0,Math.atan2(z1-z0,x1-x0)), side=f.v[1]>0?-1:1;
      const v0=(half+.97)*side,v1=(half+2.27)*side;
      const clear = (x,z)=>road(x,z)>.42&&wet(x,z)>.45&&outside(x,z,footprints,.14);
      const span=len/Math.ceil(len/4.8);
      let run=null;
      for(let u=2;u+span<len-1;u+=span){
        const r=LK.rect(f,u,u+span,v0,v1);
        const ok=r.every(([x,z])=>clear(x,z))&&clear(...f.P(u+span/2,(v0+v1)/2));
        if(ok){run??=[u,u];run[1]=u+span;}
        if(!ok&&run){plan.walks.push(LK.rect(f,run[0]+.007,run[1]-.007,v0,v1));run=null;}
      }
      if(run)plan.walks.push(LK.rect(f,run[0]+.007,run[1]-.007,v0,v1));
    }
  }
  for(const r of plan.planters) {
    LMK.put(m.concrete,LK.ext([r],.02,.138),-1,{role:'verge-stone'});
    const bed=LK.safeInset(r,.23);
    LMK.put(m.ground,LK.ext([bed],.138,.192),-1,{role:'verge-rooted-soil'});
  }
  for(const r of plan.walks){
    LMK.put(m.pave,LK.ext([r],.045,.188),-1,{role:'parcel-walk'});
  }
  const [x0,x1,z0,z1]=PROTECTED_EAST_SITE;
  (ctx.CUSTOM_NO_TREE_RECTS??=[]).push(...rectsWithHoles(PROTECTED_EAST_SITE,plan.trees.filter(([x,z])=>x>x0+.9&&x<x1-.9&&z>z0+.9&&z<z1-.9),.87));
  const extra=ctx.state.EXTRA_TREES??=[];
  for(const p of plan.trees)extra.push([...p,.78,2,.125]);
  return plan;
}
