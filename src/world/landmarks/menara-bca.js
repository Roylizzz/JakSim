import * as THREE from 'three';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { getBuildingSiteContext } from '../arch/site-context.js';
import { PLINTH_EMBED_Y } from '../arch/tectonic-kernel.js';
import { getRoadCorridorIntel } from '../road-corridor-intel.js';
import { buildBowedFinFacade, buildSlopedCurvedDrum, buildSteppedArchitecturalMast } from './tectonic-grammar.js';
import { put3DBcaLogo, put3DText } from './text-3d.js';
import { BCA, SKYE_DRUM, SKYE_EDGES, drumPoint, towerRing, nose } from './skye-rooftop-plan.js';
import { buildSkyeRooftop } from './skye-rooftop.js';

// See docs/research/menara-bca-skye.md. Shared podium boundary is NOT
// an exterior frontage. Lobby, roof and the two mapped canopies have
// separate elevations and the latter keep their original feature IDs.
function kit({LK,LMK},fid){
  const put=(mat,g)=>LMK.put(mat,g,fid);
  const bar=(mat,fr,...a)=>put(mat,LK.box(fr,...a));
  const solid=(mat,ring,y,h)=>put(mat,LK.ext([ring],y,y+h));
  const rod=(mat,a,b,w)=>{
    const dir=new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
    const length=dir.length();
    if(length<.001) return;
    const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());
    put(mat,new THREE.BoxGeometry(w,length+w*.33,w).applyQuaternion(q)
      .translate((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2));
  };
  return {put,bar,solid,rod};
}

function crown(ctx,fr,fid,m){
  const {LMK,LK}=ctx;
  const {solid,rod,bar}=kit(ctx,fid);
  const {uc,vc,rx,rz}=SKYE_DRUM;
  const h=t=>BCA.crest-3.1*(1+Math.cos(t));
  // Open above the restaurant. Lower steel truss belt bears on the inside
  // of the glazed ring, rather than a sloped solid disc / skylight decal.
  buildSlopedCurvedDrum(LMK,fr,{
    uOff:uc,vOff:vc,rx,rz,y0:BCA.deck-.12,segs:36,yTopFn:h,
    openTop:true,mullStepY:1.82,copingH:.35,copingOut:.14,roofInset:.21,
  },{glass:m.aqua,metal:m.stone,glow:m.cool},fid);
  const n=24, pitch=2*Math.PI/n;
  const truss=(i,dr,dy)=>fr.P3(...drumPoint(i*pitch,dr),h(i*pitch)+dy);
  const base=[],liner=[];
  for(let i=0;i<n;i++){
    const a=truss(i,-.18,-.38),b=truss(i,-2.36,-.7);
    const c=truss(i+1,-.18,-.38),d=truss(i+1,-2.36,-.7);
    const A=fr.P3(...drumPoint(i*pitch,-.22),BCA.deck+5.9);
    const B=fr.P3(...drumPoint((i+1)*pitch,-.22),BCA.deck+5.9);
    liner.push(...LK.quad(A,B,truss(i+1,-.22,-.08),truss(i,-.22,-.08)));
    base.push(fr.P(...drumPoint(i*pitch,-.055)));
    rod(m.stone,a,b,.17); rod(m.dark,b,d,.3);
    rod(m.stone,a,d,.17); rod(m.stone,b,c,.17);
    rod(m.dark,b,truss(i,-1.75,-2.2),.22);
    rod(m.stone,truss(i,-1.75,-2.2),truss(i+1,-1.75,-2.2),.2);
  }
  LMK.put(m.glass,LK.tris(liner),fid);
  solid(m.dark,base,BCA.deck-.19,6.18);
  for(let u=-12;u<=6;u+=1.5){
    const half=Math.sqrt(11.88**2-(u-uc)**2);
    const y=h(Math.acos((u-uc)/11.75))-2.2;
    rod(m.stone,fr.P3(u,-half,y),fr.P3(u,half,y),.21);
  }
  for(const v of [-6,6]) {
    bar(m.stone,fr,uc,v,BCA.deck+5.91,18,.55,.56);
    for(const u of [-12,6]){
      const top=h(Math.acos((u-uc)/11.75))-2.2;
      rod(m.dark,fr.P3(u,v,BCA.deck+6),fr.P3(u,v,top),.28);
    }
  }
}

