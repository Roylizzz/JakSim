import { pointInRing, distToRingBoundary } from '../arch/tectonic-kernel.js';
import { computeTreeInstanceScale, effectiveCrownRadius, resolveTreeSpeciesIndex, WALL_CLEARANCE_M } from '../vegetation/tree-clearance.js';

// Operator evidence, not an inventory of specimens:
// https://www.scbd.com/download/1551679830-ar_2017_pt_da_tbk.pdf-1707199410.pdf#page=48
// https://scbd.com/assets/images/gallery/image/slider_1.png-1707180278.png
// https://scbd.com/assets/images/gallery/image/ec.jpg-1707180374.jpg
// https://scbd.com/assets/images/gallery/image/str%20(1).jpg-1707180456.jpg
// The inbound walk is framed by low parallel borders. Broad crowns collect
// OUTSIDE the eastern carriageway, and follow Electronic City's two bends.
// Positions, species proxies and ornamental rhythm are inferred. Existing
// lamps/benches, public footways and entry islands retain their own owners.
const LEAF=[0.14,0.38,0.13], LIME=[0.37,0.58,0.13], FERN=[0.18,0.45,0.19];

export function placeScbdPublicVerges(ctx,mask,K,lots) {
  const roads=ctx.roadIntel;
  if (!roads?.minGroundEdgeClearance || !mask.verges.length) return;
  const all=ctx.state.EXTRA_TREES ||= [];
  const local=all.filter(t=>t && t[0]>-2100 && t[0]<-1670 && t[1]>4160 && t[1]<4850);
  const blocked=lots.filter(r=>r.some(([x,z])=>x>-2150 && x<-1560 && z>4080 && z<4930));
  const opts={driveOnly:false,maxDist:12};
  const clear=(x,z,r)=>mask.publicVerge(x,z) && K.road(x,z)>r && K.bld(x,z)>r
    && roads.minGroundEdgeClearance(x,z,opts)>r && !ctx.isInOpenWater?.(x,z,r)
    && !blocked.some(p=>pointInRing(x,z,p) || distToRingBoundary(x,z,p)<r);
  const rows=[];
  function crown(p,i,palm=false) {
    const off=0.6+ctx.hj(p.x,p.z)*0.8;
    const x=p.x+p.nx*off, z=p.z+p.nz*off;
    if (!clear(x,z,3.25) || local.some(t=>(x-t[0])**2+(z-t[1])**2<6.5**2)) return;
    const sp=palm?'palem':['angsana','mahoni','angsana','ketapang_tier'][i%4];
    const unit=computeTreeInstanceScale(0,ctx.hj(x,z),1);
    const scale=Math.min(1.12,(0.90+0.14*ctx.hj(z,x))/unit);
    const radius=effectiveCrownRadius(resolveTreeSpeciesIndex(sp),unit*scale);
    if (K.bld(x,z)<=radius+WALL_CLEARANCE_M) return;
    const tree=[x,z,sp,scale,1.1,2,0.14];
    all.push(tree); local.push(tree);
  }
  function border(p,off,size,h,leaf,kind='shrub') {
    const x=p.x+p.nx*off, z=p.z+p.nz*off;
    // Leave room even on the inside of a bend, using both centerlines.
    if (!clear(x,z,size+1.1)) return;
    // Offsetting a tight fillet can fold several adjacent stations onto
    // the same spot. Reject these before spending a native instance.
    for (let i=rows.length-1; i>=Math.max(0,rows.length-6); --i) {
      if ((x-rows[i][0])**2+(z-rows[i][2])**2 < 0.88**2) return;
    }
    rows.push([x,0.14,z,ctx.hj(x,z)*Math.PI*2,size,h,size,...leaf,kind]);
  }
  for (const {tract,points} of mask.verges) {
    for (const [i,p] of points.entries()) {
      // See docs/research/scbd-approach-ecology.md. A low inside edge
      // preserves the long approach view. Move the palm rhythm east,
      // and the wider crowns behind the passenger waiting area.
      if (tract==='ritz') {
        border(p,0,1.08,0.57,LEAF);
        if (i%15<9) border(p,1.12,0.96,0.33,LIME);
      } else if (tract==='boulevard') {
        if (i%10===3) crown(p,Math.floor(i/10),true);
        border(p,0,1.10,0.62,LIME);
        if (i%16<6) border(p,-1.18,0.98,0.38,[0.42,0.12,0.15],'shrubBloom');
      } else if (tract==='parking') {
        if (i%9===2) crown(p,Math.floor(i/9));
        border(p,-0.48,1.15,0.64,FERN);
      } else if (tract==='gate') {
        border(p,0,1.14,0.67,LEAF);
        border(p,-1.15,1.02,0.38,LIME);
      } else {
        if (i%8===2) crown(p,Math.floor(i/8));
        border(p,-0.51,1.12,0.54,FERN);
      }
    }
  }
  for (let i=0;i<rows.length;i+=256) {
    ctx.streetStreamer?.enqueueShrubs?.('scbd-public-'+(i/256),rows.slice(i,i+256));
  }
}
