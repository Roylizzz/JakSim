import { parkVehicle } from '../../sim/parked-cars.js';
import * as THREE from 'three';
import { PLINTH_EMBED_Y, safeRoofBox } from '../arch/tectonic-kernel.js';
import { put3DText } from './text-3d.js';

// Lot 18: JLL's aerial and the west/rear views catalogued in scbd-gate1.md
// distinguish dark Southway glazing, pale rear piers and a light service roof.
// Each host owns its own thresholds. The mapped service lane is not an apron.
export const PARC_TOWERS = Object.freeze(['w528667345','w528667344','w528667343','w528667342','w528667341']);

export function parcWallSet(LK, ring) {
  return LK.edges(ring).map(e => ({ f:LK.frame(...e.fr.P(e.l/2,0), e.fr.a+Math.PI), len:e.l }))
    .filter(({len})=>len>1.12);
}

function slopePart(f, u, a, b, width, y0, y1) {
  // Ramp wedge between a grade-flush entry pavement and the sill.
  const x=width/2, shape=new THREE.Shape();
  shape.moveTo(a,0.015); shape.lineTo(b,0.015); shape.lineTo(b,y1); shape.lineTo(a,y0); shape.closePath();
  return new THREE.ExtrudeGeometry(shape,{depth:width,bevelEnabled:false})
    .rotateY(-Math.PI/2).translate(x+u,0,0).rotateY(f.ry).translate(f.cx,0,f.cz);
}

