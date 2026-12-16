import * as THREE from 'three';
import { PLINTH_EMBED_Y } from '../arch/tectonic-kernel.js';
import { ParcelOccupancyLedger, registerParcelExclusion } from '../arch/parcel-ledger.js';
import { getBuildingSiteContext } from '../arch/site-context.js';
import { getRoadCorridorIntel } from '../road-corridor-intel.js';
import { civicKit } from './civic-kit.js';
import { band, veteranStreetFootprint, veteranRoofPlan, VETERAN_SHOPS } from './veteran-i-plan.js';
import { wingRoof } from './wing-roof.js';
import { measure3DText, mk3DChannelMat } from './text-3d.js';

const dot = ([x,z], [u,v]) => x*u+z*v;
const WALK = 1.65, PAVING = 0.345;

// The southern OSM roof edges actually intersect the carriageway. Clip the
// *rendered* volume (including roof) in its own edge frame, never mutate OSM.
// Use the narrowest point over the whole frontage, not a single midpoint.
export function veteranShopPlan(ctx, b, id) {
  const { ring } = b, roads = getRoadCorridorIntel(ctx);
  const site = b.r && ctx.PARCEL_STORE ? getBuildingSiteContext(ctx,b) : null;
  const { shell, gap, shift, x, z, angle } = veteranStreetFootprint(ring,roads);
  const face = ctx.LK.frame(x,z,angle);
  const reserve = Math.max(2.1, site?.parcel.publicStripM || 0);
  const clearance = (x,z) => roads?.minGroundEdgeClearance(x,z) ?? reserve + 1.3;
  const U = dot([face.cx,face.cz],face.u), V = dot([face.cx,face.cz],face.v);
  // Intersect each bay with the actual polygon, so a notched corner or
  // non-orthogonal party wall does not become a rectangular overhang.
  const frontU = shell.filter(p=>Math.abs(dot(p,face.v)-V)<.001).map(p=>dot(p,face.u)-U);
  const from = Math.min(...frontU), length = Math.max(...frontU)-from;
  const units = VETERAN_SHOPS[id], total = units.reduce((s,q)=>s+q[1],0);
  const ledger = new ParcelOccupancyLedger(length, 12);
  let at = from;
  const bays = units.map(([key,weight,wall,h],i) => {
    const w = length*weight/total, u=at+w/2;
    const a = i ? U+at+.012 : U-100, c = i+1<units.length ? U+at+w-.012 : U+100;
    const poly = band(shell, face.u, a, c);
    const f = ctx.LK.frame(...face.P(u,0),face.a);
    const door = key==='ragusa' ? w*.115 : 0;
    const depth = Math.min(...[-.5,-.25,0,.25,.5].map(s=>clearance(...f.P(s*w,0))));
    const apron = Math.max(.1,depth - reserve);
    ledger.reserveForce(u-from+door-1.06, u-from+door+1.06, 0, depth, 'entry');
    ledger.reserveForce(at-from,at-from+w,apron,depth,'walk');
    const props=[];
    const place = (kind,du,v,W,D) => {
      const mid=u-from+du;
      if (Math.abs(du)+W/2>w/2-.1 || v+D/2>apron-.04 || v-D/2<.01) return;
      if (roads?.findGroundRoadAtFootprint(...f.P(du,v), ...f.u,W/2,D/2,WALK,true)) return;
      if (!ledger.tryReserve(mid-W/2,mid+W/2,v-D/2,v+D/2,kind,.04)) return;
      props.push({kind,du,v,W,D});
    };
    // Only display carts where the public walking strip and the door remain free.
    if (key==='ragusa') place('cart',-w/2+1.04,.52,1.56,.74);
    if (key==='babah') place('menu',w*.26,.43,.72,.52);
    if (key || apron>1.45) for (const s of [-1,1]) {
      const du=key==='ragusa' ? door+s*2.03 : s*(w/2-.78);
      // Boot-time plant clearance is 0.75 m from the building mask.
      // Keep a small pot on the tighter ends; never push one into the walk.
      const d=apron>1.25 ? .71 : .384;
      place('pot',du,.81,d,d);
    }
    if (!key && apron>1.62 && w>7.5) place('bed',-w*.26,.78,1.46,.81);
    at+=w;
    return {key,f,poly,w,h,wall,door,depth,apron,props};
  });
  return {bays,ledger,shift,face,gap,length,shell,roofs:veteranRoofPlan(id,shell,face)};
}

