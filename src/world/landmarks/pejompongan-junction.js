import { parkVehicle } from '../../sim/parked-cars.js';
import * as THREE from 'three';
import { put3DBni46Logo } from './kota-bni-mark.js';
import { put3DText } from './text-3d.js';

// Survey register and assumptions: docs/research/pejompongan-junction.md.
// Keep the OSM host as a single selectable / destructible compound. In particular
// w626432196 describes the *podium envelope*, not the tower plate.
export const PEJOMPONGAN_CURATION = {
  w320470787: { n:'Dipo Tower', lv:14, t:'office', st:3, h:64, own:true, note:'Dipo Business Center, kav. 50–52. Kaca biru dengan teras tinggi dan bilah vertikal.' },
  w122159905: { n:'Apartemen Semanggi', t:'apartments', st:3, h:84, own:true, note:'Empat sayap apartemen bersilang, balkon berpasangan dan inti bundar.' },
  w467587438: { n:'Mitsubishi DIPO Gatsu (Slipi)', t:'commercial', st:3, h:11.5, own:true, note:'Showroom DIPO Gatot Subroto, bukan menara perkantoran.' },
  w500026934: { n:'Rukan Dipo Business Center', lv:4, t:'commercial', st:3, h:14, own:true, note:'Deret rukan empat lantai di sisi utara Dipo Tower.' },
};

// The eaves step back from the *actual* service loop through the atlas shell:
// north aisle w1214928085; south return w1486028772 at v≈15.2 m.
export const BNI_FRAME = [-2740,2249,-0.319];
export const BNI_PLAN = {
  // u, v, width, depth, corner radius, roof elevation
  ballroom:[-70,-4.5,50,32,8.5,32],
  parking:[-6,-4,78,31,3.5,20.2],
  lobby:[61,-4,67,31.5,14,8.3],
  tower:[67,-4.6,22.8,15.0],
  court:[-14,-5.6,31,16],
};
const TAU = 2*Math.PI;
function rounded(f, [u,v,w,d,r], inset=0) {
  const points=[];
  for(let i=0; i<4; i++){
    const cx=u+(i===0||i===3?1:-1)*(w/2-r), cz=v+(i<2?1:-1)*(d/2-r);
    for(let j=0;j<=5;j++){
      const a=(i+j/5)*TAU/4;
      points.push(f.P(cx+Math.cos(a)*(r-inset),cz+Math.sin(a)*(r-inset)));
    }
  }
  return points;
}
function site(ctx, f, fid) {
  const { LMK, box, cyl, ext }=ctx;
  const put=(mat,geo)=>LMK.put(mat,geo,fid);
  const slab=(mat,u,v,y,w,h,d)=>put(mat,box(f,u,v,y,w,h,d));
  const drum=(mat,u,v,y,h,r,n=12)=>put(mat,cyl(...f.P(u,v),y,h,r,r,n));
  const plate=(mat,ring,y,h)=>put(mat,ext([ring],y,y+h));
  const tree=(u,v,s,sp=3,y=0)=>{
    if(!ctx.state)return;
    (ctx.state.EXTRA_TREES ||= []).push([...f.P(u,v),sp,s,1.05,3,y]);
  };
  const label=(mat,str,u,v,y,du,dv,h,embed=.14)=>{
    const [x,z]=f.P(u,v);
    put3DText(LMK,mat,str,x,y,z,du*f.u[0]+dv*f.v[0],du*f.u[1]+dv*f.v[1],h,.16,fid,.12,embed);
  };
  return {f,put,slab,drum,plate,tree,label,fid};
}

