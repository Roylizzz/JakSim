import { hotelSite } from './hotel-site.js';
import * as THREE from 'three';
import { put3DText, measure3DText } from './text-3d.js';
import { putRecessedFacadeRing, putMiteredParapetCrown } from './tectonic-grammar.js';
import {
  HI_SLAB, HI_WING, HI_GARDEN, HI_TERRACE, HI_LOBBY, HI_PORTE, HI_PODIUM, HI_NO_TREE_RECTS, rectRing, hiSlabRoof, hiWingRoof, slabFloors, wingVaults,
} from './hotel-indonesia-plan.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';

/* Hotel Indonesia Kempinski on its OSM footprint; layout and evidence in hotel-indonesia-plan.js. */
export function buildHotelIndonesia(ctx, M, fid) {
  const { LMK, LK, archSolidPBR, orient } = ctx;
  const { frame, box, cyl, ext, tris, quad, hollowParapet } = LK;
  const pbr = (color, roughness, metalness, key, scale = 0.38) =>
    archSolidPBR(new THREE.MeshStandardMaterial({ color, roughness, metalness }), key, { scale, wetK: 0.22 });
  const mTanStone = pbr(0xc9b596, 0.78, 0.03, 'hiTanStn', 0.5);
  const mSeam = pbr(0x8e9295, 0.44, 0.5, 'hiSeam', 0.3);
  const mMembrane = pbr(0x6d6f70, 0.86, 0.02, 'hiMembr', 0.5);
  const mDome = pbr(0xe9e7e1, 0.55, 0.04, 'hiDomeW', 0.4);
  const put = (m, g) => LMK.put(m, g, fid);
  const ccw = (rg) => orient([rg])[0];
  const X = frame(0, 0, 0);
  /* Axis-aligned box from world bounds. */
  const bx = (m, x0, x1, z0, z1, y0, y1) => put(m, box(X, (x0 + x1) / 2, (z0 + z1) / 2, y0, x1 - x0, y1 - y0, z1 - z0));

  // Ganesha: the low white return seen from the roundabout. Private loggias
  // occupy two stacks in the central reveal, not the entire guest-room grid.
  const S=HI_SLAB,yS=hiSlabRoof(),W=HI_WING,yW=hiWingRoof(),EW=W.endWall;
  bx(M.lobbyGlass,S.x0+.7,S.x1-1.1,S.z0+S.endWall,S.z1,-.15,S.ground);
  const body=ccw(rectRing({...S,z0:S.z0+S.endWall}));
  putRecessedFacadeRing(LMK,LK,{wall:M.cream,glass:M.glass,slab:M.white,winFrame:M.white},
    body,0,0,S.ground,yS,fid,{floorH:S.floorH,bayW:3.85,recess:.59,spandrelH:1.08,pierW:.34,cornerPierW:.81,openingMode:'framed'});
  for(let z=S.z0+2.4;z<S.z1;z+=5.6)bx(mTanStone,S.x1-.85,S.x1-.21,z-.28,z+.28,-.15,S.ground);
  bx(mTanStone,S.x0,S.x1,S.z0,S.z0+S.endWall,-.15,yS+.92);
  putMiteredParapetCrown(LMK,LK,{wall:M.white,coping:M.white,roof:mMembrane},body,yS,.92,fid,{wallThick:.36,corniceOut:.14});
  for(const y of slabFloors().slice(2,-1))for(const z of [1282,1294]){
    bx(M.white,S.x1-.32,S.x1+1.35,z-2.45,z+2.45,y-.23,y+.09);
    bx(M.cream,S.x1+1.13,S.x1+1.35,z-2.45,z+2.45,y+.09,y+1.07);
    for(const side of [-2.34,2.34])bx(M.white,S.x1-.1,S.x1+1.13,z+side-.11,z+side+.11,y+.09,y+1.07);
    bx(M.dark,S.x1+1.08,S.x1+1.4,z-2.48,z+2.48,y+1.07,y+1.17);
  }
  for(const side of [-1,1])bx(mSeam,-616,-600,S.z0+46+side*20-6,S.z0+46+side*20+6,yS,yS+.41);

  // Ramayana: teal spandrels, thin paired slab edges and a scalloped crown
  // across the eastern part only. The west service bay abuts the garden.
  bx(M.lobbyGlass,W.x0+.6,EW.x0,W.z0+.8,W.z1-.8,-.1,W.ground);
  for(let x=W.x0+3;x<EW.x0-1;x+=5.6)for(const z of [W.z0+.5,W.z1-.5])
    bx(mTanStone,x-.32,x+.32,z-.33,z+.33,-.15,W.ground);
  bx(M.glass,W.x0+.55,EW.x0,W.z0+.59,W.z1-.59,W.ground,yW);
  bx(mTanStone,W.x0,W.x0+.55,W.z0,W.z1,-.15,yW+2.1);
  for(let i=0;i<=W.floors;i++){
    const y=W.ground+i*W.floorH;
    bx(M.white,W.x0+.42,EW.x0,W.z0,W.z1,y-.16,y+.08);
    if(i===W.floors)break;
    for(const z of [W.z0+.35,W.z1-.35]){
      bx(M.teal,W.x0+.55,EW.x0,z-.25,z+.25,y+.08,y+.83);
      bx(mSeam,W.x0+.55,EW.x0,z-.32,z+.32,y+.83,y+.91);
    }
  }
  for(let x=W.x0+1.6;x<EW.x0;x+=1.84)
    bx(mSeam,x-.045,x+.045,W.z0+.39,W.z0+.64,W.ground,yW);
  bx(M.cream,W.x0,W.vaultFrom,W.z0+.17,W.z1-.17,yW+.08,yW+2.2);
  bx(mMembrane,W.x0,W.vaultFrom,W.z0-.3,W.z1+.3,yW+2.2,yW+2.45);
  bx(M.glass,W.vaultFrom,EW.x0,W.z0+.6,W.z1-.6,yW+.08,yW+2.12);
  for (const v of wingVaults()) {
    const r=(v.x1-v.x0)/2,sh=new THREE.Shape();
    sh.moveTo(-r,0);
    for(let i=1;i<=14;i++){
      const t=Math.PI*(1-i/14);sh.lineTo(r*Math.cos(t),W.vaultRise*Math.sin(t));
    }
    const g=new THREE.ExtrudeGeometry(sh,{depth:W.z1-W.z0+1.4,bevelEnabled:false,curveSegments:1});
    put(mSeam,g.translate((v.x0+v.x1)/2,yW+2.12,W.z0-.7));
  }
  bx(mTanStone, EW.x0, EW.x1, W.z0 - 0.4, W.z1 + 0.4, -0.15, EW.top);
  bx(M.white, EW.x0 - 0.1, EW.x1 + 0.1, W.z0 - 0.5, W.z1 + 0.5, EW.top, EW.top + 0.25);
  {
    const sg = W.sign, track = 0.24, fit = (W.z1 - W.z0 - 1.4) / measure3DText(sg.text, 1, track), charH = Math.min(sg.charH, fit);
    put3DText(LMK, M.letters, sg.text, EW.x1, EW.top - charH - 1.0, (W.z0 + W.z1) / 2, 1, 0, charH, sg.depth, fid, track, 0.05);
  }

  /* ---- Ramayana Terrace: two-storey white block with glass ground floor and a railed roof terrace. ---- */
  {
    const T = HI_TERRACE;
    bx(M.lobbyGlass, T.x0 + 0.6, T.x1 - 0.6, T.z0 + 0.6, T.z1, -0.1, 4.2);
    for (let x = T.x0 + 0.4; x <= T.x1 - 0.3; x += (T.x1 - T.x0 - 0.8) / 5) bx(M.white, x - 0.3, x + 0.3, T.z0 + 0.1, T.z0 + 0.7, -0.15, 4.2);
    bx(M.white, T.x0, T.x1, T.z0, T.z1, 4.2, T.h - 1.2);
    bx(M.glass, T.x0 + 0.5, T.x1 - 0.5, T.z0 - 0.05, T.z0 + 0.3, 4.9, T.h - 1.9);
    bx(M.white, T.x0 - 0.2, T.x1 + 0.2, T.z0 - 0.2, T.z1, T.h - 1.2, T.h - 0.8);
    bx(M.deck, T.x0 + 0.3, T.x1 - 0.3, T.z0 + 0.3, T.z1, T.h - 0.8, T.h - 0.7);
    for (const [a, b] of [[[T.x0 + 0.25, T.z0 + 0.25], [T.x1 - 0.25, T.z0 + 0.25]], [[T.x0 + 0.25, T.z0 + 0.25], [T.x0 + 0.25, T.z1]], [[T.x1 - 0.25, T.z0 + 0.25], [T.x1 - 0.25, T.z1]]]) {
      bx(M.railGlass, Math.min(a[0], b[0]) - 0.03, Math.max(a[0], b[0]) + 0.03, Math.min(a[1], b[1]) - 0.03, Math.max(a[1], b[1]) + 0.03, T.h - 0.7, T.h + 0.4);
    }
    const terrace=hotelSite(ctx,fid,X,M,'hi-ramayana-terrace');
    for(const x of [-579.5,-574.5,-564.8,-560.2])terrace.bed(x,T.z0+1.53,2.4,1.22,T.h-.7);
    terrace.finish();
  }

  /* ---- East lobby on the drop-off lane and its porte-cochere. ---- */
  {
    const L = HI_LOBBY, P = HI_PORTE;
    bx(M.lobbyGlass, L.x0, L.x1 - 0.5, L.z0 + 0.4, L.z1 - 0.4, -0.1, L.h - 1.0);
    for (let z = L.z0 + 0.6; z <= L.z1 - 0.5; z += (L.z1 - L.z0 - 1.2) / 8) bx(mTanStone, L.x1 - 0.7, L.x1 - 0.1, z - 0.22, z + 0.22, -0.15, L.h - 1.0);
    bx(M.white, L.x0, L.x1, L.z0, L.z1, L.h - 1.0, L.h);
    put(mMembrane, ext([ccw(rectRing({ x0: L.x0 + 0.4, x1: L.x1 - 0.4, z0: L.z0 + 0.4, z1: L.z1 - 0.4 }))], L.h - 0.1, L.h + 0.05));
    // w229295072 stays fully open below the canopy. Paving ends at
    // the near edge of the drive, not in the turning lane or median.
    const lobby=hotelSite(ctx,fid,frame(L.x1-.51,1286,-Math.PI/2),M,'hi-lobby');
    lobby.apron(0,22,3.1);
    lobby.doors(0,5.2,2);
    for(const u of [-8.4,8.4])lobby.bed(u,1.8,4.1,1.1);
    lobby.finish();
    bx(M.white, P.x0, P.x1, P.z0, P.z1, P.y, P.y + 0.55);
    bx(M.dark, P.x1 - 0.12, P.x1, P.z0, P.z1, P.y - 0.25, P.y + 0.75);
    bx(M.warmLed, P.x0 + 0.6, P.x1 - 0.6, P.z0 + 0.6, P.z1 - 0.6, P.y - 0.04, P.y);
    for (const z of P.cols) {
      put(mTanStone, cyl(P.colX, z, -0.15, P.y + 0.15, 0.36, 0.32, 12));
      put(M.dark, cyl(P.colX, z, -0.05, 0.5, 0.55, 0.5, 12));
    }
  }

  /* ---- Podium roof: membrane, oval drum with a white shell roof, pyramid skylight, screened plant yard. ---- */
  {
    const D = HI_PODIUM, yP = D.h, ring = ccw(D.ring);
    put(M.stone, ext([ring], -0.15, yP));
    putMiteredParapetCrown(LMK, LK, { wall: M.white, coping: M.white, roof: mMembrane }, ring, yP, 0.9, fid, { wallThick: 0.4, corniceOut: 0.15 });
    const o = D.oval, ell = [];
    for (let i = 0; i < 40; i++) { const t = i / 40 * Math.PI * 2; ell.push([o.cx + o.rx * Math.cos(t), o.cz + o.rz * Math.sin(t)]); }
    put(M.white, ext([ccw(ell)], yP, yP + 1.6));
    put(mDome, new THREE.SphereGeometry(1, 40, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(o.rx + 0.15, o.rise, o.rz + 0.15).translate(o.cx, yP + 1.6, o.cz));
    const k = D.skylight, y0 = yP + 0.7, yr = y0 + k.rise;
    bx(M.white, k.cx - k.w / 2 - 0.4, k.cx + k.w / 2 + 0.4, k.cz - k.d / 2 - 0.4, k.cz + k.d / 2 + 0.4, yP, y0);
    const c = [[k.cx - k.w / 2, k.cz - k.d / 2], [k.cx + k.w / 2, k.cz - k.d / 2], [k.cx + k.w / 2, k.cz + k.d / 2], [k.cx - k.w / 2, k.cz + k.d / 2]];
    const ridge = [[k.cx - (k.w - k.d) / 2, k.cz], [k.cx + (k.w - k.d) / 2, k.cz]];
    const P3 = ([x, z], y) => [x, y, z];
    put(M.skyGlass, tris([...quad(P3(c[0], y0), P3(c[1], y0), P3(ridge[1], yr), P3(ridge[0], yr)), ...quad(P3(c[2], y0), P3(c[3], y0), P3(ridge[0], yr), P3(ridge[1], yr)),
      P3(c[3], y0), P3(c[0], y0), P3(ridge[0], yr), P3(c[1], y0), P3(c[2], y0), P3(ridge[1], yr)]));
    const rib = (a, b) => {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const g = new THREE.BoxGeometry(0.14, 0.14, l);
      g.lookAt(new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
      put(M.dark, g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.05, (a[2] + b[2]) / 2));
    };
    rib(P3(c[0], y0), P3(ridge[0], yr)); rib(P3(c[3], y0), P3(ridge[0], yr)); rib(P3(c[1], y0), P3(ridge[1], yr)); rib(P3(c[2], y0), P3(ridge[1], yr));
    rib(P3(ridge[0], yr), P3(ridge[1], yr));
    for (let i = 1; i < 4; i++) {
      const x = c[0][0] + k.w * i / 4, xr = Math.max(ridge[0][0], Math.min(ridge[1][0], x));
      rib([x, y0, c[0][1]], [xr, yr, k.cz]); rib([x, y0, c[3][1]], [xr, yr, k.cz]);
    }
    /* Plant yard between the drum and the skylight, behind a louvred screen. */
    bx(M.louver, -650.5, -622.5, 1302.5, 1303.0, yP, yP + 3.0);
    bx(M.louver, -650.5, -622.5, 1316.0, 1316.5, yP, yP + 3.0);
    for (let x = -647; x <= -626; x += 4.2) for (const z of [1306.5, 1312.0]) {
      bx(M.cream, x - 1.4, x + 1.4, z - 1.1, z + 1.1, yP, yP + 1.6);
      put(M.dark, cyl(x - 0.6, z, yP + 1.6, 0.25, 0.5, 0.5, 10));
      put(M.dark, cyl(x + 0.6, z, yP + 1.6, 0.25, 0.5, 0.5, 10));
    }
  }
  const noTree = ctx.CUSTOM_NO_TREE_RECTS || (ctx.CUSTOM_NO_TREE_RECTS = []);
  for (const r of HI_NO_TREE_RECTS) noTree.push([...r]);
  {
    const P = HI_PORTE;
    registerParcelExclusion(ctx, (P.x0 + P.x1) / 2, (P.z0 + P.z1) / 2, (P.x1 - P.x0) / 2 + 1, (P.z1 - P.z0) / 2 + 1, 0, 'hi_porte_cochere');
  }
  skyGarden(ctx,M,fid);
  return { slabRoof: yS, wingRoof: yW, top: EW.top+.25 };
}

// Sky Pool sits on the East Mall deck. Access from the Ramayana and
// Residence ends does NOT mean a pool on top of the bedroom slab.
function skyGarden(ctx,M,fid) {
  const G=HI_GARDEN,y=G.deck;
  const {bar,bed,slab,drum,finish}=hotelSite(ctx,fid,ctx.LK.frame(-668,1310,0),M,'hi-sky-garden');
  bar(M.stone,-1.75,-5.5,HI_PODIUM.h,20.5,y-HI_PODIUM.h-.15,63,'podium');
  bar(M.deck,-1.75,-5.5,y-.15,20.5,.15,63,'deck');
  bar(M.cream,-11.88,-5.5,y,.24,1.13,63,'coping');
  bar(M.cream,8.38,-7.5,y,.24,1.13,59,'coping');
  bar(M.cream,-1.75,-36.85,y,20,.3,.3,'coping');
  bar(M.cream,-3.44,25.85,y,16.88,.96,.3,'coping');
  slab(M.white,G.pool,y,y+.21,'coping');
  slab(M.pool,G.pool.map(([x,z])=>[x*.92,z*.955]),y+.21,y+.27,'water');
  // Lower covered promenade behind the curved planter line.
  for(let z=-29;z<=21;z+=5)for(const x of [-11.4,-9.2])
    bar(M.dark,x,z,y,.17,2.62,.17,'post');
  for(const x of [-11.4,-9.2])bar(M.deck,x,-4,y+2.62,.22,.18,51,'beam');
  for(let z=-29.3;z<21.5;z+=.52)bar(M.deck,-10.3,z,y+2.8,2.75,.12,.32,'slat');
  for(const z of [-28,-22,-16,-10,-4,2,8,14,20]){
    bed(7.49,z,1.42,5.64,y);
    if(z<-13||z>10)bed(-7.42,z,1.45,5.58,y);
  }
  for(const z of [-7.4,-2.35,3.2,8.4]){
    for(const off of [-.69,.69]){
      bar(M.dark,-6.85,z+off,y,2.11,.26,.81,'lounger');
      bar(M.cream,-6.85,z+off,y+.26,1.99,.09,.75,'cushion');
      bar(M.cream,-7.62,z+off,y+.35,.44,.15,.75,'pillow');
    }
  }
  for(const x of [-3.65,.54,4.73]){
    drum(M.dark,x,-13.2,y,2.29,.065);
    drum(M.blue,x,-13.2,y+2.29,.5,1.62,.11,8,'shade');
    for(const dx of [-.74,.74])bar(M.dark,x+dx,-13.2,y,.81,.36,2.01,'lounger');
  }
  // Roof bar and sheltered edge. The raised deck meets the south wing at
  // the east end; the access is not a route across the water.
  bar(M.glass,-.3,-30.6,y,12.5,3.2,8.85,'bar');
  bar(M.deck,-.3,-29.5,y+3.2,13.64,.27,12.8,'bar-roof');
  for(const x of [-6.32,-2.32,1.68,5.68])bar(M.metal,x,-23.41,y,.15,3.2,.15,'post');
  for(const z of [-20.5,16,20.5])for(const x of [-3.3,1.2,4.5]){
    drum(M.dark,x,z,y,.7,.12);
    drum(M.cream,x,z,y+.7,.09,.64);
    for(const dx of [-1,1])bar(M.deck,x+dx,z,y,.52,.49,.56,'seat');
  }
  // An L turn on the mall roof brings the deck to the west *face* of
  // Ramayana, not a zero-width point contact on the NW corner.
  bar(M.stone,8.75,24,HI_PODIUM.h,.5,y-HI_PODIUM.h,4,'landing');
  bar(M.stone,7,27.9,HI_PODIUM.h,4,y-HI_PODIUM.h-.15,3.8,'landing');
  bar(M.deck,7,27.9,y-.15,4,.15,3.8,'link');
  bar(M.cream,5.1,27.9,y,.2,1.08,3.8,'coping');
  bar(M.cream,7,29.7,y,4,1.08,.2,'coping');
  bar(M.lobbyGlass,8.935,27.89,y,.15,2.69,2.62,'access');
  bar(M.metal,8.8,27.89,y,.12,2.69,.08,'jamb');
  bar(M.white,8.46,27.89,y+2.69,1.12,.21,3.21,'shade');
  finish();
}
