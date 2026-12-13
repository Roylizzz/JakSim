import * as THREE from 'three';

// IVI 02543: a single curved western return and three separated bands.
// Keep the portal, logo and view through both storeys. The wrap radius,
// sill and structural infill are inferred, not surveyed drawing data.
// https://www.ivi.co.id/lokasi/videotron-the-iconic-bursa-efek-led-jl-jendral-sudirman-n66ixpwe/
export function putExchangeDisplay(ctx,fid,f,{metal,glass,stone,dark}) {
  const put=(m,g)=>ctx.LMK.put(m,g,fid);
  const B=(m,...args)=>put(m,ctx.LK.box(f,...args));
  // The NW face looks along -v. Going right from the IDX mark means
  // decreasing u. No graphics or fake streaming quotes on the back.
  const sill=5.72, v=-4.22, join=-32.25;
  const art=(w,h,draw)=>ctx.mkArchSign(w,h,'idx-podium-'+h,draw,'vec3(1.0,0.985,0.97)',.62,0);
  const ribbon=art(448,22,(c,w,h)=>{
    // One house identity, never live prices or a fabricated current sponsor.
    c.fillStyle='#15243b'; c.fillRect(0,0,w,h);
    c.fillStyle='#f4e1b6'; c.textBaseline='middle'; c.textAlign='center';
    c.font='bold 15px sans-serif'; c.fillText('INDONESIA STOCK EXCHANGE',w/2,h/2);
    for(const x of [0,w-101]){
      c.fillStyle='#ce9a55'; c.fillRect(x,6,101,3);
      c.fillStyle='#718495'; c.fillRect(x,12,101,3);
    }
  });
  // The western bay returns to the existing stone. Back the upper
  // fascia into the setback, not a second volume across the forecourt.
  B(glass,-25.52,1.94,sill+.08,13.66,9.84,11.24);
  for(const u of [-21.6,-25.4,-29.2])B(stone,u,-3.76,sill,.5,10,.28);
  for(const [offset,h] of [[0,.9],[4.05,.9],[8.10,1.9]]){
    const y=sill+offset;
    B(dark,join+14,v+.26,y-.08,28.1,h+.16,.46);
    ctx.putArchSign(ribbon,28,h,f,join+14,v,y+h/2,Math.PI);
  }

  // Arc length is measured along the actual chords, with a straight
  // trailing course to finish at 25 m. Continuous UVs cross the bend.
  const path=[], R=8.2, steps=12;
  for(let i=0;i<=steps;i++) {
    const a=i*Math.PI/(2*steps);
    path.push([join-R*Math.sin(a),v+R*(1-Math.cos(a))]);
  }
  const tail=25-steps*2*R*Math.sin(Math.PI/(4*steps));
  path.push([join-R,v+R+tail]);
  const coords=[],uv=[];
  let dist=0;
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i];
    const u=dist/25;
    dist+=Math.hypot(b[0]-a[0],b[1]-a[1]);
    const t=dist/25;
    for(const [p,k,top] of [[a,u,0],[b,t,0],[b,t,1],[a,u,0],[b,t,1],[a,u,1]]) {
      coords.push(...f.P3(p[0],p[1],sill+10*top)); uv.push(k,top);
    }
  }
  // Solid bezel and return. Close it into the podium at local v=7..16.
  const outline=path.map(([a,b])=>f.P(a,b));
  outline.push(f.P(join+.05,v+R+tail));
  for(const y of [sill-.14,sill+10])put(metal,ctx.LK.ext([outline],y,y+.14));
  const back=path.map(([a,b])=>f.P(a+.17,b+.17));
  back.push(f.P(join+.08,v+R+tail+.17));
  put(dark,ctx.LK.ext([back],sill,sill+10));
  const hero=new THREE.BufferGeometry();
  hero.setAttribute('position',new THREE.Float32BufferAttribute(coords,3));
  hero.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  hero.computeVertexNormals();
  const face=art(480,192,(c,w,h)=>{
    c.fillStyle='#142137'; c.fillRect(0,0,w,h);
    // Folded brass ribbons crossing the return follow the continuous UV.
    for(let i=0;i<7;i++){
      c.fillStyle=i%2?'#a7753d':'#f2c574';
      c.beginPath();c.moveTo(90+i*27,h);c.lineTo(259+i*24,0);
      c.lineTo(274+i*24,0);c.lineTo(108+i*27,h);c.fill();
    }
    c.fillStyle='#f9efd7'; c.font='bold 62px sans-serif';
    c.textBaseline='middle'; c.fillText('IDX',16,73);
    c.fillStyle='#e6b86a'; c.fillRect(18,112,98,4);
  });
  // LMK forwards marked UV geometry to the same atlas as the flat strips.
  put(face,hero);
}
