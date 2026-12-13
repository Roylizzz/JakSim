// Lot 2. Plan anchors in JakSim X/Z, not indices into the compiled rings:
// the canonical atlas rotates both starts. See docs/research/scbd-idx.md.
const towers = [
  {
    id:'w176438166',
    // clockwise around the three linked triangles; indices match these anchors, not the atlas.
    corners:[[-2074.5,4353],[-2040,4353],[-2023,4381.5],[-2024,4384.5],
      [-2021,4390],[-2036,4421.5],[-2040,4422],[-2059,4394],[-2057,4389],
      [-2061.5,4382.5],[-2065,4382],[-2078.5,4355.5]],
    split:[3,9], peak:[0,1,9], high:[0,1,9,10,11],
    faces:[[0,1,0],[1,2,1],[4,5,2],[6,7,2],[10,11,0]],
  },
  {
    id:'w176438165',
    corners:[[-2084,4504.5],[-2100,4478],[-2098,4474.5],[-2100,4472],[-2099,4468.5],
      [-2106,4468.5],[-2124,4438.5],[-2121.5,4435],[-2088,4434],[-2084.5,4440.5],
      [-2080,4440.5],[-2061,4469],[-2063,4473],[-2061,4476],[-2078,4508],[-2082.5,4507.5]],
    split:[3,8], peak:[0,3,11], high:[0,1,2,3,11,12,13,14,15],
    faces:[[0,1,0],[5,6,2],[7,8,2],[10,11,1],[13,14,0]],
  },
];

function shaft(ctx,plan,kit) {
  const {frame,box,tris,quad,ext,safeInset,hollowParapet}=ctx.LK;
  const {put,glass,stone,metal,roof,pale}=kit;
  const rec=ctx.REC?.p?.find(r=>r.id===plan.id);
  const outline=rec?.r?.[0] ? ctx.pts2(rec.r[0]) : plan.corners;
  const inset=safeInset(ctx.orient([outline])[0],.93);
  const p=plan.corners.map(([x,z])=>{
    const d=([a,b])=>(a-x)**2+(b-z)**2;
    return inset.reduce((a,b)=>d(a)<d(b)?a:b);
  });
  // Low shoulder, inner step and high triangular wing. Build upward with
  // one solid per level; no coplanar duplicated tower walls at the seams.
  const [b,c]=plan.split;
  const mid=p.filter((_,i)=>i<=b||i>=c);
  const high=plan.high.map(i=>p[i]);
  const levels=[136,129,121.2];
  let floor=17.6;
  for(const [index,ring] of [[2,inset],[1,mid],[0,high]]){
    const y=levels[index];
    put(glass,ext([ring],floor,y-1.15));
    put(stone,ext([ring],y-1.15,y));
    put(pale,ext([safeInset(ring,.14)],y,y+.12));
    put(stone,hollowParapet(ring,y+.08,y+.83,-.18,.51));
    floor=y+.12;
  }
  // Granite fins emerge in pairs around the central bay. Leave the corner
  // returns silver-grey, uninterrupted by the previous all-round shelf.
  const bands=[];
  for(const [i,j,level] of plan.faces){
    const [x,z]=p[i], dx=p[j][0]-x, dz=p[j][1]-z;
    const f=frame(x,z,Math.atan2(dz,dx)), w=Math.hypot(dx,dz);
    const y=levels[level];
    for(const s of [-1,1]){
      for(const k of [0,1,2]){
        const u=w*(.5+s*(.205+k*.089)), h=y+3.98-k*1.34;
        put(stone,box(f,u,-.23,17.7,1.38,h-17.7,.88));
        put(pale,box(f,u,-.24,h-.04,1.44,.06,.91));
      }
    }
    // Collect only visible faces; their reveals terminate inside the piers.
    const v=-.49;
    for(let k=6;k*3.9<y-4;k++){
      const h=3.9*k-.61;
      const A=(d,y)=>f.P3(w*.116,d,y), B=(d,y)=>f.P3(w*.884,d,y);
      const top=h+1.24;
      bands.push(...quad(A(v,h),A(v,top),B(v,top),B(v,h)),
        ...quad(A(v,top),A(.03,top),B(.03,top),B(v,top)));
    }
  }
  put(stone,tris(bands));
  // Low-set screened service core inside the high triangle; no central spire.
  const head=ctx.centroid(plan.peak.map(i=>p[i]));
  const f=frame(...head,Math.atan2(p[1][1]-p[0][1],p[1][0]-p[0][0]));
  put(roof,box(f,0,0,136.11,8,2.28,5.5));
  put(metal,box(f,0,0,138.38,8.18,.22,5.68));
  for(const u of [-2.7,0,2.7]) put(roof,box(f,u,0,138.59,.24,.11,5.5));
}

