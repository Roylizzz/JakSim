import { tubeBetween } from '../arch/tectonic-kernel.js';
import { buildSarinahAnjungan, sarinahSignature, SARINAH_ANJUNGAN } from './sarinah-anjungan.js';
import { registerWorldSeat, registerWorldVenue } from '../../sim/citywide-world-intelligence.js';

// Public-photo alignment, not a floor survey. See docs/research/sarinah-anjungan-thamrin.md.
// Horizontal coordinates follow the mapped podium, tower, recess and projecting
// west wing (same anchors in the two atlases, different winding/subdivisions).
export const SKYDECK = 16.5;
const WEST = -451.5, NORTH = 405, TOWER = 74;
const apron = SARINAH_ANJUNGAN;

function kit(ctx, fid, m) {
  const {frame, box, cyl} = ctx.LK;
  const put = (mat, g, role = 'structure') => ctx.LMK.put(mat, g, fid, {owner:'sarinah_2026', role});
  const origin = frame(0,0,0);
  const slab = (mat,x,z,y,w,d,h,role) => put(mat,box(origin,x,z,y,w,h,d),role);
  const shrubs = [];
  function planter(x,z,y,w,d,height=.46) {
    slab(m.stone,x,z,y,w,d,height);
    slab(m.plant,x,z,y+height,w-.19,d-.19,.07,'ground');
    const along = w>d, n = Math.floor(Math.max(w,d)/.9);
    for (let i=0;i<n;i++) {
      const u = ((i+.5)/n-.5)*(Math.max(w,d)-.4);
      shrubs.push([x+(along?u:0),y+height+.07,z+(along?0:u),i*.41,.91,.56+(i%3)*.074,.85,
        .15+(i%2)*.055,.37+(i%3)*.037,.14,'shrubPucuk']);
    }
  }
  function flush() {
    if(ctx.streetStreamer?.enqueueShrubs) ctx.streetStreamer.enqueueShrubs('sarinah-terraces',shrubs);
    else (globalThis.__EXTRA_SHRUBS ||= []).push(...shrubs);
  }
  function bollard(x,z,y,h) {
    slab(m.wall,x,z,y,.25,.25,h);
    for(const dx of [-.13,.13]) slab(m.lamp,x+dx,z,y+.19,.034,.107,h-.32,'light');
    slab(m.metal,x,z,y+h,.27,.27,.06);
  }
  return {frame, box, cyl, put, slab, planter, bollard, flush};
}

