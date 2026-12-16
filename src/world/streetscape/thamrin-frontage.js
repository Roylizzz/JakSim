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

// sd is local to each busway, (+tz,-tx). The two lines have opposite
// directions; -1 faces the shared platform on BOTH. Keep road-side dividers.
export function platformEdge(id,side,z) {
  return side===-1 && z>=389.35 && z<=535.65 && (id==='w453631218'||id==='w721544619');
}

// The canonical importer used the width of a two-way service for each
// directional bus track. Match the measured legacy section between the
// Patung Kuda tangent, Kebon Sirih, HI and the Dukuh Atas approach.
const tracks = new Set([
  'w1370010725','w1370010726','w1370010727','w1370010729',
  'w449670332','w453631217','w1249856043','w1252846327','w485764793','w1214084110',
]);
const eastCar = ['w1263586497','w449551306','w1288769140','w1105764508','w689908508'];
const westCar = ['w1263586498','w453253828','w453253827','w696144790','w453253826'];
export function fitThamrinWidth(r) {
  if (r.o!==1 || r.y || r.underpass) return;
  if (r.c==='busway' && r.ln===2 && r.w===7.4 && tracks.has(r.id)) {
    r.w=3.6; r.ln=1;
  }
  // Raw width 5 m for *four* through lanes (1.25 m each) ended
  // abruptly at a 13.4 m deck. Preserve lane count and traffic nodes.
  if (r.c==='primary' && r.w===5 && r.n==='Jalan Jenderal Sudirman') {
    if (r.ln===4 && eastCar.includes(r.id)) r.w=12.4;
    if (r.ln===3 && r.id==='w449551298') r.w=9.9;
  }
}

const tosari = [-450,1556,-455.5,1551,-465,1543.5,-466,1543.5,-466.5,1543.5,-475,1544,
  -482.5,1544,-487,1544,-486.5,1555.5,-489.5,1555.5,-497,1556,-501,1556,-506.5,1556];

