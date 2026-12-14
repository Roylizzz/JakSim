// Balitung pocket, metres east and south. Both parcel owners and verge code
// consume these same landings. They are fits to the model, not a driveway
// survey or new permissions to turn. See docs/research/balitung-links.md.
// [x, z, half width (+drive, -walk), way] on the private lip.
export const BALITUNG_GROUND_GATES = [
  [-2075.9104,5313.3629,1.72,'w652015785'],
  [-2066.5551,5317.6112,-1.12,'w652015785'],
  [-2053.6104,5323.8319,1.72,'w652015785'],
  [-2038.5551,5330.7563,-1.12,'w652015785'],
  [-2026.9551,5336.2021,-1.12,'w652015785'],
  [-2137.9826,5342.0228,-1.04,'w756604723'],
  [-2137.8839,5353.0861,-1.04,'w756604723'],
  [-2137.6017,5362.5861,-1.12,'w756604723'],
  [-2136.9519,5380.0822,1.72,'w756604723'],
  [-2123.6576,5355.0965,1.72,'w28207717'],
  [-2102.7556,5354.9062,-1.12,'w28207717'],
  [-2086.9056,5354.6633,-1.04,'w28207717'],
  [-2079.8576,5354.4252,1.72,'w28207717'],
  [-2063.7556,5354.3085,-1.12,'w28207717'],
  [-2050.4556,5354.1046,-1.12,'w28207717'],
  [-2033.0576,5353.708,1.72,'w28207717'],
  [-2018.7556,5353.6188,-1.12,'w28207717'],
  [-2158.8,5408.1,-1.12,'w28207656'],
  [-2121.9736,5408.2092,-1.12,'w28207656'],
  [-2100.9736,5408.4001,-1.12,'w28207656'],
  [-2091.1748,5408.6192,1.72,'w28207656'],
  [-2075.1663,5408.6444,-1.12,'w28207656'],
  [-2064.9678,5408.893,1.72,'w28207656'],
  [-2050.9663,5408.9258,-1.12,'w28207656'],
  [-2032.4678,5409.2709,1.72,'w28207656'],
  [-2015.4663,5409.3386,-1.12,'w28207656'],
  [-2004.9663,5409.4607,-1.12,'w28207656'],
  [-1990.9542,5369.659,-1.12,'w651979440'],
];

// South side of Erlangga V: host id, drive centre x, z and half-width.
export const BALITUNG_DRIVES = [
  ['w124075551',-2167.62,5413.77,2.2], ['w124075527',-2156.88,5413.77,2.1],
  ['w124075494',-2141.62,5413.77,2.3], ['w124075487',-2131.13,5413.796,1.825],
  ['w124075490',-2115.12,5413.942,2.35], ['w124075579',-2104.88,5414.035,1.85],
  ['w124075553',-2087.37,5414.194,1.95], ['w124075569',-2074.62,5414.321,2.3],
  ['w124075574',-2063.38,5414.452,2.1], ['w124075547',-2046.37,5414.649,2.35],
  ['w124075540',-2032.38,5414.812,1.875], ['w124075506',-2015.62,5415.007,1.9],
];
// Exact lane profiles. Senopati carries the arterial; its narrow residential
// returns share the Gunawarman system for channels, signs and apron links.
const lanes = new Map([
  ['w28207717',4], ['w756604723',4], ['w28207721',4], ['w651979440',3],
  ['w652015785',5], ['w1108782149',5], ['w756594792',5], ['w756597689',4],
  ['w1047091107',4.5], ['w1237025280',4.5], ['w28207656',4],
]);
export const balitungLane = r => r.c === 'residential' && r.w>0 && lanes.get(r.id) === r.w
  && !!r.o === (r.id === 'w651979440') && !r.y && !r.ly && !r.tn && !r.underpass;

// w28207743 narrows toward its eastern nose. A constant-width promenade
// would run through the park. Taper within the mapped setback instead.
export function parkWalk(id,side,s) {
  if (id==='w756604723' && side===-1 && s>=50.5) return 2.1;
  if (id==='w28207717' && side===1) return Math.max(.9,Math.min(2.1,3.47-.0277*s));
  return 0;
}

// Shared with the Gunawarman signed projection. No cut in a park gate or
// pedestrian route; these extra two reservations match the park path ends.
export const balitungGates = [
  ...BALITUNG_GROUND_GATES,
  ...BALITUNG_DRIVES.map(([,x,z,w])=>[x,z,w,'w28207656']),
  [-2131.002,5339.5,-1.8,'w756604723'],
  [-2094.5,5347.78,-1.2,'w28207717'],
  [-2214.5,5293.7,-1.65,'w652042270'],
  [-2238.8,5252.74,7.1,'w1047091107'],
];
