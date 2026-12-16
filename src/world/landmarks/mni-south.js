import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { offR, safeInset, safeRoofBox, distToRingBoundary, pointInRing } from '../arch/tectonic-kernel.js';
import { measure3DText, put3DText } from './text-3d.js';

// Public exterior studies only. Dimensions between mapped walls, roof colour,
// rhythm of bays and planting are interpretations. See docs/research/mni-south.md.
function exterior(ctx, fid, m) {
  const { box, frame, ext, edges } = ctx.LK;
  const put = (mat, g) => ctx.LMK.put(mat, g, fid);
  const part = (mat, f, ...dims) => put(mat, box(f, ...dims));
  const slab = (mat, rings, lo, hi) => put(mat, ext(rings, lo, hi));
  const edgeFrame = e => frame(...e.fr.P(e.l / 2, 0), Math.atan2(e.t[1], e.t[0]));
  const shrubs = globalThis.window ? (window.__EXTRA_SHRUBS ||= []) : [];
  // A raised, continuous perimeter with a distinct metal coping. A hole's
  // upstand goes OUT of the void and onto the slab, never across it.
  function rim(r, y, h, w, mat, cap, hole = false) {
    const a = hole ? offR(r, w).reverse() : r;
    const b = hole ? r : safeInset(r, w)?.reverse();
    if (!b) return;
    slab(mat, [a, b], y, y + h);
    slab(cap, [offR(a, .055), offR(b, -.055)], y + h, y + h + .12);
  }
  function bed(f, u, v, w, d, y = .12) {
    const [x, z] = f.P(u, v);
    if (ctx.roadIntel?.findGroundRoadAtFootprint(x, z, ...f.u, w/2, d/2, .26, true)) return;
    part(m.stone, f, u, v, -.15, w, y + .43, d);
    part(m.grass, f, u, v, y + .28, w - .23, .07, d - .23);
    const count = Math.max(1, Math.floor((w - .2) / .97));
    for (let i=0; i<count; i++) {
      const [px,pz] = f.P(u + (i - (count - 1)/2) * .96, v);
      const k = i%3 ? .95 : 1.08;
      shrubs.push([px,y+.34,pz,i*.79,k,k*.81,k*.86,i%3 ? .18 : .29,.47,.14,'shrubPucuk']);
    }
    registerParcelExclusion(ctx, x, z, w/2, d/2, f.a, 'mni-south-bed');
  }
  function lettering(mat, f, v, y, line, max, h, track) {
    const [x, z] = f.P(0, v);
    put3DText(ctx.LMK, mat, line, x, y, z, -f.v[0], -f.v[1],
      Math.min(h, max / measure3DText(line, 1, track)), .09, fid, track, .07);
  }
  return { part, slab, rim, bed, lettering, edges, edgeFrame, frame, put };
}

