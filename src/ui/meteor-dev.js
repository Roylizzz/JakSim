import {
  applyMeteorTuning, meteorTuningDiff, meteorTuningValue, resetMeteorTuning, setMeteorTuning,
} from '../disaster/meteor-volume.js';
import {
  ALIEN_TUNING, alienTuningDiff, alienTuningValue, applyAlienTuning,
  isolateAlienDebugLayers, resetAlienTuning, setAlienTuning,
} from '../disaster/alien-tuning.js';

// Unified /dev (?dev) live disaster customization & isolated debug panel.
// Organized into three clean tabs (Meteor | Nuklir | Alien) with collapsible sections,
// live real-time Alien optical/physics sliders, 7 isolated debug layer toggles, 3-foot
// stride smoke settings, and unified JSON export/import.

const STORE = 'jaksim.meteorDev.v1';
const ALIEN_STORE = 'jaksim.alienDev.v16';

const TAB_SIZES = {
  meteor: [['kecil', 'Kecil'], ['besar', 'Besar'], ['raksasa', 'Raksasa']],
  nuclear: [['localized', 'Lokal'], ['regional', 'Regional']],
  alien: [['colossus', 'Colossus'], ['titan', 'Titan'], ['incursion', 'Incursion']],
};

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

const MATERIAL_ABOUT = 'Warna debu fluida 3D, satu preset per bencana. Dari suhu dan kepekatan fluida: pijar saat impact, mendingin saat menyebar, belang saat bercampur, lalu menipis ikut langit.';

const METEOR_GROUPS = [
  ['Ledakan impact', 'Skala dasar tumbukan. Semua efek lain (kubah, api, kerusakan gedung, kawah) ikut menskala dari sini.', [
    ['crater', 'diameter kawah (m)', 5, 250, 1, 'Lebar lubang kawah. Makin lebar, makin kuat tekanan dan makin jauh debu.'],
    ['depth', 'dalam kawah (m)', 1, 80, 0.5, 'Seberapa dalam lubang digali ke tanah.'],
    ['reach', 'radius kerusakan berat (m)', 30, 1400, 5, 'Sampai mana gelombang kejut merobohkan gedung dan pohon.'],
    ['power', 'daya ledakan (x)', 0.2, 4, 0.05, 'Pengali energi: tekanan, angin ledakan, panas, lontaran, dan getaran tanah.'],
    ['speed', 'kecepatan front (m/s)', 20, 400, 1, 'Kecepatan dasar gelombang kejut yang menyapu keluar.'],
    ['fires', 'jumlah api lontaran (x)', 0, 5, 0.05, 'Pengali jumlah titik api dari batuan pijar yang jatuh di sekitar kawah.'],
    ['sparks', 'jumlah percikan (x)', 0, 5, 0.05, 'Pengali partikel percikan/puing kecil yang terlempar saat impact.'],
    ['shockBlur', 'blur gelombang kejut (x)', 0, 5, 0.05, 'Kekuatan distorsi/blur udara panas di front gelombang kejut.'],
    ['shockLife', 'lama blur kejut (s)', 1, 40, 0.5, 'Berapa detik blur gelombang kejut masih terlihat.'],
  ]],
  ['Meteor terbang', 'Bentuk meteor di udara sebelum menghantam.', [
    ['radius', 'ukuran bola meteor (m)', 1, 80, 0.5, 'Besar bola api meteor saat terbang.'],
    ['fragments', 'pecahan min', 0, 20, 1, 'Jumlah pecahan paling sedikit.'],
    ['fragmentsMax', 'pecahan max', 0, 20, 1, 'Jumlah pecahan paling banyak.'],
    ['altitude', 'ketinggian mulai (m)', 300, 4000, 10, 'Dari ketinggian berapa meteor mulai kelihatan.'],
    ['flight', 'terbang min (s)', 1, 16, 0.05, 'Lama terbang paling cepat, dari muncul sampai menghantam.'],
    ['flightMax', 'terbang max (s)', 1, 16, 0.05, 'Lama terbang paling lama.'],
    ['drag', 'hambatan udara', 0.002, 0.05, 0.001, 'Seberapa cepat udara memperlambat dan memanaskan meteor.'],
  ]],
  ['Sweep & tirai', 'Dinding debu di tanah dan kerucut lontaran kawah.', [
    ['scour', 'debu dikeruk front', 0, 16, 0.1, 'Debu yang diangkat dari tanah oleh gelombang kejut.'],
    ['frontLift', 'tinggi dorongan front (m)', 1, 40, 0.5, 'Setinggi apa gelombang kejut mendorong debu ke atas.'],
    ['fine', 'debu halus lontaran', 0, 6, 0.05, 'Debu halus terang dari galian kawah.'],
    ['coarse', 'grit lontaran', 0, 8, 0.05, 'Pasir/kerikil gelap dari galian.'],
    ['curtain', 'tirai lontaran tajam', 0, 2, 0.01, 'Kerucut tajam di detik awal tirai (per ukuran).'],
    ['curtainDust', 'debu tirai ke simulasi', 0, 4, 0.05, 'Banyaknya debu yang dilepas dinding tirai ke simulasi.'],
    ['settleFine', 'jatuh debu halus (m/s)', 0, 1, 0.01, 'Kecepatan jatuh debu halus.'],
    ['settleCoarse', 'jatuh grit (m/s)', 0, 6, 0.05, 'Kecepatan jatuh pasir/kerikil.'],
    ['deposit', 'endap di tanah', 0, 5, 0.05, 'Seberapa cepat debu dekat tanah hilang karena mengendap.'],
  ]],
  ['Galian & domain', 'Semburan kawah dan ukuran kotak simulasi debu.', [
    ['excavate', 'lama semburan galian (s)', 0, 4, 0.05, 'Berapa lama material menyembur keluar dari lubang.'],
    ['heat', 'panas semburan', 0, 12, 0.1, 'Panas semburan galian.'],
    ['lobes', 'jumlah lobus rim', 0, 10, 1, 'Gumpalan debu yang menyembul di bibir kawah.'],
    ['lobeHeat', 'panas lobus', 0, 8, 0.1, 'Panas gumpalan bibir kawah.'],
    ['column', 'kolom raksasa (s)', 0, 30, 0.5, 'Lama kolom besar di tengah kawah.'],
    ['life', 'umur simulasi debu (s)', 8, 160, 1, 'Berapa detik awan disimulasikan sebelum diambil alih asap biasa.'],
    ['height', 'tinggi kotak simulasi (m)', 40, 600, 5, 'Plafon simulasi.'],
  ]],
  ['Warna debu meteor', MATERIAL_ABOUT, MATERIAL_ROWS('meteor')],
];

