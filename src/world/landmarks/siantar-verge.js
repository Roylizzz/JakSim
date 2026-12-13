import { parkVehicle } from '../../sim/parked-cars.js';
import { tubeBetween } from '../arch/tectonic-kernel.js';

// Jl Siantar, looking southeast, April 2025. Original marine motifs:
// https://www.google.com/maps/@?api=1&map_action=pano&pano=R-_-NcRo-ZzSfXH14tUVOA&heading=125
// One opaque, non-emissive atlas strip, never a downloaded photograph or ad.
export function siantarMarine(c,w,h,section) {
  if (!c.bezierCurveTo || !c.ellipse) return; // Node's no-pixel atlas stub.
  c.save();
  c.scale(w/512,h/96);c.translate(-512*section,0);
  const oval=(color,x,y,rx,ry,angle=0)=>{
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,angle,0,Math.PI*2);c.fill();
  };
  const shape=(color,x,y,...segments)=>{
    c.fillStyle=color;c.beginPath();c.moveTo(x,y);
    for(const line of segments)c.bezierCurveTo(...line);
    c.closePath();c.fill();
  };
  const ink='#164c6b',cream='#e9e7c4';
  c.fillStyle='#489fc2';c.fillRect(0,0,1024,96);
  for(const [y,col,shift] of [[22,'#337eb1',-23],[40,'#276a9a',39],[75,'#0c527d',-64],[88,'#358792',11]]){
    c.fillStyle=col;c.beginPath();c.moveTo(-120,98);
    for(let x=-125+shift;x<1120;x+=112)
      c.bezierCurveTo(x+25,y+15,x+76,y-17,x+112,y);
    c.lineTo(1120,100);c.closePath();c.fill();
  }
  // A short sweep of shoaling fish, sea turtle and a diving whale.
  for(let i=0;i<21;i++){
    const x=40+i*46+Math.sin(i*3)*8,y=48+Math.sin(i*.77)*19;
    if((x>218&&x<382)||(x>595&&x<846))continue;
    const color=i%3===0?'#f8b357':cream;
    oval(color,x,y,8,3.4,-.2);
    shape(color,x-5,y+1,[x-12,y-5,x-14,y-7,x-14,y+7]);
  }
  c.save();c.translate(299,0);c.scale(.45,1);c.translate(-299,0);
  oval('#71b385',357,39,14,9,-.16);
  oval('#87c289',321,62,28,7,.96);
  oval('#65b797',265,67,24,7,-.64);
  oval('#519572',297,29,20,7,-1.18);
  oval('#ddd585',299,47,48,21,-.12);
  oval('#24655b',299,45,46,19,-.12);
  for(let i=0;i<5;i++)oval('#71aa72',267+i*16,48-i*1.65,6,9,-.21);
  oval(ink,361,36,2.6,2.6);
  c.restore();c.save();c.translate(718,0);c.scale(.48,1);c.translate(-718,0);
  shape(ink,613,55,[646,-26,742,56,786,43],[807,40,817,25,815,13],
    [834,26,828,44,809,52],[825,53,825,72,816,80],[794,55,772,68,732,77],
    [658,92,615,79,613,55]);
  shape(cream,616,58,[642,73,689,71,745,71],[699,87,625,94,616,58]);
  shape('#478395',660,59,[696,48,700,69,710,91],[687,89,675,83,660,59]);
  oval(cream,642,47,4.3,4.3);oval(ink,643,47,2,2);
  c.restore();
  for(const x of [81,205,406,525,597,866,968])for(let i=0;i<4;i++)
    oval('#aedfd4',x+4*Math.sin(i*2),43-9*i,4-i*.65,4-i*.65);
  c.restore();
}

