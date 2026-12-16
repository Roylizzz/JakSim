import * as THREE from 'three';
import { safeRoofBox } from '../arch/tectonic-kernel.js';
import { parkVehicle } from '../../sim/parked-cars.js';
import { hotelSite, PAVING } from './hotel-site.js';

// Edges from the December extracts. Don't depend on which vertex comes
// first: the canonical pack rotates all five rings. +v faces the street.
// See docs/research/thamrin-south-hotels.md for the evidence and uncertainties.
export const SOUTH_HOTELS = {
  mercure:{a:[-611,1972.5],b:[-574,1980.5],road:'w28215610',depth:9.3},
  ai:{a:[-538.5,1800.5],b:[-536,1784.5],road:'w674066756',depth:13.6},
  liberty:{a:[-583.5,1820],b:[-570,1822],road:'w492962093',depth:9.45},
  clay:{a:[-440,1882],b:[-440.5,1892],road:'w228957024',depth:10.6},
  smart:{a:[-541,1820.5],b:[-536.5,1808],road:'w674066756',depth:10.35}
};
export function hotelFrame(frame,{a,b}) {
  return frame((a[0]+b[0])/2,(a[1]+b[1])/2,Math.atan2(b[1]-a[1],b[0]-a[0]));
}
function forecourt(ctx,{fid},m,id){
  const spec=SOUTH_HOTELS[id],f=hotelFrame(ctx.LK.frame,spec);
  const kit=hotelSite(ctx,fid,f,m,'dukuh-'+id);
  kit.apron(0,Math.hypot(spec.a[0]-spec.b[0],spec.a[1]-spec.b[1])-.12,spec.depth);
  // Keep the pedestrian line open from the landing to the sidewalk.
  // A previous generated tree sat in the middle of the Clay steps.
  const path=[f.P(-2.42,0),f.P(2.42,0),f.P(-2.42,spec.depth),f.P(2.42,spec.depth)];
  const xs=path.map(p=>p[0]),zs=path.map(p=>p[1]);
  (ctx.CUSTOM_NO_TREE_RECTS||=[]).push([Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)]);
  return {...kit,f};
}

