import * as THREE from 'three';
import { trimBumbuSatuRing } from './senopati-bend-courts.js';
import { submitScbdPlanting } from './scbd-planting-batch.js';
import { getRoadCorridorIntel } from '../road-corridor-intel.js';
import { distToRingBoundary, pointInRing, strutBetween } from '../arch/tectonic-kernel.js';
import { balitungLane, parkWalk } from '../streetscape/balitung-verges.js';
import { gunawarmanCuts, gunawarmanSection } from '../streetscape/gunawarman-verges.js';
import { senopatiCuts, senopatiSection } from '../streetscape/senopati-verges.js';

// The orientation of LK.frame is the inverse of the streetscape's +left.
// Work in road chainage and sign the local lateral coordinate exactly once.
// Keep the owner kerb (+.05..+.27), the .22 sidewalk underneath, and the
// native walking graph. No new transport links or fictitious route stops.
export function buildSouthStreet(ctx, m, nightPool, occ) {
  buildSenopatiStreet(ctx,m,nightPool,occ);
  buildGunawarmanStreet(ctx,m,nightPool,occ);
}

export function buildSenopatiStreet(ctx, m, nightPool, occ) {
  buildVerge(ctx,m,nightPool,occ,false);
}

export function buildGunawarmanStreet(ctx, m, nightPool, occ) {
  buildVerge(ctx,m,nightPool,occ,true);
}