function furnishing(ctx,b,K,shrubs) {
  const { LMK,box,cyl }=ctx, { fid }=b;
  const put=(m,g)=>LMK.put(m,g,fid);
  const part=(mat,f,...args)=>put(mat,box(f,...args));
  const name=(m,s,f,u,v,y,size,maxW)=>{
    const h=Math.min(size,maxW/measure3DText(s,1,.09));
    K.text(m,s,f,u,v,y,h,fid,.075,.09);
  };
  const green=(f,u,v,y,w,h)=>{
    const [x,z]=f.P(u,v);
    if (!ctx.inBld?.(x,z,.05)) shrubs.push([x,y,z,f.ry,w,h,w,.21,.41,.13,'shrubPucuk']);
  };
  const pot=(f,u,v,Y=PAVING,d=.71)=>{
    const height=.2+d*.4;
    put(K.iron,cyl(...f.P(u,v),Y-.015,height,d*.37,d*.48,10));
    put(K.soil,cyl(...f.P(u,v),Y+height-.03,.04,d*.43,d*.43,10));
    green(f,u,v,Y+height-.01,d*1.05,d+.18);
  };
  const accessory=(f,{kind,du:u,v,W,D})=>{
    if(kind==='pot') return pot(f,u,v,PAVING,W);
    if(kind==='bed') {
      part(K.kerb,f,u,v,PAVING-.01,W,.3,D);
      part(K.soil,f,u,v,PAVING+.28,W-.1,.04,D-.1);
      for(const t of [-.42,0,.42]) green(f,u+t,v,PAVING+.32,.58,.55);
    }
    if(kind==='menu') {
      part(K.path,f,u,v,PAVING,W,.05,D);
      part(K.iron,f,u,v,PAVING,.075,1.14,.075);
      part(K.path,f,u,v,.89,W,.82,.08);
      for(const a of [-.15,.15]) for(const y of [1,1.21,1.42])
        part(a<0 ? K.cream:K.maroon,f,u+a,v+.05,y,.23,.15,.032);
    }
    if(kind==='cart') {
      for(const s of [-1,1]) {
        const [x,z]=f.P(u+s*.49,v+.25);
        put(K.iron,new THREE.CylinderGeometry(.18,.18,.08,10).rotateX(Math.PI/2).rotateY(f.ry).translate(x,PAVING+.18,z));
        for(const dv of [-.26,.26]) part(K.iron,f,u+s*.59,v+dv,.6,.04,1.44,.04);
      }
      part(K.gothic,f,u,v,.64,1.24,.51,.58);
      part(K.cream,f,u,v,1.12,1.29,.06,.62);
      part(K.glass,f,u,v,1.18,1.02,.43,.48);
      part(K.cream,f,u,v,1.99,W,.12,D);
    }
  };
  return { put,part,name,pot,accessory };
}

function plant(ctx,id,rows) {
  if(!rows.length) return;
  if(ctx.streetStreamer?.enqueueShrubs) ctx.streetStreamer.enqueueShrubs(id,rows);
  else (globalThis.__EXTRA_SHRUBS ||= []).push(...rows);
}

