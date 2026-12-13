import { PLINTH_EMBED_Y, safeInset, strutBetween } from '../arch/tectonic-kernel.js';

// KPF's aerial of both buildings + the two 2022 frontage panoramas are
// discussed in docs/research/scbd-lot11.md. Dimensions below are estimates.
// Parts feed the normal LMK collector. Nothing is built per camera frame.
function tools(ctx, fid) {
  const put = (m, g) => ctx.LMK.put(m, g, fid);
  return {
    put,
    // Projecting channel fins are socketed into a backing wall. Emit the
    // front + returns, not the hidden fourth face or the plugged end caps.
    fin: (m, f, u, v, y, h, w, d, side) => {
      const q = side === -1 || side === 2 ? -1 : 1;
      const P = (x,z) => Math.abs(side) === 1 ? f.P(u+q*x,v+q*z) : f.P(u-q*z,v+q*x);
      const path = [P(-w/2,-d/2),P(-w/2,d/2),P(w/2,d/2),P(w/2,-d/2)];
      const pos=[];
      for(let k=0;k<3;k++){
        const [x,z]=path[k], [X,Z]=path[k+1];
        const a=[x,y,z], b=[X,y,Z], c=[X,y+h,Z], e=[x,y+h,z];
        pos.push(a,b,c,a,c,e);
      }
      put(m,ctx.LK.tris(pos));
    },
    beam: (m, a, b, w, d = w) => put(m, strutBetween(a, b, w, d)),
    slab: (m, f, ...args) => put(m, ctx.LK.box(f, ...args)),
    column: (m, f, u, v, y, h, r) => put(m, ctx.LK.cyl(...f.P(u,v), y, h, r, r, 8)),
  };
}

function planting(ctx, fid, P, f, u, v, y, len, tree = false) {
  const { slab } = tools(ctx, fid);
  slab(P.dark, f, u, v, y, len, .52, 1.22);
  slab(P.soil, f, u, v, y + .50, len - .2, .06, 1.02);
  if (tree) (ctx.state.EXTRA_TREES ||= []).push([...f.P(u, v), 11, .51, .3, 3, y + .56]);
  // The late street-shrub intake intentionally rejects y > 64. High
  // beds use the native wind-baked understory at the actual slab height.
  if (y > 64) {
    const native = ctx.state.EXTRA_TREES ||= [];
    for (const du of [-1.8,-.68,.68,1.8]) {
      native.push([...f.P(u+du, v), 'semak_tropis', .29, .23, 3, y+.56]);
    }
    return;
  }
  const group = [];
  for (let x = -len*.5+.56; x < len*.5; x += .88) {
    const [px,pz] = f.P(u+x, v);
    group.push([px, y+.56, pz, x*1.37, .78, .62, .72, .16, .4, .15, 'shrubPucuk']);
  }
  if (ctx.streetStreamer?.enqueueShrubs) ctx.streetStreamer.enqueueShrubs('lot11-'+fid+'-'+u+'-'+v, group);
  else (globalThis.__EXTRA_SHRUBS ||= []).push(...group);
}

