# Pacific Place: podium section and roof evidence

The mall (w125583159) and One Pacific Place (w1039442041) keep separate
selectable roof plates. Their surveyed outlines share an interior chain of
edges, not an exterior parapet. Their outside union now carries the coping.
The retail deck datum (30.38 m) is an existing JakSim convention. It does
not establish hotel floor elevations or a public connection to the apartments.

- [Haerte, project engineer](https://haerte.co.id/component/spsimpleportfolio/item/11-pacific-place)
  identifies the central oval skylight. The clear dome now meets the curb;
  its perimeter channel is a model detail, not a traced drainage network.
- [Bagus Tri Laksono for Indonesia Design, May 2018](https://indonesiadesign.com/story/intelligent-modern-apartment-pacific-place/)
  shows the [garden from above](https://res.cloudinary.com/indonesiadesign/image/upload/f_auto%2Cfl_progressive/2014/11/IMG_4268-e1526745090393.jpg).
  The planted lobes, pale walkways and central glass roof inform the
  composition. This historical photo does not verify current planting or
  precise dimensions. The OSM pitch outlines w1505237984 and w1505237986
  constrain east and west. The two southern branches w1505324316/18
  approach the round node w1505324317 before w1505324314 continues south.
  The deck between planters serves as paving. Do not drape paths across
  the glass: some compiled footways lack height and cross the atrium in plan.
- [Ritz-Carlton](https://www.ritzcarlton.com/en/hotels/jktrt-the-ritz-carlton-jakarta-pacific-place/overview/)
  confirms its level-eight spa garden. The hotel-side pool is distinct from
  [the separate 2024 residential pool renovation](https://www.esparindo.com/renovasi-kolam-pacific-place-residence).
  The southern basin, timber bridge and island anchors are preserved.
  The existing three plant banks and hotel crown were detailed within their
  modeled footprints. Screens, grill profiles, heights, landscaping and
  pergola bearing positions are estimates. No new amenities were inferred.

Run `node --test tests/scbd-pacific-roof.test.mjs tests/scbd-pacific-place.test.mjs`.
Both extracts exercise one exterior parapet, host area conservation, native
plant root support, pitch and service-yard exclusions, and clearance to
twenty projected footway alignments (w1505324299–w1505324318). The latter
samples the paths at up to 25 cm spacing with half-width plus 12.5 cm
clearance to raised beds. These are targeted checks of the emitted terrace
and its neighbors, not proof of all mesh intersections, indoor connections
or real-world navigability.
