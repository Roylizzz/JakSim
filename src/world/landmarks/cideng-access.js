import { parkVehicle } from '../../sim/parked-cars.js';
import { pointInRing } from '../arch/tectonic-kernel.js';
import { petojoPlanting } from './petojo-planting.js';
import { put3DText } from './text-3d.js';

/* Geometry and confidence: docs/research/cideng-access.md.
 * A single frame follows Kyai Caringin: u east, v south. The east-west
 * service aisle, Siantar and the rear block each have a different bearing. */
export const tarakanFrame = LK => LK.frame(-1903,-1327,-.1406);

function court(ctx,f,fid,ring,owner) {
  const {box,ext,quad,tris}=ctx.LK;
  const {LMK,matAndesite:stone,matWhiteClean:white,matDarkCharc:dark}=ctx;
  const foliage=petojoPlanting(ctx,owner,(x,z)=>pointInRing(x,z,ring));
  const put=(m,g)=>LMK.put(m,g,fid);
  const tile=(m,...args)=>put(m,box(f,...args));
  const poly=(m,pts,y,h)=>put(m,ext([pts.map(p=>f.P(...p))],y,y+h));
  const label=(text,m,u,v,y,face,h,depth=.1)=>{
    const [x,z]=f.P(u,v);
    put3DText(LMK,m,text,x,y,z,face*f.v[0],face*f.v[1],h,depth,fid,.09,depth*.32);
  };
  const door=(u,v,w,face,glass,y=.24)=>{
    tile(dark,u,v,y,w+.52,3.68,.54);
    tile(glass,u,v+face*.3,y,w,3.36,.17);
    for (const du of [-.5,-.19,0,.19,.5])
      tile(white,u+du*w,v+face*.41,y,du===0 ? .065 : .13,3.42,.13);
    tile(white,u,v+face*.4,y+2.53,w,.11,.16);
  };
  const bed=(u,v,w,d,y,species=null,scale=.57)=>{
    tile(stone,u,v,y,w,.39,d);
    tile(dark,u,v,y+.39,w-.22,.04,d-.22);
    const n=Math.max(1,Math.floor(Math.max(w,d)/1.05));
    for(let k=0;k<n;k++){
      const t=(k+.5)/n-.5;
      foliage.shrub(f.P(u+(w>=d?t*w:0),v+(d>w?t*d:0)),y+.43,.77,.6,
        k%6===4?'shrubBloom':'shrubPucuk');
    }
    if(species) foliage.tree(f.P(u,v),y+.43,species,scale);
  };
  const kerb=(u0,u1,v,accent)=>{
    const n=Math.ceil((u1-u0)/1.43), step=(u1-u0)/n;
    for(let i=0;i<n;i++) tile(i%2?dark:accent,u0+(i+.5)*step,v,.09,step,.22,.26);
  };
  // Free approach through the canopy: neither door stile nor chair
  // projects down the centre of the step-free strip.
  const ramp=(u,w,v0,v1,y0,y1)=>{
    const a=f.P3(u-w/2,v0,y0), b=f.P3(u+w/2,v0,y0);
    const c=f.P3(u+w/2,v1,y1), d=f.P3(u-w/2,v1,y1);
    put(stone,tris([...quad(a,b,c,d),...quad(a,d,f.P3(u-w/2,v1,.04),f.P3(u-w/2,v0,.04)),
      ...quad(c,b,f.P3(u+w/2,v0,.04),f.P3(u+w/2,v1,.04))],true));
  };
  const seat=(u,v,y)=>{
    for(const k of [-1,1]) tile(dark,u+.84*k,v,y,.14,.37,.48);
    for(const k of [-1,0,1]) tile(ctx.woodLM,u,v+.16*k,y+.37,2.25,.12,.14);
  };
  const rail=(u0,u1,v)=>{
    const n=Math.ceil((u1-u0)/3.6),step=(u1-u0)/n;
    tile(stone,(u0+u1)/2,v,.05,u1-u0,.63,.47);
    tile(dark,(u0+u1)/2,v,.68,u1-u0,.095,.53);
    tile(dark,(u0+u1)/2,v,1.34,u1-u0,.105,.16);
    for(let i=0;i<=n;i++){
      const u=u0+i*step;
      tile(white,u,v,.07,.38,1.46,.56);
      if (i<n) for(let j=1;j<7;j++) tile(dark,u+j*step/7,v,.77,.072,.57,.09);
    }
  };
  return {put,tile,poly,label,door,bed,kerb,ramp,seat,rail,finish:foliage.flush};
}

