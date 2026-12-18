import { PLINTH_EMBED_Y, safeInset, safeRoofBox, tubeBetween } from '../arch/tectonic-kernel.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';

// OSM controls alignment, not the perspective displacement of roofs in
// satellite images. See docs/research/indonesia-one.md for evidence limits.
const LOW = [13.25, 18.4, 23.55];
const HIGH = [117.35, 121.95, 126.55];
const slabTop = .21;
const workStrip = [
  [-635,763],[-618,740],[-599,740],[-593,778],[-593,843],
  [-591,883],[-621,908],[-653,908],[-660,884],[-659,797],
];
const approach = [
  [-615,818],[-600,818],[-593,823],[-529,823],[-529,833],
  [-593,833],[-600,838],[-615,838],
];
function kit({LK,LMK},fid){
  const {box,frame,ext}=LK;
  const flat=frame(0,0,0);
  const put=(mat,g,role='structure')=>LMK.put(mat,g,fid,{owner:'indonesia-one',role});
  const bar=(mat,f,u,v,y,w,d,h,role)=>put(mat,box(f,u,v,y,w,h,d),role);
  const block=(mat,...args)=>bar(mat,flat,...args);
  const slab=(mat,ring,top,t,role,slot)=>put(mat,ext(slot?[ring,slot]:[ring],top-t,top),role);
  const rail=(mat,a,b,y,d,h,role)=>{
    const dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);
    bar(mat,frame(...a,Math.atan2(dz,dx)),L/2,0,y,L,d,h,role);
  };
  const rod=(mat,a,b,size,role)=>put(mat,tubeBetween(a,b,size,6),role);
  return {bar,block,slab,rail,rod};
}

// Exposed floor plates, perimeter columns and recessed core walls. The
// low bridge lands on plates, not on an opaque box between the buildings.
function frameStoreys(ctx,h,m,levels,base,top,spacing){
  const {ring,fid}=h;
  const {bar,slab}=kit(ctx,fid);
  const inner=safeInset(ring,5.1);
  if(inner)slab(m.fascia,inner,top-.25,top-base-.25);
  for(const y of levels)slab(m.concrete,ring,y,.45,'deck');
  for(const e of ctx.LK.edges(ring,3)){
    const n=Math.max(1,Math.round(e.l/spacing));
    for(let i=0;i<n;i++)bar(m.paving,e.fr,.58+(e.l-1.16)*i/n,.55,
      base,.86,.82,top-base-.1,'pier');
    for(const y of levels)bar(m.fascia,e.fr,e.l*.5,.28,y-.97,e.l-.6,.52,.54,'lintel');
  }
}

// Upper works floors have a real recessed core, cross-frames and edge
// protection. No office lights at the open top, illuminated sign or parking.
function formwork(ctx,{ring,fid},m,y,isSouth){
  const {slab,bar}=kit(ctx,fid);
  const core=safeRoofBox(ring,{maxW:isSouth?21:19,maxD:isSouth?13:17,margin:2.1});
  if(!core)return;
  const f=ctx.LK.frame(core.cx,core.cz,core.ang),W=core.pw,D=core.pd;
  const boxRing=(inset)=>[[-1,-1],[1,-1],[1,1],[-1,1]]
    .map(([i,j])=>f.P(i*(W/2-inset),j*(D/2-inset)));
  slab(m.graphite,boxRing(0),y+.12,.15,'shaft');
  slab(m.concrete,boxRing(0),y+3.15,3.17,'shaft',boxRing(.94));
  for(const u of [-.26,.025,.29])bar(m.fascia,f,W*u,0,y+.11,.57,D-1.62,2.85,'shaft');
  for(let i=-3;i<=3;i++)bar(m.red,f,W*i/7,0,y+3.14,.3,D+.92,.36,'form');
  for(const v of [-1,1]){
    bar(m.red,f,0,v*(D/2-.12),y+3.47,W+.24,.29,.32,'form');
    for(let i=-2;i<=2;i++)bar(m.orange,f,W*i/5,v*(D/2-.32),y+3.12,.18,.18,1.38,'form');
  }
  for(const e of ctx.LK.edges(ring,3)){
    const n=Math.ceil(e.l/3.8);
    bar(m.red,e.fr,e.l/2,.05,y-.19,e.l,.19,1.2,'guard');
    bar(m.orange,e.fr,e.l/2,.06,y+1.09,e.l,.12,.13,'guard');
    for(let i=0;i<n;i++)bar(m.fascia,e.fr,(.5+i)*e.l/n,.13,y-.3,.11,.16,1.52,'guard');
  }
}

