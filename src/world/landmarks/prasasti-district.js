import { createPrasastiCivic } from './prasasti-civic-polish.js';
import { parkVehicle } from '../../sim/parked-cars.js';
import * as THREE from 'three';
import { createWalikota } from './walikota-campus.js';
import { tubeBetween } from '../arch/tectonic-kernel.js';
import { civicKit } from './civic-kit.js';
import * as PP from './prasasti-plan.js';

export const PRASASTI_CURATION = {
  ov_b5ede580c3: { n: '', h: 3.95, st: 1, t: 'service', own: true, note: 'Jejak Overture di halaman utara museum. Fungsi khusus dan tinggi tidak disurvei.' },
  ov_f83d6d7efe: { n: '', h: 5.28, st: 1, t: 'museum', own: true, note: 'Jejak sayap di selatan lobi, sesuai posisi kantor pengelola pada denah koleksi. Detail dan tinggi taksiran.' },
  ov_32e11b20d6: { n: '', h: 3.73, st: 1, t: 'service', own: true, note: 'Serambi utara kompleks masjid, susunan kolom perkiraan.' },
  ov_9adc57ba0b: { n: '', h: 3.56, st: 1, t: 'service', own: true, note: 'Selasar timur kompleks masjid, fungsi khusus tidak diketahui.' },
  w199031142: { n: 'Museum Taman Prasasti', h: 8.5, st: 1, t: 'museum', own: true, note: 'Museum Taman Prasasti, bekas pemakaman Kebon Jahe Kober (dibuka sebagai museum 1977): portiko Doria putih berpedimen di Jl. Tanah Abang I, pilar PRASASTI bermahkota patung malaikat, taman nisan kolonial rindang.' },
  w28934614: { n: 'Kantor Wali Kota Administrasi Jakarta Pusat', h: 28, st: 3, t: 'townhall', own: true, note: 'Blok A, tujuh lantai: muka kaca gelap berbingkai terakota, huruf timbul, pendopo jemput dan plaza bintang di utara.' },
  w28934615: { n: 'PTSP Jakarta Pusat', h: 9, st: 2, t: 'government_office', own: true, note: 'Gedung pelayanan PTSP Kota Jakarta Pusat beratap limasan marun di sisi parkir timur.' },
  w155115575: { n: 'Masjid Jami Al-Fauz', h: 21.82, st: 1, t: 'mosque', own: true, note: 'Masjid kompleks Wali Kota: deretan lengkung lancip, kisi diagonal, limasan merah dan menara persegi. Ketinggian taksiran.' },
  w496643335: { n: 'Gedung Suku Dinas Kota Administrasi Jakarta Pusat', h: 17.5, st: 3, t: 'government_office', own: true, note: 'Sayap barat kompleks Wali Kota beratap limasan marun memanjang.' },
  w496804898: { n: 'Suku Dinas Pendidikan Jakarta Pusat', h: 21, st: 3, t: 'government_office', own: true, note: 'Blok selatan kompleks Wali Kota beratap dak beton abu.' },
  w496804897: { n: 'Suku Dinas Perumahan Rakyat Jakarta Pusat', h: 21, st: 3, t: 'government_office', own: true, note: 'Blok tenggara kompleks Wali Kota beratap dak beton.' },
  w496643318: { n: 'Kantor Perpustakaan dan Arsip Jakarta Pusat', h: 20, st: 3, t: 'government_office', own: true, note: 'Perpustakaan Jakarta Pusat, Jl. Tanah Abang I: empat lantai, dinding tirai kaca teal, kanopi miring bertali baja, tangga granit, panel surya.' },
  w493649864: { n: 'KONI DKI Jakarta · GOR Kebon Jahe', h: 10.5, st: 2, t: 'government_office', own: true, note: 'Hall beratap lengkung putih dan kantor KONI di tepi utara Taman Prasasti.' },
  w493649866: { n: 'GOR Kebon Jahe · Sayap Kolam Renang', h: 9, st: 2, t: 'government_office', own: true, note: 'Sayap panjang beratap gelap di sisi timur kolam renang.' },
  w493649865: { n: 'Gedung Tenis Meja Kebon Jahe', h: 9.5, st: 2, t: 'government_office', own: true, note: 'Hall olahraga beratap limasan marun.' },
  w501954780: { n: 'Kolam Renang Anak GOR Kebon Jahe', h: 1, st: 1, t: 'government_office', own: true, note: 'OSM menandai bangunan; citra satelit 2026 memperlihatkan kolam renang.' },
};

