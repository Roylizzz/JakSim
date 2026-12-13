import { computeTreeInstanceScale } from '../vegetation/tree-clearance.js';
import { strutBetween } from '../arch/tectonic-kernel.js';

// The two private lobbies and the public covered footway have separate
// owners. See docs/research/scbd-sudirman-arrival.md for sources and limits.
function surfaces(ctx,fid,f) {
  const {box,ext,tris,quad,safeInset}=ctx.LK;
  const put=(mat,g)=>ctx.LMK.put(mat,g,fid);
  const slab=(mat,ring,y0,y1)=>put(mat,ext([ring.map(p=>f.P(...p))],y0,y1));
  const block=(mat,...dims)=>put(mat,box(f,...dims));
  const plane=(mat,a,b,c,d)=>put(mat,tris(quad(...[a,b,c,d].map(p=>f.P3(...p))),true));
  const tie=(mat,a,b,w)=>put(mat,strutBetween(f.P3(...a),f.P3(...b),w,w));
  // Chamfered coping is a real edge; planting stays on the shared renderer.
  function island(stone,soil,pts,top) {
    const outer=pts.map(p=>f.P(...p));
    put(stone,ext([outer],-.06,top));
    put(soil,ext([safeInset(outer,.24)],top-.02,top+.047));
  }
  return {block,slab,plane,tie,island};
}

// w998288836 is the public Sudirman sidewalk. w1263520678 turns into
// Istora C, w1263520677 to the C/D lift. Access runs *beside* those
// distinct structures, then behind them; never build another station.
export function exchangeCourts(ctx,fid,front,M) {
  const {stone,pale,trim,dark}=M;
  const a=surfaces(ctx,fid,front);
  const plants=[];
  function planted(f,u0,u1,v0,v1,y) {
    const n=Math.floor(Math.hypot(u1-u0,v1-v0)/.94);
    for(let i=0;i<n;i++) {
      const k=(i+.5)/n;
      const [x,z]=f.P(u0+(u1-u0)*k,v0+(v1-v0)*k);
      const bloom=i%8===5||i%8===6;
      plants.push([x,y,z,k*6.1,.83,bloom ? .47 : .61,.8,
        ...(bloom?[.52,.22,.18,'shrubBloom']:[.17,.41,.15,'shrubPucuk'])]);
    }
  }
  // Face the actual NW vestibule. The pavement stops against the
  // existing landing (v=-5.105); its inlaid returns frame the two paths.
  a.slab(pale,[[-31,-13.1],[34,-13.1],[39,-7.9],[39,1],[27,1],
    [26,-.24],[19,-.24],[19,-3.93],[2.68,-3.93],[2.68,-5.1],
    [-2.68,-5.1],[-2.68,-3.93],[-19,-3.93],[-19,-.24],
    [-27,-.24],[-27,1],[-34,1],[-34,-10.1]],-.06,.212);
  for(const [u0,u1,v0,v1] of [[-26,-20.5,-21.62,-21.55],[16.2,21.7,-20.51,-20.36]]) {
    a.plane(pale,[u0,-13.1,.212],[u1,-13.1,.212],[u1,v1,.264],[u0,v0,.264]);
    for(const [u,v] of [[u0,v0],[u1,v1]]) {
      a.plane(stone,[u,-13.1,.212],[u,v,.264],[u,v,.02],[u,-13.1,.02]);
      a.tie(stone,[u,-13.1,.211],[u,v+.5,.252],.067);
    }
  }
  for(const v of [-12.53,-7.19]) a.block(stone,-1,v,.209,49,.025,.18);
  for(const u of [-24,-18,-12,-6,6,12,18,24]) a.block(stone,u,-9.86,.204,.099,.024,5.12);
  for(const u of [-2.54,2.54]) a.block(dark,u,-8.69,.21,.12,.026,6.96);
  // The plaza has planting pockets, not a lawn, or a surface parking
  // field. Keep the walk across the entire back of entrance C clear.
  a.island(stone,dark,[[-33.55,-8.95],[-30.2,-12.38],[-27.6,-12.38],
    [-27.6,-2.4],[-33.55,-2.4]],.61);
  planted(front,-32.68,-28.26,-4.7,-4.7,.657);
  planted(front,-32.68,-28.26,-6.0,-6.0,.657);
  planted(front,-32.68,-28.26,-7.25,-7.25,.657);
  planted(front,-31.78,-28.26,-9.04,-9.04,.657);
  planted(front,-30.2,-28.26,-11,-11,.657);
  // The west-tip media photo shows compact palm silhouettes below the
  // sign, not full-height trunks through the LED. Cap the native GPU scale.
  const trees=ctx.state.EXTRA_TREES ||= [];
  for(const [u,v,size] of [[-30.64,-5.4,.34],[-29.32,-9.28,.30]]) {
    const [x,z]=front.P(u,v);
    if(trees.some(t=>t && (x-t[0])**2+(z-t[1])**2<2.65**2)) continue;
    const scale=size/computeTreeInstanceScale(0,ctx.hj(x,z),1);
    trees.push([x,z,'palem',scale,.22,2,.657]);
  }
  a.island(stone,dark,[[28,-11.64],[32.63,-11.64],[38.28,-6.88],[38.28,-2.6],[28,-2.6]],.58);
  for(const v of [-3.61,-4.67,-5.73,-6.79,-7.85,-8.91,-9.97]) {
    planted(front,28.8,Math.min(37.45,32+(v+11.2)*1.1),v,v,.627);
  }
  // Turn the shoulder toward the Northway exit, stopping before
  // crossing n9217457063 and the bend in the public walk.
  a.island(stone,dark,[[41.5,-8.95],[58.4,-8.95],[67.5,-5.8],
    [69.2,-3.86],[66.85,-3.2],[57.96,-5.78],[43.48,-5.78]],.48);
  for(const v of [-8.13,-6.88]) {
    planted(front,43.9,58,v,v,.527);
    planted(front,58.26,67.17,v,v+2.85,.527);
  }

  // East: the last part of w697063254 rotates relative to the lobby.
  // Preserve its concrete one-way turn w454806863 into w454806862.
  const east=ctx.LK.frame(-2056.25,4437,Math.atan2(46,-21.5));
  const b=surfaces(ctx,fid,east);
  b.slab(stone,[[-17.45,-.33],[-17.45,-5.62],[-14.6,-7.06],[9.1,-5.99],
    [16.52,-5.79],[18.79,-4.16],[18.79,-.33],[11.25,-.33],
    [11.25,-1.61],[-11.25,-1.61],[-11.25,-.33]],-.045,.21);
  // Raised edge runs either side of the open drop kerb. Crown the paving
  // toward the service road rather than leaving an isolated canopy.
  for(const [u0,u1] of [[-14.55,-2.45],[2.45,9.00]]) {
    const v=u=>-6.3+.045*u;
    b.tie(trim,[u0,v(u0),.26],[u1,v(u1),.26],.14);
  }
  // The road edge is v=-7.132+.0437*u. Finish within 2 cm of its
  // surface, without painting a second ribbon over moving traffic.
  b.plane(pale,[-2.42,-1.615,.222],[2.42,-1.615,.222],
    [2.42,-7.011,.306],[-2.42,-7.223,.306]);
  for (const s of [-1,1]) b.plane(stone,[s*2.42,-1.615,.222],[s*2.42,-7.117+s*.106,.306],
    [s*2.42,-7.117+s*.106,.04],[s*2.42,-1.615,.04]);
  // Plant the unused centre of the bend, not the manoeuvring throat.
  b.island(stone,dark,[[-14.7,-13.48],[-11,-15.6],[3.06,-15.6],
    [4.8,-14.36],[4.8,-12.69],[3.75,-12.06],[-13,-12.73]],.5);
  planted(east,-12.9,4.1,-13.48,-12.92,.547);
  planted(east,-10.21,3.34,-14.75,-14.55,.547);
  // Share the north-gate batch; no per-pot or per-bed renderer.
  ctx.streetStreamer.enqueueShrubs('scbd-idx-approach',plants);
}