export function buildOneTower(ctx,h,m){
  const {LK}=ctx,{r,ring,fid}=h,{bar,slab}=kit(ctx,fid);
  const south=r.id==='w851599144',H=r.h,roof=H-4.5;
  const top=roof-(south?4:3)*4.55,base=LOW[2];
  slab(m.stone,ring,.36,.36-PLINTH_EMBED_Y,'plinth');
  frameStoreys(ctx,h,m,[7.5,...LOW],.35,base,6.5);
  const glazing=safeInset(ring,.64);
  if(glazing)slab(m.glass,glazing,top,top-base+.04,'glass');
  // Set the spandrel rhythm from three independently supported ranges:
  // levels 6–19, the mezzanine and the revised office/residential shafts.
  for(const [lo,hi,n] of [[base,HIGH[0],15],[HIGH[0],HIGH[2],2],[HIGH[2],top,south?37:42]]){
    for(let i=1;i<=n;i++){
      const y=lo+(hi-lo)*i/n;
      const belt=i===n || (lo===HIGH[2]&&i===20);
      slab(belt?m.fascia:m.champagne,ring,y,belt?1.34:.24,'spandrel');
    }
  }
  for(const e of LK.edges(ring,6)){
    const n=Math.round(e.l/2.14);
    for(let i=0;i<n;i++){
      const cap=i===0;
      bar(cap?m.metal:m.champagne,e.fr,cap ? .32:e.l*i/n,.24,
        base,cap ? .68:.134,.92,top-base-.035,'fin');
    }
  }
  const floors=south?4:3;
  frameStoreys(ctx,h,m,Array.from({length:floors},(_,i)=>top+(i+1)*4.55),top,roof,6.5);
  // Face the temporary mast out over its own parcel, never through a
  // span or onto the near neighbour. The upper two decks retain edge netting.
  for(const e of LK.edges(ring,7)){
    for(const y of [roof-9.1,roof-4.55]){
      bar(m.red,e.fr,e.l/2,.01,y-.12,e.l-.09,.16,1.21,'guard');
      bar(m.orange,e.fr,e.l/2,.04,y+1,e.l-.06,.18,.105,'guard');
    }
    if(e.n[0]<.3 || e.n[1]*(south?1:-1)<.3)continue;
    const off=e.l*.5;
    for(const u of [-.84,.84])bar(m.fascia,e.fr,off+u,-.75,PLINTH_EMBED_Y,.27,1.6,roof+.6,'hoist');
    for(let y=3.7;y<roof;y+=4.55)
      bar(m.red,e.fr,off,-1.33,y,1.73,.34,.32,'hoist');
    bar(m.blue,e.fr,off,-1.49,base,3.12,2.12,3.34,'hoist');
    bar(m.metal,e.fr,off,-1.49,base+3.33,3.41,2.39,.26,'hoist');
  }
  formwork(ctx,h,m,roof,south);
  if(ctx.FT?.[fid])Object.assign(ctx.FT[fid],{
    top:H+2, hTxt:H+' m · en proyecto',
    hSrc:'OSM · Indonesia One · Davy Sukamta & Partners · CSCODS, 28/10/2026. Tahap pekerjaan dimodelkan pada tinggi rencana.',
    note:'Dua koneksi L3–5 dan L20–21. Tujuh basemen untuk parkir dan utilitas. Akses proyek diperkirakan, bukan parkir umum.',
  });
}

export function buildOneAnnex(ctx,h,m){
  const {ring,fid}=h,{slab,bar}=kit(ctx,fid);
  slab(m.stone,ring,.32,.32-PLINTH_EMBED_Y,'plinth');
  frameStoreys(ctx,h,m,[3.6,6.96,10.32,13.68],.31,13.68,4.8);
  // The small northern structure has a clipped corner and is not the
  // garage. Fit the well and coping to its own irregular footprint.
  const inset=safeInset(ring,.31);
  if(inset)slab(m.paving,ring,14,.34,'coping',inset);
  const core=safeRoofBox(ring,{maxW:7,maxD:5});
  if(core){
    const f=ctx.LK.frame(core.cx,core.cz,core.ang);
    bar(m.fascia,f,0,0,13.68,core.pw,core.pd,.09,'shaft');
    for(const s of [-1,1]){
      bar(m.concrete,f,s*(core.pw/2-.16),0,13.74,.32,core.pd,.87,'shaft');
      bar(m.concrete,f,0,s*(core.pd/2-.16),13.74,core.pw-.64,.32,.87,'shaft');
    }
    for(let i=-1;i<=1;i++)bar(m.metal,f,core.pw*i/4,0,14.6,.15,core.pd,.15,'shaft');
  }
}

// Cross-section of a convex OSM tower at a given easting. Following the
// *facing* edges including the corner gives slanted, flush end bearings.
function bearing(ring,x,north){
  let z=north?-Infinity:Infinity;
  for(let i=0;i<ring.length;i++){
    const [a,b]=ring[i],[c,d]=ring[(i+1)%ring.length];
    if(a===c || x<Math.min(a,c) || x>Math.max(a,c))continue;
    const t=b+(x-a)*(d-b)/(c-a);
    z=north?Math.max(z,t):Math.min(z,t);
  }
  return z;
}

