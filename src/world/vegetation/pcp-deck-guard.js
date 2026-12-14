// The two real planter lines in SCBD Lot 10, not a general height exemption.
// Both atlases share these quantised PCP footprints. Fail closed on a shifted
// owner, elevation, soil bed or oversized recipe. Only checked at submission.
export const isPcpDeck = key => key==='pcp-l7-planting'||key==='pcp-upper-view';

export function onPcpSoil(key,[x,y,z,,sx,sy,sz,,,,kind]) {
  if(!isPcpDeck(key)||kind!=='shrubPucuk'||Math.max(sx,sy,sz)>.9) return false;
  const club=key==='pcp-l7-planting';
  if(Math.abs(y-(club?32.20:180.86))>.015) return false;
  // Invert the bed frames authored in scbd-pcp-terrace and scbd-pcp-lot10.
  const dx=x+(club?2109.5:2108.75), dz=z-(club?4909.75:4872.375);
  const angle=club ? .018 : .025862815766;
  const c=Math.cos(angle),s=Math.sin(angle);
  const u=c*dx+s*dz,v=-s*dx+c*dz;
  if(!club) return Math.abs(v-26.7)<.16 && Math.abs(Math.abs(u)-10.9)<3.86;
  return Math.abs(v-5.1)<.32 &&
    (Math.abs(u+12)<5.93 || Math.abs(u-2.2)<6.22 || Math.abs(u-15.2)<4.82);
}
