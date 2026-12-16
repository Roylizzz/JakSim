import { mountedHarmoniSign } from './harmoni-mounted-signs.js';
import { civicKit } from './civic-kit.js';
import { put3DText } from './text-3d.js';
import { SURYOPRANOTO_CURATION } from './suryopranoto-plan.js';

// Existing block identities, not surveyed tenant limits. A32–36 confirmed in
// https://jurnal.stiejayakusuma.ac.id/login/jurnal_pdf/41-57_Akuntansi_Christianto.pdf#page=8
// Nyata: Suryopranoto Blok B. North corner row facing Tanah Abang I is not Nawilis.
// OSM: w594008611 service road clips the northeast of the five-sided site.
// Rhythms, parapets, entrances and finishes below are architectural inferences.
const dot = (p,v) => p[0]*v[0]+p[1]*v[1];
const N = [-0.27,-0.96], W = [-0.96,0.27];

// Cut parallel roof plots, never stretch a rectangular cap across the
// taper at the Tanah Abang fork. Keep thin shadow joints between plots.
function clip(ring,axis,limit,sign) {
  const out=[];
  ring.forEach((a,i)=>{
    const b=ring[(i+1)%ring.length];
    const da=(dot(a,axis)-limit)*sign, db=(dot(b,axis)-limit)*sign;
    if(da>=0) out.push(a);
    if((da<0)!==(db<0)) {
      const t=da/(da-db);
      out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);
    }
  });
  return out;
}

