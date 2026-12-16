import { clearance } from '../landmarks/grogol-campus-plan.js';

export const KOTA_BAMBU_JPO='w512296495';
const atlasSpan=[[-2143.5,314],[-2138,321.5],[-2131,332.5]];
export const TUBUN_JPO_SPAN=[...atlasSpan,[-2127.2,338.2]];
export const TUBUN_JPO_LANDINGS=[
  {top:TUBUN_JPO_SPAN[0],landing:[-2142.5,311.2],foot:[-2133.1,307.1],walk:[-2130.60,307.73],w:1.60},
  {top:TUBUN_JPO_SPAN.at(-1),landing:[-2128.43,339.24],foot:[-2137,346.84],walk:[-2140.16,344.1],w:1.64},
];
export const TUBUN_BRIDGE_WIDTH=2.4, TUBUN_GROUND=.246;
const spans=(xs)=>xs.slice(1).map((b,i)=>[xs[i],b]);
const d2=(x,z,a,b)=>{
  const dx=b[0]-a[0],dz=b[1]-a[1];
  const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));
  return (x-a[0]-t*dx)**2+(z-a[1]-t*dz)**2;
};
const walkDecks=TUBUN_JPO_LANDINGS.flatMap(p=>spans([p.top,p.landing,p.foot,p.walk]).map(([a,b])=>[a,b,p.w]));
const swept=[...spans(TUBUN_JPO_SPAN).map(([a,b])=>[a,b,TUBUN_BRIDGE_WIDTH]),...walkDecks];
export function tubunJpoClear(x,z,pad=0){
  if(x< -2149-pad||x> -2122+pad||z<303-pad||z>351+pad)return false;
  return swept.some(([a,b,w])=>d2(x,z,a,b)<(w/2+.30+pad)**2);
}

// Original OSM roof span terminates over the SE carriageway. Extend only
// that mapped deck to its verge; keep vehicle ways and flyover layers intact.
export function prepareTubunWays(roads,q){
  const r=q===.5&&roads.find(r=>r.id===KOTA_BAMBU_JPO);
  if(!r||r._kotaBambuDeck)return;
  if(r.c!=='footway'||!r.y||r.p?.length!==6||atlasSpan.flat().some((x,i)=>r.p[i]*q!==x))return;
  r.p=TUBUN_JPO_SPAN.flat().map(x=>x/q);
  r._pts=undefined;r._kotaBambuDeck=true;r._walkExact=true;
}
export function tubunJpoWalks(PL){
  return TUBUN_JPO_LANDINGS.map(({foot,walk,w},i)=>({
    r:{id:KOTA_BAMBU_JPO+'_walk'+i,c:'footway',w,n:'Akses JPO Kota Bambu'},
    pl:new PL([foot,walk]),y0:TUBUN_GROUND,yfn:()=>TUBUN_GROUND,
  }));
}

export const TUBUN_PUBLIC_WALK=[
  [TUBUN_JPO_LANDINGS[1].walk,[-2143.2,350.2],1.08],
  [[-2143.2,350.2],[-2153.45,383.3],1.15],
  [[-2153.45,383.3],[-2155.4,394],1.15],
  // Do not carry raised paving across the two mapped driveway mouths near
  // z405 / z415. Road surface remains the walk crossing at those mouths.
  [[-2155.85,422.2],[-2156,474],1.23],
  [[-2156,474],[-2155.94,524.8],1.23],
  [[-2155.94,524.8],[-2156,557.35],1.23],
  [[-2155.94,524.8],[-2151.3,524.8],1.04], // public edge connection to school
];
const beds=[
  [-2141.18,352.0],[-2142.27,355.3],[-2143.28,358.6],[-2144.29,361.95],
  [-2145.16,365.1],[-2146.1,368.35],[-2147.14,371.6],[-2148.17,374.93],
  [-2149.2,378.24],[-2150.43,382.2],[-2151.35,386.0],[-2152.26,389.81],
];
const u=.284,v=-.958;
const Z={x:[-2225,-1905],z:[245,562]};
const nearNW=new Set(['w749310623','w496038079']);
const nearSE=new Set(['w384642556','w749681390','w758152052','w688536584','w637426826']);
const across=(parts,z)=>{
  const out=[];
  for(const {l} of parts)for(const [a,b] of spans(l)){
    if(Math.abs(b[1]-a[1])<.02||z<Math.min(a[1],b[1])||z>=Math.max(a[1],b[1]))continue;
    const t=(z-a[1])/(b[1]-a[1]);out.push(a[0]+(b[0]-a[0])*t);
  }
  return out;
};
export function fitsTubun(K,a,b,w,minimum=.055){
  const l=Math.hypot(b[0]-a[0],b[1]-a[1]);
  if(l<.01)return false;
  const nx=(a[1]-b[1])/l,nz=(b[0]-a[0])/l,h=w/2, steps=Math.max(2,Math.ceil(l*2));
  for(let i=0;i<=steps;i++)for(const off of [-h,0,h]){
    const x=a[0]+(b[0]-a[0])*i/steps+nx*off,z=a[1]+(b[1]-a[1])*i/steps+nz*off;
    if(K.road(x,z)<minimum||K.bld(x,z)<minimum)return false;
  }
  return true;
}
export function planTubunPublic(roads,blds){
  const dry=roads.filter(r=>!r.y), K=clearance(dry,blds,Z);
  const walks=TUBUN_PUBLIC_WALK.filter(([a,b,w])=>fitsTubun(K,a,b,w));
  const plants=beds.flatMap(([x,z],i)=>{
    const a=[x-1.30*u,z-1.30*v],b=[x+1.30*u,z+1.30*v];
    return fitsTubun(K,a,b,2.31,.28)&&!tubunJpoClear(x,z,.85)?[{a,b,w:2.25,i}]:[];
  });
  const nw=dry.filter(r=>nearNW.has(r.id)),se=dry.filter(r=>nearSE.has(r.id));
  const mids=[];
  // Small concrete separator on the positively verified envelope of the
  // paired lanes. Leave junction mouths, close approaches and tangent toes open.
  for(const [s,e] of [[293,308],[331,371]]){
    let a=null;
    for(let z=s;z<=e;z+=.80){
      const X=across(nw,z),Y=across(se,z);
      const match=X.flatMap(x=>Y.map(y=>[x,y])).filter(([x,y])=>x<y&&y-x>11&&y-x<22);
      const p=match.length===1?[(match[0][0]+match[0][1])/2,z]:null;
      if(a&&p&&fitsTubun(K,a,p,.31,.07))mids.push([a,p]);
      a=p;
    }
  }
  return {walks,plants,mids,K};
}
