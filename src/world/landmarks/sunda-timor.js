import { PLINTH_EMBED_Y, ringSignedArea, safeInset, safeRoofBox, tubeBetween } from '../arch/tectonic-kernel.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';

// Two street corners, four separate features. Public elevations and references:
// docs/research/sunda-timor.md. +x runs east on Sunda; +z south on Timor.
const positive = ring => ringSignedArea(ring)<0 ? [...ring].reverse() : ring;

function parcel(ctx, {ring, fid}, m, key) {
  const { box, frame, ext, hollowParapet } = ctx.LK;
  const put = (mat,g) => ctx.LMK.put(mat,g,fid);
  const bar = (mat,f,...a) => put(mat,box(f,...a));
  const slab = (mat,r,y,h) => put(mat,ext([r],y,h));
  const rim = (mat,r,y,h,d) => put(mat,hollowParapet(r,y,h,0,d));
  const axis = frame(0,0,0);
  const shrubs = [];
  function pave(f,u,v,w,d,mat=m.paving,y=.19) {
    registerParcelExclusion(ctx,...f.P(u,v),w/2,d/2,f.a,key);
    bar(mat,f,u,v,PLINTH_EMBED_Y,w,y-PLINTH_EMBED_Y,d);
  }
  function bed(f,u,v,w,d,y,species,scale=.74) {
    bar(m.stone,f,u,v,y,w,.31,d);
    bar(m.soil,f,u,v,y+.31,w-.2,.08,d-.2);
    if (species) (ctx.state.EXTRA_TREES ||= []).push([...f.P(u,v),species,scale,1,2,y+.39]);
    const n = Math.floor(w/.84);
    for(let i=0; i<n; ++i) {
      const t = (i+.5)*w/n-w/2;
      if(species && Math.abs(t)<.6) continue;
      const [x,z] = f.P(u+t,v+(i%2 ? -.12:.12));
      const tint = i%7===3 ? [.83,.34,.31,'shrubBloom'] : i%3===0 ?
        [.38,.53,.17,'shrubPucuk'] : [.15,.37,.13,'shrub'];
      shrubs.push([x,y+.39,z,f.a,.87,.48+.13*(i%3),Math.min(1.16,d-.35),...tint]);
    }
  }
  function finish(top,label,source) {
    if (ctx.FT?.[fid]) Object.assign(ctx.FT[fid],{top,hTxt:label,hSrc:source});
    if(ctx.streetStreamer?.enqueueShrubs) ctx.streetStreamer.enqueueShrubs(key,shrubs);
    else (globalThis.__EXTRA_SHRUBS ||= []).push(...shrubs);
  }
  // Compact, low roof screens. No copied plant layout or invented solar array.
  function plant(y,w,d) {
    const rb = safeRoofBox(ring,{maxW:w,maxD:d,margin:1.8});
    if(!rb) return;
    const f = frame(rb.cx,rb.cz,rb.ang);
    bar(m.trim,f,0,0,y,rb.pw,.18,rb.pd);
    for(const u of [-.27,.27]) {
      bar(m.stone,f,u*rb.pw,0,y+.18,.39*rb.pw,.84,rb.pd*.82);
      bar(m.roof,f,u*rb.pw,0,y+1.02,.32*rb.pw,.08,rb.pd*.62);
      for(let i=-2;i<=2;i++) bar(m.trim,f,u*rb.pw+i*.056*rb.pw,0,y+1.1,.13,.075,.57*rb.pd);
    }
  }
  return {put,bar,slab,rim,axis,pave,bed,plant,finish};
}

