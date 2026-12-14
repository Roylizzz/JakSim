/* Google Maps place pins that fall inside an OSM footprint, for buildings whose Overture name
   disagrees with every pin on it. Scraped headless from Google Maps search results on 2026-12-11
   (Senopati, Gunawarman, Suryo, Purnawarman, Tulodong, Wolter Monginsidi frontages); places marked
   permanently or temporarily closed were dropped. First name is the street label, the rest are co-tenants.
   Confidence: pin-in-polygon, so a pin dropped on the wrong roof binds the wrong tenant. */
// Retain the original observations for comparison with the authored plans,
// not as fallback labels for lots already owned by Gunawarman builders.
export const GUNAWARMAN_PIN_EVIDENCE = Object.freeze({
  w124075529: ['Toby’s Estate Gunawarman'],
  w124080273: ['FLOR'], // overture: Jakarta Aesthetic Clinic
  w393320622: ['Chief Barbershop & Coffee - Ciragil'], // overture: CHIEF Coffee Jakarta
  w427926265: ['Technogym Jakarta', 'Prasetia Fit'], // overture: Prodia Gunawarman
  w528332228: ['That’s Life Coffee'],
  w528332261: ['Grainsly Ground - Gunawarman'], // overture: Bluezone Center
  w528332263: ['SUCRE BY SHEILA'], // overture: SEL Gunawarman
  w528332319: ['VITABON Official Store', 'Saint Anna Bakery Gunawarman', 'RELX PODS Authentic Gunawarman'],
  w528332471: ['FOOGU Bar'], // overture: Yoise ramen
  w528351499: ['% Arabica Jakarta Roastery'],
  w528351514: ['20/20 House of Tequila', 'About All Day', 'Izzy Social Club'], // overture: Obagi Dermatology Medical Clinics
  w528351519: ['ROSÉ Gunawarman', 'Kalyan Maison Gunawarman'], // overture: Kilo Kitchen
  w528351538: ['DND Bar', 'Publish Gunawarman'], // overture: Sofia At The Gunawarman
  w528351539: ['ZUI Bar & Resto', 'Growell Grocer (Senopati)', 'Lively Chips'], // overture: Winestop Gunawarman
  w528351610: ['Gunawarman 15'],
  w528351628: ['The Ice Bath Club - Gunawarman'],
});

// These pins now inform Senopati's authored frontages, not fallback identities.
export const BALITUNG_PIN_EVIDENCE = Object.freeze({
  w124080198: ['Momo Paradise Senopati', 'Senoparty'], // Momo pin sits 0.1 m off the roof edge
  w124080210: ['Nanjya Monjya Senopati'], // overture: Garland Florist Jakarta
  w124080213: ['Dandelion Senopati Flagship Store', 'GARUDA KENCANA BATIK SENOPATI'], // overture: Forte Pilates
  w124080249: ['Roger’s Salon Senopati'],
  w529341141: ['ZODIAC'], // overture: Wilshire Restaurant
  w529341142: ['DEMIE Bakmie 69, Senopati', 'Blow Jams Lovebar'], // overture: Zodiac Jakarta
  w538876290: ['SALIRA'], // overture: Dance by Chatalia
});

