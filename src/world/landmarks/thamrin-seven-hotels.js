import * as THREE from 'three';
import { safeRoofBox } from '../arch/tectonic-kernel.js';
import { putRecessedFacadeRing } from './tectonic-grammar.js';
import { hotelSite, PAVING } from './hotel-site.js';
import { WAVE3_HOTELS, wave3Frame, clipUV } from './thamrin-seven-hotels-plan.js';

// Photo-matched details reuse the owned host, managed geometry and native
// vegetation. Palette is allocated once per world and remains time-of-day lit.
const materials=new WeakMap();
function palette(ctx){
  if(materials.has(ctx))return materials.get(ctx);
  const solid=(id,color,roughness=.52,metalness=.06)=>ctx.archSolidPBR(
    new THREE.MeshStandardMaterial({color,roughness,metalness}),'th7'+id,{scale:.43,wetK:.18});
  const white=solid('chalk',0xe1ded2), stone=solid('stone',0x96958e,.71);
  const m={white,stone,ivory:solid('ivory',0xcdbfa5),dark:solid('slate',0x252a31),
    king:solid('terracotta',0xa3432c,.68),blue:solid('blueTile',0x1384a9,.52),
    orange:solid('orange',0xe6773d),bronze:solid('bronze',0x604532,.49,.49),
    green:solid('green',0x3d891e),grass:solid('grass',0x52783e,.96),
    metal:solid('metal',0x737783,.34,.55),glass:ctx.w1SkyGlass||ctx.w1Green,
    water:ctx.w1Pool,leaf:ctx.matLeafL,paving:ctx.stoneLM,roof:solid('membrane',0x50565b,.84)};
  materials.set(ctx,m);
  return m;
}
function site(ctx,b,d,m){
  const {LK,orient,LMK}=ctx, f=wave3Frame(LK.frame,d), w=Math.hypot(d.a[0]-d.b[0],d.a[1]-d.b[1]);
  const kit=hotelSite(ctx,b.fid,f,m,d.key);
  const local=b.ring.map(([x,z])=>[(x-f.cx)*f.u[0]+(z-f.cz)*f.u[1],(x-f.cx)*f.v[0]+(z-f.cz)*f.v[1]]);
  const trim=(r,ax,p,dir)=>clipUV(r,ax,p,dir);
  const ccw=r=>orient([r])[0];
  const world=r=>ccw(r.map(p=>f.P(...p)));
  if(d.depth>.4)kit.apron(0,w-.42,d.depth);
  function noTree(u,v0,v1,width){const rect=[f.P(u-width/2,v0),f.P(u+width/2,v0),f.P(u-width/2,v1),f.P(u+width/2,v1)];
    const xs=rect.map(p=>p[0]),zs=rect.map(p=>p[1]);(ctx.CUSTOM_NO_TREE_RECTS||=[]).push([Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)]);
  }
  function hall(r,y0,y1,o={}){
    const polygon=world(r);
    putRecessedFacadeRing(LMK,LK,{wall:o.wall??m.white,glass:m.glass,slab:o.wall??m.white,winFrame:o.frame??m.metal},
      polygon,f.cx,f.cz,y0,y1,b.fid,{floorH:o.floorH??3.12,bayW:o.bayW??3.05,recess:o.recess??.49,spandrelH:o.spandrelH??.79,pierW:o.pierW??.52,cornerPierW:1.1,openingMode:'framed'});
  }
  function base(y,behind,mat=m.stone,from=local){
    kit.put(mat,LK.ext([world(trim(from,1,behind,false))],-.15,y),'foundation');
  }
  function roof(r,h,opt={}){
    const ring=world(r), ins=LK.safeInset(ring,.36)||ring;
    kit.put(m.stone,LK.ext([ring],h-.24,h),'roof-deck');
    kit.put(opt.floor||m.roof,LK.ext([ins],h,h+.07),'roof-surface');
    kit.put(opt.wall||m.white,LK.hollowParapet(ring,h,h+(opt.rim??.82),0,.27),'parapet');
    if(opt.services!==false){
      const box=safeRoofBox(ring,{maxW:7.4,maxD:4.5,margin:1.8});
      if(box){
        const a=LK.frame(box.cx,box.cz,box.ang), x=box.pw,z=box.pd;
        kit.put(m.stone,LK.box(a,0,0,h+.07,x,1.36,z),'plant-bay');
        kit.put(m.roof,LK.box(a,0,0,h+1.43,x+.08,.17,z+.07),'plant-cover');
        for(const u of [-.27,0,.27]){const p=a.P(x*u,0);
          kit.put(m.dark,LK.cyl(...p,h+1.60,.1,Math.min(.65,x*.11),Math.min(.65,x*.11),12),'fan');
        }
      }
    }
  }
  function hood(u,v,w,depth,y,mat=m.dark){
    kit.bar(m.glass,u,v,y,w,.13,depth,'canopy');
    kit.bar(mat,u,v+depth/2-.07,y-.14,w,.30,.14,'fascia');
    kit.bar(mat,u,v-depth/2+.07,y-.14,w,.30,.14,'ledger');
    for(let j=0;j<=4;j++)kit.bar(mat,u+(j/4-.5)*(w-.12),v,y-.17,.12,.21,depth,'rib');
  }
  function hip(u,v,w,d,y,wu,du,rise,mat){
    const R=(w,d,h)=>[f.P3(u-w/2,v-d/2,h),f.P3(u+w/2,v-d/2,h),f.P3(u+w/2,v+d/2,h),f.P3(u-w/2,v+d/2,h)];
    const A=R(w,d,y), B=R(wu,du,y+rise), tris=[];
    for(let i=0;i<4;i++)tris.push(...LK.quad(A[(i+1)%4],A[i],B[i],B[(i+1)%4]));
    tris.push(...LK.quad(B[3],B[2],B[1],B[0]));
    // Surface normals follow the rising roof. Overlaps the wall at the eave.
    kit.put(mat,LK.tris(tris),'tile-hip');
  }
  return {...kit,f,w,local,world,trim,noTree,hall,base,roof,hood,hip};
}