const NUCLEAR_GROUPS = [
  ['Ledakan nuklir', 'Skala ledakan utama dan kerusakan kota.', [
    ['reach', 'radius kerusakan berat (m)', 100, 4000, 10, 'Sampai mana gelombang kejut meratakan gedung dan pohon.'],
    ['outer', 'radius kerusakan ringan (m)', 200, 9000, 10, 'Ekor tekanan: atap, kaca, dan bangunan ringan masih rusak sampai sini.'],
    ['power', 'daya ledakan (x)', 0.2, 3, 0.05, 'Pengali energi tekanan, angin ledakan, panas, dan getaran tanah.'],
    ['speed', 'kecepatan front (m/s)', 40, 500, 1, 'Kecepatan dasar gelombang kejut.'],
    ['crater', 'diameter kawah (m)', 20, 500, 1, 'Lebar kawah di ground zero.'],
    ['depth', 'dalam kawah (m)', 2, 150, 0.5, 'Kedalaman kawah.'],
    ['fires', 'api massal (0..1)', 0, 1, 0.01, 'Banyaknya blok kota yang terbakar kilat panas.'],
    ['lifetime', 'umur awan & zona (s)', 30, 900, 5, 'Durasi awan jamur dan zona bahaya.'],
    ['shockBlur', 'blur gelombang kejut (x)', 0, 5, 0.05, 'Distorsi udara panas di front gelombang kejut.'],
    ['shockLife', 'lama blur kejut (s)', 1, 40, 0.5, 'Durasi blur gelombang kejut.'],
  ]],
  ['Bola api & jamur', 'Bola api di ground zero, batang, dan kepala jamur.', [
    ['radius', 'radius dasar bola api (m)', 4, 120, 0.5, 'Ukuran dasar bola api.'],
    ['fireball', 'besar bola api (x radius)', 1, 10, 0.05, 'Diameter akhir kubah api relatif ke radius dasar.'],
    ['fireballRate', 'laju mengembang', 0.3, 8, 0.05, 'Kecepatan kubah api mengembang.'],
    ['domeDur', 'lama kubah nempel tanah (s)', 0.2, 10, 0.05, 'Durasi kubah api duduk di tanah sebelum terangkat.'],
    ['glowTau', 'lama pijar (s)', 2, 90, 0.5, 'Durasi pijar oranye setelah terangkat.'],
    ['emberTau', 'lama bara lipatan (s)', 5, 300, 1, 'Durasi merah bara tersisa di lipatan awan.'],
    ['altitude', 'tinggi jamur (m)', 150, 3000, 10, 'Ketinggian kepala jamur berhenti naik.'],
    ['lift', 'daya angkat', 0.01, 0.4, 0.002, 'Kekuatan panas mengangkat kolom.'],
    ['heatDecay', 'laju dingin', 0.01, 0.5, 0.005, 'Kecepatan pendinginan awan.'],
    ['stemMin', 'tebal batang min', 0.05, 0.4, 0.001, 'Batang paling tipis relatif ke kepala.'],
    ['stemMax', 'tebal batang max', 0.05, 0.4, 0.001, 'Batang paling tebal relatif ke kepala.'],
    ['roll', 'lama gulungan toroid (s)', 0.5, 20, 0.1, 'Durasi kepala menggulung jadi cincin toroid.'],
    ['spin', 'putaran cincin (x)', 0, 3, 0.01, 'Kecepatan putar cincin vortex di kepala.'],
    ['umbrella', 'melebar di puncak', 0, 0.12, 0.001, 'Pelebaran payung di puncak.'],
  ]],
  ['Sweep nuklir & surge', 'Gelombang debu 3D dan arus debu level jalan.', [
    ['surge', 'kecepatan hempasan (m/s)', 0, 300, 1, 'Angin ledakan di belakang front.'],
    ['head', 'tinggi kepala surge (m)', 0, 300, 1, 'Tinggi dinding debu dan ruang fluidanya.'],
    ['lobes', 'ketidakrataan tepi', 0, 0.8, 0.01, 'Variasi tepi sapuan antar arah.'],
    ['dust', 'debu dikeruk (x)', 0, 4, 0.05, 'Pengali debu yang diangkat dari tanah.'],
    ['turbulence', 'turbulensi', 0, 30, 0.5, 'Kekuatan pusaran dinding debu.'],
    ['inflow', 'panas kaki batang', 0, 80, 0.5, 'Panas yang menggerakkan angin balik ke ground zero.'],
    ['updraft', 'isapan naik batang (m/s)', 0, 80, 0.5, 'Kecepatan naik udara di kaki batang jamur.'],
    ['drawDelay', 'mulai tarikan balik', 0.2, 4, 0.05, 'Kapan angin balik mulai relatif ke waktu front.'],
    ['drawLife', 'lama tarikan balik (s)', 5, 400, 1, 'Durasi angin balik.'],
    ['feed', 'lebar kaki batang (x)', 0.5, 6, 0.05, 'Lebar area sedot debu di ground zero.'],
    ['buoyancy', 'daya apung udara panas', 0, 4, 0.05, 'Daya apung udara panas.'],
    ['load', 'berat debu', 0, 8, 0.1, 'Berat arus densitas debu.'],
    ['settleFine', 'jatuh debu halus (m/s)', 0, 2, 0.01, 'Kecepatan endap debu halus.'],
    ['settleCoarse', 'jatuh grit (m/s)', 0, 6, 0.05, 'Kecepatan endap pasir/kerikil.'],
    ['deposit', 'menempel ke tanah', 0, 5, 0.05, 'Kecepatan deposisi butir kasar.'],
    ['cool', 'lama udara panas (s)', 2, 200, 1, 'Durasi udara panas.'],
    ['life', 'umur fluida sweep (s)', 20, 600, 5, 'Umur simulasi fluida sweep.'],
    ['surgeScour', 'surge jalan: keruk (x)', 0, 6, 0.05, 'Debu dikeruk lapisan jalan.'],
    ['surgeG', 'surge jalan: berat (x g)', 0.02, 2, 0.01, 'Berat arus debu jalan.'],
    ['surgeDrag', 'surge jalan: gesekan', 0, 3, 0.01, 'Gesekan jalan dan bangunan.'],
    ['surgeCouple', 'surge jalan: ikut 3D', 0, 5, 0.05, 'Kopling angin 3D ke arus jalan.'],
    ['surgeLoft', 'surge jalan: terangkat', 0, 0.5, 0.005, 'Laju debu jalan terangkat.'],
    ['surgeMaxV', 'surge jalan: maks v', 10, 200, 1, 'Batas kecepatan arus jalan.'],
    ['surgeMaxH', 'surge jalan: tebal maks', 5, 120, 1, 'Tebal maksimal arus jalan.'],
    ['surgeDensity', 'surge jalan: kepekatan', 0, 5, 0.05, 'Kepekatan visual arus jalan.'],
  ]],
  ['Cincin kondensasi', 'Cincin awan putih (pileus/collar) saat menembus lapisan lembap.', [
    ['layerMin', 'tinggi lapisan min', 0.3, 1.2, 0.01, 'Lapisan lembap terendah relatif ke tinggi jamur.'],
    ['layerMax', 'tinggi lapisan max', 0.3, 1.2, 0.01, 'Lapisan lembap tertinggi.'],
    ['ringDelay', 'mulai muncul (s)', 0, 30, 0.1, 'Jeda sebelum cincin terlihat.'],
    ['ringFade', 'lama muncul (s)', 0.1, 15, 0.1, 'Durasi fade-in cincin.'],
    ['ringBase', 'lebar awal (x kepala)', 0.5, 3, 0.01, 'Jari-jari awal cincin.'],
    ['ringMax', 'lebar maksimal (x kepala)', 0.5, 6, 0.05, 'Jari-jari maksimal cincin.'],
    ['ringBand', 'lebar pita', 0.05, 1.5, 0.01, 'Lebar pita cincin.'],
    ['ringTube', 'tebal cincin', 0.2, 3, 0.05, 'Tebal vertikal cincin.'],
    ['ringPush', 'dorongan cincin keluar', 0, 40, 0.5, 'Sentakan keluar saat tembus.'],
    ['ringGrow', 'cincin meluas (m/s)', 0, 40, 0.5, 'Kecepatan meluas setelah lepas.'],
    ['evapTau', 'lama menguap (s)', 4, 120, 1, 'Durasi cincin sebelum menguap.'],
  ]],
  ['Warna debu nuklir', MATERIAL_ABOUT, MATERIAL_ROWS('nuklir')],
];

const LOOK = ['Tampilan awan (semua ukuran)', 'Cara awan digambar tanpa mengubah fisika.', [
  ['opacity', 'kepekatan', 0, 3, 0.01, 'Seberapa buram awan.'],
  ['bright', 'terang debu', 0.3, 2, 0.01, 'Kecerahan warna debu.'],
  ['detail', 'detail noise', 0, 1.5, 0.01, 'Tekstur halus permukaan awan.'],
  ['dither', 'dither', 0, 1, 0.01, 'Acakan posisi sampel per pixel.'],
  ['jet', 'semburan uap kontak', 0, 2, 0.01, 'Semburan uap terang saat kontak meteor.'],
  ['trail', 'jejak meteor dalam debu', 0, 2, 0.01, 'Kepekatan jejak asap meteor di dalam debu.'],
  ['steps', 'jumlah step (x)', 0.5, 3, 0.05, 'Pengali jumlah sampel raymarch.'],
]];