// w1146935460 continues between w1146935461 and w803242001. Cut the
// actual podium, including its east return, rather than hiding the road.
export function tarakanPodium(ctx,fid,ring,tileMat) {
  const {frame,ext,rect,box}=ctx.LK;
  const f=tarakanFrame(ctx.LK);
  const lane=frame(-1940.5,-1325.5,Math.atan2(-12.5,77));
  const side=([x,z])=>(x-lane.cx)*lane.v[0]+(z-lane.cz)*lane.v[1];
  const put=(mat,g)=>ctx.LMK.put(mat,g,fid);
  function plinth(outline,y,top) {
    put(tileMat,ext([outline],4.84,top));
    for(const s of [-1,1]) {
      const half=[];
      for(let i=0;i<outline.length;i++) {
        const p=outline[i],q=outline[(i+1)%outline.length];
        const a=side(p)*s-2.34,b=side(q)*s-2.34;
        if(a>=0) half.push(p);
        if((a>=0)!==(b>=0)) {
          const t=a/(a-b);
          half.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]);
        }
      }
      if(half.length>=3) put(tileMat,ext([half],y,4.84));
    }
  }
  plinth(ring,0,15.2);
  // The original wing intersected the podium across 12m of facade. Only
  // its uncovered ground-level extension needs a separate wall.
  plinth(rect(f,15.75,40.47,-21.5,-9.27),.19,15.18);
  put(tileMat,box(f,25.5,-5.5,15.16,30,7.04,32));
  put(ctx.matAndesite,box(f,-6,6,15.19,53.8,2.83,25.8));
  for (const u of [1.85,76.1]) {
    put(ctx.matAndesite,box(lane,u,0,4.52,1.15,.34,4.91));
    for(const s of [-1,1]) put(ctx.spbuYel,box(lane,u,s*2.3,.1,1.16,.54,.15));
  }
}

