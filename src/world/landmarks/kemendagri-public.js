import { KEMENDAGRI_FLAG, KEMENDAGRI_PAVING } from '../streetscape/kemendagri-square.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { measure3DText, put3DText, put3DStackedText } from './text-3d.js';
import { mkOfficialLogoMat, mountLogoOnFrame } from './official-logos.js';

// The two public facades are parts of ONE L outline. Its notch, rather than
// an arbitrary OBB or the vertex order, is the joint between A and B.
// See docs/research/kemendagri-public.md for photos and inferred dimensions.
export function splitKemendagri(ring, { edges }) {
  const faces = edges(ring, 10).filter(e => e.n[1] > .94).sort((a,b) => b.a[1]-a.a[1]);
  if (faces.length !== 2) return null;
  const [a,b] = faces;
  const wall = edges(ring, 20).find(e => e.n[0] > .94 && e.a[1] < b.a[1] && e.b[1] > b.a[1]);
  if (!wall) return null;
  const side = p => (p[0]-b.a[0])*b.n[0] + (p[1]-b.a[1])*b.n[1];
  const t = -side(wall.a)/(side(wall.b)-side(wall.a));
  const joint = wall.fr.P(t*wall.l,0);
  const rear = ring.filter(p => side(p)<-.01).sort((p,q)=>p[0]-q[0]);
  if (rear.length !== 2 || t <= 0 || t >= 1) return null;
  return { low:[b.a,joint,a.a,a.b], high:[rear[0],rear[1],joint,b.b] };
}

