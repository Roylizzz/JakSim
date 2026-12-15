import * as THREE from 'three';
import { put3DText } from './text-3d.js';
import {
  SKYE_DIMS, SKYE_POOL, SKYE_BAR, floorRing, towerRing, planters, poolRing,
  canopy, daybeds, tables, planterTrees, uplights, loungeV, loungeCurve,
} from './skye-rooftop-plan.js';

// ISMAYA reopening and Willis Kusuma Architects / Mario Wibowo, 2026.
// All fits in local metres on L56, not on the high edge of the crown.
export function buildSkyeRooftop(ctx,fr,Y,m,fid) {
  const {LMK,LK}=ctx;
  const pbr=(color,key)=>ctx.archSolidPBR(new THREE.MeshStandardMaterial({color,roughness:.63}),key,{scale:.36,wetK:.2});
  const tile=pbr(0x146680,'skyeTile'), teak=pbr(0x75503d,'skyeTeak');
  const put=(mat,g)=>LMK.put(mat,g,fid);
  const slab=(mat,ring,y,h)=>put(mat,LK.ext([ring.map(p=>fr.P(...p))],y,y+h));
  const bar=(mat,...a)=>put(mat,LK.box(fr,...a));
  const pole=(mat,u,v,y,h,r)=>put(mat,LK.cyl(...fr.P(u,v),y,h,r,r,10));
  const span=(mat,[u,v],[x,z],y,h,w)=>{
    const f=LK.frame(...fr.P((u+x)/2,(v+z)/2),fr.a+Math.atan2(z-v,x-u));
    put(mat,LK.box(f,0,0,y,Math.hypot(x-u,z-v)+.025,h,w));
  };
  const plant=(u,v,base,species='semak_tropis',scale=.32)=>
    (ctx.state.EXTRA_TREES ||= []).push([...fr.P(u,v),species,scale,.4,3,base]);
  const floor=Y+SKYE_DIMS.floorTop;
  slab(teak,floorRing(),Y+.02,floor-Y-.02);
  const rim=towerRing();
  for(let i=1;i<rim.length;i++) {
    span(m.dark,rim[i-1],rim[i],Y-.22,.65,.23);
    span(m.metal,rim[i-1],rim[i],Y+.43,.11,.27);
    span(m.glass,rim[i-1],rim[i],Y+.54,.77,.07);
    span(m.metal,rim[i-1],rim[i],Y+1.31,.07,.11);
  }
  for(const bed of planters()) {
    slab(m.stone,bed.ring,floor-.025,.41);
    slab(m.soil,bed.ring,floor+.385,.08);
    bed.line.forEach(([u,v],i)=>{
      if(i%6!==2) plant(u,v,floor+.46,'semak_tropis',.4+.05*(i%3));
    });
  }
  for(const {u,v} of planterTrees()) plant(u,v,floor+.46,'ketapang_tier',.26);
  for(const [u,v] of uplights()) pole(m.warm,u,v,floor+.46,.2,.12);

  // Raised tiled water feature, with a clear deck *behind* the water and
  // shrubs between it and the recessed, curved south elevation.
  const pool=poolRing(), waterY=floor+.61, mid=(SKYE_POOL.u0+SKYE_POOL.u1)/2;
  slab(m.stone,[[18.75,-7.6],[24,-7.6],[24,7.6],[18.75,7.6]],floor-.02,.27);
  slab(tile,pool,floor+.24,.33);
  slab(m.water,pool,waterY-.04,.04);
  span(m.warm,pool[0],pool[3],floor+.31,.045,.034);
  // Stylized two-tone mosaic at the waterline, not a light or a decal.
  const rays=[];
  for(let i=0;i<36;i++){
    const a=i*Math.PI/18, r=i%2 ? 1.26 : .74;
    rays.push([mid+r*Math.cos(a),1.42*r*Math.sin(a)]);
  }
  slab(m.ochre,rays,waterY-.012,.038);
  pole(teak,mid,0,waterY+.021,.03,.58);
  pole(m.cream,mid,0,waterY+.047,.03,.43);

  // Ribbed wall closes the east end of the pool. New sign faces into
  // the lounge, not up on top of the eave as in the pre-remodel asset.
  bar(teak,21.91,-9.46,floor,5.82,3.22,.23);
  for(let i=0;i<26;i++) bar(m.wood,19.12+i*.223,-9.32,floor,.085,3.25,.13);
  const [sx,sz]=fr.P(23.45,-9.22);
  put3DText(LMK,m.warm,'SKYE',sx,floor+1.14,sz,...fr.v,.58,.1,fid,.075,.09);
  for(const b of daybeds()){
    bar(teak,b.u,b.v,floor,b.w,.27,b.len);
    bar(m.cream,b.u,b.v,floor+.27,b.w-.05,.22,b.len-.05);
    bar(m.cream,b.u,b.v-.38,floor+.48,b.w-.04,.44,.21);
  }

  // Flat oversailing canopy and a lower side bay, each with soffit,
  // flashing, planted edge and slender piers actually bearing the eaves.
  const c=canopy(), y=Y+SKYE_DIMS.canopyY;
  slab(m.wood,c.ring,y,.13);
  slab(m.dark,c.ring,y+.13,.21);
  for(const [u,v] of c.cols) pole(m.champ,u,v,floor,y-floor,.105);
  for(let i=1;i<c.outer.length;i++) span(m.warm,c.outer[i-1],c.outer[i],y,.07,.095);
  for(let v=-11;v<=11;v+=1.1){
    const start=-3+Math.sqrt(13.5**2-v*v);
    bar(m.stone,(start+13.38)/2,v,y+.33,13.38-start,.075,.07);
  }
  const b=SKYE_BAR, by=Y+b.eave, uB=(b.u0+b.u1)/2, vB=(b.v0+b.v1)/2;
  bar(teak,uB,b.v0,floor,b.u1-b.u0,by-floor,.22);
  bar(m.wood,uB,b.v1-.75,floor,b.u1-b.u0-.36,1.03,.7);
  bar(m.cream,uB,b.v1-.75,floor+1.02,b.u1-b.u0-.12,.1,.85);
  for(const u of [b.u0+.58,b.u1-.22]) pole(m.champ,u,b.v1,floor,by-floor,.1);
  bar(m.dark,uB,vB,by,b.u1-b.u0+.36,.31,b.v1-b.v0+.46);
  bar(m.warm,uB,b.v1+.19,by-.037,b.u1-b.u0,.08,.07);
  for(let i=0;i<6;i++){
    const u=b.u0+1+i*1.32;
    pole(m.dark,u,b.v1+.16,floor,.68,.08);
    pole(m.cream,u,b.v1+.16,floor+.68,.11,.25);
  }

  // S-shaped planters with integrated benches. Leave a centre break
  // aligned to the pavilion door rather than filling the deck with a grid.
  const vs=loungeV();
  for(const run of [vs.filter(v=>v<-.98),vs.filter(v=>v>.98)]){
    const strip=(a,b)=>[...run.map(v=>[loungeCurve(v)+a,v]),...run.slice().reverse().map(v=>[loungeCurve(v)+b,v])];
    slab(m.cream,strip(-.47,.39),floor-.03,.84);
    slab(m.dark,strip(.35,.9),floor,.44);
    slab(m.stone,strip(.32,.91),floor+.44,.09);
    for(let i=0;i<run.length;i+=2) plant(loungeCurve(run[i]),run[i],floor+.81);
  }
  for(const {u,v,seats} of tables()){
    pole(m.dark,u,v,floor,.53,.083);
    pole(teak,u,v,floor+.52,.067,seats ? .41 : .31);
    pole(m.warm,u,v,floor+.58,.15,.075);
    if(seats) for(const d of [-.77,.77]){
      pole(m.wood,u+d,v,floor,.36,.28);
      pole(m.cream,u+d,v,floor+.36,.11,.28);
      bar(m.wood,u+d*1.28,v,floor+.44,.11,.36,.46);
    }
  }
}