// Single continuous, tapered curtain and paired climbing seams. The top of
// the glass follows the last seam, exposing the gold roof drum from above.
export function bniPoint(a,y,offset=0) {
  const [u,v,ru,rv]=BNI_PLAN.tower;
  const taper=.967+.033*Math.cos((y-7)*TAU/23);
  return [u+(ru*taper+offset)*Math.cos(a),v+(rv*taper+offset)*Math.sin(a)];
}
export const bniCrown=a=>114.9+5.1*Math.cos(a+.22);
function tower(ctx,s,m) {
  const {f,put,drum,slab,fid}=s;
  const [u,v]=BNI_PLAN.tower, N=48, verts=[], shade=[];
  const pt=(a,y,k=0)=>{const [x,z]=f.P(...bniPoint(a,y,k));return [x,y,z];};
  const quad=(arr,a,b,c,d)=>arr.push(...a,...b,...c,...a,...c,...d);
  function skin(mat,p) {
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    g.computeVertexNormals();
    put(mat,g);
  }
  const metal=[], sky=[];
  for(let i=0;i<N;i++){
    const a=i*TAU/N,b=(i+1)*TAU/N;
    for(let j=0;j<30;j++){
      const y=8+j*3.35, yy=8+(j+1)*3.35;
      quad(verts,pt(a,y),pt(a,yy),pt(b,yy),pt(b,y));
      quad(shade,pt(a,y,.06),pt(a,y+.43,.06),pt(b,y+.43,.06),pt(b,y,.06));
      if(i%2===0)quad(shade,pt(a,y,.09),pt(a,yy,.09),pt(a+.009,yy,.09),pt(a+.009,y,.09));
    }
    const ca=bniCrown(a),cb=bniCrown(b);
    quad(verts,pt(a,108.5),pt(a,ca),pt(b,cb),pt(b,108.5));
    quad(shade,pt(b,108.45,-.16),pt(b,cb,-.16),pt(a,ca,-.16),pt(a,108.45,-.16));
    quad(metal,pt(a,ca-.55,.22),pt(a,ca,.22),pt(b,cb,.22),pt(b,cb-.55,.22));
    quad(metal,pt(a,ca,.22),pt(a,ca,-.2),pt(b,cb,-.2),pt(b,cb,.22));
    for(let j=0;j<4;j++){
      const mid=24+j*23;
      // Read as curling bands, not as horizontal stacked cylinders.
      for(const side of [-1,1]){
        const ya=mid+side*11.3*Math.cos(a+.22);
        const yb=mid+side*11.3*Math.cos(b+.22);
        quad(metal,pt(a,ya,.25),pt(a,ya+.46,.25),pt(b,yb+.46,.25),pt(b,yb,.25));
      }
    }
    const ya=93-4*Math.cos(a+.22), yb=93-4*Math.cos(b+.22);
    quad(sky,pt(a,ya,.15),pt(a,ya+4.9,.15),pt(b,yb+4.9,.15),pt(b,yb,.15));
  }
  skin(m.matDarkGls,verts);
  skin(m.matIron,shade);
  skin(m.matAlu,metal);
  skin(ctx.matCyanGlass,sky);
  const deck=Array.from({length:N},(_,i)=>f.P(...bniPoint(i*TAU/N,108.6,-.05)));
  s.plate(m.matRoofDk,deck,108.24,.38);
  drum(m.matWhite,u,v,108.6,2.2,11.3,36);
  drum(ctx.matBrassPBR,u,v,110.8,4.25,10.3,36);
  drum(m.matLightGr,u,v,115.05,.25,10.36,36);
  drum(ctx.matCourtGreen,u,v,115.30,.09,8.7,36);
  put(m.matWhite,new THREE.TorusGeometry(7.5,.16,5,40).rotateX(Math.PI/2).translate(f.P(u,v)[0],115.44,f.P(u,v)[1]));
  for(const du of [-2,2])slab(m.matWhite,u+du,v,115.39,.75,.09,6.2);
  slab(m.matWhite,u,v,115.39,3.3,.09,.72);
  for(const side of [-1,1]){
    const [x,z]=f.P(u-4,v+side*14.56);
    put3DBni46Logo(ctx.LMK,m.matBniOrg,m.matWhite,x,102,z,side*f.v[0],side*f.v[1],3.1,.29,fid,{embed:2.2});
  }
}
function sportsGarden(ctx,s,m) {
  const {slab,drum,tree}=s;
  const [u,v,w,d]=BNI_PLAN.court, y=BNI_PLAN.parking[5];
  slab(ctx.matCourtBlue,u,v,y,w,.09,d);
  for(const side of [-1,1]){
    slab(m.matWhite,u,v+side*7.25,y+.09,28,.048,.13);
    slab(m.matWhite,u+side*14,v,y+.09,.13,.048,14.5);
    slab(ctx.matCourtGreen,u+side*11.15,v,y+.09,5.55,.035,4.7);
    slab(m.matWhite,u+side*8.35,v,y+.09,.13,.05,4.7);
    for(const z of [-2.35,2.35])slab(m.matWhite,u+side*11.16,v+z,y+.09,5.6,.047,.13);
    drum(m.matIron,u+side*14.85,v,y+.09,3.56,.096);
    slab(m.matWhite,u+side*14.48,v,y+2.86,.76,.94,1.62);
    for(let i=0;i<=10;i++)drum(m.matIron,u-16+i*3.2,v+side*8.34,y,4,.055,6);
    slab(m.matIron,u,v+side*8.34,y+3.93,32,.08,.08);
    for(let k=0;k<4;k++)drum(m.matIron,u+side*16,v+(k-1.5)*3.32,y,4,.055,6);
    slab(m.matIron,u+side*16,v,y+3.93,.08,.08,16.68);
  }
  slab(m.matWhite,u,v,y+.09,.13,.049,14.4);
  drum(m.matHalteYl,u,v,y+.14,.045,1.7,18);
  for(const [x,z,w,d] of [[-16,6,51,4.1],[15,-6,20,14.5],[-37,-6,7,17],[-14,-16.5,40,1.9]]){
    slab(m.matCream,x,z,y,w,.49,d);
    slab(ctx.matLeafL,x,z,y+.49,w-.46,.18,d-.42);
    for(let k=3;k<w-1;k+=5.7)tree(x-w/2+k,z,.45,k%2>1?3:0,y+.67);
    for(const side of [-1,1]){
      const inset=Math.max(.22,d/2-.67);
      slab(ctx.matLeafD,x,z+side*inset,y+.66,w-.78,.54,.66);
    }
  }
}

