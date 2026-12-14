# District 8 west and Senopati frontage

Sources checked against **both** packed city atlases (0.5 m), not replacements for a site survey.
The new work retains the existing ASHTA, Langham, 25hours and eastern street network.

## Ownership and interpretation

* Office 8, w513330876: [overhead](https://www.google.com/maps/@-6.228965,106.805944,139m/data=!3m1!1e3), [south approach](https://www.google.com/maps/@-6.2299469,106.8058808,16a,75y,351.1h,115.47t/data=!3m4!1e1!3m2!1sqttl_5ObQ1IFFJP9gYJ3PQ!2e0) (May 2025) and [wider plot](https://www.google.com/maps/@-6.229236,106.806016,191m/data=!3m1!1e3). The long glass faces run roughly north–south. The way includes much more than the shaft. Slotted podium, glass visor, planted curb, directory, garage openings on w1291211063 / w1291211246 and wall to the east. Keep the last court unbranded; the current use and its exact service layout are uncertain. The 161 m height follows the atlas. The [architectural account](https://setiapgedung.id/2022/08/district-8-scbd.html) and aerial guide the curved screen profiles. Pier spacing, screening radii and east planting are inferred.
* Residence 8, w513330874 / w513330875: [operator](https://www.agungsedayu.com/en/cluster/residence-8), satellite and Senopati panorama above. Pool, warm stone piers, twin balcony bays and screened roofs. The occupied deck sits between A/B outside w1034453798, not on Office 8. Balcony repeat count, sunbeds, link sizes, deck elevation and landscaping approximate; no guessed ruko. The separate Infinity/Eternity pool (w513330880 / w513330878) retains the existing D8_Inf_Eter_PoolDeck plan. Its two short bridges infer access from actual modelled wall planes; these are not independently measured doors.
* Revenue Tower, w513330872: [November 2022 view](https://www.google.com/maps/@-6.2271201,106.8072735,17a,75y,220h,96t/data=!3m4!1e1!3m2!1s6AuEcLqNMaF4R8_-wdGXMA!2e0), [QNB](https://www.qnb.co.id/site/default/master/qnb-indonesia/id/atmandbranches). Glazed lobby below the black ribbed visor, raised beds, low oval fountain and directory. w915043563 determines the return loop. Paving and sizes approximate.
* Treasury, w513330873: [aerial](https://www.google.com/maps/@-6.22762,106.807052,139m/data=!3m1!1e3) shows a green central landing pad with services to the sides, not a mast. Treasury and Prosperity (w498714774) retain their eastern canopies. Door and bed positions fit those host axes; the latter's northeast plinth steps back at w915043419 without editing the road. Do not infer four matching rooftop names.

## Geometry checks

Run `node --test tests/district8-west.test.mjs`. Registration uses inert canvas/image shims for unrelated logos, then the real landmark callbacks and Three.js raycasts. Checks cover finite vertices, foreign-footprint vertex samples, ground-level vertex clearance against the filleted road index, garage paths, native planting, pool ownership and walkable access across both pairs of decks. Counts are source geometry before city batching, not GPU timings. No claim of centimetre accuracy or of verified parking stall counts.

## West section comparison (Senopati / SCBD)

The user-supplied Google Maps satellite view shows the two offset residential
crowns north and east of the Office 8 shaft. Compare roof shapes, **not**
the screen positions of roof centroids against footprints: tall buildings
lean in that imagery. The western service lane w1465488056 leads to Office
8; w1034453798 loops between the terraced pool podium and the residential
tower. Neither is the mall drive or Pacific Century Place.

* [Architect's photo via CTBUH](https://images.skyscrapercenter.com/building/residence8_exterior_%28c%29airmasasri.jpg)
  and the architectural account above distinguish the rising, open paired
  screens of Residence from the longitudinal S of Office. Roof service
  screens, heights of the dip and number of blades approximate.
* [Operator](https://www.agungsedayu.com/en/cluster/residence-8),
  [built pool](https://s-light.tiket.photos/t/01E25EBZS3W0FY9GTG6C42E1SE/t_htl-dskt/tix-hotel/images-web/2021/08/16/7c55890c-cbea-4c3c-bb7c-8393e2dd6d1b-1629046880947-10967efaa12b60a0b227883e6b8530cc.jpg),
  [pool-level photo](https://coldwell-banker.sgp1.digitaloceanspaces.com/apartments/1080-10-1725343032.png).
  The built photos guide the cut-in planters, covered daybeds, curved row
  of chairs facing the water, timber and screen return over the shallow
  end. The rendered marketing tents are not the built canopy. The precise
  deck dimensions, seat counts, orientation relative to the office and
  circulation between tower doors are fitted, not surveyed.
* [Office 8 drop-off](https://res.cloudinary.com/jll-global-ods/image/upload/v1667929935/prd/Focus/Property/bw1yvllworupabcdc5cn.jpg)
  with [developer view](https://www.agungsedayu.com/files/pik-agung-sedayu/clusters/dropoff-r8.jpg):
  double-height glazing, dark piers, projecting metal soffit, clear end
  band, tie rods. The assigned western frontage is inferred from the street
  sightline. The lighter curved residential canopy follows the arc visible
  below the pool in the overhead photograph. Its span, frame, lettering,
  island and exact planting are approximations around the mapped bend.
  The boot and deferred landscape passes reserve the podium, arrival
  and central island only, without moving street seeds.
