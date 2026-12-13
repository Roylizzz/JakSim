import { civicKit } from './civic-kit.js';
import { tubeBetween } from '../arch/tectonic-kernel.js';

// An elongated white roof is visible between Enclek XIII and Al-Fauz.
// GMaps satellite at -6.17287,106.81795 (four manually read corners).
// The purpose, support style, and exact height are not established. Leave the
// roof trims 1.8 m at the southeast corner to clear the existing service road.
// Keep the ground open, without creating an enclosed building or named parking lot.
export const WALIKOTA_LIGHT_ROOF = [
  [-1042.67,-1236.05],[-1028.39,-1231.96],
  [-1040.49,-1199.19],[-1052.41,-1202.77],
];
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];

export function initWalikotaLightRoof(ctx) {
  const {LK,LMK,roadIntel}=ctx;
  const opts={driveOnly:false,maxDist:9};
  if(!roadIntel || WALIKOTA_LIGHT_ROOF.some(p=>roadIntel.minGroundEdgeClearance(...p,opts)<0.55)) return;
  const {solid,iron}=civicKit(ctx);
  const cloth=solid(0xd3d4cc,'walikota-light-roof',0.82);
  const seam=solid(0xbfc2ba,'walikota-light-roof-seam',0.82);
  const [a,b,c,d]=WALIKOTA_LIGHT_ROOF;
  // Let JakSim's native tree pass prune only this measured roof footprint.
  // Short XZ strips follow its skew rather than blanketing the nearby sidewalk.
  for(let z0=-1237;z0<-1197.4;z0+=2.5){
    const z1=Math.min(-1197.4,z0+2.5), xs=[];
    for(let i=0;i<4;i++) {
      const [x,z]=WALIKOTA_LIGHT_ROOF[i], [tx,tz]=WALIKOTA_LIGHT_ROOF[(i+1)%4];
      if(z>=z0-.82 && z<=z1+.82) xs.push(x);
      if(tz!==z) for(const k of [z0-.82,z1+.82]){
        const t=(k-z)/(tz-z);
        if(t>=0 && t<=1) xs.push(x+(tx-x)*t);
      }
    }
    if(xs.length) (ctx.CUSTOM_NO_TREE_RECTS ||= []).push([Math.min(...xs)-1.35,Math.max(...xs)+1.35,z0,z1]);
  }

  const p=(u,v,y)=>{
    const [x,z]=mix(mix(a,d,u),mix(b,c,u),v);
    return [x,y,z];
  };
  const eave=4.35, rise=1.05;
  const arc=v=>eave+rise*(4*v*(1-v));
  const panels=[[],[]], trim=[];
  const put=(m,g)=>LMK.put(m,g,-1);
  const tube=(m,a,b,r)=>put(m,tubeBetween(a,b,r,5));
  for(let i=0;i<9;i++){
    const u=i/9, u1=(i+1)/9;
    for(let j=0;j<8;j++){
      const v=j/8, v1=(j+1)/8;
      panels[0].push(...LK.quad(p(u,v,arc(v)),p(u,v1,arc(v1)),p(u1,v1,arc(v1)),p(u1,v,arc(v))));
      panels[1].push(...LK.quad(p(u1,v,arc(v)-0.045),p(u1,v1,arc(v1)-0.045),p(u,v1,arc(v1)-0.045),p(u,v,arc(v)-0.045)));
      if(i) trim.push(...LK.quad(p(u-.002,v,arc(v)+.012),p(u-.002,v1,arc(v1)+.012),p(u+.002,v1,arc(v1)+.012),p(u+.002,v,arc(v)+.012)));
    }
  }
  const lining=LK.tris(panels[1]), aPos=lining.attributes.position;
  // Toolkit lifts planar triangle normals to +Y. The roof underside must face down.
  for(let i=0;i<aPos.count;i+=3){
    const j=i+1,k=i+2, b=[aPos.getX(j),aPos.getY(j),aPos.getZ(j)];
    aPos.setXYZ(j,aPos.getX(k),aPos.getY(k),aPos.getZ(k)); aPos.setXYZ(k,...b);
  }
  lining.computeVertexNormals();
  put(cloth,LK.tris(panels[0])); put(seam,lining); put(seam,LK.tris(trim));
  for(const v of [0.025,0.975]){
    tube(seam,p(.016,v,eave-.02),p(.984,v,eave-.02),0.072);
    for(const u of [.07,.236,.402,.568,.734,.9]){
      // Keep support posts off the through lane and not on the utility annex.
      const [x,,z]=p(u,v,0);
      if(z<-1231 && x>-1040 && x<-1031) continue;
      tube(iron,p(u,v,.19),p(u,v,eave),.063);
      const dt=u>.5?-.035:.035;
      tube(iron,p(u,v,eave-.62),p(u+dt,v,eave-.04),.04);
    }
  }
  for(const u of [.07,.236,.402,.568,.734,.9]) for(let j=0;j<4;j++){
    const v=j/4,v1=(j+1)/4;
    tube(seam,p(u,v,arc(v)-.10),p(u,v1,arc(v1)-.10),.06);
  }
}