function podiumScreens(ctx, ring, m, k) {
  const {put,slab,box,frame} = k;
  const {ext,safeInset} = ctx.LK;
  // A separate gallery at each level. The western projection is an open
  // balcony cut back ONE storey, not a slab of glass behind a painted strip.
  const back = [[WEST,NORTH],[-373,NORTH],[-373,494.5],[-451,495],[-451.5,464.5]];
  put(m.stone,ext([ring],-.15,.26),'ground');
  put(m.glass,ext([safeInset(ring,1.45)],.26,11.94),'glass');
  put(m.glass,ext([safeInset(back,.85)],11.94,16.01),'glass');
  const fascia = ring.flatMap((p,i)=>{
    const q=ring[(i+1)%ring.length];
    return p[1]>433.6 && q[1]<421.4 && p[0]===WEST && q[0]===WEST
      ? [p,[WEST,433.6],[-449.74,433.6],[-449.74,421.4],[WEST,421.4]] : [p];
  });
  put(m.wall,ext([fascia],4.86,6.37));
  put(m.dark,ext([ring],7.94,8.19));
  put(m.cream,ext([ring],11.94,12.18));
  put(m.cream,ext([ring],16.01,SKYDECK));
  // Each segment is an oriented edge, local -v out. No panels are run
  // through the corner display, main stair entrance or the open upper loggia.
  function screen(x0,z0,x1,z1,lower=true,upper=true) {
    const len=Math.hypot(x1-x0,z1-z0), fr=frame(x0,z0,Math.atan2(z1-z0,x1-x0));
    const n=Math.max(2,Math.round(len/2.05)), pitch=len/n;
    for(const j of [0,1]) {
      if(j===0?!lower:!upper) continue;
      const y=j?12.18:8.19, height=j?3.83:3.75;
      for(let i=0;i<n;i++) {
        const slot = [0.13,.44,.14,.28,.12,.13,.47][(i+j*3)%7];
        const w=pitch*(1-slot), u=i*pitch+w/2;
        put(m.weave,box(fr,u,-.16,y,w,height,.16));
        put(m.bronze,box(fr,i*pitch+.045,-.28,y,.093,height,.15));
      }
    }
    if(!lower) return;
    for (let i=0;i<len-.4;i+=6.9) {
      put(m.wall,box(fr,i+.24,.55,.26,.45,4.6,.56));
      put(m.metal,box(fr,i+.23,1.4,6.37,.14,1.57,.23));
    }
  }
  screen(-443.5,NORTH,-373,NORTH);
  screen(-373,NORTH,-373,494.5);
  screen(-373,494.5,-451,495);
  screen(-451,495,WEST,464.5);
  screen(WEST,464.5,-460.5,464.5);
  screen(-460.5,464.5,-460.5,449.5,true,false);
  screen(-460.5,449.5,WEST,449.5);
  screen(WEST,449.5,WEST,433.6);
  screen(WEST,433.6,WEST,421.4,false,true);
  screen(WEST,421.4,WEST,413);
  // Two recessed flanks, fitted glass doorway and landing at the top tread.
  const landing = apron.stairTop+.09;
  slab(m.stone,-450.54,427.5,.26,1.32,43.5,landing-.26,'ground');
  slab(m.glass,-450.27,427.5,landing,.28,12.4,4.97,'glass');
  for (const dz of [-6,-3,-.15,.15,3,6]) slab(m.metal,-450.47,427.5+dz,landing,.13,.12,4.96);
  slab(m.dark,-451.49,427.5,7.85,2.95,12.42,.23);
  for (const dz of [-5.97,5.97]) slab(m.bronze,-451.96,427.5+dz,landing,.33,.25,4.88);

  // A real open bay with a low planting edge and soffit on the projecting wing.
  slab(m.wood,-455.98,457,12.18,8.92,14.72,.10,'ground');
  k.planter(-459.84,457,12.28,1.02,13.2);
  for(const z of [450,464]) slab(m.bronze,-460.08,z,12.18,.23,.23,3.83);
  for(const z of [453.1,456.6,460.1]) {
    slab(m.stone,-456.07,z,12.28,.58,2.57,.4);
    slab(m.amber,-456.07,z,12.68,.72,2.69,.08);
  }
  // NW L-shaped videotron. Abstract terracotta bands, not a claim about
  // the current ad rotation. The operator's script is on the white fascia.
  for (const f of [frame(WEST,NORTH,0),frame(WEST,413,-Math.PI/2)]) {
    put(m.dark,box(f,4,-.29,6.58,8.04,8.45,.6),'signage');
    put(m.carmine,box(f,4,-.61,6.89,7.85,7.88,.09),'signage');
    for (let i=0;i<7;i++) {
      const w=1.12+i*.84;
      put(i%2?m.red:m.amber,box(f,7.92-w/2,-.69,7.2+i*.58,w,.26,.09),'signage');
    }
    put(m.wall,box(f,3.95,.19,.26,.66,4.60,.56));
    put(m.lamp,box(f,4,-.686,14.22,6.69,.073,.06),'light');
  }
  put(m.red,sarinahSignature(WEST,5.04,409.3,5.86,.16),'signage');
  put(m.red,sarinahSignature(0,5.04,0,5.86,.16).rotateY(-Math.PI*.5).translate(-381,0,NORTH),'signage');
}

