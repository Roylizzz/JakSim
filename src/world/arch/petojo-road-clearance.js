// These three west-side rings overlap the mapped four-metre Melintang
// carriageway in both compact extracts. Allow the existing vertex solver
// to retreat only the intruding corners. 0.50 m covers the capped 0.28 m
// eave plus a narrow drip edge; this is not a second public sidewalk.
const WEST_LOTS = new Set(['w501910595', 'w501910597', 'w501928740']);

export function petojoRoadTrimTarget(buildingId, hit) {
  if (!hit || hit.hw !== 2 || !(hit.edgeClearance < 0) || !WEST_LOTS.has(buildingId)) return null;
  if (hit.roadId === 'w749501463' ||
      (hit.roadId === 'w1371209380' && buildingId === 'w501910597')) return 0.50;
  return null;
}