// 7 Independent Debug Layer Toggles for Alien Singularity isolation & validation.
const ALIEN_DEBUG_TOGGLES = [
  ['dbgLensing', 'Lensing', 'Distorsi optik screen-space yang melengkungkan jalan & siluet gedung ke arah black hole tanpa merusak topology mesh.'],
  ['dbgSuctionBlur', 'Suction Blur', 'Directional infall motion blur 12-tap yang mengalir halus menuju void dengan proteksi inti hitam.'],
  ['dbgMeshDeform', 'Mesh Bend', 'Deformation cage & cantilever bending terbatas (<= 11.5 m) pada gedung di sekitar rift. Matikan untuk cek siluet murni.'],
  ['dbgAttraction', 'Attraction', 'Gaya tarik gravitasi fisik pada gedung, mobil, puing, pelat aspal, dan partikel MPM. Matikan untuk cek lensing di kota utuh.'],
  ['dbgFluid', '3D Fluid', 'Simulasi debu & asap volumetrik 3D inward vortex menuju singularity.'],
  ['dbgEmissive', 'Emissive', 'Cincin akresi crimson di tanah, Fresnel rim kubah, dan pantulan cahaya HDR crimson.'],
  ['dbgClip', 'Void Clip', 'Pemotongan geometri/depth/bayangan serta penyerapan objek tepat di event horizon SDF.'],
];

