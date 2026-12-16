import * as THREE from 'three';
import { computeWallAlignedOBB, PLINTH_EMBED_Y } from '../arch/tectonic-kernel.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { getRoadCorridorIntel } from '../road-corridor-intel.js';
import { parkVehicle } from '../../sim/parked-cars.js';

// Public massing and inferred details are distinguished in docs/research/slipi-west.md.
export const MANGGALA_GP_CURATION = {
  w493550878: { n:'GP Plaza Slipi', t:'apartments', st:2, h:90, lv:23, own:true,
    note:'GP Plaza, kantor dan hunian. 23 lantai di atas tanah, tinggi 90 m estimasi CTBUH; 26 lantai total menurut Gapuraprima. Kolam podium dan helipad.' },
};

// The roof is a car deck, not a solar plant. Leave its large middle clear.
// Ramp slots align with the pale strips at the short ends of the deck.
// The spans, floor spacing and circulation below are an architectural inference.
export function buildManggalaGarage(ctx, {fid,ring}, m) {
  const {frame,box,ext}=ctx.LK;
  const {boxCx,boxCz,a,len,wid}=computeWallAlignedOBB(ring);
  const f=frame(boxCx,boxCz,a);
  const put=(mat,g,role)=>ctx.LMK.put(mat,g,fid,{owner:'manggala-north',role});
  const b=(mat,u,v,y,w,d,h,role)=>put(mat,box(f,u,v,y,w,h,d),role);
  const rect=(x0,x1,z0,z1)=>[f.P(x0,z0),f.P(x1,z0),f.P(x1,z1),f.P(x0,z1)];
  // A continuous apron to the native entry stub w974020175. Its end is
  // part of the west building edge in both the legacy and canonical rings.
  const W=len/2-1.04, D=wid/2-.81;
  const outer=rect(-W,W,-D,D);
  const step=3.04, base=.14, H=base+5*step;
  const run=28, rampV=D-3.4;
  const wells=[-rampV,rampV].map(v=>rect(-run/2,run/2,v-2.5,v+2.5).reverse());
  for(let floor=0;floor<=5;floor++){
    const y=base+floor*step;
    put(floor===5?m.terrace:m.slab,ext(floor?[outer,...wells]:[outer],floor?y-.23:PLINTH_EMBED_Y,y),'deck');
    if(floor) {
      // Both rows of spandrels wrap around the corners. The narrow shadow
      // slot is open air; the rail is carried by the fluted pier rhythm.
      for(const s of [-1,1]){
        b(m.cream,0,s*(D-.14),y-.3,W*2,.34,1.15,'fascia');
        b(m.cream,s*(W-.14),0,y-.3,.34,2*D-.61,1.15,'fascia');
        b(m.metal,0,s*(D-.14),y+.85,2*W,.18,.13,'rail');
        b(m.metal,s*(W-.14),0,y+.85,.18,2*D-.46,.13,'rail');
      }
    }
    if(floor===5)break;
    for (const s of [-1,1]) {
      // Tilt in local space. Every opening is cut from the actual slab;
      // a continuous tyre path reaches daylight at each end of the roof.
      const g=new THREE.BoxGeometry(run,.21,5), pos=g.attributes.position;
      for(let i=0;i<pos.count;i++)pos.setY(i,pos.getY(i)+step*(.5+s*pos.getX(i)/run));
      g.computeVertexNormals();
      put(m.slab,g.translate(0,y-.105,s*rampV).rotateY(-a).translate(boxCx,0,boxCz),'ramp');
      b(m.cream,0,s*(rampV-2.64),y+step-.23,run+.28,.3,1.02,'guard');
      b(m.metal,0,s*(rampV-2.64),y+step+.79,run+.28,.15,.14,'rail');
    }
  }
  // Bottom openings are real, not a dark solid block with fake window bands.
  for (const s of [-1,1]) {
    for(let i=0;i<=10;i++){
      const v=(D-.48)*(i/5-1);
      if(s<0 && Math.abs(v-17)<3.6)continue;
      b(m.cream,s*(W-.45),v,PLINTH_EMBED_Y,.73,.72,H-PLINTH_EMBED_Y,'pier');
    }
    for(const u of [-16.4,-8,0,8,16.4]){
      b(m.cream,u,s*(D-.44),PLINTH_EMBED_Y,.64,.67,H-PLINTH_EMBED_Y,'pier');
      b(m.slab,u,s*(D-7.2),PLINTH_EMBED_Y,.55,.55,H-PLINTH_EMBED_Y,'pier');
    }
    for(const u of [-9,9])for(let j=-1;j<2;j++)
      b(m.slab,u,s*(19.8+j*11.5),PLINTH_EMBED_Y,.56,.56,H-PLINTH_EMBED_Y,'pier');
  }
  for(const v of [13.6,20.5])b(m.cream,-W+.42,v,PLINTH_EMBED_Y,1.25,.68,3.28,'portal');
  b(m.paver,-W-1.34,17,PLINTH_EMBED_Y,2.68,6.18,base-PLINTH_EMBED_Y,'threshold');
  registerParcelExclusion(ctx,...f.P(-W-1.34,17),1.35,3.2,a,'manggala-threshold');
  // Covered link and shaded pedestrian return, kept south of the car aisle
  // and west of the open bays. Water abuts the other three faces.
  b(m.paver,-W-5,23.1,PLINTH_EMBED_Y,10,2.55,.34,'walk');
  b(m.paver,-W-9.1,36.375,PLINTH_EMBED_Y,1.8,24,.34,'walk');
  for(const v of [22.1,24.1])for(const u of [-W-.6,-W-5.5,-W-9.25])
    b(m.cream,u,v,.185,.22,.22,2.62,'pier');
  b(m.terrace,-W-5,23.1,2.8,10,2.64,.19,'walk-cover');
  registerParcelExclusion(ctx,...f.P(-W-5,23.1),5,1.32,a,'manggala-walk');
  for(const [u,v] of [[-30,11.8],[-34,10.4],[-29.8,29],[-30,36.2]])
    (ctx.state.EXTRA_TREES||=[]).push([...f.P(u,v),'ketapang_tier',.69,.36,2,.09]);
  // Retain clear turning space at both ramp ends and the open centre.
  for(const s of [-1,1]){
    for(let i=0;i<=22;i++)
      b(m.paper,s*(W-3.37),(i-11)*2.67,H,4.88,.10,.031,'mark');
    for(const i of s<0?[1,6,10,15,17]:[3,7,11,14,15,16,18,19,20,21])
      parkVehicle(ctx,...f.P(s*(W-3.36),(i-10.5)*2.67),f.ry+(s<0?Math.PI:0),H);
  }
}

