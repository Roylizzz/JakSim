import { mountedHarmoniSign } from './harmoni-mounted-signs.js';
import { civicKit } from './civic-kit.js';
import { pointInRing } from '../arch/tectonic-kernel.js';

export const ACSET_HOST='w493626355', KOFFIE_HOST='w493626373';

// Aligned with the public Esri z19 mosaic 271145–147 / 417711–713.
// Shape, colour and contiguous skins are visually interpreted, not surveyed.
// Heights of the unlabelled shops retain packed levels; no tenant guesses.
export const MAJAPAHIT_FRAME_CURATION=Object.freeze({
  w493626355:{n:'ACSET Building · Golden Centrum',h:17.5,st:3,t:'office',own:true,
    note:'Jl. Majapahit No. 26. Nama dan muka kaca dari ACSET/IDX, atap fasilitas bersama dibaca dari citra udara. Ukuran dan tinggi perkiraan.'},
  w493626373:{n:'Inspiring Koffie Place',h:10.5,st:3,t:'commercial',own:true,
    note:'Ruko No.23 Blok A, Majapahit Permai. Nama dari peta dan profil bisnis. Fasad/tanda fisik dan warna perkiraan.'},
  w493626340:{h:3.5,roof:'dark',st:3,t:'commercial',own:true},
  w493626341:{h:10.5,roof:'white',st:3,t:'commercial',own:true},
  w493626351:{h:3.5,roof:'zinc',st:3,t:'commercial',own:true},
  w493626362:{h:3.5,roof:'zinc',st:3,t:'commercial',own:true},
  w493626370:{h:3.5,roof:'dark',st:3,t:'commercial',own:true},
  w493626376:{h:10.5,roof:'pale',st:3,t:'commercial',own:true},
  w493626384:{h:7,roof:'dark',st:3,t:'commercial',own:true},
  w493626385:{h:3.5,roof:'olive',st:3,t:'commercial',own:true},
  w493626388:{h:7,roof:'pale',st:3,t:'commercial',own:true},
  w493626343:{h:7,roof:'olive',st:3,t:'commercial',own:true},
  w493626346:{h:10.5,roof:'zinc',st:3,t:'commercial',own:true},
  w493626350:{h:7,roof:'dark',st:3,t:'commercial',own:true},
  w493626353:{h:14,roof:'dark',st:3,t:'commercial',own:true},
  w493626359:{h:10.5,roof:'zinc',st:3,t:'commercial',own:true},
  w493626369:{h:7,roof:'pale',st:3,t:'commercial',own:true},
  w493626382:{h:7,roof:'white',st:3,t:'commercial',own:true},
  w493626386:{h:3.5,roof:'white',st:3,t:'commercial',own:true},
  w493626342:{h:7,roof:'clay',st:3,t:'commercial',own:true},
  w493626348:{h:3.5,roof:'pale',st:3,t:'commercial',own:true},
  w493626364:{h:7,roof:'white',st:3,t:'commercial',own:true},
  w493626366:{h:7,roof:'dark',st:3,t:'commercial',own:true},
  w493626379:{h:7,roof:'olive',st:3,t:'commercial',own:true},
  w493626381:{h:3.5,roof:'dark',st:3,t:'commercial',own:true},
  w493626392:{h:7,roof:'pale',st:3,t:'commercial',own:true},
  w1547120640:{h:7,roof:'zinc',st:3,t:'commercial',own:true},
  w1547120641:{h:7,roof:'pale',st:3,t:'commercial',own:true},
  w1547120642:{h:3.5,roof:'pale',st:3,t:'commercial',own:true},
  w1547120643:{h:7,roof:'dark',st:3,t:'commercial',own:true},
  w1547120648:{h:7,roof:'olive',st:3,t:'commercial',own:true},
  w1547120652:{h:7,roof:'zinc',st:3,t:'commercial',own:true},
  w1547120655:{h:10.5,roof:'dark',st:3,t:'commercial',own:true},
  w1547120656:{h:7,roof:'olive',st:3,t:'commercial',own:true},
  w1547120657:{h:3.5,roof:'white',st:3,t:'commercial',own:true},
  w1547120661:{h:10.5,roof:'pale',st:3,t:'commercial',own:true},
});
export const MAJAPAHIT_ROWS=Object.freeze(Object.fromEntries(
  Object.entries(MAJAPAHIT_FRAME_CURATION).filter(([,p])=>p.roof)));
