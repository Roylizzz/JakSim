export type Id = string;
export type XZ = [number, number];
export type MultiPolygon = XZ[][][];
export interface Evidence {
  state: 'verified' | 'observed' | 'inferred' | 'unknown';
  source: string;
  claim: string;
  checked: string;
  confidence: number;
}
interface RecordBase {
  parent: Id | null;
  tags: string[];
  proof: Id;
  fields?: Record<string, Id>;
  name?: string;
  geometry?: Id;
  anchor?: XZ;
  elevation?: number | null;
}
export type Entity = RecordBase & (
  | { type: 'city' | 'district' | 'corridor' | 'site' | 'business' | 'venue' }
  | { type: 'network'; geometry: Id }
  | { type: 'entrance'; anchor: XZ }
  | { type: 'brand'; slot?: number }
  | { type: 'structure'; geometry: Id; height: number; elevation: number; roof: Id[] }
  | { type: 'floor'; index: number; height: number | null; elevation: number | null; slabThickness?: number; openAirVoids?: Id[] }
  | { type: 'space'; outdoor: boolean }
  | { type: 'asset'; kit: Id; width?: number; depth?: number }
);
export interface Relation {
  from: Id;
  to: Id;
  type: 'occupies' | 'identifies' | 'operates' | 'attachedTo' | 'supportedBy' | 'connectedTo'
    | 'faces' | 'adjacentTo' | 'overlaps' | 'intersects' | 'above' | 'within' | 'accessedFrom' | 'displays';
  proof: Id;
}
export interface SiteManifest {
  version: 1;
  site: Id;
  crs: 'jaksim.xz.m';
  boundary: Id | null;
  zones?: Record<Id, { proof: Id; polygons: MultiPolygon }>;
  evidence: Record<Id, Evidence>;
  entities: Record<Id, Entity>;
  relations: Relation[];
}
