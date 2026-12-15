// During a disaster, the simulation owns the damage. Scene/LOD lifetimes
// only affect presentation. Surface keys describe the physical span + level,
// never a draw slot, graph traversal index, or transient warning timer.
const EMPTY = new Map();
const MIN_REMAINDER = .01;

export function reconcileStructure(record) {
  if (record.state === 4 && !record.arch?.ensemble &&
      record.cutY > record.entity?.y0 + MIN_REMAINDER) record.state = 3;
  return record;
}

export const standingHeight = record => record?.state === 4 ? -Infinity : record?.cutY;

export function createWorldDamage(entities) {
  const layers = new Map();
  let surfaceRevision = 0;
  const spans = (kind, owner) => layers.get(kind)?.get(String(owner));
  return {
    building: id => entities.get(id) ?? entities.get(String(id)),
    commitBuilding(record) {
      reconcileStructure(record);
      entities.set(record.id, record);
      return record;
    },
    commitSurface(kind, owner, span, state) {
      let owners = layers.get(kind);
      if (!owners) layers.set(kind, owners = new Map());
      owner = String(owner); span = String(span);
      let sections = owners.get(owner);
      if (!sections) owners.set(owner, sections = new Map());
      if (sections.has(span)) return sections.get(span);
      sections.set(span, state);
      surfaceRevision++;
      return state;
    },
    surface: (kind, owner, span) => spans(kind, owner)?.get(String(span)),
    hasSurfaceLoss: (kind, owner) => !!spans(kind, owner)?.size,
    surfaces: (kind, owner) => (spans(kind, owner) ?? EMPTY).values(),
    get surfaceRevision() { return surfaceRevision; },
    reset() {
      entities.clear();
      layers.clear();
      surfaceRevision++;
    },
  };
}
