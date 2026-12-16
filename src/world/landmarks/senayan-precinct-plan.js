/**
 * Pure-data spatial plan, Stage-0 tree suppression rects, night LMAP streetlight pools,
 * and OSM-aisle parking lot zones for the Full Senayan Precinct
 * (Plaza Senayan, Arcadia, Apartments A-D, Fairmont East, Jl. Jakarta, Jl. Tinju,
 *  Jl. New Delhi, Jl. Pintu Satu Senayan, Masjid Al-Bina, ARTOTEL, PPK GBK, STC/Panin,
 *  Hotel Mulia & Senayan Park).
 *
 * Zero Three.js or DOM imports so `trees-wind-bakes.js` (Stage-0) and tests stay fast and pure.
 */

/**
 * Stage-0 tree exclusion rectangles `[x0, x1, z0, z1]` suppressing random Stage-0
 * confetti/wide trees across Senayan's curated road corridors, surface parking lots,
 * Arcadia courtyard, Masjid Al-Bina plaza, ARTOTEL forecourt, and PPK GBK frontage.
 * (Preserves GBK core park canopy & Senayan Golf fairways!)
 */
export const SENAYAN_PRECINCT_NO_TREE_RECTS = Object.freeze([
  // 1) Plaza Senayan East parking apron, Arcadia driveway & Jl. Tinju corridor
  [-3006, -2840, 4495, 4762],
  // 2) Plaza Senayan North/Fairmont South arrival plaza & Apartments A-D internal loop
  [-3218, -2910, 4310, 4512],
  // 3) Gedung Serbaguna / Kantin GBK surface parking & Jl. Manila / Jl. New Delhi
  [-2945, -2640, 4330, 4565],
  // 4) Tight ARTOTEL / fX Sudirman forecourt apron ONLY (preserves Taman Kota GBK, Taman Al-Bina & w403720887 forest trees!)
  [-2752, -2608, 4345, 4488],
  // 5) STC Senayan / Panin Bank Center / Sentral Senayan III shared parking & junction
  [-3225, -2995, 4765, 4948],
  // 6) Senayan Residence resort courtyard, Masjid Al-Insan & Jl. Patal Senayan frontage
  [-3755, -3605, 4195, 4390],
  // 7) SMA Negeri 82 courtyard, Masjid At-Taqwa forecourt & SPBU 34.102.06 / Beautika apron
  [-3455, -3295, 4990, 5125],
  [-3140, -3025, 5205, 5315],
  [-2785, -2690, 5175, 5265],
  // 8) Hutan Kota by Plataran conservatory & reflecting pool clearing (`w754513774`) + SPARK East surface lot (`w839639781`)
  [-2358, -2228, 4225, 4345],
  [-2424, -2342, 3042, 3172],
]);

/**
 * Exact OSM centerline waypoints for Jl. Pintu Satu Senayan (`w652158384`, `w652304278`, `w652355153`).
 */
export const PINTU_SATU_SPINE = Object.freeze([
  [-3224.0, 4108.0],
  [-3110.0, 4152.0],
  [-2990.0, 4200.0],
  [-2870.0, 4247.0],
  [-2750.0, 4296.0],
  [-2696.0, 4336.0],
  [-2644.0, 4402.0],
  [-2598.0, 4460.0],
  [-2556.0, 4514.0],
]);

/**
 * Iconic white steel "CITIUS ALTIUS FORTIUS" gateway arch spanning Jl. Pintu Satu Senayan
 * cleanly on the straight dual-carriageway segment beside FX Sudirman (`w652355153`/`w652356645`, `SV-SEN-09`!).
 */
export const CITIUS_GATEWAY_ARCH = Object.freeze({
  cx: -2608.5,
  cz: 4448.5,
  // Exact OSM tangent of w652355153 (`[-2632,4408.5] -> [-2594,4457]`): atan2(48.5, 38.0) = 0.9062 rad
  roadYaw: 0.9062,
  span: 21.4,
  clearH: 7.4,
});

/**
 * Jl. New Delhi & Jl. Jakarta / Jl. Tinju internal lighting & streetscape corridors
 * (eliminating the pitch-black night void east & north of Plaza Senayan!).
 */