function buildVerge(ctx, m, nightPool, occ, gunawarman) {
  const intel = getRoadCorridorIntel(ctx);
  if (!intel) return;
  const { frame, box, quad, tris } = ctx.LK;
  const put = (material,g) => ctx.LMK.put(material,g,-1);
  const beds = [], lights = [], trees = [];
  let westLip, eastLip;
  const sites = occ.filter(([,x0,x1,z0,z1])=>gunawarman
    ? x0 < -1980 && x1 > -2480 && z0 < 6150 && z1 > 5220
    : x0 < -1930 && x1 > -2470 && z0 < 5370 && z1 > 5000);
  // The original NW corner of w124080224 crosses the asphalt. Use the
  // parcel owner's actual clipped ring at that elbow, retaining every
  // neighboring obstruction and the untouched global occupancy index.
  const bumbu = !gunawarman && sites.find(([r,x0,x1,z0,z1,id])=>
    x0===-2198 && x1===-2171.5 && z0===5213 && z1===5241.5 &&
    (r.length===4 || r.length===5) && (!id || id==='w124080224'));
  if (bumbu) sites[sites.indexOf(bumbu)]=[trimBumbuSatuRing(ctx,bumbu[0]), ...bumbu.slice(1)];
  const building = (x,z,pad) => {
    if (ctx.inBld && !(bumbu && x>-2201 && x<-2191 && z>5209 && z<5223)) return ctx.inBld(x,z,pad);
    return sites.some(([rg,x0,x1,z0,z1])=> x>=x0-pad && x<=x1+pad && z>=z0-pad && z<=z1+pad &&
      (pointInRing(x,z,rg) || distToRingBoundary(x,z,rg)<pad));
  };

  // Real through routes only. Native 6–8 m road envelopes are narrower
  // than the study ROW; reduce shoulder width, never widen over a shop.
  for (const rd of ctx.ROADS) {
    const {r,pl,y0} = rd;
    const profile = gunawarman ? gunawarmanSection(r) : senopatiSection(r);
    if (!profile || !Number.isFinite(y0)) continue;
    const hw = r.w / 2, lane = profile === 'lane', fork = profile === 'fork';
    const local=balitungLane(r), retail=r.id==='w650428282';
    const jiwa=r.id==='w650564071', daksa=r.id==='w27989892';
    const joined=local || retail || jiwa || fork;
    const edge = hw + (lane ? (local ? .9 : .77) : 2.10);
    const posts = ctx.gunawarmanPosts?.get(r.id);
    const others = { driveOnly:false, maxDist:7, excludeIds:new Set([r.id]) };
    const own = { driveOnly:false, maxDist:7 };
    const blocks = (x,z,pad) => intel.minGroundEdgeClearance(x,z,others) < pad || building(x,z,pad);
    const crossing = r.id === 'w650428282' ? ctx.scbdLoop?.accessCuts?.get(r.id) : undefined;
    for (const side of [1,-1]) {
      // The inner edge of the fork is carriageway, not spare frontage.
      if (jiwa && side===-1) continue;
      const shortArm=r.id==='w760603601' && side===-1;
      const belitung=shortArm || (local && r.id==='w652015785' && side===1);
      const bike = profile === 'west' || (profile === 'east' && side === 1);
      const cuts = (gunawarman ? gunawarmanCuts(rd,side) : senopatiCuts(rd,side)) || [];
      if (Number.isFinite(crossing)) cuts.push([crossing-2,crossing+2]);
      // Reserve Senopati TPB and the paired stop_position. Their shelter
      // and sign already have a specific owner (transjakarta-haltes.js).
      const reserve = senopatiCuts(rd,side,true)||[];
      if (retail) reserve.push([41,53]);
      if (gunawarman) {
        reserve.push(...(gunawarmanCuts(rd,side,true)||[]));
        // Bus platforms and their paired stop_position nodes, the hotel's
        // own street trees and the Gunawarman 35 forecourt.
        if (r.id==='w28191657') {
          for (const [z,pad] of (side===1 ? [[5607.5,8],[6006.5,6.6]] : [[5686,16]])) {
            for (let j=1;j<pl.p.length;j++) {
              const [,,,tz]=pl.at(pl.c[j-1]), startZ=pl.p[j-1][1];
              if (z<=startZ && z>=pl.p[j][1] && tz<0) {
                const a=pl.c[j-1]+(z-startZ)/tz;
                reserve.push([a-pad,a+pad]);
              }
            }
          }
        }
        if (r.id==='w652042270' && side===-1) reserve.push([83,128]);
        if (r.id==='w745183844') reserve.push([0,21]);
      }
      if (!lane && posts) for(const [sd,s] of posts) if(sd===side) reserve.push([s-2,s+2]);
      if (r.id==='w457855456' && side===-1) reserve.push([16,38]); // Bumbu Satu
      if (retail && side===-1) reserve.push([0,20.4],[33.6,46.6]); // two wide corner entries
      if (r.id === 'w28197757' && side === -1) reserve.push([201,pl.L]);
      if (r.id === 'w651967814' && side === 1) reserve.push([59,pl.L]);
      // Leave the acute triangular merge between the west arm of
      // Gunawarman and the Senopati continuation entirely open.
      if (fork && side === -1 && r.id === 'w651967814') reserve.push([41,pl.L]);
      const unobstructed = (s,pad) => !reserve.some(([a,b])=>s+pad>a && s-pad<b);
      let next = lane ? 12 : (side===1 ? 9 : 18);
      let phase = side===1 ? 0 : 2;
      let nextInlet = side===1 ? 4 : 10;
      for (let i=1; i<pl.c.length; i++) {
        const start = pl.c[i-1], stop = pl.c[i];
        const [x,z,dx,dz] = pl.at(start);
        const f = frame(x,z,Math.atan2(dz,dx));
        const P = (s,d) => f.P(s-start,-side*d);
        const B = (mat,s,d,h,l,t,w) => put(mat,box(f,s-start,-side*d,h,l,t,w));
        // Inlaid surfaces need one top face, not six-sided boxes.
        const face = (s,d,h,l,w) => {
          const u=s-start, v=-side*d;
          return quad(f.P3(u-l/2,v-w/2,h), f.P3(u-l/2,v+w/2,h),
                      f.P3(u+l/2,v+w/2,h), f.P3(u+l/2,v-w/2,h));
        };
        // Keep adjacent strips inside their angle bisectors, including
        // inside corners on the filleted residential bends.
        const trim = s => {
          const [,,tx,tz] = pl.at(s);
          return .01 + edge*Math.abs(dx*tz-dz*tx)/Math.max(.2,1+dx*tx+dz*tz);
        };
        // Miter adjoining Balitung channel covers at the same signed road
        // normal as the asphalt. Otherwise a filtered bend leaves a wedge
        // of grass in the parking cut. Keep the normal trim elsewhere.
        const turn=local && x===-2135 && z===5352.5 && parkWalk(r.id,side,start)>0;
        const across=(s,d,y)=>{
          // At the shared II/III node both park walks turn on the angle
          // bisector instead of leaving a grass square between endpoints.
          // cot(angle / 2) for the two mapped vectors [-.5,-63.5], [130.5,-2].
          if (turn && s===start+4.25) return f.P3(d*1.00748,-side*d,y);
          // North walk wraps the split Belitung I junction. Both roads
          // start here, but one is drawn in the reverse direction.
          if (belitung && s===0)
            return f.P3(d*Math.tan((Math.atan2(7,11)-Math.atan2(5.5,13.5))*.5),-side*d,y);
          // The short Jiwa frontage and the retail row meet on the
          // bisector of (10,3.5) and (34.5,15), not at square end caps.
          if (side===1 && ((jiwa && s===pl.L) || (retail && s===0)))
            return f.P3(s-start+(jiwa?1:-1)*d*Math.tan((Math.atan2(15,34.5)-Math.atan2(3.5,10))*.5),-side*d,y);
          if (!joined || (s!==start && s!==stop)) return f.P3(s-start,-side*d,y);
          const [,,tx,tz]=pl.at(s===start?start-.001:stop);
          return f.P3(s-start+side*d*(dx*tz-dz*tx)/Math.max(.2,1+dx*tx+dz*tz),-side*d,y);
        };
        const apron = (jiwa || retail) && side===1;
        const a = turn ? start+4.25 : i===1 ? (apron || belitung ? 0 : lane ? 3.4 : 1.9) : joined ? start : start+trim(start-.001);
        const b = i===pl.c.length-1 ? pl.L-(jiwa ? 0 : lane ? 3.4 : 1.9) : joined ? stop : stop-trim(stop);
        if (b-a < (joined ? .08 : .65)) continue;
        const spans = [a,b];
        for (const cut of lane && gunawarman ? reserve : cuts)
          for (const u of [cut[0],cut[1]]) if (u>a && u<b) spans.push(u);
        // A walking reservation is not a cut: snap a boundary within
        // the miter itself to the existing end, never invert a thin face.
        if (retail) for (const [lo,hi] of reserve) for (const u of [lo,hi])
          if (u>a+.35 && u<b-.35 && !cuts.some(([a,b])=>u>=a && u<=b)) spans.push(u);
        spans.sort((u,v)=>u-v);
        // An interval that touches another way, a building or a
        // neighbouring sidewalk drops back to native ground.
        const span = (lo,hi) => {
          const s = (lo+hi)*.5, length = hi-lo-.024;
          if (length < (joined ? .05 : .36)) return;
          const dipped = cuts.some(([l,h])=>s>=l && s<=h);
          const park=local && parkWalk(r.id,side,s);
          const oldRow=belitung && s<125;
          const lip=oldRow ? 1.12 : daksa && dipped ? 1.61 : (park || edge-hw);
          const limit=hw+lip;
          // On the *back* of a T the side street stops at the axis:
          // its round distance field is not a curb on the far pavement.
          // Retain a hard asphalt exclusion even at a reserved threshold.
          const landing=joined && !unobstructed(s,0);
          const backOfT=local && ((r.id==='w28207656' && side===-1) ||
            (r.id==='w756604723' && side===1) || (r.id==='w652015785' && side===1));
          const margin=landing || backOfT || shortArm || (apron && s<10.6) ? .08 : lane ? .83 : (gunawarman ? .84 : 2.13);
          const mid = (hw+.29+limit)*.5;
          const elbow = r.id==='w457855456' && side===-1 && s>20 && s<36;
          const clear = !blocks(...P(s,mid), (limit-hw-.29)*.5+.05)
            && [lo,s,hi].every(t=>intel.minGroundEdgeClearance(...P(t,mid),others) > margin+(limit-mid)
               && !building(...P(t,limit),elbow ? .035 : .15)
               && intel.minGroundEdgeClearance(...P(t,hw+.29),own) > .22);
          if (!clear) {
            if (hi-lo>1.8) { span(lo,s); span(s,hi); }
            return;
          }
          // One surface for each host interval. Orient top faces toward +Y
          // on *both* signed verges, including the southern retail returns.
          const ribbon=(inner,outerA,outerB,low,high)=>{
            const c=across(lo,hw+inner,low), d=across(hi,hw+inner,low);
            const e=across(hi,hw+outerB,high), g=across(lo,hw+outerA,high);
            return side===1 ? quad(c,d,e,g) : quad(d,c,g,e);
          };
          const paving=(outerA,outerB,top)=>{
            const lid=ribbon(.29,outerA,outerB,top,top);
            const foot=([x,,z])=>[x,.16,z];
            put(m.paving,tris([...lid,...quad(lid[1],lid[0],foot(lid[0]),foot(lid[1])),
              ...quad(lid[5],lid[2],foot(lid[2]),foot(lid[5]))]));
          };
          if (local || shortArm) {
            if (dipped) {
              const span=oldRow ? 1.12 : r.id==='w1047091107' && side===1 ? .90 : .77;
              put(m.concrete,tris(ribbon(.04,span,span,y0+.008,oldRow ? .48 : .38)));
              return;
            }
            // Narrow covered drains for homes, a wider walk at the park.
            // The walking surface remains level across private footpaths.
            const depth=t=>park ? parkWalk(r.id,side,t)||lip : lip;
            const top=oldRow ? .48 : .46;
            paving(depth(lo),depth(hi),top);
            // A short tactile return, aligned with the actual two gate
            // paths; never mark a fictional street crossing at the park.
            if (park && landing) {
              const axis=r.id==='w756604723' ? s-.6 : s;
              put(m.tactile,tris([...face(axis,hw+.65,.474,.58,.59),
                ...face(axis,hw+1.52,.474,.315,1.12)]));
            }
            if (length>2.8 && s>nextInlet && unobstructed(s,.42) &&
                !posts?.some(([sd,t])=>sd===side && Math.abs(t-s)<.65)) {
              nextInlet=s+15;
              put(m.dark,tris(face(s,hw+.56,top+.014,.64,.35)));
              put(m.rib,tris([-.21,-.07,.07,.21].flatMap(u=>face(s+u,hw+.56,top+.030,.043,.34))));
            }
            return;
          }
          if (daksa && dipped) {
            put(m.concrete,tris(ribbon(.04,lip,lip,y0+.008,.46)));
            return;
          }
          if (lane) {
            // Flush covered channel, not a raised pedestrian boulevard.
            // Retain the actual turning radius and a traversable driveway.
            const half=gunawarman ? .365 : .38;
            if (gunawarman && !dipped && !unobstructed(s,0)) {
              // Flush covered channel continues into the private footpath.
              // Use a single slab per walk, not a duplicate ramp / crossing.
              B(m.paving,s,hw+.595,.16,length,.30,.61);
              return;
            }
            if (!gunawarman || dipped) {
              B(m.concrete,s,dipped ? limit-half : mid,.16,length,y0-.14,dipped ? 2*half : limit-hw-.29);
            } else {
              // Contiguous drain lids: top and the two long exposed
              // returns only. Omit buried undersides and internal caps.
              const a = face(s,mid,y0+.02,length,limit-hw-.29);
              const foot = ([x,,z])=>[x,.16,z];
              put(m.concrete,tris([...a, ...quad(a[2],a[1],foot(a[1]),foot(a[2])),
                                      ...quad(a[0],a[5],foot(a[5]),foot(a[0]))]));
            }
            if (!dipped && length>2.8 && (!gunawarman || s>nextInlet) &&
                !posts?.some(([sd,t])=>sd===side && Math.abs(t-s)<.65)) {
              nextInlet=s+15;
              put(m.dark,tris(face(s,mid,y0+.038,.64,.35)));
              put(m.rib,tris([-.21,-.07,.07,.21].flatMap(u=>face(s+u,mid,y0+.056,.043,.34))));
            }
            return;
          }
          if (dipped) {
            const through=retail && Math.abs(s-crossing)<2;
            const inside=through ? .01 : .04, y1=y0+(through ? .012 : .008);
            const y2=through ? y1 : gunawarman || retail ? .56 : .46;
            put(m.concrete,tris(ribbon(inside,2.1,2.1,y1,y2)));
            // The strip follows the fold in the concrete. A warning pad
            // turns to the existing lowered crossing on either verge.
            if (through) {
              put(m.tactile,tris(ribbon(.36,.85,.85,y1+.021,y1+.021)));
            } else if (!gunawarman) {
              const onRamp=d=>y1+(y2-y1)*(d-inside)/(2.1-inside)+.021;
              put(m.tactile,tris(ribbon(1.325,1.595,1.595,onRamp(1.325),onRamp(1.595))));
            }
            return;
          }
          if (retail || jiwa || fork) paving(2.1,2.1,.56);
          else B(m.paving,s,mid,.16,length,.40,limit-hw-.29);
          // Capture the ends of the walk, not the curved road endpoint
          // inside the other arm. Join them on the parcel side below.
          if (r.id==='w28197757' && side===-1 && hi>pl.L-9)
            westLip = [P(hi,hw+.29), P(hi,limit)];
          if (r.id==='w651967814' && side===1 && hi>pl.L-17)
            eastLip = [P(hi,hw+.29), P(hi,limit)];
          put(m.tactile,tris(retail || jiwa || fork ? ribbon(1.325,1.595,1.595,.581,.581)
            : face(s,hw+1.46,.581,length,.27)));
          if (bike && lo>6.5 && hi<pl.L-6.5) {
            // Profile is evaluated from the actual direction, not from
            // two copied left/right boxes at the junction.
            put(m.bike,tris(face(s,hw-.62,y0+.023,length,1.02)));
            put(m.cream,tris(face(s,hw-1.20,y0+.026,Math.min(length*.63,2.2),.105)));
          }
          if (length<2.18 || s<next || s>pl.L-6.6 || !unobstructed(s,1.5)) return;
          const d = hw+.66, [u,v] = P(s,d);
          if (building(u,v,1.3) || intel.minGroundEdgeClearance(u,v,others)<2.9) return;
          // Alternating pockets, never an artificial row of obstacles
          // in the walking strip. Static furniture uses one shared palette.
          if (gunawarman) {
            // Keep the yellow guide entirely clear, alternating recessed
            // inspection covers and planted pockets on the kerb side.
            const last = lights.at(-1);
            if (!last || Math.hypot(last[0]-u,last[1]-v)>31) {
              if (lights.some(([a,b])=>Math.hypot(u-a,v-b)<8)) return;
              lights.push([u,v]);
              lantern(ctx,m,u,v,f.a,side,true);
              nightPool(u,v,15);
            } else if (phase%2===0) {
              put(m.dark,tris(face(s,d,.577,.86,.52)));
              put(m.rib,tris([-.31,-.155,0,.155,.31].flatMap(t=>face(s+t,d,.594,.059,.47))));
            } else {
              put(m.soil,tris(face(s,d,.578,1.95,.53)));
              for(const n of [-1,0,1]) {
                const [px,pz] = P(s+n*.59,d);
                beds.push([px,.58,pz,f.a+n,.37,.35,.33,.18,.42+n*.035,.13,n?'shrub':'shrubPucuk']);
              }
            }
            ++phase;
            next=s+7.4;
            return;
          }
          if (phase===0) {
            if (lights.some(([a,b])=>Math.hypot(u-a,v-b)<8)) return;
            lights.push([u,v]);
            lantern(ctx,m,u,v,f.a,side,fork);
            nightPool(u,v,18);
          } else if (phase===1) {
            B(m.stone,s,d,.54,2.1,.22,.56);
            B(m.soil,s,d,.754,1.98,.04,.46);
            for(const n of [-1,0,1]){
              const [px,pz] = P(s+n*.59,d);
              beds.push([px,.79,pz,f.a+n,.40,.37,.35,.19,.41+n*.04,.12,n?'shrub':'shrubPucuk']);
            }
          } else if (phase===2) {
            for(const k of [-.62,.62]) B(m.dark,s+k,d,.55,.15,.41,.41);
            for(const k of [-.17,0,.17]) B(m.teak,s,d+k,.95,1.69,.075,.141);
            B(m.teak,s,d-.21,1.18,1.69,.17,.05);
            for (const k of [-.62,.62]) B(m.dark,s+k,d-.21,1.02,.06,.29,.06);
          } else {
            if (building(u,v,3.05) || ctx.isInOpenWater?.(u,v,1.35)) return;
            trees.push([u,v,'mahoni',.44,.46,2,.56]);
            B(m.soil,s,d,.552,1.09,.026,.61);
          }
          phase = (phase+1)%4;
          next = s+7.1;
        };
        for (let j=1;j<spans.length;j++) {
          const lo=spans[j-1], hi=spans[j];
          const count=Math.ceil((hi-lo)/(lane?(gunawarman?10.2:7.8):3.85));
          const step=(hi-lo)/count;
          for (let k=0;k<count;k++) span(lo+k*step,k===count-1 ? hi : lo+(k+1)*step);
        }
      }
    }
  }
  // Outside return at the acute merge. The inside verge is a live turn,
  // not a traffic island. Keep the western bakery walk connected to the
  // Gunawarman side without continuing the bike stripe across either arm.
  if (westLip && eastLip && westLip[0][0]<-2243 && eastLip[0][0]>-2240.5) {
    const join = [westLip, [[-2242,5179.76],[-2242.66,5181.40]],
      // On the mitered atlas the eastern pavement reaches farther
      // round the corner. Never back-track across an existing slab.
      ...[ [[-2239,5180.90],[-2239.71,5182.50]],
           [[-2236.5,5182.21],[-2237.42,5183.75]] ]
        .filter(([a,b])=>a[0]+.2<eastLip[0][0] && b[0]+.2<eastLip[1][0]), eastLip];
    if (join.flat().every(([x,z])=>!intel.isOnGroundCarriageway(x,z,.23) && !building(x,z,.2))) {
      const strip = (a,b,y) => join.flatMap((edge,i)=>{
        if (!i) return [];
        const p=([[x,z],[X,Z]],t)=>[x+(X-x)*t,y,z+(Z-z)*t];
        return quad(p(join[i-1],a),p(join[i-1],b),p(edge,b),p(edge,a));
      });
      put(m.paving,ctx.LK.ext([[...join.map(e=>e[0]),...join.map(e=>e[1]).reverse()]],.16,.56));
      put(m.tactile,tris(strip(.57,.72,.581)));
    }
  }

  if (gunawarman) {
    // Native park edges w28207639/40. Keep the mapped through path and
    // the western Gunawarman 2 stop clear. Native trees, not mesh proxies.
    for (const sign of [-1,1]) for (let z=5522;z<5657;z+=11) {
      if ((sign===1 && Math.abs(z-5574.5)<5) || (sign===-1 && Math.abs(z-5608)<8)) continue;
      const x=sign===1 ? -2198 + (z-5522)*.023 : -2214 + (z-5522)*.012;
      if (building(x,z,4) || intel.minGroundEdgeClearance(x,z,{driveOnly:false,maxDist:8})<3.5 ||
          ctx.isInOpenWater?.(x,z,1.35)) continue;
      trees.push([x,z,sign===1?'tabebuya_yel':'ketapang_tier',.51,.42,2]);
    }
  }
  ctx.state.EXTRA_TREES.push(...trees);
  if (beds.length) submitScbdPlanting(ctx,gunawarman?'gunawarman-verges':'senopati-frontages',beds);
}

