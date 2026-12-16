import * as THREE from 'three';
import { safeInset, PLINTH_EMBED_Y, pointInRing, ringSignedArea } from '../arch/tectonic-kernel.js';

function kit(ctx,fid) {
  const lk=ctx.LK;
  const put=(mat,g)=>ctx.LMK.put(mat,g,fid);
  return {lk,put,slab:(mat,ring,b,t)=>put(mat,lk.ext([ring],b,t)),
    rect:(mat,f,u,v,y,w,h,d)=>put(mat,lk.box(f,u,v,y,w,h,d)),
    cyl:(mat,x,z,y,h,r0,r1,n=18)=>put(mat,lk.cyl(x,z,y,h,r0,r1,n)),
    update:(top)=>{if(ctx.FT?.[fid])ctx.FT[fid].top=top;}};
}

export function buildBiNorthWing(ctx,{fid,ring},m,isD) {
  const {lk,put,slab,rect,update}=kit(ctx,fid);
  if(ringSignedArea(ring)<0)ring=[...ring].reverse();
  // Canonical OSM has extra survey vertices dividing otherwise straight
  // edges. Remove only the measured near-collinear subdivisions before
  // insetting the short chamfered corners.
  const outline=ring.filter((p,i)=>{
    const a=ring[(i+ring.length-1)%ring.length],b=ring[(i+1)%ring.length];
    const dx=b[0]-a[0],dz=b[1]-a[1];
    const t=((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1);
    return t<=0||t>=1||Math.abs((p[0]-a[0])*dz-(p[1]-a[1])*dx)>.30*Math.hypot(dx,dz);
  });
  const body=safeInset(outline,.21)??safeInset(ring,.21),core=safeInset(outline,.65)??safeInset(ring,.65);
  if(!body||!core)return;
  const gardenEdge=lk.edges(body,52).reduce((a,b)=>!a||b.l>a.l?b:a,null);
  const foot=gardenEdge?lk.rect(gardenEdge.fr,1.34,gardenEdge.l-1.34,1.18,19.2)
    :(safeInset(ring,2.55)??core);
  slab(m.pedestal,foot,PLINTH_EMBED_Y,.83);
  slab(m.glass,foot,.83,4.28);
  const cap=29.3;
  slab(m.glass,core,4.28,cap);
  // Recesses run through the granite rather than sitting in front of it.
  // The longest garden façade is centred on the vertical glazing strip.
  const es=lk.edges(body,1.5), long=es.reduce((a,b)=>b.l>a.l?b:a);
  for(const e of es) {
    const {fr,l}=e, garden=e===long, end=l<36;
    const edge=.276,n=Math.max(1,Math.round(l/(isD?4.22:4.60)));
    const b=4.45,pitch=2.68;
    for(let i=0;i<9;i++){
      const y=b+i*pitch;
      if(garden && i>0){
        const gap=isD?6.3:4.05, side=(l-gap-.99)/2;
        for(const s of [-1,1])rect(m.stone,fr,l/2+s*(gap+side)/2,edge,y,side,.90,.29);
      }else rect(m.stone,fr,l/2,edge,y,l-1.18,end?1.18:1.0,.29);
    }
    for(let j=1;j<n;j++){
      const u=l*j/n;
      if(garden&&Math.abs(u-l/2)<(isD?3.25:2.14))continue;
      const bot=isD?4.51:4.53;
      rect(m.stone,fr,u,.03,bot,isD?.54:.37,cap-bot-.06,.143);
    }
    for(const u of [l*.072,l*.928])if(l>12)rect(m.stone,fr,u,.029,4.33,.50,cap-4.39,.15);
  }
  slab(m.stone,body,cap,cap+.54);
  const upper=safeInset(outline,2.05)??safeInset(outline,1.42)??core;
  const attic=safeInset(upper,.39)??upper;
  const eaves=32.23;
  slab(m.dark,attic,cap+.54,eaves);
  for(const {fr,l} of lk.edges(upper,1.5)){
    rect(m.stone,fr,l*.5,.19,eaves-.28,l-.42,.28,.36);
    rect(m.stone,fr,l*.5,.19,29.84,l-.42,.24,.36);
    const n=Math.round(l/(isD?2.76:3.04));
    for(let i=1;i<n;i++)rect(m.trim,fr,l*i/n,.188,30.08,.17,1.87,.40);
  }
  put(m.roof,lk.polyLimasan(upper,eaves,3.17,0,8.8,3));
  const {fr,l}=long;
  // Porch datum follows the image; no private route or security geometry.
  rect(m.stone,fr,l*.5,-1.39,5.43,isD?10.60:9.55,.48,3.79);
  for(const s of [-1,1])rect(m.stone,fr,l*.5+s*4.22,-2.50,.08,.65,5.35,.72);
  update(35.44);
}

export function buildBiStrips(ctx,{fid,ring},m,kind) {
  const {lk,put,slab,rect,update}=kit(ctx,fid);
  if(ringSignedArea(ring)<0)ring=[...ring].reverse();
  const core=safeInset(ring,.73);
  if(!core)return;
  const isTipikal=kind==='tipikal', low=kind==='garden';
  const floors=isTipikal?17:low?5:8,h=isTipikal?57.35:low?19.6:26.07;
  const base=isTipikal?1.9:2.4, rise=(h-base-1.1)/floors, roof=safeInset(ring,1.18);
  let foot=safeInset(ring,.68)??core;
  if(!isTipikal&&!low) {
    // Canonical has a short mapped service edge at the low south return.
    // The upper band can overhang it; subtract it from the ground shell.
    const side=([x,z])=>z+104.5-(x+777.5)*(8/26.5)+2.18;
    foot=foot.flatMap((a,i)=>{
      const b=foot[(i+1)%foot.length],da=side(a),db=side(b);
      if((da<=0)===(db<=0))return da<=0?[a]:[];
      const t=da/(da-db),p=[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])];
      return da<=0?[a,p]:[p];
    });
  }
  slab(m.pedestal,foot,PLINTH_EMBED_Y,.48);
  slab(m.stone,foot,.48,base);
  if(isTipikal){
    slab(m.glass,core,base,h-1.1);
    const es=lk.edges(ring,5);
    for(const e of es){
      const {fr,l}=e;
      const end=l<15,w=l-(end?1.22:2.8);
      for(let i=0;i<floors;i++){
        const y=base+i*rise;
        const sill=i%2===0?rise*.68:rise*.82;
        rect(m.stone,fr,l*.5,.282,y,w-.72,sill,.31);
        rect(m.dark,fr,l*.5,.43,y+sill,w-.18,.11,.26);
      }
      for(const p of [l/2-w/2,l/2+w/2])rect(m.stone,fr,p,.24,base+.04,end?.68:.66,h-base-1.14,.39);
    }
  }else{
    // The older adjoining pavilion has broad stacked opaque upper bands
    // and narrow dark slots below instead of a floor-to-ceiling wall.
    const lower=safeInset(ring,.34)??core;
    for(let i=0;i<floors;i++){
      const y=base+i*rise;
      const face=low&&y<4.30?(safeInset(ring,.84)??foot):y<4.30?foot:i===3?lower:ring;
      const split=y+rise-(i>=5?.26:.65);
      slab(m.stone,face,y,split);
      slab(m.glass,split<4.30?foot:core,split,y+rise);
    }

  }
  slab(m.stone,ring,h-1.1,h);
  slab(low?m.greenRoof:m.roof,roof,h,h+.23);
  put(m.stone,lk.hollowParapet(ring,h,h+.85,0,.48));
  const f=lk.obbOf(ring), u=(f.u0+f.u1)/2,v=(f.v0+f.v1)/2;
  if(!low)rect(m.stone,f,u,v,h+.23,isTipikal?12.8:10.7,isTipikal?1.26:1.56,isTipikal?7.9:6.85);
  update(h+(isTipikal?1.49:low?.85:1.79));
}