function bridges(ctx,n,s,m){
  const middle=(n.cz+s.cz)/2;
  for(const h of [n,s]){
    const north=h===n,side=north?-1:1;
    const {block,slab,rod}=kit(ctx,h.fid);
    for(const upper of [true,false]){
      const lo=-638,hi=upper?-608.5:-606.5;
      const zAt=x=>bearing(h.ring,x,north);
      const xs=[lo,...h.ring.map(p=>p[0]).filter(x=>x>lo&&x<hi).sort((a,b)=>a-b),hi];
      const join=middle+side*(upper ? .145:.05);
      const deck=[...xs.map(x=>[x,zAt(x)+side*.91]),[hi,join],[lo,join]];
      if(!deck.every(([,z])=>Number.isFinite(z)))continue;
      const levels=upper?HIGH:LOW;
      const [bottom,,top]=levels;
      if(upper){
        // Lifted steel frame. Exposed transverse members instead of a
        // finished garden/parking roof or a solid 54 m projecting slab.
        slab(m.fascia,deck,bottom-.065,.39,'upper');
        for(let i=0;i<=6;i++){
          const x=lo+.27+(hi-lo-.54)*i/6, z=zAt(x)+side*.8;
          for(const y of levels)block(m.stone,x,(join+z)/2,y-.65,.47,Math.abs(z-join),.67,'chord');
        }
        const tip=join+side*.23;
        for(let i=0;i<=3;i++){
          const z=tip+side*i*2.5;
          block(m.stone,(lo+hi)/2,z,top-.64,hi-lo,.45,.63,'header');
          if(i===0)block(m.fascia,(lo+hi)/2,z,bottom-.17,hi-lo,.44,.42,'header');
        }
        // Follow the taper at each side, not a common guessed span.
        for(const x of [lo+.26,hi-.26]){
          const z0=zAt(x)+side*.83;
          const zp=i=>z0+(tip-z0)*i/4;
          for(let i=0;i<=4;i++){
            block(m.fascia,x,zp(i),bottom-.62,.55,.45,top-bottom+.65,'strut');
            if(i<4)rod(m.fascia,[x,i%2?top-.34:bottom-.28,zp(i)],
              [x,i%2?bottom-.28:top-.34,zp(i+1)],.225,'truss');
          }
          const dz=Math.abs(tip-z0);
          block(m.red,x,(tip+z0)/2,bottom-.04,.18,dz,1.09,'guard');
          for(let i=0;i<=7;i++)block(m.orange,x,zp(i*4/7),bottom+.96,.14,.14,.39,'guard');
        }
      }else{
        for(const y of levels)slab(m.concrete,deck,y-.035,.5,'lower');
        for(const x of [lo+.29,hi-.29]){
          const z=zAt(x),span=Math.abs(z-join);
          for(const y of levels)block(m.fascia,x,(z+join)/2,y-.97,.46,span,.53,'beam');
          for(let i=0;i<=3;i++)block(m.stone,x,z+(join-z)*i*.317,
            bottom-.67,.44,.48,top-bottom+.64,'strut');
          block(m.red,x,(z+join)/2,top-.08,.15,span,1.08,'guard');
        }
        // The contractor used L5 for upper truss assembly. Keep the
        // paired staging skids visible on each side of the movement gap.
        for(const x of [-634,-613]){
          const z=zAt(x)-side*1.2,L=Math.abs(z-join)-.8;
          block(m.fascia,x,z-side*L/2,top-.045,1.04,L,.25,'skid');
          block(m.red,x,z-side*L/2,top+.20,.34,L,.25,'skid');
          for(const t of [.14,.5,.86])block(m.stone,x,z-side*L*t,top-.04,2.7,.45,.17,'skid');
        }
        for(const x of [-634,-617]){
          const z=join+side*3.3;
          block(m.fascia,x,z,PLINTH_EMBED_Y,1.12,1.12,top-.19-PLINTH_EMBED_Y,'pier');
          block(m.stone,x,z,.16,1.51,1.51,.84,'base');
        }
      }
    }
  }
  // Flush dark cover across each movement joint, structurally owned by
  // just one tower. Leave the cantilever halves independent in LMK.
  const {block}=kit(ctx,n.fid);
  for(const y of LOW)block(m.fascia,-622.25,middle,y-.32,31.49,.13,.291,'joint');
  block(m.graphite,-623.25,middle,HIGH[0]-.12,29.48,.33,.11,'joint');
}

