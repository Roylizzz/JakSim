import * as THREE from 'three';
import { registerWorldSeat, registerWorldInteraction, registerWorldVenue } from '../../sim/citywide-world-intelligence.js';
import { tubeBetween } from '../arch/tectonic-kernel.js';
import { measure3DText, put3DText } from './text-3d.js';
import signs from './skyline-signs.json' with { type: 'json' };

// Local u follows the shopfront, v faces the street. The two atlas rings
// wind differently, so pick endpoints by position, never vertex number.
function frontage(ctx, fid, m, f) {
  const put = (mat,g) => ctx.LMK.put(mat,g,fid);
  const box = (mat,...dims) => put(mat,ctx.box(f,...dims));
  const post = (mat,u,v,...dims) => put(mat,ctx.cyl(...f.P(u,v),...dims));
  function letters(mat,text,u,v,y,h,italic=0) {
    const [x,z]=f.P(u,v);
    put3DText(ctx.LMK,mat,text,x,y,z,...f.v,h,.13,fid,.08,.05,{italic,carrierMat:m.dark});
  }
  function emblem(name,u,v,y,w) {
    const [pw,ph,layers]=signs[name], s=w/pw;
    const path = a => {
      const points=[];
      for(let i=0;i<a.length;i+=2) points.push(new THREE.Vector2((a[i]-pw/2)*s,(ph/2-a[i+1])*s));
      return points;
    };
    layers.forEach(([key,groups],i)=>{
      const shapes=groups.map(([outer,...holes])=>{
        const shape=new THREE.Shape(path(outer));
        for(const hole of holes) shape.holes.push(new THREE.Path(path(hole)));
        return shape;
      });
      const [x,z]=f.P(u,v+(name==='subway'?0:i)*.072-.025);
      put(m[key],new THREE.ExtrudeGeometry(shapes,{depth:.096,bevelEnabled:false})
        .rotateY(f.ry).translate(x,y,z));
    });
  }
  function stair(u,width,depth,rise,count) {
    const tread=depth/count;
    for(let i=0;i<count;i++) {
      const v=depth-(i+.5)*tread;
      box(m.stone,u,v,-.15,width,.31+(i+1)*rise/count,tread);
      box(m.white,u,v+tread/2,.12+(i+1)*rise/count,width,.04,.048);
    }
    for(const x of [u-width/2+.16,u+width/2-.16]) {
      for(const v of [tread/2,depth-tread/2]) post(m.dark,x,v,.16,1+rise*(1-v/depth),.042,.042,6);
      const [ax,az]=f.P(x,0),[bx,bz]=f.P(x,depth);
      put(m.dark,tubeBetween([ax,1.16+rise,az],[bx,1.16,bz],.048,6));
    }
  }
  function hedge(u,v,width) {
    box(m.stone,u,v,-.15,width,.65,.78);
    box(m.leaf,u,v,.50,width-.1,.62,.69);
    for(let i=0;i<Math.floor(width);i++) post(m.leaf,u-width/2+.5+i,v,1.08,.18+i%2*.09,.32,.21,7);
  }
  return {box,post,letters,emblem,stair,hedge};
}

