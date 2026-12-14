import * as THREE from 'three';
import { PLINTH_EMBED_Y } from '../arch/tectonic-kernel.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { put3DText } from './text-3d.js';
import { submitScbdPlanting } from './scbd-planting-batch.js';

// Yamaha Music Center, Gatot Subroto Kav. 4. See docs/research/gatot-yamaha.md.
// In both atlases the drive enters perpendicular to the long south-west wall.
// Keep +u to the viewer's right, +v out into the court, regardless of ring order.
export function yamahaFront(LK, ring) {
  const side = LK.edges(ring, 25).find(e => e.n[0] < -.75 && e.n[1] > .45);
  if (!side) return null;
  const { a, b, l } = side;
  const f = LK.frame((a[0]+b[0])/2, (a[1]+b[1])/2, Math.atan2(a[1]-b[1], a[0]-b[0]));
  return { f, span:l };
}

// Raised ring and three tuning forks. The stems cross at different relief
// depths, not as three coincident decal planes.
function mark(f, put, mat, u, v, y) {
  const ring = new THREE.Shape();
  ring.absarc(0,0,.57,0,2*Math.PI,false);
  const hole = new THREE.Path();
  hole.absarc(0,0,.49,0,2*Math.PI,true);
  ring.holes.push(hole);
  const at = f.P3(u,v-.032,y);
  const relief = (shape,depth,a) => put(mat, new THREE.ExtrudeGeometry(shape, {
    depth, curveSegments:10, bevelEnabled:false,
  }).rotateZ(a).rotateY(f.ry).translate(...at));
  relief(ring,.126,0);
  const fork = new THREE.Shape([
    [-.032,.45], [.032,.45], [.032,.19], [.125,.10], [.125,-.39],
    [.069,-.39], [.069,.074], [0,.135], [-.069,.074], [-.069,-.39],
    [-.125,-.39], [-.125,.10], [-.032,.19],
  ].map(([x,y]) => new THREE.Vector2(x,y)));
  for (let i=0;i<3;i++) relief(fork,.121+i*.009,2*Math.PI*i/3);
}

function court(ctx, f, m, fid) {
  const { roadIntel, LK, ROADS } = ctx;
  const lane = ROADS?.find(o=>o.r?.id==='w1466860022' && !o.r.y);
  if (!lane || !roadIntel || !ROADS.some(o=>o.r?.id==='w1526635914' && !o.r.y)) return;
  const grade = lane.y0 ?? .31;
  const clear = (u,v) => roadIntel.minGroundEdgeClearance(...f.P(u,v),{driveOnly:true,maxDist:12}) >= .11;
  // A later widening or remap can invalidate one inset without blanking
  // the rest of the site. Never rebuild, raise or repaint the two live roads.
  function claim(u,v,w,d,key) {
    const n=Math.ceil(w), k=Math.ceil(d);
    for (let i=0;i<=n;i++) for (let j=0;j<=k;j++) {
      if (!clear(u+w*(i/n-.5),v+d*(j/k-.5))) return false;
    }
    registerParcelExclusion(ctx,...f.P(u,v),w/2,d/2,f.a,key);
    return true;
  }
  const put = (mat,g) => ctx.LMK.put(mat,g,fid);
  const B = (mat,...args) => put(mat,LK.box(f,...args));
  const base=PLINTH_EMBED_Y;
  if (claim(0,.73,29.8,1.52,'yamaha_walk')) {
    B(m.paving,0,.73,base,29.8,grade+.074-base,1.52);
    // Entrance aligned to the left-hand canopy, no raised lip in its path.
    for (const [u,w] of [[-13.2,3.4],[3.59,22.62]])
      B(m.pier,u,1.39,grade+.06,w,.076,.18);
  }
  // Parked cars belong to the traffic system. Leave the drive-facing side
  // of these stalls open; only the inner wheel stops are physical.
  if (claim(-9.7,11.28,10.7,9.6,'yamaha_parking')) {
    B(m.asphalt,-9.7,11.28,base,10.7,grade+.025-base,9.6);
    for (let i=0;i<=4;i++) {
      const u=-14.8+2.55*i;
      B(m.pier,u,9.02,grade+.021,.075,.024,4.84);
      if (i<4) B(m.paving,u+1.275,11.13,grade+.014,1.46,.165,.22);
    }
  }
  // Planting strip between the inbound leg (+u) and the small turning
  // loop. A level, low retaining edge respects JakSim's at-grade traffic.
  if (!claim(4.42,15.85,7.6,17.8,'yamaha_garden')) return;
  const turf = grade+.38;
  B(m.pier,4.42,15.85,base,7.6,turf-base-.055,17.8);
  B(m.lawn,4.42,15.85,turf-.075,7.19,.075,17.39);
  for (let i=0;i<16;i++)
    B(i%2?m.pier:m.frame,8.12,6.95+(i+.5)*17.8/16,turf-.07,.20,.18,17.8/16-.015);
  const plants=[];
  for (let i=0;i<12;i++) {
    const [x,z]=f.P(7.21,8+i*1.38);
    plants.push([x,turf-.025,z,f.a,.60,.46,.78,.16,.44,.19,'shrub']);
  }
  submitScbdPlanting(ctx,'gatot-yamaha',plants);
  const trees=(ctx.state.EXTRA_TREES ||= []);
  for (const [u,v,scale] of [[3.45,9.85,.82],[5.12,21.1,.91]])
    trees.push([...f.P(u,v),'palem',scale,1.1,2,turf-.04]);
  for (const v of [8.6,22.7]) {
    const [x,z]=f.P(1.56,v);
    put(m.frame,LK.cyl(x,z,turf-.06,2.46,.065,.047,8));
    put(m.letters,new THREE.SphereGeometry(.215,8,5).translate(x,turf+2.55,z));
  }
}

