import { PLINTH_EMBED_Y, pointInRing } from '../arch/tectonic-kernel.js';

// PDW locates the planted view terraces on levels 7 and 40. The operator
// confirms a 25 m outdoor lane pool and two spas on the club level; existing
// south podium exposure is the only broad contiguous lower roof in the atlas.
// Heights, pool width and spa placement are interpreted, not surveyed.
export function getPcpLeisureDeck(ring) {
  const out=[], split=4902.70;
  for(let i=0;i<ring.length;i++){
    const a=ring[i], b=ring[(i+1)%ring.length], ai=a[1]>=split, bi=b[1]>=split;
    if(ai) out.push(a);
    if(ai!==bi){
      const t=(split-a[1])/(b[1]-a[1]);
      out.push([a[0]+t*(b[0]-a[0]),split]);
    }
  }
  return out;
}

function oval(x,z,rx,rz,n=20){
  return Array.from({length:n},(_,i)=>[x+Math.cos(i/n*Math.PI*2)*rx,z+Math.sin(i/n*Math.PI*2)*rz]);
}

export function buildPcpLeisureDeck(ctx,{fid,ring},m,y) {
  const {LK,LMK}=ctx;
  const {frame,ext,box,safeInset}=LK;
  const put=(mat,g)=>LMK.put(mat,g,fid);
  const slab=(mat,r,y0,y1)=>put(mat,ext([r],y0,y1));
  const r=getPcpLeisureDeck(ring);
  const deck=safeInset(r,.67);
  if(deck.length<4) return null;
  const f=frame(-2109.5,4909.75,.018);
  const rect=(u,v,w,h)=>[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]].map(([x,z])=>f.P(u+x,v+z));
  const has=r=>r.every(p=>pointInRing(...p,deck));
  const pool=rect(-5,.25,25.0,5.1);
  const [j1x,j1z]=f.P(11.35,1.52),[j2x,j2z]=f.P(15.25,1.52);
  const basins=[pool,oval(j1x,j1z,1.22,1.22),oval(j2x,j2z,1.22,1.22)];
  if(!basins.every(has)) return null;

  // True apertures in the deck. Dark liner and recessed water rather
  // than blue boxes on top of a flat slab.
  put(m.deck,ext([deck,...basins],y-.31,y));
  for(const [i,r] of basins.entries()){
    const lip=safeInset(r,.095);
    slab(m.liner,r,y-.316,y-.20);
    slab(m.water,lip,y-.15,y-.089);
    put(m.coping,ext([r,lip],y-.185,y+.012));
    if(i===0){
      // A swim ladder sits at a clear end, not a stock hotel lounger
      // asset. Pool length is exact; the rail and width are approximate.
      for(const v of [-1.25,-.75]){
        const [x,z]=f.P(-17.37,v);
        put(m.metal,LK.cyl(x,z,y-.08,.82,.025,.025,6));
        put(m.metal,box(f,-17.65,v,y+.71,.58,.052,.052));
        const [a,b]=f.P(-17.94,v);
        put(m.metal,LK.cyl(a,b,y,.74,.025,.025,6));
      }
      for(const v of [-1.20,.2,1.60]){
        const row=rect(-5,v,24.3,.055);
        slab(m.liner,row,y-.19,y-.181);
      }
    }
  }
  // Leave a continuous path on the tower side and between the spa
  // group and the pool. Planted edge is low enough for the view.
  const shrubs=[];
  for(const [u,v,l] of [[-12,5.1,12.3],[2.2,5.1,12.9],[15.2,5.1,10.1]]){
    const bed=rect(u,v,l,1.52);
    if(!has(bed)) continue;
    slab(m.coping,bed,y-.01,y+.31);
    slab(m.soil,safeInset(bed,.12),y+.31,y+.34);
    for(let du=-l*.5+.35;du<l*.5-.24;du+=.77){
      const [x,z]=f.P(u+du,v+.15*Math.sin(du*2.1));
      shrubs.push([x,y+.35,z,du*.3,.84,.68,.77,.22,.43,.19,'shrubPucuk']);
    }
    put(m.timber,box(f,u,v-.94,y+.36,l*.49,.08,.33));
  }
  // Existing parapet stays solid. The roof deck clearance is checked
  // against its own polygon; no sky terrace extends over street.
  if(shrubs.length&&ctx.streetStreamer?.enqueueShrubs) ctx.streetStreamer.enqueueShrubs('pcp-l7-planting',shrubs);
  else if(shrubs.length) (globalThis.__EXTRA_SHRUBS ||= []).push(...shrubs);
  return {deck,pool,basins,shrubs};
}

// PDW's arrival photo shows independent raised white letters pinned
// along a low stone planter, with the sidewalk continuing around it.
export function buildPcpArrivalName(ctx,fid,m,sign) {
  const {LK,LMK}=ctx;
  const f=LK.frame(-2073.5,4850,-Math.PI*.5);
  const ring=[[-9.0,-.84],[9.0,-.84],[9.72,-.42],[9.72,.31],[9.15,.78],[-9.10,.78],[-9.73,.18],[-9.73,-.39]].map(p=>f.P(...p));
  const clear=ring.every(p=>!(ctx.roadIntel?.minGroundEdgeClearance(...p,{driveOnly:true,maxDist:10})<.75));
  if(!clear)return null;
  const put=(mat,g)=>LMK.put(mat,g,fid);
  put(m.stone,LK.ext([ring],PLINTH_EMBED_Y,.45));
  put(m.soil,LK.ext([LK.safeInset(ring,.11)],.44,.49));
  const shrubs=[];
  for(let u=-8.8;u<=8.8;u+=.68){
    const [x,z]=f.P(u,-.18+.19*Math.sin(1.4*u));
    shrubs.push([x,.49,z,.15*u,.72,1.14,.71,.27,.39,.175,'shrubGrass']);
  }
  for(let u=-8.6;u<8.7;u+=1.06){
    const [x,z]=f.P(u,.61);
    put(m.metal,LK.cyl(x,z,.44,.60,.014,.014,6));
  }
  sign(f,.64,.90);
  if(shrubs.length&&ctx.streetStreamer?.enqueueShrubs) ctx.streetStreamer.enqueueShrubs('pcp-entry-sign',shrubs);
  else if(shrubs.length) (globalThis.__EXTRA_SHRUBS ||= []).push(...shrubs);
  return ring;
}

