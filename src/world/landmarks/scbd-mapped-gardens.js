import { pointInRing, distToRingBoundary } from '../arch/tectonic-kernel.js';
import { samplePolylineAt } from '../road-corridor-intel.js';
import { computeTreeInstanceScale, effectiveCrownRadius, resolveTreeSpeciesIndex, WALL_CLEARANCE_M } from '../vegetation/tree-clearance.js';

// OSM garden footprints, not guessed decorative plazas. Verified composition:
// JLL Tower A (2017) + docs/research/scbd-gate1.md S4: broad crowns, hedges
// and palms along the approach, three low shapes in a circular knot. The
// park operator confirms a botanical garden (https://habitat.id/). Individual
// specimens, clipping patterns, colours and spacing are interpretations.
// https://jll-global-gdim-res.cloudinary.com/image/upload/w_900,f_jpg/v1508199716/AP_ML20171016/Parc-18---Tower-A_20171016_002.png

// Station windows on the *filleted* roads. Leave actual breaks at the
// access to Tower A, B and C, the split and the diagonal service road.
const PARC_SCREEN = [
  ['w652556209', [[102,109],[120,146]], [105,122,132,142]],
  ['w651990904', [[4,11],[18,28]], [7,20,28]],
  ['w18565473', [[8,42],[74,86]], [11,20,30,40,79]],
];

// Use the lawn pockets beside the two walks, not the koi pond, the active
// skywalk or the occupied cafe roofs. Cluster vertically rather than repeat
// a flat two-colour grid. No synthetic or elevated tree mode.
const HABITAT = [
  [-2021.7,4707.0,'ketapang_tier',0.77],
  [-2016.8,4718.8,'angsana',0.94],
  [-2008.5,4727.0,'mahoni',0.80],
  [-2019.0,4731.1,'ketapang_tier',0.83],
  [-1924.0,4686.0,'mahoni',0.84],
  [-1923.0,4695.5,'palem',0.85],
  [-1918.4,4720.2,'angsana',0.91],
  [-1908.2,4717.2,'mahoni',0.84],
  [-1902.7,4726.0,'ketapang_tier',0.75],
];
const SHRUB = [0.15,0.44,0.16], LIME = [0.39,0.60,0.14], FERN = [0.20,0.51,0.16];

