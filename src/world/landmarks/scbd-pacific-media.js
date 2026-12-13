import * as THREE from 'three';

// SCBD's 24 Sep 2026 launch, IMG_4413 / IMG_4428: one shallow folded
// display below the Ritz sign, a deeper bow and a separate porte-cochère
// ribbon. Heights and support steel are photo estimates, not shop drawings.
// https://www.scbd.com/menu/detail/news/fd881ac2-f734-4164-836a-5273378c9b9f
// https://www.scbd.com/assets/images/news/images/IMG_4413.jpg-1790322535.jpg

// Original house slate, not a claim about today's advertiser. The same two
// wave fields span every joint, even where a side return is foreshortened.
function houseSlate(c,w,h,hero) {
  const paper=c.createLinearGradient(0,0,0,h);
  paper.addColorStop(0,'#db9a76');
  paper.addColorStop(.51,'#ffe6bd');
  paper.addColorStop(1,'#db9369');
  c.fillStyle=paper;
  c.fillRect(0,0,w,h);
  const mid=hero ? .31 : .5;
  for(const side of [-1,1]) {
    const left=side<0;
    const edge=left?0:w;
    for(const [layer,ink] of ['#f8d698','#bd774b','#214780','#122f61','#102348'].entries()) {
      c.fillStyle=ink;
      c.beginPath();
      c.moveTo(edge,left?0:h);
      for(let k=0;k<=42;k++) {
        const t=k/42;
        const l=mid-.022*layer+.055*Math.sin(t*4.4+.24*layer+side);
        c.lineTo(edge-side*w*l,(left?t:1-t)*h);
      }
      c.lineTo(edge,left?h:0);
      c.closePath();
      c.fill();
    }
  }
  if(!hero)return;
  // Three folded waves in the photographed venue mark, drawn into the
  // emissive picture only. The raised primary crest stays on the pylon.
  c.save();
  c.translate(.38*w,h*.5);
  c.rotate(-.24);
  c.scale(.19*h,.275*h);
  for(const [lo,hi] of [[-1,-.44],[-.28,.28],[.44,1]]) {
    c.beginPath();
    for(const side of [1,-1])for(let i=0;i<=40;i++){
      const x=side*(i/20-1),r=Math.sqrt(Math.max(0,1-x*x));
      const y=((side===1?hi:lo)+.12*Math.sin(3*x))*r;
      c.lineTo(x,y);
    }
    c.closePath();
    c.fillStyle='#112f60';
    c.fill();
  }
  c.restore();
  c.fillStyle='#172b49';
  c.textAlign='left';c.textBaseline='middle';
  c.font='600 21px Georgia, serif';
  c.fillText('PACIFIC',w*.45,h*.40);
  c.fillText('PLACE',w*.45,h*.61);
}

export function putPacificDisplay(ctx,fid,ring,{dark,trim,pale}) {
  const {frame,ext,box}=ctx.LK;
  const put=(mat,g)=>ctx.LMK.put(mat,g,fid);
  // Same local frame as the north entrance; +u points west from the
  // driveway, +v north. Use the actual front arc, independent of winding.
  const f=frame(-1958.5,4433,Math.PI+.0204);
  const lip=ring.map(([x,z])=>[(x-f.cx)*f.u[0]+(z-f.cz)*f.u[1],
    (x-f.cx)*f.v[0]+(z-f.cz)*f.v[1]])
    .filter(p=>p[1]>16).sort((a,b)=>a[0]-b[0])
    // Quantized OSM can split a straight chord. Omit its redundant node,
    // otherwise the narrow extruded cap gets zero-area triangles at 4 km.
    .filter(([u,v],i,p)=>{
      if(!i||i===p.length-1)return true;
      const [ax,az]=p[i-1],[bx,bz]=p[i+1];
      return Math.abs((u-ax)*(bz-v)-(v-az)*(bx-u))>.001;
    });
  const slab=(mat,path,lo,hi)=>put(mat,ext([path.map(p=>f.P(...p))],lo,hi));
  const belt=ctx.mkArchSign(496,32,'pp-arrival-ribbon',(c,w,h)=>houseSlate(c,w,h,false),'vec3(1.0,0.98,0.94)',.72,0);
  const slate=ctx.mkArchSign(496,128,'pp-arrival-fascia',(c,w,h)=>houseSlate(c,w,h,true),'vec3(1.0,0.98,0.94)',.72,0);
  function band(path,y,h,art) {
    // Closed cabinet, a metal drip edge and a continuous face. The display
    // sits 6 cm ahead of the cabinet, never on a coincident cap or rail.
    const back=path.map(([u,v])=>[u,v-.38]).reverse();
    const shell=[...path,...back];
    slab(dark,shell,y-.10,y+h+.08);
    slab(trim,[...path.map(([u,v])=>[u,v+.09]),...back],y+h+.08,y+h+.16);
    const lengths=[0],pts=[],uv=[];
    for(let i=1;i<path.length;i++)
      lengths.push(lengths[i-1]+Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]));
    for(let i=1;i<path.length;i++){
      for(const [k,t] of [[i-1,0],[i,0],[i,1],[i-1,0],[i,1],[i-1,1]]){
        pts.push(...f.P3(path[k][0],path[k][1]+.06,y+h*t));
        uv.push(lengths[k]/lengths.at(-1),t);
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    g.computeVertexNormals();
    put(art,g);
  }
  // Fascia clamps around the existing outer lip, above drive-through
  // clearance and below the light cap. No new street or driveway posts.
  band(lip.map(([u,v])=>[u,v+.26]),6.62,2.04,belt);

  // The dark reveal and piers between the two ribbons are intentional.
  // Land each pier on the canopy and step the curved apron back at both ends.
  const bow=u=>15.5-.028*u*u;
  const curve=Array.from({length:17},(_,i)=>[(i-8)*2.25,bow((i-8)*2.25)]);
  const soffit=[...curve.map(([u,v])=>[u,v-.25]),[18,.85],[-18,.85]];
  slab(dark,soffit,12.15,12.44);
  slab(trim,soffit,16.78,16.94);
  for(const u of [-16,-11,-5.5,0,5.5,11,16]) {
    put(pale,box(f,u,bow(u)-2.04,7.66,1.08,4.49,1.24));
    put(dark,box(f,u,bow(u)-.88,12.44,.30,4.34,1.16));
  }
  band(curve,12.54,4.08,belt);

  // Two catches at the edge of each façade bay tie the screen into
  // the north wall, clear of the original stone fins and champagne belt.
  const folded=[[-21.5,1.85],[-14,4.49],[-7,5.56],[0,5.94],
    [7,5.56],[14,4.49],[21.5,1.85]];
  for(const [u,v] of folded) {
    for(const y of [18.48,28.18])
      put(dark,box(f,u,(v-1.04)/2,y,.28,.24,v+.58));
  }
  band(folded,18.09,11.02,slate);
}
