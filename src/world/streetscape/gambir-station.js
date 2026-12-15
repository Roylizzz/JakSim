import * as THREE from 'three';

// Gambir only. See docs/research/gambir-station.md for photo dates and inference.
// +u goes south along the building, +v faces Monas, not the map camera.
export const GAMBIR_ROOF = 'w28702844';
export const GAMBIR_COACH = 'w201183535';
export function gambirFrame(ring) {
  const sides = ring.map(([x,z],i) => {
    const [X,Z]=ring[(i+1)%ring.length], l=Math.hypot(X-x,Z-z), s=Z>z ? 1 : -1;
    return {x:(X+x)/2,z:(Z+z)/2,l,tx:(X-x)*s/l,tz:(Z-z)*s/l};
  }).sort((a,b)=>b.l-a.l);
  const [w,e] = sides.slice(0,2).sort((a,b)=>a.x-b.x);
  const cx=(w.x+e.x)/2, cz=(w.z+e.z)/2;
  const yaw=Math.atan2(w.tz+e.tz,w.tx+e.tx), tx=Math.cos(yaw), tz=Math.sin(yaw);
  return {w,e,cx,cz,yaw,tx,tz,
    P:(u,v)=>[cx+tx*u-tz*v,cz+tz*u+tx*v],
    UV:(x,z)=>[(x-cx)*tx+(z-cz)*tz, (z-cz)*tx-(x-cx)*tz]};
}

// Reconstruct the sections rather than extruding the footprint's many setbacks
// as a 4.2 m second canopy through the station. Survey corners are quantised.
export function gambirSpans(f,roof) {
  const uv=roof.map(p=>f.UV(...p)), cuts=[];
  for (const [u] of [...uv].sort((a,b)=>a[0]-b[0])) {
    if (cuts.length && u-cuts.at(-1)[0]<2.1) cuts.at(-1).push(u);
    else cuts.push([u]);
  }
  const edges=cuts.map(a=>a.reduce((s,n)=>s+n,0)/a.length);
  const spans=[];
  for(let j=1;j<edges.length;j++) {
    const lo=edges[j-1], hi=edges[j], mid=(hi+lo)*.5, values=[];
    for (let k=0;k<uv.length;k++) {
      const [a,b]=uv[k], [c,d]=uv[(k+1)%uv.length];
      if ((a>mid)!==(c>mid)) values.push(b+(d-b)*(mid-a)/(c-a));
    }
    if (values.length!==2) return null;
    const v0=Math.min(...values), v1=Math.max(...values);
    spans.push({lo,hi,mid,v:(v0+v1)*.5,hw:(v1-v0)*.5});
  }
  if (spans.length!==7 || spans[3].hw<19 || spans.some(s=>s.hi-s.lo<10||s.hw<8)) return null;
  return spans;
}

// Simplified raised KAI ligature, using the same colours and cuts as the existing
// JakSim station emblem (jaksel-env-details.js), mounted on a local XY plane.
export function kaiRelief(width, depth, emit) {
  const blue=0x2d2a70, orange=0xed6b23;
  for (const [color,p] of [
    [blue, [[0,0],[3,29],[12.4,29],[11.3,19],[21.8,29],[33.4,29],[20,16],[24.4,4.8],[19,1],[13,10],[10,6.7],[9.3,0]]],
    [orange, [[24.5,3.2],[37.5,29],[48.5,29],[52,17.3],[67.6,23.6],[67.5,22.9]]],
    [orange, [[23,0],[67.5,22],[67.4,21.4],[53.3,12.8],[57,0],[47.2,0],[45.5,8.1],[32.6,0]]],
    [blue, [[57.3,19.4],[58.3,29],[68.2,29],[67.7,24.3]]],
    [blue, [[55,0],[56.85,14.4],[67.4,20.5],[65.25,0]]],
  ]) {
    const shape=new THREE.Shape(p.map(([x,y])=>new THREE.Vector2((x-34)*width/68,(y-14.5)*width/68)));
    if (p[0][0]===24.5) shape.holes.push(new THREE.Path([[38,11.8],[42,20],[43.5,14.5]].map(([x,y])=>new THREE.Vector2((x-34)*width/68,(y-14.5)*width/68))));
    emit(new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false}),color);
  }
}

