// OpenStreetMap, JKP7 (0.5 m cells). See docs/research/thamrin-crossings.md.
// A crossing *way* can wrap a whole junction, and a single arm can span
// several ways. Split at corners, not road centre lines or atlas way IDs.
const junctions = [
  {
    name:'kebon-sirih',
    ways:[
      ['w1370010733',[-521,-51.5,-513,-52,-483,-53,-479,-53.5,-476,-48,-475,-38.5,-473.5,-28.5,-475.5,-24,-476.5,-23,-480.5,-22.5,-511.5,-20.5,-520,-20.5,-521.5,-22,-522.5,-28,-522.5,-37.5,-523,-48,-522.5,-49,-521,-51.5]]
    ],
    // Thamrin first, then the two cross-street approaches. The rendered
    // carriageways are wider than the outermost crossing nodes; continue
    // to their sidewalks, without continuing the paint past the asphalt.
    hosts:['w449551337','w450695543','w845235177','w521425771','w28216264','w594852448','w756138856','w756139322'],
    arms:[
      [-524,-51.5,-473.5,-53.5], [-522.5,-20.5,-471,-23],
      [-524.5,-47,-523.75,-24], [-472,-47,-470.5,-25],
    ],
  },
  {
    name:'sarinah',
    ways:[
      ['w511659074',[-476.5,361,-485.5,361,-495.5,360.5,-505.5,360]],
      ['w762027855',[-476.5,361,-465,361.5,-465.5,371.5]],
      ['w762027857',[-505.5,360,-513.5,360,-514,369,-514.5,378,-515,386.5,-507.5,386.5]],
      ['w762027858',[-465.5,380.5,-465.5,371.5]],
      ['w762027859',[-465.5,380.5,-466,388.5,-478,388,-486.5,388,-492,387.5,-497,387.5,-507.5,386.5]]
    ],
    hosts:['w521425772','w1252899185','w453439714','w629731294','w492263527','w492263526','w556966711','w814834842'],
    arms:[
      [-515,360,-465,361.5], [-517,386.5,-466,388.5],
      [-516,363.5,-517.25,383], [-465.2,365,-465.8,385],
    ],
  }
];

// One-way ribbon splits at service accesses or busway transitions. These
// are not additional crossing points four metres either side of a split.
const splits = [
  ['w449551297','w845235177',-508,97],
  ['w521425771','w1252899185',-473,265],
  ['w1252888133','w449551297',-501.5,302.5],
  ['w1107211035','w450711235',-489.5,684.5],
  ['w450711235','w1107211034',-492,781],
];

function segment(ax,az,bx,bz,radius) {
  const dx=bx-ax,dz=bz-az,inv=1/(dx*dx+dz*dz||1),lo=Math.min(az,bz)-radius,hi=Math.max(az,bz)+radius;
  return (x,z,pad)=>{
    if(z<lo-pad||z>hi+pad)return false;
    const r=radius+pad;
    const t=Math.min(1,Math.max(0,((x-ax)*dx+(z-az)*dz)*inv));
    return (x-ax-dx*t)**2+(z-az-dz*t)**2 < r*r;
  };
}