export function initSuryopranotoSouth(ctx) {
  const { LMK, addDet, matSolar:smoke, matAndesite:slate, matCoolGrey:zinc }=ctx;
  const { box, ext, edges, safeInset, hollowParapet, offR }=ctx.LK;
  const { iron, tones, pave, brick, deck, cream, glass, teal, white, path, solid, upright }=civicKit(ctx);
  const campusGreen=solid(0x2c6545,'stieGreen',.48), campusGrey=solid(0xaebbbb,'stieGrey',.54,.07);
  const paint={
    green:solid(0x136133,'stieSignGreen',.48), gold:solid(0xcbab51,'stieCrestGold',.51,.31),
    border:solid(0x2a5637,'stieCrestGreen',.56), pale:solid(0xeee7cb,'stieCrestIvory',.48),
  };
  const best=(es,d)=>es.reduce((a,b)=>dot(a.n,d)>dot(b.n,d)?a:b);
  function build({ring,fid},id,kind) {
    const campus=kind==='A', corner=kind==='C';
    const h=SURYOPRANOTO_CURATION[id].h, levels=Math.round(h/3.5);
    const put=(m,g)=>LMK.put(m,g,fid);
    const raw=ring.map(p=>p.slice());
    if(corner) {
      const north=best(edges(raw),N);
      const tip=north.b;
      // Trim only on the source edge, not the road or the opposite shop.
      tip[0]-=north.t[0]*3.35;
      tip[1]-=north.t[1]*3.35;
    }
    const lot=safeInset(raw,0.3);
    const walls=safeInset(lot,1.55);
    const sides=edges(walls);
    const front=best(sides,corner?[-0.36,0.93]:N);
    const spine=campus?best(sides,W):front;
    const roofY=h-0.87;
    put(pave,ext([lot],-0.18,0.235));
    put(campus?tones[0]:cream,ext([walls],0.235,roofY-0.19));
    put(slate,ext([offR(walls,0.13)],roofY-0.19,roofY));
    for(let j=1;j<levels;j++)
      put(deck,ext([offR(walls,0.12)],j*3.5-0.16,j*3.5));

    const axis=spine.t;
    const projections=walls.map(p=>dot(p,axis));
    const low=Math.min(...projections), high=Math.max(...projections);
    const cuts=campus?[0,.13,.24,.32,.44,.55,.65,.78,.91,1]:corner?[0,.22,.4,.65,.79,1]:[0,.24,.42,.6,.81,1];
    for(let k=1;k<cuts.length;k++) {
      const lo=low+(high-low)*cuts[k-1]+0.06, hi=low+(high-low)*cuts[k]-0.06;
      const cap=clip(clip(walls,axis,lo,1),axis,hi,-1);
      const y=roofY+[0.23,0.43,0.17,0.29][k%4];
      const finish=campus?[zinc,cream,deck,zinc,brick,deck,zinc,campusGrey,cream][k-1]:[pave,deck,path,zinc][k%4];
      put(finish,ext([cap],roofY,y));
      put(tones[0],hollowParapet(cap,y,y+0.31,0,0.15));
      // Raised coping across the outer lips; limit relief to the curated h.
      put(tones[2],hollowParapet(cap,y+0.31,y+0.44,0.025,0.21));
      const rim=best(edges(cap),spine.n);
      if(rim.l>7 && k%2===1) {
        const u=rim.l/2;
        put(iron,box(rim.fr,u,3.5,y,3.6,0.22,1.46));
        put(smoke,box(rim.fr,u,3.5,y+0.22,3.32,0.07,1.22));
        for(const t of [-0.56,0.56]) put(zinc,box(rim.fr,u+t,3.5,y+0.29,0.07,0.055,1.25));
      }
    }

    for(const e of sides) {
      const primary=e===front, arcade=primary || (campus && e===spine);
      const side=!arcade && !(corner && e===best(sides,N));
      const {l,fr}=e;
      const bay=(m,u,v,y,w,ht,d)=>put(m,box(fr,u,v,y,w,ht,d));
      const count=Math.max(1,Math.round(l/(side?6.5:campus?5.65:corner?6.3:5.15)));
      const span=l/count;
      const palette=campus?[tones[0],cream,tones[1],tones[0]]:corner?[cream,tones[2],cream,white]:[teal,tones[0],brick,cream];
      for(let i=0;i<count;i++) {
        const u=(i+0.5)*span;
        const accent=palette[(i+Math.floor(i/3))%palette.length];
        const bayWidth=span*(side?0.55:0.76);
        // Floor-to-floor ribs carry the projections; the side lanes get
        // smaller service openings rather than more storefronts.
        bay(accent,i*span+0.19,-0.12,0.24,0.33,roofY-0.45,0.32);
        for(let j=1;j<levels;j++) {
          const y=j*3.5+0.73;
          bay(side?smoke:glass,u,-0.05,y,bayWidth,1.72,0.15);
          bay(iron,u,-0.155,y,0.095,1.72,0.1);
          bay(tones[2],u,-0.16,y-0.16,bayWidth+0.21,0.16,0.41);
          if(!side) bay(accent,u,-0.23,y+1.76,bayWidth+0.41,0.21,0.53);
        }
        const shutter=corner && primary && i<count-1;
        if(arcade) {
          bay(shutter?iron:glass,u,-0.045,0.24,span-0.72,2.56,0.15);
          if(shutter) {
            for(const offset of [0.42,0.7,0.98])
              bay(zinc,u,-0.16,1.72+offset,span-0.78,0.19,0.1);
          } else {
            bay(smoke,u,-0.15,0.24,1.71,2.31,0.13);
            bay(zinc,u,-0.23,0.24,0.09,2.3,0.1);
            bay(tones[2],u,-0.44,0.235,1.94,0.1,0.72);
          }
          bay(slate,u,-0.66,2.94,span-0.08,0.17,1.43);
          bay(accent,u,-1.34,3.02,span-0.09,0.4,0.14);
        } else {
          bay(i%3===0?iron:smoke,u,-0.05,i%3===0?0.24:1.06,bayWidth, i%3===0?2.46:1.36,0.145);
          bay(deck,u,-0.24,2.78,bayWidth+0.2,0.17,0.58);
        }
      }
      if(campus && e===spine && l>25) {
        /* Official campus photo: pale panel bands, recessed blue-green
           windows, green two-line lettering, low canopy, prominent gable.
           The entire attached Delta row does not repeat the college sign. */
        const u=l*.52, w=12.5;
        for(const y of [4.23,7.72,11.21]) {
          bay(campusGrey,u,-.253,y,w,.89,.22);
          bay(campusGreen,u,-.37,y-.06,w,.085,.085);
          for(const t of [-4.33,-.88,2.62]) {
            bay(teal,u+t,-.26,y+.91,2.52,1.39,.17);
            bay(iron,u+t+.17,-.367,y+.91,.056,1.39,.095);
          }
        }
        bay(campusGrey,u,-.93,3.17,w,.17,1.14);
        bay(campusGrey,u,-1.23,3.34,8.55,1.48,.18);
        for(const t of [-3.04,3.04])bay(campusGreen,u+t,-.68,.26,.31,2.93,.36);
        const [x,z]=fr.P(u,-1.318),[nx,nz]=e.n;
        mountedHarmoniSign(LMK,'campus',paint,{
          x:x-nz*1.10,z:z+nx*1.10,y:3.411,nx,nz,width:5.45,fid,
        });
        const f=ctx.LK.frame(...fr.P(u,-.32),fr.a+Math.PI);
        put(campusGrey,upright(f,[[-2.11,12.77],[-2.11,13.34],[0,13.96],[2.11,13.34],[2.11,12.77]],.26,.03));
        bay(teal,u,-.711,12.78,1.34,.52,.10);
      }
      if(primary && !corner && !campus) {
        const label=campus?'STIE JAYAKUSUMA':'NYATA';
        const u=l*0.5;
        const [x,z]=fr.P(u,-1.46);
        bay(iron,u,-1.345,2.86,campus?14:9,1.04,0.215);
        put3DText(LMK,cream,label,x,3,z,e.n[0],e.n[1],0.735,0.21,fid,0.12,0.08);
      }
    }
  }
  addDet('w493644186', b=>build(b,'w493644186','C'));
  addDet('w493644145', b=>build(b,'w493644145','B'));
  addDet('w493644141', b=>build(b,'w493644141','A'));
}
