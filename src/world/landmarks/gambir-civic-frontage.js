import * as THREE from 'three';
import { civicKit } from './civic-kit.js';
import { ParcelOccupancyLedger, registerParcelExclusion } from '../arch/parcel-ledger.js';
import { parkVehicle } from '../../sim/parked-cars.js';

// Tanah Abang I, south / right of w1109106083 heading east. Side lane
// w594008588, not the arterial, serves Al Hidayah and the two notaries.
// Sources reviewed 2026-12-13:
// • Camat: five storeys, orange gateway, paired round columns and lettering.
//   https://ppid.jakarta.go.id/download/3pdTp64TPp1737434135#page=33
//   https://megapolitan.kompas.com/read/2018/01/18/18231471/camat-gambir-jadi-percontohan-jakarta-satu-karena-kompleksitasnya
// • Clinic: supersede old 3-storey record with replacement opened June 2022.
//   https://m.beritajakarta.id/read/101452/Gedung%20Baru%20Puskesmas%20Kecamatan%20Gambir%20Diresmikan
//   https://idalamat.com/images/addresses/6808073-puskesmas-kecamatan-gambir-jakarta-pusat-dki-jakarta.jpg
//   https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=-6.17050,106.81925&heading=120 (Apr 2025)
// • https://nawilis.com/lokasi-kontak lists two Tanah Abang I workshops.
//   n6251586088 lies in w501954790; no branch number inferred. n14320257601
//   and n14320254101 lie within the two notary hosts, not in the mosque.
// Footprints and stated uses anchored to compiled OSM/Overture. Roof equipment,
// frontage geometry, minor roof types, bay counts and exact heights INFERRED.
// Unknown units remain unnamed and unbranded. No imported imagery or textures.
export const GAMBIR_CIVIC_CURATION = {
  w334811233: { n: 'Kantor Kecamatan Gambir', h: 19, st: 3, t: 'subdistrict_office', own: true, note: 'Lima lantai, portiko jingga menghadap Jl. Tanah Abang I. Tinggi dan sisi servis taksiran.' },
  ov_541fa00851: { n: '', h: 3.5, st: 0, t: 'roof', own: true, note: 'Jejak kecil di pelataran kecamatan. Fungsi naungan diperkirakan.' },
  w496643323: { n: 'Puskesmas Gambir', h: 20, st: 3, t: 'clinic', own: true, note: 'Gedung pengganti tahun 2022, lima lantai. Sisi hijau, kanopi, dan ambang klinik. Tinggi taksiran.' },
  w501954792: { n: 'Mushola Al Hidayah', h: 7.4, st: 1, t: 'mosque', own: true, note: 'Satu lantai di jalan lingkungan. Bentuk atap, serambi dan tinggi taksiran.' },
  w501954800: { n: '', h: 10.5, st: 0, t: '', own: true, note: 'Muka lahan timur klinik. Fungsi belum terverifikasi; teras dan tinggi taksiran.' },
  w501954798: { n: '', h: 7, st: 1, t: '', own: true, note: 'Deret Tanah Abang I. Bentuk atap dan tinggi taksiran.' },
  w501954796: { n: '', h: 7, st: 1, t: '', own: true, note: 'Deret Tanah Abang I. Serambi dan tinggi taksiran.' },
  w501954790: { n: 'Nawilis Tire', h: 7.6, st: 0, t: 'commercial', own: true, note: 'POI n6251586088 di dalam tapak. Bukaan servis dan tinggi taksiran.' },
  w501954791: { n: 'Notaris PPAT', h: 3.8, st: 0, t: 'office', own: true, note: 'POI n14320254101 di dalam tapak timur musala. Tinggi taksiran.' },
  w501954794: { n: 'Notaris PPAT', h: 7.2, st: 1, t: 'office', own: true, note: 'POI n14320257601 di dalam tapak barat musala. Tinggi taksiran.' },
  w501954795: { n: '', h: 10.5, st: 0, t: '', own: true, note: 'Bangunan gang di belakang deret depan. Tinggi dan tata servis taksiran.' },
  w501954793: { n: '', h: 7, st: 0, t: '', own: true, note: 'Jejak kecil tepi gang. Pintu masuk samping dan tinggi taksiran.' },
};

