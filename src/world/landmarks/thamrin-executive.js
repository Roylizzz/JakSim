import { getRoadCorridorIntel } from '../road-corridor-intel.js';
import * as THREE from 'three';
import { PLINTH_EMBED_Y, createEdgeFrame, dominantWallAngle } from '../arch/tectonic-kernel.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { put3DText } from './text-3d.js';

// See docs/research/thamrin-executive.md. Units are metres. Both atlases
// contain the same two rings with *different* starting indices.
const DECK = 31.5, TRANSFER = 37, TYPICAL = 3.88, LEVELS = 36;
const residenceY = i => TRANSFER + TYPICAL * i;

function site(ctx, fid) {
  const { LK, LMK } = ctx;
  const put = (mat, geo) => LMK.put(mat, geo, fid);
  return {
    put,
    bar: (mat, f, ...a) => put(mat, LK.box(f, ...a)),
    solid: (mat, p, base, top) => put(mat, LK.ext([p], base, top)),
    pole: (mat, f, u, v, y, h, r) => put(mat, LK.cyl(...f.P(u,v), y, h, r, r, 8)),
  };
}

// Clip the same part, not two extruded boxes on top of one another.
// x=xCut intersects just the S return, freeing a real open piloti level.
function eastOf(ring, xCut) {
  const out = [];
  for (let i=0; i<ring.length; ++i) {
    const [ax,az] = ring[i], [bx,bz] = ring[(i+1)%ring.length];
    if (ax>=xCut) out.push(ring[i]);
    if ((ax>=xCut)!==(bx>=xCut)) out.push([xCut, az+(bz-az)*(xCut-ax)/(bx-ax)]);
  }
  return out;
}

