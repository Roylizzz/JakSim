import { placeGunawarmanContext } from './gunawarman-context-detail.js';
import * as THREE from 'three';
import { PLINTH_EMBED_Y as ground } from '../arch/tectonic-kernel.js';
import { put3DText } from './text-3d.js';
import { GUNAWARMAN_SIDE_CURATION as plan } from './gunawarman-side-plan.js';

// Approach ends, not building centres. These are in the private setback,
// allowing the road module its continuous accessible strip over the inlet.
// Entry vector, termination X/Z, typology, roof and wall per frontage.
const fronts = {
  w528351628:['N',-2255,5510.86,'club','slate','cream'],
  w124075568:['S',-2166.8,5470.22,'chief','dark','cream'],
  w528351610:['E',-2232.6,5551,'gallery','slate','sand'],
  w538876309:['N',-2166,5477.7,'court','dark','clay'],
  w528351594:['S',-2161,5536.1,'court','tile','sand'],
  w528351500:['N',-2252.5,5591.7,'gallery','slate','cream'],
  w528351584:['N',-2161,5544.1,'terrace','tile','cream'],
  w528351567:['S',-2165,5662.45,'terrace','dark','sand'],
  w528351625:['N',-2272,5510.7,'terrace','dark','cream'],
  w528351612:['S',-2272,5583.92,'gallery','slate','sand'],
  w528351498:['S',-2270,5658.56,'house','tile','cream'],
  w528351497:['S',-2295,5658.5,'terrace','clay','sand'],
  w538876307:['N',-2150,5477.95,'house','tile','cream'],
  w538876305:['N',-2136,5477.95,'house','dark','sand'],
  w528351595:['S',-2149,5536.1,'house','clay','cream'],
  w528351597:['S',-2136,5536.1,'house','tile','sand'],
  w528351582:['S',-2146,5602.5,'terrace','dark','cream'],
  w528351566:['S',-2149,5662.45,'house','dark','sand'],
};

// The north/south counterpart addresses refer to an approach, not a roof
// centre. Footprints are clipped back inside the fixed atlas edges. +v faces
// the named road; "out" meets its pedestrian cut, not a speculative car bay.
//             x,     z,       angle, width, depth, out,  door,  walk
const returns = {
  w528351583:[-2169.10,5582.25, Math.PI/2,17.65,11.82,5.34,2.60,2.60],
  w528351548:[-2055.48,5719.25, 0,13.00,17.46,17.13,-3.06,0],
  w528351547:[-2069.50,5720.60, 0,11.80,19.75,16.30,0,0],
  w528332401:[-2057.20,5925.25,-Math.PI/2,11.62,18.76,2.45,.10,0],
  w393320621:[-2066.10,5946.33, Math.PI,21.20,13.20,2.75,-2.10,-2.10],
  w393320622:[-2053.95,6025.75,-Math.PI/2,10.83,15.19,2.52,-1.55,0],
  w498229925:[-2025.95,5909,    Math.PI/2,7.46,15.99,7.61,0,0],
};