export function buildBni(ctx,{fid},m) {
  const s=site(ctx,ctx.LK.frame(...BNI_FRAME),fid);
  const {slab,drum,tree,plate,f}=s;
  const {ballroom,parking,lobby}=BNI_PLAN;
  const h=parking[5];
  // A slender rounded ballroom, not a 200 m wide wall. The bent LED fascia
  // follows its real mounting with permanent identity, no invented campaigns.
  const ballroomR=rounded(f,ballroom), parkR=rounded(f,parking);
  plate(m.matDarkGls,rounded(f,ballroom,.6),-.15,29);
  for(let i=0;i<=5;i++)plate(m.matIron,ballroomR,i*4.92,.66);
  plate(m.matTeal,ballroomR,25.2,6.35);
  for(const n of [-1,1]){
    const [x,z]=f.P(-72,-4.5+n*16.07);
    put3DBni46Logo(ctx.LMK,m.matBniOrg,m.matWhite,x,26.85,z,n*f.v[0],n*f.v[1],2.65,.18,fid);
  }
  plate(m.matSlate,rounded(f,ballroom,-.12),31.55,.45);
  s.put(m.matIron,ctx.ext([ballroomR,rounded(f,ballroom,.62)],32,33.2));
  slab(m.matWhite,-69,-4,32,32,1.16,19);
  slab(m.matAlu,-69,-4,33.16,31.8,.19,18.8);
  for(const end of [-1,1]){
    slab(m.matSlate,-70+end*19,-3.5,32,4.8,3.82,17.1);
    for(let i=0;i<5;i++)drum(m.matIron,-70+end*19,-9.5+3*i,35.82,.15,1.23);
    slab(m.matSkyBlue,-70+end*7,7.55,32,6,2.14,2.5);
  }
  plate(m.matGranite,rounded(f,parking,.85),-.15,h-.15);
  for(let i=1;i<=5;i++){
    const y=i*3.2+.85;
    plate(m.matIron,parkR,y,.76);
    for(const side of [-1,1]){
      slab(m.matCoolGrey,-9,-4+side*15.36,y,64,1.15,.68);
      for(let k=0;k<3;k++)slab(m.matAlu,-9,-4+side*15.11,y+1.53+k*.34,63.8,.115,.36);
    }
  }
  plate(m.matCoolGrey,parkR,h-.63,.63);
  s.put(m.matGranite,ctx.ext([parkR,rounded(f,parking,.45)],h,h+1.04));
  sportsGarden(ctx,s,m);
  const lobbyR=rounded(f,lobby);
  plate(m.matDarkGls,rounded(f,lobby,2),-.15,8.03);
  plate(m.matGranite,lobbyR,7.78,.52);
  s.put(m.matAlu,ctx.ext([lobbyR,rounded(f,lobby,.36)],8.3,9.35));
  for(const side of [-1,1]){
    for(let k=0;k<7;k++)drum(m.matIron,36+k*7,-4+side*14.85,-.15,8.01,.36);
    if(side>0)slab(ctx.matLeafL,57,-4+side*15.02,8.3,38,.48,.54);
  }
  // Vegetated top of the low lobby skirt, continuous with the east garden.
  for(let i=0;i<9;i++){
    const u=35.1+i*4.4;
    slab(ctx.matLeafD,u,-18.72,8.31,4.14,.66,.71);
    if(i<3)tree(u,-16.5,.4,0,8.3);
  }
  tower(ctx,s,m);
  // The front parking arm is set off the sidewalk; the sidewalk and the
  // through lanes already belong to streets. Keep both vehicle paths open.
  slab(m.matLightGr,-4,-21.45,-.15,142,.32,6.1);
  slab(m.matAsph,35,-22.4,.17,13,.059,4.2);
  slab(m.matSlate,35,-22,5.15,17,.44,8.6);
  slab(m.matAlu,35,-22,5.59,16.65,.09,8.35);
  for(const x of [27.6,42.4])drum(m.matIron,x,-25,-.15,5.34,.19);
  for(const x of [30,35,40])slab(m.matTealGls,x,-18.75,.17,4.75,4.82,1.07);
  for(const [a,b] of [[-73,-68],[-62,-32],[-30,-6],[-4,23],[46,72]]){
    const v=a< -66?-22.15:-22.73;
    slab(m.matCream,(a+b)/2,v,.17,b-a,.4,1.72);
    slab(ctx.matLeafD,(a+b)/2,v,.57,b-a-.3,.56,1.48);
  }
  for(const [a,b] of [[-107,-73],[-57,-21],[-15,23]]){
    slab(ctx.matLeafL,(a+b)/2,-35.1,-.15,b-a,.4,1.85);
    for(let x=a+3;x<b-1;x+=7.8)tree(x,-35.1,.74);
  }
  for(const [x,v] of [[-110,4],[-108,10],[-103,19],[-86,20],[101,20],[94,19],[81,19],[68,19]]){
    tree(x,v,.62);
  }
  for(const x of [-112,-101,-90,-79,-59,-37,-15,8,46,52]){
    drum(m.matAlu,x,-36.63,-.15,1.11,.105,8);
  }
  if(ctx.FT?.[fid])Object.assign(ctx.FT[fid],{top:120,hTxt:'±120 m · 31 plantas',hSrc:'Menara BNI Pejompongan · laporan BNI 2020; tinggi model perkiraan.'});
}