// Pitch in the measured parcel frame. Keep split edges identical even at
// skewed end walls; a separate box per lease used to break each ridge.
function shopRoofs(ctx,roofs,h,materials,put) {
  const {terra,paint}=materials;
  for(const {poly,normal,ridge,lo,hi,rise,finish} of roofs) {
    const tile = finish==='tile', mat=tile?(ctx.tileM || terra):paint[finish];
    for(const side of [-1,1]) {
      const edge=band(poly,normal,side<0?-Infinity:ridge,side<0?ridge:hi+.01);
      const geo=ctx.ext([edge],h-.05,h+.14);
      const pos=geo.attributes.position;
      for(let i=0;i<pos.count;i++) if(pos.getY(i)>h) {
        const q=pos.getX(i)*normal[0]+pos.getZ(i)*normal[1];
        pos.setY(i,h+.14+rise*Math.max(0,1-Math.abs(q-ridge)*2/(hi-lo)));
      }
      geo.computeVertexNormals();
      put(mat,geo);
    }
    const w=tile?.105:.062;
    const crown=band(poly,normal,ridge-w,ridge+w);
    put(tile?paint.ridge:paint.flashing,ctx.ext([crown],h+rise+.065,h+rise+(tile?.218:.183)));
  }
}

// Pale metal roofs with the street's tile returning around the north court.
// Follow the fourteen mapped outlines instead of a random residential style.
// No names or individual functions inferred from roof colour.
export function veteranRear(ctx,b,materials) {
  const {LMK,LK,ext}=ctx, {ring,r,fid}=b, {paint}=materials, K=civicKit(ctx);
  const put=(m,g)=>LMK.put(m,g,fid);
  const short=r.h<5, tile=r.id==='w493611542', g=LK.obbOf(ring);
  const eave=(short?3.55:6.8)-(tile?1.08:.52);
  const wall=short?K.cream:paint.white;
  put(K.path,ext([ring],PLINTH_EMBED_Y,.39));
  put(wall,ext([ring],.38,eave));
  if(!short) put(K.tones[2],ext([LK.offR(ring,.042)],3.25,3.42));
  const inner=LK.safeInset(ring,.055);
  put(K.deck,ext([LK.offR(ring,.045),[...inner].reverse()],eave-.2,eave+.03));
  const normal=g.v, d=ring.map(p=>dot(p,normal));
  const lo=Math.min(...d),hi=Math.max(...d),ridge=(lo+hi)/2;
  const finish=tile?'tile':short || r.id==='w493611552' || r.id==='w493611558'?'zinc':'silver';
  const rise=Math.min(tile?1.33:.83,(hi-lo)*.13);
  shopRoofs(ctx,[{poly:ring,normal,lo,hi,ridge,rise,finish}],eave,materials,put);
  // Recessed service air slots below the eave only where the wall is exposed.
  for(const edge of ctx.edges(ring,3.5)) {
    const f=K.outward(edge,ring);
    if(ctx.inBld?.(...f.P(0,.56),.08)) continue;
    const n=Math.floor(edge.l/3.35);
    for(let i=0;i<n;i++){
      const u=((i+.5)/n-.5)*edge.l;
      put(K.path,ctx.box(f,u,.016,eave-.96,1.52,.47,.066));
      put(paint.sash,ctx.box(f,u,.063,eave-.9,1.36,.33,.037));
      put(wall,ctx.box(f,u,.077,eave-.72,1.42,.055,.092));
      put(K.deck,ctx.box(f,u,.115,eave-.53,1.68,.072,.26));
    }
  }
}

