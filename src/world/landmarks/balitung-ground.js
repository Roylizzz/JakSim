import { PLINTH_EMBED_Y } from '../arch/tectonic-kernel.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { BALITUNG_GROUND_CURATION as hosts } from './balitung-ground-plan.js';
import { BALITUNG_GROUND_GATES as landings } from '../streetscape/balitung-verges.js';
import { submitScbdPlanting } from './scbd-planting-batch.js';

// Only this block. Roof families and gate sizes are visual fits, not a survey.
// Gate +v points OUT toward the lane. Use the actual street tangent here;
// house rotations differ by as much as 11 degrees from their pavements.
function tangent(x,z,way) {
  switch (way) {
    case 'w652015785': return Math.atan2(61.5,131);
    case 'w756604723': return z>5352.5 ? Math.atan2(-50.5,-1.5) : Math.atan2(-63.5,-.5);
    case 'w28207717': return Math.atan2(2,-130.5);
    case 'w28207656': return x < -2134 ? 0 : x < -2079 ? Math.atan2(.5,55) : Math.atan2(1,86);
    case 'w651979440': return Math.atan2(-61,-1.5);
  }
}

// In geographic order: I, II, III, Erlangga V and the narrow corner.
// The inset/terrace is an individual fit. Flat parapets on the notched roofs
// avoid a hip running across the notch onto a neighbour's lot.
const finishes = {
  w124080216: ['tile','sand',1.2],
  w124080217: ['dark','stone',.4],
  w124080248: ['flat','cream',1.0],
  w124080201: ['tile','cream',.35],
  w124080250: ['slate','sand',1.24],
  w124080179: ['flat','stone',.28],
  w124080264: ['tile','cream',.32],
  w124080251: ['dark','sand',1.1],
  w124080271: ['slate','cream',.4],
  w1047764668: ['dark','cream',0],
  w124075488: ['tile','sand',.4],
  w124075567: ['flat','cream',1.35],
  w124075575: ['slate','stone',.32],
  w124075571: ['dark','sand',.36],
  w124075562: ['flat','stone',.32],
  w124075538: ['tile','cream',.38],
  w124075563: ['flat','sand',1.1],
  w124080207: ['slate','cream',1.1],
  w124075503: ['dark','sand',.32],
  w124075594: ['tile','cream',.32],
  w124075576: ['dark','stone',1.1],
  w124075500: ['slate','cream',.38],
  w124075484: ['tile','sand',.38],
  w124075590: ['slate','stone',1.1],
  w124075542: ['dark','cream',.34],
  w124075495: ['tile','sand',1.2],
  w529341148: ['flat','cream',1.15],
  w529341152: ['flat','stone',.3],
};

