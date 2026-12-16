import { sarinahLanding, SARINAH_JPO } from './sarinah-jpo.js';
import { MRT_PORTAL_NODES } from './mrt-portals-plan.js';
import { biMarkerSightline } from '../landmarks/bi-sign-site.js';

// Section limits along the atlas (+z south), not hard-coded parallel curbs.
// The Jaya parcel, Sarinah landings, forecourt entries and cross streets
// own the gaps. Depth is a budget, never a claim on someone's front door.
const EAST = [
  [-267,-65,5.6], [-8,72,5.8], [215,272,6.1],
  [294,351,6.2], [402,446,5.0], [489,531,5.4], [554,616,6.5],
  [626,680,6.6], [694,742,6.0], [754,830,6.0], [844,922,6.5], [934,976,6.1],
  [982,1009,5.7], [1023,1049,6.1], [1064,1110,6.4], [1123,1151,5.6],
  // The HI circle has its own walking edge. Resume at the straight section.
  [1350,1399,6.3], [1426,1506,7.9], [1513,1531,7.8], [1578,1624,7.6],
  [1660,1711,8.3], [1717,1756,7.9], [1792,1821,8.1], [1832,1917,8.5], [1930,1980,8.2],
];
const WEST = [
  [-272,-63,6], [-8,86,6], [112,184,5.6], [198,248,5.8],
  [399,422,4.4], [436,447,4.4], [491,560,4.7], [596,670,6.4], [682,748,6.1],
  [762,820,6.4], [845,868,6.4], [878,954,6.4],
  // w453439715 at PI and the HI circle are built by their parcel owners.
  [1351,1384,6.5], [1396,1428,6.2], [1441,1474,6.7], [1487,1520,6.2],
  [1586,1646,8.8], [1673,1690,8.2], [1709,1732,8.6], [1748,1765,8.1],
  [1824,1850,8.1], [1877,1920,8.8], [1931,1984,8.6],
];
const pathTypes = new Set(['footway','steps','pedestrian','path','cycleway']);
const main = r => r.c==='primary' &&
  (r.n==='Jalan Mohammad Husni Thamrin'||r.n==='Jalan Jenderal Sudirman');
const inSection = z => z >= -280 && z <= 1997;
const portals=MRT_PORTAL_NODES.filter(p=>p.station==='bundaranHI'||p.station==='dukuhAtas');

// Replaces only unlocated random benches, pots and bins. Keep OSM drainage,
// lamps, signals and road names; the grade/crossing pass owns curb breaks.
export function isThamrinPromenade(r,x,z) {
  return inSection(z) && x > -560 && x < -435 && main(r);
}

function near(x,z,a,b,pad) {
  const dx=b[0]-a[0], dz=b[1]-a[1];
  const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));
  return (x-a[0]-t*dx)**2+(z-a[1]-t*dz)**2 < pad*pad;
}

