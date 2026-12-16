import * as THREE from 'three';
import { union } from 'polyclip-ts';
import { tubeBetween, PLINTH_EMBED_Y } from '../arch/tectonic-kernel.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { KOTA_BAMBU_JPO, TUBUN_JPO_LANDINGS, TUBUN_BRIDGE_WIDTH, TUBUN_GROUND, planTubunPublic } from './ks-tubun-public-plan.js';

// 2024-11-23 Vantor aerial (Esri), existing blue roof and mapped crossing:
// https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/19/271171/417696
// Nov 2026 city photo of existing open-sided JPO, white painted rail,
// arched canopy; this does not depict a reconstructed bridge:
// https://barat.jakarta.go.id/berita/sebelum-perbaikan-total-satgas-bina-marga-jakbar-cat-jpo-kota-bambu
// SW curb wall and two-level plant bed, tan paving on near side:
// https://barat.jakarta.go.id/berita/penataan-kawasan-tw2-di-jalan-ks-tubun-kbs-rampung
const material=(ctx,c,label,r=.75,m=.04)=>ctx.archSolidPBR(new THREE.MeshStandardMaterial({
  color:c,roughness:r,metalness:m,
}),label,{scale:.48,wetK:.21});
const pair=(p)=>p.slice(1).map((b,i)=>[p[i],b]);
const ray=(a,b)=>{
  const x=b[0]-a[0],z=b[1]-a[1],l=Math.hypot(x,z);
  return [x/l,z/l,l];
};
const point=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
export function buildTubunJpo(ctx,rd,mat) {
  const has=rd?.r?._kotaBambuDeck; if(!has)return null;
  const {LK,LMK}=ctx;
  const deckY=rd.yfn(0), span=rd.pl.p;
  const fid=ctx.addFeat?.('m',{id:KOTA_BAMBU_JPO,n:'JPO Kota Bambu',t:'transportation',h:deckY+3.0},
    [-2136.6,324.2],17)??-1;
  const put=(m,g)=>LMK.put(m,g,fid,{keepMacro:true});
  const unit=(a,b,r,m)=>put(m,tubeBetween(a,b,r,6));
  const girder=(a,b,w,t,m)=> {
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],l=Math.hypot(dx,dy,dz);
    const g=new THREE.BoxGeometry(l,t,w).rotateZ(Math.atan2(dy,Math.hypot(dx,dz)))
      .rotateY(-Math.atan2(dz,dx)).translate((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);
    put(m,g);
  };
  // Mitred canopy and floor seams, both across the deck and into the
  // landings. No roof crosses the curb as a continuation of the stairs.
  function section(pts,heights,widths) {
    const tang=pair(pts).map(([a,b])=>ray(a,b));
    function at(i,d,y) {
      const a=tang[i-1]||tang[0],b=tang[i]||tang.at(-1);
      const u=d/(1+a[0]*b[0]+a[1]*b[1]);
      return [pts[i][0]-(a[1]+b[1])*u,heights[i]+y,pts[i][1]+(a[0]+b[0])*u];
    }
    const roof=[],deck=[],soffit=[];
    const quad=(q,a,b,c,d)=>q.push(a,b,c,b,d,c);
    const arch=(i,j)=>at(i,(j/6-.5)*(widths[i]+.58),2.30+.42*Math.sin(Math.PI*j/6));
    for(let i=0;i<tang.length;i++){
      const [tx,tz,l]=tang[i],rise=Math.abs(heights[i+1]-heights[i]);
      const w=widths[i],k=widths[i+1], y0=heights[i],y1=heights[i+1];
      if(rise<.04)quad(deck,at(i,-w/2,0),at(i,w/2,0),at(i+1,-w/2,0),at(i+1,w/2,0));
      else {
        const n=Math.ceil(rise/.178);
        const a=pts[i],b=pts[i+1],frm=LK.frame(a[0],a[1],Math.atan2(tz,tx));
        // Top tread mates to the landing, bottom tread mates to the sidewalk.
        for(let j=0;j<n;j++) {
          const top=Math.max(y0+(y1-y0)*j/n,y0+(y1-y0)*(j+1)/n);
          put(mat.deck,LK.box(frm,(j+.5)*l/n,0,top-.19,l/n+.008,.19,Math.min(w,k)));
        }
      }
      quad(soffit,at(i,w/2,-.28),at(i,-w/2,-.28),at(i+1,k/2,-.28),at(i+1,-k/2,-.28));
      for(const sd of [-1,1]){
        const a=at(i,sd*w/2,0),b=at(i+1,sd*k/2,0),aa=at(i,sd*w/2,-.28),bb=at(i+1,sd*k/2,-.28);
        if(sd<0)quad(soffit,a,aa,b,bb);else quad(soffit,aa,a,bb,b);
        const up=(p,y)=>[p[0],p[1]+y,p[2]];
        girder(up(a,.98),up(b,.98),.095,.075,mat.rail);
        const n=Math.ceil(l/(ctx.CFG?.mobileLite ? .54 : .30));
        for(let j=0;j<n;j++){
          const t=(j+.5)/n,p=point(a,b,t);
          put(mat.rail,LK.box(LK.frame(p[0],p[2],0),0,0,p[1]+.105,.029,.88,.029));
        }
        for(let j=0,n=Math.ceil(l/3.0);j<n;j++){
          const t=(j+.5)/n,p=point(a,b,t);
          put(mat.rail,LK.box(LK.frame(p[0],p[2],0),0,0,p[1]-.025,.104,2.44,.104));
          for(let k=0;k<6;k++)unit(point(arch(i,k),arch(i+1,k),t),point(arch(i,k+1),arch(i+1,k+1),t),.029,mat.rail);
        }
      }
      for(let j=0;j<6;j++)quad(roof,arch(i,j),arch(i,j+1),arch(i+1,j),arch(i+1,j+1));
    }
    for(const [m,arr] of [[mat.deck,deck],[mat.rim,soffit],[mat.roof,roof]])if(arr.length) {
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(arr.flat(),3));
      g.computeVertexNormals();put(m,g);
    }
  }
  section(span,span.map((_,i)=>rd.yfn(rd.pl.c[i])),span.map(()=>TUBUN_BRIDGE_WIDTH));
  const stairAnchors=[];
  for(const a of TUBUN_JPO_LANDINGS){
    section([a.top,a.landing,a.foot],[deckY,deckY,TUBUN_GROUND],[TUBUN_BRIDGE_WIDTH,a.w,a.w]);
    const fy=LK.frame(a.landing[0],a.landing[1],0);
    for(const s of [-1,1]){
      const dy=deckY-.22;
      put(mat.rim,LK.box(fy,0,s*.56,PLINTH_EMBED_Y,.59,.39,.59));
      put(mat.rail,LK.box(fy,0,s*.56,.225,.16,dy-.20,.17));
    }
    if(ctx.WORLD_ANCHORS)stairAnchors.push({
      gx:a.foot[0],gy:TUBUN_GROUND,gz:a.foot[1],midX:a.landing[0],midY:deckY,midZ:a.landing[1],
      tx:a.top[0],ty:deckY,tz:a.top[1],jpoId:KOTA_BAMBU_JPO,name:'JPO Kota Bambu',
    });
  }
  if(ctx.WORLD_ANCHORS)(ctx.WORLD_ANCHORS.jpoStairs??=[]).push(...stairAnchors);
  return {fid,stairAnchors};
}

