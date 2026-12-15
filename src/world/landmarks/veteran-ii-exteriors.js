import { pointInRing, distToRingBoundary } from '../arch/tectonic-kernel.js';

// Neutral exterior envelope for the visibly mapped small volumes and for
// the distinctive warm, wide roof. No layout, entry or tenant inference.
export function veteranIIEnvelope(ctx, b, mat, { h, roofKind='flat', floor=3.3, pitch=3.35, rise=1.75 }) {
  const { LMK } = ctx;
  const { fid, baseRing, ring } = b, r=baseRing||ring;
  const { ext, box, edges, frame, offR, safeInset, hollowParapet, polyLimasan }=ctx.LK;
  const { white, glass, metal, deck, stone, tile, fascia=white }=mat;
  const body = edges(r,2.6);
  LMK.put(stone,ext([r],-.15,.82),fid);
  LMK.put(glass,ext([safeInset(r,.62)],.81,h-.31),fid);
  for(let y=.88;y<h-.6;y+=floor) {
    LMK.put(white,ext([r],y,Math.min(h-.25,y+1.03)),fid);
    if(y>.9)LMK.put(fascia,ext([offR(r,.08)],y+.66,Math.min(h-.2,y+.8)),fid);
  }
  for(const e of body) {
    const f=frame(...e.fr.P(e.l/2,0),Math.atan2(-e.t[1],-e.t[0]));
    const n=Math.max(1,Math.round((e.l-.48)/pitch)),w=(e.l-.48)/n;
    for(let i=0;i<=n;i++) {
      const u=(i-n/2)*w;
      LMK.put(white,box(f,u,-.29,.81,(i===0||i===n) ? .78 : .44,h-1.04,.86),fid);
      if(i<n && w>2.25)
        LMK.put(metal,box(f,u+w/2,-.56,.82,.09,h-1.17,.16),fid);
    }
  }
  LMK.put(white,ext([offR(r,.14)],h-.51,h-.13),fid);
  if(roofKind==='flat'){
    LMK.put(deck,ext([safeInset(r,.13)],h-.23,h+.08),fid);
    LMK.put(fascia,hollowParapet(r,h-.19,h+.38,.14,.34),fid);
  } else {
    LMK.put(fascia,ext([offR(r,.27)],h-.18,h),fid);
    LMK.put(tile,polyLimasan(r,h-.01,rise,.25,Math.max(2.7,rise*3.85),1),fid);
  }
  const top=h+(roofKind==='flat' ? .38:rise+.03);
  if (ctx.FT?.[fid]) ctx.FT[fid].top = top;
  return {r,peak:top,fid,roofKind};
}

export const VETERAN_II_NORTH = 'w465344628';
export const VETERAN_II_SOUTH = 'w1059220028';

// Outside the public sidewalk ribbon, at the daylight edge of Veteran II.
// Keep adjacent lots independent. Nothing is placed along unnamed compounds'
// internal roads; they only serve as exclusion masks.
export function veteranIIVerge(ctx, allBuildings) {
  const { ROADS, roadIntel:intel } = ctx;
  if(!intel||!ROADS)return [];
  const p=[];
  const width=1.22, offset=3.69; // existing 3m street + 2.10m walk
  for(const id of [VETERAN_II_NORTH,VETERAN_II_SOUTH]) {
    const rd=ROADS.find(r=>r.r.id===id);
    if(!rd)continue;
    const {pl}=rd;
    for(let s=0;s<pl.L;s+=4){
      const q=pl.at(Math.min(pl.L,s+4));
      const a=pl.at(s);
      if (a[1]<-1607||a[1]>-1385||q[1]<-1607||q[1]>-1385) continue;
      const [x0,z0,tx0,tz0]=a,[x1,z1,tx1,tz1]=q;
      const x=(x0+x1)/2,z=(z0+z1)/2,len=Math.hypot(x1-x0,z1-z0);
      if(len<.9)continue;
      const tx=(x1-x0)/len,tz=(z1-z0)/len;
      for(const side of [-1,1]){
        const cx=x-tz*side*(offset+width/2),cz=z+tx*side*(offset+width/2);
        const r=[[x0-tz0*side*offset,z0+tx0*side*offset],[x1-tz1*side*offset,z1+tx1*side*offset],
          [x1-tz1*side*(offset+width),z1+tx1*side*(offset+width)],[x0-tz0*side*(offset+width),z0+tx0*side*(offset+width)]];
        if(intel.findGroundRoadAtFootprint(cx,cz,tx,tz,len*.52,width*.55,.32,false))continue;
        if(r.some(([x,z])=>allBuildings.some(b=>pointInRing(x,z,b)||distToRingBoundary(x,z,b)<.35)))continue;
        p.push({r,id,side,len,cx,cz,tx,tz,s,kind:(side===1||Math.floor(s/12)%2===0)?"verge":"paving"});
      }
    }
  }
  return p;
}