// Project the two mapped cycleways out of the travel lanes. Re-sample
// on both polylines so an intermediate kink cannot swallow the track.
// Keep the transition nodes at the slip and elevated deck untouched.
function fitTracks(local,PL,walks,cycle,flanks) {
  for (const [id,sign,ids,peds] of [
    ['w1263520655',1,eastCar,['w1263586493','w1263586489','w1263520672']],
    ['w1263553276',-1,westCar,['w1263586480','w1214084107','w1263586466']],
  ]) {
    const track=local.get(id), lanes=ids.map(k=>local.get(k));
    if (track?.r.c!=='cycleway'||!lanes.every(d=>d?.r.c==='primary'&&d.r.o===1)) continue;
    const segs=lanes.flatMap(({r,pl})=>pl.p.slice(1).map(([x,z],i)=>{
      const [a,b]=pl.p[i], slope=(x-a)/(z-b || 1);
      return {a,b,z,slope,edge:Math.hypot(1,slope)*(r.w*.5+.43)};
    }));
    const lo=Math.min(track.pl.p[0][1],track.pl.p.at(-1)[1]);
    const hi=Math.max(track.pl.p[0][1],track.pl.p.at(-1)[1]);
    const curb=z=>{
      let out=-Infinity;
      for (const s of segs) {
        if (z<Math.min(s.b,s.z)-1 || z>Math.max(s.b,s.z)+1) continue;
        out=Math.max(out,(s.a+(z-s.b)*s.slope)*sign+s.edge);
      }
      return out;
    };
    const line=[];
    for(let i=1;i<track.pl.p.length;i++) {
      const [a,b]=track.pl.p[i-1],[x,z]=track.pl.p[i];
      const count=Math.ceil(Math.hypot(x-a,z-b)/3);
      for(let k=0;k<count;k++) {
        const p=a+(x-a)*k/count,q=b+(z-b)*k/count;
        const ease=Math.max(0,Math.min(1,(q-lo)/12,(hi-q)/12));
        const off=Math.max(0,curb(q)+track.r.w*.52-sign*p);
        line.push([p+off*sign*ease,q]);
      }
    }
    line.push(track.pl.p.at(-1));
    track.pl=new PL(line);
    cycle.add(id);
    for(const key of ids) if (key!=='w1263586497') flanks.add(key);
    const bikeAt=z=>{
      for (let i=1;i<line.length;i++) {
        const [a,b]=line[i-1],[x,u]=line[i];
        if(z<Math.min(b,u)||z>Math.max(b,u)||u===b) continue;
        return sign*(a+(x-a)*(z-b)/(u-b));
      }
      return -Infinity;
    };
    // Keep pedestrian through-routes on the far side, without relocating
    // crossing or portal ways. Their tactile finish belongs on the walk.
    for (const key of peds) {
      const walk=local.get(key);
      if(walk?.r.c!=='footway')continue;
      const path=[];
      // Some mapped walks have one 198 m chord. Fitting just the end
      // nodes leaves pedestrians in the bike lane for most of a block.
      for(let i=1;i<walk.pl.p.length;i++){
        const [a,b]=walk.pl.p[i-1],[x,z]=walk.pl.p[i];
        const count=Math.ceil(Math.hypot(x-a,z-b)/2.5);
        for(let k=0;k<count;k++){
          const u=a+(x-a)*k/count,v=b+(z-b)*k/count;
          if((i===1&&!k) || v<lo || v>hi) { path.push([u,v]); continue; }
          const edge=bikeAt(v)+(track.r.w+walk.r.w)*.5+.32;
          path.push([sign*Math.max(sign*u,edge),v]);
        }
      }
      path.push(walk.pl.p.at(-1));
      walk.pl=new PL(path);
      walks.add(key);
    }
  }
}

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
    if(pl.p.some(([x,z])=>x>=-554&&x<=-430&&z>=-310&&z<=2015))local.set(r.id,rd);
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
  // w1214084109 exceeds the generic 42 m single-span cap. It is one
  // staggered pedestrian crossing through a refuge, not a diagonal shortcut.
  const ti=DX.xw.d.findIndex(a=>a.length===tosari.length && a.every((v,k)=>v*q===tosari[k]));
  if (ti>=0 && (DX.xwMeta?.d ? DX.xwMeta.d.some(m=>m.i===ti&&m.id==='w1214084109')
      : local.get('w1214084109')?.r.c==='footway') &&
      ['w1263586498','w449551306','w485764793','w1214084110'].every(id=>local.has(id))) {
    omit.add(DX.xw.d[ti]);
    owned.add('w1214084109');
    arms.set(tosari.map(v=>v/q),'tosari-zigzag');
    for(let j=2;j<tosari.length;j+=2)keepClear.push(segment(...tosari.slice(j-2,j+2),1.85));
  }
  const crossings=keepClear.slice();
  const crossing=(x,z,pad=0)=>x>=-551-pad && x<=-424+pad && z>=-306-pad && z<=2010+pad &&
    crossings.some(hit=>hit(x,z,pad));
  // Follow each service ribbon all the way through a driveway throat.
  // Several are split at an intermediate OSM node *inside* the sidewalk.
  for(const {r,pl} of local.values()){
    if(!['service','primary_link','tertiary_link'].includes(r.c) || !r.w || r.w>8) continue;
    for(let i=1;i<pl.p.length;i++){
      const [x,z]=pl.p[i-1],[u,v]=pl.p[i];
      if(Math.abs(u-x)<Math.abs(v-z) || Math.max(x,u)< -544 || Math.min(x,u)> -439)continue;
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
  const cycle=new Set(), flanks=new Set();
  if(PL)fitTracks(local,PL,walks,cycle,flanks);
  // Do not create a crosswalk at the ends of motorway-width lane
  // continuations or on the HI circle. Preserve actual OSM lines.
  for (const {r} of local.values()) {
    if (['w453439709','w453439715','w449551312','w449551295','w1263586497',
      'w1075646689','w1075646690','w1075646691','w449551329','w1252888132',
      'w453253826','w453253827','w696144790','w689908508','w1288769140','w1105764508'].includes(r.id)) mute.set(r.id,48);
  }
  const reserved=(x,z,pad=0)=>{
    if(x< -551-pad||x> -428+pad||z< -306-pad||z>2010+pad)return false;
    for(const hit of keepClear)if(hit(x,z,pad))return true;
    return false;
  };
  // Intersect the final left and right kerb positions independently.
  // The coarse furniture samples are 4.2 m apart; an entire crossing
  // can otherwise disappear between adjacent vertices of the kerb.
  for(const {r,pl} of local.values()){
    if(!['primary','secondary','busway'].includes(r.c))continue;
    if(r.n!=='Jalan Mohammad Husni Thamrin' && !eastCar.includes(r.id) && !westCar.includes(r.id) && !pl.p.some(([x,z])=>x>=-526&&x<=-464&&(Math.abs(z+36)<20||Math.abs(z-374)<17)))continue;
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
  // A curb-side pole may stand on a clear verge but never on a
  // mapped bike lane or walk. This test is for furniture, not paving:
  // a sidewalk and the public walk are allowed to share their surface.
  const paths=new Map();
  for(const {r,pl} of local.values()){
    const verge=r.c==='primary'&&r.o===1&&(r.n==='Jalan Mohammad Husni Thamrin'||flanks.has(r.id));
    if (!verge && !['cycleway','footway','pedestrian','path','steps'].includes(r.c)) continue;
    for(let j=1;j<pl.p.length;j++){
      const a=pl.p[j-1],b=pl.p[j],w=verge ? .59 : (r.w||2)*.5+.12;
      let hit;
      if(verge){
        // Through-walk on the outer kerb even when OSM has no
        // independent footway. Hold a continuous strip for guidance.
        const dx=b[0]-a[0],dz=b[1]-a[1];
        if(Math.abs(dz)<Math.abs(dx))continue;
        const k=(r.w*.5+(flanks.has(r.id)?3.8:1.08))/(Math.hypot(dx,dz)||1);
        hit=segment(a[0]+dz*k,a[1]-dx*k,b[0]+dz*k,b[1]-dx*k,w);
      } else hit=segment(...a,...b,w);
      const end=Math.floor((Math.max(a[1],b[1])+w+4)/20);
      for(let k=Math.floor((Math.min(a[1],b[1])-w-4)/20);k<=end;k++){
        if(!paths.has(k)) paths.set(k,[]);
        paths.get(k).push(hit);
      }
    }
  }
  function onPath(x,z,pad=0) {
    if (x< -551-pad || x> -428+pad || z< -306-pad || z>2010+pad) return false;
    const hits=paths.get(Math.floor(z/20));
    if(hits) for (const test of hits) if(test(x,z,pad))return true;
    return false;
  }
  keepClear.push(...walkClear);
  const treeConflict=(x,z)=>onPath(x,z,.32)||reserved(x,z,.45);
  return {omit,arms,owned,mute,cuts,walks,cycle,flanks,reserved,crossing,onPath,treeConflict};
}