export function buildYamahaCenter(ctx, {fid,ring}, m) {
  const { LK, LMK } = ctx;
  const outline = ctx.orient([ring])[0];
  const put = (mat,g)=>LMK.put(mat,g,fid);
  const layer = (mat,inset,lo,hi)=>put(mat,LK.ext([LK.safeInset(outline,inset)],lo,hi));
  const front = yamahaFront(LK,outline);
  if (!front) return layer(m.stone,.16,PLINTH_EMBED_Y,18);
  const { f,span } = front;
  const B = (mat,...args)=>put(mat,LK.box(f,...args));
  const stride=(span-1)/8;
  const door=-2.5*stride;
  // No solid shell outside the glazing. Each opaque course ends where
  // the next strip window begins; the fifth-floor auditorium is blind.
  layer(m.stone,.23,PLINTH_EMBED_Y,.38);
  layer(m.showroom,.78,.38,3.44);
  for (const y of [3.44,6.58,9.72]) {
    layer(m.stone,.22,y,y+1.76);
    layer(m.glass,.72,y+1.76,y+3.14);
  }
  layer(m.stone,.22,12.86,16.34);
  layer(m.roof,.32,16.34,17.36);
  put(m.band,LK.hollowParapet(outline,16.34,18.5,-.085,.47));
  const heads=[];
  for (let i=0;i<=8;i++) {
    const u=(i-4)*stride;
    B(m.pier,u,-.36,PLINTH_EMBED_Y,.56,16.51,.98);
    // A flared capital intersects both pier and fascia (not a floating face).
    const cap=new THREE.Shape([new THREE.Vector2(-.49,.445),new THREE.Vector2(0,0),new THREE.Vector2(.49,.445)]);
    put(m.pier,new THREE.ExtrudeGeometry(cap,{depth:.31,bevelEnabled:false})
      .rotateY(f.ry).translate(...f.P3(u,-.15,15.91)));
    if(i===8) break;
    const mid=u+stride/2;
    // Pointed-head recesses beneath the blue fascia, separated by fins.
    const p=(du,y)=>f.P3(mid+du,-.064,y);
    const half=stride/2-.24;
    for (const sign of [-1,1]) {
      const a=p(0,15.87), b=p(sign*half,14.54), c=p(sign*half,16.34), d=p(0,16.34);
      heads.push(...(sign===1?LK.quad(a,b,c,d):LK.quad(d,c,b,a)));
      heads.push(...LK.quad(a,b,f.P3(mid+sign*half,-.27,14.54),f.P3(mid,-.27,15.87)));
    }
    for(const du of [-.59,.59]) B(m.frame,mid+du,-.706,5.16,.065,7.74,.15);
    B(m.metal,mid,-.749,.36,.08,3.11,.14);
  }
  put(m.pier,LK.tris(heads,true));
  // Pair of recessed door leaves and a shallow blue canopy held behind
  // the driveway. Its fascia is independent of the crown wordmark.
  for(const du of [-1.32,1.32]) B(m.metal,door+du,-.64,.36,.12,2.65,.39);
  B(m.metal,door,-.64,2.95,2.76,.12,.39);
  B(m.band,door,.38,3.18,4.37,.22,2.46);
  B(m.pier,door,.39,3.145,4.17,.055,2.37);
  for (const du of [-1.92,1.92]) B(m.metal,door+du,1.12,PLINTH_EMBED_Y,.125,3.36,.125);
  const [x,z]=f.P(2.93*stride,-.085);
  const width=put3DText(LMK,m.letters,'YAMAHA',x,17.02,z,...f.v,.85,.095,fid,.055,.048);
  mark(f,put,m.letters,2.93*stride-width/2-.73,-.085,17.45);
  court(ctx,f,m,fid);
}
