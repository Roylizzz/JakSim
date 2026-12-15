import { PLINTH_EMBED_Y as base } from '../arch/tectonic-kernel.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { put3DText } from './text-3d.js';
import { submitScbdPlanting } from './scbd-planting-batch.js';
import { placeGunawarmanContext } from './gunawarman-context-detail.js';
import { SENOPATI_KANO_CURATION } from './senopati-kano-plan.js';

// Address evidence locates a coffee counter, not an entire monobrand villa.
// The shell follows the mapped skew. Only the court shares the straight
// Senopati chainage of No 34 and the kerb openings on w28197757.
export function buildSenopatiKano(ctx,m) {
  const { frame, edges, box, ext, polyLimasan, safeInset }=ctx.LK;
  const f=frame(-2255.25,5202.5,Math.atan2(6,15));
  const id=Object.keys(SENOPATI_KANO_CURATION)[0];
  const shrubs=[];
  ctx.addDet(id,({fid,ring})=>{
    const [shape]=ctx.orient([ring]);
    const front=edges(shape,6).find(e=>e.n[1]<-.85);
    if(!front) return;
    const put=(mat,g,role='wall')=>ctx.LMK.put(mat,g,fid,{owner:id,role});
    const b=(mat,u,v,y,w,h,d,role)=>put(mat,box(f,u,v,y,w,h,d),role);
    const slab=(mat,points,y,h,role)=>put(mat,ext([points.map(p=>f.P(...p))],y,h),role);
    const convert=([x,z])=>[f.u,f.v].map(([a,b])=>(x-f.cx)*a+(z-f.cz)*b);
    const [left,right]=[front.a,front.b].map(convert).sort((a,b)=>a[0]-b[0]);
    const lip=u=>[u,-24.17496-.00176059*u];
    // The walk runs down the east return, away from the car manoeuvre.
    // Both cheeks meet the slightly dipped concrete apron at the back of
    // the driveway. There is no through parking route via the court behind.
    slab(m.concrete,[left,lip(-32.48),lip(-30.06),lip(-25.74),lip(-18.04),[-18.04,-9.17],right],base,.46,'court');
    slab(m.paver,[lip(-25.74),lip(-18.04),[-18.04,-9.21],[-25.74,-9.21]],.45,.56,'walk');
    slab(m.paver,[lip(-32.48),lip(-30.06),[-30.06,-22.33],[-32.48,-22.33]],.45,.56,'walk');
    registerParcelExclusion(ctx,...f.P(-25.32,-16.58),7.08,7.22,f.a,'senopati-'+id);
    // Private bay, off the public paving. Wheel stop away from the ramp.
    for(const s of [-1,1]){
      b(m.sand,-28+s*1.32,-13.04,.455,.074,.025,4.89,'bay');
      b(m.stone,-28+s*.709,-11.17,.46,.64,.135,.186,'stop');
    }
    if(ctx.WORLD_ANCHORS){
      const [x,z]=f.P(-28,-13.2);
      (ctx.WORLD_ANCHORS.parkedVehicles ||= []).push({x,z,y:.46,yaw:f.ry+Math.PI/2,kind:'car',r:.36,g:.35,b:.319});
    }
    // Deep eaves and open upper gallery matching the return beside Uncle Z.
    const inner=safeInset(shape,.84);
    put(m.stone,ext([shape],base,.572),'plinth');
    put(m.glass,ext([inner],.572,3.82),'glazing');
    put(m.cream,ext([shape],3.8,4.2));
    put(m.glass,ext([inner],4.2,7.34),'glazing');
    for(const edge of edges(shape,4)){
      const n=Math.max(3,Math.round(edge.l/3.8));
      const side=Math.abs(edge.n[0])>.8;
      const span=(edge.l-.92)/n;
      for(let i=0;i<=n;i++){
        const u=i*span+.46;
        put(m.cream,box(edge.fr,u,.423,.57,i===0||i===n?.79:side?1.39:.34,6.78,.87));
        if(i===n) continue;
        if(edge.n[1]<-.85){
          put(m.dark,box(edge.fr,u+span/2,.26,4.87,span,.073,.073),'balcony');
          put(m.cream,box(edge.fr,u+span/2,.48,4.17,span,.32,.83),'balcony');
        } else {
          for(const y of [.57,4.2]) put(m.sand,box(edge.fr,u+span/2,.495,y,span-.06,.88,.86));
        }
        put(m.wood,box(edge.fr,u+span/2,.754,.576,.08,6.75,.18));
      }
    }
    put(m.teak,ext([shape],7.31,7.54),'eaves');
    put(m.dark,polyLimasan(shape,7.51,2.05,.12,5.14,3),'roof');
    // Dark green timber hatch and pale corrugated canopy; this is a
    // single small bay, not a roof logo or a second freestanding café.
    b(m.wood,-23.49,-11.18,.56,4.31,.14,3.78,'terrace');
    b(m.green,-23.42,-9.46,.66,4.29,2.88,.65);
    b(m.glass,-23.42,-9.807,1.37,3.88,1.78,.13,'glazing');
    for(const u of [-25.45,-24.35,-22.43,-21.38])
      b(m.teak,u,-9.89,.7,.089,2.77,.14,'counter');
    b(m.wood,-23.42,-10.1,.69,3.91,.91,.52,'counter');
    for(let i=0;i<14;i++) b(m.teak,-25.24+.28*i,-10.38,.71,.09,.86,.08,'counter');
    b(m.teak,-23.42,-10.17,1.59,4.06,.093,.83,'counter');
    for(const u of [-25.47,-21.39]){
      b(m.teak,u,-13.1,.54,.135,2.96,.135,'canopy');
      b(m.wood,u,-11.3,3.35,.15,.16,4.12,'canopy');
    }
    b(m.sand,-23.43,-11.55,3.51,4.63,.095,4.58,'canopy');
    for(let i=-4;i<=4;i++)b(m.steel,-23.43+i*.536,-11.55,3.591,.056,.05,4.56,'canopy');
    b(m.green,-23.43,-13.76,3.183,4.57,.373,.115,'canopy');
    const [sx,sz]=f.P(-23.43,-13.818);
    put3DText({put:(mat,g)=>put(mat,g,'letters')},m.tactile,'KANO',sx,3.24,sz,-f.v[0],-f.v[1],.236,.046,fid,.11,.021);
    // Low timber bench under the side return, open towards the footpath.
    for(const z of [-10.94,-12.61]) b(m.wood,-25.14,z,.695,.351,.367,.106,'bench');
    b(m.teak,-25.14,-11.79,1.06,.414,.063,2.03,'bench');
    // Reuse the pedestrian-aware layout and native shrub intake. Face
    // outward (+v) in the planner; in scene coordinates the court faces -v.
    placeGunawarmanContext(ctx,m,{
      id,fid,frame:frame(f.cx,f.cz,f.a+Math.PI),door:[21.92,12.99],walk:[21.9,24.13],plants:shrubs,
      zones:[
        {bounds:[23.04,24.16,13.42,14.35],y:.56,kinds:['menu']},
        {bounds:[18.28,20.43,10.1,11.4],y:.56,kinds:['garden']},
        {bounds:[18.28,20.43,12.0,13.05],y:.56,kinds:['garden']},
        {bounds:[23.52,25.64,20.48,21.51],y:.56,kinds:['garden']},
      ],
    });
  });
  if(shrubs.length)submitScbdPlanting(ctx,'senopati-kano',shrubs);
}
