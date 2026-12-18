import * as THREE from 'three';
import {parkVehicle} from '../../sim/parked-cars.js';

// Former BDN complex. World X east / Z south. The extra collinear vertices
// in canonical must not split the uninterrupted bronze facade fins into bays.
// Massing, sightlines and limits: docs/research/wisma-mandiri.md.
const SLAB=[[-451.5,20],[-424.5,18.5],[-421,78.5],[-448,80]];
const TOWER=[[-395.5,25],[-361.5,23],[-358,26.5],[-355,59.5],[-358.5,63.5],[-392,66],[-396,62.5],[-398,29]];
const PODIUM=[[-459.45,-8.65],[-416.18,-11.72],[-413.5,26.5],[-424,27.5],
  [-424.5,18.5],[-451.5,20],[-450.5,38],[-456.5,38.5]];

function kit(ctx,fid) {
  const {frame,box,cyl,ext,offR,safeInset}=ctx.LK;
  const put=(mat,g,role)=>ctx.LMK.put(mat,g,fid,{owner:'wisma_mandiri',role});
  const slab=(mat,r,lo,hi,role='structure')=>put(mat,ext([r],lo,hi),role);
  const piece=(mat,f,u,v,y,w,h,d,role='structure')=>put(mat,box(f,u,v,y,w,h,d),role);
  const rim=(mat,r,y,h,d)=>put(mat,ext([r,[...safeInset(r,d)].reverse()],y,y+h),'coping');
  return {frame,cyl,put,slab,piece,rim,offR,safeInset};
}

