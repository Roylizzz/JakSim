import { petojoPlanting } from './petojo-planting.js';
import * as THREE from 'three';
import { tubeBetween } from '../arch/tectonic-kernel.js';
import { parkVehicle } from '../../sim/parked-cars.js';
import { put3DText, measure3DText } from './text-3d.js';

/* Melintang / Enclek IV–IX. VERIFIED: Realta's No. 25A address and pin
   https://realta.co.id/site/contact-us.html ; April 2025 west frontage viewed east
   https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=-6.1723126,106.8166568
   Kelurahan: four floors https://jdih.jakarta.go.id/dokumenPeraturanDirectory/0031/2024PERGUB00317.pdf#page=259
   INFERRED: heights in metres, roof pitches, exact bay spacing,
   association of the low-confidence Overture awning and individual parking positions.
   Plant species, vents, gutters, planter outlines, paving joints and service details
   are scale cues, not surveyed assets. The road module owns the public drain covers.
   OSM rings stay in place. Work in the local front frame: u runs along the street,
   v points INTO the building, not towards the camera or the parcel's nearest street. */

export function melintangFront(edges, ring, road) {
  if (!road || !ring?.length) return null;
  const e = edges(ring, 3).find(e => e.n[0] < -0.96);
  if (!e) return null;
  // The western frontage is on the eastern verge. Measure depth to the actual
  // asphalt at each end; never extend a bounding box into the curved junction.
  function clearance(u) {
    const [x,z] = e.fr.P(u,0);
    let closest = Infinity;
    for (let i=1; i<road.pl.p.length; i++) {
      const [ax,az] = road.pl.p[i-1], [bx,bz] = road.pl.p[i];
      const dx=bx-ax, dz=bz-az;
      const t=Math.min(1,Math.max(0,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz || 1)));
      closest=Math.min(closest, Math.hypot(ax+dx*t-x,az+dz*t-z));
    }
    return closest-road.r.w/2;
  }
  const clear = Math.min(clearance(0),clearance(e.l/2),clearance(e.l));
  return { ...e, clear };
}