export function prepareThamrinFrontage(DX,q,roads,PL) {
  if(q!==.5 || !DX.xw?.d?.length)return;
  const local=new Map();
  for(const rd of roads) {
    const {r,pl}=rd;
    if(r.y||r.ly||r.tn||r.bk||r.underpass||rd.yfn||!r.id)continue;
    if(pl.p.some(([x,z])=>x>=-542&&x<=-451&&z>=-60&&z<=825))local.set(r.id,rd);
  }
  const omit=new Set(), arms=new Map(), owned=new Set(), mute=new Map(), cuts=new Map();
  const keepClear=[];
  for(const {name,ways,hosts,arms:lines} of junctions) {
    if(!hosts.every((id,i)=>{
      const r=local.get(id)?.r;
      return i<4 ? r?.c==='primary'&&r.w===16.7 : r?.c===(name==='sarinah'?'secondary':'primary');
    }))continue;
    // Legacy carries the footways but lacks metadata IDs. Canonical
    // compacts the footways into DX.xw + xwMeta. Require exact paths
    // and their corresponding identity in whichever format is present.
    const rows=ways.map(([id,path])=>{
      const r=local.get(id)?.r;
      if(!DX.xwMeta?.d && (r?.c!=='footway'||r.w!==2))return;
      const i=DX.xw.d.findIndex(a=>a.length===path.length && a.every((v,k)=>v*q===path[k]));
      if(i<0 || (DX.xwMeta?.d && !DX.xwMeta.d.some(m=>m.i===i && m.id===id)))return;
      return DX.xw.d[i];
    });
    if(!rows.every(Boolean))continue;
    for(const a of rows)omit.add(a);
    for(const [id] of ways)owned.add(id);
    lines.forEach((line,i)=>{
      arms.set(line.map(v=>v/q),name+'-'+['north','south','west','east'][i]);
      keepClear.push(segment(...line,1.85));
    });
  }
  if(!arms.size)return;
  for(const [a,b,x,z] of splits){
    const left=local.get(a),right=local.get(b);
    if([left,right].every(rd=>rd?.r.c==='primary'&&rd.r.o===1&&rd.r.n==='Jalan Mohammad Husni Thamrin') &&
       left.pl.p.at(-1)[0]===x && left.pl.p.at(-1)[1]===z && right.pl.p[0][0]===x && right.pl.p[0][1]===z){
      mute.set(a,(mute.get(a)||0)|32);
      mute.set(b,(mute.get(b)||0)|16);
    }
  }
  // Follow each service ribbon all the way through a driveway throat.
  // Several are split at an intermediate OSM node *inside* the sidewalk.
  for(const {r,pl} of local.values()){
    if(r.c!=='service' || (r.w!==3.2&&r.w!==3.5))continue;
    for(let i=1;i<pl.p.length;i++){
      const [x,z]=pl.p[i-1],[u,v]=pl.p[i];
      if(Math.abs(u-x)<Math.abs(v-z) || Math.max(x,u)< -531 || Math.min(x,u)> -455)continue;
      keepClear.push(segment(x,z,u,v,r.w*.5+.2));
    }
  }
  // The source footways run *inside* the widened avenue. Re-seat the
  // two walks against the final road edges. Keep the plaza-side leads,
  // Jl Sunda turn and every vehicular centreline unchanged.
  const walks=new Set(), walkClear=[];
  if(owned.has('w762027859') && PL) {
    for(const [id,side,ids] of [
      ['w1558807237',-1,['w453439714']],
      ['w1514024005',1,['w629731294','w450695544','w450695539']],
    ]){
      const walk=local.get(id),carriers=ids.map(k=>local.get(k));
      if(walk?.r.c!=='footway'||walk.r.w!==2||!carriers.every(rd=>rd?.r.c==='primary'))continue;
      const line=walk.pl.p.map(p=>{
        const [x,z]=p;
        if(side===1 ? (x> -469||z<400||z>530.5) : (x< -522||x> -511||z<386.5||z>438))return p;
        let edge=-Infinity;
        for(const {r,pl} of carriers)for(let i=1;i<pl.p.length;i++){
          const [a,b]=pl.p[i-1],[u,v]=pl.p[i];
          if(v===b)continue;
          const t=Math.max(0,Math.min(1,(z-b)/(v-b)));
          const dz=z-b-t*(v-b), radius=r.w/2+1.5;
          if(Math.abs(dz)<radius)edge=Math.max(edge,(a+(u-a)*t)*side+Math.sqrt(radius*radius-dz*dz));
        }
        const fit=side*edge;
        return Math.abs(fit-x)<6 ? [fit,z] : p;
      });
      walk.pl=new PL(line);
      walks.add(id);
      for(let i=1;i<line.length;i++)walkClear.push(segment(...line[i-1],...line[i],1.05));
    }
  }
  const reserved=(x,z,pad=0)=>{
    if(x< -535-pad||x> -451+pad||z< -58-pad||z>820+pad)return false;
    for(const hit of keepClear)if(hit(x,z,pad))return true;
    return false;
  };
  // Intersect the final left and right kerb positions independently.
  // The coarse furniture samples are 4.2 m apart; an entire crossing
  // can otherwise disappear between adjacent vertices of the kerb.
  for(const {r,pl} of local.values()){
    if(!['primary','secondary','busway'].includes(r.c))continue;
    if(r.n!=='Jalan Mohammad Husni Thamrin' && !pl.p.some(([x,z])=>x>=-526&&x<=-464&&(Math.abs(z+36)<20||Math.abs(z-374)<17)))continue;
    const rad=r.w/2+.16;
    for(const side of [1,-1]){
      const spans=[];
      let start=null;
      for(let j=0;j<=Math.ceil(pl.L*4);j++){
        const s=Math.min(pl.L,j*.25);
        const [x,z,tx,tz]=pl.at(s);
        const hit=reserved(x+tz*side*rad,z-tx*side*rad,.23);
        if(hit && start===null)start=s-.25;
        if((!hit||s===pl.L) && start!==null){spans.push([start,s+.01,true]);start=null;}
      }
      if(spans.length){
        if(!cuts.has(r.id))cuts.set(r.id,new Map());
        cuts.get(r.id).set(side,spans);
      }
    }
  }
  // The east service entrance branches four ways. All four ribbons
  // meet at their endpoints, so coarse consecutive kerb vertices can
  // close its entire western mouth on either atlas.
  const hub=['w458631465','w458631468','w458631462','w974896163'].map(id=>local.get(id));
  if(hub.every((rd,i)=>{
    if(rd?.r.c!=='service'||rd.r.w>3.5)return false;
    const [x,z]=rd.pl.p.at(i<2?0:-1);
    return x===-470.5&&z===685;
  }))for(const [i,{r,pl}] of hub.entries()){
    const s=i<2?0:pl.L, d=r.w/2+.4;
    const opening=[[s-d,s+d,true]];
    cuts.set(r.id,new Map([[1,opening],[-1,opening]]));
  }
  keepClear.push(...walkClear);
  return {omit,arms,owned,mute,cuts,walks,reserved};
}
