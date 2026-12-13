import { PLINTH_EMBED_Y, tubeBetween } from '../arch/tectonic-kernel.js';
import { measure3DText, put3DText } from './text-3d.js';
import { parkVehicle } from '../../sim/parked-cars.js';

// These are short runs of actual OSM outlines, not a district-wide template.
// h and storeys are the existing level-derived envelopes. The panos establish
// local construction types, not precise doors, current tenants or legal lots.
// Sabangan III (Jan 2021, Gp8x44P5OrI7Uq8gMn7IVA): timber return / low wall,
// tiled hips and a higher screened terrace with a bracketed metal hood.
// https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=-6.17416,106.81319&heading=350
// Musi (Apr 2025, mScWvZh3BsL9I4A7BivSNA): pale gate piers, steel leaves,
// red paved drive. Do not turn the entire apparent setback into parking.
// https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=-6.17406,106.80939&heading=257
// Cideng Barat 67A: https://signora.co.id/service-centers/ + both place tables
// + Apr 2025 panorama J33tYzAEZg1z_fHxRxGFzQ (heading 257). Letterforms,
// parking strips, number of doors and steel divisions are scale interpretations.
export const CIDENG_NEIGHBOURHOOD_CURATION = {
  w492911517: { own:true, n:'Signora', t:'commercial', h:10.5, st:2, rf:0, note:'Signora, Cideng Barat 67A. Kaca kebiruan dan papan grafit, pelataran serta parkir motor.' },
  w492911516: { own:true, n:'', t:'commercial', h:10.5, st:2, rf:0, note:'Ruko sebelah utara Signora. Kanopi biru, gerbang dan lis krem. Tanpa nama usaha rekaan.' },
  w494110437: { own:true, n:'', t:'house', h:7, st:1, rf:1, note:'Sabangan III. Rumah dua lantai, serambi dan kemiringan atap taksiran.' },
  w494110707: { own:true, n:'', t:'house', h:7, st:1, rf:1, note:'Sabangan III. Dua lantai, ambang sempit, akses pejalan kaki.' },
  w494110405: { own:true, n:'', t:'house', h:7, st:1, rf:0, note:'Sabangan III. Teras berjeruji, seng dan pintu geser ditafsir dari koridor.' },
  w494110371: { own:true, n:'', t:'house', h:3.5, st:1, rf:1, note:'Sabangan III. Satu lantai. Pintu kayu, pagar rendah; identitas usaha tidak terkonfirmasi.' },
  w494110619: { own:true, n:'', t:'house', h:3.5, st:1, rf:1, note:'Sabangan III. Satu lantai, muka sempit, tanpa lahan parkir.' },
  w494110351: { own:true, n:'', t:'house', h:3.5, st:1, rf:1, note:'Sabangan III sisi selatan. Bukaan depan di balik lis atap.' },
  w494110560: { own:true, n:'', t:'house', h:3.5, st:1, rf:1, note:'Sabangan III sisi selatan. Serambi dangkal, tanpa halaman kendaraan.' },
  w494110754: { own:true, n:'', t:'house', h:3.5, st:1, rf:1, note:'Sabangan III sisi selatan. Rumah satu lantai, bukaan belakang ditahan.' },
  w492911771: { own:true, n:'', t:'house', h:7, st:1, rf:1, note:'Musi sisi barat. Dua lantai, gerbang serta jalan masuk di dalam halaman.' },
  w492911776: { own:true, n:'', t:'commercial', h:7, st:2, rf:0, note:'Musi. Deret dua lantai, akses servis terpisah. Fungsi perkiraan, tanpa nama usaha.' },
  w492911775: { own:true, n:'', t:'house', h:7, st:1, rf:1, note:'Musi. Pagar logam, jalan masuk bata. Tinggi berdasarkan jumlah lantai di data.' },
  w492911774: { own:true, n:'', t:'house', h:3.5, st:1, rf:1, note:'Musi. Bangunan sela selebar empat meter; bukan deret toko tambahan.' },
  w492911773: { own:true, n:'', t:'house', h:7, st:1, rf:1, note:'Musi dekat Batang Hari. Rumah dua lantai, jendela samping dan halaman.' },
};