export function buildExecutiveTower(ctx, { fid, ring }, m) {
  const { LK } = ctx;
  const { put, bar, solid } = site(ctx, fid);
  const west = Math.min(...ring.map(p=>p[0]));
  const top = residenceY(LEVELS);
  const core = LK.safeInset(ring, .99);
  solid(m.aqua, eastOf(core, west+13.4), DECK, TRANSFER);
  // Poolside gym: the glazed wall looks west onto the timber walk.
  const gym = LK.edges(ring, 12).find(e => e.n[0]<-.9 && e.a[0]>west+14);
  if (gym) {
    for (let i=0; i<=9; i++) bar(m.white,gym.fr,.55+i*(gym.l-1.10)/9,.79,DECK,.14,5.52,.5);
    for (const y of [.21,3.52,5.2]) bar(m.white,gym.fr,gym.l/2,.78,DECK+y,gym.l-.45,.17,.52);
  }
  const toe = LK.edges(ring, 12).find(e=>e.a[0]<west+1 && e.b[0]<west+1);
  if (toe) {
    for (const u of [1.3,toe.l/2,toe.l-1.3]) for (const v of [1.18,7.3,12.5])
      bar(m.white,toe.fr,u,v,DECK,1.26,TRANSFER-DECK+.12,1.22);
  }

  // Two double-height recesses on the inner western return only (not
  // horizontal stripes through the whole tower). Keep the glass back wall.
  // The west return stops approximately four rows below the north shaft
  // in the oblique aerial. Split at the concave elbow and the opposite
  // south edge; preserve the kink in the authentic long eastern wall.
  const shoulder = LEVELS-4;
  const yLow = residenceY(shoulder);
  const corner = LK.edges(ring,16).find(e=>e.n[1]<-.90 && e.a[0]<west+1);
  const pivot = ring.indexOf(corner.b);
  const outline = ring.slice(pivot).concat(ring.slice(0,pivot));
  const cut = LK.edges(outline,20).find(e=>e.n[1]>.90);
  const split=[corner.b[0],cut.a[1]+(corner.b[0]-cut.a[0])*cut.t[1]/cut.t[0]];
  const lower = [corner.b,split,cut.b,corner.a];
  const upper = [...outline.slice(0,outline.indexOf(cut.a)+1),split];
  solid(m.glass,core,TRANSFER+.02,yLow);
  solid(m.glass,LK.safeInset(upper,.99),yLow,top);
  const sky = new Set([16,25]);
  for (const [loop,start,end] of [[ring,0,shoulder],[upper,shoulder,LEVELS]]) {
    for (const e of LK.edges(loop,6)) {
      const { fr, l } = e;
      const inner = start===0 && e.n[0]<-.9 && e.a[0]>west+14 && l>12;
      const bays = Math.max(2,Math.round(l/2.98));
      const spacing = (l-1.16)/bays;
      const skyA = .58, skyB = l-.58;
      for (let j=0; j<=bays; ++j) {
        const x = .58+j*spacing;
        const full = j===0 || j===bays;
        const shear = l>20 && (j===1 || j===bays-1);
        const width = full ? 1.12 : shear ? 1.38 : j%2 ? .41 : .64;
        const pier = (a,b) => bar(shear ? m.grey : m.white,fr,x,.52,residenceY(a),
          width,residenceY(b)-residenceY(a),full?1.34:1.13);
        if (inner && !full) { pier(0,16); pier(18,25); pier(27,end); }
        else pier(start,end);
      }
      for (let i=start; i<end; ++i) {
        const y = residenceY(i);
        const fascia = (a,b) => {
          if (b-a<.15) return;
          bar(m.white,fr,(a+b)/2,.59,y,b-a,.82,1.22);
          // Dark rail nested in the balcony reveal, never on the projecting face.
          if (l>14) bar(m.dark,fr,(a+b)/2,.23,y+.81,b-a,.61,.08);
        };
        if (inner && sky.has(i-1)) {
          fascia(.07,skyA); fascia(skyB,l-.07);
        } else fascia(.07,l-.07);
      }
      if (inner) for (const i of sky) {
        const u=(skyA+skyB)/2, y=residenceY(i);
        bar(m.grey,fr,u,.44,y+.73,skyB-skyA,.92,.98);
        bar(m.white,fr,u,.44,y+1.64,.68,TYPICAL*2-1.61,1.06);
        bar(m.stone,fr,u,.43,y+1.61,skyB-skyA-.24,.10,.8);
        for (const du of [-5,-3.3,-1.7,1.7,3.3,5]) {
          (ctx.state.EXTRA_TREES ||= []).push([...fr.P(u+du,.43),'semak_tropis',.29,.21,3,y+1.71]);
        }
      }
      // Slender blue-green vertical glazing at the head of the N wing.
      if (e.n[1]<-.9 && e.a[1]<1370 && start===0) {
        bar(m.aqua,fr,1.93,.11,TRANSFER,2.5,top-TRANSFER,.38);
        for (const u of [.69,3.17]) bar(m.white,fr,u,.09,TRANSFER,.17,top-TRANSFER,.52);
      }
    }
  }
  // Stitch the shallow jogs at service risers with continuous wall returns.
  for (const e of LK.edges(ring,.1)) if (e.l<6)
    bar(m.grey,e.fr,e.l/2,.55,TRANSFER,e.l+.08,top-TRANSFER,1.2);
  solid(m.white,ring,TRANSFER-.39,TRANSFER+.04);
  for (const [cap,y] of [[upper,top],[lower,yLow]]) {
    solid(m.white,cap,y-.33,y+.17);
    solid(m.stone,LK.safeInset(cap,.29),y+.15,y+.2);
    put(m.white,LK.hollowParapet(cap,y+.13,y+1.29,-.035,.35));
  }
  const enclosure=LK.safeRoofBox(lower,{maxW:8.5,maxD:6.2,margin:2});
  if (enclosure) {
    const f=LK.frame(enclosure.cx,enclosure.cz,enclosure.ang);
    for(const v of [-2.2,2.2]) {
      for (const u of [-3,3]) bar(m.grey,f,u,v,yLow+.18,.33,5.83,.33);
      for (let i=0;i<8;i++) bar(m.grey,f,0,v,yLow+1.1+i*.63,6.15,.37,.16);
    }
    bar(m.stone,f,0,0,yLow+5.96,6.8,.31,5.1);
    bar(m.grey,f,0,0,yLow+.19,4.74,3.22,3.65);
  }
  // Low setback service penthouse and screened roof. Equipment layout is
  // inferred; keep it inside the actual L, below the 183 m mapped top.
  const box = LK.safeRoofBox(upper,{maxW:12.5,maxD:9.6,margin:1.85});
  if (box) {
    const f=LK.frame(box.cx,box.cz,box.ang);
    bar(m.white,f,0,0,top+.17,box.pw,182.48-top-.17,box.pd);
    bar(m.stone,f,0,0,182.48,box.pw+.16,.52,box.pd+.16);
    for (const side of [-1,1]) {
      bar(m.dark,f,0,side*box.pd/2,top+.87,box.pw*.68,2.78,.15);
      for (let j=0; j<5; ++j)
        bar(m.aluminium,f,0,side*(box.pd/2+.1),top+.95+.58*j,box.pw*.69,.11,.12);
    }
  }
}