export function buildParcTower(ctx, { fid, ring }, palette, id) {
  // A single mapped corner of B kisses the filleted service turn. Trim the
  // modeled plinth only; neither OSM footprint nor vehicle route is changed.
  if(id==='w528667344') ring=ring.map(([x,z])=>x>-1901&&z>5088 ? [x-.66,z-.74] : [x,z]);
  if(id==='w528667343') ring=ring.map(([x,z])=>[x,Math.min(z,5116.75)]);
  if(id==='w528667341') ring=ring.map(([x,z])=>[x,Math.max(z,5161.6)]);
  const { LK, LMK }=ctx;
  const { box, ext, safeInset, hollowParapet, frame }=LK;
  const { blue, back, ivory, black, silver, roof, mint, letter }=palette;
  const put=(m,g)=>LMK.put(m,g,fid);
  const cub=(m,f,...args)=>put(m,box(f,...args));
  const slab=(m,poly,y0,y1)=>put(m,ext([poly],y0,y1));
  const sides=parcWallSet(LK,ring);
  const tower=PARC_TOWERS.indexOf(id);
  const H=41.8, hs=5.0, fl=3.55, sub=safeInset(ring,.59);
  const glassSides=sides.filter(({f,len})=>len>5.5 && (
    (tower===0 && (f.v[0]<-.54 || f.v[1]<-.85)) ||
    (tower>0 && (f.v[0]<-.39 || (f.v[0]<.12 && f.v[1]<-.73)))
  ));
  const frontage=[...glassSides].sort((a,b)=>b.len-a.len);
  slab(ivory,ring,PLINTH_EMBED_Y,.16);
  slab(back,sub,.16,hs);
  slab(back,sub,hs,H-.58);
  slab(black,safeInset(ring,.32),4.79,5.14);
  const info=i=>i===2 ? mint : ivory;
  let frontCount=0;
  for (const wall of sides) {
    const {f,len}=wall, wt=len-.10;
    if(wt<=.80) continue;
    const showGlass=glassSides.includes(wall);
    if(showGlass){
      frontCount++;
      cub(blue,f,0,-.13,5.1,wt,H-.66-5.1,.24);
      cub(ivory,f,0,-.15,4.84,wt,.48,.39);
      cub(info(tower),f,0,-.15,2.55,wt,.53,.38);
      const n=Math.max(2,Math.round(wt/1.65));
      for(let i=1;i<n;i++) cub(black,f,(i/n-.5)*wt,-.012,5.14,.045,H-.85-5.14,.095);
      for(let y=5.27+fl;y<H-.9;y+=fl) cub(silver,f,0,-.012,y,wt,.075,.090);
    } else {
      // Deep concrete piers and continuous slab ends, with windows behind
      // their shadow line. No false street canopy on the residential rear.
      const n=Math.max(1,Math.round(wt/2.95));
      for(let i=0;i<=n;i++){
        const u=(i/n-.5)*(wt-.35);
        cub(ivory,f,u,-.33,.16,.35,H-.83,.65);
      }
      for(let y=5.14;y<H-.8;y+=fl) cub(ivory,f,0,-.31,y,wt,.29,.61);
      cub(black,f,0,-.38,4.61,wt,.51,.54);
    }
  }
  // Coping and MEP screen sit on the roof, not on a detached pergola.
  slab(roof,safeInset(ring,.44),H-1.10,H-.61);
  put(ivory,hollowParapet(ring,H-.84,H,.075,.46));
  const plant=safeRoofBox(ring,{margin:1.65,maxW:13.2,maxD:8.8});
  if(plant?.pw>4.0&&plant.pd>3.1){
    const f=frame(plant.cx,plant.cz,plant.ang), w=plant.pw*.75, dep=plant.pd*.75;
    for(const u of [-1,1]) cub(silver,f,u*w*.5,0,H-.61,.13,.58,dep);
    for(const v of [-1,1]) cub(ivory,f,0,v*dep*.5,H-.61,w,.58,.13);
    const lids=Math.max(1,Math.min(3,Math.floor(w/3.15)));
    for(let i=0;i<lids;i++){
      const u=(i-(lids-1)/2)*w/lids;
      cub(black,f,u,0,H-.61,w/lids-.29,.37,dep*.50);
      cub(roof,f,u,0,H-.24,w/lids-.37,.14,dep*.45);
    }
  }
  // Select one real street-facing entrance per tower by road clearance.
  // No secondary lobby canopy is emitted over a drive lane or another host.
  let publicEntry=null;
  for(const {f,len} of frontage){
    if(len<7.5) continue;
    for(const offset of [0,-len*.19,len*.19]){
      const depth=2.30, width=Math.min(9.4,len*.54);
      const corners=[...[-width*.52,0,width*.52].flatMap(u=>[f.P(offset+u,.29),f.P(offset+u,depth+.28)])];
      if(corners.some(p=>ctx.roadIntel?.minGroundEdgeClearance(...p,{driveOnly:true,maxDist:12})<.48
        || ctx.parc18Blocked?.(p,fid))) continue;
      publicEntry={f,offset,width,depth};
      break;
    }
    if(publicEntry) break;
  }
  if(publicEntry){
    const {f,offset:u,width:w,depth}=publicEntry;
    cub(black,f,u,-.18,.15,w*.62,3.50,.41);
    cub(blue,f,u,-.026,.15,w*.55,3.39,.12);
    for(const p of [0,-w*.16,w*.16]) cub(silver,f,u+p,.05,.23,.065,3.25,.1);
    cub(black,f,u,depth*.43,3.91,w,.34,depth);
    cub(ivory,f,u,depth*.44,3.88,w-.25,.052,depth-.26);
    const surround=[f.P(u-w*.51,.08),f.P(u+w*.51,.08),f.P(u+w*.51,depth+.12),f.P(u-w*.51,depth+.12)];
    slab(roof,surround,-.11,.075);
    const ramp=slopePart(f,u,.03,1.64,w*.61,.16,.076);
    if(ramp) put(ivory,ramp);
    // Building/wing number in true channel lettering, not a speculative rooftop brand.
    const [x,z]=f.P(u,.07);
    put3DText(LMK,letter,tower===0 ? '18 PARC A' : 'TOWER '+String.fromCharCode(65+tower),
      x,3.66,z,...f.v,.25,.055,fid,.10,.03);
  }
  return {frontCount, publicEntry:!!publicEntry};
}