function apartment(ctx,b,m){
  const s=site(ctx,ctx.LK.frame(-2853,2062,-.448),b.fid);
  const {slab,drum,plate,tree}=s;
  const H=82;
  // Staggered cross from the concave atlas outline. Do not close its four courts.
  plate(m.matCream,b.ring,-.15,3.95);
  plate(m.matLightGr,b.ring,3.8,.38);
  drum(m.matCream,0,1,4.18,H-4.18,10.45,24);
  for(const [axis,dir,u,v,w,d] of [
    [0,-1,-21.5,4.1,27.3,16.5],[0,1,20.5,-.6,25.3,15.8],
    [1,-1,2.4,-20,17,25.2],[1,1,-5.8,20,16.45,24.2],
  ]){
    const end=axis?d:w, cross=axis?w:d;
    const tile=(mat,l,k,y,wl,h,wk)=>slab(mat,u+(axis?k:l),v+(axis?l:k),y,axis?wk:wl,h,axis?wl:wk);
    tile(m.matCream,0,0,4.18,end,H-4.18,cross);
    tile(m.matWhite,dir*(end*.5-2.18),0,4.18,4.65,H-3.6,cross+.27);
    tile(m.matDarkGls,dir*(end*.5+.27),0,74,.33,9.4,3.3);
    tile(m.matWhite,0,0,H,end+.85,.61+.05*axis,cross+.88);
    tile(m.matSlate,0,0,H+.61+.05*axis,end-.38,.2,cross-.45);
    tile(m.matWhite,dir*(end*.5-.82),0,83.4,4.65,.41,6.5);
    for(let j=0;j<24;j++){
      const y=4.26+j*3.21;
      tile(m.matDarkGls,dir*(end*.5+.18),0,y+1.31,.19,.64,4.67);
      for (const sign of [-1,1]) {
        tile(m.matTealGls,dir*(end*.5+.18),sign*5.85,y+.88,.18,1.31,3.46);
        tile(m.matCream,dir*(end*.5+.44),sign*5.85,y+.72,.65,.2,3.9);
      }
      for(const side of [-1,1]){
        const out=side*(cross*.5+.08);
        tile(m.matTealGls,dir*1.7,out,y+.77,10.25,1.52,.22);
        tile(m.matWhite,dir*1.7,out+side*.26,y+2.35,10.7,.17,.68);
        for(let j=-1;j<=1;j++)tile(m.matCream,dir*1.7+3.4*j,out+side*.13,y+.64,.39,1.82,.46);
        if(side!==dir)continue;
        const lip=side*(cross*.5+1.1), pos=-dir*5;
        tile(m.matDarkGls,pos,out,y+.19,3.45,2.56,.21);
        tile(m.matWhite,pos,lip-side*.45,y,3.94,.24,1.69);
        tile(m.matSlate,pos,lip+side*.3,y+.24,3.93,.88,.2);
      }
    }
  }
  drum(m.matLightGr,0,1,82,1.15,10.6,24);
  drum(m.matCoolGrey,0,1,83.15,.25,9.9,24);
  for(const [u,v] of [[-18,-17],[22,19],[-21,24],[22,-20]]){
    if(u===22&&v===19) continue;
    slab(ctx.matLeafL,u,v,-.15,6,.44,7);
    tree(u,v,.68);
  }
  // West service passage: stay clear of w467572361; small pool at the south re-entrant.
  slab(m.matLightGr,16.3,18,-.15,17,.41,12);
  slab(ctx.matPadel,16.3,18,.26,14.6,.10,9.5);
  slab(m.matCream,18,11,-.15,15,.4,1.8);
}