function ana(ctx,b,d,m){
  const k=site(ctx,b,d,m);
  const {bar,bed,doors,letters,hood,roof,hall,local,trim}=k;
  const front=trim(local,0,-4.64,true), returnWing=trim(local,0,-4.64,false);
  k.base(3.85,-3.58,m.ivory);
  hall(front,3.85,18.02,{wall:m.ivory,floorH:3.43});
  hall(returnWing,3.85,14.88,{wall:m.ivory,floorH:3.47});
  roof(front,18.02); roof(returnWing,14.88,{services:false});
  // Narrow bronze bay next to the name on the front. On the alley side
  // keep the return deep and segmented, not a full-height glass box.
  bar(m.glass,.25,-.15,3.85,5.63,13.92,.46,'front-light');
  bar(m.ivory,-3.72,-.03,3.85,1.95,14.11,.57,'brand-pier');
  for(let i=0;i<11;i++){
    const u=-2.63+i*.55;
    bar(m.bronze,u,.21,4.1+(i%3)*.43,.145,13.55-(i%3)*.43,.71,'bronze-fin');
  }
  for(let i=0;i<4;i++)bar(m.ivory,.22,.09,4.01+i*3.48,5.77,.31,.58,'front-rail');
  letters('ANA',-3.67,.33,16.11,1.72,.84);
  letters('HOTEL',-3.67,.32,15.62,1.7,.33);
  bar(m.glass,0,-1.8,-.15,9.65,4,3.58,'lobby');
  doors(.38,3.81,2);
  hood(0,1.04,7.3,2.3,3.89,m.bronze);
  for(const u of [-3.9,3.78])bed(u,2.55,1.04,2.28);
  k.noTree(.38,0,5.9,3.88); k.finish();
}
function picasso(ctx,b,d,m){
  const k=site(ctx,b,d,m);
  const {bar,drum,bed,doors,letters,hall,roof,hood,local,trim}=k;
  const low=trim(local,0,5.5,false),high=trim(local,0,5.5,true);
  k.base(4.15,-4.38,m.white);
  hall(low,4.15,20.72,{floorH:3.33,bayW:3.15,recess:.78,spandrelH:.66});
  hall(high,4.15,26.27,{floorH:3.48,bayW:3.05,recess:.71,spandrelH:.68});
  roof(low,20.72,{services:false,rim:.59});roof(high,26.27,{services:false,rim:.77});
  const bays=[8.31,10.97,13.58];
  for(const u of bays)bar(m.ivory,u,-.21,22.36,.31,3.77,.83,'crown-fins');
  for(const u of [6.5,9.8,13.6,15.4])for(const v of [-13.4,-2.1])bar(m.metal,u,v,27.05,.19,3.31,.19,'lounge-post');
  bar(m.glass,10.88,-7.74,30.36,10.18,.25,12.24,'lounge-roof');
  for(const u of [6.38,8.57,10.77,12.96,15.37])bar(m.dark,u,-7.75,30.21,.14,.25,12.32,'lounge-beam');
  for(const v of [-13.87,-10.55,-7.2,-3.77,-1.63])bar(m.dark,10.9,v,30.17,10.21,.24,.16,'lounge-frame');
  for(const u of [8.71,12.77])for(const v of [-11.4,-7.22,-3.41]){
    drum(m.metal,u,v,26.34,.69,.10);
    drum(m.ivory,u,v,27.03,.09,.62,undefined,12,'rooftop-table');
  }
  for(const v of [-11.0,-6.4,-2.5])bed(14.62,v,1.03,2.1,26.34);
  letters('PICASSO',11.35,-1.47,30.59,8.7,.48);
  bar(m.glass,0,-2.2,-.15,31.8,4.18,4.4,'lobby');
  bar(m.dark,-9.68,1.13,3.39,9.68,.48,2.76,'side-awning');
  hood(9.16,1.12,11.72,2.95,3.93);
  doors(9.4,4.86,5,3.0);
  for(const u of [3.89,14.57])bed(u,1.64,1.75,1.7);
  k.noTree(9.4,0,4.48,5.1);k.finish();
}
function shalva(ctx,b,d,m){
  const k=site(ctx,b,d,m);
  const {bar,bed,doors,letters,hall,roof,hood,local,w,trim,slab}=k;
  const upper=trim(local,1,-.32,false);
  k.base(5.98,-7.23,m.ivory);
  hall(upper,5.98,17.62,{bayW:3.54,spandrelH:1.01,pierW:1.05,frame:m.white,recess:.47});
  roof(upper,17.62);
  bar(m.ivory,0,-3.93,-.15,w-.20,5.98,6.6,'two-level-stone-base');
  for(const y of [.24,3.64])for(const u of [-9.99,-6.55,-3.23,8.5,10.49]){
    bar(m.dark,u,-.35,y,1.62,2.12,.39,'reveal');
    bar(m.glass,u,-.11,y+.09,1.44,1.94,.16,'base-window');
    bar(m.white,u,.01,y+.06,.08,1.99,.11,'muntin');
    bar(m.white,u,.01,y+1.01,1.47,.07,.11,'muntin');
  }
  hood(2.89,.35,11.68,2.58,4.26);
  doors(2.8,4.68,1,3.43);
  slab(m.paving,[[-6.02,-.35],[11.41,-.35],[11.41,.58],[-6.02,.58]],-.15,PAVING,'entry-edge');
  bar(m.stone,-3.35,-.23,PAVING,10.18,1.08,.89,'name-wall');
  bed(-3.35,-.23,9.98,.85,PAVING+1.08);
  letters('SHALVA HOTEL',-3.04,.28,PAVING+1.29,8.57,.79);
  bar(m.dark,9.7,-.1,PAVING,.96,2.44,.23,'entry-sign');
  letters('IN',9.7,.045,2.02,.78,.45);
  k.noTree(3.02,0,1.14,7.0);k.finish();
}