// GP Plaza's OSM perimeter includes the curved entrance and pool wing.
// Extruding every vertex to tower height turns both into full-height shafts.
export function buildGpPlaza(ctx,{fid,ring},m) {
  const {frame,box,cyl,ext,edges,safeInset,hollowParapet}=ctx.LK;
  // Both maps start the ring at different vertices. Use the east-most
  // point of the porch and the long wall of the north wing, not PCA.
  const east=ring.reduce((a,b)=>a[0]>b[0]?a:b);
  const north=edges(ring,19).filter(e=>Math.abs(e.fr.u[0])<.57&&Math.abs(e.fr.u[0])>.46).sort((a,b)=>b.l-a.l)[0];
  const angle=north?Math.atan(-north.fr.u[0]/north.fr.u[1]):-Math.PI/6;
  const f=frame(east[0]-38,east[1]-3,angle);
  const put=(mat,g,role)=>ctx.LMK.put(mat,g,fid,{owner:'gp-plaza',role});
  const b=(mat,u,v,y,w,d,h,role)=>put(mat,box(f,u,v,y,w,h,d),role);
  const poly=pts=>pts.map(([u,v])=>f.P(u,v));
  const podium=poly([[-13.6,-3.4],[-13.8,-24.9],[-17.8,-29.6],[-20,-36],[-18.8,-41.8],
    [-15.6,-45],[-10.6,-44],[-7.5,-39.4],[-6.8,-22.8],[4.2,-22.9],[4.3,-1.9],
    [10.8,-1.9],[15.9,-.6],[20.3,1.8],[23.9,5.4],[26.1,10],[26.5,15.5],[25.5,20],
    [22.5,23.8],[17.7,26.1],[12.2,26.3],[7.5,23.9],[4.6,20.1],[.3,24.9],[-3.6,25.7],
    [-7.3,22.9],[-8.9,18.3],[-19.35,26.3],[-32.6,13.3]]);
  const top=15.6;
  put(m.stone,ext([podium],PLINTH_EMBED_Y,.24),'plinth');
  put(m.glass,ext([safeInset(podium,.67)],.24,top-.24),'podium-glazing');
  for(const y of [4.97,8.61,12.02]) put(m.blue,ext([safeInset(podium,.09)],y,y+.29),'spandrel');
  put(m.paver,ext([podium],top-.29,top),'terrace');
  for(const e of edges(podium)){
    const n=Math.max(1,Math.round(e.l/2.66));
    for(let j=0;j<n;j++)
      put(m.silver,box(e.fr,e.l*(j+.5)/n,.47,.24,.105,top-.52,.46),'podium-mullion');
  }
  // Cove's photograph looks NW along the pool towards Graha Vivere.
  // Its rounded end is on the podium, next to the recessed upper storey.
  const pool=poly([[-8.25,-27],[-8.65,-39],[-10.6,-42.5],[-13.9,-43.4],[-16.6,-42],
    [-18.12,-38.3],[-17.86,-34.6],[-16.5,-31.8],[-13.2,-28],[-12.35,-24.4],[-10.8,-23.3],[-9,-24]]);
  put(m.stone,ext([pool],top,top+.15),'pool-edge');
  put(m.water,ext([safeInset(pool,.24)],top+.15,top+.22),'pool');
  put(m.white,hollowParapet(podium,top-.04,top+.62,0,.23),'terrace-edge');
  for(const [u,v] of [[-11.8,-43.6],[-15.5,-43.6],[-18.4,-39.3],[-18.9,-35.6],[-16.9,-30.9],
    [-7.7,-34],[-7.7,-30],[16,23],[20,20],[22,16],[22.8,10]]) {
    b(m.stone,u,v,top,1.12,1.28,.46,'planter');
    b(m.leaf,u,v,top+.46,1.04,1.21,.54,'planting');
  }
  for(const [u,v] of [[14,23],[20.1,17],[21,11.3]])
    (ctx.state.EXTRA_TREES||=[]).push([...f.P(u,v),'palem',.68,.38,2,top]);

  // Open transfer level, blue curtain wall, deep vertical loggias and
  // staggered white spandrel panels on the angled residential fronts.
  const tower=poly([[-12.75,-21.4],[3.56,-21.4],[3.56,-.86],[10.3,.4],[11.3,7],[6.2,15],
    [-8.25,16.9],[-19.4,25],[-31.1,13.3],[-12.75,-2.6]]);
  const y0=19.2, crown=87.65;
  put(m.dark,ext([safeInset(tower,2.6)],top,y0),'transfer-glazing');
  put(m.white,ext([tower],y0-.27,y0+.1),'transfer-slab');
  put(m.glass,ext([safeInset(tower,.52)],y0+.1,crown),'tower');
  const pitch=(crown-y0)/18;
  for(const [i,e] of edges(tower).entries()) {
    const n=Math.max(2,Math.round(e.l/3.08)), step=e.l/n;
    const bay=(mat,u,depth,y,w,h,d,role)=>put(mat,box(e.fr,u,depth,y,w,h,d),role);
    for(let k=0;k<n;k++){
      const x=(k+.5)*step;
      if(k%2===0)bay(m.white,x,.96,top,.72,y0-top,.72,'stilt');
      bay(m.silver,x-step*.5,.28,y0,.14,crown-y0,.57,'mullion');
      if(i===0&&k===0) {
        bay(m.white,x,.2,y0,step,crown-y0+.65,.77,'end-wall');
      } else if(e.l>11&&i!==7&&i!==0&&(k===1||k===n-2)) {
        bay(m.dark,x,.39,y0,step-.24,crown-y0,.34,'loggia');
        for(let j=0;j<18;j++){
          const y=y0+j*pitch;
          bay(m.silver,x,.015,y,step-.12,.22,.56,'balcony');
          if(!ctx.CFG?.mobileLite)bay(m.smoke,x,-.17,y+.22,step-.18,.86,.1,'balustrade');
        }
      } else if(i===1||i===5||i===8) {
        for(let j=0;j<18;j++)if((k*5+j*3+i)%7<3)
          bay(m.white,x,.37,y0+j*pitch+.22,step-.23,.44,.32,'panel');
      }
    }
  }
  put(m.slate,ext([tower],crown-.22,crown+.05),'roof');
  put(m.silver,hollowParapet(tower,crown,crown+.78,0,.34),'coping');
  // An octagonal crown sits above the elbow, not above the pool.
  const pivot=f.P(-3.8,5.9);
  put(m.stone,cyl(...pivot,crown+.05,1.79,8.81,8.81,8),'crown');
  put(m.white,cyl(...pivot,89.49,.26,10.4,10.4,8),'pad-rim');
  put(m.green,cyl(...pivot,89.75,.2,10.01,10.01,8),'pad');
  put(m.white,new THREE.RingGeometry(5.5,5.83,36).rotateX(-Math.PI/2)
    .translate(pivot[0],89.988,pivot[1]),'paint');
  for(const u of [-5.21,-2.39])b(m.white,u,5.9,89.95,.58,4.26,.05,'paint');
  b(m.white,-3.8,5.9,89.95,2.24,.63,.05,'paint');
  // A curved porte-cochere over w1211611881; its piers remain on the
  // inside of the drop-off, clear of the existing drivable OSM lane.
  const arc=(r,a,b,n)=>Array.from({length:n+1},(_,i)=>{
    const t=a+(b-a)*i/n;return [14.7+r*Math.cos(t),14+r*Math.sin(t)];
  });
  const arcBand=(r,R)=>poly([...arc(R,-.59,1.31,18),...arc(r,1.31,-.59,18)]);
  put(m.stone,ext([arcBand(9.6,20.26)],4.49,4.86),'porch');
  put(m.silver,ext([arcBand(19.87,20.29)],4.86,5.12),'porch-trim');
  put(m.white,ext([arcBand(11.6,20.28)],4.29,4.5),'soffit');
  const paving=poly([[12,-1.44],[19,.13],[25,2.71],[30.45,7.12],[29.8,15],[28.8,23],
    [25.7,29.4],[19,31.35],[4,31.9],[-6.5,31.92],[-12,29],[-14,25.4],[-6,12]]);
  put(m.paver,ext([paving],PLINTH_EMBED_Y,.18),'walk');
  for(const [u,v] of arc(13.65,-.4,1.22,4))
    put(m.silver,cyl(...f.P(u,v),.16,4.15,.39,.45,10),'column');
  registerParcelExclusion(ctx,...f.P(25,16),4.2,11.8,f.a,'gp-porch');
  registerParcelExclusion(ctx,...f.P(8,28.5),13.5,3.1,f.a,'gp-walk');
  // No fill over the mapped drop-off or its two street connections.
  for(const [u,v,w,d] of GP_BEDS) {
    b(m.stone,u,v,PLINTH_EMBED_Y,w,d,.47,'bed');
    b(m.leaf,u,v,.32,w-.38,d-.38,.12,'garden');
    (ctx.state.EXTRA_TREES||=[]).push([...f.P(u,v),v<0?'ketapang_tier':'palem',.8,.54,2,.44]);
    registerParcelExclusion(ctx,...f.P(u,v),w/2,d/2,f.a,'gp-garden');
  }
  plantSlipiEdge(ctx,f);
}