function roofCourt(ctx,f,kit) {
  const {box,cyl,ext,quad,tris}=ctx.LK;
  const {put,stone,metal,roof,clear,dark}=kit;
  const B=(m,...args)=>put(m,box(f,...args));
  const deck=17.85;
  // West service strip, recessed dark wells and a right-angle return of
  // cooling cells. Fit the equipment behind the parapet, not on a tower.
  const ledge=[[-36,10],[-25.7,10],[-25.7,41.3],[-18,41.3],[-18,49.9],
    [-25.7,49.9],[-25.7,54.8],[-36,54.8]];
  put(roof,ext([ledge.map(p=>f.P(...p))],deck-.08,deck+.32));
  for(let i=0;i<5;i++){
    const v=13.95+i*5.56;
    B(metal,-30.9,v,18.13,8.66,1.35,5.05);
    B(dark,-30.9,v,19.46,8.16,.16,4.6);
    for(let j=-3;j<=3;j++) B(metal,-30.9+j*1.08,v,19.6,.24,.24,4.66);
  }
  for(const [u,v] of [[-31,44],[-31,50.96],[-22,45.6]]){
    B(stone,u,v,18.14,6.48,2.27,6.02);
    B(metal,u,v,20.38,6.61,.18,6.14);
    put(dark,cyl(...f.P(u,v),20.55,.28,2.37,2.2,14));
    put(roof,cyl(...f.P(u,v),20.82,.21,1.85,1.85,12));
    B(metal,u,v,21.02,3.85,.15,.27);
  }
  // Separate the equipment from the pale roof with a short upstand;
  // laid roof joints run from the front crest to the atrium apron.
  B(stone,-25.52,25.67,deck-.03,.38,1.52,31.36);
  for(const u of [-18,-9,0,9,18,27,36])
    B(stone,u,32,deck-.02,.102,.054,44);
  for(const v of [10,32,54]) B(stone,10,v,deck-.03,55,.09,.17);

  // Low atrium in the gap between the actual inner faces at u=-1..42.
  // Its chamfered daylight monitor is independent of the main roof bay.
  const rim=[[.5,63.2],[4.4,59.3],[36.5,59.3],[40.3,63.2],
    [40.3,71.6],[36.5,75.5],[4.4,75.5],[.5,71.6]];
  const ring=rim.map(p=>f.P(...p));
  put(stone,ext([ring],deck-.04,19.22));
  put(metal,ext([ctx.LK.safeInset(ring,.12)],19.22,19.49));
  const pane=[],rails=[];
  const arch=(u,t,offset=0)=>f.P3(u,67.4+6.8*Math.sin(t),19.46+3.12*Math.cos(t)+offset);
  for(let i=0;i<10;i++){
    const t=(i/10-.5)*Math.PI,r=((i+1)/10-.5)*Math.PI;
    pane.push(...quad(arch(4.9,t),arch(4.9,r),arch(36,r),arch(36,t)));
    for(let j=0;j<=8;j++){
      const u=4.9+(36-4.9)*j/8;
      rails.push(...quad(arch(u-.115,t,.075),arch(u-.115,r,.075),
        arch(u+.115,r,.075),arch(u+.115,t,.075)));
    }
    for(const u of [4.9,36]) pane.push(f.P3(u,67.4,19.46),arch(u,t),arch(u,r));
  }
  put(clear,tris(pane,true));put(metal,tris(rails,true));
}

export function buildExchange(ctx,fid,f,M) {
  const kit={...M,put:(m,g)=>ctx.LMK.put(m,g,fid)};
  for(const tower of towers) shaft(ctx,tower,kit);
  roofCourt(ctx,f,kit);
  // Short flagpoles seated on the stepped front crest, not in the street.
  const {cyl,tris,quad}=ctx.LK;
  for(const [u,y] of [[-18.3,18.6],[-11.9,19.9],[-7.2,21.2],
    [7.2,21.2],[11.9,19.9],[18.3,18.6]]) {
    kit.put(M.metal,cyl(...f.P(u,-3.38),y-.1,3.86,.074,.055,6));
    const fold=(t,h)=>f.P3(u+t*2.29,-3.38+.24*Math.sin(6*t),y+3.61-h-.22*t);
    for(const [mat,h] of [[M.red,0],[M.white,.72]]){
      const flags=[];
      for(let i=0;i<4;i++){
        const a=i/4,b=(i+1)/4;
        flags.push(...quad(fold(a,h),fold(b,h),fold(b,h+.72),fold(a,h+.72)));
      }
      kit.put(mat,tris(flags,true));
    }
  }
}