export function buildBalitungGround(ctx, LMK, LK, addDet, m) {
  const { frame, edges, box, ext, safeInset, polyLimasan, hollowParapet, quad, tris } = LK;
  const plants=[];
  for (const [i,id] of Object.keys(hosts).entries()) {
    const [x,z,half,way]=landings[i];
    const gate=frame(x,z,tangent(x,z,way)), drive=half>0, r=Math.abs(half);
    const [roof,wall,terrace]=finishes[id], {st,h}=hosts[id];
    addDet(id, ({ring,fid}) => {
      const put=(mat,g,role)=>LMK.put(mat,g,fid,{owner:id,role});
      const block=(mat,f,u,v,y,w,height,d,role)=>put(mat,box(f,u,v,y,w,height,d),role);
      const slab=(mat,outline,lo,hi,role)=>put(mat,ext([outline],lo,hi),role);
      const face=e=>frame(...e.fr.P(e.l/2,0),e.fr.a+Math.PI);
      const walls=edges(ring,3);
      const front=walls.filter(e=>e.n[0]*gate.v[0]+e.n[1]*gate.v[1]>.88)
        .sort((a,b)=>b.l-a.l)[0];
      const f=face(front), span=front.l/2;
      const across=([px,pz])=>(px-x)*gate.u[0]+(pz-z)*gate.u[1];
      const left=across(front.b),right=across(front.a);
      // Intersection of each path edge with the oblique host line. This is
      // intentionally not the parcel centroid or the default nearest road.
      const door=-(right+left)*span/(right-left);
      const distance=u=>{
        const [px,pz]=f.P(door+u*front.l/(right-left),0);
        return (x-px)*gate.v[0]+(z-pz)*gate.v[1];
      };
      const depth=distance(0), base=drive ? .38 : .46;
      const paving=[gate.P(-r,0),gate.P(-r,-distance(-r)),gate.P(r,-distance(r)),gate.P(r,0)];
      slab(drive?m.concrete:m.paver,paving,PLINTH_EMBED_Y,base,'approach');
      registerParcelExclusion(ctx,...gate.P(0,-depth/2),r+.16,depth/2,gate.a,'balitung-entry');
      block(m.stone,f,door,.29,base,2*r,.58-base,.58,'sill');
      if (drive) {
        // Leave clear wheel tracks either side of a narrow drainage spine.
        block(m.steel,gate,0,-.35,base-.03,r*2-.2,.075,.13,'drain');
        block(m.paver,gate,0,-depth*.52,base-.02,.78,.065,depth-1.85,'spine');
      } else if (depth>4) {
        for(let v=1.2;v<depth-.9;v+=2.1)
          block(m.stone,gate,0,-v,base-.03,r*2-.09,.072,.14,'joint');
      }
      // Short returns either side of the gate do not close over a landing,
      // or over a low outbuilding. The two outbuildings are retained in situ.
      const obstacle=id==='w124080179'||id==='w124075567';
      for(const sign of [-1,1]) {
        const end=(sign>0?right:-left)-.35;
        const start=r+.15, width=end-start, mid=sign*(start+width/2);
        if (width<.58 || depth<2.1) continue;
        const wallY=way==='w756604723'?1.3:.96;
        block(m[wall],gate,mid,-.48,PLINTH_EMBED_Y,width,wallY-PLINTH_EMBED_Y,.25,'boundary');
        block(m.steel,gate,mid,-.48,wallY,width+.05,.095,.31,'coping');
        block(m.stone,gate,sign*start,-.48,PLINTH_EMBED_Y,.25,1.76,.4,'gatepost');
        if (width>2.15) {
          for(const y of [wallY+.22,wallY+.44])
            block(m.wood,gate,mid,-.48,y,width,.11,.11,'screen');
          block(m.stone,gate,sign*end,-.48,PLINTH_EMBED_Y,.19,wallY+.73,.29,'pier');
        }
        if(width<1.32) continue;
        const d=Math.min(obstacle?1.36:4.56,depth-2.38);
        if (d<1.1) continue;
        const bedW=width-.29;
        // L-shaped bed, not a large rectangle of bare soil. Preserve the
        // green centre and an open route around each side of the house.
        const lip=Math.min(1.38,d);
        const planter=(u,v,w,l)=>{
          block(m.stone,gate,u,v,PLINTH_EMBED_Y,w,.65,l,'garden');
          block(m.soil,gate,u,v,.49,w-.22,.078,l-.18,'mulch');
        };
        planter(mid,-.78-lip/2,bedW,lip);
        if (d-lip>1) planter(mid-sign*(bedW/2-.54),-.78-(lip+d)/2,1.08,d-lip);
        // Native shrub requests only. Deep lots keep open ground between
        // the planted lip and the house instead of paved parking by default.
        const count=Math.min(5,Math.floor(bedW/.93));
        for(let j=0;j<count;j++){
          const u=mid+bedW*((j+.5)/count-.5);
          const [px,pz]=gate.P(u,-1.38-.15*(j%2));
          plants.push([px,.568,pz,gate.a+.37*j,.72,.72+.18*(j%3),.74,.18,.38,.15,
            j%3===0?'shrubPucuk':'shrub']);
        }
        for(let v=2.69;v<d+.29 && d-lip>1;v+=1.13) {
          const [px,pz]=gate.P(mid-sign*(bedW/2-.52),-v);
          plants.push([px,.568,pz,gate.a,.86,.72,.81,.21,.41,.16,'shrub']);
        }
      }

      // Retain all footprint kinks. A recessed upper terrace, unlike a balcony
      // stuck on the outside, never floats over the shared boundary.
      const eave=roof==='flat'?h-.43:st===1?3.83:h-1.42;
      const lower=safeInset(ring,.19);
      slab(m.stone,ring,PLINTH_EMBED_Y,.58,'plinth');
      slab(m[wall],lower,.56,3.43,'base');
      if(st===2) {
        const upper=safeInset(ring,.26).map(([px,pz])=>{
          const inset=Math.max(0,terrace+(px-f.cx)*f.v[0]+(pz-f.cz)*f.v[1]);
          return [px-inset*f.v[0],pz-inset*f.v[1]];
        });
        slab(m.cream,ring,3.41,3.58,'belt');
        slab(m[wall],upper,3.56,eave-.12,'upper');
        if(terrace>.9) {
          const w=front.l-1.24;
          block(m.steel,f,0,-.18,4.41,w,.095,.12,'rail');
          block(m[wall],f,0,-.18,3.58,w,.39,.19,'balustrade');
          for(const s of [-1,0,1])
            block(m.steel,f,s*(w/2-.055),-.18,3.94,.095,.5,.1,'baluster');
        }
      } else slab(m[wall],lower,3.42,eave-.12,'lintel');
      const cap=safeInset(ring,.06);
      slab(m.cream,cap,eave-.14,eave,'eave');
      if(roof==='flat') {
        put(m.concrete,hollowParapet(cap,eave-.015,h,0,.16),'parapet');
        slab(m.slate,safeInset(cap,.17),eave-.018,eave+.08,'roof');
      } else {
        put(m[roof],polyLimasan(cap,eave-.02,h-eave-.02,0,span*.82,3),'roof');
      }
      // Batch all glazing and frame faces for a house. Every face points
      // outward, including the narrow side returns along the back lots.
      const panes=[], trim=[];
      function window(g,u,v,y,w,height) {
        const rect=(a,b,c,d,l)=>quad(g.P3(a,l,c),g.P3(b,l,c),g.P3(b,l,d),g.P3(a,l,d));
        const a=u-w/2,b=u+w/2;
        panes.push(...rect(a,b,y,y+height,v+.055));
        trim.push(...rect(a-.1,b+.1,y-.1,y+height+.1,v+.014),
          ...rect(u-.045,u+.045,y,y+height,v+.1));
      }
      const side=door>0?-1:1;
      block(m.wood,f,door,-.13,.58,1.48,2.45,.16,'entry');
      window(f,door,-.04,1.08,.59,1.67);
      window(f,side*span*.6,-.19,1.12,Math.min(2.55,span*.5),1.67);
      if(st===2) {
        for (const sign of [-1,1]) window(f,sign*span*.42,-terrace,4.07,span*.68,1.76);
      }
      for (const e of walls) {
        if(e===front||e.l<5.5) continue;
        const g=face(e), bays=Math.max(1,Math.floor(e.l/5.7));
        for(let k=0;k<bays;k++) {
          const u=e.l*((k+.5)/bays-.5);
          window(g,u,-.19,1.44,1.72,1.15);
          if(st===2) window(g,u,-.26,4.45,1.67,1.21);
        }
      }
      put(m.glass,tris(panes),'glazing');
      put(m.steel,tris(trim),'frames');
      // Carports fit the deep plots only. At the Erlangga corner the
      // setback allows a small rain hood, no garden, parked car or gate.
      const d=drive?Math.min(5.35,depth-1):Math.min(2.15,depth-.67);
      const w=drive?3.98:Math.min(3.08,2*(span-Math.abs(door)-.12));
      block(drive?m.slate:m.concrete,gate,0,-depth+(d-.85)/2,3.14,w,.16,d+.85,'hood');
      block(m.steel,gate,0,-depth+d,3.08,w+.04,.18,.12,'drip');
      if(drive) for(const s of [-1,1]) {
        block(m.steel,gate,s*(w/2-.11),-depth+d-.31,PLINTH_EMBED_Y,.13,3.34,.13,'carport');
      }
    });
  }
  submitScbdPlanting(ctx,'balitung-ground',plants);
}