// Project the wayfinding pylon onto a pedestrian island facing the west lane.
// Reference: the photographed magenta panel, white butterfly and two lines.
function wayfinding(ctx,fid,m,f) {
  const { put, bar } = site(ctx,fid);
  const u=-4.1, v=22.4;
  bar(m.stone,f,u,v,.19,.6,.38,2.58);
  bar(m.grey,f,u,v,.52,.19,2.7,.22);
  bar(m.white,f,u,v,1.41,.20,2.18,2.52);
  bar(m.magenta,f,u-.105,v,1.47,.08,2.06,2.4);
  const [x,z]=f.P(u-.145,v);
  const nx=-f.u[0], nz=-f.u[1];
  for (const [name,y,h] of [['THAMRIN',2.39,.264],['EXECUTIVE RESIDENCE',2.14,.121]]) {
    put3DText(ctx.LMK,m.white,name,x,y,z,nx,nz,h,.023,fid,.115,.009);
  }
  const edge=createEdgeFrame(x,z,nz,-nx,nx,nz,2.79);
  const badge = s => put(m.white,edge.toWorldGeo(new THREE.ExtrudeGeometry(s,
    {bevelEnabled:false,curveSegments:4,depth:.031}).translate(0,0,-.007)));
  for (const k of [-1,1]) {
    badge(new THREE.Shape().moveTo(k*.012,.18)
      .quadraticCurveTo(k*.06,.53,k*.39,.6).quadraticCurveTo(k*.39,.3,k*.012,.18));
    badge(new THREE.Shape().moveTo(k*.025,.14)
      .quadraticCurveTo(k*.33,.3,k*.32,.025).quadraticCurveTo(k*.15,-.08,k*.025,.14));
  }
  badge(new THREE.Shape([[-.57,-.94],[-.32,-.75],[-.32,-.86],[.56,-.86],[.56,-1.02],[-.32,-1.02],[-.32,-1.13]]
    .map(([a,b])=>new THREE.Vector2(a,b))));
}

