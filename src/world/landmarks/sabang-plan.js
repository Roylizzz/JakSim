// This low-confidence roof trace is over Aloft's photographed entrance
// canopy, not an independent pitched house closing the driveway.
export const isAloftArrivalFill = r => r?.id === 'ov_e4e3e78546' &&
  r.cf === 'low' && r.heightSource === 'missing_procedural_estimate' && !r.n && !r.lv;

// Not a separate shack: one low-confidence footprint is in Verse’s
// photographed open arrival. Preserve its neighboring trace and any future
// measured or named replacement on this exact ID.
export const isVerseArrivalFill = r => r?.id === 'ov_9a9b59ed86' &&
  r.cf === 'low' && r.heightSource === 'missing_procedural_estimate' && !r.n && !r.lv;


import { clearance, inPoly } from './grogol-campus-plan.js';
import { planMallStreets } from './satrio-malls-plan.js';

/* Sabang, Wahid Hasyim, Kebon Kacang and Jaksa: pure data and planting plan.
   Names come from OSM or Overture places (confidence 0.75 and up). Arcadia 8 floors and Cemara 6 floors: Travel Weekly listings.
   Sources and assumptions for the paired roofs of RW 01: kebon-kacang-xi.js. */
export const MIDRISE = {
  w483587472: {n: 'BCA KCU Wahid Hasyim', H: 42, fl: 11, style: 'curtain', wall: 'white', trim: 'slate', accent: 'blue', roof: 'plant', face: [-0.02, 1], logo: 'bca'},
  w120492076: {n: 'XLSmart Sabang', H: 21, fl: 5, style: 'ribbon', wall: 'white', trim: 'red', accent: 'red', roof: 'plant', face: [0.3, -0.96], sign: 'XLSMART'},
  w120691332: {n: 'Menara Ravindo', H: 42, fl: 11, style: 'curtain', wall: 'sand', trim: 'dark', accent: 'sand', roof: 'plant', face: [0.71, 0.71], sign: 'MENARA RAVINDO'},
  w127339913: {n: 'Badan Pertanahan Nasional', H: 17.5, fl: 4, style: 'grid', wall: 'sand', trim: 'white', accent: 'clay', roof: 'brown', face: [1, 0.01], sign: 'BADAN PERTANAHAN NASIONAL'},
  w495324477: {n: 'Oria Hotel', H: 35, fl: 8, style: 'hotel', wall: 'sand', trim: 'white', accent: 'wood', roof: 'plant', face: [0.04, -1], sign: 'ORIA HOTEL', blade: 'wood'},
  w495324488: {n: 'Tamarin Hotel Jakarta', H: 28, fl: 8, style: 'hotel', wall: 'white', trim: 'slate', accent: 'red', roof: 'plant', face: [0.04, -1], sign: 'TAMARIN HOTEL', t: 'gold'},
  w485813947: {n: 'Kementerian ATR/BPN', H: 14, fl: 4, style: 'grid', wall: 'white', trim: 'white', accent: 'sage', roof: 'brown', face: [-1, 0.05], sign: 'KEMENTERIAN ATR/BPN', t: 'gold'},
  w220435666: {n: 'BPPT II', H: 14, fl: 4, style: 'ribbon', wall: 'sand', trim: 'white', accent: 'sand', roof: 'plant', face: [-1, -0.05]},
  w487370402: {n: 'MNC Plaza', H: 14, fl: 4, style: 'deck', wall: 'white', trim: 'grey', accent: 'blue', roof: 'plant', face: [-1, -0.04], sign: 'MNC PLAZA'},
  w483587466: {n: 'Aloft Jakarta Wahid Hasyim', kind: 'hotel', H: 56, fl: 16, style: 'curtain', wall: 'grey', trim: 'white', accent: 'slate', roof: 'plant', face: [0.13, -0.99], glass: 'teal'},
  w483591603: {n: 'Kantor Jl. H. Agus Salim', H: 31.5, fl: 9, style: 'ribbon', wall: 'grey', trim: 'white', accent: 'slate', roof: 'plant', face: [0.99, -0.11]},
  w495324462: {n: 'Bank UOB Wahid Hasyim', H: 17.5, fl: 5, style: 'curtain', wall: 'white', trim: 'blue', accent: 'red', roof: 'plant', face: [0.01, -1], logo: 'uob'},
  w485813376: {n: 'Kantor Wahid Hasyim Dalam', H: 35, fl: 10, style: 'ribbon', wall: 'cream', trim: 'sand', accent: 'clay', roof: 'plant', face: [-0.04, 1]},
  w442715120: {n: 'Gedung Parkir BPPT', H: 10.5, fl: 4, style: 'deck', wall: 'grey', trim: 'white', accent: 'grey', roof: 'park', face: [0.06, 1]},
  w481723454: {n: 'Penang Bistro Kebon Sirih', H: 16, fl: 4, style:'restaurant', face:[0,-1], sign:'PENANG BISTRO'},
  w487370361: {n: 'Equal Park', H: 10.5, fl: 3, style: 'grid', wall: 'slate', trim: 'wood', accent: 'orange', roof: 'deck', face: [-0.19, 0.98], sign: 'EQUAL PARK'},
  w219866669: {n: 'Grand Cemara Hotel', H: 21, fl: 6, style: 'hotel', wall: 'white', trim: 'sand', accent: 'green', roof: 'plant', face: [-0.98, -0.18], sign: 'GRAND CEMARA', blade: 'green'},
  w483587470: {n: 'AONE Hotel Jakarta Wahid Hasyim', kind: 'hotel', H: 35, fl: 10, style: 'curtain', wall: 'white', trim: 'slate', accent: 'red', roof: 'deck', face: [-0.02, 1], sign: 'A-ONE HOTEL', blade: 'red'},
  w485813976: {n: 'BNI Wahid Hasyim', H: 24.5, fl: 7, style: 'ribbon', wall: 'white', trim: 'orange', accent: 'orange', roof: 'plant', face: [0.04, -1], logo: 'bni'},
  w492694982: {n: 'Jasnita Telekomindo', H: 14, fl: 4, style: 'ribbon', wall: 'slate', trim: 'white', accent: 'orange', roof: 'plant', face: [0.04, -1], sign: 'JASNITA'},
  w120493057: {n: 'Badan Nasional Pengelola Perbatasan', H: 14, fl: 4, style: 'grid', wall: 'white', trim: 'sand', accent: 'maroon', roof: 'maroon', face: [-0.97, -0.23], sign: 'BNPP', t: 'gold'},
  w483591551: {n: 'Papaya Fresh Gallery', H: 14, fl: 4, style: 'grid', wall: 'white', trim: 'red', accent: 'red', roof: 'plant', face: [-0.99, 0.11], sign: 'PAPAYA', t: 'red', signBg: 'white'},
  w483401800: {n: 'Cemara Hotel', H: 21, fl: 6, style: 'balcony', wall: 'cream', trim: 'white', accent: 'sage', roof: 'plant', face: [0.06, -1], sign: 'CEMARA HOTEL', t: 'gold'},
  w483587479: {n: 'Pertamina Retail', H: 28, fl: 8, style: 'curtain', wall: 'white', trim: 'blue', accent: 'red', roof: 'plant', face: [-0.04, 1], logo: 'pertamina'},
  w483591598: {n: 'Ramayana Sabang', H: 14, fl: 4, style: 'grid', wall: 'red', trim: 'white', accent: 'red', roof: 'plant', face: [0.99, -0.15], sign: 'RAMAYANA'},
  w495324413: {n: 'Padang Merdeka', H: 14, fl: 4, style: 'ribbon', wall: 'cream', trim: 'clay', accent: 'red', roof: 'terra', face: [0.04, -1], sign: 'PADANG MERDEKA', t: 'gold', signBg: 'red'},
  w338595548: {n: 'Hotel Dreamtel', H: 17.5, fl: 5, style: 'hotel', wall: 'white', trim: 'blue', accent: 'blue', roof: 'plant', face: [0.2, -0.98], sign: 'DREAMTEL', blade: 'blue'},
  w491539444: {n: 'Kantor Taman Kebon Sirih', H: 14, fl: 4, style: 'grid', wall: 'sand', trim: 'white', accent: 'clay', roof: 'plant', face: [0.27, -0.96]},
  w483401801: {n: 'Ruko Wahid Hasyim 69', H: 14, fl: 4, style: 'ribbon', wall: 'clay', trim: 'cream', accent: 'clay', roof: 'terra', face: [0.06, -1]},
  w155112975: {n: 'Wisma Kementerian Agama', H: 10.5, fl: 3, style: 'balcony', wall: 'white', trim: 'green', accent: 'green', roof: 'brown', face: [0.97, 0.23], sign: 'WISMA KEMENAG', signBg: 'green'},
  w483401838: {n: 'Kantor Jl. Cemara', H: 14, fl: 4, style: 'grid', wall: 'grey', trim: 'white', accent: 'sage', roof: 'plant', face: [1, 0.01]},
  w485813571: {n: 'Kantor Jl. Sumatra I', H: 14, fl: 4, style: 'ribbon', wall: 'cream', trim: 'white', accent: 'sand', roof: 'terra', face: [0.04, -1]},
  w485813570: {n: 'Kantor Jl. Sumatra II', H: 14, fl: 4, style: 'grid', wall: 'white', trim: 'grey', accent: 'slate', roof: 'plant', face: [0.04, -1]},
  w481723460: {n: 'Trikomsel Oke', H: 14, fl: 4, style: 'curtain', wall: 'white', trim: 'orange', accent: 'orange', roof: 'plant', face: [0.99, 0.1], sign: 'TRIKOMSEL'},
  w487370400: {n: 'BPJS Ketenagakerjaan', H: 14, fl: 4, style: 'grid', wall: 'white', trim: 'green', accent: 'green', roof: 'plant', face: [-0.02, 1], sign: 'BPJS KETENAGAKERJAAN', signBg: 'green'},
  w483591570: {n: 'Kantor Sabang Utara', H: 14, fl: 4, style: 'ribbon', wall: 'sand', trim: 'white', accent: 'clay', roof: 'plant', face: [-0.99, 0.15]},
  w485252681: {n: 'Deret Kebon Sirih Timur Dalam', H: 14, fl: 4, style: 'balcony', wall: 'pink', trim: 'white', accent: 'clay', roof: 'terra', face: [-1, -0.03]},
  w485813951: {n: 'Bank Permata Johar', H: 14, fl: 4, style: 'curtain', wall: 'white', trim: 'green', accent: 'red', roof: 'plant', face: [-0.38, 0.92], sign: 'BANK PERMATA', signBg: 'green'},
  w1416868060: {n: 'Hotel Cemara Wahid Hasyim', H: 14, fl: 4, style: 'hotel', wall: 'cream', trim: 'clay', accent: 'clay', roof: 'plant', face: [0.02, -1], sign: 'HOTEL CEMARA'},
  w1416868059: {n: 'Mint Spa Wahid Hasyim', H: 14, fl: 4, style: 'balcony', wall: 'sage', trim: 'white', accent: 'wood', roof: 'plant', face: [0.02, -1], sign: 'MINT SPA'},
  w495324454: {n: 'Biotest Laboratorium', H: 14, fl: 4, style: 'grid', wall: 'white', trim: 'blue', accent: 'blue', roof: 'plant', face: [-0.01, 1], sign: 'BIOTEST'},
  w484874803: {n: 'Wisma Kebon Kacang I', H: 14, fl: 4, style: 'balcony', wall: 'cream', trim: 'pink', accent: 'clay', roof: 'terra', face: [-0.04, 1]},
  w483587475: {n: 'Bersih Sehat Menteng', H: 31.5, fl: 9, style: 'ribbon', wall: 'sand', trim: 'white', accent: 'wood', roof: 'plant', face: [-0.04, 1], sign: 'BERSIH SEHAT'},
  w1416868058: {n: 'Kantor Wahid Hasyim 73', H: 10.5, fl: 3, style: 'curtain', wall: 'slate', trim: 'white', accent: 'slate', roof: 'plant', face: [0.02, -1]},
  w485813981: {n: 'Kedutaan Besar Spanyol', H: 17.5, fl: 5, style: 'grid', wall: 'cream', trim: 'white', accent: 'red', roof: 'plant', face: [-1, -0.01], sign: 'EMBAJADA DE ESPANA'},
  w153742381: {n: 'Ranuza Timor', H: 10.5, fl: 3, style: 'grid', wall: 'white', trim: 'wood', accent: 'wood', roof: 'brown', face: [-1, 0.01], sign: 'RANUZA'},
  w484903077: {n: 'Caiman Music Room', H: 10.5, fl: 3, style: 'ribbon', wall: 'dark', trim: 'clay', accent: 'orange', roof: 'plant', face: [-0.04, 1], sign: 'CAIMAN', t: 'gold'},
  w485252891: {n: 'Nite & Day Hotel', H: 10.5, fl: 3, style: 'hotel', wall: 'white', trim: 'slate', accent: 'orange', roof: 'plant', face: [1, 0.06], sign: 'NITE & DAY', blade: 'orange'},
  w495324412: {n: 'Stanley Wahid Hasyim', H: 10.5, fl: 3, style: 'hotel', wall: 'dark', trim: 'wood', accent: 'wood', roof: 'deck', face: [0.02, -1], sign: 'STANLEY', t: 'gold'},
  w495324470: {n: 'Saung Greenville', H: 10.5, fl: 3, style: 'balcony', wall: 'wood', trim: 'cream', accent: 'clay', roof: 'terra', face: [0.01, -1], sign: 'SAUNG GREENVILLE', t: 'gold'},
  w48031280: {n: 'Horison Arcadia Wahid Hasyim', kind: 'hotel', H: 28, fl: 8, style: 'hotel', wall: 'white', trim: 'slate', accent: 'slate', roof: 'plant', face: [-0.01, 1], sign: 'HORISON ARCADIA', signBg: 'slate'},
  w497547031: {n: 'GKI Wahid Hasyim', H: 10.5, fl: 3, style: 'grid', wall: 'brick', trim: 'white', accent: 'wood', roof: 'brown', face: [0.04, 1], sign: 'GKI WAHID HASYIM'},
  w484874639: {n: 'Royal Heritage Spa', H: 10.5, fl: 3, style: 'balcony', wall: 'sand', trim: 'wood', accent: 'clay', roof: 'terra', face: [1, 0.02], sign: 'ROYAL HERITAGE', t: 'gold'},
  w485997843: {n: 'Klinik Wahid Hasyim', H: 10.5, fl: 3, style: 'ribbon', wall: 'white', trim: 'sage', accent: 'green', roof: 'plant', face: [-0.04, 1]},
  w1416868053: {n: 'Deret Ruko Agus Salim Selatan', H: 10.5, fl: 3, style: 'ribbon', wall: 'cream', trim: 'grey', accent: 'red', roof: 'plant', face: [-1, -0.01]},
  w495324485: {n: 'Kantor Wahid Hasyim 79', H: 10.5, fl: 3, style: 'curtain', wall: 'white', trim: 'wood', accent: 'dark', roof: 'plant', face: [0.04, -1]},
  w484874637: {n: 'Ruko Wahid Hasyim Kebon Kacang', H: 10.5, fl: 3, style: 'grid', wall: 'white', trim: 'blue', accent: 'blue', roof: 'plant', face: [-0.08, -1]},
  w483401818: {n: 'Cemara 6 Galeri', H: 10.5, fl: 3, style: 'balcony', wall: 'white', trim: 'wood', accent: 'wood', roof: 'terra', face: [-0.7, -0.71], sign: 'CEMARA 6 GALERI', t: 'gold'},
  w497093166: {n: 'Deret Wahid Hasyim Barat', H: 7, fl: 2, style: 'ribbon', wall: 'cream', trim: 'white', accent: 'clay', roof: 'terra', face: [0, -1]},
  w483591579: {n: 'Soto Ceker Pak Gendut', H: 10.5, fl: 3, style: 'ribbon', wall: 'orange', trim: 'white', accent: 'red', roof: 'plant', face: [-0.99, 0.15], sign: 'SOTO CEKER', signBg: 'red'},
  w492694929: {n: 'Bangunan Jalan Timor', H: 7, fl: 2, style: 'curtain', wall: 'dark', trim: 'wood', accent: 'orange', roof: 'deck', face: [-1, 0.01]},
  w485252714: {n: 'Dafam Express Jaksa', H: 14, fl: 4, style: 'hotel', wall: 'white', trim: 'slate', accent: 'orange', roof: 'plant', face: [-0.95, -0.3], sign: 'DAFAM EXPRESS', blade: 'orange'},
  w483591594: {n: 'HokBen Sabang', H: 10.5, fl: 3, style: 'grid', wall: 'red', trim: 'white', accent: 'red', roof: 'plant', face: [-0.99, 0.15], logo: 'hokben'},
  w483401791: {n: 'Jakarta Science Academy', H: 10.5, fl: 3, style: 'grid', wall: 'white', trim: 'blue', accent: 'orange', roof: 'plant', face: [0.04, -1], sign: 'SCIENCE ACADEMY', signBg: 'blue'},
  w157507848: {n: 'RedDoorz Jaksa', H: 10.5, fl: 3, style: 'hotel', wall: 'white', trim: 'red', accent: 'red', roof: 'plant', face: [-0.97, -0.24], sign: 'REDDOORZ', signBg: 'red'},
  w485813500: {n: 'Tigalima Coffee', H: 7, fl: 2, style: 'curtain', wall: 'wood', trim: 'white', accent: 'wood', roof: 'deck', face: [-0.68, -0.73], sign: 'TIGALIMA', t: 'gold'},
  w380531358: {n: 'The Harvest Cakes', H: 10.5, fl: 3, style: 'grid', wall: 'white', trim: 'wood', accent: 'wood', roof: 'plant', face: [0.03, -1], sign: 'THE HARVEST', t: 'gold'},
  w483591597: {n: 'Sego Gandul Khas Pati', H: 7, fl: 2, style: 'ribbon', wall: 'cream', trim: 'clay', accent: 'green', roof: 'terra', face: [0.99, -0.15], sign: 'SEGO GANDUL', signBg: 'green'},
};
// Pairs of roofs around an open slot, NOT the building numbers. Perumnas
// counted eight low-rise blocks in October 2026. The two shorter northern
// footprints are an inferred pair; don't give them invented numbers.
// https://www.antaranews.com/berita/5792193/perumnas-gandeng-igs-jajaki-pengembangan-hunian-mbr-di-kebon-kacang
export const KACANG_PAIRS = [
  ['w484874633','w658653979'], ['w658653980','w658653981'],
  ['w658653982','w658653983'], ['w658653984','w658653986'],
  ['w658653987','w658653989'], ['w658653990','w658653991'],
  ['w658653993','w658653992'], ['w484874636','w484874635'],
];
export const RUSUN = KACANG_PAIRS.flat();
export const KACANG_HALL = 'w484874634', KACANG_PAVILION = 'w155106910';
export const KACANG_RIDGE = 13.2;
const westOfCideng = (x,z) => (
  (z >= 472 && z < 641 && x > -678 && x < -579 && z < 965 + x * .53) ||
  (z >= 426 && z < 472 && x > -653 && x < -586)
);
export const SHOPS = {
  w155112985: {n: 'Ruko Jaksa', H: 10.5, face: [0.98, 0.2], units: [{c: 'cream', h: 10.8, roof: 'zinc', awn: 'blue', open: 1}, {c: 'yellow', h: 10.8, roof: 'flat', awn: 'red'}, {c: 'green', h: 10.8, roof: 'flat', awn: 'tile', open: 1}, {c: 'grey', h: 10.8, roof: 'terra', awn: 'yellow'}]},
  w485252928: {n: 'Ruko Jaksa', H: 10.5, face: [0.97, 0.24], units: [{c: 'white', h: 10.5, roof: 'flat', awn: 'green'}, {c: 'cream', h: 10.8, roof: 'flat', awn: 'red', open: 1}, {c: 'yellow', h: 10.8, roof: 'terra', awn: 'tile'}, {c: 'green', h: 10.8, roof: 'terra', awn: 'yellow', open: 1}]},
  w484903083: {n: 'Ruko Jaksa', H: 10.5, face: [0.97, 0.23], units: [{c: 'green', h: 10.8, roof: 'flat', awn: 'green', open: 1}, {c: 'grey', h: 10.8, roof: 'terra', awn: 'blue'}, {c: 'turq', h: 10.1, roof: 'terra', awn: 'red', open: 1}, {c: 'white', h: 10.1, roof: 'zinc', awn: 'tile'}]},
  w492902094: {n: 'Sabang Business Center', H: 10.5, face: [-0.99, 0.13], units: [{c: 'white', h: 10.5, roof: 'terra', awn: 'green'}, {c: 'cream', h: 10.5, roof: 'terra', awn: 'blue', open: 1}, {c: 'yellow', h: 10.5, roof: 'flat', awn: 'red'}, {c: 'green', h: 10.8, roof: 'flat', awn: 'yellow', open: 1}]},
  w483591610: {n: 'Ruko Agus Salim', H: 10.5, face: [0.99, -0.11], units: [{c: 'grey', h: 11.0, roof: 'flat', awn: 'yellow'}, {c: 'turq', h: 11.0, roof: 'flat', awn: 'green', open: 1}, {c: 'white', h: 11.0, roof: 'terra', awn: 'blue'}]},
  w483401748: {n: 'Ruko Johar', H: 10.5, face: [-0.2, 0.98], units: [{c: 'white', h: 10.8, roof: 'flat', awn: 'tile'}, {c: 'cream', h: 10.1, roof: 'flat', awn: 'yellow', open: 1}, {c: 'yellow', h: 10.1, roof: 'terra', awn: 'green'}]},
  w497093164: {n: 'Ruko Wahid Hasyim', H: 10.5, face: [0.08, 1], units: [{c: 'grey', h: 11.0, roof: 'terra', awn: 'yellow'}, {c: 'turq', h: 10.5, roof: 'terra', awn: 'green', open: 1}, {c: 'white', h: 10.5, roof: 'flat', awn: 'blue'}]},
  w497055005: {n: 'Jiwasraya PT Persero Asuransi', H: 7, face: [-0.08, -1], units: [{c: 'turq', h: 6.6, roof: 'zinc', awn: 'tile', open: 1}, {c: 'white', h: 6.6, roof: 'flat', awn: 'yellow'}, {c: 'cream', h: 6.6, roof: 'flat', awn: 'green', open: 1}, {c: 'yellow', h: 6.6, roof: 'terra', awn: 'blue'}]},
  w485252898: {n: 'Ruko Jaksa', H: 10.5, face: [-0.97, -0.24], units: [{c: 'white', h: 10.8, roof: 'flat', awn: 'red'}, {c: 'cream', h: 10.8, roof: 'flat', awn: 'tile', open: 1}, {c: 'yellow', h: 10.8, roof: 'terra', awn: 'yellow'}]},
  w483401790: {n: 'Ruko Wahid Hasyim', H: 10.5, face: [0.04, -1], units: [{c: 'white', h: 10.5, roof: 'flat', awn: 'blue'}, {c: 'cream', h: 10.5, roof: 'flat', awn: 'red', open: 1}, {c: 'yellow', h: 10.5, roof: 'terra', awn: 'tile'}]},
  w1385089074: {n: 'Ruko Wahid Hasyim', H: 10.5, face: [-0.68, -0.73], units: [{c: 'white', h: 10.8, roof: 'terra', awn: 'tile'}, {c: 'cream', h: 10.8, roof: 'terra', awn: 'yellow', open: 1}, {c: 'yellow', h: 10.8, roof: 'flat', awn: 'green'}]},
  w155111947: {n: 'Ruko Wahid Hasyim', H: 7, face: [0.08, 1], units: [{c: 'cream', h: 7.3, roof: 'terra', awn: 'yellow', open: 1}, {c: 'yellow', h: 7.3, roof: 'flat', awn: 'green'}, {c: 'green', h: 6.6, roof: 'flat', awn: 'blue', open: 1}, {c: 'grey', h: 6.6, roof: 'terra', awn: 'red'}]},
  w380531362: {n: 'Ruko Wahid Hasyim', H: 7, face: [0.03, -1], units: [{c: 'grey', h: 7.3, roof: 'zinc', awn: 'blue'}, {c: 'turq', h: 7.3, roof: 'zinc', awn: 'red', open: 1}, {c: 'white', h: 7.3, roof: 'flat', awn: 'tile'}, {c: 'cream', h: 6.6, roof: 'flat', awn: 'yellow', open: 1}]},
  w483591611: {n: 'Ruko Agus Salim', H: 10.5, face: [1, -0.05], units: [{c: 'turq', h: 10.8, roof: 'flat', awn: 'tile', open: 1}, {c: 'white', h: 10.8, roof: 'terra', awn: 'yellow'}, {c: 'cream', h: 10.1, roof: 'terra', awn: 'green', open: 1}]},
  w157507850: {n: 'Karisha', H: 7, face: [-0.97, -0.24], units: [{c: 'yellow', h: 7.5, roof: 'flat', awn: 'yellow'}, {c: 'green', h: 7.5, roof: 'flat', awn: 'green', open: 1}, {c: 'grey', h: 7.5, roof: 'terra', awn: 'blue', n: 'KARISHA', sign: 'green', t: 'gold'}, {c: 'turq', h: 7, roof: 'terra', awn: 'red', open: 1}]},
  w485813499: {n: 'PT.Adira Finance Tbk 2020', H: 7, face: [0.06, 1], units: [{c: 'green', h: 7.3, roof: 'terra', awn: 'blue', open: 1}, {c: 'grey', h: 7.3, roof: 'zinc', awn: 'red'}, {c: 'turq', h: 6.6, roof: 'zinc', awn: 'tile', open: 1}, {c: 'white', h: 6.6, roof: 'flat', awn: 'yellow'}]},
  w1416868054: {n: 'Ruko Agus Salim', H: 7, face: [-1, -0.01], units: [{c: 'grey', h: 6.6, roof: 'terra', awn: 'green'}, {c: 'turq', h: 6.6, roof: 'terra', awn: 'blue', open: 1}, {c: 'white', h: 6.6, roof: 'flat', awn: 'red'}, {c: 'cream', h: 7.5, roof: 'flat', awn: 'yellow', open: 1}]},
  w483591602: {n: 'Ruko Agus Salim', H: 10.5, face: [0.99, -0.11], units: [{c: 'yellow', h: 10.8, roof: 'zinc', awn: 'blue'}, {c: 'green', h: 10.8, roof: 'zinc', awn: 'red', open: 1, n: 'ATJEH CONNECTION', sign: 'blue', t: 'gold'}, {c: 'grey', h: 10.8, roof: 'flat', awn: 'tile'}]},
  w497093149: {n: 'Ruko Wahid Hasyim', H: 7, face: [0.02, 1], units: [{c: 'cream', h: 6.6, roof: 'terra', awn: 'red', open: 1}, {c: 'yellow', h: 6.6, roof: 'zinc', awn: 'tile'}, {c: 'green', h: 6.6, roof: 'zinc', awn: 'yellow', open: 1}]},
  w483591625: {n: 'Ruko Agus Salim', H: 10.5, face: [1, -0.05], units: [{c: 'cream', h: 10.8, roof: 'zinc', awn: 'blue', open: 1}, {c: 'yellow', h: 10.8, roof: 'flat', awn: 'red'}, {c: 'green', h: 10.8, roof: 'flat', awn: 'tile', open: 1}]},
  w1416868052: {n: 'Ruko Agus Salim', H: 7, face: [-1, -0.01], units: [{c: 'yellow', h: 7.3, roof: 'zinc', awn: 'red'}, {c: 'green', h: 6.6, roof: 'zinc', awn: 'tile', open: 1}, {c: 'grey', h: 6.6, roof: 'flat', awn: 'yellow', n: 'SUHARTI', sign: 'blue', t: 'white'}, {c: 'turq', h: 6.6, roof: 'flat', awn: 'green', open: 1}]},
  w483591583: {n: 'Restoran Sederhana Padang', H: 10.5, face: [-0.99, 0.15], units: [{c: 'cream', h: 10.1, roof: 'flat', awn: 'red', open: 1}, {c: 'yellow', h: 10.1, roof: 'terra', awn: 'tile', n: 'SEDERHANA', sign: 'green', t: 'gold'}, {c: 'green', h: 11.0, roof: 'terra', awn: 'green', open: 1}]},
  w492902103: {n: 'Ruko Agus Salim', H: 7, face: [0.99, -0.13], units: [{c: 'green', h: 7, roof: 'flat', awn: 'red', open: 1}, {c: 'grey', h: 7, roof: 'terra', awn: 'tile'}, {c: 'turq', h: 7.3, roof: 'terra', awn: 'green', open: 1}]},
  w497054851: {n: 'Ruko Wahid Hasyim', H: 7, face: [-0.05, -1], units: [{c: 'cream', h: 7.5, roof: 'flat', awn: 'tile', open: 1}, {c: 'yellow', h: 7.5, roof: 'terra', awn: 'yellow'}, {c: 'green', h: 7, roof: 'terra', awn: 'green', open: 1}]},
  w492902109: {n: 'Romansa', H: 7, face: [0.99, -0.13], units: [{c: 'green', h: 6.6, roof: 'terra', awn: 'red', open: 1}, {c: 'grey', h: 6.6, roof: 'zinc', awn: 'tile', n: 'ROMANSA', sign: 'blue', t: 'gold'}, {c: 'turq', h: 6.6, roof: 'zinc', awn: 'yellow', open: 1}]},
  w483595318: {n: 'Ruko Jaksa', H: 10.5, face: [-0.97, -0.23], units: [{c: 'grey', h: 10.1, roof: 'flat', awn: 'yellow'}, {c: 'turq', h: 10.1, roof: 'flat', awn: 'green', open: 1}, {c: 'white', h: 10.1, roof: 'terra', awn: 'blue'}]},
  w497054885: {n: 'Ruko Wahid Hasyim', H: 7, face: [-0.04, -1], units: [{c: 'turq', h: 7, roof: 'zinc', awn: 'tile', open: 1}, {c: 'white', h: 7, roof: 'flat', awn: 'yellow'}, {c: 'cream', h: 7, roof: 'flat', awn: 'green', open: 1}]},
  w485252699: {n: 'Ruko Jaksa', H: 10.5, face: [-0.96, -0.26], units: [{c: 'turq', h: 10.8, roof: 'terra', awn: 'blue', open: 1}, {c: 'white', h: 10.8, roof: 'zinc', awn: 'red'}, {c: 'cream', h: 10.1, roof: 'zinc', awn: 'tile', open: 1}]},
  w483591548: {n: 'Beirut Lebanon Restaurant', H: 7, face: [-0.99, 0.11], units: [{c: 'yellow', h: 7.5, roof: 'flat', awn: 'tile'}, {c: 'green', h: 7, roof: 'flat', awn: 'yellow', open: 1, n: 'BEIRUT', sign: 'blue', t: 'gold'}, {c: 'grey', h: 7, roof: 'terra', awn: 'green'}]},
  w481717796: {n: 'Claypot Popo', H: 7, face: [-0.99, 0.13], units: [{c: 'yellow', h: 7.3, roof: 'terra', awn: 'blue'}, {c: 'green', h: 6.6, roof: 'terra', awn: 'red', open: 1, n: 'CLAYPOT POPO', sign: 'green', t: 'white'}, {c: 'grey', h: 6.6, roof: 'zinc', awn: 'tile'}]},
  w483591576: {n: 'Duta Suara Music Sabang | Jakarta', H: 7, face: [0.99, -0.15], units: [{c: 'white', h: 6.6, roof: 'terra', awn: 'tile'}, {c: 'cream', h: 7.5, roof: 'terra', awn: 'green', open: 1, n: 'DUTA SUARA', sign: 'black', t: 'gold'}, {c: 'yellow', h: 7.5, roof: 'zinc', awn: 'blue'}]},
  w497054850: {n: 'Ruko Wahid Hasyim', H: 7, face: [-0.05, -1], units: [{c: 'white', h: 7.3, roof: 'flat', awn: 'yellow'}, {c: 'cream', h: 7.3, roof: 'flat', awn: 'green', open: 1}, {c: 'yellow', h: 7.3, roof: 'terra', awn: 'blue'}]},
  w481717413: {n: 'Ruko Wahid Hasyim', H: 7, face: [0.08, 1], units: [{c: 'green', h: 7, roof: 'flat', awn: 'blue', open: 1}, {c: 'grey', h: 7, roof: 'terra', awn: 'red'}, {c: 'turq', h: 7, roof: 'terra', awn: 'tile', open: 1}]},
  w492902113: {n: 'Ruko Agus Salim', H: 7, face: [0.99, -0.13], units: [{c: 'cream', h: 7.5, roof: 'flat', awn: 'yellow', open: 1}, {c: 'yellow', h: 7.5, roof: 'terra', awn: 'green'}, {c: 'green', h: 7.5, roof: 'terra', awn: 'blue', open: 1}]},
  w483595319: {n: 'Sate Khas Senayan', H: 7, face: [-0.97, -0.23], units: [{c: 'turq', h: 7, roof: 'terra', awn: 'tile', open: 1}, {c: 'white', h: 7, roof: 'zinc', awn: 'yellow', n: 'SATE SENAYAN', sign: 'black', t: 'gold'}, {c: 'cream', h: 7.3, roof: 'zinc', awn: 'blue', open: 1}]},
  w483587490: {n: 'Ruko Agus Salim', H: 7, face: [-0.99, 0.11], units: [{c: 'white', h: 7.3, roof: 'flat', awn: 'yellow'}, {c: 'cream', h: 7.3, roof: 'flat', awn: 'green', open: 1, n: 'J CHICKEN', sign: 'red', t: 'white'}, {c: 'yellow', h: 7.3, roof: 'terra', awn: 'blue'}]},
  w483591572: {n: 'Ruko Agus Salim', H: 7, face: [-0.99, 0.15], units: [{c: 'yellow', h: 7.3, roof: 'zinc', awn: 'red'}, {c: 'green', h: 6.6, roof: 'zinc', awn: 'tile', open: 1}, {c: 'grey', h: 6.6, roof: 'flat', awn: 'yellow'}]},
  w481717491: {n: 'Ruko Wahid Hasyim', H: 7, face: [0.08, 1], units: [{c: 'green', h: 7.5, roof: 'flat', awn: 'tile', open: 1}, {c: 'grey', h: 7.5, roof: 'terra', awn: 'yellow'}, {c: 'turq', h: 7, roof: 'terra', awn: 'green', open: 1}]},
  w483401770: {n: 'Hotel Bumi Johar', H: 7, face: [0.38, -0.92], units: [{c: 'grey', h: 7.5, roof: 'flat', awn: 'yellow'}, {c: 'turq', h: 7.5, roof: 'flat', awn: 'green', open: 1, n: 'BUMI JOHAR', sign: 'black', t: 'white'}, {c: 'white', h: 7.5, roof: 'terra', awn: 'blue'}]},
  w483591627: {n: 'Ruko Wahid Hasyim', H: 7, face: [0, 1], units: [{c: 'green', h: 7.3, roof: 'terra', awn: 'yellow', open: 1}, {c: 'grey', h: 7.3, roof: 'flat', awn: 'green', n: 'ARTALEX', sign: 'red', t: 'gold'}, {c: 'turq', h: 6.6, roof: 'flat', awn: 'blue', open: 1}]},
  w1385089073: {n: 'Ruko Wahid Hasyim', H: 7, face: [-0.68, -0.73], units: [{c: 'turq', h: 7.5, roof: 'flat', awn: 'yellow', open: 1}, {c: 'white', h: 7.5, roof: 'terra', awn: 'green'}, {c: 'cream', h: 7.5, roof: 'terra', awn: 'blue', open: 1}]},
  w481717800: {n: 'Bank BJB', H: 7, face: [-0.99, 0.13], units: [{c: 'white', h: 6.6, roof: 'flat', awn: 'red'}, {c: 'cream', h: 7.5, roof: 'flat', awn: 'yellow', open: 1, n: 'BANK BJB', sign: 'green', t: 'white'}, {c: 'yellow', h: 7.5, roof: 'terra', awn: 'green'}]},
  w492902095: {n: 'HQ', H: 7, face: [0.99, -0.13], units: [{c: 'cream', h: 6.6, roof: 'zinc', awn: 'yellow', open: 1}, {c: 'yellow', h: 6.6, roof: 'flat', awn: 'green', n: 'HQ', sign: 'black', t: 'gold'}, {c: 'green', h: 7.5, roof: 'flat', awn: 'red', open: 1}]},
  w483591605: {n: 'Ruko Agus Salim', H: 7, face: [0.99, -0.11], units: [{c: 'turq', h: 7, roof: 'zinc', awn: 'tile', open: 1}, {c: 'white', h: 7, roof: 'flat', awn: 'yellow', n: 'SABANG JAYA', sign: 'red', t: 'gold'}, {c: 'cream', h: 7, roof: 'flat', awn: 'green', open: 1}]},
  // MaxOne at Agus Salim 24 is w487355454; this is a separate unnamed shop row.
  w483591574: {n: 'Ruko Agus Salim', H: 7, face: [0.99, -0.13], units: [{c: 'grey', h: 6.6, roof: 'terra', awn: 'green'}, {c: 'turq', h: 6.6, roof: 'terra', awn: 'blue', open: 1}, {c: 'white', h: 6.6, roof: 'flat', awn: 'red'}]},
  w483591578: {n: 'Toko Bahagia Sabang', H: 7, face: [0.99, -0.15], units: [{c: 'yellow', h: 7.5, roof: 'flat', awn: 'red'}, {c: 'green', h: 7.5, roof: 'flat', awn: 'tile', open: 1, n: 'TOKO BAHAGIA', sign: 'green', t: 'gold'}, {c: 'grey', h: 7.5, roof: 'terra', awn: 'yellow'}]},
  w481727992: {n: 'Ruko Dokter Sam Ratulangi', H: 7, face: [0.68, 0.73], units: [{c: 'grey', h: 6.6, roof: 'zinc', awn: 'yellow'}, {c: 'turq', h: 7.5, roof: 'zinc', awn: 'blue', open: 1, n: 'SERODJA', sign: 'black', t: 'gold'}, {c: 'white', h: 7.5, roof: 'flat', awn: 'red'}]},
  w483401771: {n: 'Ayam Goreng Suharti', H: 7, face: [-0.06, -1], units: [{c: 'turq', h: 7.3, roof: 'flat', awn: 'tile', open: 1}, {c: 'white', h: 7.3, roof: 'terra', awn: 'yellow', n: 'SUHARTI', sign: 'red', t: 'white'}]},
  w497054866: {n: 'Ruko Wahid Hasyim', H: 7, face: [-0.01, -1], units: [{c: 'grey', h: 7.3, roof: 'terra', awn: 'green'}, {c: 'turq', h: 7.3, roof: 'terra', awn: 'blue', open: 1}]},
  w484903067: {n: 'Ruko Jaksa', H: 7, face: [-0.97, -0.23], units: [{c: 'turq', h: 7.3, roof: 'terra', awn: 'yellow', open: 1}, {c: 'white', h: 7.3, roof: 'flat', awn: 'green'}]},
  w483591588: {n: 'Ruko Agus Salim', H: 7, face: [-0.99, 0.15], units: [{c: 'white', h: 7.3, roof: 'flat', awn: 'tile'}, {c: 'cream', h: 6.6, roof: 'flat', awn: 'yellow', open: 1, n: 'KOPI OEN', sign: 'black', t: 'white'}]},
  w483591612: {n: 'Arab Hadramot Jakarta', H: 7, face: [1, -0.05], units: [{c: 'white', h: 7.5, roof: 'zinc', awn: 'red'}, {c: 'cream', h: 7, roof: 'zinc', awn: 'tile', open: 1, n: 'HADRAMOT', sign: 'red', t: 'gold'}]},
  w484903075: {n: 'Ruko Jaksa', H: 7, face: [0.97, 0.23], units: [{c: 'cream', h: 7.5, roof: 'zinc', awn: 'red', open: 1}, {c: 'yellow', h: 7.5, roof: 'flat', awn: 'tile'}]},
  w483591609: {n: 'Ruko Agus Salim', H: 7, face: [0.99, -0.11], units: [{c: 'green', h: 7.3, roof: 'terra', awn: 'green', open: 1}, {c: 'grey', h: 7.3, roof: 'zinc', awn: 'blue'}]},
  w483591587: {n: 'Ruko Agus Salim', H: 7, face: [-0.99, 0.15], units: [{c: 'turq', h: 7.5, roof: 'terra', awn: 'yellow', open: 1}, {c: 'white', h: 7.5, roof: 'flat', awn: 'green', n: 'BAKMI ROXY', sign: 'black', t: 'gold'}]},
  w485252700: {n: 'Dafam Express Jaksa Jakarta', H: 7, face: [-0.96, -0.26], units: [{c: 'white', h: 7.5, roof: 'flat', awn: 'green'}, {c: 'cream', h: 7, roof: 'flat', awn: 'blue', open: 1}]},
  w483595321: {n: 'Ruko Jaksa', H: 7, face: [-0.97, -0.23], units: [{c: 'cream', h: 7.3, roof: 'flat', awn: 'red', open: 1}, {c: 'yellow', h: 7.3, roof: 'terra', awn: 'tile'}]},
  w492902106: {n: 'Nasi Goreng Kebon Sirih', H: 7, face: [-0.06, -1], units: [{c: 'white', h: 7.5, roof: 'terra', awn: 'green'}, {c: 'cream', h: 7.5, roof: 'terra', awn: 'blue', open: 1, n: 'NASI GORENG', sign: 'green', t: 'gold'}]},
  w483595320: {n: 'Ruko Jaksa', H: 7, face: [-0.97, -0.23], units: [{c: 'white', h: 6.6, roof: 'flat', awn: 'red'}, {c: 'cream', h: 7.5, roof: 'flat', awn: 'yellow', open: 1}]},
  w485252698: {n: 'Ruko Jaksa', H: 7, face: [-0.96, -0.26], units: [{c: 'grey', h: 7.5, roof: 'flat', awn: 'red'}, {c: 'turq', h: 7.5, roof: 'flat', awn: 'tile', open: 1}]},
  w492694927: {n: 'Honu', H: 7, face: [1, 0.01], units: [{c: 'cream', h: 6.6, roof: 'terra', awn: 'blue', open: 1}, {c: 'yellow', h: 6.6, roof: 'flat', awn: 'red', n: 'HONU', sign: 'green', t: 'gold'}]},
  w157507851: {n: 'Ruko Jaksa', H: 7, face: [-0.97, -0.24], units: [{c: 'green', h: 7.3, roof: 'flat', awn: 'tile', open: 1}, {c: 'grey', h: 7.3, roof: 'terra', awn: 'yellow'}]},
  w481717799: {n: 'Ruko Agus Salim', H: 7, face: [-0.99, 0.13], units: [{c: 'turq', h: 7, roof: 'terra', awn: 'tile', open: 1}, {c: 'white', h: 7, roof: 'zinc', awn: 'yellow'}]},
  w483595317: {n: 'Ruko Jaksa', H: 7, face: [-0.97, -0.23], units: [{c: 'green', h: 7, roof: 'terra', awn: 'green', open: 1}, {c: 'grey', h: 7, roof: 'flat', awn: 'blue'}]},
  w483591586: {n: 'Nusantara Photo', H: 7, face: [-0.99, 0.15], units: [{c: 'grey', h: 7.3, roof: 'terra', awn: 'green'}, {c: 'turq', h: 7.3, roof: 'terra', awn: 'blue', open: 1, n: 'NUSANTARA PHOTO', sign: 'green', t: 'white'}]},
  w481717797: {n: 'Ruko Agus Salim', H: 7, face: [-0.99, 0.13], units: [{c: 'green', h: 7, roof: 'terra', awn: 'green', open: 1}, {c: 'grey', h: 7, roof: 'flat', awn: 'blue'}]},
};