export function initTubunPublic(ctx){
  const rd=ctx.ROADS?.find(e=>e.r.id===KOTA_BAMBU_JPO&&e.r._kotaBambuDeck);
  if(!rd)return null;
  const {LK,LMK,REC,pts2}=ctx;
  const mat={
    rail:material(ctx,0xd9dbd7,'kbBridgeRail',.49,.16),rim:material(ctx,0x7e8384,'kbBridgeGirder',.72,.19),
    deck:material(ctx,0xaaa799,'kbBridgeDeck',.88),roof:material(ctx,0x324f83,'kbBridgeRoof',.62,.25),
    paver:material(ctx,0xa98e70,'kbSidewalk',.93),soil:material(ctx,0x443429,'kbPlantBed',.92),
    buff:material(ctx,0xc4b697,'kbCurbsBuff'), black:material(ctx,0x363738,'kbCurbsDark'),
    stone:material(ctx,0x9a978c,'kbRetainStone',.90), iron:material(ctx,0x434740,'kbDrainGrate',.66,.42),
  };
  mat.roof.side=THREE.DoubleSide;
  const bridge=buildTubunJpo(ctx,rd,mat);
  const inRange=r=>{
    const p=r.r?.[0];if(!p)return false;
    for(let i=0;i<p.length;i+=2)if(.5*p[i]>=-2300&&.5*p[i]<=-1840&&.5*p[i+1]>=185&&.5*p[i+1]<=620)return true;
    return false;
  };
  const blds=REC.b.filter(inRange).map(r=>pts2(r.r[0]));
  const roads=ctx.ROADS.filter(({r,pl})=>!r.id?.startsWith(KOTA_BAMBU_JPO+'_')&&pl.p.some(([x,z])=>x>-2350&&x<-1800&&z>195&&z<630))
    .map(({r,pl})=>({id:r.id,w:r.w??3,c:r.c,y:r.y,l:pl.p}));
  const p=planTubunPublic(roads,blds),put=(m,g)=>LMK.put(m,g,-1,{keepMacro:true});
  const f=(a,b)=>{
    const [u,v,len]=ray(a,b);return [LK.frame((a[0]+b[0])/2,(a[1]+b[1])/2,Math.atan2(v,u)),len];
  };
  // Merge touching segments before mitering their profiles. Keep disconnected
  // intervals open at driveways/island toes rather than laying a flat fill
  // on top of existing street geometry.
  const runs=links=>{
    const objects=[];
    for(const [a,b,w] of links) {
      const last=objects.at(-1);
      if(last?.pts.at(-1)[0]===a[0]&&last.pts.at(-1)[1]===a[1]) {
        last.pts.push(b);last.ws.push(w);
      } else objects.push({pts:[a,b],ws:[w,w]});
    }
    return objects;
  };
  const edges=(pts,hws)=>pts.map(([x,z],i)=>{
    const prev=pts[Math.max(i-1,0)],next=pts[Math.min(i+1,pts.length-1)];
    const [tx,tz]=ray(prev,next);
    return [[x-tz*hws[i],z+tx*hws[i]],[x+tz*hws[i],z-tx*hws[i]]];
  });
  const surf=(o,m,w,y0,y1)=>{
    const xs=edges(o.pts,w),ring=[...xs.map(a=>a[0]),...xs.map(a=>a[1]).reverse()];
    for(let i=ring.length-1;i>=0&&ring.length>3;i--){
      const n=ring.length,a=ring[(i+n-1)%n],b=ring[i],c=ring[(i+1)%n];
      const dx=c[0]-a[0],dz=c[1]-a[1],d=Math.hypot(dx,dz);
      if(d>.0001&&Math.abs((b[0]-a[0])*dz-(b[1]-a[1])*dx)<.002*d)ring.splice(i,1);
    }
    put(m,ctx.ext([ring],y0,y1));
  };
  // The highway and bridge profiles are entirely untouched: all plaza
  // paving/retaining strips follow the level native ground sidewalk.
  const groundRuns=runs([...TUBUN_JPO_LANDINGS.map(a=>[a.foot,a.walk,a.w*.76]),...p.walks]);
  const polys=groundRuns.map(o=>{
    const xs=edges(o.pts,o.ws.map(w=>w/2)), ring=[...xs.map(a=>a[0]),...xs.map(a=>a[1]).reverse()];
    return [[...ring,ring[0]]];
  });
  for(const poly of union(...polys))put(mat.paver,ctx.ext(poly.map(r=>r.slice(0,-1)),PLINTH_EMBED_Y,TUBUN_GROUND));
  for(const o of groundRuns){
    for(const [a,b] of pair(o.pts)){
      const [g,l]=f(a,b);
      registerParcelExclusion(ctx,g.cx,g.cz,l*.5,.79,g.a,'ks-tubun-public-walk');
    }
  }
  for(const o of runs(p.mids.map(([a,b])=>[a,b,.31]))){
    if(o.pts.length<3)continue;
    surf(o,mat.stone,o.ws.map(w=>w*.50),PLINTH_EMBED_Y,.291);
    for(const [i,[a,b]] of pair(o.pts).entries()){
      const [g,l]=f(a,b);
      put(i%2===0?mat.buff:mat.black,LK.box(g,0,0,.292,l-.04,.043,.26));
    }
  }
  const shrubs=globalThis.__EXTRA_SHRUBS;
  for(const {a,b,w,i} of p.plants){
    const [g,l]=f(a,b);
    put(mat.stone,LK.box(g,0,0,PLINTH_EMBED_Y,l,.48,w));
    put(mat.soil,LK.box(g,0,0,.274,l-.15,.10,w-.18));
    put(mat.buff,LK.box(g,0,w*.50-.073,.282,l,.118,.146));
    put(mat.stone,LK.box(g,0,-w*.08,.381,l-.11,.166,.12));
    put(mat.soil,LK.box(g,0,-w*.28,.383,l-.18,.111,w*.34));
    const [dx,dz]=g.P(.45,w*.50+.17);
    put(mat.iron,LK.box(LK.frame(dx,dz,g.a),0,0,.18,.56,.056,.24));
    for(let j=0;j<6;j++){
      const [x,z]=g.P((j%3-1)*l*.30,j<3?-w*.28:w*.22);
      const c=j===i%6?[.56,.24,.26]:[.23,.46,.19];
      shrubs?.push([x,j<3 ? .494 : .374,z,j*.71,.46+(j%2)*.13,.53,.44,...c]);
    }
    registerParcelExclusion(ctx,g.cx,g.cz,l/2,w/2,g.a,'ks-tubun-tw2-bed');
  }
  return {bridge,...p};
}
