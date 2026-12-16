// Visible left/rear exterior ground only. Surface runs are traced to the
// Esri aerial, then tested against the pre-existing road and bank boundaries.
// Their ownership/access and contents are not inferred from an overhead image.
export const BI_REAR_VEGETATED_RECT = Object.freeze([-1063,-1024,-279,-258]);
export const BI_REAR_YAW=.285;
export const BI_REAR_CENTRE=Object.freeze([-1043,-268]);
export const BI_REAR_EDGE=Object.freeze([
  [-1073.6,-299.8],[-1058.1,-296.3],[-1041.6,-291.65],[-1025.4,-288.23],
]);
export const BI_REAR_TREES=Object.freeze([
  [-1101.2,-285.35,'ketapang_tier',.72,.6,3],
  [-1091.1,-282.1,'ketapang_tier',.69,1.1,3],
  [-1078.1,-280.45,'ketapang_tier',.68,.9,3],
  [-1041.2,-173.2,'trembesi',.86,.8,3],
  [-1034.4,-167.0,'ketapang_tier',.77,.2,3],
]);

// A short property-edge apron is deliberately separated from any access
// graph. Existing public alley routing, water surface, and retaining walls
// keep their own owners.
export function buildBiRearParcels(ctx,m) {
  const {LMK,LK}=ctx;
  const f=LK.frame(...BI_REAR_CENTRE,BI_REAR_YAW);
  const place=(mat,frame,u,v,y,w,h,d)=>LMK.put(mat,LK.box(frame,u,v,y,w,h,d),-1,{keepMacro:true});
  const footprint=ps=>ps.map(([u,v])=>f.P(u,v));
  const poly=(mat,rg,y,t)=>LMK.put(mat,LK.ext([rg],y,t),-1,{keepMacro:true});
  const yard=footprint([[-22,-9.25],[22,-8.6],[21,5.65],[-10,6.65],[-21.65,6.1]]);
  poly(m.soil,yard,.035,.085);

  // Long contrast between worn pavers along the edge and the repeated
  // planted strips visible within this parcel. No parking stalls, purposes,
  // ownership, visitor route or tenant identity invented here.
  place(m.pave,f,0,-7.64,.078,40.4,.058,1.64);
  place(m.pave,f,-.6,5.0,.078,40.7,.052,1.20);
  for(const u of [-20.38,20.0])place(m.pave,f,u,-1.22,.078,1.07,.052,11.18);
  place(m.edge,f,0,-8.66,.056,42.1,.101,.17);

  const shrubs=[];
  for(let i=0;i<12;i++){
    const u=-18.6+i*3.31;
    const dn=9.7-(i%4)*.37;
    place(i%3===1?m.lightEarth:m.mulch,f,u,-1.2,.077,1.79,.121,dn);
    // Use the stock shrub instances rather than overlapping primitive green
    // volumes. Don't block the hardscape or the lower cross-strip.
    const n=5-(i%3===0?1:0);
    for(let j=0;j<n;j++){
      const v=-1.3+((j+.5)/n-.5)*(dn-.42);
      const [x,z]=f.P(u+(j%2===1?.17:-.12),v);
      const s=.68+.07*((i*3+j)%4);
      shrubs.push([x,.199,z,.27+i*.27+j*.35,s,.51+j%3*.07,s*.95,.25,.44,.10,
        i%3===1?'shrubGrass':j%3===1?'shrubPucuk':'shrub']);
    }
  }

  // Parcel edge near the hospital's rear trees. Scissor the ribbon between
  // source ways instead of copying a generic court, sign, gate or bollards.
  const edge=BI_REAR_EDGE;
  const n=edge.map(([x,z],i)=>{
    const p=edge[Math.max(0,i-1)],q=edge[Math.min(i+1,edge.length-1)];
    const L=Math.hypot(q[0]-p[0],q[1]-p[1]);
    return [-(q[1]-p[1])/L,(q[0]-p[0])/L];
  });
  const side=(d)=>edge.map(([x,z],i)=>[x+d*n[i][0],z+d*n[i][1]]);
  poly(m.pave,[...side(-.74),...side(.74).reverse()],.038,.087);
  poly(m.edge,[...side(.68),...side(.84).reverse()],.062,.141);

  // Small plants in two locations where street meets dense bank foliage.
  // The river is still open underneath: no continuous strip over the bank.
  for (const [x,z,yaw,l,w] of [[-1091.1,-282.1,.35,5.2,1.3],[-1041.2,-173.2,.53,6,1.42]]) {
    const fr=LK.frame(x,z,yaw);
    place(m.soil,fr,0,0,.045,l,.075,w);
    place(m.edge,fr,0,w/2,.057,l,.09,.13);
    for(let i=0;i<4;i++){
      const [xx,zz]=fr.P((i/3-.5)*(l-1.4),.14);
      shrubs.push([xx,.12,zz,.5+i*.45,.74,.57,.72,.26,.43,.1,
        i%2?'shrubGrass':'shrub']);
    }
  }
  ctx.state.EXTRA_TREES.push(...BI_REAR_TREES);
  if(ctx.streetStreamer?.enqueueShrubs)ctx.streetStreamer.enqueueShrubs('bi-rear-cideng-belt',shrubs);
  else ((globalThis.window??globalThis).__EXTRA_SHRUBS??=[]).push(...shrubs);
}

