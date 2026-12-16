import { PROFILES } from '../src/disaster/meteor.js';

// The physics suites were timed on fixed flights. Each launch now rolls its
// fragment count and flight time (disaster-meteor-field.test.mjs locks the roll);
// pinning the range to the earlier fixed values reproduces those flights
// exactly, heat included (meteor.js heatGain is 1 at the tuned flight).
const FIXED = { kecil: [3, 3.6], besar: [6, 4.35], raksasa: [11, 5] };
for (const [size, [fragments, flight]] of Object.entries(FIXED))
  Object.assign(PROFILES[size], { fragments, fragmentsMax: fragments, flight, flightMax: flight });
