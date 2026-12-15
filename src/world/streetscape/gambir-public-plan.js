// Public Gambir street evidence lives in docs/research/gambir-station.md.
export const GAMBIR_PJ_ID = 'w18076635';
export const GAMBIR_PEDESTRIAN_SPINE = 'w1160588272';

// Curated representations for three named stop types that sometimes share
// duplicate OSM platform/stop_position nodes. Never promote curbside to BRT.
const STOPS = [
  {key:'station', name:'Stasiun Gambir', at:[415,-682], way:'w29713020'},
  {key:'station-south', name:'Stasiun Gambir', at:[440,-606.5], way:'w29713020', shelter:true},
  {key:'opposite', name:'Seberang Stasiun Gambir', at:[425,-740], way:'w109069460'},
  {key:'gallery', name:'Galeri Nasional', at:[479.5,-560], way:'w109069460'},
];
export const GAMBIR_CURBSIDE = Object.freeze(STOPS);
export function gambirStopRecord(x,z,n) {
  return STOPS.find(s=>n===s.name && Math.hypot(x-s.at[0],z-s.at[1])<8);
}

// Projection onto the actual compiled, filleted road. Works when the
// source ways' winding/segmentation differ between the two shipped atlases.
export function gambirProject(pl,x,z) {
  let best=null, d2=Infinity;
  for(let i=1;i<pl.p.length;i++) {
    const [ax,az]=pl.p[i-1], [bx,bz]=pl.p[i], dx=bx-ax,dz=bz-az,l=Math.hypot(dx,dz);
    if(l<.01)continue;
    const t=Math.max(0,Math.min(l,((x-ax)*dx+(z-az)*dz)/l));
    const X=ax+t*dx/l,Z=az+t*dz/l, d=(x-X)**2+(z-Z)**2;
    if(d<d2){d2=d;best={at:pl.c[i-1]+t,x:X,z:Z,tx:dx/l,tz:dz/l,error:Math.sqrt(d)};}
  }
  return best;
}

export function gambirCurbApproaches(roads,intel) {
  return STOPS.flatMap(s=>{
    const rd=roads.find(rd=>rd.r.id===s.way&&!rd.r.y&&!rd.r.underpass);
    if(!rd)return [];
    const p=gambirProject(rd.pl,...s.at);
    if(!p||p.error>15)return [];
    const flip=Math.sign((s.at[0]-p.x)*p.tz-(s.at[1]-p.z)*p.tx);
    // A second nearby carriageway can be closer than one end of our stop.
    // Move outward only, never to the opposite side or next street.
    const nx=p.tz*flip,nz=-p.tx*flip;
    for(const pad of (s.shelter?[2.55,3.15,3.85,4.55]:[1.48,2.12,2.77,3.42])){
      const d=rd.r.w*.5+pad;
      const x=p.x+nx*d,z=p.z+nz*d;
      if(intel.checkSegmentSpanClear(x,z,p.tx,p.tz,s.shelter?3.3:.8,s.shelter?1.05:.54,.14))
        return [{...s,p:p.at,rd,x,z,tx:-nz,tz:nx,nx,nz}];
    }
    return [];
  });
}

// One existing crossing only. Exact original geometry (both vintages
// contain this two-point OSM way); no inference of an additional zebra
// onto the divided Merdeka Timur arterial further south.
export function isGambirPejambonXw(a,q){
  if(q!==.5||a.length!==4)return false;
  return (a[0]===821&&a[1]===-1611&&a[2]===819&&a[3]===-1618)||
    (a[2]===821&&a[3]===-1611&&a[0]===819&&a[1]===-1618);
}
export function gambirPejambonLanding(rd,intel) {
  if(rd.r.id!==GAMBIR_PJ_ID||rd.r.y||rd.r.underpass)return null;
  const p=gambirProject(rd.pl,409.5,-809);
  if(!p||p.error>1.9||p.at<4||p.at>rd.pl.L-4)return null;
  const hw=rd.r.w*.5;
  const xy=d=>[p.x+p.tz*d,p.z-p.tx*d];
  const edges=[];
  for(const side of [-1,1]){
    // The north approach contains an adjacent BRT lane. Land on the first
    // continuous island clear of ALL carriageways, including that lane.
    let edge=null;
    for(let d=hw+.1;d<=hw+7;d+=.10){
      const edgePoint=xy(side*d), p2=xy(side*(d+1.85));
      if(intel&&!intel.checkSegmentSpanClear((edgePoint[0]+p2[0])*.5,(edgePoint[1]+p2[1])*.5,
        p.tx,p.tz,1.48,.925,.025))continue;
      edge=d;break;
    }
    if(edge===null)return null;
    edges.push(edge);
  }
  return {...p,rd,hw,edges,start:xy(-edges[0]-1.18),end:xy(edges[1]+1.18),cut:[p.at-1.79,p.at+1.79,true]};
}
export const GAMBIR_NORTH_TAXI = Object.freeze({x:283.15,z:-844.65,width:5.2,length:13.0});