// The large white corner building: a two-storey Nieuwe Bouwen facade, NOT
// a roof over the external court. The old floating block there is deleted.
export function soedirmanExterior(ctx, fid, rings, m) {
  const { part, slab, rim, bed, lettering, edges, edgeFrame, frame, put } = exterior(ctx, fid, m);
  const [outer, ...holes] = rings;
  const faces = edges(outer, 5);
  const entry = faces.find(e => e.n[0] > .98 && e.a[1] < -719.5 && e.b[1] > -719.5);
  // The original ring is the outer cornice. The apron road can meet it;
  // the recessed ground-floor wall and every post must stay off the asphalt.
  const deck = 8.89, reveal = 1.76;
  // No stray automatic street trees in the paved forecourt or through the canopy.
  (ctx.CUSTOM_NO_TREE_RECTS ||= []).push([-577.25,-545.2,-740.8,-684.6]);
  const ground = [safeInset(outer, reveal) || outer, ...holes];
  slab(m.black, ground, -.15, 1.26);
  slab(m.white, ground, 1.26, 4.31);
  slab(m.white, [offR(outer, 1.05), ...holes], 4.31, 4.66);
  slab(m.white, rings, 4.66, 8.31);
  slab(m.white, [offR(outer, 1.12), ...holes], 8.31, 8.75);
  slab(m.slate, rings, 8.75, deck);
  rim(outer, deck, .47, .42, m.white, m.alu);
  for (const hole of holes) {
    rim(hole, deck, .47, .36, m.white, m.alu, true);
    slab(m.grass, [hole.slice().reverse()], -.15, .19);
    // The two planted pockets seen above the court, filtered again by the
    // city's Stage-1 crown-clearance pass. No interior route is assumed.
    for (const [x,z,sp,size] of [[-603,-739,2,.86],[-605,-704,3,.89],[-614,-704,15,1]]) {
      if (pointInRing(x,z,hole) && distToRingBoundary(x,z,hole)>4)
        (ctx.state.EXTRA_TREES ||= []).push([x,z,sp,size,1.1,2,.18]);
    }
  }

  // Deep black ground apertures; separate upper louvres, fins and bands.
  const groundEdges = edges(ground[0], 0);
  for (const e of [...faces, ...holes.flatMap(r => edges(r, 6.5))]) {
    if (e === entry) continue;
    const lower = groundEdges[outer.indexOf(e.a)] || e;
    const bays = Math.max(1, Math.round(e.l / 5.65));
    const pitch = e.l/bays, width = Math.min(3.7, pitch*.62);
    const lowerPitch = lower.l/bays, lowerWidth = Math.min(width, lowerPitch*.62);
    for (let i=0; i<bays; i++) {
      const u = (i+.5)*pitch, s = (i+.5)*lowerPitch;
      part(m.glass, lower.fr, s, -.04, 1.42, lowerWidth, 2.28, .15);
      part(m.white, lower.fr, s, -.23, 1.31, lowerWidth+.34, .17, .59);
      part(m.stone, e.fr, u, -.045, 4.96, width, 2.97, .15);
      for (const j of [-1,1]) {
        part(m.white, lower.fr, s+j*lowerWidth*.49, -.23, 1.05, .17, 3.26, .69);
        part(m.white, e.fr, u+j*width*.24, -.24, 4.72, .20, 3.43, .74);
      }
      // Stop the broad bands at the shutters, rather than drawing through them.
      const space = pitch - width;
      for (const h of [5.36,6.08,6.80,7.52]) {
        if (i === 0) part(m.white, e.fr, space*.25, -.14, h, space*.5, .19, .34);
        const len = i+1 === bays ? space*.5 : space;
        part(m.white,e.fr,u+(width+len)/2,-.14,h,len,.19,.34);
      }
    }
  }

  // A shadowed, transverse volume bridging the two recesses of the street elevation.
  // The stepped cap is supported by the central projection and clears the courtyard.
  if (entry) {
    const f = edgeFrame(entry), mid = entry.l/2;
    const crown = [[-4.88,.3],[4.88,.3],[4.88,5.1],[9.4,5.1],[9.4,14],
      [-9.4,14],[-9.4,5.1],[-4.88,5.1]].map(([u,v])=>f.P(u,v));
    slab(m.white, [crown], deck, 13.27);
    slab(m.white, [offR(crown,.46)], 13.27,13.65);
    slab(m.slate, [crown], 13.65,13.81);
    rim(crown,13.81,.32,.32,m.white,m.alu);
    part(m.white,f,0,2.25,13.8,4.7,1.04,2.6);
    part(m.black,f,0,1.8,14.84,3.8,.18,.68);
    const [gx,gz] = f.P(0,1.8);
    ctx.ORN.garuda(frame(gx,gz, f.a-Math.PI*.5),0,0,15.85,1.22,fid);
    const [fx,fz] = f.P(0,2.9);
    put(ctx.spireM, ctx.LK.cyl(fx,fz,14.73,11.4,.10,.045,9));
    const pole = frame(fx,fz,.23);
    for (const [color,y] of [[m.red,25.18],[m.white,24.39]])
      part(color,pole,1.33,0,y,2.66,.79,.078);
    part(m.black,f,0,-.17,9.37,16.9,3.84,1.01);
    lettering(m.white,f,-.675,11.41,'KEMENTERIAN PERTAHANAN',15.87,.94,.086);
    lettering(m.white,f,-.675,9.97,'REPUBLIK INDONESIA',14.50,.94,.086);
    part(m.glass,f,0,-.04,4.77,8.4,3.47,.17);
    for (let i=-3; i<=3; i++) part(m.white,f,i*1.41,-.22,4.67,.24,3.64,.81);
    // Dark jambs, glazed paired doors, lit by the gap under the black/gold canopy.
    part(m.black,f,0,reveal-.08,.08,7.48,3.87,.24);
    part(m.glass,f,0,reveal-.19,.18,5.60,3.27,.16);
    for (let i=-2; i<=2; i++) part(m.alu,f,i*1.36,reveal-.295,.18,.093,3.27,.16);
    for (const side of [-1,1]) {
      part(m.white,f,side*(mid-reveal-.47),reveal-.47,-.15,.88,4.17,1.02);
      part(m.black,f,side*(mid-reveal-.47),reveal-.5,-.15,.96,1.39,1.06);
      part(m.white,f,side*6.7,-6.0,-.15,.8,4.17,.8);
      part(m.black,f,side*6.7,-6.0,-.15,.90,1.30,.90);
    }
    part(m.white,f,0,-2.36,4.02,15.25,.15,8.68);
    part(m.black,f,0,-2.32,4.17,15.10,.96,8.58);
    part(m.white,f,0,-2.36,5.13,15.25,.17,8.68);
    lettering(ctx.goldM,f,-6.61,4.34,'JENDERAL SOEDIRMAN',13.85,.61,.28);
    // Only the publicly visible doorstep, not an invented drive through the forecourt.
    part(m.stone,f,0,.82,-.15,7.2,.35,1.92);
    const [tx,tz] = f.P(0,-3.4);
    registerParcelExclusion(ctx,tx,tz,7.6,3.38,f.a,'mni-portico');
    for (const e of faces.filter(e=>e.n[0]>.96 && e.l>14 && e!==entry)) {
      bed(e.fr,e.l/2,-2.33,e.l-5,1.47);
    }
  }

  // Low ridges along the broad side wings only. Avoid service boxes over the open court.
  // Low projecting shoulders mark the longer roof bays visible from the street.
  for (const [x,z,w,d,a] of [[-628.7,-688,13.3,6.2,.038],[-628,-754.1,13.4,6.8,.019],[-640,-722,17,14,.023]]) {
    const f = frame(x,z,a);
    const p = ctx.LK.rect(f,-w*.5,w*.5,-d*.5,d*.5);
    if (!p.every(([x,z])=>pointInRing(x,z,outer) && !holes.some(h=>pointInRing(x,z,h)) &&
      distToRingBoundary(x,z,outer,holes)>2.05)) continue;
    slab(m.stone,[p],deck,deck+1.12);
    slab(m.slate,[offR(p,.20)],deck+1.12,deck+1.37);
    rim(p,deck+1.37,.18,.20,m.alu,m.white);
  }
}