export function veteranRetail(ctx,b,id,materials) {
  const { paint,t,terra,glass }=materials;
  const plan = veteranShopPlan(ctx,b,id);
  const K = civicKit(ctx), {ext,LK,lampLM} = ctx, shrubs=[];
  const {part,put,name,accessory}=furnishing(ctx,b,K,shrubs);
  const roads=getRoadCorridorIntel(ctx);
  shopRoofs(ctx,plan.roofs,plan.bays[0].h,materials,put);
  for (const bay of plan.bays) {
    const {key,f,w,h,wall,door,poly,props,depth}=bay, m=paint[wall];
    const block=(mat,...args)=>part(mat,f,...args);
    const text=(mat,s,...args)=>name(mat,s,f,...args);
    const v0=dot([f.cx,f.cz],f.v);
    const core=band(poly,f.v,v0-100,v0-.91);
    put(m,ext([core],PAVING,3.38));
    put(m,ext([core],4.45,h-1.26));
    put(K.deck,ext([poly],PLINTH_EMBED_Y,PAVING));
    put(m,ext([poly],3.38,4.45));
    put(m,ext([poly],h-1.26,h));
    // Side and back openings follow the clipped outline, not the old bounding box.
    for(const e of ctx.edges(core,3)) {
      const side=K.outward(e,core), d=dot(side.v,f.v);
      if(d>-.74 && (d>.7 || Math.abs(dot([side.cx-f.cx,side.cz-f.cz],f.u))<w/2-.05)) continue;
      if(d>-.74 && plan.bays.length>1) continue;
      const count=Math.max(1,Math.floor(e.l/3.1));
      for(let j=0;j<count;j++) {
        const u=e.l*((j+.5)/count-.5);
        part(K.path,side,u,.028,4.79,1.31,1.66,.1);
        part(glass,side,u,.069,4.87,1.14,1.48,.075);
        part(K.cream,side,u,.16,4.75,1.53,.14,.32);
      }
    }
    // Fixed gutter and downpipe at exposed party-line returns. Keep the
    // stepped service roofs behind, not an equipment platform on the ridge.
    block(K.deck,0,.121,h-.046,w,.096,.196);
    if(key==='factory' || key==='ambo' || key==='kopi' || key==='babah') {
      block(K.tones[1],-w/2+.104,.084,PAVING,.094,h-PAVING,.106);
    }
    // Leave the public path outside the counter/planter strip. The paving
    // follows the varying road gap; each end is clamped independently.
    const corners=[[-1,0],[1,0],[1,1],[-1,1]].map(([s,out])=>{
      const u=s*(w/2-.022), d=roads?.minGroundEdgeClearance(...f.P(u,0)) ?? depth;
      return f.P(u,out ? Math.max(.25,d-1.59) : -.012);
    });
    put(key==='ambo'?K.kerb:K.pave,ext([corners],PLINTH_EMBED_Y,PAVING-.01));
    const [px,pz]=f.P(0,depth/2);
    registerParcelExclusion(ctx,px,pz,w/2,depth/2,f.a,'veteran-I-public-walk');
    block(K.marble,door,-.03,PAVING-.015,1.94,.105,1.68);
    block(K.iron,door,.7,PAVING+.089,1.73,.02,.092);
    for(const p of props) accessory(f,p);
    // Fascia, recessed upper sash and divided transom.
    const heritage=id==='w493611541', yellow=wall==='ochre';
    const wood=key==='babah'?K.maroon:key==='ragusa'?paint.white:K.iron;
    const count=heritage ? Math.max(2,Math.round(w/2.18)) : Math.max(2,Math.round(w/3.3));
    const span=(w-.6)/count;
    block(paint.sash,0,-.74,4.4,w-.46,h-5.55,.16);
    block(wood,0,-.605,h-1.93,w-.53,.085,.13);
    block(K.cream,0,-.12,4.42,w-.04,.16,.48);
    block(yellow?paint.ochre:K.cream,0,-.11,h-.39,w-.04,.19,.47);
    if(heritage) {
      // Upper ribbon sash, shared tiled sunshade north of Ragusa, and
      // shallow white corrugated flashings above the salmon upper storey.
      block(yellow?paint.ochre:K.white,0,.18,h-.15,w,.18,.59);
      block(K.iron,0,.073,5.12,w-.36,.046,.095);
      if(yellow) {
        const shade=ctx.box(f,0,.59,3.48,w,.17,1.52);
        const pos=shade.attributes.position;
        for(let i=0;i<pos.count;i++){
          const v=(pos.getX(i)-f.cx)*f.v[0]+(pos.getZ(i)-f.cz)*f.v[1];
          pos.setY(i,pos.getY(i)+.35*(1.35-v));
        }
        shade.computeVertexNormals();
        put(ctx.tileM || terra,shade);
        block(paint.ochre,0,1.34,3.41,w,.14,.08);
        if(key==='kelinci') for(const u of [-w*.31,w*.31]) {
          block(K.deck,u,.18,4.04,1.15,.12,.78);
          block(K.cream,u,.18,4.14,1.04,.67,.54);
          put(K.iron,new THREE.CylinderGeometry(.249,.249,.06,12).rotateX(Math.PI/2).rotateY(f.ry).translate(...f.P3(u,.46,4.48)));
        }
      }
      if(key==='ragusa') for(let j=-15;j<=15;j++)
        block(K.tones[2],j*w/32,.204,h+.018,.065,.048,.52);
    }
    for(let j=0;j<=count;j++) {
      const u=(j-count/2)*span, thick= j===0 || j===count;
      block(m,u,-.415,4.4,thick?.46:heritage?.16:.31,h-5.47,.88);
      if(j>0) block(wood,u-span/2,-.62,4.45,.075,h-5.68,.1);
    }
    for(const s of [-1,1]) {
      block(m,s*(w/2-.22),-.44,.26,.42,3.22,.98);
      block(K.path,s*(w/2-.22),-.37,.28,.44,.44,.97);
    }
    if(key!=='ragusa') block(glass,0,-.79,.37,w-.61,3.05,.15);
    if(key && key!=='ragusa') {
      for(const s of [-1,1]) {
        block(wood,door+s*.98,-.54,.38,.17,2.92,.62);
        block(wood,door+s*.094,-.666,1.14,.039,.44,.093);
      }
      block(wood,door,-.54,3.13,2.12,.21,.57);
      for(const s of [-1,1]) {
        const width=w/2-1.48-s*door, u=door+s*(1.06+width/2);
        block(K.path,u,-.51,.32,width,.79,.55);
        block(wood,u,-.53,1.06,width,.1,.48);
        const n=Math.ceil(width/1.32);
        for(let j=1;j<n;j++) block(wood,u+width*(j/n-.5),-.64,1.1,.074,2.28,.16);
      }
      block(lampLM,door,-.19,3.33,1.56,.055,.12);
    } else if(!key) {
      for(let j=0;j<count;j++) {
        const u=span*(j+.5-count/2);
        if(j!==Math.floor(count/2)){
          block(K.tones[j%3],u,-.52,.39,span-.16,2.94,.15);
          for(let k=1;k<=5;k++) block(K.deck,u,-.433,.39+.49*k,span-.23,.035,.055);
        }
        block(K.path,u-span/2,-.435,.4,.14,3.01,.86);
      }
      if(!yellow) block(heritage?K.maroon:K.iron,0,.36,3.27,w-.22,.17,1.02);
    }
    const sign=(label,bg,fg,size=.62)=>{
      block(bg,0,.123,3.44,w-.6,.96,.28);
      text(fg,label,0,.25,3.62,size,w-1.08);
    };
    if(key==='ragusa') {
      // Blue folding door to the left of the open shopfront, tiled dado,
      // red string course and a detached slatted sign above the flat shade.
      block(K.iron,door,-.78,.42,2.65,2.89,.16);
      block(lampLM,door,-.28,3.26,1.58,.05,.15);
      for(const s of [-1,1]) {
        const width=w/2-1.67-s*door, offset=door+s*(1.23+width/2);
        block(paint.cream,offset,-.5,.33,width,3.1,.94);
        block(paint.tile,offset,-.06,.33,width,1.43,.126);
        block(paint.blue,door+s*1.29,-.42,.36,.27,2.96,.81);
        block(paint.blue,door+s*1.29,.005,.36,.27,2.96,.24);
        block(K.path,door+s*2.04,.035,1.83,1.16,1.3,.14);
        block(K.cream,door+s*2.04,.11,1.94,.97,1.08,.053);
      }
      for(let i=0;i<4;i++) {
        const u=-w/2+.84+i*.52;
        block(paint.blue,u,-.01,.35,.49,2.91,.22);
        for(let j=-1;j<=1;j++) block(K.iron,u+j*.14,.11,2.74,.074,.46,.033);
      }
      block(paint.red,0,.025,3.3,w-.95,.15,.15);
      block(K.white,0,.83,3.47,w-.08,.16,2.04);
      for(let j=-3;j<=3;j++) block(K.deck,j*w/8,.82,3.36,.042,.12,1.9);
      for(const s of [-1,1]) {
        block(K.iron,s*2.34,.79,3.58,.09,.11,1.65);
        for(let j=0;j<10;j++) block(K.white,s*(2.21+j*.145),1.46,3.79,.064,1.78,.104);
        block(K.deck,s*2.88,1.39,3.74,1.58,.092,.14);
        block(K.deck,s*2.88,1.39,5.49,1.58,.08,.14);
      }
      block(K.white,0,1.46,3.62,4.28,1.96,.19);
      text(t.tRed,'Ragusa',0,1.55,4.74,.804,3.88);
      text(paint.blue,'ES ITALIA',0,1.55,3.88,.54,3.59);
    } else if(key==='babah') {
      block(paint.turq,0,-.25,3.4,w-.11,1.24,.84);
      for(let j=0;j<10;j++) block(paint.lacquer,0,.21,3.37+j*.132,w-.19,.064,.18);
      for(const s of [-1,1]) block(paint.turq,s*(w/2-.34),-.015,.34,.61,3.11,.43);
      for(const s of [-1,1]) {
        block(K.path,s*3.54,-.37,.37,4.24,3.06,.32);
        block(glass,s*3.54,-.185,.61,3.93,2.51,.085);
        for(let j=-5;j<=5;j++) block(K.maroon,s*3.54+j*.33,-.116,.61,.043,2.51,.06);
        block(m,s*w/4,-.35,4.53,.48,h-5.66,.95);
        for(const y of [.51,3.11]) block(K.path,s*3.54,-.095,y,4.29,.14,.24);
      }
      const u=2.45;
      block(K.iron,u,.71,4.21,.074,.089,1.66);
      for(const v of [.46,1.23]) block(K.iron,u,v,3.83,.043,.42,.043);
      const [x,z]=f.P(u,.86);
      put(K.brick,new THREE.CylinderGeometry(1,1,.12,24).rotateZ(Math.PI/2).scale(1,.53,.81).rotateY(f.ry).translate(x,3.42,z));
      for(const s of [-1,1]) {
        const sf=LK.frame(x,z,f.a-s*Math.PI/2);
        name(t.tGold,'DAPUR',sf,0,.06,3.5,.143,.81);
        name(t.tGold,'BABAH',sf,0,.06,3.14,.263,1.27);
      }
    } else if(key==='kelinci') {
      block(K.iron,0,.39,3.54,.16,2.53,.8);
      put(paint.yellow,new THREE.CylinderGeometry(1.21,1.21,.18,32).rotateX(Math.PI/2).rotateY(f.ry).translate(...f.P3(0,.83,4.89)));
      text(K.maroon,'BAKMI',0,.92,5.12,.35,1.72);
      text(K.maroon,'KELINCI',0,.92,4.64,.35,1.96);
      text(K.iron,'PASAR BARU',0,.92,4.28,.18,1.59);
    } else if(key==='ambo') {
      for(const s of [-1,1]) block(K.iron,s*w*.284,.5,3.28,w*.416,.21,1.42);
      block(paint.red,0,.13,4.02,3.56,3.6,.38);
      block(paint.red,0,.52,3.23,2.99,.48,1.31);
      text(K.cream,'AMBO',0,.32,5.82,.65,2.75);
      text(K.cream,'JOWO',0,.32,5.09,.65,2.75);
    } else if(key==='factory') {
      sign('21 FACTORY',K.iron,K.white,.71);
      block(K.iron,0,.69,3.24,w-.24,.18,1.72);
      for(const s of [-1,1]) block(K.brick,s*(w/2-.49),-.23,.34,.78,4.22,.7);
      block(K.deck,-2.63,-.25,.56,2.27,.52,.96);
      block(glass,-2.63,-.23,1.07,2.24,.48,.94);
    } else if (key==='pondok') {
      sign('PONDOK WONG PALEMBANG',K.gothic,t.tGold);
      block(K.gothic,0,.53,3.21,w-.34,.17,1.35);
    } else if (key==='kopi') {
      sign('KOPI KONNICHIWA',K.path,K.white);
      block(K.path,0,.39,3.22,w-.42,.17,1.12);
    }
  }
  plant(ctx,'veteran-I-'+id,shrubs);
  return plan;
}

