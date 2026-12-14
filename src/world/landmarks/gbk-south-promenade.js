// Reference: ground photograph from the Sudirman approach, April 2025.
// Two rows of black T-heads, a broad clear central route and the rest bays
// outside it. No temporary tents, parked bikes or event cones are baked in.
import {isOutsideSugbkSibling} from './gbk-precinct-plan.js';
import {buildCurvedStripGeo,smoothAndResamplePolyline} from './gbk-road-corridor-engine.js';
import {GBK_SOUTH_PLAZA as P} from './gbk-south-plaza-plan.js';

function centerline(samples,width) {
  return samples.filter(p=>isOutsideSugbkSibling(p.x,p.z,width));
}

// Same two subpaths and half-widths used by the visible paving. No tree
// exclusion across the outer planted shoulders, park, or other GBK paths.
export function gbkPromenadeRings(roads,decode) {
  const rings=[];
  for(const road of roads) {
    const width=P.approaches[road.id];
    if(!width || !road.p || road.c!=='footway')continue;
    const pts=centerline(smoothAndResamplePolyline(decode(road.p),2.4),width);
    if(pts.length<2)continue;
    const side=sign=>pts.map(p=>[p.x+p.nx*width*sign,p.z+p.nz*width*sign]);
    rings.push([...side(-1),...side(1).reverse()]);
  }
  return rings;
}

export function addGbkPromenade({id,samples,frame,emit,box,cyl,materials,baseY,safePoint,hitsPublicRoad,putSafeTree,putPlant}) {
  if (!P.approaches[id] || samples.length<2) return;
  const {pale,stone,basalt,steel,lens}=materials;
  const width=P.approaches[id], edge=width+.24;
  const pave=(mat,run,lo,hi,top)=>{
    const geo=buildCurvedStripGeo(run,lo,hi,baseY,top);
    if (geo) emit(mat,geo);
  };
  const inside=(x,z,pad)=>safePoint(x,z,pad) && !hitsPublicRoad(x,z,pad);
  const at=(p,v)=>[p.x+p.nx*v,p.z+p.nz*v];
  const outsideLoop=(p,pad)=>Math.hypot(p.x-P.x,p.z-P.z)>P.radius+pad;
  const compact=centerline(samples,width);
  if(compact.length<2) return;
  // Preserve the public pavement right up to the carriageway; the connected
  // 3.5 m service way runs above this surface and owns the crossing itself.
  // Cut the two shoulders back independently at that road's curb opening.
  pave(pale,compact,-width,width,.281);
  for(const sign of [-1,1]){
    let run=[];
    const flush=()=>{
      if(run.length>1){
        pave(stone,run,sign*width,sign*edge,.322);
        pave(pale,run,sign*edge,sign*(edge+2.25),.307);
      }
      run=[];
    };
    for(const p of compact){
      if([width,edge+1.2,edge+2.25].every(v=>inside(...at(p,sign*v),1.05)))run.push(p);
      else flush();
    }
    flush();
  }

  let station=5;
  for(const p of compact) {
    if(p.s<station || p.s>compact.at(-1).s-4 || !outsideLoop(p,2.4)) continue;
    // Keep the two rows in phase even across junctions; when one side
    // would intrude into another road, skip the pair rather than crowd it.
    const heads=[-1,1].map(sign=>at(p,sign*(edge+.38)));
    if(!heads.every(([x,z])=>inside(x,z,3.15)) || !inside(p.x,p.z,width+1.7))continue;
    station=p.s+17.5;
    for(const [x,z] of heads){
      const f=frame(x,z,Math.atan2(p.tz,p.tx));
      emit(basalt,cyl(x,z,baseY,.52-baseY,.225,.17,8));
      emit(basalt,cyl(x,z,.49,6.20,.108,.086,8));
      emit(basalt,cyl(x,z,6.66,.26,.145,.145,8));
      emit(steel,box(f,0,0,6.42,.099,.096,1.84));
      for(const side of [-1,1]) {
        emit(basalt,box(f,0,side*.79,6.39,.245,.136,.57));
        emit(lens,box(f,0,side*.79,6.35,.216,.046,.51));
      }
    }
    for(const side of [-1,1]){
      const v=side*(edge+2.94);
      const [xx,zz]=at(p,v);
      const x=xx-4*p.tx,z=zz-4*p.tz;
      if(!inside(x,z,3.25) || Math.hypot(x-P.x,z-P.z)<P.radius+1.75)continue;
      // Stage-1 native palm and low herbaceous mass outside each clear walk.
      putSafeTree(x,z,8,.86);
      const f=frame(x,z,Math.atan2(p.tz,p.tx));
      for(const u of [-1.22,-.48,.78]){
        const [sx,sz]=f.P(u,0);
        putPlant(sx,sz,.86,.09,'shrubGrass',u+f.a);
      }
      // Pale concrete seat on a recessed pad, never projecting onto the axis.
      const [bx,bz]=f.P(-4,0);
      if(inside(bx,bz,2.95) && Math.hypot(bx-P.x,bz-P.z)>P.radius+2.8){
        emit(stone,box(f,-4,0,baseY,3.4,.301-baseY,1.34));
        for(const u of [-.88,.88])emit(basalt,box(f,u-4,0,.301,.24,.26,.44));
        emit(pale,box(f,-4,0,.56,2.66,.17,.62));
      }
    }
  }
}

export function gbkPlazaPlanting(ctx) {
  const rows=[];
  return {
    put(x,z,scale,y,kind,yaw) {
      const grass=kind==='shrubGrass';
      rows.push([x,y,z,yaw,scale,scale*(grass ? .90 : .52),scale,grass ? .19 : .18,grass ? .48 : .38,grass ? .082 : .092,kind]);
    },
    flush(){
      for(let n=0;n<rows.length;n+=256){
        const batch=rows.slice(n,n+256);
        if(ctx.streetStreamer?.enqueueShrubs)ctx.streetStreamer.enqueueShrubs('gbk-plaza-selatan-'+n/256,batch);
        else (globalThis.__EXTRA_SHRUBS ||= []).push(...batch);
      }
      rows.length=0;
    }
  };
}