export function buildBiCrownTower(ctx,{fid,ring},m,H,isRadius) {
  const {lk,put,slab,rect,update}=kit(ctx,fid);
  if(ringSignedArea(ring)<0)ring=[...ring].reverse();
  const core=safeInset(ring,.67); if(!core)return;
  const crown=H-5.89,base=14.50;
  slab(m.pedestal,ring,PLINTH_EMBED_Y,.61);
  slab(m.glass,core,.61,crown-.48);
  const es=lk.edges(ring,8);
  for(const {fr,l} of es){
    const steps=l>39?4:3;
    // The granite wings rise to varied levels, actually exposing a tall
    // blue upper wall and a darker, narrow vertical glazed reveal.
    const sequence=isRadius?[.67,.79,.73,.64]:[.75,.82,.70,.77];
    const pitch=(crown-1.1-base)/22;
    for(let j=0;j<steps;j++){
      const d=(l-1.12)/steps,u=.56+(j+.5)*d;
      const topY=base+(crown-base)*sequence[j];
      const w=d-(j===steps-1?1.06:.82);
      for(let i=0;i<22;i++){
        const y=base+i*pitch;if(y>topY)break;
        const span=Math.min(.99,topY-y-.027);
        if(span>.1)rect(m.stone,fr,u,.303,y,w,span,.272);
      }
      for(const off of [-.285,-.085,.095,.296])
        rect(m.stone,fr,u+off*w,.08,base+.04,.238,topY-base-.039,.15);
      rect(m.trim,fr,u,.113,topY-.012,w,.218,.24);
    }
    for(const y of [1.7,5.5,9.5,13.2])rect(m.stone,fr,l*.5,.245,y,l-1.31,1.27,.323);
    const n=Math.round(l/4.7);
    for(let j=1;j<n;j++)rect(m.stone,fr,l*j/n,.078,.69,.49,13.34,.15);
  }
  slab(m.stone,ring,crown-.48,crown+.36);
  const top=safeInset(ring,1.2);
  slab(m.roof,top,crown+.37,crown+.68);
  // Exterior roof silhouette is a pair of shallow ventilated steel
  // ridges. Open square frames and diagonal ribs, not a filled podium.
  const f=lk.obbOf(ring),u=(f.u0+f.u1)/2,v=(f.v0+f.v1)/2;
  const n=12,h0=crown+1.0,first=f.u0+4.6,last=f.u1-4.6;
  const d=(Math.min(25.75,f.v1-f.v0)-5.4)/2, span=last-first;
  rect(m.stone,f,u,v,crown+.68,span*.29,5.0,d*.88);
  rect(m.roof,f,u,v,crown+5.71,span*.33,.18,d*.94);
  function rail(a,b,wide,mat){
    const va=new THREE.Vector3(...a),vb=new THREE.Vector3(...b);
    const dist=va.distanceTo(vb),mid=va.clone().lerp(vb,.5);
    const g=new THREE.BoxGeometry(wide,dist,wide);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),vb.sub(va).normalize()));
    put(mat,g.translate(mid.x,mid.y,mid.z));
  }
  for(const s of [-1,1]){
    for(let i=0;i<=n;i++){
      const t=first+span*i/n,y=(i<2||i>n-2)?3.7:4.4;
      const a=f.P3(t,v+s*(d-.39),h0),b=f.P3(t,v+s*.39,h0+y);
      rail(a,b,.22,m.trim);
      if(i>0){
        const from=f.P3(t-span/n+.22,v+s*(d-.83),h0+.55);
        const to=f.P3(t-.22,v+s*(d-.83),h0+2.32);
        rail(from,to,.13,m.trim);
      }
      rect(m.trim,f,t,v+s*(d-.83),h0-.31,.225,2.51,.24);
    }
    rect(m.trim,f,u,v+s*(d-.85),h0+2.31,span+.24,.17,.29);
    rect(m.trim,f,u,v+s*.39,h0+4.41,span+.13,.17,.22);
  }
  update(crown+5.89);
}

