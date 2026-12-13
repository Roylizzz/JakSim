import * as THREE from 'three';
import { clipAxis } from '../ground-lattice.js';
import { PLINTH_EMBED_Y, strutBetween } from '../arch/tectonic-kernel.js';
import { put3DText } from './text-3d.js';

/* See docs/research/scbd-east-frontages.md. Only the store and guesthouse
 * have individual identity evidence. The lanes and dimensions come from
 * the atlas; house roof/porch choices are typological interpretations. */
export function createEastFrontages(ctx, materials) {
  const { LMK } = ctx;
  const { edges, frame, box, ext, tris, hollowParapet, safeInset } = ctx.LK;
  const { cream, silver, panel, blue, roof, stone, black, timber, terracotta,
    glass, shopGlass, channel, amber, yellow } = materials;
  return function build(id, { fid, ring }, top) {
    const put = (mat, geo) => LMK.put(mat, geo, fid);
    const part = (mat, f, ...dims) => put(mat, box(f, ...dims));
    const floor = (mat, rg, y, high) => put(mat, ext([rg], y, high));
    const bar = (mat, f, a, b, width, depth) => put(mat,
      strutBetween(f.P3(...a), f.P3(...b), width, depth));
    const series = (n, fn) => { for (let i = 0; i < n; ++i) fn(i); };
    const face = (rg, nx, nz) => {
      const e = edges(rg).filter(e => e.n[0]*nx + e.n[1]*nz > .90)
        .sort((a,b)=>b.l-a.l)[0];
      return { ...frame(...e.fr.P(e.l/2,0),e.fr.a+Math.PI), w:e.l };
    };
    const upright = (mat,f,uv,v,depth) => put(mat, new THREE.ExtrudeGeometry(
      new THREE.Shape(uv.map(([u,y])=>new THREE.Vector2(u,y))),
      { depth, bevelEnabled:false }).translate(0,0,v).rotateY(f.ry).translate(f.cx,0,f.cz));
    const colonnade = (f, mat, n, y, high, v, depth, width) => {
      series(n+1,i=>part(mat,f,(i/n-.5)*(f.w-.53),v,y,width,high-y,depth));
    };
    const gate = (f, u, v, width, high) => {
      for (const y of [.31, high-.35, high-.09]) part(black,f,u,v,y,width,.095,.14);
      const n=Math.ceil(width/.32);
      series(n+1,i=>part(black,f,u+(i/n-.5)*width,v,.17,.069,high-.18,.099));
    };
    const glassDoors = (f,u,v,y,w,h) => {
      part(black,f,u,v-.15,y,w+.17,h+.12,.34);
      part(glass,f,u,v+.045,y,w,h,.085);
      for(const s of [-1,1]) part(silver,f,u+.12*s,v+.12,y+.72,.055,.85,.09);
    };

    if (id === 'w121870254') {
      // Store, office return and stock wing use the actual stepped boundary.
      // The previous pair of floating rectangles left daylight through the
      // roof and a ticket island was centered on service way w457859773.
      const nose=face(ring,0,-1), east=face(ring,1,0);
      const plinth=clipAxis(ring,0,-1837.05,1);
      floor(stone,plinth,PLINTH_EMBED_Y,.24);
      floor(shopGlass,safeInset(plinth,.74),.24,4.54);
      floor(panel,safeInset(clipAxis(plinth,0,-1822.0,1),.05),4.40,12.95);
      floor(silver,plinth,12.86,13.18);
      put(cream,hollowParapet(plinth,13.15,13.70,0,.35));
      for(const e of edges(plinth,10)) {
        const f = frame(...e.fr.P(e.l/2,0),e.fr.a+Math.PI);
        colonnade({...f,w:e.l},cream,Math.ceil(e.l/6.3),.20,4.47,-.24,.97,.39);
      }

      // Two offset blue planes, the main box set forward of its pale west
      // return. No generic full-width Electronic City decals on each wall.
      const width=nose.w-.16;
      part(blue,nose,0,-.01,4.43,width,8.46,.31);
      const n=Math.floor(width/4);
      series(n-1,i=>part(blue,nose,-width/2+(i+1)*width/n,.177,4.44,.065,8.44,.085));
      for(const y of [7.12,9.98]) part(blue,nose,0,.154,y,width,.045,.059);
      part(cream,nose,0,.16,4.23,width+.32,.31,.65);
      part(cream,nose,0,.17,12.86,width+.19,.51,.49);
      part(blue,east,0,-.04,4.45,east.w-.17,8.51,.34);
      // Perforated display niche at the opposite end of the branded fascia.
      const niche=-.285*width;
      part(cream,nose,niche,.28,5.52,16.46,6.45,.37);
      part(black,nose,niche,.48,5.83,15.87,5.83,.19);
      series(15,i=>part(silver,nose,niche+(i-7)*1.025,.64,5.81,.11,5.86,.18));
      series(5,i=>part(panel,nose,niche,.63,6.19+i*1.21,15.7,.16,.24));

      // Owner mark: two lines of italic lowercase channels and three
      // tapered, physically extruded arcs on a common panel.
      const center=width*.292;
      for (const [label,y,h] of [['electronic',7.45,2.24],['city',5.43,2.07]]) {
        const [x,z]=nose.P(center,.231);
        put3DText(LMK,channel,label,x,y,z,...nose.v,h,.24,fid,.047,.135,{italic:.105});
      }
      series(3,k=>{
        const row=Array.from({length:19},(_,i)=>{
          const s=i/9-1;
          return [center+(5.87-k*.37)*s,12.27-.53*k-1.74*s*s];
        });
        const lower=row.map(([x,y],i)=>[x,y-.086-.19*Math.sin(i/18*Math.PI)]);
        upright(channel,nose,[...row,...lower.reverse()],.14,.30);
      });
      // Sheltered glazed door facing the internal circulation drive, clear
      // of the bend. The cantilever is held by a folded return, no road post.
      glassDoors(nose,.36,-.60,.24,6.2,3.48);
      part(cream,nose,.36,.41,3.86,13.45,.53,2.10);
      part(amber,nose,.36,.96,3.81,11.97,.055,.082);
      part(stone,nose,.36,.12,PLINTH_EMBED_Y,9.07,.345,1.2);
      series(6,i=>part(silver,nose,-5.15+i*2.20,.31,3.62,.15,.24,1.82));

      // West office wing; actual short setback on the north return and
      // ribbon windows. Both levels are recessed behind concrete brows.
      const side=clipAxis(plinth,0,-1821.7,-1);
      const end=face(side,0,-1), flank=face(side,-1,0);
      floor(glass,safeInset(side,.10),4.40,14.61);
      // The two open strips lie 53 cm behind the brows.
      for(const f of [end,flank]) {
        for(const y of [5.12,9.34]){
          part(glass,f,0,.04,y,f.w-.50,2.18,.14);
          const spans=Math.ceil(f.w/2.75);
          series(spans,i=>part(silver,f,(i/spans-.5)*(f.w-.54),.13,y,.078,2.2,.18));
        }
        for(const [y,h] of [[4.27,.94],[7.21,2.22],[11.42,2.08]])
          part(panel,f,0,.11,y,f.w+.29,h,1.07);
      }
      floor(panel,side,13.45,14.84);
      put(cream,hollowParapet(side,14.80,top,0,.32));
      // Narrow standing seams end in the main roof field. The recessed
      // strip between volumes is continuous, with no daylight to grade.
      series(16,i=>part(panel,nose,-32.78+i*4.25,-34,13.17,.105,.098,61.48));
      // Service return with inset metal shutters on the eastern side.
      for(const u of [-18,-12.70,15.74]) {
        part(black,east,u,-.22,.21,4.33,3.98,.81);
        series(7,k=>part(roof,east,u,.17,.49+k*.45,3.92,.39,.075));
      }
      return;
    }

    // The local import sometimes extends into the sum of the filleted lane
    // and its curb. Trim only the display shell, never the input polygon.
    if (id === 'w528667369') {
      const site=clipAxis(ring,0,-1838.51,1), f=face(site,-1,0);
      const body=clipAxis(site,0,-1837.71,1);
      floor(stone,site,PLINTH_EMBED_Y,.215);
      // Open carport under the two bedroom levels. The gate has its own
      // recess, no guessed hotel pylon or signs across the narrow street.
      floor(cream,clipAxis(body,0,-1832.00,1),.20,3.41);
      for(const u of [-9.32,-2.84,4.22,9.12]) part(cream,f,u,-3.70,.19,.49,3.25,.52);
      gate(f,-2.04,-.31,15.26,2.32);
      part(cream,f,7.37,-.79,.18,4.26,3.27,1.41);
      glassDoors(f,6.85,-.14,.22,2.11,2.44);
      part(cream,f,7.30,-.63,2.75,5.05,.36,1.39);
      floor(cream,body,3.12,3.61);
      floor(glass,safeInset(body,.55),3.56,9.52);
      floor(cream,body,6.34,6.63);
      floor(cream,site,9.38,9.79);

      // The guesthouse's perforated white outer screen. Physical opening
      // between paired diamonds, opaque slate piers and the window behind.
      const pitch=1.50;
      for (const {l,fr,n} of edges(body,5)) {
        const wall=frame(...fr.P(l/2,0),fr.a+Math.PI);
        if(n[0]<-.90) {
          series(13,i=>{
            const u=(i-6)*pitch;
            part(cream,wall,u-.72,-.22,3.54,.126,5.87,.77);
            if([2,3,6,7,10].includes(i)){
              part(stone,wall,u,-.33,3.56,1.26,5.84,.35);
              return;
            }
            for(const y of [4.27,5.64,7.33,8.69]) {
              const pts=[[u-.69,.105,y],[u,.105,y+.69],[u+.69,.105,y],[u,.105,y-.69]];
              series(4,j=>bar(cream,wall,pts[j],pts[(j+1)%4],.105,.094));
              part(cream,wall,u,.11,y-.68,.082,1.38,.10);
            }
          });
          part(cream,wall,9.76,-.21,3.48,.16,5.98,.77);
        } else {
          colonnade({...wall,w:l},cream,Math.round(l/2.8),3.54,9.43,-.30,.74,.94);
          for(const y of [3.58,6.62]) part(cream,wall,0,-.27,y,l-.23,.78,.74);
        }
      }
      const upper=safeInset(site,1.79);
      const slope=[];
      for(let i=0;i<site.length;i++){
        const n=(i+1)%site.length, p=(rg,k,h)=>[rg[k][0],h,rg[k][1]];
        slope.push(p(site,i,9.76),p(site,n,9.76),p(upper,n,top-.21),
          p(site,i,9.76),p(upper,n,top-.21),p(upper,i,top-.21));
      }
      put(roof,tris(slope));
      floor(roof,upper,top-.26,top);
      for(const u of [-5.57,4.38]) {
        part(cream,f,u,-1.59,9.76,4.10,1.76,2.20);
        part(glass,f,u,-.51,9.92,3.75,1.51,.20);
        for(const x of [-1.85,0,1.85]) part(cream,f,u+x,-.40,9.93,.11,1.5,.14);
        part(cream,f,u,-1.53,11.40,4.40,.28,2.52);
      }
      return;
    }

    if (id === 'ov_0e12ec00b3') {
      // The Overture south return opens on w453680652. It is not a
      // free-standing generic tower, and no tenant is inferred from proximity.
      const site=clipAxis(ring,1,4975.45,1), f=face(site,0,1);
      floor(stone,site,PLINTH_EMBED_Y,.21);
      floor(black,safeInset(site,.72),.21,top-1.04);
      floor(roof,site,top-1.14,top-.76);
      put(panel,hollowParapet(site,top-.82,top-.40,0,.22));
      for(const e of edges(site,6)) {
        const side=frame(...e.fr.P(e.l/2,0),e.fr.a+Math.PI);
        colonnade({...side,w:e.l},stone,Math.round(e.l/5.4),.18,top-1.04,-.33,.91,.34);
        part(panel,side,0,-.22,top-1.88,e.l-.05,.80,.70);
      }
      // Separate narrow awnings and loading doors leave the lane mouth clear.
      for(const u of [-10.58,-5.26,5.26,10.58]) {
        part(roof,f,u,-.41,.20,4.46,3.84,.42);
        series(7,i=>part(panel,f,u,-.16,.43+i*.48,4.23,.082,.14));
        part(black,f,u,.15,4.05,4.84,.25,1.63);
        for(const s of [-1,1]) part(yellow,f,u+2.22*s,.27,.18,.13,.78,.17);
      }
      glassDoors(f,0,-.49,.21,2.88,2.85);
      part(timber,f,0,.17,3.28,4.36,.27,1.41);
      part(silver,f,0,-5.69,top-.79,29.92,.34,8.92);
      series(10,i=>part(panel,f,(i-4.5)*2.94,-5.69,top-.46,.13,.12,8.85));
      part(roof,f,-8.61,-5.67,top-.43,10.45,.43,2.96);
      return;
    }

    // Tulodong Bawah: never let a hip, gate or post reach into the blind
    // curve, and preserve the passage to the two landlocked rear homes.
    const [nx,nz,levels,porch,style] = {
      w528667364: [0,-1,1, 1, 'shed'],
      w528667365: [0,-1,1,-1, 'hip'],
      w528667366: [-1,0,2,-1, 'gable'],
      w528667367: [1, 0,2, 1, 'hip'],
      w528667368: [1, 0,2,-1, 'gable'],
      w528667370: [-1,0,1, 1, 'shed'],
      w528667371: [-1,0,1,-1, 'shed'],
      w528667372: [1, 0,1,-1, 'hip'],
      w528667373: [0,-1,1, 1, 'gable'],
      w528667374: [0,-1,1,-1, 'hip'],
    }[id];
    let site=clipAxis(clipAxis(ring,0,-1838.07,1),0,-1803.70,-1);
    if(id==='w528667364'||id==='w528667365') site=clipAxis(site,1,5017.65,1);
    if(id==='w528667371') site=clipAxis(site,0,-1827.32,1);
    if(id==='w528667373') site=clipAxis(site,1,4947.08,1);
    const f=face(site,nx,nz), inward=Math.min(f.w*.145,1.90);
    const axis=nx?0:1, toward=nx||nz, center=axis===0?f.cx:f.cz;
    const body=clipAxis(site,axis,center-inward*toward,-toward);
    const wall=face(body,nx,nz);
    const half=wall.w/2, y=levels===2?5.99:3.12;
    const wallMat=style==='shed'?panel:cream;
    floor(stone,site,PLINTH_EMBED_Y,.19);
    floor(wallMat,body,.18,y);
    // Different room widths are tied to frontage length, not a random seed.
    const door=porch*half*.44;
    glassDoors(wall,door,.01,.20,1.05,2.15);
    const windows=wall.w>10?3:2;
    series(windows,i=>{
      const u=-door+(i-(windows-1)/2)*1.46;
      part(timber,wall,u,.033,.79,1.31,1.64,.11);
      part(glass,wall,u,.11,.89,1.13,1.40,.085);
      part(cream,wall,u,.21,.78,1.46,.13,.44);
    });
    const pw=Math.min(half*.88,4.9);
    part(style==='shed'?silver:timber,wall,door,inward*.44,2.52,pw,.18,inward+.13);
    for(const s of [-1,1]) part(wallMat,wall,door+s*(pw/2-.13),inward-.25,.16,.17,2.41,.19);
    gate(f,-door,-.19,pw,style==='shed'?1.2:1.54);
    for(const s of [-1,1]) part(stone,f,-door+s*pw*.5,-.17,.18,.27,1.63,.29);
    if(levels===2){
      glassDoors(wall,-door,.02,3.20,2.16,2.16);
      part(glass,wall,door,.025,3.89,2.34,1.33,.11);
      part(cream,wall,-door,.62,2.96,pw,.27,1.38);
      for(const dy of [3.33,4.14]) part(black,wall,-door,1.26,dy,pw,.065,.08);
      series(8,i=>part(black,wall,-door+(i/7-.5)*pw,1.26,3.20,.067,1,.073));
      for(const s of [-1,1]) part(black,wall,-door+s*pw*.5,.64,4.14,.08,.07,1.28);
    }
    // Folded hip over the full inset plan, with open gable return on the
    // street-facing porch only. Eave underlayment closes the underside.
    floor(roof,body,y-.16,y+.06);
    if(style==='shed') {
      const lip=face(body,-nx,-nz);
      const lower=body.map(([x,z])=>[x,y+.035,z]);
      const upper=body.map(([x,z])=>{
        const s=Math.hypot((x-wall.cx)*nx,(z-wall.cz)*nz)/Math.max(1,Math.abs((lip.cx-wall.cx)*nx+(lip.cz-wall.cz)*nz));
        return [x,y+.18+Math.min(1,s)*(top-y-.18),z];
      });
      const shell=[];
      for(let i=0;i<4;i++){
        const next=(i+1)%4;
        shell.push(lower[i],lower[next],upper[next],lower[i],upper[next],upper[i]);
      }
      put(panel,tris(shell,true));
      put(roof,tris([upper[0],upper[1],upper[2],upper[0],upper[2],upper[3]]));
      return;
    }
    const apex=body.reduce(([a,b],[x,z])=>[a+x/body.length,b+z/body.length],[0,0]);
    const pitch=top-y;
    const ridge=[apex[0],top,apex[1]];
    const surface=[];
    for(let i=0;i<body.length;i++){
      const a=body[i], b=body[(i+1)%body.length];
      surface.push([a[0],y+.04,a[1]],[b[0],y+.04,b[1]],ridge);
    }
    put(terracotta,tris(surface));
    if(style==='gable'){
      const x0=door-pw*.56,x1=door+pw*.56, h=y+.01;
      upright(cream,wall,[[x0,h],[door,h+pitch*.52],[x1,h]],-.30,inward+.09);
      upright(terracotta,wall,[[x0,h-.08],[door,h+pitch*.52],[x1,h-.08],
        [x1,h+.07],[door,h+pitch*.52+.15],[x0,h+.07]],-.54,inward+.51);
      for(const u of [door-pw*.40,door+pw*.40])
        part(timber,wall,u,inward-.27,levels===2?2.60:2.55,.13,h-(levels===2?2.60:2.55),.13);
    }
  };
}
