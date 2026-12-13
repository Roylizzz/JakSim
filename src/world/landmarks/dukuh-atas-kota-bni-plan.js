/**
 * Pure Spatial Plan & Verified Architectural Curation for Dukuh Atas TOD,
 * Waduk Setiabudi, and Kota BNI / Sudirman North CBD (Zero Three.js dependency).
 *
 * Evidence gathered 2026-12-09 from Google Maps Satellite z18.0-z19.5,
 * Google Street View (May 2025 & Jan 2026), Hasselblad drone photography,
 * and public/data/jakpus.json.gz OSM footprints & building:parts.
 *
 * Coordinates: JakSim world metres (+X East, +Y Up, +Z South).
 */

export const DUKUH_ATAS_KOTA_BNI_CURATION = Object.freeze({
  /* --- Dukuh Atas Multi-Modal Transit Hub & Bridges --- */
  w1330926130: {
    n: 'JPM Dukuh Atas (Serambi Temu)',
    h: 11.2, st: 5, t: 'bridge', own: true,
    note: 'Jembatan Penyeberangan Multiguna (JPM) Serambi Temu Dukuh Atas: skybridge baja-ACP perak-putih melayang +6.4..+10.6 m melintasi Jl. Galunggung (portal pilar-V miring) & Kanal Banjir Barat menghubungkan Stasiun LRT Dukuh Atas BNI dengan Stasiun KRL Sudirman & Jl. Kendal (VERIFIED Waskita drone + SV May 2025).',
  },
  w1214088254: {
    n: 'Halte Transjakarta Galunggung',
    h: 4.8, st: 5, t: 'transportation', own: true,
    note: 'Halte BRT Transjakarta Galunggung (Koridor 4 & 6) di kolong viaduk LRT Jabodebek Jl. Galunggung: shelter modern krem-arang rendah (<5 m, bebas benturan viaduk 10.5 m), PSD kaca, lajur busway merah, dinding planter batu kali, & jembatan tangga baja (VERIFIED Wikimedia + SV May 2025).',
  },
  w303431059: {
    n: 'Transport Hub Dukuh Atas (ARTOTEL Hub Simpang Temu)',
    h: 42.0, st: 3, t: 'commercial', own: true,
    note: 'Gedung Transport Hub Simpang Temu Dukuh Atas (12 lantai, Jl. Kendal / Jl. Blora): fasad kubus modular abu-abu, arang & blok terakota-oranye ikonik, monumen huruf 3D berdiri TRANSPORT / HUB (DUKUH ATAS), kanopi ARTOTEL HUB / EATSPACE, totem pilon MRT Jakarta, & plaza pedestrian Jl. Kendal (VERIFIED SV Jan 2026 + drone).',
  },

  /* --- The Landmark Centre Complex (Jl. Jend. Sudirman Kav. 1) --- */
  w120827497: {
    n: 'The Landmark Centre · Tower 1',
    h: 133.0, st: 2, t: 'office', own: true,
    note: 'The Landmark Centre Tower 1 (Nihon Sekkei, 32 lantai, 133 m): menara monolit curtain-wall aluminium arang-hitam gelap berpita jendela kaca perak-reflektif horizontal tajam & sumur mekanikal atap cekung (VERIFIED drone + SV May 2025).',
  },
  w651622334: {
    n: 'The Landmark Centre · Tower 2',
    h: 133.0, st: 2, t: 'office', own: true,
    note: 'The Landmark Centre Tower 2 (32 lantai, 133 m): menara kembar timur curtain-wall arang-hitam berpita jendela perak horizontal lengkap dengan helipad bertanda H putih di atap timur (VERIFIED SAT z19.5 + SV May 2025).',
  },
  w651622335: {
    n: 'The Landmark Centre · Podium & Atrium',
    h: 15.0, st: 2, t: 'office', own: true,
    note: 'Podium penghubung & atrium kaca-granit gelap The Landmark Centre dengan pelataran drop-off teduh, taman parkir selatan, & pagar besi hijau muda tepi Jl. Galunggung (VERIFIED SAT z19.5 + SV May 2025).',
  },

  /* --- Kota BNI Superblock: Wisma 46, Grha BNI & Shangri-La Residences --- */
  w334982528: {
    n: 'Wisma 46 · Kota BNI',
    h: 261.9, st: 2, t: 'office', own: true,
    note: 'Wisma 46 Kota BNI (Zeidler Roberts / DP Architects, 46 lantai, 261,9 m): selubung sabit granit krem-abu berjendela persegi, rok atrium kaca cekung melengkung, inti kaca biru-toska lengkung, & mahkota rangka baja terbuka pena-tinta (Fountain Pen Nib) menjulang ke puncak 261,9 m (VERIFIED Colliers/Wisma46 + SV May 2025).',
  },
  w367527389: {
    n: 'Grha BNI (Kantor Pusat Bank BNI 46)',
    h: 136.0, st: 2, t: 'bank', own: true,
    note: 'Grha BNI / Kantor Pusat PT Bank Negara Indonesia (Persero) Tbk (32 lantai, 136 m, Kota BNI): menara kembar chevron granit krem-terang berpita jendela kaca perunggu gelap, jendela drum lengkung eksekutif di puncak, mahkota berlekuk-V, & logo timbul 3D 46 BNI di parapet atas (VERIFIED Colliers + SV May 2025).',
  },
  w228954339: {
    n: 'Shangri-La Residences Jakarta',
    h: 130.0, st: 3, t: 'apartments', own: true,
    note: 'Shangri-La Residences Jakarta (Kota BNI barat): menara hunian mewah krem-putih bersirip vertikal, balkon kaca reses, mahkota bertingkat, & taman halaman tropis (VERIFIED SAT z18.2).',
  },

  /* --- Sudirman Corridor North-Setiabudi: Wisma Indocement, Two Sudirman, Keiai, Prince, Bumiputera, Anandamaya --- */
  w228954340: {
    n: 'Wisma Indocement',
    h: 79.1, st: 1, t: 'office', own: true,
    note: 'Wisma Indocement (Jl. Jend. Sudirman Kav. 70-71, 19 lantai, 79,1 m): monolit beton pracetak putih bersih dengan dinding sayap samping pejal, 17 pita jendela kaca perunggu gelap, jendela eksekutif 3 lantai di atas, & emblem bundar merah-biru SEMEN TIGA RODA di puncak fasad (VERIFIED Colliers + SV May 2025).',
  },
  w514363506: {
    n: 'Podium Wisma Indocement',
    h: 11.5, st: 1, t: 'office', own: true,
    note: 'Podium rendah putih-kaca Wisma Indocement dengan kanopi lobi, jalur drop-off teduh, & deretan pohon palem di sisi timur Jl. Sudirman (VERIFIED SAT + SV May 2025).',
  },
  w494145163: {
    n: 'Two Sudirman Private Residences (Konstruksi)',
    h: 78.0, st: 2, t: 'construction', own: true,
    note: 'Proyek superblok Two Sudirman / Menara Taspen (Mitsubishi Estate & Taspen, sisi barat Jl. Sudirman): inti beton bertulang naik bertahap, lantai cor terbuka, jaring pengaman proyek biru-hijau, pagar seng proyek, & menara crane luffing-jib kuning-putih aktif (VERIFIED SAT + SV May 2025).',
  },
  w162657892: {
    n: 'Two Sudirman Place (Konstruksi)',
    h: 58.0, st: 2, t: 'construction', own: true,
    note: 'Menara perkantoran & hotel Two Sudirman Place dalam tahap konstruksi struktur inti & podium aktif dengan crane luffing-jib (VERIFIED SAT + SV May 2025).',
  },
  w120827519: {
    n: 'Wisma KEIAI',
    h: 120.0, st: 1, t: 'office', own: true,
    note: 'Wisma KEIAI (Jl. Jend. Sudirman Kav. 3, 27 lantai, 120 m): menara perkantoran modernis putih-perak bergrid jendela persegi gelap rapat, penthouse mekanikal bertingkat, & halaman depan berkanopi (VERIFIED SV May 2025 + SAT).',
  },
  w334968140: {
    n: 'Prince Centre',
    h: 58.3, st: 1, t: 'office', own: true,
    note: 'Prince Centre (Jl. Jend. Sudirman Kav. 3-4, 15 lantai, 58,3 m): gedung perkantoran beton pracetak merah-jambu-terakota hangat bergrid jendela kotak gelap reses tepat di selatan Wisma KEIAI (VERIFIED Wikimedia + SAT z18.2).',
  },
  w120827520: {
    n: 'Wisma Bumiputera',
    h: 83.2, st: 1, t: 'office', own: true,
    note: 'Wisma Bumiputera (Jl. Jend. Sudirman Kav. 75, 20 lantai, 83,2 m): menara pracetak putih bersih bersudut oktagonal dengan ceruk kaca perunggu gelap vertikal, tulang tengah putih, layar videotron vertikal menghadap Sudirman, & tiang bendera merah-putih (VERIFIED photo 2024 + Colliers).',
  },
  w655783619: {
    n: 'Anandamaya Residences · Tower 1',
    h: 197.5, st: 2, t: 'apartments', own: true,
    note: 'Anandamaya Residences Tower 1 (belakang Menara Astra, 197,5 m): menara hunian ultra-mewah kaca arang-perak dengan kotak balkon putih kantilever berselang-seling, ceruk taman langit, & bingkai puncak miring gelap (VERIFIED photo + SAT z18.2).',
  },
  w655783618: {
    n: 'Anandamaya Residences · Tower 2 & 3',
    h: 176.4, st: 2, t: 'apartments', own: true,
    note: 'Anandamaya Residences Tower 2 & 3 (176,4 m): sepasang menara hunian mewah arang-perak bersirip louver halus dengan balkon putih berjenjang, teras kolam podium resor, & mahkota miring gelap (VERIFIED photo + SAT z18.2).',
  },

  /* --- Setiabudi SkyGarden (4 Residential Towers South of Waduk Setiabudi) --- */
  w488154258: {
    n: 'Setiabudi SkyGarden · Autumn Tower',
    h: 145.6, st: 3, t: 'residential', own: true,
    note: 'Setiabudi SkyGarden Autumn Tower (Tokyu Land / JSI, 40 lantai, 145,6 m): menara apartemen oktagonal putih-hijau-sage berpita balkon horizontal, rangka pergola atap putih terbuka, & taman resor tengah (VERIFIED photo + SAT z18.0).',
  },
  w488154259: {
    n: 'Setiabudi SkyGarden · Winter Tower',
    h: 145.6, st: 3, t: 'residential', own: true,
    note: 'Setiabudi SkyGarden Winter Tower (40 lantai, 145,6 m): menara sudut tenggara putih-hijau-sage bermahkota pergola atap putih mengapit lapangan tenis & kolam resor (VERIFIED photo + SAT z18.0).',
  },
  w488154260: {
    n: 'Setiabudi SkyGarden · Spring Tower',
    h: 145.6, st: 3, t: 'residential', own: true,
    note: 'Setiabudi SkyGarden Spring Tower (40 lantai, 145,6 m): menara sudut timur laut putih-hijau-sage menghadap Waduk Setiabudi & array panel surya (VERIFIED photo + SAT z18.0).',
  },
  w488154261: {
    n: 'Setiabudi SkyGarden · Summer Tower',
    h: 145.6, st: 3, t: 'residential', own: true,
    note: 'Setiabudi SkyGarden Summer Tower (40 lantai, 145,6 m): menara sudut barat laut putih-hijau-sage menghadap Waduk Setiabudi Barat & Stasiun LRT Dukuh Atas (VERIFIED photo + SAT z18.0).',
  },

  /* MRT Dukuh Atas BNI entrance roofs w494142758/767: MRT_PORTAL_SHELL_CURATION (mrt-portals-plan.js). */

  /* --- Jalan Weleri Menteng Residences (Fixes OSM Road-Overlap Bug!) --- */
  w481716037: {
    n: 'Rumah Hunian Jl. Weleri Timur',
    h: 7.2, st: 4, t: 'house', own: true,
    note: 'Rumah tinggal Menteng Jl. Weleri: dimundurkan bersih >= 2.8 m selatan sumbu Jl. Weleri agar nol tumpang-tindih badan jalan, beratap limasan genteng terakota & pagar halaman rendah.',
  },
  w481716042: {
    n: 'Rumah Hunian Jl. Weleri Barat',
    h: 7.2, st: 4, t: 'house', own: true,
    note: 'Rumah tinggal Menteng Jl. Weleri: dimundurkan bersih >= 2.8 m selatan sumbu Jl. Weleri agar nol tumpang-tindih badan jalan, beratap limasan genteng terakota & pagar halaman rendah.',
  },
  w481716043: {
    n: 'Rumah Hunian Jl. Weleri Tengah',
    h: 7.2, st: 4, t: 'house', own: true,
    note: 'Rumah tinggal Menteng Jl. Weleri: dimundurkan bersih >= 2.8 m selatan sumbu Jl. Weleri agar nol tumpang-tindih badan jalan, beratap limasan genteng terakota & pagar halaman rendah.',
  },
});

