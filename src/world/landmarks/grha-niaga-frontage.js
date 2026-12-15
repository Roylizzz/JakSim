import { getRoadCorridorIntel } from '../road-corridor-intel.js';
import { PLINTH_EMBED_Y, pointInRing } from '../arch/tectonic-kernel.js';
import { put3DText } from './text-3d.js';
import { submitScbdPlanting } from './scbd-planting-batch.js';
import { parkVehicle } from '../../sim/parked-cars.js';

export const GRHA_NIAGA_ID='w122152146';
// Six occupied levels, not a four-storey ribbon extruded from the OSM
// 3.5-m proxy. Permit level heights are unknown; this is a fitted profile.
export const GRHA_NIAGA_TOP=21.4;
const EAST_LANE='w1064237921';
const PAD_Y=.26;

export function buildGrhaNiagaFrontage(ctx, fid, raw, m) {
  const LK=ctx.LK, {frame,edges,box,ext,tris,quad,hollowParapet,safeInset}=LK;
  const put=(mat,g,role)=>ctx.LMK.put(mat,g,fid,{owner:GRHA_NIAGA_ID,role});
  const set=(mat,f,u,v,y,w,h,d,role)=>put(mat,box(f,u,v,y,w,h,d),role);
  // Actual driveway w1064237919 hugs the chamfer. Clip the two protruding
  // survey nodes back on that short leg, not the recessed or rear wings.
  const clipped=raw.map(([x,z])=>z>=1488&&z<=1513.1&&x>-1288.25?[-1288.25,z]:[x,z]);
  const shell=clipped.filter(([x,z],i)=>{const [px,pz]=clipped[(i+clipped.length-1)%clipped.length];return x!==px||z!==pz;});
  const facade=edges(shell,.3);
  const doorway=facade.filter(e=>e.l>28).filter(e=>e.n[0]>.93&&e.fr.cz>1507).sort((a,b)=>b.l-a.l)[0];
  if(!doorway) return 0;
  const apronFace=frame(...doorway.fr.P(doorway.l*.53,0),doorway.fr.a+Math.PI);
  const slab=(mat,shape,y,h,role)=>put(mat,ext([shape],y,h),role);
  const wall=20.43;
  slab(m.stone,shell,PLINTH_EMBED_Y,.57,'plinth');
  slab(m.dark,safeInset(shell,.38),.57,wall,'interior');
  const annex=(e)=>e.a[0]<-1316.3&&e.b[0]<-1316.3&&(e.a[0]<-1330||e.b[0]<-1330);
  const panel=(mat,g,u,v,y,w,h,role)=>{
    const a=(i,j)=>g.P3(u+i*w/2,v,y+j*h);
    put(mat,tris(quad(a(-1,0),a(1,0),a(1,1),a(-1,1))),role);
  };
  for(const e of facade){
    // Inset glazing, horizontal ACP spandrels and a taller lobby ground
    // floor. On the non-entrance rear wing reduce glass toward the alley.
    const g=frame(...e.fr.P(e.l/2,0),e.fr.a+Math.PI);
    const n=Math.max(1,Math.round(e.l/3.05));
    const pitch=e.l/n;
    for(let i=0;i<n;i++){
      const u=-e.l/2+(i+.5)*pitch, wide=Math.max(.09,pitch-.23);
      const base=.56,isDoor=e===doorway&&Math.abs(u-doorway.l*(.5-.53))<2.25;
      if(!isDoor)panel(annex(e)?m.cream:m.glass,g,u,-.092,base,wide,3.85,'ground-panel');
      else panel(m.glass,g,u,-.149,base,wide,3.30,'lobby-glass');
      for(let fl=0;fl<5;fl++){
        const h=4.65+fl*3.14;
        panel(annex(e)?m.cream:m.glass,g,u,-.031,h+.56,wide,2.20,'upper-panel');
      }
      set(m.metal,g,u-pitch/2+.054,-.075,base,.103,19.72,.092,'mullion');
    }
    for(const y of [4.42,7.58,10.72,13.86,17.0,20.13])
      set(m.cream,g,0,-.03,y,e.l-.018,.27,.19,'floor-edge');
  }
  slab(m.roof,safeInset(shell,.12),wall-.17,wall,'roof');
  put(m.cream,hollowParapet(shell,wall-.045,GRHA_NIAGA_TOP,0,.23),'parapet');

  const road=getRoadCorridorIntel(ctx);
  if(!road?.getRoad(EAST_LANE))return 0;
  const occupied=(x,z)=>ctx.OCC?.some(r=>r!==raw&&pointInRing(x,z,r))??false;
  const room=(x,z,min=.16)=>!pointInRing(x,z,shell)&&!occupied(x,z)&&
    road.minGroundEdgeClearance(x,z,{maxDist:12})>=min;
  const fit=(f,u0,u1,v0,v1,min=.16)=>[u0,(u0+u1)/2,u1].every(u=>[v0,(v0+v1)/2,v1].every(v=>room(...f.P(u,v),min)));
  const rect=(f,u0,u1,v0,v1)=>[f.P(u0,v0),f.P(u1,v0),f.P(u1,v1),f.P(u0,v1)];
  const plants=[];
  // Entrance on the apartment-facing east side. The one-way existing
  // service lane is kept, and the door court terminates at its walk.
  const f=apronFace;
  let end=.45;
  while(end<8&&fit(f,-2.2,2.2,.12,end))end+=.12;
  end-=.14;
  if(end>1.05){
    slab(m.paving,rect(f,-2.2,2.2,.11,end),-.06,PAD_Y,'arrival');
    const face=(u,v,y)=>f.P3(u,v,y);
    put(m.cream,tris(quad(face(1.14,.15,.57),face(-1.14,.15,.57),face(-1.14,end,PAD_Y+.013),face(1.14,end,PAD_Y+.013))),'lobby-walk');
    set(m.dark,f,0,1.0,3.67,4.92,.27,2.12,'entrance-canopy');
    set(m.metal,f,0,2.00,3.57,4.97,.17,.19,'canopy-edge');
    for(const u of [-2.14,2.14])set(m.metal,f,u,1.65,PAD_Y,.14,3.42,.14,'canopy-post');
    const [sx,sz]=f.P(0,2.14);
    put3DText({put:(mat,g)=>put(mat,g,'lobby-sign')},m.cream,'GRHA NIAGA THAMRIN',sx,3.81,sz,...f.v,.24,.043,fid,.08,.015);
    const [jx,jz]=f.P(-2.18,.205);
    put3DText({put:(mat,g)=>put(mat,g,'directory')},m.cream,'JAKARTA CREATIVE HUB',jx,1.45,jz,...f.v,.107,.019,fid,.075,.007);
    for(const u of [-3.32,3.32])if(fit(f,u-.57,u+.57,.62,2.70,.55)){
      set(m.cream,f,u,1.67,-.07,1.14,.75,2.08,'plant-edge');
      set(m.soil,f,u,1.67,.67,1.00,.07,1.95,'plant-soil');
      for(const v of [1.03,1.67,2.32]){
        const [x,z]=f.P(u,v); plants.push([x,.75,z,f.a+v,.53,.65,.54,.19,.40,.17,'shrubPucuk']);
      }
    }
  }
  // Mark only small, supported bays on the aerial's gray north court;
  // decorative asphalt/cars no longer spill across this block.
  const court=frame(-1302.3,1445.4,.02), bayY=.105;
  let bays=0;
  for(const u of [-8.1,-5.45,-2.8,-.15,2.5,5.15,7.80]){
    if(!fit(court,u-1.325,u+1.325,-2.8,2.8,.60))continue;
    slab(m.asphalt,rect(court,u-1.30,u+1.30,-2.8,2.76),-.04,bayY,'parking-ground');
    for(const a of [-1,1])set(m.cream,court,u+a*1.23,0,bayY+.012,.054,.018,4.9,'bay-mark');
    set(m.stone,court,u,-2.25,bayY,1.66,.115,.17,'wheel-stop');
    if((bays&1)===1){const [x,z]=court.P(u,.07); parkVehicle(ctx,x,z,court.ry,bayY,'car');}
    bays++;
  }
  if(plants.length)submitScbdPlanting(ctx,'grha-niaga-entrance',plants);
  return bays;
}