function urban(ctx,b,d,m){
  const k=site(ctx,b,d,m);
  const {bar,bed,doors,letters,drum,trim,hip,hood,roof,hall,local,slab}=k;
  // The image shows a tall, pale screened bar to the west and stepped blue
  // eaves to the east. Keep both volumes IN the single mapped polygon.
  const high=trim(local,0,1.4,true),low=trim(local,0,1.4,false);
  k.base(4.23,-3.78,m.white);
  hall(high,4.23,29.87,{floorH:3.09,bayW:3.3});
  hall(low,4.23,18.28,{floorH:3.26,bayW:3.56,recess:.81});
  roof(high,29.87,{floor:m.stone,services:false,rim:.88});
  roof(low,18.28,{floor:m.stone,services:false});
  bar(m.glass,0,-1.9,-.15,43.9,4.25,3.78,'porch-return');
  bar(m.stone,12.86,-.06,4.23,8.93,25.64,.58,'central-screen-backing');
  for(let j=0;j<17;j++)bar(m.white,8.75+j*.51,.31,4.25,.14,25.59,.67,'screen-rib');
  for(let j=0;j<36;j++)bar(m.white,12.83,.51,4.32+j*.70,8.58,.09,.32,'screen-tie');
  for(let y=5.25;y<18;y+=3.25)hip(-10.72,-.4,20.24,1.98,y,19.1,.95,.40,m.blue);
  // Covered section, blue roof and swimming pool are contiguous but do not
  // overlap. The tiny round water feature is present in the operator image.
  bar(m.white,-10.76,-10.78,18.35,20.97,3.10,16.30,'blue-wing-top');
  hip(-10.76,-10.78,21.5,17.02,21.45,15.7,.35,3.26,m.blue);
  bar(m.white,-12.72,-28.20,18.35,14.03,.15,14.05,'pool-coping');
  bar(m.water,-12.72,-28.2,18.5,12.84,.065,12.90,'pool');
  drum(m.white,-3.6,-26.2,18.35,.15,1.79,1.79,20,'kids-coping');
  drum(m.water,-3.6,-26.2,18.50,.065,1.51,1.51,20,'pool');
  for(const y of [-29.83,-31.83,-34.53])bed(-3.03,y,1.22,1.43,18.35);
  for(const u of [-18.6,-14.3,-10.15,-5.97])bed(u,-36.3,2.04,.95,18.35);
  // D’Artisan, in the upper wing: occupied open deck against the low wing.
  bar(m.dark,12.0,-20.27,29.94,18.38,.27,26.62,'bistro-deck');
  bar(m.glass,14.24,-29.65,30.21,12.22,3.13,8.87,'bistro-service');
  bar(m.white,14.30,-24.13,33.34,12.94,.24,20.18,'bistro-roof');
  for(const u of [7.97,18.35,20.33])for(const v of [-31.4,-24,-18.7,-14.4])bar(m.metal,u,v,30.21,.22,3.13,.22,'bistro-column');
  for(const u of [5.08,8.48,12.58,16.89])for(const v of [-19.93,-12.76]){
    drum(m.dark,u,v,30.21,.71,.11);drum(m.ivory,u,v,30.92,.1,.77,.77,10,'bistro-table');
  }
  for(const v of [-27,-22,-17,-12,-7.5])bed(4.75,v,1.6,2.8,30.21);
  // The brand at roof height is on the LONG inner wall, facing the
  // pool wing. Mounting it on the narrow frontage hid it in the screen.
  const [x,z]=k.f.P(1.35,-11.6), brand=ctx.LK.frame(x,z,k.f.a+Math.PI/2);
  bar(m.white,1.58,-11.6,26.4,.45,2.87,11.5,'wall-name-back');
  hotelSite(ctx,b.fid,brand,{...m,channel:m.orange},'101-roof-orange').letters('1O1',-3.47,.028,27.10,2.97,1.24);
  hotelSite(ctx,b.fid,brand,{...m,channel:m.blue},'101-roof-blue').letters('URBAN',1.51,.028,27.10,7.19,1.24);
  bar(m.stone,17.49,.058,PAVING,6.01,1.22,.36,'entry-name-wall');
  letters('1O1 URBAN',17.48,.25,PAVING+.6,5.60,.48);
  hood(-10.86,-.40,7.58,1.86,4.21,m.blue);
  hood(8.65,-.45,8.18,1.69,4.19,m.metal);
  doors(-10.86,4.02,1,3.31);doors(8.65,4.45,1,3.31);
  // Atlas service loop is in use. Inner doorstep strips, not extra asphalt
  // or a duplicate drop-off over the narrow carriageway.
  slab(m.paving,[[-18.2,-1.14],[-3,-1.14],[-3,.13],[-18.2,.13]],-.18,PAVING,'entry-edge');
  slab(m.paving,[[4.48,-1.14],[13.95,-1.14],[13.95,.12],[4.48,.12]],-.18,PAVING,'entry-edge');
  k.noTree(-10.86,-.2,1.6,4.5);k.noTree(8.65,-.2,1.6,4.5);k.finish();
}

