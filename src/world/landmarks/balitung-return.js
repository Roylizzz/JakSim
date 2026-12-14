import { PLINTH_EMBED_Y as base, strutBetween } from '../arch/tectonic-kernel.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { measure3DText, put3DText } from './text-3d.js';
import { submitScbdPlanting } from './scbd-planting-batch.js';
import { BALITUNG_DRIVES } from '../streetscape/balitung-verges.js';
import { BALITUNG_RETURN_CURATION as plan } from './balitung-return-plan.js';

// Opposite the new Belitung and Erlangga V grounds. The pairing is by host,
// not iteration order. The verge owns the road lip, these owners the inlet.
const homes = {
  // roof, render, covered depth (0=open), slatted upstairs screen
  w124075551:['tile','cream',5.3,false],   w124075527:['slate','sand',3.2,true],
  w124075494:['wood','concrete',0,false],  w124075487:['dark','cream',4.8,false],
  w124075490:['brick','sand',4.9,true],    w124075579:['slate','cream',0,true],
  w124075553:['dark','concrete',3.3,true], w124075569:['wood','cream',5.1,false],
  w124075574:['tile','sand',0,false],      w124075547:['dark','cream',4.5,true],
  w124075540:['slate','concrete',0,true],  w124075506:['wood','sand',3.4,false],
};

// Public walk centres, not independent shop pivots. Same chainages reserved
// by the street pass: 112.50, 166.61, 180.30 m on w650428282 (north side).
const shops = [
  ['w124080219',-2075,5236.96],
  ['w124080203',-2025.10,5258.97],
  ['w124080193',-2012.96,5265.29],
];