function skydeck(ctx, ring, m, k) {
  const {put,slab,box,planter,bollard} = k;
  const {edges,hollowParapet,safeInset} = ctx.LK;
  const y=SKYDECK;
  // The parapet follows the notch. Planting and balustrades stop short of
  // the deck doors. There is no café or swimming pool on the office roof.
  put(m.cream,hollowParapet(ring,y,y+.24,-.16,.23));
  for (const e of edges(safeInset(ring,.29))) {
    for(const y0 of [.32,1.08]) put(m.metal,box(e.fr,e.l/2,0,y+y0,e.l,.075,.078));
    const n=Math.ceil(e.l/3.8);
    for(let i=0;i<n;i++) put(m.metal,box(e.fr,e.l*i/n,0,y+.24,.095,.88,.095));
  }
  // Transverse garden courts and the main north/south promenade.
  slab(m.paver,-433.4,450,y,8.9,84.6,.075,'ground');
  for(let i=0;i<29;i++)
    slab(m.granite,-433.4,409.12+i*2.92,y+.075,8.88,.78,.032,'ground');
  // Cream cylindrical pots and open striped promenade. No invented rooftop F&B.
  const trees=(ctx.state.EXTRA_TREES ||= []);
  for(const [x,z] of [[-439.36,418.1],[-439.1,435.1],[-440,466.43],[-439.38,488.1],
    [-430.08,440],[-430.08,460.6],[-430.08,482.95],[-415.7,420.66],[-398.8,420.66],[-384.15,411.1]]) {
    const level=y+(x>=-437.85 && x<=-428.95 ? .074 : 0);
    put(m.cream,k.cyl(x,z,level,1.12,.57,.69,12));
    put(m.wood,k.cyl(x,z,level+1.12,.053,.59,.59,12));
    trees.push([x,z,'ketapang_tier',.30,.43,2,level+1.173]);
  }
  for(const x of [-419.77,-413,-406.21,-399.47,-392.68]) {
    slab(m.stone,x,423.29,y,4.7,.88,.38);
    slab(m.wood,x,423.29,y+.38,4.77,.95,.10);
    for (const dx of [-1.2, 1.2]) {
      registerWorldSeat(ctx, {
        x: x + dx, y: y + 0.48, z: 423.29,
        yaw: -Math.PI * 0.5, kind: 'skydeck', venueOsmId: 'w97550317', elevated: true,
      });
    }
  }
  registerWorldVenue(ctx, {
    osmId: 'w97550317:podium', parentOsmId: 'w97550317',
    x: -451.8, y: 2.88, z: 427.5, outX: -1, outZ: 0,
    kind: 'mall', name: 'Sarinah Thamrin Mall', capacity: 260, openH: 10, closeH: 22,
    patioX: -460.0, patioZ: 427.5,
  });
  for (const [x,z,w,d] of [[-443.9,411.5,11,7.8],[-443.7,478.3,11.8,13.3],[-405,413,34,7.6]]) {
    slab(m.paver,x,z,y,w,d,.13,'ground');
    slab(m.plant,x,z,y+.13,w-.77,d-.78,.12,'ground');
    planter(x,z+d/2-.71,y+.25,w-.93,1.14,.29);
  }
  for(const z of [426.5,438.3,456.4,478]) planter(-426.7,z,y,1.25,4.9);
  for (const z of [409.1,417,434.6,444.4,465,473,484.8,491.9]) bollard(-438,z,y,2.48);
  for (const x of [-423,-413,-403,-393,-383]) bollard(x,407,y,2.38);
  // North event court and west stepped seating, visible from the junction.
  for(let i=0;i<6;i++) slab(i%2?m.paver:m.roof,-443.94,417.5+i*1.09,y,10.92,1.07,.12,'ground');
  for (let i=0;i<4;i++) {
    slab(m.stone,-439.34-i*1.15,454.45,y,1.15,17.56,.36*(i+1));
    slab(m.wood,-439.34-i*1.15,454.45,y+.36*(i+1),1.03,17.29,.084);
  }
  planter(-444.03,454.45,y,1.13,17.56,1.49);
  for(const z of [446.67,462.22]) planter(-447.64,z,y,5.52,1.22);
  // Small glazed stair lantern and clerestory with external ribs.
  slab(m.blue,-446.64,432,y,7.43,8.38,3.55,'glass');
  slab(m.cream,-446.64,432,y+3.55,7.75,8.78,.20);
  for(let i=0;i<=6;i++) slab(m.metal,-450.42,427.82+i*1.395,y,.15,.12,3.57);
  slab(m.roof,-446.64,432,y+3.75,6.82,7.63,.14);
  for(let i=0;i<5;i++) slab(m.metal,-446.64,429.2+i*1.4,y+3.89,5.35,.38,.15);
  // The projection is also accessible above the outdoor loggia.
  slab(m.wood,-451.96,457,y,14.66,11.96,.13,'ground');
  for(const z of [451.74,462.26]) planter(-452.09,z,y+.13,14.21,1.17);
  for (const x of [-458,-453,-448]) {
    for(const z of [453.3,460.7]) {
      slab(m.roof,x,z,y+.13,2.3,.55,.35);
      slab(m.amber,x,z,y+.48,2.46,.62,.075);
    }
  }
  // Gold bronze canopies and low plant uplights alongside the tower doors.
  for (const z of [426.5,438.3,456.4,478]) for(const dz of [-1.6,1.6])
    slab(m.lamp,-427.36,z+dz,y+.25,.095,.24,.10,'light');
  for (const z of [432,448.7,473.6]) {
    slab(m.bronze,-426.57,z,y+3.72,4.17,5.16,.22);
    slab(m.lamp,-426.62,z,y+3.672,.18,4.07,.05,'light');
    slab(m.metal,-426.57,z,y+3.94,3.84,4.72,.08);
    for(const dz of [-2.37,2.37]) slab(m.bronze,-428.34,z+dz,y,.13,.13,3.72);
  }
}