export function initMelintangBlock(ctx) {
  const { LMK, box, edges, ext, addDet, matWhiteClean: pale, matAndesite: slate, stoneLM: stone, matTerra: clay } = ctx;
  const { hollowParapet, safeInset, frame } = ctx.LK;
  const road = ctx.ROADS.find(rd => rd.r.id === 'w749501463');
  const solid = (color,key,metalness=0.08) => ctx.archSolidPBR(
    new THREE.MeshStandardMaterial({color,roughness:0.68,metalness}),key,{scale:0.42,wetK:0.18});
  const silver = solid(0x9ca3a6,'melAluminium',0.42);
  const charcoal = solid(0x303637,'melSteel',0.32);
  const cream = solid(0xd9cdb5,'melRender');
  const glass = ctx.archGlassPBR(new THREE.MeshStandardMaterial({color:0x273b42,roughness:0.12,metalness:0.15}),
    'melGlass',{floorH:3.45,bayW:1.65,envBoost:1.05,nightLit:0.5});

  const planting = petojoPlanting(ctx,'petojo-melintang-block');
  function kit({fid,ring}, gardenBed = false) {
    const front = melintangFront(edges,ring,road);
    const put = (mat,g) => LMK.put(mat,g,fid);
    const part = (mat,e,u,v,y,w,h,d) => put(mat,box(e.fr,u,v,y,w,h,d));
    const volume = (mat,y0,y1,d=0) => put(mat,ext([d ? safeInset(ring,d) : ring],y0,y1));
    const cap = (h) => {
      volume(stone,h-0.16,h);
      put(pale,hollowParapet(ring,h,h+0.51,0,0.2));
      put(slate,hollowParapet(ring,h+0.51,h+0.58,0.025,0.25));
    };
    const label = (text,mat,u,v,y,maxW,ch) => {
      const [x,z] = front.fr.P(u,v);
      const fit = Math.min(ch, ch*maxW/measure3DText(text,ch,0.12));
      put3DText(LMK,mat,text,x,y,z,...front.n,fit,0.06,fid,0.12,0.03);
    };
    // Flush to the existing sidewalk/drain cover, not a second strip on the asphalt.
    const apron = (u0,u1,material) => {
      const d = Math.max(0,front.clear-0.85);
      if (!d) return;
      part(material,front,(u0+u1)/2,-d/2,-0.1,u1-u0,0.372,d);
      for (let u=u0+1.6; u<u1; u+=1.6) part(slate,front,u,-d/2,0.27,0.027,0.012,d);
    };
    const bed = (e,u,v,y,w,h,kind='shrubGrass') => planting.shrub(e.fr.P(u,v),y,w,h,kind,
      gardenBed && u>=1 && u<=6.11 && v>=0.79 && v<=2.97);
    const pot = (e,u,v,y,r,h,mat=clay) => {
      const [x,z]=e.fr.P(u,v);
      put(mat,ctx.LK.cyl(x,z,y,r*1.56,r*0.69,r,9));
      put(charcoal,ctx.LK.cyl(x,z,y+r*1.56,r*0.04,r*0.88,r*0.88,9));
      bed(e,u,v,y+r*1.60,r*1.92,h*0.83,h>1.1?'shrubPalm':'shrubBloom');
    };
    const tree = (e,u,v,y,sp,scale) => planting.tree(e.fr.P(u,v),y,sp,scale);
    const pipe = (e,u,v,bottom,top) => {
      const p=(a,z)=>e.fr.P3(u,a,z);
      put(silver,tubeBetween(p(v,bottom),p(v,top),0.083));
      for(const y of [bottom+0.46,top-0.51]) part(slate,e,u,v/2,y,0.21,0.082,0.22-v);
      put(silver,tubeBetween(p(v,bottom),p(v-0.23,bottom-0.19),0.079));
    };
    // Drain grilles recessed into the private threshold. No duplicate public kerb.
    const grate = (e,u,v,y,l) => {
      part(charcoal,e,u,v,y,l,0.026,0.26);
      for(let j=-1;j<=1;j++) part(silver,e,u,v+0.084*j,y+0.022,l,0.018,0.024);
    };
    const bike = (e,u,v,y,angle,colour) => {
      const [x,z]=e.fr.P(u,v);
      parkVehicle(ctx,x,z,e.fr.ry+angle,y,'moto',colour);
    };
    return {front,put,part,volume,cap,label,apron,bed,pot,tree,pipe,grate,bike};
  }

  addDet('w501940769', b => {
    const {front:f, put, part, volume, label, apron, pot, pipe, grate} = kit(b);
    const H = b.r.h;
    volume(slate,-0.15,0.36);
    // Long party walls are NOT reflective curtain walls. Set the doors back
    // inside the original front, with the stepped silver screen in front.
    volume(cream,0.36,H-0.16,0.42);
    volume(stone,H-0.16,H);
    if (!f) return;
    // North-up roof and adjoining wings: https://www.google.com/maps/@-6.172364,106.816833,155m/data=!3m1!1e3
    const roof={fr:frame(...f.fr.P(7.9,0),0)};
    const g=ctx.LK.gable(roof.fr,0,30.6,6.1,H,H+0.84,0.03);
    put(silver,g.roof);
    put(stone,g.ends);
    // Satellite shows the pale service strip, not a people terrace. Pitch
    // the return away from the equipment toward the south rain channel.
    part(pale,roof,15.25,7,H,30.5,0.059,1.8);
    put(pale,ctx.slopedPrism(roof.fr.P(15.25,6.1),roof.fr.P(15.25,7.9),H+0.055,H+0.15,H+0.055,H+0.07,30.5));
    part(ctx.matBpGrn,roof,15.25,7.9,H-0.27,30.5,0.41,0.18);
    for(let i=1;i<25;i++) for(const v of [-6.1,6.1]) {
      const u=1.21*i;
      put(stone,ctx.slopedPrism(roof.fr.P(u,0),roof.fr.P(u,v),H+0.86,H+0.938,H-0.01,H+0.04,0.055));
    }
    // The three small dark service heads are visible from above. Support
    // rails, fan detail, seam spacing and pipe runs are inferred scale cues.
    part(silver,roof,15.25,0,H+0.86,30.5,0.09,0.26);
    part(slate,roof,15.24,7.77,H+0.075,30.42,0.072,0.21);
    part(silver,roof,15.24,7.89,H+0.141,30.42,0.088,0.07);
    for(const u of [3.05,15.25,27.45]) {
      // Side edge is wound towards the west, so the same three abscissae
      // meet its downpipes in reverse order. Nothing crosses the party line.
      put(silver,tubeBetween(roof.fr.P3(u,7.72,H+0.16),roof.fr.P3(u,8.048,H-0.13),0.084));
      part(slate,roof,u,7.67,H+0.11,0.49,0.11,0.34);
    }
    for(const v of [6.66,7.35]) part(charcoal,roof,26.5,v,H+0.105,5.18,0.19,0.13);
    part(silver,roof,26.47,6.34,H+0.137,5.73,0.19,0.22);
    for(const u of [24.8,26.5,28.2]) {
      part(slate,roof,u,7,H+0.295,1.08,0.57,0.88);
      const [x,z]=roof.fr.P(u,7);
      put(charcoal,ctx.LK.cyl(x,z,H+0.86,0.052,0.361,0.361,12));
      put(silver,new THREE.RingGeometry(0.303,0.352,14).rotateX(-Math.PI/2).translate(x,H+0.92,z));
      put(stone,ctx.LK.cyl(x,z,H+0.91,0.046,0.097,0.097,9));
      for(let j=0;j<4;j++) {
        const a=j*Math.PI/2;
        put(silver,tubeBetween([x,H+0.924,z],[x+0.31*Math.cos(a),H+0.924,z+0.31*Math.sin(a)],0.022,5));
      }
      put(silver,tubeBetween(roof.fr.P3(u,6.35,H+0.28),roof.fr.P3(u,6.59,H+0.46),0.073));
      for(const d of [0.43,0.55,0.67]) part(charcoal,roof,u,7.45,H+d,0.81,0.052,0.087);
    }
    const L=f.l;
    for (const e of edges(b.ring,3)) {
      if (e.n[0]<-0.96) continue;
      if (e.n[0]>0.96) {
        // Shallow service face on Enclek IX; no secondary vehicle gate.
        for(const h of [3.02,6.31]) part(silver,e,e.l/2,-0.13,h,e.l-0.48,0.124,0.42);
        pipe(e,0.54,-0.13,0.52,H-0.07);
        for(const u of [2.37,6.96,11.53]) {
          part(charcoal,e,u,0.01,7.91,2.94,0.83,0.16);
          for(let j=0;j<4;j++) part(silver,e,u,-0.09,7.98+j*0.19,2.95,0.052,0.18);
        }
        part(slate,e,e.l/2,0.25,0.36,e.l-0.6,H-0.52,0.38);
        for (const y of [1.65,4.95]) {
          for (let k=0; k<4; k++) {
            const u=e.l*(k+0.5)/4;
            part(glass,e,u,0.04,y,2.13,1.1,0.13);
            part(pale,e,u,0.03,y-0.09,2.36,0.1,0.27);
          }
        }
      } else {
        // Seam along each roof drain, with the vertical leaders on the piers.
        part(slate,e,e.l/2,-0.076,0.31,e.l-0.44,0.56,0.17);
        part(silver,e,e.l/2,-0.083,H-0.24,e.l-0.33,0.16,0.29);
        for(const rate of [0.1,0.5,0.9]) pipe(e,rate*e.l,-0.148,0.52,H-0.13);
        // Keep the long flanks blind. Jointed plinth, sill drip and recessed
        // expansion seams tie the service elevation into the return.
        for(const h of [3.4,6.92]) {
          part(stone,e,e.l/2,0.008,h,e.l-0.27,0.099,0.091);
          part(pale,e,e.l/2,-0.034,h+0.09,e.l-0.27,0.065,0.18);
        }
        for(const rate of [0.1,0.5,0.9]) {
          part(slate,e,rate*e.l,-0.126,H-0.4,0.47,0.16,0.32); // collector seats under flashing
          part(stone,e,rate*e.l,-0.28,0.036,0.56,0.24,0.47);
        }
        // Recessed service bands above opaque walls at neighbour setbacks.
        part(pale,e,e.l/2,0.24,0.36,e.l-0.35,H-0.52,0.42);
        for(let k=0;k<5;k++) {
          const u=(k+0.5)*e.l/5;
          part(stone,e,u,0.02,0.36,0.24,H-0.52,0.16);
        }
      }
    }
    part(glass,f,L/2,0.28,0.33,L-0.6,3.05,0.3);
    for (const u of [0.35,2.6,4.9,7.1,9.3,11.6,L-0.35]) part(charcoal,f,u,0.10,0.33,0.095,3.1,0.22);
    part(slate,f,L/2,0.18,3.4,L-0.35,H-3.57,0.55);
    // Apr 2025, eastward panorama ZqF-5C1E5a_JmajqCFLs8Q. Looking east, north
    // is on the left: horizontal louvres, tall rib, then two R-pattern bands.
    // https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=-6.17242,106.81667&heading=90
    const split=7.14;
    for(let k=0;k<25;k++) part(silver,f,(L+split)/2,-0.15,3.52+k*(H-3.67)/24,L-split,0.15,0.4);
    part(charcoal,f,split,-0.25,3.35,1.42,H-2.72,0.65);
    for(let k=0;k<9;k++) part(silver,f,split-0.59+k*0.148,-0.59,3.36,0.057,H-2.69,0.17);
    part(pale,f,3.58,-0.25,3.37,5.74,H-3.32,0.6);
    for(let k=0;k<5;k++) part(charcoal,f,0.1+k*0.14,-0.23,0.33,0.085,H-0.25,0.62);
    for(const y of [4.42,7.81]) {
      part(cream,f,3.56,-0.552,y,5.53,1.17,0.04);
      for (let i=0;i<2;i++) label('RRRRRRRRRRRR',slate,3.56,-0.59,y+0.09+i*0.49,5.29,0.41);
    }
    part(pale,f,3.55,-0.36,H,5.8,0.19,0.55);
    // Motorcycle canopy joins the separate Overture cover without swallowing
    // its record. The pier and plaque sit on the southern driveway instead.
    const stop = Math.min(L,9.9);
    apron(0.1,stop,stone);
    // Threshold, shallow door reveal and planters sit behind the gate line.
    part(slate,f,3.68,-1.75,0.28,3.81,0.023,3.27);
    part(stone,f,3.68,-1.45,0.297,3.29,0.019,2.61);
    grate(f,3.68,-3.11,0.302,3.62);
    part(silver,f,3.68,-0.27,0.304,3.71,0.086,0.65);
    for(const u of [3.51,3.85]) part(silver,f,u,0.029,1.24,0.058,0.81,0.25);
    pot(f,1.18,-0.9,0.272,0.34,1.37,stone);
    pot(f,0.83,-2.11,0.272,0.25,0.83);
    const canopy = Math.min(f.clear-1.82,2.72);
    const rib = (u,width,mat,y) => put(mat,ctx.slopedPrism(f.fr.P(u,0.14),f.fr.P(u,-canopy),y,y+0.09,y-0.22,y-0.13,width));
    rib((stop+6.16)/2,stop-6.16,charcoal,3.38);
    for(let u=6.26;u<stop-0.1;u+=0.34) rib(u,0.067,slate,3.47);
    part(charcoal,f,(stop+6.16)/2,-canopy,3.01,stop-6.16,0.24,0.16);
    for(const u of [6.22,stop-0.11]) part(charcoal,f,u,-canopy+0.09,0.23,0.11,2.9,0.11);
    for(const h of [0.41,1.36]) part(charcoal,f,(stop+6.16)/2,-canopy,h,stop-6.16,0.06,0.06);
    for(let u=6.34;u<stop;u+=0.22) part(silver,f,u,-canopy,0.44,0.042,0.92,0.042);
    const gate=-Math.min(3.42,f.clear-1);
    part(pale,f,0.74,gate,0.25,1.36,2.17,0.32);
    for(const u of [1.6,5.85]) part(pale,f,u,gate,0.25,0.44,2.44,0.44);
    for(const u of [2.77,4.69]) {
      part(charcoal,f,u,gate,0.31,1.88,1.84,0.1);
      for(let j=-6;j<=6;j++) part(slate,f,u+j*0.14,gate-0.08,0.35,0.05,1.76,0.09);
    }
    const [px,pz]=f.fr.P(0.82,gate-0.18);
    put(charcoal,new THREE.SphereGeometry(1,16,8).scale(0.057,0.26,0.48).translate(px,1.64,pz));
    label('25A',pale,0.82,gate-0.24,1.52,0.72,0.25);
    for (const u of [6.83,7.75,8.81]) {
      const [x,z] = f.fr.P(u,-1.34);
      parkVehicle(ctx,x,z,0,0.272,'moto',[0.16,0.18,0.21]);
    }
  });

  addDet('ov_404d2dfc55', b => {
    // Retain the mapped covered area, but leave its underside open rather than
    // letting the residential generator grow a freestanding shop at the curb.
    const {part,volume,bike}=kit(b);
    volume(stone,-0.12,0.272);
    volume(charcoal,3.07,3.22);
    const e=edges(b.ring,1).find(side=>side.n[0]<-0.96);
    if(e && e.l>5.9) {
      // Open front with a 1.7m access gap at its north end.
      for(let i=0;i<10;i++) part(slate,e,0.26+i*0.64,1.5,3.213,0.075,0.064,2.94);
      for(let i=0;i<4;i++) {
        part(pale,e,0.39+i*1.02,1.58,0.27,0.044,0.02,2.17);
        bike(e,0.87+i*1.02,1.55,0.272,-Math.PI/2+0.11,[0.19+i*0.08,0.18,0.16]);
      }
    }
    for(const e of edges(b.ring,1)) {
      part(silver,e,e.l/2,0.05,2.92,e.l,0.17,0.14);
      part(charcoal,e,0.12,0.12,0.27,0.12,2.82,0.12);
    }
  });

  // Jl. Enclek IX, looking west, April 2025: pale plaster and brown window
  // hoods, two-column east porch, three steps, paved margin and drain covers.
  // https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=-6.1719167,106.8169722
  addDet('w484269173', b => {
    const {front:f,put,part,volume,cap,apron,pot,tree,grate,bed,bike,pipe} = kit(b);
    const H=b.r.h, level=H/4;
    const umber=solid(0x80543c,'melUmber');
    volume(stone,-0.16,0.71);
    const sides = edges(b.ring,3);
    const east=sides.find(e=>e.n[0]>0.96);
    // Cut the front recess out of the ground storey, instead of placing a
    // door on the solid plaster. The same inset defines the return jambs.
    const lobby=safeInset(b.ring,0.09);
    const face=edges(lobby,3).find(e=>e.n[0]>0.96);
    const entry=lobby.flatMap(p=>{
      if(!face || p!==face.a) return [p];
      const l=face.l/2-1.65, r=face.l/2+1.65;
      return [p,face.fr.P(l,0),face.fr.P(l,1.54),face.fr.P(r,1.54),face.fr.P(r,0)];
    });
    put(cream,ext([entry],0.71,3.77));
    volume(cream,3.77,H-0.16,0.09);
    cap(H);
    for(const e of sides) {
      const bays = e.l > 18 ? 5 : 3;
      for(let floor=0;floor<4;floor++) {
        const y=floor*level+1.05;
        for(let j=0;j<bays;j++) {
          if(!floor && e.n[0]>0.9 && j===1) continue;
          const u=e.l*(j+0.5)/bays;
          part(umber,e,u,0.034,y,2.42,1.92,0.15);
          part(glass,e,u,-0.054,y+0.11,2.16,1.67,0.052);
          for(const du of [-0.37,0.37]) part(pale,e,u+du,-0.092,y+0.11,0.06,1.67,0.065);
          part(umber,e,u,-0.31,y+1.92,2.66,0.14,0.82);
          part(stone,e,u,-0.11,y-0.055,2.57,0.09,0.39);
        }
      }
    }
    if(east) {
      const u=east.l/2;
      part(stone,east,u,-1.88,-0.12,east.l-0.26,0.39,3.76);
      for(let i=0;i<18;i++) part(silver,east,(i+0.5)*east.l/18,-3.37,0.268,east.l/18-0.04,0.032,0.63);
      part(umber,east,u,1.49,0.707,3.27,3.06,0.23);
      part(glass,east,u,1.34,0.715,2.89,2.72,0.089);
      part(stone,east,u,0.63,0.701,3.29,0.024,1.31);
      for(const d of [-1.49,0,1.49]) part(charcoal,east,u+d,1.27,0.72,0.083,2.73,0.073);
      for(const d of [-0.14,0.14]) part(silver,east,u+d,1.18,1.51,0.046,0.71,0.13);
      part(charcoal,east,u,1.26,3.05,2.94,0.082,0.12);
      part(pale,east,u,-1,0.25,4.85,0.47,2);
      for(let i=0;i<3;i++) part(pale,east,u,-2.16-0.32*i,0.25,4.8,0.34-0.11*i,0.32);
      part(umber,east,u,-1.18,3.76,5.05,0.52,2.56);
      for(const d of [-1,1]) {
        part(umber,east,u+2.12*d,-1.78,0.72,0.42,3.05,0.42);
        const side=u+d*4.73;
        part(glass,east,side,-1.14,3.22,4.35,0.11,2.39);
        part(charcoal,east,side,-2.31,3.12,4.35,0.12,0.08);
        for(const du of [-1.95,-0.66,0.66,1.95]) part(silver,east,side+du,-1.16,3.29,0.064,0.075,2.29);
        for(const du of [-1.97,1.97]) put(charcoal,tubeBetween(east.fr.P3(side+du,-2.31,2.68),east.fr.P3(side+du,-1.87,3.14),0.042));
        for(const du of [-1.97,1.97]) part(charcoal,east,side+du,-2.31,0.25,0.085,2.9,0.085);
      }
    }
    if(east) {
      // Service roof only. The parapet remains opaque: low falls and flashing
      // read as water management, not a public roof deck or invented amenity.
      const u=east.l/2;
      const rim=0.49, run=21.12, halfSpan=u-rim;
      for(const d of [-1,1]) {
        const mid=run/2+0.43;
        put(stone,ctx.slopedPrism(east.fr.P(u,mid),east.fr.P(u+d*halfSpan,mid),H-0.026,H+0.222,H-0.026,H+0.039,run));
        for(let i=0;i<6;i++) {
          const v=1.02+i*3.84;
          put(silver,ctx.slopedPrism(east.fr.P(u,v),east.fr.P(u+d*halfSpan,v),H+0.201,H+0.246,H+0.02,H+0.063,0.086));
        }
        part(slate,east,u+d*(halfSpan+0.068),mid,H,0.19,0.067,run);
        for(const v of [0.62,21.34]) {
          part(charcoal,east,u+d*halfSpan,v,H+0.051,0.37,0.084,0.48);
          put(silver,tubeBetween(east.fr.P3(u+d*halfSpan,v,H+0.117),east.fr.P3(u+d*(u+0.14),v,H+0.117),0.071));
        }
      }
      part(pale,east,u,10.97,H+0.218,0.22,0.07,run);
      for(const u of [0.74,east.l-0.74]) pot(east,u,-1.09,0.27,0.32,1.26);
      for(const d of [-1,1]) {
        const v=east.l/2+d*2.32;
        put(silver,tubeBetween(east.fr.P3(v,-1.74,1.56),east.fr.P3(v,-2.89,1.14),0.046));
        part(silver,east,v,-2.86,0.35,0.065,0.79,0.065);
      }
    }
    // Melintang forecourt and the open corner above Enclek VIII. Two offset
    // planted islands rather than the old full-width white slab. Preserve a
    // continuous approach from the west and a southern path toward the portico.
    if(f && f.clear>7.8) {
      apron(0.4,f.l-0.4,stone);
      const d=f.clear-1.76;
      part(slate,f,7.2,-d/2,0.274,5.12,0.025,d);
      part(stone,f,7.2,-d/2,0.297,4.75,0.016,d-0.09);
      grate(f,7.2,-d+0.32,0.317,4.69);
      for(const [u,v,w,t] of [[2.11,-d+1.9,2.86,3.27],[11.89,-2.12,2.91,3.29]]) {
        part(umber,f,u,v,0.267,w,0.31,t);
        part(slate,f,u,v,0.56,w-0.25,0.07,t-0.25);
        if (u<7) tree(f,u,v,0.63,'ketapang_tier',0.56);
        else tree(f,u,v,0.63,'glodokan',0.51);
        for(const m of [-1,1]) bed(f,u+0.7*m,v-0.69,0.63,0.68,0.79);
      }
      for(const u of [1.69,2.76,3.84]) {
        bike(f,u,-1.74,0.272,-1.62,[0.16,0.23,0.32]);
        part(pale,f,u-0.52,-1.77,0.277,0.053,0.017,2.42);
      }
      pot(f,4.26,-3.81,0.27,0.37,1.48,stone);
      pot(f,9.96,-0.86,0.27,0.37,1.48,stone);
    }
    for(const e of sides) {
      if(Math.abs(e.n[1])<0.98) continue;
      for(const u of [0.54,e.l-0.54]) pipe(e,u,-0.19,0.53,H+0.23);
      part(slate,e,e.l/2,-0.24,H-0.21,e.l-0.4,0.17,0.56);
      // Ground returns and planting stop short of the through corner.
      part(stone,e,e.l/2,-0.72,-0.07,e.l-0.28,0.34,1.44);
      for(const u of [2.18,6.43,15.37,19.74]) bed(e,u,-0.64,0.27,0.53,0.70,'shrubPucuk');
    }
  });

  // The user's cursor is on this separate terracotta roof, not on No. 25A.
  // North-up imagery shows a narrow darker east wing beside the tile hip.
  addDet('w501940768', b => {
    const {front:f,put,part,volume,apron,pot,bike,pipe}=kit(b);
    const H=b.r.h;
    volume(stone,-0.12,0.44);
    volume(cream,0.44,H-0.21,0.17);
    volume(pale,H-0.21,H);
    if (!f) return;
    const local={fr:frame(...f.fr.P(0,0),0)};
    put(clay,ctx.LK.hip(local.fr,-0.25,12,-f.l-0.25,0.25,H,H+2.63));
    put(charcoal,ctx.LK.hip(local.fr,12,14.61,-f.l-0.04,0.18,H,H+0.53));
    // Street View Apr 2025: compact one-storey shop, white gate, hedge and
    // shallow corrugated lean-to, not a second office. No tenant assertion.
    // https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=-6.1724929,106.8166572&heading=90
    for(const u of [1.8,5.5,9.2]) {
      part(stone,local,u,-0.13,0.81,2.44,1.63,0.21);
      part(glass,local,u,-0.01,0.91,2.23,1.42,0.12);
      part(pale,local,u,0.08,0.91,0.09,1.42,0.09);
    }
    part(stone,local,5.5,0.37,2.76,11.12,0.15,1.1);
    put(stone,ctx.slopedPrism(local.fr.P(6,0),local.fr.P(6,1.16),-0.1,0.44,-0.1,0.27,11.86));
    apron(0.3,f.l-0.2,stone);
    const verge = Math.min(4.65,f.clear-1.26);
    for (const u of [2,5.76,9.5]) {
      part(slate,f,u,0.08,0.42,3.38,2.61,0.26);
      part(glass,f,u,-0.06,0.48,3.14,2.38,0.09);
    }
    const patina=solid(0x995b45,'melOxide');
    for(let i=0;i<11;i++) {
      const u=0.6+i*1.02;
      put(i>7?pale:[0,3,4,7].includes(i)?patina:silver,ctx.slopedPrism(f.fr.P(u,0),f.fr.P(u,-verge),3.19,3.29,2.57,2.67,1.02));
      put(stone,ctx.slopedPrism(f.fr.P(u,0),f.fr.P(u,-verge),3.28,3.34,2.66,2.72,0.04));
    }
    for(const u of [0.34,4.3,7.85,11.05]) part(ctx.matBpGrn,f,u,-verge+0.12,0.23,0.12,2.42,0.12);
    part(pale,f,4,-verge,0.24,7.58,0.83,0.24);
    part(stone,f,4,-verge,1.07,7.68,0.11,0.32);
    for(let j=0;j<9;j++) {
      const [x,z]=f.fr.P(0.72+j*0.81,-verge+0.12);
      planting.shrub([x,z],1.18,0.81,0.65+0.1*(j%3),'shrub');
    }
    for(const u of [8.69,10.22]) {
      for(const h of [0.33,1.14,1.97]) part(pale,f,u,-verge,h,1.5,0.09,0.09);
      for(let j=-3;j<=3;j++) part(pale,f,u+j*0.22,-verge,0.33,0.048,1.68,0.056);
    }
    part(ctx.spbuBlu,f,9.45,-verge,2.13,2.78,0.41,0.06);
    part(pale,f,9.45,-verge-0.04,2.14,2.71,0.09,0.05);
    // Gate diamonds, plants on the inside of the hedge, shaded motorcycle.
    for(const u of [8.69,10.22]) for(const sign of [-1,1]) {
      const a=f.fr.P3(u+sign*0.69,-verge-0.04,1.14);
      for(const h of [0.41,1.94]) put(pale,tubeBetween(a,f.fr.P3(u,-verge-0.04,h),0.035));
    }
    pot(f,0.97,-3.49,0.272,0.33,1.04);
    pot(f,6.79,-3.86,0.272,0.27,0.72,stone);
    bike(f,5.85,-1.68,0.272,-1.39,[0.19,0.32,0.42]);
    part(slate,f,5.67,-verge,2.54,11.18,0.15,0.18);
    pipe(local,11.3,-0.13,0.56,H);
    part(charcoal,local,12.9,0.04,0.38,1.29,2.32,0.18);
    for(let i=0;i<8;i++) part(silver,local,12.9,0.15,1.48+i*0.12,1.17,0.046,0.08);
    for(const u of [1.05,7.38]) pot(local,u,0.63,0.33,0.25,0.99);
    // Rounded ridge tiles follow the four planes rather than lying flat on them.
    for(const u of [-0.25,12]) for(const v of [-f.l-0.25,0.25]) {
      put(patina,tubeBetween(local.fr.P3(u,v,H),local.fr.P3(u<0?5.75:6,-f.l/2,H+2.63),0.11));
    }
  });

  addDet('w501940771', b => {
    const {front:f,put,part,volume,apron,pot,grate,bike}=kit(b);
    const H=b.r.h;
    volume(stone,-0.1,0.39);
    volume(cream,0.39,H-0.22,0.16);
    volume(stone,H-0.22,H);
    if (!f) return;
    // Paired shallow dark roofs, separated from the long silver ridge next door.
    for(const v of [4.06,12.18]) {
      const fr=frame(...f.fr.P(0,v),f.fr.a);
      const g=ctx.LK.gable(fr,0.28,f.l-0.47,4.06,H,H+0.88,0);
      put(charcoal,g.roof);
      put(cream,g.ends);
    }
    for(const e of edges(b.ring,3)) {
      if(Math.abs(e.n[0])<0.9) continue;
      for(let i=0;i<4;i++) {
        const width=e.l/4, u=(i+0.5)*width;
        for(const y of [1.06,4.38,7.63]) {
          part(slate,e,u,0.12,y,width-1,1.95,0.19);
          part(glass,e,u,0,y+0.13,width-1.3,1.66,0.07);
          for(const d of [-0.16,0.16]) part(cream,e,u+d*width,-0.04,y,0.12,1.94,0.13);
          part(cream,e,u,-0.13,y+1.91,width-0.58,0.2,0.66);
        }
      }
      part(pale,e,e.l/2,-0.12,3.68,e.l-0.1,0.26,0.63);
    }
    // Fit all nine blades below each projecting hood instead of passing through its top.
    for(const sill of [4.29,7.58]) for(let i=0;i<9;i++) {
      part(silver,f,6.35,-0.22,sill+i*0.22,11.7,0.13,0.32);
    }
    apron(1.25,f.l-0.48,stone);
    part(charcoal,f,8.84,0,0.32,3.87,3.02,0.23);
    part(glass,f,8.84,-0.14,0.32,3.44,2.83,0.11);
    part(stone,f,8.84,-1.11,3.42,5.42,0.24,2.57);
    // Apr 2025 north-end kiosk: open serving face and small corrugated awning.
    // https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=-6.1721799,106.8166532&heading=90
    // Model the use, not a claim about the current operator.
    const u=f.l-3.49;
    const oxide=solid(0x935543,'melRust');
    part(oxide,f,u,-1.11,0.27,3.62,0.85,0.79);
    part(pale,f,u,-1.12,1.12,3.81,0.098,0.96);
    part(glass,f,u-0.63,-1.11,1.22,2.13,0.62,0.62);
    part(silver,f,u-0.63,-1.11,1.84,2.21,0.075,0.69);
    for(const du of [-1.72,-0.08,1.72]) part(charcoal,f,u+du,-1.45,1.19,0.07,1.41,0.08);
    for(let i=0;i<6;i++) put(i===1||i===5?oxide:stone,ctx.slopedPrism(
      f.fr.P(u+(i-2.5)*0.77,0),f.fr.P(u+(i-2.5)*0.77,-2.58),2.89,2.98,2.29,2.38,0.764));
    part(oxide,f,u,-2.56,2.23,4.62,0.19,0.12);
    for(const du of [-2.19,2.19]) part(charcoal,f,u+du,-2.5,0.272,0.086,2.03,0.086);
    pot(f,u-2.78,-1.28,0.272,0.34,1.21);
    for(const j of [-1,1]) {
      const a=8.84+j*2.35;
      part(silver,f,a,-1.9,0.27,0.16,3.15,0.16);
      pot(f,a,-1.23,0.272,0.32,1.39,slate);
    }
    grate(f,8.84,-2.39,0.275,4.01);
    for(const a of [2.51,3.63,4.8]) {
      bike(f,a,-1.46,0.272,-1.44,[0.35,0.26,0.23]);
      part(pale,f,a-0.54,-1.49,0.274,0.052,0.014,2.23);
    }
    // Ribbed shade on the eave above the bikes, not another mass in the yard.
    for(let i=0;i<7;i++) put(i%3?charcoal:oxide,ctx.slopedPrism(
      f.fr.P(1.89+0.57*i,0),f.fr.P(1.89+0.57*i,-2.7),3.27,3.38,2.73,2.84,0.56));
  });

  // Apr 2025: low white rail, two gates and a pitched garden shelter.
  // https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=-6.1720863,106.8166543&heading=90
  // Keep the existing shell and its ID. The address on the camera isn't proof
  // of the owner. No second registration or replacement building.
  const garden=ctx.getB('w501940773');
  if(garden) {
    const {front:f,part,put,apron,tree,bed,bike}=kit(garden);
    if(f && f.clear>5.4 && f.l>=9) {
      apron(0.08,f.l-0.12,stone);
      const v=-(f.clear-1.78);
      const gates=[[0.32,2.09],[5.87,f.l-0.27]];
      for(const u of gates.flat()) {
        part(pale,f,u,v,0.22,0.35,1.96,0.36);
        part(stone,f,u,v,2.15,0.46,0.12,0.47);
        put(pale,ctx.LK.hip(f.fr,u-0.25,u+0.25,v-0.25,v+0.25,2.27,2.55));
      }
      part(pale,f,3.96,v,0.2,3.7,0.77,0.24);
      for(const [a,z] of [...gates,[2.09,5.87]]) {
        for(const y of [0.91,1.68]) part(pale,f,(a+z)/2,v,y,z-a,0.077,0.089);
        const isGate=a!==2.09;
        if(isGate) part(pale,f,(a+z)/2,v,0.34,z-a,0.54,0.074);
        const n=Math.ceil((z-a)/0.23);
        for(let j=1;j<n;j++) {
          const u=a+j*(z-a)/n;
          part(pale,f,u,v,0.86,0.045,1,0.055);
          put(pale,ctx.LK.cyl(...f.fr.P(u,v),1.86,0.147,0.067,0,4));
        }
      }
      part(slate,f,4.31,v+1.47,0.261,2.9,0.18,2.44);
      for(const a of [3.21,4.26,5.34]) bed(f,a,v+0.81,0.441,0.71,0.98,'shrubPucuk');
      tree(f,4.62,-2.63,0.44,'tabebuya',0.49);
      const timber=ctx.woodLM;
      const g=ctx.LK.gable(frame(...f.fr.P(1.43,0),Math.PI),0.06,3.83,1.33,2.69,3.53,0.075);
      put(timber,g.roof);
      put(cream,g.ends);
      for(const u of [0.25,2.59]) part(timber,f,u,-3.4,0.257,0.16,2.45,0.16);
      bike(f,7.62,-1.68,0.272,-1.64,[0.28,0.24,0.19]);
    }
  }

  // Anonymous paired front and rear volumes; their shared use is inferred. Apr 2025 west:
  // https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=-6.1724929,106.8166572&heading=270
  addDet('w501940795', b => {
    const {put,part,volume,bed,bike}=kit(b,true);
    const coral=solid(0xca8976,'melCoral');
    volume(stone,-0.12,0.42);

    const e=edges(b.ring,3).find(o=>o.n[0]>0.9);
    if(!e) return;
    part(silver,e,9.9,2.84,2.67,5.8,0.12,5.59);
    for(const u of [7.2,12.58]) for(const v of [0.3,5.41]) part(coral,e,u,v,0.42,0.15,2.25,0.15);
    // The front red wall returns around the garden. Open south panel for
    // the covered walk from the gate to the house instead of fencing it shut.
    part(coral,e,7.02,0.14,0.39,0.37,1.68,0.37);
    part(coral,e,12.76,0.14,0.39,0.37,1.68,0.37);
    part(slate,e,9.9,2.84,0.414,4.97,0.03,5.53);
    for(const d of [0.86,2.05,3.24,4.43]) part(cream,e,9.9,d,0.441,4.77,0.019,1.14);
    bike(e,11.74,2.68,0.46,-Math.PI/2,[0.2,0.17,0.13]);
    part(slate,e,3.49,2.57,0.4,6.84,0.14,4.72);
    // This registered ring represents a garden, not a solid house. Use
    // understory rather than forcing a trunk through the footprint solver.
    bed(e,3.61,2.97,0.54,2.24,2.55,'shrubPalm');
    for(const u of [1,2.31,3.51,4.87,6.11]) {
      bed(e,u,1.62,0.54,1.17,1.42,'shrubPucuk');
      bed(e,u,0.79,0.54,0.65,0.74);
    }
    // 24/24A frontages between OSM 795 and 802, looking west, April 2025:
    // https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=-6.17232,106.816655&heading=270
    // No building ID in the extract here. A shallow non-pickable façade and
    // porch study anchored at 795's north end, not a claim about lot depth.
    // Stop if a subsequent extract closes the gap or moves the anchor.
    const neighbour=ctx.getB('w501940802');
    if(neighbour && Math.abs(e.a[0]+1204)<0.4 && Math.abs(e.a[1]+1244)<0.4 &&
        Math.max(...neighbour.ring.map(q=>q[1]))<=e.a[1]-12.9) {
      const side={fr:frame(...e.fr.P(0,0),-Math.PI/2)}; // u north, v east
      const site=kit({...b,fid:-1}), slab=(mat,...args)=>site.part(mat,side,...args);
      slab(stone,6.45,-5.97,-0.11,12.49,0.41,10.04);
      for(const sign of [-1,1]) {
        const u=6.45+sign*3.12, facade=sign<0?cream:slate;
        const gate=6.45+sign*4.22;
        // Observed: plastered returns, recessed balcony, charcoal rail,
        // north shutter and southern shade. The reveal depth, open position
        // and handedness of the sliding panels below are model assumptions.
        // Upper storey assembled around a real void, not glass on a solid wall.
        slab(facade,u,-8.92,0.29,6.22,3.05,4.04);
        slab(facade,u,-8.01,3.34,6.22,0.29,5.86); // continuous floor slab
        slab(facade,u,-10.66,3.63,6.22,3.61,0.56);
        for(const d of [-2.83,2.83]) slab(facade,u+d,-7.8,3.63,0.55,3.61,5.15);
        slab(charcoal,u,-9.45,3.63,5.11,3.31,1.89); // unlit return
        slab(cream,u,-8.88,7.24,6.23,0.22,4.34);
        slab(silver,u,-8.88,7.46,5.92,0.09,4.06);
        slab(sign<0?glass:silver,u,-6.85,0.31,4.62,2.92,0.19);
        for(let j=0;j<10;j++) slab(sign<0?charcoal:slate,u,-6.71,0.46+j*0.28,4.58,0.042,0.09);

        const tile=sign<0?stone:cream;
        slab(tile,u,-6.84,3.63,5.09,0.054,3.36);
        for(const d of [-1.88,-1.26,-0.64,0,0.64,1.26,1.88]) slab(slate,u+d,-6,3.682,0.021,0.009,1.64);
        site.grate(side,u,-5.38,3.684,4.86);
        // The canopy fits between the jambs (5.11 m clear); only the nose spans
        // the full bay beyond their front face at v=-5.225.
        slab(pale,u,-6.145,6.92,5.11,0.32,1.84);
        slab(pale,u,-4.97,6.92,6.22,0.32,0.51);
        slab(facade,u,-6.87,6.13,5.1,0.79,0.42);
        slab(silver,u,-6.9,3.684,5.09,0.027,0.25); // flush threshold
        slab(charcoal,u,-6.9,6.07,5.09,0.1,0.24);
        // Park one leaf behind its partner. The opposite opening stays
        // 1.1m clear and has an uninterrupted landing on both sides.
        for(const d of [-1.89,0.63,1.89]) {
          slab(glass,u+sign*d,-6.96,3.71,1.19,2.36,0.075);
          for(const j of [-0.61,0.61]) slab(charcoal,u+sign*d+j,-6.96,3.71,0.069,2.36,0.14);
        }
        slab(glass,u+sign*0.63,-6.83,3.71,1.18,2.36,0.064);
        slab(silver,u+sign*0.08,-6.78,4.49,0.063,0.72,0.09);
        // Rail turns into the jambs; continuous top rail, toe rail and
        // corner returns, independent of the corrugated porch canopy.
        for(const h of [3.76,4.74]) {
          slab(charcoal,u,-5.18,h,5.18,0.079,0.092);
          for(const d of [-2.54,2.54]) slab(charcoal,u+d,-5.32,h,0.07,0.079,0.33);
        }
        for(let j=-11;j<=11;j++) slab(charcoal,u+j*0.23,-5.18,3.67,0.048,1.1,0.064);
        slab(slate,u,-5.07,3.41,6.2,0.074,0.096);
        // Movement joints are inset from the parapet; drainage stays on
        // the party-wall edges rather than crossing the balcony doors.
        slab(stone,u,-10.95,7.46,6.21,0.22,0.16);
        for(const d of [-3.02,3.02]) slab(facade,u+d,-8.84,7.46,0.12,0.18,4.27);
        const leader=u-sign*2.89;
        for(const d of [-2.8,-1.4,0,1.4,2.8]) slab(stone,u+d,-8.85,7.55,0.057,0.035,3.98);
        slab(slate,u,-6.83,7.53,5.91,0.095,0.15);
        site.put(silver,tubeBetween(side.fr.P3(leader,-6.85,7.57),side.fr.P3(leader,-4.88,7.29),0.078));
        site.put(silver,tubeBetween(side.fr.P3(leader,-4.88,7.29),side.fr.P3(leader,-4.88,0.32),0.073));
        slab(stone,leader,-4.88,0.28,0.33,0.12,0.36);
        if(sign<0) {
          for(let j=0;j<12;j++) site.put(j%4?stone:silver,ctx.slopedPrism(
            side.fr.P(u-2.52+j*0.46,-5.18),side.fr.P(u-2.52+j*0.46,-1.81),3.36,3.47,2.74,2.86,0.46));
          for(const d of [-2.54,2.54]) slab(charcoal,u+d,-1.92,0.3,0.08,2.45,0.08);
        }
        slab(charcoal,gate,-1.19,0.34,3.51,1.86,0.16);
        for(let j=-8;j<=8;j++) slab(slate,gate+j*0.193,-1.08,0.4,0.075,1.75,0.07);
        for(const d of [-1.9,1.9]) slab(stone,gate+d,-1.23,0.3,0.29,2.19,0.33);
        site.grate(side,gate,-1.68,0.302,3.42);
      }
      slab(slate,6.45,-1.23,0.3,4.44,1.68,0.27);
      slab(stone,6.45,-1.23,1.98,4.51,0.11,0.37);
      for(let j=0;j<6;j++) slab(j%3?stone:cream,6.45+Math.sin(j*2)*0.95,-1.08,0.5+j*0.24,1.48,0.089,0.079);
      for(const u of [5.39,7.32]) {
        site.bed(side,u,-2.11,0.30,0.93,1.14,'shrubPucuk');
        site.tree(side,u,-2.48,0.30,'palem',u<6?0.39:0.46);
      }
      site.tree(side,4.57,-16.55,0.08,'ketapang_tier',0.62);
    }
    for(const u of [1.86,5.07]) {
      part(coral,e,u,0.12,0.16,3.22,0.8,0.21);
      for(let i=-6;i<=6;i++) part(charcoal,e,u+i*0.235,0.1,0.95,0.053,0.75,0.054);
      part(charcoal,e,u,0.1,1.55,3.25,0.065,0.08);
    }
  });

  addDet('w501940796', b => {
    const {put,part,volume}=kit(b), H=b.r.h;
    const coral=solid(0xca8976,'melCoralHouse');
    volume(coral,-0.14,H);
    const e=edges(b.ring,3).find(o=>o.n[0]>0.9);
    if(!e) return;
    const g=ctx.LK.gable(frame(...e.fr.P(e.l/2,0),Math.PI),0,15.05,e.l/2,H,H+1.9,0.11);
    put(clay,g.roof);
    put(coral,g.ends);
    const side=edges(b.ring,3).find(o=>o.n[1]<-0.9);
    if(side) {
      part(pale,side,side.l/2,-0.2,3.3,side.l,0.16,0.52);
      part(stone,side,side.l/2,-0.063,0.18,side.l,0.48,0.15);
      for(const u of [2.81,7.81,12.36]) {
        part(pale,side,u,-0.04,1.16,2.13,1.55,0.14);
        part(glass,side,u,-0.14,1.26,1.88,1.32,0.09);
        part(coral,side,u,-0.2,1.25,0.09,1.36,0.09);
        part(clay,side,u,-0.31,2.72,2.37,0.11,0.81);
      }
    }
    for(const u of [1.7,4.43,7.41]) {
      part(pale,e,u,0,0.82,2.42,1.98,0.12);
      part(glass,e,u,-0.08,0.91,2.18,1.76,0.084);
    }
  });
  addDet('w501940793', b => {
    const {part,volume,cap}=kit(b), H=b.r.h;
    volume(cream,-0.12,H-0.16);
    cap(H);
    for(const e of edges(b.ring,3)) for(const y of [1.1,4.37,7.61]) {
      part(glass,e,e.l/2,0,y,e.l-1,1.59,0.11);
      part(ctx.spbuYel,e,e.l/2,-0.04,y+1.59,e.l-0.24,0.17,0.2);
    }
  });

  addDet('w501940791', b => {
    const {part,volume,cap}=kit(b), H=b.r.h;
    const ochre=solid(0xe4ad34,'melOchre');
    volume(stone,-0.12,0.34);
    volume(cream,0.34,H-0.16,0.14);
    cap(H);
    const e=edges(b.ring,3).find(o=>o.n[0]>0.85);
    if(!e) return;
    part(glass,e,e.l/2,0.07,0.34,e.l-0.36,H-0.54,0.19);
    part(ochre,e,e.l/2,-0.35,3.14,e.l-0.22,0.39,0.99);
    // Recessed sliding shop doors and southern canopy return; the close
    // northern corner has no room for freestanding furniture or a parking bay.
    part(charcoal,e,e.l-3.78,-0.15,0.38,3.96,2.66,0.13);
    for(const u of [e.l-4.64,e.l-2.93]) part(glass,e,u,-0.26,0.43,1.59,2.39,0.11);
    part(charcoal,e,e.l-3.73,-0.49,2.96,6.16,0.2,1.06);
    const north=edges(b.ring,3).find(o=>o.n[1]<-0.85);
    if(north) {
      for(const y of [1.28,4.66,7.65]) {
        part(charcoal,north,north.l/2,-0.01,y,north.l-1.46,1.3,0.19);
        part(ochre,north,north.l/2,-0.12,y+1.28,north.l-0.82,0.17,0.44);
      }
      part(ochre,north,0.41,-0.066,0.34,0.61,H-0.24,0.31);
    }
    const w=(e.l-0.32)/16, h=(H-3.66)/7;
    for(let j=0;j<7;j++) for(let i=0;i<16;i++) {
      if((i+j)%2) continue;
      part(ochre,e,0.16+w*(i+0.5),-0.09,3.62+h*j,w,h,0.22);
    }
    for(let i=0;i<=8;i++) part(ochre,e,0.16+i*2*w,-0.12,0.34,0.1,H-0.37,0.29);
  });

  // Street-facing low classroom wing visible south of Enclek IV.
  // Street level: Apr 2025 VTIWwRkicoOvZLVCzV1VCA; plan/roof:
  // https://www.google.com/maps/@-6.17261,106.81683,113m/data=!3m1!1e3
  // The separate named school footprint behind it is not changed here.
  addDet('w501940766', b => {
    const {part,put,volume,bed}=kit(b);
    const e=edges(b.ring,3).filter(e=>e.n[1]<-0.7).sort((a,b)=>b.l-a.l)[0];
    if (!e) return;
    const H=b.r.h, lime=solid(0x88ad45,'melSchoolLime');
    const axial = frame(...e.fr.P(0,0),e.fr.a);
    const across = b.ring.map(([x,z])=>-(x-e.a[0])*e.n[0]-(z-e.a[1])*e.n[1]);
    const depth=Math.max(...across);
    const roof={fr:frame(...axial.P(0,depth/2),e.fr.a)};
    volume(stone,-0.15,0.43);
    volume(lime,0.43,H);
    const g=ctx.LK.gable(roof.fr,-0.18,e.l+0.19,depth/2+0.31,H,H+1.35,0.11);
    put(ctx.tileM,g.roof);
    put(lime,g.ends);
    const run=e.l-1.2, bays=10;
    for(let i=0;i<bays;i++) {
      const u=0.6+(i+0.5)*run/bays, w=run/bays-0.54;
      part(charcoal,e,u,-0.02,1.52,w+0.12,1.57,0.13);
      part(glass,e,u,-0.102,1.61,w,1.39,0.044);
      for(const d of [-0.24,0,0.24]) part(charcoal,e,u+d*w,-0.141,1.6,0.041,1.43,0.052);
      part(pale,e,u,-0.16,1.48,w+0.21,0.079,0.33);
    }
    part(slate,e,e.l/2,-0.255,H-0.19,e.l+0.28,0.105,0.18);
    for(const u of [0.58,e.l-0.53]) part(slate,e,u,-0.11,0.28,0.09,H-0.29,0.114);
    // Narrow inspection strip behind the street wall. Not a second public walk.
    part(stone,e,e.l/2,-0.4,-0.08,e.l-0.55,0.348,0.8);
    for (const [u,l] of [[4.8,2.9],[11.7,3.2],[22.9,4.4]]) {
      part(stone,e,u,-1.15,-0.08,l,0.36,0.70);
      part(charcoal,e,u,-1.15,0.277,l-0.12,0.03,0.57);
      for (let k=-l/2+0.4;k<l/2-0.25;k+=0.7) {
        bed(e,u+k,-1.15,0.31,0.31,0.46+0.15*Math.sin(u+k));
      }
    }
  });
  planting.flush();
}