export function kemendagriPublic(ctx, palette) {
  const {LMK, roadIntel:intel} = ctx;
  const {box,frame,edges,ext,safeInset,offR,hollowParapet,safeRoofBox} = ctx.LK;
  const {white,glass,metal,slate,alu,stone,deck,brick,iron} = palette;
  const shrubs = globalThis.window ? (window.__EXTRA_SHRUBS ||= []) : [];
  const trees = (ctx.state.EXTRA_TREES ||= []);
  const audit = { roofs:[], signs:[], beds:[], walk:[], trees:[], hosts:[] };
  const out = e => frame(...e.fr.P(e.l/2,0),Math.atan2(-e.t[1],-e.t[0]));
  const south = r => edges(r,6).filter(e=>e.n[1]>.90).sort((a,b)=>b.l-a.l)[0];
  const emit = id => (mat,fr,...p) => LMK.put(mat,box(fr,...p),id);
  const ground = emit(-1);
  function top(fid, h) {
    if (ctx.FT?.[fid]) ctx.FT[fid].top = h;
    audit.hosts.push({fid,h});
  }
  function letters(fid,fr,text,u,v,y,h,max) {
    const [x,z]=fr.P(u,v);
    const scale = Math.min(h,max/measure3DText(text,1,.09));
    const w = put3DText(LMK,iron,text,x,y,z,...fr.v,scale,.105,fid,.09,.085);
    audit.signs.push({text,w,max});
  }
  function badge(fid,fr,u,v,y,h) {
    const emblem = mkOfficialLogoMat(ctx,'kemendagri',{mode:'cutout',wPx:360,hPx:448,nightGain:.34});
    mountLogoOnFrame(ctx,fr,u,v,y,h*.82,h,0,emblem,{mat:white,depth:.21,fid,label:'Kemendagri'});
  }
  function roof(fid,r,y,cap=white,hood=1.85) {
    const part=emit(fid);
    LMK.put(deck,ext([safeInset(r,.22)],y-.13,y+.175),fid);
    LMK.put(white,hollowParapet(r,y-.1,y+.46,.025,.4),fid);
    LMK.put(cap,hollowParapet(r,y+.46,y+.6,.11,.54),fid);
    if (!hood) return y+.6;
    const safe=safeRoofBox(r,{maxW:Math.min(14,9+2.1*hood),maxD:Math.min(9,3.9+1.8*hood),margin:1.9});
    if (!safe) return y+.6;
    const {cx,cz,ang,pw:w,pd:d}=safe;
    const f=frame(cx,cz,ang);
    // A single, subdued screened headhouse, parallel with the dominant wall.
    part(stone,f,0,0,y+.1,w-.24,hood+.06,d-.24);
    for (const s of [-1,1]) {
      part(slate,f,0,s*(d/2-.1),y+.42,w*.74,hood-.76,.1);
      for(let i=-2;i<=2;i++) part(alu,f,w*.12*i,s*(d/2-.058),y+.38,.13,hood-.63,.1);
    }
    part(alu,f,0,0,y+hood+.16,w,.19,d);
    part(stone,f,0,0,y+hood+.32,w-.74,.12,d-.74);
    audit.roofs.push({r,f,w,d});
    return y+hood+.44;
  }
  const shrub = (x,z,y,i,k=1) => shrubs.push([x,y,z,i*.68,k*.98,k*.79,k*.91,
    i%3===0?.41:.24,i%3===0?.54:.42,.15,'shrubPucuk']);
  function planter(f,u,v,w,d,base=.04) {
    const [x,z]=f.P(u,v);
    if (intel?.findGroundRoadAtFootprint(x,z,...f.u,w/2,d/2,.32,true)) return;
    ground(stone,f,u,v,-.15,w,base+.53,d);
    ground(slate,f,u,v,.36+base,w-.23,.075,d-.23);
    audit.beds.push({x,z,w,d,f});
    const n=Math.max(1,Math.floor((w-.25)/.88));
    for(let k=0;k<n;k++)shrub(...f.P(u+(k-(n-1)/2)*.86,v),base+.42,k,.85);
  }
  function tree(f,u,v) {
    const [x,z]=f.P(u,v);
    if ((intel?.minGroundEdgeClearance(x,z,{maxDist:20}) ?? 8)<2.6) return;
    trees.push([x,z,3,.87,1.12,2]);
    audit.trees.push([x,z]);
  }
  function square() {
    // Only the visible pavement finish, not a broad slab over the street.
    // Each dark panel has a brick surround. Keep all margins drive-clear.
    const court=frame(21.5,-1396.4,.017);
    const w=33,d=13.5;
    if (intel?.findGroundRoadAtFootprint(court.cx,court.cz,...court.u,w/2,d/2,.22,true)) return;
    registerParcelExclusion(ctx,court.cx,court.cz,w/2,d/2,court.a,'kemendagri-square');
    ground(brick,court,0,0,-.15,w,.32,d);
    for (let i=0;i<11;i++) for(let j=0;j<4;j++)
      ground(slate,court,(i-5)*3,(j-1.5)*d/4,.13,2.62,.115,d/4-.41);
    audit.square={court,w,d};
    (ctx.CUSTOM_NO_TREE_RECTS ||= []).push(KEMENDAGRI_PAVING);
    const [px,pz]=KEMENDAGRI_FLAG;
    LMK.put(stone,ctx.LK.cyl(px,pz,.18,.29,.98,.91,12),-1);

    for (const s of [-1,1]) {
      const edge=frame(...court.P(s*(w/2+1.25),0),court.a+Math.PI/2);
      for (const k of [-1,1]) planter(edge,k*3.4,0,5.3,1.46);
    }
  }
  function auditorium(fid,low) {
    const put=emit(fid), face=south(low), f=out(face);
    const span=face.l, h=13.2;
    const inside=safeInset(low,3.02);
    LMK.put(stone,ext([safeInset(low,2.64)],-.15,.68),fid);
    LMK.put(glass,ext([inside],.68,h-1.8),fid);
    // Tall dark glazing, white paired piers with splayed capitals and deep eaves.
    for(const e of edges(low,8)) {
      const g=out(e);
      if (g.v[1]<-.9) continue;
      const pitch=(e.l-6.14)/4;
      for(let i=-2;i<=2;i++) {
        const u=i*pitch;
        put(white,g,u,-2.82,.41,.8,10.82,1.05);
        put(alu,g,u,-2.26,.65,.27,10.43,.16);
        put(white,g,u,-2.46,10.42,1.06,.92,1.95);
        put(white,g,u,-2.15,11.06,1.21,.46,2.64);
        if(i<2)for(let j=1;j<=3;j++)put(metal,g,u+j*pitch/4,-2.98,.64,.105,10.63,.135);
      }
      for (const y of [3.8,6.73,9.61]) put(metal,g,0,-2.94,y,4*pitch,.12,.14);
    }
    LMK.put(white,ext([offR(low,.34)],11.29,h),fid);
    roof(fid,low,h,white,0);
    for (const u of [-8.1,0,8.1]) put(white,f,u,-.88,-.15,1.0,5.35,1.03);
    put(white,f,0,-2.01,3.86,17.22,1.05,3.89);
    put(stone,f,0,-2.03,4.87,16.67,.13,3.24);
    for (let i=-7;i<=7;i++) shrub(...f.P(i,-1.95),5,i+7,.81);
    for (const s of [-1,1]) planter(f,s*11.61,-1.43,4.25,1.34);
    letters(fid,f,'GEDUNG A',0,.36,11.69,1.06,span*.42);
    // The raised name has a louvred carrier and its own crest, not a decal.
    const w=span*.69;
    for(const i of [-2,-1,0,1,2]) put(alu,f,w*i*.234,-.51,h+.03,.14,2.28,.2);
    for(let i=0;i<7;i++) put(white,f,0,-.38,h+.77+i*.244,w,.145,.125);
    letters(fid,f,'KEMENTERIAN DALAM NEGERI',1.05,-.29,h+.93,1.33,w-2.72);
    badge(fid,f,-w/2+1.15,-.052,h+1.54,1.72);
    audit.a={span,h,low};
  }
  function office(fid,high) {
    const put=emit(fid), face=south(high), f=out(face);
    const lobby=4.46,pitch=3.57,attic=lobby+8*pitch,y=attic+3.02;
    LMK.put(stone,ext([high],-.15,.52),fid);
    LMK.put(glass,ext([safeInset(high,.72)],.52,y),fid);
    for (let j=0;j<=8;j++) {
      const floor=lobby+j*pitch;
      LMK.put(white,ext([high],floor-.07,floor+1.29),fid);
      LMK.put(white,ext([offR(high,.14)],floor+.13,floor+.93),fid);
    }
    for (const e of edges(high,5)) {
      const g=out(e), n=Math.abs(g.v[1])>.9?16:8, step=(e.l-.8)/n;
      for(let j=0;j<=n;j++) {
        const u=(j-n/2)*step;
        const y0=j%2 ? lobby : .43;
        put(white,g,u,-.2,y0,j%2?.68:.92,(j%2?attic+1.26:y+.1)-y0,1.16);
      }
    }
    LMK.put(white,ext([offR(high,1.16)],y,y+2.98),fid);
    // The fascia sits above eight wide shadow slots rather than a ninth office row.
    for (let i=0;i<8;i++) put(iron,f,(i-3.5)*(face.l-.8)/8,-.55,attic+1.29,(face.l-.8)/8-.8,1.7,.31);
    LMK.put(alu,ext([offR(high,1.27)],y+2.98,y+3.11),fid);
    const peak=roof(fid,high,y+3.11,alu,2.14);
    const [x,z]=f.P(0,1.19);
    put3DStackedText(LMK,['KEMENTERIAN DALAM NEGERI','REPUBLIK INDONESIA'].map(text=>({
      text,mat:iron,charH:1.045,depth:.107,track:.082
    })),x,y+1.47,z,...f.v,fid,{maxWidth:face.l*.48,lineGap:.36,embed:.07});
    const u=-face.l*.287;
    put(white,f,u,-.16,3.44,8.64,1.48,1.26);
    letters(fid,f,'GEDUNG B',u,.48,3.73,.84,8.03);
    audit.b={high,peak};
    return peak;
  }
  function main({fid,baseRing,ring}) {
    const split=splitKemendagri(baseRing||ring,ctx.LK);
    if(!split) return wing({fid,baseRing,ring},31.5);
    const peak=office(fid,split.high);
    auditorium(fid,split.low);
    square();
    top(fid,peak);
  }
  // The eastern silhouette has slit windows, a deep layered cornice and a
  // narrower front panel. Its main roof and crown share one datum; no extra
  // floating box over a second complete roof.
  function east({fid,baseRing,ring}) {
    const r=baseRing||ring, put=emit(fid), h=33.62;
    const face=south(r),f=out(face);
    LMK.put(stone,ext([r],-.15,.74),fid);
    LMK.put(glass,ext([safeInset(r,.61)],.74,h+.09),fid);
    for(let i=0;i<=8;i++){
      const y=3.66+i*3.51;
      LMK.put(white,ext([r],y,y+2.19),fid);
    }
    for(const e of edges(r,6)) {
      const g=out(e), n=Math.round(e.l/6.8), pitch=e.l/n;
      for(let i=0;i<n;i++){
        const u=(i+.5-n/2)*pitch;
        put(white,g,u,-.21,.66,pitch-2.64,h-.64,1.2);
      }
      for(let i=0;i<=n;i++)put(white,g,(i-n/2)*pitch,-.38,.66,.54,h-.6,.94);
      const slots=Math.round(e.l/2.72);
      put(slate,g,0,.065,h+.44,e.l,2.34,.26);
      for(let i=0;i<=slots;i++)put(white,g,(i-slots/2)*e.l/slots,.31,h+.53,1.81,2.0,.98);
    }
    const w=Math.min(face.l*.70,15);
    put(white,f,0,.56,.65,w,h-.47,.87);
    for(const s of [-1,1]) put(slate,f,s*(w/2-.28),.73,.64,.79,h-.32,1.15);
    badge(fid,f,0,1.25,23.93,5.5);
    // Solid inset behind the perforated attic; layered fascia returns on all sides.
    LMK.put(white,ext([safeInset(r,.35)],h-.17,h+2.47),fid);
    for(let i=0;i<4;i++) LMK.put(i===2?alu:white,ext([offR(r,.49+i*.25)],h-.12+i*.22,h+.10+i*.22),fid);
    LMK.put(white,ext([offR(r,.91)],h+2.12,h+2.81),fid);
    top(fid,roof(fid,r,h+2.81,alu,1.52));
  }
  function wing({fid,baseRing,ring},h,band=alu) {
    const r=baseRing||ring,put=emit(fid), floors=Math.max(3,Math.round((h-4.3)/3.58));
    const pitch=(h-4.28)/floors;
    LMK.put(stone,ext([r],-.15,.83),fid);
    LMK.put(glass,ext([safeInset(r,.61)],.83,h-.43),fid);
    for(let i=0;i<floors;i++) {
      const y=3.43+i*pitch;
      LMK.put(white,ext([r],y,y+1.37),fid);
      LMK.put(alu,ext([offR(r,.12)],y+.82,y+1.04),fid);
    }
    for(const e of edges(r,3)) {
      const n=Math.round(e.l/3.91),g=out(e);
      for(let i=0;i<=n;i++) {
        const u=(e.l-.84)*(i/n-.5);
        put(white,g,u,-.27,.68,(i===0||i===n) ? .87 : .56,h-1.12,1.06);
        if(i<n)put(metal,g,u+(e.l-.84)/n*.5,-.55,.73,.095,h-1.41,.18);
      }
    }
    LMK.put(band,ext([offR(r,.69)],h-.94,h-.16),fid);
    LMK.put(white,ext([offR(r,.72)],h-.16,h),fid);
    top(fid,roof(fid,r,h,alu,h>30?1.65:1.28));
  }
  function publicWalk() {
    // Follow the actual north edge of the public road (both atlas variants).
    // Stop at the existing sidewalk skirt, without covering the road or any
    // intersecting at-grade surface. No new routing / intersections.
    const rd=ctx.ROADS?.find(r=>r.r.id==='w382743656');
    if(!rd||!intel)return;
    const {pl,r}=rd;
    const section=x=>{
      for(let i=1;i<pl.p.length;i++) {
        const a=pl.p[i-1], b=pl.p[i];
        if(a[0]>x||b[0]<x||b[0]<=a[0])continue;
        const z=a[1]+(x-a[0])*(b[1]-a[1])/(b[0]-a[0]);
        return z-(r.w/2+2.10)*Math.hypot(b[0]-a[0],b[1]-a[1])/(b[0]-a[0]);
      }
      return null;
    };
    const z0=-1383.43;
    for(let x=-19;x<111;x+=2){
      const left=section(x),right=section(x+2);
      if(left==null||right==null||Math.min(left,right)<=z0)continue;
      const z1=Math.max(left,right);
      if(intel.findGroundRoadAtFootprint(x+1,(z0+z1)/2,1,0,1,(z1-z0)/2,.3,false))continue;
      const corners=[[x,z0],[x+2,z0],[x+2,right],[x,left]];
      LMK.put(brick,ext([corners],-.16,.157),-1);
      audit.walk.push(corners);
      if(x%12===5&&z1-z0>6.1)planter(frame(x+1,z0+1,0),0,0,2.8,1.17,.157);
    }
    // Groundcover and narrow crowns set back from the public pavement.
    const verge=frame(76,-1398,.027);
    for (const k of [-1,0,1]){
      tree(verge,k*12,-3.8);
      planter(verge,k*12,5.3,7.6,1.66);
    }
  }
  return {main,east,wing,publicWalk,audit};
}