export function buildSiantarVerge(ctx,m) {
  const {frame,box,cyl}=ctx.LK;
  // w641746861's actual western tangent. u increases toward the bridge,
  // v points away from the asphalt. The wall is not the school entrance.
  const f=frame(-1943,-1275.5+27.5*28/139,Math.atan2(-28,139));
  const put=(mat,g)=>ctx.LMK.put(mat,g,-1);
  const part=g=>(mat,...args)=>put(mat,box(g,...args));
  const b=part(f);
  const {paving,cap,teal,dark,glass,blue,red,wood,white,steel}=m;
  b(paving,0,4.14,.012,49,.22,4.53);
  b(dark,0,2.09,.212,49,.036,.34);
  for(let i=-4;i<=4;i++)b(steel,5.65*i,2.09,.231,.71,.03,.29);
  b(cap,0,6.19,.17,49,.44,.45);
  b(teal,0,6.22,.54,48.95,2.09,.26);
  b(cap,0,6.22,2.59,49.05,.16,.42);
  // Two atlas cells form one continuous painting. The visible face is
  // -v so its texture coordinates run in the opposite direction to u.
  for(const i of [0,1]){
    const sea=ctx.mkCanvasPBR(512,48,'siantarMarine'+i,(c,w,h)=>siantarMarine(c,w,h,i),
      {roughness:.92,metalness:0,alphaTest:.05});
    ctx.addTexturedPanel(sea,.04,1.955,24.375,f,i?-12.1875:12.1875,6.028,.611,Math.PI/2);
  }
  for(let i=-4;i<=4;i++)b(teal,i*6.08,6.18,.15,.17,2.57,.41);

  // Keep the longitudinal walking strip between the drain and the
  // kerbside activity. Anchors share the regular traffic bike model.
  const colours=[[.17,.17,.19],[.4,.062,.035],[.08,.14,.22],[.61,.62,.62]];
  for(const [i,u] of [-16.2,-15.02,-13.8,-12.58,-10.96,1.95,3.15,4.36,5.57,6.82,11.4].entries()){
    parkVehicle(ctx,...f.P(u,4.85),f.ry+Math.PI/2+.19+.038*(i%3),.232,'moto',colours[i%4]);
  }

  // Two small trading carts occupy the east pocket on the approach.
  // Neither a permanent tent nor a guessed tenant or advertising panel.
  for(const [u,roof,offset] of [[17.02,blue,.018],[21.5,red,-.076]]){
    const g=frame(...f.P(u,4.95),f.a+offset),p=part(g);
    const pipe=(mat,a,b,r)=>put(mat,tubeBetween(g.P3(...a),g.P3(...b),r,7));
    for(const side of [-1,1]){
      const v=side*.511;
      pipe(dark,[-.25,v-.035,.534],[-.25,v+.035,.534],.30);
      pipe(steel,[-.25,v-.046,.534],[-.25,v+.046,.534],.194);
      pipe(dark,[.705,side*.36,.232],[.705,side*.36,.73],.04);
      pipe(wood,[.69,side*.34,.93],[1.43,side*.34,.995],.037);
    }
    p(wood,0,0,.58,1.65,.61,.93);
    p(roof,0,-.472,.792,1.49,.334,.048);
    p(steel,0,0,1.155,1.78,.093,1.05);
    p(glass,-.26,-.031,1.219,.96,.62,.746);
    p(white,-.26,-.031,1.794,1.02,.089,.824);
    const [x,z]=g.P(.49,-.015);
    put(steel,cyl(x,z,1.221,.36,.253,.251,9));
    put(white,cyl(x,z,1.58,.086,.277,.12,9));
    for(const side of [-1,1])for(const sign of [-1,1])
      p(dark,.77*side,.43*sign,1.14,.054,1.25,.054);
    const canopy=box(frame(0,0,0),0,0,-.055,2.05,.11,1.48);
    canopy.rotateX(.107).rotateY(g.ry).translate(g.cx,2.374,g.cz);
    put(roof,canopy);
    p(white,0,-.716,2.287,2.05,.13,.067);
  }
  return f;
}
