// Thamrin Residences (not Executive). See docs/research/thamrin-residences.md.
// Coordinates are metres in the JakSim atlas. The two surveys agree on the
// five tower footprints, the commercial-row alley and both tennis polygons.
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { put3DText } from './text-3d.js';
import { putRecessedFacadeRing } from './tectonic-grammar.js';
import { safeRoofBox } from '../arch/tectonic-kernel.js';

const POD = 24.5;
const DECK = POD + .02;

function kit(ctx, { fid, r }, palette) {
  const { box, frame, ext, cyl } = ctx.LK;
  const put = (role, mat, g) => ctx.LMK.put(mat,g,fid,{ owner:r.id, role });
  const block = (role,m,x,z,y,w,h,d,a=0) => put(role,m,box(frame(x,z,a),0,0,y,w,h,d));
  const prism = (role,m,p,y,h) => put(role,m,ext([p],y,y+h));
  const disc = (role,m,x,z,y,h,rad,n=20) => put(role,m,cyl(x,z,y,h,rad,rad,n));
  const shrubs = [];
  function bed(x,z,y,w,d,tree=null) {
    const bottom=y<1?-.15:y-.05;
    block('planter',palette.stone,x,z,bottom,w,y+.41-bottom,d);
    block('soil',palette.soil,x,z,y+.40,w-.24,.06,d-.24);
    const n=Math.floor(Math.max(w,d)/1.24);
    for(let i=0;i<n;i++){
      const offset=(i-(n-1)*.5)*1.24;
      shrubs.push([x+(w>d?offset:0),y+.46,z+(w>d?0:offset),i*1.6,.88,.82,.94,
        .15+(i%3)*.024,.34+(i%4)*.033,.14,i%3?'shrubPucuk':'shrubBloom']);
    }
    if(tree) (ctx.state.EXTRA_TREES ||= []).push([x,z,tree,tree==='palem' ? .74 : .63,.32,3,y+.46]);
  }
  return { put, block, prism, disc, bed, shrubs };
}

