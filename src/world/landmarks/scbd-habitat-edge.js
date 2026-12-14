import { PLINTH_EMBED_Y } from '../arch/tectonic-kernel.js';
import { computeTreeInstanceScale } from '../vegetation/tree-clearance.js';
import { submitScbdPlanting } from './scbd-planting-batch.js';

/*
 * Lot 6, opposite Pacific Place South Lobby. https://habitat.id/find-us/
 * and https://booking.habitat.id/ establish the park and QR admission.
 * Ring w1244186471, service loop w1244186484 and its approach w1244186485
 * are in both OSM atlases. The entry axis follows our existing model; the
 * portal, hall sections, screens, species and seat positions are inferred.
 * No new crossing of Eastway or invented tenant on the Overture strip.
 */
export function buildHabitatArrival(ctx,fid,M,label) {
  const {frame,box,ext,safeInset,quad,tris}=ctx.LK;
  const {timber,paving,iron,stone,glass,cream,brass,light,roof,soil}=M;
  const put=(m,g)=>ctx.LMK.put(m,g,fid);
  const b=(m,f,...d)=>put(m,box(f,...d));
  const gate=frame(-1959,4685.65,0);
  const hall=frame(-1959,4693.9,0);
  const world=frame(0,0,0);

  // Split the former solid glass wall into two wings under one seven-bay
  // canopy. Nothing occupies the central aisle beyond the ticket readers.
  b(paving,hall,0,0,PLINTH_EMBED_Y,45.6,.47,13);

  for(const side of [-1,1]){
    b(timber,hall,12.4*side,0,.32,19.55,.08,11.95);
    b(glass,hall,12.1*side,0,.4,17.55,3.86,9.35);
    b(iron,hall,12.1*side,0,4.24,17.90,.16,9.7);
    for(const face of [-1,1]){
      for(let i=0;i<7;i++)b(iron,hall,side*(3.34+2.92*i),face*4.69,.4,.10,3.87,.15);
      b(light,hall,side*12.1,face*5.16,4.35,17.7,.08,.16);
    }
  }
  for(let i=-3;i<=4;i++)for(const side of [-1,1])
    b(iron,hall,(i-.5)*6.2,side*5.55,.4,.19,4.03,.24);
  b(iron,hall,0,0,4.43,44.6,.2,12.2);
  for(let i=-3;i<=3;i++){
    const u=i*6.2;
    b(timber,hall,u,0,4.63,5.96,.16,11.95);
    b(roof,hall,u,0,4.79,5.56,.45,10.7);
    b(brass,hall,u,0,5.24,3.82,.18,6.4);
    b(glass,hall,u,0,5.42,3.4,.22,5.9);
  }
  // Recessed gate sits INSIDE the ring road. Public circulation is on the
  // outside. Keep the middle 2.7m clear and tie posts down to the landing.
  for(const s of [-1,1]){
    b(iron,gate,s*5.6,0,PLINTH_EMBED_Y,.36,4.11,.53);
    b(timber,gate,s*5.6,-.30,.25,.28,3.67,.12);
    b(iron,gate,s*1.50,.24,.24,.24,1.24,.38);
    b(brass,gate,s*1.50,.24,1.48,.27,.08,.41);
    b(glass,gate,s*1.50,.038,1.14,.20,.26,.04);
    for(let i=0;i<9;i++)b(timber,gate,s*(2.55+i*.33),0,.24,.13,1.06,.17);
    b(iron,gate,s*3.88,0,1.30,3,.10,.21);
  }
  b(timber,gate,0,0,3.94,12.6,.84,1.72);
  b(iron,gate,0,0,4.78,12.9,.13,1.87);
  b(light,gate,0,-.74,3.87,11.1,.07,.11);
  label(gate,0,-.875,4.04,-1,'HABITAT PARK',.64,.105,M.letter,fid,{track:.14});

  const land=ctx.pacificRoadEdges?.habitat;
  if(!land)return; // do not fabricate an asphalt/sidewalk seam on remapped ways
  const Y=.30, north=4671.15, south=4674.25;
  const walk=x=>[[x,Y,north],[x,Y,south]];
  const entry=(z,y)=>[[-1956.75,y,z],[-1961.25,y,z]];
  // Emit adjoining courses, not stacked decals. Meet both edges of the
  // actual asphalt at lane elevation. There is no footway over the drive.
  const batches=new Map(), skirt=[];
  function panel([a,b],[d,c],left=true,right=true){
    const low=([x,,z])=>[x,.04,z];
    const mix=(p,q,t)=>p.map((n,i)=>n+(q[i]-n)*t);
    for(const [lo,hi,mat] of [[0,.052,stone],[.052,.948,paving],[.948,1,stone]]){
      if(!batches.has(mat))batches.set(mat,[]);
      batches.get(mat).push(...quad(mix(a,b,lo),mix(a,b,hi),mix(d,c,hi),mix(d,c,lo)));
    }
    if(left)skirt.push(...quad(a,d,low(d),low(a)));
    if(right)skirt.push(...quad(b,c,low(c),low(b)));
  }
  panel(walk(-2029),walk(-1961.25));
  panel(walk(-1961.25),walk(-1956.75),true,false);
  panel(walk(-1956.75),walk(-1942));
  panel(walk(-1942),land.walk[0]);
  panel(land.walk[1],walk(-1925));
  panel(walk(-1925),walk(-1893));
  panel(entry(south,Y),land.entry[0]);
  panel(land.entry[1],entry(4687.4,.32));
  for(const [m,pts] of batches)put(m,tris(pts));
  put(stone,tris(skirt,true));

  // Street-side gardens return towards each drive, leaving a gap at the
  // canopy and the two visitor approaches. Timber seat lips face the walk.
  const rows=[];
  for(const [x0,x1,z1,trees] of [
    [-2027,-1992,4676.75,[]],[-1972.5,-1963.4,4677.6,[]],
    [-1954.6,-1946.5,4677.9,[]],[-1928,-1895,4679.55,[-1918,-1906]],
  ]){
    const z0=4674.54;
    const ring=[[x0+.8,z0],[x1-.8,z0],[x1,z0+.8],[x1-.94,z1],
      [x0+1.6,z1],[x0,z0+.82]];
    put(cream,ext([ring],PLINTH_EMBED_Y,.626));
    put(soil,ext([safeInset(ring,.22)],.62,.667));
    const width=x1-x0, mx=(x0+x1)/2;
    for(const offset of width>15?[-7,7]:[0]){
      for(let k=0;k<3;k++) b(timber,world,mx+offset,z0-.14+k*.14,.626,3.8,.086,.117);
    }
    for(let n=0;n<(trees.length?3:1);n++) {
      for(let j=0;j<Math.floor(width-3.5);j++){
        const x=x0+2+j+.26*n, z=z0+1.18+1.23*n+.125*Math.sin(j*1.7);
        if(trees.some(u=>Math.hypot(x-u,z-4677.55)<1.05))continue;
        const bloom=(j+2*n)%9<2;
        rows.push([x,.667,z,ctx.hj(x,z)*6.28,.80,bloom?.48:.72,.8,
          ...(bloom?[.49,.23,.19,'shrubBloom']:n===2?[.17,.44,.19,'shrubPalm']:[.15,.32,.11,'shrubPucuk'])]);
      }
    }
    for(const x of trees) {
      const z=4677.55, records=ctx.state.EXTRA_TREES ||= [];
      if(!records.some(t=>t && Math.hypot(t[0]-x,t[1]-z)<5))
        records.push([x,z,'palem',.71/computeTreeInstanceScale(0,ctx.hj(x,z),1),1.1,2,.667]);
    }
  }
  // Smaller courtyard herbaceous pockets use the same global instances,
  // not rectangular hedge solids or low-poly balls on the promenade.
  for(const [x,z,w] of [[-2008,4701.12,12],[-1922,4700.36,10],[-1959,4734.45,14],
    [-1915,4712.7,11],[-2013,4713,12],[-1912,4732,14]]) {
    b(stone,world,x,z,.14,w,.20,1.45);
    b(soil,world,x,z,.34,w-.32,.048,1.15);
    for(let i=0;i<w-1;i++) {
      const px=x-w/2+1+i;
      rows.push([px,.388,z,ctx.hj(px,z)*6.28,.84,.61,.82,
        ...(i%5<2?[.56,.27,.25,'shrubBloom']:[.15,.33,.13,'shrubPucuk'])]);
    }
  }
  pondPlanting(ctx,rows);
  submitScbdPlanting(ctx,'scbd-habitat-edge',rows);
}