// The knife edge runs *across* a level building, between opposite corners.
// A single sloping plane used to bury the rooftop equipment and miss the
// tall central screen entirely. Split the actual ring, never a bounding box.
export function buildEnergyShaft(ctx, { fid, ring }, P) {
  const { ext, edges, frame, tris } = ctx.LK;
  const { put, beam, slab, fin } = tools(ctx, fid);
  const outer = safeInset(ring, .53) || ring;
  const base = 15, deck = 190.2;
  const low = outer.reduce((p,q) => p[1] < q[1] ? p : q);
  const high = outer.reduce((p,q) => p[0] > q[0] ? p : q);
  const dx = high[0]-low[0], dz = high[1]-low[1], span = Math.hypot(dx,dz);
  const ridge = frame(...low, Math.atan2(dz,dx));
  const level = p => ((p[0]-low[0])*dx + (p[1]-low[1])*dz) / (span*span);
  const top = p => 196 + 21*Math.min(1,Math.max(0,level(p)));
  const side = p => ((p[1]-low[1])*dx - (p[0]-low[0])*dz) / span;
  put(P.energy, ext([outer], base, deck));
  put(P.char, ext([outer], deck-.12, deck+.20));
  put(P.warm, ext([outer], deck+.18, deck+.38));
  put(P.roof, ext([outer], deck+.36, deck+.62));

  // The high western wedge is capped; the smaller northeast portion has
  // its own lower screen. A central inclined louvre wall unites both.
  const cap = [];
  const point = (p,y) => [p[0],y,p[1]];
  for (const e of edges(outer)) {
    const west = side(e.a)+side(e.b) > 0;
    const lip = p => west ? top(p) : 194.2;
    const A = point(e.a,lip(e.a)), B = point(e.b,lip(e.b));
    const C = point(e.b,deck+.61), D = point(e.a,deck+.61);
    put(P.char, tris([A,B,C, A,C,D], true));
    beam(P.silver, [A[0],A[1]-.29,A[2]], [B[0],B[1]-.29,B[2]], .44);
    const n = Math.max(1, Math.round(e.l / (west ? 1.48 : 2.15)));
    for (let i=0; i<n; i++) {
      const u = e.l*(i+.5)/n;
      fin(west ? P.silver : P.pewter, e.fr, u, -.10, base, deck-base, west ? .24 : .18, west ? .72 : .43, -1);
      fin(P.silver,e.fr,u,-.10,deck+.57,lip(e.fr.P(u,0))-deck-.8,.15,.35,-1);
    }
    if (e.a !== low && e.b !== low) {
      const y = p => (west ? top(p) : 194.2)-.88;
      cap.push(point(low,y(low)),point(e.a,y(e.a)),point(e.b,y(e.b)));
    }
  }
  put(P.roof, tris(cap));
  const H0 = ridge.P3(0,0,195.9), H1 = ridge.P3(span,0,216.9);
  const D0 = ridge.P3(0,0,193.2), D1 = ridge.P3(span,0,193.2);
  put(P.char, tris([H0,H1,D1, H0,D1,D0], true));
  beam(P.silver, ridge.P3(0,0,195.7), ridge.P3(span,0,216.7), .55);
  for (let u=.7; u<span-.25; u+=1.18) {
    fin(P.silver,ridge,u,-.14,193.3,2.34+21*u/span,.18,.30,-1);
  }
  // Slatted plant grilles, clipped to the diagonal roof courts. The shorter
  // lower bank is horizontal; the taller one slopes consistently with the cap.
  for (const e of edges(outer,2)) {
    const count = Math.floor(Math.abs(level(e.b)-level(e.a))*span/1.68);
    for (let i=0;i<count;i++) {
      const p = e.fr.P((i+.5)*e.l/count,0), u = level(p)*span, v = side(p);
      if (Math.abs(v)<2.4) continue;
      const y = (v>0 ? top(p) : 194.2)-.8;
      beam(P.pewter, ridge.P3(u,Math.sign(v)*.55,y),ridge.P3(u,v*.93,y),.21,.12);
    }
  }
}

