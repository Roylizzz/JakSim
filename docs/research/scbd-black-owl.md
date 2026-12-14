# Black Owl SCBD and the Tulodong mosque frontage

**What is known.** Both compact OSM atlases identify w1560949446 as Black Owl
SCBD (bar), w521807781 as Masjid Nurul Islam and w521807780 as Pasar
Tulodong Atas. The western neighbour w498714774 is Prosperity Tower.
[Indonesia Eximbank](https://www.indonesiaeximbank.go.id/about/office-network)
lists its headquarters and Jakarta office on the first floor of Prosperity.
No corroboration for the previous “Eximbank Annex” on the bar. The giant LED
display is [inside the club](https://muri.org/Website/Rekor_detail/klub-malam-dengan-fasilitas-videotron-terbesar),
not evidence of an outdoor billboard.

**Visual references, checked 13 Dec 2026 UTC.** [Operator](https://blackowl.id/)
and [its mark](https://blackowl.id/img/logo/cemrebakerylogo.png) show a
round BO seal with an owl in profile, not the pentagonal pictogram in the
landscape kit. The new extruded relief is a small-scale interpretation,
not a tracing. [Black Owl, SCBD gallery, photo 1](https://suppersocial.co/jakarta/venue/black-owl-scbd)
shows a light ceiling, black handrail and staggered, red-lit block screens.
[Republika, 2018](https://news.republika.co.id/berita/p4k8fr409/masjid-nurul-islam-yang-terancam-di-antara-gedung-scbd)
shows a covered approach with a suspended pale mosque sign and dark green
type. This historical image does not establish the current exact layout.

**Design inference.** Keep the existing model's dark envelope, metal blades,
articulated stone entry, two-tier mosque roof and slender minaret. Use the
frontage facing the bend, moving the venue canopy north out of the narrow
gap between the two owners. The mosque entry is separate, near the market
end of the east wall. Its former detached 22 x 10.5 m plaza overlapped the
market and lane. Exact door offsets, colors, dimensions, exterior placement
of the entrance-screen motif, roof services and planting are estimates.
No new claim about advertising, tenant signs, pavement ownership or a surveyed
Street View reconstruction. The bar's former 11.2 m solid emissive wrap
is gone; only low reveals use that light material. Native shrub requests
are not counts of plants accepted by runtime placement filters.

**Checks.** Run node --test tests/scbd-black-owl.test.mjs tests/scbd-evidence.test.mjs
tests/scbd-garden.test.mjs (one line). The new test instantiates the actual
builders, inspects vertex/footprint and road clearances on both compiled
atlases, and casts six entry rays per frontage. These are geometry checks,
not browser/GPU or Street View validation.
