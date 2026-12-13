import { Float32BufferAttribute } from 'three';

// Enclek XIV, right of the west→east way w28934604. Pemkot Jakpus photos
// (2024-06-07, 2024-07-02): blue botanical mural, flowers and peacock,
// concrete coping, painted piers. Motif layout/spacing and heights inferred.
// https://www.antaranews.com/berita/4141674/jakpus-tata-jalan-petojo-enclek-xiv-berkonsep-alam-dan-kota-global
// https://www.antaranews.com/berita/4177950/penataan-kawasan-unggulan-di-petojo-selatan-rampung-pekan-ini
function paint(c, w, h, half) {
  c.fillStyle = '#63abcb';
  c.fillRect(0,0,w,h);
  if (!c.ellipse) return; // headless sign-atlas stub
  c.save();
  c.scale(w/512,h/64);
  c.translate(-512*half,0);
  const oval = (col,x,y,rx,ry,angle=0) => {
    c.fillStyle=col;
    c.beginPath(); c.ellipse(x,y,rx,ry,angle,0,Math.PI*2); c.fill();
  };
  const brush = (col,width,x,y,cx,cy,u,v) => {
    c.strokeStyle=col; c.lineWidth=width; c.lineCap='round';
    c.beginPath(); c.moveTo(x,y); c.quadraticCurveTo(cx,cy,u,v); c.stroke();
  };
  // One painted landscape over the bent wall. No emissive signs or photo textures.
  for (let i=0;i<20;i++) {
    const x=54*i;
    oval('#a5d6de',x,53+12*Math.sin(i*1.3),56,14);
  }
  for (let i=0;i<32;i++) {
    const x=33*i;
    oval('#428b80',x,64+5*Math.cos(i),34,13);
    oval('#306d6b',x-10,68,30,8,-.16);
  }
  for (const [x,dir] of [[20,1],[184,-1],[231,1],[456,-1],[562,1],[807,-1],[907,1]]) {
    brush('#4a4947',6,x,65,x-dir*4,28,x+dir*49,14);
    for(let i=0;i<5;i++) {
      const a=x+dir*(8+i*12), b=27-4*i;
      brush('#58454b',1.6,a,Math.max(14,b+8),a+dir*8,b-5,a+dir*17,b);
      oval('#366759',a,b,9,3,dir*.55);
      for(let k=0;k<3;k++) {
        const u=a+dir*(7+k*5),v=b+Math.sin(k*4+i)*5;
        oval(k===0?'#ca527b':'#ed93a9',u,v,5,4);
        oval('#f6d6bb',u-1,v-1,2.3,1.6);
      }
    }
  }
  for(let i=0;i<8;i++) {
    const a=.12+i*.34;
    const x=708+41*Math.cos(a), y=53-39*Math.sin(a);
    brush('#19746a',12,709,53,x,y,x,y);
    oval('#cecb7c',x,y,4.5,3.6,-a);
    oval('#184979',x,y,2.7,2,-a);
  }
  oval('#164a7a',706,49,12,8);
  brush('#164a7a',6,700,50,689,38,697,27);
  oval('#243f69',697,27,5,4); oval('#f7ebd0',696,26,1.5,1.5);
  oval('#e7bf76',691,29,3,1.5,-.2);
  c.restore();
}

export function buildEnclekMural(ctx, fid, points, {stone, cream, white}) {
  if (points.length<2) return;
  const { LMK, LK, PL } = ctx;
  const wall = new PL(points);
  // Miter the shell, base and coping around the SAME path as the verge.
  // Positive PL offset is north (street side); leave the parcel face masonry.
  const course = (mat, half, bottom, top) => {
    const ring=wall.offset(half).p.concat(wall.offset(-half).p.reverse());
    LMK.put(mat,LK.ext([ring],bottom,top),fid);
  };
  course(stone,.15,-.15,.57);
  course(cream,.12,.57,2.68);
  course(stone,.14,2.68,2.74);
  course(white,.16,2.74,2.84);
  // Pilaster returns from the painted face and a rhythm of buttresses in the yard.
  const bays=Math.max(1,Math.round(wall.L/4.1));
  for(let i=0;i<=bays;i++) {
    const [x,z,dx,dz]=wall.at(.115+(wall.L-.23)*i/bays);
    const f=LK.frame(x,z,Math.atan2(dz,dx));
    for (const side of [-1,1])
      LMK.put(white,LK.box(f,0,side*.138,.57,.218,2.11,.045),fid);
  }
  // UVs follow true arc length and read east→west when facing the wall.
  // Half a centimetre of render projects from the masonry; no coplanar decal.
  const face=wall.offset(.125).reversed();
  for (const half of [0,1]) {
    const lo=face.L*half/2,hi=face.L*(half+1)/2;
    const stations=[lo,...face.c.filter(s=>s>lo+.0001&&s<hi-.0001),hi];
    const verts=[],uv=[];
    for(let i=1;i<stations.length;i++) {
      const corner=(s,top)=>{
        const [x,z]=face.at(s);
        uv.push((s-lo)/(hi-lo),top);
        verts.push([x,top?2.68:.57,z]);
      };
      const a=stations[i-1],b=stations[i];
      corner(a,0); corner(b,0); corner(b,1);
      corner(a,0); corner(b,1); corner(a,1);
    }
    const g=LK.tris(verts);
    g.setAttribute('uv',new Float32BufferAttribute(uv,2));
    const mat=ctx.mkCanvasPBR(512,64,'enclekNature'+half,(c,w,h)=>paint(c,w,h,half),
      {roughness:.91,metalness:0});
    LMK.put(mat,g,fid);
  }
}
