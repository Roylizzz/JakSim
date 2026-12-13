import { buildScbdPromenade } from './scbd-promenade.js';
import { createEastFrontages } from './scbd-east-frontages.js';
import { PARC_TOWERS, buildParcTower, buildMotoplexScbd } from './scbd-parc18-frontage.js';
import { createScbdParkShells } from './scbd-park-shells.js';
import { buildFairgrounds, buildLot8 } from './scbd-market-fairgrounds.js';
import * as THREE from 'three';
import {
  PLINTH_EMBED_Y, createEdgeFrame, dominantWallAngle, safeRoofBox, strutBetween, tubeBetween,
} from '../arch/tectonic-kernel.js';
import { put3DText } from './text-3d.js';
import { mkOfficialLogoMat, mountLogoFlushOnRing, mountLogoOnFrame } from './official-logos.js';
import { createJakartaUrbanProps } from './jakarta-urban-props.js';
import { grandLuckyPlan, buildGrandLuckyApproach } from './scbd-grandlucky.js';
import { buildAshtaDistrict8 } from './ashta-district8.js';

/**
 * SCBD Comprehensive District Architecture & Environmental Realm Module (Tectonic Overhaul):
 *  - Enforces AGENTS.md invariants across every building:
 *      * Zero bounding-box roof overhangs on concave footprints (safeRoofBox margin >= 1.8 m)
 *      * Zero inverted glass recess (all glazing strictly inset >= 0.55 m behind structure)
 *      * Zero primitive Cone/Sphere shortcuts (real architectural frames, ribs, struts, conservatories)
 *      * True 3D extruded beveled channel lettering (put3DText) + verified official brand emblems
 *      * Stage-1 wind-physical trees routed cleanly to ctx.state.EXTRA_TREES (never stale TREEDATA)
 *  1. ASHTA District 8 (textured charcoal-basalt + warm travertine galleries, open Level 8 garden, 3D ASHTA)
 *  2. West SCBD & Sudirman Frontage: GrandLucky Lot 12 (cream stucco + royal-blue fascia + 3D cap emblem),
 *     SCBD Fairgrounds Lot 14 (2-story industrial-tropical dining arcade), Plaza Asia (true hip-strut pyramid),
 *     Menara Sudirman, Sudirman Mansion, Summitmas I, Black Owl SCBD.
 *  3. Habitat Park (ribbed conservatory + 7-bay wave hall + 3D portal), SCBD Park Lot 6-8 (13 mitered
 *     pavilions + iconic curved black-steel leaf-ribbed shade canopies + emerald 3D batik star monument),
 *     SCBD Park Lot 8 (market + recreation halls), 18 Parc Place & Motoplex SCBD.
 *  4. East SCBD: Capital Residence podium & ziggurat towers, Electronic City (royal-blue metal facade +
 *     flat dark roof + official triple-arc & 3D lettering), The H Club (northwest arc + stacked white channel letters),
 *     Apartemen Kusuma Candra, Elysee SCBD (3D gold), Masjid Al-Kautsar (white multi-dome + twin minarets).
 *  5. Bundaran SCBD Landscaped Reflecting Fountain Monument + EV Hubs + Shuttle Shelters + 11 Curated
 *     Surrounding SCBD Buildings (Lot 12 Annex w493605762, Garage w122159948, Masjids, Halte, MK House, etc.).
 */

export const SCBD_ENV_CURATION = {
  /* District 8 ASHTA Atrium & Black Owl */
  w498714775:  { n: '25hours Hotel The Oddbird / ASHTA District 8', h: 138, st: 2, t: 'hotel', own: true, note: 'Menara 25hours Hotel The Oddbird (OSM District 8 Residential Tower 3, 138 m) di atas podium mal ASHTA District 8: kaki travertine berbingkai granit arang, layar berlubang, forecourt Senopati dengan dinding air granit hitam.' },
  w1560949446: { n: 'Black Owl SCBD & Indonesia Eximbank Annex', h: 18, st: 2, t: 'commercial', own: true, note: 'Paviliun dining & lounge kontemporer Black Owl SCBD berfasad obsidian-putih dengan sirip perunggu vertikal & kaca menjorok.' },

  /* Sudirman Frontage & West SCBD */
  w119744573:  { n: 'Plaza Asia (ex Plaza ABDA)', h: 100, st: 1, t: 'office', own: true, note: 'Menara perkantoran granit sampanye 27 lantai di Jl. Jend. Sudirman Kav. 59 bermahkota atap piramida kaca-baja berangka jurai.' },
  w122160070:  { n: 'Plaza Asia Office Park', h: 14, st: 1, t: 'office', own: true, note: 'Podium & sayap perkantoran Plaza Asia menghadap koridor Sudirman.' },
  w122160064:  { n: 'Menara Sudirman', h: 83.2, st: 1, t: 'office', own: true, note: 'Menara perkantoran neoklasik silinder berkolonade & kubah berusuk tembaga-verdigris di Jl. Jend. Sudirman Kav. 60.' },
  w122160054:  { n: 'Sudirman Mansion', h: 122.5, st: 2, t: 'apartments', own: true, note: 'Menara hunian mewah 36 lantai berfasad batu sampanye & kaca gelap di jantung koridor Sudirman-SCBD.' },
  w227442903:  { n: 'Summitmas I', h: 79.1, st: 1, t: 'office', own: true, note: 'Menara perkantoran modernis karya Nikken Sekkei (1985) berpanel pracetak putih bersih di Jl. Jend. Sudirman Kav. 61-62.' },
  w656621437:  { n: 'Gedung Dr. KRT Radjiman Wedyodiningrat', h: 80, st: 1, t: 'office', own: true, note: 'Menara perkantoran bersudut lengkung granit krem & kaca biru di sisi Sequis Center Sudirman.' },
  w122159954:  { n: 'GrandLucky Superstore SCBD', h: 11, st: 2, t: 'supermarket', own: true, note: 'Supermarket flagship GrandLucky SCBD Lot 12 berfasad stucco krem-putih lengkung, fascia biru royal tua, emblem 3D topi visor kuning-merah, kanopi kantilever abu arang & pelataran parkir luas.' },
  w123422055:  { n: 'SCBD Fairgrounds / Bengkel Space · Lot 14', h: 12.3, st: 2, t: 'commercial', own: true, note: 'Kompleks kuliner dan hiburan Fairgrounds, termasuk Bottega dan Bengkel Space. Posisi persis pintu tiap tenant belum terverifikasi.' },

  /* Habitat Park, SCBD Park (Lot 6-8) & 18 Parc Place */
  w1244186471: { n: 'Habitat Park SCBD (Paviliun Botani & Kori)', h: 8, st: 2, t: 'commercial', own: true, note: 'Taman botani & oasis urban Habitat Park SCBD Lot 6 lengkap aula gelombang membran putih 7-bay, konservatori kaca berusuk, kolam koi & portal kayu-baja.' },
  w228375703: { n: 'SCBD Park · ALVA Experience Center / west hall', h: 10, st: 2, t: 'commercial', own: true, note: 'ALVA di sisi barat Lot 6, OSM n3722288372. Tenant lain tidak disimpulkan.' },
  w228375704: { n: 'SCBD Park · East Hall', h: 11, st: 2, t: 'commercial', own: true, note: 'Aula timur, sisi pejalan kaki di barat. Partisi atap interpretasi.' },
  w1047093428: { n: 'SCBD Park · Dining Gallery', h: 9.5, st: 2, t: 'commercial', own: true, note: 'Galeri di timur koridor pejalan kaki; pembagian ruang interpretasi.' },
  w498977778:  { n: 'SCBD Park Pavilion A', h: 6.5, st: 2, t: 'commercial', own: true, note: 'Paviliun butik F&B modern di koridor SCBD Park.' },
  w498977779: { n: 'Titik Temu Coffee SCBD', h: 9.25, st: 2, t: 'commercial', own: true, note: 'OSM n3742367709. Rumah tropis dengan galeri terbuka dan pelana genteng.' },
  w498977780: { n: 'Imperial Kitchen & Dimsum · SCBD Park', h: 6.5, st: 2, t: 'commercial', own: true, note: 'OSM n3740002425, sisi pejalan kaki menghadap timur.' },
  w528667328:  { n: 'SCBD Park Pavilion D', h: 6.5, st: 2, t: 'commercial', own: true, note: 'Paviliun kuliner & lounge SCBD Park.' },
  w528667329:  { n: 'SCBD Park Pavilion E', h: 6.5, st: 2, t: 'commercial', own: true, note: 'Paviliun kuliner & teras pergola SCBD Park.' },
  w528667395:  { n: 'SCBD Park Concierge & Restroom Pavilion', h: 4.5, st: 2, t: 'commercial', own: true, note: 'Paviliun layanan pengunjung bergaya tropis minimalis di SCBD Park.' },
  w528667396:  { n: 'SCBD Park Pavilion F', h: 6.5, st: 2, t: 'commercial', own: true, note: 'Paviliun dining selatan SCBD Park.' },
  w557560303: { n: 'K3 Mart · SCBD Park', h: 8.5, st: 2, t: 'commercial', own: true, note: 'OSM n4242555864. Portal toska dan kaca lantai atas.' },
  w557560305:  { n: 'SCBD Park Pavilion H', h: 7.5, st: 2, t: 'commercial', own: true, note: 'Paviliun kafe dua tingkat berkaca penuh di SCBD Park.' },
  w557560306: { n: 'Ramen 38 · SCBD Park', h: 6.5, st: 2, t: 'commercial', own: true, note: 'OSM n11565244218. Kisi kayu pada muka gelap.' },
  w228375706:  { n: 'SCBD Park Lot 8 / SESA Organic Market', h: 10, st: 2, t: 'commercial', own: true, note: 'Pasar organik di sisi barat dan ruang rekreasi SCBD Park. Pembagian ruang dan tinggi atap merupakan estimasi.' },
  w528667325: { n: 'Mr. Park · SCBD', h: 8.5, st: 2, t: 'commercial', own: true, note: 'OSM n7315487507, bangunan terpisah di jalan servis selatan. Nomor lot berbeda antarsumber.' },
  w528667345:  { n: '18 Parc Place SCBD - Tower A', h: 42, st: 2, t: 'office', own: true, note: 'Perkantoran Lot 18 dengan curtain wall menghadap Southway, grid beton ke sisi belakang, dan atap servis terang.' },
  w528667344:  { n: '18 Parc Place SCBD - Tower B', h: 42, st: 2, t: 'office', own: true, note: 'Menara perkantoran butik Tower B 18 Parc Place SCBD.' },
  w528667343:  { n: '18 Parc Place SCBD - Tower C', h: 42, st: 2, t: 'office', own: true, note: 'Menara perkantoran butik Tower C 18 Parc Place SCBD.' },
  w528667342:  { n: '18 Parc Place SCBD - Tower D', h: 42, st: 2, t: 'office', own: true, note: 'Menara perkantoran butik Tower D 18 Parc Place SCBD.' },
  w528667341:  { n: '18 Parc Place SCBD - Tower E', h: 42, st: 2, t: 'office', own: true, note: 'Menara perkantoran butik Tower E 18 Parc Place SCBD.' },
  w528667349: { n: 'Beer Hall SCBD', h: 10.5, st: 2, t: 'commercial', own: true, note: 'OSM Beer Hall, sisi masuk menghadap Southway. Atap pelana dan detail luar interpretasi.' },
  w528667350:  { n: 'Hyundai Driving Experience · SCBD Lot 19', h: 11, st: 2, t: 'commercial', own: true, note: 'Fasilitas Hyundai Driving Experience dan pengisian EV di Lot 19. Hyundai Motorstudio Senayan Park merupakan lokasi berbeda.' },
  w528667326:  { n: 'Motoplex SCBD (Piaggio / Vespa Gallery)', h: 10, st: 2, t: 'commercial', own: true, note: 'Galeri otomotif kontemporer Motoplex SCBD berfasad arang tajam bersudut miring dengan jendela showroom kaca tinggi & pita brand warna.' },

  /* East SCBD: Capital Residence, Electronic City, H Club, Kusuma Candra, Elysee, Masjid Al-Kautsar */
  w228320888:  { n: 'The Capital Residence Podium & Checkerboard Courtyard', h: 20, st: 1, t: 'apartments', own: true, note: 'Podium granit kolonade The Capital Residence SCBD lengkap pelataran papan catur hitam-putih, clubhouse pergola & dinding penahan palem raja.' },
  w1244589755: { n: 'The Capital Residence (Towers 1 & 2)', h: 161, st: 2, t: 'apartments', own: true, note: 'Menara residensial mewah 38 lantai berkaca gelap-perunggu, pilaster balkon putih & mahkota ziggurat persegi 3 tingkat bercahaya hangat.' },
  w1244589756: { n: 'The Capital Residence (Tower 3)', h: 148, st: 2, t: 'apartments', own: true, note: 'Menara barat The Capital Residence SCBD bermahkota ziggurat persegi 3 tingkat.' },
  w189016559:  { n: 'SCBD Suites (The Capital Complex)', h: 112, st: 2, t: 'apartments', own: true, note: 'Menara apartemen mewah SCBD Suites berfasad granit hangat & mahkota ziggurat persegi di timur Capital Residence.' },
  w121870254: { n: 'Electronic City SCBD', h: 15.10, st: 2, t: 'retail', own: true, note: 'Gerai Lot 22. Bidang biru, huruf timbul bertingkat, sayap perak dan deret kaca. Susunan utilitas dan tinggi perkiraan.' },
  w528667369: { n: 'MK House SCBD', h: 12.25, st: 2, t: 'hotel', own: true, note: 'Penginapan dengan kisi putih, dua jendela atap, carport dan gerbang hitam. Orientasi ke akses barat.' },
  ov_0e12ec00b3: { n: '', h: 5.90, st: 1, t: 'commercial', own: true, note: 'Jejak Overture di sisi selatan Lot 8. Fasad servis interpretatif, tanpa atribusi penyewa.' },
  w528667364: { n: '', h: 4.18, st: 1, t: 'residential', own: true, note: 'Tulodong Bawah. Atap dan teras perkiraan.' },
  w528667365: { n: '', h: 5.03, st: 1, t: 'residential', own: true, note: 'Tulodong Bawah. Rumah dengan teras ke utara, interpretasi.' },
  w528667366: { n: '', h: 8.08, st: 2, t: 'residential', own: true, note: 'Sisi barat jalur kendaraan. Dua tingkat dan balkon perkiraan.' },
  w528667367: { n: '', h: 8.35, st: 2, t: 'residential', own: true, note: 'Tulodong Bawah VII. Selubung dimundurkan dari badan jalan.' },
  w528667368: { n: '', h: 8.12, st: 2, t: 'residential', own: true, note: 'Tulodong Bawah VII. Balkon dan pelana interpretatif.' },
  w528667370: { n: '', h: 4.18, st: 1, t: 'residential', own: true, note: 'Tulodong Bawah. Teras dan atap perkiraan.' },
  w528667371: { n: '', h: 4.25, st: 1, t: 'residential', own: true, note: 'Tulodong Bawah. Akses sela dan bentuk atap perkiraan.' },
  w528667372: { n: '', h: 5.22, st: 1, t: 'residential', own: true, note: 'Tulodong Bawah VII. Bentuk hunian perkiraan.' },
  w528667373: { n: '', h: 5.57, st: 1, t: 'residential', own: true, note: 'Tulodong Bawah VIII. Teras ke utara; fungsi rinci belum pasti.' },
  w528667374: { n: '', h: 5.44, st: 1, t: 'residential', own: true, note: 'Tulodong Bawah VIII. Teras ke utara dan bentuk atap perkiraan.' },
  w492281468: { n: 'The H Club SCBD', h: 14, st: 2, t: 'commercial', own: true, note: 'Fasad hitam melengkung dan tanda putih ke jalan masuk barat laut. Atap terang dan sisi servis interpretasi.' },
  w1244589758: { n: 'Apartemen Kusuma Candra - Tower 3', h: 87.5, st: 1, t: 'apartments', own: true, note: 'Menara tertinggi (23 lantai) Apartemen Kusuma Candra bergaya Mediterania modern beratap limasan terakota.' },
  w1244589757: { n: 'Apartemen Kusuma Candra - Tower 2', h: 66.5, st: 1, t: 'apartments', own: true, note: 'Menara tengah (17 lantai) Apartemen Kusuma Candra beratap genteng terakota menghadap kolam laguna.' },
  w1244589759: { n: 'Apartemen Kusuma Candra - Tower 1', h: 28, st: 1, t: 'apartments', own: true, note: 'Menara rendah (6 lantai) Apartemen Kusuma Candra bergaya resor Mediterania dengan kolam renang laguna.' },
  w498717449:  { n: 'Élysée SCBD', h: 24, st: 2, t: 'commercial', own: true, note: 'Pusat gaya hidup & fine dining melengkung Élysée SCBD Lot 21 berfasad batu kapur, kisi perunggu, kaca menjorok & lettering 3D emas.' },
  w521807766:  { n: 'Masjid Al-Kautsar SCBD', h: 12, st: 1, t: 'mosque', own: true, note: 'Masjid utama kawasan SCBD bergaya klasik putih berkubah jamak perak-putih & dua menara ramping di samping Gedung Artha Graha.' },

  /* Wave P3: Curated Surrounding SCBD Buildings (replaces generic procedural filler blocks!) */
  w493605762:  { n: 'SCBD Lot 12 West Service & Retail Annex', h: 8.2, st: 2, t: 'commercial', own: true, note: 'Bangunan ritel & servis pendukung Lot 12 di sisi barat GrandLucky Superstore berfasad krem-arang kontemporer.' },
  w122159948:  { n: 'SCBD Lot 12 Structured Parking Garage', h: 10.5, st: 1, t: 'parking', own: true, note: 'Gedung parkir bertingkat berkisi beton & baja gelap di tepi barat laut Lot 12 SCBD.' },
  w520234585:  { n: 'East SCBD Corporate Office Tower', h: 56, st: 2, t: 'office', own: true, note: 'Menara perkantoran kaca perak-biru & pracetak modern 14 lantai di tepi timur kawasan SCBD.' },
  w157344788:  { n: 'East SCBD Commercial & Conference Hall', h: 13.5, st: 2, t: 'commercial', own: true, note: 'Gedung komersial batu travertine & tirai kaca menjorok di koridor timur SCBD.' },
  w656621439:  { n: 'West SCBD Commercial Pavilion South', h: 12, st: 2, t: 'commercial', own: true, note: 'Paviliun komersial modern travertine & baja gelap di koridor barat Sequis-Sudirman.' },
  w656621438:  { n: 'West SCBD Commercial Pavilion North', h: 9.5, st: 2, t: 'commercial', own: true, note: 'Paviliun komersial koridor Sudirman-SCBD berkaca menjorok & atap terpagari.' },
  w521807781:  { n: 'Masjid Nurul Islam SCBD', h: 9.0, st: 1, t: 'mosque', own: true, note: 'Masjid lingkungan Masjid Nurul Islam di tepi selatan SCBD berkubah putih-hijau & menara ramping.' },
  w1244589745: { n: 'Masjid An-Nur SCBD', h: 8.5, st: 1, t: 'mosque', own: true, note: 'Paviliun masjid modern Masjid An-Nur SCBD berfasad putih bersih & kubah berusuk.' },
  w1214084116: { n: 'Halte TransJakarta Senayan Bank Jakarta', h: 7.5, st: 2, t: 'commercial', own: true, note: 'Halte busway modern TransJakarta Senayan Bank Jakarta beratap kanopi baja perak & dinding kaca.' },
  w881012940:  { n: 'Senopati-SCBD Boutique Office Tower', h: 32, st: 2, t: 'office', own: true, note: 'Menara perkantoran butik 8 lantai berfasad travertine & kaca perunggu di persimpangan barat daya SCBD-Senopati.' },
  /* Wave P4: 14 Adjacent Jl. Tulodong Bawah, 18 Parc Place Edge, East SCBD & Lot 17 South Buildings (eliminates jarring generic filler blocks!) */
  w528667346:  { n: '18 Parc Place North Dining Pavilion', h: 8.5, st: 2, t: 'commercial', own: true, note: 'Paviliun dining & kantor butik modern antara 18 Parc Place dan Lot 8.' },
  w975651131:  { n: 'Subform & SCBD South Lifestyle Pavilion', h: 7.2, st: 2, t: 'commercial', own: true, note: 'Paviliun gaya hidup & kafe tropis-modern arang-kayu di seberang bundaran 18 Parc Place (terverifikasi Street View Apr 2025).' },
  w528667340:  { n: 'Jl. Tulodong Bawah Boutique Residence West', h: 8.5, st: 2, t: 'residential', own: true, note: 'Hunian & kantor butik modern beratap limasan terakota tepat di belakang 18 Parc Place Tower C-D.' },
  w528667337:  { n: 'Jl. Tulodong Bawah Villa South', h: 7.0, st: 2, t: 'residential', own: true, note: 'Vila tropis Kebayoran Baru beratap limasan di belakang 18 Parc Place Tower D-E.' },
  w528667398:  { n: 'Tulodong Bawah Garden Office', h: 8.5, st: 2, t: 'office', own: true, note: 'Kantor butik travertine & taman atap di sisi timur Jl. Tulodong Bawah VI.' },
  w528667363:  { n: 'Tulodong Bawah Courtyard Villa North', h: 8.5, st: 2, t: 'residential', own: true, note: 'Hunian modern-tropis beratap limasan terakota di sisi timur Hyundai / 18 Parc Place.' },
  w528667393:  { n: 'Widya Chandra South Residence', h: 8.8, st: 2, t: 'residential', own: true, note: 'Kediaman modern-tropis beratap limasan & teras hijau di sisi tenggara The H Club SCBD.' },
  w498717439:  { n: 'Batik Kuring SCBD Heritage Dining Pavilion', h: 8.5, st: 1, t: 'restaurant', own: true, note: 'Restoran Batik Kuring SCBD beratap joglo limasan terakota bertingkat & kolom kayu jati menghadap Jl. Widya Chandra V (terverifikasi Street View).' },
  w498717440:  { n: 'Batik Kuring East Dining Wing', h: 6.4, st: 1, t: 'restaurant', own: true, note: 'Sayap dining timur beratap limasan terakota di kompleks kuliner Widya Chandra V.' },
  w498717436:  { n: 'Widya Chandra V Heritage Pavilion', h: 6.2, st: 1, t: 'restaurant', own: true, note: 'Paviliun kuliner & taman beratap genteng terakota di sisi timur Batik Kuring SCBD.' },
  w498717451:  { n: 'AKASTA Jakarta (SCBD Lot 21)', h: 9.6, st: 2, t: 'commercial', own: true, note: 'Venue fine dining & teater kontemporer AKASTA Jakarta SCBD Lot 21 berfasad arang, kisi kayu hangat, kanopi putih bertingkat & lettering 3D emas.' },
  w498717453:  { n: 'SCBD Lot 21 South Dining Annex', h: 7.4, st: 2, t: 'commercial', own: true, note: 'Paviliun gaya hidup & dining kontemporer di selatan AKASTA / Élysée SCBD Lot 21.' },
  w517813596:  { n: 'Widya Chandra Boutique Lounge', h: 8.4, st: 2, t: 'commercial', own: true, note: 'Paviliun lounge modern arang-kayu & taman atap di sisi timur The H Club SCBD.' },
  w528667397:  { n: 'Widya Chandra Garden Pavilion', h: 6.8, st: 2, t: 'commercial', own: true, note: 'Paviliun komersial travertine & atap taman di selatan kompleks Kusuma Candra.' },
  w228320886:  { n: 'East SCBD Corporate Annex North', h: 10.5, st: 2, t: 'office', own: true, note: 'Sayap perkantoran kaca-perak dengan taman atap di sisi timur The Capital Residence.' },
  w520234587:  { n: 'Artha Graha East Garden Annex', h: 9.2, st: 2, t: 'office', own: true, note: 'Paviliun perkantoran granit & kaca gelap di sisi selatan Masjid Al-Kautsar / Artha Graha.' },
  w124080197:  { n: 'Masjid Nurul Iman Senopati', h: 7.5, st: 1, t: 'mosque', own: true, note: 'Masjid lingkungan Masjid Nurul Iman di sisi selatan Lot 17 SCBD - Jl. Tulodong Atas berkubah hijau & serambi bersih.' },
};