function landscape(ctx, m, k) {
  const {slab,planter,bollard,put}=k;
  const trees = (ctx.state.EXTRA_TREES ||= []);
  // Use the apron start, not an independent set of stairs or umbrella props.
  slab(m.paver,-460.23,402.69,-.14,17.77,6.22,.23,'ground');
  slab(m.paver,-464.1,460.72,-.14,7.13,23.04,.23,'ground');
  slab(m.paver,-459.47,483.63,-.14,15.96,22.77,.23,'ground');
  slab(m.paver,-458.65,512.77,-.14,29.3,35.46,.23,'ground');
  for (const z of [400.2,403,483.2,487.2,491.2,497.4,502,509.8,516,524])
    slab(m.stone,-459.8,z,.09,15.06,.39,.035,'ground');
  for(const [x,z,w,d] of [[-461,401.5,6.01,2.58],[-454.66,401.5,3.81,2.58],
    [-464.72,452,2.28,4.19],[-455.33,485.2,4.14,2.23],[-454.07,490.4,2.26,3.46],
    [-465.09,487.3,2.24,6.28],[-464.3,520,6.58,1.56],[-446.62,502.34,2.16,4.7],
    [-446.62,522.64,2.18,3.52]]) {
    planter(x,z,.09,w,d);
    trees.push([x,z,'ketapang_tier',.59,.97,2,.62]);
  }
  for (const [x,z] of [[-465.11,401.7],[-454.5,404.27],[-463.47,449.88],
    [-454.4,483.36],[-463,490],[-467.64,502.15],[-447.67,519.39]]) bollard(x,z,.09,3.07);
  // Wahid Hasyim entrance. Preserve the service lane east of x=-391.
  // w1514023983 is the switchback joining the upper shop gallery.
  slab(m.paver,-421.34,398.33,-.14,60.32,13.28,.37,'ground');
  slab(m.granite,-421.14,404.95,.23,59.91,2.34,.77,'ground');
  for(let i=0;i<5;i++) {
    for (const [x,w] of [[-445,11.83],[-414.94,11.78],[-400.99,6.32]])
      slab(m.paver,x,401.20+i*.573,.23,w,.573,(i+1)*.154,'ground');
  }
  for(const [x,z,w,d] of [[-443.9,395.34,9.83,2],[-417.53,395.55,9.04,2.4],
    [-405.07,395.55,8.67,2.36],[-394.15,395.55,3.28,2.36],[-424.15,402,4.59,1.78],
    [-405.88,402,3.31,1.78]]) {
    planter(x,z,.23,w,d);
    if(z<400) trees.push([x,z,'ketapang_tier',.62,.95,2,.76]);
  }
  for (const x of [-450.21,-438.4,-421.6,-409.55,-396.19]) bollard(x,397.54,.23,3.15);
  for(const [x0,x1,z,y0,y1] of [[-426.44,-435.67,396,.23,.49],[-435.67,-428.36,398,.49,.74],[-428.36,-435.67,400,.74,1]]){
    const l=Math.hypot(x1-x0,y1-y0);
    put(m.granite,k.box(k.frame(0,0,0),0,0,-.075,l,.15,1.93)
      .rotateZ(Math.atan((y1-y0)/(x1-x0))).translate((x0+x1)/2,(y0+y1)/2-.075,z),'ground');
    for(const side of [-.89,.89]){
      put(m.metal,tubeBetween([x0,y0+.84,z+side],[x1,y1+.84,z+side],.05,6));
      for (const [x,y] of [[x0,y0],[x1,y1]]) slab(m.metal,x,z+side,y,.09,.09,.85);
    }
  }
  for(const [x,z,y] of [[-435.67,397,.49],[-428.36,399,.74],[-435.67,402,1]])
    slab(m.granite,x,z,.23,1.86,2.06,y-.227,'ground');
  for(const [x,z,h] of [[-436.53,397,1.08],[-427.50,399,1.34]]) slab(m.metal,x,z,.23,.10,1.89,h);
  // Rounded stone tiers at the Lily Pond event pad. The operator photo shows
  // a dry paved surface here; the name does not imply a permanent water disk.
  for(let j=0;j<4;j++) {
    const r=5.28-j*.43, x=-463.96, z=510.15;
    const pad = Array.from({length:28},(_,i)=>{
      const a=i*Math.PI/14, c=Math.cos(a),s=Math.sin(a);
      return [x+r*Math.sign(c)*Math.sqrt(Math.abs(c)),z+(r+1.03)*Math.sign(s)*Math.sqrt(Math.abs(s))];
    });
    put(j%2?m.cream:m.paver,ctx.LK.ext([pad],.09+j*.152,.09+(j+1)*.152),'ground');
  }
  planter(-463.96,513.65,.698,5.37,1.69);
  trees.push([-463.96,513.65,'ketapang_tier',.81,.7,2,1.228]);
  // Two open steel combs. Leave a straight passage between the two rows
  // and a perpendicular approach from w1514023989 to the VIP parking lot.
  for(const x of [-448.34,-445.20]) {
    slab(m.stone,x,514.2,.09,.61,8.45,.14);
    for(let i=0;i<9;i++) {
      const z=510.52+i*.91;
      for(const dz of [-.26,.26]) slab(m.metal,x,z+dz,.23,.084,.086,.57);
      slab(m.metal,x,z,.8,.087,.61,.078);
    }
  }
}