// The Talang Betutu frontage, not the constrained station-facing rear.
// Keep w482147027's existing parking, with a paved connection on the west.
export function buildSkyloft(ctx,b,m){
  const {bar,bed,doors,drum,finish}=forecourt(ctx,b,m,'mercure');
  const deck=43.6;
  bar(m.glass,0,-11.04,-.15,36.3,5.08,20.52,'lobby');
  bar(m.metal,0,-11.12,4.93,37.38,.49,21.56,'podium');
  bar(m.glass,0,-10.94,5.42,35.73,deck-5.42,16.14,'rooms');
  for(const s of [-1,1]){
    bar(m.ivory,s*18.12,-9.94,5.42,1.06,deck-5.42,13.65,'return');
  }
  for(let i=0;i<12;i++)bar(m.metal,0,-10.94,5.42+i*3.18,36.8,.18,16.85,'floor');
  // Staggered double skin on the long elevations. Smaller bays and
  // continuous fins screen the service core at the end.
  for(const side of [-1,1]){
    const v=-10.94+side*8.64;
    for(let i=0;i<16;i++){
      const u=-17.1+i*1.94;
      bar(m.metal,u,v,5.42,.1,38.18,.82,'fin');
      for(let j=i%2;j<12;j+=2)
        bar(m.stone,u+.95,v+.33*side,5.42+j*3.18,1.79,3.03,.16,'screen');
    }
    for(let i=0;i<14;i++)bar(m.dark,13.5+i*.36,v,5.42,.14,38.18,.86,'louvre');
  }
  for(const x of [-16,-11,10,16])bar(m.metal,x,-.68,-.15,.52,5.08,.52,'pier');
  doors(-.6,4.85,2);
  bar(m.ivory,-.6,2.55,3.9,14.85,.44,7.05,'canopy');
  for(const x of [-7.55,6.35])bar(m.metal,x,5.8,PAVING,.31,3.9-PAVING,.31,'post');
  for(const x of [-13.85,13.85])bed(x,1.32,5.68,1.46,PAVING,'palem');
  bar(m.paving,-21.37,1.15,-.15,5.1,.32,2.15,'parking-link');
  // Restaurant under a shallow cantilever, gallery and open east end.
  bar(m.deck,0,-10.94,deck-.05,37.32,.24,18.52,'deck');
  const y=deck+.19;
  bar(m.glass,-6.9,-12.11,y,22.45,3.91,14.65,'restaurant');
  bar(m.dark,-6.75,-11.18,y+3.91,23.82,.31,17.8,'roof');
  bar(m.ivory,11.8,-14,y+3.91,13.26,.31,11.83,'shade');
  for(const x of [5.7,11.88,17.81])for(const v of [-19.12,-8.53])bar(m.metal,x,v,y,.2,3.91,.2,'post');
  for(let i=0;i<12;i++)bar(m.deck,5.65+i*1.11,-8.24,y+2.38,.61,1.5,.14,'screen');
  for(const v of [-1.81,-20.05])bar(m.metal,0,v,y,37.2,1.07,.13,'rail');
  for(const x of [-18.53,18.53])bar(m.metal,x,-10.94,y,.13,1.07,18.32,'rail');
  // Circular bar and stools; tables leave a through aisle to the indoor room.
  drum(m.deck,11.25,-13.4,y,1.0,2.06);
  drum(m.ivory,11.25,-13.4,y+1,.14,2.32);
  for(let i=0;i<9;i++){
    const t=i*.59,x=11.25+2.93*Math.cos(t),v=-13.4+2.93*Math.sin(t);
    drum(m.dark,x,v,y,.65,.086);
    drum(m.sand,x,v,y+.65,.1,.32);
  }
  for(const x of [-15.4,-10,-4.6,1,6.6,11.6,16.1]){
    drum(m.dark,x,-3.59,y,.72,.1);
    drum(m.ivory,x,-3.59,y+.72,.09,.63);
    for(const dx of [-.98,.98])bar(m.sand,x+dx,-3.59,y,.5,.48,.55,'seat');
  }
  for(const x of [-12.6,-7.2,-1.8,3.8,9.2,14.1])bed(x,-2.45,2.33,.72,y);
  for(const v of [-6.3,-11.65,-16.85])bed(17.7,v,.91,2.92,y);
  // The high ventilated service curb is behind the occupied deck.
  bar(m.metal,-9.75,-13.5,48.01,13.8,.48,6.9,'service-base');
  for(const x of [-14.96,-11.4,-7.84,-4.28]){
    bar(m.stone,x,-13.5,48.49,2.86,.83,4.16,'plant');
    for(const v of [-14.55,-12.45])drum(m.dark,x,v,49.32,.16,.83);
  }
  finish();
  if(ctx.FT?.[b.fid])Object.assign(ctx.FT[b.fid],{top:49.48,hTxt:'±48 m · Skyloft',hSrc:'Mercure Jakarta Thamrin (eks All Seasons). Restoran rooftop terbuka dan parkir sisi barat. Ukuran kanopi dan posisi meja diperkirakan.'});
}