// Replace the solid top of the podium with the two winding arms in the
// high-angle east and west photographs. The shorter arms reach WEST between
// A/B and B/C. The common court between D/E runs east to the tennis fence.
function lagoon(ctx, p, k) {
  const { block, prism, disc, bed } = k;
  const mid = 1508;
  for(const s of [-1,1]){
    const z=t=>mid+s*t;
    const bend=[
      [-1190,9],[-1178,9],[-1178,14],[-1177.5,17],[-1176,21],
      [-1175.5,24],[-1176,27],[-1177,30],[-1177.6,33],[-1177.5,37],
      [-1176,41],[-1175,44],[-1175,48],[-1176,51],[-1177.4,54],
      [-1178,58],[-1178,61],[-1190.5,61],[-1190.5,57],[-1191,53],
      [-1192.5,49],[-1192.5,46],[-1191.6,42],[-1191.5,39],[-1192,36],
      [-1193.5,34],[-1196,33],[-1199,33],[-1204,34],[-1208,34.5],
      [-1211,34],[-1215,32.3],[-1219,32],[-1226,32],[-1226,22],
      [-1221,22],[-1217,23],[-1213,22],[-1210,20.7],[-1207,20],
      [-1203,20.6],[-1198,22],[-1194,22],[-1191,21],[-1190,19],
    ].map(([x,d])=>[x,z(d)]);
    if(s<0) bend.reverse();
    prism('lagoon-coping',p.sand,ctx.LK.offR(bend,.32),DECK-.04,.16);
    prism('lagoon',p.water,bend,DECK+.09,.09);
    block('pool-end',p.stone,-1184.3,z(62.4),DECK,13.5,.6,2.12);
    block('pool-end',p.cream,-1184.3,z(62.4),DECK+.59,13.7,.15,2.22);
    for(let i=-2;i<=2;i++) block('spout',p.steel,-1184.3+i*2.3,z(61.36),DECK+.4,.44,.12,.38);
    block('teak-crossing',p.teak,-1184,z(7),DECK-.025,17,.225,4.5);
    // Circular canopies straddle the pool edge, not the apartment core.
    const sx=-1193, sz=z(18);
    disc('sun-deck',p.stone,sx,sz,DECK,.23,4.25);
    disc('sun-deck',p.sand,sx,sz,DECK+.21,.13,4.12);
    for(const side of [-1,1]){
      disc('shade-post',p.dark,sx+side*2.55,sz,DECK+.29,2.85,.15,8);
      block('bench',p.teak,sx+side*1.8,sz,DECK+.34,.62,.44,3.9);
    }
    disc('canopy',p.white,sx,sz,DECK+3.1,.32,4.45,24);
    disc('oculus',p.stone,sx,sz,DECK+3.4,.16,1.12);
    disc('oculus',p.mint,sx,sz,DECK+3.53,.13,.88);

    // Small square shaded recess at the far edge of each west return.
    for(const x of [-1227.6,-1223]) for(const t of [24,30])
      block('shade-post',p.dark,x,z(t),DECK,.24,3.3,.24);
    block('pool-pavilion',p.granite,-1225.3,z(27),DECK+3.24,5.56,.36,7.34);
    block('pool-pavilion',p.stone,-1225.3,z(27),DECK+3.58,5.01,.10,6.86);
    for(const [x,t,w,d] of [
      [-1218.5,18,6,1.9],[-1214,37,7,1.9],[-1201.4,37,5.2,2],
      [s<0?-1193.72:-1195.6,47,s<0?1.14:2.2,5.3],[s<0?-1193.1:-1195.2,59,2.3,6.5],[-1173.3,35,2,6],
      [-1173.3,23,1.9,6],[-1173.1,53,2,7],[-1188,66,6,2.2],
    ]) bed(x,z(t),DECK,w,d,w>1.5?'palem':null);
    for(const [x,t,w,d] of [[-1220,35.5,3,1.25],[-1201,17,6,1.5],
      [-1193.8,38,2.4,1.4],[-1174,59,1.6,4],[-1173.2,16.6,1.7,3.7]])
      bed(x,z(t),DECK,w,d);
  }
  // Raised palm islands and a small dark reflecting basin on the east-west axis.
  block('stone-basin',p.stone,-1166.25,mid,DECK-.02,51,.13,9.4);
  block('reflecting-basin',p.reflection,-1166.25,mid,DECK+.09,50.5,.07,8.8);
  for(const x of [-1188,-1180,-1167,-1154,-1143]){
    for(const sign of [-1,1]) bed(x,mid+sign*3.1,DECK+.12,1.95,1.92,'palem');
  }
  for(const x of [-1184,-1161,-1148]){
    disc('fountain',p.dark,x,mid,DECK+.11,.48,1.03,12);
    disc('fountain',p.water,x,mid,DECK+.57,.09,.87,12);
  }
  block('paving',p.sand,-1193.6,mid,DECK-.03,2.5,.13,19);
  for(const s of [-1,1]){
    block('paving',p.sand,-1155.1,mid+s*8.52,DECK-.03,27,.13,2.28);
    for(const x of [-1166,-1158,-1150,-1144])
      bed(x,mid+s*11,DECK,4.12,1.3);
  }
  for(const x of [-1165,-1157,-1149,-1141,-1133])
    bed(x,1575.3,DECK,6.84,2.8,'palem');
  for(const x of [-1221,-1213,-1205,-1197]) bed(x,1438.05,DECK,6,2.1,'palem');
  // Tight wedge between the pool end and the north vehicle access.
  for(const [x,z] of [[-1177,1440],[-1171,1457],[-1168,1464],[-1131,1471]])
    bed(x,z,DECK,5.8,2.5,'palem');
  for(let i=0;i<4;i++){
    const x=-1174.6+i*.55;
    block('garden-seat',p.stone,x,1445.6+i*2.5,DECK,.7,.5,2.38,-.2);
    block('seat-cap',p.teak,x,1445.6+i*2.5,DECK+.46,.83,.17,2.51,-.2);
  }
  for(let z=1447;z<1570;z+=7.5) if(Math.abs(Math.abs(z-mid)-27)>6)
    bed(-1228.5,z,DECK,1.35,5.6);
  // South garden, shared play pad and the louvred BBQ shelters.
  prism('play-pad',p.garden,[[-1169,1553],[-1154,1553],[-1149,1558],[-1149,1568],
    [-1153,1571],[-1169,1571]],DECK-.04,.11);
  for(const x of [-1164,-1154]) for(const z of [1556,1565.5]) {
    disc('shade-post',p.steel,x,z,DECK+.05,2.68,.11,6);
    disc('sunshade',p.sand,x,z,DECK+2.66,.14,1.85,10);
    block('garden-seat',p.teak,x,z+1.65,DECK+.06,2.6,.46,.55);
  }
  for(const x of [-1143,-1134]){
    for(const dx of [-2,2]) for(const dz of [-3,3])
      block('garden-pavilion',p.stone,x+dx,1561+dz,DECK,.21,2.85,.21);
    for(let i=-3;i<=3;i++) block('garden-louvre',p.teak,x,1561+i,DECK+2.8,5.8,.23,.72);
    for(const dx of [-2,2]) block('crossbar',p.stone,x+dx,1561,DECK+2.68,.23,.18,7.8);
    bed(x,1567,DECK,5,1.8);
  }
}


