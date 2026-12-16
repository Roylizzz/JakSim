// Panin, Kav. 1 (not the Senayan City tower). Operator site plan, photographs,
// scope of the level counts and geometric inferences: docs/research/panin-senayan.md.
import { put3DText, measure3DText } from './text-3d.js';
import { strutBetween } from '../arch/tectonic-kernel.js';

// +V is always the face seen by an observer outside the building.
const face = (frame, x, z, ax, az) => frame(x,z,Math.atan2(az,ax));

function bankMark(ctx,m,fid,f,u,v,y,h,withName) {
  // The original Pusat badge is three lobes, NOT the triangular Senayan City logo.
  const {LMK,LK:{box,cyl}} = ctx;
  const put=(mat,g)=>LMK.put(mat,g,fid);
  put(m.white,box(f,u,v,y,h,.99*h,.19));
  for(const [a,b] of [[0,.69],[-.202,.375],[.202,.375]]){
    const [x,z]=f.P(u+a*h,v+.086);
    put(m.blue,cyl(0,0,0,.15,.188*h,.188*h,12).rotateX(Math.PI/2).rotateY(f.ry).translate(x,y+h*b,z));
  }
  if(withName){
    const [x,z]=f.P(u,v+.095);
    put3DText(LMK,m.ink,m.label,x,y+.043*h,z,...f.v,.115*h,.1,fid,.04,.045);
  }
}

function wordmark(ctx,m,fid,f,u,v,y,h){
  const track=.06, w=measure3DText('PANIN',h,track), w2=measure3DText('BANK',h,track);
  const start=u-(w+w2-.92*h)/2;
  bankMark(ctx,m,fid,f,start-.82*h,v-.045,y-.04*h,h*1.12,false);
  for (const [txt,c,dx] of [['PANIN',m.red,w/2],['BANK',m.blue,w+.08*h+w2/2]]){
    const [x,z]=f.P(start+dx,v);
    put3DText(ctx.LMK,c,txt,x,y,z,...f.v,h,.16,fid,track,.065);
  }
}

// Glass barrel vault spanning w674860972. Ribs, soffit and head beam are
// carried by the two outer posts and the outer jambs at the lobby, not mid-road.
export function senayanPorch(ctx,m,{fid}){
  const {LMK,LK:{box,frame}}=ctx;
  const f=face(frame,-2989.5,4868,7,-5),put=(mat,g)=>LMK.put(mat,g,fid);
  for (const u of [-4,4]){
    for(const v of [.8,10.95]) put(m.white,box(f,u,v,-.15,.56,5.95,.60));
    put(m.white,box(f,u,5.35,5.12,.58,.70,12.6));
  }
  put(m.white,box(f,0,11.41,4.64,8.63,1.22,.62));
  wordmark(ctx,m,fid,f,0,11.72,4.815,.84);
  const p=(i,v)=>f.P3(-4*Math.cos(i*Math.PI/12),v,5.80+3.32*Math.sin(i*Math.PI/12));
  for(let i=0;i<12;i++){
    const a=p(i,0),b=p(i+1,0);
    const w=Math.hypot(b[0]-a[0],b[2]-a[2]);
    const g=box(frame(0,0,0),0,0,-.06,Math.hypot(w,b[1]-a[1])+.025,.12,12.84);
    g.rotateZ(Math.atan2(b[1]-a[1],w)).rotateY(f.ry);
    const [x,,z]=p(i,5.11),[x2,,z2]=p(i+1,5.11);
    put(m.cyan,g.translate((x+x2)/2,(a[1]+b[1])/2,(z+z2)/2));
    for(const v of [0,3.7,7.5,11.43])put(m.rail,strutBetween(p(i,v),p(i+1,v),.18,.18));
  }
}

