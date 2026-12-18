// Fachrudin 3 and 5. The two street walls have different bearings, and the
// hotel has a concave tower, NOT a box spanning its pool. See research notes.
import * as THREE from 'three';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { parkVehicle } from '../../sim/parked-cars.js';
import { put3DText, measure3DText } from './text-3d.js';

const grade=.188;
const hotelFrame=[-1184.5,-135.5,.526];
const boulevardFrame=[-1212,-27.7,.43];

function site(ctx,fid,f,m,name) {
  const {frame,box,ext,cyl}=ctx.LK;
  const put=(mat,g,role='wall')=>ctx.LMK.put(mat,g,fid,{owner:name,role});
  const part=(mat,u,v,y,w,h,d,role)=>put(mat,box(f,u,v,y,w,h,d),role);
  const drum=(mat,u,v,y,h,r,r1=r,segments=12,role)=>put(mat,cyl(...f.P(u,v),y,h,r,r1,segments),role);
  const plate=(mat,uv,y,top,role)=>put(mat,ext([uv.map(p=>f.P(...p))],y,top),role);
  const strip=(mat,a,b,y,w,h,role)=>{
    const du=b[0]-a[0],dv=b[1]-a[1],l=Math.hypot(du,dv);
    put(mat,box(frame(...f.P(...a),f.a+Math.atan2(dv,du)),l/2,0,y,l,h,w),role);
  };
  const claim=(u,v,hx,hz)=>registerParcelExclusion(ctx,...f.P(u,v),hx,hz,f.a,name);
  const shrubs=[];
  function bed(u,v,w,d,sp=null,scale=.8,y=grade){
    part(m.stone,u,v,y,w,.29,d,'planter');
    part(m.leaf,u,v,y+.29,w-.18,.07,d-.18,'soil');
    if(sp)(ctx.state.EXTRA_TREES||=[]).push([...f.P(u,v),sp,scale,.7,2,y+.36]);
    const n=Math.ceil(Math.max(w,d)/1.08);
    for(let i=0;i<n;i++){
      const t=((i+.5)/n-.5)*(Math.max(w,d)-.48);
      const [x,z]=f.P(u+(w>d?t:0),v+(d>=w?t:0));
      shrubs.push([x,y+.36,z,f.a+i*.61,1.04,.56+.1*(i%3),.89,.14,.33+.022*(i%4),.14,'shrubPucuk']);
    }
  }
  function finish(top,hTxt) {
    if(ctx.FT?.[fid])Object.assign(ctx.FT[fid],{top,hTxt});
    if(ctx.streetStreamer?.enqueueShrubs)ctx.streetStreamer.enqueueShrubs(name,shrubs);
    else (globalThis.window||globalThis).__EXTRA_SHRUBS?.push(...shrubs);
  }
  function row(u,v,n,occupied,side){
    for(let i=0;i<=n;i++){
      part(m.white,u,v+i*2.76,grade,5.15,.025,.09,'stripe');
      if(i===n)break;
      const z=v+(i+.5)*2.76;
      part(m.stone,u+side*2.17,z,grade,.18,.14,1.46,'stop');
      if(occupied.includes(i))parkVehicle(ctx,...f.P(u,z),-f.a+(side<0?Math.PI:0),grade);
    }
  }
  return {part,drum,plate,strip,put,claim,bed,finish,row};
}

// Both external faces carry the small stepped gold monogram beside the
// lettering; place the extrusion against the stone, not a free billboard.
function wordmark(ctx,fid,fr,u,y,mat,gold){
  const h=1.92,track=.16;
  const [x,z]=fr.P(u,0);
  put3DText(ctx.LMK,mat,'MILLENNIUM',x,y,z,fr.v[0],fr.v[1],h,.19,fid,track,.06);
  const left=u-measure3DText('MILLENNIUM',h,track)/2-3.51;
  for(const [i,height] of [2.46,1.86,1.41,1.86,2.46].entries()){
    ctx.LMK.put(gold,ctx.LK.box(fr,left+.54*i,.066,y-.13,.27,height,.21),fid,{role:'monogram'});
  }
}

