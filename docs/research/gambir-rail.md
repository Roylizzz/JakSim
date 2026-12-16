# Gambir turnout surface ownership

Reproduction view: the elevated lines west of Halte Gambir (w1213999352)
and JPO w1494420877, near x=301, z=-1040. The two main ways
(w256809696, w481734020) and crossover ways (w1218969711, w1218969712)
used independent, intersecting ribbons at exactly y=9.30. Their positive-depth
intersection is ~495 m² in the legacy atlas, including ~82 m² between the
two crossovers. The same overlapping-top problem also occurred at the
south turnout and the four-track approaches to the station.

Do not hide a route, move its track centerline, or reorder draws to fix it.
Partition only the Gambir visual ballast footprint using non-overlapping deck
pieces. Lay two railhead strips over each mapped centerline (spacing matches
the existing game bogie model, not a claim about Jakarta's real gauge).
Clip coincident railhead areas separately at convergence/frogs. Keep the
unchanged native RAILPL tracks, arc positions, damage slots, 3D supports,
overhead electrical equipment, platforms and interactive station roof.

`node --test tests/gambir-rail-overlap.test.mjs` measures overlap before and
after on both source atlases and confirms slot metadata, winding and unmodified
track geometry. The result does not imply a city-wide render audit outside
these 14 records.