// The second, much longer wing has a pale transverse roof, not the same dark
// rooftop block as all the other offices. No assumed door or retail identity.
export function westWingExterior(ctx, {fid, baseRing:r}, m) {
  const {slab,rim,part,edges,edgeFrame} = exterior(ctx,fid,m);
  // The mapped drive touches two walls. Keep all ground piers inside its verge.
  const wall = safeInset(r, .97) || r;
  const glass = safeInset(wall, .60) || wall;
  slab(m.black,[wall],-.15,.84);
  slab(m.glass,[glass],.84,16.55);
  for (let floor=0;floor<4;floor++) {
    const y=.84+floor*3.96;
    slab(m.white,[wall],y,y+.92);
    slab(m.stone,[offR(wall,.23)],y+.92,y+1.13);
  }
  for (const e of edges(wall,7)) {
    const f=edgeFrame(e), bays=Math.max(2,Math.round(e.l/5.4));
    for (let i=0;i<bays;i++) {
      const u=((i+.5)/bays-.5)*e.l;
      part(m.alu,f,u,.57,1.75,.14,14.80,.36);
      const pitch=e.l/bays;
      part(m.white,f,u-pitch*.5+.32,.41,.84,.64,15.71,.92);
      if (i===bays-1) part(m.white,f,u+pitch*.5-.32,.41,.84,.64,15.71,.92);
    }
  }
  slab(m.white,[wall],16.55,17.02);
  slab(m.stone,[wall],17.02,17.18);
  rim(wall,17.18,.62,.43,m.white,m.alu);
  const long=edges(wall,50).find(e=>e.n[0]>.8);
  if (!long) return;
  const f=edgeFrame(long);
  // Alternating broad panels follow the long roof's mapped angle. Short ends
  // step at the parapet so that no panel projects over the narrow offset.
  const n=10, pitch=(long.l-4.8)/n;
  for (let i=0;i<n;i++) {
    const u=(i+.5-n/2)*pitch;
    const width=17.44;
    part(i%2 ? m.warm : m.cream,f,u,10.8,17.18,pitch-.06,.28,width);
    if (i) part(m.alu,f,u-pitch*.5,10.8,17.18,.15,.37,width+.08);
  }
}