// Fit both meshes to the unobstructed inner bay. The old KAI edge was
// almost on the column centreline; the real column is forward of the sign.
export const GAMBIR_PORTICO = Object.freeze({inner:6.2, radius:.83, fasciaBack:.05, fasciaFace:.99, fasciaBase:8.15, fasciaHeight:1.92});
export function gambirFasciaSignPlan(textWidthAtUnitHeight) {
  const {inner,radius,fasciaFace,fasciaBase,fasciaHeight}=GAMBIR_PORTICO;
  const loose=.76, safe=inner-radius-loose, gap=.58, logoW=2.56;
  const letterH=Math.min(1.21,(safe*2-gap-logoW)/textWidthAtUnitHeight);
  const letters=textWidthAtUnitHeight*letterH;
  const width=logoW+gap+letters;
  const cy=fasciaBase+fasciaHeight*.5;
  return {
    logo:{u:-(width-logoW)*.5,v:fasciaFace-.019,y:cy-.019,w:logoW,depth:.186},
    word:{u:(width-letters)*.5,v:fasciaFace+.009,y:cy-letterH*.5,h:letterH,depth:.154,track:.095,embed:.048},
    width, safe,
  };
}

// Centre the raised logo on the sloped Monas-facing apron, not the hat
// footprint or the camera. Regard the host as a real plane with a normal.
export function gambirRoofMark(c) {
  const inner=12.1, outer=c.hw-.84, top=19.86, rise=2.84;
  const angle=Math.atan2(rise,outer-inner);
  const z=(inner+outer)*.5;
  const slant=Math.hypot(outer-inner,rise);
  const embed=.018;
  return {angle,w:Math.min(10.4,slant*.51*68/29),u:c.mid,
    v:c.v+z-Math.sin(angle)*embed, y: top-(z-inner)*Math.tan(angle)-Math.cos(angle)*embed,
    normal:[0,Math.cos(angle),Math.sin(angle)], thickness:.192, embed, inner, outer, z, slant,
  };
}