export function buildMillennium(ctx,{fid},m){
  const {frame,ext,hollowParapet,edges,box}=ctx.LK;
  const f=frame(...hotelFrame);
  const {part,drum,plate,strip,put,claim,bed,finish,row}=site(ctx,fid,f,m,'millennium-sirih');
  const deck=13.68;
  // NW corner, NE wing, return, elbow, front wing, south end. Same OSM
  // walls on both atlases even where vertex order or winding changes.
  const plan=[[3.1,0],[51.1,0],[51.1,17.15],[18.35,17.15],[18.35,64.1],[0,64.1],[0,3.1]];
  const outline=plan.map(p=>f.P(...p));
  const podium=[[3.1,0],[51.1,0],[51.1,17.15],[47.5,17.15],[47.5,57.7],[43,62.2],[18.35,62.2],[18.35,64.1],[0,64.1],[0,3.1]];
  const deckRing=podium.map(p=>f.P(...p));
  plate(m.stone,podium,-.15,.53,'plinth');
  put(m.glass,ext([ctx.LK.safeInset(deckRing,.59)],.53,9.18),'lobby');
  for(const e of edges(deckRing,5)){
    const count=Math.ceil(e.l/4.7);
    for(let i=0;i<=count;i++)put(m.sand,box(e.fr,.54+(e.l-1.08)*i/count,.4,.5,.94,8.8,.9),'pier');
  }
  plate(m.ivory,podium,4.57,5.41,'lintel');
  plate(m.sand,podium,9.18,13.19,'ballroom');
  plate(m.ivory,podium,13.19,deck,'podium');
  for(let i=0;i<14;i++)part(m.dark,-.035,5.22+4.24*i,10.58,.09,.71,.56,'vent');

  // Each extruded zig-zag section carries the glazing of all twelve room
  // floors. Floor edges pass around the projecting bays, not through air.
  const bayPlan=[];
  for(let i=0;i<plan.length;i++){
    const [x,z]=plan[i],[u,v]=plan[(i+1)%plan.length],l=Math.hypot(u-x,v-z);
    bayPlan.push([x,z]);
    if(l<21)continue;
    const count=[9,0,7,10,0,13,0][i],pitch=(l-5.4)/count;
    const p=(s,d)=>[x+(s*(u-x)+d*(v-z))/l,z+(s*(v-z)-d*(u-x))/l];
    for(let j=0;j<count;j++){
      const start=2.7+j*pitch;
      bayPlan.push(p(start,0),p(start+.67,.78),p(start+pitch-.67,.78),p(start+pitch,0));
      if(j<count-1)bayPlan.pop();
    }
  }
  plate(m.glass,bayPlan,deck,53.98,'room-glass');
  const bays=bayPlan.map(p=>f.P(...p));
  const band=ctx.LK.offR(bays,.13);
  for(let i=0;i<12;i++)put(m.ivory,ext([band],deck+i*3.36,deck+i*3.36+1.06),'room-band');
  for(const e of edges(outline,5)){
    if(e.l<21){
      for(const [a,b] of [[0,.37],[.41,.59],[.63,1]])put(m.ivory,box(e.fr,e.l*(a+b)/2,.355,deck,e.l*(b-a),40.35,.89),'end');
    }else for(const [pos,span] of [[1.24,2.52],[e.l-1.24,2.52]])
      put(m.sand,box(e.fr,pos,.22,deck,span,40.54,.74),'jamb');
  }
  plate(m.sand,plan,53.98,56.82,'crown');
  put(m.ivory,hollowParapet(outline,56.82,58,0,.44),'coping');
  put(m.metal,ext([ctx.LK.safeInset(outline,.37)],56.82,56.94),'roof');
  wordmark(ctx,fid,frame(...f.P(0,0),f.a+Math.PI/2),18.45,54.48,m.dark,m.gold);
  wordmark(ctx,fid,frame(...f.P(0,0),f.a+Math.PI),-17.6,54.48,m.dark,m.gold);
  for(const [u,v,w,d] of [[9.1,48.54,14.2,26.6],[41.23,8.42,15.91,12.8],[6.34,7.5,7.2,10.2]]){
    part(m.terracotta,u,v,56.94,w,.13,d,'membrane');
    for(let k=1;k<4;k++)part(m.sand,u,v+(k/4-.5)*d,57.07,w,.032,.07,'joint');
  }
  for(const [u,v,w,d,h] of [[12.6,13,8.7,15.6,2.32],[5.6,24.23,5.92,16.6,2.14],[25,7.2,15,8.5,1.45]]){
    part(m.ivory,u,v,56.94,w,h,d,'plant');
    part(m.white,u,v,56.94+h,w+.32,.19,d+.31,'plant-cap');
    for(let k=0;k<4;k++)part(m.roof,u+w/2,v,57.18+k*.29,.08,.094,d*.75,'vent');
  }
  for(const u of [44,47.3]){
    part(m.metal,u,6,57.07,2.95,1.74,5.7,'plant');
    for(const v of [4.73,7.27])drum(m.roof,u,v,58.81,.18,1.06,1.06,12,'fan');
  }

  // Fourth floor: garden, broad pool and small adjacent basin inside the L.
  // The deck ends at a parapet, well before the east service lane.
  const y=deck;
  // A hollow coping instead of a bright solid slab 24 mm below the
  // water. The latter can win the depth test in the wide city camera.
  const rect=ctx.LK.rect(f,25.27,42.73,26.14,36.86);
  put(m.white,hollowParapet(rect,y,y+.43,0,.44),'coping');
  part(m.pool,34,31.5,y,16.63,.32,9.94,'pool');
  const circle=Array.from({length:20},(_,i)=>f.P(23.16+2.31*Math.cos(i*Math.PI/10),30.1+2.31*Math.sin(i*Math.PI/10)));
  put(m.white,hollowParapet(circle,y,y+.43,0,.31),'coping');
  drum(m.pool,23.16,30.1,y,.32,2.03,2.03,20,'pool');
  for(let i=3;i<7;i++)strip(m.sand,podium[i],podium[i+1],y,.42,1.07,'guard');
  part(m.green,32.55,50.78,y,25.5,.089,15.85,'garden');
  for(const [u,v] of [[21.14,55.46],[30.12,43.81],[35.94,58.31],[42.31,47.52]])bed(u,v,2.27,2.24,'ketapang_tier',.66,y+.089);
  for(const v of [21.2,24])bed(33,v,9.83,1.17,null,0,y);
  for(const v of [45.52,55.81])part(m.sand,32.55,v,y+.089,25.6,.063,1.46,'path');
  for(const u of [24.72,39.35])part(m.sand,u,50.56,y+.089,1.46,.064,8.85,'path');
  for(let i=0;i<6;i++){
    const u=26.1+3.06*i;
    part(m.timber,u,39.37,y,1.1,.25,2.61,'lounger');
    part(m.white,u,39.37,y+.25,.91,.15,2.48,'lounger');
  }
  for(const [u,v,sp] of [[22,49,'palem'],[28,52,'ketapang_tier'],[34,48,'palem'],[42.94,52,'palem'],[44.48,44.16,'glodokan'],[44.7,23.8,'palem'],[24.52,22,'palem']])
    bed(u,v,2.23,2.35,sp,.74,y);
  bed(45.98,34.31,1.22,12.16,null,0,y);
  bed(33.22,59.76,17.5,1.36,null,0,y);

  // OSM w760160310 -> w1133030768 -> w1133030766 -> ...765 / ...769.
  // The return lane runs 8–9 m off the facade. Put supports either side.
  claim(-13,37,12.2,34); claim(33,38,14.55,20.8);
  plate(m.paving,[[-24.7,1.2],[-12,-5.5],[-2,-10],[28,-14],[38,-11],[38,-1],[2,3.1],[1,65],[23,65],[22,81],[-23,86]],-.15,grade,'paving');
  part(m.stone,-2.66,33,grade,5.67,.23,39,'walk');
  part(m.sand,-6.88,34.25,5.38,15.25,.58,19.53,'canopy');
  part(m.glass,-6.88,34.25,5.96,14.75,.16,19.03,'roof');
  for(let i=-4;i<=4;i++)part(m.white,-6.88,34.25+2.15*i,6.12,14.78,.14,.17,'rib');
  for(let i=-3;i<=3;i++)part(m.white,-6.88+2.16*i,34.25,6.12,.17,.14,19.03,'rib');
  for(const u of [-3.62,-13.91])for(const v of [26.8,41.7]){
    drum(m.metal,u,v,-.15,5.54,.49,.36,12,'column');
    drum(m.ivory,u,v,4.92,.46,.41,.67,12,'capital');
  }
  for(let i=-3;i<=3;i++)part(m.metal,-.4,34.2+i*1.55,.42,.27,4.15,.14,'door');
  for(const v of [20,48,55,62])bed(-3.6,v,3.07,3.04,'palem',.95,v<=48?.418:grade);
  for(const v of [2,14,50.61,58.82,65.4,77.4])bed(-22.68,v,2.68,3.24,'ketapang_tier',.77);
  for(const v of [22.55,45.02,59.08])bed(-13.58,v,2.28,3.34,'palem',.78);
  for(const [v,length] of [[-1,8],[39.4,54.8],[77,5]]){
    part(m.stone,-24.58,v,.16,2.28,.224,length,'walk');
    part(m.sand,-24.62,v,.384,.33,.053,length-.32,'tactile');
  }
  for(const v of [25.2,39.44]){
    part(m.stone,-22.72,v,grade,4.38,.20,2.45,'walk');
    part(m.sand,-22.67,v,.388,4.26,.039,.33,'tactile');
  }
  const sign=frame(...f.P(-22.24,32.3),f.a+Math.PI/2);
  put(m.sand,box(sign,0,0,-.15,8.73,3.2,.82),'sign');
  for(const [word,y,h] of [['MILLENNIUM',2.12,.61],['HOTEL',1.57,.4],['SIRIH JAKARTA',.95,.38]])
    put3DText(ctx.LMK,m.dark,word,...sign.P3(.92,.41,y),...sign.v,h,.081,fid,.15,.034);
  for(const [i,h] of [1.64,1.3,.97,1.3,1.64].entries())
    put(m.gold,box(sign,-3.78+.345*i,.42,.96,.21,h,.164),'monogram');
  bed(-22.98,32.3,.96,9.15);
  for(let j=0;j<3;j++)drum(m.metal,-21,29+2.95*j,-.15,8.9,.093,.061,8,'pole');
  for(const [u,v] of [[-18,-.6],[-10,-1],[4,-10.3],[11,-12.8],[17,-13.9],[31,-13.37],[36,-10.88]])bed(u,v,2.7,2.8,'ketapang_tier',.84);
  // A shaded planted strip over the north bank, respecting service traffic.
  for(const [a,b] of [[[-20,1],[-17,4]],[[14,-12.8],[18,-13.4]],[[30,-13.9],[34,-11.5]]])
    strip(m.leaf,a,b,grade,.8,.54,'hedge');
  row(1,65.73,3,[0,2],-1);
  // Actual open canopy along the garden, not the low-confidence red house.
  part(m.roof,51.18,39,3.58,6.64,.26,19.96,'shelter');
  for(const u of [48.5,53.6])for(const v of [30.54,39,47.48])part(m.stone,u,v,-.15,.28,3.74,.28,'column');
  // Pave the terminus of the mapped back-of-house lane (w1035892936).
  // Leave the pavilions to the east intact. Service paving sits BELOW the
  // native lane ribbon so a change in traffic or markings is not covered.
  plate(m.paving,[[47.5,16.98],[56.3,16.98],[62.37,23.5],[65.54,25.3],
    [62.96,34.51],[57.9,34.48],[57.21,52.57],[47.42,53.11]],-.15,grade,'paving');
  for(const [u,v] of [[54.71,20.94],[58.72,44.17],[56.1,54.82],[51.4,55.05],[46.73,64.7],
    [38.46,66.73],[29.26,66.81],[19.6,68.5],[13.9,66.41]])bed(u,v,2.37,2.38,'ketapang_tier',.82);
  plate(m.stone,[[18.33,62.2],[43,62.2],[47.5,57.7],[47.5,53.04],
    [49.34,53.04],[49.34,58.48],[43.8,64.03],[18.33,64.03]],-.15,.219,'walk');
  for(let j=0;j<6;j++){
    const u=23.03+j*3.29;
    part(m.metal,u,69.12,-.15,.19,1.76,.19,'fence');
    if(j<5)for(const y of [.43,1.43])part(m.dark,u+1.645,69.12,y,3.29,.15,.14,'fence');
  }
  // The curb tapers into the return, not across either end of the driveway.
  for(const [v,length] of [[31.6,8.4],[44,4.6],[59.88,8.1]])
    part(m.stone,-15.56,v,grade,.32,.21,length,'kerb');
  finish(59.45,'±59 m · 15 plantas');
}

