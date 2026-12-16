import { computeWallAlignedOBB, distToRingBoundary, pointInRing } from '../arch/tectonic-kernel.js';
import { put3DText } from './text-3d.js';

export const BUDI_WINGS = ['w497570470', 'w497570471', 'w497570472', 'w497570473'];
export const CIDENG_ROW = ['w497570556', 'r9117637', 'w497570558', 'w497570567'];
export const BUDI_TREES = [
  [-1080,-304,'ketapang_tier',.78,.5,3],[-1063.5,-295,'ketapang_tier',.86,1.0,3],
  [-1050,-290,'trembesi',.78,.4,3],[-1037,-284,'ketapang_tier',.78,1.3,3],
  [-1031,-276,'ketapang_tier',.77,.7,3],[-1109,-182,'ketapang_tier',.8,1.8,3],
  [-1078,-176,'ketapang_tier',.86,.6,3],[-1062,-171,'trembesi',.78,1.1,3],
];
export const BUDI_APRONS = [
  [-1080,-304,4.2,2.6,.27],[-1063.5,-295,5.8,2.9,.27],[-1050,-290,6.5,2.55,.26],
  [-1037,-284,7.4,2.7,.28],[-1109,-182,3.6,2.2,.29],[-1078,-176,2.7,.95,.30],
];
const minRoofInset=.12;

// Trees remain in JakSim’s native vegetation/wind system. The paver borders
// separate them from the existing canal access and verge without a new gate,
// imaginary parking court or private through-route.
export function buildBudiCidengParcel(ctx,m){
  const {LK,LMK}=ctx;
  for(const [x,z,w,d,a] of BUDI_APRONS){
    const f=LK.frame(x,z,a);
    LMK.put(m.pave,LK.box(f,0,0,.045,w+.22,.12,d+.22),-1);
    LMK.put(m.green,LK.box(f,0,0,.14,w,.052,d),-1);
  }
  for (const t of BUDI_TREES) ctx.state.EXTRA_TREES.push(t);
}