function returnCourt(ctx,m,site,id,fid,plants,tools) {
  const {frame,quad,tris,polyLimasan,hollowParapet}=ctx.LK;
  const {put,block,slab,pane,sign}=tools;
  const [x,z,angle,width,depth,out,door,walk]=returns[id];
  const f=frame(x,z,angle), half=width/2, y=.46;
  const part=(mat,...args)=>block(mat,f,...args);
  const rect=(a,b,c,d)=>[f.P(a,c),f.P(b,c),f.P(b,d),f.P(a,d)];
  const zones=[],blocked=[];
  const zone=(kind,...bounds)=>zones.push({kinds:[kind],bounds,y});
  const park=id==='w528351583', straw=id==='w528351548', west=id==='w528351547';
  const waras=id==='w528332401', dap=id==='w393320621', chief=id==='w393320622';
  const wood=park||dap;
  const wall=waras?m.tile:wood?m.sand:chief||straw?m.cream:m.concrete;
  const recess=dap?2.6:park?1.3:chief?1.1:.38;
  const eave=site.h-(waras||dap||chief||west?1.36:.52);
  const roof=rect(-half,half,-depth,0), foot=rect(-half+.18,half-.18,-depth+.2,-recess);
  // Keep a constant private apron, narrow to the pedestrian axis at the lane.
  const pavedTo=out-(out>10?3.1:dap?.92:.48);
  const a=half-.25;
  slab(m.stone,roof,ground,.425);
  slab(straw||park?m.sand:m.concrete,[f.P(-a,-recess-.08),f.P(a,-recess-.08),
    f.P(a,pavedTo),f.P(walk+1,out),f.P(walk-1,out),f.P(-a,pavedTo)],ground,y);
  slab(wall,foot,.451,eave-.12);
  slab(m.stone,roof,eave-.14,eave);
  if(waras||dap||chief||west) {
    put(chief?m.dark:west?m.slate:waras?m.tile:m.clay,polyLimasan(roof,eave-.02,1.38,0,half*.73,4));
  } else {
    put(wall,hollowParapet(roof,eave-.009,site.h,0,.18));
    part(m.slate,0,-depth*.66,eave-.02,width*.43,.18,2.3);
    for(let i=-2;i<=2;i++)part(m.dark,i*.62,-depth*.66,eave+.15,.22,.16,2.1);
  }
  // Two linked shop wings and an actual recessed entrance, not a glass
  // sheet pretending to be the door. The public route joins its centre.
  const front=-recess+.037;
  pane(f,door,front,y,3.05,1.92,2,wood?m.wood:m.steel);
  for(const side of [-1,1]) {
    const left=side===-1?-half+.47:door+1.18, right=side===-1?door-1.18:half-.47;
    if(right-left>1) pane(f,(left+right)/2,front,chief?.52:.78,3.12,right-left,Math.ceil((right-left)/1.38),wood?m.wood:m.steel);
    part(wood?m.wood:m.steel,door+side*1.04,front+.038,y,.117,2.68,.15);
    part(wood?m.cream:m.wood,door+side*.105,front+.051,1.28,.052,.61,.073);
    const g=frame(...f.P(side*(half-.18),-(depth+recess)/2),angle-side*Math.PI/2);
    const n=Math.floor((depth-recess)/3.8);
    for(let k=0;k<n;k++){
      const p=(k-(n-1)/2)*3.63;
      pane(g,p,.042,1.07,2.72,2.05,2);
      if(site.st>1)pane(g,p,.042,4.45,eave-.45,1.98,2);
    }
  }
  if(site.st>1) {
    pane(f,0,front,4.64,eave-.47,width-1.36,Math.ceil(width/2));
    part(m.cream,0,-recess*.5,4.28,width,.19,recess+.34);
    for(let i=-3;i<=3;i++)part(wall,i*(width-1.03)/6,front+.12,4.42,.16,eave-4.48,.33);
  }
  // Host-specific, not a shared roadside ad. Clearances are authored on
  // the actual paving; thin threshold mats may sit on the walk.
  zone('threshold',door-.82,door+.82,front+.15,front+.95);
  if(park) {
    // Chope's Suara pin lies on the WEST approach of this corner plot.
    // Retain a second access off Erlangga II without a second brand.
    slab(m.concrete,[[-2169.1,5591.01],[-2157.51,5591.01],[-2157.51,5594.05],
      [-2162.18,5597.2],[-2162.18,5602.48],[-2165.8,5602.48],[-2165.8,5597.2],[-2169.1,5594.05]],ground,.452);
    part(m.wood,2.62,-.24,3.25,7.35,.82,2.48);
    part(m.steel,2.62,.98,3.27,7.41,.67,.14);
    sign(f,2.62,1.052,3.39,'SUARA',.43,m.cream);
    for(let i=0;i<17;i++)part(m.wood,-8.33+i*.394,-.48,y,.132,3.87,.57);
    for(const c of [-1.17,6.45]) {
      part(m.wood,c,.53,y,.22,2.84,.23);blocked.push([c-.14,c+.14,.39,.67]);
    }
    zone('host',.43,1.6,-.41,.65);
    zone('garden',-8,-5.95,.84,1.74);
    zone('garden',-5.95,-3.88,.84,1.74);
    zone('garden',5.16,7.85,2.15,3.35);
  } else if(straw) {
    // Photographed fabric catenaries, slim steel frame, offset lettering,
    // narrow entrance on the left, planted sill and gravel terrace.
    part(m.cream,0,-.15,3.14,width,.99,.38);
    sign(f,1.48,.044,3.49,'straw & brew',.51,m.steel);
    for(const c of [-5.95,-1.08,5.87]) {
      part(m.steel,c,5.1,y,.106,2.93,.106);
      part(m.steel,c,2.46,3.28,.09,.105,5.49);
      blocked.push([c-.08,c+.08,5,5.2]);
    }
    part(m.steel,0,5.1,3.24,12.12,.12,.11);
    const fabric=[];
    for(let i=0;i<6;i++) {
      const start=-5.96+i*1.99;
      const p=(u,t)=>f.P3(u,t,3.25-.19*Math.sin((u-start)*Math.PI/1.9)-.036*Math.sin(t*.599));
      for(let j=0;j<6;j++) {
        const u=start+1.9*j/6, v=start+1.9*(j+1)/6;
        fabric.push(...quad(p(u,.06),p(v,.06),p(v,5.1),p(u,5.1)));
      }
    }
    put(m.cream,tris(fabric,true));
    for(const c of [.33,2.06,3.79]) zone('garden',c-.8,c+.8,5.27,6.16);
    for(const c of [-.5,2.08,4.66])zone('table',c-1.15,c+1.15,1.23,3.63);
    zone('menu',-4.93,-4.16,4,5.1);
    for(let i=0;i<9;i++) {
      const t=(i+.5)/9;
      part(m.stone,door*(1-t),5.16+t*10.98,y,1.78,.038,.96);
    }
  } else if(west) {
    // Overture's stale host is intentionally anonymous. Preserve a narrow
    // access to this frontage rather than cloning the café twice.
    part(m.slate,0,.57,3.11,5.97,.18,2.18);
    for(const c of [-2.76,2.76])part(m.steel,c,1.41,y,.14,2.74,.14);
    zone('garden',-5,-3.18,3.16,4.45);
    zone('garden',3.18,5,3.16,4.45);
    for(const side of [-1,1]) {
      part(m.stone,side*3.5,11.9,y,3.86,.37,.38);
      for(const h of [.81,1.11,1.41])part(m.wood,side*3.5,11.9,h,3.86,.135,.13);
      for(const u of [1.63,5.37])part(m.steel,side*u,11.9,y,.155,1.19,.24);
      zone('garden',side*3.58-1,side*3.58+1,10.29,11.47);
    }
  } else if(waras) {
    part(m.dark,0,.17,3.05,10.97,.15,1.25);
    part(m.cream,0,.76,3.04,10.99,.69,.13);
    sign(f,0,.828,3.165,'WARAS',.45,m.tile);
    for(const c of [-4.96,4.96])part(m.wood,c,.58,y,.16,2.65,.16);
    zone('menu',1.31,2.64,.23,1.34);
    zone('garden',-4.42,-2.57,.31,1.14);
  } else if(dap) {
    // Shorten the east roof return: the source footprint nicks Ciragil I.
    // Seat diners within a deep shaded gallery, never on Cikatomas itself.
    part(m.dark,0,-1.11,3.87,width,.17,3.21);
    part(m.wood,0,.41,3.18,width,.78,.23);
    sign(f,-2.1,.53,3.32,'DAPOER CIRAGIL',.43,m.cream);
    for(const c of [-9.87,-6.13,.63,5.21,9.87]) {
      part(m.wood,c,.26,y,.24,2.84,.24);
      blocked.push([c-.13,c+.13,.13,.39]);
    }
    for(const c of [-7.82,3.06,7.58])zone('table',c-1.42,c+1.42,-2.32,-.17);
    zone('host',-4.6,-3.38,-.79,.49);
    zone('garden',-8.87,-6.98,.48,1.18);
  } else if(chief) {
    // CHIEF's Ciragil roastery has an ochre roundel projecting from a
    // pale brick return. This is separate from the Erlangga barber.
    part(m.dark,-1.94,-.31,3.05,6.95,.31,1.91);
    part(m.cream,3.08,-.25,y,4.31,3.52,.39);
    for(let k=0;k<12;k++)part(m.sand,3.08,-.045,.58+k*.26,4.25,.038,.054);
    put(m.wood,new THREE.CylinderGeometry(1.13,1.13,.14,30)
      .rotateX(Math.PI/2).rotateY(f.ry).translate(...f.P3(3.36,.058,2.27)));
    sign(f,2.45,.134,2.25,'CHIEF',.43,m.steel);
    sign(f,3.63,.134,1.91,'Coffee',.23,m.steel);
    zone('garden',-4.67,-3.13,.647,1.302);
    zone('menu',1.37,2.15,.22,.82);
  } else {
    part(m.steel,0,.42,3.08,width,.22,1.86);
    part(m.wood,0,1.31,3.05,width,.64,.17);
    sign(f,0,1.4,3.164,'COBE',.41,m.cream);
    for(const c of [-3.28,3.28])part(m.steel,c,1.13,y,.12,2.64,.12);
    zone('menu',1.46,2.85,.37,1.61);
    zone('garden',-2.76,-1.11,1.41,2.5);
    zone('garden',1.18,3.04,4.77,6.42);
  }
  placeGunawarmanContext(ctx,m,{id,fid,frame:f,plants,door:[door,front],walk:[walk,out],zones,blocked});
}