export function theaterEntrance(ctx,site,m) {
  const sw=site.ring.reduce((a,b)=>a[0]<b[0]?a:b);
  const f=ctx.LK.frame(...sw,0);
  const {box,post,letters,emblem,stair,hedge}=frontage(ctx,site.fid,m,f);
  // Taper back from the service bend at the west end. Leave a continuous
  // pedestrian strip outside the stairs and hedge rather than paving the lane.
  const apron=[[0,0],[87.5,0],[87.5,6.87],[42,6.87],[0,5.79]];
  ctx.LMK.put(m.stone,ctx.ext([apron.map(p=>f.P(...p))],-.15,.16),site.fid);
  for(const x of [9,48]) {
    box(m.metal,x,4.72,.16,.61,.023,2.6);
    for(let j=0;j<5;j++) box(m.gold,x+(j-2)*.11,4.72,.183,.044,.022,2.55);
  }
  for(const [u,length] of [[26,20],[65,13],[80,9]]) {
    box(m.dark,u,5.85,.16,length,.021,.21);
    for(let j=1;j<length;j++) box(m.metal,u-length/2+j,5.85,.181,.055,.012,.2);
  }
  // The stepped bookends and offset blue portal break the long louver wall.
  box(m.white,43.75,.25,5.6,87.5,5.05,1.12);
  for(const side of [1,-1]) for(let i=0;i<4;i++)
    box(m.white,(side===1?0:87.5)+side*(i+.5)*1.34,.49,1.14,1.34,15-i*1.62,1.25);
  const title='Djakarta Theater', h=1.48, markWidth=5.1, gap=1.65;
  const titleWidth=measure3DText(title,h,.08);
  const left=5.7, span=titleWidth+gap+markWidth;
  box(m.dark,left+span/2,.52,14.7,span+1.16,2.69,1.1);
  letters(m.gold,title,left+titleWidth/2,1.18,15.03,h);
  emblem('xxi',left+titleWidth+gap+markWidth/2,1.08,16.05,markWidth);
  box(m.white,44,1,19.1,88.2,1.14,2.54);
  for(let i=0;i<19;i++) box(m.light,3+i*4.5,1.77,18.96,.56,.15,.28);
  box(m.blue,48,.83,1.1,13.7,13.6,1.52);
  for(const x of [40.7,55.3]) box(m.metal,x,1.22,1.05,.91,14.25,2.25);
  box(m.metal,48,1.22,14.68,13.7,.62,2.25);
  letters(m.light,'PLANET SPORTS',48,1.69,9.42,1.06,.23);
  letters(m.red,'ASIA',51,1.69,8.39,.79,.23);
  for(const [x,width] of [[9,11],[48,9]]) {
    stair(x,width,3.42,1.04,6);
    box(m.glass,x,.7,1.2,width,3.98,2);
    for(let i=-2;i<=2;i++) box(m.metal,x+i*width/5,1.82,1.2,.12,3.96,.4);
    box(m.dark,x,2.18,5.13,width+2,.32,4.96);
    for(const d of [-1,1]) post(m.metal,x+d*(width/2+.47),3.86,-.15,5.32,.115,.115,8);
    for(const v of [2.1,4.2]) box(m.light,x,v,5.05,width,.08,.12);
  }
  letters(m.gold,'Cinema',7.69,4.75,5.32,.77,.16);
  emblem('xxi',12.4,4.67,5.79,2.55);
  for(const [u,w] of [[26,18],[66,12],[80,9]]) {
    hedge(u,3.28,w);
    for(let i=0;i<w;i+=2) box(m.metal,u-w/2+i,0,1.15,.15,4.46,.88);
  }
  for(const x of [2,16,37,59,73,86]) {
    post(m.orange,x,4.82,.16,.69,.21,.043,8);
    post(m.white,x,4.82,.48,.09,.146,.122,8);
  }
}

