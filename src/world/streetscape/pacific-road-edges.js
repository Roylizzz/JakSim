import { PP_SIDE_LANDINGS as side, PP_SOUTH_ENTRY as south } from './pacific-frontage-plan.js';

// Pacific Place, SCBD Lot 3. See docs/research/scbd-pacific-road-edges.md.
// Negative normal is parcel-side on all three one-way service approaches.
// Use the actual smoothed ribbon edges, not an axis-aligned asphalt patch.
const SOUTH='w537600144', WEST='w1505405301', EAST='w1506002546';
const STEPS='w1506080925', ACROSS=['w457844180','w650564059','w650447884'];
const LOOP='w1244186484', SPUR='w1244186485';
const hosts=new Set([SOUTH,WEST,EAST,STEPS,...ACROSS,LOOP,SPUR]);
const flat=({r,y0,yfn})=>!r.y && !r.ly && !r.tn && !r.underpass && !r.bk && !yfn && Number.isFinite(y0);

function edge(rd,axis,sign,extra=0) {
  const points=rd.pl.offset(sign*(rd.r.w/2+extra)).p;
  return u=>{
    for(let i=1;i<points.length;i++) {
      const a=points[i-1], b=points[i];
      const t=(u-a[axis])/(b[axis]-a[axis]);
      if(t>=0 && t<=1) {
        const v=a[1-axis]+(b[1-axis]-a[1-axis])*t;
        return {p:axis===0?[u,rd.y0,v]:[v,rd.y0,u],s:rd.pl.c[i-1]+t*(rd.pl.c[i]-rd.pl.c[i-1])};
      }
    }
  };
}

// Lot 6, opposite South Lobby. These are pedestrian landings on the two
// *private* 3.5m service lanes, not a zebra or a road through the park.
// Stop both shoulders at the same station. In particular the diagonal spur
// needs a normal crossing, not a straight pavement through both kerbs.
function habitatLandings(plan,ways) {
  const loop=ways.get(LOOP), spur=ways.get(SPUR);
  if(![loop,spur].every(rd=>rd && rd.r.o===1 && rd.r.c==='service' && rd.r.w===3.5 &&
      rd.y0>.29 && rd.y0<.33))return;
  const gate=edge(loop,0,0)(-1959), path=edge(spur,1,0)(4672.5);
  if(!gate || !path || Math.abs(gate.p[2]-4681.68)>.15 || Math.abs(path.p[0]+1932.45)>.18)return;
  function mouth(rd,station,half) {
    const [,,tx,tz]=rd.pl.at(station);
    if(tx>-.82 || Math.abs(tz)>.55 || station<half || station+half>rd.pl.L)return;
    const ends=[station-half,station+half];
    const sides=[-1,1].map(side=>ends.map(s=>{
      const [x,z,dx,dz]=rd.pl.at(s), offset=side*(rd.r.w/2+.006);
      return [x+dz*offset,rd.y0,z-dx*offset];
    }));
    return {sides,cut:[[ends[0]-.14,ends[1]+.14,true]]};
  }
  const entry=mouth(loop,gate.s,2.25), walk=mouth(spur,path.s,1.55);
  if(!entry || !walk)return;
  plan.cuts.set(LOOP,entry.cut);
  plan.cuts.set(SPUR,walk.cut);
  plan.habitat={entry:entry.sides,walk:walk.sides};
}