export function initScbdDistrictEnv(ctx, H) {
  const { frame, hollowParapet, polyLimasan, edges } = ctx.LK;
  const {
    LMK, REC, ROADS, WORLD_ANCHORS, addDet, addFeat, archGlassPBR, archSolidPBR,
    box, cyl, ext, matAndesite, matCyanGlass, patch, rep, spireM, stoneLM,
    w1Champ, w1PO, w1Pool,
  } = ctx;
  const {
    scaleR, rectFrameOf, insetRing, outsetRing, hollowRim, hollowRimMiter,
    addCleanCrown, addVerticalFins, addEdgeFins, recessedShell,
    putRing3DText, putFrame3DText, putSafeRoofPack, pushWindTree, extShapeOnFrame,
    matScbdSilver, matScbdWhite, matScbdCream, matScbdDark, matRoofMech,
    matTreasGlass, matIceGlass, matPewterGlass, matBronzeGlass, matIdxGlass,
    matGreenTer, matScbdRimWarm, matScbdRimCool,
    mat3DWhite, mat3DGold, mat3DRoyalBlue, mat3DRed, mat3DEmerald,
  } = H;

  if (!window.__EXTRA_SHRUBS) window.__EXTRA_SHRUBS = [];
  const waSeats = WORLD_ANCHORS ? WORLD_ANCHORS.seats : null;
  const scbdProps = createJakartaUrbanProps(ctx);
  const matRedBrick = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x9e4c36, roughness: 0.72, metalness: 0.04 }), 'scbdBrk', { scale: 0.42, wetK: 0.22 });
  const matParcMint = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb8d9cf, roughness: 0.32, metalness: 0.14 }), 'scbdMnt', { scale: 0.34, wetK: 0.16 });
  const matEcRoof   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x6b7888, roughness: 0.56, metalness: 0.34 }), 'ecRfSlt', { scale: 0.38, wetK: 0.20 });

  /* ---------- Specialized Verified SCBD District Materials ---------- */
  const matAshtaTrav   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xebe3d3, roughness: 0.40, metalness: 0.04 }), 'ashTrv', { scale: 0.28, wetK: 0.16, floodK: 0.94 });
  const matAshtaBasalt = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x282c34, roughness: 0.62, metalness: 0.18 }), 'ashBsl', { scale: 0.22, wetK: 0.24 });
  const matAshtaGlass  = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x3b687c, roughness: 0.05, metalness: 0.18, ...w1PO }), 'ashGls', { floorH: 4.5, bayW: 2.4, envBoost: 2.15, nightLit: 1.55 });
  const matAshtaBrass  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc9a768, roughness: 0.28, metalness: 0.72 }), 'ashBrs', { scale: 0.34, wetK: 0.14 });
  const matWarmDeck    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x8e623d, roughness: 0.62, metalness: 0.04 }), 'scbdDkW', { scale: 0.38, wetK: 0.20 });
  const matGlCream     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xefece2, roughness: 0.46, metalness: 0.04 }), 'glCrm',  { scale: 0.30, wetK: 0.18, floodK: 0.92 });
  const matGlRoyalBlue = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x003b8e, roughness: 0.34, metalness: 0.20 }), 'glBlu',  { scale: 0.32, wetK: 0.16 });
  const matGlCharcoal  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2c313a, roughness: 0.44, metalness: 0.42 }), 'glChr',  { scale: 0.34, wetK: 0.18 });
  const matEcBlue      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x0d3880, roughness: 0.36, metalness: 0.30 }), 'ecBlue', { scale: 0.34, wetK: 0.16 });
  const matHClubWhite  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xf4f5f7, roughness: 0.30, metalness: 0.12 }), 'hcWht',  { scale: 0.28, wetK: 0.14, floodK: 0.96 });
  const matHClubObs    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x161920, roughness: 0.38, metalness: 0.54 }), 'hcObs',  { scale: 0.36, wetK: 0.18 });
  const matKusumaCream = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe6d6bc, roughness: 0.52, metalness: 0.04 }), 'kusCrm', { scale: 0.34, wetK: 0.20 });
  const matKusumaTile  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb65232, roughness: 0.58, metalness: 0.06 }), 'kusTil', { scale: 0.34, wetK: 0.22 });
  const matMosqueGrn   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1d7a5c, roughness: 0.34, metalness: 0.28 }), 'msqGrn', { scale: 0.32, wetK: 0.16 });
  const matMosqueSlv   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xdde1e6, roughness: 0.32, metalness: 0.34 }), 'msqSlv', { scale: 0.30, wetK: 0.14 });
  const matCopperDome  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x427870, roughness: 0.36, metalness: 0.52 }), 'copDom', { scale: 0.34, wetK: 0.16 });
  const matKerbRed     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc42828, roughness: 0.62, metalness: 0.04 }), 'scbdKRd', { scale: 0.40, wetK: 0.20 });
  const matEvGreen     = patch(new THREE.MeshStandardMaterial({ color: 0x22d070, roughness: 0.22, emissive: 0x18c464, emissiveIntensity: 0.12 }), 'evGrn', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(0.22, 1.35, 0.68) * (0.14 + 1.45 * uNight);');
  });
  const matWarmBulb = patch(new THREE.MeshStandardMaterial({ color: 0xffebb8, roughness: 0.18, emissive: 0xffc668, emissiveIntensity: 0.12 }), 'scbdBlb', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(1.55, 1.12, 0.56) * (0.08 + 1.65 * uNight);');
  });
  const matSoftEave = patch(new THREE.MeshStandardMaterial({ color: 0xdec48e, roughness: 0.34, emissive: 0xd4a050, emissiveIntensity: 0.04 }), 'scbdEav', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(0.95, 0.70, 0.35) * (0.02 + 0.28 * uNight);');
  });
  const matCafeGlass = patch(new THREE.MeshStandardMaterial({ color: 0x26323c, roughness: 0.08, metalness: 0.18, emissive: 0xffcf84, emissiveIntensity: 0.10 }), 'scbdCafG', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(1.28, 0.90, 0.48) * (0.10 + 1.35 * smoothstep(0.05, 0.62, uNight));');
  });
  const matWaterRef = patch(new THREE.MeshStandardMaterial({ color: 0x1c7e98, roughness: 0.06, metalness: 0.20 }), 'scbdWtr', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(0.08, 0.40, 0.56) * (0.06 + 0.65 * uNight);');
  });
  const matEcGlass     = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x143c78, roughness: 0.05, metalness: 0.24, ...w1PO }), 'ecGls2', { floorH: 4.4, bayW: 2.2, envBoost: 2.15, nightLit: 1.48 });
  const matTensileWht  = patch(new THREE.MeshStandardMaterial({ color: 0xf4f2ea, roughness: 0.44, metalness: 0.04, emissive: 0xffd28c, emissiveIntensity: 0.06 }), 'habTns', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(1.18, 0.86, 0.44) * (0.04 + 1.15 * smoothstep(0.08, 0.65, uNight));');
  });
  const matFountainJet = patch(new THREE.MeshStandardMaterial({ color: 0x72f0e8, roughness: 0.14, metalness: 0.06, emissive: 0x20d8d0, emissiveIntensity: 0.24 }), 'ashJet', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(0.24, 1.38, 1.32) * (0.20 + 1.55 * uNight);');
  });
  const matFountainAmb = patch(new THREE.MeshStandardMaterial({ color: 0xffd688, roughness: 0.22, emissive: 0xffa830, emissiveIntensity: 0.22 }), 'ashAmb', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(1.65, 1.05, 0.32) * (0.14 + 1.65 * uNight);');
  });
  const matCapWarmWash = patch(new THREE.MeshStandardMaterial({ color: 0xf4e8d2, roughness: 0.36, metalness: 0.06, emissive: 0xffd488, emissiveIntensity: 0.08 }), 'capWsh', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(1.38, 1.12, 0.72) * (0.04 + 1.35 * smoothstep(0.08, 0.68, uNight));');
  });
  const matGateYel     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe6b41c, roughness: 0.38, metalness: 0.14 }), 'ecGtY', { scale: 0.42, wetK: 0.14 });

  /* ---------- Official Logos (all wordmarks upgraded to TRUE 3D extruded channel letters!) ---------- */
  const cutHyundai      = mkOfficialLogoMat(ctx, 'hyundai',         { mode: 'cutout', wPx: 512, hPx: 150, padX: 0.08, padY: 0.14, dayGlow: 0.20, nightGain: 1.55 });
  const cutScbdBadge    = mkOfficialLogoMat(ctx, 'scbd',            { mode: 'cutout', wPx: 256, hPx: 256, padX: 0.08, padY: 0.08, dayGlow: 0.24, nightGain: 1.65 });

  /* Fast SCBD drive-road proximity check so zero environmental props ever clip onto asphalt! */
  const scbdRoads = (ROADS || []).filter(rd => {
    const p0 = rd.pl?.p?.[0];
    return p0 && p0[0] >= -2720 && p0[0] <= -1480 && p0[1] >= 4300 && p0[1] <= 5260 && !rd.r?.y && !/^(footway|steps|pedestrian|cycleway|path)$/.test(rd.r?.c || '');
  });
  const hitsScbdRoad = (x, z, pad = 1.2) => {
    for (const rd of scbdRoads) {
      const pts = rd.pl.p, hw = (rd.r.w || 6) * 0.5 + pad;
      for (let i = 0; i < pts.length - 1; i++) {
        const ax = pts[i][0], az = pts[i][1], bx = pts[i + 1][0], bz = pts[i + 1][1];
        const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
        const u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
        const ex = ax + dx * u - x, ez = az + dz * u - z;
        if (ex * ex + ez * ez < hw * hw) return true;
      }
    }
    return false;
  };
  const putBench = (fr, du, dv, y0, len = 2.2, faceDir = 1) => {
    const [bx, bz] = fr.P(du, dv);
    LMK.put(matAndesite, box(fr, du, dv, y0, len, 0.40, 0.52), -1);
    LMK.put(matWarmDeck, box(fr, du, dv, y0 + 0.40, len + 0.08, 0.08, 0.56), -1);
    if (waSeats) waSeats.push({ x: bx, z: bz, dir: fr.a + (faceDir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5), y: y0 + 0.46 });
  };

  /* Helper: GrandLucky 3D Sculpted Yellow-and-Red Visor Cap Emblem + 3D "GrandLucky" / "SUPERSTORE" */
  const putGrandLucky3DSign = (ef, uCenter, yBase, scale, fid) => {
    const chMain = 1.45 * scale;
    const chSub  = 0.52 * scale;
    /* Red channel letters with a white return on the dark canopy. */
    const [tx, tz] = ef.P(uCenter + 1.55 * scale, 0.06);
    const channel = { put(m, g, owner) {
      // The underlay follows each glyph around its own centre. Scaling the
      // entire word would shift the end letters away from their outlines.
      const rim = g.clone();
      rim.computeBoundingBox();
      const p = rim.boundingBox.getCenter(new THREE.Vector3());
      rim.translate(-p.x,-p.y,-p.z).scale(1.08,1.09,1.08)
        .translate(p.x-.068*ef.nx,p.y,p.z-.068*ef.nz);
      LMK.put(mat3DWhite, rim, owner);
      LMK.put(m, g, owner);
    }};
    const wMain = put3DText(channel, mat3DRed, 'GrandLucky', tx, yBase + .63*scale, tz, ef.nx, ef.nz, chMain, .18*scale, fid, .10, .14);
    const [sx, sz] = ef.P(uCenter + 1.55 * scale, 0.06);
    put3DText(LMK, mat3DWhite, 'SUPERSTORE', sx, yBase - 0.08 * scale, sz, ef.nx, ef.nz, chSub, 0.14 * scale, fid, 0.22, 0.14);
    /* 3D Sculpted GrandLucky Yellow Dome + Red Curved Visor Cap Emblem on left! */
    const capU = uCenter + 1.55 * scale - wMain * 0.5 - 1.55 * scale;
    const sCrown = new THREE.Shape();
    sCrown.absarc(0, 0, 1.05 * scale, 0, Math.PI, false);
    sCrown.closePath();
    const gCrown = new THREE.ExtrudeGeometry(sCrown, { depth: 0.34 * scale, bevelEnabled: true, bevelThickness: 0.05 * scale, bevelSize: 0.04 * scale, bevelSegments: 1, curveSegments: 14 });
    gCrown.translate(0, 0.25 * scale, -0.10);
    LMK.put(mat3DGold, ef.toWorldGeo(gCrown, capU, yBase - ef.yBase + 0.20 * scale, 0.06), fid);
    const sBrim = new THREE.Shape();
    sBrim.moveTo(-1.15 * scale, 0.10 * scale);
    sBrim.quadraticCurveTo(0.35 * scale, 0.42 * scale, 1.58 * scale, -0.02 * scale);
    sBrim.lineTo(1.38 * scale, -0.32 * scale);
    sBrim.quadraticCurveTo(0.20 * scale, 0.02 * scale, -1.15 * scale, -0.18 * scale);
    sBrim.closePath();
    const gBrim = new THREE.ExtrudeGeometry(sBrim, { depth: 0.42 * scale, bevelEnabled: true, bevelThickness: 0.04 * scale, bevelSize: 0.03 * scale, bevelSegments: 1, curveSegments: 12 });
    gBrim.translate(0, 0.22 * scale, -0.08);
    LMK.put(mat3DRed, ef.toWorldGeo(gBrim, capU, yBase - ef.yBase + 0.20 * scale, 0.08), fid);
  };

  /* =========================================================================
     1) 25HOURS HOTEL THE ODDBIRD (w498714775) + ASHTA DISTRICT 8 PODIUM, WINGS & FORECOURT
        (src/world/landmarks/ashta-district8.js)
     ========================================================================= */
  addDet('w498714775', (b) => {
    buildAshtaDistrict8(ctx, {
      rectFrameOf, insetRing, outsetRing, hollowRimMiter, recessedShell,
      putFrame3DText, pushWindTree, extShapeOnFrame, hitsScbdRoad,
      matAshtaTrav, matAshtaBasalt, matAshtaGlass, matAshtaBrass, matWarmDeck,
      matScbdDark, matScbdWhite, matScbdRimWarm, mat3DWhite, mat3DGold, mat3DRed,
      matWarmBulb, matSoftEave, matCafeGlass, matWaterRef, matFountainAmb, matCapWarmWash,
    }, b);
  });

  /* BLACK OWL SCBD (w1560949446 — REBUILT 1:1 TO 9 REAL 2025 EXTERIOR PHOTOS step_658_shot_1_img_black_owl_scbd.png!:
     - Dramatic matte-charcoal perforated geometric mesh + warm-amber backlit vertical black timber/metal louver pavilion!
     - Cantilevered dark-fascia entrance canopy with crisp BRIGHT WHITE SOFFIT supported by slender round black columns
       + tall angled dark stone/mesh fin wall flanking the granite entrance steps/ramp & low manicured planter beds!
     - Signature 3D circular WHITE-AND-BLACK OWL EMBLEM MEDALLION high on upper-right perforated mesh screen above canopy
       + glowing gold/warm-white 3D "BLACK OWL" centered horizontally along the vertical louver street facade! */
  addDet('w1560949446', ({ fid, cx, cz, ring }) => {
    const H = 14.8;
    const rf = rectFrameOf(ring);
    /* 1) Grounded dark granite plinth + deeply recessed warm-amber backlit dining glass behind dark matte charcoal louver cage */
    LMK.put(matAndesite, ext([outsetRing(ring, 0.35)], PLINTH_EMBED_Y, 0.65), fid);
    recessedShell(ring, 0.65, H - 1.2, matHClubObs, matCafeGlass, fid, {
      recess: 0.78, baseH: 0.45, topBand: 1.85, spandrels: false, finSpacing: 1.55, finMat: matHClubObs, finThick: 0.24, finProj: 0.88,
    });
    /* Warm amber vertical backlighting strip tucked behind the dense black facade louvers (iconic Black Owl night glow!) */
    LMK.put(matSoftEave, hollowRimMiter(ring, 1.4, H - 2.2, -0.32, 0.20), fid);
    /* Crisp matte-black upper geometric mesh parapet & architectural flat dark metal coping */
    LMK.put(matHClubObs,   hollowParapet(ring, H - 1.8, H + 1.05, 0.08, 1.35), fid);
    LMK.put(matGlCharcoal, hollowRimMiter(ring, H + 1.02, H + 1.30, 0.12, 0.36), fid);
    /* Complete architectural dark-charcoal standing-seam acoustic roof + skylight monitor + screened HVAC bank */
    LMK.put(matGlCharcoal, ext([insetRing(ring, 1.2)], H - 0.6, H + 0.24), fid);
    const rbFull = safeRoofBox(ring, { margin: 1.8, maxW: 44.0, maxD: 56.0 });
    if (rbFull && rbFull.pw >= 12) {
      const fBo = frame(rbFull.cx, rbFull.cz, rbFull.ang);
      for (let u = -rbFull.pw * 0.46; u <= rbFull.pw * 0.46; u += 3.2) {
        LMK.put(matScbdDark, box(fBo, u, 0, H + 0.26, 0.18, 0.14, rbFull.pd * 0.92), fid);
      }
      LMK.put(matHClubObs,  box(fBo, 0, -rbFull.pd * 0.16, H + 0.28, rbFull.pw * 0.58, 0.85, 5.0), fid);
      LMK.put(matCyanGlass, box(fBo, 0, -rbFull.pd * 0.16, H + 1.12, rbFull.pw * 0.54, 0.36, 4.2), fid);
      scbdProps.putRoofMepYard(...fBo.P(0, +rbFull.pd * 0.24), rbFull.ang, H + 0.28, rbFull.pw * 0.66, Math.min(13.5, rbFull.pd * 0.32), { screenMat: matHClubObs, screenH: 1.95, fid });
    }
    /* 2) Photo-exact East Street Frontage (61.8 m open edge facing PCP & Lot 17!):
          - Glowing gold 3D "BLACK OWL" cleanly separated on the north-east warm vertical louver bay (uFrac = +0.20, ZERO overlap!)
          - Cantilevered Dark-Fascia + BRIGHT WHITE SOFFIT Entrance Canopy + Angled Fin Wall + 3D Circular White-and-Black OWL MEDALLION
            mounted on the south-east entry bay (u = -15.5 m, 10 m clear of the BLACK OWL wordmark — 1:1 to real 2025 photos!) */
    const mEast = putRing3DText(outsetRing(ring, 0.14), cx, cz, 1, 0, 5.45, 'BLACK OWL', 1.85, 0.30, mat3DGold, fid, { uFrac: +0.20, outOff: 0.14, track: 0.16 });
    if (mEast) {
      const fEnt = createEdgeFrame(mEast.ef.ox, mEast.ef.oz, mEast.tx, mEast.tz, mEast.nx, mEast.nz, 0, mEast.ef.edgeLen);
      const canW = 13.8;
      const canD = 5.4;
      const canU = -15.5;
      const [cTestX, cTestZ] = fEnt.P(canU, canD + 0.8);
      if (!hitsScbdRoad(cTestX, cTestZ, 0.6)) {
        LMK.put(matHClubObs,   fEnt.toWorldGeo(new THREE.BoxGeometry(canW, 0.82, canD), canU, 5.05, canD * 0.5 + 0.08), fid);
        LMK.put(matScbdWhite,  fEnt.toWorldGeo(new THREE.BoxGeometry(canW - 0.55, 0.14, canD - 0.55), canU, 4.62, canD * 0.5 + 0.08), fid);
        LMK.put(matWarmBulb,   fEnt.toWorldGeo(new THREE.BoxGeometry(canW - 2.2, 0.08, 0.34), canU, 4.56, canD * 0.52), fid);
        for (const du of [-canW * 0.40, -canW * 0.06, +canW * 0.38]) {
          const [px, pz] = fEnt.P(canU + du, canD - 0.55);
          LMK.put(matHClubObs, cyl(px, pz, PLINTH_EMBED_Y, 4.78, 0.18, 0.16, 10), fid);
        }
        /* Tall angled dark architectural fin wall cleanly flanking canopy on the south-east side (away from BLACK OWL!) */
        LMK.put(matHClubObs,   fEnt.toWorldGeo(new THREE.BoxGeometry(1.45, H + 0.6, 5.8), canU - canW * 0.5 - 1.1, (H + 0.6) * 0.5, 2.8), fid);
        LMK.put(matAndesite,   fEnt.toWorldGeo(new THREE.BoxGeometry(canW + 3.0, 0.32, canD + 1.8), canU, 0.14, (canD + 1.8) * 0.5), fid);
        LMK.put(matHClubObs,   fEnt.toWorldGeo(new THREE.BoxGeometry(6.8, 0.52, 2.4), canU + canW * 0.18, 0.38, canD + 1.2), fid);
        LMK.put(matGreenTer,   fEnt.toWorldGeo(new THREE.BoxGeometry(6.2, 0.24, 1.9), canU + canW * 0.18, 0.68, canD + 1.2), fid);
        /* Signature 3D Circular White-and-Black OWL EMBLEM MEDALLION high on upper mesh directly above white-soffit entrance canopy! */
        const medY = 10.6;
        LMK.put(matWarmBulb,   fEnt.toWorldGeo(new THREE.CylinderGeometry(2.38, 2.38, 0.18, 24).rotateX(Math.PI * 0.5), canU, medY, 0.18), fid);
        LMK.put(matScbdWhite,  fEnt.toWorldGeo(new THREE.CylinderGeometry(2.22, 2.22, 0.32, 24).rotateX(Math.PI * 0.5), canU, medY, 0.28), fid);
        LMK.put(matHClubObs,   fEnt.toWorldGeo(new THREE.CylinderGeometry(1.88, 1.88, 0.36, 24).rotateX(Math.PI * 0.5), canU, medY, 0.32), fid);
        LMK.put(matScbdWhite,  fEnt.toWorldGeo(new THREE.CylinderGeometry(1.74, 1.74, 0.40, 24).rotateX(Math.PI * 0.5), canU, medY, 0.35), fid);
        LMK.put(matHClubObs,   fEnt.toWorldGeo(new THREE.BoxGeometry(0.95, 2.35, 0.18), canU, medY - 0.10, 0.56), fid);
        LMK.put(matHClubObs,   fEnt.toWorldGeo(new THREE.CylinderGeometry(0.66, 0.52, 0.20, 12).rotateX(Math.PI * 0.5), canU, medY + 0.72, 0.58), fid);
        LMK.put(mat3DGold,     fEnt.toWorldGeo(new THREE.BoxGeometry(0.18, 0.18, 0.22), canU - 0.24, medY + 0.80, 0.62), fid);
        LMK.put(mat3DGold,     fEnt.toWorldGeo(new THREE.BoxGeometry(0.18, 0.18, 0.22), canU + 0.24, medY + 0.80, 0.62), fid);
      }
    }
    void rf;
  });

  /* =========================================================================
     2) SUDIRMAN FRONTAGE & WEST SCBD:
        PLAZA ASIA (true hip-strut pyramid), MENARA SUDIRMAN, SUDIRMAN MANSION,
        SUMMITMAS I, GRANDLUCKY LOT 12 (REBUILT 1:1!), & FAIRGROUNDS LOT 14
     ========================================================================= */
  addDet('w119744573', ({ fid, cx, cz, ring }) => {
    /* PLAZA ASIA (100 m): champagne granite shaft + exact 4-corner strutBetween pyramidal glass-steel crown! */
    const rf = rectFrameOf(ring);
    const H = 84.0;
    recessedShell(ring, PLINTH_EMBED_Y, 14.0, matScbdCream, matIdxGlass, fid, {
      recess: 0.65, baseH: 1.8, topBand: 1.8, floorH: 4.8, finSpacing: 5.8, finMat: matScbdCream,
    });
    LMK.put(matIdxGlass, ext([scaleR(ring, 0.93)], 14.0, H), fid);
    addVerticalFins(rf, rf.L * 0.90, rf.W * 0.90, 14.0, H, 6, 6, matScbdCream, fid, 0.95, 0.95);
    for (let y = 20.0; y <= H - 4.0; y += 7.4) LMK.put(matScbdCream, ext([scaleR(ring, 0.945)], y, y + 1.05), fid);
    LMK.put(matScbdCream, hollowRim(ring, H - 1.0, H + 2.4, 0.96, 0.88), fid);
    /* Architectural stepped pyramidal glass & exact point-to-point hip steel rafters (replaces ConeGeometry + manual rotateZ!) */
    const pW = rf.L * 0.88, pD = rf.W * 0.88, pyrH = 16.5;
    const nSteps = 7;
    for (let s = 0; s < nSteps; s++) {
      const t0 = s / nSteps, t1 = (s + 1) / nSteps;
      const sc = 1.0 - t0 * 0.88;
      const y0 = H + 2.0 + t0 * pyrH, y1 = H + 2.0 + t1 * pyrH;
      LMK.put(matIceGlass, box(rf, 0, 0, y0, pW * sc, y1 - y0, pD * sc), fid);
      LMK.put(w1Champ,     box(rf, 0, 0, y0, pW * sc + 0.45, 0.36, pD * sc + 0.45), fid);
    }
    const apex = rf.P3(0, 0, H + 2.0 + pyrH + 0.6);
    for (const [su, sv] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) {
      const basePt = rf.P3(su * pW, sv * pD, H + 2.0);
      LMK.put(w1Champ, strutBetween(basePt, apex, 0.65, 0.65), fid);
    }
    LMK.put(matScbdRimWarm, hollowRim(ring, H + 2.2, H + 2.65, 0.965, 0.93), fid);
    LMK.put(spireM, cyl(cx, cz, H + 18.6, 9.5, 0.22, 0.05, 8), fid);
    for (const [dx, dz] of [[-0.7, -0.7], [0.7, 0.7], [0, 1]]) {
      putRing3DText(scaleR(ring, 0.962), cx, cz, dx, dz, H - 0.6, 'PLAZA ASIA', 2.65, 0.38, mat3DGold, fid, { track: 0.14, carrierMat: matScbdDark });
    }
  });

  addDet('w122160070', ({ fid, cx, cz, ring }) => {
    const scbdRoof = createJakartaUrbanProps(ctx);
    const ang = dominantWallAngle(ring);
    recessedShell(ring, PLINTH_EMBED_Y, 13.5, matScbdCream, matIdxGlass, fid, {
      recess: 0.58, baseH: 2.0, topBand: 1.8, floorH: 4.6,
    });
    LMK.put(matScbdCream, hollowParapet(ring, 12.8, 14.4, 0.0, 1.2), fid);
    LMK.put(matRoofMech,  ext([insetRing(ring, 1.1)], 12.6, 13.4), fid);
    scbdRoof.putRoofSkyGarden(cx, cz, ang, 13.45, 22.0, 13.0, { withPergola: true, fid });
  });

  addDet('w122160064', ({ fid, cx, cz, ring }) => {
    /* MENARA SUDIRMAN (83.2 m): classical colonnaded cylindrical drum + clerestory drum + ribbed verdigris dome! */
    const rf = rectFrameOf(ring);
    const R = Math.min(rf.L, rf.W) * 0.48;
    recessedShell(ring, PLINTH_EMBED_Y, 14.0, matScbdCream, matBronzeGlass, fid, {
      recess: 0.60, baseH: 2.0, topBand: 1.8, floorH: 4.8,
    });
    LMK.put(matBronzeGlass, cyl(cx, cz, 14.0, 56.0, R * 0.92, R * 0.92, 24), fid);
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      LMK.put(matScbdCream, cyl(cx + Math.cos(a) * R * 0.96, cz + Math.sin(a) * R * 0.96, 14.0, 56.5, 0.58, 0.54, 6), fid);
    }
    for (let y = 20.0; y <= 66.0; y += 6.5) LMK.put(matScbdCream, cyl(cx, cz, y, 0.95, R * 0.98, R * 0.98, 24), fid);
    /* Stepped classical entablature + recessed clerestory drum + multi-ribbed dome + lantern */
    LMK.put(matScbdCream,  cyl(cx, cz, 70.0, 1.8, R * 1.04, R * 0.98, 24), fid);
    LMK.put(matBronzeGlass, cyl(cx, cz, 71.8, 3.2, R * 0.88, R * 0.88, 24), fid);
    LMK.put(matScbdCream,  cyl(cx, cz, 74.6, 1.4, R * 0.96, R * 0.92, 24), fid);
    const domeR = R * 0.84;
    LMK.put(matCopperDome, new THREE.SphereGeometry(domeR, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.50).scale(1, 0.76, 1).translate(cx, 75.8, cz), fid);
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI;
      const gR = new THREE.TorusGeometry(domeR + 0.14, 0.14, 6, 18, Math.PI).rotateY(a).scale(1, 0.76, 1).translate(cx, 75.8, cz);
      LMK.put(matScbdCream, (gR.index ? gR.toNonIndexed() : gR), fid);
    }
    LMK.put(matScbdCream, cyl(cx, cz, 75.8 + domeR * 0.72, 2.2, 1.8, 1.6, 12), fid);
    LMK.put(spireM,       cyl(cx, cz, 78.0 + domeR * 0.72, 6.5, 0.18, 0.05, 8), fid);
  });

  addDet('w122160054', ({ fid, cx, cz, ring }) => {
    /* SUDIRMAN MANSION (122.5 m): warm champagne limestone & pewter glass luxury tower + full rooftop sky-deck & MEP! */
    const scbdRoof = createJakartaUrbanProps(ctx);
    const rf = rectFrameOf(ring), H = 122.5, ang = dominantWallAngle(ring);
    LMK.put(matScbdCream,   ext([scaleR(ring, 0.98)], -0.15, 16.0), fid);
    LMK.put(matPewterGlass, ext([scaleR(ring, 0.91)], 16.0, H - 5.0), fid);
    for (let y = 22.0; y <= H - 8.0; y += 6.2) LMK.put(matScbdCream, ext([scaleR(ring, 0.935)], y, y + 0.95), fid);
    addVerticalFins(rf, rf.L * 0.90, rf.W * 0.90, 16.0, H - 4.0, 5, 5, matScbdCream, fid, 1.0, 0.95);
    addCleanCrown(ring, cx, cz, H - 5.0, matScbdCream, matScbdRimWarm, fid, { crownH: 5.5, oSc: 0.94, iSc: 0.85 });
    scbdRoof.putRoofMepYard(cx, cz, ang, H - 3.6, 21.0, 13.5, { screenMat: matScbdCream, screenH: 3.1, fid });
    scbdRoof.putRoofMaintenanceWalkway(cx, cz, ang, H - 3.65, 34.0, 22.0, { withBmuArm: true, fid });
    for (const [dx, dz] of [[-1, 0], [1, 0], [0, 1]]) {
      putRing3DText(scaleR(ring, 0.942), cx, cz, dx, dz, H - 4.4, 'SUDIRMAN MANSION', 2.25, 0.34, mat3DGold, fid, { track: 0.12, carrierMat: matScbdDark });
    }
  });

  addDet('w227442903', ({ fid, cx, cz, ring }) => {
    /* SUMMITMAS I (79.1 m — sole owner!): crisp Japanese Nikken Sekkei white precast horizontal bands, open lobby glazing,
       TRUE 3D "SUMMITMAS" channel lettering & full roofscape MEP/BMU zoning! */
    const scbdRoof = createJakartaUrbanProps(ctx);
    const H = 79.1, ang = dominantWallAngle(ring);
    LMK.put(matAndesite,  ext([ring], -0.15, 1.25), fid);
    LMK.put(matIceGlass,  ext([scaleR(ring, 0.92)], 1.25, H - 3.6), fid);
    LMK.put(matScbdWhite, ext([scaleR(ring, 0.98)], 8.8, 10.6), fid);
    for (let y = 12.5; y <= H - 4.0; y += 3.85) LMK.put(matScbdWhite, ext([scaleR(ring, 0.965)], y, y + 1.45), fid);
    for (const e of edges(ring, 10)) {
      const nP = Math.max(3, Math.floor(e.l / 7.5));
      for (let k = 0; k <= nP; k++) LMK.put(matScbdWhite, box(e.fr, (k / nP) * e.l, -0.22, 1.25, 0.72, 9.0, 0.74), fid);
    }
    addCleanCrown(ring, cx, cz, H - 4.0, matScbdWhite, matScbdRimCool, fid, { crownH: 4.2, oSc: 0.965, iSc: 0.88 });
    /* High-contrast charcoal hollow crown fascia collar so 3D "SUMMITMAS" pops crisply without capping the MEP roof! */
    LMK.put(matScbdDark, hollowRim(ring, H - 2.95, H - 0.18, 0.970, 0.960), fid);
    scbdRoof.putRoofMepYard(cx, cz, ang, H - 2.6, 19.5, 13.5, { screenMat: matScbdWhite, screenH: 3.1, fid });
    scbdRoof.putRoofMaintenanceWalkway(cx, cz, ang, H - 2.65, 29.0, 27.0, { withBmuArm: true, fid });
    putRing3DText(scaleR(ring, 0.971), cx, cz, -0.7, -0.7, H - 2.45, 'SUMMITMAS', 2.05, 0.36, mat3DGold, fid, { carrierMat: matScbdDark, track: 0.16 });
    putRing3DText(scaleR(ring, 0.971), cx, cz, -0.6,  0.8, H - 2.45, 'SUMMITMAS', 2.05, 0.36, mat3DGold, fid, { carrierMat: matScbdDark, track: 0.16 });
    putRing3DText(scaleR(ring, 0.971), cx, cz,  0.7,  0.7, H - 2.45, 'SUMMITMAS', 2.05, 0.36, mat3DGold, fid, { carrierMat: matScbdDark, track: 0.16 });
  });

  addDet('w656621437', ({ fid, cx, cz, ring }) => {
    /* GEDUNG DR. KRT RADJIMAN WEDYODININGRAT (80 m): open recessed granite colonnade podium, sapphire glass shaft & full screened MEP roofscape! */
    const H = 80.0, ang = dominantWallAngle(ring);
    recessedShell(ring, PLINTH_EMBED_Y, 12.0, matScbdCream, matTreasGlass, fid, {
      recess: 0.62, baseH: 1.4, topBand: 1.8, floorH: 4.5, finSpacing: 5.4, finMat: matScbdCream,
    });
    LMK.put(matTreasGlass, ext([scaleR(ring, 0.93)], 12.0, H - 4.0), fid);
    for (let y = 16.0; y <= H - 6.0; y += 4.6) LMK.put(matScbdCream, ext([scaleR(ring, 0.948)], y, y + 0.85), fid);
    addCleanCrown(ring, cx, cz, H - 4.0, matScbdCream, matScbdRimCool, fid, { crownH: 4.5, oSc: 0.95, iSc: 0.86 });
    const rbRd = safeRoofBox(scaleR(ring, 0.84), { margin: 1.4, maxW: 22.0, maxD: 14.0 });
    if (rbRd && rbRd.pw >= 6) {
      scbdProps.putRoofMepYard(rbRd.cx, rbRd.cz, ang, H - 3.1, rbRd.pw * 0.86, rbRd.pd * 0.84, { screenMat: matScbdCream, screenH: 2.6, fid });
      scbdProps.putRoofMaintenanceWalkway(rbRd.cx, rbRd.cz, ang, H - 3.12, rbRd.pw + 3.0, rbRd.pd + 2.8, { withBmuArm: true, fid });
    }
  });

  addDet('w122159954', ({ fid, ring:source }) => {
    const plan = grandLuckyPlan(ctx.LK, source);
    const { ring } = plan;
    const H = 10.6;
    /* 1) Grounded andesite base plinth + warm cream stucco body with strictly recessed glazing (>= 0.68 m!) */
    LMK.put(matAndesite, ext([ring], PLINTH_EMBED_Y, 0.65), fid);
    recessedShell(ring, 0.65, 7.45, matGlCream, matAshtaGlass, fid, {
      recess: 0.68, baseH: 0.55, topBand: 1.55, spandrels: false, finSpacing: 6.0, finMat: matGlCream, finThick: 0.62, finProj: 0.95,
    });
    /* 2) Iconic Deep Royal-Blue upper fascia band (HOLLOW perimeter so it never forms a flat solid blue lid!) + stepped cream cornice + watertight parapet */
    LMK.put(matGlRoyalBlue, hollowParapet(ring, 7.35, 9.75, 0.06, 1.15), fid);
    LMK.put(matGlCream,     hollowParapet(ring, 9.72, H + 0.45, 0.14, 1.25), fid);
    LMK.put(matGlCream,     ext([insetRing(ring, 1.05)], 9.55, 10.12), fid);
    /* 3) Matte architectural pale standing-seam roof + dark seam ribs + solar PV array + glass clerestory monitor & screened HVAC yards (eliminates chrome glare in w4_12!) */
    const fGlNE = frame(-2395.5, 4756.5, -0.59);
    const fGlSW = frame(-2413.6, 4803.8, -0.59);
    LMK.put(matGlCream,     box(fGlNE, 0, 0, 9.95, 44.0, 0.36, 28.0), fid);
    LMK.put(matGlCream,     box(fGlSW, 0, 0, 9.95, 36.0, 0.36, 24.0), fid);
    for (let u = -18.0; u <= 18.01; u += 3.0) LMK.put(matGlCharcoal, box(fGlNE, u, 0, 10.32, 0.14, 0.12, 26.8), fid);
    for (let u = -14.0; u <= 14.01; u += 3.0) LMK.put(matGlCharcoal, box(fGlSW, u, 0, 10.32, 0.14, 0.12, 22.8), fid);
    LMK.put(matGlCharcoal,  box(fGlNE, 0, -4.5, 10.32, 28.0, 0.96, 6.2), fid);
    LMK.put(matCyanGlass,   box(fGlNE, 0, -4.5, 11.26, 26.4, 0.48, 5.2), fid);
    scbdProps.putRoofSolarArray(...fGlSW.P(+8.0, 0), -0.59, 10.34, 14.0, 18.0, { fid });
    scbdProps.putRoofMepYard(...fGlSW.P(-8.0, 0), -0.59, 10.32, 14.0, 16.0, { screenMat: matGlCream, screenH: 1.85, fid });
    scbdProps.putRoofMepYard(...fGlNE.P(0, +8.5), -0.59, 10.32, 24.0, 7.5, { screenMat: matGlCream, screenH: 1.55, fid });

    buildGrandLuckyApproach(ctx, plan, fid, {
      metal:matGlCharcoal, trim:matGlCream, glass:matCafeGlass, silver:matScbdSilver,
      light:matWarmBulb, base:matAndesite, red:mat3DRed,
    }, (f,u,v,y,scale) => {
      const edge=createEdgeFrame(...f.P(0,v), ...f.u, ...f.v, 0, f.length);
      putGrandLucky3DSign(edge,u,y,scale,fid);
    });
  });

  const lotMaterials = {
    wood: matWarmDeck, brick: matRedBrick, warm: matSoftEave, glass: matCafeGlass,
    roof: matGlCharcoal, metal: archSolidPBR(new THREE.MeshStandardMaterial({
      color: 0x415c53, roughness: 0.58, metalness: 0.26,
    }), 'scbdParkMetal', { scale: 0.40, wetK: 0.23 }),
  };
  addDet('w123422055', b => buildFairgrounds(ctx, H, lotMaterials, b, 'BOTTEGA'));

  /* =========================================================================
     3) HABITAT PARK, SCBD PARK (LOT 6-8) & 18 PARC PLACE SCBD
     ========================================================================= */
  addDet('w1244186471', ({ fid, ring }) => {
    /* HABITAT PARK SCBD (Lot 6 North — REBUILT 1:1 TO REAL 2025 PHOTOS step_658.png!):
       - Eliminates flat cream-white box pavilions & empty green gaps!
       - Signature ELEVATED CURVED TIMBER-AND-BLACK-STEEL SKYWALK BRIDGE winding over garden & curved koi/duck pond!
       - Circular WHITE CANTILEVER DISC CANOPY PAVILION overlooking curved tan-stone-bordered dark-water koi/duck pond!
       - Warm cedar-wood & dark sloped-metal-roof Kori/Saola dining pavilions + modern white modular container booths! */
    const rf = rectFrameOf(ring);
    LMK.put(matWarmDeck,  ext([ring], 0.02, 0.34), fid);
    LMK.put(matCafeGlass, ext([insetRing(ring, 0.70)], 0.34, 4.6), fid);
    LMK.put(matWarmDeck,  ext([outsetRing(ring, 0.35)], 4.55, 4.95), fid);
    LMK.put(matScbdDark,  hollowParapet(ring, 4.90, 5.55, 0.0, 0.75), fid);
    LMK.put(matRoofMech,  ext([insetRing(ring, 0.70)], 4.90, 5.28), fid);
    putSafeRoofPack(ring, 5.28, fid, { margin: 1.5, maxW: rf.L * 0.48, maxD: rf.W * 0.42, screenH: 0.65, skylight: true });
    LMK.put(matWarmBulb,  hollowRimMiter(ring, 4.42, 4.54, 0.15, 0.28), fid);

    /* Center-North 7-Bay Warm Cedar-Timber & Dark Sloped Standing-Seam Botanical Hall (-1959, 4690) */
    const fTens = frame(-1959.0, 4690.0, 0.0);
    const tL = 44.0, tW = 16.0, nBays = 7, bayL = tL / nBays;
    LMK.put(stoneLM,       box(fTens, 0, 0, 0.04, tL + 4.8, 0.28, tW + 4.8), fid);
    LMK.put(matWarmDeck,   box(fTens, 0, 0, 0.26, tL + 1.4, 0.16, tW + 1.4), fid);
    LMK.put(matCafeGlass,  box(fTens, 0, 0, 0.40, tL - 3.6, 3.85, tW - 3.4), fid);
    LMK.put(matGlCharcoal, box(fTens, 0, 0, 4.18, tL + 2.2, 0.34, tW + 2.2), fid);
    for (let k = 0; k < nBays; k++) {
      const u = -tL * 0.5 + (k + 0.5) * bayL;
      /* Stepped pitched dark-slate metal & cedar-soffit pavilion roof bays (eliminates flat cream slab!) */
      LMK.put(matWarmDeck,   box(fTens, u, 0, 4.46, bayL * 0.90, 0.22, tW + 1.6), fid);
      LMK.put(matGlCharcoal, box(fTens, u, 0, 4.66, bayL * 0.84, 0.48, tW * 0.86), fid);
      LMK.put(matScbdSilver, box(fTens, u, 0, 5.14, bayL * 0.52, 0.34, tW * 0.52), fid);
      LMK.put(matCyanGlass,  box(fTens, u, 0, 5.46, bayL * 0.40, 0.18, tW * 0.34), fid);
      for (const sd of [-1, 1]) LMK.put(matScbdDark, box(fTens, u - bayL * 0.46, sd * (tW * 0.44), 0.38, 0.24, 3.85, 0.24), fid);
    }
    for (const sd of [-1, 1]) LMK.put(matWarmBulb, box(fTens, 0, sd * (tW * 0.48), 4.02, tL - 1.0, 0.16, 0.22), fid);

    /* East Kori / Saola Timber-and-Dark-Gable Cafe Pavilion (-1906, 4693 — replaces flat white rectangle!) */
    const fEast = frame(-1906.0, 4693.0, 0.0);
    LMK.put(stoneLM,       box(fEast, 0, 0, 0.04, 18.8, 0.24, 20.6), fid);
    LMK.put(matWarmDeck,   box(fEast, 0, 0, 0.22, 16.4, 0.22, 18.2), fid);
    LMK.put(matCafeGlass,  box(fEast, 0, 0, 0.44, 12.6, 3.85, 14.2), fid);
    for (let u = -7.2; u <= 7.21; u += 2.4) {
      LMK.put(matWarmDeck, box(fEast, u, +8.4, 0.44, 0.22, 3.85, 0.34), fid);
      LMK.put(matWarmDeck, box(fEast, u, -8.4, 0.44, 0.22, 3.85, 0.34), fid);
    }
    LMK.put(matScbdDark,   box(fEast, 0, 0, 4.25, 17.6, 0.32, 19.4), fid);
    LMK.put(matGlCharcoal, polyLimasan([[-1915.0, 4683.2], [-1897.0, 4683.2], [-1897.0, 4702.8], [-1915.0, 4702.8]], 4.54, 2.45, 0.25, 4.2, 4), fid);
    LMK.put(matWarmBulb,   box(fEast, 0, 0, 4.14, 13.6, 0.14, 15.2), fid);

    /* SW Signature WHITE CIRCULAR CANTILEVER DISC CANOPY PAVILION overlooking Koi/Duck Pond (-1994, 4722 — 1:1 step_658.png top-right!) */
    const swX = -1994.0, swZ = 4722.0;
    LMK.put(stoneLM,      cyl(swX, swZ, 0.04, 0.24, 11.2, 11.0, 24), fid);
    LMK.put(matWarmDeck,  cyl(swX, swZ, 0.24, 0.20, 9.2, 9.2, 22), fid);
    LMK.put(matCafeGlass, cyl(swX, swZ, 0.44, 3.25, 5.8, 5.8, 18), fid);
    /* Sleek white cantilevered circular disc roof + warm timber slatted underside + slender black perimeter columns */
    LMK.put(matWarmDeck,  cyl(swX, swZ, 3.68, 0.14, 10.0, 10.0, 28), fid);
    LMK.put(matScbdWhite, cyl(swX, swZ, 3.82, 0.62, 10.4, 10.2, 28), fid);
    LMK.put(matCyanGlass, cyl(swX, swZ, 4.42, 0.24, 3.8, 3.6, 18), fid);
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      LMK.put(matScbdDark, cyl(swX + Math.cos(a) * 8.4, swZ + Math.sin(a) * 8.4, 0.40, 3.32, 0.14, 0.12, 8), fid);
    }

    /* SE Sloped Warm-Timber & Dark-Steel Botanical Pavilion (-1938, 4724 — replaces flat cream box!) */
    const fSePav = frame(-1938.0, 4724.0, -0.26);
    LMK.put(stoneLM,       box(fSePav, 0, 0, 0.04, 23.4, 0.22, 14.8), fid);
    LMK.put(matWarmDeck,   box(fSePav, 0, 0, 0.22, 20.8, 0.20, 12.6), fid);
    LMK.put(matCafeGlass,  box(fSePav, 0, 0, 0.42, 16.0, 3.2, 8.4), fid);
    LMK.put(matScbdDark,   box(fSePav, 0, 0, 3.60, 21.8, 0.30, 13.4), fid);
    /* Pitched dark standing-seam roof + raised timber ridge lantern */
    const pSe = [fSePav.P(-10.8, -6.6), fSePav.P(+10.8, -6.6), fSePav.P(+10.8, +6.6), fSePav.P(-10.8, +6.6)];
    LMK.put(matGlCharcoal, polyLimasan(pSe, 3.88, 2.15, 0.26, 4.5, 4), fid);
    LMK.put(matWarmDeck,   box(fSePav, 0, 0, 5.95, 9.6, 0.42, 2.2), fid);
    LMK.put(matWarmBulb,   box(fSePav, 0, 0, 3.48, 17.5, 0.14, 9.2), fid);

    /* White Modern Modular Container Ticket / Cafe Booths along Central Lawn (step_658.png top-center!) */
    for (const [bx, bz, bang] of [[-1986.0, 4736.0, 0.04], [-1976.5, 4736.0, 0.04]]) {
      const fMod = frame(bx, bz, bang);
      LMK.put(matScbdWhite, box(fMod, 0, 0, 0.22, 6.8, 2.95, 3.2), fid);
      LMK.put(matScbdDark,  box(fMod, 0, 1.56, 0.72, 4.8, 1.85, 0.16), fid);
      LMK.put(matCafeGlass, box(fMod, 0, 1.52, 0.78, 4.4, 1.72, 0.14), fid);
      LMK.put(matScbdDark,  box(fMod, 0, 0, 3.16, 7.2, 0.18, 3.6), fid);
    }

    /* Elevated Dark Stone Retaining Perimeter + Cohesive Stone Plaza Network + Curved Organic Koi/Duck Pond & Elevated Curved Timber Skywalk! */
    LMK.put(matAndesite, box(frame(-1961.0, 4711.0, 0.0), 0, 0, PLINTH_EMBED_Y, 132.0, 0.32, 68.0), fid);
    LMK.put(matGreenTer, box(frame(-1961.0, 4711.0, 0.0), 0, 0, 0.14, 128.0, 0.10, 64.0), fid);
    /* Connected main stone courtyard aprons & meandering footpaths eliminating empty lawn gaps */
    LMK.put(stoneLM,     box(frame(-1960.0, 4706.5, 0.0), 0, 0, 0.18, 114.0, 0.12, 9.0), fid);
    LMK.put(stoneLM,     box(frame(-1988.0, 4705.0, 0.0), 0, 0, 0.18, 6.8, 0.12, 52.0), fid);
    LMK.put(stoneLM,     box(frame(-1932.0, 4706.0, 0.0), 0, 0, 0.18, 6.4, 0.12, 48.0), fid);
    LMK.put(stoneLM,     box(frame(-1960.0, 4722.0, 0.0), 0, 0, 0.18, 56.0, 0.12, 22.0), fid);
    /* Organic curved tan-concrete-bordered Koi & Duck Pond (double-lobed spline pool with stone boulders, 1:1 step_658.png!) */
    LMK.put(matAshtaTrav, cyl(-1969.0, 4722.0, 0.24, 0.36, 11.4, 11.0, 24), fid);
    LMK.put(matWaterRef,  cyl(-1969.0, 4722.0, 0.42, 0.14, 9.6, 9.6, 24), fid);
    LMK.put(matAshtaTrav, cyl(-1957.0, 4725.5, 0.24, 0.34, 7.6, 7.2, 20), fid);
    LMK.put(matWaterRef,  cyl(-1957.0, 4725.5, 0.42, 0.14, 6.2, 6.2, 20), fid);
    for (const [rx, rz, rr] of [[-1972.0, 4720.0, 1.05], [-1964.5, 4724.5, 0.85], [-1958.0, 4726.0, 0.92]]) {
      LMK.put(matAndesite, cyl(rx, rz, 0.38, 0.48, rr, rr * 0.72, 9), fid);
    }
    /* SIGNATURE ELEVATED CURVED TIMBER-AND-BLACK-STEEL SKYWALK BRIDGE winding above the Koi Pond & Garden (step_658.png top-left!) */
    {
      const nSeg = 14;
      const ptsSky = [];
      for (let k = 0; k <= nSeg; k++) {
        const t = k / nSeg;
        const sx = -2002.0 + t * 72.0;
        const sz = 4717.5 + Math.sin(t * Math.PI * 1.45) * 9.5;
        const sy = 0.34 + Math.sin(t * Math.PI) * 2.55;
        ptsSky.push([sx, sy, sz]);
      }
      for (let k = 0; k < nSeg; k++) {
        const a = ptsSky[k], b = ptsSky[k + 1];
        const dx = b[0] - a[0], dz = b[2] - a[2], segL = Math.hypot(dx, dz);
        const mx = (a[0] + b[0]) * 0.5, mz = (a[2] + b[2]) * 0.5, my = (a[1] + b[1]) * 0.5;
        const angS = Math.atan2(dz, dx);
        const fS = frame(mx, mz, angS);
        LMK.put(matScbdDark, box(fS, 0, 0, my - 0.16, segL + 0.32, 0.18, 2.55), fid);
        LMK.put(matWarmDeck, box(fS, 0, 0, my + 0.02, segL + 0.24, 0.12, 2.38), fid);
        for (const sd of [-1, 1]) {
          LMK.put(matScbdDark, box(fS, 0, sd * 1.18, my + 1.02, segL + 0.18, 0.07, 0.08), fid);
          LMK.put(matScbdDark, box(fS, 0, sd * 1.18, my + 0.54, segL + 0.18, 0.05, 0.06), fid);
          LMK.put(matScbdDark, box(fS, 0, sd * 1.18, my + 0.12, 0.08, 0.94, 0.08), fid);
        }
        if (k % 2 === 1 && my > 0.65) {
          for (const sd of [-1, 1]) {
            const [cxS, czS] = fS.P(0, sd * 1.05);
            LMK.put(matScbdDark, cyl(cxS, czS, 0.12, my - 0.18, 0.13, 0.11, 8), fid);
          }
        }
      }
    }
    /* Lush dense floral parterres & shaded lawn umbrellas eliminating empty green gaps */
    for (const [fx, fz, fl, fw] of [
      [-1998.0, 4701.0, 14.0, 2.8], [-1976.0, 4701.0, 16.0, 2.8], [-1946.0, 4701.0, 16.0, 2.8],
      [-1922.0, 4701.0, 12.0, 2.8], [-1996.0, 4733.0, 16.0, 2.8], [-1954.0, 4735.0, 22.0, 2.8],
      [-1916.0, 4712.0, 12.0, 2.8], [-2014.0, 4712.0, 14.0, 2.8], [-1912.0, 4732.0, 16.0, 3.0],
    ]) {
      scbdProps.putFloralParterreBed(fx, fz, 0.0, fl, fw, { fid });
    }
    const fHabGaz = frame(-1942.0, 4695.0, 0.0);
    LMK.put(matWarmDeck, box(fHabGaz, 0, 0, 0.10, 7.2, 0.24, 5.4), fid);
    for (const sx of [-3.0, 3.0]) for (const sz of [-2.1, 2.1]) LMK.put(matScbdDark, box(fHabGaz, sx, sz, 0.34, 0.18, 2.9, 0.18), fid);
    LMK.put(matWarmDeck, box(fHabGaz, 0, 0, 3.22, 7.8, 0.20, 6.0), fid);

    /* Recessed Habitat Park Timber-Steel Entrance Portal + TRUE 3D "HABITAT PARK" lettering */
    const fGateH = frame(-1960.0, 4679.2, 0.0);
    LMK.put(matScbdDark, box(fGateH, -5.8, 0, PLINTH_EMBED_Y, 0.48, 4.55, 0.65), fid);
    LMK.put(matScbdDark, box(fGateH, +5.8, 0, PLINTH_EMBED_Y, 0.48, 4.55, 0.65), fid);
    LMK.put(matWarmDeck, box(fGateH, 0, 0, 4.2, 13.0, 0.55, 1.25), fid);
    LMK.put(matWarmBulb, box(fGateH, 0, 0, 4.08, 11.2, 0.10, 0.24), fid);
    putFrame3DText(fGateH, 0, -0.66, 4.78, -1, 'HABITAT PARK', 0.92, 0.20, mat3DWhite, fid, { track: 0.14 });
    putFrame3DText(fGateH, 0, +0.66, 4.78, +1, 'HABITAT PARK', 0.92, 0.20, mat3DWhite, fid, { track: 0.14 });
  });

  // Grounded halls, coffee house and promenade shops. Keep registrations here for ownership tooling.
  const parkShell = createScbdParkShells(ctx, {
    glass: matCafeGlass, stone: matAndesite, silver: matScbdSilver, cream: matGlCream,
    roof: matRoofMech, charcoal: matScbdDark, black: matHClubObs, timber: matWarmDeck,
    tile: matKusumaTile, redBrick: matRedBrick, letter: mat3DWhite, light: matSoftEave,
    yellow: matGateYel, water: matWaterRef, cool: matScbdRimCool,
  });
  for (const id of ['w228375703', 'w228375704', 'w1047093428']) {
    addDet(id, ({ fid, ring }) => {
      parkShell(id, { fid, ring }, SCBD_ENV_CURATION[id].h);
      if (id === 'w228375703') {
        /* 2 Illuminated Architectural 3D "SCBD PARK" Steel-and-Timber Entrance Gateway Arches (West & North approaches!) */
        for (const [gx, gz, gang] of [[-2037.5, 4832.0, Math.PI * 0.5], [-1960.0, 4760.5, 0.0]]) {
          if (hitsScbdRoad(gx, gz, 0.8)) continue;
          const fGp = frame(gx, gz, gang);
          LMK.put(matScbdDark, box(fGp, -4.8, 0, PLINTH_EMBED_Y, 0.56, 5.4, 0.65), fid);
          LMK.put(matScbdDark, box(fGp, +4.8, 0, PLINTH_EMBED_Y, 0.56, 5.4, 0.65), fid);
          LMK.put(matWarmDeck, box(fGp, 0, 0, 5.1, 11.4, 0.78, 1.35), fid);
          LMK.put(matWarmBulb, box(fGp, 0, 0, 4.98, 9.6, 0.12, 0.24), fid);
          putFrame3DText(fGp, 0, +0.72, 5.20, +1, 'SCBD PARK', 1.15, 0.22, mat3DWhite, fid, { track: 0.16, carrierMat: matScbdDark });
          putFrame3DText(fGp, 0, -0.72, 5.20, -1, 'SCBD PARK', 1.15, 0.22, mat3DWhite, fid, { track: 0.16, carrierMat: matScbdDark });
        }
      }
    });
  }

  for (const id of [
    'w498977778', 'w498977779', 'w498977780', 'w528667328', 'w528667329',
    'w528667395', 'w528667396', 'w557560303', 'w557560305', 'w557560306',
  ]) {
    addDet(id, data => parkShell(id, data, SCBD_ENV_CURATION[id].h));
  }

  addDet('w228375706', b => buildLot8(ctx, H, lotMaterials, b));

  addDet('w528667325', data => parkShell('w528667325', data, SCBD_ENV_CURATION.w528667325.h));

  /* Lot 18: five distinct footprints, one documented office family. */
  const matParcBlue = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x225e62, roughness: 0.11, metalness: 0.19, ...w1PO }), 'parcBlu', { floorH: 3.55, bayW: 1.65, envBoost: 1.8, nightLit: 1.24 });
  const parc18 = {blue:matParcBlue, back:matPewterGlass, ivory:matScbdCream, black:matScbdDark,
    silver:matScbdSilver, roof:matScbdWhite, mint:matParcMint, letter:mat3DWhite};
  for (const id of PARC_TOWERS) addDet(id, b => buildParcTower(ctx, b, parc18, id));
  addDet('w528667349', data => parkShell('w528667349', data, SCBD_ENV_CURATION.w528667349.h));
  addDet('w528667350', ({ fid, cx, cz, ring }) => {
    /* Hyundai Driving Experience / SPKLU, Lot 19. Do not infer rooftop solar from EV use. */
    const H = 11.0;
    recessedShell(ring, PLINTH_EMBED_Y, H, matScbdSilver, matIceGlass, fid, {
      recess: 0.62, baseH: 0.6, topBand: 2.0, spandrels: false, finSpacing: 5.0, finMat: matScbdSilver,
    });
    LMK.put(matScbdWhite, hollowParapet(ring, H - 0.3, H + 0.85, 0.0, 0.95), fid);
    LMK.put(matEcRoof,    ext([insetRing(ring, 0.85)], H - 0.1, H + 0.18), fid);
    putRing3DText(outsetRing(ring, 0.08), cx, cz, -1, 0, 9.4, 'HYUNDAI', 1.15, 0.24, mat3DWhite, fid, { carrierMat: matGlRoyalBlue });
    mountLogoFlushOnRing(ctx, outsetRing(ring, 0.08), cx, cz, 1, 0, 10.2, 13.5, 3.0, cutHyundai, {
      off: 0.20, label: 'Hyundai SCBD Cutout',
    });
  });
  addDet('w528667326', b => buildMotoplexScbd(ctx, b, {
    ...parc18, blue:matAshtaGlass, mint:mat3DEmerald, signBlue:mat3DRoyalBlue, signRed:mat3DRed,
  }));

  /* =========================================================================
     4) EAST SCBD:
        CAPITAL RESIDENCE, ELECTRONIC CITY (REBUILT 1:1!), THE H CLUB,
        APARTEMEN KUSUMA CANDRA, ÉLYSÉE SCBD, & MASJID AL-KAUTSAR (REBUILT 1:1!)
     ========================================================================= */
  addDet('w228320888', ({ fid, cx, cz, ring }) => {
    /* THE CAPITAL RESIDENCE PODIUM (FIXED: recessed >= 0.65 m glazing behind monumental granite colonnade!) */
    const rf = rectFrameOf(ring), H = 16.5;
    recessedShell(ring, PLINTH_EMBED_Y, H, matScbdDark, matPewterGlass, fid, {
      recess: 0.68, baseH: 1.2, topBand: 1.6, floorH: 5.0, finSpacing: 6.2, finMat: matScbdSilver, finThick: 1.25, finProj: 1.25,
    });
    LMK.put(matScbdSilver, hollowParapet(ring, H - 0.8, H + 1.2, 0.0, 1.4), fid);
    LMK.put(matRoofMech,   ext([insetRing(ring, 1.3)], H - 0.5, H + 0.15), fid);
    const fChk = frame(cx - 5.5, cz + 2.5, Math.PI * 0.25);
    const tile = 2.7;
    for (let iu = -2; iu <= 2; iu++) {
      for (let iv = -2; iv <= 2; iv++) {
        LMK.put((iu + iv) & 1 ? matScbdDark : matScbdWhite, box(fChk, iu * tile, iv * tile, H + 0.16, tile - 0.05, 0.14, tile - 0.05), fid);
      }
    }
    LMK.put(w1Pool,         box(rf, +12.0, -14.0, H + 0.18, 22.0, 0.22, 10.5), fid);
    LMK.put(matPewterGlass, box(rf, -14.0, -14.0, H + 0.18, 18.0, 8.5, 14.0), fid);
    LMK.put(matScbdSilver,  box(rf, -14.0, -14.0, H + 8.70, 21.5, 0.45, 16.5), fid);
    for (let u = -23.0; u <= -5.0; u += 2.2) LMK.put(matScbdSilver, box(rf, u, -14.0, H + 8.75, 0.24, 0.55, 16.0), fid);
    const fWalk = frame(-1842.0, 4602.0, 0.02);
    LMK.put(matScbdSilver, box(fWalk, 0, 0, 0.0, 3.8, 0.25, 34.0), fid);
    LMK.put(matCyanGlass,  box(fWalk, 0, 0, 4.2, 4.4, 0.28, 34.0), fid);
    for (let dv = -15; dv <= 15; dv += 5.0) LMK.put(matScbdSilver, box(fWalk, 0, dv, 0.25, 0.22, 4.0, 0.22), fid);
    const fRet = frame(-1798.0, 4645.5, 0.02);
    LMK.put(matAndesite,  box(fRet, 0, 0, 0.0, 96.0, 2.8, 7.5), fid);
    LMK.put(matGreenTer,  box(fRet, 0, 0, 2.8, 94.0, 0.45, 6.2), fid);
    /* Real volumetric rooftop palms & resort sky-garden on Capital Residence podium + bold 3D Gold "THE CAPITAL" */
    for (const [du, dv] of [[-22, +8], [-10, +14], [+12, +12], [+24, +6], [+24, -10], [-24, -4]]) {
      const [pxC, pzC] = rf.P(du, dv);
      pushWindTree(pxC, pzC, 3, 0.60, 0.3, H + 0.24);
    }
    putRing3DText(outsetRing(ring, 0.12), cx, cz, 0, 1, 13.8, 'THE CAPITAL', 2.25, 0.34, mat3DGold, fid, { track: 0.16, carrierMat: matScbdDark });
  });

  const buildCapitalZigguratCrown = (tx, tz, ang, yBase, wBase, fid) => {
    const tf = frame(tx, tz, ang);
    const tiers = [
      [0.0,  5.6, wBase * 0.92, wBase * 0.80],
      [5.6,  5.2, wBase * 0.72, wBase * 0.60],
      [10.8, 4.4, wBase * 0.52, wBase * 0.40],
    ];
    for (const [dy, th, ow, iw] of tiers) {
      LMK.put(matBronzeGlass, box(tf, 0, 0, yBase + dy, ow - 0.6, th - 0.4, ow - 0.6), fid);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        LMK.put(matCapWarmWash, box(tf, sx * (ow * 0.46), sz * (ow * 0.46), yBase + dy, ow * 0.14, th, ow * 0.14), fid);
      }
      LMK.put(matCapWarmWash, box(tf, 0, 0, yBase + dy + th - 0.85, ow + 0.55, 0.95, ow + 0.55), fid);
      LMK.put(matRoofMech,    box(tf, 0, 0, yBase + dy + th - 0.45, iw, 0.45, iw), fid);
    }
    LMK.put(matCapWarmWash, box(tf, 0, 0, yBase + 15.2, wBase * 0.30, 1.8, wBase * 0.30), fid);
  };

  addDet('w1244589755', ({ fid, ring }) => {
    const rf = rectFrameOf(ring), H = 144.0;
    LMK.put(matBronzeGlass, ext([scaleR(ring, 0.94)], 15.5, H), fid);
    for (let y = 20.0; y <= H - 3.0; y += 5.4) LMK.put(matScbdWhite, ext([scaleR(ring, 0.958)], y, y + 0.62), fid);
    addVerticalFins(rf, rf.L * 0.94, rf.W * 0.94, 15.5, H, 10, 6, matScbdWhite, fid, 0.72, 0.88);
    LMK.put(matScbdWhite, hollowRim(ring, H - 1.0, H + 2.2, 0.97, 0.88), fid);
    for (const sd of [-1, 1]) {
      const [px, pz] = rf.P(sd * (rf.L * 0.25), 0);
      buildCapitalZigguratCrown(px, pz, rf.a, H + 1.8, Math.min(rf.W * 0.96, 25.0), fid);
    }
  });

  for (const [id, H] of [['w1244589756', 132.0], ['w189016559', 98.0]]) {
    addDet(id, ({ fid, cx, cz, ring }) => {
      const rf = rectFrameOf(ring);
      LMK.put(matScbdSilver,  ext([scaleR(ring, 0.98)], -0.15, 14.0), fid);
      LMK.put(matBronzeGlass, ext([scaleR(ring, 0.93)], 14.0, H), fid);
      for (let y = 18.0; y <= H - 3.0; y += 5.4) LMK.put(matScbdWhite, ext([scaleR(ring, 0.952)], y, y + 0.62), fid);
      addVerticalFins(rf, rf.L * 0.92, rf.W * 0.92, 14.0, H, 6, 6, matScbdWhite, fid, 0.72, 0.88);
      LMK.put(matScbdWhite, hollowRim(ring, H - 1.0, H + 2.0, 0.96, 0.86), fid);
      buildCapitalZigguratCrown(cx, cz, rf.a, H + 1.6, Math.min(rf.L, rf.W) * 0.94, fid);
    });
  }

  const eastFrontage = createEastFrontages(ctx, {
    cream: matGlCream, silver: matScbdSilver, panel: matScbdWhite, blue: matEcBlue,
    roof: matEcRoof, stone: matAndesite, black: matHClubObs, timber: matWarmDeck,
    terracotta: matKusumaTile, glass: matCafeGlass, shopGlass: matEcGlass,
    channel: mat3DWhite, amber: matSoftEave, yellow: matGateYel,
  });
  for (const id of [
    'w121870254', 'ov_0e12ec00b3', 'w528667369',
    'w528667364', 'w528667365', 'w528667366', 'w528667367', 'w528667368',
    'w528667370', 'w528667371', 'w528667372', 'w528667373', 'w528667374',
  ]) {
    addDet(id, data => eastFrontage(id, data, SCBD_ENV_CURATION[id].h));
  }

  // THE H CLUB faces the curved arrival drive.
  addDet('w492281468', data => parkShell('w492281468', data, SCBD_ENV_CURATION.w492281468.h));

  /* APARTEMEN KUSUMA CANDRA (3 Modern Mediterranean Terracotta-Roof Towers + Street-View Terracotta-Stone Arched Podium + Wrought-Iron Gold-Tipped Fence + Courtyard Lagoon Pool!) */
  for (const [id, H, hasPool] of [['w1244589758', 84.0, true], ['w1244589757', 64.0, false], ['w1244589759', 26.0, false]]) {
    addDet(id, ({ fid, ring }) => {
      const rf = rectFrameOf(ring);
      /* Photo-verified Jl. Widya Chandra V podium (step_628_shot_1/2): warm terracotta-brown rusticated stone base + heavy cream cornices & arched bays! */
      recessedShell(ring, PLINTH_EMBED_Y, 10.0, matRedBrick, matBronzeGlass, fid, {
        recess: 0.62, baseH: 1.0, topBand: 1.2, floorH: 4.4, finSpacing: 5.0, finMat: matRedBrick, finThick: 0.72,
      });
      LMK.put(matKusumaCream, ext([outsetRing(ring, 0.34)], 4.2, 5.15), fid);
      LMK.put(matKusumaCream, ext([outsetRing(ring, 0.40)], 9.1, 10.2), fid);
      LMK.put(matBronzeGlass, ext([scaleR(ring, 0.935)], 10.0, H), fid);
      for (let y = 10.2; y <= H - 1.5; y += 3.6) LMK.put(matKusumaCream, ext([scaleR(ring, 0.985)], y, y + 1.15), fid);
      addEdgeFins(scaleR(ring, 0.985), 10.0, H, 5.6, matKusumaCream, fid, 0.85, 0.95);
      LMK.put(matKusumaTile, polyLimasan(outsetRing(ring, 0.45), H - 0.1, Math.min(7.5, Math.min(rf.L, rf.W) * 0.26), 0.55, 5.5, 4), fid);
      if (hasPool) {
        const px = -1702, pz = 4826;
        if (!hitsScbdRoad(px, pz, 2.0)) {
          /* Fully realized Kusuma Candra Mediterranean Resort Lagoon Pool Deck, Timber Cabanas & Pastel Floral Garden! */
          LMK.put(matAndesite,    cyl(px, pz, PLINTH_EMBED_Y, 0.42, 16.2, 16.0, 26), fid);
          LMK.put(matWarmDeck,    cyl(px, pz, 0.24, 0.14, 15.0, 15.0, 26), fid);
          LMK.put(matKusumaCream, cyl(px, pz, 0.34, 0.22, 12.2, 12.0, 24), fid);
          LMK.put(w1Pool,         cyl(px, pz, 0.44, 0.14, 10.2, 10.2, 24), fid);
          for (let k = 0; k < 4; k++) {
            const a = (k / 4) * Math.PI * 2 + 0.45;
            scbdProps.putFloralParterreBed(px + Math.cos(a) * 14.8, pz + Math.sin(a) * 14.8, a + Math.PI * 0.5, 6.2, 1.8, { fid });
          }
          const fCab = frame(px + 11.5, pz - 9.5, 0.55);
          LMK.put(matScbdDark, box(fCab, -2.4, -1.6, 0.34, 0.18, 2.8, 0.18), fid);
          LMK.put(matScbdDark, box(fCab, +2.4, -1.6, 0.34, 0.18, 2.8, 0.18), fid);
          LMK.put(matScbdDark, box(fCab, -2.4, +1.6, 0.34, 0.18, 2.8, 0.18), fid);
          LMK.put(matScbdDark, box(fCab, +2.4, +1.6, 0.34, 0.18, 2.8, 0.18), fid);
          LMK.put(matWarmDeck, box(fCab, 0, 0, 3.12, 5.6, 0.18, 3.8), fid);
        }
        /* Photo-verified Jl. Widya Chandra V Black Wrought-Iron & Cream Stucco Pier Perimeter Fence (step_628_shot_1/2!) */
        if (!hitsScbdRoad(-1660, 4784, 1.0)) {
          scbdProps.putCompoundFenceSegment(-1658.0, 4774.0, -1646.0, 4824.0, {
            pierMat: matKusumaCream, railMat: matHClubObs, pierSpacing: 5.5, fenceH: 1.85, gateGapCenter: 0.5, gateGapW: 8.5, fid,
          });
        }
        /* Photo-verified Curved Cream Stucco Entrance Monument Wall with Classical Niche, Floral Medallion, 3D Gold "KUSUMA CANDRA" & Purple Planter (step_377_shot_1!) */
        const fKcM = frame(-1722.0, 4840.0, 0.42);
        if (!hitsScbdRoad(fKcM.cx, fKcM.cz, 1.0)) {
          LMK.put(matAndesite,    box(fKcM, 0, 0, PLINTH_EMBED_Y, 8.6, 0.42, 4.4), fid);
          LMK.put(matKusumaCream, box(fKcM, 0, -0.4, 0.26, 6.8, 3.25, 1.65), fid);
          LMK.put(matAshtaTrav,   box(fKcM, 0, -0.4, 3.48, 7.2, 0.28, 1.95), fid);
          LMK.put(matScbdDark,    box(fKcM, 0, +0.36, 2.05, 1.85, 1.15, 0.28), fid); // classical niche recess
          LMK.put(mat3DGold,      cyl(...fKcM.P(0, +0.48), 1.48, 0.14, 0.48, 0.48, 12), fid); // floral medallion
          putFrame3DText(fKcM, 0, +0.48, 0.68, +1, 'KUSUMA CANDRA', 0.46, 0.12, mat3DGold, fid, { track: 0.10 });
          scbdProps.putFloralParterreBed(...fKcM.P(0, +1.55), 0.42, 6.4, 1.6, { fid });
        }
      }
    });
  }

  /* ÉLYSÉE SCBD (w498717449 — REBUILT 1:1 to Street View step_391_shot_1 & Satellite step_383.png:
     Pure bright-white stepped curved concrete terraces, glass balcony balustrades, fluted bronze-wood columns, Zaza's timber pergola & bright white curved roof!) */
  addDet('w498717449', ({ fid, cx, cz, ring }) => {
    const H = 22.8;
    recessedShell(ring, PLINTH_EMBED_Y, H - 1.4, matScbdWhite, matAshtaGlass, fid, {
      recess: 0.72, baseH: 1.2, topBand: 1.4, floorH: 4.5, spandrelH: 1.15,
    });
    /* Stepped projecting bright-white curved terrace slabs + glass balcony balustrades + fluted bronze structural columns (step_391_shot_1!) */
    for (const yTer of [5.4, 10.2, 15.0, 19.8]) {
      LMK.put(matScbdWhite,  ext([outsetRing(ring, 0.72)], yTer, yTer + 0.62), fid);
      LMK.put(matCyanGlass,  hollowRimMiter(ring, yTer + 0.62, yTer + 1.55, 0.66, 0.14), fid);
    }
    for (const e of edges(ring, 4.0)) {
      const nF = Math.max(2, Math.floor(e.l / 5.2));
      for (let k = 0; k <= nF; k++) LMK.put(matAshtaBrass, box(e.fr, (k / nF) * e.l, -0.32, 0.4, 0.56, H - 2.2, 0.72), fid);
    }
    /* Pure bright-white curved architectural roof deck & parapet (eliminates bare orange-brown plank slab in Image 6!) */
    LMK.put(matScbdWhite,   hollowParapet(ring, H - 1.4, H + 1.35, 0.18, 1.35), fid);
    LMK.put(matScbdWhite,   ext([insetRing(ring, 1.2)], H - 0.9, H - 0.05), fid);
    /* Luxury Élysée rooftop terrace lounge (North wing) + white screened MEP & glass skylight (South wing) */
    scbdProps.putRoofSkyGarden(-1578.0, 4666.0, -0.35, H - 0.02, 18.5, 28.0, { withPergola: true, fid });
    scbdProps.putRoofMepYard(-1597.0, 4709.0, 0.05, H - 0.02, 16.0, 14.0, { screenMat: matScbdWhite, screenH: 1.95, fid });
    LMK.put(matScbdRimWarm, hollowRimMiter(ring, H + 1.20, H + 1.48, 0.22, 0.28), fid);
    for (const [dx, dz] of [[-1, 0], [1, 0]]) {
      putRing3DText(outsetRing(ring, 0.22), cx, cz, dx, dz, H - 1.05, 'ELYSEE', 1.65, 0.28, mat3DGold, fid, { outOff: 0.12, track: 0.22, carrierMat: matScbdDark });
    }
  });

  /* MASJID AL-KAUTSAR SCBD (w521807766 — REBUILT 1:1 to verified scbd.com aerial step_62_shot_1.png!:
     Crisp white classical mosque with main ribbed white-silver dome + 4 secondary corner domes + twin slender stepped white minarets!) */
  addDet('w521807766', ({ fid, cx, cz, ring }) => {
    const rf = rectFrameOf(ring), H = 9.5;
    recessedShell(ring, PLINTH_EMBED_Y, H, matScbdWhite, matAshtaGlass, fid, {
      recess: 0.60, baseH: 1.4, topBand: 1.6, spandrels: false, finSpacing: 4.4, finMat: matScbdWhite, finThick: 0.56,
    });
    LMK.put(matScbdWhite, hollowParapet(ring, H - 0.8, H + 1.35, 0.0, 1.2), fid);
    LMK.put(matScbdWhite, ext([insetRing(ring, 1.1)], H - 0.6, H + 0.18), fid);
    /* Central octagonal drum + ribbed white-silver classical dome */
    LMK.put(matScbdWhite,  cyl(cx, cz, H + 0.1, 2.8, 9.2, 8.8, 8), fid);
    LMK.put(matMosqueSlv,  new THREE.SphereGeometry(8.4, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.52).scale(1, 0.86, 1).translate(cx, H + 2.8, cz), fid);
    for (let k = 0; k < 8; k++) {
      const gR = new THREE.TorusGeometry(8.52, 0.14, 6, 16, Math.PI).rotateY((k / 8) * Math.PI).scale(1, 0.86, 1).translate(cx, H + 2.8, cz);
      LMK.put(matScbdWhite, (gR.index ? gR.toNonIndexed() : gR), fid);
    }
    LMK.put(matAshtaBrass, cyl(cx, cz, H + 10.0, 3.6, 0.20, 0.04, 8), fid);
    /* 4 Secondary Corner Domes matching scbd.com photo */
    for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const [dx, dz] = rf.P(su * rf.hL * 0.58, sv * rf.hW * 0.58);
      LMK.put(matScbdWhite, cyl(dx, dz, H + 0.1, 1.3, 3.2, 3.0, 8), fid);
      LMK.put(matMosqueSlv, new THREE.SphereGeometry(2.9, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.52).scale(1, 0.86, 1).translate(dx, H + 1.35, dz), fid);
      LMK.put(matAshtaBrass, cyl(dx, dz, H + 3.85, 1.4, 0.10, 0.03, 6), fid);
    }
    /* Twin Slender Stepped White Classical Minarets with balconies (verified step_62_shot_1.png!) */
    for (const [su, sv] of [[0.78, -0.78], [-0.78, -0.78]]) {
      const [mx, mz] = rf.P(su * rf.hL, sv * rf.hW);
      LMK.put(matScbdWhite,  cyl(mx, mz, PLINTH_EMBED_Y, 24.5, 1.45, 1.05, 8), fid);
      LMK.put(matScbdWhite,  cyl(mx, mz, 16.0, 0.85, 1.95, 1.85, 8), fid);
      LMK.put(matScbdWhite,  cyl(mx, mz, 22.0, 0.85, 1.75, 1.65, 8), fid);
      LMK.put(matMosqueSlv,  new THREE.SphereGeometry(1.18, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55).scale(1, 1.25, 1).translate(mx, 24.3, mz), fid);
      LMK.put(matAshtaBrass, cyl(mx, mz, 25.7, 2.4, 0.10, 0.03, 6), fid);
    }
  });

  /* =========================================================================
     5) WAVE P3: CURATED SURROUNDING SCBD BUILDINGS (eliminates jarring generic filler blocks!)
     ========================================================================= */
  /* Lot 12 West Service & Retail Annex (w493605762 — directly beside GrandLucky Superstore; clean silver standing-seam roof + skylight + screened MEP, eliminates black box w/ 3 dots!) */
  addDet('w493605762', ({ fid, ring }) => {
    const H = 8.2;
    LMK.put(matAndesite, ext([ring], PLINTH_EMBED_Y, 0.55), fid);
    recessedShell(ring, 0.55, H - 0.8, matGlCream, matAshtaGlass, fid, {
      recess: 0.60, baseH: 0.45, topBand: 1.2, floorH: 3.8, finSpacing: 5.5, finMat: matGlCharcoal, finThick: 0.34,
    });
    LMK.put(matGlCream,    hollowParapet(ring, H - 0.9, H + 0.55, 0.10, 1.10), fid);
    LMK.put(matScbdSilver, ext([insetRing(ring, 1.0)], H - 0.5, H + 0.14), fid);
    const rbL12 = safeRoofBox(ring, { margin: 1.6, maxW: 36.0, maxD: 16.0 });
    if (rbL12 && rbL12.pw >= 8) {
      const fA = frame(rbL12.cx, rbL12.cz, rbL12.ang);
      LMK.put(matGlCream,   box(fA, -rbL12.pw * 0.18, 0, H + 0.16, rbL12.pw * 0.48, 0.65, 3.6), fid);
      LMK.put(matCyanGlass, box(fA, -rbL12.pw * 0.18, 0, H + 0.80, rbL12.pw * 0.44, 0.32, 3.0), fid);
      scbdProps.putRoofMepYard(...fA.P(+rbL12.pw * 0.26, 0), rbL12.ang, H + 0.16, rbL12.pw * 0.34, rbL12.pd * 0.72, { screenMat: matGlCream, screenH: 1.55, fid });
    }
  });

  /* Lot 12 NW Structured Parking Garage (w122159948) */
  addDet('w122159948', ({ fid, ring }) => {
    const H = 10.5;
    LMK.put(matAndesite, ext([ring], PLINTH_EMBED_Y, 1.0), fid);
    recessedShell(ring, 1.0, H - 0.6, matScbdSilver, matScbdDark, fid, {
      recess: 0.65, baseH: 0.6, topBand: 0.9, floorH: 3.1, spandrelH: 1.15, finSpacing: 4.5, finMat: matScbdSilver, finThick: 0.36,
    });
    LMK.put(matScbdSilver, hollowParapet(ring, H - 0.6, H + 0.75, 0.0, 1.1), fid);
    LMK.put(matRoofMech,   ext([insetRing(ring, 1.0)], H - 0.4, H + 0.12), fid);
    putSafeRoofPack(ring, H + 0.12, fid, { margin: 1.8, maxW: 12.0, maxD: 8.0, screenH: 1.2 });
  });

  /* East SCBD Corporate Tower (w520234585, 56 m) & Senopati-SCBD Boutique Office (w881012940, 32 m) */
  for (const [id, H, isDark] of [['w520234585', 56.0, false], ['w881012940', 32.0, true]]) {
    addDet(id, ({ fid, cx, cz, ring }) => {
      recessedShell(ring, PLINTH_EMBED_Y, 8.5, isDark ? matAshtaTrav : matScbdSilver, isDark ? matBronzeGlass : matIceGlass, fid, {
        recess: 0.60, baseH: 1.2, topBand: 1.2, floorH: 4.2, finSpacing: 4.8,
      });
      LMK.put(isDark ? matBronzeGlass : matTreasGlass, ext([insetRing(ring, 0.72)], 8.5, H - 3.6), fid);
      for (let y = 12.2; y <= H - 4.0; y += 3.9) {
        LMK.put(isDark ? matAshtaTrav : matScbdSilver, ext([ring], y, y + 0.65), fid);
      }
      addEdgeFins(ring, 8.5, H - 3.0, 4.6, isDark ? matAshtaTrav : matScbdSilver, fid, 0.34, 0.62);
      addCleanCrown(ring, cx, cz, H - 3.6, isDark ? matAshtaTrav : matScbdSilver, isDark ? matScbdRimWarm : matScbdRimCool, fid, { crownH: 4.0, oSc: 0.98, iSc: 0.88 });
    });
  }

  /* Surrounding Commercial Pavilions */
  for (const [id, H, wallMat] of [
    ['w157344788', 13.5, matAshtaTrav],
    ['w656621439', 12.0, matAshtaTrav],
    ['w656621438', 9.5,  matScbdSilver],
  ]) {
    addDet(id, ({ fid, ring }) => {
      recessedShell(ring, PLINTH_EMBED_Y, H - 0.8, wallMat, matAshtaGlass, fid, {
        recess: 0.62, baseH: 0.9, topBand: 1.1, floorH: 4.2, finSpacing: 4.8, finMat: wallMat,
      });
      LMK.put(wallMat,     hollowParapet(ring, H - 0.9, H + 0.75, 0.08, 1.05), fid);
      LMK.put(matRoofMech, ext([insetRing(ring, 1.0)], H - 0.45, H + 0.12), fid);
      putSafeRoofPack(ring, H + 0.12, fid, { margin: 1.8, maxW: 12.0, maxD: 8.0, screenH: 1.1 });
    });
  }

  /* Masjid Nurul Islam (w521807781 — REBUILT 1:1 to Satellite step_417.png: 2-tier brown terracotta Joglo/Tajug pyramidal roof + gold finial + beige minaret w/ silver dome + green arched gate!) & Masjid An-Nur (w1244589745) */
  addDet('w521807781', ({ fid, cx, cz, ring }) => {
    const rf = rectFrameOf(ring), H = 7.4;
    LMK.put(matAndesite, ext([outsetRing(ring, 0.45)], PLINTH_EMBED_Y, 0.55), fid);
    recessedShell(ring, 0.55, H, matAshtaTrav, matAshtaGlass, fid, {
      recess: 0.60, baseH: 1.0, topBand: 1.2, spandrels: false, finSpacing: 4.0, finMat: matAshtaTrav, finThick: 0.46,
    });
    /* Authentic 2-tier Indonesian terracotta-tiled Joglo/Tajug pyramidal mosque roof (step_417.png!) */
    LMK.put(matKusumaTile, polyLimasan(outsetRing(ring, 0.75), H - 0.05, 4.4, 0.45, 5.2, 4), fid);
    const rTop = scaleR(ring, 0.48);
    LMK.put(matAshtaTrav,  ext([rTop], H + 3.6, H + 5.2), fid);
    LMK.put(matKusumaTile, polyLimasan(outsetRing(rTop, 0.55), H + 5.1, 3.8, 0.12, 0.8, 4), fid);
    LMK.put(mat3DGold,     cyl(cx, cz, H + 8.85, 2.4, 0.24, 0.04, 8), fid);
    /* Perforated beige minaret tower with silver dome */
    const [mx, mz] = rf.P(rf.hL * 0.74, -rf.hW * 0.74);
    LMK.put(matAshtaTrav,  cyl(mx, mz, PLINTH_EMBED_Y, 18.2, 1.22, 0.94, 8), fid);
    LMK.put(matScbdWhite,  cyl(mx, mz, 14.5, 0.65, 1.55, 1.48, 8), fid);
    LMK.put(matMosqueSlv,  new THREE.SphereGeometry(1.06, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55).scale(1, 1.15, 1).translate(mx, 18.1, mz), fid);
    LMK.put(mat3DGold,     cyl(mx, mz, 19.3, 1.8, 0.10, 0.03, 6), fid);
    /* Paved mosque courtyard plaza, wudhu pavilion, green arched entrance gate with gold "MASJID NURUL ISLAM" & floral beds */
    const fMq = frame(cx + 12.0, cz + 18.0, 0.04);
    if (!hitsScbdRoad(fMq.cx, fMq.cz, 1.2)) {
      LMK.put(matAndesite, box(fMq, 0, 0, PLINTH_EMBED_Y, 22.0, 0.32, 10.5), fid);
      scbdProps.putWudhuPavilion(...fMq.P(-6.0, -1.5), 0.04, fid);
      scbdProps.putFloralParterreBed(...fMq.P(4.5, 3.2), 0.04, 10.5, 2.2, { fid });
      scbdProps.putHeritageLamp(...fMq.P(9.0, -3.2), 0.18, 0.04, fid);
      /* Photo-verified emerald-green arched mosque entrance gate facing Lot 17 */
      LMK.put(matMosqueGrn, box(fMq, +7.2, -3.6, PLINTH_EMBED_Y, 0.65, 4.6, 0.65), fid);
      LMK.put(matMosqueGrn, box(fMq, +7.2, +1.8, PLINTH_EMBED_Y, 0.65, 4.6, 0.65), fid);
      LMK.put(matMosqueGrn, box(fMq, +7.2, -0.9, 3.95, 0.82, 1.15, 6.4), fid);
      putFrame3DText(fMq, +7.64, -0.9, 4.22, +2, 'MASJID NURUL ISLAM', 0.42, 0.10, mat3DGold, fid, { track: 0.10 });
    }
  });
  addDet('w1244589745', ({ fid, cx, cz, ring }) => {
    const rf = rectFrameOf(ring), H = 7.8;
    recessedShell(ring, PLINTH_EMBED_Y, H, matScbdWhite, matAshtaGlass, fid, {
      recess: 0.55, baseH: 1.1, topBand: 1.3, spandrels: false, finSpacing: 4.2, finMat: matScbdWhite,
    });
    LMK.put(matScbdWhite, hollowParapet(ring, H - 0.6, H + 0.95, 0.0, 1.0), fid);
    LMK.put(matScbdWhite, ext([insetRing(ring, 0.9)], H - 0.4, H + 0.15), fid);
    const rD = Math.min(5.2, Math.min(rf.L, rf.W) * 0.24);
    LMK.put(matScbdWhite, cyl(cx, cz, H + 0.12, 1.5, rD * 1.08, rD * 1.02, 8), fid);
    LMK.put(matMosqueGrn, new THREE.SphereGeometry(rD, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.52).scale(1, 0.85, 1).translate(cx, H + 1.55, cz), fid);
    LMK.put(matAshtaBrass, cyl(cx, cz, H + 1.55 + rD * 0.84, 2.0, 0.12, 0.03, 6), fid);
  });

  /* WAVE P4: 14 ADJACENT JL. TULODONG BAWAH, 18 PARC PLACE, EAST SCBD & MASJID NURUL IMAN CURATED BUILDINGS! */
  for (const [vid, vH, vStyle, wallMat] of [
    ['w528667346', 8.5, 'garden',  matAshtaTrav],
    ['w975651131', 7.0, 'garden',  matScbdDark],
    ['w528667340', 8.5, 'limasan', matAshtaTrav],
    ['w528667337', 7.0, 'limasan', matScbdWhite],
    ['w528667398', 8.5, 'garden',  matAshtaTrav],
    ['w528667363', 8.5, 'limasan', matKusumaCream],
    ['w528667393', 8.8, 'limasan', matKusumaCream],
    ['w228320886', 10.5, 'solar',  matScbdSilver],
    ['w520234587', 9.2, 'garden',  matScbdCream],
    ['w517813596', 8.4, 'garden',  matHClubObs],
    ['w528667397', 6.8, 'garden',  matAshtaTrav],
  ]) {
    addDet(vid, ({ fid, ring }) => {
      LMK.put(matAndesite, ext([ring], PLINTH_EMBED_Y, 0.65), fid);
      recessedShell(ring, 0.65, vH - 0.6, wallMat, wallMat === matScbdDark ? matCafeGlass : matAshtaGlass, fid, {
        recess: 0.56, baseH: 0.45, topBand: 0.75, floorH: 3.5, spandrelH: 0.68,
        finSpacing: 4.6, finMat: wallMat === matScbdDark ? matWarmDeck : matScbdDark, finThick: 0.34,
      });
      if (vStyle === 'limasan') {
        LMK.put(matScbdWhite,  ext([outsetRing(ring, 0.25)], vH - 0.65, vH + 0.15), fid);
        LMK.put(matKusumaTile, polyLimasan(outsetRing(ring, 0.35), vH + 0.12, 2.7, 0.34, 3.6, 4), fid);
      } else {
        LMK.put(wallMat,   hollowParapet(ring, vH - 0.7, vH + 0.75, 0.12, 0.95), fid);
        LMK.put(matEcRoof, ext([insetRing(ring, 0.90)], vH - 0.45, vH + 0.12), fid);
        const rbV = safeRoofBox(ring, { margin: 1.4, maxW: 16.0, maxD: 10.0 });
        if (rbV && rbV.pw >= 5) {
          if (vStyle === 'solar') scbdProps.putRoofSolarArray(rbV.cx, rbV.cz, rbV.ang, vH + 0.16, rbV.pw * 0.90, rbV.pd * 0.86, { fid });
          else scbdProps.putRoofSkyGarden(rbV.cx, rbV.cz, rbV.ang, vH + 0.16, rbV.pw * 0.90, rbV.pd * 0.86, { withPergola: true, fid });
        }
      }
    });
  }
  addDet('w124080197', ({ fid, cx, cz, ring }) => {
    /* Masjid Nurul Iman Senopati (south edge of Lot 17) */
    const rf = rectFrameOf(ring), H = 7.2;
    recessedShell(ring, PLINTH_EMBED_Y, H, matScbdWhite, matAshtaGlass, fid, {
      recess: 0.55, baseH: 0.9, topBand: 1.1, spandrels: false, finSpacing: 4.0, finMat: matScbdWhite,
    });
    LMK.put(matScbdWhite, hollowParapet(ring, H - 0.5, H + 0.85, 0.0, 0.9), fid);
    LMK.put(matScbdWhite, ext([insetRing(ring, 0.85)], H - 0.35, H + 0.14), fid);
    const rD = Math.min(4.6, Math.min(rf.L, rf.W) * 0.26);
    LMK.put(matScbdWhite,  cyl(cx, cz, H + 0.10, 1.35, rD * 1.08, rD * 1.02, 8), fid);
    LMK.put(matMosqueGrn,  new THREE.SphereGeometry(rD, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52).scale(1, 0.85, 1).translate(cx, H + 1.40, cz), fid);
    LMK.put(matAshtaBrass, cyl(cx, cz, H + 1.40 + rD * 0.84, 1.8, 0.10, 0.03, 6), fid);
  });

  /* AKASTA JAKARTA / LOT 21 DINING PAVILIONS (w498717451, w498717453 — south of Élysée, verified step_472 + Inspiral Architects web research:
     Curved dark charcoal drum accent + warm-amber recessed vertical glazing + sculptural bright-white stepped roof canopy + warm-gold 3D "akasta"!) */
  for (const [akId, isMain] of [['w498717451', true], ['w498717453', false]]) {
    addDet(akId, ({ fid, cx, cz, ring }) => {
      const H = isMain ? 9.6 : 7.4;
      LMK.put(matAndesite,  ext([outsetRing(ring, 0.35)], PLINTH_EMBED_Y, 0.55), fid);
      recessedShell(ring, 0.55, H - 1.0, matHClubObs, matCafeGlass, fid, {
        recess: 0.65, baseH: 0.45, topBand: 1.25, spandrels: false, finSpacing: 3.4, finMat: matWarmDeck, finThick: 0.28,
      });
      LMK.put(matScbdWhite, ext([outsetRing(ring, 0.65)], H - 1.05, H - 0.35), fid);
      LMK.put(matScbdWhite, hollowParapet(ring, H - 0.35, H + 0.85, 0.55, 1.05), fid);
      LMK.put(matScbdSilver, ext([insetRing(ring, 0.90)], H - 0.25, H + 0.16), fid);
      LMK.put(matWarmBulb,  hollowRimMiter(ring, H - 1.15, H - 1.00, 0.58, 0.22), fid);
      const rbAk = safeRoofBox(ring, { margin: 1.4, maxW: 14.0, maxD: 12.0 });
      if (rbAk && rbAk.pw >= 5) scbdProps.putRoofSkyGarden(rbAk.cx, rbAk.cz, rbAk.ang, H + 0.20, rbAk.pw * 0.88, rbAk.pd * 0.86, { withPergola: true, fid });
      if (isMain) {
        putRing3DText(outsetRing(ring, 0.66), cx, cz, -1, 0, H - 1.02, 'akasta', 1.15, 0.22, mat3DGold, fid, { outOff: 0.14, track: 0.18, carrierMat: matHClubObs });
      }
    });
  }

  /* BATIK KURING / WIDYA CHANDRA HERITAGE JOGLO DINING PAVILIONS (w498717439, w498717440, w498717436 — verified Street View step_628_shot_2:
     Warm cream stucco + dark timber colonnade + multi-tier terracotta-tiled hipped Joglo roofs + gold 3D "BATIK KURING"!) */
  for (const [bkId, bH, isHero] of [['w498717439', 7.2, true], ['w498717440', 6.4, false], ['w498717436', 6.2, false]]) {
    addDet(bkId, ({ fid, cx, cz, ring }) => {
      LMK.put(matAndesite,  ext([outsetRing(ring, 0.45)], PLINTH_EMBED_Y, 0.52), fid);
      recessedShell(ring, 0.52, bH, matKusumaCream, matCafeGlass, fid, {
        recess: 0.62, baseH: 0.85, topBand: 1.05, spandrels: false, finSpacing: 3.8, finMat: matWarmDeck, finThick: 0.36,
      });
      LMK.put(matWarmDeck,   ext([outsetRing(ring, 0.65)], bH - 0.35, bH + 0.18), fid);
      LMK.put(matKusumaTile, polyLimasan(outsetRing(ring, 0.72), bH + 0.14, isHero ? 3.8 : 2.9, 0.38, 4.2, 4), fid);
      if (isHero) {
        const rUpper = scaleR(ring, 0.46);
        LMK.put(matWarmDeck,   ext([rUpper], bH + 3.4, bH + 4.5), fid);
        LMK.put(matKusumaTile, polyLimasan(outsetRing(rUpper, 0.45), bH + 4.4, 2.4, 0.18, 1.2, 4), fid);
        putRing3DText(outsetRing(ring, 0.68), cx, cz, 0, -1, bH - 0.42, 'BATIK KURING', 0.92, 0.20, mat3DGold, fid, { outOff: 0.14, track: 0.14, carrierMat: matWarmDeck });
      }
    });
  }

  /* Halte TransJakarta Senayan Bank Jakarta (w1214084116) */
  addDet('w1214084116', ({ fid, ring }) => {
    LMK.put(matAndesite,  ext([ring], PLINTH_EMBED_Y, 0.85), fid);
    recessedShell(ring, 0.85, 5.4, matScbdSilver, matCyanGlass, fid, {
      recess: 0.55, baseH: 0.4, topBand: 0.65, spandrels: false, finSpacing: 4.5, finMat: matScbdSilver,
    });
    LMK.put(matScbdWhite, ext([outsetRing(ring, 0.65)], 5.35, 6.05), fid);
    LMK.put(matGlRoyalBlue, hollowRimMiter(ring, 5.45, 5.95, 0.68, 0.22), fid);
  });

  /* =========================================================================
     6) BUNDARAN SCBD LANDSCAPED FOUNTAIN MONUMENT, SCBD PARK LEAF CANOPIES &
        LANDMARK STAR MONUMENT, SHUTTLE SHELTERS & EV CHARGING HUBS
     ========================================================================= */
  {
    const fidEnv = addFeat('m', { id: 'scbd_district_realm', n: 'Bundaran SCBD, Kanopi Daun SCBD Park & Fasilitas EV Hub', t: 'streetscape', h: 16 }, [-2334.6, 4753.9], 18);

    /* 6A) BUNDARAN SCBD CIRCULAR LANDSCAPED FOUNTAIN & CIVIC MONUMENT (REBUILT — ZERO floating neon toruses!) */
    {
      const rx = -2334.6, rz = 4753.9;
      /* Alternating Red-and-White curved outer kanstin curb segments around roundabout island */
      const nK = 36;
      for (let k = 0; k < nK; k++) {
        const a = (k / nK) * Math.PI * 2;
        const fK = frame(rx + Math.cos(a) * 10.6, rz + Math.sin(a) * 10.6, a + Math.PI * 0.5);
        LMK.put(k % 2 === 0 ? matKerbRed : matScbdWhite, box(fK, 0, 0, PLINTH_EMBED_Y, 1.82, 0.56, 0.46), fidEnv);
      }
      /* Stepped andesite coping terrace + manicured tropical lawn ring + concentric granite reflecting pool */
      LMK.put(matAndesite,  cyl(rx, rz, PLINTH_EMBED_Y, 0.58, 10.4, 10.1, 32), fidEnv);
      LMK.put(matGreenTer,  cyl(rx, rz, 0.42, 0.24, 9.6, 9.2, 32), fidEnv);
      LMK.put(matAshtaTrav, cyl(rx, rz, 0.56, 0.42, 6.9, 6.7, 28), fidEnv);
      LMK.put(matWaterRef,  cyl(rx, rz, 0.74, 0.22, 6.3, 6.3, 28), fidEnv);
      /* Radial fountain water-jet plumes + submerged warm architectural uplights */
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        const jx = rx + Math.cos(a) * 4.5, jz = rz + Math.sin(a) * 4.5;
        LMK.put(matFountainJet, cyl(jx, jz, 0.92, 2.35 + (k % 2) * 0.65, 0.14, 0.05, 6), fidEnv);
        LMK.put(matFountainAmb, cyl(jx, jz, 0.92, 0.16, 0.26, 0.26, 8), fidEnv);
      }
      /* Low architectural dark-granite octagonal SCBD civic pedestal + official SCBD emblem + 3D "SCBD" (ZERO tall neon stick!) */
      LMK.put(matAshtaBasalt, cyl(rx, rz, 0.72, 2.45, 2.65, 2.35, 8), fidEnv);
      LMK.put(matScbdSilver,  cyl(rx, rz, 3.16, 0.28, 2.52, 2.38, 8), fidEnv);
      LMK.put(matFountainJet, cyl(rx, rz, 3.44, 2.65, 0.22, 0.06, 8), fidEnv);
      const fRnd = frame(rx, rz, 0.4);
      mountLogoOnFrame(ctx, fRnd, 0, +2.54, 1.95, 1.85, 1.85, 0, cutScbdBadge, { label: 'SCBD Roundabout Emblem N' });
      mountLogoOnFrame(ctx, fRnd, 0, -2.54, 1.95, 1.85, 1.85, Math.PI, cutScbdBadge, { label: 'SCBD Roundabout Emblem S' });
      putFrame3DText(fRnd, +2.48, 0, 1.65, +2, 'SCBD', 0.85, 0.18, mat3DWhite, fidEnv, { track: 0.16 });
      putFrame3DText(fRnd, -2.48, 0, 1.65, -2, 'SCBD', 0.85, 0.18, mat3DWhite, fidEnv, { track: 0.16 });
      /* 6 Wind-physical Royal Palms routed to Stage-1 EXTRA_TREES + dense layered roundabout shrub ring */
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + 0.25;
        pushWindTree(rx + Math.cos(a) * 8.0, rz + Math.sin(a) * 8.0, 3, 0.88, 0.45);
      }
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * Math.PI * 2;
        window.__EXTRA_SHRUBS.push([rx + Math.cos(a) * 8.4, 0.64, rz + Math.sin(a) * 8.4, a, 1.30, 0.76, 1.30, 0.20, 0.56, 0.24]);
      }
    }

    /* 6B) SCBD SHUTTLE BUS SHELTERS & EV CHARGING HUBS */
    const busStops = [
      [-1980, 4755, 0.0],  // SCBD Park central shuttle stop
      [-2040, 4748, 1.57], // Equity Tower / SCBD Northway stop
      [-2358, 4796, 0.45], // GrandLucky / Langham stop
    ];
    for (const [bx, bz, bang] of busStops) {
      if (hitsScbdRoad(bx, bz, 0.8)) continue;
      const fB = frame(bx, bz, bang);
      LMK.put(matAndesite,   box(fB, 0, 0, 0.02, 9.2, 0.22, 3.0), fidEnv);
      LMK.put(matAshtaGlass, box(fB, 0, -1.1, 0.24, 8.4, 2.7, 0.14), fidEnv);
      LMK.put(matScbdDark,   box(fB, 0, 0, 2.95, 9.6, 0.28, 3.4), fidEnv);
      LMK.put(matWarmBulb,   box(fB, 0, 0, 2.82, 8.0, 0.12, 0.65), fidEnv);
      for (const du of [-4.0, 0, 4.0]) LMK.put(matScbdDark, box(fB, du, -1.1, 0.24, 0.22, 2.75, 0.22), fidEnv);
      putBench(fB, 0, -0.45, 0.24, 5.2, 1);
    }

    const evHubs = [
      [-2142, 4760, 1.57], // Equity Tower SPKLU Dayagreen
      [-2286, 4712, 0.30], // The Energy Charge+
      [-1850, 4768, 1.57], // Electronic City Starvo
      [-2042, 4888, 1.57], // PCP / SCBD Park EV Hub
    ];
    for (const [ex, ez, eang] of evHubs) {
      if (hitsScbdRoad(ex, ez, 1.0)) continue;
      const fEv = frame(ex, ez, eang);
      LMK.put(matAndesite, box(fEv, 0, 0, 0.02, 11.5, 0.18, 5.2), fidEnv);
      LMK.put(matScbdDark, box(fEv, 0, 0, 3.25, 11.8, 0.32, 5.4), fidEnv);
      LMK.put(matEvGreen,  box(fEv, 0, 2.68, 3.26, 11.6, 0.24, 0.14), fidEnv);
      LMK.put(matEvGreen,  box(fEv, 0, -2.68, 3.26, 11.6, 0.24, 0.14), fidEnv);
      for (const du of [-4.5, 0, 4.5]) {
        LMK.put(matScbdDark,  box(fEv, du, -2.1, 0.20, 0.26, 3.05, 0.26), fidEnv);
        LMK.put(matScbdWhite, box(fEv, du, -1.6, 0.20, 0.65, 1.65, 0.42), fidEnv);
        LMK.put(matEvGreen,   box(fEv, du, -1.36, 1.35, 0.48, 0.28, 0.08), fidEnv);
        LMK.put(matScbdDark,  box(fEv, du, +0.9, 0.20, 1.75, 0.14, 0.22), fidEnv);
      }
    }

    /* 6C) SCBD PARK CENTRAL PEDESTRIAN BOULEVARD: ICONIC SCULPTURAL LEAF-RIBBED SHADE CANOPIES +
           FREESTANDING 3D EMERALD BATIK STAR & "SCBD PARK" LANDMARK MONUMENT (verified step_118_shot_1_scbd_park.png!) */
    {
      /* Landmark Entrance Monument at North gateway of SCBD Park promenade (-1968.5, 4748.5) */
      const fMon = frame(-1968.5, 4748.5, 0.0);
      LMK.put(matAndesite, box(fMon, 0, 0, PLINTH_EMBED_Y, 11.5, 0.95, 3.4), fidEnv);
      LMK.put(matGreenTer, box(fMon, 0, 0, 0.78, 10.6, 0.34, 2.6), fidEnv);
      /* Decorative green patterned backdrop screen wall on left + glowing white orb lamps */
      LMK.put(matScbdWhite, box(fMon, -3.4, -0.8, 0.92, 4.4, 2.6, 0.36), fidEnv);
      for (let u = -5.2; u <= -1.6; u += 0.9) {
        LMK.put(mat3DEmerald, box(fMon, u, -0.58, 1.2, 0.42, 2.1, 0.14), fidEnv);
      }
      for (const du of [-4.2, -1.8, +4.4]) {
        const [ox, oz] = fMon.P(du, 1.15);
        LMK.put(matWarmBulb, new THREE.SphereGeometry(0.38, 12, 8).translate(ox, 1.32, oz), fidEnv);
      }
      /* Freestanding 3D Sculpted Emerald-Green 8-Point Geometric Batik Star Emblem + 3D "SCBD" / "PARK"! */
      const sStar = new THREE.Shape();
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        const r = (k % 2 === 0) ? 1.48 : 0.88;
        if (k === 0) sStar.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else sStar.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      sStar.closePath();
      const sStarHole = new THREE.Path();
      sStarHole.absarc(0, 0, 0.46, 0, Math.PI * 2, true);
      sStar.holes.push(sStarHole);
      const gStar = new THREE.ExtrudeGeometry(sStar, { depth: 0.36, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 1, curveSegments: 8 });
      const [stX, stZ] = fMon.P(-1.5, 0.10);
      gStar.translate(stX, 2.55, stZ - 0.18);
      LMK.put(mat3DEmerald, (gStar.index ? gStar.toNonIndexed() : gStar), fidEnv);
      putFrame3DText(fMon, +2.4, +0.20, 2.55, +1, 'SCBD', 1.18, 0.28, mat3DEmerald, fidEnv, { track: 0.14 });
      putFrame3DText(fMon, +2.4, +0.20, 1.25, +1, 'PARK', 1.18, 0.28, mat3DEmerald, fidEnv, { track: 0.14 });
      putFrame3DText(fMon, +2.4, -0.20, 2.55, -1, 'SCBD', 1.18, 0.28, mat3DEmerald, fidEnv, { track: 0.14 });
      putFrame3DText(fMon, +2.4, -0.20, 1.25, -1, 'PARK', 1.18, 0.28, mat3DEmerald, fidEnv, { track: 0.14 });

      buildScbdPromenade(ctx, fidEnv, {
        stone: matAndesite, paving: stoneLM, timber: matWarmDeck, green: matGreenTer,
        iron: matGlCharcoal, steel: matCopperDome, light: matTensileWht, cream: matKusumaCream,
      });

      /* Photo-verified Apr 2025 SCBD Park East Wooden-Slat Pop-Up Kiosks with Gabled Terracotta-Brown Standing-Seam Roofs (step_653_shot_1!) */
      for (const [kx, kz, kang] of [[-1884.0, 4856.0, Math.PI * 0.5], [-1884.0, 4872.0, Math.PI * 0.5], [-1884.0, 4888.0, Math.PI * 0.5]]) {
        if (hitsScbdRoad(kx, kz, 1.2)) continue;
        const fK = frame(kx, kz, kang);
        LMK.put(stoneLM,       box(fK, 0, 0, 0.04, 4.8, 0.22, 3.4), fidEnv);
        LMK.put(matWarmDeck,   box(fK, 0, 0, 0.24, 4.0, 1.35, 2.6), fidEnv);
        LMK.put(matScbdDark,   box(fK, 0, 0, 1.59, 3.8, 1.15, 2.4), fidEnv);
        const pK = [fK.P(-2.4, -1.65), fK.P(+2.4, -1.65), fK.P(+2.4, +1.65), fK.P(-2.4, +1.65)];
        LMK.put(matKusumaTile, polyLimasan(pK, 2.72, 1.05, 0.20, 1.4, 4), fidEnv);
        LMK.put(matWarmBulb,   box(fK, 0, +1.34, 2.62, 3.2, 0.10, 0.14), fidEnv);
      }
    }
  }
}