export function buildBaitulIhsan(ctx,{fid,ring},m) {
  const {lk,put,slab,rect,cyl,update}=kit(ctx,fid);
  if(ringSignedArea(ring)<0)ring=[...ring].reverse();
  const core=safeInset(ring,.60);if(!core)return;
  const cx=-956.6,cz=-346.9;
  const cf=lk.frame(cx,cz,0);
  slab(m.pedestal,ring,PLINTH_EMBED_Y,.48);
  slab(m.glass,core,.48,8.55);
  slab(m.stone,ring,8.55,9.77);
  for(const e of lk.edges(ring,8)){
    const {fr,l}=e;const n=Math.ceil(l/3.7);
    for(let i=1;i<n;i++)rect(m.stone,fr,l*i/n,.22,.48,.64,8.07,.56);
    for(const y of [1.10,6.2])rect(m.trim,fr,l/2,.540,y,l-1.18,.16,.22);
  }
  const crown=safeInset(ring,1.86);
  slab(m.roof,crown,9.77,10.18);
  // Pale masonry drum and cream/blue patterned central dome.
  cyl(m.stone,cx,cz,10.18,1.72,10.7,10.08,40);
  const dome=(x,z,r,base,scale,patterned)=>{
    const p=r*scale;
    const n=patterned?32:1;
    for(let i=0;i<n;i++){
      const a=Math.PI*2*i/n;
      const g=new THREE.SphereGeometry(r,patterned?2:24,14,a,Math.PI*2/n,0,Math.PI*.5);
      put(patterned&&i%4===0?m.blue:m.dome,g.scale(1,scale,1).translate(x,base,z));
    }
    cyl(m.trim,x,z,base+p-.05,.89,.23,.13,10);
  };
  dome(cx,cz,10.10,11.90,.81,true);
  for(const [x,z] of [[-966,-359],[-941.1,-353.52]]){
    if(!pointInRing(x,z,ring))continue;
    cyl(m.stone,x,z,10.18,.95,2.9,2.72,20);
    dome(x,z,2.75,11.13,.8,false);
  }
  const t=[-971.16,-347.51];
  if(pointInRing(...t,ring)){
    // The exterior photographed from Budi Kemuliaan has a square stepped
    // stone tower with a bracket cornice, not a cylindrical minaret.
    const f=lk.frame(t[0],t[1],.38);
    rect(m.stone,f,0,0,10.18,2.72,12.73,2.72);
    rect(m.trim,f,0,0,22.91,3.35,.30,3.35);
    rect(m.stone,f,0,0,23.21,3.52,.65,3.52);
    rect(m.trim,f,0,0,23.86,3.08,.21,3.08);
    rect(m.stone,f,0,0,24.07,2.38,3.39,2.38);
    rect(m.trim,f,0,0,27.46,3.04,.28,3.04);
    rect(m.stone,f,0,0,27.74,3.22,.55,3.22);
    put(m.blue,lk.polyLimasan(lk.rect(f,-1.48,1.48,-1.48,1.48),28.29,.88,0,.35,2));
    for (const y of [13.08,16.68,20.27,25.10]){
      rect(m.dark,f,0, y<23?-1.355:-1.187,y,.27,.80,.025);
      rect(m.dark,f,0, y<23?1.355:1.187,y,.27,.80,.025);
    }
  }
  // The shallow flat roof on the southern wing is visible in the aerial.
  rect(m.stone,cf,-11.1,27.4,10.18,10.8,.5,9.7);
  update(29.17);
}