function arrival(ctx,fid,m,f,bed) {
  const { bar, solid, pole }=site(ctx,fid);
  const { frame }=ctx.LK;
  // w466879860 runs NW–SE along the outer edge. Meet the physical near
  // edge of the service lane, not its centre. Keep the planted buffer open
  // where pedestrians disembark and at the parking throat on the north.
  const road=getRoadCorridorIntel(ctx);
  const halfWidth=id=>road?.getRoad?.(id)?.hw ?? 1.75;
  const curb = z => [-1249-(z-1358.5)*3.5/54+halfWidth('w466879860')+.02,z];
  const westZ = v=>f.P(0,v)[1];
  const apron=[curb(westZ(2)),f.P(1.2,2),f.P(1.2,50.5),curb(westZ(50.5))];
  solid(m.paving,apron,PLINTH_EMBED_Y,.20);
  registerParcelExclusion(ctx,...f.P(-3.0,26),3.0,24,f.a,'executive-entry');
  bar(m.glass,f,.24,32.5,.22,.45,4.7,10.3);
  for (const v of [27.5,30.6,32.5,34.4,37.5]) bar(m.aluminium,f,-.02,v,.2,.24,4.8,.13);
  bar(m.ochre,f,-.06,32.5,4.49,.44,.57,10.74);
  for (const v of [27.34,37.66]) bar(m.ochre,f,-.06,v,.2,.45,4.34,.4);
  // Shallow projecting lintel; the driveway itself stays uncovered.
  bar(m.grey,f,-1.61,32.5,4.34,3.87,.29,11.36);
  bar(m.warm,f,-3.28,32.5,4.30,.12,.06,10.98);
  for (const v of [27.33,37.67]) bar(m.white,f,-3.14,v,.20,.4,4.17,.42);
  for (const v of [28.88,36.12]) pole(m.aluminium,f,-5.1,v,.20,.78,.102);
  for (const v of [30.3,34.7]) bar(m.grey,f,-3.42,v,.196,6.55,.021,.12);
  for (const [v,len] of [[8.6,10.7],[18.7,5.8],[41.7,5.3],[47.6,4.8]]) {
    const along=frame(...f.P(-3.34,v),f.a+Math.PI/2);
    bed(along,0,0,.2,len,1.18,[0],.52,'palem');
  }
  wayfinding(ctx,fid,m,f);

  // North access connects the mapped cross-lane w1063797372 to an open
  // parking bay between columns, not to a continuous wall of lobby glass.
  const edgeZ=1354.5+halfWidth('w1063797372')+.02;
  const throat=[f.P(15.1,.96),[-1226.31,edgeZ],[-1220.02,edgeZ],f.P(21.4,.96)];
  solid(m.asphalt,throat,PLINTH_EMBED_Y,.16);
  registerParcelExclusion(ctx,...f.P(18.25,-1.8),3.13,2.25,f.a,'executive-garage');
  for (const u of [15.45,21.05]) {
    bar(m.stone,f,u,-1.68,.12,.39,.25,4.22);
    for (const v of [-3,-2.35,-1.7,-1.05,-.4]) bar(m.ochre,f,u,v,.36,.39,.045,.29);
  }
  for (const [u,len] of [[7,11],[27.5,8.6]]) bed(f,u,-1.94,.04,len,1.22,[],.51);
  // Projecting low canopy on the north return, with a clear path on its
  // long side and two supports behind the kerb (not inside the driveway).
  bar(m.white,f,6.95,-1.52,4.87,14.42,.45,4.47);
  bar(m.ochre,f,6.95,-3.73,4.81,14.41,.17,.16);
  bar(m.warm,f,6.95,-1.56,4.80,12.3,.105,.14);
  for (const u of [1.66,12.4]) bar(m.white,f,u,-3.05,PLINTH_EMBED_Y,.31,5.08,.31);
  // Eastern side and rear walk are on the private side of the service lanes.
  // These two arms meet at the SE corner; neither extends into the E garden.
  solid(m.paving,[f.P(33.63,2),f.P(36.44,2),f.P(36.44,57.55),f.P(33.63,57.55)],PLINTH_EMBED_Y,.18);
  solid(m.paving,[f.P(-.04,57.12),f.P(36.44,57.12),f.P(36.44,60.15),f.P(-.04,60.15)],PLINTH_EMBED_Y,.19);
  for (const v of [6,18,30,42,54]) {
    const along=frame(...f.P(37.35,v),f.a+Math.PI/2);
    bed(along,0,0,.032,6.0,1.1,[],.42);
  }
  for (const u of [4.4,16.4,28.4]) bed(f,u,60.9,.035,7.6,1.06,[],.42);

  // Green island between the two north lanes; do not lay speculative
  // crosswalk paint here. Keep both corners clear of the junction splays.
  const lawn=[[-1243,1343],[-1237,1341],[-1215,1345],[-1208,1349],[-1211,1351],[-1248,1350]];
  solid(m.stone,lawn,PLINTH_EMBED_Y,.20);
  solid(m.lawn,ctx.LK.safeInset(lawn,.26),.17,.26);
  for (const [x,z,s] of [[-1241,1346,'ketapang_tier'],[-1232,1345.9,'mahoni'],[-1223,1347,'tabebuya'],[-1215,1348,'palem']]) {
    (ctx.state.EXTRA_TREES ||= []).push([x,z,s,.64,.53,3,.26]);
  }
}

