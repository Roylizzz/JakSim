// The three home corners all meet the shared training court. Fit the clay
// against their TWO sidelines, not the centre of the outfield. Approximate
// positions in world metres; see docs/research/gbk-softball-stands.md.
export const GBK_SOFTBALL_FIELDS = Object.freeze({
  w403720898:{mound:[-2486.919,4395.043], home:[-2497.117,4402.658], radius:20.1, bases:18.29},
  w403720899:{mound:[-2481.931,4444.268], home:[-2489.038,4434.749], radius:18.0, bases:16.76},
  w403720909:{mound:[-2526.044,4425.847], home:[-2515.846,4418.232], radius:19.8, bases:18.29},
});

// The tribune and both atlas variants share this frame. Export the
// assembled world rings so grounds, team bays and planting use one boundary.
export const GBK_SOFTBALL_FRAME = Object.freeze([-2525.5,4382.375,.144]);
const [cx,cz,az]=GBK_SOFTBALL_FRAME;
const onCourt=([u,v])=>[cx+u*Math.cos(az)-v*Math.sin(az),cz+u*Math.sin(az)+v*Math.cos(az)];
export const GBK_SOFTBALL_APRONS = Object.freeze([
  [[22.72,25.05],[104.8,25.05],[104.8,37.64],[39.9,37.64],
    [34.25,44.35],[35.6,106.9],[22.78,106.9]],
  [[-19.9,20.14],[19.8,20.14],[22.72,25.05],[22.72,31.4],
    [18.3,25.94],[-19.9,25.71]],
  [[20.61,-37.8],[21.82,-37.8],[22,19.95],[28.48,25.05],[22.72,25.05],
    [20.61,20.07]],
].map(r=>r.map(onCourt)));

export function inGbkField(x,z,ring){
  let inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [a,b]=ring[i], [c,d]=ring[j];
    if((b>z)!==(d>z) && x<(c-a)*(z-b)/(d-b)+a) inside=!inside;
  }
  return inside;
}

const dist = (a, b) => Math.hypot(a[0]-b[0], a[1]-b[1]);
const lerp = (a, b, t) => [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t];

// A post at every real corner, including the short chamfer behind home.
// Each of the two long foul-side fences has a pedestrian gate. The screen
// rises around the home corner instead of floating beside the batter.
function fenceRuns(ring, home) {
  const runs = [];
  for(let i=0; i<ring.length; i++){
    const a=ring[i], b=ring[(i+1)%ring.length], L=dist(a,b);
    if(L<.01)continue;
    const intervals = [[0,L]];
    if(L>38 && Math.min(dist(a,home),dist(b,home))<17){
      const door=dist(a,home)<dist(b,home)?19:L-19;
      intervals.splice(0,1,[0,door-.95],[door+.95,L]);
    }
    for(const [s,e] of intervals){
      const n=Math.ceil((e-s)/4.9);
      for(let j=0;j<n;j++){
        const p=lerp(a,b,(s+(e-s)*j/n)/L), q=lerp(a,b,(s+(e-s)*(j+1)/n)/L);
        const behind=Math.min(dist(p,home),dist(q,home));
        const high=behind<20, outer=behind>36;
        runs.push({a:p,b:q,h:high?6.8:outer?4.2:2.75,gateStart:s>0 && j===0,gateEnd:e<L && j===n-1});
      }
    }
  }
  return runs;
}

// Each of these three mapped pitches is star-shaped about its pitching plate.
// Subdivide every boundary edge and include its exact circle intersections.
// A ray stops at the mapped edge when the infield touches the backstop.
// The two skins then meet on precisely the same vertices, with no stacked
// discs, hidden grass or warning strip all the way around the outfield.
function groundRays(ring,centre,radius) {
  const rays=[];
  for(let i=0;i<ring.length;i++){
    const a=ring[i], b=ring[(i+1)%ring.length], L=dist(a,b);
    if(L<.01)continue;
    const n=Math.ceil(L/3.4), cuts=Array.from({length:n},(_,k)=>k/n);
    const t=((centre[0]-a[0])*(b[0]-a[0])+(centre[1]-a[1])*(b[1]-a[1]))/(L*L);
    const h=radius*radius-dist(lerp(a,b,t),centre)**2;
    if(h>0)for(const k of [t-Math.sqrt(h)/L,t+Math.sqrt(h)/L]){
      if(k>0 && k<1 && Math.abs(k*n-Math.round(k*n))*L/n>.03)cuts.push(k);
    }
    cuts.sort((x,y)=>x-y);
    for(const q of cuts){
      const p=lerp(a,b,q), r=dist(p,centre);
      rays.push({outer:p, clay:r>radius+1e-7?lerp(centre,p,radius/r):p});
    }
  }
  return rays;
}

export function planGbkSoftball(site,ring){
  const hx=site.home[0],hz=site.home[1];
  if(!inGbkField(hx,hz,ring) || !inGbkField(...site.mound,ring))return null;
  const yaw=Math.atan2(site.mound[1]-hz,site.mound[0]-hx);
  const foulEdges=[yaw-Math.PI/4,yaw+Math.PI/4];
  const along=(a,r)=>[hx+r*Math.cos(a),hz+r*Math.sin(a)];
  const lines=foulEdges.map(a=>{
    let run=0;
    while(run<120 && inGbkField(...along(a,run+1),ring))run++;
    return [a,Math.max(0,run-1)];
  });
  const bases=[site.home,...foulEdges.map(a=>along(a,site.bases)),along(yaw,Math.SQRT2*site.bases)];
  const rays=groundRays(ring,site.mound,site.radius);
  return {yaw, rays, clay:rays.map(r=>r.clay), lines, bases:bases.filter(([x,z])=>inGbkField(x,z,ring)), fence:fenceRuns(ring,site.home)};
}