export function tarakanArrival(ctx,fid,ring,{glass,red,sage}) {
  const f=tarakanFrame(ctx.LK);
  const {tile,poly,door,bed,kerb,ramp,seat,rail,label,finish}=court(ctx,f,fid,ring,'cideng-tarakan');
  const {matWhiteClean:white,matDarkCharc:dark,matAndesite:stone,spbuYel:yellow,spbuBlu:blue}=ctx;

  // South of the service lane: one continuous foot strip, split at the
  // two drive-in ramps. The boarding strip faces the actual north doors.
  poly(stone,[[-37,-23],[-37,-27.63],[-33,-27.77],[-12,-27.77],
    [-12,-26.1],[-8,-26.1],[-8,-28.09],[6.6,-28.09],[6.6,-25.13],
    [15.8,-25.13],[15.8,-23]],.03,.21);
  poly(stone,[[15.8,-21.46],[15.8,-25.13],[19,-25.13],[19,-24.7],
    [23,-24.7],[23,-25.13],[38.9,-25.13],[38.9,-21.46]],.03,.21);
  ramp(-10,4,-26.1,-28.63,.24,.107);
  ramp(21,4,-24.7,-27.66,.24,.107);
  door(-10,-23.66,8.6,-1,glass);
  door(21,-22.14,7.6,-1,glass);
  // Main lobby, deep brise soleil and emergency loading canopy.
  for (const [u,v,w,d,y] of [[-10,-25.94,16.6,5.68,5.18],[21,-24.8,14.6,6.2,4.97]]) {
    tile(white,u,v,y,w,.52,d);
    tile(glass,u,v,y+.52,w-.85,.17,d-.76);
    for (let i=-4;i<=4;i++) tile(stone,u+i*w*.107,v,y-.23,.18,.24,d-.17);
    for (const s of [-1,1]) tile(stone,u+s*(w*.388),v-d*.29,.19,.37,y-.17,.42);
  }
  tile(red,21,-27.91,4.93,14.64,1.08,.29);
  label('IGD 24 JAM',white,21,-28.08,5.04,-1,.8,.14);
  for(const u of [-13.35,-6.65,17.65,24.35]) {
    const v=u<0?-27.54:-24.58;
    tile(stone,u,v,.24,.24,.8,.24);
    tile(yellow,u,v,.83,.26,.11,.26);
  }
  seat(-20.7,-24.15,.24);
  seat(-3.2,-24.15,.24);
  bed(-34.6,-26,3.67,2.14,.24);
  bed(2.94,-26.77,5.7,1.82,.24);
  // Small glazed reception booth west of the lobby, clear of the gate.
  tile(white,-28.22,-26.26,.24,3.58,1.05,2.66);
  tile(glass,-28.22,-26.26,1.29,3.45,1.58,2.53);
  for (const s of [-1,1]) for (const t of [-1,1])
    tile(white,-28.22+1.7*s,-26.26+1.24*t,1.29,.16,1.6,.16);
  tile(sage,-28.22,-26.26,2.87,4.08,.39,3.22);
  kerb(-32.44,-25.52,-27.86,yellow);
  kerb(-6.1,5.7,-28.14,yellow);
  // The former three perpendicular vans occupied w674366437. Two parallel
  // 6.4 x 2.95 m shoulders leave both the one-way lane and the IGD axis free.
  for(const u of [10.51,30.00]) {
    tile(ctx.matCoolGrey,u,-26.64,.04,6.4,.11,2.95);
    for(const s of [-1,1]) tile(white,u+3.15*s,-26.64,.15,.1,.024,2.95);
    parkVehicle(ctx,...f.P(u,-26.64),f.ry+Math.PI,.15,'ambulance');
  }
  // North: physical stone piers and open ironwork, preserving both
  // diagonals w1486173080/81 and the existing DX.stop at (-35.2,-36.8).
  rail(-9,-1.5,-36.84);
  rail(2.7,17.7,-36.84);
  rail(22.5,39.2,-37.21);
  for(const u of [-6.7,6,13.35,24.75,34.6]) {
    const v=u>20?-35.35:-34.94;
    bed(u,v,4.93,1.64,.065,u===6?'mahoni':'glodokan',u===6 ? .54 : .43);
  }
  tile(blue,4,-37.07,.1,1.46,4.12,.52);
  tile(white,4,-37.39,3.17,.98,.24,.125);
  tile(white,4,-37.39,2.78,.24,1.02,.125);
  // East bend: no placement inside the branching lane, ticket-house
  // footprints ov_d44842f9e4 / ov_e29b5891d5 or Cideng Barat.
  for(const v of [-26.7,-20.1,-13.5,-6.9,-.3,6.3]) bed(54.2,v,2.57,5.91,.06,'palem',.66);
  finish();
}

export function tarakanPassage(ctx,fid,ring,glass,sage) {
  const f=tarakanFrame(ctx.LK);
  const {tile,kerb,bed,finish}=court(ctx,f,fid,ring,'cideng-siantar-north');
  const {matWhiteClean:white,matDarkCharc:dark,matAndesite:stone}=ctx;
  // Keep Jl Siantar open. The old south edge reached v=64.98 at
  // u=11.09; a 6.4 m plate must reach v=65.2 at its western corner.
  const u=11.09,v=43.65,d=45.4;
  tile(dark,u,v,7.08,6.52,.51,d);
  tile(white,u,v,7.59,6.6,1.15,d);
  tile(glass,u,v,8.74,6.43,2.71,d);
  tile(sage,u,v,11.45,6.86,.84,d);
  tile(stone,u,v,12.29,6.32,.14,d);
  for(const side of [-1,1]) {
    tile(dark,u+side*2.6,v,6.69,.37,.4,d);
    tile(white,u+side*3.31,v,10.24,.15,.14,d);
    for(let i=0;i<15;i++) tile(white,u+side*3.23,22.85+i*3,8.74,.18,2.71,.19);
    for(const z of [27.5,58.4]) {
      tile(stone,u+side*2.66,z,-.05,.83,7.16,1.12);
      tile(white,u+side*2.66,z,6.1,1.27,.59,2.32);
    }
  }
  // West side stays open to the school and the Siantar footway.
  tile(ctx.matCoolGrey,1.5,32.8,.021,71,.098,19.6);
  tile(stone,1.5,24.4,.119,71,.127,2.8);
  for (const [a,b] of [[-33,-9],[-4,5],[17,35]]) kerb(a,b,41.93,white);
  bed(-22.4,40.58,18,2.06,.119,'mahoni',.6);
  bed(26.1,40.58,15,2.06,.119,'glodokan',.55);
  finish();
}

