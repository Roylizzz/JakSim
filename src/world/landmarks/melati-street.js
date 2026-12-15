import { COURT_CUTS, RUKO_BAYS, melatiAvenue, melatiCourt } from '../streetscape/melati-edges.js';
import { submitScbdPlanting } from './scbd-planting-batch.js';

// All courtyard thresholds and the shop row are joined against the SAME
// z sections. Intersect the actual, offset ribbon instead of assuming one
// x for the entire frontage (the two atlases have different road widths).
function xAt(points,z) {
  for(let i=1;i<points.length;i++){
    const [x,a]=points[i-1], [u,b]=points[i];
    if((a-z)*(b-z)<=0 && a!==b)return x+(u-x)*(z-a)/(b-a);
  }
  // Offset normals shift the road's end cap by up to 0.18 m at the
  // split. Extrapolate the same tangent to the shared cross section.
  for(const [a,b] of [[points.at(0),points.at(1)],[points.at(-1),points.at(-2)]]) {
    if(Math.abs(z-a[1])<.3 && b[1]!==a[1])return a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1]);
  }
}
const line=(rd,d=0)=>d ? rd.pl.offset(d).p : rd.pl.p;
const inside=(z,pairs)=>pairs.some(([lo,hi])=>z>=lo&&z<=hi);

