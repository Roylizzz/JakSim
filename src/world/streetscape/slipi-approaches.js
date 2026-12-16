// Slipi: mapped bridge ends mark joints, not zero elevation. On three
// carriers the joint is only ~12 m beyond the centre of the lower road.
// A ramp confined to the bridge put the deck at chest height. Borrow only
// the first part of each unbranched approach, preserving the surveyed line,
// IDs, all nodes, traffic direction and the original quantised coordinates.
// See docs/research/pejompongan-streets.md for evidence vs fitted geometry.
const runs = [
  // bridge, ground continuation, OSM order, shared point, north end
  ['w28799344','w557524216',1,-2918,2272,-3018.5,2063],
  ['w1288609441','w724843280',1,-2922.5,2274,-3023.5,2065],
  ['w28799347','w557524217',-1,-2948.5,2313.5,-3066.5,2070.5],
  ['w723926368','w723089528',-1,-2956.5,2286,-3061,2068.5]
];
const carriers = new Set(runs.flatMap(([a,b])=>[a,b]));
const station = ([x,z]) => (x+2923)*.435 + (z-2261)*.9004;

// Each bus lane lands alongside its parallel carriageway. Northbound,
// keep the existing loop merge; southbound the next junction is further
// along. Interpolate these sections without rounding back to the atlas.
function repartition(bridge,approach,dir,x,z,nx,nz,decode) {
  if(!bridge?.y || bridge.ly!==1 || approach?.y || !approach?.p ||
     approach.c!==bridge.c || bridge.o!==1 || approach.o!==1 ||
     bridge.w!==approach.w || bridge.ln!==approach.ln) return;
  const a=decode(bridge.p), b=decode(approach.p);
  if(dir<0){ a.reverse(); b.reverse(); }
  if(a[0][0]!==nx || a[0][1]!==nz || a.at(-1)[0]!==x || a.at(-1)[1]!==z ||
     b[0][0]!==x || b[0][1]!==z || station(b.at(-1))<92) return;
  if(bridge.id==='w28799347'){
    if(b[1][0]!==-2947.5 || b[1][1]!==2315)return;
    return [a.reverse(),b.reverse()];
  }
  const target=dir>0 ? 84 : station([-2948.5,2313.5]);
  const i=b.findIndex(p=>station(p)>=target);
  if(i<1)return;
  const p=b[i-1],q=b[i],t=(target-station(p))/(station(q)-station(p));
  const seam=[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t];
  const deck=a.concat(b.slice(1,i),[seam]), tail=[seam,...b.slice(i)];
  return dir>0 ? [deck,tail] : [deck.reverse(),tail.reverse()];
}

// The transit lane is mapped independently, sometimes only 4.45 m from
// the centre of an 8 m carriageway. Seat its inner edge against the final
// deck rather than let a through lane share asphalt with a moving bus.
function fitBusway(line,edge,radius) {
  const out=[line[0]];
  for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i],steps=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/8);
    for(let k=1;k<=steps;k++){
      const x=a[0]+(b[0]-a[0])*k/steps, z=a[1]+(b[1]-a[1])*k/steps;
      let best=Infinity,offset;
      for(let j=1;j<edge.length;j++){
        const [u,v]=edge[j-1],dx=edge[j][0]-u,dz=edge[j][1]-v;
        const s=Math.max(0,Math.min(1,((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz||1)));
        const ox=x-u-dx*s,oz=z-v-dz*s,d=Math.hypot(ox,oz);
        if(d<best){best=d;offset=[ox,oz];}
      }
      const fade=Math.min(1,Math.hypot(x-line[0][0],z-line[0][1])/18,
        Math.hypot(x-line.at(-1)[0],z-line.at(-1)[1])/18);
      const delta=best>3 && best<radius ? (radius-best)*fade/best : 0;
      out.push([x+offset[0]*delta,z+offset[1]*delta]);
    }
  }
  return out;
}

export function prepareSlipiApproaches(roads,q,decode) {
  if(q!==.5)return;
  const ways=new Map();
  for(const r of roads)if(carriers.has(r.id))ways.set(r.id,r);
  const pair=runs.map(([a,b,...params])=>repartition(ways.get(a),ways.get(b),...params,decode));
  if(!pair.every(Boolean))return;
  for(const i of [1,3]){
    pair[i][0]=fitBusway(pair[i][0],pair[i-1][0],6.05);
  }
  ways.get('w557524217')._slipiPins=[[-2947.5,2315]];
  // The graph, flyover supports, pedestrian clearance and road mesh all
  // read this same runtime trace. r.p remains the source record.
  runs.forEach(([a,b],i)=>{
    for(const [j,id] of [a,b].entries()){
      const r=ways.get(id);
      r._slipiTrace=r._pts=pair[i][j];
    }
  });
}

// Quadratic easements onto a constant grade: zero slope at either end,
// ~9.5% maximum for the longer southbound approach. The higher toll ramp remains on its
// original trace, clearing the far kerb instead of dipping into it.
export function slipiRise(r,d) {
  // Retain the shorter northbound abutment at the mapped loop merge.
  const L = !r._slipiTrace ? 116 : r.id==='w28799347'||r.id==='w723926368' ? 36 : 78;
  const t=Math.max(0,Math.min(1,d/L)), k=.13;
  return (t<k ? t*t/(2*k) : t>1-k ? 1-k-(1-t)**2/(2*k) : t-k/2)/(1-k);
}

export function slipiToll(r) {
  return r.ly===2 && r.c==='motorway' && (r.id==='w514077531'||r.id==='w518966610');
}

