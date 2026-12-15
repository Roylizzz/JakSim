# Sarinah / Jl. M.H. Thamrin • 2026 reference pass

This is a reconstruction for the diorama, not an as-built drawing. Public reference photos were used for observation only. No photos, advertisements or third-party textures are included.

## Sourced elements

- [Pola Gondola project data](https://www.polagondola.com/projects/pola/sarinah): 74 m / 15 floors. Use this height for the tower and inspection data; the terrace is not the office roof. The tower and podium have separate owners. The old model drew the tower to about 53 m and a later override set the building record to 16 m.
- [Pelita Maju facade contractor](https://www.pelitamajums.com/sarinah): light tower piers, recessed glazing, slit windows in lower bands, metallic patterned screening on the podium, recessed galleries and return screen at the corner. The red screen is an original colour study, not a fixed advertisement.
- [Sarinah operator, public-space gallery](https://www.sarinah.co.id/casual-leasing): Anjungan faces Thamrin, the planted public apron and bike area wrap around the intersection. The Lily Pond event space reads as a curved stepped stone court, not a permanent open pond. Use the distinct levels of Beranda and the open terraces rather than laying out all furniture on one roof.
- [Skydeck photo sequence, 6 September 2024](https://travel.detik.com/fototravel/d-7556034/potret-skydeck-sarinah-spot-baru-dengan-panorama-pencakar-langit-jakarta): level 3 open deck, contrasting paving bands, potted trees, terraces and small light posts. This documents the structural design, not the programme on any particular day in 2026.
- [DKI, 2 March 2026](https://m.beritajakarta.id/siaran-pers/provinsi/read/6515-SP-HMS-03-2026), [opening photo](https://multimedia.beritajakarta.id/photo/potret-jakarta/2026/03/W6qx9evX5OnG36wpAsOdJgSwOGu18yfR.jpg) and [6 March street photos](https://news.detik.com/foto-news/d-8387657/jpo-sarinah-tampil-dengan-wajah-baru-kini-lebih-modern-dan-nyaman): 19.54 m Bawaslu span and 20.24 m Sarinah span, 2.1 m clear, pale trusses, gold trim, glazed lift towers, stairways and widened pedestrian landings. Keep the signalised ground crossing and link the sidewalks to the bridge via stairs. Do not imply a direct bridge into the shopping centre or bake temporary event signage into the building.

## Map fit and limits

Coordinates use the JakSim legacy and canonical extracts (© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL): podium w97550317, tower w1514023978, north approach w1514023983, median ramp w816222063, Halte M.H. Thamrin w1226072558 and JPO w1514023979. In the canonical extract the generic 7.4 m / two-lane profile on each one-way busway consumed part of the median and carriageway. Match the legacy 3.6 m single lane only on w453631218, w721544619, w1160529014 and w1252888134 when all conflicting tags still match. This correction follows those ways past the immediate stop; it does not move centre lines or change all BRT corridors.

The L3 datum of 16.5 m, other local grades, west balcony and roof equipment layout, screen contents, exact paving, lamp, lift seats, furniture and planting positions are inferred from the reference views and local mesh clearances. They are not surveyed. No 2026 event sponsor or unverified tenant is assigned.

## Checks

Run node --test tests/sarinah-2026.test.mjs. The geometry tests sample both map variants, support under planting, roof/terrace elevations, tactile-path obstruction, clear distance of access features from drivable surfaces and alignment to the platform. Full-city comparison camera: x=-487, z=420, zoom=12.2, yaw=-2.36, 08:00. Additional deck camera: x=-416, z=435, zoom=10.1, yaw=-2.09, 16:54. Chrome tested with cohorts=0 and cold=0.