// Awang ENR's 2023 photographs, Figs 2 & 6. The cyclist is a small
// pierced metal silhouette, not a texture or a floating billboard.
function lantern({LK,LMK},m,x,z,angle,side,fork) {
  const f = LK.frame(x,z,angle);
  const put = (material,g) => LMK.put(material,g,-1);
  const post = (mat,u,v,y,h,r,t) => put(mat,LK.cyl(...f.P(u,v),y,h,r,t,8));
  const link = (a,b,w,mat=m.dark) => put(mat,strutBetween(f.P3(...a),f.P3(...b),w,w));
  const h = fork ? 10.5 : 8.18;
  post(m.stone,0,0,.54,.39,.162,.123);
  post(fork?m.rib:m.dark,0,0,.91,h-.91,.1,.073);
  link([0,0,h-.93],[0,side*.71,h-.22],.108);
  link([0,side*.71,h-.22],[0,side*1.85,h-.22],.099);
  put(m.dark,LK.box(f,0,side*1.81,h-.32,.38,.15,.84));
  put(m.glow,LK.box(f,0,side*1.81,h-.37,.29,.06,.68));
  if (fork) {
    // Fig. 6: the spiral starts 3m above the walkway. One folded
    // ribbon rather than 19 intersecting solid struts per mast.
    const ribbon=[];
    const spiral = (i,y) => f.P3(.143*Math.cos(i*Math.PI/3),.143*Math.sin(i*Math.PI/3),3.56+i*.287+y);
    for (let i=1;i<=20;i++) ribbon.push(...LK.quad(spiral(i-1,0),spiral(i-1,.098),spiral(i,.098),spiral(i,0)));
    put(m.dark,LK.tris(ribbon,true));
    return;
  }
  // Dished pedestrian luminaire carried above the accessible strip.
  link([0,0,4.1],[0,-side*.93,3.68],.069);
  post(m.dark,0,-side*.93,3.54,.16,.37,.092);
  post(m.glow,0,-side*.93,3.47,.071,.22,.32);
  for(const u of [-1.12,-.36]) {
    const wheel = new THREE.TorusGeometry(.202,.029,3,9);
    put(m.dark,wheel.rotateY(f.ry).translate(...f.P3(u,0,6.12)));
  }
  link([-1.4,0,5.895],[0,0,5.895],.065);
  link([-1.16,0,5.895],[0,0,5.11],.074);
  for(const [a,b] of [
    [[-1.12,6.12],[-.83,6.39]], [[-.83,6.39],[-.36,6.12]],
    [[-.36,6.12],[-.51,6.57]], [[-.51,6.57],[-.92,6.72]],
    [[-.92,6.72],[-1.04,6.48]], [[-1.04,6.48],[-.74,6.21]],
    [[-.74,6.21],[-.84,6.01]],
  ]) link([a[0],0,a[1]],[b[0],0,b[1]],.067);
  post(m.dark,-.81,0,6.73,.19,.101,.089);
  post(m.gold,0,0,h,.33,.09,.024);
}