// w656621443 is the folded roof spanning the drop-off, not a second
// glazed hall in front of it. The street lane remains open beneath.
export function buildEnergyArrival(ctx, { fid, ring }, P) {
  const { ext, frame, tris } = ctx.LK;
  const { put, beam, slab, column } = tools(ctx,fid);
  const f = frame(-2309.2,4687.55,.074);
  const out = [...ring].sort((a,b)=>b[1]-a[1]).slice(0,2).sort((a,b)=>a[0]-b[0]);
  const A = f.P3(-17.6,-1.20,6.16), B = f.P3(11.8,-.78,6.16);
  const C = [out[1][0],6.86,out[1][1]], D = [out[0][0],6.86,out[0][1]];
  const along = (a,b,t) => a.map((x,i)=>x+(b[i]-x)*t);
  const sheets = [];
  for (let j=0;j<5;j++) {
    const a=along(A,B,j/5), b=along(A,B,(j+1)/5), c=along(D,C,(j+1)/5), d=along(D,C,j/5);
    sheets.push(a,b,c,a,c,d);
    beam(P.silver,a,d,.21,.36);
    if (j===4) beam(P.silver,b,c,.21,.36);
    const foot = [d[0],.18,d[2]];
    if (j===0 || j===4 || j===2) {
      beam(P.silver,foot,d,.31);
      beam(P.silver,foot,along(a,d,.68),.23);
    }
  }
  put(P.roof,tris(sheets,true));
  beam(P.silver,D,C,.42); beam(P.dark,A,B,.25);
  slab(P.silver,f,0,.88,.12,24,.26,2.16);
  slab(P.dark,f,0,.03,.36,11.4,4.2,.84);
  slab(P.cyan,f,0,.38,.38,10.8,3.94,.32);
  for (const u of [-5.35,-2.64,0,2.64,5.35]) slab(P.silver,f,u,.55,.35,.13,4.04,.17);
  for (const u of [-10,-6,6,10]) column(P.silver,f,u,1.8,.32,.96,.11);
  for (const u of [-8.2,8.2]) slab(P.warm,f,u,.61,4.76,5.3,.12,.28);
  // A dark apron limited to the canopy's own mapped polygon.
  put(P.pave,ext([ring],PLINTH_EMBED_Y,.128));
}

// A skewed, slatted island at the split and a light tensile canopy on
// the ramp. Neither the kiosk nor a column fills the vehicle opening.
export function buildEnergyGate(ctx, { fid, ring }, P) {
  const { frame, ext, tris } = ctx.LK;
  const { put, beam, slab } = tools(ctx,fid);
  put(P.pave,ext([ring],PLINTH_EMBED_Y,.134));
  const f = frame(-2278.75,4683.45,-.42);
  slab(P.dark,f,0,0,.12,3,3.00,8.5);
  slab(P.cyan,f,0,1.88,1.05,3.08,1.48,4.86);
  const roof = ctx.LK.box(f,0,0,3.01,3.42,.32,9.08);
  const pos = roof.attributes.position;
  for (let i=0;i<pos.count;i++){
    const u=(pos.getX(i)-f.cx)*f.u[0]+(pos.getZ(i)-f.cz)*f.u[1];
    pos.setY(i,pos.getY(i)+.29+u*.17);
  }
  roof.computeVertexNormals();
  put(P.silver, roof);
  for(let i=0;i<5;i++) slab(P.pewter,f,0,4.39,2.52+i*.11,2.95,.06,.28);
  planting(ctx,fid,P,f,0,5.10,.15,3.35);
  const awning = [];
  for(let i=0;i<=4;i++){
    const v=-8+i*3.6, a=f.P3(2.5,v,5.28), b=f.P3(9.5,v,4.76);
    beam(P.silver,a,b,.12);
    for (const s of [-1,1]) beam(P.silver,f.P3(6+s*3,v,.08), s<0?a:b,.15);
    if(i) {
      const c=f.P3(9.5,v-3.6,4.76), d=f.P3(2.5,v-3.6,5.28);
      awning.push(a,b,c,a,c,d);
    }
  }
  put(P.cream,tris(awning,true));
}

// Local u follows the 26 m north-facing wall of the west wing. Positive
// v is toward Tulodong. Each cap is inside its own atlas lobe; the four
// dissimilar uses read from the normal diorama camera as well as close-up.
const SEQUIS = [
  // u, v, wide, deep, occupied deck, use
  [19.2,14.85,23.4,29.0,201.8,'plant'],
  [-4.6,10.75,23.3,20.5,193.6,'service'],
  [29.65,-7.48,20.0,14.7,184.2,'garden'],
  [10.15,-7.48,18.4,14.7,166.4,'terrace'],
];