// The pavement follows the actual two segments of w31602564, not the
// facade's azimuth. Stop each strip on its own side of the mapped lanes.
function sundaPavers(ctx,p,m,x0,x1) {
  const slope=x1<=-441 ? -.5/44 : -2/62.5;
  const f=ctx.LK.frame(x0,541.25+(x0+441)*slope,Math.atan(slope));
  const len=Math.hypot(x1-x0,(x1-x0)*slope);
  p.pave(f,len/2,1.31,len,2.62,m.paving,.23);
  for(let u=1.75; u<len-1.25; u+=4.8) {
    for(const v of [.71,2.13]) p.bar(m.salmon,f,u,v,.23,2.3,.045,.91);
    p.bar(m.dark,f,u,.18,.23,1.1,.05,.21);
    for(const i of [-1,0,1]) p.bar(m.trim,f,u+i*.29,.18,.28,.075,.046,.22);
  }
  p.bar(m.tactile,f,len/2,1.42,.23,len-.2,.06,.31);
}

// Dark tower facing Sunda. The glass ribbons stop against a gently bowed,
// vertically finned west return. Its bright projecting panel is not an ad.
export function buildSundaTower(ctx, b, m) {
  const ring=positive(b.ring), {frame,edges}=ctx.LK;
  const p=parcel(ctx,b,m,'sunda-tower');
  const {bar,slab,rim}=p;
  const front=edges(ring,30).find(e=>e.n[1]<-.94).fr;
  const side=t=>[-426.5+.94*(2*t-1)**2,565.5-t*17];
  const curved=Array.from({length:9},(_,i)=>side(i/8));
  const mass=[...curved, ...ring.filter(([x])=>x>-426).sort((a,b)=>a[1]-b[1] || b[0]-a[0])];
  const glass=safeInset(mass,.49);
  slab(m.roof,mass,PLINTH_EMBED_Y,1.27);
  slab(m.glass,safeInset(mass,1.12),1.27,5.34);
  slab(m.dark,mass,5.34,5.92);
  // Solid spandrels alternate with recessed glass. Each owns its
  // complete height interval; no opaque inner body crossing the ribbons.
  for(let i=0;i<9;i++) {
    const y=5.92+i*3.17;
    slab(m.dark,mass,y,y+.63);
    slab(m.glass,glass,y+.63,y+3.17);
    bar(m.dark,front,16.64,.27,y+.96,31.72,.18,.71);
  }
  for(let i=0;i<32;i++){
    const [x,z]=side((i+.5)/32);
    const a=Math.atan2(-17,3.76*(2*(i+.5)/32-1));
    bar(m.dark,frame(x,z,a),0,.24,6.12,.16,28.33,.73);
  }
  bar(m.dark,front,10,-.55,20.7,10.42,13.59,1.1);
  bar(m.trim,front,10,-1.12,20.87,10.12,13.22,.12);
  for(let i=0;i<4;i++) bar(m.stone,front,10,-1.22,22.72+i*3.03,10.12,.077,.1);
  slab(m.salmon,mass,34.45,34.67);
  rim(m.trim,mass,34.67,35.18,.34);
  p.plant(34.67,8.2,3.5);

  // Street, raised planted terrace, two splayed supports for the deep canopy.
  sundaPavers(ctx,p,m,-427.7,-382.6);
  p.pave(front,16.69,-2.25,31.5,4.5,m.roof,1.27);
  for(let i=0;i<18;i++) bar(m.dark,front,1.29+i*1.78,-4.56,.19,.084,1.08,.12);
  bar(m.dark,front,16,-2.65,5.34,12.4,.66,5.3);
  bar(m.trim,front,16,-2.65,5.24,12.14,.10,5.12);
  const strut=(u,y)=>{const [x,z]=front.P(u,-3.84);return [x,y,z];};
  for(const u of [11.26,20.74]) for(const s of [-1,1])
    p.put(m.dark,tubeBetween(strut(u,1.27),strut(u+s*.91,5.24),.15,7));
  for(const [u,width,size] of [[3,5.5,.77],[7.74,3.5,.61],[25.1,5.8,.73],[30,3.5,.58]])
    p.bed(front,u,-2.8,width,2.21,1.27,'palem',size);
  // Narrow triangular corner of Sunda and Timor. Retain the open sightline
  // at the curb and a planted return, not a car park on the public walk.
  const corner=frame(-388.72,554.66,Math.PI/2);
  p.pave(corner,0,0,24.25,10.56);
  p.bed(corner,-4.3,1.6,9.52,2.76,.19,'ketapang_tier',.71);
  p.bed(corner,6.8,-1.27,10.3,2.01,.19,'palem',.87);
  p.finish(35.85,'±35 m · 10 plantas','OSM • tinggi perkiraan, fasad berdasarkan foto Jl. Sunda.');
}