export function buildSarinahPodium(ctx,{ring,fid},m) {
  const k=kit(ctx,fid,m);
  podiumScreens(ctx,ring,m,k);
  skydeck(ctx,ring,m,k);
  landscape(ctx,m,k);
  buildSarinahAnjungan(ctx,fid,{paver:m.paver,stone:m.stone,wood:m.amber,
    rail:m.metal,soil:m.plant,red:m.red});
  k.flush();
  if(ctx.FT?.[fid]) Object.assign(ctx.FT[fid],{top:SKYDECK+4.09,
    hTxt:'Skydeck · L3',hSrc:'Sarinah Thamrin · Anjungan, beranda, dan Skydeck. Dimensi teras perkiraan.'});
}

export function buildSarinahTower(ctx,{ring,fid},m) {
  const {put,slab,box,frame,cyl} = kit(ctx,fid,m);
  const {ext,safeInset,offR,hollowParapet}=ctx.LK;
  const top=TOWER-1.65, pitch=(top-SKYDECK)/11;
  put(m.glass,ext([safeInset(ring,.13)],SKYDECK,top),'glass');
  // Long runs use eight full bays between glazed half-corners; the narrow
  // return has five. Opaque lower panels are interrupted by slit lights.
  for(const [x,z,a,L,n] of [[-425,489.5,-Math.PI/2,65,8],[-425,424.5,Math.atan2(-.5,44.5),Math.hypot(.5,44.5),5],
    [-380.5,424,Math.PI/2,65.5,8],[-380.5,489.5,Math.PI,44.5,5]]) {
    const f=frame(x,z,a), span=L/(n+1), margin=span/2;
    const bar=(mat,u,v,y,w,d,h)=>put(mat,box(f,u,v,y,w,h,d));
    for (let i=0;i<=n;i++) {
      const u=margin+span*i;
      bar(m.wall,u,-.32,SKYDECK,1.03,1.12,top-SKYDECK);
      if (i<n) for (let j=1;j<5;j++)
        bar(m.metal,u+span*j/5,-.21,SKYDECK,.115,.83,top-SKYDECK);
    }
    for(let i=1;i<=10;i++){
      const y = SKYDECK+pitch*i;
      const opaque = i<4;
      bar(m.wall,L*.5,-.17,y,opaque?L-2*margin:L,.77,opaque?pitch-.91:1.44);
    }
    for(const u of [margin/2,L-margin/2]) bar(m.cream,u,-.24,SKYDECK,margin,.91,4*pitch);
  }
  // Cantilever roof with inset running rails for façade maintenance.
  const cornice=offR(ring,1.93);
  put(m.cream,ext([cornice],top,TOWER-.19));
  put(m.roof,ext([safeInset(cornice,.28)],TOWER-.19,TOWER),'ground');
  put(m.wall,hollowParapet(cornice,TOWER-.19,TOWER+.54,0,.31));
  for (const s of [2.54,3.55]) put(m.metal,hollowParapet(ring,TOWER,TOWER+.135,-s,.135));
  // Inferred low-profile lift and mechanical groups. They stay well inside
  // the rails and below the skyline from a street camera.
  const x=-403.4,z=455.2;
  slab(m.paver,x,z,TOWER,11.34,22.53,2.21);
  slab(m.cream,x,z,TOWER+2.21,11.74,22.96,.21);
  slab(m.roof,x,z,TOWER+2.42,10.72,21.95,.14);
  for(const dx of [-4.04,4.04]) {
    slab(m.metal,x+dx,z,TOWER+2.56,1.22,18.97,.17);
    for(const dz of [-14.26,14.26]){
      slab(m.metal,x+dx,z+dz,TOWER,4.07,4.3,1.4);
      put(m.dark,cyl(x+dx,z+dz,TOWER+1.4,.22,1.63,1.63,12));
      for(let i=-2;i<=2;i++) slab(m.metal,x+dx+i*.51,z+dz,TOWER+1.62,.11,3.23,.07);
    }
  }
  if(ctx.FT?.[fid]) Object.assign(ctx.FT[fid],{top:TOWER+2.73,hTxt:'74 m · 15 plantas',
    hSrc:'Pola Gondola · Sarinah, 1966. Tata letak utilitas atap diinterpretasi.'});
}