export function buildMelatiStreet(ctx,fid,m) {
  const selected=new Map();
  for(const rd of ctx.ROADS||[]) {
    if(!rd?.r || !rd.pl?.p?.length || rd.yfn || rd.r.y || rd.r.underpass)continue;
    const [x,z]=rd.pl.p[0];
    if(x>=-1280&&x<=-1060&&z>1350&&z<1640)selected.set(rd.r.id,rd);
  }
  const west=selected.get('w158408710'), westN=selected.get('w1526725990');
  const east=selected.get('w1526725991'), eastN=selected.get('w1063583039');
  const shopRoad=[west,westN,east,eastN].every(rd=>rd&&melatiAvenue(rd.r));
  const doors=selected.get('w985470923');
  const canal=ctx.REC?.w?.find(w=>w.id==='w28683489');
  const river=canal&&ctx.pts2(canal.p);
  const south=selected.get('w985470925'), north=selected.get('w466871129');
  const bank=!!(river && (canal.w===7.5||canal.w===14) && south && north &&
    selected.has('w498751651') && xAt(river,1375)===-1082 && xAt(river,1572.5)===-1074.5);
  const court=!!doors&&melatiCourt(doors.r);
  if(!shopRoad&&!court&&!bank)return {};
  const {frame,box,quad,tris,ext,cyl}=ctx.LK;
  const put=(mat,g)=>ctx.LMK.put(mat,g,fid);
  const lite=ctx.CFG?.mobileLite, plants=[];
  const shrub=(x,z,y,size,i)=>plants.push([x,y,z,i*.64,size,.61*size,size,.16,.43+.025*(i%3),.17,i%4?'shrub':'shrubGrass']);
  function strip(rd,lo,hi,cuts,shop) {
    const x0=line(rd,rd.r.w/2), x1=line(rd,rd.r.w/2+2.1);
    const breaks=[lo,hi,...x0.map(p=>p[1]),...cuts.flat()].filter(z=>z>=lo&&z<=hi);
    breaks.sort((a,b)=>a-b);
    // Below the assembled pavement, the original sidewalk still supports
    // the native path. Keep the loading bays lower than the shop walks.
    const panels=new Map();
    for(let i=1;i<breaks.length;i++) {
      const a=breaks[i-1],b=breaks[i]; if(b-a<.001)continue;
      const cut=inside((a+b)/2,cuts);
      const mat=cut ? m.concrete : m.stone;
      const yB=shop?(cut ? .4 : .43):.46, yA=cut ? rd.y0+.007 : yB;
      const at=z=>{
        const x=xAt(x0,z), u=shop?xAt(x1,z):-1102.5;
        return [[x,yA,z],[u,yB,z]];
      };
      const [A,B]=at(a),[C,D]=at(b);
      if(!panels.has(mat))panels.set(mat,[]);
      const mesh=panels.get(mat);
      mesh.push(...quad(A,B,D,C));
      const drop=p=>[p[0],.19,p[2]];
      const skirt=(p,q)=>mesh.push(...(shop?quad(p,q,drop(q),drop(p)):quad(q,p,drop(p),drop(q))));
      skirt(A,C);skirt(D,B);
      if(a===lo||!cut)skirt(B,A);
      if(b===hi||!cut)skirt(C,D);
      if(cut||b-a<3)continue;
      // Recessed drainage grates alongside the curb, not in a doorway.
      for(let z=a+1.4;z<=b-1;z+=6.25) {
        const [P]=at(z);
        const f=frame(P[0]+(shop ? .47 : -.47),z,Math.atan2(1,(C[0]-A[0])/(b-a)));
        put(m.dark,box(f,0,0,yB-.01,.8,.025,.26));
        if(!lite)for(let t=-.3;t<.34;t+=.15)
          put(m.steel,box(f,t,0,yB+.012,.033,.015,.24));
      }
    }
    for(const [mat,p] of panels)put(mat,tris(p));
  }
  if(court)strip(doors,1470,1558,COURT_CUTS,false);
  if(shopRoad) {
    strip(eastN,1433.5,1450.5,RUKO_BAYS,true);
    strip(east,1450.5,1562,RUKO_BAYS,true);
    // Both one-ways run on a common hard surface. Do not landscape the
    // turning heads or the two transverse service connections in the south.
    for(const [w,e,lo,hi] of [[westN,eastN,1424,1450.5],[west,east,1452,1556]]) {
      const edgeW=line(w,-w.r.w/2),edgeE=line(e,-e.r.w/2);
      const span=(z,k=0)=>[xAt(edgeW,z)+k,xAt(edgeE,z)-k];
      const [a,b]=span(lo,-.025),[c,d]=span(hi,-.025);
      put(m.road,ext([[[a,lo],[b,lo],[d,hi],[c,hi]]],.09,.347));
      const head=lo+6,tail=w===west?1476:1444.5;
      const mid=z=>{const [x,u]=span(z);return (x+u)/2};
      const len=Math.hypot(tail-head,mid(tail)-mid(head));
      const f=frame(mid(head),head,Math.atan2(tail-head,mid(tail)-mid(head)));
      // Short chamfered planter noses, not a continuous wall.
      const rim=(d,h)=>[[d,-h+.45],[d+.65,-h],[len-d-.65,-h],[len-d,-h+.45],
        [len-d,h-.45],[len-d-.65,h],[d+.65,h],[d,h-.45]].map(p=>f.P(...p));
      put(m.stone,ext([rim(0,1.16)],.32,.51));
      put(m.sod,ext([rim(.19,.96)],.48,.55));
      for(let i=1;i<len-.8;i+=1.16) {
        const [x,z]=f.P(i,Math.sin(i)*.17);
        shrub(x,z,.55,.69,i);
      }
    }
  }
  if(bank) {
    // On the west side of Cideng the street bends independently from
    // the channel. Place every stem between the two offset polylines.
    // The strip between channel and reservoir is already the mapped
    // 4 m inspection path w498751651; no second jogging deck.
    const canalSide=new ctx.PL(river).offset(-canal.w/2-1.68).p;
    const trees=(ctx.state.EXTRA_TREES||=[]);
    const nearby=t=>t && t[0]>=-1107 && t[0]<-1060 && t[1]>1355 && t[1]<1595;
    const stems=trees.filter(nearby), lights=ctx.LAMPS?.filter(nearby);
    let i=0;
    for(const [road,lo,hi] of [[north,1370,1442],[south,1447,1580]]) {
      const edge=line(road,road===north ? -(road.r.w/2+2.25):road.r.w/2+2.25);
      let next=lo+4;
      for(let z=lo;z<hi;z+=1.31) {
        const a=xAt(edge,z),b=xAt(canalSide,z);
        if(!(b-a>1.74))continue;
        const x=(a+b)*.5+.22*Math.sin(z*.65);
        if(ctx.isInOpenWater?.(x,z,.65)||ctx.inBld?.(x,z,.7))continue;
        const y=ctx.terrainH?.(x,z)??0;
        if(y<-.08||y>.44)continue;
        if(z>=next && b-a>1.9 && !stems.some(t=>Math.abs(t[0]-x)<3.6&&Math.abs(t[1]-z)<4)) {
          const tree=[x,z,[1,11,1,3][i%4],.81,0,2,y];
          trees.push(tree);
          stems.push(tree);
          next=z+8.5+2*Math.sin(z);
        } else if(i%9>1)shrub(x,z,y+.04,.56+.13*Math.sin(i),i);
        i++;
      }
    }
    // Short access lights on the roadside, grounded outside the through
    // sidewalk. Skip them where the bank narrows or native lamps exist.
    for(const z of [1384,1416,1470,1505,1540,1575]) {
      const rd=z<1444?north:south;
      const x=xAt(line(rd,Math.sign(rd.pl.p.at(-1)[1]-rd.pl.p[0][1])*(rd.r.w/2+2.44)),z);
      if(!(x+.5<xAt(canalSide,z))||ctx.isInOpenWater?.(x,z,.2)||
        stems.some(t=>Math.hypot(t[0]-x,t[1]-z)<2.2)||
        lights?.some(p=>Math.hypot(p[0]-x,p[1]-z)<7))continue;
      const f=frame(x,z,0);
      put(m.concrete,box(f,0,0,-.1,.46,.46,.46));
      put(m.dark,cyl(x,z,.35,3.4,.085,.05,6));
      put(m.dark,box(f,-.24,0,3.73,.62,.09,.19));
      put(m.light,box(f,-.32,0,3.665,.42,.065,.15));
    }
  }
  submitScbdPlanting(ctx,'melati-public',plants);
  return {shopRoad,bank,court};
}
