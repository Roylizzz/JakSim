// Section limits along the atlas (+z south), not hard-coded parallel curbs.
// The Jaya parcel, Sarinah landings, forecourt entries and cross streets
// own the gaps. Depth is a budget, never a claim on someone's front door.
const EAST = [
  [-267,-65,5.6], [-8,72,5.8], [103,166,5.2], [215,272,6.1],
  [294,351,6.2], [402,446,5.0], [489,531,5.4], [554,616,6.5],
  [626,680,6.6], [694,742,6.0], [754,830,6.0], [844,922,6.5], [934,976,6.1],
];
const WEST = [
  [-272,-63,6], [-8,86,6], [112,184,5.6], [198,248,5.8],
  [399,422,4.4], [436,447,4.4], [491,560,4.7], [596,670,6.4], [682,748,6.1],
  [762,868,6.4], [878,954,6.4],
];
const pathTypes = new Set(['footway','steps','pedestrian','path','cycleway']);
const main = r => r.c === 'primary' && /\bThamrin\b/i.test(r.n);
const inSection = z => z >= -272 && z <= 976;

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
    if (r.y || r.underpass || !pl?.p) continue;
    const route=main(r) ? 1 : r.c==='busway' ? 2 : 0;
    for (let i=1;i<pl.p.length;i++) {
      const a=pl.p[i-1], b=pl.p[i];
      const low=Math.min(a[1],b[1]), high=Math.max(a[1],b[1]);
      if (low>990 || high< -300 || Math.min(a[0],b[0])> -300 || Math.max(a[0],b[0])< -650) continue;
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
    if (l< -300 && r> -650 && t<998 && d> -298) buildings.push({pts:ctx.pts2(raw),l,r,t,d});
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
      (x> -526-pad && x< -509+pad && z>423-pad && z<435+pad) ||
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
      const slabs=Math.ceil((to-from)/6);
      for (let j=0;j<slabs;j++) {
        const a=from+(to-from)*j/slabs, b=from+(to-from)*(j+1)/slabs;
        const x0=edge(a), x1=edge(b);
        if (x0==null || x1==null || Math.abs(x1-x0)>1.25) continue;
        let d=depth;
        for (let k=0;k<=6;k++) {
          const x=x0+(x1-x0)*k/6, z=a+(b-a)*k/6;
          for (let u=2.1;u<=d+.35;u+=.7) {
            if (road(x+sign*u,z,.68,true) || building(x+sign*u,z,.68)
                || reserved(x+sign*u,z,.68)) { d=u-.5; break; }
          }
        }
        if (d>2.55) aprons.push([[x0+sign*1.99,a],[x0+sign*d,a],[x1+sign*d,b],[x1+sign*1.99,b]]);
      }
      const narrow=depth<5, n=Math.max(1,Math.round((to-from)/(narrow?15:17)));
      const pitch=(to-from)/n;
      function slot(kind,z,halfX,halfZ,idx) {
        const curb=edge(z);
        if (curb==null || z-halfZ<from || z+halfZ>to) return;
        // 2.1 m already drawn by roads.js, tactile centre at +1.08.
        // Furniture only on the extension, never over the tactile route.
        for (const offset of [3.25,4.3,5.35]) {
          const x=curb+sign*offset;
          if (offset+halfX>depth-.1 || !available(x,z,halfX,halfZ)) continue;
          const overhang=[z-halfZ,z+halfZ].some(zz=>{
            const e=edge(zz);
            return e==null || (x-e)*sign-halfX<2.25 || (x-e)*sign+halfX>depth;
          });
          if (overhang) continue;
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
    return placed;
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
  return {profile,road,building,reserved,available,plan,aprons,wahidBays};
}
