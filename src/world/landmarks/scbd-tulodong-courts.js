import { PLINTH_EMBED_Y, strutBetween } from '../arch/tectonic-kernel.js';
import { submitScbdPlanting } from './scbd-planting-batch.js';

// Owning w498714770 deliberately bypasses generic fusion clipping, so the
// original polygon crosses the Atas carriageway in both fresh atlases.
function annexRoadSetback(ctx, ring) {
  const road=ctx.ROADS?.find(({r})=>r.id==='w651972556' && !r.y);
  const pts=road?.pl?.p?.length>1 ? road.pl.p : [[-2189.5,5138.5],[-2131.5,5152]];
  const cx=ring.reduce((a,p)=>a+p[0],0)/ring.length;
  const cz=ring.reduce((a,p)=>a+p[1],0)/ring.length;
  let best=null;
  for(let i=1;i<pts.length;i++){
    const a=pts[i-1],b=pts[i], dx=b[0]-a[0], dz=b[1]-a[1], l=Math.hypot(dx,dz);
    if(l<.1) continue;
    const t=Math.max(0,Math.min(1,((cx-a[0])*dx+(cz-a[1])*dz)/(l*l)));
    const d=Math.hypot(cx-a[0]-dx*t,cz-a[1]-dz*t);
    if(best && best.d<=d) continue;
    let nx=-dz/l,nz=dx/l;
    if(nx*(cx-a[0])+nz*(cz-a[1])<0){ nx=-nx;nz=-nz; }
    best={a,nx,nz,d};
  }
  if(!best) return [];
  const {a,nx,nz}=best, setback=(road?.r?.w ?? 5.5)*.5+1.03;
  const side=p=>nx*(p[0]-a[0])+nz*(p[1]-a[1])-setback;
  return ring.flatMap((b,i)=>{
    const a=ring[(i+ring.length-1)%ring.length], da=side(a),db=side(b);
    if((da<0)===(db<0)) return db<0?[]:[b];
    const t=da/(da-db), p=a.map((v,j)=>v+(b[j]-v)*t);
    return db<0?[p]:[p,b];
  });
}