// Unmarked works entrance. No vehicle spawning, traffic diversion,
// one-way attribution or fictitious ramp to a roof. The approach widens
// into a turning head below the east edge of the lower bridge.
function works(ctx,fid,m){
  const {rail,slab,block}=kit(ctx,fid);
  registerParcelExclusion(ctx,-623,838,33,70,0,'one:works');
  registerParcelExclusion(ctx,-557,828,41,5,0,'one:access');
  slab(m.concrete,workStrip,slabTop,slabTop-PLINTH_EMBED_Y,'yard');
  slab(m.fascia,approach,.308,.308-PLINTH_EMBED_Y,'access');
  // Grade up across the footway toward Thamrin's outer carriageway.
  // Both atlases share the west kerb of w453439712, at x≈−516.7.
  const ramp=ctx.LK.box(ctx.LK.frame(-522.8,828,0),0,0,-.15,12.4,.458,10);
  const pos=ramp.attributes.position;
  for(let i=0;i<pos.count;i++)if(pos.getY(i)>0){
    pos.setY(i,.308+.184*(pos.getX(i)+529)/12.4);
  }
  ramp.computeVertexNormals();
  ctx.LMK.put(m.paving,ramp,fid,{owner:'indonesia-one',role:'apron'});
  for(const z of [823.28,832.72]){
    block(m.stone,-560,z,.304,60,.44,.083,'drain');
    for(let i=0;i<11;i++)block(m.metal,-531-i*5.8,z,.386,.31,.49,.046,'drain');
  }
  // Hoarding stops at both ends of the visible driveway and at the
  // northern service lane. No signs of an operating hotel or retail lobby.
  for(let i=0;i<workStrip.length;i++){
    const a=workStrip[i],b=workStrip[(i+1)%workStrip.length];
    const run=(p,q)=>{
      const n=Math.max(1,Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/4.8));
      rail(m.paving,p,q,.16,.17,2.38,'hoarding');
      rail(m.blue,p,q,.16,.19,.57,'hoarding');
      rail(m.fascia,p,q,2.54,.19,.105,'hoarding');
      for(let j=0;j<=n;j++)block(m.metal,p[0]+(q[0]-p[0])*j/n,
        p[1]+(q[1]-p[1])*j/n,PLINTH_EMBED_Y,.13,.27,2.84,'post');
    };
    if(i===3){run(a,[-593,823]);run([-593,833],b);}
    else if(i===2){
      const at=z=>[-599+6*(z-740)/38,z];
      run(a,at(751)); run(at(757),b);
      slab(m.fascia,[at(751),[-593,751.9],[-593,756.2],at(757)],.301,.451,'access');
    }else run(a,b);
  }
  for(const z of [823.9,832.1]){
    block(m.concrete,-584.65,z,.306,.8,.86,.75,'gate');
    block(m.yellow,-584.65,z,1.056,.24,.24,1.37,'gate');
    for(let i=0;i<3;i++)block(m.graphite,-584.65,z,1.15+i*.45,.26,.26,.19,'gate');
  }
  // Steel profiles on sleepers at the back and either side of the turn.
  // Keep the west handling area and the eastern throat free of obstacles.
  for(const [x,z,L] of [[-652,831,16],[-651,856,9],[-645,829,11],[-610,845,7],[-601,815.5,3]]){
    block(m.stone,x,z,.203,4,L+.8,.12,'pad');
    for(const i of [-1,0,1])block(m.paving,x,z+i*L*.38,.322,3.75,.28,.26,'sleeper');
    for(let i=-2;i<=2;i++){
      block(m.red,x+i*.71,z,.58,.56,L,.17,'stock');
      block(m.fascia,x+i*.71,z,.75,.16,L,.46,'stock');
      block(m.red,x+i*.71,z,1.21,.56,L,.17,'stock');
    }
  }
  // Temporary covered work bays with open sides, and stacks alongside
  // the lay-down area. Kept away from both the access throat and towers.
  for(const [x,z,L,D] of [[-600,808,9.4,4.5],[-600,856,10.8,5.1],[-643,845,12.4,5.1]]){
    for(const ix of [-1,0,1])for(const iz of [-1,1])
      block(m.fascia,x+ix*(D/2-.25),z+iz*(L/2-.4),PLINTH_EMBED_Y,.2,.2,3.57,'post');
    block(m.blue,x,z,3.39,D,L,.26,'cover');
    for(let i=0;i<=6;i++)block(m.metal,x,z+L*(i/7-.43),3.64,D,.08,.07,'cover');
    for(let i=0;i<3;i++)block(i%2===0?m.stone:m.concrete,x-.55,z,.21+i*.43,D*.52,L-.96,.43,'stack');
  }
}

export function joinIndonesiaOne(ctx,north,south,m){
  bridges(ctx,north,south,m);
  works(ctx,north.fid,m);
}