// A plain glass body recessed behind vertical blades. No opaque volume around
// the lobby: in the former model the entire ground-floor glass was inside one.
export function bankBuilding(ctx,m,{fid,ring},pusat){
  const {LMK,LK:{box,ext,frame,edges,safeInset,hollowParapet}}=ctx;
  const put=(mat,g)=>LMK.put(mat,g,fid);
  const h=pusat?49:31.5, head=pusat?44.95:29.2;
  put(m.stone,ext([ring],-.15,.53));
  put(m.shop,ext([safeInset(ring,.96)],.50,4.48));
  put(m.rail,ext([safeInset(ring,.14)],4.32,4.62));
  put(pusat?m.smoke:m.bronze,ext([safeInset(ring,.64)],4.57,h-.76));
  put(m.white,hollowParapet(ring,h-1.38,h,.03,.91));
  put(m.roof,ext([safeInset(ring,.79)],h-1.31,h-.84));
  put(m.white,ext([safeInset(ring,.05)],head,head+(pusat?1.03:1.31)));
  if (!pusat) put(m.white,ext([safeInset(ring,.12)],7.06,7.46));
  const base=pusat?6.7:4.53;
  for(const e of edges(ring,2)){
    const f=e.fr;
    const bladeCount=pusat?Math.max(1,Math.round(e.l/3.9)):Math.max(1,Math.round(e.l/7.95));
    const badge=pusat && e.l>19.9 && e.l<20.3 && e.n[1]>.96;
    const shortSide=!pusat && e.l>22 && e.l<28;
    for(let k=0;k<bladeCount;k++){
      const u=k*e.l/bladeCount, w=pusat?.45:(k===0?.95:.78);
      put(m.white,box(f,u,.26,base,w,h-base-.8,.98));
      if(pusat){
        put(m.rail,strutBetween(f.P3(u,-.53,4.27),f.P3(u,.24,6.86),w+.09,.96));
        put(m.white,box(f,u,-.02,-.15,.51,4.67,1.26));
      } else {
        put(m.white,box(f,u,.29,-.15,w+.05,4.70,1.28));
      }
      if(e.l/bladeCount>3.4){
        const div=pusat?2:4;
        for(let j=1;j<div;j++) put(m.rail,box(f,u+e.l/bladeCount*j/div,.54,4.62,.10,head-4.62,.23));
      }
    }
    if(badge){
      const ff=frame(...f.P(e.l/2,0),f.a+Math.PI);
      put(m.white,box(ff,0,.02,4.33,5.49,41.05,.82));
      bankMark(ctx,m,fid,ff,0,.49,39.88,4.4,true);
    }
    if(shortSide && e.n[1]<0){
      const ff=frame(...f.P(e.l/2,0),f.a+Math.PI);
      put(m.white,box(ff,0,.27,28.54,22.67,2.78,.55));
      wordmark(ctx,m,fid,ff,0,.545,28.89,1.87);
    }
  }

  // Door jambs meet the back edge of the porte-cochère. At Pusat the
  // forecourt road bends immediately outside the V: posts stop at the wall,
  // not across the drive. Senayan's columns are part of the roof owner.
  const door=pusat?face(frame,-3104.25,4930.25,4.5,.5):face(frame,-2989.5,4868,7,-5);
  for(const u of [-1.98,0,1.98])put(m.acp,box(door,u,-.45,.50,.135,3.41,1.18));
  put(m.acp,box(door,0,-.4,3.83,4.3,.33,1.29));
  put(m.paving,box(door,0,.04,-.15,4.38,.67,1.3));
  for(let i=0;i<3;i++)put(m.stone,box(door,0,.86+.32*i,-.15,4.01,.57-i*.09,.34));
  if(pusat){
    const f=face(frame,-3104.25,4930.25,4.5,.5);
    put(m.acp,box(f,0,7.63,4.30,13,.46,15.86));
    put(m.roof,box(f,0,7.63,4.73,12.32,.13,15.21));
    for (const u of [-5.45,5.45]){
      put(m.acp,box(f,u,8.27,3.97,.41,.43,14.4));
      put(m.rail,strutBetween(f.P3(u,5.66,7.35),f.P3(u,14.87,4.65),.145,.145));
    }
    // Operator's aerial shows a lateral utility strip, not a solar field.
    const utility=frame(-3119.25,4915.9,.218);
    airBank(ctx,m,fid,utility,h-.85,17.35,6.5,4);
    const well=frame(-3079.1,4913.95,-.447);
    put(m.acp,box(well,0,0,h-.86,26.5,.54,10));
    put(m.roof,box(well,0,0,h-.33,25.78,.17,9.22));
    const end=face(frame,-3054.25,4903,-9.5,-21);
    put(m.white,box(end,0,-.05,4.54,12.8,43.17,.89));
    bankMark(ctx,m,fid,end,-3.66,.47,42.07,3.4,false);
    for(const [i,s] of ['BANK','PANIN','PUSAT'].entries()){
      const [x,z]=end.P(1.6,.42);
      put3DText(LMK,m.blue,s,x,44.72-i*1.27,z,...end.v,1.05,.13,fid,.095,.07);
    }
  } else {
    // Elevator/service return on the Ratu Plaza side. Cooling plant follows
    // the return, not a pair of arbitrary rectangles on opposite roof ends.
    const f=face(frame,-2995.5,4830.5,8,11);
    put(m.white,box(f,0,3,-.15,13.48,h+2.14,6.12));
    airBank(ctx,m,fid,frame(-3006.65,4838.6,.94),h-.85,12.4,7.8,3);
    const parapet=face(frame,-2990.5,4868.75,21,-15.5);
    put(m.white,box(parapet,0,.12,28.55,25.9,2.88,.77));
    wordmark(ctx,m,fid,parapet,0,.505,28.94,1.89);
  }
}