// Matched to the angled Tanah Abang Timur facade rather than the office block
// across the road. Preserve the two stepped shoulders and all 12 OSM levels.
export function mandiriExterior(ctx, {fid, baseRing:r}, m) {
  const {part,slab,rim,bed,edges,edgeFrame,frame} = exterior(ctx,fid,m);
  const skin=safeInset(r,.92) || r;
  const lobby=safeInset(r,2.22) || skin;
  const glazing=safeInset(skin,.61) || skin;
  const top=42;
  slab(m.black,[lobby],-.15,.42);
  slab(m.glass,[lobby],.42,4.25);
  slab(m.glass,[glazing],4.25,top-.84);
  const rise=(top-.84-4.25)/11;
  for (let i=0;i<11;i++) {
    const y=4.25+rise*i;
    slab(m.sand,[skin],y,y+1.06);
    slab(m.alu,[offR(skin,.13)],y+1.06,y+1.24);
  }
  const faces=edges(skin,4.5);
  const doorFace=faces.find(e=>e.n[0]<-.72 && e.n[1]<-.4 && e.l>22);
  for (const e of faces) {
    const f=edgeFrame(e), bays=Math.max(2,Math.round(e.l/4.3)), pitch=e.l/bays;
    for(let i=0; i<bays; i++) {
      const u=(i+.5-bays*.5)*pitch, end=i===0 || i===bays-1;
      // Group the piers at the two shoulders; retain the shadowed inset reveal.
      part(m.alu,f,u,.58,5.36,.115,top-6.2,.37);
      if (i>0) {
        const thick=i%3===0;
        part(thick?m.stone:m.sand,f,u-pitch*.5,.34,4.25,thick?.88:.49,top-5.09,.86);
      }
      if (end) {
        const du= u+(i===0?-1:1)*(pitch*.5-.57);
        part(m.stone,f,du,.45,4.25,1.12,top-5.09,1.01);
        part(m.sand,f,du,.71,-.15,.84,4.4,.92);
      } else if (Math.abs(u)>4 && i%2===0) {
        part(m.sand,f,u,.71,-.15,.67,4.4,.92);
      }
    }
  }
  slab(m.stone,[skin],top-.84,top-.24);
  slab(m.deck,[skin],top-.24,top);
  rim(skin,top,.91,.49,m.stone,m.alu);
  const cover=safeRoofBox(skin,{maxW:21,maxD:13,margin:2});
  if (cover) {
    const {pw:w,pd:d,cx,cz,ang}=cover,f=frame(cx,cz,ang);
    part(m.alu,f,0,0,top,w,.6,d);
    // Recessed roof screens between parallel ribs, not a single featureless lid.
    for (let i=-1;i<=1;i++) {
      part(m.black,f,i*w*.306,0,top+.60,w*.248,1.32,d*.82);
      for(let j=-2;j<=2;j++) part(m.deck,f,i*w*.306,j*d*.16,top+1.92,w*.268,.28,d*.108);
    }
    for(const side of [-1,1]) {
      part(m.stone,f,0,side*d*.454,top+.60,w*.97,1.74,d*.088);
      part(m.deck,f,0,side*d*.454,top+2.34,w,.17,d*.091);
    }
  }
  if (doorFace) {
    // The loop already exists. Recess the entrance rather than parking a new
    // porte-cochère and columns across its almost zero-setback curb.
    const f=edgeFrame(doorFace);
    part(m.black,f,0,1.24,.06,7.8,3.54,.31);
    part(m.glass,f,0,1.05,.17,6.54,3.12,.18);
    for (const u of [-3.19,-1.6,0,1.6,3.19]) part(m.alu,f,u,.94,.16,.13,3.16,.17);
    part(m.sand,f,0,.41,3.46,9.4,.44,2.16);
    part(m.alu,f,0,.4,3.9,9.6,.17,2.23);
    // Edge of the existing paved loop. Stop inside its tangent, no extra lane.
    const apron=[-4.6,4.6].map(u=>{
      const hit = ctx.roadIntel?.queryGroundRoad(...f.P(u,0), {driveOnly:true,maxDist:4});
      const cos = hit ? f.v[0]*hit.nx + f.v[1]*hit.nz : 0;
      const gap = cos > .9 ? hit.edgeClearance / cos : .85;
      return f.P(u,-gap+.06);
    });
    slab(m.deck,[[apron[0],apron[1],f.P(4.6,1.38),f.P(-4.6,1.38)]],-.15,.165);
    registerParcelExclusion(ctx,...f.P(0,.25),4.88,1.32,f.a,'mni-bank-threshold');
    // Trees belong on the planted strip BETWEEN the loop and Tanah Abang
    // Timur. The straight approach to the recessed lobby stays unobstructed.
    for (const sign of [-1,1]) {
      bed(f,9.1*sign,-7.0,10.65,1.65);
      for(const u of [6.45,12.3]) {
        const [x,z]=f.P(sign*u,-9.10);
        if((ctx.roadIntel?.minGroundEdgeClearance(x,z,{maxDist:14}) ?? 0)>2.7)
          (ctx.state.EXTRA_TREES ||= []).push([x,z,u<10 ? 2 : 3,.92,1.1,2]);
      }
    }
  }
  const south=faces.find(e=>e.n[1]>.75 && e.l>25);
  if (south) {
    const f=edgeFrame(south);
    // Short planted runs leave the street-facing arcade continuous.
    for(const s of [-1,1]) {
      bed(f,s*9.45,-3.7,11.9,1.9);
      if (ctx.state) (ctx.state.EXTRA_TREES ||= []).push([...f.P(s*9.3,-5.46),3,.84,1.08,2]);
    }
  }
}