/** Raw OSM building:part IDs suppressed via ctx.LMSKIP so bespoke towers never double-extrude ghost cores. */
export const DUKUH_ATAS_SKIP_PART_IDS = Object.freeze([
  'w369448294', // Wisma 46 outer granite wing part
  'w849992573', // Wisma 46 turquoise glass core part
  'w880335130', // Wisma 46 fountain-pen nib spire part
  'w849992574', // Grha BNI west podium part
  'w849992576', // Grha BNI east chevron tower part
  'w1068757724', // Wisma KEIAI upper shaft part
]);

/**
 * Verified 3-span centerline spine for JPM Dukuh Atas (Serambi Temu, w1330926130).
 * Deck elevation yDeck = 6.40 m cleanly clears Jl. Galunggung carriageways (5.8+ m clearance)
 * and Kanal Banjir Barat river channel; piers sit strictly outside asphalt and river water.
 */
export const JPM_DUKUH_ATAS_SPINE = Object.freeze({
  yDeck: 6.40,
  yRoof: 10.55,
  /* South commercial gallery running along east edge of Landmark / west bank of Waduk Setiabudi Barat */
  southGallery: Object.freeze({ a: [-276.0, 2323.5], b: [-258.5, 2241.0], w: 11.4, kind: 'gallery' }),
  /* Iconic angled sculpted silver-white V-pier portal soaring OVER Jl. Galunggung */
  galunggungSpan: Object.freeze({ a: [-258.5, 2241.0], b: [-226.5, 2196.0], w: 10.8, kind: 'portal' }),
  /* Open-air covered steel-truss skybridge soaring OVER Kanal Banjir Barat (Ciliwung) */
  canalSpan: Object.freeze({ a: [-226.5, 2196.0], b: [-216.0, 2152.0], w: 7.4, kind: 'truss' }),
  /* North landing canopy & stairs docking into Stasiun KRL Sudirman & Jl. Kendal */
  northLanding: Object.freeze({ a: [-216.0, 2152.0], b: [-212.0, 2124.5], w: 10.2, kind: 'landing' }),
  westStairArm: Object.freeze({ a: [-215.5, 2139.0], b: [-240.0, 2138.0], w: 6.2, kind: 'landing' }),
});