// Podium outlines differ in start vertex and in the small lot cuts on the
// western edge between legacy and canonical. Use the two real shared anchors;
// the canopy spur is NOT another eight floors of garage.
function podiumOutline(ring) {
  const i=ring.findIndex(([x,z])=>x===-1231 && z===1434.5);
  const j=ring.findIndex(([x,z])=>x===-1123 && z===1561.5);
  if(i<0 || j<0) return ring;
  const loop=[...ring.slice(i),...ring.slice(0,i)];
  return [...loop.slice(0,loop.indexOf(ring[j])+1),[-1123.4,1579.8],[-1233.9,1577.6]];
}

// The public sidewalk lands at x=-1102.5. Keep it continuous: two narrow,
// flush curb cuts; no private asphalt or queue all the way to the carriageway.
function arrival(ctx,b,p,k){
  const { block, prism, disc, bed }=k;
  const street=-1102.5;
  registerParcelExclusion(ctx,-1112.65,1514.5,10.15,15,0,'thamrin-residences-east');
  registerParcelExclusion(ctx,-1119.7,1571.4,4.35,9.95,0,'thamrin-residences-corner');
  for(const z of [1503,1526]){
    block('drive',p.asphalt,(street-1125)/2,z,-.15,1125+street,.61,7);
    for(const j of [-1,1]) block('drive-lip',p.sand,-1108,z+j*3.27,.449,10.75,.044,.1);
  }
  block('layby',p.asphalt,-1115.2,1514.5,-.15,7.2,.6,16.1);
  block('lobby-paving',p.granite,-1122.26,1514.5,-.15,6.98,.64,16.11);
  block('walk',p.granite,(street-1118.9)/2,1514.5,-.15,1118.9+street,.61,3);
  for(let i=0;i<8;i++)block('crossing',p.cream,-1118.4+i*.87,1514.5,.457,.42,.035,2.2);
  for(const z of [1509.8,1519.2]){
    bed(-1107.05,z,.36,6.75,4.4,'ketapang_tier');
    for(const dz of [-1.75,1.75]) block('seat',p.teak,-1110.72,z+dz,-.15,.64,1.07,1.55);
    for(const x of [-1119.6,-1111.2]) disc('canopy-support',p.steel,x,z,-.15,4.88,.21,8);
  }
  const hood=[[-1125.6,1507],[-1114,1507],[-1111.5,1507.6],[-1110,1509.1],
    [-1109.6,1511],[-1109.6,1518],[-1110,1520],[-1111.5,1521.4],[-1114,1522],[-1125.6,1522]];
  prism('arrival-canopy',p.stone,hood,4.62,.34);
  prism('arrival-fascia',p.granite,ctx.LK.offR(hood,.13),4.94,.32);
  block('arrival-glass',p.glass,-1123.78,1514.5,.47,.23,4.21,8);
  for(let i=-2;i<=2;i++) block('arrival-stile',p.steel,-1123.64,1514.5+i*2,.47,.18,4.21,.12);
  for(const dz of [-5.5,-3.3,3.3,5.5]) disc('bollard',p.steel,-1119.37,1514.5+dz,.48,.84,.10,8);
  // Green channel lettering on the dark recessed entrance wall, not a
  // floating white title on an arbitrary tower or the outside of a garage.
  block('lobby-panel',p.dark,-1120.9,1520.52,.48,5.3,4.14,.38);
  const text=(s,y,h,spacing)=>put3DText(ctx.LMK,p.green,s,-1120.9,y,1520.32,0,-1,h,.09,b.fid,spacing,.05);
  text('THAMRIN',2.39,.63,.11);
  text('RESIDENCES',1.76,.39,.29);
  for(let i=-4;i<=4;i++) {
    const angle=.27*Math.cos(i*.83);
    const g=ctx.LK.box(ctx.LK.frame(0,0,0),0,0,-.048,.45,.096,.075)
      .rotateZ(angle).translate(-1120.9+i*.41,1.47+.134*Math.sin(i*.83),1520.29);
    k.put('lobby-swoosh',p.gold,g);
  }
  for(const z of [1474,1484,1494,1535.5,1545.5,1555.5,1565.5,1575.5])
    bed(-1105.3,z,.34,3.94,6.6,z%2?'palem':'ketapang_tier');
  for(const z of [1477.5,1487.5,1536.5,1561])
    bed(-1117.6,z,.34,3.75,7.65,'palem');
  // The little southeast eyebrow tracks the actual rounded parcel tip.
  const wing=[[-1125.9,1561.5],[-1123.3,1561.5],[-1120.35,1564.9],[-1118.15,1568.5],
    [-1116.8,1572.2],[-1116.1,1576.7],[-1114,1581.35],[-1125.9,1581.35]];
  prism('corner-landing',p.granite,wing,-.15,.63);
  prism('corner-soffit',p.stone,wing,4.26,.33);
  prism('corner-canopy',p.white,ctx.LK.offR(wing,.15),4.57,.32);
  for(const [x,z] of [[-1121.5,1566.8],[-1119,1572],[-1117.9,1578]]){
    disc('corner-post',p.steel,x,z,.43,3.89,.16,8);
    disc('column-base',p.stone,x,z,.45,.42,.31,8);
  }
  for(const z of [1569,1575]) block('corner-door',p.glass,-1122.1,z,.48,.38,3.82,5.89);
  block('corner-join',p.granite,-1110.1,1570.7,-.15,13.5,.60,2.2);
  // Internal circulation to the covered alley behind the real shophouse row.
  block('west-crossing',p.stone,-1230.30,1498.25,-.15,3.4,.588,2.6);
  for(let i=0;i<5;i++) block('crossing-paint',p.sand,-1231.6+i*.65,1498.25,.436,.29,.022,2.16);
  block('west-threshold',p.granite,-1227.25,1498.3,-.15,2.73,.6,2.87);
  block('west-glass',p.glass,-1225.75,1498.3,.45,.42,3.58,3.18);
  for(const dz of [-1.57,0,1.57]) block('west-frame',p.steel,-1226,1498.3+dz,.43,.21,3.61,.10);
  block('west-hood',p.stone,-1227.22,1498.3,4,3.1,.35,3.64);
}

