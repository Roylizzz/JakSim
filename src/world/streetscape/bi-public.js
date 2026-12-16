// Budi Kemuliaan's two carriageways and the visible part of Kebon Sirih.
// Preserve OSM direction, existing private access boundaries and at-grade
// zebra routing. Inherited whole-road widths in the split used to be put
// on *each* carriageway. The February–November 2026 MRT programme supports
// two travel lanes per direction at the eastern Budi throat, not four
// on one branch. Widths are fitted simulation dimensions, not a survey.
const biPair = new Set(['w692222151','w812717597']);
const budiEnds = new Set(['w449551359','w452025608','w812717596','w762051410']);
const budiGeometry={
  w692222151:[-688,-326,-577,-329],w812717597:[-576,-322.5,-667.5,-321.5],
  w449551359:[-577,-329,-550.5,-334.5],w452025608:[-678.5,-322,-688,-326],
  w812717596:[-667.5,-321.5,-678.5,-322],w762051410:[-541,-305.5,-576,-322.5]
};
const kebon = new Set(['w28216264','w594852448']);
const hostBridge='w761588429', tail='w761588428';
const relevant = new Set([...biPair,...budiEnds,...kebon,hostBridge,tail,
  'w18077710','w28948337','w28932382','w755775495','w540382604']);
const ground = r => r && !r.y && !r.ly && !r.tn && !r.underpass;
const node = (p,i,x,z,q) => p[i]*q===x && p[i+1]*q===z;

function pinRoad(r,x,z,q) {
  if(!ground(r)||!r.p)return;
  const p=r.p.slice();
  let hit=p.some((_,i)=>i%2===0&&node(p,i,x,z,q));
  if(!hit) for(let i=0;i+2<p.length;i+=2){
    const ax=p[i]*q,az=p[i+1]*q,dx=p[i+2]*q-ax,dz=p[i+3]*q-az;
    const t=((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz);
    if(t>0&&t<1&&Math.hypot(ax+dx*t-x,az+dz*t-z)<.51){
      p.splice(i+2,0,x/q,z/q);hit=true;break;
    }
  }
  if(!hit)return;
  r.p=p;r._pts=undefined;
  const pins=(r._biPins ||= []);
  if(!pins.some(([X,Z])=>X===x&&Z===z))pins.push([x,z]);
}

export function prepareBiPublic(roads,q) {
  const owned=new Set();
  if(q!==.5)return owned;
  const byId=new Map(roads.filter(r=>relevant.has(r.id)).map(r=>[r.id,r]));
  const same = (id,name,c)=> {
    const r=byId.get(id);
    return r?.p && r.n===name && r.c===c && r;
  };
  const budi='Jalan Budi Kemuliaan';
  const onBudi=id=>same(id,budi,'secondary');
  const fits=id=>{
    const r=onBudi(id);
    const [x,z,u,v]=budiGeometry[id];
    return ground(r) && r.o===1 && (r.w===8 || r._biFitted) &&
      node(r.p,0,x,z,q) && node(r.p,r.p.length-2,u,v,q);
  };
  if([...biPair,...budiEnds].every(fits)){
    for(const id of biPair) {
      const r=byId.get(id);
      r.w=6.18;r.ln=2;r._biOuterWalk=true;r._biFitted=true;
    }
    for(const id of budiEnds) {
      const r=byId.get(id);
      // Short taper links keep their source lane count, except for the
      // 21 m eastbound approach which is continuous with the two-lane pair.
      r.w=id==='w449551359'||id==='w762051410'?6.18:4.25;
      if(id==='w449551359')r.ln=2;
      r._biOuterWalk=id==='w449551359'||id==='w762051410';r._biFitted=true;
    }
    const med=byId.get('w755775495');
    if(ground(med)&&med.c==='residential'&&node(med.p,0,-678.5,-329.5,q))
      pinRoad(byId.get('w692222151'),-678.5,-329.5,q);
  }
  if([...kebon].every(id=>{
    const r=same(id,'Jalan Kebon Sirih','primary');
    return ground(r)&&r.o===1&&r.ln===2;
  })) {
    for(const id of kebon)byId.get(id)._biOuterWalk=true;
    const local=byId.get('w28948337');
    if(ground(local)&&node(local.p,0,-832.5,-82,q))pinRoad(byId.get('w594852448'),-832.5,-82,q);
  }
  const lane=byId.get('w28932382'),host=onBudi('w18077710');
  if(ground(host)&&ground(lane)&&lane.p?.some((_,i)=>i%2===0&&node(lane.p,i,-1018.5,-409.5,q))){
    pinRoad(host,-1018.5,-409.5,q);
    if(host._biPins?.some(([x,z])=>x===-1018.5&&z===-409.5))owned.add('syn_ta13_ta_timur');
  }
  const west=onBudi(tail),bridge=onBudi(hostBridge);
  if(!ground(west)||!bridge||!bridge.y||bridge.o!==0||west.o!==0||
     !node(bridge.p,bridge.p.length-2,-1040.5,-417,q))return owned;
  if(node(west.p,0,-1042,-417.5,q)){
    // Merge the real abutment into the adjacent at-grade way. The old
    // 1.58 m standalone stitch was too short for the native vehicle graph.
    west.p=[...bridge.p.slice(-2),...west.p];west._pts=undefined;
  }
  if(node(west.p,0,-1040.5,-417,q)){
    // The repaired west bank is also at grade. Do not leave a 55 cm
    // drop at a seam just because the source's dangling end lacked a ramp.
    const east=onBudi('w18077710');
    if(ground(east)&&node(east.p,east.p.length-2,-1022.5,-411,q))bridge.rp=[1,1];
    owned.add('syn_tas_bk_split');
  }
  return owned;
}