// Live global Alien sliders grouped cleanly into collapsible accordion sections.
const ALIEN_GLOBAL_GROUPS = [
  ['Gravitational Lensing & Suction Blur', 'Distorsi ruang-waktu screen-space dan directional infall blur di sekitar singularity (update langsung real-time!).', true, [
    ['lensStrength', 'kekuatan lensing', 0, 2.5, 0.02, 'Seberapa kuat jalan dan siluet gedung melengkung ke arah black hole (fold-free, default 1.26).'],
    ['lensRadiusMul', 'radius lensing (x dome)', 1.5, 12.0, 0.1, 'Jangkauan lengkungan optik relatif terhadap radius kubah hitam (default 4.3x).'],
    ['lensMaxRatio', 'batas anti-lipat UV', 0.15, 0.76, 0.01, 'Batas defleksi maksimum terhadap radius layar dome agar Jacobian UV selalu > 0 (anti duplikasi).'],
    ['domeSoftness', 'kelembutan tepi dome hitam', 0.15, 2.5, 0.05, 'Lebar transisi optik lembut + anti-aliased SDF di pinggir kubah hitam agar tidak tajam/bergerigi.'],
    ['blurStrength', 'kekuatan suction blur', 0, 2.0, 0.02, 'Intensitas tarikan directional infall blur yang mengalir ke event horizon.'],
    ['blurMaxPx', 'panjang streak blur (px)', 4, 72, 1, 'Panjang maksimal streak motion blur arah hisapan menuju black hole.'],
    ['blurRadiusMul', 'radius blur (x dome)', 1.4, 8.0, 0.1, 'Area jangkauan suction blur; area di luar radius ini tetap tajam.'],
    ['blurSwirlMix', 'pusaran blur aktif', 0, 0.75, 0.02, 'Komponen putaran spiral blur saat rift masih besar (otomatis turun ke 0 saat collapse).'],
    ['blurDispPx', 'dispersi kromatik rim (px)', 0, 3.5, 0.05, 'Split RGB halus tepat di bibir event horizon.'],
  ]],
  ['Bending & Direct Suction', 'Sedot cepat & berputar masuk ke event horizon lalu hilang (default 6.00x, swirl 0.82), dilanjutkan Terminal Infall & Rapid Pinch-Off.', false, [
    ['pullGMul', 'kecepatan sedot (x)', 0.2, 6.0, 0.05, 'Pengali akselerasi tarikan gravitasi ke dalam untuk semua gedung, pohon, mobil, NPC, dan puing (default 6.00).'],
    ['activeSwirl', 'putaran opsional (0 = lurus)', 0, 0.85, 0.02, 'Default 0.82: pusaran spiral cepat masuk ke event horizon tanpa terjebak orbit. Turunkan ke 0 untuk sedot lurus.'],
    ['collapseVacuumMul', 'pengali vakum collapse (x)', 1.0, 14.0, 0.1, 'Lonjakan tarikan radial murni (swirl = 0) saat singularity mengecil agar nol objek tersisa melayang.'],
    ['maxInfallSpeed', 'kecepatan maks hisap (m/s)', 60, 650, 5, 'Batas kecepatan objek saat melesat masuk ke dalam singularity (default 390 m/s).'],
    ['maxBendMul', 'kelenturan bengkok gedung (x)', 0, 2.0, 0.05, 'Pengali batas strain cantilever & deformation cage gedung (tetap terbatasi anti segitiga raksasa).'],
    ['tidalStrength', 'spaghettification tidal (x)', 0, 2.5, 0.05, 'Regangan memanjang diferensial + penyempitan melintang (volume-preserving, anti inversi segitiga) saat objek tersedot ke rift.'],
  ]],
  ['Rift Rebound & Wind Aftermath', 'Kontrol penuh dorongan dekompresi saat rift menutup (hollow sweep), tebal asap, warna, geseran kotak mengikuti angin, dan erosi pinggir.', false, [
    ['terminalDur', 'fase 2: terminal infall (s)', 0.10, 1.8, 0.02, 'Durasi hisapan serentak memuncak sebelum pinch-off (rebound masih terkunci OFF).'],
    ['terminalPullMul', 'fase 2: lonjakan tarik (x)', 1.0, 10.0, 0.1, 'Pengali tarikan gravitasi selama Terminal Infall agar semua objek tersedot serentak.'],
    ['terminalBlurMul', 'fase 2: lonjakan blur (x)', 1.0, 3.5, 0.05, 'Pengali directional suction blur selama Terminal Infall.'],
    ['reboundStrength', 'kekuatan hempasan asap (x)', 0, 6.0, 0.05, 'Kekuatan dorongan radial horizontal keluar tepat saat singularity menutup habis (default 4.40).'],
    ['reboundFrontSpeed', 'kecepatan front blast (x)', 0.4, 3.5, 0.05, 'Pengali kecepatan rambat gelombang kejut wall-jet keluar (default 3.5).'],
    ['reboundDur', 'durasi impuls inti (s)', 0.15, 2.2, 0.02, 'Lama jendela impuls tekanan balik inti setelah pinch-off (default 0.48 s).'],
    ['reboundFrontSpan', 'lama dorongan front (s)', 1.5, 12.0, 0.1, 'Durasi total gelombang front mendorong asap sebelum meluncur bebas bersama angin (default 2.0 s).'],
    ['reboundRadiusMul', 'radius rebound (x dome)', 2.0, 14.0, 0.1, 'Jangkauan maksimal hempasan tekanan balik relatif terhadap radius kubah awal (default 3.2x).'],
    ['reboundHollow', 'mata tengah kosong (hollow)', 0, 1.0, 0.02, '0 = cakram padat penuh; 1.0 = rongga tengah bersih di balik dinding asap bergulung (default 1.0).'],
    ['reboundScour', 'debu & kepulan dekompresi', 0, 2.0, 0.02, '0 = murni dorong asap sisa; 1.00 = scour penuh setara fluida 3D meteor pada dinding keluar (default 0.18).'],
    ['reboundDivRelax', 'tendangan horizontal (div)', 0, 0.96, 0.01, 'Pelonggaran divergensi ekspansi (legacy; fase 3-4 kini memakai proyeksi inkompresibel penuh).'],
    ['reboundBuoyancy', 'daya apung naik (buoyancy)', 0, 2.5, 0.02, 'Daya apung tambahan (fase 3-4 terangkat fisik oleh piston dekompresi & proyeksi tekanan).'],
    ['reboundOpacity', 'kepekatan asap rebound', 0.08, 1.2, 0.02, 'Opasitas awan asap setelah rift menutup (default 0.40).'],
    ['reboundWhitenTau', 'waktu asap memutih (s)', 0.6, 18.0, 0.2, 'Konstanta waktu transisi warna asap menjadi abu pucat (default 2.2 s).'],
    ['reboundWindDrift', 'kecepatan hanyut angin (x)', 0.2, 4.0, 0.05, 'Pengali laju angin alami pada fase 4 turbulent expansion (default 0.85).'],
    ['reboundWindShear', 'kemiringan wind shear (x)', 0, 2.5, 0.05, 'Beda kecepatan angin atas vs jalanan agar awan miring dan ketarik menjadi pita realistis (default 1.25).'],
    ['relaxLife', 'lama asap tersisa (s)', 6.0, 120.0, 1.0, 'Durasi total asap sisa bergulung dan hanyut terbawa angin sebelum larut total (default 40 s).'],
    ['reboundFadeErosion', 'erosi pinggir (non-flat fade)', 0, 1.0, 0.02, '0 = pudar rata seragam; 0.56 = pinggiran tipis larut lembut jadi pita kabut tanpa melubangi inti awan.'],
    ['reboundOpticPulse', 'denyut refraksi rebound', 0, 1.8, 0.05, 'Kekuatan riak distorsi optik singkat keluar tepat saat singularity menutup (tanpa flash/fireball).'],
  ]],
  ['Tripod Death & Stride Smoke', 'Kecepatan jalan, wall-jet hantaman saat tripod jatuh mati, warna abu terpadu, turbulensi, dan asap pijakan 3 kaki.', false, [
    ['walkSpeedMul', 'kecepatan jalan tripod (x)', 0.4, 3.2, 0.05, 'Pengali kecepatan stride & cadence tripod di semua regime jalan (STALK, STRIDE, SURGE cepat).'],
    ['deathSmokeGain', 'massa asap jatuh (x)', 0, 3.0, 0.05, 'Pengali intensitas cincin hollow kepala & kepulan saat tripod tumbang menghantam tanah (default 0.82).'],
    ['deathSmokeRadius', 'radius sapuan jatuh (x)', 0.5, 3.0, 0.05, 'Pengali lebar jangkauan cincin dorongan & domain fluida saat tripod jatuh (default 1.05).'],
    ['deathSmokeJetSpeed', 'kecepatan sembur jatuh (x)', 0.4, 3.0, 0.05, 'Pengali kecepatan dorongan tekanan radial dari kepala tripod (default 1.85).'],
    ['deathSmokeOpacity', 'kepekatan asap jatuh', 0.1, 1.2, 0.02, 'Opasitas visual awan debu saat tripod jatuh mati (default 0.38).'],
    ['deathSmokeLife', 'lama asap jatuh (s)', 10.0, 120.0, 1.0, 'Durasi asap bangkai hanyut terbawa angin dan tererosi sebelum lenyap total (default 44 s).'],
    ['deathAshBlend', 'campur abu pucat terpadu', 0, 1.0, 0.02, '0 = warna tanah mentah; 0.72 = menyatu ke palet abu-abu hangat/pucat yang sama dengan awan rift.'],
    ['strideOpacity', 'opasitas asap kaki', 0.1, 1.2, 0.02, 'Opasitas visual kepulan debu pijakan kaki & emergence (default 0.44).'],
    ['smokeVorticity', 'turbulensi gulungan (x)', 0, 4.0, 0.05, 'Pengali vorticity confinement untuk semua asap alien (rift, death, dan stride).'],
    ['footSmokeEnabled', 'asap pijakan aktif', 'toggle', 0, 1, 'Aktifkan/matikan fluida asap saat kaki tripod menghantam tanah.'],
    ['footSmokeAll3', 'asap serentak 3 kaki', 'toggle', 0, 1, 'Pusatkan domain fluida ke tubuh tripod agar asap dari ketiga kaki pertama & langkah tetap hidup bersamaan.'],
    ['footSmokeGain', 'kepekatan asap kaki (x)', 0, 3.0, 0.05, 'Pengali kepadatan dan massa debu pada setiap hentakan kaki tripod.'],
    ['footSmokeRadius', 'radius sapuan asap kaki (x)', 0.4, 2.5, 0.05, 'Pengali jarak sebaran cincin debu dan ukuran domain 3 kaki.'],
    ['footSmokeLife', 'lama asap bertahan (x)', 0.3, 3.0, 0.05, 'Pengali durasi asap kaki bertahan dan terbawa angin.'],
    ['footSmokeLobes', 'lobus asap 3-arah', 0, 0.8, 0.02, 'Ketidaksimetrisan semburan debu radial dari ujung kaki.'],
  ]],
  ['Emergence & Fracture Physics', 'Fase keluarnya tripod dari bawah tanah: tonjolan terrain, patahan pelat aspal, dan tanah MPM.', false, [
    ['heaveScale', 'tinggi tonjolan tanah (x)', 0.2, 2.5, 0.05, 'Pengali tinggi ground heave saat tripod mendorong dari bawah tanah.'],
    ['legDeploySpeed', 'kecepatan keluar 3 kaki (x)', 0.4, 2.5, 0.05, 'Kecepatan fase sekuensial kaki 1, 2, dan 3 menembus permukaan.'],
    ['bondYieldMul', 'kekuatan retak aspal (x)', 0.3, 2.5, 0.05, 'Ambang patah ikatan pelat aspal sebelum terlepas jadi Rapier rigid body.'],
    ['mpmEnabled', 'simulasi tanah MPM', 'toggle', 0, 1, 'Aktifkan partikel tanah elastoplastis MLS-MPM lokal saat breakthrough dan singularity.'],
  ]],
  ['Emissive & Volumetric Optics', 'Keseimbangan cahaya crimson dan transparansi debu agar lensing dan detail material tetap terbaca.', false, [
    ['ringGlowMul', 'terang cincin & rim crimson', 0, 2.0, 0.02, 'Kecerahan cincin akresi tanah dan tepi Fresnel kubah hitam.'],
    ['nightLightMul', 'cahaya pantul crimson', 0, 2.0, 0.02, 'Intensitas pantulan cahaya merah pada gedung dan jalan sekitar.'],
    ['fluidExtMul', 'kepekatan debu vortex 3D', 0, 1.5, 0.02, 'Opasitas kepulan debu fluida saat rift muncul & aktif (default 0.52, setara asap jatuh tripod).'],
  ]],
];