export function veteranMaterials(ctx,paint,t,terra,slate) {
  const K=civicKit(ctx);
  return {
    paint:{...paint,
      salmon:K.solid(0xda8b62,'vetRagusaUpper',.72),
      ochre:K.solid(0xe3b452,'vetKelinciUpper',.67),
      lacquer:K.solid(0x7d2e31,'vetBabahSlat',.7),
      flashing:K.deck,
      zinc:K.solid(0x8e938c,'vetZinc',.59,.15),
      silver:K.solid(0xadb1a8,'vetSheet',.7,.1),
      ridge:K.solid(0x9f563b,'vetRidge',.77),
      turq:K.solid(0x14696e,'vetBabahTeal',.73),
      tile:K.solid(0x94c3d5,'vetBlueTile',.38),
      sash:K.solid(0x425861,'vetUpperPane',.24,.19),
    },
    t:{...t,neon:mk3DChannelMat(ctx.patch,ctx.rep,'veteranNeon',0xbf242f,'vec3(1.0,0.14,0.1)',{dayGlow:.04,nightGlow:.87})},
    terra,slate,
    glass:ctx.archGlassPBR(new THREE.MeshStandardMaterial({color:0x34464f,roughness:.13,metalness:.16,...ctx.w1PO}),
      'vetOneGlass',{floorH:3.9,bayW:2.8,envBoost:1.17,nightLit:.34}),
  };
}

