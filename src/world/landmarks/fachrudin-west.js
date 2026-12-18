import * as THREE from 'three';
import { put3DText } from './text-3d.js';
import { ringSignedArea } from '../arch/tectonic-kernel.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { parkVehicle } from '../../sim/parked-cars.js';

// Survey control: two independent street tangents (not the longest wall).
// Fachrudin +v faces southeast; south Jati Baru frontage faces -v.
// OSM geometry + n6259968425/6259968426, n6190349487/6190345190; WV02 2025-07-21
// for pitches/plan; Street View 55_1C_Bcmg6Elulo95A8cA for the church,
// adjoining curved glazing and canal path. Plant/parking counts are estimates.
export function createFachrudinWest(ctx, m) {
  const { frame, box, ext, cyl, hipOBB, safeInset, hollowParapet, edges, safeRoofBox } = ctx.LK;
  const F = frame(-1267.5, -119.5, -1.037), J = frame(-1287.5, -229, .157);
  const surface = .19;

  function finish(fid,top,h,lv) {
    if(ctx.FT?.[fid]) Object.assign(ctx.FT[fid],{top,hTxt:'±'+Math.round(h)+' m · '+lv+' plantas'});
  }
  function shade(f,rows) {
    for(const [u,v,r] of rows) (ctx.state.EXTRA_TREES ||= []).push([...f.P(u,v),'ketapang_tier',r,.74,2]);
  }
  function site(fid, f) {
    const put = (mat,g) => ctx.LMK.put(mat,g,fid);
    const bar = (mat,...a) => put(mat,box(f,...a));
    const block = (mat,u0,u1,v0,v1,y,h) => bar(mat,(u0+u1)/2,(v0+v1)/2,y,u1-u0,h,v1-v0);
    const sign = (mat,text,u,v,y,h,dir=1) => {
      const [x,z] = f.P(u,v);
      put3DText(ctx.LMK,mat,text,x,y,z,dir*f.v[0],dir*f.v[1],h,.11,fid,.065,.065);
    };
    function pave(u0,u1,v0,v1,mat=m.deck) {
      registerParcelExclusion(ctx,...f.P((u0+u1)/2,(v0+v1)/2),(u1-u0)/2,(v1-v0)/2,f.a,'fachrudin-west');
      block(mat,u0,u1,v0,v1,-.15,surface+.15);
    }
    function bed(u,v,w,tree,scale=.76) {
      bar(m.stone,u,v,surface,w,.25,1.45);
      bar(m.soil,u,v,surface+.25,w-.22,.06,1.24);
      const y=surface+.31;
      if (tree) (ctx.state.EXTRA_TREES ||= []).push([...f.P(u,v),tree,scale,.82,2,y]);
      const rows=[];
      for (let i=.5;i<w-.3;i+=.78) {
        if (tree && Math.abs(i-w/2)<.68) continue;
        const [x,z]=f.P(u+i-w/2,v);
        rows.push([x,y,z,f.a,.78,.51,.8,.16,.42,.13,'shrubPucuk']);
      }
      if (ctx.streetStreamer?.enqueueShrubs) ctx.streetStreamer.enqueueShrubs('fachrudin-west-'+fid+'-'+u,rows);
      else (globalThis.__EXTRA_SHRUBS ||= []).push(...rows);
    }
    function bays(u,v,n,occupied,motos=false) {
      const pitch=motos?1.13:2.68;
      for (let i=0;i<=n;i++) {
        const x=u+i*pitch;
        bar(m.line,x,v,surface,.095,.033,motos?2.25:5.1);
        if (i<n && occupied.includes(i)) parkVehicle(ctx,...f.P(x+pitch/2,v),f.ry+Math.PI/2,surface,motos?'moto':'car');
      }
    }
    function canopy(u,v,w,d,y,dir=1) {
      bar(m.metal,u,v,y,w,.32,d);
      bar(m.white,u,v+dir*(d/2-.08),y-.08,w,.32,.16);
      for (const x of [u-w/2+.33,u+w/2-.33]) bar(m.stone,x,v+dir*(d/2-.36),surface,.28,y-surface,.32);
    }
    return { put,bar,block,sign,pave,bed,bays,canopy };
  }

  // Each apron ends AT the next site; gaps correspond to the service drive
  // (w1034801668), canal, side streets and the unmodified road renderer.
  function front(s,u0,u1,v,walk=22.5,end=25.8) {
    s.pave(u0,u1,v,walk);
    s.pave(u0,u1,walk,end,m.stone);
    s.block(m.dark,u0,u1,walk+.08,walk+.23,surface,.032);
    s.block(m.yellow,u0,u1,end-1.56,end-1.28,surface,.048);
    s.block(m.green,u0,u1,end-.38,end,surface,.042);
    for(let u=u0+1;u<u1-.18;u+=2.25) s.bar(m.deck,u,(walk+end)/2,surface,.042,.021,end-walk);
  }
  function utility(put,ring,y) {
    const fit=safeRoofBox(ring,{maxW:5.4,maxD:3.1,margin:1.2});
    if (!fit) return;
    const r=frame(fit.cx,fit.cz,fit.ang);
    put(m.dark,box(r,0,0,y,fit.pw,.17,fit.pd));
    for(const i of [-1,1]) {
      const x=i*.24*fit.pw;
      put(m.metal,box(r,x,0,y+.17,.38*fit.pw,.74,fit.pd*.68));
      const radius=Math.min(.49,fit.pw*.15,fit.pd*.25);
      put(m.dark,cyl(...r.P(x,0),y+.91,.08,radius,radius,10));
    }
  }
  // A continuous glazed reveal behind the masonry, not a coplanar window
  // texture. Keep the true L-corner/rear lightwell and the narrow party walls.
  function range(f,h,storeys,wall,options={}) {
    return ({fid,ring})=>{
      const { roof,margin=.22,side=1,facade,frontage,vents=true }=options;
      const s=site(fid,f), {put}=s;
      // Canonical and expanded packs can have opposite winding. LK.edges
      // uses CCW for its outward normal. Clip the one service road stub
      // and the back of the eastern house at the wider canonical bank.
      let footprint=safeInset(ring,margin);
      if (ringSignedArea(footprint)<0) footprint.reverse();
      if (options.clip) footprint=footprint.map(([x,z])=>{
        const u=(x-f.cx)*f.u[0]+(z-f.cz)*f.u[1];
        const v=(x-f.cx)*f.v[0]+(z-f.cz)*f.v[1];
        return f.P(u,options.clip(v));
      });
      const eave=roof?h-1.65:h;
      const lift=eave/storeys;
      put(m.stone,ext([footprint],-.15,.42));
      put(m.glass,ext([safeInset(footprint,.49)],.4,eave-.3));
      for(let i=0;i<storeys;i++) {
        const y=i*lift;
        if (i) put(wall,ext([footprint],y-.27,y+.74));
        else put(wall,hollowParapet(footprint,lift-.72,lift-.27,0,.56));
      }
      for(const e of edges(footprint,1.4)) {
        const facing=(e.n[0]*f.v[0]+e.n[1]*f.v[1])*side;
        const n=Math.max(1,Math.floor(e.l/(facing>.86?3.15:3.75)));
        if (Math.abs(facing)<.86 && options.party) {
          put(wall,box(e.fr,e.l/2,.31,.42,e.l,.001+eave-.83,.62));
          continue;
        }
        for(let j=0;j<=n;j++){
          const width=(j===0||j===n) ? .63:(facing<-.85?1.52:(facade?.pier||.42));
          const u=j===0 ? .32:j===n?e.l-.32:j*e.l/n;
          put(facade?.color||wall,box(e.fr,u,.295,.42,width,eave-.82,.59));
        }
        if (facade?.shade && facing>.84) {
          for(let i=1;i<storeys;i++) put(facade.color,box(e.fr,e.l/2,-.1,i*lift-.16,e.l,.18,.62));
        }
      }
      put(roof?wall:m.deck,ext([footprint],eave-.41,eave));
      if(roof) {
        // Follow all four walls, including the skew on the paired Jati Baru
        // roofs. A utility-sized inscribed box leaves a broad false flat rim.
        const roofRing=safeInset(footprint,.23);
        const span=Math.min(...edges(roofRing).map(e=>e.l));
        put(roof,ctx.LK.polyLimasan(roofRing,eave,1.65,0,span*.37,2));
      } else {
        put(wall,hollowParapet(footprint,h,h+.48,0,.22));
        if(vents) utility(put,footprint,h);
      }
      finish(fid,roof?h+.04:h+(vents ? .99 : .48),h,storeys);
      frontage?.(s);
    };
  }

  // Amaris: wraparound gallery with a recessed core, white ribbon slab
  // edges and a red vertical blade. The hotel is the 9-storey footprint,
  // not the lower dark roof immediately southwest.
  function amaris({fid}) {
    const s=site(fid,F), {bar,block,sign,put}=s;
    const shell=[[ -7.42,-22.35],[7.42,-22.35],[7.42,-.24],[-7.42,-.24]].map(p=>F.P(...p));
    put(m.stone,ext([shell],-.15,.4));
    block(m.glass,-5.96,5.96,-21.6,-1.46,.4,30.78);
    block(m.ivory,-5.9,5.9,-22.18,-21.47,.4,30.78);
    for(let i=1;i<=9;i++) {
      const y=3.5*i;
      put(m.white,ext([shell],y-.33,y));
      if(i===9) break;
      put(m.white,hollowParapet(shell,y,y+.59,0,.19));
      put(m.dark,hollowParapet(shell,y+.89,y+.99,0,.1));
      for(const u of [-7.24,7.24]) for(let k=0;k<6;k++) bar(m.metal,u,-1.3-k*4,y+.59,.095,.31,.095);
      for(const x of [-4.8,-2.4,0,2.4,4.8]) bar(m.metal,x,-.33,y+.59,.095,.31,.095);
    }
    for(const side of [-1,1]) {
      for(let i=0;i<6;i++) {
        const z=-1.12-i*4.14;
        bar(m.white,side*7.16,z,.4,.44,30.78,.44);
        bar(m.ivory,side*5.94,z,.4,.34,30.78,.63);
      }
      bar(m.ivory,side*3.9,-1.46,.4,.45,30.78,.38);
    }
    block(m.red,6.99,7.66,-15.56,-8.04,.4,32.05);
    for(let i=1;i<9;i++) for(const v of [-13,-10.6]) bar(m.dark,7.68,v,3.5*i+.47,.07,2.08,.47);
    put(m.white,hollowParapet(shell,31.5,32.21,0,.24));
    utility(put,shell,31.5);
    bar(m.white,0,-.37,32.15,12.15,1.36,.24);
    sign(m.red,'amaris hotel',0,-.21,32.36,.94);
    for (const [i,col] of [m.orange,m.yellow,m.mint,m.blue].entries()) bar(col,-5.72+i*.72,-.19,.4,.36,6.47,1.35);
    finish(fid,33.51,31.5,9);
    shade(F,[[-10.17,-23.4,.96],[-7.1,-42.4,.92],[6.9,-31.1,.88],
      [9.1,-17,.73],[9.47,-6.32,.7],[-12.1,13.63,.8]]);
    front(s,-10.7,10,-.3);
    s.canopy(1.15,2.06,7.7,7.2,3.75);
    s.block(m.stone,-2.15,4.45,-1.42,6.05,.19,.16);
    s.bed(-7.63,5.18,4.9,'palem');
    s.bed(7.68,19.9,4.08,'ketapang_tier');
    s.bays(-10.1,10,2,[0,1]);
    s.bays(5.63,4.6,3,[0,1,2],true);
  }

  // Street View Apr 2025: bowed blue-green corner articulated by pale
  // strips. Leave the mapped low outbuilding (expanded atlas) in front.
  function curve({fid}) {
    const s=site(fid,F), {put}=s;
    const ring=[[42,-18.4],[52.95,-18.4],[53.45,-.22],...[1,2,3,4,5,6].map(i=>[49.85+3.6*Math.cos(i*Math.PI/12),-.22+3.6*Math.sin(i*Math.PI/12)]),[42.25,3.38]].map(p=>F.P(...p));
    put(m.stone,ext([ring],-.15,.54));
    put(m.glass,ext([safeInset(ring,.24)],.54,13.62));
    for(let i=1;i<4;i++) {
      put(m.ivory,ext([ring],3.5*i-.37,3.5*i+.54));
      put(m.teal,hollowParapet(ring,3.5*i+1.69,3.5*i+1.81,-.12,.2));
    }
    for(const u of [42.36,44.8,47.28,49.8]) s.bar(m.metal,u,3.12,.54,.14,13.08,.28);
    put(m.deck,ext([ring],13.62,14));
    put(m.ivory,hollowParapet(ring,14,14.55,0,.27));
    utility(put,ring,14);
    finish(fid,14.99,14,4);
    shade(F,[[39.87,-22.65,.82],[47.39,-21.1,.81],[55.68,-12.37,.75],[56.21,.54,.73],
      [55.84,17.77,.95],[42.27,17.48,.81]]);
    front(s,40,57,3.32);
    s.bed(48.7,20.38,6.4,'ketapang_tier');
    s.bays(41.43,14.5,4,[0,1,3],true);
  }

  function church({fid}) {
    const s=site(fid,F), {put,bar,block}=s;
    // The uncut rear OSM corner is in the expanded canal mesh. Follow
    // the wider bank through the setback, retaining the mapped dogleg.
    const ring=[[59.7,-5],[57.5,-5],[57.5,-18.1],[71,-11.35],[74.12,-9.62],[74.12,6.73],[59.7,6.73]].map(p=>F.P(...p));
    put(m.sand,ext([ring],-.15,11.97));
    put(m.ivory,hollowParapet(ring,11.97,12.55,0,.38));
    put(m.brick,hipOBB({...F,u0:60.2,u1:73.62,v0:-9,v1:6.25},11.97,2.6,0));
    block(m.glass,64.61,69.21,6.73,6.85,4.81,6.05);
    for(const u of [66.16,67.66]) bar(m.white,u,6.98,4.81,.21,6.05,.33);
    for(const u of [64.14,69.68]) {
      bar(m.ivory,u,7.12,.19,.92,11.64,.82);
      bar(m.white,u,7.2,10.65,1.11,.35,.89);
    }
    for(const u of [61.59,72.22]) for(let i=1;i<=7;i++) bar(m.ivory,u,6.76,1.36*i,3.71,.063,.074);
    for (const y of [10.92,11.65,12.11]) bar(m.ivory,66.91,7.07,y,14.84,.35,.84);
    block(m.ivory,60.3,73.5,6.69,7.43,3.56,1.25);
    s.sign(m.dark,'GEREJA KRISTUS TUHAN',66.91,7.48,3.95,.53);
    bar(m.dark,66.91,6.8,.23,4.33,3.31,.19);
    bar(m.metal,66.91,6.94,.23,.14,3.31,.14);
    finish(fid,14.57,14,4);
    front(s,57,75.35,6.64,21.25,24.25);
    s.canopy(66.91,8.54,6.64,3.9,3.24);
    for(let i=0;i<10;i++) bar(m.deck,62.13,11.1+i*.52,.19,5.3,.026,.084);
    for(const u of [59.31,63.7,69.76,74.16]) bar(m.ivory,u,15.87,.19,.42,1.94,.42);
    for(const u of [59.64,60.02,60.4,60.78,61.16,61.54,61.92,62.30,62.68,63.06,63.44]) bar(m.white,u,15.87,.19,.085,1.61,.11);
    for(const y of [.31,1.65]) bar(m.white,61.53,15.87,y,4.36,.13,.12);
    bar(m.deck,72,15.87,.19,4.4,.8,.26);
    s.bed(71.97,14.62,4,'ketapang_tier',.75);
    s.bed(59.74,19.48,4.53,'glodokan',.7);
    bar(m.dark,75,13.91,.19,.51,.78,13.7);
    for(let i=0;i<8;i++) bar(m.yellow,75,7.43+i*1.76,.19,.53,.8,.8);
    bar(m.stone,75,13.91,.99,.64,.15,13.76);
  }

  // The arched loggia is the small, two-level Hotel Tugu Asri on the
  // south side of Jati Baru. The large flat deck next door is independent.
  function tugu({fid}) {
    const s=site(fid,J), {put,block,bar}=s;
    block(m.stone,-60.14,-47.53,16.61,34.82,-.15,.63);
    block(m.glass,-59.78,-47.93,17.76,34.52,.48,6.42);
    block(m.deck,-60.14,-47.53,20.06,34.82,.48,6.42);
    for(const y of [3.35,6.75]) block(m.ivory,-60.14,-47.53,16.61,34.82,y,.36);
    for(let i=0;i<=8;i++) {
      const u=-59.97+1.54*i;
      bar(m.ivory,u,17.06,.48,.26,6.3,.76);
      if(i===8) break;
      // Open arch, not an opaque painted disk.
      const g=new THREE.RingGeometry(.55,.77,10,1,0,Math.PI);
      put(m.ivory,g.rotateY(Math.PI+J.ry).translate(...J.P3(u+.77,16.63,5.98)));
      bar(m.deck,u+.77,16.84,3.71,1.31,.81,.24);
    }
    bar(m.ivory,-53.84,16.68,6.84,12.6,.74,.33);
    finish(fid,7.58,7.5,2);
    shade(J,[[-62.04,37.09,.81],[-64.1,52.6,.96],[-58.12,52.4,1.06],[-48.5,55.6,1.08],
      [-40,54.81,.98],[-31.25,57.45,.91],[-23.47,59.99,1.09],[-10.6,57.48,.85],
      [-3.61,53.12,1.04],[3.8,46.96,.83]]);
    s.pave(-61.55,-45.77,9.52,16.69,m.stone);
    for(let i=0;i<24;i++) bar(m.dark,-56.34+i*.39,13.6,.19,.073,1.94,.096);
    for(const y of [.34,1.88]) bar(m.dark,-51.82,13.6,y,9.16,.12,.14);
    for(const x of [-60.98,-56.6,-47.44]) bar(m.deck,x,13.6,.19,.43,2.39,.48);
    bar(m.deck,-58.79,13.59,2.57,4.94,.34,.82);
    put(m.red,new THREE.CylinderGeometry(1,1,.23,28).rotateX(Math.PI/2).scale(2.39,1.09,1).rotateY(J.ry).translate(...J.P3(-58.79,13.16,3.29)));
    s.sign(m.white,'HOTEL',-58.79,13,3.42,.39,-1);
    s.sign(m.white,'TUGU ASRI',-58.79,13,2.83,.44,-1);
    s.bed(-49.39,11.41,6.22,'ketapang_tier',.84);
  }
  const backHouse=(u0,u1,h,wall,roof,clip)=>range(F,h,Math.round(h/3.5),wall,{
    roof,clip,party:true,vents:false,frontage(s) {
      s.pave(u0,u1,-22.65,-16.45,m.stone);
      const u=(u0+u1)/2;
      s.bar(m.metal,u,-21.69,2.91,u1-u0-1,.14,2.75);
      s.bays(u0+.4,-20.54,2,[0],true);
    }
  });
  return {
    amaris, curve, church, tugu,
    westOfAmaris: range(F,10.5,3,m.ivory,{facade:{pier:.82},frontage(s) {
      front(s,-32.87,-10.7,2.94);
      s.canopy(-21.5,4.9,6.4,4.35,3.1);
      s.bays(-31.75,7.25,2,[0,1]);
      s.bays(-17.28,8.12,2,[0]);
      s.bed(-28.43,20.7,6.31,'ketapang_tier',.88);
      s.bed(-13.54,20.7,4.58,'glodokan');
    }}),
    sinarOffice: range(F,7.6,2,m.ivory,{roof:m.brick,clip:v=>Math.min(v,2.46),frontage(s) {
      front(s,-42.6,-32.87,2.38);
      s.bays(-36.76,8.1,3,[1,2],true);
      s.bed(-39.15,20.7,5.1,'ketapang_tier');
    }}),
    southEnd: range(F,14,4,m.sand,{facade:{pier:.68,color:m.ivory,shade:true},frontage(s) {
      front(s,-72,-49.53,3.5);
      s.canopy(-63.35,5.42,5.7,4.22,3.13);
      s.bays(-59.18,8.75,3,[0,2]);
      s.bed(-67.77,20.7,6.55,'ketapang_tier',.83);
      s.bed(-53.9,20.7,5.2,'glodokan');
    }}),
    alleyEast: backHouse(-59.79,-52.2,7,m.sand,m.brick,v=>Math.max(v,-45.7)),
    alleyMid: backHouse(-65.88,-59.79,10.5,m.ivory),
    alleyWest: backHouse(-74,-65.88,7,m.white,m.slate),
    eastOfAmaris: range(F,14,4,m.ivory,{facade:{color:m.metal,pier:.34,shade:true},frontage(s) {
      front(s,10,28.6,1.74);
      s.canopy(19.6,4.16,6.2,5.19,3.2);
      s.bays(10.71,8.37,2,[1]);
      s.bays(23.61,6.68,4,[0,1,3],true);
      s.bed(13.74,20.38,6.41,'ketapang_tier',.91);
      s.bed(25.88,20.38,4.48,'glodokan');
    }}),
    narrow: range(F,10.5,3,m.stone,{party:true,frontage(s) {
      front(s,28.6,40,-1.19);
      s.canopy(34.39,.11,5.8,3.15,3.28);
      s.bays(29.25,7.1,2,[0,1]);
      s.bed(36.85,20.38,5.11,'ketapang_tier');
    }}),
    jatiCourt: range(J,14,4,m.white,{side:-1,facade:{pier:.62},frontage(s) {
      s.pave(-45.77,-25.97,7.94,30.55);
      s.canopy(-35.53,28.34,6.45,4.61,3.27,-1);
      s.bays(-44.92,26.5,2,[0,1]);
      s.bays(-31.88,26.51,2,[0]);
      s.bed(-42.18,10.12,5.84,'ketapang_tier',.94);
      s.bed(-29.35,10.12,5.23,'glodokan');
    }}),
    oasis: range(J,14,4,m.ivory,{side:-1,roof:m.brick,facade:{color:m.sand,pier:.69},frontage(s) {
      shade(J,[[17.42,35.21,.94],[23.47,29.8,1.05],[29.25,24.74,1.02],[35.39,19.36,.92],
        [42.32,13.21,.95],[24.77,16.32,.85],[32.48,12.29,.83]]);
      s.pave(-7.15,21.71,4.91,11.26,m.stone);
      s.canopy(9.7,9.06,6.18,3.52,3.32,-1);
      s.bed(17.15,6.52,7.25,'ketapang_tier');
      s.pave(-12.25,-7.15,4.91,42.8);
      s.bays(-6.75,7.37,3,[0,1,2],true);
      s.bed(-4.49,15.29,3.15,'glodokan');
    }}),
    rearCourt: range(J,14,4,m.sand,{side:-1,roof:m.brick,margin:1.72,frontage(s) {
      s.pave(-7.15,13.6,27.21,29.99,m.stone);
      s.pave(-7.15,-4.26,29.99,42.8,m.stone);
      s.bed(10.56,28.33,5.2,'ketapang_tier',.71);
    }}),
    pharmacy: range(J,10.5,3,m.ivory,{party:true,frontage(s) {
      // Node n6190345190 is on this narrow lot. No assumed billboard or
      // temporary construction branding on the unrelated corner building.
      s.pave(37.39,48.75,-16.84,-1.24);
      s.canopy(42.11,-14.72,8.07,4.22,3.13);
      s.bays(37.98,-7.73,4,[0,2,3],true);
      s.bed(45.64,-3.13,4.85,'glodokan');
    }}),
    jatibaruEast: range(J,14,4,m.sand,{party:true,facade:{color:m.timber,pier:.66,shade:true},frontage(s) {
      s.pave(20.32,37.39,-14.11,-4.29);
      s.canopy(29.49,-12.63,5.7,3.45,3.18);
      s.bays(20.94,-9.67,2,[0,1]);
      s.bed(34.55,-6.77,4.68,'ketapang_tier');
    }}),
    jatibaruMid: range(J,14,4,m.white,{party:true,facade:{pier:.93},frontage(s) {
      s.pave(8.15,20.32,-11.25,-4.29,m.stone);
      s.bays(14.97,-8.7,4,[1,2],true);
      s.bed(10.71,-6.09,3.58,'glodokan');
    }}),
    jatibaruWest: range(J,10.5,3,m.ivory,{party:true,vents:false,frontage(s) {
      s.pave(1.75,8.15,-12.18,-4.29);
      s.bar(m.metal,4.94,-10.91,3.17,4.18,.23,2.35);
    }}),
    canalCorner: range(J,7,2,m.ivory,{margin:1.52,facade:{color:m.white,pier:.62},frontage(s) {
      shade(J,[[97.5,-10,.86],[96.65,-4.18,1.05],[96,1.4,.84],[63.84,-7.9,.77],[62.25,-1.42,.86]]);
      s.pave(64.13,93.49,-16.25,3.24,m.stone);
      s.canopy(80.64,-9.19,7.21,5.82,3.19);
      s.bays(66.31,-6.78,3,[0,2]);
      s.bed(68.68,1.27,7.42,'ketapang_tier',.91);
      s.bed(89.32,1.27,6.85,'ketapang_tier',.82);
    }}),
  };
}
