import { BALITUNG_IDENTITY_CURATION as sites } from './balitung-identity-plan.js';
import { measure3DText, put3DText } from './text-3d.js';
import { strutBetween } from '../arch/tectonic-kernel.js';
import { placeGunawarmanContext } from './gunawarman-context-detail.js';
import { submitScbdPlanting } from './scbd-planting-batch.js';

// South-side chainages on w650428282. Limits are the private pavement at the
// back of the public walk, NOT a postal/cadastral boundary. No aprons across
// the protected passage to ZODIAC and CAIMAN at 153.3. Unnamed = no lettering.
const fronts = {
  w124080241: { walk:27, limits:[20.4,33.6], finish:'sand', trim:'olive', hip:'tile', bay:3.2 },
  w124080249: { walk:55, limits:[46.6,59.5], finish:'brick', trim:'dark', name:"ROGER'S SALON", bay:3.7 },
  w538876289: { walk:67, limits:[63.5,70.6], finish:'brick', trim:'steel', hip:'slate', bay:2.2 },
  w538876290: { walk:79, limits:[74,84.4], finish:'cream', trim:'teak', name:'SALIRA', bay:2.9 },
  w124080198: { walk:89.25, drive:94.8, limits:[86.3,97.7], finish:'brick', trim:'white', name:'MO-MO PARADISE', bay:2.3 },
  w124080274: { walk:105, limits:[101,109], finish:'paver', trim:'bronze', hip:'slate', bay:2.5 },
  w124080196: { walk:115.8, drive:120, limits:[113.3,122], finish:'cream', trim:'green', name:'APOTEK POTENZA', bay:3 },
  w124080210: { walk:130, limits:[127,136.5], finish:'slate', trim:'teak', name:'NANJYA MONJYA', hip:'tile', bay:2.1 },
  w124080247: { walk:142.75, drive:147.21, limits:[139.6,149.9], finish:'brick', trim:'dark', name:'MAGAL', bay:2.4 },
  w529341142: { walk:160.5, limits:[155.7,167], finish:'sand', trim:'red', name:'DEMIE', bay:2.8 },
  w124080213: { walk:173.75, drive:177.6, limits:[171,180], finish:'cream', trim:'stone', name:'DANDELION', bay:3.1 },
  w124080221: { walk:185.75, limits:[183.2,189.4], finish:'brick', trim:'slate', hip:'tile', bay:3.2 },
  w529341141: { side:true, finish:'white', trim:'white', name:'ZODIAC', bay:2 },
  w529341143: { side:true, finish:'dark', trim:'bronze', name:'CAIMAN', bay:3.1 },
};

const grade=.56;
function project(f,[x,z]) {
  const dx=x-f.cx, dz=z-f.cz;
  return [dx*f.u[0]+dz*f.u[1],dx*f.v[0]+dz*f.v[1]];
}
function plot(pl,s,d=6.1) {
  const [x,z,tx,tz]=pl.at(s);
  return [x-tz*d,z+tx*d];
}

export function buildBalitungIdentity(ctx,LMK,LK,addDet,m) {
  const pl=ctx.ROADS?.find(rd=>rd.r?.id==='w650428282')?.pl;
  const plants=[];
  for (const [id,site] of Object.entries(fronts)) addDet(id,({fid,ring})=>{
    const faces=LK.edges(ring,1);
    const e=faces.find(a=>site.side ? a.n[0]<-.8 : a.n[1]<-.8);
    if(!e) return;
    const f=LK.frame(...e.fr.P(e.l/2,0),e.fr.a+Math.PI);
    const walk=!site.side && pl ? project(f,plot(pl,site.walk)) : null;
    const door=walk?.[0]??0;
    const put=(mat,g,role)=>LMK.put(mat,g,fid,{owner:id,role});
    const slab=(mat,shape,lo,hi,role)=>put(mat,LK.ext([shape],lo,hi),role);
    const lot={ctx,LK,id,fid,ring,m,put,slab,site,faces,e,f,door,walk,plants,pl};
    buildShop(lot);
    if(walk) buildApron(lot);
    if(site.side && pl) buildPassage(lot);
  });
  if(plants.length) submitScbdPlanting(ctx,'balitung-senopati-south',plants);
}

