import { computeTreeInstanceScale, resolveTreeSpeciesIndex } from './tree-clearance.js';

// DSDA Gambir p.1 (Cideng Siantar, NOT the smaller Pane/Kuantan drains).
// Metres along each dry bank, from Cideng Barat towards Kali Duri. Use
// broken masses beyond the maintenance strip, not a tree every N metres
// through the hospital wall, crossing ramps, Musi bridge or pump yard.
// See docs/research/cideng-siantar.md for what was observed vs inferred.
const BANKS = [
  // side, first, last, number of shade trees, shrub runs
  [ 1,  36, 108, 2, [[2,8],[22,34],[50,57]]],
  [ 1, 132, 233, 5, [[5,18],[43,51],[64,82]]],
  [ 1, 285, 375, 5, [[3,15],[27,37],[68,83]]],
  [ 1, 393, 474, 3, [[11,22],[47,55]]],
  [-1, 291, 350, 3, [[4,17],[34,52]]],
  [-1, 367, 458, 5, [[4,15],[31,47],[66,76]]],
];

// A single shared datum keeps the early canopy and deferred understorey
// on the same dry ground. PL.offset uses the water renderer's miter normals.
export function siantarBanks(pl,width) {
  const edges=[-1,1].map(side=>pl.offset(side*(width/2+4.92)));
  const banks=[];
  for (const [side,start,end,count,runs] of BANKS) {
    const edge=edges[side>0?1:0];
    if (edge.L>=end) banks.push({edge,side,start,end,count,runs});
  }
  return banks;
}

export function siantarShade(pl,width,hj) {
  const trees=[];
  for (const {edge,side,start,end,count} of siantarBanks(pl,width)) {
    for (let i=0;i<count;i++) {
      const s=start+(i+.29+hj(start,i)*.42)*(end-start)/count;
      const [x,z,tx,tz]=edge.at(s);
      const px=x+side*tz*1.38, pz=z-side*tx*1.38;
      const species=['mahoni','angsana','ketapang_tier','angsana'][(i+count)%4];
      const maxScale=.78+hj(pz,px)*.21;
      const unit=computeTreeInstanceScale(0,hj(px,pz),1);
      trees.push([px,pz,resolveTreeSpeciesIndex(species),0,Math.min(1,maxScale/unit)]);
    }
  }
  return trees;
}