export function buildSequis(ctx, { fid, ring }, P, sign, fSeqGt) {
  const { frame, ext, edges, tris } = ctx.LK;
  const { slab, beam, put, column, fin } = tools(ctx,fid);
  const base = frame(-2247.5,4633.5,-.386);
  const glass = safeInset(ring,.76) || ring;
  put(P.silver,ext([ring],PLINTH_EMBED_Y,.28));
  put(P.glass,ext([glass],.24,18.68));
  put(P.wood,ext([ring],8.2,8.5));
  put(P.roof,ext([ring],18.57,19.1));
  for (const e of edges(ring)) {
    const count = Math.ceil(e.l/2.6);
    for (let i=0;i<count;i++) fin(P.fin,e.fr,(i+.5)*e.l/count,.21,8.39,10.56,.26,1.15,-1);
    if(e.a[1]<4650 || e.b[1]<4648)
      for(let u=1;u<e.l;u+=5.5) slab(P.fin,e.fr,u,.29,.25,.36,8.05,1.02);
  }
  for (const [u,v,w,d,y,role] of SEQUIS) {
    const f = frame(...base.P(u,v),base.a), U=w*.5, V=d*.5;
    const cap = role==='plant' ? 206.3 : y+1.55;
    slab(P.glass,f,0,0,19,w-.88,y-19,d-.88);
    // The projecting western root tapers into the tower instead of leaving
    // an empty horizontal podium top at the short end of the building.
    if (role==='service') {
      const skirt=[f.P3(-U-10.64,-V,19),f.P3(-U-10.64,V,19),
        f.P3(-U+.58,V,64),f.P3(-U+.58,-V,64)];
      const [a,b,c,e]=skirt;
      put(P.glass,tris([a,b,c,a,c,e,a,e,f.P3(-U+.58,-V,19),b,c,f.P3(-U+.58,V,19)],true));
      for(let i=0;i<=10;i++) {
        const z=-V+d*i/10;
        beam(P.fin,f.P3(-U-10.72,z,19),f.P3(-U-.08,z,64),.24);
      }
    }
    for(const s of [-1,1]) {
      const n = Math.ceil(w/1.62);
      for(let j=0;j<=n;j++) {
        const x=(j/n-.5)*(w-.48), depth=.58+.48*Math.abs(2*j/n-1);
        fin(P.fin,f,x,s*(V-.23),19,cap-19,j%3 ? .12 : .26,depth,s);
      }
      const m = Math.ceil(d/1.86);
      for(let j=1;j<m;j++){
        const z=(j/m-.5)*(d-.48), floor=role==='service'&&s<0 ? 64 : 19;
        fin(P.fin,f,s*(U-.23),z,floor,cap-floor,j%4 ? .16 : .31,.76,s*2);
      }
      slab(P.fin,f,0,s*(V-.2),cap-.36,w,.36,.46);
      slab(P.fin,f,s*(U-.2),0,cap-.36,.46,.36,d-.38);
      slab(P.char,f,0,s*(V-.37),y-.24,w-.42,cap-y-.09,.15);
      slab(P.char,f,s*(U-.37),0,y-.24,.15,cap-y-.09,d-.42);
    }
    for(let h=29.8;h<y-2;h+=10.6) slab(P.fin,f,0,0,h,w-.16,.28,d-.08);
    slab(role==='service'?P.cream:P.roof,f,0,0,y-.27,w-.64,.31,d-.64);
    if(role==='plant'){
      for(const x of [-5.15,5.15]){
        slab(P.char,f,x,0,y,8,1.3,22.4);
        for(let i=-2;i<=2;i++){
          column(P.silver,f,x,i*4.3,y+1.26,.3,1.76);
          column(P.dark,f,x,i*4.3,y+1.54,.13,1.51);
        }
      }
      for(let i=-2;i<=2;i++) slab(P.fin,f,0,i*5.75,cap-.46,w-.46,.24,.26);
      for(const x of [-2.3,2.3]) slab(P.silver,f,x,0,cap-.64,.26,.23,d-.5);
      // KPF's northwest aerial clearly shows the name on the north face.
      sign(f,0,-V-.32,cap-8.55,-1,'Sequis',3.48,.49,P.white,fid,{track:.064,carrierMat:P.dark});
      slab(P.warm,f,0,-V-.31,cap-13.2,8.35,.57,.38);
    } else if(role==='service') {
      slab(P.silver,f,0,-V+2.1,y+.04,15,1.2,1.85);
      for(let j=-2;j<=2;j++) slab(P.cream,f,2.88*j,-V+2.1,y+1.21,2.68,.17,1.6);
    } else {
      const main = role==='terrace';
      const h = y+.12;
      slab(P.pave,f,0,0,y+.04,w-1.2,.1,d-1.18);
      slab(P.wood,f,0,3.26,h,w-1.3,.43,5.32);
      for(let i=0;i<3;i++){
        slab(P.wood,f,.06,i*.36-.30,h,5.41,.15+i*.14,.42);
        if(main) slab(P.warm,f,.06,i*.36-.53,h+.091+i*.14,5.36,.055,.065);
      }
      // Actual access from the setback into the taller neighbouring tube.
      slab(P.dark,f,0,V-.45,h+.4,5.1,3.45,.55);
      slab(P.cyan,f,0,V-.77,h+.46,4.65,3.07,.17);
      slab(P.fin,f,0,V-.9,h+.46,.12,3.06,.16);
      for(const x of [-5.4,5.4]) {
        planting(ctx,fid,P,f,x,-4.56,h,5.2,main);
        if(!main) continue;
        planting(ctx,fid,P,f,x,1.4,h+.42,4.6);
        slab(P.warm,f,x,.766,h+.55,4.41,.078,.08);
        column(P.dark,f,x+1.4,3.89,h+.41,2.65,.071);
        slab(P.char,f,x,3.89,h+3.01,3.32,.13,2.48);
        column(P.dark,f,x,3.89,h+.41,1.06,.092);
        slab(P.wood,f,x,3.89,h+1.45,1.32,.1,.8);
      }
    }
  }
  // Stone footpath, recessed lobby doors, illuminated timber soffit.
  const f = frame(...base.P(18.5,29.4),base.a);
  slab(P.char,f,0,.06,.24,13.6,4.68,.76);
  slab(P.cyan,f,0,.48,.3,11.6,4.13,.19);
  for(let u=-5.8;u<6;u+=2.90) slab(P.silver,f,u,.64,.28,.16,4.21,.17);
  slab(P.fin,f,0,2.6,6.5,20.5,.47,7.72);
  slab(P.wood,f,0,2.6,6.28,19.95,.24,7.45);
  for(const v of [1.2,3.3,5.4]) slab(P.warm,f,0,v,6.18,15,.12,.12);
  for(const u of [-9.3,9.3]) beam(P.fin,f.P3(u,5.67,.03),f.P3(u*.89,5.67,6.45),.52);
  // Two different open roofs. The drive-through portal straddles
  // w1293942611; the pedestrian arcade is set behind the street curb.
  for(const [fr,w,dep,h,n] of [[fSeqGt,15.2,5.45,4.66,2],[frame(...base.P(19,41.20),base.a),21.5,3.6,4.28,6]]) {
    slab(P.cyan,fr,0,0,h,w,.13,dep);
    for(const s of [-1,1]) slab(P.fin,fr,0,s*(dep*.5-.09),h-.33,w,.37,.22);
    for(let j=0;j<=12;j++) slab(P.cream,fr,(j/12-.5)*(w-.32),0,h-.25,.19,.58,dep+.14);
    for(let i=0;i<n;i++) slab(P.cream,fr,(i/(n-1)-.5)*(w-1.05),-.35,.06,.41,h,1.25);
  }
  for(const u of [-5.76,5.76]) {
    slab(P.char,fSeqGt,u,.4,.06,.42,1.1,.64);
    column(P.silver,fSeqGt,u,.4,1.16,.55,.11);
  }
  // Planter-mounted letters and a slender directory, not a canopy logo.
  const wall=frame(...base.P(-5,40.45),base.a);
  slab(P.dark,wall,0,0,.01,14.7,1.02,1.53);
  sign(wall,-.95,.78,.35,1,'Sequis tower',.59,.11,P.white,fid,{track:.1,embed:.075});
  planting(ctx,fid,P,wall,1.15,0,.99,11.05);
  slab(P.char,wall,-5.59,0,.99,1.78,4.85,.46);
  for(let j=0;j<5;j++) for(const s of [-1,1]) slab((s+j)%3?P.cream:P.silver,wall,-5.59+s*.412,.23,1.77+j*.8,.79,.7,.072);
}
