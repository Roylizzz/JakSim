import { getRoadCorridorIntel } from '../road-corridor-intel.js';
import { planGunawarmanContext } from './gunawarman-context-plan.js';
import { measure3DText, put3DText } from './text-3d.js';
import { submitScbdPlanting } from './scbd-planting-batch.js';

// Static, parcel-owned geometry. The caller supplies the actual paving level,
// the apron frame and the lane's existing plant queue. No new material bins.
export function placeGunawarmanContext(ctx,m,spec) {
  const plan=planGunawarmanContext({...spec,roadIntel:getRoadCorridorIntel(ctx)});
  buildGunawarmanContextDetail(ctx,plan,m,spec.plants);
  ctx.onGunawarmanContext?.(plan);
  return plan;
}

export function buildGunawarmanContextDetail(ctx,plan,m,plants) {
  if(!plan.items.length) return;
  const {frame,box,cyl,ext}=ctx.LK;
  const {fid}=plan;
  const rows=plants??[];
  const timber=m.teak??m.wood, metal=m.bronze??m.steel??m.dark;
  const zero=frame(0,0,0);
  for(const {u,v,w,d,y,kind,heading=0,label} of plan.items) {
    const info={owner:plan.id,role:'context-'+kind};
    const put=(mat,g)=>ctx.LMK.put(mat,g,fid,info);
    const f=frame(...plan.frame.P(u,v),plan.frame.a+heading);
    const part=(mat,x,z,h,width,height,depth)=>put(mat,box(f,x,z,y+h,width,height,depth));
    const round=(mat,x,z,h,height,base,top,n)=>put(mat,cyl(...f.P(x,z),y+h,height,base,top,n));
    if(kind==='menu') {
      // A-fold easel. Rule marks on the paper insert, never fake menu text.
      const tilt=Math.atan(.19);
      for(const s of [-1,1]) {
        const fold=(mat,x,z,h,width,height,depth)=>put(mat,box(zero,x,z,h,width,height,depth)
          .rotateX(-s*tilt).rotateY(f.ry).translate(f.cx,y,f.cz));
        for(const x of [-.266,.266]) fold(timber,x,s*.209,-.049,.055,1.057,.051);
        fold(m.dark,0,s*.206,.217,.5,.761,.04);
        if(s>0) {
          fold(m.cream,0,.233,.326,.41,.559,.022);
          for(const [b,a] of [[.769,.23],[.66,.306],[.583,.265],[.506,.305]])
            fold(m.stone,0,.249,b,a,.017,.016);
        }
      }
      part(metal,0,0,.998,.602,.055,.085);
    } else if(kind==='host') {
      // Slatted welcome stand with a knee recess and a lowered staff shelf.
      part(m.stone,0,.04,0,.64,.097,.37);
      part(timber,0,.171,.084,.688,.897,.076);
      for(const x of [-.32,.32]) part(timber,x,-.015,.088,.064,.91,.361);
      for(let i=-3;i<=3;i++) part(metal,i*.092,.218,.138,.038,.81,.044);
      part(timber,0,-.011,.779,.658,.039,.335);
      part(m.cream,0,0,.973,w-.048,.069,d-.055);
      part(m.dark,-.105,-.073,1.04,.305,.024,.206);
    } else if(kind==='table') {
      // One pedestal table and two opposing chairs. The occupied clearance
      // is part of the reservation; no chairs spill into the approach.
      round(m.dark,0,0,0,.058,.252,.157,10);
      round(metal,0,0,.05,.663,.072,.047,8);
      round(timber,0,0,.703,.043,.387,.39,16);
      for(const s of [-1,1]) {
        const x=s*.723;
        for(const side of [-1,1]) {
          part(m.dark,x-s*.152,side*.177,0,.047,.438,.046);
          part(m.dark,x+s*.186,side*.177,0,.047,.821,.046);
        }
        round(timber,x,0,.413,.052,.249,.249,12);
        for(const h of [.604,.748]) part(timber,x+s*.206,0,h,.068,.088,.47);
      }
    } else if(kind==='garden') {
      // Clipped stone returns with a recessed soil pocket. The foliage itself
      // is owned, culled and animated by the global street shrub streamer.
      const rim=(a,b)=>[[-a+.105,-b],[a-.105,-b],[a,-b+.105],[a,b-.105],
        [a-.105,b],[-a+.105,b],[-a,b-.105],[-a,-b+.105]].map(([x,z])=>f.P(x,z));
      const inner=rim(w/2-.089,d/2-.086);
      part(m.stone,0,0,0,w-.245,.085,d-.155);
      put(m.sand??m.trim??m.cream,ext([rim(w/2-.015,d/2-.015),inner],y+.075,y+.448));
      put(m.soil,ext([inner],y+.069,y+.42));
      for(const i of [-1,0,1]) {
        const [x,z]=f.P(i*.404,0);
        rows.push([x,y+.416,z,f.a+i*.47,.395,i===0 ? .58:.428,.39,.17,.36,.126,i===0?'shrubPucuk':'shrub']);
      }
    } else if(kind==='parking') {
      // Bay mouth at +v, twin tyre stops at the head. No made-up vehicle.
      for(const s of [-1,1]) {
        part(m.cream,s*(w/2-.055),0,0,.078,.014,d-.06);
        part(m.stone,s*.694,-d/2+.71,0,.644,.112,.162);
        part(m.cream,s*.694,-d/2+.716,.108,.253,.018,.133);
      }
    } else if(kind==='threshold') {
      // Keep the entry route walkable: mat and slim recessed frame only.
      part(metal,0,0,0,w-.025,.014,d-.024);
      part(m.dark,0,0,.011,w-.117,.009,d-.102);
    } else if(kind==='sign' && label?.trim()) {
      // Planted channel letters anchored into a twin-post sign, never a
      // tenant guessed from the district or a texture floating off a wall.
      for(const s of [-1,1]) {
        part(m.stone,s*.573,0,0,.236,.096,d-.049);
        part(metal,s*.573,-.061,.087,.065,1.244,.082);
      }
      part(timber,0,.002,.76,w-.064,.595,.089);
      part(m.dark,0,.051,.803,w-.129,.505,.041);
      const h=Math.min(.245,(w-.265)/measure3DText(label,1,.099));
      put3DText({put},m.cream,label,f.cx+f.v[0]*.0715,y+1.062-h/2,
        f.cz+f.v[1]*.0715,...f.v,h,.038,fid,.099,.014);
    }
  }
  if(!plants && rows.length) submitScbdPlanting(ctx,'gunawarman-context-'+plan.id,rows);
}
