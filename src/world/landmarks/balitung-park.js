import { PLINTH_EMBED_Y as base } from '../arch/tectonic-kernel.js';
import { parkVehicle } from '../../sim/parked-cars.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';

// Daksa V × Gunawarman. See docs/research/balitung-park.md for confidence,
// orientation and which paths are inferred. The two roads stay independent.
export function buildBalitungPark(ctx, LMK, LK, addDet, m, { id }) {
  const { frame, box, ext, rect, safeInset, edges, tris, quad } = LK;
  addDet(id, ({ ring, fid }) => {
    const put = (material, geometry) => LMK.put(material, geometry, fid);
    const part = (mat, ...args) => put(mat, box(...args));
    const slab = (mat, points, bottom, top) => put(mat, ext([points], bottom, top));
    const axis = ([x,z],[x1,z1]) => frame((x+x1)/2,(z+z1)/2,Math.atan2(z1-z,x1-x));
    const hedge = [];
    function planting(f,u,v,width) {
      part(m.stone,f,u,v,base,width,.88,.91);
      part(m.soil,f,u,v,.72,width-.11,.09,.76);
      const n = Math.ceil(width/.76);
      for (let i=0; i<n; i++) {
        const [x,z] = f.P(u+width*((i+.5)/n-.5),v);
        hedge.push([x,.81,z,f.a+.73*i,.76,.56+.14*(i%4),.73,.19,.36,.14,
          i%5===1?'shrubPucuk':'shrub']);
      }
    }

    // Only the three exposed sides of each recessed jamb are visible.
    // Ends die inside their slabs; the rear is buried in the glazing.
    function jamb(mat,f,u,y0,width,depth) {
      const a=u-width/2, b=u+width/2;
      const p=(x,d,y)=>f.P3(x,d,y);
      const face=(x,v,z,w)=>quad(p(x,v,y0),p(z,w,y0),p(z,w,9.84),p(x,v,9.84));
      put(mat,tris([...face(a,-.50,a,depth),...face(a,depth,b,depth),...face(b,depth,b,-.50)]));
    }
    const inset=(mat,f,u,v,y,w,d)=>put(mat,tris(quad(
      f.P3(u-w/2,v-d/2,y),f.P3(u-w/2,v+d/2,y),
      f.P3(u+w/2,v+d/2,y),f.P3(u+w/2,v-d/2,y))));
    // A continuous, mitred hip over the two arms. Start at the EAST edge
    // regardless of which vertex the atlas emits first. No roof over the yard.
    const east = edges(ring,40).find(e => e.n[0]>.96);
    const walls = safeInset(ring,.46);
    slab(m.stone,ring,base,.57);
    slab(m.glass,walls,.57,9.88);
    for (const h of [3.54,6.69,9.84]) slab(m.sand,ring,h,h+.24);
    if (east && ring.length===8) {
      const start = ring.indexOf(east.b);
      const [toe,notch,south,west,back,corner,inside,north] =
        ring.map((_,i) => ring[(i+start)%8]).map(([x,z])=>[x,10.08,z]);
      const W=[-2282.9,12.1,5298.1], Q=[-2238,12.1,5312.48], R=[-2230,12.1,5308.4], N=[-2231,12.1,5264.25];
      put(m.dark,tris([
        ...quad(north,toe,R,N), toe,notch,R, notch,Q,R, notch,south,Q, ...quad(south,west,W,Q),
        west,back,W, ...quad(back,corner,Q,W), corner,R,Q, ...quad(corner,inside,N,R), inside,north,N,
      ]));
      for (const [a,b] of [[W,Q],[Q,R],[R,N]]) {
        const f=axis([a[0],a[2]],[b[0],b[2]]);
        part(m.bronze,f,0,0,12.01,Math.hypot(a[0]-b[0],a[2]-b[2]),.19,.23);
      }
    } else {
      // An updated outline is safer left capped than bridged by stale hips.
      slab(m.dark,ring,10.08,10.27);
    }
    for (const e of edges(ring,3)) {
      const f = frame(...e.fr.P(e.l/2,0),e.fr.a+Math.PI);
      const inner = e.n[0]<-.9 || e.n[1]<-.8;
      const count = Math.max(1,Math.round(e.l/(inner?3.52:4.08)));
      const step = (e.l-.88)/count;
      // Recessed light bands, wider plaster piers toward the streets.
      const entry = e.n[0]>.96 && e.l>45;
      for (let i=0; i<=count; i++) {
        const u = step*(i-count*.5);
        const doorway=entry && Math.abs(f.P(u,0)[1]-5294.1)<2.19;
        const bottom=doorway?3.54:.55;
        jamb(m.cream,f,u,bottom,inner ? .53 : .88,-.008);
        if (i<count) {
          const barHeight = entry && Math.abs(f.P(u+step*.5,0)[1]-5294.1)<1.6 ? 3.54 : .58;
          jamb(m.wood,f,u+step*.5,barHeight,.091,-.195);
        }
      }
      for (const y of [3.78,6.93]) part(m.cream,f,0,-.24,y,e.l-.18,.79,.56);
      for (let i=0; i<count; i++) {
        const u=step*(i+.5-count*.5), z=f.P(u,0)[1];
        if ((entry && Math.abs(z-5294.1)<2.75) || (inner && i===Math.floor(count/2))) continue;
        part(m.sand,f,u,-.31,.57,step-.34,.76,.52);
      }
      part(m.bronze,f,0,.06,9.82,e.l,.17,.14);
    }

    // Follow the public walk; the opening is NOT a new vehicular connection.
    const front=frame(-2224.71,5294.1,-Math.atan2(77,-3));
    const meet=10.225;
    for(const side of [-1,1]) part(m.bronze,front,side*1.55,-.16,.56,.14,2.7,.67);
    part(m.paver,front,0,(meet-.58)/2,base,2.98,.71,meet+.58);
    part(m.teak,front,0,1.13,3.26,4.67,.16,3.51);
    part(m.bronze,front,0,1.14,3.41,4.84,.13,3.61);
    for(const sign of [-1,1]) {
      part(m.bronze,front,sign*2.04,2.48,base,.15,3.42,.16);
      part(m.stone,front,sign*1.89,9.2,base,.38,2.07,.56);
      planting(front,sign*5.59,8.6,6.16);
    }
    // A low stone boundary turns the corner with the two road bearings.
    function boundary(a,b) {
      const f=axis(a,b), len=Math.hypot(a[0]-b[0],a[1]-b[1]);
      part(m.concrete,f,0,0,base,len,1.26,.26);
      for (const y of [1.16,1.49]) part(m.bronze,f,0,0,y,len,.115,.11);
      const n=Math.ceil(len/4.2);
      for (let i=0;i<n;i++) part(m.stone,f,len*(i/n-.5),0,base,.29,1.94,.34);
    }
    const turn=front.P(-41.5,9.31);
    boundary(turn,front.P(-2,9.31));
    boundary(front.P(2,9.31),front.P(35,9.31));
    boundary([-2294,5316.9],[-2230,5339.5]);
    boundary([-2230,5339.5],turn);

    // Two parallel stopping spaces inside the lot. This follows the FILLETED
    // w1047091107 centreline from s=106.25 to 119.45, edge+.77 to edge+3.55.
    const bay=[[-2245.13,5251.415],[-2237.977,5252.882],[-2237.375,5252.982],
      [-2236.766,5253.035],[-2231.628,5253.279],[-2231.76,5256.056],
      [-2236.952,5255.809],[-2237.721,5255.742],[-2238.483,5255.617],[-2245.689,5254.138]];
    slab(m.stone,bay,base,.38);
    const left=axis(bay[0],bay[1]), right=axis(bay[3],bay[4]);
    for (const [f,u] of [[left,-3.4],[left,3.05],[right,2.4]]) {
      inset(m.sand,f,u,1.37,.405,.095,2.4);
    }
    const [cx,cz]=left.P(-.14,1.395);
    parkVehicle(ctx,cx,cz,left.ry,.38,'car',[.15,.175,.21]);
    slab(m.paver,[bay[9],bay[8],bay[7],bay[6],bay[5],[-2231.81,5259.28],
      [-2239.34,5259.64],[-2239.27,5257.98],[-2246.16,5256.57]],base,.46);

    // One common orientation for both OSM pitches and the distinct water
    // surface to the west. The pool is framed, not painted flush on a pad.
    const yard=frame(-2281.875,5264.5,.31);
    const pool=frame(-2310.42,5253.76,.31);
    const rim=(mat,a,b,c,d,y0,y1) =>
      put(mat,ext([rect(pool,-a,a,-b,b),rect(pool,-c,c,-d,d).reverse()],y0,y1));
    rim(m.sand,13.55,7.54,11.83,5.8,base,.48);
    rim(m.cream,11.83,5.8,11.46,5.44,base,.54);
    part(m.water,pool,0,0,base,22.92,.57,10.88);
    for (const side of [-1,1]) {
      part(m.stone,pool,0,side*6.26,.477,22.92,.028,.115);
      for(const i of [-1,0,1]) part(m.concrete,pool,6.42*i,side*6.88,.478,.061,.027,1.18);
    }
    // Weathered courts, not two pristine, fully equipped tennis clubs.
    // Retain their OSM subject and scale; only faded lines to the open west.
    for (const u of [0,16.02]) {
      part(m.concrete,yard,u,0,base,13.98,.52,28.74);
      part(m.stone,yard,u,0,.35,13.45,.075,28.22);
    }
    for (const sign of [-1,1]) {
      inset(m.concrete,yard,5.48*sign,0,.451,.092,23.8);
      inset(m.concrete,yard,4.12*sign,0,.451,.071,23.62);
      inset(m.concrete,yard,0,sign*11.86,.451,10.86,.098);
      inset(m.concrete,yard,0,sign*6.4,.451,8.15,.078);
      // The drab eastern return is still paved. Maintain the visual break
      // at the walk, without falsely restoring another net or bleachers.
      inset(m.slate,yard,16.02+sign*6.41,0,.449,.18,27.9);
    }
    inset(m.concrete,yard,0,0,.451,.081,12.69);

    // A single paved spine from the parking return to the inside corner.
    // The service spur w1034390689 terminates at (24.61,21.52) in this
    // frame. The whole 2m run must clear its round end, not just its corners.
    const P=yard.P;
    const deckEdge=(pool.cx-yard.cx)*yard.u[0]+(pool.cz-yard.cz)*yard.u[1]+13.55;
    slab(m.paver,[P(deckEdge,-16.7),P(29.9,-16.7),bay[9],[-2246.16,5256.57],
      P(32.03,-14.37),P(29.55,-14.37),P(29.55,24.46),P(55.5,24.46),
      P(55.5,27.11),P(4.6,26.97),P(4.6,24.46),P(27.55,24.46),
      P(27.55,-14.37),P(9.03,-14.37),P(9.03,14.37),P(6.99,14.37),
      P(6.99,-14.37),P(-14.82,-14.37),P(-14.82,1.39),P(deckEdge,1.39)],base,.48);
    const gallery = frame(-2235.75,5283.75,Math.atan2(48.5,1.5));
    part(m.stone,gallery,0,1.28,base,48.46,.67,2.78);
    part(m.teak,gallery,0,1.16,3.25,46.85,.15,3.32);
    for (let i=-5;i<=5;i++) part(m.bronze,gallery,i*4.55,2.52,.52,.18,2.73,.18);
    planting(yard,1.02,15.5,9.02);
    planting(yard,16.6,15.5,9.62);
    planting(yard,33,23.31,8.59);
    planting(yard,31.4,-2.7,2.48);
    planting(yard,-29.8,-10.64,13.53);
    // The unroofed south and east setbacks read as a planted verge in
    // the aerial. Use short terraced beds behind the wall, clear of the
    // walk. The timber seats face the court, not the service lane.
    for (const u of [-28,-16,16.5,27]) planting(front,u,7.91,8.54);
    for (const u of [11,29,51,64]) planting(yard,u,50.34,10.61);
    for (const u of [1,16.5]) {
      for(const dx of [-1.29,1.29]) part(m.stone,yard,u+dx,14.75,base,.23,1.02,.48);
      part(m.teak,yard,u,14.75,.87,3.48,.105,.54);
      part(m.wood,yard,u,15.01,.95,3.48,.38,.082);
      part(m.paver,yard,u,14.73,base,4.2,.63,.72);
    }
    // Turn the covered gallery into the inner court, stopping short of
    // the open-air footpath from the two car bays. All supports are on
    // the inside of the paving, not on the neighbouring service lane.
    // Intersect the return canopy with the outer edge of the first arm.
    const meetArm=v=>{
      const [x,z]=P(0,v);
      return (2.82-(x-gallery.cx)*gallery.v[0]-(z-gallery.cz)*gallery.v[1])/
        (yard.u[0]*gallery.v[0]+yard.u[1]*gallery.v[1]);
    };
    const beamEnd=meetArm(24.31);
    slab(m.teak,[P(4.65,24.265),P(meetArm(24.265),24.265),
      P(meetArm(27.06),27.06),P(4.65,27.06)],3.25,3.4);
    part(m.bronze,yard,(beamEnd+4.65)/2,24.31,3.09,beamEnd-4.65,.22,.12);
    for (const u of [5.1,10,15,20,24.8,31.7,36.6,41.5,46.4,51.3])
      part(m.bronze,yard,u,24.62,base,.16,3.42,.16);
    // Paving joints lead to the recessed entrance. The posts and back
    // fins are on the sides, leaving the gate-to-door route unobstructed.
    for (const v of [1.4,3.4,5.4,7.4,9.4]) inset(m.stone,front,0,v,.583,2.92,.063);
    for (const side of [-1,1]) {
      part(m.teak,front,side*1.83,9.18,1.9,.49,.11,.68);
      part(m.bronze,front,side*1.78,1.17,3.04,.13,.23,2.86);
      part(m.wood,front,side*1.99,.4,.53,.18,2.6,.83);
    }
    ctx.streetStreamer?.enqueueShrubs?.('balitung-daksa-courts',hedge);

    // Reject stray stage-0 crowns over water, the two courts and the three
    // access strips. Leave actual shade trees in the side gardens intact.
    (ctx.CUSTOM_NO_TREE_RECTS ||= []).push([-2326,-2295,5242,5266],
      [-2294,-2255,5247,5285],[-2246,-2229,5251,5259],
      [-2226,-2214,5291,5296],[-2240,-2235,5258,5308]);
    registerParcelExclusion(ctx,pool.cx,pool.cz,13.55,7.54,pool.a,'daksa-pool');
    registerParcelExclusion(ctx,...P(8,0),15,14.37,yard.a,'daksa-courts');
    registerParcelExclusion(ctx,-2238.5,5253.9,7.2,1.57,.13,'daksa-bays');
    const trees = ctx.state.EXTRA_TREES ||= [];
    const tree=(x,z,species,scale)=>{
      if (!trees.some(t=>t && Math.hypot(x-t[0],z-t[1])<3.6))
        trees.push([x,z,species,scale,.55,2,.09]);
    };
    for (const [u,v,s,sc] of [[35,-9,'mahoni',.79],[36,1,'angsana',.94],
      [32.7,11,'ketapang_tier',.9],[42.6,15,'mahoni',.85],[48.8,21,'palem',.64],
      [-49,0,'angsana',.79],[-50,-12,'ketapang_tier',.81]]) tree(...P(u,v),s,sc);
    for (const u of [-34,-27,-20,-13,-6.5,7,14,21,28,33]) tree(...front.P(u,5+(u%3)*.48),
      u%2 ? 'mahoni':'ketapang_tier',.74);
    for (const u of [3,12,20,27,34,41,49,56,64,72]) tree(...P(u,44+(u%3)),
      u%2 ? 'ketapang_tier':'angsana',.85);
    for (const u of [7,16,23,33,44,57,68]) tree(...P(u,48+(u%3)*.48),
      u%2 ? 'mahoni':'tabebuya_yel',.74);
  });
}