// The Overture envelope intersects the loop by up to 1.64m. Keep its front
// and side limits but trim the rear to >0.5m outside the swept road edge.
// No reliable tenant/height data: a low open shelter, no branded shop.
export function buildHabitatShelter(ctx,{fid,ring},M) {
  const {frame,box,ext}=ctx.LK;
  const f=frame(-1981.75,4676.45,0);
  const clipped=ring.map(([x,z])=>[x,Math.min(z,4678.05+.034*(x+1989.5))]);
  const put=(m,g)=>ctx.LMK.put(m,g,fid);
  put(M.stone,ext([clipped],PLINTH_EMBED_Y,.30));
  put(M.iron,ext([clipped],3.29,3.53));
  put(M.timber,ext([clipped],3.12,3.29));
  for(const u of [-7,-2.4,2.4,7])for(const v of [-1,1])
    put(M.iron,box(f,u,v,.30,.14,2.82,.20));
  for(let k=-6;k<=6;k++)put(M.roof,box(f,k*1.13,0,3.53,.075,.07,2.72));
  for(const u of [-4.7,4.7]) {
    put(M.stone,box(f,u,.5,.30,3.7,.36,.65));
    put(M.timber,box(f,u,.46,.66,3.87,.10,.71));
  }
}


// The two source images show timber promenades flanking an open, dark pond,
// an inset, three-tier viewing apron, planted stone islets and white planters.
// https://habitat.id/event-activities/private-event/ (Botanical Garden; the covered Amphitheater is a different space)
// https://habitat.id/wp-content/uploads/2025/08/IMG_1399-2-scaled.jpg
// https://assets-id.99.co/prod/assets/Habitat_Park_SCBD_dari_atas_7ab906085e/Habitat_Park_SCBD_dari_atas_7ab906085e.jpg
// Working reconstruction, not a survey. Keep the deck within the existing
// garden, between both pavilions, clear of the ticket axis and cafe tables.
const pond = (x,z) => [-1967.45+x,4721.5+z];
const seating = Array.from({length:11},(_,i)=>{
  const x=(i-5)*1.24;
  return [x,-5.94+.86*(x/6.2)**2];
});
// Cross sections, from the east shoulder of the stepped seating clockwise.
// The inner edge is at .44; the timber falls gently to the .30 promenade.
const stations = [
  ...seating.map(([x,z])=>[x,z,x*1.12,z-2.54]),
  [7.8,-5.04,8.56,-7.54],[9.35,-4.38,10.78,-6.51],
  [10.35,-3.12,12.62,-4.48],[10.73,-1.50,13.34,-1.85],
  [10.6,.44,13.24,.92],[9.93,2.54,12.15,3.72],
  [8.86,4.04,10.68,5.83],[7.15,5.08,8.27,7.49],
  [5.1,5.42,5.5,8.13],[2.6,5.28,2.38,7.99],
  [.2,4.75,-.26,7.42],[-2.55,4.25,-2.77,6.9],
  [-5.4,4.19,-5.48,6.83],[-7.75,3.76,-8.74,6.23],
  [-9.47,2.83,-11.2,4.83],[-10.45,1.47,-12.8,2.61],
  [-10.88,-.12,-13.51,.23],[-10.76,-1.83,-13.31,-2.42],
  [-10.19,-3.36,-12.37,-4.8],[-9.08,-4.52,-10.46,-6.69],
  [-7.66,-5.09,-8.32,-7.63],
].map(([x,z,u,v])=>[pond(x,z),pond(u,v)]);