// The gallery address belongs to the smaller, chamfered Timor neighbour.
export function buildGeha(ctx,b,m) {
  const {ring}=b;
  const p=parcel(ctx,b,m,'timor-geha');
  const {bar,slab,rim,axis}=p;
  const inset=safeInset(ring,.55);
  slab(m.roof,ring,PLINTH_EMBED_Y,.61);
  for(let i=0;i<5;i++) {
    const y=.61+3.3*i;
    slab(m.glass,inset,y,y+1.74);
    for(const e of ctx.LK.edges(ring,5)) {
      for(const u of [.69,e.l-.69]) bar(m.stone,e.fr,u,.22,y,.46,1.74,.5);
      if(e.n[0]>.5) for(let u=2; u<e.l-1; u+=1.4)
        bar(m.dark,e.fr,u,.48,y,.11,1.74,.26);
    }
    slab(m.stone,ring,y+1.74,y+3.14);
    slab(m.trim,ring,y+3.14,y+3.3);
  }
  slab(m.salmon,ring,17.11,17.22);
  rim(m.stone,ring,17.22,17.76,.37);
  p.plant(17.22,5.2,2.82);
  p.pave(axis,-388.77,572.85,11.46,11.9);
  bar(m.roof,axis,-393.08,571.6,3.52,4.16,.27,5.45);
  for(const z of [569.16,574.04]) bar(m.dark,axis,-391.3,z,.19,.16,3.33,.16);
  for(let i=0;i<5;i++) bar(m.stone,axis,-390.55+i*1.62,571.5,.19,.15,.05,4.65);
  const edge=ctx.LK.frame(-387.32,577,0);
  p.bed(edge,0,0,7.84,1.69,.19,'glodokan');
  p.bed(edge,0,-8.82,7.84,1.61,.19,'palem',.68);
  p.finish(18.4,'±17,5 m · 5 plantas','OSM, detikTravel (2024) • Wisma Geha, Jl. Timor.');
}

// Segond-Guyon: a dark volcanic-stone datum below two distinct light
// volumes. Only model the public architectural envelope. No decals.
function punchedStorey(ctx,p,m,ring,y,h,mat,glass,spacing) {
  // Stand the piers between the stone bands, in front of the setback glass.
  // Shorten the corner ends so the perpendicular runs meet without stacking.
  p.slab(glass,safeInset(ring,.59),y,y+h);
  for(const e of ctx.LK.edges(ring)){
    const n=Math.round(e.l/spacing);
    const step=(e.l-1.22)/n;
    for(let i=0;i<n;i++)
      p.bar(mat,e.fr,.61+(i+.5)*step,.26,y,step-.97,h,.52);
  }
}

function plinth(ctx,p,m,ring) {
  p.slab(m.roof,ring,PLINTH_EMBED_Y,1.17);
  punchedStorey(ctx,p,m,ring,1.17,2.1,m.roof,m.dark,2.78);
  p.slab(m.roof,ring,3.27,4.79);
  punchedStorey(ctx,p,m,ring,4.79,1.97,m.roof,m.dark,2.78);
  p.slab(m.roof,ring,6.76,7.23);
  p.slab(m.dark,ring,7.23,7.48);
}