export function skylineCorner(ctx,site,m) {
  const corner=site.ring.reduce((a,b)=>a[1]-a[0]>b[1]-b[0]?a:b);
  const f=ctx.LK.frame(...corner,0);
  const {box,post,letters,emblem,stair,hedge}=frontage(ctx,site.fid,m,f);
  const west=frontage(ctx,site.fid,m,ctx.LK.frame(...corner,Math.PI/2));
  const terrace=[[1.65,0],[39.5,.5],[39.5,4.94],[20,3.98],[3.2,2.67],[1.65,1.25]];
  ctx.LMK.put(m.stone,ctx.ext([terrace.map(p=>f.P(...p))],-.15,.16),site.fid);
  // The shop roof is a lower open gallery between the display tower and XXI.
  box(m.wood,26.67,-4.04,6.65,25.26,.25,9.12);
  box(m.glass,26.67,-8.56,6.84,25.26,5.86,.36);
  for(let i=0;i<=12;i++) box(m.metal,14.2+i*2.08,-8.29,6.88,.095,5.87,.26);
  for(let i=0;i<=25;i++) box(m.dark,14.24+i,-.24,6.88,.058,1.15,.06);
  for(const y of [7.28,7.65,8]) box(m.dark,26.74,-.24,y,25.08,.055,.075);
  for(const u of [17,23,29,35]) {
    box(m.stone,u,-1.22,6.9,4.31,.46,1.04);
    box(m.leaf,u,-1.22,7.36,4.15,.6,.9);
    post(m.dark,u,-2.13,6.9,2.61,.06,.06,7);
    box(m.dark,u,-2.13,9.19,1,.06,.06);
    for(const d of [-.47,0,.47]) {
      const [x,z]=f.P(u+d,-2.13);
      ctx.LMK.put(m.light,new THREE.SphereGeometry(.19,8,5).translate(x,d?9.43:9.68,z),site.fid);
    }
  }
  for(const [face,u,width,v] of [[{box,letters,emblem},7,14,0],[west,-10,19,.42]]) {
    face.box(m.glass,u,v,.1,width,5.44,.7);
    for(let i=1;i<width;i+=2) face.box(m.dark,u-width/2+i,v+.46,.12,.105,5.31,.37);
    face.box(m.wood,u,v+.87,5.24,width,.21,2.24);
    face.box(m.white,u,v+.98,5.45,width,1.26,2.12);
    face.letters(m.green,'STARBUCKS',u+.92,v+2.13,5.65,.85);
    face.emblem('starbucks',u-4.24,v+2.04,6.07,1.13);
    // A built-up LED cabinet with a relief skyline, not a guessed live campaign.
    face.box(m.metal,u,v+.17,6.76,width,7.41,1.12);
    face.box(m.dark,u,v+.76,7,width-.46,6.95,.17);
    face.box(m.blue,u,v+.88,7.14,width-.71,6.67,.12);
    for(let i=0;i<16;i++) {
      const pitch=(width-1)/16;
      face.box(i%3?m.metal:m.gold,u+(i-7.5)*pitch,v+.97,7.25,pitch*.79,.54+(i*7%11)*.19,.12);
    }
    face.letters(m.light,'SKYLINE',u,v+1.03,10.48,1.58);
    face.letters(m.white,'THAMRIN',u,v+1.03,12.56,.62);
  }
  box(m.white,26.68,.98,5.35,25.35,1.55,2.06);
  box(m.glass,26.68,.25,.15,25.35,5.2,.75);
  for(let i=0;i<14;i++) box(m.metal,14.27+i*1.91,.68,.13,.12,5.22,.37);
  emblem('burger-king',17,2.02,6.13,1.79);
  emblem('pizza-hut',24,2.02,6.13,1.96);
  letters(m.red,'Ristorante',28.07,2.09,5.74,.57,.17);
  emblem('subway',35.1,2.02,6.13,6.62);
  stair(34.7,7.36,3.24,.84,5);
  const whTables = [3.5, 7.2, 10.9];
  for (let ti = 0; ti < whTables.length; ti++) {
    const u = whTables[ti];
    const [txW, tzW] = f.P(u, 1.62);
    const tableId = `cakrawala_sbx_t${ti}`;
    post(m.dark,u,1.62,.1,2.68,.048,.048,6);
    post(m.green,u,1.62,2.43,.45,1.13,.09,8);
    post(m.wood,u,1.62,.77,.095,.5,.5,10);
    for(const d of [-1,1]) {
      box(m.dark,u+d*.8,1.62,.08,.37,.48,.41);
      box(m.wood,u+d*.8,1.62,.56,.45,.075,.48);
      const [sxW, szW] = f.P(u + d * 0.8, 1.62);
      registerWorldSeat(ctx, {
        x: sxW, y: 0.56, z: szW,
        yaw: Math.atan2(-(tzW - szW), txW - sxW),
        kind: 'cafe_chair', tableId, tableX: txW, tableZ: tzW,
        venueOsmId: 'w120691313:starbucks', elevated: false,
      });
    }
  }
  const [sbxDoorX, sbxDoorZ] = f.P(7.0, 1.2);
  const [bkDoorX, bkDoorZ] = f.P(21.0, 1.2);
  registerWorldVenue(ctx, {
    osmId: 'w120691313:starbucks', parentOsmId: 'w120691313',
    x: sbxDoorX, y: 0.24, z: sbxDoorZ, outX: f.v[0], outZ: f.v[1],
    kind: 'cafe', name: 'Starbucks Skyline Thamrin', capacity: 64, openH: 6, closeH: 23,
    patioX: f.P(7.2, 1.62)[0], patioZ: f.P(7.2, 1.62)[1],
  });
  registerWorldVenue(ctx, {
    osmId: 'w120691313:qsr', parentOsmId: 'w120691313',
    x: bkDoorX, y: 0.24, z: bkDoorZ, outX: f.v[0], outZ: f.v[1],
    kind: 'cafe', name: 'Burger King & Pizza Hut Cakrawala', capacity: 72, openH: 9, closeH: 23,
  });
  registerWorldInteraction(ctx, {
    kind: 'ojol_pickup', x: bkDoorX + f.v[0] * 1.4, y: 0.24, z: bkDoorZ + f.v[1] * 1.4,
    yaw: Math.atan2(-f.v[1], f.v[0]), capacity: 4, venueOsmId: 'w120691313:qsr', label: 'Cakrawala GoFood Pickup',
  });
  hedge(10.4,2.55,6.3);
  hedge(24.7,3.22,8);
}