const habitatBeds = [
  // [ground polygon around a boardwalk bend, soil level, shrub centres].
  [[[-5.3,-9.05],[-3,-9.65],[1.2,-9.58],[2,-9.09],[1,-8.79],[-3.4,-8.64]],.96,
    [[-4,-9.02],[-3,-9.12],[-2,-9.17],[-1,-9.23],[0,-9.2],[.87,-9.16]]],
  [[[9, -7.75],[7,-8.2],[4,-8.55],[4.6,-9.38],[7.5,-9.27],[10.1,-8.35]],1.17,
    [[4.84,-8.88],[5.8,-8.87],[6.7,-8.75],[7.5,-8.6],[8.5,-8.31],[9.2,-8.24]]],
  [[[-11.43,5.12],[-8.8,6.56],[-5.5,7.13],[-3.22,7.29],[-3.94,8.64],[-7.34,8.53],[-10.15,7.56]],1.05,
    [[-10.21,6.35],[-9.44,6.94],[-8.54,7.35],[-7.46,7.55],[-6.47,7.75],[-5.48,7.87],[-4.4,7.97]]],
  [[[.9,8.12],[5.5,8.41],[8.52,7.78],[10.58,6.27],[10.19,8.04],[7.74,9.21],[3.54,9.53],[1.26,9.06]],.90,
    [[1.92,8.71],[2.87,8.8],[3.92,8.95],[4.95,8.94],[5.91,8.85],[6.86,8.7],[7.91,8.43],[8.85,7.97],[9.76,7.46]]],
  // The stone-bound planting pocket in the water, not a potted tree.
  [[[5.27,-.51],[6.41,-1.2],[7.72,-.97],[8.46,.04],[8.1,1.14],[7.16,1.69],[5.61,1.11]],.78,
    [[6.36,.12],[7.16,-.38],[7.24,.67]]],
].map(([ring,y,plants])=>({ring:ring.map(p=>pond(...p)),y,plants:plants.map(p=>pond(...p))}));