// Per-archetype (Colossus / Titan / Incursion) geometry & timing knobs.
const ALIEN_ARCH_GROUP = [
  'Archetype Scale & Rift Size',
  'Ukuran fisik tripod dan singularity khusus kelas yang dipilih (berlaku pada Launch / Rift berikutnya).',
  false,
  [
    ['tripodHeight', 'tinggi tripod (m)', 80, 750, 5, 'Tinggi total tripod (skala kaki, langkah, dan massa ikut menyesuaikan).'],
    ['footPadR', 'radius jejak kaki (m)', 5, 50, 0.5, 'Radius kontak kaki pada tanah, bangunan hancur, dan pemicu asap.'],
    ['crushH', 'tinggi maks gedung terinjak (m)', 20, 300, 5, 'Gedung di bawah tinggi ini hancur langsung saat diinjak/disapu kaki.'],
    ['domeRx', 'radius horizontal rift (m)', 14, 180, 1, 'Radius horizontal kubah hitam singularity di permukaan tanah.'],
    ['domeRy', 'tinggi kubah rift (m)', 10, 140, 1, 'Tinggi puncak kubah hitam singularity.'],
    ['reach', 'radius jangkauan gravitasi (m)', 120, 1200, 10, 'Jangkauan medan tarik gravitasi dan kerusakan struktur sekitar rift.'],
    ['crater', 'diameter cekungan tanah (m)', 16, 200, 1, 'Diameter cekungan permanen yang ditinggalkan setelah rift menutup.'],
    ['depth', 'dalam cekungan (m)', 4, 70, 1, 'Kedalaman cekungan tanah permanen.'],
    ['pullG', 'gravitasi dasar (m/s2)', 60, 480, 5, 'Akselerasi dasar medan gravitasi kelas ini sebelum dikali Pull Multiplier.'],
    ['riftDur', 'lama rift terbuka (s)', 2.0, 24.0, 0.2, 'Durasi fase absorpsi aktif sebelum rift mulai mengecil (collapse).'],
    ['collapseDur', 'lama mengecil pinch-off (s)', 0.10, 3.0, 0.02, 'Durasi kubah hitam mengecil cepat (100% -> titik -> 0%) sebelum melepaskan hempasan asap keluar (default 0.24 s).'],
    ['chargeDur', 'lama charging senjata (s)', 0.4, 6.0, 0.1, 'Durasi pengumpulan energi di core sebelum proyektil ditembakkan.'],
    ['formDur', 'lama pembentukan rift (s)', 0.2, 2.5, 0.05, 'Durasi kubah hitam mengembang dari titik hantaman.'],
    ['arrivalDur', 'lama petir kedatangan (s)', 0.8, 8.0, 0.1, 'Durasi anomali atmosfer dan sambaran petir sebelum emergence.'],
    ['power', 'daya struktural (x)', 0.3, 3.0, 0.05, 'Pengali daya rusak struktur saat fase gravitasi aktif.'],
  ],
];

const CSS = `
#meteor-dev{position:fixed;top:12px;right:12px;z-index:60;width:344px;max-height:calc(100vh - 24px);display:flex;flex-direction:column;
  background:var(--glass,rgba(14,16,13,.80));backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);border-radius:var(--r-out,13px);
  color:var(--ink,#f6f7f2);font:400 12px/1.35 var(--sans,'Bricolage Grotesque',system-ui);font-variant-numeric:tabular-nums;box-shadow:var(--shadow,0 12px 36px rgba(0,0,0,.45))}
#meteor-dev header{flex:0 0 auto;display:flex;align-items:center;gap:6px;padding:8px 8px 4px}
#meteor-dev h2{flex:1;margin:0 0 0 4px;font:700 13px/1 var(--sans,'Bricolage Grotesque',system-ui);letter-spacing:-.01em}
#meteor-dev .mod-cnt{font:700 11px/1 var(--sans,'Bricolage Grotesque',system-ui);color:var(--lime,#c9f23b);margin-right:2px}
#meteor-dev button{all:unset;box-sizing:border-box;cursor:pointer;padding:6px 8px;white-space:nowrap;border-radius:var(--r-in,7px);color:var(--dim,rgba(246,247,242,.68));text-align:center}
#meteor-dev button:hover{background:rgba(255,255,255,.08);color:var(--ink,#f6f7f2)}
#meteor-dev button[aria-pressed=true],#meteor-dev button.go{color:#11130e;background:var(--lime,#c9f23b);font-weight:700}
#meteor-dev .tabs{flex:0 0 auto;display:grid;grid-template-columns:repeat(3,1fr);gap:3px;padding:4px 8px 0}
#meteor-dev .tabs button{background:rgba(255,255,255,.04);font-weight:700}
#meteor-dev .tabs button[aria-pressed=true]{background:var(--lime,#c9f23b);color:#11130e}
#meteor-dev .sizes{flex:0 0 auto;display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:3px;padding:4px 8px 0}
#meteor-dev .sizes button{background:rgba(255,255,255,.03);padding:5px 6px}
#meteor-dev .sizes button[aria-pressed=true]{background:rgba(201,242,59,.18);color:var(--lime,#c9f23b);font-weight:700}
#meteor-dev .acts{flex:0 0 auto;display:flex;flex-wrap:wrap;gap:3px;padding:6px 8px 0}
#meteor-dev .acts button{flex:1 1 auto;background:rgba(255,255,255,.05);padding:5px 7px;font-size:11px}
#meteor-dev .acts button.go{background:var(--lime,#c9f23b);color:#11130e}
#meteor-dev .info{flex:0 0 auto;margin:6px 8px 2px;padding:7px 9px;border-radius:var(--r-in,7px);background:rgba(0,0,0,.30);min-height:42px;overflow:hidden}
#meteor-dev .info b{display:block;font-weight:700;margin-bottom:2px;font-size:11px}
#meteor-dev .info span{display:block;color:var(--dim,rgba(246,247,242,.68));font-size:11px;line-height:1.35}
#meteor-dev .status{flex:0 0 auto;padding:2px 10px 4px;color:var(--lime,#c9f23b);font-size:11px;line-height:1.3;min-height:18px}
#meteor-dev .body{flex:1 1 auto;min-height:0;overflow:auto;padding:2px 8px 8px;display:flex;flex-direction:column;gap:5px}
#meteor-dev details.sec{border-radius:var(--r-in,7px);background:rgba(255,255,255,.035);padding:2px 4px}
#meteor-dev details.sec[open]{padding-bottom:6px}
#meteor-dev summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;padding:6px 6px;font:700 12px/1.2 var(--sans,'Bricolage Grotesque',system-ui);user-select:none}
#meteor-dev summary::-webkit-details-marker{display:none}
#meteor-dev summary .chev{color:var(--dim,rgba(246,247,242,.56));font-weight:400;font-size:11px}
#meteor-dev details.sec[open] summary .chev{color:var(--lime,#c9f23b)}
#meteor-dev .dbg-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:4px;padding:2px 4px 4px}
#meteor-dev .dbg-grid button{background:rgba(0,0,0,.28);padding:6px 8px;font-size:11px;display:flex;align-items:center;justify-content:space-between;text-align:left}
#meteor-dev .dbg-grid button[aria-pressed=true]{background:rgba(201,242,59,.18);color:var(--lime,#c9f23b);font-weight:700}
#meteor-dev .dbg-presets{display:grid;grid-template-columns:repeat(3,1fr);gap:3px;padding:0 4px 4px}
#meteor-dev .dbg-presets button{background:rgba(255,255,255,.05);padding:4px 6px;font-size:11px}
#meteor-dev label{display:grid;grid-template-columns:1fr auto;gap:0 8px;padding:4px 6px;border-radius:var(--r-in,7px);align-items:center}
#meteor-dev label:hover,#meteor-dev label:focus-within{background:rgba(255,255,255,.055)}
#meteor-dev label span{color:var(--dim,rgba(246,247,242,.72));font-size:11px}
#meteor-dev label output{font-size:11px;font-weight:700}
#meteor-dev label.changed span,#meteor-dev label.changed output{color:var(--lime,#c9f23b)}
#meteor-dev input[type=range]{grid-column:1/-1;width:100%;margin:3px 0 0;accent-color:var(--lime,#c9f23b);height:14px}
#meteor-dev input[type=checkbox]{accent-color:var(--lime,#c9f23b);width:14px;height:14px;margin:0;justify-self:end}
#meteor-dev input[type=color]{grid-column:1/-1;width:100%;height:18px;margin:3px 0 0;padding:0;border:0;background:none}
#meteor-dev textarea{width:100%;box-sizing:border-box;height:86px;margin-top:4px;resize:vertical;border:0;border-radius:var(--r-in,7px);
  background:rgba(0,0,0,.38);color:var(--ink,#f6f7f2);font:400 11px/1.35 var(--sans,'Bricolage Grotesque',system-ui);padding:6px}
#meteor-dev.min .body,#meteor-dev.min .tabs,#meteor-dev.min .sizes,#meteor-dev.min .acts,#meteor-dev.min .status,#meteor-dev.min .info{display:none}
`;