export const SENAYAN_INTERNAL_CORRIDORS = Object.freeze({
  psEastDriveway: Object.freeze([
    [-2986.0, 4506.0], [-2982.0, 4560.0], [-2976.0, 4615.0],
    [-2972.0, 4675.0], [-2972.0, 4735.0], [-2996.0, 4778.0],
  ]),
  jlTinju: Object.freeze([
    [-3010.0, 4375.0], [-2962.0, 4428.0], [-2914.0, 4484.0],
    [-2864.0, 4542.0], [-2826.0, 4588.0],
  ]),
  jlNewDelhi: Object.freeze([
    [-2644.0, 4418.0], [-2714.0, 4468.0], [-2785.0, 4520.0],
    [-2856.0, 4574.0], [-2925.0, 4628.0], [-2975.0, 4745.0],
  ]),
  jlJakarta: Object.freeze([
    [-3076.0, 4296.0], [-3042.0, 4246.0], [-3016.0, 4204.0],
  ]),
  psNorthLoop: Object.freeze([
    [-3212.0, 4458.0], [-3165.0, 4462.0], [-3112.0, 4465.0],
    [-3062.0, 4478.0], [-3012.0, 4496.0],
  ]),
  psSouthLoop: Object.freeze([
    [-3218.0, 4832.0], [-3160.0, 4836.0], [-3102.0, 4832.0],
    [-3048.0, 4808.0], [-3002.0, 4782.0],
  ]),
});

/**
 * Exact OSM-measured bounding zones `[x0, x1, z0, z1]` for Senayan's three huge
 * striped surface parking lots — populated directly along every real OSM `parking_aisle`
 * segment so parked cars, white bay lines, shade trees & lamps follow real geometry!
 */
export const SENAYAN_PARKING_LOT_ZONES = Object.freeze([
  { id: 'ps_east_lot',    x0: -2989.5, x1: -2916.0, z0: 4588.0, z1: 4748.0, aisleOffset: 2.95, spacing: 3.15, occupancy: 0.72 },
  { id: 'serbaguna_lot',  x0: -2935.0, x1: -2752.0, z0: 4332.0, z1: 4505.0, aisleOffset: 2.95, spacing: 3.25, occupancy: 0.68 },
  { id: 'stc_panin_lot', structuredOnly: true, x0: -3142.0, x1: -3016.0, z0: 4836.0, z1: 4936.0, aisleOffset: 2.95, spacing: 3.20, occupancy: 0.70 },
  { id: 'mulia_west_lot', x0: -3435.0, x1: -3325.0, z0: 3530.0, z1: 3628.0, aisleOffset: 2.95, spacing: 3.25, occupancy: 0.66 },
  { id: 'spark_east_lot', x0: -2468.0, x1: -2338.0, z0: 2980.0, z1: 3178.0, aisleOffset: 2.95, spacing: 3.25, occupancy: 0.62, structuredOnly: true },
]);

/**
 * Exact 16-vertex OSM polygon of SPARK East Surface Parking Lot (`w839639781`, `t: pa`)
 * so every stall, stripe, island & lamp stays 100% inside the real diagonal trapezoid lot
 * and strictly off Jl. Jenderal Gatot Subroto & TransJakarta Busway!
 */
export const SPARK_EAST_LOT_POLY = Object.freeze([
  [-2404.0, 3029.0], [-2379.5, 3060.5], [-2345.0, 3121.5], [-2337.5, 3138.5],
  [-2336.5, 3159.5], [-2350.0, 3171.0], [-2378.0, 3176.0], [-2396.5, 3180.5],
  [-2405.0, 3151.0], [-2423.0, 3082.5], [-2463.0, 3055.5], [-2465.0, 3051.0],
  [-2469.0, 3034.5], [-2468.0, 3017.0], [-2458.5, 2995.0], [-2446.0, 2979.0],
]);

/**
 * Legacy structured surface parking anchor metadata (kept for test coverage & tree islands).
 */
