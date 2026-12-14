import { PLINTH_EMBED_Y } from '../arch/tectonic-kernel.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { submitScbdPlanting } from './scbd-planting-batch.js';

// East side of the D8 service road, NOT Jalan Tulodong Atas. The atlas
// establishes the road alignment and the low roofs behind it. Wall,
// planting bays and furniture are interpretations, not surveyed positions.
export function buildDistrict8EastWalk(ctx,p,m) {
  const {frame,box,cyl,quad,tris}=ctx.LK;
  const f=frame(p.cx,p.cz,p.ang), end=p.W/2, west=-p.L/2, east=p.L/2;
  const B=(mat,...args)=>ctx.LMK.put(mat,box(f,...args),-1);
  const rows=[];
  registerParcelExclusion(ctx,p.cx,p.cz,east,end,p.ang,'district8-east-walk');

  // Cull only the walking line. At this bearing, 6 m slices project
  // <=1.33 m into the east bed, leaving the trunk row at u=1.63 clear.
  const bounds=ctx.CUSTOM_NO_TREE_RECTS ||= [];
  for(let v=-end;v<end;v+=6) {
    const [x0]=f.P(west,v+6),[x1]=f.P(0,v);
    bounds.push([x0,x1,f.P(west,v)[1],f.P(0,v+6)[1]]);
  }
  // 0.30 m service pavement, two landings and a 5% rise at each end.
  // No kerb, lamp or planting across the walking line. Keep the existing drive.
  const y=.45, grade=PLINTH_EMBED_Y;
  B(m.pave,0,0,grade,p.L,y-grade,p.W-6);
  for (const s of [-1,1]) {
    const a=f.P3(west,s*(end-3),y),b=f.P3(east,s*(end-3),y);
    const c=f.P3(east,s*end,.30),d=f.P3(west,s*end,.30);
    const low=([x,,z])=>[x,grade,z];
    ctx.LMK.put(m.pave,tris([...quad(a,b,c,d),...quad(b,low(b),low(c),c),
      ...quad(d,low(d),low(a),a),...quad(c,low(c),low(d),d)],true),-1);
  }
  for(let v=-end+4;v<end-3;v+=2)
    B((v/2)%2?m.dark:m.cream,west+.14,v,y-.03,.28,.058,1.985);

  // Wall stops before the returns. One strip of native foliage sits on
  // its road side; the former double hedge cut the pavement in two.
  const wall=east-.26;
  B(m.concrete,wall,0,y-.04,.22,2.11,p.W-8);
  B(m.stone,wall,0,y+2.07,.33,.115,p.W-7.8);
  for(let v=-end+4;v<=end-4;v+=5) B(m.concrete,wall,v,y,.4,2.07,.25);
  for(let i=0;i<9;i++) {
    const v=Math.max(-46,Math.min(46,(i-4)*12)),u=1.63;
    B(m.stone,u,v,y,2.42,.31,9.05);
    B(m.soil,u,v,y+.30,2.18,.052,8.81);
    const [x,z]=f.P(u,v);
    // Mode 2 preserves these curated trees through subsequent zone flushes.
    ctx.state.EXTRA_TREES.push([x,z,i%3===1 ? 2 : 11,i%3===1 ? .77 : .65,.40,2,y+.35]);
    for(let j=-4;j<=4;j++) {
      if(!j)continue;
      const [px,pz]=f.P(u+j%2*.24,v+j);
      rows.push([px,y+.35,pz,j*1.72,.93,j%2 ? .72 : .59,.96,.30,.47,.14,
        j%2?'shrubPucuk':'shrubGrass']);
    }
    if(i%2===1) {
      // A bench on the planter curb faces towards the service lane.
      for (const dv of [-.92,.92]) B(m.dark,.27,v+dv,y,.47,.39,.11);
      for (const du of [.10,.28,.46]) B(m.teak,du,v,y+.39,.156,.075,2.33);
    } else {
      const [lx,lz]=f.P(west+.66,v);
      ctx.LMK.put(m.dark,cyl(lx,lz,y,4.4,.09,.06,7),-1);
      B(m.dark,west+1.04,v,y+4.37,.9,.11,.16);
      B(m.light,west+1.20,v,y+4.30,.51,.074,.145);
      if(Array.isArray(ctx.LAMPS)) ctx.LAMPS.push([lx,lz,15]);
    }
  }
  submitScbdPlanting(ctx,'district8-east',rows);
}