function leisureDeck(ctx,fid,m,f,bed) {
  const { put,bar,pole,solid }=site(ctx,fid);
  const { frame }=ctx.LK;
  // The long axis points to Cosmo Park (N). Its wider shallow end and
  // submerged canopy face the terrace seating opposite the gym windows.
  const pool = [[3.48,3.48],[14.42,3.48],[14.42,8.63],[11.6,8.63],
    [11.6,24.56],[3.48,24.56]].map(p=>f.P(...p));
  const inner = ctx.LK.safeInset(pool,.24);
  bar(m.wood,f,9.48,13.7,DECK,16.25,.19,23.74);
  solid(m.stone,pool,DECK+.17,DECK+.28);
  solid(m.water,inner,DECK+.26,DECK+.31);
  for (let i=0;i<16;i++) {
    const v=9.14+.98*i;
    bar(m.grey,f,14.72,v,DECK+.186,5.7,.01,.036);
  }
  for (const v of [5.2,11,18]) for (const z of [v-.31,v+.31]) {
    for (const u of [3.24,3.96]) pole(m.aluminium,f,u,z,DECK+.18,.81,.045);
    bar(m.aluminium,f,3.60,z,DECK+.96,.81,.09,.09);
  }
  for (const u of [3.13,7.58]) for (const v of [3.08,6.03])
    bar(m.grey,f,u,v,DECK+.17,.38,2.98,.38);
  bar(m.grey,f,5.355,4.55,DECK+3.12,5.56,.24,3.96);
  bar(m.stone,f,5.355,4.55,DECK+3.36,5.63,.09,4.02);
  for (const u of [10.15,12.22,14.29]) {
    bar(m.dark,f,u,2.59,DECK+.19,1.68,.33,.76);
    bar(m.paving,f,u,2.59,DECK+.51,1.72,.11,.8);
  }
  for (const v of [12,17,22]) {
    pole(m.dark,f,14.58,v,DECK+.19,.74,.12);
    pole(m.dark,f,14.58,v,DECK+.92,.08,.57);
    for (const k of [-1,1]) {
      bar(m.dark,f,14.58,v+k*.87,DECK+.19,.48,.47,.5);
      bar(m.dark,f,14.58,v+k*1.07,DECK+.64,.5,.51,.1);
    }
  }
  bed(frame(...f.P(1.31,13.81),f.a+Math.PI/2),0,0,DECK,22.58,1.34,[-7.1,.4,7.5],.44);
  bed(f,10.7,1.31,DECK,17.73,1.25,[-6,.5,6.7],.42);

  // Garden on the south shoulder of the podium, with a paved circuit
  // back through the undercroft. Separate inset whirlpool, not a second
  // lap pool under a fictitious cantilevered bar.
  bar(m.paving,f,16.83,49.97,DECK,31.5,.12,12.98);
  bar(m.lawn,f,10.09,49.7,DECK+.12,13.1,.07,7.48);
  bed(f,16.92,55.39,DECK+.12,30.73,1.42,[-12,-5.9,1,7.3,13],.54);
  for (const u of [4.0,10,16.15]) bed(f,u,44.7,DECK+.12,5.15,1.15,[],.43);
  const [cx,cz]=f.P(25,49.4);
  put(m.wood,ctx.LK.cyl(cx,cz,DECK+.12,.15,4.16,4.16,24));
  put(m.stone,ctx.LK.cyl(cx,cz,DECK+.27,.48,2.5,2.5,24));
  put(m.water,ctx.LK.cyl(cx,cz,DECK+.75,.05,2.17,2.17,24));
  for (const v of [47.1,49.4,51.7]) {
    bar(m.grey,f,30.67,v,DECK+.12,1.97,.32,.8);
    bar(m.paving,f,30.67,v,DECK+.44,2.05,.13,.79);
  }
  // Slatted picnic shelter: posts on the grass pad and a supported table.
  bar(m.wood,f,9.75,49.73,DECK+.19,6.15,.12,4.53);
  for (const u of [7,12.5]) {
    for (const v of [47.9,51.56]) bar(m.dark,f,u,v,DECK+.31,.17,2.67,.17);
    bar(m.dark,f,u,49.73,DECK+2.97,.17,.25,4.47);
  }
  for (let i=0;i<10;i++) bar(m.wood,f,9.75,47.7+.45*i,DECK+3.20,6.34,.16,.28);
  for (const v of [48.8,50.66]) bar(m.wood,f,9.75,v,DECK+.31,3.15,.49,.46);
  bar(m.dark,f,9.75,49.73,DECK+.31,2.48,.74,.43);
  bar(m.wood,f,9.75,49.73,DECK+1.04,3.14,.13,.85);
}