// Protect only the actual oblique bollard/arrival and stall strips from
// pre-existing procedural planting. Don't blanket-clear the parcel.
function reserve(ctx,f,u,v,w,d) {
  const list=(ctx.CUSTOM_NO_TREE_RECTS ||= []);
  for(let x=u-w/2;x<u+w/2;x+=3)for(let z=v-d/2;z<v+d/2;z+=3){
    const [cx,cz]=f.P(x+1.5,z+1.5);
    list.push([cx-2,cx+2,cz-2,cz+2]);
  }
}
function parking(ctx,s,m,x,z,n) {
  const {slab,f}=s;
  reserve(ctx,f,x,z,5.4,n*2.72);
  slab(m.matSlate,x,z,-.14,5.4,.34,n*2.72+.25);
  for(let i=0;i<=n;i++){
    const v=z+(i-n/2)*2.72;
    slab(m.matWhite,x,v,.2,5.1,.04,.105);
    if(i===n || i%4===1) continue;
    const [wx,wz]=f.P(x,v+1.36);
    parkVehicle(ctx,wx,wz,f.ry+(i%2?Math.PI:0),.21,'car');
  }
}
function dipoTower(ctx,b,m){
  const s=site(ctx,ctx.LK.frame(-2919,2120,-.416),b.fid);
  const {slab,tree,label,drum}=s;
  slab(m.matGranite,0,0,-.15,37.8,.69,31.8);
  slab(m.matDarkGls,0,0,.54,34.7,5.47,28.8);
  slab(m.matCoolGrey,0,0,5.9,38.2,.51,32.3);
  // The two wings step in at the sides of a blue curtain-wall block.
  slab(m.matSilvGls,0,0,6.41,35.6,54.25,30.8);
  for(const sign of [-1,1]){
    slab(m.matBlueGls,sign*18.08,-.8,6.41,1.3,54.31,23.5);
    for(const v of [-12.58,-6,4.5,11.1]){
      slab(m.matAlu,sign*18.58,v,6.41,1.44,55,.41);
      slab(m.matLightGr,sign*17.42,v,-.15,.62,6.65,.63);
    }
    for(let v=-10;v<11;v+=2.8)slab(m.matIron,sign*18.76,v,6.41,.17,54.7,.15);
    for(let i=1;i<=13;i++)slab(m.matSlate,0,sign*15.49,6+i*3.93,35.7,.22,.32);
    for(let x=-17;x<=17;x+=3.37)slab(m.matAlu,x,sign*15.41,6.41,.116,54.46,.33);
  }
  slab(m.matAlu,0,0,60.66,37.69,.52,31.52);
  slab(m.matSlate,0,0,61.18,36.64,.22,30.7);
  // High recessed balcony / brise-soleil on the south elevation.
  slab(m.matGranite,0,15.7,52.4,11.3,6.1,.43);
  for(let i=-1;i<=1;i++)slab(m.matCoolGrey,i*5.45,16.15,52.25,.48,6.42,1.18);
  slab(m.matWhite,0,16.76,52.15,11.56,.52,2.8);
  slab(m.matIron,0,18,52.67,11.6,.95,.23);
  slab(ctx.matLeafD,0,17.47,52.67,9.4,1.06,.82);
  label(m.matWhite,'DIPO',-11.3,15.76,57,0,1,2.51,.54);
  label(m.matWhite,'TOWER',-11.3,15.76,55,0,1,1.68,.54);
  slab(m.matCoolGrey,0,0,61.4,17.8,2.55,10.6);
  for(let i=0;i<6;i++)slab(m.matIron,-14.5+i*5.7,-10,61.4,4.67,1.14,5.15);
  reserve(ctx,s.f,-37,-26.3,7,11);
  slab(m.matLightGr,-19.2,-2,-.15,3.55,.33,28);
  slab(m.matWhite,-20.7,-1,4.55,8.05,.5,10.62);
  for(const v of [-5.56,3.56])drum(m.matAlu,-21.05,v,-.15,4.78,.19);
  // Frontage faces the boulevard, across the public service aisle.
  slab(m.matLightGr,-33,-1,-.15,13.4,.32,5.23);
  parking(ctx,s,m,-30.8,-11,5);
  parking(ctx,s,m,-30.8,11,5);
  for(const v of [-18,-10,5,13,20]){
    slab(ctx.matLeafD,-39,v,-.15,4.66,.65,4);
    tree(-39,v,.79);
  }
  // Carry the tensile arch over the west arrival; leave the access open.
  const canopy=new THREE.CylinderGeometry(6,6,7,16,1,true,-Math.PI*.38,Math.PI*.76)
    .rotateZ(Math.PI/2).rotateY(s.f.ry);
  const [x,z]=s.f.P(-37,-26.3);
  s.put(m.matWhite,canopy.translate(x,.87,z));
  for(const v of [-31.9,-20.7])for(const u of [-40,-34])drum(m.matCoolGrey,u,v,-.15,3.38,.24);
}
function rukan(ctx,b,m) {
  const s=site(ctx,ctx.LK.frame(-2942,2077,-.438),b.fid);
  const {plate,slab,tree}=s;
  plate(m.matSlate,ctx.LK.safeInset(b.ring,.18),-.15,.56);
  plate(m.matSilvGls,ctx.LK.safeInset(b.ring,.55),.41,13.28);
  for(const y of [3.87,7.19,10.42,13.58])plate(m.matLightGr,b.ring,y,.42);
  for(let i=0;i<=7;i++){
    const v=-19.5+i*5.2;
    slab(m.matWhite,-16.03,v,3.68,.97,10.65,.58);
    if(i===7)continue;
    slab(m.matDarkGls,-16.2,v+2.6,1.1,.49,2.49,4.45);
    slab(m.matIron,-16.64,v+2.6,3.57,1.66,.17,4.45);
  }
  slab(m.matGranite,1,0,14,20,.2,21);
  slab(m.matLightGr,2,-3,14.2,12,1.82,9);
  slab(m.matLightGr,-17.4,-1,-.15,3.38,.37,35);
  parking(ctx,s,m,-28.7,-4,8);
  for(const v of [-15,-4,7,14])tree(-37,v,.68);
}
function showroom(ctx,b,m){
  const s=site(ctx,ctx.LK.frame(-2893,2176,-.42),b.fid);
  const {slab,plate,label,tree,drum}=s;
  plate(m.matGranite,b.ring,-.15,.64);
  plate(m.matDarkGls,ctx.LK.safeInset(b.ring,.63),.49,8.16);
  for(let i=0;i<=8;i++)slab(m.matAlu,-21.78,-20.8+i*5.31,.43,.7,7.17,.25);
  slab(m.matIron,-21.88,.15,6.87,1.15,2.63,42.7);
  slab(m.matRedBrk,-22.62,3.72,.45,.65,9.26,4.5);
  label(m.matWhite,'MITSUBISHI MOTORS',-22.53,-9.2,7.74,-1,0,1.01);
  label(m.matWhite,'DIPO',-22.53,13,7.66,-1,0,1.36);
  plate(m.matLightGr,b.ring,8.58,.65);
  plate(m.matSlate,ctx.LK.safeInset(b.ring,.46),9.23,.17);
  s.put(m.matAlu,ctx.ext([b.ring,ctx.LK.safeInset(b.ring,.41)],9.23,10.17));
  slab(m.matCoolGrey,6,-2,9.4,13,2.1,8.24);
  for(let i=0;i<5;i++){
    slab(m.matLightGr,2.25+4*i,-16,9.4,3.3,1.15,3.21);
    drum(m.matIron,2.25+4*i,-16,10.55,.21,1.26);
  }
  slab(m.matLightGr,-23.27,0,-.15,4.06,.33,43);
  slab(m.matLightGr,-34,0,-.15,4.55,.33,38);
  parking(ctx,s,m,-34.1,4,8);
  for(const v of [-20,-12,-4,4,12,20])tree(-38,v,.71);
}
export function initOppositePejompongan(ctx,m){
  const {addDet}=ctx;
  addDet('w122159905',b=>apartment(ctx,b,m));
  addDet('w320470787',b=>dipoTower(ctx,b,m));
  addDet('w500026934',b=>rukan(ctx,b,m));
  addDet('w467587438',b=>showroom(ctx,b,m));
}


