import { civicKit } from './civic-kit.js';

// PCP Lot 10: PDW project sections and exterior photos show open silver
// slats over the west approach, and a stone walk beside raised planting.
// https://pdw.co.id/work/pacific-century-place-scbd-jakarta-27
// https://pdw.co.id/work/pcp-tower-55
// OSM fixes the plan; hardware, planting spacing and heights are approximate.
export const PCP_ARRIVAL_BEDS = [
  [[-2149,4862],[-2147.0,4863.7],[-2146.35,4887.5],[-2149.4,4889.3],[-2150.6,4884.9]],
  [[-2151,4894],[-2148.55,4893.4],[-2147.55,4902.2],[-2150.75,4903.9]],
];

export function axisSlots(ring,z) {
  const ps=[];
  for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length];
    if((a[1]>z)===(b[1]>z)) continue;
    const t=(z-a[1])/(b[1]-a[1]);
    ps.push(a[0]+(b[0]-a[0])*t);
  }
  ps.sort((a,b)=>a-b);
  return Array.from({length:Math.floor(ps.length/2)},(_,i)=>[ps[i*2],ps[i*2+1]]);
}

export function buildPcpWestCanopy(ctx,{fid,ring}) {
  const { box,ext,hollowParapet,frame,safeInset }=ctx.LK;
  const {white,tones,soil,deck}=civicKit(ctx);
  const put=(m,g)=>ctx.LMK.put(m,g,fid);
  const roof=safeInset(ring,.38);
  const z0=Math.min(...roof.map(p=>p[1])), z1=Math.max(...roof.map(p=>p[1]));
  put(white,hollowParapet(roof,7.95,8.67,0,.42));
  // Profile blades run from the lobby edge out to the fascia. A slim return
  // underneath projects a few centimetres, casting the documented stripes.
  for(let z=z0+.62;z<z1-.62;z+=1.52) for(const [a,b] of axisSlots(roof,z)){
    const L=b-a-.34;
    if(L<1.15) continue;
    const f=frame((a+b)/2,z,0);
    put(tones[2],box(f,0,0,8.08,L,.34,.21));
    put(white,box(f,0,0,8.40,L,.10,.32));
  }
  for(const e of ctx.LK.edges(roof,3.0)) {
    const f=frame((e.a[0]+e.b[0])/2,(e.a[1]+e.b[1])/2,Math.atan2(e.t[1],e.t[0]));
    put(deck,box(f,0,0,7.96,e.l-.13,.31,.38));
  }
  // Fit only small, site-specific islands to the unused shoulder of the
  // driveway. Never narrow the existing moving lane or its pavement.
  if(!ctx.roadIntel) return;
  const plants=[];
  const opt={driveOnly:false,maxDist:12};
  const clear=p=>ctx.roadIntel.minGroundEdgeClearance(...p,opt)>.59;
  for(let i=0;i<PCP_ARRIVAL_BEDS.length;i++){
    const q=PCP_ARRIVAL_BEDS[i];
    if(!q.every(clear)) continue;
    put(tones[2],ext([q],-.12,.42));
    put(soil,ext([safeInset(q,.15)],.41,.48));
    const zs=q.map(p=>p[1]);
    for(let z=Math.min(...zs)+1;z<Math.max(...zs)-.8;z+=1.32) for(const [a,b] of axisSlots(q,z)){
      if(b-a<.9) continue;
      const x=(a+b)/2 + .23*Math.sin(z*2);
      for(const shift of [0,.31]){
        const x0=x+shift,z0=z-.22*shift;
        if(!clear([x0,z0])) continue;
        const pScale=.84+.14*Math.cos(z0*3);
        plants.push([x0,.49,z0,z*.72,pScale,pScale*.85,pScale,.16,.44,.18,shift?'shrubGrass':'shrubPucuk']);
      }
    }
  }
  if(plants.length){
    if(ctx.streetStreamer?.enqueueShrubs) ctx.streetStreamer.enqueueShrubs('pcp-west-arrival',plants);
    else (globalThis.__EXTRA_SHRUBS ||= []).push(...plants);
  }
}