// The Boulevard, w497105903: west/east are balcony facades. Projecting
// centre bay and north/south returns are taken from the 20-vertex outline.
export function buildBoulevard(ctx,{fid,ring},m){
  const {frame,ext,box,safeInset,hollowParapet,offR,edges}=ctx.LK;
  const f=frame(...boulevardFrame);
  const {part,put,drum,plate,claim,finish,bed,row}=site(ctx,fid,f,m,'boulevard-sirih');
  const tier=(mat,r,y,h,role)=>put(mat,ext([r],y,y+h),role);
  const podium=ctx.LK.rect(f,-21,17.1,-17.85,16.55);
  tier(m.stone,podium,-.15,.74,'plinth');
  tier(m.glass,safeInset(podium,.65),.59,10.16,'lobby');
  for(const e of edges(podium)){
    const n=10;
    for(let j=0;j<=n;j++)put(m.bronze,box(e.fr,.66+(e.l-1.32)*j/n,.34,.53,1.35,10.46,.93),'pier');
  }
  for(const y of [3.9,7.25,10.6])tier(m.bronze,podium,y,.64,'spandrel');
  tier(m.ivory,offR(podium,.41),11.24,.37,'cornice');
  tier(m.roof,safeInset(podium,.22),11.61,.13,'roof');
  put(m.white,hollowParapet(podium,11.61,12.53,.14,.35),'coping');
  // Ten office levels (including the three-level base), enclosed L11 pool,
  // thirteen residential levels. No rooftop water, and no full-height wall
  // over the glazing. Window spacing is shared by reveals and balustrades.
  const first=11.74,club=35.4,homes=40.15,roof=82.4;
  tier(m.glass,safeInset(ring,.59),first,roof-first,'glazing');
  const courses=offR(ring,.25);
  for(const edge of edges(ring,1)){
    const {fr,l}=edge;
    // Select frontal planes by actual direction, not the vertex number.
    const end=Math.abs(edge.t[0]*f.u[0]+edge.t[1]*f.u[1])>.7;
    const nx=fr.v[0]*(fr.cx-f.cx)+fr.v[1]*(fr.cz-f.cz);
    const side=nx>0?1:-1;
    const count=l>7.4?3:2;
    if(end||l<5){
      // Nearly solid returns with slit windows, also in the recessed bays.
      for(const d of [-1,1])put(m.ivory,box(fr,l*(.5+d*.273),-.29*side,first,l*.462,roof-first,.96),'return');
      continue;
    }
    for(let j=0;j<=count;j++){
      const x=.44+(l-.88)*j/count;
      put(m.ivory,box(fr,x,-.37*side,first,j===0||j===count?.94:.69,roof-first,1.02),'jamb');
    }
    for(let i=0;i<20;i++){
      const y=i<7?first+i*(club-first)/7:homes+(i-7)*(roof-homes)/13;
      const joined=l>10&&i<18;
      const units=joined?1:count, pitch=(l-.48)/units;
      const depth=joined?1.32:1.03;
      for(let j=0;j<units;j++){
        const x=.24+(j+.5)*pitch,w=pitch-.24;
        put(m.ivory,box(fr,x,(depth/2-.29)*side,y,w,.25,depth+.68),'balcony');
        put(m.white,box(fr,x,(depth-.04)*side,y+.25,w,.26,.27),'rail');
        put(m.white,box(fr,x,(depth-.04)*side,y+1.04,w,.14,.28),'rail');
        // Low-vertex balusters are recessed slightly behind the top rail.
        const n=joined?10:3;
        for(let k=0;k<=n;k++)put(m.ivory,box(fr,x+(k/n-.5)*(w-.22),(depth-.07)*side,y+.51,.15,.53,.16),'baluster');
      }
    }
  }
  for(let i=0;i<20;i++){
    const y=i<7?first+i*(club-first)/7:homes+(i-7)*(roof-homes)/13;
    tier(m.ivory,ring,y,.68,'slab');
  }
  for(const y of [first,club-.36,homes-.5,69.28,78.67,81.97]){
    tier(m.white,courses,y,.37,'cornice');
    tier(m.stone,ring,y+.37,.17,'shadowline');
  }
  tier(m.ivory,ring,club+.24,.91,'club');
  tier(m.ivory,ring,homes-1.21,.66,'club');
  tier(m.roof,ring,roof,.25,'roof');
  put(m.white,hollowParapet(ring,roof+.25,84.12,.05,.4),'coping');
  // Windows in the octagonal lantern, patinated central dome and the
  // smaller cupolas. Two pairs flanking the central cupola on the aerial.
  function lantern(u,v,base,r,h){
    const [x,z]=f.P(u,v),y=base+h;
    drum(m.ivory,u,v,base,.37,r+.2,r+.2,24,'drum');
    drum(m.glass,u,v,base+.37,h-.37,r-.31,r-.31,24,'lantern');
    const n=r>4?16:8;
    for(let j=0;j<n;j++){
      const a=j*Math.PI*2/n;
      put(m.white,box(frame(x,z,a),r-.15,0,base+.37,.55,h-.37,r*.21),'pilaster');
    }
    drum(m.white,u,v,y,.47,r+.31,r+.31,24,'cornice');
    put(m.teal,new THREE.SphereGeometry(r,24,9,0,Math.PI*2,0,Math.PI/2)
      .scale(1,.91,1).translate(x,y+.47,z),'dome');
    const tip=y+.47+.89*r;
    drum(m.white,u,v,tip,.18*r,.19*r,.18*r,10,'lantern');
    drum(m.teal,u,v,tip+.18*r,.15*r,.2*r,.02*r,10,'lantern');
    drum(m.gold,u,v,tip+.33*r,.18*r,.047*r,.008*r,8,'spire');
  }
  lantern(0,0,82.65,6.14,6.4);
  // Raised centre attic and return cornices frame the lantern.
  for(const s of [-1,1]){
    part(m.ivory,13.17*s,-.21,82.65,5.08,2.12,10.69,'attic');
    part(m.white,13.17*s,-.21,84.77,5.6,.39,11.07,'cornice');
    part(m.glass,15.72*s,-.21,83,.14,1.58,6.81,'attic');
    for(const v of [-2.22,1.8])part(m.white,15.89*s,v,82.65,.32,2.12,.51,'attic');
    part(m.ivory,12.96*s,-.21,85.16,4.56,2.27,5.65,'attic');
    part(m.white,12.96*s,-.21,87.43,5.08,.31,6.08,'cornice');
    part(m.glass,15.24*s,-.21,85.52,.18,1.64,3.18,'attic');
  }
  for(const v of [-11.36,11.36])for(const u of [-7.02,7.72]){
    part(m.ivory,u,v,82.65,5.17,1.37,5.54,'penthouse');
    part(m.white,u,v,84.02,5.59,.29,5.93,'cornice');
    lantern(u,v,84.31,2.06,2.11);
  }
  // Entrance portico & tympanum reach the turnaround but leave the lane
  // clear; the service-road ring remains separate from the front steps.
  part(m.white,-26.68,0,8.57,12.6,.86,13.86,'canopy');
  for(const v of [-5.8,-4.27,4.27,5.8]){
    drum(m.stone,-31.43,v,-.15,.85,.74,.74,12,'column');
    drum(m.white,-31.43,v,.7,7.22,.56,.42,12,'column');
    drum(m.ivory,-31.43,v,7.92,.65,.73,.72,12,'capital');
  }
  const pediment=new THREE.Shape([[-6.9,0],[6.9,0],[0,2.79]].map(p=>new THREE.Vector2(...p)));
  const [px,pz]=f.P(-32.98,0);
  put(m.ivory,new THREE.ExtrudeGeometry(pediment,{depth:12.08,bevelEnabled:false})
    .rotateY(Math.PI/2-f.a).translate(px,9.43,pz),'pediment');
  for(const v of [-6.9,6.9]){
    const g=new THREE.BoxGeometry(7.58,.24,.32);
    g.rotateZ(Math.atan2(2.79,-v)).translate(v/2,1.39,0);
    put(m.white,g.rotateY(Math.PI/2-f.a).translate(px,9.43,pz),'pediment');
  }
  for(let i=0;i<4;i++)part(m.stone,-23.47+.55*i,0,grade,5.33-1.1*i,.118*(i+1),7.63,'step');
  // Boulevard loop w556959595 and w674369969 plus ground arrival parking.
  claim(-35.9,-.61,17.1,16.45);
  plate(m.paving,[[-56,-17.7],[-32,-22.1],[17.6,-22.56],[23.1,-19.1],[23.1,12],[20,21.72],[-46.97,19.69],[-58.9,15.91]],-.15,grade,'paving');
  row(-47.4,-15.3,4,[0,1,3],-1);
  row(-47.4,4.05,4,[0,1,3],-1);
  for(const v of [-14,-8,8,14])bed(-33.26,v,3.04,3.06,'palem',.99);
  for(const v of [-11,11])bed(-26.62,v,8.95,5.15,'ketapang_tier',.61);
  // Low dark tablet between limestone piers. No rooftop billboard.
  const front=frame(...f.P(-53.2,0),f.a+.098+Math.PI/2);
  const bp=(mat,u,v,y,w,h,d,role)=>put(mat,box(front,u,v,y,w,h,d),role);
  bp(m.dark,0,0,-.15,9.12,2.34,.64,'sign');
  bp(m.white,0,0,2.19,9.21,.12,.69,'sign');
  put3DText(ctx.LMK,m.white,'THE BOULEVARD',...front.P3(0,.32,.84),...front.v,.55,.085,fid,.11,.045);
  for(const s of [-1,1]){
    for(let i=0;i<4;i++){
      bp(m.ivory,s*(4.68+3.37*i),0,-.15,.58,2.32,.68,'fence');
      bp(m.white,s*(4.68+3.37*i),0,2.17,.72,.17,.77,'fence');
    }
    for(const y of [.42,1.86])bp(m.ivory,s*9.7,0,y,10.22,.21,.44,'fence');
    for(let i=0;i<26;i++)bp(m.white,s*(4.8+.38*i),0,.63,.136,1.23,.21,'fence');
    for(const v of [3.3,10.7])bed(-54.89-.105*v*s,s*v,1.65,5.01,'glodokan',.66);
  }
  // Markings fit the smaller expanded-atlas ring as well as canonical.
  const court=frame(-1176.25,-22,Math.atan2(6.5,11));
  const sport=(mat,u,v,y,w,h,d,role)=>put(mat,box(court,u,v,y,w,h,d),role);
  registerParcelExclusion(ctx,court.cx,court.cz,6.7,15.06,court.a,'boulevard-court');
  sport(m.terracotta,0,0,-.15,13.38,.56,30.05,'pitch');
  sport(m.blue,0,0,.41,10.7,.043,23.79,'play');
  for(const s of [-1,1]){
    sport(m.white,0,s*11.86,.453,10.7,.018,.08,'line');
    sport(m.white,0,s*6.4,.453,8.23,.018,.07,'line');
    for(const d of [4.08,5.29])sport(m.white,s*d,0,.453,.075,.019,23.75,'line');
    for(let j=-4;j<=4;j++)sport(m.dark,s*6.51,j*3.68,.41,.12,3.28,.12,'fence');
    for(const y of [1.74,3.61])sport(m.dark,s*6.51,s<0?1.84:0,y,.082,.08,s<0?25.79:29.47,'fence');
    sport(m.dark,s*5.89,0,.453,.14,1.09,.14,'net');
  }
  sport(m.white,0,0,.453,.063,.021,12.8,'line');
  for(let i=0;i<5;i++)sport(m.dark,0,0,.47+.19*i,11.78,.056,.061,'net');
  sport(m.white,0,0,1.43,11.78,.075,.086,'net');
  // The court is reached from the east side of the turnaround. A path and
  // shade occupy the narrow gap between the facility and the school fence.
  part(m.paving,25.92,-8.62,-.15,5.99,grade+.15,35.14,'paving');
  part(m.stone,25.19,-8.83,grade,1.59,.113,34.19,'walk');
  for(const [u,v] of [[26.92,-19.32],[26.54,-12.3],[26,-4.6],[25.92,3.74],
    [26.01,10.2],[33.4,11.44],[38.61,11.71],[44.79,1],[45.24,-11.57],
    [46.81,-20.7],[45.77,-29.58],[36.18,-29.41],[19.33,-26.19]]){
    bed(u,v,1.52,2.46,u<28?'glodokan':'ketapang_tier',u<28?.67:.73);
  }
  for(const v of [-14.7,14.7]){
    for(let i=-2;i<=2;i++)sport(m.dark,i*3.2,v,.41,.13,3.26,.13,'fence');
    for(const y of [.59,1.74,3.61])sport(m.dark,0,v,y,12.87,.077,.09,'fence');
  }
  // A small open gate between the northwest pair of posts.
  part(m.stone,27.33,-22.82,grade,4.38,.14,2.25,'walk');
  finish(98.116,'±98 m · 24 plantas incluido el nivel de instalaciones');
}

