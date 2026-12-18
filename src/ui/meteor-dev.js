import {
  applyMeteorTuning, meteorTuningDiff, meteorTuningValue, resetMeteorTuning, setMeteorTuning,
} from '../disaster/meteor-volume.js';

// Meteor and nuclear tuning panel, loaded only with ?dev. Every edit writes
// the live tables (meteor.js PROFILES, meteor-volume.js character + look,
// nuclear-tuning.js profile + cloud) and replays
// the last strike from impact at the same point and seed, so the only thing
// that differs between two runs is the value just moved. "Copy" exports the
// changed values as JSON: the settings file to hand back.

const STORE = 'jaksim.meteorDev.v1';
const SIZES = ['kecil', 'besar', 'raksasa', 'localized', 'regional'];
const NAMES = { kecil: 'pequeño', besar: 'grande', raksasa: 'gigante', localized: 'nuclear localizada', regional: 'nuclear regional' };
const isNuclear = s => s === 'localized' || s === 'regional';

// [key, label, min, max, step, explanation]. The explanation is what the
// value does on screen, shown in the info box while the row is hovered or
// being dragged.
const MATERIAL_ROWS = disaster => [
  ['matHot', 'warna paling panas', 'color', 0, 0, `Debu pijar saat impact (${disaster}). Hanya terlihat selama debu masih panas.`],
  ['matWarm', 'warna panas', 'color', 0, 0, 'Pijar yang mulai mendingin.'],
  ['matBody', 'warna saat mendingin', 'color', 0, 0, 'Warna badan debu yang masih hangat saat menyebar keluar.'],
  ['matAsh', 'warna debu dingin', 'color', 0, 0, 'Warna akhir debu yang sudah dingin.'],
  ['matSoil', 'warna butir kasar', 'color', 0, 0, 'Pasir, tanah, dan pecahan beton yang lebih kasar.'],
  ['matSoot', 'warna jelaga/absorber', 'color', 0, 0, 'Kanal jelaga pekat (penyerap cahaya) di inti hangus & lipatan bawah awan.'],
  ['matSootExt', 'kepekatan jelaga', 0.01, 0.25, 0.005, 'Seberapa kuat jelaga menyerap dan menghalangi cahaya matahari.'],
  ['matGlow', 'terang pijar', 0, 10, 0.05, 'Seberapa terang debu panas memancarkan cahaya (ikut bloom).'],
  ['matGlowTau', 'lama pijar (s)', 0.5, 60, 0.5, 'Berapa detik pijar debu bertahan.'],
  ['matCoolTau', 'lama warna hangat (s)', 1, 120, 1, 'Berapa detik debu yang baru tersapu masih berwarna hangat sebelum jadi warna debu dingin.'],
  ['matHeat', 'panas jadi suhu', 0.02, 2, 0.01, 'Seberapa panas fluida terbaca sebagai suhu tinggi. Makin besar makin lama warnanya panas.'],
  ['matMottle', 'campuran turbulen', 0, 1, 0.01, 'Seberapa belang campuran warna hangat dan dingin di gulungan debu.'],
  ['matAtmos', 'ikut warna langit', 0, 1, 0.01, 'Debu yang menipis mengambil warna atmosfer (pagi, senja, malam).'],
  ['matPhaseG', 'arah hambur (HG g)', 0.1, 0.85, 0.01, 'Hamburan maju cahaya matahari di tepi awan (silver lining saat golden hour).'],
  ['matWetDark', 'gelap saat hujan', 0, 0.7, 0.01, 'Penurunan kecerahan debu mineral saat basah oleh hujan.'],
  ['matThermalBounce', 'pantulan bola api/kebakaran', 0, 2, 0.05, 'Cahaya dalam dari bola api nuklir dan kebakaran kota yang memantul di dinding debu.'],
];
const MATERIAL_ABOUT = 'Warna debu fluida 3D, satu preset per bencana (berlaku untuk semua ukuran). Dari suhu dan kepekatan fluida: pijar saat impact, mendingin saat menyebar, belang saat bercampur, lalu menipis dan ikut warna langit.';
const GROUPS = [
  ['Ledakan impact', 'Skala dasar tumbukan. Semua efek lain (kubah, api, kerusakan gedung, kawah) ikut menskala dari sini.', [
    ['crater', 'diameter kawah (m)', 5, 250, 1, 'Lebar lubang kawah. Juga ukuran "besar" ledakan: makin lebar, makin kuat tekanan, makin jauh api dan debu.'],
    ['depth', 'dalam kawah (m)', 1, 80, 0.5, 'Seberapa dalam lubang digali ke tanah.'],
    ['reach', 'radius kerusakan berat (m)', 30, 1400, 5, 'Sampai mana gelombang kejut merobohkan gedung dan pohon. Kerusakan ringan masih lanjut di luar radius ini.'],
    ['power', 'daya ledakan (x)', 0.2, 4, 0.05, 'Pengali energi: tekanan, angin ledakan, panas, lontaran, dan getaran tanah. 1 = default.'],
    ['speed', 'kecepatan front (m/s)', 20, 400, 1, 'Kecepatan dasar gelombang kejut yang menyapu keluar.'],
    ['fires', 'jumlah api lontaran (x)', 0, 5, 0.05, 'Pengali jumlah titik api dari batuan pijar yang jatuh di sekitar kawah. 0 = tanpa api lontaran.'],
    ['sparks', 'jumlah percikan (x)', 0, 5, 0.05, 'Pengali partikel percikan/puing kecil yang terlempar saat impact.'],
    ['shockBlur', 'blur gelombang kejut (x)', 0, 5, 0.05, 'Kekuatan distorsi/blur udara panas di front gelombang kejut dan kubah kejutnya. 0 = tanpa blur.'],
    ['shockLife', 'lama blur kejut (s)', 1, 40, 0.5, 'Berapa detik blur gelombang kejut masih terlihat.'],
  ]],
  ['Meteor terbang', 'Bentuk meteor di udara sebelum menghantam.', [
    ['radius', 'ukuran bola meteor (m)', 1, 80, 0.5, 'Besar bola api meteor saat terbang.'],
    ['fragments', 'pecahan min', 0, 20, 1, 'Jumlah pecahan paling sedikit. Tiap meteor ngacak jumlahnya antara min dan max dari seed-nya. Tiap pecahan bikin tumbukan kecil sendiri.'],
    ['fragmentsMax', 'pecahan max', 0, 20, 1, 'Jumlah pecahan paling banyak. Samain dengan min kalau mau jumlah pasti.'],
    ['altitude', 'ketinggian mulai (m)', 300, 4000, 10, 'Dari ketinggian berapa meteor mulai kelihatan.'],
    ['flight', 'terbang min (s)', 1, 16, 0.05, 'Lama terbang paling cepat, dari muncul sampai menghantam. Tiap meteor ngacak di antara min dan max. Panas masuk atmosfer tetap sama walau lebih lambat. Replay melewati fase ini.'],
    ['flightMax', 'terbang max (s)', 1, 16, 0.05, 'Lama terbang paling lama. Samain dengan min kalau mau durasi pasti.'],
    ['drag', 'hambatan udara', 0.002, 0.05, 0.001, 'Seberapa cepat udara memperlambat dan memanaskan meteor.'],
  ]],
  ['Sweep tanah', 'Dinding debu yang disapu gelombang kejut menyusuri tanah.', [
    ['scour', 'debu dikeruk front', 0, 16, 0.1, 'Debu yang diangkat dari tanah oleh gelombang kejut. Tinggi = dinding debu tebal.'],
    ['frontLift', 'tinggi dorongan front (m)', 1, 40, 0.5, 'Setinggi apa gelombang kejut mendorong debu ke atas.'],
    ['fine', 'debu halus lontaran', 0, 6, 0.05, 'Debu halus terang dari galian kawah. Melayang lama.'],
    ['coarse', 'grit lontaran', 0, 8, 0.05, 'Pasir/kerikil gelap dari galian. Jatuh cepat di dekat kawah.'],
  ]],
  ['Tirai lontaran', 'Kerucut batuan yang terlempar dari kawah (bentuk parabola). Awalnya digambar tajam, lalu jadi debu di simulasi yang terbawa angin dan buyar.', [
    ['curtainDust', 'debu tirai ke simulasi', 0, 4, 0.05, 'Banyaknya debu yang dilepas dinding tirai ke simulasi. Ini bagian yang buyar kena angin. 0 = tirai hanya kilau sesaat tanpa sisa.'],
  ]],
  ['Jatuh & endap', 'Seberapa cepat debu turun dan menempel di tanah.', [
    ['settleFine', 'jatuh debu halus (m/s)', 0, 1, 0.01, 'Kecepatan jatuh debu halus. Kecil = kabut melayang lama.'],
    ['settleCoarse', 'jatuh grit (m/s)', 0, 6, 0.05, 'Kecepatan jatuh pasir/kerikil.'],
    ['deposit', 'endap di tanah', 0, 5, 0.05, 'Seberapa cepat debu dekat tanah hilang karena mengendap.'],
  ]],
  ['Galian & kolom', 'Semburan material dari lubang kawah.', [
    ['excavate', 'lama semburan galian (s)', 0, 4, 0.05, 'Berapa lama material menyembur keluar dari lubang.'],
    ['heat', 'panas semburan', 0, 12, 0.1, 'Panas semburan galian.'],
    ['lobes', 'jumlah lobus rim', 0, 10, 1, 'Gumpalan debu yang menyembul di bibir kawah.'],
    ['lobeHeat', 'panas lobus', 0, 8, 0.1, 'Panas gumpalan bibir kawah. Tinggi = lobus ikut naik.'],
    ['column', 'kolom raksasa (s)', 0, 30, 0.5, 'Lama kolom besar di tengah kawah. Default hanya untuk raksasa.'],
  ]],
  ['Domain', 'Kotak simulasi debu.', [
    ['life', 'umur simulasi debu (s)', 8, 160, 1, 'Berapa detik awan disimulasikan sebelum diambil alih asap biasa.'],
    ['height', 'tinggi kotak simulasi (m)', 40, 600, 5, 'Plafon simulasi. Awan tidak bisa naik lebih tinggi dari ini.'],
  ]],
  ['Warna debu meteor', MATERIAL_ABOUT + ' Meteor: amber pijar, terakota, lalu krem berdebu.', MATERIAL_ROWS('meteor')],
];
const NUCLEAR_GROUPS = [
  ['Ledakan nuklir', 'Skala ledakan. Kerusakan gedung, pohon, kendaraan, kawah, api massal, dan suara ikut menskala dari sini.', [
    ['reach', 'radius kerusakan berat (m)', 100, 4000, 10, 'Sampai mana gelombang kejut meratakan gedung dan menumbangkan pohon.'],
    ['outer', 'radius kerusakan ringan (m)', 200, 9000, 10, 'Ekor tekanan: atap, kaca, dan bangunan ringan masih rusak sampai sini.'],
    ['power', 'daya ledakan (x)', 0.2, 3, 0.05, 'Pengali energi: tekanan, angin ledakan, panas, dan getaran tanah. 1 = default.'],
    ['speed', 'kecepatan front (m/s)', 40, 500, 1, 'Kecepatan dasar gelombang kejut yang menyapu keluar.'],
    ['crater', 'diameter kawah (m)', 20, 500, 1, 'Lebar kawah di ground zero.'],
    ['depth', 'dalam kawah (m)', 2, 150, 0.5, 'Kedalaman kawah.'],
    ['fires', 'api massal (0..1)', 0, 1, 0.01, 'Seberapa banyak blok kota yang terbakar oleh kilat panas. 1 = sebanyak pool api muat, 0 = tanpa api massal.'],
    ['lifetime', 'umur awan & zona (s)', 30, 900, 5, 'Berapa lama awan jamur hidup dan zona bahaya berlaku.'],
    ['shockBlur', 'blur gelombang kejut (x)', 0, 5, 0.05, 'Kekuatan distorsi/blur udara panas di front gelombang kejut yang menyapu keluar. 0 = tanpa blur.'],
    ['shockLife', 'lama blur kejut (s)', 1, 40, 0.5, 'Berapa detik blur gelombang kejut masih terlihat.'],
  ]],
  ['Bola api & kubah', 'Bola api pijar di ground zero sebelum terangkat.', [
    ['radius', 'radius dasar bola api (m)', 4, 120, 0.5, 'Ukuran dasar bola api. Dikali "besar bola api".'],
    ['fireball', 'besar bola api (x radius)', 1, 10, 0.05, 'Diameter akhir kubah api relatif ke radius dasar.'],
    ['fireballRate', 'laju mengembang', 0.3, 8, 0.05, 'Seberapa cepat kubah api mengembang ke ukuran penuh.'],
    ['domeDur', 'lama kubah nempel tanah (s)', 0.2, 10, 0.05, 'Berapa lama kubah api duduk di tanah sebelum terangkat jadi jamur.'],
    ['glowTau', 'lama pijar (s)', 2, 90, 0.5, 'Seberapa lama awan tetap berpijar oranye setelah terangkat.'],
    ['emberTau', 'lama bara di lipatan (s)', 5, 300, 1, 'Seberapa lama merah bara tersisa di lipatan awan.'],
  ]],
  ['Kolom & jamur', 'Batang dan kepala jamur yang naik.', [
    ['altitude', 'tinggi jamur (m)', 150, 3000, 10, 'Ketinggian kepala jamur berhenti naik (level netral).'],
    ['lift', 'daya angkat', 0.01, 0.4, 0.002, 'Seberapa kuat panas mengangkat kolom. Tinggi = naik cepat dan overshoot.'],
    ['heatDecay', 'laju dingin', 0.01, 0.5, 0.005, 'Seberapa cepat awan kehilangan panas (dan daya angkat).'],
    ['stemMin', 'tebal batang min', 0.05, 0.4, 0.001, 'Batang paling tipis (relatif ke kepala). Tiap ledakan ngacak tebal batangnya antara min dan max dari seed-nya.'],
    ['stemMax', 'tebal batang max', 0.05, 0.4, 0.001, 'Batang paling tebal. Samain dengan min kalau mau tebal pasti.'],
    ['roll', 'lama gulungan toroid (s)', 0.5, 20, 0.1, 'Berapa lama kepala menggulung jadi cincin toroid setelah kubah lepas.'],
    ['spin', 'putaran cincin (x)', 0, 3, 0.01, 'Kecepatan putar cincin vortex di kepala.'],
    ['umbrella', 'melebar di puncak', 0, 0.12, 0.001, 'Seberapa jauh kepala melebar ke samping setelah sampai level netral (payung).'],
  ]],
  ['Sweep nuklir', 'Gelombang debu di tanah, disimulasikan sebagai fluida 3D (sama dengan sweep meteor, fisikanya beda): angin ledakan menghempas keluar, lalu kolom panas di ground zero naik dan udara di bawahnya mengisi balik, jadi angin balik ke GZ muncul sendiri. Angin cuaca, gedung, dan berat debu ikut bekerja. (HP/lite: grid 2.5D lama.)', [
    ['surge', 'kecepatan hempasan (m/s)', 0, 300, 1, 'Kekuatan angin ledakan di belakang front yang menghempas debu keluar.'],
    ['head', 'tinggi kepala surge', 0, 300, 1, 'Seberapa tinggi dinding debu dan ruang fluidanya (dorongan ledakan menipis di atas ~0.3x nilai ini, dalam meter).'],
    ['lobes', 'ketidakrataan tepi', 0, 0.8, 0.01, 'Seberapa bergelombang tepi sapuan antar arah (jalan dan blok kota melewatkan aliran tidak rata). 0 = lingkaran rata.'],
    ['dust', 'debu dikeruk (x)', 0, 4, 0.05, 'Pengali debu yang diangkat dari tanah oleh sapuan.'],
    ['turbulence', 'turbulensi', 0, 30, 0.5, 'Seberapa bergolak dan berpusar dinding debu.'],
    ['inflow', 'panas kaki batang (angin balik)', 0, 80, 0.5, 'Panas yang dipompa kolom di ground zero. Makin panas makin kuat dia naik, dan makin kuat udara di tanah tertarik balik ke GZ.'],
    ['updraft', 'isapan naik ke batang (m/s)', 0, 80, 0.5, 'Kecepatan naik udara di kaki batang jamur.'],
    ['drawDelay', 'mulai tarikan balik (x waktu front)', 0.2, 4, 0.05, 'Kapan angin balik mulai, relatif ke waktu tempuh gelombang kejut.'],
    ['drawLife', 'lama tarikan balik (s)', 5, 400, 1, 'Seberapa lama angin balik bertahan sebelum mereda.'],
    ['feed', 'lebar kaki batang (x radius bola api)', 0.5, 6, 0.05, 'Selebar apa area di ground zero yang menyedot debu naik ke batang.'],
    ['buoyancy', 'daya apung udara panas', 0, 4, 0.05, 'Seberapa kuat udara panas naik. Ini mesin angin balik.'],
    ['load', 'berat debu', 0, 8, 0.1, 'Debu tebal itu berat: dia ambruk dan merayap di tanah sebagai arus densitas.'],
    ['settleFine', 'jatuh debu halus (m/s)', 0, 2, 0.01, 'Kecepatan debu halus mengendap.'],
    ['settleCoarse', 'jatuh pasir/kerikil (m/s)', 0, 6, 0.05, 'Kecepatan butir kasar mengendap.'],
    ['deposit', 'menempel ke tanah', 0, 5, 0.05, 'Seberapa cepat butir kasar yang menyentuh tanah tertinggal di sana.'],
    ['cool', 'lama udara panas (s)', 2, 200, 1, 'Seberapa lama udara panas bertahan sebelum dingin.'],
    ['life', 'umur fluida sweep (s)', 20, 600, 5, 'Berapa lama simulasi debu ini jalan (dibatasi umur ledakan).'],
    ['surgeScour', 'surge jalan: debu dikeruk (x)', 0, 6, 0.05, 'Lapisan arus debu di level jalan (~5 m per sel): seberapa tebal debu yang dikeruk front.'],
    ['surgeG', 'surge jalan: berat arus (x g)', 0.02, 2, 0.01, 'Seberapa berat arus debu dibanding udara. Makin berat makin cepat dia merayap dan mengisi jalan.'],
    ['surgeDrag', 'surge jalan: gesekan (1/s)', 0, 3, 0.01, 'Seberapa cepat arus melambat karena gesekan jalan dan bangunan.'],
    ['surgeCouple', 'surge jalan: ikut angin 3D (1/s)', 0, 5, 0.05, 'Seberapa kuat angin di atasnya (termasuk angin balik ke GZ) menyeret arus di jalan.'],
    ['surgeLoft', 'surge jalan: debu terangkat (1/s)', 0, 0.5, 0.005, 'Seberapa cepat debu di jalan terangkat ke udara di atasnya.'],
    ['surgeMaxV', 'surge jalan: kecepatan maks (m/s)', 10, 200, 1, 'Batas kecepatan arus.'],
    ['surgeMaxH', 'surge jalan: tebal maks (m)', 5, 120, 1, 'Tebal maksimal arus. Arus yang lebih tebal dari atap rumah bisa melewatinya.'],
    ['surgeDensity', 'surge jalan: kepekatan', 0, 5, 0.05, 'Seberapa pekat arus terlihat.'],
  ]],
  ['Cincin kondensasi', 'Cincin awan putih (pileus/collar) yang muncul waktu kepala menembus lapisan udara lembap.', [
    ['layerMin', 'tinggi lapisan min (x jamur)', 0.3, 1.2, 0.01, 'Lapisan lembap paling rendah, relatif ke tinggi jamur. Tiap ledakan ngacak di antara min dan max.'],
    ['layerMax', 'tinggi lapisan max (x jamur)', 0.3, 1.2, 0.01, 'Lapisan lembap paling tinggi.'],
    ['ringDelay', 'mulai muncul (s)', 0, 30, 0.1, 'Jeda sebelum cincin terlihat setelah kepala jamur mencapai lapisan lembap.'],
    ['ringFade', 'lama muncul (s)', 0.1, 15, 0.1, 'Berapa detik cincin memudar masuk sampai penuh.'],
    ['ringBase', 'lebar awal (x radius kepala)', 0.5, 3, 0.01, 'Jari-jari cincin saat kepala baru menembusnya.'],
    ['ringMax', 'lebar maksimal (x radius kepala)', 0.5, 6, 0.05, 'Paling lebar cincin boleh meluas. Makin dekat ke batas ini, makin pelan dia melebar.'],
    ['ringBand', 'lebar pita (x radius kepala)', 0.05, 1.5, 0.01, 'Lebar pita cincin dari tepi dalam ke tepi luar.'],
    ['ringTube', 'tebal cincin (x)', 0.2, 3, 0.05, 'Tebal vertikal tabung cincin.'],
    ['ringPush', 'dorongan cincin keluar', 0, 40, 0.5, 'Sentakan keluar saat kepala menembus lapisan.'],
    ['ringGrow', 'cincin meluas (m/s)', 0, 40, 0.5, 'Setelah lepas dari kepala, lingkaran cincin terus meluas (pitanya tidak menebal) sambil menipis dan menguap. 0 = cincin diam di tempat.'],
    ['evapTau', 'lama cincin menguap (s)', 4, 120, 1, 'Seberapa lama cincin bertahan sebelum menguap.'],
  ]],
  ['Warna debu nuklir', MATERIAL_ABOUT + ' Nuklir: putih gading pijar, oranye, lalu abu arang.', MATERIAL_ROWS('nuklir')],
];
const LOOK = ['Tampilan (semua ukuran)', 'Cara awan digambar. Tidak mengubah fisika.', [
  ['opacity', 'kepekatan', 0, 3, 0.01, 'Seberapa buram awan. Rendah = tembus pandang.'],
  ['bright', 'terang debu', 0.3, 2, 0.01, 'Kecerahan warna debu.'],
  ['detail', 'detail noise', 0, 1.5, 0.01, 'Tekstur halus (gumpalan kecil) di permukaan awan. 0 = mulus. Ini bukan sumber bintik-bintik.'],
  ['dither', 'dither (sumber bintik)', 0, 1, 0.01, 'Acakan posisi sampel per pixel. Tanpa TAA tidak ada yang meratakannya, jadi tampil sebagai bintik-bintik. 0 = bintik hilang, tapi bisa muncul garis lapisan (banding) di tepi awan; naikkan step untuk menutupnya.'],
  ['curtain', 'tirai lontaran tajam (awal)', 0, 2, 0.01, 'Kerucut tajam yang digambar di detik-detik awal tirai, sebelum jadi debu simulasi. Berlaku semua ukuran. 0 = hanya versi debu.'],
  ['jet', 'semburan uap kontak', 0, 2, 0.01, 'Semburan uap terang miring ke arah datang meteor di detik pertama. 0 = hilang.'],
  ['trail', 'jejak meteor dalam debu', 0, 2, 0.01, 'Kepekatan jejak asap meteor di bagian yang menembus debu sweep (digambar urut kedalaman dengan debu), plus bayangannya di tanah. 0 = jejak hilang di dalam debu.'],
  ['steps', 'jumlah step (x)', 0.5, 3, 0.05, 'Pengali jumlah sampel per pixel. Lebih banyak = lebih halus (bintik dan banding sama-sama turun) tapi lebih berat buat GPU.'],
]];

