import { getRoadCorridorIntel } from '../road-corridor-intel.js';
import { parkVehicle } from '../../sim/parked-cars.js';
import { isPaninLot, paninRows, paninStalls } from '../streetscape/panin-plan.js';

// Separate strips for the two drop-offs, back court, street edge and green
// pockets between the forks of w458019722/769. Not a park across the asphalt.
// [x,z, dx,dz, desired width, canopy spacing, species; 0=low understorey only]
export const PANIN_BEDS=[
  [-3136.5,4987.65,24,-3,3.3,8,11],[-3150.2,4985.9,10,.8,2.2,8,6],
  [-3137.2,4965.9,18,-3.18,1.8,8,3],[-3133.8,4959.25,17,-3.4,1.68,7,6],
  [-3133.6,4937.53,9,1.27,1.72,7,3],[-3097.4,4945.22,6.4,-1.3,1.6,8,0],
  [-3103.6,4969.55,8,-5.65,2.0,8,11],
  [-3084,4964.95,35,-26.6,3.8,8,11],[-3047.62,4937,12,-9.3,3.1,8,6],
  [-3075,4962.5,40.1,-34.3,1.87,7,3],
  [-3056.7,4919.98,8.5,-4.8,1.6,9,3],
  [-3027.6,4917.5,17.28,-13.45,4.2,7,11],[-3008,4907.6,7.66,-6.07,2.1,8,3],
  [-3013.13,4900.52,7.1,-5.2,1.6,8,6],
  [-2999.54,4892.49,10.69,-7.73,2.85,7,11],[-2978.7,4877.35,8,-6.32,2.71,7,3],
  [-2976,4857.3,-15.3,-20.87,2.65,7,11],[-2973.63,4852.0,-13.29,-17.2,2.25,8,3],
  [-3127.4,4888.4,1.25,-22.52,1.74,8,3],[-3114,4854.75,21,-4,1.7,7,3],
  [-3061.5,4888.1,4.6,5.2,2.4,7,11],[-3067,4865,10,-7,1.65,8,0],
  [-3053,4878.8,5.24,6,2.25,7,11],[-3012.6,4834,-14.88,-20.1,2,7,0],
];