/** Verified Jalan Weleri centerline (w28680318 + w752884721) used to clip overlapping north edges cleanly. */
export const WELERI_ROAD_LINE = Object.freeze([
  [-407.5, 1923.0],
  [-320.0, 1943.0],
  [-269.0, 1954.5],
]);

/** Verified environmental sites surrounding Dukuh Atas, Waduk Setiabudi, and Kota BNI. */
export const DUKUH_ATAS_ENV_PLAN = Object.freeze({
  /* Patung Jenderal Sudirman saluting bronze monument on Sudirman traffic island (VERIFIED SV May 2025) */
  patungSudirman: Object.freeze({ x: -584.5, z: 2321.5, yaw: 0.24, status: 'VERIFIED (SV May 2025 + SAT)' }),
  /* Pompa Setiabudi Barat Gedung Lama protruding on north bank of Waduk Setiabudi Barat (VERIFIED SAT z18.0) */
  pompaSetiabudi: Object.freeze({ cx: -119.5, cz: 2253.5, yaw: 0.21, w: 38.0, d: 18.0, status: 'VERIFIED (SAT z18.0)' }),
  /* 4-row blue-grey Solar Panel Photovoltaic Array SW of LRT Dukuh Atas / NW of SkyGarden (VERIFIED SAT z18.0!) */
  solarArray: Object.freeze({ cx: -238.0, cz: 2406.0, yaw: 0.21, rows: 4, cols: 5, status: 'VERIFIED (SAT z18.0)' }),
  /* Setiabudi SkyGarden central resort courtyard (pool + east tennis court, VERIFIED SAT z18.0) */
  skyGardenResort: Object.freeze({
    poolCx: -148.0, poolCz: 2536.0, poolYaw: 0.14,
    tennisCx: -110.0, tennisCz: 2534.0, tennisYaw: 0.14,
    status: 'VERIFIED (SAT z18.0)',
  }),
  /* Kota BNI organized tree-lined surface parking court west of Wisma 46 (w367528478, VERIFIED Wisma46 photo) */
  kotaBniParking: Object.freeze({ cx: -822.0, cz: 2147.0, yaw: -0.22, w: 96.0, d: 52.0, status: 'VERIFIED (photo + SAT)' }),
  /* Dukuh Atas Skatepark (w743185467) & Jakarta Creative Zone Riverview (w1230682340) */
  skatepark: Object.freeze({ cx: -518.5, cz: 2236.0, yaw: -1.42, status: 'VERIFIED (OSM + SAT)' }),
  /* Verified dense urban tree grove points inside Unused Landbank (w514363560) framing the marsh pond w315587880 */
  landbankGrove: Object.freeze([
    /* West border along Jl. Sudirman & south of Wisma Indocement */
    [-535, 2436, 'angsana', 1.15], [-526, 2458, 'trembesi', 1.05], [-540, 2480, 'ketapang_tier', 1.10],
    [-530, 2505, 'angsana', 1.20], [-545, 2532, 'trembesi', 1.10], [-538, 2560, 'ketapang_tier', 1.15],
    [-512, 2448, 'glodokan', 1.05], [-498, 2472, 'angsana', 1.12], [-506, 2500, 'semak_tropis', 1.25],
    [-492, 2530, 'trembesi', 1.15], [-508, 2566, 'angsana', 1.10], [-476, 2582, 'ketapang_tier', 1.15],
    [-472, 2452, 'ketapang_tier', 1.05], [-462, 2488, 'angsana', 1.15], [-468, 2524, 'trembesi', 1.08],
    [-456, 2556, 'angsana', 1.12], [-432, 2586, 'trembesi', 1.15], [-418, 2540, 'ketapang_tier', 1.10],
    [-402, 2568, 'angsana', 1.15], [-382, 2592, 'trembesi', 1.10], [-392, 2526, 'semak_tropis', 1.20],
    /* East & south marsh bank between w315587880 and Setiabudi SkyGarden / Solar Array */
    [-325, 2498, 'angsana', 1.12], [-312, 2472, 'ketapang_tier', 1.10], [-292, 2445, 'trembesi', 1.08],
    [-282, 2412, 'angsana', 1.15], [-286, 2376, 'ketapang_tier', 1.05], [-264, 2426, 'semak_tropis', 1.20],
    [-254, 2394, 'angsana', 1.05], [-166, 2444, 'ketapang_tier', 1.05], [-142, 2442, 'angsana', 1.10],
    [-112, 2436, 'trembesi', 1.05], [-84, 2432, 'angsana', 1.08], [-64, 2424, 'ketapang_tier', 1.05],
    /* South Landmark / north marsh border + thickened central grove */
    [-392, 2314, 'ketapang_tier', 0.95], [-362, 2320, 'angsana', 0.98], [-328, 2326, 'ketapang_tier', 0.95],
    [-442, 2468, 'angsana', 1.18], [-428, 2496, 'trembesi', 1.12], [-412, 2472, 'ketapang_tier', 1.10],
    [-480, 2548, 'trembesi', 1.14], [-448, 2536, 'angsana', 1.16], [-362, 2564, 'angsana', 1.15],
    [-346, 2528, 'ketapang_tier', 1.12], [-334, 2456, 'angsana', 1.10], [-308, 2418, 'ketapang_tier', 1.08],
  ]),
  /* Lush riverside angsana/ketapang canopies strictly >= 17 m clear of Kanal Banjir Barat water channel! */
  canalTrees: Object.freeze([
    [-465, 2142, 'angsana', 1.02], [-432, 2150, 'ketapang_tier', 0.98], [-398, 2158, 'angsana', 1.04],
    [-365, 2166, 'ketapang_tier', 1.00], [-330, 2174, 'angsana', 1.02], [-295, 2182, 'ketapang_tier', 0.98],
    [-182, 2224, 'angsana', 1.04], [-152, 2231, 'ketapang_tier', 1.00], [-120, 2238, 'angsana', 1.02],
    [-82, 2246, 'ketapang_tier', 0.98],
    /* North canal bank (strictly north of river channel & south of Stasiun KRL Sudirman) */
    [-428, 2102, 'ketapang_tier', 0.90], [-385, 2112, 'angsana', 0.94], [-342, 2122, 'ketapang_tier', 0.92],
    [-296, 2132, 'angsana', 0.94], [-178, 2158, 'angsana', 0.96], [-138, 2167, 'ketapang_tier', 0.92],
    /* Royal palms framing Patung Jenderal Sudirman & Wisma 46 plaza */
    [-594, 2314, 'palem', 1.05], [-592, 2329, 'palem', 1.02], [-577, 2313, 'palem', 1.04], [-576, 2331, 'palem', 1.00],
    [-732, 2228, 'palem', 1.05], [-742, 2248, 'palem', 1.00], [-762, 2258, 'ketapang_tier', 0.95],
    [-702, 2234, 'palem', 1.02], [-680, 2232, 'palem', 1.00],
  ]),
});