// No hotel frontage template in these four shells. Project only service
// equipment into a fitted roof box, never into open guest terraces.
function roof(ctx,kit,ring,h,m) {
  const {safeInset,hollowParapet,ext,box,cyl,frame}=ctx.LK;
  kit.put(m.stone,ext([ring],h-.28,h),'roof');
  kit.put(m.ivory,hollowParapet(ring,h,h+.68,0,.26),'coping');
  kit.put(m.roof,ext([safeInset(ring,.31)],h,h+.09),'membrane');
  const fit=safeRoofBox(ring,{maxW:9.1,maxD:5.2,margin:1.05});
  if(!fit)return;
  const f=frame(fit.cx,fit.cz,fit.ang);
  const {pw:w,pd:d}=fit;
  kit.put(m.metal,box(f,-w*.27,0,h+.09,w*.46,1.55,d),'service');
  kit.put(m.dark,box(f,-w*.27,0,h+1.64,w*.47,.2,d+.08),'cap');
  for(const v of [-d*.24,d*.24]){
    kit.put(m.ivory,box(f,.26*w,v,h+.09,w*.43,1.02,.4*d),'plant');
    for(const u of [.15*w,.37*w])kit.put(m.dark,cyl(...f.P(u,v),h+1.11,.1,Math.min(.073*w,.17*d),Math.min(.073*w,.17*d),10),'fan');
  }
}
function shop(ctx,b,m,id,h,podium,material) {
  const kit=forecourt(ctx,b,m,id),{ext,safeInset}=ctx.LK;
  kit.put(m.glass,ext([safeInset(b.ring,.54)],-.15,podium),'lobby');
  kit.put(m.dark,ext([b.ring],podium,podium+.27),'soffit');
  kit.put(material,ext([safeInset(b.ring,.61)],podium+.27,h-.28),'rooms');
  roof(ctx,kit,b.ring,h,m);
  if(ctx.FT?.[b.fid])Object.assign(ctx.FT[b.fid],{top:h+1.84,hTxt:'±'+h+' m',hSrc:m.info?.[b.r.id]?.note ?? b.r.note});
  return kit;
}
export function buildAi(ctx,b,m){
  const {bar,bed,doors,letters,finish}=shop(ctx,b,m,'ai',35,4.45,m.glass);
  // Alternating vertical combs, solid stair bay and twin shopfront.
  for(let i=0;i<9;i++){
    const y=4.72+3.32*i;
    bar(m.stone,0,-8.55,y,16.09,.25,17.1,'band');
    for(let j=0;j<6;j++){
      const x=-6.9+j*1.87;
      if((i+j)%2===0)for(let k=0;k<5;k++)bar(m.dark,x+(k-2)*.35,-.16,y+.24,.16,3.08,.78,'screen');
      else bar(m.metal,x,-.37,y+.24,.1,3.08,.46,'mullion');
    }
  }
  bar(m.ivory,5.82,-.32,4.72,4.26,30,.86,'core');
  for(const x of [-7,-.8,6.8])bar(m.metal,x,.14,PAVING,.59,4.45-PAVING,1.57,'pier');
  bar(m.dark,0,1.23,3.91,15.85,.49,3.7,'canopy');
  bar(m.dark,0,3,3.81,15.85,.83,.25,'fascia');
  doors(3.4,3.84,2,3.29);
  doors(-4,3.08,2,3.29);
  letters('J.CO RESERVE',-4.11,3.125,3.97,6.72,.48);
  letters('AI HOTEL',3.78,3.125,3.97,6.32,.48);
  for(const x of [-6.76,6.76])bed(x,2.55,1.37,1.51);
  for(const x of [-7.15,7.15])bed(x,9.5,1.48,4.03,PAVING,'palem');
  finish();
}
export function buildLiberty(ctx,b,m){
  const {bar,bed,doors,letters,finish,f}=shop(ctx,b,m,'liberty',28,5.62,m.stone);
  // Gold strips at the centre, glass flanks and planted terrace above
  // the projecting black canopy. Avoid treating it as a grid of balconies.
  for(const x of [-4.66,4.66])bar(m.glass,x,-.36,5.89,3.83,21.83,.75,'bay');
  for(const x of [-2.09,2.09,-.74,.74]){
    bar(m.sand,x,-.25,5.89,1.12,21.83,.96,'fin');
    bar(m.dark,x+Math.sign(x)*.64,-.18,5.89,.19,21.83,1.04,'reveal');
  }
  for(const x of [-6.54,6.54])bar(m.sand,x,0,5.89,.42,21.83,.84,'corner');
  for(let i=0;i<6;i++)bar(m.metal,0,-.11,8.78+i*3.33,13.28,.11,.36,'band');
  bar(m.dark,0,1.8,3.95,13.28,.49,4.97,'canopy');
  bar(m.dark,0,4.17,4.44,12.98,.74,.19,'fascia');
  letters('LIBERTY HOTEL',0,4.27,4.46,11.9,.66);
  bar(m.white,0,.94,5.62,13.47,.44,2.13,'terrace');
  bed(0,1.47,13.29,.92,6.06);
  for(const x of [-6.21,6.21])bar(m.dark,x,.14,PAVING,.61,5.62-PAVING,1.47,'column');
  doors(0,4.33,5,2.9);
  bar(m.dark,0,.88,8.44,13.52,.23,2.54,'shade');
  for(const x of [-3.04,3.04])bed(x,1.11,1.11,1.18);
  for(const x of [-4.83,4.83]){
    bar(m.stone,x,1.6,PAVING,1.69,.13,.21,'wheel-stop');
    parkVehicle(ctx,...f.P(x,4.4),f.ry+Math.PI/2,PAVING);
  }
  finish();
}
export function buildClay(ctx,b,m){
  const {bar,bed,doors,put,f,finish}=shop(ctx,b,m,'clay',25,6.36,m.ivory);
  // Build actual perforations in the russet-violet screen, not dark dots
  // sprayed on a wall. A separate narrow row of windows faces Blora.
  const shape=new THREE.Shape();
  shape.moveTo(0,0);shape.lineTo(5.85,0);shape.lineTo(5.85,17.91);shape.lineTo(0,17.91);shape.closePath();
  for(let i=0;i<11;i++)for(let j=0;j<4;j++){
    const hole=new THREE.Path();
    hole.absarc(.61+1.42*j+(i%2)*.25,.91+i*1.57,.13+((i*7+j*13)%5)*.079,0,2*Math.PI,true);
    shape.holes.push(hole);
  }
  const [x,z]=f.P(-1.57,.06);
  put(m.purple,new THREE.ExtrudeGeometry(shape,{depth:.22,bevelEnabled:false,curveSegments:4}).rotateY(f.ry).translate(x,6.63,z),'screen');
  bar(m.glass,1.36,-.22,6.63,6.1,17.91,.51,'reveal');
  bar(m.glass,-3.21,-.28,6.63,2.71,18.08,.84,'bay');
  for(let i=0;i<6;i++)bar(m.white,-3.21,-.24,6.63+i*3.12,2.97,.23,1.01,'sill');
  for(const u of [-4.75,-1.69,4.53])bar(m.ivory,u,-.12,6.63,.28,18.09,1.05,'fin');
  bar(m.ivory,2.06,.29,22.32,4.54,2.63,1.17,'crown');
  bar(m.glass,.52,1.86,4.97,5.58,.18,4.99,'canopy');
  for(const side of [-1,1]){
    const g=new THREE.BoxGeometry(.19,4.92,.2).rotateZ(-side*.183).rotateY(f.ry);
    put(m.white,g.translate(...f.P3(.52+side*2.16,3.87,2.59)),'brace');
    bar(m.metal,.52+side*2.67,1.86,4.84,.15,.21,5.08,'beam');
  }
  doors(.52,3.13,8,3.32);
  for(const u of [-3.37,4.01])bed(u,3.57,1.34,5.63);
  finish();
}