const along = (a,b,t) => [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t];
const dist = (a,b) => Math.hypot(b[0]-a[0],b[1]-a[1]);

export function initCidengNeighbourhood(ctx) {
  const { LMK, addDet, matCoolGrey:zinc, matDarkCharc:iron, matAndesite:stone,
    matWhiteClean:plaster, stoneLM:cream, tileM:tile, matTerra:brick, roofLM:sheet,
    matMaroon:oxide, matSolar:glass, woodLM:timber, slopedPrism } = ctx;
  const { edges, box, ext, safeInset, hollowParapet, polyLimasan } = ctx.LK;

  // Front is the original parcel edge, with u along it and negative v towards
  // the road. The two facing Sabangan runs deliberately have opposite normals.
  const east=[1,0], north=[0,-1], south=[0,1];
  function build({fid, ring}, id, direction, finish, layout, apronLimit=0) {
    const row = CIDENG_NEIGHBOURHOOD_CURATION[id];
    const put = (mat,geo) => LMK.put(mat,geo,fid);
    const p = ctx.PARCEL_STORE?.readInto(id,{});
    const base = safeInset(ring,0.17);
    // Canonical reorders rings, so a hard-coded edge number would rotate
    // the entire shop. Keep the same physical frontage in either atlas.
    const sides=edges(base);
    const front=sides.findIndex(({n})=>n[0]*direction[0]+n[1]*direction[1]>0.90);
    if (front<0 || base.length!==4) {
      // If a future survey changes the outline, keep the exact replacement
      // roof and plinth, not a misplaced sign on a different frontage.
      put(stone,ext([ring],PLINTH_EMBED_Y,0.24));
      put(plaster,ext([base],0.24,row.h-0.54));
      put(iron,ext([base],row.h-0.54,row.h-0.44));
      if(row.rf) put(finish,polyLimasan(base,row.h-0.44,0.40,0,0.68,3));
      else put(plaster,hollowParapet(base,row.h-0.44,row.h,0,0.16));
      return;
    }
    const {fr,l,n}=sides[front];
    const mid=l/2;
    const part = (m,u,v,y,w,h,d) => put(m,box(fr,u,v,y,w,h,d));
    const slope = (m,u,v0,v1,y0,y1,w,th) =>
      put(m,slopedPrism(fr.P(u,v0),fr.P(u,v1),y0-th,y0,y1-th,y1,w));
    const terrace = layout==='terrace';
    const shop = row.t==='commercial';
    const triple = row.h===10.5;
    const wide = l>7;
    const floors = row.h/3.5;
    const wall = terrace || shop ? plaster : cream;
    const roofRise = row.rf ? Math.min(floors===1 ? 0.72 : 1.32,l*0.15) : 0.46;
    const eave = row.h-roofRise;
    const recess = shop ? 1.54 : terrace ? 1.71 : wide ? 1.14 : 0.69;
    const [a,b,c,d] = [...base.slice(front),...base.slice(0,front)];
    const back = depth => [along(a,d,depth/dist(a,d)),along(b,c,depth/dist(b,c)),c,d];
    const lower = back(recess);
    const upper = terrace ? lower : back(0.24);
    put(stone,ext([base],PLINTH_EMBED_Y,0.24));
    put(wall,ext([lower],0.24,floors===1 ? eave-0.14 : 3.08));
    if(floors>1) {
      put(cream,ext([base],3.08,3.29));
      put(wall,ext([upper],3.29,eave-0.14));
    }
    put(iron,ext([base],eave-0.14,eave));
    if(row.rf) {
      put(finish,polyLimasan(base,eave,roofRise-0.04,0,0.445*Math.min(l,dist(a,d)),3));
    } else {
      put(wall,hollowParapet(base,eave,row.h-0.08,0,0.16));
      put(zinc,hollowParapet(base,row.h-0.08,row.h,0.025,0.225));
      // Raised seams, not random water tanks or amenities on a service roof.
      for (let u=1.3;u<l-0.7;u+=1.7) {
        const end=along(d,c,u/l);
        put(zinc,slopedPrism(fr.P(u,0.2),along(end,fr.P(u,0),0.04),eave-0.02,eave+0.05,eave-0.02,eave+0.05,0.09));
      }
    }

    // Frames stand proud of dark glazing. The street door is offset from
    // the vehicle bay. Only an exposed return gets a side window rhythm.
    function windows(face,start,stop,y) {
      const count=Math.max(1,Math.floor((stop-start)/2.16)), bay=(stop-start)/count;
      const w=Math.min(bay*0.68,2.1);
      for (let i=0;i<count;i++) {
        const u=start+(i+0.5)*bay;
        const at=(m,x,v,z,width,h,d) => put(m,box(face.fr,x,v,z,width,h,d));
        at(glass,u,-0.024,y,w,1.28,0.068);
        for (const x of [u-w/2,u+w/2]) at(wall,x,-0.092,y,0.115,1.32,0.206);
        at(iron,u,-0.074,y,0.068,1.28,0.067);
        at(stone,u,-0.096,y-0.09,w+0.26,0.12,0.235);
        at(wall,u,-0.082,y+1.28,w+0.22,0.13,0.204);
      }
    }
    const ground = edges(lower)[0];
    const doorU = layout==='signora' ? mid : shop ? 1.04 : Math.min(1.56,mid*0.53);
    const width = shop ? 1.18 : Math.min(1.52,0.28*l);
    const door = (m,v,y,w,h,d) => put(m,box(ground.fr,doorU,v,y,w,h,d));
    if(layout!=='signora') {
      door(iron,-0.049,0.24,width+0.24,2.31,0.134);
      door(shop?glass:timber,-0.134,0.25,width,1.94,0.052);
      door(glass,-0.126,2.22,width,0.205,0.044);
      door(iron,-0.17,0.25,0.056,1.95,0.058);
    }
    const left=doorU+width/2+0.45;
    if (layout==='service') {
      const clear=l-left-0.40;
      const n=Math.max(1,Math.round(clear/3.45)), span=clear/n;
      for(let i=0;i<n;i++) {
        const x=left+(i+0.5)*span;
        part(stone,x,recess-0.056,0.24,span-0.15,2.55,0.19);
        part(zinc,x,recess-0.154,0.26,span-0.28,2.25,0.09);
        for(let y=0.55;y<2.46;y+=0.35) part(iron,x,recess-0.21,y,span-0.32,0.046,0.035);
        part(stone,left+i*span,0.22,0.24,0.20,2.84,0.28);
      }
      part(iron,mid,0.21,2.78,l-0.24,0.30,0.29);
    } else if(!shop) {
      windows(ground,left,ground.l-0.16,1.04);
    }
    if (floors>1 && !triple) {
      const level=edges(upper);
      if(terrace) {
        const up=level[0].fr;
        put(glass,box(up,1.3,-0.05,3.29,1.64,2.12,0.112));
        put(iron,box(up,1.3,-0.13,3.30,0.061,2.10,0.075));
        windows(level[0],2.43,level[0].l-0.2,4.13);
      } else windows(level[0],0.2,level[0].l-0.2,4.1);
      if(layout==='corner') windows(level[1],0.62,level[1].l-0.64,4.15);
    }
    for(const u of [0.28,l-0.28]) part(wall,u,0.24,0.24,0.21,(floors===1?eave-0.14:3.08)-0.24,0.24);
    const grill=(u,v,w,y,h,metal=iron) => {
      for (const dy of [0,h-0.075]) part(metal,u,v,y+dy,w,0.075,0.09);
      const n=Math.ceil(w/0.29);
      for(let j=0;j<=n;j++) part(metal,u+w*(j/n-0.5),v,y+0.05,0.055,h-0.11,0.059);
    };
    if(terrace) {
      grill(mid,0.19,l-0.5,3.29,1.23);
      for(const u of [0.25,l-0.25]) {
        part(plaster,u,0.84,3.29,0.16,1.15,1.45);
        part(plaster,u,0.19,3.29,0.16,eave-3.42,0.19);
      }
      // Raked corrugated hood on diagonal steel stays over the gate.
      slope(sheet,mid,0.16,-0.94,2.97,2.64,l-0.26,0.084);
      for(let u=0.36;u<l-0.29;u+=0.47) slope(zinc,u,0.16,-0.94,3.00,2.67,0.058,0.04);
      for (const u of [0.32,l-0.32]) put(iron,tubeBetween(fr.P3(u,0.16,2.09),fr.P3(u,-0.84,2.6),0.046));
      part(cream,mid+0.64,0.1,0.24,l-2.05,1.77,0.14);
      part(iron,mid+0.64,0.10,2.01,l-1.96,0.091,0.16);
    }

    if(layout==='signora') {
      // The tall glazing occupies the actual front, not the party walls.
      // White cut letters are individually seated in the graphite header.
      const fascia=0.8, depth=0.18;
      const panelWidth=l-0.58;
      part(iron,mid,0.041,2.86,panelWidth+0.30,fascia,depth);
      const word='SIGNORA', track=0.11;
      const charH=Math.min(0.54,(panelWidth-0.36)/measure3DText(word,1,track));
      const [x,z]=fr.P(mid,0.041-depth/2);
      put3DText(LMK,plaster,word,x,2.86+(fascia-charH)/2,z,...n,charH,0.069,fid,track,0.033);
      part(iron,mid,0.115,3.66,l-0.28,eave-3.67,0.21);
      part(ctx.matCyanGlass,mid,-0.005,3.84,panelWidth,eave-4.1,0.065);
      for(const k of [1,2,3]) part(iron,0.29+panelWidth*k/4,-0.063,3.79,0.083,eave-3.97,0.085);
      for(const y of [5.18,6.64,8.09]) part(iron,mid,-0.06,y,panelWidth,0.086,0.087);
      part(glass,mid,recess-0.06,0.25,l-0.60,2.62,0.16);
      for(let i=0;i<=4;i++) part(iron,0.30+i*(l-0.60)/4,recess-0.15,0.24,0.094,2.64,0.095);
      for(const u of [mid-0.16,mid+0.16]) part(plaster,u,recess-0.227,1.06,0.052,0.71,0.10);
      part(iron,mid,recess-0.12,2.83,l-0.5,0.25,0.17);
    } else if(layout==='blue') {
      const face=edges(upper)[0];
      for(const y of [4.27,7.5]) windows(face,0.14,face.l-0.14,y);
      part(cream,mid,0.12,6.15,l-0.14,0.49,0.32);
      slope(ctx.spbuBlu,mid,0.17,-1.12,3.01,2.8,l-0.14,0.125);
      for (const u of [0.28,l-0.28]) put(iron,tubeBetween(fr.P3(u,0.16,2.13),fr.P3(u,-1.01,2.72),0.047));
      grill(mid+0.52,0.16,l-1.58,0.26,2.24,ctx.matPadel);
    }

    // A shallow landing is part of the ring, not an extra random courtyard.
    // Respect the tighter side of the compiled threshold and authored limit.
    const setback=p?.frontEdge===front ? p.frontClearM-(direction===east ? 1.65 : 0.65) : 0;
    const apron=Math.max(0,Math.min(apronLimit,setback));
    if(apron<0.46) return;
    const paved = layout==='gate' || layout==='corner' ? brick : zinc;
    const sw=shop ? 0.29 : 0.41;
    part(paved,mid,-apron/2,PLINTH_EMBED_Y,l-sw*2,0.33,apron);
    const lip=Math.min(0.60,apron*0.52);
    slope(cream,doorU,0.04,-lip,0.245,0.18,width+0.13,0.095);
    const gateA=2.41, gateB=Math.min(l-0.68,gateA+3.68);
    if(apron>2) {
      const drive=shop ? mid : (gateA+gateB)/2;
      const w=Math.min(l-0.94,3.15);
      slope(stone,drive,-apron+0.05,-Math.max(apron+0.64,setback),0.185,0.075,w,0.11);
      part(iron,drive,-apron+0.24,0.173,w,0.032,0.15);
      for(const u of [drive-w/2+0.14,drive+w/2-0.14]) part(stone,u,-apron+0.24,0.193,0.093,0.025,0.16);
    }
    if(layout==='gate'||layout==='corner'||layout==='low') {
      // Two short leaves behind stone piers, and a walk-in opening aligned
      // with the door rather than a solid fence across the whole frontage.
      const v=-apron+0.21, left=gateA, right=gateB;
      for(const u of [0.58,left,right]) {
        part(cream,u,v,0.17,0.29,1.56,0.31);
        part(stone,u,v,1.73,0.36,0.095,0.37);
      }
      if(layout!=='low') {
        const leaf=(right-left-0.39)*0.5;
        for(const s of [-1,1]) grill((right+left)/2+s*(leaf/2+0.039),v,leaf,0.25,1.33);
      }
      const span=l-0.55-right;
      if(span>0.42) {
        part(stone,right+span/2,v,0.17,span,0.55,0.2);
        grill(right+span/2,v,span,0.72,0.71);
        part(stone,l-0.55,v/2,0.18,0.16,0.54,-v+0.06);
      }
      if (layout==='low') grill((left+right)/2,v,right-left-0.4,0.27,1.11);
    }
    if(layout==='service'||layout==='signora') {
      // The foot route stays left of the stripes, with motorcycles in the
      // narrower end bay. No invented parked cars across the walk.
      const lane=layout==='signora'?mid-0.65:Math.min(3.4,l-2.8);
      part(plaster,lane,-apron*0.50,0.179,0.097,0.019,apron-0.61);
      const count=layout==='service' ? 3 : 2;
      if(apron>2.74 && l-lane>count*0.98+0.60) {
        for(let i=0;i<count;i++) {
          const u=l-1.14-i*0.98;
          part(stone,u,-0.33,0.18,0.65,0.11,0.18);
          const [x,z]=fr.P(u,-1.57);
          parkVehicle(ctx,x,z,fr.ry-Math.PI/2,0.18,'moto');
        }
      }
    }
  }

  // West of Musi, w28715751; keep the rear yard and the eastern side of the
  // road unclaimed. The narrow infill has no room for a vehicle entrance.
  addDet('w492911771',b=>build(b,'w492911771',east,tile,'gate',7.6));
  addDet('w492911776',b=>build(b,'w492911776',east,sheet,'service',8.8));
  addDet('w492911775',b=>build(b,'w492911775',east,brick,'gate',8.2));
  addDet('w492911774',b=>build(b,'w492911774',east,sheet,'porch',1.4));
  addDet('w492911773',b=>build(b,'w492911773',east,tile,'corner',5.1));

  // Both sides of the same living street, w370281018. The opposite three
  // frontages are too shallow to support an exterior apron or scooter.
  addDet('w494110437',b=>build(b,'w494110437',south,oxide,'low',1.62));
  addDet('w494110707',b=>build(b,'w494110707',south,tile,'porch',0.74));
  addDet('w494110405',b=>build(b,'w494110405',south,sheet,'terrace',1.60));
  addDet('w494110371',b=>build(b,'w494110371',south,tile,'low',1.42));
  addDet('w494110619',b=>build(b,'w494110619',south,sheet,'porch',0.50));
  addDet('w494110351',b=>build(b,'w494110351',north,tile,'porch'));
  addDet('w494110560',b=>build(b,'w494110560',north,oxide,'porch'));
  addDet('w494110754',b=>build(b,'w494110754',north,zinc,'porch'));

  // Jl. Cideng Barat w639939845. The adjacent southern open area is not
  // evidence for another built volume or a second tenant.
  addDet('w492911517',b=>build(b,'w492911517',east,sheet,'signora',3.04));
  addDet('w492911516',b=>build(b,'w492911516',east,sheet,'blue',3.6));
}