export const PLACE_PINS = Object.freeze({
  w123696101: ['Gamalama Resto & Cafe Jakarta'],
  w124080228: ['Nasi Ayam ORI, SCBD', 'Pisang Madu PASTI - SCBD'], // overture: Buzz Coffee SCBD
  // No. 25 is Giora × Tohang, not the No. 5 Sukabos pin (see senopati-north-shops.md).
  w124172348: ['Graha Cevril', 'JULIANI'], // overture: Car Spa
  w157347071: ['Pegadaian'], // overture: Yayasan Al Hidayah
  w157349957: ['Blooming Elise Flowers'], // overture: Vinir Indonesia
  w318794658: ['KAI JIN - Kaisen Sakaba (SENOPATI)', 'Genbu - Premium Katsu & Bar Senopati'], // overture: Pratamahomecare2021
  w318794659: ['Bottom Parlour', 'The Concept', 'Nelum Dining', 'Yakiniku Great Jakarta'], // overture: Reload Gym Senopati
  w318796443: ['Subur Wolter Monginsidi'], // overture: Mandala
  w318796444: ['GEELY GLOBAL GROUP SENOPATI'], // overture: Tata Pajak Indonesia
  w319075111: ['Pesta Kebun - Senopati'], // overture: thegardenosteria_id
  w383292876: ['Gontran Cherrier Senopati'],
  w498514688: ['Haiyam - SCBD', 'Safe Kitchen, SCBD'], // overture: Warung Selamat Makan
  w498736842: ['Roger’s Salon Wolter'],
  w498736904: ['Starbucks Wolter Monginsidi'],
  w498736938: ['Bek & Brew - Senopati'],
  w498736955: ['MISUMI Lash & Beauty'], // overture: Mademoiselle Aesthetic and Slimming Clinic
  w528332246: ['Jago Coffee 068- Nurul'],
  w528332461: ['Ramen For The Soul - Wolter Monginsidi'], // overture: Holy Smokes Slow Smoked BBQ
  w528332467: ['MedikPro Senopati - Aesthetics & Slimming Center'], // overture: Kambing Bakar Cairo
  w528338819: ['Sate Purnawarman'],
  w528351593: ['Cove Moonstone - Kost SCBD'],
  w528624443: ['SNAPY digital printing & fotocopy jakarta selatan - wolter monginsidi'], // overture: FamilyMart Wolter Monginsidi
  w528624444: ['Dealer Chery Q'], // overture: Dentist & Dentists
  w528624448: ['DuaRoda Showroom (Senopati)'], // overture: Klinik Cikajang
  w528624461: ['Begor Pondok Suryo'],
  w528667339: ['Warunge Pakde AL'],
  w528667420: ['ZHU ZHU Coffee'], // overture: Zi.Care Indonesia
  w528667433: ['Greenly - Senopati'],
  w529313428: ['Pison Coffee Jakarta'], // overture: Pison Jakarta
  w529313443: ['Mirror Mirror'], // overture: Exquise Patisserie - Gunawarman
  w529313464: ['SMARA Kitchen and Coffee'], // overture: Vitruvian
  w529313486: ['Dlook Beautybar Kertanegara'], // overture: Foreverskin Clinic
  w529313487: ['Milou Farm House'],
  w529313494: ['ROAST BY COOK’S'],
  w529313560: ['A-ONE Beauty Clinic Gunawarman 45 Jakarta'],
  w529321002: ['Sushi Hiro Senopati'], // overture: Klinik Tiara
  w529321003: ['Yen Signature'],
  w529321004: ['Bond jakarta'], // overture: 3 Wise Monkeys
  w529321006: ['MINQ Jakarta'], // overture: Abuba Steak
  w529321019: ['Senyata Senopati', 'Saji Senopati', 'Nikuma Hambagu Room'],
  w529321021: ['Maison Haim'], // overture: Salt & Sizzle
  w529321027: ['Roti Romi Roti Mimpi Indah'], // overture: Tamarind & Lime
  w529321077: ['Carina Beauty Sanctuary'], // overture: Txoko Jakarta
  w529321078: ['Hause Rooftop Senopati'],
  w529321079: ['KALA Jakarta'], // overture: Padepokan Thaha
  w529326934: ['Hållning Ergonomics Experience Store'], // overture: Smile Art Dental Aesthetic
  w529327184: ['Lufre Dining & Lounge', 'Lahbakoe Cigar Shop Senopati', 'Kiwami'], // overture: RS Pertamina
  w529329167: ['Noble One Senopati', 'Fritz Hansen Place', 'Nusantara Wedding', 'PT. Prime Capital'], // overture: 180 SPM
  w529329174: ['KAPYC COFFEE AND ROASTERY', 'Nukaka Studio'],
  w529341139: ['PRIVE at Ambiente'],
  w529341206: ['MR. JAMES', '007 - Cocktail & Whisky Bar'], // overture: Cacaote
  w529341211: ['Giorgetti Jakarta by Prodotti'], // overture: The Replay Senopati
  w529341219: ['Valhalla Jakarta'],
  w529341233: ['Exquise Patisserie - MPU Sendok Senopati', 'Coffee Orijin - Mpu Sendok Senopati', 'Stoica Essentials - MPU Sendok Senopati'], // overture: Green 20 Salon
  w529341238: ['Obongzip'],
  w529345266: ['180 SPM', 'Specialized'], // overture: gelatosenopati
  w529347655: ['Green 20 Salon'], // overture: Meja Nyonya
  w529347720: ['Limau, Senopati - Ranting 55', 'Chocban Jakarta Senopati'], // overture: Masjid Nurul Hidayah
  w529358469: ['Barcadia'],
  w529358502: ['Restoran Korea Yewon'],
  w529358507: ['Ombé Kofie Senopati'],
  w529358508: ['Warung Senopati Ikan Goreng & Ikan Bakar'],
  w529358512: ['Roca Jakarta Gallery'], // overture: Roca Experience Center Indonesia
  w529341228: ['Steak 21 Senopati'], // pin drops on the forecourt; labelled satellite puts the restaurant on this roof. overture: Publico Bistro and Bar
  // Off-edge Dough Lab pin superseded by the operator’s Pantja No. 37 address.
  w529341213: ['Yayasan Dharmabakti Indonesia'], // Jl. Senopati 76, pin 1.7 m off the edge
  // Mega Kuningan (headless Google Maps search, 2026-12-11); lots inside the satrio-malls ZONES are left to that module.
  w104760637: ['Plaza Inare'], // overture: JW Marriott Hotel Jakarta
  w122221774: ['Yayasan Tarbiyatut Taqwa'],
  w157344718: ['Madrasah Ibtidaiyah At-Taufieq'], // overture: SD Attaufiq
  w157344723: ['Sekolah Menengah Pertama Islam At-Taufieq'], // overture: SMP Attaufiq
  w229061986: ['Covare Cafe & Workspace ID Food Kuningan'], // overture: Phapros
  w483391818: ['Nayka Souvenir'],
  w483409324: ['Cacamarica', 'FamilyMart Menara Prima', 'SOS Medika Klinik Kuningan', 'Caca Garden'], // overture: Consular Office of The United Arab Emirates
  w483409338: ['Rumah Makan Padang Uda Uni'], // overture: Sun Life Indonesia
  w483573561: ['JAK Money Changer Mega Kuningan', 'Cazbar', 'Posybee'], // overture: Embassy of Thailand
  w483587178: ['Warmindo RNI (Titik kumpul Wajib Ngopi)'],
  w484475282: ['巴黎人 Ba Li Ren Restoran'], // overture: Helen's Live Bar
  w484481832: ['Kafein Mega Kuningan', 'Ayam Rempah Mega Kuningan', 'AYAM penyet sambel ijo gcc "green chili chiken" MEGA KUNINGA'],
  w484502561: ['Toko Mandiri'],
  w484502570: ['RA & TPA Arrahmah'],
  w657098276: ['Lawson Menara BTPN', 'PT Bank Jago Tbk'], // overture: Doktor SDM universitas Trisakti
  w1066283724: ['Friends With Bru'],
  w1287532456: ['Enjyu Nojo Mega Kuningan (NO PORK NO LARD)'], // overture: Grab N Go
  w1467112004: ['Hotel D’ Prima', 'Teratai Restaurant'], // overture: GP Mega Kuningan Hotel
  w1467112006: ['Office PT Miura JKT'], // overture: PT. Garislurus Lintas Semesta - Garislurus Travel
  w1467112012: ['Fat Wang Asian Bistro 旺'],
  w1468704030: ['Consular Office of UAE Embassy Jakarta'], // overture: Embassy of the state of Qatar-Jakarta
  w1515397101: ['Kedutaan Besar Thailand'], // overture: Royal Thai Embassy, Jakarta
});
