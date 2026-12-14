import * as THREE from 'three';
import { submitScbdPlanting } from './scbd-planting-batch.js';
import { lot6NorthBays } from './scbd-beer-garden.js';

export const KORI_CONSERVATORY_ID = 'w1244186471';

export function buildKoriConservatory(ctx,{fid,ring},m,label) {
  const {frame,box,ext,quad,tris,safeInset}=ctx.LK;
  const site=lot6NorthBays(ring);
  if (!site) return false;
  ring=site.east;
  const xs=ring.map(p=>p[0]), zs=ring.map(p=>p[1]);
  const x0=Math.min(...xs), x1=Math.max(...xs), z0=Math.min(...zs), z1=Math.max(...zs);

  const f=frame((x0+x1)/2,(z0+z1)/2,0), L=x1-x0-.6, D=z1-z0-.6;
  const left=-L/2, right=L/2, near=-D/2, far=D/2, ridge=-D*.115;
  const foot=.34,eave=5.05, crown=7.35;
  const put=(mat,g,role)=>ctx.LMK.put(mat,g,fid,{owner:KORI_CONSERVATORY_ID+'.kori',role});
  const b=(mat,x,z,y,w,h,d,role='structure')=>put(mat,box(f,x,z,y,w,h,d),role);
  const point=(x,z,y)=>f.P3(x,z,y);
  const v=(a)=>new THREE.Vector3(...a);
  function bar(a,b,t,h,mat){
    const from=v(a),to=v(b),d=to.clone().sub(from);
    const g=new THREE.BoxGeometry(t,d.length(),h);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()));
    g.translate(...from.lerp(to,.5));
    put(mat,g,'structure');
  }
  const panels=[];
  const face=(a,b,c,d)=>panels.push(...quad(a,b,c,d));
  put(m.paving,ext([ring],.02,foot),'ground');
  const n=8, pitch=L/n, door=[5,6];
  // Longitudinal mullions leave two bays open on the park side.
  for(let i=0;i<=n;i++){
    const x=left+i*pitch;
    b(m.iron,x,near,foot,.12,eave-foot,.13);
    const jamb=i===6?3.18:foot;
    b(m.iron,x,far,jamb,.12,eave-jamb,.13);
    bar(point(x,near,eave),point(x,ridge,crown),.16,.16,m.iron);
    bar(point(x,ridge,crown),point(x,far,eave),.16,.16,m.iron);
    if(i===n)continue;
    const y=eave-.055, lo=x+.07,hi=x+pitch-.07, r=crown-.052;
    face(point(lo,near,y),point(hi,near,y),point(hi,ridge,r),point(lo,ridge,r));
    face(point(lo,ridge,r),point(hi,ridge,r),point(hi,far,y),point(lo,far,y));
    face(point(lo,near,foot+.10),point(hi,near,foot+.10),point(hi,near,y),point(lo,near,y));
    const threshold=door.includes(i)?3.18:foot+.10;
    const a=i===6?x:lo, d=i===5?x+pitch:hi;
    face(point(d,far,threshold),point(a,far,threshold),point(a,far,y),point(d,far,y));
  }
  for(const x of [left,right]){
    for(let i=1;i<=4;i++)b(m.iron,x,near+(far-near)*i/5,foot,.15,eave-foot,.12);
    face(point(x,near,foot+.10),point(x,far,foot+.10),point(x,far,eave-.06),point(x,near,eave-.06));
    panels.push(point(x,near,eave),point(x,far,eave),point(x,ridge,crown-.05));
  }
  put(m.canopyGlass||m.glass,tris(panels,true),'glass');
  for(const z of [near,far])b(m.iron,0,z,eave-.08,L+.20,.16,.18);
  b(m.iron,0,ridge,crown-.07,L+.16,.16,.18);

  const inset=safeInset(ring,.38);
  put(m.timber,ext([inset],foot,foot+.035),'ground');
  // Partial seating mezzanine instead of adding a made-up second storey over
  // the whole greenhouse. Remains inside the perimeter and below the glass.
  b(m.timber,-4.26,-.45,2.85,8.54,.21,7.04,'interior');
  for(let j=0;j<=3;j++)b(m.iron,-8.44+j*2.78,3.04,3.06,.06,.90,.07);
  b(m.iron,-4.26,3.04,3.95,8.54,.075,.078);
  // Public stair meets the east deck edge at x=0.01.
  const steps=15, stepLen=.255, top=3.06, start=.375, deck=.01;
  for(let i=0;i<steps;i++){
    const x=deck+(steps-i-.5)*stepLen, y=start+(i+1)*(top-start)/steps;
    b(m.timber,x,.94,y-.05,stepLen,.05,1.28,'interior');
  }
  for(const z of [.36,1.53]){
    const sx=deck+steps*stepLen;
    bar(point(sx,z,start+.94),point(deck,z,top+.94),.057,.055,m.iron);
    for(const t of [.10,.47,.94]){
      const x=sx+(deck-sx)*t,y=start+(top-start)*t;
      b(m.iron,x,z,y,.063,.91,.067);
    }
  }
  for(const x of [-6.70,-2.80,5.65]){
    b(m.iron,x,-.60,.375,.10,.72,.10,'interior');
    b(m.table,x,-.60,1.09,1.38,.076,.80,'interior');
    for(const side of [-1,1]){
      b(m.timber,x,-.60+side*.76,.74,.54,.07,.48,'interior');
      b(m.iron,x,-.60+side*.79,.375,.10,.365,.10,'interior');
    }
  }
  const rows=[];
  for(const z of [near+.74,far-.90]){
    for(let i=0;i<n;i++){
      if(z>0&&i>=5)continue;
      const u=left+(i+.50)*pitch, [x,w]=f.P(u,z);
      b(m.cream,u,z,.375,1.99,.49,1.04);
      b(m.soil,u,z,.865,1.83,.035,.8);
      for(let j=-1;j<=1;j++)rows.push([x+j*.57,.90,w,j*1.12,.66,.66,.71,.20,.40,.17,j?'shrubPucuk':'shrubPalm']);
    }
  }
  // Small physical brand above the cafe threshold. Olive, matte letters match
  // the operator artwork; exact support position is a model interpretation.
  b(m.cream,4.52,far-.12,3.18,4.70,.71,.16,'signage');
  label(f,4.52,far-.015,3.28,1,'KORI',.50,.074,m.olive,fid,{track:.19});
  // Shared directory: officially listed Saola, without assigning a guessed
  // exact shop façade to the restaurant elsewhere inside the park.
  b(m.iron,8.28,far-1.09,.375,.085,1.54,.38);
  b(m.cream,7.77,far-1.08,1.18,1.08,.56,.14,'signage');
  label(f,7.77,far-.999,1.41,1,'SAOLA',.112,.025,m.olive,fid,{track:.12});
  submitScbdPlanting(ctx,'scbd-kori-conservatory',rows);
  return true;
}
