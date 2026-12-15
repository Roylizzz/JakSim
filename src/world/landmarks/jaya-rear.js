import { parkVehicle } from '../../sim/parked-cars.js';

// See docs/research/jaya-rear.md. Local court west of w28934575. Preserve
// the mapped lane through the middle; the surface lot is NOT a new road.
export function buildJayaRear(ctx, m, shrubs, blocked) {
  const { LMK, box, ext, cyl } = ctx;
  const xy=ctx.LK.frame(0,0,0);
  const put=(mat,g)=>LMK.put(mat,g,-1);
  const block=(mat,...dims)=>put(mat,box(xy,...dims));
  const surface=(mat,top,outline)=>put(mat,ext([outline],-.12,top));
  const ground=.14;
  function shade(x,z,species,scale,width=2.3,length=2.1) {
    if (blocked(x,z,.9)) return;
    const w=width/2,d=length/2;
    surface(m.paver,.295,[[x-w+.35,z-d],[x+w-.35,z-d],[x+w,z-d+.35],
      [x+w,z+d-.35],[x+w-.35,z+d],[x-w+.35,z+d],[x-w,z+d-.35],[x-w,z-d+.35]]);
    block(m.granite,x,z,.295,width-.46,.026,length-.46);
    ctx.state.EXTRA_TREES.push([x,z,species,scale,.8,2,.32]);
    const horizontal=width>=length;
    const count=Math.max(2,Math.floor(Math.max(width,length)/.9));
    for(let i=0;i<count;i++) {
      const delta=(i-(count-1)/2)*.87;
      const color=i%3===1?[.28,.46,.13]:[.16,.36,.12];
      shrubs.push([horizontal?x+delta:x,.32,horizontal?z:z+delta,0,
        horizontal ? .93 : 1.19,.46+(i%2)*.16,horizontal ? 1.2 : .91,...color,i%3?'shrub':'shrubPucuk']);
    }
  }
  function rows(x,north,count,side,occupied,bikes=false) {
    const pitch=bikes?1.04:2.68, length=bikes?2.24:5.12;
    for(let i=0;i<=count;i++) {
      const mark=north+i*pitch;
      block(m.cream,x,mark,ground,length,.022,bikes ? .055 : .092);
      if(i===count) break;
      const z=mark+pitch/2;
      if(!bikes) block(m.paver,x+side*1.81,z,ground,.18,.12,1.51);
      if(occupied.includes(i)) parkVehicle(ctx,x,z,side>0?0:Math.PI,ground,bikes?'moto':'car');
    }
  }
  // The two existing service ends arrive from the south-west (w975867445)
  // and from the bridge approach (w168528251). Bend the pavement around
  // w481717478 instead of dropping an isolated slab in the lawn.
  surface(m.stone,ground,[[-576.05,348.94],[-574,347],[-574,292],[-572,290],
    [-562,290],[-560.2,288.2],[-560.2,278.22],[-555.75,278.07],[-555.75,349],
    [-558.9,354.15],[-569,354.15],[-572.7,352.05],[-576.05,352.05]]);
  rows(-560,294.1,5,1,[0,2,4]);
  rows(-560,315.5,5,1,[0,1,3,4]);
  rows(-560,332.3,5,1,[0,2,3]);
  rows(-571,295.7,4,-1,[1,2,3]);
  rows(-571,316.6,3,-1,[0,2]);
  rows(-571,328.2,6,-1,[0,1,3,4]);
  // A two-outlet charging point on the edge, not a canopy across the lane.
  const evZ=294.1+3*2.68;
  for(const sign of [-1,1]) {
    block(m.green,-560,evZ+sign*1.34,ground,3.26,.023,2.44);
    block(m.cream,-560,evZ+sign*1.34,.163,1.2,.018,.19);
    const z=evZ+sign*.7;
    put(m.dark,cyl(-557.04,z,ground,.8,.076,.076,7));
    put(m.gold,cyl(-557.04,z,.77,.09,.084,.084,7));
  }
  block(m.paver,-556.84,evZ,ground,.86,.14,1.08);
  block(m.green,-556.84,evZ,.28,.54,1.69,.93);
  block(m.wall,-556.84,evZ,1.97,.56,.12,.95);
  block(m.dark,-557.118,evZ,1.03,.04,.61,.68);
  for(const s of [-1,1]) block(m.dark,-556.94,evZ+s*.51,.88,.2,.41,.11);
  // Low parapet and rail sit entirely on the bank. Never cross the water.
  block(m.granite,-555.97,315,ground,.4,.21,68);
  for(let i=0;i<=32;i++) block(m.dark,-555.97,281+i*2.125,.35,.087,1,.087);
  for(const y of [.65,1.02,1.33]) block(m.metal,-555.97,315,y,.072,.056,68);
  for(const [x,z,sp] of [[-571,293,'angsana'],[-571,308,'mahoni'],[-571,326.4,'ketapang_tier'],
    [-571,345.6,'angsana'],[-560,310,'mahoni'],[-560,330.7,'angsana'],[-560,347.7,'ketapang_tier']]) {
    shade(x,z,sp,1.03,4.82,2.24);
  }
  // Flush pedestrian break at the pub stair. The main aisle stays 5.88 m
  // clear all the way through; no planters, steps or charging pedestals here.
  for(let i=0;i<8;i++) block(m.paver,-567.95+i*.7,312.5,ground,.33,.028,2.1);
  for(const x of [-560,-571]) block(m.granite,x,312.5,ground,5.8,.026,2.1);
  surface(m.granite,.169,[[-582.65,310],[-574,310],[-574,324],[-580.75,324],[-582.65,321]]);
  for(let i=0;i<5;i++) {
    const hatch=ctx.LK.frame(-581.96+i*.92,318.06,-.95);
    put(m.gold,box(hatch,0,0,.17,2.75,.028,.092));
  }
  shade(-576.2,321.7,'ketapang_tier',.87,3.6,2.56);
  shade(-576.9,297,'mahoni',1.1,3.6,3.5);
  // Close the short grass gaps between each north threshold and its own
  // apron without paving over the trees between the outbuildings.
  surface(m.paver,.202,[[-587.1,293.25],[-584.35,293.5],[-584.35,296.1],[-587.1,296.1]]);
  surface(m.paver,.203,[[-581.9,306.95],[-576.55,308.4],[-576.55,310.15],[-581.9,310.15]]);
  surface(m.paver,.201,[[-576.5,289.41],[-573,289.41],[-571.5,288.4],[-561.5,288.9],
    [-561.5,290.44],[-571.6,290.44],[-573.85,292.66],[-576.5,292.66]]);
  // Narrow walk past the mapped long annex, distinct from the parking bays.
  surface(m.paver,.196,[[-576.55,324],[-574,324],[-574,347.15],[-577.08,348.5]]);
  for (const z of [329,337,344]) block(m.stone,-574.24,z,.196,.19,.021,4.32);
  // A service court and shaded walkway on the long west elevation. The
  // northern bypass reaches the pub between the two mapped buildings.
  surface(m.granite,.19,[[-601.36,298.7],[-591.7,298.7],[-589,296],[-580,296],
    [-580,302],[-582.4,307.6],[-582.4,310],[-595,310],[-598,313],[-601.36,313]]);
  surface(m.paver,.211,[[-601.36,313],[-598,313],[-595,310],[-594,309.5],[-592,346],
    [-592,348.84],[-601.36,348.84]]);
  for(const z of [317,326.5,338.3,346.3]) shade(-599.18,z,'mahoni',1,3.05,3.42);
  shade(-596.5,303.3,'angsana',1.15,4.4,4.7);
  shade(-585.1,300,'ketapang_tier',.83,3,2.47);
  // West loop: keep the wooded interior. Two small paved motorcycle pockets
  // feed directly off w975867446, not through the trees or the pub building.
  for(const z of [304,326]) {
    surface(m.stone,ground,[[-617,z-2.4],[-615,z-4.6],[-604.66,z-4.6],
      [-604.66,z+10],[-614.5,z+10],[-617,z+7.5]]);
    rows(-615.35,z-1.65,8,-1,[0,1,3,4,5,7],true);
    rows(-606.39,z+1.6,7,1,[0,2,3,4,6],true);
    for(let i=0;i<5;i++) block(m.cream,-610.32,z+8.83-i*.25,ground,3.25,.022,.077);
  }
  // Group shade along the existing one-way arc. Only rooted planting here:
  // leaving the green underneath avoids inventing more paved stalls.
  const trees=[
    [-620,286],[-612,289],[-607.6,282],[-596.55,285.5],[-597,294],
    [-621,302],[-620.6,313.6],[-613.6,318],[-607.3,319],[-623.1,322.9],
    [-620.7,334.7],[-614.6,340.6],[-607.5,342],[-615.5,347.5],[-609.2,350.9],
  ];
  trees.forEach(([x,z],i)=>{
    if(blocked(x,z,1.35)) return;
    ctx.state.EXTRA_TREES.push([x,z,['angsana','mahoni','ketapang_tier','beringin'][i%4],1.02+i%3*.08,1.2,2]);
    for(const s of [-1,1]) if(!blocked(x+s*1.2,z+.8,1))
      shrubs.push([x+s*1.2,.08,z+.8,i*.33,1.7,.72,1.3,.19,.37,.14,'shrub']);
  });
}