// Sriwijaya's striped public portico faces the mapped hotel approach off
// Veteran. The old north-facing porch ran directly into the main road.
export function sriwijaya(ctx,b,id,materials) {
  const {LK,ext,edges,cyl,lampLM}=ctx, {t,paint,terra,glass}=materials;
  const {ring}=b, K=civicKit(ctx), shrubs=[];
  const {part,put,name,pot}=furnishing(ctx,b,K,shrubs);
  const main=id==='w493611561', east=id==='w493611562';
  const h=main?9.65:east?7.65:8.35;
  const roads=getRoadCorridorIntel(ctx);
  const sides=edges(ring,2.5).map(e=>({l:e.l,f:K.outward(e,ring)}));
  const lobby=main && sides.find(({l,f})=>f.v[0]>.9 && l>24 && l<40);
  const dining=east && sides.find(({l,f})=>f.v[1]<-.9 && l>11);
  put(K.path,ext([ring],PLINTH_EMBED_Y,.8));
  put(glass,ext([LK.safeInset(ring,.62)],.74,h-.34));
  for(const [lo,hi] of [[.72,1.32],[3.92,5.64],[h-1.4,h]]) put(K.white,ext([ring],lo,hi));
  for(const y of [4.28,4.52,h-.54,h-.29]) put(K.cream,ext([LK.offR(ring,.15)],y,y+.1));
  put(terra,wingRoof([ring],h-.01,main?2.78:2.55,.23));
  const awning=(f,u,y,w,d)=>{
    const n=2*Math.ceil(w/.49)+1;
    for(let i=0;i<n;i++) {
      const q=u-w/2+w*(i+.5)/n, mat=i%2 ? K.white:K.iron;
      const [x,z]=f.P(q,d*.43);
      put(mat,new THREE.BoxGeometry(w/n,.09,d+.08).rotateX(.23).rotateY(f.ry).translate(x,y+.13,z));
      part(mat,f,q,d*.93,y-.2,w/n,.25,.08);
    }
  };
  for(const side of sides) {
    const {f,l}=side, n=side===lobby ? 7:Math.max(1,Math.round(l/3.33));
    for(let j=0;j<=n;j++) {
      const u=l*(j/n-.5);
      if(side===lobby && Math.abs(u)<3) part(K.white,f,u,-.31,4,.89,h-4,.73);
      else part(K.white,f,u,-.31,.76,j===0||j===n?.66:1.21,h-.83,.73);
      if(j===n) continue;
      const mid=u+l/(2*n);
      part(K.path,f,mid,-.54,5.46,.086,h-6.66,.12);
      if(side===lobby || (main && f.v[1]<-.91) || side===dining) {
        awning(f,mid,h-1.17,l/n-.48,.88);
        if(side!==lobby || Math.abs(mid)>8) awning(f,mid,3.85,l/n-.25,.99);
      }
    }
  }
  if(dining) {
    const { f }=dining;
    part(K.path,f,0,.29,4.19,8.28,.98,.34);
    name(t.neon,'RESTAURANT',f,0,.46,4.41,.54,7.34);
  }
  if(!lobby) return;
  const {f}=lobby;
  const block=(mat,...args)=>part(mat,f,...args);
  // Keep the approach clear on both map versions, incl. the service bend.
  const gap=Math.min(...[-8,-4,0,4,8].map(u=>roads?.minGroundEdgeClearance(...f.P(u,0)) ?? 5.9));
  const D=Math.min(4.42,gap-.71);
  if(D<2.2) return;
  registerParcelExclusion(ctx,...f.P(0,D/2),8,D/2,f.a,'sriwijaya-porch');
  const apron=gap-.37;
  block(K.pave,0,apron/2,PLINTH_EMBED_Y,16.3,.49,apron);
  for(const s of [-1,1]) {
    for(let i=0;i<4;i++) block(K.cream,s*6.96,D+i*.35,.335,1.17,.026,.116);
  }
  for(let i=0;i<4;i++) block(i===3?K.marble:K.cream,0,(D-.29*i)/2,.33+i*.118,12-i*.08,.125,D-.29*i);
  block(K.iron,0,-.044,.79,4.01,3.17,.19);
  block(glass,0,.044,.84,3.55,2.88,.089);
  for(const u of [-1.72,0,1.72]) block(K.path,u,.123,.79,.094,3.06,.15);
  for(const s of [-1,1]) {
    for(const u of [4.85,5.47]) {
      const [x,z]=f.P(s*u,D-1.22);
      put(K.white,cyl(x,z,.774,3.41,.253,.22,12));
      put(K.cream,cyl(x,z,3.97,.31,.24,.35,12));
    }
    pot(f,s*3.47,.89,.81);
    pot(f,s*7.04,1.07,.34);
  }
  block(K.white,0,D*.46,4.1,15.81,.91,D+.67);
  block(K.cream,0,D*.46,5,16,.16,D+.81);
  block(K.white,0,D*.46,5.15,16.2,.11,D+.86);
  name(t.neon,'SRIWIJAYA HOTEL',f,0,D*.96+.33,4.24,.58,12);
  for(const u of [-5.9,-3,-1,1,3,5.9]) put(lampLM,cyl(...f.P(u,D-.79),4.052,.081,.105,.105,8));
  plant(ctx,'sriwijaya-porch',shrubs);
  return {f,D,gap};
}