export function buildExecutiveBase(ctx,{fid,ring},m) {
  const {LK}=ctx;
  const {put,bar,solid}=site(ctx,fid);
  const nw=ring.reduce((a,b)=>a[0]+a[1]<b[0]+b[1]?a:b);
  const f=LK.frame(...nw,dominantWallAngle(ring));
  const shrubs=[];
  function bed(frame,u,v,y,length,width,offsets,scale,species='ketapang_tier') {
    const base = y<.1 ? PLINTH_EMBED_Y : y;
    bar(m.stone,frame,u,v,base,length,y+.55-base,width);
    bar(m.soil,frame,u,v,y+.54,length-.15,.065,width-.15);
    for (const x of offsets) (ctx.state.EXTRA_TREES ||= []).push(
      [...frame.P(u+x,v),species,scale,.72,3,y+.605]);
    if (y>1) {
      // Street-level shrub intake rejects every building footprint. Send
      // roof beds to native elevated understorey like the sky loggias.
      const n=Math.floor(length/1.38);
      for (let i=0;i<n;i++) {
        const du=(i-(n-1)/2)*1.38;
        if (!offsets.some(tree=>Math.abs(tree-du)<.68))
          ctx.state.EXTRA_TREES.push([...frame.P(u+du,v),'semak_tropis',.29,.23,3,y+.605]);
      }
      return;
    }
    for (let i=0;i<Math.floor(length);i++) {
      const [x,z]=frame.P(u+(i-(Math.floor(length)-1)/2),v+.05*Math.sin(i));
      shrubs.push([x,y+.605,z,i*.7,.84,.64,.76,.15,.43,.19,i%3?'shrubPucuk':'shrub']);
    }
  }

  solid(m.stone,ring,PLINTH_EMBED_Y,.16);
  const lobby = LK.safeInset(ring,.84);
  const n = lobby.findIndex(([x,z],i)=>z<1363 && x< -1227 && lobby[(i+1)%lobby.length][0]>-1212);
  if (n>=0) lobby.splice(n+1,0,...[[14.84,.99],[14.84,7.9],[21.61,7.9],[21.61,.99]].map(p=>f.P(...p)));
  solid(m.glass,lobby,.16,5.25);
  bar(m.asphalt,f,18.2,4.08,.16,6.34,.025,7.77);
  bar(m.dark,f,18.2,7.88,.185,6.65,4.45,.15);
  for (const k of [-1,1]) bar(m.white,f,18.2+k*3,3.74,.185,.10,.018,7.32);
  // Open slab edges, dark parking core set well back. No glazed curtain
  // wall across the garage. Eight parking tiers above the lobby.
  solid(m.dark,LK.safeInset(ring,5.9),5.18,DECK-.65);
  for (let level=0; level<8; ++level) {
    const y=5.15+level*3.225;
    solid(m.white,ring,y,y+.46);
    put(m.white,LK.hollowParapet(ring,y+.46,y+1.47,-.07,.27));
    if (ctx.WORLD_ANCHORS) {
      const cars=ctx.WORLD_ANCHORS.parkedVehicles ||= [];
      // Native cars are on the actual slabs and between the column lines,
      // never on top of the surrounding garden or on the service lane.
      for (const v of [16.65,22.90,47.9]) {
        if ((Math.floor(v)+level)%3===0) continue;
        const [x,z]=f.P(3.39,v);
        const grey=[.12,.56,.27,.67][(level+Math.floor(v))%4];
        cars.push({x,z,y:y+.46,yaw:f.ry,kind:'car',r:grey,g:grey,b:grey+.04});
      }
    }
  }
  for (const e of LK.edges(ring,7)) {
    const count=Math.ceil(e.l/7.2);
    for (let j=0;j<count;j++) {
      const u=.88+j*(e.l-.9)/count;
      const [x,z]=e.fr.P(u,.81);
      const arch=z<1362 && x > -1227 && x < -1220;
      const door=x < -1240 && z>1387 && z<1398;
      const y=arch||door ? 5.17 : .16;
      bar(m.white,e.fr,u,.81,y,.58,DECK-y,1.06);
    }
  }
  solid(m.white,ring,DECK-.64,DECK-.08);
  solid(m.paving,LK.safeInset(ring,.04),DECK-.08,DECK);
  put(m.white,LK.hollowParapet(ring,DECK-.03,DECK+.82,-.04,.28));
  put(m.aluminium,LK.hollowParapet(ring,DECK+.82,DECK+.94,-.045,.33));

  // Gold-edged vertical screen wraps the north-west leading corner. A
  // separate glazed gallery and exposed piers turn the S wing onto Avenue I.
  const faces=[LK.frame(...f.P(0,0),f.a+Math.PI/2),f];
  for (let j=0;j<2;++j) {
    const face=faces[j], out=j?-1:1;
    const span=j?11.28:13.76;
    for (let i=0;i<16;++i) bar(m.aluminium,face,.34+i*(span-.65)/15,out*.27,5.2,.108,23.66,.74);
    bar(m.ochre,face,span,out*.23,5.12,.9,24.59,1.18);
    bar(m.ochre,face,span/2,out*.21,29.6,span+1.12,1.18,1.19);
    for (const y of [5.15,14.82,24.5]) {
      bar(m.white,face,span/2,out*.4,y,span-.9,.62,1.05);
      bar(m.white,face,span/2,out*.4,y+3.05,span-.9,.44,1.05);
    }
  }
  for (const v of [26.9,32.8,38.2,42.6]) {
    bar(m.white,f,-.39,v,4.98,1.19,21.65,.98);
  }
  bar(m.ochre,f,-.38,34.7,26.41,1.49,4.86,17.67);
  bar(m.aqua,f,-1.16,34.7,26.92,.28,3.64,16.52);
  for (let i=0; i<9; ++i) bar(m.white,f,-1.29,26.65+i*2.01,26.87,.27,3.76,.12);
  bar(m.white,f,-.67,34.7,30.57,1.85,.89,18.08);
  bar(m.white,f,-.67,34.7,26.24,1.85,.54,18.04);
  arrival(ctx,fid,m,f,bed);
  leisureDeck(ctx,fid,m,f,bed);
  ctx.streetStreamer?.enqueueShrubs?.('thamrin-executive',shrubs);
}