function pondPlanting(ctx,rows) {
  for(const {plants,y} of habitatBeds) for(const [i,[x,z]] of plants.entries()){
    const reed=i%3===1;
    rows.push([x,y,z,ctx.hj(x,z)*6.28,.91,reed?1.4:.74,.9,
      ...(reed?[.22,.43,.15,'shrubPalm']:[.16,.35,.12,'shrubPucuk'])]);
  }
}

// Preserve the district entry point, but replace the invented 54 m bridge
// across the water with the continuous, gently raked waterside deck.
export function buildHabitatSkywalk(ctx,fid,M) {
  const {quad,tris,ext,safeInset,box,frame}=ctx.LK;
  const put=(m,g)=>ctx.LMK.put(m,g,fid);
  const at=([x,z],y)=>[x,y,z];
  const strip=(buf,a,b,c,d)=>buf.push(...quad(a,b,c,d));
  const deck=[],rail=[],fascia=[];
  const last=seating.length-1;

  // The viewing apron is on the water, not a wall across the walkway.
  const stage=seating.map(([x,z])=>pond(x,z+3.74));
  const west=stations.at(-1)[0], east=stations[last+1][0];
  const side=([x])=>[x,stage[0][1]];
  const water=[side(west),...stage,side(east),...stations.slice(last+1).map(([p])=>p)];
  for(const [index,edge] of [[0,west],[last,east]]){
    // Continuous side landings: 1.46 and 1.60 m between the seats and water.
    const lip=side(edge);
    strip(deck,at(stations[index][0],.44),at(edge,.44),at(lip,.44),at(stage[index],.44));
    strip(fascia,at(edge,.44),at(lip,.44),at(lip,.30),at(edge,.30));
    strip(fascia,at(lip,.44),at(stage[index],.44),at(stage[index],.30),at(lip,.30));
  }
  put(M.water,ext([water],.25,.369));

  for(let i=0;i<stations.length;i++){
    const [a,b]=stations[i],[c,d]=stations[(i+1)%stations.length];
    strip(deck,at(a,.44),at(b,.30),at(d,.30),at(c,.44));
    if(i<=last || i===stations.length-1)continue;
    strip(fascia,at(a,.44),at(c,.44),at(c,.30),at(a,.30));
    // Double iron rails end short of the two landings.
    const section=([x,z],[u,v],t,y)=>[x+(u-x)*t,y,z+(v-z)*t];
    for(const h of [.98,1.48]){
      const p=(t,y)=>section(a,b,t,y), q=(t,y)=>section(c,d,t,y);
      strip(rail,p(.05,h),q(.05,h),q(.05,h+.063),p(.05,h+.063));
      strip(rail,p(.036,h+.063),q(.036,h+.063),q(.064,h+.063),p(.064,h+.063));
    }
    const post=([x,,z])=>put(M.iron,box(frame(x,z,0),0,0,.43,.081,1.113,.081));
    post(section(a,b,.05,0));
    if(i===stations.length-2)post(section(c,d,.05,0));
  }
  put(M.timber,tris(deck));
  put(M.iron,tris(rail,true));

  // A curved observation bench with three solid risers. Flank openings
  // allow access from the deck without putting a handrail through the seats.
  const tiers=[[0,1.43],[.79,1.10],[1.58,.77],[2.37,.44],[3.74,.30]];
  for(let i=0;i<last;i++){
    const point=(n,d,h)=>at(pond(seating[n][0],seating[n][1]+d),h);
    const A=(d,h)=>point(i,d,h), B=(d,h)=>point(i+1,d,h);
    strip(fascia,A(0,.44),B(0,.44),B(...tiers[0]),A(...tiers[0]));
    for(let k=0;k<tiers.length-1;k++){
      const [s,h]=tiers[k],[e,t]=tiers[k+1];
      strip(fascia,A(s,h),B(s,h),B(e,h),A(e,h));
      strip(fascia,A(e,h),B(e,h),B(e,t),A(e,t));
      for(const p of [i===0&&A,i===last-1&&B])if(p)
        strip(fascia,p(s,.30),p(s,h),p(e,h),p(e,.30));
    }
  }
  put(M.cream,tris(fascia,true));

  for(const {ring,y} of habitatBeds){
    put(M.cream,ext([ring],.24,y-.03));
    put(M.soil,ext([safeInset(ring,.105)],y-.03,y));
  }
  // Individual broken rock edges emerge out of the islet and west bank.
  for(const [x,z,r,h] of [[5.29,.24,.70,.68],[6.02,-.83,.42,.58],[7.45,1.64,.51,.64],
    [8.27,.97,.74,.88],[8.47,-.53,.56,.61],[-8.8,-2.84,.89,.86],[-9.36,-1.42,.71,.69],
    [-7.93,-3.48,.61,.56],[-8.46,-1.59,.4,.50],[-4.7,2.83,.52,.58],[-3.66,3.08,.63,.50]]){
    const rock=[[-.91,.25],[-.59,-.78],[.48,-.95],[1,.32],[.36,.83],[-.45,.7]];
    const p=(i,t,y)=>at(pond(x+r*t*rock[i][0],z+r*t*rock[i][1]),y);
    const stone=[];
    for(let i=0;i<rock.length;i++){
      const j=(i+1)%rock.length;
      strip(stone,p(i,1,.32),p(i,.63,h),p(j,.63,h),p(j,1,.32));
      stone.push(p(i,.63,h),at(pond(x+r*.23,z),h+r*.19),p(j,.63,h));
    }
    put(M.stone,tris(stone));
  }
}