// Plaza Simas. The long north return is punctured, not another curtain
// wall. The glazed street bay steps back over the recessed banking doors.
export function buildPlazaSimas(ctx,{fid,ring},m){
  const {frame,ext,box,safeInset,hollowParapet,edges}=ctx.LK;
  const f=frame(-1344,-39,.52);
  const {part,drum,plate,put,claim,bed,finish}=site(ctx,fid,f,m,'plaza-simas');
  // The raw NE corner of w491571682 sits 0.8–1.1 m inside the
  // service lane w1034971075. Keep the entrance and roof on the same
  // retreated line, without changing either road or the adjacent bay.
  ring=ring.map(([x,z])=>{
    const u=(x-f.cx)*f.u[0]+(z-f.cz)*f.u[1];
    const shift=Math.max(0,u-31.48);
    return [x-shift*f.u[0],z-shift*f.u[1]];
  });
  put(m.dark,ext([ring],-.15,.76),'plinth');
  put(m.glass,ext([safeInset(ring,.19)],.76,36.2),'glazing');
  for(const e of edges(ring)){
    const {fr,l,n}=e;
    const north=n[0]*f.v[0]+n[1]*f.v[1]<-.94;
    const thinReturn=n[0]*f.u[0]+n[1]*f.u[1]<-.94;
    const framePart=(mat,u,y,w,h,d,role)=>put(mat,box(fr,u,.08,y,w,h,d),role);
    if(north||thinReturn){
      const nBay=Math.max(2,Math.round(l/4.37)),pitch=l/nBay;
      for(let i=0;i<=nBay;i++){
        const w=i===0||i===nBay?pitch*.33:pitch*.58;
        framePart(m.white,Math.max(w/2,Math.min(l-w/2,pitch*i)),.75,w,35.5,.76,'pier');
      }
      for(let i=0;i<10;i++)framePart(m.white,l/2,.75+3.56*i,l,i<3?2.79:1.99,.78,'sill');
      if(l>45){
        framePart(m.roof,l*.42,12.2,11.82,13.74,.96,'vent');
        for(let i=0;i<=5;i++)framePart(m.metal,l*.42,12.2+i*2.71,12.03,.23,1.41,'louvre');
      }
    }else{
      const nBay=Math.max(3,Math.round(l/2.58));
      for(let i=0;i<=nBay;i++)
        framePart(m.metal,.12+(l-.24)*i/nBay,.74,.22,35.59,.61,'mullion');
      for(let i=1;i<10;i++)framePart(m.metal,l/2,.67+i*3.56,l,.38,.62,'lintel');
    }
  }
  put(m.white,ext([ring],36.2,37.01),'crown');
  put(m.roof,ext([safeInset(ring,.25)],37.01,37.15),'roof');
  put(m.white,hollowParapet(ring,37.01,38,0,.32),'coping');
  // Panes in four groups, with service clearances at the parapet.
  for(const u of [-11,10])for(const v of [-9,9]){
    part(m.metal,u,v,37.15,19.58,.34,13.51,'rack');
    for(let i=-2;i<=2;i++)for(let j=-1;j<=1;j++)
      part(m.solar,u+3.83*i,v+4.4*j,37.49,3.68,.12,4.22,'collector');
  }
  for(const [u,v] of [[-28,7],[27,-10]]){
    part(m.white,u,v,37.15,6.4,2.65,10.87,'plant');
    part(m.metal,u,v,39.8,6.59,.17,11.21,'plant-cap');
    for(const d of [-2.55,2.55])drum(m.roof,u,v+d,39.97,.23,1.85,1.85,12,'fan');
  }
  const sign=frame(...f.P(31.48,-7.28),f.a-Math.PI/2);
  put(m.white,box(sign,0,0,32.45,17.64,4.77,1.42),'carrier');
  put3DText(ctx.LMK,m.red,'SINARMAS',...sign.P3(1,.71,33.21),...sign.v,1.81,.16,fid,.1,.07);
  put3DText(ctx.LMK,m.dark,'BANK',...sign.P3(-3,.71,35.39),...sign.v,.86,.1,fid,.12,.055);
  // Canopy follows the recessed face; the OSM drive between u=32–36
  // and branches north and south pass outside the line of supports.
  claim(36,1,13,23.9);
  plate(m.paving,[[14,-25.7],[46,-24.6],[46,27.7],[-12,25],[-12,16],[14,15]],-.15,grade,'paving');
  part(m.stone,24.16,9.85,grade,3.76,.35,16.73,'walk');
  part(m.glass,29.01,9.68,5.5,13.78,.33,12.24,'canopy');
  for(const v of [3.48,15.87]){
    part(m.white,29.01,v,5.37,14.25,.7,.36,'canopy');
    part(m.metal,29.81,v,-.15,.46,5.57,.46,'column');
  }
  part(m.white,36,9.68,5.37,.42,.7,12.76,'canopy');
  for(let j=0;j<5;j++)part(m.metal,29.01,4.62+2.45*j,5.83,13.72,.12,.17,'rib');
  for(const v of [-15.3,-9.5,-3.8,2.9,9.97,16.94])bed(40.22,v,3.12,4.74,'palem',.93);
  part(m.stone,44.25,1.06,grade,2.57,.2,37.06,'walk');
  part(m.bronze,44.25,1.06,grade+.2,.36,.043,36.91,'tactile');
  finish(40.2,'±40 m · 10 plantas');
}