function airBank({LMK,LK:{box,cyl}},m,fid,f,y,w,d,n){
  const put=(mat,g)=>LMK.put(mat,g,fid);
  put(m.stone,box(f,0,0,y,w,.34,d));
  for(const s of [-1,1]){
    put(m.acp,box(f,0,s*(d/2-.095),y+.26,w,1.57,.19));
    put(m.acp,box(f,s*(w/2-.095),0,y+.26,.19,1.55,d-.34));
  }
  for(let i=0;i<n;i++){
    const u=(i+.5-n/2)*(w-.9)/n;
    put(m.roof,box(f,u,0,y+.31,(w-2)/n,1.36,d-1.54));
    put(m.ink,cyl(...f.P(u,0),y+1.65,.17,1.36,1.36,12));
    put(m.acp,cyl(...f.P(u,0),y+1.80,.08,.27,.27,8));
  }
}

export function paninLobby(ctx,m,{fid,ring}){
  const {LMK,LK:{box,ext,safeInset,hollowParapet,edges}}=ctx;
  const put=(mat,g)=>LMK.put(mat,g,fid);
  put(m.stone,ext([ring],-.15,.53));
  put(m.shop,ext([safeInset(ring,.62)],.49,7.45));
  put(m.acp,hollowParapet(ring,6.79,8,0,.78));
  put(m.roof,ext([safeInset(ring,.64)],6.91,7.56));
  for(const e of edges(ring,8)){
    if(e.n[1]>.58) continue; // shared with the Pusat wings
    const n=Math.ceil(e.l/4.6);
    for(let i=0;i<=n;i++)put(m.acp,box(e.fr,i*e.l/n,.26,-.15,.46,7.25,.92));
    put(m.white,box(e.fr,e.l/2,-.74,3.55,e.l,.32,2.87));
  }
}

// Fore Coffee and the ATM service share the small island; do not close the
// drive through w674853243 with a solid "building=roof" replacement.
export function paninDriveThru(ctx,m,{fid,ring}){
  const {LMK,LK:{frame,box,ext,safeInset}}=ctx;
  const put=(mat,g)=>LMK.put(mat,g,fid), f=face(frame,-3022,4898.75,10,-7.5);
  put(m.white,ext([ring],4.14,4.67));
  put(m.roof,ext([safeInset(ring,.43)],4.65,4.8));
  put(m.paving,box(f,0,3.78,-.15,12,.41,3.81));
  put(m.shop,box(f,.54,3.8,.24,9.27,3.93,3.54));
  put(m.green,box(f,.54,2.01,3.03,9.63,.86,.185));
  put(m.acp,box(f,.54,2,.22,9.5,.63,.19));
  for (const u of [-5.57,5.56])for(const v of [-4.35,4.79])put(m.white,box(f,u,v,-.15,.36,4.4,.36));
  for(const u of [-3.93,-1.72,.17,2.16,4.95])put(m.acp,box(f,u,1.99,.42,.11,2.71,.13));
  const [x,z]=f.P(1.55,1.917);
  put3DText(LMK,m.white,'FORE',x,3.14,z,-f.v[0],-f.v[1],.62,.09,fid,.1,.044);
  const [a,b]=f.P(-4.72,1.82);
  put(m.blue,box(f,-4.72,2.02,.25,1.25,2.91,.65));
  put(m.ink,box(f,-4.72,1.69,1.06,.89,.72,.1));
  put3DText(LMK,m.white,'ATM',a-.16*f.v[0],2.60,b-.16*f.v[1],-f.v[0],-f.v[1],.34,.093,fid,.08,.046);
}