function tower(ctx,fr,fid,m){
  const {LMK,LK}=ctx;
  const {solid,bar}=kit(ctx,fid);
  const {base,deck}=BCA;
  const world=ring=>ring.map(p=>fr.P(...p));
  const {uWest,uEnd,shoulder,tip}=SKYE_EDGES;
  const ring=towerRing();
  const slots=[[65,68.55,6],[116.5,120,6],[167.4,170.9,6]];
  const wall={glass:m.glass,metal:m.metal,dark:m.dark,column:m.white};
  // Real fins converge towards the pool. Fit each face in its own edge
  // basis, with a recessed carrier behind the galleries. Keep the logo
  // toward the tall core rather than centred on the whole facade.
  solid(m.dark,world([[uWest-.2,-16.95],[28.91,-9.17],[28.91,9.17],[uWest-.2,16.95]]),base-.21,deck-base+.23);
  for(const s of [-1,1]){
    const a=Math.atan2(s*(tip-shoulder),uEnd-uWest);
    const f=LK.frame(...fr.P(uWest,s*shoulder),fr.a+a);
    const length=Math.hypot(tip-shoulder,uEnd-uWest);
    const side=buildBowedFinFacade(LMK,f,{
      u0:0,u1:length,vBase:0,bowAmp:.38,outSign:s,
      y0:base-.12,y1:deck,segs:7,finPitch:1.35,finDepth:.54,finWidth:.14,
      spandrelStep:3.9,slots,
    },wall,fid);
    const p=side.evalCurve(.315);
    put3DBcaLogo(LMK,m.letters,m.dark,p.wx+p.ox*.65,deck-8.1,p.wz+p.oz*.65,
      p.ox,p.oz,4.48,.48,fid,{italic:.22,embed:.39});
    // Vertical dark reveal and split corner piers at both ends.
    bar(m.dark,fr,-7.6,s*16.85,base,1.5,deck-base,5.6);
    bar(m.glass,fr,29.23,s*9.47,base,3.53,deck-base,3.83);
    for(const dv of [7.72,10.99]) bar(m.stone,fr,31.06,s*dv,base,.25,deck-base,.23);
  }
  // Curved horizontal ribbon returns at the southern end. One curve for
  // every slab and the terrace edge, not a third flat fin wall.
  const scallop=nose();
  const face=world([...scallop,[28,7.6],[28,-7.6]]);
  solid(m.glass,face,base,deck-base);
  const strip=world([...scallop.map(([u,v])=>[u+.32,v]),...scallop.slice().reverse().map(([u,v])=>[u-.07,v])]);
  for(let y=base+2;y<deck-.8;y+=3.9) solid(m.metal,strip,y,.49);
  solid(m.dark,world(ring),deck-.33,.39);
  // Rear stepped core and roof machinery lie *outside* the open crown.
  const spine=[[-20.2,-16.2],[-8,-17.8],[-8,17.8],[-20.2,17.8]];
  const cap=[[-29,-8],[-20.15,-15.75],[-20.15,16.96],[-29,16.96]];
  for(const [part,top] of [[spine,224.25],[cap,214.8]]) {
    const footprint=world(part);
    const rear=part===spine;
    // Notch the top of the spine around the drum rather than intersecting
    // the open truss well. Below the deck the transfer is uninterrupted.
    const notch=ring=>[ring[0],ring[1],...Array.from({length:17},(_,i)=>{
      const v=(i-8)*1.575;
      return fr.P(SKYE_DRUM.uc-Math.sqrt(13.55**2-v*v),v);
    }),ring[2],ring[3]];
    solid(m.glass,footprint,base-.18,(rear?deck:top)-base+.18);
    if(rear) solid(m.glass,notch(footprint),deck,top-deck);
    const around=part.map(([u,v])=>fr.P(u+(u<part[0][0]+.4?-.2:.17),v+Math.sign(v)*.2));
    for(let y=base+3.1;y<top-.67;y+=3.9) solid(m.stone,rear&&y>deck?notch(around):around,y,.21);
    solid(m.metal,rear?notch(around):around,top-.39,.62);
    solid(m.dark,LK.safeInset(rear?notch(footprint):footprint,.32),top+.22,.14);
  }
  bar(m.stone,fr,-24.46,2.75,215.11,6.45,2.7,15.1);
  for(let i=0;i<8;i++) bar(m.dark,fr,-24.44,-4+i*1.92,217.8,6.5,.21,1.65);
  buildSteppedArchitecturalMast(LMK,LK.box,LK.cyl,fr,{
    u:-18.25,v:-13.95,yBase:224.25,mainH:11.6,railSep:1.48,
  },{metal:m.metal,dark:m.dark,beacon:m.beacon},fid);
  crown(ctx,fr,fid,m);
  buildSkyeRooftop(ctx,fr,deck,m,fid);
}