export const SENAYAN_SURFACE_PARKING_LOTS = Object.freeze([
  { id: 'ps_east_lot_n',     cx: -2966.0, cz: 4618.0, yaw: 0.10,  cols: 3, rows: 9,  dx: 6.4, dz: 3.1 },
  { id: 'ps_east_lot_s',     cx: -2962.0, cz: 4694.0, yaw: 0.08,  cols: 3, rows: 10, dx: 6.4, dz: 3.1 },
  { id: 'gbk_serbaguna_lot', cx: -2884.0, cz: 4388.0, yaw: -0.62, cols: 4, rows: 8,  dx: 6.4, dz: 3.1 },
  { id: 'stc_panin_lot',     cx: -3084.0, cz: 4882.0, yaw: 0.28,  cols: 3, rows: 8,  dx: 6.4, dz: 3.1 },
]);

/**
 * Baked `LMAP` warm ground night streetlight pools `[lx, lz, radius]` pushed into `LAMPS`
 * in `trees-wind-bakes.js` BEFORE the typed-array `LMAP` bake (zero extra draw calls, zero shader keys!).
 * Eliminates the pitch-black night void across East Plaza Senayan, Arcadia, Apartments A-D,
 * Jl. Tinju, Jl. New Delhi, Jl. Jakarta, Gedung Serbaguna, Masjid Al-Bina, ARTOTEL, Fairmont East & STC/Panin!
 */