// The 2025 completion photographs show a mostly closed upper register,
// recessed dark return and the three individual red letter boxes. Keep the
// west porte-cochère in its own bay, not on the northern corner of the roof.
export function buildPejomponganJdc(ctx,b,m){
  const s=site(ctx,ctx.LK.frame(-2937,1995,-.446),b.fid);
  const {slab,plate,tree,label}=s;
  plate(m.matSlate,b.ring,-.15,.65);
  plate(m.matDarkGls,ctx.LK.safeInset(b.ring,.78),.5,26.7);
  plate(m.matLightGr,b.ring,24.1,3.9);
  slab(m.matLightGr,.5,0,9.25,53.7,11.12,69.7);
  slab(m.matLightGr,-26.75,1.5,9.1,.85,11.7,60.2);
  for(let i=0;i<4;i++)slab(m.matAlu,-27.22,1.5,11.4+2.32*i,.11,.085,60.2);
  for(let i=0;i<21;i++)slab(m.matIron,-26.47,-33+i*3.29,.41,.5,8.76,.18);
  for(const side of [-1,1]){
    slab(m.matAlu,-9,side*34.92,8.78,35,.5,.84);
    slab(m.matAlu,15,side*34.92,8.78,12,.5,.84);
    slab(m.matSlate,-28,side*8.1,.13,5,6.11,1.31);
    slab(m.matCream,-32,side*20.6,.11,3.1,.57,19.58);
    slab(ctx.matLeafD,-32,side*20.6,.68,2.54,.85,19.27);
    for(const z of [15,24,28])tree(-32,z*side,.69);
  }
  reserve(ctx,s.f,-34,0,16,18);
  slab(m.matLightGr,-32.65,0,-.15,12.55,.34,17);
  slab(m.matIron,-33.9,0,5.72,16.5,.55,16.81);
  for(let i=-2;i<=2;i++)slab(m.matWhite,-34,i*2.95,5.62,14.66,.12,.13);
  for(let i=0;i<3;i++){
    const v=-24+i*3;
    slab(m.matRed,-27.34,v,24.55,.86,2.84,2.84);
    label(m.matWhite,'JDC'[i],-27.87,v,25.09,-1,0,1.81,.2);
  }
  label(m.matWhite,'JAKARTA DESIGN CENTER',-27.78,-21,24.13,-1,0,.35,.84);
  slab(m.matSlate,0,0,28,8.5,1.38,7.8);
  for(const side of [-1,1]){
    slab(m.matCoolGrey,side*18,27,28,13,1.48,9);
    for(let i=-1;i<=1;i++)s.drum(m.matSlate,side*18+i*4,27,29.48,.18,1.62);
    slab(m.matLightGr,side*9,-30,28,17,1.18,6.9);
    for(let j=-1;j<2;j++)slab(m.matAlu,side*9+j*5.57,-30,29.18,.26,.16,6.8);
  }
  parking(ctx,s,m,-52,-14,12);
}