const GP_BEDS=[[40,21,5.4,13.8],[20,-9,12,7.8],[-7,28.5,4.4,2.4]];

// The south side of the drive opens onto a planted, unbuilt strip, not
// another floor plate or overflow parking. Cluster taller trees near the
// avenue; leave the lower scrub visible between them and the service road.
function plantSlipiEdge(ctx,frame){
  const roads=getRoadCorridorIntel(ctx);
  if(!roads)return;
  const trees=ctx.state.EXTRA_TREES||=[], shrubs=[];
  const inside=(x,z,d)=>!roads.isOnGroundCarriageway(x,z,d,{driveOnly:false})&&
    !ctx.inBld?.(x,z,d)&&!ctx.onWater?.(x,z);
  const locations=[
    [-3107,2157,4],[-3094,2159,5],[-3082,2151,5],[-3072,2146,4],
    [-3064,2158,5],[-3058,2170,6],[-3076,2174,5],[-3095,2176,5],
    [-3110,2185,6],[-3090,2196,5],[-3069,2192,5],[-3052,2184,5],
    [-3041,2199,6],[-3055,2205,5],[-3070,2214,6],[-3038,2215,5],
  ];
  const species=['ketapang','mahoni','semak_tropis','ketapang_tier','angsana'];
  for(const [i,[x,z,r]] of locations.entries()){
    for(let j=0;j<3;j++){
      const a=i*1.97+2.094*j;
      const px=x+r*Math.cos(a), pz=z+r*Math.sin(a);
      if(!inside(px,pz,4.8))continue;
      trees.push([px,pz,species[(2*i+j)%species.length],.81+.081*((i+j)%4),1.1,2,.08]);
    }
    for(let k=0;k<7;k++){
      const a=k*2.39+i*.85,d=r*(.33+.13*k);
      const px=x+d*Math.cos(a),pz=z+d*Math.sin(a);
      if(inside(px,pz,2.6))
        shrubs.push([px,.08,pz,a,2.42+.26*(k%4),1.36+.12*(i%4),2.3,.095,.32+.041*(k%5),.12,'shrub']);
    }
  }
  // Denser, clipped planting around the existing two drive mouths.
  for(const [u,v,w,d] of GP_BEDS)for(const s of [-1,1])for(const t of [-1,1]){
    const [x,z]=frame.P(u+s*w*.25,v+t*d*.26);
    shrubs.push([x,.44,z,frame.ry,Math.min(2.5,w*.37),.82,Math.min(2.5,d*.37),.16,.46,.14,'shrubPucuk']);
  }
  if(ctx.streetStreamer?.enqueueShrubs)ctx.streetStreamer.enqueueShrubs('gp:verge',shrubs);
  else globalThis.window?.__EXTRA_SHRUBS?.push(...shrubs);
}