export function buildSmart(ctx,b,m){
  const {bar,bed,doors,put,finish}=shop(ctx,b,m,'smart',45.5,6.36,m.blueglass);
  // Bent reflective corner of the Sizzler building. Faceted glazing
  // follows the mapped taper, never an extra cylindrical tower.
  for(const {fr,l} of ctx.LK.edges(b.ring,1.5)){
    const [x,z]=fr.P(l*.5,0);
    const front=x>-545||z>1821;
    const count=Math.ceil(l/(front?1.96:3.36));
    for(let i=0;i<count;i++){
      put(front?m.metal:m.stone,ctx.LK.box(fr,(i+.5)*l/count,0,6.63,front?.14:.44,38.59,1.41),'fin');
    }
  }
  for(const y of [3.72,6.6,44.84])put(m.metal,ctx.LK.ext([b.ring],y,y+.27),'band');
  for(const u of [-5.92,-2.77,2.77,5.92])bar(m.metal,u,.11,PAVING,.34,3.72-PAVING,1.34,'pier');
  doors(0,4.47,3,2.86);
  bar(m.metal,0,1.27,3.73,12.77,.31,3.8,'canopy');
  for(const u of [-5.33,5.33])bed(u,2.83,2.06,2.67);
  finish();
}

// ov_10ba8755f0 is a low-confidence roof trace on the south half of
// Smart's apron. Preserve that mapped area as an open return over the
// entrance, not a freestanding 4.2 m house through the stair and canopy.
export function buildSmartPorch(ctx,b,m){
  const f=hotelFrame(ctx.LK.frame,SOUTH_HOTELS.smart);
  const {bar,put}=hotelSite(ctx,b.fid,f,m,'smart-porch');
  put(m.dark,ctx.LK.ext([b.ring],4.02,4.23),'porch-roof');
  bar(m.stone,-8.99,3.01,-.15,4.74,.32,3.55,'porch-base');
  for(const x of [-10.82,-7.53]){
    bar(m.metal,x,4.43,.17,.21,3.85,.21,'porch-post');
  }
}