function podium(ctx,host,fr,m){
  const {LK,LMK}=ctx, {ring,fid}=host, {base}=BCA;
  const {put,solid,bar,rod}=kit(ctx,fid);
  const intel=getRoadCorridorIntel(ctx);
  const site=getBuildingSiteContext(ctx,host);
  const gap=(x,z)=>intel?.minGroundEdgeClearance(x,z,{maxDist:10})??Infinity;
  const shrubs=[];
  const walk=.285;
  // Glass is inset from the stone columns on the exposed Teluk Betung
  // side. No piers/railings mirrored into the adjacent East Mall volume.
  const ledge=LK.safeInset(ring,.16);
  solid(m.stone,ledge,PLINTH_EMBED_Y,walk-PLINTH_EMBED_Y);
  solid(m.glass,LK.safeInset(ring,.82),walk-.03,9.02);
  solid(m.stone,ledge,9.24,base-9.34);
  solid(m.dark,LK.safeInset(ring,.21),base-.12,.16);
  put(m.metal,LK.hollowParapet(ledge,base-.2,base+.67,0,.44));
  for(const e of LK.edges(ring,4.0)){
    const [x,z]=e.fr.P(e.l/2,0);
    if(z<1434 || (x>-550 && z<1475)) continue;
    const f=e.fr;
    const n=Math.ceil(e.l/5);
    for(let i=0;i<n;i++){
      const u=e.l*(i+.5)/n;
      if(e.l>38 && Math.abs(e.l/2-u-2.3)<6.58) continue;
      bar(m.cream,f,u,.54,walk-.08,.67,9.25,.94);
      bar(m.dark,f,u,.55,walk-.02,.79,.37,1.03);
    }
    for(const y of [11.3,15.6,19.9]){
      bar(m.glass,f,e.l/2,.14,y,e.l-.56,2.46,.25);
      bar(m.metal,f,e.l/2,.08,y+2.43,e.l-.4,.19,.31);
      for(let i=1;i<n;i++) bar(m.champ,f,e.l*i/n,.02,y,.13,2.5,.23);
    }
    bar(m.cream,f,e.l/2,.1,9.18,e.l-.23,.68,.56);
  }
  // Curb-side approach follows the mapped south-west service road, not
  // a ray cast from the tower centre through the neighbouring mall.
  const frontage=LK.edges(ring,38).find(e=>e.n[1]>.55&&e.n[0]<-.4);
  if(!frontage) return;
  const {l,a,b}=frontage;
  const f=LK.frame((a[0]+b[0])/2,(a[1]+b[1])/2,Math.atan2(a[1]-b[1],a[0]-b[0]));
  const paved=[];
  for(let i=0;i<=16;i++){
    const u=(l-1.4)*(i/16-.5);
    let d=0;
    // Sweep from the wall: a point beyond a narrow road can also be
    // "clear", but would pave straight across the lane.
    while(d<5.32 && gap(...f.P(u,d+.08))>.18)d+=.08;
    paved.push([u,d]);
  }
  solid(m.granite,[f.P(paved[0][0],-.23),...paved.map(p=>f.P(...p)),f.P(paved[16][0],-.23)],PLINTH_EMBED_Y,walk-PLINTH_EMBED_Y);
  registerParcelExclusion(ctx,...f.P(2,1.25),19,1.5,f.a,'bca:arrival');
  const entry=2.3;
  bar(m.dark,f,entry,-.49,walk,12.9,5.7,.81);
  for(const du of [-4.55,-1.5,1.5,4.55]){
    bar(m.aqua,f,entry+du,-.07,walk,2.94,4.4,.16);
    bar(m.champ,f,entry+du-.04,.02,walk,.095,4.37,.11);
  }
  // Cantilevered entrance supported on the lobby side, not in the
  // narrow service lane. A separate unlabelled portal faces east.
  bar(m.dark,f,entry,2.5,5.46,16.9,.38,6.13);
  bar(m.aqua,f,entry,2.5,5.84,16.62,.13,5.86);
  for(let i=-4;i<=4;i++){
    const u=entry+i*2;
    bar(m.champ,f,u,2.5,5.41,.16,.62,6.06);
    if(i%2===0) rod(m.stone,f.P3(u,-.08,8.9),f.P3(u,4.93,5.97),.097);
  }
  for(const u of [entry-7.92,entry+7.92])bar(m.stone,f,u,.46,walk,.51,5.24,.48);
  bar(m.dark,f,entry,5.5,5.12,16.94,.92,.22);
  const [x,z]=f.P(entry,5.645);
  put3DText(LMK,m.letters,'MENARA BCA',x,5.32,z,...f.v,.49,.085,fid,.17,.075);
  for(const [u,d] of paved){
    if(d>1.86 && Math.abs(u-entry)>2.7 && Math.abs(u-entry)<9.9){
      put(m.stone,LK.cyl(...f.P(u,d-.39),walk-.029,.76,.09,.09,8));
      put(m.warm,LK.cyl(...f.P(u,d-.39),walk+.73,.055,.091,.091,8));
    }
  }
  for(const u of [-12,15,20]){
    const d=Math.min(...[u-1.5,u+1.5].map(s=>gap(...f.P(s,0))));
    if(d<2.42) continue;
    const v=d-1.04;
    if(v>4.7 || [u-1.5,u+1.5].some(s=>gap(...f.P(s,v+.42))<.33)) continue;
    bar(m.stone,f,u,v,walk-.05,2.82,.44,.8);
    bar(m.soil,f,u,v,walk+.38,2.72,.085,.72);
    for(const du of [-.9,0,.9]){
      const [px,pz]=f.P(u+du,v);
      if(!ctx.inBld?.(px,pz,.04)) shrubs.push([px,walk+.465,pz,f.ry,.89,.8,.8,.18,.36,.11,'shrubPucuk']);
    }
  }
  // Fill the forecourt fork *inside* the service loop, not the drive.
  const court=[[-528,1476],[-523.7,1472.6],[-519.28,1489.7],[-521.4,1494.35],[-524.3,1495.32],[-525.56,1486]];
  solid(m.granite,court,PLINTH_EMBED_Y,walk-PLINTH_EMBED_Y);
  const garden=[[-525.34,1476.2],[-524.2,1475.88],[-521.45,1486.6],[-523.82,1486.42]];
  solid(m.stone,garden,walk-.02,.42);
  solid(m.soil,LK.safeInset(garden,.11),walk+.39,.065);
  for(let i=0;i<10;i++){
    const px=-524.67+.225*i,pz=1476.62+i;
    if(!ctx.inBld?.(px,pz,.04)) shrubs.push([px,walk+.445,pz,0,.94,.74,.86,.22,.4,.12,'shrubPucuk']);
  }
  ctx.streetStreamer?.enqueueShrubs?.('bca:arrival',shrubs);
  registerParcelExclusion(ctx,-523.53,1483.4,2.6,9.5,-.21,'bca:fork');
  // Screen the tapered south podium with a bordered planter and inset
  // service walk, not a lawn sticking through the tower wall.
  const bed=[[34,-8],[48,-5],[56,-1.93],[56,.3],[46,-2.48],[34,-4.9]].map(p=>fr.P(...p));
  solid(m.granite,bed,base+.03,.49);
  solid(m.soil,LK.safeInset(bed,.18),base+.515,.08);
  for(let i=0;i<17;i++){
    const u=35+i*1.18,v=-6.25+.24*(u-35);
    (ctx.state.EXTRA_TREES ||= []).push([...fr.P(u,v),'semak_tropis',.42,.35,3,base+.59]);
  }
  return {frontage:site?.road?.frontage?.roadId,landing:f.P(entry,.5)};
}

