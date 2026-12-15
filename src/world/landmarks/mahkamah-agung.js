import * as THREE from 'three';
import { parkVehicle } from '../../sim/parked-cars.js';
import { put3DText } from './text-3d.js';
import { ParcelOccupancyLedger, registerParcelExclusion } from '../arch/parcel-ledger.js';
import { courtStreetPlan, MA_FRONTAGE, MA_HOST } from '../streetscape/mahkamah-frontage.js';

// Medan Merdeka Utara. Actual front wall and both building:parts are read
// from the atlas. Photo references and interpretive dimensions in
// docs/research/mahkamah-agung.md. Material keys come from the core palette.
export function buildMahkamahAgung(ctx) {
  const ma = ctx.REC.b.find(r => r.id === MA_HOST && r.n === 'Mahkamah Agung');
  if (!ma) return;
  const { LMK, REC, pts2, orient, centroid, FT, BID, LMSKIP,
    monasMarble: white, monasPlazaMat: pave, stoneLM: stone, roofLM: slate,
    spireM: metal, goldM: gold, lampLM: light, stallLM } = ctx;
  const { frame, edges, ext, box, cyl, safeInset, hollowParapet } = ctx.LK;
  // Glass in the old palace palette emitted uniformly amber at night.
  // Let the shared office-glass shader vary lit bays across both elevations.
  const glass = ctx.archGlassPBR(new THREE.MeshStandardMaterial({
    color:0x354553, roughness:.12, metalness:.18,
  }), 'mahkamahGlass', {floorH:3.68, bayW:1.82, envBoost:1.22, nightLit:.47});
  const fid = BID.get(ma.id);
  const put = (m,g,owner=fid) => LMK.put(m,g,owner);
  const block = (o,m,u,v,y,w,h,d,owner) => put(m,box(o,u,v,y,w,h,d),owner);
  const tint = (g,c,owner=fid) => LMK.putC(stallLM,g,owner,c);
  const shrubs = globalThis.window ? (window.__EXTRA_SHRUBS ||= []) : [];
  const trees = (ctx.state.EXTRA_TREES ||= []);
  const ring = orient(ma.r.map(pts2))[0];
  const [cx,cz] = centroid(ring);
  const sides = edges(ring, 2.5);
  const front = sides.find(e => e.n[1] > .95 && e.b[0] < cx && e.a[0] > cx && e.a[1] > cz);
  if (!front) return;
  const [fx,fz] = front.fr.P(front.l/2,0);
  const f = frame(fx,fz,Math.atan2(-front.t[1],-front.t[0]));
  const part = id => {
    const r = REC.p.find(p => p.id === id && (!p.pid || p.pid === ma.id));
    if (!r?.r?.[0]) return null;
    LMSKIP.add(id);
    return orient(r.r.map(pts2))[0];
  };
  const upper = part('w1251158689'), tower = part('w1251158690');
  const wingH = 14, deckH = 17.5;
  const roof = (points,y) => {
    put(slate,ext([safeInset(points,.24)],y-.09,y+.09));
    put(white,hollowParapet(points,y-.11,y+.46,.06,.4));
  };

  // Wide black window walls between broad white bookends, with narrow
  // punched slots above. The central bay is set back, not another wing.
  put(stone,ext([ring],-.17,1.35));
  put(white,ext([ring],1.35,wingH));
  roof(ring,wingH);
  function slots(o,mid,v,y,width,height,count) {
    const pitch = width/count;
    for (let i=0;i<count;i++) {
      const u = mid + (i+.5-count/2)*pitch;
      block(o,glass,u,v,y,pitch*.43,height,.14);
      block(o,white,u+pitch*.31,v-.08,y-.18,.14,height+.2,.39);
    }
  }
  for (const e of sides) {
    if (e === front || e.l < 8) continue;
    const o=e.fr, L=e.l, w=L-Math.min(6.7,L*.30);
    block(o,glass,L/2,-.06,1.36,w,8.31,.18);
    const bays=Math.max(2,Math.round(w/2.25));
    for (let k=1;k<bays;k++) block(o,metal,L/2+w*(k/bays-.5),-.18,1.38,.095,8.27,.14);
    for (const y of [4.06,6.78]) block(o,metal,L/2,-.16,y,w,.12,.12);
    for (const side of [-1,1]) block(o,white,L/2+side*(w/2+.48),-.29,1.26,1.12,8.6,.8);
    block(o,white,L/2,-.32,9.63,L+.56,3.98,.85);
    slots(o,L/2,-.77,10.68,L-1.4,1.74,Math.round((L-1.4)/1.75));
    block(o,stone,L/2,-.48,13.35,L+1.03,.43,1.29);
  }
  if (upper) {
    // Offset the upper shell at shared edges so the frieze never competes
    // with a coplanar slab. Keep the cross-shaped roof terraces intact.
    const step = safeInset(upper,.25);
    put(stone,ext([step],wingH-.24,deckH));
    for (const e of edges(step,7)) {
      if (e.n[1] > .95 && e.a[1] > fz-3) continue;
      block(e.fr,glass,e.l/2,-.075,14.68,e.l-1.25,1.63,.18);
      for (let u=2.4;u<e.l-1;u+=2.5) block(e.fr,white,u,-.19,14.61,.28,1.81,.34);
    }
    roof(step,deckH);
  }

  const port = (m,...args) => block(f,m,...args);
  const span = front.l-.45;
  port(stone,0,3.13,-.16,span,1.67,6.55);
  port(glass,0,.09,1.48,front.l-.1,11.32,.27);
  for (let i=-9;i<=9;i++) port(metal,i*1.6,.26,1.50,.096,11.25,.13);
  for (const y of [4.48,7.48,10.32]) port(metal,0,.26,y,span,.1,.13);
  for (const k of [-1,1]) {
    for (const x of [4.75,6.4,8.05]) port(metal,k*x,.38,1.5,.105,3.0,.2);
    port(metal,6.4*k,.39,4.4,3.4,.14,.18);
  }
  const piers = [-9.6,-3.2,3.2,9.6];
  for (const x of piers) {
    port(white,x,4.78,1.46,1.69,11.42,2.02);
    for (const dx of [-.56,0,.56]) port(white,x+dx,5.81,1.49,.26,11.23,.21);
    const [px,pz]=f.P(x,6.27);
    put(metal,cyl(px,pz,1.47,.52,.23,.32,10));
    shrubs.push([px,1.97,pz,f.ry,.97,1.16,.85,.39,.58,.14,'shrubPucuk']);
  }
  port(white,0,3.08,12.73,span+.33,4.76,6.72);
  slots(frame(fx,fz,f.a+Math.PI),0,-6.46,14.42,span-1.08,1.95,23);
  port(stone,0,3.22,16.92,span+.69,.46,7.04);
  port(white,0,3.23,17.38,span+.84,.39,7.22);
  const [tx,tz]=f.P(0,6.44);
  put3DText(LMK,metal,'MAHKAMAH AGUNG',tx,13.02,tz,...f.v,1.02,.15,fid,.19,.10);
  // Modeled relief rather than a printed logo. Oval bezel and a central seal.
  const seal = (r,v,m) => {
    const [x,z] = f.P(0,v);
    put(m,new THREE.CylinderGeometry(r,r,.18,24).rotateX(Math.PI/2)
      .scale(.86,1,1).rotateY(f.ry).translate(x,7.52,z),fid);
  };
  seal(1.54,.39,gold); seal(1.28,.51,metal); seal(.88,.63,gold);
  for (let i=0;i<8;i++) {
    const y=1.51-i*.17, v=6.62+i*.43;
    port(stone,0,v,.02,span-1.32,y-.02,.434);
    for (const x of [-12.8,-6.4,0,6.4,12.8])
      tint(box(f,x,v+.008,.04,.32,y+.006,.45),0x803e30);
  }
  for (const k of [-1,1]) port(white,k*(span/2-.38),8.13,.06,.6,1.67,3.5);

  // Full-height vertical stone fins, dark central reveal, recessed corner
  // glazing and a set-back lantern. Keep the two OSM parts in one pick owner.
  let top = deckH+.46;
  if (tower) {
    const [x,z]=centroid(tower), shoulder=58.8;
    const tf=frame(x,z,f.a);
    put(white,ext([tower],upper ? deckH-.2 : wingH-.2,shoulder));
    for (const e of edges(tower,2.5)) {
      const o=e.fr, mid=e.l/2;
      if (e.l < 12) {
        if (e.l<3 || Math.abs(e.a[0]-x)+Math.abs(e.a[1]-z)<31) continue;
        block(o,glass,mid,-.09,17.6,e.l-.32,31.3,.22);
        for (const dx of [-.65,.65]) block(o,metal,mid+dx,-.24,17.63,.11,31.24,.17);
        block(o,stone,mid,-.27,48.8,e.l-.13,.43,.7);
        const [sx,sz]=o.P(mid,-.29);
        shrubs.push([sx,49.19,sz,o.ry,1.35,.63,.38,.21,.34,.12]);
        continue;
      }
      block(o,glass,mid,-.11,17.52,e.l-.41,40.94,.26);
      for(let y=21.24;y<58.5;y+=3.68) block(o,metal,mid,-.26,y,e.l-.46,.12,.12);
      for (const k of [-1,1]) {
        block(o,metal,mid+k*.54,-.27,17.56,.11,40.83,.14);
        for (let i=0;i<=6;i++) {
          const u=mid+k*(1.67+(mid-2.17)*i/6);
          block(o,white,u,-.34,17.55,.94,41.59,.76);
          block(o,stone,u,-.78,48.6,.34,10.18,.24);
        }
      }
    }
    const crown = (r,h) => [[-h,-r],[h,-r],[r,-h],[r,h],[h,r],[-h,r],[-r,h],[-r,-h]]
      .map(([u,v])=>tf.P(u,v));
    const collar=crown(15.6,9.1);
    put(white,ext([collar],58.67,66.56));
    for (const e of edges(collar,15)) {
      block(e.fr,glass,e.l/2,-.08,58.93,e.l-.16,6.54,.22);
      for(let i=1;i<19;i++) block(e.fr,white,e.l*i/19,-.23,58.9,.42,6.75,.54);
    }
    put(stone,ext([crown(15.18,9.05)],66.53,67.9));
    put(white,ext([crown(14.44,8.68)],67.86,69.27));
    put(stone,cyl(x,z,69.22,.78,14,13.86,40));
    put(white,new THREE.SphereGeometry(13.44,40,9,0,Math.PI*2,0,Math.PI*.5)
      .scale(1,4.85/13.44,1).translate(x,69.94,z));
    put(metal,cyl(x,z,74.7,1,.09,.055,8));
    top=75.7;
  }
  FT[fid].top=top;

  // Preserve the open centre of the square. The existing public drive ribbons
  // sit at y=.162. The former plaza at .16 shimmered through them.
  const ground=frame(-114,-1396.5,0);
  const ledger=new ParcelOccupancyLedger(102,44);
  const beds=[], lamps=[];
  const clear = (u,v,w,d,kind) => {
    const [x,z]=ground.P(u,v);
    return !ctx.roadIntel?.findGroundRoadAtFootprint(x,z,1,0,w/2,d/2,.24,true) &&
      !ctx.inBld?.(x,z,.82) && ledger.tryReserve(u-w/2,u+w/2,v-d/2,v+d/2,kind,.2);
  };
  ledger.reserveForce(-16,16,-28,16,'square');
  registerParcelExclusion(ctx,-114,-1397,39,14.7,0,'ma-public-square');
  const bed = (u,v,w,d,palm=false) => {
    if (!clear(u,v,w,d,'bed')) return;
    const [x,z]=ground.P(u,v), o=frame(x,z,0);
    const a=w/2,b=d/2,c=Math.min(.91,b*.54);
    const rg=[[-a+c,-b],[a-c,-b],[a,-b+c],[a,b-c],[a-c,b],[-a+c,b],[-a,b-c],[-a,-b+c]]
      .map(([i,j])=>o.P(i,j));
    put(stone,ext([rg],-.16,.29));
    const soil=safeInset(rg,.21);
    tint(ext([soil],.22,.35),0x516633);
    beds.push({x,z,w,d});
    const n=Math.floor((w-1.6)/.96);
    for (let i=0;i<n;i++) {
      const dx=(w-1.65)*((i+.5)/n-.5);
      shrubs.push([x+dx,.34,z-b+1.03,.18*i,1.48,.99+(i%3)*.13,1.21,.27,.49,.16,'shrubPucuk']);
      if (d>4.4) shrubs.push([x+dx,.34,z,.47*i,1.58,1.33,1.4,.21,.32,.15,'shrubPalm']);
      shrubs.push([x+dx,.34,z+b-1.04,.33*i,1.37,.82,1.31,.56,.62,.19,i%5?'shrub':'shrubGrass']);
    }
    if (palm) for(const dx of [-.27*w,.27*w]) trees.push([x+dx,z,3,.75,.8,2]);
  };
  // Keep the planting as actual islands instead of a sheet of paving under
  // the entire compound. Side and west courts retain their earlier extents.
  block(ground,pave,-1,-6,-.18,102,.285,40.7);
  block(ground,pave,-1,-135.5,-.18,106,.285,36);
  block(ground,pave,-76.5,-131.5,-.18,29,.285,28);
  for (const side of [-1,1]) {
    bed(side*26,5.5,17.6,4.1,true);
    bed(side*27,-2.4,15.6,5.4);
    bed(side*17.74,-2.4,2.89,4.45);
    // Slim dark-green standards with two lanterns, not a row of oversized
    // cones. Reserve each base independently of both beds and circulation.
    for(const [u,v] of [[17.6,1.9],[17.6,-6.5],[36.9,5.5],[36.9,-2.4]]) {
      if (!clear(side*u,v,1.56,.54,'lamp')) continue;
      const [x,z]=ground.P(side*u,v);
      lamps.push([x,z]);
      tint(cyl(x,z,.08,.55,.21,.14,8),0x254334);
      tint(cyl(x,z,.58,3.54,.098,.06,8),0x254334);
      tint(box(ground,side*u,v,3.36,1.34,.1,.1),0x254334);
      for (const k of [-1,1]) {
        tint(cyl(x+.63*k,z,3.40,.19,.093,.17,6),0x254334);
        put(light,cyl(x+.63*k,z,3.58,.52,.134,.19,6));
        tint(cyl(x+.63*k,z,4.08,.16,.27,.053,6),0x254334);
      }
    }
  }
  // Keep the existing pair of parked vehicles on a single legible paved
  // apron, outside the ceremonial square. Positions are illustrative.
  if (clear(36,-9.45,9.64,5.26,'car_bay')) {
    tint(box(ground,36,-9.45,-.15,9.64,.31,5.26),0x8e8a81);
    for (let i=0;i<4;i++) block(ground,white,31.35+3.1*i,-9.45,.13,.105,.076,4.97);
    for (const u of [32.9,39.1]) parkVehicle(ctx,...ground.P(u,-9.45),-Math.PI/2,.16);
  }
  // Carry shade around the corner into the adjoining public frontage. The
  // native canopy system still applies its crown/building/road rejection.
  const green = [];
  for (const [x,z,sp,scale] of [
    [-187,-1390,0,.93],[-176,-1395,7,.95],[-167,-1387,8,.84],
    [-175,-1422,0,.94],[-176,-1438,7,.75],[-178,-1456,8,.87],
    [-177,-1474,0,.78],[-62,-1396,8,.72],[-61,-1385,0,.82],
    [-87,-1385,7,.61],[-139,-1385,0,.66],
  ]) {
    if (!clear(x-ground.cx,z-ground.cz,4.2,4.2,'green')) continue;
    green.push([x,z]);
    trees.push([x,z,sp,scale,1.26,2]);
    for (let j=0;j<6;j++) {
      const a=j*Math.PI/3;
      shrubs.push([x+Math.cos(a)*1.5,.06,z+Math.sin(a)*1.4,a,1.38,.97,1.22,.28,.44,.19]);
    }
  }
  // Connect the ceremonial paving to the public sidewalk without covering
  // the lawn strip at either side or painting across the cross street.
  block(ground,pave,0,15.65,-.16,8.18,.265,2.6);
  // A flush red / charcoal inlay, not a fountain. Base aligns to the native
  // wind-driven flag in trees-wind-bakes. Keep clear of the crossing ribbon.
  const motif=frame(-114,-1396.5,Math.PI/4);
  tint(box(motif,0,0,.06,6.84,.104,6.84),0x564946);
  tint(box(ground,0,0,.08,5.26,.129,5.26),0xb36147);
  for (const side of [-1,1]) {
    tint(box(ground,side*13.2,.62,.035,.43,.133,20.6),0x756158);
    tint(box(ground,0,.62+side*10.52,.035,26.83,.133,.44),0x756158);
  }
  put(metal,box(ground,0,-8,.075,3.4,.32,2.8));
  put(stone,box(ground,0,-8,.36,2.85,.29,2.29));
  put(white,cyl(-114,-1404.5,.63,15.32,.13,.072,10));
  put(gold,cyl(-114,-1404.5,15.94,.18,.12,.08,8));

  const street=courtStreetPlan(ctx.ROADS,ctx.MA_BOUND);
  if (street) {
    ctx.maFrontage = { id:MA_FRONTAGE, cuts:street.cuts };
    for (const panel of street.panels) {
      put(pave,ext([panel],-.16,.179),-1);
      const [a,b]=panel;
      const o=frame(a[0],a[1],Math.atan2(b[1]-a[1],b[0]-a[0]));
      const L=Math.hypot(b[0]-a[0],b[1]-a[1]);
      block(o,stone,L/2,.17,.11,L-.12,.12,.26,-1);
    }
  }
  return {front:f, top, piers, beds, lamps, street, green};
}