// Only uses the existing native wind and instanced leaf recipes, with
// normal map clearance intact. No materials, extra draws per plant or mesh.
export function placeScbdGardens(ctx, mask, K, lots, hasHabitat) {
  const roads = ctx.roadIntel;
  if (!roads?.getRoad) return;
  const {pockets,frontage,habitat} = mask;
  const all = ctx.state.EXTRA_TREES ||= [];
  const nearby = all.filter(t => t && t[0] > -2040 && t[0] < -1880 && t[1]>4660 && t[1]<5210);
  const opts = {driveOnly:false,maxDist:10};
  const localLots = lots.filter(r=>r.some(([x,z]) => x>-2430 && x<-1790 && z>4600 && z<5270));
  const lotFree = (x,z) => !localLots.some(p => pointInRing(x,z,p));
  const clear = (x,z,pad) => K.bld(x,z)>pad && roads.minGroundEdgeClearance(x,z,opts)>pad && lotFree(x,z);
  const plant = (x,z,sp,goal,height) => {
    if (nearby.some(t => Math.hypot(x-t[0],z-t[1])<6.25) || !clear(x,z,2.35)) return;
    const unit = computeTreeInstanceScale(0,ctx.hj(x,z),1);
    const scale = Math.min(1.15,goal/unit);
    const radius = effectiveCrownRadius(resolveTreeSpeciesIndex(sp),unit*scale);
    if (K.bld(x,z) < radius+WALL_CLEARANCE_M) return;
    const t = [x,z,sp,scale,1.1,2,height];
    nearby.push(t); all.push(t);
  };
  // The shared intake has 32 owner keys for the entire city, 256 records
  // per key. Pack by stable source order rather than consume one key per bed.
  const batches = [];
  function queue(rows) {
    for (const row of rows) {
      if (!batches.length || batches[batches.length-1].length===256) batches.push([]);
      batches[batches.length-1].push(row);
    }
  }
  const bush = (rows,x,z,sz,h,colour,kind='shrub',y=0.14) => {
    if (rows.some(r => (r[0]-x)**2+(r[2]-z)**2 < (0.72*sz)**2) || !clear(x,z,sz)) return;
    rows.push([x,y,z,ctx.hj(x,z)*6.283,sz,h,sz,...colour,kind]);
  };

  for (const [id,{ring}] of pockets) {
    const rows = [];
    const put = (x,z,sz,h,colour) => {
      if (!pointInRing(x,z,ring) || distToRingBoundary(x,z,ring)<0.80*sz) return;
      if (id==='w943460509' && [-2182,-2154].some(u=>Math.hypot(x-u,z-4809.9)<1.1)) return;
      bush(rows,x,z,sz,h,colour);
    };
    if (id==='w943464127') {
      // A low round border with three separate clipped centres. No invented
      // central sign or palm trunks; the triangular tail remains visible.
      for (let i=0;i<41;i++) {
        const a=2*Math.PI*i/41;
        put(-1968.5+6.30*Math.cos(a),5104.8+6.30*Math.sin(a),1.10,0.62,SHRUB);
      }
      for (let j=0;j<3;j++) {
        const a=j*2*Math.PI/3-0.5;
        const x=-1968.5+3.15*Math.cos(a), z=5104.8+3.15*Math.sin(a);
        put(x,z,1.48,0.93,FERN);
        for (let k=0;k<7;k++) put(x+1.13*Math.cos(k*0.898),z+1.13*Math.sin(k*0.898),1.08,0.67,LIME);
      }
      for (let i=0;i<12;i++) put(-1968.6+1.45*Math.cos(i*0.524),5120.5+1.45*Math.sin(i*0.524),0.96,0.62,SHRUB);
    } else {
      // Inward ribbons turn with each mapped edge instead of crossing a
      // junction as the former 38 m rectangle did. Low tips preserve views.
      for (let i=0;i<ring.length;i++) {
        const a=ring[i], b=ring[(i+1)%ring.length];
        const len=Math.hypot(b[0]-a[0],b[1]-a[1]);
        if (len<0.5) continue;
        const tx=(b[0]-a[0])/len, tz=(b[1]-a[1])/len;
        const sign=pointInRing((a[0]+b[0])/2-tz*0.1,(a[1]+b[1])/2+tx*0.1,ring)?1:-1;
        for (let s=0.5;s<len;s+=1.09) {
          put(a[0]+tx*s-sign*tz*1.18,a[1]+tz*s+sign*tx*1.18,1.15,0.48,SHRUB);
          if (i%2===0) put(a[0]+tx*s-sign*tz*2.35,a[1]+tz*s+sign*tx*2.35,1.04,0.58,LIME);
        }
      }
    }
    queue(rows);
  }

  const hedge=[];
  for (const [id,bands,anchors] of PARC_SCREEN) {
    const road=roads.getRoad(id);
    if (!road) continue;
    const at=(s,offset) => {
      if (s>road.totalLen) return null;
      const p=samplePolylineAt(road.pts,road.cumLen,s);
      const x=p.x+p.tz*(road.hw+offset), z=p.z-p.tx*(road.hw+offset);
      return frontage(x,z) ? [x,z] : null;
    };
    for (const [a,b] of bands) {
      for (let d=a;d<b;d+=0.89) {
        const p=at(d,3.45);
        if (p) bush(hedge,...p,0.97,0.81,SHRUB,'shrub',0.17);
      }
    }
    for (const [i,s] of anchors.entries()) {
      const p=at(s,4.59);
      if (p) plant(...p,['palem','mahoni','ketapang_tier','angsana'][i%4],0.89,0.14);
    }
  }
  queue(hedge);


  const grove=[];
  if (hasHabitat) for (const [i,[x,z,sp,goal]] of HABITAT.entries()) {
    if (!habitat(x,z)) continue;
    plant(x,z,sp,goal,0.24);
    const rotation = i*2.65;
    for (let n=0;n<6;n++) {
      const a=rotation+n*0.74, r=n%2===0?1.95:1.48;
      const px=x+Math.cos(a)*r, pz=z+Math.sin(a)*r;
      if (!habitat(px,pz)) continue;
      bush(grove,px,pz,1.10,n%2?0.72:1.06,n%2?LIME:FERN,n%2?'shrubGrass':'shrubPalm',0.24);
    }
  }
  queue(grove);
  batches.forEach((rows,i) => ctx.streetStreamer?.enqueueShrubs?.('scbd-gardens-'+i,rows));
}
