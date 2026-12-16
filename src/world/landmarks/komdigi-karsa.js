import * as THREE from 'three';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { distToRingBoundary, pointInRing, strutBetween } from '../arch/tectonic-kernel.js';
import { measure3DText, put3DText } from './text-3d.js';
import { mountLogoOnFrame } from './official-logos.js';
import * as KD from './komdigi-site-plan.js';

// Medan Merdeka Barat 8 + 9. Elevations, coverage and inference limits:
// docs/research/komdigi-karsa.md. No new shader, stock landmark palette.
export function komdigiKarsa(ctx, m) {
  const { LMK } = ctx;
  const { frame, ext, box, cyl, edges, offR, safeInset, hollowParapet, dominantWallAngle } = ctx.LK;
  const { white, silver, slate, iron, blue, dark, navy, stone, deck, grass, emblem } = m;
  const audit = { bands: [], roof: [], beds: [], trees: [], walks: [], signs: [], ground: [] };
  const slab = (id, mat, ring, y, top) => LMK.put(mat, ext([ring], y, top), id);
  const block = (id, mat, f, ...args) => LMK.put(mat, box(f, ...args), id);
  const rim = (id, mat, r, y, top, off, width) =>
    LMK.put(mat, hollowParapet(r, y, top, off, width), id);
  const bed = (id, x, z, w, d, base=.17) => {
    if (ctx.roadIntel?.findGroundRoadAtFootprint(x,z,1,0,w/2,d/2,.18,true)) return;
    const f = frame(x,z,0);
    block(id,stone,f,0,0,-.15,w,base+.53,d);
    block(id,slate,f,0,0,base+.38,w-.24,.06,d-.24);
    audit.beds.push({x,z,w,d});
    const n = Math.floor(Math.max(w,d)/.88);
    const green = globalThis.window && (window.__EXTRA_SHRUBS ||= []);
    for (let i=0; i<n; i++) {
      const s = (i-(n-1)/2)*.87;
      green?.push([x+(w>d?s:0),base+.43,z+(w>d?0:s),i*.72,.85,.62,.82,
        i%5===0?.48:.24,i%5===0?.52:.46,.15,'shrubPucuk']);
    }
  };
  function reserve(rect, trees) {
    const [x0,x1,z0,z1] = rect;
    registerParcelExclusion(ctx,(x0+x1)/2,(z0+z1)/2,(x1-x0)/2,(z1-z0)/2,0,'merdeka-barat');
    (ctx.CUSTOM_NO_TREE_RECTS ||= []).push(...KD.rectsWithHoles(rect,trees));
    for (const [x,z,sp,sc] of trees) {
      (ctx.state.EXTRA_TREES ||= []).push([x,z,sp,sc,1.1,2]);
      audit.trees.push([x,z,sp,sc]);
    }
  }
  // Split each projecting white ribbon into a light face and narrow metallic return.
  // Glass runs to the soffit, including the final storey (no daylight under the roof).
  function ribbons(id,r,base,top,n,glass,height,recess=.56) {
    const pitch=(top-base)/n;
    slab(id,glass,safeInset(r,recess),base,top);
    const shadow=safeInset(r,.14);
    for (let k=0;k<n;k++) {
      const y=base+pitch*k;
      slab(id,silver,shadow,y,y+.18);
      slab(id,white,r,y+.18,y+height);
      audit.bands.push({id,y,recess});
    }
  }
  // An observed offset roof region must fit the actual footprint including
  // concavities. Don't relocate it to the centre of an unrelated wing.
  function fits(id,r,f,w,d) {
    const corners=[];
    for (const a of [-1,1]) for (const b of [-1,1]) {
      const p = f.P(a*w/2,b*d/2);
      if (!pointInRing(...p,r) || distToRingBoundary(...p,r)<1.8) return false;
      corners.push(p);
    }
    audit.roof.push({id,corners});
    return true;
  }
  // Split runs with low aluminium skirts touching the slab. The old tilted
  // panels in the south wing hovered over the roof.
  function array(id,r,x,z,w,count,y) {
    const f=frame(x,z,dominantWallAngle(r)), d=count*2.85-.65;
    if (!fits(id,r,f,w,d)) return;
    for (let i=0;i<count;i++) {
      const v=(i-(count-1)/2)*2.85;
      block(id,silver,f,0,v,y-.02,w,.27,2.08);
      for (const side of [-1,1]) block(id,navy,f,side*w*.25,v,y+.25,w*.5-.29,.09,1.94);
    }
  }
  function front({fid:id,ring:r}) {
    const east=edges(r,38).filter(e=>e.n[0]>.9).sort((a,b)=>b.l-a.l)[0];
    const f=frame(...east.fr.P(east.l/2,0),Math.atan2(east.n[1],east.n[0]));
    slab(id,stone,r,-.15,.75);
    slab(id,dark,safeInset(r,1.5),.75,4.6);
    for (const e of edges(r,12)) {
      const n=Math.floor(e.l/6);
      for (let j=0;j<n;j++) {
        const [x,z]=e.fr.P((j+.5)*e.l/n,.56);
        if (x>-568 && Math.abs(z-KD.AXIS_Z)<4.2) continue;
        LMK.put(silver,cyl(x,z,.72,3.9,.32,.32,10),id);
      }
    }
    // Seven storeys including the glazed lobby. Uppermost band sits in deep shade.
    ribbons(id,r,4.6,21.1,5,blue,1.42);
    slab(id,white,r,21.1,21.96);
    slab(id,dark,safeInset(r,1.08),21.96,24.44);
    for (const e of edges(r,12)) {
      const n=Math.round(e.l/2.32);
      for (let i=1;i<n;i++) {
        block(id,silver,e.fr,i*e.l/n,.53,4.74,.072,16.42,.1);
      }
    }
    slab(id,slate,offR(r,2.08),24.44,24.64);
    slab(id,white,offR(r,2.14),24.64,25.92);
    slab(id,deck,offR(r,1.9),25.92,26.07);
    rim(id,white,r,26.05,26.52,2.14,.39);
    rim(id,silver,r,26.52,26.62,2.18,.48);
    const text='Kementerian Komunikasi dan Digital RI';
    const w=measure3DText(text,1.09,.075), v=east.l/2-3.3;
    const [sx,sz]=f.P(2.145,v-w/2-1.78);
    put3DText(LMK,slate,text,sx,24.97,sz,...f.u,1.09,.095,id,.075,.08);
    mountLogoOnFrame(ctx,f,2.21,v-.65,25.54,1.34,1.18,Math.PI/2,emblem,
      {mat:white,depth:.12,fid:id,label:'Komdigi'});
    audit.signs.push({text,w,span:east.l,normal:f.u});
    // Offset glazed roof pavilion with two setback eaves.
    const roof=frame(...f.P(-15,9),f.a), y=26.07;
    if (fits(id,r,roof,20.8,19.4)) {
      block(id,stone,roof,0,0,y-.04,20.8,.48,19.4);
      block(id,blue,roof,0,0,y+.44,18.4,2.66,17.2);
      for(const side of [-1,1]) for(let k=-3;k<=3;k++)
        block(id,silver,roof,9.2*side,k*2.38,y+.44,.15,2.66,.12);
      block(id,white,roof,0,0,y+3.1,20.2,.34,18.6);
      block(id,slate,roof,0,0,y+3.44,19.8,.12,18.2);
      block(id,deck,roof,0,0,y+3.56,18.8,.16,17.3);
      block(id,silver,roof,0,0,y+3.72,11.15,.45,10.7);
      block(id,white,roof,0,0,y+4.17,12.35,.26,11.8);
    }
    array(id,r,-587,-970,16.2,4,y);
    array(id,r,-588,-920,14.8,3,y);
    // Frame the actual recessed lobby rather than floating a logo over the kerb.
    block(id,stone,f,-.64,0,.69,1.84,.145,9.9);
    block(id,blue,f,-1.15,0,.835,.74,3.5,8.6);
    for(const z of [-4.28,-2.15,0,2.15,4.28]) block(id,silver,f,-.74,z,.835,.14,3.5,.12);
    block(id,silver,f,-.78,0,4.27,1.64,.31,9.0);
  }
  function arrival(id) {
    const C=KD.CANOPY, x0=KD.faceX(KD.AXIS_Z)-1.49,x1=C.colX+.9;
    const d=C.z1-C.z0, w=x1-x0, f=frame((x0+x1)/2,KD.AXIS_Z,0);
    // Paired shallow folds: a thin pale sheet over ribs, clear of the crossing.
    for (const side of [-1,1]) {
      const a=[0,C.y+1.08,0], b=[0,C.y,side*d/2];
      const at=(u,p,dy=0)=>f.P3(u,p[2],p[1]+dy);
      LMK.put(white,strutBetween(at(0,a),at(0,b),w,.15),id);
      for (const u of [-w/2+.17,0,w/2-.17])
        LMK.put(silver,strutBetween(at(u,a,-.17),at(u,b,-.17),.18,.24),id);
      const z=KD.AXIS_Z+side*(d/2-1);
      LMK.put(silver,cyl(C.colX,z,.12,C.y-.12,.24,.21,10),id);
      block(id,silver,f,0,side*(d/2-1),C.y-.18,w,.23,.26);
      bed(id,-561.6,KD.AXIS_Z+side*12,1.5,6.6,KD.Y_APRON);
    }
    const a=KD.AXIS_Z;
    // Close the small variable gap to the real footway, without placing a
    // full-width slab across the landscaped verge.
    const p=[a-KD.PED_HW,a+KD.PED_HW].flatMap(z=>[[KD.VERGE_X1,z],[KD.roadCenterX(z)-KD.ROAD_HW-KD.SIDEWALK_W+.14,z]]);
    const walk=[p[0],p[1],p[3],p[2]];
    slab(id,stone,walk,.12,KD.Y_PATH);
    audit.walks.push(walk);
    for (const z of [-957,-937,-925,-917]) bed(id,-536.96,z,1.85,5.4);
  }

  function rear({fid:id,ring:r}) {
    const y=25;
    slab(id,stone,r,-.15,.56);
    slab(id,dark,safeInset(r,.92),.56,3.9);
    ribbons(id,r,3.9,24.46,6,blue,1.58,.62);
    for(const e of edges(r,8)) {
      const n=Math.max(2,Math.round(e.l/5.6));
      for(let i=0;i<n;i++) {
        const s=(i+.5)*e.l/n;
        block(id,white,e.fr,s,.32,.51,.44,23.97,.81);
        block(id,silver,e.fr,s+e.l/n*.25,.59,4.25,.08,19.94,.12);
      }
    }
    slab(id,white,r,24.46,24.94);
    slab(id,deck,safeInset(r,.22),24.92,y+.06);
    rim(id,white,r,24.89,25.94,.065,.52);
    rim(id,silver,r,25.94,26.1,.115,.6);
    array(id,r,-666.8,-922.2,29,4,y+.06);
    // The barrel's ribs follow its curve. Previously straight chords hovered
    // over the curved shoulders. The two end upstands land on the deck.
    const f=frame(-678,-950,dominantWallAngle(r));
    if (fits(id,r,f,11.5,26.4)) {
      block(id,white,f,0,0,y,11.5,.49,26.4);
      const arch = (i,v,h=0) => {
        const t=Math.PI*i/8;
        return f.P3(5.4*Math.cos(t),v,y+.49+2.15*Math.sin(t)+h);
      };
      for(let k=0;k<8;k++) {
        const a=arch(k,0),b=arch(k+1,0);
        const g = new THREE.BoxGeometry(Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])+.035,.16,25.94);
        g.rotateZ(Math.atan2(b[1]-a[1],-Math.hypot(b[0]-a[0],b[2]-a[2]))).rotateY(-f.a);
        LMK.put(deck,g.translate(...a.map((t,i)=>(t+b[i])/2)),id);
        for(let j=-3;j<=3;j++)LMK.put(silver,strutBetween(arch(k,4.26*j,.085),arch(k+1,4.26*j,.085),.17,.12),id);
      }
      for (const side of [-1,1]) {
        const g = new THREE.CylinderGeometry(5.4,5.4,.2,8,1,false,-Math.PI/2,Math.PI)
          .rotateX(-Math.PI/2).scale(1,2.14/5.4,1).rotateY(-f.a);
        LMK.put(white,g.translate(...f.P3(0,12.94*side,y+.49)),id);
      }
    }
  }
  function court(id) {
    // Keep the games, civic footpath and planting separate. Two previous
    // parked cars sat in the annex; a free-standing roof bisected a court.
    const C=KD.COURT_PAVING;
    const r=[[C.x0,C.z0+6.5],[C.x1,C.z0+6.5],[C.x1,C.z1],[C.x0+14,C.z1],
      [C.x0+14,-938],[C.x0+11,-943],[C.x0+11,-955],[C.x0,-961]];
    slab(id,stone,r,-.15,.185);
    reserve([-646,-599,-966,-914],[
      [-630.7,-959.6,'ketapang_tier',.76],[-623.4,-958.6,'palem',.86],
      [-614,-958.4,'palem',.86],[-605.9,-951.3,'ketapang_tier',.87],
      [-606.4,-940.7,'ketapang_tier',.86],[-605.7,-928.9,'palem',.95],
      [-628.9,-925.2,'palem',.76]
    ]);
    for(const x of [-631.9,-623.4,-614])bed(id,x,-961.5,6.4,1.38);
    for(const z of [-951.3,-940.7,-928.9])bed(id,-604.3,z,1.3,7);
    // The court path reaches the east wall and the edge of the adjoining
    // pavement. The narrow north-south strip meets it, not the playing area.
    block(id,deck,frame(-615.65,-939,0),0,0,.13,34.6,.157,1.86);
    for (const [z0,z1] of [[-968,-939.93],[-938.07,-913.3]])
      block(id,deck,frame(-600.68,(z0+z1)/2,0),0,0,.13,2.33,.157,z1-z0);
  }
  function karsa({fid:id,ring:r}) {
    // Single folded envelope following the OSM zig-zag. The outer point
    // projects over the drive at upper levels ONLY; recess the ground storey.
    const podium=safeInset(r,1.55).map(([x,z])=>[Math.min(-570.35,x),Math.min(-991.2,z)]);
    audit.ground.push({id,r:podium});
    slab(id,stone,podium,-.15,.54);
    slab(id,dark,podium,.54,4.88);
    const cap=38;
    ribbons(id,r,4.88,cap,8,dark,2.96,.72);
    for (const e of edges(r,5)) {
      const n=Math.ceil(e.l/4.1);
      for(let i=1;i<n;i++)for(let k=0;k<8;k++)
        block(id,deck,e.fr,i*e.l/n,-.014,5.10+k*4.14,.055,2.68,.045);
    }
    slab(id,deck,r,cap,cap+.14);
    rim(id,white,r,cap-.02,cap+.95,.025,.48);
    rim(id,silver,r,cap+.95,cap+1.05,.08,.56);
    const a=dominantWallAngle(r), north=frame(-585.2,-1032.3,a),south=frame(-585.8,-1003.8,a);
    if(fits(id,r,north,14.2,14.2)) {
      block(id,silver,north,0,0,cap+.12,14.2,.39,14.2);
      block(id,grass,north,0,0,cap+.51,13.6,.12,13.6);
      block(id,white,north,0,0,cap+.63,6.4,1.8,5.4);
      block(id,deck,north,0,0,cap+2.43,6.55,.17,5.55);
    }
    if(fits(id,r,south,14.2,14.2)) {
      block(id,deck,south,0,0,cap+.11,14.2,.51,14.2);
      for(const u of [-3.4,3.4])for(const v of [-3.4,3.4]){
        const [x,z]=south.P(u,v);
        LMK.put(white,cyl(x,z,cap+.62,3.17,2.12,2.24,14),id);
        LMK.put(slate,cyl(x,z,cap+3.79,.21,1.76,1.76,14),id);
      }
    }
    // The door recess, crossing and landing all share one axis; the public
    // lawn is kept away from the two existing road edges.
    const z=-1017.5;
    const lawn=[[-564.7,-1042],[-542.6,-1041.4],[-542.6,-991.4],[-564.7,-991.4]];
    slab(id,grass,lawn,-.15,.185);
    const end=-526.5-4-2.1+.12;
    const walkway=[[-570.6,z-1.55],[end,z-1.55],[end,z+1.55],[-570.6,z+1.55]];
    slab(id,stone,walkway,.13,.345);
    audit.walks.push(walkway);
    const entry=frame(-570.35,z,0);
    block(id,silver,entry,0,0,.44,.5,3.99,7.2);
    block(id,blue,entry,.16,0,.44,.29,3.68,6.66);
    for(const s of [-1,0,1]) block(id,iron,entry,.31,3.24*s,.44,.1,3.7,.09);
    block(id,deck,entry,.4,0,.214,1.18,.23,7.48);
    reserve([-564.7,-541,-1042,-991],[
      [-559.0,-1001,'palem',1.05],[-559.0,-1008,'palem',1.14],[-559.0,-1013,'palem',.92],
      [-559.0,-1023,'palem',.94],[-559.0,-1029,'palem',1.08],[-560.4,-1034.4,'palem',.79],
      [-550,-997,'ketapang_tier',.92],[-550,-1006,'ketapang_tier',.84],
      [-553,-1027,'ketapang_tier',.66]
    ]);
    for(const side of [-1,1])bed(id,-556,z+side*3,7,1.25);
    for(const pz of [-1002,-1012,-1024,-1034])bed(id,-543.9,pz,1.36,6.3);
  }
  function wing({fid:id,ring:r}) {
    const base=safeInset(r,1.28).map(([x,z])=>[Math.max(x,-683.55),Math.min(z,-987.9+(x+608)*.019)]);
    audit.ground.push({id,r:base});
    slab(id,stone,base,-.15,.62);
    slab(id,dark,base,.62,4.1);
    ribbons(id,r,4.1,20.54,5,blue,1.64);
    for(const e of edges(r,10)) {
      const n=Math.round(e.l/2.75);
      for(let i=1;i<n;i++) block(id,silver,e.fr,i*e.l/n,.525,4.21,.09,16.26,.13);
      if(e.n[1]>.96)for(const t of [.1,.89]) block(id,silver,e.fr,t*e.l,.28,4.11,1.4,16.46,.68);
    }
    slab(id,white,r,20.54,20.95);
    slab(id,deck,safeInset(r,.16),20.95,21.1);
    rim(id,white,r,20.90,21.88,.055,.55);
    rim(id,silver,r,21.88,22.04,.11,.73);
    array(id,r,-644,-997.3,36,5,21.1);
    for (const z of [-1003.3,-997.9,-992.5]) {
      LMK.put(white,cyl(-675,z,21.06,3.14,2.27,2.4,14),id);
      LMK.put(slate,cyl(-675,z,24.2,.24,1.79,1.79,14),id);
    }
  }
  // One roof, one owner: ov_c48085426c previously drew a hip-roofed
  // house THROUGH an independent glass canopy. Follow the atlas envelope.
  function streetCanopy(id) {
    const f=frame(-551.93,-1043.76,.032);
    // Paved landing under the arch, not a strip of leftover grass.
    block(id,deck,f,0,.36,-.15,14.08,.436,6.36);
    const section=i=>f.P3(0,3.35*Math.sin(i*Math.PI/12),4.2+1.6*Math.cos(i*Math.PI/12));
    // Flat local X is the span; rotate the assembled transverse strips with the outline.
    for(let i=-6;i<6;i++){
      const a=section(i),b=section(i+1);
      const dz=3.35*(Math.sin((i+1)*Math.PI/12)-Math.sin(i*Math.PI/12));
      const g=new THREE.BoxGeometry(14.08,.14,Math.hypot(dz,b[1]-a[1])+.025)
        .rotateX(-Math.atan2(b[1]-a[1],dz)).rotateY(-f.a);
      LMK.put(blue,g.translate(...a.map((v,j)=>(v+b[j])/2)),id);
    }
    for(const side of [-1,1]) {
      block(id,silver,f,0,side*3.24,4.02,14.12,.21,.31);
      for(const u of [-6.32,0,6.32]){
        const v=side<0?-2.42:3.24;
        const [x,z]=f.P(u,v);
        if(side<0) block(id,silver,f,u,-2.81,3.95,.22,.16,1.12);
        LMK.put(silver,cyl(x,z,-.15,4.17,.14,.13,8),id);
      }
    }
  }
  return {front,arrival,rear,court,karsa,wing,streetCanopy,audit};
}