// Public dry east bank of Kali Krukut between Suryopranoto and
// Tanah Abang I, never an artificial deck or a pedestrian bridge.
export const EAST_BANK_POCKETS=[
  [-855.1,-1578,.62],[-851,-1561.6,.57],[-846.8,-1545.2,.69],
  [-842.7,-1528.8,.77],[-838.6,-1512.4,.63],[-834.4,-1496,.66],
  [-830.8,-1479.6,.54],[-829.6,-1471.4,.51],
];
const slope=-.213, q=Math.hypot(1,slope), U=[1/q,slope/q], V=[-slope/q,1/q];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
function clip(r,axis,limit,side){
  const out=[];
  for(let j=0;j<r.length;j++){
    const a=r[j],b=r[(j+1)%r.length],da=(dot(a,axis)-limit)*side,db=(dot(b,axis)-limit)*side;
    if(da>=0)out.push(a);
    if((da<0)!==(db<0)){const t=da/(da-db);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}
  }
  return out;
}
const slice=(r,axis,a,b)=>clip(clip(r,axis,a,1),axis,b,-1);
export function planAcset(ring){
  const u=ring.map(p=>dot(p,U)), v=ring.map(p=>dot(p,V));
  const lo=Math.min(...u),hi=Math.max(...u), a=Math.min(...v), b=Math.max(...v);
  return {lo,hi,a,b,
    office:slice(ring,U,hi-20,hi+.05),
    warehouse:slice(ring,U,lo-.05,hi-20.045),
    roofV:a+(b-a)*.49,
    caps:[[.04,.25,'pale',12.8],[.25,.43,'zinc',13.35],[.43,.59,'white',13.47],[.59,.76,'dark',13.31],[.76,.92,'pale',13.59]],
  };
}