export function preparePacificRoadEdges(q, roads) {
  const plan={cuts:new Map(),panels:[]};
  if(q!==.5) return plan;
  const ways=new Map();
  for(const rd of roads) if(hosts.has(rd.r.id) && flat(rd)) ways.set(rd.r.id,rd);
  habitatLandings(plan,ways);
  const lobby=(id,lo,hi,open=true)=>{
    const rd=ways.get(id);
    if(!rd || rd.r.c!=='service'|| rd.r.w!==3.5 || rd.r.o!==1) return;
    const front=id===SOUTH, axis=front?0:1;
    const at=edge(rd,axis,-1,open ? .002 : .28), kerb=edge(rd,axis,-1,.16);
    const a=at(lo),b=at(hi),s=kerb(lo),t=kerb(hi);
    if(!a||!b||!s||!t) return;
    const seam=u=>front?[u,south.curbY,south.curb[1]]:[id===WEST?side.westX:side.eastX,side.y,u];
    const dir=id===WEST?-1:1, across=front?2:0;
    // Reversed, shifted or remapped hosts must not cut the opposite side.
    for(const [p,u] of [[a.p,lo],[b.p,hi]]) {
      const gap=(p[across]-seam(u)[across])*dir;
      const start=seam(u)[1];
      if(!(gap>.65 && gap<2.6) || Math.abs(p[1]-start)>gap*.08) return;
      if(!open)p[1]=start+(rd.y0-start)*gap/(gap+.278);
    }
    plan.panels.push({id,from:[seam(lo),seam(hi)],to:[a.p,b.p],open});
    if(open) {
      if(!plan.cuts.has(id))plan.cuts.set(id,[]);
      plan.cuts.get(id).push([Math.min(s.s,t.s)-.08,Math.max(s.s,t.s)+.08,false]);
    }
  };
  for(const id of [WEST,EAST]) for(const z of [side.z-side.offset,side.z+side.offset])
    lobby(id,z-side.halfWidth,z+side.halfWidth);

  const x=south.curb[0], w=south.width/2, stop=south.shelter[0], half=5.85/2;
  lobby(SOUTH,south.shuttleX,stop-half,false);
  lobby(SOUTH,stop-half,stop+half);
  lobby(SOUTH,stop+half,x-w,false);
  lobby(SOUTH,x-w,x+w);

  // Preserve the single OSM pedestrian anchor. The three stripe heights and
  // six kerb mouths are applied only after the native clipper accepts all runs.
  const steps=ways.get(STEPS), carriers=ACROSS.map(id=>ways.get(id));
  if(steps?.r.c==='steps' && steps.pl.p.at(-1)[0]===-1896.5 && steps.pl.p.at(-1)[1]===4567 &&
    carriers.every((rd,i)=>rd && rd.r.o===1 && rd.r.c===(i?'secondary':'service') && rd.r.w===[3.5,8,6.7][i]))
    plan.east={steps,carriers};
  return plan;
}

// w760209976 runs east from the foot of the existing stair. Never create a
// new crosswalk, extend a rejected run, or paint a stripe across the refuge.
export function fitPacificCrossing(plan,points,runs) {
  if(!plan.east || runs.length!==3 || points.length!==4 ||
    !points.every(([x,z],i)=>z===4567 && x===[-1896.5,-1889.5,-1881,-1863][i])) return;
  const {steps,carriers}=plan.east;
  const panels=[], cuts=[], fitted=[];
  const ends=(x,y,half)=>[[x,y,4567-half],[x,y,4567+half]];
  let from=ends(-1896.5,steps.y0,steps.r.w/2);
  for(let i=0;i<3;i++) {
    const rd=carriers[i], [ax,az,bx,bz]=runs[i];
    const hit=edge(rd,1,0)(4567);
    if(!hit || Math.abs(hit.p[0]-points[i+1][0])>.12 || rd.pl.at(hit.s)[3]<.97 ||
       az!==4567 || bz!==4567 || ax>=hit.p[0] || bx<=hit.p[0]) return;
    // At the turning lane the edge moves by ~0.3m within the zebra's
    // width. Include the miter knots when clipping the painted rectangle.
    const sides=[-1,1].map(sd=>edge(rd,1,sd));
    const samples=[4565.4,4568.6];
    for(const sd of [-1,1]) for(const [,z] of rd.pl.offset(sd*rd.r.w/2).p)
      if(z>4565.4 && z<4568.6) samples.push(z);
    const west=samples.map(z=>sides[0](z)?.p[0]), east=samples.map(z=>sides[1](z)?.p[0]);
    const a=Math.max(ax,Math.max(...west)+.08),b=Math.min(bx,Math.min(...east)-.08);
    if(!(b-a>=2.6)) return;
    fitted.push([a,az,b,bz,rd.y0+.018]);
    const to=ends(Math.max(...west),rd.y0,1.52);
    // The actual junction caps will constrain each abutment at emission.
    if(to.some((p,j)=>p[0]-from[j][0]<2))return;
    panels.push({id:rd.r.id,from,to,crossing:true});
    from=ends(Math.min(...east),rd.y0,1.52);
    cuts.push([rd.r.id,[[hit.s-2.05,hit.s+2.05,true]]]);
  }
  for(const [id,intervals] of cuts)plan.cuts.set(id,intervals);
  plan.panels.push(...panels);
  plan.east = undefined;
  return fitted;
}