export function buildBca(ctx,host,m){
  const fr=ctx.LK.frame(BCA.x,BCA.z,BCA.yaw);
  const site=podium(ctx,host,fr,m);
  tower(ctx,fr,host.fid,m);
  return site;
}

// Barrel roof at the East Mall/BCA join. The small roof on the inbound
// branch keeps its separate pitched end and independent ownership.
export function buildBcaArrival(ctx,{fid,ring},m,main){
  const {LK}=ctx, {solid,bar,put,rod}=kit(ctx,fid);
  const roads=getRoadCorridorIntel(ctx);
  const sides=LK.edges(ring).sort((a,b)=>b.l-a.l).slice(0,2);
  const left=sides.sort((a,b)=>a.a[0]+a.b[0]-b.a[0]-b.b[0])[0];
  const right=sides[1];
  const ends=e=>[e.a,e.b].sort((a,b)=>a[1]-b[1]);
  const [a,b]=ends(left), [c,d]=ends(right);
  // Match the north continuation to service way w1376348437, which turns
  // slightly west at the joint with the roof in both city atlases.
  const runs=main?[[[-526.06,1408.3],[-518.48,1408.3],a,c,15],[a,c,b,d,11]]:[[a,c,b,d,4]];
  const point=(p,q,t)=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t];
  const arch=(p,q,t)=>{const [x,z]=point(p,q,t);return [x,(main?6.58:3.92)+(main?1.13:.37)*Math.sin(Math.PI*t),z];};
  const panels=[],beams=main?10:6;
  for(const [l0,r0,l1,r1,n] of runs){
    for(let i=0;i<beams;i++){
      const t=i/beams,t1=(i+1)/beams;
      const v=arch(l0,r0,t),w=arch(l1,r1,t);
      panels.push(...LK.quad(v,w,arch(l1,r1,t1),arch(l0,r0,t1)));
      if(i%2===0)rod(m.dark,v,w,.12);
      if(i===0||i===beams-1){
        const edge=i===0?0:1;
        const u=arch(l0,r0,edge),v=arch(l1,r1,edge);
        rod(m.champ,u,v,.28);
        rod(m.warm,[u[0],u[1]-.18,u[2]],[v[0],v[1]-.18,v[2]],.068);
      }
    }
    for(let i=0;i<=n;i++){
      if(i===0 && l0===a && main)continue;
      const l=point(l0,l1,i/n),r=point(r0,r1,i/n);
      for(let j=0;j<beams;j++)rod(m.metal,arch(l,r,j/beams),arch(l,r,(j+1)/beams),.098);
      if(i%4!==1 && i!==n-1)continue;
      for(const s of main?[.95]:[.039,.96]){
        const [x,y,z]=arch(l,r,s);
        if(roads?.minGroundEdgeClearance(x,z,{maxDist:5})<.28) continue;
        put(m.stone,LK.cyl(x,z,PLINTH_EMBED_Y,y-PLINTH_EMBED_Y,.145,.13,8));
        put(m.metal,LK.cyl(x,z,PLINTH_EMBED_Y,.64,.215,.215,8));
      }
    }
  }
  put(m.aqua,LK.tris(panels,true));
  if(main){
    // Pedestrian strip, columns outside the lane. The BCA side and
    // storefront are separated by the East Mall parent ring here.
    solid(m.granite,[[-526.15,1408.4],[-524.13,1408.4],[-525.6,1441.5],[-525.6,1466.1],[-528.2,1466.1],[-528.52,1441.5]],
      PLINTH_EMBED_Y,.418);
    const portal=LK.frame(-528.1,1452.48,Math.PI/2);
    bar(m.dark,portal,0,-.35,.23,11.5,5.69,.66);
    for(let i=-3;i<=3;i++){
      bar(m.aqua,portal,i*1.47,-.72,.27,1.39,4.42,.13);
      bar(m.champ,portal,i*1.47-.7,-.8,.27,.096,4.45,.11);
    }
    bar(m.warm,portal,0,-.77,4.76,10.6,.083,.12);
    registerParcelExclusion(ctx,-527,1453,1.29,12,.015,'bca:east-walk');
  }
}