export function buildThamrinPodium(ctx,b,p,tennis) {
  const k=kit(ctx,b,p);
  const { put, prism, block, bed }=k;
  const outline=podiumOutline(b.ring);
  // Free w1064237922 under the western overhang. The old full-height solid
  // wall sat on its centreline. Both lobby thresholds recess into this shell.
  const base=[[-1224.2,1435.4],[-1174,1437],[-1172.1,1438.1],[-1164.6,1467.8],[-1122.4,1468.3],
    [-1122.9,1499],[-1125.6,1499],[-1125.6,1530],[-1123.6,1530],[-1124,1578.9],
    [-1229.4,1576.8],[-1227.2,1500.5],[-1225.4,1500.5],[-1225.4,1496],[-1227,1496]];
  prism('ground',p.stone,base,-.15,5.6);
  for(let i=0;i<17;i++){
    const z=1440+i*8;
    if(Math.abs(z-1498.3)>5) block('arcade',p.granite,-1224.92-.039*(z-1440),z,-.15,.62,5.62,.76);
  }
  for(let i=0;i<6;i++) {
    const x=-1222.5+i*9;
    block('gallery',p.glass,x,1435.7+i*.25,.39,7.25,4.2,.57);
  }
  // Pair open parking ribbons with a solid top gallery/sill; the warm
  // sun-break screens stop at the recessed porte-cochère.
  putRecessedFacadeRing(ctx.LMK,ctx.LK,{wall:p.granite,slab:p.granite,glass:p.dark},
    outline,b.cx,b.cz,5.36,21.5,b.fid,{floorH:3.18,bayW:7.9,recess:.88,spandrelH:1.02,
      pierW:.64,cornerPierW:1.1,openingMode:'none'});
  prism('deck-fascia',p.granite,outline,21.38,POD-21.38);
  put('deck-edge',p.cream,ctx.LK.hollowParapet(outline,POD-.07,POD+1.04,0,.45));
  prism('promenade',p.stone,ctx.LK.safeInset(outline,.31),POD-.23,.25);
  for(const [z,d] of [[1484,26],[1543.5,24]]) {
    const x=-1121.5-(z-1467.5)*1.5/94;
    const f=ctx.LK.frame(x,z,Math.PI*.5+.01596);
    put('gallery-glazing',p.mint,ctx.LK.box(f,0,-.43,5.37,d,6.44,.43));
    for(let i=0;i<=8;i++) put('gallery-ribs',p.granite,ctx.LK.box(f,(i/8-.5)*d,-.72,5.32,.18,6.62,.45));
    for(const y of [5.39,8.26,11.67]) put('gallery-moulding',p.steel,ctx.LK.box(f,0,-.7,y,d+.24,.19,.41));
    for(const side of [-1,1]) put('screen',p.teak,ctx.LK.box(f,side*d/2,-.88,5.3,.44,6.85,.53));
    for(let i=-1;i<=1;i++) put('screen',p.teak,ctx.LK.box(f,0,-.83,11.84+i*.12,d,.09,.42));
  }
  for(let i=0;i<9;i++){
    const x=-1224+11*i;
    for(const y of [8.6,11.8,15]) bed(x,1578.08+.02*(x+1233),y,9.65,.92);
  }
  lagoon(ctx,p,k);
  // Court polygons w849812167 + w498751664. Inset for the overlapping
  // eastern parapet and the clipped corners of Daisy and Edelweiss.
  tennis(-1131.15,1494,DECK,Math.PI*.5+.019,31.35,15.85,b.fid);
  tennis(-1131.95,1527.65,DECK,Math.PI*.5+.022,31.6,15.78,b.fid);
  arrival(ctx,b,p,k);
  if(ctx.streetStreamer?.enqueueShrubs) ctx.streetStreamer.enqueueShrubs('thamrin-residences',k.shrubs);
  else (globalThis.__EXTRA_SHRUBS ||= []).push(...k.shrubs);
}