export function initPrasastiDistrict(ctx) {
  const { LMK, addDet, box, cyl, edges, ext, goldM, lampLM, matAndesite, matSolar, stoneLM, w1Pool } = ctx;
  const { frame, hollowParapet, offR, polyLimasan, safeInset } = ctx.LK;
  const { angel, asph, brick, car, carMats, cream, deck, fenceRun, glass, gothic, hedge, iron, kerb, lantern, marble, maroon, outFrame, path, pave, rectRing, soil, solid, teal, text, tones, turf, white } = civicKit(ctx);
  const G = (o = PP.ORIGIN, a = PP.A) => frame(o[0], o[1], a);

  // This central task precedes streetFurniture. Use the native boot intake,
  // not landmark proxies. In a replay with an active streamer use its deduped cells.
  const shrubs = [];
  function plant([x,z],y,s,h,kind) {
    const phase=ctx.hj?.(x,z) ?? 0.5;
    shrubs.push([x,y,z,phase*6.28,s,h,s,0.18,0.46+phase*0.09,0.17,kind]);
  }

  // The two interior Overture records are real source IDs. Claim each
  // explicitly instead of filtering all buildings inside a guessed rectangle.
  // The collection plan identifies service rooms in the north and management
  // south of the lobby. Individual room assignments and dimensions are inferred.
  addDet('ov_b5ede580c3', ({fid,ring}) => {
    const put=(m,g)=>LMK.put(m,g,fid);
    put(tones[1],ext([ring],-0.15,0.44));
    put(cream,ext([safeInset(ring,0.13)],0.44,3.05));
    put(white,ext([offR(ring,0.22)],3.05,3.22));
    put(deck,polyLimasan(ring,3.22,0.73,0.28,2.48,3));
    for (const e of edges(ring,3)) {
      if (e.n[0]>0.88) {
        put(iron,box(e.fr,e.l*0.35,0.07,0.44,1.15,2.16,0.19));
        put(tones[2],box(e.fr,e.l*0.35,-0.27,0.12,1.6,0.21,0.66));
        for(let i=0;i<3;i++) put(stoneLM,box(e.fr,e.l*0.73,-0.025,1.96+i*0.17,1.17,0.09,0.15));
      }
      for(const u of [0.27,e.l-0.27]) put(white,box(e.fr,u,0.11,0.44,0.24,2.61,0.2));
    }
  });
  addDet('ov_f83d6d7efe', ({fid,ring}) => {
    const put=(m,g)=>LMK.put(m,g,fid);
    put(stoneLM,ext([ring],-0.15,0.45));
    put(white,ext([safeInset(ring,0.22)],0.45,3.49));
    put(cream,ext([ring],3.49,3.67));
    put(maroon,polyLimasan(ring,3.67,1.61,0.19,5.8,4));
    for(const e of edges(ring,5)) {
      if (e.n[1]<-0.9) continue; // narrow seam to main hall
      const elem=(m,u,v,y,w,h,d)=>put(m,box(e.fr,u,v,y,w,h,d));
      const step=(e.l-0.66)/5;
      for(let i=0; i<6; i++) elem(cream,0.33+step*i,0.13,0.45,0.27,3.04,0.26);
      for(let i=0; i<5; i++) {
        const u=0.33+step*(i+0.5);
        if(i===2 && e.n[0]>0.9) {
          elem(iron,u,0.16,0.45,1.6,2.48,0.14);
          elem(tones[1],u,-0.36,0.13,2.08,0.21,0.74);
          elem(white,u,-0.4,2.96,2.4,0.13,1.12);
          for(const d of [-0.66,0.66]) elem(cream,u+d,-0.25,2.74,0.09,0.24,0.8);
        } else {
          elem(glass,u,0.15,1.21,1.37,1.72,0.16);
          elem(white,u,0.043,1.2,0.084,1.73,0.13);
          elem(white,u,0.043,2.51,1.42,0.076,0.13);
          elem(tones[2],u,0.028,1.1,1.59,0.12,0.34);
        }
      }
    }
  });

  /* 1) MUSEUM: Doric gable portico and hall */
  addDet('w199031142', ({ fid, ring }) => {
    const put = (m, g) => LMK.put(m, g, fid), F = G(), hl = 10.9, hw = 7.05, P = 6.2, yB = 0.5, yC = 4.9, yE = 6.1, yR = 9.2;
    put(matAndesite, ext([ring], -0.15, yB)); put(stoneLM, box(F, hl + P / 2, 0, -0.15, P, yB + 0.15, hw * 2 + 0.6));
    put(white, box(F, -1.5, hw - 0.2, yB, hl * 2 - 3, yE - yB, 0.4)); put(white, box(F, -1.5, -hw + 0.2, yB, hl * 2 - 3, yE - yB, 0.4));
    // The museum is entered through the hall. Leave both the centre bay and
    // the western garden threshold physically open, including under the lintel.
    const { opening, hallEnd, gardenEnd } = PP.ENTRY;
    const wing = hw - 0.3 - opening / 2;
    for (const sign of [-1,1]) {
      put(white,box(F,hallEnd+0.2,sign*(opening+wing)/2,yB,0.4,yE-yB,wing));
      put(cream,box(F,hallEnd-0.09,sign*(opening/2+0.13),yB,0.23,3.7,0.26));
      put(stoneLM,box(F,hallEnd-0.09,sign*(opening/2+0.13),yB,0.35,0.44,0.37));
      put(iron,box(F,hallEnd+0.17,sign*(opening/2+0.03),yB,0.11,3.24,0.08));
    }
    put(white,box(F,hallEnd+0.2,0,3.82,0.4,yE-3.82,opening));
    put(cream,box(F,hallEnd-0.09,0,3.81,0.23,0.29,opening+0.52));
    put(stoneLM,box(F,(hallEnd+gardenEnd)/2,0,0.05,hallEnd-gardenEnd,0.26,opening+0.6));
    for (const [u,y,w] of [[-11.28,0.43,0.78],[-11.95,0.37,0.56],[17.39,0.41,0.58],[17.97,0.32,0.58]]) {
      put(tones[2],box(F,u,0,0.13,w,y-0.13,opening+0.18));
    }
    for (const s of [-1, 1]) { put(white, box(F, hl - 3.2, s * 4.9, yB, 0.4, yC - yB + 0.5, 4.2)); for (const u of [-6, -2, 2]) { put(glass, box(F, u, s * (hw - 0.02), yB + 1.2, 1.6, 2.4, 0.08)); put(cream, box(F, u, s * (hw + 0.06), yB + 3.65, 2, 0.18, 0.16)); } }
    for (const u of [hl + P - 0.8, hl + 0.6]) for (const v of [-6.3, -4.5, 4.5, 6.3]) {
      const [x, z] = F.P(u, v);
      put(iron, cyl(x, z, yB, 0.35, 0.6, 0.58, 14)); put(white, cyl(x, z, yB + 0.35, yC - yB - 0.65, 0.54, 0.42, 14));
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; put(white, cyl(x + Math.cos(a) * 0.47, z + Math.sin(a) * 0.47, yB + 0.4, yC - yB - 0.75, 0.07, 0.05, 4)); }
      put(white, cyl(x, z, yC - 0.3, 0.18, 0.44, 0.62, 14)); put(white, box(F, u, v, yC - 0.12, 1.3, 0.14, 1.3));
    }
    const uF = hl + P - 0.3;
    for (const v of [-hw + 0.5, hw - 0.5]) put(white, box(F, (uF + hl - 3) / 2, v, yC, uF - hl + 3, yE - yC, 0.9));
    put(white, box(F, uF - 0.5, 0, yC, 1, yE - yC, hw * 2)); put(white, box(F, uF - 0.35, 0, yE, 1.6, 0.25, hw * 2 + 0.9));
    for (let v = -hw + 0.4; v < hw; v += 0.95) put(white, box(F, uF + 0.06, v, yC + 0.5, 0.12, 0.5, 0.42));
    const tri = new THREE.Shape([[-hw - 0.2, 0], [hw + 0.2, 0], [0, yR - yE - 0.25]].map(p => new THREE.Vector2(...p)));
    const [ex, ez] = F.P(uF, 0), ef = outFrame(ex, ez, F.u[0], F.u[1]);
    put(white, new THREE.ExtrudeGeometry(tri, { depth: 0.6, bevelEnabled: false }).translate(0, yE + 0.25, -0.75).applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(ef.u[0], 0, ef.u[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(ef.v[0], 0, ef.v[1]))).translate(ex, 0, ez));
    // Dark red-brown tiled ridge and a pale fascia from the street and
    // overhead at https://www.google.com/maps/@-6.17253,106.81979,159m/data=!3m1!1e3
    const L = uF + 0.4 + hl, uc = (uF + 0.4 - hl) / 2, sl = Math.hypot(hw + 0.7, yR - yE), th = Math.atan2(yR - yE, hw + 0.7), [rx, rz] = F.P(uc, 0);
    for (const s of [-1, 1]) {
      put(maroon, new THREE.BoxGeometry(L, 0.22, sl).rotateX(s * th).translate(0, (yE + yR) / 2 + 0.22, s * (hw + 0.7) / 2).rotateY(F.ry).translate(rx, 0, rz));
      put(white, new THREE.BoxGeometry(0.5, 0.4, sl + 0.2).rotateX(s * th).translate(uF + 0.2 - uc, (yE + yR) / 2 + 0.3, s * (hw + 0.7) / 2).rotateY(F.ry).translate(rx, 0, rz));
    }
    put(maroon,box(F,uc,0,yR+0.27,L+0.16,0.19,0.38));
    for (const s of [-1,1]) {
      put(cream,box(F,uc,s*(hw+0.69),yE-0.09,L,0.29,0.19));
      for (const u of [-10.4,7.54]) {
        const p=F.P(u,s*(hw+0.19));
        put(tones[2],cyl(...p,0.27,yE-0.29,0.075,0.075,8));
      }
      for (let k=1;k<19;k++) {
        const seam=new THREE.BoxGeometry(0.041,0.032,sl-0.08).rotateX(s*th);
        put(maroon,seam.translate(-L/2+k*L/19,(yE+yR)/2+0.347,s*(hw+0.7)/2).rotateY(F.ry).translate(rx,0,rz));
      }
    }
    // Framed return walls and exposed trusses make the open portico read
    // as a gallery from oblique views, without narrowing the visitor aisle.
    for (const side of [-1,1]) {
      for (const u of [-6,-2,2]) {
        put(stoneLM,box(F,u,side*(hw+0.11),1.52,2.06,0.15,0.4));
        for(const dx of [-0.86,0,0.86]) put(white,box(F,u+dx,side*(hw+0.065),1.67,0.1,2.47,0.17));
        put(white,box(F,u,side*(hw+0.065),3.44,1.72,0.08,0.16));
      }
      // Deep reveals either side of the entrance; the central opening
      // remains fully traversable. Reliefs are abstract, no invented names.
      for (const u of [-8.5,-4,0,4]) {
        put(cream,box(F,u,side*6.47,0.77,1.68,2.67,0.35));
        put(tones[1],box(F,u,side*6.25,0.94,1.44,2.26,0.15));
        put(marble,box(F,u,side*6.12,2.73,0.57,0.21,0.12));
      }
      put(cream,box(F,2.96,side*6.68,4.86,26.6,0.25,0.43));
      put(white,box(F,uc,side*7.62,5.80,L,0.14,0.26));
      // Layer the front pediment with recessed plain field and inclined cornice.
      put(cream, tubeBetween(F.P3(uF+0.2,side*6.6,6.48),F.P3(uF+0.2,0,9.05),0.115,6));
    }
    for (const u of [-9.7,-4.45,0.8,6.04,11.53,16.1]) {
      put(cream,box(F,u,0,4.95,0.22,0.25,13.1));
      for(const sign of [-1,1]) put(cream,tubeBetween(F.P3(u,sign*6.5,5.06),F.P3(u,0,8.47),0.096,6));
    }
    // Low information counter tucked into the side bay. No obstruction
    // on the gate–portico axis and no new roadside kiosk or guessed brand.
    put(iron,box(F,5.62,-4.67,0.5,1.17,0.94,3.02));
    put(tones[2],box(F,5.62,-4.67,1.44,1.36,0.14,3.21));
    for(const v of [-6.05,-3.29]) put(cream,box(F,5.81,v,1.58,0.1,1.49,0.12));
    put(glass,box(F,5.81,-4.67,1.89,0.06,1.15,2.72));
    put(iron,box(F,5.81,-4.67,3.04,0.15,0.11,2.89));
    const [pw, ph] = [G().P(hl + P + 6.2, 8.2), 5.4];
    put(stoneLM, box(frame(...pw, PP.A), 0, 0, -0.15, 1.9, 0.5, 1.9)); put(tones[1], box(frame(...pw, PP.A), 0, 0, 0.35, 1.05, ph, 1.05)); put(matAndesite, box(frame(...pw, PP.A), 0, 0, 0.35 + ph, 1.5, 0.3, 1.5)); put(matAndesite, box(frame(...pw, PP.A), 0, 0, 0.65 + ph, 1.15, 0.25, 1.15));
    angel(...pw, 0.9 + ph, 1.1, Math.PI / 2 - PP.A, fid);
    const pf = outFrame(...pw, F.u[0], F.u[1]);
    [...'PRASASTI'].forEach((ch, i) => text(goldM, ch, pf, 0, 0.54, 0.35 + ph - 0.85 - i * 0.56, 0.4, fid, 0.06));
    const D = PP.OFFICE, fo = frame(...PP.world(D.u, D.v), PP.A);
    put(white, box(fo, 0, 0, -0.15, D.lu, D.h + 0.15, D.lv)); put(maroon, polyLimasan(rectRing(fo, D.lu / 2, D.lv / 2), D.h, 2.6, 0.8, 5, 3));
    for (let u = -D.lu / 2 + 2; u < D.lu / 2; u += 3) for (const s of [-1, 1]) { if(s<0 && Math.abs(u-2.18)<1.73) continue; put(glass, box(fo, u, s * (D.lv / 2 + 0.02), 1.1, 1.4, 1.7, 0.08)); put(cream, box(fo, u, s * (D.lv / 2 + 0.08), 2.85, 1.8, 0.14, 0.2)); }
    // A recessed double door facing the approach at u=5.18, not a
    // disconnected line of windows behind the access path.
    put(iron,box(fo,2.18,-D.lv/2-0.12,0.35,1.85,2.54,0.12));
    put(white,box(fo,2.18,-D.lv/2-0.2,0.35,0.07,2.54,0.05));
    put(tones[2],box(fo,2.18,-D.lv/2-0.45,0.18,2.54,0.18,0.95));
    put(cream,box(fo,2.18,-D.lv/2-0.73,3.09,3.34,0.19,1.56));
    for(const du of [-1.43,1.43]) put(white,box(fo,2.18+du,-D.lv/2-1.27,0.16,0.18,2.94,0.18));
    // The aula faces the museum footpath rather than the adjacent road.
    // A sheltered gallery gives the entry a landing for visitors and a
    // coherent end wall facing the street, where the old wall was blank.
    const H=PP.HALL_GALLERY, lip=-D.lv/2-H.depth;
    for(const s of [-1,1]) {
      const u=s*D.lu/2;
      put(cream,box(fo,u+s*0.075,0,0.16,0.18,0.63,D.lv));
      for(const v of [-4.73,-1.6,1.6,4.73]) put(cream,box(fo,u+s*0.09,v,0.79,0.22,3.49,0.29));
      for(const v of [-3.15,0,3.15]) {
        put(glass,box(fo,u+s*0.045,v,1.11,0.11,1.89,1.79));
        put(cream,box(fo,u+s*0.19,v,1.0,0.42,0.13,2.12));
        put(white,box(fo,u+s*0.143,v,1.11,0.09,1.89,0.105));
        put(white,box(fo,u+s*0.143,v,2.47,0.09,0.09,1.79));
        put(iron,box(fo,u+s*0.18,v,3.04,0.56,0.09,2.19));
      }
      put(white,box(fo,0,s*5.12,4.11,D.lu+0.64,0.25,0.36));
    }
    for (const [a,b] of [[-10.5,0.55],[3.81,10.5]]) {
      const middle=(a+b)/2;
      put(stoneLM,box(fo,middle,-5.68,0.08,b-a,H.floor-0.08,H.depth));
      put(cream,box(fo,middle,lip+0.05,H.beam,b-a,0.23,0.21));
      put(maroon,new THREE.BoxGeometry(b-a,0.12,1.69).rotateX(-0.28)
        .translate(middle,3.49,-5.73).rotateY(fo.ry).translate(fo.cx,0,fo.cz));
      const count=Math.ceil((b-a)/3.4);
      for(let i=0;i<=count;i++) {
        const u=a+0.17+(b-a-0.34)*i/count;
        put(white,box(fo,u,lip+0.13,H.floor,0.2,H.beam-H.floor,0.23));
        put(tones[2],box(fo,u,lip+0.13,H.floor,0.34,0.46,0.34));
      }
    }
    const V = PP.PAVILION, fv = frame(...PP.world(V.u, V.v), PP.A);
    put(stoneLM, box(fv, 0, 0, -0.15, V.w, 0.55, V.w)); for (const a of [-1, 1]) for (const b of [-1, 1]) put(white, cyl(...fv.P(a * 2.9, b * 2.9), 0.4, 3, 0.2, 0.18, 10));
    put(maroon, polyLimasan(rectRing(fv, V.w / 2, V.w / 2), 3.4, 2.4, 0.5, 3.4, 3)); put(iron, box(fv, 0, 0, 1.1, 3.2, 1.3, 1.5)); put(goldM, box(fv, 0, 0, 2.4, 3.4, 0.12, 1.7));
    for (const a of [-1.2, 1.2]) for (const b of [-0.85, 0.85]) put(iron, new THREE.TorusGeometry(0.5, 0.07, 6, 14).rotateY(fv.ry).translate(...(([x, z]) => [x, 0.95, z])(fv.P(a, b))));

    // Readable carriage frame and spokes under the original carriage shelter.
    // See Jakarta's museum album: https://m.beritajakarta.id/potret-jakarta/album/8385/
    for(const u of [-1.2,1.2]) for(const v of [-0.85,0.85]) {
      for (let k=0;k<4;k++) {
        const a=k*Math.PI/4, dx=0.46*Math.cos(a), dy=0.46*Math.sin(a);
        put(iron,tubeBetween(fv.P3(u-dx,v,0.95-dy),fv.P3(u+dx,v,0.95+dy),0.033,4));
      }
      put(goldM,tubeBetween(fv.P3(u,v-0.09,0.95),fv.P3(u,v+0.09,0.95),0.088,8));
    }
    for(const v of [-0.77,0.77]) {
      put(glass,box(fv,0,v,1.58,2.98,0.63,0.045));
      for(const u of [-1.47,-0.5,0.5,1.47]) put(iron,box(fv,u,v,1.52,0.065,0.76,0.075));
    }

    /* forecourt, railing, garden ground */
    put(turf, ext([PP.POLY], -0.15, PP.Y.lawn)); put(pave, ext([PP.PLAZA], 0, 0.24)); put(brick, ext([PP.KERBSIDE], -0.15, 0.205));
    for (const W of [PP.SOUTH, PP.NORTH]) put(pave, ext([W], -0.15, PP.PAVE_Y));
    put(turf, ext([PP.GARDEN], -0.15, PP.BED_Y));
    // Retain the mapped opening. Keep the approach clear instead of
    // running a kerb or rail across the front door. Joints lie within the
    // clipped, road-clear apron; public asphalt/striping stays with roads.js.
    for (const i of [7,9]) {
      const [ax,az]=PP.POLY[i], [bx,bz]=PP.POLY[i+1];
      const len=Math.hypot(bx-ax,bz-az), f=frame(ax,az,Math.atan2(bz-az,bx-ax));
      const n=Math.floor((len-1.3)/0.88), step=(len-1.3)/n;
      for(let j=0;j<n;j++) {
        const u=0.65+(j+0.5)*step;
        put(stoneLM,box(f,u,-0.87,0.185,step-0.028,0.054,0.73));
        if(j%5===3) for(const d of [-0.17,0,0.17]) put(iron,box(f,u+d,-0.89,0.235,0.066,0.024,0.37));
      }
    }
    const [ga,gb]=PP.POLY.slice(PP.GATE_EDGE,PP.GATE_EDGE+2);
    const gate=frame((ga[0]+gb[0])/2,(ga[1]+gb[1])/2,Math.atan2(gb[1]-ga[1],gb[0]-ga[0]));
    put(pave,box(gate,0,-0.7,0.17,5.74,0.079,2.81));
    for(const t of [-1,1]) put(tones[1],box(gate,t*2.7,-0.8,0.235,0.18,0.035,2.22));
    // The museum operator lists only limited on-site parking (larger
    // public parking at KONI). An inferred motorcycle pocket, on paving
    // south of the main entry, no rows across the portico or on the road.
    const bay=PP.MOTO_BAY;
    put(tones[1],box(F,bay.u,bay.v,0.2,bay.length,0.078,bay.depth));
    for (const du of [-2.38,-1.16,1.02,2.3]) {
      parkVehicle(ctx,...F.P(bay.u+du,bay.v),F.ry+Math.PI/2,0.278,'moto',[0.18,0.21,0.24]);
    }
    // South service path and auditorium access, terminating at the court.
    for (const [u,v,w,d,y] of PP.COURT_LINKS) put(pave,box(F,u,v,0.10,w,y-0.10,d));
    for (const [u,v,w,d] of PP.COURT_BEDS) {
      put(tones[2],box(F,u,v,0.11,w,0.23,d));
      put(soil,box(F,u,v,0.34,w-0.26,0.04,d-0.26));
      const len=Math.max(w,d), n=Math.floor(len/0.95);
      for(let i=0;i<n;i++) {
        const off=((i+0.5)/n-0.5)*len;
        plant(F.P(u+(w>d?off:0),v+(w>d?0:off)),0.38,Math.min(0.78,d*0.88),0.58+i%3*0.11,i%3?'shrubGrass':'shrubPucuk');
      }
    }
    for (const [u, v] of [[16, 11], [18.6, 13]]) lantern(...PP.world(u, v), 0.24);
    for (const v of [-5.4, 0, 5.4]) put(lampLM, box(F, hl + P / 2, v, yC - 0.1, 0.5, 0.1, 0.5));
    PP.POLY.forEach((a, i) => {
      const b = PP.POLY[(i + 1) % PP.POLY.length];
      if (i !== PP.GATE_EDGE) return fenceRun(a, b, fid);
      for (const p of [a, b]) put(tones[1], box(frame(p[0], p[1], PP.A), 0, 0, -0.15, 0.8, 1.9, 0.8));
    });
    for (const [u,v] of [[12,12],[15,14]]) {
      const pt=PP.world(u,v);
      put(white,cyl(...pt,0.19,0.71,0.42,0.60,12));
      put(soil,cyl(...pt,0.897,0.03,0.52,0.52,12));
      plant(pt,0.92,0.95,0.96,'shrubPalm');
    }
    { const f = frame(...PP.world(10, 11.5), PP.A + 0.3); put(iron, new THREE.CylinderGeometry(0.17, 0.26, 2.6, 10).rotateZ(Math.PI / 2 - 0.1).rotateY(f.ry).translate(f.cx, 1.05, f.cz)); put(stoneLM, box(f, 0, 0, 0.2, 1.4, 0.55, 0.9)); }
    for (const [dir, c, w, a, b] of PP.PATHS) {
      const u = dir === 'u', f = frame(...(u ? PP.world((a + b) / 2, c) : PP.world(c, (a + b) / 2)), PP.A), l = b - a, yk = u ? PP.Y.kerbU : PP.Y.kerbV, yp = u ? PP.Y.pathU : PP.Y.pathV;
      put(kerb, box(f, 0, 0, 0, u ? l : w + 0.5, yk, u ? w + 0.5 : l)); put(path, box(f, 0, 0, 0, u ? l : w, yp, u ? w : l));
      // No bench or lamp on an intersecting route, under a roof, or in the
      // stone discs. A wider furniture envelope also keeps the ledgers free.
      const free=(s,t,r)=>{
        const [i,j]=u?[t,s]:[s,t];
        if (i>-17 || PP.DISCS.some(d=>Math.hypot(i-d.u,j-d.v)<d.r+r)) return false;
        if ((u?PP.PATH_V:PP.PATH_U).some(([c,w])=>Math.abs(t-c)<w/2+0.3+r)) return false;
        const [x,z]=PP.world(i,j);
        return PP.insideBy(PP.POLY,x,z,1+r) && !PP.TREES.some(([a,b])=>Math.hypot(a-x,b-z)<r+0.39)
          && !PP.GRAVES.some(([a,b])=>Math.hypot(a-x,b-z)<r+1.46);
      };
      for (let t=a+7;t<b-3;t+=16) {
        const s=c+w/2+0.7;
        if (free(s,t,0.2)) lantern(...(u?PP.world(t,s):PP.world(s,t)),PP.Y.lawn);
      }
      for (let t=a+13;t<b-3;t+=22) {
        const s=c-w/2-0.8;
        if (!free(s,t,0.98)) continue;
        const fb=frame(...(u?PP.world(t,s):PP.world(s,t)),PP.A+(u?0:Math.PI/2));
        for(const du of [-0.66,0.66]) put(tones[1],box(fb,du,0,0.14,0.18,0.42,0.45));
        put(stoneLM,box(fb,0,0,0.56,1.8,0.1,0.52));
      }
    }
    for (const d of PP.DISCS) {
      const [x, z] = PP.world(d.u, d.v), y = PP.Y.disc;
      put(path, cyl(x, z, 0, y, d.r, d.r, 36)); put(stoneLM, cyl(x, z, y, 0.4, 2.3, 2.2, 8)); put(stoneLM, cyl(x, z, y + 0.4, 0.35, 1.8, 1.7, 8));
      if (d.kind === 'gothic') {
        const f = frame(x, z, PP.A); let yy = y + 0.75;
        for (const [w, h] of [[2, 2.4], [1.5, 1.8], [1, 1.5]]) {
          put(gothic, box(f, 0, 0, yy, w, h, w));
          for (const a of [-1, 1]) for (const b of [-1, 1]) { const [px, pz] = f.P(a * w / 2, b * w / 2); put(gothic, cyl(px, pz, yy, h + 0.3, 0.16, 0.14, 6)); put(gothic, cyl(px, pz, yy + h + 0.3, 0.9, 0.2, 0.02, 4)); }
          put(gothic, new THREE.ConeGeometry(w * 0.42, 1, 4).rotateY(Math.PI / 4 + f.ry).translate(x, yy + h + 0.4, z));
          yy += h;
        }
        put(gothic, cyl(x, z, yy, 3, 0.5, 0.04, 8)); put(gothic, box(f, 0, 0, yy + 2.9, 0.1, 0.8, 0.1)); put(gothic, box(f, 0, 0, yy + 3.3, 0.5, 0.1, 0.1));
      } else if (d.kind === 'obelisk') { put(marble, cyl(x, z, y + 0.75, 1, 1.1, 1, 4)); put(marble, cyl(x, z, y + 1.75, 4.8, 0.75, 0.42, 4)); put(marble, cyl(x, z, y + 6.55, 0.7, 0.42, 0.02, 4)); }
      else { put(marble, cyl(x, z, y + 0.75, 1.3, 0.75, 0.65, 8)); angel(x, z, y + 2.05, 1.5, 0.5, fid); }
      // Keep all four approaches free. The native leaf cards are rooted
      // in soil outside the crossing, rather than balls in the footpath.
      for (const a of [-1,1]) for (const b of [-1,1]) {
        const pt=PP.world(d.u+a*2.38,d.v+b*2.38);
        put(soil,cyl(...pt,y-0.02,0.08,0.51,0.47,12));
        plant(pt,y+0.06,0.7,0.63,(a===b?'shrubPucuk':'shrubGrass'));
      }
    }
    for (const [x, z, k, s, tone] of PP.GRAVES) {
      const f = frame(x, z, PP.A + (k === 1 ? 0.06 : 0)), m = tones[tone], y = PP.Y.lawn, [px, pz] = [x, z];
      if (k === 0) { put(tones[1], box(f, 0, 0, 0.05, 2.5 * s, 0.35, 1.25 * s)); put(m, box(f, 0, 0, 0.4, 2.2 * s, 0.38, 0.95 * s)); put(m, box(f, 0, 0, 0.78, 2.35 * s, 0.09, 1.1 * s)); }
      else if (k === 1) { put(m, box(f, 0, 0, 0.05, 2.2 * s, 0.3, 1.1 * s)); put(m, new THREE.BoxGeometry(2 * s, 0.16, 0.95 * s).rotateZ(0.16).rotateY(f.ry).translate(px, 0.6, pz)); }
      else if (k === 2) { put(tones[1], box(f, 0, 0, 0.05, 0.5, 0.3, 1.2 * s)); put(m, box(f, 0, 0, 0.35, 0.2, 1.25 * s, 0.9 * s)); put(m, new THREE.CylinderGeometry(0.45 * s, 0.45 * s, 0.2, 14).rotateZ(Math.PI / 2).rotateY(f.ry).translate(px, 0.35 + 1.25 * s, pz)); }
      else if (k === 3) { put(m, box(f, 0, 0, 0.05, 0.9, 0.7, 0.9)); put(marble, cyl(px, pz, 0.75, 1.3 * s, 0.26, 0.2, 10)); put(marble, cyl(px, pz, 0.75 + 1.3 * s, 0.4, 0.16, 0.34, 10)); }
      else if (k === 4) { put(m, box(f, 0, 0, 0.05, 1, 0.5, 1)); put(marble, box(f, 0, 0, 0.55, 0.2, 1.7 * s, 0.24)); put(marble, box(f, 0, 0, 0.55 + 1.1 * s, 0.18, 0.2, 0.95 * s)); }
      else if (k === 5) { put(m, box(f, 0, 0, y, 0.95, 0.9, 0.95)); angel(px, pz, y + 0.9, 0.85 * s, PP.A, fid); }
      else { put(m, box(f, 0, 0, 0.05, 2.6, 0.4, 2)); for (const a of [-1, 1]) for (const b of [-1, 1]) put(marble, cyl(...f.P(a * 0.95, b * 0.7), 0.45, 1.8, 0.14, 0.12, 8)); put(marble, box(f, 0, 0, 2.25, 2.6, 0.25, 2)); put(tones[1], cyl(px, pz, 2.5, 0.8, 1.5, 0.1, 4)); put(m, box(f, 0, 0, 0.45, 1.5, 0.5, 0.8)); }
    }
    // Shade pockets inferred on the lawns flanking the hall. Keep the
    // northern display, south courts and the entire public route clear.
    for (const [u,v,sp,k] of [[-10,-32,'mahoni',0.74],[-3,-29,'ketapang_tier',0.68],
      [4.52,-15.9,'tabebuya',0.59],[18.55,31,'ketapang_tier',0.62],[24.65,35.55,'mahoni',0.61]]) {
      (ctx.state.EXTRA_TREES ||= []).push([...PP.world(u,v),sp,k,1.1,2,PP.Y.lawn]);
    }
    for(const [u,v,n] of [[-9.5,-27.35,6],[3.86,-10.47,4],[7.25,9.58,3],[16.43,26.37,6],[21.04,37.43,5]]) {
      for(let i=0;i<n;i++) plant(PP.world(u+i*0.92,v+0.15*Math.cos(i)),PP.Y.lawn,
        0.84,0.58+(i%3)*0.12,i%3===1?'shrubPucuk':'shrubGrass');
    }
    if (ctx.streetStreamer?.enqueueShrubs) ctx.streetStreamer.enqueueShrubs('prasasti-museum',shrubs);
    else (globalThis.__EXTRA_SHRUBS ||= []).push(...shrubs);
    ctx.state.EXTRA_TREES = ctx.state.EXTRA_TREES || [];
    for (const t of PP.TREES) ctx.state.EXTRA_TREES.push([...t,1.1,2,PP.Y.lawn]);
    for (const t of PP.COURT_TREES) ctx.state.EXTRA_TREES.push([...t,1.1,2]);
    (ctx.CUSTOM_NO_TREE_RECTS ||= []).push(...PP.NO_TREE);
    (ctx.CUSTOM_STERILE_RECTS ||= []).push([-1016, -872, -1300, -1222]);
  });

  const civic = createPrasastiCivic(ctx);
  const city = createWalikota(ctx);
  /* 2) MAYOR'S OFFICE: hip roof, porte-cochere, star plaza, car parks */
  addDet('w28934614', b => {
    const put = city.office(b, { role: 'mayor', H: 28, floors: 7, rise: 5.5 });
    const B = PP.BATIK, f = G(B.o), star = (r0, r1) => Array.from({ length: 16 }, (_, k) => { const a = k * Math.PI / 8, r = k % 2 ? r1 : r0; return f.P(Math.cos(a) * r, Math.sin(a) * r); });
    const gold = solid(0xb58a3a, 'prBatikGold', 0.7), navy = solid(0x26303f, 'prBatikNavy', 0.74);
    put(brick, box(f, 0, 0, -0.15, B.apronU * 2, 0.35, B.apronV * 2));
    put(gold, box(f, 0, 0, 0, B.hu * 2, 0.23, B.hv * 2)); put(asph, box(f, 0, 0, 0, B.hu * 2 - 1.6, 0.26, B.hv * 2 - 1.6));
    put(gold, ext([rectRing(f, B.hu - 2, B.hv - 2), [...rectRing(f, B.hu - 2.5, B.hv - 2.5)].reverse()], 0.2, 0.29));
    put(gold, ext([star(9, 6.4)], 0.2, 0.3)); put(navy, ext([star(7.8, 5.2)], 0.2, 0.335)); put(gold, ext([star(6, 3.4)], 0.2, 0.37)); put(white, ext([star(3.6, 1.9)], 0.2, 0.405)); put(gold, cyl(...f.P(0, 0), 0.2, 0.235, 1.2, 1.2, 24));
    for (const su of [-1, 1]) for (const sv of [-1, 1]) { const [x, z] = f.P(su * 7.6, sv * 10.8); put(gold, cyl(x, z, 0.2, 0.135, 1.3, 1.3, 16)); put(navy, cyl(x, z, 0.2, 0.16, 0.8, 0.8, 16)); }
    const border = [];
    for (const s of [-1, 1]) for (let v = -B.apronV + 1.5; v < B.apronV - 1; v += 2) {
      const u = s * (B.apronU - 1);
      put(stoneLM, box(f, u, v, 0, 1.2, .48, 1.9));
      put(soil, box(f, u, v, .47, 1, .07, 1.74));
      for(const offset of [-.44,.44]) {
        const [x,z]=f.P(u,v+offset);
        border.push([x,.54,z,v,.88,.76,.93,.17,.48,.16,'shrubPucuk']);
      }
    }
    if(ctx.streetStreamer?.enqueueShrubs) ctx.streetStreamer.enqueueShrubs('prasasti-civic',border);
    else (globalThis.__EXTRA_SHRUBS ||= []).push(...border);
    { const [x, z] = f.P(0, B.hv + 1.4); put(stoneLM, cyl(x, z, 0.1, 0.6, 1.4, 1.2, 8)); put(white, cyl(x, z, 0.7, 13, 0.11, 0.06, 8)); const ff = frame(x, z, PP.A); put(carMats[3], box(ff, 1.3, 0, 12.6, 2.5, 0.8, 0.07)); put(white, box(ff, 1.3, 0, 11.8, 2.5, 0.8, 0.07)); }
    for (const su of [-1, 1]) for (const v of [-16, -5, 6, 16]) lantern(...f.P(su * (B.apronU - 2.6), v), 0.2);
    PP.LOTS.forEach((l, li) => {
      const g = G(l.o); put(asph, box(g, 0, 0, -0.15, l.hu * 2, 0.15 + PP.LOT_Y, l.hv * 2));
      civic.lot(g, l, li, put);
    });
    { const l = PP.NORTH_STRIP, g = G(l.o); put(soil, box(g, 0, 0, -0.15, l.hu * 2, 0.15 + PP.LOT_Y, l.hv * 2));
      civic.lot(g, l, 2, put); }
  });
  addDet('w28934615', b => civic.block(b, { role: 'ptsp', H: 9, floors: 2, roof: 'hip', rise: 4 }));
  addDet('w496643335', b => city.office(b, { role: 'west', H: 17.5, floors: 5, rise: 4.5 }));
  addDet('w496804898', b => city.office(b, { role: 'south', H: 21, floors: 6 }));
  addDet('w496804897', b => city.office(b, { role: 'east', H: 21, floors: 6 }));
  addDet('w155115575', city.mosque);
  addDet('ov_32e11b20d6', b => city.gallery(b, true));
  addDet('ov_9adc57ba0b', b => city.gallery(b, false));

  /* 3) GOR KEBON JAHE */
  addDet('w493649865', b => civic.block(b, { role: 'hall', H: 9.5, floors: 2, roof: 'hip', rise: 4.5 }));
  addDet('w493649866', b => civic.block(b, { H: 9, floors: 2, roof: 'hip', rise: 2.2 }));
  addDet('w493649864', b => civic.block(b, { role: 'koni', H: 9, floors: 2, roof: 'flat' }));
  const poolAt = (ring, inset, lanes, f, hu, hv, put) => {
    const inner = safeInset(ring, inset);
    put(stoneLM, ext([ring, [...inner].reverse()], -0.15, 0.55)); put(w1Pool, ext([inner], 0, 0.36));
    for (let i = 1; i < lanes; i++) put(i % 2 ? white : carMats[3], box(f, -hu + i * 2 * hu / lanes, 0, 0.3, 0.14, 0.09, hv * 2 - 0.6));
  };
  addDet('w501954780', ({ fid, ring, o }) => {
    const put = (m, g) => LMK.put(m, g, fid);
    poolAt(ring, 1.6, 0, o, 0, 0, put);
    for (let u = o.u0 + 3; u < o.u1 - 2; u += 5) { const [x, z] = o.P(u, (o.v0 + o.v1) / 2 + o.W / 2 - 0.8); put(white, cyl(x, z, 0.5, 2.4, 0.06, 0.06, 6)); put(carMats[Math.round(u) & 1 ? 3 : 2], cyl(x, z, 2.7, 0.5, 1.4, 0.08, 8)); }
  });
  { const P = PP.POOL, f = G(P.o), fid = -1, put = (m, g) => LMK.put(m, g, fid);
    poolAt(rectRing(f, P.hu + P.deck, P.hv + P.deck), P.deck, 10, f, P.hu, P.hv, put);
    for (let i = 0; i < 8; i++) put(white, box(f, -P.hu + (i + 1.5) * 2 * P.hu / 10, P.hv + 0.9, 0.55, 0.6, 0.6, 0.8)); }

  /* 4) LIBRARY: teal curtain wall, raked canopy on tie rods, granite steps, solar roof */
  addDet('w496643318', ({ fid, ring, o }) => {
    const put = (m, g) => LMK.put(m, g, fid), H = 20, fr = civic.library(put,ring), um = (o.u0 + o.u1) / 2, vm = (o.v0 + o.v1) / 2;
    put(matAndesite, ext([ring], -0.15, 5.2)); put(teal, ext([safeInset(ring, 0.35)], 5.2, H - 1)); put(stoneLM, ext([ring], H - 1, H)); put(deck, ext([safeInset(ring, 0.3)], H - 0.1, H + 0.06)); put(stoneLM, hollowParapet(ring, H - 0.1, H + 0.9, 0.05, 0.4));
    for (let k = 0; k < 3; k++) { const y = 5.2 + k * (H - 6.2) / 3; put(white, ext([safeInset(ring, 0.18)], y, y + 0.3)); put(iron, ext([safeInset(ring, 0.25)], y + 1.8, y + 1.88)); }
    put(glass, box(fr, 0, -0.1, 0.9, 16, 3.8, 0.5));
    { const [x, z] = fr.P(0, 2.4); put(cream, new THREE.BoxGeometry(20, 0.5, 5.4).rotateX(-0.14).rotateY(fr.ry).translate(x, 5.5, z)); }
    for (const u of [-8, -4, 0, 4, 8]) put(iron, tubeBetween(fr.P3(u, -0.1, 10), fr.P3(u, 4.6, 6), 0.06, 5));
    for (let i = 0; i < 5; i++) put(stoneLM, box(fr, 0, 1 + i * 0.5, -0.15, 16, 0.95 - i * 0.16, 0.5));
    text(white, 'PERPUSTAKAAN JAKARTA PUSAT', fr, 0, 0.28, 4.5, 0.5, fid, 0.1);
    for (let u = o.u0 + 4; u < o.u1 - 4; u += 3.4) { const [x, z] = o.P(u, vm); if (Math.abs(u - um) > 4) put(matSolar, new THREE.BoxGeometry(2.8, 0.1, 7).rotateZ(0.12).rotateY(o.ry).translate(x, H + 0.7, z)); else put(cream, box(o, u, vm, H, 3, 2.6, 5)); }
  });
}
