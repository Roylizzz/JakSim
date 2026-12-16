// Saleh Ishak exterior: two distinct directions, one surface per strip.
// Widths fit the modelled carriageway separation and the dated kerb photo;
// they are estimates, not survey dimensions. Never move the OSM nodes.
export const PI_SALEH_NORTH = new Set(['w567637539','w1101376142','w974924310']);
export const PI_SALEH_SOUTH = new Set(['w631712161','w631712162']);
const X_MIN=-725, X_MAX=-588, GAP_MIN=.35;

export function fitPlazaSalehRoad(r) {
  if(r.c!=='tertiary' || r.y || r.underpass || !r.o) return false;
  if (PI_SALEH_NORTH.has(r.id) && r.ln===1) {
    r.w=3.24;
    // ac = wR at +n side. Paint toward the mall (north) regardless of
    // the direction this particular OSM way was encoded.
    r._piSalehFinish=r.p[0]<r.p.at(-2)?12:13;
    return true;
  }
  if (PI_SALEH_SOUTH.has(r.id) && r.ln===2) {
    r.w=5.36;
    return true;
  }
  return false;
}

function traceAtX(traces,x) {
  for (const {pts,w} of traces) for(let i=1;i<pts.length;i++) {
    const [a,b]=[pts[i-1],pts[i]];
    const dx=b[0]-a[0],dz=b[1]-a[1];
    if(Math.abs(dx)<.01 || x<Math.min(a[0],b[0]) || x>Math.max(a[0],b[0]))continue;
    const slope=dz/dx;
    return {z:a[1]+slope*(x-a[0]),hw:.5*w*Math.sqrt(1+slope*slope),slope};
  }
  return null;
}

const MEDIAN_BREAKS=[[-709,1.9],[-642,2.5],[-629,2.3],[-606.4,2.4]];
const isBreak=(x,width)=>MEDIAN_BREAKS.some(([q,r])=>Math.abs(x-q)<r+width);

export function planPlazaSalehRoad(roads,clearance) {
  const north=[],south=[];
  for (const rd of roads) {
    const r=rd.r;
    if(r.y || r.underpass || !rd.pl?.p)continue;
    if(PI_SALEH_NORTH.has(r.id))north.push({pts:rd.pl.p,w:r.w});
    else if(PI_SALEH_SOUTH.has(r.id))south.push({pts:rd.pl.p,w:r.w});
  }
  const sections=[];
  const section=x=>{
    const n=traceAtX(north,x),s=traceAtX(south,x);
    if(!n||!s)return null;
    return {x,n:n.z+n.hw,s:s.z-s.hw,
      wn:n.z-n.hw,ws:s.z+s.hw,ang:Math.atan((n.slope+s.slope)*.5)};
  };
  const barriers=[];
  for(let x=X_MIN+.85; x<X_MAX-.85; x+=2.24) {
    const rows=[section(x-.92),section(x),section(x+.92)];
    if(rows.some(r=>!r)||isBreak(x,.94))continue;
    const [a,b,c]=rows;
    const gap=Math.min(...rows.map(r=>r.s-r.n));
    const width=Math.min(.83,gap-.2);
    if(width<GAP_MIN)continue;
    const z=(b.n+b.s)*.5;
    const endGap=Math.max(Math.abs(z-(a.n+a.s)*.5-(b.ang?Math.tan(b.ang)*.92:0)),
      Math.abs(z-(c.n+c.s)*.5+(b.ang?Math.tan(b.ang)*.92:0)));
    const adjusted=width-2*endGap;
    if(adjusted<GAP_MIN)continue;
    const sideDist=adjusted*.5+.045;
    if(rows.some(r=>clearance(r.x,(r.n+r.s)*.5)<sideDist))continue;
    barriers.push({x,z,ang:b.ang,w:adjusted,len:1.87});
  }
  // Short kerb-side runs, clipped at drive and crossing mouths. No sidewalk
  // or auxiliary terrain plane in the carriageway to fake depth ordering.
  const tactile=[];
  for(const sign of [-1,1])for(let x=X_MIN+1;x<X_MAX-1;x+=2.8) {
    if(isBreak(x,1.5))continue;
    const a=section(x-1.35),b=section(x+1.35);
    if(!a||!b)continue;
    const u=(sign<0?a.wn:a.ws)+sign*1.19,v=(sign<0?b.wn:b.ws)+sign*1.19;
    if(clearance(a.x,u)<.26||clearance(b.x,v)<.26||clearance(x,(u+v)*.5)<.26)continue;
    tactile.push({x,z:(u+v)*.5,ang:Math.atan2(v-u,b.x-a.x),len:Math.hypot(v-u,b.x-a.x)});
  }
  for(let x=X_MIN;x<X_MAX;x+=1.05){const s=section(x);if(s)sections.push(s);}
  return {barriers,tactile,sections};
}