// The old bank slab is broad on Thamrin, blind at both ends. Tower II is
// the tall chamfered block behind it, with full height vertical ribs and
// two ventilated tiers separated by a dark recessed strip.
export function buildWismaTower(ctx,{fid},m,tall){
  const {frame,cyl,put,slab,piece,rim,offR,safeInset}=kit(ctx,fid);
  const outline=tall?TOWER:SLAB;
  const f=tall?frame(-376.45,44.45,-.059):frame(-436.25,49.25,-.056);
  const H=tall?113:56.5, soffit=tall?106.6:51.78, base=tall?10.7:4.9;
  const inner=safeInset(outline,.83), neck=safeInset(outline,1.16);
  const cap=offR(outline,tall?1.25:1.36);
  slab(m.stone,inner,-.15,.49);
  slab(m.glass,inner,.49,soffit,'glass');
  slab(m.bronze,safeInset(outline,.22),base-1.55,base);
  const floorCount=tall?22:10, bandY=tall?95.2:48.6;
  const glassBand=safeInset(outline,.68);
  for(let i=1;i<floorCount;i++){
    const y=base+i*(bandY-base)/floorCount;
    slab(m.dark,glassBand,y,y+.29,'transom');
  }
  if(tall)slab(m.bronze,outline,95.2,102);
  else slab(m.bronze,outline,48.6,49.3);
  slab(m.dark,neck,soffit-.55,soffit);
  slab(m.bronze,cap,soffit,H-.97);
  slab(m.roof,safeInset(cap,.08),H-.97,H-.82,'roof');
  rim(m.bronze,cap,H-.97,.97,.52);
  for(const e of ctx.LK.edges(outline,12)){
    // All authored rings are clockwise on the map; local -v points out.
    const {l,fr}=e, blind=!tall&&l<35;
    if(blind){
      slab(m.bronze,[fr.P(0,0),fr.P(l,0),fr.P(l,1.5),fr.P(0,1.5)],.3,49.23);
      for(let i=1;i<13;i++)piece(m.trim,fr,i*l/13,-.026,.45,.065,48.7,.064,'joint');
      for(let i=1;i<9;i++)piece(m.trim,fr,l/2,-.027,5*i,l-.18,.07,.072,'joint');
    }else{
      const bays=tall?8:14;
      for(let i=0;i<=bays;i++){
        const u=1.15+(l-2.3)*i/bays;
        piece(m.bronze,fr,u,.41,.17,i===0||i===bays?1.27:.79,bandY-.17,1.11);
        piece(m.trim,fr,u,-.16,base,.21,bandY-base,.09,'fin');
        if(i%2===0)piece(m.bronze,fr,u,.34,bandY,.84,soffit-bandY,1.1);
      }
      if(tall)for(let i=0;i<16;i++)piece(m.glass,fr,1.38+(l-2.76)*i/15,.14,8.16,.85,1.59,.83,'vent');
    }
    if(tall)for(const [mid,count] of [[.22,4],[.5,2],[.78,4]]){
      for(let i=0;i<count;i++){
        const u=mid*l+1.53*(i-(count-1)/2);
        piece(m.dark,fr,u,-.08,96,.81,5.14,.19,'vent');
        piece(m.dark,fr,u,-1.27,107.9,.81,3.35,.16,'vent');
      }
    }
    for(let u=1.5;u<l;u+=1.55)piece(m.trim,fr,u,tall?-1.27:-1.38,soffit,.048,H-soffit,.055,'joint');
  }

  if(tall){
    // Elevated square pad, centred ring, screened plant to its west and
    // a service core. No parked cars or decorative vehicle access on top.
    const R=H-.82;
    piece(m.bronze,f,-2,-1,R,14.8,4.3,14.8,'plant');
    piece(m.dark,f,-2,-1,R+4.3,15.3,.31,15.3,'pad');
    piece(m.green,f,-2,-1,R+4.61,14.95,.11,14.95,'pad');
    const [px,pz]=f.P(-2,-1);
    put(m.cream,new THREE.RingGeometry(4.62,5.06,36).rotateX(-Math.PI/2).translate(px,R+4.75,pz),'marking');
    for(const u of [-3.44,-.56])piece(m.cream,f,u,-1,R+4.72,.72,.052,4.6,'marking');
    piece(m.cream,f,-2,-1,R+4.72,2.18,.052,.73,'marking');
    piece(m.metal,f,-12,1,R,4.8,2.55,15.6,'plant');
    for(let i=0;i<6;i++)piece(m.roof,f,-12,-5.3+2.48*i,R+2.55,3.9,.15,1.95,'vent');
    for(const u of [9.9,13.8]){
      piece(m.dark,f,u,11.6,R,3.8,1.37,5.2,'plant');
      put(m.metal,cyl(...f.P(u,11.6),R+1.37,.54,1.48,1.48,12),'plant');
      put(m.roof,cyl(...f.P(u,11.6),R+1.91,.07,1.22,1.22,12),'vent');
    }
    // Porte-cochère over the mapped turn. No supports in the through lane.
    piece(m.bronze,f,0,-23.46,5.13,23.8,.51,8.25,'canopy');
    piece(m.roof,f,0,-23.46,5.64,23.35,.115,7.81,'canopy');
    for(const u of [-9.07,9.07])piece(m.bronze,f,u,-26.69,-.15,.57,5.28,.57,'column');
    for(let i=-3;i<=3;i++)piece(m.metal,f,1.8*i,-19.39,.15,.16,4.98,.29,'door');
    for(const u of [-5.2,0,5.2])piece(m.cream,f,u,-23.58,5.05,1.8,.083,.24,'light');
  }else{
    const R=H-.82;
    // Two light service housings and exposed equipment at the north end,
    // leaving the broad southern maintenance deck clear.
    for(const [u,v,w,d,h] of [[-5.5,-14,5.22,11.8,2.35],[6.3,-11,8.12,15.1,3.47]]){
      piece(m.metal,f,u,v,R,w,h,d,'plant');
      piece(m.cream,f,u,v,R+h,w+.35,.24,d+.31,'roof');
      for(let j=0;j<5;j++)piece(m.dark,f,u,v+d/2,R+.4+j*.3,w*.75,.108,.15,'vent');
    }
    for(const u of [3.65,8.45]) {
      piece(m.dark,f,u,-22.28,R,4.42,.84,4.97,'plant');
      put(m.metal,cyl(...f.P(u,-22.28),R+.84,1.48,1.90,1.9,16),'plant');
      put(m.roof,cyl(...f.P(u,-22.28),R+2.32,.16,1.45,1.45,16),'vent');
    }
    for(const u of [-.52,.26])piece(m.metal,f,u,-9.6,R,.23,.28,26,'conduit');
    for(const v of [3,10.42,17.85,25.22])piece(m.stone,f,0,v,R,22.86,.046,.114,'drain');
    // One BSI mark at the existing roof mount, not an additional fake
    // brand strip on the retail-height north annex.
    piece(m.dark,f,-13,0,H-.82,.61,1.12,17.5,'sign');
    for(let i=-3;i<=3;i++)piece(m.trim,f,-13,2.7*i,H+.3,.31,4.3,.23,'sign');
    piece(m.trim,f,-13,0,H+4.5,.26,.15,17.5,'sign');
    if(m.sign)m.sign(f,-13.45,0,H+2.45,-Math.PI/2,'bsi',fid);
    piece(m.teal,f,-13.99,4.12,10.78,.38,30.85,3.18,'sign');
    piece(m.bronze,f,-17,6.4,5.02,10.4,.56,17.28,'canopy');
    piece(m.roof,f,-17,6.4,5.58,9.93,.112,16.84,'canopy');
    for(const v of [-.8,13.4])piece(m.bronze,f,-20.42,v,-.15,.54,5.17,.54,'column');
    for(let i=-3;i<=3;i++)piece(m.metal,f,-12.81,6.4+1.9*i,.31,.27,4.71,.163,'door');
  }
  if(ctx.FT?.[fid])Object.assign(ctx.FT[fid],{
    top:H,hTxt:tall?'113 m · 27–28 plantas':'56,5 m · 11 plantas',
    hSrc:'Setiap Gedung Punya Cerita: Wisma Mandiri. Jumlah lantai Menara II berbeda antara narasi dan tabel.'});
}

