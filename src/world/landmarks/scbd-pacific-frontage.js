import * as THREE from 'three';
import { createEdgeFrame } from '../arch/tectonic-kernel.js';
import { computeTreeInstanceScale } from '../vegetation/tree-clearance.js';
import { PP_SOUTH_ENTRY, PP_SIDE_LANDINGS } from '../streetscape/pacific-frontage-plan.js';
import { putPacificRoadEdges } from '../streetscape/pacific-road-edges.js';
import { put3DText } from './text-3d.js';

// Lobby groupings and low borders: SIAR IV (2023), Fig. 9. The dimensions
// are fitted to the model's four railings, shelter and one-way service loop.
export function buildPacificFrontage(ctx, fid, M) {
  const {frame,box,cyl,ext,tris,safeInset}=ctx.LK;
  const E=PP_SOUTH_ENTRY, S=PP_SIDE_LANDINGS;
  const [X,Z]=E.origin, f=frame(X,Z,0);
  const put=(mat,g)=>ctx.LMK.put(mat,g,fid);
  const b=(mat,...dim)=>put(mat,box(f,...dim));
  const native=[];
  function bed(edge,pts) {
    const outer=pts.map(p=>edge.P(...p));
    put(M.stone,ext([outer],-.06,.543));
    put(M.soil,ext([safeInset(outer,.21)],.535,.58));
  }
  function plant(edge,u,v,i) {
    const [x,z]=edge.P(u,v), bloom=i%7===4 || i%7===5;
    native.push([x,.58,z,i*1.73,.78,bloom?.46:.54+.07*Math.sin(i),.77,
      ...(bloom?[.47,.22,.20,'shrubBloom']:[.16,.35,.15,'shrubPucuk'])]);
  }
  // A graded top with real exposed edges. The back and front planes are
  // shared with the landing/kerb, so no coplanar plugs on either seam.
  function grade(edge,x0,x1,v0,v1,h0,h1,side0=true,side1=true) {
    const a=edge.P3(x0,v0,h0), c=edge.P3(x1,v0,h0);
    const d=edge.P3(x1,v1,h1), e=edge.P3(x0,v1,h1);
    put(M.stone,tris([a,c,d,a,d,e]));
    const skirt=[];
    for(const [p,q,show] of [[a,e,side0],[d,c,side1]]) {
      if (!show) continue;
      const low=[p[0],-.04,p[2]],toe=[q[0],-.04,q[2]];
      skirt.push(p,low,q,q,low,toe);
    }
    if(skirt.length) put(M.cream,tris(skirt));
  }
  const [left,right,back,front]=E.arcade;
  const w=E.width/2, end=E.curb[1]-Z;
  const [sx,sz]=E.shelter;
  const boarding=sz+1.2-Z; // Front of the 6.2 x 2.4 m existing shelter.
  // One T-shaped through-walk joins the 41 m terrace at its exact leading
  // edge. The two open ends finish before the swept corner planters.
  const arcade=[[left+.8,back],[right-.8,back],[right,back+.8],[right,front],
    [X+w,front],[X+w,Z+boarding],[X-w,Z+boarding],[X-w,front],[left,front],[left,back+.8]];
  put(M.stone,ext([arcade],-.04,E.threshold));
  grade(f,-w,w,boarding,end,E.threshold,E.curbY,false,true);
  // Separate boarding path: flush with the shelter floor, grading to
  // the loop at its front, then back to the main arrival at the east.
  const uStart=E.shuttleX-X,uStop=sx-X+3.1;
  grade(f,uStart,uStop,boarding,end,.21,E.curbY,true,false);
  const p=f.P3(uStop,boarding,.21), q=f.P3(-w,boarding,E.threshold);
  const r=f.P3(-w,end,E.curbY), t=f.P3(uStop,end,E.curbY);
  put(M.stone,tris([p,q,r,p,r,t]));
  // Close the exposed rear segment beside, but not through, the shelter.
  for (const [a,c] of [[f.P3(uStart,boarding,.21), f.P3(sx-X-3.1,boarding,.21)],[p,q]]) {
    const l=[a[0],-.04,a[2]],h=[c[0],-.04,c[2]];
    put(M.stone,tris([a,c,l,l,c,h]));
  }
  for (const side of [-1,1]) {
    // The widened outer pocket takes one compact native palm. Low planting
    // faces the lobby; no tree stands over a pickup, lobby sightline or seat.
    const outer=[[7.45,8.02],[23.27,8.02],[24,8.75],[24,11.72],
      [23.21,12.51],[20.35,12.51],[19.1,10.32],[7.45,10.32],[6.94,9.8],[6.94,8.53]];
    const ring=outer.map(([u,v])=>[side*u,v]);
    bed(f,side<0?ring.reverse():ring);
    b(M.wood,side*14.03,8.075,.543,5.5,.103,.41);
    for(let i=0;i<14;i++) plant(f,side*(7.95+i*.91),9.25,i);
    for(const [u,v] of [[20.56,8.94],[21.71,8.94],[22.87,8.94],[22.87,11.5],[20.85,11.5]])
      plant(f,side*u,v,Math.round(u));
    const [x,z]=f.P(side*21.83,10.4);
    const trees=ctx.state.EXTRA_TREES ||= [];
    if(!trees.some(a=>a&&(a[0]-x)**2+(a[1]-z)**2<3.8**2)) {
      const size=(side<0?.46:.50)/computeTreeInstanceScale(0,ctx.hj(x,z),1);
      trees.push([x,z,'palem',size,.64,2,.58]);
    }
    // Protect the bed returns, not the centre of the path.
    for(const v of [8.54,10.22,11.90]){
      const [bx,bz]=f.P(side*5.91,v);
      put(M.bronze,cyl(bx,bz,-.05,.97,.098,.125,10));
      put(M.gold,cyl(bx,bz,.806,.065,.109,.112,10));
    }
  }
  // Under each glass porte-cochere only a low island fits between the
  // two ramps. Keep clear of the central brace, rails and vehicle lane.
  for (const east of [false,true]) {
    const e=east?frame(-1900.78,S.z,-Math.PI/2):frame(-2010.5,S.z,Math.PI/2);
    const vEnd=Math.abs((east?S.eastX:S.westX)-e.cx);
    for(const u of [-S.offset,S.offset]) {
      grade(e,u-S.halfWidth,u+S.halfWidth,7.65,vEnd,.26,S.y);
      for(let k=-4;k<=4;k++) put(M.gold,box(e,u+k*.36,vEnd-.23,S.y-.009,.11,.022,.16));
    }
    bed(e,[[-1.65,4.49],[1.65,4.49],[1.65,6.81],[1.26,7.20],[-1.26,7.20],[-1.65,6.81]]);
    for (const v of [5.35,6.35]) for (const u of [-.93,0,.93]) plant(e,u,v,Math.round(v+u));
  }
  ctx.streetStreamer?.enqueueShrubs?.('pacific-arrivals',native);
  for(let i=-6;i<=6;i++) b(M.gold,i*.328,end-.54,E.curbY-.009,.111,.022,.22);
  // A small stone shoe seats the blade clear of the low planting and
  // outside the sightline from shelter to its boarding strip.
  b(M.stone,-10.2,11.34,-.054,1.73,.338,.64);
  pacificBlade(ctx,fid,M,f,-10.2,11.25,.284,'SOUTH LOBBY');
  putPacificRoadEdges(ctx,fid,M);
}

