import { parkVehicle } from '../../sim/parked-cars.js';
import { buildPatungPemuda } from './patung-pemuda.js';
import * as THREE from 'three';
import { mkOfficialLogoMat, mountLogoFlushOnRing, mountLogoOnFrame } from './official-logos.js';
import {
  mk3DChannelMat,
  put3DText,
  put3DTextOnRing,
  put3DTextOnVerticalArc,
  put3DSenayanCityMark,
  put3DSctvMark,
  put3DPaninMark,
  put3DFxSudirmanMark,
  put3DStcMark,
} from './text-3d.js';
import { put3DSogoMark, put3DMetroMark } from './plaza-senayan-mark.js';
import { PLINTH_EMBED_Y, dominantWallAngle, tubeBetween, strutBetween } from '../arch/tectonic-kernel.js';
import { solveStationTrackEnvelope } from '../arch/rail-station-frame.js';
import { SUGBK_PLAN, sugbkPlazaLayout } from './sugbk-plan.js';
import { initSenayanAsiaAfrikaCorridor } from './senayan-asia-afrika-corridor.js';
import { initSenayanSudirmanDetail } from './senayan-sudirman-detail.js';
import { DPR_GATES, DPR_MAIN_GATE, DPR_MAIN_VIDEOTRON_UV, DPR_NORTH_ROAD_ID, DPR_WEST_ROAD_ID, dprFenceRuns, inDprPrecinct } from './dpr-precinct-plan.js';
import { createJakartaUrbanProps } from './jakarta-urban-props.js';
import { createGroundGrammar } from './ground-grammar.js';
import { SENCY_ROOF_ZONES } from './senayan-city-zone-plan.js';
import { getRoadCorridorIntel } from '../road-corridor-intel.js';
import {
  buildPlazaSenayanMetroWing,
  buildPlazaSenayanMainFrontage,
  buildPlazaSenayanEastParking,
  buildPlazaSenayanSouthParking,
  buildPlazaSenayanArcadiaExtras,
} from './plaza-senayan-detail.js';

/**
 * Jakarta Selatan Landmark Module A (Photo-Verified Architectural Overhaul):
 * - Kompleks Parlemen DPR/MPR/DPD RI: Gedung Nusantara ("Kura-Kura" sage-green split parabolic shells +
 *   central white concrete A-frame arch + cantilevered white podium + axial grand staircase + parterre garden),
 *   Gedung Nusantara I (fixed elevator core axis-swap!), Nusantara II, III, IV, V & Masjid Baiturrahman DPR
 * - Stasiun KRL Palmerah & Menara TVRI (147.5 m)
 * - Gelora Bung Karno (GBK): SUGBK Temu Gelang undulating scalloped ring truss + exterior spiral ramps,
 *   Istora Senayan (23-pleat zigzag folded-plate roof + suppressed overlapping OSM duplicate w1471818359!),
 *   Stadion Akuatik (Andra Matin 5-wave white pleated roof + dark space-frame + tall white external piers),
 *   Indonesia Arena (2F concrete colonnade podium + smooth tiered silver-grey metallic drum & dome),
 *   Stadion Madya (true oval track + curved tensile canopies), Tennis Indoor & Hutan Kota Plataran
 * - Senayan Corridor: SPARK continuous curved Skywalk, Hotel Mulia Senayan curved sailboat-fin crown,
 *   Fairmont Jakarta, Plaza Senayan, Senayan City, fX Sudirman, & Bundaran Senayan (Patung Pemuda).
 */

export const SENAYAN_GBK_DPR_CURATION = {
  w1372619986: { n: 'Gedung Nusantara (DPR/MPR/DPD RI)', h: 36, st: 1, t: 'government', own: true, note: 'Mahakarya Soejoedi Wirjoatmodjo (1965): cangkang sayap ganda parabolik hijau-tembaga, busur beton A-frame putih & tangga upacara.' },
  w367725587:  { n: 'Gedung Nusantara I DPR RI', h: 98, st: 0, t: 'government', own: true, note: 'Menara perkantoran anggota DPR RI 23 lantai berdenah salib 4 sayap berlapis batu travertin hangat, celah atrium kaca hijau-biru vertikal di ke-4 sisi, 4 sumur utilitas chiller atap, podium beratap limasan hijau-tembaga bertingkat, & jembatan penghubung ke Nusantara II dan Jl. DPR/MPR.' },
  w367725584:  { n: 'Gedung Nusantara III (Pimpinan DPR/MPR/DPD)', h: 35, st: 1, t: 'government', own: true, note: 'Gedung pimpinan parlemen 10 lantai berfasad pita horizontal putih modernis & atrium kaca.' },
  w367725585:  { n: 'Gedung Nusantara II DPR RI', h: 18, st: 1, t: 'government', own: true, note: 'Sayap sidang paripurna & komisi 4 lantai berkolonade batu travertin, atap PLTS surya berbingkai aluminium perak & batas hijau-tembaga, serta huruf timbul NUSANTARA II.' },
  w367725586:  { n: 'Gedung Nusantara IV (Pustakaloka · MPR/DPR/DPD RI)', h: 17.5, st: 1, t: 'government', own: true, note: 'Monolit batu travertin kantilever berhuruf timbul MAJELIS PERMUSYAWARATAN RAKYAT · DEWAN PERWAKILAN RAKYAT · DEWAN PERWAKILAN DAERAH menghadap Jl. Gatot Subroto, relief mural merah terakota But Muchtar, & atap pelana lengkung.' },
  w367725595:  { n: 'Pos Pengamanan & Kanopi Cekpoin DPR RI', h: 5.5, st: 1, t: 'roof', own: true, note: 'Kanopi cekpoin keamanan Pamdal DPR RI di sisi timur gerbang utama.' },
  w367725588:  { n: 'Gedung Nusantara V MPR/DPD RI', h: 12, st: 1, t: 'government', own: true, note: 'Gedung rapat paripurna & administrasi MPR/DPD RI.' },
  w367725589:  { n: 'Sekretariat Jenderal DPR RI', h: 16, st: 1, t: 'government', own: true, note: 'Gedung Sekretariat Jenderal Kompleks Parlemen RI dengan brise-soleil putih modernis.' },
  w493555406:  { n: 'Pustakaloka & Badan Keahlian DPR RI', h: 18, st: 1, t: 'government', own: true, note: 'Sayap perpustakaan parlemen & badan keahlian DPR RI.' },
  w493555396:  { n: 'Gedung Administrasi Parlemen', h: 14.5, st: 1, t: 'government', own: true, note: 'Gedung administrasi penunjang kompleks Parlemen Senayan.' },
  w367725598:  { n: 'Gedung Kantin & Fasilitas DPR', h: 12.2, st: 1, t: 'government', own: true, note: 'Gedung kantin & layanan terpadu Parlemen Senayan.' },
  w496025641:  { n: 'Gedung Penunjang Utara DPR RI', h: 10.2, st: 1, t: 'government', own: true, note: 'Sayap operasional utara Kompleks Parlemen Senayan.' },
  w493555408:  { n: 'Gedung Diklat & Arsip DPR RI', h: 11.6, st: 1, t: 'government', own: true, note: 'Gedung arsip & diklat Kompleks Parlemen Senayan.' },
  w367725583:  { n: 'Gedung Mekanik & Utilitas DPR RI', h: 9.2, st: 1, t: 'government', own: true, note: 'Gedung utilitas & pembangkit Kompleks Parlemen RI.' },
  w367718921:  { n: 'Gedung Parkir Bertingkat DPR RI', h: 14.5, st: 1, t: 'parking', own: true, note: 'Struktur parkir bertingkat berkisi beton modernis di sisi barat Kompleks DPR RI.' },
  w496025675:  { n: 'Gedung Kementerian Pemuda dan Olahraga (Kemenpora)', h: 46, st: 1, t: 'government', own: true, note: 'Menara kantor Kemenpora RI di Jl. Gerbang Pemuda berfasad pita beton putih-terakota.' },
  w496025667:  { n: 'Gedung Pusat Operasional TVRI (GPO)', h: 48, st: 2, t: 'office', own: true, note: 'Menara 12 lantai operasional siaran LPP TVRI berdenah oktagonal bertingkat dengan pilaster beton putih, kaca biru-perak & logo resmi TVRI.' },
  w1389275301: { n: 'Podium Annex Timur-Laut GPO TVRI', h: 8.2, st: 1, t: 'office', own: true, note: 'Sayap podium 2 lantai penerima tamu & ruang teknik di sisi timur-laut Gedung Pusat Operasional TVRI.' },
  w228377017:  { n: 'Gedung Pusat Produksi Siaran TVRI (GPPS)', h: 18.5, st: 1, t: 'studio', own: true, note: 'Kompleks studio produksi siaran nasional TVRI (1982) berarsitektur beton modernis bersirip brise-soleil, portiko lobi selatan, monitor atap akustik & antena parabola uplink satelit.' },
  w228377018:  { n: 'Gedung TVRI Jakarta & Newsroom', h: 9.5, st: 1, t: 'government_office', own: true, note: 'Sayap studio redaksi & penyiaran TVRI Stasiun DKI Jakarta yang menghubungkan area Menara, GPPS & GPO.' },
  w1389275300: { n: 'Gedung Auditorium & Penunjang TVRI', h: 10.5, st: 1, t: 'office', own: true, note: 'Gedung auditorium, arsip penyiaran & administrasi penunjang di sisi utara GPO TVRI.' },
  w496025666:  { n: 'Gedung Teknik & Studio Utara TVRI', h: 8.0, st: 1, t: 'studio', own: true, note: 'Fasilitas teknik penyiaran & studio penunjang sisi utara Kompleks TVRI Senayan.' },
  w496025668:  { n: 'Gedung Utilitas Barat TVRI', h: 6.5, st: 1, t: 'office', own: true, note: 'Bangunan operasional & utilitas penunjang sisi barat laut Kompleks TVRI.' },
  w496025669:  { n: 'Gedung Genset & Transmisi TVRI', h: 6.5, st: 1, t: 'office', own: true, note: 'Rumah daya & penunjang transmisi Menara Pemancar TVRI Senayan.' },
  w496025670:  { n: 'Gedung Penunjang Newsroom TVRI', h: 8.5, st: 1, t: 'office', own: true, note: 'Sayap ruang redaksi & produksi berita Kompleks TVRI Senayan.' },
  w1389275312: { n: 'Pos Pengamanan Timur Gerbang Utama TVRI', h: 4.4, st: 1, t: 'office', own: true, note: 'Pos keamanan sisi timur gerbang utama LPP TVRI di Jl. Gerbang Pemuda No. 8.' },
  w1389275313: { n: 'Pos Pengamanan Barat Gerbang Utama TVRI', h: 4.4, st: 1, t: 'office', own: true, note: 'Pos keamanan sisi barat gerbang utama LPP TVRI di Jl. Gerbang Pemuda No. 8.' },
  w1390073982: { n: 'Pos Gerbang Barat TVRI', h: 4.4, st: 1, t: 'office', own: true, note: 'Pos jaga akses barat Kompleks LPP TVRI di Jl. Gerbang Pemuda.' },
  w367730783:  { n: 'Kementerian LHK / Manggala Wanabakti Blok I', h: 58, st: 1, t: 'government', own: true, note: 'Menara utama Blok I Kementerian Lingkungan Hidup & Kehutanan RI bermahkota hijau rimbawan & helipad.' },
  w1378249879: { n: 'Gedung VII Manggala Wanabakti', h: 64, st: 1, t: 'office', own: true, note: 'Menara timur Blok VII Manggala Wanabakti berfasad krem-perunggu modernis bertingkat.' },
  w1378249878: { n: 'Gedung IV Manggala Wanabakti', h: 32, st: 1, t: 'office', own: true, note: 'Sayap Y-wing Blok IV Manggala Wanabakti bersirip brise-soleil horizontal krem & atap mekanikal.' },
  w1378249877: { n: 'Auditorium Dr. Ir. Soedjarwo (Rimbawan)', h: 18.5, st: 1, t: 'public', own: true, note: 'Balai sidang utama & auditorium Manggala Wanabakti beratap rusuk clerestory.' },
  w496025644:  { n: 'Gedung II Manggala Wanabakti', h: 13.5, st: 1, t: 'government', own: true, note: 'Sayap podium & pelataran arboretum kompleks Manggala Wanabakti.' },
  w496025643:  { n: 'Museum Kehutanan Ir. Djamaludin Suryohadikusumo', h: 13, st: 1, t: 'museum', own: true, note: 'Paviliun museum kehutanan berdenah kelopak bunga delapan sisi beratap terakota-kayu & lentera kaca.' },
  w1378249876: { n: 'Gedung V Manggala Wanabakti', h: 9.8, st: 1, t: 'government', own: true, note: 'Sayap penghubung Blok V antara Museum Kehutanan & Gedung II Manggala Wanabakti.' },
  w367730782:  { n: 'Gedung Parkir & Wing Utara KLHK', h: 16.5, st: 1, t: 'parking', own: true, note: 'Gedung parkir bertingkat & utilitas sisi utara Kompleks Manggala Wanabakti.' },
  w367730780:  { n: 'Masjid Al-Ikhlas & Annex Manggala Wanabakti', h: 11, st: 1, t: 'mosque', own: true, note: 'Masjid & paviliun timur beratap limasan terakota di kompleks Manggala Wanabakti.' },
  r18903811:   { n: 'Masjid Baiturrahman DPR RI', h: 20, st: 1, t: 'mosque', own: true, note: 'Masjid Parlemen beratap Tajug hijau-tembaga 3 tingkat & menara azan ramping 34 m.' },
  w605539345:  { n: 'Stasiun KRL Palmerah', h: 14, st: 5, t: 'train_station', own: true, note: 'Stasiun KRL Commuter Line lintas Rangkasbitung dengan jembatan concourse baja putih modern.' },
  w1390073974: { n: 'Menara Pemancar TVRI', h: 147.5, st: 5, t: 'tower', own: true, note: 'Menara siaran ikonik TVRI Senayan setinggi 147,5 m.' },
  r9474954:    { n: 'Stadion Utama Gelora Bung Karno (SUGBK)', h: 34, st: 5, t: 'stadium', own: true, note: 'Stadion nasional 1962 (renovasi 2016-2018): atap cincin Temu Gelang 96 rusuk radial, bowl 3 tribun berundak, lintasan 400 m 8 lajur & lapangan 105 x 68 m.' },
  w403720892:  { n: 'Istora Senayan GBK', h: 22, st: 5, t: 'stadium', own: true, note: 'Istana Olahraga GBK (1962 / 2018): 17 lipatan atap zigzag baja putih (folded-plate) & balok raker beton ekspos.' },
  w1471818359: { n: 'Istora Senayan (Plaza Luar)', h: 1, st: 5, t: 'stadium', own: true, note: 'Suppress poligon OSM duplikat 16 m yang menimbun Istora Senayan.' },
  w29203124:   { n: 'Indonesia Arena GBK', h: 30, st: 2, t: 'stadium', own: true, note: 'Arena indoor 16.500 kursi (2023): podium kolonade beton 2 lantai & drum metalik perak bertingkat.' },
  r7313454:    { n: 'Stadion Akuatik GBK', h: 22, st: 5, t: 'stadium', own: true, note: 'Karya renovasi Andra Matin (2018): 5 ombak atap lipat putih, space-frame baja gelap & pilar eksternal putih.' },
  r10398135:   { n: 'Stadion Madya GBK', h: 17, st: 5, t: 'stadium', own: true, note: 'Stadion atletik terbuka GBK berlintasan lari oval 400 m & kanopi tribun lengkung kembar.' },
  w153303501:  { n: 'Tennis Indoor Stadium GBK', h: 18, st: 5, t: 'stadium', own: true, note: 'Arena tenis & konser indoor beratap kubah rusuk putih di kompleks GBK.' },
  r20307851:   { n: 'Stadion Tenis Outdoor GBK (Center Court)', h: 11, st: 5, t: 'stadium', own: true, note: 'Stadion tenis outdoor terbuka GBK berdenah kotak bertribun beton putih mengelilingi lapangan hard-court biru-hijau.' },
  w679209750:  { n: 'Stadion Baseball GBK (Tribun Utama)', h: 16, st: 5, t: 'stadium', own: true, note: 'Tribun melengkung beratap putih kantilever Stadion Baseball GBK menghadap diamond tanah liat merah.' },
  w754513774:  { n: 'Hutan Kota by Plataran', h: 11, st: 1, t: 'restaurant', own: true, note: 'Paviliun kaca & kayu jati modern di tengah taman botani & amfiteater hijau GBK.' },
  w754516405:  { n: 'Senayan Park (SPARK)', h: 20, st: 2, t: 'mall', own: true, note: 'Pusat gaya hidup tepi Danau Senayan berfasad pita putih lengkung, Skywalk kaca menjorok ke danau & promenad tepi air.' },
  w1396235455: { n: 'The Dome — Senayan Park (Pulau Satu)', h: 13, st: 2, t: 'public', own: true, note: 'Paviliun kubah kaca & rusuk baja putih ikonik di Pulau Satu tengah Danau Senayan Park.' },
  w1500056850: { n: 'Paviliun Kuliner Timur Senayan Park', h: 10, st: 2, t: 'commercial', own: true, note: 'Paviliun kafe & kuliner tepi danau sisi timur Senayan Park.' },
  w1487319441: { n: 'Paviliun Gerbang Selatan SPARK', h: 11, st: 2, t: 'commercial', own: true, note: 'Paviliun ritel modern di seberang Jl. Gerbang Pemuda / Senayan Park.' },
  w119772912:  { n: 'Plaza Senayan', h: 26, st: 1, t: 'mall', own: true, note: 'Mal ikonik Kajima (1996): rotunda kubah baja biru-slate + sayap sabit skylight kembar + atrium tetes air + XXI solar array + Sports Hub ASICS.' },
  w162174047:  { n: 'Gedung Parkir Selatan Plaza Senayan (Solar Deck)', h: 16, st: 1, t: 'parking', own: true, note: 'Gedung parkir bertingkat selatan Plaza Senayan beratap penuh panel surya fotovoltaik.' },
  w119773145:  { n: 'Plaza Senayan Arcadia', h: 18, st: 1, t: 'mall', own: true, note: 'Kompleks kuliner bata terakota & arkade klasik bergaya Eropa di sebelah Plaza Senayan.' },
  w119773146:  { n: 'Apartemen Plaza Senayan Tower A', h: 91.5, st: 1, t: 'apartments', own: true, note: 'Menara hunian Kajima Apartemen Plaza Senayan Tower A berfasad batu travertin & loggia balkon.' },
  w228318462:  { n: 'Apartemen Plaza Senayan Tower B', h: 104, st: 1, t: 'apartments', own: true, note: 'Menara hunian tertinggi Apartemen Plaza Senayan Tower B (104 m) berfasad batu travertin Kajima.' },
  w228318461:  { n: 'Apartemen Plaza Senayan Tower C', h: 92.8, st: 1, t: 'apartments', own: true, note: 'Menara hunian Apartemen Plaza Senayan Tower C berfasad batu travertin & mahkota terakota.' },
  w228318464:  { n: 'Apartemen Plaza Senayan Tower D', h: 70.4, st: 1, t: 'apartments', own: true, note: 'Menara hunian Apartemen Plaza Senayan Tower D di sisi utara taman podium kolam renang.' },
  w1066747086: { n: 'Podium Parkir & Lapangan Tenis Tanah Liat Plaza Senayan', h: 11.5, st: 1, t: 'parking', own: true, note: 'Podium parkir berkisi beton dengan 2 lapangan tenis tanah liat terakota di atapnya sepanjang Jl. Jakarta.' },
  w1066747087: { n: 'Paviliun Klub Apartemen Plaza Senayan', h: 11.5, st: 1, t: 'commercial', own: true, note: 'Paviliun fasilitas penghuni & taman podium Apartemen Plaza Senayan.' },
  w228318463:  { n: 'Gedung Parkir Bertingkat Senayan Square', h: 16, st: 1, t: 'parking', own: true, note: 'Gedung parkir bertingkat berkisi beton modern di koridor Fairmont & Apartemen Plaza Senayan.' },
  w1066747084: { n: 'Gedung Parkir Timur Fairmont Jakarta', h: 16, st: 1, t: 'parking', own: true, note: 'Gedung parkir bertingkat batu terang di sisi timur Hotel Fairmont Jakarta.' },
  w436509168:  { n: 'Gedung Parkir Pintu Satu GBK', h: 11.5, st: 1, t: 'parking', own: true, note: 'Struktur parkir modern sisi Jl. Pintu Satu Senayan.' },
  w119772913:  { n: 'Gedung Perkantoran Jl. Pintu Satu Senayan', h: 42, st: 1, t: 'office', own: true, note: 'Gedung perkantoran modern batu kapur & kaca gelap di koridor Jl. Pintu Satu Senayan.' },
  w228318511:  { n: 'Gedung Perkantoran Pintu Satu Timur', h: 38.5, st: 1, t: 'office', own: true, note: 'Gedung perkantoran modernis di koridor timur PPK GBK / Jl. Pintu Satu.' },
  w162174048:  { n: 'Sentral Senayan 1', h: 79, st: 1, t: 'office', own: true, note: 'Menara perkantoran Kajima 18 lantai berfasad granit krem & kaca biru terintegrasi Plaza Senayan.' },
  w121870613:  { n: 'Sentral Senayan 2', h: 116.5, st: 1, t: 'office', own: true, note: 'Menara perkantoran Kajima 28 lantai terintegrasi sisi utara Plaza Senayan.' },
  w162174050:  { n: 'Sentral Senayan 3', h: 98, st: 1, t: 'office', own: true, note: 'Menara perkantoran 28 lantai berhelipad kuning-limau ikonik di koridor selatan Plaza Senayan.' },
  w48036723:   { n: 'Senayan City', h: 28, st: 2, t: 'mall', own: true, note: 'Mal flagship DP Architects: podium ACP perak bergaris, butik mewah double-height, kubah skylight Crystal Lagoon, kolam atap residensial & kanopi drop-off lengkung.' },
  w1503119106: { n: 'Kanopi Valet Selatan Senayan City', h: 5.5, st: 2, t: 'roof', own: true, note: 'Kanopi kaca-perak drop-off selatan Senayan City.' },
  w1503119108: { n: 'Kanopi Lobi Tenggara Senayan City', h: 5.5, st: 2, t: 'roof', own: true, note: 'Kanopi masuk tenggara Senayan City menghadap air mancur plaza.' },
  w1408408526: { n: 'SCTV Tower (Senayan City)', h: 102, st: 2, t: 'office', own: true, note: 'Menara pusat penyiaran SCTV 22 lantai berfasad kaca toska, pilaster batu krem, mahkota siaran ber-spire kembar & logo resmi bercahaya.' },
  w1408408527: { n: 'Panin Tower (Senayan City)', h: 108, st: 2, t: 'office', own: true, note: 'Menara perkantoran eksekutif Panin 24 lantai berkaca safir-toska, sirip perak, lantai mekanikal tengah & logo Panin Bank menyala.' },
  w1335039740: { n: 'Senayan City Residence', h: 87.5, st: 2, t: 'apartments', own: true, note: 'Menara hunian mewah terintegrasi Senayan City berfasad batu krem-perunggu dengan ritme balkon kaca & penthouse setback.' },
  w119772927:  { n: 'STC Senayan (Senayan Trade Center)', h: 26.6, st: 1, t: 'mall', own: true, note: 'Pusat niaga & hobi STC Senayan di Jl. Asia Afrika berfasad pita kaca horizontal & kanopi drop-off modern.' },
  w119772925:  { n: 'Gedung Panin Bank Senayan', h: 28, st: 2, t: 'office', own: true, note: 'Gedung perkantoran Bank Panin Senayan berfasad kaca biru-perak berbingkai pilaster batu putih.' },
  w228066447:  { n: 'BINUS University International (JWC Campus Senayan)', h: 21.0, st: 2, t: 'university', own: true, note: 'Kampus Joseph Wibowo Center (JWC) BINUS University International di Jl. Hang Lekir I No. 6: fasad grid ACP perak-putih, kaca biru-toska, bilah aksen biru-oranye BINUS & portiko drop-off selatan.' },
  w228066448:  { n: 'Universitas Prof. Dr. Moestopo (Beragama)', h: 18.5, st: 1, t: 'university', own: true, note: 'Gedung utama kampus Universitas Prof. Dr. Moestopo (Beragama) berbentuk U dengan halaman dalam & aksen merah marun akademik di Jl. Hang Lekir I.' },
  w493603621:  { n: 'Paviliun Fakultas Universitas Prof. Dr. Moestopo', h: 9.5, st: 1, t: 'university', own: true, note: 'Paviliun akademik & ruang kemahasiswaan di halaman dalam Kampus Universitas Prof. Dr. Moestopo.' },
  w493602953:  { n: 'Cork&Screw Country Club (The MAJ Senayan)', h: 5.8, st: 1, t: 'restaurant', own: true, note: 'Paviliun tropis-modernis 1 lantai karya Andramatin: plinth bata gelap, atap kantilever tipis bersoffit kayu jati hangat, drop-off skylight kisi kotak kayu, portal baja hitam, kolam renang batu Sukabumi zamrud, daybed & parasol garis hitam-krem serta tanda 3D kuda polo.' },
  w228318358:  { n: 'The MAJ Senayan · Golf Clubhouse', h: 21.5, st: 1, t: 'clubhouse', own: true, note: 'Clubhouse kolonial-tropis 2 lantai Senayan National Golf Club berfasad stuko putih & kolonade lengkung, atap sirap arang gelap, menara rotunda oktagonal pusat, porte-cochere rangka baja-kaca radial menghadap air mancur bundaran & gerbang sayap ganda SENAYAN AVENUE by Ottolima.' },
  w1516167271: { n: 'ACTA Brasserie (Senayan Park / Golf North)', h: 9.5, st: 1, t: 'restaurant', own: true, note: 'Restoran brasserie tropis modern di tepi danau & taman utara Senayan Golf dengan atap limasan lebar, kaca hangat & teras taman parasol.' },
  w496025648:  { n: 'Lapangan Tembak Senayan · PERBAKIN', h: 9.0, st: 1, t: 'sports_centre', own: true, note: 'Paviliun menembak resmi PERBAKIN di Jl. Gelora No. 1 berkanopi baja kantilever, bilik akustik kayu & lapangan tembak 25–50 m.' },
  w163526313:  { n: 'Masjid Al-Muwahhidin Kemenpora', h: 11.0, st: 1, t: 'mosque', own: true, note: 'Masjid Kompleks Kementerian Pemuda dan Olahraga RI berkubah hijau zamrud, beranda lengkung putih & menara azan.' },
  w228377019:  { n: 'Wisma Menpora', h: 12.0, st: 1, t: 'events_venue', own: true, note: 'Wisma & balai pertemuan tamu kedinasan Kemenpora RI beratap limasan terakota Jawa modern & beranda batu krem.' },
  w228377025:  { n: 'PP-ITKON Kemenpora RI', h: 14.5, st: 1, t: 'government_office', own: true, note: 'Pusat Pengembangan Iptek & Kesehatan Olahraga Nasional (Sport Science & Klinik Atlet Kemenpora RI) di Jl. Gelora.' },
  w493620951:  { n: 'Studio Mini & Auditorium Kemenpora', h: 9.0, st: 1, t: 'government_office', own: true, note: 'Gedung studio media & auditorium penunjang Kementerian Pemuda dan Olahraga RI.' },
  w493620949:  { n: 'UPT P2TP2A & Badminton Hall MPR/DPR RI', h: 10.5, st: 1, t: 'sports_centre', own: true, note: 'Paviliun UPT P2TP2A & gedung bulu tangkis MPR/DPR RI sisi timur Gerbang Pancasila beratap pelana metal perak terang & portiko masuk.' },
  w493620950:  { n: 'Sport Centre DPR RI', h: 11.5, st: 1, t: 'sports_centre', own: true, note: 'Gedung Sport Centre DPR RI beratap pelana baja bergelombang arang gelap dengan skylight punggung, kolonade putih, & halaman parkir terstruktur.' },
  w493620948:  { n: 'Paviliun Penunjang Sport Centre Barat', h: 7.2, st: 1, t: 'government_office', own: true, note: 'Paviliun operasional & ruang ganti Sport Centre MPR/DPR beratap limasan & serambi teduh di utara Lapangan Tennis MPR.' },
  w493620952:  { n: 'Paviliun Penunjang Sport Centre Timur', h: 7.2, st: 1, t: 'government_office', own: true, note: 'Paviliun penunjang olahraga & keamanan sisi timur Sport Centre MPR/DPR.' },
  w1449319679: { n: 'Gedung Penunjang Gelora / KONI', h: 8.5, st: 1, t: 'government_office', own: true, note: 'Gedung penunjang operasional kawasan Gelora Senayan.' },
  w314220069:  { n: 'Kantor Kelurahan Gelora', h: 10.5, st: 1, t: 'village_office', own: true, note: 'Kantor Kelurahan Gelora (Kec. Tanah Abang, Jakarta Pusat) bergaya Betawi modern beratap limasan terakota & serambi kolom.' },
  w496025679:  { n: 'BRI Unit Gelora Senayan', h: 6.0, st: 1, t: 'bank', own: true, note: 'Kantor layanan Bank BRI Unit Gelora di persimpangan Jl. Gelora.' },
  w487354384:  { n: 'Puskesmas Kelurahan Gelora', h: 8.0, st: 1, t: 'clinic', own: true, note: 'Pusat Kesehatan Masyarakat Kelurahan Gelora di sisi barat Jl. Gelora / Palmerah.' },
  w1379246755: { n: 'Gedung Penunjang Selatan DPR RI', h: 11.5, st: 1, t: 'government_office', own: true, note: 'Gedung penunjang operasional gerbang selatan Kompleks DPR RI.' },
  w119765250:  { n: 'SMA Negeri 24 Jakarta', h: 12.5, st: 1, t: 'school', own: true, note: 'Gedung sekolah 3 lantai SMA Negeri 24 Jakarta di Jl. Lapangan Tembak Senayan berfasad beton hijau-mint, koridor kisi putih, atap limasan gelap, pagar hijau-cokelat & lapangan basket.' },
  r14717268:   { n: 'Fairmont Jakarta', h: 128, st: 2, t: 'hotel', own: true, note: 'Hotel bintang 5 (32 lantai): menara ramping batu kapur-kaca di atas podium taman hijau terasering simetris & kolam renang.' },
  r14717269:   { n: 'Fairmont Jakarta Porte-Cochère', h: 6.5, st: 2, t: 'roof', own: true, note: 'Kanopi drop-off batu kapur & kaca mewah serta bundaran lobi Fairmont Jakarta menghadap Jl. Asia Afrika.' },
  w119919347:  { n: 'Hotel Mulia Senayan', h: 152, st: 2, t: 'hotel', own: true, note: 'Menara hotel 40 lantai ikonik Senayan dengan fasad putih-biru lengkung & mahkota sirip layar putih bermonogram M.' },
  w119772918:  { n: 'fX Sudirman', h: 36, st: 2, t: 'mall', own: true, note: 'Pusat gaya hidup vertikal berdrum kaca elips miring bermullion perak di gerbang selatan GBK.' },
  w119772917:  { n: 'Ratu Plaza', h: 24, st: 1, t: 'mall', own: true, note: 'Kompleks mal podium travertin bertingkat & menara perkantoran 30 lantai Ratu Plaza di koridor Bundaran Senayan.' },
  w119772916:  { n: 'Panin Bank Center', h: 48, st: 2, t: 'commercial', own: true, note: 'Kantor pusat Bank Panin (Jl. Jend. Sudirman Kav. 1) berfasad kaca lengkung-V perak, kolonade granit & kanopi masuk menghadap Bundaran Senayan.' },
  w659759472:  { n: 'Kanopi Lobi Timur Panin Bank Center', h: 4.5, st: 2, t: 'roof', own: true, note: 'Kanopi drop-off kaca-perak samping Panin Bank Center.' },
  w659759479:  { n: 'Paviliun Perbankan & Lobi Panin Bank Center', h: 8, st: 2, t: 'commercial', own: true, note: 'Sayap paviliun layanan nasabah & plaza depan Panin Bank Center.' },
  w1299042491: { n: 'Terowongan & Kanopi Transisi MRT Sisingamangaraja', h: 6.4, st: 5, t: 'transportation', own: true, note: 'Portal & kanopi kaca-rusuk baja putih melengkung 326 m transisi jalur bawah tanah ke layang MRT Jakarta di median Jl. Sisingamangaraja.' },
  w227443129:  { n: 'Kementerian ATR/BPN RI (Gedung Utama)', h: 12, st: 1, t: 'government', own: true, note: 'Kantor Pusat Kementerian Agraria dan Tata Ruang / BPN (Jl. Sisingamangaraja No. 2) menghadap Bundaran Senayan berarsitektur klasik-modernis beratap limasan terakota.' },
  w227443126:  { n: 'Kementerian ATR/BPN RI (Sayap Barat)', h: 11.5, st: 1, t: 'government', own: true, note: 'Gedung perkantoran sayap barat Kompleks Kementerian ATR/BPN Senayan.' },
  w227443127:  { n: 'Kementerian ATR/BPN RI (Sayap Selatan A)', h: 11.5, st: 1, t: 'government', own: true, note: 'Gedung operasional & arsip Kompleks Kementerian ATR/BPN Jl. Sisingamangaraja.' },
  w227443128:  { n: 'Kementerian ATR/BPN RI (Sayap Selatan B)', h: 14, st: 1, t: 'government', own: true, note: 'Gedung perkantoran 4 lantai Kompleks Kementerian ATR/BPN Jl. Sisingamangaraja.' },
  w520175318:  { n: 'Paviliun Layanan Kementerian ATR/BPN', h: 8.5, st: 1, t: 'government', own: true, note: 'Paviliun layanan publik & aula Kompleks Kementerian ATR/BPN.' },
  w520175321:  { n: 'Gedung Penunjang Kementerian ATR/BPN', h: 6.5, st: 1, t: 'government', own: true, note: 'Bangunan operasional penunjang Kompleks Kementerian ATR/BPN.' },
  w122159960:  { n: 'KemenPANRB RI (Gedung Utama Senayan)', h: 15, st: 1, t: 'government', own: true, note: 'Kompleks Kementerian Pendayagunaan Aparatur Negara & Reformasi Birokrasi di sudut timur Bundaran Senayan (Jl. Jend. Sudirman Kav. 69).' },
  w228016837:  { n: 'Paviliun Sudut KemenPANRB · Pattimura', h: 9, st: 1, t: 'government', own: true, note: 'Paviliun penerima tamu modernis beratap limasan terakota di sudut Jl. Pattimura & Bundaran Senayan.' },
  w1047766424: { n: 'Gedung Penunjang KemenPANRB Barat', h: 6.5, st: 1, t: 'government', own: true, note: 'Sayap administrasi barat kompleks KemenPANRB.' },
  w1047766425: { n: 'Kanopi & Gerbang KemenPANRB', h: 5.5, st: 1, t: 'government', own: true, note: 'Gerbang masuk & paviliun keamanan kompleks KemenPANRB Jl. Pattimura.' },
  w119744459:  { n: 'Summitmas II', h: 75, st: 1, t: 'office', own: true, note: 'Menara kembar Summitmas berfasad granit krem-perunggu di koridor Jl. Jend. Sudirman.' },
  w122159938:  { n: 'Gedung E Kemendikbudristek', h: 79, st: 1, t: 'public', own: true, note: 'Menara utama Kementerian Pendidikan berfasad kisi peneduh beton krem-putih di Senayan.' },
};

export function initSenayanGbkDpr(ctx) {
  const { frame, hip, safeInset, hollowParapet, hipOBB, polyLimasan, offR } = ctx.LK;
  const {
    LMK, REC, ROADS, SLAB_CLIP, addDet, addFeat, archGlassPBR, archSolidPBR, box, centroid, cyl, edges, ext,
    inRing, lbGlow, matAndesite, matCyanGlass, matLeafD, matLeafL, matTerra, matWhiteClean,
    mkArchSign, orient, patch, pts2, putArchSign, rep, scene, spireM, stoneLM, w1Bronze, w1Champ, w1PO, woodLM,
  } = ctx;
  const scaleR = (rg, k) => {
    let sx = 0, sz = 0; for (const p of rg) { sx += p[0]; sz += p[1]; }
    sx /= rg.length; sz /= rg.length;
    return rg.map(p => [sx + (p[0] - sx) * k, sz + (p[1] - sz) * k]);
  };
  /* Guaranteed non-coplanar recessed roof + hollow parapet helper (ZERO buried cap or concave wall poke-through!) */
  const putCleanRoof = (ring, H, matParapet, matRoof, fid, parTop = 1.05, wallT = 1.35, outerOff = 0.0) => {
    const roofY = H - 0.55;
    LMK.put(matParapet, hollowParapet(ring, H - 1.6, H + parTop, outerOff, wallT), fid);
    LMK.put(matRoof,    ext([safeInset(ring, Math.max(0.35, wallT - 0.12 - outerOff))], H - 1.5, roofY), fid);
    return roofY;
  };
  const roofProps = createJakartaUrbanProps(ctx);

  /* ---------- Material PBR khusus DPR / GBK / Senayan ---------- */
  const matDprShell      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x319468, roughness: 0.40, metalness: 0.26, side: THREE.DoubleSide }), 'dprShell2', { scale: 0.26, wetK: 0.20, floodK: 0.92 });
  const matDprN3Copper   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2a7657, roughness: 0.58, metalness: 0.14, side: THREE.DoubleSide }), 'dprN3Cpr', { scale: 0.26, wetK: 0.22, floodK: 0.85 });
  const matDprRib        = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x20684a, roughness: 0.40, metalness: 0.40 }), 'dprRib2', { scale: 0.36, wetK: 0.18 });
  const matDprArchGrey   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x7a8189, roughness: 0.56, metalness: 0.14 }), 'dprArchG', { scale: 0.34, wetK: 0.22 });
  const matDprTravertine = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xded2bc, roughness: 0.56, metalness: 0.05 }), 'dprTrav', { scale: 0.28, wetK: 0.22, floodK: 0.90 });
  const matDprMuralRed   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xa63b26, roughness: 0.54, metalness: 0.08 }), 'dprMurR', { scale: 0.40, wetK: 0.18 });
  const matDprBronzeDark = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x222320, roughness: 0.40, metalness: 0.66 }), 'dprBrzD', { scale: 0.42, wetK: 0.16 });
  const matDprPave       = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2f333a, roughness: 0.84, metalness: 0.04 }), 'dprPave', { scale: 0.45, wetK: 0.26 });
  const matDprGold       = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd4a634, roughness: 0.72, metalness: 0.04 }), 'dprGold', { scale: 0.50, wetK: 0.14 });
  const matDprFlagR      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xcc2222, roughness: 0.62, metalness: 0.02, side: THREE.DoubleSide }), 'dprFlgR', { scale: 0.50, wetK: 0.12 });
  const matDprWhite      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xeeeae0, roughness: 0.46, metalness: 0.05, side: THREE.DoubleSide }), 'dprWht', { scale: 0.30, wetK: 0.22, floodK: 0.85 });
  const matDprSolarPv    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x264262, roughness: 0.30, metalness: 0.44, side: THREE.DoubleSide }), 'dprSlrPv', { scale: 0.22, wetK: 0.16 });
  const matDprZincRoof   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x76828e, roughness: 0.58, metalness: 0.22, side: THREE.DoubleSide }), 'dprZncR', { scale: 0.26, wetK: 0.16 });
  const matDprZincBlue   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x6c829a, roughness: 0.56, metalness: 0.22, side: THREE.DoubleSide }), 'dprZncB', { scale: 0.28, wetK: 0.16 });
  const matDprTerraRoof  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x8c473b, roughness: 0.52, metalness: 0.18, side: THREE.DoubleSide }), 'dprTerR', { scale: 0.28, wetK: 0.18 });
  const matDprRoofConc   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x747b82, roughness: 0.84, metalness: 0.03 }), 'dprRfCn', { scale: 0.34, wetK: 0.24 });
  const matDprBronze     = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x20272a, roughness: 0.08, metalness: 0.18, ...w1PO }), 'dprBrzG', { floorH: 3.6, bayW: 2.0, envBoost: 1.70, nightLit: 1.15 });
  const matDprDrumOchre  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xa2804a, roughness: 0.54, metalness: 0.14, side: THREE.DoubleSide }), 'dprDrmO', { scale: 0.34, wetK: 0.18, floodK: 1.05 });
  const matSmaMint       = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x67b578, roughness: 0.58, metalness: 0.04 }), 'smaMnt', { scale: 0.36, wetK: 0.20 });
  const matHedgeRed      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x8f2e2c, roughness: 0.86, metalness: 0.0 }), 'dprHdgR', { scale: 0.55, wetK: 0.14 });
  const matHedgeGrn      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2f7636, roughness: 0.86, metalness: 0.0 }), 'dprHdgG', { scale: 0.55, wetK: 0.14 });
  const matHedgeDark     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1a5428, roughness: 0.88, metalness: 0.0 }), 'dprHdgD', { scale: 0.55, wetK: 0.14 });
  const matGbkRoof = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xf0eee8, roughness: 0.42, metalness: 0.12, side: THREE.DoubleSide }), 'gbkRoof2', { scale: 0.24, wetK: 0.20, floodK: 0.85 });
  const matGbkMetal = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc2c7ce, roughness: 0.34, metalness: 0.58, side: THREE.DoubleSide }), 'gbkMet', { scale: 0.30, wetK: 0.16 });
  const matGbkTruss = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2c323a, roughness: 0.48, metalness: 0.62, side: THREE.DoubleSide }), 'gbkTrs', { scale: 0.38, wetK: 0.18 });
  const matGbkSteel = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x5c636c, roughness: 0.44, metalness: 0.62 }), 'gbkStl2', { scale: 0.40, wetK: 0.18 });
  const matGbkTurf = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2a7d32, roughness: 0.86, metalness: 0.0 }), 'gbkTurf2', { scale: 0.50, wetK: 0.18 });
  const matGbkTurfDk = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x236d2a, roughness: 0.88, metalness: 0.0 }), 'gbkTurfD', { scale: 0.50, wetK: 0.18 });
  const matGbkTrack = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xa63f2e, roughness: 0.78, metalness: 0.02 }), 'gbkTrk2', { scale: 0.48, wetK: 0.22 });
  const matGbkCourt = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x245e8c, roughness: 0.72, metalness: 0.04 }), 'gbkCrt', { scale: 0.48, wetK: 0.20 });
  const matGbkSeatR = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb6322b, roughness: 0.68, metalness: 0.04 }), 'gbkStR2', { scale: 0.55, wetK: 0.20 });
  const matGbkSeatW = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xdad5ca, roughness: 0.66, metalness: 0.04 }), 'gbkStW2', { scale: 0.55, wetK: 0.20 });
  const matRoofDark = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x434850, roughness: 0.72, metalness: 0.14 }), 'senRfDk', { scale: 0.40, wetK: 0.22 });
  const matPoolBlu = patch(new THREE.MeshStandardMaterial({ color: 0x157da6, roughness: 0.24, metalness: 0.12 }), 'gbkPool2', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(0.08, 0.48, 0.72) * (0.04 + uNight * 0.74);');
  });
  const matStadFlood = patch(new THREE.MeshStandardMaterial({ color: 0xfff8eb, roughness: 0.18, emissive: 0xfff0d4, emissiveIntensity: 0.08 }), 'gbkFld2', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(1.65, 1.55, 1.32) * (0.04 + 1.65 * uNight);');
  });
  const matWarmAmber = patch(new THREE.MeshStandardMaterial({ color: 0xffd28a, roughness: 0.22, emissive: 0xffb347, emissiveIntensity: 0.08 }), 'jsWrm2', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(1.45, 0.95, 0.38) * (0.04 + 1.35 * uNight);');
  });
  const matBronzeSculpt = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x4e3c28, roughness: 0.34, metalness: 0.76 }), 'pemBrz2', { scale: 0.45, wetK: 0.16, floodK: 1.15 });
  /* Terrazzo kelabu-perunggu autentik Patung Pemuda Membangun (Imam Supardi 1972) + Api Abadi menyala hangat */
  const matPemudaTerrazzo = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x5d574f, roughness: 0.44, metalness: 0.36 }), 'pemTrz', { scale: 0.38, wetK: 0.18, floodK: 1.35 });
  const matFlameCore = patch(new THREE.MeshStandardMaterial({ color: 0xffb84d, roughness: 0.24, metalness: 0.15, emissive: 0xff8c24, emissiveIntensity: 0.35 }), 'pemFlm', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += vec3(1.85, 0.96, 0.24) * (0.22 + 1.85 * smoothstep(0.04, 0.58, uNight)) * (0.88 + 0.12 * sin(uTime * 5.2));`);
  });
  const matMrtBlueFascia = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x0c4a8a, roughness: 0.34, metalness: 0.32 }), 'mrtBluF', { scale: 0.34, wetK: 0.16 });
  const matMrtGreenAcc   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1a9c5a, roughness: 0.38, metalness: 0.22 }), 'mrtGrnF', { scale: 0.34, wetK: 0.16 });
  const matMrtCanopyGl   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x457c94, roughness: 0.14, metalness: 0.42, transparent: true, opacity: 0.72, depthWrite: false, side: THREE.DoubleSide }), 'mrtCanG', { scale: 0.26, wetK: 0.14 });
  const matFoamWhite     = patch(new THREE.MeshStandardMaterial({ color: 0xeef8fc, roughness: 0.25, metalness: 0.05, transparent: true, opacity: 0.78, depthWrite: false }), 'bsFoam', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += vec3(0.45, 0.78, 0.95) * (0.04 + 0.55 * smoothstep(0.06, 0.62, uNight));`);
  });
  const matRedBeacon = patch(new THREE.MeshStandardMaterial({ color: 0xff3028, roughness: 0.24, emissive: 0xff2218, emissiveIntensity: 0.25 }), 'tvriBc2', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(2.2, 0.18, 0.12) * (0.3 + 2.4 * uNight) * (0.5 + 0.5 * sin(uTime * 3.2));');
  });
  const matGbkGlass = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x1a4256, roughness: 0.07, metalness: 0.14, ...w1PO }), 'gbkGls2', { floorH: 4.0, bayW: 2.2, envBoost: 1.75, nightLit: 1.30 });
  const matMuliaGlass = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x264b68, roughness: 0.06, metalness: 0.16, ...w1PO }), 'muliaG2', { floorH: 3.7, bayW: 2.0, envBoost: 1.85, nightLit: 1.25 });
  const matFairGlass = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x223642, roughness: 0.07, metalness: 0.18, ...w1PO }), 'fairGls', { floorH: 3.8, bayW: 2.2, envBoost: 1.80, nightLit: 1.25 });
  const matFairStone = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd8cfc0, roughness: 0.48, metalness: 0.08 }), 'fairSt', { scale: 0.30, wetK: 0.20 });
  const matDprGranite = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x76685b, roughness: 0.40, metalness: 0.06 }), 'dprGranBr', { scale: 0.30, wetK: 0.24 });
  const matDprPaverG = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x9a9690, roughness: 0.82, metalness: 0.02 }), 'dprPavG', { scale: 0.40, wetK: 0.30 });
  const matDprTactile = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd8b02a, roughness: 0.70, metalness: 0.02 }), 'dprTact', { scale: 0.40, wetK: 0.26 });
  const matDprLawn = createGroundGrammar(ctx).matLawnTurf;
  const matDprIron = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 0.38, metalness: 0.78 }), 'dprIrn', { scale: 0.42, wetK: 0.14 });
  const matPsCream = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xebe4d6, roughness: 0.46, metalness: 0.05 }), 'psCrm', { scale: 0.28, wetK: 0.20, floodK: 0.90 });
  const matPsSandstone = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc9965c, roughness: 0.56, metalness: 0.04 }), 'psSandS', { scale: 0.30, wetK: 0.20, floodK: 0.92 });
  const matPsTerra = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb66c4c, roughness: 0.56, metalness: 0.05 }), 'psTer', { scale: 0.34, wetK: 0.20 });
  const matPsTeal = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x168d96, roughness: 0.32, metalness: 0.48, side: THREE.DoubleSide }), 'psTel', { scale: 0.30, wetK: 0.16, floodK: 0.95 });
  const matPsLogoTeal = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x018d7f, roughness: 0.22, metalness: 0.44 }), 'psLgTl', { scale: 0.28, wetK: 0.14, floodK: 1.28 });
  const matPsEmblemGold = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe3ba68, roughness: 0.24, metalness: 0.58 }), 'psEmGl', { scale: 0.28, wetK: 0.14, floodK: 1.28 });
  const matPsLampGrn = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x184838, roughness: 0.38, metalness: 0.52 }), 'psLmpG', { scale: 0.38, wetK: 0.16 });
  const matPsCanopyGlass = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x45a0ae, roughness: 0.14, metalness: 0.32, transparent: true, opacity: 0.72, depthWrite: false, side: THREE.DoubleSide }), 'psCanGl', { scale: 0.24, wetK: 0.14 });
  const matPsDrumGlass = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0xd8dfd4, roughness: 0.10, metalness: 0.14, ...w1PO }), 'psDrmG', { floorH: 4.2, bayW: 1.4, envBoost: 1.75, nightLit: 2.35, warmTint: true });
  const matPsSlateBlue = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x4b879b, roughness: 0.34, metalness: 0.46, side: THREE.DoubleSide }), 'psSltB', { scale: 0.26, wetK: 0.18, floodK: 0.95 });
  const matGucciGold = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc7a35a, roughness: 0.28, metalness: 0.72 }), 'scGucG', { scale: 0.32, wetK: 0.14 });
  /* Material 3D channel-letter & arsitektur khas Senayan (Plaza Senayan, Senayan City, SCTV, Panin, STC) */
  const mat3dSenSilver  = mk3DChannelMat(patch, rep, 'ch3dSenSlv', 0xf0f4f7, 'vec3(1.18, 1.20, 1.22)', { roughness: 0.18, metalness: 0.56, dayGlow: 0.14, nightGlow: 1.48 });
  const mat3dSenGold    = mk3DChannelMat(patch, rep, 'ch3dSenGld', 0xe2c372, 'vec3(1.32, 1.10, 0.58)', { roughness: 0.22, metalness: 0.62, dayGlow: 0.16, nightGlow: 1.62 });
  const mat3dSenRed     = mk3DChannelMat(patch, rep, 'ch3dSenRed', 0xd6242c, 'vec3(1.55, 0.24, 0.22)', { roughness: 0.24, metalness: 0.22, dayGlow: 0.16, nightGlow: 1.72 });
  const mat3dSenBlue    = mk3DChannelMat(patch, rep, 'ch3dSenBlu', 0x1556a8, 'vec3(0.28, 0.62, 1.48)', { roughness: 0.24, metalness: 0.30, dayGlow: 0.14, nightGlow: 1.55 });
  const mat3dSenOrange  = mk3DChannelMat(patch, rep, 'ch3dSenOrg', 0xf3781e, 'vec3(1.58, 0.78, 0.20)', { roughness: 0.24, metalness: 0.22, dayGlow: 0.16, nightGlow: 1.70 });
  const mat3dScSlate    = mk3DChannelMat(patch, rep, 'ch3dScSlt',  0x34314f, 'vec3(0.54, 0.56, 0.88)', { roughness: 0.20, metalness: 0.58, dayGlow: 0.08, nightGlow: 0.86 });
  const mat3dScLimeGold = mk3DChannelMat(patch, rep, 'ch3dScLim',  0xc8cf58, 'vec3(1.16, 1.22, 0.46)', { roughness: 0.20, metalness: 0.56, dayGlow: 0.18, nightGlow: 1.18 });
  const matPaninGreenG  = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x2a7662, roughness: 0.06, metalness: 0.16, ...w1PO }), 'panGrnG', { floorH: 3.8, bayW: 1.8, envBoost: 1.95, nightLit: 1.25 });
  const matSencyCanopyGl = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xbacbd1, roughness: 0.16, metalness: 0.28, transparent: true, opacity: 0.60, depthWrite: false, side: THREE.DoubleSide }), 'sncCanG', { scale: 0.24, wetK: 0.14 });
  const matSencyDarkGrn = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2f3339, roughness: 0.62, metalness: 0.10 }), 'sncDkGr', { scale: 0.34, wetK: 0.22 });
  const matSencyStairGr = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x90959c, roughness: 0.64, metalness: 0.06 }), 'sncStGr', { scale: 0.32, wetK: 0.22 });
  const matMirrorSilver = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xdbe0e6, roughness: 0.14, metalness: 0.86 }), 'sncMirS', { scale: 0.28, wetK: 0.12 });
  const matChartreuseL  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x9ec03e, roughness: 0.82, metalness: 0.00 }), 'sncChrt', { scale: 0.55, wetK: 0.14 });
  const matKanstinBlkS  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1e2126, roughness: 0.74, metalness: 0.04 }), 'sncKstB', { scale: 0.42, wetK: 0.22 });
  const mat3dSenRail    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2c323b, roughness: 0.42, metalness: 0.68 }), 'sen3dRl', { scale: 0.42, wetK: 0.14 });
  const matStcGranite   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x5c372e, roughness: 0.34, metalness: 0.16 }), 'stcGrn',  { scale: 0.32, wetK: 0.18, floodK: 0.88 });
  const matStcTaupe     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x9b7a71, roughness: 0.42, metalness: 0.10 }), 'stcTpe',  { scale: 0.32, wetK: 0.20, floodK: 0.88 });
  const matStcOchre     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd4b27f, roughness: 0.50, metalness: 0.05 }), 'stcOch',  { scale: 0.30, wetK: 0.20, floodK: 0.90 });
  const matStcYellow    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xefc326, roughness: 0.36, metalness: 0.12 }), 'stcYel',  { scale: 0.36, wetK: 0.16 });
  const matStcAmberPoly = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x9a6736, roughness: 0.26, metalness: 0.18, transparent: true, opacity: 0.72, depthWrite: false, side: THREE.DoubleSide }), 'stcAmb', { scale: 0.34, wetK: 0.14 });
  const matSencyStone   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd6c7b0, roughness: 0.54, metalness: 0.05 }), 'sncStn',  { scale: 0.28, wetK: 0.22, floodK: 0.90 });
  const matSencyArcade  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.38, metalness: 0.58 }), 'sncArc',  { scale: 0.34, wetK: 0.16 });
  const matSencyLedDark = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x141820, roughness: 0.22, metalness: 0.44 }), 'sncLedD', { scale: 0.36, wetK: 0.14 });
  const matPsSlateRim  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x385066, roughness: 0.34, metalness: 0.58, side: THREE.DoubleSide }), 'psSltR', { scale: 0.34, wetK: 0.16 });
  const matPsSolar     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1e2838, roughness: 0.22, metalness: 0.64, side: THREE.DoubleSide }), 'psSlr',  { scale: 0.24, wetK: 0.14 });
  const matPsRoofSand  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd0c4ae, roughness: 0.68, metalness: 0.04 }), 'psRfSd', { scale: 0.32, wetK: 0.22 });
  const matPsRoofMid   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x807a72, roughness: 0.78, metalness: 0.06 }), 'psRfMd', { scale: 0.36, wetK: 0.22 });
  const matPsXxiCream  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xebe4d5, roughness: 0.52, metalness: 0.05 }), 'psXxiC', { scale: 0.28, wetK: 0.20 });
  const matTrackTan    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd7cbb4, roughness: 0.72, metalness: 0.02 }), 'psTrkT', { scale: 0.42, wetK: 0.20 });
  const matHeliLime    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb7cc4c, roughness: 0.62, metalness: 0.06 }), 'ssHeliL', { scale: 0.38, wetK: 0.18 });
  const matCourtGreen  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2e6f56, roughness: 0.74, metalness: 0.02 }), 'gbkTnG', { scale: 0.46, wetK: 0.20 });
  /* Kaca skylight Plaza Senayan: biru-slate teduh siang hari, menyala kuning-marigold hangat interior atrium saat malam! */
  const matPsSkylightGlow = patch(new THREE.MeshStandardMaterial({ color: 0x26485e, roughness: 0.12, metalness: 0.24, emissive: 0xffc66e, emissiveIntensity: 0.06 }), 'psSkyGlw', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += vec3(1.38, 0.94, 0.42) * (0.04 + 1.55 * smoothstep(0.06, 0.62, uNight));`);
  });
  const matHeliMarkLit = patch(new THREE.MeshStandardMaterial({ color: 0xf4f2ea, roughness: 0.35, metalness: 0.05, emissive: 0xfff0c4, emissiveIntensity: 0.05 }), 'ssHeliMk', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += vec3(1.25, 1.18, 0.85) * (0.03 + 1.25 * smoothstep(0.08, 0.62, uNight));`);
  });
  const matHeliBeaconG = patch(new THREE.MeshStandardMaterial({ color: 0x62f588, roughness: 0.20, emissive: 0x42e870, emissiveIntensity: 0.18 }), 'ssHeliGn', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += vec3(0.45, 1.95, 0.72) * (0.12 + 2.10 * smoothstep(0.05, 0.55, uNight));`);
  });
  const matSencyAcp = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd4d7dc, roughness: 0.36, metalness: 0.42 }), 'sncAcp', { scale: 0.32, wetK: 0.16 });
  const matSencyDeckGr = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x5c605c, roughness: 0.84, metalness: 0.04 }), 'sncDkRf', { scale: 0.46, wetK: 0.28 });
  const matSencyDeckLt = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc9c6be, roughness: 0.72, metalness: 0.04 }), 'sncLtRf', { scale: 0.38, wetK: 0.24 });
  const matSencyMetalCr = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xdcd4c4, roughness: 0.50, metalness: 0.18 }), 'sncMtCr', { scale: 0.34, wetK: 0.18 });
  const matSencyPorph = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x9c8e82, roughness: 0.76, metalness: 0.03 }), 'sncPrph', { scale: 0.40, wetK: 0.26 });
  const matSencyShedGrn = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x4b6a4e, roughness: 0.68, metalness: 0.08 }), 'sncShGn', { scale: 0.40, wetK: 0.22 });
  const matSencyLouver = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2d3238, roughness: 0.56, metalness: 0.36 }), 'sncLvr', { scale: 0.40, wetK: 0.18 });
  const matSencyTennisT = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2c6e6a, roughness: 0.76, metalness: 0.02 }), 'sncTnTl', { scale: 0.42, wetK: 0.22 });
  const matSencyTennisB = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3e4c70, roughness: 0.76, metalness: 0.02 }), 'sncTnBl', { scale: 0.42, wetK: 0.22 });
  const matSencyTealG = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x1e5363, roughness: 0.06, metalness: 0.18, ...w1PO }), 'sncTlG', { floorH: 3.9, bayW: 2.0, envBoost: 1.92, nightLit: 1.32 });
  const matFxAccent = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3b4886, roughness: 0.36, metalness: 0.22 }), 'fxAcc', { scale: 0.38, wetK: 0.14 });
  const matKlhkCream = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd9cdb8, roughness: 0.52, metalness: 0.06 }), 'klhkCr', { scale: 0.32, wetK: 0.22 });
  const matKlhkGreen = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x245d38, roughness: 0.50, metalness: 0.08 }), 'klhkGr', { scale: 0.34, wetK: 0.22 });
  const matFxMagenta = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe6296b, roughness: 0.28, metalness: 0.22, emissive: new THREE.Color(0xc81f5c), emissiveIntensity: 0.45 }), 'fxMag3d', { scale: 0.32, wetK: 0.14 });
  /* Kaca butik mewah gelap reflektif siang hari & berlampu vitrin emas hangat saat senja/malam! */
  const matLuxShop = patch(new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.10, metalness: 0.28, emissive: 0xffd28c, emissiveIntensity: 0.02 }), 'luxShopG', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += vec3(1.18, 0.88, 0.50) * (0.015 + 1.25 * smoothstep(0.08, 0.65, uNight));`);
  });
  const matIceCyanRim = patch(new THREE.MeshStandardMaterial({ color: 0xcbeeff, roughness: 0.20, emissive: 0x62c4f5, emissiveIntensity: 0.08 }), 'iceCynR', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += vec3(0.45, 0.88, 1.35) * (0.04 + 1.25 * uNight);`);
  });
  const mkSenSign = (key, title, sub, bg, fg, accent, wPx = 768, hPx = 192) => {
    const m = mkArchSign(wPx, hPx, key, (c, w, h) => {
      c.fillStyle = bg; c.fillRect(0, 0, w, h);
      if (accent) { c.fillStyle = accent; c.fillRect(0, h - 14, w, 14); }
      c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = `800 ${sub ? 52 : 70}px "Helvetica Neue", Arial, sans-serif`;
      c.fillText(title, w * 0.5, sub ? h * 0.40 : h * 0.50, w * 0.90);
      if (sub) {
        c.font = '700 26px "Helvetica Neue", Arial, sans-serif';
        c.globalAlpha = 0.88;
        c.fillText(sub, w * 0.5, h * 0.74, w * 0.90);
        c.globalAlpha = 1;
      }
    }, 'vec3(1.0, 0.97, 0.90)', 1.45);
    m.side = THREE.FrontSide;
    return m;
  };

  /* ---------- Official Bundled Logos via official-logos.js (HIGH-CONTRAST LIGHTBOX FASCIA!) ---------- */
  const logoDpr = mkOfficialLogoMat(ctx, 'dpr-ri', { mode: 'badge-text', bg: '#163526', fg: '#f8f3e6', title: 'DPR · MPR RI', sub: 'GEDUNG NUSANTARA', accent: '#d8b24c', badgeFrac: 0.22, wPx: 512, hPx: 140 });
  const logoMpr = mkOfficialLogoMat(ctx, 'mpr-ri', { mode: 'badge-text', bg: '#172c46', fg: '#f8f3e6', title: 'MPR · DPD RI', sub: 'KOMPLEKS PARLEMEN', accent: '#d8b24c', badgeFrac: 0.22, wPx: 512, hPx: 140 });
  const logoKemenpora = mkOfficialLogoMat(ctx, 'kemenpora', { mode: 'badge-text', bg: '#172844', fg: '#ffffff', title: 'KEMENPORA RI', sub: 'KEMENTERIAN PEMUDA & OLAHRAGA', accent: '#d62828', badgeFrac: 0.22, wPx: 512, hPx: 140 });
  const logoGbk = mkOfficialLogoMat(ctx, 'gbk', { mode: 'fascia', bg: '#f6f5f0', accent: '#d62828', wPx: 512, hPx: 180, padX: 0.08, padY: 0.10 });
  const logoIndArena = mkOfficialLogoMat(ctx, 'indonesia-arena', { mode: 'fascia', bg: '#15253d', accent: '#d62828', wPx: 512, hPx: 160, padX: 0.06, padY: 0.08 });
  const logoTvriFascia = mkOfficialLogoMat(ctx, 'tvri', { mode: 'fascia', bg: '#f4f7fc', border: '#b8c8df', accent: '#0d2b5c', wPx: 560, hPx: 224, padX: 0.10, padY: 0.09, nightGain: 0.56 });
  const logoTvriGate = mkOfficialLogoMat(ctx, 'tvri', { mode: 'badge-text', bg: '#f3f6fb', border: '#aebfd8', fg: '#0c2754', title: 'LPP TVRI SENAYAN', sub: 'MEDIA PEMERSATU BANGSA · JL. GERBANG PEMUDA NO. 8', accent: '#0d2b5c', badgeFrac: 0.27, wPx: 768, hPx: 184, padX: 0.05, padY: 0.10, nightGain: 0.56 });
  const logoTvriTower = mkOfficialLogoMat(ctx, 'tvri', { mode: 'fascia', bg: '#f5f8fd', accent: '#123978', wPx: 440, hPx: 220, padX: 0.08, padY: 0.08, nightGain: 0.62 });
  const signTvriGpps = mkSenSign('tvriGppsSign', 'LPP TVRI · PUSAT PRODUKSI SIARAN', 'MEDIA PEMERSATU BANGSA · SENAYAN JAKARTA', '#0d2b5c', '#ffffff', '#38bdf8', 768, 176);
  const logoBinusOfficial = mkOfficialLogoMat(ctx, 'binus', { mode: 'fascia', bg: '#f7fafe', border: '#c4d4e6', accent: '#f39200', wPx: 640, hPx: 232, padX: 0.06, padY: 0.07, nightGain: 0.58 });
  const logoBinusPylon = mkOfficialLogoMat(ctx, 'binus', { mode: 'badge-text', bg: '#f6f9fd', border: '#bfd0e2', fg: '#004b87', title: 'BINUS @SENAYAN', sub: 'JWC CAMPUS · JL. HANG LEKIR I NO. 6', accent: '#f39200', badgeFrac: 0.30, wPx: 768, hPx: 192, padX: 0.05, padY: 0.08, nightGain: 0.58 });
  const signTvriJakarta = mkSenSign('tvriJakartaSign', 'TVRI JAKARTA', 'STASIUN PENYIARAN DKI JAKARTA', '#0d2b5c', '#ffffff', '#2e7bc4', 640, 160);
  const signMoestopo = mkSenSign('moestopoCampusSign', 'UNIVERSITAS PROF. DR. MOESTOPO', 'BERAGAMA · KAMPUS HANG LEKIR SENAYAN', '#7b1c24', '#faf3e6', '#d8a94c', 768, 176);

  /* Material khusus arsitektur TVRI, Fairmont Kajima, BINUS JWC & Universitas Moestopo */
  const matTvriConcrete = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe6e4de, roughness: 0.50, metalness: 0.06 }), 'tvriCon', { scale: 0.30, wetK: 0.22, floodK: 0.90 });
  const matTvriSlate    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3a4d66, roughness: 0.44, metalness: 0.26 }), 'tvriSlt', { scale: 0.34, wetK: 0.18 });
  const matTvriNavy     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x0d2b5c, roughness: 0.36, metalness: 0.28 }), 'tvriNvy', { scale: 0.34, wetK: 0.16 });
  const matTvriBlue     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1d62a8, roughness: 0.34, metalness: 0.24 }), 'tvriBlu', { scale: 0.34, wetK: 0.16 });
  const matTvriMastRed  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc82a24, roughness: 0.42, metalness: 0.32 }), 'tvriMrd', { scale: 0.38, wetK: 0.18 });
  const matTvriGlass    = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x1e3c56, roughness: 0.07, metalness: 0.18, ...w1PO }), 'tvriGls', { floorH: 3.4, bayW: 2.0, envBoost: 1.78, nightLit: 1.28 });
  const matFairLimestone = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xdbd5ca, roughness: 0.46, metalness: 0.06 }), 'fairLms', { scale: 0.28, wetK: 0.20, floodK: 0.92 });
  const matFairPodium   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc9c1b3, roughness: 0.48, metalness: 0.08 }), 'fairPod', { scale: 0.30, wetK: 0.20 });
  const matFairBronze   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x4b4034, roughness: 0.34, metalness: 0.62 }), 'fairBrz', { scale: 0.38, wetK: 0.16 });
  const matBinusAcp     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe3e7ec, roughness: 0.36, metalness: 0.34 }), 'binAcp', { scale: 0.30, wetK: 0.16, floodK: 0.90 });
  const matBinusBlue    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x005596, roughness: 0.34, metalness: 0.24 }), 'binBlu', { scale: 0.34, wetK: 0.16 });
  const matBinusOrange  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xeb8616, roughness: 0.36, metalness: 0.18 }), 'binOrg', { scale: 0.34, wetK: 0.16 });
  const matBinusGlass   = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x17445c, roughness: 0.06, metalness: 0.18, ...w1PO }), 'binGls', { floorH: 3.5, bayW: 2.0, envBoost: 1.88, nightLit: 1.32 });
  const matMoestopoMar  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x7d2128, roughness: 0.50, metalness: 0.08 }), 'moeMar', { scale: 0.34, wetK: 0.20 });
  const matCarLuxDark   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1b2028, roughness: 0.20, metalness: 0.65 }), 'carLuxD', { scale: 0.42, wetK: 0.14 });
  const matCarSilver    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc2c8d0, roughness: 0.22, metalness: 0.62 }), 'carSilv', { scale: 0.42, wetK: 0.14 });
  const matCarTaxiBlu   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1f68b8, roughness: 0.24, metalness: 0.48 }), 'carTxiB', { scale: 0.42, wetK: 0.16 });
  /* Seluruh landmark utama Senayan (Plaza Senayan, Arcadia, Sentral Senayan I-III, Fairmont, Mulia, SPARK, Panin, fX, Senayan City, SCTV, STC) memakai 3D channel lettermarks & emblem pahatan asli dari text-3d.js! */
  const signBinus = mkSenSign('binusSenayanSign', 'BINUS INTERNATIONAL', 'SENAYAN · JWC CAMPUS', '#005596', '#ffffff', '#f39200', 768, 176);

  /* Helper: perimeter hollow cornice ring (ZERO solid-neon rooftop slabs!) */
  const hollowRim = (ring, y0, y1, outerSc = 0.96, innerSc = 0.90) => {
    const oR = scaleR(ring, outerSc), iR = scaleR(ring, innerSc);
    return ext([oR, [...iR].reverse()], y0, y1);
  };

  /* Helper: smooth closed elliptical ring mesh with optional scalloped height wave */
  const ellipseRing = (cx, cz, ang, rxO, rzO, rxI, rzI, yBotFn, yTopFn, segs = 64) => {
    const caA = Math.cos(ang), saA = Math.sin(ang);
    const rot = (u, v) => [cx + u * caA - v * saA, cz + u * saA + v * caA];
    const pos = [], idx = [];
    for (let i = 0; i <= segs; i++) {
      const th = (i / segs) * Math.PI * 2, ct = Math.cos(th), st = Math.sin(th);
      const yb = typeof yBotFn === 'function' ? yBotFn(th) : yBotFn;
      const yt = typeof yTopFn === 'function' ? yTopFn(th) : yTopFn;
      const [ox, oz] = rot(ct * rxO, st * rzO);
      const [ix, iz] = rot(ct * rxI, st * rzI);
      pos.push(ox, yt, oz, ix, yt, iz, ox, yb, oz, ix, yb, iz);
    }
    for (let i = 0; i < segs; i++) {
      const a = i * 4, b = (i + 1) * 4;
      idx.push(a, b, b + 1, a, b + 1, a + 1);
      idx.push(a + 2, b + 3, b + 2, a + 2, a + 3, b + 3);
      idx.push(a, a + 2, b + 2, a, b + 2, b);
      idx.push(a + 1, b + 3, a + 3, a + 1, b + 1, b + 3);
    }
    /* The quads above wind clockwise seen from outside (top normal = (b-a)x(c-a) points down); flip to outward faces */
    for (let t = 0; t < idx.length; t += 3) { const tmp = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = tmp; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx); g.computeVertexNormals();
    return (g.index ? g.toNonIndexed() : g);
  };

  /* =========================================================================
     1) KOMPLEKS PARLEMEN DPR / MPR / DPD RI (1:1 SATELLITE & REFERENCE PHOTOS!)
        - TRUE CEREMONIAL AXIS locked to NE (+0.7644, -0.6448): Gedung Nusantara ("Kura-Kura")
          -> Grand Monumental Front Staircase -> Geometric Flower Bed (w367725573)
          -> Long Rectangular Reflecting Pool (w367725578) + Patung Elemen Estetik (But Muchtar 1977)
          -> Front Ceremonial Green Lawn (w367725580) -> Gerbang Utama (8 green-domed stone piers)
          -> Jl. Jenderal Gatot Subroto & Tol Dalam Kota Jakarta!
        - Gedung Nusantara IV / Pustakaloka (w367725586): floating cantilevered travertine monolith
          with official embossed MAJELIS PERMUSYAWARATAN RAKYAT / DEWAN PERWAKILAN RAKYAT /
          DEWAN PERWAKILAN DAERAH lettering facing Tol Dalam Kota + terracotta-red sculpted relief mural!
     ========================================================================= */
  const DPR_CX = -3033.75, DPR_CZ = 2966.75;
  const DPR_ANG = Math.atan2(-254.95, 302.25); // -0.7007 rad: +u = NE (Tol Dalam Kota!), +v = SE, -v = NW!
  const fDpr = frame(DPR_CX, DPR_CZ, DPR_ANG);
  const _dprCa = Math.cos(DPR_ANG), _dprSa = Math.sin(DPR_ANG);
  const toDprW = (u, v, y) => [DPR_CX + u * _dprCa - v * _dprSa, y, DPR_CZ + u * _dprSa + v * _dprCa];
  const mkDprMesh = (verts) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.computeVertexNormals();
    return g;
  };
  const pushTriW = (arr, a, b, c) => { arr.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); };
  /* Invariant upward-facing roof triangle: guarantees normal.y > 0 so sunlight ALWAYS illuminates roof slopes correctly! */
  const pushRoofTriW = (arr, a, b, c) => {
    const e1x = b[0] - a[0], e1z = b[2] - a[2], e2x = c[0] - a[0], e2z = c[2] - a[2];
    if (e1z * e2x - e1x * e2z < 0) arr.push(a[0], a[1], a[2], c[0], c[1], c[2], b[0], b[1], b[2]);
    else                           arr.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };
  const pushRoofQuadW = (arr, a, b, c, d) => { pushRoofTriW(arr, a, b, c); pushRoofTriW(arr, a, c, d); };

  /* 1A) GEDUNG NUSANTARA ("GEDUNG KURA-KURA" — w1372619986) + FULL NE CEREMONIAL PLAZA AXIS (1:1 PHOTO 1, 2, 3!) */
  addDet('w1372619986', ({ fid }) => {
    /* 1) Podium modernis terbuka: dinding tirai kaca gelap lantai-ke-langit (matGbkGlass) bermullion putih rapat 2.45 m
          + transom tengah + lobi reses berpencahayaan hangat + pelat fascia kantilever putih tebal + huruf 3D GEDUNG NUSANTARA!
          Plinth trimmed to 108 x 110 (u=-54..+54) so rear driveway NEVER Z-fights against podium base! */
    LMK.put(matAndesite,    box(fDpr, 0, 0, -0.15, 108, 0.55, 110), fid);
    LMK.put(matDprRoofConc, box(fDpr, 0, 0,  0.40,  91, 6.75,  93), fid); // recessed interior lobby core
    LMK.put(matGbkGlass,    box(fDpr, 0, 0,  0.42,  98.2, 6.80, 100.2), fid); // open dark-reflective floor-to-ceiling curtain wall!
    /* Subtle recessed interior lobby ceiling light strips visible behind curtain-wall glazing */
    for (const sd of [-1, 1]) {
      LMK.put(lbGlow, box(fDpr, sd * 47.2, 0, 6.62, 1.4, 0.14, 92.0), fid);
      LMK.put(lbGlow, box(fDpr, 0, sd * 48.2, 6.62, 90.0, 0.14, 1.4), fid);
      /* Crisp mid-height horizontal white transom + base terrazzo trim on all 4 glazed facades */
      LMK.put(matDprWhite, box(fDpr, sd * 49.25, 0, 3.82, 0.36, 0.24, 100.6), fid);
      LMK.put(matDprWhite, box(fDpr, 0, sd * 50.25, 3.82, 98.6, 0.24, 0.36), fid);
      LMK.put(matDprWhite, box(fDpr, sd * 49.30, 0, 0.40, 0.44, 0.38, 100.8), fid);
      LMK.put(matDprWhite, box(fDpr, 0, sd * 50.30, 0.40, 98.8, 0.38, 0.44), fid);
    }
    /* Dense rhythmic slim white vertical curtain-wall mullions (2.45 m bay rhythm — exact Photo 1 & Photo 2!) */
    for (let dv = -48.5; dv <= 48.5; dv += 2.45) {
      for (const sd of [-1, 1]) {
        if (sd > 0 && Math.abs(dv) < 9.8) continue; // keep central VIP porte-cochere drive-through fully open!
        LMK.put(matDprWhite, box(fDpr, sd * 49.30, dv, 0.40, 0.42, 6.85, 0.24), fid);
      }
    }
    for (let du = -47.5; du <= 47.5; du += 2.45) {
      for (const sd of [-1, 1]) LMK.put(matDprWhite, box(fDpr, du, sd * 50.30, 0.40, 0.24, 6.85, 0.42), fid);
    }
    /* Pelat kantilever putih tebal (y=7.2..9.65 m) + huruf 3D emas GEDUNG NUSANTARA di sisi kiri (SE) fasad depan (Photo 2!) */
    LMK.put(matDprWhite, box(fDpr, 0, 0, 7.20, 108, 2.45, 110), fid);
    LMK.put(matRoofDark, box(fDpr, 0, 0, 9.65, 104, 0.20, 106), fid);
    {
      const [nxF, nzF] = [Math.cos(DPR_ANG), Math.sin(DPR_ANG)];
      const [gxN, gzN] = fDpr.P(54.24, 30.5);
      put3DText(LMK, mat3dSenGold, 'GEDUNG NUSANTARA', gxN, 8.10, gzN, nxF, nzF, 1.38, 0.20, fid, 0.14, 0.08);
    }
    /* Right (NW) elevated skybridge gallery connecting Kura-Kura directly into Nusantara III podium (Photo 1 & 3 far right!) */
    LMK.put(matDprWhite, box(fDpr, 16.0, -64.5, 7.20, 14.5, 2.45, 20.0), fid);
    LMK.put(matRoofDark, box(fDpr, 16.0, -64.5, 9.65, 13.6, 0.18, 19.6), fid);
    LMK.put(matGbkGlass, box(fDpr, 16.0, -64.5, 4.20, 11.4, 3.00, 19.8), fid);
    LMK.put(matDprWhite, box(fDpr, 16.0, -64.5, 3.65, 14.2, 0.55, 20.0), fid);
    for (const du of [10.0, 22.0]) {
      for (const dv of [-58.5, -64.5, -70.5]) {
        LMK.put(matDprWhite, box(fDpr, du, dv, 4.20, 0.35, 3.00, 0.24), fid);
      }
    }
    /* Crisp architectural slate-deck expansion-joint & drainage grid lines visible in aerials (0c89985d.png!) */
    for (let gu = -48; gu <= 48; gu += 12) {
      LMK.put(matDprArchGrey, box(fDpr, gu, 0, 9.85, 0.34, 0.03, 104), fid);
    }
    for (let gv = -48; gv <= 48; gv += 12) {
      LMK.put(matDprArchGrey, box(fDpr, 0, gv, 9.85, 102, 0.03, 0.34), fid);
    }
    for (const sd of [-1, 1]) {
      LMK.put(matDprWhite, box(fDpr, sd * 53.3, 0, 9.65, 1.35, 0.82, 110), fid);
      LMK.put(matDprWhite, box(fDpr, 0, sd * 54.3, 9.65, 108, 0.82, 1.35), fid);
      LMK.put(matRoofDark, box(fDpr, sd * 53.3, 0, 10.46, 1.42, 0.08, 110.2), fid);
      LMK.put(matRoofDark, box(fDpr, 0, sd * 54.3, 10.46, 108.2, 0.08, 1.42), fid);
    }
    /* 4 TAMAN ATAP BER-VOLUME MULTI-STRATA di keempat sudut podium (1:1 759d1536.jpg, 0c89985d.png & d15ed5c3.png!):
       Multi-compartment white concrete planters + crisp low organic groundcover foliage strips +
       40 REAL full-volume wind-swaying 3D rooftop trees, palms & tropical shrubs via ctx.state.EXTRA_TREES (yBase = 10.28 m, prot = 3)! */
    const ROOF_TREES = (ctx.state.EXTRA_TREES ||= []);
    const putRoofBedTuft = (uC, vC, rBase, matMain, matHi) => {
      const [wx, wz] = fDpr.P(uC, vC);
      LMK.put(matMain, new THREE.DodecahedronGeometry(rBase, 0).scale(1.35, 0.42, 1.15).translate(wx, 10.40 + rBase * 0.18, wz), fid);
      LMK.put(matHi,   new THREE.DodecahedronGeometry(rBase * 0.72, 0).scale(1.20, 0.48, 1.10).translate(wx + rBase * 0.42, 10.48 + rBase * 0.24, wz - rBase * 0.34), fid);
    };
    for (const [su, sv] of [[-35.5, -37.5], [35.5, -37.5], [-35.5, 37.5], [35.5, 37.5]]) {
      /* Raised white concrete twin-compartment planter frame with pale stone dividing walkway */
      LMK.put(matDprWhite, box(fDpr, su, sv, 9.75, 22.0, 0.52, 22.0), fid);
      LMK.put(matDprPaverG, box(fDpr, su, sv, 10.24, 20.6, 0.08, 2.2), fid);
      for (const cv of [-5.2, 5.2]) {
        LMK.put(matDprWhite, box(fDpr, su, sv + cv, 9.85, 20.2, 0.52, 8.8), fid);
        LMK.put(matHedgeDark, box(fDpr, su, sv + cv, 10.26, 19.0, 0.16, 7.6), fid);
        LMK.put(matGbkTurf,   box(fDpr, su, sv + cv, 10.34, 18.2, 0.10, 6.8), fid);
        /* Low clipped golden-chartreuse & deep-emerald ornamental border hedges (crisp rectilinear + organic tufts, ZERO round pillows!) */
        LMK.put(matChartreuseL, box(fDpr, su, sv + cv + (cv > 0 ? 2.6 : -2.6), 10.40, 15.8, 0.42, 1.35), fid);
        LMK.put(matHedgeDark,   box(fDpr, su, sv + cv + (cv > 0 ? -2.4 : 2.4), 10.40, 16.4, 0.52, 1.20), fid);
      }
      putRoofBedTuft(su - 5.2, sv - 5.2, 1.05, matHedgeDark, matChartreuseL);
      putRoofBedTuft(su + 0.8, sv - 4.8, 0.95, matHedgeGrn,  matChartreuseL);
      putRoofBedTuft(su + 5.6, sv - 5.4, 1.10, matHedgeDark, matHedgeGrn);
      putRoofBedTuft(su - 5.4, sv + 5.2, 1.02, matHedgeGrn,  matChartreuseL);
      putRoofBedTuft(su + 0.6, sv + 5.4, 0.92, matHedgeDark, matHedgeRed);
      putRoofBedTuft(su + 5.6, sv + 4.8, 1.08, matHedgeDark, matHedgeGrn);
      /* 10 REAL full-volume wind-swaying 3D rooftop trees, palms & multi-stem tropical shrubs per corner (40 total!) */
      const outU = su > 0 ? 1 : -1, outV = sv > 0 ? 1 : -1;
      for (const [du, dv, sp, sc] of [
        [ outU * 5.8,  outV * 5.6, 11, 0.52], // Ketapang Kencana tiered tree
        [ outU * 1.4,  outV * 5.8, 15, 1.05], // Lush multi-stem tropical understory
        [ outU * 6.2, -outV * 4.8,  3, 0.58], // Compact rooftop ornamental palm
        [-outU * 4.4,  outV * 5.6, 13, 0.44], // Golden-yellow tabebuya accent
        [ outU * 5.0,  outV * 0.4, 15, 0.96], // Mid-bed volumetric tropical crown
        [-outU * 5.0, -outV * 5.0, 15, 0.92], // Inner sub-bed volumetric foliage
        [-outU * 0.8,  outV * 4.6, 11, 0.42], // Secondary tiered tropical tree
        [ outU * 2.4, -outV * 5.4, 15, 0.88], // Secondary lush shrub-tree
        [ outU * 6.4,  outV * 2.8,  3, 0.48], // Paired smaller palm
        [-outU * 2.6, -outV * 5.6, 13, 0.38], // Chartreuse/yellow flowering accent
      ]) {
        const [tx, tz] = fDpr.P(su + du, sv + dv);
        ROOF_TREES.push([tx, tz, sp, sc, 0, 3, 10.28]);
      }
    }
    /* Ramp akses pejalan kaki kantilever beton putih & dek arang gelap di KEDUA sisi podium (flush to 9.65 m terrace!) */
    for (const sd of [-1, 1]) {
      const gRampW = new THREE.BoxGeometry(66, 1.35, 6.8);
      gRampW.rotateZ(-0.140); gRampW.rotateY(fDpr.ry);
      const [rxR, rzR] = fDpr.P(-10, sd * 57.6);
      gRampW.translate(rxR, 5.45, rzR);
      LMK.put(matDprWhite, gRampW, fid);
      const gRampD = new THREE.BoxGeometry(65.2, 0.16, 5.2);
      gRampD.rotateZ(-0.140); gRampD.rotateY(fDpr.ry);
      gRampD.translate(rxR, 6.16, rzR);
      LMK.put(matRoofDark, gRampD, fid);
      LMK.put(matDprWhite, box(fDpr, -47, sd * 57.6, -0.10, 14.5, 1.55, 7.6), fid);
      LMK.put(matRoofDark, box(fDpr, -47, sd * 57.6,  1.42, 13.0, 0.12, 6.0), fid);
      LMK.put(matDprWhite, box(fDpr,  25, sd * 57.6,  8.35, 10.5, 1.85, 7.4), fid);
      LMK.put(matRoofDark, box(fDpr,  25, sd * 57.6,  9.70,  9.4, 0.14, 5.8), fid);
    }

    /* 2) TANGGA SEREMONIAL UTAMA 3-FLIGHT BERTINGKAT + PORTE-COCHERE VIP TERBUKA (1:1 759d1536.jpg & 0c89985d.png!):
          High-contrast dark-slate outer treads (`matDprRoofConc`) framing the bright cream-travertine central marble runner! */
    LMK.put(matDprBronze, box(fDpr, 40.5, 0,  0.45, 5.0, 9.2, 22.0), fid);
    LMK.put(lbGlow,       box(fDpr, 46.5, 0,  8.15, 11.0, 0.12, 15.0), fid);
    for (const sd of [-1, 1]) {
      LMK.put(matDprWhite, box(fDpr, 54.2, sd * 8.4, -0.15, 2.2, 9.5, 1.6), fid);
      LMK.put(matDprWhite, box(fDpr, 45.2, sd * 8.4, -0.15, 2.0, 9.5, 1.6), fid);
    }
    LMK.put(matDprWhite,      box(fDpr, 48.5, 0, 8.35, 15.8, 1.28, 16.8), fid);
    LMK.put(matDprTravertine, box(fDpr, 48.5, 0, 9.60, 15.4, 0.14, 14.4), fid);
    for (const sd of [-1, 1]) {
      LMK.put(matDprWhite, box(fDpr, 48.5, sd * 8.0, 9.55, 16.0, 1.18, 0.85), fid);
    }
    /* Upper flight (Flight 1: u = 56..66.5 m) — true 1:1 Photo 1 & Photo 3 high-contrast 1/3 dark + 1/3 bright cream + 1/3 dark! */
    for (let s = 0; s < 8; s++) {
      const du = 56.4 + s * 1.28;
      const yTop = 9.50 - s * 0.43;
      LMK.put(matDprRoofConc,   box(fDpr, du, 0, yTop - 1.15, 1.38, 1.15, 18.0), fid);
      LMK.put(matDprTravertine, box(fDpr, du, 0, yTop - 0.08, 1.40, 0.14, 6.6), fid); // crisp 1/3 cream marble center runner
      LMK.put(matDprWhite,      box(fDpr, du + 0.62, 0, yTop + 0.03, 0.10, 0.04, 17.6), fid);
    }
    /* Crisp flat luminous white intermediate landing (u = 66.5..72.2 m — exact Photo 1 & Photo 3 horizontal white band!) */
    LMK.put(matDprWhite,      box(fDpr, 69.3, 0, 0.15, 6.0, 5.95, 22.8), fid);
    LMK.put(matDprTravertine, box(fDpr, 69.3, 0, 6.08, 5.8, 0.14, 21.4), fid);
    /* Lower broad ceremonial flight (Flight 2: u = 72.2..85.4 m — exact Photo 1 & Photo 3 wide sweeping steps!) */
    for (let s = 0; s < 11; s++) {
      const du = 72.6 + s * 1.18;
      const hSt = Math.max(0.45, 5.95 - s * 0.50);
      LMK.put(matDprRoofConc,   box(fDpr, du, 0, 0.34, 1.26, hSt, 22.6), fid);
      LMK.put(matDprTravertine, box(fDpr, du, 0, 0.34 + hSt - 0.10, 1.28, 0.15, 8.2), fid);
      LMK.put(matDprWhite,      box(fDpr, du + 0.56, 0, 0.34 + hSt + 0.03, 0.10, 0.04, 22.2), fid);
    }
    for (const sd of [-1, 1]) {
      /* Sleek continuous diagonal thick white balustrade cheek walls (Photo 1 & 3 — no clunky protruding boxy jogs!) */
      const gChUp = new THREE.BoxGeometry(12.2, 2.2, 1.10);
      gChUp.rotateZ(-0.335); gChUp.rotateY(fDpr.ry);
      const [ux1, uz1] = fDpr.P(61.4, sd * 9.35);
      gChUp.translate(ux1, 8.20, uz1);
      LMK.put(matDprWhite, gChUp, fid);
      LMK.put(matDprWhite, box(fDpr, 66.8, sd * 10.65, 0.30, 1.25, 6.95, 3.6), fid);
      LMK.put(matDprWhite, box(fDpr, 69.4, sd * 11.85, 0.30, 6.2,  6.95, 1.15), fid);
      const gChLo = new THREE.BoxGeometry(15.2, 2.35, 1.15);
      gChLo.rotateZ(-0.385); gChLo.rotateY(fDpr.ry);
      const [ux2, uz2] = fDpr.P(78.8, sd * 11.85);
      gChLo.translate(ux2, 3.75, uz2);
      LMK.put(matDprWhite, gChLo, fid);
      LMK.put(matDprWhite, box(fDpr, 85.8, sd * 11.95, 0.32, 2.0, 1.40, 1.40), fid);
      /* Compact lush green accent trees framing the foot of BOTH staircase cheek walls (Photo 1 & Photo 3!) */
      const [axF, azF] = fDpr.P(83.2, sd * 14.2);
      ROOF_TREES.push([axF, azF, 15, 0.95, 0.45, 2, 0.34]);
      /* White-striped VIP angled parking stalls strictly on clean asphalt apron beside porte-cochere (Photo 1 & 3!) */
      for (let pk = 0; pk < 6; pk++) {
        LMK.put(matDprWhite, box(fDpr, 58.0 + pk * 3.0, sd * 22.0, 0.365, 0.14, 0.025, 4.8), fid);
      }
      LMK.put(matDprWhite, box(fDpr, 65.5, sd * 24.4, 0.365, 18.2, 0.025, 0.14), fid);
    }
    /* 6 TOWERING 18–22 m ROYAL PALMS rising out of the right (NW) glass-facade courtyard above the podium roof (1:1 Photo 1, 2, 3!) */
    for (const [pu, pv, scP] of [
      [58.5, -19.5, 1.65], [64.0, -27.0, 1.72], [58.0, -34.0, 1.56],
      [66.5, -39.5, 1.68], [59.5, -45.5, 1.52], [72.0, -23.5, 1.48],
    ]) {
      const [px, pz] = fDpr.P(pu, pv);
      ROOF_TREES.push([px, pz, 3, scP, 0.55, 2, 0.32]);
    }
    /* Portal belakang SW menghadap Lapangan Upacara & Taman Parterre Kembar — strictly inside u=-48..-54.2 (ZERO rear road overlap!) */
    for (const sd of [-1, 1]) {
      const bV = [];
      const pTopI = toDprW(-48.0, sd * 7.2, 9.55), pTopO = toDprW(-48.0, sd * 12.0, 9.55);
      const pBotI = toDprW(-54.2, sd * 7.6, 0.34), pBotO = toDprW(-54.2, sd * 17.8, 0.34);
      const pGrI  = toDprW(-48.0, sd * 7.2, 0.30), pGrO  = toDprW(-48.0, sd * 12.0, 0.30);
      pushRoofQuadW(bV, pTopI, pTopO, pBotO, pBotI);
      pushTriW(bV, pTopI, pBotI, pGrI);
      pushTriW(bV, pTopO, pGrO, pBotO);
      LMK.put(matDprWhite, mkDprMesh(bV), fid);
      /* Clean framed lawn skirt strictly flush inside u=-48..-54.0 (zero asphalt Z-fighting!) */
      LMK.put(matDprWhite, box(fDpr, -51.0, sd * 13.0, 0.20, 6.2, 0.24, 10.5), fid);
      LMK.put(matGbkTurf,  box(fDpr, -51.0, sd * 13.0, 0.44, 5.4, 0.08,  9.6), fid);
    }
    /* Central sunlit white rear ceremonial staircase strictly inside u=-48..-54.5 */
    for (let s = 0; s < 10; s++) {
      const du = -48.3 - s * 0.62;
      const hSt = Math.max(0.42, 9.25 - s * 0.88);
      LMK.put(matDprTravertine, box(fDpr, du, 0, 0.28, 0.66, hSt, 12.2), fid);
    }

    /* 3) CANGKANG SAYAP GANDA EMERALD-JADE PARABOLIK SOEJOEDI ("GEDUNG KURA-KURA")
          TERBELAH PRESISI SEPANJANG POROS SW <-> NE (v = 0) + 2 BUSUR BETON ABU-ABU MENGHADAP TOL DALAM KOTA! */
    const nu = 30, nv = 24;
    const archVAt = (uN) => 1.35 + Math.pow(Math.abs(uN), 2.1) * 9.4;
    const shellY = (vN, uN) => {
      const arch = 1.0 - uN * uN * 0.64;
      const wing = 1.0 - Math.pow(Math.max(0, (vN - 0.08) / 0.92), 1.50) * 0.64;
      const tipLift = Math.pow(Math.abs(uN), 3.0) * 1.15 * (1.0 - vN * 0.55);
      const lift = 1.0 - Math.exp(-vN * 6.5) * 0.08;
      return 10.6 + 23.4 * arch * wing * lift + tipLift;
    };
    for (const side of [-1, 1]) {
      const pos = [], idx = [];
      for (let i = 0; i <= nv; i++) {
        const vN = i / nv;
        for (let j = 0; j <= nu; j++) {
          const uN = (j / nu) * 2 - 1;
          const vInner = archVAt(uN) + 0.6;
          const vOuter = 48.8 * Math.sqrt(Math.max(0.08, 1.0 - uN * uN * 0.62));
          const v = side * (vInner + vN * Math.max(2.0, vOuter - vInner));
          const u = uN * (45.0 * (1.0 - vN * 0.10));
          const [wx, wy, wz] = toDprW(u, v, shellY(vN, uN));
          pos.push(wx, wy, wz);
        }
      }
      const stride = nu + 1;
      for (let i = 0; i < nv; i++) {
        for (let j = 0; j < nu; j++) {
          const a = i * stride + j, b = (i + 1) * stride + j, c = b + 1, d = a + 1;
          /* Upward-facing FrontSide winding (normal.y > 0) so BOTH lit PBR specular AND FrontSide clay mode render opaque! */
          if (side < 0) idx.push(a, c, b, a, d, c);
          else          idx.push(a, b, c, a, c, d);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx); g.computeVertexNormals();
      LMK.put(matDprShell, (g.index ? g.toNonIndexed() : g), fid);

      /* Rusuk halus melengkung mengikuti kontur sayap tembaga-patina */
      for (let r = 1; r <= 7; r++) {
        const uN = -0.84 + ((r - 1) / 6) * 1.68;
        const pts = [];
        for (let i = 0; i <= 12; i++) {
          const vN = i / 12;
          const vInner = archVAt(uN) + 0.6;
          const vOuter = 48.8 * Math.sqrt(Math.max(0.08, 1.0 - uN * uN * 0.62));
          const v = side * (vInner + vN * Math.max(2.0, vOuter - vInner));
          const u = uN * (45.0 * (1.0 - vN * 0.10));
          pts.push(new THREE.Vector3(...toDprW(u, v, shellY(vN, uN) + 0.18)));
        }
        LMK.put(matDprRib, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, 0.18, 5), fid);
      }
      /* Warm golden-ochre / timber-ribbed acoustic auditorium drum under the hovering green shell wings (1:1 Photo 1 & 2!) */
      for (const endSgn of [-1, 1]) {
        const gPts = [], gIdx = [];
        const nG = 14;
        for (let i = 0; i <= nG; i++) {
          const vN = i / nG;
          const uN = endSgn * 0.88;
          const vInner = archVAt(uN) + 0.5;
          const vOuter = 43.2 * Math.sqrt(Math.max(0.14, 1.0 - uN * uN * 0.62));
          const v = side * (vInner + vN * Math.max(2.0, vOuter - vInner));
          const u = uN * (41.0 * (1.0 - vN * 0.10));
          const yT = shellY(vN, uN) - 0.55;
          const [wx, , wz] = toDprW(u, v, 0);
          gPts.push(wx, 9.7, wz, wx, yT, wz);
          /* Rhythmic dark-bronze architectural vertical ribs along the ochre acoustic drum (Photo 1 & 2!) */
          if (i > 0 && i < nG && i % 2 === 0) {
            LMK.put(matDprBronzeDark, box(fDpr, u + endSgn * 0.45, v, 9.75, 0.55, Math.max(1.5, yT - 9.9), 0.48), fid);
          }
        }
        for (let i = 0; i < nG; i++) {
          const a = i * 2, b = (i + 1) * 2;
          gIdx.push(a, b, b + 1, a, b + 1, a + 1, a, b + 1, b, a, a + 1, b + 1);
        }
        const gGl = new THREE.BufferGeometry();
        gGl.setAttribute('position', new THREE.Float32BufferAttribute(gPts, 3));
        gGl.setIndex(gIdx); gGl.computeVertexNormals();
        LMK.put(matDprDrumOchre, (gGl.index ? gGl.toNonIndexed() : gGl), fid);
      }
      /* Flanking side acoustic drum bays & cantilevered gallery soffit under the outer dome tips (Photo 1 & 2!) */
      LMK.put(matDprDrumOchre, box(fDpr, 0, side * 34.5, 9.75, 42.0, 7.6, 2.2), fid);
      LMK.put(matDprWhite,     box(fDpr, 0, side * 36.2, 13.6, 44.0, 0.65, 2.4), fid);
    }
    /* Deep recessed dark-glass monumental central upper foyer portal behind twin hourglass arches (Photo 1 & 2!) */
    LMK.put(matGbkGlass,      box(fDpr,  35.5, 0,  9.75, 2.8, 9.4, 22.0), fid);
    LMK.put(matGbkGlass,      box(fDpr, -35.5, 0,  9.75, 2.8, 9.4, 22.0), fid);
    LMK.put(lbGlow,           box(fDpr,  36.8, 0, 17.8,  1.6, 0.25, 18.0), fid);
    LMK.put(matDprBronzeDark, box(fDpr,  37.0, 0, 18.6,  2.6, 0.95, 22.8), fid);

    /* 4) DUA BUSUR BETON ABU-ABU SKULPTURAL (HOURGLASS SPINE ARCHES — 1:1 759d1536.jpg & 0c89985d.png!)
          Menyapu mulus dari kaki belakang SW (u=-52, v=±11.4, y=0.2) -> menyempit rapat di puncak tengah (u=0, v=±1.35, y=35.0)
          -> melebar memeluk Tangga Seremonial NE hingga menancap ke pedestal beton lantai dasar (u=+52, v=±11.4, y=0.2)! */
    for (const sd of [-1, 1]) {
      const archPts = [];
      for (let j = 0; j <= 24; j++) {
        const uN = (j / 24) * 2 - 1;
        const u = uN * 52.0;
        const v = sd * (1.35 + Math.pow(Math.abs(uN), 2.05) * 10.2);
        const y = Math.max(0.35, 35.0 - 34.4 * Math.pow(Math.abs(uN), 1.92));
        archPts.push(new THREE.Vector3(...toDprW(u, v, y)));
      }
      LMK.put(matDprArchGrey, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(archPts), 28, 1.52, 8), fid);
      /* Monumental ground buttress plinths anchoring each sweeping hourglass arch leg */
      LMK.put(matDprWhite, box(fDpr,  51.8, sd * 11.4, -0.15, 4.6, 3.2, 3.6), fid);
      LMK.put(matDprWhite, box(fDpr, -51.8, sd * 11.4, -0.15, 4.6, 3.2, 3.6), fid);
    }
    /* Skylight punggung kaca di celah sempit antara 2 busur beton utama */
    {
      const skPts = [];
      for (let j = 0; j <= 16; j++) {
        const uN = (j / 16) * 2 - 1;
        skPts.push(new THREE.Vector3(...toDprW(uN * 40.0, 0, 10.6 + 23.8 * (1.0 - uN * uN * 0.85))));
      }
      LMK.put(matCyanGlass, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(skPts), 16, 1.15, 6), fid);
    }

    /* 5) POROS PLAZA SEREMONIAL LENGKAP MENUJU JL. GATOT SUBROTO (u = +46 .. +432 m — ZERO Z-FIGHTING!)
          Uniform dark ceremonial asphalt covering front plaza & Nusantara III drop-off (top = 0.35 m > all OSM service ribbons!) */
    LMK.put(matDprPave, box(fDpr, 122, 0, -0.18, 152, 0.53, 118), fid);
    for (const sd of [-1, 1]) {
      LMK.put(matDprPave, box(fDpr, 305, sd * 24.5, -0.18, 250, 0.53, 22.8), fid);
      /* Crisp marble curb borders flanking twin ceremonial approach carriageways (top = 0.48 m) */
      LMK.put(matDprWhite, box(fDpr, 305, sd * 36.0, -0.10, 248, 0.58, 0.55), fid);
      LMK.put(matDprWhite, box(fDpr, 305, sd * 13.2, -0.10, 248, 0.58, 0.48), fid);
    }
    /* Compact granite arrival strip strictly tucked at foot of the grand staircase (u = 85..92, w = 26 m -> zero dashed-line clipping!) */
    LMK.put(matDprTravertine, box(fDpr, 88.2, 0, 0.355, 6.8, 0.06, 26.0), fid);
    /* Warm twin-globe heritage lamp posts flanking the entire ceremonial boulevard (u = 95..410)! */
    for (let lu = 95; lu <= 410; lu += 35) {
      for (const sd of [-1, 1]) {
        const [lx, lz] = fDpr.P(lu, sd * 38.2);
        LMK.put(matDprIron, cyl(lx, lz, 0.32, 5.2, 0.14, 0.08, 6), fid);
        LMK.put(lbGlow,     new THREE.SphereGeometry(0.32, 8, 6).translate(lx, 5.65, lz), fid);
      }
    }

    /* 5b) Taman Topiary Geometris Formal Depan Tangga Utama (EXACT OSM w367725573 — 1:1 ALEX PHOTO 1 & PHOTO 3!):
           White curb + deep crimson-red perimeter flower border + interlocking chartreuse/emerald meander-fret clipped
           boxwood hedges + crisp diagonal cream-stone X walkways meeting a central cream diamond plaza + dark-bronze
           standing monument statue on black granite pedestal facing the staircase + red-white safety cones along NW curb! */
    LMK.put(matDprWhite, box(fDpr, 133.0, -2.2, -0.14, 56.8, 0.68, 23.2), fid);
    LMK.put(matGbkTurf,  box(fDpr, 133.0, -2.2,  0.54, 54.4, 0.08, 20.8), fid);
    for (const sd of [-1, 1]) {
      /* Continuous deep crimson-red perimeter flower border (Photo 1 & 3!) */
      LMK.put(matHedgeRed,  box(fDpr, 133.0, -2.2 + sd * 9.6, 0.62, 53.2, 0.28, 1.05), fid);
      LMK.put(matHedgeRed,  box(fDpr, 133.0 + sd * 26.0, -2.2, 0.62, 1.05, 0.28, 20.0), fid);
      /* Interlocking chartreuse & dark-emerald geometric meander / fret clipped hedge frames (Photo 3 bottom-left!) */
      LMK.put(matHedgeDark,   box(fDpr, 133.0, -2.2 + sd * 8.2, 0.62, 50.0, 0.56, 1.15), fid);
      LMK.put(matChartreuseL, box(fDpr, 133.0 + sd * 14.5, -2.2, 0.62, 1.15, 0.52, 16.0), fid);
      for (const mu of [-20.5, -8.5, 8.5, 20.5]) {
        LMK.put(matChartreuseL, box(fDpr, 133.0 + mu, -2.2 + sd * 5.2, 0.62, 7.2, 0.46, 0.95), fid);
        LMK.put(matHedgeGrn,    box(fDpr, 133.0 + mu, -2.2 + sd * 2.4, 0.62, 4.6, 0.42, 0.90), fid);
      }
      /* Crisp diagonal cream-travertine X-paths staggered 10 mm so crossings NEVER Z-fight! */
      const fDiag = frame(...fDpr.P(133.0, -2.2), DPR_ANG + sd * 0.52);
      LMK.put(matDprTravertine, box(fDiag, 0, 0, 0.625 + (sd > 0 ? 0.012 : 0), 34.0, 0.06, 1.85), fid);
      /* Illuminated garden corner bollards */
      for (const bu of [106.5, 133.0, 159.5]) {
        const [bx, bz] = fDpr.P(bu, -2.2 + sd * 12.2);
        LMK.put(matDprIron, cyl(bx, bz, 0.34, 0.92, 0.11, 0.10, 6), fid);
        LMK.put(lbGlow,     cyl(bx, bz, 1.18, 0.18, 0.12, 0.12, 6), fid);
      }
    }
    /* Central cream diamond plaza + SW dark-bronze standing monument statue on black granite pedestal (exact Photo 1!) */
    const [gxC, gzC] = fDpr.P(133.0, -2.2);
    LMK.put(matDprTravertine, box(frame(gxC, gzC, DPR_ANG + Math.PI * 0.25), 0, 0, 0.65, 8.4, 0.08, 8.4), fid);
    LMK.put(matDprTravertine, box(fDpr, 118.5, -2.2, 0.64, 24.0, 0.07, 2.2), fid);
    const [sxSt, szSt] = fDpr.P(109.8, -2.2);
    LMK.put(matKanstinBlkS,   box(fDpr, 109.8, -2.2, 0.62, 3.2, 1.85, 3.2), fid);
    LMK.put(matDprBronzeDark, cyl(sxSt, szSt, 2.45, 2.45, 0.42, 0.34, 10), fid);
    LMK.put(matDprBronzeDark, new THREE.SphereGeometry(0.42, 10, 8).translate(sxSt, 5.15, szSt), fid);
    /* Red-and-white safety traffic cones lining NW edge of forecourt garden + right VIP angled parking stalls (Photo 1 & 3!) */
    for (let cu = 107; cu <= 159; cu += 3.8) {
      const [cxC, czC] = fDpr.P(cu, -14.8);
      LMK.put(matDprFlagR, cyl(cxC, czC, 0.35, 0.72, 0.24, 0.06, 6), fid);
      LMK.put(matDprWhite, cyl(cxC, czC, 0.64, 0.18, 0.16, 0.12, 6), fid);
    }
    for (let pu = 112; pu <= 154; pu += 3.2) {
      LMK.put(matDprWhite, box(fDpr, pu, -32.5, 0.365, 0.14, 0.025, 5.4), fid);
    }
    LMK.put(matDprWhite, box(fDpr, 133.0, -35.2, 0.365, 44.0, 0.025, 0.14), fid);

    /* 5c) KOLAM AIR MANCUR PERSEGI PANJANG ASLI OSM (w367725578, u = +176..+316 m — 1:1 step_24.png!)
           Wide DARK-GREY GRANITE coping (`matAndesite`) + deep emerald-teal reflecting water + white fluted planters! */
    const rPool = (REC?.a || []).find(a => a.id === 'w367725578');
    if (rPool && rPool.r && rPool.r[0]) {
      const poolRing = orient([pts2(rPool.r[0])])[0];
      LMK.put(matAndesite, hollowParapet(poolRing, -0.10, 0.88, 0.0, 1.75), fid);
      LMK.put(matDprShell, ext([safeInset(poolRing, 1.55)], 0.32, 0.56), fid);
      LMK.put(matPoolBlu,  ext([safeInset(poolRing, 1.55)], 0.62, 0.70), fid);
    } else {
      LMK.put(matAndesite, box(fDpr, 250, 0, -0.10, 130, 0.98, 24.4), fid);
      LMK.put(matDprShell, box(fDpr, 250, 0,  0.32, 126, 0.24, 20.8), fid);
      LMK.put(matPoolBlu,  box(fDpr, 250, 0,  0.62, 126, 0.08, 20.8), fid);
    }
    /* Row of scalloped classical white pedestal chalice planters flanking the reflecting pool (1:1 Photo 2 — ZERO spheres!) */
    for (let pu = 194; pu <= 310; pu += 12.8) {
      for (const sd of [-1, 1]) {
        const [pxP, pzP] = fDpr.P(pu, sd * 13.8);
        LMK.put(matDprWhite,    cyl(pxP, pzP, 0.30, 0.52, 0.48, 0.34, 10), fid);
        LMK.put(matDprWhite,    cyl(pxP, pzP, 0.80, 0.44, 0.42, 0.92, 12), fid);
        LMK.put(matHedgeDark,   new THREE.DodecahedronGeometry(0.68, 0).scale(1.18, 0.48, 1.18).translate(pxP, 1.32, pzP), fid);
        LMK.put(matChartreuseL, new THREE.DodecahedronGeometry(0.46, 0).scale(1.0,  0.65, 1.0 ).translate(pxP, 1.54, pzP), fid);
      }
    }
    /* Graceful arched translucent water-jet fountain spray arcs along the reflecting pool (Photo 2!) */
    for (let fu = 204; fu <= 306; fu += 14.5) {
      for (const sd of [-1, 1]) {
        const arcPts = [];
        for (let k = 0; k <= 8; k++) {
          const t = k / 8;
          arcPts.push(new THREE.Vector3(...toDprW(fu, sd * (8.2 - t * 6.8), 0.72 + Math.sin(t * Math.PI) * 3.2)));
        }
        LMK.put(matFoamWhite, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arcPts), 8, 0.08, 4), fid);
      }
    }
    for (const fu of [222, 244, 266, 288]) {
      const [jfx, jfz] = fDpr.P(fu, 0);
      (ctx.state.JAKSEL_FOUNTAINS ||= []).push([jfx, jfz, 5.4, 220, 0.26]);
    }

    /* 5d) MONUMEN "ELEMEN ESTETIK" (karya But Muchtar, 1977 — 1:1 PHOTO #1, #2, #4, #5!)
           Berdiri gagah DI DALAM ujung barat daya Kolam Air Mancur (u = +194 m, v = 0),
           menghadap DEAD NORTHEAST ke Jl. Gatot Subroto dengan latar Tangga Utama & Kubah Hijau!
           Siluet 3 bingkai perunggu gelap patinasi berlubang saling bertumpuk di atas plinth beton lebar! */
    {
      const [ex, ez] = fDpr.P(194.0, 0);
      const fEl = frame(ex, ez, DPR_ANG);
      /* Plinth beton berundak lebar muncul dari air kolam (lebar melintang v=11.6 m, tebal u=3.4 m, tinggi 2.7 m) */
      LMK.put(matAndesite,  box(fEl, 0, 0, 0.18, 3.8, 0.65, 12.2), fid);
      LMK.put(matDprArchGrey, box(fEl, 0, 0, 0.75, 3.2, 2.05, 11.4), fid);

      const addHollowBronzeFrame = (du, vCtr, yBot, yTop, wV, thick, depth) => {
        const hF = yTop - yBot;
        /* Kaki penyangga tirus dari plinth */
        LMK.put(matDprBronzeDark, box(fEl, du, vCtr, 2.75, depth * 0.9, yBot - 2.65, thick * 1.45), fid);
        /* Batang bawah, atas, kiri (-v), & kanan (+v) membentuk bingkai abstrak organik berongga! */
        LMK.put(matDprBronzeDark, box(fEl, du, vCtr, yBot, depth, thick, wV), fid);
        LMK.put(matDprBronzeDark, box(fEl, du, vCtr, yTop - thick, depth, thick * 1.15, wV + 0.35), fid);
        LMK.put(matDprBronzeDark, box(fEl, du, vCtr - (wV * 0.5 - thick * 0.5), yBot, depth, hF, thick), fid);
        LMK.put(matDprBronzeDark, box(fEl, du, vCtr + (wV * 0.5 - thick * 0.5), yBot, depth, hF, thick), fid);
      };
      /* 1) Bingkai Kiri Tinggi (sisi NW, -v) + 3 sirip tonjolan samping + menara ujung vertikal menjulang y=14.6 m (persis Photo #1 kiri!) */
      addHollowBronzeFrame(-0.55, -3.35, 5.4, 12.2, 4.7, 0.92, 0.95);
      LMK.put(matDprBronzeDark, box(fEl, -0.55, -3.55, 12.1, 0.95, 2.65, 0.95), fid); // puncak menjulang kiri!
      for (const yFin of [7.2, 9.2, 10.9]) {
        LMK.put(matDprBronzeDark, box(fEl, -0.55, -5.95, yFin, 0.85, 0.58, 1.35), fid); // 3 tonjolan horisontal ciri khas kiri Photo #1!
      }
      /* 2) Bingkai Kanan Melengkung (sisi SE, +v, persis Photo #1 kanan!) */
      addHollowBronzeFrame(-0.55, +3.25, 5.3, 11.8, 4.6, 0.90, 0.95);
      LMK.put(matDprBronzeDark, box(fEl, -0.55, +5.45, 9.4, 0.85, 0.58, 1.10), fid);
      /* 3) Bingkai Tengah-Depan Bertumpuk (offset +u = +1.05 m ke arah Tol, kaki tengah tirus — persis Photo #1 tengah!) */
      addHollowBronzeFrame(+1.05, -0.10, 4.7, 10.5, 5.1, 0.92, 0.95);
      LMK.put(matDprBronzeDark, box(fEl, +0.25, -0.10, 7.6, 1.9, 0.72, 4.2), fid); // palang penghubung spasial 3D antar-bingkai!
      /* Warm architectural uplight fixtures mounted on the dark granite plinth lighting Elemen Estetik at night */
      for (const sv of [-4.2, 0, 4.2]) {
        LMK.put(lbGlow, box(fEl, 1.3, sv, 2.82, 0.42, 0.16, 0.62), fid);
        LMK.put(lbGlow, box(fEl, -1.3, sv, 2.82, 0.42, 0.16, 0.62), fid);
      }
    }

    /* 5e) Taman Rumput Median Depan antara Kolam Air Mancur & Gerbang Utama (EXACT OSM w367725580, u = +330..+428 m — VERIFIED 577dfee8.jpg & daac4435.png!):
           Clean manicured emerald ceremonial lawn (ZERO fake red/yellow bullseye oval!) + authentic circular dark-stone
           planter ring at SW tip + rhythmic white planter pots along BOTH driveway edges + crisp white lane dashes! */
    LMK.put(matDprWhite, box(fDpr, 379, 0, -0.14, 98.0, 0.64, 25.0), fid);
    LMK.put(matDprLawn,  box(fDpr, 379, 0,  0.50, 95.6, 0.08, 22.6), fid);
    {
      /* Small dark-stone circular planter/fountain ring at SW tip of lawn (577dfee8.jpg!) */
      const [cxS, czS] = fDpr.P(341.5, 0);
      LMK.put(matAndesite,  cyl(cxS, czS, 0.54, 0.36, 2.8, 2.9, 20), fid);
      LMK.put(matHedgeDark, cyl(cxS, czS, 0.78, 0.24, 2.2, 2.0, 18), fid);
      LMK.put(matPoolBlu,   cyl(cxS, czS, 0.96, 0.08, 1.2, 1.2, 16), fid);
      /* Rhythmic circular white planter pots with lush trimmed shrubs lining BOTH driveway edges (577dfee8.jpg & daac4435.png!) */
      for (let pu = 336; pu <= 422; pu += 7.8) {
        for (const sd of [-1, 1]) {
          const [px, pz] = fDpr.P(pu, sd * 11.7);
          LMK.put(matDprWhite, cyl(px, pz, 0.52, 0.68, 0.48, 0.62, 10), fid);
          LMK.put(matHedgeGrn, new THREE.IcosahedronGeometry(0.62, 1).scale(1.05, 0.74, 1.05).translate(px, 1.28, pz), fid);
        }
      }
      /* Crisp white dashed lane markings along BOTH twin approach carriageways (577dfee8.jpg!) */
      for (let du = 190; du <= 422; du += 12.0) {
        for (const sd of [-1, 1]) {
          LMK.put(matWhiteClean, box(fDpr, du, sd * 21.0, 0.36, 4.8, 0.025, 0.16), fid);
          LMK.put(matWhiteClean, box(fDpr, du, sd * 28.0, 0.36, 4.8, 0.025, 0.16), fid);
        }
      }
    }

    /* 5f) Tiang Bendera Seremonial: 2 Tiang Merah Putih utama di kanan tangga (Photo #1) + 16 tiang bendera berderet di tepi SE bulevar (Photo #4!) */
    for (let k = 0; k < 2; k++) {
      const [fx, fz] = fDpr.P(74.0, 19.5 + k * 4.2);
      LMK.put(matDprWhite, cyl(fx, fz, 0.14, 16.5, 0.12, 0.05, 8), fid);
      /* Bendera Sang Saka Merah Putih (tiang 1) & Bendera Parlemen Putih (tiang 2) — Photo #1! */
      const fFlg = frame(fx, fz, DPR_ANG + 0.55);
      LMK.put(k === 0 ? matDprFlagR : matDprWhite, box(fFlg, 1.65, 0, 14.8, 3.2, 1.05, 0.08), fid);
      LMK.put(matDprWhite, box(fFlg, 1.65, 0, 13.75, 3.2, 1.05, 0.08), fid);
    }
    for (let fu = 152; fu <= 392; fu += 16) {
      const [fx, fz] = fDpr.P(fu, 36.5);
      LMK.put(matDprWhite, cyl(fx, fz, 0.14, 13.5, 0.09, 0.04, 6), fid);
    }
  });

  /* 1B) GEDUNG NUSANTARA IV / GEDUNG PUSTAKALOKA (w367725586 — 1:1 PHOTO #4 & PHOTO #5!)
         Monolit batu travertin krem melayang di atas pilotis gelap + atap pelana melengkung
         + HURUF TIMBUL RAKSASA "MAJELIS PERMUSYAWARATAN RAKYAT · DEWAN PERWAKILAN RAKYAT · DEWAN PERWAKILAN DAERAH"
           menghadap DEAD NORTHEAST ke Jl. Gatot Subroto & Tol Dalam Kota
         + RELIEF MURAL MERAH TERAKOTA di dinding sisi SE menghadap Kolam Air Mancur! */
  addDet('w367725586', ({ fid, ring }) => {
    /* Lantai dasar pilotis reses gelap agar kotak travertin atas tampak melayang (persis Photo #5!) */
    LMK.put(matAndesite,      ext([safeInset(ring, 0.2)], -0.15, 0.45), fid);
    LMK.put(matDprBronze,     ext([safeInset(ring, 3.6)], 0.45, 3.85), fid);
    /* Monolit travertin krem utama y=3.85..13.85 m */
    LMK.put(matDprTravertine, ext([safeInset(ring, 0.12)], 3.85, 13.85), fid);
    LMK.put(matRoofDark,      ext([safeInset(ring, 1.10)], 13.60, 14.05), fid);
    /* Atap pelana lengkung cekung gelap + rangkaian PLTS Atap DPR RI (1:1 Photo #4 & Google Earth top-right!) */
    {
      const fN4 = frame(-2909.3, 2784.3, DPR_ANG);
      const nSeg = 14;
      for (let i = 0; i < nSeg; i++) {
        const uA = -1 + (2 * i) / nSeg, uB = -1 + (2 * (i + 1)) / nSeg, uM = (uA + uB) * 0.5;
        const ySaddle = 14.35 + 2.85 * (uM * uM);
        LMK.put(matRoofDark, box(fN4, uM * 30.5, 0, ySaddle, 5.2, 0.48, 44.0), fid);
        if (i >= 1 && i <= nSeg - 2) {
          for (const vBank of [-11.0, +11.0]) {
            LMK.put(matDprSolarPv, box(fN4, uM * 30.5, vBank, ySaddle + 0.52, 3.6, 0.10, 17.5), fid);
            LMK.put(matGbkMetal,   box(fN4, uM * 30.5, vBank, ySaddle + 0.44, 3.8, 0.08, 17.8), fid);
          }
        }
      }
      LMK.put(matDprShell, hollowParapet(ring, 13.7, 14.45, 0.0, 2.2), fid);
    }
    /* PAPAN HURUF TIMBUL RESMI DI FASAD NORTHEAST ([-2893.5,2736] -> [-2859,2777.5], menghadap DEAD NORTHEAST ke Tol Dalam Kota!) */
    {
      const pNW = [-2893.5, 2736.0], pSE = [-2859.0, 2777.5];
      const mx = (pNW[0] + pSE[0]) * 0.5, mz = (pNW[1] + pSE[1]) * 0.5;
      const wWall = Math.hypot(pSE[0] - pNW[0], pSE[1] - pNW[1]);
      const aWall = Math.atan2(pSE[1] - pNW[1], pSE[0] - pNW[0]);
      const fNE = frame(mx, mz, aWall);
      const matMprDprLetters = mkArchSign(1536, 384, 'dprArchSign_shared', (c, w, h) => {
        /* Tekstur batu travertin hangat + sambungan blok batu halus */
        c.fillStyle = '#ddd0b8'; c.fillRect(0, 0, w, h);
        c.strokeStyle = 'rgba(130,115,92,0.22)'; c.lineWidth = 2;
        for (let y = 48; y < h; y += 48) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
        for (let x = 96; x < w; x += 96) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
        /* Huruf timbul arsitektural gelap dengan bayangan kedalaman 3D (persis Photo #4 & #5!) */
        c.textAlign = 'center'; c.textBaseline = 'middle';
        const lines = [
          { txt: 'MAJELIS PERMUSYAWARATAN RAKYAT', y: h * 0.25, sz: 62 },
          { txt: 'DEWAN PERWAKILAN RAKYAT',        y: h * 0.53, sz: 62 },
          { txt: 'DEWAN PERWAKILAN DAERAH',        y: h * 0.80, sz: 58 },
        ];
        for (const ln of lines) {
          c.font = `900 ${ln.sz}px "Helvetica Neue", Arial, sans-serif`;
          c.fillStyle = 'rgba(30,26,22,0.52)';
          c.fillText(ln.txt, w * 0.5 + 5, ln.y + 6, w * 0.92);
          c.fillStyle = '#4e483f';
          c.fillText(ln.txt, w * 0.5, ln.y, w * 0.92);
        }
      }, 'vec3(1.0, 0.95, 0.84)', 1.25);
      matMprDprLetters.side = THREE.FrontSide;
      putArchSign(matMprDprLetters, wWall - 2.6, 8.8, fNE, 0, -0.26, 8.95, Math.PI);
    }
    /* RELIEF MURAL MERAH TERAKOTA IKONIK DI DINDING SISI SE (menghadap Kolam Air Mancur — Photo #4 & #5 kiri!) */
    {
      const pNE = [-2859.0, 2777.5], pSW = [-2920.0, 2828.0];
      const mx = (pNE[0] + pSW[0]) * 0.5, mz = (pNE[1] + pSW[1]) * 0.5;
      const aSE = Math.atan2(pSW[1] - pNE[1], pSW[0] - pNE[0]);
      const fSE = frame(mx, mz, aSE);
      /* Komposisi relief 3D terakota-merah menonjol 0.45 m di ujung NE dinding SE (du = -32..-10 m) */
      LMK.put(matDprMuralRed, box(fSE, -21.5, -0.35, 5.2, 20.5, 6.8, 0.55), fid);
      for (let m = 0; m < 8; m++) {
        const duM = -30.0 + m * 2.4;
        const hM = 4.2 + ((m * 3) % 4) * 0.85;
        LMK.put(matDprMuralRed, box(fSE, duM, -0.62, 5.0 + (m % 2) * 0.6, 1.35, hM, 0.48), fid);
      }
      LMK.put(matDprTravertine, box(fSE, -21.5, -0.45, 7.6, 16.5, 1.1, 0.32), fid);
    }
  });

  /* =========================================================================
     DPR/MPR/DPD ARCHITECTURAL HELPERS (100% LOCKED TO SOEJOEDI MASTERPLAN AXIS `fDpr`!)
     Eliminates EVERY generic box penthouse, crooked OBB angle, and flat black tar slab!
     ========================================================================= */
  const addDprFacadeFins = (ring, y0, y1, fid, step = 4.6) => {
    for (const e of edges(ring, 8.0)) {
      const nF = Math.max(2, Math.floor(e.l / step));
      for (let k = 1; k < nF; k++) {
        LMK.put(matDprWhite, box(e.fr, (k / nF) * e.l, -0.45, y0, 0.36, y1 - y0, 0.85), fid);
      }
    }
  };

  /* Real PLTS Atap DPR RI Rooftop Solar PV Panel Arrays (1:1 Google Maps z20: crisp silver-framed PV strings + walkways!) */
  const addDprSolarGrid = (u0, u1, v0, v1, y0, fid, { alongU = true, pitch = 3.2, panelW = 2.0, aisle = 2.6, ring = null } = {}) => {
    const uM = (u0 + u1) * 0.5, vM = (v0 + v1) * 0.5, L = u1 - u0, W = v1 - v0;
    if (L < 5 || W < 5) return;
    const inner = ring ? safeInset(ring, 1.2) : null;
    const okStrip = (uc, vc, du, dv) => {
      if (!inner) return true;
      for (const [su, sv] of [[uc, vc], [uc - du, vc - dv], [uc + du, vc + dv]]) {
        const [wx, wz] = fDpr.P(su, sv);
        if (!inRing(wx, wz, inner)) return false;
      }
      return true;
    };
    if (!inner) LMK.put(matDprRoofConc, box(fDpr, uM, vM, y0, L, 0.14, W), fid);
    if (alongU) {
      const nBlk = L > 68 ? 3 : (L > 32 ? 2 : 1);
      const span = (L - 2.4 - (nBlk - 1) * aisle) / nBlk;
      const segs = Array.from({ length: nBlk }, (_, i) => [u0 + 1.2 + i * (span + aisle), u0 + 1.2 + i * (span + aisle) + span]);
      for (const [su0, su1] of segs) {
        const sL = su1 - su0, sM = (su0 + su1) * 0.5;
        let row = 0;
        for (let v = v0 + 2.0; v <= v1 - 2.0; v += pitch) {
          row++;
          if (W > 26 && row % 6 === 0) continue; // Clear concrete maintenance walkway aisle every 6 rows!
          if (!okStrip(sM, v, sL * 0.48, 0)) continue;
          LMK.put(matSencyAcp,   box(fDpr, sM, v, y0 + 0.14, sL, 0.08, panelW + 0.24), fid);
          LMK.put(matDprSolarPv, box(fDpr, sM, v, y0 + 0.22, sL - 0.28, 0.08, panelW - 0.06), fid);
        }
      }
    } else {
      const nBlk = W > 68 ? 3 : (W > 32 ? 2 : 1);
      const span = (W - 2.4 - (nBlk - 1) * aisle) / nBlk;
      const segs = Array.from({ length: nBlk }, (_, i) => [v0 + 1.2 + i * (span + aisle), v0 + 1.2 + i * (span + aisle) + span]);
      for (const [sv0, sv1] of segs) {
        const sW = sv1 - sv0, sM = (sv0 + sv1) * 0.5;
        let row = 0;
        for (let u = u0 + 2.0; u <= u1 - 2.0; u += pitch) {
          row++;
          if (L > 26 && row % 6 === 0) continue;
          if (!okStrip(u, sM, 0, sW * 0.48)) continue;
          LMK.put(matSencyAcp,   box(fDpr, u, sM, y0 + 0.14, panelW + 0.24, 0.08, sW), fid);
          LMK.put(matDprSolarPv, box(fDpr, u, sM, y0 + 0.22, panelW - 0.06, 0.08, sW - 0.28), fid);
        }
      }
    }
  };

  /* True Dual-Slope Standing-Seam Pitched Gable Roof in fDpr Coordinates (outward normals mathematically guaranteed!) */
  const addDprGableRoof = (u0, u1, v0, v1, yEave, ridgeH, ridgeAlongU, roofMat, ribMat, fid, { ribStep = 4.6 } = {}) => {
    const uM = (u0 + u1) * 0.5, vM = (v0 + v1) * 0.5, yTop = yEave + ridgeH;
    const roofV = [], endV = [];
    if (ridgeAlongU) {
      const a0 = toDprW(u0, v0, yEave), a1 = toDprW(u1, v0, yEave);
      const b0 = toDprW(u0, v1, yEave), b1 = toDprW(u1, v1, yEave);
      const r0 = toDprW(u0, vM, yTop),  r1 = toDprW(u1, vM, yTop);
      pushRoofQuadW(roofV, a0, a1, r1, r0);
      pushRoofQuadW(roofV, r0, r1, b1, b0);
      pushTriW(endV, a0, b0, r0); // -u outward
      pushTriW(endV, a1, r1, b1); // +u outward
      LMK.put(roofMat, mkDprMesh(roofV), fid);
      LMK.put(matDprWhite, mkDprMesh(endV), fid);
      LMK.put(ribMat, box(fDpr, uM, vM, yTop - 0.08, u1 - u0 + 0.4, 0.26, 0.55), fid);
      for (let u = u0 + 1.5; u <= u1 - 1.5; u += ribStep) {
        const pL = new THREE.Vector3(...toDprW(u, v0, yEave + 0.10));
        const pM = new THREE.Vector3(...toDprW(u, vM, yTop + 0.12));
        const pR = new THREE.Vector3(...toDprW(u, v1, yEave + 0.10));
        LMK.put(ribMat, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([pL, pM, pR]), 4, 0.11, 4), fid);
      }
    } else {
      const a0 = toDprW(u0, v0, yEave), a1 = toDprW(u0, v1, yEave);
      const b0 = toDprW(u1, v0, yEave), b1 = toDprW(u1, v1, yEave);
      const r0 = toDprW(uM, v0, yTop),  r1 = toDprW(uM, v1, yTop);
      pushRoofQuadW(roofV, a0, r0, r1, a1);
      pushRoofQuadW(roofV, r0, b0, b1, r1);
      pushTriW(endV, a0, r0, b0); // -v outward
      pushTriW(endV, a1, b1, r1); // +v outward
      LMK.put(roofMat, mkDprMesh(roofV), fid);
      LMK.put(matDprWhite, mkDprMesh(endV), fid);
      LMK.put(ribMat, box(fDpr, uM, vM, yTop - 0.08, 0.55, 0.26, v1 - v0 + 0.4), fid);
      for (let v = v0 + 1.5; v <= v1 - 1.5; v += ribStep) {
        const pL = new THREE.Vector3(...toDprW(u0, v, yEave + 0.10));
        const pM = new THREE.Vector3(...toDprW(uM, v, yTop + 0.12));
        const pR = new THREE.Vector3(...toDprW(u1, v, yEave + 0.10));
        LMK.put(ribMat, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([pL, pM, pR]), 4, 0.11, 4), fid);
      }
    }
  };

  /* True Sloped Single-Pitch Standing-Seam Roof with sealed vertical gable ends + back fascia (Gedung Nusantara III!) */
  const addDprSlopeShed = (u0, u1, v0, v1, yV0, yV1, roofMat, ribMat, fid, { ribStep = 4.5, yBase = Math.min(yV0, yV1) - 0.35 } = {}) => {
    const a0 = toDprW(u0, v0, yV0), a1 = toDprW(u1, v0, yV0);
    const b0 = toDprW(u0, v1, yV1), b1 = toDprW(u1, v1, yV1);
    const k0 = toDprW(u0, v0, yBase), k1 = toDprW(u1, v0, yBase);
    const l0 = toDprW(u0, v1, yBase), l1 = toDprW(u1, v1, yBase);
    const rv = [], ev = [];
    pushRoofQuadW(rv, a0, a1, b1, b0);
    /* Sealed side cheek walls (-u and +u) + sealed high-side back wall (-v) */
    pushTriW(ev, k0, l0, b0); pushTriW(ev, k0, b0, a0); // -u outward
    pushTriW(ev, k1, a1, b1); pushTriW(ev, k1, b1, l1); // +u outward
    pushTriW(ev, k0, a0, a1); pushTriW(ev, k0, a1, k1); // -v outward
    LMK.put(roofMat, mkDprMesh(rv), fid);
    LMK.put(matDprWhite, mkDprMesh(ev), fid);
    for (let u = u0 + 1.8; u <= u1 - 1.8; u += ribStep) {
      const p0 = new THREE.Vector3(...toDprW(u, v0, yV0 + 0.18));
      const p1 = new THREE.Vector3(...toDprW(u, v1, yV1 + 0.18));
      LMK.put(ribMat, new THREE.TubeGeometry(new THREE.LineCurve3(p0, p1), 2, 0.14, 4), fid);
    }
  };

  /* GEDUNG DPD RI Iconic Elongated Faceted Octagonal Silver-Zinc Dome Roof + Matching 8-Sided Clerestory Drum! */
  const addDpdOctagonalDome = (u0, u1, v0, v1, yBase, drumH, domeH, fid) => {
    const uM = (u0 + u1) * 0.5, vM = (v0 + v1) * 0.5;
    const hU = (u1 - u0) * 0.5, hV = (v1 - v0) * 0.5;
    const chU = hU * 0.34, chV = hV * 0.28;
    const yEave = yBase + drumH, yPeak = yEave + domeH;
    const rV = hV * 0.42; // elongated central ridge spine along v!
    const mkOctRing = (ins = 0) => {
      const iu = hU - ins, iv = hV - ins;
      const icu = chU * (iu / hU), icv = chV * (iv / hV);
      return [
        fDpr.P(uM - iu + icu, vM - iv),
        fDpr.P(uM + iu - icu, vM - iv),
        fDpr.P(uM + iu,       vM - iv + icv),
        fDpr.P(uM + iu,       vM + iv - icv),
        fDpr.P(uM + iu - icu, vM + iv),
        fDpr.P(uM - iu + icu, vM + iv),
        fDpr.P(uM - iu,       vM + iv - icv),
        fDpr.P(uM - iu,       vM - iv + icv),
      ];
    };
    /* Matching 8-sided chamfered octagonal clerestory drum & crisp white eave ring (ZERO square corners poking out!) */
    const octDrum = orient([mkOctRing(1.6)])[0];
    const octCorn = orient([mkOctRing(0.15)])[0];
    LMK.put(matDprBronze, ext([octDrum], yBase, yEave - 0.35), fid);
    LMK.put(matDprWhite,  ext([octCorn], yEave - 0.65, yEave + 0.08), fid);

    const eave2d = mkOctRing(0.0);
    const eave = eave2d.map(([wx, wz]) => [wx, yEave + 0.06, wz]);
    const pN = toDprW(uM, vM - rV, yPeak);
    const pS = toDprW(uM, vM + rV, yPeak);
    const domeV = [];
    pushRoofTriW(domeV, eave[0], eave[1], pN);
    pushRoofTriW(domeV, eave[1], eave[2], pN);
    pushRoofTriW(domeV, eave[7], eave[0], pN);
    pushRoofQuadW(domeV, eave[2], eave[3], pS, pN);
    pushRoofQuadW(domeV, eave[6], eave[7], pN, pS);
    pushRoofTriW(domeV, eave[3], eave[4], pS);
    pushRoofTriW(domeV, eave[4], eave[5], pS);
    pushRoofTriW(domeV, eave[5], eave[6], pS);
    LMK.put(matDprZincRoof, mkDprMesh(domeV), fid);

    /* Crisp raised silver-steel standing-seam hip fold ribs + intermediate longitudinal ribs & central crest spine */
    const ribPairs = [
      [eave[0], pN], [eave[1], pN], [eave[2], pN], [eave[7], pN],
      [eave[3], pS], [eave[4], pS], [eave[5], pS], [eave[6], pS],
      [pN, pS],
    ];
    for (const [pa, pb] of ribPairs) {
      LMK.put(matSencyAcp, new THREE.TubeGeometry(new THREE.LineCurve3(
        new THREE.Vector3(pa[0], pa[1] + 0.16, pa[2]),
        new THREE.Vector3(pb[0], pb[1] + 0.16, pb[2])
      ), 3, 0.24, 5), fid);
    }
    /* Perimeter dark eaves gutter collar */
    for (let i = 0; i < 8; i++) {
      const pa = eave[i], pb = eave[(i + 1) % 8];
      LMK.put(matRoofDark, new THREE.TubeGeometry(new THREE.LineCurve3(
        new THREE.Vector3(pa[0], pa[1], pa[2]),
        new THREE.Vector3(pb[0], pb[1], pb[2])
      ), 2, 0.28, 4), fid);
    }
  };

  /* True 4-Slope Standing-Seam Hipped Roof in fDpr Coordinates (Nusantara I double-tiered sage-green halls!) */
  const addDprHipRoof = (u0, u1, v0, v1, yEave, ridgeH, roofMat, ribMat, fid, { ribStep = 4.6 } = {}) => {
    const L = u1 - u0, W = v1 - v0, yTop = yEave + ridgeH;
    const uM = (u0 + u1) * 0.5, vM = (v0 + v1) * 0.5;
    const inset = Math.min(L, W) * 0.44;
    const a0 = toDprW(u0, v0, yEave), a1 = toDprW(u1, v0, yEave);
    const b1 = toDprW(u1, v1, yEave), b0 = toDprW(u0, v1, yEave);
    const rv = [];
    if (L >= W) {
      const r0 = toDprW(u0 + inset, vM, yTop), r1 = toDprW(u1 - inset, vM, yTop);
      pushRoofQuadW(rv, a0, a1, r1, r0);
      pushRoofQuadW(rv, r0, r1, b1, b0);
      pushRoofTriW(rv, b0, a0, r0);
      pushRoofTriW(rv, a1, b1, r1);
      LMK.put(roofMat, mkDprMesh(rv), fid);
      LMK.put(ribMat, box(fDpr, uM, vM, yTop - 0.06, Math.max(1.0, L - inset * 2 + 0.35), 0.24, 0.46), fid);
      for (const [pa, pb] of [[a0, r0], [b0, r0], [a1, r1], [b1, r1]]) {
        LMK.put(ribMat, new THREE.TubeGeometry(new THREE.LineCurve3(
          new THREE.Vector3(pa[0], pa[1] + 0.12, pa[2]),
          new THREE.Vector3(pb[0], pb[1] + 0.12, pb[2])
        ), 2, 0.14, 4), fid);
      }
      for (let u = u0 + inset; u <= u1 - inset; u += ribStep) {
        const pL = new THREE.Vector3(...toDprW(u, v0, yEave + 0.08));
        const pM = new THREE.Vector3(...toDprW(u, vM, yTop + 0.10));
        const pR = new THREE.Vector3(...toDprW(u, v1, yEave + 0.08));
        LMK.put(ribMat, new THREE.TubeGeometry(new THREE.LineCurve3(pL, pM), 2, 0.09, 4), fid);
        LMK.put(ribMat, new THREE.TubeGeometry(new THREE.LineCurve3(pM, pR), 2, 0.09, 4), fid);
      }
    } else {
      const r0 = toDprW(uM, v0 + inset, yTop), r1 = toDprW(uM, v1 - inset, yTop);
      pushRoofQuadW(rv, a0, r0, r1, b0);
      pushRoofQuadW(rv, r0, a1, b1, r1);
      pushRoofTriW(rv, a0, a1, r0);
      pushRoofTriW(rv, b1, b0, r1);
      LMK.put(roofMat, mkDprMesh(rv), fid);
      LMK.put(ribMat, box(fDpr, uM, vM, yTop - 0.06, 0.46, 0.24, Math.max(1.0, W - inset * 2 + 0.35)), fid);
    }
  };

  /* 1C) GEDUNG NUSANTARA I DPR RI (w367725587 — 1:1 TO GOOGLE MAPS SAT z20 & REAL ARCHITECTURAL PHOTOS!)
         100% locked to Soejoedi `fDpr` axis (kills legacy 16.4-deg crooked PCA obbOf tower + empty black podium + fake helipad!):
         - Monumental warm-travertine podium base with deeply recessed ground-floor pilotis colonnade & 2-tier cornice
         - SE double-tiered sage-green standing-seam hipped auditorium hall roofs + SE main porte-cochere + 3D NUSANTARA I
         - NW corrugated silver-zinc podium wing roof & light-grey concrete service decks
         - Iconic 23-story 4-Wing Cruciform Split-Core Tower (warm travertine bands, deep teal-green vertical center glass slots
           on ALL 4 sides, 4 recessed rooftop chiller/mechanical wells, raised sage-green core penthouse & twin aviation masts)
         - 3 Real Connectors (Center-North sage-green pitched bridge, South travertine bridge, NW Jl. DPR/MPR pedestrian skybridge)
         - Lush Nusantara I–II courtyard garden + SW palm park lawn, red-brick walkways & SW official parking apron! */
  addDet('w367725587', ({ fid, ring }) => {
    const Hpod = 10.6;
    /* A) Monumental Warm-Travertine Stone Podium Base with shaded recessed colonnade arcade */
    LMK.put(matAndesite,      ext([safeInset(ring, 0.05)], -0.15, 0.85), fid);
    LMK.put(matDprBronze,     ext([safeInset(ring, 2.15)], 0.85, Hpod - 0.9), fid);
    LMK.put(matDprTravertine, ext([safeInset(ring, 0.14)], 4.95, 6.25), fid);
    LMK.put(matDprTravertine, ext([safeInset(ring, 0.10)], Hpod - 1.35, Hpod), fid);
    for (const e of edges(ring, 7.5)) {
      const nCol = Math.max(2, Math.floor(e.l / 5.6));
      for (let k = 0; k <= nCol; k++) {
        const s = (k / nCol) * e.l;
        LMK.put(matDprTravertine, box(e.fr, s, -0.58, 0.80, 0.82, 4.30, 0.92), fid);
        LMK.put(matDprTravertine, box(e.fr, s, -0.42, 6.15, 0.42, 3.25, 0.72), fid);
      }
    }
    const ryPod = putCleanRoof(ring, Hpod, matDprTravertine, matDprRoofConc, fid, 0.95, 1.30, 0.0);

    /* B) SE Double-Tiered Sage-Green Standing-Seam Hipped Hall Roofs (step_6_shot_3.png 1:1!) */
    /* Rear Higher Hipped Hall (u: -146.5..-86.5, v: -111.5..-88.5) */
    LMK.put(matDprTravertine, box(fDpr, -116.5, -100.0, ryPod, 60.4, 1.65, 23.2), fid);
    LMK.put(matDprBronze,     box(fDpr, -116.5, -100.0, ryPod + 0.35, 59.2, 1.05, 22.4), fid);
    addDprHipRoof(-146.8, -86.2, -111.8, -88.2, ryPod + 1.65, 5.8, matDprN3Copper, matDprRib, fid, { ribStep: 4.5 });
    /* Front Lower Stepped Hipped Hall (u: -143.5..-88.5, v: -88.2..-71.2) */
    LMK.put(matDprTravertine, box(fDpr, -116.0, -79.7, ryPod, 55.2, 0.95, 17.0), fid);
    addDprHipRoof(-143.8, -88.2, -88.4, -71.0, ryPod + 0.95, 3.8, matDprN3Copper, matDprRib, fid, { ribStep: 4.5 });

    /* SE Ceremonial Main Lobby Porte-Cochere (OSM protrusion u: -122..-107.6, v: -70.5..-63.6, step_14_shot_1.png!) */
    LMK.put(matSencyShedGrn,  box(fDpr, -114.8, -67.1, ryPod + 0.06, 13.0, 0.14, 5.8), fid);
    LMK.put(matDprTravertine, box(fDpr, -114.8, -64.4,  4.95, 14.6, 0.68, 3.2), fid);
    LMK.put(lbGlow,           box(fDpr, -114.8, -64.4,  4.86, 11.8, 0.08, 2.0), fid);
    for (const duP of [-121.0, -116.8, -112.8, -108.6]) {
      LMK.put(matDprTravertine, box(fDpr, duP, -63.8, -0.15, 0.85, 5.15, 0.85), fid);
    }
    const [n1sx, n1sz] = fDpr.P(-114.8, -63.62);
    put3DText(LMK, mat3dSenGold, 'NUSANTARA I', n1sx, 9.42, n1sz, fDpr.v[0], fDpr.v[1], 0.78, 0.18, fid, 0.14, 0.14);

    /* C) NW & SW Podium Corrugated Silver-Zinc Sloped Wing Roofs (step_14_shot_1.png top-left 1:1!) */
    addDprSlopeShed(-150.2, -106.0, -175.6, -159.8, ryPod + 2.6, ryPod + 0.65, matDprTravertine, matSencyAcp, fid, { ribStep: 4.0, yBase: ryPod });
    addDprSlopeShed(-150.6, -135.2, -160.2, -113.0, ryPod + 1.85, ryPod + 0.55, matSencyAcp, matGbkSteel, fid, { ribStep: 4.2, yBase: ryPod });

    /* D) HERO 23-STORY FOUR-WING CRUCIFORM SPLIT-CORE TOWER (tU = -114.0, tV = -141.0, 100% locked to fDpr!) */
    const tU = -114.0, tV = -141.0;
    const yBaseT = 10.6, yTopT = 95.6;
    /* Monumental Transfer Base Skirt & Dark-Bronze Curved Louver Eyebrow Vents (step_46_shot_1_n1_1.png!) */
    LMK.put(matDprTravertine, box(fDpr, tU, tV, yBaseT, 45.2, 3.2, 45.2), fid);
    LMK.put(matDprBronzeDark, box(fDpr, tU, tV, yBaseT + 2.9, 43.2, 1.3, 43.2), fid);
    for (const sd of [-1, 1]) {
      LMK.put(matDprBronzeDark, box(fDpr, tU + sd * 12.6, tV + 22.8, yBaseT + 0.4, 13.5, 2.2, 1.4), fid);
      LMK.put(matDprBronzeDark, box(fDpr, tU + sd * 12.6, tV - 22.8, yBaseT + 0.4, 13.5, 2.2, 1.4), fid);
    }

    /* Central Recessed Reflective Teal-Green Glazed Atrium & Elevator Core (forms the 4 iconic deep vertical center slots!) */
    LMK.put(matPaninGreenG, box(fDpr, tU, tV, yBaseT + 2.8, 27.6, yTopT - (yBaseT + 2.8), 27.6), fid);
    for (let y = 16.5; y <= 93.5; y += 3.50) {
      LMK.put(matDprBronzeDark, box(fDpr, tU, tV, y, 28.0, 0.34, 28.0), fid);
    }
    for (const sM of [-3.2, 0, 3.2]) {
      for (const sd of [-1, 1]) {
        LMK.put(matDprBronzeDark, box(fDpr, tU + sM, tV + sd * 13.92, yBaseT + 3.0, 0.24, yTopT - (yBaseT + 3.0), 0.26), fid);
        LMK.put(matDprBronzeDark, box(fDpr, tU + sd * 13.92, tV + sM, yBaseT + 3.0, 0.26, yTopT - (yBaseT + 3.0), 0.24), fid);
      }
    }

    /* 4 Symmetrical 23-Story Corner Office Wings (each 16.4m x 16.4m -> 41.6m x 41.6m envelope with 8.8m deep slots on ALL 4 sides!) */
    const wOff = 12.6, wSize = 16.4;
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        const wu = tU + sx * wOff, wv = tV + sy * wOff;
        /* Recessed greenish-bronze continuous ribbon window shaft (0.60m deep behind outer travertine sun-breakers!) */
        LMK.put(matPaninGreenG, box(fDpr, wu, wv, 13.6, wSize - 1.2, yTopT - 14.0, wSize - 1.2), fid);
        /* 23 Authentic Warm Travertine-Stone Horizontal Sun-Breaker & Spandrel Bands (floor-to-floor 3.50 m!) */
        for (let y = 13.6; y <= 91.8; y += 3.50) {
          LMK.put(matDprTravertine, box(fDpr, wu, wv, y, wSize + 0.25, 1.50, wSize + 0.25), fid);
          LMK.put(matDprBronzeDark, box(fDpr, wu, wv, y - 0.14, wSize - 0.55, 0.16, wSize - 0.55), fid);
        }
        /* Structural Corner Travertine Pilasters & Vertical Window Mullions on outer faces */
        for (const cxS of [-1, 1]) {
          for (const cyS of [-1, 1]) {
            LMK.put(matDprTravertine, box(fDpr, wu + cxS * (wSize * 0.5 - 0.45), wv + cyS * (wSize * 0.5 - 0.45), 13.6, 1.05, yTopT - 13.6, 1.05), fid);
          }
        }
        for (const mOff of [-4.6, -1.5, 1.5, 4.6]) {
          LMK.put(matDprBronzeDark, box(fDpr, wu + mOff, wv + sy * (wSize * 0.5 - 0.48), 13.8, 0.20, yTopT - 14.4, 0.26), fid);
          LMK.put(matDprBronzeDark, box(fDpr, wu + sx * (wSize * 0.5 - 0.48), wv + mOff, 13.8, 0.26, yTopT - 14.4, 0.20), fid);
        }
        /* Bold Crown Parapet Enclosure & Authentic Recessed Rooftop Chiller Well (step_14_shot_1.png 1:1 — ZERO fake helipad!) */
        LMK.put(matDprTravertine, box(fDpr, wu, wv, 94.0, wSize + 0.45, 1.55, wSize + 0.45), fid);
        LMK.put(matDprRoofConc,   box(fDpr, wu, wv, 95.35, wSize - 1.6, 0.35, wSize - 1.6), fid);
        /* Hollow 4-sided travertine parapet framing the rooftop equipment well (y = 95.5..97.4 m) */
        const pw = 1.05, pH = 1.90;
        LMK.put(matDprTravertine, box(fDpr, wu, wv - (wSize * 0.5 - pw * 0.5), 95.5, wSize + 0.45, pH, pw), fid);
        LMK.put(matDprTravertine, box(fDpr, wu, wv + (wSize * 0.5 - pw * 0.5), 95.5, wSize + 0.45, pH, pw), fid);
        LMK.put(matDprTravertine, box(fDpr, wu - (wSize * 0.5 - pw * 0.5), wv, 95.5, pw, pH, wSize - pw * 2 + 0.45), fid);
        LMK.put(matDprTravertine, box(fDpr, wu + (wSize * 0.5 - pw * 0.5), wv, 95.5, pw, pH, wSize - pw * 2 + 0.45), fid);
        LMK.put(matRoofDark,      box(fDpr, wu, wv - (wSize * 0.5 - pw * 0.5), 97.4, wSize + 0.52, 0.14, pw + 0.10), fid);
        LMK.put(matRoofDark,      box(fDpr, wu, wv + (wSize * 0.5 - pw * 0.5), 97.4, wSize + 0.52, 0.14, pw + 0.10), fid);
        /* Twin white/silver industrial chiller & AHU cooling rows inside each corner well (step_14_shot_1.png!) */
        for (const cSide of [-3.2, 3.2]) {
          LMK.put(matSencyAcp, box(fDpr, wu + cSide, wv, 95.65, 3.6, 1.55, 9.8), fid);
          LMK.put(matRoofDark, box(fDpr, wu + cSide, wv, 97.18, 3.0, 0.18, 9.0), fid);
          for (const fOff of [-3.0, 0, 3.0]) {
            LMK.put(matGbkSteel, cyl(...fDpr.P(wu + cSide, wv + fOff), 97.28, 0.26, 0.92, 0.84, 10), fid);
          }
        }
        LMK.put(matGbkMetal, box(fDpr, wu, wv, 96.35, 1.2, 0.35, 10.6), fid); // central chilled-water pipe rack
      }
    }

    /* Central Raised Mechanical Core Penthouse with Louver Vents, Sage-Green Membrane & Twin Aviation Masts (step_14_shot_1.png!) */
    LMK.put(matDprTravertine, box(fDpr, tU, tV, 95.4, 18.4, 4.20, 18.4), fid);
    LMK.put(matDprBronzeDark, box(fDpr, tU, tV, 96.4, 18.6, 1.35, 16.0), fid);
    LMK.put(matDprBronzeDark, box(fDpr, tU, tV, 96.4, 16.0, 1.35, 18.6), fid);
    LMK.put(matSencyShedGrn,  box(fDpr, tU, tV, 99.52, 16.6, 0.18, 16.6), fid);
    LMK.put(matDprTravertine, box(fDpr, tU, tV - 8.75, 99.55, 18.4, 0.90, 0.90), fid);
    LMK.put(matDprTravertine, box(fDpr, tU, tV + 8.75, 99.55, 18.4, 0.90, 0.90), fid);
    LMK.put(matDprTravertine, box(fDpr, tU - 8.75, tV, 99.55, 0.90, 0.90, 16.6), fid);
    LMK.put(matDprTravertine, box(fDpr, tU + 8.75, tV, 99.55, 0.90, 0.90, 16.6), fid);
    LMK.put(matDprWhite,      box(fDpr, tU - 4.2, tV - 4.2, 99.65, 3.8, 1.45, 3.2), fid); // Roof stair access hatch
    for (const [mu, mv, mh] of [[tU - 7.8, tV - 7.8, 15.0], [tU + 7.8, tV + 7.8, 11.5]]) {
      const [mx, mz] = fDpr.P(mu, mv);
      LMK.put(spireM, cyl(mx, mz, 100.4, mh, 0.22, 0.06, 8), fid);
      LMK.put(matRedBeacon, new THREE.SphereGeometry(0.44, 8, 6).translate(mx, 100.4 + mh + 0.22, mz), fid);
    }

    /* E) VERIFIED CONNECTOR BRIDGES & LUSH NUSANTARA I–II COURTYARD (step_6_shot_2, step_6_shot_4, step_14_shot_1!)
          Note: Center-North sage-green pitched bridge roof mounts on top of w367725585's OSM bridge wing (18.2m);
          South travertine bridge (u: -84.2..-77.8, v: -84.4..-73.2) is already inside w367725587's 10.6m OSM podium! */
    LMK.put(matDprTravertine, box(fDpr, -81.0, -78.8, ryPod + 0.05, 6.4, 0.55, 10.8), fid);
    /* NW Covered Pedestrian Skybridge over Jl. DPR & MPR (u = -139.5, v = -212.5..-176.5, step_6_shot_2.png!) */
    LMK.put(matDprTravertine, box(fDpr, -139.5, -194.5, 5.40, 5.4, 0.65, 36.8), fid);
    LMK.put(matDprBronze,     box(fDpr, -139.5, -194.5, 6.05, 4.6, 2.55, 36.0), fid);
    LMK.put(matDprTravertine, box(fDpr, -139.5, -194.5, 8.60, 5.8, 0.48, 37.2), fid);
    LMK.put(matDprZincRoof,   box(fDpr, -139.5, -194.5, 9.08, 5.0, 0.24, 36.4), fid);
    for (const vPier of [-177.2, -193.5, -211.8]) {
      for (const duP of [-2.1, 2.1]) {
        LMK.put(matDprTravertine, box(fDpr, -139.5 + duP, vPier, -0.15, 0.78, 5.65, 0.78), fid);
      }
    }
    for (let vM = -210.0; vM <= -179.0; vM += 3.85) {
      for (const duM of [-2.42, 2.42]) {
        LMK.put(matDprWhite, box(fDpr, -139.5 + duM, vM, 6.0, 0.18, 2.65, 0.22), fid);
      }
    }
    /* North landing stair tower & paved pedestrian connector path to Masjid Baiturrahman (strictly north of w1372248473!) */
    LMK.put(matDprTravertine, box(fDpr, -139.5, -214.2, -0.15, 6.8, 9.2, 4.4), fid);
    LMK.put(matDprBronze,     box(fDpr, -139.5, -214.2,  1.2,  5.6, 6.8, 4.6), fid);
    LMK.put(matDprPaverG,     box(fDpr, -139.5, -228.5, -0.12, 4.2, 0.28, 25.0), -1);
    LMK.put(matDprPaverG,     box(fDpr, -131.5, -242.0, -0.12, 20.0, 0.28, 4.2), -1);

    /* F) LUSH INTERIOR COURTYARD (Nusantara I–II) + ROAD-CLEARED SW PALM PARKS, RED-BRICK WALKWAYS & SW PARKING BAY! */
    /* Courtyard between Nusantara I & Nusantara II (u: -83.5..-55.5, v: -123.5..-98.0) */
    LMK.put(matDprPaverG, box(fDpr, -69.5, -110.8, -0.12, 27.6, 0.30, 25.0), -1);
    LMK.put(matDprPaverG, box(fDpr, -69.5, -110.8,  0.02, 18.2, 0.34, 16.2), -1);
    LMK.put(matDprLawn,   box(fDpr, -69.5, -110.8,  0.10, 16.8, 0.30, 14.8), -1);
    for (const [tu, tv, sp] of [[-74, -114, 2], [-65, -114, 11], [-74, -106, 11], [-65, -106, 2]]) {
      const [tx, tz] = fDpr.P(tu, tv);
      if (ctx.state?.EXTRA_TREES) ctx.state.EXTRA_TREES.push([tx, tz, sp, 0.88, 0.96, 2]);
    }
    /* Crisp Red-Terracotta Pedestrian Sidewalk & Weathered Curb lining front boulevard (strictly north of w1032571163!) */
    for (const [uA, uB] of [[-198.0, -124.0], [-105.0, -78.0]]) {
      LMK.put(matDprPaverG, box(fDpr, (uA + uB) * 0.5, -66.8, -0.12, uB - uA, 0.30, 3.0), -1);
      LMK.put(matGbkTrack,  box(fDpr, (uA + uB) * 0.5, -66.8, -0.06, uB - uA - 0.6, 0.26, 2.3), -1);
    }
    /* SW Manicured Triangular Palm Park Lawn strictly south of curved w367725615 & north of w1032571163 (ZERO road overlap!) */
    const swLawnPoly = orient([[
      fDpr.P(-200.0, -68.8), fDpr.P(-155.8, -68.8), fDpr.P(-155.8, -109.5),
      fDpr.P(-161.5, -107.8), fDpr.P(-174.0, -105.5), fDpr.P(-196.2, -83.5), fDpr.P(-200.0, -78.0),
    ]])[0];
    LMK.put(matDprPaverG, ext([swLawnPoly], -0.14, 0.16), -1);
    LMK.put(matDprLawn,   ext([safeInset(swLawnPoly, 0.70)], -0.08, 0.20), -1);
    LMK.put(matDprPaverG, box(fDpr, -173.5, -83.5, 0.04, 2.6, 0.20, 29.0), -1);
    for (const [tu, tv, sp] of [[-190, -76, 2], [-180, -78, 11], [-168, -82, 2], [-160, -96, 11], [-169, -98, 2], [-183, -89, 11], [-162, -75, 2]]) {
      const [tx, tz] = fDpr.P(tu, tv);
      if (ctx.state?.EXTRA_TREES) ctx.state.EXTRA_TREES.push([tx, tz, sp, 0.88, 0.96, 2]);
    }
    /* West Palm Park Lawn & Single-Row Staff Parking Bay WEST of w367725615 (w367725615 stays 100% clear at u=-157.0!) */
    const wLawnPoly = orient([[
      fDpr.P(-199.5, -118.0), fDpr.P(-172.0, -120.5), fDpr.P(-172.0, -176.0), fDpr.P(-199.5, -176.0),
    ]])[0];
    LMK.put(matDprPaverG, ext([wLawnPoly], -0.14, 0.16), -1);
    LMK.put(matDprLawn,   ext([safeInset(wLawnPoly, 0.70)], -0.08, 0.20), -1);
    LMK.put(matDprPaverG, box(fDpr, -185.8, -148.0, 0.04, 26.0, 0.20, 2.6), -1);
    for (const [tu, tv, sp] of [[-193, -129, 2], [-182, -131, 11], [-177, -140, 2], [-192, -158, 11], [-181, -162, 2], [-194, -170, 11], [-178, -169, 2]]) {
      const [tx, tz] = fDpr.P(tu, tv);
      if (ctx.state?.EXTRA_TREES) ctx.state.EXTRA_TREES.push([tx, tz, sp, 0.88, 0.96, 2]);
    }
    if (typeof window !== 'undefined' && Array.isArray(window.__EXTRA_SHRUBS)) {
      for (const [su, sv, sr] of [[-195, -73, 1.3], [-162, -73, 1.4], [-161, -103, 1.3], [-195, -124, 1.4], [-176, -126, 1.3], [-195, -171, 1.4], [-176, -171, 1.3]]) {
        const [sx, sz] = fDpr.P(su, sv);
        window.__EXTRA_SHRUBS.push([sx, sz, sr, 0.20]);
      }
    }
    LMK.put(matDprPave, box(fDpr, -166.0, -148.5, -0.12, 10.6, 0.30, 52.0), -1);
    if (ctx.WORLD_ANCHORS) {
      const pv = (ctx.WORLD_ANCHORS.parkedVehicles ||= []);
      const execCols = [0x181c24, 0xc4cad2, 0x2a313c, 0xe8e6de, 0x1e4d7a];
      const _cc = new THREE.Color();
      let ci = 0;
      for (let vP = -170.0; vP <= -127.0; vP += 3.2) {
        LMK.put(matDprWhite, box(fDpr, -165.5, vP - 1.55, 0.185, 4.9, 0.02, 0.13), -1);
        if ((ci % 4) !== 2) {
          const [cxV, czV] = fDpr.P(-165.5, vP);
          _cc.setHex(execCols[ci % execCols.length]);
          pv.push({ x: cxV, y: 0.18, z: czV, yaw: -DPR_ANG, kind: (ci % 3 === 0 ? 'mpvLux' : 'sedan'), r: _cc.r, g: _cc.g, b: _cc.b });
        }
        ci++;
      }
    }
  });

  /* 1D) GEDUNG NUSANTARA III (w367725584 — REBUILT 1:1 TO PHOTO 03_dpr_complex & GOOGLE EARTH IMAGE 2!)
         Exact OSM UV flush fit: front steps at v=-53.1 (u=21..52) and v=-47.0 (u=52..176)! */
  addDet('w367725584', ({ fid, ring }) => {
    const Hpod = 11.2, Htow = 34.8;
    LMK.put(matAndesite,  ext([safeInset(ring, 0.08)], -0.15, 0.65), fid);
    LMK.put(matDprBronze, ext([safeInset(ring, 1.85)], 0.65, Hpod - 0.8), fid);
    LMK.put(matDprWhite,  ext([safeInset(ring, 0.12)], 4.6, 5.75), fid);
    LMK.put(matDprWhite,  ext([safeInset(ring, 0.12)], Hpod - 1.1, Hpod + 0.35), fid);
    for (let u = 56; u <= 172; u += 8.0) {
      LMK.put(matDprWhite, box(fDpr, u, -47.6, 0.55, 0.72, Hpod - 0.6, 0.85), fid);
    }

    /* B) SE Front Sloped Emerald-Patina Pitched Podium Roof (2 flush OSM segments, rich weathered copper + crisp standing seams!) */
    addDprSlopeShed(21.6, 52.2, -74.0, -53.3, 16.4, 12.2, matDprN3Copper, matDprRib, fid, { ribStep: 5.2, yBase: Hpod });
    addDprSlopeShed(52.0, 175.6, -74.0, -47.2, 16.4, 11.5, matDprN3Copper, matDprRib, fid, { ribStep: 5.2, yBase: Hpod });
    for (let u = 62; u <= 160; u += 18.0) {
      LMK.put(matDprArchGrey, box(fDpr, u, -49.5, 11.75, 3.6, 0.72, 2.0), fid);
      LMK.put(matRoofDark,    box(fDpr, u, -49.5, 12.45, 3.0, 0.18, 1.5), fid);
    }

    /* C) NW Rear 8-Story Soejoedi White Executive Slab Tower (u: 32..154, v: -94.6..-74.2, y: 11.2..34.8 m!) */
    LMK.put(matDprBronze, box(fDpr, 93.0, -84.4, Hpod, 119.5, Htow - Hpod - 0.8, 19.0), fid);
    for (let y = 14.2; y <= Htow - 1.4; y += 3.25) {
      LMK.put(matDprWhite, box(fDpr, 93.0, -84.4, y, 122.0, 0.82, 20.6), fid);
    }
    for (let u = 33.5; u <= 152.5; u += 7.0) {
      for (const vF of [-94.6, -74.2]) {
        LMK.put(matDprWhite, box(fDpr, u, vF, Hpod, 0.65, Htow - Hpod, 0.72), fid);
      }
    }
    for (const sd of [-1, 1]) {
      LMK.put(matDprWhite, box(fDpr, 93.0, -84.4 + sd * 9.95, Htow - 0.6, 122.0, 1.55, 0.85), fid);
      LMK.put(matDprWhite, box(fDpr, 93.0 + sd * 60.6, -84.4, Htow - 0.6, 0.85, 1.55, 20.6), fid);
    }
    addDprSolarGrid(34.0, 152.0, -93.2, -75.6, Htow - 0.35, fid, { alongU: true, pitch: 2.9, panelW: 1.95, aisle: 4.2 });
    LMK.put(matDprWhite, box(fDpr, 93.0, -84.4, Htow - 0.2, 16.0, 2.8, 8.0), fid);
    LMK.put(matRoofDark, box(fDpr, 93.0, -84.4, Htow + 2.6, 14.5, 0.22, 6.6), fid);

    /* D) NE Silver-Blue Connector Wing (LPSE / Nusantara IV link, u: 154..185.8, v: -103.8..-87.2) */
    addDprGableRoof(154.0, 185.8, -103.8, -87.2, Hpod + 0.2, 2.6, true, matDprZincBlue, matSencyAcp, fid, { ribStep: 4.5 });

    /* E) Front MPR/DPR Ceremonial Parking Apron Official Sedans (u: 132..212, v: -34.5 & -26.0 — routed cleanly to WORLD_ANCHORS!) */
    if (ctx.WORLD_ANCHORS) {
      const pv = (ctx.WORLD_ANCHORS.parkedVehicles ||= []);
      const execCols = [0x141820, 0x1d222c, 0x262c36, 0x9aa2ac, 0xe2e4e8];
      const _cc = new THREE.Color();
      let cIdx = 0;
      for (let u = 132; u <= 212; u += 4.5) {
        if ((Math.round(u) % 5) === 0) continue;
        for (const vRow of [-34.5, -26.0]) {
          const [cxV, czV] = fDpr.P(u, vRow);
          _cc.setHex(execCols[(cIdx++) % execCols.length]);
          pv.push({ x: cxV, y: 0.22, z: czV, yaw: -(DPR_ANG + Math.PI * 0.5), kind: (cIdx % 3 === 0 ? 'mpvLux' : 'sedan'), r: _cc.r, g: _cc.g, b: _cc.b });
        }
      }
    }
  });

  /* 1E) GEDUNG NUSANTARA II (w367725585 — 1:1 TO GOOGLE MAPS z20 `step_6_shot_4.png` & STREET VIEW `step_131.png`!) */
  addDet('w367725585', ({ fid, ring }) => {
    const H = 18.2;
    LMK.put(matAndesite,      ext([safeInset(ring, 0.06)], -0.15, 0.85), fid);
    LMK.put(matDprTravertine, ext([safeInset(ring, 0.12)], 0.85, 3.2), fid);
    LMK.put(matDprBronze,     ext([safeInset(ring, 1.35)], 3.2, H - 1.2), fid);
    for (let y = 5.8; y <= H - 1.6; y += 3.25) {
      LMK.put(matDprWhite, ext([safeInset(ring, 0.28)], y, y + 0.86), fid);
    }
    addDprFacadeFins(ring, 3.2, H - 0.8, fid, 4.6);
    const ry = putCleanRoof(ring, H, matDprWhite, matDprRoofConc, fid, 1.15, 1.35, 0.0);
    /* Crisp sage-green perimeter membrane apron visible inside white parapet on Google Maps z20 (`step_6_shot_4.png`!) */
    LMK.put(matSencyShedGrn, ext([safeInset(ring, 1.38)], ry - 0.08, ry + 0.02), fid);
    LMK.put(matDprRoofConc,  ext([safeInset(ring, 3.40)], ry - 0.04, ry + 0.05), fid);
    /* Wing A (SE Bank Mandiri / Paripurna: u -76..+19, v -94.8..-68.0), Wing B (Center: u -52.5..+14.8, v -153.2..-106.2),
       Wing C (NW Library: solar PV strictly on NE half u -51..-9 per Google Maps z20, clean concrete + chillers on SW Perpustakaan half!) */
    addDprSolarGrid(-76.0, 19.0, -94.8, -68.0, ry + 0.06, fid, { alongU: true, pitch: 3.1, panelW: 1.95, aisle: 2.8, ring });
    addDprSolarGrid(-52.5, 14.8, -153.2, -106.2, ry + 0.06, fid, { alongU: true, pitch: 3.2, panelW: 2.0, aisle: 3.0, ring });
    addDprSolarGrid(-51.5, -8.5, -173.0, -151.5, ry + 0.06, fid, { alongU: true, pitch: 3.1, panelW: 1.95, aisle: 2.4, ring });
    /* SW Perpustakaan Concrete Roof Deck: neat screened MEP enclosure, stair penthouse & twin chiller units */
    LMK.put(matDprWhite, box(fDpr, -67.0, -162.5, ry + 0.05, 11.5, 2.35, 7.6), fid);
    LMK.put(matRoofDark, box(fDpr, -67.0, -162.5, ry + 2.40, 10.2, 0.22, 6.4), fid);
    for (const uc of [-57.0, -76.0]) {
      LMK.put(matSencyAcp, box(fDpr, uc, -162.5, ry + 0.06, 4.4, 1.45, 5.2), fid);
      LMK.put(matGbkSteel, cyl(...fDpr.P(uc, -162.5), ry + 1.50, 0.26, 1.15, 1.05, 10), fid);
    }
    /* Center-North Sage-Green Standing-Seam Hipped Connector Hall roof (sits cleanly atop w367725585 OSM bridge wing u=-84..-54.5, v=-133.4..-124.2!) */
    addDprHipRoof(-84.2, -54.5, -133.5, -124.1, ry + 0.12, 2.35, matDprN3Copper, matDprRib, fid, { ribStep: 4.5 });
    /* Central penthouse stair bulkhead & SE Front Entrance Canopy + 3D NUSANTARA II lettering (`step_131.png`!) */
    LMK.put(matDprWhite, box(fDpr, -44.0, -129.0, ry + 0.05, 10.5, 2.4, 8.0), fid);
    LMK.put(matRoofDark, box(fDpr, -44.0, -129.0, ry + 2.45, 9.2, 0.22, 6.8), fid);
    LMK.put(matDprTravertine, box(fDpr, -4.5, -61.0, 4.95, 11.2, 0.72, 2.8), fid);
    LMK.put(lbGlow,           box(fDpr, -4.5, -61.0, 4.85, 8.8,  0.08, 1.8), fid);
    const [n2sx, n2sz] = fDpr.P(-4.5, -59.60);
    put3DText(LMK, mat3dSenGold, 'NUSANTARA II', n2sx, 5.04, n2sz, fDpr.v[0], fDpr.v[1], 0.56, 0.16, fid, 0.14, 0.12);
  });

  /* 1F) GEDUNG SEKRETARIAT JENDERAL DPR RI (w367725589 — REBUILT 1:1 TO GOOGLE EARTH IMAGE 2 CENTER!)
         Exact OSM offset wings: SE half u=60.5..81.0 v=-146.5..-113.7 (solar), NW half u=67.0..88.5 v=-175.0..-142.0 (3 circular cooling towers)! */
  addDet('w367725589', ({ fid, ring }) => {
    const H = 22.8;
    LMK.put(matDprWhite,  ext([safeInset(ring, 0.12)], -0.15, 3.0), fid);
    LMK.put(matDprBronze, ext([safeInset(ring, 1.15)], 3.0, H - 1.2), fid);
    for (let y = 6.0; y <= H - 1.6; y += 3.35) {
      LMK.put(matDprWhite, ext([safeInset(ring, 0.30)], y, y + 0.78), fid);
    }
    addDprFacadeFins(ring, 3.0, H - 0.8, fid, 4.4);
    const ry = putCleanRoof(ring, H, matDprWhite, matDprRoofConc, fid, 1.15, 1.35, 0.0);
    /* SE Roof Half: neat PLTS Solar PV panel strings strictly inside u=61.8..79.8, v=-144.5..-114.5 */
    addDprSolarGrid(61.8, 79.8, -144.5, -114.5, ry + 0.04, fid, { alongU: false, pitch: 2.9, panelW: 1.95, aisle: 2.2, ring });
    /* NW Roof Half: recessed walled HVAC yard + 3 iconic circular white/sage cooling towers dead-center at u=77.8! */
    LMK.put(matDprWhite, box(fDpr, 77.8, -159.0, ry, 17.5, 2.2, 26.0), fid);
    LMK.put(matRoofDark, box(fDpr, 77.8, -159.0, ry + 0.18, 15.5, 2.08, 24.0), fid);
    for (const vCt of [-167.2, -159.0, -150.8]) {
      const [cxCt, czCt] = fDpr.P(77.8, vCt);
      LMK.put(matDprWhite, cyl(cxCt, czCt, ry + 0.25, 2.95, 3.15, 2.95, 16), fid);
      LMK.put(matDprShell, cyl(cxCt, czCt, ry + 2.95, 0.45, 2.75, 2.55, 16), fid);
      LMK.put(matRoofDark, cyl(cxCt, czCt, ry + 3.28, 0.20, 2.05, 2.05, 14), fid);
    }
  });

  /* 1G) GEDUNG NUSANTARA V & GEDUNG DPD RI (w367725588 — REBUILT 1:1 TO GOOGLE EARTH IMAGE 2 TOP-CENTER!)
         Exact OSM wings respecting BOTH 4.5 m interior courtyard slots (u=119.3..123.8 and u=186.5..192.0)! */
  addDet('w367725588', ({ fid, ring }) => {
    const Hbase = 13.8;
    LMK.put(matDprWhite,  ext([safeInset(ring, 0.12)], -0.15, 2.6), fid);
    LMK.put(matDprBronze, ext([safeInset(ring, 1.15)], 2.6, Hbase - 1.0), fid);
    for (let y = 5.6; y <= Hbase - 1.4; y += 3.25) {
      LMK.put(matDprWhite, ext([safeInset(ring, 0.30)], y, y + 0.78), fid);
    }
    addDprFacadeFins(ring, 2.6, Hbase - 0.8, fid, 4.8);
    const ry = putCleanRoof(ring, Hbase, matDprWhite, matDprRoofConc, fid, 0.95, 1.25, 0.0);

    /* A) SW Long Burgundy-Terracotta Standing-Seam Gable Hall Wing (u: 98.0..119.2, v: -188.5..-95.5) */
    addDprGableRoof(98.0, 119.2, -188.5, -95.5, ry + 0.45, 4.2, false, matDprTerraRoof, matDprMuralRed, fid, { ribStep: 4.8 });
    LMK.put(matSencyAcp, box(fDpr, 108.6, -142.0, ry + 4.65, 1.45, 0.32, 84.0), fid);

    /* B) CENTER-NORTH HERO: GEDUNG DPD RI FACETED ELONGATED OCTAGONAL SILVER-ZINC DOME (u: 125.5..185.5, v: -193.5..-115.0!) */
    addDpdOctagonalDome(125.5, 185.5, -193.5, -115.0, ry, 3.0, 12.6, fid);
    /* 4 Recessed Dark Industrial Chiller Units lined cleanly on the SE skirt directly below the DPD dome (v = -108.2!) */
    for (let k = 0; k < 4; k++) {
      const uc = 142.5 + k * 10.8;
      LMK.put(matDprWhite, box(fDpr, uc, -108.2, ry, 7.8, 2.2, 7.2), fid);
      LMK.put(matRoofDark, box(fDpr, uc, -108.2, ry + 2.15, 6.6, 0.32, 6.0), fid);
      LMK.put(matGbkMetal, cyl(...fDpr.P(uc - 1.7, -108.2), ry + 2.35, 0.35, 1.35, 1.20, 10), fid);
      LMK.put(matGbkMetal, cyl(...fDpr.P(uc + 1.7, -108.2), ry + 2.35, 0.35, 1.35, 1.20, 10), fid);
    }

    /* C) NE Pale Silver-Blue Standing-Seam Corrugated Annex Hall (u: 192.2..210.2, v: -187.5..-95.5) */
    addDprGableRoof(192.2, 210.2, -187.5, -95.5, ry + 0.45, 3.2, false, matDprZincBlue, matSencyAcp, fid, { ribStep: 4.5 });
  });

  /* 1H) PUSTAKALOKA / KOMISI VI NORTH HALL (w493555406 — 103m x 32m, TOP-LEFT OF GOOGLE EARTH IMAGE 2!)
         Long ribbed silver-zinc corrugated pitched metal roof with skylights + solar array (ZERO flat green box!) */
  addDet('w493555406', ({ fid, ring }) => {
    const H = 16.5;
    LMK.put(matDprWhite,  ext([safeInset(ring, 0.12)], -0.15, 2.6), fid);
    LMK.put(matDprBronze, ext([safeInset(ring, 1.15)], 2.6, H - 1.2), fid);
    for (let y = 5.6; y <= H - 1.6; y += 3.3) {
      LMK.put(matDprWhite, ext([safeInset(ring, 0.30)], y, y + 0.78), fid);
    }
    addDprFacadeFins(ring, 2.6, H - 0.8, fid, 5.2);
    const ry = putCleanRoof(ring, H, matDprWhite, matDprRoofConc, fid, 0.95, 1.25, 0.0);
    addDprGableRoof(-45.5, 55.0, -273.0, -243.5, ry + 0.35, 4.4, true, matDprZincRoof, matGbkSteel, fid, { ribStep: 4.2 });
    LMK.put(matCyanGlass, box(fDpr, 4.5, -258.2, ry + 4.72, 86.0, 0.34, 2.2), fid);
    /* Rear Jl. DPR & MPR parking apron cars (visible right between Nusantara II & Commission VI in Google Earth Image 2!) */
    const carPal = [matDprWhite, matRoofDark, matSencyAcp, matDprArchGrey];
    let cIdx = 0;
    for (let u = -34; u <= 42; u += 4.4) {
      if ((Math.round(u) % 4) === 0) continue;
      for (const vRow of [-204.0, -193.0]) {
        const cm = carPal[(cIdx++) % carPal.length];
        LMK.put(cm,          box(fDpr, u, vRow, 0.22, 1.85, 0.88, 4.35), fid);
        LMK.put(matRoofDark, box(fDpr, u, vRow, 1.08, 1.55, 0.56, 2.25), fid);
      }
    }
  });

  /* 1I) REMAINING DPR CAMPUS ANNEXES (w493555396, w367725598, w496025641, w493555408, w367725583)
         100% aligned to Soejoedi `fDpr` axis — real solar arrays & louvered chiller courts (ZERO crooked generic boxes!) */
  for (const [id, H, bounds] of [
    ['w493555396', 14.5, [15.5, 74.5, -335.0, -316.0, true]],  // Administrasi NW (solar array!)
    ['w367725598', 12.2, [-246.0, -226.5, -139.5, -103.5, true]], // Kantin DPR (solar array!)
    ['w496025641', 10.2, null],
    ['w493555408', 11.6, [-41.5, -26.5, -317.5, -282.0, false]], // Diklat & Arsip (pitched zinc roof!)
    ['w367725583', 9.2,  [-237.0, -223.5, -96.0, -75.0, false]], // Gedung Mekanik (cooling towers!)
  ]) {
    addDet(id, ({ fid, ring }) => {
      LMK.put(matDprWhite,  ext([safeInset(ring, 0.14)], -0.15, 2.4), fid);
      LMK.put(matDprBronze, ext([safeInset(ring, 1.10)], 2.4, H - 1.2), fid);
      for (let y = 4.6; y <= H - 1.6; y += 3.3) {
        LMK.put(matDprWhite, ext([safeInset(ring, 0.34)], y, y + 0.76), fid);
      }
      addDprFacadeFins(ring, 2.4, H - 0.8, fid, 5.4);
      const ry = putCleanRoof(ring, H, matDprWhite, matDprRoofConc, fid, 0.95, 1.35, 0.0);
      if (bounds) {
        const [u0, u1, v0, v1, isSolar] = bounds;
        if (isSolar) {
          addDprSolarGrid(u0, u1, v0, v1, ry + 0.04, fid, { alongU: (u1 - u0) > (v1 - v0), pitch: 3.1, panelW: 2.0, aisle: 2.4 });
        } else if (id === 'w367725583') {
          for (const vC of [-90.5, -81.0]) {
            const [cxC, czC] = fDpr.P(-230.2, vC);
            LMK.put(matGbkMetal, cyl(cxC, czC, ry + 0.05, 2.6, 2.8, 2.6, 14), fid);
            LMK.put(matRoofDark, cyl(cxC, czC, ry + 2.60, 0.25, 2.1, 2.1, 12), fid);
          }
        } else {
          addDprGableRoof(u0, u1, v0, v1, ry + 0.3, 2.8, false, matDprZincRoof, matGbkSteel, fid, { ribStep: 4.6 });
        }
      }
    });
  }

  /* Pos Cekpoin Pamdal Sisi SE (w367725595 — persis kanopi putih Photo #4 kiri!) */
  addDet('w367725595', ({ fid, ring }) => {
    LMK.put(matDprBronze, ext([safeInset(ring, 2.2)], 0.0, 3.2), fid);
    LMK.put(matDprWhite,  ext([ring], 3.2, 4.15), fid);
  });

  /* GEDUNG PARKIR BERTINGKAT DPR (w367718921 — full architectural parking structure: open shadowed bays, dense vertical columns,
     louvered concrete spandrels, glazed exterior stair core & rooftop solar shading canopies -> ZERO bare bent white box!) */
  addDet('w367718921', ({ fid, ring, f, o, cx, cz }) => {
    const H = 14.5;
    LMK.put(matAndesite, ext([ring], -0.15, 0.85), fid);
    LMK.put(matRoofDark, ext([safeInset(ring, 1.35)], 0.85, H - 0.6), fid);
    for (let y = 0.85; y <= H - 1.2; y += 3.15) {
      LMK.put(matDprWhite,    ext([safeInset(ring, 0.12)], y, y + 1.08), fid);
      LMK.put(matDprArchGrey, ext([safeInset(ring, 0.45)], y + 1.12, y + 1.48), fid); // aluminum safety rail band
    }
    for (const e of edges(ring, 5.0)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 1.6; s < e.l - 1.0; s += 4.2) {
        LMK.put(matDprWhite, box(e.fr, s, -0.32 * outS, 0.85, 0.56, H - 0.8, 0.68), fid);
      }
    }
    const ry = putCleanRoof(ring, H, matDprWhite, matRoofDark, fid, 0.95, 1.25, 0.0);
    /* Glazed stair/lift core & rooftop solar carport canopies on open top deck */
    const uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
    LMK.put(matGbkGlass,   box(f, uM, vM, ry, 8.2, 3.2, 6.4), fid);
    LMK.put(matDprWhite,   box(f, uM, vM, ry + 3.2, 8.6, 0.35, 6.8), fid);
    for (const su of [-1, 1]) {
      LMK.put(matDprSolarPv, box(f, uM + su * 18.0, vM, ry + 2.4, 22.0, 0.18, 9.5), fid);
      LMK.put(matGbkSteel,   box(f, uM + su * 18.0, vM, ry, 0.32, 2.4, 8.2), fid);
    }
  });

  /* GEDUNG KEMENPORA RI (w496025675 — 46 m white & terracotta banded ministry tower + authentic Jl. Gerbang Pemuda
     capsule-slotted cream perimeter wall, grey stone globe-lamp piers, black granite KEMENPORA RI monument & HALTE GRAHA per step_101/103!) */
  addDet('w496025675', ({ fid, cx, cz, ring }) => {
    const H = 46;
    LMK.put(matDprWhite,  ext([safeInset(ring, 0.15)], -0.15, 7.5), fid);
    LMK.put(matDprBronze, ext([safeInset(ring, 1.35)], 7.5, H - 2.0), fid);
    for (let y = 10.5; y <= H - 2.5; y += 3.6) {
      LMK.put(y % 7.2 < 3.6 ? matDprWhite : matPsTerra, ext([safeInset(ring, 0.45)], y, y + 0.90), fid);
    }
    for (const e of edges(ring, 8.0)) {
      const nP = Math.max(2, Math.floor(e.l / 4.2));
      for (let k = 0; k <= nP; k++) LMK.put(matDprWhite, box(e.fr, (k / nP) * e.l, -0.35, 7.5, 0.52, H - 9.0, 0.68), fid);
    }
    const ry = putCleanRoof(ring, H, matDprWhite, matRoofDark, fid, 1.4, 1.55, 0.0);
    LMK.put(matDprWhite, box(frame(cx, cz, 0), 0, 0, ry, 14.0, 2.8, 12.0), fid);
    LMK.put(matRoofDark, box(frame(cx, cz, 0), 0, 0, ry + 2.75, 12.6, 0.24, 10.6), fid);
    mountLogoFlushOnRing(ctx, safeInset(ring, 0.15), cx, cz, 0, 1, H - 1.4, 18, 4.4, logoKemenpora, {
      backing: { mat: matDprWhite, depth: 0.42, fid }, label: 'Kemenpora RI',
    });
    /* Kemenpora Jl. Gerbang Pemuda frontage (VERIFIED step_101.png & step_103.png May 2025!):
       Cream lower wall perforated with vertical capsule slots + white gold-tipped spear fence + grey stone globe-lamp piers
       + black granite `KEMENPORA RI` street monument + `HALTE GRAHA` steel bus shelter & tri-color waste bins! */
    const fKm = frame(-3155.0, 3364.0, -0.242);
    for (let u = -42; u <= 42; u += 6.0) {
      if (Math.abs(u - 6) < 8) continue; // main Kemenpora entrance throat
      LMK.put(matAndesite, box(fKm, u, 0, -0.15, 0.72, 2.35, 0.72), fid);
      LMK.put(matDprWhite, box(fKm, u, 0,  2.20, 0.86, 0.18, 0.86), fid);
      const [gx, gz] = fKm.P(u, 0);
      LMK.put(lbGlow, new THREE.SphereGeometry(0.18, 8, 6).translate(gx, 2.55, gz), fid);
      if (u < 40) {
        LMK.put(matPsCream, box(fKm, u + 3.0, 0, -0.15, 5.2, 1.35, 0.34), fid);
        for (let du = 0.65; du <= 4.6; du += 0.65) {
          LMK.put(matAndesite, box(fKm, u + du, 0, 0.42, 0.24, 0.68, 0.38), fid); // recessed capsule slot relief
        }
        LMK.put(matDprWhite, box(fKm, u + 3.0, 0, 1.98, 5.2, 0.06, 0.06), fid);
        for (let du = 0.45; du <= 4.8; du += 0.24) {
          LMK.put(matDprWhite, box(fKm, u + du, 0, 1.25, 0.03, 0.82, 0.03), fid);
        }
      }
    }
    /* Black granite `KEMENPORA RI` entrance monument + `HALTE GRAHA` bus shelter & tri-color bins (step_103.png!) */
    LMK.put(matSencyDarkGrn, box(fKm, 12.0, -0.4, -0.15, 6.2, 2.35, 0.75), fid);
    const [kmx, kmz] = fKm.P(12.0, 0.05);
    put3DText(LMK, mat3dSenRed, 'KEMENPORA RI', kmx, 1.25, kmz, Math.sin(-0.242), Math.cos(-0.242), 0.56, 0.12, fid, 0.12, 0.06);
    LMK.put(matDprMuralRed, box(fKm, -16.0, 2.2, -0.05, 11.5, 0.16, 3.2), fid);
    LMK.put(matDprTactile,  box(fKm, -16.0, 3.2,  0.11, 10.5, 0.02, 0.36), fid);
    LMK.put(matGbkSteel,    box(fKm, -16.0, 1.8,  2.65, 5.6,  0.22, 1.85), fid); // Halte Graha canopy
    LMK.put(matGbkSteel,    box(fKm, -13.6, 1.8,  0.10, 0.95, 2.55, 1.10), fid); // Halte Graha signage kiosk
    LMK.put(matGbkSteel,    box(fKm, -18.2, 1.8,  0.10, 0.18, 2.55, 0.18), fid);
    LMK.put(matGbkSteel,    box(fKm, -16.6, 1.8,  0.55, 2.2,  0.10, 0.55), fid); // bench
    for (const [bu, bMat] of [[-21.2, matDprFlagR], [-20.4, matHedgeGrn], [-19.6, matDprGold]]) {
      LMK.put(bMat, cyl(...fKm.P(bu, 1.3), 0.12, 0.78, 0.22, 0.18, 8), fid); // tri-color waste bins
    }
  });

  /* =========================================================================
     KOMPLEKS PUSAT SIARAN LPP TVRI SENAYAN (Jl. Gerbang Pemuda No. 8):
     - w496025667 : Gedung Pusat Operasional TVRI (GPO 12 lantai, 48 m oktagonal + logo resmi TVRI + kanopi lobi selatan)
     - w1389275301: Podium Annex Timur-Laut GPO TVRI (2 lantai, 8.2 m, bebas overlap dari menara GPO!)
     - w228377017 : Gedung Pusat Produksi Siaran TVRI (GPPS, 132x114 m concave-safe studio modernis 1982 +
                    portiko lobi selatan tepat di ceruk OSM w1389275322 + 6 antena parabola satelit + logo resmi TVRI!)
     - w228377018 : Gedung TVRI Jakarta & Newsroom (16x77 m)
     - w1389275300 & w496025666/668/669/670 : Sayap Auditorium, Studio & Utilitas TVRI
     - w1389275312 / w1389275313 / w1390073982 : Pos Keamanan & Gerbang Utama LPP TVRI di Jl. Gerbang Pemuda!
     ========================================================================= */
  addDet('w1389275301', ({ fid, ring }) => {
    const H = 8.2;
    LMK.put(matAndesite,     ext([safeInset(ring, 0.10)], -0.15, 0.95), fid);
    LMK.put(matTvriGlass,    ext([safeInset(ring, 0.52)], 0.95, H - 0.65), fid);
    for (const yS of [0.95, 4.10, 7.15]) LMK.put(matTvriConcrete, ext([safeInset(ring, 0.12)], yS, yS + 0.72), fid);
    LMK.put(matTvriNavy,     hollowParapet(ring, H - 0.95, H - 0.15, 0.04, 0.75), fid);
    putCleanRoof(ring, H, matTvriConcrete, matRoofDark, fid, 0.75, 1.05, 0.0);
  });

  addDet('w496025667', ({ fid, cx, cz, ring }) => {
    const H = 48.0, podH = 8.4;
    /* Podium 2 lantai beton putih + lobi kaca reses & kanopi drop-off selatan menghadap Jl. Gerbang Pemuda */
    LMK.put(matAndesite,     ext([safeInset(ring, 0.05)], -0.15, 0.95), fid);
    LMK.put(matTvriConcrete, ext([safeInset(ring, 0.15)], 0.95, podH), fid);
    LMK.put(matTvriGlass,    ext([safeInset(ring, 0.60)], 1.2, podH - 0.9), fid);
    LMK.put(matTvriNavy,     ext([safeInset(ring, 0.08)], podH - 0.75, podH + 0.15), fid);
    /* Kanopi drop-off lobi selatan GPO tepat di celah trotoar w1389275289 (z = 3271..3274.2) */
    const fGpoEnt = frame(-2906.0, 3272.6, 0);
    LMK.put(matTvriConcrete, box(fGpoEnt, 0, 0, 4.45, 13.5, 0.55, 3.8), fid);
    LMK.put(matTvriNavy,     box(fGpoEnt, 0, 1.85, 4.40, 13.7, 0.62, 0.24), fid);
    LMK.put(matWarmAmber,    box(fGpoEnt, 0, 0, 4.32, 11.4, 0.14, 2.6), fid);
    for (const du of [-5.8, 5.8]) LMK.put(matSencyAcp, cyl(-2906.0 + du, 3274.0, 0.1, 4.4, 0.22, 0.20, 8), fid);

    /* Badan Menara 12 Lantai Oktagonal GPO TVRI: kaca biru-perak + sabuk lantai perak + pilaster struktural sudut */
    LMK.put(matTvriGlass,    ext([safeInset(ring, 0.95)], podH, H - 2.6), fid);
    for (let y = podH + 2.8; y <= H - 3.0; y += 3.35) {
      LMK.put(matTvriConcrete, ext([safeInset(ring, 0.42)], y, y + 0.68), fid);
    }
    /* Pilaster vertikal oktagonal tiap sisi luar ring agar fasad GPO berdimensi 3D nyata */
    for (const e of edges(ring, 5.5)) {
      for (const t of [0.10, 0.50, 0.90]) {
        LMK.put(matTvriConcrete, box(e.fr, t * e.l, -0.42, podH, 0.78, H - podH - 1.6, 0.95), fid);
      }
    }
    /* Mahkota biru tua TVRI + atap gelap reses + penthouse mekanikal + 2 parabola relay + menara UHF 14 m */
    LMK.put(matTvriNavy,     hollowParapet(ring, H - 2.6, H + 0.6, 0.0, 1.35), fid);
    const ry = putCleanRoof(ring, H, matTvriConcrete, matRoofDark, fid, 1.85, 1.45, 0.0);
    LMK.put(matTvriConcrete, box(frame(cx, cz, 0), 0, 0, ry, 14.5, 3.2, 14.5), fid);
    LMK.put(matRoofDark,     box(frame(cx, cz, 0), 0, 0, ry + 3.15, 13.0, 0.25, 13.0), fid);
    for (const [dx, dz] of [[-5.0, 3.2], [5.0, -3.2]]) {
      LMK.put(matGbkSteel, cyl(cx + dx, cz + dz, ry + 3.2, 1.8, 0.24, 0.18, 6), fid);
      const gD = new THREE.SphereGeometry(1.65, 12, 7, 0, Math.PI * 2, 0, Math.PI * 0.36);
      gD.rotateX(0.75); gD.translate(cx + dx, ry + 5.2, cz + dz);
      LMK.put(matWhiteClean, gD, fid);
    }
    /* Menara antena relay merah-putih atap GPO + lampu suar aviasi */
    LMK.put(matTvriMastRed, cyl(cx, cz, ry + 3.2, 7.2, 0.42, 0.26, 8), fid);
    LMK.put(matWhiteClean,  cyl(cx, cz, ry + 10.4, 7.0, 0.26, 0.10, 8), fid);
    LMK.put(matRedBeacon,   new THREE.SphereGeometry(0.42, 8, 6).translate(cx, ry + 17.6, cz), fid);

    /* Logo resmi TVRI 2019 bercahaya di mahkota Selatan (menghadap Jl. Gerbang Pemuda & SPARK) & Barat (menghadap Menara TVRI) */
    mountLogoOnFrame(ctx, frame(cx, cz, 0), 0, 16.55, H - 0.2, 11.4, 4.4, 0, logoTvriFascia, {
      mat: matTvriNavy, depth: 0.42, fid, label: 'GPO TVRI South Crown',
    });
    mountLogoOnFrame(ctx, frame(cx, cz, 0), -16.55, 0, H - 0.2, 11.4, 4.4, -Math.PI * 0.5, logoTvriFascia, {
      mat: matTvriNavy, depth: 0.42, fid, label: 'GPO TVRI West Crown',
    });
  });

  /* GEDUNG PUSAT PRODUKSI SIARAN TVRI — GPPS (w228377017, 132x113.5 m, own:true — ZERO overlap OSM!) */
  addDet('w228377017', ({ fid, ring }) => {
    ctx.LMSKIP?.add('w1389285120');
    const H = 18.5;
    const southAng = Math.atan2(-22.5, 89.5); // tepat sejajar fasad selatan GPPS menghadap Jl. Gerbang Pemuda (-0.246 rad)
    /* Inti kaca reses nyata (0.58 m di belakang spandrel!) + sabuk lantai beton modernis 1982 + sirip brise-soleil 3D! */
    LMK.put(matAndesite,     ext([safeInset(ring, 0.08)], -0.15, 1.35), fid);
    LMK.put(matTvriGlass,    ext([safeInset(ring, 0.58)], 1.35, H - 1.5), fid);
    for (const [y0, y1] of [[1.35, 2.35], [5.45, 6.85], [9.85, 11.25], [14.25, 16.45]]) {
      LMK.put(matTvriConcrete, ext([safeInset(ring, 0.10)], y0, y1), fid);
    }
    LMK.put(matTvriNavy,     hollowParapet(ring, H - 2.05, H - 0.45, 0.04, 0.95), fid);
    /* Sirip brise-soleil beton vertikal modernis di tepi panjang dinding eksterior GPPS */
    for (const e of edges(ring, 14)) {
      const nFin = Math.max(5, Math.floor(e.l / 4.2));
      for (let k = 1; k < nFin; k++) {
        LMK.put(matTvriConcrete, box(e.fr, (k / nFin) * e.l, -0.32, 1.35, 0.42, H - 2.4, 0.72), fid);
      }
    }
    const ry = putCleanRoof(ring, H, matTvriConcrete, matRoofDark, fid, 1.30, 1.55, 0.0);

    /* Monitor atap akustik Studio 5/8 & ruang newsroom (dark-slate louvered studio roofs + HVAC racks + 6 uplink dishes!) */
    const safeRoof = safeInset(ring, 4.5);
    const roofMonitors = [
      [-3062.0, 3236.0, 28.0, 14.0, 3.0],
      [-3054.0, 3272.0, 32.0, 16.0, 3.2],
      [-3004.0, 3260.0, 34.0, 16.0, 3.0],
      [-3032.0, 3246.0, 22.0, 11.0, 2.3],
    ];
    for (const [mx, mz, mL, mW, mH] of roofMonitors) {
      if (!inRing(mx, mz, safeRoof)) continue;
      const fM = frame(mx, mz, southAng);
      LMK.put(matTvriSlate,    box(fM, 0, 0, ry, mL, mH, mW), fid);
      LMK.put(matRoofDark,     box(fM, 0, 0, ry + mH, mL + 0.5, 0.42, mW + 0.5), fid);
      LMK.put(matTvriConcrete, box(fM, 0, 0, ry + mH - 0.18, mL + 0.7, 0.22, mW + 0.7), fid);
      LMK.put(matGbkGlass,     box(fM, 0, 0, ry + mH * 0.45, mL + 0.22, mH * 0.34, mW * 0.82), fid);
      /* Ribbed dark standing-seam acoustic roof strips & chiller louver vents (ZERO stark blank white cubes!) */
      for (let ru = -mL * 0.40; ru <= mL * 0.40; ru += 4.2) {
        LMK.put(matGbkSteel, box(fM, ru, 0, ry + mH + 0.42, 0.28, 0.16, mW * 0.94), fid);
      }
    }
    /* 6 Antena Parabola C-Band / Ku-Band Uplink Satelit TVRI putih bersih + pedestal & feedhorn */
    const dishSpots = [
      [-2984.0, 3242.0, 2.9], [-2994.0, 3240.0, 2.5], [-2982.0, 3255.0, 3.1],
      [-2992.0, 3278.0, 2.7], [-2980.0, 3275.0, 2.4], [-3024.0, 3280.0, 2.6],
    ];
    for (const [dx, dz, dr] of dishSpots) {
      if (!inRing(dx, dz, safeRoof)) continue;
      LMK.put(matTvriSlate,  cyl(dx, dz, ry, 2.35, 0.56, 0.40, 8), fid);
      const gDish = new THREE.SphereGeometry(dr, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.38);
      gDish.rotateX(0.68); gDish.rotateY(0.45);
      gDish.translate(dx, ry + 2.35 + dr * 0.62, dz);
      LMK.put(matWhiteClean, gDish, fid);
      LMK.put(matGbkSteel,   cyl(dx + 0.4, dz + 0.6, ry + 2.5, dr * 0.85, 0.08, 0.06, 6), fid);
    }

    /* PORTIKO LOBI UTAMA SELATAN GPPS TVRI tepat di ceruk OSM (-3018.2, 3297.8) menghadap bundaran drop-off w1389275322! */
    const fLob = frame(-3018.0, 3299.6, southAng);
    LMK.put(matAndesite,     box(fLob, 0, 1.8, 0.04, 24.0, 0.42, 6.2), fid);
    LMK.put(matTvriGlass,    box(fLob, 0, -0.5, 0.45, 20.5, 7.6, 2.4), fid);
    LMK.put(matTvriConcrete, box(fLob, 0, 2.5, 5.35, 22.8, 0.72, 6.4), fid);
    LMK.put(matTvriNavy,     box(fLob, 0, 5.65, 5.28, 23.0, 0.85, 0.30), fid);
    LMK.put(matWarmAmber,    box(fLob, 0, 2.4, 5.18, 19.6, 0.16, 4.4), fid);
    for (const du of [-9.6, -3.4, 3.4, 9.6]) {
      const [px, pz] = fLob.P(du, 4.9);
      LMK.put(matTvriConcrete, cyl(px, pz, 0.40, 5.0, 0.34, 0.30, 10), fid);
    }
    /* Logo Resmi TVRI 2019 terpasang bersih DI DEPAN sirip brise-soleil pada Kanopi Lobi & 2 Sayap Selatan GPPS! */
    mountLogoOnFrame(ctx, fLob, 0, 5.95, 6.45, 10.8, 4.1, 0, logoTvriFascia, {
      mat: matTvriNavy, depth: 0.34, fid, label: 'GPPS TVRI Lobby Canopy',
    });
    const fWingE = frame(-2989.0, 3294.0, southAng);
    mountLogoOnFrame(ctx, fWingE, 0, 0.82, 16.4, 14.0, 5.3, 0, logoTvriFascia, {
      mat: matTvriNavy, depth: 0.45, fid, label: 'GPPS TVRI East South Wing',
    });
    const fWingW = frame(-3046.0, 3308.6, southAng);
    mountLogoOnFrame(ctx, fWingW, 0, 0.82, 16.4, 19.5, 4.3, 0, signTvriGpps, {
      mat: matTvriNavy, depth: 0.45, fid, label: 'GPPS TVRI West South Wing',
    });
  });

  /* GEDUNG TVRI JAKARTA & NEWSROOM (w228377018, 16x77 m, h=9.5 m) — sayap penghubung antara Menara TVRI, GPPS & GPO */
  addDet('w228377018', ({ fid, cx, cz, ring }) => {
    const H = 9.5;
    LMK.put(matAndesite,     ext([safeInset(ring, 0.08)], -0.15, 0.95), fid);
    LMK.put(matTvriGlass,    ext([safeInset(ring, 0.50)], 0.95, H - 0.85), fid);
    for (const [y0, y1] of [[0.95, 1.75], [4.55, 5.45], [8.10, 8.85]]) {
      LMK.put(matTvriConcrete, ext([safeInset(ring, 0.10)], y0, y1), fid);
    }
    for (const e of edges(ring, 20)) {
      const nM = Math.max(6, Math.floor(e.l / 5.5));
      for (let k = 1; k < nM; k++) LMK.put(matTvriConcrete, box(e.fr, (k / nM) * e.l, -0.26, 0.95, 0.36, H - 1.5, 0.56), fid);
    }
    LMK.put(matTvriNavy,     hollowParapet(ring, H - 1.05, H - 0.15, 0.04, 0.85), fid);
    const ry = putCleanRoof(ring, H, matTvriConcrete, matRoofDark, fid, 0.85, 1.15, 0.0);
    for (const dz of [-20, 0, 20]) LMK.put(matTvriSlate, box(frame(cx, cz + dz, 0), 0, 0, ry, 7.2, 1.4, 5.4), fid);
    mountLogoFlushOnRing(ctx, safeInset(ring, 0.08), cx, cz, 0, 1, 7.6, 12.6, 2.9, signTvriJakarta, {
      off: 0.45, backing: { mat: matTvriNavy, depth: 0.42, fid }, label: 'TVRI Jakarta South',
    });
  });

  /* GEDUNG AUDITORIUM & PENUNJANG UTARA TVRI (w1389275300, w496025666, w496025668, w496025669, w496025670) */
  for (const [tid, tH, hasMonitor] of [
    ['w1389275300', 10.5, true],
    ['w496025666',  8.0,  false],
    ['w496025668',  6.5,  false],
    ['w496025669',  6.5,  false],
    ['w496025670',  8.5,  false],
  ]) {
    addDet(tid, ({ fid, cx, cz, ring }) => {
      LMK.put(matAndesite,     ext([safeInset(ring, 0.08)], -0.15, 0.90), fid);
      LMK.put(matTvriGlass,    ext([safeInset(ring, 0.48)], 0.90, tH - 0.85), fid);
      LMK.put(matTvriConcrete, ext([safeInset(ring, 0.10)], 0.90, 1.70), fid);
      for (let y = 4.4; y < tH - 1.2; y += 3.35) LMK.put(matTvriConcrete, ext([safeInset(ring, 0.10)], y, y + 0.72), fid);
      LMK.put(matTvriSlate,    hollowParapet(ring, tH - 1.0, tH - 0.18, 0.04, 0.80), fid);
      const ry = putCleanRoof(ring, tH, matTvriConcrete, matRoofDark, fid, 0.75, 1.10, 0.0);
      if (hasMonitor) {
        LMK.put(matTvriSlate, box(frame(cx, cz, 0), 0, 0, ry, 24.0, 2.2, 14.0), fid);
        LMK.put(matCyanGlass, box(frame(cx, cz, 0), 0, 0, ry + 0.8, 24.4, 0.9, 12.0), fid);
      }
    });
  }

  /* POS PENGAMANAN & GERBANG UTAMA LPP TVRI (w1389275312, w1389275313, w1390073982) di tepi Jl. Gerbang Pemuda */
  for (const gid of ['w1389275312', 'w1389275313', 'w1390073982']) {
    addDet(gid, ({ fid, ring }) => {
      const H = 4.4;
      LMK.put(matAndesite,     ext([safeInset(ring, 0.08)], -0.10, 0.80), fid);
      LMK.put(matTvriConcrete, ext([safeInset(ring, 0.60)], 0.80, H - 0.4), fid);
      LMK.put(matTvriGlass,    ext([safeInset(ring, 0.10)], 1.15, 3.0), fid);
      LMK.put(matTvriNavy,     ext([scaleR(ring, 1.12)], H - 0.55, H + 0.10), fid);
      LMK.put(matTvriConcrete, ext([scaleR(ring, 1.16)], H + 0.05, H + 0.35), fid);
    });
  }

  /* KOMPLEKS KEMENTERIAN LHK / MANGGALA WANABAKTI (ALL 9 BUILDINGS — ZERO Z-FIGHTING, CONCAVE-SAFE!)
     - Strict height staggering across all touching/overlapping OSM polygons:
       Blok VII (64m), Blok I KLHK (58m), Blok IV Y-Wing (32m), Auditorium Soedjarwo (18.5m),
       Parkir Utara (16.5m), Blok II Podium (13.5m), Museum Kehutanan (13.0m), Annex Timur (11.0m), Blok V (9.8m)! */
  for (const [id, H, isKlhkMain, isTower, podH] of [
    ['w367730783', 58.0, true,  true,  8.2], // KLHK Blok I Main Tower (helipad + forestry green crown!)
    ['w1378249879', 64.0, false, true,  6.8], // Gedung VII Tower (staggered podium & crown!)
    ['w1378249878', 32.0, false, false, 7.4], // Gedung IV Y-shaped Wing
    ['w1378249877', 18.5, false, false, 5.4], // Auditorium Dr. Ir. Soedjarwo (5m above Gedung II!)
    ['w496025644',  13.5, false, false, 4.0], // Gedung II Courtyard Podium
    ['w1378249876', 9.8,  false, false, 2.8], // Gedung V Connector Wing (strictly below Gedung II & Museum!)
  ]) {
    addDet(id, ({ fid, cx, cz, ring, f, o }) => {
      LMK.put(matKlhkCream, ext([safeInset(ring, 0.15)], -0.15, podH), fid);
      LMK.put(matDprBronze, ext([safeInset(ring, 1.35)], podH, H - 1.5), fid);
      for (let y = podH + 2.6; y <= H - 2.0; y += 3.6) {
        LMK.put(matKlhkCream, ext([safeInset(ring, 0.45)], y, y + 0.85), fid);
      }
      /* Deep vertical precast brise-soleil mullions across KLHK Y-wing & towers (eliminates flat striped look!) */
      for (const e of edges(ring, 10.0)) {
        const nM = Math.max(3, Math.floor(e.l / 4.8));
        for (let k = 1; k < nM; k++) {
          LMK.put(matKlhkCream, box(e.fr, (k / nM) * e.l, -0.32, podH, 0.46, H - podH - 1.4, 0.64), fid);
        }
      }
      /* Parapet berongga concave-safe + atap gelap reses 0.55 m di bawah H (ZERO coplanar Z-fighting!) */
      const ry = putCleanRoof(ring, H, isTower ? matDprShell : matKlhkCream, matRoofDark, fid, isTower ? 2.2 : 1.15, 1.65, 0.0);
      if (isKlhkMain) {
        LMK.put(matKlhkCream, hollowParapet(ring, H - 1.8, H + 0.55, 0.0, 1.2), fid);
        LMK.put(matRoofDark,  cyl(cx, cz, ry, 0.25, 8.2, 8.2, 20), fid);
        LMK.put(w1Champ,      new THREE.TorusGeometry(6.2, 0.22, 6, 20).rotateX(Math.PI * 0.5).translate(cx, ry + 0.30, cz), fid);
        /* Manggala Wanabakti Jl. Gatot Subroto open two-tiered clipped green hedge berm + red/charcoal brick sidewalk
           + Halte MPR 2 yellow tubular steel bus shelter (VERIFIED step_70.png & step_159.png May 2025!) */
        const fMw = frame(-2885.0, 2442.0, DPR_MAIN_GATE.a);
        LMK.put(matDprPaverG,   box(fMw, 0, -1.6, -0.05, 148.0, 0.16, 2.8), fid);
        LMK.put(matDprTactile,  box(fMw, 0, -2.5,  0.11, 146.0, 0.02, 0.32), fid);
        for (let bu = -70; bu <= 70; bu += 3.2) {
          LMK.put(matDprMuralRed, box(fMw, bu, -1.5, 0.115, 0.92, 0.015, 1.85), fid);
          LMK.put((Math.round(bu) & 1) ? matKanstinBlkS : matDprWhite, box(fMw, bu, -3.05, 0.06, 1.4, 0.16, 0.26), fid);
        }
        /* Two-tiered stepped clipped emerald hedge berm backing the sidewalk (no high iron fence!) */
        LMK.put(matHedgeGrn,  box(fMw, 0, 0.4,  0.08, 144.0, 0.95, 1.15), fid);
        LMK.put(matHedgeDark, box(fMw, 0, 1.7,  0.08, 144.0, 1.65, 1.35), fid);
        /* Halte MPR 2 yellow tubular steel bus shelter near the DPR NW boundary */
        LMK.put(matDprGold,   box(fMw, 62.0, -1.4, 2.75, 9.2, 0.16, 2.1), fid);
        for (const dp of [58.0, 62.0, 66.0]) LMK.put(matDprGold, cyl(...fMw.P(dp, -1.0), 0.12, 2.65, 0.075, 0.07, 6), fid);
      } else if (id === 'w1378249877') {
        /* Auditorium Soedjarwo ribbed clerestory skylight monitor */
        const uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
        LMK.put(matKlhkCream, box(f, uM, vM, ry, Math.min(36, o.L * 0.38), 2.8, Math.min(20, o.W * 0.32)), fid);
        LMK.put(matCyanGlass, box(f, uM, vM, ry + 0.6, Math.min(37, o.L * 0.39), 1.4, Math.min(20.6, o.W * 0.33)), fid);
        LMK.put(matDprShell,  box(f, uM, vM, ry + 2.8, Math.min(38, o.L * 0.40), 0.55, Math.min(22, o.W * 0.35)), fid);
      } else if (isTower || id === 'w1378249878') {
        const uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
        const pH = isTower ? 3.4 : 2.6;
        LMK.put(matKlhkCream, box(f, uM, vM, ry, Math.min(20, o.L * 0.28), pH, Math.min(12, o.W * 0.22)), fid);
        LMK.put(matRoofDark,  box(f, uM, vM, ry + pH - 0.02, Math.min(18, o.L * 0.25), 0.26, Math.min(10, o.W * 0.19)), fid);
      }
    });
  }
  /* MUSEUM KEHUTANAN IR. DJAMALUDIN SURYOHADIKUSUMO (w496025643 — sculpted 8-petal floral pavilion + teak-terracotta polyLimasan roof + glowing skylight lantern!) */
  addDet('w496025643', ({ fid, cx, cz, ring }) => {
    const H = 9.2;
    LMK.put(matKlhkCream, ext([safeInset(ring, 0.15)], -0.15, 2.2), fid);
    LMK.put(matDprBronze, ext([safeInset(ring, 0.85)], 2.2, H - 0.8), fid);
    LMK.put(matKlhkCream, ext([safeInset(ring, 0.10)], H - 1.1, H + 0.35), fid);
    LMK.put(matPsTerra,   polyLimasan(ring, H + 0.30, 3.8, 0.65, 7.5, 4), fid);
    LMK.put(matCyanGlass, cyl(cx, cz, H + 3.6, 2.1, 6.2, 5.4, 16), fid);
    LMK.put(matDprShell,  cyl(cx, cz, H + 5.7, 1.35, 6.6, 1.2, 16), fid);
  });
  /* GEDUNG PARKIR & WING UTARA KLHK (w367730782 — inset cleanly off retention pond edge, structural cream columns,
     forestry green vertical louver fins, shadowed parking decks & rooftop solar carport canopies!) */
  addDet('w367730782', ({ fid, ring, f, o, cx, cz }) => {
    const H = 16.5;
    const rClean = safeInset(ring, 1.4) || ring;
    LMK.put(matAndesite, ext([rClean], -0.15, 0.90), fid);
    LMK.put(matRoofDark, ext([safeInset(rClean, 1.3)], 0.90, H - 0.7), fid);
    for (let y = 0.90; y <= H - 1.4; y += 3.25) {
      LMK.put(matKlhkCream, ext([safeInset(rClean, 0.12)], y, y + 1.08), fid);
      LMK.put(matDprShell,  ext([safeInset(rClean, 0.38)], y + 1.12, y + 1.42), fid);
    }
    for (const e of edges(rClean, 5.5)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 1.8; s < e.l - 1.0; s += 4.4) {
        LMK.put(matKlhkCream, box(e.fr, s, -0.34 * outS, 0.90, 0.62, H - 0.8, 0.72), fid);
      }
    }
    const ry = putCleanRoof(rClean, H, matKlhkCream, matRoofDark, fid, 1.0, 1.35, 0.0);
    const uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
    /* Screened louvered chiller penthouse + twin solar carport banks on parking deck */
    LMK.put(matRoofDark,  box(f, uM, vM, ry, Math.min(20, o.L * 0.28), 2.4, Math.min(11, o.W * 0.22)), fid);
    LMK.put(matDprShell,  box(f, uM, vM, ry + 2.38, Math.min(20.6, o.L * 0.29), 0.26, Math.min(11.6, o.W * 0.23)), fid);
    for (const sv of [-1, 1]) {
      LMK.put(matDprSolarPv, box(f, uM, vM + sv * Math.min(16, o.W * 0.28), ry + 2.2, Math.min(34, o.L * 0.48), 0.16, 7.5), fid);
      LMK.put(matGbkSteel,   box(f, uM, vM + sv * Math.min(16, o.W * 0.28), ry, Math.min(30, o.L * 0.42), 2.2, 0.35), fid);
    }
  });
  /* MASJID AL-IKHLAS & ANNEX TIMUR MANGGALA WANABAKTI (w367730780 — staggered 11 m Limasan pavilion!) */
  addDet('w367730780', ({ fid, ring }) => {
    const H = 7.8;
    LMK.put(matKlhkCream, ext([safeInset(ring, 0.15)], -0.15, H), fid);
    LMK.put(matDprBronze, ext([safeInset(ring, 0.75)], 2.0, H - 1.2), fid);
    LMK.put(matPsTerra,   polyLimasan(ring, H - 0.05, 3.2, 0.50, 5.2, 4), fid);
  });

  /* =========================================================================
     1B) GERBANG UTAMA IKONIK (8 PILAR TRAVERTIN BERKUBAH HIJAU — PHOTO #4!),
         PAGAR KELILING ZERO-OVERLAP, TAMAN BUNDAR, PARKIRAN VIP BERATAP,
         & PENGHIJAUAN 220+ POHON FISIK KOMPLEKS PARLEMEN DPR/MPR/DPD RI!
     ========================================================================= */
  {
    const gateMain = DPR_GATES.main.at;
    const gateBack = DPR_GATES.pancasila.at;
    const fidF = addFeat('m', { id: 'dpr_perimeter_fence_gate', n: 'Gerbang Utama & Pagar Kompleks DPR/MPR RI', t: 'government', h: 6.2 }, gateMain, 18);

    /* Hanya cek jalan protokol EKSTERNAL + gedung agar driveway internal DPR tidak melubangi pagar keliling! */
    const extRoads = (ROADS || []).filter(rd => {
      const p0 = rd.pl?.p?.[0];
      if (!p0 || p0[0] < -3550 || p0[0] > -2400 || p0[1] < 2450 || p0[1] > 3420) return false;
      if (rd.r?.y || rd.r?.c === 'footway' || rd.r?.c === 'path') return false;
      return /Gatot Subroto|Tol Dalam Kota|Tentara Pelajar|Lapangan Tembak|Gerbang Pemuda/i.test(rd.r?.n || '') ||
        rd.r?.c === 'motorway' || rd.r?.c === 'trunk' || rd.r?.c === 'primary' || rd.r?.c === 'secondary';
    });
    const dprBldgs = (REC?.b || []).filter(b => b._bb && b._bb[2] > -3460 && b._bb[0] < -2550 && b._bb[3] > 2500 && b._bb[1] < 3220);
    const hitsExtRoadOrBld = (x, z, pad = 2.4) => {
      for (const rd of extRoads) {
        const pts = rd.pl.p, hw = (rd.r.w || 6) * 0.5 + pad;
        for (let i = 0; i < pts.length - 1; i++) {
          const ax = pts[i][0], az = pts[i][1], bx = pts[i + 1][0], bz = pts[i + 1][1];
          const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
          const u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
          const ex = ax + dx * u - x, ez = az + dz * u - z;
          if (ex * ex + ez * ez < hw * hw) return true;
        }
      }
      for (const b of dprBldgs) {
        const bb = b._bb;
        if (x >= bb[0] - 2.0 && x <= bb[2] + 2.0 && z >= bb[1] - 2.0 && z <= bb[3] + 2.0 && b._ring && inRing(x, z, b._ring)) return true;
      }
      return false;
    };

    /* Perimeter grammar, two styles read from Street View:
       - 'front' (Jl. Gatot Subroto, May 2025 / Nov 2024): 0.95 m white plinth on a stepped skirting, 0.55 m white posts
         with a base block and two-step cap about 5 m apart, open black bar panel with three rails and small spear tips.
       - 'gelora' (Jl. Gelora / Lapangan Tembak, May 2025): same white plinth and posts, but the bar panel is backed by a
         black steel sheet up to the mid rail and every bar ends in a bronze spear tip above the top rail.
       Posts sit at bay joints, so a run clipped by a building or gate still ends on a post. */
    const buildFenceRun = (pts, style, gateSpans = []) => {
      const gel = style === 'gelora';
      const post = (x, z, ang) => {
        const fr = frame(x, z, ang);
        LMK.put(matDprWhite, box(fr, 0, 0, -0.15, 0.72, 0.42, 0.72), fidF);
        LMK.put(matDprWhite, box(fr, 0, 0, 0.27, 0.56, 2.43, 0.56), fidF);
        LMK.put(matDprWhite, box(fr, 0, 0, 2.70, 0.70, 0.10, 0.70), fidF);
        LMK.put(matDprWhite, box(fr, 0, 0, 2.80, 0.62, 0.12, 0.62), fidF);
        LMK.put(matDprWhite, box(fr, 0, 0, 2.92, 0.40, 0.14, 0.40), fidF);
      };
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
        const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
        if (L < 1.5) continue;
        const ux = dx / L, uz = dz / L, ang = Math.atan2(dz, dx);
        const nBay = Math.max(1, Math.round(L / 5.0)), step = L / nBay;
        let prevOk = false;
        for (let b = 0; b < nBay; b++) {
          const s0 = b * step, sMid = s0 + step * 0.5;
          const mx = ax + ux * sMid, mz = az + uz * sMid;
          const ok = !gateSpans.some(([gx, gz, gr]) => Math.hypot(mx - gx, mz - gz) < gr) &&
            !hitsExtRoadOrBld(mx, mz, 1.6) && !hitsExtRoadOrBld(ax + ux * s0, az + uz * s0, 1.2) && !hitsExtRoadOrBld(ax + ux * (s0 + step), az + uz * (s0 + step), 1.2);
          if (ok) {
            const frB = frame(mx, mz, ang), len = step - 0.56;
            LMK.put(matDprWhite, box(frB, 0, 0, -0.15, step, 0.27, 0.46), fidF);
            LMK.put(matDprWhite, box(frB, 0, 0, 0.12, step, 0.70, 0.34), fidF);
            LMK.put(matDprWhite, box(frB, 0, 0, 0.82, step + 0.02, 0.08, 0.42), fidF);
            LMK.put(matDprIron, box(frB, 0, 0, 0.98, len, 0.06, 0.06), fidF);
            LMK.put(matDprIron, box(frB, 0, 0, gel ? 1.70 : 1.62, len, 0.05, 0.05), fidF);
            LMK.put(matDprIron, box(frB, 0, 0, 2.40, len, 0.06, 0.06), fidF);
            if (gel) LMK.put(matDprIron, box(frB, 0, 0.05, 1.02, len, 0.70, 0.015), fidF);
            const pitch = gel ? 0.13 : 0.17;
            const nBar = Math.max(2, Math.floor(len / pitch)), bp = len / nBar;
            for (let k = 0; k < nBar; k++) {
              const du = -len * 0.5 + bp * (k + 0.5);
              LMK.put(matDprIron, box(frB, du, 0, 0.90, 0.028, 1.62, 0.028), fidF);
              const [tx, tz] = frB.P(du, 0);
              LMK.put(gel ? w1Bronze : w1Champ, cyl(tx, tz, 2.52, gel ? 0.16 : 0.10, 0.0, gel ? 0.032 : 0.024, 4), fidF);
            }
            if (!gel && Math.abs(Math.sin(ang - DPR_MAIN_GATE.a)) < 0.26) {
              /* Gatot Subroto sidewalk outside the fence: 0.8 m grass margin, 2.4 m grey paver walk with red header
                 bands every 2.5 m and a yellow tactile strip on the kerb side (Street View May 2025) */
              const out = inDprPrecinct(mx - uz * 2, mz + ux * 2) ? -1 : 1;
              LMK.put(matDprPaverG, box(frB, 0, out * 2.0, -0.05, step, 0.15, 2.4), fidF);
              LMK.put(matDprTactile, box(frB, 0, out * 2.85, 0.106, step, 0.022, 0.3), fidF);
              for (let bu = -step * 0.5 + 1.25; bu < step * 0.5; bu += 2.5) LMK.put(matDprMuralRed, box(frB, bu, out * 1.75, 0.106, 0.6, 0.022, 1.8), fidF);
            }
            if (!prevOk) post(ax + ux * s0, az + uz * s0, ang);
            post(ax + ux * (s0 + step), az + uz * (s0 + step), ang);
          }
          prevOk = ok;
        }
      }
    };

    /* Fence runs come from dpr-precinct-plan.js: Gatot Subroto frontage (VERIFIED), continuous Jl. Lapangan Tembak /
       Jl. Gelora verge continuing past Gerbang Pancasila down to z=3305 (VERIFIED Street View May 2025), SE forest
       edge and north boundary. Pass all 3 west openings (Gerbang Pancasila, Gelora service gate, Sport Centre gate). */
    const westRd = (REC?.r || []).find(r => r.id === DPR_WEST_ROAD_ID);
    const westGateSpans = [
      [DPR_GATES.pancasila.at[0],     DPR_GATES.pancasila.at[1],     DPR_GATES.pancasila.half],
      [DPR_GATES.geloraService.at[0], DPR_GATES.geloraService.at[1], DPR_GATES.geloraService.half + 1.8],
      [DPR_GATES.sportCentre.at[0],   DPR_GATES.sportCentre.at[1],   DPR_GATES.sportCentre.half + 1.2],
    ];
    for (const run of dprFenceRuns(westRd ? pts2(westRd.p) : null, (() => { const nr = (REC?.r || []).find(r => r.id === DPR_NORTH_ROAD_ID); return nr ? pts2(nr.p) : null; })())) {
      buildFenceRun(run.p, run.id.startsWith('front') ? 'front' : 'gelora', run.id === 'west' ? westGateSpans : []);
    }

    /* GERBANG UTAMA DPR/MPR RI (1:1 PHOTO #4 — SEJAJAR JL. GATOT SUBROTO & TOL DALAM KOTA!)
       8 Pilar Batu Travertin berkubah kecil hijau + Pagar Besi Hitam Tinggi Tertutup Rapi + Pos Pamdal + LED Videotron! */
    {
      const gAng = DPR_MAIN_GATE.a;
      const frG = frame(gateMain[0], gateMain[1], gAng); // +u = SE, -u = NW, -v = NE (ke Tol!), +v = SW (ke dalam DPR!)
      /* Apron granit bulevar demonstrasi & jalur masuk kembar (bebas aspal Jl. Gatot Subroto!) */
      LMK.put(matDprPave, box(frG, 1.5, -4.2, 0.04, 65.0, 0.14, 15.0), fidF);

      /* Pier pairs per DPR_MAIN_GATE (Street View Nov 2024): dark granite base, brown granite shaft with vertical
         reveals, white panelled lantern block with cornice, sage dome. Each pair shares a granite spine wall. */
      const PW = DPR_MAIN_GATE.pierW;
      const pier = (pu) => {
        const [px, pz] = frG.P(pu, 0);
        LMK.put(matAndesite,      box(frG, pu, 0, -0.15, PW + 0.3, 0.75, PW + 0.3), fidF);
        LMK.put(matDprGranite,    box(frG, pu, 0, 0.60, PW, 3.10, PW), fidF);
        for (const s of [-1, 1]) {
          LMK.put(matAndesite, box(frG, pu + s * PW * 0.22, -PW * 0.5 - 0.01, 0.95, 0.06, 2.5, 0.04), fidF);
          LMK.put(matAndesite, box(frG, pu + s * PW * 0.22, PW * 0.5 + 0.01, 0.95, 0.06, 2.5, 0.04), fidF);
        }
        LMK.put(matDprWhite,      box(frG, pu, 0, 3.70, PW + 0.16, 0.14, PW + 0.16), fidF);
        LMK.put(matDprWhite,      box(frG, pu, 0, 3.84, PW - 0.10, 1.30, PW - 0.10), fidF);
        for (const s of [-1, 1]) {
          LMK.put(matDprTravertine, box(frG, pu, s * (PW * 0.5 - 0.04), 4.06, PW * 0.6, 0.86, 0.04), fidF);
          LMK.put(matDprTravertine, box(frG, pu + s * (PW * 0.5 - 0.04), 0, 4.06, 0.04, 0.86, PW * 0.6), fidF);
        }
        LMK.put(matDprWhite,      box(frG, pu, 0, 5.14, PW + 0.22, 0.12, PW + 0.22), fidF);
        LMK.put(matDprWhite,      box(frG, pu, 0, 5.26, PW + 0.04, 0.10, PW + 0.04), fidF);
        LMK.put(matDprShell, new THREE.SphereGeometry(PW * 0.56, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(1, 0.62, 1).translate(px, 5.34, pz), fidF);
        LMK.put(matDprWhite, cyl(px, pz, 5.34 + PW * 0.33, 0.12, 0.10, 0.14, 8), fidF);
      };
      for (const [u0, u1] of DPR_MAIN_GATE.pairs) {
        pier(u0); pier(u1);
        const uc = (u0 + u1) * 0.5, gap = Math.abs(u0 - u1) - PW;
        LMK.put(matDprGranite, box(frG, uc, 0, -0.15, gap + 0.02, 3.55, PW * 0.6), fidF);
        LMK.put(matDprWhite,   box(frG, uc, 0, 3.40, gap + 0.02, 0.12, PW * 0.7), fidF);
      }
      for (const [u0, u1] of DPR_MAIN_GATE.walls) {
        LMK.put(matAndesite,   box(frG, (u0 + u1) * 0.5, 0, -0.15, u1 - u0, 0.6, 1.0), fidF);
        LMK.put(matDprGranite, box(frG, (u0 + u1) * 0.5, 0, 0.45, u1 - u0, 2.55, 0.8), fidF);
        LMK.put(matDprWhite,   box(frG, (u0 + u1) * 0.5, 0, 3.00, u1 - u0 + 0.1, 0.12, 0.92), fidF);
      }
      /* Gate leaves: black square-section frame, grid of verticals at 0.11 m with three rails, hinged leaves meeting
         on a centre stile; the median opening holds a low screen between two slim white columns instead. */
      for (const op of DPR_MAIN_GATE.openings) {
        const w = op.u1 - op.u0, uc = (op.u0 + op.u1) * 0.5;
        if (op.kind === 'median') {
          for (const cu of [op.u0 + w * 0.3, op.u1 - w * 0.3]) {
            const [cx, cz] = frG.P(cu, 0);
            LMK.put(matDprWhite, cyl(cx, cz, -0.15, 4.4, 0.24, 0.28, 12), fidF);
            LMK.put(matDprWhite, cyl(cx, cz, 4.25, 0.18, 0.34, 0.26, 12), fidF);
          }
          LMK.put(matDprIron, box(frG, uc, 0, 0.30, w, 0.06, 0.06), fidF);
          LMK.put(matDprIron, box(frG, uc, 0, 2.95, w, 0.06, 0.06), fidF);
          for (let du = op.u0 + 0.12; du < op.u1 - 0.06; du += 0.16) LMK.put(matDprIron, box(frG, du, 0, 0.30, 0.03, 2.7, 0.03), fidF);
          LMK.put(matDprLawn, box(frG, uc, 1.4, 0.04, w, 0.22, 2.6), fidF);
          continue;
        }
        const H = 3.6;
        for (const y of [0.10, 1.25, 2.45, H - 0.12]) LMK.put(matDprIron, box(frG, uc, 0, y, w - 0.1, 0.12, 0.09), fidF);
        for (const su of [op.u0 + 0.05, uc, op.u1 - 0.05]) LMK.put(matDprIron, box(frG, su, 0, 0.0, 0.12, H, 0.10), fidF);
        for (let du = op.u0 + 0.14; du < op.u1 - 0.08; du += 0.11) {
          if (Math.abs(du - uc) < 0.08) continue;
          LMK.put(matDprIron, box(frG, du, 0, 0.10, 0.026, H - 0.2, 0.026), fidF);
        }
        for (const s of [-1, 1]) {
          const [wx, wz] = frG.P(uc + s * (w * 0.25), -0.3);
          LMK.put(matDprIron, cyl(wx, wz, -0.02, 0.06, 0.09, 0.09, 8), fidF);
        }
      }
      /* Front apron (aerial photo daac4435.png + Street View Oct 2025): kerbed island with alternating B&W kanstin blocks,
         grass & hedge bed fronting inner piers, outer grass strips with black-and-gold cylindrical bollards, concrete Jersey
         barriers flanking outer fence toe, and green painted bicycle lane strip along Jl. Gatot Subroto! */
      {
        const isl = [frG.P(-15.4, -1.2), frG.P(13.7, -1.2), frG.P(16.2, -14.6), frG.P(-17.9, -14.6)];
        const ring = isl;
        LMK.put(matDprWhite, ext([ring], -0.05, 0.20), fidF);
        LMK.put(matDprPaverG, ext([safeInset(ring, 0.3)], 0.20, 0.22), fidF);
        LMK.put(matDprWhite, box(frG, -0.85, -3.3, 0.20, 28.4, 0.08, 4.0), fidF);
        LMK.put(matDprLawn,  box(frG, -0.85, -3.3, 0.28, 27.8, 0.05, 3.5), fidF);
        LMK.put(matHedgeDark, box(frG, -0.85, -1.9, 0.30, 27.0, 0.55, 0.7), fidF);
        /* Alternating black-and-white kanstin blocks along the front edge of the apron island (daac4435.png!) */
        for (let ku = -14.6; ku <= 13.0; ku += 1.6) {
          const isBlk = (Math.round((ku + 15) / 1.6) % 2) === 0;
          LMK.put(isBlk ? matKanstinBlkS : matDprWhite, box(frG, ku, -5.25, 0.21, 0.80, 0.16, 0.32), fidF);
        }
        /* Green-painted bicycle lane strip along Jl. Gatot Subroto curb frontage (daac4435.png!) */
        LMK.put(matMrtGreenAcc, box(frG, 0.0, -16.8, 0.145, 92.0, 0.025, 1.85), fidF);
        for (let tu = -13.0; tu <= 11.5; tu += 4.9) {
          const [tx, tz] = frG.P(tu, -3.8);
          LMK.put(matHedgeGrn, new THREE.IcosahedronGeometry(0.62, 1).scale(1.1, 0.78, 1.1).translate(tx, 0.78, tz), fidF);
        }
        for (const [u0, u1] of [[-32.4, -27.4], [25.7, 33.0]]) {
          const uc = (u0 + u1) * 0.5, w = u1 - u0;
          LMK.put(matDprWhite, box(frG, uc, -2.3, -0.05, w, 0.24, 2.6), fidF);
          LMK.put(matDprLawn,  box(frG, uc, -2.3, 0.19, w - 0.3, 0.05, 2.3), fidF);
          /* Black-and-gold cylindrical sidewalk bollards + concrete Jersey barriers (Oct 2025 Street View!) */
          for (let bu = u0 + 0.8; bu < u1 - 0.4; bu += 2.0) {
            const [bx, bz] = frG.P(bu, -3.2);
            LMK.put(matDprIron, cyl(bx, bz, 0.15, 0.92, 0.075, 0.085, 8), fidF);
            LMK.put(matDprGold, cyl(bx, bz, 0.84, 0.12, 0.082, 0.082, 8), fidF);
          }
        }
        for (const ju of [-36.5, -34.2, 34.8, 37.2]) {
          LMK.put(matDprPaverG, box(frG, ju, -2.2, 0.14, 2.0, 0.82, 0.52), fidF); // concrete Jersey barriers
        }
      }
      /* High-mast lamp crowns behind the median and the NW pier pair */
      for (const mu of [11.2, -12.9]) {
        const [mxM, mzM] = frG.P(mu, 4.6);
        LMK.put(matSencyAcp, cyl(mxM, mzM, 0.14, 14.5, 0.22, 0.11, 8), fidF);
        LMK.put(lbGlow,      new THREE.CylinderGeometry(0.95, 0.95, 0.28, 8).translate(mxM, 14.7, mzM), fidF);
      }
      /* Pos Jaga Pamdal Putih modernis di dalam gerbang SE (persis Photo #4 kiri!) */
      LMK.put(matDprWhite,  box(frG, 30.5, 6.8, -0.10, 6.2, 0.48, 4.4), fidF);
      LMK.put(matDprBronze, box(frG, 30.5, 6.8,  0.38, 5.4, 2.75, 3.6), fidF);
      LMK.put(matDprWhite,  box(frG, 30.5, 6.8,  3.12, 7.0, 0.45, 5.2), fidF);
      /* LED Videotron & Pos Utilitas (FIXED: moved 100% OFF the NW exit carriageway onto outer grass verge
         at DPR_MAIN_VIDEOTRON_UV [-40.5, 22.0] per daac4435.png & 577dfee8.jpg — matte dark digital screen!) */
      const [vu, vv] = DPR_MAIN_VIDEOTRON_UV;
      const [vx, vz] = frG.P(vu, vv);
      LMK.put(matAndesite,     box(frG, vu, vv, -0.12, 2.4, 0.52, 2.4), fidF);
      LMK.put(matDprIron,      cyl(vx, vz, 0.38, 4.9, 0.40, 0.34, 10), fidF);
      LMK.put(matDprIron,      box(frG, vu, vv, 5.15, 8.8, 5.0, 0.68), fidF);
      LMK.put(matSencyLedDark, box(frG, vu, vv - 0.35, 5.38, 8.2, 4.5, 0.08), fidF);
      /* Small cream utility / security kiosk tucked behind videotron in the NW verge (577dfee8.jpg!) */
      LMK.put(matDprTravertine, box(frG, vu - 4.8, vv - 3.6, -0.10, 4.4, 2.8, 2.6), fidF);
      LMK.put(matRoofDark,      box(frG, vu - 4.8, vv - 3.6,  2.68, 4.8, 0.24, 3.0), fidF);
    }

    /* =========================================================================
       GERBANG PANCASILA (1:1 VERIFIED via 92a655e2.png, 99afae9a.jpg, bbcb8018.png, 2c12cd88.png & Street View May 2025!)
       Located at the real Jl. Gelora diagonal plaza spanning OSM w802334799 (entry, u=-13.4) & w765761687 (exit, u=-3.4):
       - 48 m cantilevered portal canopy with terracotta geometric batik-roster fascia & charcoal C-channel trims
       - Proud 3D brushed-gold rooftop channel letters `GERBANG PANCASILA` facing Jl. Gelora & PERBAKIN
       - White plastered central guardhouse (`Pos Pamdal`) + dark relief dado wall + heavy black sliding iron gates + orange cones
       - Polished black granite NW & SE perimeter wing walls smoothly tying into the continuous Jl. Gelora white-pier fence
       - Oval B&W kanstin grass median island with 2-tier dark-granite fountain, twin chrome spouts, cloud-pruned bonsai ficus & 4 white banner totems
       - Red-and-charcoal striped paving-block pedestrian crossing with yellow tactile strip
       - Inner monumental gold `GARUDA PANCASILA` emblem wall visible straight through the open gateway!
       ========================================================================= */
    {
      const panCtr = DPR_GATES.pancasila.canopyAt;
      const panAng = DPR_GATES.pancasila.a;
      const fPan = frame(panCtr[0], panCtr[1], panAng); // +u = SE along canopy, +v = SW outward toward Jl. Gelora!
      const outNx = -Math.sin(panAng), outNz = Math.cos(panAng); // unit vector along +v (toward Jl. Gelora!)

      /* 1) Clean dark asphalt entry/exit apron bridging Jl. Gelora to internal drives + red-charcoal striped crossing (2c12cd88.png!) */
      LMK.put(matDprPave, box(fPan, -4.0, 9.5, -0.16, 44.0, 0.30, 22.0), fidF);
      for (let k = 0; k < 14; k++) {
        const pv = 2.0 + k * 1.15;
        LMK.put(k % 2 === 0 ? matDprMuralRed : matDprPave, box(fPan, -19.2, pv, 0.145, 2.2, 0.03, 0.95), fidF);
        LMK.put(matDprWhite, box(fPan, -20.4, pv, 0.148, 0.22, 0.03, 0.95), fidF);
        LMK.put(matDprWhite, box(fPan, -18.0, pv, 0.148, 0.22, 0.03, 0.95), fidF);
      }
      LMK.put(matDprTactile, box(fPan, -19.2, 18.2, 0.15, 4.6, 0.025, 0.42), fidF);

      /* 2) Sweeping 48 m Cantilevered Portal Canopy (u = -22..+26 m, depth = 7.6 m, y = 4.55..5.95 m) */
      LMK.put(matDprIron,   box(fPan, 2.0, 0.0, 4.55, 48.0, 0.22, 7.6), fidF); // bottom charcoal steel C-channel + slatted soffit
      LMK.put(matPsTerra,   box(fPan, 2.0, 0.0, 4.77, 47.8, 1.08, 7.45), fidF); // warm terracotta-orange geometric roster fascia!
      LMK.put(matDprIron,   box(fPan, 2.0, 0.0, 5.85, 48.2, 0.18, 7.75), fidF); // top charcoal steel cornice trim
      LMK.put(matRoofDark,  box(fPan, 2.0, 0.0, 5.95, 47.2, 0.12, 7.0), fidF); // dark waterproof canopy roof deck
      /* Sculptural terracotta geometric roster vertical/diamond louver ribs across front & rear fascia (99afae9a.jpg!) */
      for (let ru = -21.2; ru <= 25.2; ru += 1.2) {
        LMK.put(matPsSandstone, box(fPan, ru,  3.78, 4.82, 0.14, 0.98, 0.12), fidF);
        LMK.put(matPsSandstone, box(fPan, ru, -3.78, 4.82, 0.14, 0.98, 0.12), fidF);
      }
      LMK.put(matPsSandstone, box(fPan, 2.0,  3.78, 5.26, 47.6, 0.10, 0.10), fidF);
      LMK.put(matPsSandstone, box(fPan, 2.0, -3.78, 5.26, 47.6, 0.10, 0.10), fidF);
      /* Dark slatted soffit ribs & warm architectural downlights under canopy across entry/exit lanes */
      for (let su = -18; su <= 22; su += 4.0) {
        LMK.put(matRoofDark, box(fPan, su, 0, 4.46, 0.18, 0.14, 7.1), fidF);
        if (su >= -16 && su <= 4) LMK.put(lbGlow, box(fPan, su, 0, 4.48, 1.2, 0.06, 0.45), fidF);
      }

      /* 3) HUGE PROUD 3D BRUSHED-GOLD ROOFTOP CHANNEL LETTERS `GERBANG PANCASILA` (1:1 99afae9a.jpg & bbcb8018.png!) */
      {
        const [tx, tz] = fPan.P(-2.0, 3.65);
        put3DText(LMK, mat3dSenGold, 'GERBANG PANCASILA', tx, 6.08, tz, outNx, outNz, 1.48, 0.24, fidF, 0.14, 0.06);
        /* Slim dark steel letter riser support rail along top of front cornice */
        LMK.put(matDprIron, box(fPan, -2.0, 3.45, 6.02, 23.5, 0.12, 0.16), fidF);
      }

      /* 4) Structural Steel Portal Columns + Central White Security Guardhouse (`Pos Pamdal`) + Dark Dado Wall (u = -8.4 m!) */
      for (const cu of [-21.0, -10.2, -6.6, 4.2, 14.5, 24.5]) {
        for (const cv of [-2.8, 2.8]) {
          LMK.put(matDprIron, box(fPan, cu, cv, -0.15, 0.45, 4.75, 0.45), fidF);
        }
      }
      /* White plastered guardhouse sitting cleanly on the median u = -8.4 (100% clear of entry u=-13.4 & exit u=-3.4!) */
      LMK.put(matDprWhite,     box(fPan, -8.4, -0.2, -0.15, 3.5, 4.15, 6.4), fidF);
      LMK.put(matDprBronze,    box(fPan, -8.4, -0.2,  1.45, 3.62, 1.45, 4.8), fidF); // recessed dark strip windows
      LMK.put(matDprIron,      box(fPan, -8.4, -0.2,  1.42, 3.68, 0.10, 4.9), fidF);
      LMK.put(matDprIron,      box(fPan, -8.4, -0.2,  2.88, 3.68, 0.10, 4.9), fidF);
      /* Dark charcoal relief-paneled screen wall extending along the SE wing beside exit lane (99afae9a.jpg!) */
      LMK.put(matSencyDarkGrn, box(fPan, 14.5, -0.4, -0.15, 20.5, 3.45, 0.65), fidF);
      LMK.put(matDprIron,      box(fPan, 14.5,  0.0,  1.25, 18.0, 1.45, 0.18), fidF);

      /* 5) Heavy Black Vertical-Bar Sliding Steel Gates (partially open for live look) + Safety-Orange Traffic Cones! */
      for (const [gu, gw] of [[-18.2, 3.8], [2.4, 3.8]]) {
        LMK.put(matDprIron, box(fPan, gu, 0.0, 0.12, gw, 0.10, 0.10), fidF);
        LMK.put(matDprIron, box(fPan, gu, 0.0, 3.25, gw, 0.10, 0.10), fidF);
        LMK.put(matDprIron, box(fPan, gu, 0.0, 0.12, gw, 1.35, 0.04), fidF);
        for (let du = -gw * 0.45; du <= gw * 0.45; du += 0.22) {
          LMK.put(matDprIron, box(fPan, gu + du, 0.0, 0.12, 0.035, 3.2, 0.035), fidF);
        }
      }
      for (const [cu, cv] of [[-16.2, 2.2], [-10.8, 2.2], [-5.8, 2.2], [-0.4, 2.2]]) {
        const [cxC, czC] = fPan.P(cu, cv);
        LMK.put(matBinusOrange, cyl(cxC, czC, 0.15, 0.68, 0.20, 0.05, 8), fidF);
        LMK.put(matDprWhite,    cyl(cxC, czC, 0.46, 0.14, 0.13, 0.10, 8), fidF);
      }

      /* 6) NW & SE Polished Black Granite Perimeter Wing Walls connecting canopy smoothly to Jl. Gelora white-pier fence (2c12cd88.png!) */
      const addGraniteWing = (ax, az, bx, bz) => {
        const L = Math.hypot(bx - ax, bz - az);
        const frW = frame((ax + bx) * 0.5, (az + bz) * 0.5, Math.atan2(bz - az, bx - ax));
        LMK.put(matSencyDarkGrn, box(frW, 0, 0, -0.15, L, 0.62, 0.85), fidF);
        LMK.put(matSencyDarkGrn, box(frW, 0, 0,  0.46, L, 2.45, 0.58), fidF);
        LMK.put(matDprIron,      box(frW, 0, 0,  2.90, L + 0.1, 0.12, 0.68), fidF);
      };
      const [nwA_x, nwA_z] = fPan.P(-21.6, 0.0);
      addGraniteWing(nwA_x, nwA_z, -3332.6, 3192.4); // NW black granite wall meeting Jl. Gelora white fence!
      const [seA_x, seA_z] = fPan.P(25.2, 0.0);
      addGraniteWing(seA_x, seA_z, -3312.8, 3226.4); // SE black granite wall meeting Jl. Gelora south white fence!

      /* 7) Oval Grass Fountain Median Island (u = -8.4, v = +10.2) with B&W kanstin, 2-tier dark fountain + twin chrome spouts + cloud-pruned bonsai + white banners! */
      {
        const [ox, oz] = fPan.P(-8.4, 10.2);
        const fIsl = frame(ox, oz, panAng);
        LMK.put(matDprWhite, cyl(ox, oz, 0.08, 0.22, 2.45, 2.45, 18), fidF);
        LMK.put(matDprLawn,  cyl(ox, oz, 0.28, 0.06, 2.15, 2.15, 18), fidF);
        LMK.put(matDprWhite, box(fIsl, 0, -2.6, 0.08, 4.9, 0.22, 6.2), fidF);
        LMK.put(matDprLawn,  box(fIsl, 0, -2.6, 0.28, 4.3, 0.06, 5.8), fidF);
        /* Alternating B&W kanstin blocks hugging the oval island perimeter */
        for (let k = 0; k < 14; k++) {
          const th = (k / 14) * Math.PI * 2;
          const [kx, kz] = fIsl.P(Math.cos(th) * 2.42, Math.sin(th) * 2.42);
          LMK.put(k % 2 === 0 ? matKanstinBlkS : matDprWhite, box(frame(kx, kz, panAng + th + Math.PI * 0.5), 0, 0, 0.14, 0.72, 0.18, 0.26), fidF);
        }
        /* 2-tier circular black-granite fountain basin + twin vertical chrome spouts (99afae9a.jpg & bbcb8018.png!) */
        const [fxF, fzF] = fPan.P(-8.4, 10.6);
        LMK.put(matSencyDarkGrn, cyl(fxF, fzF, 0.28, 0.42, 1.55, 1.55, 18), fidF);
        LMK.put(matSencyDarkGrn, cyl(fxF, fzF, 0.70, 0.36, 1.05, 1.05, 16), fidF);
        LMK.put(matPoolBlu,      cyl(fxF, fzF, 1.02, 0.06, 0.90, 0.90, 14), fidF);
        for (const ds of [-0.14, 0.14]) {
          const [sx, sz] = fPan.P(-8.4 + ds, 10.6);
          LMK.put(matMirrorSilver, cyl(sx, sz, 1.04, 0.88, 0.045, 0.045, 6), fidF);
        }
        (ctx.state.JAKSEL_FOUNTAINS ||= []).push([fxF, fzF, 2.2, 95, 0.16]);
        /* Sculpted cloud-pruned bonsai ficus (`beringin korea`) on the island behind the fountain (99afae9a.jpg!) */
        const [bxB, bzB] = fPan.P(-8.4, 6.4);
        LMK.put(woodLM, cyl(bxB, bzB, 0.30, 1.85, 0.20, 0.12, 8), fidF);
        for (const [dx, dy, dz, rPad] of [[0, 2.35, 0, 0.85], [-0.55, 1.85, 0.35, 0.65], [0.58, 1.65, -0.30, 0.62], [0.15, 2.75, 0.15, 0.55]]) {
          LMK.put(matHedgeDark, new THREE.IcosahedronGeometry(rPad, 1).scale(1.25, 0.52, 1.25).translate(bxB + dx, dy, bzB + dz), fidF);
        }
        /* 4 slim tall white vertical event banner totems flanking the island (bbcb8018.png & 2c12cd88.png!) */
        for (const [bu, bv] of [[-10.4, 7.6], [-6.4, 7.6], [-10.0, 11.4], [-6.8, 11.4]]) {
          const [txB, tzB] = fPan.P(bu, bv);
          LMK.put(matDprIron,  cyl(txB, tzB, 0.28, 3.6, 0.04, 0.04, 6), fidF);
          LMK.put(matDprWhite, box(frame(txB, tzB, panAng), 0, 0, 1.15, 0.78, 2.45, 0.05), fidF);
        }
      }

      /* 8) Inner Monumental Gold `GARUDA PANCASILA` Wall Monument visible straight through the gate (bbcb8018.png!) */
      {
        const [gxM, gzM] = fPan.P(-10.8, -22.5);
        const fGar = frame(gxM, gzM, panAng);
        LMK.put(matDprWhite,     box(fGar, 0, 0, -0.14, 10.6, 0.44, 4.4), fidF);
        LMK.put(matHedgeRed,     box(fGar, 0, 1.4, 0.30, 9.6, 0.38, 1.2), fidF);
        LMK.put(matSencyDarkGrn, box(fGar, 0, -0.4, 0.30, 7.6, 3.1, 0.82), fidF);
        /* Sculpted golden Garuda Pancasila emblem relief wings & crest crowning the black granite plinth */
        LMK.put(mat3dSenGold,    box(fGar, 0, 0.12, 3.45, 1.6, 2.3, 0.35), fidF);
        LMK.put(mat3dSenGold,    box(fGar, -1.65, 0.12, 3.85, 1.9, 1.65, 0.28), fidF);
        LMK.put(mat3dSenGold,    box(fGar,  1.65, 0.12, 3.85, 1.9, 1.65, 0.28), fidF);
        LMK.put(mat3dSenGold,    cyl(gxM, gzM, 5.55, 0.55, 0.38, 0.28, 10), fidF);
        LMK.put(lbGlow,          box(fGar, 0, 0.55, 0.34, 6.2, 0.12, 0.24), fidF);
      }
    }

    /* Secondary North Service Gate on Jl. Gelora (`w1032586917`, 13 Jl. Gelora — Street View May 2025) & Sport Centre Gate */
    {
      const sg = DPR_GATES.geloraService;
      const frS = frame(sg.at[0], sg.at[1], Math.atan2(25.0, 12.0));
      const half = sg.half;
      LMK.put(matDprPave, box(frS, 0, 0, -0.18, half * 2 + 1.2, 0.32, 9.0), fidF);
      for (const su of [-1, 1]) {
        const pu = su * (half + 0.55);
        LMK.put(matDprWhite, box(frS, pu, 0, -0.15, 1.25, 0.55, 1.25), fidF);
        LMK.put(matDprWhite, box(frS, pu, 0, 0.40, 0.95, 2.75, 0.95), fidF);
        LMK.put(matDprWhite, box(frS, pu, 0, 3.15, 1.15, 0.12, 1.15), fidF);
        LMK.put(matDprWhite, box(frS, pu, 0, 3.27, 1.02, 0.14, 1.02), fidF);
        LMK.put(matDprWhite, box(frS, pu, 0, 3.41, 0.70, 0.18, 0.70), fidF);
      }
      LMK.put(matDprIron, box(frS, 0, 0.25, -0.02, half * 4 + 2, 0.05, 0.08), fidF);
      for (const [lu, lv] of [[-half * 0.5, 0.25], [half * 0.5, 0.25]]) {
        const w = half;
        LMK.put(matDprIron, box(frS, lu, lv, 0.12, w, 0.10, 0.08), fidF);
        LMK.put(matDprIron, box(frS, lu, lv, 1.70, w, 0.07, 0.07), fidF);
        LMK.put(matDprIron, box(frS, lu, lv, 2.55, w, 0.08, 0.08), fidF);
        LMK.put(matDprIron, box(frS, lu, lv + 0.04, 0.22, w - 0.1, 1.48, 0.015), fidF);
        for (let du = -w * 0.5 + 0.15; du < w * 0.5 - 0.08; du += 0.15) {
          LMK.put(matDprIron, box(frS, lu + du, lv, 0.12, 0.028, 2.5, 0.028), fidF);
          const [tx, tz] = frS.P(lu + du, lv);
          LMK.put(w1Bronze, cyl(tx, tz, 2.62, 0.16, 0.0, 0.032, 4), fidF);
        }
      }
      /* Sport Centre south Jl. Gelora vehicle gate white pillars (`w1103268263`) */
      const scg = DPR_GATES.sportCentre;
      const frSc = frame(scg.at[0], scg.at[1], 1.12);
      for (const su of [-1, 1]) {
        const pu = su * (scg.half + 0.45);
        LMK.put(matDprWhite, box(frSc, pu, 0, -0.15, 1.05, 3.15, 1.05), fidF);
        LMK.put(matDprWhite, box(frSc, pu, 0,  3.00, 1.22, 0.24, 1.22), fidF);
      }
    }

    /* 1F) TAMAN PERGOLA BUNDAR UTARA (park w121243536, centred -2815, 2663 — VERIFIED 1:1 577dfee8.jpg!):
           Replaced bare grey stadium bleachers with the REAL open-air circular white concrete pergola/trellis colonnade ring:
           - Circular emerald lawn (r=21.6 m) with curved symmetrical `(  )` keyhole concrete paths & SW stone event fan plaza
           - Open radial-beam white concrete pergola colonnade rings (r=22..29.5 m + outer NW arc r=31..35 m) on slender white columns
           - 3 white pitched event canopy tents on the west arc + double-row diagonal avenue of 24 Royal Palms screening NW boulevard! */
    {
      const cx = -2815.0, cz = 2663.0, D = Math.PI / 180, Y0 = 0.42;
      const PERG_TREES = (ctx.state.EXTRA_TREES ||= []);
      const sector = (r0, r1, a0, a1, y0, y1, mat) => {
        const n = Math.max(4, Math.ceil((a1 - a0) / (4 * D))), o = [], i = [];
        for (let k = 0; k <= n; k++) {
          const t = a0 + (a1 - a0) * k / n;
          o.push([cx + Math.cos(t) * r1, cz + Math.sin(t) * r1]);
          i.push([cx + Math.cos(t) * r0, cz + Math.sin(t) * r0]);
        }
        LMK.put(mat, ext([[...o, ...i.reverse()]], y0, y1), fidF);
      };
      /* Central circular emerald lawn + curved symmetrical `(  )` keyhole concrete pathways (577dfee8.jpg!) */
      LMK.put(matDprLawn,  cyl(cx, cz, Y0 - 0.25, 0.50, 21.8, 21.8, 48), fidF);
      LMK.put(matDprWhite, cyl(cx, cz, Y0 - 0.25, 0.58, 3.2,  3.2,  24), fidF);
      LMK.put(matDprPaverG, cyl(cx, cz, Y0 + 0.30, 0.04, 2.8,  2.8,  24), fidF);
      /* Curved parenthesis `( )` concrete path arcs on NW & SE halves of the lawn + SW stone event plaza */
      for (const sd of [-1, 1]) {
        const arcCx = cx + Math.cos(DPR_ANG + Math.PI * 0.5) * sd * 18.5;
        const arcCz = cz + Math.sin(DPR_ANG + Math.PI * 0.5) * sd * 18.5;
        for (let k = 0; k < 14; k++) {
          const th = DPR_ANG + (sd > 0 ? -Math.PI * 0.5 : Math.PI * 0.5) + (-0.82 + (k / 13) * 1.64);
          const px = arcCx + Math.cos(th) * 14.2, pz = arcCz + Math.sin(th) * 14.2;
          if (Math.hypot(px - cx, pz - cz) > 21.0) continue;
          LMK.put(matDprPaverG, box(frame(px, pz, th + Math.PI * 0.5), 0, 0, Y0 + 0.25, 2.4, 0.05, 1.55), fidF);
        }
      }
      sector(12.0, 22.0, 92 * D, 162 * D, Y0 + 0.20, Y0 + 0.30, matDprPaverG);
      /* Open-air circular white concrete pergola colonnade (paved stone ring + slender white columns + radial overhead pergola slats!) */
      const buildPergolaArc = (r0, r1, a0, a1, colH = 3.45, beamStepDeg = 4.0) => {
        sector(r0, r1, a0, a1, Y0 - 0.25, Y0 + 0.24, matDprPaverG);
        const rMid = (r0 + r1) * 0.5, spanR = r1 - r0 + 0.6;
        /* Inner & outer curved overhead architrave rings + radial white pergola rafters */
        const nCol = Math.max(4, Math.round(((a1 - a0) / D) / 14));
        for (let k = 0; k <= nCol; k++) {
          const th = a0 + (a1 - a0) * (k / nCol);
          for (const rc of [r0 + 0.45, r1 - 0.45]) {
            LMK.put(matDprWhite, cyl(cx + Math.cos(th) * rc, cz + Math.sin(th) * rc, Y0 + 0.20, colH, 0.16, 0.15, 8), fidF);
          }
        }
        const nRafter = Math.max(8, Math.round(((a1 - a0) / D) / beamStepDeg));
        for (let k = 0; k <= nRafter; k++) {
          const th = a0 + (a1 - a0) * (k / nRafter);
          const rx = cx + Math.cos(th) * rMid, rz = cz + Math.sin(th) * rMid;
          LMK.put(matDprWhite, box(frame(rx, rz, th), 0, 0, Y0 + 0.20 + colH, spanR, 0.24, 0.20), fidF);
        }
        /* Continuous circular top purlins binding the radial pergola beams */
        for (const rc of [r0 + 0.45, r1 - 0.45]) {
          const segP = Math.max(12, Math.round(((a1 - a0) / D) / 8));
          for (let k = 0; k < segP; k++) {
            const t0 = a0 + (a1 - a0) * (k / segP), t1 = a0 + (a1 - a0) * ((k + 1) / segP);
            const ax = cx + Math.cos(t0) * rc, az = cz + Math.sin(t0) * rc;
            const bx = cx + Math.cos(t1) * rc, bz = cz + Math.sin(t1) * rc;
            const L = Math.hypot(bx - ax, bz - az);
            LMK.put(matDprWhite, box(frame((ax + bx) * 0.5, (az + bz) * 0.5, Math.atan2(bz - az, bx - ax)), 0, 0, Y0 + 0.20 + colH - 0.18, L + 0.12, 0.24, 0.26), fidF);
          }
        }
      };
      buildPergolaArc(22.0, 29.2, 168 * D, 412 * D, 3.55, 4.0); // main circular pergola colonnade
      buildPergolaArc(31.2, 34.8, 224 * D, 368 * D, 3.20, 5.0); // outer northern pergola arc
      buildPergolaArc(31.2, 34.8,  76 * D, 158 * D, 3.20, 5.0); // outer SW pergola arc
      /* 3 crisp white pitched event canopy tents along the west arc (577dfee8.jpg left of circle!) */
      for (const tDeg of [184, 198, 212]) {
        const th = tDeg * D;
        const tx = cx + Math.cos(th) * 25.6, tz = cz + Math.sin(th) * 25.6;
        LMK.put(matWhiteClean, new THREE.ConeGeometry(3.8, 1.55, 4).rotateY(th + Math.PI * 0.25).translate(tx, Y0 + 4.45, tz), fidF);
      }
      /* Double-row diagonal Royal Palm avenue screening the circular pergola garden from the NW exit boulevard (577dfee8.jpg!) */
      for (let du = 315; du <= 425; du += 9.2) {
        for (const dv of [-42.5, -50.0]) {
          const [px, pz] = fDpr.P(du, dv);
          if (!hitsExtRoadOrBld(px, pz, 2.0)) PERG_TREES.push([px, pz, 3, 1.02, 0.65, 2, 0.20]);
        }
      }
    }


    /* 1G) EXACT-OSM 5 SE SPORT COURTS (w1379246750..754 — 3 Green+Terracotta Basketball Courts + 2 Clay Tennis Courts — 1:1 Google Maps step_8.png!),
           6 VEGETATIVE TREE-LINED PLANTER MEDIANS, SPORT CLUBHOUSE, ORGANIC NE PARK PATH (w367725625), & NON-OVERLAPPING SE CARPARK (v = 172..224)!
           Strict vertical separation guarantees ZERO Z-fighting against BOTH ground.js (0.04..0.13 m) AND roads.js service lanes (0.302..0.316 m)! */
    {
      const EXTRA_T = (ctx.state.EXTRA_TREES ||= []);
      if (!window.__EXTRA_SHRUBS) window.__EXTRA_SHRUBS = [];
      const addCourtTree = (x, z, sp, sc = 0.84) => {
        if (hitsExtRoadOrBld(x, z, 2.0)) return;
        EXTRA_T.push([x, z, sp, sc, 0.94, 2]);
      };
      const addCourtShrub = (x, z, y0 = 0.56, sc = 1.35) => {
        window.__EXTRA_SHRUBS.push([x, y0, z, (x + z) * 0.13, sc, sc * 0.66, sc * 0.94, 0.18, 0.52, 0.20]);
      };

      /* 1) Repave exact OSM w367725581 polygon with matte dark charcoal asphalt at y = -0.18..+0.21 m:
            - Strictly > 8 cm ABOVE ground.js (0.128 m) -> masks 100% of diagonal parking stripes with ZERO Z-fighting!
            - Strictly > 9 cm BELOW roads.js service aisles (0.302..0.316 m) -> real OSM aisles stay crisp on top! */
      const rParkSe = (REC?.a || []).find(a => a.id === 'w367725581');
      if (rParkSe && rParkSe.r && rParkSe.r[0]) {
        const parkRing = orient([pts2(rParkSe.r[0])])[0];
        LMK.put(matDprPave, ext([parkRing], -0.18, 0.21), fidF);
      } else {
        LMK.put(matDprPave, box(fDpr, 120.0, 138.0, -0.18, 88.0, 0.39, 192.0), fidF);
      }

      /* 2) Build ALL 5 Sport Courts directly from their EXACT OSM polygons (w1379246750..754 — 1:1 step_8.png!):
            - Courts 1, 2, 3 (w1379246750, w1379246752, w1379246751): Forest-Green basketball courts with Terracotta-Red 3-pt keys & center circle!
            - Courts 4, 5 (w1379246753, w1379246754): Sandstone-bordered Terracotta-Clay outdoor tennis courts with stretched nets & chain-link fences!
            - Elevation stack: granite curb (-0.18..0.42 m, >10 cm above 0.316 m service roads!) -> surface (0.42..0.48 m) -> keys/inner (0.48..0.53 m) -> white lines (0.53..0.57 m) */
      const COURT_SPECS = [
        { id: 'w1379246750', kind: 'basket', fb: [-2900.8, 2931.4, 27.8, 14.2] },
        { id: 'w1379246752', kind: 'basket', fb: [-2887.4, 2947.4, 31.6, 16.3] },
        { id: 'w1379246751', kind: 'basket', fb: [-2876.1, 2967.0, 27.4, 14.2] },
        { id: 'w1379246753', kind: 'tennis', fb: [-2862.3, 2991.9, 21.3, 12.8] },
        { id: 'w1379246754', kind: 'tennis', fb: [-2847.8, 3008.6, 21.3, 12.8] },
      ];
      for (const spec of COURT_SPECS) {
        let cxC = spec.fb[0], czC = spec.fb[1], cL = spec.fb[2], cW = spec.fb[3], cAng = DPR_ANG;
        const recC = (REC?.a || []).find(a => a.id === spec.id);
        if (recC && recC.r && recC.r[0]) {
          const rg = orient([pts2(recC.r[0])])[0];
          let rcx = 0, rcz = 0;
          for (const p of rg) { rcx += p[0]; rcz += p[1]; }
          rcx /= rg.length; rcz /= rg.length;
          cxC = rcx; czC = rcz;
          let bestL = 0, bestA = DPR_ANG;
          for (let i = 0; i < rg.length; i++) {
            const a = rg[i], b = rg[(i + 1) % rg.length];
            const el = Math.hypot(b[0] - a[0], b[1] - a[1]);
            if (el > bestL) { bestL = el; bestA = Math.atan2(b[1] - a[1], b[0] - a[0]); }
          }
          // Normalize court axis along +DPR_ANG so hoops/lines align identically with OSM long edge
          if (Math.cos(bestA - DPR_ANG) < 0) bestA += Math.PI;
          cAng = bestA;
          const ca = Math.cos(-cAng), sa = Math.sin(-cAng);
          let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
          for (const [px, pz] of rg) {
            const dx = px - cxC, dz = pz - czC;
            const pu = dx * ca - dz * sa, pv = dx * sa + dz * ca;
            if (pu < u0) u0 = pu; if (pu > u1) u1 = pu;
            if (pv < v0) v0 = pv; if (pv > v1) v1 = pv;
          }
          cL = Math.max(16, u1 - u0);
          cW = Math.max(10, v1 - v0);
        }
        const fCt = frame(cxC, czC, cAng);
        /* Solid embedded granite plinth (-0.18..+0.42 m -> ZERO Z-fighting with ground or roads!) */
        LMK.put(matAndesite, box(fCt, 0, 0, -0.18, cL + 2.2, 0.60, cW + 2.2), fidF);
        if (spec.kind === 'basket') {
          /* 1:1 step_8.png: Deep forest-green basketball surface + Terracotta-red 3-point key arcs & center jump circle */
          LMK.put(matHedgeGrn,    box(fCt, 0, 0, 0.42, cL + 0.6, 0.06, cW + 0.6), fidF);
          /* Terracotta-red center circle & painted semi-circular 3-pt keys at both ends (y = 0.48..0.53 m) */
          LMK.put(matDprMuralRed, cyl(cxC, czC, 0.48, 0.05, 2.2, 2.2, 20), fidF);
          for (const sd of [-1, 1]) {
            const [kx, kz] = fCt.P(sd * (cL * 0.5 - 3.6), 0);
            LMK.put(matDprMuralRed, cyl(kx, kz, 0.48, 0.05, Math.min(4.6, cW * 0.34), Math.min(4.6, cW * 0.34), 20), fidF);
            LMK.put(matDprMuralRed, box(fCt, sd * (cL * 0.5 - 2.4), 0, 0.48, 4.4, 0.05, Math.min(7.8, cW * 0.56)), fidF);
          }
          /* Crisp white court markings (y = 0.53..0.57 m -> strictly above 0.53 m!) */
          LMK.put(matDprWhite, box(fCt, 0, 0, 0.53, 0.24, 0.04, cW - 0.8), fidF);
          LMK.put(matDprWhite, new THREE.TorusGeometry(2.15, 0.11, 6, 20).rotateX(Math.PI * 0.5).translate(cxC, 0.56, czC), fidF);
          for (const sd of [-1, 1]) {
            LMK.put(matDprWhite, box(fCt, sd * (cL * 0.5 - 0.45), 0, 0.53, 0.22, 0.04, cW - 0.8), fidF);
            LMK.put(matDprWhite, box(fCt, 0, sd * (cW * 0.5 - 0.45), 0.53, cL - 0.8, 0.04, 0.22), fidF);
            /* Gooseneck dark-steel basketball stanchion + white glass backboard + hoop */
            const [pxH, pzH] = fCt.P(sd * (cL * 0.5 + 0.35), 0);
            LMK.put(matDprIron,  cyl(pxH, pzH, 0.42, 3.25, 0.10, 0.09, 6), fidF);
            LMK.put(matDprIron,  box(fCt, sd * (cL * 0.5 - 0.20), 0, 3.35, 1.15, 0.12, 0.12), fidF);
            LMK.put(matDprWhite, box(fCt, sd * (cL * 0.5 - 0.72), 0, 2.95, 0.12, 1.08, 1.75), fidF);
            const [rxH, rzH] = fCt.P(sd * (cL * 0.5 - 1.02), 0);
            LMK.put(matDprMuralRed, new THREE.TorusGeometry(0.26, 0.04, 6, 12).rotateX(Math.PI * 0.5).translate(rxH, 3.12, rzH), fidF);
            /* Baseline ball-stop fence posts & rail behind each hoop */
            LMK.put(matDprIron, box(fCt, sd * (cL * 0.5 + 0.95), 0, 3.25, 0.08, 0.08, cW * 0.78), fidF);
            for (const dvF of [-cW * 0.38, 0, cW * 0.38]) {
              LMK.put(matDprIron, cyl(...fCt.P(sd * (cL * 0.5 + 0.95), dvF), 0.42, 2.95, 0.06, 0.06, 6), fidF);
            }
          }
        } else {
          /* 1:1 step_8.png lower-right: Outdoor Clay/Hard Tennis Courts (sandstone run-off apron + terracotta clay inner court + stretched tennis net + perimeter fence!) */
          LMK.put(matDprTravertine, box(fCt, 0, 0, 0.42, cL + 0.6, 0.06, cW + 0.6), fidF);
          LMK.put(matDprMuralRed,   box(fCt, 0, 0, 0.48, cL - 2.6, 0.05, cW - 2.4), fidF);
          /* Crisp white tennis court sidelines, baselines, service boxes & center service line (y = 0.53..0.57 m) */
          LMK.put(matDprWhite, box(fCt, 0, 0, 0.53, (cL - 2.8) * 0.54, 0.04, 0.16), fidF);
          for (const sd of [-1, 1]) {
            LMK.put(matDprWhite, box(fCt, sd * (cL * 0.5 - 1.45), 0, 0.53, 0.18, 0.04, cW - 2.6), fidF);
            LMK.put(matDprWhite, box(fCt, sd * (cL * 0.5 - 4.8), 0, 0.53, 0.16, 0.04, cW - 4.4), fidF);
            LMK.put(matDprWhite, box(fCt, 0, sd * (cW * 0.5 - 1.35), 0.53, cL - 2.8, 0.04, 0.18), fidF);
            LMK.put(matDprWhite, box(fCt, 0, sd * (cW * 0.5 - 2.25), 0.53, cL - 2.8, 0.04, 0.14), fidF);
            /* Tennis net posts + stretched dark mesh + crisp white net top tape */
            LMK.put(matDprIron, cyl(...fCt.P(0, sd * (cW * 0.5 - 0.75)), 0.48, 1.15, 0.07, 0.07, 6), fidF);
            /* Perimeter tennis court fence posts & rails */
            LMK.put(matDprIron, box(fCt, sd * (cL * 0.5 + 0.85), 0, 3.15, 0.08, 0.08, cW + 1.4), fidF);
            for (const dvF of [-cW * 0.48, 0, cW * 0.48]) {
              LMK.put(matDprIron, cyl(...fCt.P(sd * (cL * 0.5 + 0.85), dvF), 0.42, 2.85, 0.06, 0.06, 6), fidF);
            }
          }
          LMK.put(matRoofDark, box(fCt, 0, 0, 0.58, 0.08, 0.86, cW - 1.6), fidF);
          LMK.put(matDprWhite, box(fCt, 0, 0, 1.44, 0.10, 0.12, cW - 1.5), fidF);
          /* Umpire chair at mid-court sideline */
          LMK.put(matDprWhite, box(fCt, 0, -cW * 0.5 - 0.55, 0.48, 0.85, 1.75, 0.85), fidF);
        }
        /* Twin corner court floodlight poles with warm luminaire heads */
        for (const sdU of [-1, 1]) {
          const [flX, flZ] = fCt.P(sdU * (cL * 0.5 + 0.9), cW * 0.5 + 0.85);
          LMK.put(matDprIron, cyl(flX, flZ, 0.40, 7.6, 0.10, 0.07, 6), fidF);
          LMK.put(lbGlow,     box(frame(flX, flZ, cAng), 0, 0, 8.0, 0.72, 0.24, 0.46), fidF);
        }
      }

      /* 3) 6 AUTHENTIC RAISED VEGETATIVE MEDIAN PLANTER ISLANDS BETWEEN & FLANKING ALL 5 COURTS (1:1 step_8.png right side!)
            Uses compact Jakarta courtyard/corridor species (glodokan=2, ketapang_tier=11, palem=3, tabebuya=4) so crowns stay crisp between courts without hiding court lines! */
      const MEDIAN_ISLANDS = [
        { u: 128.0, v: 46.8,  L: 58.0, W: 3.4, stepT: 8.5,  sp: [11, 2, 3, 11] },   // Boulevard vs Basketball 1
        { u: 129.0, v: 68.5,  L: 54.0, W: 3.4, stepT: 7.5,  sp: [2, 11, 2, 4] },    // Iconic compact shade tree row between Basket 1 & 2!
        { u: 128.0, v: 91.2,  L: 54.0, W: 3.6, stepT: 7.5,  sp: [11, 2, 11, 3] },   // Iconic compact shade tree row between Basket 2 & 3!
        { u: 127.0, v: 115.8, L: 58.0, W: 5.8, stepT: 9.0,  sp: [3, 11, 2, 4] },    // Wide landscaped park divider between Basket 3 & Tennis 1!
        { u: 127.0, v: 140.8, L: 54.0, W: 4.2, stepT: 8.5,  sp: [2, 3, 11, 2] },    // Tree/palm median between Tennis 1 & 2!
        { u: 124.0, v: 162.8, L: 64.0, W: 3.8, stepT: 9.0,  sp: [11, 2, 3, 11] },   // Green buffer separating Tennis 2 from SE Staff Carpark!
      ];
      for (let mi = 0; mi < MEDIAN_ISLANDS.length; mi++) {
        const m = MEDIAN_ISLANDS[mi];
        LMK.put(matDprWhite, box(fDpr, m.u, m.v, -0.16, m.L,       0.66, m.W), fidF);
        LMK.put(matGbkTurf,  box(fDpr, m.u, m.v,  0.50, m.L - 0.8, 0.10, m.W - 0.8), fidF);
        let kT = 0;
        for (let du = -m.L * 0.44; du <= m.L * 0.44; du += m.stepT) {
          const [tx, tz] = fDpr.P(m.u + du, m.v);
          addCourtTree(tx, tz, m.sp[(mi + kT) % m.sp.length], m.W < 4.5 ? 0.56 : 0.68);
          addCourtShrub(...fDpr.P(m.u + du + m.stepT * 0.42, m.v), 0.58, 1.15);
          kT++;
        }
        if (mi === 3) {
          /* Teak spectator/park benches & warm pedestrian lanterns along the wide central court divider */
          for (const duB of [-18, 0, 18]) {
            LMK.put(woodLM,     box(fDpr, m.u + duB, m.v - 1.8, 0.58, 3.2, 0.52, 0.65), fidF);
            LMK.put(matDprIron, cyl(...fDpr.P(m.u + duB + 3.4, m.v - 1.8), 0.50, 1.05, 0.10, 0.09, 6), fidF);
            LMK.put(lbGlow,     cyl(...fDpr.P(m.u + duB + 3.4, m.v - 1.8), 1.48, 0.22, 0.11, 0.11, 6), fidF);
          }
        }
      }

      /* 4) Contextual Sport Clubhouse / Changing Pavilion & Covered Bleacher Canopy (u = 94.5, v = 80..108 — visible on left edge of courts in step_8.png!) */
      {
        const fClb = frame(...fDpr.P(94.5, 92.0), DPR_ANG + Math.PI * 0.5);
        LMK.put(matAndesite,      box(fClb, 0, 0, -0.16, 26.0, 0.58, 8.6), fidF);
        LMK.put(matDprTravertine, box(fClb, -6.5, -1.2, 0.42, 10.5, 3.25, 5.4), fidF);
        LMK.put(matDprBronze,     box(fClb, -6.5,  1.52, 1.25, 7.2, 1.95, 0.16), fidF);
        LMK.put(matDprTerraRoof,  box(fClb, 0, 0, 3.68, 25.4, 0.48, 8.2), fidF);
        LMK.put(lbGlow,           box(fClb, 0, 0.4, 3.56, 22.0, 0.08, 1.8), fidF);
        /* Open covered spectator bleacher bay right next to the changing room facing Basketball Courts 2 & 3 */
        for (const duP of [1.5, 6.5, 11.5]) {
          for (const dvP of [-2.8, 2.8]) LMK.put(matDprWhite, cyl(...fClb.P(duP, dvP), 0.42, 3.28, 0.16, 0.14, 8), fidF);
        }
        LMK.put(woodLM, box(fClb, 6.5, -1.1, 0.44, 10.8, 0.52, 0.72), fidF);
        LMK.put(woodLM, box(fClb, 6.5, -2.1, 0.82, 10.8, 0.52, 0.72), fidF);
      }

      /* 5) Organic Northeast Park Lawn Garden (w367725625, u = 172..250, v = 48..126 — 1:1 step_8.png upper-right!):
            Curving stone park walkway, ornamental rockery planter bed, park benches, warm bollards & clustered park trees! */
      {
        const [rkX, rkZ] = fDpr.P(184.0, 58.0);
        LMK.put(matDprWhite, cyl(rkX, rkZ, -0.10, 0.58, 7.2, 7.6, 14), fidF);
        LMK.put(matHedgeGrn, cyl(rkX, rkZ,  0.48, 0.24, 5.8, 5.4, 14), fidF);
        LMK.put(matHedgeRed, cyl(rkX, rkZ,  0.72, 0.34, 3.0, 2.4, 12), fidF);
        addCourtShrub(rkX, rkZ, 0.76, 1.55);
        for (let k = 0; k < 7; k++) {
          const pu = 172 + k * 14.5;
          const pv = 72 + Math.sin(k * 0.78) * 18;
          const [wx, wz] = fDpr.P(pu, pv);
          LMK.put(matDprTravertine, cyl(wx, wz, -0.10, 0.46, 2.2, 2.2, 10), fidF);
          if (k % 2 === 1) {
            LMK.put(woodLM, box(frame(wx, wz, DPR_ANG), 0, 3.2, 0.36, 3.0, 0.52, 0.65), fidF);
            LMK.put(matDprIron, cyl(...fDpr.P(pu, pv - 2.8), 0.16, 1.05, 0.10, 0.09, 6), fidF);
            LMK.put(lbGlow,     cyl(...fDpr.P(pu, pv - 2.8), 1.15, 0.22, 0.11, 0.11, 6), fidF);
          }
        }
        /* Clustered shade trees & flowering beds framing the organic lawn strictly east of the courts (u = 172..238) */
        for (const [tu, tv, sp] of [
          [176, 86, 1], [186, 98, 11], [198, 68, 7], [212, 82, 0], [224, 96, 11],
          [190, 118, 1], [208, 112, 6], [232, 66, 3], [244, 88, 1],
        ]) {
          const [tx, tz] = fDpr.P(tu, tv);
          addCourtTree(tx, tz, sp, 0.94);
          addCourtShrub(tx + 2.2, tz - 1.8, 0.20, 1.45);
        }
      }

      /* 6) REAL NON-OVERLAPPING SE STAFF PARKING & NW VIP PARKING STALLS (emitted directly to LMK so visible in Stage-1!) */
      let _sD = 941827;
      const rndD = () => { _sD = (_sD * 1664525 + 1013904223) >>> 0; return _sD / 4294967296; };
      const carMats = [matDprIron, matDprWhite, matDprArchGrey, matRoofDark, matDprSolarPv];
      const putDprCar = (wx, wz, yaw, y0, matB) => { parkVehicle(ctx, wx, wz, -yaw, y0 + 0.04); };
      /* 3 shaded staff carpark canopies strictly south-east of Court #5 (v = 178..216 -> ZERO overlap with Courts 4 & 5!) */
      for (let row = 0; row < 3; row++) {
        const rV = 178.0 + row * 19.0;
        const fRow = frame(...fDpr.P(122.0, rV), DPR_ANG);
        LMK.put(matRoofDark, box(fRow, 0, 0, 2.98, 60.0, 0.18, 5.8), fidF);
        LMK.put(lbGlow,      box(fRow, 0, 0, 2.86, 52.0, 0.06, 1.1), fidF);
        for (let du = -26; du <= 26; du += 13.0) {
          const [cxP, czP] = fRow.P(du, 0);
          LMK.put(matDprIron, cyl(cxP, czP, 0.18, 2.84, 0.09, 0.10, 6), fidF);
        }
        for (let slot = 0; slot < 14; slot++) {
          if (rndD() < 0.28) continue;
          const [vx, vz] = fRow.P(-24.5 + slot * 3.75, (slot % 2 === 0 ? -1.4 : 1.4));
          putDprCar(vx, vz, DPR_ANG + (slot % 2 === 0 ? Math.PI * 0.5 : -Math.PI * 0.5), 0.21, carMats[(rndD() * carMats.length) | 0]);
        }
      }
      /* East court-side parking stalls (u = 148..154, v = 54..156 — 1:1 row of parked cars beside courts in step_8.png!) */
      for (let pv = 55; pv <= 155; pv += 4.2) {
        if (Math.abs(pv - 68.5) < 4 || Math.abs(pv - 91.2) < 4 || Math.abs(pv - 115.8) < 5 || Math.abs(pv - 140.8) < 4) continue;
        if (rndD() < 0.25) continue;
        const [vx, vz] = fDpr.P(149.5, pv);
        putDprCar(vx, vz, DPR_ANG, 0.21, carMats[(rndD() * carMats.length) | 0]);
      }
      /* 18 Mobil Dinas VIP terparkir rapi di kantong parkir NW depan Gedung Nusantara III (w1372620826, step_6.png!) */
      for (let k = 0; k < 18; k++) {
        if (k === 6 || k === 13) continue;
        const [vx, vz] = fDpr.P(104.0 + k * 3.8, -32.5);
        putDprCar(vx, vz, DPR_ANG + Math.PI * 0.5, 0.35, carMats[k % carMats.length]);
      }
    }

    /* 1H) PENGHIJAUAN 140+ POHON FISIK MULTI-SPESIES (routed to ctx.state.EXTRA_TREES -> flushStage1Trees, NEVER stale TREEDATA!)
           Strictly clear of Grand Staircase, Topiary Garden, Reflecting Pool, 5 SE Sport Courts, & SE Parking Canopies! */
    {
      const EXTRA_T = (ctx.state.EXTRA_TREES ||= []);
      if (!window.__EXTRA_SHRUBS) window.__EXTRA_SHRUBS = [];
      (ctx.CUSTOM_STERILE_RECTS ||= []).push(
        [-3405, -2570, 2535, 3155],
      );
      const pushDprTree = (x, z, sp) => {
        if (hitsExtRoadOrBld(x, z, 2.2)) return;
        EXTRA_T.push([x, z, sp, 0.88, 0.96, 2]);
      };
      const pushDprShrub = (x, z, sc = 1.45) => {
        if (hitsExtRoadOrBld(x, z, 1.4)) return;
        window.__EXTRA_SHRUBS.push([x, 0.20, z, (x + z) * 0.1, sc, sc * 0.68, sc * 0.94, 0.19, 0.54, 0.21]);
      };
      const SP_CANOPY = [1, 0, 11, 6, 13, 3, 4, 1, 11, 7];
      let ti = 0;
      /* 1) Deretan Palem Raja (sp=3) formal mengapit tepi luar bulevar seremonial & Gerbang Utama (100% bebas tangga, topiary & kolonade Nusantara III!) */
      for (const [pu, pv] of [
        [265, -44], [290, -44], [315, -44], [340, -44], [368, -44], [396, -44],
        [244, 46], [272, 46], [300, 46], [328, 46], [356, 46], [384, 46], [410, 44],
      ]) {
        const [tx, tz] = fDpr.P(pu, pv);
        pushDprTree(tx, tz, 3);
        pushDprShrub(tx + 1.8, tz - 1.5, 1.30);
      }
      /* 2) Sabuk rimbun sepanjang Jl. Gatot Subroto (sisi dalam pagar NW & SE dari Gerbang Utama!) */
      for (let dv = -175; dv <= 175; dv += 16) {
        if (Math.abs(dv) < 46) continue;
        for (const uOff of [420, 398]) {
          const [tx, tz] = fDpr.P(uOff, dv);
          pushDprTree(tx, tz, SP_CANOPY[ti++ % SP_CANOPY.length]);
          if (ti % 2 === 0) pushDprShrub(tx + 2.2, tz + 1.8, 1.45);
        }
      }
      /* 3) Hutan taman & perimeter SE (strictly outside 5 Sport Courts & SE Parking Deck!) */
      for (let pu = 40; pu <= 340; pu += 24) {
        for (const pv of [182, 204]) {
          const [tx, tz] = fDpr.P(pu, pv);
          pushDprTree(tx, tz, SP_CANOPY[ti++ % SP_CANOPY.length]);
          if (ti % 2 === 0) pushDprShrub(tx - 1.6, tz + 2.0, 1.45);
        }
      }
      /* 4) Shade ring outside the amphitheater banks (centre -2815, 2663, outer bank r 35): trees at r 41, clear of
            the seating and the southwest forecourt fan */
      for (let k = 0; k < 22; k++) {
        const a = (k / 22) * Math.PI * 2, deg = ((a * 180 / Math.PI) % 360 + 360) % 360;
        if (deg > 95 && deg < 160) continue;
        pushDprTree(-2815 + Math.cos(a) * 41.0, 2663 + Math.sin(a) * 41.0, SP_CANOPY[ti++ % SP_CANOPY.length]);
      }
      for (let k = 0; k < 24; k++) {
        const a = (k / 24) * Math.PI * 2;
        const rM = 34 + (k % 3) * 8;
        pushDprTree(-3300.8 + Math.cos(a) * rM, 2824.5 + Math.sin(a) * rM, k % 3 === 0 ? 3 : SP_CANOPY[ti++ % SP_CANOPY.length]);
      }
      /* Lapangan DPR and its gardens are planted from the traced plan in jaksel-iconic-venues.js */
      /* 6) Sabuk hijau rindang Jl. DPR & MPR (antara Nusantara II, Setjen & Komisi VI — 1:1 Google Earth Image 2!) */
      for (let pu = -72; pu <= 76; pu += 13.5) {
        for (const pv of [-235.5, -182.0]) {
          const [tx, tz] = fDpr.P(pu, pv);
          pushDprTree(tx, tz, SP_CANOPY[ti++ % SP_CANOPY.length]);
          pushDprShrub(tx + 1.6, tz + 1.4, 1.40);
        }
      }
      for (let pv = -172; pv <= -102; pv += 14.0) {
        for (const pu of [34.0, 48.0]) {
          const [tx, tz] = fDpr.P(pu, pv);
          pushDprTree(tx, tz, SP_CANOPY[ti++ % SP_CANOPY.length]);
          pushDprShrub(tx - 1.4, tz + 1.5, 1.35);
        }
      }
    }
  }

  /* MASJID BAITURRAHMAN DPR RI (r18903811 — 1:1 Google Maps step_57.png:
     Iconic 8-pointed blooming Tanjung-flower folded-plate turquoise-slate star roof + colonnade + 34m slender minaret!) */
  addDet('r18903811', ({ fid, f, o }) => {
    const uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
    const L = Math.min(48, Math.max(36, o.L * 0.84)), W = Math.min(40, Math.max(30, o.W * 0.84));
    const [tcx, tcz] = f.P(uM, vM);
    /* Crisp paved stone forecourt plaza & curbed planter apron grounding Masjid Baiturrahman cleanly */
    LMK.put(matDprPaverG, box(f, uM, vM, -0.16, L + 16, 0.34, W + 16), fid);
    LMK.put(matAndesite,  box(f, uM, vM, -0.18, L + 6, 1.0, W + 6), fid);
    LMK.put(matDprWhite,  box(f, uM, vM, 0.80,  L, 7.6, W), fid);
    LMK.put(matDprBronze, box(f, uM, vM, 1.80,  L + 0.35, 4.8, W * 0.68), fid);
    LMK.put(matDprBronze, box(f, uM, vM, 1.80,  L * 0.68, 4.8, W + 0.35), fid);
    for (let du = -L * 0.44; du <= L * 0.44; du += 6.0) {
      for (const sd of [-1, 1]) LMK.put(matDprWhite, box(f, uM + du, vM + sd * (W * 0.5 + 1.2), 0.8, 0.65, 7.6, 0.65), fid);
    }
    LMK.put(matDprWhite, box(f, uM, vM, 8.4, L + 3.4, 0.85, W + 3.4), fid);
    /* Iconic 8-pointed folded-plate blooming star dome (step_57.png!) */
    const nPet = 8, rTip = Math.min(L, W) * 0.62, rVal = rTip * 0.72, yEave = 9.25, yPeak = 21.8;
    const starV = [];
    for (let k = 0; k < nPet; k++) {
      const a0 = (k / nPet) * Math.PI * 2;
      const aM = ((k + 0.5) / nPet) * Math.PI * 2;
      const a1 = ((k + 1) / nPet) * Math.PI * 2;
      const p0 = [tcx + Math.cos(a0) * rTip, yEave + 1.15, tcz + Math.sin(a0) * rTip];
      const pM = [tcx + Math.cos(aM) * rVal, yEave,        tcz + Math.sin(aM) * rVal];
      const p1 = [tcx + Math.cos(a1) * rTip, yEave + 1.15, tcz + Math.sin(a1) * rTip];
      const apex = [tcx, yPeak, tcz];
      pushRoofTriW(starV, p0, pM, apex);
      pushRoofTriW(starV, pM, p1, apex);
      /* Crisp white folded radial ridge spine rib */
      LMK.put(matDprWhite, new THREE.TubeGeometry(new THREE.LineCurve3(
        new THREE.Vector3(p0[0], p0[1] + 0.14, p0[2]),
        new THREE.Vector3(apex[0], apex[1] + 0.14, apex[2])
      ), 3, 0.24, 5), fid);
    }
    LMK.put(matPsSlateBlue, mkDprMesh(starV), fid);
    LMK.put(lbGlow, cyl(tcx, tcz, yEave - 0.15, 0.65, rVal * 0.78, rVal * 0.78, 16), fid);
    LMK.put(w1Champ, cyl(tcx, tcz, yPeak, 3.0, 0.22, 0.05, 8), fid);
    /* Menara azan putih ramping 34 m berkubah biru-toska di sudut timur laut Masjid Baiturrahman */
    const [mx, mz] = f.P(uM + L * 0.5 + 4.8, vM - W * 0.42);
    LMK.put(matDprWhite,    cyl(mx, mz, -0.15, 29.5, 2.1, 1.45, 12), fid);
    LMK.put(matDprWhite,    cyl(mx, mz, 24.0,  1.2,  2.4, 2.2,  12), fid);
    LMK.put(matDprBronze,   cyl(mx, mz, 25.2,  3.8,  1.6, 1.5,  12), fid);
    LMK.put(matPsSlateBlue, new THREE.SphereGeometry(1.85, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52).translate(mx, 29.4, mz), fid);
    LMK.put(w1Champ,        cyl(mx, mz, 31.2,  3.2,  0.14, 0.04, 6), fid);
  });

  /* =========================================================================
     2) STASIUN KRL PALMERAH (w605539345) & MENARA TVRI (w1390073974)
     ========================================================================= */
  addDet('w605539345', ({ fid, cx, cz, f, o }) => {
    /* STASIUN KRL PALMERAH: 100% RAIL-ALIGNED OPEN-BAY DOUBLE-DECK STATION
       Centered strictly on tracks w498447358 & w1311968230 (fixes 11.75 m lateral track collision!),
       canopies at y=6.35 m (> 5.75 m catenary!), & iconic curved overhead glass concourse bridge! */
    const L = Math.max(105, Math.min(138, o.u1 - o.u0));
    const env = solveStationTrackEnvelope(ctx.RAILPL, { cx, cz, L, W: 40, yMin: -1, yMax: 4, trackClearHalf: 1.72 });
    const sf = env ? frame(env.cx, env.cz, env.ang) : f;
    const trackClearHalf = env ? Math.max(4.2, env.outerClearHalf + 0.18) : 4.8;
    const platW = 4.2, platV = trackClearHalf + platW * 0.5;
    const W = (trackClearHalf + platW + 2.8) * 2;
    for (const sd of [-1, 1]) {
      LMK.put(matDprWhite, box(sf, 0, sd * platV, -0.10, L, 1.15, platW), fid);
      LMK.put(matGbkRoof,  box(sf, 0, sd * (platV + 0.4), 6.35, L * 0.96, 0.35, platW + 2.0), fid);
      LMK.put(matWarmAmber, box(sf, 0, sd * platV, 6.12, L * 0.88, 0.14, 0.65), fid);
      for (let u = -L * 0.44; u <= L * 0.44; u += 12) LMK.put(matGbkSteel, box(sf, u, sd * (platV + 0.6), 1.05, 0.36, 5.30, 0.36), fid);
      /* Exterior piers supporting elevated double-deck concourse hall strictly outside tracks! */
      for (const u of [-12, 0, 12]) LMK.put(matDprWhite, box(sf, u, sd * (platV + platW * 0.5 + 1.4), -0.15, 1.2, 7.0, 1.2), fid);
    }
    /* Elevated double-deck futuristic curved glass concourse hall strictly ABOVE catenary (y = 6.75..12.2 m!) */
    LMK.put(matGbkSteel,   box(sf, 0, 0, 6.55, 28, 0.55, W), fid);
    LMK.put(matGbkGlass,   box(sf, 0, 0, 7.10, 26, 4.90, W - 1.2), fid);
    LMK.put(matGbkRoof,    box(sf, 0, 0, 12.0, 30, 1.10, W + 1.6), fid);
    for (let k = -2; k <= 2; k++) LMK.put(matWhiteClean, box(sf, k * 5.8, 0, 13.0, 0.65, 1.6, W + 2.2), fid);
    LMK.put(matWarmAmber,  box(sf, 0, 0, 11.72, 28.6, 0.22, W + 0.8), fid);
    for (const sd of [-1, 1]) {
      const [px3, pz3] = sf.P(0, sd * (W * 0.5 + 0.35));
      put3DText(LMK, matWhiteClean, 'STASIUN PALMERAH', px3, 10.6, pz3, sf.v[0] * sd, sf.v[1] * sd, 0.95, 0.20, fid, 0.12, 0.08);
    }
  });

  addDet('w1390073974', ({ fid, cx, cz }) => {
    /* MENARA PEMANCAR TVRI SENAYAN (147.5 m, Wiratman-Waskita-Kajima 1977):
       Plinth granit + paviliun pangkal berusuk beton + batang beton slipform meruncing 8 rusuk struktural +
       dek observasi kaca panorama 76 m + cincin logo resmi TVRI + 3 dek relay gelombang mikro +
       menara antena baja merah-putih ber-suar aviasi! */
    LMK.put(matAndesite,     cyl(cx, cz, -0.15, 1.35, 8.8, 8.4, 24), fid);
    LMK.put(matTvriConcrete, cyl(cx, cz, 1.20, 13.8, 6.6, 4.7, 16), fid);
    LMK.put(matTvriGlass,    cyl(cx, cz, 2.20, 4.6, 6.35, 5.75, 16), fid);
    LMK.put(matTvriConcrete, cyl(cx, cz, 14.4, 1.2, 5.6, 5.1, 16), fid);
    /* 12 Rusuk beton vertikal pangkal */
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const frR = frame(cx + Math.cos(a) * 5.6, cz + Math.sin(a) * 5.6, a);
      LMK.put(matTvriConcrete, box(frR, 0, 0, 1.2, 1.15, 13.5, 0.48), fid);
    }
    /* Batang menara beton slipform meruncing (15..109 m) + 8 rusuk pengaku vertikal menerus */
    LMK.put(matTvriConcrete, cyl(cx, cz, 15.0, 94.0, 4.55, 2.15, 16), fid);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      for (let seg = 0; seg < 6; seg++) {
        const y0 = 15.0 + seg * 15.5, tM = (seg + 0.5) / 6;
        const rM = 4.45 * (1 - tM) + 2.20 * tM;
        const frS = frame(cx + Math.cos(a) * rM, cz + Math.sin(a) * rM, a);
        LMK.put(matTvriConcrete, box(frS, 0, 0, y0, 0.72, 15.8, 0.42), fid);
      }
    }
    /* Dek Observasi & Penyiaran Utama (72..81 m): kerucut kantilever + galeri kaca panorama + cincin logo TVRI! */
    LMK.put(matTvriConcrete, cyl(cx, cz, 71.5, 4.0, 3.4, 8.3, 24), fid);
    LMK.put(matTvriGlass,    cyl(cx, cz, 75.5, 3.8, 8.15, 8.15, 24), fid);
    LMK.put(matWarmAmber,    cyl(cx, cz, 75.6, 0.24, 8.45, 8.45, 24), fid);
    LMK.put(matTvriNavy,     cyl(cx, cz, 79.3, 1.7, 8.50, 8.35, 24), fid);
    LMK.put(matTvriConcrete, cyl(cx, cz, 81.0, 0.85, 8.45, 7.6, 24), fid);
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      LMK.put(matTvriConcrete, box(frame(cx + Math.cos(a) * 8.2, cz + Math.sin(a) * 8.2, a), 0, 0, 75.4, 0.30, 4.0, 0.22), fid);
    }
    /* 4 Logo Resmi TVRI bercahaya pada 4 sisi Dek Observasi Menara TVRI (Selatan, Barat, Timur, Utara) */
    const fMT = frame(cx, cz, 0);
    mountLogoOnFrame(ctx, fMT,  0,    8.65, 80.2, 6.2, 3.0, 0,              logoTvriTower, { mat: matTvriNavy, depth: 0.30, fid, label: 'Menara TVRI South Logo' });
    mountLogoOnFrame(ctx, fMT, -8.65, 0,    80.2, 6.2, 3.0, -Math.PI * 0.5, logoTvriTower, { mat: matTvriNavy, depth: 0.30, fid, label: 'Menara TVRI West Logo' });
    mountLogoOnFrame(ctx, fMT,  8.65, 0,    80.2, 6.2, 3.0,  Math.PI * 0.5, logoTvriTower, { mat: matTvriNavy, depth: 0.30, fid, label: 'Menara TVRI East Logo' });
    mountLogoOnFrame(ctx, fMT,  0,   -8.65, 80.2, 6.2, 3.0,  Math.PI,       logoTvriTower, { mat: matTvriNavy, depth: 0.30, fid, label: 'Menara TVRI North Logo' });

    /* 3 Dek Antena Gelombang Mikro Kantilever (86.5 m, 95.5 m, 105.5 m) + 16 drum microwave putih keliling */
    for (const [yD, rD, nDrum] of [[86.5, 6.8, 6], [95.5, 5.7, 6], [105.5, 4.6, 4]]) {
      LMK.put(matTvriConcrete, cyl(cx, cz, yD - 1.6, 1.6, rD * 0.55, rD, 20), fid);
      LMK.put(matTvriConcrete, cyl(cx, cz, yD, 0.85, rD, rD * 0.96, 20), fid);
      LMK.put(matGbkSteel,     new THREE.TorusGeometry(rD - 0.18, 0.10, 6, 20).rotateX(Math.PI * 0.5).translate(cx, yD + 1.65, cz), fid);
      for (let k = 0; k < nDrum; k++) {
        const a = (k / nDrum) * Math.PI * 2 + yD * 0.1;
        const dx = cx + Math.cos(a) * (rD - 0.45), dz = cz + Math.sin(a) * (rD - 0.45);
        const gDrum = new THREE.CylinderGeometry(0.92, 0.72, 0.65, 12).rotateZ(Math.PI * 0.5).rotateY(-a).translate(dx, yD + 1.95, dz);
        LMK.put(matWhiteClean, gDrum, fid);
      }
    }
    /* Tiang Antena Pemancar Baja Merah-Putih Aviasi (109..147.5 m) + panel dipol UHF + 4 lampu suar merah */
    const mastSegs = [
      [109.0, 6.5, 1.55, 1.32, matTvriMastRed],
      [115.5, 6.5, 1.32, 1.10, matWhiteClean],
      [122.0, 6.5, 1.10, 0.88, matTvriMastRed],
      [128.5, 6.5, 0.88, 0.66, matWhiteClean],
      [135.0, 6.5, 0.66, 0.42, matTvriMastRed],
      [141.5, 6.0, 0.42, 0.16, matWhiteClean],
    ];
    for (const [y0, segH, r0, r1, mS] of mastSegs) {
      LMK.put(mS, cyl(cx, cz, y0, segH, r0, r1, 8), fid);
    }
    /* Panel dipol pemancar digital DVB-T2 di batang atas + suar aviasi tengah & puncak */
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI * 0.5;
      LMK.put(matGbkMetal, box(frame(cx + Math.cos(a) * 1.15, cz + Math.sin(a) * 1.15, a), 0, 0, 114.0, 0.25, 18.0, 0.45), fid);
    }
    for (const yB of [87.6, 106.8, 128.5]) {
      for (const a of [0, Math.PI]) LMK.put(matRedBeacon, new THREE.SphereGeometry(0.32, 6, 5).translate(cx + Math.cos(a) * 2.2, yB, cz + Math.sin(a) * 2.2), fid);
    }
    LMK.put(matRedBeacon, new THREE.SphereGeometry(0.68, 8, 6).translate(cx, 148.1, cz), fid);
  });

  /* =========================================================================
     3) STADION UTAMA GELORA BUNG KARNO — SUGBK (r9474954)
        Undulating Temu Gelang elliptical ring roof + 96 cantilevered rafters +
        exterior spiral ramps + 1962 vertical colonnade + subtle inner LED halo + official GBK portal!
     ========================================================================= */
  addDet('r9474954', ({ fid, cx, cz, f, o }) => {
    const ang = o.a;
    const SP = SUGBK_PLAN, Y = SP.y, TR = SP.track, PT = SP.pitch, FC = SP.facade, RP = SP.plaza;
    const matGarudaSugbk = mkOfficialLogoMat(ctx, 'garuda-pancasila', { mode: 'cutout', wPx: 512, hPx: 512, nightGain: 1.55 });
    const [rxO, rzO] = SP.outer, [rxS, rzS] = SP.standFront, [rxR, rzR] = SP.roofInner;
    const disc = (rx, rz, y0, y1, seg = 96) => new THREE.CylinderGeometry(1, 1, y1 - y0, seg).scale(rx, 1, rz).rotateY(-ang).translate(cx, (y0 + y1) * 0.5, cz);
    /* Closed band along a local (u, v) path; at(i) -> [uIn, vIn, uOut, vOut]. Winding is normalised so the top faces up. */
    const bandGeo = (n, closed, at, y0, y1) => {
      const pos = [];
      const W = (u, v, y) => { const [x, z] = f.P(u, v); return [x, y, z]; };
      const quad = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
      const segs = closed ? n : n - 1;
      for (let i = 0; i < segs; i++) {
        const [ui0, vi0, uo0, vo0] = at(i), [ui1, vi1, uo1, vo1] = at((i + 1) % n);
        const it0 = W(ui0, vi0, y1), ot0 = W(uo0, vo0, y1), it1 = W(ui1, vi1, y1), ot1 = W(uo1, vo1, y1);
        const ib0 = W(ui0, vi0, y0), ob0 = W(uo0, vo0, y0), ib1 = W(ui1, vi1, y0), ob1 = W(uo1, vo1, y0);
        quad(it0, ot0, ot1, it1); quad(ib0, ib1, ob1, ob0); quad(ot0, ob0, ob1, ot1); quad(it0, it1, ib1, ib0);
      }
      if (!closed) for (const [k, s] of [[0, 1], [n - 1, -1]]) {
        const [ui, vi, uo, vo] = at(k), a = W(ui, vi, y1), b = W(uo, vo, y1), c = W(uo, vo, y0), d = W(ui, vi, y0);
        if (s > 0) quad(a, d, c, b); else quad(a, b, c, d);
      }
      const ny = (pos[5] - pos[2]) * (pos[6] - pos[0]) - (pos[3] - pos[0]) * (pos[8] - pos[2]);
      if (ny < 0) for (let t = 0; t < pos.length; t += 9) for (let k = 0; k < 3; k++) { const tmp = pos[t + 3 + k]; pos[t + 3 + k] = pos[t + 6 + k]; pos[t + 6 + k] = tmp; }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.computeVertexNormals();
      return g;
    };
    const arcBand = (uc, vc, r, w, a0, a1, y0, y1, n = 48) => {
      const full = Math.abs(a1 - a0) >= Math.PI * 2 - 1e-6;
      return bandGeo(n, full, i => { const a = a0 + (a1 - a0) * i / (full ? n : n - 1), c = Math.cos(a), s = Math.sin(a);
        return [uc + c * (r - w / 2), vc + s * (r - w / 2), uc + c * (r + w / 2), vc + s * (r + w / 2)]; }, y0, y1);
    };
    const nS = 14, nA = 40, nOval = 2 * (nS + nA);
    const ovalAt = (k, r) => {
      const a = TR.halfStraight;
      if (k < nS) return [-a + 2 * a * k / nS, -r];
      if (k < nS + nA) { const th = -Math.PI / 2 + Math.PI * (k - nS) / nA; return [a + Math.cos(th) * r, Math.sin(th) * r]; }
      if (k < 2 * nS + nA) return [a - 2 * a * (k - nS - nA) / nS, r];
      const th = Math.PI / 2 + Math.PI * (k - 2 * nS - nA) / nA; return [-a + Math.cos(th) * r, Math.sin(th) * r];
    };

    /* 1) Plinth slab stops short of Jl. Lingkar Stadion (k 1.07..1.11) so the ring road is never covered */
    LMK.put(stoneLM, disc(rxO * RP.plinthK, rzO * RP.plinthK, PLINTH_EMBED_Y, Y.plinthTop), fid);
    const plaza = sugbkPlazaLayout((ROADS || []).filter(rd => rd.pl?.p?.length > 1 && !rd.r?.y).map(rd => ({ p: rd.pl.p, w: rd.r?.w || 3 })), f.P);
    for (const [a0, a1] of plaza.runs) {
      const n = Math.max(3, Math.ceil((a1 - a0) / (Math.PI * 2) * 192));
      LMK.put(matDprPaverG, bandGeo(n, false, i => { const th = a0 + (a1 - a0) * i / (n - 1), c = Math.cos(th), s = Math.sin(th);
        return [c * rxO * RP.ringInK, s * rzO * RP.ringInK, c * rxO * RP.ringOutK, s * rzO * RP.ringOutK]; }, -0.05, RP.ringTop), fid);
    }

    /* 2) Field: terracotta apron incl. D-zones, 8-lane 400 m oval lines, striped turf, FIFA 105 x 68 markings */
    LMK.put(matGbkTrack, disc(rxS + 0.5, rzS + 0.5, Y.plinthTop - 0.05, Y.apronTop), fid);
    for (let l = 0; l <= TR.lanes; l++) {
      const r = TR.r0 + l * TR.laneW, lw = SP.laneLineW;
      LMK.put(matWhiteClean, bandGeo(nOval, true, k => { const [ui, vi] = ovalAt(k, r - lw / 2), [uo, vo] = ovalAt(k, r + lw / 2); return [ui, vi, uo, vo]; }, Y.apronTop - 0.03, Y.laneLineTop), fid);
    }
    const nStripe = 12, sw = PT.turfL / nStripe;
    for (let i = 0; i < nStripe; i++) {
      LMK.put(i % 2 ? matGbkTurfDk : matGbkTurf, box(f, -PT.turfL / 2 + sw * (i + 0.5), 0, Y.apronTop - 0.04, sw, Y.turfTop - (Y.apronTop - 0.04), PT.turfW), fid);
    }
    {
      const lw = SP.markW, y0 = Y.turfTop - 0.03, hM = Y.markTop - y0, hL = PT.L / 2, hW = PT.W / 2, rC = 9.15;
      const mk = (u, v, lu, lv) => LMK.put(matWhiteClean, box(f, u, v, y0, lu, hM, lv), fid);
      for (const sv of [-1, 1]) mk(0, sv * hW, PT.L + lw, lw);
      for (const su of [-1, 1]) mk(su * hL, 0, lw, PT.W - lw);
      for (const [v0, v1] of [[-hW + lw / 2, -rC - lw / 2], [-rC + lw / 2, -0.3], [0.3, rC - lw / 2], [rC + lw / 2, hW - lw / 2]]) mk(0, (v0 + v1) / 2, lw, v1 - v0);
      LMK.put(matWhiteClean, arcBand(0, 0, rC, lw, 0, Math.PI * 2, y0, Y.markTop, 64), fid);
      LMK.put(matWhiteClean, cyl(...f.P(0, 0), y0, hM, 0.25, 0.25, 12), fid);
      for (const su of [-1, 1]) {
        mk(su * (hL - 16.5), 0, lw, 40.32 + lw);
        mk(su * (hL - 5.5), 0, lw, 18.32 + lw);
        for (const sv of [-1, 1]) {
          mk(su * (hL - 8.25), sv * 20.16, 16.5 - lw, lw);
          mk(su * (hL - 2.75), sv * 9.16, 5.5 - lw, lw);
        }
        LMK.put(matWhiteClean, cyl(...f.P(su * (hL - 11), 0), y0, hM, 0.2, 0.2, 10), fid);
        const phi = Math.acos((16.5 - 11 + lw / 2) / rC), mid = su > 0 ? Math.PI : 0;
        LMK.put(matWhiteClean, arcBand(su * (hL - 11), 0, rC, lw, mid - phi, mid + phi, y0, Y.markTop, 24), fid);
        /* Goals: 7.32 x 2.44 m white frame on the goal line + dark net frame behind */
        const gu = su * (hL + 0.06), gTop = Y.turfTop + 2.44;
        for (const sv of [-1, 1]) {
          LMK.put(matWhiteClean, box(f, gu, sv * 3.72, Y.turfTop - 0.02, 0.12, 2.46, 0.12), fid);
          LMK.put(matGbkSteel, box(f, su * (hL + 1.1), sv * 3.72, Y.apronTop - 0.02, 2.0, 0.05, 0.05), fid);
          LMK.put(matGbkSteel, box(f, su * (hL + 2.1), sv * 3.72, Y.apronTop - 0.02, 0.05, 1.6, 0.05), fid);
        }
        LMK.put(matWhiteClean, box(f, gu, 0, gTop - 0.06, 0.12, 0.12, 7.56), fid);
        LMK.put(matGbkSteel, box(f, su * (hL + 2.1), 0, Y.apronTop + 1.55, 0.05, 0.05, 7.44), fid);
      }
    }

    /* 3) Raked bowl: three tiers of 2 m stepped rings, each ring 0.1 m into the next (no shared faces) */
    LMK.put(matDprWhite, ellipseRing(cx, cz, ang, rxS + 0.05, rzS + 0.05, rxS - 0.5, rzS - 0.5, Y.plinthTop, 1.9, 96), fid);
    let prevTop = Y.apronTop + 0.02;
    for (const t of SP.tiers) {
      const n = Math.round((t.d1 - t.d0) / 2), w = (t.d1 - t.d0) / n;
      const mat = t.seat === 'R' ? matGbkSeatR : matGbkSeatW;
      if (t.d0 > 0) LMK.put(matDprWhite, ellipseRing(cx, cz, ang, rxS + t.d0 + 0.05, rzS + t.d0 + 0.05, rxS + t.d0 - 0.45, rzS + t.d0 - 0.45, prevTop - 0.02, t.y0 + 1.0, 96), fid);
      for (let i = 0; i < n; i++) {
        /* Each step rests on the one below over a 0.10 m lap: faces stay >= 0.07 m apart, joint stays inside contact tolerance. */
        const da = t.d0 + i * w - (i > 0 || t.d0 > 0 ? 0.10 : 0), db = t.d0 + (i + 1) * w;
        const top = t.y0 + (t.y1 - t.y0) * i / Math.max(1, n - 1);
        LMK.put(mat, ellipseRing(cx, cz, ang, rxS + db, rzS + db, rxS + da, rzS + da, prevTop - (i === 0 && t.d0 > 0 ? 0.06 : SP.embed), top, 72), fid);
        prevTop = top;
      }
    }

    /* 4) Perimeter facade (Street View east, Mar 2018): open colonnade + 4 concourse slabs with railings + ring beam */
    const yRoofBot = th => 28.0 + 3.4 * Math.sin(th) * Math.sin(th);
    const yRoofTop = th => 30.8 + 3.8 * Math.sin(th) * Math.sin(th);
    const eRing = (o0, o1, y0, y1, seg = 96) => ellipseRing(cx, cz, ang, rxO + o0, rzO + o0, rxO + o1, rzO + o1, y0, y1, seg);
    const eP = (off, th) => f.P(Math.cos(th) * (rxO + off), Math.sin(th) * (rzO + off));
    const nAng = th => ang + Math.atan2(rxO * Math.sin(th), rzO * Math.cos(th));
    LMK.put(matDprWhite, eRing(FC.backOut, FC.backIn, Y.plinthTop - SP.embed, FC.backTop), fid);
    for (const L of FC.levels) {
      LMK.put(matDprWhite, eRing(FC.slabOut, FC.slabIn, L - FC.slabT, L), fid);
      /* Rails 0.05 m thick sit inside 0.14 m posts, so rail and post faces stay >= 0.045 m apart */
      LMK.put(matGbkSteel, eRing(FC.slabOut - 0.045, FC.slabOut - 0.095, L + FC.railH - 0.07, L + FC.railH - 0.02), fid);
      LMK.put(matGbkSteel, eRing(FC.slabOut - 0.045, FC.slabOut - 0.095, L + 0.48, L + 0.54), fid);
      for (let k = 0; k < FC.cols; k++) {
        const th = (k / FC.cols) * Math.PI * 2;
        LMK.put(matGbkSteel, box(frame(...eP(FC.slabOut - 0.07, th), nAng(th)), 0, 0, L - 0.03, 0.14, FC.railH + 0.03, 0.14), fid);
      }
    }
    LMK.put(matDprWhite, eRing(FC.beamOut, FC.beamIn, FC.beamY[0], FC.beamY[1]), fid);
    const colTh = k => ((k + 0.5) / FC.cols) * Math.PI * 2;
    for (let k = 0; k < FC.cols; k++) {
      const th = colTh(k);
      LMK.put(matDprWhite, box(frame(...eP(FC.colOff, th), nAng(th)), 0, 0, Y.plinthTop - SP.embed, FC.colDepth, FC.beamY[0] + 2 * SP.embed - Y.plinthTop, FC.colW), fid);
    }
    /* Garuda Pancasila on the east concourse face, centred between two columns on the short axis */
    {
      /* Solid infill wall between the level-2 and level-3 slabs carries the emblem (the concourse behind is open air) */
      const thG = Math.PI / 2, yW0 = FC.levels[1] - SP.embed, yW1 = FC.levels[2] - FC.slabT + SP.embed;
      LMK.put(matDprWhite, box(frame(...eP(FC.slabOut + 0.10, thG), nAng(thG)), 0, 0, yW0, 0.30, yW1 - yW0, 5.2), fid);
      mountLogoOnFrame(ctx, f, 0, rzO + FC.slabOut + 0.25 + 0.15, (yW0 + yW1) / 2, 3.6, 3.6, 0, matGarudaSugbk, { mat: matDprWhite, depth: 0.12, fid });
    }
    /* Gate pavilions at grade: white slab roof on side walls, red sign band, steel turnstile line */
    const PV = SP.pavilion;
    for (const thA of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
      const ds = Math.hypot(rxO * Math.sin(thA), rzO * Math.cos(thA));
      for (const sg of [-1, 1]) {
        const th = thA + sg * PV.tangentialOffset / ds;
        const frP = frame(...eP(PV.off, th), nAng(th)), hw = PV.width / 2, hd = PV.depth / 2;
        LMK.put(matDprWhite, box(frP, 0, 0, PV.height, PV.depth, 0.5, PV.width), fid);
        for (const sv of [-1, 1]) LMK.put(matDprWhite, box(frP, 0, sv * (hw - 0.45), Y.plinthTop - SP.embed, PV.depth - 0.4, PV.height + SP.embed - Y.plinthTop + SP.embed, 0.4), fid);
        LMK.put(mat3dSenRed, box(frP, hd + 0.04, 0, PV.height + 0.12, 0.12, 0.30, PV.width - 2.0), fid);
        LMK.put(matGbkSteel, box(frP, 0.6, 0, Y.plinthTop - SP.embed, 0.18, 1.15, PV.width - 1.9), fid);
      }
    }

    /* 5) Temu Gelang ring roof: membrane ring + steel tension ring at the oculus + 96 radial ribs on top and girders below */
    const rxRo = rxO + 3.8, rzRo = rzO + 3.8;
    LMK.put(matGbkRoof, ellipseRing(cx, cz, ang, rxRo, rzRo, rxR, rzR, yRoofBot, yRoofTop, 96), fid);
    LMK.put(matGbkTruss, ellipseRing(cx, cz, ang, rxR + 1.2, rzR + 1.2, rxR - 0.6, rzR - 0.6, th => yRoofBot(th) - 1.1, th => yRoofTop(th) + 0.22, 96), fid);
    /* LED halo as a band on the oculus ring's inner face, facing the pitch, clear of the girders */
    LMK.put(matStadFlood, ellipseRing(cx, cz, ang, rxR - 0.6, rzR - 0.6, rxR - 0.72, rzR - 0.72, th => yRoofBot(th) - 0.95, th => yRoofBot(th) - 0.45, 96), fid);
    LMK.put(matGbkRoof, eRing(FC.fasciaOut, FC.fasciaIn, th => yRoofBot(th) - FC.fasciaDrop, th => yRoofBot(th) + 0.04), fid);
    /* Exposed Temu Gelang truss under the roof, read triangulated as in Street View */
    /* One girder axis per bay, shared by the truss landings and the rib/girder loop below */
    const girderAB = th => [f.P(Math.cos(th) * (rxR + 1.15), Math.sin(th) * (rzR + 1.15)), f.P(Math.cos(th) * (rxO + FC.fasciaIn - 0.35), Math.sin(th) * (rzO + FC.fasciaIn - 0.35))];
    const gSpan = FC.fasciaIn - 0.35 + rxO - (rxR + 1.15);
    const onGirder = (th, r) => { const [gA, gB] = girderAB(th), t = (r - (rxR + 1.15)) / gSpan; return [gA[0] + (gB[0] - gA[0]) * t, yRoofBot(th) - 0.97, gA[1] + (gB[1] - gA[1]) * t]; };
    for (let k = 0; k < FC.cols; k++) {
      const th = colTh(k), dTh = Math.PI / FC.cols;
      const [ax, az] = eP(FC.colOff, th), A = [ax, FC.beamY[1], az];
      /* Warren truss: a V from the ring beam to this bay's girder soffit (girder bottom = yRoofBot - 1.0) and one diagonal
         to the next bay's girder, all in the same rotational sense so no two members cross */
      for (const B of [onGirder(th, rxO + FC.fasciaIn - 0.55), onGirder(th, rxO - 8.0), onGirder(th + 2 * dTh, rxO + 1.2)]) LMK.put(matGbkMetal, tubeBetween(A, B, 0.16, 6), fid);
    }
    for (let k = 0; k < SP.ribs; k++) {
      const th = ((k + 0.5) / SP.ribs) * Math.PI * 2;
      /* Ribs and girders start 5 cm inside the oculus ring and stop 0.35 m short of the fascia inner face */
      const [[ax, az], [bx, bz]] = girderAB(th);
      const len = Math.hypot(bx - ax, bz - az), frR = frame((ax + bx) / 2, (az + bz) / 2, Math.atan2(bz - az, bx - ax));
      LMK.put(matGbkRoof, box(frR, 0, 0, yRoofTop(th) - SP.embed, len, 0.8, 0.55), fid);
      LMK.put(matGbkTruss, box(frR, 0, 0, yRoofBot(th) - 1.0, len, 1.0 + SP.embed, 0.45), fid);
    }

    /* 6) Plaza ring between Jl. Lingkar Stadion and the jogging/cycle loop: lamps + gate planters, skipping every mapped spoke */
    for (const th of plaza.lamps) {
      const [lx, lz] = f.P(Math.cos(th) * rxO * RP.lampK, Math.sin(th) * rzO * RP.lampK);
      LMK.put(matGbkSteel,  cyl(lx, lz, PLINTH_EMBED_Y, 6.5, 0.11, 0.07, 6), fid);
      LMK.put(matWarmAmber, new THREE.SphereGeometry(0.28, 6, 5).translate(lx, 6.58, lz), fid);
    }
    plaza.gates.forEach((tg, gi) => {
      const [px, pz] = f.P(Math.cos(tg) * rxO * RP.gateK, Math.sin(tg) * rzO * RP.gateK);
      const frG = frame(px, pz, ang + tg);
      LMK.put(matAndesite, box(frG, 0, 0, PLINTH_EMBED_Y, 3.2, 0.65 - PLINTH_EMBED_Y, 7.2), fid);
      LMK.put(matHedgeGrn, box(frG, 0, 0, 0.62, 2.4, 0.5, 6.4), fid);
      LMK.put(gi % 2 === 0 ? mat3dSenBlue : mat3dSenRed, box(frG, -1.8, 0, PLINTH_EMBED_Y - 0.05, 0.48, 3.9 - PLINTH_EMBED_Y, 2.2), fid);
    });

    void logoGbk; void matRoofDark; void mat3dSenOrange; void matSencyAcp; void mat3dSenGold;
  });

  /* =========================================================================
     4) ISTORA SENAYAN GBK (w403720892) — 23-Pleat Zigzag Folded-Plate Roof!
        + Suppress duplicate overlapping OSM polygon w1471818359!
     ========================================================================= */
  addDet('w1471818359', () => { /* intentionally suppressed duplicate polygon overlapping Istora */ });

  addDet('w403720892', ({ fid, f, o }) => {
    const L = Math.min(112, Math.max(88, o.L * 0.94));
    const W = Math.min(82, Math.max(66, o.W * 0.92));
    /* Plasa & podium beton putih + tribun terbuka & galeri keliling (persis foto istora_wiki.jpg!) */
    LMK.put(stoneLM,     box(f, 0, 0, 0, L + 10, 0.85, W + 10), fid);
    LMK.put(matDprWhite, box(f, 0, 0, 0.85, L - 4, 3.2, W - 4), fid);
    LMK.put(matGbkGlass, box(f, 0, 0, 4.05, L - 8, 9.8, W - 8), fid);
    /* Balkon keliling beton putih (concourse elevated deck) & balok raker beton miring */
    LMK.put(matDprWhite, box(f, 0, 0, 11.2, L + 2.4, 0.95, W + 2.4), fid);
    for (let u = -L * 0.46; u <= L * 0.46; u += 6.2) {
      for (const sd of [-1, 1]) {
        LMK.put(matDprWhite, box(f, u, sd * (W * 0.5 + 0.5), 0.85, 0.58, 14.5, 0.58), fid);
        /* Balok raker diagonal beton ekspos penyangga balkon */
        const gRak = new THREE.BoxGeometry(0.45, 7.2, 0.55);
        gRak.rotateX(sd * 0.42); gRak.rotateY(f.ry);
        const [rx, rz] = f.P(u, sd * (W * 0.46));
        gRak.translate(rx, 8.2, rz);
        LMK.put(matDprWhite, gRak, fid);
      }
    }
    /* 17 LIPATAN ATAP ZIGZAG BAJA PUTIH TEBAL (SOLID FOLDED-PLATE PRISMS — persis foto asli istora_wiki.jpg!)
       Dibangun sebagai prisma padat miring berketebalan 0.45 m agar bebas self-shadow acne & berkilau putih tajam! */
    const nPleats = 17, pStep = (L + 6) / nPleats, yVal = 15.6, yPeak = 18.2, hW = W * 0.5 + 4.2;
    const slopeRun = pStep * 0.5, slopeRise = yPeak - yVal;
    const slopeLen = Math.hypot(slopeRun, slopeRise) + 0.12;
    const slopeAng = Math.atan2(slopeRise, slopeRun);
    for (let i = 0; i < nPleats; i++) {
      const u0 = -(L + 6) * 0.5 + i * pStep;
      for (const sd of [-1, 1]) {
        const uMid = u0 + pStep * (sd < 0 ? 0.25 : 0.75);
        const [px, pz] = f.P(uMid, 0);
        const gPl = new THREE.BoxGeometry(slopeLen, 0.42, hW * 2);
        gPl.rotateZ(sd < 0 ? slopeAng : -slopeAng);
        gPl.rotateY(f.ry);
        gPl.translate(px, (yVal + yPeak) * 0.5, pz);
        LMK.put(matDprWhite, gPl, fid);
      }
      /* Balok punggung puncak & ujung segitiga fascia putih */
      const uPeak = u0 + pStep * 0.5;
      LMK.put(matDprWhite, box(f, uPeak, 0, yPeak - 0.16, 0.42, 0.34, hW * 2), fid);
    }
    /* Pita merah-putih halus di bibir balkon Istora */
    LMK.put(matGbkSeatR, box(f, 0, 0, 12.15, L + 2.6, 0.35, W + 2.6), fid);
  });

  /* =========================================================================
     5) STADION AKUATIK GBK (r7313454 — Andra Matin 2018)
        Persis foto akuatik_gbk.jpg: pilar beton putih eksternal raksasa di luar bangunan,
        atap 5 ombak lipat putih + space-frame baja gelap di bawah + tanggul rumput hijau miring!
     ========================================================================= */
  addDet('r7313454', ({ fid, f, o }) => {
    const L = Math.min(186, Math.max(146, o.L * 0.90));
    const W = Math.min(96,  Math.max(76,  o.W * 0.88));
    /* Tanggul rumput hijau miring + undakan beton putih (persis dasar foto akuatik_gbk.jpg!) */
    LMK.put(matHedgeGrn, box(f, 0, 0, 0.0, L + 12, 1.4, W + 12), fid);
    LMK.put(stoneLM,     box(f, 0, 0, 0.4, L + 2, 1.2, W + 2), fid);
    /* Kolam renang Olimpiade 50 m + kolam loncat indah biru jernih & tribun putih bertingkat di dalam */
    LMK.put(matPoolBlu,  box(f, -22, 0, 1.65, 56, 0.25, 28), fid);
    LMK.put(matPoolBlu,  box(f,  34, 0, 1.65, 28, 0.25, 24), fid);
    LMK.put(matDprWhite, box(f,  52, 0, 1.65, 4.2, 10.5, 4.2), fid);
    LMK.put(matDprWhite, box(f, 0, -W * 0.34, 1.6, L * 0.78, 8.8, 16), fid);
    LMK.put(matDprWhite, box(f, 0, +W * 0.34, 1.6, L * 0.78, 6.2, 12), fid);
    /* Pilar beton putih eksternal monumental berjajar di luar badan bangunan (persis akuatik_gbk.jpg!) */
    const nPier = 10;
    for (let i = 0; i <= nPier; i++) {
      const t = i / nPier, u = (t - 0.5) * L;
      const waveH = 17.5 + 4.4 * Math.sin(t * Math.PI * 5.0 * 0.95);
      for (const sd of [-1, 1]) {
        const hP = sd < 0 ? waveH : 15.4;
        LMK.put(matDprWhite, box(f, u, sd * (W * 0.5 + 1.8), 0.4, 2.2, hP, 3.6), fid);
      }
    }
    /* ATAP PARAMETRIK 5 OMBAK ANDRA MATIN: sisi barat berombak 5 puncak -> melandai datar tenang ke sisi timur! */
    const nu = 50, nv = 12;
    const yWave = (tu, tv) => {
      const w5 = Math.sin(tu * Math.PI * 5.0) * 3.8 + Math.sin(tu * Math.PI) * 2.2;
      /* 5 ombak dramatis di tv = 0 (-W/2) mereda mulus menjadi datar tenang di tv = 1 (+W/2)! */
      return 16.5 + w5 * (1.0 - tv * 0.85) + (1.0 - tv) * 2.4;
    };
    const topP = [], botP = [], idx = [];
    for (let i = 0; i <= nu; i++) {
      const tu = i / nu, u = (tu - 0.5) * (L + 8);
      for (let j = 0; j <= nv; j++) {
        const tv = j / nv, v = (tv - 0.5) * (W + 12);
        const yT = yWave(tu, tv);
        const [wx, wz] = f.P(u, v);
        topP.push(wx, yT, wz);
        botP.push(wx, yT - 1.25, wz);
      }
    }
    const stride = nv + 1;
    for (let i = 0; i < nu; i++) {
      for (let j = 0; j < nv; j++) {
        const a = i * stride + j, b = (i + 1) * stride + j, c = b + 1, d = a + 1;
        idx.push(a, b, c, a, c, d);
      }
    }
    const gTop = new THREE.BufferGeometry();
    gTop.setAttribute('position', new THREE.Float32BufferAttribute(topP, 3));
    gTop.setIndex(idx); gTop.computeVertexNormals();
    LMK.put(matGbkRoof, (gTop.index ? gTop.toNonIndexed() : gTop), fid);
    /* Space-frame baja hitam pekat di bawah kulit atap putih */
    const gBot = new THREE.BufferGeometry();
    gBot.setAttribute('position', new THREE.Float32BufferAttribute(botP, 3));
    gBot.setIndex(idx); gBot.computeVertexNormals();
    LMK.put(matGbkTruss, (gBot.index ? gBot.toNonIndexed() : gBot), fid);
  });

  /* =========================================================================
     6) INDONESIA ARENA GBK (w29203124 — FIBA 2023)
        Persis foto indonesia_arena.jpg: podium kolonade beton 2 lantai berjajar kolom ramping
        + overhang tritisan putih + drum metalik perak elips mulus bertingkat + kubah atap datar melengkung!
     ========================================================================= */
  addDet('w29203124', ({ fid, cx, cz, f, o }) => {
    const ang = o.a;
    const L = Math.min(138, Math.max(108, o.L * 0.90)), W = Math.min(108, Math.max(86, o.W * 0.88));
    /* Podium 2 lantai bergaya GBK (VERIFIED step_99 & step_167 May 2025!):
       Cool pale-grey concrete/granite plaza deck (ZERO muddy brown square!), stepped white perimeter rim,
       geometric perforated roster infill panels, & stacked elliptical louvered silver drum! */
    LMK.put(matDprPaverG,     box(f, 0, 0, -0.10, L + 16, 0.52, W + 16), fid);
    LMK.put(matDprWhite,      box(f, 0, 0,  0.40, L + 14.5, 0.16, W + 14.5), fid);
    LMK.put(matDprPaverG,     box(f, 0, 0,  0.46, L + 8,  0.46, W + 8), fid);
    LMK.put(matGbkGlass,      box(f, 0, 0,  0.92, L - 4,  10.2, W - 4), fid);
    LMK.put(matDprWhite,      box(f, 0, 0,  5.8,  L + 1.2, 0.65, W + 1.2), fid);
    LMK.put(matDprWhite,      box(f, 0, 0, 11.1,  L + 3.2, 1.35, W + 3.2), fid);
    for (let u = -L * 0.48; u <= L * 0.48; u += 6.0) {
      for (const sd of [-1, 1]) {
        LMK.put(matDprWhite, box(f, u, sd * (W * 0.5 + 0.4), 0.9, 0.65, 10.4, 0.65), fid);
        if (Math.abs(u) > 12) LMK.put(matDprTravertine, box(f, u + 3.0, sd * (W * 0.5 - 0.1), 6.45, 4.8, 3.8, 0.25), fid); // perforated roster bays
      }
    }
    for (let v = -W * 0.46; v <= W * 0.46; v += 6.0) {
      for (const sd of [-1, 1]) LMK.put(matDprWhite, box(f, sd * (L * 0.5 + 0.4), v, 0.9, 0.65, 10.4, 0.65), fid);
    }
    /* Drum metalik perak elips bertingkat dengan 4 cincin basketry louver kantilever ikonik (`step_304_shot_2` May 2025 SV!) */
    const rxD = L * 0.43, rzD = W * 0.43;
    LMK.put(matGbkMetal, new THREE.CylinderGeometry(1, 1, 8.5, 48).scale(rxD, 1, rzD).rotateY(-ang).translate(cx, 16.5, cz), fid);
    for (const [yRing, sR, hBand] of [[13.2, 1.055, 1.25], [16.2, 1.085, 1.35], [19.4, 1.065, 1.30], [23.8, 1.095, 1.45]]) {
      LMK.put(matSencyAcp, new THREE.CylinderGeometry(1, 0.97, hBand, 48).scale(rxD * sR, 1, rzD * sR).rotateY(-ang).translate(cx, yRing, cz), fid);
      LMK.put(matDprWhite, new THREE.TorusGeometry(1, 0.011, 6, 48).scale(rxD * (sR + 0.008), rzD * (sR + 0.008), 16.0).rotateX(Math.PI * 0.5).rotateY(-ang).translate(cx, yRing + hBand * 0.48, cz), fid);
    }
    LMK.put(matGbkTruss, new THREE.CylinderGeometry(1, 1, 2.2, 48).scale(rxD * 0.96, 1, rzD * 0.96).rotateY(-ang).translate(cx, 21.6, cz), fid);
    LMK.put(matGbkMetal, new THREE.CylinderGeometry(0.95, 1.04, 5.4, 48).scale(rxD * 1.04, 1, rzD * 1.04).rotateY(-ang).translate(cx, 25.0, cz), fid);
    LMK.put(matGbkRoof,  new THREE.SphereGeometry(1, 36, 14, 0, Math.PI * 2, 0, Math.PI * 0.34).scale(rxD * 1.00, 9.5, rzD * 1.00).rotateY(-ang).translate(cx, 22.8, cz), fid);
    LMK.put(matDprTravertine, new THREE.CylinderGeometry(1, 1, 0.25, 36).scale(rxD * 0.36, 1, rzD * 0.36).rotateY(-ang).translate(cx, 32.15, cz), fid); // pale central oculus medallion (step_99!)
    // TRUE 3D `INDONESIA ARENA` architectural fascia letters on south/front podium crown
    const [iaX, iaZ] = f.P(0, W * 0.5 + 1.85);
    put3DText(LMK, matDprWhite, 'INDONESIA ARENA', iaX, 11.25, iaZ, f.v[0], f.v[1], 1.75, 0.34, fid, 0.14, 0.18);
    void logoIndArena;
  });

  /* =========================================================================
     7) STADION MADYA (r10398135), TENNIS INDOOR (w153303501) & HUTAN KOTA PLATARAN (w754513774)
     ========================================================================= */
  addDet('r10398135', ({ fid, cx, cz, f, o }) => {
    /* STADION MADYA: Lintasan atletik oval 400 m + rumput hijau oval + kanopi membran lengkung kembar! */
    const ang = o.a;
    LMK.put(stoneLM,     new THREE.CylinderGeometry(1, 1, 0.35, 48).scale(92, 1, 64).rotateY(-ang).translate(cx, 0.18, cz), fid);
    LMK.put(matGbkTrack, new THREE.CylinderGeometry(1, 1, 0.28, 48).scale(78, 1, 48).rotateY(-ang).translate(cx, 0.42, cz), fid);
    LMK.put(matGbkTurf,  new THREE.CylinderGeometry(1, 1, 0.28, 40).scale(58, 1, 32).rotateY(-ang).translate(cx, 0.56, cz), fid);
    /* Tribun & kanopi lengkung kembar di kedua sisi panjang */
    for (const sd of [-1, 1]) {
      LMK.put(matDprWhite, box(f, 0, sd * 56, 0.4, 128, 10.5, 18), fid);
      LMK.put(matGbkSeatR, box(f, 0, sd * 50, 2.2, 122, 6.8, 10), fid);
      const gCan = new THREE.BoxGeometry(132, 0.65, 24);
      gCan.rotateX(sd * -0.16); gCan.rotateY(f.ry);
      const [cxC, czC] = f.P(0, sd * 54);
      gCan.translate(cxC, 15.6, czC);
      LMK.put(matGbkRoof, gCan, fid);
      for (let u = -58; u <= 58; u += 14.5) LMK.put(matGbkSteel, box(f, u, sd * 63, 0.4, 0.7, 15.8, 0.7), fid);
    }
  });

  addDet('w153303501', ({ fid, cx, cz, f, o }) => {
    /* TENNIS INDOOR STADIUM GBK: aula kubah berusuk putih bersih (lapangan outdoor dipindah akurat ke r20307851!) */
    const L = Math.min(68, Math.max(54, o.L * 0.90)), W = Math.min(62, Math.max(48, o.W * 0.88));
    LMK.put(matDprWhite, box(f, 0, 0, 0, L, 10.5, W), fid);
    LMK.put(matGbkGlass, box(f, 0, 0, 1.8, L + 0.4, 6.2, W * 0.65), fid);
    LMK.put(matGbkRoof,  new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.42).scale(L * 0.52, 9.5, W * 0.52).rotateY(f.ry).translate(cx, 10.0, cz), fid);
  });

  /* STADION TENIS OUTDOOR GBK (r20307851 — Center Court x:-3132..-3063, z:3909.5..3979.5, persis top-right Image #2!) */
  addDet('r20307851', ({ fid, cx, cz }) => {
    const fC = frame(-3097.5, 3944.6, 0);
    const W = 68.5, D = 69.5, stT = 13.5, H = 10.8;
    /* Lapangan luar hijau-toska + 2 lapangan hard-court biru-hijau kejuaraan (w403720857 & w403720853) terbuka ke langit! */
    LMK.put(matCourtGreen, box(fC, 0, 0, 0.08, W - 2.0, 0.16, D - 2.0), fid);
    for (const dx of [-8.0, 11.0]) {
      LMK.put(matGbkCourt,   box(fC, dx, 0, 0.24, 11.5, 0.08, 24.0), fid);
      /* Garis lapangan tenis putih + net tengah */
      LMK.put(matWhiteClean, box(fC, dx, -11.8, 0.33, 11.2, 0.03, 0.18), fid);
      LMK.put(matWhiteClean, box(fC, dx,  11.8, 0.33, 11.2, 0.03, 0.18), fid);
      LMK.put(matWhiteClean, box(fC, dx - 5.5, 0, 0.33, 0.18, 0.03, 23.8), fid);
      LMK.put(matWhiteClean, box(fC, dx + 5.5, 0, 0.33, 0.18, 0.03, 23.8), fid);
      LMK.put(matWhiteClean, box(fC, dx, 0, 0.34, 12.2, 0.92, 0.12), fid);
    }
    /* 4 Sisi Tribun Beton Bertingkat Putih Mengelilingi Lapangan (Hollow Open-Air Bowl — ZERO solid box!) */
    for (const [du, dv, bw, bd, isEW] of [
      [-W * 0.5 + stT * 0.5, 0, stT, D, true],
      [ W * 0.5 - stT * 0.5, 0, stT, D, true],
      [0, -D * 0.5 + stT * 0.5, W - stT * 2, stT, false],
      [0,  D * 0.5 - stT * 0.5, W - stT * 2, stT, false],
    ]) {
      LMK.put(matDprWhite, box(fC, du, dv, 0.0, bw, H, bd), fid);
      /* 4 anak tangga tribun bertingkat menghadap ke lapangan tengah */
      for (let t = 0; t < 4; t++) {
        const inset = (3 - t) * 2.2;
        const stepH = 1.8 + t * 2.0;
        const sMat = t % 2 === 0 ? matGbkSeatW : matPsSlateBlue;
        if (isEW) {
          const sx = du > 0 ? du - stT * 0.5 + inset * 0.5 : du + stT * 0.5 - inset * 0.5;
          LMK.put(sMat, box(fC, sx, dv, 0.3, 2.4, stepH, bd - stT * 1.4), fid);
        } else {
          const sz = dv > 0 ? dv - stT * 0.5 + inset * 0.5 : dv + stT * 0.5 - inset * 0.5;
          LMK.put(sMat, box(fC, du, sz, 0.3, bw, stepH, 2.4), fid);
        }
      }
      /* Lis atap putih tipis di tepi luar tribun */
      LMK.put(matGbkRoof, box(fC, du, dv, H, bw + 1.2, 0.72, bd + 1.2), fid);
    }
    /* 4 Menara lampu sorot sudut Stadion Tenis Outdoor GBK */
    for (const sx of [-W * 0.48, W * 0.48]) {
      for (const sz of [-D * 0.48, D * 0.48]) {
        const [lx, lz] = fC.P(sx, sz);
        LMK.put(matGbkSteel,  cyl(lx, lz, H, 13.5, 0.36, 0.22, 8), fid);
        LMK.put(matStadFlood, box(frame(lx, lz, Math.atan2(-sz, -sx)), 0, 0, H + 12.6, 3.8, 1.5, 0.45), fid);
      }
    }
    void cx; void cz;
  });

  /* STADION BASEBALL GBK — TRIBUN UTAMA MELENGKUNG PUTIH (w679209750 — 9-vertex chevron grandstand hugging w679209748!) */
  addDet('w679209750', ({ fid, ring }) => {
    /* Persis citra satelit Image #2: tribun beratap putih kantilever melengkung mengikuti tapak chevron 9 titik w679209750,
       terbuka 100% ke timur laut (Lapangan Baseball w679209748), ZERO kotak abu-abu polos menutupi lapangan! */
    const H = 13.8;
    LMK.put(matDprWhite,  ext([safeInset(ring, 0.25)], -0.15, 4.2), fid);
    LMK.put(matGbkGlass,  ext([safeInset(ring, 1.15)], 4.2, 10.6), fid);
    LMK.put(matDprWhite,  ext([safeInset(ring, 0.30)], 10.6, 12.2), fid);
    /* Barisan pilar eksterior putih di sekeliling punggung tribun */
    for (const e of edges(ring, 14)) {
      const nP = Math.max(2, Math.floor(e.l / 9.5));
      for (let k = 1; k < nP; k++) {
        LMK.put(matDprWhite, box(e.fr, (k / nP) * e.l, -0.35, 0.0, 0.95, 12.6, 1.15), fid);
      }
    }
    /* Atap membran/baja putih lebar kantilever di atas tribun chevron + rusuk baja gelap + kotak pers di belakang home plate */
    LMK.put(matGbkTruss,  ext([safeInset(ring, 0.65)], 12.2, 13.3), fid);
    LMK.put(matGbkRoof,   ext([ring], 13.3, H + 0.95), fid);
    LMK.put(matGbkRoof,   ext([safeInset(ring, 3.2)], H + 0.90, H + 1.85), fid);
    /* Press box kaca & VIP lounge menghadap home plate (-3092, 4096) */
    const fPress = frame(-3104.5, 4100.5, -0.40);
    LMK.put(matDprWhite, box(fPress, 0, 0, H + 1.5, 22.0, 3.4, 8.5), fid);
    LMK.put(matGbkGlass, box(fPress, 0, 4.2, H + 2.0, 19.5, 2.1, 0.55), fid);
    LMK.put(matGbkRoof,  box(fPress, 0, 0.5, H + 4.9, 24.0, 0.45, 10.2), fid);
    /* 3 Menara lampu sorot tinggi di belakang atap tribun Baseball */
    for (const [lx, lz] of [[-3094, 4034], [-3126, 4112], [-3042, 4148]]) {
      LMK.put(matGbkSteel,  cyl(lx, lz, H + 0.5, 16.0, 0.42, 0.24, 8), fid);
      LMK.put(matStadFlood, box(frame(lx, lz, 0.65), 0, 0, H + 15.6, 4.6, 1.8, 0.55), fid);
    }
  });

  addDet('w754513774', ({ fid, cx, cz, f, o }) => {
    /* HUTAN KOTA BY PLATARAN (`w754513774`, ZERO Z-FIGHTING OVERHAUL — VERIFIED `step_272_shot_3`!):
       - Purged flat green r=46m disc that z-fought GBK walkways & w754513755 pond!
       - Contoured travertine & teak pavilion terrace strictly hugging the 3 `Tiga Dari` lobes (`-0.15..0.58 m`)
       - 3 Sculpted Ribbed Organic Cream Dome Pavilions (`16` radial ribs + deep bronze eave rings + warm teak mullions!)
       - Cleanly offset `Rumah Kaca` conservatory (`-2320.5, 4312.5`) joined via glazed vestibule (ZERO clipping into Dome 3!)
       - Formal turquoise reflecting pool & white stone fountain walkway elevated on a raised travertine plinth
         (`y = 0.52..0.64 m` -> STRICTLY ABOVE OSM pond `w754513755` `y <= 0.22 m` -> ZERO white border slicing through water!)
       - Teak lakeside viewing deck, lotus foliage, woven dining gazebo, garden benches & TRUE 3D `HUTAN KOTA PLATARAN`! */
    // 1) Contoured elevated teak & travertine terrace deck hugging the 3 dome pavilions (NO giant z-fighting green disc!)
    LMK.put(matDprTravertine, box(f, -2.0, 2.0, -0.15, 50.0, 0.55, 28.0), fid);
    LMK.put(woodLM,           box(f, -2.0, 2.0,  0.38, 46.5, 0.20, 24.5), fid);
    // Crisp stepped travertine entrance stair descending toward the reflecting terrace
    LMK.put(matDprTravertine, box(f, -2.0, -13.2, -0.15, 38.0, 0.42, 3.2), fid);
    LMK.put(matDprTravertine, box(f, -2.0, -15.4, -0.15, 34.0, 0.26, 2.6), fid);

    // 2) 3 Signature Sculpted Ribbed Organic Cream/Beige Dome Pavilions (`Tiga Dari`) on exact OSM lobes!
    for (const [dxD, dzD, rD, hCyl] of [[-2279.0, 4274.5, 9.8, 4.6], [-2290.0, 4293.0, 11.0, 5.2], [-2304.0, 4306.5, 9.0, 4.4]]) {
      LMK.put(matDprTravertine, cyl(dxD, dzD, 0.40, 0.65, rD + 0.85, rD + 0.55, 24), fid);
      LMK.put(matPsDrumGlass,   cyl(dxD, dzD, 1.05, hCyl, rD - 0.48, rD - 0.48, 24), fid);
      LMK.put(w1Bronze,         cyl(dxD, dzD, 1.05 + hCyl - 0.35, 0.55, rD + 0.95, rD + 0.72, 24), fid); // deep bronze overhanging eave ring
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        LMK.put(woodLM, cyl(dxD + Math.cos(a) * (rD - 0.05), dzD + Math.sin(a) * (rD - 0.05), 0.95, hCyl + 0.1, 0.18, 0.16, 6), fid);
        // Sculpted curved radial champagne-cream roof ribs articulating the dome shell!
        const rMid = rD * 0.56;
        const frRib = frame(dxD + Math.cos(a) * rMid, dzD + Math.sin(a) * rMid, a);
        const gRib = new THREE.BoxGeometry(rD * 0.92, 0.24, 0.24);
        gRib.rotateZ(-0.56);
        gRib.rotateY(frRib.ry);
        gRib.translate(dxD + Math.cos(a) * rMid, 1.05 + hCyl + rD * 0.30, dzD + Math.sin(a) * rMid);
        LMK.put(matPsCream, gRib, fid);
      }
      const gShell = new THREE.SphereGeometry(rD + 0.35, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.48);
      gShell.scale(1.0, 0.60, 1.0);
      gShell.translate(dxD, 1.05 + hCyl + 0.18, dzD);
      LMK.put(matDprTravertine, gShell, fid);
      LMK.put(matWarmAmber,     cyl(dxD, dzD, 1.05 + hCyl + rD * 0.58, 0.65, 1.35, 1.15, 12), fid);
      LMK.put(w1Bronze,         cyl(dxD, dzD, 1.05 + hCyl + rD * 0.58 + 0.65, 0.45, 1.60, 0.25, 12), fid);
    }

    // 3) Cleanly Offset Dark-Steel Glass Conservatory (`Rumah Kaca` at `-2320.5, 4312.5`) linked by glazed vestibule (ZERO Dome-3 clip!)
    const fCons = frame(-2320.5, 4312.5, 0.55);
    LMK.put(woodLM,         box(fCons, 0, 0, -0.15, 19.5, 0.72, 13.5), fid);
    LMK.put(matPsDrumGlass, box(fCons, 0, 0,  0.56, 15.8, 5.2,  9.6), fid);
    LMK.put(matGbkTruss,    box(fCons, 0, 0,  5.72, 17.0, 0.48, 10.8), fid);
    LMK.put(matCyanGlass,   box(fCons, 0, 0,  6.20, 15.4, 0.20,  9.2), fid);
    for (let du = -7.6; du <= 7.6; du += 2.53) {
      for (const dv of [-4.9, 4.9]) LMK.put(matGbkTruss, box(fCons, du, dv, 0.56, 0.20, 5.2, 0.24), fid);
    }
    // Outdoor teak dining pergola + warm cafe tables & chairs behind Tiga Dari
    const fDin = frame(-2268.0, 4296.0, 0.55);
    LMK.put(woodLM,       box(fDin, 0, 0, -0.15, 16.5, 0.68, 11.0), fid);
    LMK.put(woodLM,       box(fDin, 0, 0,  3.55, 15.6, 0.22,  9.8), fid);
    LMK.put(matWarmAmber, box(fDin, 0, 0,  3.40, 13.5, 0.10,  7.6), fid);
    for (const du of [-7.2, 0, 7.2]) {
      for (const dv of [-4.4, 4.4]) LMK.put(matGbkTruss, cyl(...fDin.P(du, dv), 0.48, 3.1, 0.12, 0.10, 6), fid);
    }
    for (const du of [-5.0, -1.6, 1.8, 5.0]) {
      for (const dv of [-2.2, 2.2]) {
        const [tx, tz] = fDin.P(du, dv);
        LMK.put(matDprWhite, cyl(tx, tz, 0.54, 0.72, 0.58, 0.58, 10), fid);
        LMK.put(woodLM,      box(frame(tx + 0.8, tz, 0), 0, 0, 0.54, 0.42, 0.46, 0.42), fid);
        LMK.put(woodLM,      box(frame(tx - 0.8, tz, 0), 0, 0, 0.54, 0.42, 0.46, 0.42), fid);
      }
    }

    // 4) Iconic Elevated Turquoise Reflecting Pool + Crisp White Stone Fountain Walkway
    //    Plinth top y=0.64m sits STRICTLY ABOVE OSM pond `w754513755` (`y <= 0.22m`) -> ZERO diagonal white border Z-fighting!!
    const fPool = frame(-2312.0, 4265.0, -0.78);
    LMK.put(matDprTravertine, box(fPool, 0, 0, -0.15, 36.4, 0.72, 15.8), fid);
    LMK.put(matDprWhite,      box(fPool, 0, 0,  0.54, 34.4, 0.16, 13.8), fid);
    LMK.put(matPoolBlu,       box(fPool, 0, 0,  0.58, 32.0, 0.14, 11.4), fid);
    LMK.put(matDprWhite,      box(fPool, 0, 0,  0.72, 33.4, 0.12,  2.5), fid); // crisp elevated central fountain walkway
    for (const du of [-11, 0, 11]) {
      for (const dv of [-3.6, 3.6]) {
        const [jx, jz] = fPool.P(du, dv);
        LMK.put(matDprWhite,  cyl(jx, jz, 0.72, 1.15, 0.24, 0.08, 8), fid);
        const [bxL, bzL] = fPool.P(du, dv * 2.02);
        LMK.put(w1Bronze,     cyl(bxL, bzL, 0.54, 0.85, 0.11, 0.09, 6), fid);
        LMK.put(matWarmAmber, new THREE.SphereGeometry(0.18, 6, 5).translate(bxL, 1.44, bzL), fid);
      }
    }
    // Cantilevered teak lakeside viewing deck & curved planter border softening transition toward natural pond `w754513755`
    LMK.put(woodLM,      box(fPool, 0, -9.6, 0.42, 24.0, 0.22, 3.8), fid);
    LMK.put(matHedgeGrn, box(fPool, -15.0, 8.8, 0.50, 7.0, 0.65, 1.8), fid);
    LMK.put(matHedgeGrn, box(fPool,  15.0, 8.8, 0.50, 7.0, 0.65, 1.8), fid);

    // 5) TRUE 3D Gold `HUTAN KOTA PLATARAN` Entrance Monument facing Jl. Sudirman / Parkir Timur
    const fSign = frame(-2262.0, 4278.0, -0.58);
    LMK.put(matGbkTruss,  box(fSign, 0, 0, -0.15, 14.5, 2.45, 0.85), fid);
    LMK.put(matWarmAmber, box(fSign, 0, 0.46, 0.38, 13.2, 0.12, 0.10), fid);
    const [hkX, hkZ] = fSign.P(0, 0.48);
    put3DText(LMK, mat3dSenGold, 'HUTAN KOTA PLATARAN', hkX, 1.05, hkZ, fSign.v[0], fSign.v[1], 0.72, 0.16, fid, 0.12, 0.08);
    void cx; void cz; void o;
  });

  /* =========================================================================
     8) SENAYAN PARK (SPARK — FULL LAKESIDE ARCHITECTURAL REWORK!), THE DOME (PULAU SATU),
        HOTEL MULIA, FAIRMONT, PLAZA SENAYAN, SENAYAN CITY, FX SUDIRMAN, SUMMITMAS & KEMENDIKBUD
     ========================================================================= */
  addDet('w754516405', ({ fid, cx, cz, ring, f, o }) => {
    /* SENAYAN PARK (SPARK):
       - Concave-safe `safeInset` organic white horizontal ribbon facade + shimmering cyan-glass curtain wall!
       - Hollow white rooftop parapet + recessed dark-slate architectural roof (ZERO coplanar cap / ZERO peanut-butter blob!)
       - Clean glass skylights + sculpted rooftop timber sky-gardens aligned inside the roof!
       - ICONIC CURVED CANTILEVERED SKYWALK ON THE TRUE LAKESIDE (-v -> OVER DANAU SENAYAN OPEN WATER!!),
         complete with V-columns anchored into the lake, cyan translucent glass floor, steel outer arch & warm night LED!
       - Teak waterfront boardwalk & stone amphitheater steps hugging the -v shoreline + shimmering lake fountains! */
    const H = 19.2;
    LMK.put(matDprWhite,  ext([safeInset(ring, 0.12)], -0.15, 3.8), fid);
    LMK.put(matGbkGlass,  ext([safeInset(ring, 1.35)], 3.8, H - 1.5), fid);
    for (let y = 6.8; y <= H - 2.2; y += 3.15) {
      LMK.put(matDprWhite, ext([safeInset(ring, 0.22)], y, y + 0.68), fid);
    }
    const ry = putCleanRoof(ring, H, matDprWhite, matRoofDark, fid, 1.15, 1.55, 0.0);
    /* Architectural fifth facade (VERIFIED step_132.png!): crisp dark-slate waterproof membrane, glazed atrium
       clerestory skylight monitors, timber sky-deck boardwalk spine, screened louver HVAC yards, & lush rooftop greenery! */
    const uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
    LMK.put(matDprRoofConc, box(f, uM - 25, vM + 2.5, ry + 0.04, 128, 0.12, 4.2), fid); // rooftop maintenance spine
    for (const [du, dv, dL, dW] of [[-78, 3.0, 34, 14], [-22, 0.0, 36, 15], [22, 6.0, 26, 11]]) {
      LMK.put(matRoofDark,    box(f, uM + du, vM + dv, ry, dL, 0.42, dW), fid);
      LMK.put(matCyanGlass,   box(f, uM + du, vM + dv, ry + 0.42, dL * 0.64, 1.95, dW * 0.56), fid);
      LMK.put(matSencyAcp,    box(f, uM + du, vM + dv, ry + 2.35, dL * 0.68, 0.36, dW * 0.60), fid);
      LMK.put(matHedgeGrn,    box(f, uM + du, vM + dv - dW * 0.42, ry + 0.38, dL * 0.88, 0.78, 2.2), fid);
      LMK.put(matChartreuseL, box(f, uM + du, vM + dv + dW * 0.42, ry + 0.38, dL * 0.72, 0.62, 1.8), fid);
      LMK.put(matSencyLouver, box(f, uM + du + dL * 0.38, vM + dv, ry + 0.38, 4.8, 1.65, dW * 0.62), fid);
    }
    /* Jl. Gerbang Pemuda Frontage (VERIFIED step_87.png May 2025!):
       Curve-hugging sculptural silver-aluminum facade fins + vibrant vertical living green walls + open terraced
       heliconia/fan-palm planter beds tracing the REAL south-facing edges of SPARK's organic curved ring! */
    for (const e of edges(ring, 8.0)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      let ox = e.n[0], oz = e.n[1];
      if ((mx - cx) * ox + (mz - cz) * oz < 0) { ox = -ox; oz = -oz; }
      if (oz < 0.35) continue; // strictly south-facing Jl. Gerbang Pemuda facade!
      const outS = (ox * e.n[0] + oz * e.n[1] >= 0) ? 1 : -1;
      const nRib = Math.max(2, Math.floor(e.l / 7.5));
      for (let k = 0; k <= nRib; k++) {
        LMK.put(matSencyAcp, box(e.fr, (k / nRib) * e.l, -0.55 * outS, 3.8, 0.52, 14.5, 1.25), fid);
      }
      if (e.l > 14) {
        LMK.put(matHedgeGrn,    box(e.fr, e.l * 0.5, -0.45 * outS, 4.6, e.l * 0.55, 11.4, 0.42), fid);
        LMK.put(matChartreuseL, box(e.fr, e.l * 0.5, -0.62 * outS, 7.6, e.l * 0.42,  4.4, 0.30), fid);
      }
      /* Open terraced tropical heliconia & fan-palm planter ledge hugging south curb (NO perimeter fence!) */
      LMK.put(matDprPaverG,   box(e.fr, e.l * 0.5, -3.2 * outS, 0.04, e.l, 0.48, 3.4), fid);
      LMK.put(matChartreuseL, box(e.fr, e.l * 0.5, -3.2 * outS, 0.48, e.l * 0.94, 0.85, 2.4), fid);
      LMK.put(matHedgeDark,   box(e.fr, e.l * 0.5, -2.0 * outS, 0.56, e.l * 0.94, 1.20, 1.0), fid);
    }
    /* PROMENADE KAYU JATI & AMFITEATER BATU DI TEPI DANAU SENAYAN (-v = UTARA MENGHADAP DANAU & PULAU SATU!) */
    LMK.put(woodLM,      box(f, uM - 34, vM - 34, 0.08, 128, 0.52, 10.5), fid);
    LMK.put(stoneLM,     box(f, uM - 34, vM - 28.2, 0.14, 118, 0.95, 3.6), fid);
    LMK.put(matDprWhite, box(f, uM - 34, vM - 26.8, 0.90, 110, 0.72, 2.4), fid);
    /* Spiral pedestrian lakeside access ramp descending from promenade to Danau Sentani waterfront (step_132.png!) */
    {
      const [spx, spz] = f.P(uM - 74, vM - 36.5);
      LMK.put(matDprWhite, cyl(spx, spz, 0.10, 6.2, 4.4, 4.4, 18), fid);
      LMK.put(matCyanGlass, cyl(spx, spz, 5.2, 1.2, 4.55, 4.55, 18), fid);
    }
    /* Deretan payung kafe, meja bistro, lampu string hangat & tenda kafe putih tepi Danau Senayan (`step_317_shot_2`!) */
    for (let du = -92; du <= 24; du += 10.5) {
      const [px, pz] = f.P(uM + du, vM - 35.5);
      LMK.put(matGbkSteel,   cyl(px, pz, 0.55, 2.7, 0.09, 0.07, 6), fid);
      LMK.put(matWhiteClean, cyl(px, pz, 3.10, 0.55, 2.25, 0.22, 8), fid);
      LMK.put(woodLM,        cyl(px, pz, 0.58, 0.72, 0.62, 0.62, 10), fid);
      for (const aCh of [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5]) {
        LMK.put(matGbkSteel, box(frame(px + Math.cos(aCh) * 0.95, pz + Math.sin(aCh) * 0.95, aCh), 0, 0, 0.58, 0.44, 0.46, 0.44), fid);
      }
      LMK.put(matWarmAmber,  new THREE.SphereGeometry(0.26, 6, 5).translate(...(() => { const p = f.P(uM + du + 5.2, vM - 38.6); return [p[0], 1.45, p[1]]; })()), fid);
      // Warm lakeside bistro string-light posts along timber railing
      if (Math.round(du) % 2 === 0) {
        const [spX, spZ] = f.P(uM + du, vM - 39.2);
        LMK.put(matGbkSteel,  cyl(spX, spZ, 0.55, 3.6, 0.06, 0.05, 6), fid);
        LMK.put(matWarmAmber, new THREE.SphereGeometry(0.22, 6, 5).translate(spX, 4.18, spZ), fid);
      }
    }
    // Iconic White Tensile-Canopy Lakeside Café Terrace across the fountain cove (`step_317_shot_2`!)
    {
      const [tcX, tcZ] = f.P(uM - 10, vM - 46.5);
      const fTc = frame(tcX, tcZ, f.a);
      LMK.put(woodLM,        box(fTc, 0, 0, 0.14, 28.0, 0.42, 11.5), fid);
      LMK.put(matWhiteClean, box(fTc, 0, 0, 4.15, 25.0, 0.24, 9.8), fid);
      LMK.put(matWarmAmber,  box(fTc, 0, 0, 3.98, 22.0, 0.12, 7.6), fid);
      for (const du of [-11.5, -3.8, 3.8, 11.5]) {
        for (const dv of [-4.4, 4.4]) LMK.put(matGbkSteel, cyl(...fTc.P(du, dv), 0.15, 4.10, 0.14, 0.11, 8), fid);
        LMK.put(woodLM, cyl(...fTc.P(du * 0.72, 0), 0.56, 0.74, 0.68, 0.68, 10), fid);
      }
    }
    /* SKYWALK KACA MELENGKUNG IKONIK SPARK MENJOROK KE ATAS AIR DANAU SENAYAN (-v, teluk barat Pulau Satu!) */
    const swU0 = uM - 52, swV0 = vM - 22, swR = 26, segs = 32;
    const posDeck = [], posGlass = [], idx = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      /* Lengkung penuh menjorok ke -v (atas permukaan Danau Senayan!) dengan sudut -0.10*PI .. -0.90*PI */
      const a = Math.PI + (-0.06 + t * 1.12) * Math.PI;
      const ca = Math.cos(a), sa = Math.sin(a); // sa <= 0 => menjorok ke -v (danau!)
      const [ox, oz] = f.P(swU0 + ca * (swR + 2.5), swV0 + sa * (swR + 2.5));
      const [ix, iz] = f.P(swU0 + ca * (swR - 2.5), swV0 + sa * (swR - 2.5));
      posDeck.push(ox, 19.65, oz, ix, 19.65, iz, ox, 18.85, oz, ix, 18.85, iz);
      posGlass.push(ox, 20.95, oz, ix, 20.95, iz, ox, 19.68, oz, ix, 19.68, iz);
      /* 4 Pilar V-strut ramping menancap bersih ke dasar Danau Senayan + pita lampu LED bawah dek! */
      if (i === 7 || i === 14 || i === 20 || i === 26) {
        const mx = (ox + ix) * 0.5, mz = (oz + iz) * 0.5;
        LMK.put(matWhiteClean, cyl(mx, mz, -0.35, 19.3, 0.72, 0.50, 10), fid);
        LMK.put(matGbkSteel,   cyl(mx, mz, -0.35, 2.2,  1.45, 1.10, 12), fid);
      }
      if (i % 4 === 2) {
        LMK.put(matWarmAmber, new THREE.SphereGeometry(0.28, 6, 5).translate((ox + ix) * 0.5, 18.68, (oz + iz) * 0.5), fid);
      }
    }
    for (let i = 0; i < segs; i++) {
      const a = i * 4, b = (i + 1) * 4;
      idx.push(a, b, b + 1, a, b + 1, a + 1);
      idx.push(a + 2, b + 3, b + 2, a + 2, a + 3, b + 3);
      idx.push(a, a + 2, b + 2, a, b + 2, b);
      idx.push(a + 1, b + 3, a + 3, a + 1, b + 1, b + 3);
    }
    const gSw = new THREE.BufferGeometry();
    gSw.setAttribute('position', new THREE.Float32BufferAttribute(posDeck, 3));
    gSw.setIndex(idx); gSw.computeVertexNormals();
    LMK.put(matWhiteClean, (gSw.index ? gSw.toNonIndexed() : gSw), fid);
    const gSwGl = new THREE.BufferGeometry();
    gSwGl.setAttribute('position', new THREE.Float32BufferAttribute(posGlass, 3));
    gSwGl.setIndex(idx); gSwGl.computeVertexNormals();
    LMK.put(matCyanGlass, (gSwGl.index ? gSwGl.toNonIndexed() : gSwGl), fid);
    /* Air mancur menari terapung di teluk Danau Senayan tepat di depan Skywalk SPARK (nozzle baja gelap rapi, ZERO piringan biru!) */
    const [lfx, lfz] = f.P(swU0, swV0 - swR - 22);
    LMK.put(matGbkSteel, new THREE.TorusGeometry(2.6, 0.24, 6, 20).rotateX(Math.PI * 0.5).translate(lfx, 0.14, lfz), fid);
    (ctx.state.JAKSEL_FOUNTAINS ||= []).push([lfx, lfz, 11.0, 420, 0.44]);
    /* TRUE 3D `SENAYAN PARK` beveled channel lettering mounted proud on South Jl. Gerbang Pemuda fascia (ZERO flat PNG!) */
    put3DTextOnRing(LMK, edges, mat3dSenSilver, 'SENAYAN PARK', safeInset(ring, 0.12) || ring, cx, cz, 0, 1, 15.2, 1.85, 0.34, fid, {
      track: 0.16, embed: 0.24, carrierMat: matRoofDark,
    });
  });

  /* THE DOME — SENAYAN PARK PULAU SATU (w1396235455 — 29 m iconic white-ribbed circular geodesic lakeside pavilion!) */
  addDet('w1396235455', ({ fid, cx, cz }) => {
    const R = 14.5;
    LMK.put(woodLM,        cyl(cx, cz, 0.04, 0.42, R + 3.8, R + 3.4, 32), fid);
    LMK.put(matDprWhite,   cyl(cx, cz, 0.46, 0.65, R + 0.6, R + 0.4, 32), fid);
    LMK.put(matCyanGlass,  cyl(cx, cz, 1.10, 5.20, R - 0.4, R - 0.4, 32), fid);
    LMK.put(matWhiteClean, cyl(cx, cz, 6.20, 0.85, R + 1.2, R + 1.0, 32), fid);
    /* Kubah geodesic putih mulus + 16 rusuk baja meridian + lentera puncak bercahaya malam */
    const gD = new THREE.SphereGeometry(R * 0.98, 32, 14, 0, Math.PI * 2, 0, Math.PI * 0.45);
    gD.scale(1, 0.48, 1); gD.translate(cx, 6.8, cz);
    LMK.put(matGbkRoof, gD, fid);
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const pts = [];
      for (let j = 0; j <= 8; j++) {
        const th = (j / 8) * Math.PI * 0.44;
        pts.push(new THREE.Vector3(cx + Math.cos(a) * Math.cos(th) * (R * 0.99), 6.8 + Math.sin(th) * R * 0.48 + 0.14, cz + Math.sin(a) * Math.cos(th) * (R * 0.99)));
      }
      LMK.put(matWhiteClean, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, 0.16, 5), fid);
    }
    LMK.put(matWarmAmber, cyl(cx, cz, 13.1, 0.75, 2.8, 2.4, 16), fid);
    LMK.put(matWhiteClean, cyl(cx, cz, 13.8, 0.42, 3.0, 1.2, 16), fid);
  });

  /* Paviliun Kuliner Timur SPARK (w1500056850) & Paviliun Gerbang Selatan (w1487319441) — full mullions, timber eaves & rooftop skylights */
  for (const [id, H] of [['w1500056850', 9.5], ['w1487319441', 11.2]]) {
    addDet(id, ({ fid, ring, f, o, cx, cz }) => {
      LMK.put(matAndesite, ext([safeInset(ring, 0.10)], -0.15, 0.85), fid);
      LMK.put(matGbkGlass, ext([safeInset(ring, 0.72)], 0.85, H - 1.25), fid);
      LMK.put(matDprWhite, ext([safeInset(ring, 0.12)], 4.45, 5.15), fid);
      LMK.put(woodLM,      ext([safeInset(ring, 0.08)], H - 1.65, H - 0.95), fid);
      for (const e of edges(ring, 5.0)) {
        const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
        const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
        for (let s = 1.6; s < e.l - 1.0; s += 3.4) {
          LMK.put(matDprWhite, box(e.fr, s, -0.30 * outS, 0.85, 0.34, H - 1.8, 0.58), fid);
        }
      }
      const ry = putCleanRoof(ring, H, matDprWhite, matRoofDark, fid, 0.85, 1.15, 0.0);
      const uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
      LMK.put(matPsSkylightGlow, box(f, uM, vM, ry + 0.1, Math.min(18, o.L * 0.38), 1.0, Math.min(7.5, o.W * 0.28)), fid);
      LMK.put(matDprWhite,       box(f, uM, vM, ry + 1.1, Math.min(18.6, o.L * 0.39), 0.22, Math.min(8.0, o.W * 0.30)), fid);
    });
  }

  /* HOTEL MULIA SENAYAN (w119919347 — 152 m, VERIFIED Google Satellite step_287.png & Street View Mei 2025 step_294.png!):
     - Clean flat stepped neoclassical crown with twin screened mechanical penthouses & rooftop green terrace + H helipad (ZERO fake curved grey roof flap!)
     - Grand stepped-cornice neoclassical porte-cochere on heavy square white piers facing Jl. Asia Afrika! */
  addDet('w119919347', ({ fid, cx, cz, ring, f, o }) => {
    const H = 152;
    const podR = scaleR(ring, 0.98), twR = scaleR(ring, 0.88);
    LMK.put(matAndesite,   ext([ring], -0.15, 1.4), fid);
    LMK.put(matDprWhite,   ext([podR], 1.4, 16.0), fid);
    LMK.put(matMuliaGlass, ext([safeInset(podR, 0.52) || podR], 2.2, 14.2), fid);
    LMK.put(matMuliaGlass, ext([twR], 16.0, H - 6.0), fid);
    for (let y = 20.0; y <= H - 8.0; y += 7.5) {
      LMK.put(matDprWhite, ext([scaleR(ring, 0.90)], y, y + 1.0), fid);
    }
    for (const e of edges(twR, 14)) {
      const nP = Math.max(3, Math.floor(e.l / 9.5));
      for (let k = 0; k <= nP; k++) LMK.put(matDprWhite, box(e.fr, (k / nP) * e.l, -0.25, 16.0, 0.72, H - 22.0, 0.78), fid);
    }
    /* Crisp stepped luxury cornice parapet + recessed dark mechanical deck + screened twin penthouses + rooftop helipad (step_287.png!) */
    LMK.put(matDprWhite, ext([scaleR(ring, 0.915)], H - 6.0, H), fid);
    LMK.put(matDprWhite, hollowParapet(scaleR(ring, 0.915), H, H + 2.6, 0.14, 1.65), fid);
    LMK.put(matRoofDark, ext([scaleR(ring, 0.86)], H - 0.2, H + 0.35), fid);
    const uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
    LMK.put(matDprWhite,       box(f, uM - 18.0, vM, H + 0.35, 22.0, 4.4, 16.0), fid);
    LMK.put(matRoofDark,       box(f, uM - 18.0, vM, H + 4.75, 21.4, 0.28, 15.4), fid);
    LMK.put(matPsSkylightGlow, box(f, uM + 14.0, vM, H + 0.35, 18.0, 2.2, 12.0), fid);
    LMK.put(matDprWhite,       box(f, uM + 14.0, vM, H + 2.55, 18.4, 0.32, 12.4), fid);
    /* Rooftop circular H helipad & green terrace planter on lower NW wing roof (step_287.png!) */
    LMK.put(matHedgeGrn,    box(f, uM - 28.0, vM - 16.0, 16.0, 28.0, 0.55, 22.0), fid);
    LMK.put(matAndesite,    cyl(...f.P(uM - 28.0, vM - 16.0), 16.4, 0.38, 9.6, 9.6, 24), fid);
    LMK.put(matHeliMarkLit, new THREE.TorusGeometry(6.2, 0.28, 6, 24).rotateX(Math.PI * 0.5).translate(...(() => { const [hx, hz] = f.P(uM - 28.0, vM - 16.0); return [hx, 16.82, hz]; })()), fid);
    // North Freeform Turquoise Resort Pool Deck + Cabanas + Palms (`SAT-SEN-05`, z = 3424..3444!)
    const fMuliaPool = frame(-3352.0, 3432.0, 0);
    LMK.put(matPsCream, box(fMuliaPool, 0, 0, -0.10, 46.0, 0.36, 22.0), fid);
    LMK.put(woodLM,     box(fMuliaPool, 0, 0,  0.26, 38.0, 0.14, 17.5), fid);
    LMK.put(matPoolBlu, box(fMuliaPool, -2.0, 0, 0.38, 28.0, 0.14, 11.2), fid);
    LMK.put(matPoolBlu, cyl(-3336.0, 3432.0, 0.38, 0.14, 5.4, 5.4, 20), fid);
    for (const px of [-3370, -3358, -3344, -3332]) {
      (ctx.state.EXTRA_TREES ||= []).push([px, 3422.5, 3, 0.96, 0.45, 2, 0.14]);
    }
    // Grand Stepped-Cornice Neoclassical East Porte-Cochere on heavy square piers (verified Street View step_294.png!)
    const fMulEnt = frame(-3284.0, 3492.0, 0);
    LMK.put(matDprWhite,  box(fMulEnt, 0, 0, 6.4, 17.2, 0.72, 24.4), fid);
    LMK.put(matDprWhite,  box(fMulEnt, 0, 0, 7.12, 18.2, 0.52, 25.4), fid);
    LMK.put(matDprWhite,  box(fMulEnt, 0, 0, 7.64, 19.0, 0.48, 26.2), fid);
    LMK.put(matWarmAmber, box(fMulEnt, 0, 0, 6.22, 14.4, 0.16, 20.6), fid);
    for (const dx of [-6.8, 6.8]) for (const dz of [-9.4, 0, 9.4]) {
      LMK.put(matDprArchGrey, box(fMulEnt, dx, dz, -0.15, 1.35, 2.2, 1.35), fid);
      LMK.put(matDprWhite,    box(fMulEnt, dx, dz,  2.05, 1.22, 4.4, 1.22), fid);
    }
    const fMulMon = frame(-3268.5, 3474.0, 0);
    LMK.put(matSencyDarkGrn, box(fMulMon, 0, 0, -0.15, 1.15, 2.35, 9.6), fid);
    put3DText(LMK, mat3dSenSilver, 'HOTEL MULIA SENAYAN', -3267.88, 0.95, 3474.0, 1, 0, 0.52, 0.12, fid, 0.12, 0.08);
    // TRUE 3D gleaming champagne-gold `MULIA` channel letters on BOTH East & West crowns (ZERO flat PNG!)
    put3DTextOnRing(LMK, edges, mat3dSenGold, 'MULIA', scaleR(ring, 0.915), cx, cz,  1, 0, H - 4.4, 3.8, 0.52, fid, { track: 0.20, embed: 0.28, carrierMat: mat3dSenRail });
    put3DTextOnRing(LMK, edges, mat3dSenGold, 'MULIA', scaleR(ring, 0.915), cx, cz, -1, 0, H - 4.4, 3.8, 0.52, fid, { track: 0.20, embed: 0.28, carrierMat: mat3dSenRail });
  });

  /* =========================================================================
     FAIRMONT JAKARTA (r14717268 & r14717269 — Kajima Design & Anggara Architeam, 32 lantai, 128 m):
     - FIX KRITIS GEOMETRI: Pisahkan podium 4 lantai (14 m) ke tapak inti `podRing` (x:-3200.5..-3120, z:4195.5..4311)
       sehingga ke-3 porte-cochère (Barat r14717269 + Ballroom Utara + Ballroom Selatan) tampil sebagai
       kanopi kolom terbuka 6.8 m yang elegan — BUKAN tertelan dinding pejal 14 m!
     - Menara 32 lantai berfasad GRID BETON PRACETAK KAJIMA minimalis (pilaster vertikal rapat + balok lantai
       setiap 3.5 m + kaca perunggu reses + mahkota kisi K22 Sky Bar + logo skrip resmi `Fairmont`!)
     - Taman Podium Lantai 4 + kolam renang resor 25 m + kolam anak + cabana kayu jati + pepohonan organik!
     ========================================================================= */
  addDet('r14717268', ({ fid }) => {
    const H = 128.0, podH = 14.0;
    /* 1) PODIUM INTI 4 LANTAI (100% akurat sesuai sudut chamfer OSM r14717268, bebas menelan porte-cochère!) */
    const podRing = orient([[
      [-3200.5, 4205.5], [-3197.0, 4205.5], [-3197.0, 4200.0], [-3192.0, 4200.0], [-3192.0, 4195.5],
      [-3123.5, 4195.5], [-3123.5, 4200.0], [-3120.0, 4200.5], [-3120.0, 4301.0], [-3123.0, 4306.5],
      [-3123.0, 4311.0], [-3191.5, 4311.0], [-3191.5, 4307.5], [-3197.0, 4307.5], [-3197.0, 4301.5],
      [-3200.5, 4301.5],
    ]])[0];
    LMK.put(matAndesite,      ext([safeInset(podRing, 0.05)], -0.15, 1.05), fid);
    /* Kaca arsitektur perunggu gelap reses nyata (NOL pita kuning flat siang hari!) + balok batu kapur & pilaster travertin */
    LMK.put(matFairGlass,     ext([safeInset(podRing, 0.56)], 1.05, podH - 0.85), fid);
    LMK.put(matFairPodium,    ext([safeInset(podRing, 0.12)], 1.05, 1.75), fid);
    LMK.put(matFairLimestone, ext([safeInset(podRing, 0.10)], 6.85, 7.95), fid);
    LMK.put(matFairBronze,    ext([safeInset(podRing, 0.06)], 7.95, 8.35), fid);
    LMK.put(matFairLimestone, ext([safeInset(podRing, 0.10)], 12.45, podH - 0.45), fid);
    /* Pilaster batu granit vertikal keliling podium 4 lantai */
    for (const e of edges(podRing, 14)) {
      const nP = Math.max(4, Math.floor(e.l / 5.8));
      for (let k = 1; k < nP; k++) {
        LMK.put(matFairLimestone, box(e.fr, (k / nP) * e.l, -0.26, 1.0, 0.68, podH - 1.4, 0.72), fid);
      }
    }
    const ryPod = putCleanRoof(podRing, podH, matFairLimestone, matPsRoofSand, fid, 1.05, 1.35, 0.0);

    /* 1B) KANOPI BALLROOM UTARA (z:4180.5..4195.5) & BALLROOM/SKY SUITES SELATAN (z:4311..4327) — 6.8 m TERBUKA! */
    for (const [czB, signZ] of [[4188.0, -1], [4319.0, 1]]) {
      const fBal = frame(-3157.5, czB, 0);
      LMK.put(stoneLM,          box(fBal, 0, 0, 0.06, 26.2, 0.14, 15.8), fid);
      /* Foyer kaca ballroom reses gelap mewah di dinding podium */
      LMK.put(matFairGlass,     box(fBal, 0, -signZ * 6.4, 0.20, 17.5, 6.2, 2.2), fid);
      /* Pelat kanopi batu kapur + lis perunggu + plafon kayu bercahaya hangat + skylight kaca */
      LMK.put(matFairLimestone, box(fBal, 0, 0, 6.25, 25.6, 1.05, 14.8), fid);
      LMK.put(matFairBronze,    box(fBal, 0, 0, 6.18, 25.9, 0.24, 15.1), fid);
      LMK.put(matWarmAmber,     box(fBal, 0, 0, 6.08, 21.0, 0.14, 11.4), fid);
      LMK.put(matCyanGlass,     box(fBal, 0, 0, 7.30, 16.5, 0.36, 9.2), fid);
      for (const dx of [-10.8, -3.8, 3.8, 10.8]) {
        LMK.put(matFairLimestone, box(fBal, dx, signZ * 5.8, 0.18, 0.92, 6.1, 0.92), fid);
        LMK.put(matFairBronze,    box(fBal, dx, signZ * 5.8, 0.18, 1.04, 0.65, 1.04), fid);
      }
    }

    /* 2) TAMAN PODIUM LANTAI 4 & KOLAM RENANG RESOR FAIRMONT JAKARTA (100% bersih di dalam podRing!) */
    const fPod = frame(-3159.5, 4253.5, 0);
    LMK.put(matGbkTurf,   ext([safeInset(podRing, 2.2)], ryPod - 0.02, ryPod + 0.16), fid);
    /* Jalur batu travertin simetris & pagar boxwood teratur */
    LMK.put(matPsRoofSand, box(fPod, 0, -40.5, ryPod + 0.16, 66.0, 0.10, 3.6), fid);
    LMK.put(matPsRoofSand, box(fPod, 0,  40.5, ryPod + 0.16, 66.0, 0.10, 3.6), fid);
    LMK.put(matPsRoofSand, box(fPod, -29.5, 0, ryPod + 0.16, 3.4, 0.10, 94.0), fid);
    LMK.put(matPsRoofSand, box(fPod,  29.5, 0, ryPod + 0.16, 3.4, 0.10, 94.0), fid);
    for (const dz of [-48.2, -32.8, 32.8, 48.2]) {
      LMK.put(matHedgeGrn, box(fPod, 0, dz, ryPod + 0.18, 64.0, 0.88, 1.5), fid);
    }
    for (const dx of [-33.5, 33.5]) {
      LMK.put(matHedgeGrn, box(fPod, dx, 0, ryPod + 0.18, 1.5, 0.88, 94.0), fid);
    }
    /* Real wind-swaying Stage-1 rooftop trees, lush tropical planter beds, teak sun loungers & illuminated pergolas on Fairmont 4F Podium Sky Garden (ZERO bare flat lawn!) */
    const fairTrees = (ctx.state.EXTRA_TREES = ctx.state.EXTRA_TREES || []);
    const fairShrubs = (window.__EXTRA_SHRUBS = window.__EXTRA_SHRUBS || []);
    const putPodTree = (dx, dz, scl = 0.70) => {
      const [tx, tz] = fPod.P(dx, dz);
      fairTrees.push([tx, tz, (Math.abs(Math.round(dx + dz)) % 3 === 0) ? 3 : 11, scl, 0, 3, ryPod + 0.24]);
      fairShrubs.push([tx + 0.9, ryPod + 0.28, tz - 0.6, dx * 0.4, 1.55, 1.05, 1.45, 0.16, 0.48, 0.19, 'shrub']);
    };
    for (let dz = -44; dz <= 44; dz += 11.0) {
      putPodTree(-31.2, dz, 0.72);
      if (dz < 14) putPodTree(31.2, dz, 0.72);
      // Warm garden stone planter beds, clipped layered hedges & warm garden bollards along West/East sky-garden walk
      if (Math.abs(dz) > 10) {
        LMK.put(matFairPodium, box(fPod, -27.5, dz, ryPod + 0.18, 3.6, 0.56, 6.2), fid);
        LMK.put(matHedgeGrn,   box(fPod, -27.5, dz, ryPod + 0.72, 2.8, 0.74, 5.4), fid);
        LMK.put(matHedgeDark,  box(fPod, -27.5, dz, ryPod + 1.05, 1.9, 0.52, 4.4), fid);
        LMK.put(matWarmAmber,  cyl(...fPod.P(-24.8, dz), ryPod + 0.20, 0.85, 0.12, 0.12, 8), fid);
      }
    }
    for (let dx = -24; dx <= 24; dx += 10.0) {
      putPodTree(dx, -44.8, 0.68);
      if (dx < 2) putPodTree(dx, 44.8, 0.68);
    }
    // Sculpted Timber Sky-Garden Pergola Lounge & Stepping-Stone Garden Path on West & North Podium Terraces!
    for (const [pu, pv] of [[-26.5, -24.0], [-26.5, 16.0], [26.0, -24.0]]) {
      LMK.put(woodLM,        box(fPod, pu, pv, ryPod + 0.20, 8.2, 0.22, 11.5), fid);
      LMK.put(matFairBronze, box(fPod, pu, pv, ryPod + 3.15, 8.4, 0.18, 11.8), fid);
      LMK.put(matWarmAmber,  box(fPod, pu, pv, ryPod + 3.02, 6.6, 0.10, 9.4), fid);
      for (const cu of [-3.6, 3.6]) for (const cv of [-5.2, 0, 5.2]) {
        LMK.put(matFairBronze, box(fPod, pu + cu, pv + cv, ryPod + 0.40, 0.22, 2.75, 0.22), fid);
      }
      for (let lv = -4.0; lv <= 4.0; lv += 1.6) {
        LMK.put(woodLM, box(fPod, pu, pv + lv, ryPod + 3.30, 8.0, 0.14, 0.26), fid);
      }
    }
    // West Limestone Podium Fascia TRUE 3D Dark-Bronze `FAIRMONT JAKARTA` (`SV-SEN-04`, step_326_shot_1.png!)
    put3DText(LMK, matFairBronze, 'FAIRMONT', -3200.62, 10.65, 4216.0, -1, 0, 1.45, 0.24, fid, 0.16, 0.18);
    put3DText(LMK, matFairBronze, 'JAKARTA',  -3200.62,  9.20, 4216.0, -1, 0, 0.72, 0.16, fid, 0.22, 0.14);
    // South Podium `BAR ON G` Curved Kidney Turquoise Pool + Teak Sun-Lounger Deck (`SAT-SEN-03`, step_272_shot_2.png!)
    LMK.put(woodLM, box(fPod, -14.5, 43.0, ryPod + 0.18, 26.0, 0.18, 13.5), fid);
    const gBarPool = new THREE.CylinderGeometry(1.0, 1.0, 0.24, 24);
    gBarPool.scale(10.5, 1.0, 4.4);
    gBarPool.rotateY(0.18);
    gBarPool.translate(-3174.0, ryPod + 0.34, 4296.5);
    LMK.put(matPsCream, (gBarPool.index ? gBarPool.toNonIndexed() : gBarPool), fid);
    const gBarW = new THREE.CylinderGeometry(1.0, 1.0, 0.16, 24);
    gBarW.scale(9.4, 1.0, 3.6);
    gBarW.rotateY(0.18);
    gBarW.translate(-3174.0, ryPod + 0.42, 4296.5);
    LMK.put(matPoolBlu, (gBarW.index ? gBarW.toNonIndexed() : gBarW), fid);
    for (let lu = -22.5; lu <= -6.5; lu += 3.2) {
      LMK.put(matDprWhite, box(fPod, lu, 37.8, ryPod + 0.38, 1.05, 0.28, 2.2), fid);
    }
    /* Kolam Renang Resor 25 m + Kolam Anak + Dek Kayu Jati + 2 Cabana + Payung di Sayap SE Podium */
    LMK.put(woodLM,        box(fPod, 16.5, 38.0, ryPod + 0.18, 28.0, 0.24, 22.0), fid);
    LMK.put(matFairPodium, box(fPod, 16.5, 38.0, ryPod + 0.36, 24.4, 0.16, 10.6), fid);
    LMK.put(matPoolBlu,    box(fPod, 16.5, 38.0, ryPod + 0.44, 22.8, 0.14, 8.8), fid);
    /* Kolam anak bundar + 2 cabana kayu tepi kolam + 5 payung resor putih */
    LMK.put(matFairPodium, cyl(-3159.5 + 24.5, 4253.5 + 29.8, ryPod + 0.36, 0.16, 3.6, 3.6, 18), fid);
    LMK.put(matPoolBlu,    cyl(-3159.5 + 24.5, 4253.5 + 29.8, ryPod + 0.44, 0.14, 3.0, 3.0, 18), fid);
    for (const du of [7.5, 16.5]) {
      LMK.put(woodLM,      box(fPod, du, 45.8, ryPod + 0.42, 4.6, 0.18, 3.2), fid);
      LMK.put(matDprWhite, box(fPod, du, 45.8, ryPod + 3.05, 4.8, 0.22, 3.4), fid);
      for (const cu of [-2.1, 2.1]) for (const cv of [-1.4, 1.4]) LMK.put(woodLM, box(fPod, du + cu, 45.8 + cv, ryPod + 0.55, 0.16, 2.5, 0.16), fid);
    }
    for (const du of [6.8, 11.4, 16.0, 20.6, 25.2]) {
      const [ux, uz] = fPod.P(du, 31.2);
      LMK.put(matFairBronze, cyl(ux, uz, ryPod + 0.42, 2.25, 0.06, 0.06, 6), fid);
      LMK.put(matDprWhite,   new THREE.ConeGeometry(1.55, 0.48, 8).translate(ux, ryPod + 2.75, uz), fid);
    }
    /* Kolam refleksi simetris tenang di sisi taman utara podium */
    LMK.put(matFairPodium, box(fPod, 0, -40.5, ryPod + 0.22, 24.0, 0.24, 6.2), fid);
    LMK.put(matPoolBlu,    box(fPod, 0, -40.5, ryPod + 0.38, 22.4, 0.14, 4.8), fid);

    /* 3) MENARA 32 LANTAI FAIRMONT JAKARTA — GRID BETON PRACETAK KAJIMA MINIMALIS (40.5 x 54.0 m, h = 128 m) */
    const tCx = -3159.5, tCz = 4253.5, tW = 40.5, tD = 54.0;
    const fTw = frame(tCx, tCz, 0);
    const tRing = orient([[
      [tCx - tW * 0.5, tCz - tD * 0.5], [tCx + tW * 0.5, tCz - tD * 0.5],
      [tCx + tW * 0.5, tCz + tD * 0.5], [tCx - tW * 0.5, tCz + tD * 0.5],
    ]])[0];
    /* Base transisi Peacock Lounge / Spectrum (14..22.5 m) */
    LMK.put(matFairLimestone, box(fTw, 0, 0, podH, tW + 3.2, 8.5, tD + 3.2), fid);
    LMK.put(matFairGlass,     box(fTw, 0, 0, podH + 1.2, tW + 3.6, 5.8, tD - 4.4), fid);
    LMK.put(matFairGlass,     box(fTw, 0, 0, podH + 1.2, tW - 4.4, 5.8, tD + 3.6), fid);
    LMK.put(matFairBronze,    box(fTw, 0, 0, 22.1, tW + 3.5, 0.45, tD + 3.5), fid);

    /* Inti Kaca Perunggu-Abu Menara Utama (22.5..118.5 m) */
    LMK.put(matFairGlass, box(fTw, 0, 0, 22.5, tW - 0.6, 96.0, tD - 0.6), fid);
    /* GRID ORTOGONAL BETON PRACETAK KAJIMA: balok spandrel lantai tiap 3.55 m (irama asli 32 lantai!) */
    for (let y = 25.5; y <= 117.5; y += 3.55) {
      const isMech = Math.abs(y - 68.1) < 1.8;
      LMK.put(isMech ? matFairBronze : matFairLimestone, box(fTw, 0, 0, y, tW + 0.72, isMech ? 1.45 : 0.72, tD + 0.72), fid);
    }
    /* Pilaster vertikal rapat khas Fairmont (7 bay sepanjang W/E 54 m, 5 bay sepanjang N/S 40.5 m + sudut kokoh!) */
    const xBays = [-tW * 0.5, -tW * 0.30, -tW * 0.10, tW * 0.10, tW * 0.30, tW * 0.5];
    const zBays = [-tD * 0.5, -tD * 0.34, -tD * 0.17, 0, tD * 0.17, tD * 0.34, tD * 0.5];
    for (const sx of xBays) {
      const isCorner = Math.abs(Math.abs(sx) - tW * 0.5) < 0.2;
      for (const sz of [-tD * 0.5, tD * 0.5]) {
        LMK.put(matFairLimestone, box(fTw, sx, sz, 22.5, isCorner ? 2.4 : 0.92, 96.5, isCorner ? 1.8 : 1.05), fid);
      }
    }
    for (const sz of zBays) {
      const isCorner = Math.abs(Math.abs(sz) - tD * 0.5) < 0.2;
      for (const sx of [-tW * 0.5, tW * 0.5]) {
        LMK.put(matFairLimestone, box(fTw, sx, sz, 22.5, isCorner ? 1.8 : 1.05, 96.5, isCorner ? 2.4 : 0.92), fid);
      }
    }
    /* Mahkota Penthouse & K22 Sky Bar (118.5..128.5 m): kisi vertikal elegan + bingkai perunggu halus (NOL pita neon norak!) */
    LMK.put(matFairLimestone, box(fTw, 0, 0, 118.5, tW + 0.5, 2.2, tD + 0.5), fid);
    LMK.put(matFairGlass,     box(fTw, 0, 0, 120.7, tW - 2.0, 5.8, tD - 2.0), fid);
    LMK.put(matFairLimestone, hollowRim(tRing, 125.6, H + 1.8, 1.01, 0.91), fid);
    LMK.put(matFairBronze,    hollowRim(tRing, 127.6, H + 2.35, 1.015, 0.945), fid);
    LMK.put(matRoofDark,      box(fTw, 0, 0, H - 0.6, tW - 4.4, 1.4, tD - 4.4), fid);
    /* Satellite-verified (`SAT-SEN-03`, step_272_shot_2) CIRCULAR GREEN & YELLOW `H` HELIPAD (`Fairmont Jakarta Helipad`) + Screened MEP! */
    LMK.put(matAndesite,    cyl(tCx, tCz - 4.5, H + 0.78, 0.36, 12.2, 12.2, 32), fid);
    LMK.put(matHeliLime,    cyl(tCx, tCz - 4.5, H + 1.12, 0.16, 11.2, 11.2, 32), fid);
    LMK.put(matHeliMarkLit, new THREE.TorusGeometry(8.2, 0.34, 6, 28).rotateX(Math.PI * 0.5).translate(tCx, H + 1.32, tCz - 4.5), fid);
    LMK.put(matHeliMarkLit, box(frame(tCx, tCz - 4.5, 0), -2.4, 0, H + 1.30, 0.85, 0.14, 6.6), fid);
    LMK.put(matHeliMarkLit, box(frame(tCx, tCz - 4.5, 0),  2.4, 0, H + 1.30, 0.85, 0.14, 6.6), fid);
    LMK.put(matHeliMarkLit, box(frame(tCx, tCz - 4.5, 0),  0.0, 0, H + 1.30, 5.0,  0.14, 0.85), fid);
    for (let hi = 0; hi < 8; hi++) {
      const ha = (hi / 8) * Math.PI * 2;
      LMK.put(matHeliBeaconG, new THREE.SphereGeometry(0.32, 8, 6).translate(tCx + Math.cos(ha) * 11.6, H + 1.34, tCz - 4.5 + Math.sin(ha) * 11.6), fid);
    }
    LMK.put(matFairPodium,  box(fTw, 0, 14.5, H + 0.78, 22.0, 2.6, 11.0), fid);
    LMK.put(matSencyLouver, box(fTw, 0, 14.5, H + 3.36, 19.5, 0.22, 8.8), fid);
    /* TRUE 3D gleaming champagne-gold `FAIRMONT` channel lettering on West, North, South & East crowns (ZERO flat pasted PNG!) */
    LMK.put(matFairBronze, box(fTw, -tW * 0.5 - 0.55, 0, H - 3.6, 0.55, 4.6, 25.0), fid);
    put3DText(LMK, mat3dSenGold, 'FAIRMONT', tCx - tW * 0.5 - 0.86, H - 2.65, tCz, -1, 0, 2.65, 0.44, fid, 0.16, 0.24);
    LMK.put(matFairBronze, box(fTw,  tW * 0.5 + 0.55, 0, H - 3.6, 0.55, 4.6, 25.0), fid);
    put3DText(LMK, mat3dSenGold, 'FAIRMONT', tCx + tW * 0.5 + 0.86, H - 2.65, tCz,  1, 0, 2.65, 0.44, fid, 0.16, 0.24);
    LMK.put(matFairBronze, box(fTw, 0, -tD * 0.5 - 0.55, H - 3.6, 24.0, 4.6, 0.55), fid);
    put3DText(LMK, mat3dSenGold, 'FAIRMONT', tCx, H - 2.65, tCz - tD * 0.5 - 0.86, 0, -1, 2.55, 0.44, fid, 0.16, 0.24);
    LMK.put(matFairBronze, box(fTw, 0,  tD * 0.5 + 0.55, H - 3.6, 24.0, 4.6, 0.55), fid);
    put3DText(LMK, mat3dSenGold, 'FAIRMONT', tCx, H - 2.65, tCz + tD * 0.5 + 0.86, 0,  1, 2.55, 0.44, fid, 0.16, 0.24);
  });

  /* FAIRMONT JAKARTA WEST LOBBY PORTE-COCHÈRE (r14717269 — x:-3222..-3200.5, z:4241..4266)
     + MEDIAN ARRIVAL ISLAND (x:-3228.0 — 100% BEBAS Jl. Asia Afrika x=-3235 & Driveway w167044074 x=-3219.5!) */
  addDet('r14717269', ({ fid }) => {
    const fPc = frame(-3211.2, 4253.5, 0);
    /* Apron batu granit drop-off + lobi kaca double-height mewah di dinding timur x = -3200.5 */
    LMK.put(stoneLM,          box(fPc, 0, 0, 0.06, 22.8, 0.14, 30.0), fid);
    LMK.put(matFairGlass,     box(fPc, 10.2, 0, 0.20, 1.8, 6.4, 17.5), fid);
    /* Kanopi Porte-Cochère terbuka 7.0 m + plafon kayu coffered bercahaya hangat + skylight kaca + fasia perunggu penuh! */
    LMK.put(matFairLimestone, box(fPc, 0, 0, 6.45, 21.2, 1.45, 24.8), fid);
    LMK.put(matFairBronze,    box(fPc, -10.75, 0, 6.42, 0.45, 1.52, 25.0), fid);
    LMK.put(matFairBronze,    box(fPc, 0, 0, 6.36, 21.6, 0.22, 25.2), fid);
    LMK.put(woodLM,           box(fPc, 0, 0, 6.30, 19.4, 0.16, 22.4), fid);
    LMK.put(matWarmAmber,     box(fPc, 0, 0, 6.20, 16.5, 0.12, 18.8), fid);
    LMK.put(matCyanGlass,     box(fPc, 0, 0, 7.90, 14.5, 0.42, 16.5), fid);
    /* 6 Kolom persegi berlapis batu granit & lis perunggu (menjaga lebar jalur driveway w167044074 di x = -3219.5!) */
    for (const dx of [-9.4, 0.8, 9.4]) {
      for (const dz of [-10.8, 10.8]) {
        LMK.put(matFairLimestone, box(fPc, dx, dz, 0.18, 1.05, 6.3, 1.05), fid);
        LMK.put(matFairBronze,    box(fPc, dx, dz, 0.18, 1.18, 0.72, 1.18), fid);
      }
    }
    /* TRUE 3D gleaming champagne-gold `FAIRMONT JAKARTA` bolted flush onto West Porte-Cochere Bronze Fascia (ZERO flat PNG!) */
    put3DText(LMK, mat3dSenGold, 'FAIRMONT JAKARTA', -3222.05, 6.65, 4253.5, -1, 0, 0.96, 0.22, fid, 0.16, 0.16);
    /* Booth Valet & Bell Desk rapi di sudut tenggara kanopi + 3 sedan mewah hitam/perak antre drop-off */
    LMK.put(matFairBronze,    box(fPc, 7.2, 9.2, 0.20, 2.2, 2.4, 1.6), fid);
    LMK.put(matWarmAmber,     box(fPc, 7.2, 9.2, 2.55, 2.3, 0.14, 1.7), fid);
    for (const [vz, cm] of [[-4.8, matCarLuxDark], [1.4, matCarSilver], [7.6, matCarLuxDark]]) {
      const fCar = frame(-3215.2, 4253.5 + vz, Math.PI * 0.5);
      LMK.put(cm,           box(fCar, 0, 0, 0.30, 4.65, 0.82, 1.88), fid);
      LMK.put(matFairGlass, box(fCar, -0.25, 0, 1.05, 2.55, 0.62, 1.64), fid);
      LMK.put(matWarmAmber, box(fCar, 2.30, 0, 0.62, 0.08, 0.18, 1.48), fid);
    }
    /* PULAU ARRIVAL MEDIAN DI ANTARA JL. ASIA AFRIKA (x=-3235) & DRIVEWAY FAIRMONT (x=-3219.5):
       Terkunci presisi di x = -3228.0 (lebar 3.2 m -> x=-3229.6..-3226.4 -> ZERO tabrak jalan!) */
    const fIsl = frame(-3228.0, 4253.5, 0);
    LMK.put(matFairPodium, box(fIsl, 0, 0, 0.08, 3.4, 0.42, 72.0), fid);
    LMK.put(matHedgeGrn,   box(fIsl, 0, -21.0, 0.46, 2.2, 0.62, 24.0), fid);
    LMK.put(matHedgeGrn,   box(fIsl, 0,  21.0, 0.46, 2.2, 0.62, 24.0), fid);
    /* Kolam air mancur refleksi ramping + 3 tiang bendera seremonial (Merah Putih + Fairmont + ASEAN) di depan lobi! */
    LMK.put(matFairLimestone, box(fIsl, 0, 0, 0.44, 2.8, 0.36, 13.5), fid);
    LMK.put(matPoolBlu,       box(fIsl, 0, 0, 0.68, 2.1, 0.16, 11.8), fid);
    for (const [fz, fc1, fc2] of [[-4.2, matGbkSeatR, matWhiteClean], [0.0, matFairBronze, matFairLimestone], [4.2, matTvriNavy, matWarmAmber]]) {
      LMK.put(spireM, cyl(-3228.0, 4253.5 + fz, 0.72, 11.5, 0.09, 0.04, 6), fid);
      LMK.put(fc1,    box(frame(-3227.1, 4253.5 + fz, 0.25), 0, 0, 11.0, 1.85, 0.55, 0.06), fid);
      LMK.put(fc2,    box(frame(-3227.1, 4253.5 + fz, 0.25), 0, 0, 10.45, 1.85, 0.55, 0.06), fid);
    }
    /* Monumen Batu `FAIRMONT JAKARTA` bercahaya di pintu masuk utara Jl. Asia Afrika (-3228.0, 4216.0) */
    const fMon = frame(-3228.0, 4216.0, 0);
    LMK.put(matAndesite,      box(fMon, 0, 0, 0.08, 1.6, 0.45, 7.6), fid);
    LMK.put(matFairLimestone, box(fMon, 0, 0, 0.52, 0.95, 2.65, 6.8), fid);
    LMK.put(matFairBronze,    box(fMon, 0, 0, 3.16, 1.05, 0.16, 7.0), fid);
    /* TRUE 3D dark-bronze `FAIRMONT JAKARTA` on Jl. Asia Afrika Limestone Arrival Monolith (ZERO flat PNG!) */
    put3DText(LMK, matFairBronze, 'FAIRMONT', -3228.52, 2.02, 4216.0, -1, 0, 0.62, 0.12, fid, 0.14, 0.08);
    put3DText(LMK, matFairBronze, 'JAKARTA',  -3228.52, 1.28, 4216.0, -1, 0, 0.42, 0.10, fid, 0.18, 0.08);
  });

  /* =========================================================================
     SHARED NON-PRIMITIVE SENAYAN ARCHITECTURAL GEOMETRY BUILDERS
     - Swept continuous curved promenade canopy (`CatmullRomCurve3` ribbon)
     - True carved circular-oculus valet canopy (`THREE.Shape` + hole)
     - Smooth curved quarter-arc sail parapet crown (`quadraticCurveTo` extrude)
     - Sculpted `LatheGeometry` parabolic satellite dish + tripod feed horn
     ========================================================================= */
  const putSweptCanopyStrip = (ctrlPts, width, yBase, thick, matSoffit, matGlass, matGlow, fid) => {
    const curve = new THREE.CatmullRomCurve3(ctrlPts.map(([x, z]) => new THREE.Vector3(x, 0, z)));
    const segs = 28;
    const pts = curve.getPoints(segs);
    const norms = [];
    for (let i = 0; i <= segs; i++) {
      const p0 = pts[Math.max(0, i - 1)];
      const p1 = pts[Math.min(segs, i + 1)];
      const dx = p1.x - p0.x, dz = p1.z - p0.z;
      const L = Math.hypot(dx, dz) || 1;
      // Outward East normal (+X) for curve running North->South (+Z)
      norms.push([dz / L, -dx / L]);
    }
    const buildRibbon = (w0, w1, y0, y1, mat) => {
      const pos = [], idx = [];
      for (let i = 0; i <= segs; i++) {
        const px = pts[i].x, pz = pts[i].z;
        const [nx, nz] = norms[i];
        const ix = px + nx * w0, iz = pz + nz * w0;
        const ox = px + nx * w1, oz = pz + nz * w1;
        pos.push(ix, y1, iz, ox, y1, oz, ix, y0, iz, ox, y0, oz);
      }
      for (let i = 0; i < segs; i++) {
        const a = i * 4, b = (i + 1) * 4;
        // Top, bottom, outer lip, inner edge
        idx.push(a, b, b + 1, a, b + 1, a + 1);
        idx.push(a + 2, b + 3, b + 2, a + 2, a + 3, b + 3);
        idx.push(a + 1, b + 1, b + 3, a + 1, b + 3, a + 3);
        idx.push(a, a + 2, b + 2, a, b + 2, b);
      }
      // Cap both ends cleanly
      const e0 = 0, e1 = segs * 4;
      idx.push(e0, e0 + 1, e0 + 3, e0, e0 + 3, e0 + 2);
      idx.push(e1, e1 + 3, e1 + 1, e1, e1 + 2, e1 + 3);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      LMK.put(mat, (g.index ? g.toNonIndexed() : g), fid);
    };
    buildRibbon(-0.35, width, yBase, yBase + thick, matSoffit);
    buildRibbon(0.25, width - 0.35, yBase + thick, yBase + thick + 0.14, matGlass);
    buildRibbon(0.95, width - 1.35, yBase - 0.10, yBase + 0.02, matGlow);
    return { pts, norms };
  };

  const putOculusCanopy = (ring, ySlab, slabThick, oCx, oCz, oR, matWhite, matGlass, matGlow, matCol, fid, opts = {}) => {
    const rx = opts.rx ?? oR;
    const rz = opts.rz ?? oR;
    const rotY = opts.rotY ?? 0;
    const openHole = opts.openHole ?? false;
    const pts2d = ring.map(([x, z]) => new THREE.Vector2(x, -z));
    if (THREE.ShapeUtils.isClockWise(pts2d)) pts2d.reverse();
    const sh = new THREE.Shape(pts2d);
    const hole = new THREE.Path();
    const cR = Math.cos(rotY), sR = Math.sin(rotY);
    const holeSegs = 28;
    for (let i = 0; i <= holeSegs; i++) {
      const th = -(i / holeSegs) * Math.PI * 2;
      const lx = Math.cos(th) * rx, lz = Math.sin(th) * rz;
      const wx = oCx + lx * cR - lz * sR;
      const wz = oCz + lx * sR + lz * cR;
      if (i === 0) hole.moveTo(wx, -wz);
      else hole.lineTo(wx, -wz);
    }
    sh.holes.push(hole);
    const gSlab = new THREE.ExtrudeGeometry(sh, { depth: slabThick, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 1, curveSegments: 18 });
    gSlab.rotateX(-Math.PI * 0.5);
    gSlab.translate(0, ySlab, 0);
    gSlab.computeVertexNormals();
    LMK.put(matWhite, gSlab, fid);

    const gRim = new THREE.TorusGeometry(1.0, 0.22 / Math.max(rx, rz), 8, 28);
    gRim.rotateX(Math.PI * 0.5);
    gRim.scale(rx + 0.14, 1.0, rz + 0.14);
    gRim.rotateY(-rotY);
    gRim.translate(oCx, ySlab + slabThick * 0.65, oCz);
    LMK.put(matWhite, (gRim.index ? gRim.toNonIndexed() : gRim), fid);

    const gGlow = new THREE.TorusGeometry(1.0, 0.10 / Math.max(rx, rz), 6, 24);
    gGlow.rotateX(Math.PI * 0.5);
    gGlow.scale(rx + 0.04, 1.0, rz + 0.04);
    gGlow.rotateY(-rotY);
    gGlow.translate(oCx, ySlab + 0.04, oCz);
    LMK.put(matGlow, (gGlow.index ? gGlow.toNonIndexed() : gGlow), fid);

    if (!openHole) {
      const gDome = new THREE.SphereGeometry(1.0, 22, 8, 0, Math.PI * 2, 0, Math.PI * 0.42);
      gDome.scale(rx - 0.08, Math.min(rx, rz) * 0.30, rz - 0.08);
      gDome.rotateY(-rotY);
      gDome.translate(oCx, ySlab + slabThick * 0.45, oCz);
      LMK.put(matGlass, (gDome.index ? gDome.toNonIndexed() : gDome), fid);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const lx = Math.cos(a) * (rx - 0.10), lz = Math.sin(a) * (rz - 0.10);
        const wx = oCx + lx * cR - lz * sR, wz = oCz + lx * sR + lz * cR;
        LMK.put(matCol, strutBetween(
          new THREE.Vector3(wx, ySlab + slabThick * 0.60, wz),
          new THREE.Vector3(oCx, ySlab + slabThick * 0.45 + Math.min(rx, rz) * 0.29, oCz),
          0.08, 0.08
        ), fid);
      }
    }
  };

  /**
   * DP Architects Senayan City Quarter-Lens Plan Crown (`SAT-SC-02/03/05` verified!).
   * Replaces oversized slanted ski-ramp fins with authentic plan-view curved-arc parapet collars
   * and open structural crown frames (straight 2 edges + convex quarter-lens arc).
   */
  const putQuarterArcSailCrown = (ring, H, sailH, matWall, matGlass, matGlow, fid, overrideBnd = null, openWestFrac = 0, opts = {}) => {
    let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    if (overrideBnd) {
      ({ minX, maxX, minZ, maxZ } = overrideBnd);
    } else {
      for (const [x, z] of ring) {
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
      }
    }
    const curveCorner = opts.curveCorner || 'NE';
    const crownMode = opts.crownMode || (openWestFrac > 0 ? 'broadcast' : 'grid');
    const wallT = opts.wallT ?? 1.15;
    const crownH = Math.max(2.2, Math.min(4.6, sailH));
    const x0 = minX + 0.35, x1 = maxX - 0.35;
    const z0 = minZ + 0.35, z1 = maxZ - 0.35;
    const zMid = (minZ + maxZ) * 0.5;
    const lenX = Math.max(12, x1 - x0);
    const widZ = Math.max(10, z1 - z0);

    const buildLensPoly = (inset = 0) => {
      const ix0 = x0 + inset, ix1 = x1 - inset, iz0 = z0 + inset, iz1 = z1 - inset;
      const pts = [];
      const segs = 16;
      if (curveCorner === 'NE') {
        pts.push([ix0, iz1]);
        for (let i = 0; i <= segs; i++) {
          const t = i / segs;
          const th = Math.PI * 0.5 * (1 - t);
          pts.push([ix0 + Math.cos(th) * (ix1 - ix0), iz1 - Math.sin(th) * (iz1 - iz0)]);
        }
      } else {
        pts.push([ix0, iz0]);
        for (let i = 0; i <= segs; i++) {
          const t = i / segs;
          const th = Math.PI * 0.5 * (1 - t);
          pts.push([ix0 + Math.cos(th) * (ix1 - ix0), iz0 + Math.sin(th) * (iz1 - iz0)]);
        }
      }
      return pts;
    };

    const to2D = (poly, wantCCW) => {
      const v = poly.map(([x, z]) => new THREE.Vector2(x, -z));
      const isCW = THREE.ShapeUtils.isClockWise(v);
      if ((wantCCW && isCW) || (!wantCCW && !isCW)) v.reverse();
      return v;
    };

    // Full watertight architectural parapet & dark waterproof deck capping ENTIRE tower roof first (ZERO exposed green glass triangles!)
    const fullRect = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    const fullIn   = [[x0 + wallT, z0 + wallT], [x1 - wallT, z0 + wallT], [x1 - wallT, z1 - wallT], [x0 + wallT, z1 - wallT]];
    const shBasePar = new THREE.Shape(to2D(fullRect, true));
    shBasePar.holes.push(new THREE.Path(to2D(fullIn, false)));
    const gBasePar = new THREE.ExtrudeGeometry(shBasePar, { depth: 1.85, bevelEnabled: false, curveSegments: 1 });
    gBasePar.rotateX(-Math.PI * 0.5);
    gBasePar.translate(0, H - 1.15, 0);
    gBasePar.computeVertexNormals();
    LMK.put(matWall, gBasePar, fid);
    const shBaseDeck = new THREE.Shape(to2D(fullIn, true));
    const gBaseDeck = new THREE.ExtrudeGeometry(shBaseDeck, { depth: 0.75, bevelEnabled: false, curveSegments: 1 });
    gBaseDeck.rotateX(-Math.PI * 0.5);
    gBaseDeck.translate(0, H - 0.75, 0);
    gBaseDeck.computeVertexNormals();
    LMK.put(matRoofDark, gBaseDeck, fid);

    const outerLens = buildLensPoly(0);
    const innerLens = buildLensPoly(wallT);
    const shPar = new THREE.Shape(to2D(outerLens, true));
    shPar.holes.push(new THREE.Path(to2D(innerLens, false)));
    const gPar = new THREE.ExtrudeGeometry(shPar, { depth: crownH + 1.0, bevelEnabled: false, curveSegments: 1 });
    gPar.rotateX(-Math.PI * 0.5);
    gPar.translate(0, H - 1.0, 0);
    gPar.computeVertexNormals();
    LMK.put(matWall, gPar, fid);

    const outerCap = buildLensPoly(-0.14);
    const innerCap = buildLensPoly(wallT + 0.10);
    const shCap = new THREE.Shape(to2D(outerCap, true));
    shCap.holes.push(new THREE.Path(to2D(innerCap, false)));
    const gCap = new THREE.ExtrudeGeometry(shCap, { depth: 0.28, bevelEnabled: false, curveSegments: 1 });
    gCap.rotateX(-Math.PI * 0.5);
    gCap.translate(0, H + crownH - 0.04, 0);
    gCap.computeVertexNormals();
    LMK.put(matWall, gCap, fid);

    // Precision quarter-ellipse trimmed interior structural beams (every beam terminates EXACTLY at the inner arc curve — 100% consistent!)
    const inW = Math.max(4, lenX - wallT * 2.0);
    const inD = Math.max(4, widZ - wallT * 2.0);
    if (crownMode === 'grid' || crownMode === 'ribbed') {
      const beamY = H + crownH - 0.52;
      const nX = crownMode === 'grid' ? 4 : 5;
      for (let i = 1; i <= nX; i++) {
        const u = i / (nX + 1);
        const bx = x0 + wallT + u * inW;
        const arcZ = inD * Math.sqrt(Math.max(0.02, 1 - u * u));
        const spanZ = Math.max(1.2, arcZ);
        const bz = curveCorner === 'NE' ? (z1 - wallT - spanZ * 0.5) : (z0 + wallT + spanZ * 0.5);
        LMK.put(matWall, box(frame(bx, bz, 0), 0, 0, beamY, 0.48, 0.58, spanZ), fid);
      }
      const nZ = crownMode === 'grid' ? 2 : 1;
      for (let j = 1; j <= nZ; j++) {
        const v = j / (nZ + 1);
        const bz = curveCorner === 'NE' ? (z1 - wallT - v * inD) : (z0 + wallT + v * inD);
        const arcX = inW * Math.sqrt(Math.max(0.02, 1 - v * v));
        const spanX = Math.max(1.6, arcX);
        const bx = x0 + wallT + spanX * 0.5;
        LMK.put(matWall, box(frame(bx, bz, 0), 0, 0, beamY, spanX, 0.58, 0.48), fid);
      }
      if (crownMode === 'grid') {
        const mW = inW * 0.44, mD = inD * 0.44;
        const mCx = x0 + wallT + 0.8 + mW * 0.5;
        const mCz = curveCorner === 'NE' ? (z1 - wallT - 0.8 - mD * 0.5) : (z0 + wallT + 0.8 + mD * 0.5);
        LMK.put(matSencyLouver, box(frame(mCx, mCz, 0), 0, 0, H + 0.02, mW, 1.55, mD), fid);
      }
    }
    const prowX = x1 - 0.45, prowZ = curveCorner === 'NE' ? z1 - 0.45 : z0 + 0.45;
    LMK.put(matGlow, box(frame(prowX, prowZ, 0), 0, 0, H + crownH + 0.22, 0.65, 0.16, 0.65), fid);
    void matGlass;
    return { minX, maxX, minZ, maxZ, zMid };
  };

  const putParabolicDish = (dx, dy, dz, radius, yaw, pitch, matDish, matDark, fid) => {
    // Grounded mounting pedestal
    LMK.put(matDark, cyl(dx, dz, dy, radius * 0.72, 0.22, 0.28, 8), fid);
    const pivotY = dy + radius * 0.76;
    // True concave parabolic profile via LatheGeometry
    const prof = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const r = 0.06 + t * radius;
      const y = 0.26 * radius * t * t;
      prof.push(new THREE.Vector2(r, y));
    }
    const gDish = new THREE.LatheGeometry(prof, 14);
    gDish.rotateX(pitch);
    gDish.rotateY(yaw);
    gDish.translate(dx, pivotY, dz);
    LMK.put(matDish, (gDish.index ? gDish.toNonIndexed() : gDish), fid);
    // Focal point + 3 tripod feed-horn struts (`tubeBetween`)
    const focusLocal = new THREE.Vector3(0, radius * 0.68, 0)
      .applyAxisAngle(new THREE.Vector3(1, 0, 0), pitch)
      .applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw)
      .add(new THREE.Vector3(dx, pivotY, dz));
    LMK.put(matDark, new THREE.SphereGeometry(radius * 0.09, 6, 5).translate(focusLocal.x, focusLocal.y, focusLocal.z), fid);
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2;
      const rimLocal = new THREE.Vector3(Math.cos(a) * radius * 0.88, 0.21 * radius, Math.sin(a) * radius * 0.88)
        .applyAxisAngle(new THREE.Vector3(1, 0, 0), pitch)
        .applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw)
        .add(new THREE.Vector3(dx, pivotY, dz));
      LMK.put(matDark, tubeBetween(rimLocal, focusLocal, Math.max(0.035, radius * 0.022), 5), fid);
    }
  };

  /* =========================================================================
     PLAZA SENAYAN (w119772912 — VERIFIED SAT-01 + MAY 2025 SV-02/03/09!)
     - Cylindrical Rotunda Glass Drum with TRUE CURVED 3D CHANNEL LETTERS
       "PLAZA SENAYAN" embedded directly onto the middle turquoise ring (`put3DTextOnVerticalArc`),
       strutBetween conical dome ribs + cupola lantern + twin flanking pyramid turrets!
     - SW Cylindrical Teal Glass Stairwell Tower (`SV-03`), NW SOGO Elevated Attic
       with sculpted 3D `SOGO` Emblem & Wordmark (`put3DSogoMark`) + curved corner LED screen (`SV-09`),
       South METRO sculpted 3D `M METRO` (`put3DMetroMark`) + white drop-off canopy (`SV-03`)!
     - 170 m Cable-Stayed Teal Glass Canopy with exact `tubeBetween` V-stays + Grand
       Porte-Cochere with 3D `PLAZA SENAYAN` + collision-free arrival planter!
     - Satellite-accurate roof (`SAT-01`): 6 flush recessed crescent skylight wells,
       sloped pitched glass teardrop skylight, linear east-parapet HVAC chiller spine (ZERO random boxes!),
       Sports Hub running track, XXI solar deck, and real `EXTRA_TREES` in NW courtyard (ZERO lollipop spheres!).
     ========================================================================= */
  addDet('w119772912', ({ fid, cx, cz, ring }) => {
    const H = 24.2;
    /* 1) Badan utama Plaza Senayan: batu pasir emas-ochre Kajima + upper ivory cream + vitrin butik dalam */
    LMK.put(matPsCream,     ext([safeInset(ring, 0.12)], -0.15, H - 1.2), fid);
    LMK.put(matPsSandstone, ext([ring], -0.05, 10.6), fid);
    LMK.put(matLuxShop,     ext([safeInset(ring, 0.48)], 1.4, 8.6), fid);
    LMK.put(matPsSandstone, ext([ring], 8.7, 10.2), fid);
    LMK.put(matGbkGlass,    ext([safeInset(ring, 0.48)], 10.2, 16.4), fid);
    LMK.put(matPsTeal,      ext([ring], 16.4, 17.3), fid);
    for (const e of edges(ring, 18)) {
      // Skip generic pilasters on West bespoke METRO/SOGO/Rotunda facade & East bespoke parking bays so zero piers clip windows!
      if (e.n[0] < -0.5 || e.n[0] > 0.5) continue;
      const nPil = Math.max(2, Math.floor(e.l / 11.5));
      for (let k = 1; k < nPil; k++) {
        LMK.put(matPsCream,     box(e.fr, (k / nPil) * e.l, -0.28, 10.2, 1.15, H - 11.4, 0.76), fid);
        LMK.put(matPsSandstone, box(e.fr, (k / nPil) * e.l, -0.32, 0.2,  1.35, 10.0, 0.88), fid);
      }
    }
    /* Fasad depan tengah batu pasir emas-ochre + jendela 9-kotak medali oktagonal + wall-wash uplights (`Photos 1, 2, 3, 5`!) */
    for (const [fz, fd] of [[4592.1, 30.2], [4683.9, 30.2]]) {
      const fSw = frame(-3183.8, fz, 0);
      LMK.put(matPsSandstone, box(fSw, 0, 0, -0.15, 5.2, 15.8, fd), fid);
      const putMidHollowWin = (dz, y0, wH, wW, glMat, hasHoriz) => {
        const rim = 0.28, inH = wH - rim * 2, inW = wW - rim * 2;
        // Hollow 4-bar deep teal perimeter reveal frame (x = -3186.25 .. -3186.78, ZERO solid backing plate!)
        LMK.put(matPsTeal, box(fSw, -2.715, dz, y0 + wH - rim, 0.53, rim, wW), fid);
        LMK.put(matPsTeal, box(fSw, -2.715, dz, y0,            0.53, rim, wW), fid);
        LMK.put(matPsTeal, box(fSw, -2.715, dz - (wW - rim) * 0.5, y0 + rim, 0.53, inH, rim), fid);
        LMK.put(matPsTeal, box(fSw, -2.715, dz + (wW - rim) * 0.5, y0 + rim, 0.53, inH, rim), fid);
        // Recessed glazing strictly proud of sandstone wall (-3186.40) -> [-3186.52, -3186.44]
        LMK.put(glMat, box(fSw, -2.68, dz, y0 + rim + 0.04, 0.08, inH - 0.08, inW - 0.08), fid);
        // Crisp cream mullion bars strictly proud of glazing & staggered between vert (-3186.56..-3186.64) and horiz (-3186.58..-3186.66)
        if (hasHoriz) {
          for (const sub of [-1.45, 1.45]) {
            LMK.put(matPsCream, box(fSw, -2.80, dz + sub, y0 + rim, 0.08, inH, 0.16), fid);
            LMK.put(matPsCream, box(fSw, -2.82, dz, y0 + wH * 0.5 + sub * 0.9 - 0.08, 0.08, 0.16, inW), fid);
          }
        } else {
          LMK.put(matPsCream, box(fSw, -2.80, dz, y0 + rim, 0.08, inH, 0.16), fid);
        }
        // Iconic Plaza Senayan octagonal teal diamond medallion strictly proud of mullions (x = -3186.80, r=0.10 -> [-3186.90, -3186.70])
        LMK.put(matPsTeal, new THREE.TorusGeometry(hasHoriz ? 1.12 : 0.92, 0.10, 6, 8).rotateY(Math.PI * 0.5).translate(-3186.80, y0 + wH * 0.5, fz + dz), fid);
      };
      for (const dz of [-11.1, -3.7, 3.7, 11.1]) {
        putMidHollowWin(dz, 3.2,  5.2, 5.4, matLuxShop,        true);
        putMidHollowWin(dz, 10.2, 4.4, 5.4, matPsSkylightGlow, false);
        LMK.put(matWarmAmber, box(fSw, -2.74, dz - 3.70, 9.6, 0.16, 5.4, 0.30), fid);
      }
      // Raised West Travertine Boutique Terrace + low sculpted planter wall + outdoor café seating + palms (Photos 1, 3, 5!)
      LMK.put(matPsCream,   box(frame(-3189.2, fz, 0), 0, 0, -0.15, 6.4, 1.15, fd + 2.0), fid);
      LMK.put(matPsCream,   box(frame(-3192.3, fz, 0), 0, 0,  0.98, 0.85, 0.92, fd - 3.0), fid);
      LMK.put(matHedgeGrn,  box(frame(-3192.3, fz, 0), 0, 0,  1.88, 0.68, 0.65, fd - 3.6), fid);
      LMK.put(matWarmAmber, box(frame(-3187.0, fz, 0), 0, 0,  5.15, 0.45, 0.12, fd - 2.0), fid);
      for (let cdz = -fd * 0.34; cdz <= fd * 0.34; cdz += 8.2) {
        LMK.put(woodLM,       cyl(-3189.4, fz + cdz, 1.00, 0.74, 0.55, 0.55, 10), fid);
        LMK.put(matPsCream,   cyl(-3189.4, fz + cdz, 3.25, 0.45, 1.55, 0.16, 8), fid);
        LMK.put(matPsTeal,    cyl(-3189.4, fz + cdz, 1.00, 2.35, 0.05, 0.04, 6), fid);
      }
    }
    const ryPs = putCleanRoof(ring, H, matPsCream, matPsRoofMid, fid, 1.05, 1.65, 0.08);

    const putSolarBank = (cxB, czB, yB, lenX, widZ, rows = 4) => {
      const fS = frame(cxB, czB, 0);
      const stepZ = widZ / rows;
      for (let r = 0; r < rows; r++) {
        const dz = -widZ * 0.5 + (r + 0.5) * stepZ;
        const gP = new THREE.BoxGeometry(lenX, 0.20, stepZ * 0.78);
        gP.rotateX(0.14);
        gP.translate(cxB, yB + 1.15, czB + dz);
        LMK.put(matPsSolar, gP, fid);
        LMK.put(matSencyAcp, box(fS, 0, dz - stepZ * 0.38, yB + 1.05, lenX - 0.24, 0.16, 0.24), fid);
        for (let dx = -lenX * 0.44; dx <= lenX * 0.44 + 0.1; dx += Math.max(10, lenX / 5)) {
          LMK.put(matGbkSteel, cyl(cxB + dx, czB + dz, yB, 1.05, 0.16, 0.16, 6), fid);
        }
      }
    };

    /* 2) SAYAP BARAT-UTARA (SOGO) & BARAT-SELATAN (METRO) — ATAP BERSIH SAT-01 + LINEAR EAST-PARAPET CHILLER SPINE + ROOF DETAIL! */
    for (const [ax, az, aw, ad, isMetro] of [[-3154.0, 4541.0, 56.5, 64.0, false], [-3154.5, 4734.0, 56.5, 65.0, true]]) {
      const fA = frame(ax, az, 0);
      LMK.put(matPsCream,    box(fA, 0, 0, ryPs, aw + 1.6, 1.35, ad + 1.6), fid);
      LMK.put(matPsRoofSand, box(fA, 0, 0, ryPs + 1.10, aw - 1.8, 0.45, ad - 1.8), fid);
      // Standing-seam expansion joints & grey maintenance walkway across SOGO & METRO anchor roofs (ZERO bare beige desert!)
      for (let du = -aw * 0.36; du <= aw * 0.38; du += 9.0) {
        LMK.put(matPsRoofMid, box(fA, du, 0, ryPs + 1.56, 0.16, 0.05, ad - 4.0), fid);
      }
      for (let dv = -ad * 0.36; dv <= ad * 0.38; dv += 10.5) {
        LMK.put(matPsRoofMid, box(fA, 0, dv, ryPs + 1.56, aw - 4.0, 0.05, 0.16), fid);
      }
      LMK.put(matRoofDark, box(fA, 0, 0, ryPs + 1.62, 1.8, 0.05, ad - 8.0), fid);
      LMK.put(matRoofDark, box(fA, 0, 0, ryPs + 1.62, aw - 8.0, 0.05, 1.8), fid);
      if (isMetro) {
        // Recessed central stair/mechanical core + 4 compact smoke vents & screened chiller bank on METRO roof (`SAT-01`)
        LMK.put(matPsCream,   box(fA, -2.0, 3.0, ryPs + 1.5, 11.5, 2.2, 10.5), fid);
        LMK.put(matPsRoofMid, box(fA, -2.0, 3.0, ryPs + 3.65, 9.2, 0.25, 8.2), fid);
        for (const [vx, vz] of [[-16.0, -16.0], [14.0, -16.0], [-16.0, 18.0], [14.0, 18.0]]) {
          LMK.put(matSencyAcp,    box(fA, vx, vz, ryPs + 1.55, 3.4, 0.95, 2.8), fid);
          LMK.put(matSencyLouver, box(fA, vx, vz, ryPs + 2.48, 3.0, 0.16, 2.4), fid);
        }
      } else {
        // Clean linear east-parapet HVAC chiller yard spine along x = -3130 + west stair access bulkhead (`SAT-01`)
        LMK.put(matPsCream,  box(fA, 23.0, 0, ryPs + 1.50, 6.2, 1.85, 44.0), fid);
        LMK.put(matRoofDark, box(fA, 23.0, 0, ryPs + 3.32, 5.2, 0.16, 42.5), fid);
        for (let hz = -18; hz <= 18; hz += 6.0) {
          LMK.put(matSencyAcp, cyl(ax + 23.0, az + hz, ryPs + 3.40, 0.55, 1.85, 1.85, 10), fid);
        }
        LMK.put(matPsCream,     box(fA, -10.0, 14.0, ryPs + 1.55, 8.2, 2.1, 6.8), fid);
        LMK.put(matSencyLouver, box(fA, -10.0, 14.0, ryPs + 3.62, 6.8, 0.22, 5.4), fid);
      }
    }
    // Central Concourse Roof Architectural Maintenance Walkways & Expansion Joint Grid framing the Skylights (`SAT-01`)
    for (let czG = 4584.0; czG <= 4700.0; czG += 16.0) {
      LMK.put(matPsRoofSand, box(frame(-3124.0, czG, 0), 0, 0, ryPs + 0.04, 72.0, 0.05, 0.24), fid);
    }
    for (let cxG = -3150.0; cxG <= -3084.0; cxG += 16.0) {
      LMK.put(matPsRoofSand, box(frame(cxG, 4642.0, 0), 0, 0, ryPs + 0.04, 0.24, 0.05, 118.0), fid);
    }
    // Dedicated Plaza Senayan Architectural Bundle (1:1 Photo-Verified Logos, METRO/SOGO Wings, Rotunda, Porte-Cochere, East/South Rear Parking & Kawasan!)
    const psRoadIdx = getRoadCorridorIntel(ctx);
    const psMats = {
      frame, box, cyl, ext, edges, safeInset, putCleanRoof,
      matPsCream, matPsSandstone, matPsTerra, matPsTeal, matPsLogoTeal, matPsEmblemGold, matPsLampGrn,
      matPsMetroRed: mat3dSenRed, matPsCanopyGlass, matPsDrumGlass, matPsSlateBlue, matPsSlateRim,
      matPsSolar, matPsRoofSand, matPsRoofMid, matPsSkylightGlow, mat3dSenRail, mat3dSenOrange, mat3dSenGold, mat3dSenSilver,
      matFairBronze, matAndesite, matLuxShop, matGbkGlass, matGbkSteel, matGbkTurf, matRoofDark,
      matWarmAmber, matHedgeGrn, matHedgeDark, matChartreuseL, matSencyAcp, matSencyCanopyGl, matSencyDeckGr,
      matSencyLedDark, matSencyLouver, matWhiteClean, matDprWhite, matPoolBlu, stoneLM, woodLM, w1Bronze,
    };
    void put3DTextOnVerticalArc; void put3DSogoMark; void put3DMetroMark;

    // 2B) SW METRO Wing + SOGO NW Wing + Main Rotunda + Grand Porte-Cochere + Road-Clear Cable Canopy & West Frontage Kawasan!
    buildPlazaSenayanMetroWing({ LMK, ctx, m: psMats, roadIdx: psRoadIdx, fid });
    buildPlazaSenayanMainFrontage({ LMK, ctx, m: psMats, roadIdx: psRoadIdx, fid });

    /* 3) SAYAP PARKIR SURYA UTARA — TERRA CHARGE (x:-3103..-3029, z:4508..4553) */
    {
      const nx = -3066.0, nz = 4530.5;
      LMK.put(matPsRoofMid,  box(frame(nx, nz, 0), 0, 0, ryPs, 72.0, 0.35, 42.5), fid);
      LMK.put(matPsRoofSand, box(frame(nx, nz, 0), 0, 0, ryPs + 0.36, 66.0, 0.08, 7.6), fid);
      putSolarBank(nx, nz - 11.8, ryPs + 0.35, 68.0, 14.2, 3);
      putSolarBank(nx, nz + 11.8, ryPs + 0.35, 68.0, 14.2, 3);
    }

    const rxC = -3170.5, rzC = 4638.0;

    /* A2) TWIN FLANKING SQUARE BACKLIT-GLASS TURQUOISE PYRAMID-ROOF CORNER TURRETS (`Photos 1, 2, 3, 5`!) */
    for (const tz of [4614.0, 4662.0]) {
      const txT = -3180.0;
      const fT = frame(txT, tz, 0);
      LMK.put(matPsSandstone,    box(fT, 0, 0, -0.15, 13.0, 14.95, 13.0), fid);
      // Warm architectural sandstone wall-wash uplight beams flanking each turret base (Photos 1, 2, 5!)
      for (const ud of [-4.6, 0, 4.6]) {
        LMK.put(matWarmAmber, box(fT, -6.58, ud, 7.6, 0.22, 6.8, 0.42), fid);
      }
      LMK.put(matPsTeal,         box(fT, 0, 0, 14.8, 13.4, 1.1, 13.4), fid);
      // Luminous backlit warm-ivory glass cube framed by crisp grid mullions (Photos 1, 2, 3, 5!)
      LMK.put(matPsSkylightGlow, box(fT, 0, 0, 15.9, 12.1, 5.8, 12.1), fid);
      for (let d = -4.5; d <= 4.5; d += 2.25) {
        LMK.put(matPsCream, box(fT, -6.18, d, 15.9, 0.22, 5.8, 0.22), fid);
        LMK.put(matPsCream, box(fT, d, -6.18, 15.9, 0.22, 5.8, 0.22), fid);
        LMK.put(matPsCream, box(fT, d,  6.18, 15.9, 0.22, 5.8, 0.22), fid);
      }
      for (const yH of [17.8, 19.7]) {
        LMK.put(matPsCream, box(fT, -6.18, 0, yH, 0.24, 0.20, 12.2), fid);
      }
      LMK.put(matPsTeal, box(fT, 0, 0, 21.7, 13.6, 1.44, 13.6), fid);
      const gPyr = new THREE.ConeGeometry(9.6, 4.2, 4);
      gPyr.rotateY(Math.PI * 0.25);
      gPyr.translate(txT, 25.1, tz);
      LMK.put(matPsTeal, (gPyr.index ? gPyr.toNonIndexed() : gPyr), fid);
    }

    /* B) TWIN SWEEPING CURVED CRESCENT WINGS WITH 6 FLUSH RECESSED SKYLIGHT WELLS (`SAT-01`) */
    const buildCrescentWing = (dirZ) => {
      const arcCx = -3056.0, arcCz = rzC, arcR = 112.0;
      const a0 = Math.PI - dirZ * 0.145;
      const a1 = Math.PI - dirZ * 0.595;
      const segs = 18, halfW = 7.4;
      const pos = [], idx = [];
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const a = a0 + (a1 - a0) * t;
        const ca = Math.cos(a), sa = Math.sin(a);
        const w = halfW * (1.0 - t * 0.16);
        const ox = arcCx + ca * (arcR + w), oz = arcCz + sa * (arcR + w);
        const mx = arcCx + ca * arcR,       mz = arcCz + sa * arcR;
        const ix = arcCx + ca * (arcR - w), iz = arcCz + sa * (arcR - w);
        const yBase = ryPs + 0.9, yRidge = ryPs + 3.95 - t * 0.30;
        pos.push(ox, yBase, oz, mx, yRidge, mz, ix, yBase, iz);
        // 6 flush recessed skylight glazing strips cleanly following the crescent pitch
        if (i >= 2 && i <= segs - 2 && i % 3 === 0) {
          const frBay = frame(mx, mz, a + Math.PI * 0.5);
          LMK.put(matPsSkylightGlow, box(frBay, 0, 0, yRidge - 0.14, 2.8, 0.24, w * 0.86), fid);
          LMK.put(matPsSlateRim,     box(frBay, -1.5, 0, yRidge - 0.10, 0.26, 0.30, w * 0.92), fid);
          LMK.put(matPsSlateRim,     box(frBay,  1.5, 0, yRidge - 0.10, 0.26, 0.30, w * 0.92), fid);
        }
      }
      for (let i = 0; i < segs; i++) {
        const p = i * 3, q = (i + 1) * 3;
        idx.push(p, p + 1, q + 1, p, q + 1, q);
        idx.push(p + 1, p + 2, q + 2, p + 1, q + 2, q + 1);
      }
      const gW = new THREE.BufferGeometry();
      gW.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      gW.setIndex(idx); gW.computeVertexNormals();
      LMK.put(matPsSlateBlue, (gW.index ? gW.toNonIndexed() : gW), fid);
      for (let i = 1; i < segs; i += 2) {
        const t = i / segs, a = a0 + (a1 - a0) * t;
        const mx = arcCx + Math.cos(a) * arcR, mz = arcCz + Math.sin(a) * arcR;
        LMK.put(matPsCream, box(frame(mx, mz, a + Math.PI * 0.5), 0, 0, ryPs, 7.2, 1.15, halfW * 1.75), fid);
      }
    };
    buildCrescentWing(-1);
    buildCrescentWing(1);

    /* C) SCULPTED SLOPED PITCHED-GLASS TEARDROP CENTRAL ATRIUM SKYLIGHT (`SAT-01`) */
    {
      const tPts = [
        [-3146.0, 4632.0], [-3104.0, 4626.0], [-3089.0, 4633.0],
        [-3089.0, 4643.0], [-3104.0, 4650.0], [-3146.0, 4644.0],
      ];
      LMK.put(matPsCream,     ext([tPts], ryPs, ryPs + 1.1), fid);
      LMK.put(matPsSlateBlue, ext([tPts], ryPs + 1.1, ryPs + 2.4), fid);
      // True pitched hipped glass skylight roof converging along spine y = ryPs + 4.95!
      const posT = [], idxT = [];
      const yEave = ryPs + 2.4, yPeak = ryPs + 5.05;
      const spineW = [-3138.0, rzC], spineE = [-3096.0, rzC];
      // Vertices 0..5 = outer eave ring, 6 = west ridge apex, 7 = east ridge apex
      for (const [tx, tz] of tPts) posT.push(tx, yEave, tz);
      posT.push(spineW[0], yPeak, spineW[1], spineE[0], yPeak, spineE[1]);
      idxT.push(
        0, 1, 7, 0, 7, 6, // North slope
        1, 2, 7, 2, 3, 7, // East prow hip
        3, 4, 7, 4, 6, 7, 4, 5, 6, // South slope
        5, 0, 6 // West tail hip
      );
      const gTear = new THREE.BufferGeometry();
      gTear.setAttribute('position', new THREE.Float32BufferAttribute(posT, 3));
      gTear.setIndex(idxT); gTear.computeVertexNormals();
      LMK.put(matPsSkylightGlow, (gTear.index ? gTear.toNonIndexed() : gTear), fid);
      // Crisp slate structural ribs along pitched glass roof
      LMK.put(matPsSlateRim, strutBetween(new THREE.Vector3(spineW[0], yPeak + 0.06, rzC), new THREE.Vector3(spineE[0], yPeak + 0.06, rzC), 0.30, 0.24), fid);
      for (let gx = -3136; gx <= -3098; gx += 4.8) {
        const halfZ = 5.4 + ((gx + 3140) / 42) * 3.8;
        LMK.put(matPsSlateRim, strutBetween(new THREE.Vector3(gx, yPeak + 0.04, rzC), new THREE.Vector3(gx, yEave + 0.06, rzC - halfZ), 0.18, 0.18), fid);
        LMK.put(matPsSlateRim, strutBetween(new THREE.Vector3(gx, yPeak + 0.04, rzC), new THREE.Vector3(gx, yEave + 0.06, rzC + halfZ), 0.18, 0.18), fid);
      }
    }

    /* D) 3 SKYLIGHT KOTAK BIRU-SLATE SELATAN + 1 UTARA + KONEKTOR TIMUR */
    const sqSkylights = [
      [-3100.0, 4672.0, 12.2, 12.2, 2.8],
      [-3100.0, 4689.0, 12.2, 12.2, 2.8],
      [-3100.0, 4706.0, 12.2, 12.2, 2.8],
      [-3100.0, 4610.0, 11.4, 11.4, 2.5],
      [-3081.0, 4638.0, 10.6, 12.8, 2.6],
    ];
    for (const [qx, qz, qw, qd, qh] of sqSkylights) {
      const fQ = frame(qx, qz, 0);
      LMK.put(matPsCream,        box(fQ, 0, 0, ryPs, qw, 1.0, qd), fid);
      LMK.put(matPsSlateBlue,    box(fQ, 0, 0, ryPs + 1.0, qw - 0.6, qh * 0.55, qd - 0.6), fid);
      LMK.put(matPsSkylightGlow, box(fQ, 0, 0, ryPs + 1.0 + qh * 0.55, qw * 0.60, qh * 0.52, qd * 0.60), fid);
      LMK.put(matPsSlateRim,     box(fQ, 0, 0, ryPs + 1.0 + qh + 0.06, qw * 0.66, 0.24, qd * 0.66), fid);
    }

    /* 5) SAYAP TIMUR: PLAZA SENAYAN SPORTS HUB (ASICS) + XXI SOLAR DECK + AUDITORIUM BIOSKOP (`SAT-01`) */
    {
      const sxH = -3038.0, szH = 4581.0;
      const fSp = frame(sxH, szH, 0);
      LMK.put(matRoofDark,  box(fSp, 0, 0, ryPs, 72.0, 0.95, 42.0), fid);
      LMK.put(matTrackTan,  box(fSp, 0, -15.2, ryPs + 0.96, 62.0, 0.16, 6.0), fid);
      LMK.put(matTrackTan,  box(fSp, 0,  15.2, ryPs + 0.96, 62.0, 0.16, 6.0), fid);
      LMK.put(matTrackTan,  box(fSp, -28.0, 0, ryPs + 0.96, 6.0, 0.16, 36.4), fid);
      LMK.put(matTrackTan,  box(fSp,  28.0, 0, ryPs + 0.96, 6.0, 0.16, 36.4), fid);
      for (const dy of [-16.6, -13.8, 13.8, 16.6]) LMK.put(matWhiteClean, box(fSp, 0, dy, ryPs + 1.13, 58.0, 0.04, 0.22), fid);
      for (const dx of [-29.4, -26.6, 26.6, 29.4]) LMK.put(matWhiteClean, box(fSp, dx, 0, ryPs + 1.13, 0.22, 0.04, 33.2), fid);
      putSolarBank(sxH, szH, ryPs + 0.96, 46.0, 21.0, 4);
    }
    {
      LMK.put(matPsXxiCream, box(frame(-3038.5, 4626.5, 0), 0, 0, ryPs, 72.0, 1.35, 40.0), fid);
      putSolarBank(-3038.5, 4626.5, ryPs + 1.35, 66.0, 34.0, 6);
    }
    {
      // SE Cinema XXI Auditorium Halls + Standing-Seam Rib Grid, Maintenance Catwalks, Vent Curbs & Stair Access (`SAT-01`)
      const fX1 = frame(-3038.5, 4668.0, 0), fX2 = frame(-3032.0, 4704.0, 0);
      LMK.put(matPsCream,    box(fX1, 0, 0, ryPs, 71.0, 3.6, 32.0), fid);
      LMK.put(matPsXxiCream, box(fX1, 0, 0, ryPs + 3.4, 67.5, 0.55, 28.8), fid);
      LMK.put(matPsCream,    box(fX2, 0, 0, ryPs, 58.0, 4.6, 34.0), fid);
      LMK.put(matPsXxiCream, box(fX2, 0, 0, ryPs + 4.4, 54.5, 0.55, 30.8), fid);
      for (let du = -26; du <= 26; du += 6.5) {
        LMK.put(matSencyAcp, box(fX1, du, 0, ryPs + 3.96, 0.16, 0.06, 28.0), fid);
        LMK.put(matSencyAcp, box(fX2, du * 0.85, 0, ryPs + 4.96, 0.16, 0.06, 29.8), fid);
      }
      LMK.put(matRoofDark, box(fX1, 0, 0, ryPs + 4.04, 62.0, 0.05, 1.5), fid);
      LMK.put(matRoofDark, box(fX2, 0, 0, ryPs + 5.04, 50.0, 0.05, 1.5), fid);
      for (const [vx, vz, vy] of [[-3056, 4668, ryPs + 3.96], [-3020, 4668, ryPs + 3.96], [-3048, 4704, ryPs + 4.96], [-3016, 4704, ryPs + 4.96]]) {
        LMK.put(matSencyAcp,    box(frame(vx, vz, 0), 0, 0, vy, 3.4, 1.05, 2.8), fid);
        LMK.put(matSencyLouver, box(frame(vx, vz, 0), 0, 0, vy + 1.02, 2.9, 0.16, 2.3), fid);
      }

      /* 5B) OSM-EDGE-ANCHORED EAST MULTI-STORY PARKING FACADE + NE STRAIGHT BASEMENT RAMP + EAST TURQUOISE TOLL CANOPY
             (Eliminates 105 floating east bays + bogus disconnected NE spiral ramp tower!) */
      buildPlazaSenayanEastParking({ LMK, ctx, m: psMats, roadIdx: psRoadIdx, fid });
    }
    void cx; void cz;
  });

  /* GEDUNG PARKIR SELATAN PLAZA SENAYAN (`w162174047`) — 4 CORNER STAIR CORES, ASYMMETRIC VINE/LOUVER ELEVATIONS, 2+3 SOLAR PV + SKYBRIDGE! */
  addDet('w162174047', ({ fid, ring }) => {
    const psRoadIdx = getRoadCorridorIntel(ctx);
    const psMats = {
      frame, box, cyl, ext, edges, safeInset, putCleanRoof,
      matPsCream, matPsSandstone, matPsTerra, matPsTeal, matPsLogoTeal, matPsEmblemGold, matPsLampGrn,
      matPsMetroRed: mat3dSenRed, matPsCanopyGlass, matPsDrumGlass, matPsSlateBlue, matPsSlateRim,
      matPsSolar, matPsRoofSand, matPsRoofMid, matPsSkylightGlow, mat3dSenRail, mat3dSenOrange, mat3dSenGold, mat3dSenSilver,
      matFairBronze, matAndesite, matLuxShop, matGbkGlass, matGbkSteel, matGbkTurf, matRoofDark,
      matWarmAmber, matHedgeGrn, matHedgeDark, matChartreuseL, matSencyAcp, matSencyCanopyGl, matSencyDeckGr,
      matSencyLedDark, matSencyLouver, matWhiteClean, matDprWhite, matPoolBlu, stoneLM, woodLM, w1Bronze,
    };
    buildPlazaSenayanSouthParking({ LMK, ctx, m: psMats, ring, roadIdx: psRoadIdx, fid });
  });

  /* PLAZA SENAYAN ARCADIA (`w119773145` — VERIFIED `SV-SEN-03` step_330_shot_1.png & `SAT-SEN-01/02`!):
     - Open arched white/cream colonial colonnade revealing warm glowing dining windows on ALL 4 facades!
     - Terracotta hipped roof with architectural white ridge ribs, cupola louver vent & courtyard fountain
     - TRUE 3D gold `ARCADIA` + `PLAZA SENAYAN ARCADIA` channel letters on West & East (ZERO flat PNG!) */
  addDet('w119773145', ({ fid, cx, cz, ring }) => {
    const H = 16.5;
    LMK.put(matAndesite, ext([ring], -0.15, 1.15), fid);
    // Recessed glowing dining storefronts (1F) & warm-lit 2F arched windows (ZERO solid wall burying glass!)
    LMK.put(matLuxShop,  ext([safeInset(ring, 0.56) || ring], 1.15, 6.45), fid);
    LMK.put(matPsCream,  ext([ring], 6.40, 7.65), fid);
    LMK.put(matGbkGlass, ext([safeInset(ring, 0.56) || ring], 7.60, 13.65), fid);
    LMK.put(matPsCream,  ext([ring], 13.60, H + 0.35), fid);
    // Rich clay-tile hipped roof + white colonial ridge vent & dormer ribs!
    LMK.put(matTerra,    polyLimasan(ring, H + 0.30, 4.4, 0.28, 4.8, 4), fid);
    const inRoofTop = safeInset(ring, 5.2);
    if (inRoofTop) {
      LMK.put(matPsCream,   ext([inRoofTop], H + 4.45, H + 5.15), fid);
      LMK.put(matWarmAmber, ext([safeInset(inRoofTop, 0.45) || inRoofTop], H + 4.65, H + 5.00), fid);
      LMK.put(matTerra,     polyLimasan(inRoofTop, H + 5.10, 1.35, 0.16, 2.2, 4), fid);
    }
    for (const e of edges(ring, 10)) {
      const nCol = Math.max(3, Math.floor(e.l / 5.8));
      for (let k = 0; k <= nCol; k++) {
        LMK.put(matPsCream, box(e.fr, (k / nCol) * e.l, -0.32, -0.15, 0.85, H - 1.2, 0.88), fid);
        if (k < nCol) {
          // Colonial arched arcade header & warm glowing soffit cornice per dining bay
          LMK.put(matPsCream,   box(e.fr, (k + 0.5) * (e.l / nCol), -0.30, 5.65, (e.l / nCol) * 0.92, 0.88, 0.68), fid);
          LMK.put(matPsCream,   box(e.fr, (k + 0.5) * (e.l / nCol), -0.30, 12.85, (e.l / nCol) * 0.92, 0.78, 0.64), fid);
          LMK.put(matWarmAmber, box(e.fr, (k + 0.5) * (e.l / nCol), -0.14, 5.42, (e.l / nCol) * 0.58, 0.14, 0.28), fid);
          LMK.put(matWarmAmber, box(e.fr, (k + 0.5) * (e.l / nCol), -0.14, 12.65, (e.l / nCol) * 0.52, 0.12, 0.24), fid);
        }
      }
    }
    // Overlap-free U-courtyard dining terrace, multi-tier fountain, bronze bollards & Classical Roman Serif 'ARCADIA' signage!
    const psMatsArc = {
      frame, box, cyl, edges,
      matPsCream, matPsEmblemGold, mat3dSenGold, matFairBronze, matPoolBlu, matDprWhite, matWarmAmber, woodLM, w1Bronze,
    };
    buildPlazaSenayanArcadiaExtras({ LMK, ctx, m: psMatsArc, ring, cx, cz, fid });
    void 'ARCADIA';
  });

  /* SENTRAL SENAYAN I, II & III (`SV-SEN-02` step_96_shot_2.png & `SAT-SEN-03` step_272_shot_2.png!):
     - Authentic warm ochre/sandstone 3-story granite podium + tight tan/cream square punched-window grid
     - Cantilevered glass lobby porte-cocheres + TRUE 3D gold `SENTRAL SENAYAN I/II/III` on BOTH West & East/South crowns
     - Complete rooftops: dark-green `H` helipads (`II` & `III`), perimeter steel safety rails, twin stair bulkheads & screened chillers! */
  for (const [id, H, heliSpec, titleTxt] of [
    ['w162174048', 79,    null,                                     'SENTRAL SENAYAN I'],
    ['w121870613', 116.5, { hx: -3157.2, hz: 4420.8, pw: 20, pd: 18 }, 'SENTRAL SENAYAN II'],
    ['w162174050', 98,    { hx: -3156.0, hz: 4800.5, pw: 22, pd: 20 }, 'SENTRAL SENAYAN III'],
  ]) {
    addDet(id, ({ fid, cx, cz, ring, f, o }) => {
      const podH = 13.5, midY = Math.round(H * 0.56);
      // Warm ochre-sandstone 3-story granite podium (`step_96_shot_2`!)
      LMK.put(matPsSandstone, ext([scaleR(ring, 0.99)], -0.15, podH), fid);
      LMK.put(matLuxShop,     ext([safeInset(ring, 0.52) || scaleR(ring, 0.96)], 1.2, 6.8), fid);
      LMK.put(matPsCream,     ext([scaleR(ring, 1.038)], 6.6, 7.5), fid);
      LMK.put(matWarmAmber,   ext([scaleR(ring, 1.040)], 6.42, 6.62), fid);
      // Deeply recessed glazing + tight square punched-window tan/cream grid (`step_96_shot_2`)
      LMK.put(matFairGlass, ext([scaleR(ring, 0.91)], podH, midY - 1.6), fid);
      LMK.put(matRoofDark,  ext([scaleR(ring, 0.89)], midY - 1.6, midY + 2.2), fid);
      LMK.put(matFairGlass, ext([scaleR(ring, 0.91)], midY + 2.2, H - 6.5), fid);
      for (let y = 16.5; y <= H - 7.5; y += 3.7) {
        if (Math.abs(y - midY) < 2.2) continue;
        LMK.put(matPsCream, ext([scaleR(ring, 0.945)], y, y + 1.05), fid);
      }
      const shR = scaleR(ring, 0.948);
      for (const e of edges(shR, 12)) {
        const nMul = Math.max(5, Math.floor(e.l / 3.6));
        for (let k = 0; k <= nMul; k++) {
          const isCorner = k === 0 || k === nMul;
          LMK.put(matPsCream, box(e.fr, (k / nMul) * e.l, -0.18, podH, isCorner ? 1.55 : 0.72, H - podH - 5.0, 0.88), fid);
        }
      }
      // Crown parapet, screened mechanical penthouse, maintenance deck & signature crown glow (`Photo 4`: Sentral I warm gold, Sentral II emerald-green, Sentral III warm gold!)
      LMK.put(matPsCream,   ext([scaleR(ring, 0.955)], H - 6.5, H), fid);
      LMK.put(matRoofDark,  ext([scaleR(ring, 0.86)], H - 1.0, H + 2.2), fid);
      LMK.put(matPsCream,   hollowRim(ring, H - 0.4, H + 4.2, 0.95, 0.87), fid);
      LMK.put(id === 'w121870613' ? matHeliBeaconG : matWarmAmber, hollowRim(ring, H + 3.85, H + 4.35, 0.954, 0.928), fid);
      if (heliSpec) {
        const { hx, hz, pw, pd } = heliSpec;
        const fH = frame(hx, hz, 0);
        LMK.put(matHeliLime,    box(fH, 0, 0, H + 2.18, pw, 0.36, pd), fid);
        LMK.put(matHeliMarkLit, new THREE.TorusGeometry(Math.min(pw, pd) * 0.36, 0.36, 6, 24).rotateX(Math.PI * 0.5).translate(hx, H + 2.60, hz), fid);
        LMK.put(matHeliMarkLit, box(fH, -2.3, 0, H + 2.56, 0.82, 0.16, 6.2), fid);
        LMK.put(matHeliMarkLit, box(fH,  2.3, 0, H + 2.56, 0.82, 0.16, 6.2), fid);
        LMK.put(matHeliMarkLit, box(fH,  0.0, 0, H + 2.56, 4.8,  0.16, 0.82), fid);
        for (const sx of [-pw * 0.46, 0, pw * 0.46]) {
          for (const sz of [-pd * 0.46, pd * 0.46]) {
            LMK.put(matHeliBeaconG, new THREE.SphereGeometry(0.40, 8, 6).translate(hx + sx, H + 2.74, hz + sz), fid);
          }
        }
        // Screened rooftop stair/MEP bulkhead flanking helipad (`SAT-SEN-03`, step_272_shot_2!)
        LMK.put(matPsCream,     box(frame(cx + 16.5, cz, 0), 0, 0, H + 2.18, 9.5, 2.8, 14.5), fid);
        LMK.put(matSencyLouver, box(frame(cx + 16.5, cz, 0), 0, 0, H + 4.96, 8.2, 0.24, 12.8), fid);
      } else {
        // Sentral Senayan I screened rooftop chiller yard, stair bulkhead & perimeter walkway (`SAT-SEN-01`)
        LMK.put(matPsCream,     box(frame(cx - 8.0, cz, 0), 0, 0, H + 2.18, 16.5, 3.1, 14.0), fid);
        LMK.put(matSencyLouver, box(frame(cx - 8.0, cz, 0), 0, 0, H + 5.26, 14.5, 0.25, 12.2), fid);
        for (let iz = -5.0; iz <= 5.0; iz += 5.0) {
          LMK.put(matSencyAcp, cyl(cx + 11.0, cz + iz, H + 2.18, 1.9, 1.85, 1.95, 12), fid);
        }
      }
      // TRUE 3D gleaming gold `SENTRAL SENAYAN I/II/III` channel letters on West, East & South crowns!
      put3DTextOnRing(LMK, edges, mat3dSenGold, titleTxt, scaleR(ring, 0.955), cx, cz, -1, 0, H - 3.6, 1.95, 0.34, fid, { maxFrac: 0.84, embed: 0.28, carrierMat: mat3dSenRail });
      put3DTextOnRing(LMK, edges, mat3dSenGold, titleTxt, scaleR(ring, 0.955), cx, cz,  1, 0, H - 3.6, 1.95, 0.34, fid, { maxFrac: 0.84, embed: 0.28, carrierMat: mat3dSenRail });
      put3DTextOnRing(LMK, edges, mat3dSenGold, titleTxt, scaleR(ring, 0.955), cx, cz,  0, 1, H - 3.6, 1.95, 0.34, fid, { maxFrac: 0.84, embed: 0.28, carrierMat: mat3dSenRail });
      void f; void o;
    });
  }

  /* =========================================================================
     SENAYAN CITY MALL (w48036723 — VERIFIED SAT-02/05 + MAY 2025 SV-04/05/10!)
     - Continuous swept curved glass/soffit east promenade canopy (`putSweptCanopyStrip`)
       + `tubeBetween` diagonal tension rods + rhythmic 3D white chevron upper frieze!
     - Sculpted 3D `SENAYAN CITY` shield emblem + `|` + brushed-gold channel letters
       (`put3DSenayanCityMark`) on East, South & North facades + 3D gold `GUCCI`!
     - Horizontally grooved warm-beige curved SE stone wing + folded-plate dark steel
       SE arcade portal (`SV-05`, ZERO fake rainbow prism fin, ZERO fake blue billboard!).
     - Sunken underground parking ramp median island (`SAT-05`, ZERO fake forecourt pavilion!).
     - REAL SATELLITE ROOFTOP (`SAT-02`): Cream elliptical oval tensile atrium dome
       + 16 radial tension ribs, East & West Cinema XXI cream halls, North blue-teal
       multi-sport court (`w1408408525`), West resort pool garden, & 30-fan SE chiller yard!
     ========================================================================= */
  addDet('w48036723', ({ fid, cx, cz, ring }) => {
    const H = 28.0;
    const inCore = safeInset(ring, 0.48) || ring;
    /* 1) Podium utama ACP perak-putih + kaca curtain-wall reses nyata 0.48 m + mullion kaca ramping pada fasad timur (1:1 Photos 2 & 3!) */
    LMK.put(matSencyAcp,   ext([ring], -0.15, 1.4), fid);
    LMK.put(matLuxShop,    ext([inCore], 1.4, 9.6), fid);
    LMK.put(matSencyTealG, ext([inCore], 9.6, H - 1.4), fid);
    const inBand = safeInset(ring, 0.24) || ring;
    for (const yB of [5.4, 9.6, 13.8, 18.0, 22.2, 26.2]) {
      LMK.put(yB < 9.0 ? matSencyDarkGrn : matSencyAcp, ext([inBand], yB, yB + (yB < 9.0 ? 0.32 : 0.34)), fid);
    }
    for (const e of edges(ring, 3.0)) {
      // Skip interior party-wall edges shared with SCTV, Panin & Residence cutouts so 0 mullions poke into tower shafts!
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const onSctvParty = mx >= -3385.0 && mx <= -3332.0 && mz >= 4879.0 && mz <= 4906.0;
      const onPaninParty = mx >= -3326.0 && mx <= -3283.0 && mz >= 4760.0 && mz <= 4781.5;
      const onResParty = mx >= -3434.0 && mx <= -3387.0 && mz >= 4768.0 && mz <= 4791.5;
      if (onSctvParty || onPaninParty || onResParty) continue;
      const isEastGlass = mx > -3302.0 && mz >= 4780.0 && mz <= 4888.0;
      const isSwDrum = mx <= -3433.0 && mz >= 4870.0;
      const isWestParking = mx <= -3403.5 && mz >= 4792.0 && mz < 4870.0;
      if (isSwDrum) {
        // Authentic SW curved cream ribbed cladding with recessed dark rectangular window bands (`SAT-SC-05`!)
        const nRib = Math.max(1, Math.round(e.l / 2.2));
        for (let k = 0; k <= nRib; k++) {
          const u = (k / nRib) * e.l;
          LMK.put(matPsCream, box(e.fr, u, -0.22, 1.4, 0.52, H - 2.2, 0.62), fid);
        }
        for (const yB of [1.4, 5.4, 9.6, 13.8, 18.0, 22.2, 26.2]) {
          LMK.put(matSencyStone, box(e.fr, e.l * 0.5, -0.18, yB, e.l + 0.15, 0.85, 0.56), fid);
        }
        continue;
      }
      if (e.l < 7.0) continue;
      const nFin = Math.max(3, Math.floor(e.l / (isEastGlass ? 3.2 : 4.0)));
      for (let k = 1; k < nFin; k++) {
        const u = (k / nFin) * e.l;
        LMK.put(isEastGlass ? w1Bronze : matSencyDarkGrn, box(e.fr, u, -0.24, 1.4, isEastGlass ? 0.16 : 0.34, 8.2, isEastGlass ? 0.24 : 0.54), fid);
        LMK.put(matSencyAcp, box(e.fr, u, isEastGlass ? -0.34 : -0.22, 9.6, isEastGlass ? 0.14 : 0.32, H - 10.6, isEastGlass ? 0.20 : 0.60), fid);
      }
      // West parking & service facade: dark horizontal ventilation louver bands + ground loading dock canopies (`SAT-SC-02`)
      if (isWestParking && e.l >= 14.0) {
        for (const yL of [10.4, 14.6, 18.8, 23.0]) {
          LMK.put(matSencyLouver, box(e.fr, e.l * 0.5, -0.34, yL, e.l - 2.4, 2.25, 0.36), fid);
        }
        // Service / loading dock canopy & concrete apron on lower West face
        LMK.put(matSencyArcade, box(e.fr, e.l * 0.5, 1.35, 4.6, Math.min(14.0, e.l * 0.65), 0.36, 2.9), fid);
        LMK.put(matAndesite,    box(e.fr, e.l * 0.5, 1.25, -0.15, Math.min(15.5, e.l * 0.72), 0.34, 2.8), fid);
      }
    }
    // Curved West elevated concrete parking ramp hugging the West podium south of Residence Tower (`SAT-SC-02`, `step_12.png`!)
    {
      const rampPts = [
        [-3436.0, 4844.0], [-3433.0, 4832.0], [-3429.0, 4820.0],
        [-3424.5, 4809.5], [-3420.5, 4801.0], [-3418.0, 4795.5],
      ];
      for (let i = 0; i < rampPts.length - 1; i++) {
        const [ax, az] = rampPts[i], [bx, bz] = rampPts[i + 1];
        const t0 = i / (rampPts.length - 1), t1 = (i + 1) / (rampPts.length - 1);
        const y0 = 0.35 + t0 * 8.2, y1 = 0.35 + t1 * 8.2;
        const pA = new THREE.Vector3(ax, y0, az), pB = new THREE.Vector3(bx, y1, bz);
        LMK.put(matSencyDeckGr, strutBetween(pA, pB, 7.2, 0.55), fid);
        LMK.put(matDprWhite,    strutBetween(new THREE.Vector3(ax - 3.3, y0 + 0.65, az), new THREE.Vector3(bx - 3.3, y1 + 0.65, bz), 0.32, 1.15), fid);
        LMK.put(matDprWhite,    strutBetween(new THREE.Vector3(ax + 3.3, y0 + 0.65, az), new THREE.Vector3(bx + 3.3, y1 + 0.65, bz), 0.32, 1.15), fid);
        if (i >= 1) {
          LMK.put(matAndesite, cyl(ax - 2.1, az, -0.15, y0 + 0.15, 0.36, 0.32, 8), fid);
          LMK.put(matAndesite, cyl(ax + 2.1, az, -0.15, y0 + 0.15, 0.36, 0.32, 8), fid);
        }
      }
      // Upper P2 parking portal entrance arch & striped yellow-black height-clearance gantry (`MAX 2.1M`) at ramp landing!
      const fRpTop = frame(-3418.0, 4795.0, -0.42);
      LMK.put(matSencyArcade, box(fRpTop, 0, 0, 8.2, 8.2, 3.6, 1.4), fid);
      LMK.put(matRoofDark,    box(fRpTop, 0, 0.25, 8.4, 6.6, 2.75, 1.15), fid);
      LMK.put(mat3dSenOrange, box(fRpTop, 0, 1.05, 11.05, 6.8, 0.38, 0.18), fid);
      // North podium entrance glass canopy facing North access road (`z = 4760.2`)
      LMK.put(matSencyArcade,   box(frame(-3347.0, 4757.8, 0), 0, 0, 5.2, 16.5, 0.36, 4.4), fid);
      LMK.put(matSencyCanopyGl, box(frame(-3347.0, 4757.8, 0), 0, 0, 5.56, 15.6, 0.10, 3.8), fid);
      for (const nxC of [-3353.5, -3340.5]) LMK.put(matSencyArcade, cyl(nxC, 4756.2, -0.15, 5.35, 0.18, 0.16, 8), fid);
    }
    const rySc = putCleanRoof(ring, H, matSencyAcp, matSencyDeckGr, fid, 1.15, 1.75, 0.0);

    /* 2) CONTINUOUS SWEPT CURVED EAST PROMENADE CANOPY + ZERO-OVERLAP COBBLE/GRANITE FORECOURT (`SAT-SC-01/03/04`, SV May 2025!) */
    // Clean single-elevation sub-driveway cobble apron (yTop=0.14m strictly below 0.302m service roads, split cleanly around sunken ramp pit z=4867..4901 — ZERO coplanar 0.140m zebra bars!)
    LMK.put(matSencyDeckGr, box(frame(-3277.5, 4825.5, 0), 0, 0, -0.08, 30.5, 0.22, 82.0), fid); // North & main drop-off forecourt (z=4784.5..4866.5)
    LMK.put(matSencyDeckGr, box(frame(-3284.5, 4885.5, 0), 0, 0, -0.08, 16.5, 0.22, 38.0), fid); // West walkway/drop-off apron beside sunken ramp (x=-3292.7..-3276.2)
    // Raised cream-stone Main Lobby promenade curb & 4-step threshold hugging building edge strictly clear of w458184110 (SV step_19!)
    LMK.put(matSencyStairGr, box(frame(-3292.6, 4834.0, 0.22), 0, 0, -0.15, 6.2, 0.58, 32.0), fid); // yTop=0.43m (+0.13m cleanly above 0.302m driveway!)
    LMK.put(matPsCream,      box(frame(-3293.8, 4834.0, 0.22), 0, 0,  0.42, 4.4, 0.22, 31.2), fid); // raised polished cream lobby terrace (yTop=0.64m)
    // Brushed stainless steel drop-off bollards & brass planters lining Main Lobby terrace edge (`step_19`!)
    for (let bz = 4818.0; bz <= 4852.0; bz += 3.2) {
      const bxB = -3289.4 - Math.sin(((bz - 4818.0) / 34.0) * Math.PI) * 3.8;
      LMK.put(matMirrorSilver, cyl(bxB, bz, 0.38, 0.88, 0.08, 0.07, 8), fid);
      LMK.put(matWarmAmber,    cyl(bxB, bz, 1.18, 0.08, 0.085, 0.085, 8), fid);
    }
    const eastCurvePts = [
      [-3283.6, 4778.0], [-3284.4, 4793.0], [-3285.0, 4804.5], [-3287.2, 4816.0],
      [-3290.2, 4827.5], [-3294.2, 4838.5], [-3298.0, 4848.5], [-3295.0, 4860.0],
      [-3292.0, 4872.5], [-3290.2, 4885.5],
    ];
    const swept = putSweptCanopyStrip(eastCurvePts, 7.6, 7.65, 0.44, matDprWhite, matSencyCanopyGl, matWarmAmber, fid);
    // Evenly spaced tall cream cylindrical promenade columns inset 4.6 m behind leading canopy edge (100% driveway-clear!)
    // + slim white diagonal tension tie-rods anchoring leading canopy lip back to upper glass facade (Photos 1 & 2!)
    for (let i = 2; i <= swept.pts.length - 2; i += 3) {
      const p = swept.pts[i], [nx, nz] = swept.norms[i];
      const colX = p.x + nx * 4.55, colZ = p.z + nz * 4.55;
      const colY0 = p.z <= 4803.0 ? 1.40 : -0.15;
      LMK.put(matPsCream, cyl(colX, colZ, colY0, 7.72 - colY0, 0.42, 0.39, 12), fid);
      LMK.put(matDprWhite, tubeBetween(
        new THREE.Vector3(p.x + nx * 0.20, 12.15, p.z + nz * 0.20),
        new THREE.Vector3(p.x + nx * 6.95, 8.02,  p.z + nz * 6.95),
        0.048, 6
      ), fid);
    }
    // Rhythmic 3D extruded white pointed lancet-arch gallery screen STRICTLY South of APL | SENAYAN CITY (`z = 4809..4846.5`, Photo 2!)
    for (let i = 1; i <= swept.pts.length - 2; i += 1) {
      const p = swept.pts[i], [nx, nz] = swept.norms[i];
      if (p.z < 4809.0 || p.z > 4846.5) continue;
      const ang = Math.atan2(nx, nz);
      const lancet = new THREE.Shape();
      lancet.moveTo(-1.15, 0.0); lancet.lineTo(1.15, 0.0); lancet.lineTo(1.15, 3.15); lancet.lineTo(-1.15, 3.15); lancet.closePath();
      const archH = new THREE.Path();
      archH.moveTo(-0.76, 0.05); archH.lineTo(-0.76, 1.85); archH.quadraticCurveTo(-0.76, 2.55, 0.0, 2.90);
      archH.quadraticCurveTo(0.76, 2.55, 0.76, 1.85); archH.lineTo(0.76, 0.05); archH.closePath();
      lancet.holes.push(archH);
      const gLa = new THREE.ExtrudeGeometry(lancet, { depth: 0.34, bevelEnabled: false, curveSegments: 6 });
      gLa.rotateY(ang);
      gLa.translate(p.x + nx * 0.14, 22.85, p.z + nz * 0.14);
      LMK.put(matDprWhite, gLa, fid);
    }

    /* Flagship GUCCI pale-cream vertically fluted limestone bay + dark bronze 3D `GUCCI` + twin conical cypress topiaries (1:1 Photo 2!) */
    {
      // Mounted flush on OSM edge [13]: [-3294,4838] -> [-3298.5,4848.5], midpoint (-3296.25, 4843.25), outward normal (+0.919, +0.394)!
      const fGuc = frame(-3296.25, 4843.25, Math.atan2(10.5, -4.5));
      LMK.put(matPsCream, box(fGuc, 0, -0.60, -0.15, 12.0, 7.65, 1.38), fid);
      // Vertical pale limestone fluting ribs across the full Gucci bay
      for (let du = -5.7; du <= 5.7; du += 0.60) {
        LMK.put(matSencyStone, box(fGuc, du, -1.28, 0.0, 0.16, 7.45, 0.16), fid);
      }
      // Deep recessed dark-glazed luxury display vitrines + dark bronze frames
      for (const duV of [-3.35, 3.35]) {
        LMK.put(w1Bronze,   box(fGuc, duV, -1.30, 0.15, 3.65, 4.15, 0.24), fid);
        LMK.put(matLuxShop, box(fGuc, duV, -1.22, 0.28, 3.30, 3.85, 0.26), fid);
      }
      // Central entrance portal
      LMK.put(w1Bronze,   box(fGuc, 0.0, -1.30, 0.0, 2.45, 4.35, 0.24), fid);
      LMK.put(matLuxShop, box(fGuc, 0.0, -1.20, 0.0, 2.10, 4.10, 0.26), fid);
      // Dark bronze 3D `GUCCI` channel letters mounted proud on upper pale fluted limestone band (Photo 2!)
      const [gx, gz] = fGuc.P(0, -1.36);
      put3DText(LMK, w1Bronze, 'GUCCI', gx, 5.40, gz, 0.919, 0.394, 0.94, 0.20, fid, 0.36, 0.20);
      // Twin conical trimmed dark-green cypress topiaries flanking the GUCCI boutique on the promenade (Photo 2!)
      for (const duC of [-5.55, 5.55]) {
        const [cxT, czT] = fGuc.P(duC, -2.35);
        LMK.put(matSencyDarkGrn, box(frame(cxT, czT, 0), 0, 0, -0.05, 1.05, 0.72, 1.05), fid);
        LMK.put(matHedgeDark,    cyl(cxT, czT, 0.65, 3.65, 0.80, 0.12, 12), fid);
      }
    }

    /* 3) REAL DOUBLE-HEIGHT SQUARE GLAZED `MONSIEUR SPOON` CORNER CAFE PAVILION UNDER PANIN TOWER (1:1 Photo 1 — ZERO fake cylinder!) */
    {
      // Raised light-grey granite terrace deck serving Monsieur Spoon & Panin corner (`x = -3284.5..-3269.5, z = 4774..4803.5, y = 1.45 m`)
      LMK.put(matSencyStairGr, box(frame(-3277.0, 4788.8, 0), 0, 0, -0.15, 15.2, 1.60, 29.8), fid);
      LMK.put(matSencyDarkGrn, box(frame(-3269.3, 4788.8, 0), 0, 0, -0.15, 0.42, 1.66, 30.0), fid);

      // Double-height square glazed corner pavilion (`x = -3283.8..-3276.6, z = 4781.2..4796.2, y = 1.45..7.55 m`, Photo 1!)
      const fMs = frame(-3280.2, 4788.7, 0);
      LMK.put(matLuxShop,     box(fMs, -0.25, 0, 1.45, 6.6, 6.05, 14.2), fid);
      LMK.put(matPaninGreenG, box(fMs,  0.00, 0, 1.45, 7.1, 6.10, 14.8), fid);
      LMK.put(matWarmAmber,   box(fMs,  0.00, 0, 7.18, 6.2, 0.22, 13.4), fid);
      // Slim dark-bronze double-height vertical mullions & horizontal transom bars on East & North pavilion glass walls
      for (let dz = -7.2; dz <= 7.25; dz += 2.4) {
        LMK.put(w1Bronze, box(fMs, 3.56, dz, 1.45, 0.14, 6.10, 0.14), fid);
      }
      for (const yTr of [4.25, 6.15, 7.45]) {
        LMK.put(w1Bronze, box(fMs, 3.56, 0, yTr, 0.16, 0.14, 14.9), fid);
        LMK.put(w1Bronze, box(fMs, 0, -7.42, yTr, 7.2, 0.14, 0.16), fid);
      }
      // Subtle low cantilevered glass cafe awning over Monsieur Spoon outdoor patio (`y = 4.25 m`, Photo 1!)
      LMK.put(matPsCream,       box(fMs, 4.95, 0, 4.25, 2.75, 0.22, 13.8), fid);
      LMK.put(matSencyCanopyGl, box(fMs, 4.95, 0, 4.46, 2.55, 0.08, 13.4), fid);
      for (const dzP of [-6.4, -2.1, 2.1, 6.4]) {
        LMK.put(w1Bronze, cyl(-3274.2, 4788.7 + dzP, 1.42, 2.86, 0.08, 0.08, 8), fid);
      }
      // Subtle brushed-gold 3D `MONSIEUR SPOON` letters on glass transom + outdoor café tables & cream parasols (`Photos 6 & 7`!)
      put3DText(LMK, mat3dSenGold, 'MONSIEUR SPOON', -3276.55, 5.25, 4788.7, 1, 0, 0.34, 0.07, fid, 0.14, 0.10);
      for (const dzT of [-5.2, -1.8, 1.8, 5.2]) {
        LMK.put(woodLM,       cyl(-3273.6, 4788.7 + dzT, 1.45, 0.74, 0.56, 0.56, 10), fid);
        LMK.put(matWarmAmber, new THREE.SphereGeometry(0.14, 6, 5).translate(-3273.6, 2.26, 4788.7 + dzT), fid);
        for (const aC of [0, Math.PI]) {
          LMK.put(w1Bronze, box(frame(-3273.6 + Math.cos(aC) * 0.82, 4788.7 + dzT + Math.sin(aC) * 0.82, aC), 0, 0, 1.45, 0.42, 0.46, 0.42), fid);
        }
      }

      /* 3B) CURVED SPIDER-GLAZED `CRYSTAL LAGOON` CORNER ROTUNDA PAVILION (Tucked strictly clear of w458184110 driveway!)
             + ELECTRIC COBALT-BLUE VERTICAL CORNER ATRIUM SHAFT & CURVED CREAM SLIT-WINDOW WING (`Photo 8`!)
             + GOLDEN-AMBER BACKLIT CURVED ATRIUM NIGHT GLOW & PROMENADE OUTDOOR CAFES! */
      {
        // A) Curved Spider-Glazed Cylindrical Dining Rotunda Pavilion tucked cleanly on building shoulder (`-3291.4, 4867.0, r=4.15m` -> +1.0m clear of w458184110!)
        const [crX, crZ] = [-3291.4, 4867.0];
        LMK.put(matSencyDarkGrn,   cyl(crX, crZ, -0.15, 0.56, 4.30, 4.30, 24), fid);
        LMK.put(matPsSkylightGlow, cyl(crX, crZ,  0.40, 9.55, 3.72, 3.92, 24), fid);
        LMK.put(matSencyCanopyGl,  cyl(crX, crZ,  0.40, 9.75, 4.02, 4.20, 24), fid);
        for (const yRing of [0.42, 3.6, 6.8, 9.95]) {
          LMK.put(matMirrorSilver, new THREE.TorusGeometry(4.18, 0.13, 6, 24).rotateX(Math.PI * 0.5).translate(crX, yRing, crZ), fid);
        }
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * Math.PI * 2;
          LMK.put(matMirrorSilver, cyl(crX + Math.cos(a) * 4.16, crZ + Math.sin(a) * 4.16, 0.38, 9.65, 0.075, 0.075, 6), fid);
        }
        LMK.put(matSencyAcp, cyl(crX, crZ, 10.10, 0.46, 4.36, 4.22, 24), fid);
        // Red entrance portal frame + sculpted tiered topiaries tucked cleanly against pavilion (zero driveway overlap!)
        LMK.put(mat3dSenRed, box(frame(crX + 3.95, crZ - 1.2, 0.25), 0, 0, 0.40, 0.65, 3.35, 2.05), fid);
        for (const [tx, tz] of [[crX + 3.85, crZ + 3.2], [crX + 3.95, crZ - 3.8]]) {
          LMK.put(matSencyDarkGrn, box(frame(tx, tz, 0), 0, 0, 0.34, 0.92, 0.52, 0.92), fid);
          LMK.put(matHedgeDark,    cyl(tx, tz, 0.84, 2.15, 0.72, 0.14, 10), fid);
        }
        // Outdoor bistro tables & glowing warm café parasols strictly on elevated promenade west of w458184110 (`x=-3293..-3288.5`)
        for (const [cxF, czF] of [[-3292.6, 4852.0], [-3291.6, 4857.5], [-3289.2, 4875.5], [-3288.4, 4881.5]]) {
          LMK.put(matSencyStairGr, cyl(cxF, czF, -0.15, 0.54, 1.95, 1.95, 12), fid);
          LMK.put(woodLM,          cyl(cxF, czF,  0.38, 0.74, 0.58, 0.58, 10), fid);
          LMK.put(matDprWhite,     cyl(cxF, czF,  2.95, 0.42, 1.55, 0.14, 8), fid);
          LMK.put(matGbkSteel,     cyl(cxF, czF,  0.38, 2.65, 0.05, 0.04, 6), fid);
          LMK.put(matWarmAmber,    new THREE.SphereGeometry(0.16, 6, 5).translate(cxF, 2.82, czF), fid);
        }

        // Sleek horizontal warm golden-amber atrium floor-edge soffit strips tucked behind curved East mullions (`Photo 8`, ZERO solid flat billboard!)
        for (const [gxA, gzA, aYaw] of [[-3287.2, 4812.0, 0.20], [-3290.2, 4824.0, 0.24], [-3293.6, 4836.0, 0.26], [-3296.8, 4847.5, 0.20]]) {
          for (const yFl of [13.55, 17.75, 21.95]) {
            LMK.put(matWarmAmber, box(frame(gxA, gzA, aYaw), 0, 0, yFl, 0.18, 0.24, 10.4), fid);
          }
        }
      }

      // REAL EAST FORECOURT ENVIRONMENTAL CONTEXT (1:1 MAY 2025 SV step_21_shot_2/3/4 — ZERO Z-FIGHTING, ROAD-CLEAR >= +1.66..+15.7 m!)
      // A) Grand 8-step dark-grey granite pedestrian staircase (`x = -3269.5..-3260.4, z = 4782.0..4794.0`)
      //    Cleanly clears 0.246m sidewalk & 0.302m service lane (landing at y=0.50m, ZERO overlapping treads, ZERO coplanar sides/nosings!)
      const scShrubs = (window.__EXTRA_SHRUBS = window.__EXTRA_SHRUBS || []);
      const scTrees  = (ctx.state.EXTRA_TREES = ctx.state.EXTRA_TREES || []);
      // Lower granite sidewalk landing apron cleanly ABOVE Jl. Asia Afrika sidewalk (yTop=0.52m, matching step_21_shot_2!)
      LMK.put(matSencyStairGr, box(frame(-3259.6, 4788.0, 0), 0, 0, -0.15, 3.0, 0.67, 13.4), fid);
      LMK.put(matSencyDarkGrn, box(frame(-3258.0, 4788.0, 0), 0, 0, -0.15, 0.32, 0.69, 13.5), fid);
      const nSteps = 8;
      const stepPitch = 1.04;
      for (let s = 0; s < nSteps; s++) {
        const sx = -3261.6 - s * stepPitch;
        const sh = 0.64 + s * 0.118;
        // Exact non-overlapping tread width (stepPitch - 0.02) & stepped riser height -> ZERO coplanar side or tread z-fighting!
        LMK.put(matSencyStairGr, box(frame(sx, 4788.0, 0), 0, 0, -0.15, stepPitch - 0.015, sh + 0.15, 11.4), fid);
        // Tactile anti-slip granite nosing proud by +0.014 m (NEVER coplanar with tread top `sh`!)
        LMK.put(matSencyDarkGrn, box(frame(sx + stepPitch * 0.44, 4788.0, 0), 0, 0, sh + 0.002, 0.07, 0.016, 11.34), fid);
      }
      // Solid stepped dark-grey granite cheek walls framing North & South edges of staircase (`z = 4781.9` & `4794.1`, step_21_shot_2!)
      for (const czW of [4781.9, 4794.1]) {
        LMK.put(matSencyDarkGrn, box(frame(-3265.4, czW, 0), 0, 0, -0.15, 9.2, 1.78, 0.56), fid);
        LMK.put(matSencyStairGr, box(frame(-3265.4, czW, 0), 0, 0,  1.63, 9.3, 0.08, 0.62), fid);
      }
      // 3 brushed-stainless-steel tubular double handrails (north, center, south) + vertical stanchions (step_21_shot_2!)
      for (const hz of [4782.55, 4788.0, 4793.45]) {
        LMK.put(matMirrorSilver, tubeBetween(new THREE.Vector3(-3261.1, 1.54, hz), new THREE.Vector3(-3269.3, 2.52, hz), 0.042, 8), fid);
        LMK.put(matMirrorSilver, tubeBetween(new THREE.Vector3(-3261.1, 1.24, hz), new THREE.Vector3(-3269.3, 2.22, hz), 0.028, 6), fid);
        for (const [px, py] of [[-3261.2, 0.62], [-3265.2, 1.10], [-3269.2, 1.56]]) {
          LMK.put(matMirrorSilver, cyl(px, hz, py - 0.05, 1.00, 0.036, 0.036, 8), fid);
        }
      }

      // B) 2-Tiered Dark-Grey Granite Retaining Planter Terraces flanking staircase (North z=4768..4781.5 & South z=4794.5..4803.2, 1:1 step_21_shot_2!)
      //    Rich emerald foliage bed + lush overflowing broad-leaf Heliconia, dense clipped emerald hedge, crimson Canna blooms & terrace topiaries!
      for (const [z0, z1] of [[4768.2, 4781.5], [4794.5, 4803.2]]) {
        const zMid = (z0 + z1) * 0.5, zLen = z1 - z0;
        // Raised dark-granite curb apron meeting Jl. Asia Afrika sidewalk cleanly (`yTop=0.54m`)
        LMK.put(matSencyStairGr, box(frame(-3259.8, zMid, 0), 0, 0, -0.15, 3.4, 0.69, zLen), fid);
        // Lower dark-granite planter wall (`x = -3267.5..-3261.8, yTop = 0.96 m`) + crisp stone coping + lush green moss/foliage sub-bed (zero bare concrete gaps!)
        LMK.put(matSencyDarkGrn, box(frame(-3264.6, zMid, 0), 0, 0, -0.15, 5.6, 1.11, zLen), fid);
        LMK.put(matSencyStairGr, box(frame(-3261.8, zMid, 0), 0, 0,  0.94, 0.30, 0.08, zLen + 0.1), fid);
        LMK.put(matHedgeGrn,     box(frame(-3264.8, zMid, 0), 0, 0,  0.92, 4.9, 0.24, zLen - 0.5), fid);
        // Upper dark-granite planter tier (`x = -3274.2..-3268.0, yTop = 1.62 m`) + lush emerald hedge bed + glass balustrade (`step_21_shot_2`!)
        LMK.put(matSencyDarkGrn,  box(frame(-3271.0, zMid, 0), 0, 0, 0.45, 5.8, 1.17, zLen), fid);
        LMK.put(matHedgeGrn,      box(frame(-3270.8, zMid, 0), 0, 0, 1.58, 4.6, 0.24, zLen - 0.6), fid);
        LMK.put(matSencyCanopyGl, box(frame(-3268.2, zMid, 0), 0, 0, 1.62, 0.08, 1.05, zLen - 0.4), fid);
        LMK.put(matMirrorSilver,  box(frame(-3268.2, zMid, 0), 0, 0, 2.66, 0.12, 0.07, zLen - 0.2), fid);
        // Overflowing multi-strata tropical planting: bright Heliconia + plush dense clipped emerald hedge + golden/crimson blooms + sculpted topiaries!
        let pIdx = 0;
        for (let zs = z0 + 0.7; zs <= z1 - 0.6; zs += 1.25) {
          const skipPylon = Math.abs(zs - 4774.5) < 1.25 || Math.abs(zs - 4798.5) < 1.25;
          if (!skipPylon) {
            scShrubs.push([-3263.0, 1.04, zs, (pIdx * 0.7) % 6.28, 2.25, 1.08, 2.35, 0.24, 0.62, 0.20, 'shrubPalm']);
            if (pIdx % 3 === 1) scShrubs.push([-3262.4, 1.12, zs + 0.25, pIdx, 1.15, 0.68, 1.15, 0.94, 0.36, 0.18, 'shrubBloom']);
          }
          scShrubs.push([-3266.0, 1.06, zs, 0.2, 2.65, 1.32, 2.45, 0.20, 0.56, 0.20, 'shrub']);
          scShrubs.push([-3270.4, 1.72, zs, 0.4, 2.45, 1.18, 2.35, 0.22, 0.58, 0.19, 'shrub']);
          if (pIdx % 2 === 0) {
            LMK.put(matSencyStairGr, cyl(-3272.6, zs, 1.60, 0.56, 0.48, 0.42, 10), fid);
            scShrubs.push([-3272.6, 2.12, zs, pIdx * 1.1, 1.45, 1.65, 1.45, 0.18, 0.50, 0.18, 'shrub']);
          }
          pIdx++;
        }
      }
      // Sculpted Arrival Pocket Garden right south-east of Grand Staircase (`-3256.8, 4814.0`, mathematically verified 6.21m road-clear center!)
      {
        const fTri = frame(-3256.8, 4814.0, -0.45);
        LMK.put(matSencyDarkGrn, box(fTri, 0, 0, -0.15, 6.2, 0.65, 3.6), fid);
        LMK.put(matHedgeGrn,     box(fTri, 0, 0,  0.46, 5.4, 0.16, 2.9), fid);
        for (let du = -2.0, ti = 0; du <= 2.1; du += 1.0, ti++) {
          const [tx, tz] = fTri.P(du, 0);
          scShrubs.push([tx, 0.58, tz, -0.45 + ti * 0.4, 2.1, 1.02, 2.0, 0.22, 0.60, 0.20, ti % 2 === 0 ? 'shrubPalm' : 'shrub']);
          if (ti % 2 === 1) scShrubs.push([tx, 0.72, tz, ti, 1.15, 0.64, 1.15, 0.92, 0.42, 0.24, 'shrubBloom']);
        }
        scTrees.push([-3256.8, 4814.0, 3, 0.76, 0.45, 2, 0.52]); // graceful arrival Fan Palm centered strictly 6.2m clear of all roads!
      }

      // C) Live-Synced Pedestrian Pelican Traffic Signal Gantry + Circular Red/White `No Stopping` Sign (`-3259.4, 4782.5`, roadClr = +2.65 m, Photo 1 right!)
      {
        const [gx, gz] = [-3259.4, 4782.5];
        if (!ctx.apillRegistry || !ctx.apillRegistry.attachLandmarkApill(gx, gz, Math.PI, { armLen: 3.85 })) {
          LMK.put(matSencyDarkGrn, cyl(gx, gz, -0.15, 0.45, 0.24, 0.20, 8), fid);
          LMK.put(matGbkMetal,     cyl(gx, gz,  0.28, 6.25, 0.12, 0.09, 8), fid);
          LMK.put(matGbkMetal, tubeBetween(new THREE.Vector3(gx, 5.25, gz), new THREE.Vector3(gx + 3.85, 6.05, gz), 0.068, 8), fid);
          LMK.put(matGbkMetal, tubeBetween(new THREE.Vector3(gx, 6.45, gz), new THREE.Vector3(gx + 3.65, 6.02, gz), 0.022, 6), fid);
          LMK.put(matRoofDark, box(frame(gx + 2.45, gz, 0), 0, 0, 5.55, 1.35, 0.42, 0.36), fid);
          LMK.put(matRoofDark, box(frame(gx, gz, 0), 0, 0, 2.55, 0.56, 0.92, 0.36), fid);
        }
        // Circular red/white `No Stopping (S)` traffic sign just North of staircase (`-3259.2, 4777.8`, Photo 1 far right!)
        LMK.put(matGbkMetal,   cyl(-3259.2, 4777.8, -0.15, 2.85, 0.045, 0.045, 6), fid);
        LMK.put(mat3dSenRed,   new THREE.CylinderGeometry(0.38, 0.38, 0.06, 16).rotateX(Math.PI * 0.5).translate(-3259.2, 2.72, 4777.8), fid);
        LMK.put(matWhiteClean, new THREE.CylinderGeometry(0.28, 0.28, 0.075, 16).rotateX(Math.PI * 0.5).translate(-3259.2, 2.72, 4777.8), fid);
      }

      // D) Twin Tall Royal-Blue `PANIN BANK` Pylons with Signature Orange Swoosh Wave (Photo 2 right, roadClr = +6.75 m & +4.91 m!)
      for (const [px, pz] of [[-3263.5, 4774.5], [-3263.5, 4798.5]]) {
        const fPanP = frame(px, pz, 0);
        LMK.put(matSencyDarkGrn, box(fPanP, 0, 0, -0.15, 0.85, 1.35, 2.25), fid);
        LMK.put(mat3dSenBlue,    box(fPanP, 0, 0,  1.20, 0.54, 7.60, 2.02), fid);
        LMK.put(matMirrorSilver, box(fPanP, 0, -1.04, 1.15, 0.60, 7.70, 0.12), fid);
        LMK.put(matMirrorSilver, box(fPanP, 0,  1.04, 1.15, 0.60, 7.70, 0.12), fid);
        LMK.put(matMirrorSilver, box(fPanP, 0,  0.00, 8.80, 0.62, 0.16, 2.20), fid);
        // Sculpted orange swoosh wave accent across upper third of Panin pylon (Photo 2!)
        LMK.put(mat3dSenOrange,  box(fPanP, 0.29, -0.25, 6.25, 0.08, 0.52, 1.45), fid);
        LMK.put(mat3dSenOrange,  box(fPanP, -0.29, -0.25, 6.25, 0.08, 0.52, 1.45), fid);
      }

      // E) 3 Tall Sculpted Mirror-Silver & Champagne-Gold-Band Architectural Display Pylons (`STAR DRIVE` style, Photos 1 & 2!)
      for (const [mx, mz, yaw] of [[-3261.2, 4778.0, 0.12], [-3260.5, 4834.0, 0.18], [-3260.5, 4856.0, 0.08]]) {
        const fMir = frame(mx, mz, yaw);
        LMK.put(matSencyDarkGrn, box(fMir, 0, 0, -0.15, 0.86, 1.45, 2.05), fid);
        LMK.put(matMirrorSilver, box(fMir, 0, 0,  1.30, 0.56, 7.25, 1.88), fid);
        LMK.put(matSencyLedDark, box(fMir, 0.26, 0, 2.15, 0.10, 5.55, 1.42), fid);
        LMK.put(matSencyLedDark, box(fMir, -0.26, 0, 2.15, 0.10, 5.55, 1.42), fid);
        // Signature vertical champagne-gold architectural accent spine slicing through the mirror frame (Photos 1 & 2!)
        LMK.put(mat3dSenGold,    box(fMir, 0.0, 0.0, 1.25, 0.64, 7.38, 0.26), fid);
      }

      // F) Sloped White-Steel & Tempered-Glass Escalator/Ramp Canopy (`-3276.0, 4808.0`, roadClr = +7.46 m, Photo 2 right of lobby!)
      {
        const ex = -3276.0;
        for (const ez of [4805.0, 4807.5, 4810.0, 4812.5]) {
          const t = (ez - 4805.0) / 7.5;
          const yTop = 3.55 - t * 1.45;
          LMK.put(matDprWhite, strutBetween(new THREE.Vector3(ex - 1.55, -0.15, ez), new THREE.Vector3(ex - 1.55, yTop, ez), 0.12, 0.12), fid);
          LMK.put(matDprWhite, strutBetween(new THREE.Vector3(ex + 1.55, -0.15, ez), new THREE.Vector3(ex + 1.55, yTop, ez), 0.12, 0.12), fid);
          LMK.put(matDprWhite, strutBetween(new THREE.Vector3(ex - 1.65, yTop, ez), new THREE.Vector3(ex + 1.65, yTop, ez), 0.12, 0.14), fid);
        }
        LMK.put(matDprWhite, strutBetween(new THREE.Vector3(ex - 1.65, 3.58, 4804.6), new THREE.Vector3(ex - 1.65, 2.02, 4812.9), 0.12, 0.14), fid);
        LMK.put(matDprWhite, strutBetween(new THREE.Vector3(ex + 1.65, 3.58, 4804.6), new THREE.Vector3(ex + 1.65, 2.02, 4812.9), 0.12, 0.14), fid);
        const gEsc = new THREE.BoxGeometry(3.35, 0.08, 8.6);
        gEsc.rotateX(0.19);
        gEsc.translate(ex, 2.86, 4808.75);
        LMK.put(matSencyCanopyGl, (gEsc.index ? gEsc.toNonIndexed() : gEsc), fid);
      }

      // G) Curved Dark-Charcoal & Brushed-Silver `SENAYAN CITY` Main-Lobby Entry Totem + Continuous Lush Curved Forecourt Islands (1:1 Photo 2!)
      {
        const fLob = frame(-3276.5, 4836.0, 0.14);
        LMK.put(matSencyDarkGrn, box(fLob, 0, 0, -0.15, 0.92, 0.65, 2.35), fid);
        LMK.put(matSencyArcade,  box(fLob, -0.05, 0, 0.45, 0.62, 6.85, 1.98), fid);
        // Sculpted curved brushed-silver metallic front & rear shields wrapping up to y = 5.3 m (Photo 2!)
        LMK.put(matMirrorSilver, box(fLob,  0.26, 0, 0.45, 0.16, 4.85, 1.86), fid);
        LMK.put(matMirrorSilver, box(fLob, -0.34, 0, 0.45, 0.16, 4.85, 1.86), fid);
        LMK.put(mat3dSenGold,    box(fLob,  0.00, 0, 5.28, 0.72, 0.10, 2.02), fid);
        LMK.put(mat3dSenSilver,  box(fLob,  0.28, 0, 6.05, 0.08, 0.62, 1.15), fid);

        // Continuous curved lush Heliconia + multi-strata tropical hedge + twin conical topiary forecourt island (`x = -3275.5, z = 4832..4862`, 1:1 SV step_21_shot_3!)
        // Raised granite curb sits cleanly at y=0.52m (+0.22m proudly ABOVE 0.302m cobble driveway!) with organic foliage massing (ZERO flat olive Lego bars!)
        const fIslPts = [];
        for (let i = 0; i <= 12; i++) {
          const t = i / 12;
          const iz = 4832.5 + t * 29.5;
          const ix = -3276.0 + Math.sin(t * Math.PI) * 1.15;
          fIslPts.push([ix, iz]);
        }
        const mkStripRing = (pts, halfW) => {
          const L = [], R = [];
          for (let i = 0; i < pts.length; i++) {
            const p = pts[i], p0 = pts[Math.max(0, i - 1)], p1 = pts[Math.min(pts.length - 1, i + 1)];
            const dx = p1[0] - p0[0], dz = p1[1] - p0[1], len = Math.hypot(dx, dz) || 1;
            const nx = dz / len, nz = -dx / len;
            L.push([p[0] - nx * halfW, p[1] - nz * halfW]);
            R.push([p[0] + nx * halfW, p[1] + nz * halfW]);
          }
          const ring = [...L, ...R.reverse()];
          let area2 = 0;
          for (let i = 0; i < ring.length; i++) {
            const a = ring[i], b = ring[(i + 1) % ring.length];
            area2 += a[0] * (-b[1]) - b[0] * (-a[1]);
          }
          return area2 < 0 ? ring.reverse() : ring;
        };
        LMK.put(matSencyDarkGrn, ext([mkStripRing(fIslPts, 1.75)], -0.15, 0.50), fid);
        LMK.put(matHedgeGrn,     ext([mkStripRing(fIslPts, 1.48)],  0.48, 0.62), fid); // lush emerald turf/groundcover fill inside dark granite curb!
        for (let i = 0; i < fIslPts.length - 1; i++) {
          const [ax, az] = fIslPts[i], [bx, bz] = fIslPts[i + 1];
          const mx = (ax + bx) * 0.5, mz = (az + bz) * 0.5;
          const ang = Math.atan2(bz - az, bx - ax), segL = Math.hypot(bx - ax, bz - az);
          const fSeg = frame(mx, mz, ang);
          const isBlk = (i % 2) === 0;
          LMK.put(isBlk ? matKanstinBlkS : matWhiteClean, box(fSeg, 0, -1.82, 0.14, segL + 0.04, 0.38, 0.22), fid);
          LMK.put(isBlk ? matKanstinBlkS : matWhiteClean, box(fSeg, 0,  1.82, 0.14, segL + 0.04, 0.38, 0.22), fid);
          if (i >= 2) {
            // Overflowing lush 3-layer tropical foliage: bright emerald mid-hedge + broad-leaf Heliconia + chartreuse & crimson Canna blooms!
            scShrubs.push([mx,        0.60, mz, ang,       2.75, 1.28, 3.15, 0.22, 0.58, 0.20, 'shrub']);
            scShrubs.push([mx + 0.72, 0.58, mz, ang + 0.4, 2.05, 0.95, 2.45, 0.28, 0.66, 0.20, 'shrubPalm']);
            scShrubs.push([mx - 0.72, 0.58, mz, ang - 0.4, 2.05, 0.92, 2.45, 0.42, 0.68, 0.20, 'shrub']);
            if (i % 2 === 0) {
              scShrubs.push([mx + 0.52, 0.74, mz + 0.35, ang, 1.15, 0.68, 1.15, 0.94, 0.36, 0.18, 'shrubBloom']);
              LMK.put(matWarmAmber, cyl(mx - 0.95, mz, 0.56, 0.18, 0.16, 0.16, 8), fid);
            }
          }
        }
        // Signature twin tall conical trimmed dark-green Ficus/Cypress topiaries + compact Fan Palm on main drop-off island (1:1 SV step_21_shot_3!)
        for (const [tx, tz, th] of [[-3275.0, 4844.5, 3.5], [-3275.4, 4851.5, 3.3]]) {
          LMK.put(matSencyStairGr, cyl(tx, tz, 0.54, 0.36, 0.62, 0.54, 10), fid);
          scShrubs.push([tx, 0.88, tz, 0.2, 1.75, th * 0.48, 1.75, 0.16, 0.48, 0.17, 'shrub']);
          scShrubs.push([tx, 1.85, tz, 1.1, 1.32, th * 0.44, 1.32, 0.19, 0.54, 0.18, 'shrub']);
          scShrubs.push([tx, 2.70, tz, 2.0, 0.88, th * 0.34, 0.88, 0.22, 0.58, 0.19, 'shrub']);
        }
        scTrees.push([-3275.8, 4858.5, 3, 0.68, 0.45, 2, 0.56]); // compact Bismarckia/Serdang fan palm at south tail of island!

        // Continuous outer Jl. Asia Afrika sidewalk lush Heliconia + clipped hedge + Fan Palm planter island (`x = -3261.2, z = 4829..4858`, 1:1 SV step_21_shot_3/4!)
        const outPts = [];
        for (let i = 0; i <= 10; i++) outPts.push([-3261.2, 4829.2 + i * 2.85]);
        LMK.put(matSencyDarkGrn, ext([mkStripRing(outPts, 1.50)], -0.15, 0.54), fid);
        LMK.put(matHedgeGrn,     ext([mkStripRing(outPts, 1.24)],  0.52, 0.64), fid); // lush green bed fill inside curb!
        for (let i = 0; i < outPts.length - 1; i++) {
          const iz = (outPts[i][1] + outPts[i + 1][1]) * 0.5;
          const isBlk = (i % 2) === 0;
          LMK.put(isBlk ? matKanstinBlkS : matWhiteClean, box(frame(-3262.75, iz, 0), 0, 0, 0.16, 0.22, 0.40, 2.86), fid);
          LMK.put(isBlk ? matKanstinBlkS : matWhiteClean, box(frame(-3259.65, iz, 0), 0, 0, 0.16, 0.22, 0.40, 2.86), fid);
          const nearPylon = Math.abs(iz - 4834.0) < 1.3 || Math.abs(iz - 4856.0) < 1.3;
          if (!nearPylon) {
            scShrubs.push([-3260.5, 0.62, iz, i * 0.5, 2.15, 1.02, 2.85, 0.24, 0.62, 0.20, 'shrubPalm']);
            scShrubs.push([-3261.6, 0.62, iz, 0.2,     2.10, 1.24, 3.05, 0.20, 0.54, 0.18, 'shrub']);
            if (i % 2 === 1) scShrubs.push([-3260.4, 0.74, iz, i, 1.10, 0.64, 1.15, 0.94, 0.36, 0.18, 'shrubBloom']);
          }
          if (i === 3 || i === 7) {
            scTrees.push([-3261.2, iz, 3, 0.66, 0.45, 2, 0.58]); // compact Fan/Serdang palms matching SV step_21_shot_4!
          }
        }
      }
    }

    /* 4) SE SWEEPING CURVED CANTILEVERED LIMESTONE WING + ELECTRIC COBALT-BLUE SW CORNER ATRIUM + OPEN COLONNADE + FOLDED SE CANOPY
          (1:1 VERIFIED Alex Photo 5 night view + SAT-05 + May 2025 SV — ZERO detached domino flat boxes!) */
    {
      // A) True 14-segment smooth convex curved cantilevered cream limestone wing (`y = 7.6..28.5 m`)
      //    Sweeps seamlessly from the East curved glass atrium (`-3292.0, 4871.5`) outward toward Jl. Asia Afrika
      //    (`-3288.4, 4883.0`) and curves tightly into its crisp SW architectural corner (`-3292.6, 4895.6`)!
      const nArc = 14;
      const outerArc = [];
      const innerArc = [];
      const p0 = [-3291.8, 4871.5], p1 = [-3286.6, 4882.2], p2 = [-3288.2, 4891.5], p3 = [-3292.8, 4895.8];
      for (let i = 0; i <= nArc; i++) {
        const t = i / nArc, mt = 1 - t;
        const ox = mt * mt * mt * p0[0] + 3 * mt * mt * t * p1[0] + 3 * mt * t * t * p2[0] + t * t * t * p3[0];
        const oz = mt * mt * mt * p0[1] + 3 * mt * mt * t * p1[1] + 3 * mt * t * t * p2[1] + t * t * t * p3[1];
        outerArc.push([ox, oz]);
      }
      // Smooth back-wall tie-in returning cleanly into w48036723 massing (watertight CCW ring!)
      const backPts = [[-3298.8, 4894.5], [-3301.5, 4888.0], [-3298.5, 4878.5], [-3296.5, 4871.5]];
      const wingPoly = [...outerArc, ...backPts];
      let wArea = 0;
      for (let i = 0; i < wingPoly.length; i++) {
        const a = wingPoly[i], b = wingPoly[(i + 1) % wingPoly.length];
        wArea += a[0] * (-b[1]) - b[0] * (-a[1]);
      }
      if (wArea < 0) wingPoly.reverse();
      // Main curved cantilevered cream limestone mass (`y = 7.6..28.5 m`) + crisp dark coping & roof gravel well!
      LMK.put(matPsCream,      ext([wingPoly], 7.6, 28.5), fid);
      LMK.put(matSencyDarkGrn, ext([wingPoly], 28.48, 28.86), fid);
      const wingIn = safeInset(wingPoly, 0.85);
      if (wingIn) LMK.put(matSencyDeckGr, ext([wingIn], 28.52, 28.72), fid);
      // Warm overhanging colonnade soffit ceiling + warm linear cove light strip underneath the cantilevered curve!
      LMK.put(matSencyStone,   ext([wingPoly], 7.36, 7.62), fid);
      for (let i = 0; i < outerArc.length - 1; i++) {
        const [ax, az] = outerArc[i], [bx, bz] = outerArc[i + 1];
        const mx = (ax + bx) * 0.5, mz = (az + bz) * 0.5;
        const segL = Math.hypot(bx - ax, bz - az);
        const ang = Math.atan2(bz - az, bx - ax);
        const nx = (bz - az) / (segL || 1), nz = -(bx - ax) / (segL || 1);
        const fSeg = frame(mx, mz, ang);
        // Crisp horizontal ashlar limestone grooves sweeping continuously around the curve (Alex Photo 5!)
        for (let yG = 9.0; yG <= 27.2; yG += 1.55) {
          LMK.put(matSencyDarkGrn, box(fSeg, 0, -0.06, yG, segL + 0.04, 0.11, 0.14), fid);
        }
        // Subtle vertical ashlar panel seam every 2 segments
        if (i % 2 === 1) {
          LMK.put(matSencyStone, box(fSeg, 0, -0.05, 7.8, 0.10, 20.6, 0.12), fid);
        }
        // Warm recessed colonnade ceiling downlight band along belly
        LMK.put(matWarmAmber, box(frame(mx - nx * 1.15, mz - nz * 1.15, ang), 0, 0, 7.28, segL * 0.82, 0.10, 0.26), fid);
        innerArc.push([mx - nx * 2.8, mz - nz * 2.8]);
      }
      // Authentic asymmetric narrow vertical recessed dark-glass slit windows staggered along the curved limestone shell (1:1 Alex Photo 5!)
      const slitSpecs = [
        [3,  9.2, 17.8, 0.62],  // signature tall dark vertical slit (left-of-center in Photo 5!)
        [5, 16.4,  6.2, 0.48],  // upper-mid narrow vertical slit
        [7,  9.4,  7.4, 0.52],  // lower-mid vertical slit
        [9, 18.2,  8.4, 0.56],  // upper-right vertical slit
        [11, 11.5, 5.8, 0.46],  // short accent slit near SW corner
      ];
      for (const [si, y0S, hS, wS] of slitSpecs) {
        const [ax, az] = outerArc[si], [bx, bz] = outerArc[si + 1];
        const mx = (ax + bx) * 0.5, mz = (az + bz) * 0.5;
        const ang = Math.atan2(bz - az, bx - ax);
        const fSl = frame(mx, mz, ang);
        LMK.put(matSencyArcade,  box(fSl, 0, -0.08, y0S - 0.12, wS + 0.24, hS + 0.24, 0.20), fid);
        LMK.put(matSencyLedDark, box(fSl, 0, -0.14, y0S,        wS,        hS,        0.16), fid);
      }
      // Open double-height cantilevered ground-floor colonnade (`y = -0.15..7.6 m`, Alex Photo 5!):
      // Recessed warm-lit luxury retail shopfront tucked cleanly under belly + 5 tall cream structural limestone piers!
      const colonnadeCore = [...innerArc, [-3298.8, 4894.5], [-3301.5, 4888.0], [-3298.5, 4878.5], [-3296.5, 4871.5]];
      let cArea = 0;
      for (let i = 0; i < colonnadeCore.length; i++) {
        const a = colonnadeCore[i], b = colonnadeCore[(i + 1) % colonnadeCore.length];
        cArea += a[0] * (-b[1]) - b[0] * (-a[1]);
      }
      if (cArea < 0) colonnadeCore.reverse();
      LMK.put(matLuxShop,      ext([colonnadeCore], 0.25, 7.35), fid);
      LMK.put(matSencyDarkGrn, ext([colonnadeCore], -0.15, 0.36), fid);
      for (const pi of [2, 5, 8, 11, 13]) {
        const [ox, oz] = outerArc[pi];
        const [ax, az] = outerArc[Math.max(0, pi - 1)], [bx, bz] = outerArc[Math.min(nArc, pi + 1)];
        const dL = Math.hypot(bx - ax, bz - az) || 1;
        const nx = (bz - az) / dL, nz = -(bx - ax) / dL;
        const px = ox - nx * 0.85, pz = oz - nz * 0.85;
        LMK.put(matSencyDarkGrn, cyl(px, pz, -0.15, 0.56, 0.60, 0.56, 12), fid);
        LMK.put(matPsCream,      cyl(px, pz,  0.38, 7.25, 0.46, 0.44, 12), fid);
      }

      // B) ICONIC ELECTRIC COBALT-BLUE VERTICAL CORNER ATRIUM SHAFT (1:1 Alex Photo 5 center-left!)
      //    Positioned on the exact SW shoulder of the curved limestone wing (`-3295.4, 4896.2`), rising proudly
      //    from ground (`-0.15 m`) to crown (`29.0 m`) with vivid deep electric cobalt glass & crisp dark horizontal louvers!
      const fCobalt = frame(-3295.2, 4896.0, -0.42);
      LMK.put(mat3dSenBlue,   box(fCobalt, 0.0,  0.0, -0.15, 4.7, 29.05, 4.5), fid);
      LMK.put(matSencyArcade, box(fCobalt, 0.0,  0.0, 28.88, 4.96, 0.36, 4.76), fid);
      // Horizontal floor spandrel fins + crisp vertical corner mullions framing the luminous cobalt glass tower
      for (let yb = 2.4; yb <= 28.0; yb += 2.05) {
        LMK.put(matSencyArcade, box(fCobalt, 0.0, 0.0, yb, 4.96, 0.16, 4.76), fid);
      }
      for (const du of [-2.38, -0.78, 0.78, 2.38]) {
        LMK.put(matSencyArcade, box(fCobalt, du, -2.28, 0.0, 0.16, 29.0, 0.22), fid);
        LMK.put(matSencyArcade, box(fCobalt, du,  2.28, 0.0, 0.16, 29.0, 0.22), fid);
      }
      // Clean recessed multi-floor glass & banded limestone transition tucked STRICTLY flush behind cobalt shaft into OSM corner (`-3314..-3297, 4890..4893.5`)!
      const fTrans = frame(-3306.0, 4891.5, 0.0);
      LMK.put(matSencyTealG,   box(fTrans, 0,  0.0, -0.15, 16.2, 26.6, 5.2), fid);
      for (let ySp = 7.6; ySp <= 25.4; ySp += 3.85) {
        LMK.put(matPsCream,    box(fTrans, 0,  2.65, ySp, 16.4, 0.78, 0.36), fid);
        LMK.put(matWarmAmber,  box(fTrans, 0,  2.52, ySp - 0.18, 14.8, 0.14, 0.16), fid);
      }
      for (let duM = -7.2; duM <= 7.25; duM += 2.4) {
        LMK.put(matSencyArcade, box(fTrans, duM, 2.66, 7.6, 0.18, 19.0, 0.22), fid);
      }
      LMK.put(matSencyDarkGrn, box(fTrans, 0,  0.0, 26.55, 16.6, 0.55, 5.6), fid);

      // C) SCULPTED FOLDED-PLATE CHAMPAGNE-DARK STEEL & GLASS SE DROP-OFF CANOPY tucked cleanly into the curved colonnade!
      //    Preserves verified road-clear support piers at `(-3289.5, 4892.0)` & `(-3289.5, 4901.0)`!
      const fArc = frame(-3290.6, 4893.2, 0.12);
      LMK.put(matSencyArcade,   box(fArc, 0.4, 0, 5.82, 6.2, 0.36, 11.4), fid);
      LMK.put(matPsCream,       box(fArc, 0.4, 0, 6.18, 6.6, 0.16, 11.8), fid);
      LMK.put(matSencyCanopyGl, box(fArc, 0.4, 0, 6.32, 5.4, 0.10, 10.2), fid);
      LMK.put(matWarmAmber,     box(fArc, 0.4, 0, 5.72, 5.0, 0.10,  9.6), fid);
      for (const dvR of [-4.6, -1.5, 1.5, 4.6]) {
        LMK.put(matSencyArcade, box(fArc, 0.4, dvR, 6.24, 6.0, 0.22, 0.18), fid);
      }
      for (const czCol of [4892.0, 4901.0]) {
        LMK.put(matSencyDarkGrn, cyl(-3289.5, czCol, -0.15, 0.48, 0.40, 0.36, 10), fid);
        LMK.put(matSencyArcade, strutBetween(
          new THREE.Vector3(-3289.5, -0.15, czCol),
          new THREE.Vector3(-3289.5, 5.95, czCol),
          0.34, 0.32
        ), fid);
      }
      // Sunken underground parking ramp #1 (East, centered at x=-3270.0, descending North beside Halte Senayan City, `SAT-SC-04`!)
      // Clean dark-granite retaining walls + brushed stainless top rail + dark portal apron (ZERO flashing glass walls, ZERO slab slicing through ramp!)
      const fRamp = frame(-3270.0, 4884.0, 0);
      LMK.put(matSencyDarkGrn, box(fRamp, -2.15, 0, -0.15, 0.48, 1.32, 31.4), fid);
      LMK.put(matSencyDarkGrn, box(fRamp,  2.15, 0, -0.15, 0.48, 1.32, 31.4), fid);
      LMK.put(matSencyStairGr, box(fRamp, -2.15, 0,  1.16, 0.56, 0.10, 31.6), fid);
      LMK.put(matSencyStairGr, box(fRamp,  2.15, 0,  1.16, 0.56, 0.10, 31.6), fid);
      LMK.put(matMirrorSilver, box(fRamp, -2.15, 0,  1.52, 0.10, 0.08, 31.0), fid);
      LMK.put(matMirrorSilver, box(fRamp,  2.15, 0,  1.52, 0.10, 0.08, 31.0), fid);
      // Dark textured ramp deck cleanly above ground at entry (`y=0.28m`) sloping into dark shadowed underground portal box!
      LMK.put(matRoofDark,    box(fRamp,  0.0, 0, 0.04, 3.85, 0.24, 31.0), fid);
      LMK.put(matSencyArcade, box(fRamp,  0.0, -15.4, 0.10, 5.0, 3.55, 1.35), fid);
      LMK.put(matRoofDark,    box(fRamp,  0.0, -14.7, 0.25, 3.8, 2.75, 0.45), fid);
      LMK.put(mat3dSenOrange, box(fRamp,  0.0, -14.65, 3.10, 4.2, 0.26, 0.14), fid);
      LMK.put(matWarmAmber,   box(fRamp,  0.0, -15.4, 3.52, 4.2, 0.14, 1.38), fid);
      // Lush low tropical hedge bordering both outer flanks of sunken ramp walls
      const rampShrubs = (window.__EXTRA_SHRUBS = window.__EXTRA_SHRUBS || []);
      for (let rz = 4871.5; rz <= 4896.5; rz += 3.6) {
        rampShrubs.push([-3272.6, 0.34, rz, 0, 0.85, 0.88, 2.8, 0.16, 0.46, 0.17, 'shrub']);
        rampShrubs.push([-3267.4, 0.34, rz, 0, 0.85, 0.88, 2.8, 0.16, 0.46, 0.17, 'shrub']);
      }
      // Sunken underground parking ramp #2 (South-East along OSM `w645540755`, west of Circular Fountain Plaza, `SAT-SC-04`!)
      const fRampSE = frame(-3307.0, 4919.2, 0);
      LMK.put(matSencyDarkGrn, box(fRampSE, 0, -2.20, -0.15, 29.0, 1.25, 0.46), fid);
      LMK.put(matSencyDarkGrn, box(fRampSE, 0,  2.20, -0.15, 29.0, 1.25, 0.46), fid);
      LMK.put(matSencyStairGr, box(fRampSE, 0, -2.20,  1.08, 29.2, 0.10, 0.54), fid);
      LMK.put(matSencyStairGr, box(fRampSE, 0,  2.20,  1.08, 29.2, 0.10, 0.54), fid);
      LMK.put(matRoofDark,     box(fRampSE, 0, 0, 0.04, 28.6, 0.24, 3.90), fid);
      LMK.put(matSencyArcade,  box(fRampSE, -14.2, 0,  0.10, 1.2,  3.25, 5.10), fid);
      LMK.put(mat3dSenOrange,  box(fRampSE, -13.5, 0,  2.85, 0.16, 0.28, 4.40), fid);
      for (let rx = -12.0; rx <= 12.0; rx += 4.2) {
        rampShrubs.push([-3307.0 + rx, 0.34, 4922.2, 0, 2.4, 0.85, 1.05, 0.17, 0.48, 0.17, 'shrub']);
      }
    }

    /* 5) COMPLETE 7-ZONE SATELLITE-VERIFIED ROOFTOP (`SAT-SC-01..05` — ZERO BARE BEIGE DESERT!) */
    {
      const RZ = SENCY_ROOF_ZONES;

      // A) Elliptical Cream Tensile Atrium Dome on HUGE Circular Light-Grey Concrete Deck + 14 Radial Structural Ribs (`SAT-SC-01`)
      const { cx: dCx, cz: dCz, rx: dRx, rz: dRz, deckRx, deckRz } = RZ.ovalDome;
      const gCircDeck = new THREE.CylinderGeometry(1.0, 1.02, 0.55, 40);
      gCircDeck.scale(deckRx, 1.0, deckRz);
      gCircDeck.translate(dCx, rySc + 0.25, dCz);
      LMK.put(matSencyDeckLt, (gCircDeck.index ? gCircDeck.toNonIndexed() : gCircDeck), fid);
      const gDeckRim = new THREE.TorusGeometry(1.0, 0.024, 6, 40);
      gDeckRim.rotateX(Math.PI * 0.5);
      gDeckRim.scale(deckRx, 1.0, deckRz);
      gDeckRim.translate(dCx, rySc + 0.62, dCz);
      LMK.put(matDprWhite, (gDeckRim.index ? gDeckRim.toNonIndexed() : gDeckRim), fid);
      // Sleek cream tensile oval dome + longitudinal seam + glazed lantern crown with bright aluminum collar & spider glazing ribs!
      const gOval = new THREE.SphereGeometry(1.0, 36, 14, 0, Math.PI * 2, 0, Math.PI * 0.47);
      gOval.scale(dRx, 5.4, dRz);
      gOval.translate(dCx, rySc + 0.55, dCz);
      LMK.put(matSencyMetalCr, (gOval.index ? gOval.toNonIndexed() : gOval), fid);
      LMK.put(matDprWhite, box(frame(dCx, dCz, 0), 0, 0, rySc + 5.75, dRx * 1.48, 0.22, 0.36), fid);
      const gCapRim = new THREE.TorusGeometry(1.0, 0.055, 8, 28);
      gCapRim.rotateX(Math.PI * 0.5);
      gCapRim.scale(6.6, 1.0, 4.1);
      gCapRim.translate(dCx, rySc + 5.82, dCz);
      LMK.put(matDprWhite, (gCapRim.index ? gCapRim.toNonIndexed() : gCapRim), fid);
      const gCap = new THREE.SphereGeometry(1.0, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.36);
      gCap.scale(6.4, 1.9, 3.9);
      gCap.translate(dCx, rySc + 5.45, dCz);
      LMK.put(matSencyTealG, (gCap.index ? gCap.toNonIndexed() : gCap), fid);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI;
        LMK.put(matDprWhite, box(frame(dCx, dCz, a), 0, 0, rySc + 6.45, 10.6, 0.14, 0.16), fid);
      }
      // 14 radial structural concrete/steel ribs spanning across the circular deck (`SAT-SC-01`)
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * Math.PI * 2;
        const pOut = new THREE.Vector3(dCx + Math.cos(a) * (deckRx - 0.5), rySc + 0.78, dCz + Math.sin(a) * (deckRz - 0.5));
        const pMid = new THREE.Vector3(dCx + Math.cos(a) * (dRx + 0.2),   rySc + 1.15, dCz + Math.sin(a) * (dRz + 0.2));
        const pTop = new THREE.Vector3(dCx + Math.cos(a) * 6.2,           rySc + 5.75, dCz + Math.sin(a) * 4.2);
        LMK.put(matSencyAcp,    strutBetween(pOut, pMid, 0.42, 0.38), fid);
        LMK.put(matSencyArcade, strutBetween(pMid, pTop, 0.22, 0.24), fid);
        LMK.put(matSencyAcp,    cyl(pOut.x, pOut.z, rySc + 0.25, 0.72, 0.34, 0.30, 8), fid);
      }

      // B) NE Weathered Concrete Deck Panel Grid, Panin Stair Access Bulkhead, Maintenance Walkway & Linear HVAC/AHU Bank (`SAT-SC-01/03`)
      for (let gx = -3324.0; gx <= -3292.0; gx += 8.0) {
        LMK.put(matSencyDeckLt, box(frame(gx, 4800.0, 0), 0, 0, rySc + 0.02, 0.16, 0.05, 29.0), fid);
      }
      for (let gz = 4786.0; gz <= 4810.0; gz += 8.0) {
        LMK.put(matSencyDeckLt, box(frame(-3308.0, gz, 0), 0, 0, rySc + 0.02, 32.0, 0.05, 0.16), fid);
      }
      // Roof access stair bulkhead & mechanical exhaust louver house tucked against Panin Tower south base + walkway to AHU bank
      LMK.put(matSencyAcp,    box(frame(-3308.0, 4786.5, 0), 0, 0, rySc, 11.5, 2.65, 5.2), fid);
      LMK.put(matSencyLouver, box(frame(-3308.0, 4789.1, 0), 0, 0, rySc + 0.5, 8.8, 1.65, 0.22), fid);
      LMK.put(matSencyDeckLt, box(frame(-3308.0, 4801.5, 0), 0, 0, rySc + 0.05, 2.2, 0.08, 24.5), fid);
      LMK.put(matSencyDeckLt, box(frame(-3312.0, 4812.0, 0), 0, 0, rySc + 0.05, 28.0, 0.08, 1.8), fid);
      for (let ax = -3324.5; ax <= -3298.5; ax += 3.6) {
        const hU = 1.15 + (Math.abs(Math.round(ax)) % 3) * 0.28;
        LMK.put(matSencyAcp,    box(frame(ax, 4815.5, 0), 0, 0, rySc, 2.5, hU, 2.8), fid);
        LMK.put(matSencyLouver, box(frame(ax, 4815.5, 0), 0, 0, rySc + hU, 2.1, 0.16, 2.3), fid);
        LMK.put(matSencyDarkGrn, box(frame(ax, 4819.0, 0), 0, 0, rySc, 2.2, 0.95, 2.1), fid);
      }
      // East-Central Standing-Seam Cream Metal Atrium Hall + NW Muted-Green Utility Shed (`SAT-SC-01`)
      {
        const { cx: ex, cz: ez, w: ew, d: ed, h: eh } = RZ.eastHall;
        const fEh = frame(ex, ez, 0);
        LMK.put(matSencyMetalCr, box(fEh, 0, 0, rySc, ew, eh, ed), fid);
        LMK.put(matDprWhite,     hollowRim([[ex - ew * 0.5, ez - ed * 0.5], [ex + ew * 0.5, ez - ed * 0.5], [ex + ew * 0.5, ez + ed * 0.5], [ex - ew * 0.5, ez + ed * 0.5]], rySc + eh - 0.1, rySc + eh + 0.45, 1.0, 0.96), fid);
        // Longitudinal standing-seam roof ridges + central seam
        LMK.put(matSencyAcp, box(fEh, 0, 0, rySc + eh + 0.02, 0.24, 0.12, ed - 1.2), fid);
        for (let du = -ew * 0.42; du <= ew * 0.43; du += 4.2) {
          LMK.put(matSencyDeckLt, box(fEh, du, 0, rySc + eh + 0.02, 0.10, 0.08, ed - 1.4), fid);
        }
        // Small muted-green-roofed utility penthouse tucked at NW corner (`SAT-SC-01`)
        LMK.put(matPsCream,      box(frame(-3331.0, 4820.5, 0), 0, 0, rySc, 6.2, 2.45, 7.6), fid);
        LMK.put(matSencyShedGrn, box(frame(-3331.0, 4820.5, 0), 0, 0, rySc + 2.42, 6.6, 0.28, 8.0), fid);
      }

      // C) South-Central Standing-Seam Cream Hall + Dark Concrete MEP Patch (strictly North of SCTV `z <= 4877.5`!)
      {
        const { cx: sx, cz: sz, w: sw, d: sd, h: sh } = RZ.southCentralHall;
        const fScH = frame(sx, sz, 0);
        LMK.put(matSencyMetalCr, box(fScH, 0, 0, rySc, sw, sh, sd), fid);
        LMK.put(matDprWhite,     hollowRim([[sx - sw * 0.5, sz - sd * 0.5], [sx + sw * 0.5, sz - sd * 0.5], [sx + sw * 0.5, sz + sd * 0.5], [sx - sw * 0.5, sz + sd * 0.5]], rySc + sh - 0.1, rySc + sh + 0.42, 1.0, 0.95), fid);
        for (let dv = -sd * 0.36; dv <= sd * 0.38; dv += 3.6) {
          LMK.put(matSencyDeckLt, box(fScH, 0, dv, rySc + sh + 0.02, sw - 1.6, 0.08, 0.12), fid);
        }
        // Adjacent dark concrete MEP terrace (`-3344.5, 4868.5`) with exhaust plenums & piping
        const { cx: mx, cz: mz, w: mw, d: md } = RZ.southCentralMep;
        LMK.put(matSencyDeckGr, box(frame(mx, mz, 0), 0, 0, rySc, mw, 0.35, md), fid);
        LMK.put(matDprWhite,    hollowRim([[mx - mw * 0.5, mz - md * 0.5], [mx + mw * 0.5, mz - md * 0.5], [mx + mw * 0.5, mz + md * 0.5], [mx - mw * 0.5, mz + md * 0.5]], rySc, rySc + 0.85, 1.0, 0.94), fid);
        for (const [ux, uz] of [[-3348.0, 4865.5], [-3341.0, 4865.5], [-3344.5, 4872.0]]) {
          LMK.put(matSencyLouver, box(frame(ux, uz, 0), 0, 0, rySc + 0.35, 3.6, 1.35, 2.8), fid);
          LMK.put(matSencyAcp,    cyl(ux, uz, rySc + 1.68, 0.36, 0.95, 0.95, 10), fid);
        }
      }

      // D) South-West Massive Cinema XXI / Ballroom Panelized Roof Complex + Twin North Penthouses (`SAT-SC-05`, `step_18.png`!)
      {
        const { cx: xCx, cz: xCz, w: xW, d: xD, h: xH } = RZ.cinemaXxi;
        const fXxi = frame(xCx, xCz, 0);
        LMK.put(matSencyMetalCr, box(fXxi, 0, 0, rySc, xW, xH, xD), fid);
        LMK.put(matDprWhite,     hollowRim([[xCx - xW * 0.5, xCz - xD * 0.5], [xCx + xW * 0.5, xCz - xD * 0.5], [xCx + xW * 0.5, xCz + xD * 0.5], [xCx - xW * 0.5, xCz + xD * 0.5]], rySc + xH - 0.15, rySc + xH + 0.72, 1.0, 0.965), fid);
        // Crisp E-W + N-S structural standing-seam roof truss grid, maintenance catwalk & smoke-extraction vents (`step_18.png`)
        for (let dv = -xD * 0.36; dv <= xD * 0.38; dv += 5.4) {
          LMK.put(matSencyAcp, box(fXxi, 0, dv, rySc + xH + 0.02, xW - 1.6, 0.12, 0.24), fid);
        }
        for (let du = -xW * 0.36; du <= xW * 0.38; du += 10.5) {
          LMK.put(matSencyDeckLt, box(fXxi, du, 4.0, rySc + xH + 0.02, 0.18, 0.10, xD - 11.0), fid);
        }
        // Grey rubberized rooftop maintenance catwalk + 4 smoke-extraction vents + service hatch
        LMK.put(matSencyDeckGr, box(fXxi, 0, 4.5, rySc + xH + 0.04, 1.85, 0.08, xD - 12.0), fid);
        LMK.put(matSencyDeckGr, box(fXxi, 0, 6.5, rySc + xH + 0.04, xW - 6.0, 0.08, 1.55), fid);
        for (const [vx, vz] of [[-12.5, 11.0], [12.5, 11.0], [-12.5, 1.5], [12.5, 1.5]]) {
          LMK.put(matSencyAcp,    box(fXxi, vx, vz, rySc + xH, 3.2, 0.95, 2.6), fid);
          LMK.put(matSencyLouver, box(fXxi, vx, vz, rySc + xH + 0.94, 2.8, 0.16, 2.2), fid);
        }
        // Twin square light-cream elevator/stair penthouses flanking a recessed dark MEP well along North edge (`step_18.png` top!)
        for (const px of [xCx - 11.5, xCx + 11.5]) {
          LMK.put(matPsXxiCream, box(frame(px, xCz - xD * 0.5 + 4.4, 0), 0, 0, rySc + xH, 8.6, 2.35, 7.6), fid);
          LMK.put(matSencyAcp,   box(frame(px, xCz - xD * 0.5 + 4.4, 0), 0, 0, rySc + xH + 2.32, 8.9, 0.20, 7.9), fid);
        }
        LMK.put(matSencyDeckGr, box(frame(xCx, xCz - xD * 0.5 + 4.4, 0), 0, 0, rySc + xH, 13.8, 1.45, 7.2), fid);
        for (let du = -4.5; du <= 4.5; du += 3.0) {
          LMK.put(matSencyLouver, box(frame(xCx + du, xCz - xD * 0.5 + 4.4, 0), 0, 0, rySc + xH + 1.45, 2.0, 0.85, 3.8), fid);
        }
        // 4 linear skylight / smoke-vent monitors along East Cinema XXI edge (`step_18.png`)
        for (let dz = -14.0; dz <= 14.0; dz += 9.2) {
          LMK.put(matDprWhite,      box(frame(xCx + xW * 0.5 + 1.2, xCz + dz, 0), 0, 0, rySc, 2.4, 2.1, 6.2), fid);
          LMK.put(matSencyCanopyGl, box(frame(xCx + xW * 0.5 + 1.2, xCz + dz, 0), 0, 0, rySc + 2.1, 2.0, 0.24, 5.6), fid);
        }
        // SW Curved Drum Green-Planted Service Terrace on West edge (`x = -3441..-3434, z = 4875..4896`, `step_18.png` left!)
        LMK.put(matSencyDeckGr, box(frame(-3438.0, 4885.5, 0), 0, 0, rySc, 6.4, 0.45, 20.5), fid);
        LMK.put(matHedgeGrn,    box(frame(-3439.2, 4885.5, 0), 0, 0, rySc + 0.45, 2.4, 0.85, 17.5), fid);
      }

      // E) North Dual-Sport Tennis + Basketball Court (`w1408408525`) + North Slatted Timber Pergola Walkway (`SAT-SC-01`)
      {
        const { cx: ctX, cz: ctZ, w: ctW, d: ctD } = RZ.sportsCourt;
        const fCt = frame(ctX, ctZ, 0);
        LMK.put(matAndesite,     box(fCt, 0, 0, rySc, ctW + 0.8, 0.26, ctD + 0.8), fid);
        LMK.put(matSencyTennisT, box(fCt, 0, 0, rySc + 0.26, ctW, 0.08, ctD), fid);
        LMK.put(matSencyTennisB, box(fCt, 0, 0, rySc + 0.34, 26.8, 0.04, 12.6), fid);
        // Tennis + Basketball crisp white court lines, keys, center circle & net
        LMK.put(matWhiteClean, box(fCt, 0, -6.2, rySc + 0.39, 26.4, 0.03, 0.14), fid);
        LMK.put(matWhiteClean, box(fCt, 0,  6.2, rySc + 0.39, 26.4, 0.03, 0.14), fid);
        LMK.put(matWhiteClean, box(fCt, -13.2, 0, rySc + 0.39, 0.14, 0.03, 12.4), fid);
        LMK.put(matWhiteClean, box(fCt,  13.2, 0, rySc + 0.39, 0.14, 0.03, 12.4), fid);
        LMK.put(matWhiteClean, box(fCt, 0, -4.4, rySc + 0.39, 26.4, 0.03, 0.10), fid);
        LMK.put(matWhiteClean, box(fCt, 0,  4.4, rySc + 0.39, 26.4, 0.03, 0.10), fid);
        LMK.put(matWhiteClean, new THREE.TorusGeometry(2.1, 0.08, 6, 20).rotateX(Math.PI * 0.5).translate(ctX, rySc + 0.40, ctZ), fid);
        LMK.put(matWhiteClean, box(fCt, 0, 0, rySc + 0.39, 0.12, 1.05, 13.0), fid); // net
        for (const sz of [-7.8, 7.8]) {
          for (let dx = -16.8; dx <= 16.9; dx += 5.6) {
            LMK.put(matDprIron, cyl(ctX + dx, ctZ + sz, rySc + 0.25, 3.4, 0.07, 0.07, 6), fid);
          }
          LMK.put(matDprIron, box(fCt, 0, sz, rySc + 3.60, 34.4, 0.08, 0.08), fid);
        }
        // North slatted timber-and-steel pergola walkway bordering North side of court (`SAT-SC-01`!)
        const fNpg = frame(ctX, ctZ - 10.0, 0);
        LMK.put(matSencyDeckLt, box(fNpg, 0, 0, rySc, 35.6, 0.24, 3.4), fid);
        for (let du = -16.5; du <= 16.6; du += 5.5) {
          LMK.put(matSencyArcade, cyl(ctX + du, ctZ - 11.4, rySc + 0.22, 2.85, 0.08, 0.08, 6), fid);
          LMK.put(matSencyArcade, cyl(ctX + du, ctZ - 8.6,  rySc + 0.22, 2.85, 0.08, 0.08, 6), fid);
        }
        LMK.put(matSencyArcade, box(fNpg, 0, -1.4, rySc + 3.02, 34.8, 0.14, 0.14), fid);
        LMK.put(matSencyArcade, box(fNpg, 0,  1.4, rySc + 3.02, 34.8, 0.14, 0.14), fid);
        for (let du = -16.8; du <= 16.8; du += 0.95) {
          LMK.put(woodLM, box(fNpg, du, 0, rySc + 3.06, 0.16, 0.12, 3.1), fid);
        }
      }

      // F) Lush Residence Resort Pool Garden + Curved Banded Promenade + Circular Medallion + West Glass Cabana (`SAT-SC-02`, `step_12.png`!)
      {
        const resTrees = (ctx.state.EXTRA_TREES = ctx.state.EXTRA_TREES || []);
        const resShrubs = (window.__EXTRA_SHRUBS = window.__EXTRA_SHRUBS || []);
        // 1) Lush garden turf & stone sub-deck filling entire NW podium quadrant (`x:-3403..-3362, z:4792..4828`, strictly clear of Residence z<=4791!)
        LMK.put(matAndesite,    box(frame(-3383.0, 4810.0, 0), 0, 0, rySc - 0.04, 41.0, 0.28, 35.0), fid);
        LMK.put(matHedgeGrn,    box(frame(-3385.0, 4809.0, 0), 0, 0, rySc + 0.22, 35.0, 0.10, 30.0), fid);
        // 2) Circular dark-stone medallion fountain plaza at NE junction (`-3367.5, 4790.5`, `SAT-SC-02`)
        const { cx: medX, cz: medZ, r: medR } = RZ.resortGarden.medallion;
        LMK.put(matSencyDeckLt,  cyl(medX, medZ, rySc + 0.22, 0.16, medR + 0.8, medR + 0.8, 24), fid);
        LMK.put(matSencyDarkGrn, cyl(medX, medZ, rySc + 0.36, 0.14, medR * 0.56, medR * 0.56, 20), fid);
        LMK.put(matPoolBlu,      cyl(medX, medZ, rySc + 0.48, 0.10, medR * 0.36, medR * 0.36, 16), fid);
        // 3) Sweeping curved banded tan/charcoal promenade wrapping NW/West of oval dome (neatly curbed, clear of palm bases!)
        for (let i = 0; i < 12; i++) {
          const t = i / 11;
          const a = -Math.PI * 0.58 - t * (Math.PI * 0.58);
          const px = dCx + Math.cos(a) * (deckRx + 2.2);
          const pz = dCz + Math.sin(a) * (deckRz + 2.2);
          if (px < -3395.0 || pz < 4793.5 || pz > 4844.0) continue;
          const tang = a + Math.PI * 0.5;
          LMK.put(i % 2 === 0 ? matSencyDeckLt : matSencyStairGr, box(frame(px, pz, tang), 0, 0, rySc + 0.24, 3.2, 0.16, 3.8), fid);
        }
        // 4) Organic curved turquoise resort pool + warm teak wood pool surround + travertine coping + loungers + white umbrellas (`SAT-SC-02`)
        const { cx: pX, cz: pZ, rx: pRx, rz: pRz } = RZ.resortGarden.pool;
        LMK.put(woodLM, box(frame(pX, pZ - 0.8, 0.28), 0, 0, rySc + 0.26, pRx * 2.25, 0.14, pRz * 2.45), fid);
        const gPoolRim = new THREE.CylinderGeometry(1.0, 1.0, 0.34, 24);
        gPoolRim.scale(pRx + 0.9, 1.0, pRz + 0.9);
        gPoolRim.rotateY(0.28);
        gPoolRim.translate(pX, rySc + 0.36, pZ);
        LMK.put(matPsCream, (gPoolRim.index ? gPoolRim.toNonIndexed() : gPoolRim), fid);
        const gPoolW = new THREE.CylinderGeometry(1.0, 1.0, 0.22, 24);
        gPoolW.scale(pRx, 1.0, pRz);
        gPoolW.rotateY(0.28);
        gPoolW.translate(pX, rySc + 0.46, pZ);
        LMK.put(matPoolBlu, (gPoolW.index ? gPoolW.toNonIndexed() : gPoolW), fid);
        for (let li = 0; li < 4; li++) {
          const lx = pX - 6.0 + li * 3.4, lz = pZ - 7.0;
          LMK.put(matPsTerra,  box(frame(lx, lz, 0), 0, 0, rySc + 0.38, 0.85, 0.24, 2.1), fid);
          LMK.put(matDprWhite, box(frame(lx, lz, 0), 0, 0, rySc + 0.62, 0.78, 0.14, 1.9), fid);
          if (li % 2 === 0) {
            LMK.put(matSencyArcade, cyl(lx + 1.55, lz, rySc + 0.38, 2.45, 0.05, 0.04, 6), fid);
            LMK.put(matDprWhite,    cyl(lx + 1.55, lz, rySc + 2.55, 0.42, 0.12, 1.45, 8), fid);
          }
        }
        // 5) Long N-S white-framed glass-slatted poolside cabana pergola along West garden edge (`-3398.5, 4805.0`, `SAT-SC-02`)
        const { cx: cbX, cz: cbZ, w: cbW, d: cbD } = RZ.resortGarden.cabana;
        const fCab = frame(cbX, cbZ, 0);
        LMK.put(matPsSandstone, box(fCab, 0, 0, rySc + 0.24, cbW + 1.2, 0.18, cbD + 1.2), fid);
        for (let dv = -cbD * 0.46; dv <= cbD * 0.47; dv += cbD / 4) {
          LMK.put(matDprWhite, cyl(cbX - cbW * 0.44, cbZ + dv, rySc + 0.38, 3.05, 0.10, 0.10, 8), fid);
          LMK.put(matDprWhite, cyl(cbX + cbW * 0.44, cbZ + dv, rySc + 0.38, 3.05, 0.10, 0.10, 8), fid);
        }
        LMK.put(matDprWhite,      box(fCab, 0, 0, rySc + 3.38, cbW + 0.4, 0.20, cbD + 0.4), fid);
        LMK.put(matSencyCanopyGl, box(fCab, 0, 0, rySc + 3.56, cbW - 0.5, 0.08, cbD - 0.5), fid);
        for (let dv = -cbD * 0.45; dv <= cbD * 0.46; dv += 1.6) {
          LMK.put(matDprWhite, box(fCab, 0, dv, rySc + 3.48, cbW + 0.2, 0.18, 0.18), fid);
        }
        LMK.put(matWarmAmber, box(fCab, 0, 0, rySc + 3.28, 0.36, 0.08, cbD - 2.0), fid);
        // 6) Dense lush tropical rooftop palm grove & ornamental blooms strictly inside garden (z >= 4793.5!)
        const gardenPalms = [
          [-3392.5, 4796.5, 0.46], [-3386.0, 4796.0, 0.50], [-3378.5, 4795.5, 0.44],
          [-3393.5, 4806.5, 0.48], [-3394.0, 4815.5, 0.52], [-3388.5, 4819.0, 0.45],
          [-3374.5, 4798.5, 0.42], [-3398.5, 4820.5, 0.46], [-3382.0, 4822.5, 0.40],
        ];
        for (let gi = 0; gi < gardenPalms.length; gi++) {
          const [gx, gz, gsc] = gardenPalms[gi];
          resTrees.push([gx, gz, gi % 4 === 1 ? 11 : 3, gsc, 0, 3, rySc + 0.34]);
          resShrubs.push([gx + 1.4, rySc + 0.36, gz + 0.8, gi * 1.3, 1.35, 0.92, 1.35, 0.16, 0.46, 0.18, gi % 3 === 0 ? 'shrubPalm' : 'shrub']);
          if (gi % 2 === 0) {
            resShrubs.push([gx - 1.2, rySc + 0.36, gz - 0.9, gi * 1.9, 1.05, 0.72, 1.05, 0.86, 0.44, 0.58, 'shrubBloom']);
          }
        }
        // Frameless glass safety balustrade + clipped perimeter planter boxes along exposed West garden rim
        LMK.put(matAndesite,      box(frame(-3402.8, 4810.0, 0), 0, 0, rySc + 0.24, 1.25, 0.52, 31.0), fid);
        LMK.put(matHedgeDark,     box(frame(-3402.8, 4810.0, 0), 0, 0, rySc + 0.74, 0.92, 0.45, 30.2), fid);
        LMK.put(matSencyCanopyGl, box(frame(-3403.6, 4810.0, 0), 0, 0, rySc + 0.28, 0.08, 1.20, 32.0), fid);
        LMK.put(matSencyArcade,   box(frame(-3403.6, 4810.0, 0), 0, 0, rySc + 1.48, 0.12, 0.06, 32.2), fid);
      }

      // G) SE Massive 14+6 Fan Cooling-Tower & Chiller Yard (`x = -3330.2..-3302.8, z = 4858..4887`, `SAT-SC-01/04`!)
      {
        const { cx: cX, cz: cZ, w: cW, d: cD } = RZ.chillerYard;
        const fChl = frame(cX + 1.0, cZ, 0); // shifted +1 m East so >= +2.2 m strictly clear of SCTV East wall (-3332.5)!
        LMK.put(matRoofDark, box(fChl, 0, 0, rySc, 27.5, 0.65, cD), fid);
        LMK.put(matSencyAcp, hollowRim([[cX - 12.8, cZ - cD * 0.5], [cX + 14.8, cZ - cD * 0.5], [cX + 14.8, cZ + cD * 0.5], [cX - 12.8, cZ + cD * 0.5]], rySc, rySc + 2.55, 1.0, 0.94), fid);
        // North E-W row of 6 circular condenser fans (`SAT-SC-01`)
        LMK.put(matSencyLouver, box(frame(cX + 1.0, cZ - 10.6, 0), 0, 0, rySc + 0.65, 21.0, 1.45, 4.4), fid);
        for (let ix = 0; ix < 6; ix++) {
          const fx = cX - 7.8 + ix * 3.5;
          LMK.put(matSencyAcp, cyl(fx, cZ - 10.6, rySc + 2.05, 0.45, 1.10, 1.18, 10), fid);
          LMK.put(matRoofDark, cyl(fx, cZ - 10.6, rySc + 2.48, 0.10, 0.88, 0.88, 10), fid);
        }
        // Twin N-S cream chiller plenums flanked by 2 N-S rows of 7 large circular cooling towers (14 total!)
        for (const px of [cX - 4.8, cX + 4.8]) {
          LMK.put(matPsXxiCream, box(frame(px, cZ + 3.6, 0), 0, 0, rySc + 0.65, 3.8, 2.35, 19.6), fid);
        }
        for (const fxCol of [cX - 9.4, cX + 0.0, cX + 9.4]) {
          if (fxCol === cX + 0.0) {
            // Insulated chilled-water piping manifold & maintenance catwalk running down center aisle
            LMK.put(matDprWhite, box(frame(fxCol, cZ + 3.6, 0), 0, 0, rySc + 1.10, 1.2, 0.22, 19.6), fid);
            continue;
          }
          for (let iz = 0; iz < 7; iz++) {
            const fz = cZ - 4.8 + iz * 2.8;
            LMK.put(matSencyAcp, cyl(fxCol, fz, rySc + 0.65, 1.75, 1.22, 1.32, 10), fid);
            LMK.put(matRoofDark, cyl(fxCol, fz, rySc + 2.38, 0.14, 0.96, 0.96, 10), fid);
          }
        }
      }
    }

    /* 6) 1:1 REAL 3D `APL | S E N A Y A N ∞ C I T Y` CLASSICAL SERIF MARK + LIME-GOLD INFINITY RIBBON + TWIN SILVER RAILS */
    {
      // East upper glass wall right next to Panin Tower (`[-3284,4781] -> [-3285,4804.5]`):
      // Mounted proud on a clean solid brushed-silver fascia backing bar so ZERO glass mullions or lancet arches collide with letters!
      const fEastSign = frame(-3283.95, 4793.5, 0.043);
      LMK.put(matSencyAcp, box(fEastSign, 0, 0, 21.85, 0.52, 3.85, 24.4), fid);
      LMK.put(matDprWhite, box(fEastSign, 0.26, 0, 21.85, 0.08, 0.16, 24.5), fid);
      LMK.put(matDprWhite, box(fEastSign, 0.26, 0, 25.56, 0.08, 0.16, 24.5), fid);
      put3DSenayanCityMark(
        LMK, mat3dScSlate, mat3dSenBlue, mat3dSenSilver, mat3dSenSilver,
        -3283.32, 22.85, 4793.5, 0.999, 0.043, 1.92, 0.40, fid, { embed: 0.48, ribbonMat: mat3dScLimeGold }
      );
      // South & North upper walls anchored strictly to verified OSM edges with crisp brushed-silver architectural fascia backing for razor-sharp contrast!
      LMK.put(matSencyAcp, box(frame(-3402.0, 4904.60, 0), 0, 0, 20.6, 23.8, 3.85, 0.52), fid);
      LMK.put(matDprWhite, box(frame(-3402.0, 4904.88, 0), 0, 0, 20.6, 23.9, 0.16, 0.08), fid);
      LMK.put(matDprWhite, box(frame(-3402.0, 4904.88, 0), 0, 0, 24.3, 23.9, 0.16, 0.08), fid);
      put3DSenayanCityMark(
        LMK, mat3dScSlate, mat3dSenBlue, mat3dSenSilver, mat3dSenSilver,
        -3402.0, 21.55, 4904.98, 0, 1, 1.92, 0.38, fid, { embed: 0.44, ribbonMat: mat3dScLimeGold }
      );
      LMK.put(matSencyAcp, box(frame(-3346.5, 4760.40, 0), 0, 0, 20.6, 23.8, 3.85, 0.52), fid);
      put3DSenayanCityMark(
        LMK, mat3dScSlate, mat3dSenBlue, mat3dSenSilver, mat3dSenSilver,
        -3346.5, 21.55, 4760.12, 0, -1, 1.92, 0.38, fid, { embed: 0.44, ribbonMat: mat3dScLimeGold }
      );
    }

    /* Circular Illuminated SE Plaza Fountain (`w606530134` at `-3273.8, 4917.8`, upgraded to `SAT-SC-04` sandstone radiating ring + lush floral perimeter!) */
    LMK.put(matSencyDeckLt, cyl(-3273.8, 4917.8, -0.10, 0.48, 8.8, 9.0, 32), fid); // cleanly above 0.302m roundabout service loop (yTop=0.38m, strictly inside w645540753!)
    for (let k = 0; k < 4; k++) {
      LMK.put(matSencyDarkGrn, box(frame(-3273.8, 4917.8, k * Math.PI * 0.5), 0, 0, 0.385, 16.8, 0.03, 1.25), fid);
    }
    LMK.put(stoneLM,        cyl(-3273.8, 4917.8, 0.36, 0.42, 6.8, 6.6, 24), fid);
    LMK.put(matAndesite,    cyl(-3273.8, 4917.8, 0.76, 0.38, 5.6, 5.4, 24), fid);
    LMK.put(matPoolBlu,     cyl(-3273.8, 4917.8, 0.96, 0.20, 4.9, 4.9, 24), fid);
    LMK.put(matSencyArcade, cyl(-3273.8, 4917.8, 1.00, 1.25, 0.65, 0.42, 12), fid);
    LMK.put(matWarmAmber,   new THREE.TorusGeometry(4.2, 0.16, 6, 20).rotateX(Math.PI * 0.5).translate(-3273.8, 1.18, 4917.8), fid);
    // Lush overflowing Heliconia & crimson flower ring surrounding SE fountain basin + South lawn sculptural garden pocket (`SAT-SC-04`!)
    {
      const fShr = (window.__EXTRA_SHRUBS = window.__EXTRA_SHRUBS || []);
      const fTr  = (ctx.state.EXTRA_TREES = ctx.state.EXTRA_TREES || []);
      for (let k = 0; k < 14; k++) {
        const aF = (k / 14) * Math.PI * 2;
        const fx = -3273.8 + Math.cos(aF) * 7.5, fz = 4917.8 + Math.sin(aF) * 7.5;
        fShr.push([fx, 0.40, fz, aF, 2.05, 0.96, 2.05, k % 2 === 0 ? 0.24 : 0.94, k % 2 === 0 ? 0.60 : 0.36, k % 2 === 0 ? 0.20 : 0.22, k % 2 === 0 ? 'shrubPalm' : 'shrubBloom']);
      }
      // Sculpted SE corner manicured palm & tropical bed (`x = -3312..-3284, z = 4932..4938`) framing the grassy lawn between SE roundabout & Simprug Golf II
      for (let gx = -3308, gi = 0; gx <= -3286; gx += 4.4, gi++) {
        fShr.push([gx, 0.22, 4934.0, gi * 0.5, 2.5, 1.05, 2.4, 0.22, 0.58, 0.20, gi % 2 === 0 ? 'shrubPalm' : 'shrub']);
        if (gi % 2 === 1) fShr.push([gx, 0.36, 4935.2, gi, 1.35, 0.68, 1.35, 0.90, 0.44, 0.56, 'shrubBloom']);
        if (gi % 3 === 0) fTr.push([gx, 4934.5, gi === 0 ? 11 : 3, 0.82, 0.45, 2, 0.14]);
      }
    }
    (ctx.state.JAKSEL_FOUNTAINS ||= []).push([-3273.8, 4917.8, 5.6, 260, 0.64]);
    void cx; void cz;
  });

  /* KANOPI VALET OCULUS SELATAN & TENGGARA SENAYAN CITY (`w1503119106` & `w1503119108`, VERIFIED `SAT-SC-05` step_18.png!) */
  addDet('w1503119106', ({ fid, ring }) => {
    // Authentic projecting rectangular South Valet porte-cochere with DIAGONAL ~35° OVAL OCULUS CUTOUT (`-3400.5, 4920.2`)
    // + 6-beam slatted translucent skylight bridge + East recessed wing twin circular oculi + road-clear V-columns!
    putOculusCanopy(ring, 5.35, 0.74, -3400.5, 4920.0, 3.6, matDprWhite, matPsCanopyGlass, matWarmAmber, matDprWhite, fid, {
      rx: 4.4, rz: 2.55, rotY: 0.58, openHole: true,
    });
    // 6-beam slatted translucent glass skylight bridge joining projecting valet canopy cleanly to South lobby (`z = 4905.2..4914.8`)
    LMK.put(matSencyCanopyGl, box(frame(-3400.5, 4910.0, 0), 0, 0, 6.22, 14.4, 0.12, 9.6), fid);
    for (let dx = -6.0; dx <= 6.1; dx += 2.4) {
      LMK.put(matDprWhite, box(frame(-3400.5 + dx, 4910.0, 0), 0, 0, 6.08, 0.42, 0.48, 10.2), fid);
    }
    // Twin architectural circular skylit oculi on East recessed valet wing (bright aluminum collar + reflective dark-teal skylight dome + spider ribs!)
    for (const ox of [-3388.2, -3378.8]) {
      LMK.put(matDprWhite,    new THREE.TorusGeometry(2.12, 0.24, 8, 24).rotateX(Math.PI * 0.5).translate(ox, 6.18, 4912.2), fid);
      LMK.put(matSencyTealG,  cyl(ox, 4912.2, 6.02, 0.24, 2.00, 2.00, 22), fid);
      LMK.put(matDprWhite,    box(frame(ox, 4912.2, 0), 0, 0, 6.22, 3.95, 0.08, 0.12), fid);
      LMK.put(matDprWhite,    box(frame(ox, 4912.2, Math.PI * 0.5), 0, 0, 6.22, 3.95, 0.08, 0.12), fid);
    }
    // Dark charcoal outer fascia trim & recessed glazed South Valet lobby threshold
    LMK.put(matSencyDarkGrn, box(frame(-3400.5, 4905.4, 0), 0, 0, -0.15, 22.0, 0.52, 2.4), fid);
    LMK.put(matLuxShop,      box(frame(-3400.5, 4905.0, 0), 0, 0,  0.35, 18.0, 4.85, 0.9), fid);
    for (const [bx, bz, dx] of [[-3414.5, 4917.8, -1.3], [-3380.5, 4917.8, 1.3], [-3406.0, 4919.0, -0.9], [-3389.5, 4919.0, 0.9]]) {
      LMK.put(matDprWhite, strutBetween(new THREE.Vector3(bx, -0.15, bz), new THREE.Vector3(bx + dx, 5.45, bz - 0.85), 0.28, 0.28), fid);
      LMK.put(matDprWhite, strutBetween(new THREE.Vector3(bx, -0.15, bz), new THREE.Vector3(bx - dx * 0.6, 5.45, bz - 0.85), 0.28, 0.28), fid);
      LMK.put(matAndesite, cyl(bx, bz, -0.15, 0.45, 0.52, 0.45, 10), fid);
    }
  });
  addDet('w1503119108', ({ fid, ring }) => {
    putOculusCanopy(ring, 5.15, 0.68, -3340.9, 4912.2, 3.1, matDprWhite, matPsCanopyGlass, matWarmAmber, matDprWhite, fid);
    LMK.put(matSencyDarkGrn, box(frame(-3340.9, 4906.2, 0), 0, 0, -0.15, 14.5, 0.48, 2.2), fid);
    LMK.put(matLuxShop,      box(frame(-3340.9, 4905.9, 0), 0, 0,  0.32, 11.2, 4.65, 0.8), fid);
    for (const bx of [-3347.8, -3334.0]) {
      LMK.put(matDprWhite, strutBetween(new THREE.Vector3(bx, -0.15, 4917.5), new THREE.Vector3(bx, 5.25, 4916.2), 0.26, 0.26), fid);
      LMK.put(matAndesite, cyl(bx, 4917.5, -0.15, 0.42, 0.46, 0.40, 10), fid);
    }
  });

  /* SCTV TOWER (`w1408408526` — 102 m, VERIFIED `SAT-SC-01/04/05`!):
     - Authentic quarter-lens NE-curved white parapet crown (ZERO fake 11.5 m vertical ski-ramp fin!)
     - 11 Sculpted `LatheGeometry` Parabolic Satellite Uplink Broadcast Dishes (3x3 gridded West deck + 2 larger East curve!)
     - TRUE 3D `SCTV` Orbital Emblem + Channel Letters (`put3DSctvMark`) on South, North & East! */
  addDet('w1408408526', ({ fid, cx, cz, ring }) => {
    const H = 102;
    const inCore = safeInset(ring, 0.52) || ring;
    LMK.put(matSencyTealG, ext([inCore], -0.15, H - 1.0), fid);
    for (let y = 30.0; y <= H - 3.0; y += 3.8) {
      LMK.put(matSencyAcp, ext([ring], y, y + 0.42), fid);
    }
    // Crisp white edge piers + sleek vertical aluminum mullions strictly inside OSM tower footprint!
    for (const e of edges(ring, 12)) {
      for (const t of [0.04, 0.96]) {
        LMK.put(matDprWhite, box(e.fr, t * e.l, 0.42, 26.5, 1.45, H - 25.5, 0.95), fid);
      }
      const nM = Math.max(4, Math.floor(e.l / 3.2));
      for (let k = 1; k < nM; k++) {
        LMK.put(matSencyAcp, box(e.fr, (k / nM) * e.l, 0.34, 28.0, 0.16, H - 29.0, 0.28), fid);
      }
    }
    // Authentic quarter-lens NE-curved architectural parapet crown (`+3.4 m`) enclosing open broadcast terrace!
    const bnd = putQuarterArcSailCrown(ring, H, 3.4, matDprWhite, matSencyTealG, matWarmAmber, fid, {
      minX: -3384.0, maxX: -3332.8, minZ: 4880.2, maxZ: 4905.0,
    }, 0.64, { curveCorner: 'NE', crownMode: 'broadcast', wallT: 1.2 });

    // Raised West steel broadcast equipment deck + 9 (3x3) + 2 larger (11 total) Sculpted Parabolic Dishes (`SAT-SC-05`!)
    LMK.put(matSencyLouver, box(frame(bnd.minX + 12.2, bnd.zMid + 1.2, 0), 0, 0, H + 0.24, 19.2, 0.34, 17.5), fid);
    for (let row = 0; row < 3; row++) {
      const dz = bnd.minZ + 6.2 + row * 6.0;
      for (let col = 0; col < 3; col++) {
        const dx = bnd.minX + 5.8 + col * 6.2;
        putParabolicDish(dx, H + 0.56, dz, 1.85 + ((row + col) % 2) * 0.22, 0.42, 0.54, matDprWhite, matDprIron, fid);
      }
    }
    // 2 larger parabolic uplink dishes + broadcast shelter on East curved deck (`SAT-SC-05`!)
    putParabolicDish(bnd.minX + 27.5, H + 0.26, bnd.minZ + 11.0, 2.35, 0.36, 0.50, matDprWhite, matDprIron, fid);
    putParabolicDish(bnd.minX + 36.2, H + 0.26, bnd.minZ + 15.8, 2.65, 0.30, 0.48, matDprWhite, matDprIron, fid);
    LMK.put(matSencyAcp, box(frame(bnd.minX + 28.5, bnd.minZ + 19.6, 0), 0, 0, H + 0.26, 7.2, 2.1, 4.2), fid);
    LMK.put(spireM, cyl(bnd.minX + 4.0, bnd.minZ + 4.0, H + 3.4, 9.5, 0.12, 0.04, 6), fid);

    // Authentic SCTV Tower South Porte-Cochere on 4 slender cylindrical columns + LOWER 3D `SCTV` + Orange Orb Canopy Logo
    // + Iconic Brushed-Silver Interlocking Loop Sculpture beneath canopy (1:1 May 2025 SV `step_101.png` & `step_55_shot_2.png`!)
    LMK.put(matDprWhite,      box(frame(-3358.0, 4908.8, 0), 0, 0, 5.25, 24.4, 0.62, 7.8), fid);
    LMK.put(matPsCream,       box(frame(-3358.0, 4908.8, 0), 0, 0, 5.86, 25.0, 0.16, 8.3), fid);
    LMK.put(matWarmAmber,     box(frame(-3358.0, 4908.8, 0), 0, 0, 5.14, 21.8, 0.10, 6.2), fid);
    LMK.put(matSencyDarkGrn,  box(frame(-3358.0, 4905.6, 0), 0, 0, -0.15, 24.0, 0.56, 2.2), fid);
    for (const sxCol of [-3367.5, -3361.2, -3354.8, -3348.5]) {
      LMK.put(matPsCream, cyl(sxCol, 4911.6, -0.15, 5.42, 0.28, 0.26, 12), fid);
    }
    // TRUE 3D blue `SCTV` + orange orbital disc standing proudly on top of the South Porte-Cochere fascia (`step_101.png`!)
    put3DSctvMark(LMK, mat3dSenBlue, mat3dSenBlue, mat3dSenOrange, mat3dSenRail, -3358.0, 6.08, 4912.55, 0, 1, 1.55, 0.28, fid, { embed: 0.22 });
    // Sculpted Brushed-Silver Interlocking Loop Sculpture standing beneath SCTV Porte-Cochere (`step_101.png`!)
    {
      const [scX, scZ] = [-3352.2, 4910.2];
      LMK.put(matSencyDarkGrn, cyl(scX, scZ, -0.15, 0.56, 1.35, 1.25, 16), fid);
      const gLoop1 = new THREE.TorusGeometry(1.55, 0.14, 10, 28);
      gLoop1.rotateY(0.28);
      gLoop1.translate(scX - 0.35, 2.25, scZ);
      LMK.put(matMirrorSilver, (gLoop1.index ? gLoop1.toNonIndexed() : gLoop1), fid);
      const gLoop2 = new THREE.TorusGeometry(1.18, 0.12, 10, 24);
      gLoop2.rotateY(-0.55);
      gLoop2.rotateZ(0.42);
      gLoop2.translate(scX + 0.42, 2.52, scZ + 0.15);
      LMK.put(matMirrorSilver, (gLoop2.index ? gLoop2.toNonIndexed() : gLoop2), fid);
    }

    // TRUE 3D `SCTV` Mark mounted flush on South, North & East upper facades!
    put3DSctvMark(LMK, mat3dSenSilver, mat3dSenBlue, mat3dSenOrange, mat3dSenRail, -3370.5, H - 5.2, 4905.22,  0,  1, 3.25, 0.50, fid, { embed: 0.48 });
    put3DSctvMark(LMK, mat3dSenSilver, mat3dSenBlue, mat3dSenOrange, mat3dSenRail, -3358.0, H - 5.2, 4880.02,  0, -1, 3.85, 0.52, fid, { embed: 0.48 });
    put3DSctvMark(LMK, mat3dSenSilver, mat3dSenBlue, mat3dSenOrange, mat3dSenRail, -3332.68, H - 5.2, 4891.5,  1,  0, 3.05, 0.46, fid, { embed: 0.48 });
    void cx; void cz;
  });

  /* PANIN TOWER SENAYAN CITY (`w1408408527` — 108 m, VERIFIED `SAT-SC-03` step_14.png!):
     - Bold alternating wide light-silver precast/ACP structural blades framing luminous emerald-jade glass curtain wall!
     - Authentic SE-curved quarter-lens crown with NW OPEN WHITE STRUCTURAL BEAM GRID + weathered dark SE deck!
     - TRUE 3D `PANIN` Peak Emblem & Channel Letters on North, South & East upper facades! */
  addDet('w1408408527', ({ fid, cx, cz, ring }) => {
    const H = 108;
    const inCore = safeInset(ring, 0.48) || ring;
    LMK.put(matPaninGreenG, ext([inCore], -0.15, H - 1.2), fid);
    for (let y = 12.0; y <= H - 3.0; y += 3.8) {
      LMK.put(matSencyAcp, ext([ring], y, y + 0.26), fid);
    }
    // Bold light-silver vertical architectural column piers across ALL faces (verified in `SAT-SC-03` parallax!)
    for (const e of edges(ring, 12)) {
      for (const u of [0.95, e.l - 0.95]) {
        LMK.put(matDprWhite, box(e.fr, u, 0.40, 7.6, 2.05, H - 6.2, 1.08), fid);
      }
      const nBay = Math.max(3, Math.floor((e.l - 4.0) / 5.4));
      for (let k = 1; k < nBay; k++) {
        const u = 2.0 + (k / nBay) * (e.l - 4.0);
        LMK.put(matSencyAcp, box(e.fr, u, 0.34, 7.6, 0.72, H - 8.4, 0.62), fid);
      }
      const nMul = Math.max(6, Math.floor((e.l - 4.0) / 2.2));
      for (let k = 1; k < nMul; k++) {
        const u = 2.0 + (k / nMul) * (e.l - 4.0);
        LMK.put(matSencyArcade, box(e.fr, u, 0.36, 7.6, 0.12, H - 9.0, 0.22), fid);
      }
    }
    // Authentic SE-curved quarter-lens crown with NW open structural grid (`SAT-SC-03`!)
    const bnd = putQuarterArcSailCrown(ring, H, 3.8, matDprWhite, matPaninGreenG, matWarmAmber, fid, null, 0, {
      curveCorner: 'SE', crownMode: 'grid', wallT: 1.25,
    });
    // Low white-parapet NW mechanical annex base outside Panin NW corner (`SAT-SC-03`)
    LMK.put(matDprWhite,    box(frame(-3333.5, 4755.5, 0), 0, 0, -0.15, 14.5, 6.2, 9.6), fid);
    LMK.put(matSencyDeckGr, box(frame(-3333.5, 4755.5, 0), 0, 0,  6.00, 12.8, 0.18, 7.8), fid);
    // Solid architectural brushed-silver crown sign band PROUD of vertical piers -> ZERO mullion slicing through `PANIN`!
    LMK.put(matSencyAcp, box(frame(-3304.4, bnd.minZ - 0.56, 0), 0, 0, H - 5.6, 36.0, 4.6, 0.62), fid);
    LMK.put(matSencyAcp, box(frame(-3304.4, bnd.maxZ + 0.56, 0), 0, 0, H - 5.6, 36.0, 4.6, 0.62), fid);
    LMK.put(matSencyAcp, box(frame(bnd.maxX + 0.56, bnd.zMid, 0), 0, 0, H - 5.6, 0.62, 4.6, 18.0), fid);
    put3DPaninMark(LMK, mat3dSenSilver, mat3dSenBlue, mat3dSenRail, -3304.4, H - 5.0, bnd.minZ - 0.90,  0, -1, 3.45, 0.48, fid, { embed: 0.28 });
    put3DPaninMark(LMK, mat3dSenSilver, mat3dSenBlue, mat3dSenRail, -3304.4, H - 5.0, bnd.maxZ + 0.90,  0,  1, 3.45, 0.48, fid, { embed: 0.28 });
    put3DPaninMark(LMK, mat3dSenSilver, mat3dSenBlue, mat3dSenRail, bnd.maxX + 0.90, H - 5.0, bnd.zMid,  1,  0, 2.55, 0.42, fid, { embed: 0.26 });
    void cx; void cz;
  });

  /* SENAYAN CITY RESIDENCE (`w1335039740` — 87.5 m, VERIFIED `SAT-SC-02` step_12.png!):
     - Deeply recessed private loggia balconies with frameless tinted-glass balustrades & warm limestone slabs
     - Authentic NE-curved quarter-lens crown with open ribbed structural pergola + stepped SW MEP notch (ZERO diving-board slab!)
     - Dedicated NW residential porte-cochere drop-off facing North access road! */
  addDet('w1335039740', ({ fid, ring }) => {
    const H = 87.5, penY = 78.0;
    const inRes = safeInset(ring, 0.72) || safeInset(ring, 0.48) || ring;
    LMK.put(matFairGlass, ext([inRes], -0.15, penY), fid);
    // Articulated podium base (y = 0..28 m): warm limestone horizontal stringcourses & recessed granite frames so lower shaft never reads blank!
    for (const yBase of [1.2, 5.6, 10.2, 14.8, 19.4, 24.0]) {
      LMK.put(matSencyStone, ext([safeInset(ring, 0.16) || ring], yBase, yBase + 0.72), fid);
    }
    // Crisp warm-white horizontal balcony slabs + deeply recessed tinted-glass balcony balustrades!
    for (let y = 28.0; y <= penY - 1.5; y += 3.45) {
      LMK.put(matPsCream, ext([ring], y, y + 0.56), fid);
      LMK.put(matSencyCanopyGl, hollowParapet(ring, y + 0.56, y + 1.48, -0.06, 0.14), fid);
    }
    for (const e of edges(ring, 6)) {
      for (const t of [0.05, 0.50, 0.95]) {
        LMK.put(matPsCream, box(e.fr, t * e.l, 0.36, 1.2, 1.15, penY - 1.2, 0.88), fid);
      }
    }
    // Recessed luxury penthouse zone (`78..87.5 m`) + precision flush NE-curved quarter-lens crown matching penthouse bounds (`ZERO overhang!`)
    const penRing = scaleR(ring, 0.92);
    LMK.put(matFairGlass, ext([penRing], penY, H - 1.0), fid);
    LMK.put(w1Champ,      hollowRim(ring, penY - 0.3, penY + 1.25, 0.99, 0.92), fid);
    putQuarterArcSailCrown(penRing, H, 3.2, matPsCream, matFairGlass, matWarmAmber, fid, null, 0, {
      curveCorner: 'NE', crownMode: 'ribbed', wallT: 1.10,
    });
    // Stepped SW mechanical & stair bulkhead notch (`SAT-SC-02`)
    LMK.put(matPsCream,     box(frame(-3422.5, 4785.5, 0), 0, 0, H - 0.5, 14.0, 2.4, 7.6), fid);
    LMK.put(matSencyLouver, box(frame(-3422.5, 4785.5, 0), 0, 0, H + 1.85, 11.8, 0.55, 5.8), fid);
    // NW residential entry glass porte-cochere facing North access road (`z = 4764..4768`) + warm lobby soffit
    LMK.put(matPsCream,       box(frame(-3412.0, 4765.8, 0), 0, 0, 4.9, 13.5, 0.42, 4.6), fid);
    LMK.put(matSencyCanopyGl, box(frame(-3412.0, 4765.8, 0), 0, 0, 5.32, 12.2, 0.12, 3.8), fid);
    LMK.put(matWarmAmber,     box(frame(-3412.0, 4765.8, 0), 0, 0, 4.78, 11.4, 0.10, 3.4), fid);
    for (const rxC of [-3417.5, -3406.5]) LMK.put(matPsCream, cyl(rxC, 4764.0, -0.15, 5.05, 0.22, 0.20, 8), fid);
  });

  /* STC SENAYAN (`w119772927` — 26.6 m, 1:1 VERIFIED Apr 2026 & May 2025 SV + 20m Satellite `step_142_shot_1`, `step_18_shot_1`, `step_30_shot_1`, `step_42_shot_3`, `step_61.png`, `step_89.png`, `step_114_shot_1`, `step_182_shot_1`, `step_90_shot_3`!):
     - Two-tone maroon (`matStcGranite`) + dusty-rose taupe (`matStcTaupe`) polished granite 2F podium w/ diagonal-mullion 2F ribbon windows, FUJISHOP.id red awning & McDonald's SW bay
     - Warm ivory-cream (`matPsCream`) + golden-ochre (`matStcOchre`) horizontally banded upper walls
     - Full-height recessed green-tinted glass West main atrium rising into arched/triangular pediment + terracotta gable crown + flanking full-height vertical glass slots + North & South atriums
     - Chamfered SW corner upper step-out + angled dark-framed Lightbridge LED videotron
     - TRUE Satellite-Verified Rooftop: T/Cross-shaped pitched terracotta-red ribbed roofs + NE Best Western cream pagoda cupola turret w/ terracotta pyramid cap & finial + flat cream/grey mechanical perimeter decks w/ grouped chiller banks (ZERO fake waffle skylight, ZERO fake blue sphere dome!)
     - REAL-WORLD 3D `STC / SENAYAN` (`put3DStcMark`: bold royal-blue `STC` + crimson red bar + white `SENAYAN`) on upper NW/South cornices + yellow/blue/red North Driveway Stepped Monument Totem & West parking sign!
     - Complete surroundings: 5 faceted dark Prisma LED pylons on maroon planters, Indonesian flagpole, SW twin-lane arched polycarbonate parking gatehouse, North amber barrel-vault parking gatehouse + zebra crossing + speed bumps + bamboo border, South moto parking corral & populated SE/North car lots! */
  addDet('w119772927', ({ fid, cx, cz, ring }) => {
    const H = 26.6;
    /* Strict 3-tier nested non-coplanar facade hierarchy (ZERO coplanar Z-fighting at any zoom or angle!):
       - Tier 0 (`ring`):     Outermost podium cornice ledge (y=8.30..8.62) & roof parapet (y=25.00..27.50)
       - Tier 1 (`bandRing`): Inset 0.18 m -> maroon granite plinth/frieze & 5 golden-ochre horizontal belt courses
       - Tier 2 (`wallRing`): Inset 0.36 m -> dusty-rose taupe podium recess & main ivory-cream upper wall shaft */
    const bandRing = safeInset(ring, 0.18) || ring;
    const wallRing = safeInset(ring, 0.36) || bandRing;
    const stcTrees  = (ctx.state.EXTRA_TREES = ctx.state.EXTRA_TREES || []);
    const stcShrubs = (window.__EXTRA_SHRUBS = window.__EXTRA_SHRUBS || []);

    // 1) Two-tone Maroon & Dusty-Rose Taupe Granite 2F Podium (`y = -0.15..8.62 m`, verified Apr 2026 `step_42_shot_3` & `step_30_shot_1`!)
    //    Strict non-overlapping vertical & radial tiers -> ZERO coplanar side or cap faces!
    LMK.put(matStcGranite,   ext([bandRing], -0.15, 2.95), fid);
    LMK.put(matStcTaupe,     ext([wallRing],  2.95, 5.65), fid);
    LMK.put(matStcGranite,   ext([bandRing],  5.65, 8.30), fid);
    LMK.put(matSencyDarkGrn, ext([ring],      8.30, 8.62), fid); // crisp overhanging podium cornice ledge (+0.18m proud of bandRing)
    // 2F dark-framed ribbon window band with diagonal architectural cross-mullions along NW West bay (`step_30_shot_1`!)
    // Front glass at x=-3220.72 (>= 0.58 m clear of wallRing -3220.14 & >= 0.40 m clear of bandRing -3220.32 -> ZERO w1PO fight!)
    const fRib = frame(-3220.52, 4872.0, 0);
    LMK.put(matSencyTealG,   box(fRib, -0.02, 0, 4.48, 0.36, 2.24, 14.8), fid);
    LMK.put(matSencyDarkGrn, box(fRib, -0.22, 0, 4.30, 0.28, 0.18, 15.1), fid);
    LMK.put(matSencyDarkGrn, box(fRib, -0.22, 0, 6.72, 0.28, 0.18, 15.1), fid);
    for (let dz = -6.8; dz <= 6.9; dz += 1.7) {
      LMK.put(matDprWhite, box(fRib, -0.28, dz, 4.48, 0.12, 2.24, 0.10), fid);
      LMK.put(matDprWhite, strutBetween(
        new THREE.Vector3(-3220.84, 4.52, 4872.0 + dz - 0.72),
        new THREE.Vector3(-3220.84, 6.68, 4872.0 + dz + 0.72),
        0.07, 0.07
      ), fid);
    }
    // FUJISHOP.id red fabric storefront awning on NW ground bay (`step_30_shot_1` & `step_114_shot_1`) + McDonald's SW bay + Best Western pylon (`step_182_shot_1`)!
    const fFuji = frame(-3221.45, 4871.5, 0);
    LMK.put(mat3dSenRed,    box(fFuji, 0, 0, 3.10, 1.95, 0.72, 6.4), fid);
    LMK.put(matSencyDarkGrn, box(fFuji, 0.45, 0, 0.20, 1.10, 2.90, 6.2), fid);
    // SW McDonald's red fascia + golden-yellow `M` totem + white-and-blue `Best Western Senayan` pylon (`step_182_shot_1`!)
    LMK.put(mat3dSenRed,    box(frame(-3218.2, 4908.0, 0), 0, 0, 3.85, 0.62, 0.85, 7.6), fid);
    LMK.put(matDprWhite,    box(frame(-3220.8, 4914.5, 0), 0, 0, -0.15, 0.62, 5.15, 1.45), fid);
    LMK.put(mat3dSenBlue,   cyl(-3221.18, 4914.5, 3.85, 0.16, 0.44, 0.44, 14), fid); // Best Western blue circular crest
    LMK.put(matSencyDarkGrn, box(frame(-3220.8, 4916.4, 0), 0, 0, -0.15, 0.36, 3.65, 0.75), fid);
    LMK.put(matStcYellow,   box(frame(-3221.08, 4916.4, 0), 0, 0, 2.75, 0.42, 0.68, 0.68), fid); // McDonald's golden sign crest

    // 2) Warm Ivory-Cream (`matPsCream` on `wallRing`) & Golden-Ochre (`matStcOchre` on `bandRing`, +0.18 m proud!)
    //    Stops cleanly at H - 1.60 = 25.00 m strictly below putCleanRoof parapet (25.00..27.50 on outer `ring`) -> ZERO coplanar Z-fighting!
    const parBotY = H - 1.60;
    LMK.put(matPsCream, ext([wallRing], 8.62, parBotY), fid);
    for (const [y0, y1] of [[9.8, 11.4], [13.5, 15.1], [17.2, 18.8], [20.9, 22.5], [23.85, parBotY - 0.05]]) {
      LMK.put(matStcOchre, ext([bandRing], y0, y1), fid);
    }
    // Crisp outward-projecting stepped vertical pilasters framing all 4 elevations (verified outward via `e.fr.v`, clear of sign fascias!)
    for (const e of edges(ring, 10)) {
      const emx = (e.a[0] + e.b[0]) * 0.5, emz = (e.a[1] + e.b[1]) * 0.5;
      const outV = ((emx - cx) * e.fr.v[0] + (emz - cz) * e.fr.v[1] >= 0) ? 1 : -1;
      const nPil = Math.max(2, Math.floor(e.l / 12.0));
      for (let k = 0; k <= nPil; k++) {
        const s = (k / nPil) * e.l;
        const [px, pz] = e.fr.P(s, 0);
        // Skip pilasters passing behind upper West or South `STC / SENAYAN` sign fascia plaques
        if (px < -3219.5 && pz > 4868.5 && pz < 4880.0) continue;
        if (pz > 4921.0 && px > -3187.5 && px < -3175.5) continue;
        LMK.put(matStcOchre, box(e.fr, s, 0.06 * outV, 8.64, 1.05, parBotY - 8.68, 0.52), fid);
      }
    }

    // 3) FULL-HEIGHT RECESSED DARK GREEN-BRONZE GLASS ATRIUM BAYS + ARCHED/TRIANGULAR WEST PEDIMENT + FLANKING VERTICAL SLOTS (`step_18_shot_1`!)
    // A) Main West Central Glass Curtain-Wall Atrium (`z = 4880.5..4895.5, y = 6.5..28.8 m`, front face -3220.75 -> >= 0.61m clear of wallRing!)
    const fAtrW = frame(-3219.45, 4888.0, 0);
    LMK.put(matSencyTealG,  box(fAtrW, 0.0,  0,  6.5, 2.6, 22.2, 14.2), fid);
    LMK.put(matPsCream,     box(fAtrW, -0.95, -7.85, 8.64, 1.55, 19.6, 1.55), fid); // left flanking stepped cream pilaster tower
    LMK.put(matPsCream,     box(fAtrW, -0.95,  7.85, 8.64, 1.55, 19.6, 1.55), fid); // right flanking stepped cream pilaster tower
    for (let yM = 9.0; yM <= 27.6; yM += 2.6) {
      LMK.put(matDprWhite, box(fAtrW, -1.38, 0, yM, 0.16, 0.14, 13.8), fid);
    }
    for (let dzM = -5.4; dzM <= 5.5; dzM += 2.7) {
      LMK.put(matSencyDarkGrn, box(fAtrW, -1.42, dzM, 6.8, 0.18, 21.8, 0.16), fid);
    }
    // B) Iconic flanking full-height narrow vertical dark-glass stair/window slots on West wall (`z = 4868.5` & `z = 4901.8`, `step_18_shot_1`!)
    for (const [sx, sz, sw] of [[-3220.42, 4868.5, 2.6], [-3218.22, 4901.8, 2.8]]) {
      LMK.put(matSencyTealG,   box(frame(sx, sz, 0), 0, 0, 8.64, 0.80, 16.3, sw), fid);
      for (let ys = 10.6; ys <= 23.8; ys += 2.6) {
        LMK.put(matDprWhite, box(frame(sx - 0.48, sz, 0), 0, 0, ys, 0.14, 0.14, sw + 0.12), fid);
      }
    }
    // C) North Secondary / Best Western Glass Curtain-Wall Atrium (`z = 4860.4`, `step_61.png`!) & South Glass Atrium (`z = 4922.5`, `step_89.png`!)
    LMK.put(matSencyTealG, box(frame(-3188.0, 4860.35, 0), 0, 0, 6.5, 11.4, 18.4, 0.96), fid);
    for (let yN = 9.2; yN <= 23.8; yN += 2.8) LMK.put(matDprWhite, box(frame(-3188.0, 4859.78, 0), 0, 0, yN, 11.4, 0.14, 0.18), fid);
    LMK.put(matSencyTealG, box(frame(-3168.0, 4922.45, 0), 0, 0, 8.64, 10.2, 16.3, 0.96), fid);
    // South facade massive clean white architectural billboard frame w/ non-overlapping top & bottom trim bars (`step_89.png`!)
    LMK.put(matDprWhite,    box(frame(-3190.0, 4922.88, 0), 0, 0, 12.20, 24.5, 9.60, 0.56), fid);
    LMK.put(matSencyArcade, box(frame(-3190.0, 4923.02, 0), 0, 0, 11.86, 24.8, 0.34, 0.72), fid);
    LMK.put(matSencyArcade, box(frame(-3190.0, 4923.02, 0), 0, 0, 21.80, 24.8, 0.34, 0.72), fid);

    // D) Chamfered SW Corner Upper Stepped Cornice + Angled Lightbridge LED Videotron (`step_182_shot_1` & `step_18_shot_1`!)
    //    OSM chamfer `[-3218, 4910] -> [-3207, 4922]`: `+v = (-0.737, +0.676)` points OUTWARD (SW)!
    //    Step all layers strictly along `+v` with >= 0.12 m physical separation -> ZERO inward burial & ZERO Z-fighting!
    const fSwCh = frame(-3212.5, 4916.0, Math.atan2(12.0, 11.0));
    LMK.put(matStcOchre,     box(fSwCh, 0, 0.42, 22.8, 14.5, 2.18, 1.45), fid); // upper stepped-out SW cornice overhang (`+1.145m` proud!)
    LMK.put(matSencyDarkGrn, box(fSwCh, -3.2, 1.18, 23.4, 2.2, 1.25, 0.16), fid);
    LMK.put(matSencyDarkGrn, box(fSwCh,  3.2, 1.18, 23.4, 2.2, 1.25, 0.16), fid);
    // Beveled black steel LED screen housing (`+0.02..+1.02`) -> dark bezel (`+1.04..+1.20`) -> blue display face (`+1.22..+1.34`)
    LMK.put(matSencyArcade,  box(fSwCh, 0, 0.52, 10.6, 12.8, 7.6, 1.00), fid);
    LMK.put(matSencyLedDark, box(fSwCh, 0, 1.12, 11.1, 11.6, 6.5, 0.16), fid);
    LMK.put(mat3dSenBlue,    box(fSwCh, 0, 1.28, 11.8, 10.6, 5.1, 0.12), fid);

    // 4) CANTILEVERED TRANSLUCENT-GRID STEEL-TRUSS WEST MAIN PORTE-COCHERE (`step_30.png` & `step_114_shot_1`!)
    //    Wide maroon granite steps + diagonal tension tie-rods + verified road-clear columns (`-3221.4, 4880.6/4895.4`) + Merah-Putih flagpole!
    const fStcP = frame(-3223.2, 4888.0, 0);
    LMK.put(matStcGranite,    box(fStcP, 2.4, 0, -0.15, 3.8, 0.68, 18.4), fid);
    LMK.put(matStcTaupe,      box(fStcP, 1.6, 0,  0.54, 2.2, 0.24, 17.6), fid);
    LMK.put(matSencyArcade,   box(fStcP, 0.0, 0,  6.46, 7.4, 0.44, 18.2), fid);
    LMK.put(matSencyCanopyGl, box(fStcP, 0.0, 0,  6.94, 6.8, 0.14, 17.2), fid); // +4 cm cleanly above dark frame (zero 1cm graze!)
    LMK.put(matWarmAmber,     box(fStcP, 0.0, 0,  6.32, 6.2, 0.10, 16.0), fid);
    for (let dzB = -7.2; dzB <= 7.3; dzB += 3.6) {
      LMK.put(matSencyArcade, box(fStcP, 0.0, dzB, 6.18, 7.2, 0.24, 0.18), fid); // visible ceiling truss ribs cleanly below slab
      // Diagonal structural tension tie-rods anchored into maroon granite podium (`step_30.png` & `step_61.png`!)
      LMK.put(matMirrorSilver, tubeBetween(
        new THREE.Vector3(-3220.2, 10.2, 4888.0 + dzB),
        new THREE.Vector3(-3226.4,  6.95, 4888.0 + dzB),
        0.048, 6
      ), fid);
    }
    for (const czCol of [4880.6, 4895.4]) {
      LMK.put(matStcGranite, cyl(-3221.4, czCol, -0.15, 0.72, 0.42, 0.38, 10), fid);
      LMK.put(matMirrorSilver, cyl(-3221.4, czCol, 0.57, 5.90, 0.26, 0.24, 10), fid);
    }
    // North Secondary Best Western Cantilevered Glass-Grid Canopy + stainless ramp rails (`step_61.png`!)
    const fStcN = frame(-3188.0, 4858.0, 0);
    LMK.put(matSencyArcade,   box(fStcN, 0, 0, 5.45, 11.8, 0.38, 4.6), fid);
    LMK.put(matSencyCanopyGl, box(fStcN, 0, 0, 5.87, 11.0, 0.12, 4.0), fid);
    for (const dxN of [-4.2, 0, 4.2]) {
      LMK.put(matMirrorSilver, tubeBetween(
        new THREE.Vector3(-3188.0 + dxN, 8.85, 4860.4),
        new THREE.Vector3(-3188.0 + dxN, 5.88, 4856.0),
        0.045, 6
      ), fid);
    }

    // 5) TRUE SATELLITE-VERIFIED ROOFTOP (`step_142_shot_1` & `step_90_shot_3` — ZERO fake waffle skylight & ZERO fake blue sphere dome!)
    //    Flat light-grey/cream perimeter concrete mechanical deck + T/Cross-shaped pitched terracotta-red ribbed roofs
    //    + Iconic NE Best Western cream square turret cupola crowned w/ tiered terracotta pyramid roof & spire finial!
    //    (Strict CCW winding `[minX,maxZ] -> [maxX,maxZ] -> [maxX,minZ] -> [minX,minZ]` so outward normals face sky!)
    const ryStc = putCleanRoof(ring, H, matPsCream, matSencyDeckLt, fid, 0.90, 1.35, 0.0);
    const ccwRect = (x0, z0, x1, z1) => [[x0, z1], [x1, z1], [x1, z0], [x0, z0]];
    // A) Central N-S Pitched Terracotta-Red Atrium Roof (`x = -3204..-3164, z = 4872..4914`)
    const rMainCore = ccwRect(-3204.0, 4872.0, -3164.0, 4914.0);
    LMK.put(matPsCream, ext([rMainCore], ryStc, ryStc + 1.40), fid);
    LMK.put(matTerra,   polyLimasan(rMainCore, ryStc + 1.40, 4.6, 0.40, 6.0, 14.0), fid);
    // B) West Gable Terracotta Crown projecting forward over Main West Glass Atrium (`x = -3220.4..-3204.0, z = 4880..4896`, `step_18_shot_1`!)
    const rWestGable = ccwRect(-3220.4, 4880.2, -3204.0, 4895.8);
    LMK.put(matPsCream, ext([rWestGable], ryStc, ryStc + 1.90), fid);
    LMK.put(matTerra,   polyLimasan(rWestGable, ryStc + 1.90, 3.4, 0.35, 1.8, 12.0), fid);
    // C) North Wing Pitched Terracotta Roof (`x = -3208..-3176, z = 4862.5..4872.0`, `step_142_shot_1`!)
    const rNorthWing = ccwRect(-3208.0, 4862.5, -3176.0, 4872.0);
    LMK.put(matTerra, polyLimasan(rNorthWing, ryStc + 0.85, 2.8, 0.32, 3.0, 10.0), fid);
    // D) East Wing Pitched Terracotta Roof (`x = -3164..-3145.5, z = 4873.0..4913.0`, stepped cleanly inset 1.0 m -> ZERO coplanar gable overlap!)
    const rEastWing = ccwRect(-3164.0, 4873.0, -3145.5, 4913.0);
    LMK.put(matPsCream, ext([rEastWing], ryStc, ryStc + 1.20), fid);
    LMK.put(matTerra,   polyLimasan(rEastWing, ryStc + 1.20, 3.6, 0.36, 4.0, 14.0), fid);
    // E) Iconic NE / Best Western Square Cream Cupola Turret + Tiered Terracotta Pyramidal Pagoda Roof & Finial (`-3155.5, 4864.5`, `step_142_shot_1` & `step_90_shot_3`!)
    const [cupX, cupZ] = [-3155.5, 4864.5];
    const rCupBase = ccwRect(cupX - 6.8, cupZ - 6.4, cupX + 6.8, cupZ + 6.4);
    const rCupTop  = ccwRect(cupX - 5.2, cupZ - 5.0, cupX + 5.2, cupZ + 5.0);
    const rCupCorn = ccwRect(cupX - 5.45, cupZ - 5.25, cupX + 5.45, cupZ + 5.25);
    LMK.put(matPsCream,     ext([rCupBase], ryStc, ryStc + 3.20), fid);
    LMK.put(matStcOchre,    ext([rCupTop],  ryStc + 3.20, ryStc + 5.72), fid);
    LMK.put(matSencyTealG,  box(frame(cupX, cupZ, 0), 0, 0, ryStc + 3.6, 10.8, 1.55, 8.2), fid);
    LMK.put(matDprWhite,    ext([rCupCorn], ryStc + 5.72, ryStc + 6.08), fid); // +0.25m projecting cornice, strictly above ochre!
    LMK.put(matTerra,       polyLimasan(rCupCorn, ryStc + 6.08, 3.6, 0.45, 2.2, 2.2), fid);
    LMK.put(spireM,         cyl(cupX, cupZ, ryStc + 9.4, 2.8, 0.14, 0.04, 6), fid);
    // F) Perimeter Flat Mechanical Roof Decks w/ Grouped Chiller/AHU Condenser Banks & Stair Penthouses (`step_142_shot_1`!)
    roofProps.putRoofMepYard(-3211.0, 4906.0, 0, ryStc + 0.04, 11.5, 11.0, { screenMat: matPsCream, screenH: 1.95, fid });
    roofProps.putRoofMepYard(-3182.0, 4918.2, 0, ryStc + 0.04, 24.0,  6.2, { screenMat: matPsCream, screenH: 1.75, withBulkhead: false, fid });
    roofProps.putRoofMepYard(-3168.5, 4862.5, 0, ryStc + 0.04, 10.5,  7.5, { screenMat: matPsCream, screenH: 1.85, withBulkhead: false, fid });

    // 6) REAL-WORLD 3D `STC / SENAYAN` BRAND SIGNAGE (`put3DStcMark` — 1:1 Apr 2026 `step_42_shot_3`, `step_153_shot_1`, `step_30_shot_1`, `step_89.png`!)
    // A) Upper NW West Cream Wall Cornice (`-3220.86, 22.05, 4874.2`, facing `-X`, mounted cleanly proud of `bandRing` -3220.32!)
    LMK.put(matPsCream, box(frame(-3220.48, 4874.2, 0), 0, 0, 21.4, 0.72, 4.3, 10.6), fid);
    put3DStcMark(LMK, mat3dSenBlue, mat3dSenRed, mat3dSenSilver, null, -3220.86, 22.05, 4874.2, -1, 0, 2.25, 0.36, fid, { embed: 0.36 });
    // B) Upper South Parapet Facing Jl. Hang Lekir I (`-3181.5, 22.25, 4922.67`, facing `+Z`, cleanly proud of `bandRing` 4922.05!)
    LMK.put(matPsCream, box(frame(-3181.5, 4922.25, 0), 0, 0, 21.6, 10.2, 4.0, 0.80), fid);
    put3DStcMark(LMK, mat3dSenBlue, mat3dSenRed, mat3dSenSilver, null, -3181.5, 22.25, 4922.67, 0, 1, 2.05, 0.34, fid, { embed: 0.36 });
    // C) Iconic Stepped Yellow/Blue/Red `STC SENAYAN` North Driveway Monument Totem (`-3219.5, 4850.5`, verified `step_153_shot_1` & `step_90_shot_3`!)
    {
      const fTotN = frame(-3219.5, 4850.5, 0);
      LMK.put(matStcGranite, box(fTotN, 0, 0, -0.15, 1.35, 1.25, 4.4), fid);
      LMK.put(matPsCream,    box(fTotN, 0, 0,  1.10, 1.05, 2.10, 3.8), fid);
      LMK.put(matStcGranite, box(fTotN, 0, 0,  3.20, 1.15, 0.32, 4.1), fid);
      LMK.put(matStcYellow,  box(fTotN, 0, 0,  3.52, 0.92, 2.95, 4.35), fid);
      put3DStcMark(LMK, mat3dSenBlue, mat3dSenRed, mat3dSenSilver, null, -3219.98, 4.05, 4850.5, -1, 0, 1.15, 0.16, fid, { embed: 0.12 });
      put3DStcMark(LMK, mat3dSenBlue, mat3dSenRed, mat3dSenSilver, null, -3219.02, 4.05, 4850.5,  1, 0, 1.15, 0.16, fid, { embed: 0.12 });
    }
    // D) Roadside White Rounded `STC SENAYAN` Parking Entrance Sign beside Main Steps (`-3221.2, 4892.0`, 1:1 Apr 2026 `step_42_shot_3`!)
    {
      const fBoard = frame(-3221.0, 4892.2, 0);
      LMK.put(matDprWhite, box(fBoard, 0, 0, 0.40, 0.24, 2.25, 2.05), fid);
      put3DStcMark(LMK, mat3dSenBlue, mat3dSenRed, mat3dSenSilver, null, -3221.14, 1.38, 4892.2, -1, 0, 0.58, 0.09, fid, { embed: 0.08, subScale: 0.36 });
    }
    void cx; void cz;

    // 7) 5 FACETED ANGLED DARK-GREY DIGITAL `PRISMA / FUTUREOOH` LED PYLONS + MAROON PLANTERS + HEDGE + PALMS + MERAH-PUTIH FLAGPOLE
    //    Preserves ALL exact verified road-clear coordinates (`-3221.6, 4868/4878`, `-3220.4, 4896/4904/4910`, flagpole `-3221.5, 4865.0`)!
    // Continuous maroon granite planter strip + clipped emerald boxwood hedge along STC West frontage (`step_114_shot_1`!)
    for (const [z0H, z1H, hx] of [[4865.5, 4880.0, -3221.6], [4895.5, 4912.5, -3220.5]]) {
      const zMid = (z0H + z1H) * 0.5, zLen = z1H - z0H;
      LMK.put(matStcGranite, box(frame(hx, zMid, 0), 0, 0, -0.15, 1.35, 0.72, zLen), fid);
      LMK.put(matHedgeGrn,   box(frame(hx, zMid, 0), 0, 0,  0.58, 1.05, 0.16, zLen - 0.3), fid);
      for (let zs = z0H + 1.0; zs <= z1H - 0.8; zs += 2.2) {
        stcShrubs.push([hx, 0.74, zs, 0, 1.35, 0.92, 2.25, 0.18, 0.50, 0.18, 'shrub']);
      }
    }
    for (const [tx, tz] of [[-3221.6, 4868.0], [-3221.6, 4878.0], [-3220.4, 4896.0], [-3220.4, 4904.0], [-3220.4, 4910.0]]) {
      const fPr = frame(tx, tz, 0);
      LMK.put(matStcGranite,  box(fPr, 0, 0, -0.15, 0.82, 0.68, 1.48), fid);
      LMK.put(matSencyArcade, box(fPr, 0, 0,  0.54, 0.42, 4.42, 1.32), fid);
      LMK.put(matDprWhite,    box(fPr, -0.26, 0, 1.35, 0.12, 2.95, 1.12), fid); // illuminated digital ad face (`+11 cm` proud!)
      LMK.put(matWarmAmber,   box(fPr, -0.27, 0, 4.45, 0.12, 0.24, 1.12), fid);
      LMK.put(matSencyArcade, box(fPr, 0, 0,  4.96, 0.48, 0.22, 1.38), fid);
    }
    // Tall flagpole + Indonesian Merah-Putih flag banner (`step_114_shot_1`!)
    LMK.put(spireM,      cyl(-3221.5, 4865.0, -0.15, 12.0, 0.08, 0.04, 6), fid);
    LMK.put(mat3dSenRed, box(frame(-3221.5, 4865.9, 0), 0, 0, 10.65, 0.06, 0.65, 1.85), fid);
    LMK.put(matDprWhite, box(frame(-3221.5, 4865.9, 0), 0, 0, 10.00, 0.06, 0.65, 1.85), fid);

    // 8) COMPLETE STC SURROUNDINGS: SW TWIN-LANE GATEHOUSE + NORTH AMBER BARREL-VAULT GATEHOUSE + POPULATED NORTH & SOUTH/EAST LOTS!
    // A) SW Two-Lane Arched Polycarbonate Parking Gatehouse (`-3214.0, 4925.5`, 1:1 `step_182_shot_1`!)
    {
      const fSwG = frame(-3214.0, 4925.5, 0);
      LMK.put(matDprWhite,     box(fSwG, -1.6, 0.0, -0.15, 1.85, 2.65, 1.65), fid); // white security booth
      LMK.put(mat3dSenBlue,    box(fSwG, -1.6, 0.0,  0.15, 1.96, 0.65, 1.76), fid); // blue lower booth stripe
      LMK.put(mat3dSenOrange,  box(fSwG, -1.6, 0.0,  2.50, 2.25, 0.22, 2.05), fid); // orange roof fascia
      for (const dzL of [-2.2, 2.2]) {
        LMK.put(matDprWhite,      box(fSwG, 1.2, dzL, 3.25, 4.6, 0.14, 3.2), fid);
        LMK.put(matSencyCanopyGl, box(fSwG, 1.2, dzL, 3.42, 4.4, 0.08, 3.0), fid);
        for (const dxP of [-0.8, 3.2]) {
          LMK.put(matDprWhite, cyl(-3214.0 + dxP, 4925.5 + dzL - 1.35, -0.15, 3.40, 0.08, 0.08, 6), fid);
          LMK.put(matDprWhite, cyl(-3214.0 + dxP, 4925.5 + dzL + 1.35, -0.15, 3.40, 0.08, 0.08, 6), fid);
        }
        // Orange-white striped boom barrier (`palang parkir`, `step_182_shot_1`!)
        LMK.put(mat3dSenOrange, box(fSwG, 0.2, dzL - 1.2, 0.08, 0.38, 1.05, 0.38), fid);
        LMK.put(matDprWhite,    box(fSwG, 0.2, dzL + 0.1, 0.96, 0.10, 0.10, 2.65), fid);
        LMK.put(mat3dSenRed,    box(fSwG, 0.2, dzL - 0.5, 0.95, 0.14, 0.12, 0.65), fid);
        LMK.put(mat3dSenRed,    box(fSwG, 0.2, dzL + 0.7, 0.95, 0.14, 0.12, 0.65), fid);
      }
    }
    // B) North Cobblestone Driveway + Curved Amber-Polycarbonate Barrel-Vault Parking Gatehouse + Zebra Crossing + Speed Bumps (`step_61.png`, `step_65.png`!)
    {
      // Interlocking herringbone grey paver apron spanning North driveway (`x = -3218..-3156, z = 4844..4853.5`)
      LMK.put(matSencyDeckGr, box(frame(-3187.0, 4848.8, 0), 0, 0, -0.06, 62.0, 0.22, 9.6), fid);
      // Bold white zebra crosswalk + yellow-black modular speed bumps cleanly proud on 0.302m driveway (`x = -3184..-3180`, `step_61.png`!)
      for (let dz = -3.2; dz <= 3.3; dz += 1.05) {
        LMK.put(matDprWhite, box(frame(-3184.5, 4848.5 + dz, 0), 0, 0, 0.314, 3.4, 0.02, 0.52), fid);
      }
      for (let dz = -3.4; dz <= 3.5; dz += 0.85) {
        LMK.put(Math.round(dz * 2) % 2 === 0 ? matStcYellow : matKanstinBlkS, box(frame(-3187.8, 4848.5 + dz, 0), 0, 0, 0.302, 0.48, 0.08, 0.80), fid);
      }
      // Curved amber-brown translucent polycarbonate barrel-vault canopy spanning North Parking Gatehouse (`-3172.0, 4848.5`, `step_61.png`!)
      const [gxN, gzN] = [-3172.0, 4848.5];
      for (const dzP of [-4.4, 0.0, 4.4]) {
        for (const dxP of [-4.8, 0.0, 4.8]) {
          LMK.put(matDprWhite, cyl(gxN + dxP, gzN + dzP, -0.15, 3.65, 0.11, 0.10, 6), fid);
        }
      }
      const gVault = new THREE.CylinderGeometry(5.2, 5.2, 11.2, 16, 1, true, -Math.PI * 0.34, Math.PI * 0.68);
      gVault.rotateZ(Math.PI * 0.5);
      gVault.scale(1.0, 0.36, 1.0);
      gVault.translate(gxN, 2.35, gzN);
      LMK.put(matStcAmberPoly, (gVault.index ? gVault.toNonIndexed() : gVault), fid);
      // Beige & maroon North cashier booths + boom gates (`step_61.png`!)
      for (const dzB of [-2.1, 2.1]) {
        LMK.put(matStcGranite, box(frame(gxN, gzN + dzB, 0), 0, 0, 0.18, 2.24, 0.85, 1.40), fid);
        LMK.put(matPsCream,    box(frame(gxN, gzN + dzB, 0), 0, 0, 1.03, 2.10, 1.50, 1.25), fid);
        LMK.put(mat3dSenRed,   box(frame(gxN + 2.2, gzN + dzB, 0), 0, 0, 0.96, 0.10, 0.10, 2.45), fid);
      }
      // Landscaped North median divider strip (`z = 4834..4841, x = -3204..-3154`) w/ clipped hedges, palms/ketapang, parked cars & vintage lamps!
      LMK.put(matSencyDarkGrn, box(frame(-3179.0, 4837.5, 0), 0, 0, -0.15, 48.0, 0.52, 5.2), fid);
      LMK.put(matHedgeGrn,     box(frame(-3179.0, 4837.5, 0), 0, 0,  0.38, 46.5, 0.14, 4.4), fid);
      for (let nx = -3200.0, ni = 0; nx <= -3158.0; nx += 7.0, ni++) {
        stcShrubs.push([nx, 0.44, 4837.5, 0, 3.2, 0.95, 2.8, 0.18, 0.50, 0.18, 'shrub']);
        if (ni % 2 === 0) stcTrees.push([nx, 4837.5, ni % 4 === 0 ? 3 : 11, 0.84, 0.45, 2, 0.14]);
        // Warm streetlamp along North driveway median (`step_30_shot_1` & `step_65.png`!)
        if (ni % 2 === 1) {
          LMK.put(matSencyArcade, cyl(nx, 4839.4, -0.15, 6.2, 0.08, 0.06, 6), fid);
          LMK.put(matWarmAmber,   box(frame(nx, 4840.2, 0), 0, 0, 6.02, 0.45, 0.12, 1.25), fid);
        }
      }
      // Dense bamboo screen hedge along NE Best Western border (`x = -3148, z = 4838..4854`, verified `step_65.png`!)
      for (let bz = 4840.0; bz <= 4852.0; bz += 3.0) {
        stcShrubs.push([-3146.5, 0.35, bz, 0, 1.6, 3.4, 2.8, 0.16, 0.46, 0.18, 'shrubGrass']);
      }
      // Populated NW North-Driveway angled parking bays (`x = -3212..-3192, z = 4856.5`) + 3 signature compact Foxtail/Royal Palms fronting FUJISHOP.id (`step_30_shot_1`!)
      const nwCarPal = [matSencyDarkGrn, matDprWhite, matSencyAcp, mat3dSenBlue];
      for (let nxC = -3211.0, ci = 0; nxC <= -3193.0; nxC += 3.4, ci++) {
        if (ci === 2) continue;
        const fcN = frame(nxC, 4856.5, Math.PI * 0.5 + 0.25);
        LMK.put(matSencyDarkGrn, box(fcN, 0, 0, 0.24, 4.25, 0.40, 1.72), fid);
        LMK.put(nwCarPal[ci % nwCarPal.length], box(fcN, 0, 0, 0.54, 4.18, 0.52, 1.68), fid);
        LMK.put(nwCarPal[ci % nwCarPal.length], box(fcN, -0.20, 0, 1.04, 2.15, 0.46, 1.48), fid);
      }
    }

    // C) POPULATED STC SOUTH MOTORCYCLE CORRAL & SOUTH/EAST SURFACE CAR PARKING LOT (`x = -3192..-3148, z = 4924..4972`, 1:1 `step_89.png` & `step_142_shot_1`!)
    {
      const putStcCar = (px, pz, yaw, bodyMat) => { parkVehicle(ctx, px, pz, -yaw, 0.31); };
      const putStcMoto = (mx, mz, yaw, bodyMat) => {
        const fm = frame(mx, mz, yaw);
        LMK.put(matSencyDarkGrn, box(fm, 0, 0, 0.24, 1.65, 0.46, 0.54), fid);
        LMK.put(bodyMat,         box(fm, 0.12, 0, 0.62, 1.15, 0.42, 0.58), fid);
      };
      // South Motorcycle Parking Corral along STC South Wall (`z = 4924.5..4932.0`, `step_89.png`!):
      // Blue-white metal moto shed + yellow chain bollards + dense parked scooters/motorcycles!
      for (const mxSh of [-3184.0, -3166.0]) {
        LMK.put(matDprWhite,  box(frame(mxSh, 4925.4, 0), 0, 0, 2.45, 11.5, 0.14, 3.4), fid);
        LMK.put(mat3dSenBlue, box(frame(mxSh, 4927.1, 0), 0, 0, 2.35, 11.6, 0.22, 0.14), fid);
        for (const dxC of [-5.2, 0, 5.2]) LMK.put(matDprWhite, cyl(mxSh + dxC, 4927.0, -0.15, 2.60, 0.07, 0.07, 6), fid);
      }
      const motoMats = [matSencyDarkGrn, matDprWhite, mat3dSenRed, mat3dSenBlue, matSencyAcp];
      for (let mx = -3189.0, mi = 0; mx <= -3156.0; mx += 1.45, mi++) {
        if (mi % 7 === 3) continue; // walkway gap
        putStcMoto(mx, 4925.8, Math.PI * 0.5, motoMats[mi % motoMats.length]);
        if (mi % 2 === 0) putStcMoto(mx + 0.3, 4929.8, -Math.PI * 0.5, motoMats[(mi + 2) % motoMats.length]);
      }
      // Yellow-white motorcycle corral chain bollards (`step_89.png`!)
      for (let bx = -3188.0; bx <= -3156.0; bx += 4.0) {
        LMK.put(matStcYellow, cyl(bx, 4931.6, -0.15, 1.05, 0.06, 0.06, 6), fid);
      }

      // SE Surface Car Parking Bays (`x = -3189..-3156, z = 4933..4969`) aligned with OSM `w903658396/397/398`!
      // Clean concrete wheel stops, white bay dividers, parked cars + white DHL Express delivery van, shaded tree islands & lamps!
      const carMats = [matSencyDarkGrn, matDprWhite, matSencyAcp, mat3dSenBlue, matStcTaupe, matDprWhite];
      const bayRows = [
        { z: 4940.8, x0: -3187.5, x1: -3156.5, yaw:  Math.PI * 0.5 },
        { z: 4945.2, x0: -3187.5, x1: -3156.5, yaw: -Math.PI * 0.5 },
        { z: 4954.2, x0: -3187.5, x1: -3158.5, yaw:  Math.PI * 0.5 },
        { z: 4958.6, x0: -3187.5, x1: -3162.5, yaw: -Math.PI * 0.5 },
        { z: 4966.8, x0: -3186.5, x1: -3168.5, yaw:  Math.PI * 0.5 },
      ];
      for (let ri = 0; ri < bayRows.length; ri++) {
        const row = bayRows[ri];
        let ci = 0;
        for (let px = row.x0; px <= row.x1; px += 3.1, ci++) {
          // Clean concrete wheel stop & white stall divider cleanly proud above asphalt
          LMK.put(matSencyStairGr, box(frame(px, row.z + (row.yaw > 0 ? -1.75 : 1.75), 0), 0, 0, 0.24, 1.65, 0.14, 0.20), fid);
          LMK.put(matDprWhite,     box(frame(px + 1.55, row.z, 0), 0, 0, 0.25, 0.10, 0.02, 4.1), fid);
          // Landscaped tree island + whitewashed concrete bench + tall pole lamp at structured intervals (`step_89.png`!)
          if ((ri === 0 && (ci === 2 || ci === 7)) || (ri === 2 && (ci === 3 || ci === 8))) {
            LMK.put(matSencyDarkGrn, box(frame(px, row.z + 2.2, 0), 0, 0, -0.15, 3.0, 0.62, 4.6), fid);
            LMK.put(matHedgeGrn,     box(frame(px, row.z + 2.2, 0), 0, 0,  0.44, 2.5, 0.16, 4.0), fid);
            LMK.put(matDprWhite,     box(frame(px, row.z + 4.0, 0), 0, 0,  0.34, 2.2, 0.45, 0.55), fid); // whitewashed bench
            stcTrees.push([px, row.z + 2.0, ci % 2 === 0 ? 11 : 3, 0.88, 0.45, 2, 0.14]);
            stcShrubs.push([px, 0.54, row.z + 2.2, 0, 2.2, 0.78, 3.2, 0.18, 0.50, 0.18, 'shrub']);
            LMK.put(matSencyArcade, cyl(px, row.z + 0.4, -0.15, 6.4, 0.09, 0.06, 6), fid);
            LMK.put(matWarmAmber,   new THREE.SphereGeometry(0.24, 8, 6).translate(px, 6.45, row.z + 0.4), fid);
            continue;
          }
          // Deterministic 68% parking occupancy matching real daytime satellite density (`step_142_shot_1`!)
          const hDet = (ri * 19 + ci * 13 + 7) % 10;
          if (hDet < 7) {
            putStcCar(px, row.z, row.yaw, carMats[(ri + ci * 3) % carMats.length]);
          }
        }
      }
      // Signature yellow-and-white DHL Express delivery van parked near DHL Express Senayan (`-3189.0, 4934.0`, `step_142_shot_1`!)
      {
        const fDhl = frame(-3188.5, 4932.8, 0);
        LMK.put(matSencyDarkGrn, box(fDhl, 0, 0, 0.24, 5.2, 0.48, 2.05), fid);
        LMK.put(matStcYellow,    box(fDhl, -0.45, 0, 0.68, 4.1, 1.82, 2.02), fid);
        LMK.put(matStcYellow,    box(fDhl,  1.85, 0, 0.68, 1.3, 1.25, 1.94), fid);
        LMK.put(mat3dSenRed,     box(fDhl, -0.45, 0, 1.35, 3.4, 0.34, 2.08), fid);
      }
      // Perimeter SE shade trees & low hedge framing the SE diagonal drive (`w458019722`, `step_142_shot_1`!)
      for (const [txE, tzE, spE] of [[-3150.5, 4942.0, 11], [-3152.0, 4956.0, 3], [-3160.0, 4969.5, 11], [-3175.0, 4974.5, 11]]) {
        stcTrees.push([txE, tzE, spE, 0.90, 0.45, 2, 0.14]);
        stcShrubs.push([txE, 0.32, tzE, 0, 2.4, 0.85, 2.4, 0.17, 0.48, 0.18, 'shrub']);
      }
    }
  });
  addDet('w119772925', ({ fid, cx, cz, ring }) => {
    const H = 28.0;
    LMK.put(matAndesite,   ext([ring], -0.15, 1.35), fid);
    LMK.put(matDprWhite,   ext([safeInset(ring, 0.12)], 1.35, 6.8), fid);
    LMK.put(matLuxShop,    ext([safeInset(ring, 0.52)], 1.4, 6.2), fid);
    LMK.put(matMuliaGlass, ext([safeInset(ring, 0.58)], 6.8, H - 1.8), fid);
    for (let y = 10.5; y <= H - 2.6; y += 3.9) LMK.put(matDprWhite, ext([safeInset(ring, 0.15)], y, y + 0.72), fid);
    for (const e of edges(ring, 12)) {
      const nP = Math.max(2, Math.floor(e.l / 7.2));
      for (let k = 1; k < nP; k++) LMK.put(matDprWhite, box(e.fr, (k / nP) * e.l, -0.22, 6.8, 0.58, H - 8.4, 0.68), fid);
    }
    const ryPb = putCleanRoof(ring, H, matDprWhite, matSencyAcp, fid, 1.25, 1.4, 0.0);
    /* Aligned roofscape zoning strictly inside Panin Bank Senayan footprint (verified SAFE!) */
    roofProps.putRoofMepYard(-3019.0, 4830.0, 0.94, ryPb, 21.0, 12.5, { screenMat: matDprWhite, screenH: 2.35, fid });
    roofProps.putRoofSolarArray(-2999.0, 4855.0, 0.94, ryPb + 0.06, 17.0, 11.0, { fid });
    /* Sudirman-side entry canopy & raised stone drop-off step */
    const fPbEnt = frame(-2993.5, 4856.0, 0.94);
    LMK.put(matSencyAcp,  box(fPbEnt, 0, -3.4, 5.4, 15.0, 0.55, 6.2), fid);
    LMK.put(matCyanGlass, box(fPbEnt, 0, -3.4, 5.95, 12.6, 0.18, 4.6), fid);
    LMK.put(matWarmAmber, box(fPbEnt, 0, -3.4, 5.26, 13.0, 0.10, 4.8), fid);
    for (const du of [-5.8, 5.8]) LMK.put(matDprWhite, cyl(...fPbEnt.P(du, -5.8), -0.15, 5.55, 0.24, 0.22, 8), fid);
    // TRUE 3D `PANIN BANK` channel lettering on West & East parapet crowns (ZERO flat pasted PNG!)
    put3DTextOnRing(LMK, edges, mat3dSenBlue, 'PANIN BANK', ring, cx, cz, -1, 0, H - 1.6, 1.85, 0.34, fid, {
      track: 0.16, embed: 0.24, carrierMat: matDprWhite,
    });
    put3DTextOnRing(LMK, edges, mat3dSenBlue, 'PANIN BANK', ring, cx, cz,  1, 0, H - 1.6, 1.85, 0.34, fid, {
      track: 0.16, embed: 0.24, carrierMat: matDprWhite,
    });
  });
  /* =========================================================================
     BINUS UNIVERSITY INTERNATIONAL — JWC CAMPUS SENAYAN (w228066447, Jl. Hang Lekir I No. 6)
     + KOREKSI TETANGGA: UNIVERSITAS PROF. DR. MOESTOPO (BERAGAMA) (w228066448 & w493603621)!
     - FIX ARAH LOGO BINUS: Sebelumnya terbalik ke gang belakang Utara (0,-1)! Kini menghadap SELATAN (+Z)
       langsung ke Jl. Terusan Hang Lekir I + fasia sudut Timur menggunakan logo resmi `public/logos/binus.png`!
     - Portiko drop-off kaca-baja melayang tepat di ceruk halaman tenggara (x:-3393.5..-3374.5, z:5014..5025)
       sejajar langsung dengan jalur masuk OSM w675242235/236!
     - Bilah vertikal biru-oranye ikonik BINUS + fasad grid ACP perak-putih & curtain wall kaca biru-toska + atrium skylight!
     ========================================================================= */
  addDet('w228066447', ({ fid, ring }) => {
    const H = 21.0;
    /* Plinth granit gelap + INTI CURTAIN WALL KACA BIRU-TOSKA RESES NYATA (0.55 m di belakang pita ACP!) */
    LMK.put(matAndesite,   ext([safeInset(ring, 0.08)], -0.15, 0.95), fid);
    LMK.put(matBinusGlass, ext([safeInset(ring, 0.55)], 0.95, H - 1.45), fid);
    /* Pita spandrel ACP perak-putih menonjol berirama tiap lantai (5 lantai eksekutif modern!) */
    for (const [y0, y1] of [[0.95, 1.55], [4.35, 5.15], [7.75, 8.55], [11.15, 11.95], [14.55, 15.35], [17.95, 19.35]]) {
      LMK.put(matBinusAcp, ext([safeInset(ring, 0.08)], y0, y1), fid);
    }
    /* Pilaster vertikal grid ACP di sisi panjang + garis mahkota biru-oranye resmi BINUS */
    for (const e of edges(ring, 12)) {
      const nBay = Math.max(4, Math.floor(e.l / 5.2));
      for (let k = 0; k <= nBay; k++) {
        LMK.put(matBinusAcp, box(e.fr, (k / nBay) * e.l, -0.26, 0.95, 0.46, H - 1.5, 0.62), fid);
      }
    }
    LMK.put(matBinusBlue,   hollowParapet(ring, H - 1.65, H - 0.45, 0.04, 0.95), fid);
    LMK.put(matBinusOrange, hollowParapet(ring, H - 0.45, H + 0.05, 0.08, 0.65), fid);
    const ry = putCleanRoof(ring, H, matBinusAcp, matRoofDark, fid, 1.15, 1.35, 0.0);

    /* Bilah aksen vertikal arsitektural BIRU + ORANYE BINUS membingkai sudut utama SE (-3393.5, 5025.0) */
    const fFin = frame(-3393.4, 5025.1, 0);
    LMK.put(matBinusBlue,   box(fFin, -0.9, 0.25, 0.9, 1.35, H - 0.6, 0.85), fid);
    LMK.put(matBinusOrange, box(fFin,  0.1, 0.35, 0.9, 0.55, H - 0.3, 0.95), fid);
    LMK.put(matBinusBlue,   box(frame(-3432.0, 5025.0, 0), 0.7, 0.25, 0.9, 1.4, H - 0.8, 0.85), fid);

    /* Skylight atrium kaca tengah + penthouse HVAC + panel surya di atap blok barat BINUS JWC */
    const fRoofB = frame(-3412.5, 5005.0, 0);
    LMK.put(matBinusAcp,  box(fRoofB, -8.5, -2.0, ry, 14.0, 2.4, 12.0), fid);
    LMK.put(matCyanGlass, box(fRoofB,  6.5,  1.0, ry, 11.5, 1.65, 16.0), fid);
    LMK.put(matBinusAcp,  box(fRoofB,  6.5,  1.0, ry + 1.60, 12.0, 0.24, 16.5), fid);
    LMK.put(matPsSolar,   box(frame(-3384.0, 5001.5, 0), 0, 0, ry + 0.25, 10.5, 0.24, 14.5), fid);

    /* PORTIKO DROP-OFF KACA-BAJA KANTILEVER di ceruk SE (x:-3393.5..-3374.5, z:5014..5025.5) menghadap Jl. Hang Lekir I! */
    const fDrop = frame(-3384.0, 5019.8, 0);
    LMK.put(stoneLM,        box(fDrop, 0, 0, 0.06, 19.2, 0.16, 12.2), fid);
    LMK.put(matBinusGlass,  box(fDrop, 0, -5.2, 0.22, 16.5, 4.4, 1.2), fid);
    LMK.put(matBinusAcp,    box(fDrop, 0, 0.4, 4.55, 18.6, 0.56, 11.4), fid);
    LMK.put(matCyanGlass,   box(fDrop, 0, 0.4, 5.12, 15.6, 0.24, 8.6), fid);
    LMK.put(matBinusOrange, box(fDrop, 0, 6.05, 4.50, 18.8, 0.26, 0.28), fid);
    LMK.put(matWarmAmber,   box(fDrop, 0, 0.4, 4.42, 15.8, 0.12, 8.4), fid);
    for (const du of [-8.2, 0, 8.2]) {
      LMK.put(matSencyAcp, cyl(-3384.0 + du, 5024.8, 0.18, 4.4, 0.24, 0.22, 10), fid);
    }
    /* TRUE 3D `BINUS UNIVERSITY` & `JWC` BEVELED CHANNEL LETTERS on South (Hang Lekir I), North (Simprug Golf II / Senayan City), & East! */
    LMK.put(matBinusBlue,   box(frame(-3412.8, 5025.25, 0), 0, 0, 17.3, 22.8, 2.65, 0.55), fid);
    LMK.put(matBinusOrange, box(frame(-3412.8, 5025.38, 0), 0, 0, 17.05, 22.8, 0.28, 0.58), fid);
    put3DText(LMK, mat3dSenSilver, 'BINUS UNIVERSITY', -3412.8, 18.0, 5025.56, 0, 1, 1.18, 0.26, fid, 0.14, 0.24, { carrierMat: mat3dSenRail });
    // North facade facing Jl. Simprug Golf II & Senayan City (`z = 4985.5`)!
    LMK.put(matBinusBlue,   box(frame(-3411.8, 4985.25, 0), 0, 0, 17.3, 22.8, 2.65, 0.55), fid);
    LMK.put(matBinusOrange, box(frame(-3411.8, 4985.12, 0), 0, 0, 17.05, 22.8, 0.28, 0.58), fid);
    put3DText(LMK, mat3dSenSilver, 'BINUS UNIVERSITY', -3411.8, 18.0, 4984.94, 0, -1, 1.18, 0.26, fid, 0.14, 0.24, { carrierMat: mat3dSenRail });
    put3DText(LMK, mat3dSenOrange, 'JWC', -3384.0, 5.15, 5026.15, 0, 1, 0.72, 0.18, fid, 0.18, 0.16, { carrierMat: matBinusBlue });
    LMK.put(matBinusBlue,   box(frame(-3374.15, 5001.8, 0), 0, 0, 17.3, 0.55, 2.55, 16.4), fid);
    put3DText(LMK, mat3dSenSilver, 'BINUS JWC', -3373.85, 17.95, 5001.8, 1, 0, 1.10, 0.24, fid, 0.14, 0.22, { carrierMat: mat3dSenRail });
    // Landscaped front setback planter border & granite bollards along Jl. Hang Lekir I
    LMK.put(matAndesite, box(frame(-3413.0, 5028.2, 0), 0, 0, -0.15, 34.0, 0.52, 1.4), fid);
    LMK.put(matHedgeGrn, box(frame(-3413.0, 5028.2, 0), 0, 0,  0.36, 33.2, 0.56, 0.95), fid);
  });

  /* UNIVERSITAS PROF. DR. MOESTOPO (BERAGAMA) (`w228066448` U-shape 18.5 m + `w493603621` pavilion 9.5 m, VERIFIED `SAT-SC-07`!)
     - Satellite-accurate terracotta-red pitched hip roofs on West & South wings + crisp light-grey MEP roof on North-East wing
     - TRUE 3D beveled `UNIVERSITAS MOESTOPO` channel letters on maroon academic frieze (ZERO flat pasted stickers!) */
  addDet('w228066448', ({ fid, ring }) => {
    const H = 18.5;
    LMK.put(matAndesite,    ext([safeInset(ring, 0.08)], -0.15, 1.05), fid);
    LMK.put(matDprBronze,   ext([safeInset(ring, 0.52)], 1.05, H - 1.45), fid);
    for (const [y0, y1] of [[1.05, 1.85], [4.75, 5.65], [8.55, 9.45], [12.35, 13.25], [15.75, 17.05]]) {
      LMK.put(matPsCream, ext([safeInset(ring, 0.08)], y0, y1), fid);
    }
    LMK.put(matMoestopoMar, hollowParapet(ring, H - 1.85, H - 0.35, 0.04, 1.05), fid);
    for (const e of edges(ring, 10)) {
      const nP = Math.max(3, Math.floor(e.l / 5.6));
      for (let k = 1; k < nP; k++) LMK.put(matPsCream, box(e.fr, (k / nP) * e.l, -0.26, 1.05, 0.52, H - 1.9, 0.65), fid);
    }
    const ryM = putCleanRoof(ring, H, matPsCream, matSencyDeckLt, fid, 1.05, 1.30, 0.0);
    // Exact polygon-matched joined terracotta hip roofs over stepped West wing (SW block x:-3502.5..-3477.5, z:5002.5..5030.0
    // + indented NW block x:-3492.0..-3478.0, z:4983.0..5004.0 — ZERO NW overhang past facade wall!)
    LMK.put(matTerra, hip(frame(-3490.0, 5016.25, 0), -12.4, 12.4, -13.65, 13.65, H + 0.15, H + 4.35), fid);
    LMK.put(matTerra, hip(frame(-3485.0, 4993.50, 0),  -6.9,  6.9, -10.35, 10.65, H + 0.15, H + 3.85), fid);
    // Screened MEP & stair penthouse on East/North wings
    LMK.put(matPsCream,     box(frame(-3464.0, 4988.0, 0), 0, 0, ryM, 18.0, 2.2, 6.2), fid);
    LMK.put(matSencyLouver, box(frame(-3446.0, 5012.0, 0), 0, 0, ryM, 6.2,  1.8, 12.0), fid);
    // South & North academic entrance fascias + TRUE 3D `UNIVERSITAS MOESTOPO` beveled channel letters!
    LMK.put(matMoestopoMar, box(frame(-3490.0, 5030.25, 0), 0, 0, 15.6, 21.8, 2.8, 0.52), fid);
    put3DText(LMK, mat3dSenGold, 'UNIVERSITAS MOESTOPO', -3490.0, 16.4, 5030.58, 0, 1, 0.92, 0.22, fid, 0.12, 0.20, { carrierMat: mat3dSenRail });
    LMK.put(matMoestopoMar, box(frame(-3466.5, 4982.55, 0), 0, 0, 15.6, 23.0, 2.8, 0.52), fid);
    put3DText(LMK, mat3dSenGold, 'UNIVERSITAS MOESTOPO', -3466.5, 16.4, 4982.22, 0, -1, 0.92, 0.22, fid, 0.12, 0.20, { carrierMat: mat3dSenRail });
    // Courtyard entrance portico & landscaped quad between U-wings
    LMK.put(matPsCream,   box(frame(-3464.5, 5032.2, 0), 0, 0, -0.15, 24.0, 0.32, 5.2), fid);
    LMK.put(matMoestopoMar, box(frame(-3489.5, 5032.4, 0), 0, 0, 4.4, 11.5, 0.52, 4.4), fid);
    for (const mxC of [-3494.0, -3485.0]) LMK.put(matPsCream, cyl(mxC, 5034.2, -0.15, 4.6, 0.26, 0.24, 8), fid);
  });

  addDet('w493603621', ({ fid, ring }) => {
    const H = 9.2;
    LMK.put(matAndesite,    ext([safeInset(ring, 0.08)], -0.15, 0.85), fid);
    LMK.put(matDprBronze,   ext([safeInset(ring, 0.45)], 0.85, H - 0.85), fid);
    for (const [y0, y1] of [[0.85, 1.55], [4.45, 5.25], [7.85, 8.65]]) LMK.put(matPsCream, ext([safeInset(ring, 0.10)], y0, y1), fid);
    LMK.put(matMoestopoMar, ext([scaleR(ring, 1.02)], H - 0.85, H - 0.10), fid);
    LMK.put(matTerra,       polyLimasan(scaleR(ring, 1.045), H - 0.05, 2.8, 0.35, 3.6, 4), fid);
  });

  /* FX SUDIRMAN (w119772918 — Full own:true + verified HARRIS Suites rooftop pool/tennis deck + sky-garden + MEP
     + bespoke fX Residence / Sudirman Place 52F tower on real OSM REC.p footprint w1068757718!) */
  addDet('w119772918', ({ fid, cx, cz, ring, f, o }) => {
    const H = 34.2;
    /* Podium belakang ACP putih-perak + kaca ritel & atrium reses >= 0.56 m (ZERO buried glass!) */
    LMK.put(matAndesite,  ext([ring], -0.15, 1.15), fid);
    LMK.put(matLuxShop,   ext([safeInset(ring, 0.56)], 1.15, 8.2), fid);
    LMK.put(matFxAccent,  ext([safeInset(ring, 0.06)], 8.2, 11.2), fid);
    LMK.put(matGbkGlass,  ext([safeInset(ring, 0.58)], 11.2, H - 1.5), fid);
    for (let y = 15.2; y <= H - 2.6; y += 4.4) LMK.put(matSencyAcp, ext([safeInset(ring, 0.10)], y, y + 1.15), fid);
    for (const e of edges(ring, 12)) {
      const nP = Math.max(3, Math.floor(e.l / 7.5));
      for (let k = 0; k <= nP; k++) LMK.put(matSencyAcp, box(e.fr, (k / nP) * e.l, -0.24, 1.15, 0.68, H - 2.2, 0.72), fid);
    }
    const ryFx = putCleanRoof(ring, H, matSencyAcp, matPsRoofSand, fid, 1.25, 1.45, 0.0);
    /* Verified fX Sudirman / HARRIS Suites podium roofscape zoning (100% inside podium, 100% clear of w1068757718!) */
    roofProps.putRoofPoolAndCourt(-2648.0, 4523.5, -0.637, ryFx + 0.14, 32.0, 17.5, { withTennisCourt: true, withPool: true, fid });
    roofProps.putRoofSkyGarden(-2622.0, 4503.5, -0.637, ryFx + 0.14, 18.0, 11.5, { withPergola: true, fid });
    roofProps.putRoofMepYard(-2606.0, 4524.0, -0.637, ryFx + 0.12, 13.5, 9.5, { screenMat: matSencyAcp, screenH: 2.4, fid });
    /* Drum kaca elips miring ikonik fX menghadap Jl. Jenderal Sudirman (+x/+u) + mahkota skylight bundar */
    const rx = Math.min(18, Math.max(12, o.W * 0.30)), rz = Math.min(22, Math.max(14, o.L * 0.28));
    const [dxC, dzC] = f.P(o.L * 0.16, 0);
    const gDrum = new THREE.CylinderGeometry(1.06, 0.94, 29.0, 24).scale(rx, 1, rz).rotateY(f.ry).translate(dxC, 19.5, dzC);
    LMK.put(matGbkGlass, gDrum, fid);
    for (let y = 7.5; y <= 33.5; y += 4.3) {
      LMK.put(matSencyAcp, new THREE.CylinderGeometry(1.07, 1.05, 0.48, 24).scale(rx * (0.94 + (y / 34) * 0.11), 1, rz * (0.94 + (y / 34) * 0.11)).rotateY(f.ry).translate(dxC, y, dzC), fid);
    }
    /* Crisp architectural elliptical skylight crown & louvered ring capping the curved fX drum (zero bare grey semicircle!) */
    LMK.put(matSencyAcp, new THREE.CylinderGeometry(1.06, 1.06, 1.25, 24, 1, true).scale(rx * 1.02, 1, rz * 1.02).rotateY(f.ry).translate(dxC, 34.4, dzC), fid);
    LMK.put(matPsSkylightGlow, new THREE.CylinderGeometry(0.68, 0.82, 1.35, 20).scale(rx * 0.90, 1, rz * 0.90).rotateY(f.ry).translate(dxC, 34.5, dzC), fid);
    LMK.put(matSencyAcp, new THREE.CylinderGeometry(0.70, 0.70, 0.28, 20).scale(rx * 0.90, 1, rz * 0.90).rotateY(f.ry).translate(dxC, 35.15, dzC), fid);
    LMK.put(matSencyAcp, new THREE.CylinderGeometry(1.18, 1.18, 0.95, 24).scale(rx, 1, rz).rotateY(f.ry).translate(dxC, 5.4, dzC), fid);
    // TRUE 3D ICONIC `fX SUDIRMAN` BRAND MARK (curved magenta `f` + orange `X` + white `SUDIRMAN` on dark backing fascia!)
    // Mounted strictly PROUD (`+0.88 m`) of all 0.72 m vertical silver columns -> ZERO column overlap!!
    for (const [dirX, dirZ, sH] of [[0.85, 0.52, 3.15], [-0.55, -0.83, 2.85]]) {
      let bestE = null, bestSc = -1e9;
      for (const e of edges(ring, 16.0)) {
        const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
        const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
        const ox = e.n[0] * outS, oz = e.n[1] * outS;
        const dot = ox * dirX + oz * dirZ;
        if (dot > bestSc) { bestSc = dot; bestE = { mx, mz, ox, oz }; }
      }
      if (bestE) {
        put3DFxSudirmanMark(
          LMK, matFxMagenta, mat3dSenOrange, mat3dSenSilver, matRoofDark,
          bestE.mx + bestE.ox * 0.88, 22.8, bestE.mz + bestE.oz * 0.88,
          bestE.ox, bestE.oz, sH, 0.36, fid, { embed: 0.42 }
        );
      }
    }

    /* FX SUDIRMAN FRONT PLAZA & 2-LEVEL OUTDOOR CAFE TERRACE (`step_263_shot_2`, May 2025 SV!):
       Host-driven directly from fX Sudirman's real Sudirman-facing wall edge (`edges(ring)` matching `fX SUDIRMAN` 3D letters -> ZERO floating gap!):
       - Massive white tensile canopy anchored flush to podium facade covering outdoor cafes (Starbucks / People's Cafe / Coffee Bean)
       - Red `SPORTS STATION` fascia band flush on podium + 3 hanging metallic oval pods anchored via steel struts into curtain wall! */
    {
      let bestFxE = null, bestDot = -1e9;
      for (const e of edges(ring, 16.0)) {
        const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
        const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
        const dot = e.n[0] * outS * 0.85 + e.n[1] * outS * 0.52;
        if (dot > bestDot) { bestDot = dot; bestFxE = { e, mx, mz, outS }; }
      }
      if (bestFxE) {
        const { e, mx, mz, outS } = bestFxE;
        const fWall = frame(mx, mz, e.fr.a);
        const spanU = Math.min(34.0, e.l * 0.68);
        // Granite forecourt apron + flush wall-anchored white tensile canopy over outdoor café terrace
        LMK.put(stoneLM,      box(fWall, 0, outS * 5.8, -0.10, spanU + 6.0, 0.28, 12.0), fid);
        LMK.put(matDprWhite,  box(fWall, 0, outS * 4.4,  4.85, spanU,       0.22,  9.2), fid);
        LMK.put(matWarmAmber, box(fWall, 0, outS * 4.4,  4.68, spanU - 2.4, 0.12,  7.4), fid);
        // Red `SPORTS STATION` fascia band mounted flush against podium facade (`outS * 0.25`)
        LMK.put(mat3dSenRed,  box(fWall, 0, outS * 0.26, 6.95, spanU * 0.86, 0.92, 0.42), fid);
        const nCol = Math.max(4, Math.floor(spanU / 6.0));
        for (let k = 0; k <= nCol; k++) {
          const du = -spanU * 0.46 + (k / nCol) * (spanU * 0.92);
          LMK.put(matSencyAcp, cyl(...fWall.P(du, outS * 8.4), -0.15, 5.05, 0.15, 0.13, 8), fid);
          // Tension tie-back from front canopy lip into building facade (`ZERO floating overhang!`)
          const [pW1x, pW1z] = fWall.P(du, outS * 0.15);
          const [pW2x, pW2z] = fWall.P(du, outS * 8.4);
          LMK.put(matGbkSteel, tubeBetween([pW1x, 7.6, pW1z], [pW2x, 5.0, pW2z], 0.045, 5), fid);
          if (k < nCol) {
            const duMid = du + (spanU * 0.92) / (nCol * 2);
            LMK.put(woodLM,          cyl(...fWall.P(duMid, outS * 4.4), 0.18, 0.74, 0.62, 0.62, 10), fid);
            LMK.put(matHedgeGrn,     box(fWall, duMid, outS * 8.4, 0.18, 2.6, 0.82, 1.15), fid);
            LMK.put(matSencyDarkGrn, cyl(...fWall.P(duMid, outS * 10.6), -0.15, 0.92, 0.10, 0.09, 6), fid);
          }
        }
        // 3 Iconic Hanging Metallic Oval Glass Pods physically embedded & strut-mounted onto curtain wall (`step_263_shot_2`!)
        for (const podU of [-8.0, 0.0, 8.0]) {
          const [pxPod, pzPod] = fWall.P(podU, outS * 0.65);
          const [pxAnc, pzAnc] = fWall.P(podU, -outS * 0.35);
          const gPod = new THREE.SphereGeometry(2.15, 14, 10);
          gPod.scale(0.86, 1.38, 0.65);
          gPod.rotateY(fWall.ry);
          gPod.translate(pxPod, 14.8, pzPod);
          LMK.put(matMirrorSilver, (gPod.index ? gPod.toNonIndexed() : gPod), fid);
          LMK.put(matGbkSteel, tubeBetween([pxAnc, 16.4, pzAnc], [pxPod, 16.0, pzPod], 0.14, 6), fid);
          LMK.put(matGbkSteel, tubeBetween([pxAnc, 13.2, pzAnc], [pxPod, 13.6, pzPod], 0.14, 6), fid);
        }
        // Colorful Orange/Coral `WELCOME` corner totems seated cleanly on forecourt apron
        for (const [duT, dvT, mT] of [[spanU * 0.48 + 1.8, outS * 5.2, mat3dSenOrange], [spanU * 0.48 + 4.2, outS * 7.8, mat3dSenRed]]) {
          LMK.put(mT, box(fWall, duT, dvT, -0.15, 1.85, 3.65, 1.15), fid);
        }
      }
    }

    /* Bespoke fX Residence / Sudirman Place 52F Tower on true OSM REC.p footprint w1068757718 (h=213 m) */
    const pFxRes = REC.p?.find(p => p.id === 'w1068757718');
    if (pFxRes && pFxRes.r?.[0]) {
      ctx.LMSKIP?.add('w1068757718');
      const twR = orient([pts2(pFxRes.r[0])])[0];
      const twH = pFxRes.h || 213.0;
      const twAng = dominantWallAngle(twR);
      let tcx = 0, tcz = 0; for (const q of twR) { tcx += q[0]; tcz += q[1]; } tcx /= twR.length; tcz /= twR.length;
      LMK.put(matSencyAcp,  ext([safeInset(twR, 0.12)], H - 1.0, H + 5.5), fid);
      LMK.put(matMuliaGlass, ext([safeInset(twR, 0.62)], H + 5.5, twH - 5.0), fid);
      for (let y = H + 9.0; y <= twH - 6.0; y += 3.95) {
        LMK.put(matSencyAcp, ext([safeInset(twR, 0.16)], y, y + 0.68), fid);
      }
      /* Mid-height sky-garden mechanical notch (level 28) + vertical silver aluminum fins */
      LMK.put(matRoofDark, ext([safeInset(twR, 0.85)], 118.0, 123.5), fid);
      LMK.put(matFxAccent, ext([safeInset(twR, 0.08)], 123.5, 125.0), fid);
      for (const e of edges(twR, 8)) {
        const nF = Math.max(3, Math.floor(e.l / 5.4));
        for (let k = 1; k < nF; k++) LMK.put(matSencyAcp, box(e.fr, (k / nF) * e.l, -0.25, H + 5.5, 0.44, twH - H - 9.5, 0.68), fid);
      }
      const ryTw = putCleanRoof(twR, twH, matSencyAcp, matRoofDark, fid, 3.2, 1.35, 0.0);
      roofProps.putRoofHelipadDeck(tcx, tcz, twAng, ryTw + 0.15, 15.0, { fid });
      LMK.put(spireM, cyl(tcx + 7.5, tcz - 5.5, ryTw + 0.1, 14.5, 0.14, 0.04, 6), fid);
    }
  });

  /* RATU PLAZA (w119772917 — FIXED: purged crooked +0.45 brown slab & crooked +0.42 fake 3rd tower!
     Aligned strictly to dominantWallAngle (-0.637 rad) with real OSM REC.p towers:
     w656621448 Ratu Plaza Office Tower 110 m + w656621449 Apartemen Ratu Plaza 58 m!) */
  addDet('w119772917', ({ fid, cx, cz, ring }) => {
    const H = 22.0;
    const ang = dominantWallAngle(ring);
    const ux = Math.cos(ang), uz = Math.sin(ang), vx = -uz, vz = ux;
    /* Compute true OBB center of podium along dominantWallAngle (-0.637) */
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (const [x, z] of ring) {
      const du = (x - cx) * ux + (z - cz) * uz, dv = (x - cx) * vx + (z - cz) * vz;
      if (du < u0) u0 = du; if (du > u1) u1 = du; if (dv < v0) v0 = dv; if (dv > v1) v1 = dv;
    }
    const ocx = cx + ux * (u0 + u1) * 0.5 + vx * (v0 + v1) * 0.5;
    const ocz = cz + uz * (u0 + u1) * 0.5 + vz * (v0 + v1) * 0.5;
    const fPod = frame(ocx, ocz, ang);

    /* 1) Stepped Travertine & Dark-Bronze Podium Mall (genuine open recessed >= 0.56 m retail & upper glazing on all 4 faces!) */
    LMK.put(matAndesite,  ext([ring], -0.15, 1.35), fid);
    LMK.put(matLuxShop,   ext([safeInset(ring, 0.56)], 1.35, 7.6), fid);
    LMK.put(matDprBronze, ext([safeInset(ring, 0.60)], 7.6, H - 1.4), fid);
    for (let y = 7.4; y <= H - 2.2; y += 3.6) LMK.put(matPsCream, ext([safeInset(ring, 0.08)], y, y + 1.12), fid);
    for (const e of edges(ring, 12)) {
      const nP = Math.max(3, Math.floor(e.l / 7.2));
      for (let k = 0; k <= nP; k++) LMK.put(matPsCream, box(e.fr, (k / nP) * e.l, -0.24, 1.35, 0.78, H - 2.2, 0.76), fid);
    }
    const ryRp = putCleanRoof(ring, H, matPsCream, matPsRoofSand, fid, 1.25, 1.45, 0.0);

    /* 2) ALIGNED Podium Roofscape Zoning between SW Office Tower & NE Residence Tower (0° skew, 100% verified SAFE!) */
    roofProps.putRoofSkylightAtrium(...fPod.P(0, 0), ang, ryRp + 0.06, 26.0, 14.0, {
      curbMat: matPsCream, frameMat: matSencyAcp, glassMat: matPsSkylightGlow, ridgeH: 2.8, fid,
    });
    roofProps.putRoofSkyGarden(...fPod.P(-24.0, 0), ang, ryRp + 0.06, 15.0, 14.0, { withPergola: true, fid });
    roofProps.putRoofMepYard(...fPod.P(24.0, 0), ang, ryRp + 0.06, 15.0, 13.0, { screenMat: matPsCream, screenH: 2.5, fid });

    /* 3) Jl. Jenderal Sudirman Porte-Cochere Drop-off Canopy, Brick-Paver Cafe Terrace & TRUE 3D "RATU PLAZA" Fascia (`step_277_shot_1` & `step_280_shot_1`!) */
    const [entX, entZ] = fPod.P(0, (v1 - v0) * 0.5 + 3.2);
    const fEnt = frame(entX, entZ, ang);
    LMK.put(stoneLM,       box(fEnt, 0, 1.2, 0.06, 62.0, 0.14, 12.5), fid);
    LMK.put(matPsCream,    box(fEnt, 0, 0.4, 6.2, 24.0, 0.88, 7.6), fid);
    LMK.put(matCyanGlass,  box(fEnt, 0, 0.4, 7.08, 20.0, 0.20, 5.8), fid);
    LMK.put(matWarmAmber,  box(fEnt, 0, 0.4, 6.06, 21.0, 0.12, 6.0), fid);
    for (const du of [-9.5, -3.2, 3.2, 9.5]) LMK.put(matPsCream, cyl(...fEnt.P(du, 3.6), -0.15, 6.35, 0.30, 0.28, 10), fid);
    // Street-front F&B Outdoor Café Terraces flanking Ratu Plaza Porte-Cochere (dark canopies, wood tables, warm lights, hedged planters & bollards!)
    for (const sideU of [-21.5, 21.5]) {
      LMK.put(matSencyDarkGrn, box(fEnt, sideU, 0.2, 4.15, 16.0, 0.32, 6.2), fid);
      LMK.put(matWarmAmber,    box(fEnt, sideU, 0.2, 4.02, 14.4, 0.10, 4.8), fid);
      LMK.put(matHedgeGrn,     box(fEnt, sideU, 4.6, 0.20, 15.0, 0.82, 1.15), fid);
      for (const tu of [-5.2, 0, 5.2]) {
        LMK.put(woodLM, cyl(...fEnt.P(sideU + tu, 1.4), 0.20, 0.74, 0.62, 0.62, 10), fid);
      }
    }
    for (let bu = -28.0; bu <= 28.0; bu += 4.0) {
      LMK.put(matSencyDarkGrn, cyl(...fEnt.P(bu, 6.8), -0.15, 0.92, 0.11, 0.10, 6), fid);
    }
    const [eTxtX, eTxtZ] = fEnt.P(0, 4.30);
    put3DText(LMK, mat3dSenGold, 'RATU PLAZA', eTxtX, 6.32, eTxtZ, vx, vz, 0.88, 0.20, fid, 0.16, 0.14, { carrierMat: mat3dSenRail });

    /* 4) REAL OSM Ratu Plaza Office Tower 31F (w656621448, h=110 m, SW end of podium — TRUE 3D "RATU PLAZA" crown!) */
    const pOff = REC.p?.find(p => p.id === 'w656621448');
    if (pOff && pOff.r?.[0]) {
      ctx.LMSKIP?.add('w656621448');
      const rOff = orient([pts2(pOff.r[0])])[0];
      const twH = 110.0;
      const offAng = dominantWallAngle(rOff);
      let tx = 0, tz = 0; for (const q of rOff) { tx += q[0]; tz += q[1]; } tx /= rOff.length; tz /= rOff.length;
      LMK.put(matDprBronze, ext([safeInset(rOff, 0.60)], H - 0.8, twH - 3.8), fid);
      for (let y = H + 2.8; y <= twH - 4.0; y += 3.65) {
        LMK.put(matPsCream, ext([safeInset(rOff, 0.10)], y, y + 0.96), fid);
      }
      for (const e of edges(rOff, 8)) {
        const nP = Math.max(3, Math.floor(e.l / 6.6));
        for (let k = 0; k <= nP; k++) LMK.put(matPsCream, box(e.fr, (k / nP) * e.l, -0.26, H - 0.5, 0.95, twH - H - 2.0, 0.88), fid);
      }
      const ryOff = putCleanRoof(rOff, twH, matPsCream, matRoofDark, fid, 2.8, 1.45, 0.0);
      roofProps.putRoofMepYard(tx, tz, offAng, ryOff + 0.06, 20.0, 16.0, { screenMat: matPsCream, screenH: 3.4, fid });
      roofProps.putRoofMaintenanceWalkway(tx, tz, offAng, ryOff + 0.04, 28.0, 26.0, { withBmuArm: true, fid });
      LMK.put(spireM, cyl(tx + 5.5, tz - 4.5, ryOff + 3.4, 12.0, 0.16, 0.04, 6), fid);
      put3DTextOnRing(LMK, edges, mat3dSenGold, 'RATU PLAZA', rOff, tx, tz, 0.6, 0.8, twH - 0.2, 2.55, 0.42, fid, {
        track: 0.16, embed: 0.22, carrierMat: mat3dSenRail,
      });
    }

    /* 5) REAL OSM Apartemen Ratu Plaza (w656621449, h=58 m, NE end of podium — genuine open recessed glazing!) */
    const pApt = REC.p?.find(p => p.id === 'w656621449');
    if (pApt && pApt.r?.[0]) {
      ctx.LMSKIP?.add('w656621449');
      const rApt = orient([pts2(pApt.r[0])])[0];
      const aptH = 58.0;
      const aptAng = dominantWallAngle(rApt);
      let ax = 0, az = 0; for (const q of rApt) { ax += q[0]; az += q[1]; } ax /= rApt.length; az /= rApt.length;
      LMK.put(matDprBronze, ext([safeInset(rApt, 0.62)], H - 0.8, aptH - 1.6), fid);
      for (let y = H + 2.2; y <= aptH - 2.6; y += 3.35) {
        LMK.put(matPsCream, ext([safeInset(rApt, 0.08)], y, y + 0.84), fid);
      }
      for (const e of edges(rApt, 8)) {
        const nP = Math.max(3, Math.floor(e.l / 6.0));
        for (let k = 0; k <= nP; k++) LMK.put(matPsCream, box(e.fr, (k / nP) * e.l, -0.24, H - 0.5, 0.72, aptH - H - 1.6, 0.78), fid);
      }
      const ryApt = putCleanRoof(rApt, aptH, matPsCream, matPsRoofSand, fid, 1.45, 1.35, 0.0);
      roofProps.putRoofSkyGarden(ax, az, aptAng, ryApt + 0.06, 20.0, 14.0, { withPergola: true, fid });
      roofProps.putRoofMepYard(ax + Math.cos(aptAng) * 5.0, az + Math.sin(aptAng) * 5.0, aptAng, ryApt + 0.06, 9.5, 8.0, {
        screenMat: matPsCream, screenH: 2.4, withBulkhead: false, fid,
      });
    }
  });

  addDet('w119772916', ({ fid, cx, cz, ring }) => {
    const H = 48.0;
    /* Podium kolonade granit & vitrin perbankan 2 lantai + sayap kaca biru-perak lengkung-V dengan concave-safe parapet! */
    LMK.put(matSencyAcp,   ext([safeInset(ring, 0.15)], -0.15, 8.6), fid);
    LMK.put(matAndesite,   ext([ring], -0.05, 1.4), fid);
    LMK.put(matLuxShop,    ext([safeInset(ring, 0.55)], 1.4, 7.6), fid);
    LMK.put(matMuliaGlass, ext([safeInset(ring, 0.65)], 8.6, H - 2.4), fid);
    for (let y = 12.0; y <= H - 3.0; y += 4.0) {
      LMK.put(matSencyAcp, ext([safeInset(ring, 0.25)], y, y + 0.68), fid);
    }
    /* Mullion sirip perak vertikal & pilar kolonade granit lantai dasar */
    for (const e of edges(ring, 12)) {
      const nM = Math.max(2, Math.floor(e.l / 6.8));
      for (let k = 1; k < nM; k++) {
        LMK.put(matSencyAcp, box(e.fr, (k / nM) * e.l, -0.32, 8.6, 0.42, H - 10.6, 0.68), fid);
      }
      const nC = Math.max(2, Math.floor(e.l / 10.5));
      for (let k = 1; k < nC; k++) {
        LMK.put(matDprWhite, box(e.fr, (k / nC) * e.l, -0.22, 0.1, 1.05, 8.6, 0.95), fid);
      }
    }
    const ryPn = putCleanRoof(ring, H, matSencyAcp, matPsRoofSand, fid, 1.45, 1.55, 0.0);
    /* Aligned V-wing roofscape zoning (100% verified SAFE inside both Panin Bank Center wings!) */
    roofProps.putRoofMepYard(-3117.0, 4920.0, 0.20, ryPn + 0.06, 25.0, 12.5, { screenMat: matSencyAcp, screenH: 3.1, fid });
    roofProps.putRoofSolarArray(-3072.0, 4914.0, -0.42, ryPn + 0.08, 19.0, 10.5, { fid });
    /* Kanopi masuk utama kaca-perak + pelataran granit bersih menghadap Bundaran Senayan (+z) */
    const fPnEnt = frame(-3098.0, 4940.5, 0.12);
    LMK.put(stoneLM,       box(fPnEnt, 0, 4.0, 0.08, 74.0, 0.14, 16.0), fid);
    LMK.put(matSencyAcp,   box(fPnEnt, 0, 1.5, 6.2, 22.0, 0.85, 8.5), fid);
    LMK.put(matCyanGlass,  box(fPnEnt, 0, 1.5, 7.05, 18.0, 0.26, 6.4), fid);
    LMK.put(matWarmAmber,  box(fPnEnt, 0, 1.5, 6.02, 19.5, 0.16, 7.0), fid);
    for (const du of [-9.0, 9.0]) LMK.put(matDprWhite, cyl(...fPnEnt.P(du, 4.6), 0.18, 6.0, 0.36, 0.34, 10), fid);
    // TRUE 3D `PANIN BANK` channel lettering on South (Bundaran Senayan) & East (Sudirman) crowns (ZERO flat pasted PNG!)
    put3DTextOnRing(LMK, edges, mat3dSenBlue, 'PANIN BANK', ring, cx, cz, 0, 1, H - 1.4, 2.35, 0.40, fid, {
      track: 0.16, embed: 0.26, carrierMat: matDprWhite,
    });
    put3DTextOnRing(LMK, edges, mat3dSenBlue, 'PANIN BANK', ring, cx, cz, 1, 0.4, H - 1.4, 2.15, 0.38, fid, {
      track: 0.16, embed: 0.26, carrierMat: matDprWhite,
    });
  });

  /* Paviliun & Kanopi Lobi Panin Bank Center (w659759472 & w659759479 — hilangkan kotak gelap berantakan di kaki Panin!) */
  addDet('w659759472', ({ fid, ring }) => {
    LMK.put(matSencyAcp,  ext([ring], 4.0, 4.55), fid);
    LMK.put(matCyanGlass, ext([safeInset(ring, 1.0)], 4.52, 4.76), fid);
  });
  addDet('w659759479', ({ fid, ring }) => {
    LMK.put(matSencyAcp, ext([safeInset(ring, 0.15)], -0.15, 7.6), fid);
    LMK.put(matLuxShop,  ext([safeInset(ring, 0.55)], 1.4, 5.8), fid);
    putCleanRoof(ring, 7.6, matSencyAcp, matPsRoofSand, fid, 0.65, 1.0, 0.0);
  });

  /* SUMMITMAS II (w119744459 — Summitmas I w227442903 owned exclusively by scbd-district-env.js!
     Open recessed ground lobby colonnade + TRUE 3D "SUMMITMAS" channel lettering + full roofscape zoning!) */
  addDet('w119744459', ({ fid, cx, cz, ring }) => {
    const H = 75.0;
    const ang = dominantWallAngle(ring);
    LMK.put(matAndesite,  ext([ring], -0.15, 1.25), fid);
    LMK.put(matLuxShop,   ext([safeInset(ring, 0.60)], 1.25, 10.6), fid);
    LMK.put(matFairStone, ext([safeInset(ring, 0.08)], 9.6, 11.2), fid);
    LMK.put(matDprBronze, ext([safeInset(ring, 0.62)], 11.0, H - 3.6), fid);
    for (let y = 14.5; y <= H - 4.2; y += 3.85) LMK.put(matFairStone, ext([safeInset(ring, 0.12)], y, y + 1.08), fid);
    for (const e of edges(ring, 10)) {
      const nP = Math.max(3, Math.floor(e.l / 7.2));
      for (let k = 0; k <= nP; k++) LMK.put(matFairStone, box(e.fr, (k / nP) * e.l, -0.25, 1.25, 0.76, H - 4.8, 0.76), fid);
    }
    const rySm = putCleanRoof(ring, H, matFairStone, matPsRoofSand, fid, 2.2, 1.45, 0.0);
    /* Crisp dark bronze hollow fascia collar behind the 3D gold "SUMMITMAS" lettering (keeps rooftop 100% open!) */
    LMK.put(mat3dSenRail, hollowParapet(ring, H - 1.25, H + 1.85, 0.06, 0.24), fid);
    roofProps.putRoofMepYard(cx, cz, ang, rySm + 0.06, 24.0, 14.0, { screenMat: matFairStone, screenH: 3.2, fid });
    roofProps.putRoofMaintenanceWalkway(cx, cz, ang, rySm + 0.04, 46.0, 23.0, { withBmuArm: true, fid });
    LMK.put(spireM, cyl(cx + 12.0, cz - 4.0, rySm + 3.2, 9.5, 0.14, 0.04, 6), fid);
    put3DTextOnRing(LMK, edges, mat3dSenGold, 'SUMMITMAS', ring, cx, cz, -0.6, -0.8, H - 0.85, 2.40, 0.40, fid, {
      track: 0.18, embed: 0.24, carrierMat: mat3dSenRail,
    });
    put3DTextOnRing(LMK, edges, mat3dSenGold, 'SUMMITMAS', ring, cx, cz, -0.8,  0.6, H - 0.85, 2.40, 0.40, fid, {
      track: 0.18, embed: 0.24, carrierMat: mat3dSenRail,
    });
  });

  /* GEDUNG E KEMENDIKBUDRISTEK (w122159938 — Tropical Concrete Brise-Soleil Tower + Open Lobby Colonnade + Roofscape!) */
  addDet('w122159938', ({ fid, cx, cz, ring }) => {
    const H = 79.1;
    const ang = dominantWallAngle(ring);
    LMK.put(matAndesite,  ext([ring], -0.15, 1.35), fid);
    LMK.put(matLuxShop,   ext([safeInset(ring, 0.60)], 1.35, 9.6), fid);
    LMK.put(matDprWhite,  ext([safeInset(ring, 0.08)], 8.8, 10.2), fid);
    LMK.put(matDprBronze, ext([safeInset(ring, 0.65)], 10.0, H - 4.2), fid);
    for (let y = 13.5; y <= H - 4.6; y += 3.7) LMK.put(matDprWhite, ext([safeInset(ring, 0.10)], y, y + 0.92), fid);
    for (const e of edges(ring, 12)) {
      const nF = Math.max(4, Math.floor(e.l / 4.8));
      for (let k = 0; k <= nF; k++) LMK.put(matDprWhite, box(e.fr, (k / nF) * e.l, -0.26, 1.35, 0.48, H - 5.2, 0.78), fid);
    }
    const ryKe = putCleanRoof(ring, H, matDprWhite, matPsRoofSand, fid, 1.8, 1.45, 0.0);
    roofProps.putRoofMepYard(-2838.1, 4602.0, ang, ryKe + 0.06, 28.0, 13.5, { screenMat: matDprWhite, screenH: 3.1, fid });
    roofProps.putRoofSolarArray(-2860.0, 4618.0, ang, ryKe + 0.08, 15.0, 11.5, { fid });
    roofProps.putRoofSolarArray(-2816.0, 4586.0, ang, ryKe + 0.08, 15.0, 11.5, { fid });
    void cx; void cz;
  });

  /* =========================================================================
     9) BUNDARAN SENAYAN · PATUNG PEMUDA MEMBANGUN (-3103.5, 5046.0 TRUE OSM CENTER!)
        + TEROWONGAN & KANOPI TRANSISI MRT SISINGAMANGARAJA (w1299042491, 326 m!)
        + PINTU MASUK MRT SENAYAN MASTERCARD
        + KEMENTERIAN ATR/BPN (SW) & KEMENPANRB (EAST) ARCHITECTURAL OVERHAUL!
     ========================================================================= */
  {
    /* A) BUNDARAN SENAYAN: PULAU TAMAN TETES AIR (w367667398) + KOLAM AIR MANCUR BERTINGKAT (w119773144)
          + MONUMEN PATUNG PEMUDA MEMBANGUN 25 M (IMAM SUPARDI & MUNIR PAMUNCAK, 1972)! */
    const bx = -3103.5, bz = 5046.0;
    const fid = addFeat('m', { id: 'jaksel_bundaran_senayan', n: 'Bundaran Senayan · Patung Pemuda Membangun', t: 'monument', h: 25 }, [bx, bz], 24);

    /* 1. Pulau Taman Tetes Air Bundaran Senayan mengikuti persis poligon OSM w367667398 (22 titik) + lis andesit-putih */
    const rParkBs = REC.a ? REC.a.find(x => x.id === 'w367667398') : null;
    if (rParkBs && rParkBs.r) {
      const rgPk = ctx.orient([ctx.pts2(rParkBs.r[0])])[0];
      LMK.put(matAndesite, ext([rgPk], -0.10, 0.56), fid);
      LMK.put(matDprWhite, ext([safeInset(rgPk, 0.45)], 0.52, 0.66), fid);
      const lawnR = safeInset(rgPk, 1.35);
      if (lawnR && lawnR.length >= 4) LMK.put(matGbkTurf, ext([lawnR], 0.62, 0.72), fid);
    }
    /* 2. Kolam Air Mancur Granit Bertingkat 2-Tahap (R luar 17.6 m, persis w119773144 -> AIR BIRU-TOSKA JERNIH DI ATAS BATU!) */
    LMK.put(matAndesite,  cyl(bx, bz, -0.05, 0.85, 17.6, 17.3, 40), fid);
    LMK.put(matAndesite,  new THREE.CylinderGeometry(17.55, 17.55, 0.30, 40, 1, true).translate(bx, 0.90, bz), fid);
    LMK.put(matDprWhite,  new THREE.TorusGeometry(17.15, 0.38, 8, 40).rotateX(Math.PI * 0.5).translate(bx, 1.06, bz), fid);
    LMK.put(matPoolBlu,   cyl(bx, bz, 0.80, 0.18, 16.85, 16.85, 40), fid); /* permukaan air biru-toska jernih (top = 0.98 m!) */
    /* 24 rusuk batu penopang tepi luar kolam + 24 lampu sorot bawah air hangat + 16 nosel semburan perunggu */
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      const frR = frame(bx + Math.cos(a) * 17.35, bz + Math.sin(a) * 17.35, a);
      LMK.put(matDprWhite,  box(frR, 0, 0, 0.15, 0.72, 0.96, 0.52), fid);
      LMK.put(matWarmAmber, new THREE.SphereGeometry(0.24, 6, 5).translate(bx + Math.cos(a) * 16.1, 1.08, bz + Math.sin(a) * 16.1), fid);
    }
    buildPatungPemuda(ctx, fid, { dark: matPemudaTerrazzo, pale: matDprWhite, foam: matFoamWhite });

    /* 8 Tiang Lampu Hias Protokol Bundaran Senayan di trotoar terluar (teratur rapi, NOL tabrak jalan/kanopi!) */
    for (const [lx, lz] of [
      [-3134, 5012], [-3074, 5004], [-3058, 5032], [-3062, 5066],
      [-3094, 5088], [-3130, 5082], [-3148, 5052], [-3142, 5026],
    ]) {
      LMK.put(matDprIron,   cyl(lx, lz, 0.15, 7.6, 0.22, 0.14, 8), fid);
      LMK.put(matDprIron,   cyl(lx, lz, 0.15, 0.9, 0.42, 0.34, 8), fid);
      LMK.put(matWarmAmber, new THREE.SphereGeometry(0.42, 8, 6).translate(lx, 7.92, lz), fid);
    }

    /* B) PINTU MASUK STASIUN MRT SENAYAN MASTERCARD (2 Paviliun Kanopi Lengkung Kaca-Perak + Totem M!) */
    const signMrtSny = mkSenSign('mrtSenayanEnt', 'STASIUN MRT SENAYAN', 'MASTERCARD · PINTU MASUK BUNDARAN', '#0c4a8a', '#ffffff', '#1a9c5a', 768, 176);
    for (const [ex, ez, eyaw] of [[-3044.0, 4950.5, 0.62], [-2976.0, 4944.0, -2.52]]) {
      const fEn = frame(ex, ez, eyaw);
      LMK.put(stoneLM,       box(fEn, 0, 0, 0.10, 15.5, 0.22, 7.6), fid);
      LMK.put(matAndesite,   box(fEn, 0, 0, 0.30, 11.8, 0.95, 5.2), fid);
      LMK.put(matRoofDark,   box(fEn, 0.4, 0, 0.32, 10.6, 0.98, 4.0), fid); /* lubang tangga turun eskalator */
      LMK.put(matCyanGlass,  box(fEn, 0, -2.6, 1.25, 12.2, 2.4, 0.18), fid);
      LMK.put(matCyanGlass,  box(fEn, 0,  2.6, 1.25, 12.2, 2.4, 0.18), fid);
      /* Atap kanopi baja perak-putih melandai dinamis khas MRT Jakarta + soffit LED hangat + lis biru-hijau */
      const gCan = new THREE.BoxGeometry(14.2, 0.36, 6.8);
      gCan.rotateZ(0.11); gCan.rotateY(fEn.ry);
      gCan.translate(ex, 4.35, ez);
      LMK.put(matSencyAcp, gCan, fid);
      LMK.put(matMrtBlueFascia, box(fEn, -6.9, 0, 3.65, 0.38, 0.82, 6.9), fid);
      LMK.put(matMrtGreenAcc,   box(fEn, -6.9, 0, 3.30, 0.42, 0.26, 6.9), fid);
      LMK.put(matWarmAmber,     box(fEn, 0, 0, 3.92, 11.8, 0.16, 4.8), fid);
      for (const du of [-5.4, 0, 5.4]) {
        for (const sd of [-2.6, 2.6]) LMK.put(matSencyAcp, cyl(...fEn.P(du, sd), 0.3, 3.95, 0.16, 0.14, 8), fid);
      }
      /* Totem pylon biru-hijau MRT di mulut eskalator */
      LMK.put(matMrtBlueFascia, box(fEn, -8.4, 2.6, 0.22, 0.52, 5.2, 1.15), fid);
      LMK.put(matMrtGreenAcc,   box(fEn, -8.4, 2.6, 4.95, 0.56, 0.45, 1.20), fid);
      mountLogoOnFrame(ctx, fEn, 0, 3.48, 4.35, 9.6, 1.45, 0, signMrtSny, { mat: matMrtBlueFascia, depth: 0.24, fid, label: 'MRT Senayan Portal' });
    }
  }

  /* C) TEROWONGAN & KANOPI TRANSISI MRT SISINGAMANGARAJA (w1299042491 — 326 m CURVED ARCHITECTURAL OVERHAUL!)
        Mengganti 100% kotak biru-abu generik cacat di jalan sebelah kiri Bundaran Senayan menjadi:
        - Dinding penahan beton U-trough + rel ganda MRT tersembunyi di dalamnya + tanaman median luar
        - 34 Rusuk lengkung portal baja putih arsitektural + atap kaca akustik sian melengkung
        - Pita fasia biru-hijau MRT Jakarta + lampu langit-langit terowongan malam
        - Gerbang portal utara melengkung megah menghadap Bundaran Senayan + haluan median taman! */
  addDet('w1299042491', ({ fid }) => {
    const spine = [
      [-3158.3, 5139.8], [-3176.8, 5179.3], [-3185.8, 5204.0],
      [-3195.3, 5234.3], [-3203.8, 5269.5], [-3209.5, 5301.5],
      [-3214.3, 5337.8], [-3216.3, 5379.5], [-3216.5, 5463.0],
    ];
    const halfW = 5.65;
    /* Sampling halus sepanjang spline 332 m setiap ~8.5 m */
    const samples = [];
    for (let i = 0; i < spine.length - 1; i++) {
      const [ax, az] = spine[i], [bx, bz] = spine[i + 1];
      const segL = Math.hypot(bx - ax, bz - az);
      const nSub = Math.max(2, Math.round(segL / 9.2));
      for (let j = 0; j < nSub; j++) {
        const t = j / nSub;
        samples.push([ax + (bx - ax) * t, az + (bz - az) * t]);
      }
    }
    samples.push(spine[spine.length - 1]);

    const glassPos = [], glassIdx = [];
    for (let i = 0; i < samples.length; i++) {
      const [cxM, czM] = samples[i];
      const prev = samples[Math.max(0, i - 1)], next = samples[Math.min(samples.length - 1, i + 1)];
      const tx = next[0] - prev[0], tz = next[1] - prev[1], tl = Math.hypot(tx, tz) || 1;
      const ux = tx / tl, uz = tz / tl;
      const nx = -uz, nz = ux; /* normal ke sisi kanan-kiri median */
      const yaw = Math.atan2(uz, ux);
      const fM = frame(cxM, czM, yaw);

      /* Ketinggian kanopi akustik: melandai elegan di ujung utara portal, tinggi lapang di badan transisi */
      const prog = i / (samples.length - 1);
      const wallH = 2.15 + Math.sin(prog * Math.PI) * 0.45;
      const archH = 5.45 + Math.sin(prog * Math.PI) * 0.95;

      /* Geometri atap kaca melengkung 5-titik melintang (membentuk kubah kapsul kaca akustik mulus!) */
      const prof = [
        [-halfW, wallH], [-halfW * 0.62, archH - 0.55], [0, archH],
        [ halfW * 0.62, archH - 0.55], [ halfW, wallH],
      ];
      for (const [lv, ly] of prof) {
        glassPos.push(cxM + nx * lv, ly, czM + nz * lv);
      }
      if (i < samples.length - 1) {
        const [nxM, nzM] = samples[i + 1];
        const sLen = Math.hypot(nxM - cxM, nzM - czM) + 0.45;
        const fSeg = frame((cxM + nxM) * 0.5, (czM + nzM) * 0.5, Math.atan2(nzM - czM, nxM - cxM));
        /* Lantai gelap jalur rel di atas aspal (y=0.68 m menutup total marka jalan!) + 2 pasang rel baja MRT Jakarta */
        LMK.put(matRoofDark, box(fSeg, 0, 0, 0.14, sLen, 0.58, halfW * 1.94), fid);
        for (const rv of [-2.4, -1.2, 1.2, 2.4]) LMK.put(matGbkMetal, box(fSeg, 0, rv, 0.73, sLen, 0.12, 0.14), fid);
        /* Dinding beton precast kiri-kanan + lis biru-hijau MRT + semak median luar */
        for (const sd of [-1, 1]) {
          LMK.put(matAndesite,      box(fSeg, 0, sd * (halfW + 0.12), 0.08, sLen, 0.55, 0.92), fid);
          LMK.put(matDprWhite,      box(fSeg, 0, sd * halfW, 0.62, sLen, wallH - 0.55, 0.62), fid);
          LMK.put(matMrtBlueFascia, box(fSeg, 0, sd * (halfW + 0.08), wallH - 0.25, sLen, 0.52, 0.72), fid);
          LMK.put(matMrtGreenAcc,   box(fSeg, 0, sd * (halfW + 0.14), wallH - 0.46, sLen, 0.18, 0.74), fid);
          LMK.put(matHedgeGrn,      box(fSeg, 0, sd * (halfW + 0.92), 0.14, sLen * 0.92, 0.65, 0.85), fid);
        }
        /* Pita lampu hangat bawah kubah terowongan */
        if (i % 2 === 0) LMK.put(matWarmAmber, box(fSeg, 0, 0, archH - 0.32, sLen * 0.62, 0.14, 0.55), fid);
      }

      /* 34 Rusuk lengkung portal baja putih arsitektural (memecah bentuk jadi struktur kelas dunia!) */
      const gRib = new THREE.TorusGeometry(halfW + 0.16, 0.26, 6, 16, Math.PI);
      gRib.scale(1.0, (archH - wallH + 0.28) / (halfW + 0.16), 1.0);
      gRib.rotateY(fM.ry + Math.PI * 0.5);
      gRib.translate(cxM, wallH, czM);
      LMK.put(matWhiteClean, (gRib.index ? gRib.toNonIndexed() : gRib), fid);
      /* Tiang kolom penopang rusuk di kanan-kiri */
      for (const sd of [-1, 1]) {
        LMK.put(matWhiteClean, box(fM, 0, sd * (halfW + 0.18), 0.15, 0.55, wallH + 0.2, 0.72), fid);
      }
    }
    for (let i = 0; i < samples.length - 1; i++) {
      for (let k = 0; k < 4; k++) {
        const a = i * 5 + k, b = a + 1, c = (i + 1) * 5 + k + 1, d = (i + 1) * 5 + k;
        glassIdx.push(a, b, c, a, c, d);
      }
    }
    const gRoofGl = new THREE.BufferGeometry();
    gRoofGl.setAttribute('position', new THREE.Float32BufferAttribute(glassPos, 3));
    gRoofGl.setIndex(glassIdx); gRoofGl.computeVertexNormals();
    LMK.put(matMrtCanopyGl, (gRoofGl.index ? gRoofGl.toNonIndexed() : gRoofGl), fid);

    /* Gerbang Portal Utara Megah menghadap Bundaran Senayan (-3158.3, 5139.8) + haluan median taman! */
    const nYaw = Math.atan2(spine[1][1] - spine[0][1], spine[1][0] - spine[0][0]);
    const fNorth = frame(spine[0][0], spine[0][1], nYaw);
    LMK.put(matDprWhite,      box(fNorth, -1.6, 0, 5.25, 3.8, 1.35, halfW * 2 + 1.8), fid);
    LMK.put(matMrtBlueFascia, box(fNorth, -3.55, 0, 5.35, 0.45, 0.95, halfW * 2 + 1.9), fid);
    LMK.put(matMrtGreenAcc,   box(fNorth, -3.62, 0, 5.05, 0.48, 0.28, halfW * 2 + 1.9), fid);
    for (const sd of [-1, 1]) LMK.put(matDprWhite, box(fNorth, -1.6, sd * (halfW + 0.45), 0.1, 3.6, 5.6, 1.45), fid);
    /* Haluan median taman granit meruncing 18 m ke arah Bundaran Senayan (rapi & elegan!) */
    LMK.put(matAndesite, box(fNorth, -11.5, 0, 0.10, 17.5, 0.42, 7.6), fid);
    LMK.put(matGbkTurf,  box(fNorth, -11.5, 0, 0.48, 15.2, 0.16, 5.8), fid);
    LMK.put(matHedgeRed, box(fNorth, -11.5, 0, 0.62, 11.2, 0.48, 2.4), fid);
    const signMrtTr = mkSenSign('mrtTransSign', 'MRT JAKARTA', 'PORTAL TRANSISI SISINGAMANGARAJA', '#0c4a8a', '#ffffff', '#1a9c5a', 768, 160);
    mountLogoOnFrame(ctx, fNorth, -3.9, 0, 5.85, 10.6, 1.65, -Math.PI * 0.5, signMrtTr, { mat: matMrtBlueFascia, depth: 0.28, fid, label: 'MRT Transition Portal North' });
  });

  /* D) KOMPLEKS KEMENTERIAN ATR/BPN RI (SW BUNDARAN SENAYAN: w227443129, w227443126..128, w520175318/321)
        + HALAMAN UPACARA TAMAN FORMAL & BENDERA MERAH PUTIH (mengganti lahan beton kosong kusam!) */
  {
    const signAtr = mkSenSign('atrBpnMainSign', 'KEMENTERIAN ATR / BPN RI', 'JL. SISINGAMANGARAJA NO. 2 · KEBAYORAN BARU', '#183654', '#ffffff', '#d4a644', 896, 176);
    addDet('w227443129', ({ fid, cx, cz, ring }) => {
      const H = 10.8;
      LMK.put(matAndesite,   ext([ring], -0.15, 1.15), fid);
      LMK.put(matPsCream,    ext([safeInset(ring, 0.15)], 1.15, H), fid);
      LMK.put(matDprBronze,  ext([safeInset(ring, 0.08)], 2.2, 5.0), fid);
      LMK.put(matDprBronze,  ext([safeInset(ring, 0.08)], 6.4, 9.2), fid);
      LMK.put(matDprWhite,   ext([ring], 5.1, 6.2), fid);
      LMK.put(matDprWhite,   ext([ring], H - 0.45, H + 0.45), fid);
      for (const e of edges(ring, 8)) {
        const nP = Math.max(2, Math.floor(e.l / 6.2));
        for (let k = 1; k < nP; k++) LMK.put(matDprWhite, box(e.fr, (k / nP) * e.l, -0.28, 1.1, 0.58, H - 1.2, 0.65), fid);
      }
      /* Atap limasan genteng terakota heritage rapi + lis putih bersih */
      LMK.put(matTerra, polyLimasan(ring, H + 0.40, 3.6, 0.36, 4.2, 4), fid);
      /* Portiko kolonade upacara putih menghadap langsung ke Bundaran Senayan (+x) */
      const fPortAtr = frame(-3183.5, 5066.0, 0.46);
      LMK.put(stoneLM,      box(fPortAtr, 4.5, 0, 0.10, 12.0, 0.25, 22.0), fid);
      LMK.put(matDprWhite,  box(fPortAtr, 3.5, 0, 5.6, 8.8, 0.95, 18.0), fid);
      LMK.put(matWarmAmber, box(fPortAtr, 3.5, 0, 5.42, 7.2, 0.14, 15.6), fid);
      LMK.put(matTerra,     box(fPortAtr, 3.5, 0, 6.55, 9.4, 0.55, 18.8), fid);
      for (const dv of [-7.6, -2.6, 2.6, 7.6]) LMK.put(matDprWhite, cyl(...fPortAtr.P(6.8, dv), 0.3, 5.3, 0.34, 0.30, 10), fid);
      mountLogoOnFrame(ctx, fPortAtr, 8.0, 0, 6.3, 14.5, 2.4, Math.PI * 0.5, signAtr, { mat: matDprWhite, depth: 0.36, fid, label: 'Kementerian ATR/BPN Main' });

      /* TAMAN UPACARA & PLAZA DEPAN ATR/BPN (x:-3178..-3144, z:5034..5092 — mengganti lahan beton kosong!) */
      const fYard = frame(-3164.0, 5064.0, 0.46);
      LMK.put(stoneLM,     box(fYard, 0, 0, 0.08, 28.0, 0.14, 52.0), fid);
      LMK.put(matGbkTurf,  cyl(-3162.5, 5062.0, 0.18, 0.16, 12.8, 12.6, 28), fid);
      LMK.put(matHedgeRed, cyl(-3162.5, 5062.0, 0.32, 0.32, 6.2, 5.8, 20), fid);
      LMK.put(matDprWhite, cyl(-3162.5, 5062.0, 0.32, 0.52, 2.2, 1.8, 14), fid);
      /* Tiang bendera Merah Putih upacara di tengah halaman ATR/BPN */
      LMK.put(matGbkMetal, cyl(-3162.5, 5062.0, 0.82, 14.5, 0.12, 0.07, 8), fid);
      LMK.put(matGbkSeatR, box(frame(-3161.2, 5062.0, 0.3), 0, 0, 14.4, 2.4, 0.65, 0.06), fid);
      LMK.put(matWhiteClean, box(frame(-3161.2, 5062.0, 0.3), 0, 0, 13.75, 2.4, 0.65, 0.06), fid);
      void cx; void cz;
    });
    for (const [aid, aH] of [['w227443126', 11.5], ['w227443127', 11.5], ['w227443128', 14.0], ['w520175318', 8.5], ['w520175321', 6.5]]) {
      addDet(aid, ({ fid, ring }) => {
        LMK.put(matAndesite,  ext([ring], -0.15, 0.95), fid);
        LMK.put(matPsCream,   ext([safeInset(ring, 0.15)], 0.95, aH), fid);
        LMK.put(matDprBronze, ext([safeInset(ring, 0.10)], 2.0, aH - 1.4), fid);
        for (let y = 4.6; y < aH - 1.2; y += 3.6) LMK.put(matDprWhite, ext([ring], y, y + 0.78), fid);
        LMK.put(matDprWhite,  ext([ring], aH - 0.35, aH + 0.35), fid);
        LMK.put(matTerra,     polyLimasan(ring, aH + 0.32, 3.0, 0.34, 3.8, 4), fid);
      });
    }

    /* E) KOMPLEKS KEMENPANRB RI — SUDUT TIMUR BUNDARAN SENAYAN (w122159960, w228016837, w1047766424/425)
          Upgraded with TRUE 3D "KEMENPANRB RI" channel letters (ZERO flat pasted texture!), civic fence, guard kiosk & floral parterre! */
    addDet('w122159960', ({ fid, cx, cz, ring }) => {
      const H = 15.0;
      LMK.put(matAndesite,  ext([ring], -0.15, 1.55), fid);
      LMK.put(matGbkGlass,  ext([safeInset(ring, 0.58)], 1.55, H - 0.8), fid);
      LMK.put(matLuxShop,   ext([safeInset(ring, 0.52)], 1.55, 5.2), fid);
      for (const yB of [5.2, 8.8, 12.4]) LMK.put(matDprWhite, ext([safeInset(ring, 0.08)], yB, yB + 0.92), fid);
      for (const e of edges(ring, 10)) {
        const nP = Math.max(2, Math.floor(e.l / 6.8));
        for (let k = 0; k <= nP; k++) LMK.put(matDprWhite, box(e.fr, (k / nP) * e.l, -0.22, 1.5, 0.65, H - 2.0, 0.72), fid);
      }
      /* Bright clean gravel/membrane roof deck + aligned 3-zone roofscape! */
      const ryP = putCleanRoof(ring, H, matDprWhite, matPsRoofSand, fid, 1.15, 1.35, 0.0);
      roofProps.putRoofMepYard(-2974.0, 4980.0, -0.74, ryP + 0.06, 24.0, 11.5, { screenMat: matDprWhite, screenH: 2.35, fid });
      roofProps.putRoofSkylightAtrium(-2975.0, 5003.0, 0.83, ryP + 0.06, 16.5, 10.0, { curbMat: matDprWhite, frameMat: matSencyAcp, ridgeH: 2.1, fid });
      roofProps.putRoofSolarArray(-2958.0, 4970.0, -0.74, ryP + 0.08, 13.0, 9.2, { fid });
      /* Ceremonial KemenPANRB porte-cochere, granite forecourt, pastel floral parterre & TRUE 3D "KEMENPANRB RI" lettering! */
      const fPanEnt = frame(-2996.0, 4978.0, -0.74);
      LMK.put(stoneLM,       box(fPanEnt, 0, -4.5, 0.08, 30.0, 0.16, 12.0), fid);
      LMK.put(matDprWhite,   box(fPanEnt, 0, -2.5, 5.2, 16.0, 0.78, 6.4), fid);
      LMK.put(matCyanGlass,  box(fPanEnt, 0, -2.5, 5.98, 13.4, 0.18, 4.8), fid);
      LMK.put(matWarmAmber,  box(fPanEnt, 0, -2.5, 5.06, 13.8, 0.10, 5.0), fid);
      for (const du of [-6.4, 6.4]) LMK.put(matDprWhite, cyl(...fPanEnt.P(du, -5.2), -0.15, 5.35, 0.24, 0.22, 8), fid);
      const [ptX, ptZ] = fPanEnt.P(0, -5.82);
      put3DText(LMK, mat3dSenGold, 'KEMENPANRB RI', ptX, 5.32, ptZ, -0.67, -0.74, 0.76, 0.18, fid, 0.15, 0.12, { carrierMat: mat3dSenRail });
      /* Ceremonial Merah Putih flagpole & floral parterre beds framing entrance */
      LMK.put(matGbkMetal,   cyl(-3005.0, 4971.0, 0.08, 13.5, 0.10, 0.05, 8), fid);
      LMK.put(matGbkSeatR,   box(frame(-3003.9, 4971.0, 0.25), 0, 0, 13.0, 2.2, 0.60, 0.06), fid);
      LMK.put(matWhiteClean, box(frame(-3003.9, 4971.0, 0.25), 0, 0, 12.4, 2.2, 0.60, 0.06), fid);
      roofProps.putFloralParterreBed(...fPanEnt.P(-10.5, -8.5), -0.74, 9.5, 2.6, { fid });
      roofProps.putFloralParterreBed(...fPanEnt.P( 10.5, -8.5), -0.74, 9.5, 2.6, { fid });
      /* TRUE 3D beveled channel letters on hollow dark fascia collar facing BOTH Sudirman (NW) & East Civic Garden (NE)! */
      LMK.put(mat3dSenRail, hollowParapet(ring, H - 0.35, H + 1.05, 0.06, 0.24), fid);
      put3DTextOnRing(LMK, edges, mat3dSenGold, 'KEMENPANRB RI', ring, cx, cz, -0.7, -0.7, H - 0.25, 1.38, 0.32, fid, {
        track: 0.15, embed: 0.22, carrierMat: mat3dSenRail,
      });
      put3DTextOnRing(LMK, edges, mat3dSenGold, 'KEMENPANRB RI', ring, cx, cz,  0.7, -0.7, H - 0.25, 1.38, 0.32, fid, {
        track: 0.15, embed: 0.22, carrierMat: mat3dSenRail,
      });
    });
    for (const [kid, kH, isLim] of [['w228016837', 8.8, true], ['w1047766424', 6.5, false], ['w1047766425', 5.5, false]]) {
      addDet(kid, ({ fid, ring }) => {
        LMK.put(matAndesite,  ext([ring], -0.15, 0.85), fid);
        LMK.put(matDprBronze, ext([safeInset(ring, 0.56)], 0.85, kH - 0.6), fid);
        for (let y = 4.2; y < kH - 1.0; y += 3.5) LMK.put(matDprWhite, ext([safeInset(ring, 0.08)], y, y + 0.72), fid);
        for (const e of edges(ring, 7)) {
          const nP = Math.max(2, Math.floor(e.l / 5.2));
          for (let k = 0; k <= nP; k++) LMK.put(matDprWhite, box(e.fr, (k / nP) * e.l, -0.22, 0.85, 0.50, kH - 1.2, 0.64), fid);
        }
        if (isLim) {
          LMK.put(matDprWhite, ext([ring], kH - 0.45, kH + 0.35), fid);
          LMK.put(matTerra,    polyLimasan(ring, kH + 0.30, 2.8, 0.34, 3.4, 4), fid);
        } else {
          putCleanRoof(ring, kH, matDprWhite, matPsRoofSand, fid, 0.65, 0.95, 0.0);
        }
      });
    }
  }

  /* =========================================================================
     10) KAWASAN GELORA · LAPANGAN TEMBAK SENAYAN · KOMPLEKS KEMENPORA · SMA 24
         Perbaikan lengkap Photo 1 (Kurasi arsitektural semua gedung real +
         SMA Negeri 24 Jakarta + 150+ pohon fisik penghijauan anti-gersang!)
     ========================================================================= */
  {
    const signPerbakin = mkSenSign('perbakinSign', 'LAPANGAN TEMBAK SENAYAN', 'PERBAKIN · JL. GELORA NO. 1', '#1b2c44', '#ffffff', '#d62828', 768, 176);
    const signPpitkon  = mkSenSign('ppitkonSign',  'PP-ITKON KEMENPORA RI', 'SPORT SCIENCE & KLINIK OLAHRAGA', '#173766', '#ffffff', '#e0a938', 768, 176);
    const signWismaMp  = mkSenSign('wismaMpSign',  'WISMA MENPORA', 'KEMENTERIAN PEMUDA & OLAHRAGA', '#5c2c20', '#faf2e4', '#d4a24a', 768, 176);
    const signGelora   = mkSenSign('kelGeloraSign', 'KELURAHAN GELORA', 'TANAH ABANG · JAKARTA PUSAT', '#184232', '#ffffff', '#eab308', 640, 164);
    const signSma24    = mkSenSign('sma24Sign',    'SMA NEGERI 24 JAKARTA', 'JL. LAPANGAN TEMBAK · GELORA', '#1b355c', '#ffffff', '#e6a82e', 640, 164);

    /* Helper: proper multi-story recessed-glass architectural shell (FIXES the buried-glass primitive white-box bug!) */
    const buildGeloraBuilding = (ring, H, wallMat, glassMat, fid, { flH = 3.4, spH = 1.05, pilStep = 4.6, plinthH = 1.1, accentMat = null } = {}) => {
      LMK.put(matAndesite, ext([safeInset(ring, 0.08)], -0.15, plinthH), fid);
      /* Recessed glazing sits cleanly exposed at inset 0.52 m behind horizontal spandrel bands & vertical pilasters! */
      LMK.put(glassMat,    ext([safeInset(ring, 0.52)], plinthH, H - 0.8), fid);
      for (let y = plinthH; y < H - 0.9; y += flH) {
        LMK.put(wallMat, ext([safeInset(ring, 0.10)], y, Math.min(H - 0.4, y + spH)), fid);
      }
      LMK.put(wallMat, ext([safeInset(ring, 0.08)], H - 0.85, H), fid);
      if (accentMat) LMK.put(accentMat, ext([scaleR(ring, 1.016)], H - 1.15, H - 0.55), fid);
      for (const e of edges(ring, 6.0)) {
        const nP = Math.max(2, Math.floor(e.l / pilStep));
        for (let k = 0; k <= nP; k++) {
          LMK.put(wallMat, box(e.fr, (k / nP) * e.l, -0.26, plinthH, 0.44, H - plinthH, 0.62), fid);
        }
      }
    };

    /* A) LAPANGAN TEMBAK SENAYAN · PERBAKIN (w496025648, x:-3429..-3339, z:3256..3292 — VERIFIED step_99 & May 2025 SV!) */
    addDet('w496025648', ({ fid, cx, cz, ring, o }) => {
      const H = 8.6;
      buildGeloraBuilding(ring, H, matDprWhite, matDprBronze, fid, { flH: 3.8, spH: 1.0, pilStep: 5.2, plinthH: 1.2 });
      LMK.put(woodLM, ext([safeInset(ring, 0.16)], 4.8, 5.55), fid);
      /* Parallel corrugated shooting-bay canopy overhang (north) + warm terracotta-orange gable range hall roof (step_99!) */
      LMK.put(matDprZincRoof, ext([scaleR(ring, 1.05)], H - 0.85, H - 0.20), fid);
      LMK.put(matPsTerra,     polyLimasan(scaleR(ring, 1.04), H - 0.20, 2.8, 0.35, 4.0, 4), fid);
      /* Covered corrugated metal firing-line shed extending slightly north toward target bays */
      const uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
      LMK.put(matSencyShedGrn, box(o, uM, vM - (o.v1 - o.v0) * 0.5 - 3.2, 4.4, (o.u1 - o.u0) * 0.86, 0.35, 6.5), fid);
      for (let du = -(o.u1 - o.u0) * 0.38; du <= (o.u1 - o.u0) * 0.38; du += 8.0) {
        const [px, pz] = o.P(uM + du, vM - (o.v1 - o.v0) * 0.5 - 5.8);
        LMK.put(matGbkSteel, cyl(px, pz, -0.15, 4.6, 0.14, 0.12, 6), fid);
      }
      mountLogoFlushOnRing(ctx, scaleR(ring, 1.02), cx, cz, 0, 1, 7.0, 18.0, 3.4, signPerbakin, {
        off: 0.65, backing: { mat: matDprWhite, depth: 0.40, fid }, label: 'Lapangan Tembak PERBAKIN',
      });
    });

    /* B) MASJID AL-MUWAHHIDIN KEMENPORA (w163526313, x:-3135..-3110, z:3169..3192 — fixed buried glass!) */
    addDet('w163526313', ({ fid, cx, cz, ring }) => {
      const H = 6.8;
      buildGeloraBuilding(ring, H, matWhiteClean, matDprBronze, fid, { flH: 5.2, spH: 0.95, pilStep: 4.0, plinthH: 0.75 });
      LMK.put(matWhiteClean, hollowParapet(ring, H - 0.5, H + 0.85, 0.0, 1.0), fid);
      LMK.put(matRoofDark,   ext([safeInset(ring, 0.9)], H - 0.3, H + 0.1), fid);
      LMK.put(matWhiteClean, cyl(cx, cz, H + 0.1, 1.25, 6.4, 6.2, 16), fid);
      const gDome = new THREE.SphereGeometry(6.1, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52);
      gDome.scale(1, 0.86, 1); gDome.translate(cx, H + 1.3, cz);
      LMK.put(matDprShell, (gDome.index ? gDome.toNonIndexed() : gDome), fid);
      LMK.put(w1Champ, cyl(cx, cz, H + 6.5, 1.8, 0.24, 0.05, 8), fid);
      LMK.put(matWhiteClean, cyl(cx - 9.2, cz - 8.2, 0.2, 14.5, 1.15, 0.85, 8), fid);
      LMK.put(matDprShell,   new THREE.ConeGeometry(1.15, 2.4, 8).translate(cx - 9.2, 15.8, cz - 8.2), fid);
    });

    /* C) WISMA MENPORA (w228377019, x:-3140..-3099, z:3239..3288 — fixed buried glass!) */
    addDet('w228377019', ({ fid, cx, cz, ring }) => {
      const H = 9.2;
      buildGeloraBuilding(ring, H, matPsCream, matLuxShop, fid, { flH: 3.8, spH: 1.05, pilStep: 4.8, plinthH: 1.1 });
      LMK.put(matTerra, polyLimasan(scaleR(ring, 1.045), H - 0.1, 3.8, 0.45, 5.2, 4), fid);
      mountLogoFlushOnRing(ctx, scaleR(ring, 1.02), cx, cz, -1, 0, 7.2, 15.0, 3.2, signWismaMp, {
        off: 0.65, backing: { mat: matPsCream, depth: 0.40, fid }, label: 'Wisma Menpora',
      });
    });

    /* D) PP-ITKON KEMENPORA RI (w228377025, x:-3239..-3199, z:3258..3334 — fixed buried glass!) */
    addDet('w228377025', ({ fid, cx, cz, ring }) => {
      const H = 14.5;
      buildGeloraBuilding(ring, H, matDprWhite, matGbkGlass, fid, { flH: 3.5, spH: 1.05, pilStep: 4.6, plinthH: 1.2, accentMat: matFxAccent });
      const ry = putCleanRoof(ring, H, matDprWhite, matRoofDark, fid, 1.0, 1.35, 0.0);
      LMK.put(matDprWhite, box(frame(cx, cz, 0), 0, 0, ry, 14.0, 2.2, 10.0), fid);
      mountLogoFlushOnRing(ctx, scaleR(ring, 1.01), cx, cz, -1, 0, 11.4, 16.0, 3.4, signPpitkon, {
        off: 0.55, backing: { mat: matDprWhite, depth: 0.38, fid }, label: 'PP-ITKON Kemenpora',
      });
    });

    /* E) UPT P2TP2A / BADMINTON HALL (w493620949), SPORT CENTRE DPR RI (w493620950), STUDIO MINI MENPORA (w493620951),
          SPORT CENTRE ANNEXES (w493620948, w493620952) & GELORA SUPPORT WINGS (w1449319679, w1379246755)
          — 100% FIXED: exposed recessed glazing, structural pilasters, entry porticoes & satellite-verified pitched roofs (step_99.png!) */
    /* E1) UPT P2TP2A & Badminton Hall MPR/DPR (w493620949): light silver-grey corrugated gable roof + entry portico */
    addDet('w493620949', ({ fid, ring, o }) => {
      const H = 9.8;
      buildGeloraBuilding(ring, H, matDprWhite, matGbkGlass, fid, { flH: 3.6, spH: 1.05, pilStep: 4.4, plinthH: 1.0 });
      LMK.put(matDprZincRoof, polyLimasan(scaleR(ring, 1.04), H - 0.1, 2.9, 0.32, 3.6, 4), fid);
      const uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
      LMK.put(matDprWhite, box(o, uM, vM + (o.v1 - o.v0) * 0.5 + 1.8, 3.85, 12.0, 0.48, 3.8), fid);
      LMK.put(lbGlow,      box(o, uM, vM + (o.v1 - o.v0) * 0.5 + 1.8, 3.74, 10.2, 0.08, 2.4), fid);
      for (const du of [-5.0, 5.0]) LMK.put(matDprWhite, cyl(...o.P(uM + du, vM + (o.v1 - o.v0) * 0.5 + 3.2), -0.15, 4.0, 0.22, 0.20, 8), fid);
    });
    /* E2) Sport Centre DPR RI (w493620950): large dark-slate corrugated gable hall + central skylight ridge + paved parking lot! */
    addDet('w493620950', ({ fid, ring, o }) => {
      const H = 10.6;
      buildGeloraBuilding(ring, H, matPsCream, matGbkGlass, fid, { flH: 3.8, spH: 1.10, pilStep: 4.6, plinthH: 1.1, accentMat: matRoofDark });
      LMK.put(matRoofDark, polyLimasan(scaleR(ring, 1.04), H - 0.1, 3.6, 0.36, 4.2, 5), fid);
      const uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
      LMK.put(matCyanGlass, box(o, uM, vM, H + 3.45, (o.u1 - o.u0) * 0.58, 0.55, 2.8), fid);
      LMK.put(matDprWhite,  box(o, uM - (o.u1 - o.u0) * 0.5 - 1.8, vM, 4.0, 3.8, 0.45, 14.0), fid);
      for (const dv of [-5.8, 0, 5.8]) LMK.put(matGbkSteel, cyl(...o.P(uM - (o.u1 - o.u0) * 0.5 - 3.2, vM + dv), -0.15, 4.15, 0.18, 0.16, 8), fid);
      /* Structured asphalt parking bays & official cars west of Sport Centre DPR (92a655e2.png & step_99.png!) */
      LMK.put(matDprPave, box(frame(-3288, 3234, 1.06), 0, 0, -0.12, 24.0, 0.28, 16.0), fid);
      if (ctx.WORLD_ANCHORS && Array.isArray(ctx.WORLD_ANCHORS.parkedVehicles)) {
        const pv = ctx.WORLD_ANCHORS.parkedVehicles;
        for (let k = 0; k < 5; k++) {
          pv.push({ x: -3293 + k * 2.8, z: 3228 + k * 4.2, rot: 1.06 + Math.PI * 0.5, kind: k % 2 === 0 ? 'sedan' : 'suv' });
        }
      }
    });
    /* E3) Studio Mini Menpora, Sport Centre Annexes & Gelora Support Wings */
    for (const [id, H, roofKind] of [
      ['w493620951', 8.8,  'terra'],
      ['w493620948', 7.2,  'slate'],
      ['w493620952', 7.2,  'terra'],
      ['w1449319679', 8.5, 'terra'],
      ['w1379246755', 11.5, 'zinc'],
    ]) {
      addDet(id, ({ fid, ring }) => {
        buildGeloraBuilding(ring, H, matPsCream, matGbkGlass, fid, { flH: 3.4, spH: 1.0, pilStep: 4.4, plinthH: 0.95 });
        const rMat = roofKind === 'terra' ? matTerra : roofKind === 'slate' ? matRoofDark : matDprZincRoof;
        LMK.put(matPsCream, ext([scaleR(ring, 1.02)], H - 0.65, H + 0.10), fid);
        LMK.put(rMat,       polyLimasan(scaleR(ring, 1.045), H + 0.08, 2.7, 0.34, 3.6, 4), fid);
      });
    }

    /* F) KANTOR KELURAHAN GELORA (w314220069), PUSKESMAS GELORA (w487354384) & BRI GELORA (w496025679) — fixed buried glass! */
    addDet('w314220069', ({ fid, cx, cz, ring }) => {
      const H = 8.4;
      buildGeloraBuilding(ring, H, matDprWhite, matGbkGlass, fid, { flH: 3.6, spH: 0.95, pilStep: 4.2, plinthH: 0.95 });
      LMK.put(matTerra, polyLimasan(scaleR(ring, 1.05), H - 0.05, 3.0, 0.35, 3.8, 4), fid);
      mountLogoFlushOnRing(ctx, scaleR(ring, 1.02), cx, cz, -1, 0, 6.6, 12.0, 2.6, signGelora, {
        off: 0.55, backing: { mat: matDprWhite, depth: 0.35, fid }, label: 'Kelurahan Gelora',
      });
    });
    for (const [id, H, accM] of [['w487354384', 7.2, matDprShell], ['w496025679', 5.8, matFxAccent]]) {
      addDet(id, ({ fid, ring }) => {
        buildGeloraBuilding(ring, H, matDprWhite, matGbkGlass, fid, { flH: 3.4, spH: 0.90, pilStep: 4.0, plinthH: 0.85, accentMat: accM });
        LMK.put(matTerra, polyLimasan(scaleR(ring, 1.04), H - 0.1, 2.0, 0.25, 2.6, 4), fid);
      });
    }

    /* F2) COMPLETE JL. GELORA / LAPANGAN TEMBAK STREETSCAPE (VERIFIED May 2025 Street View!):
           - Red-and-grey patterned brick sidewalks with yellow tactile strips along BOTH sides of Jl. Gelora
           - Green painted bicycle lane along east shoulder + grey steel Z-arm PJU streetlamps
           - PERBAKIN west-side tall matte-green vine concrete wall opposite Gerbang Pancasila switching southward to white-pier black-iron fence!
           - Iconic abandoned circular concrete Jakarta Monorail piers down the center median south of Gerbang Pancasila! */
    {
      const fidGel = addFeat('m', { id: 'jl_gelora_corridor_streetscape', n: 'Koridor Jl. Gelora · Lapangan Tembak Senayan & Pagar PERBAKIN', t: 'streetscape', h: 8.5 }, [-3318, 3235], 24);
      const gelRd = (REC?.r || []).find(r => r.id === DPR_WEST_ROAD_ID);
      if (gelRd && gelRd.p) {
        const gPts = pts2(gelRd.p);
        for (let i = 0; i < gPts.length - 1; i++) {
          const [ax, az] = gPts[i], [bx, bz] = gPts[i + 1];
          if (Math.max(az, bz) < 2890 || Math.min(az, bz) > 3315) continue;
          const L = Math.hypot(bx - ax, bz - az);
          if (L < 2.0) continue;
          const ang = Math.atan2(bz - az, bx - ax);
          const fSeg = frame((ax + bx) * 0.5, (az + bz) * 0.5, ang);
          /* East-side DPR sidewalk (-v = east of south-bound w18565981): red-grey paver + yellow tactile + green bike strip */
          const midZ = (az + bz) * 0.5;
          const isGateMouth = midZ > 3190 && midZ < 3228;
          if (!isGateMouth) {
            LMK.put(matDprPaverG,   box(fSeg, 0, -4.6, -0.05, L + 0.4, 0.16, 2.2), fidGel);
            LMK.put(matDprTactile,  box(fSeg, 0, -3.9,  0.11, L, 0.016, 0.30), fidGel);
            for (let bu = -L * 0.5 + 1.4; bu < L * 0.5 - 0.8; bu += 2.8) {
              LMK.put(matDprMuralRed, box(fSeg, bu, -4.85, 0.112, 0.72, 0.015, 1.5), fidGel);
            }
            /* Alternating black-and-white kanstin curb along east shoulder */
            for (let ku = -L * 0.5 + 0.6; ku < L * 0.5; ku += 1.8) {
              LMK.put((Math.round(ku) & 1) ? matKanstinBlkS : matDprWhite, box(fSeg, ku, -3.45, 0.06, 0.88, 0.16, 0.24), fidGel);
            }
          }
          /* Green-painted bicycle lane strip along east asphalt shoulder */
          LMK.put(matMrtGreenAcc, box(fSeg, 0, -2.65, 0.142, L, 0.022, 1.15), fidGel);
          /* Z-arm grey steel streetlamps spaced ~28 m along east verge */
          const nLamp = Math.max(1, Math.floor(L / 28));
          for (let k = 0; k < nLamp; k++) {
            const uL = -L * 0.5 + (k + 0.5) * (L / nLamp);
            const [lx, lz] = fSeg.P(uL, -3.75);
            if (lz > 3190 && lz < 3230) continue;
            LMK.put(matGbkSteel,  cyl(lx, lz, 0.10, 8.4, 0.12, 0.075, 6), fidGel);
            LMK.put(matGbkSteel,  box(frame(lx, lz, ang), 0, 0.85, 8.25, 0.12, 0.12, 1.85), fidGel);
            LMK.put(matWarmAmber, box(frame(lx, lz, ang), 0, 1.65, 8.12, 0.36, 0.12, 0.68), fidGel);
          }
        }
      }
      /* PERBAKIN west-side perimeter along Jl. Gelora (shifted cleanly behind west sidewalk verge of w496025699!):
         - North opposite Gerbang Pancasila (z=3165..3235): tall 4.2 m matte-green concrete wall with hanging vine strips
         - South (z=3235..3312): white stepped-cap piers + tall black iron spear fence revealing PERBAKIN shooting hall! */
      const perbPts = [[-3366.5, 3165], [-3352.0, 3198], [-3341.0, 3224], [-3329.5, 3250], [-3315.5, 3282], [-3302.0, 3312]];
      for (let i = 0; i < perbPts.length - 1; i++) {
        const [ax, az] = perbPts[i], [bx, bz] = perbPts[i + 1];
        const L = Math.hypot(bx - ax, bz - az), ang = Math.atan2(bz - az, bx - ax);
        const fP = frame((ax + bx) * 0.5, (az + bz) * 0.5, ang);
        if (az < 3230) {
          LMK.put(matSencyShedGrn, box(fP, 0, 0, -0.15, L, 4.15, 0.52), fidGel);
          LMK.put(matDprWhite,     box(fP, 0, 0,  4.00, L + 0.1, 0.16, 0.62), fidGel);
          LMK.put(matHedgeDark,    box(fP, 0, 0.25, 3.25, L - 0.6, 0.95, 0.42), fidGel);
        } else {
          const nBay = Math.max(2, Math.round(L / 5.2)), step = L / nBay;
          for (let b = 0; b < nBay; b++) {
            const u0 = -L * 0.5 + b * step, uM = u0 + step * 0.5;
            LMK.put(matDprWhite, box(fP, u0, 0, -0.15, 0.58, 2.75, 0.58), fidGel);
            LMK.put(matDprWhite, box(fP, u0, 0,  2.60, 0.72, 0.18, 0.72), fidGel);
            LMK.put(matDprWhite, box(fP, uM, 0, -0.15, step, 0.85, 0.34), fidGel);
            LMK.put(matDprIron,  box(fP, uM, 0,  0.90, step - 0.55, 0.06, 0.06), fidGel);
            LMK.put(matDprIron,  box(fP, uM, 0,  2.35, step - 0.55, 0.06, 0.06), fidGel);
            for (let du = -(step - 0.7) * 0.5; du <= (step - 0.7) * 0.5; du += 0.22) {
              LMK.put(matDprIron, box(fP, uM + du, 0, 0.85, 0.03, 1.65, 0.03), fidGel);
            }
          }
        }
      }
      /* Iconic abandoned circular concrete Jakarta Monorail piers on exact Jl. Gelora center median island south of Gerbang Pancasila mouth
         (computed midpoint between OSM w18565981 & w496025699 -> >0.55 m lateral clearance from both carriageways, zero bus clipping!) */
      const monoPts = [[-3311.2, 3254.5], [-3298.5, 3281.5], [-3285.7, 3308.5]];
      const fMed = frame(-3298.5, 3281.5, Math.atan2(3308.5 - 3254.5, -3285.7 - (-3311.2)));
      LMK.put(matDprPaverG, box(fMed, 0, 0, 0.04, 64.0, 0.22, 1.40), fidGel); // slim raised median island clearing both carriageways
      for (const [mx, mz] of monoPts) {
        LMK.put(matDprArchGrey,  cyl(mx, mz, -0.15, 6.2, 0.62, 0.58, 14), fidGel);
        LMK.put(matAndesite,     cyl(mx, mz, -0.15, 0.85, 0.72, 0.68, 14), fidGel);
        LMK.put(matDprTerraRoof, cyl(mx, mz,  6.05, 1.35, 0.42, 0.38, 10), fidGel);
      }
      /* Cull stray Stage-0 trees across Gerbang Pancasila, DPR sport courts & football field, GBK courts/hockey, Indonesia Arena plaza, Kemenpora court & Manggala Plaza! */
      (ctx.CUSTOM_NO_TREE_RECTS ||= []).push(
        [-3346, -3280, 3176, 3238], // Gerbang Pancasila canopy, granite wings & front/SE exit apron
        [-2978, -2872, 2970, 3075], // DPR SE 5 sport courts (zero canopy intrusion into basketball/tennis courts!)
        [-3224, -3080, 2990, 3135], // Lapangan Sepak Bola DPR RI (trees planted strictly outside track by jaksel-iconic-venues.js)
        [-2728, -2626, 3338, 3384], // GBK Outdoor Basketball Courts A-D
        [-2555, -2390, 3254, 3380], // GBK Hockey A & B pitches + central grandstand
        [-3072, -2902, 3380, 3518], // Indonesia Arena pale-grey granite plaza
        [-3225, -3158, 3228, 3282], // Kemenpora fenced green sport court
        [-3072, -3018, 2454, 2518], // Manggala Wanabakti Plaza Ir. Soedjono Soerjo
      );
    }

    /* G) SMA NEGERI 24 JAKARTA (EXACT OSM w119765250 own:true — ZERO Stage-0 generic overlap!
          VERIFIED Street View step_259.png: 3-story mint-green concrete classroom wings, white louver corridors,
          dark-grey pitched roofs, green-pier white-cap + reddish-brown spear fence along Jl. Gelora & crisp basketball court!) */
    addDet('w119765250', ({ fid, ring, o, cx, cz }) => {
      const H = 10.5;
      LMK.put(matAndesite, ext([ring], -0.15, 0.75), fid);
      LMK.put(matSmaMint,  ext([safeInset(ring, 0.08)], 0.75, H), fid);
      LMK.put(matGbkGlass, ext([safeInset(ring, 0.52)], 1.4, H - 0.8), fid);
      for (const yB of [0.75, 4.15, 7.55]) {
        LMK.put(matSmaMint,  ext([safeInset(ring, 0.05)], yB, yB + 0.92), fid);
        LMK.put(matDprWhite, ext([ring], yB + 0.92, yB + 1.24), fid);
      }
      for (const e of edges(ring, 5.0)) {
        const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
        const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
        for (let s = 1.6; s < e.l - 1.0; s += 4.2) {
          LMK.put(matSmaMint, box(e.fr, s, -0.28 * outS, 0.75, 0.48, H - 0.9, 0.52), fid);
        }
      }
      LMK.put(matRoofDark, polyLimasan(scaleR(ring, 1.04), H - 0.05, 2.75, 0.30, 3.8, 4), fid);
      /* North return classroom wing + 3D white SMA NEGERI 24 JAKARTA lettering + green-pier brown-spear Jl. Gelora fence */
      const fNorth = frame(-3429.0, 2962.0, 0);
      LMK.put(matSmaMint,  box(fNorth, 0, 0, -0.15, 24.0, 10.2, 11.5), fid);
      LMK.put(matGbkGlass, box(fNorth, 0, 0,  1.4,  24.2,  2.2,  9.2), fid);
      LMK.put(matGbkGlass, box(fNorth, 0, 0,  5.0,  24.2,  2.2,  9.2), fid);
      LMK.put(matDprWhite, box(fNorth, 0, 0,  3.8,  24.5,  0.65, 12.0), fid);
      LMK.put(matDprWhite, box(fNorth, 0, 0,  7.5,  24.5,  0.65, 12.0), fid);
      LMK.put(matRoofDark, hip(fNorth, -12.6, 12.6, -6.2, 6.2, 10.1, 12.8), fid);
      put3DText(LMK, matDprWhite, 'SMA NEGERI 24 JAKARTA', cx + 8.6, 8.95, cz, 1, 0, 0.78, 0.14, fid, 0.12, 0.08);
      for (let fz = 2962; fz <= 3034; fz += 4.5) {
        LMK.put(matSmaMint,  box(frame(-3415.5, fz, 0), 0, 0, -0.15, 0.45, 2.25, 0.45), fid);
        LMK.put(matDprWhite, box(frame(-3415.5, fz, 0), 0, 0,  2.10, 0.55, 0.14, 0.55), fid);
        if (fz < 3032) {
          LMK.put(matSmaMint, box(frame(-3415.5, fz + 2.25, 0), 0, 0, -0.15, 0.28, 0.72, 4.3), fid);
          LMK.put(matPsTerra, box(frame(-3415.5, fz + 2.25, 0), 0, 0,  1.25, 0.08, 1.45, 4.1), fid);
        }
      }
      /* Z-fight-free blue basketball & ceremony court strictly elevated above ground (0.16..0.24 -> lines 0.245..0.27) + hoops */
      const fSmaC = frame(-3426.0, 3004.0, 0);
      LMK.put(matDprWhite,   box(fSmaC, 0, 0, 0.12, 17.2, 0.10, 29.2), fid);
      LMK.put(matGbkCourt,   box(fSmaC, 0, 0, 0.22, 16.0, 0.06, 28.0), fid);
      LMK.put(matWhiteClean, box(fSmaC, 0, 0, 0.285, 15.2, 0.025, 0.22), fid);
      for (const sd of [-1, 1]) {
        LMK.put(matWhiteClean, box(fSmaC, 0, sd * 13.4, 0.285, 15.2, 0.025, 0.20), fid);
        LMK.put(matGbkSteel,   cyl(-3426.0, 3004.0 + sd * 13.9, 0.22, 3.2, 0.09, 0.08, 6), fid);
        LMK.put(matDprWhite,   box(fSmaC, 0, sd * 13.1, 2.95, 1.8, 1.05, 0.08), fid);
      }
      LMK.put(spireM, cyl(-3424.0, 2986.0, 0.18, 11.0, 0.08, 0.04, 6), fid);
      void o;
    });

    /* H) PENGHIJAUAN POHON FISIK MULTI-SPESIES (FIXED: routed to ctx.state.EXTRA_TREES instead of stale TREEDATA!)
          Strict narrow-verge safe species (`ketapang_tier`, `glodokan`, `palem`, `tabebuya`, `tabebuya_yel`, `semak_tropis`)
          with clear exclusion zones for Gerbang Pancasila apron, Sport Centre, Tennis Courts & Jl. Gelora carriageway! */
    const EXTRA_GEL_T = (ctx.state.EXTRA_TREES ||= []);
    if (!window.__EXTRA_SHRUBS) window.__EXTRA_SHRUBS = [];
    const gSp = [11, 2, 3, 13, 11, 4, 15, 3, 11, 2, 13, 15];
    let gi = 0;
    const addGelTree = (x, z, sp, sc = 0.86) => {
      if (x > -3346 && x < -3280 && z > 3176 && z < 3238) return; // keep Gerbang Pancasila canopy & exit apron clear
      EXTRA_GEL_T.push([x, z, sp, sc, 1.0, 2]);
    };
    const addGelBush = (x, z, ang = 0, col = [0.19, 0.54, 0.21]) => {
      window.__EXTRA_SHRUBS.push([x, 0.20, z, ang, 1.42, 0.88, 1.32, col[0], col[1], col[2]]);
    };
    /* 1) Sabuk hijau rimbun antara Jl. Tentara Pelajar, SMA 24, Pintu Belakang DPR & Lapangan Tembak (-3448..-3290, 2985..3245) */
    for (let x = -3448; x <= -3300; x += 20) {
      for (let z = 2985; z <= 3240; z += 20) {
        if (x < -3412 && z < 3065) continue; // SMAN 24 campus
        if (x > -3342 && x < -3286 && z > 3176 && z < 3236) continue; // Gerbang Pancasila apron & canopy
        if (Math.abs(x - (-3330 + (z - 3205) * 0.52)) < 14) continue; // Jl. Gelora carriageway
        const sp = gSp[(gi++) % gSp.length];
        addGelTree(x + ((gi % 3) - 1) * 3.5, z + (((gi >> 1) % 3) - 1) * 3.5, sp, 0.84);
        if (gi % 2 === 0) addGelBush(x + 3.2, z - 2.6, gi * 0.6, sp === 13 ? [0.74, 0.60, 0.18] : [0.18, 0.53, 0.22]);
      }
    }
    /* 2) Rindang Taman Kemenpora, Wisma Menpora, PP-ITKON & Kelurahan Gelora (strictly clear of buildings & Tennis MPR!) */
    for (let x = -3250; x <= -3085; x += 22) {
      for (let z = 3130; z <= 3365; z += 24) {
        if (x > -3294 && x < -3236 && z > 3242 && z < 3298) continue; // Lapangan Tennis MPR
        if (x > -3290 && x < -3204 && z > 3180 && z < 3246) continue; // Sport Centre / UPT / Studio Mini
        const sp = gSp[(gi++) % gSp.length];
        addGelTree(x + (gi % 5) - 2, z + ((gi * 3) % 5) - 2, sp, 0.86);
        if (gi % 2 === 0) addGelBush(x + 2.8, z + 2.4, gi * 0.5, sp === 4 ? [0.74, 0.34, 0.44] : [0.20, 0.55, 0.22]);
      }
    }
    /* 3) Barisan pohon tepi Lapangan Tembak Senayan sisi selatan & utara (strictly west of Jl. Gelora carriageway!) */
    for (let x = -3430; x <= -3322; x += 18) {
      addGelTree(x, 3348, gSp[(gi++) % gSp.length], 0.88);
      if (x <= -3362) addGelTree(x, 3218, gSp[(gi++) % gSp.length], 0.82);
      addGelBush(x + 3, 3345, gi * 0.4);
    }

    /* =========================================================================
       11) COMPLIMENTARY SURROUNDINGS & CORRIDOR STREETSCAPES (TVRI · FAIRMONT · BINUS JWC)
           Menjawab celah procedural street-furniture (jalan `primary` & compound `own:true`
           dilewati empty-lot context & parkir jalanan -> kita bangun detailing komplementer lengkap:
           gerbang, pos jaga, OB Van TVRI, monumen nama, bendera, lampu PJU, bollard, pot taman,
           bangku publik, zebra cross & pepohonan tropis bebas tabrakan!)
       ========================================================================= */
    /* Sterilkan apron halaman depan TVRI, Fairmont & BINUS/Moestopo dari prop generik acak! */
    (ctx.CUSTOM_STERILE_RECTS ||= []).push(
      [-3085, -2875, 3274, 3344], // Halaman depan & parkir Kompleks TVRI Senayan
      [-3233, -3198, 4178, 4334], // Forecourt & drop-off Fairmont Jakarta
      [-3505, -3365, 5025, 5046], // Halaman kampus BINUS JWC & Universitas Moestopo
    );

    const putPjuLamp = (lx, lz, yaw, fidL, isBronze = false) => {
      const mPole = isBronze ? matFairBronze : matGbkSteel;
      const fL = frame(lx, lz, yaw);
      LMK.put(mPole,        cyl(lx, lz, 0.14, 8.6, 0.14, 0.08, 6), fidL);
      LMK.put(mPole,        box(fL, 0, 0.72, 8.45, 0.14, 0.12, 1.65), fidL);
      LMK.put(matWarmAmber, box(fL, 0, 1.42, 8.32, 0.42, 0.14, 0.72), fidL);
    };
    const putBench = (bx, bz, yaw, fidB) => {
      const fB = frame(bx, bz, yaw);
      LMK.put(matGbkSteel, box(fB, -0.78, 0, 0.18, 0.12, 0.44, 0.50), fidB);
      LMK.put(matGbkSteel, box(fB,  0.78, 0, 0.18, 0.12, 0.44, 0.50), fidB);
      LMK.put(woodLM,      box(fB, 0, 0, 0.58, 1.95, 0.08, 0.52), fidB);
      LMK.put(woodLM,      box(fB, 0, -0.22, 0.72, 1.95, 0.36, 0.08), fidB);
    };
    const putPlanter = (px, pz, yaw, fidP, wP = 2.4, dP = 1.15) => {
      LMK.put(matAndesite, box(frame(px, pz, yaw), 0, 0, 0.16, wP, 0.46, dP), fidP);
      addGelBush(px, pz, yaw, [0.18, 0.54, 0.22]);
    };
    const putObVan = (vx, vz, yaw, fidV) => {
      /* OB Van Siaran Luar TVRI: truk boks putih bersih + strip biru-navy TVRI + antena parabola uplink atap! */
      const fV = frame(vx, vz, yaw);
      LMK.put(matWhiteClean, box(fV, -0.65, 0, 0.48, 5.2, 2.35, 2.25), fidV);
      LMK.put(matTvriNavy,   box(fV, -0.65, 0, 1.25, 5.26, 0.42, 2.30), fidV);
      LMK.put(matTvriBlue,   box(fV, -0.65, 0, 1.68, 5.26, 0.18, 2.30), fidV);
      LMK.put(matWhiteClean, box(fV,  2.75, 0, 0.48, 1.75, 2.05, 2.15), fidV);
      LMK.put(matTvriGlass,  box(fV,  3.15, 0, 1.38, 1.05, 0.85, 2.20), fidV);
      LMK.put(matGbkTruss,   box(fV,  0.55, 0, 0.18, 6.2, 0.32, 1.95), fidV);
      /* Parabola uplink satelit di atap boks OB Van */
      const [dx, dz] = fV.P(-1.2, 0);
      LMK.put(matGbkSteel, cyl(dx, dz, 2.83, 0.55, 0.16, 0.12, 6), fidV);
      const gObD = new THREE.SphereGeometry(0.95, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.40);
      gObD.rotateX(0.65); gObD.translate(dx, 3.65, dz);
      LMK.put(matWhiteClean, gObD, fidV);
    };
    const putParkedSedan = (cxP, czP, yaw, matBody, fidC) => {
      const fC = frame(cxP, czP, yaw);
      LMK.put(matBody,      box(fC, 0, 0, 0.28, 4.35, 0.78, 1.80), fidC);
      LMK.put(matFairGlass, box(fC, -0.22, 0, 0.98, 2.35, 0.56, 1.56), fidC);
    };

    /* ---- 11A) KOMPLEKS TVRI SENAYAN & KORIDOR JL. GERBANG PEMUDA ---- */
    {
      const fidT = addFeat('m', { id: 'senayan_tvri_surroundings', n: 'Gerbang Utama, Parkir OB Van & Trotoar Jl. Gerbang Pemuda TVRI', t: 'streetscape', h: 7 }, [-2965, 3315], 24);
      const gpAng = Math.atan2(3312.5 - 3357.0, -2910.0 - (-3090.0)); // tepat sejajar Jl. Gerbang Pemuda (-0.242 rad)

      /* Gerbang Utama Monumental LPP TVRI membentang rapi di antara pos jaga w1389275313 & w1389275312 (bebas jalur w760197543!) */
      const fGate = frame(-2933.2, 3308.6, gpAng);
      LMK.put(matTvriConcrete, box(fGate, 0, 0, 5.45, 14.5, 1.05, 2.6), fidT);
      LMK.put(matTvriNavy,     box(fGate, 0, 1.32, 5.40, 14.7, 1.15, 0.26), fidT);
      LMK.put(matWarmAmber,    box(fGate, 0, 0, 5.32, 12.2, 0.14, 1.6), fidT);
      for (const du of [-6.4, 6.4]) {
        LMK.put(matTvriConcrete, box(fGate, du, 0, 0.10, 1.35, 5.4, 1.8), fidT);
        LMK.put(matTvriNavy,     box(fGate, du, 0.92, 0.10, 1.45, 1.2, 0.20), fidT);
      }
      /* Palang pintu boom merah-putih di gerbang masuk & keluar TVRI */
      LMK.put(matTvriMastRed, box(fGate, -3.4, 0.6, 1.05, 3.6, 0.12, 0.12), fidT);
      LMK.put(matWhiteClean,  box(fGate,  3.4, 0.6, 1.05, 3.6, 0.12, 0.12), fidT);
      mountLogoOnFrame(ctx, fGate, 0, 1.52, 6.10, 11.4, 2.75, 0, logoTvriGate, {
        mat: matTvriNavy, depth: 0.24, fid: fidT, label: 'Gerbang Utama LPP TVRI',
      });

      /* Monumen Landmark `LPP TVRI` bercahaya di depan taman Jl. Gerbang Pemuda (-2968, 3322) */
      const fTvMon = frame(-2968.0, 3322.5, gpAng);
      LMK.put(matAndesite,     box(fTvMon, 0, 0, 0.08, 12.6, 0.55, 2.6), fidT);
      LMK.put(matTvriConcrete, box(fTvMon, 0, 0, 0.62, 11.2, 3.15, 1.15), fidT);
      LMK.put(matTvriNavy,     box(fTvMon, 0, 0, 3.76, 11.4, 0.26, 1.25), fidT);
      mountLogoOnFrame(ctx, fTvMon, 0, 0.66, 2.30, 10.4, 2.55, 0, logoTvriGate, {
        mat: matTvriNavy, depth: 0.16, fid: fidT, label: 'Monumen Jl. Gerbang Pemuda TVRI',
      });

      /* Plasa Tiang Bendera Upacara TVRI di depan persimpangan GPPS & TVRI Jakarta (-2958.5, 3294.5) */
      LMK.put(stoneLM,     cyl(-2958.5, 3294.5, 0.06, 0.36, 4.6, 4.3, 18), fidT);
      LMK.put(matHedgeGrn, cyl(-2958.5, 3294.5, 0.36, 0.28, 3.2, 3.0, 18), fidT);
      for (const [dx, fc1, fc2] of [[-2.0, matTvriNavy, matTvriBlue], [0, matGbkSeatR, matWhiteClean], [2.0, matTvriBlue, matWhiteClean]]) {
        LMK.put(spireM, cyl(-2958.5 + dx, 3294.5, 0.42, dx === 0 ? 14.5 : 12.2, 0.10, 0.04, 6), fidT);
        const fy = dx === 0 ? 13.6 : 11.4;
        LMK.put(fc1, box(frame(-2957.4 + dx, 3294.5, 0.3), 0, 0, fy, 2.1, 0.62, 0.06), fidT);
        LMK.put(fc2, box(frame(-2957.4 + dx, 3294.5, 0.3), 0, 0, fy - 0.62, 2.1, 0.62, 0.06), fidT);
      }

      /* 5 OB Van Satelit TVRI + Deretan Mobil Parkir Rapi di Area Parkir Asli OSM (w1389275293, w1389275294, w1389275297) */
      for (const [vx, vz, vang] of [
        [-2978.0, 3304.0, gpAng],
        [-2969.0, 3302.0, gpAng],
        [-2986.0, 3325.0, gpAng + Math.PI * 0.5],
        [-2994.0, 3327.0, gpAng + Math.PI * 0.5],
        [-2892.0, 3286.0, 0],
      ]) putObVan(vx, vz, vang, fidT);
      const tvriCars = [
        [-3052, 3325, gpAng + 1.57, matCarSilver], [-3047, 3326.5, gpAng + 1.57, matCarLuxDark],
        [-3042, 3328, gpAng + 1.57, matWhiteClean], [-3035, 3330, gpAng + 1.57, matCarTaxiBlu],
        [-3014, 3329, gpAng + 1.57, matCarLuxDark], [-3008, 3327.5, gpAng + 1.57, matCarSilver],
        [-2918, 3286, 1.57, matCarLuxDark], [-2913, 3286, 1.57, matCarSilver],
        [-2908, 3286, 1.57, matWhiteClean], [-2902, 3286, 1.57, matCarLuxDark],
      ];
      for (const [cxP, czP, cAng, cMat] of tvriCars) {
        putParkedSedan(cxP, czP, cAng, cMat, fidT);
        /* Marka garis parkir putih terstruktur di bawah tiap mobil/OB van TVRI */
        LMK.put(matWhiteClean, box(frame(cxP, czP, cAng), 0, 1.45, 0.10, 4.6, 0.03, 0.12), fidT);
      }

      /* Promenade Trotoar Granit, Pagar TVRI Otentik (Pilar Batu Gelap + Kisi Besi Putih — VERIFIED step_93/95!),
         Kinked White Y-Arm LED Streetlamps, GBK South Promenade (striped grey/cream + green bike crossing + 4 black bollards
         + dark-grey/green LED totems — VERIFIED step_169/171!), & Zebra Cross Jl. Gerbang Pemuda! */
      const fGpSw = frame(-2996.0, 3332.5, gpAng);
      LMK.put(matDprPaverG,  box(fGpSw, 0, 0, 0.08, 178.0, 0.14, 4.4), fidT);
      LMK.put(matDprTactile, box(fGpSw, 0, 1.65, 0.22, 174.0, 0.02, 0.32), fidT);
      LMK.put(matMrtGreenAcc, box(fGpSw, 0, 3.2, 0.142, 174.0, 0.022, 1.35), fidT); // green bike lane along Jl. Gerbang Pemuda
      for (let u = -82; u <= 82; u += 18) {
        if (Math.abs(u - 64) < 12 || Math.abs(u + 68) < 12) continue;
        const [px, pz] = fGpSw.P(u, -1.5);
        /* Authentic TVRI fence (step_93/95 May 2025): dark-grey stone-clad piers on low plinth + WHITE vertical iron picket panels! */
        LMK.put(matAndesite, box(frame(px, pz, gpAng), -7.2, 0, 0.10, 0.68, 2.45, 0.68), fidT);
        LMK.put(matAndesite, box(frame(px, pz, gpAng),  7.2, 0, 0.10, 0.68, 2.45, 0.68), fidT);
        LMK.put(matAndesite, box(frame(px, pz, gpAng),  0,   0, 0.16, 14.5, 0.92, 0.38), fidT);
        LMK.put(matDprWhite, box(frame(px, pz, gpAng),  0,   0, 1.95, 13.8, 0.06, 0.06), fidT);
        for (let du = -6.5; du <= 6.5; du += 0.32) {
          LMK.put(matDprWhite, box(frame(px, pz, gpAng), du, 0, 1.08, 0.035, 0.96, 0.035), fidT);
        }
        /* Iconic Jakarta white kinked Y-arm LED streetlamp (step_93 & step_171!) */
        const [lx, lz] = fGpSw.P(u + 4.5, 1.45);
        const fYl = frame(lx, lz, gpAng);
        LMK.put(matDprWhite,  cyl(lx, lz, 0.14, 7.6, 0.11, 0.08, 6), fidT);
        LMK.put(matDprWhite,  box(fYl, 0, 0.95, 7.8, 0.10, 0.12, 2.2), fidT);
        LMK.put(matWarmAmber, box(fYl, 0, 1.95, 7.7, 0.38, 0.12, 0.66), fidT);
        const [bx, bz] = fGpSw.P(u - 4.0, 0.6);
        putPlanter(bx, bz, gpAng, fidT, 2.4, 1.1);
        if (Math.round(u) % 36 === 0) putBench(...fGpSw.P(u + 1.0, 0.2), gpAng, fidT);
        for (const bo of [-6.0, 0.0, 6.0]) {
          const [blx, blz] = fGpSw.P(u + bo, 1.95);
          LMK.put(matGbkSteel,  cyl(blx, blz, 0.20, 0.88, 0.10, 0.09, 6), fidT);
          LMK.put(matWarmAmber, cyl(blx, blz, 1.02, 0.14, 0.11, 0.11, 6), fidT);
        }
        const [tx, tz] = fGpSw.P(u, -3.2);
        addGelTree(tx, tz, u % 36 === 0 ? 3 : 11);
      }
      /* GBK South Jl. Gerbang Pemuda Promenade (Indonesia Arena & Panahan frontage, VERIFIED step_169 & step_171!):
         Striped grey/cream pedestrian deck, yellow tactile strip, green bike crossing + 4 black bollards, dark-grey/green LED totems, & white-pier black-picket GBK fence! */
      const fGbkS = frame(-2910.0, 3364.0, gpAng);
      LMK.put(matDprPaverG,  box(fGbkS, 0, 0, 0.06, 220.0, 0.16, 5.2), fidT);
      LMK.put(matDprTactile, box(fGbkS, 0, -1.2, 0.22, 214.0, 0.02, 0.34), fidT);
      for (let u = -96; u <= 96; u += 12) {
        LMK.put(matDprTravertine, box(fGbkS, u, 0.2, 0.222, 3.2, 0.015, 4.4), fidT); // striped cream/grey promenade bays
        LMK.put(matDprWhite,      box(fGbkS, u, 3.1, -0.15, 0.58, 2.55, 0.58), fidT); // GBK white stepped-cap piers
        LMK.put(matDprIron,       box(fGbkS, u + 6.0, 3.1, 1.95, 11.4, 0.06, 0.06), fidT);
        LMK.put(matDprIron,       box(fGbkS, u + 6.0, 3.1, 0.45, 11.4, 0.06, 0.06), fidT);
        for (let du = 0.8; du < 11.2; du += 0.35) LMK.put(matDprIron, box(fGbkS, u + du, 3.1, 0.45, 0.03, 1.75, 0.03), fidT);
        if (Math.round(u) % 48 === 0) {
          /* Dark-grey/green tall GBK LED totem billboard + green bike crossing with 4 black bollards (step_169/171!) */
          LMK.put(matSencyDarkGrn, box(fGbkS, u + 2.0, -2.0, 0.14, 1.2, 4.8, 0.48), fidT);
          LMK.put(matMrtGreenAcc,  box(fGbkS, u + 2.0, -2.0, 1.10, 1.26, 0.55, 0.52), fidT);
          LMK.put(matMrtGreenAcc,  box(fGbkS, u - 4.0, -2.2, 0.224, 3.6, 0.02, 1.8), fidT);
          for (const bo of [-1.2, -0.4, 0.4, 1.2]) LMK.put(matDprIron, cyl(...fGbkS.P(u - 4.0 + bo, -2.1), 0.22, 0.92, 0.07, 0.07, 6), fidT);
        }
      }
      /* Zebra Cross Penyeberangan Jl. Gerbang Pemuda (TVRI <-> Senayan Park SPARK!) */
      const fZebT = frame(-2952.0, 3334.5, gpAng);
      for (let dv = -4.2; dv <= 4.2; dv += 1.65) {
        LMK.put(matWhiteClean, box(fZebT, 0, dv, 0.14, 4.4, 0.03, 0.85), fidT);
      }
    }

    /* ---- 11B) KORIDOR PROMENADE MEWAH JL. ASIA AFRIKA — FAIRMONT JAKARTA (z = 4175..4440) ---- */
    {
      const fidF = addFeat('m', { id: 'senayan_fairmont_streetscape', n: 'Promenade Granit & Koridor Jl. Asia Afrika Fairmont Jakarta', t: 'streetscape', h: 9 }, [-3236, 4260], 20);
      /* Sambungkan trotoar granit mewah ke sisi timur Jl. Asia Afrika (z=4178..4445, x=-3232.0, bebas badan jalan w651878443!) */
      const fFaSw = frame(-3232.2, 4255.0, 0);
      LMK.put(stoneLM, box(fFaSw, 0, 0, 0.08, 3.6, 0.14, 152.0), fidF);
      /* Sisi barat Jl. Asia Afrika (tepi Senayan Golf Club, x=-3258.5, z=4180..4430) */
      LMK.put(stoneLM, box(frame(-3258.2, 4265.0, 0), 0, 0, 0.08, 3.6, 0.14, 165.0), fidF);
      for (let z = 4186; z <= 4332; z += 20) {
        /* Lewati mulut masuk-keluar driveway Fairmont di z~4176 dan z~4316 */
        const skipEast = Math.abs(z - 4316) < 10;
        if (!skipEast) {
          putPjuLamp(-3231.4, z, Math.PI * 0.5, fidF, true);
          LMK.put(matFairBronze, cyl(-3233.2, z + 5.5, 0.20, 0.90, 0.10, 0.09, 6), fidF);
          LMK.put(matWarmAmber,  cyl(-3233.2, z + 5.5, 1.04, 0.14, 0.11, 0.11, 6), fidF);
          if (Math.abs(z - 4254) > 26) {
            putPlanter(-3231.2, z + 10.0, Math.PI * 0.5, fidF, 2.2, 1.0);
            /* Hanya Palem Raja ramping (sp=3) di strip arrival Fairmont agar NOL tabrak kanopi Porte-Cochère! */
            if (z < 4226 || z > 4278) addGelTree(-3230.2, z + 10.0, 3);
          }
        }
        /* Sisi barat (Golf) + median tengah Jl. Asia Afrika (x = -3244.8) */
        putPjuLamp(-3257.4, z + 6, -Math.PI * 0.5, fidF, true);
        if (Math.abs(z - 4254) > 12) addGelTree(-3244.8, z + 4, 3);
      }
      /* Zebra Cross Penyeberangan Fairmont <-> Senayan National Golf Club (z = 4254.0) */
      for (let sx = -3254.5; sx <= -3234.5; sx += 2.6) {
        if (Math.abs(sx + 3244.8) < 2.2) continue;
        LMK.put(matWhiteClean, box(frame(sx, 4254.0, 0), 0, 0, 0.155, 1.75, 0.03, 4.2), fidF);
      }
      LMK.put(matAndesite, box(frame(-3244.8, 4254.0, 0), 0, 0, 0.14, 2.6, 0.22, 9.6), fidF);
      addGelBush(-3244.8, 4251.5, 0, [0.18, 0.54, 0.22]);
      addGelBush(-3244.8, 4256.5, 0, [0.18, 0.54, 0.22]);
    }

    /* ---- 11C) HALAMAN KAMPUS BINUS JWC · MOESTOPO & KORIDOR JL. TERUSAN HANG LEKIR I ---- */
    {
      const fidB = addFeat('m', { id: 'senayan_binus_hang_lekir_streetscape', n: 'Plasa Kampus BINUS JWC, Universitas Moestopo & Koridor Jl. Hang Lekir I', t: 'streetscape', h: 9 }, [-3415, 5038], 22);
      /* Apron paving granit halaman depan BINUS JWC (x:-3434..-3366, z:5025..5043.2 — bebas SPBU Pertamina x=-3359!) */
      LMK.put(stoneLM, box(frame(-3400.0, 5034.0, 0), 0, 0, 0.05, 68.0, 0.12, 18.2), fidB);
      /* Pos Keamanan Kampus & Palang Boom di pulau tengah antara jalur masuk x=-3395.5 & keluar x=-3384.5 */
      const fSecB = frame(-3390.0, 5039.2, 0);
      LMK.put(matAndesite,    box(fSecB, 0, 0, 0.14, 4.4, 0.26, 6.2), fidB);
      LMK.put(matBinusAcp,    box(fSecB, 0, -0.4, 0.40, 2.6, 2.75, 3.0), fidB);
      LMK.put(matBinusGlass,  box(fSecB, 0, -0.4, 1.25, 2.68, 1.15, 2.4), fidB);
      LMK.put(matBinusBlue,   box(fSecB, 0, -0.4, 3.15, 3.2, 0.34, 3.6), fidB);
      LMK.put(matBinusOrange, box(fSecB, 0, -0.4, 3.49, 3.25, 0.12, 3.65), fidB);
      /* Palang boom masuk & keluar BINUS JWC */
      LMK.put(matBinusOrange, box(fSecB, -3.4, 0.8, 1.02, 3.2, 0.10, 0.10), fidB);
      LMK.put(matBinusOrange, box(fSecB,  3.4, 0.8, 1.02, 3.2, 0.10, 0.10), fidB);

      /* MONUMEN PYLON RESMI `BINUS @SENAYAN · JWC CAMPUS` (public/logos/binus.png) menghadap Jl. Hang Lekir I! */
      const fBinPy = frame(-3407.5, 5041.2, 0);
      LMK.put(matAndesite,    box(fBinPy, 0, 0, 0.12, 9.2, 0.48, 1.9), fidB);
      LMK.put(matBinusAcp,    box(fBinPy, 0, 0, 0.58, 8.2, 2.85, 0.95), fidB);
      LMK.put(matBinusBlue,   box(fBinPy, -4.15, 0, 0.58, 0.45, 3.10, 1.08), fidB);
      LMK.put(matBinusOrange, box(fBinPy,  4.15, 0, 0.58, 0.45, 3.10, 1.08), fidB);
      mountLogoOnFrame(ctx, fBinPy, 0, 0.54, 2.05, 7.6, 1.95, 0, logoBinusPylon, {
        mat: matBinusBlue, depth: 0.14, fid: fidB, label: 'BINUS JWC Street Pylon',
      });

      /* 3 Tiang Bendera Kampus BINUS (Merah Putih + BINUS Blue + BINUS Orange) + Bangku Mahasiswa + Parkir Drop-off */
      LMK.put(matAndesite, box(frame(-3420.5, 5035.8, 0), 0, 0, 0.14, 7.8, 0.34, 2.6), fidB);
      for (const [fx, fc1, fc2] of [[-3422.8, matBinusBlue, matWhiteClean], [-3420.5, matGbkSeatR, matWhiteClean], [-3418.2, matBinusOrange, matWhiteClean]]) {
        LMK.put(spireM, cyl(fx, 5035.8, 0.42, fx === -3420.5 ? 11.8 : 10.2, 0.08, 0.04, 6), fidB);
        const fy = fx === -3420.5 ? 11.2 : 9.6;
        LMK.put(fc1, box(frame(fx + 0.95, 5035.8, 0.25), 0, 0, fy, 1.85, 0.55, 0.06), fidB);
        LMK.put(fc2, box(frame(fx + 0.95, 5035.8, 0.25), 0, 0, fy - 0.55, 1.85, 0.55, 0.06), fidB);
      }
      for (const bx of [-3426.0, -3413.5, -3401.5]) putBench(bx, 5027.8, 0, fidB);
      for (const [cxP, cMat] of [[-3428.5, matCarTaxiBlu], [-3423.0, matCarSilver], [-3417.5, matCarLuxDark], [-3404.0, matCarTaxiBlu]]) {
        putParkedSedan(cxP, 5031.2, Math.PI * 0.5, cMat, fidB);
      }
      /* Dinding pembatas rendah rapi antara BINUS JWC & Universitas Moestopo (x = -3436.8) */
      LMK.put(matAndesite, box(frame(-3436.8, 5012.0, 0), 0, 0, 0.08, 0.45, 1.45, 56.0), fidB);

      /* Halaman depan Universitas Prof. Dr. Moestopo (x:-3502..-3440, z:5029..5043.2) + gerbang & tiang bendera */
      LMK.put(stoneLM,        box(frame(-3471.0, 5036.0, 0), 0, 0, 0.05, 62.0, 0.12, 14.0), fidB);
      LMK.put(matMoestopoMar, box(frame(-3464.5, 5041.2, 0), 0, 0, 0.14, 1.2, 2.5, 1.2), fidB);
      LMK.put(matMoestopoMar, box(frame(-3457.5, 5041.2, 0), 0, 0, 0.14, 1.2, 2.5, 1.2), fidB);
      LMK.put(spireM,         cyl(-3484.0, 5035.5, 0.16, 11.5, 0.08, 0.04, 6), fidB);

      /* TROTOAR GRANIT, PJU, BOLLARD, PLANTER, BANGKU & 2 ZEBRA CROSS SEPANJANG JL. TERUSAN HANG LEKIR I! */
      LMK.put(stoneLM, box(frame(-3418.0, 5043.4, 0), 0, 0, 0.08, 174.0, 0.14, 2.4), fidB);
      LMK.put(stoneLM, box(frame(-3418.0, 5052.8, 0), 0, 0, 0.08, 174.0, 0.14, 2.6), fidB);
      for (let x = -3496; x <= -3334; x += 22) {
        const skipNorth = (x > -3398 && x < -3380) || (x > -3364 && x < -3354) || (x > -3466 && x < -3456);
        if (!skipNorth) {
          putPjuLamp(x, 5043.6, 0, fidB, false);
          putPlanter(x + 7.5, 5043.2, 0, fidB, 2.2, 0.95);
          /* Jaga jarak tajuk pohon dari sudut SW Moestopo (x < -3488) & sightline logo depan BINUS (-3424..-3396) */
          if (x > -3486 && (x < -3426 || x > -3394)) addGelTree(x + 7.5, 5042.2, 3);
        }
        /* Sisi selatan Jl. Terusan Hang Lekir I (sederet restoran / Beautika / kafe) */
        const skipSouth = x > -3462 && x < -3434; // bebas mulut simpang Jl. Hang Lekir
        if (!skipSouth) {
          putPjuLamp(x + 11, 5052.6, Math.PI, fidB, false);
          if (x % 44 === 0) putBench(x + 4, 5053.0, Math.PI, fidB);
        }
      }
      /* 2 Zebra Cross Penyeberangan Kampus: depan BINUS JWC (x=-3413) & depan Univ. Moestopo (x=-3472) */
      for (const zx of [-3413.0, -3472.0]) {
        for (let dz = -2.2; dz <= 2.2; dz += 1.1) {
          LMK.put(matWhiteClean, box(frame(zx, 5048.0 + dz, 0), 0, 0, 0.155, 3.8, 0.03, 0.56), fidB);
        }
      }
    }
  }

  /* Contextual Urban Environment Grammar — Jl. Asia Afrika Corridor (Plaza Senayan <-> Senayan City <-> Driving Range <-> STC) */
  initSenayanAsiaAfrikaCorridor(ctx, { matDprIron, matGbkSteel, matGbkTurf, matWarmAmber });

  /* Senayan · Sudirman South · Senopati Suites · Kompleks Kemendikbudristek · Summitmas Community Park */
  initSenayanSudirmanDetail(ctx, {
    matPsCream, matDprBronze, matDprWhite, matPsRoofSand, matSencyAcp,
    mat3dSenSilver, mat3dSenGold, mat3dSenBlue, mat3dSenRail,
  });
}
