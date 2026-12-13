# Pacific Place perimeter: one-way links and pedestrian landings

Evidence: the local Jakarta 2026-12-08 OSM extract (osmium getid), checked
against both half-metre compiled atlases on 2026-12-13. This is a consistency
pass, not a survey of current lane widths, turning permissions or paint.

- The directed Southway / Eastway links [637686423](https://www.openstreetmap.org/way/637686423),
  [28197304](https://www.openstreetmap.org/way/28197304), [760239632](https://www.openstreetmap.org/way/760239632),
  [457858652](https://www.openstreetmap.org/way/457858652), [535867317](https://www.openstreetmap.org/way/535867317)
  and the adjacent Westway [22093984](https://www.openstreetmap.org/way/22093984) have lanes=1.
  [760239631](https://www.openstreetmap.org/way/760239631) and
  [652238731](https://www.openstreetmap.org/way/652238731) have lanes=2.
  The traffic graph promoted these widths to two or three virtual lanes even
  though the renderer used the tagged counts. Only matched surface records
  use the tagged lane count. The ramp, class, width, turn permissions, lane
  paint and the global fallback for unverified roads are unchanged.
- [760209976](https://www.openstreetmap.org/way/760209976) is still one
  pedestrian movement across three painted strips. Its midpoint only bound
  vehicles on w650564059. The fitted crossing now passes its three checked
  intersection nodes to the traffic binder. Each probes its own grid cell
  and exact host; no larger search radius or newly routable road.
- At eight Northway, Southway and Eastway split locations, the end and start
  of adjacent records generated duplicate pedestrian paths 4.5 m to either
  side of a single node. One location has two departing branches. Suppress
  these procedural stripe pairs and the two across the Eastway ramp fork and
  merge, never native crossings. This is inference from the geometry, not
  proof that every street is physically unmarked. See also
  [Eastway](scbd-eastway.md) and [the loop](scbd-loop.md) for prior images.
- [n6684299819](https://www.openstreetmap.org/node/6684299819), on
  [Southway](https://www.openstreetmap.org/way/652556206) beside SCBD Park,
  is labelled highway=crossing and crossing=uncontrolled. The two compiled
  road sets preserve its intermediate point but not a crossing way. Register
  the walk perpendicular to the actual road here, not 48 m upstream at the
  way boundary. Keep both kerbs open and the park-side hedge off the footway;
  the ramp geometry and clearance dimensions are estimates. No zebra or
  signal is inferred from this tag. Do not infer a crossing across additional
  carriageways from the isolated signal on w637686423.

Run `node --test tests/scbd-pacific-network.test.mjs tests/scbd-gateways.test.mjs`.
The local slice executes road production through zebra flush and actual
traffic initialization through graph binding without loading vehicle meshes.
Desktop probes raycast indexed kerb mouths and retained flanks. Both tiers
exercise the landing geometry and exported walks. This does not measure
end-to-end traffic flow or substitute for browser inspection.