/** Sterile rectangles cleared of procedural Stage-0 trees so JPM, Solar Array, Helipad, Plazas & Logo sightlines stay 100% crisp. */
export const DUKUH_ATAS_NO_TREE_RECTS = Object.freeze([
  [-286, -194, 2120, 2332], // JPM Dukuh Atas corridor + north landing
  [-496, -412, 2280, 2316], // Halte Galunggung shelter & busway bay
  [-276, -198, 2376, 2438], // Solar panel farm SW of LRT Dukuh Atas
  [-142, -94, 2238, 2268],  // Pompa Setiabudi Barat pump house
  [-444, -390, 1966, 2068], // Transport Hub plaza & 3D TRANSPORT HUB sign sightline
  [-865, -730, 2154, 2262], // Wisma 46 plaza & drop-off
  [-736, -666, 2148, 2230], // Grha BNI plaza & 46 BNI sightline
  [-596, -572, 2308, 2338], // Patung Jenderal Sudirman island (uses curated royal palms)
  [-795, -650, 2302, 2418], // Two Sudirman active construction site
  [-184, -102, 2504, 2564], // Setiabudi SkyGarden central resort pool & tennis court
  [-568, -526, 2158, 2295], // Sudirman Dukuh Atas South Koridor 1 red busway median (zero median trees!)
]);