export function mountMeteorDev(ctx, sim, opts = {}) {
  const scope = ctx.resources.createScope('meteor-dev');
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) || 'null');
    if (saved) applyMeteorTuning(saved);
  } catch { localStorage.removeItem(STORE); }
  try {
    const savedAlien = JSON.parse(localStorage.getItem(ALIEN_STORE) || 'null');
    if (savedAlien) applyAlienTuning(savedAlien);
  } catch { localStorage.removeItem(ALIEN_STORE); }

  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.append(style);
  const root = document.createElement('section');
  root.id = 'meteor-dev';
  root.setAttribute('aria-label', 'Disaster dev tuning');
  document.body.append(root);
  scope.trackCleanup(() => { root.remove(); style.remove(); });

  let tab = TAB_SIZES[opts.initialTab] ? opts.initialTab : 'alien';
  const sizeByTab = { meteor: 'besar', nuclear: 'localized', alien: 'colossus' };
  const curSize = () => sizeByTab[tab];

  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const status = el('div', { className: 'status' });
  const modBadge = el('span', { className: 'mod-cnt' });
  const say = text => { status.textContent = text; };

  const persistAll = () => {
    try { localStorage.setItem(STORE, JSON.stringify(meteorTuningDiff())); } catch { /* private mode */ }
    try { localStorage.setItem(ALIEN_STORE, JSON.stringify(alienTuningDiff())); } catch { /* private mode */ }
  };

  const infoTitle = el('b'), infoText = el('span');
  const info = el('div', { className: 'info' }, infoTitle, infoText);
  const HELP_MAP = {
    alien: 'Semua slider optik, suction, debug layer, dan 3-foot smoke berlaku real-time. Klik "Rift" buat uji singularity langsung di tengah layar.',
    meteor: 'Arahkan ke setting buat lihat fungsinya. Geser nilai apa saja: strike terakhir diulang dari detik impact.',
    nuclear: 'Arahkan ke setting buat lihat fungsinya. Geser nilai apa saja: ledakan terakhir diulang di titik yang sama.',
  };
  const explain = (titleTxt, text) => { infoTitle.textContent = titleTxt; infoText.textContent = text; };
  const idle = () => explain(tab === 'alien' ? 'Alien Dev' : tab === 'nuclear' ? 'Nuklir Dev' : 'Meteor Dev', HELP_MAP[tab]);

  let last = null, replayTimer = 0, seedN = 1;
  const centre = () => {
    const c = ctx.CAM?.cur;
    return c ? { x: c.x, y: ctx.getGroundY?.(c.x, c.z) ?? 0, z: c.z } : null;
  };
  const newSeed = () => (Date.now() ^ Math.imul(seedN++, 2654435761)) >>> 0;

  async function strike(point, seed) {
    const size = curSize();
    await sim.prepare();
    sim.reset();
    if (!sim.launch(size, point, seed)) { say('Launch ditolak: titik di luar kota?'); return false; }
    if (tab !== 'alien') {
      for (let i = 0; i < 2400 && !sim.ledger.impacts.length; i++) sim.advanceFrame(1 / 30);
    }
    last = { tab, size, point, seed };
    return true;
  }

  async function openRiftNow(point = null, seed = null) {
    const rawPt = point || centre();
    if (!rawPt) { say('Kamera belum siap'); return false; }
    await sim.prepare();
    let pt = rawPt;
    let clampedNote = '';
    if (sim.inside && !sim.inside(rawPt.x, rawPt.z)) {
      const c = sim.clampInside ? sim.clampInside(rawPt.x, rawPt.z, 120) : null;
      if (!c) { say('Titik di luar kota'); return false; }
      pt = { x: c.x, y: ctx.getGroundY?.(c.x, c.z) ?? 0, z: c.z };
      clampedNote = ' (di-clamp ke dalam kota)';
    }
    const s = seed ?? newSeed();
    const rid = sim.alien?.openDebugRift?.(curSize(), pt.x, pt.z, s);
    if (!rid) { say('Gagal buka singularity rift'); return false; }
    last = { tab: 'alien', size: curSize(), point: pt, seed: s, riftOnly: true };
    say(`Rift ${curSize()} terbuka di (${Math.round(pt.x)}, ${Math.round(pt.z)})${clampedNote}`);
    return rid;
  }

  function replaySoon() {
    clearTimeout(replayTimer);
    replayTimer = setTimeout(() => {
      const point = last?.point ?? centre();
      if (!point) { say('Kamera belum siap'); return; }
      if (tab === 'alien' && last?.riftOnly) {
        sim.reset();
        openRiftNow(point, last?.seed ?? newSeed());
        return;
      }
      strike(point, last?.seed ?? newSeed())
        .then(ok => ok && say(`Replay ${curSize()} berjalan`))
        .catch(error => say(`Gagal: ${error.message}`));
    }, 200);
  }
  scope.trackCleanup(() => clearTimeout(replayTimer));

  const rows = [];
  const fmt = (v, step) => step >= 1 ? String(Math.round(v)) : v.toFixed(step < 0.01 ? 3 : 2);

  function makeSection(titleTxt, about, openDefault) {
    const chev = el('span', { className: 'chev', textContent: openDefault ? 'v' : '>' });
    const sum = el('summary', {}, el('span', { textContent: titleTxt }), chev);
    const det = el('details', { className: 'sec', open: !!openDefault }, sum);
    det.addEventListener('toggle', () => { chev.textContent = det.open ? 'v' : '>'; });
    sum.addEventListener('pointerenter', () => explain(titleTxt, about));
    return det;
  }

  function meteorRow(sectionKind, [key, hint, min, max, step, text]) {
    const out = el('output'), colour = min === 'color';
    const input = colour ? el('input', { type: 'color' }) : el('input', { type: 'range', min, max, step });
    const label = el('label', {}, el('span', { textContent: hint }), out, input);
    const which = () => sectionKind === 'look' ? 'look' : curSize();
    const show = () => {
      const [v, d] = meteorTuningValue(which(), key);
      if (v === undefined) return;
      input.value = v;
      out.textContent = colour ? v : fmt(v, step);
      label.classList.toggle('changed', v !== d);
    };
    const tell = () => {
      const [, d] = meteorTuningValue(which(), key);
      explain(`${hint} (${key}, default ${colour ? d : fmt(d, step)})`, text);
    };
    input.addEventListener('input', () => {
      if (!setMeteorTuning(which(), key, colour ? input.value : Number(input.value))) return;
      show(); persistAll(); updateBadge(); tell(); replaySoon();
    });
    label.addEventListener('pointerenter', tell);
    input.addEventListener('focus', tell);
    label.addEventListener('pointerleave', () => { if (!label.contains(document.activeElement)) idle(); });
    rows.push({ tab: sectionKind === 'nuclear' ? 'nuclear' : 'meteor', show });
    return label;
  }

  function alienRow(scopeMode, [key, hint, min, max, step, text]) {
    const isToggle = min === 'toggle';
    const out = el('output');
    const input = isToggle
      ? el('input', { type: 'checkbox' })
      : el('input', { type: 'range', min, max, step });
    const label = el('label', {}, el('span', { textContent: hint }), out, input);
    const scopeKey = () => scopeMode === 'global' ? 'global' : curSize();
    const show = () => {
      const [v, d] = alienTuningValue(scopeKey(), key);
      if (v === undefined) return;
      if (isToggle) {
        input.checked = v >= 0.5;
        out.textContent = v >= 0.5 ? 'ON' : 'OFF';
      } else {
        input.value = v;
        out.textContent = fmt(v, step);
      }
      label.classList.toggle('changed', v !== d);
    };
    const tell = () => {
      const [, d] = alienTuningValue(scopeKey(), key);
      const dTxt = isToggle ? (d >= 0.5 ? 'ON' : 'OFF') : fmt(d, step);
      explain(`${hint} (${key}, default ${dTxt})`, text);
    };
    input.addEventListener(isToggle ? 'change' : 'input', () => {
      const nextVal = isToggle ? (input.checked ? 1 : 0) : Number(input.value);
      if (!setAlienTuning(scopeKey(), key, nextVal)) return;
      show(); persistAll(); updateBadge(); tell();
      if (scopeMode === 'profile') say(`${curSize()}.${key} = ${fmt(nextVal, step)} (klik Launch / Rift)`);
    });
    label.addEventListener('pointerenter', tell);
    input.addEventListener('focus', tell);
    label.addEventListener('pointerleave', () => { if (!label.contains(document.activeElement)) idle(); });
    rows.push({ tab: 'alien', show });
    return label;
  }

  const body = el('div', { className: 'body' });
  const meteorPart = el('div', { className: 'tab-body' });
  const nuclearPart = el('div', { className: 'tab-body' });
  const alienPart = el('div', { className: 'tab-body' });
  for (const p of [meteorPart, nuclearPart, alienPart]) {
    p.style.display = 'flex';
    p.style.flexDirection = 'column';
    p.style.gap = '5px';
  }
  body.append(alienPart, meteorPart, nuclearPart);

  // --- Build Alien Tab (Clean Collapsible Sections + 7 Isolated Debug Layer Toggles) ---
  {
    const dbgSec = makeSection('Debug Layers (Isolasi 7 Layer)', 'Toggle independen tiap layer singularity untuk validasi lensing murni, suction blur, bending, attraction, fluid, emissive, dan clip.', true);
    const dbgGrid = el('div', { className: 'dbg-grid' });
    for (const [key, labelTxt, desc] of ALIEN_DEBUG_TOGGLES) {
      const valSpan = el('span');
      const btn = el('button', { type: 'button' }, el('span', { textContent: labelTxt }), valSpan);
      const show = () => {
        const [v] = alienTuningValue('global', key);
        const on = v >= 0.5;
        btn.setAttribute('aria-pressed', String(on));
        valSpan.textContent = on ? 'ON' : 'OFF';
      };
      btn.addEventListener('click', () => {
        const [v] = alienTuningValue('global', key);
        setAlienTuning('global', key, v >= 0.5 ? 0 : 1);
        show(); persistAll(); updateBadge();
        say(`${labelTxt}: ${ALIEN_TUNING[key] ? 'ON' : 'OFF'}`);
      });
      btn.addEventListener('pointerenter', () => explain(`${labelTxt} (${key})`, desc));
      rows.push({ tab: 'alien', show });
      dbgGrid.append(btn);
    }
    const presetBar = el('div', { className: 'dbg-presets' });
    const mkPreset = (txt, mask, msg) => {
      const b = el('button', { type: 'button', textContent: txt });
      b.addEventListener('click', () => {
        isolateAlienDebugLayers(mask);
        persistAll(); refresh(); say(msg);
      });
      return b;
    };
    presetBar.append(
      mkPreset('All ON', { dbgAttraction: 1, dbgMeshDeform: 1, dbgLensing: 1, dbgSuctionBlur: 1, dbgFluid: 1, dbgEmissive: 1, dbgClip: 1 }, 'Semua 7 layer aktif'),
      mkPreset('Lens Only', { dbgAttraction: 0, dbgMeshDeform: 0, dbgLensing: 1, dbgSuctionBlur: 0, dbgFluid: 0, dbgEmissive: 1, dbgClip: 1 }, 'Isolasi: Lensing murni (kota utuh)'),
      mkPreset('Lens + Blur', { dbgAttraction: 0, dbgMeshDeform: 0, dbgLensing: 1, dbgSuctionBlur: 1, dbgFluid: 0, dbgEmissive: 1, dbgClip: 1 }, 'Isolasi: Lensing + Suction Blur'),
    );
    dbgSec.append(dbgGrid, presetBar);
    alienPart.append(dbgSec);

    for (const [titleTxt, about, openDef, keys] of ALIEN_GLOBAL_GROUPS) {
      const sec = makeSection(titleTxt, about, openDef);
      for (const k of keys) sec.append(alienRow('global', k));
      alienPart.append(sec);
    }
    const [archTitle, archAbout, archOpen, archKeys] = ALIEN_ARCH_GROUP;
    const archSec = makeSection(archTitle, archAbout, archOpen);
    for (const k of archKeys) archSec.append(alienRow('profile', k));
    alienPart.append(archSec);
  }

  // --- Build Meteor Tab (Collapsible Sections) ---
  METEOR_GROUPS.forEach(([titleTxt, about, keys], idx) => {
    const sec = makeSection(titleTxt, about, idx === 0);
    for (const k of keys) sec.append(meteorRow('size', k));
    if (titleTxt === 'Galian & domain') {
      const surge = el('input', { type: 'checkbox' });
      const sOut = el('output');
      const surgeRow = el('label', {}, el('span', { textContent: 'surge kedua' }), sOut, surge);
      surge.addEventListener('change', () => { setMeteorTuning(curSize(), 'surge2', surge.checked); persistAll(); refresh(); replaySoon(); });
      surgeRow.addEventListener('pointerenter', () => explain('surge kedua (surge2)', 'Gelombang debu kedua saat tirai lontaran jatuh kembali ke tanah.'));
      rows.push({
        tab: 'meteor',
        show: () => {
          const [v, d] = meteorTuningValue(curSize(), 'surge2');
          surge.checked = !!v;
          sOut.textContent = v ? 'ON' : 'OFF';
          surgeRow.classList.toggle('changed', v !== d);
        },
      });
      sec.append(surgeRow);
    }
    meteorPart.append(sec);
  });
  {
    const [lookTitle, lookAbout, lookKeys] = LOOK;
    const sec = makeSection(lookTitle, lookAbout, false);
    for (const k of lookKeys) sec.append(meteorRow('look', k));
    meteorPart.append(sec);
  }

  // --- Build Nuclear Tab (Collapsible Sections) ---
  NUCLEAR_GROUPS.forEach(([titleTxt, about, keys], idx) => {
    const sec = makeSection(titleTxt, about, idx === 0);
    for (const k of keys) sec.append(meteorRow('nuclear', k));
    nuclearPart.append(sec);
  });

  // --- Shared World Section: Procedural Jakarta Traffic Events ---
  {
    const sec = makeSection('Lalu lintas prosedural', 'Aktifkan/matikan insiden lalu lintas Jakarta (mogok, laka ringan Patwal/Derek, roadwork).', false);
    const teToggle = el('input', { type: 'checkbox', checked: ctx.trafficEvents?.isEnabled?.() ?? true });
    const teOut = el('output', { textContent: teToggle.checked ? 'ON' : 'OFF' });
    const teRow = el('label', {}, el('span', { textContent: 'Insiden (mogok / laka / roadwork)' }), teOut, teToggle);
    const syncTe = () => {
      const on = ctx.trafficEvents?.isEnabled?.() ?? teToggle.checked;
      teToggle.checked = !!on;
      const act = ctx.trafficEvents?.getActiveIncidents?.()?.length || 0;
      teOut.textContent = on ? (act > 0 ? `ON (${act})` : 'ON') : 'OFF';
    };
    teToggle.addEventListener('change', () => {
      ctx.trafficEvents?.setEnabled?.(teToggle.checked);
      syncTe();
      say(teToggle.checked ? 'Insiden lalu lintas aktif' : 'Insiden lalu lintas dimatikan');
    });
    teRow.addEventListener('pointerenter', () => {
      syncTe();
      explain('Insiden lalu lintas', 'Kendaraan mogok di bahu jalan, laka ringan dengan sirine Patwal/Ambulans/Derek, dan roadwork.');
    });
    rows.push({ tab: 'all', show: syncTe });
    sec.append(teRow);
    body.append(sec);
  }

  const paste = el('textarea', { placeholder: 'Tempel JSON settings di sini, lalu klik Load', hidden: true });
  body.append(paste);
  body.addEventListener('pointerleave', idle);

  // --- Top Tabs (Meteor | Nuklir | Alien) & Sub-Size Row ---
  const tabDefs = [['alien', 'Alien'], ['meteor', 'Meteor'], ['nuclear', 'Nuklir']];
  const tabButtons = tabDefs.map(([id, labelTxt]) => {
    const b = el('button', { type: 'button', textContent: labelTxt });
    b.dataset.tab = id;
    b.addEventListener('click', () => {
      if (tab === id) return;
      tab = id;
      refresh();
      idle();
    });
    return b;
  });

  const sizesBar = el('div', { className: 'sizes' });
  const rebuildSizes = () => {
    sizesBar.replaceChildren();
    for (const [id, labelTxt] of TAB_SIZES[tab]) {
      const b = el('button', { type: 'button', textContent: labelTxt });
      b.setAttribute('aria-pressed', String(curSize() === id));
      b.addEventListener('click', () => {
        if (sizeByTab[tab] === id) return;
        sizeByTab[tab] = id;
        refresh();
        if (tab !== 'alien') replaySoon();
        else say(`Kelas aktif: ${labelTxt}`);
      });
      sizesBar.append(b);
    }
  };

  function countChanges() {
    let n = 0;
    const md = meteorTuningDiff();
    for (const g of Object.values(md)) n += Object.keys(g || {}).length;
    const ad = alienTuningDiff();
    for (const g of Object.values(ad)) n += Object.keys(g || {}).length;
    return n;
  }
  function updateBadge() {
    const n = countChanges();
    modBadge.textContent = n > 0 ? `${n} mod` : '';
  }

  const button = (text, fn, cls = '') => { const b = el('button', { type: 'button', textContent: text, className: cls }); b.addEventListener('click', fn); return b; };
  const launch = button('Launch', async () => {
    const point = centre();
    if (!point) { say('Kamera belum siap'); return; }
    try { if (await strike(point, newSeed())) say(`${curSize()} aktif di tengah layar`); }
    catch (error) { say(`Gagal: ${error.message}`); }
  }, 'go');
  const openRiftBtn = button('Rift', () => openRiftNow());
  const collapseBtn = button('Collapse', () => {
    sim.alien?.collapseAllRifts?.();
    say('Singularity collapse vacuum dipicu');
  });
  const replay = button('Replay', replaySoon);
  const copy = button('Copy', async () => {
    const mDiff = meteorTuningDiff();
    const aDiff = alienTuningDiff();
    const combined = Object.keys(aDiff).length ? { ...mDiff, alien: aDiff } : mDiff;
    const text = JSON.stringify(combined, null, 2);
    paste.hidden = false; paste.value = text;
    try { await navigator.clipboard.writeText(text); say('JSON settings tersalin'); }
    catch { paste.select(); say('Clipboard diblok: salin manual dari kotak'); }
  });
  const load = button('Load', () => {
    if (paste.hidden || !paste.value.trim()) { paste.hidden = false; paste.value = ''; paste.focus(); say('Tempel JSON, lalu klik Load lagi'); return; }
    try {
      const parsed = JSON.parse(paste.value);
      let applied = 0;
      const refused = [];
      if (parsed.alien && typeof parsed.alien === 'object') {
        const ra = applyAlienTuning(parsed.alien);
        applied += ra.applied; refused.push(...ra.refused);
        const rest = { ...parsed };
        delete rest.alien;
        if (Object.keys(rest).length) {
          const rm = applyMeteorTuning(rest);
          applied += rm.applied; refused.push(...rm.refused);
        }
      } else if (parsed.global || parsed.colossus || parsed.titan || parsed.incursion || 'lensStrength' in parsed) {
        const ra = applyAlienTuning(parsed);
        applied += ra.applied; refused.push(...ra.refused);
      } else {
        const rm = applyMeteorTuning(parsed);
        applied += rm.applied; refused.push(...rm.refused);
      }
      persistAll(); refresh();
      if (tab !== 'alien') replaySoon();
      say(`${applied} nilai dipakai${refused.length ? `, ditolak: ${refused.join(', ')}` : ''}`);
    } catch (error) { say(`JSON tidak valid: ${error.message}`); }
  });
  const reset = button('Reset', () => {
    if (tab === 'alien') { resetAlienTuning(); }
    else { resetMeteorTuning(curSize()); }
    persistAll(); refresh();
    if (tab !== 'alien') replaySoon();
    say(`${tab === 'alien' ? 'Alien' : curSize()} kembali ke default`);
  });
  const resetAll = button('All 0', () => {
    resetMeteorTuning();
    resetAlienTuning();
    persistAll(); refresh();
    say('Semua preset kembali ke default');
  });

  const title = el('h2', { textContent: 'Dev Tuning' });
  const min = button('-', () => { root.classList.toggle('min'); min.textContent = root.classList.contains('min') ? '+' : '-'; });
  min.setAttribute('aria-label', 'Minimize');

  launch.addEventListener('pointerenter', () => explain('Launch', 'Jalankan bencana baru di tengah kamera dengan seed baru.'));
  openRiftBtn.addEventListener('pointerenter', () => explain('Rift (Instan)', 'Buka kubah singularity langsung di titik kamera untuk uji cepat lensing, suction blur, bending, dan collapse tanpa menunggu tripod berjalan.'));
  collapseBtn.addEventListener('pointerenter', () => explain('Collapse (Vakum)', 'Paksa singularity yang sedang aktif mengecil sekarang juga untuk menguji tarikan vakum penutup (nol objek melayang).'));
  copy.addEventListener('pointerenter', () => explain('Copy JSON', 'Salin semua nilai yang berubah (Alien + Meteor + Nuklir) ke clipboard.'));

  function refresh() {
    for (const b of tabButtons) b.setAttribute('aria-pressed', String(b.dataset.tab === tab));
    rebuildSizes();
    alienPart.style.display = tab === 'alien' ? 'flex' : 'none';
    meteorPart.style.display = tab === 'meteor' ? 'flex' : 'none';
    nuclearPart.style.display = tab === 'nuclear' ? 'flex' : 'none';
    openRiftBtn.hidden = tab !== 'alien';
    collapseBtn.hidden = tab !== 'alien';
    for (const r of rows) if (r.tab === tab || r.tab === 'all') r.show();
    updateBadge();
  }

  root.append(
    el('header', {}, title, modBadge, min),
    el('div', { className: 'tabs' }, ...tabButtons),
    sizesBar,
    el('div', { className: 'acts' }, launch, openRiftBtn, collapseBtn, replay, copy, load, reset, resetAll),
    info, status, body,
  );

  // Keys typed into the panel must not drive the camera or HUD.
  const stop = event => event.stopPropagation();
  for (const type of ['keydown', 'keyup', 'wheel', 'pointerdown']) root.addEventListener(type, stop);

  // Expose live tuning handle for rapid DevTools & automated layer isolation tests.
  const api = {
    tuning: ALIEN_TUNING,
    setTab(next) { if (TAB_SIZES[next]) { tab = next; refresh(); idle(); } },
    setSize(next) { sizeByTab[tab] = next; refresh(); },
    setTuning(scopeKey, key, val) { const ok = setAlienTuning(scopeKey, key, val); if (ok) { persistAll(); refresh(); } return ok; },
    isolate(mask) { isolateAlienDebugLayers(mask); persistAll(); refresh(); },
    openRift: openRiftNow,
    collapseRift: () => sim.alien?.collapseAllRifts?.(),
    diff: alienTuningDiff,
    reset: () => { resetAlienTuning(); persistAll(); refresh(); },
  };
  if (typeof window !== 'undefined') window.__alienDev = api;
  scope.trackCleanup(() => { if (typeof window !== 'undefined' && window.__alienDev === api) delete window.__alienDev; });

  refresh();
  idle();
  say(countChanges() ? 'Settings tersimpan dimuat' : '');
  return { dispose: () => scope.dispose(), refresh, api };
}
