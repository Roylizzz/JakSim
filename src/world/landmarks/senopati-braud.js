import * as THREE from 'three';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { placeGunawarmanContext } from './gunawarman-context-detail.js';
import { put3DText } from './text-3d.js';
import { submitScbdPlanting } from './scbd-planting-batch.js';

// Street coordinates, not the long axis of an OBB. +u follows Senopati east,
// -v looks across the road. Both atlases have the same edge but rotate the
// start vertex. Measurements and reference photos: docs/research/senopati-braud.md.
export function buildBraudFronts(ctx, ids, m) {
  const {frame,box,cyl,quad,tris,ext,edges,safeInset,hollowParapet}=ctx.LK;
  const f=frame(-2255.25,5202.5,Math.atan2(6,15));
  const rows=[];
  const lip=u=>[u,-24.17496-.00176059*u];
  const context={...m,dark:m.iron,steel:m.metal};
  ids.forEach(([id,site])=>ctx.addDet(id,({ring,fid})=>{
    const put=(mat,g,role='facade')=>ctx.LMK.put(mat,g,fid,{owner:id,role});
    const b=(mat,u,v,y,w,h,d,role)=>put(mat,box(f,u,v,y,w,h,d),role);
    const mark=(str,u,v,y,h,mat=m.white)=>{
      const [x,z]=f.P(u,v);
      put3DText({put:(mat,g)=>put(mat,g,'sign')},mat,str,x,y,z,-f.v[0],-f.v[1],h,.088,fid,.075,.052);
    };
    const plate=(mat,points,v,depth,role)=>{
      const sh=new THREE.Shape(points.map(([u,y])=>new THREE.Vector2(u,y)));
      const g=new THREE.ExtrudeGeometry(sh,{depth,bevelEnabled:false});
      put(mat,g.translate(0,0,v).rotateY(f.ry).translate(f.cx,0,f.cz),role);
    };
    const bed=(u,v,y,w,h=.35,d=.75)=>{
      b(m.cream,u,v,y,w,h,d);
      b(m.soil,u,v,y+h-.025,w-.1,.055,d-.08,'soil');
      const count=Math.floor(w/.56);
      for(let i=0;i<count;i++){
        const [x,z]=f.P(u+w*((i+.5)/count-.5),v);
        const s=d<.5?.48:d>.9?1.07:.68;
        rows.push([x,y+h+.03,z,f.a+i*1.1,s,s*(i%2?1:1.27),s,.18,.37,.14,
          d<.5?'shrub':i%3===0?'shrubPucuk':'shrubPalm']);
      }
    };
    const forecourt=(points,top,mat)=>put(mat,ext([points.map(p=>f.P(...p))],-.13,top),'ground');
    const exclude=(u,v,w,d)=>registerParcelExclusion(ctx,...f.P(u,v),w*.5,d*.5,f.a,'senopati-'+id);
    const items=(door,walk,zones)=>placeGunawarmanContext(ctx,context,{
      id,fid,frame:frame(f.cx,f.cz,f.a+Math.PI),plants:rows,
      door:door.map(x=>-x),walk:walk.map(x=>-x),zones,
    });
    const stripes=(us,v,depth)=>{
      const paint=[];
      for(const u of us) paint.push(...quad(...[[-.04,0],[.04,0],[.04,depth],[-.04,depth]]
        .map(([x,z])=>f.P3(u+x,v+z,.477))));
      put(m.white,tris(paint),'bay');
    };
    if(site==='bakery'){
      // Continuous pedestrian approach; leave the two vehicle entrances to
      // the neighbors. Recess the entire shopfront behind the roofed loggia.
      forecourt([lip(-7.83),lip(-3.76),[3.853,-24.267],[7.001,-24.341],[7.83,-24.242],
        [7.83,-7.87],[-7.83,-7.87]],.56,m.paver);
      // Guide to the real recessed entrance, not the middle of the gable.
      // No cars across the walk or billboard across the operator's sign.
      exclude(0,-17.83,15.5,12.43);
      b(m.cream,-5.37,-15.67,.559,2.42,.018,15.38,'path');
      for(const u of [-6.61,-4.13])b(m.stone,u,-15.67,.559,.085,.022,15.38,'path');
      bed(6.04,-18.34,.56,2.5,.5,1.55);
      bed(6.04,-20,.56,2.5,.5,1.55);
      b(m.teak,4.38,-19.17,.943,.477,.082,2.76,'bench');
      for(const v of [-18.2,-20.2])b(m.stone,4.38,v,.56,.371,.384,.132,'bench');
      items([-5.37,-4.21],lip(-5.37),[
        {bounds:[1.68,3.14,12.89,14.04],y:.56,kinds:['menu']},
        {bounds:[-3.24,-1.49,18.46,19.46],y:.56,kinds:['garden']},
      ]);
      // A shallow strip drain spans the sloping-sidewalk join. Keep its
      // grating flush and away from the heavy door return.
      b(m.stone,0,-23.65,.56,15.5,.024,.17,'ground');
      for(const u of [-6.4,-3.2,0,3.2,6.4])b(m.iron,u,-23.65,.584,2.96,.012,.063,'ground');
      b(m.stone,0,1.73,-.12,15.7,.68,19.2,'ground');
      b(m.cream,0,8.8,.56,15.5,6.66,5.6);
      for(const s of [-1,1]){
        b(m.white,s*7.71,-.11,.56,.28,6.66,23.22);
        b(m.cream,s*7.71,-13.61,.56,.28,5.48,3.78);
        b(m.metal,s*7.58,0,7.23,.18,.12,23.55,'roof');
      }
      // Small house-profile side door visible through the left wall in
      // the street photograph. It faces across the court, not the avenue.
      const side=frame(...f.P(7.56,-13.17),f.a-Math.PI/2);
      const portal=new THREE.Shape([[-.58,.56],[.58,.56],[.58,2.58],[0,3.21],[-.58,2.58]]
        .map(([u,y])=>new THREE.Vector2(u,y)));
      put(m.iron,new THREE.ExtrudeGeometry(portal,{depth:.085,bevelEnabled:false})
        .translate(0,0,-.047).rotateY(side.ry).translate(side.cx,0,side.cz),'entrance');
      put(m.metal,box(side,.39,-.087,1.32,.045,.36,.082),'entrance');
      b(m.cream,0,-2.53,5.96,15.46,.23,18.41);
      for(let u=-6;u<=6;u+=3)b(m.white,u,-8.68,5.82,.16,.15,6.04);
      // Ground floor: the right-hand opening in the operator view is not
      // covered by either a full-height extrusion or a continuous planter.
      for(const u of [-4.45,-2.48,-.51,1.46,3.43,5.4,7.37]){
        b(m.metal,u,-5.31,.56,.075,2.59,.10);
      }
      b(m.glass,1.51,-5.22,.56,12.18,2.60,.13,'glass');
      b(m.iron,-6.06,-4.08,.56,2.99,2.60,.12,'entrance');
      b(m.glass,-5.96,-4.16,.56,2.27,2.36,.095,'glass');
      for(const u of [-7.44,-4.56])b(m.stone,u,-4.7,.56,.15,2.60,1.25);
      for(const u of [-6.04,-5.88])b(m.metal,u,-4.24,1.24,.036,.53,.083);
      // The late global planting intake rejects the entire OSM footprint,
      // even under a real canopy. Keep the bed on the open forecourt edge.
      bed(1.11,-12.73,.56,10.36,.35,1.02);
      // Map the raised approach back to the recessed opening; no lip in
      // the walkway between the paving and the tapered sill.
      const approach=[[-7.29,-7.98,.56],[-4.66,-7.98,.56],[-4.66,-4.2,.72],[-7.29,-4.2,.72]];
      const [a,b0,c,d]=approach.map(p=>f.P3(...p));
      const e=f.P3(-4.66,-4.2,.56),g=f.P3(-7.29,-4.2,.56);
      put(m.cream,tris([...quad(a,b0,c,d),a,d,g,b0,e,c],true),'entrance');
      // Tiled return to the neighbour's lower auto court.
      const join=[[...lip(-9.30),.46],[...lip(-7.83),.56],[-7.83,-12.29,.56],[-9.30,-12.29,.46]];
      put(m.stone,tris(quad(...join.map(p=>f.P3(...p)))),'ground');
      b(m.cream,0,-.9,3.13,15.26,.23,14.31,'deck');
      b(m.glass,0,-5.47,3.36,15.24,2.6,.12,'glass');
      for(let k=-4;k<=4;k++){
        b(m.metal,k*1.865,-5.55,3.36,.067,2.60,.111);
        b(m.navy,k*1.865,-7.97,3.36,.06,.93,.06);
      }
      b(m.navy,0,-7.97,4.24,15.15,.075,.095);
      for (const u of [4.85,1.6,-1.65]){
        const [x,z]=f.P(u,-6.78);
        put(m.iron,cyl(x,z,3.36,.69,.079,.084,6));
        put(m.teak,cyl(x,z,4.05,.073,.466,.466,10));
        for(const s of [-1,1]){
          b(m.iron,u+s*.85,-6.78,3.36,.082,.42,.084);
          b(m.teak,u+s*.85,-6.78,3.78,.44,.075,.45);
        }
      }
      // Folded metal gable. Single continuous face with raking corrugations,
      // not a row of intersecting boxes or a separate billboard.
      const front=-11.76,back=11.65,half=7.89,eave=7.22,ridge=10.4;
      const pitch=u=>ridge-Math.abs(u)*(ridge-eave)/half;
      const folds=[],roof=[];
      for(let i=-52;i<52;i++){
        const u=i*half/52,w=(i+1)*half/52;
        const a=front-(i%2?0:.043),z=front-(i%2?.043:0);
        folds.push(...quad(f.P3(u,a,5.97),f.P3(u,a,pitch(u)),f.P3(w,z,pitch(w)),f.P3(w,z,5.97)));
      }
      put(m.white,tris(folds),'facade');
      for(const s of [-1,1]){
        const u=s*half;
        roof.push(...quad(f.P3(0,front-.05,ridge),f.P3(u,front-.05,eave),f.P3(u,back,eave),f.P3(0,back,ridge)));
      }
      put(m.metal,tris(roof),'roof');
      put(m.cream,tris([f.P3(-half,back,eave),f.P3(half,back,eave),f.P3(0,back,ridge)]),'roof');
      b(m.white,0,-.08,10.36,.14,.115,23.51,'roof');
      // The photographed mark has a detached foot below a chevron A.
      // The photographed white-on-white sign needs a satin, darker return
      // to stay visible when sunlight nearly clips the white cladding.
      const face=front-.045;
      mark('BR',1.205,face,7.27,.79,m.stone); mark('UD',-1.205,face,7.27,.79,m.stone);
      plate(m.stone,[[-.38,7.45],[-.115,8.06],[.115,8.06],[.38,7.45],[.15,7.45],[0,7.78],[-.15,7.45]],face-.088,.145,'sign');
      b(m.stone,0,face-.015,7.27,.78,.104,.148,'sign');
      return;
    }
    if(site==='kopitiam'){
      // The source OSM outbuilding predates the new frontage. Keep the
      // original centre, fit the four window bays between the two party gaps.
      const c=-13.93,v=-12.35,w=7.66,k=-10.31;
      forecourt([lip(-18.04),lip(-9.3),[-9.3,-12.29],[-18.04,-12.29]],.46,m.paver);
      exclude(-13.67,-18.27,8.71,11.68);
      stripes([-17.87,-15.39],-19.03,4.79);
      stripes([-12.17,-11.22,-10.27],-16.4,2.31);
      b(m.stone,-16.63,-13.97,.46,1.55,.126,.173,'stop');
      // Projecting disk and blue shade at the small booth in the street
      // photograph. Keep a direct open route to the steps between the bays.
      b(m.iron,-17.79,-18.62,.46,.077,2.96,.077,'post');
      const disc=cyl(0,0,-.078,.156,.43,.43,16).rotateX(-Math.PI/2)
        .rotateY(f.ry).translate(...f.P3(-17.79,-18.62,3.39));
      put(m.navy,disc,'blade');
      mark('Z',-17.79,-18.704,3.14,.477);
      const shade=f.P(-10.72,-19.64);
      put(m.iron,cyl(...shade,.46,2.09,.045,.036,6),'umbrella');
      put(m.navy,cyl(...shade,2.31,.389,.985,.066,10),'umbrella');
      b(m.teak,k,-18.806,1.46,1.84,.085,.371,'shelf');
      b(m.cream,c,-7.72,-.14,w,10.34,9.26);
      b(m.cream,c,-7.72,10.20,w+.28,.20,9.54,'roof');
      b(m.slate,c,-7.72,10.4,w-.15,.06,9.02,'roof');
      const canopy=new THREE.BoxGeometry(w+.42,.14,.95).rotateX(-.24).translate(c,10.14,v-.37);
      put(m.tile,canopy.rotateY(f.ry).translate(f.cx,0,f.cz),'roof');
      for(const side of [-1,1]){
        b(m.white,c+side*3.71,v-.065,.46,.24,9.54,.18);
        b(m.glass,c+side*2.68,v-.04,1.39,1.05,1.87,.091,'glass');
        b(m.navy,c+side*1.35,v-.054,1.34,.44,1.91,.13);
        b(m.navy,c+side*.94,v-.17,1.01,.105,2.32,.27);
        b(m.metal,c+side*.10,v-.155,1.76,.053,.52,.086);
      }
      b(m.glass,c,v-.055,1.01,1.8,2.33,.12,'glass');
      b(m.navy,c,v-.114,1.01,.075,2.33,.085);
      for(let i=0;i<4;i++)b(m.stone,c,v-.37-i*.303,.46,3.23,(4-i)*.14,.309,'entrance');
      for(let k=-2;k<=2;k++)b(m.white,c+k*1.79,v-.055,3.46,.127,6.43,.18);
      for(const y of [4.56,7.42]){
        b(m.white,c,v-.103,y-.05,w+.08,.14,.245);
        for(let j=0;j<4;j++){
          const u=c+(j-1.5)*1.79;
          const arch=[[u-.475,y+.21],[u+.475,y+.21]];
          for(let i=0;i<=8;i++)arch.push([u+.475*Math.cos(i*Math.PI/8),y+1.86+.475*Math.sin(i*Math.PI/8)]);
          plate(m.glass,arch,v-.091,.105,'glass');
          b(m.navy,u,v-.113,y+1.77,1.01,.069,.074);
          b(m.navy,u,v-.118,y+.21,.043,2.09,.068);
          for(const s of [-1,1])b(m.navy,u+s*.626,v-.145,y+.21,.284,1.58,.23);
          if(y>7||j===0||j===3){
            b(m.white,u,v-.37,y-.055,1.36,.093,.77);
            bed(u,v-.51,y+.025,1.22,.19,.46);
          }
        }
      }
      b(m.white,c,v-.13,3.36,3.12,1.12,.24);
      b(m.navy,c,v-.25,3.42,3.02,.997,.10);
      mark('UNCLE Z',c,v-.301,3.84,.383);
      mark('KOPITIAM',c,v-.301,3.545,.172);
      // Compact blue-trimmed kiosk and off-street parking from #34 photo.
      b(m.cream,k,-17.73,.46,1.79,1.05,1.84);
      b(m.glass,k,-17.73,1.51,1.7,1.17,1.73,'glass');
      b(m.navy,k,-17.73,2.68,1.9,.107,1.95);
      b(m.white,k,-17.73,2.787,2.0,.45,2.03);
      b(m.navy,k,-18.77,2.83,.48,.38,.10);
      mark('Z',k,-18.82,2.879,.281);
      if(ctx.WORLD_ANCHORS){
        const cars=(ctx.WORLD_ANCHORS.parkedVehicles ||= []);
        for(const [u,z,kind,tone] of [[-16.63,-16.68,'car',.104],[-10.76,-15.24,'moto',.22],[-11.7,-15.24,'moto',.35]]){
          const [x,zz]=f.P(u,z);
          cars.push({x,z:zz,y:.46,yaw:f.ry+Math.PI/2,kind,r:tone,g:tone,b:tone+.032});
        }
      }
      return;
    }
    // No corroborated tenant for the six-sided bend. Retain the actual
    // chamfers and give each road-facing bay its own returns and shading.
    const [outline]=ctx.orient([ring]),upper=safeInset(outline,.57);
    // Follow the inner bend rather than a freestanding rectangle in the
    // grass. Keep the five-metre curb cut free at u=18…23. The public
    // walk, the two private approaches and the arcade have distinct owners.
    const west=[[7.83,-24.242],[9.591,-24.031],[14.536,-23.193],[17.998,-22.659]];
    const east=[[22.999,-21.887],[26.282,-21.38],[26.667,-21.299],[27.041,-21.177],
      [33.824,-18.563],[34.325,-18.325],[34.783,-18.014],[36.306,-16.805],
      [36.76,-16.377],[39.15,-13.68],[39.48,-13.22],[39.78,-12.66],[41.213,-9.112],[45,2.32]];
    forecourt([...west,...east,[38.75,2.91],[37.28,4.55],[30,3],[10.3,2],[8.46,-.75],[8.46,-12.1],[7.83,-15.61]],.46,m.paver);
    // Street-level planted cheeks, tapering down behind the public walk.
    const slope=(points,back)=>{
      const q=[];
      for(let i=1;i<points.length;i++){
        const a=points[i-1],b=points[i];
        q.push(...quad(f.P3(...a,.56),f.P3(...b,.56),
          f.P3(...back(b),.461),f.P3(...back(a),.461)));
      }
      put(m.stone,tris(q),'threshold');
    };
    slope(west,([u,v])=>[u,v+1.2]);
    slope(east,([u,v])=>[u-Math.min(1.12,(u-23)*.06),v+Math.max(.39,1.2-(u-31)*.065)]);
    exclude(21,-14.98,24.6,8.81);
    exclude(33.86,-8.6,7.94,11.8);
    // Leave a clear turning strip across the apron. Bays, planter rims
    // and the narrow rest seat sit behind, not across, the driveway.
    stripes([11.34,14.02,16.7],-16.67,4.96);
    for(const u of [12.68,15.36]) b(m.stone,u,-12.21,.46,1.57,.116,.164,'stop');
    if(ctx.WORLD_ANCHORS){
      const [x,z]=f.P(12.68,-14.2);
      (ctx.WORLD_ANCHORS.parkedVehicles ||= []).push({x,z,y:.46,yaw:f.ry+Math.PI/2,kind:'car',r:.17,g:.183,b:.21});
    }
    for(const u of [10.16,15.06,27.14,31.74]) bed(u,u<17?-20.46:u<30?-18.58:-16.81,.46,u<17?3.72:3.04,.48,1.15);
    for(const [u,v] of [[35.22,-13.72],[37.07,-11.96],[38.64,-9.99],[39.34,-7.78],[40.05,-5.63],[40.76,-3.47]])
      bed(u,v,.46,1.77,.46,1.84);
    b(m.teak,32.36,-9.73,.851,2.53,.085,.471,'bench');
    for(const u of [31.51,33.21])b(m.stone,u,-9.73,.46,.17,.39,.424,'bench');
    // Walk around the drop-off instead of walking down its axis.
    forecourt([[23.86,-20.34],[25.56,-20.08],[25.56,-12.36],[23.52,-7.94],
      [21.74,-7.88],[23.86,-12.73]],.483,m.cream);
    items([22.65,-6.62],[24.68,-21.62],[
      {bounds:[-29.14,-26.24,10.64,13.76],y:.46,kinds:['garden']},
      {bounds:[-31.61,-29.71,10.64,13.76],y:.46,kinds:['garden']},
    ]);
    put(m.stone,ext([outline],-.14,.51),'ground');
    put(m.glass,ext([safeInset(outline,1.44)],.51,4.65),'glass');
    put(m.cream,ext([outline],4.65,5.16));
    put(m.glass,ext([upper],5.16,9.68),'glass');
    put(m.cream,ext([outline],9.68,10.04),'roof');
    put(m.iron,ext([safeInset(outline,.14)],10.04,10.12),'roof');
    put(m.stone,hollowParapet(outline,10.04,10.65,0,.235),'roof');
    put(m.cream,hollowParapet(outline,10.65,10.8,0,.31),'roof');
    // Dark inset strips and the short rooftop return seen from above.
    for(const u of [17.38,27.42]){
      b(m.slate,u,4.39,10.111,6.99,.151,1.97,'roof');
      b(m.glass,u,4.39,10.26,6.69,.056,1.69,'roof');
      for(const d of [-1.74,0,1.74]) b(m.metal,u+d,4.39,10.303,.089,.056,1.79,'roof');
    }
    for(const e of edges(outline,3.5)){
      const street=e.n[0]*f.v[0]+e.n[1]*f.v[1]<-.25;
      const n=Math.max(2,Math.round(e.l/(street?3.6:5.4)));
      if(street&&e.l>13){
        // A framed door in the inner glazing line. Keep the outer arcade
        // and vehicle approach at u=18…22 unobstructed.
        const mid=e.l*.5;
        put(m.iron,box(e.fr,mid,1.386,.51,2.65,3.19,.14),'entrance');
        for(const sd of [-1,1]){
          put(m.glass,box(e.fr,mid+sd*.606,1.304,.56,1.15,2.93,.065),'glass');
          put(m.metal,box(e.fr,mid+sd*.126,1.237,1.48,.05,.54,.109),'entrance');
        }
        put(m.teak,box(e.fr,mid,.78,3.69,3.32,.15,1.38));
      }
      for(let i=0;i<n;i++){
        const u=(i+.5)*e.l/n;
        // Four bays placed the middle pier 49 cm inside the door opening.
        const pier=i*e.l/n+.49;
        if(!street || e.l<=13 || Math.abs(pier-e.l*.5)>1.48)
          put(m.stone,box(e.fr,pier,.55,.51,.32,4.14,.62));
        put(m.metal,box(e.fr,u,.46,5.16,.136,4.52,.51));
        if(street)put(m.teak,box(e.fr,u,.31,8.33,e.l/n-.12,.15,.88));
      }
    }

  }));
  submitScbdPlanting(ctx,'senopati-braud-fronts',rows);
}
