# Museum Nasional: south and west context

Target: the three buildings visible beside the museum in the December 2026
JakSim reference. This is an exterior art pass, not a measured survey, an
interior reconstruction or a routing change.

- **Foreground white block, r7237601.** [2026 public facade photo](https://cdn25.metrotvnews.com/content/2026/03/25/NxGCPX52/t_69c39b470d3b6.jpg)
  shows a two-storey white frontage, black base, narrow upper fins separated by
  short horizontal bands, white relief letters on a dark board, dark entrance,
  canopy with gold lettering, crest and flag. Trim dimensions and colours are
  estimates. Both open spaces in the model must remain open; no cantilevered
  equipment above the second one. The paved area in front is reserved against
  accidental procedural street trees.
- **Long adjoining block, w292272621.** [Esri World Imagery](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer)
  shows a long pale roof with alternating transverse bands, distinct from the
  foreground roof and the third building. Colour and silhouette are the guide.
  Number of panels, facade rhythm and four-level division are interpretive;
  retain the existing in-game identity without new signage. No new entrance
  inferred for this secondary wing.
- **Angled office block, w122152097.** The two atlas footprints agree on
  Bank Mandiri and 12 levels. [Bank Mandiri's outlet directory](https://www.bankmandiri.co.id/web/guest/wealth-management/prioritas/kenyamanan/daftar-outlet)
  confirms the Kebon Sirih outlet on Tanah Abang Timur. The same aerial view
  shows a light roof with a raised centre, stepped shoulders, and a tree-lined
  strip beside the loop. The entrance is interpreted towards Tanah Abang
  Timur; its paving ends at the mapped road edge calculated at runtime.
  The blue/sand colour family is retained, not claimed to be measured.
  No invented brand sign, branch floor, parking bays or road connections.

Aerial image vintage unconfirmed. Use source imagery for visual checks only,
never as an embedded texture. Check the actual LMK geometry and roads with
`node --test tests/mni-south.test.mjs` for both atlas variants in full and
lightweight road modes.
