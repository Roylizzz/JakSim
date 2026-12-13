import { mergeParts } from '../arch/tectonic-kernel.js';
import { put3DText } from './text-3d.js';

// Branch-specific views: arched bamboo structure, open table bays and woven lights.
// https://kr.trip.com/moments/detail/jakarta-435-142306460/
// https://restaurantguru.com/Kampung-Kecil-Abdul-Muis-Central-Jakarta
// OSM street frame w386578298 / w496643317; keep the east parking loop
// w1369613256 open. No fictitious building IDs or replacement home footprints.
// https://kampungkecilrestaurant.com/cabang/jakarta-abdulmuis/ : branch, bamboo and wood.
// https://www.google.com/maps/@-6.17266,106.81968,195m/data=!3m1!1e3 : large NW oval,
// smaller eastern cap, stepped slate covers to the south, light thin western cover and paved east approach. Individual bays,
// roof curves and planting positions are interpretations, not surveyed boundaries.
export function prasastiSurroundings(ctx, palette, tree, shrub, laneWidth) {
  const { frame, box, cyl, quad, tris } = ctx.LK;
  const { paving, stone, timber, thatch, fascia, clay, tin, dark, light, ground } = palette;
  const site = frame(-806,-1253,0.31);
  const put = (m,g) => ctx.LMK.put(m,g,-1);
  const slab = (m,u,v,y,w,h,d) => put(m,box(site,u,v,y,w,h,d));

  // Reuse the existing lot deck (0.215 m). East approach meets the drive, not
  // the continuous street fence. Cross paths connect every elevated deck.
  slab(paving,-1,-1,0.215,36,0.05,34);
  slab(stone,-1,-1.5,0.265,36,0.035,2.6);
  // Splay the last 2.5 m of paving to the actual skew service lane. Its
  // 3.2 m lane (3.5 m canonical) runs from (-781.5,-1263.5) to (-787.5,-1239.5).
  const trim = (laneWidth-3.2)*0.501;
  const apron = [[17,-2.8],[19.43-trim,-3.2],[19.65-trim,0.2],[17,-0.2]];
  put(stone,ctx.LK.ext([apron.map(p=>site.P(...p))],0,0.30));

  slab(stone,-3,5.85,0.265,2.1,0.035,12.1);

  // A shared arrival spine serves all dining sectors. The sectors describe
  // one restaurant, not new discoverable buildings. Roof heights, table
  // positions and entrance lettering are interpretations of the branch photos.
  const details = new Map();
  function detail(mat,geom) {
    if (!details.has(mat)) details.set(mat,[]);
    details.get(mat).push(geom);
  }
  const piece=(m,...args)=>detail(m,box(site,...args));
  const pole=(m,u,v,y,h,r)=>detail(m,cyl(...site.P(u,v),y,h,r,r*0.9,7));
  // One long arched roof lobe at a time. A narrow offset ridge, diving
  // shoulders and a lifted aisle eave give the thatch a directional profile.
  function hall(u,v,w,d,rise,lean,round=false) {
    const a=w/2, b=d/2, toAisle=v<0?1:-1;
    const N=24, eaves=[], skirts=[], top=[], bamboo=[];
    const rim=(xScale,zScale,lift)=>Array.from({length:N},(_,i)=>{
      const t=2*Math.PI*i/N;
      const rounded=n=>Math.sign(n)*Math.abs(n)**(round?1:.70);
      const x=rounded(Math.cos(t)), z=rounded(Math.sin(t));
      const y=3.22+rise*lift+0.52*(1-lift)*(1-x*x)*(1+z*toAisle)*0.5+0.12*x*lean;
      return site.P3(u+a*x*xScale+lean*lift,v+b*z*zScale-0.44*lift*toAisle,y);
    });
    const rings=round ? [rim(1,1,0),rim(.89,.89,.16),rim(.61,.61,.55),rim(.27,.27,.89),rim(.10,.10,1)] : [rim(1,1,0),rim(0.94,0.90,0.055),rim(0.80,0.58,0.36),
                 rim(0.61,0.30,0.76),rim(0.51,0.105,0.955),rim(0.48,0.035,1)];
    const down=([x,y,z],h)=>[x,y-h,z];
    for (let i=0;i<N;i++) {
      const j=(i+1)%N;
      for(let k=0;k<rings.length-1;k++){
        const p=rings[k],q=rings[k+1];
        top.push(...quad(p[i],q[i],q[j],p[j]));
      }
      const p=rings[0][i], q=rings[0][j];
      eaves.push(...quad(p,q,down(q,.19),down(p,.19)));
      skirts.push(...quad(down(p,.19),down(q,.19),down(rings[1][j],.21),down(rings[1][i],.21)));
      // Short visible tied ends below the woven fascia.
      if (i%2===0) {
        const mix=(P,Q,t)=>P.map((n,k)=>n+(Q[k]-n)*t);
        const l=down(p,.20),r=down(mix(p,q,.13),.20);
        bamboo.push(...quad(l,r,down(r,.14),down(l,.14)));
      }
    }
    const crown=rings.at(-1);
    for(let i=1;i<N-1;i++) top.push(crown[0],crown[i],crown[i+1]);
    put(thatch,tris(top));
    detail(fascia,tris(eaves,true));
    detail(timber,tris([...skirts,...bamboo],true));
    slab(timber,u,v,0.265,w-2.4,0.21,d-2.4);
    const porch=v+toAisle*(b-1.2);
    const landing=-2.80;
    // A level footpath bridges the actual gap to the central crosswalk.
    const gap=Math.abs(landing-porch);
    piece(paving,u,(landing+porch)/2,.265,2.15,.035,gap);
    piece(stone,u,porch+toAisle*.19,.30,2.10,.085,.38);
    // Open truss line at the basket suspension, sitting on both post pairs.
    piece(fascia,u,v,3.86,w-3.90,.16,.19);
    const half=w*.19;
    for(const sign of [-1,1]) {
      const end=u+sign*(a-2.05);
      piece(timber,end,v,3.035,.19,.19,d-3.40);
      pole(timber,end,v,3.22,.64,.105);
      // Two bowed bamboo knees over the platform; keep the centre open.
      for(const side of [-1,1]) {
        const edge=v+side*(b-1.83);
        pole(timber,end,edge,.475,2.65,.135);
        const upper=site.P3(end,edge,3.05);
        const far=site.P3(end-sign*1.50,edge,3.43);
        const mid=site.P3(end-sign*.49,edge,3.30);
        const foot=site.P3(end,edge,2.03);
        detail(timber,tris([...quad(foot,mid,down(mid,.15),down(foot,.38)),
          ...quad(mid,far,down(far,.11),down(mid,.15)),...quad(upper,far,down(far,.10),down(upper,.11))],true));
        piece(timber,end,edge,1.10,.32,.12,.32);
      }
      // Raised terrace, cane guard and slatted tables with paired benches.
      piece(timber,end+sign*.63,v,.48,.105,.69,d-4.1);
      const tx=u+sign*half;
      for(const dz of [-1.22,1.22]) {
        piece(fascia,tx,v+dz,.475,.31,.63,.36);
        piece(timber,tx,v+dz,1.105,1.64,.095,.92);
        for(const side of [-1,1]) piece(timber,tx,v+dz+side*.75,.475,1.46,.37,.31);
      }
      // A suspended rattan basket, not a halo at ground level.
      const py=2.60+sign*.10;
      pole(fascia,tx,v,py+.21,3.68-py,.027);
      const basket=[];
      for(let i=0;i<8;i++){
        const at=(k,r,dy)=>site.P3(tx+Math.cos(k*Math.PI/4)*r,v+Math.sin(k*Math.PI/4)*r,py+dy);
        basket.push(...quad(at(i,.13,-.22),at(i+1,.13,-.22),at(i+1,.265,0),at(i,.265,0)),
          ...quad(at(i,.265,0),at(i+1,.265,0),at(i+1,.085,.22),at(i,.085,.22)));
      }
      detail(light,tris(basket,true));
    }
  }
  hall(-5.38,-9.8,18.65,16.2,3.52,-.76);
  hall(9.7,-8.25,9.85,9.85,2.5,.04,true);

  // Pale west strip and two dark lean-to wings at different setbacks.
  // Pitched thin skins, turned fascias and deep open fronts avoid fake housing.
  function leanTo(u,v,w,d,base,drop,material) {
    const left=u-w/2,right=u+w/2,near=v-d/2,far=v+d/2;
    const at=(x,z)=>site.P3(x,z,base-drop*(z-near)/d);
    const loop=[at(left,near),at(right,near),at(right,far),at(left,far)];
    put(material,tris(quad(...loop)));
    const sides=[],below=([x,y,z])=>[x,y-.18,z];
    loop.forEach((p,i)=>{const q=loop[(i+1)%4];sides.push(...quad(p,q,below(q),below(p)));});
    detail(fascia,tris(sides,true));
    piece(stone,u,v,.265,w-.62,.13,d-.58);
    piece(timber,u,far-.38,.395,w-.74,base-drop-.53,.16);
    const count=Math.ceil(w/3.5);
    for(let i=0;i<=count;i++) {
      const x=left+.4+(w-.8)*i/count;
      pole(timber,x,near+.4,.395,base-.40-drop*.4/d,.09);
      if(i<count) {
        const cx=x+(w-.8)/count*.5;
        piece(fascia,cx,far-.53,.395,(w-.8)/count-.23,.77,.47);
      }
    }
  }
  leanTo(-16.95,-10.0,3.08,14.8,3.81,.84,tin);
  leanTo(-10.97,6.41,12.78,9.29,4.17,.67,dark);
  leanTo(5.82,7.72,14.35,6.79,3.77,.61,dark);
  // Cross-path along the open edge of the southern wings.
  piece(paving,5.82,3.47,.265,14.35,.035,1.71);
  piece(paving,-10.97,.965,.265,12.78,.035,1.6);

  // Paired timber portal on the parking side. Two piers, not a barrier
  // across the public walk. Letter backs penetrate a real header facing east.
  for (const side of [-1,1]) {
    const v=-1.5+side*1.65;
    piece(stone,15.94,v,.265,.58,.36,.53);
    for(const du of [-.12,.12]) pole(timber,15.94+du,v,.625,2.88,.086);
    piece(fascia,15.94,v,2.74,.54,.13,.44);
  }
  piece(timber,15.94,-1.5,2.86,.45,.69,3.98);
  piece(dark,15.94,-1.5,3.55,.84,.115,4.22);
  const [sx,sz]=site.P(16.165,-1.5);
  put3DText({put:(m,g)=>detail(m,g)},light,'KAMPUNG KECIL',sx,3.055,sz,
    site.u[0],site.u[1],.285,.062,-1,.09,.05);
  for(const [m,geos] of details) put(m,mergeParts(geos));

  // Shallow back-of-house frontage behind the Tanah Abang I fence. Split
  // pitched covers and recessed bays; no invented tenant labels.
  for (const [u,width,h,roof] of [[-13,9,3.25,tin],[-4.25,8.4,3.66,dark],[4.1,8,3.04,dark],[11.3,6.2,3.34,clay]]) {
    slab(stone,u,14.05,0.265,width-0.4,h-0.265,4.1);
    const lo=u-width/2, hi=u+width/2;
    const line=(x,v)=>site.P3(x,v,h+(v===14.05?1:0));
    const faces=[];
    for (const [v1,v2] of [[11.55,14.05],[14.05,16.55]]) {
      faces.push(...quad(line(lo,v1),line(hi,v1),line(hi,v2),line(lo,v2)));
    }
    put(roof,tris(faces));
    put(timber,tris([lo,hi].flatMap(x=>[line(x,11.55),line(x,14.05),line(x,16.55)]),true));
    for (const sign of [-1,1]) {
      slab(dark,u+sign*width*0.21,16.12,h-1.5,width*0.32,0.83,0.08);
      slab(roof,u+sign*width*0.21,16.36,h-0.67,width*0.35,0.1,0.66);
    }
  }

  // The shared species renderer owns every crown and shrub. Keep the spine,
  // east arrival, southwest compound and the cross street opposite free.
  function verge(u,v,w,d,base,species) {
    slab(stone,u,v,base,w,0.14,d);
    slab(ground,u,v,base+0.14,w-0.28,0.045,d-0.28);
    tree(...site.P(u,v),species,0.65,0.8,2);
    for(const sign of [-1,1]) {
      const [x,z]=site.P(u+sign*Math.max(0,w-d)*0.27,v+sign*Math.max(0,d-w)*0.27);
      shrub(x,base+0.185,z,site.a,1.3,0.52,1.0,0.18,0.45,0.14);
    }
  }
  verge(15.8,5.4,2.3,7,0.265,'glodokan');
  verge(15.8,-10.6,2.3,8,0.265,'glodokan');
  // Residential side of w496643317: three small verge fragments rather
  // than lawn across gateways. Leave the corner and unrecorded doors open.
  // Same local tangent as the southern carriageway, with a continuous
  // pedestrian line behind the verge and the western turning mouth kept clear.
  slab(paving,-6,45.36,0,30.5,0.24,1.84);
  for (const u of [-18,-9,6]) {
    slab(paving,u,43.07,0,6.5,0.24,2.74);
    verge(u,43.15,5.5,1.86,0.24,u===-9?'bungur':'ketapang_tier');
    slab(dark,u,41.88,0.24,4.8,0.034,0.26);
    for (let i=-2;i<=2;i++) slab(tin,u+i*0.94,41.88,0.274,0.055,0.028,0.25);
  }
}
