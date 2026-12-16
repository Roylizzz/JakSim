import { difference } from 'polyclip-ts';

export const MTA_MALL='w156924651';
export const MTA_DROP='w1118798172', MTA_WALK='syn_mta_lobby_walk';
export const MTA_PARK='syn_mta_south_parking';
export const MTA_PARK_MOUTHS=[
  {id:'w1221908136', p:[-3823.5,-431.5], from:[-3812.5,-435], label:'PARK IN'},
  {id:'w1221908137', p:[-3822.5,-427], from:[-3808.5,-429], label:'PARK OUT'},
];
// Separate, mapped one-way throats, connected by a covered simulated
// transfer behind the podium. No new public shortcut; no claim about the
// actual basement's turn geometry or number of levels.
export const MTA_PARK_PATH=[
  MTA_PARK_MOUTHS[0].p,[-3832,-430],[-3841,-432.5],[-3848,-433.5],
  [-3851.5,-431],[-3853,-427.5],[-3851,-424],[-3846,-422.5],
  [-3839,-423.5],[-3831,-425.5],MTA_PARK_MOUTHS[1].p
];
// The mapped cross-over remains w1316224581. This link does not join the
// other carriageway through its island/planters and does not take vehicles.
export const MTA_WALK_PATH=[
  [-3807.5,-485.5],[-3816,-485.5],[-3818.5,-491],[-3820.5,-496],
  [-3827,-500.5],[-3833.5,-511],[-3838.5,-519],[-3841,-525],
  [-3841.5,-529],[-3841.5,-532],[-3841.5,-535.5],[-3839.5,-541]
];
const inOut = {
  w1153134490:[0,[-3811,-604],[-3800,-598.5]],
  w462712295:[1,[-3811,-604],[-3828,-564]],
  w1118798172:[1,[-3828,-564],[-3822.5,-497.5]],
  w368051222:[1,[-3822.5,-497.5],[-3814.5,-500]],
  w759852083:[1,[-3814.5,-500],[-3809,-501.5]],
  w453254606:[1,[-3822.5,-497.5],[-3812.5,-435]],
  w1221908136:[1,[-3812.5,-435],MTA_PARK_MOUTHS[0].p],
  w1221908137:[1,MTA_PARK_MOUTHS[1].p,[-3808.5,-429]]
};

export function prepareMtaAccess(roads,q,buildings) {
  if(q!==.5 || !buildings?.some(r=>r.id===MTA_MALL) || roads.some(r=>r.id===MTA_PARK))return;
  const map=new Map();
  for(const r of roads) if(inOut[r.id] || r.id==='w1316224581'){
    if(map.has(r.id)||!r.p||r.y||r.ly||r.underpass)return;
    map.set(r.id,r);
  }
  for(const [id,[one,start,end]] of Object.entries(inOut)){
    const r=map.get(id);
    if(!r || r.c!=='service' || r.o!==one ||
      r.p[0]*q!==start[0] || r.p[1]*q!==start[1] ||
      r.p.at(-2)*q!==end[0] || r.p.at(-1)*q!==end[1])return;
  }
  const walk=map.get('w1316224581');
  if(walk?.c!=='footway'||walk.p[0]*q!==MTA_WALK_PATH[0][0]||walk.p[1]*q!==MTA_WALK_PATH[0][1])return;
  for(const id of Object.keys(inOut)) {
    const r=map.get(id);
    r.w=Math.max(r.w,3.5);
    r._garageThroat=true;
    r._garageUnmarked=true;
    r._noSw=true;
  }
  // Preserve both graph endpoints and tune only the interior bends to leave
  // a walk against the real curved plinth. No public geometry is widened.
  const drop=map.get(MTA_DROP);
  if(drop.p.length===16 && drop.p[8]*q===-3840 && drop.p[9]*q===-533.5) {
    drop.p=drop.p.map((v,i)=>[4,6,8,10,12].includes(i)?v+2:v);
    drop._pts=undefined;
  }
  for (const [id,c,p,w,o] of [[MTA_PARK,'service',MTA_PARK_PATH,3.5,1],
    [MTA_WALK,'footway',MTA_WALK_PATH,1.60,0]]) {
    roads.push({id,k:'r',c,n:c==='footway'?'Taman Anggrek Lobby Walk':undefined,
      p:p.flat().map(v=>v/q),w,ln:1,o,_noSw:true,_garageThroat:c==='service',_garageUnmarked:true});
  }
}
function ribbon(a,b,w,front=0,back=0) {
  const dx=b[0]-a[0],dz=b[1]-a[1],d=Math.hypot(dx,dz),tx=dx/d,tz=dz/d;
  return [a,b,b,a,a].map(([x,z],i)=>{
    const u=i===1||i===2?back:-front, v=(i===1||i===0||i===4)?w:-w;
    return [x+tx*u-tz*v,z+tz*u+tx*v];
  });
}
function closed(ring) {
  const a=ring[0],b=ring.at(-1);
  return a[0]===b[0]&&a[1]===b[1]?ring:[...ring,a];
}
export function cutMtaPodium(ring) {
  const clips=MTA_PARK_PATH.slice(1).map((p,i)=>[ribbon(MTA_PARK_PATH[i],p,2.02,1.6,1.6)]);
  return difference([closed(ring)],clips).map(poly=>poly.map(r=>r.slice(0,-1)));
}