function buildShop({LK,id,ring,site,m,faces,e,f,door,put,slab}) {
  const {h,st}=sites[id];
  const w=e.l, side=site.side, finish=m[site.finish], trim=m[site.trim];
  const base=h-(site.hip?1.65:.45);
  const box=(mat,u,v,y,width,height,d,role='facade')=>put(mat,LK.box(f,u,v,y,width,height,d),role);
  const letters=(mat,text,u,v,y,width,height)=>{
    const [x,z]=f.P(u,v);
    const size=Math.min(height,width/measure3DText(text,1,.105));
    put3DText({put:(mat,g)=>put(mat,g,'letters')},mat,text,x,y-size/2,z,...f.v,size,.07,-1,.105,.034);
  };
  slab(m.stone,ring,-.12,grade,'foundation');
  slab(m.glass,LK.safeInset(ring,.23),grade-.02,base-.16,'glazing');
  if(st>1) slab(finish,ring,3.73,4.26,'spandrel');
  for(const a of faces) {
    // Replace the default continuous glass drum with actual party walls;
    // divide the back windows and set the shop panes behind the piers.
    const n=Math.max(2,Math.round(a.l/site.bay));
    if(a!==e && Math.abs(a.n[0]*e.n[0]+a.n[1]*e.n[1])<.4) {
      put(finish,LK.box(a.fr,a.l/2,.18,grade,a.l-.08,base-grade-.08,.38),'party-wall');
      continue;
    }
    for(let k=0;k<=n;k++) {
      const u=.2+(a.l-.4)*k/n;
      if(a===e && Math.abs(w/2-u-door)<1.12) continue;
      const end=k===0 || k===n;
      put(end?finish:m.dark,LK.box(a.fr,u,.116,grade,a.l<4 ? .1:end ? .33:.094,base-grade-.14,.36),'mullion');
    }
  }
  slab(finish,ring,base-.2,base,'coping');
  if(site.hip) {
    put(m[site.hip],LK.polyLimasan(ring,base-.03,h-base,.08,Math.min(w*.4,4),3),'hip');
  } else {
    slab(m.slate,LK.safeInset(ring,.12),base-.06,base+.04,'roof');
    put(finish,LK.hollowParapet(ring,base-.01,h,0,.2),'parapet');
    // Small inset roof lantern, not a repeated line of arbitrary HVAC props.
    if(id==='w124080249' || id==='w124080213') {
      box(m.steel,0,-6,base,3.52,.32,2.42,'lantern');
      for(const s of [-1,1]) box(m.glass,s*.85,-6,base+.3,1.61,.09,2.25,'lantern');
    }
  }
  const light=site.trim==='white' || site.trim==='stone';
  const lintel=st===1?3.32:3.75;
  const canopy=side ? .59:id==='w124080249'?2.7:id==='w124080210'?2.35:1.55;
  const span=side?w-.3:w-.65;
  // Double glass door, bronze reveals, threshold and two handles. The
  // floor route below is projected back to this exact pair of door leaves.
  for(const b of [-1,1]) {
    box(trim,door+b*.966,-.029,grade,.146,2.65,.44,'jamb');
    box(m.glass,door+b*.449,-.085,grade,.877,2.54,.13,'door');
    box(m.bronze,door+b*.088,.005,1.36,.037,.65,.07,'handle');
  }
  box(trim,door,-.03,3.08,2.07,.13,.435,'head');
  box(trim,0,canopy/2-.16,lintel-.2,span,.2,canopy+.32,'canopy');
  box(m.dark,0,canopy-.046,lintel-.23,span+.025,.049,.091,'fascia');
  if(!side) for(const b of [-1,1]) {
    const u=b*(span/2-.37);
    put(m.steel,strutBetween(f.P3(u,-.04,lintel+.6),f.P3(u,canopy-.1,lintel-.03),.063,.07),'stay');
  }
  if(site.name) {
    const depth=side ? .18:.26;
    box(trim,0,0,lintel-.03,span,.77,depth*2,'fascia');
    letters(light?m.dark:m.cream,site.name,0,depth,lintel+.35,span-.27,side ? .36:.49);
  }
  // Distinctive street-facing layers (see source ledger). No invented
  // tenant on an uncertain lot, nor a floating generic sign in its place.
  if(id==='w124080249') {
    box(m.dark,0,-.05,4.51,w-.48,2.81,.43);
    for(let i=-14;i<=14;i++) box(i%6===0?m.steel:m.slate,i*.45,.247,4.57,.117,2.7,.205,'fins');
    for(const y of [5.23,6.59]) box(m.cream,.4,.365,y,w*.81,.05,.071);
  } else if(id==='w538876290') {
    // Timber frame and rolled blinds shown in the 2026 outdoor photo.
    // Keep the open dining run at ground level; upper windows are under
    // their own lintel, with no invented upper-floor outdoor deck.
    const opening=Math.min(w-.9,8.8), count=3, bay=opening/count;
    box(m.teak,0,.14,6.14,opening,.19,.28,'salira-timber');
    for(let i=0;i<count;i++){
      const u=(i-1)*bay;
      box(m.dark,u,.044,4.36,bay-.11,1.68,.16,'salira-window-reveal');
      box(m.glass,u,.137,4.52,bay-.38,1.43,.047,'salira-upper-window');
      for(let j=0;j<5;j++) box(m.sand,u,.18,5.96-j*.153,bay-.30,.121,.045,'salira-blind');
      box(m.teak,u-bay*.5,.22,4.20,.113,2.16,.21,'salira-timber');
    }
    box(m.teak,opening/2,.22,4.20,.113,2.16,.21,'salira-timber');
  } else if(id==='w124080198') {
    for(let i=-7;i<=7;i++) box(m.bronze,i*.743,.025,4.49,.17,4.33,.53,'screen');
    for(let i=-7;i<7;i++) {
      const x=i*.743;
      put(m.teak,strutBetween(f.P3(x,.24,4.56),f.P3(x+.743,.24,8.83),.084,.095),'screen');
    }
    box(m.bronze,0,.125,8.71,w,.26,.92);
    box(m.red,0,.281,6.1,1.02,1.03,.175,'seal');
    letters(m.cream,'M',0,.368,6.616,.806,.632);
  } else if(id==='w124080196') {
    box(m.dark,-1,0,5.72,5.11,.96,.56);
    letters(m.cream,'BASO AHA',-1,.28,6.2,4.7,.49);
    box(m.green,2.66,-.012,5.51,.45,1.51,.61);
    box(m.green,2.66,.015,6.04,1.49,.45,.61);
  } else if(id==='w124080213') {
    for(const b of [-1,1]) for(let i=0;i<3;i++)
      box(m.cream,b*(w/2-.28-.31*i),.061,4.28,.19,3.48,.65,'reveal');
    box(m.bronze,0,.014,7.38,w-.34,.108,.67);
  } else if(id==='w529341141') {
    for(const s of [-1,1]) box(m.white,s*1.17,.068,grade,.41,2.78,.58,'portal');
  } else if(id==='w124080247' || id==='w124080210') {
    const metal=id==='w124080247';
    for(let i=-5;i<=5;i++) box(metal?m.steel:m.wood,i*w/12,-.04,4.5,metal ? .096:.175,base-4.66,.54,'screen');
    if(metal) box(m.red,0,.28,4.69,w-.52,.15,.21);
  }
}