const type = d => d.kind ?? (/Hotel|URBAN|Ibis|Wisma/i.test(d.n) ? 'hotel' : /Bank|BCA|BNI/.test(d.n) ? 'bank' : /Kementerian|Badan|BPJS|BPPT/.test(d.n) ? 'government_office' : 'commercial');
const row = (n, h, t, note) => ({ n, h, st: 2, t, own: true, note });
const NOTE = 'Kawasan Sabang dan Wahid Hasyim; nama dari peta, fasad interpretasi.';
export const SABANG_CURATION = Object.fromEntries([
  ...Object.entries(MIDRISE).map(([id, d]) => [id, id === 'w495324477'
    ? { ...row(d.n, d.H, type(d), 'Oria Hotel 8 lantai; massa menara exact 35 m (OSM height pada building:part w1416868055) + aneks exact 11 m, menggantikan estimasi levels 28/30.4 m. Tingkat kolam belum terverifikasi.'), hs: 0, heightSource: 'exact_osm_height' }
    : id === 'w481723454' ? {...row(d.n,d.H,'restaurant','Jl. Kebon Sirih 59; parkir di lantai dasar, restoran di atas, Maison Tatsuya di lantai 4 (Arena). Limasan tunggal tidak sesuai citra udara. Tinggi/detail atap perkiraan.'), lv:4} : row(d.n, d.H, type(d), NOTE)]),
  ...RUSUN.map((id,i) => [id, {
    ...row(i<14 ? 'Rusun Kebon Kacang · Jl. Kebon Kacang XI' : 'Hunian · Kebon Kacang XI',
      KACANG_RIDGE, 'apartments', i<14
        ? 'Sayap hunian Perumnas. Empat lantai menurut warga; tinggi dan detail atap perkiraan.'
        : 'Pasangan sayap lebih pendek di utara. Fungsi serta tinggi perkiraan dari pola tapak dan atap, nomor blok belum terverifikasi.'),
    lv:4,
  }]),
  [KACANG_HALL, {...row('Balai RW 01 · Kebon Kacang',7.8,'community_group_office','Dua lantai menurut OSM; atap merah di sisi jalan. Fasad perkiraan.'),lv:2}],
  [KACANG_PAVILION, {...row('PAUD Stroberi',5.7,'kindergarten','Nama sesuai peta. Atap merah di batas hijau selatan. Tinggi dan fasad perkiraan.'),lv:1}],
  ...Object.entries(SHOPS).map(([id, d]) => [id, row(d.n, d.H, 'commercial', NOTE)]),
]);
export const ZONES = [{ x: [-335, 380], z: [-55, 680] }, { x: [-1000, -560], z: [-40, 680] }, { x: [-20, 380], z: [-115, -55] }];
/* Thamrin median, reserve both the halte AND its north access (w816222063) */
const MEDIAN = [[-205, -80], [-5, 345], [540, 640]];
const r2 = v => +v.toFixed(2);
/* Street rows, block greenery and alley life; everything is checked against carriageways and walls */
export function planSabang(roads, blds, lots, sideAprons = [], channels = []) {
  const streets = planMallStreets(roads, blds, lots, ZONES), alley = [], K = clearance(roads, blds, { x: [-1000, 380], z: [-260, 680] }), median = [];
  for (const [z0, z1] of MEDIAN) for (let z = z0; z < z1; z += 5.4) {
    let x = 0, d = 0; for (let t = -508; t <= -480; t += 0.5) { const q = Math.min(K.road(t, z), K.road(t, z - 2.4), K.road(t, z + 2.4)); if (q > d) { d = q; x = t; } }
    if (d > 1.1) median.push([x, r2(z), d]);
  }
  for (const r of roads) {
    if (!/^(living_street|residential|service)$/.test(r.c || '')) continue;
    for (let s = 1; s < r.l.length; s++) { const a = r.l[s - 1], b = r.l[s], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!L) continue; const tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L; for (let d = 4; d < L - 2; d += 11) for (const side of [-1, 1]) { const o = r.w / 2 + 0.5, x = r2(a[0] + tx * d - tz * side * o), z = r2(a[1] + tz * d + tx * side * o); if (!ZONES.some(Z => x > Z.x[0] && x < Z.x[1] && z > Z.z[0] && z < Z.z[1]) || lots.some(W => inPoly(W, x, z))) continue; if (K.road(x, z) > 0.25 && K.bld(x, z) > 0.55) alley.push([x, z, r2(Math.atan2(tz, tx)), alley.length]); } }
  }
  // At Kebon Sirih 59 the north approach to the undercroft and the through side
  // lane are mapped vehicle routes. Test the whole size of each decorative
  // item, not just its origin. Never introduce additional access to neighbours.
  const byBistro=(x,z)=>x>=-115&&x<=64&&z>=-88&&z<=18;
  for(const [kind,padding] of Object.entries({hedges:2.58,beds:2.23,parterres:3.4,trees:.72}))
    streets[kind]=streets[kind].filter(([x,z])=>!byBistro(x,z)||K.road(x,z)>padding);
  for(let i=alley.length-1;i>=0;i--){
    const [x,z]=alley[i];
    if(byBistro(x,z)&&K.road(x,z)<=2.0)alley.splice(i,1);
  }
  // Resident galleries, planted courts and bays now have their own siting.
  for (const key of Object.keys(streets)) streets[key] = streets[key].filter(([x,z])=>!westOfCideng(x,z));
  for (let i=alley.length-1;i>=0;i--) if(westOfCideng(alley[i][0],alley[i][1])) alley.splice(i,1);
  // Keep the south-side doors, parking aisles and planted forecourts on
  // Jalan Sunda clear of a second automatic bed or tree across the entrance.
  for (const key of Object.keys(streets)) streets[key] = streets[key].filter(([x,z]) =>
    !(x >= -335 && x <= -272 && z >= 537.8 &&
      z < (x < -329 ? 556 : x < -321 ? 540 : x < -311 ? 569 : x < -291 ? 544 : 553)));
  // Later corridor fill must not cover the Theresia doorstep or yard.
  if (sideAprons.length) for (const key of Object.keys(streets)) {
    streets[key] = streets[key].filter(([x,z]) => !sideAprons.some(ring => inPoly(ring,x,z)));
  }
  // This runs before vegetation's water hash. Reuse the polyline clearance
  // solver against both mapped Cideng reaches, including half-channel width.
  // Filter after seeding so the rest of the district keeps its layout.
  if (channels.length) {
    const bankGap = clearance(channels, [], { x: [-1000,380], z: [-260,680] }).road;
    const extent = { trees: .85, hedges: 2.55, beds: 2.25, parterres: 3.3 }; // incl. bench offset
    for (const [key, pad] of Object.entries(extent))
      streets[key] = streets[key].filter(([x,z]) => bankGap(x,z) > pad);
    return { K, streets, alley: alley.filter(([x,z]) => bankGap(x,z) > 1.6), median };
  }
  return { K, streets, alley, median };
}
