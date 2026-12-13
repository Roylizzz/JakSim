import * as THREE from 'three';
import { PLINTH_EMBED_Y, strutBetween } from '../arch/tectonic-kernel.js';
import { put3DText } from './text-3d.js';

/* Jalan Tulodong Atas / Bawah: paired sides of the Northway junction.
 * See docs/research/scbd-tulodong-edge.md for evidence and uncertainties.
 * Work in road-facing wall coordinates, not the generic long side of an
 * oriented box. Atlas rings rotate their start vertex between worlds. */
export function buildTulodongEdge(ctx, sites, m) {
  const { edges, frame, box, cyl, ext, tris, safeInset, hollowParapet, polyLimasan }=ctx.LK;
  const rows=[];
  function facing(r, nx, nz) {
    const score=e=>e.n[0]*nx+e.n[1]*nz;
    const hit=edges(r,3).filter(e=>score(e)>.975).sort((a,b)=>score(b)-score(a))[0];
    if (!hit) throw new Error('Tulodong frontage absent '+nx+','+nz);
    return { ...frame(...hit.fr.P(hit.l/2,0),hit.fr.a+Math.PI), width:hit.l };
  }
  // Redraw just the conflicting wall, never mutate the OSM contour.
  function retract(r, nx, nz, setback) {
    const wall=facing(r,nx,nz);
    return r.map(([x,z])=>Math.abs((x-wall.cx)*wall.v[0]+(z-wall.cz)*wall.v[1])<.02
      ? [x-wall.v[0]*setback,z-wall.v[1]*setback]:[x,z]);
  }
  for (const [id,kind,top] of sites) ctx.addDet(id,({ring:raw,fid})=>{
    // The northeast corner of the two-storey return touches its neighbour.
    const ring=kind==='atas-east'?retract(raw,.86,.51,.54):raw;
    const put=(mat,g)=>ctx.LMK.put(mat,g,fid);
    const part=(mat,f,...args)=>put(mat,box(f,...args));
    const floor=(mat,r,y,high)=>put(mat,ext([r],y,high));
    const strut=(mat,f,a,b,t)=>put(mat,strutBetween(f.P3(...a),f.P3(...b),t,t));
    const mark=(f,text,u,v,y,h,mat)=>{
      const [x,z]=f.P(u,v);
      put3DText(ctx.LMK,mat,text,x,y,z,...f.v,h,.078,fid,.11,.036);
    };
    const line=(n,fn)=>{for(let i=0;i<n;i++)fn(i);};
    const planter=(f,u,v,y,width)=>{
      part(m.stone,f,u,v,y,width,.39,.72);
      part(m.soil,f,u,v,y+.37,width-.11,.08,.61);
      const n=Math.floor(width/.57);
      line(n,i=>{
        const [x,z]=f.P(u+((i+.5)/n-.5)*width,v);
        rows.push([x,y+.44,z,f.a+.42*i,.60,.51+(i%3)*.08,.57,.22,.43,.14,
          i%3===0?'shrubPucuk':'shrub']);
      });
    };
    const gate=(f,u,v,width,h=1.45)=>{
      for(const y of [.34,h-.06]) part(m.dark,f,u,v,y,width,.08,.11);
      const n=Math.ceil(width/.185);
      line(n,i=>part(m.dark,f,u+((i+.5)/n-.5)*width,v,.28,.066,h-.23,.083));
      for(const s of [-1,1]) {
        part(m.stone,f,u+s*width/2,v,.21,.27,h,.34);
        part(m.cream,f,u+s*width/2,v,.19+h,.33,.095,.4);
      }
    };
    const lights=(f,u,v,y,w,h,mat=m.cream)=>{
      part(m.glass,f,u,v,y,w,h,.105);
      for(const dy of [0,h]) part(mat,f,u,v+.061,y+dy-.05,w+.12,.11,.16);
      const n=Math.ceil(w/1.36);
      line(n+1,i=>part(mat,f,u+(i/n-.5)*w,v+.073,y,.086,h,.107));
    };
    const apron=(f,u,w,d,y=.25)=>part(m.concrete,f,u,d/2,PLINTH_EMBED_Y,w,y-PLINTH_EMBED_Y,d);
    function ramp(f,u,v,d,w,upper,lower) {
      const z=v+d;
      const a=f.P3(u-w/2,v,upper), b=f.P3(u+w/2,v,upper);
      const c=f.P3(u+w/2,z,lower), e=f.P3(u-w/2,z,lower);
      const l=f.P3(u-w/2,v,lower), r=f.P3(u+w/2,v,lower);
      put(m.stone,tris([a,b,c,a,c,e,a,e,l,b,r,c],true));
    }
    function house(r,f,eave,mat) {
      floor(m.stone,r,PLINTH_EMBED_Y,.32);
      floor(mat,safeInset(r,.33),.31,eave-.12);
      floor(m.trim,r,eave-.19,eave);
      const two=eave>5.4;
      if(two) floor(m.cream,safeInset(r,.17),3.22,3.49);
      for(const e of edges(r,5.05)){
        const side=frame(...e.fr.P(e.l/2,0),e.fr.a+Math.PI);
        if(Math.abs(f.cx-side.cx)+Math.abs(f.cz-side.cz)<.05) continue;
        const count=Math.max(1,Math.floor(e.l/5.1));
        line(count,i=>{
          const u=((i+.5)/count-.5)*(e.l-1.32);
          lights(side,u,-.321,1.11,1.73,1.38,m.dark);
          if(two) lights(side,u,-.321,4.03,1.99,1.31,m.dark);
        });
      }
    }
    const hip=(r,eave,mat,inset)=>put(mat,polyLimasan(r,eave,top-eave-.04,0,inset,3));
    function canopy(f,u,y,width,depth,mat){
      const fall=.13*depth;
      const g=new THREE.BoxGeometry(width,.13,Math.hypot(depth+.4,fall))
        .rotateX(Math.atan2(fall,depth+.4)).translate(u,y-fall/2,(depth-.4)/2)
        .rotateY(f.ry).translate(f.cx,0,f.cz);
      put(mat,g);
      part(m.dark,f,u,depth,y-fall-.15,width,.17,.13);
      for(const s of [-1,1]){
        const pos=u+s*(width*.5-.24);
        part(m.dark,f,pos,depth-.13,.24,.115,y-fall-.29,.115);
        strut(m.dark,f,[pos,depth-.13,y-fall-.68],[pos,depth-.77,y-fall-.05],.085);
      }
    }

    if (kind==='tenun') {
      // The photo shows a ribbed, charcoal-painted double-pitch hut,
      // stepped timber deck, sliding glazed door and a steel-framed bench.
      const f=facing(ring,-.55,.83), w=f.width, eave=3.04;
      floor(m.stone,ring,PLINTH_EMBED_Y,.48);
      floor(m.dark,safeInset(ring,.15),.47,eave);
      for(const e of edges(ring,8)){
        const side=frame(...e.fr.P(e.l/2,0),e.fr.a+Math.PI);
        line(24,i=>part(m.charcoal,side,(i-11.5)*.373,-.126,.5,.069,eave-.52,.14));
      }
      const [a,b,c,d]=[[-w/2,0],[w/2,0],[w/2,-9.43],[-w/2,-9.43]].map(p=>f.P3(...p,eave));
      const e=f.P3(0,0,top-.09), h=f.P3(0,-9.43,top-.09);
      put(m.charcoal,tris([a,b,e,c,d,h],true));
      put(m.dark,tris([a,e,h,a,h,d,e,b,c,e,c,h]));
      for (const s of [-1,1]){
        const side=s*(w*.5+.15);
        strut(m.dark,f,[side,.22,eave-.02],[0,.22,top-.105],.15);
        strut(m.dark,f,[side,.22,eave-.02],[side,-9.43,eave-.02],.12);
        line(8,i=>{
          const u=s*(i+.48)*.305;
          strut(m.charcoal,f,[u,.04,top-.076-Math.abs(u)*(top-.09-eave)*2/w],
            [u,-9.43,top-.076-Math.abs(u)*(top-.09-eave)*2/w],.045);
        });
      }
      lights(f,-.07,-.095,.51,4.42,2.29,m.charcoal);
      part(m.teak,f,.74,.011,1.23,.073,.57,.08);
      part(m.charcoal,f,0,.02,2.84,5.3,.26,.22);
      mark(f,'TENUN',0,.02,3.13,.36,m.cream);
      apron(f,0,5.24,2.96,.21);
      part(m.teak,f,0,.91,.18,5.19,.31,1.84);
      part(m.wood,f,.7,2.09,.21,2.96,.14,.56);
      for(const s of [-1,1]) part(m.dark,f,-1.27+s*.67,1.03,.48,.087,.4,.44);
      part(m.teak,f,-1.27,1.03,.85,1.72,.09,.45);
      for(const s of [-1,1]) {
        put(m.concrete,cyl(...f.P(s*2.22,1.37),.48,.49,.19,.265,9));
        const [x,z]=f.P(s*2.22,1.37);
        rows.push([x,.96,z,s*.88,.7,.83,.7,.23,.48,.2,'shrubPalm']);
      }
      return;
    }

    if(kind==='d1') {
      // Several doors share No. D1. Do not put a bar logo across a
      // restaurant roof: the discreet side entrance has no public fascia.
      const f=facing(ring,.51,.86), door=facing(ring,.62,.78);
      const eave=5.04;
      floor(m.stone,ring,PLINTH_EMBED_Y,.37);
      floor(m.brick,safeInset(ring,.7),.36,eave);
      floor(m.wood,ring,eave-.29,eave);
      hip(ring,eave,m.tile,8.25);
      for(const wall of edges(ring,5)) {
        const side=frame(...wall.fr.P(wall.l/2,0),wall.fr.a+Math.PI);
        const n=Math.ceil(wall.l/3.4);
        line(n,i=>part(m.wood,side,((i+.5)/n-.5)*(wall.l-.36),-.45,.36,.29,eave-.59,.6));
        if(wall.n[1]<0){
          line(n,i=>lights(side,((i+.5)/n-.5)*(wall.l-.36),-.67,1.42,1.47,1.54,m.wood));
        }
      }
      // Shelter below the main eave, deep returns and the large timber door.
      apron(f,0,11.25,3.05);
      canopy(f,0,4.14,11.12,1.88,m.tile);
      part(m.wood,f,0,-.46,.35,3.51,3.32,.55);
      for(const s of [-1,1]){
        part(m.teak,f,.76*s,-.16,.38,1.49,2.98,.13);
        part(m.gold,f,.18*s,-.026,1.26,.059,.87,.102);
        lights(f,s*3.82,-.6,.8,2.74,2.36,m.wood);
        planter(f,s*3.78,.85,.25,2.49);
      }
      // Short bead strings below the rust-coloured portico.
      line(16,i=>part(m.gold,f,(i-7.5)*.62,1.92,3.34-(i%3)*.045,.044,.32+(i%3)*.045,.061));
      ramp(f,0,.03,1.61,3.29,.39,.253);
      part(m.wood,door,0,-.37,.34,1.74,2.76,.74);
      part(m.dark,door,0,-.022,.4,1.21,2.36,.15);
      part(m.gold,door,.41,.08,1.35,.05,.36,.12);
      part(m.slate,door,0,.42,3.1,2.49,.17,1.89);
      apron(door,0,4.75,1.94,.244);
      return;
    }
    if(kind==='d1-entry') {
      const f=facing(ring,-.49,.87);
      floor(m.stone,ring,PLINTH_EMBED_Y,.31);
      floor(m.cream,safeInset(ring,.23),.3,3.06);
      lights(f,-.02,-.11,.34,4.33,2.5,m.trim);
      floor(m.cream,ring,2.99,3.21);
      const far=facing(ring,.55,-.83);
      const h=top-.076;
      const [a,b,c,d]=[f.P3(-f.width/2,0,3.2),f.P3(f.width/2,0,3.2),
        far.P3(-far.width/2,0,h),far.P3(far.width/2,0,h)];
      const aa=[c[0],3.2,c[2]],bb=[d[0],3.2,d[2]];
      put(m.cream,tris([a,bb,d,b,c,aa,c,d,aa,d,bb,aa],true));
      put(m.silver,tris([a,b,c,a,c,d]));
      strut(m.trim,far,[-far.width/2,0,h],[far.width/2,0,h],.105);
      apron(f,0,5.05,3.8);
      for(const s of [-1,1]){
        part(m.dark,f,s*1.32,3.1,.248,1.48,.024,.36);
        line(10,i=>part(m.silver,f,s*1.32+(i-4.5)*.138,3.1,.265,.048,.022,.365));
      }
      // Shared D1 marker on independent supports. This is the street-view
      // sign, not a claim about which tenant occupies each pavilion.
      for(const s of [-1,1]) part(m.charcoal,f,-.87+s*1.17,1.59,.24,.091,2.16,.118);
      for(const y of [1.16,1.83]) part(m.cream,f,-.87,1.63,y,2.71,.55,.095);
      mark(f,'LAN NA THAI',-.87,1.68,1.96,.242,m.brick);
      mark(f,'D1',-.87,1.68,1.29,.25,m.wood);
      planter(f,1.63,1.09,.25,1.48);
      return;
    }
    if(kind==='fork') {
      // The raw north edge is 1.61 m inside w28132497. Keep the rear
      // party wall fixed, drawing the opening back behind the bend.
      const r=retract(ring,.07,-1,2.74), f=facing(r,.07,-1);
      house(r,f,2.94,m.cream);
      hip(r,2.94,m.tile,1.94);
      lights(f,-1.75,-.3,.72,2.3,1.62,m.dark);
      part(m.wood,f,1.53,-.245,.31,1.58,2.35,.29);
      part(m.dark,f,1.54,-.07,2.6,2.41,.17,.65);
      part(m.stone,f,1.54,.16,PLINTH_EMBED_Y,2.03,.44,.46);
      return;
    }
    if(kind==='bawah' || kind==='house') {
      // The smaller house has its back against the w981177509 service
      // access. Give back 1.16 m there, not at the driveway on the east.
      const small=kind==='house';
      const r=small?retract(ring,-.96,-.29,1.16):ring;
      const f=small?facing(r,.96,.29):facing(r,.91,.42);
      const eave=small?3.72:5.84;
      house(r,f,eave,small?m.trim:m.cream);
      hip(r,eave,small?m.tile:m.slate,small?4.5:6.45);
      const entry=small?-1.4:.8;
      part(m.wood,f,entry,-.19,.31,1.77,2.57,.32);
      part(m.teak,f,entry,-.03,.33,1.51,2.42,.105);
      lights(f,entry+(small?3.53:-4.37),-.29,.91,small?2.84:4.71,1.85,m.charcoal);
      if(!small) {
        lights(f,.14,-.3,3.79,11.84,1.57,m.charcoal);
        line(12,i=>part(m.wood,f,3.27+i*.241,-.04,3.54,.085,2.14,.29));
      }
      const depth=small?6.58:5.19;
      apron(f,0,f.width-.35,depth);
      canopy(f,entry,3.18,small?4.82:6.48,small?3.28:2.57,small?m.slate:m.wood);
      ramp(f,entry,.02,1.4,2.1,.35,.252);
      const w=f.width-.51, left=small?1.44:5.75;
      gate(f,(left-w)/2,depth-.28,left);
      gate(f,(left+4)/2,depth-.28,w-left-4);
      // Retain an uninterrupted four-metre vehicle opening. No parking
      // bay when the remaining space is too short to hold a parked car.
      const size=small?3.3:4.2;
      planter(f,w/2-size/2-.08,depth-1.27,.25,size);
      for(const s of [-1,1]){
        const v=depth*.5;
        const side=frame(...f.P(s*(w/2-.035),v),f.a+Math.PI/2);
        part(m.cream,side,0,0,.22,depth,.95,.16);
        part(m.stone,side,0,0,1.15,depth,.09,.205);
      }
      return;
    }

    // The front of the Atas row faces north-east, away from the Senopati
    // restaurant frontage on the next street. Leave the public walk free.
    const f=facing(ring,.53,-.85);
    if(kind==='vendor') {
      const eave=3.84;
      house(ring,f,eave,m.cream);
      hip(ring,eave,m.slate,5.8);
      apron(f,0,12.72,2.65);
      lights(f,2.01,-.267,.44,6.17,2.28,m.wood);
      canopy(f,1.84,3.14,7.85,1.94,m.tan);
      // Small mobile street counter, framed glass case, handles, wheels
      // and hinged service ledge. No roof sign inferred from a place pin.
      const u=3.49, v=1.18;
      for(const s of [-1,1]){
        const [x,z]=f.P(u+s*.63,v);
        put(m.charcoal,new THREE.CylinderGeometry(.218,.218,.58,10)
          .rotateX(Math.PI/2).rotateY(f.ry).translate(x,.47,z));
      }
      part(m.teak,f,u,v,.56,2.03,.56,.77);
      part(m.silver,f,u,v+.21,1.09,2.14,.085,1.25);
      part(m.glass,f,u,v,1.17,1.94,.53,.63);
      for(const s of [-1,1]) for(const t of [-1,1])
        part(m.wood,f,u+s*.964,v+t*.33,1.13,.059,.62,.07);
      part(m.wood,f,u,v,1.7,2.16,.095,.84);
      gate(f,-4.06,.15,4.21);
      planter(f,-4.13,1.49,.25,3.28);
      return;
    }
    const west=kind==='atas-west';
    if(!west && kind!=='atas-east') throw new Error('Unknown Tulodong host: '+id);
    const eave=west?5.85:5.98;
    house(ring,f,eave,west?m.cream:m.concrete);
    if(west) hip(ring,eave,m.tile,3.94);
    else {
      floor(m.slate,ring,eave,top-.62);
      put(m.trim,hollowParapet(ring,top-.62,top,0,.27));
    }
    lights(f,west?1.15:-1.18,-.29,.56,4.06,2.18,m.wood);
    lights(f,0,-.29,3.92,6.44,1.5,m.dark);
    const d=west?4.11:3.63;
    apron(f,0,8.96,d);
    const side=west?1:-1;
    canopy(f,.92*side,3.18,6.45,d-.61,west?m.tile:m.slate);
    gate(f,2.63*side,d-.31,3.41,1.7);
    part(m.stone,f,-3.94*side,d-.29,.23,.8,1.69,.35);
    planter(f,2.4*side,d-1.28,.25,2.63);
    if(west) {
      // Bike-sized strips beneath the canopy, never an invented car bay.
      for(const u of [-2.19,-1.22,-.25]) part(m.trim,f,u,1.71,.248,.056,.025,2.22);
    } else {
      line(13,i=>part(m.teak,f,.84+.22*i,-.086,3.6,.095,2.3,.25));
    }
  });
  if(rows.length) ctx.streetStreamer?.enqueueShrubs?.('scbd-tulodong-atas-bawah',rows);
}