// A small z-bucket index for this pass only; the global road index omits
// paths. Use the actual runtime polylines so filleted corners remain clear.
export function thamrinVerge(ctx) {
  const buckets=new Map(), at=z=>buckets.get(Math.floor(z/16))||[];
  for (const {r,pl} of ctx.ROADS||[]) {
    // Short canal bridges can be only 55 cm above grade (Wahid Hasyim).
    // Match roadIntel: those are not usable ground beneath a flyover.
    if (r.y>=2.2 || r.underpass || !pl?.p) continue;
    const route=main(r) ? 1 : r.c==='busway' ? 2 : 0;
    for (let i=1;i<pl.p.length;i++) {
      const a=pl.p[i-1], b=pl.p[i];
      const low=Math.min(a[1],b[1]), high=Math.max(a[1],b[1]);
      if (low>2020 || high< -324 || Math.min(a[0],b[0])> -300 || Math.max(a[0],b[0])< -650) continue;
      const hw=(r.w||3)*0.5, walk=pathTypes.has(r.c);
      const seg={a,b,hw,walk,route,low,high};
      for (let k=Math.floor((low-hw-4)/16);k<=Math.floor((high+hw+4)/16);k++) {
        if (!buckets.has(k)) buckets.set(k,[]);
        buckets.get(k).push(seg);
      }
    }
  }
  const buildings=[];
  for (const b of ctx.REC?.b||[]) {
    const raw=b.r?.[0];
    if (!raw || !raw.length) continue;
    // Reject far footprints before allocating new point pairs.
    const q=ctx.Qd || .5;
    let l=Infinity, t=Infinity, r=-Infinity, d=-Infinity;
    for (let i=0;i<raw.length;i+=2) {
      const x=raw[i]*q, z=raw[i+1]*q;
      l=Math.min(x,l); r=Math.max(x,r); t=Math.min(z,t); d=Math.max(z,d);
    }
    if (l< -300 && r> -650 && t<2020 && d> -324) buildings.push({pts:ctx.pts2(raw),l,r,t,d});
  }
  const road=(x,z,pad=0,driveOnly=false)=>at(z).some(s=>
    (!driveOnly || !s.walk) && near(x,z,s.a,s.b,s.hw+pad));
  function building(x,z,pad=0) {
    for (const {pts,l,r,t,d} of buildings) {
      if (x<l-pad || x>r+pad || z<t-pad || z>d+pad) continue;
      if (ctx.inRing(x,z,pts)) return true;
      for (let i=0,j=pts.length-1;i<pts.length;j=i++)
        if (near(x,z,pts[i],pts[j],pad)) return true;
    }
    return false;
  }
  function reserved(x,z,pad=0) {
    return (x> -527-pad && x< -463+pad && z>449-pad && z<487+pad) ||
      // CP201 hoarding, Sari Pacific's three access throats and the
      // pedestrian bypass are authored by sari-pacific-thamrin10.
      (x> -464-pad && x< -429+pad && z>93-pad && z<183+pad) ||
      (x> -458-pad && x< -440+pad && z>188-pad && z<275+pad) ||
      (x> -526-pad && x< -509+pad && z>423-pad && z<435+pad) ||
      // Hold back from portals even when this landmark is built before
      // initMrtPortals. Keep room for the stair run and threshold landing.
      portals.some(p=>Math.abs(x-p.x)<3.15+pad && Math.abs(z-p.z)<(p.lift?4:13.4)+pad) ||
      !!ctx.mrtPortals?.reserved?.(x,z,pad) ||
      !!ctx.thamrinFrontage?.reserved(x,z,pad);
  }
  function profile(z) {
    let left=Infinity,right=-Infinity,innerL=-Infinity,innerR=Infinity;
    let west=Infinity,east=-Infinity;
    for (const {a,b,hw,route,low,high} of at(z)) {
      if (!route || z<low || z>high || high-low<0.01) continue;
      const slope=(b[0]-a[0])/(b[1]-a[1]);
      if (Math.abs(slope)>.55) continue;
      const x=a[0]+slope*(z-a[1]), width=hw*Math.hypot(1,slope);
      left=Math.min(left,x-width); right=Math.max(right,x+width);
      if (route===1) { west=Math.min(west,x); east=Math.max(east,x); }
    }
    if (east-west<10) return null;
    const center=(west+east)*0.5;
    for (const {a,b,hw,route,low,high} of at(z)) {
      if (!route || z<low || z>high || high===low) continue;
      const slope=(b[0]-a[0])/(b[1]-a[1]);
      const x=a[0]+slope*(z-a[1]), w=hw*Math.hypot(1,slope);
      if (x<center) innerL=Math.max(innerL,x+w);
      else innerR=Math.min(innerR,x-w);
    }
    return {left,right,median:(innerL+innerR)/2,clear:innerR-innerL};
  }
  const hasBiSign=ctx.REC?.b?.some(b=>b.id==='w499205077');
  const lights=(ctx.LAMPS||[]).filter(([x,z])=>x> -650 && x< -300 && inSection(z));
  const placed=[], aprons=[];
  let built=false;
  // Bound a longitudinal footprint by a union of covering discs, including
  // the far corners. Checking only its centre let troughs enter driveways.
  function available(x,z,halfX,halfZ) {
    const n=Math.max(1,Math.ceil(halfZ*2/.56)), pad=Math.hypot(halfX,halfZ/n)+.06;
    for (let i=0;i<n;i++) {
      const pz=z+halfZ*((2*i+1)/n-1);
      if (reserved(x,pz,pad) || road(x,pz,pad) || building(x,pz,pad)) return false;
    }
    if (lights.some(([lx,lz])=>Math.abs(x-lx)<halfX+.25 && Math.abs(z-lz)<halfZ+.25)) return false;
    return !placed.some(p=>Math.abs(p.x-x)<p.halfX+halfX+.22 && Math.abs(p.z-z)<p.halfZ+halfZ+.22);
  }
  function plan() {
    if (built) return placed;
    built=true;
    for (const sign of [-1,1]) for (const [from,to,depth] of sign<0 ? WEST : EAST) {
      const edge=z=>sign<0 ? profile(z)?.left : profile(z)?.right;
      // Extend the existing 2.1 m shader-paved footway inland. Keep that
      // tactile band and kerb visible and do not cap service-road mouths.
      const spans=[], slabs=Math.ceil((to-from)/4);
      // Between Topas' frontage lane and Thamrin a coarse 70 cm step
      // discards almost the entire planting strip. Fit a flush grate here.
      const topas=sign<0 && from===491;
      const civic=sign<0 && (from===399 || from===436);
      const flush=topas || civic;
      const step=flush ? .08 : .7, pad=flush ? .12 : .68;
      for (let j=0;j<slabs;j++) {
        const a=from+(to-from)*j/slabs, b=from+(to-from)*(j+1)/slabs;
        const x0=edge(a), x1=edge(b);
        if (x0==null || x1==null || Math.abs(x1-x0)>1.25) continue;
        let d=depth;
        for (let k=0;k<=6;k++) {
          const x=x0+(x1-x0)*k/6, z=a+(b-a)*k/6;
          for (let u=2.1;u<=d+(flush ? 0 : .35);u+=step) {
            if (road(x+sign*u,z,pad,true) || building(x+sign*u,z,pad)
                // The civic walk reservation is for street furniture.
                // Continue paving under that walk, not into a driveway.
                || (reserved(x+sign*u,z,pad) &&
                  !(civic && ctx.thamrinFrontage?.onPath?.(x+sign*u,z,pad)))) {
              d=u-(flush ? step : .5); break;
            }
          }
        }
        if (d>(flush ? 2.13 : 2.55)) {
          aprons.push([[x0+sign*1.99,a],[x0+sign*d,a],[x1+sign*d,b],[x1+sign*1.99,b]]);
          spans.push({a,b,x0,x1,d});
        }
      }
      // Require support over the full bay, not two endpoint samples.
      // A tapered slab can shrink behind a driveway even when the nominal
      // depth and the middle of a bench both appear clear.
      function supported(x,z,hw,hl) {
        let start=z-hl;
        for (const {a,b,x0,x1,d} of spans) {
          if (b<=start) continue;
          if (a>start+1e-6) return false;
          const end=Math.min(b,z+hl);
          for (const s of [start,end]) {
            const u=sign*(x-x0-(x1-x0)*(s-a)/(b-a));
            if (u-hw<2.25 || u+hw>d-.04) return false;
          }
          if (end>=z+hl-1e-6) return true;
          start=end;
        }
        return false;
      }
      if (flush) {
        // Narrow planted gaps outside the Bawaslu fence and between the
        // Topas service loop and arterial. Check the final tree system's
        // 62 cm trunk margin as well as support for the visible grate.
        const sites=topas ? [512,521,530,538,558] : from===399 ? [403,413] : [441];
        for (const z of sites) {
          const x=edge(z)-(topas?2.59:3.35), halfX=.295, halfZ=.59;
          if (Number.isFinite(x) && !road(x,z,.62,true) && !ctx.thamrinFrontage?.treeConflict?.(x,z)
              && available(x,z,halfX,halfZ) && supported(x,z,halfX,halfZ))
            placed.push({x,z,halfX,halfZ,sign,idx:z,kind:'tree',narrow:true,grate:true,civic});
        }
        continue;
      }
      const narrow=depth<5, n=Math.max(1,Math.round((to-from)/(narrow?15:17)));
      const pitch=(to-from)/n;
      function slot(kind,z,halfX,halfZ,idx) {
        const curb=edge(z);
        if (curb==null || z-halfZ<from || z+halfZ>to) return;
        // 2.1 m already drawn by roads.js, tactile centre at +1.08.
        // Furniture only on the extension, never over the tactile route.
        // South of HI the first strip beyond the kerb may instead be
        // a two-metre bicycle lane. Leave room for a walk *after* it.
        const bike=sign<0 ? z>=1525.5 : z>=1408.5;
        for (const offset of bike?[5.55,6.65,7.5]:[3.25,4.3,5.35]) {
          const x=curb+sign*offset;
          if (hasBiSign && sign<0 && kind==='bed' && biMarkerSightline(x,z,halfX,halfZ)) continue;
          if (offset+halfX>depth-.1 || !available(x,z,halfX,halfZ)) continue;
          if (!supported(x,z,halfX,halfZ)) continue;
          placed.push({x,z,sign,kind,halfX,halfZ,idx,narrow});
          return;
        }
      }
      for (let i=0;i<n;i++) {
        const z=from+(i+.5)*pitch, index=i+Math.round(from)+300;
        slot('tree',z-.32*pitch,.87,1.00,index);
        if (pitch<12) continue;
        if ((i+n)%3!==1) slot('bed',z,.79,1.95,index);
        else slot('bench',z,.52,1.19,index);
        if (i%3===1 || n===1) slot('bin',z+.235*pitch,.4,.61,index);
        if (i%2===0) slot('lamp',z+.345*pitch,.33,.34,index);
      }
    }
    // Two short, estimated service covers back onto Lippo's private
    // loop. Keep a walk to the mapped footway; do not join car lanes.
    const hasCover=id=>ctx.REC?.b?.some(b=>b.id===id&&!b.n&&
      (b.t==='roof'||(!b.t&&b.cf==='low'&&b.heightSource==='missing_procedural_estimate')));
    if(hasCover('ov_2913bfd7d1') && hasCover('ov_a575c3fa79') &&
        ctx.ROADS?.some(({r})=>r.id==='w537312091')) {
      const coverWalk=[[-543,586.57],[-529,586.57],[-529,583.59],[-524.39,583.59],[-524.5,588.59],[-543,588.59]];
      if(coverWalk.every(([x,z])=>!road(x,z,.39,true)))aprons.push(coverWalk);
    }
    // Continue the two raised pavements to the actual stair feet. No
    // furniture in the transfer area and no second JPO or routing graph.
    if (ctx.ROADS?.some(({r})=>r.id===SARINAH_JPO)) for (const sign of [-1,1]) {
      const {foot:[x,z]}=sarinahLanding(sign>0,0);
      const a=z-3.4, b=z+.72, end=x+sign*1.34;
      const curb=s=>sign<0 ? profile(s)?.left : profile(s)?.right;
      const c=curb(a), d=curb(b);
      if (c==null || d==null || sign*(end-c)<2.1 || sign*(end-d)<2.1) continue;
      aprons.push([[c+sign*1.99,a],[end,a],[end,b],[d+sign*1.99,b]]);
    }
    return placed;
  }
  // The later CFD scatter has its own RNG, but not a second right to
  // replant the same kerb, cycle track, median or pedestrian through-way.
  function publicEdge(x,z,pad=0) {
    if (!inSection(z) || x< -562-pad || x> -418+pad) return false;
    const p=profile(z);
    const shoulder=z>=1408.5 ? 9 : 7;
    return !!p && x>p.left-shoulder-pad && x<p.right+shoulder+pad;
  }
  function refuges() {
    const rows=[];
    // Only plant continuous residual space BETWEEN the actual opposing
    // envelopes. Skip the station boxes, crossings and CP201 work fronts.
    for (let i=0,z=-265;z<969;z+=13.5,i++) {
      if ((z> -65 && z<11) || (z>336 && z<550) || (z>247 && z<307)) continue;
      const p=profile(z);
      if (!p || p.clear<3.45) continue;
      const x=p.median;
      const tree=i%3!==1;
      if(tree && available(x,z,1.38,1.45))rows.push({x,z,tree,idx:i});
      // Split beds give irregular rhythm and leave sight lines
      // through to the opposite carriageway. Never span a refuge walk.
      for(const dz of tree?[-3.9,3.9]:[0]){
        const at=profile(z+dz);
        if(!at || at.clear<3.35 || !available(at.median,z+dz,.76,1.96))continue;
        rows.push({x:at.median,z:z+dz,tree:false,idx:i+(dz<0?1:0)});
      }
    }
    return rows;
  }
  function wahidBays() {
    const bays=[];
    // Outer strips only. Break the rhythm at the crossing and service mouths.
    const strips=[
      [-451,-419,366.8,1],[-402,-329,368.6,1],
      [-451,-432,396.3,-1],[-417,-382,396.1,-1],[-347,-309,392.9,-1],
      [-607,-566,356.1,1],[-613,-609,380.1,-1],[-598,-590,380.1,-1],[-558,-550,378.2,-1],
    ];
    for(const [from,to,z,side] of strips) {
      for(let x=from,i=0;x<=to;x+=5.6,i++) {
        const kind=['tree','bench','bed','tree','bin','bed'][i%6];
        const halfX=kind==='bin'?.6:1.25,halfZ=kind==='bench'?.48:.72;
        if(!available(x,z,halfX,halfZ)) continue;
        bays.push({x,z,side,kind,halfX,halfZ,idx:i});
      }
    }
    return bays;
  }
  return {profile,road,building,reserved,available,plan,aprons,wahidBays,publicEdge,refuges};
}
