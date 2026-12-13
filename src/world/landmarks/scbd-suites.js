// Lot 23B is independent of the three Capital Residence towers on Lot 24.
// Artha Graha Network assigns the parcel; Knight Frank/KF Map's street photo
// shows white vertical piers, greenish glazing, recessed exterior loggias,
// low retaining wall, and a shallow supported entrance canopy.
import { PLINTH_EMBED_Y, pointInRing } from '../arch/tectonic-kernel.js';

export const SUITES_ID='w189016559';
export const SUITES_HEIGHT=103;
const COURT={x:-1718.7,z:4607, w:17.1,d:15.2};
const ENTRY={x:-1719.75,z:4649.22};
export function createScbdSuites(ctx,m) {
  const {box,ext,frame,hollowParapet,safeInset,rect,edges}=ctx.LK;
  return ({fid,ring}) => {
    const put=(mat,g)=>ctx.LMK.put(mat,g,fid);
    const B=(mat,f,...args)=>put(mat,box(f,...args));
    const slab=(mat,r,a,b)=>put(mat,ext([r],a,b));
    const roof=93.8;
    slab(m.stone,ring,PLINTH_EMBED_Y,.30);
    slab(m.glass,safeInset(ring,1.10),.30,roof-.4);
    // A light concrete perimeter with inhabitable/not painted-on openings.
    // Each terrace slab supports guards at its outer edge and recesses
    // glazing near the core, without filling the space in front of it.
    for(const e of edges(ring,.75)) {
      const a=e.fr.P(e.l/2,.15),outward=!pointInRing(...a,ring);
      const mid=e.fr.P(e.l/2,0);
      const f=frame(...mid,e.fr.a+(outward?0:Math.PI));
      const major=e.l>=7;
      if(!major) {
        B(m.trim,f,0,-.57,.27,Math.max(.27,e.l-.1),roof-.3,1.45);
        continue;
      }
      const count=e.l>=11?3:2, bay=e.l/count;
      B(m.shadow,f,0,-1.18,.29,e.l-.13,roof-1,.20);
      for(let i=0;i<=count;i++) {
        B(m.trim,f,-e.l/2+i*bay,-.42,.29,.50,roof-.32,1.15);
      }
      for(let story=1;story<29;story++) {
        const y=2.15+story*3.17;
        B(m.trim,f,0,-.62,y,e.l-.11,.24,1.45);
        for(let i=0;i<count;i++) {
          const u=-e.l/2+(i+.5)*bay;
          const recess=(i===0||i===count-1) && story>2 && (Math.abs(f.v[1])>.9 || story>16);
          if (recess) {
            B(m.glass,f,u,-.04,y+.24,bay-.63,.95,.095);
            B(m.metal,f,u,-.02,y+1.14,bay-.57,.078,.10);
          } else {
            B(m.glass,f,u,-.39,y+.24,bay-.63,2.28,.11);
            B(m.metal,f,u,-.32,y+.23,.086,2.31,.10);
          }
        }
      }
    }
    // A shallow stepped crown follows the indented ring, but breaks into
    // an angled open lantern on the roof, unlike the square Capital roofs.
    slab(m.stone,safeInset(ring,.4),roof-.4,roof);
    for(const [inset,a,b] of [[.58,roof,95.5],[2,95.5,96.95],[3.7,96.95,98.15]]) {
      const r=safeInset(ring,inset);
      put(m.trim,hollowParapet(r,a,b,0,.38));
      slab(m.roof,safeInset(r,.49),a-.1,a+.16);
    }
    const cap=frame(-1719.7,4633.2,Math.PI/4);
    const well=rect(cap,-4.5,4.5,-4.5,4.5);
    put(m.trim,hollowParapet(well,98.0,99.47,0,.38));
    for(const x of [-4.1,4.1]) for(const z of [-4.1,4.1]) B(m.trim,cap,x,z,98.4,.42,4.6,.42);
    for(const t of [-4.1,4.1]) {
      B(m.trim,cap,0,t,102.73,8.64,.27,.36);
      B(m.trim,cap,t,0,102.73,.36,.27,8.64);
    }
    B(m.roof,cap,0,0,98.04,6.55,.32,6.55);

    // South vestibule, shares a soffit with the pre-existing through layby.
    // No barrier or landscaping crosses the mapped lane at z=4655.
    const f=frame(ENTRY.x,ENTRY.z,0);
    B(m.stone,f,0,0,PLINTH_EMBED_Y,8.4,.43,5.20);
    B(m.shadow,f,0,-.65,.28,7.95,4.01,.20);
    for (const x of [-2.14,2.14]) {
      B(m.glass,f,x,-.54,.30,3.45,3.42,.21);
      for(const u of [-1.64,0,1.64]) B(m.metal,f,x+u,-.39,.3,.087,3.48,.125);
    }
    B(m.roof,f,0,-.20,3.86,8.25,.39,5.20);
    B(m.trim,f,0,2.31,4.14,8.25,.24,.28);
    for(const u of [-3.56,3.56]) B(m.trim,f,u,1.85,.28,.34,3.64,.35);

    // Private, north-side pool and compact paved terrace. The residence and
    // mere presence of a pool are sourced; its exact apron dimensions are not.
    const c=frame(COURT.x,COURT.z,0), outer=rect(c,-8.55,8.55,-7.60,7.60);
    const coping=rect(c,-6.31,5.15,-5.51,5.28);
    const basin=rect(c,-5.94,4.78,-5.16,4.94);
    put(m.stone,ext([outer,coping],PLINTH_EMBED_Y,.59));
    put(m.trim,ext([coping,basin],PLINTH_EMBED_Y,.57));
    slab(m.water,basin,.35,.45);
    for(const z of [-4.2,.25,4.65]) {
      B(m.stone,c,6.86,z,.59,.92,.47,.80);
      B(m.soil,c,6.86,z,.99,.72,.055,.60);
    }
    B(m.metal,c,0,-7.49,.59,16.4,.88,.10);
    const rows=[-4.2,.25,4.65].map((z,i)=>[COURT.x+6.86,1.05,COURT.z+z,i,.41,.49,.45,.15,.32,.22,'shrubPucuk']);
    if(ctx.streetStreamer?.enqueueShrubs) ctx.streetStreamer.enqueueShrubs('scbd-suites-court',rows);
    else (globalThis.__EXTRA_SHRUBS ||= []).push(...rows);
  };
}