// One roof in the same interactive zoom cutaway batch, including the logo and PV.
// It has a square open lantern, swept hip, two staggered platform wings and
// roof-mounted PV on the Monas side. The end bays step down and open up at centre.
export function gambirCanopy(f, spans, put, support=put) {
  const tile=0xb56045, fascia=0x783f31, cap=0x974632, zinc=0xc7c4ae, iron=0x3e4d47;
  const centre=spans[3], u=centre.mid, v=centre.v;
  const emit=(g,col)=>put(g.rotateY(-f.yaw).translate(f.cx,0,f.cz),col);
  const box=(x,y,z,w,h,d,col,slope=0)=>emit(new THREE.BoxGeometry(w,h,d).rotateX(-slope).translate(x,y,z),col);
  // Supports belong to the opaque concourse batch: the cutaway should reveal
  // the real frame, not make columns and exterior signage disappear.
  const post=(x,y,z,w,h,d,col,slope=0)=>support(new THREE.BoxGeometry(w,h,d)
    .rotateX(-slope).translate(x,y,z).rotateY(-f.yaw).translate(f.cx,0,f.cz),col);
  const beam=(a,b,d,col)=>{
    const A=new THREE.Vector3(...a), B=new THREE.Vector3(...b), dir=B.clone().sub(A);
    const Q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1,0,0),dir.clone().normalize());
    emit(new THREE.BoxGeometry(dir.length(),d,d).applyQuaternion(Q).translate(...A.lerp(B,.5).toArray()),col);
  };
  const loop=(du,dv,h)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[u+i*du,h,v+j*dv]);
  // Closed frustum panels, including soffit. Keep one continuous eave across
  // the four faces. No double-sided shader or ungrounded white frames.
  const skirt=(bottom,top,col,thickness)=>{
    const pos=[], quad=(a,b,c,d)=>pos.push(...a,...b,...c,...a,...c,...d);
    const lower=([x,y,z])=>[x,y-thickness,z];
    for(let k=0;k<4;k++) {
      const n=(k+1)%4, a=bottom[k], b=bottom[n], c=top[n], d=top[k];
      quad(a,d,c,b);quad(lower(a),lower(b),lower(c),lower(d));
      quad(a,b,lower(b),lower(a));quad(d,lower(d),lower(c),c);
      beam(a,d,.20,cap);
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.computeVertexNormals(); emit(g,col);
  };
  const hw=centre.hw, hl=(centre.hi-centre.lo)/2;
  const brim=loop(hl,hw,16.6), eaves=loop(hl-.84,hw-.84,17.02);
  const neck=loop(11.9,12.1,19.86), crown=loop(9.25,9.5,25.20);
  skirt(brim,eaves,fascia,.30);
  skirt(eaves,neck,tile,.24);
  skirt(neck,crown,cap,.27);
  for (let j=0;j<4;j++) {
    const n=(j+1)%4;
    beam(brim[j],brim[n],.32,iron);
    beam(neck[j],neck[n],.24,fascia);
    beam(crown[j],crown[n],.26,zinc);
  }
  box(u,22.95,v,18.55,.32,19.05,iron);
  for (const sign of [-1,1]) {
    box(u,24.07,v+sign*9.47,18.57,2.15,.16,zinc);
    box(u+sign*9.22,24.07,v, .16,2.15,19,zinc);
  }
  for(let i=-2;i<=2;i++) box(u+i*3.6,23.23,v,.16,.3,18.86,zinc);
  for (const dx of [-15,-5,5,15]) {
    post(u+dx,16.19,v,.44,.55,hw*2-.44,iron);
    for(const sign of [-1,1]) {
      post(u+dx,13.1,v+sign*7.7,.54,6.1,.54,0x839446);
      beam([u+dx,16.35,v+sign*(hw-.12)],[u+dx*.58,19.62,v+sign*12.04],.21,iron);
    }
  }
  const mark=gambirRoofMark(centre);
  kaiRelief(mark.w,mark.thickness,(g,col)=>emit(g.rotateX(-Math.PI/2+mark.angle)
    .translate(mark.u,mark.y,mark.v),col));
  for (const [i,s] of spans.entries()) {
    if(i===3) continue;
    const k=Math.abs(i-3), len=s.hi-s.lo;
    const inner=k===1?1.42:3.35, outer=s.hw, rise=k===1?2.65:1.5;
    const base=16.15-(k-1)*.94, theta=Math.atan2(rise,outer-inner);
    const run=Math.hypot(outer-inner,rise);
    for(const side of [-1,1]) {
      const z=s.v+side*(outer+inner)*.5;
      box(s.mid,base+rise/2,z,len,.25,run+.06,k===1?tile:0xa35a44,-side*theta);
      box(s.mid,base-.12,s.v+side*outer,len,.40,.19,fascia);
      box(s.mid,base+rise,s.v+side*inner,len,.26,.24,cap);
      if(k===1 && side===1) {
        // PV follows the roof slope, never an axis-aligned slab.
        const count=Math.floor((len-4)/1.16), step=(len-4)/count;
        const y=base+rise/2;
        box(s.mid,y+.215,z,len-3.8,.18,3.98,zinc,-theta);
        for(let j=0;j<count;j++) box(s.lo+2+(j+.5)*step,y+.342,z,step-.065,.09,3.84,0x263249,-theta);
        box(s.mid,y+.414,z,len-4,.056,.055,0x70788c,-theta);
      }
      // Green columns underneath each stepped bay, never beyond its eave.
      const posts=Math.ceil(len/10);
      for(let j=0;j<posts;j++) {
        const x=s.lo+len*(j+.5)/posts, a=Math.min(outer-1.25,7.65);
        const top=base+(outer-a)*Math.tan(theta)-.24;
        // The last south shed extends beyond the hall. Seat those columns
        // on a continuous cantilever tied back into the occupied bay.
        if(i===6 && j===0) {
          const start=s.lo-4, end=s.hi-1.25;
          post((start+end)*.5,9.76,s.v+side*a,end-start,.78,2.56,0xa79e91);
          post((start+end)*.5,9.02,s.v+side*a,end-start,.73,.73,iron);
        }
        post(x,(10.15+top)*.5,s.v+side*a,.42,top-10.15,.42,0x728242);
        post(x,base+rise/2-.27,z,.25,.30,run-.1,iron,-side*theta);
      }
    }
    if(k===1) {
      box(s.mid,base+rise-.42,s.v,len,.21,inner*2+.15,0x75878a);
      for(let x=s.lo+.5;x<s.hi;x+=2.4) box(x,base+rise-.26,s.v,.09,.14,inner*2+.2,zinc);
    }
  }
}