// The final Southway refuge touches the wider w652238731 junction return.
// Fit to the live corridor envelope (not the narrower centreline alone).
// Keep the stair end fixed; the asphalt-facing ends each get a 20 mm seam.
const probe={driveOnly:true,maxDist:4};
function fitRefugeEdge(index,p,middle) {
  if(!index)return null;
  const clear=x=>index.minGroundEdgeClearance(x,p[2],probe)>=.02;
  if(clear(p[0]))return p;
  if(!clear(middle))return null;
  let a=p[0],b=middle;
  for(let k=0;k<12;k++){
    const m=(a+b)*.5;
    if(clear(m))b=m;else a=m;
  }
  return [b,p[1],p[2]];
}

// Joined facets, not stacked strips. A bronze drain slot before the kerb,
// light granite nosing and a flush guide band on the two refuge spans.
export function putPacificRoadEdges(ctx,fid,M) {
  const panels=ctx.pacificRoadEdges?.panels;
  if(!panels?.length)return;
  const {quad,tris}=ctx.LK, stone=[], trim=[], slot=[], skirts=[];
  const lerp=(a,b,t)=>a.map((v,i)=>v+t*(b[i]-v));
  const foot=([x,,z])=>[x,.035,z];
  for(const {from,to,open,crossing} of panels) {
    const P=(u,v)=>lerp(lerp(from[0],from[1],u),lerp(to[0],to[1],u),v);
    const face=(list,a,b,c,d)=>list.push(...quad(P(a,c),P(b,c),P(b,d),P(a,d)));
    if(crossing) {
      const rows=[];
      for(let i=0;i<=18;i++) {
        const u=i/18, mid=P(u,.5)[0];
        const a=fitRefugeEdge(ctx.roadIntel,P(u,0),mid), b=fitRefugeEdge(ctx.roadIntel,P(u,1),mid);
        if(!a || !b || b[0]-a[0]<1.65) break;
        rows.push([a,b]);
      }
      if(rows.length!==19)continue;
      for(let i=1;i<rows.length;i++){
        const [a,b]=rows[i-1], [c,d]=rows[i];
        (i===9||i===10?trim:stone).push(...quad(a,b,d,c));
      }
      for(const [a,b] of [rows[0],rows.at(-1)])skirts.push(...quad(a,b,foot(b),foot(a)));
      continue;
    }
    if(open) {
      const depth=Math.hypot(to[0][0]-from[0][0],to[0][2]-from[0][2]);
      const lip=1-.22/depth, gutter=1-.31/depth;
      face(stone,0,1,0,gutter);
      const joints=Math.ceil(Math.hypot(from[1][0]-from[0][0],from[1][2]-from[0][2])/.25);
      for(let i=0;i<joints;i++) {
        face(slot,i/joints,(i+.83)/joints,gutter,lip);
        face(trim,(i+.83)/joints,(i+1)/joints,gutter,lip);
      }
      face(trim,0,1,lip,1);
    } else face(stone,0,1,0,1);
    for(let j=0;j<2;j++) {
      // The continuous southern strip has no exposed internal side walls.
      if(from[j][2]===south.curb[1] && from[j][0]!==south.shuttleX &&
         from[j][0]!==south.curb[0]+south.width/2)continue;
      skirts.push(...quad(from[j],to[j],foot(to[j]),foot(from[j])));
    }
  }
  for(const [m,pts] of [[M.stone,stone],[M.cream,trim],[M.bronze,slot]])
    if(pts.length)ctx.LMK.put(m,tris(pts),fid);
  if(skirts.length)ctx.LMK.put(M.stone,tris(skirts,true),fid);
}