// 2011/17 building:roof, levels and material records survive only in osm-fusion.
// Compact "dome" is a class default. See docs/research/scbd-tulodong-courts.md.
// +v is outdoors, +u runs left as viewed from within looking out towards Atas.
export function buildTulodongCourts(ctx, sites, m, group) {
  const { edges, frame, box, ext, tris, offR, safeInset } = ctx.LK;
  const shrubs = [];
  for (const [id, kind, peak] of sites) ctx.addDet(id, ({ fid, ring }) => {
    const put = (mat,g) => ctx.LMK.put(mat,g,fid);
    const plate = (mat,r,y0,y1) => put(mat,ext([r],y0,y1));
    const part = (mat,f,...dims) => put(mat,box(f,...dims));
    const towards = e => frame(...e.fr.P(e.l/2,0),e.fr.a+Math.PI);
    const north = r => edges(r).find(e => e.n[1]<-.88);
    const front = north(ring), f = towards(front), half = front.l/2;
    const beam = (mat,a,b,t=.10) => put(mat,strutBetween(a,b,t,t));
    const run = (n,fn) => { for(let i=0;i<n;i++) fn(i); };
    function windowBay(w,u,v,y,width,height,trim) {
      part(m.glass,w,u,v,y,width,height,.09);
      for(const dy of [0,height]) part(trim,w,u,v+.045,y+dy-.045,width+.16,.09,.16);
      for(const a of [-.5,0,.5]) part(trim,w,u+a*width,v+.051,y,.078,height,.10);
    }
    function bed(w,u,v,width) {
      part(m.stone,w,u,v,PLINTH_EMBED_Y,width,.55,.95);
      part(m.soil,w,u,v,.39,width-.15,.07,.8);
      const count=Math.floor(width/.6);
      run(count,i=>{
        const [x,z]=w.P(u+((i+.5)/count-.5)*(width-.15),v);
        shrubs.push([x,.46,z,w.a+i*.35,.66,.55+(i%3)*.08,.65,.24,.42,.15,
          i%4===1?'shrubPucuk':'shrub']);
      });
    }
    function courtTree(w,u,v,scale) {
      const [x,z]=w.P(u,v);
      m.tree(x,z,4,scale,.48,.08);
    }
    function fence(w,u,v,width) {
      part(m.stone,w,u,v,PLINTH_EMBED_Y,width,.55,.27);
      for(const sign of [-1,1]) {
        part(m.cream,w,u+sign*width/2,v,.37,.32,1.27,.34);
        part(m.stone,w,u+sign*width/2,v,1.62,.38,.075,.42);
      }
      part(m.dark,w,u,v,1.47,width,.09,.12);
      const n=Math.floor(width/.28);
      run(n,i=>part(m.dark,w,u+width*((i+.5)/n-.5),v,.4,.065,1.08,.08));
    }
    // A bearing at each corner, fall towards the gutter and a projecting fascia.
    function shade(w,u,width,v0,v1,y,mat) {
      const depth=v1-v0, fall=.34;
      const [cx,cz]=w.P(u,(v0+v1)/2);
      // A sheet with a real underside, not two coincident mirrored triangles.
      put(mat,box(frame(0,0,0),0,0,-.05,width,.10,Math.hypot(depth,fall))
        .rotateX(Math.atan2(fall,depth)).rotateY(w.ry).translate(cx,y-.17,cz));
      const ribs=Math.floor(width/.92);
      for(let i=1;i<ribs;i++) {
        const x=u+width*(i/ribs-.5);
        beam(mat,w.P3(x,v0,y+.058),w.P3(x,v1,y-fall+.058),.048);
      }
      part(m.dark,w,u,v1,y-.51,width,.18,.16);
      for(const sign of [-1,1]) {
        const x=u+sign*(width/2-.17);
        part(m.dark,w,x,v1-.13,.20,.16,y-.56,.16);
        beam(m.dark,w.P3(x,v0,y-.111),w.P3(x,v1,y-.451),.13);
      }
    }
    // Keep the longitudinal ridge and all four roof planes aligned to the actual
    // skewed outer walls. Convex footprint corners, not a rotated bounding box.
    function hipped(r,eave,tile) {
      const edge = north(r), j=r.indexOf(edge.a);
      const [a,b,c,d]=[0,1,2,3].map(i=>r[(i+j)%4]);
      const ridge=(s,t)=>[(s[0]+t[0])/2,peak-.097,(s[1]+t[1])/2];
      const p=ridge(a,b),q=ridge(c,d);
      const pitch=kind==='narrow' ? .24 : .44;
      const ratio = Math.min(.42,edge.l*pitch/Math.hypot(q[0]-p[0],q[2]-p[2]));
      const along = t => p.map((x,i)=>x+(q[i]-x)*t);
      const l=along(ratio),h=along(1-ratio);
      const [A,B,C,D]=[a,b,c,d].map(([x,z])=>[x,eave,z]);
      put(tile,tris([A,B,l, B,C,h,B,h,l, C,D,h, D,A,l,D,l,h]));
      beam(tile,l,h,.15);
      for (const [corner,point] of [[A,l],[B,l],[C,h],[D,h]]) beam(tile,corner,point,.115);
    }

    if (kind==='annex') {
      // Cut at the mapped carriageway boundary, retaining the oblique rear.
      const roof=annexRoadSetback(ctx,ring);
      if (roof.length<3) return;
      const wall=safeInset(roof,.23);
      plate(m.stone,roof,PLINTH_EMBED_Y,.22);
      plate(m.cream,wall,.21,peak-.24);
      plate(m.dark,roof,peak-.28,peak-.15);
      plate(m.light,roof,peak-.15,peak);
      const e=towards(north(wall));
      part(m.wood,e,1.68,.012,.22,1.27,2.23,.09);
      windowBay(e,-.86,.002,1.06,2.69,1.27,m.dark);
      run(4,i=>part(m.dark,e,-.86,.1,1.22+i*.28,2.78,.055,.13));
      return;
    }

    const prayer=kind==='hall';
    const eave=prayer?4.52:kind==='screen'?6.14:6.45;
    const projection=prayer?2.00:kind==='screen'?1.66:kind==='return'?1.34:.95;
    const wall=safeInset(ring,.44).map(p=>{
      const v=(p[0]-f.cx)*f.v[0]+(p[1]-f.cz)*f.v[1];
      return v>-.6 ? [p[0]-projection*f.v[0], p[1]-projection*f.v[1]] : p;
    });
    const finish=kind==='return'?m.light:m.cream;
    const soffit=safeInset(ring,.085);
    plate(m.stone,ring,PLINTH_EMBED_Y,.31);
    plate(finish,wall,.30,eave-.17);
    plate(m.wood,soffit,eave-.20,eave-.09);
    plate(finish,soffit,eave-.09,eave);
    hipped(soffit,eave,kind==='return'?m.dark:kind==='screen'?m.wood:kind==='narrow'?m.slate:m.tile);
    if(!prayer) plate(m.stone,offR(wall,.074),3.19,3.372);
    const door=prayer?2.66:kind==='screen'?-2.41:kind==='return'?1.98:-1.58;
    const inner=towards(north(wall));
    const doorW=prayer?2.46:1.49;
    part(m.wood,inner,door,.016,.31,doorW,2.46,.12);
    for(const delta of [-1,1]) {
      part(m.dark,inner,door+delta*doorW/2,.08,.31,.12,2.57,.18);
      part(m.glass,inner,door+delta*doorW/4,.095,.86,doorW*.35,1.61,.069);
    }
    for (const e of edges(wall)) {
      if(e.n[1]<-.88) continue;
      const side=towards(e), rear=e.n[1]>.88;
      const count=prayer?4:kind==='screen'&&rear?3:Math.floor(e.l/4.2);
      run(count,i=>{
        const x=((i+.5)/count-.5)*(e.l-1.2);
        windowBay(side,x,0,prayer ? .97 : 1.21,prayer?1.92:1.61,prayer?2.05:1.34,m.wood);
        if(prayer) part(m.dark,side,x,.06,3.47,1.83,.36,.13);
        else if(kind==='return') {
          windowBay(side,x,0,4.54,2.45,1.09,m.dark);
          part(m.light,side,x,.134,5.76,2.75,.12,.42);
        } else if(kind==='screen' && rear) {
          windowBay(side,x,0,4.09,1.55,1.47,m.dark);
          run(3,j=>part(m.wood,side,x,.12,4.94+j*.22,1.82,.08,.18));
        } else windowBay(side,x,0,4.24,1.87,1.45,m.dark);
      });
      if (rear) {
        part(m.dark,side,0,.23,eave-.215,e.l+.42,.132,.17);
        for(const sign of [-1,1])
          part(m.dark,side,sign*(e.l/2-.24),.151,.29,.11,eave-.42,.13);
      }
    }

    if(prayer) {
      // One hall and a recessed, open serambi. The small roof east of the
      // entry belongs to a separate atlas owner: never bridge over it.
      for(const u of [-4.42,-1.04,5.12]) windowBay(inner,u,0,.96,1.82,2.10,m.wood);
      for(const u of [-6.15,-2.5,.68,4.35,6.15]) {
        part(m.stone,f,u,-.52,.31,.5,.57,.53);
        part(m.cream,f,u,-.52,.875,.32,3.39,.34);
        part(m.wood,f,u,-.52,4.16,.57,.19,.52);
      }
      part(m.cream,f,0,-.52,3.78,13.12,.55,.33);
      run(39,i=>part(m.wood,f,-6.08+.32*i,-.34,3.85,.12,.37,.13));
      part(m.light,f,2.62,1.27,PLINTH_EMBED_Y,5.74,.38,2.6);
      shade(f,2.62,5.48,-.47,2.08,3.59,m.light);
      const west=edges(ring).find(e=>e.n[0]<-.88);
      const w=towards(west);
      // Shift north of the main side garden; retain a clear route to the bend.
      part(m.stone,w,-7.56,2.13,PLINTH_EMBED_Y,3.5,.40,4.32);
      part(m.light,w,-7.56,8.64,PLINTH_EMBED_Y,2.29,.36,8.76);
      // Return into the covered porch rather than dead-end at a side window.
      part(m.light,w,-10.41,-.12,PLINTH_EMBED_Y,2.28,.365,4.90);
      fence(w,.39,4.66,11.02);
      bed(w,-1.9,3.56,5.35);
      bed(w,3.65,3.56,3.21);
      courtTree(w,-.4,7.95,.82);
      return;
    }

    const left=kind==='return';
    const side=left?-1:1;
    const span=half*2-1.28;
    const depth=kind==='screen'?8.1:kind==='return'?8.35:10.85;
    windowBay(inner,side*1.56,0,.86,kind==='narrow'?2.7:3.58,1.77,m.dark);
    for(const s of [-1,1]) windowBay(inner,s*span*.231,0,3.96,span*.317,1.83,m.wood);
    for (const sign of [-1,1]) part(finish,f,sign*(span/2-.08),-.41,.31,.27,eave-.47,.31);
    part(finish,f,0,-projection/2-.25,3.15,span+.18,.24,projection+.42);
    if(kind==='screen') {
      run(14,i=>part(m.wood,f,-4.36+.258*i,-.37,3.39,.112,2.56,.22));
      part(m.cream,f,1.82,-.39,3.38,5.63,.83,.18);
      part(m.wood,f,1.82,-.39,4.21,5.67,.088,.24);
    } else if(left) {
      part(m.dark,f,0,-.32,4.29,span,.10,.105);
      run(27,i=>part(m.wood,f,span*(i/26-.5),-.32,3.39,.079,.9,.092));
    } else {
      part(m.cream,f,0,-.33,3.38,span,.72,.25);
      part(m.wood,f,0,-.33,4.10,span,.086,.33);
    }
    const walk=left?2.08:-1.76;
    part(m.stone,f,walk,depth/2,PLINTH_EMBED_Y,3.86,.38,depth);
    part(m.light,f,walk,1.01,.22,3.86,.065,2.02);
    shade(f,walk,3.93,-.32,kind==='narrow'?3.32:4.24,3.10,left?m.dark:m.light);
    const yard=side*(half*.495), yardW=half-.99;
    fence(f,yard,depth-.36,yardW);
    bed(f,yard,depth-1.24,yardW-.19);
    part(m.stone,f,walk-side*1.82,depth-.35,PLINTH_EMBED_Y,.29,1.68,.35);
    const garden=side*(half-.62);
    part(m.stone,f,garden,depth/2-.25,PLINTH_EMBED_Y,.23,.78,depth-.5);
    if(kind!=='return') courtTree(f,yard,3.54,.64);
  });
  submitScbdPlanting(ctx,group,shrubs);
}
