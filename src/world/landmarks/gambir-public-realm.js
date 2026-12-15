import * as THREE from 'three';
import { renderGambirStreetLinks } from './gambir-street-links.js';
import { measure3DText, put3DText } from './text-3d.js';
import { GAMBIR_COACH, GAMBIR_PORTICO, gambirFasciaSignPlan, gambirFrame, kaiRelief } from '../streetscape/gambir-station.js';
import { gambirTransfers } from '../streetscape/gambir-station-cuts.js';

// Light green ceramic entrance piers, ivory screen, silver arched verandas.
// Extents and paths are in the real frontage frames, not the camera axes.
export function gambirPublicRealm(ctx, mat) {
  const { LMK, state, pts2, roadIntel:roads, LK:{frame,box,cyl,ext} }=ctx;
  const st=state.GAMBIR;
  if (!st || !roads) return;
  const F=gambirFrame(st.rings[0]), id=st.id;
  const {white,cream,ink,navy,glass,green,lime,alu,amber,orange,pave,stone,lawn,tile,light}=mat;
  const put=(m,g,owner=id)=>LMK.put(m,g,owner);
  const block=(o,m,u,v,y,w,h,d,owner)=>put(m,box(o,u,v,y,w,h,d),owner);
  const word=(o,m,txt,u,v,y,h,owner=id)=>{
    const [x,z]=o.P(u,v);
    put3DText(LMK,m,txt,x,y,z,...o.v,h,.115,owner,.095,.05);
  };
  const run=(a,b,m,width,y,h,owner=-1)=>{
    const dx=b[0]-a[0], dz=b[1]-a[1];
    const o=frame((a[0]+b[0])/2,(a[1]+b[1])/2,Math.atan2(dz,dx));
    block(o,m,0,0,y,Math.hypot(dx,dz),h,width,owner);
  };
  const beds=[], palms=[];
  function plant(o,u,v,w,d,tree=false) {
    const [x,z]=o.P(u,v);
    if (roads.findGroundRoadAtFootprint(x,z,...o.u,w/2,d/2,.32,true) ||
        ctx.inBld?.(x,z,d*.5+.5)) return;
    const pt={x,z,w,d,u:o.u}; beds.push(pt);
    block(o,stone,u,v,-.15,w,.61,d,-1);
    block(o,lawn,u,v,.46,w-.22,.08,d-.22,-1);
    const count=Math.max(1,Math.floor(w/1.3));
    for(let i=0;i<count;i++) {
      const [X,Z]=o.P(u+w*((i+.5)/count-.5),v);
      globalThis.window?.__EXTRA_SHRUBS?.push([X,.53,Z,o.ry,.75,.55+.11*(i%3),.58,.28,.46,.18]);
    }
    if(tree&&!ctx.inBld?.(x,z,3.5)) {
      state.EXTRA_TREES?.push([x,z,3,.80,.54,2]); palms.push(pt);
    }
  }

  for (const [wall,side] of [[F.w,1],[F.e,-1]]) {
    const o=frame(wall.x,wall.z,Math.atan2(wall.tz*side,wall.tx*side));
    const b=(...a)=>block(o,...a), mid=side*6.85;
    const reach=u=>roads.minGroundEdgeClearance(...o.P(u,0),{driveOnly:true,maxDist:10});
    // Keep each walk at the actual setback. The west service lane curves
    // away north of the court. Its curb must not continue through the lobby.
    const inner=[o.P(-72,0),o.P(72,0)],outer=[];
    for(let i=0;i<=36;i++) {
      const s=-72+i*4;
      const pt=o.P(s,Math.max(.6,reach(s)-.325));
      // Keep the bends but drop collinear 4 m samples. Earcut would emit
      // zero-area triangles after converting these coordinates to Float32.
      if(outer.length>1){
        const a=outer.at(-2), b=outer.at(-1);
        const area=Math.abs((b[0]-a[0])*(pt[1]-a[1])-(b[1]-a[1])*(pt[0]-a[0]));
        if(area<.038)outer.pop();
      }
      outer.push(pt);
    }
    put(pave,ext([[...inner,...outer.reverse()]],-.076,.38));
    b(amber,0,1.24,.38,143,.024,.27);
    // Ventilated horizontal screen over recessed ground glazing. The upper
    // register hides the generic small punched windows of the old extrusion.
    for(let j=-12;j<12;j++)b(glass,j*6+3,.024,.38,5.54,6.36,.12);
    b(lime,0,.22,6.74,150,.42,.45);
    for(let j=-12;j<=12;j++) {
      const s=j*6;
      b(cream,s,.335,.39,.48,6.35,.63);
      b(alu,s-1.6,.139,.40,.075,6.29,.128);
      b(alu,s+1.6,.139,.40,.075,6.29,.128);
    }
    for(const [lo,hi] of [[-74.9,mid-18.95],[mid+18.95,74.9]]) {
      const u=(lo+hi)/2,l=hi-lo;
      b(cream,u,.44,7.16,l,4.55,.48);
      b(ink,u,.52,11.71,l,.14,.43);
      for(let j=lo+2.8;j<hi-.3;j+=2.8)b(stone,j,.69,7.18,.064,4.49,.048);
    }
    // Photo shows one common green carrier with KAI to the left of Gambir.
    // Share the actual piers and fascia dimensions with the sign fitter.
    const {inner:innerPier,radius,fasciaBack,fasciaFace,fasciaBase,fasciaHeight}=GAMBIR_PORTICO;
    b(cream,mid,.26,7.16,37.9,4.84,.52);
    b(lime,mid,(fasciaBack+fasciaFace)*.5,fasciaBase,37.9,fasciaHeight,fasciaFace-fasciaBack);
    const label='Gambir', mark=gambirFasciaSignPlan(measure3DText(label,1,.095));
    const {logo,word:L}=mark;
    const [LX,LZ]=o.P(mid+logo.u,logo.v);
    kaiRelief(logo.w,logo.depth,(g,col)=>put(col===0xed6b23?orange:navy,g.rotateY(o.ry).translate(LX,logo.y,LZ)));
    const [wx,wz]=o.P(mid+L.u,L.v);
    put3DText(LMK,white,label,wx,L.y,wz,...o.v,L.h,L.depth,id,L.track,L.embed);
    for(const j of [-17.7,-innerPier,innerPier,17.7]) {
      const u=mid+j;
      put(lime,cyl(...o.P(u,.63),-.15,10.75,radius,.82,12));
      put(green,cyl(...o.P(u,.63),10.5,6.16,.52,.48,10));
      b(lime,u,.64,9.96,1.85,.81,1.69);
      b(ink,u,.31,16.24,1.75,.37,1.75);
    }
    // Arched metal skin segmented at the raised centre portico, with a
    // separate intrados, edge gutter, supports and warm downlight strip.
    for (const [a,bEnd,top,depth] of [[-70,mid-18.8,4.67,3.3],[mid-18.8,mid+18.8,6.11,4.05],[mid+18.8,71,4.67,3.3]]) {
      const width=bEnd-a, centre=(a+bEnd)/2;
      const curve=t=>top+2.2*t*(1-t);
      for(let i=0;i<8;i++) {
        const t=i/8,T=(i+1)/8, y=curve(t),Y=curve(T), dv=depth/8;
        const [x,z]=o.P(centre,(t+T)*depth*.5);
        put(alu,new THREE.BoxGeometry(width,.13,Math.hypot(dv,Y-y)+.014)
          .rotateX(-Math.atan2(Y-y,dv)).rotateY(o.ry).translate(x,(y+Y)*.5,z));
      }
      b(green,centre,depth,top-.32,width,.35,.23);
      b(green,centre,depth-.72,top-.33,width,.24,1.56);
      const count=Math.ceil(width/7.8);
      for(let j=0;j<count;j++) {
        const s=a+(j+.5)*width/count;
        const d=Math.min(depth-.55,reach(s)-.61);
        if(d<1.6)continue;
        put(green,cyl(...o.P(s,d),-.15,top-.27,.115,.11,8));
        b(green,s,depth*.5,top-.27,.15,.24,depth);
        b(light,s,1.74,top-.35,1.02,.085,.18);
      }
    }
    // Transfer signs under the eaves, sharing the same bracket as the canopy.
    for(const [s,text] of [[-43*side,'TAXI PICK-UP NORTH'],[44*side,'DROP OFF']]) {
      b(navy,s,3.225,3.24,5.55,.92,.12);
      word(o,white,text,s,3.29,3.49,text.length>10?.29:.51);
      for(const du of [-2.35,2.35])b(ink,s+du,3.22,4.12,.065,.46,.065);
    }
  }

  const coach=ctx.REC.b.find(r=>r.id===GAMBIR_COACH);
  if (coach) {
    const d=gambirFrame(pts2(coach.r[0])), o=frame(d.cx,d.cz,d.yaw);
    const owner=ctx.BID?.get(GAMBIR_COACH)??-1;
    const b=(...args)=>block(o,...args,owner);
    const L=Math.min(d.w.l,d.e.l)-.42;
    // Separate ground-level intercity shelter, open on both sides, not a
    // TransJakarta high-platform station. Two tiled strips seen from Monas.
    b(pave,0,0,-.15,L,.51,6.84);
    b(amber,0,2.28,.36,L-.14,.023,.24);
    for(const side of [-1,1]) {
      const [x,z]=o.P(0,side*1.82);
      put(tile,new THREE.BoxGeometry(L+.45,.16,3.77).rotateX(side*.215).rotateY(o.ry).translate(x,4.31,z),owner);
      b(cream,0,side*3.6,3.69,L+.48,.25,.17);
      b(green,0,side*2.79,3.51,L,.28,.14);
      for(let i=-4;i<=4;i++) put(green,cyl(...o.P(i*5,side*2.79),-.15,3.76,.117,.117,8),owner);
    }
    b(ink,0,0,4.59,L+.55,.17,.40);
    for(let i=-4;i<=4;i++) b(cream,i*5,0,3.59,.15,.23,6.85);
    b(glass,4.4,0,.36,8.2,2.94,3.15);
    b(cream,4.4,0,3.30,8.9,.32,3.48);
    b(navy,4.4,1.68,2.29,8.42,1,.28);
    word(o,white,'DAMRI',4.4,1.84,2.45,.66,owner);
    for(const u of [-18,-10,-5,13,18]){
      b(ink,u,0,.36,3,.44,.74);
      b(cream,u,0,.8,3.1,.1,.85);
      b(green,u,0,.85,3,.5,.095);
    }
    for (const v of [4.94,-4.56]) b(stone,v<0?-3:0,v,-.08,v<0?36:L,.43,v<0?2.24:3.04);
    for (const u of [-8,0,9]) plant(o,u,-6.48,5.2,1.29,u===0);
  }

  const verge=frame(F.cx,F.cz,F.yaw);
  // The eastern public footway continues north/south behind the service drive.
  // At its far side the paved leads terminate ON the two mapped footways.
  block(verge,pave,0,-30.61,-.11,151,.455,2.66,-1);
  block(verge,amber,0,-30.54,.345,150,.021,.26,-1);
  for(const s of [-69,-56,-43,-30,-17,-4,21,34,47,58]) {
    plant(verge,s,-33.33,8.63,2.18,true);
    if(s!==58) plant(verge,s,-40.2,6.8,1.93);
  }
  for(const s of [-60,-34,-8,18,44]) {
    block(verge,stone,s,-37.34,-.15,3.6,.85,.7,-1);
    block(verge,ink,s,-37.34,.70,3.69,.1,.77,-1);
  }
  // The knee of the east sidewalk is the signalised Pejambon intersection,
  // NOT a third invented BRT station. Walk links span only the service lanes.
  const crossings=[];
  for (const rd of ctx.ROADS) for(const link of gambirTransfers(rd)) {
    const [x,z,tx,tz]=rd.pl.at(link.at), road=frame(x,z,Math.atan2(tz,tx));
    const sign=Math.sign((link.end[1]-z)*tx-(link.end[0]-x)*tz);
    const hw=rd.r.w*.5, y=rd.y0, p=road.P(0,sign*(hw+.79));
    const b=(...args)=>block(road,...args,-1);
    // Flush landings at the lowered curb rather than a slab across traffic.
    for (const side of [-1,1]) {
      b(stone,0,side*(hw+.415)+.0001,-.14,3.68,y+.175,.808);
      b(amber,0,side*(hw+.22),y+.035,3.36,.016,.27);
    }
    for(let j=-2;j<=2;j++) b(white,j*.67,0,y+.017,.38,.014,2*hw-.2);
    // At the diagonal south path, align the landing end with the kerb;
    // a centred rectangular stroke would clip the drive at the inside turn.
    const a=road.P(-1.64,sign*(hw+.79)), corner=road.P(1.64,sign*(hw+.79));
    const delta=[link.end[0]-p[0],link.end[1]-p[1]];
    const far=([x,z])=>[x+delta[0],z+delta[1]];
    put(pave,ext([[a,corner,far(corner),far(a)]],-.061,.322),-1);
    run(road.P(0,sign*(hw+.62)),link.end,amber,.29,.322,.021);
    if(rd.r.id==='w201183598'){
      const land=road.P(0,-sign*(hw+.8)), gate=[277.45,-771.8];
      run(land,gate,pave,3.12,-.058,.382);
      run(land,gate,amber,.29,.324,.016);
    }
    crossings.push([rd.r.id,x,z]);
  }
  return {crossings,beds,palms,links:renderGambirStreetLinks(ctx,mat)};
}

