import { getRoadCorridorIntel } from '../road-corridor-intel.js';
import { pointInRing } from '../arch/tectonic-kernel.js';
import { measure3DText, put3DText } from './text-3d.js';

// The lip is an existing public walk, not a street extension. The road is
// sampled in the active atlas and keeps its own curb/material/traffic.
export const BEND_COURTS = Object.freeze({
  w124080224:{ street:'w457855456', normal:[-1,0], lip:5.10, landY:.56, door:3.9, width:4.2, trim:'brick', label:'BUMBU SATU' },
  w124080230:{ street:'w650428282', normal:[.40,-.92], lip:6.10, landY:.48, door:.9, width:4.7, trim:'dark', label:'GOKUNIKU' },
  w124080236:{ street:'w652015785', normal:[-.08,1], lip:3.62, landY:.48, door:0, width:2.65, trim:'wood' },
});

// Only the frontage of Bumbu Satu is affected. Offset the straight approach
// from the road, cutting off the old OSM corner that intruded in the footway.
export function trimBumbuSatuRing(ctx,ring) {
  const rd=getRoadCorridorIntel(ctx)?.getRoad('w457855456');
  if(!rd) return ring;
  let clipped=ring;
  for(let i=0;i+1<rd.pts.length;i++){
    const [x,z]=rd.pts[i], [X,Z]=rd.pts[i+1];
    if(Math.max(z,Z)<5205 || Math.min(z,Z)>5231) continue;
    let dx=X-x,dz=Z-z;
    const L=Math.hypot(dx,dz);
    if(L<.05 || Math.abs(dz/L)<.64) continue;
    const sign=Math.sign(dz), nx=dz/L*sign,nz=-dx/L*sign;
    const distance=([a,b])=>(a-x)*nx+(b-z)*nz-5.22;
    if(!clipped.some(p=>distance(p)<0)) continue;
    clipped=clipped.flatMap((a,j)=>{
      const b=clipped[(j+1)%clipped.length], d=distance(a), e=distance(b);
      if((d<0)===(e<0)) return d>=0?[a]:[];
      const t=d/(d-e), cross=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
      return d>=0?[a,cross]:[cross];
    });
  }
  return clipped.length>=3?clipped:ring;
}

export function buildSenopatiBendCourt(ctx, ring, fid, id, m, clear = () => true) {
  const s=BEND_COURTS[id];
  const road=getRoadCorridorIntel(ctx), line=road?.getRoad(s.street);
  const { edges,frame,ext,box,cyl,quad,tris }=ctx.LK;
  const face=edges(ring,5).filter(e=>e.n[0]*s.normal[0]+e.n[1]*s.normal[1]>.58)
    .sort((a,b)=>b.l-a.l)[0];
  if(!face) return false;
  const f=frame(...face.fr.P(face.l/2,0),face.fr.a+Math.PI);
  const put=(mat,g,role)=>ctx.LMK.put(mat,g,fid,{owner:id,role});
  const piece=(mat,u,v,y,w,h,d,role)=>put(mat,box(f,u,v,y,w,h,d),role);
  // Mount the identity on the lintel, not a speculative roadside billboard.
  const y=.57, u=s.door;
  piece(m.dark,u,.08,y,2.42,2.67,.22,'portal');
  for(const side of [-1,1]){
    piece(m.glass,u+side*.525,.21,y+.07,.98,2.31,.055,'door');
    piece(m.wood,u+side*.11,.259,1.33,.037,.63,.05,'handle');
    piece(m[s.trim],u+side*1.18,.21,y,.13,2.65,.23,'jamb');
  }
  piece(m[s.trim],u,.40,3.16,2.96,.19,1.03,'rainhood');
  if(s.label){
    const size=Math.min(.47,2.68/measure3DText(s.label,1,.11));
    const [tx,tz]=f.P(u,.345);
    piece(m.dark,u,.23,3.36,3.11,.68,.22,'plaque');
    put3DText({put:(mat,g)=>put(mat,g,'letters')},m.cream,s.label,tx,3.48,tz,...f.v,size,.055,-1,.11,.032);
  }
  if(!line) return false;
  const ok=(u0,v,w,d)=>[-1,0,1].every(a=>[-1,0,1].every(b=>{
    const [X,Z]=f.P(u0+a*w/2,v+b*d/2);
    return !pointInRing(X,Z,ring) && clear(X,Z) &&
      road.minGroundEdgeClearance(X,Z,{maxDist:30})>=s.lip-line.hw-.02;
  }));
  // Fill only the off-road part reached from this facade. Walk remains
  // straight, perpendicular to the door; terminate it at existing paving.
  // The Senopati-facing shoulder is planted in the aerial. Keep this as
  // a garden return, not a second entrance or a speculative parking court.
  if(id==='w124080224'){
    const edge=edges(ring,8).filter(e=>e.n[1]<-.80).sort((a,b)=>b.l-a.l)[0];
    if(edge){
      const g=frame(...edge.fr.P(edge.l/2,0),edge.fr.a+Math.PI);
      for(const a of [-4.1,3.8]){
        const fits=[-2.15,0,2.15].every(i=>[1.18,2.16].every(v=>{
          const [x,z]=g.P(a+i,v); return clear(x,z)&&road.minGroundEdgeClearance(x,z,{maxDist:26})>2.23;
        }));
        if(!fits) continue;
        put(m.stone,box(g,a,1.67,-.06,4.30,.34,.98),'garden-return');
        put(m.soil,box(g,a,1.67,.276,4.14,.038,.82),'garden-soil');
        for(let i=-3;i<=3;i++){
          const [x,z]=g.P(a+i*.57,1.67);
          m.plants.push([x,.32,z,g.a+i*.44,.59,.76,.62,.26,.52,.28,i%3===0?'shrubPucuk':'shrub']);
        }
      }
    }
  }
  const step=.10, span=Math.min(s.width,face.l-1);
  let v=.36;
  while(v<17 && ok(u,(v+.36)/2,span,v-.36)) v+=step;
  const end=v-step;
  if(end<1.22) return false;
  const apron=(a,b,d0,d1)=>[f.P(a,d0),f.P(b,d0),f.P(b,d1),f.P(a,d1)];
  put(s.trim==='brick'?m.brick:m.paving,ext([apron(u-span/2,u+span/2,.30,end)],-.06,s.landY),'court');
  const base=(v,y)=>[f.P3(u-.77,v,y),f.P3(u+.77,v,y)];
  const [a,b]=base(.326,y+.007), [c,d]=base(end-.01,s.landY+.006);
  put(m.stone,tris(quad(a,b,d,c)),'walk');
  const side = u>=0?-1:1;
  const off=u+side*(span/2+.65);
  if(ok(off,1.55,.95,2.15)){
    piece(m.stone,off,1.55,-.07,.95,.63,2.15,'planter');
    piece(m.soil,off,1.55,.55,.78,.048,1.97,'planter-soil');
    for(let i=-1;i<=1;i++){
      const [px,pz]=f.P(off,1.55+i*.56);
      m.plants.push([px,.607,pz,f.a+i,.61,.74,.61,.18,.35,.14,i===0?'shrubPucuk':'shrub']);
    }
  }
  if(s.label && end>3.1 && ok(off,end-1.5,.65,.60) && Math.abs(end-3.05)>1.30){
    put(m.stone,cyl(...f.P(off,end-1.5),s.landY,.08,.255,.186,8),'host-foot');
    piece(m.wood,off,end-1.5,s.landY+.08,.13,.84,.15,'host-post');
    piece(m.dark,off,end-1.5,s.landY+.92,.57,.07,.40,'host-board');
  }
  return true;
}
