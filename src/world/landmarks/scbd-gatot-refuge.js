import { tubeBetween } from '../arch/tectonic-kernel.js';

export const GATOT_REFUGE = Object.freeze({
  cross: Object.freeze([[-1411.5, 4406], [-1401, 4421.5]].map(Object.freeze)),
  roads: Object.freeze(['w652553883', 'w652553884']),
  source: 'https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=-6.22354,106.81481&heading=225',
});

// Mapped zebra midpoints fix the crossing line; May 2025 Street View
// fixes the tiled central refuge, tactile spine and short black bollards
// with yellow bands. Inferred widths/grades are constrained by both live
// carriageway edges. Both the grass and crossing stripes have other owners.
export function gatotRefugePlan(ctx) {
  const { roads, cross: [a,b] }=GATOT_REFUGE;
  const rows=roads.map(id=>ctx.ROADS?.find(r=>r.r?.id===id && !r.r.y && !r.r.underpass));
  if (rows.some(r=>!r) || !ctx.roadIntel || !ctx.LK) return null;
  const linked=ctx.WORLD_ANCHORS?.crosswalks||[];
  if (![a,b].every(p=>linked.some(c=>c.kind==='osm' && c.mid && Math.hypot(c.mid[0]-p[0],c.mid[1]-p[1])<1.5))) return null;
  const length=Math.hypot(b[0]-a[0],b[1]-a[1]), az=Math.atan2(b[1]-a[1],b[0]-a[0]);
  const fr=ctx.LK.frame(a[0],a[1],az);
  const ok=(u,v,pad=.11)=>ctx.roadIntel.minGroundEdgeClearance(...fr.P(u,v),{driveOnly:true,maxDist:10})>=pad;
  const half=1.9, valid=u=>[-half, -half/2, 0, half/2, half].every(v=>ok(u,v));
  if (!valid(length*.5)) return null;
  let lo=length*.5, hi=lo;
  while(lo>.1 && valid(lo-.1))lo-=.1;
  while(hi<length-.1 && valid(hi+.1))hi+=.1;
  lo=Math.max(lo,3.8);hi=Math.min(hi,14.42);
  if (hi-lo<3.8) return null;
  const y0=rows[0].y0 ?? .37, y1=rows[1].y0 ?? .37;
  const y=u=>y0+(y1-y0)*(u-lo)/(hi-lo)+.025+Math.min(.115,Math.min(u-lo,hi-u)*.11);
  return { fr,lo,hi,half,y,ok };
}

export function buildGatotRefuge(ctx, H) {
  const p=gatotRefugePlan(ctx);
  if (!p) return null;
  const { fr,lo,hi,half,y,ok }=p;
  const { quad,tris }=ctx.LK, { matScbdCream,matScbdSilver,matScbdDark,mat3DGold,matScbdWhite }=H;
  const fid=ctx.addFeat('m',{id:'scbd-gatot-pedestrian-refuge',n:'SCBD Westway · Gatot Subroto pedestrian refuge',note:'Two independent crossings meet a tiled, tactile refuge.'},fr.P((lo+hi)*.5,0),y((lo+hi)*.5)+.69);
  const top=[], clay=[], side=[], stripe=[], borders=[[],[]];
  const P=(u,v,h=0)=>fr.P3(u,v,y(u)+h);
  const floor=(list,a,b,c,d,h=0)=>list.push(...quad(P(a,c,h),P(a,d,h),P(b,d,h),P(b,c,h)));
  const lower=(u,v)=>fr.P3(u,v,-.07);
  const steps=Math.ceil((hi-lo)/.55);
  for(let i=0;i<steps;i++){
    const a=lo+(hi-lo)*i/steps,b=lo+(hi-lo)*(i+1)/steps;
    floor(side,a,b,-half,half,-.018);
    for(const [j,v] of [-half,half].entries()) {
      borders[i%2].push(...quad(P(a,v),lower(a,v),lower(b,v),P(b,v)));
      floor(borders[i%2],a,b,Math.min(v,v-(j?1:-1)*.11),Math.max(v,v-(j?1:-1)*.11),.002);
    }
    const c=a+.017,d=b-.017;
    if(d>c){
      for(const [i,v] of [-half+.13,-1.04,.19,1.04].entries()) {
        const edge=[-1.05,-.19,1.03,half-.13][i];
        floor(top,c,d,v,edge);
      }
      for(const sign of [-1,1]){
        const v=sign*(half-.13), e=sign*(half-.03);
        floor(clay,c,d,Math.min(v,e),Math.max(v,e),.003);
      }
      floor(stripe,c,d,-.178,.178,.002);
    }
  }
  for(const u of [lo,hi]) side.push(...quad(P(u,-half),lower(u,-half),lower(u,half),P(u,half)));
  ctx.LMK.put(ctx.matAndesite||matScbdSilver,tris(top),fid);
  ctx.LMK.put(ctx.matTerra||matScbdCream,tris(clay),fid);
  ctx.LMK.put(ctx.matDarkCharc||matScbdDark,tris([...side,...borders[0]],true),fid);
  ctx.LMK.put(ctx.matWhiteClean||matScbdWhite,tris(borders[1],true),fid);
  ctx.LMK.put(matScbdCream,tris(stripe),fid);
  const bollards=[];
  for(const [u,v] of [[lo+.66,1.64],[lo+1.51,1.64]]) {
    if(![[u-.1,v],[u+.1,v],[u,v-.1],[u,v+.1]].every(([a,b])=>ok(a,b,.13)))continue;
    const base=y(u), [x,z]=fr.P(u,v);
    const post=(m,a,b,r)=>ctx.LMK.put(m,tubeBetween([x,base+a,z],[x,base+b,z],r,8),fid);
    post(matScbdDark,0,.69,.086);post(ctx.spbuYel||mat3DGold,.58,.66,.088);
    bollards.push([u,v]);
  }
  return { fid,lo,hi,half,bollards };
}