export function buildGunawarmanSide(ctx, m) {
  const {frame, edges, safeInset, hollowParapet, polyLimasan, ext, box, quad, tris} = ctx.LK;
  const emit=ctx.LMK, shrubs=[];
  // The first vertex and winding can differ by atlas. Pick the REAL edge
  // facing the entrance lane. A bend on Daksa II leaves the elbow intact.
  const face=e=>({...frame(...e.fr.P(e.l/2,0),e.fr.a+Math.PI),width:e.l});
  for (const [id, site] of Object.entries(plan)) ctx.addDet(id,({ring,fid})=>{
    const put=(material,g)=>emit.put(material,g,fid);
    const block=(material,f,...args)=>put(material,box(f,...args));
    const slab=(material,r,b,t)=>put(material,ext([r],b,t));
    function bed(f,u,v,w,d) {
      block(m.stone,f,u,v,ground,w,.94,d);
      block(m.soil,f,u,v,.77,w-.16,.09,d-.16);
      const n=Math.floor(w/.69);
      for(let j=0;j<n;j++){
        const [x,z]=f.P(u+w*((j+.5)/n-.5),v);
        shrubs.push([x,.86,z,f.a+j*.34,.61,.64+(j%3)*.12,.65,.22,.39,.15,j%3?'shrub':'shrubPucuk']);
      }
    }
    function pane(f,u,v,b,t,w,bays,frameMat=m.steel) {
      const rect=(l,r,lo,hi,z)=>quad(f.P3(l,z,lo),f.P3(r,z,lo),f.P3(r,z,hi),f.P3(l,z,hi));
      const x=u-w/2;
      put(m.glass,tris(rect(x,x+w,b,t,v)));
      const rails=[...rect(x,x+w,b,b+.095,v+.022),...rect(x,x+w,t-.095,t,v+.022)];
      for(let i=0;i<=bays;i++) {
        const a=x+.05+(w-.1)*i/bays;
        rails.push(...rect(a-.05,a+.05,b+.09,t-.09,v+.022));
      }
      put(frameMat,tris(rails));
    }
    function sign(f,u,v,y,txt,h,mat) {
      const [x,z]=f.P(u,v);
      put3DText(emit,mat,txt,x,y,z,...f.v,h,.066,fid,.15,.048);
    }

    if (returns[id]) {
      returnCourt(ctx,m,site,id,fid,shrubs,{put,block,slab,pane,sign});
      return;
    }
    if (id==='w528351499') {
      // ciguë: broad exposed gable, open colonnade, two nested lintels.
      // The south annex ov_95a3299be9 is not the coffee house or its carpark.
      const f=frame(-2240.85,5632.77,-Math.PI/2);
      const B=(mat,...p)=>block(mat,f,...p);
      const h=9.45, e=4.35, half=11.6, front=1.42, back=-19.55;
      const r=[f.P(-half,back),f.P(half,back),f.P(half,.6),f.P(-half,.6)];
      slab(m.stone,r,ground,.57);
      const core=[f.P(-10.8,-19.18),f.P(10.8,-19.18),f.P(10.8,-1.78),f.P(-10.8,-1.78)];
      slab(m.sand,core,.55,4.18);
      // Two dark folded roof pans; gable front is recessed under the lip.
      for(const side of [-1,1]) {
        const x=side*half;
        const fold=[f.P3(0,back,h),f.P3(x,back,e),f.P3(x,front,e),f.P3(0,front,h)];
        const low=fold.map(([x,y,z])=>[x,y-.24,z]);
        const panels=quad(...fold);
        panels.push(...quad(...low));
        for(let i=0;i<4;i++) {
          const j=(i+1)%4;
          panels.push(...quad(fold[i],fold[j],low[j],low[i]));
        }
        put(m.dark,tris(panels,true));
        for (const v of [.05,-19.1]) put(m.wood,tris([
          f.P3(0,v,h-.16),f.P3(x,v,e-.16),f.P3(0,v,e-.16),
        ],true));
        for(let i=0;i<9;i++){
          const u=side*(.7+i*1.21);
          B(m.clay,u,.095,e-.17,.075,(h-e)*(1-Math.abs(u)/half),.085);
        }
        for (const u of [2.73,6.77,10.7]) {
          B(m.wood,u*side,.14,.54,.38,3.89,.55);
          B(m.wood,u*side,-.84,3.91,.38,.34,2.97);
        }
        // Deep glazed wings, solid timber sill, shielded garden terrace.
        pane(f,side*6.65,-1.73,.75,3.93,7.89,6,m.wood);
        pane(frame(...f.P(side*10.86,-10.3),f.a-side*Math.PI/2),0,0,1,3.91,15.7,9,m.wood);
        bed(f,side*6.15,2.36,6.95,1.35);
        B(m.wood,side*5.82,1.35,.5,5.5,.15,.42);
        for (const k of [3.46,8.2]) B(m.stone,side*k,1.35,ground,.24,.66,.39);
      }
      pane(f,0,-1.74,.55,3.89,5.24,4,m.wood);
      B(m.wood,0,.06,3.91,22.25,.39,.69);
      B(m.wood,0,.54,4.24,22.54,.24,.36);
      B(m.wood,0,.19,4.69,19.55,.21,.36);
      // Black percentage point, with through-counters instead of painted disks.
      for (const s of [-1,1]) {
        const [x,y,z]=f.P3(s*.77,.175,6.38-s*.79);
        const annulus=new THREE.Shape();
        annulus.absarc(0,0,.542,0,2*Math.PI,false);
        const hole=new THREE.Path(); hole.absarc(0,0,.301,0,2*Math.PI,true);
        annulus.holes.push(hole);
        put(m.steel,new THREE.ExtrudeGeometry(annulus,{depth:.22,bevelEnabled:false,curveSegments:9})
          .rotateY(f.ry).translate(x+f.v[0]*(-.145),y,z+f.v[1]*(-.145)));
      }
      const slash=new THREE.BoxGeometry(.24,3.45,.22).rotateZ(-.58).rotateY(f.ry);
      put(m.steel,slash.translate(...f.P3(0,.146,6.38)));
      // Shared frontage apron, clear middle aisle, vehicle entry to the south.
      B(m.concrete,0,4.21,ground,21.48,.65,7.34);
      B(m.sand,0,3.48,.49,4.51,.09,6.59);
      for (const i of [-1,1]) B(m.stone,i*2.46,5.39,.492,.29,.12,4.8);
      placeGunawarmanContext(ctx,m,{id,fid,frame:f,plants:shrubs,door:[0,-1.74],walk:[0,7.88],
        blocked:[[-9.63,-2.67,1.68,3.035],[2.67,9.63,1.68,3.035]],
        zones:[{kinds:['threshold'],bounds:[-.82,.82,-1.37,-.5],y:.57},
          {kinds:['menu'],bounds:[1.28,2.13,1.55,2.43],y:.58}]});
      return;
    }

    const [dir,x,z,kind,roof,wall]=fronts[id];
    const [nx,nz]=dir==='N'?[0,-1]:dir==='S'?[0,1]:[1,0];
    const ed=edges(ring,3);
    const pick=es=>es.filter(e=>e.n[0]*nx+e.n[1]*nz>.94).sort((a,b)=>b.l-a.l)[0];
    const entry=pick(ed), f=face(entry), half=f.width/2;
    const v=(x-f.cx)*f.v[0]+(z-f.cz)*f.v[1];
    const u=(x-f.cx)*f.u[0]+(z-f.cz)*f.u[1];
    const club=kind==='club',chief=kind==='chief', court=kind==='court';
    const flat=roof==='slate', tall=site.st===2, shop=club||chief||court;
    const pitch=flat?.53:tall?1.43:1.72;
    const eave=site.h-pitch, mid=club?4.08:3.71;
    const body=safeInset(ring,.63), cap=safeInset(ring,.11);
    const upper=body.map(([a,b])=>{
      const q=(a-f.cx)*f.v[0]+(b-f.cz)*f.v[1];
      const cut=Math.max(0,q+(flat?.89:1.56));
      return [a-cut*f.v[0],b-cut*f.v[1]];
    });
    slab(m.stone,cap,ground,.58);
    slab(club?m.sand:m[wall],body,.56,tall?mid:eave-.13);
    if (tall) {
      slab(m.concrete,cap,mid-.18,mid+.045);
      slab(m[wall],upper,mid+.03,eave-.12);
    }
    slab(m.cream,cap,eave-.16,eave);
    if(flat){
      put(m.sand,hollowParapet(cap,eave-.02,site.h-.09,0,.24));
      put(m.concrete,hollowParapet(cap,site.h-.11,site.h,0,.28));
      // Service strips stay on the long wing, not across a concave yard.
      block(m.stone,f,0,-7.4,eave-.02,5,.24,2.93);
      for(let j=-3;j<=3;j++) block(m.steel,f,j*.67,-7.4,eave+.19,.14,.24,2.78);
    } else put(m[roof],polyLimasan(cap,eave-.02,pitch+.012,0,half*.77,4));
    for(const edge of ed){
      if(edge===entry || edge.l<4.8)continue;
      const g=face(edge), n=Math.floor(g.width/4.6);
      for(let j=0;j<n;j++){
        const a=g.width*((j+.5)/n-.5);
        pane(g,a,-.592,1.18,2.86,2.4,2);
        if(tall) pane(g,a,-.59,mid+.7,eave-.45,2.35,2);
      }
    }
    if(tall) {
      const g=face(pick(edges(upper,3)));
      const w=Math.min(half*1.48,g.width-.8);
      pane(g,0,.046,mid+.21,eave-.34,w,Math.ceil(w/2.26));
      if(flat) {
        for(let j=-3;j<=3;j++) block(club?m.wood:m.concrete,f,j*w/6,-.48,mid+.04,.2,eave-mid-.08,.96);
      } else {
        for(const y of [mid+.23,mid+.92]) block(m.steel,f,0,-.24,y,w+.36,.095,.15);
        for(const side of [-1,0,1]) block(m.steel,f,side*(w/2+.12),-.24,mid+.035,.118,1.05,.16);
        for(const s of [-1,1]) block(m[wall],f,s*(w/2+.22),-.88,mid+.035,.24,eave-mid-.17,1.48);
      }
    }
    const last=Math.min(half-2,Math.max(-half+2,u));
    const fw=shop?Math.min(half*1.73,13.8):2.15;
    pane(f,shop?0:last,-.594,.58,3.22,fw,shop?Math.ceil(fw/1.5):2,shop?m.wood:m.steel);
    if(!shop) {
      const side=last>0?-1:1;
      pane(f,side*half*.54,-.59,1.05,2.78,half*.48,2);
    }
    const porch=club?9.4:shop?fw+.41:3.78;
    const depth=Math.min(v-.42,club?3.15:shop?1.63:4.9);
    const center=shop?0:last;
    if(depth>.55) {
      block(club?(m.navy||m.glass):m.dark,f,center,(depth-.81)/2,3.11,porch,.32,depth+.81);
      for (const s of [-1,1]){
        block(m.steel,f,center+s*(porch/2-.18),depth-.28,ground,.145,3.28,.145);
        block(m.wood,f,center+s*(porch/2-.18),(depth-.75)/2,2.96,.15,.16,depth+.75);
      }
    }
    if(club) {
      block(m.navy||m.glass,f,0,depth-.075,3.07,porch+.06,.66,.18);
      sign(f,0,depth+.015,3.173,'THE ICE BATH CLUB',.43,m.cream);
    }
    if(chief) {
      block(m.steel,f,0,depth-.075,3.06,porch+.06,.62,.18);
      sign(f,0,depth+.015,3.162,'CHIEF',.41,m.cream);
      // The operator's photograph shows a tight, black-framed entrance.
      for(let k=-2;k<=2;k++) block(m.steel,f,k*1.76,-.49,.58,.106,2.6,.24);
      for(const y of [.88,2.47]) block(m.steel,f,0,-.48,y,8.98,.075,.16);
    }

    const apron=3.28, inner=last;
    if(shop) {
      const w=f.width-.94;
      block(m.concrete,f,0,v/2,ground,w,.655,v);
      block(m.sand,f,0,.34,.49,w,.086,1.04);
      const gap=club?3.82:1.95;
      for (const s of [-1,1]) {
        const limit=Math.min(4,w/2-gap-.29);
        if(limit>.99) bed(f,s*(w/2-limit/2-.22),1.36,limit,.72);
      }
      if(club) {
        // Separated vehicle bay and covered lobby on Daksa III, never over park.
        for(const a of [-9.37,-6.45,-3.53])block(m.cream,f,a,v-2.52,.498,.082,.022,4.84);
        for(const a of [-7.9,-5])block(m.stone,f,a,v-4.31,.5,1.87,.16,.15);
        block(m.stone,f,4.82,v-1.11,ground,3.57,1.2,.51);
        bed(f,4.62,v-2.1,4.08,.9);
      }
    } else {
      slab(m.concrete,[f.P(inner-apron/2,-.11),f.P(inner+apron/2,-.11),f.P(u+apron/2,v),f.P(u-apron/2,v)],ground,.506);
      block(m.sand,f,inner,.065,.49,apron+.17,.084,.48);
      for(const s of [-1,1]){
        const left=s<0?-half+.53:u+apron/2+.22, right=s<0?u-apron/2-.22:half-.53;
        if(right-left<1.12) continue;
        const width=right-left, a=(left+right)/2;
        block(m.stone,f,a,v-.38,ground,width,1.02,.24);
        for (const off of [-1,1])block(m.concrete,f,a+off*(width/2-.1),v-.38,.84,.24,1.04,.26);
        for (const y of [1.05,1.38,1.71]) block(m.wood,f,a,v-.38,y,width-.26,.132,.12);
        if(v>3.12) {
          const seat=Math.min(4.2,width-.59);
          if(seat>1.14) bed(f,a,v-1.22,seat,.81);
        }
      }
    }
  });
  if(shrubs.length) ctx.streetStreamer?.enqueueShrubs?.('gunawarman-side',shrubs);
}