const CSS = `
#meteor-dev{position:fixed;top:12px;right:12px;z-index:60;width:320px;max-height:calc(100vh - 24px);display:flex;flex-direction:column;
  background:var(--glass,rgba(14,16,13,.72));backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border-radius:var(--r-out,13px);
  color:var(--ink,#f6f7f2);font:400 12px/1.35 var(--sans,system-ui);font-variant-numeric:tabular-nums;box-shadow:var(--shadow)}
#meteor-dev header{display:flex;align-items:center;gap:6px;padding:var(--pad,6px) var(--pad,6px) 0}
#meteor-dev h2{flex:1;margin:0 0 0 6px;font:700 12px/1 var(--sans,system-ui)}
#meteor-dev button{all:unset;cursor:pointer;padding:6px 8px;white-space:nowrap;border-radius:var(--r-in,7px);color:var(--dim)}
#meteor-dev button:hover{background:rgba(255,255,255,.08);color:var(--ink)}
#meteor-dev button[aria-pressed=true],#meteor-dev button.go{color:#11130e;background:var(--lime,#c9f23b);font-weight:700}
#meteor-dev button:focus-visible{outline:1.5px solid var(--lime);outline-offset:-2px}
#meteor-dev .sizes,#meteor-dev .acts{display:flex;flex-wrap:wrap;gap:2px;padding:var(--pad,6px) var(--pad,6px) 0}
#meteor-dev .sizes button{flex:1 1 30%;text-align:center}
#meteor-dev .info{margin:var(--pad,6px);padding:8px 10px;border-radius:var(--r-in,7px);background:rgba(0,0,0,.28);min-height:48px}
#meteor-dev .info b{display:block;font-weight:700;margin-bottom:2px}
#meteor-dev .info span{color:var(--dim)}
#meteor-dev .status{padding:0 12px 4px;color:var(--lime,#c9f23b);min-height:16px}
#meteor-dev .body{overflow:auto;padding:0 var(--pad,6px) var(--pad,6px)}
#meteor-dev h3{margin:12px 6px 2px;font:700 12px/1.2 var(--sans,system-ui)}
#meteor-dev label{display:grid;grid-template-columns:1fr auto;gap:0 8px;padding:3px 6px;border-radius:var(--r-in,7px)}
#meteor-dev label:hover,#meteor-dev label:focus-within{background:rgba(255,255,255,.06)}
#meteor-dev label span{color:var(--dim)}
#meteor-dev label.changed span,#meteor-dev label.changed output{color:var(--lime,#c9f23b)}
#meteor-dev input[type=range]{grid-column:1/-1;width:100%;margin:2px 0 0;accent-color:var(--lime,#c9f23b);height:14px}
#meteor-dev input[type=color]{grid-column:1/-1;width:100%;height:18px;margin:2px 0 0;padding:0;border:0;background:none}
#meteor-dev textarea{width:100%;box-sizing:border-box;height:90px;margin-top:6px;resize:vertical;border:0;border-radius:var(--r-in,7px);
  background:rgba(0,0,0,.35);color:var(--ink);font:400 11px/1.35 var(--sans,system-ui);padding:6px}
#meteor-dev.min .body,#meteor-dev.min .sizes,#meteor-dev.min .acts,#meteor-dev.min .status,#meteor-dev.min .info{display:none}
`;