// Everything unlabelled remains unlabelled. OSM supplies plan topology; Esri
// tiles and dated public frontages distinguish surface types and roof volumes.
export function createBudiCideng(ctx,m) {
  const {LK,LMK}=ctx, {ext,box,cyl,hip,gable,frame,edges,safeInset,tris}=LK;
  const make=(fid,ring)=>{
    const o=computeWallAlignedOBB(ring), f=frame(o.boxCx,o.boxCz,o.a);
    const put=(mat,g)=>LMK.put(mat,g,fid,{keepMacro:true});
    const b=(mat,fr,u,v,y,l,h,w)=>put(mat,box(fr,u,v,y,l,h,w));
    const plan=(u0,u1,v0,v1,fr=f)=>[fr.P(u0,v0),fr.P(u1,v0),fr.P(u1,v1),fr.P(u0,v1)];
    const inside=ps=>ps.every(([x,z])=>pointInRing(x,z,ring)&&distToRingBoundary(x,z,ring)>minRoofInset);
    const strip=(mat,u0,u1,v0,v1,y0,y1,fr=f)=>put(mat,ext([plan(u0,u1,v0,v1,fr)],y0,y1));
    function roof(mat,fr,u0,u1,v0,v1,y0,y1,hipped=true){
      if(!inside(plan(u0,u1,v0,v1,fr))) return false;
      if(hipped) put(mat,hip(fr,u0,u1,v0,v1,y0,y1));
      else {
        const {roof,ends}=gable(fr,u0,u1,v1,y0,y1,0);
        put(mat,roof);put(m.cream,ends);
      }
      return true;
    }
    const floor=(mat,by,top,inset=.35)=>put(mat,ext([safeInset(ring,inset)],by,top));
    function windows(h,levels,{size=3.5, accent=m.cream, stoneY=.64, gap=.56, main=false, cut}={}){
      // Derive each bay from its actual wall edge, leaving the portals and the
      // green wall panel as solid openings/fields rather than fake window bands.
      for(const e of edges(ring,4.4)) {
        const p=e.fr.P(e.l*.5,.25), s=pointInRing(...p,ring)?-1:1;
        const n=Math.max(1,Math.round(e.l/size)), step=e.l/n;
        for(let i=0;i<n;i++) for(let j=0;j<levels;j++) {
          const u=(i+.5)*step, w=Math.min(1.78,step*.56);
          const y=stoneY+(j+.48)*(h-stoneY-.22)/levels;
          const wh=Math.min(levels===1?1.56:1.38,(h-stoneY)/levels*.58);
          const [x,z]=e.fr.P(u,0), localV=(z-o.boxCz)*Math.cos(o.a)-(x-o.boxCx)*Math.sin(o.a);
          const localU=(x-o.boxCx)*Math.cos(o.a)+(z-o.boxCz)*Math.sin(o.a);
          if(cut?.(localU,localV,i,j)) continue;
          b(accent,e.fr,u,-s*gap,y-.12,w+.27,wh+.26,.15);
          b(m.glass,e.fr,u,-s*(gap-.092),y,w,wh,.07);
          if(main) b(m.mint,e.fr,u,-s*(gap-.27),y+wh,w+.36,.14,.47);
        }
      }
    }
    const surface=(mat,triangles)=>put(mat,tris(triangles));
    const quad=(mat,a,b,c,d)=>surface(mat,[a,b,c,a,c,d]);
    return {o,f,put,b,inside,plan,strip,roof,floor,windows,surface,quad};
  };

  function main({fid,ring}){
    const k=make(fid,ring),{f,b,roof,strip,windows,floor,quad}=k;
    floor(m.stone,-.10,.57);
    floor(m.cream,.57,18.95,.55);
    windows(18.15,6,{size:3.8,accent:m.mint,gap:.47,main:true,cut:(u,v)=>u>-24&&u<-12&&v<-11});
    // WNW lime stair-volume panel seen in provider frontage, not wrapping
    // the rest of the hospital in uniform turquoise glazing.
    strip(m.mint,-25.9,-10.4,-16.12,-13.95,.57,23.10);
    strip(m.cream,-25.65,-10.65,-14.18,1.04,18.93,20.53);
    strip(m.neutral,-25.66,-10.57,-14.24,1.07,20.53,20.71);
    const verts=[];
    for (let i=0;i<16;i++) {
      const h=u=>23.10+1.28*(1-((u+18.15)/8)**2);
      const u=-26.0+i*.98,next=u+.98;
      const a=f.P3(u,-16.50,h(u)), q=f.P3(next,-16.50,h(next));
      const c=f.P3(next,-10.55,h(next)), d=f.P3(u,-10.55,h(u));
      verts.push(a,q,c,a,c,d);
    }
    k.surface(m.olive,verts);
    const n=f.v.map(x=>-x),[x,z]=f.P(-18.1,-16.14);
    put3DText(LMK,m.letters,'BUDI KEMULIAAN',x,20.88,z,...n,.61,.09,fid,.08,.03);
    roof(m.olive,f,-26.05,26.17,1.98,16.32,18.92,20.45);
    // End piece attached to the green metal pitch. No invented rooftop pad
    // or repeated mechanical objects over inaccessible sloped roof.
    const south=f.P3(25.6,12.7,18.98);
    quad(m.neutral,south,f.P3(26.18,12.7,19.13),f.P3(26.18,15.4,19.13),f.P3(25.6,15.4,18.98));
  }

  function wing({fid,ring},type){
    const k=make(fid,ring),{f,b,plan,inside,roof,windows,floor}=k;
    const top=[7.7,5.65,7.1][type];
    floor(m.stone,-.09,.68);
    floor(m.cream,.68,top,.54);
    floor(m.mint,top-.20,top,.27);
    windows(top-.26,type===1?1:2,{size:3.9,accent:type===1?m.timber:m.mint,gap:.45,stoneY:.82,
      cut:(u,v)=>type===2&&v<-11&&u>-14&&u<-5});
    if(type<2){
      const fr=frame(...f.P(0,0),f.a+Math.PI/2);
      const [L,W]=type===0?[13.02,6.60]:[8.22,5.60];
      roof(type===0?m.clay:m.clayDark,fr,-L,L,-W,W,top,top+(type===0?3.1:2.54));
      return;
    }
    roof(m.clay,f,-23.75,7.61,-12.15,5.18,top,top+3.7);
    roof(m.clayDark,f,9.65,23.39,-5.56,11.95,top,top+2.75);
    // Street-facing historic entrance has its own lower gabled canopy.
    const porch=frame(...f.P(-9.0,-9.65),f.a-Math.PI/2);
    if(inside(plan(-2.40,2.40,-4.95,4.95,porch))){
      roof(m.clay,porch,-2.35,2.35,-4.9,4.9,4.25,6.25,false);
      b(m.pave,porch,.24,0,.085,4.1,.42,9.92);
      for(const v of [-4.05,4.05]){
        k.put(m.stone,cyl(...porch.P(2.03,v),.45,.46,.32,.31,8));
        k.put(m.mint,cyl(...porch.P(2.03,v),.91,3.35,.19,.22,10));
      }
      b(m.letters,porch,-1.42,0,.50,.12,2.5,3.32);
    }
  }

  function longClay({fid,ring}){
    const {f,floor,roof,windows}=make(fid,ring), rr=frame(...f.P(0,0),f.a+Math.PI/2);
    floor(m.stone,-.09,.56);floor(m.cream,.56,8.6,.54);
    floor(m.cream,8.28,8.60,.21);roof(m.clay,rr,-27.24,27.24,-6.71,6.71,8.6,11.36);
    windows(8.04,2,{size:3.65,gap:.45,accent:m.timber});
  }

  function courtyard({fid,rings,ring}){
    if(rings.length<2) return;
    const {f,put,floor,roof,b}=make(fid,ring), inner=rings[1];
    put(m.stone,ext(rings,-.09,.54));put(m.cream,ext(rings,.54,7.3));
    const band=safeInset(ring,.23), ih=[...inner].reverse();
    put(m.neutral,ext([band,ih],7.30,7.48));
    put(m.pave,ext([safeInset(inner,.28)],.06,.16));
    const fr=frame(...f.P(0,0),f.a+Math.PI/2);
    roof(m.charcoal,fr,-27.75,28.0,5.68,10.54,7.49,8.50);
    roof(m.charcoal,fr,-27.75,28.0,-10.58,-6.1,7.49,8.42);
    roof(m.charcoal,f,-5.9,5.5,-28.05,-17.1,7.49,9.02);
    roof(m.clayDark,f,-5.75,5.60,3.92,27.98,7.49,10.21);
    for(const s of [-1,1])for(let i=0;i<5;i++) {
      b(m.stone,f,s*10.83,-19+i*8.8,.43,.30,.46,.58);
      b(m.glass,f,s*10.88,-19+i*8.8,.92,.11,1.82,1.17);
      b(m.timber,f,s*10.88,-19+i*8.8,4.37,.11,1.70,1.27);
    }
  }

  function solarRoof({fid,ring}){
    const {f,put,floor,roof,windows,surface}=make(fid,ring);
    floor(m.stone,-.10,.60);floor(m.cream,.60,10.72,.52);
    windows(10.35,3,{size:3.82,gap:.44,accent:m.cream});
    floor(m.neutral,10.70,11.09,.22);
    put(m.cream,LK.hollowParapet(safeInset(ring,.28),11.08,11.68,0,.74));
    const fr=frame(...f.P(-0.7,.35),f.a+Math.PI/2);
    const u0=-20.5,u1=22.5,v0=-14.3,v1=14.3,y0=11.13,y1=16.92;
    if(roof(m.paleRoof,fr,u0,u1,v0,v1,y0,y1)){
      // Thin arrays conform to both trapezoidal hip slopes; one mesh, no
      // unsupported slabs or geometry intersecting the ridge/eaves.
      const y=(u,v)=>y0+(y1-y0)*Math.min((u-u0)/14.3,(u1-u)/14.3,1-Math.abs(v)/14.3);
      const panels=[];
      for (const s of [-1,1])for(let i=0;i<9;i++)for(let j=0;j<5;j++) {
        const u=-11.75+i*2.98,v=s*(3.15+j*1.82);
        const hipTrim=14.3-(Math.abs(v)-.74)+.08;
        const left=Math.max(u-1.39,u0+hipTrim),right=Math.min(u+1.39,u1-hipTrim);
        if(right-left<1.2)continue;
        const corner=(u,v)=>fr.P3(u,v,y(u,v)+.088);
        const a=corner(left,v-.74),b=corner(right,v-.74),c=corner(right,v+.74),d=corner(left,v+.74);
        panels.push(a,b,c,a,c,d);
      }
      surface(m.solar,panels);
    }
  }

  function insetRoof({fid,ring}){
    const {floor,put,windows}=make(fid,ring);
    floor(m.stone,-.09,.42);
    floor(m.cream,.42,17.57,.50);
    windows(17.22,4,{size:3.45,gap:.43,accent:m.cream});
    floor(m.charcoal,17.55,17.83,.40);
    const rr=safeInset(ring,.23);
    put(m.paleRoof,LK.hollowParapet(rr,17.75,19.08,0,.79));
  }

  return {main,wing,longClay,courtyard,solarRoof,insetRoof};
}