export function buildThamrinTower(ctx,b,p) {
  const { put, prism }=kit(ctx,b,p);
  const { ring, fid }=b, { safeInset, edges, box, frame, hollowParapet }=ctx.LK;
  const belt=32.4, crown=134.4, top=145.6;
  putRecessedFacadeRing(ctx.LMK,ctx.LK,{wall:p.grey,slab:p.grey,glass:p.glass},
    ring,b.cx,b.cz,POD-.08,belt,fid,{floorH:3.95,bayW:3.6,recess:.58,spandrelH:1.33,
      pierW:1.08,cornerPierW:1.38,openingMode:'none'});
  // The pale structural grid stops at the green penthouses. Deep recessed
  // loggias alternate with divided windows, rather than 4 identical curtain walls.
  putRecessedFacadeRing(ctx.LMK,ctx.LK,{wall:p.white,slab:p.white,glass:p.glass},
    ring,b.cx,b.cz,belt,crown,fid,{floorH:3.4,bayW:3.22,recess:.92,spandrelH:1.02,
      pierW:.78,cornerPierW:1.01,openingMode:'none'});
  const cap= safeInset(ring,.4);
  prism('penthouse',p.mint,cap,crown-.13,top-crown+.05);
  for(const y of [crown,crown+3.65,crown+7.3,top-.24])
    put('penthouse-band',y===crown?p.stone:p.steel,hollowParapet(ring,y-.25,y+.04,.04,.75));
  for(const e of edges(ring,3.1)){
    const {fr,l}=e, n=Math.max(1,Math.round(l/3.22)), w=l/n;
    const bay=(role,m,u,v,y,width,height,depth)=>put(role,m,box(fr,u,v,y,width,height,depth));
    for(let i=0;i<=n;i++) bay('crown-mullion',p.steel,l*i/n,.19,crown,.2,top-crown,.56);
    if(l<5) {
      // Actual 3.5 m notch in each mapped shaft: green vertical return
      // behind a light mullion grid, facing the amenity garden.
      bay('glazed-return',p.mint,l*.5,-.12,belt,l-.25,crown-belt,.32);
      for(const q of [.12,.5,.88]) bay('return-rib',p.steel,l*q,-.29,belt,.105,crown-belt,.18);
      continue;
    }
    for(let i=0;i<n;i++){
      const u=(i+.5)*w;
      if((n<=3&&i===1)||(n>3&&i>0&&i<n-1&&i%3!==0)) {
        // White balcony upstand is part of the shaft's spandrel; a fine dark
        // top rail ties the two piers just above it.
        for(let j=0;j<30;j++) bay('rail',p.dark,u,.28,belt+j*3.4+1.16,w-.51,.105,.13);
      } else {
        bay('window-divider',p.cream,u,.66,belt,.15,crown-belt,.59);
      }
    }
    if(n>3) for(const u of [0,l])
      bay('vertical-fin',p.granite,u,-.12,belt,.52,crown-belt,.66);
  }
  prism('roof',p.concrete,ring,top-.38,.39);
  put('coping',p.white,hollowParapet(ring,top-.14,top+.54,.08,.52));
  // Flat weathered roofs with rectangular service recesses. No helipad.
  const roof=safeRoofBox(ring,{margin:2.6,maxW:15.2,maxD:9.5});
  if(!roof) return;
  const f=frame(roof.cx,roof.cz,roof.ang);
  const w=roof.pw, d=roof.pd;
  put('plant-well',p.stone,box(f,0,0,top,w,.31,d));
  put('plant-screen',p.cream,hollowParapet(ctx.LK.rect(f,-w/2,w/2,-d/2,d/2),top+.12,top+1.34,0,.36));
  put('overrun',p.granite,box(f,-.24*w,0,top+.28,w*.35,2.46,d*.73));
  put('overrun-cap',p.concrete,box(f,-.24*w,0,top+2.7,w*.39,.32,d*.78));
  for(let i=0;i<6;i++) put('vent',p.grey,box(f,.19*w,(i-2.5)*d*.115,top+.29,w*.39,.52,.32));
}
