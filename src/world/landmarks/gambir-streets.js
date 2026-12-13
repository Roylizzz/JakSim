import { civicKit } from './civic-kit.js';
import { pointInRing, distToRingBoundary } from '../arch/tectonic-kernel.js';
import { GAMBIR_FRONTAGE, gambirGates } from '../streetscape/gambir-crossovers.js';

// April 2025 Street View: rose paving, yellow tactile strip, short black
// roadside railing opposite the clinic. No centre paint or copied BRT stops.
// https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=-6.17050,106.81925&heading=120
// Covered drains: https://www.beritajakarta.id/read/105850/
// Runs, grate pitch and panel sizes inferred. Keep the native black/white
// kerb, inlet line, outer drain lids, Krukut revetment, utility poles and stops.
// Side is LK.frame +v; for eastbound Tanah Abang I positive faces south.
const WALKS = new Map([
  [GAMBIR_FRONTAGE, [1,-1]], // Camat / clinic, facing Suryopranoto's back lane
  ['w28934608', [1,-1]],     // clinic bend to library, stop before Prasasti
  ['w28934611', [-1]],       // one bank only; north edge touches Krukut
  ['w594008569', [1]],       // outside of the curved commercial service lane
]);

export function initGambirStreets(ctx, kit = civicKit(ctx)) {
  const {LK, LMK, ROADS, roadIntel, Qd, REC, pts2}=ctx;
  if (!roadIntel || !ROADS) return;
  const roads=ROADS.filter(({r})=>WALKS.has(r.id) && !r.y && !r.underpass);
  if (!roads.length) return;
  const water=REC.w.find(w=>w.id==='w562357833');
  const river=water && pts2(water.p);
  // Before inBld is available: reject close corners and whole slab diagonals.
  const walls=[];
  for (const r of REC.b) {
    const p=r.r?.[0];
    if (!p || p[0]*Qd<-1140 || p[0]*Qd>-660 || p[1]*Qd<-1670 || p[1]*Qd>-1210) continue;
    const ring=pts2(p);
    const xs=ring.map(v=>v[0]), zs=ring.map(v=>v[1]);
    walls.push({ring,l:Math.min(...xs)-1.4,r:Math.max(...xs)+1.4,t:Math.min(...zs)-1.4,b:Math.max(...zs)+1.4});
  }
  const blocked=(x,z)=>{
    if (walls.some(w=>x>w.l && x<w.r && z>w.t && z<w.b &&
        (pointInRing(x,z,w.ring) || distToRingBoundary(x,z,w.ring)<1.26))) return true;
    for (let i=1; river && i<river.length; i++) {
      const [a,b]=river[i-1], dx=river[i][0]-a, dz=river[i][1]-b;
      const t=Math.min(1,Math.max(0,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz || 1)));
      if (Math.hypot(x-a-dx*t,z-b-dz*t)<water.w/2+1.95) return true;
    }
    return false;
  };
  const rose=kit.solid(0xb48072,'gambirPaver',0.89);
  const guide=kit.solid(0xe0b240,'gambirGuide',0.81);
  const batches=new Map();
  const panel=(material,...ps)=>{
    if (!batches.has(material)) batches.set(material,[]);
    batches.get(material).push(...LK.quad(...ps));
  };
  const foot=([x,,z])=>[x,-.08,z];
  const all={driveOnly:false,maxDist:5};
  for (const rd of roads) for (const side of WALKS.get(rd.r.id)) {
    const {r,pl,y0}=rd;
    const wall=(p,q)=>side>0 ? panel(kit.deck,p,q,foot(q),foot(p))
      : panel(kit.deck,q,p,foot(p),foot(q));
    const primary=r.id===GAMBIR_FRONTAGE, canal=r.id==='w594008569';
    const tactile=primary || r.id==='w28934608';
    const offset=canal ? 1.09 : 1.38;
    const others={...all,excludeIds:new Set([r.id])};
    const gates=side===1 ? gambirGates(rd) : [];
    const stations=[];
    const stop=r.id==='w28934608' ? Math.min(109,pl.L-48) : pl.L-(canal ? 17 : 4);
    for(let s=r.id==='w28934611' ? 86 : 4; s<=stop; s+=1.8) {
      if (gates.every(([a,b])=>s<a-.40 || s>b+.40)) stations.push(s);
    }
    for (const [a,b] of gates) stations.push(a,(a+b)/2,b);
    stations.sort((a,b)=>a-b);
    const at=(s)=>{
      const a=pl.at(s-.6), b=pl.at(s+.6), [x,z]=pl.at(s);
      const f=LK.frame(x,z,Math.atan2(b[1]-a[1],b[0]-a[0]));
      return (v,y)=>f.P3(0,side*(r.w/2+v),y);
    };
    let last=null, railEnd=-1;
    const close=()=>{ if (last) wall(...last); last=null; };
    for(let i=1; i<stations.length; i++) {
      const s=stations[i-1], t=stations[i], mid=(s+t)/2;
      const cross=gates.some(([a,b])=>mid>a && mid<b);
      const a=at(s), b=at(t), m=at(mid);
      const lip=cross ? 0.05 : 0.345;
      const [x,,z]=m((lip+offset)/2,0);
      const gap=roadIntel.minGroundEdgeClearance(x,z,others);
      if (gap<1.92 || blocked(x,z)) { close(); continue; }
      const height=v=>cross ? y0+.01+(.265-y0-.01)*(v-lip)/(offset-lip)
        : .265+.012*(offset-v);
      const left=a(lip,height(lip)), right=b(lip,height(lip));
      const back=a(offset,height(offset)), end=b(offset,height(offset));
      if ([left,right,back,end].some(([u,,v])=>roadIntel.minGroundEdgeClearance(u,v,all)<(cross ? .033 : .292))) { close(); continue; }
      const band=(mat,v,w,rise=0,fall=0)=>{
        const h=height(v)+rise,k=height(w)+fall;
        panel(mat,a(v,h),b(v,h),b(w,k),a(w,k));
      };
      if (cross) {
        // A continuous ruled driveway, flush to both the road and the parcel.
        band(kit.tones[0],lip,offset);
      } else {
        const grate=i%9===4 && gap>3;
        // The guide replaces the pavers beneath it. A shallow ridge and
        // matching joints avoid a hovering second surface during camera pans.
        if (tactile) {
          const warning=gap<3.8 || gates.some(([u,v])=>t===u || s===v);
          const lo=warning ? .715 : .815, hi=warning ? 1.19 : 1.065;
          const paving=i%5===2 ? kit.brick : rose;
          band(paving,.59,lo);
          band(guide,lo,.94,0,.016);
          band(guide,.94,hi,.016,0);
          band(paving,hi,offset);
        } else band(kit.tones[0],.59,offset);
        if (grate) {
          let l=a;
          for (let j=1;j<=11;j++) {
            const h=j===11 ? b : at(s+(t-s)*j/11);
            panel(j%2?kit.iron:kit.tones[0],l(lip,height(lip)),h(lip,height(lip)),h(.59,height(.59)),l(.59,height(.59)));
            l=h;
          }
        } else band(kit.deck,lip,.59);
        // Keep the rail off the tactile line and break before the lane mouths.
        if (primary && side<0 && gap>3.5 && [-947,-925,-902].some(c=>Math.abs(c-x)<5.5)) {
          const beam=(l,h,v,w,y,k)=>{
            const p=l(v,y),q=h(v,y),u=h(w,y),v0=l(w,y);
            const top=([x,,z])=>[x,k,z];
            panel(kit.iron,top(p),top(q),top(u),top(v0));
            for(const [c,d] of [[p,q],[q,u],[u,v0],[v0,p]]) panel(kit.iron,c,d,top(d),top(c));
          };
          for (const g of railEnd===s ? [t-.045] : [s+.045,t-.045])
            beam(at(g-.041),at(g+.041),.402,.493,.263,1.145);
          for (const y of [.61,1.066]) beam(at(s+.003),at(t-.003),.415,.48,y,y+.057);
          railEnd=t;
        }
      }
      if (!last) wall(back,left);
      else if (Math.abs(left[1]-last[0][1])>.016) {
        const [high,low]=cross ? [[left,back],last] : [last,[left,back]];
        // Both rear corners meet at the same elevation; a single triangle
        // closes the lip without coplanar end caps.
        batches.get(kit.deck).push(...(cross?[high[0],low[0],high[1]]:[high[0],high[1],low[0]]));
        const toe=[high[0][0],low[0][1],high[0][2]];
        if (cross) wall(toe,low[0]); else wall(low[0],toe);
      }
      wall(left,right); wall(end,back);
      last=[right,end];
    }
    close();
  }
  for (const [mat,pts] of batches) LMK.put(mat,LK.tris(pts),-1);
}