export function jayaAnnex(ctx,{ring,fid,r},m,{h,st}) {
  // The two raw north ends touch the centreline of w168528251. Set the
  // walls back from the wider of the two compiled road corridors.
  const wall=ring.map(([x,z])=>[x,Math.max(z,279.61)]);
  const put=(mat,g)=>ctx.LMK.put(mat,g,fid);
  const prism=(mat,y,top)=>put(mat,ctx.ext([wall],y,top));
  const hip=st===3, eaves=h-(hip?1.58:.35);
  prism(m.stone,-.15,.42);
  prism(st===1?m.granite:m.cream,.42,eaves);
  if(hip) put(m.bronze,ctx.LK.polyLimasan(wall,eaves-.05,1.58,.22,4,4));
  else prism(m.roof,eaves,h-.16);
  // Work from each real edge (atlas winding changes). Outward normal is
  // chosen by the building centre rather than using a fixed facade index.
  const avg=k=>wall.reduce((s,p)=>s+p[k],0)/wall.length;
  const cx=avg(0),cz=avg(1);
  for(let i=0;i<wall.length;i++) {
    const [x,z]=wall[i],[ex,ez]=wall[(i+1)%wall.length];
    const length=Math.hypot(ex-x,ez-z), u=length/2;
    const f=ctx.LK.frame(x,z,Math.atan2(ez-z,ex-x));
    const side=(cx-x)*f.v[0]+(cz-z)*f.v[1]<0?1:-1;
    const trim=(mat,at,v,y,w,b,d)=>put(mat,ctx.box(f,at,v*side,y,w,b,d));
    const front=r.id==='ov_42106e0136' ? f.v[0]*side>.8 : f.v[1]*side>.8;
    trim(m.metal,u,0,hip?eaves-.16:h-.26,length+.085,hip ? .18 : .26,.18);
    const bays=Math.max(1,Math.floor(length/2.76)),step=length/bays;
    for(let floor=0;floor<st;floor++) {
      const base=.18+floor*(eaves-.18)/st;
      if(floor) trim(m.paver,u,0,base-.16,length,.16,.29);
      for(let j=0;j<bays;j++) {
        const pos=step*(j+.5), door=front && !floor && j===Math.floor(bays/2);
        const high=door?2.31:1.21;
        const width=step*(door ? .72 : .63);
        trim(m.dark,pos,.01,base+2.35-high,width,high,.14);
        if(st===1 && !door) {
          for(let a=0;a<4;a++) trim(m.metal,pos,.095,base+1.28+a*.26,width,.11,.10);
        } else {
          trim(m.glass,pos,.087,base+2.40-high,width-.14,high-.13,.058);
          trim(m.metal,pos,.13,base+2.355-high,.066,high,.08);
        }
        if(door) trim(m.roof,pos,.39,base+2.43,width+.54,.12,.93);
      }
    }
  }
}