export function initGambirCivicFrontage(ctx) {
  const { LMK, addDet, matAndesite: slate, matTerra: tile, spbuRed: red, spbuYel: amber } = ctx;
  const { box, cyl, edges, ext, safeInset, offR, hollowParapet, polyLimasan } = ctx.LK;
  const { cream, white, iron, glass, teal, gothic, deck, pave, tones, brick, soil, text, upright, solid, outward } = civicKit(ctx);
  const green = solid(0x54aa73,'gambirClinic'), orange = solid(0xc97941,'gambirCamat');
  const shrubs = [];
  // Octagonal corners are not a reason to rotate the whole elevation.
  // The longest edge facing the street is stable across ring order changes.
  const front = ring => {
    const e = edges(ring).filter(t=>t.n[1]<-.8).sort((a,b)=>b.l-a.l)[0];
    return { ...outward(e,ring), width:e.l };
  };
  const model = ({fid,ring}) => {
    const put = (m,g)=>LMK.put(m,g,fid);
    const part = (m,f,...dims)=>put(m,box(f,...dims));
    return { put, part, f:front(ring), ring, fid };
  };
  function bed({part,f},u,v,w,d) {
    part(tones[2],f,u,v,.2,w,.36,d);
    part(soil,f,u,v,.56,w-.23,.07,d-.2);
    const n = Math.max(1,Math.floor(d/.89));
    for(let i=0;i<n;i++) {
      const [x,z]=f.P(u,v+((i+.5)/n-.5)*(d-.35));
      shrubs.push([x,.63,z,i*.96,.75,.75,.78,.16,.44,.15,i%3?'shrubPucuk':'shrubGrass']);
    }
  }
  function entry({part,f},u,w) {
    part(glass,f,u,-.32,.23,w,2.75,.48);
    for(const t of [-.49,0,.49]) part(iron,f,u+w*t,-.04,.23,.1,2.78,.16);
    part(tones[2],f,u,f.width<6?-.29:.19,.1,w+.16,.16,1.26);
    for(const s of [-1,1]) part(cream,f,u+.16*s,.07,1.19,.048,.58,.09);
  }
  function bay({part,f},u,v,kind='car') {
    const bike = kind==='moto', hw=bike ? .52:1.29, len=bike?2.15:5.04;
    parkVehicle(ctx,...f.P(u,v),f.ry-Math.PI/2,.21,kind);
    for(const s of [-1,1]) part(white,f,u+hw*s,v,.21,.085,.052,len);
    part(slate,f,u,v-len/2,.21,hw*1.24,.18,.21);
  }
  // A cut at the real rear corner keeps the end of service road w594008587 open.
  function camatRing(ring) {
    return ring.flatMap(([x,z],i)=>{
      if(Math.hypot(x+932.5,z+1405)>.45) return [[x,z]];
      return [-1,1].map(s=>{
        const [p,q]=ring[(i+s+ring.length)%ring.length], a=2.8/Math.hypot(x-p,z-q);
        return [x+(p-x)*a,z+(q-z)*a];
      });
    });
  }
  function agency(obj,clinic) {
    const { put, part, f, fid, ring } = obj;
    const walls = safeInset(clinic?ring:camatRing(ring),.52);
    const top = clinic?17.85:17.1, step=top/5;
    put(slate,ext([offR(walls,.19)],-.18,.28));
    put(clinic?teal:glass,ext([safeInset(walls,.34)],.28,top-.19));
    for(let i=0;i<5;i++) {
      const y=step*i;
      if(i) put(clinic?cream:white,ext([walls],y-.24,y+.86));
      put(clinic?white:cream,ext([offR(walls,.12)],y+step-.48,y+step-.29));
    }
    for(const e of edges(walls,2)) {
      const side=outward(e,walls), n=Math.max(1,Math.round(e.l/(clinic?3.8:4.2)));
      const face = e.n[1]<-.8;
      for(let i=0;i<=n;i++) {
        const u=e.l*(i/n-.5), end=i===0||i===n;
        const tint=clinic&&(end||(!face&&i%4===1))?green:cream;
        part(tint,side,u,-.09,.25,end ? .68 : face ? .49:.38,top-.39,.82);
        if(i<n) part(iron,side,u+e.l/(2*n),-.29,.28,.09,top-.63,.15);
      }
    }
    put(deck,ext([walls],top-.29,top));
    put(white,hollowParapet(walls,top,top+.65,.13,.27));
    put(tones[2],hollowParapet(walls,top+.65,top+.79,.19,.37));
    // Set-back stair enclosure and louvres, not a stock rooftop garden.
    const svc=clinic?-32:-12, crown=clinic?20:19;
    part(tones[2],f,-3.4,svc,top,4.6,crown-top-.17,4.1);
    part(white,f,-3.4,svc,crown-.17,5.05,.17,4.46);
    for(let j=0;j<4;j++) part(slate,f,-3.4,svc+2.05,top+.39+j*.23,2.65,.13,.24);
    for(const u of [1.6,3.75]) {
      part(slate,f,u,svc,top,1.84,.22,2.32);
      part(tones[2],f,u,svc,top+.22,1.62,.84,2.1);
      put(iron,cyl(...f.P(u,svc),top+1.06,.095,.59,.59,12));
    }
    if(clinic) {
      entry(obj,0,4.2);
      for(const s of [-1,1]) {
        part(green,f,s*5.69,-.21,.26,2.22,19.07,1.05);
        part(cream,f,s*4.47,.27,3.83,.28,15.5,.52);
        part(white,f,s*4.92,2.55,.19,.39,3.06,.41);
        part(gothic,f,s*5.71,.36,4,.16,15.02,.24);
      }
      for(let i=1;i<5;i++) part(cream,f,0,.04,step*i-.19,8.78,.78,.72);
      part(green,f,0,.01,17.21,12.93,1.55,.78);
      part(white,f,0,.01,18.76,13.19,.16,1.03);
      part(iron,f,0,1,3.14,10.8,.17,3.88);
      part(cream,f,0,1,3.31,10.96,.47,3.9);
      part(green,f,0,2.93,3.29,10.99,.51,.16);
      // Clinic name, ambulance parking and planting belong to the apron builder.
      return;
    }
    entry(obj,4.8,4.72);
    for(const u of [1.97,7.63]) {
      const [x,z]=f.P(u,1.69);
      put(white,cyl(x,z,.19,.48,.46,.42,12));
      put(cream,cyl(x,z,.67,3.51,.33,.27,12));
      put(white,cyl(x,z,4.18,.36,.31,.49,12));
    }
    part(orange,f,4.8,.49,4.54,7.94,2.28,3.27);
    part(white,f,4.8,.51,6.82,8.34,.28,3.49);
    part(slate,f,4.8,.55,7.1,8.45,.15,3.6);
    text(iron,'KANTOR CAMAT',f,4.8,2.125,5.46,.48,fid,.087);
    text(iron,'GAMBIR',f,4.8,2.125,4.84,.43,fid,.087);
    // Small raised Jakarta monument motif over the lettering.
    put(cream,upright(f,[[4.46,6.02],[5.14,6.02],[5.14,6.52],[4.8,6.73],[4.46,6.52]],.1,2.117));
    part(gothic,f,4.8,2.24,6.11,.12,.38,.085);
    part(gothic,f,4.8,2.24,6.1,.41,.08,.12);
    const clear = new ParcelOccupancyLedger(f.width,20.6);
    clear.reserveForce(2.28,7.32,0,20.6,'entry');
    clear.reserveForce(-9.46,1.26,2.5,6.23,'shelter');
    part(pave,f,.15,10.15,-.15,21.4,.36,20.9);
    part(tones[2],f,4.8,8.7,.207,2.24,.053,16.2);
    for(const u of [-7.54,-4.55,-1.56]) if(clear.tryReserve(u-1.33,u+1.33,7.1,12.42,'car_bay')) bay(obj,u,9.77);
    for(const u of [-9.67,9.39]) if(clear.tryReserve(u-.8,u+.8,13.12,17.95,'planting')) bed(obj,u,15.5,1.45,4.72);
    registerParcelExclusion(ctx,...f.P(.15,10.15),10.7,10.45,f.a,'gambir-camat');
  }
  addDet('w334811233',b=>agency(model(b),false));
  addDet('w496643323',b=>agency(model(b),true));
  addDet('ov_541fa00851',b=>{
    const { f, put, part, ring } = model(b);
    for(const u of [-4.65,0,4.65]) for(const v of [-.4,-2.75]) part(iron,f,u,v,.18,.135,2.96,.14);
    put(iron,ext([safeInset(ring,.14)],3.14,3.28));
    put(slate,ext([safeInset(ring,.07)],3.28,3.5));
  });

  // Single continuous ruko apron. Its shared internal drive joins both
  // dropped shoulders; the access strip, not the sidewalk, owns the bays.
  function sharedCourt(obj) {
    const { put, f, part } = obj;
    // Trim against w1109106083, including its filleted east end. Corners
    // follow the four real faces, not the clinic frontage to the west.
    const court = [[-901.94,-1423.62],[-896.83,-1437.01],[-854.13,-1420.15],
      [-850.37,-1417.35],[-852.94,-1407.7],[-860.47,-1410.19],[-862.44,-1410.19],[-872.94,-1414.19],[-887.44,-1418.69]];
    put(pave,ext([court],-.15,.21));
    registerParcelExclusion(ctx,...f.P(-16,6.05),22.9,6.1,f.a,'gambir-frontage');
    // Keep the two driveway axes at -882/-859 free of vehicles and trees.
    const clear = new ParcelOccupancyLedger(50,13);
    clear.reserveForce(-13,-4.71,0,14,'entry');
    clear.reserveForce(-37,-27.49,0,14,'workshop');
    clear.reserveForce(-43,6.5,7.45,12.5,'drive');
    clear.reserveForce(-1.4,1.4,0,7.45,'door');
    clear.reserveForce(-16.95,-13.45,0,7.45,'door');
    clear.reserveForce(-27.6,-24.65,0,7.45,'door');
    for(const u of [4.15,-19.31,-22.4]) {
      if(clear.tryReserve(u-1.34,u+1.34,2.18,7.32,'car_bay')) bay(obj,u,4.76);
    }
    for(const u of [-3.93,-2.57]) if(clear.tryReserve(u-.55,u+.55,2.08,4.36,'moto')) bay(obj,u,3.21,'moto');
    for(const u of [6.25,-23.99]) if(clear.tryReserve(u-.54,u+.54,2.21,6.72,'bed')) bed(obj,u,4.45,1.04,4.4);
    // Closed drain near the lintel run. Never extend it across the curb.
    part(slate,f,-11,1.45,.21,32,.051,.21);
    for(let i=0;i<12;i++) part(tones[2],f,4-i*2.75,1.45,.261,.1,.042,.235);
  }
  function row(obj, {h,levels,wall,hip=false,workshop=false,notary=false,compact=false,arcade=false}) {
    const {ring,put,part,f,fid}=obj, small = f.width<6;
    const roof = h-(hip?1.37:small ? .39:.84), step=roof/levels;
    const walls=safeInset(ring,small ? .29:.41), frontWidth=f.width-.74;
    // Recess the service opening into the actual floorplate, leave the
    // return walls around its two jambs, and keep a full upper showroom.
    put(slate,ext([offR(walls,.12)],-.15,.25));
    if(workshop) {
      const rear=walls.map(([x,z])=>{
        const v=(x-f.cx)*f.v[0]+(z-f.cz)*f.v[1];
        return v> -1 ? [x-5.35*f.v[0],z-5.35*f.v[1]] : [x,z];
      });
      put(iron,ext([rear],.25,3.33));
      put(cream,ext([walls],3.33,roof));
      for(const s of [-1,1]) {
        part(slate,f,3.18*s,-3.11,.25,.47,3.08,5.57);
        part(red,f,s*2.85,-.42,.25,.36,3.08,.57);
        part(amber,f,s*2.53,-3.2,.26,.17,.055,5.13);
        part(red,f,s*1.62,-3.84,.24,.24,2.8,.36);
        part(slate,f,s*1.18,-3.84,.24,1.05,.24,.34);
      }
      for(let i=0;i<3;i++) {
        const [x,z]=f.P(-2.22,-1.18);
        put(iron,new THREE.TorusGeometry(.274,.11,5,12).rotateX(Math.PI/2).translate(x,.37+i*.237,z));
      }
      part(red,f,0,-.26,3.16,7.02,1.54,.75);
      part(amber,f,0,.13,3.19,7.05,.2,.11);
      text(white,'NAWILIS',f,0,.115,3.64,.71,fid,.094);
      part(amber,f,0,-.23,6.25,7,.59,.61);
      part(iron,f,0,-.32,4.7,6.55,1.55,.24);
      for(let j=0;j<4;j++) part(teal,f,(j-1.5)*1.58,-.20,4.78,1.44,1.36,.17);
      part(pave,f,0,.19,-.14,6.38,.38,1.31);
    } else {
      put(wall,ext([walls],.25,roof));
      entry(obj,0,Math.min(3.21,frontWidth*.63));
      if(!compact) {
        const d=notary?1.37:1.75;
        const canopy=Math.min(frontWidth,notary?5.32:arcade?frontWidth*.91:8.73);
        part(iron,f,0,d/2-.31,2.91,canopy,.15,d+.36);
        part(arcade?brick:tones[2],f,0,d/2-.27,3.06,canopy+.13,.35,d+.5);
        if(notary) text(iron,'NOTARIS',f,0,d-.02,3.095,.275,fid,.073);
        for(const s of [-1,1]) {
          part(slate,f,s*(canopy/2-.19),d-.32,.13,.195,2.8,.25);
          if(frontWidth>7) {
            part(glass,f,s*frontWidth*.29,-.38,.72,frontWidth*.23,1.86,.24);
            part(iron,f,s*frontWidth*.29,-.26,.72,.09,1.86,.16);
            part(cream,f,s*frontWidth*.29,-.28,.58,frontWidth*.23+.19,.14,.5);
          }
        }
      }
      if(!arcade) {
        const d=compact ? .37:notary?3.16:4.11;
        part(pave,f,0,d/2-.24,-.17,Math.min(frontWidth,6.14),.39,d+.39);
        if(!compact&&frontWidth>6.5) bed(obj,-2.48,2,.94,1.43);
      }
    }
    for(const e of edges(walls,1.5)) {
      const face=e.n[1]<-.8;
      if(workshop&&face) continue;
      const side=outward(e,walls), count=Math.max(1,Math.round(e.l/(face?3.24:4.92)));
      const span=e.l/count;
      for(let k=face||workshop?1:0;k<levels;k++) {
        const y=k*step+(face ? .77:1.19);
        for(let j=0;j<count;j++) {
          const u=(j+.5)*span-e.l/2;
          const w=span*(face ? .7:.46);
          part(face?teal:glass,side,u,.018,y,w,face?1.57:1.25,.16);
          part(tones[2],side,u,.06,y-.18,w+.18,.18,.27);
          if(face) {
            part(iron,side,u,.12,y,.085,1.57,.125);
            part(wall,side,u,.23,y+1.58,w+.36,.17,.68);
          }
        }
      }
    }
    put(tones[2],ext([offR(walls,.12)],roof-.18,roof+.045));
    if(hip) {
      put(tile,polyLimasan(walls,roof+.045,1.285,.14,Math.min(frontWidth*.38,5),4));
    } else {
      put(deck,ext([safeInset(walls,.08)],roof+.045,roof+.118));
      put(wall,hollowParapet(walls,roof+.05,roof+(small ? .29:.46),.025,.19));
      if(!small) {
        // Raised monitor with a recessed skylight and two mullions.
        part(slate,f,0,-6.6,roof+.118,3.14,.49,2.37);
        part(glass,f,0,-6.6,roof+.608,2.87,.14,2.08);
        for(const u of [-.49,.49]) part(white,f,u,-6.6,h-.12,.115,.12,2.16);
      } else put(cream,hollowParapet(walls,h-.1,h,.068,.26));
    }
  }
  addDet('w501954800',b=>{
    const obj=model(b);
    sharedCourt(obj);
    row(obj,{h:10.5,levels:3,wall:white,arcade:true});
  });
  addDet('w501954798',b=>row(model(b),{h:7,levels:2,wall:cream,hip:true,arcade:true}));
  addDet('w501954796',b=>row(model(b),{h:7,levels:2,wall:tones[2],hip:true,arcade:true}));
  addDet('w501954790',b=>row(model(b),{h:7.6,levels:2,wall:cream,workshop:true}));
  addDet('w501954791',b=>row(model(b),{h:3.8,levels:1,wall:cream,notary:true}));
  addDet('w501954794',b=>row(model(b),{h:7.2,levels:2,wall:white,notary:true,hip:true}));
  addDet('w501954795',b=>row(model(b),{h:10.5,levels:3,wall:tones[2]}));
  addDet('w501954793',b=>row(model(b),{h:7,levels:2,wall:cream,compact:true}));
  addDet('w501954792',b=>{
    const obj=model(b);
    const { put,part,f,ring,fid } = obj;
    const walls=safeInset(ring,.61);
    put(tones[2],ext([offR(walls,.37)],-.15,.32));
    put(cream,ext([walls],.32,3.61));
    put(white,ext([offR(walls,.26)],3.61,3.87));
    put(tile,polyLimasan(walls,3.87,1.51,.27,4.8,4));
    // Maintain the single-level green dome silhouette in the user's
    // source view; the drum, finial and verandah are fitted, not surveyed.
    const [x,z]=f.P(0,-7.77);
    put(white,cyl(x,z,5.21,.39,2.7,2.67,20));
    put(gothic,new THREE.SphereGeometry(2.64,20,8,0,Math.PI*2,0,Math.PI/2).scale(1,.59,1).translate(x,5.6,z));
    put(ctx.goldM,cyl(x,z,7.11,.29,.102,.024,8));
    for(const e of edges(walls)) {
      const side=outward(e,walls), n=Math.round(e.l/3.21);
      for(let i=0;i<n;i++) {
        const u=e.l*((i+.5)/n-.5);
        if(e.n[1]<-.8&&Math.abs(u)<3.5) continue;
        part(teal,side,u,.012,.86,1.44,1.89,.18);
        part(white,side,u,.13,.72,.105,2.11,.19);
        part(cream,side,u,.17,2.78,1.74,.16,.61);
      }
    }
    part(pave,f,0,1.51,-.17,17.81,.39,4.59);
    entry(obj,0,4);
    for(const u of [-6.76,-2.61,2.61,6.76]) {
      put(white,cyl(...f.P(u,1.54),.19,2.67,.15,.13,8));
      put(tones[2],cyl(...f.P(u,1.54),.19,.51,.23,.21,8));
    }
    part(white,f,0,.63,2.86,14.5,.48,2.86);
    part(gothic,f,0,.61,3.34,14.86,.17,3.03);
    text(gothic,'AL HIDAYAH',f,0,2.06,2.93,.35,fid,.09);
    for(const u of [-7.83,7.83]) bed(obj,u,1.77,1.05,2.88);
    registerParcelExclusion(ctx,...f.P(0,1.51),8.9,2.3,f.a,'gambir-musala');
  });
  if(shrubs.length) {
    if(ctx.streetStreamer?.enqueueShrubs) ctx.streetStreamer.enqueueShrubs('gambir-civic',shrubs);
    else (globalThis.__EXTRA_SHRUBS ||= []).push(...shrubs);
  }
}
