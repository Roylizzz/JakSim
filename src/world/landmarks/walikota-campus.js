import { civicKit } from './civic-kit.js';
import { measure3DText } from './text-3d.js';
import { tubeBetween, safeInset as exactInset } from '../arch/tectonic-kernel.js';
import { PORTE } from './prasasti-plan.js';

// References checked 2026-12-13. Plan: actual compiled OSM / Overture rings.
// https://www.google.com/maps/@-6.17287,106.81795,190m/data=!3m1!1e3
// https://pusat.jakarta.go.id/storage/menu/file-menu-new-at-1745851845-ID-0de82883-76cb-4b10-aec3-8d9c24ffb669.jpg
// https://pusat.jakarta.go.id/revamp/index.php/berita/general/pemerintahan/pemkot-jakpus-bakal-gelar-simulasi-gempa-bumi-dan-kebakaran
// Blok A has seven floors. Its crown lettering, tall clay ribs, dark central
// glazing and shield on the drop-off roof are visible in the city photo.
// Other floor counts, bay spacing, rear access and roof plant are inferred.
// No glazed balcony, recreational terrace or tenant assumed from a flat roof.
export function createWalikota(ctx) {
  const { LMK, goldM, matAndesite, stoneLM } = ctx;
  const { frame, edges, ext, box, cyl, safeInset, safeRoofBox, offR,
    hollowParapet, polyLimasan } = ctx.LK;
  const { outward, white, cream, brick, iron, deck, tones, glass, teal,
    maroon, rectRing, upright, text } = civicKit(ctx);
  const terra = ctx.matTerra || brick;
  const roofRed = ctx.matMaroon || maroon;
  const putFor = fid => (m,g) => LMK.put(m,g,fid);
  const walls = ring => edges(ring,1).map(e=>({ ...outward(e,ring), span:e.l }));
  function face(sides,dx,dz) {
    const score = f => f.v[0]*dx+f.v[1]*dz;
    // A split frontage (notably the notched southern annex) must not
    // hand its entire entrance to a short return.
    const matches = sides.filter(f=>score(f)>.88);
    return matches.reduce((a,b)=>a.span>b.span?a:b);
  }

  // A steeper upper pitch and a ridge cap rather than a floating, flat-topped pyramid.
  function tiled(put,ring,y,rise,inset,tile,overhang=.36) {
    const lower = offR(ring,overhang);
    const upper = safeInset(lower,inset*.36);
    put(cream,ext([lower],y-.12,y+.11));
    put(tile,polyLimasan(lower,y+.11,rise*.26,0,inset*.36,2));
    // The hip seams share the same final polygon as the roof. Re-insetting
    // the eaves in one step backs off differently at narrow ends and can
    // project a ridge into empty air.
    let d=inset*.64;
    while(d>.6&&!exactInset(upper,d))d*=.72;
    const ridge=exactInset(upper,d);
    put(tile,polyLimasan(upper,y+.11+rise*.26,rise*.74,0,d,1));
    if(!ridge)return;
    for(let i=0;i<lower.length;i++){
      const [x,z]=lower[i], [u,v]=upper[i], [a,b]=ridge[i];
      put(tile,tubeBetween([x,y+.15,z],[u,y+.15+rise*.26,v],.095,5));
      put(tile,tubeBetween([u,y+.15+rise*.26,v],[a,y+.15+rise,b],.095,5));
    }
  }

  // Projecting gold shield with an inset field, Monas relief and sheaves,
  // modelled as profiles, not a square backing board or a screen-facing decal.
  function badge(put,f,v,y) {
    const outline=[[-.97,1],[.97,1],[.86,.82],[.86,-.65],[0,-1],[-.86,-.65],[-.86,.82]];
    const plate=(m,s,d,thick)=>put(m,upright(f,outline.map(([a,b])=>[a*s,y+b*s]),thick,v+d));
    plate(goldM,1,0,.17); plate(matAndesite,.86,.15,.09);
    put(goldM,upright(f,[[-.41,y-.32],[.41,y-.32],[.32,y-.19],[.07,y-.19],
      [.033,y+.42],[.13,y+.48],[0,y+.72],[-.13,y+.48],[-.033,y+.42],[-.07,y-.19],[-.32,y-.19]],.12,v+.22));
    for(const s of [-1,1]) put(goldM,upright(f,[[.06,-.54],[.47,-.43],[.64,.08],
      [.51,.48],[.54,.06],[.38,-.34]].map(([a,b])=>[a*s,y+b]),.1,v+.22));
  }

  function lobby(put,f,w,d,h) {
    put(stoneLM,box(f,0,d*.5-.46,-.15,w+.34,.405,d+1.05));
    put(teal,box(f,0,-.34,.25,w-.4,h-.28,.26));
    for(const u of [-.46,-.21,0,.21,.46])
      put(iron,box(f,u*w,-.16,.245,.096,h-.25,.16));
    for(const s of [-1,1]) put(white,box(f,s*.19,-.04,1.19,.045,.55,.12));
    put(iron,box(f,0,-.15,h-.53,w-.36,.12,.15));
  }

  function mayor(put,f,fid) {
    const { v,lu,lv,h }=PORTE;
    const edge=v+lv/2;
    lobby(put,f,13,3.28,4.35);
    // The glass spine is continuous past every floor-band return.
    put(glass,box(f,0,.22,4.24,12,22.6,.78));
    for(let i=-4;i<=4;i++) put(deck,box(f,i*1.35,.65,4.39,.12,22.18,.16));
    for(let i=1;i<11;i++) put(iron,box(f,0,.63,4.5+i*1.97,11.72,.098,.105));
    for(const s of [-1,1]){
      put(terra,box(f,7.52*s,.34,-.15,3.34,27.5,1.68));
      put(brick,box(f,9.2*s,.36,.24,.23,26.77,1.76));
      for(let j=0;j<4;j++) put(cream,box(f,s*(9.63+j*.35),.53,5.12,.17,20.45,1.66));
      for(const u of [14.38,19.07]) put(terra,box(f,u*s,.12,4.06,.63,21.6,.69));
    }
    const name='PEMERINTAH KOTA JAKARTA PUSAT';
    put(matAndesite,box(f,0,.71,25.94,45.7,2.06,1.58));
    put(white,box(f,0,.88,27.94,46.36,.27,1.71));
    text(white,name,f,0,1.5,26.28,Math.min(1.35,42/measure3DText(name,1,.12)),fid,.2);
    // The covered crossing straddles the motor court. Both column rows
    // flank the service lane, never its asphalt or the plaza flagpole.
    put(cream,box(f,0,1.21,h-.31,24,.46,4.03));
    for(const s of [-1,1]) for(const t of [-1,1]){
      const u=11.5*s, depth=v+t*(lv/2-.8);
      put(matAndesite,box(f,u,depth,-.15,1.37,.83,1.39));
      put(white,box(f,u,depth,.66,.97,h-.66,1.02));
      put(cream,box(f,u,depth,h-.53,1.5,.54,1.53));
    }
    const canopy=rectRing(frame(...f.P(0,v),f.a),lu/2,lv/2);
    put(white,ext([canopy],h,h+.98));
    put(matAndesite,box(f,0,edge+.1,h+.05,lu+.26,.83,.38));
    put(cream,box(f,0,edge+.09,h-.13,lu+.53,.23,.48));
    const title='KANTOR PEMERINTAH KOTA ADMINISTRASI JAKARTA PUSAT';
    text(white,title,f,0,edge+.29,h+.22,Math.min(.53,23.9/measure3DText(title,1,.12)),fid,.088);
    tiled(put,canopy,h+1,3.85,6.58,maroon,.46);
    put(matAndesite,box(f,0,edge-.11,h+1.12,.35,1.86,.37));
    badge(put,f,edge+.06,h+2.21);
  }

  // Only the two service roofs have concrete parapets. Plant fits the
  // real polygon, including the 5.5 m step in the west end of w496804898.
  function services(put,ring,H,long) {
    put(deck,ext([safeInset(ring,.28)],H-.18,H+.052));
    put(cream,hollowParapet(ring,H-.06,H+.74,.034,.34));
    put(tones[2],hollowParapet(ring,H+.74,H+.87,.13,.55));
    const roof=safeRoofBox(ring,{maxW:long?33:17,maxD:10,minW:14,minD:8,margin:1.9});
    if(!roof)return;
    const r=frame(roof.cx,roof.cz,roof.ang);
    const u=long?-6.1:-3.5;
    put(tones[0],box(r,u,0,H+.045,6,2.57,4.5));
    put(cream,box(r,u,0,H+2.61,6.54,.23,5.08));
    put(iron,box(r,u-.78,2.26,H+.054,1.18,2.13,.14));
    for(let i=0;i<5;i++)put(matAndesite,box(r,u+1.19,2.29,H+1.16+i*.17,1.73,.1,.14));
    const end=long?12.1:5;
    put(tones[2],box(r,(u+end)/2,3.24,H+.046,end-u+3,.092,1.21));
    for(const pos of long?[u+5.8,u+9.6,end]:[2.5]){
      put(tones[1],box(r,pos,0,H+.05,3.12,.27,3.76));
      put(matAndesite,box(r,pos,0,H+.31,2.62,1.15,3.4));
      for(let i=0;i<4;i++)put(tones[0],box(r,pos,0,H+.47+i*.23,2.72,.13,3.52));
      for(const s of [-1,1]){
        put(iron,cyl(...r.P(pos,s*.85),H+1.44,.15,.72,.72,12));
        put(deck,cyl(...r.P(pos,s*.85),H+1.59,.09,.18,.18,8));
      }
    }
    for(const z of [-2.37,-2.72])put(tones[2],box(r,(u+end)/2,z,H+.051,end-u,.31,.19));
    // Membrane seams and a narrow service strip follow the parapet, never a PCA box.
    for(const f of walls(safeInset(ring,1.56))) if(f.span>8){
      put(tones[0],box(f,0,0,H+.044,f.span-.16,.055,.43));
      for(let i=4;i<f.span-1;i+=6)put(tones[1],box(f,i-f.span/2,.61,H+.049,.19,.051,1.47));
    }
  }

  // North approach, Nov 2016 Street View. Name corroborated by the municipality:
  // https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=-6.17270,106.81862&heading=215
  // https://pusat.jakarta.go.id/revamp/index.php/berita/general/kesejahteraan-rakyat/pemkot-jakpus-tiadakan-salat-idul-adha-di-masjid-al-fauz
  function mosque({ fid,ring }) {
    const put=putFor(fid), sides=walls(ring), f=face(sides,.38,-.93);
    put(stoneLM,ext([ring],-.15,.54));
    put(tones[1],ext([safeInset(ring,.68)],.52,10.38));
    put(tones[0],ext([ring],9.74,10.53));
    for(const g of sides){
      const n=g===f?5:7, w=g===f?4.6:4.32;
      for(let i=0;i<n;i++){
        const u=w*(i-(n-1)/2), a=w*.48;
        const tip=(h,s)=>[[u-a*s,.5],[u-a*s,h*.72],[u-a*.62*s,h*.86],
          [u,h],[u+a*.62*s,h*.86],[u+a*s,h*.72],[u+a*s,.5]];
        put(white,upright(g,tip(9.83,1),.95,-.74));
        put(glass,upright(g,tip(8.96,.72),.14,.11));
        put(cream,box(g,u,.31,.5,.12,7.3,.15));
        put(tones[0],box(g,u,.32,3.63,2*a*.76,.43,.22));
      }
      for(const s of [-1,1]) {
        put(tones[0],box(g,s*(g.span/2-1),-.34,.38,2.04,9.69,.89));
        if(g===f) {
          put(matAndesite,box(g,s*13.61,-.31,.42,4.02,9.41,.85));
          for (let j=0;j<3;j++) {
            const x=s*13.61,y=2.04+j*2.79;
            for(const a of [-1,1])for(const b of [-1,1])
              put(cream,tubeBetween(g.P3(x+a*1.46,.23,y),g.P3(x,.23,y+b*1.4),.105,5));
          }
        }
      }
    }
    tiled(put,ring,10.53,5.64,16.52,maroon,.46);
    const roof=safeRoofBox(ring,{maxW:5.6,maxD:5.6});
    if(roof){
      const cap=frame(roof.cx,roof.cz,roof.ang);
      put(tones[2],box(cap,0,0,15.76,4.65,.81,4.65));
      put(tones[0],polyLimasan(rectRing(cap,2.43,2.43),16.57,1.17,0,2.19,2));
      put(goldM,cyl(roof.cx,roof.cz,17.68,1.4,.088,.026,7));
    }
    // Plan north edge is shared with the entrance galleries, not a road.
    put(white,box(f,0,.52,3.83,13,.64,1.56));
    put(matAndesite,box(f,0,1.29,3.89,12.86,.49,.18));
    text(goldM,'MASJID AL-FAUZ',f,0,1.38,3.93,.4,fid,.09);
    const tower=frame(...f.P(16.46,-1.66),f.a);
    put(tones[0],box(tower,0,0,-.15,3.42,21.22,3.43));
    for(let i=0;i<4;i++){
      const g=frame(tower.cx,tower.cz,tower.a+i*Math.PI/2);
      put(matAndesite,box(g,0,1.71,10.57,1.94,9.74,.17));
      for(let j=0;j<4;j++) put(teal,box(g,0,1.8,10.86+j*2.34,1.5,1.94,.12));
      for(const s of [-1,1])put(cream,box(g,s*1.36,1.76,10.46,.33,10.87,.3));
    }
    put(white,box(tower,0,0,21.04,4.03,.47,4.04));
    put(tones[1],box(tower,0,0,21.51,3.51,.31,3.51));
  }

  // Retain both northern Overture footprints as shaded approach structures.
  // The covered centre remains passable. No inferred tenant or extra house.
  function gallery({fid,ring},main) {
    const put=putFor(fid), r=safeInset(ring,.21);
    const H=main?3.23:3.06;
    put(stoneLM,ext([r],-.15,.26));
    put(cream,ext([r],H,H+.22));
    put(main?maroon:deck,ext([r],H+.22,H+.5));
    const wall=face(walls(r),.28,-.96);
    const n=main?6:3;
    for(let i=0;i<=n;i++){
      const u=(wall.span-1.14)*(i/n-.5);
      put(tones[1],box(wall,u,-.54,.23,.44,.64,.44));
      put(white,box(wall,u,-.54,.84,.3,H-.82,.3));
    }
    for(const p of safeInset(r,.64))put(tones[2],cyl(...p,.23,H-.21,.19,.18,8));
  }

  function office({fid,ring},{role,H,floors,rise}) {
    const put=putFor(fid), side=walls(ring), long=role==='south';
    const west=role==='west', main=role==='mayor', service=long || role==='east';
    const f=west?face(side,.95,.31):face(side,.28,-.96);
    const floor=H/floors, wall=service?tones[2]:cream;
    put(matAndesite,ext([ring],-.15,.31));
    put(glass,ext([safeInset(ring,.8)],.3,H-.38));
    for(let i=1;i<floors;i++){
      const y=i*floor;
      put(wall,ext([safeInset(ring,.14)],y-.49,y+.84));
      put(white,ext([offR(ring,.23)],y+.65,y+.88));
      if(west || main) put(tones[0],ext([offR(ring,.08)],y-.54,y-.36));
    }
    for(const g of side){
      const n=Math.max(1,Math.round(g.span/(service?4.65:4.22)));
      const step=(g.span-(long?1.47:.84))/n;
      for(let i=0;i<=n;i++){
        const u=(i-n/2)*step, end=i===0||i===n;
        const core=service&&n>6&&!end&&i%6===2;
        if(g===f&&Math.abs(u)<(main?10.9:3.5))continue;
        const w=core?2.86:end?1.34:west?.83:service?.52:1.16;
        put(core?tones[0]:wall,box(g,u,long?-.44:-.32,.29,w,H-.46,long?1.01:1.13));
        if(core){
          put(iron,box(g,u,.25,1.14,1.48,H-2.6,.22));
          for(let j=1;j<floors;j++)
            put(cream,box(g,u,.37,j*floor-.1,1.66,.31,.28));
        }
        if(i<n&&step>2.4)
          put(deck,box(g,u+step/2,-.72,.31,.135,H-.59,.22));
      }
      if(g!==f&&g.span>9) put(tones[0],box(g,0,-.39,.29,g.span-1.44,.56,.98));
    }
    put(white,ext([ring],H-.64,H));
    if(service) services(put,ring,H,long);
    else tiled(put,ring,H,rise,main?10.62:12.64,main?roofRed:maroon,.53);
    if(main)mayor(put,f,fid);
    else {
      const w=west?8.84:7.65, d=west?3.21:2.55;
      lobby(put,f,w,d,3.04);
      put(cream,box(f,0,d/2-.35,2.96,w+.71,.32,d+.92));
      put(west?brick:matAndesite,box(f,0,d+.12,2.93,w+.8,.39,.23));
      for(const s of [-1,1]){
        put(wall,box(f,s*(w/2-.27),d-.38,-.15,.33,3.15,.38));
        put(white,box(f,s*(w/2-.31),-.31,3.13,.45,H-3.33,1.21));
      }
      for(const s of [-1,0,1])put(iron,box(f,s*1.76,-.65,3.35,.13,H-3.61,.32));
    }
    return put;
  }
  return { office, mosque, gallery };
}