export function paninService(ctx,m,{fid,ring}){
  const {LMK,LK:{box,ext,safeInset,edges}}=ctx;
  const put=(mat,g)=>LMK.put(mat,g,fid);
  put(m.paving,ext([ring],-.15,.33));
  put(m.acp,ext([safeInset(ring,.53)],.32,4.57));
  for(const e of edges(ring,8)){
    put(m.rail,box(e.fr,e.l/2,.51,1.1,e.l*.71,2.33,.19));
    for(let k=0;k<6;k++)put(m.stone,box(e.fr,e.l/2,.37,1.21+k*.38,e.l*.72,.16,.22));
  }
  put(m.zinc,ext([ring],4.53,4.94));
}

// Overture + the operator resolve the two back-of-court hosts; the old
// commercial shells incorrectly showed a PV farm and open condenser deck.
export function paninCanteen(ctx,m,{fid}){
  const {LMK,LK:{frame,box,gable}}=ctx;
  const put=(mat,g)=>LMK.put(mat,g,fid);
  const f=face(frame,-3102,4860.75,27,-6);
  put(m.white,box(f,0,0,-.15,27.52,1.32,9.60));
  put(m.glass,box(f,0,0,1.12,26.51,4.84,8.46));
  put(m.white,box(f,0,0,2.27,27.27,1.88,9.32));
  for (const s of [-1,1]){
    put(m.white,box(f,0,4.64*s,5.54,27.25,.46,.5));
    for(let i=-2;i<=2;i++){
      put(m.white,box(f,i*6.6,s*4.39,.11,.4,5.88,1.09));
      put(m.green,box(f,i*6.6,s*4.951,1.02,.16,4.59,.08));
    }
    for(let j=0;j<12;j++)put(m.paving,box(f,s*14.15,4.39-j*.33,-.15,1.29,.37+j*.24,.35));
    put(m.green,strutBetween(f.P3(s*14.77,4.52,1.1),f.P3(s*14.77,.54,3.92),.10,.12));
  }
  put(m.white,box(f,0,0,5.89,28.88,.22,10.65));
  const top=gable(f,-13.55,13.55,4.61,6.25,7.25,.92);
  put(m.white,top.ends);put(m.zinc,top.roof);
}

export function paninMasjid(ctx,m,{fid}){
  const {LMK,LK:{frame,box,hip}}=ctx;
  const put=(mat,g)=>LMK.put(mat,g,fid);
  const f=face(frame,-3077.63,4847.57,13,-10.5);
  put(m.white,box(f,0,0,-.15,16.42,.63,13.95));
  put(m.glass,box(f,0,0,.42,15.5,6.32,12.9));
  put(m.white,box(f,0,0,3.28,16.5,.59,14.21));
  for(const s of [-1,1]){
    for(let i=-3;i<=3;i++){
      put(m.white,box(f,i*2.64,6.54*s,.25,.39,6.68,.84));
      put(m.green,box(f,i*2.64,s*6.98,.36,.23,6.48,.095));
    }
    put(m.white,box(f,0,s*7.69,3.19,17.3,.28,2.84));
    for(let j=-2;j<=2;j++)put(m.white,box(f,s*7.98,j*2.51,.25,1.12,6.68,.34));
  }
  for(const [w,d,y,t] of [[18.05,15.13,6.84,9.96],[10.5,7.86,10.76,12.72]]){
    put(m.white,box(f,0,0,y-.24,w,.28,d));
    put(m.tile,hip(f,-w/2,w/2,-d/2,d/2,y,t));
  }
  put(m.white,box(f,0,0,8.13,9.4,2.48,6.45));
  for(let i=-2;i<=2;i++)put(m.glass,box(f,i*1.62,3.24,9.39,.62,.91,.085));
  put(m.white,box(f,12.9,3.62,-.15,9.19,3.66,6.91));
  put(m.zinc,box(f,12.9,3.62,3.50,9.5,.27,7.27));
}

