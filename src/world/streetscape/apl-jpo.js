import * as THREE from 'three';
import { put3DText, mk3DChannelMat } from '../landmarks/text-3d.js';

// OSM centreline w436537361, not the CP2 Eco Skywalk. The little northeast
// tag w1103591600 is replaced by the real landing on the same alignment.
// Sources: Irvan Cahyo N, Wikimedia 'JPO Halte Tanjung Duren dari Central Park'
// and 'JPO Halte Tanjung Duren', both 2023-12-26; atlas 2026-12 for alignment.
// Approximate tread dimensions. No unsupported elevator or active permit.
export const APL_JPO = 'w436537361';
export const APL_SPAN = [[-3918,-828.5],[-3893.5,-855.5],[-3890.5,-852.5],[-3877,-867.5],[-3851,-896],[-3842.5,-905.5]];
const WEST = { top:APL_SPAN[0], landing:[-3912.4,-821.8], foot:[-3911,-810], walk:[-3911,-808], w:2.22 };
const EAST = { top:APL_SPAN.at(-1), landing:[-3841.2,-907.7], foot:[-3851,-925.58], walk:[-3855.5,-921], w:1.70 };
export const APL_LANDINGS = [WEST,EAST];
export const APL_DECK_WIDTH = 2.72;
export const APL_GROUND = .24;
export const APL_CROWN_CLEARANCE = 1.3;

function distance(x,z,a,b) {
  const dx=b[0]-a[0], dz=b[1]-a[1], den=dx*dx+dz*dz || 1;
  const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/den));
  return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);
}

const APPROACHES = APL_LANDINGS.flatMap(({top,landing,foot,walk,w})=>
  [[top,landing,w/2+.25],[landing,foot,w/2+.25],[foot,walk,w/2+.20]]);
const SWEPT = [...APPROACHES,...APL_SPAN.slice(1).map((b,i)=>[APL_SPAN[i],b,APL_DECK_WIDTH/2+.21])];

function crossesTrace(trace,x,z,pad) {
  if(x < -3940-pad || x > -3818+pad || z < -944-pad || z > -789+pad) return false;
  return trace.some(([a,b,w])=>distance(x,z,a,b)<w+pad);
}
export const aplJpoClear = (x,z,pad=0) => crossesTrace(SWEPT,x,z,pad);
export const aplJpoApproachClear = (x,z,pad=0) => crossesTrace(APPROACHES,x,z,pad);

export function aplJpoStairs(y) {
  return APL_LANDINGS.map(({top,landing,foot})=>({
    gx:foot[0], gy:APL_GROUND, gz:foot[1], midX:landing[0], midY:y, midZ:landing[1],
    tx:top[0], ty:y, tz:top[1], jpoId:APL_JPO, name:'JPO Tanjung Duren',
  }));
}

export function aplJpoWalks(PL) {
  return APL_LANDINGS.map(({foot,walk,w},i)=>({
    r:{ id:APL_JPO+'_walk'+i, c:'footway', w, n:'Akses JPO Tanjung Duren' },
    pl:new PL([foot,walk]), y0:APL_GROUND, yfn:()=>APL_GROUND,
  }));
}

// A public arterial crossing belongs to the base walk graph, not a
// camera-triggered retail landmark. Execute before both the Stage-1 mesh
// flush and the single legacy/semantic pedestrian graph construction.
export function initAplJpo(ctx) {
  const rd=ctx.ROADS?.find(({r})=>r.id===APL_JPO && r.bk==='jpo');
  if(rd) buildAplJpo(ctx,rd);
}