function buildApron({ctx,LK,id,fid,site,m,e,f,door,walk,plants,slab,pl}){
  const [lo,hi]=site.limits;
  const s=site.walk;
  const edge=t=>plot(pl,t);
  const half=e.l*.5-.05;
  const depth=walk[1];
  // Tie the full court and its lighter 1.8 m footpath to the same public
  // line. This still works where the frontage isn't parallel to the kerb.
  slab(site.drive?m.concrete:m.paver,[f.P(half,0),edge(lo),edge(hi),f.P(-half,0)],-.08,grade,'apron');
  slab(m.sand,[f.P(door+.9,0),edge(s-.9),edge(s+.9),f.P(door-.9,0)],grade-.05,grade+.016,'walk');
  const bounds=[];
  if(site.drive) {
    const d=site.drive;
    const lane=[plot(pl,d-1.55,6.1),plot(pl,d+1.55,6.1),plot(pl,d+1.55,11.65),plot(pl,d-1.55,11.65)];
    slab(m.slate,lane,grade-.05,grade+.013,'bay');
    const [,,tx,tz]=pl.at(d);
    const parking=LK.frame(...edge(d),Math.atan2(-tz,-tx));
    const X=lane.map(p=>project(f,p)[0]);
    const Y=lane.map(p=>project(f,p)[1]);
    bounds.push([Math.min(...X),Math.max(...X),Math.min(...Y),Math.max(...Y)]);
    placeGunawarmanContext(ctx,m,{
      id,fid,frame:parking,door:project(parking,f.P(door,0)),walk:project(parking,edge(s)),
      zones:[{bounds:[-1.28,1.28,-5.25,-.32],y:grade+.013,kinds:['parking'],driveway:true}],plants,
    });
  }
  const zones=[{bounds:[door-.76,door+.76,.09,.85],y:grade+.016,kinds:['threshold']}];
  const zone=(u,v,w,d,...kinds)=>zones.push({bounds:[u-w/2,u+w/2,v-d/2,v+d/2],y:grade,kinds});
  // On deep forecourts place shop furniture on the wider shoulder,
  // behind the parking head. Reserve the through path before placement.
  const shoulder=door>0?-1:1;
  const outer=half-1.42;
  const near=outer*shoulder;
  zone(near,1.03,1.6,.77,'garden');
  if(id==='w538876290'){
    // Dark terrace surface, one communal timber table with twin benches,
    // then a stone pot. Full seating clearance stays off the walk line.
    const x=near, v=3.0, width=2.06, d=2.68;
    const corners=[f.P(x-width/2,v-d/2),f.P(x+width/2,v-d/2),f.P(x+width/2,v+d/2),f.P(x-width/2,v+d/2)];
    const along=([X,Z])=>{
      const [ax,az,tx,tz]=pl.at(s); return s+(X-ax)*tx+(Z-az)*tz;
    };
    if(corners.every(p=>along(p)>lo+.12 && along(p)<hi-.12)
       && Math.abs(x-door)>width/2+.99 && depth>v+d/2+.20){
      slab(m.dark,corners,grade-.017,grade+.034,'salira-terrace');
      const part=(mat,u,z,y,w,h,d,role)=>ctx.LMK.put(mat,LK.box(f,u,z,y,w,h,d),fid,{owner:id,role});
      for(const t of [-1,1]){
        for(const zz of [-.68,.68]) part(m.steel,x+t*.27,v+zz,grade+.034,.075,.68,.10,'salira-table');
        for(const zz of [-.70,.70]) part(m.steel,x+t*.74,v+zz,grade+.034,.084,.36,.10,'salira-bench');
        part(m.teak,x+t*.74,v,grade+.396,.37,.068,1.86,'salira-bench');
      }
      part(m.teak,x,v,grade+.708,.73,.082,1.88,'salira-table');
    } else zone(x,v,2.2,1.57,'table');
    zone(-near,1.95,1.15,.86,'menu');
  } else if(id==='w124080210' || id==='w529341142') {
    zone(near,2.51,2.2,1.57,'table');
    zone(-near,1.95,1.15,.86,'menu');
  } else if(id==='w124080198' || id==='w124080247') {
    zone(door-1.85,1.39,1.11,.7,'host');
    zone(near,2.82,2.24,1.66,'table');
  } else if(id==='w124080213') {
    zone(-outer,2.49,1.65,.85,'garden');
  }
  if(depth>8) {
    // No sign on the stop side of Roger's. A tenant directory stays inside
    // the court; do not invent ad creative or put a pole in the road.
    // Project furniture in from the street edge. A perpendicular offset
    // from a skewed shopfront can land the outer corner on bare ground.
    const station=site.drive || shoulder>0 ? lo+.94 : hi-.94;
    const streetZone=(s,dist,kind)=>{
      const [u,v]=project(f,plot(pl,s,6.1+dist));
      zone(u,v,1.53,.69,kind);
    };
    if(site.name && id!=='w124080249' && id!=='w124080247') streetZone(station,1.91,'sign');
    streetZone(station,3.42,'garden');
    if(!site.drive) streetZone(shoulder>0?hi-1.1:lo+1.1,2.73,'garden');
  }
  placeGunawarmanContext(ctx,m,{
    id,fid,frame:f,door:[door,0],walk,plants,zones,blocked:bounds,
    label:id==='w124080196'?'POTENZA':site.name,
  });
}

function buildPassage({id,pl,slab,m,f}) {
  // The rear two addresses share a walk beside the noodle shop, not a
  // frontage that visitors would have to reach through DEMIE's glass.
  const at=(s,d)=>plot(pl,s,d);
  const zodiac=id==='w529341141';
  if(zodiac) {
    slab(m.paver,[at(152.45,6.1),at(154.15,6.1),at(153.32,21.8),at(151.59,21.8)],-.08,grade,'passage');
  } else {
    slab(m.paver,[at(151.59,21.8),at(153.32,21.8),at(153.04,31.68),at(151.31,31.68)],-.08,grade,'passage');
  }
  const d=zodiac?19.97:27.2;
  const x=zodiac?152.73:152.42;
  slab(m.sand,[f.P(.85,0),f.P(-.85,0),at(x,d-.85),at(x,d+.85)],.01,grade+.016,'threshold-link');
}