// Put the actual SCBD dealer photograph on the building only as reference:
// charcoal panel façade, white stacked Motoplex lettering and six named
// identity panels, contrasted with glazing and the left exterior stair.
export function buildMotoplexScbd(ctx, {fid,ring}, P) {
  const {LK,LMK}=ctx,{box,ext,safeInset,hollowParapet}=LK;
  const put=(m,g)=>LMK.put(m,g,fid);
  const cub=(m,f,...a)=>put(m,box(f,...a));
  const slab=(m,p,a,b)=>put(m,ext([p],a,b));
  const face=parcWallSet(LK,ring).filter(s=>s.f.v[1]<-.25).sort((a,b)=>b.len-a.len)[0];
  if(!face) return;
  const {f,len}=face,w=len-.75,H=10.45;
  slab(P.roof,ring,PLINTH_EMBED_Y,.24);
  slab(P.blue,safeInset(ring,.52),.24,H-.35);
  slab(P.roof,safeInset(ring,.57),H-.52,H-.32);
  put(P.ivory,hollowParapet(ring,H-.68,H,.085,.45));
  for(const side of parcWallSet(LK,ring)) if(side.f.v[0]*f.v[0]+side.f.v[1]*f.v[1]<.90){
    cub(P.black,side.f,0,-.27,.24,side.len-.10,H-.78,.55);
  }
  const left=-w*.35,glassW=w*.63,u=w*.17;
  cub(P.black,f,left,-.23,.22,w*.27,H-.54,.56);
  cub(P.black,f,u,-.21,2.47,glassW,.58,.54);
  cub(P.black,f,u,-.22,7.62,glassW,2.53,.57);
  cub(P.blue,f,u,-.17,3.05,glassW,4.58,.12);
  cub(P.blue,f,u,-.19,.45,glassW,2.02,.13);
  for(const t of [-.5,-.20,.17,.5]) cub(P.ivory,f,u+glassW*t,-.04,3.13,.155,4.69,.26);
  for(let y=7.40;y<8.18;y+=.15) cub(P.black,f,u,.11,y,glassW,.060,.29);
  const sign=(material,word,du,v,y,h)=>{
    const [x,z]=f.P(du,v);
    put3DText(LMK,material,word,x,y,z,...f.v,h,.062,fid,.083,.04);
  };
  sign(P.letter,'MOTO',left,.075,5.1,.63);
  sign(P.letter,'PLEX',left,.075,4.32,.63);
  const wordmarks=[
    ['SINERGI',P.ivory,P.black],['PIAGGIO',P.signBlue,P.letter],['VESPA',P.mint,P.letter],
    ['APRILIA',P.signRed,P.letter],['MOTO GUZZI',P.black,P.letter],['SCBD',P.ivory,P.black],
  ];
  for(let i=0;i<wordmarks.length;i++){
    const [word,tint,ink]=wordmarks[i],bw=glassW/wordmarks.length,ctr=u+(i-2.5)*bw;
    cub(tint,f,ctr,.08,8.22,bw-.08,1.26,.19);
    sign(ink,word,ctr,.20,8.64, word==='MOTO GUZZI' ? .23 : .28);
  }
  // Paved display court in the opening photo: the motor showroom should
  // sit on a real parcel threshold, not on the park's green terrain.
  const apronDepth=5.17, half=w*.444;
  const apron=[f.P(-half,.035),f.P(half,.035),f.P(half,4.63),
    f.P(half-.56,apronDepth),f.P(-half+.56,apronDepth),f.P(-half,4.63)];
  const fits=pts=>pts.every(g=>!ctx.parc18Blocked?.(g,fid)
    && !(ctx.roadIntel?.minGroundEdgeClearance(...g,{driveOnly:true,maxDist:12})<.72));
  if(fits(apron)){
    slab(P.roof,apron,-.10,.11);
    const door=w*.345;
    cub(P.black,f,door,-.05,.24,1.94,2.2,.12);
    cub(P.blue,f,door,.001,.26,1.66,2.11,.090);
    cub(P.silver,f,door,.06,.25,.075,2.11,.11);
    put(P.ivory,slopePart(f,door,.028,1.41,2.04,.24,.111));
    // Leave the middle approach and left exterior stair open. These use
    // the regular city motorbike geometry, not six invented box bikes.
    const shots=[[-.24,[.74,.43,.07]],[-.15,[.035,.32,.34]],[-.057,[.48,.025,.039]],[.035,[.025,.034,.038]]];
    for(const [u,tint] of shots) {
      const off=w*u,d=3.63;
      if(!fits([f.P(off-.48,d-.96),f.P(off+.48,d+.96)])) continue;
      parkVehicle(ctx,...f.P(off,d),f.ry-Math.PI/2,.11,'moto',tint);
    }
  }
  // Narrow stair is against the left facade. Geometry has actual treads,
  // side handrails and a canopy, not a decorative solid wedge.
  const stair=left-.42, run=1.77,count=11, y=.26;
  const probes=[f.P(stair-.66,1.84),f.P(stair+.66,1.84)];
  const free=probes.every(g=>!ctx.parc18Blocked?.(g,fid)
    && !(ctx.roadIntel?.minGroundEdgeClearance(...g,{driveOnly:true,maxDist:10})<.62));
  if(free){
    for(let i=0;i<count;i++){
      const t=i/(count-1),v=run*(1-t)+.11;
      cub(P.black,f,stair,v,PLINTH_EMBED_Y,1.11,y+(.23*i)-PLINTH_EMBED_Y,.178);
      if(i%3===0) for(const u of [-.53,.53]) cub(P.silver,f,stair+u,v,y+.23*i,.045,.81,.045);
    }
    cub(P.ivory,f,stair,.52,3.58,1.60,.13,1.40);
  }
}