// Covered concrete w1244589750 between open w1244589751 and tunnel
// w1244589749. Its floor and retaining walls belong to the road pass.
export function pacificLink(ctx,fid,M) {
  const {stone,trim,dark,glass}=M;
  const f=ctx.LK.frame(-2008,4353,Math.atan2(20.5,12.5));
  const {block,plane,tie}=surfaces(ctx,fid,f);
  const L=Math.hypot(20.5,12.5);
  // Dated Street View shows a low inclined run of separated dark panes
  // amongst clipped hedges, not another freestanding MRT headhouse.
  const height=u=>3.23-2.44*u/L;
  const approach=ctx.LK.frame(-2045,4292,Math.atan2(61,37));
  const walk=surfaces(ctx,fid,approach);
  const len=Math.hypot(61,37);
  for(const side of [-1,1]) {
    block(stone,L/2,side*1.451,.17,L,.51,.64);
    block(trim,L/2,side*1.451,.68,L,.067,.69);
    tie(dark,[0,side*1.37,height(0)],[L,side*1.37,height(L)],.145);
    // White stone cheeks on either side of the native open walk.
    walk.block(stone,(len+4)/2,side*1.31,.025,len-4,.228,.62);
    walk.block(trim,(len+4)/2,side*1.58,.244,len-4,.052,.11);
    for(let i=0;i<8;i++) {
      const a=i*L/8, b=(i+1)*L/8;
      plane(glass,[a,side*1.355,.74],[b,side*1.355,.74],
        [b,side*1.355,height(b)],[a,side*1.355,height(a)]);
      block(dark,a+.06,side*1.365,.744,.12,height(a)-.73,.14);
    }
  }
  for(let i=0;i<=8;i++) {
    const a=L*i/8,h=height(a);
    block(trim,a,0,h-.057,.13,.145,2.95);
    if(i===8) break;
    const b=L*(i+1)/8;
    plane(glass,[a,-1.408,h],[a,1.408,h],[b,1.408,height(b)],[b,-1.408,height(b)]);
  }
}