export function buildAplJpo(ctx, rd) {
  const {LMK,LK}=ctx, y=rd.yfn(0), hw=APL_DECK_WIDTH/2;
  const con=ctx.matCoolGrey, rail=ctx.matWhiteClean, steel=ctx.matDarkCharc;
  const roof=new THREE.MeshStandardMaterial({color:0x60696b,metalness:.21,roughness:.64,side:THREE.DoubleSide});
  const led=mk3DChannelMat(ctx.patch,ctx.rep,'chan3d_shared',0xf1efe0,'vec3(1.0,.93,.78)',{nightGlow:.82,dayGlow:0});
  const fid=ctx.addFeat?.('m',{id:APL_JPO,n:'JPO Tanjung Duren · Central Park',t:'transportation',h:y+3.1},[-3884,-865],25)??-1;
  const solid = (mat,g) => LMK.put(mat,g,fid,{keepMacro:true});
  const frame=(a,b)=>LK.frame((a[0]+b[0])/2,(a[1]+b[1])/2,Math.atan2(b[1]-a[1],b[0]-a[0]));
  const axes=(a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);return [dx/l,dz/l,l];};
  const mesh=(mat,p)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p.flat(),3));g.computeVertexNormals();solid(mat,g);};
  const quad=(p,a,b,c,d)=>p.push(a,b,c,c,b,d);
  const unit=(a,b,h,t,mat)=>{
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],l=Math.hypot(dx,dy,dz);
    const g=new THREE.BoxGeometry(t,l,h).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0,1,0),new THREE.Vector3(dx/l,dy/l,dz/l)));
    solid(mat,g.translate((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2));
  };
  function strip(pts, ys, widths, soffit, cover=true) {
    const tangent=pts.slice(1).map((p,i)=>axes(pts[i],p));
    function at(i, d, h) {
      const a=tangent[i-1]??tangent[0], b=tangent[i]??tangent.at(-1);
      const t=d/(1+a[0]*b[0]+a[1]*b[1]);
      return [pts[i][0]-(a[1]+b[1])*t,ys[i]+h,pts[i][1]+(a[0]+b[0])*t];
    }
    const deck=[], skin=[], railing=[], canopy=[];
    const arc=(w,j)=>[(j/6-.5)*2*(w+.19),2.48+.52*Math.sin(Math.PI*j/6)];
    for(let i=0;i<tangent.length;i++){
      const [tx,tz,l]=tangent[i], w=widths[i], w1=widths[i+1];
      const stair = Math.abs(ys[i]-ys[i+1])>.6;
      if (!stair) quad(deck,at(i,-w,0),at(i,w,0),at(i+1,-w1,0),at(i+1,w1,0));
      quad(skin,at(i+1,-w1,-soffit),at(i+1,w1,-soffit),at(i,-w,-soffit),at(i,w,-soffit));
      for(const side of [-1,1]){
        const a=at(i,side*w,0), b=at(i+1,side*w1,0);
        const fix=(p,k)=>[p[0],p[1]+k,p[2]];
        const lo=fix(a,-soffit), hi=fix(b,-soffit);
        if(side<0) quad(skin,a,b,lo,hi); else quad(skin,b,a,hi,lo);
        if (!cover) continue;
        unit(fix(a,1.00),fix(b,1.00),.067,.068,rail);
        unit(fix(a,.10),fix(b,.10),.06,.06,rail);
        const n=Math.ceil(l/(ctx.CFG?.mobileLite ? .55 : .38));
        for(let j=0;j<n;j++){
          const f=(j+.5)/n, p=a.map((x,k)=>x+f*(b[k]-x));
          const big=j%11===4;
          const g=new THREE.BoxGeometry(big?.096:.027,big?2.52:.91,big?.096:.030).translate(
            p[0],p[1]+(big?1.26:.55),p[2]);
          const q=g.attributes.position;
          for(const id of g.index.array) railing.push(q.getX(id),q.getY(id),q.getZ(id));
          g.dispose();
        }
      }
      if(cover) for(let j=0;j<6;j++){
        quad(canopy,at(i,...arc(w,j)),at(i,...arc(w,j+1)),at(i+1,...arc(w1,j)),at(i+1,...arc(w1,j+1)));
      }
      if(cover) for(let j=0,n=Math.max(1,Math.ceil(l/2.5));j<n;j++){
        const f=(j+.5)/n,x=pts[i][0]+tx*f*l,z=pts[i][1]+tz*f*l,h=ys[i]+(ys[i+1]-ys[i])*f;
        if(j%2===1) solid(led,LK.box(LK.frame(x,z,Math.atan2(tz,tx)),0,0,h+2.83,1.1,.06,.08));
        for(let j=0;j<6;j++){
          const point=(k)=>{const [d,dy]=arc(w+(w1-w)*f,k);return [x-tz*d,h+dy-.035,z+tx*d];};
          unit(point(j),point(j+1),.08,.055,steel);
        }
      }
      if(stair) {
        const desc=ys[i]>ys[i+1], dy=Math.abs(ys[i]-ys[i+1]);
        const n=Math.ceil(dy/.176), dx=l/n;
        const f=frame(pts[desc?i:i+1],pts[desc?i+1:i]);
        for(let j=0;j<n;j++){
          const h=Math.max(ys[i],ys[i+1])-dy*j/n;
          solid(con,LK.box(f,dx*(j+.5)-l/2,0,h-.35,dx+.012,.35,w*2-.055));
          solid(rail,LK.box(f,dx*j-l/2+.045,0,h+.002,.08,.018,w*2-.15));
        }
      }
    }
    if(deck.length)mesh(con,deck);
    if(skin.length)mesh(con,skin);
    if(canopy.length)mesh(roof,canopy);
    if(railing.length) {
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(railing,3));g.computeVertexNormals();solid(rail,g);
    }
  }

  // One mitered profile from lower tread to lower tread: no open
  // triangles or gap at a bend and no overlapping roof boxes.
  const trace=[WEST.foot,WEST.landing,...rd.pl.p,EAST.landing,EAST.foot];
  const last=trace.length-1;
  strip(trace,trace.map((_,i)=>i===0||i===last?APL_GROUND:y),
    trace.map((_,i)=>i<2?WEST.w/2:i>last-2?EAST.w/2:hw),.60);
  for(const {foot,walk,w} of APL_LANDINGS)
    strip([foot,walk],[APL_GROUND,APL_GROUND],[w/2,w/2],.16,false);
  // Only foundations pre-vetted in roads.js against live lane, elevated,
  // building & water polygons; no duplicated PIERS through the asphalt.
  for (const [x,z,tx,tz] of rd.aplFoundations || []) {
    const f=LK.frame(x,z,Math.atan2(tz,tx));
    solid(con,LK.box(f,0,0,-.18,.85,.54,1.03));
    solid(con,LK.cyl(x,z,.18,y-.98,.38,.33,12));
    solid(steel,LK.box(f,0,0,y-.98,.79,.40,APL_DECK_WIDTH-.4));
  }

  const [x,z]=[-3907.4,-839.7], a=rd.pl.p[0],b=rd.pl.p[1];
  const [tx,tz]=axes(a,b);
  const f=LK.frame(x,z,Math.atan2(tz,tx));
  const [sx,sz]=f.P(0,hw+.129);
  solid(steel,LK.box(f,0,hw+.053,y+1.42,6.3,.68,.13));
  put3DText(LMK,led,'TANJUNG DUREN',sx,y+1.56,sz,-tz,tx,.36,.09,fid,.03,.035);

  if(ctx.WORLD_ANCHORS) (ctx.WORLD_ANCHORS.jpoStairs??=[]).push(...aplJpoStairs(y));
}