export function buildFrenchScreen(ctx,b,m) {
  const ring=positive(b.ring), p=parcel(ctx,b,m,'sunda-thamrin');
  const {bar,slab,rim}=p;
  plinth(ctx,p,m,ring);
  // An open, folded perimeter veil catches the sun above the occupied
  // floors and around the recessed roof. No smooth white roof cap.
  const inner=safeInset(ring,1.18);
  for(let i=0;i<3;i++) {
    const y=7.48+i*3.61;
    slab(m.stone,inner,y,y+1.12);
    slab(m.glass,safeInset(ring,1.65),y+1.12,y+3.61);
  }
  slab(m.paving,inner,18.31,18.62);
  rim(m.ivory,inner,18.62,19.14,.22);
  p.plant(18.62,5.62,3.53);
  for(const e of ctx.LK.edges(ring)) {
    const n=Math.round(e.l/.87);
    for(let i=0;i<n;i++) {
      const u=1.16+(i+.5)*(e.l-2.32)/n;
      const fr=ctx.LK.frame(...e.fr.P(u,.58),e.fr.a+.43);
      bar(m.ivory,fr,0,0,7.48,.153,13.82,1.07);
      bar(m.stone,e.fr,u,.88,7.48,.57,12.02,.093);
    }
    for(const y of [11.26,14.87,18.48,19.29])
      bar(m.trim,e.fr,e.l/2,1.14,y,e.l-3.65,.097,.33);
  }
  // Dark visible band turns toward the low IFI wing across the setback.
  // Slanted ends share the actual jamb lines, even on the rotated atlas.
  const band=[[-461,587],[-455.3,587+5.7/46],[-455.3,599.5+14.2/33],[-461.28,599.5+8.22/33]];
  slab(m.dark,band,PLINTH_EMBED_Y,7.14);
  slab(m.roof,band,7.14,7.48);
  sundaPavers(ctx,p,m,-472.6,-444.5);
  const green=ctx.LK.frame(-459.07,550.37,-.01136);
  p.pave(green,0,0,28.05,12.37,m.paving);
  for(const [u,w,v,tree,s] of [[-9,10.15,-3.24,'ketapang_tier',.84],[1.27,9.63,-3.24,'palem',.92],
    [10.2,7.31,-3.24,'ketapang_tier',.71],[-7.5,12.62,4.18,'palem',.78],[7,11.68,4.18,'tabebuya',.84]])
    p.bed(green,u,v,w,2.53,.19,tree,s);
  const west=ctx.LK.frame(-467.42,579.21,Math.PI/2+.0213);
  p.pave(west,0,0,36.77,11.68);
  for(const [u,w,v,tree,s] of [[-12.72,9.45,-2.66,'ketapang_tier',.73],[-3,9.24,-2.66,'glodokan',.72],
    [9.9,13.14,-2.66,'palem',.91],[-9.21,16.52,2.97,'tabebuya',.76],[8.68,16.74,2.97,'ketapang_tier',.73]])
    p.bed(west,u,v,w,1.95,.19,tree,s);
  p.finish(21.3,'±21 m · 5 plantas','Segond-Guyon • tinggi visual termasuk layar aluminium.');
}

export function buildInstitute(ctx,b,m) {
  const ring=positive(b.ring), p=parcel(ctx,b,m,'thamrin-ifi');
  plinth(ctx,p,m,ring);
  const upper=safeInset(ring,.83);
  p.slab(m.ivory,upper,7.48,8.37);
  punchedStorey(ctx,p,m,upper,8.37,2.23,m.ivory,m.glass,3.07);
  p.slab(m.ivory,upper,10.6,11.8);
  p.slab(m.paving,upper,11.8,12.03);
  p.rim(m.ivory,upper,12.03,12.58,.29);
  p.plant(12.03,5.11,2.82);
  const west=ctx.LK.frame(-471.63,606.2,Math.PI/2+.037);
  p.pave(west,0,0,15.72,3.69);
  p.bed(west,-3.7,0,6.49,1.94,.19,'glodokan');
  p.bed(west,4.16,0,6.35,1.94,.19,'palem',.82);
  p.finish(13.21,'±12 m','Segond-Guyon • tinggi sayap IFI merupakan perkiraan.');
}

