import * as THREE from 'three';
import { PLINTH_EMBED_Y, pointInRing } from '../arch/tectonic-kernel.js';
import { put3DText } from './text-3d.js';

/* Lot 24: https://fujitec.id/the-capital-residence/
 * https://www.google.com/maps/@-6.225287,106.811315,186m/data=!3m1!1e3
 * Lot 20: https://setiapgedung.id/2021/01/apartemen-kusuma-candra.html
 * https://www.google.com/maps/@-6.227174,106.81208,174m/data=!3m1!1e3
 * https://cdn.raywhite.co.id/2023/11/01/409425-75123032__1698765059-14162-Landscaping-of-Kusuma-Candra-Apartments-794.jpg
 * Existing atlas contours are the anchors; bay and pool dimensions, materials,
 * planting and the two unnamed service frontages are interpretations, not surveys.
 */
export function createScbdResidential(ctx, m, shrubs) {
  const { box, ext, frame, cyl, edges, safeInset, hollowParapet, polyLimasan } = ctx.LK;
  return function build(id, { fid, ring }, top) {
    const put = (mat, g) => ctx.LMK.put(mat, g, fid);
    const slab = (mat, r, y, h) => put(mat, ext([r], y, h));
    const part = (mat, f, ...args) => put(mat, box(f, ...args));
    const walls = (r, min) => edges(r, min).map(e => {
      const xz = e.fr.P(e.l/2, 0);
      const reverse = pointInRing(...e.fr.P(e.l/2, .12), r);
      return { ...frame(...xz, e.fr.a + (reverse ? Math.PI : 0)), w: e.l };
    });
    const face = (r, dx, dz) => walls(r, 7)
      .filter(f => f.v[0]*dx + f.v[1]*dz > .95).sort((a,b) => b.w-a.w)[0];
    const label = (f, name, reach, y, height) => {
      const [x,z] = f.P(0, reach);
      put3DText(ctx.LMK, m.gold, name, x, y, z, ...f.v, height, .16, fid, .115, .055);
    };
    const planter = (f, u, v, y, width) => {
      part(m.stone, f, u, v, y, width, .49, 1.03);
      part(m.soil, f, u, v, y+.48, width-.18, .08, .86);
      for (let i=0; i<3; i++) {
        const [x,z] = f.P(u+(i-1)*width*.29,v);
        shrubs.push([x,y+.56,z,f.a+i*.8,.82,.72+.09*(i%2),.74,.17,.46,.19,'shrubPucuk']);
      }
    };
    // The continuous jambs go back to the recessed wall. Slabs and rails
    // share one floor datum; the open strip between glass and rail is usable.
    function loggia(f, w, y0, h, floors, mat, u=0) {
      for (const s of [-1,1]) part(mat,f,u+s*(w/2-.18),-.72,y0,.36,h,1.39);
      part(m.metal,f,u,-1.22,y0,.13,h,.15);
      for (let i=0;i<floors;i++) {
        const y=y0+i*h/floors+.32;
        part(m.glass,f,u,-.18,y,w-.62,.94,.125);
        part(m.metal,f,u,-.18,y+.92,w-.56,.105,.17);
      }
    }

    if (id==='w228320888') {
      const entry=walls(ring,7).filter(f=>f.v[0]<-.95).sort((a,b)=>a.cx-b.cx)[0];
      slab(m.stone,ring,PLINTH_EMBED_Y,.31);
      slab(m.dark,safeInset(ring,.94),.31,top-.24);
      for (let i=1;i<=6;i++) slab(i===6?m.roof:m.warm,ring,i*top/6-.59,i*top/6);
      for (const f of walls(ring,6)) {
        const n=Math.ceil(f.w/4.8);
        for (let i=0;i<=n;i++) {
          const u=(i/n-.5)*(f.w-.76);
          if (f.cx === entry.cx && Math.abs(u)<6) continue;
          part(m.warm,f,u,-.38,.31,.52,top-.38,1.24);
        }
      }
      // West court is at grade; the two tower footprints occupy the top deck.
      part(m.stone,entry,0,6.25,PLINTH_EMBED_Y,16.75,.405,12.5);
      for (let i=0;i<8;i++) for(let j=0;j<6;j++) if((i+j)%2===0)
        part(m.panel,entry,(i-3.5)*2,1.12+j*2,.24,1.97,.05,1.97);
      part(m.tint,entry,0,-.39,.3,11.6,5.27,1.06);
      for(const u of [-5.38,-2.26,0,2.26,5.38]) part(m.warm,entry,u,.19,.3,.15,5.19,.19);
      part(m.wood,entry,0,2.5,5.08,12.84,.32,6.42);
      part(m.warm,entry,0,2.5,5.38,13.34,.58,6.62);
      part(m.metal,entry,0,5.79,5.09,11.83,.78,.24);
      label(entry,'THE CAPITAL RESIDENCE',5.91,5.21,.5);
      for(const s of [-1,1]){
        part(m.warm,entry,s*5.8,5.11,.23,.54,4.9,.62);
        planter(entry,s*6.37,9.9,.26,2.8);
      }
      // Match the planting row in scbd-site-kit, not the drive to its north.
      const bed=frame(-1800,4648.1,0);
      part(m.stone,bed,0,0,PLINTH_EMBED_Y,78,1.16,2.4);
      part(m.soil,bed,0,0,1,77.66,.12,2.04);
      return;
    }

    if (id==='w1244589755' || id==='w1244589756') {
      const west=id==='w1244589756', n=west?27:34, base=20, cornice=top-16;
      slab(m.tint,safeInset(ring,1.26),base-.1,cornice);
      for(let i=0;i<n;i++) {
        const y=base+i*(cornice-base)/n;
        slab(m.warm,ring,y,y+.32);
      }
      for(const f of walls(ring,3.8)) {
        if (f.w>=7) loggia(f,f.w-.2,base,cornice-base,n,m.warm);
        else for (const s of [-1,1]) part(m.warm,f,s*(f.w/2-.41),-.66,base,.45,cornice-base,1.37);
      }
      slab(m.warm,ring,cornice-.52,cornice+.25);
      slab(m.roof,safeInset(ring,.5),cornice+.24,cornice+.35);
      // Three Prambanan silhouettes, two on the same OSM outline. The slots
      // around the central cap must be open: a full-width lid hides the steps.
      for(const [x,z] of west?[[-1816,4605.25]]:[[-1779,4595],[-1779,4624]]) {
        const f=frame(x,z,0);
        for(const [d,w] of [[0,17],[4.6,12.6],[9.2,8.4]]) {
          const y=cornice+d, r=w/2, core=w-4.2;
          const border=[[-r,-r],[r,-r],[r,r],[-r,r]].map(p=>f.P(...p));
          part(m.glass,f,0,0,y+.24,core,4.39,core);
          for(const s of [-1,1]) for(const t of [-1,1])
            part(m.warm,f,s*(r-.85),t*(r-.85),y+.18,1.4,4.15,1.4);
          put(m.warm,hollowParapet(border,y+3.77,y+4.73,0,1.27));
          part(m.trim,f,0,0,y+4.38,core+.32,.58,core+.32);
        }
        part(m.warm,f,0,0,top-2.1,3.62,2.1,3.62);
      }
      return;
    }

    if(id==='ov_0339ecc17f') {
      // A 3-storey Overture fallback used to occupy the pool. Stay inside
      // the observed paving, notably clear of the tower at the NW corner.
      const f=face(ring,-.31,-.95);
      const centre=frame(...ctx.centroid(ring),f.a+Math.PI);
      slab(m.stone,safeInset(ring,1.05),PLINTH_EMBED_Y,.34);
      slab(m.cream,safeInset(ring,1.22),.33,.44);
      const lap=[[-10,-7],[-7,-9],[6,-9],[10,-6],[10,0],[4,0],
        [2,2],[2,7],[-1,9],[-8,9],[-10,7]];
      const oval=Array.from({length:24},(_,i)=>{
        const a=i*Math.PI/12;
        return [6.7+3.14*Math.cos(a),5.3+2.57*Math.sin(a)];
      });
      for(const loop of [lap,oval]) {
        const edge=loop.map(p=>centre.P(...p));
        put(m.trim,hollowParapet(edge,.435,.63,0,.4));
        slab(m.water,safeInset(edge,.37),.42,.55);
      }
      for(const u of [-5,-4.21]){
        put(m.metal,cyl(...centre.P(u,-9.15),.43,.42,.05,.05,8));
        part(m.metal,centre,u,-8.78,.81,.095,.09,.84);
        put(m.metal,cyl(...centre.P(u,-8.4),.49,.35,.05,.05,8));
      }
      planter(centre,6.7,9.19,.44,3.34);
      return;
    }

    if (id==='w1244589757' || id==='w1244589758' || id==='w1244589759') {
      const wedge=id==='w1244589757', west=id==='w1244589758';
      const floors=west?24:wedge?18:7;
      const eave=top-(wedge?3.9:4.75), podium=west?6.68:wedge?6.38:5.9;
      const n=floors-2;
      slab(m.stone,ring,PLINTH_EMBED_Y,.34);
      slab(m.brick,safeInset(ring,.46),.34,podium);
      slab(m.tint,safeInset(ring,1.34),podium,eave);
      for(let i=0;i<n;i++) {
        const y=podium+i*(eave-podium)/n;
        slab(m.cream,ring,y,y+.32);
      }
      for(const f of walls(ring,9)){
        const bays=Math.floor(f.w/4), step=(f.w-1.25)/bays;
        // Round-headed arcades set into a heavier rusticated base.
        for(let i=0;i<bays;i++){
          const u=(i-(bays-1)*.5)*step;
          function head(mat,r,depth) {
            const shape=new THREE.Shape();
            shape.moveTo(u-r,.34);
            shape.lineTo(u+r,.34);
            shape.absarc(u,2.98,r,0,Math.PI,false);
            shape.closePath();
            put(mat,new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:4})
              .translate(0,0,-.51).rotateY(f.ry).translate(f.cx,0,f.cz));
          }
          head(m.cream,step*.428,.33);
          head(m.dark,step*.369,.44);
          part(m.wood,f,u,-.06,.34,.1,2.63,.13);
        }
        // Pilasters frame a recessed balcony, not an applied stripe.
        const w=f.w>18?6.38:4.57;
        loggia(f,w,podium,eave-podium,n,m.cream);
        for(const s of [-1,1]) {
          part(m.cream,f,s*(f.w/2-.71),-.8,.34,1.26,eave-.5,1.49);
          part(m.cream,f,s*(f.w*.277),-.76,podium,.65,eave-podium,1.38);
        }
      }
      slab(m.cream,ring,podium-.42,podium);
      slab(m.cream,ring,eave-.57,eave-.25);
      slab(m.wood,ring,eave-.25,eave);
      put(m.tile,polyLimasan(ring,eave,top-eave-.04,0,wedge?4.37:9.38,4));
      if(west) {
        const door=face(ring,-.47,-.88);
        part(m.panel,door,0,1.4,PLINTH_EMBED_Y,16.27,.45,2.96);
        part(m.cream,door,0,1.05,4.91,12.84,.68,3.15);
        part(m.wood,door,0,2.65,4.88,12.26,.79,.24);
        label(door,'KUSUMA CANDRA',2.77,5,.52);
        for(const s of [-1,1]) {
          part(m.stone,door,s*5.72,2.19,.29,.47,4.7,.53);
          planter(door,s*6.78,1.12,.3,2.25);
        }
      } else if(wedge) {
        // Flush circular paving at the junction of the three wings.
        for(const [r,y,mat] of [[3.95,.23,m.stone],[3.53,.255,m.cream],[2.84,.28,m.panel],[1.1,.3,m.stone]])
          put(mat,cyl(-1687,4803.6,PLINTH_EMBED_Y,y-PLINTH_EMBED_Y,r,r,28));
      } else {
        // Parallel to the private lane. Stop short of both the parking
        // stripes at the north end and the driveway turn at the south.
        const f=frame(-1644.5,4806.25,Math.atan2(16.5,9));
        part(m.cream,f,0,0,PLINTH_EMBED_Y,18.8,.64,.47);
        for (const y of [.57,1.58]) part(m.metal,f,0,0,y,18.86,.09,.16);
        for(let i=-25;i<=25;i++) part(m.metal,f,i*.37,0,.45,.075,1.19,.084);
        for(let i=-2;i<=2;i++) {
          part(m.stone,f,i*4.64,0,.43,.48,1.37,.49);
          part(m.cream,f,i*4.64,0,1.77,.56,.17,.58);
        }
      }
      return;
    }

    // Both anonymous lower footprints face narrow streets. No unverified
    // brands, rooftop restaurant, solar array or public sky garden.
    if (id!=='w228320886' && id!=='w528667397') throw new Error('Unexpected residential host '+id);
    const east=id==='w228320886';
    const f=east?face(ring,.55,.83):face(ring,0,-1);
    // Only 0.77 m setback on the east service road: carve the entrance
    // back into the host instead of putting an awning over traffic.
    const shell=east?ring.map(([x,z])=>(x-f.cx)*f.v[0]+(z-f.cz)*f.v[1]>-.6
      ? [x-2.65*f.v[0],z-2.65*f.v[1]] : [x,z]):ring;
    const mouth=east?-2.65:0, cornice=east?top-.6:top-1.68;
    slab(m.stone,ring,PLINTH_EMBED_Y,.3);
    slab(east?m.glass:m.tint,safeInset(shell,.48),.3,cornice);
    for(const side of walls(shell,7)){
      const n=Math.ceil(side.w/(east?3.8:4.25));
      for(let i=0;i<=n;i++)
        part(east?m.panel:m.cream,side,(i/n-.5)*(side.w-.7),-.27,.29,.38,cornice-.3,.63);
    }
    for(const y of (east?[3.65,6.8,cornice-.35]:[3.02,cornice-.35])) slab(m.cream,shell,y,y+.35);
    if(east) {
      put(m.panel,hollowParapet(shell,cornice,top,0,.37));
      const roof=ctx.LK.obbOf(shell);
      part(m.metal,roof,0,0,cornice-.01,6.7,.36,3.1);
      for(let j=-4;j<=4;j++) part(m.roof,roof,j*.71,0,cornice+.31,.32,.16,2.86);
    } else {
      put(m.tile,polyLimasan(shell,cornice,top-cornice-.04,0,4.65,3));
      part(m.stone,f,0,1.37,PLINTH_EMBED_Y,10.88,.415,2.77);
      for(const s of [-1,1]) planter(f,s*3.97,1.84,.26,2.47);
    }
    part(m.wood,f,0,mouth+1,2.91,8.3,.24,2.48);
    part(m.dark,f,0,mouth+2.21,2.87,8.51,.35,.19);
    for(const s of [-1,1]) {
      part(m.metal,f,s*3.81,mouth+1.92,.24,.14,2.71,.14);
      part(m.panel,f,s*.19,mouth-.28,1.08,.12,1.01,.38);
    }
  };
}