export function paninForecourts(ctx,m,fid){
  const {LMK,LK:{box,cyl,frame},REC,pts2,inRing}=ctx;
  const put=(mat,g)=>LMK.put(mat,g,fid);
  if(!REC?.a || !pts2) return;
  const lots=[];
  for(const lot of REC.a)if(isPaninLot(lot.id)&&lot.t==='pa') lots[lot.id==='w119911970'?0:1]=pts2(lot.r[0]);
  const roads=getRoadCorridorIntel(ctx);
  const clear=(x,z,pad)=>!roads?.isOnGroundCarriageway(x,z,pad,{driveOnly:false}) &&
    !ctx.inBld?.(x,z,pad) && !ctx.onWater?.(x,z);
  const trees=(ctx.state.EXTRA_TREES ||= []);
  const shrubs=typeof window!=='undefined' ? (window.__EXTRA_SHRUBS ||= []) : [];
  const shrub=(f,u,v,y,k)=>{const [x,z]=f.P(u,v); shrubs.push([x,y,z,-f.a,1.65,.73,1.15,.13+.02*(k%3),.41+.04*(k%4),.14,'shrub']);};
  const bays=[];
  for(const r of paninRows){
    const {lot,tx,tz,n,step,depth,kind}=r;
    if(!lots[lot])continue;
    const f=frame(r.x,r.z,Math.atan2(tz,tx)), bike=kind==='moto', ev=kind==='ev';
    for(let i=0;i<n;i++){
      const u=i*step,[x,z]=f.P(u,0);
      if(roads?.findGroundRoadAtFootprint(x,z,tx,tz,step/2,depth/2,.06))continue;
      if(![-.499,.499].every(a=>[-.5,.5].every(b=>{
        const p=f.P(u+step*a,depth*b);
        return inRing(...p,lots[lot]) && !ctx.inBld?.(...p,.08);
      })))continue;
      put(ev?m.turf:m.stone,box(f,u,0,.08,step-.024,.18,depth));
      put(m.white,box(f,u-step*.466,0,.255,bike?.066:.096,.025,depth-.14));
      if(!bike) put(m.acp,box(f,u,-2.10,.257,1.48,.14,.21));
      if(ev){
        put(m.paving,box(f,u,-2.94,.04,step-.05,.29,.91));
        put(m.white,box(f,u,-2.97,.30,.87,1.82,.53));
        put(m.green,box(f,u,-2.695,.32,.86,.53,.09));
        put(m.ink,box(f,u,-2.69,1.36,.485,.36,.08));
        put(m.rail,cyl(...f.P(u+.79,-2.72),.26,1,.093,.093,8));
        put(m.yellow,cyl(...f.P(u+.79,-2.72),.92,.20,.103,.103,8));
        shrub(f,u,-3.59,.26,i);
      }
      const h=(Math.imul(Math.round(x*10),73856093)^Math.imul(Math.round(z*10),19349663))>>>0;
      if(h%100<(ctx.CFG?.mobileLite?31:bike?72:56)) {
        parkVehicle(ctx,x,z,-f.a+Math.PI*.5+((h&1)&&!ev?Math.PI:0),.26,bike?'moto':'car',bike?[.10,.13,.14]:null);
      }
      bays.push([x,z]);
    }
  }

  // Plant in short steps so an aisle or drive mouth cuts the bed itself, not
  // just its trees. Intervening grass remains visible beneath the canopy.
  const beds=[];
  for (const [x,z,dx,dz,w,spacing,sp] of PANIN_BEDS){
    const f=frame(x,z,Math.atan2(dz,dx)), n=Math.round(Math.hypot(dx,dz)/1.66);
    let prev=-spacing;
    for(let i=0;i<n;i++){
      const u=(i+.5)*1.66,[px,pz]=f.P(u,0), pad=Math.hypot(w/2,.83);
      if(!clear(px,pz,pad+.08) || paninStalls(px,pz,pad)) continue;
      put(m.paving,box(f,u,0,-.15,1.66,.48,w));
      put(m.lawn,box(f,u,0,.314,1.65,.085,w-.25));
      beds.push([px,pz]);
      if(sp && u-prev>=spacing && clear(px,pz,2.4) && !paninStalls(px,pz,2.1)){
        trees.push([px,pz,sp,.84+.04*(i%4),u*.441,2,.39]);
        prev=u;
      }
      shrub(f,u,w*.5-.73,.43,i);
      if(w>3.2 && !(i%2))shrub(f,u,-w*.5+.72,.43,i+3);
    }
  }

  // Walk connections lead to the mapped Sudirman footway w458033712, not
  // the parallel cycleway or the busway. The road owns the crossing surface.
  const link=(x,z,xx,zz,width,top=.268)=>{
    const d=Math.hypot(xx-x,zz-z), f=frame(x,z,Math.atan2(zz-z,xx-x));
    put(m.paving,box(f,d/2,0,-.15,d,top+.15,width));
    put(m.tactile,box(f,d/2,0,top-.01,d,.029,.28));
    for(let u=2;u<d-1;u+=3.18)put(m.roof,box(f,u,0,top-.015,.062,.023,width));
  };
  link(-2989.50,4868,-2976.3,4885.45,3.78);
  link(-3019.6,4901.93,-3011.18,4913.1,2.52);
  link(-3104.25,4930.25,-3105.46,4942.30,3.68);
  link(-3105.46,4942.30,-3085.34,4980.22,2.74,.272);
  link(-3112.4,4868.04,-3086.7,4862.45,1.85);
  link(-3086.7,4862.45,-3074.35,4852.05,1.87,.274);
  const post=(x,z)=>{
    put(m.rail,cyl(x,z,-.15,1.09,.12,.105,8));
    put(m.acp,cyl(x,z,.68,.125,.124,.124,8));
  };
  for (const [x,z,dx,dz] of [[-2977.77,4884.12,7,-5],[-3012.27,4911.56,10,-7.5],[-3086.36,4977.97,8,-7]]){
    const f=frame(x,z,Math.atan2(dz,dx));
    for(const u of [-2.2,-.82,.82,2.2])if(clear(...f.P(u,0),.19))post(...f.P(u,0));
  }
  return {bays,beds};
}

