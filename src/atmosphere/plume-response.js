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
    const d=Math.max(1,Math.hypot(x,y,z)), reach=85+c.effR*.65;
    const crest=k*Math.exp(-(((d-p.w)/reach)**2))*Math.min(1,p.w/d);
    const wake=k*Math.max(0,1-d/Math.max(1,p.w+reach))*Math.exp(-Math.max(0,p.w-d)/480)*Math.min(1,p.w/Math.max(40,d));
    const push=crest*78+wake*62;
    dx+=x/d*push; dz+=z/d*push; lift+=y/d*(crest*42+wake*28);
  }
  // 3D meteor entry Mach-cone wake: shoves clouds perpendicular to the oblique
  // trajectory plus forward momentum drag when piercing the cloud deck.
  const mPos = u.uMeteorEntryPos?.value, mDir = u.uMeteorEntryDir?.value, mK = u.uMeteorEntryK?.value;
  if (mPos && mDir && mK && mK.x > 0.01 && mK.y > 1) {
    const rx = c.x - mPos.x, ry = c.baseY - mPos.y, rz = c.z - mPos.z;
    // Trajectory extends backward from tip along -mDir for length mK.y.
    const back = -(rx * mDir.x + ry * mDir.y + rz * mDir.z);
    if (back > -120 && back < mK.y + 120) {
      const along = Math.max(0, Math.min(mK.y, back));
      const px = rx + mDir.x * along, py = ry + mDir.y * along, pz = rz + mDir.z * along;
      const dist = Math.max(1, Math.hypot(px, py, pz));
      const coneR = mPos.w * (3.2 + .16 * Math.min(along, 650)) + 16 * mDir.w + c.effR * .75;
      if (dist < coneR * 2.2) {
        const w = mK.x * Math.exp(-((dist / coneR) ** 2)) * Math.exp(-mDir.w / 26);
        const shove = w * (95 + 48 * mK.z);
        dx += (px / dist) * shove + mDir.x * w * 38;
        dz += (pz / dist) * shove + mDir.z * w * 38;
        lift += (py / dist) * shove * .55 + mDir.y * w * 24;
      }
    }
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
  // Nuclear shell (uAirClear: centre, radius; uAirClearP: max radius,
  // refill, on). The crest throws the cloud outward and up; the air it
  // displaced stays displaced while the layer refills, so a cloud is
  // shoved aside for the life of the event rather than springing back.
  const clear = u.uAirClear?.value, clearP = u.uAirClearP?.value;
  if (clear && clearP?.z > 0 && clear.w > 0) {
    const x=c.x-clear.x, z=c.z-clear.z, y=c.baseY-clear.y;
    const d=Math.max(1,Math.hypot(x,z)), d3=Math.hypot(d,y);
    const R=clear.w, width=90+c.effR*.5;
    const reached=Math.min(1,Math.max(0,(R-d3)/width+.5));
    const strength=Math.max(0,1-d3/(clearP.x*1.35));
    const crest=Math.exp(-(((d3-R)/width)**2));
    const shove=(reached*(.35+.65*clearP.y)*260+crest*220)*strength;
    dx+=x/d*shove; dz+=z/d*shove;
    lift+=(crest*90+reached*40)*strength;
  }
  const follow = (a,b) => a+(b-a)*-Math.expm1(-dt*(Math.abs(b)>Math.abs(a)?5:.53));
  c.plumeX=follow(c.plumeX||0,dx);
  c.plumeZ=follow(c.plumeZ||0,dz);
  c.plumeLift=follow(c.plumeLift||0,lift);
}