function erian(ctx,b,d,m){
  const k=site(ctx,b,d,m);
  const {bar,bed,drum,doors,letters,hood,hall,roof,local,trim}=k;
  const mid=trim(local,1,-.59,false),top=trim(mid,1,-3.94,false);
  k.base(6.81,-4.05,m.dark);
  hall(mid,6.81,21.44,{wall:m.stone,floorH:3.12,bayW:3.75,spandrelH:.59,recess:.42});
  hall(top,21.44,26.88,{wall:m.ivory,floorH:2.72,bayW:3.3,recess:.5});
  roof(mid,21.44,{services:false,rim:.84});roof(top,26.88,{services:false,rim:.78});
  // Double-height front coffee/lounge glazing; street entry sits below.
  bar(m.glass,0,-2.03,-.15,12.6,6.96,4.05,'lobby');
  for(const u of [-6.15,0,6.15])bar(m.metal,u,-.08,-.15,.46,20.97,.74,'entry-column');
  for(const y of [3.67,6.8,10.13,13.59,17.04,20.77])bar(m.metal,0,.025,y,12.61,.27,.47,'facade-sill');
  for(const u of [-3.44,3.44])bar(m.glass,u,-.22,10.4,5.37,10.37,.47,'deep-window');
  doors(-.75,4.02,1);
  hood(-.52,1.17,10.43,3.08,3.85);
  letters('ERIAN',-.75,2.72,4.13,5.75,.88);
  for(const u of [-5.17,5.18])bed(u,2.91,1.38,4.18);
  // Level Nine wraps one side of the small service penthouse, not a pool.
  const y=26.95;
  bar(m.white,1.42,-11.48,y,7.51,2.62,7.62,'upper-room');
  bar(m.dark,1.44,-10.15,y+2.62,8.68,.31,9.94,'roof-cover');
  bar(m.grass,.06,-6.0,y,11.05,.075,3.35,'terrace');
  for(const u of [-4.36,-1.51,1.36,4.22])bar(m.dark,u,-5.27,y,.15,2.62,.15,'roof-post');
  bar(m.glass,.06,-5.9,y+2.62,9.56,.11,2.77,'roof-pergola');
  bed(-.08,-4.51,11.12,.96,y+.08);
  for(const u of [-3.45,-.15,3.18]){
    bar(m.stone,u,-5.57,y+.08,1.86,.54,.64,'roof-bench');
    bar(m.white,u,-6.65,y+.08,1.02,.45,.62,'roof-table');
  }
  k.noTree(-.75,0,12.2,7.3);k.finish();
}
function cipta(ctx,b,d,m){
  const k=site(ctx,b,d,m);
  const {bar,bed,doors,letters,hood,hall,roof,hip,local,trim}=k;
  const rear=trim(local,1,-15.32,false),front=trim(local,1,-15.32,true);
  k.base(3.15,-3.86,m.ivory,front);
  hall(front,3.15,12.49,{wall:m.ivory,floorH:3.09,bayW:3.53,recess:.53});
  hall(rear,0,12.49,{wall:m.ivory,floorH:3.1,bayW:2.58,recess:.42});
  roof(rear,12.49,{services:false,rim:.45});
  hip(0,-7.58,15.1,15.6,12.49,7.64,6.22,2.46,m.king);
  for(const y of [3.55,6.50,9.41])hip(0,-.89,15.37,3.63,y,13.1,1.79,.66,m.king);
  bar(m.glass,0,-1.93,-.15,15.3,3.37,3.86,'floor-one');
  for(const u of [-6.77,6.77])bar(m.white,u,.17,-.15,.49,3.31,.57,'porch-column');
  doors(-.78,4.47,3,2.72);
  letters('CIPTA',.39,.09,10.73,5.54,1.02);
  // Documented dining storefront at the front. Kept within the hotel
  // envelope, with separate threshold, without claiming an adjacent deed.
  hood(4.99,1.24,4.21,2.64,2.92,m.dark);
  letters('BLUEBERRY',5.13,2.51,3.13,4.21,.54);
  doors(5.08,2.46,1,2.43);
  for(const u of [-6.22,6.28])bed(u,5.76,1.27,3.14);
  k.noTree(-.33,0,11.45,11.2); k.noTree(5.08,0,4.03,3.8);k.finish();
}
function studio(ctx,b,d,m){
  const k=site(ctx,b,d,m);
  const {bar,bed,doors,letters,hood,hall,roof,local,trim}=k;
  const behind=trim(local,1,-.42,false);
  k.base(3.64,-3.75,m.dark);
  hall(behind,3.64,22.56,{wall:m.dark,floorH:3.14,bayW:2.64,recess:.53});
  roof(behind,22.56);
  bar(m.dark,-4.46,-.18,3.64,3.31,18.69,.43,'vertical-frame');
  bar(m.orange,.82,-.25,3.64,7.64,18.69,.52,'orange-face');
  for(let i=0;i<6;i++){
    const y=4.22+i*3.13;
    bar(m.glass,.74,.055,y,1.35,1.38,.13,'room-window');
    for(const u of [.04,.74,1.44])bar(m.white,u,.139,y-.055,.075,1.52,.06,'window-mullion');
    bar(m.dark,.83,.18,y-.31,4.97,.22,.34,'window-ledge');
    bar(m.glass,3.61,.043,y+.92,.91,.27,.19,'bathroom-window');
  }
  bar(m.glass,0,-1.9,-.15,12.69,3.78,3.75,'lobby');
  doors(.33,3.79,2);
  hood(.32,1.35,10.9,3.1,3.68);
  // low terraced boundary + unmistakable green/orange logo on the grey wall.
  bar(m.stone,-3.7,5.20,PAVING,4.9,1.45,1.01,'name-wall');
  const f=k.f,[x,z]=f.P(-3.93,5.72);
  hotelSite(ctx,b.fid,ctx.LK.frame(x,z,f.a),{...m,channel:m.green},'studio-logo-green').letters('STUDIO',-.79,0,1.0,2.67,.66);
  hotelSite(ctx,b.fid,ctx.LK.frame(x,z,f.a),{...m,channel:m.orange},'studio-logo-orange').letters('ONE',1.46,0,1.0,1.88,.66);
  bar(m.stone,-3.76,4.52,PAVING,4.85,0.62,1.04,'raised-bed-base');
  bed(-3.76,4.52,4.8,.96,PAVING+.62);
  bed(4.47,4.06,2.66,3.24);
  k.noTree(.33,0,7.1,3.84);k.finish();
}
const BUILD={ana,picasso,shalva,urban,erian,cipta,studio};
export function buildWave3Hotel(ctx,b,id=b.r.id,m=palette(ctx)){
  const d=WAVE3_HOTELS[id];
  if(!d)return;
  BUILD[d.key](ctx,b,d,m);
  if(ctx.FT?.[b.fid])Object.assign(ctx.FT[b.fid],{top:d.h,hTxt:'±'+d.h+' m',hSrc:d.note});
}