export function initMajapahitFrame(ctx){
  const { LMK,addDet,LK,roadIntel }=ctx, {box,ext,frame,quad,tris,edges,safeInset,hollowParapet,polyLimasan}=LK;
  const {solid,glass,cream,iron,deck,pave,soil,turf,outward}=civicKit(ctx);
  const skins={
    pale:solid(0xbfbdb0,'hmpPale',.71),zinc:solid(0x919892,'hmpZinc',.62,.23),dark:solid(0x59605c,'hmpDark',.73),
    olive:solid(0x666d56,'hmpOlive',.75),clay:solid(0x9e5038,'hmpClay',.78),white:solid(0xd9d8c8,'hmpWhite',.7),
    silver:solid(0xb6c0bf,'hmpMetal',.40,.44),blue:solid(0x345348,'hmpDrain',.83),
  };
  const officeBlue=ctx.archGlassPBR(glass.clone(),'hmpBlueGlass',{ floorH:3.5,bayW:1.85,envBoost:1.6,nightLit:.70 });
  officeBlue.color.setHex(0x2b7190);
  const indigo=solid(0x203a73,'hmpIndigo',.47,.22), sun=solid(0xc79d45,'hmpYellow',.52,.24);
  const mk=(fid)=>(m,g)=>LMK.put(m,g,fid);
  const faceDefs=ring=>edges(ring,1.5).map(e=>({...e,f:outward(e,ring)}));
  const dry=P=>!roadIntel||P.every(([x,z])=>roadIntel.minGroundEdgeClearance(x,z,{driveOnly:false,maxDist:6})>.32);
  const corners=(f,u,w,v,d)=>[[u-w/2,v-d/2],[u+w/2,v-d/2],[u+w/2,v+d/2],[u-w/2,v+d/2]].map(([q,r])=>f.P(q,r));
  const plate=(put,f,w,d,v,material)=>{const pts=corners(f,0,w,v,d);if(dry(pts))put(material,ext([pts],-.12,.287));};
  function strips(put,f,material,width,span){
    for(let i=0;i<span;i++){
      const u=width*((i+.5)/span-.5);
      put(iron,box(f,u,.115,.27,.057,2.96,.1));
      put(material,box(f,u,.037,.26,width/span-.086,2.99,.14));
    }
  }

  addDet(ACSET_HOST,({ring,fid})=>{
    const put=mk(fid), r=safeInset(ring,.18), p=planAcset(r);
    const {office,warehouse,lo,hi,roofV,a,b}=p;
    const side=(part)=>faceDefs(part).reduce((A,B)=>dot(A.f.v,U)<dot(B.f.v,U)?B:A);
    const {f,l}=side(office);
    put(skins.dark,ext([r],-.18,.37));
    put(skins.zinc,ext([warehouse],.37,12.57));
    put(skins.dark,ext([office],.37,15.1));
    put(skins.pale,ext([office],15.1,17.2));
    put(skins.dark,ext([safeInset(office,.25)],17.14,17.5));
    put(skins.silver,hollowParapet(office,17.08,17.47,.03,.25));
    // The narrow street elevation is the photo's ACSET office; do not
    // repeat its deep blue bands along the 128 m service/retail elevation.
    const W=Math.max(5,l-.44);
    put(officeBlue,box(f,0,.071,3.30,W,11.45,.25));
    for(const [y,h] of [[6.12,1.19],[9.52,1.11],[12.97,1.04],[14.99,1.25],[16.38,.48]]){
      put(skins.silver,box(f,0,.14,y,W+.03,h,.20));
      put(skins.dark,box(f,0,.244,y+.47,W,.033,.025));
    }
    for(let i=1;i<Math.ceil(W/1.78);i++){
      const u=W*(i/Math.ceil(W/1.78)-.5);
      put(iron,box(f,u,.212,3.29,.055,11.49,.055));
    }
    for(const s of [-1,1])put(skins.silver,box(f,s*W*.495,.02,.35,.34,16.58,.56));
    strips(put,f,glass,W,Math.max(4,Math.round(W/1.82)));
    put(skins.dark,box(f,0,.34,3.26,W-.34,.18,1.19));
    // Operator's physically mounted entrance plaque, not the branded
    // brochure lockup: no tagline, no decorative slashes, no extra logo.
    put(skins.silver,box(f,0,.84,3.40,W-.61,1.12,.18));
    const [signX,signZ]=f.P(0,.928);
    mountedHarmoniSign(LMK,'acset',{navy:indigo,gold:sun},{
      x:signX,z:signZ,y:3.465,nx:f.v[0],nz:f.v[1],width:Math.min(3.75,W*.32),fid,
    });
    plate(put,f,W-.64,1.16,.69,pave);
    // Rows of varied parcel roofs under a slender galvanised cover.
    for(const [a0,b0,key,h] of p.caps){
      const piece=slice(warehouse,U,lo+(hi-lo)*a0,Math.min(hi-20.25,lo+(hi-lo)*b0));
      if(piece.length<3)continue;
      const slab=slice(piece,V,roofV+.44,b+.02);
      if(slab.length>=3)put(skins[key],ext([slab],12.49,h));
    }
    const roofL=hi-lo-25.2, mid=(lo+2.5+hi-22.7)*.5, span=Math.min(8.5,(b-a)*.325);
    const origin=[U[0]*mid+V[0]*roofV,U[1]*mid+V[1]*roofV], rf=frame(...origin,Math.atan2(U[1],U[0]));
    const y=(n)=>12.62+1.05*Math.sqrt(Math.max(0,1-n*n));
    const top=[];
    for(let j=0;j<10;j++){
      const l0=-1+j*.2,l1=l0+.2;
      top.push(...quad(rf.P3(-roofL*.5,l0*span*.5,y(l0)),rf.P3(-roofL*.5,l1*span*.5,y(l1)),rf.P3(roofL*.5,l1*span*.5,y(l1)),rf.P3(roofL*.5,l0*span*.5,y(l0))));
    }
    put(skins.silver,tris(top));
    for(const d of [-1,1])put(skins.blue,box(rf,0,d*span*.5,12.52,roofL,.135,.21));
    for(const e of faceDefs(warehouse)) {
      if(e.l<9)continue;
      const count=Math.ceil(e.l/5.3);
      for(let k=0;k<count;k++){
        const u=e.l*((k+.5)/count-.5), w=e.l/count;
        put(deck,box(e.f,u,.044,3.02,w-.11,.19,.23));
        put(k%3===0?iron:glass,box(e.f,u,.028,.35,w*.69,2.55,.097));
        put(k%4===1?cream:skins.pale,box(e.f,u-w*.42,.033,.41,.26,11.62,.34));
        for(const h of [4.1,7.2,10.28])put(glass,box(e.f,u,.049,h,w*.68,1.52,.126));
      }
    }
  });

  function shops({ring,fid},prof,coffee=false){
    const put=mk(fid), r=safeInset(ring,.2), {h,roof}=prof, R=skins[roof];
    const fxs=faceDefs(r);
    if(fxs.length===0)return;
    const southward=ring.reduce((s,p)=>s+p[1],0)/ring.length<-1532?-1:1;
    const best=fxs.reduce((a,b)=>a.l*Math.max(.12,a.f.v[1]*southward)>b.l*Math.max(.12,b.f.v[1]*southward)?a:b);
    const hip=roof==='clay'&&best.l>8, rise=hip?1.55:0, pY=h-rise-.31;
    put(skins.dark,ext([r],-.17,.27));put(h>5?cream:skins.pale,ext([r],.27,pY));
    if(hip)put(R,polyLimasan(r,pY+.01,rise,.03,2.6,3));
    else {
      put(R,ext([r],pY-.08,h-.14));
      put(skins.pale,hollowParapet(r,h-.23,h-.025,.035,.22));
    }
    for(const e of fxs){
      const count=Math.min(9,Math.max(1,Math.round(e.l/(e===best?3.55:5.7))));
      for(let i=0;i<count;i++){
        const w=e.l/count,u=w*(i+.5)-e.l*.5;
        if(e!==best&&e.l<6)continue;
        const front=e===best;
        if(front) {
          put(i%3===1&&!coffee?skins.dark:glass,box(e.f,u,.022,.28,w*.78,Math.min(2.55,pY-.53),.107));
          if(dry(corners(e.f,u,w*.78,.3,.55)))
            put(skins.silver,box(e.f,u,.36,Math.min(3.04,pY-.17),w*.8,.13,.66));
        }
        for(let j=1;j<h/3.45-.08;j++){
          const y=j*3.37+.23;
          if(y+1.61>pY)continue;
          put(glass,box(e.f,u,.033,y,w*(front?.62:.46),1.42,.12));
          put(skins.pale,box(e.f,u,.09,y-.15,w*.66,.16,.22));
        }
      }
    }
    if(coffee){
      const w=Math.min(best.l-1.1,9.9);
      if(w>3){
        // Tenant identity is available from the picked record; the real
        // frontage logo/mount was not verified, so don't add a fake sign.
        plate(put,best.f,w,.72,.59,pave);
      }
    }
  }
  addDet(KOFFIE_HOST,b=>shops(b,{h:10.5,roof:'clay'},true));
  for(const [id,p] of Object.entries(MAJAPAHIT_ROWS))addDet(id,b=>shops(b,p));

  // Use the actual east-bank slope and existing geometry for every new
  // grass strip / tree root. Do not steal the access mouths or canal.
  if(ctx.state&&ctx.REC?.b&&roadIntel&&ctx.getGroundY){
    const atlas=ctx.REC.b.flatMap(r=>{
      if(!r.r?.length)return [];
      const x=r.r[0][0]*ctx.Qd,z=r.r[0][1]*ctx.Qd;
      return x > -924&&x < -704&&z > -1650&&z < -1382?[ctx.pts2(r.r[0])]:[];
    });
    const trees=ctx.state.EXTRA_TREES??=[];
    const suitable=pts=>dry(pts)&&pts.every(([x,z])=>ctx.getGroundY(x,z)>-.35 &&
      !ctx.isInOpenWater?.(x,z,.8) && !atlas.some(r=>pointInRing(x,z,r)));
    const bankX=z=>-867.5+(z+1583)*35.5/141;
    const base=[];
    for(let z=-1577,i=0;z<-1472;z+=2.5,i++){
      if([-1556,-1495].some(y=>Math.abs(y-z)<2.7))continue;
      const ends=[z-1.25,z+1.25];
      const row=[...ends.map(y=>[bankX(y)+9.95,y]),...ends.toReversed().map(y=>[bankX(y)+12.34,y])];
      if(!suitable([...row,[bankX(z)+11.1,z]]))continue;
      base.push([i%7===3?soil:turf,row]);
    }
    for(const mat of [soil,turf]){
      const verts=base.filter(([m])=>m===mat).flatMap(([,row])=>quad(...row.map(([x,z])=>[x,ctx.getGroundY(x,z)+.212,z])));
      if(verts.length)LMK.put(mat,tris(verts),-1);
    }
    for(const [x,z,scale] of EAST_BANK_POCKETS){
      if(!suitable([[x,z]])||trees.some(t=>Math.hypot(t[0]-x,t[1]-z)<4.1))continue;
      trees.push([x,z,'trembesi',scale,1,2,ctx.getGroundY(x,z)+.25]);
    }
  }
}
