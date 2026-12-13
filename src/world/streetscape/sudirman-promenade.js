import { computeTreeInstanceScale } from '../vegetation/tree-clearance.js';

// Section measured outwards from the road-facing edge of w998288836.
// These shoulder bays, unlike the old 22 m spacing, stop before every
// vehicle throat. All planting uses existing street batches and tree LOD.
export function putSudirmanPromenade(ctx,fid,M) {
  const plan=ctx.sudirmanFrontage;
  if(!plan?.beds.length || !ctx.roadIntel)return;
  const {frame,ext,box,quad,tris}=ctx.LK;
  const put=(m,g)=>ctx.LMK.put(m,g,fid);
  const rows=[], trees=ctx.state.EXTRA_TREES ||= [];
  const y=plan.walk.y0;
  const opts={driveOnly:false,maxDist:8};
  for(const {x,z,tx,tz,l,v,w,tree} of plan.beds) {
    const f=frame(x,z,Math.atan2(tz,tx));
    // Safety recheck against all live ribbons (including service, bike,
    // stairs and the gate spurs). Reject the entire bay, never clip a seat.
    const clear=(u,b)=>ctx.roadIntel.minGroundEdgeClearance(...f.P(u,b),opts);
    let ok=true;
    for(let i=0;i<=Math.ceil(l*2);i++) {
      const u=l*(2*i/Math.ceil(l*2)-1);
      if(clear(u,v)<=w+.2 || clear(u,1.55)<.45){ok=false;break;}
    }
    if(!ok)continue;
    const rim=v-w, cap=y+.395;
    const outline=(inset)=>{
      const a=l-inset,b=w-inset,c=.32-.5*inset;
      return [[-a+c,-b],[a-c,-b],[a,-b+c],[a,b-c],[a-c,b],[-a+c,b],[-a,b-c],[-a,-b+c]]
        .map(([u,d])=>f.P(u,v+d));
    };
    // Single chamfered andesite coping with recessed soil, not a green box.
    put(M.stone,ext([outline(0),outline(.14)],-.04,cap));
    put(M.soil,ext([outline(.14)],-.04,cap-.055));
    // The extra paved strip starts exactly at the public footway edge.
    // Taper at both ends. No double floor over the through-route.
    const slab=[[-l-.52,1.006],[l+.52,1.006],[l-.32,rim],[-l+.32,rim]];
    put(M.paving,ext([slab.map(p=>f.P(...p))],-.035,y));
    if(rim>2.3) {
      // Two bracket shoes carry a slatted timber seat on the back of
      // the wider pockets. Leave a clear standing strip at the front.
      for(const u of [-.81,.81])put(M.soil,box(f,u,rim-.26,y,.105,.35,.42));
      for(let j=0;j<4;j++)put(M.wood,box(f,0,rim-.107-j*.119,y+.35,2.19,.065,.101));
      const grille=[];
      for(const sign of [-1,1])for(let j=0;j<7;j++) {
        const a=sign*(1.31+j*.095),b=a+sign*.055;
        grille.push(...quad(...[[a,rim-.41],[b,rim-.41],[b,rim-.16],[a,rim-.16]].map(p=>f.P3(...p,y+.016))));
      }
      put(M.soil,tris(grille));
    }
    const [cx,cz]=f.P(0,v);
    if(tree && !trees.some(t=>t && Math.hypot(t[0]-cx,t[1]-cz)<5.5)) {
      // Limit crown even for a fully mature street tree. Keep the
      // Mandiri screen sightline and the stair/elevator foreground low.
      const scale=(tree==='glodokan' ? .74 : .58)/computeTreeInstanceScale(0,ctx.hj(cx,cz),1);
      trees.push([cx,cz,tree,scale,.72,2,cap-.055]);
    }
    const n=Math.ceil((2*l-1.2)/.82);
    for(let i=0;i<=n;i++){
      const u=(l-.6)*(2*i/n-1);
      if(tree && Math.abs(u)<.49)continue;
      const [px,pz]=f.P(u,v+.1*Math.sin(i)),h=ctx.hj(px,pz);
      const flower=(i===1||i===2) && w>.71;
      rows.push([px,cap-.055,pz,h*6.28,.76,.39+.19*h,.68,
        ...(flower?[.62,.27,.21,'shrubBloom']:[.15,.36+.08*h,.13,h<.42?'shrubGrass':'shrubPucuk'])]);
    }
  }
  if(rows.length)ctx.streetStreamer?.enqueueShrubs?.('scbd-idx-sequis-verge',rows);
}