// A single low podium, articulated around the tower, with the raised
// barrel roof seen in the archive oblique. No independent shop strip here.
export function buildWismaPodium(ctx,{fid},m) {
  const {frame,piece,slab,rim,safeInset}=kit(ctx,fid);
  const f=frame(-437.3,5,-.066);
  slab(m.stone,safeInset(PODIUM,.20),-.15,1.05);
  slab(m.glass,safeInset(PODIUM,.68),1.05,11.6,'glass');
  slab(m.bronze,PODIUM,4.52,5.1);
  slab(m.bronze,PODIUM,10.79,11.74);
  slab(m.metal,safeInset(PODIUM,.12),11.74,11.86,'roof');
  rim(m.bronze,PODIUM,11.74,.84,.42);
  for(const e of ctx.LK.edges(PODIUM,15)){
    // Omit party walls.
    if(e.a[1]>16&&e.b[1]>16)continue;
    for(let i=1;i<e.l-1;i+=3.48)piece(m.bronze,e.fr,i,.46,1.05,.45,9.74,.91);
  }
  const rise=v=>2.68*(1-(v/10.4)**2);
  for(let i=0;i<12;i++){
    const a=-10.4+i*20.8/12,b=a+20.8/12,v=(a+b)/2;
    const strip=frame(...f.P(.6,v+1.58),f.a);
    const y=12.21+(rise(a)+rise(b))/2;
    // Closed wedges avoid shadow seams at folds.
    const w=25.6, span=b-a;
    const g=new THREE.BoxGeometry(w,1,span);
    const pos=g.getAttribute('position');
    for(let j=0;j<pos.count;j++){
      const h=(pos.getZ(j)<0?rise(a):rise(b))+.35;
      pos.setY(j,pos.getY(j)>0?h:0);
    }
    g.computeVertexNormals();
    g.rotateY(strip.ry).translate(strip.cx,11.86,strip.cz);
    ctx.LMK.put(m.roof,g,fid,{owner:'wisma_mandiri',role:'vault'});
    if(i%3===1)piece(m.metal,strip,0,0,y-.048,w+.04,.105,.135,'seam');
  }
  if(ctx.FT?.[fid])Object.assign(ctx.FT[fid],{top:14.89,hTxt:'±15 m · incluida la cubierta curva'});
}