export function buildBalitungReturn(ctx, LMK, LK, addDet, m) {
  const { frame, edges, box, ext, safeInset, hollowParapet, polyLimasan, tris, quad } = LK;
  const shrubs=[];
  function build(id, gx, gz, half, home) {
    addDet(id, ({fid,ring})=>{
      // Work in the edge's local metres. Both atlases have the same corners
      // but differing start vertices. +v faces out, never towards a back lane.
      const walls=edges(ring,3);
      const wall=walls.find(e=>home?e.n[1]<-.95:e.n[1]>.8);
      const f=frame(...wall.fr.P(wall.l/2,0),wall.fr.a+Math.PI);
      const w=wall.l, h=plan[id].h;
      const along=([a,b])=>(gx-f.cx)*a+(gz-f.cz)*b;
      const u=along(f.u), v=along(f.v);
      // The wall axis can differ from the curb by up to seven degrees.
      // Orient the final lip on the public tangent, not the cadastral ring.
      const tangent=home?Math.PI+Math.atan(gx<-2134?0:gx<-2079 ? .5/55:1/86):
        Math.atan(gx<-2032.5?45/104:13/25);
      const curb=frame(gx,gz,tangent);
      const lip=(a,b,c,d,t)=>[f.P(a,t),f.P(b,t),curb.P(d,0),curb.P(c,0)];
      const put=(mat,g,role)=>LMK.put(mat,g,fid,{owner:id,role});
      const part=(mat,...a)=>put(mat,box(f,...a),'detail');
      const slab=(mat,r,y0,y1,role='mass')=>put(mat,ext([r],y0,y1),role);
      const bar=(mat,a,b,s)=>put(mat,strutBetween(f.P3(...a),f.P3(...b),s,s),'trim');
      function pane(t,x,d,y,width,height,n) {
        const face=(a,b,c,e,k)=>[t.P3(a,k,c),t.P3(b,k,c),t.P3(b,k,e),t.P3(a,k,e)];
        const a=x-width/2,b=x+width/2;
        const inner=face(a,b,y,y+height,d+.027);
        const outer=face(a-.082,b+.082,y-.096,y+height+.08,d+.127);
        put(m.glass,tris(quad(...inner)),'glazing');
        const trim=[];
        for(let i=0;i<4;i++){
          const j=(i+1)%4;
          trim.push(...quad(outer[i],outer[j],inner[j],inner[i]));
        }
        for(let j=1;j<n;j++){
          const xj=a+j*width/n;
          trim.push(...quad(...face(xj-.041,xj+.041,y,y+height,d+.064)));
        }
        put(m.dark,tris(trim),'trim');
      }
      function bed(x,d,len,y) {
        part(m.stone,x,d,y,len,.41,.66);
        part(m.soil,x,d,y+.395,len-.13,.048,.54);
        const count=Math.max(1,Math.floor(len/.64));
        for(let i=0;i<count;i++){
          const [px,pz]=f.P(x+len*((i+.5)/count-.5),d);
          shrubs.push([px,y+.442,pz,f.a+i*.26,.58,.59+.08*(i%3),.57,.19,.42,.15,
            i%3?'shrub':'shrubPucuk']);
        }
      }
      // Both edges terminate at a single mouth, even where the lane turns
      // away. A reprojected street point is not an arbitrary plot centre.
      const throat=(a,b,c,d,t0,t1)=>[f.P(a,t0),f.P(b,t0),f.P(d,t1),f.P(c,t1)];
      const inner=safeInset(ring,.15), cap=safeInset(ring,.085);
      registerParcelExclusion(ctx,...curb.P(0,-v/2),home?half:w/2-.15,v/2,curb.a,'balitung-apron');
      const eave=home && home[0]!=='slate'?6.54:h-.52;
      slab(m.stone,ring,base,.58);
      slab(home?m[home[1]]:id==='w124080193'?m.navy:m.sand,inner,.565,eave-.12);
      slab(m.cream,cap,eave-.14,eave);
      if(home && home[0]!=='slate') {
        put(m[home[0]],polyLimasan(cap,eave-.016,h-eave-.024,0,w*.405,3),'ridge');
      } else {
        put(id==='w124080193'?m.navy:m.stone,hollowParapet(cap,eave-.036,h,0,.18),'cap');
        part(m.slate,0,-9,eave-.01,3.5,.17,2.35);
        for(let j=-2;j<=2;j++) part(m.steel,j*.62,-9,eave+.15,.24,.16,2.1);
      }
      // Rear and side-facing windows are bevels on the original perimeter.
      for(const e of walls) if(e!==wall) {
        const t=frame(...e.fr.P(e.l/2,0),e.fr.a+Math.PI), n=Math.floor(e.l/5);
        for(let i=0;i<n;i++) for(const y of [1.51,4.6])
          pane(t,e.l*((i+.5)/n-.5),-.15,y,1.65,1.1,2);
      }

      if(home) {
        const [roof,,cover,screen]=home;
        const dir=u<0?1:-1, door=Math.max(-w/2+1.65,Math.min(w/2-1.65,u));
        slab(m.sand,cap,3.22,3.46);
        part(m.wood,door,-.092,.56,1.48,2.44,.158);
        part(m.glass,door+dir*.35,.01,1.07,.38,1.62,.094);
        pane(f,dir*w*.286,-.15,1.07,w*.235,1.65,2);
        pane(f,0,-.15,3.82,w-.99,2.07,5);
        if(screen){
          for(let j=0;j<=8;j++) part(m.teak,dir*w*(.045+j*.046),.085,3.5,.132,2.78,.24);
          for(const y of [3.44,6.17]) part(m.dark,dir*w*.225,.035,y,w*.436,.115,.36);
        }else{
          part(m.cream,0,.31,3.26,w-.16,.24,1.12);
          for(const y of [3.58,4.4]) part(m.dark,0,.79,y,w-.39,.088,.09);
          for(const a of [-1,0,1]) part(m.wood,a*(w/2-.32),.79,3.41,.116,1.07,.12);
        }
        // Shoulder + apron + a line of permeable driveway bands. The final
        // cut is the street builder's true half-width, not a duplicate curb.
        const mouth=half-.035, innerHalf=Math.min(mouth,1.96);
        slab(m.concrete,lip(door-innerHalf,door+innerHalf,-mouth,mouth,-.04),base,.38,'drive');
        const lane=door+dir*.83;
        slab(m.paver,throat(lane-.52,lane+.52,u+dir*.84-.52,u+dir*.84+.52,.36,v-.26),.361,.418,'walk');
        part(m.sand,door,.23,.35,innerHalf*2+.15,.148,.71);
        part(m.stone,door,.066,.48,innerHalf*2,.101,.34);
        for(let i=0;i<5;i++) {
          const d=v-1.35-1.1*i;
          part(m.stone,door+(u-door)*d/v-dir*.69,d,.367,1.63,.05,.19);
        }
        const span=cover||1.13;
        part(m[roof],door,(span-.28)/2,3,innerHalf*2+.23,.17,span+.4);
        part(m.dark,door,span+.032,2.89,innerHalf*2+.29,.18,.17);
        if(cover) for(const a of [-1,1]){
          const x=door+a*(innerHalf-.14);
          part(m.wood,x,span-.12,.367,.16,2.7,.16);
          part(m.dark,x,span/2,2.87,.148,.19,span+.13);
        }
        // Two private setbacks flank each driveway. Neighbours do not share
        // a wall or block the public drain where the local front is skewed.
        for (const a of [-1,1]){
          const end=a*(w/2-.28)-u, start=a*(mouth+.12);
          const length=(end-start)*a;
          if(length<.47) continue;
          const x=(start+end)/2;
          const gate=(mat,...a)=>put(mat,box(curb,...a),'wall');
          gate(m.stone,x,-.87,base,length,1.08,.24);
          gate(m.dark,x,-.87,.904,length,.085,.3);
          if(length>1.2){
            for(let k=-1;k<=1;k++) gate(m.wood,x+length*k*.43,-.87,.97,.104,.68,.14);
            gate(m.wood,x,-.87,1.59,length,.102,.11);
            const d=v-1.87+x*Math.sin(curb.a-f.a);
            bed(x+u,d,length-.22,.319);
            part(m.soil,x+u,(d+1.62)/2,base,length-.15,.484,d-1.59);
          }
        }
        return;
      }

      const branche=id==='w124080219', korean=id==='w124080193';
      const door=branche?1.73:korean?-2.81:-.91;
      const court=throat(-w/2+.15,w/2-.15,-w/2+.36,w/2-.36,0,v-1.34);
      slab(branche?m.stone:korean?m.slate:m.concrete,court,base,.47,'court');
      // End the splayed landing on the 6.10 m walk line. At 43C a second
      // opening continues to an off-road stall, alongside the pedestrian bay.
      slab(m.paver,lip(door-1.015,door+1.015,korean?-1:-.9,korean?1:.9,-.012),base,.56,'walk');
      pane(f,door,-.13,.593,1.82,2.68,2);
      part(m.bronze,door-.137,.036,1.42,.044,.77,.063);
      part(m.bronze,door+.137,.036,1.42,.044,.77,.063);
      function letters(text,x,d,y,width,size,colour){
        const hh=Math.min(size,width/measure3DText(text,1,.105));
        const [px,pz]=f.P(x,d);
        put3DText(LMK,colour,text,px,y,pz,...f.v,hh,.079,fid,.105,.034);
      }
      if(branche){
        // Studio Talk archive: translucent inclined front, white braces and
        // a perforated low entrance screen. No current tenant sign inferred.
        pane(f,-1.79,-.15,.94,4.14,3.42,4);
        pane(f,3.76,-.15,.87,1.43,3.62,2);
        const sx=w/2-.24;
        for(const x of [-sx,-1.81,.44,sx]){
          bar(m.cream,[x,.04,1],[x,1.43,5.52],.16);
          bar(m.cream,[x,1.43,5.52],[x,-.086,h-.22],.117);
        }
        const leaf=(a,b)=>quad(f.P3(a,1.42,5.52),f.P3(b,1.42,5.52),
          f.P3(b,-.094,h-.24),f.P3(a,-.094,h-.24));
        put(m.glass,tris(leaf(-sx,sx),true),'veil');
        for(let j=-2;j<=2;j++) bar(m.steel,[j*sx/3,1.43,5.52],[j*sx/3,-.085,h-.22],.077);
        part(m.steel,0,.673,7.386,2*sx,.085,.129);
        part(m.cream,0,.633,5.21,w-.26,.164,1.86);
        bed(0,1.103,w-.39,5.361);
        bed(-1.77,.946,4.18,.462);
        bed(3.916,.825,1.66,.462);
        part(m.cream,-4.04,2.066,.468,1.67,2.11,.22);
        for(let j=-2;j<=2;j++) part(m.cream,-4.04+.341*j,2.29,.466,.092,2.18,.32);
        for(let j=0;j<7;j++) part(m.sand,-4.04,2.3,.543+j*.33,1.76,.092,.293);
        bed(-2.51,v-2.47,2.84,.46);
      } else if(korean) {
        part(m.navy,1.33,.009,.57,w-3.73,h-1.21,.382);
        part(m.navy,door,.091,3.4,2.62,4.06,.312);
        for (const a of [-1,1]) part(m.steel,door+a*1.31,.158,.56,.092,6.98,.284);
        part(m.steel,door,.172,7.427,2.69,.104,.277);
        part(m.teak,door,.287,3.2,2.53,.243,.956);
        // Two independent text baselines + small inset seal on the dark
        // fascia; no guessed Hangul substitutions in the Latin glyph kit.
        letters('CHEONGDAM',1.48,.218,4.63,5.04,.64,m.cream);
        letters('GARDEN',1.48,.218,4.05,3.79,.396,m.cream);
        part(m.brick,4.129,.237,4.695,.32,.317,.112);
        // Walk starts at the door and bends to the reserved kerb landing;
        // the neighbouring right bay opens only on the vehicle side.
        slab(m.concrete,lip(.09,3.15,1.005,3.8,1.08),base,.519,'drive');
        for(const x of [.342,2.895]) part(m.sand,x,2.15,.506,.11,.043,1.94);
        part(m.stone,1.62,1.47,.511,1.76,.157,.21);
        for(let i=0;i<4;i++) part(m.stone,door+(u-door)*(.9+i*.65)/v,.9+i*.65,.554,1.72,.038,.186);
        bed(-3.398,v-2.19,2.11,.455);
      } else {
        // Breathe is a small studio, not a freestanding restaurant sign.
        part(m.sand,0,.182,3.579,w-.16,.264,.808);
        pane(f,1.89,-.147,1.02,2.48,2.069,2);
        pane(f,.013,-.15,4.445,w-1.06,2.291,4);
        const supports=[-3.71,-2.662,2.674,3.714];
        for(const x of supports) part(m.sand,x,.102,.572,.202,6.688,.579);
        part(m.cream,0,.169,6.91,w-.103,.311,.664);
        part(m.cream,1.826,.241,3.089,3.64,.646,.207);
        letters('BREATHE',1.826,.356,3.256,3.21,.349,m.wood);
        for(const a of [-1,1]){
          bed(2.93*a,2.44,2.13,.455);
          bed(a*3.01,v-3.49,1.63,.462);
        }
        for(let i=0;i<4;i++) part(m.teak,-2.66,-.572+v*.54+i*.129,1.032,2.036,.103,.094);
        for(const k of [-1,1]) part(m.stone,-2.66+k*.822,-.389+v*.54,.46,.167,.602,.521);
      }
    });
  }
  for(const [id,x,z,hw] of BALITUNG_DRIVES) build(id,x,z,hw,homes[id]);
  for(const [id,x,z] of shops) build(id,x,z);
  submitScbdPlanting(ctx,'balitung-return',shrubs);
}
