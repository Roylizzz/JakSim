// Displace the render footprint and shadow together. Keep weather advection
// independent so a reset or a passing plume cannot teleport a cloud family.
export function displaceCloud(c, u, dt) {
  let dx = 0, dz = 0, lift = 0;
  const plumes = u.uPlume.value, tops = u.uPlumeTop.value;
  const pulses = u.uAirPulse.value, power = u.uAirPower.value;
  for (let i=0; i<pulses.length; i++) {
    const p = pulses[i], k = power.getComponent(i);
    if (!k || !p.w) continue;
    const x=c.x-p.x, z=c.z-p.z, y=c.baseY-p.y;
    const d=Math.max(1,Math.hypot(x,y,z)), reach=70+c.effR*.6;
    const wave=k*Math.exp(-(((d-p.w)/reach)**2))*Math.min(1,p.w/d);
    dx+=x/d*wave*53; dz+=z/d*wave*53; lift+=y/d*wave*30;
  }
  for (let i=0; i<plumes.length; i++) {
    const p=plumes[i], top=tops[i];
    if (!p.w) break;
    const x=c.x-p.x, z=c.z-p.y, d=Math.hypot(x,z);
    const reach=Math.max(p.z*2,top.y)+c.effR*.8;
    const penetration=Math.min(1,Math.max(0,(top.x-c.baseY+30)/100));
    const k=p.w*penetration*Math.max(0,1-(d/reach)**2)**2;
    const push=k*(p.z*.85+top.y*top.w*.36)/Math.max(1,d);
    dx+=(x-z*.22)*push; dz+=(z+x*.22)*push;
    lift+=k*p.z*.54;
  }
  const follow = (a,b) => a+(b-a)*-Math.expm1(-dt*(Math.abs(b)>Math.abs(a)?5:.53));
  c.plumeX=follow(c.plumeX||0,dx);
  c.plumeZ=follow(c.plumeZ||0,dz);
  c.plumeLift=follow(c.plumeLift||0,lift);
}