export function tarakanRear(ctx,fid,ring) {
  // w492507079's long north wall is not parallel to either Jalan Siantar
  // or the main entrance. Use its actual vertices rather than the A axis.
  const edge=ctx.LK.edges(ring,45).find(e=>e.n[1]<-.9);
  if (!edge) return;
  const f=edge.fr;
  const {tile,door,bed,kerb,ramp,seat,label,finish}=court(ctx,f,fid,ring,'cideng-siantar-rear');
  const {matWhiteClean:white,matAndesite:stone,matDarkCharc:dark,w1SkyGlass:glass}=ctx;
  tile(ctx.matCoolGrey,28,-5.56,.04,54.4,.083,10.52);
  tile(stone,28,-1.7,.124,54.4,.141,3.27);
  door(25,-.61,7.45,-1,glass,.265);
  ramp(25,4.24,-3.335,-6.15,.265,.124);
  tile(white,25,-3.42,4.54,16.3,.55,6.5);
  tile(glass,25,-3.42,5.09,15.76,.17,6.1);
  tile(dark,25,-6.63,4.38,16.36,.72,.28);
  label('LOBI B',white,25,-6.82,4.45,-1,.55);
  seat(18.7,-1.4,.265); seat(31.35,-1.4,.265);
  // Keep the centre free beneath the link. The two passages are open
  // to the longitudinal aisle, not perpendicular garages across the walk.
  bed(6.4,-2.33,9.25,1.49,.265);
  bed(49.35,-2.33,10,1.49,.265);
  kerb(1.7,11.7,-10.69,white);
  kerb(18.3,31.5,-10.69,white);
  kerb(44.2,54.5,-10.69,white);
  for(const u of [6.45,24.9,49.2]) bed(u,-9.8,8.65,1.29,.123);
  finish();
}

// Wisma Abadi is addressed on Balikpapan Raya, but the longest exposed
// edge and the useful setback are on Cideng Timur, not at the party wall.
export function wismaArrival(ctx,fid,ring,H) {
  const west=ctx.LK.edges(ring,40).find(e=>e.n[0]<-.95);
  if(!west) return;
  const f=ctx.LK.frame(...west.b,Math.atan2(-west.t[1],-west.t[0]));
  const {tile,poly,door,ramp,bed,seat,label,finish}=court(ctx,f,fid,ring,'cideng-wisma');
  const {matWhiteClean:white,matAndesite:stone,matDarkCharc:dark,w1SkyGlass:glass}=ctx;
  const u=west.l/2;
  // Reuse the existing canopy axis. No private driveway cut through
  // Balikpapan Raya and no invented banks or branded ground-floor tenants.
  poly(ctx.matCoolGrey,[[1,.2],[1,5.9],[3.2,7.4],[53.4,10.53],[57,8.4],[57,.2]],.04,.094);
  tile(stone,29,1.45,.135,54,.128,2.48);
  door(u,.53,8.2,1,glass,.263);
  ramp(u,4.25,2.69,5.5,.263,.134);
  tile(white,u,2.75,4,16,.48,5.05);
  tile(glass,u,2.77,4.48,15.35,.14,4.68);
  for(const s of [-1,1]) {
    tile(stone,u+s*6.65,4.73,.13,.37,3.9,.46);
    tile(dark,u+s*6.65,4.73,.13,.54,.49,.62);
    seat(u+s*5.53,1.71,.263);
  }
  tile(ctx.spbuBlu,u,5.27,3.67,16.05,.91,.25);
  label('WISMA ABADI',white,u,5.43,3.81,1,.61,.13);
  for (let x=4;x<=54;x+=5) tile(white,x,.44,H-1.1,.32,1.86,.55);
  bed(9,6.36,11.5,1.75,.134,'ketapang_tier',.45);
  bed(19.7,7.04,6,1.6,.134,'glodokan',.49);
  bed(50,8.91,6.93,1.8,.134,'mahoni',.49);
  // Compact internal two-wheeler pocket off the side aisle. A full car
  // row plus manoeuvring aisle would consume the pedestrian route.
  tile(stone,42.25,4.25,.134,9.7,.038,2.79);
  for(let i=0;i<=8;i++) {
    const x=37.45+i*1.2;
    tile(white,x,4.25,.172,.066,.016,2.68);
    if(i<8 && i!==3 && i!==6)
      parkVehicle(ctx,...f.P(x+.6,4.25),f.ry-Math.PI/2,.172,'moto');
  }
  finish();
}