export const SENAYAN_PRECINCT_NIGHT_LAMPS = Object.freeze([
  // 1) Plaza Senayan East Driveway & Conblock Parking Lot (`x:-2990..-2915, z:4545..4765`)
  [-2986, 4535, 26], [-2982, 4575, 28], [-2976, 4615, 28], [-2972, 4655, 28], [-2972, 4695, 28], [-2978, 4740, 28],
  [-2950, 4595, 26], [-2945, 4635, 28], [-2942, 4675, 28], [-2940, 4718, 28], [-2922, 4620, 26], [-2920, 4668, 26], [-2920, 4715, 26],
  // 2) Plaza Senayan Arcadia Dining Courtyard, Colonnades & Fountain (`w119773145`)
  [-2948, 4548, 30], [-2926, 4528, 28], [-2894, 4546, 32], [-2902, 4578, 28], [-2872, 4562, 26], [-2866, 4526, 26],
  // 3) Plaza Senayan Apartments Towers A-D Internal Loop, Drop-offs & Resort Pool Courtyard
  [-3012, 4445, 34], [-2996, 4494, 28], [-3028, 4488, 26], [-3048, 4464, 26], [-2966, 4496, 26], [-2950, 4468, 26],
  [-2988, 4405, 28], [-3028, 4412, 26], [-3052, 4390, 26], [-3022, 4364, 26],
  // 4) Plaza Senayan North Arrival Loop (Sentral I/II <-> Fairmont) & South Loop (Sentral III <-> STC/Panin)
  [-3205, 4462, 28], [-3155, 4464, 28], [-3102, 4468, 28], [-3055, 4482, 26],
  [-3205, 4832, 28], [-3155, 4834, 28], [-3100, 4830, 28], [-3042, 4805, 26], [-2996, 4780, 26],
  // 5) STC Senayan / Panin Bank Center Shared Parking Lot (`x:-3142..-3016, z:4836..4936`)
  [-3122, 4865, 28], [-3086, 4880, 30], [-3050, 4895, 28], [-3110, 4912, 26], [-3065, 4922, 26], [-3026, 4868, 26],
  // 6) Jl. Tinju, Gedung Serbaguna Joglo Plaza & Surface Parking Lot (`x:-2935..-2745, z:4332..4485`)
  [-2918, 4478, 26], [-2884, 4458, 28], [-2852, 4424, 34], [-2826, 4450, 26],
  [-2902, 4396, 28], [-2864, 4376, 30], [-2828, 4356, 28], [-2892, 4352, 26],
  [-2778, 4396, 30], [-2754, 4438, 28], [-2806, 4412, 28], [-2785, 4468, 30], [-2832, 4482, 28], [-2752, 4492, 28],
  // 7) Jl. New Delhi (FX Sudirman Rear -> Kemendikbud -> Ratu Plaza -> Arcadia)
  [-2656, 4432, 28], [-2704, 4462, 28], [-2754, 4496, 28], [-2804, 4532, 28], [-2850, 4568, 28], [-2892, 4602, 26],
  [-2825, 4645, 28], [-2778, 4675, 28], [-2735, 4632, 26],
  // 8) Jl. Jakarta, Fairmont Jakarta Arrival, South Garden Plaza & East Parking (`w1066747084`)
  [-3195, 4254, 34], [-3158, 4298, 30], [-3158, 4208, 30], [-3104, 4256, 32], [-3068, 4288, 26], [-3040, 4246, 26], [-3016, 4206, 26],
  [-3192, 4355, 32], [-3152, 4355, 32], [-3112, 4358, 30], [-3175, 4405, 32], [-3118, 4408, 28],
  // 9) Masjid Jami' Al-Bina Plaza, ARTOTEL Forecourt, PPK GBK & CITIUS Arch Gateway
  [-2824, 4184, 34], [-2848, 4210, 28], [-2794, 4195, 26],
  [-2708, 4388, 32], [-2686, 4356, 28], [-2609, 4448, 34], [-2585, 4488, 30],
  [-2980, 4215, 28], [-2925, 4236, 28], [-2866, 4258, 28], [-2792, 4286, 28],
  // 10) Hotel Mulia Senayan Arrival, Pool & Forecourt (`w119919347`, `-3350, 3483`)
  [-3312, 3486, 36], [-3352, 3432, 32], [-3352, 3534, 32], [-3388, 3484, 30],
  // 11) Plaza Senayan West Promenade, Rotunda Porte-Cochere, METRO Canopy & SW Garden Steps (Photos 1-5!)
  [-3196, 4548, 30], [-3196, 4595, 34], [-3198, 4638, 42], [-3196, 4682, 34], [-3196, 4726, 38], [-3194, 4765, 36], [-3165, 4782, 32],
  // 12) Senayan City East Forecourt, Monsieur Spoon, Crystal Lagoon, The Space & South Valet (Photos 6-8!)
  [-3266, 4748, 34], [-3274, 4788, 36], [-3282, 4832, 38], [-3280, 4872, 38], [-3274, 4916, 36],
  [-3340, 4916, 32], [-3398, 4918, 36], [-3348, 4755, 30], [-3426, 4836, 28],
  // 13) FX Sudirman Front Cafe Plaza, Hutan Kota by Plataran (`w754513774`) & GBK Softball Stadium
  [-2565, 4545, 36], [-2596, 4585, 34], [-2536, 4496, 32], [-2525, 4382, 36],
  [-2292, 4291, 44], [-2325, 4260, 38], [-2260, 4285, 36], [-2298, 4322, 36],
  // 14) Bundaran Senayan, Halte Bundaran Senayan, Ratu Plaza Cafe Terrace & Summitmas I/II Plazas
  [-2956, 4908, 38], [-2895, 4815, 36], [-2858, 4780, 34], [-2925, 4855, 32],
  [-2822, 4932, 36], [-2780, 4888, 34], [-2865, 4970, 32], [-3025, 4975, 36],
  // 15) Apartemen Senayan Residence Towers 1-3 Pool Deck, Gate 1, Masjid Raya Al-Insan & Jl. Patal Senayan
  [-3688, 4312, 38], [-3656, 4345, 34], [-3716, 4312, 34], [-3718, 4242, 30], [-3668, 4392, 34],
  [-3636, 4228, 34], [-3612, 4285, 28], [-3615, 4355, 28], [-3602, 4155, 28], [-3590, 4045, 28],
  // 16) South Senayan: SPBU 34.102.06, Beautika Hang Lekir, SMA Negeri 82 & Masjid Jami' At-Taqwa
  [-3346, 5022, 38], [-3390, 5055, 32], [-3430, 5096, 34], [-3305, 5018, 30],
  [-3086, 5255, 36], [-3042, 5235, 30], [-2736, 5220, 36], [-2768, 5205, 28],
  // 17) Indonesia Arena (`w754516403`), JCC Hall A/B & Plenary, SPARK Lakeside Cafes & East Parking
  [-2988, 3418, 48], [-2940, 3465, 36], [-3035, 3465, 36], [-2988, 3365, 36],
  [-2302, 3350, 44], [-2241, 3508, 42], [-2166, 3352, 44], [-2225, 3435, 38],
  [-2385, 3105, 38], [-2535, 3145, 38], [-2598, 3168, 36],
]);