// Surface court w458638482 and the separately accessible apron on Thamrin.
// Keep the existing simulator lanes visible above their unpainted surround.
export function buildMandiriCourt(ctx,m){
  const {frame,piece,slab}=kit(ctx,-1);
  const ground=.198,world=frame(0,0,0),shrubs=[];
  let pathIndex=0;
  const block=(mat,x,z,y,w,h,d,role)=>piece(mat,world,x,z,y,w,h,d,role);
  const line=(mat,a,b,y,w,h,role)=>{
    const dx=b[0]-a[0],dz=b[1]-a[1];
    piece(mat,frame(...a,Math.atan2(dz,dx)),Math.hypot(dx,dz)/2,0,y,Math.hypot(dx,dz),h,w,role);
  };
  slab(m.paver,[[-467,-14],[-465,-19],[-438,-21],[-409,-24],[-375,-26],[-365,-18],
    [-364.5,15],[-348,14],[-346,54],[-348,64],[-366,73.4],[-411,77.5],
    [-453.6,84],[-461.3,80]],-.15,ground,'paving');
  // One band of accessible bays on the west and two on the arrival court.
  // Breaks between banks let people pass without threading between cars.
  function row(x,z,n,occupied,side){
    const f=frame(x,z,-.057);
    for(let j=0;j<=n;j++){
      const v=j*2.81;
      piece(m.cream,f,0,v,ground,5.34,.026,.088,'stripe');
      if(j===n)break;
      piece(m.stone,f,2.07*side,v+1.405,ground,.19,.12,1.33,'stop');
      if(occupied.includes(j))
        parkVehicle(ctx,...f.P(0,v+1.405),-f.a+(side<0?Math.PI:0),ground);
    }
  }
  row(-397.12,-5.91,7,[0,2,3,5,6],1);
  row(-378.13,-5.17,7,[0,1,3,4,6],-1);
  row(-407.1,22.35,6,[0,2,3,5],-1);
  row(-405.79,45.33,7,[1,3,4,5,6],-1);
  function bed(x,z,w,d,sp=null,sc=.75){
    const h=.39;
    block(m.stone,x,z,-.15,w,h+.15,d,'planter');
    block(m.leaf,x,z,h,w-.14,.086,d-.14,'soil');
    if(sp)(ctx.state.EXTRA_TREES||=[]).push([x,z,sp,sc,.8,2,h+.086]);
    const len=Math.max(w,d),n=Math.ceil(len/1.07);
    for(let i=0;i<n;i++){
      const a=(len-.44)*((i+.5)/n-.5);
      shrubs.push([x+(w>d?a:0),h+.086,z+(w>d?0:a),i*.6,
        .74,.47+.09*(i%3),.79,.12,.36+.025*(i%4),.15,'shrubPucuk']);
    }
  }
  // Thamrin frontage: gaps align to the entry, exit and porte-cochère.
  for(const [x,z] of [[-453.56,44],[-452.24,67.9],[-451.9,75.7],
    [-414.84,33.31],[-414.15,51.4],[-413.36,67.35],
    [-395.83,16.95],[-376.9,16.84],[-367.31,-19.21],[-396.1,-24],
    [-435.6,-23.04],[-449.36,-22.58]])bed(x,z,2.95,3.05,'ketapang_tier',.83);
  for(const [x,z,w,d] of [[-453.04,47.55,1.8,3.41],[-452.08,71.81,1.68,3.21],
    [-406.62,41.09,5.84,1.37],[-400.85,-24.04,5.7,1.34],[-443.42,-22.7,7.86,1.24],
    [-388.11,-24.96,10.2,1.32],[-431.02,-22.73,5.83,1.25]])bed(x,z,w,d);
  // Roof on four piers straddling the Kebon Sirih approach, no centre
  // booth on the two-way simulation lane.
  const gate=frame(-377.33,-28.03,.23);
  for(const u of [-4.82,4.82])for(const v of [-2.06,2.06])
    piece(m.bronze,gate,u,v,-.15,.57,5.1,.52,'column');
  piece(m.bronze,gate,0,0,4.95,12.77,.46,5.52,'canopy');
  piece(m.metal,gate,0,0,5.41,12.62,.079,5.29,'canopy');
  if(m.sign)m.sign(gate,0,-2.97,5.16,Math.PI,'mandiri',-1);
  for(const [a,b] of [
    [[-467,-26],[-427.62,-29.11]],[[-418.45,-29.79],[-383.22,-32.24]],
    [[-371.1,-32.45],[-349,-33.93]],[[-467.74,-11.54],[-465.66,20.45]],
    [[-464.04,47],[-461.08,77.36]],[[-461.08,77.36],[-456.62,89.23]],
    [[-463.07,54],[-450.05,54]],[[-418.7,42.62],[-401.33,42.62]],
    [[-418.7,42.62],[-417.01,75.62]],[[-417.01,75.62],[-421.39,84.65]],
    [[-403.91,75.3],[-368.91,72.38]]
  ])line(m.stone,a,b,ground,2.14,.043-.009*(pathIndex++%2),'walk');
  // Sidewalk through the north entrance; directional strip breaks at gates.
  for(const [a,b] of [[[-464,-26],[-427.6,-28.93]],[[-418.4,-29.7],[-383.53,-32.06]],
    [[-462.85,47.1],[-460.85,77.37]]])line(m.tactile,a,b,.241,.264,.029,'guide');
  if(ctx.streetStreamer?.enqueueShrubs)ctx.streetStreamer.enqueueShrubs('wisma-mandiri',shrubs);
  else (globalThis.window||globalThis).__EXTRA_SHRUBS?.push(...shrubs);
}