function pacificBlade(ctx,fid,M,f,u,v,y,caption) {
  const [x,z]=f.P(u,v);
  const edge=createEdgeFrame(x,z,...f.u,...f.v,0,1.35);
  // Distinct bent blade identified in Bentuk's environmental design set.
  const sh=new THREE.Shape();
  sh.moveTo(-.68,0); sh.bezierCurveTo(-.31,.54,-.23,1.12,-.68,1.82);
  sh.lineTo(.63,1.82); sh.bezierCurveTo(.89,1.19,.87,.63,.59,0); sh.closePath();
  const g=new THREE.ExtrudeGeometry(sh,{depth:.16,bevelEnabled:true,bevelSegments:1,
    bevelThickness:.017,bevelSize:.017,curveSegments:8});
  ctx.LMK.put(M.navy,edge.toWorldGeo(g,0,y,0),fid);
  put3DText(ctx.LMK,M.white,'PACIFIC',x,y+1.47,z+.154,0,1,.144,.03,fid,.12,.015);
  put3DText(ctx.LMK,M.white,'PLACE',x,y+1.29,z+.154,0,1,.144,.03,fid,.12,.015);
  put3DText(ctx.LMK,M.white,caption,x,y+.92,z+.154,0,1,.084,.025,fid,.09,.014);
}