export function mountMeteorDev(ctx, sim) {
  const scope = ctx.resources.createScope('meteor-dev');
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) || 'null');
    if (saved) applyMeteorTuning(saved);
  } catch { localStorage.removeItem(STORE); }

  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.append(style);
  const root = document.createElement('section');
  root.id = 'meteor-dev';
  root.setAttribute('aria-label', 'Ajustes de desarrollo de meteoros');
  document.body.append(root);
  scope.trackCleanup(() => { root.remove(); style.remove(); });

  let size = 'besar';
  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const status = el('div', { className: 'status' });
  const say = text => { status.textContent = text; };
  const persist = () => { try { localStorage.setItem(STORE, JSON.stringify(meteorTuningDiff())); } catch { /* private mode */ } };

  const infoTitle = el('b'), infoText = el('span');
  const info = el('div', { className: 'info' }, infoTitle, infoText);
  const HELP = 'Pasa el cursor sobre un ajuste para ver su explicación. Al mover cualquiera, el último impacto se repite desde el momento del impacto, en el mismo punto.';
  const explain = (title, text) => { infoTitle.textContent = title; infoText.textContent = text; };
  const idle = () => explain('Cómo se usa', HELP);

  // Last strike, so a replay hits the same point with the same seed and the
  // only difference is the value just moved.
  let last = null, replayTimer = 0, seedN = 1;
  const centre = () => {
    const c = ctx.CAM?.cur;
    return c ? { x: c.x, y: ctx.getGroundY?.(c.x, c.z) ?? 0, z: c.z } : null;
  };
  async function strike(point, seed) {
    await sim.prepare();
    sim.reset();
    if (!sim.launch(size, point, seed)) { say('Lanzamiento rechazado: ¿el punto está fuera de la ciudad?'); return false; }
    // Run the flight off-screen in one go: the replay starts at impact.
    for (let i = 0; i < 2400 && !sim.ledger.impacts.length; i++) sim.advanceFrame(1 / 30);
    last = { point, seed };
    return true;
  }
  const newSeed = () => (Date.now() ^ Math.imul(seedN++, 2654435761)) >>> 0;
  function replaySoon() {
    clearTimeout(replayTimer);
    replayTimer = setTimeout(() => {
      const point = last?.point ?? centre();
      if (!point) { say('La cámara aún no está lista'); return; }
      strike(point, last?.seed ?? newSeed())
        .then(ok => ok && say(`Repetición ${NAMES[size] ?? size} desde el impacto`))
        .catch(error => say(`Error: ${error.message}`));
    }, 200);
  }
  scope.trackCleanup(() => clearTimeout(replayTimer));

  const rows = [];
  const fmt = (v, step) => step >= 1 ? String(Math.round(v)) : v.toFixed(step < 0.01 ? 3 : 2);
  function row(section, [key, hint, min, max, step, text]) {
    const out = el('output'), colour = min === 'color';
    const input = colour ? el('input', { type: 'color' }) : el('input', { type: 'range', min, max, step });
    const label = el('label', {}, el('span', { textContent: hint }), out, input);
    const which = () => section === 'look' ? 'look' : size;
    // section: 'size' (meteor), 'nuclear' or 'look'.
    const show = () => {
      const [v, d] = meteorTuningValue(which(), key);
      input.value = v; out.textContent = colour ? v : fmt(v, step);
      label.classList.toggle('changed', v !== d);
    };
    const tell = () => {
      const [, d] = meteorTuningValue(which(), key);
      explain(`${hint}  (${key}, predeterminado ${colour ? d : fmt(d, step)})`, text);
    };
    input.addEventListener('input', () => {
      if (!setMeteorTuning(which(), key, colour ? input.value : Number(input.value))) return;
      show(); persist(); tell(); replaySoon();
    });
    label.addEventListener('pointerenter', tell);
    input.addEventListener('focus', tell);
    label.addEventListener('pointerleave', () => { if (!label.contains(document.activeElement)) idle(); });
    rows.push({ kind: section, show });
    return label;
  }

  const body = el('div', { className: 'body' });
  const meteorPart = el('div'), nuclearPart = el('div');
  body.append(meteorPart, nuclearPart);
  const section = (part, kind, [title, about, keys]) => {
    const h = el('h3', { textContent: title });
    h.addEventListener('pointerenter', () => explain(title, about));
    part.append(h);
    for (const k of keys) part.append(row(kind, k));
  };
  for (const g of NUCLEAR_GROUPS) section(nuclearPart, 'nuclear', g);
  for (const [title, about, keys] of GROUPS) {
    const h = el('h3', { textContent: title });
    h.addEventListener('pointerenter', () => explain(title, about));
    meteorPart.append(h);
    for (const k of keys) meteorPart.append(row('size', k));
    if (title === 'Galian & kolom') {
      const surge = el('input', { type: 'checkbox' });
      const surgeRow = el('label', {}, el('span', { textContent: 'segunda oleada' }), surge);
      surge.addEventListener('change', () => { setMeteorTuning(size, 'surge2', surge.checked); persist(); refresh(); replaySoon(); });
      surgeRow.addEventListener('pointerenter', () => explain('segunda oleada  (surge2)', 'Segunda oleada de polvo cuando la cortina de material expulsado cae de nuevo al suelo. Predeterminada solo para el gigante.'));
      rows.push({ kind: 'size', show: () => { const [v, d] = meteorTuningValue(size, 'surge2'); surge.checked = !!v; surgeRow.classList.toggle('changed', v !== d); } });
      meteorPart.append(surgeRow);
    }
  }
  const [lookTitle, lookAbout, lookKeys] = LOOK;
  const lh = el('h3', { textContent: lookTitle });
  lh.addEventListener('pointerenter', () => explain(lookTitle, lookAbout));
  meteorPart.append(lh);
  for (const k of lookKeys) meteorPart.append(row('look', k));

  /* Procedural Jakarta traffic incidents toggle (mogok, kecelakaan ringan, roadwork) */
  {
    const th = el('h3', { textContent: 'Tráfico procedural' });
    th.addEventListener('pointerenter', () => explain('Tráfico procedural', 'Activa o desactiva los incidentes de tráfico de Yakarta (autos averiados, choques leves con escolta/grúa y obras viales).'));
    const teToggle = el('input', { type: 'checkbox', checked: ctx.trafficEvents?.isEnabled?.() ?? true });
    const teOut = el('output', { textContent: teToggle.checked ? 'SÍ' : 'NO' });
    const teRow = el('label', {}, el('span', { textContent: 'Incidentes (averías / choques / obras)' }), teOut, teToggle);
    const syncTe = () => {
      const on = ctx.trafficEvents?.isEnabled?.() ?? teToggle.checked;
      teToggle.checked = !!on;
      const act = ctx.trafficEvents?.getActiveIncidents?.()?.length || 0;
      teOut.textContent = on ? (act > 0 ? `SÍ (${act})` : 'SÍ') : 'NO';
    };
    teToggle.addEventListener('change', () => {
      ctx.trafficEvents?.setEnabled?.(teToggle.checked);
      syncTe();
      say(teToggle.checked ? 'Incidentes de tráfico activados' : 'Incidentes de tráfico desactivados');
    });
    teRow.addEventListener('pointerenter', () => {
      syncTe();
      explain('Incidentes de tráfico', 'Vehículos averiados en el arcén, choques leves con sirenas de escolta/ambulancia/grúa y oleadas de viajeros en hora pico.');
    });
    rows.push({ kind: 'size', show: syncTe });
    rows.push({ kind: 'nuclear', show: syncTe });
    body.append(th, teRow);
  }
  const paste = el('textarea', { placeholder: 'Pega aquí el JSON de ajustes y luego pulsa Cargar', hidden: true });
  body.append(paste);
  body.addEventListener('pointerleave', idle);

  const sizeButtons = SIZES.map(s => {
    const b = el('button', { type: 'button', textContent: NAMES[s] ?? s });
    b.dataset.size = s;
    b.addEventListener('click', () => {
      if (s === size) return;
      // A different kind of event: the last strike point stays, its seed does not.
      if (isNuclear(s) !== isNuclear(size) && last) last = { point: last.point, seed: newSeed() };
      size = s; refresh(); replaySoon();
    });
    return b;
  });
  function refresh() {
    for (const b of sizeButtons) b.setAttribute('aria-pressed', String(b.dataset.size === size));
    const nuclear = isNuclear(size);
    meteorPart.hidden = nuclear; nuclearPart.hidden = !nuclear;
    title.textContent = nuclear ? 'Desarrollo nuclear' : 'Desarrollo de meteoros';
    for (const r of rows) if ((r.kind === 'nuclear') === nuclear) r.show();
  }

  const button = (text, fn, cls = '') => { const b = el('button', { type: 'button', textContent: text, className: cls }); b.addEventListener('click', fn); return b; };
  const launch = button('Nuevo lanzamiento', async () => {
    const point = centre();
    if (!point) { say('La cámara aún no está lista'); return; }
    try { if (await strike(point, newSeed())) say(`${NAMES[size] ?? size}: cayó en el centro de la pantalla`); }
    catch (error) { say(`Error: ${error.message}`); }
  }, 'go');
  const replay = button('Repetir', replaySoon);
  const copy = button('Copiar', async () => {
    const text = JSON.stringify(meteorTuningDiff(), null, 2);
    paste.hidden = false; paste.value = text;
    try { await navigator.clipboard.writeText(text); say('Ajustes modificados copiados'); }
    catch { paste.select(); say('Portapapeles bloqueado: copia manualmente desde el cuadro de abajo'); }
  });
  const load = button('Cargar', () => {
    if (paste.hidden || !paste.value.trim()) { paste.hidden = false; paste.value = ''; paste.focus(); say('Pega el JSON y pulsa Cargar otra vez'); return; }
    try {
      const { applied, refused } = applyMeteorTuning(JSON.parse(paste.value));
      persist(); refresh(); replaySoon();
      say(`${applied} valores aplicados${refused.length ? `, rechazados: ${refused.join(', ')}` : ''}`);
    } catch (error) { say(`JSON no válido: ${error.message}`); }
  });
  const reset = button('Restablecer', () => { resetMeteorTuning(size); persist(); refresh(); replaySoon(); say(`${NAMES[size] ?? size}: valores predeterminados restaurados`); });
  const resetAll = button('Restablecer todo', () => { resetMeteorTuning(); persist(); refresh(); replaySoon(); say('Todo volvió a los valores predeterminados'); });
  const title = el('h2', { textContent: 'Desarrollo de meteoros' });
  const min = button('–', () => { root.classList.toggle('min'); min.textContent = root.classList.contains('min') ? '+' : '–'; });
  min.setAttribute('aria-label', 'Minimizar');
  launch.addEventListener('pointerenter', () => explain('Nuevo lanzamiento', 'Nuevo impacto en el centro de la pantalla con una semilla nueva (meteoro: otra dirección de llegada). Después, cada ajuste que muevas repite este impacto.'));
  replay.addEventListener('pointerenter', () => explain('Repetir', 'Repite el último impacto desde el momento del impacto, con el mismo punto y la misma semilla.'));
  copy.addEventListener('pointerenter', () => explain('Copiar', 'Copia solo los valores que difieren de los predeterminados, como JSON.'));

  root.append(
    el('header', {}, title, min),
    el('div', { className: 'sizes' }, ...sizeButtons),
    el('div', { className: 'acts' }, launch, replay, copy, load, reset, resetAll),
    info, status, body,
  );
  // Keys typed into the panel must not drive the camera or the HUD.
  const stop = event => event.stopPropagation();
  for (const type of ['keydown', 'keyup', 'wheel', 'pointerdown']) root.addEventListener(type, stop);
  refresh();
  idle();
  say(Object.keys(meteorTuningDiff()).length ? 'Ajustes guardados cargados' : '');
  return { dispose: () => scope.dispose(), refresh };
}