export function jayaPub(ctx,site,m,plants=[]) {
  const {ring,fid}=site;
  const east=ring.filter(([x])=>x> -590).sort((a,b)=>b[1]-a[1]);
  const [[x,z],[nx,nz]]=east;
  const f=ctx.LK.frame(x,z,Math.atan2(nz-z,nx-x));
  const {box,letters,post}=frontage(ctx,fid,m,f);
  const put=(mat,g)=>ctx.LMK.put(mat,g,fid);
  put(m.stone,ctx.ext([ring],-.15,.78));
  put(m.white,ctx.ext([ring],.78,9.86));
  put(m.dark,ctx.LK.polyLimasan(ring,9.83,1.68,.26,4,4));
  const depth=Math.hypot(nx-x,nz-z);
  for(const u of [0,depth]) {
    for(const y of [4.12,7.12]) {
      box(m.stone,u,-4.1,y-.22,.76,.22,8.25);
      for(const v of [-2.05,-5.97]) {
        box(m.glass,u,v,y,.54,1.74,1.72);
        box(m.dark,u,v,y,.59,1.75,.085);
        box(m.stone,u,v,y+1.74,1.06,.16,1.96);
      }
    }
  }
  for(const v of [0,-8.27]) for(const y of [4.12,7.12]) {
    box(m.stone,18.2,v,y-.22,36.4,.22,.76);
    for(let i=0;i<11;i++) {
      const u=1.9+3.27*i;
      box(m.glass,u,v,y,1.98,1.74,.45);
      box(m.dark,u,v,y,.09,1.76,.49);
      box(m.stone,u,v,y+1.74,2.16,.16,1.02);
    }
  }

  // Service elevation faces the western loop. Maintain a separate walk at
  // the foot of the wall, instead of a blank band below the upper floors.
  const west=ring.filter(([x])=>x< -590).sort((a,b)=>b[1]-a[1]);
  const wf=ctx.LK.frame(...west[0],Math.atan2(west[1][1]-west[0][1],west[1][0]-west[0][0]));
  const westBox=(mat,...dims)=>put(mat,ctx.box(wf,...dims));
  westBox(m.dark,18.17,-.05,3.32,36.5,.19,.71);
  for(const u of [3,9,15,21,27,33]) {
    const door=u===9||u===33;
    westBox(m.stone,u,-.06,door?.2:1.33,4.4,door?2.95:1.82,.24);
    westBox(m.glass,u,-.19,door?.23:1.43,4.06,door?2.76:1.52,.08);
    for(const a of [-1.05,0,1.05]) westBox(m.metal,u+a,-.26,door?.22:1.4,.062,door?2.8:1.6,.1);
    if(door) westBox(m.dark,u,-.78,3.17,4.61,.18,1.74);
    else for(let i=0;i<4;i++) westBox(m.metal,u,-.3,2.44+i*.147,4.13,.055,.23);
  }
  for(const u of [4,10,16,22]) box(m.dark,u,0,.6,3.9,2.7,.5);
  // The Jaya Pub occupies the north end, not the whole block. The photo
  // shows a raised LEFT door, steps descending ACROSS the mural and a steel
  // awning; the remaining apron must meet the break between parked cars.
  const clay=m.clay??m.red;
  box(clay,31,.13,.215,10.7,3.5,.58);
  box(m.stone,30.88,1.93,-.15,11.11,.374,3.86);
  box(m.dark,27.45,.48,1.17,2.34,2.19,.2);
  for(const u of [26.94,27.96]) {
    box(m.glass,u,.58,1.25,.9,1.98,.11);
    box(m.metal,u+(u<27.45?.33:-.33),.66,1.86,.052,.5,.06);
  }
  box(m.dark,27.27,1.37,.224,3.05,.95,2);
  for(let i=0;i<6;i++) {
    const u=28.99+i*.36, h=(6-i)*.154;
    box(m.stone,u,1.37,.224,.36,h,1.99);
    box(clay,u,1.37,.224+h,.357,.026,1.97);
  }
  const brace=(a,b,r)=>put(m.dark,tubeBetween(a,b,r,6));
  const xyz=(u,v,y)=>{const [px,pz]=f.P(u,v);return [px,y,pz];};
  for(const [u,rise] of [[25.86,1.16],[28.72,1.16],[30.9,.23]]) post(m.dark,u,2.34,rise,.92,.045,.045,6);
  for(const y of [.35,.92]) {
    brace(xyz(25.86,2.34,1.16+y),xyz(28.72,2.34,1.16+y),.044);
    brace(xyz(28.72,2.34,1.16+y),xyz(30.9,2.34,.23+y),.044);
  }
  for(let i=0;i<8;i++) box(m.dark,31,.56+i*.28,3.6,10.85,.11,.228);
  for(const u of [25.82,28.42,31.02,33.62,36.22]) {
    box(m.dark,u,1.51,3.46,.106,.14,2.3);
    brace(xyz(u,.38,2.95),xyz(u,2.31,3.5),.042);
    post(m.light,u,1.98,3.395,.08,.105,.09,8);
  }
  // Low relief: hat, gold disc, eyes, bow and black two-line lettering.
  function disc(mat,u,v,y,r) {
    const [px,pz]=f.P(u,v);
    put(mat,new THREE.CylinderGeometry(r,r,.07,18).rotateX(Math.PI/2).rotateY(f.ry).translate(px,y,pz));
  }
  disc(m.dark,31.24,.445,1.95,.456);
  disc(m.gold,31.24,.499,1.95,.429);
  for (const s of [-1,1]) {
    disc(m.dark,31.24+s*.17,.56,2.02,.044);
    disc(m.red,31.24+s*.106,.495,1.403,.115);
  }
  for(let i=-3;i<=3;i++) disc(m.dark,31.24+i*.063,.557,1.772+i*i*.009,.034);
  box(m.dark,31.24,.488,2.236,.98,.088,.16);
  box(m.dark,31.24,.474,2.318,.72,.395,.15);
  box(m.white,31.24,.554,2.338,.72,.091,.035);
  letters(m.dark,'The',32.26,.431,2.36,.235);
  letters(m.dark,'Jaya Pub',33.71,.431,1.71,.55);
  for(const u of [26.1,27.45,28.62,30.38]) {
    post(m.dark,u,2.79,.224,.39,.195,.255,7);
    post(m.wood,u,2.79,.6,.44,.03,.03,6);
    const [px,pz]=f.P(u,2.77);
    plants.push([px,.81,pz,u*.12,.62,.64,.59,.23,.46,.16,'shrubPucuk']);
  }
  for(const u of [34.94,35.61]) box(m.wood,u,.94,.224,.055,1.34,.063);
  box(m.wood,35.275,.94,.51,.82,1.1,.09);
  box(m.dark,35.275,1,.56,.74,1,.045);
  for(let i=0;i<4;i++) box(m.white,35.275,1.03,1.43-i*.143,.48-.036*i,.018,.023);
}
